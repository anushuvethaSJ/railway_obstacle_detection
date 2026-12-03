import asyncio
import logging
import os
import sys
import uuid
from datetime import datetime, timezone
from typing import Dict
from database.client import get_supabase
from websocket.hub import telemetry_hub

logger = logging.getLogger("railway.ai_bridge")

# Allow importing sibling ai-engine/ package
AI_ENGINE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "ai-engine"))
if AI_ENGINE_DIR not in sys.path:
    sys.path.append(AI_ENGINE_DIR)


class AiStreamBridge:
    """Bridges WebRTC video frames from `stream_manager` into `ai-engine`."""

    def __init__(self) -> None:
        self.pipeline = None
        self.enabled = False
        self.init_error: str | None = None
        self.weights_path: str = os.path.join(AI_ENGINE_DIR, "yolov8n.pt")
        self._last_persist: Dict[str, float] = {}

    def initialize(self) -> None:
        try:
            from pipeline import RailwayAiPipeline  # type: ignore

            weights = self.weights_path if os.path.exists(self.weights_path) else "yolov8n.pt"
            self.pipeline = RailwayAiPipeline(weights_path=weights, target_fps=4.0)
            self.enabled = True
            self.init_error = None
            logger.info("AI Stream Bridge initialized with RailwayAiPipeline (%s).", weights)
        except Exception as exc:
            self.enabled = False
            self.init_error = str(exc)
            logger.warning("AI Engine not loaded in backend process (%s). Use external AI worker or install ai-engine/requirements.txt.", exc)

    def detect_frame_bgr(
        self,
        session_id: str,
        signal_id: str,
        frame_bgr,
        roi_points=None,
    ):
        if not self.enabled or self.pipeline is None:
            raise RuntimeError(self.init_error or "AI detection pipeline is not initialized")
        if roi_points is not None:
            self.pipeline.configure_session(
                session_id=session_id,
                signal_id=signal_id,
                roi_points=roi_points,
            )
        tracks = self.pipeline.process_frame(
            session_id=session_id,
            signal_id=signal_id,
            frame_bgr=frame_bgr,
            force=True,
        )
        return tracks or []

    def on_video_frame(self, session_id: str, signal_id: str, frame_bgr) -> None:
        if not self.enabled or self.pipeline is None:
            return
        tracks = self.pipeline.process_frame(session_id=session_id, signal_id=signal_id, frame_bgr=frame_bgr)
        if tracks is None:
            return
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(self._publish_tracks(session_id, signal_id, tracks))
        except RuntimeError:
            pass

    async def _publish_tracks(self, session_id: str, signal_id: str, tracks) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        payload_list = [
            {
                "trackingId": t.tracking_id,
                "className": t.class_name,
                "confidence": t.confidence,
                "classification": t.classification,
                "stationaryDurationSec": t.stationary_duration_sec,
                "inTrackRoi": t.in_track_roi,
                "bbox": list(t.bbox_xyxy),
                "detectedAt": now_iso,
            }
            for t in tracks
        ]

        await telemetry_hub.broadcast(
            "TRACK_DETECTION",
            {
                "sessionId": session_id,
                "signalId": signal_id,
                "detections": payload_list,
            },
        )

        # Persist critical in-ROI stationary/human/animal alerts cleanly
        try:
            sb = get_supabase()
            for t in tracks:
                if not t.in_track_roi:
                    continue
                if t.category == "person":
                    cat, sev = "HUMAN_DETECTION", "high"
                elif t.category in ("dog", "cat", "cow", "animal"):
                    cat, sev = "ANIMAL_DETECTION", "high"
                elif t.classification == "STATIONARY" and t.category != "train":
                    cat, sev = "STATIONARY_OBSTACLE", "critical"
                else:
                    continue

                alert_row = {
                    "alert_id": f"ALT-{uuid.uuid4().hex[:8].upper()}",
                    "category": cat,
                    "source_device": f"AI-{signal_id}",
                    "signal_id": signal_id,
                    "severity": sev,
                    "description": f"{t.class_name} ({t.classification}) in track ROI ({round(t.confidence * 100)}%).",
                    "timestamp": now_iso,
                }
                ins = sb.table("alerts").insert(alert_row).execute()
                if ins.data:
                    await telemetry_hub.broadcast("ALERT_CREATED", ins.data[0])
        except Exception as exc:
            logger.debug("Skipping DB persist in bridge: %s", exc)


ai_bridge = AiStreamBridge()
