# -*- coding: utf-8 -*-
"""
Aarogyam Backup Manager
Handles manual backups, JSON export/restore, backup history, retention, and validation.
All backups are stored locally — never on a remote server or cloud.
"""
import os
import json
import shutil
import hashlib
import logging
import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("aarogyam.backup")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_FILE = os.path.join(ROOT_DIR, "data", "medical_shop_store.json")
BACKUP_HISTORY_FILE = os.path.join(ROOT_DIR, "backups", "backup_history.json")
BACKUP_LOG_FILE = os.path.join(ROOT_DIR, "backups", "scheduler.log")

FORMAT_VERSION = 2
APP_NAME = "Aarogyam Pharmacy ERP"
APP_VERSION = "2.0.0"


def _default_backup_dir() -> str:
    docs = os.path.expanduser("~\\Documents")
    return os.path.join(docs, "MedicalBillingSystem", "Backups")


def _resolve_backup_dir(configured_dir: str = "") -> str:
    d = configured_dir.strip() if configured_dir else ""
    if not d:
        d = _default_backup_dir()
    os.makedirs(d, exist_ok=True)
    return d


def _sha256_file(path: str) -> str:
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(65536), b""):
                h.update(chunk)
    except Exception:
        return ""
    return h.hexdigest()


def _sha256_dict(data: dict) -> str:
    raw = json.dumps(data, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def _safe_exclude_secrets(data: dict) -> dict:
    """Strip passwords / tokens from a data snapshot before writing to JSON backup."""
    SENSITIVE_KEYS = {
        "password", "passwordHash", "password_hash", "token", "auth_token",
        "secret", "apiKey", "api_key", "encryptionKey", "encryption_key", "salt"
    }
    if isinstance(data, dict):
        return {
            k: ("***REDACTED***" if k in SENSITIVE_KEYS else _safe_exclude_secrets(v))
            for k, v in data.items()
        }
    if isinstance(data, list):
        return [_safe_exclude_secrets(i) for i in data]
    return data


class BackupManager:
    def __init__(self, backup_dir: str = ""):
        self.backup_dir = _resolve_backup_dir(backup_dir)
        self._history: List[Dict] = []
        self._load_history()

    # ── History ──────────────────────────────────────────────────────────────

    def _load_history(self):
        os.makedirs(os.path.dirname(BACKUP_HISTORY_FILE), exist_ok=True)
        if os.path.exists(BACKUP_HISTORY_FILE):
            try:
                with open(BACKUP_HISTORY_FILE, "r", encoding="utf-8") as f:
                    self._history = json.load(f)
            except Exception:
                self._history = []

    def _save_history(self):
        try:
            os.makedirs(os.path.dirname(BACKUP_HISTORY_FILE), exist_ok=True)
            temp = BACKUP_HISTORY_FILE + ".tmp"
            with open(temp, "w", encoding="utf-8") as f:
                json.dump(self._history, f, indent=2, ensure_ascii=False)
            os.replace(temp, BACKUP_HISTORY_FILE)
        except Exception as e:
            logger.error(f"Failed to save backup history: {e}")

    def get_backup_history(self) -> List[Dict]:
        self._load_history()
        return sorted(self._history, key=lambda x: x.get("createdAt", ""), reverse=True)

    # ── Create Backup ─────────────────────────────────────────────────────────

    def create_backup(self, backup_type: str = "manual", note: str = "") -> Dict[str, Any]:
        """
        Create a full JSON backup of all application data.
        Returns backup metadata dict on success, raises on failure.
        """
        if not os.path.exists(DATA_FILE):
            raise FileNotFoundError(f"Data file not found: {DATA_FILE}")

        # Load source data
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            raw_data = json.load(f)

        tables = raw_data.get("tables", {})

        # Build record counts
        counts = {k: len(v) if isinstance(v, list) else (1 if v else 0)
                  for k, v in tables.items()}

        # Build backup document
        now = datetime.now()
        backup_id = str(uuid.uuid4())[:8]
        timestamp_str = now.strftime("%Y%m%d_%H%M%S")
        filename = f"MedicalBilling_Backup_{timestamp_str}_{backup_type}.json"
        backup_path = os.path.join(self.backup_dir, filename)

        # Load app settings (strip secrets)
        app_settings = {}
        try:
            from backend.settings_manager import get_settings_manager
            app_settings = get_settings_manager().get_all()
        except Exception:
            pass

        backup_doc = {
            "backup_metadata": {
                "backup_id": backup_id,
                "application": APP_NAME,
                "format_version": FORMAT_VERSION,
                "backup_type": backup_type,
                "created_at": now.isoformat(),
                "database_version": raw_data.get("_version", 1),
                "app_version": APP_VERSION,
                "total_records": counts,
                "note": note,
            },
            "application_settings": _safe_exclude_secrets(app_settings),
            "data": _safe_exclude_secrets(tables),
        }

        checksum = _sha256_dict(backup_doc)
        backup_doc["backup_metadata"]["checksum"] = checksum

        # Write backup file
        with open(backup_path, "w", encoding="utf-8") as f:
            json.dump(backup_doc, f, indent=2, ensure_ascii=False)

        file_size = os.path.getsize(backup_path)

        # Build history entry
        entry = {
            "id": backup_id,
            "filename": filename,
            "path": backup_path,
            "backup_type": backup_type,
            "created_at": now.isoformat(),
            "file_size": file_size,
            "file_size_human": _human_size(file_size),
            "total_records": counts,
            "checksum": checksum,
            "status": "completed",
            "note": note,
            "verified": False,
        }
        self._history.append(entry)
        self._save_history()

        # Update settings with last backup info
        try:
            from backend.settings_manager import get_settings_manager
            sm = get_settings_manager()
            sm.set("backup.lastBackupAt", now.isoformat())
            sm.set("backup.lastBackupFile", filename)
            sm.set("backup.lastBackupStatus", "success")
        except Exception:
            pass

        # Log
        self._append_log(f"[{now.isoformat()}] Backup created: {filename} ({_human_size(file_size)})")

        return entry

    # ── Safety Pre-restore Backup ─────────────────────────────────────────────

    def create_safety_backup(self) -> Dict[str, Any]:
        return self.create_backup(backup_type="pre_restore", note="Automatic safety backup before restore")

    # ── Verify ────────────────────────────────────────────────────────────────

    def verify_backup(self, backup_id: str) -> Dict[str, Any]:
        self._load_history()
        entry = next((e for e in self._history if e["id"] == backup_id), None)
        if not entry:
            raise ValueError(f"Backup not found: {backup_id}")

        path = entry.get("path", "")
        if not os.path.exists(path):
            return {"verified": False, "error": "Backup file not found on disk"}

        try:
            with open(path, "r", encoding="utf-8") as f:
                doc = json.load(f)

            stored_checksum = doc.get("backup_metadata", {}).get("checksum", "")
            # Recompute without the checksum field for fair comparison
            meta_no_cs = {k: v for k, v in doc["backup_metadata"].items() if k != "checksum"}
            test_doc = {**doc, "backup_metadata": meta_no_cs}
            recomputed = _sha256_dict(test_doc)

            verified = stored_checksum == recomputed
            entry["verified"] = verified
            self._save_history()
            return {"verified": verified, "stored_checksum": stored_checksum, "computed_checksum": recomputed}
        except Exception as e:
            return {"verified": False, "error": str(e)}

    # ── Restore ───────────────────────────────────────────────────────────────

    def restore_backup(
        self,
        backup_id: str,
        mode: str = "full",
        categories: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """
        Restore a backup. Always creates a safety backup first.
        mode: 'full' | 'selective'
        categories: list of table names to restore if mode=='selective'
        """
        self._load_history()
        entry = next((e for e in self._history if e["id"] == backup_id), None)
        if not entry:
            raise ValueError(f"Backup not found: {backup_id}")

        path = entry.get("path", "")
        if not os.path.exists(path):
            raise FileNotFoundError(f"Backup file missing on disk: {path}")

        # Load and validate backup file
        with open(path, "r", encoding="utf-8") as f:
            backup_doc = json.load(f)

        is_valid, error_msg = self._validate_backup_doc(backup_doc)
        if not is_valid:
            raise ValueError(f"Backup validation failed: {error_msg}")

        # Safety backup before ANY restore
        safety = self.create_safety_backup()

        try:
            # Load current data
            with open(DATA_FILE, "r", encoding="utf-8") as f:
                current_data = json.load(f)

            backup_tables = backup_doc.get("data", {})

            if mode == "full":
                # Super Admin Protection Guard: ensure existing active Super Admin is not wiped out
                existing_users = current_data.get("tables", {}).get("users", [])
                super_admins = [u for u in existing_users if (u.get("role") or "").upper().strip() == "SUPER_ADMIN" and u.get("isActive", True)]

                # Replace all tables
                current_data["tables"] = backup_tables

                # Ensure active Super Admin exists in restored user table
                restored_users = current_data["tables"].setdefault("users", [])
                has_active_super_admin = any((u.get("role") or "").upper().strip() == "SUPER_ADMIN" and u.get("isActive", True) for u in restored_users)
                if not has_active_super_admin and super_admins:
                    for sa in super_admins:
                        restored_users.append(sa)

            elif mode == "selective" and categories:
                for cat in categories:
                    if cat in backup_tables:
                        current_data["tables"][cat] = backup_tables[cat]
            else:
                raise ValueError("mode must be 'full' or 'selective' (with categories)")

            # Atomic write
            temp_path = DATA_FILE + ".restore_tmp"
            with open(temp_path, "w", encoding="utf-8") as f:
                json.dump(current_data, f, indent=2, ensure_ascii=False)
            os.replace(temp_path, DATA_FILE)

            # Ensure form builder schema is seeded
            try:
                from backend.database_adapter import get_db
                from python_app.core.form_builder_engine import FormBuilderEngine
                FormBuilderEngine.ensure_seeded(get_db())
            except Exception:
                pass

            # Reload settings if full restore
            if mode == "full" and "application_settings" in backup_doc:
                try:
                    from backend.settings_manager import get_settings_manager
                    sm = get_settings_manager()
                    # Only restore non-backup settings (keep current backup config)
                    restored_settings = backup_doc["application_settings"]
                    for cat, vals in restored_settings.items():
                        if cat not in ("backup", "_version", "_app", "_savedAt"):
                            sm.update_category(cat, vals)
                except Exception as e:
                    logger.warning(f"Settings restore partial failure: {e}")

            self._append_log(f"[{datetime.now().isoformat()}] Restore completed: {entry['filename']} (mode={mode})")

            return {
                "success": True,
                "restored_from": entry["filename"],
                "mode": mode,
                "categories_restored": list(backup_tables.keys()) if mode == "full" else categories,
                "safety_backup_id": safety["id"],
                "safety_backup_file": safety["filename"],
            }

        except Exception as e:
            self._append_log(f"[{datetime.now().isoformat()}] RESTORE FAILED: {e}")
            raise RuntimeError(f"Restore failed: {e}") from e

    # ── Preview ────────────────────────────────────────────────────────────────

    def get_restore_preview(self, backup_id: str) -> Dict[str, Any]:
        self._load_history()
        entry = next((e for e in self._history if e["id"] == backup_id), None)
        if not entry:
            raise ValueError(f"Backup not found: {backup_id}")

        path = entry.get("path", "")
        if not os.path.exists(path):
            raise FileNotFoundError(f"Backup file not found: {path}")

        with open(path, "r", encoding="utf-8") as f:
            doc = json.load(f)

        is_valid, err = self._validate_backup_doc(doc)
        return {
            "backup_id": backup_id,
            "filename": entry["filename"],
            "created_at": entry["created_at"],
            "backup_type": entry["backup_type"],
            "metadata": doc.get("backup_metadata", {}),
            "available_categories": list(doc.get("data", {}).keys()),
            "record_counts": {k: len(v) if isinstance(v, list) else 0
                              for k, v in doc.get("data", {}).items()},
            "is_valid": is_valid,
            "validation_error": err,
            "has_settings": bool(doc.get("application_settings")),
        }

    # ── Upload & Validate ─────────────────────────────────────────────────────

    def validate_uploaded_backup(self, file_content: bytes, filename: str) -> Tuple[bool, str, Optional[Dict]]:
        """Validate an uploaded backup file. Returns (is_valid, error_msg, doc)."""
        try:
            doc = json.loads(file_content.decode("utf-8"))
        except Exception as e:
            return False, f"Invalid JSON: {e}", None

        is_valid, err = self._validate_backup_doc(doc)
        if not is_valid:
            return False, err, None

        # Save uploaded file to backup dir for potential restore
        now = datetime.now()
        backup_id = str(uuid.uuid4())[:8]
        saved_filename = f"MedicalBilling_Backup_Uploaded_{now.strftime('%Y%m%d_%H%M%S')}.json"
        saved_path = os.path.join(self.backup_dir, saved_filename)

        with open(saved_path, "w", encoding="utf-8") as f:
            json.dump(doc, f, indent=2, ensure_ascii=False)

        file_size = os.path.getsize(saved_path)
        entry = {
            "id": backup_id,
            "filename": saved_filename,
            "original_filename": filename,
            "path": saved_path,
            "backup_type": "uploaded",
            "created_at": now.isoformat(),
            "file_size": file_size,
            "file_size_human": _human_size(file_size),
            "total_records": {k: len(v) if isinstance(v, list) else 0
                              for k, v in doc.get("data", {}).items()},
            "checksum": doc.get("backup_metadata", {}).get("checksum", ""),
            "status": "uploaded",
            "note": f"Uploaded from {filename}",
            "verified": True,
        }
        self._history.append(entry)
        self._save_history()

        return True, "", {
            "backup_id": backup_id,
            "filename": saved_filename,
            "metadata": doc.get("backup_metadata", {}),
            "available_categories": list(doc.get("data", {}).keys()),
        }

    # ── Delete ─────────────────────────────────────────────────────────────────

    def delete_backup(self, backup_id: str) -> bool:
        self._load_history()
        entry = next((e for e in self._history if e["id"] == backup_id), None)
        if not entry:
            raise ValueError(f"Backup not found: {backup_id}")

        path = entry.get("path", "")
        if path and os.path.exists(path):
            os.remove(path)

        self._history = [e for e in self._history if e["id"] != backup_id]
        self._save_history()
        return True

    # ── Retention Cleanup ─────────────────────────────────────────────────────

    def cleanup_old_backups(self, max_count: int = 30) -> List[str]:
        """Delete old backups keeping only the most recent max_count."""
        self._load_history()
        sorted_history = sorted(self._history, key=lambda x: x.get("created_at", ""), reverse=True)
        # Always keep pre_restore backups that are very recent (last 24h)
        cutoff = (datetime.now() - timedelta(hours=24)).isoformat()
        to_keep = []
        to_delete = []
        for i, entry in enumerate(sorted_history):
            if i < max_count or (entry.get("backup_type") == "pre_restore" and entry.get("created_at", "") > cutoff):
                to_keep.append(entry)
            else:
                to_delete.append(entry)

        deleted_files = []
        for entry in to_delete:
            path = entry.get("path", "")
            if path and os.path.exists(path):
                try:
                    os.remove(path)
                    deleted_files.append(entry["filename"])
                except Exception:
                    pass

        self._history = to_keep
        self._save_history()
        return deleted_files

    # ── Helpers ────────────────────────────────────────────────────────────────

    @staticmethod
    def _validate_backup_doc(doc: dict) -> Tuple[bool, str]:
        if not isinstance(doc, dict):
            return False, "Root must be a JSON object"
        if "backup_metadata" not in doc:
            return False, "Missing 'backup_metadata' key"
        if "data" not in doc:
            return False, "Missing 'data' key"
        meta = doc["backup_metadata"]
        if not isinstance(meta, dict):
            return False, "'backup_metadata' must be an object"
        if meta.get("application") not in (APP_NAME, "Aarogyam Medical Billing"):
            # Allow slight variation for forward compatibility
            if "aarogyam" not in meta.get("application", "").lower() and "medical" not in meta.get("application", "").lower():
                return False, f"Unrecognised application: {meta.get('application')}"
        if not isinstance(doc["data"], dict):
            return False, "'data' must be a JSON object"
        return True, ""

    @staticmethod
    def _append_log(message: str):
        try:
            os.makedirs(os.path.dirname(BACKUP_LOG_FILE), exist_ok=True)
            with open(BACKUP_LOG_FILE, "a", encoding="utf-8") as f:
                f.write(message + "\n")
        except Exception:
            pass

    def get_backup_folder(self) -> str:
        return self.backup_dir

    def set_backup_folder(self, new_dir: str) -> str:
        self.backup_dir = _resolve_backup_dir(new_dir)
        return self.backup_dir

    def get_scheduler_log(self, last_n_lines: int = 50) -> List[str]:
        if not os.path.exists(BACKUP_LOG_FILE):
            return []
        try:
            with open(BACKUP_LOG_FILE, "r", encoding="utf-8") as f:
                lines = f.readlines()
            return [l.rstrip() for l in lines[-last_n_lines:]]
        except Exception:
            return []


def _human_size(size_bytes: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if size_bytes < 1024:
            return f"{size_bytes:.1f} {unit}"
        size_bytes /= 1024
    return f"{size_bytes:.1f} TB"
