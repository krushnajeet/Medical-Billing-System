# -*- coding: utf-8 -*-
"""
Dynamic Form Builder & Granular Access Control REST API Routes for Aarogyam Medical Billing.
Provides administrative controls for:
  - Form layout configuration and section management
  - Dynamic custom field creation across 21 supported types
  - Custom dropdown options, validation rules, and layout order
  - Role-based and individual staff-based field permissions
  - Submodule activation and role/staff submodule access control
  - Live form preview by role and individual staff member
"""
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, Query, status
from pydantic import BaseModel

from backend.database_adapter import get_db
from backend.module_security import (
    require_authenticated_user,
    require_admin,
    require_module_access,
    get_user_role
)
from python_app.core.form_builder_engine import FormBuilderEngine, SUPPORTED_FIELD_TYPES

router = APIRouter(prefix="/api/forms", tags=["Form Builder & Field Access"])


# ── Request Models ──

class SectionCreateRequest(BaseModel):
    sectionName: str
    sectionCode: Optional[str] = None
    displayOrder: Optional[int] = 0

class SectionUpdateRequest(BaseModel):
    sectionName: Optional[str] = None
    displayOrder: Optional[int] = None
    isActive: Optional[bool] = None

class FieldCreateRequest(BaseModel):
    fieldLabel: str
    fieldType: str = "short_text"
    fieldKey: Optional[str] = None
    sectionId: str
    description: Optional[str] = ""
    placeholder: Optional[str] = ""
    defaultValue: Optional[Any] = None
    helpText: Optional[str] = ""
    isRequired: Optional[bool] = False
    isVisible: Optional[bool] = True
    isReadOnly: Optional[bool] = False
    isRestricted: Optional[bool] = False
    columnWidth: Optional[str] = "half"
    options: Optional[List[Dict[str, Any]]] = None
    validationRules: Optional[Dict[str, Any]] = None
    rolesAllowed: Optional[List[str]] = None
    staffAllowed: Optional[List[str]] = None

class FieldUpdateRequest(BaseModel):
    fieldLabel: Optional[str] = None
    description: Optional[str] = None
    placeholder: Optional[str] = None
    defaultValue: Optional[Any] = None
    helpText: Optional[str] = None
    isRequired: Optional[bool] = None
    isVisible: Optional[bool] = None
    isReadOnly: Optional[bool] = None
    isRestricted: Optional[bool] = None
    columnWidth: Optional[str] = None
    options: Optional[List[Dict[str, Any]]] = None
    validationRules: Optional[Dict[str, Any]] = None
    rolesAllowed: Optional[List[str]] = None
    staffAllowed: Optional[List[str]] = None
    sectionId: Optional[str] = None
    displayOrder: Optional[int] = None
    isActive: Optional[bool] = None

class FieldReorderRequest(BaseModel):
    orderedFieldIds: List[str]

class SingleFieldPermissionItem(BaseModel):
    fieldKey: str
    canView: Optional[bool] = True
    canAdd: Optional[bool] = True
    canEdit: Optional[bool] = True
    canExport: Optional[bool] = True
    isRestricted: Optional[bool] = False
    isRequired: Optional[bool] = False

class BulkFieldPermissionsRequest(BaseModel):
    roleId: Optional[str] = None
    staffId: Optional[str] = None
    permissions: List[SingleFieldPermissionItem]

class SubmoduleStatusRequest(BaseModel):
    isEnabled: bool

class RoleSubmodulesUpdateRequest(BaseModel):
    submoduleAccess: Dict[str, bool]

class StaffSubmoduleOverrideRequest(BaseModel):
    moduleId: str
    submoduleCode: str
    effect: str  # 'ALLOW' or 'DENY'
    reason: Optional[str] = ""


# ============================================================================
# 1. Forms Overview Dashboard
# ============================================================================

