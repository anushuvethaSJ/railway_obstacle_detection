import time
from typing import Dict, List, Optional, Tuple
import numpy as np
from anomaly import RoiAnomalyDetector
from detector import YoloObjectDetector
from roi import NormalizedPoint, TrackRoiProcessor
from stationary_tracker import StationaryObstacleTracker, TrackedObjectState


class SessionAiContext:
    def __init__(
        self,
        session_id: str,
        signal_id: str,
        roi_points: Optional[List[NormalizedPoint]] = None,
        stationary_threshold_sec: float = 5.0,
    ) -> None:
        self.session_id = session_id
        self.signal_id = signal_id
        self.roi = TrackRoiProcessor(roi_points)
        self.tracker = StationaryObstacleTracker(
            stationary_duration_threshold_sec=stationary_threshold_sec
        )
        self.last_inference_ts = 0.0


class RailwayAiPipeline:
    """Manages independent AI obstacle detection pipelines for Camera A and Camera B."""

    def __init__(
        self,
        weights_path: str = "yolov8n.pt",
        confidence_threshold: float = 0.30,
        target_fps: float = 5.0,
    ) -> None:
        self.detector = YoloObjectDetector(
            weights_path=weights_path,
            confidence_threshold=confidence_threshold,
        )
        self.min_interval_sec = 1.0 / max(target_fps, 0.5)
        self.sessions: Dict[str, SessionAiContext] = {}
        self.anomaly_detector = RoiAnomalyDetector()

    def configure_session(
        self,
        session_id: str,
        signal_id: str,
        roi_points: Optional[List[NormalizedPoint]] = None,
        stationary_threshold_sec: float = 5.0,
    ) -> None:
        if session_id not in self.sessions:
            self.sessions[session_id] = SessionAiContext(
                session_id=session_id,
                signal_id=signal_id,
                roi_points=roi_points,
                stationary_threshold_sec=stationary_threshold_sec,
            )
        elif roi_points is not None:
            self.sessions[session_id].roi.set_polygon(roi_points)

    def remove_session(self, session_id: str) -> None:
        self.sessions.pop(session_id, None)

    def process_frame(
        self,
        session_id: str,
        signal_id: str,
        frame_bgr: np.ndarray,
        force: bool = False,
    ) -> Optional[List[TrackedObjectState]]:
        ctx = self.sessions.get(session_id)
        if ctx is None:
            ctx = SessionAiContext(session_id=session_id, signal_id=signal_id)
            self.sessions[session_id] = ctx

        now = time.time()
        if not force and (now - ctx.last_inference_ts) < self.min_interval_sec:
            return None
        ctx.last_inference_ts = now

        raw_dets = self.detector.detect(frame_bgr)
        roi_configured = ctx.roi.is_configured()

        filtered_dets = []
        roi_flags = []
        for det in raw_dets:
            in_roi = ctx.roi.is_bbox_in_roi(det.bbox_xyxy) if roi_configured else True
            if roi_configured and not in_roi:
                # Ignore irrelevant objects outside configured railway track ROI
                continue
            filtered_dets.append(det)
            roi_flags.append(in_roi)

        if roi_configured:
            anomalies = self.anomaly_detector.detect_anomalies(
                session_id=session_id,
                frame_bgr=frame_bgr,
                roi_points=ctx.roi.polygon_points,
                yolo_detections=filtered_dets,
            )
            for anom in anomalies:
                filtered_dets.append(anom)
                roi_flags.append(True)

        return ctx.tracker.update(filtered_dets, roi_flags, now_ts=now)
