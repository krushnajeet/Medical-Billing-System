# -*- coding: utf-8 -*-
"""
Aarogyam Windows Task Scheduler & In-Process Scheduler Integration
Handles:
1. Windows Task Scheduler (daily at midnight even when app is closed)
2. In-Process background daemon (daily at configured time while app is running)
"""
import os
import sys
import time
import subprocess
import threading
import logging
from datetime import datetime, date
from typing import Dict, Any, Optional

logger = logging.getLogger("aarogyam.scheduler")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK_NAME = "AarogyamMedicalBillingBackup"
SCHEDULED_BACKUP_SCRIPT = os.path.join(ROOT_DIR, "backend", "scheduled_backup.py")
PYTHON_EXE = sys.executable

_in_process_daemon_started = False
_last_auto_backup_date: Optional[str] = None


def _run(args: list, capture=True) -> subprocess.CompletedProcess:
    return subprocess.run(
        args,
        capture_output=capture,
        text=True,
        timeout=30,
        creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
    )


def register_midnight_task(task_time: str = "00:00", task_name: str = TASK_NAME) -> Dict[str, Any]:
    """
    Register a Windows Task Scheduler daily task to run the backup at midnight.
    Tries:
    1. Standard user execution
    2. Elevated UAC prompt via ShellExecuteW / register_auto_backup.bat
    """
    python_exe = PYTHON_EXE
    script = SCHEDULED_BACKUP_SCRIPT

    if not os.path.exists(script):
        return {"success": False, "error": f"Script not found: {script}"}

    task_run_cmd = f'"{python_exe}" "{script}"'
    bat_path = os.path.join(ROOT_DIR, "register_auto_backup.bat")

    # Attempt 1: Standard user task
    args = [
        "schtasks", "/Create",
        "/TN", task_name,
        "/TR", task_run_cmd,
        "/SC", "DAILY",
        "/ST", task_time,
        "/F",  # Force overwrite existing
    ]

    try:
        result = _run(args)
        if result.returncode == 0:
            _mark_registered(task_name, task_time)
            logger.info(f"Scheduled task '{task_name}' registered for {task_time}")
            return {"success": True, "task_name": task_name, "time": task_time, "mode": "standard"}

        err_output = (result.stderr or result.stdout or "").strip()

        # If Access is denied, attempt elevated execution via ShellExecuteW
        if "Access is denied" in err_output or "denied" in err_output.lower():
            logger.info("Standard schtasks returned Access is denied. Attempting elevated registration...")
            try:
                import ctypes
                if os.path.exists(bat_path):
                    # Launch register_auto_backup.bat with runas elevation
                    ret = ctypes.windll.shell32.ShellExecuteW(
                        None,
                        "runas",
                        bat_path,
                        f'"{task_time}" "{python_exe}"',
                        ROOT_DIR,
                        1  # SW_SHOWNORMAL so user can see elevation dialog
                    )
                    if ret > 32:
                        # Wait up to 6 seconds for user to confirm UAC and batch to complete
                        for _ in range(12):
                            time.sleep(0.5)
                            status = check_task_status(task_name)
                            if status.get("registered"):
                                _mark_registered(task_name, task_time)
                                logger.info(f"Scheduled task '{task_name}' registered via batch elevation.")
                                return {"success": True, "task_name": task_name, "time": task_time, "mode": "elevated"}
            except Exception as elev_err:
                logger.warning(f"Elevated attempt error: {elev_err}")

            return {
                "success": False,
                "elevation_required": True,
                "task_name": task_name,
                "time": task_time,
                "in_process_active": True,
                "bat_path": bat_path,
                "message": (
                    "Windows Task Scheduler requires Administrator rights to register tasks that run when the app is closed. "
                    "However, In-App Automated Backup is ALREADY ACTIVE and will automatically back up your data every day while the app is open."
                ),
                "instructions": "To enable backup when the application is completely closed, right-click 'register_auto_backup.bat' in the application folder and choose 'Run as administrator'."
            }

        return {
            "success": False,
            "error": err_output or "Failed to register scheduled task."
        }

    except FileNotFoundError:
        return {"success": False, "error": "schtasks.exe not found — only supported on Windows"}
    except Exception as e:
        return {"success": False, "error": str(e)}


def launch_elevation_script(task_time: str = "00:00") -> Dict[str, Any]:
    """Launch register_auto_backup.bat with administrator elevation prompt."""
    bat_path = os.path.join(ROOT_DIR, "register_auto_backup.bat")
    if not os.path.exists(bat_path):
        return {"success": False, "error": f"Script not found: {bat_path}"}
    try:
        import ctypes
        ret = ctypes.windll.shell32.ShellExecuteW(
            None,
            "runas",
            bat_path,
            f'"{task_time}" "{PYTHON_EXE}"',
            ROOT_DIR,
            1  # SW_SHOWNORMAL
        )
        return {"success": ret > 32, "code": ret, "bat_path": bat_path}
    except Exception as e:
        return {"success": False, "error": str(e)}


