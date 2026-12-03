# -*- coding: utf-8 -*-
"""
Backup Routes — full backup management API
"""
import os
import json
import shutil
from datetime import datetime
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, HTTPException, UploadFile, File, Depends, Body
from fastapi.responses import FileResponse
from pydantic import BaseModel
from backend.database_adapter import get_db
from backend.module_security import require_module_access
from backend.backup_manager import BackupManager, _default_backup_dir
from backend.scheduler import (
    register_midnight_task, unregister_task,
    check_task_status, run_backup_now, launch_elevation_script, TASK_NAME
)
from backend.settings_manager import get_settings_manager

router = APIRouter(prefix="/api/backup", tags=["Database Backup & Restore"])


def _get_bm() -> BackupManager:
    sm = get_settings_manager()
    custom_dir = sm.get("backup.backupDirectory", "")
    return BackupManager(backup_dir=custom_dir)


# ── Legacy Endpoints (keep for backward compat) ───────────────────────────────

@router.get("/export")
def export_database(current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))):
    db = get_db()
    db.load()
    return {"success": True, "exportedAt": datetime.now().isoformat(), "database": db._data}


@router.post("/import")
def restore_database(payload: dict):
    if "tables" not in payload:
        raise HTTPException(status_code=400, detail="Invalid backup file: 'tables' key missing")
    db = get_db()
    db._data = payload
    db.save()
    return {"success": True, "message": "Database restored successfully"}


# ── New Backup API ────────────────────────────────────────────────────────────

class CreateBackupRequest(BaseModel):
    backup_type: Optional[str] = "manual"
    note: Optional[str] = ""


class RestoreBackupRequest(BaseModel):
    backup_id: str
    mode: Optional[str] = "full"
    categories: Optional[List[str]] = None


class SetFolderRequest(BaseModel):
    folder: str


class SchedulerRequest(BaseModel):
    time: Optional[str] = "00:00"
    task_name: Optional[str] = TASK_NAME


@router.post("/create")
def create_backup(
    req: CreateBackupRequest = Body(CreateBackupRequest()),
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Create a manual backup."""
    try:
        bm = _get_bm()
        entry = bm.create_backup(backup_type=req.backup_type or "manual", note=req.note or "")
        return {"success": True, "message": "Backup created successfully", "backup": entry}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/list")
def list_backups(current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))):
    """Get backup history list."""
    bm = _get_bm()
    history = bm.get_backup_history()
    return {"success": True, "backups": history, "total": len(history)}


@router.get("/download/{backup_id}")
def download_backup(
    backup_id: str,
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Download a backup file as JSON."""
    bm = _get_bm()
    history = bm.get_backup_history()
    entry = next((e for e in history if e["id"] == backup_id), None)
    if not entry:
        raise HTTPException(status_code=404, detail=f"Backup not found: {backup_id}")
    path = entry.get("path", "")
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Backup file not found on disk")
    return FileResponse(
        path=path,
        media_type="application/json",
        filename=entry["filename"],
    )


@router.post("/upload")
async def upload_backup(
    file: UploadFile = File(...),
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Upload and validate a backup JSON file."""
    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    bm = _get_bm()
    is_valid, error_msg, info = bm.validate_uploaded_backup(content, file.filename or "backup.json")
    if not is_valid:
        raise HTTPException(status_code=400, detail=f"Invalid backup file: {error_msg}")
    return {"success": True, "message": "Backup uploaded and validated successfully", "info": info}


@router.get("/preview/{backup_id}")
def preview_backup(
    backup_id: str,
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Preview what a restore would affect."""
    try:
        bm = _get_bm()
        preview = bm.get_restore_preview(backup_id)
        return {"success": True, "preview": preview}
    except (ValueError, FileNotFoundError) as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/restore")
def restore_backup(
    req: RestoreBackupRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Restore from a backup. Always creates safety backup first."""
    try:
        bm = _get_bm()
        result = bm.restore_backup(
            backup_id=req.backup_id,
            mode=req.mode or "full",
            categories=req.categories,
        )
        return {"success": True, "message": "Restore completed successfully", "result": result}
    except (ValueError, FileNotFoundError) as e:
        raise HTTPException(status_code=404, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/verify/{backup_id}")
def verify_backup(
    backup_id: str,
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Verify a backup file integrity."""
    bm = _get_bm()
    result = bm.verify_backup(backup_id)
    return {"success": True, "result": result}


@router.delete("/{backup_id}")
def delete_backup(
    backup_id: str,
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Delete a backup entry and its file."""
    try:
        bm = _get_bm()
        bm.delete_backup(backup_id)
        return {"success": True, "message": "Backup deleted successfully"}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/folder")
def get_backup_folder(current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))):
    """Get current backup folder path."""
    bm = _get_bm()
    return {"success": True, "folder": bm.get_backup_folder(), "default": _default_backup_dir()}


@router.put("/folder")
def set_backup_folder(
    req: SetFolderRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Change backup storage folder."""
    bm = _get_bm()
    new_folder = bm.set_backup_folder(req.folder)
    sm = get_settings_manager()
    sm.set("backup.backupDirectory", new_folder)
    return {"success": True, "folder": new_folder}


# ── Scheduler ─────────────────────────────────────────────────────────────────

@router.get("/scheduler/status")
def get_scheduler_status(current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))):
    """Check if the Windows Task Scheduler task is registered."""
    sm = get_settings_manager()
    task_name = sm.get("backup.schedulerTaskName", TASK_NAME)
    status = check_task_status(task_name)
    return {"success": True, "scheduler": status}


@router.post("/scheduler/register")
def register_scheduler(
    req: SchedulerRequest = Body(SchedulerRequest()),
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Register the Windows Task Scheduler daily backup task."""
    result = register_midnight_task(
        task_time=req.time or "00:00",
        task_name=req.task_name or TASK_NAME
    )
    if not result.get("success"):
        return {
            "success": False,
            "elevation_required": result.get("elevation_required", True),
            "message": result.get("message") or result.get("error", "Could not register Windows Task Scheduler"),
            "instructions": result.get("instructions") or "Right-click 'register_auto_backup.bat' and choose 'Run as administrator'.",
            "bat_path": result.get("bat_path", ""),
            "result": result
        }
    return {"success": True, "message": "Scheduler registered successfully", "result": result}


@router.post("/scheduler/launch-installer")
def launch_scheduler_installer(
    req: SchedulerRequest = Body(SchedulerRequest()),
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Trigger the elevated installer batch file."""
    result = launch_elevation_script(task_time=req.time or "00:00")
    return {"success": result.get("success", False), "result": result}


@router.post("/scheduler/unregister")
def unregister_scheduler(
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Remove the Windows scheduled task."""
    sm = get_settings_manager()
    task_name = sm.get("backup.schedulerTaskName", TASK_NAME)
    result = unregister_task(task_name)
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to unregister scheduler"))
    return {"success": True, "message": "Scheduler removed", "result": result}


@router.post("/scheduler/run-now")
def trigger_backup_now(current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))):
    """Trigger an immediate backup (bypasses scheduler)."""
    result = run_backup_now()
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Backup failed"))
    return {"success": True, "message": "Backup triggered successfully", "backup": result.get("backup")}


@router.get("/scheduler/log")
def get_scheduler_log(
    lines: int = 50,
    current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))
):
    """Get the last N lines from the scheduler log."""
    bm = _get_bm()
    log_lines = bm.get_scheduler_log(last_n_lines=lines)
    return {"success": True, "lines": log_lines}
