from datetime import datetime, timezone
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from authentication.dependencies import (
    AuthDevice,
    AuthUser,
    get_authenticated_device,
    get_current_user,
    require_admin,
)
from database.client import get_supabase
from websocket.hub import telemetry_hub

router = APIRouter(prefix="/api/signals", tags=["signals"])

DirectionType = Literal["DIRECTION_A", "DIRECTION_B", "BIDIRECTIONAL"]


class SignalCreateRequest(BaseModel):
    signal_id: str = Field(..., min_length=3, max_length=32)
    signal_name: str = Field(..., min_length=2, max_length=100)
    prototype_location: str = Field(..., min_length=2, max_length=150)
    monitoring_direction: DirectionType
    is_enabled: bool = True


class SignalUpdateRequest(BaseModel):
    signal_name: Optional[str] = None
    prototype_location: Optional[str] = None
    monitoring_direction: Optional[DirectionType] = None
    is_enabled: Optional[bool] = None


def _log_signal_history(
    sb,
    signal_id: str,
    action: str,
    performed_by: str,
    device_id: Optional[str] = None,
    device_name: str = "SYSTEM",
) -> None:
    sb.table("signal_assignment_history").insert(
        {
            "signal_id": signal_id,
            "device_id": device_id,
            "device_name": device_name,
            "action": action,
            "performed_by": performed_by,
        }
    ).execute()


@router.get("")
def list_signals():
    sb = get_supabase()
    res = sb.table("signals").select("*").order("created_at", desc=True).execute()
    return res.data or []


@router.get("/history")
def list_signal_history():
    sb = get_supabase()
    res = (
        sb.table("signal_assignment_history")
        .select("*")
        .order("timestamp", desc=True)
        .limit(200)
        .execute()
    )
    return res.data or []


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_predefined_signal(
    body: SignalCreateRequest,
    user: AuthUser = Depends(require_admin),
):
    sb = get_supabase()
    normalized_id = body.signal_id.strip().upper()

    existing = sb.table("signals").select("signal_id").eq("signal_id", normalized_id).limit(1).execute()
    if existing.data:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Signal ID '{normalized_id}' already exists.",
        )

    record = {
        "signal_id": normalized_id,
        "signal_name": body.signal_name.strip(),
        "prototype_location": body.prototype_location.strip(),
        "monitoring_direction": body.monitoring_direction,
        "is_enabled": body.is_enabled,
        "registration_type": "PREDEFINED",
        "assignment_status": "AVAILABLE" if body.is_enabled else "DISABLED",
        "status": "IDLE" if body.is_enabled else "DISABLED",
        "created_by": user.user_id,
    }
    inserted = sb.table("signals").insert(record).execute()
    _log_signal_history(sb, normalized_id, "CREATED", user.email)
    await telemetry_hub.broadcast("SIGNAL_UPDATED", inserted.data[0])
    return inserted.data[0]


@router.post("/manual", status_code=status.HTTP_201_CREATED)
async def register_manual_signal(
    body: SignalCreateRequest,
    user: AuthUser = Depends(get_current_user),
):
    sb = get_supabase()
    setting = (
        sb.table("system_settings")
        .select("value_json")
        .eq("key", "allow_manual_signal_registration")
        .limit(1)
        .execute()
    )
    global_allowed = bool(setting.data[0]["value_json"]) if setting.data else False
    if not global_allowed or (user.role != "admin" and not user.can_register_signals):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Manual signal registration is not authorized for this account.",
        )

    normalized_id = body.signal_id.strip().upper()
    existing = sb.table("signals").select("signal_id").eq("signal_id", normalized_id).limit(1).execute()
    if existing.data:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate Signal ID '{normalized_id}' rejected.",
        )

    record = {
        "signal_id": normalized_id,
        "signal_name": body.signal_name.strip(),
        "prototype_location": body.prototype_location.strip(),
        "monitoring_direction": body.monitoring_direction,
        "is_enabled": True,
        "registration_type": "MANUAL",
        "assignment_status": "AVAILABLE",
        "status": "IDLE",
        "created_by": user.user_id,
    }
    inserted = sb.table("signals").insert(record).execute()
    _log_signal_history(sb, normalized_id, "MANUAL_REGISTERED", user.email)
    await telemetry_hub.broadcast("SIGNAL_UPDATED", inserted.data[0])
    return inserted.data[0]


