from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple
import numpy as np
from ultralytics import YOLO

ANIMAL_CLASSES = {
    "bird",
    "cat",
    "dog",
    "horse",
    "sheep",
    "cow",
    "elephant",
    "bear",
    "zebra",
    "giraffe",
}

VEHICLE_CLASSES = {
    "bicycle",
    "car",
    "motorcycle",
    "airplane",
    "bus",
    "truck",
    "boat",
}


def categorize_class_name(raw_name: str) -> str:
    name = raw_name.strip().lower()
    if name == "person":
        return "person"
    if name == "train":
        return "train"
    if name in ANIMAL_CLASSES:
        return "animal"
    if name in VEHICLE_CLASSES:
        return "vehicle"
    return "obstacle"


@dataclass
class RawDetection:
    class_name: str
    category: str
    confidence: float
    bbox_xyxy: Tuple[float, float, float, float]  # normalized [0..1]


class YoloObjectDetector:
    """Wrapper around Ultralytics YOLO for railway track monitoring.

    Supports all classes present in the loaded YOLO model (`self.model.names`).
    Note: Generic pretrained COCO weights (yolov8n.pt) do not include `stone` or
    `rock` classes; unknown objects inside the Track ROI are handled by `RoiAnomalyDetector`.
    """

    def __init__(
        self,
        weights_path: str = "yolov8n.pt",
        confidence_threshold: float = 0.30,
        iou_threshold: float = 0.45,
        class_map: Optional[Dict[str, str]] = None,
    ) -> None:
        self.model = YOLO(weights_path)
        self.confidence_threshold = confidence_threshold
        self.iou_threshold = iou_threshold
        self.class_map = class_map or {}

    def detect(self, frame_bgr: np.ndarray) -> List[RawDetection]:
        h, w = frame_bgr.shape[:2]
        if h == 0 or w == 0:
            return []

        results = self.model.predict(
            source=frame_bgr,
            conf=self.confidence_threshold,
            iou=self.iou_threshold,
            imgsz=640,
            verbose=False,
        )

        detections: List[RawDetection] = []
        for res in results:
            names = res.names
            if res.boxes is None:
                continue
            for box in res.boxes:
                cls_idx = int(box.cls[0].item())
                raw_name = str(names.get(cls_idx, "")).lower()
                if not raw_name:
                    continue

                category = self.class_map.get(raw_name) or categorize_class_name(raw_name)
                conf = float(box.conf[0].item())
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                detections.append(
                    RawDetection(
                        class_name=raw_name,
                        category=category,
                        confidence=round(conf, 3),
                        bbox_xyxy=(
                            round(max(0.0, min(1.0, x1 / w)), 4),
                            round(max(0.0, min(1.0, y1 / h)), 4),
                            round(max(0.0, min(1.0, x2 / w)), 4),
                            round(max(0.0, min(1.0, y2 / h)), 4),
                        ),
                    )
                )
        return detections
