from typing import List, Optional, Tuple
import cv2
import numpy as np

NormalizedPoint = Tuple[float, float]


class TrackRoiProcessor:
    """Polygon-based Region of Interest (ROI) filter for a single camera viewpoint."""

    def __init__(self, polygon_points: Optional[List[NormalizedPoint]] = None) -> None:
        # Normalized [x, y] points in 0..1 range
        self.polygon_points: List[NormalizedPoint] = polygon_points or []

    def set_polygon(self, points: List[NormalizedPoint]) -> None:
        self.polygon_points = points

    def is_configured(self) -> bool:
        return len(self.polygon_points) >= 3

    def is_bbox_in_roi(self, bbox_xyxy: Tuple[float, float, float, float]) -> bool:
        if not self.is_configured():
            return False

        x1, y1, x2, y2 = bbox_xyxy
        # Check bottom-center (ground contact point) and center of bounding box
        bottom_center = ((x1 + x2) / 2.0, y2)
        center = ((x1 + x2) / 2.0, (y1 + y2) / 2.0)

        poly = np.array(self.polygon_points, dtype=np.float32)
        in_bottom = cv2.pointPolygonTest(poly, bottom_center, False) >= 0
        in_center = cv2.pointPolygonTest(poly, center, False) >= 0
        return bool(in_bottom or in_center)

    def draw_overlay(self, frame_bgr: np.ndarray) -> np.ndarray:
        if not self.is_configured():
            return frame_bgr
        h, w = frame_bgr.shape[:2]
        pts = np.array(
            [[int(px * w), int(py * h)] for px, py in self.polygon_points],
            dtype=np.int32,
        )
        overlay = frame_bgr.copy()
        cv2.polylines(overlay, [pts], isClosed=True, color=(56, 189, 248), thickness=2)
        return overlay
