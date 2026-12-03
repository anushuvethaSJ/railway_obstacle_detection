from typing import Dict, List, Tuple
import cv2
import numpy as np
from detector import RawDetection


class RoiAnomalyDetector:
    """Detects unknown/untrained stationary obstacles (e.g. stones, blocks, debris) inside the Track ROI.

    Uses MOG2 background subtraction strictly masked to the configured Track ROI polygon,
    excluding regions already covered by YOLO detections.
    """

    def __init__(self, min_area_ratio: float = 0.004, max_area_ratio: float = 0.65, warmup_frames: int = 5) -> None:
        self.min_area_ratio = min_area_ratio
        self.max_area_ratio = max_area_ratio
        self.warmup_frames = warmup_frames
        self._subtractors: Dict[str, cv2.BackgroundSubtractorMOG2] = {}
        self._frame_counts: Dict[str, int] = {}

    def reset(self, session_id: str) -> None:
        self._subtractors.pop(session_id, None)
        self._frame_counts.pop(session_id, None)

    def detect_anomalies(
        self,
        session_id: str,
        frame_bgr: np.ndarray,
        roi_points: List[Tuple[float, float]],
        yolo_detections: List[RawDetection],
    ) -> List[RawDetection]:
        if len(roi_points) < 3 or frame_bgr.size == 0:
            return []

        h, w = frame_bgr.shape[:2]
        if session_id not in self._subtractors:
            self._subtractors[session_id] = cv2.createBackgroundSubtractorMOG2(
                history=120,
                varThreshold=42,
                detectShadows=False,
            )
            self._frame_counts[session_id] = 0

        self._frame_counts[session_id] += 1
        subtractor = self._subtractors[session_id]

        # Build ROI mask
        roi_mask = np.zeros((h, w), dtype=np.uint8)
        pts = np.array([[int(px * w), int(py * h)] for px, py in roi_points], dtype=np.int32)
        cv2.fillPoly(roi_mask, [pts], 255)
        roi_area = float(cv2.countNonZero(roi_mask))
        if roi_area <= 0:
            return []

        blurred = cv2.GaussianBlur(frame_bgr, (5, 5), 0)
        # Slow learning rate after warmup so stationary obstacles remain visible in foreground
        lr = 0.25 if self._frame_counts[session_id] <= self.warmup_frames else 0.001
        fg_mask = subtractor.apply(blurred, learningRate=lr)

        if self._frame_counts[session_id] <= self.warmup_frames:
            return []

        fg_mask = cv2.bitwise_and(fg_mask, roi_mask)
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_OPEN, kernel)
        fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_CLOSE, kernel)

        # Mask out regions already detected by YOLO so we don't duplicate human/animal/vehicle boxes
        for det in yolo_detections:
            x1, y1, x2, y2 = det.bbox_xyxy
            cv2.rectangle(
                fg_mask,
                (max(0, int(x1 * w)), max(0, int(y1 * h))),
                (min(w, int(x2 * w)), min(h, int(y2 * h))),
                0,
                -1,
            )

        contours, _ = cv2.findContours(fg_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        anomalies: List[RawDetection] = []
        for cnt in contours:
            area = cv2.contourArea(cnt)
            ratio = area / roi_area
            if ratio < self.min_area_ratio or ratio > self.max_area_ratio:
                continue
            bx, by, bw, bh = cv2.boundingRect(cnt)
            conf = round(min(0.85, 0.50 + ratio * 3.0), 3)
            anomalies.append(
                RawDetection(
                    class_name="unknown_obstacle",
                    category="unknown_obstacle",
                    confidence=conf,
                    bbox_xyxy=(
                        round(max(0.0, min(1.0, bx / w)), 4),
                        round(max(0.0, min(1.0, by / h)), 4),
                        round(max(0.0, min(1.0, (bx + bw) / w)), 4),
                        round(max(0.0, min(1.0, (by + bh) / h)), 4),
                    ),
                )
            )
        return anomalies
