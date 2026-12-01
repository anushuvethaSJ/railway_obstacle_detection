# Phase 1 — Existing Project Analysis & Master Architecture Plan

**Project:** Railway Monitor (Smart Railway Safety Monitoring System)  
**Repository:** `https://github.com/anushuvethaSJ/railway_obstacle_detection.git` (`main` @ `251e15c`)  
**Deployed Website:** `https://railway-obstacle-detection.vercel.app/` (HTTP 200 OK on Vercel)  
**Date:** 2026-12-01  

---

## 1. Current Technology Stack

| Layer | Current Implementation |
|---|---|
| Framework | React `^19.0.0` + React DOM `^19.0.0` |
| Language | TypeScript `^5.7.3` (`strict: true`) |
| Build Tool | Vite `^6.2.0` (`@vitejs/plugin-react ^4.3.4`) |
| Styling | Tailwind CSS `^3.4.17` + PostCSS `^8.5.3` + Autoprefixer `^10.4.20` + custom CSS glassmorphism utilities (`src/index.css`) |
| Icons & UI | `lucide-react ^1.16.0`, `framer-motion ^12.4.7`, `clsx ^2.1.1`, `tailwind-merge ^3.0.2` |
| Charts | `recharts ^2.15.1` (installed in `package.json`, not yet actively used in views) |
| State Management | React Context API (`src/context/AppContext.tsx`) with local `useState`/`useEffect` |
| Routing | Client-side state switch (`activePage` in `AppContext.tsx`), no URL router |
| Backend / DB / Auth | **None** (100% frontend prototype using `src/data/mockData.ts`) |
| Hosting | Vercel static SPA deployment (`dist/`) |

---

## 2. Current Project Structure

```text
notmytype/
├── index.html
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── README.md
├── public/
│   └── train-logo.svg
└── src/
    ├── App.tsx
    ├── main.tsx
    ├── index.css
    ├── types/index.ts
    ├── data/mockData.ts
    ├── context/AppContext.tsx
    └── components/
        ├── common/ (Badge.tsx, DemoBadge.tsx, GlassCard.tsx)
        ├── layout/ (Sidebar.tsx, TopNavigation.tsx)
        └── modules/
            ├── overview/OverviewDashboard.tsx
            ├── track/ (LiveTrackMonitoring.tsx, CameraFeedPanel.tsx)
            ├── gate/ (GateMonitoring.tsx, RadarCanvas.tsx)
            ├── collision/ (TrainCollisionMonitoring.tsx, AnimatedTrackVisualizer.tsx)
            ├── alerts/AlertCenter.tsx
            ├── history/DetectionHistory.tsx
            ├── cameras/CameraManagement.tsx
            ├── settings/SystemSettings.tsx
            └── about/AboutProject.tsx
```

---

## 3. Existing Features to Preserve

- **Modular component architecture**: Clean separation into `common/`, `layout/`, `modules/`, `context/`, and `types/`.
- **Core layout & navigation**: Persistent collapsible sidebar + top status bar with live clock, notification dropdown, and audio mute toggle.
- **Reusable UI primitives**: `GlassCard`, `Badge`, and operational alert severity styling.
- **Functional UI workflows to adapt to real data**:
  - Multi-camera view switching (Camera A / Camera B / dual view / expanded view) in `LiveTrackMonitoring.tsx` and `CameraFeedPanel.tsx`.
  - 180-degree servo + ultrasonic radar visualization (`RadarCanvas.tsx`) and manual gate status display (`GateMonitoring.tsx`) — keeping the gate strictly manual.
  - Alert Center filtering (`status`, `severity`, `module`) and acknowledge/resolve workflow (`AlertCenter.tsx`).
  - Detection History search, category filtering, detail modal, and JSON export (`DetectionHistory.tsx`).
  - Camera/Device management modal workflows (`CameraManagement.tsx`).
  - Web Audio API alert synthesizer (`AppContext.tsx`) with user mute control.

---

## 4. Existing Problems & Gaps

1. **100% Mock Data & Synthetic Simulations**:
   - `AppContext.tsx` runs `setInterval` loops that invent servo sweeps, ultrasonic distances, train positions, and bounding boxes (`mockData.ts`).
   - `CameraFeedPanel.tsx` draws a synthetic canvas railway scene and injects fake bounding boxes.
2. **Missing Backend, Database & Authentication**:
   - No FastAPI backend, no Supabase PostgreSQL persistence, no JWT/role-based authentication, and no WebSocket real-time event pipeline.
