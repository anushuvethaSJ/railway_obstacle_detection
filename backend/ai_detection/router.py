import base64
import time
import uuid
from datetime import datetime, timezone
from typing import List, Literal, Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from ai_detection.bridge import ai_bridge
from authentication.dependencies import AuthUser, require_admin
from database.client import get_supabase
from websocket.hub import telemetry_hub

router = APIRouter(prefix="/api/ai", tags=["ai_detection"])
_last_frame_alert_ts: dict[str, float] = {}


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


class DetectFramePayload(BaseModel):
    session_id: str = "DROIDCAM-PRIMARY"
    signal_id: str = "SIG-DROIDCAM"
    image_base64: str = Field(..., min_length=16)
    roi_points: Optional[List[Tuple[float, float]]] = None


@router.get("/status")
def get_ai_status():
    return {
        "enabled": ai_bridge.enabled,
        "model": "yolov8n.pt",
        "error": ai_bridge.init_error,
    }


@router.post("/reset-baseline/{session_id}")
def reset_roi_baseline(session_id: str):
    if ai_bridge.enabled and ai_bridge.pipeline is not None:
        ai_bridge.pipeline.anomaly_detector.reset(session_id)
    return {"reset": True, "sessionId": session_id}


@router.post("/detect-frame")
async def detect_frame(payload: DetectFramePayload):
    if not ai_bridge.enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=ai_bridge.init_error or "AI Detection model is unavailable on backend",
        )

    try:
        import cv2  # type: ignore
        import numpy as np  # type: ignore
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"OpenCV/NumPy unavailable: {exc}",
        )

    raw_b64 = payload.image_base64
    if "," in raw_b64 and raw_b64.startswith("data:image"):
        raw_b64 = raw_b64.split(",", 1)[1]

    try:
        img_bytes = base64.b64decode(raw_b64, validate=True)
        arr = np.frombuffer(img_bytes, dtype=np.uint8)
        frame_bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid base64 image frame: {exc}",
        )

    if frame_bgr is None or frame_bgr.size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Decoded image frame is empty",
        )

    h, w = frame_bgr.shape[:2]
    normalized_signal = payload.signal_id.strip().upper() or "SIG-DROIDCAM"
    tracks = ai_bridge.detect_frame_bgr(
        session_id=payload.session_id,
        signal_id=normalized_signal,
        frame_bgr=frame_bgr,
        roi_points=payload.roi_points,
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    detections_out = [
        {
            "trackingId": t.tracking_id,
            "className": t.class_name,
            "category": t.category,
            "confidence": t.confidence,
            "classification": t.classification,
            "stationaryDurationSec": t.stationary_duration_sec,
            "inTrackRoi": t.in_track_roi,
            "bbox": list(t.bbox_xyxy),
            "detectedAt": now_iso,
        }
        for t in tracks
    ]

    obstacle_detected = any(
        d["inTrackRoi"] and d["category"] != "train" for d in detections_out
    )

    await telemetry_hub.broadcast(
        "TRACK_DETECTION",
        {
            "sessionId": payload.session_id,
            "signalId": normalized_signal,
            "detections": detections_out,
        },
    )

    # Best-effort alert creation (throttled to once every 10s per track/class)
    now_ts = time.time()
    for t in tracks:
        if not t.in_track_roi:
            continue
        if t.category == "person":
            cat, sev = "HUMAN_DETECTION", "high"
        elif t.category in ("dog", "cat", "cow", "animal"):
            cat, sev = "ANIMAL_DETECTION", "high"
        elif t.classification == "STATIONARY" and t.category != "train":
            cat, sev = "STATIONARY_OBSTACLE", "critical"
        else:
            continue

        alert_key = f"{payload.session_id}:{t.tracking_id}:{cat}"
        if (now_ts - _last_frame_alert_ts.get(alert_key, 0.0)) < 10.0:
            continue
        _last_frame_alert_ts[alert_key] = now_ts

        try:
            sb = get_supabase()
            alert_row = {
                "alert_id": f"ALT-{uuid.uuid4().hex[:8].upper()}",
                "category": cat,
                "source_device": f"DROIDCAM-{normalized_signal}",
                "signal_id": None,
                "severity": sev,
                "description": f"{t.class_name} ({t.classification}) detected in track ROI ({round(t.confidence * 100)}%).",
                "supporting_data": {
                    "tracking_id": t.tracking_id,
                    "class_name": t.class_name,
                    "confidence": t.confidence,
                    "bbox": list(t.bbox_xyxy),
                },
                "timestamp": now_iso,
            }
            ins = sb.table("alerts").insert(alert_row).execute()
            if ins.data:
                await telemetry_hub.broadcast("ALERT_CREATED", ins.data[0])
        except Exception:
            pass

    return {
        "inferenceRan": True,
        "sessionId": payload.session_id,
        "signalId": normalized_signal,
        "timestamp": now_iso,
        "frameWidth": w,
        "frameHeight": h,
        "roiConfigured": bool(payload.roi_points and len(payload.roi_points) >= 3),
        "detections": detections_out,
        "obstacleDetected": obstacle_detected,
    }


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
