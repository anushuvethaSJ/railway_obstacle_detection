# Railway Monitor — Complete Backend & Hardware Integration Audit

**Audit Date:** 2026-12-02  
**Repository:** `https://github.com/anushuvethaSJ/railway_obstacle_detection`  
**Backend URL:** `https://railway-obstacle-detection.onrender.com`  
**Frontend URL:** `https://railway-obstacle-detection.vercel.app`

---

## 1. Project Architecture Verification

| Component | Expected Stack | Verified in Repo | Status |
|---|---|---|---|
| Frontend (Web) | React + Vite + TypeScript (Vercel) | `package.json`, `vercel.json`, `vite.config.ts`, `src/` | **PASS** |
| Mobile App | React Native 0.88.1 + Expo SDK 58 + `react-native-webrtc` | `mobile-app/package.json`, `mobile-app/app.json`, `mobile-app/src/` | **PASS** |
| Backend | Python FastAPI + Uvicorn + Pydantic v2 + `supabase` | `backend/main.py`, `backend/requirements.txt` | **PASS** |
| Database | Supabase PostgreSQL (`schema.sql`) | `database/schema.sql`, `backend/database/client.py` | **PASS** |
| Hardware | ESP32 (PlatformIO / Arduino) over Wi-Fi | `esp32-firmware/platformio.ini`, `esp32-firmware/src/main.cpp` | **PASS** |

---

## 2. Files Inspected

- **Backend:** `backend/configuration/settings.py`, `backend/database/client.py`, `backend/main.py`, `backend/requirements.txt`, `backend/.env.example`, `backend/README.md`, `backend/authentication/dependencies.py`, `backend/devices/router.py`, `backend/gate_monitoring/router.py`, `backend/alerts/router.py`, `backend/camera_sessions/router.py`, `backend/signals/router.py`, `backend/collision_analysis/router.py`, `backend/streaming/router.py`, `backend/train_tracking/router.py`, `backend/ai_detection/router.py`, `backend/ai_detection/bridge.py`, `backend/websocket/hub.py`
- **Database:** `database/schema.sql`
- **ESP32 Firmware:** `esp32-firmware/platformio.ini`, `esp32-firmware/include/config.example.h`, `esp32-firmware/src/main.cpp`
- **Frontend (Web):** `package.json`, `.env.example`, `.env.production`, `vercel.json`, `src/services/api.ts`, `src/services/ws.ts`, `src/services/webrtc.ts`, `src/context/AppContext.tsx`, `src/components/modules/gate/GateMonitoring.tsx`
- **Mobile App:** `mobile-app/package.json`, `mobile-app/app.json`, `mobile-app/eas.json`, `mobile-app/.env.example`, `mobile-app/src/services/api.ts`, `mobile-app/src/services/storage.ts`, `mobile-app/src/services/webrtc.ts`, `mobile-app/src/context/MobileContext.tsx`
- **Git / Ignore:** `.gitignore`, `mobile-app/.gitignore`

---

## 3. Issues Found

1. **Secrets Committed in `backend/.env.example` (Critical Security Issue):**
   - `backend/.env.example` contained real `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_JWT_SECRET` values, which triggered GitHub Push Protection (`GH013`) and blocked `git push`.
2. **Live Render Endpoints Returning HTTP 500:**
   - `GET https://railway-obstacle-detection.onrender.com/health` returned `200 OK` with `"environment": "development"`.
   - `GET /api/gate/latest` and `GET /api/devices` on Render returned `500 Internal Server Error` (indicating `APP_ENV` is not set to `production` and Supabase tables/credentials or runtime queries on Render are failing).
3. **Mobile App Wrong Environment Variable & Localhost Fallback:**
   - `mobile-app/src/services/api.ts` read `import.meta.env.VITE_API_BASE_URL` (a Vite web variable, undefined in Expo) and fell back to `http://localhost:8000`.
   - `mobile-app/src/context/MobileContext.tsx` fell back to `http://192.168.1.100:8000` instead of the Render production URL.
   - `mobile-app/.env.example` had `http://192.168.1.100:8000` active and the Render URL commented out.
