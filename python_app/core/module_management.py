# -*- coding: utf-8 -*-
"""
Centralized Module Management & Access Control Engine for Aarogyam Medical Billing
Handles module registration, ON/OFF status, dependency tracking, role permissions,
user permission overrides, and security audit logging.
"""
import os
import uuid
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional, Tuple

from python_app.core.models import (
    ApplicationModule,
    Role,
    RolePermission,
    UserPermissionOverride,
    AuthorizationAuditLog,
    get_iso_now
)

# Standard actions supported across all modules
ALL_ACTIONS = ['view', 'add', 'edit', 'delete', 'approve', 'export', 'print', 'manage_settings']

# Official List of Real Medical Billing Modules
DEFAULT_MODULES = [
    {
        "id": "dashboard",
        "name": "Dashboard",
        "category": "Core POS",
        "description": "Executive dashboard with revenue telemetry, sales velocity and KPI metrics",
        "icon": "LayoutDashboard",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": []
    },
    {
        "id": "medicines",
        "name": "Medicine Management",
        "category": "Inventory",
        "description": "Medicine formulation catalog, drug salts, pack sizes, OTC & Schedule H/H1/NRx classifications",
        "icon": "Pill",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": []
    },
    {
        "id": "inventory",
        "name": "Inventory Management",
        "category": "Inventory",
        "description": "Batch tracking, stock balances, cost/selling valuation, low-stock alerts and location racks",
        "icon": "PackageSearch",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["medicines"]
    },
    {
        "id": "expiry",
        "name": "Expiry Management",
        "category": "Inventory",
        "description": "FEFO expiry surveillance, near-expiry alerts, quarantine holds and batch disposal",
        "icon": "AlertTriangle",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["medicines", "inventory"]
    },
    {
        "id": "billing",
        "name": "Sales Billing",
        "category": "Core POS",
        "description": "POS billing counter, barcode scanning, doctor selection, split payments and invoice issuance",
        "icon": "ShoppingCart",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["medicines", "inventory"]
    },
    {
        "id": "customers",
        "name": "Patient Management",
        "category": "Parties & CRM",
        "description": "Patient directory, chronic profiles, credit khata ledgers, prescription records and loyalty",
        "icon": "Users",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": []
    },
    {
        "id": "doctors",
        "name": "Doctors Directory",
        "category": "Parties & CRM",
        "description": "Consulting and referring doctors, medical registration numbers, clinics and referrals",
        "icon": "Stethoscope",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": []
    },
    {
        "id": "suppliers",
        "name": "Supplier Management",
        "category": "Parties & CRM",
        "description": "Medicine distributors, wholesalers, pharma companies, DL/GSTIN verification and vendor ledgers",
        "icon": "Building2",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": []
    },
    {
        "id": "purchases",
        "name": "Purchase Management",
        "category": "Inventory",
        "description": "Inward distributor purchases, Goods Receipt Notes (GRN), invoice entry and stock inwards",
        "icon": "Truck",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["suppliers", "medicines"]
    },
    {
        "id": "patient_returns",
        "name": "Patient Returns",
        "category": "Returns & Credit",
        "description": "Patient sales returns, original bill verification, return conditions and credit vouchers",
        "icon": "RotateCcw",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["billing", "inventory"]
    },
    {
        "id": "supplier_returns",
        "name": "Supplier Returns",
        "category": "Returns & Credit",
        "description": "Supplier purchase returns, distributor debit notes, batch recalls and damaged drug claims",
        "icon": "ArrowLeftRight",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["purchases", "inventory"]
    },
    {
        "id": "return_history",
        "name": "Return History",
        "category": "Returns & Credit",
        "description": "Consolidated timeline and audit records of all patient and supplier return transactions",
        "icon": "History",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["patient_returns", "supplier_returns"]
    },
    {
        "id": "payments",
        "name": "Payment Management",
        "category": "Finance & Accounts",
        "description": "Customer khata settlements, distributor payouts, cash, UPI QR and multi-mode transactions",
        "icon": "CreditCard",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["customers", "suppliers"]
    },
    {
        "id": "accounts",
        "name": "Accounts Management",
        "category": "Finance & Accounts",
        "description": "General ledger, customer/vendor statements, cash day book and financial reconciliations",
        "icon": "BookOpen",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["customers", "suppliers"]
    },
    {
        "id": "reports",
        "name": "Reports & Analytics",
        "category": "Governance & System",
        "description": "Tax reports (GSTR-1, GSTR-3B), sales summaries, profit margins, velocity analysis and CSV exports",
        "icon": "BarChart3",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["billing", "purchases"]
    },
    {
        "id": "invoices_pdf",
        "name": "Invoice & PDF Management",
        "category": "Core POS",
        "description": "Thermal receipt formatting, PDF tax invoices, debit/credit note vouchers and report generation",
        "icon": "FileText",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": ["billing"]
    },
    {
        "id": "backup",
        "name": "Backup & Restore",
        "category": "Governance & System",
        "description": "Disaster recovery, automated local snapshots, atomic store exports and database restoration",
        "icon": "Database",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": []
    },
    {
        "id": "users",
        "name": "User Management",
        "category": "Governance & System",
        "description": "Staff authentication credentials, role assignments, permissions and terminal access controls",
        "icon": "ShieldCheck",
        "isEnabled": True,
        "isSystemCritical": True,
        "dependencies": []
    },
    {
        "id": "appearance",
        "name": "Appearance & Customization",
        "category": "Governance & System",
        "description": "Theme presets, 24 color shade pickers, typography hierarchy, layout density and WCAG accessibility",
        "icon": "Palette",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": []
    },
    {
        "id": "settings",
        "name": "System Settings",
        "category": "Governance & System",
        "description": "Pharmacy store identity, drug license registration, GSTIN, hardware configuration and receipt footers",
        "icon": "Settings",
        "isEnabled": True,
        "isSystemCritical": True,
        "dependencies": []
    },
    {
        "id": "audit_logs",
        "name": "Audit Logs",
        "category": "Governance & System",
        "description": "Tamper-evident audit trail of module status changes, permission grants, access attempts and security events",
        "icon": "FileCheck",
        "isEnabled": True,
        "isSystemCritical": True,
        "dependencies": []
    },
    {
        "id": "ai_copilot",
        "name": "Medical AI Copilot",
        "category": "Core POS",
        "description": "ChatGPT-style AI assistant for drug interaction checking, dosage verification and natural language billing",
        "icon": "Sparkles",
        "isEnabled": True,
        "isSystemCritical": False,
        "dependencies": []
    }
]

