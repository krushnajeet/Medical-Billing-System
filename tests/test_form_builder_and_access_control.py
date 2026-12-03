# -*- coding: utf-8 -*-
"""
Comprehensive Unit Test Suite for Advanced Module ON/OFF, Submodule Access,
Field-Level Permissions & Dynamic Form Builder.
Verifies all 7 required test categories specified in the prompt.
"""
import os
import unittest
import json
import uuid

from fastapi.testclient import TestClient

from backend.main import app
from backend.database_adapter import get_db, medicine_to_dict, customer_to_dict
from backend.auth import create_access_token
from python_app.core.models import Medicine, Customer, User, get_iso_now
from python_app.core.module_management import ModuleManagementEngine
from python_app.core.form_builder_engine import FormBuilderEngine


class TestFormBuilderAndAccessControl(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.db = get_db()
        cls.db.load()
        FormBuilderEngine.ensure_seeded(cls.db)

        # Tokens
        cls.admin_token = create_access_token({
            "sub": "admin",
            "username": "admin",
            "userId": "usr_admin",
            "role": "SUPER_ADMIN"
        })
        cls.admin_headers = {"Authorization": f"Bearer {cls.admin_token}"}

        cls.cashier_token = create_access_token({
            "sub": "cashier1",
            "username": "cashier1",
            "userId": "usr_cashier1",
            "role": "CASHIER"
        })
        cls.cashier_headers = {"Authorization": f"Bearer {cls.cashier_token}"}

        cls.receptionist_token = create_access_token({
            "sub": "receptionist1",
            "username": "receptionist1",
            "userId": "usr_receptionist1",
            "role": "RECEPTIONIST"
        })
        cls.receptionist_headers = {"Authorization": f"Bearer {cls.receptionist_token}"}

        # Ensure cashier and receptionist users exist and are active
        with cls.db._lock:
            users = cls.db._data['tables'].setdefault('users', [])
            for u in users:
                if u.get('username') in ['cashier1', 'receptionist1']:
                    u['isActive'] = True

            if not any(u.get('username') == 'cashier1' for u in users):
                users.append({
                    "id": "usr_cashier1",
                    "username": "cashier1",
                    "fullName": "Test Cashier",
                    "role": "CASHIER",
                    "email": "cashier1@example.com",
                    "isActive": True,
                    "passwordHash": "hash",
                    "passwordSalt": "salt"
                })
            if not any(u.get('username') == 'receptionist1' for u in users):
                users.append({
                    "id": "usr_receptionist1",
                    "username": "receptionist1",
                    "fullName": "Test Receptionist",
                    "role": "RECEPTIONIST",
                    "email": "receptionist1@example.com",
                    "isActive": True,
                    "passwordHash": "hash",
                    "passwordSalt": "salt"
                })
            cls.db.save()

    # =========================================================================
    # Test 1: Module ON/OFF
    # =========================================================================
    def test_01_module_on_off_behavior(self):
        """Disable a module globally, verify 403 rejection, re-enable, verify data persists."""
        # 1. Turn suppliers module OFF
        res = self.client.put(
            "/api/modules/suppliers/status",
            json={"isEnabled": False, "reason": "Testing global module off", "force": True},
            headers=self.admin_headers
        )
        self.assertEqual(res.status_code, 200)

        # 2. Try accessing suppliers as cashier -> should be 403 Forbidden
        cashier_res = self.client.get("/api/suppliers", headers=self.cashier_headers)
        self.assertEqual(cashier_res.status_code, 403)
        detail_msg = cashier_res.json()["detail"].lower()
        self.assertTrue("disabled" in detail_msg or "deactivated" in detail_msg)

        # 3. Re-enable suppliers module
        res2 = self.client.put(
            "/api/modules/suppliers/status",
            json={"isEnabled": True, "reason": "Testing re-enabling module"},
            headers=self.admin_headers
        )
        self.assertEqual(res2.status_code, 200)

        # 4. Confirm data is intact and accessible
        admin_res = self.client.get("/api/suppliers", headers=self.admin_headers)
        self.assertEqual(admin_res.status_code, 200)

    # =========================================================================
    # Test 2: Submodule Access
    # =========================================================================
    def test_02_submodule_access_control(self):
        """Configure submodule boundaries: Receptionist cannot access patient_medical_history."""
        # Check submodule evaluation
        allowed_reg, _ = FormBuilderEngine.evaluate_submodule_permission(
            db=self.db,
            user_id="usr_receptionist1",
            user_role="RECEPTIONIST",
            is_user_active=True,
            module_id="customers",
            submodule_code="patient_registration"
        )
        self.assertTrue(allowed_reg)

        # Explicitly disable patient_medical_history for RECEPTIONIST
        FormBuilderEngine.save_role_submodule_access(
            db=self.db,
            role_id="RECEPTIONIST",
            module_id="customers",
            submodule_code="patient_medical_history",
            is_allowed=False
        )

        allowed_hist, reason = FormBuilderEngine.evaluate_submodule_permission(
            db=self.db,
            user_id="usr_receptionist1",
            user_role="RECEPTIONIST",
            is_user_active=True,
            module_id="customers",
            submodule_code="patient_medical_history"
        )
        self.assertFalse(allowed_hist)
        self.assertIn("does not have access", reason)

        # Super Admin still retains full access
        admin_hist, _ = FormBuilderEngine.evaluate_submodule_permission(
            db=self.db,
            user_id="usr_admin",
            user_role="SUPER_ADMIN",
            is_user_active=True,
            module_id="customers",
            submodule_code="patient_medical_history"
        )
        self.assertTrue(admin_hist)

    # =========================================================================
    # Test 3: Field Permissions & Backend Masking
    # =========================================================================
    def test_03_field_permissions_and_masking(self):
        """Verify Purchase Price is masked for Cashier in medicine detail and listing."""
        # 1. Fetch medicine as Admin -> purchasePrice should be visible
        admin_res = self.client.get("/api/medicines", headers=self.admin_headers)
        self.assertEqual(admin_res.status_code, 200)
        admin_meds = admin_res.json().get("medicines", [])
        self.assertTrue(len(admin_meds) > 0)
        first_med = admin_meds[0]

        # 2. Fetch medicine as Cashier -> purchasePrice must be completely masked/redacted!
        cashier_res = self.client.get("/api/medicines", headers=self.cashier_headers)
        self.assertEqual(cashier_res.status_code, 200)
        cashier_meds = cashier_res.json().get("medicines", [])
        self.assertTrue(len(cashier_meds) > 0)
        cashier_med = cashier_meds[0]

        self.assertNotIn("purchasePrice", cashier_med)
        if cashier_med.get("activeBatch"):
            self.assertNotIn("purchasePrice", cashier_med["activeBatch"])

    # =========================================================================
    # Test 4: Dynamic Form Builder (Custom Fields & Sections)
    # =========================================================================
    def test_04_dynamic_form_builder_custom_field(self):
        """Add custom section and custom dropdown field to medicine form and verify persistence."""
        unique_suffix = uuid.uuid4().hex[:6]
        sec_code = f"sec_storage_{unique_suffix}"
        fld_key = f"storage_type_{unique_suffix}"

        # 1. Add section
        sec_res = self.client.post(
            "/api/forms/medicine_form/sections",
            json={
                "sectionName": f"Storage Specs {unique_suffix}",
                "sectionCode": sec_code
            },
            headers=self.admin_headers
        )
        self.assertEqual(sec_res.status_code, 200)
        sec_id = sec_res.json()["section"]["id"]

        # 2. Add custom single_select field with dropdown options
        fld_res = self.client.post(
            "/api/forms/medicine_form/fields",
            json={
                "fieldLabel": f"Medicine Storage {unique_suffix}",
                "fieldKey": fld_key,
                "fieldType": "single_select",
                "sectionId": sec_id,
                "description": "Temperature and environmental storage requirements",
                "isRequired": False,
                "options": [
                    {"label": "Room Temperature", "value": "Room Temperature"},
                    {"label": "Refrigerated (2-8°C)", "value": "Refrigerated"},
                    {"label": "Cool & Dry Place", "value": "Cool & Dry Place"},
                    {"label": "Deep Freeze (-20°C)", "value": "Deep Freeze"}
                ]
            },
            headers=self.admin_headers
        )
        self.assertEqual(fld_res.status_code, 200)
        new_field = fld_res.json()["field"]
        self.assertEqual(new_field["fieldKey"], fld_key)
        self.assertEqual(len(new_field["options"]), 4)

        # 3. Retrieve form detail and confirm custom field and section exist
        detail_res = self.client.get("/api/forms/medicine_form", headers=self.admin_headers)
        self.assertEqual(detail_res.status_code, 200)
        form_obj = detail_res.json()["form"]
        found_fld = any(f["fieldKey"] == fld_key for f in form_obj.get("allFields", []))
        self.assertTrue(found_fld)

        # 4. Save custom field value on a medicine record
        with self.db._lock:
            meds = self.db._data['tables'].setdefault('medicines', [])
            if meds:
                meds[0].setdefault('customFields', {})[fld_key] = "Refrigerated"
                self.db.save()

        # 5. Reload and verify custom field value persists
        self.db.load()
        with self.db._lock:
            reloaded_med = self.db._data['tables']['medicines'][0]
            self.assertEqual(reloaded_med.get('customFields', {}).get(fld_key), "Refrigerated")

    # =========================================================================
    # Test 5: Role-Based vs Staff-Specific Overrides (DENY Precedence)
    # =========================================================================
    def test_05_role_vs_staff_override_deny_precedence(self):
        """Verify role allow vs staff-specific explicit DENY override."""
        # Configure role allow for a field
        FormBuilderEngine.save_field_permission(
            db=self.db,
            form_code="patient_form",
            field_key="creditLimit",
            role_id="CASHIER",
            can_view=True,
            can_edit=True
        )

        # Apply individual staff DENY override for usr_cashier1
        FormBuilderEngine.save_field_permission(
            db=self.db,
            form_code="patient_form",
            field_key="creditLimit",
            staff_id="usr_cashier1",
            can_view=False,
            is_restricted=True
        )

        # Compute effective permissions for usr_cashier1 -> must be RESTRICTED (DENY takes priority!)
        eff = FormBuilderEngine.get_effective_field_permissions(
            db=self.db,
            form_code="patient_form",
            user_role="CASHIER",
            user_id="usr_cashier1"
        )
        self.assertTrue(eff["creditLimit"]["isRestricted"])
        self.assertFalse(eff["creditLimit"]["canView"])

        # Another cashier without individual override should still inherit role ALLOW
        eff_other = FormBuilderEngine.get_effective_field_permissions(
            db=self.db,
            form_code="patient_form",
            user_role="CASHIER",
            user_id="usr_cashier2"
        )
        self.assertTrue(eff_other["creditLimit"]["canView"])
        self.assertFalse(eff_other["creditLimit"]["isRestricted"])

    # =========================================================================
    # Test 6: Data Safety & Historical Preservation
    # =========================================================================
    def test_06_data_safety_when_field_hidden_or_deactivated(self):
        """Hiding or deactivating a field must strictly preserve historical data."""
        # 1. Create a customer with chronic notes
        cust_id = f"CUST_TEST_{uuid.uuid4().hex[:6]}"
        with self.db._lock:
            custs = self.db._data['tables'].setdefault('customers', [])
            custs.append({
                "id": cust_id,
                "customerId": cust_id,
                "name": "Safety Test Patient",
                "mobile": "9998887776",
                "notes": "Highly sensitive historical medical note",
                "customFields": {"chronic_score": 95}
            })
            self.db.save()

        # 2. Deactivate/hide the field in configuration
        FormBuilderEngine.save_field_permission(
            db=self.db,
            form_code="patient_form",
            field_key="notes",
            role_id="CASHIER",
            can_view=False,
            is_restricted=True
        )

        # 3. Reload from database and verify the historical note is 100% still in the database!
        self.db.load()
        with self.db._lock:
            cust = next((c for c in self.db._data['tables']['customers'] if c.get('id') == cust_id), None)
            self.assertIsNotNone(cust)
            self.assertEqual(cust.get("notes"), "Highly sensitive historical medical note")
            self.assertEqual(cust.get("customFields", {}).get("chronic_score"), 95)

    # =========================================================================
    # Test 7: Backend Security & Mutation Rejection
    # =========================================================================
    def test_07_backend_write_mutation_rejection(self):
        """Reject unauthorized modification to restricted or read-only fields."""
        old_record = {
            "name": "Paracetamol 500mg",
            "purchasePrice": 25.0,
            "sellingPrice": 40.0
        }

        # Cashier tries to modify purchasePrice (restricted)
        mutation_payload = {
            "name": "Paracetamol 500mg",
            "purchasePrice": 10.0,  # Unauthorized modification
            "sellingPrice": 40.0
        }

        ok, msg, _ = FormBuilderEngine.validate_record_mutation(
            db=self.db,
            old_record=old_record,
            new_payload=mutation_payload,
            form_code="medicine_form",
            user_role="CASHIER",
            user_id="usr_cashier1"
        )
        self.assertFalse(ok)
        self.assertIn("do not have permission to modify", msg)

        # Super Admin modifying purchasePrice is completely allowed
        ok_admin, _, _ = FormBuilderEngine.validate_record_mutation(
            db=self.db,
            old_record=old_record,
            new_payload=mutation_payload,
            form_code="medicine_form",
            user_role="SUPER_ADMIN",
            user_id="usr_admin"
        )
        self.assertTrue(ok_admin)


if __name__ == "__main__":
    unittest.main()