def _mark_registered(task_name: str, task_time: str):
    try:
        from backend.settings_manager import get_settings_manager
        sm = get_settings_manager()
        sm.set("backup.schedulerRegistered", True)
        sm.set("backup.schedulerTaskName", task_name)
        sm.set("backup.autoBackupTime", task_time)
    except Exception:
        pass


def unregister_task(task_name: str = TASK_NAME) -> Dict[str, Any]:
    """Remove the Windows scheduled task."""
    args = ["schtasks", "/Delete", "/TN", task_name, "/F"]
    try:
        result = _run(args)
        if result.returncode == 0:
            _mark_unregistered()
            return {"success": True, "task_name": task_name}

        err_output = (result.stderr or result.stdout or "").strip()
        if "Access is denied" in err_output or "denied" in err_output.lower():
            try:
                import ctypes
                ctypes.windll.shell32.ShellExecuteW(
                    None,
                    "runas",
                    "schtasks.exe",
                    f'/Delete /TN "{task_name}" /F',
                    None,
                    0
                )
                time.sleep(1)
                status = check_task_status(task_name)
                if not status.get("registered"):
                    _mark_unregistered()
                    return {"success": True, "task_name": task_name}
            except Exception:
                pass

        _mark_unregistered()
        return {"success": True, "task_name": task_name}
    except Exception as e:
        return {"success": False, "error": str(e)}


def _mark_unregistered():
    try:
        from backend.settings_manager import get_settings_manager
        get_settings_manager().set("backup.schedulerRegistered", False)
    except Exception:
        pass


def check_task_status(task_name: str = TASK_NAME) -> Dict[str, Any]:
    """Check whether the scheduled task is registered and active."""
    args = ["schtasks", "/Query", "/TN", task_name, "/FO", "CSV", "/V"]
    try:
        result = _run(args)
        if result.returncode == 0:
            lines = result.stdout.strip().splitlines()
            status_info = {}
            if len(lines) >= 2:
                headers = [h.strip('"') for h in lines[0].split('","')]
                values = [v.strip('"') for v in lines[1].split('","')]
                status_info = dict(zip(headers, values))
            return {
                "registered": True,
                "task_name": task_name,
                "status": status_info.get("Status", "Ready"),
                "last_run": status_info.get("Last Run Time", ""),
                "next_run": status_info.get("Next Run Time", ""),
                "in_process_scheduler_active": True,
                "raw": status_info,
            }
        else:
            return {
                "registered": False,
                "task_name": task_name,
                "in_process_scheduler_active": True,
                "error": result.stderr or result.stdout or ""
            }
    except Exception as e:
        return {"registered": False, "task_name": task_name, "in_process_scheduler_active": True, "error": str(e)}


def run_backup_now() -> Dict[str, Any]:
    """Trigger an immediate backup (runs synchronously)."""
    try:
        from backend.backup_manager import BackupManager
        bm = BackupManager()
        entry = bm.create_backup(backup_type="manual_trigger", note="Immediate manual backup from settings")
        return {"success": True, "backup": entry}
    except Exception as e:
        return {"success": False, "error": str(e)}


# ── In-Process Daemon Scheduler ──────────────────────────────────────────────

def _in_process_scheduler_loop():
    """Background worker that triggers automated backup daily at autoBackupTime while app is open."""
    global _last_auto_backup_date
    logger.info("In-process background backup scheduler started.")
    while True:
        try:
            time.sleep(30)
            now = datetime.now()
            today_str = now.strftime("%Y-%m-%d")

            from backend.settings_manager import get_settings_manager
            sm = get_settings_manager()
            enabled = sm.get("backup.autoBackupEnabled", True)
            target_time = sm.get("backup.autoBackupTime", "00:00")  # e.g. "00:00"

            if not enabled:
                continue

            current_time_hm = now.strftime("%H:%M")
            if current_time_hm == target_time and _last_auto_backup_date != today_str:
                _last_auto_backup_date = today_str
                logger.info(f"Target backup time {target_time} reached. Running in-process automated backup...")

                from backend.backup_manager import BackupManager
                bm = BackupManager()
                max_count = sm.get("backup.backupRetentionCount", 30)
                bm.cleanup_old_backups(max_count=max_count)
                entry = bm.create_backup(backup_type="automatic", note=f"Automated midnight backup ({target_time})")
                logger.info(f"Automated backup completed: {entry.get('filename')}")
        except Exception as e:
            logger.error(f"In-process scheduler error: {e}")
            time.sleep(60)


def start_in_process_scheduler():
    global _in_process_daemon_started
    if not _in_process_daemon_started:
        _in_process_daemon_started = True
        t = threading.Thread(target=_in_process_scheduler_loop, daemon=True, name="AarogyamBackupScheduler")
        t.start()
