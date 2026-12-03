# -*- coding: utf-8 -*-
"""
Automated Test Suite for Access Management & Settings Separation,
RBAC Enforcement, Menu Visibility, and Security Policies.
"""
import unittest
import os
import json
from fastapi.testclient import TestClient

from backend.main import app
from backend.database_adapter import get_db
from backend.auth import create_user_session_token
from python_app.core.models import User
from backend.settings_manager import get_settings_manager

class TestAccessManagementAndSettingsSeparation(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.db = get_db()
        cls.sm = get_settings_manager()

        # Get real active admin user from DB
        cls.admin_user = cls.db.get_user_by_username("admin")
        if not cls.admin_user:
            cls.admin_user = User(
                id="79f1f037-221f-403a-aca5-36118bc2a81a",
                username="admin",
                fullName="Super Administrator",
                role="ADMIN",
                isActive=True
            )
            cls.db.create_user(cls.admin_user)

        cls.admin_token = create_user_session_token(cls.admin_user)
        cls.headers = {"Authorization": f"Bearer {cls.admin_token}"}

    def test_01_settings_contains_only_configuration_and_security_policies(self):
        """Verify settings returns general app configurations and security policies, without role access assignment."""
        res = self.client.get("/api/settings/app", headers=self.headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data.get("success"))
        settings = data.get("settings", {})

        # Settings categories must be present
        self.assertIn("general", settings)
        self.assertIn("billing", settings)
        self.assertIn("inventory", settings)
        self.assertIn("security", settings)

        # Security policies must be in settings
        sec = settings.get("security", {})
        self.assertIn("sessionTimeoutMinutes", sec)
        self.assertIn("minPasswordLength", sec)
        self.assertIn("maxLoginAttempts", sec)
        self.assertIn("lockoutDurationMinutes", sec)
        self.assertIn("enableAuditLog", sec)

        # Settings must NOT contain role permissions or staff access tables
        self.assertNotIn("roles", settings)
        self.assertNotIn("role_permissions", settings)
        self.assertNotIn("user_overrides", settings)

    def test_02_update_security_policies_via_settings(self):
        """Verify updating security policies via settings category works correctly."""
        update_payload = {
            "sessionTimeoutMinutes": 45,
            "minPasswordLength": 8,
            "maxLoginAttempts": 4,
            "lockoutDurationMinutes": 20,
            "enableAuditLog": True,
            "auditLogRetentionDays": 180
        }
        res = self.client.put("/api/settings/app/security", json=update_payload, headers=self.headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data.get("success"))
        updated_sec = data.get("settings", {})
        self.assertEqual(updated_sec.get("sessionTimeoutMinutes"), 45)
        self.assertEqual(updated_sec.get("minPasswordLength"), 8)
        self.assertEqual(updated_sec.get("maxLoginAttempts"), 4)

    def test_03_protected_system_roles_cannot_be_deleted(self):
        """Verify protected system roles (ADMIN, PHARMACIST, CASHIER) cannot be deleted."""
        for role_id in ["ADMIN", "PHARMACIST", "CASHIER"]:
            res = self.client.delete(f"/api/modules/roles/{role_id}", headers=self.headers)
            # Should be blocked with 400 Bad Request or 403 Forbidden
            self.assertIn(res.status_code, [400, 403], f"Role {role_id} should not be deletable")

    def test_04_create_and_duplicate_custom_role(self):
        """Verify custom role creation and duplication in Access Management."""
        custom_role_id = "TEST_CLERK_ROLE"
        # 1. Create custom role
        create_res = self.client.post("/api/modules/roles", json={
            "id": custom_role_id,
            "name": "Test Clerk Role",
            "description": "Custom role for front desk operations",
            "color": "#7c3aed"
        }, headers=self.headers)
        self.assertIn(create_res.status_code, [200, 400]) # 400 if already exists

        # 2. Duplicate custom role
        dup_role_id = "TEST_CLERK_COPY"
        dup_res = self.client.post(f"/api/modules/roles/{custom_role_id}/duplicate", json={
            "newRoleId": dup_role_id,
            "newRoleName": "Test Clerk Copy",
            "description": "Duplicated copy of test clerk"
        }, headers=self.headers)
        self.assertIn(dup_res.status_code, [200, 400])

        # 3. Verify roles list contains the custom role
        roles_res = self.client.get("/api/modules/roles/list", headers=self.headers)
        self.assertEqual(roles_res.status_code, 200)
        roles = roles_res.json().get("roles", [])
        role_ids = [r.get("id") or r.get("code") for r in roles]
        self.assertIn(custom_role_id, role_ids)

        # Cleanup custom role
        self.client.delete(f"/api/modules/roles/{dup_role_id}", headers=self.headers)
        self.client.delete(f"/api/modules/roles/{custom_role_id}", headers=self.headers)

    def test_05_module_on_off_switchboard(self):
        """Verify turning a module OFF and ON via Access Management works and persists."""
        target_mod = "ai_copilot"

        # Turn OFF
        off_res = self.client.put(f"/api/modules/{target_mod}/status", json={
            "isEnabled": False,
            "reason": "Disabled for scheduled maintenance"
        }, headers=self.headers)
        self.assertEqual(off_res.status_code, 200)

        # Check module status
        get_res = self.client.get(f"/api/modules/{target_mod}", headers=self.headers)
        self.assertEqual(get_res.status_code, 200)
        self.assertFalse(get_res.json()["module"]["isEnabled"])

        # Turn back ON
        on_res = self.client.put(f"/api/modules/{target_mod}/status", json={
            "isEnabled": True,
            "reason": "Re-enabled after maintenance"
        }, headers=self.headers)
        self.assertEqual(on_res.status_code, 200)
        get_res2 = self.client.get(f"/api/modules/{target_mod}", headers=self.headers)
        self.assertTrue(get_res2.json()["module"]["isEnabled"])

    def test_06_feature_permissions_matrix_update(self):
        """Verify bulk feature permissions update for a role."""
        role_id = "CASHIER"
        perms = {
            "billing": ["view", "add", "search", "print"],
            "medicines": ["view", "search"]
        }
        res = self.client.put(f"/api/modules/roles/{role_id}/permissions-bulk", json={
            "permissions": perms
        }, headers=self.headers)
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json().get("success"))

        # Verify matrix returns updated permissions
        matrix_res = self.client.get("/api/modules/roles/matrix", headers=self.headers)
        self.assertEqual(matrix_res.status_code, 200)
        mat = matrix_res.json().get("matrix", {}).get(role_id, {}).get("permissions", {})
        self.assertIn("billing", mat)
        self.assertIn("view", mat["billing"])
        self.assertIn("add", mat["billing"])

    def test_07_staff_individual_override_precedence(self):
        """Verify individual user overrides take precedence over inherited role permissions."""
        # Find or create a test staff member
        users = self.db.get_users()
        cashier = next((u for u in users if u.role == "CASHIER"), None)
        if not cashier:
            cashier = User(id="test_cashier_override", username="test_cashier", role="CASHIER", fullName="Test Cashier")
            self.db.create_user(cashier)

        # 1. Add explicit DENY override on billing delete
        override_res = self.client.put(f"/api/modules/users/{cashier.id}/overrides", json={
            "moduleId": "billing",
            "action": "delete",
            "effect": "DENY",
            "reason": "Restricted by store manager"
        }, headers=self.headers)
        self.assertEqual(override_res.status_code, 200)

        # 2. Check effective breakdown
        breakdown_res = self.client.get(f"/api/modules/users/{cashier.id}/permissions", headers=self.headers)
        self.assertEqual(breakdown_res.status_code, 200)
        data = breakdown_res.json()
        overrides = data.get("overrides", [])
        self.assertTrue(any(o["moduleId"] == "billing" and o["action"] == "delete" and o["effect"] == "DENY" for o in overrides))

    def test_08_form_field_level_permissions(self):
        """Verify field-level permissions can be saved and queried."""
        form_code = "patient_form"
        role_id = "CASHIER"
        field_perms = [
            {"fieldKey": "patientName", "canView": True, "canAdd": True, "canEdit": True, "isRequired": True},
            {"fieldKey": "phone", "canView": True, "canAdd": True, "canEdit": True, "isRequired": True},
            {"fieldKey": "email", "canView": True, "canAdd": True, "canEdit": False, "isRequired": False}
        ]
        save_res = self.client.put(f"/api/forms/{form_code}/permissions", json={
            "roleId": role_id,
            "permissions": field_perms
        }, headers=self.headers)
        self.assertEqual(save_res.status_code, 200)

        # Fetch field permissions
        get_res = self.client.get(f"/api/forms/{form_code}/permissions?roleId={role_id}", headers=self.headers)
        self.assertEqual(get_res.status_code, 200)
        perms = get_res.json().get("permissions", [])
        self.assertTrue(len(perms) >= 3)
        email_perm = next((p for p in perms if p.get("fieldKey") == "email"), None)
        self.assertIsNotNone(email_perm)
        self.assertFalse(email_perm.get("canEdit"))

if __name__ == "__main__":
    unittest.main()
