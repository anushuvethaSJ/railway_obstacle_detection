# Custom Railway Obstacle Model Training Guide

Generic pretrained COCO YOLO models (`yolov8n.pt`) detect `person`, `dog`, `cat`, `cow`, `train`, and common vehicles, **but do not reliably detect railway-specific obstacles** such as ballast stones, fallen branches, or track debris.

## 1. Dataset Structure
```text
ai-engine/training/dataset/
├── images/
│   ├── train/
│   ├── val/
│   └── test/
└── labels/
    ├── train/
    ├── val/
    └── test/
```

## 2. Annotation Format (YOLO)
Each `.txt` label file matches an image filename and contains one line per object:
```text
<class_id> <x_center> <y_center> <width> <height>
```
All coordinates are normalized between `0.0` and `1.0` matching `dataset_config.yaml`.

## 3. Training Command
```bash
cd ai-engine
pip install -r requirements.txt
yolo detect train data=training/dataset_config.yaml model=yolov8n.pt epochs=50 imgsz=640 batch=16
```

## 4. Evaluation & Deployment
```bash
yolo detect val model=runs/detect/train/weights/best.pt data=training/dataset_config.yaml
```
Copy `runs/detect/train/weights/best.pt` to `ai-engine/weights/railway_best.pt` and pass `weights_path="weights/railway_best.pt"` to `RailwayAiPipeline`.
