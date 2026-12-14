# -*- coding: utf-8 -*-
"""
Aarogyam Settings Manager
Centralized application settings store with persistence, validation, and defaults.
Settings are stored in data/app_settings.json
"""
import os
import json
import logging
from datetime import datetime
from typing import Any, Dict, Optional

logger = logging.getLogger("aarogyam.settings")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SETTINGS_FILE = os.path.join(ROOT_DIR, "data", "app_settings.json")

# ── Default Settings ─────────────────────────────────────────────────────────
DEFAULT_SETTINGS: Dict[str, Any] = {
    "_version": 1,
    "_app": "Aarogyam Pharmacy ERP",

    # A. General / Store Info
    "general": {
        "shopName": "Aarogyam Pharmacy & Clinic",
        "shopTagline": "Retail Pharmacy & Healthcare Solutions",
        "shopAddress": "Shop #4, Galaxy Medical Complex, Main Road",
        "shopPhone": "+91 98765 43210",
        "shopAlternatePhone": "",
        "shopEmail": "contact@aarogyampharmacy.com",
        "shopWebsite": "",
        "shopGstin": "27AAAAA0000A1Z5",
        "shopDrugLicense": "MH-MZ4-142857 / 142858",
        "shopFssaiLicense": "",
        "currency": "INR",
        "currencySymbol": "₹",
        "dateFormat": "DD/MM/YYYY",
        "timeFormat": "12h",
        "timezone": "Asia/Kolkata",
        "language": "en",
        "fiscalYearStart": "04",  # April
    },

    # B. Billing & Invoice
    "billing": {
        "invoicePrefix": "INV-",
        "invoiceStartNumber": 1001,
        "returnVoucherPrefix": "RV-",
        "debitNotePrefix": "DN-",
        "defaultGstRate": 12.0,
        "defaultDiscount": 0.0,
        "enableRoundOff": True,
        "roundOffMethod": "nearest",  # nearest | up | down
        "thermalPrinterWidth": "80mm",
        "printHeader": "",
        "printFooter": "Medicines once sold cannot be returned without bill. Thank you!",
        "upiVpa": "aarogyam@upi",
        "showUpiQr": True,
        "enableCreditSales": True,
        "maxCreditDays": 30,
        "maxCreditAmount": 5000.0,
        "requireDoctorForScheduleH": True,
        "requirePrescriptionScan": False,
        "enableMultiplePaymentModes": True,
        "paperSize": "A4",
        "printDuplicate": False,
    },

    # C. Medicine / Inventory
    "inventory": {
        "lowStockThreshold": 15,
        "criticalStockThreshold": 5,
        "expiryAlertDays": 60,
        "expiryWarningDays": 90,
        "expiryCriticalDays": 30,
        "enableBatchTracking": True,
        "defaultStockMethod": "FEFO",  # FEFO | FIFO | LIFO
        "allowNegativeStock": False,
        "autoDeductStock": True,
        "trackOpenedPacks": False,
        "enableRackManagement": True,
        "reorderAlertEnabled": True,
        "reorderQuantityMultiplier": 2.0,
    },

    # D. Patient
    "patient": {
        "patientIdPrefix": "CUST",
        "patientIdStartNumber": 1,
        "requirePhoneForNewPatient": True,
        "requireAgeForPatient": False,
        "allowWalkInPatient": True,
        "walkInPatientLabel": "Walk-in Customer",
        "trackPatientDues": True,
        "maxDueAmount": 2000.0,
        "enablePatientHistory": True,
        "searchByMobile": True,
        "searchByName": True,
        "searchById": True,
    },

    # E. Supplier / Purchase
    "supplier": {
        "supplierIdPrefix": "SUP",
        "defaultPaymentTerms": 30,
        "autoMarkPurchaseReceived": False,
        "enableSupplierRating": False,
        "requireInvoiceForPurchase": True,
        "defaultPurchaseGst": 12.0,
        "trackGrnNumbers": True,
    },

    # F. Returns
    "returns": {
        "allowPatientReturns": True,
        "allowSupplierReturns": True,
        "patientReturnWindowDays": 7,
        "supplierReturnWindowDays": 30,
        "requireApprovalForReturn": False,
        "autoApproveSmallReturns": True,
        "autoApproveThreshold": 500.0,
        "allowRefundCash": True,
        "allowRefundCredit": True,
        "allowRefundUpi": True,
        "returnVoucherEnabled": True,
        "requireReturnReason": True,
        "stockRestorationEnabled": True,
    },

    # G. Notifications / Alerts
    "notifications": {
        "lowStockAlert": True,
        "expiryAlert": True,
        "dueBillAlert": True,
        "paymentReceivedAlert": True,
        "newPatientAlert": False,
        "soundEnabled": True,
        "desktopNotifications": False,
        "alertCheckIntervalMinutes": 60,
        "dailySummaryEnabled": False,
        "dailySummaryTime": "09:00",
    },

    # H. Security
    "security": {
        "sessionTimeoutMinutes": 60,
        "requirePasswordChange": False,
        "passwordExpiryDays": 90,
        "minPasswordLength": 6,
        "enableAuditLog": True,
        "auditLogRetentionDays": 365,
        "maxLoginAttempts": 5,
        "lockoutDurationMinutes": 15,
        "allowMultipleSessions": True,
        "twoFactorEnabled": False,
    },

    # I. Keyboard Shortcuts — stored separately via ShortcutContext, link here
    "shortcuts": {
        "enabled": True,
        "showHints": True,
        "customizations": {},  # overrides for default shortcuts
    },

    # J. Backup / Restore
    "backup": {
        "autoBackupEnabled": True,
        "autoBackupTime": "00:00",
        "backupRetentionCount": 30,
        "keepDailyBackups": 7,
        "keepWeeklyBackups": 4,
        "keepMonthlyBackups": 12,
        "backupDirectory": "",  # empty = default Documents folder
        "schedulerTaskName": "AarogyamMedicalBillingBackup",
        "schedulerRegistered": False,
        "lastBackupAt": "",
        "lastBackupFile": "",
        "lastBackupStatus": "",
        "compressBackups": False,
        "excludeAttachments": False,
    },

    # K. Database / Data
    "database": {
        "integrityCheckEnabled": True,
        "integrityCheckIntervalDays": 7,
        "lastIntegrityCheck": "",
        "vacuumOnStartup": False,
        "maxJsonFileSizeMb": 100,
    },

    # L. UI / Appearance (theme is managed by ThemeContext, just link)
    "appearance": {
        "sidebarCollapsed": False,
        "tableRowsPerPage": 25,
        "compactMode": False,
        "animationsEnabled": True,
        "showWelcomeMessage": True,
    },

    # M. Centralized Enterprise PDF Design & Formatting Configuration
    "pdf": {
        "businessName": "",          # Empty = inherit general.shopName
        "businessTagline": "",       # Empty = inherit general.shopTagline
        "businessAddress": "",       # Empty = inherit general.shopAddress
        "businessPhone": "",         # Empty = inherit general.shopPhone
        "businessEmail": "",         # Empty = inherit general.shopEmail
        "businessGstin": "",         # Empty = inherit general.shopGstin
        "businessDrugLicense": "",   # Empty = inherit general.shopDrugLicense
        "registrationDetails": "",   # Extra CIN / FSSAI / Statutory registration text
        "logoDataUrl": "",           # Base64 PNG/JPG data URI
        "defaultPaperSize": "A4",    # A4 | LETTER | A5
        "defaultFontFamily": "NirmalaUI",  # NirmalaUI | Arial | Calibri | Helvetica
        "accentColor": "#0F766E",
        "showHeader": True,
        "showFooter": True,
        "showPageNumbers": True,
        "showLogo": True,
        "showGstin": True,
        "showDrugLicense": True,
        "dateFormat": "",            # Empty = inherit general.dateFormat
        "currencySymbol": "",        # Empty = inherit general.currencySymbol
        "currencyFormat": "indian",  # indian | standard
        "headerText": "",
        "footerText": "",
        "authorizedSignatoryLabel": "Authorised Pharmacist / Signatory",
        "authorizedSignatoryName": "",
        "showSignatureBlock": True,
        "termsAndConditions": "",
    },
}


