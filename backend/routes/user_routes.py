# -*- coding: utf-8 -*-
import uuid
import secrets
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List
from backend.database_adapter import get_db, user_to_dict
from backend.auth import get_current_user
from backend.module_security import require_module_access
from python_app.core.models import User
from python_app.core.services import AuthService

router = APIRouter(prefix="/api/users", tags=["User Management"])

class UserCreateRequest(BaseModel):
    username: str
    fullName: str
    password: str
    role: Optional[str] = "PHARMACIST"  # ADMIN, PHARMACIST, CASHIER, INVENTORY_MANAGER
    phone: Optional[str] = ""
    email: Optional[str] = ""
    isActive: Optional[bool] = True

class UserUpdateRequest(BaseModel):
    fullName: str
    role: Optional[str] = "PHARMACIST"
    phone: Optional[str] = ""
    email: Optional[str] = ""
    password: Optional[str] = None
    isActive: Optional[bool] = True

@router.get("")
def list_users(current_user: dict = Depends(require_module_access("users", "view"))):
    db = get_db()
    users = db.get_users()
    return {
        "success": True,
        "count": len(users),
        "users": [user_to_dict(u) for u in users]
    }

@router.post("")
def create_user(req: UserCreateRequest, current_user: dict = Depends(require_module_access("users", "add"))):
    username_clean = req.username.strip().lower()
    if not username_clean:
        raise HTTPException(status_code=400, detail="Username is required")
    if not req.password:
        raise HTTPException(status_code=400, detail="Password is required")

    db = get_db()
    existing = db.get_user_by_username(username_clean)
    if existing:
        raise HTTPException(status_code=400, detail=f"Username '{req.username}' already exists")

    salt = secrets.token_hex(8)
    password_hash = AuthService.hash_password(req.password, salt)

    user = User(
        id=str(uuid.uuid4()),
        username=username_clean,
        fullName=req.fullName.strip(),
        role=req.role or "PHARMACIST",
        phone=req.phone or "",
        email=req.email or "",
        passwordHash=password_hash,
        passwordSalt=salt,
        isActive=bool(req.isActive)
    )
    saved = db.save_user(user)
    return {
        "success": True,
        "message": f"User '{saved.username}' registered successfully",
        "user": user_to_dict(saved)
    }

@router.put("/{id}")
def update_user(id: str, req: UserUpdateRequest, current_user: dict = Depends(require_module_access("users", "edit"))):
    db = get_db()
    users = db.get_users()
    target = None
    for u in users:
        if u.id == id or u.username.lower() == id.lower():
            target = u
            break

    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    target.fullName = req.fullName.strip()
    target.role = req.role or target.role
    target.phone = req.phone or ""
    target.email = req.email or ""
    target.isActive = bool(req.isActive)

    if req.password and req.password.strip():
        salt = secrets.token_hex(8)
        target.passwordSalt = salt
        target.passwordHash = AuthService.hash_password(req.password.strip(), salt)

    saved = db.save_user(target)
    return {
        "success": True,
        "message": "User profile updated",
        "user": user_to_dict(saved)
    }

@router.delete("/{id}")
def delete_user(id: str, current_user: dict = Depends(require_module_access("users", "delete"))):
    db = get_db()
    users = db._data.get("tables", {}).get("users", [])
    if len(users) <= 1:
        raise HTTPException(status_code=400, detail="Cannot delete the sole remaining administrator")

    init_len = len(users)
    db._data["tables"]["users"] = [u for u in users if u.get("_id") != id and u.get("id") != id and u.get("username", "").lower() != id.lower()]
    if len(db._data["tables"]["users"]) < init_len:
        db.save()
        return {"success": True, "message": "User deleted successfully"}
    raise HTTPException(status_code=404, detail="User not found")
