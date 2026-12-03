import json
import os
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

import httpx
import serial
from dotenv import load_dotenv

REQUIRED_TELEMETRY_FIELDS = (
    "gate_status",
    "pir_motion",
    "distance_cm",
    "servo_angle",
    "scan_status",
    "obstacle_detected",
    "buzzer_on",
    "red_led_on",
    "green_led_on",
    "timestamp",
)

TOKEN_CACHE_FILE = Path(__file__).resolve().parent / ".serial_bridge_token"


@dataclass
class SerialBridgeConfig:
    serial_port: str
    serial_baudrate: int
    backend_url: str
    device_id: str
    device_uid: str
    device_token: str


def load_config() -> SerialBridgeConfig:
    env_path = Path(__file__).resolve().parent / ".env"
    if env_path.exists():
        load_dotenv(env_path)
    else:
        load_dotenv()

    token = os.getenv("DEVICE_TOKEN", "").strip()
    if not token and TOKEN_CACHE_FILE.exists():
        token = TOKEN_CACHE_FILE.read_text(encoding="utf-8").strip()

    return SerialBridgeConfig(
        serial_port=os.getenv("SERIAL_PORT", "COM11").strip() or "COM11",
        serial_baudrate=int(os.getenv("SERIAL_BAUDRATE", "115200")),
        backend_url=os.getenv("BACKEND_URL", "https://railway-obstacle-detection.onrender.com").rstrip("/"),
        device_id=os.getenv("DEVICE_ID", "ESP32-GATE-01").strip() or "ESP32-GATE-01",
        device_uid=os.getenv("DEVICE_UID", "RAILWAY-ESP32-01").strip() or "RAILWAY-ESP32-01",
        device_token=token,
    )


def parse_telemetry_line(raw_line: str, device_id: str) -> Optional[Dict[str, Any]]:
    """Parse and validate a single JSON line from ESP32 USB Serial.

    Returns normalized dict ready for POST /api/gate/serial-telemetry, or None if invalid/debug.
    """
    line = raw_line.strip()
    if not line or line.startswith("#") or not line.startswith("{"):
        return None

    try:
        data = json.loads(line)
    except json.JSONDecodeError:
        return None

    if not isinstance(data, dict):
        return None

    for field in REQUIRED_TELEMETRY_FIELDS:
        if field not in data:
            return None

    try:
        gate_status = str(data["gate_status"]).upper()
        if gate_status not in ("OPEN", "CLOSED", "UNKNOWN"):
            gate_status = "UNKNOWN"

        scan_status = str(data["scan_status"]).upper()
        if scan_status not in ("IDLE", "SCANNING", "FAULT", "OFFLINE"):
            scan_status = "IDLE"

        distance_cm = float(data["distance_cm"])
        servo_angle = int(data["servo_angle"])
        if not (0.0 <= distance_cm <= 500.0) or not (0 <= servo_angle <= 180):
            return None

        return {
            "gate_module_id": str(data.get("gate_module_id") or device_id),
            "gate_status": gate_status,
            "pir_motion": bool(data["pir_motion"]),
            "distance_cm": distance_cm,
            "servo_angle": servo_angle,
            "scan_status": scan_status,
            "obstacle_detected": bool(data["obstacle_detected"]),
            "buzzer_on": bool(data["buzzer_on"]),
            "red_led_on": bool(data["red_led_on"]),
            "green_led_on": bool(data["green_led_on"]),
            "timestamp": str(data["timestamp"]),
            "recorded_at": datetime.now(timezone.utc).isoformat(),
        }
    except (TypeError, ValueError):
        return None


