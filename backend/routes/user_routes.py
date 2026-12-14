# -*- coding: utf-8 -*-
"""
Staff Management, Team Access & RBAC REST API Routes for Aarogyam Medical Billing.
Provides complete staff lifecycle: Add, View, Edit, Role assignment, Password reset,
Status toggling, Activity history, Super Admin protection, and Audit logging.
"""
import uuid
import secrets
import re
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends, Query, status
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

from backend.database_adapter import get_db, user_to_dict
from backend.auth import get_current_user
from backend.module_security import (
    require_authenticated_user,
    require_admin,
    require_module_access,
    get_user_role
)
from python_app.core.models import User, get_iso_now
from python_app.core.services import AuthService
from python_app.core.module_management import ModuleManagementEngine, DEFAULT_ROLES

router = APIRouter(prefix="/api/users", tags=["Staff Management"])
staff_router = APIRouter(prefix="/api/staff", tags=["Staff Management"])


# ── Pydantic Request Models ───────────────────────────────────────────────────

class StaffCreateRequest(BaseModel):
    # Personal Info
    firstName: str
    middleName: Optional[str] = ""
    lastName: str
    gender: Optional[str] = ""
    dateOfBirth: Optional[str] = ""
    mobile: str
    alternateMobile: Optional[str] = ""
    email: str
    residentialAddress: Optional[str] = ""
    city: Optional[str] = ""
    state: Optional[str] = ""
    country: Optional[str] = "India"
    pinCode: Optional[str] = ""
    profilePhoto: Optional[str] = ""

    # Employment Info
    employeeId: Optional[str] = ""
    department: Optional[str] = "Pharmacy"
    designation: Optional[str] = "Staff"
    joiningDate: Optional[str] = ""
    employmentType: Optional[str] = "Full Time"  # Full Time, Part Time, Contract, Temporary
    employmentStatus: Optional[str] = "Active"   # Active, Inactive, Suspended, Resigned, Terminated
    reportingManager: Optional[str] = ""
    branch: Optional[str] = "Main Store"
    employeeNotes: Optional[str] = ""

    # Account & Login
    username: Optional[str] = ""
    password: str
    confirmPassword: Optional[str] = ""
    role: Optional[str] = "PHARMACIST"
    accountStatus: Optional[str] = "Active"       # Active, Inactive, Suspended
    accountExpiryDate: Optional[str] = ""
    passwordChangeRequired: Optional[bool] = False
    isActive: Optional[bool] = True


class StaffUpdateRequest(BaseModel):
    firstName: Optional[str] = None
    middleName: Optional[str] = None
    lastName: Optional[str] = None
    fullName: Optional[str] = None
    gender: Optional[str] = None
    dateOfBirth: Optional[str] = None
    mobile: Optional[str] = None
    alternateMobile: Optional[str] = None
    email: Optional[str] = None
    residentialAddress: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    pinCode: Optional[str] = None
    profilePhoto: Optional[str] = None

    employeeId: Optional[str] = None
    department: Optional[str] = None
    designation: Optional[str] = None
    joiningDate: Optional[str] = None
    employmentType: Optional[str] = None
    employmentStatus: Optional[str] = None
    reportingManager: Optional[str] = None
    branch: Optional[str] = None
    employeeNotes: Optional[str] = None

    role: Optional[str] = None
    accountStatus: Optional[str] = None
    accountExpiryDate: Optional[str] = None
    passwordChangeRequired: Optional[bool] = None
    isActive: Optional[bool] = None
    password: Optional[str] = None


class PasswordResetRequest(BaseModel):
    newPassword: str
    confirmPassword: Optional[str] = ""
    passwordChangeRequired: Optional[bool] = False


class StatusUpdateRequest(BaseModel):
    accountStatus: Optional[str] = None         # Active, Inactive, Suspended
    employmentStatus: Optional[str] = None      # Active, Inactive, Suspended, Resigned, Terminated
    reason: Optional[str] = ""


class RoleAssignRequest(BaseModel):
    role: str
    reason: Optional[str] = ""


# ── Helper Functions ──────────────────────────────────────────────────────────

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def validate_email_format(email: str) -> str:
    clean = email.strip().lower()
    if not clean:
        raise HTTPException(status_code=400, detail="Email is required.")
    if not EMAIL_REGEX.match(clean):
        raise HTTPException(status_code=400, detail="Invalid email format.")
    return clean


