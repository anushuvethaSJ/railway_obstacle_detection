# SMART RAILWAY SAFETY MONITORING SYSTEM (RailGuard AI)

A production-quality frontend control dashboard for a multi-tier **Smart Railway Safety Monitoring System**.

Designed for railway operations monitoring and academic prototype demonstration. Built with **React 19**, **Vite**, **TypeScript**, and **Tailwind CSS** using a **Dark Glassmorphism** design language.

---

## 🚆 System Objectives & Modules

The system integrates three independent safety monitoring modules:

### 1. 📷 Module 1: Railway Track Obstacle Detection
- **Dual Camera Vision Monitoring**:
  - **Camera 1**: Android Phone IP stream placeholder (Signal Zone 4A West Approach - km 12.4).
  - **Camera 2**: Laptop Webcam feed (Signal Zone 7B Central Junction Crossover - km 14.8). Supports connecting real laptop webcam hardware or high-fidelity simulated railway CCTV scene.
- **Computer-Vision Overlays**:
  - Bounding boxes tracking detected humans (track workers / intruders), animals (stray cattle), and stationary track obstacles/debris.
  - Simulated AI confidence scores (e.g., 94% SIM).
  - Calculated track clearance envelope meters.
- **Scheduled Traffic Interlock**: Moving trains are excluded from track obstacle alerts.
- **Interactive State Injection**: Test `Safe`, `+ Human`, `+ Animal`, and `+ Debris` triggers in real time.

---

### 2. 🛡️ Module 2: Railway Level Crossing / Gate Monitoring
- **Manual Gate Operation**: The gate is explicitly manual (operated by the gatekeeper), with no unauthorized automatic opening/closing.
- **PIR Motion Sensor (HC-SR501)**: Monitors movement across the road crossing when the gate is closed.
- **Positional Servo (MG90S) + Ultrasonic Sensor (HC-SR04)**:
  - 180° continuous radar sweep canvas visualization with degree indicators ($0^\circ$ to $180^\circ$) and distance range rings (100cm to 400cm).
  - Real-time sweep beam and obstacle echo blips.
- **Clearance Warning**: Clear visual alert banner when obstacles remain in the crossing zone before simulated train arrival.
- **Sensor Clarification**: Clearly demonstrates that PIR detects motion and ultrasonic measures distance; neither alone identifies humans or animals.

---

### 3. ⚡ Module 3: Train Collision Warning Telemetry
- **Single-Track Opposing Collision Simulator**:
  - **Train A (Down / Eastbound)** and **Train B (Up / Westbound)** approaching on a shared 40 km single-track block.
  - Interactive controls: **Start Simulation**, **Pause**, **Resume**, and **Reset Positions**.
  - Dynamic physics calculations: Relative closing speed, separation distance, and estimated time-to-meet ($T = \frac{D}{V_A + V_B}$).
  - Live graduated safety regimes:
    - **SAFE**: Separation $> 15$ km
    - **CAUTION**: Separation $\le 15$ km
    - **COLLISION RISK**: Separation $\le 6$ km (Triggers emergency brake advisory and acoustic horn)
  - Interactive speed throttle sliders for Train A and Train B.

---

## 🎨 Design System: Dark Glassmorphism

- **Color Palette**: Deep midnight navy background (`#050a15`), translucent frosted glass panels with `backdrop-blur-md` and `backdrop-blur-xl`.
- **Accents**: Neon Cyan (`#06b6d4`), Sky Blue (`#38bdf8`), Electric Indigo (`#6366f1`), Alert Rose (`#ef4444`), Warning Amber (`#f59e0b`), and Emerald (`#10b981`).
- **Acoustic Synthesizer**: Native **Web Audio API** synthesized radar pings, subtle beeps, and emergency alarms with mute/unmute control.
- **Responsive**: Desktop, laptop, tablet, and mobile layouts.

---

## 📋 Complete Application Pages

1. **Overview Dashboard**: Central operations cockpit with 6 KPI cards, quick-access module cards, live threat stream, and track network schematic.
2. **Live Track Monitoring**: Dual-camera grid with bounding-box overlays, live hardware webcam toggle, and demo obstacle injection.
3. **Gate Monitoring**: Large 180° radar canvas, ultrasonic distance gauge, PIR motion status, and manual gate controls.
4. **Train Collision Monitoring**: Miniature interactive railway track visualizer, train speed throttles, and closing velocity physics.
5. **Alert Center**: Active and resolved threat incidents with severity filters and operator acknowledgement / clearance controls.
6. **Detection History**: Searchable and filterable audit log table with inspector modal and JSON export.
7. **Camera Management**: Vision node registry with Add, Edit, Remove, and Online/Offline controls.
8. **System Settings**: Configurable danger/caution collision thresholds, synthesized audio alarm tester, and theme accent selectors.
9. **About Project**: Detailed architectural documentation and academic student prototype disclaimer.

---

## 🚀 Setup & Execution

### Prerequisites
- Node.js (v18+ recommended)
- npm or pnpm

### Quick Start
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

Open `http://localhost:3000` in your web browser.

---

## 🔬 Academic Disclaimer
This software is an engineering student demonstration prototype. It is not certified for real-world safety-critical railway interlocking (e.g. SIL-4 or Indian Railways Kavach / TCAS).
