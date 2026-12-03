
from collections import deque
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from authentication.dependencies import (
    AuthDevice,
    AuthUser,
    get_authenticated_device,
    require_operator,
)
from database.client import get_supabase
from websocket.hub import telemetry_hub


router = APIRouter(
    prefix="/api/gate",
    tags=["gate_monitoring"]
)

_serial_latest_by_gate: dict[str, dict] = {}
_serial_last_seen_by_gate: dict[str, datetime] = {}
_serial_latest_gate_id: Optional[str] = None
_serial_history_cache: deque = deque(maxlen=200)
_pending_gate_commands: dict[str, deque] = {}


class GateCommandRequest(BaseModel):
    gate_module_id: str = "ESP32-GATE-01"
    command: Literal["OPEN", "CLOSE"]


# ==========================================
# ESP32 TELEMETRY MODEL
# ==========================================

class GateTelemetryPayload(BaseModel):

    gate_module_id: str = "ESP32-GATE-01"

    gate_status: Literal[
        "OPEN",
        "CLOSED",
        "UNKNOWN"
    ] = "UNKNOWN"

    pir_motion: bool

    ultrasonic_cm: float = Field(
        ...,
        ge=0,
        le=500
    )

    servo_angle: int = Field(
        ...,
        ge=0,
        le=180
    )

    servo_scan_status: Literal[
        "IDLE",
        "SCANNING",
        "FAULT",
        "OFFLINE"
    ] = "IDLE"

    obstacle_detected: bool

    buzzer_active: bool

    red_led_active: bool

    green_led_active: bool

    recorded_at: str


class SerialGateTelemetryPayload(BaseModel):
    gate_module_id: str = Field(default="ESP32-GATE-01", min_length=2, max_length=64)
    gate_status: Literal["OPEN", "CLOSED", "UNKNOWN"] = "UNKNOWN"
    pir_motion: bool
    distance_cm: float = Field(..., ge=0, le=500)
    servo_angle: int = Field(..., ge=0, le=180)
    scan_status: Literal["IDLE", "SCANNING", "FAULT", "OFFLINE"] = "IDLE"
    obstacle_detected: bool
    buzzer_on: bool
    red_led_on: bool
    green_led_on: bool
    timestamp: str
    recorded_at: Optional[str] = None


# ==========================================
# LATEST GATE TELEMETRY
# ==========================================

@router.get("/latest")
def get_latest_gate_telemetry(gate_module_id: Optional[str] = None):
    target_gate = gate_module_id or _serial_latest_gate_id
    if target_gate and target_gate in _serial_latest_by_gate:
        last_seen = _serial_last_seen_by_gate.get(target_gate)
        is_recent = (
            last_seen is not None
            and (datetime.now(timezone.utc) - last_seen).total_seconds() <= 15.0
        )
        return {
            **_serial_latest_by_gate[target_gate],
            "esp32WifiStatus": "ONLINE" if is_recent else "OFFLINE",
        }

    try:
        sb = get_supabase()
        gate_query = sb.table("gate_devices").select("*")
        if gate_module_id:
            gate_query = gate_query.eq("gate_module_id", gate_module_id)
        gate_res = gate_query.order("updated_at", desc=True).limit(1).execute()
    except Exception:
        return {
            "gateModuleId": gate_module_id or "ESP32-GATE-01",
            "gateStatus": "UNKNOWN",
            "pirMotionDetected": None,
            "ultrasonicDistanceCm": None,
            "servoPositionDeg": None,
            "servoScanStatus": "OFFLINE",
            "obstacleDetected": None,
            "buzzerActive": None,
            "redLedActive": None,
            "greenLedActive": None,
            "esp32WifiStatus": "OFFLINE",
            "lastSensorUpdate": None,
        }

    if not gate_res.data:

        return {
            "gateModuleId": "ESP32-GATE-01",
            "gateStatus": "UNKNOWN",
            "pirMotionDetected": None,
            "ultrasonicDistanceCm": None,
            "servoPositionDeg": None,
            "servoScanStatus": "OFFLINE",
            "obstacleDetected": None,
            "buzzerActive": None,
            "redLedActive": None,
            "greenLedActive": None,
            "esp32WifiStatus": "OFFLINE",
            "lastSensorUpdate": None,
        }

    gate = gate_res.data[0]

    reading_res = (
        sb.table("sensor_readings")
        .select("*")
        .eq("gate_device_id", gate["id"])
        .order("recorded_at", desc=True)
        .limit(1)
        .execute()
    )

    r = (
        reading_res.data[0]
        if reading_res.data
        else None
    )

    return {
        "gateModuleId": gate["gate_module_id"],
        "gateStatus": gate["gate_status"],

        "pirMotionDetected":
            r["pir_motion"] if r else None,

        "ultrasonicDistanceCm":
            float(r["ultrasonic_cm"]) if r else None,

        "servoPositionDeg":
            r["servo_angle"] if r else None,

        "servoScanStatus":
            r["servo_scan_status"] if r else "OFFLINE",

        "obstacleDetected":
            r["obstacle_detected"] if r else None,

        "buzzerActive":
            r["buzzer_active"] if r else None,

        "redLedActive":
            r["red_led_active"] if r else None,

        "greenLedActive":
            r["green_led_active"] if r else None,

        "esp32WifiStatus": gate["wifi_status"],

        "lastSensorUpdate":
            r["recorded_at"] if r else None,
    }