DEFAULT_ROLES = [
    {
        "id": "SUPER_ADMIN",
        "name": "Super Administrator",
        "description": "Unrestricted master system access across all modules and configuration. Cannot be locked out or deleted.",
        "isBuiltIn": True
    },
    {
        "id": "ADMIN",
        "name": "Administrator",
        "description": "Administrative authority over pharmacy operations, module management, user management and system settings.",
        "isBuiltIn": True
    },
    {
        "id": "MANAGER",
        "name": "Store Manager",
        "description": "Operational oversight with approvals, inventory control, full billing, returns, and business report visibility.",
        "isBuiltIn": True
    },
    {
        "id": "PHARMACIST",
        "name": "Pharmacist",
        "description": "Licensed pharmacist handling medicine dispensing, patient khata, prescription verification and sales returns.",
        "isBuiltIn": True
    },
    {
        "id": "CASHIER",
        "name": "Cashier",
        "description": "Point-of-sale checkout, cash/UPI receipt collection, customer creation and receipt printing.",
        "isBuiltIn": True
    },
    {
        "id": "INVENTORY_STAFF",
        "name": "Inventory Staff",
        "description": "Warehouse and stock inward operations, GRN processing, stock adjustments and expiry surveillance.",
        "isBuiltIn": True
    },
    {
        "id": "ACCOUNTANT",
        "name": "Accountant",
        "description": "Financial accounting, customer and supplier ledger reconciliation, GST reporting and payments.",
        "isBuiltIn": True
    },
    {
        "id": "REPORTS_VIEWER",
        "name": "Reports Viewer",
        "description": "Read-only auditor access to operational dashboards, reports, and audit logs.",
        "isBuiltIn": True
    }
]