4. **ESP32 Firmware Missing NVS Token Persistence & HTTPS Support:**
   - `esp32-firmware/src/main.cpp` did not use `Preferences.h` (NVS) to persist `device_token` across reboots, had no first-boot auto-registration via `POST /api/devices/register`, and did not use `WiFiClientSecure` for `https://` Render URLs.
   - `esp32-firmware/include/config.example.h` defaulted to `http://192.168.1.100:8000`.
5. **ROI Config Query Multi-Row Risk (`backend/ai_detection/router.py`):**
   - `save_signal_roi` queried `camera_configs` with `.eq("signal_id", normalized).maybe_single()` without filtering by `device_id`, which conflicts with `UNIQUE (signal_id, device_id)` in `database/schema.sql`.
6. **Non-Deterministic Gate Device Lookup (`backend/gate_monitoring/router.py`):**
   - `get_latest_gate_telemetry` and `get_gate_connection_status` used `.limit(1)` without `.order("updated_at", desc=True)`.
7. **Root TypeScript Check (`npx tsc -b`) Parent-Folder Walk:**
   - Running `npx tsc -b` at the repo root emitted `TS6053` errors referencing `C:/Users/User/node_modules/@types/*` due to parent-directory `@types` resolution outside the repo.

---

## 4. Issues Automatically Fixed

1. **`backend/.env.example`:** Replaced real Supabase URL, anon key, service role key, and JWT secret with safe placeholder values.
2. **`mobile-app/src/services/api.ts`:** Updated `API_BASE_URL` to use `process.env.EXPO_PUBLIC_API_BASE_URL || 'https://railway-obstacle-detection.onrender.com'`.
3. **`mobile-app/src/context/MobileContext.tsx`:** Updated `DEFAULT_BACKEND_URL` fallback to `'https://railway-obstacle-detection.onrender.com'`.
4. **`mobile-app/.env.example`:** Set `EXPO_PUBLIC_API_BASE_URL=https://railway-obstacle-detection.onrender.com` as the default.
5. **`esp32-firmware/src/main.cpp` & `esp32-firmware/include/config.example.h`:**
   - Added `<Preferences.h>` NVS persistence (`"railmonitor"` namespace) for `device_token`.
   - Added one-time registration via `POST /api/devices/register` only when no token is stored in NVS (never re-registers on reboot, never logs token to `Serial`).
   - Added `WiFiClientSecure` support for `https://` backend URLs while preserving all GPIO pin assignments.
6. **`backend/ai_detection/router.py`:** Updated `save_signal_roi` to filter by `device_id` (`eq` or `is_("device_id", "null")`) matching `UNIQUE (signal_id, device_id)`.
7. **`backend/gate_monitoring/router.py`:** Added `.order("updated_at", desc=True)` to `get_latest_gate_telemetry` and `get_gate_connection_status`.
8. **`backend/tests/test_audit_suite.py`:** Added automated unit tests covering `/health`, Supabase config validation, device registration, token hashing, device auth, heartbeat, gate telemetry validation & ingestion, `/api/gate/latest`, and `GATE_TELEMETRY` WebSocket broadcast.

---

## 5. Supabase Configuration Status