# ==========================================
# GATE SENSOR HISTORY
# ==========================================

@router.get("/history")
def get_gate_history(limit: int = 100):

    if limit < 1 or limit > 1000:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 1000"
        )

    if _serial_history_cache:
        return list(_serial_history_cache)[:limit]

    try:
        sb = get_supabase()
        res = (
            sb.table("sensor_readings")
            .select("*")
            .order("recorded_at", desc=True)
            .limit(limit)
            .execute()
        )
        return res.data or []
    except Exception:
        return []


@router.post("/serial-telemetry")
async def ingest_serial_telemetry(
    payload: SerialGateTelemetryPayload,
    device: AuthDevice = Depends(get_authenticated_device),
):
    global _serial_latest_gate_id

    if device.device_type != "ESP32_GATE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only ESP32_GATE devices may post serial gate telemetry",
        )

    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    recorded_iso = payload.recorded_at or now_iso

    latest_state = {
        "gateModuleId": payload.gate_module_id,
        "gateStatus": payload.gate_status,
        "pirMotionDetected": payload.pir_motion,
        "ultrasonicDistanceCm": float(payload.distance_cm),
        "servoPositionDeg": payload.servo_angle,
        "servoScanStatus": payload.scan_status,
        "obstacleDetected": payload.obstacle_detected,
        "buzzerActive": payload.buzzer_on,
        "redLedActive": payload.red_led_on,
        "greenLedActive": payload.green_led_on,
        "esp32WifiStatus": "ONLINE",
        "lastSensorUpdate": recorded_iso,
        "esp32Timestamp": payload.timestamp,
        "transport": "USB_SERIAL_BRIDGE",
    }
    _serial_latest_by_gate[payload.gate_module_id] = latest_state
    _serial_last_seen_by_gate[payload.gate_module_id] = now_dt
    _serial_latest_gate_id = payload.gate_module_id
    _serial_history_cache.appendleft(
        {
            "id": f"SER-{int(now_dt.timestamp() * 1000)}",
            "pir_motion": payload.pir_motion,
            "ultrasonic_cm": float(payload.distance_cm),
            "servo_angle": payload.servo_angle,
            "servo_scan_status": payload.scan_status,
            "obstacle_detected": payload.obstacle_detected,
            "buzzer_active": payload.buzzer_on,
            "red_led_active": payload.red_led_on,
            "green_led_active": payload.green_led_on,
            "recorded_at": recorded_iso,
        }
    )

    # Best-effort persistence in Supabase when configured
    try:
        sb = get_supabase()
        gate_res = (
            sb.table("gate_devices")
            .select("*")
            .eq("gate_module_id", payload.gate_module_id)
            .limit(1)
            .execute()
        )
        existing_gate = gate_res.data[0] if gate_res.data else None
        if existing_gate:
            gate_id = existing_gate["id"]
            sb.table("gate_devices").update(
                {
                    "gate_status": payload.gate_status,
                    "wifi_status": "ONLINE",
                    "last_heartbeat": now_iso,
                    "updated_at": now_iso,
                }
            ).eq("id", gate_id).execute()
        else:
            inserted_gate = (
                sb.table("gate_devices")
                .insert(
                    {
                        "gate_module_id": payload.gate_module_id,
                        "device_id": device.id,
                        "location": "Prototype Crossing Gate (USB Serial)",
                        "gate_status": payload.gate_status,
                        "wifi_status": "ONLINE",
                        "last_heartbeat": now_iso,
                    }
                )
                .execute()
            )
            gate_id = inserted_gate.data[0]["id"]

        sb.table("sensor_readings").insert(
            {
                "gate_device_id": gate_id,
                "pir_motion": payload.pir_motion,
                "ultrasonic_cm": payload.distance_cm,
                "servo_angle": payload.servo_angle,
                "servo_scan_status": payload.scan_status,
                "obstacle_detected": payload.obstacle_detected,
                "buzzer_active": payload.buzzer_on,
                "red_led_active": payload.red_led_on,
                "green_led_active": payload.green_led_on,
                "recorded_at": recorded_iso,
            }
        ).execute()
    except Exception:
        pass

    await telemetry_hub.broadcast("GATE_TELEMETRY", latest_state)

    return {
        "status": "ingested",
        "transport": "USB_SERIAL_BRIDGE",
        "device_uid": device.device_uid,
        "gate_module_id": payload.gate_module_id,
        "recorded_at": recorded_iso,
    }