3. **Missing Signal Management Module**:
   - Currently only has `CameraManagement.tsx` (local array state). There is no `Signal Management` page supporting predefined signal creation, manual signal registration, unique ID enforcement, enable/disable, or device assignment history.
4. **Oversimplified Train Collision Logic**:
   - `TrainCollisionMonitoring.tsx` assumes two trains on a 40 km line always collide when separation drops below fixed thresholds, without track identity, physical geometry, route conflict, calibration state, or `INSUFFICIENT DATA` handling.
5. **No Expo Android App**:
   - No `mobile-app/` project exists yet for Phone A (Redmi/Samsung) and Phone B (iQOO Z10x).
6. **No WebRTC Streaming / AI Engine / ESP32 Firmware**:
   - No WebRTC signaling or media receiver, no Python OpenCV/YOLO pipeline, and no ESP32 Wi-Fi firmware.
7. **Visual Clutter & Decorative Effects**:
   - Excessive neon glow shadows (`shadow-glow-*`), `animate-ping` / `animate-pulse` on multiple badges/banners simultaneously, and `DEMO` / `PROTOTYPE` badges everywhere instead of real status indicators (`ONLINE`, `OFFLINE`, `WAITING FOR DATA`, `INSUFFICIENT DATA`).
8. **No URL-Based Routing**:
   - Refreshing the browser resets `activePage` back to `overview`.

---

## 5. Required Website Modifications

- **Restyle to Clean Control-Room Dark Charcoal/Navy**:
  - Replace excessive neon glows, heavy gradients, and constant `animate-ping`/`animate-pulse` with a restrained dark charcoal/navy palette (`#0b111e` / `#111827`), crisp 1px subtle borders, and clean typography.
- **Add URL Routing (`react-router-dom`)** and preserve Vercel SPA rewrites (`vercel.json`).
- **Implement Authentication & Role-Based Access**:
  - Login view + Admin/Operator session handling via Supabase Auth / Backend JWT.
- **Replace Mock Context with Real API + WebSocket Client**:
  - Fetch all data from FastAPI + Supabase; subscribe to WebSocket updates; display `OFFLINE`, `WAITING FOR DATA`, `CONNECTION LOST`, or `INSUFFICIENT DATA` when streams/sensors are unavailable.
- **Update & Add Required Modules**:
  - **4.1 Overview Dashboard**: Real backend counts, backend connection status, last update timestamp, proper empty states.
  - **4.2 Signal Management (New Page)**: Predefined signal CRUD, enable/disable, manual registration authorization toggle, assignment history, previous camera sessions.
  - **4.3 Track Monitoring**: Real WebRTC remote video streams for Camera A & Camera B, AI overlay/detection metadata, last frame/heartbeat timestamps; no fake `LIVE` state when disconnected.
  - **4.4 Train Collision Monitoring**: Experimental conflict analysis consuming calibrated speed, track ID, route conflict, freshness, and displaying `NORMAL`, `POTENTIAL CONFLICT`, `HIGH PROTOTYPE RISK`, or `INSUFFICIENT DATA`.
  - **4.5 Gate Monitoring**: Real ESP32 telemetry (PIR, ultrasonic distance, servo angle/scan status, buzzer, LEDs, Wi-Fi status, last update, history). Strictly manual gate.
  - **4.6 Alerts and History**: Unified real-time alerts and historical logs backed by Supabase.
  - **4.7 Device Management**: Registered phones + ESP32 devices, heartbeats, active sessions, revocation.
  - **4.8 Settings**: User/role management, ROI polygon editor, AI thresholds, signal/camera config, backend connection status.

---

## 6. Required Expo Android Application Architecture (`mobile-app/`)

- **Framework**: React Native + Expo (Development Build required for WebRTC native modules; Expo Go cannot run `react-native-webrtc`).
- **Screens & Navigation**:
  1. `Home`: Branding, device registration status, backend connectivity, assigned signal, camera status, Start/Stop Monitoring, current session.
  2. `Signal Selection`: Fetch available & enabled predefined signals from backend; block disabled/assigned signals.
  3. `Register Signal`: Authorized manual signal registration form (Signal ID, Name, Prototype Location, Monitoring Direction) with server-side validation.
  4. `Camera Monitoring`: Rear camera preview, permissions, WebRTC peer streaming (Device ID, Signal ID, Session ID, Direction), network/stream status, auto-reconnection.
  5. `Device Status`: Unique Device ID, model (Phone A: Redmi/Samsung, Phone B: iQOO Z10x), platform, app version, last heartbeat.
  6. `Settings`: Backend URL configuration, authentication/device token status, calibration confirmation prompt when phone is moved.
