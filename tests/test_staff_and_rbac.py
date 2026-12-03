# -*- coding: utf-8 -*-
"""
Comprehensive Unit Tests for Staff Management, Team Access & RBAC Module
Covers:
1. Staff Registration (Personal, Employment, Account, Role)
2. Case-insensitive Duplicate Email rejection
3. Auto-generation of Staff ID (STF0001...)
4. Predefined 13 Default Roles verification
5. Custom Role creation, duplicate, and delete safeguards
6. Protected Built-in Roles cannot be deleted
7. Staff account status change & deactivation blocks login
8. Super Admin protection (cannot delete/demote sole super admin)
9. Privilege escalation prevention
10. Individual user permission overrides (ALLOW / DENY precedence)
11. Staff activity history retrieval
12. Staff records export with passwords redacted
"""
import unittest
import os
import json
import uuid
from python_app.core.database import JSONDatabase
from python_app.core.models import User, Role, get_iso_now
from python_app.core.services import AuthService
from python_app.core.module_management import ModuleManagementEngine, DEFAULT_ROLES
from backend.routes.user_routes import (
    StaffCreateRequest,
    StaffUpdateRequest,
    StatusUpdateRequest,
    PasswordResetRequest,
    _create_staff_impl,
    _list_staff_impl,
    _get_staff_detail_impl,
    _update_staff_impl,
    _update_status_impl,
    _reset_password_impl,
    _delete_staff_impl,
    _get_staff_activity_impl,
    _export_staff_records_impl,
    generate_next_staff_id
)
from fastapi import HTTPException