# ==========================================
# ESP32 TELEMETRY INGESTION
# ==========================================

@router.post("/telemetry")
async def ingest_esp32_telemetry(
    payload: GateTelemetryPayload,
    device: AuthDevice = Depends(
        get_authenticated_device
    ),
):

    # Device authentication

    if device.device_type != "ESP32_GATE":

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only ESP32_GATE devices may post gate telemetry"
        )

    sb = get_supabase()

    now_iso = datetime.now(
        timezone.utc
    ).isoformat()

    # Find existing gate device

    gate_res = (
        sb.table("gate_devices")
        .select("*")
        .eq(
            "gate_module_id",
            payload.gate_module_id
        )
        .limit(1)
        .execute()
    )

    existing_gate = gate_res.data[0] if gate_res.data else None
    if existing_gate:

        gate_id = existing_gate["id"]

        # Update gate status

        sb.table("gate_devices").update({

            "gate_status": payload.gate_status,

            "wifi_status": "ONLINE",

            "last_heartbeat": now_iso,

            "updated_at": now_iso,

        }).eq(
            "id",
            gate_id
        ).execute()

    else:

        # Register gate module in gate_devices

        inserted_gate = (
            sb.table("gate_devices")
            .insert({

                "gate_module_id":
                    payload.gate_module_id,

                "device_id":
                    device.id,

                "location":
                    "Prototype Crossing Gate",

                "gate_status":
                    payload.gate_status,

                "wifi_status":
                    "ONLINE",

                "last_heartbeat":
                    now_iso,

            })
            .execute()
        )

        gate_id = inserted_gate.data[0]["id"]

    # ======================================
    # SAVE SENSOR READINGS
    # ======================================

    sensor_data = {

        "gate_device_id": gate_id,

        "pir_motion":
            payload.pir_motion,

        "ultrasonic_cm":
            payload.ultrasonic_cm,

        "servo_angle":
            payload.servo_angle,

        "servo_scan_status":
            payload.servo_scan_status,

        "obstacle_detected":
            payload.obstacle_detected,

        "buzzer_active":
            payload.buzzer_active,

        "red_led_active":
            payload.red_led_active,

        "green_led_active":
            payload.green_led_active,

        "recorded_at":
            payload.recorded_at,

    }

    sb.table(
        "sensor_readings"
    ).insert(
        sensor_data
    ).execute()

    # ======================================
    # GET LATEST TELEMETRY
    # ======================================

    latest = get_latest_gate_telemetry()

    # ======================================
    # WEBSOCKET BROADCAST
    # ======================================

    await telemetry_hub.broadcast(
        "GATE_TELEMETRY",
        latest
    )

    # ======================================
    # RESPONSE
    # ======================================

    return {

        "status": "ingested",

        "message": "ESP32 telemetry received successfully",

        "device_uid": device.device_uid,

        "gate_module_id":
            payload.gate_module_id,

        "recorded_at":
            payload.recorded_at,

    }


