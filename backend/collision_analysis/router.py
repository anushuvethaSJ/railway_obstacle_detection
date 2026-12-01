from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from authentication.dependencies import AuthUser, require_admin
from database.client import get_supabase

router = APIRouter(prefix="/api/collision", tags=["collision_analysis"])


class TrackGeometryPayload(BaseModel):
    track_a_id: str
    track_b_id: str
    route_conflict_exists: bool
    common_conflict_point: Optional[str] = None
    corridor_distance_km: Optional[float] = None


def evaluate_current_collision_state() -> dict:
    sb = get_supabase()
    now = datetime.now(timezone.utc)

    geom_res = (
        sb.table("system_settings")
        .select("value_json")
        .eq("key", "track_geometry")
        .maybe_single()
        .execute()
    )
    geometry = geom_res.data["value_json"] if geom_res.data else None

    trains_res = (
        sb.table("train_tracking")
        .select("*")
        .order("detected_at", desc=True)
        .limit(10)
        .execute()
    )
    raw_trains = trains_res.data or []

    # Latest train observation per camera slot
    latest_by_cam = {}
    for t in raw_trains:
        slot = t["camera_source"]
        if slot not in latest_by_cam:
            latest_by_cam[slot] = t

    active_trains = [
        {
            "trainTrackingId": t["train_tracking_id"],
            "cameraSource": t["camera_source"],
            "signalId": t["signal_id"],
            "assignedTrack": t["assigned_track"],
            "estimatedDirection": t["estimated_direction"],
            "estimatedSpeedKmh": float(t["estimated_speed_kmh"]) if t["estimated_speed_kmh"] is not None else None,
            "isCalibrated": bool(t["is_calibrated"]),
            "detectionConfidence": float(t["detection_confidence"]),
            "detectedAt": t["detected_at"],
        }
        for t in latest_by_cam.values()
    ]

    missing = []
    if not geometry:
        missing.append("Track geometry & route conflict configuration")
    if not active_trains:
        missing.append("Active train detections from Camera A / Camera B")
        return {
            "riskAssessment": "INSUFFICIENT DATA",
            "potentialConflictInfo": "No active train detections available for evaluation.",
            "commonConflictPoint": geometry.get("common_conflict_point") if geometry else None,
            "estimatedTimeToConflictSec": None,
            "dataFreshness": "MISSING",
            "lastEvaluatedAt": now.isoformat(),
            "activeTrains": [],
            "missingRequirements": missing,
        }

    ages = [
        (now - datetime.fromisoformat(t["detectedAt"].replace("Z", "+00:00"))).total_seconds()
        for t in active_trains
    ]
    freshness = "STALE" if max(ages) > 15.0 else "FRESH"
    if freshness == "STALE":
        missing.append("Fresh synchronized train telemetry (<= 15s)")

    if not geometry:
        return {
            "riskAssessment": "INSUFFICIENT DATA",
            "potentialConflictInfo": "Track geometry is not configured; cannot evaluate route conflict.",
            "commonConflictPoint": None,
            "estimatedTimeToConflictSec": None,
            "dataFreshness": freshness,
            "lastEvaluatedAt": now.isoformat(),
            "activeTrains": active_trains,
            "missingRequirements": missing,
        }

    if not geometry.get("route_conflict_exists"):
        return {
            "riskAssessment": "NORMAL",
            "potentialConflictInfo": "Tracks do not share a physical route conflict.",
            "commonConflictPoint": None,
            "estimatedTimeToConflictSec": None,
            "dataFreshness": freshness,
            "lastEvaluatedAt": now.isoformat(),
            "activeTrains": active_trains,
            "missingRequirements": [],
        }

    if "CAMERA_A" not in latest_by_cam or "CAMERA_B" not in latest_by_cam:
        missing.append("Simultaneous detections from both Camera A and Camera B")
    else:
        ta, tb = latest_by_cam["CAMERA_A"], latest_by_cam["CAMERA_B"]
        if not (ta["is_calibrated"] and tb["is_calibrated"]):
            missing.append("Calibrated speed estimation on both cameras")
        if ta["estimated_speed_kmh"] is None or tb["estimated_speed_kmh"] is None:
            missing.append("Calibrated train speed readings")
        if not geometry.get("corridor_distance_km"):
            missing.append("Corridor separation distance")

    if missing:
        return {
            "riskAssessment": "INSUFFICIENT DATA",
            "potentialConflictInfo": "Insufficient calibrated or synchronized data for conflict calculation.",
            "commonConflictPoint": geometry.get("common_conflict_point"),
            "estimatedTimeToConflictSec": None,
            "dataFreshness": freshness,
            "lastEvaluatedAt": now.isoformat(),
            "activeTrains": active_trains,
            "missingRequirements": missing,
        }

    ta, tb = latest_by_cam["CAMERA_A"], latest_by_cam["CAMERA_B"]
    closing_kmh = float(ta["estimated_speed_kmh"]) + float(tb["estimated_speed_kmh"])
    if closing_kmh <= 0 or (
        ta["estimated_direction"] == "RECEDING" and tb["estimated_direction"] == "RECEDING"
    ):
        return {
            "riskAssessment": "NORMAL",
            "potentialConflictInfo": "Trains are not converging toward the conflict point.",
            "commonConflictPoint": geometry.get("common_conflict_point"),
            "estimatedTimeToConflictSec": None,
            "dataFreshness": freshness,
            "lastEvaluatedAt": now.isoformat(),
            "activeTrains": active_trains,
            "missingRequirements": [],
        }

    ttc_sec = round((float(geometry["corridor_distance_km"]) / closing_kmh) * 3600.0, 1)
    if ttc_sec <= 60.0:
        risk = "HIGH PROTOTYPE RISK"
    elif ttc_sec <= 180.0:
        risk = "POTENTIAL CONFLICT"
    else:
        risk = "NORMAL"

    return {
        "riskAssessment": risk,
        "potentialConflictInfo": f"Estimated time to conflict point: {ttc_sec}s.",
        "commonConflictPoint": geometry.get("common_conflict_point"),
        "estimatedTimeToConflictSec": ttc_sec,
        "dataFreshness": freshness,
        "lastEvaluatedAt": now.isoformat(),
        "activeTrains": active_trains,
        "missingRequirements": [],
    }


@router.get("/analysis")
def get_collision_analysis():
    return evaluate_current_collision_state()


@router.put("/track-geometry")
def save_track_geometry(
    body: TrackGeometryPayload,
    user: AuthUser = Depends(require_admin),
):
    sb = get_supabase()
    res = (
        sb.table("system_settings")
        .upsert(
            {
                "key": "track_geometry",
                "value_json": body.model_dump(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .execute()
    )
    return res.data[0]