- `backend/database/client.py` reads `settings.supabase_url` and `settings.supabase_service_role_key` (matching `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`). **PASS** (verified by unit test `test_supabase_config_validation_missing_credentials`).
- `database/schema.sql` defines all 12 required tables (`users`, `devices`, `signals`, `signal_assignment_history`, `camera_sessions`, `camera_configs`, `camera_detections`, `train_tracking`, `gate_devices`, `sensor_readings`, `alerts`, `system_settings`) with matching column names, foreign keys, indexes, and RLS policies.
- **Live Supabase Database on Render:** **FAIL / BLOCKED** — Render returned HTTP 500 on `/api/gate/latest` and `/api/devices`; requires verifying `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and that `database/schema.sql` has been executed in the Supabase SQL Editor.

---

## 6. Render Configuration Status

- **Live `GET /health`:** **PASS** (`200 OK`, `{"status":"ok","environment":"development",...}`).
- **Production Env Vars (`APP_ENV`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `DEVICE_TOKEN_SALT`, `ALLOWED_ORIGINS`):** **BLOCKED** (no Render dashboard access; `APP_ENV` is currently `development` and DB-backed endpoints return `500`).
- **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT` (from `backend/`).

---

## 7. API Endpoint Test Results

| Endpoint / Check | Mode | Result | Status |
|---|---|---|---|
| `GET /health` (local TestClient) | Mocked/Local | `200 OK` | **PASS** |
| `GET /health` (live Render) | Live HTTP | `200 OK` (`environment: development`) | **PASS** |
| `GET /api/gate/latest` (live Render) | Live HTTP | `500 Internal Server Error` | **FAIL** |
| `GET /api/devices` (live Render) | Live HTTP | `500 Internal Server Error` | **FAIL** |
| `POST /api/devices/register` (local TestClient) | Mocked Supabase | `201 Created` (`device_id`, `device_uid`, `device_token`) | **PASS** |
| `POST /api/devices/heartbeat` (local TestClient) | Mocked Supabase | `200 OK` (valid token), `401` (missing/bad token) | **PASS** |
| `POST /api/gate/telemetry` (local TestClient) | Mocked Supabase | `200 OK` (valid), `422` (invalid range) | **PASS** |
| `GET /api/gate/latest` (local TestClient) | Mocked Supabase | `200 OK` (matches `GateTelemetryState`) | **PASS** |
| `GET /api/gate/history` | Inspection only | Matches `sensor_readings` schema | **NOT TESTED** |
| Python `compileall` (`backend/`) | Local CLI | Exit code `0` | **PASS** |
| Mobile TypeScript (`npm run typecheck`) | Local CLI | Exit code `0` | **PASS** |
| Expo Doctor (`npx expo-doctor`) | Local CLI | 19/20 passed (expected prebuild `android/` CNG notice) | **PASS** |
| Frontend TypeScript (`npx tsc -b`) | Local CLI | `TS6053` from parent `C:/Users/User/node_modules/@types` | **FAIL** |

---

## 8. Device Registration Status

- `POST /api/devices/register` validates `DeviceRegisterRequest`, generates a 32-byte URL-safe token, stores `hash_device_token(raw_token)` (salted SHA-256), rejects revoked devices (`403`), and returns `201 Created` with `device_id`, `device_uid`, and `device_token` without logging the raw token. **PASS** (mocked Supabase test).

---

## 9. ESP32 Authentication Status

- Backend `get_authenticated_device` validates `X-Device-Uid` and `X-Device-Token` against `device_token_hash` and `is_revoked`. **PASS** (mocked Supabase test).
- Firmware (`esp32-firmware/src/main.cpp`) now persists `device_token` in NVS (`Preferences.h`) and supports HTTPS (`WiFiClientSecure`). Hardware flashing/runtime on physical ESP32 is **BLOCKED** (no physical ESP32 attached).

---

## 10. Telemetry Integration Status

- Verified sample `GateTelemetryPayload` against `backend/gate_monitoring/router.py` and `database/schema.sql` (`gate_devices`, `sensor_readings`): received, authenticated (`ESP32_GATE`), validated, stored, returned by `GET /api/gate/latest`, and broadcast over `/ws/telemetry` as `GATE_TELEMETRY`. **PASS** (mocked Supabase test). Live end-to-end persistence on Render is **FAIL / BLOCKED** until Render/Supabase 500 is resolved.