@router.get("")
def list_forms(
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """
    Returns high-level summary of all configurable application forms:
    Total fields, custom fields, hidden fields, required fields, and assigned roles.
    """
    db = get_db()
    forms = FormBuilderEngine.get_all_forms(db)
    return {
        "success": True,
        "forms": forms,
        "supportedFieldTypes": SUPPORTED_FIELD_TYPES
    }


# ============================================================================
# 2. Form Details & Layout Configuration
# ============================================================================

@router.get("/{form_code}")
def get_form_detail(
    form_code: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """Returns complete form schema with nested sections, fields, options and layout."""
    db = get_db()
    detail = FormBuilderEngine.get_form_detail(db, form_code)
    if not detail:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Form '{form_code}' not found."
        )
    return {
        "success": True,
        "form": detail
    }


# ============================================================================
# 3. Section Operations (Add, Update, Delete)
# ============================================================================

@router.post("/{form_code}/sections")
def add_section(
    form_code: str,
    payload: SectionCreateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Adds a custom section to an existing form."""
    db = get_db()
    sec, msg = FormBuilderEngine.add_section(
        db=db,
        form_code=form_code,
        section_name=payload.sectionName,
        section_code=payload.sectionCode or "",
        display_order=payload.displayOrder or 0,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not sec:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "section": sec, "message": msg}


@router.put("/{form_code}/sections/{section_id}")
def update_section(
    form_code: str,
    section_id: str,
    payload: SectionUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Updates a section's title, display order, or active status."""
    db = get_db()
    ok, msg = FormBuilderEngine.update_section(
        db=db,
        section_id=section_id,
        section_name=payload.sectionName or "",
        display_order=payload.displayOrder,
        is_active=payload.isActive,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


@router.delete("/{form_code}/sections/{section_id}")
def delete_section(
    form_code: str,
    section_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Deactivates a section while safely reassigning child fields to the default section."""
    db = get_db()
    ok, msg = FormBuilderEngine.delete_section(
        db=db,
        section_id=section_id,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


# ============================================================================
# 4. Field Operations (Add, Update, Delete, Reorder)
# ============================================================================

@router.post("/{form_code}/fields")
def add_field(
    form_code: str,
    payload: FieldCreateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Adds a new dynamic field supporting any of the 21 field types."""
    db = get_db()
    fld, msg = FormBuilderEngine.add_field(
        db=db,
        form_code=form_code,
        section_id=payload.sectionId,
        field_label=payload.fieldLabel,
        field_type=payload.fieldType,
        field_key=payload.fieldKey or "",
        description=payload.description or "",
        placeholder=payload.placeholder or "",
        default_value=payload.defaultValue,
        help_text=payload.helpText or "",
        is_required=payload.isRequired or False,
        is_visible=payload.isVisible if payload.isVisible is not None else True,
        is_read_only=payload.isReadOnly or False,
        is_restricted=payload.isRestricted or False,
        column_width=payload.columnWidth or "half",
        options=payload.options or [],
        validation_rules=payload.validationRules or {},
        roles_allowed=payload.rolesAllowed or [],
        staff_allowed=payload.staffAllowed or [],
        changed_by=current_user.get("username", "ADMIN")
    )
    if not fld:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "field": fld, "message": msg}


@router.put("/{form_code}/fields/{field_id}")
def update_field(
    form_code: str,
    field_id: str,
    payload: FieldUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Updates field properties, visibility, validation rules, or custom dropdown options."""
    db = get_db()
    updates = payload.dict(exclude_unset=True)
    ok, msg = FormBuilderEngine.update_field(
        db=db,
        field_id=field_id,
        updates=updates,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


@router.delete("/{form_code}/fields/{field_id}")
def delete_field(
    form_code: str,
    field_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Deactivates a custom field while strictly preserving existing historical data."""
    db = get_db()
    ok, msg = FormBuilderEngine.delete_field(
        db=db,
        field_id=field_id,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


@router.post("/{form_code}/fields/{field_key}/remove")
def remove_field_from_layout(
    form_code: str,
    field_key: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Removes field from active form layout while preserving historical data. Protected fields blocked."""
    db = get_db()
    ok, msg = FormBuilderEngine.remove_field_from_layout(
        db=db,
        form_code=form_code,
        field_key=field_key,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


@router.post("/{form_code}/fields/{field_key}/restore")
def restore_field_to_layout(
    form_code: str,
    field_key: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Restores a field back into the active form layout."""
    db = get_db()
    ok, msg = FormBuilderEngine.restore_field_to_layout(
        db=db,
        form_code=form_code,
        field_key=field_key,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


@router.delete("/{form_code}/fields/{field_key}/permanent")
def permanently_delete_custom_field(
    form_code: str,
    field_key: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Permanently deletes an eligible custom field after creating a rollback snapshot."""
    db = get_db()
    ok, msg = FormBuilderEngine.permanently_delete_custom_field(
        db=db,
        form_code=form_code,
        field_key=field_key,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


@router.post("/{form_code}/draft")
def save_form_draft(
    form_code: str,
    payload: Dict[str, Any],
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Saves uncommitted form changes as a draft."""
    db = get_db()
    ok, msg = FormBuilderEngine.save_form_draft(
        db=db,
        form_code=form_code,
        draft_data=payload,
        changed_by=current_user.get("username", "ADMIN")
    )
    return {"success": ok, "message": msg}


@router.post("/{form_code}/publish")
def publish_form_changes(
    form_code: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Validates form structure, protected fields, and publishes the new version with audit history."""
    db = get_db()
    ok, msg, detail = FormBuilderEngine.publish_form_changes(
        db=db,
        form_code=form_code,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg, "form": detail}


@router.post("/{form_code}/history/{history_id}/restore")
def restore_form_version(
    form_code: str,
    history_id: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Rolls back form to a previous configuration version."""
    db = get_db()
    ok, msg = FormBuilderEngine.restore_form_version(
        db=db,
        form_code=form_code,
        history_id=history_id,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


@router.put("/{form_code}/reorder")
def reorder_fields(
    form_code: str,
    payload: FieldReorderRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Updates field display ordering."""
    db = get_db()
    ok, msg = FormBuilderEngine.reorder_fields(
        db=db,
        form_code=form_code,
        ordered_field_ids=payload.orderedFieldIds,
        changed_by=current_user.get("username", "ADMIN")
    )
    return {"success": ok, "message": msg}


@router.post("/{form_code}/reset")
def reset_form_to_default(
    form_code: str,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Restores factory default sections and fields while preserving custom fields containing data."""
    db = get_db()
    ok, msg = FormBuilderEngine.reset_form_to_default(
        db=db,
        form_code=form_code,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


# ============================================================================
# 5. Field Permissions Matrix
# ============================================================================

@router.get("/{form_code}/permissions")
def get_field_permissions(
    form_code: str,
    roleId: Optional[str] = Query(None),
    staffId: Optional[str] = Query(None),
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """Returns stored field permissions for a given role or staff member."""
    db = get_db()
    perms = FormBuilderEngine.get_field_permissions(
        db=db,
        form_code=form_code,
        role_id=roleId,
        staff_id=staffId
    )
    return {"success": True, "permissions": perms}


@router.put("/{form_code}/permissions")
def save_field_permissions(
    form_code: str,
    payload: BulkFieldPermissionsRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Saves granular field permissions for a specific role or individual staff member in a single atomic write."""
    db = get_db()
    with db._lock:
        for item in payload.permissions:
            FormBuilderEngine.save_field_permission(
                db=db,
                form_code=form_code,
                field_key=item.fieldKey,
                role_id=payload.roleId,
                staff_id=payload.staffId,
                can_view=item.canView if item.canView is not None else True,
                can_add=item.canAdd if item.canAdd is not None else True,
                can_edit=item.canEdit if item.canEdit is not None else True,
                can_export=item.canExport if item.canExport is not None else True,
                is_restricted=bool(item.isRestricted),
                isRequired=bool(item.isRequired),
                changed_by=current_user.get("username", "ADMIN"),
                save=False
            )
        if payload.permissions:
            db.save()
    return {"success": True, "message": "Field permissions saved successfully."}


@router.get("/{form_code}/effective-permissions")
def get_effective_field_permissions(
    form_code: str,
    role: Optional[str] = Query(None),
    staffId: Optional[str] = Query(None),
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """
    Returns effective field permissions for the calling user, or for a simulated role/staff (Preview mode).
    """
    db = get_db()
    target_role = role or current_user.get("role", "PHARMACIST")
    target_staff = staffId or current_user.get("userId")

    effective = FormBuilderEngine.get_effective_field_permissions(
        db=db,
        form_code=form_code,
        user_role=target_role,
        user_id=target_staff
    )
    return {
        "success": True,
        "formCode": form_code,
        "simulatedRole": target_role,
        "simulatedStaff": target_staff,
        "effectivePermissions": effective
    }


# ============================================================================
# 6. Form Preview Mode (Live Preview as any Role or Staff Member)
# ============================================================================

@router.get("/{form_code}/preview")
def preview_form(
    form_code: str,
    role: str = Query("ADMIN"),
    staffId: Optional[str] = Query(None),
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """
    Simulates and renders form schema with effective field access as viewed by a selected role or staff member.
    Allows administrators to preview forms without modifying user permissions or creating test records.
    """
    db = get_db()
    detail = FormBuilderEngine.get_form_detail(db, form_code)
    if not detail:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Form '{form_code}' not found.")

    effective = FormBuilderEngine.get_effective_field_permissions(
        db=db,
        form_code=form_code,
        user_role=role,
        user_id=staffId
    )

    # Annotate fields with preview permissions
    preview_sections = []
    for sec in detail.get("sections", []):
        sec_copy = dict(sec)
        sec_fields = []
        for fld in sec.get("fields", []):
            fkey = fld.get("fieldKey")
            perm = effective.get(fkey, {})
            fld_preview = dict(fld)
            fld_preview["effective"] = perm
            fld_preview["canView"] = perm.get("canView", True)
            fld_preview["isReadOnly"] = perm.get("isReadOnly", False)
            fld_preview["isRequired"] = perm.get("isRequired", False)
            fld_preview["isRestricted"] = perm.get("isRestricted", False)
            sec_fields.append(fld_preview)

        sec_copy["fields"] = sec_fields
        preview_sections.append(sec_copy)

    preview_result = dict(detail)
    preview_result["sections"] = preview_sections
    preview_result["previewRole"] = role
    preview_result["previewStaffId"] = staffId
    preview_result["effectivePermissions"] = effective

    return {
        "success": True,
        "preview": preview_result
    }


# ============================================================================
# 7. Configuration History & Snapshots
# ============================================================================

@router.get("/{form_code}/history")
def get_form_history(
    form_code: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """Returns configuration change history and version snapshots."""
    db = get_db()
    history = FormBuilderEngine.get_form_history(db, form_code)
    return {"success": True, "history": history}


# ============================================================================
# 8. Submodule Access Management Routes
# ============================================================================

@router.get("/submodules/all")
def list_submodules(
    moduleId: Optional[str] = Query(None),
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """Lists all registered submodules across application modules."""
    db = get_db()
    submodules = FormBuilderEngine.get_submodules(db, module_id=moduleId)
    return {"success": True, "submodules": submodules}


@router.put("/submodules/{submodule_id}/status")
def toggle_submodule_status(
    submodule_id: str,
    payload: SubmoduleStatusRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Enables or disables a submodule globally."""
    db = get_db()
    ok, msg = FormBuilderEngine.set_submodule_status(
        db=db,
        submodule_id=submodule_id,
        is_enabled=payload.isEnabled,
        changed_by=current_user.get("username", "ADMIN")
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"success": True, "message": msg}


@router.get("/submodules/roles/{role_id}")
def get_role_submodule_access(
    role_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
):
    """Returns dictionary of allowed submodules for a specific role."""
    db = get_db()
    access_map = FormBuilderEngine.get_role_submodule_access(db, role_id)
    return {"success": True, "roleId": role_id, "submoduleAccess": access_map}


@router.put("/submodules/roles/{role_id}")
def update_role_submodule_access(
    role_id: str,
    moduleId: str,
    payload: RoleSubmodulesUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Configures submodule access permissions for a role."""
    db = get_db()
    for sub_code, is_allowed in payload.submoduleAccess.items():
        FormBuilderEngine.save_role_submodule_access(
            db=db,
            role_id=role_id,
            module_id=moduleId,
            submodule_code=sub_code,
            is_allowed=is_allowed
        )
    return {"success": True, "message": "Role submodule access updated successfully."}


@router.post("/submodules/staff/{staff_id}/override")
def set_staff_submodule_override(
    staff_id: str,
    payload: StaffSubmoduleOverrideRequest,
    current_user: Dict[str, Any] = Depends(require_admin)
):
    """Sets individual staff submodule access override (ALLOW or DENY)."""
    db = get_db()
    FormBuilderEngine.set_staff_submodule_override(
        db=db,
        staff_id=staff_id,
        module_id=payload.moduleId,
        submodule_code=payload.submoduleCode,
        effect=payload.effect,
        reason=payload.reason or "",
        granted_by=current_user.get("username", "ADMIN")
    )
    return {"success": True, "message": f"Staff override {payload.effect} set for submodule '{payload.submoduleCode}'."}
