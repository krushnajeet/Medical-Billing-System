# -*- coding: utf-8 -*-
"""
Module Management & Access Control REST API Routes for Aarogyam Medical Billing.
Provides administrative controls for module activation, role permissions,
individual user overrides, and security audit log inspection.
"""
import re
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, Query, status
from pydantic import BaseModel

from backend.database_adapter import get_db, user_to_dict
from backend.module_security import (
    require_authenticated_user,
    require_admin,
    require_module_access,
    get_user_role
)
from python_app.core.module_management import (
    ModuleManagementEngine,
    ALL_ACTIONS,
    DEFAULT_MODULES,
    DEFAULT_ROLES
)
from python_app.core.models import Role, RolePermission, get_iso_now

router = APIRouter(prefix="/api/modules", tags=["Module Management"])

class ModuleStatusUpdateRequest(BaseModel):
    isEnabled: bool
    reason: Optional[str] = ""
    force: Optional[bool] = False

class RoleCreateRequest(BaseModel):
    id: Optional[str] = None
    code: Optional[str] = None
    name: str
    description: Optional[str] = ""
    department: Optional[str] = "Operations"
    category: Optional[str] = "Custom"
    status: Optional[str] = "ACTIVE"
    copyFromRoleId: Optional[str] = None
    permissions: Optional[Dict[str, List[str]]] = None

class RoleUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    department: Optional[str] = None
    category: Optional[str] = None
    status: Optional[str] = None

class RoleDuplicateRequest(BaseModel):
    name: Optional[str] = None
    newRoleName: Optional[str] = None
    code: Optional[str] = None
    newRoleId: Optional[str] = None
    description: Optional[str] = ""

class BulkPermissionsUpdateRequest(BaseModel):
    permissions: Dict[str, List[str]]

class RolePermissionUpdateRequest(BaseModel):
    actions: List[str]

class UserOverrideRequest(BaseModel):
    moduleId: str
    action: str
    effect: str  # 'ALLOW' or 'DENY'
    reason: Optional[str] = ""


# ============================================================================
# 1. Effective Permissions for Currently Authenticated User
# ============================================================================