def generate_next_staff_id(users: List[User]) -> str:
    """Generates incremental staff identifier STF0001, STF0002..."""
    max_num = 0
    pattern = re.compile(r"^STF(\d+)$", re.IGNORECASE)
    for u in users:
        sid = getattr(u, "staffId", "") or getattr(u, "employeeId", "")
        m = pattern.match(sid)
        if m:
            try:
                num = int(m.group(1))
                if num > max_num:
                    max_num = num
            except ValueError:
                pass
    return f"STF{(max_num + 1):04d}"


def get_active_super_admins(users: List[User]) -> List[User]:
    return [
        u for u in users
        if (getattr(u, "role", "") or "").upper().strip() in ["SUPER_ADMIN", "ADMIN"]
        and bool(getattr(u, "isActive", False))
    ]


# ── Core Handlers ─────────────────────────────────────────────────────────────

def _list_staff_impl(
    search: Optional[str] = None,
    role: Optional[str] = None,
    department: Optional[str] = None,
    status_filter: Optional[str] = None,
    page: int = 1,
    limit: int = 100,
    sort_by: str = "createdAt",
    sort_order: str = "desc",
    current_user: Dict[str, Any] = None
):
    db = get_db()
    users = db.get_users()

    filtered = []
    search_clean = str(search).strip().lower() if isinstance(search, str) else ""
    role_clean = str(role).strip().upper() if isinstance(role, str) else ""
    dept_clean = str(department).strip().lower() if isinstance(department, str) else ""
    status_clean = str(status_filter).strip().lower() if isinstance(status_filter, str) else ""

    page_num = int(page) if isinstance(page, (int, str)) and str(page).isdigit() else 1
    limit_num = int(limit) if isinstance(limit, (int, str)) and str(limit).isdigit() else 100

    for u in users:
        # Search across full name, username, email, staffId, employeeId, phone
        if search_clean:
            match_name = search_clean in (getattr(u, "fullName", "") or "").lower()
            match_user = search_clean in (getattr(u, "username", "") or "").lower()
            match_email = search_clean in (getattr(u, "email", "") or "").lower()
            match_staff = search_clean in (getattr(u, "staffId", "") or "").lower()
            match_emp = search_clean in (getattr(u, "employeeId", "") or "").lower()
            match_phone = search_clean in (getattr(u, "phone", "") or getattr(u, "mobile", "") or "").lower()
            if not (match_name or match_user or match_email or match_staff or match_emp or match_phone):
                continue

        # Filter by role
        if role_clean and role_clean not in ["ALL", ""]:
            u_role = (getattr(u, "role", "") or "").upper().strip()
            if u_role != role_clean:
                continue

        # Filter by department
        if dept_clean and dept_clean not in ["all", ""]:
            u_dept = (getattr(u, "department", "") or "").lower()
            if u_dept != dept_clean:
                continue

        # Filter by status
        if status_clean and status_clean not in ["all", ""]:
            u_acc = (getattr(u, "accountStatus", "") or "").lower()
            u_emp = (getattr(u, "employmentStatus", "") or "").lower()
            u_act = "active" if bool(getattr(u, "isActive", False)) else "inactive"
            if status_clean not in [u_acc, u_emp, u_act]:
                continue

        filtered.append(u)

    # Sort
    reverse = (sort_order.lower() == "desc")
    def _sort_key(user_obj):
        val = getattr(user_obj, sort_by, "")
        return str(val).lower() if val else ""
    try:
        filtered.sort(key=_sort_key, reverse=reverse)
    except Exception:
        pass

    total = len(filtered)
    start_idx = max(0, (page_num - 1) * limit_num)
    paged = filtered[start_idx : start_idx + limit_num]

    # Compute quick telemetry counts
    active_count = sum(1 for u in users if bool(getattr(u, "isActive", False)))
    suspended_count = sum(1 for u in users if getattr(u, "accountStatus", "") == "Suspended")
    inactive_count = len(users) - active_count

    serialized_paged = [user_to_dict(u) for u in paged]
    return {
        "success": True,
        "total": total,
        "page": page,
        "limit": limit,
        "activeCount": active_count,
        "inactiveCount": inactive_count,
        "suspendedCount": suspended_count,
        "staff": serialized_paged,
        "users": serialized_paged  # backward compatibility alias
    }


