from datetime import datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from authentication.dependencies import AuthDevice, get_authenticated_device
from database.client import get_supabase
from websocket.hub import telemetry_hub

router = APIRouter(prefix="/api/gate", tags=["gate_monitoring"])


class GateTelemetryPayload(BaseModel):
    gate_module_id: str
    gate_status: Literal["OPEN", "CLOSED", "UNKNOWN"]
    pir_motion: bool
    ultrasonic_cm: float = Field(..., ge=0, le=500)
    servo_angle: int = Field(..., ge=0, le=180)
    servo_scan_status: Literal["IDLE", "SCANNING", "FAULT", "OFFLINE"]
    obstacle_detected: bool
    buzzer_active: bool
    red_led_active: bool
    green_led_active: bool
    recorded_at: str


@router.get("/latest")
def get_latest_gate_telemetry():
    sb = get_supabase()
    gate_res = sb.table("gate_devices").select("*").limit(1).execute()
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
    r = reading_res.data[0] if reading_res.data else None
    return {
        "gateModuleId": gate["gate_module_id"],
        "gateStatus": gate["gate_status"],
        "pirMotionDetected": r["pir_motion"] if r else None,
        "ultrasonicDistanceCm": float(r["ultrasonic_cm"]) if r else None,
        "servoPositionDeg": r["servo_angle"] if r else None,
        "servoScanStatus": r["servo_scan_status"] if r else "OFFLINE",
        "obstacleDetected": r["obstacle_detected"] if r else None,
        "buzzerActive": r["buzzer_active"] if r else None,
        "redLedActive": r["red_led_active"] if r else None,
        "greenLedActive": r["green_led_active"] if r else None,
        "esp32WifiStatus": gate["wifi_status"],
        "lastSensorUpdate": r["recorded_at"] if r else None,
    }


@router.get("/history")
def get_gate_history(limit: int = 100):
    sb = get_supabase()
    res = (
        sb.table("sensor_readings")
        .select("*")
        .order("recorded_at", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data or []


@router.post("/telemetry")
async def ingest_esp32_telemetry(
    payload: GateTelemetryPayload,
    device: AuthDevice = Depends(get_authenticated_device),
):
    if device.device_type != "ESP32_GATE":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only ESP32_GATE devices may post gate telemetry")

    sb = get_supabase()
    now_iso = datetime.now(timezone.utc).isoformat()

    gate_res = sb.table("gate_devices").select("*").eq("gate_module_id", payload.gate_module_id).maybe_single().execute()
    if gate_res.data:
        gate_id = gate_res.data["id"]
        sb.table("gate_devices").update(
            {
                "gate_status": payload.gate_status,
                "wifi_status": "ONLINE",
                "last_heartbeat": now_iso,
                "updated_at": now_iso,
            }
        ).eq("id", gate_id).execute()
    else:
        inserted_gate = sb.table("gate_devices").insert(
            {
                "gate_module_id": payload.gate_module_id,
                "device_id": device.id,
                "location": "Prototype Crossing Gate",
                "gate_status": payload.gate_status,
                "wifi_status": "ONLINE",
                "last_heartbeat": now_iso,
            }
        ).execute()
        gate_id = inserted_gate.data[0]["id"]

    sb.table("sensor_readings").insert(
        {
            "gate_device_id": gate_id,
            "pir_motion": payload.pir_motion,
            "ultrasonic_cm": payload.ultrasonic_cm,
            "servo_angle": payload.servo_angle,
            "servo_scan_status": payload.servo_scan_status,
            "obstacle_detected": payload.obstacle_detected,
            "buzzer_active": payload.buzzer_active,
            "red_led_active": payload.red_led_active,
            "green_led_active": payload.green_led_active,
            "recorded_at": payload.recorded_at,
        }
    ).execute()

    latest = get_latest_gate_telemetry()
    await telemetry_hub.broadcast("GATE_TELEMETRY", latest)
    return {"status": "ingested", "recorded_at": payload.recorded_at}
