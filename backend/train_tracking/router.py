import uuid
from datetime import datetime, timezone
from typing import Literal, Optional
from fastapi import APIRouter, status
from pydantic import BaseModel, Field
from collision_analysis.router import evaluate_current_collision_state
from database.client import get_supabase
from websocket.hub import telemetry_hub

router = APIRouter(prefix="/api/trains", tags=["train_tracking"])


class TrainTrackingIngestPayload(BaseModel):
    session_id: str
    signal_id: str
    train_tracking_id: str
    camera_source: Literal["CAMERA_A", "CAMERA_B"]
    assigned_track: str
    estimated_direction: str
    estimated_speed_kmh: Optional[float] = None
    is_calibrated: bool = False
    detection_confidence: float = Field(..., ge=0.0, le=1.0)


@router.get("/recent")
def list_recent_trains(limit: int = 50):
    sb = get_supabase()
    res = (
        sb.table("train_tracking")
        .select("*")
        .order("detected_at", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data or []


@router.post("/ingest", status_code=status.HTTP_201_CREATED)
async def ingest_train_tracking(payload: TrainTrackingIngestPayload):
    sb = get_supabase()
    now_iso = datetime.now(timezone.utc).isoformat()

    row = {
        "session_id": payload.session_id,
        "signal_id": payload.signal_id.upper(),
        "train_tracking_id": payload.train_tracking_id,
        "camera_source": payload.camera_source,
        "assigned_track": payload.assigned_track,
        "estimated_direction": payload.estimated_direction,
        "estimated_speed_kmh": payload.estimated_speed_kmh if payload.is_calibrated else None,
        "is_calibrated": payload.is_calibrated,
        "detection_confidence": payload.detection_confidence,
        "detected_at": now_iso,
    }
    inserted = sb.table("train_tracking").insert(row).execute()

    await telemetry_hub.broadcast("TRAIN_TRACKING", inserted.data[0])

    # Re-evaluate experimental collision risk with latest database state
    analysis = evaluate_current_collision_state()
    await telemetry_hub.broadcast("COLLISION_ANALYSIS", analysis)

    if analysis["riskAssessment"] in ("POTENTIAL CONFLICT", "HIGH PROTOTYPE RISK"):
        severity = "critical" if analysis["riskAssessment"] == "HIGH PROTOTYPE RISK" else "high"
        alert_row = {
            "alert_id": f"ALT-{uuid.uuid4().hex[:8].upper()}",
            "category": "POTENTIAL_CONFLICT",
            "source_device": "COLLISION-ENGINE",
            "signal_id": payload.signal_id.upper(),
            "severity": severity,
            "description": analysis["potentialConflictInfo"],
            "supporting_data": analysis,
            "timestamp": now_iso,
        }
        ins_alert = sb.table("alerts").insert(alert_row).execute()
        if ins_alert.data:
            await telemetry_hub.broadcast("ALERT_CREATED", ins_alert.data[0])

    return {"train": inserted.data[0], "collisionAnalysis": analysis}