# ==========================================
# ESP32 CONNECTION STATUS
# ==========================================

@router.get("/status")
def get_gate_connection_status(gate_module_id: Optional[str] = None):
    target_gate = gate_module_id or _serial_latest_gate_id
    if target_gate and target_gate in _serial_last_seen_by_gate and target_gate in _serial_latest_by_gate:
        age = (datetime.now(timezone.utc) - _serial_last_seen_by_gate[target_gate]).total_seconds()
        is_online = age <= 15.0
        return {
            "connected": is_online,
            "status": "ONLINE" if is_online else "OFFLINE",
            "gate_module_id": target_gate,
            "wifi_status": "ONLINE" if is_online else "OFFLINE",
            "last_heartbeat": _serial_last_seen_by_gate[target_gate].isoformat(),
            "seconds_since_heartbeat": round(age, 2),
        }

    try:
        sb = get_supabase()
    except Exception:
        return {
            "connected": False,
            "status": "OFFLINE",
            "message": "Waiting for ESP32 serial telemetry",
        }

    gate_res = (
        sb.table("gate_devices")
        .select("*")
        .order("updated_at", desc=True)
        .limit(1)
        .execute()
    )

    if not gate_res.data:

        return {
            "connected": False,
            "status": "OFFLINE",
            "message": "ESP32 gate device not registered"
        }

    gate = gate_res.data[0]

    last_heartbeat = gate.get("last_heartbeat")

    if not last_heartbeat:

        return {
            "connected": False,
            "status": "OFFLINE",
            "message": "No ESP32 heartbeat received"
        }

    heartbeat_time = datetime.fromisoformat(
        last_heartbeat.replace("Z", "+00:00")
    )

    age = (
        datetime.now(timezone.utc) - heartbeat_time
    ).total_seconds()

    is_online = age <= 90

    return {

        "connected": is_online,

        "status":
            "ONLINE" if is_online else "OFFLINE",

        "gate_module_id":
            gate["gate_module_id"],

        "wifi_status":
            gate["wifi_status"],

        "last_heartbeat":
            last_heartbeat,

        "seconds_since_heartbeat":
            round(age, 2),

    }


@router.post("/command")
async def enqueue_gate_command(
    body: GateCommandRequest,
    user: AuthUser = Depends(require_operator),
):
    """Queue an OPEN or CLOSE command for the ESP32 USB serial bridge."""
    queue = _pending_gate_commands.setdefault(body.gate_module_id, deque(maxlen=20))
    queued_at = datetime.now(timezone.utc).isoformat()
    entry = {
        "gate_module_id": body.gate_module_id,
        "command": body.command,
        "queued_at": queued_at,
        "requested_by": user.email,
    }
    queue.append(entry)
    await telemetry_hub.broadcast("GATE_COMMAND_QUEUED", entry)
    return {
        "status": "queued",
        "gate_module_id": body.gate_module_id,
        "command": body.command,
        "queued_at": queued_at,
        "requested_by": user.email,
    }


@router.get("/command/pending")
def pop_pending_gate_command(
    gate_module_id: str = "ESP32-GATE-01",
    device: AuthDevice = Depends(get_authenticated_device),
):
    """Return and pop the next pending gate command for the authenticated ESP32 bridge."""
    if device.device_type != "ESP32_GATE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only ESP32_GATE devices may poll gate commands",
        )
    queue = _pending_gate_commands.get(gate_module_id)
    if not queue:
        return {"has_command": False, "gate_module_id": gate_module_id, "command": None}
    entry = queue.popleft()
    return {
        "has_command": True,
        "gate_module_id": entry["gate_module_id"],
        "command": entry["command"],
        "queued_at": entry["queued_at"],
    }