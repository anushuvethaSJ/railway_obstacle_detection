import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple
from detector import RawDetection


@dataclass
class TrackedObjectState:
    tracking_id: str
    class_name: str
    category: str
    confidence: float
    bbox_xyxy: Tuple[float, float, float, float]
    in_track_roi: bool
    first_seen_ts: float
    last_seen_ts: float
    anchor_center: Tuple[float, float]
    stationary_since_ts: float
    stationary_duration_sec: float = 0.0
    classification: str = "UNKNOWN"  # STATIONARY | MOVING | UNKNOWN
    missed_frames: int = 0
    frame_count: int = 1
    history: List[Tuple[float, float, float]] = field(default_factory=list)


class StationaryObstacleTracker:
    """Multi-frame object tracker that classifies STATIONARY vs MOVING objects.

    Never classifies an object as stationary based on a single frame.
    Accounts for minor camera vibration/jitter and temporary occlusions.
    """

    def __init__(
        self,
        stationary_duration_threshold_sec: float = 5.0,
        jitter_tolerance_norm: float = 0.025,
        iou_match_threshold: float = 0.3,
        max_missed_frames: int = 8,
        min_frames_for_classification: int = 4,
    ) -> None:
        self.stationary_duration_threshold_sec = stationary_duration_threshold_sec
        self.jitter_tolerance_norm = jitter_tolerance_norm
        self.iou_match_threshold = iou_match_threshold
        self.max_missed_frames = max_missed_frames
        self.min_frames_for_classification = min_frames_for_classification
        self.tracks: Dict[str, TrackedObjectState] = {}
        self._next_id = 1

    @staticmethod
    def _center(bbox: Tuple[float, float, float, float]) -> Tuple[float, float]:
        return ((bbox[0] + bbox[2]) / 2.0, (bbox[1] + bbox[3]) / 2.0)

    @staticmethod
    def _iou(a: Tuple[float, float, float, float], b: Tuple[float, float, float, float]) -> float:
        x_left = max(a[0], b[0])
        y_top = max(a[1], b[1])
        x_right = min(a[2], b[2])
        y_bottom = min(a[3], b[3])
        if x_right <= x_left or y_bottom <= y_top:
            return 0.0
        inter = (x_right - x_left) * (y_bottom - y_top)
        area_a = max(1e-6, (a[2] - a[0]) * (a[3] - a[1]))
        area_b = max(1e-6, (b[2] - b[0]) * (b[3] - b[1]))
        return inter / (area_a + area_b - inter)

    def update(
        self,
        detections: List[RawDetection],
        roi_flags: List[bool],
        now_ts: Optional[float] = None,
    ) -> List[TrackedObjectState]:
        ts = now_ts if now_ts is not None else time.time()
        matched_track_ids = set()

        for det, in_roi in zip(detections, roi_flags):
            best_id = None
            best_iou = 0.0
            for tid, trk in self.tracks.items():
                if tid in matched_track_ids or trk.category != det.category:
                    continue
                score = self._iou(trk.bbox_xyxy, det.bbox_xyxy)
                if score >= self.iou_match_threshold and score > best_iou:
                    best_iou = score
                    best_id = tid

            cx, cy = self._center(det.bbox_xyxy)
            if best_id is not None:
                matched_track_ids.add(best_id)
                trk = self.tracks[best_id]
                trk.bbox_xyxy = det.bbox_xyxy
                trk.confidence = det.confidence
                trk.in_track_roi = in_roi
                trk.last_seen_ts = ts
                trk.missed_frames = 0
                trk.frame_count += 1
                trk.history.append((cx, cy, ts))
                if len(trk.history) > 60:
                    trk.history.pop(0)

                disp = ((cx - trk.anchor_center[0]) ** 2 + (cy - trk.anchor_center[1]) ** 2) ** 0.5
                if disp > self.jitter_tolerance_norm:
                    # Object moved beyond camera vibration tolerance
                    trk.anchor_center = (cx, cy)
                    trk.stationary_since_ts = ts
                    trk.stationary_duration_sec = 0.0
                    trk.classification = "MOVING"
                else:
                    trk.stationary_duration_sec = round(ts - trk.stationary_since_ts, 2)
                    if trk.frame_count >= self.min_frames_for_classification:
                        if trk.stationary_duration_sec >= self.stationary_duration_threshold_sec:
                            trk.classification = "STATIONARY"
                        else:
                            trk.classification = "UNKNOWN"
            else:
                new_id = f"OBJ-{self._next_id:04d}"
                self._next_id += 1
                self.tracks[new_id] = TrackedObjectState(
                    tracking_id=new_id,
                    class_name=det.class_name,
                    category=det.category,
                    confidence=det.confidence,
                    bbox_xyxy=det.bbox_xyxy,
                    in_track_roi=in_roi,
                    first_seen_ts=ts,
                    last_seen_ts=ts,
                    anchor_center=(cx, cy),
                    stationary_since_ts=ts,
                    classification="UNKNOWN",
                    history=[(cx, cy, ts)],
                )
                matched_track_ids.add(new_id)

        # Age unmatched tracks (handles temporary occlusion)
        expired = []
        for tid, trk in self.tracks.items():
            if tid not in matched_track_ids:
                trk.missed_frames += 1
                if trk.missed_frames > self.max_missed_frames:
                    expired.append(tid)
        for tid in expired:
            del self.tracks[tid]

        return list(self.tracks.values())
