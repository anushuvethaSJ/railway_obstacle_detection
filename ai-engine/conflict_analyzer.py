from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Optional


@dataclass
class TrainObservation:
    train_tracking_id: str
    camera_source: str  # CAMERA_A | CAMERA_B
    signal_id: str
    assigned_track: str
    estimated_direction: str  # APPROACHING | RECEDING | STATIONARY | UNKNOWN
    estimated_speed_kmh: Optional[float]
    is_calibrated: bool
    detection_confidence: float
    detected_at: datetime


@dataclass
class TrackGeometryConfig:
    track_a_id: str
    track_b_id: str
    route_conflict_exists: bool
    common_conflict_point: Optional[str] = None
    corridor_distance_km: Optional[float] = None


@dataclass
class ConflictEvaluationResult:
    risk_assessment: str  # NORMAL | POTENTIAL CONFLICT | HIGH PROTOTYPE RISK | INSUFFICIENT DATA
    potential_conflict_info: str
    common_conflict_point: Optional[str]
    estimated_time_to_conflict_sec: Optional[float]
    data_freshness: str  # FRESH | STALE | MISSING
    missing_requirements: List[str]


def evaluate_experimental_conflict(
    trains: List[TrainObservation],
    geometry: Optional[TrackGeometryConfig],
    stale_after_sec: float = 15.0,
    now: Optional[datetime] = None,
) -> ConflictEvaluationResult:
    """Experimental collision-risk analysis.

    Opposite directions alone do NOT imply a collision. Evaluates track identity,
    physical geometry, route conflict, calibration, confidence, and data freshness.
    """
    current_time = now or datetime.now(timezone.utc)
    missing: List[str] = []

    if geometry is None:
        missing.append("Track geometry & route conflict configuration")

    if not trains:
        missing.append("Active train detections from Camera A / Camera B")
        return ConflictEvaluationResult(
            risk_assessment="INSUFFICIENT DATA",
            potential_conflict_info="No active train detections available for evaluation.",
            common_conflict_point=geometry.common_conflict_point if geometry else None,
            estimated_time_to_conflict_sec=None,
            data_freshness="MISSING",
            missing_requirements=missing,
        )

    # Check data freshness & synchronization
    ages = [(current_time - t.detected_at).total_seconds() for t in trains]
    max_age = max(ages)
    freshness = "STALE" if max_age > stale_after_sec else "FRESH"
    if freshness == "STALE":
        missing.append(f"Fresh synchronized telemetry (max age {round(max_age, 1)}s > {stale_after_sec}s)")

    if geometry is None:
        return ConflictEvaluationResult(
            risk_assessment="INSUFFICIENT DATA",
            potential_conflict_info="Track geometry is not configured; cannot determine route conflict.",
            common_conflict_point=None,
            estimated_time_to_conflict_sec=None,
            data_freshness=freshness,
            missing_requirements=missing,
        )

    # If physical tracks do not share a route conflict, opposite directions are normal
    if not geometry.route_conflict_exists:
        return ConflictEvaluationResult(
            risk_assessment="NORMAL",
            potential_conflict_info=(
                f"Tracks {geometry.track_a_id} and {geometry.track_b_id} have no physical route conflict."
            ),
            common_conflict_point=None,
            estimated_time_to_conflict_sec=None,
            data_freshness=freshness,
            missing_requirements=[],
        )

    cam_a = [t for t in trains if t.camera_source == "CAMERA_A"]
    cam_b = [t for t in trains if t.camera_source == "CAMERA_B"]
    if not cam_a or not cam_b:
        missing.append("Simultaneous detections from both Camera A and Camera B")
        return ConflictEvaluationResult(
            risk_assessment="INSUFFICIENT DATA",
            potential_conflict_info="Only one camera view has an active train; awaiting opposite view.",
            common_conflict_point=geometry.common_conflict_point,
            estimated_time_to_conflict_sec=None,
            data_freshness=freshness,
            missing_requirements=missing,
        )

    t_a = cam_a[0]
    t_b = cam_b[0]

    if not (t_a.is_calibrated and t_b.is_calibrated):
        missing.append("Camera homography/speed calibration on both cameras")
    if t_a.estimated_speed_kmh is None or t_b.estimated_speed_kmh is None:
        missing.append("Calibrated speed estimates for both trains")
    if geometry.corridor_distance_km is None or geometry.corridor_distance_km <= 0:
        missing.append("Corridor separation distance between signals")

    if missing:
        return ConflictEvaluationResult(
            risk_assessment="INSUFFICIENT DATA",
            potential_conflict_info="Missing required calibration, speed, or freshness for conflict calculation.",
            common_conflict_point=geometry.common_conflict_point,
            estimated_time_to_conflict_sec=None,
            data_freshness=freshness,
            missing_requirements=missing,
        )

    # Both trains are on conflicting routes with calibrated speeds
    closing_speed_kmh = (t_a.estimated_speed_kmh or 0.0) + (t_b.estimated_speed_kmh or 0.0)
    if closing_speed_kmh <= 0 or (
        t_a.estimated_direction == "RECEDING" and t_b.estimated_direction == "RECEDING"
    ):
        return ConflictEvaluationResult(
            risk_assessment="NORMAL",
            potential_conflict_info="Trains are not converging toward the common conflict point.",
            common_conflict_point=geometry.common_conflict_point,
            estimated_time_to_conflict_sec=None,
            data_freshness=freshness,
            missing_requirements=[],
        )

    ttc_sec = round((geometry.corridor_distance_km / closing_speed_kmh) * 3600.0, 1)
    if ttc_sec <= 60.0:
        risk = "HIGH PROTOTYPE RISK"
        info = f"Converging trains on conflicting route; estimated time-to-conflict {ttc_sec}s."
    elif ttc_sec <= 180.0:
        risk = "POTENTIAL CONFLICT"
        info = f"Approaching trains share conflict point {geometry.common_conflict_point or 'UNKNOWN'} ({ttc_sec}s)."
    else:
        risk = "NORMAL"
        info = f"Tracks monitored; estimated time-to-conflict {ttc_sec}s within normal margin."

    return ConflictEvaluationResult(
        risk_assessment=risk,
        potential_conflict_info=info,
        common_conflict_point=geometry.common_conflict_point,
        estimated_time_to_conflict_sec=ttc_sec,
        data_freshness=freshness,
        missing_requirements=[],
    )