def _create_staff_impl(req: StaffCreateRequest, current_user: Dict[str, Any]):
    # 1. Validate Email
    clean_email = validate_email_format(req.email)

    # 2. Validate First & Last Name
    first_name = req.firstName.strip()
    last_name = req.lastName.strip()
    middle_name = (req.middleName or "").strip()
    if not first_name:
        raise HTTPException(status_code=400, detail="First name is required.")
    if not last_name:
        raise HTTPException(status_code=400, detail="Last name is required.")

    full_name = " ".join([p for p in [first_name, middle_name, last_name] if p]).strip()

    # 3. Validate Password
    if not req.password or len(req.password.strip()) < 6:
        raise HTTPException(status_code=400, detail="Password is required and must be at least 6 characters.")
    if req.confirmPassword and req.password != req.confirmPassword:
        raise HTTPException(status_code=400, detail="Password and confirm password do not match.")

    # 4. Check Unique Email (Case-Insensitive)
    db = get_db()
    users = db.get_users()
    for u in users:
        existing_email = (getattr(u, "email", "") or "").strip().lower()
        if existing_email and existing_email == clean_email:
            raise HTTPException(
                status_code=400,
                detail=f"Staff account with email '{clean_email}' already exists. Duplicate emails are prohibited."
            )

    # 5. Check Username (defaults to email username or clean_email)
    raw_user = req.username.strip().lower() if req.username else clean_email.split("@")[0]
    username_clean = raw_user or clean_email
    for u in users:
        existing_username = (getattr(u, "username", "") or "").strip().lower()
        if existing_username and existing_username == username_clean:
            # Append suffix to avoid username clash
            username_clean = f"{username_clean}_{secrets.token_hex(2)}"
            break

    # 6. Super Admin Privilege Check
    role_clean = (req.role or "PHARMACIST").strip().upper()
    current_role = (current_user.get("role") or "").strip().upper()
    if role_clean == "SUPER_ADMIN" and current_role != "SUPER_ADMIN":
        raise HTTPException(
            status_code=403,
            detail="Privilege escalation prohibited. Only an existing Super Administrator can assign the Super Admin role."
        )

    # 7. Generate Staff ID
    staff_id = generate_next_staff_id(users)
    emp_id = req.employeeId.strip() if req.employeeId else staff_id

    # 8. Password Hash
    salt = secrets.token_hex(8)
    password_hash = AuthService.hash_password(req.password.strip(), salt)

    # 9. Compute Active Status
    acc_status = req.accountStatus or "Active"
    emp_status = req.employmentStatus or "Active"
    is_active = (acc_status == "Active" and emp_status not in ["Inactive", "Suspended", "Resigned", "Terminated"])

    now_iso = get_iso_now()
    admin_name = current_user.get("username", "ADMIN")

    user = User(
        id=str(uuid.uuid4()),
        staffId=staff_id,
        employeeId=emp_id,
        username=username_clean,
        firstName=first_name,
        middleName=middle_name,
        lastName=last_name,
        fullName=full_name,
        gender=req.gender or "",
        dateOfBirth=req.dateOfBirth or "",
        mobile=req.mobile.strip(),
        alternateMobile=req.alternateMobile.strip() if req.alternateMobile else "",
        phone=req.mobile.strip(),
        email=clean_email,
        residentialAddress=req.residentialAddress.strip() if req.residentialAddress else "",
        city=req.city.strip() if req.city else "",
        state=req.state.strip() if req.state else "",
        country=req.country.strip() if req.country else "India",
        pinCode=req.pinCode.strip() if req.pinCode else "",
        profilePhoto=req.profilePhoto or "",
        department=req.department.strip() if req.department else "Pharmacy",
        designation=req.designation.strip() if req.designation else "Staff",
        joiningDate=req.joiningDate or now_iso.split("T")[0],
        employmentType=req.employmentType or "Full Time",
        employmentStatus=emp_status,
        reportingManager=req.reportingManager.strip() if req.reportingManager else "",
        branch=req.branch.strip() if req.branch else "Main Store",
        employeeNotes=req.employeeNotes.strip() if req.employeeNotes else "",
        role=role_clean,
        accountStatus=acc_status,
        accountExpiryDate=req.accountExpiryDate or "",
        passwordChangeRequired=bool(req.passwordChangeRequired),
        passwordHash=password_hash,
        passwordSalt=salt,
        isActive=is_active,
        failedLoginAttempts=0,
        createdBy=admin_name,
        updatedBy=admin_name,
        createdAt=now_iso,
        updatedAt=now_iso
    )

    saved = db.save_user(user)

    ModuleManagementEngine.log_audit(
        db=db,
        user_id=current_user.get("userId", ""),
        username=admin_name,
        action="STAFF_CREATED",
        module_id="USERS",
        new_value=f"{staff_id}: {clean_email} ({role_clean})",
        result="SUCCESS",
        reason=f"New staff account created with role '{role_clean}'"
    )

    return {
        "success": True,
        "message": f"Staff member '{saved.fullName}' ({saved.staffId}) registered successfully.",
        "staff": user_to_dict(saved),
        "user": user_to_dict(saved)
    }