def get_default_role_permissions(role_id: str) -> Dict[str, List[str]]:
    """Returns factory default module actions for a given role ID."""
    role_id_clean = role_id.upper().strip()

    if role_id_clean in ["SUPER_ADMIN", "ADMIN"]:
        return {m["id"]: list(ALL_ACTIONS) for m in DEFAULT_MODULES}

    if role_id_clean == "MANAGER":
        perms = {}
        for m in DEFAULT_MODULES:
            mid = m["id"]
            if mid in ["settings", "users"]:
                perms[mid] = ["view"]
            elif mid == "audit_logs":
                perms[mid] = ["view", "export"]
            else:
                perms[mid] = ["view", "add", "edit", "approve", "export", "print"]
        return perms

    if role_id_clean == "PHARMACIST":
        return {
            "dashboard": ["view"],
            "billing": ["view", "add", "edit", "print"],
            "patient_returns": ["view", "add", "edit", "print"],
            "return_history": ["view"],
            "medicines": ["view"],
            "inventory": ["view"],
            "expiry": ["view"],
            "customers": ["view", "add", "edit"],
            "doctors": ["view", "add", "edit"],
            "invoices_pdf": ["view", "print"],
            "ai_copilot": ["view", "add"]
        }

    if role_id_clean == "CASHIER":
        return {
            "billing": ["view", "add", "print"],
            "customers": ["view", "add"],
            "medicines": ["view"],
            "invoices_pdf": ["view", "print"]
        }

    if role_id_clean == "INVENTORY_STAFF":
        return {
            "medicines": ["view", "add", "edit", "export", "print"],
            "inventory": ["view", "add", "edit", "export", "print"],
            "expiry": ["view", "add", "edit", "export", "print"],
            "purchases": ["view", "add", "edit", "print"],
            "supplier_returns": ["view", "add", "edit", "print"],
            "return_history": ["view"],
            "suppliers": ["view"]
        }

    if role_id_clean == "ACCOUNTANT":
        return {
            "dashboard": ["view"],
            "accounts": ["view", "add", "edit", "export", "print"],
            "payments": ["view", "add", "edit", "export", "print"],
            "reports": ["view", "export", "print"],
            "customers": ["view"],
            "suppliers": ["view"],
            "invoices_pdf": ["view", "print"]
        }

    if role_id_clean == "REPORTS_VIEWER":
        return {
            "dashboard": ["view"],
            "reports": ["view", "export", "print"],
            "return_history": ["view", "export"],
            "audit_logs": ["view"]
        }

    return {}


