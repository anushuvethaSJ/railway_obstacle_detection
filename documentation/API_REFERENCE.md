# Railway Monitor — API & WebSocket Reference

## Health & WebSocket
- `GET /health` — Backend liveness & timestamp
- `WS /ws/telemetry` — Real-time event broadcast (`SIGNAL_UPDATED`, `DEVICE_HEARTBEAT`, `CAMERA_SESSION_UPDATED`, `TRACK_DETECTION`, `TRAIN_TRACKING`, `COLLISION_ANALYSIS`, `GATE_TELEMETRY`, `ALERT_CREATED`, `ALERT_ACKNOWLEDGED`)

## Signals (`/api/signals`)
- `GET /api/signals` — List all registered signals
- `GET /api/signals/history` — Assignment & registration audit log
- `POST /api/signals` — Create predefined signal *(Admin JWT)*
- `POST /api/signals/manual` — Manual signal registration *(Authorized User JWT + global setting)*
- `PATCH /api/signals/{signal_id}` — Update/enable/disable signal *(Admin JWT)*
- `DELETE /api/signals/{signal_id}` — Delete unassigned signal *(Admin JWT)*
- `POST /api/signals/{signal_id}/assign` — Assign authenticated phone *(Device Token)*
- `POST /api/signals/{signal_id}/release` — Release assigned phone *(Device Token)*

## Devices (`/api/devices`)
- `GET /api/devices` — List registered phones & ESP32 modules with stale detection
- `POST /api/devices/register` — Register device and receive `device_token`
- `POST /api/devices/heartbeat` — Update device heartbeat *(Device Token)*
- `POST /api/devices/{device_id}/revoke` — Revoke device access *(Admin JWT)*

## Camera Sessions & WebRTC
- `GET /api/camera-sessions/active` — Active `CAMERA_A` & `CAMERA_B` sessions
- `POST /api/camera-sessions/start` — Start monitoring session *(Device Token)*
- `POST /api/camera-sessions/{session_id}/stop` — Stop monitoring session *(Device Token)*
- `GET /api/webrtc/ice-servers` — Configured STUN/TURN ICE servers
- `WS /ws/webrtc/{role}/{session_id}` — WebRTC SDP signaling (`role` = `publisher` | `viewer`)

## AI Detection, Train Tracking & Collision Analysis
- `GET /api/ai/roi/{signal_id}` — Get saved polygon ROI
- `PUT /api/ai/roi/{signal_id}` — Save polygon ROI *(Admin JWT)*
- `GET /api/ai/detections/{signal_id}` — Recent detections
- `POST /api/ai/detections/ingest` — Ingest AI detections & trigger alerts
- `GET /api/trains/recent` — Recent tracked trains
- `POST /api/trains/ingest` — Ingest train tracking & re-evaluate conflict
- `GET /api/collision/analysis` — Latest experimental conflict analysis
- `PUT /api/collision/track-geometry` — Configure track geometry & conflict point *(Admin JWT)*

## Gate Monitoring & Alerts
- `GET /api/gate/latest` — Latest ESP32 gate telemetry
- `GET /api/gate/history` — Historical `sensor_readings`
- `POST /api/gate/telemetry` — Wireless ESP32 sensor ingestion *(ESP32 Device Token)*
- `GET /api/alerts` — List alerts
- `POST /api/alerts/{alert_id}/acknowledge` — Acknowledge alert *(User JWT)*