def _get_staff_detail_impl(id: str, current_user: Dict[str, Any]):
    db = get_db()
    users = db.get_users()
    target = None
    for u in users:
        if u.id == id or getattr(u, "staffId", "") == id or u.username.lower() == id.lower() or u.email.lower() == id.lower():
            target = u
            break

    if not target:
        raise HTTPException(status_code=404, detail=f"Staff member '{id}' not found.")

    overrides = ModuleManagementEngine.get_user_overrides(db, target.id)
    effective = ModuleManagementEngine.get_user_effective_permissions(
        db=db,
        user_id=target.id,
        user_role=target.role,
        is_active=target.isActive
    )

    return {
        "success": True,
        "staff": user_to_dict(target),
        "user": user_to_dict(target),
        "overrides": [ovr.to_dict() for ovr in overrides],
        "effectivePermissions": effective
    }


def _update_staff_impl(id: str, req: StaffUpdateRequest, current_user: Dict[str, Any]):
    db = get_db()
    users = db.get_users()
    target = None
    for u in users:
        if u.id == id or getattr(u, "staffId", "") == id or u.username.lower() == id.lower() or u.email.lower() == id.lower():
            target = u
            break

    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found.")

    admin_role = (current_user.get("role") or "").strip().upper()
    admin_name = current_user.get("username", "ADMIN")

    # Email uniqueness check if email changed
    if req.email and req.email.strip():
        clean_email = validate_email_format(req.email)
        if clean_email != (getattr(target, "email", "") or "").lower():
            for other in users:
                if other.id != target.id:
                    other_email = (getattr(other, "email", "") or "").strip().lower()
                    if other_email == clean_email:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Email '{clean_email}' is already in use by another staff member."
                        )
            target.email = clean_email

    # Role change checks
    if req.role and req.role.strip():
        new_role = req.role.strip().upper()
        if new_role != (getattr(target, "role", "") or "").upper():
            if new_role == "SUPER_ADMIN" and admin_role != "SUPER_ADMIN":
                raise HTTPException(
                    status_code=403,
                    detail="Privilege escalation prohibited. Only a Super Admin can assign the Super Admin role."
                )
            # Check if changing role of sole active Super Admin
            if (getattr(target, "role", "") or "").upper() == "SUPER_ADMIN" and new_role != "SUPER_ADMIN":
                active_super_admins = get_active_super_admins(users)
                if len(active_super_admins) <= 1 and target.id in [sa.id for sa in active_super_admins]:
                    raise HTTPException(
                        status_code=400,
                        detail="Cannot demote the sole active Super Administrator. Assign another Super Admin first."
                    )
            target.role = new_role

    # Update personal fields
    if req.firstName is not None: target.firstName = req.firstName.strip()
    if req.middleName is not None: target.middleName = req.middleName.strip()
    if req.lastName is not None: target.lastName = req.lastName.strip()

    if target.firstName or target.lastName:
        parts = [p for p in [target.firstName, target.middleName, target.lastName] if p]
        target.fullName = " ".join(parts).strip()
    elif req.fullName is not None:
        target.fullName = req.fullName.strip()

    if req.gender is not None: target.gender = req.gender.strip()
    if req.dateOfBirth is not None: target.dateOfBirth = req.dateOfBirth.strip()
    if req.mobile is not None:
        target.mobile = req.mobile.strip()
        target.phone = req.mobile.strip()
    if req.alternateMobile is not None: target.alternateMobile = req.alternateMobile.strip()
    if req.residentialAddress is not None: target.residentialAddress = req.residentialAddress.strip()
    if req.city is not None: target.city = req.city.strip()
    if req.state is not None: target.state = req.state.strip()
    if req.country is not None: target.country = req.country.strip()
    if req.pinCode is not None: target.pinCode = req.pinCode.strip()
    if req.profilePhoto is not None: target.profilePhoto = req.profilePhoto

    # Update employment fields
    if req.employeeId is not None: target.employeeId = req.employeeId.strip()
    if req.department is not None: target.department = req.department.strip()
    if req.designation is not None: target.designation = req.designation.strip()
    if req.joiningDate is not None: target.joiningDate = req.joiningDate.strip()
    if req.employmentType is not None: target.employmentType = req.employmentType.strip()
    if req.employmentStatus is not None: target.employmentStatus = req.employmentStatus.strip()
    if req.reportingManager is not None: target.reportingManager = req.reportingManager.strip()
    if req.branch is not None: target.branch = req.branch.strip()
    if req.employeeNotes is not None: target.employeeNotes = req.employeeNotes.strip()

    # Update account fields
    if req.accountStatus is not None: target.accountStatus = req.accountStatus.strip()
    if req.accountExpiryDate is not None: target.accountExpiryDate = req.accountExpiryDate.strip()
    if req.passwordChangeRequired is not None: target.passwordChangeRequired = bool(req.passwordChangeRequired)

    # Sync isActive
    is_active = (target.accountStatus == "Active" and target.employmentStatus not in ["Inactive", "Suspended", "Resigned", "Terminated"])
    if req.isActive is not None:
        is_active = bool(req.isActive) and is_active
    target.isActive = is_active

    # Optional password update
    if req.password and req.password.strip():
        if len(req.password.strip()) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
        salt = secrets.token_hex(8)
        target.passwordSalt = salt
        target.passwordHash = AuthService.hash_password(req.password.strip(), salt)

    target.updatedBy = admin_name
    target.updatedAt = get_iso_now()

    saved = db.save_user(target)

    ModuleManagementEngine.log_audit(
        db=db,
        user_id=current_user.get("userId", ""),
        username=admin_name,
        action="STAFF_UPDATED",
        module_id="USERS",
        new_value=f"{saved.staffId}: {saved.fullName}",
        result="SUCCESS",
        reason="Staff profile updated"
    )

    return {
        "success": True,
        "message": f"Staff profile for '{saved.fullName}' updated successfully.",
        "staff": user_to_dict(saved),
        "user": user_to_dict(saved)
    }