class ModuleManagementEngine:
    """Central engine orchestrating module lifecycle, dependencies, and authorization."""

    @staticmethod
    def initialize_tables(db) -> None:
        """Ensures all security and module tables exist with default seeds."""
        with db._lock:
            tables = db._data.setdefault('tables', {})
            for t in [
                'application_modules',
                'module_status_history',
                'roles',
                'role_permissions',
                'user_permission_overrides',
                'authorization_audit_logs'
            ]:
                if t not in tables:
                    tables[t] = []

            # 1. Seed default modules if empty
            if not tables['application_modules']:
                now = get_iso_now()
                for mod_def in DEFAULT_MODULES:
                    m = ApplicationModule(
                        id=mod_def["id"],
                        name=mod_def["name"],
                        category=mod_def["category"],
                        description=mod_def["description"],
                        icon=mod_def["icon"],
                        isEnabled=mod_def["isEnabled"],
                        isSystemCritical=mod_def["isSystemCritical"],
                        dependencies=mod_def["dependencies"],
                        createdAt=now,
                        updatedAt=now,
                        lastStatusChangedBy="SYSTEM",
                        lastStatusChangeReason="Initial System Provisioning"
                    )
                    tables['application_modules'].append(m.to_dict())

            # 2. Seed default roles if empty
            if not tables['roles']:
                now = get_iso_now()
                for r_def in DEFAULT_ROLES:
                    r = Role(
                        id=r_def["id"],
                        name=r_def["name"],
                        description=r_def["description"],
                        isBuiltIn=r_def["isBuiltIn"],
                        createdAt=now,
                        updatedAt=now
                    )
                    tables['roles'].append(r.to_dict())

            # 3. Seed default role permissions if empty
            if not tables['role_permissions']:
                now = get_iso_now()
                for r_def in DEFAULT_ROLES:
                    rid = r_def["id"]
                    perms = get_default_role_permissions(rid)
                    for mid, acts in perms.items():
                        rp = RolePermission(
                            roleId=rid,
                            moduleId=mid,
                            actions=acts,
                            updatedAt=now
                        )
                        tables['role_permissions'].append(rp.to_dict())

            db.save()

    @staticmethod
    def get_all_modules(db) -> List[ApplicationModule]:
        with db._lock:
            raw = db._data.get('tables', {}).get('application_modules', [])
            return [ApplicationModule.from_dict(d) for d in raw]

    @staticmethod
    def get_module(db, module_id: str) -> Optional[ApplicationModule]:
        with db._lock:
            raw = db._data.get('tables', {}).get('application_modules', [])
            for d in raw:
                if d.get('id') == module_id or d.get('_id') == module_id:
                    return ApplicationModule.from_dict(d)
            return None

    @staticmethod
    def is_module_enabled(db, module_id: str) -> bool:
        """Returns True if the module is globally ON. Returns False if OFF or unregistered."""
        m = ModuleManagementEngine.get_module(db, module_id)
        if not m:
            return False
        return bool(m.isEnabled)

    @staticmethod
    def get_active_dependents(db, module_id: str) -> List[ApplicationModule]:
        """Returns list of currently ENABLED modules that declare a dependency on module_id."""
        modules = ModuleManagementEngine.get_all_modules(db)
        dependents = []
        for m in modules:
            if m.isEnabled and module_id in m.dependencies:
                dependents.append(m)
        return dependents

    @staticmethod
    def check_module_dependencies(db, module_id: str) -> Tuple[bool, List[str]]:
        """
        Verifies if all dependencies for module_id are currently ENABLED.
        Returns (is_satisfied, list_of_missing_or_disabled_dependencies).
        """
        m = ModuleManagementEngine.get_module(db, module_id)
        if not m:
            return False, ["Module not found"]

        missing = []
        for dep_id in m.dependencies:
            dep_module = ModuleManagementEngine.get_module(db, dep_id)
            if not dep_module or not dep_module.isEnabled:
                missing.append(dep_id)

        return len(missing) == 0, missing

    @staticmethod
    def enable_module(db, module_id: str, changed_by: str, reason: str = "") -> Tuple[bool, str]:
        """
        Enables a module after verifying that its required dependencies are active.
        """
        m = ModuleManagementEngine.get_module(db, module_id)
        if not m:
            return False, f"Module '{module_id}' not found."

        if m.isEnabled:
            return True, f"Module '{m.name}' is already enabled."

        # Check dependencies
        satisfied, missing = ModuleManagementEngine.check_module_dependencies(db, module_id)
        if not satisfied:
            missing_names = []
            for mid in missing:
                d = ModuleManagementEngine.get_module(db, mid)
                missing_names.append(d.name if d else mid)
            return False, f"Cannot enable '{m.name}': Required dependent modules must be enabled first: {', '.join(missing_names)}"

        now = get_iso_now()
        with db._lock:
            raw_modules = db._data['tables']['application_modules']
            for d in raw_modules:
                if d.get('id') == module_id:
                    d['isEnabled'] = True
                    d['updatedAt'] = now
                    d['lastStatusChangedBy'] = changed_by
                    d['lastStatusChangeReason'] = reason or "Enabled by administrator"
                    break

            # Record history
            hist = db._data['tables'].setdefault('module_status_history', [])
            hist.append({
                "id": str(uuid.uuid4()),
                "moduleId": module_id,
                "previousStatus": "DISABLED",
                "newStatus": "ENABLED",
                "changedBy": changed_by,
                "reason": reason or "Enabled by administrator",
                "timestamp": now
            })

            # Record audit log
            ModuleManagementEngine.log_audit(
                db=db,
                user_id=changed_by,
                username=changed_by,
                action="MODULE_ENABLED",
                module_id=module_id,
                previous_value="DISABLED",
                new_value="ENABLED",
                result="SUCCESS",
                reason=reason or "Module enabled successfully"
            )

            db.save()

        return True, f"Module '{m.name}' has been successfully enabled."

    @staticmethod
    def disable_module(db, module_id: str, changed_by: str, reason: str = "", force: bool = False) -> Tuple[bool, str, List[dict]]:
        """
        Safely disables a module. If other enabled modules depend on it, returns a warning
        with list of dependents unless force=True is explicitly specified.
        """
        m = ModuleManagementEngine.get_module(db, module_id)
        if not m:
            return False, f"Module '{module_id}' not found.", []

        if m.isSystemCritical:
            return False, f"Module '{m.name}' is a system-critical core module and cannot be deactivated.", []

        if not m.isEnabled:
            return True, f"Module '{m.name}' is already disabled.", []

        # Check for active dependents
        active_dependents = ModuleManagementEngine.get_active_dependents(db, module_id)
        dependents_info = [{"id": dep.id, "name": dep.name, "category": dep.category} for dep in active_dependents]

        if active_dependents and not force:
            dep_names = [dep.name for dep in active_dependents]
            return False, (
                f"Warning: Disabling '{m.name}' impacts {len(active_dependents)} currently active module(s): "
                f"{', '.join(dep_names)}. Explicit administrator confirmation is required."
            ), dependents_info

        now = get_iso_now()
        with db._lock:
            raw_modules = db._data['tables']['application_modules']
            for d in raw_modules:
                if d.get('id') == module_id:
                    d['isEnabled'] = False
                    d['updatedAt'] = now
                    d['lastStatusChangedBy'] = changed_by
                    d['lastStatusChangeReason'] = reason or "Disabled by administrator"
                    break

            # Record history
            hist = db._data['tables'].setdefault('module_status_history', [])
            hist.append({
                "id": str(uuid.uuid4()),
                "moduleId": module_id,
                "previousStatus": "ENABLED",
                "newStatus": "DISABLED",
                "changedBy": changed_by,
                "reason": reason or "Disabled by administrator",
                "timestamp": now,
                "affectedDependents": [d["id"] for d in dependents_info]
            })

            # Record audit log
            ModuleManagementEngine.log_audit(
                db=db,
                user_id=changed_by,
                username=changed_by,
                action="MODULE_DISABLED",
                module_id=module_id,
                previous_value="ENABLED",
                new_value="DISABLED",
                result="SUCCESS",
                reason=reason or ("Disabled with dependency override" if force else "Disabled normally")
            )

            db.save()

        return True, f"Module '{m.name}' has been successfully disabled. Underlying business data is completely preserved.", dependents_info

    @staticmethod
    def get_all_roles(db) -> List[Role]:
        with db._lock:
            raw = db._data.get('tables', {}).get('roles', [])
            return [Role.from_dict(d) for d in raw]

    @staticmethod
    def get_role_permissions(db, role_id: str) -> Dict[str, List[str]]:
        """Returns dict of { module_id: [actions] } for a specific role."""
        with db._lock:
            raw = db._data.get('tables', {}).get('role_permissions', [])
            role_id_clean = role_id.upper().strip()
            perms = {}
            for d in raw:
                if d.get('roleId', '').upper() == role_id_clean:
                    perms[d.get('moduleId')] = list(d.get('actions') or [])
            return perms

    @staticmethod
    def save_role_permission(db, role_id: str, module_id: str, actions: List[str], changed_by: str = "ADMIN") -> None:
        """Sets actions for a specific role and module."""
        role_id_clean = role_id.upper().strip()
        now = get_iso_now()
        with db._lock:
            raw = db._data['tables'].setdefault('role_permissions', [])
            found = False
            for d in raw:
                if d.get('roleId', '').upper() == role_id_clean and d.get('moduleId') == module_id:
                    d['actions'] = [a.lower().strip() for a in actions if a.lower().strip() in ALL_ACTIONS]
                    d['updatedAt'] = now
                    found = True
                    break
            if not found:
                raw.append({
                    "roleId": role_id_clean,
                    "moduleId": module_id,
                    "actions": [a.lower().strip() for a in actions if a.lower().strip() in ALL_ACTIONS],
                    "updatedAt": now
                })

            ModuleManagementEngine.log_audit(
                db=db,
                user_id=changed_by,
                username=changed_by,
                action="ROLE_PERMISSION_UPDATED",
                module_id=module_id,
                new_value=f"{role_id_clean}: {','.join(actions)}",
                result="SUCCESS",
                reason="Updated role permission matrix"
            )

            db.save()

    @staticmethod
    def reset_role_permissions(db, role_id: str, changed_by: str = "ADMIN") -> None:
        """Restores factory default permissions for a role."""
        role_id_clean = role_id.upper().strip()
        defaults = get_default_role_permissions(role_id_clean)
        with db._lock:
            # Remove existing
            raw = db._data['tables'].setdefault('role_permissions', [])
            db._data['tables']['role_permissions'] = [
                d for d in raw if d.get('roleId', '').upper() != role_id_clean
            ]
            now = get_iso_now()
            for mid, acts in defaults.items():
                db._data['tables']['role_permissions'].append({
                    "roleId": role_id_clean,
                    "moduleId": mid,
                    "actions": acts,
                    "updatedAt": now
                })

            ModuleManagementEngine.log_audit(
                db=db,
                user_id=changed_by,
                username=changed_by,
                action="ROLE_PERMISSIONS_RESET",
                module_id="ALL",
                new_value=f"Reset {role_id_clean} to defaults",
                result="SUCCESS",
                reason="Factory default permissions restored"
            )

            db.save()

    @staticmethod
    def get_user_overrides(db, user_id: str) -> List[UserPermissionOverride]:
        with db._lock:
            raw = db._data.get('tables', {}).get('user_permission_overrides', [])
            return [UserPermissionOverride.from_dict(d) for d in raw if d.get('userId') == user_id]

    @staticmethod
    def set_user_override(
        db,
        user_id: str,
        module_id: str,
        action: str,
        effect: str,
        reason: str,
        granted_by: str
    ) -> UserPermissionOverride:
        """Sets individual user override (ALLOW or DENY)."""
        effect_clean = effect.upper().strip()
        if effect_clean not in ['ALLOW', 'DENY']:
            raise ValueError("Override effect must be 'ALLOW' or 'DENY'")

        action_clean = action.lower().strip()
        now = get_iso_now()
        override_id = f"ovr_{uuid.uuid4().hex[:12]}"

        with db._lock:
            raw = db._data['tables'].setdefault('user_permission_overrides', [])
            # Remove matching existing override
            db._data['tables']['user_permission_overrides'] = [
                d for d in raw
                if not (d.get('userId') == user_id and d.get('moduleId') == module_id and d.get('action') == action_clean)
            ]

            override = UserPermissionOverride(
                id=override_id,
                userId=user_id,
                moduleId=module_id,
                action=action_clean,
                effect=effect_clean,
                reason=reason,
                grantedBy=granted_by,
                grantedAt=now
            )
            db._data['tables']['user_permission_overrides'].append(override.to_dict())

            ModuleManagementEngine.log_audit(
                db=db,
                user_id=granted_by,
                username=granted_by,
                action="USER_OVERRIDE_SET",
                module_id=module_id,
                new_value=f"{user_id}: {action_clean}={effect_clean}",
                result="SUCCESS",
                reason=reason or "Individual user override applied"
            )

            db.save()

        return override

    @staticmethod
    def delete_user_override(db, override_id: str, changed_by: str) -> bool:
        with db._lock:
            raw = db._data['tables'].setdefault('user_permission_overrides', [])
            before_len = len(raw)
            target = next((d for d in raw if d.get('id') == override_id), None)
            db._data['tables']['user_permission_overrides'] = [d for d in raw if d.get('id') != override_id]

            if len(db._data['tables']['user_permission_overrides']) < before_len:
                ModuleManagementEngine.log_audit(
                    db=db,
                    user_id=changed_by,
                    username=changed_by,
                    action="USER_OVERRIDE_REMOVED",
                    module_id=target.get('moduleId', '') if target else '',
                    new_value=f"Deleted override {override_id}",
                    result="SUCCESS",
                    reason="Override revoked by administrator"
                )
                db.save()
                return True
            return False

    @staticmethod
    def evaluate_permission(
        db,
        user_id: Optional[str],
        user_role: Optional[str],
        is_user_active: bool,
        module_id: str,
        action: str = 'view'
    ) -> Tuple[bool, str]:
        """
        Comprehensive 5-Tier Authorization Precedence:
        1. If user is unauthenticated or account inactive -> REJECT
        2. If global module is OFF -> REJECT (Module deactivation overrides everything)
        3. If individual user has explicit DENY override -> REJECT (Explicit Deny overrides Role Allow)
        4. If individual user has explicit ALLOW override -> ALLOW (Explicit User Allow)
        5. Check role-level permissions:
           - SUPER_ADMIN: Unrestricted ALLOW
           - ADMIN: Full operational ALLOW
           - Role has explicit permission -> ALLOW
           - Otherwise -> REJECT
        """
        # 1. User verification
        if not user_id:
            return False, "Authentication session required. User is not authenticated."

        if not is_user_active:
            return False, "Access denied. User account is currently deactivated."

        # 2. Global module status check
        m = ModuleManagementEngine.get_module(db, module_id)
        if not m:
            return False, f"Module '{module_id}' does not exist."

        if not m.isEnabled:
            return False, f"Module '{m.name}' is currently deactivated by system administrator."

        role_clean = (user_role or '').upper().strip()

        # Super Admin override for enabled modules
        if role_clean == "SUPER_ADMIN":
            return True, "Authorized via Super Administrator role."

        action_clean = action.lower().strip()

        # 3 & 4. Individual User Overrides check
        with db._lock:
            raw_overrides = db._data.get('tables', {}).get('user_permission_overrides', [])
            for ovr in raw_overrides:
                if (
                    ovr.get('userId') == user_id and
                    ovr.get('moduleId') == module_id and
                    ovr.get('action') == action_clean
                ):
                    effect = ovr.get('effect', 'ALLOW').upper()
                    if effect == 'DENY':
                        return False, f"Access explicitly denied by individual user restriction on '{m.name}' ({action_clean})."
                    if effect == 'ALLOW':
                        return True, f"Access permitted via individual user authorization override on '{m.name}' ({action_clean})."

        # 5. Role-Level Permissions check
        if role_clean == "ADMIN":
            return True, "Authorized via Administrator role."

        with db._lock:
            raw_perms = db._data.get('tables', {}).get('role_permissions', [])
            for d in raw_perms:
                if d.get('roleId', '').upper() == role_clean and d.get('moduleId') == module_id:
                    acts = [a.lower().strip() for a in d.get('actions', [])]
                    if action_clean in acts or 'all' in acts:
                        return True, f"Authorized via role '{role_clean}' on '{m.name}'."

        return False, f"Permission denied. Role '{role_clean}' lacks '{action_clean}' permission on module '{m.name}'."

    @staticmethod
    def get_user_effective_permissions(db, user_id: str, user_role: str, is_active: bool) -> Dict[str, Any]:
        """
        Computes the complete effective permissions dictionary for a user across all modules.
        Used by the frontend to dynamically render accessible menus, buttons, and views.
        """
        all_modules = ModuleManagementEngine.get_all_modules(db)
        effective = {}

        for m in all_modules:
            mid = m.id
            module_perms = {}
            for act in ALL_ACTIONS:
                allowed, reason = ModuleManagementEngine.evaluate_permission(
                    db=db,
                    user_id=user_id,
                    user_role=user_role,
                    is_user_active=is_active,
                    module_id=mid,
                    action=act
                )
                module_perms[act] = allowed

            effective[mid] = {
                "id": mid,
                "name": m.name,
                "category": m.category,
                "icon": m.icon,
                "isEnabled": m.isEnabled,
                "canAccess": module_perms.get('view', False),
                "actions": module_perms
            }

        return effective

    @staticmethod
    def log_audit(
        db,
        user_id: str,
        username: str,
        action: str,
        module_id: str = "",
        previous_value: str = "",
        new_value: str = "",
        result: str = "SUCCESS",
        reason: str = "",
        ip_address: str = ""
    ) -> AuthorizationAuditLog:
        """Records an authorization or access event in the tamper-evident audit table."""
        now = get_iso_now()
        log_id = f"aud_{uuid.uuid4().hex[:14]}"
        entry = AuthorizationAuditLog(
            id=log_id,
            timestamp=now,
            userId=user_id or "ANONYMOUS",
            username=username or "ANONYMOUS",
            action=action,
            moduleId=module_id,
            previousValue=str(previous_value),
            newValue=str(new_value),
            result=result,
            reason=reason,
            ipAddress=ip_address
        )
        with db._lock:
            audit_table = db._data['tables'].setdefault('authorization_audit_logs', [])
            audit_table.append(entry.to_dict())
            # Enforce max length cap to prevent unbounded growth in memory
            if len(audit_table) > 10000:
                db._data['tables']['authorization_audit_logs'] = audit_table[-10000:]
            db.save()
        return entry

    @staticmethod
    def get_audit_logs(
        db,
        limit: int = 100,
        user_id: Optional[str] = None,
        module_id: Optional[str] = None,
        action: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        with db._lock:
            logs = db._data.get('tables', {}).get('authorization_audit_logs', [])
            filtered = []
            for item in reversed(logs):
                if user_id and item.get('userId') != user_id and item.get('username') != user_id:
                    continue
                if module_id and item.get('moduleId') != module_id:
                    continue
                if action and item.get('action') != action:
                    continue
                filtered.append(item)
                if len(filtered) >= limit:
                    break
            return filtered
