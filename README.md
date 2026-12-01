# RAILWAY MONITOR — Integrated Prototype System

An experimental railway safety monitoring prototype integrating a **React + Vite Control-Room Website**, an **Expo Android Camera App**, a **FastAPI + WebRTC + YOLO AI Backend**, **Supabase PostgreSQL**, and an **ESP32 Wireless Gate Hardware Module**.

> **Disclaimer:** This is an experimental research and demonstration prototype only. It is **not** certified railway safety equipment and must never control actual trains, railway signals, or real railway gates.

---

## Repository Structure

```text
.
├── src/                  # React + Vite + TypeScript Control-Room Website (Vercel)
├── mobile-app/           # Expo React Native Android App ("RAILWAY MONITOR")
├── backend/              # Modular FastAPI Backend (REST, WebSocket, WebRTC aiortc)
├── ai-engine/            # Python + OpenCV + YOLO Obstacle, ROI, Train & Conflict Modules
├── esp32-firmware/       # PlatformIO ESP32 Gate Hardware Firmware (Wi-Fi + Offline Loop)
├── database/             # Supabase PostgreSQL Schema & RLS Policies (schema.sql)
└── documentation/        # Phase 1 Analysis, Progress, API, Testing & Deployment Guides
```

---

## Quick Links
- **Phase 1 Analysis:** [documentation/PHASE_1_ANALYSIS.md](documentation/PHASE_1_ANALYSIS.md)
- **Progress Tracker:** [documentation/PROGRESS.md](documentation/PROGRESS.md)
- **API Reference:** [documentation/API_REFERENCE.md](documentation/API_REFERENCE.md)
- **Deployment Guide:** [documentation/DEPLOYMENT_GUIDE.md](documentation/DEPLOYMENT_GUIDE.md)
- **35-Point Testing Guide:** [documentation/TESTING_GUIDE.md](documentation/TESTING_GUIDE.md)

## Quick Start (Website)
```bash
npm install
cp .env.example .env.local
npm run dev
```