def _update_status_impl(id: str, req: StatusUpdateRequest, current_user: Dict[str, Any]):
    db = get_db()
    users = db.get_users()
    target = None
    for u in users:
        if u.id == id or getattr(u, "staffId", "") == id or u.username.lower() == id.lower():
            target = u
            break

    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found.")

    new_acc = req.accountStatus or target.accountStatus
    new_emp = req.employmentStatus or target.employmentStatus

    # Protect sole Super Admin from deactivation
    if (getattr(target, "role", "") or "").upper() in ["SUPER_ADMIN", "ADMIN"]:
        if new_acc != "Active" or new_emp in ["Inactive", "Suspended", "Resigned", "Terminated"]:
            active_supers = get_active_super_admins(users)
            if len(active_supers) <= 1 and target.id in [sa.id for sa in active_supers]:
                raise HTTPException(
                    status_code=400,
                    detail="Cannot deactivate or suspend the sole active Administrator/Super Admin account."
                )

    prev_status = f"Account: {target.accountStatus}, Employment: {target.employmentStatus}"
    target.accountStatus = new_acc
    target.employmentStatus = new_emp
    target.isActive = (new_acc == "Active" and new_emp not in ["Inactive", "Suspended", "Resigned", "Terminated"])
    target.updatedBy = current_user.get("username", "ADMIN")
    target.updatedAt = get_iso_now()

    saved = db.save_user(target)

    ModuleManagementEngine.log_audit(
        db=db,
        user_id=current_user.get("userId", ""),
        username=current_user.get("username", "ADMIN"),
        action="STAFF_STATUS_CHANGED",
        module_id="USERS",
        previous_value=prev_status,
        new_value=f"Account: {new_acc}, Employment: {new_emp} (Active: {target.isActive})",
        result="SUCCESS",
        reason=req.reason or "Status updated by administrator"
    )

    return {
        "success": True,
        "message": f"Status updated for '{saved.fullName}' to {new_acc} / {new_emp}.",
        "staff": user_to_dict(saved),
        "user": user_to_dict(saved)
    }


