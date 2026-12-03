import os
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402
from authentication.dependencies import hash_device_token  # noqa: E402
from configuration.settings import get_settings  # noqa: E402
from database import client as db_client  # noqa: E402
from main import app  # noqa: E402


class FakeQuery:
    def __init__(self, table_name: str, store: dict):
        self.table_name = table_name
        self.store = store
        self._op = "select"
        self._payload = None
        self._filters = []
        self._maybe_single = False
        self._limit = None

    def select(self, *_args, **_kwargs):
        self._op = "select"
        return self

    def insert(self, payload):
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = payload
        return self

    def eq(self, col: str, val):
        self._filters.append(("eq", col, val))
        return self

    def is_(self, col: str, val):
        self._filters.append(("is", col, val))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, count: int):
        self._limit = count
        return self

    def maybe_single(self):
        self._maybe_single = True
        return self

    def _matches(self, row: dict) -> bool:
        for op, col, val in self._filters:
            if op == "eq" and row.get(col) != val:
                return False
            if op == "is" and val == "null" and row.get(col) is not None:
                return False
        return True

    def execute(self):
        rows = self.store.setdefault(self.table_name, [])
        if self._op == "insert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            inserted = []
            for item in items:
                row = dict(item)
                row.setdefault("id", f"{self.table_name}-{len(rows) + 1}")
                if self.table_name == "devices":
                    row.setdefault("is_revoked", False)
                rows.append(row)
                inserted.append(row)
            return SimpleNamespace(data=inserted)

        if self._op == "update":
            updated = []
            for row in rows:
                if self._matches(row):
                    row.update(self._payload)
                    updated.append(dict(row))
            return SimpleNamespace(data=updated)

        matched = [dict(r) for r in rows if self._matches(r)]
        if self._limit is not None:
            matched = matched[: self._limit]
        if self._maybe_single:
            return SimpleNamespace(data=matched[0] if matched else None)
        return SimpleNamespace(data=matched)


class FakeSupabase:
    def __init__(self, initial_store: dict | None = None):
        self.store = initial_store if initial_store is not None else {}

    def table(self, name: str) -> FakeQuery:
        return FakeQuery(name, self.store)


class RailwayAuditTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.fake_sb = FakeSupabase(
            {
                "devices": [],
                "gate_devices": [],
                "sensor_readings": [],
                "alerts": [],
            }
        )

    def test_health_endpoint(self):
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "ok")
        self.assertIn("timestamp", data)

    def test_supabase_config_validation_missing_credentials(self):
        db_client._supabase_client = None
        get_settings.cache_clear()
        with patch.dict(os.environ, {"SUPABASE_URL": "", "SUPABASE_SERVICE_ROLE_KEY": ""}, clear=False):
            get_settings.cache_clear()
            with patch("configuration.settings.Settings.model_config", {}):
                with self.assertRaises(Exception) as ctx:
                    db_client.get_supabase()
                self.assertEqual(getattr(ctx.exception, "status_code", None), 503)
        get_settings.cache_clear()

    def test_device_registration_auth_heartbeat_and_telemetry(self):
        with (
            patch("devices.router.get_supabase", return_value=self.fake_sb),
            patch("authentication.dependencies.get_supabase", return_value=self.fake_sb),
            patch("gate_monitoring.router.get_supabase", return_value=self.fake_sb),
        ):
            reg_payload = {
                "device_uid": "RAILWAY-ESP32-01",
                "device_name": "Railway Gate ESP32",
                "device_type": "ESP32_GATE",
                "platform": "ESP32",
                "app_version": "1.0.0",
            }
            reg_res = self.client.post("/api/devices/register", json=reg_payload)
            self.assertEqual(reg_res.status_code, 201)
            reg_data = reg_res.json()
            self.assertIn("device_id", reg_data)
            self.assertEqual(reg_data["device_uid"], "RAILWAY-ESP32-01")
            self.assertTrue(len(reg_data["device_token"]) > 10)

            token = reg_data["device_token"]
            stored_device = self.fake_sb.store["devices"][0]
            self.assertEqual(stored_device["device_token_hash"], hash_device_token(token))
            self.assertNotEqual(stored_device["device_token_hash"], token)

            # Missing headers -> 401
            unauth_hb = self.client.post("/api/devices/heartbeat")
            self.assertEqual(unauth_hb.status_code, 401)

            # Wrong token -> 401
            bad_hb = self.client.post(
                "/api/devices/heartbeat",
                headers={"X-Device-Uid": "RAILWAY-ESP32-01", "X-Device-Token": "wrong-token"},
            )
            self.assertEqual(bad_hb.status_code, 401)

            # Valid heartbeat -> 200
            good_hb = self.client.post(
                "/api/devices/heartbeat",
                headers={"X-Device-Uid": "RAILWAY-ESP32-01", "X-Device-Token": token},
            )
            self.assertEqual(good_hb.status_code, 200)
            self.assertEqual(good_hb.json()["status"], "ok")

            # Telemetry ingestion + WebSocket broadcast
            telemetry_payload = {
                "gate_module_id": "ESP32-GATE-01",
                "gate_status": "CLOSED",
                "pir_motion": False,
                "ultrasonic_cm": 150.0,
                "servo_angle": 90,
                "servo_scan_status": "SCANNING",
                "obstacle_detected": False,
                "buzzer_active": False,
                "red_led_active": False,
                "green_led_active": True,
                "recorded_at": "2026-12-02T08:30:00Z",
            }
            sent_ws_messages = []

            class DummyWS:
                async def accept(self):
                    return None

                async def send_json(self, msg):
                    sent_ws_messages.append(msg)

            from websocket.hub import telemetry_hub
            dummy_ws = DummyWS()
            telemetry_hub.active_connections.append(dummy_ws)
            try:
                tel_res = self.client.post(
                    "/api/gate/telemetry",
                    json=telemetry_payload,
                    headers={"X-Device-Uid": "RAILWAY-ESP32-01", "X-Device-Token": token},
                )
                self.assertEqual(tel_res.status_code, 200)
                self.assertEqual(tel_res.json()["status"], "ingested")
                self.assertTrue(len(sent_ws_messages) >= 1)
                ws_msg = sent_ws_messages[-1]
                self.assertEqual(ws_msg["type"], "GATE_TELEMETRY")
                self.assertEqual(ws_msg["payload"]["gateModuleId"], "ESP32-GATE-01")
                self.assertEqual(ws_msg["payload"]["ultrasonicDistanceCm"], 150.0)
            finally:
                telemetry_hub.disconnect(dummy_ws)

            # Latest gate endpoint
            latest_res = self.client.get("/api/gate/latest")
            self.assertEqual(latest_res.status_code, 200)
            latest = latest_res.json()
            self.assertEqual(latest["gateModuleId"], "ESP32-GATE-01")
            self.assertEqual(latest["gateStatus"], "CLOSED")
            self.assertEqual(latest["servoScanStatus"], "SCANNING")
            self.assertEqual(latest["esp32WifiStatus"], "ONLINE")

    def test_gate_telemetry_validation_error(self):
        self.fake_sb.store["devices"].append(
            {
                "id": "dev-1",
                "device_uid": "RAILWAY-ESP32-01",
                "device_name": "Railway Gate ESP32",
                "device_type": "ESP32_GATE",
                "device_token_hash": hash_device_token("valid-tok"),
                "is_revoked": False,
            }
        )
        with patch("authentication.dependencies.get_supabase", return_value=self.fake_sb):
            bad_payload = {
                "gate_module_id": "ESP32-GATE-01",
                "gate_status": "CLOSED",
                "pir_motion": False,
                "ultrasonic_cm": 999.0,  # exceeds le=500
                "servo_angle": 90,
                "servo_scan_status": "SCANNING",
                "obstacle_detected": False,
                "buzzer_active": False,
                "red_led_active": False,
                "green_led_active": True,
                "recorded_at": "2026-12-02T08:30:00Z",
            }
            res = self.client.post(
                "/api/gate/telemetry",
                json=bad_payload,
                headers={"X-Device-Uid": "RAILWAY-ESP32-01", "X-Device-Token": "valid-tok"},
            )
            self.assertEqual(res.status_code, 422)

    def test_device_re_registration_and_revoked_rejection(self):
        with patch("devices.router.get_supabase", return_value=self.fake_sb):
            payload = {
                "device_uid": "ANDROID-TEST-01",
                "device_name": "Pixel Test",
                "device_type": "ANDROID_PHONE",
                "platform": "ANDROID 14",
                "app_version": "1.0.0",
            }
            r1 = self.client.post("/api/devices/register", json=payload)
            self.assertEqual(r1.status_code, 201)
            tok1 = r1.json()["device_token"]

            # Re-registration rotates token
            r2 = self.client.post("/api/devices/register", json=payload)
            self.assertEqual(r2.status_code, 201)
            tok2 = r2.json()["device_token"]
            self.assertNotEqual(tok1, tok2)
            self.assertEqual(len(self.fake_sb.store["devices"]), 1)

            # Revoked device is rejected with 403
            self.fake_sb.store["devices"][0]["is_revoked"] = True
            r3 = self.client.post("/api/devices/register", json=payload)
            self.assertEqual(r3.status_code, 403)

    def test_serial_bridge_parser_and_endpoint(self):
        from serial_bridge.bridge import parse_telemetry_line

        self.assertIsNone(parse_telemetry_line("# DEBUG: boot", "ESP32-GATE-01"))
        self.assertIsNone(parse_telemetry_line("{broken json", "ESP32-GATE-01"))
        self.assertIsNone(parse_telemetry_line('{"gate_status": "CLOSED"}', "ESP32-GATE-01"))

        raw = (
            '{"gate_status":"CLOSED","pir_motion":true,"distance_cm":85.5,'
            '"servo_angle":90,"scan_status":"SCANNING","obstacle_detected":true,'
            '"buzzer_on":true,"red_led_on":true,"green_led_on":false,"timestamp":"T+1234ms"}'
        )
        parsed = parse_telemetry_line(raw, "ESP32-GATE-01")
        self.assertIsNotNone(parsed)
        self.assertEqual(parsed["gate_module_id"], "ESP32-GATE-01")
        self.assertEqual(parsed["distance_cm"], 85.5)

        self.fake_sb.store["devices"].append(
            {
                "id": "dev-ser-1",
                "device_uid": "RAILWAY-ESP32-01",
                "device_name": "Railway Gate ESP32",
                "device_type": "ESP32_GATE",
                "device_token_hash": hash_device_token("ser-tok"),
                "is_revoked": False,
            }
        )
        with (
            patch("authentication.dependencies.get_supabase", return_value=self.fake_sb),
            patch("gate_monitoring.router.get_supabase", return_value=self.fake_sb),
        ):
            res = self.client.post(
                "/api/gate/serial-telemetry",
                json=parsed,
                headers={"X-Device-Uid": "RAILWAY-ESP32-01", "X-Device-Token": "ser-tok"},
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["transport"], "USB_SERIAL_BRIDGE")

            latest = self.client.get("/api/gate/latest").json()
            self.assertEqual(latest["ultrasonicDistanceCm"], 85.5)
            self.assertEqual(latest["buzzerActive"], True)
            self.assertEqual(latest["esp32WifiStatus"], "ONLINE")

            # Invalid distance -> 422
            bad = {**parsed, "distance_cm": 999.0}
            bad_res = self.client.post(
                "/api/gate/serial-telemetry",
                json=bad,
                headers={"X-Device-Uid": "RAILWAY-ESP32-01", "X-Device-Token": "ser-tok"},
            )
            self.assertEqual(bad_res.status_code, 422)


if __name__ == "__main__":
    unittest.main()
