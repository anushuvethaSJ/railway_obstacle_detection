import asyncio
import logging
from datetime import datetime, timezone
from typing import Callable, Dict, Optional
from aiortc import RTCPeerConnection, RTCSessionDescription, RTCConfiguration, RTCIceServer
from aiortc.contrib.media import MediaRelay
from configuration.settings import get_settings
from database.client import get_supabase
from websocket.hub import telemetry_hub

logger = logging.getLogger("railway.streaming")

FrameCallback = Callable[[str, str, object], None]


class WebRtcStreamManager:
    """Manages simultaneous WebRTC publisher peer connections (Camera A & B) and viewer relays."""

    def __init__(self) -> None:
        self.publishers: Dict[str, RTCPeerConnection] = {}
        self.viewers: Dict[str, Dict[str, RTCPeerConnection]] = {}
        self.tracks: Dict[str, object] = {}
        self.relay = MediaRelay()
        self.frame_callback: Optional[FrameCallback] = None

    def set_frame_callback(self, cb: FrameCallback) -> None:
        self.frame_callback = cb

    def get_rtc_configuration(self) -> RTCConfiguration:
        settings = get_settings()
        ice_servers = [RTCIceServer(urls=[settings.stun_server_url])]
        if settings.turn_server_url:
            ice_servers.append(
                RTCIceServer(
                    urls=[settings.turn_server_url],
                    username=settings.turn_username or None,
                    credential=settings.turn_credential or None,
                )
            )
        return RTCConfiguration(iceServers=ice_servers)

    async def handle_publisher_offer(
        self,
        session_id: str,
        signal_id: str,
        sdp: str,
        sdp_type: str,
    ) -> dict:
        await self.close_publisher(session_id)

        pc = RTCPeerConnection(configuration=self.get_rtc_configuration())
        self.publishers[session_id] = pc

        @pc.on("track")
        def on_track(track):
            if track.kind == "video":
                self.tracks[session_id] = track
                asyncio.create_task(self._consume_video_frames(session_id, signal_id, track))

        @pc.on("connectionstatechange")
        async def on_state_change():
            state = pc.connectionState
            sb = get_supabase()
            now_iso = datetime.now(timezone.utc).isoformat()
            if state == "connected":
                sb.table("camera_sessions").update(
                    {"stream_status": "STREAMING", "last_frame_at": now_iso}
                ).eq("id", session_id).execute()
                await telemetry_hub.broadcast(
                    "CAMERA_SESSION_UPDATED",
                    {"sessionId": session_id, "streamStatus": "STREAMING"},
                )
            elif state in ("failed", "closed", "disconnected"):
                sb.table("camera_sessions").update({"stream_status": "DISCONNECTED"}).eq(
                    "id", session_id
                ).execute()
                await telemetry_hub.broadcast(
                    "CAMERA_SESSION_UPDATED",
                    {"sessionId": session_id, "streamStatus": "DISCONNECTED"},
                )
                if state in ("failed", "closed"):
                    await self.close_publisher(session_id)

        offer = RTCSessionDescription(sdp=sdp, type=sdp_type)
        await pc.setRemoteDescription(offer)
        answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        return {"sdp": pc.localDescription.sdp, "type": pc.localDescription.type}

    async def _consume_video_frames(self, session_id: str, signal_id: str, track) -> None:
        sb = get_supabase()
        frame_counter = 0
        try:
            while True:
                frame = await track.recv()
                frame_counter += 1
                if frame_counter % 30 == 0:
                    sb.table("camera_sessions").update(
                        {"last_frame_at": datetime.now(timezone.utc).isoformat()}
                    ).eq("id", session_id).execute()

                if self.frame_callback is not None:
                    try:
                        img = frame.to_ndarray(format="bgr24")
                        self.frame_callback(session_id, signal_id, img)
                    except Exception as exc:
                        logger.debug("Frame callback error for %s: %s", session_id, exc)
        except Exception:
            # Track ended or publisher disconnected
            pass

    async def handle_viewer_offer(
        self,
        session_id: str,
        viewer_id: str,
        sdp: str,
        sdp_type: str,
    ) -> Optional[dict]:
        source_track = self.tracks.get(session_id)
        if source_track is None:
            return None

        pc = RTCPeerConnection(configuration=self.get_rtc_configuration())
        self.viewers.setdefault(session_id, {})[viewer_id] = pc
        pc.addTrack(self.relay.subscribe(source_track))

        @pc.on("connectionstatechange")
        async def on_viewer_state():
            if pc.connectionState in ("failed", "closed", "disconnected"):
                await self.close_viewer(session_id, viewer_id)

        await pc.setRemoteDescription(RTCSessionDescription(sdp=sdp, type=sdp_type))
        answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        return {"sdp": pc.localDescription.sdp, "type": pc.localDescription.type}

    async def close_publisher(self, session_id: str) -> None:
        self.tracks.pop(session_id, None)
        pc = self.publishers.pop(session_id, None)
        if pc is not None:
            await pc.close()

    async def close_viewer(self, session_id: str, viewer_id: str) -> None:
        session_viewers = self.viewers.get(session_id, {})
        pc = session_viewers.pop(viewer_id, None)
        if pc is not None:
            await pc.close()


stream_manager = WebRtcStreamManager()
