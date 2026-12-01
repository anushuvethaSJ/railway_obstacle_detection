import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple
from detector import RawDetection


@dataclass
class TrainTrackState:
    train_tracking_id: str
    camera_source: str  # CAMERA_A | CAMERA_B
    signal_id: str
    assigned_track: str
    bbox_xyxy: Tuple[float, float, float, float]
    estimated_direction: str  # APPROACHING | RECEDING | STATIONARY | UNKNOWN
    estimated_speed_kmh: Optional[float]  # None unless calibrated
    is_calibrated: bool
    detection_confidence: float
    detected_at_ts: float
    missed_frames: int = 0
    history: List[Tuple[float, float, float, float]] = field(default_factory=list)  # (cx, cy, area, ts)


class TrainTracker:
    """Tracks detected trains across consecutive frames.

    Never invents real-world speed from pixel movement alone; speed is computed
    only when `is_calibrated=True` and `meters_per_unit` is configured.
    """

    def __init__(
        self,
        camera_source: str,
        signal_id: str,
        assigned_track: str = "UNMAPPED",
        is_calibrated: bool = False,
        meters_per_unit: Optional[float] = None,
        max_missed_frames: int = 10,
    ) -> None:
        self.camera_source = camera_source
        self.signal_id = signal_id
        self.assigned_track = assigned_track
        self.is_calibrated = is_calibrated
        self.meters_per_unit = meters_per_unit
        self.max_missed_frames = max_missed_frames
        self.trains: Dict[str, TrainTrackState] = {}
        self._next_id = 1

    def update(
        self,
        train_detections: List[RawDetection],
        now_ts: Optional[float] = None,
    ) -> List[TrainTrackState]:
        ts = now_ts if now_ts is not None else time.time()
        matched = set()

        for det in train_detections:
            if det.category != "train":
                continue

            x1, y1, x2, y2 = det.bbox_xyxy
            cx = (x1 + x2) / 2.0
            cy = (y1 + y2) / 2.0
            area = max(1e-6, (x2 - x1) * (y2 - y1))

            # Match nearest existing train track
            best_id = None
            best_dist = 0.25
            for tid, trk in self.trains.items():
                if tid in matched or not trk.history:
                    continue
                px, py, _, _ = trk.history[-1]
                dist = ((cx - px) ** 2 + (cy - py) ** 2) ** 0.5
                if dist < best_dist:
                    best_dist = dist
                    best_id = tid

            if best_id is not None:
                matched.add(best_id)
                trk = self.trains[best_id]
                trk.bbox_xyxy = det.bbox_xyxy
                trk.detection_confidence = det.confidence
                trk.detected_at_ts = ts
                trk.missed_frames = 0
                trk.history.append((cx, cy, area, ts))
                if len(trk.history) > 30:
                    trk.history.pop(0)

                if len(trk.history) >= 3:
                    ox, oy, oarea, ots = trk.history[0]
                    dt = max(0.1, ts - ots)
                    area_delta = area - oarea
                    if abs(area_delta) < 0.005 and ((cx - ox) ** 2 + (cy - oy) ** 2) ** 0.5 < 0.015:
                        trk.estimated_direction = "STATIONARY"
                    elif area_delta > 0:
                        trk.estimated_direction = "APPROACHING"
                    else:
                        trk.estimated_direction = "RECEDING"

                    if self.is_calibrated and self.meters_per_unit is not None:
                        disp_norm = ((cx - ox) ** 2 + (cy - oy) ** 2) ** 0.5
                        meters = disp_norm * self.meters_per_unit
                        trk.estimated_speed_kmh = round((meters / dt) * 3.6, 1)
                    else:
                        trk.estimated_speed_kmh = None
            else:
                new_id = f"TRN-{self.camera_source[-1]}-{self._next_id:03d}"
                self._next_id += 1
                self.trains[new_id] = TrainTrackState(
                    train_tracking_id=new_id,
                    camera_source=self.camera_source,
                    signal_id=self.signal_id,
                    assigned_track=self.assigned_track,
                    bbox_xyxy=det.bbox_xyxy,
                    estimated_direction="UNKNOWN",
                    estimated_speed_kmh=None,
                    is_calibrated=self.is_calibrated,
                    detection_confidence=det.confidence,
                    detected_at_ts=ts,
                    history=[(cx, cy, area, ts)],
                )
                matched.add(new_id)

        expired = []
        for tid, trk in self.trains.items():
            if tid not in matched:
                trk.missed_frames += 1
                if trk.missed_frames > self.max_missed_frames:
                    expired.append(tid)
        for tid in expired:
            del self.trains[tid]

        return list(self.trains.values())
