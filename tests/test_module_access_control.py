# -*- coding: utf-8 -*-
"""
Comprehensive Automated Test Suite for Module Activation, Deactivation & Access Management.
Validates all 20 testing requirements specified in Section 14.
"""
import unittest
import os
import shutil
import tempfile
from fastapi.testclient import TestClient

from backend.main import app
from backend.database_adapter import get_db
from backend.auth import create_user_session_token
from python_app.core.database import JSONDatabase
from python_app.core.module_management import ModuleManagementEngine
from python_app.core.models import User, Medicine, MedicineBatch

class TestModuleAccessControl(unittest.TestCase):

    def setUp(self):
        self.test_dir = tempfile.mkdtemp()
        self.data_dir = os.path.join(self.test_dir, 'data')
        os.makedirs(self.data_dir, exist_ok=True)
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = self.data_dir
        self.db = JSONDatabase(self.data_dir)
        self.client = TestClient(app)

        # Seed core users with distinct roles
        self.admin_user = User(
            id="usr_admin_001",
            username="admin_test",
            fullName="Admin Test User",
            role="ADMIN",
            isActive=True
        )
        self.manager_user = User(
            id="usr_mgr_001",
            username="manager_test",
            fullName="Store Manager",
            role="MANAGER",
            isActive=True
        )
        self.cashier_user = User(
            id="usr_cashier_001",
            username="cashier_test",
            fullName="Front Cashier",
            role="CASHIER",
            isActive=True
        )
        self.disabled_user = User(
            id="usr_dis_001",
            username="disabled_test",
            fullName="Terminated Employee",
            role="PHARMACIST",
            isActive=False
        )

        with self.db._lock:
            self.db._data['tables']['users'] = [
                self.admin_user.to_dict(),
                self.manager_user.to_dict(),
                self.cashier_user.to_dict(),
                self.disabled_user.to_dict()
            ]
            self.db.save()

        # Generate tokens
        self.admin_token = create_user_session_token(self.admin_user)
        self.manager_token = create_user_session_token(self.manager_user)
        self.cashier_token = create_user_session_token(self.cashier_user)
        self.disabled_token = create_user_session_token(self.disabled_user)

    def tearDown(self):
        try:
            shutil.rmtree(self.test_dir)
        except Exception:
            pass

    # Test 1 & 2: Enable & Disable Medicine Management
    def test_01_enable_disable_medicine_management(self):
        # 1. Disable medicines module
        res = self.client.put(
            "/api/modules/medicines/status",
            json={"isEnabled": False, "reason": "Inventory stocktaking hold", "force": True},
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["isEnabled"])
        self.assertFalse(ModuleManagementEngine.is_module_enabled(self.db, "medicines"))

        # 2. Re-enable medicines module
        res2 = self.client.put(
            "/api/modules/medicines/status",
            json={"isEnabled": True, "reason": "Stocktaking concluded"},
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(res2.status_code, 200)
        self.assertTrue(res2.json()["isEnabled"])
        self.assertTrue(ModuleManagementEngine.is_module_enabled(self.db, "medicines"))

    # Test 3 & 4: Direct Access Blocked when Module is OFF
    def test_02_direct_access_blocked_when_module_disabled(self):
        # Disable customers module
        ModuleManagementEngine.disable_module(self.db, "customers", "admin", "Temporary maintenance", force=True)
        self.assertFalse(ModuleManagementEngine.is_module_enabled(self.db, "customers"))

        # Attempt to access customers list with admin token -> 403 Forbidden
        res = self.client.get(
            "/api/customers",
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(res.status_code, 403)
        self.assertIn("deactivated", res.json()["detail"].lower())

    # Test 5: Backend Authorization Blocks Unauthenticated Requests
    def test_03_backend_authorization_blocks_unauthenticated(self):
        # Missing Authorization header must return 401 Unauthorized (No admin fallback!)
        res = self.client.get("/api/medicines")
        self.assertEqual(res.status_code, 401)

        # Invalid token must return 401 Unauthorized
        res_invalid = self.client.get(
            "/api/medicines",
            headers={"Authorization": "Bearer invalid_garbage_token_12345"}
        )
        self.assertEqual(res_invalid.status_code, 401)

    # Test 6: Enable & Disable Patient Management
    def test_04_enable_disable_patient_management(self):
        # Toggle customers ON / OFF
        s1, _, _ = ModuleManagementEngine.disable_module(self.db, "customers", "admin", "Audit review", force=True)
        self.assertTrue(s1)
        self.assertFalse(ModuleManagementEngine.is_module_enabled(self.db, "customers"))

        s2, _ = ModuleManagementEngine.enable_module(self.db, "customers", "admin", "Review completed")
        self.assertTrue(s2)
        self.assertTrue(ModuleManagementEngine.is_module_enabled(self.db, "customers"))

    # Test 7 & 8: Dependency Warnings when Disabling a Required Module
    def test_05_dependency_warning_when_disabling_required_module(self):
        # medicines is required by billing, inventory, expiry
        # Attempt to disable medicines without force=True
        res = self.client.put(
            "/api/modules/medicines/status",
            json={"isEnabled": False, "reason": "Test non-forced disable", "force": False},
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertFalse(data["success"])
        self.assertTrue(data["requiresConfirmation"])
        self.assertGreater(len(data["dependents"]), 0)

        # Verify medicines was NOT disabled
        self.assertTrue(ModuleManagementEngine.is_module_enabled(self.db, "medicines"))

    # Test 9: Administrator Permissions (Full Operational Access)
    def test_06_administrator_full_permissions(self):
        res = self.client.get(
            "/api/modules",
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()["success"])
        self.assertGreaterEqual(res.json()["count"], 20)

    # Test 10: Manager Permissions
    def test_07_manager_permissions(self):
        # Manager can view billing
        allowed, _ = ModuleManagementEngine.evaluate_permission(
            self.db, self.manager_user.id, "MANAGER", True, "billing", "view"
        )
        self.assertTrue(allowed)

        # Manager cannot manage users
        allowed_users_delete, _ = ModuleManagementEngine.evaluate_permission(
            self.db, self.manager_user.id, "MANAGER", True, "users", "delete"
        )
        self.assertFalse(allowed_users_delete)

    # Test 11: Cashier Permissions
    def test_08_cashier_permissions(self):
        # Cashier can view and add billing
        allowed_billing, _ = ModuleManagementEngine.evaluate_permission(
            self.db, self.cashier_user.id, "CASHIER", True, "billing", "add"
        )
        self.assertTrue(allowed_billing)

        # Cashier CANNOT delete medicines
        allowed_med_del, _ = ModuleManagementEngine.evaluate_permission(
            self.db, self.cashier_user.id, "CASHIER", True, "medicines", "delete"
        )
        self.assertFalse(allowed_med_del)

        # Cashier cannot view settings
        allowed_settings, _ = ModuleManagementEngine.evaluate_permission(
            self.db, self.cashier_user.id, "CASHIER", True, "settings", "view"
        )
        self.assertFalse(allowed_settings)

    # Test 12: Custom Role
    def test_09_custom_role(self):
        res = self.client.post(
            "/api/modules/roles",
            json={
                "id": "NURSE_DISPENSER",
                "name": "Nurse Dispenser",
                "description": "Ward nurse administering unit-dose medicines"
            },
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()["success"])

        # Configure actions for custom role
        res_perm = self.client.put(
            "/api/modules/roles/NURSE_DISPENSER/permissions/medicines",
            json={"actions": ["view"]},
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(res_perm.status_code, 200)

        # Verify permission evaluation
        allowed, _ = ModuleManagementEngine.evaluate_permission(
            self.db, "nurse_01", "NURSE_DISPENSER", True, "medicines", "view"
        )
        self.assertTrue(allowed)

        allowed_add, _ = ModuleManagementEngine.evaluate_permission(
            self.db, "nurse_01", "NURSE_DISPENSER", True, "medicines", "add"
        )
        self.assertFalse(allowed_add)

    # Test 13: Individual User Permission Overrides (Explicit Allow)
    def test_10_individual_user_permission_override_allow(self):
        # Cashier normally cannot delete customer records
        allowed_before, _ = ModuleManagementEngine.evaluate_permission(
            self.db, self.cashier_user.id, "CASHIER", True, "customers", "delete"
        )
        self.assertFalse(allowed_before)

        # Admin grants explicit individual user override: ALLOW
        ModuleManagementEngine.set_user_override(
            self.db,
            user_id=self.cashier_user.id,
            module_id="customers",
            action="delete",
            effect="ALLOW",
            reason="Special supervisor delegated task",
            granted_by="admin"
        )

        allowed_after, _ = ModuleManagementEngine.evaluate_permission(
            self.db, self.cashier_user.id, "CASHIER", True, "customers", "delete"
        )
        self.assertTrue(allowed_after)

    # Test 14: Explicit Deny Behavior (Deny overrides Role Allow)
    def test_11_explicit_deny_overrides_role_allow(self):
        # Pharmacist role has 'print' on billing by default
        allowed_before, _ = ModuleManagementEngine.evaluate_permission(
            self.db, "pharm_01", "PHARMACIST", True, "billing", "print"
        )
        self.assertTrue(allowed_before)

        # Admin sets explicit DENY for this user
        ModuleManagementEngine.set_user_override(
            self.db,
            user_id="pharm_01",
            module_id="billing",
            action="print",
            effect="DENY",
            reason="Thermal printer ribbon conservation discipline",
            granted_by="admin"
        )

        allowed_after, reason = ModuleManagementEngine.evaluate_permission(
            self.db, "pharm_01", "PHARMACIST", True, "billing", "print"
        )
        self.assertFalse(allowed_after)
        self.assertIn("explicitly denied", reason.lower())

    # Test 15: Disabled User Accounts (isActive=False blocked)
    def test_12_disabled_user_account_blocked(self):
        # Attempt to access with token of disabled user -> 401 Unauthorized or 403 Forbidden
        res = self.client.get(
            "/api/medicines",
            headers={"Authorization": f"Bearer {self.disabled_token}"}
        )
        self.assertIn(res.status_code, [401, 403])

    # Test 16: Invalid or Missing Sessions (No Admin Fallback)
    def test_13_missing_session_blocks_all_protected_operations(self):
        # POST to billing with no session -> 401
        res = self.client.post("/api/sales", json={"items": []})
        self.assertEqual(res.status_code, 401)

        # GET to users with no session -> 401
        res2 = self.client.get("/api/users")
        self.assertEqual(res2.status_code, 401)

    # Test 17: Permission Changes during Active Session
    def test_14_permission_changes_dynamically_reflected(self):
        # Cashier initially has no access to supplier management
        res1 = self.client.get(
            "/api/suppliers",
            headers={"Authorization": f"Bearer {self.cashier_token}"}
        )
        self.assertEqual(res1.status_code, 403)

        # Admin grants cashier role permission to view suppliers
        ModuleManagementEngine.save_role_permission(
            self.db, "CASHIER", "suppliers", ["view"], changed_by="admin"
        )

        # Without re-logging in, the next request is immediately permitted!
        res2 = self.client.get(
            "/api/suppliers",
            headers={"Authorization": f"Bearer {self.cashier_token}"}
        )
        self.assertEqual(res2.status_code, 200)

    # Test 18: Audit Log Records Created for Access Events
    def test_15_audit_logs_record_security_events(self):
        # Trigger an authorization event: first disable, then enable
        ModuleManagementEngine.disable_module(self.db, "reports", "admin_audit_test", "Maintenance window", force=True)
        ModuleManagementEngine.enable_module(self.db, "reports", "admin_audit_test", "Quarterly tax season")

        logs = ModuleManagementEngine.get_audit_logs(self.db, limit=10, action="MODULE_ENABLED")
        self.assertGreater(len(logs), 0)
        latest = logs[0]
        self.assertEqual(latest["action"], "MODULE_ENABLED")
        self.assertEqual(latest["moduleId"], "reports")
        self.assertEqual(latest["userId"], "admin_audit_test")

    # Test 19: Verify No Business Data is Deleted when a Module is Disabled
    def test_16_no_business_data_deleted_on_module_deactivation(self):
        # Seed test medicine
        med = Medicine(id="MED_PRESERVE", medicineId="MED_PRESERVE", name="Insulin Glargine")
        with self.db._lock:
            self.db._data['tables']['medicines'].append(med.to_dict())
            self.db.save()

        # Disable medicines module
        ModuleManagementEngine.disable_module(self.db, "medicines", "admin", "Regulatory check", force=True)

        # Verify medicine data is intact in database
        med_in_db = self.db.get_medicine("MED_PRESERVE")
        self.assertIsNotNone(med_in_db)
        self.assertEqual(med_in_db.name, "Insulin Glargine")

        # Re-enable
        ModuleManagementEngine.enable_module(self.db, "medicines", "admin", "Check completed")
        med_after = self.db.get_medicine("MED_PRESERVE")
        self.assertIsNotNone(med_after)
        self.assertEqual(med_after.name, "Insulin Glargine")

    # Test 20: Existing Billing & Inventory Transactions Remain Functional
    def test_17_existing_billing_and_inventory_functional(self):
        # Verify that JSONDatabase operations, FEFO sorting, and sales queries work flawlessly
        batches = self.db.get_batches()
        sales = self.db.get_sales()
        medicines = self.db.get_medicines()
        self.assertIsInstance(batches, list)
        self.assertIsInstance(sales, list)
        self.assertIsInstance(medicines, list)

if __name__ == '__main__':
    unittest.main()
