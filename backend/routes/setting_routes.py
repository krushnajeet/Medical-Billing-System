# -*- coding: utf-8 -*-
import os
import json
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, Dict, Any
from backend.database_adapter import get_db, settings_to_dict
from backend.module_security import require_module_access
from python_app.core.models import Settings

router = APIRouter(prefix="/api/settings", tags=["Settings"])

THEME_FILE_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data", "theme_settings.json")

def load_theme_file() -> dict:
    if os.path.exists(THEME_FILE_PATH):
        try:
            with open(THEME_FILE_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {}

def save_theme_file(data: dict):
    os.makedirs(os.path.dirname(THEME_FILE_PATH), exist_ok=True)
    temp_path = THEME_FILE_PATH + ".tmp"
    with open(temp_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    if os.path.exists(THEME_FILE_PATH):
        os.replace(temp_path, THEME_FILE_PATH)
    else:
        os.rename(temp_path, THEME_FILE_PATH)

class SettingsUpdateRequest(BaseModel):
    shopName: str
    shopAddress: Optional[str] = ""
    shopPhone: Optional[str] = ""
    shopEmail: Optional[str] = ""
    shopGstin: Optional[str] = ""
    shopDrugLicense: Optional[str] = ""
    defaultGstRate: Optional[float] = 12.0
    invoicePrefix: Optional[str] = "INV-"
    thermalPrinterWidth: Optional[str] = "80mm"
    printHeader: Optional[str] = ""
    printFooter: Optional[str] = "Thank you for visiting! Get well soon."
    autoBackupEnabled: Optional[bool] = True
    backupDirectory: Optional[str] = "backups"
    lowStockThreshold: Optional[int] = 15
    expiryAlertDays: Optional[int] = 60

@router.get("")
def get_settings(current_user: Dict[str, Any] = Depends(require_module_access("settings", "view"))):
    db = get_db()
    s = db.get_settings()
    return {
        "success": True,
        "settings": settings_to_dict(s)
    }

@router.put("")
def update_settings(req: SettingsUpdateRequest, current_user: Dict[str, Any] = Depends(require_module_access("settings", "edit"))):
    db = get_db()
    s = db.get_settings()

    s.shopName = req.shopName.strip()
    s.shopAddress = req.shopAddress or ""
    s.shopPhone = req.shopPhone or ""
    s.shopEmail = req.shopEmail or ""
    s.shopGstin = req.shopGstin or ""
    s.shopDrugLicense = req.shopDrugLicense or ""
    s.defaultGstRate = req.defaultGstRate if req.defaultGstRate is not None else 12.0
    s.invoicePrefix = req.invoicePrefix or "INV-"
    s.paperSize = req.thermalPrinterWidth or "80mm"
    s.receiptFooter = req.printFooter or ""
    s.autoBackupEnabled = bool(req.autoBackupEnabled)
    s.backupDirectory = req.backupDirectory or "backups"
    s.lowStockAlertThreshold = req.lowStockThreshold or 15
    s.expiryWarningDaysTier2 = req.expiryAlertDays or 60

    saved = db.save_settings(s)
    return {
        "success": True,
        "message": "Store configuration saved successfully",
        "settings": settings_to_dict(saved)
    }

@router.get("/theme")
def get_theme_settings():
    theme_data = load_theme_file()
    return {
        "success": True,
        "theme": theme_data
    }

@router.put("/theme")
def update_theme_settings(payload: Dict[str, Any]):
    data = payload.get("theme") if "theme" in payload and isinstance(payload.get("theme"), dict) else payload
    save_theme_file(data)
    return {
        "success": True,
        "message": "Theme preferences saved successfully",
        "theme": data
    }

@router.post("/theme/reset")
def reset_theme_settings():
    if os.path.exists(THEME_FILE_PATH):
        try:
            os.remove(THEME_FILE_PATH)
        except Exception:
            pass
    return {
        "success": True,
        "message": "Theme restored to default appearance"
    }
