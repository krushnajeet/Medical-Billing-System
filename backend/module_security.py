# -*- coding: utf-8 -*-
"""
Backend Authorization & Security Enforcement for Aarogyam Medical Billing System.
Enforces module-level activation, role permissions, explicit user overrides,
and provides standard security interfaces for the future main login system.
"""
from typing import Optional, Dict, Any, List, Callable
from fastapi import HTTPException, Security, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from backend.auth import decode_token, security
from backend.database_adapter import get_db, user_to_dict
from python_app.core.module_management import ModuleManagementEngine

def get_current_user_from_token(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security)
) -> Optional[Dict[str, Any]]:
    """
    Extracts and cryptographically validates the authenticated user session from Bearer JWT.
    Verifies that the user exists in database and has an active account status.
    Returns None if token is missing, expired, invalid, or account is deactivated.
    CRITICAL: Does NOT return a fallback administrator. Missing session = None.
    """
    if not credentials or not credentials.credentials:
        return None

    token = credentials.credentials.strip()
    payload = decode_token(token)
    if not payload or not isinstance(payload, dict):
        return None

    username = payload.get("username") or payload.get("sub")
    user_id = payload.get("userId") or payload.get("id")

    if not username and not user_id:
        return None

    db = get_db()
    user = None
    if username:
        user = db.get_user_by_username(username)
    if not user and user_id:
        if hasattr(db, "get_user_by_id"):
            user = db.get_user_by_id(user_id)
        else:
            for u in db.get_users():
                if u.id == user_id:
                    user = u
                    break

    if not user:
        return None

    # Verify account is currently active
    if not bool(user.isActive):
        return None

    return {
        "id": user.id,
        "userId": user.id,
        "username": user.username,
        "name": user.fullName,
        "fullName": user.fullName,
        "role": (user.role or "PHARMACIST").upper().strip(),
        "phone": user.phone or "",
        "email": user.email or "",
        "isActive": bool(user.isActive),
        "sessionId": payload.get("sessionId", "")
    }


def require_authenticated_user(
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_from_token)
) -> Dict[str, Any]:
    """
    FastAPI dependency requiring a valid authenticated session.
    Returns 401 Unauthorized if no valid session token is provided.
    """
    if not current_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please authenticate with a valid user session token.",
            headers={"WWW-Authenticate": "Bearer"}
        )
    if not current_user.get("isActive", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated. Please contact your system administrator."
        )
    return current_user


def require_admin(
    current_user: Dict[str, Any] = Depends(require_authenticated_user)
) -> Dict[str, Any]:
    """
    FastAPI dependency restricting access to administrators only.
    """
    role = (current_user.get("role") or "").upper().strip()
    if role not in ["ADMIN", "SUPER_ADMIN"]:
        db = get_db()
        ModuleManagementEngine.log_audit(
            db=db,
            user_id=current_user.get("userId", ""),
            username=current_user.get("username", ""),
            action="UNAUTHORIZED_ADMIN_ATTEMPT",
            module_id="SYSTEM",
            result="DENIED",
            reason=f"Role '{role}' attempted to access admin-restricted resource."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrative privileges required to perform this action."
        )
    return current_user


def require_module_access(module_id: str, action: str = "view") -> Callable:
    """
    Factory dependency creating a route-level authorization checker for (module_id, action).
    Validates:
      1. Authentication & Active account
      2. Global module ON/OFF status
      3. User role permissions & individual user overrides
    """
    def _dependency(
        current_user: Dict[str, Any] = Depends(require_authenticated_user)
    ) -> Dict[str, Any]:
        db = get_db()
        user_id = current_user.get("userId", "")
        role = current_user.get("role", "")
        is_active = current_user.get("isActive", False)

        allowed, reason = ModuleManagementEngine.evaluate_permission(
            db=db,
            user_id=user_id,
            user_role=role,
            is_user_active=is_active,
            module_id=module_id,
            action=action
        )

        if not allowed:
            # Check if reason is module deactivated
            is_enabled = ModuleManagementEngine.is_module_enabled(db, module_id)
            action_code = "MODULE_DEACTIVATED_ACCESS_ATTEMPT" if not is_enabled else "UNAUTHORIZED_MODULE_ACCESS"

            ModuleManagementEngine.log_audit(
                db=db,
                user_id=user_id,
                username=current_user.get("username", ""),
                action=action_code,
                module_id=module_id,
                result="DENIED",
                reason=f"Requested '{action}' on '{module_id}': {reason}"
            )

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=reason
            )

        return current_user

    return _dependency


