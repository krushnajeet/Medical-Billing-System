# -*- coding: utf-8 -*-
"""
Tests for Centralized Settings Manager and Local Backup/Restore System
"""
import unittest
import os
import json
import tempfile
import shutil
from datetime import datetime
from backend.settings_manager import SettingsManager, get_settings_manager
from backend.backup_manager import BackupManager, _safe_exclude_secrets


class TestSettingsManager(unittest.TestCase):
    def setUp(self):
        self.sm = get_settings_manager()

    def test_01_load_default_settings(self):
        settings = self.sm.get_all()
        self.assertIn("general", settings)
        self.assertIn("billing", settings)
        self.assertIn("inventory", settings)
        self.assertIn("backup", settings)
        self.assertEqual(settings["billing"]["invoicePrefix"], "INV-")

    def test_02_get_category(self):
        general = self.sm.get_category("general")
        self.assertIn("shopName", general)
        self.assertIn("currency", general)

    def test_03_update_category(self):
        updated = self.sm.update_category("billing", {"invoicePrefix": "TEST-"})
        self.assertEqual(updated["invoicePrefix"], "TEST-")
        # Revert
        self.sm.update_category("billing", {"invoicePrefix": "INV-"})
        self.assertEqual(self.sm.get("billing.invoicePrefix"), "INV-")

    def test_04_dot_notation_get_set(self):
        val = self.sm.get("inventory.lowStockThreshold")
        self.assertIsInstance(val, int)
        self.sm.set("inventory.lowStockThreshold", 20)
        self.assertEqual(self.sm.get("inventory.lowStockThreshold"), 20)
        # Restore
        self.sm.set("inventory.lowStockThreshold", 15)


class TestBackupManager(unittest.TestCase):
    def setUp(self):
        self.test_dir = tempfile.mkdtemp(prefix="test_aarogyam_backups_")
        self.bm = BackupManager(backup_dir=self.test_dir)

    def tearDown(self):
        shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_01_create_manual_backup(self):
        entry = self.bm.create_backup(backup_type="manual", note="Test backup")
        self.assertTrue(os.path.exists(entry["path"]))
        self.assertEqual(entry["backup_type"], "manual")
        self.assertTrue(entry["filename"].endswith(".json"))
        self.assertGreater(entry["file_size"], 100)

    def test_02_backup_json_structure(self):
        entry = self.bm.create_backup(backup_type="manual")
        with open(entry["path"], "r", encoding="utf-8") as f:
            doc = json.load(f)
        self.assertIn("backup_metadata", doc)
        self.assertIn("application_settings", doc)
        self.assertIn("data", doc)
        self.assertIn("checksum", doc["backup_metadata"])
        self.assertIn("format_version", doc["backup_metadata"])

    def test_03_verify_backup(self):
        entry = self.bm.create_backup(backup_type="manual")
        result = self.bm.verify_backup(entry["id"])
        self.assertTrue(result["verified"])

    def test_04_restore_preview(self):
        entry = self.bm.create_backup(backup_type="manual")
        preview = self.bm.get_restore_preview(entry["id"])
        self.assertTrue(preview["is_valid"])
        self.assertIn("customers", preview["record_counts"])

    def test_05_safe_exclude_secrets(self):
        dirty = {
            "name": "Admin",
            "password": "secret_password_123",
            "passwordHash": "hash123",
            "apiKey": "key123",
            "nested": {
                "token": "tok_abc",
                "normal": "value"
            }
        }
        clean = _safe_exclude_secrets(dirty)
        self.assertEqual(clean["password"], "***REDACTED***")
        self.assertEqual(clean["passwordHash"], "***REDACTED***")
        self.assertEqual(clean["apiKey"], "***REDACTED***")
        self.assertEqual(clean["nested"]["token"], "***REDACTED***")
        self.assertEqual(clean["nested"]["normal"], "value")

    def test_06_delete_backup(self):
        entry = self.bm.create_backup(backup_type="manual")
        path = entry["path"]
        self.assertTrue(os.path.exists(path))
        self.bm.delete_backup(entry["id"])
        self.assertFalse(os.path.exists(path))


if __name__ == "__main__":
    unittest.main()
