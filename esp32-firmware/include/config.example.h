#ifndef RAILWAY_GATE_CONFIG_H
#define RAILWAY_GATE_CONFIG_H

// Copy this file to `esp32-firmware/include/config.h` and fill in your credentials.
// NEVER commit `config.h` to Git.

// Wi-Fi Credentials
#define WIFI_SSID "iQOO Z10x 5G"
#define WIFI_PASSWORD "Deepak@14"

// Firebase Realtime Database & Auth Configuration
#define FIREBASE_API_KEY "AIzaSyBDsFzOyCw_e5WYPS5wHHBYbSdqxqGExDA"
#define FIREBASE_DATABASE_URL "https://railway-monitor-5e3a8-default-rtdb.asia-southeast1.firebasedatabase.app"
#define FIREBASE_AUTH_EMAIL "YOUR_ESP32_FIREBASE_USER_EMAIL"
#define FIREBASE_AUTH_PASSWORD "YOUR_ESP32_FIREBASE_USER_PASSWORD"

// Gate Module Identifier (writes to /gates/<GATE_MODULE_ID>/latest.json)
#define GATE_MODULE_ID "ESP32-GATE-01"

// Optional FastAPI Backend Sync (set to 1 to also sync with Render FastAPI)
#define ENABLE_BACKEND_SYNC 0
#define BACKEND_BASE_URL "https://railway-obstacle-detection.onrender.com"
#define DEVICE_UID "RAILWAY-ESP32-01"
#define DEVICE_NAME "Railway Gate ESP32"
#define DEVICE_TOKEN ""

// Pin Assignments (Verified ESP32 DevKit — DO NOT MODIFY)
#define PIN_PIR 27
#define PIN_TRIG 25
#define PIN_ECHO 26          // MUST use 5V->3.3V voltage divider!
#define PIN_BUZZER 17
#define PIN_LED_RED 4
#define PIN_LED_GREEN 16
#define PIN_SERVO 18         // Power servo from external regulated 5V + common GND
#define PIN_GATE_SWITCH 32   // Manual limit switch (LOW = CLOSED, HIGH = OPEN)

// Configurable Thresholds & Scanning Parameters
#define SERVO_MIN_ANGLE 0
#define SERVO_MAX_ANGLE 180
#define SERVO_STEP_DEG 10
#define OBSTACLE_THRESHOLD_CM 120.0
#define SCAN_HOLD_MS 12000   // Continue ultrasonic scan for 12s after PIR motion

// Wireless Intervals
#define TELEMETRY_INTERVAL_MS 2000
#define RING_BUFFER_SIZE 32

#endif
