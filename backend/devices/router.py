import secrets
from datetime import datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from authentication.dependencies import (
    AuthDevice,
    AuthUser,
    get_authenticated_device,
    hash_device_token,
    require_admin,
)
from configuration.settings import get_settings
from database.client import get_supabase
from websocket.hub import telemetry_hub

router = APIRouter(prefix="/api/devices", tags=["devices"])


class DeviceRegisterRequest(BaseModel):
    device_uid: str = Field(..., min_length=3, max_length=64)
    device_name: str = Field(..., min_length=2, max_length=100)
    device_type: Literal["ANDROID_PHONE", "ESP32_GATE"]
    platform: str = Field(..., min_length=2, max_length=64)
    app_version: str = "1.0.0"


@router.get("")
def list_devices():
    try:
        sb = get_supabase()
        settings = get_settings()
        res = sb.table("devices").select(
            "id,device_uid,device_name,device_type,platform,app_version,online_state,last_heartbeat,is_revoked,registered_at"
        ).order("registered_at", desc=True).execute()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to query devices from database: {exc}",
        )

    now = datetime.now(timezone.utc)
    devices = res.data or []
    for d in devices:
        if d["is_revoked"]:
            d["online_state"] = "REVOKED"
        elif d["last_heartbeat"]:
            last_hb = datetime.fromisoformat(d["last_heartbeat"].replace("Z", "+00:00"))
            if (now - last_hb).total_seconds() > settings.heartbeat_stale_seconds:
                d["online_state"] = "STALE"
    return devices


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_device(body: DeviceRegisterRequest):
    try:
        sb = get_supabase()
        existing_res = (
            sb.table("devices")
            .select("*")
            .eq("device_uid", body.device_uid)
            .limit(1)
            .execute()
        )
        existing_device = existing_res.data[0] if existing_res.data else None
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to query existing device: {exc}",
        )

    if existing_device and existing_device.get("is_revoked"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device has been revoked by admin")

    raw_token = secrets.token_urlsafe(32)
    now_iso = datetime.now(timezone.utc).isoformat()
    payload = {
        "device_uid": body.device_uid,
        "device_name": body.device_name,
        "device_type": body.device_type,
        "platform": body.platform,
        "app_version": body.app_version,
        "device_token_hash": hash_device_token(raw_token),
        "online_state": "ONLINE",
        "last_heartbeat": now_iso,
        "updated_at": now_iso,
    }

    try:
        if existing_device:
            res = sb.table("devices").update(payload).eq("device_uid", body.device_uid).execute()
        else:
            res = sb.table("devices").insert(payload).execute()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to persist device registration: {exc}",
        )

    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Device registration did not return a database record",
        )

    device_row = res.data[0]
    await telemetry_hub.broadcast("DEVICE_HEARTBEAT", {"device_uid": body.device_uid, "online_state": "ONLINE"})
    return {
        "device_id": device_row["id"],
        "device_uid": device_row["device_uid"],
        "device_token": raw_token,
    }


@router.post("/heartbeat")
async def device_heartbeat(device: AuthDevice = Depends(get_authenticated_device)):
    sb = get_supabase()
    now_iso = datetime.now(timezone.utc).isoformat()
    sb.table("devices").update(
        {"online_state": "ONLINE", "last_heartbeat": now_iso, "updated_at": now_iso}
    ).eq("id", device.id).execute()
    await telemetry_hub.broadcast("DEVICE_HEARTBEAT", {"device_uid": device.device_uid, "online_state": "ONLINE"})
    return {"status": "ok", "timestamp": now_iso}


@router.post("/{device_id}/revoke")
async def revoke_device(device_id: str, user: AuthUser = Depends(require_admin)):
    sb = get_supabase()
    res = (
        sb.table("devices")
        .update({"is_revoked": True, "online_state": "REVOKED", "updated_at": datetime.now(timezone.utc).isoformat()})
        .eq("id", device_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    return res.data[0]