@router.get("/effective-permissions")
def get_my_effective_permissions(
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """
    Returns complete effective module permissions for the calling user session.
    Used by the frontend to render navigation, show/hide menus, and enable buttons.
    """
    db = get_db()
    user_id = current_user.get("userId", "")
    role = current_user.get("role", "")
    is_active = current_user.get("isActive", False)

    effective = ModuleManagementEngine.get_user_effective_permissions(
        db=db,
        user_id=user_id,
        user_role=role,
        is_active=is_active
    )

    return {
        "success": True,
        "user": current_user,
        "effectivePermissions": effective
    }


# ============================================================================
# 2. Module Listing & Summary (Admin only)
# ============================================================================

@router.get("")
def list_all_modules(
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Lists all registered application modules with status, dependencies, and role access."""
    db = get_db()
    modules = ModuleManagementEngine.get_all_modules(db)
    roles = ModuleManagementEngine.get_all_roles(db)
    all_role_perms = ModuleManagementEngine.get_all_role_permissions_map(db)

    # Pre-compute active dependents count once in O(M)
    dependents_count: Dict[str, int] = {}
    for mod in modules:
        if mod.isEnabled:
            for dep_id in (mod.dependencies or []):
                dependents_count[dep_id] = dependents_count.get(dep_id, 0) + 1

    results = []
    for m in modules:
        m_dict = m.to_dict()
        permitted_roles = []
        for r in roles:
            r_id_up = (r.id or "").upper().strip()
            if r_id_up in ("SUPER_ADMIN", "ADMIN"):
                permitted_roles.append(r.name)
                continue
            acts = all_role_perms.get(r_id_up, {}).get(m.id, [])
            if "view" in acts or "all" in acts:
                permitted_roles.append(r.name)

        m_dict["assignedRoles"] = permitted_roles
        m_dict["activeDependentsCount"] = dependents_count.get(m.id, 0)
        results.append(m_dict)

    return {
        "success": True,
        "count": len(results),
        "modules": results
    }


@router.get("/summary")
def get_module_summary(
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Returns high-level summary telemetry cards for the Module Management Dashboard."""
    db = get_db()
    modules = ModuleManagementEngine.get_all_modules(db)

    total = len(modules)
    enabled = sum(1 for m in modules if m.isEnabled)
    disabled = total - enabled

    # A module is "restricted" if it is enabled but not accessible to normal roles like CASHIER / PHARMACIST
    restricted = 0
    for m in modules:
        if m.isEnabled and m.id in ["settings", "users", "backup", "audit_logs", "appearance"]:
            restricted += 1

    return {
        "success": True,
        "summary": {
            "totalModules": total,
            "enabledModules": enabled,
            "disabledModules": disabled,
            "restrictedModules": restricted
        }
    }


@router.get("/{module_id}")
def get_module_detail(
    module_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Retrieves full configuration, status history, and dependents for a single module."""
    db = get_db()
    m = ModuleManagementEngine.get_module(db, module_id)
    if not m:
        raise HTTPException(status_code=404, detail=f"Module '{module_id}' not found.")

    dependents = ModuleManagementEngine.get_active_dependents(db, module_id)
    history = [
        d for d in db._data.get('tables', {}).get('module_status_history', [])
        if d.get('moduleId') == module_id
    ]

    return {
        "success": True,
        "module": m.to_dict(),
        "activeDependents": [dep.to_dict() for dep in dependents],
        "statusHistory": list(reversed(history))
    }


# ============================================================================
# 3. Module Activation & Deactivation (ON / OFF Controls)
# ============================================================================

@router.put("/{module_id}/status")
def update_module_status(
    module_id: str,
    req: ModuleStatusUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """
    Activates or deactivates a module.
    Enforces dependency checks: if disabling impacts other active modules, requires force=True.
    UNDERLYING DATA IS NEVER DELETED.
    """
    db = get_db()
    username = current_user.get("username", "ADMIN")

    if req.isEnabled:
        success, message = ModuleManagementEngine.enable_module(
            db=db,
            module_id=module_id,
            changed_by=username,
            reason=req.reason
        )
        if not success:
            raise HTTPException(status_code=400, detail=message)
        return {"success": True, "message": message, "isEnabled": True}
    else:
        success, message, dependents = ModuleManagementEngine.disable_module(
            db=db,
            module_id=module_id,
            changed_by=username,
            reason=req.reason,
            force=req.force
        )
        if not success:
            # Return warning with dependents info so the UI can prompt confirmation
            return {
                "success": False,
                "requiresConfirmation": True,
                "message": message,
                "dependents": dependents
            }
        return {
            "success": True,
            "requiresConfirmation": False,
            "message": message,
            "isEnabled": False,
            "affectedDependents": dependents
        }


@router.get("/{module_id}/dependents")
def get_module_dependents_list(
    module_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Returns the list of enabled modules that depend on the specified module."""
    db = get_db()
    deps = ModuleManagementEngine.get_active_dependents(db, module_id)
    return {
        "success": True,
        "moduleId": module_id,
        "activeDependents": [d.to_dict() for d in deps]
    }


# ============================================================================
# 4. Role & Permission Management
# ============================================================================

@router.get("/roles/list")
def list_roles(
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Returns all available user roles in the system with assigned staff counts."""
    db = get_db()
    roles = ModuleManagementEngine.get_all_roles(db)
    staff_counts = ModuleManagementEngine.get_role_staff_counts(db)
    results = []
    for r in roles:
        r_dict = r.to_dict()
        r_dict["staffCount"] = staff_counts.get((r.id or "").upper().strip(), 0)
        results.append(r_dict)
    return {
        "success": True,
        "roles": results
    }


@router.post("/roles")
def create_custom_role(
    req: RoleCreateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Creates a new custom user role."""
    db = get_db()
    raw_id = (req.code or req.id or req.name).strip().upper().replace(" ", "_")
    role_id_clean = re.sub(r'[^A-Z0-9_]', '', raw_id)
    if not role_id_clean:
        raise HTTPException(status_code=400, detail="Valid role name or code is required.")

    roles = ModuleManagementEngine.get_all_roles(db)
    if any(r.id.upper() == role_id_clean or getattr(r, "code", "").upper() == role_id_clean for r in roles):
        raise HTTPException(status_code=400, detail=f"Role with code '{role_id_clean}' already exists.")
    if any(r.name.lower() == req.name.strip().lower() for r in roles):
        raise HTTPException(status_code=400, detail=f"Role name '{req.name.strip()}' already exists.")

    new_role = Role(
        id=role_id_clean,
        name=req.name.strip(),
        code=role_id_clean,
        description=req.description.strip() if req.description else "",
        department=req.department.strip() if req.department else "Operations",
        category=req.category.strip() if req.category else "Custom",
        status=req.status or "ACTIVE",
        isBuiltIn=False,
        createdBy=current_user.get("username", "ADMIN"),
        createdAt=get_iso_now(),
        updatedAt=get_iso_now()
    )

    with db._lock:
        db._data['tables']['roles'].append(new_role.to_dict())

        # If copyFromRoleId provided, copy permissions
        if req.copyFromRoleId:
            source_perms = ModuleManagementEngine.get_role_permissions(db, req.copyFromRoleId)
            rp_table = db._data['tables'].setdefault('role_permissions', [])
            for mid, acts in source_perms.items():
                rp = RolePermission(
                    roleId=role_id_clean,
                    moduleId=mid,
                    actions=list(acts),
                    updatedAt=get_iso_now()
                )
                rp_table.append(rp.to_dict())
        elif req.permissions:
            rp_table = db._data['tables'].setdefault('role_permissions', [])
            for mid, acts in req.permissions.items():
                rp = RolePermission(
                    roleId=role_id_clean,
                    moduleId=mid,
                    actions=list(acts),
                    updatedAt=get_iso_now()
                )
                rp_table.append(rp.to_dict())

        ModuleManagementEngine.log_audit(
            db=db,
            user_id=current_user.get("userId", ""),
            username=current_user.get("username", "ADMIN"),
            action="ROLE_CREATED",
            module_id="SYSTEM",
            new_value=f"{role_id_clean}: {req.name}",
            result="SUCCESS",
            reason="Custom role created"
        )
        db.save()

    return {
        "success": True,
        "message": f"Role '{new_role.name}' created successfully.",
        "role": new_role.to_dict()
    }


@router.put("/roles/{role_id}")
def update_custom_role(
    role_id: str,
    req: RoleUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Updates role metadata (name, description, department, category, status)."""
    db = get_db()
    role_id_clean = role_id.upper().strip()

    with db._lock:
        roles = db._data['tables'].get('roles', [])
        target = next((r for r in roles if r.get('id', '').upper() == role_id_clean), None)
        if not target:
            raise HTTPException(status_code=404, detail=f"Role '{role_id}' not found.")

        if req.name and req.name.strip():
            new_name = req.name.strip()
            # Ensure name uniqueness
            for r in roles:
                if r.get('id', '').upper() != role_id_clean and r.get('name', '').lower() == new_name.lower():
                    raise HTTPException(status_code=400, detail=f"Role name '{new_name}' already exists.")
            target['name'] = new_name

        if req.description is not None: target['description'] = req.description.strip()
        if req.department is not None: target['department'] = req.department.strip()
        if req.category is not None: target['category'] = req.category.strip()
        if req.status is not None: target['status'] = req.status.strip()
        target['updatedAt'] = get_iso_now()
        db.save()

    return {
        "success": True,
        "message": f"Role '{role_id_clean}' updated successfully.",
        "role": target
    }


@router.post("/roles/{role_id}/duplicate")
def duplicate_role_endpoint(
    role_id: str,
    req: RoleDuplicateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Duplicates an existing role and its permissions into a new custom role."""
    db = get_db()
    target_name = req.name or req.newRoleName or "Cloned Role"
    target_code = req.code or req.newRoleId or ""
    new_role, msg = ModuleManagementEngine.duplicate_role(
        db=db,
        source_role_id=role_id,
        new_name=target_name,
        new_code=target_code,
        new_description=req.description or "",
        changed_by=current_user.get("username", "ADMIN")
    )
    if not new_role:
        raise HTTPException(status_code=400, detail=msg)

    return {
        "success": True,
        "message": msg,
        "role": new_role.to_dict()
    }


@router.delete("/roles/{role_id}")
def delete_custom_role_endpoint(
    role_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Deletes a custom role if not built-in and not currently assigned to staff."""
    db = get_db()
    success, msg = ModuleManagementEngine.delete_role(
        db=db,
        role_id=role_id,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not success:
        raise HTTPException(status_code=400, detail=msg)

    return {
        "success": True,
        "message": msg
    }


@router.get("/roles/{role_id}/staff")
def list_staff_with_role(
    role_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Returns staff members assigned to a specific role."""
    db = get_db()
    users = db.get_users()
    role_id_clean = role_id.upper().strip()
    assigned = [
        user_to_dict(u) for u in users
        if (getattr(u, "role", "") or "").upper().strip() == role_id_clean
    ]
    return {
        "success": True,
        "roleId": role_id_clean,
        "count": len(assigned),
        "staff": assigned
    }


@router.put("/roles/{role_id}/permissions-bulk")
def update_role_permissions_bulk(
    role_id: str,
    req: BulkPermissionsUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Bulk updates permissions for a role across all modules."""
    db = get_db()
    role_id_clean = role_id.upper().strip()

    if role_id_clean == "SUPER_ADMIN":
        raise HTTPException(
            status_code=400,
            detail="Super Administrator permissions are immutable to prevent system lockout."
        )

    with db._lock:
        now = get_iso_now()
        rp_table = db._data['tables'].setdefault('role_permissions', [])
        # Remove existing permissions for this role
        db._data['tables']['role_permissions'] = [
            p for p in rp_table if p.get('roleId', '').upper() != role_id_clean
        ]
        # Insert updated
        for mid, acts in req.permissions.items():
            if acts:
                rp = RolePermission(
                    roleId=role_id_clean,
                    moduleId=mid,
                    actions=list(acts),
                    updatedAt=now
                )
                db._data['tables']['role_permissions'].append(rp.to_dict())

        ModuleManagementEngine.log_audit(
            db=db,
            user_id=current_user.get("userId", ""),
            username=current_user.get("username", "ADMIN"),
            action="ROLE_PERMISSIONS_BULK_UPDATED",
            module_id="SYSTEM",
            new_value=role_id_clean,
            result="SUCCESS",
            reason=f"Bulk permissions updated for role '{role_id_clean}'"
        )
        db.save()

    return {
        "success": True,
        "message": f"Permissions updated successfully for role '{role_id_clean}'.",
        "permissions": req.permissions
    }


@router.get("/roles/matrix")
def get_role_permission_matrix(
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Returns the complete Role-Permission matrix across all modules and actions."""
    db = get_db()
    modules = ModuleManagementEngine.get_all_modules(db)
    roles = ModuleManagementEngine.get_all_roles(db)
    all_role_perms = ModuleManagementEngine.get_all_role_permissions_map(db)

    matrix = {}
    for r in roles:
        r_id_up = (r.id or "").upper().strip()
        matrix[r.id] = {
            "role": r.to_dict(),
            "permissions": all_role_perms.get(r_id_up, {})
        }

    return {
        "success": True,
        "allActions": ALL_ACTIONS,
        "modules": [m.to_dict() for m in modules],
        "roles": [r.to_dict() for r in roles],
        "matrix": matrix
    }


@router.put("/roles/{role_id}/permissions/{module_id}")
def update_role_module_permissions(
    role_id: str,
    module_id: str,
    req: RolePermissionUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """
    Updates the allowed actions for a specific role and module.
    Prevents administrators from accidentally revoking super admin access.
    """
    db = get_db()
    role_id_clean = role_id.upper().strip()

    if role_id_clean == "SUPER_ADMIN":
        raise HTTPException(
            status_code=400,
            detail="Super Administrator permissions are immutable to prevent lockout."
        )

    ModuleManagementEngine.save_role_permission(
        db=db,
        role_id=role_id_clean,
        module_id=module_id,
        actions=req.actions,
        changed_by=current_user.get("username", "ADMIN")
    )

    return {
        "success": True,
        "message": f"Permissions updated for role '{role_id_clean}' on module '{module_id}'.",
        "actions": req.actions
    }


@router.post("/roles/{role_id}/reset")
def reset_role_permissions_to_default(
    role_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Restores factory default module actions for a role."""
    db = get_db()
    role_id_clean = role_id.upper().strip()

    ModuleManagementEngine.reset_role_permissions(
        db=db,
        role_id=role_id_clean,
        changed_by=current_user.get("username", "ADMIN")
    )

    return {
        "success": True,
        "message": f"Factory default permissions restored for role '{role_id_clean}'."
    }


# ============================================================================
# 5. Individual User Permission Overrides
# ============================================================================

@router.get("/users/{user_id}/permissions")
def get_user_permissions_breakdown(
    user_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Returns effective permissions, assigned role, and individual overrides for a specific user."""
    db = get_db()
    target_user = db.get_user_by_id(user_id) or db.get_user_by_username(user_id)

    if not target_user:
        raise HTTPException(status_code=404, detail=f"User '{user_id}' not found.")

    overrides = ModuleManagementEngine.get_user_overrides(db, target_user.id)
    effective = ModuleManagementEngine.get_user_effective_permissions(
        db=db,
        user_id=target_user.id,
        user_role=target_user.role,
        is_active=target_user.isActive
    )

    return {
        "success": True,
        "user": user_to_dict(target_user),
        "overrides": [ovr.to_dict() for ovr in overrides],
        "effectivePermissions": effective
    }


@router.put("/users/{user_id}/overrides")
def set_user_override(
    user_id: str,
    req: UserOverrideRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Sets an explicit individual user override (ALLOW or DENY)."""
    db = get_db()
    target_user = db.get_user_by_id(user_id) or db.get_user_by_username(user_id)

    if not target_user:
        raise HTTPException(status_code=404, detail=f"User '{user_id}' not found.")

    try:
        ovr = ModuleManagementEngine.set_user_override(
            db=db,
            user_id=target_user.id,
            module_id=req.moduleId,
            action=req.action,
            effect=req.effect,
            reason=req.reason,
            granted_by=current_user.get("username", "ADMIN")
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {
        "success": True,
        "message": f"Individual override set for '{target_user.username}' on '{req.moduleId}': {req.effect}.",
        "override": ovr.to_dict()
    }


@router.delete("/users/{user_id}/overrides/{override_id}")
def remove_user_override(
    user_id: str,
    override_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Deletes an individual permission override."""
    db = get_db()
    success = ModuleManagementEngine.delete_user_override(
        db=db,
        override_id=override_id,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not success:
        raise HTTPException(status_code=404, detail="Override not found.")

    return {
        "success": True,
        "message": "User override removed successfully."
    }


# ============================================================================
# 6. Authorization Audit Logs
# ============================================================================

@router.get("/audit-logs/list")
def get_authorization_audit_logs(
    limit: int = Query(100, ge=1, le=1000),
    userId: Optional[str] = None,
    moduleId: Optional[str] = None,
    action: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Queries authorization and security audit logs with pagination and filters."""
    db = get_db()
    logs = ModuleManagementEngine.get_audit_logs(
        db=db,
        limit=limit,
        user_id=userId,
        module_id=moduleId,
        action=action
    )
    return {
        "success": True,
        "count": len(logs),
        "auditLogs": logs
    }