def _reset_password_impl(id: str, req: PasswordResetRequest, current_user: Dict[str, Any]):
    new_pw = req.newPassword.strip()
    if not new_pw or len(new_pw) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    if req.confirmPassword and new_pw != req.confirmPassword.strip():
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    db = get_db()
    users = db.get_users()
    target = None
    for u in users:
        if u.id == id or getattr(u, "staffId", "") == id or u.username.lower() == id.lower():
            target = u
            break

    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found.")

    salt = secrets.token_hex(8)
    target.passwordSalt = salt
    target.passwordHash = AuthService.hash_password(new_pw, salt)
    target.passwordChangeRequired = bool(req.passwordChangeRequired)
    target.updatedBy = current_user.get("username", "ADMIN")
    target.updatedAt = get_iso_now()

    db.save_user(target)

    ModuleManagementEngine.log_audit(
        db=db,
        user_id=current_user.get("userId", ""),
        username=current_user.get("username", "ADMIN"),
        action="STAFF_PASSWORD_RESET",
        module_id="USERS",
        new_value=target.username,
        result="SUCCESS",
        reason="Password reset by administrator"
    )

    return {
        "success": True,
        "message": f"Password reset successfully for '{target.fullName}'."
    }


def _assign_role_impl(id: str, req: RoleAssignRequest, current_user: Dict[str, Any]):
    new_role = req.role.strip().upper()
    admin_role = (current_user.get("role") or "").strip().upper()

    if new_role == "SUPER_ADMIN" and admin_role != "SUPER_ADMIN":
        raise HTTPException(
            status_code=403,
            detail="Only a Super Administrator can assign the Super Admin role."
        )

    db = get_db()
    users = db.get_users()
    target = None
    for u in users:
        if u.id == id or getattr(u, "staffId", "") == id or u.username.lower() == id.lower():
            target = u
            break

    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found.")

    if (getattr(target, "role", "") or "").upper() == "SUPER_ADMIN" and new_role != "SUPER_ADMIN":
        active_supers = get_active_super_admins(users)
        if len(active_supers) <= 1 and target.id in [sa.id for sa in active_supers]:
            raise HTTPException(
                status_code=400,
                detail="Cannot demote the sole remaining Super Administrator."
            )

    prev_role = target.role
    target.role = new_role
    target.updatedBy = current_user.get("username", "ADMIN")
    target.updatedAt = get_iso_now()

    saved = db.save_user(target)

    ModuleManagementEngine.log_audit(
        db=db,
        user_id=current_user.get("userId", ""),
        username=current_user.get("username", "ADMIN"),
        action="ROLE_ASSIGNED",
        module_id="USERS",
        previous_value=prev_role,
        new_value=new_role,
        result="SUCCESS",
        reason=req.reason or f"Role changed from {prev_role} to {new_role}"
    )

    return {
        "success": True,
        "message": f"Role for '{saved.fullName}' changed to '{new_role}'.",
        "staff": user_to_dict(saved),
        "user": user_to_dict(saved)
    }


def _get_staff_activity_impl(id: str, limit: int = 50, current_user: Dict[str, Any] = None):
    db = get_db()
    users = db.get_users()
    target = None
    for u in users:
        if u.id == id or getattr(u, "staffId", "") == id or u.username.lower() == id.lower():
            target = u
            break

    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found.")

    u_id = target.id
    u_name = target.username.lower()
    u_full = (target.fullName or "").lower()

    # Collect operations across tables
    with db._lock:
        tables = db._data.get("tables", {})
        sales = tables.get("sales", [])
        purchases = tables.get("purchases", [])
        returns = tables.get("sales_returns", []) + tables.get("patient_returns", [])
        supplier_returns = tables.get("purchase_returns", []) + tables.get("supplier_returns", [])
        audit_logs = tables.get("authorization_audit_logs", [])

    activity = []

    # 1. Audit Logs for this user
    for log in audit_logs:
        if log.get("userId") == u_id or (log.get("username", "").lower() == u_name):
            activity.append({
                "type": "SECURITY_AUDIT",
                "title": f"Security: {log.get('action')}",
                "description": log.get("reason") or log.get("action"),
                "module": log.get("moduleId", "SYSTEM"),
                "timestamp": log.get("timestamp", ""),
                "badge": "bg-indigo-100 text-indigo-700"
            })

    # 2. Sales Bills
    for s in sales:
        created_by = (s.get("createdBy") or s.get("billerName") or s.get("userName") or "").lower()
        if created_by in [u_name, u_full, u_id]:
            activity.append({
                "type": "SALE_BILL",
                "title": f"Invoice Created: {s.get('invoiceNumber', 'N/A')}",
                "description": f"Customer: {s.get('customerName', 'Walk-in')} | Amount: ₹{float(s.get('grandTotal', 0)):.2f}",
                "module": "billing",
                "timestamp": s.get("saleDate") or s.get("createdAt", ""),
                "badge": "bg-emerald-100 text-emerald-700"
            })

    # 3. Purchases
    for p in purchases:
        created_by = (p.get("createdBy") or p.get("enteredBy") or "").lower()
        if created_by in [u_name, u_full, u_id]:
            activity.append({
                "type": "PURCHASE_ENTRY",
                "title": f"Purchase Inward: {p.get('invoiceNumber', p.get('purchaseNumber', 'N/A'))}",
                "description": f"Supplier: {p.get('supplierName', 'N/A')} | Amount: ₹{float(p.get('grandTotal', p.get('totalAmount', 0))):.2f}",
                "module": "purchases",
                "timestamp": p.get("purchaseDate") or p.get("createdAt", ""),
                "badge": "bg-blue-100 text-blue-700"
            })

    # 4. Sales Returns
    for r in returns:
        created_by = (r.get("authorizedBy") or r.get("approvedBy") or r.get("createdBy") or "").lower()
        if created_by in [u_name, u_full, u_id]:
            activity.append({
                "type": "PATIENT_RETURN",
                "title": f"Patient Return: {r.get('returnNumber', 'N/A')}",
                "description": f"Amount: ₹{float(r.get('totalReturnAmount', 0)):.2f} | Method: {r.get('refundMethod', 'Cash')}",
                "module": "patient_returns",
                "timestamp": r.get("returnDate") or r.get("createdAt", ""),
                "badge": "bg-amber-100 text-amber-700"
            })

    # Sort descending by timestamp
    activity.sort(key=lambda a: a.get("timestamp", ""), reverse=True)
    return {
        "success": True,
        "count": len(activity),
        "staffId": target.staffId,
        "fullName": target.fullName,
        "activities": activity[:limit]
    }


