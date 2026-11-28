# -*- coding: utf-8 -*-
"""
Authentication & Session Integration Endpoints for Aarogyam Medical Billing.
Provides token generation, validation, and user profile retrieval
for the main login module (to be separately integrated by user).
"""
import uuid
from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel
from typing import Optional, Dict, Any

from backend.auth import create_user_session_token, get_current_user
from backend.database_adapter import get_db, user_to_dict
from python_app.core.services import AuthService
from python_app.core.module_management import ModuleManagementEngine

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

class LoginRequest(BaseModel):
    username: str
    password: str

@router.post("/login")
def login(req: LoginRequest):
    """
    Validates username and password.
    Returns authenticated session contract containing token, user profile,
    role, and effective module permissions for the future main login page.
    """
    username = req.username.strip()
    password = req.password.strip()
    if not username or not password:
        raise HTTPException(status_code=400, detail="Username and password are required")

    success, message, user = AuthService.login(username, password)
    if not success or not user:
        raise HTTPException(status_code=401, detail=message)

    if not bool(user.isActive):
        raise HTTPException(status_code=403, detail="Account is deactivated. Please contact an administrator.")

    db = get_db()
    session_id = f"sess_{uuid.uuid4().hex[:12]}"
    token = create_user_session_token(user)

    effective_perms = ModuleManagementEngine.get_user_effective_permissions(
        db=db,
        user_id=user.id,
        user_role=user.role,
        is_active=user.isActive
    )

    # Contract payload defined in user prompt Section 3
    session_data = {
        "userId": user.id,
        "username": user.username,
        "displayName": user.fullName,
        "role": (user.role or "PHARMACIST").upper().strip(),
        "accountStatus": "ACTIVE" if user.isActive else "INACTIVE",
        "assignedPermissions": effective_perms,
        "sessionId": session_id,
        "isAuthenticated": True
    }

    ModuleManagementEngine.log_audit(
        db=db,
        user_id=user.id,
        username=user.username,
        action="USER_LOGIN_SUCCESS",
        module_id="AUTH",
        result="SUCCESS",
        reason="Session authenticated successfully"
    )

    return {
        "success": True,
        "token": token,
        "session": session_data,
        "user": user_to_dict(user)
    }

@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    """
    Validates the active session and returns up-to-date user profile and effective permissions.
    """
    username = current_user.get("username", "")
    db = get_db()
    u = db.get_user_by_username(username)
    if not u or not bool(u.isActive):
        raise HTTPException(status_code=401, detail="User session is invalid or account deactivated")

    effective_perms = ModuleManagementEngine.get_user_effective_permissions(
        db=db,
        user_id=u.id,
        user_role=u.role,
        is_active=u.isActive
    )

    session_data = {
        "userId": u.id,
        "username": u.username,
        "displayName": u.fullName,
        "role": (u.role or "PHARMACIST").upper().strip(),
        "accountStatus": "ACTIVE" if u.isActive else "INACTIVE",
        "assignedPermissions": effective_perms,
        "sessionId": current_user.get("sessionId", ""),
        "isAuthenticated": True
    }

    return {
        "success": True,
        "session": session_data,
        "user": user_to_dict(u)
    }

@router.post("/refresh")
def refresh_session(current_user: dict = Depends(get_current_user)):
    """Refreshes the active session token and recalculates effective permissions."""
    username = current_user.get("username", "")
    db = get_db()
    u = db.get_user_by_username(username)
    if not u or not bool(u.isActive):
        raise HTTPException(status_code=401, detail="Cannot refresh inactive or invalid session")

    new_token = create_user_session_token(u)
    effective_perms = ModuleManagementEngine.get_user_effective_permissions(
        db=db,
        user_id=u.id,
        user_role=u.role,
        is_active=u.isActive
    )

    return {
        "success": True,
        "token": new_token,
        "assignedPermissions": effective_perms
    }