- **Security**: Device-scoped auth token stored in `expo-secure-store`; never bundle Supabase service-role keys.

---

## 7. Required Backend Architecture (`backend/`)

- **Framework**: Python + FastAPI + Uvicorn (modular package structure, no monolithic file):
  - `configuration/` (env settings, CORS, STUN/TURN config)
  - `database/` (Supabase client & SQLAlchemy/asyncpg or PostgREST helpers)
  - `authentication/` (JWT verification, Admin/Operator/Device roles, device revocation)
  - `signals/` (Predefined + manual registration, duplicate/conflict validation, assignment history)
  - `devices/` (Phone & ESP32 registration, heartbeat tracking, stale detection)
  - `camera_sessions/` (Session lifecycle, start/stop, audit trail)
  - `streaming/` (WebSocket WebRTC signaling + `aiortc` media receiver for 2 simultaneous streams)
  - `ai_detection/` (Frame dispatch to AI engine, ROI storage, detection persistence)
  - `train_tracking/` & `collision_analysis/` (Track mapping, calibrated speed, conflict risk engine)
  - `gate_monitoring/` (ESP32 HTTP/MQTT telemetry ingestion, validation, heartbeat)
  - `alerts/` (Alert generation, severity, acknowledgement, retention)
  - `websocket/` (Real-time broadcast hub to Website clients)

---

## 8. Database Requirements (`database/` — Supabase PostgreSQL)

Tables with PKs, FKs, unique constraints, indexes, timestamps, and Row Level Security (RLS):
1. `users` (id, email, role [`admin` | `operator`], can_register_signals, created_at)
2. `signals` (id, signal_id [UNIQUE], name, location, direction, is_enabled, assigned_device_id, created_at, updated_at)
3. `signal_assignment_history` (id, signal_id, device_id, action, performed_by, timestamp)
4. `devices` (id, device_uid [UNIQUE], name, device_type [`android_phone` | `esp32`], platform, app_version, status, last_heartbeat, is_revoked)
5. `camera_sessions` (id, device_id, signal_id, direction, status, started_at, ended_at, last_frame_at)
6. `camera_configs` (id, signal_id, device_id, roi_polygon_json, calibration_json, updated_at)
7. `camera_detections` (id, session_id, signal_id, track_id, class_name, confidence, bbox_json, in_roi, is_stationary, stationary_sec, detected_at)
8. `train_tracking` (id, session_id, signal_id, train_track_id, assigned_track, direction, speed_kmh, is_calibrated, confidence, detected_at)
9. `gate_devices` (id, device_uid, location, gate_status, wifi_status, last_heartbeat)
10. `sensor_readings` (id, gate_device_id, pir_motion, ultrasonic_cm, servo_angle, servo_scanning, obstacle_detected, buzzer_on, red_led, green_led, recorded_at)
11. `alerts` (id, category, source_device_id, signal_id, severity, description, metadata_json, acknowledged, acknowledged_by, acknowledged_at, created_at)
12. `system_settings` (key, value_json, updated_at)

---

## 9. AI Processing Requirements (`ai-engine/`)

- **Stack**: Python, OpenCV (`opencv-python`), Ultralytics YOLO (`ultralytics`), ByteTrack/SORT tracking.
- **Modules**:
  - `detector.py`: YOLO inference for person, dog, cat, cow, other animals, train, and configurable obstacle classes (with clear note on custom dataset/training pipeline for railway-specific stones/debris).
  - `roi.py`: Per-camera polygon ROI filtering & overlay rendering; saved per camera/signal.
  - `stationary_tracker.py`: Multi-frame tracking (object ID, position history, stationary duration threshold, jitter/vibration tolerance, occlusion handling).
  - `train_tracker.py`: Consecutive-frame train tracking, direction estimation, calibrated speed (only when homography/reference distance calibration is configured).
  - `conflict_analyzer.py`: Evaluates track ID, geometry, route conflict, direction, position, speed, common conflict point, time-to-conflict, calibration, confidence, and data freshness; outputs `NORMAL`, `POTENTIAL CONFLICT`, `HIGH PROTOTYPE RISK`, or `INSUFFICIENT DATA`.

---

## 10. ESP32 Wireless Integration Requirements (`esp32-firmware/`)