def _export_staff_records_impl(format: str = "json", current_user: Dict[str, Any] = None):
    db = get_db()
    users = db.get_users()
    sanitized = [user_to_dict(u) for u in users]

    if format.lower() == "csv":
        import csv
        import io
        output = io.StringIO()
        writer = csv.writer(output)
        headers = [
            "Staff ID", "Employee ID", "Full Name", "Email", "Mobile",
            "Department", "Designation", "Role", "Employment Type", "Status",
            "Joining Date", "City", "Created At"
        ]
        writer.writerow(headers)
        for s in sanitized:
            writer.writerow([
                s.get("staffId", ""),
                s.get("employeeId", ""),
                s.get("fullName", ""),
                s.get("email", ""),
                s.get("mobile", ""),
                s.get("department", ""),
                s.get("designation", ""),
                s.get("role", ""),
                s.get("employmentType", ""),
                s.get("accountStatus", ""),
                s.get("joiningDate", ""),
                s.get("city", ""),
                s.get("createdAt", "")
            ])
        csv_data = "\ufeff" + output.getvalue()
        return PlainTextResponse(
            content=csv_data,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=Staff_Directory_{datetime.now().strftime('%Y%m%d')}.csv"}
        )

    return {
        "success": True,
        "exportedAt": get_iso_now(),
        "totalRecords": len(sanitized),
        "staff": sanitized
    }


def _delete_staff_impl(id: str, current_user: Dict[str, Any]):
    db = get_db()
    users = db.get_users()
    target = None
    for u in users:
        if u.id == id or getattr(u, "staffId", "") == id or u.username.lower() == id.lower():
            target = u
            break

    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found.")

    # Protect sole administrator
    active_supers = get_active_super_admins(users)
    if len(active_supers) <= 1 and target.id in [sa.id for sa in active_supers]:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete the sole remaining Administrator/Super Admin account."
        )

    # Protect self-deletion
    if target.id == current_user.get("userId") or target.username.lower() == current_user.get("username", "").lower():
        raise HTTPException(
            status_code=400,
            detail="You cannot delete your own active administrator account."
        )

    with db._lock:
        u_list = db._data.get("tables", {}).get("users", [])
        init_len = len(u_list)
        db._data["tables"]["users"] = [u for u in u_list if u.get("id") != target.id and u.get("_id") != target.id]
        if len(db._data["tables"]["users"]) < init_len:
            # Also clean up overrides
            ovrs = db._data.get("tables", {}).get("user_permission_overrides", [])
            db._data["tables"]["user_permission_overrides"] = [o for o in ovrs if o.get("userId") != target.id]
            db.save()

            ModuleManagementEngine.log_audit(
                db=db,
                user_id=current_user.get("userId", ""),
                username=current_user.get("username", "ADMIN"),
                action="STAFF_DELETED",
                module_id="USERS",
                previous_value=f"{target.staffId}: {target.fullName}",
                result="SUCCESS",
                reason="Staff member deleted"
            )
            return {"success": True, "message": f"Staff member '{target.fullName}' deleted successfully."}

    raise HTTPException(status_code=500, detail="Failed to delete staff member.")


