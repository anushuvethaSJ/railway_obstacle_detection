# Railway Monitor — ESP32 USB Serial Bridge

Reads JSON Lines telemetry from the ESP32 over USB (`COM11` at `115200` baud) and forwards it to the FastAPI backend (`POST /api/gate/serial-telemetry`).

## 1. Install Dependencies (Windows PowerShell)

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r serial_bridge\requirements.txt
```

## 2. Configure Environment Variables

Copy `serial_bridge\.env.example` to `serial_bridge\.env` (or export in PowerShell):

```powershell
$env:SERIAL_PORT = "COM11"
$env:SERIAL_BAUDRATE = "115200"
$env:BACKEND_URL = "http://localhost:8000"   # or https://railway-obstacle-detection.onrender.com
$env:DEVICE_ID = "ESP32-GATE-01"
$env:DEVICE_UID = "RAILWAY-ESP32-01"
```

## 3. Run the Serial Bridge

```powershell
cd backend
.\.venv\Scripts\python.exe serial_bridge\bridge.py
```