- **Hardware & Pinout**:
  - PIR HC-SR501 -> `GPIO 27`
  - HC-SR04 TRIG -> `GPIO 25`
  - HC-SR04 ECHO -> `GPIO 26` (**via 5V-to-3.3V resistor voltage divider**)
  - Active Buzzer -> `GPIO 17`
  - Red LED -> `GPIO 4` (with current-limiting resistor)
  - Green LED -> `GPIO 16` (with current-limiting resistor)
  - MG90S Servo -> `GPIO 18` (**powered from external regulated 5V supply with common GND**)
- **Operation & Wireless Communication**:
  - Local loop (PIR -> Servo sweep + HC-SR04 scan -> Buzzer/LEDs -> local obstacle state) runs **100% offline without Wi-Fi/internet**.
  - Normal telemetry uses **Wi-Fi HTTP POST** (or MQTT) to FastAPI backend with Device ID, API token, timestamp, periodic heartbeat, exponential backoff retry, auto-reconnect, and ring-buffer sync on recovery.
  - Wi-Fi credentials & backend URL configurable (never hardcoded in committed source).

---

## 11. Dependency Compatibility Issues & Environment Findings

1. **Python Not Installed Locally**: Current Windows environment only has the Microsoft Store `python.exe` stub and no `pip`. Python 3.10–3.12 must be installed for `backend/` and `ai-engine/`.
2. **React 19 vs Ecosystem Packages**: Website uses `react ^19.0.0`. Adding `react-router-dom` v7 works cleanly with React 19; `recharts ^2.15.1` is already installed.
3. **Expo Go vs WebRTC**: `react-native-webrtc` requires native Android code and **will not run in Expo Go**. Must use `expo-dev-client` (Expo Development Build / EAS Build or local Android SDK build).
4. **Vercel Serverless Limitations**: Vercel cannot host persistent WebRTC media receivers (`aiortc`) or continuous YOLO inference. FastAPI + AI Engine must run on a dedicated Python host / local workstation / VPS, while Vercel serves the React frontend.
5. **Dual-Phone Bandwidth & AI Compute**: Running two simultaneous WebRTC streams + YOLO requires tuning resolution (e.g., 640x480 or 720p @ 10–15 FPS) for smooth local-network/internet processing.

---

## 12. Deployment Architecture

- **Website (`website/` or root)**: Vercel (Static Vite SPA) connecting to FastAPI via HTTPS REST + WSS WebSockets.
- **Backend + AI Engine (`backend/`, `ai-engine/`)**: Local workstation (Mode A: Same Local Wi-Fi) or Cloud GPU/VPS (Mode B: Remote Internet) running Uvicorn + FastAPI + `aiortc` + YOLO.
- **Database (`database/`)**: Supabase Managed PostgreSQL + Auth + RLS.
- **Mobile App (`mobile-app/`)**: Expo Android Development Build / APK installed on Phone A (Redmi/Samsung) and Phone B (iQOO Z10x).
- **ESP32 (`esp32-firmware/`)**: Connects over Wi-Fi to Backend Mode A (LAN IP) or Mode B (Public HTTPS URL).

---

## 13. Phase-by-Phase Implementation Plan

- **Phase 1**: Existing Project Analysis *(Completed in this document)*
- **Phase 2**: Website Redesign (Clean control-room theme, URL routing, remove fake simulations, preserve useful UI)
- **Phase 3**: Backend Core, Supabase Schema & Signal Management (Auth, Signals CRUD + manual registration, Devices, Alerts)
- **Phase 4**: Expo Android App (`RAILWAY MONITOR` — auth, device registration, signal selection, manual registration, camera preview)
- **Phase 5**: Dual Camera WebRTC Streaming (Signaling + `aiortc` media receiver + reconnection)
- **Phase 6**: AI Obstacle Detection (YOLO, OpenCV, per-camera ROI, multi-frame stationary tracking)
- **Phase 7**: Train Tracking & Experimental Conflict Analysis (`NORMAL` / `POTENTIAL CONFLICT` / `HIGH PROTOTYPE RISK` / `INSUFFICIENT DATA`)
- **Phase 8**: ESP32 Gate Hardware Firmware & Wireless Wi-Fi Integration (offline-capable local loop + buffered Wi-Fi sync)
- **Phase 9**: Full End-to-End Real-Time System Integration (Website + Mobile + AI + Supabase + ESP32)
- **Phase 10**: End-to-End Testing (35-item checklist), Security Audit & Deployment Docs
