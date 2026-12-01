from datetime import datetime, timezone
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from configuration.settings import get_settings
from signals.router import router as signals_router
from devices.router import router as devices_router
from camera_sessions.router import router as camera_sessions_router
from alerts.router import router as alerts_router
from gate_monitoring.router import router as gate_router
from collision_analysis.router import router as collision_router
from streaming.router import router as streaming_router
from streaming.manager import stream_manager
from ai_detection.router import router as ai_router
from ai_detection.bridge import ai_bridge
from train_tracking.router import router as train_tracking_router
from websocket.hub import telemetry_hub

settings = get_settings()

app = FastAPI(
    title="Railway Monitor Backend API",
    version="1.0.0",
    description="Centralized FastAPI backend for Railway Monitor prototype.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(signals_router)
app.include_router(devices_router)
app.include_router(camera_sessions_router)
app.include_router(alerts_router)
app.include_router(gate_router)
app.include_router(collision_router)
app.include_router(streaming_router)
app.include_router(ai_router)
app.include_router(train_tracking_router)


@app.on_event("startup")
def on_startup():
    ai_bridge.initialize()
    if ai_bridge.enabled:
        stream_manager.set_frame_callback(ai_bridge.on_video_frame)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "environment": settings.app_env,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.websocket("/ws/telemetry")
async def telemetry_websocket(websocket: WebSocket):
    await telemetry_hub.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        telemetry_hub.disconnect(websocket)
