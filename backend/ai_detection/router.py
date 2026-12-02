import uuid
from datetime import datetime, timezone
from typing import List, Literal, Tuple
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from authentication.dependencies import AuthUser, require_admin
from database.client import get_supabase
from websocket.hub import telemetry_hub

router = APIRouter(prefix="/api/ai", tags=["ai_detection"])


class RoiConfigPayload(BaseModel):
    polygon_points: List[Tuple[float, float]] = Field(..., min_length=3)
    device_id: str | None = None


class DetectionItemPayload(BaseModel):
    tracking_id: str
    class_name: str
    category: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    classification: Literal["STATIONARY", "MOVING", "UNKNOWN"]
    stationary_duration_sec: float = 0.0
    in_track_roi: bool = True
    bbox: Tuple[float, float, float, float]


class DetectionBatchPayload(BaseModel):
    session_id: str
    signal_id: str
    detections: List[DetectionItemPayload]


@router.get("/roi/{signal_id}")
def get_signal_roi(signal_id: str):
    sb = get_supabase()
    res = (
        sb.table("camera_configs")
        .select("*")
        .eq("signal_id", signal_id.upper())
        .order("updated_at", desc=True)
        .limit(1)
        .execute()
    )
    if not res.data:
        return {"signal_id": signal_id.upper(), "roi_polygon_json": [], "is_calibrated": False}
    return res.data[0]


@router.put("/roi/{signal_id}")
def save_signal_roi(
    signal_id: str,
    body: RoiConfigPayload,
    user: AuthUser = Depends(require_admin),
):
    sb = get_supabase()
    normalized = signal_id.upper()
    now_iso = datetime.now(timezone.utc).isoformat()
    payload = {
        "signal_id": normalized,
        "device_id": body.device_id,
        "roi_polygon_json": body.polygon_points,
        "updated_at": now_iso,
    }
    existing_query = sb.table("camera_configs").select("id").eq("signal_id", normalized)
    if body.device_id:
        existing_query = existing_query.eq("device_id", body.device_id)
    else:
        existing_query = existing_query.is_("device_id", "null")
    existing = existing_query.limit(1).execute()
    existing_row = existing.data[0] if existing.data else None
    if existing_row:
        res = sb.table("camera_configs").update(payload).eq("id", existing_row["id"]).execute()
    else:
        res = sb.table("camera_configs").insert(payload).execute()
    return res.data[0]


@router.get("/detections/{signal_id}")
def get_recent_detections(signal_id: str, limit: int = 50):
    sb = get_supabase()
    res = (
        sb.table("camera_detections")
        .select("*")
        .eq("signal_id", signal_id.upper())
        .order("detected_at", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data or []


@router.post("/detections/ingest", status_code=status.HTTP_201_CREATED)
async def ingest_ai_detections(batch: DetectionBatchPayload):
    sb = get_supabase()
    now_iso = datetime.now(timezone.utc).isoformat()
    rows = []
    created_alerts = []

    for det in batch.detections:
        rows.append(
            {
                "session_id": batch.session_id,
                "signal_id": batch.signal_id.upper(),
                "tracking_id": det.tracking_id,
                "class_name": det.class_name,
                "confidence": det.confidence,
                "classification": det.classification,
                "stationary_duration_sec": det.stationary_duration_sec,
                "in_track_roi": det.in_track_roi,
                "bbox_json": list(det.bbox),
                "detected_at": now_iso,
            }
        )

        # Generate alerts for in-ROI humans, animals, or confirmed stationary obstacles
        alert_category = None
        severity = "warning"
        if det.in_track_roi and det.category == "person":
            alert_category = "HUMAN_DETECTION"
            severity = "high"
        elif det.in_track_roi and det.category in ("dog", "cat", "cow", "animal"):
            alert_category = "ANIMAL_DETECTION"
            severity = "high"
        elif det.in_track_roi and det.classification == "STATIONARY" and det.category != "train":
            alert_category = "STATIONARY_OBSTACLE"
            severity = "critical"

        if alert_category:
            alert_row = {
                "alert_id": f"ALT-{uuid.uuid4().hex[:8].upper()}",
                "category": alert_category,
                "source_device": f"AI-{batch.signal_id.upper()}",
                "signal_id": batch.signal_id.upper(),
                "severity": severity,
                "description": (
                    f"{det.class_name} ({det.classification}) detected in track ROI "
                    f"at {round(det.confidence * 100)}% confidence."
                ),
                "supporting_data": det.model_dump(),
                "timestamp": now_iso,
            }
            ins = sb.table("alerts").insert(alert_row).execute()
            if ins.data:
                created_alerts.append(ins.data[0])

    if rows:
        sb.table("camera_detections").insert(rows).execute()

    await telemetry_hub.broadcast(
        "TRACK_DETECTION",
        {
            "session_id": batch.session_id,
            "signal_id": batch.signal_id.upper(),
            "detections": [d.model_dump() for d in batch.detections],
        },
    )
    for alert in created_alerts:
        await telemetry_hub.broadcast("ALERT_CREATED", alert)

    return {"ingested": len(rows), "alerts_created": len(created_alerts)}