@router.patch("/{signal_id}")
async def update_signal(
    signal_id: str,
    body: SignalUpdateRequest,
    user: AuthUser = Depends(require_admin),
):
    sb = get_supabase()
    normalized_id = signal_id.strip().upper()
    existing = sb.table("signals").select("*").eq("signal_id", normalized_id).limit(1).execute()
    existing_sig = existing.data[0] if existing.data else None
    if not existing_sig:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signal not found")

    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if "is_enabled" in updates:
        if not updates["is_enabled"]:
            updates["assignment_status"] = "DISABLED"
            updates["status"] = "DISABLED"
        elif existing_sig["assigned_device_id"] is None:
            updates["assignment_status"] = "AVAILABLE"
            updates["status"] = "IDLE"
        else:
            updates["assignment_status"] = "ASSIGNED"

    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    updated = sb.table("signals").update(updates).eq("signal_id", normalized_id).execute()

    if "is_enabled" in updates:
        _log_signal_history(
            sb,
            normalized_id,
            "ENABLED" if updates["is_enabled"] else "DISABLED",
            user.email,
        )

    await telemetry_hub.broadcast("SIGNAL_UPDATED", updated.data[0])
    return updated.data[0]


@router.delete("/{signal_id}")
async def delete_signal(signal_id: str, user: AuthUser = Depends(require_admin)):
    sb = get_supabase()
    normalized_id = signal_id.strip().upper()
    existing = sb.table("signals").select("*").eq("signal_id", normalized_id).limit(1).execute()
    existing_sig = existing.data[0] if existing.data else None
    if not existing_sig:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signal not found")

    if existing_sig.get("assigned_device_id") is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete signal while a device is assigned.",
        )

    sb.table("signals").delete().eq("signal_id", normalized_id).execute()
    await telemetry_hub.broadcast("SIGNAL_UPDATED", {"signal_id": normalized_id, "deleted": True})
    return {"deleted": True, "signal_id": normalized_id}


@router.post("/{signal_id}/assign")
async def assign_device_to_signal(
    signal_id: str,
    device: AuthDevice = Depends(get_authenticated_device),
):
    sb = get_supabase()
    normalized_id = signal_id.strip().upper()
    sig_res = sb.table("signals").select("*").eq("signal_id", normalized_id).limit(1).execute()
    sig = sig_res.data[0] if sig_res.data else None
    if not sig:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signal not found")
    if not sig["is_enabled"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Disabled signal cannot be assigned")

    if sig["assigned_device_id"] is not None and sig["assigned_device_id"] != device.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Signal is already assigned to another device.",
        )

    updated = (
        sb.table("signals")
        .update(
            {
                "assigned_device_id": device.id,
                "assignment_status": "ASSIGNED",
                "status": "ACTIVE",
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .eq("signal_id", normalized_id)
        .execute()
    )
    _log_signal_history(sb, normalized_id, "ASSIGNED", device.device_uid, device.id, device.device_name)
    await telemetry_hub.broadcast("SIGNAL_UPDATED", updated.data[0])
    return updated.data[0]


@router.post("/{signal_id}/release")
async def release_device_from_signal(
    signal_id: str,
    device: AuthDevice = Depends(get_authenticated_device),
):
    sb = get_supabase()
    normalized_id = signal_id.strip().upper()
    sig_res = sb.table("signals").select("*").eq("signal_id", normalized_id).limit(1).execute()
    sig_row = sig_res.data[0] if sig_res.data else None
    if not sig_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signal not found")

    if sig_row.get("assigned_device_id") != device.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device is not assigned to this signal")

    updated = (
        sb.table("signals")
        .update(
            {
                "assigned_device_id": None,
                "assignment_status": "AVAILABLE" if sig_row["is_enabled"] else "DISABLED",
                "status": "IDLE" if sig_row["is_enabled"] else "DISABLED",
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .eq("signal_id", normalized_id)
        .execute()
    )
    _log_signal_history(sb, normalized_id, "RELEASED", device.device_uid, device.id, device.device_name)
    await telemetry_hub.broadcast("SIGNAL_UPDATED", updated.data[0])
    return updated.data[0]