def require_any_module_access(checks: List[tuple]) -> Callable:
    """
    Factory dependency allowing access if ANY of the (module_id, action) pairs is permitted.
    Rejects with 403 Forbidden if none of the module/action checks pass.
    """
    def _dependency(
        current_user: Dict[str, Any] = Depends(require_authenticated_user)
    ) -> Dict[str, Any]:
        db = get_db()
        user_id = current_user.get("userId", "")
        role = current_user.get("role", "")
        is_active = current_user.get("isActive", False)

        last_reason = "Permission denied."
        for mod_id, act in checks:
            allowed, reason = ModuleManagementEngine.evaluate_permission(
                db=db,
                user_id=user_id,
                user_role=role,
                is_user_active=is_active,
                module_id=mod_id,
                action=act
            )
            if allowed:
                return current_user
            last_reason = reason

        primary_mod = checks[0][0] if checks else "SYSTEM"
        ModuleManagementEngine.log_audit(
            db=db,
            user_id=user_id,
            username=current_user.get("username", ""),
            action="UNAUTHORIZED_MODULE_ACCESS",
            module_id=primary_mod,
            result="DENIED",
            reason=last_reason
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=last_reason
        )

    return _dependency


def require_submodule_access(module_id: str, submodule_code: str) -> Callable:
    """
    Factory dependency creating a route-level authorization checker for (module_id, submodule_code).
    Verifies that the user has explicit permission to open/use a submodule.
    """
    def _dependency(
        current_user: Dict[str, Any] = Depends(require_authenticated_user)
    ) -> Dict[str, Any]:
        db = get_db()
        user_id = current_user.get("userId", "")
        role = current_user.get("role", "")
        is_active = current_user.get("isActive", False)

        from python_app.core.form_builder_engine import FormBuilderEngine
        allowed, reason = FormBuilderEngine.evaluate_submodule_permission(
            db=db,
            user_id=user_id,
            user_role=role,
            is_user_active=is_active,
            module_id=module_id,
            submodule_code=submodule_code
        )

        if not allowed:
            ModuleManagementEngine.log_audit(
                db=db,
                user_id=user_id,
                username=current_user.get("username", ""),
                action="UNAUTHORIZED_SUBMODULE_ACCESS",
                module_id=module_id,
                result="DENIED",
                reason=f"Submodule '{submodule_code}': {reason}"
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=reason
            )

        return current_user

    return _dependency


def can_access_submodule(module_id: str, submodule_code: str, user: Optional[Dict[str, Any]] = None) -> bool:
    """Checks whether the given user session can access a submodule."""
    if not user or not is_authenticated(user):
        return False
    db = get_db()
    from python_app.core.form_builder_engine import FormBuilderEngine
    allowed, _ = FormBuilderEngine.evaluate_submodule_permission(
        db=db,
        user_id=user.get("userId") or user.get("id"),
        user_role=user.get("role"),
        is_user_active=user.get("isActive", False),
        module_id=module_id,
        submodule_code=submodule_code
    )
    return allowed


# ============================================================================
# Architectural Interface Methods (Matching Integration Contract Specification)
# ============================================================================

def is_authenticated(user: Optional[Dict[str, Any]]) -> bool:
    """Returns True if the user session dictionary is non-empty and active."""
    if not user or not isinstance(user, dict):
        return False
    return bool(user.get("userId") or user.get("id")) and bool(user.get("isActive", False))


def get_user_role(user: Optional[Dict[str, Any]]) -> Optional[str]:
    """Returns the standardized uppercase role of the current user session."""
    if not user or not isinstance(user, dict):
        return None
    return (user.get("role") or "").upper().strip() or None


def is_module_enabled(module_id: str) -> bool:
    """Checks whether a module is globally enabled in the database."""
    db = get_db()
    return ModuleManagementEngine.is_module_enabled(db, module_id)


def has_module_access(module_id: str, user: Optional[Dict[str, Any]] = None) -> bool:
    """Checks whether the user has general 'view' access to the specified module."""
    return can_access_module(module_id, user=user, action="view")


def has_permission(module_id: str, action: str, user: Optional[Dict[str, Any]] = None) -> bool:
    """Checks whether the user has permission to perform a specific action on a module."""
    return can_access_module(module_id, user=user, action=action)


def can_access_module(module_id: str, user: Optional[Dict[str, Any]] = None, action: str = "view") -> bool:
    """
    Evaluates 5-tier access control for a given module and action.
    Returns False if unauthenticated, module disabled, account inactive, or permission denied.
    """
    if not user or not is_authenticated(user):
        return False

    db = get_db()
    allowed, _ = ModuleManagementEngine.evaluate_permission(
        db=db,
        user_id=user.get("userId") or user.get("id"),
        user_role=user.get("role"),
        is_user_active=user.get("isActive", False),
        module_id=module_id,
        action=action
    )
    return allowed
