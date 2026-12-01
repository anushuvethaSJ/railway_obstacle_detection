# Railway Monitor — Deployment Guide

## 1. Architecture Overview
- **Website (Root `/`):** Static React + Vite SPA hosted on **Vercel**.
- **Database & Auth (`database/`):** **Supabase** managed PostgreSQL + Auth + RLS.
- **Backend + AI Engine (`backend/`, `ai-engine/`):** **Python 3.10–3.12 + FastAPI + Uvicorn + aiortc + YOLO** hosted on a workstation (Mode A: Local Wi-Fi) or VPS/Cloud GPU (Mode B: Remote Internet). *Vercel serverless functions cannot run persistent WebRTC or continuous YOLO.*
- **Mobile App (`mobile-app/`):** **Expo Development Build** (`expo-dev-client`) installed on Android Phone A & Phone B.
- **Gate Hardware (`esp32-firmware/`):** **ESP32 DevKit** flashed via PlatformIO, communicating wirelessly over Wi-Fi.

---

## 2. Database Deployment (Supabase)
1. Create a Supabase project and run `database/schema.sql` in the SQL Editor.
2. Create an Admin user in Supabase Auth and insert their UUID into `public.users` with `role = 'admin'` and `can_register_signals = true`.

## 3. Backend & AI Engine Deployment
```bash
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1   # Windows PowerShell
pip install -r requirements.txt
# Optional on AI workstation:
pip install -r ../ai-engine/requirements.txt

cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET, ALLOWED_ORIGINS

uvicorn main:app --host 0.0.0.0 --port 8000
```
- **Mode A (Local Wi-Fi):** Ensure Windows Firewall allows TCP port `8000` and UDP WebRTC ports on your LAN.
- **Mode B (Remote Internet):** Deploy behind a reverse proxy with HTTPS/WSS (`https://api.yourdomain.com`) and configure a TURN server (`TURN_SERVER_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL`) for NAT traversal.

## 4. Website Deployment (Vercel)
1. Connect the GitHub repository to Vercel (`vercel.json` handles SPA routing).
2. Set environment variables in Vercel Project Settings:
   - `VITE_API_BASE_URL` = your FastAPI HTTPS URL
   - `VITE_WS_URL` = your FastAPI WSS URL (`wss://.../ws/telemetry`)
3. Build command: `npm run build` | Output directory: `dist`.

## 5. Expo Android App Deployment
```bash
cd mobile-app
npm install
cp .env.example .env
# Build development APK (required for react-native-webrtc)
npx eas build --profile development --platform android
```
Install the generated APK on Phone A and Phone B, then set the Backend URL in the app's **Settings** tab.

## 6. ESP32 Firmware Deployment
1. Register `ESP32-GATE-01` via `POST /api/devices/register` (`device_type: "ESP32_GATE"`).
2. Copy `esp32-firmware/include/config.example.h` to `config.h` and set `WIFI_SSID`, `WIFI_PASSWORD`, `BACKEND_BASE_URL`, `DEVICE_UID`, and `DEVICE_TOKEN`.
3. Flash once via USB (`pio run --target upload`), then disconnect USB and power via regulated 5V supply for normal wireless Wi-Fi operation.