class SettingsManager:
    """Thread-safe singleton settings manager."""
    _instance: Optional["SettingsManager"] = None
    _settings: Dict[str, Any] = {}

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._settings = {}
            cls._instance._loaded = False
        return cls._instance

    def _ensure_loaded(self):
        if not self._loaded:
            self.load()

    def load(self) -> Dict[str, Any]:
        """Load settings from disk, merging with defaults."""
        try:
            if os.path.exists(SETTINGS_FILE):
                with open(SETTINGS_FILE, "r", encoding="utf-8") as f:
                    stored = json.load(f)
                self._settings = self._deep_merge(DEFAULT_SETTINGS.copy(), stored)
            else:
                self._settings = DEFAULT_SETTINGS.copy()
                self.save()  # write defaults
        except Exception as e:
            logger.error(f"Failed to load settings: {e}")
            self._settings = DEFAULT_SETTINGS.copy()
        self._loaded = True
        return self._settings

    def save(self) -> bool:
        """Persist settings to disk atomically."""
        try:
            os.makedirs(os.path.dirname(SETTINGS_FILE), exist_ok=True)
            self._settings["_savedAt"] = datetime.now().isoformat()
            temp_path = SETTINGS_FILE + ".tmp"
            with open(temp_path, "w", encoding="utf-8") as f:
                json.dump(self._settings, f, indent=2, ensure_ascii=False)
            if os.path.exists(SETTINGS_FILE):
                os.replace(temp_path, SETTINGS_FILE)
            else:
                os.rename(temp_path, SETTINGS_FILE)
            return True
        except Exception as e:
            logger.error(f"Failed to save settings: {e}")
            return False

    def get_all(self) -> Dict[str, Any]:
        self._ensure_loaded()
        return self._settings.copy()

    def get_category(self, category: str) -> Dict[str, Any]:
        self._ensure_loaded()
        return self._settings.get(category, {}).copy()

    def update_category(self, category: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        self._ensure_loaded()
        if category not in self._settings:
            self._settings[category] = {}
        self._settings[category].update(updates)
        self.save()
        return self._settings[category].copy()

    def update_all(self, data: Dict[str, Any]) -> Dict[str, Any]:
        self._ensure_loaded()
        for key, value in data.items():
            if key.startswith("_"):
                continue  # protect meta keys
            if isinstance(value, dict) and isinstance(self._settings.get(key), dict):
                self._settings[key].update(value)
            else:
                self._settings[key] = value
        self.save()
        return self._settings.copy()

    def reset_to_defaults(self, category: Optional[str] = None) -> Dict[str, Any]:
        self._ensure_loaded()
        if category:
            if category in DEFAULT_SETTINGS:
                self._settings[category] = DEFAULT_SETTINGS[category].copy()
        else:
            meta = {k: self._settings[k] for k in ("_version", "_app", "_savedAt") if k in self._settings}
            self._settings = DEFAULT_SETTINGS.copy()
            self._settings.update(meta)
        self.save()
        return self._settings.copy()

    def get(self, dotted_key: str, default=None):
        """Get a value using dot notation: e.g. 'billing.invoicePrefix'"""
        self._ensure_loaded()
        parts = dotted_key.split(".")
        node = self._settings
        for part in parts:
            if isinstance(node, dict):
                node = node.get(part)
            else:
                return default
        return node if node is not None else default

    def set(self, dotted_key: str, value: Any) -> bool:
        """Set a value using dot notation."""
        self._ensure_loaded()
        parts = dotted_key.split(".")
        node = self._settings
        for part in parts[:-1]:
            node = node.setdefault(part, {})
        node[parts[-1]] = value
        return self.save()

    @staticmethod
    def _deep_merge(base: dict, override: dict) -> dict:
        """Deep-merge override into base, returning base."""
        for k, v in override.items():
            if isinstance(v, dict) and isinstance(base.get(k), dict):
                base[k] = SettingsManager._deep_merge(base[k], v)
            else:
                base[k] = v
        return base


# Singleton accessor
def get_settings_manager() -> SettingsManager:
    return SettingsManager()
