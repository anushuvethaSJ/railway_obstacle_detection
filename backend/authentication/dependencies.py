import hashlib
from dataclasses import dataclass
from typing import Optional
import jwt
from fastapi import Depends, Header, HTTPException, status
from configuration.settings import get_settings
from database.client import get_supabase


@dataclass
class AuthUser:
    user_id: str
    email: str
    role: str
    can_register_signals: bool


@dataclass
class AuthDevice:
    id: str
    device_uid: str
    device_name: str
    device_type: str
    is_revoked: bool


def hash_device_token(raw_token: str) -> str:
    settings = get_settings()
    return hashlib.sha256(f"{settings.device_token_salt}:{raw_token}".encode("utf-8")).hexdigest()


def get_current_user(authorization: Optional[str] = Header(default=None)) -> AuthUser:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token")

    token = authorization.split(" ", 1)[1].strip()
    settings = get_settings()
    if not settings.supabase_jwt_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SUPABASE_JWT_SECRET is not configured",
        )

    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {exc}")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token missing subject")

    sb = get_supabase()
    res = sb.table("users").select("*").eq("id", user_id).limit(1).execute()
    user_row = res.data[0] if res.data else None
    if not user_row:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User profile not found")

    return AuthUser(
        user_id=user_row["id"],
        email=user_row["email"],
        role=user_row["role"],
        can_register_signals=bool(user_row["can_register_signals"]),
    )


def require_admin(user: AuthUser = Depends(get_current_user)) -> AuthUser:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin role required")
    return user


def require_operator(user: AuthUser = Depends(get_current_user)) -> AuthUser:
    if user.role not in ("admin", "operator"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operator or admin role required",
        )
    return user


def get_authenticated_device(
    x_device_uid: Optional[str] = Header(default=None),
    x_device_token: Optional[str] = Header(default=None),
) -> AuthDevice:
    if not x_device_uid or not x_device_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-Device-Uid or X-Device-Token header",
        )

    sb = get_supabase()
    res = sb.table("devices").select("*").eq("device_uid", x_device_uid).limit(1).execute()
    device = res.data[0] if res.data else None
    if not device:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Device not registered")
    if device.get("is_revoked"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device access revoked")

    if device.get("device_token_hash") != hash_device_token(x_device_token):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid device token")

    return AuthDevice(
        id=device["id"],
        device_uid=device["device_uid"],
        device_name=device["device_name"],
        device_type=device["device_type"],
        is_revoked=bool(device["is_revoked"]),
    )
