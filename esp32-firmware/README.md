# ESP32 Gate Hardware Module (`esp32-firmware/`)

Module B monitors a **manual** railway level crossing using PIR motion detection, servo-mounted ultrasonic scanning, local buzzer/LED alerts, and wireless Wi-Fi telemetry.

> **Important:** The railway gate is strictly manual. This firmware never controls or actuates a real railway gate.

---

## 1. Verified Pin Assignments

| Component | ESP32 Pin | Notes |
|---|---|---|
| PIR HC-SR501 OUT | `GPIO 27` | 3.3V logic compatible |
| HC-SR04 TRIG | `GPIO 25` | 3.3V trigger |
| HC-SR04 ECHO | `GPIO 26` | **Requires 5V → 3.3V resistor voltage divider** |
| Active Buzzer (+) | `GPIO 17` | Connect `-` to GND |
| Red LED (+) | `GPIO 4` | Use 220Ω current-limiting resistor |
| Green LED (+) | `GPIO 16` | Use 220Ω current-limiting resistor |
| MG90S Servo Signal | `GPIO 18` | **Power servo from external regulated 5V supply** |
| Manual Gate Switch | `GPIO 32` | `INPUT_PULLUP` (`LOW` = CLOSED, `HIGH` = OPEN) |

---

## 2. Electrical Safety Requirements
1. **HC-SR04 ECHO Voltage Divider (Mandatory):**
   - HC-SR04 `ECHO` outputs **5V**, which can damage ESP32 `GPIO 26` (3.3V max).
   - Wire `ECHO` → `1kΩ` resistor → `GPIO 26` → `2kΩ` resistor → `GND` (steps 5V down to ~3.33V).
2. **External Regulated 5V Supply for MG90S Servo:**
   - Do **NOT** power the MG90S servo from ESP32 GPIO or ESP32's 3.3V pin.
   - Use an external regulated 5V power supply for the servo's VCC, and **tie the external 5V GND and ESP32 GND together** (common ground).

---

## 3. Offline Local Operation vs. Wireless Operation
- **Local Offline Operation:** PIR motion detection, MG90S servo scanning, HC-SR04 distance measurement, active buzzer, and Red/Green LEDs continue working normally even when Wi-Fi or internet is unavailable.
- **Wireless Telemetry:** In normal operation, ESP32 connects over Wi-Fi (no USB cable required) and posts JSON telemetry to `POST /api/gate/telemetry` and heartbeats to `POST /api/devices/heartbeat`.
- **Disconnection Recovery:** If Wi-Fi drops, up to 32 recent readings are buffered in a local ring buffer and flushed automatically upon reconnection.

---

## 4. Setup & Flashing (USB used only for initial upload/debug)
1. Copy `include/config.example.h` to `include/config.h` (gitignored).
2. Register `ESP32-GATE-01` via `POST /api/devices/register` (`device_type: "ESP32_GATE"`) and paste the returned `device_token` into `config.h`.
3. Set `WIFI_SSID`, `WIFI_PASSWORD`, and `BACKEND_BASE_URL` (LAN IP for Mode A, or HTTPS URL for Mode B).
4. Flash via PlatformIO:
   ```bash
   cd esp32-firmware
   pio run --target upload
   pio device monitor
   ```
