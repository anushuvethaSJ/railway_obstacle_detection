from datetime import datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from authentication.dependencies import AuthDevice, get_authenticated_device
from database.client import get_supabase
from websocket.hub import telemetry_hub

router = APIRouter(prefix="/api/camera-sessions", tags=["camera_sessions"])


class StartSessionRequest(BaseModel):
    slot: Literal["CAMERA_A", "CAMERA_B"]
    signal_id: str
    monitoring_direction: Literal["DIRECTION_A", "DIRECTION_B", "BIDIRECTIONAL"]


@router.get("/active")
def get_active_sessions():
    sb = get_supabase()
    res = (
        sb.table("camera_sessions")
        .select("*")
        .is_("ended_at", "null")
        .order("started_at", desc=True)
        .execute()
    )
    rows = res.data or []
    by_slot = {row["slot"]: row for row in rows}
    output = []
    for slot in ("CAMERA_A", "CAMERA_B"):
        row = by_slot.get(slot)
        if row:
            output.append(
                {
                    "slot": slot,
                    "sessionId": row["id"],
                    "deviceId": row["device_id"],
                    "phoneName": None,
                    "signalId": row["signal_id"],
                    "monitoringDirection": row["monitoring_direction"],
                    "connectionStatus": "ONLINE",
                    "streamStatus": row["stream_status"],
                    "aiProcessingStatus": row["ai_processing_status"],
                    "detectedObjects": [],
                    "lastReceivedFrameAt": row["last_frame_at"],
                    "lastHeartbeatAt": None,
                    "roiConfigured": False,
                    "calibrated": False,
                }
            )
        else:
            output.append(
                {
                    "slot": slot,
                    "sessionId": None,
                    "deviceId": None,
                    "phoneName": None,
                    "signalId": None,
                    "monitoringDirection": None,
                    "connectionStatus": "UNASSIGNED",
                    "streamStatus": "DISCONNECTED",
                    "aiProcessingStatus": "UNAVAILABLE",
                    "detectedObjects": [],
                    "lastReceivedFrameAt": None,
                    "lastHeartbeatAt": None,
                    "roiConfigured": False,
                    "calibrated": False,
                }
            )
    return output


@router.post("/start", status_code=status.HTTP_201_CREATED)
async def start_camera_session(
    body: StartSessionRequest,
    device: AuthDevice = Depends(get_authenticated_device),
):
    sb = get_supabase()
    sig = sb.table("signals").select("*").eq("signal_id", body.signal_id.upper()).limit(1).execute()
    sig_row = sig.data[0] if sig.data else None
    if not sig_row or not sig_row["is_enabled"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Signal unavailable or disabled")

    res = sb.table("camera_sessions").insert(
        {
            "slot": body.slot,
            "device_id": device.id,
            "signal_id": body.signal_id.upper(),
            "monitoring_direction": body.monitoring_direction,
            "stream_status": "CONNECTING",
            "ai_processing_status": "PAUSED",
        }
    ).execute()
    await telemetry_hub.broadcast("CAMERA_SESSION_UPDATED", res.data[0])
    return res.data[0]


@router.post("/{session_id}/stop")
async def stop_camera_session(
    session_id: str,
    device: AuthDevice = Depends(get_authenticated_device),
):
    sb = get_supabase()
    res = (
        sb.table("camera_sessions")
        .update({"stream_status": "DISCONNECTED", "ended_at": datetime.now(timezone.utc).isoformat()})
        .eq("id", session_id)
        .eq("device_id", device.id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    await telemetry_hub.broadcast("CAMERA_SESSION_UPDATED", res.data[0])
    return res.data[0]
