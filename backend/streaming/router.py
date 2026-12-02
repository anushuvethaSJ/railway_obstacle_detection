import uuid
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from configuration.settings import get_settings
from database.client import get_supabase
from streaming.manager import stream_manager

router = APIRouter(tags=["streaming"])


@router.get("/api/webrtc/ice-servers")
def get_ice_servers():
    settings = get_settings()
    servers = [{"urls": [settings.stun_server_url]}]
    if settings.turn_server_url:
        servers.append(
            {
                "urls": [settings.turn_server_url],
                "username": settings.turn_username,
                "credential": settings.turn_credential,
            }
        )
    return {"iceServers": servers}


@router.websocket("/ws/webrtc/{role}/{session_id}")
async def webrtc_signaling(websocket: WebSocket, role: str, session_id: str):
    await websocket.accept()
    viewer_id = str(uuid.uuid4())

    try:
        sb = get_supabase()
        session_res = (
            sb.table("camera_sessions")
            .select("*")
            .eq("id", session_id)
            .is_("ended_at", "null")
            .limit(1)
            .execute()
        )
        session_row = session_res.data[0] if session_res.data else None
        if not session_row:
            await websocket.send_json({"type": "error", "detail": "Active camera session not found"})
            await websocket.close(code=4404)
            return

        signal_id = session_row["signal_id"]

        while True:
            msg = await websocket.receive_json()
            msg_type = msg.get("type")

            if msg_type == "offer":
                if role == "publisher":
                    answer = await stream_manager.handle_publisher_offer(
                        session_id=session_id,
                        signal_id=signal_id,
                        sdp=msg["sdp"],
                        sdp_type=msg.get("sdpType", "offer"),
                    )
                    await websocket.send_json({"type": "answer", **answer})
                elif role == "viewer":
                    answer = await stream_manager.handle_viewer_offer(
                        session_id=session_id,
                        viewer_id=viewer_id,
                        sdp=msg["sdp"],
                        sdp_type=msg.get("sdpType", "offer"),
                    )
                    if answer is None:
                        await websocket.send_json(
                            {"type": "error", "detail": "Publisher stream not yet available"}
                        )
                    else:
                        await websocket.send_json({"type": "answer", **answer})

    except WebSocketDisconnect:
        if role == "publisher":
            await stream_manager.close_publisher(session_id)
        elif role == "viewer":
            await stream_manager.close_viewer(session_id, viewer_id)