def ensure_device_token(client: httpx.Client, cfg: SerialBridgeConfig) -> str:
    if cfg.device_token:
        return cfg.device_token

    url = f"{cfg.backend_url}/api/devices/register"
    print(f"[BRIDGE] Registering device '{cfg.device_uid}' with {cfg.backend_url} ...")
    resp = client.post(
        url,
        json={
            "device_uid": cfg.device_uid,
            "device_name": f"Railway Gate ({cfg.device_id})",
            "device_type": "ESP32_GATE",
            "platform": "ESP32_USB_SERIAL",
            "app_version": "1.0.0",
        },
        timeout=10.0,
    )
    resp.raise_for_status()
    body = resp.json()
    token = body.get("device_token", "")
    if not token:
        raise RuntimeError("Backend /api/devices/register did not return device_token")

    cfg.device_token = token
    TOKEN_CACHE_FILE.write_text(token, encoding="utf-8")
    print(f"[BRIDGE] Device '{cfg.device_uid}' registered and token cached locally.")
    return token


def forward_telemetry(client: httpx.Client, cfg: SerialBridgeConfig, payload: Dict[str, Any]) -> bool:
    token = ensure_device_token(client, cfg)
    url = f"{cfg.backend_url}/api/gate/serial-telemetry"
    resp = client.post(
        url,
        json=payload,
        headers={
            "X-Device-Uid": cfg.device_uid,
            "X-Device-Token": token,
        },
        timeout=8.0,
    )
    if resp.status_code == 401:
        print("[BRIDGE] Device token rejected (401); clearing cached token and re-registering...")
        cfg.device_token = ""
        if TOKEN_CACHE_FILE.exists():
            TOKEN_CACHE_FILE.unlink()
        token = ensure_device_token(client, cfg)
        resp = client.post(
            url,
            json=payload,
            headers={
                "X-Device-Uid": cfg.device_uid,
                "X-Device-Token": token,
            },
            timeout=8.0,
        )

    if 200 <= resp.status_code < 300:
        print(
            f"[UPLOAD OK] gate={payload['gate_status']} pir={payload['pir_motion']} "
            f"dist={payload['distance_cm']}cm servo={payload['servo_angle']}deg "
            f"obstacle={payload['obstacle_detected']}"
        )
        return True

    print(f"[UPLOAD ERROR] HTTP {resp.status_code}: {resp.text[:200]}")
    return False


def run_bridge() -> None:
    cfg = load_config()
    print(
        f"[BRIDGE] Starting USB Serial Bridge | Port={cfg.serial_port} @ {cfg.serial_baudrate} | "
        f"Backend={cfg.backend_url} | Gate={cfg.device_id}"
    )

    with httpx.Client() as client:
        while True:
            try:
                with serial.Serial(cfg.serial_port, cfg.serial_baudrate, timeout=2.0) as ser:
                    print(f"[SERIAL] Connected to {cfg.serial_port} at {cfg.serial_baudrate} baud.")
                    while True:
                        raw_bytes = ser.readline()
                        if not raw_bytes:
                            continue
                        raw_line = raw_bytes.decode("utf-8", errors="replace").strip()
                        if not raw_line:
                            continue
                        if raw_line.startswith("#"):
                            print(f"[ESP32] {raw_line}")
                            continue

                        payload = parse_telemetry_line(raw_line, cfg.device_id)
                        if payload is None:
                            print(f"[SERIAL WARN] Ignored invalid/incomplete line: {raw_line[:120]}")
                            continue

                        print(f"[SERIAL RX] {raw_line}")
                        try:
                            forward_telemetry(client, cfg, payload)
                        except Exception as exc:
                            print(f"[BACKEND ERROR] Failed to forward telemetry: {exc}")
            except serial.SerialException as exc:
                print(f"[SERIAL DISCONNECTED] {cfg.serial_port}: {exc}. Retrying in 3s...")
                time.sleep(3.0)
            except KeyboardInterrupt:
                print("\n[BRIDGE] Stopped by user.")
                break
            except Exception as exc:
                print(f"[BRIDGE ERROR] {exc}. Retrying in 3s...")
                time.sleep(3.0)


if __name__ == "__main__":
    run_bridge()