# ── Register Endpoints on /api/users ──────────────────────────────────────────

@router.get("")
def list_users(
    search: Optional[str] = None,
    role: Optional[str] = None,
    department: Optional[str] = None,
    status: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(100, ge=1, le=500),
    sortBy: str = "createdAt",
    sortOrder: str = "desc",
    current_user: Dict[str, Any] = Depends(require_module_access("users", "view"))
):
    return _list_staff_impl(search, role, department, status, page, limit, sortBy, sortOrder, current_user)


@router.post("")
def create_user(
    req: StaffCreateRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "add"))
):
    return _create_staff_impl(req, current_user)


@router.get("/export/records")
def export_user_records(
    format: str = Query("json", regex="^(json|csv)$"),
    current_user: Dict[str, Any] = Depends(require_module_access("users", "export"))
):
    return _export_staff_records_impl(format, current_user)


@router.get("/{id}")
def get_user_detail(
    id: str,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "view"))
):
    return _get_staff_detail_impl(id, current_user)


@router.put("/{id}")
def update_user(
    id: str,
    req: StaffUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "edit"))
):
    return _update_staff_impl(id, req, current_user)


@router.put("/{id}/status")
def update_user_status(
    id: str,
    req: StatusUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "edit"))
):
    return _update_status_impl(id, req, current_user)


@router.post("/{id}/reset-password")
def reset_user_password(
    id: str,
    req: PasswordResetRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "edit"))
):
    return _reset_password_impl(id, req, current_user)


@router.put("/{id}/role")
def assign_user_role(
    id: str,
    req: RoleAssignRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "edit"))
):
    return _assign_role_impl(id, req, current_user)


@router.get("/{id}/activity")
def get_user_activity(
    id: str,
    limit: int = Query(50, ge=1, le=200),
    current_user: Dict[str, Any] = Depends(require_module_access("users", "view"))
):
    return _get_staff_activity_impl(id, limit, current_user)


@router.delete("/{id}")
def delete_user(
    id: str,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "delete"))
):
    return _delete_staff_impl(id, current_user)


# ── Register Mirrors on /api/staff ───────────────────────────────────────────

@staff_router.get("")
def staff_list(
    search: Optional[str] = None,
    role: Optional[str] = None,
    department: Optional[str] = None,
    status: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(100, ge=1, le=500),
    sortBy: str = "createdAt",
    sortOrder: str = "desc",
    current_user: Dict[str, Any] = Depends(require_module_access("users", "view"))
):
    return _list_staff_impl(search, role, department, status, page, limit, sortBy, sortOrder, current_user)


@staff_router.post("")
def staff_create(
    req: StaffCreateRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "add"))
):
    return _create_staff_impl(req, current_user)


@staff_router.get("/export/records")
def staff_export(
    format: str = Query("json", regex="^(json|csv)$"),
    current_user: Dict[str, Any] = Depends(require_module_access("users", "export"))
):
    return _export_staff_records_impl(format, current_user)


@staff_router.get("/{id}")
def staff_detail(
    id: str,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "view"))
):
    return _get_staff_detail_impl(id, current_user)


@staff_router.put("/{id}")
def staff_update(
    id: str,
    req: StaffUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "edit"))
):
    return _update_staff_impl(id, req, current_user)


@staff_router.put("/{id}/status")
def staff_update_status(
    id: str,
    req: StatusUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "edit"))
):
    return _update_status_impl(id, req, current_user)


@staff_router.post("/{id}/reset-password")
def staff_reset_password(
    id: str,
    req: PasswordResetRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "edit"))
):
    return _reset_password_impl(id, req, current_user)


@staff_router.put("/{id}/role")
def staff_assign_role(
    id: str,
    req: RoleAssignRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "edit"))
):
    return _assign_role_impl(id, req, current_user)


@staff_router.get("/{id}/activity")
def staff_activity(
    id: str,
    limit: int = Query(50, ge=1, le=200),
    current_user: Dict[str, Any] = Depends(require_module_access("users", "view"))
):
    return _get_staff_activity_impl(id, limit, current_user)


@staff_router.delete("/{id}")
def staff_delete(
    id: str,
    current_user: Dict[str, Any] = Depends(require_module_access("users", "delete"))
):
    return _delete_staff_impl(id, current_user)