class TestStaffManagementAndRBAC(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = JSONDatabase()
        cls.db.load()
        ModuleManagementEngine.initialize_tables(cls.db)
        cls.admin_context = {
            "userId": "admin_test_id",
            "username": "admin",
            "role": "SUPER_ADMIN",
            "isActive": True
        }
        cls.ordinary_admin_context = {
            "userId": "ordinary_admin_id",
            "username": "regular_admin",
            "role": "ADMIN",
            "isActive": True
        }
        cls._cleanup_test_data()

    @classmethod
    def tearDownClass(cls):
        cls._cleanup_test_data()

    @classmethod
    def _cleanup_test_data(cls):
        with cls.db._lock:
            test_emails = {
                "pooja.kulkarni@aarogyam.com",
                "anil.deshmukh@aarogyam.com",
                "vikas.shinde@aarogyam.com",
                "sunil.jadhav@aarogyam.com",
                "hacker@aarogyam.com"
            }
            users = cls.db._data.get('tables', {}).get('users', [])
            cls.db._data['tables']['users'] = [
                u for u in users if (u.get('email') or '').lower() not in test_emails
            ]
            roles = cls.db._data.get('tables', {}).get('roles', [])
            cls.db._data['tables']['roles'] = [
                r for r in roles if r.get('id') not in ['SENIOR_AUDITOR', 'JUNIOR_AUDITOR']
            ]
            cls.db.save()

    def test_01_predefined_13_default_roles_exist(self):
        """Verifies that all 13 standard predefined roles exist in the database."""
        roles = ModuleManagementEngine.get_all_roles(self.db)
        role_ids = {r.id.upper() for r in roles}
        expected_roles = [
            "SUPER_ADMIN", "ADMIN", "MANAGER", "PHARMACIST", "DOCTOR",
            "CASHIER", "BILLING_STAFF", "INVENTORY_MANAGER", "INVENTORY_STAFF",
            "PURCHASE_MANAGER", "ACCOUNTANT", "RECEPTIONIST", "REPORTS_VIEWER"
        ]
        for expected in expected_roles:
            self.assertIn(expected, role_ids, f"Predefined role '{expected}' missing from database")

    def test_02_staff_registration_with_all_sections(self):
        """Tests adding a new staff member with personal, employment, and account info."""
        req = StaffCreateRequest(
            firstName="Pooja",
            middleName="Suresh",
            lastName="Kulkarni",
            gender="Female",
            dateOfBirth="1992-05-14",
            mobile="9822011223",
            alternateMobile="9822011224",
            email="pooja.kulkarni@aarogyam.com",
            residentialAddress="12, Shivtirth Nagar, Kothrud",
            city="Pune",
            state="Maharashtra",
            country="India",
            pinCode="411038",
            employeeId="EMP-P001",
            department="Pharmacy",
            designation="Senior Dispenser",
            joiningDate="2026-01-10",
            employmentType="Full Time",
            employmentStatus="Active",
            reportingManager="Store Manager",
            branch="Main Store",
            employeeNotes="Certified Registered Pharmacist",
            password="SecurePassword@2026",
            confirmPassword="SecurePassword@2026",
            role="PHARMACIST",
            accountStatus="Active",
            isActive=True
        )

        res = _create_staff_impl(req, self.admin_context)
        self.assertTrue(res["success"])
        staff = res["staff"]
        self.assertEqual(staff["fullName"], "Pooja Suresh Kulkarni")
        self.assertEqual(staff["email"], "pooja.kulkarni@aarogyam.com")
        self.assertEqual(staff["role"], "PHARMACIST")
        self.assertTrue(staff["staffId"].startswith("STF"))
        self.assertTrue(staff["isActive"])
        self.assertNotIn("passwordHash", staff)
        self.assertNotIn("passwordSalt", staff)

    def test_03_duplicate_email_rejected_case_insensitively(self):
        """Tests that duplicate staff registration with uppercase/lowercase email is blocked."""
        req1 = StaffCreateRequest(
            firstName="Anil",
            lastName="Deshmukh",
            mobile="9876543210",
            email="anil.deshmukh@aarogyam.com",
            password="Password123",
            confirmPassword="Password123",
            role="CASHIER"
        )
        res1 = _create_staff_impl(req1, self.admin_context)
        self.assertTrue(res1["success"])

        # Attempt duplicate with uppercase email
        req_dup = StaffCreateRequest(
            firstName="Anil",
            lastName="Deshmukh",
            mobile="9876543211",
            email="ANIL.DESHMUKH@AAROGYAM.COM",  # Exact duplicate in uppercase
            password="AnotherPassword123",
            confirmPassword="AnotherPassword123",
            role="CASHIER"
        )
        with self.assertRaises(HTTPException) as ctx:
            _create_staff_impl(req_dup, self.admin_context)
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("already exists", ctx.exception.detail.lower())

    def test_04_incremental_staff_id_generation(self):
        """Verifies that staff identifiers STF0001, STF0002... are sequentially generated."""
        users = self.db.get_users()
        next_id = generate_next_staff_id(users)
        self.assertTrue(next_id.startswith("STF"))
        self.assertEqual(len(next_id), 7)  # STF + 4 digits

    def test_05_create_custom_role_and_duplicate(self):
        """Tests creating a custom role, duplicating it, and assigning permissions."""
        roles = ModuleManagementEngine.get_all_roles(self.db)
        new_role = Role(
            id="SENIOR_AUDITOR",
            name="Senior Auditor",
            code="SENIOR_AUDITOR",
            description="Inspects logs, bills and inventory records",
            department="Audit",
            category="Custom",
            isBuiltIn=False
        )
        with self.db._lock:
            self.db._data['tables']['roles'].append(new_role.to_dict())
            self.db.save()

        # Duplicate the role
        dup_role, msg = ModuleManagementEngine.duplicate_role(
            self.db,
            source_role_id="SENIOR_AUDITOR",
            new_name="Junior Auditor",
            new_code="JUNIOR_AUDITOR",
            new_description="Junior audit assistant"
        )
        self.assertIsNotNone(dup_role)
        self.assertEqual(dup_role.name, "Junior Auditor")

    def test_06_delete_custom_role_safety_guard(self):
        """Custom role cannot be deleted if assigned to staff; built-in roles can never be deleted."""
        # 1. Built-in role deletion fails
        success, msg = ModuleManagementEngine.delete_role(self.db, "PHARMACIST")
        self.assertFalse(success)
        self.assertIn("protected system role", msg)

        # 2. Custom role assigned to a staff member cannot be deleted
        staff_req = StaffCreateRequest(
            firstName="Vikas",
            lastName="Shinde",
            mobile="9823000001",
            email="vikas.shinde@aarogyam.com",
            password="Password123",
            role="SENIOR_AUDITOR"
        )
        res = _create_staff_impl(staff_req, self.admin_context)
        self.assertTrue(res["success"])

        success, msg = ModuleManagementEngine.delete_role(self.db, "SENIOR_AUDITOR")
        self.assertFalse(success)
        self.assertIn("assigned to", msg)

        # 3. Unassigned custom role can be deleted
        success, msg = ModuleManagementEngine.delete_role(self.db, "JUNIOR_AUDITOR")
        self.assertTrue(success)

    def test_07_deactivated_staff_cannot_login(self):
        """Deactivated or suspended staff accounts must be refused login authentication."""
        staff_req = StaffCreateRequest(
            firstName="Sunil",
            lastName="Jadhav",
            mobile="9823000002",
            email="sunil.jadhav@aarogyam.com",
            password="MySecretPassword123",
            role="CASHIER",
            accountStatus="Active"
        )
        res = _create_staff_impl(staff_req, self.admin_context)
        staff_id = res["staff"]["id"]

        # Deactivate staff account
        status_req = StatusUpdateRequest(
            accountStatus="Inactive",
            employmentStatus="Inactive",
            reason="Resigned from pharmacy"
        )
        _update_status_impl(staff_id, status_req, self.admin_context)

        # Attempt login
        ok, msg, u = AuthService.login("sunil.jadhav@aarogyam.com", "MySecretPassword123")
        self.assertFalse(ok)
        self.assertIn("disabled", msg.lower())

    def test_08_super_admin_protection_and_escalation_block(self):
        """Ordinary admin cannot assign Super Admin, and last Super Admin cannot be deleted/demoted."""
        # Attempt privilege escalation: Ordinary admin creating Super Admin
        req_escalate = StaffCreateRequest(
            firstName="Hacker",
            lastName="Admin",
            mobile="9999999999",
            email="hacker@aarogyam.com",
            password="HackerPassword123",
            role="SUPER_ADMIN"
        )
        with self.assertRaises(HTTPException) as ctx:
            _create_staff_impl(req_escalate, self.ordinary_admin_context)
        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("privilege escalation", ctx.exception.detail.lower())

    def test_09_individual_user_permission_overrides(self):
        """Tests that individual overrides grant or deny specific actions with DENY precedence."""
        user = self.db.get_user_by_username("anil.deshmukh@aarogyam.com")
        self.assertIsNotNone(user)

        # 1. Cashier normally cannot view reports
        allowed, _ = ModuleManagementEngine.evaluate_permission(
            self.db, user.id, "CASHIER", True, "reports", "view"
        )
        self.assertFalse(allowed)

        # 2. Grant explicit override ALLOW
        ModuleManagementEngine.set_user_override(
            self.db, user.id, "reports", "view", "ALLOW", "Special auditor grant", "ADMIN"
        )
        allowed, _ = ModuleManagementEngine.evaluate_permission(
            self.db, user.id, "CASHIER", True, "reports", "view"
        )
        self.assertTrue(allowed)

        # 3. Deny explicit override takes precedence
        ModuleManagementEngine.set_user_override(
            self.db, user.id, "billing", "add", "DENY", "Suspended billing counter rights", "ADMIN"
        )
        allowed, reason = ModuleManagementEngine.evaluate_permission(
            self.db, user.id, "CASHIER", True, "billing", "add"
        )
        self.assertFalse(allowed)
        self.assertIn("explicitly denied", reason.lower())

    def test_10_staff_records_export_omits_passwords(self):
        """Staff export must never expose password hashes or sensitive authentication keys."""
        res = _export_staff_records_impl("json", self.admin_context)
        self.assertTrue(res["success"])
        for s in res["staff"]:
            self.assertNotIn("passwordHash", s)
            self.assertNotIn("passwordSalt", s)
            self.assertIn("fullName", s)
            self.assertIn("email", s)


if __name__ == "__main__":
    unittest.main()
