# -*- coding: utf-8 -*-
import os
import json
import shutil
from datetime import datetime
from typing import Dict, Any
from fastapi import APIRouter, HTTPException, UploadFile, File, Depends
from backend.database_adapter import get_db
from backend.module_security import require_module_access

router = APIRouter(prefix="/api/backup", tags=["Database Backup & Restore"])

@router.get("/export")
def export_database(current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))):
    db = get_db()
    db.load()
    return {
        "success": True,
        "exportedAt": datetime.now().isoformat(),
        "database": db._data
    }

@router.post("/create")
def create_local_backup(current_user: Dict[str, Any] = Depends(require_module_access("backup", "manage_settings"))):
    db = get_db()
    db.save()
    backup_dir = "backups"
    os.makedirs(backup_dir, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_filename = f"aarogyam_backup_{timestamp}.json"
    backup_path = os.path.join(backup_dir, backup_filename)
    try:
        shutil.copy2(db.db_file, backup_path)
        return {
            "success": True,
            "message": f"Backup created successfully at {backup_path}",
            "filename": backup_filename,
            "path": backup_path
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create backup: {str(e)}")

@router.post("/import")
def restore_database(payload: dict):
    if "tables" not in payload:
        raise HTTPException(status_code=400, detail="Invalid backup file: 'tables' key missing")
    db = get_db()
    # Create safety backup first
    create_local_backup()
    db._data = payload
    db.save()
    return {
        "success": True,
        "message": "Database restored successfully",
        "collectionsRestored": list(payload.get("tables", {}).keys())
    }
