from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple
import numpy as np
from ultralytics import YOLO

# Mapping COCO / custom class names to Railway Monitor categories
DEFAULT_CLASS_MAP: Dict[str, str] = {
    "person": "person",
    "dog": "dog",
    "cat": "cat",
    "cow": "cow",
    "horse": "animal",
    "sheep": "animal",
    "bear": "animal",
    "train": "train",
    "suitcase": "obstacle",
    "backpack": "obstacle",
    "handbag": "obstacle",
    "bicycle": "obstacle",
    "motorcycle": "obstacle",
    "car": "obstacle",
    "truck": "obstacle",
    # Custom-trained railway obstacle classes (when using custom weights):
    "stone": "obstacle",
    "rock": "obstacle",
    "debris": "obstacle",
    "tree_branch": "obstacle",
}


@dataclass
class RawDetection:
    class_name: str
    category: str
    confidence: float
    bbox_xyxy: Tuple[float, float, float, float]  # normalized [0..1]


class YoloObjectDetector:
    """Wrapper around Ultralytics YOLO for railway track monitoring.

    Note: Generic pretrained COCO weights do not reliably detect small railway-specific
    obstacles (such as ballast stones or small debris). Use custom-trained weights in
    `ai-engine/training/` for domain-specific obstacle classes.
    """

    def __init__(
        self,
        weights_path: str = "yolov8n.pt",
        confidence_threshold: float = 0.45,
        class_map: Optional[Dict[str, str]] = None,
    ) -> None:
        self.model = YOLO(weights_path)
        self.confidence_threshold = confidence_threshold
        self.class_map = class_map or DEFAULT_CLASS_MAP

    def detect(self, frame_bgr: np.ndarray) -> List[RawDetection]:
        h, w = frame_bgr.shape[:2]
        if h == 0 or w == 0:
            return []

        results = self.model.predict(
            source=frame_bgr,
            conf=self.confidence_threshold,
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
                if raw_name not in self.class_map:
                    continue

                conf = float(box.conf[0].item())
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                detections.append(
                    RawDetection(
                        class_name=raw_name,
                        category=self.class_map[raw_name],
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