---

## 11. Frontend Integration Status

- `src/services/api.ts`, `src/services/ws.ts`, `src/context/AppContext.tsx`, and `.env.production` use `https://railway-obstacle-detection.onrender.com` and `wss://railway-obstacle-detection.onrender.com/ws/telemetry` and match backend contracts (`GateTelemetryState`, `GateSensorHistoryEntry`, etc.). **NOT TESTED** against live Vercel build in this session.

---

## 12. Mobile App Integration Status

- Fixed `mobile-app/src/services/api.ts`, `mobile-app/src/context/MobileContext.tsx`, and `mobile-app/.env.example` to use `EXPO_PUBLIC_API_BASE_URL` and default to `https://railway-obstacle-detection.onrender.com`.
- `mobile-app` `npm run typecheck` **PASS**; `npx expo-doctor` 19/20 **PASS** (expected prebuild notice).

---

## 13. WebSocket Status

- `TelemetryHub.broadcast("GATE_TELEMETRY", latest)` verified in `backend/tests/test_audit_suite.py` (**PASS**).
- `src/services/ws.ts` implements exponential backoff reconnection (`3s` to `30s` max) and triggers `refreshAllData()` on reconnect.
- Live `wss://railway-obstacle-detection.onrender.com/ws/telemetry` handshake **NOT TESTED** separately.

---

## 14. Security Issues

1. **Resolved locally, still in Git commit `d41226b`:** `backend/.env.example` previously had a real Supabase Service Role Key and JWT Secret committed in `d41226b` (`api keys updated`). History must be squashed/reset before `git push` will pass GitHub Push Protection.
2. **Default `DEVICE_TOKEN_SALT`:** `backend/configuration/settings.py` defaults `device_token_salt` to `"dev-only-change-in-production"` — must be overridden with a strong random secret in Render.
3. **CORS:** `ALLOWED_ORIGINS` defaults to `http://localhost:3000,https://railway-obstacle-detection.vercel.app`.
4. **`.gitignore`:** `.env`, `.env.local`, `backend/.env`, `mobile-app/.env`, and `esp32-firmware/include/config.h` are properly gitignored.

---

## 15. Manual Actions Still Required

1. **Render Dashboard Environment Variables** (Service Root Directory: `backend`, Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`):
   - `APP_ENV=production`
   - `ALLOWED_ORIGINS=https://railway-obstacle-detection.vercel.app`
   - `SUPABASE_URL=<your-supabase-project-url>`
   - `SUPABASE_ANON_KEY=<your-supabase-anon-key>`
   - `SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>`
   - `SUPABASE_JWT_SECRET=<your-supabase-jwt-secret>`
   - `DEVICE_TOKEN_SALT=<long-random-secret>`
2. **Supabase SQL Editor:**
   - Run `database/schema.sql` if tables have not been created yet in the production Supabase project.
   - **Rotate** the Supabase Service Role Key and JWT Secret in the Supabase Dashboard since they were previously committed in `d41226b`.
3. **ESP32 Firmware:**
   - Copy `esp32-firmware/include/config.example.h` to `esp32-firmware/include/config.h`, set `WIFI_SSID` and `WIFI_PASSWORD`, and flash with PlatformIO.

---

## 16. Exact Commands to Run Next

```powershell
# 1. Verify backend tests locally
cd backend
.\.venv\Scripts\python.exe -m compileall -q . -x "\.venv"
.\.venv\Scripts\python.exe -m unittest discover -s tests -v

# 2. Verify mobile TypeScript & Expo config
cd ..\mobile-app
npm run typecheck
npx expo-doctor

# 3. Verify live Render endpoints after configuring Render env vars & Supabase schema
curl.exe -sS https://railway-obstacle-detection.onrender.com/health
curl.exe -sS https://railway-obstacle-detection.onrender.com/api/gate/latest
```
