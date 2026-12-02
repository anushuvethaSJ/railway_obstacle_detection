#ifndef RAILWAY_GATE_CONFIG_H
#define RAILWAY_GATE_CONFIG_H

// Copy this file to `esp32-firmware/include/config.h` and fill in your credentials.
// NEVER commit `config.h` to Git.

// Wi-Fi Credentials (Mode A: Local LAN Wi-Fi, Mode B: Wi-Fi with Internet)
#define WIFI_SSID "YOUR_WIFI_SSID"
#define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"

// Backend Server URL
// Mode A (Local LAN): "http://192.168.1.100:8000"
// Mode B (Production Render): "https://railway-obstacle-detection.onrender.com"
#define BACKEND_BASE_URL "https://railway-obstacle-detection.onrender.com"

// Device Authentication (auto-registered once and stored in NVS, or set manually)
#define GATE_MODULE_ID "ESP32-GATE-01"
#define DEVICE_UID "RAILWAY-ESP32-01"
#define DEVICE_NAME "Railway Gate ESP32"
#define DEVICE_TOKEN ""

// Pin Assignments (Verified ESP32 DevKit)
#define PIN_PIR 27
#define PIN_TRIG 25
#define PIN_ECHO 26          // MUST use 5V->3.3V voltage divider!
#define PIN_BUZZER 17
#define PIN_LED_RED 4
#define PIN_LED_GREEN 16
#define PIN_SERVO 18         // Power servo from external regulated 5V + common GND
#define PIN_GATE_SWITCH 32   // Optional manual limit switch (LOW = CLOSED, HIGH = OPEN)

// Configurable Thresholds & Scanning Parameters
#define SERVO_MIN_ANGLE 0
#define SERVO_MAX_ANGLE 180
#define SERVO_STEP_DEG 10
#define OBSTACLE_THRESHOLD_CM 120.0
#define SCAN_HOLD_MS 12000   // Continue ultrasonic scan for 12s after PIR motion

// Wireless Intervals
#define TELEMETRY_INTERVAL_MS 2000
#define HEARTBEAT_INTERVAL_MS 10000
#define RING_BUFFER_SIZE 32

#endif
