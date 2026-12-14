# -*- coding: utf-8 -*-
"""
Authentication & JWT Token Management for Aarogyam Medical Billing.
Provides token creation, cryptographic validation, and session extraction.
Strictly adheres to security isolation: missing session = unauthenticated (NO admin fallback).
"""
import os
import uuid
import jwt
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any
from fastapi import HTTPException, Security, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from python_app.core.database import JSONDatabase

JWT_SECRET = os.getenv("JWT_SECRET", "aarogyam_pharma_secure_sync_secret_key_2026_super_secure")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 72

security = HTTPBearer(auto_error=False)

def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """Signs a JWT token with session information and expiration."""
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode.update({
        "exp": int(expire.timestamp()),
        "iat": int(now.timestamp()),
        "sessionId": to_encode.get("sessionId") or f"sess_{uuid.uuid4().hex[:12]}"
    })
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=ALGORITHM)
    return encoded_jwt

def decode_token(token: str) -> Optional[Dict[str, Any]]:
    """Decodes and cryptographically verifies a JWT access token."""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[ALGORITHM])
        return payload
    except Exception:
        return None

def create_user_session_token(user_model_or_dict: Any) -> str:
    """Convenience helper to create an authenticated session token for a User object or dict."""
    if hasattr(user_model_or_dict, "id"):
        user_id = user_model_or_dict.id
        username = user_model_or_dict.username
        full_name = user_model_or_dict.fullName
        role = (user_model_or_dict.role or "PHARMACIST").upper().strip()
        is_active = bool(user_model_or_dict.isActive)
    else:
        user_id = user_model_or_dict.get("id") or user_model_or_dict.get("userId", "")
        username = user_model_or_dict.get("username", "")
        full_name = user_model_or_dict.get("fullName", "")
        role = (user_model_or_dict.get("role") or "PHARMACIST").upper().strip()
        is_active = bool(user_model_or_dict.get("isActive", True))

    payload = {
        "userId": user_id,
        "username": username,
        "fullName": full_name,
        "role": role,
        "isActive": is_active,
        "isAuthenticated": True,
        "sessionId": f"sess_{uuid.uuid4().hex[:12]}"
    }
    return create_access_token(payload)

def get_current_user_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security)
) -> Optional[Dict[str, Any]]:
    """
    Extracts authenticated user from Bearer credentials if provided.
    Returns None if credentials are missing or token is invalid.
    Strictly adheres to policy: Missing session = None (NO hardcoded fallback).
    """
    if not credentials or not credentials.credentials:
        return None

    token = credentials.credentials.strip()
    payload = decode_token(token)
    if not payload:
        return None

    username = payload.get("username") or payload.get("sub")
    user_id = payload.get("userId") or payload.get("id")

    if not username and not user_id:
        return None

    try:
        db = JSONDatabase()
        u = None
        if username:
            u = db.get_user_by_username(username)
        if not u and user_id:
            if hasattr(db, "get_user_by_id"):
                u = db.get_user_by_id(user_id)
            else:
                for cand in db.get_users():
                    if cand.id == user_id:
                        u = cand
                        break

        if not u or not bool(u.isActive):
            return None

        return {
            "id": u.id,
            "userId": u.id,
            "username": u.username,
            "name": u.fullName,
            "fullName": u.fullName,
            "role": (u.role or "PHARMACIST").upper().strip(),
            "phone": u.phone or "",
            "email": u.email or "",
            "isActive": bool(u.isActive),
            "sessionId": payload.get("sessionId", "")
        }
    except Exception:
        return None

def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security)
) -> Dict[str, Any]:
    """
    Requires an authenticated user session.
    Raises 401 Unauthorized if missing/invalid or 403 if account is inactive.
    """
    user = get_current_user_optional(credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please authenticate with a valid user session token.",
            headers={"WWW-Authenticate": "Bearer"}
        )
    if not user.get("isActive", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated. Access denied."
        )
    return user
