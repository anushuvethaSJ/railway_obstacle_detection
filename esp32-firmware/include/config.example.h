#ifndef RAILWAY_GATE_CONFIG_H
#define RAILWAY_GATE_CONFIG_H

// Gate Module Identifier
#define GATE_MODULE_ID "ESP32-GATE-01"

// USB Serial Telemetry Configuration
#define SERIAL_BAUDRATE 115200
#define TELEMETRY_INTERVAL_MS 1000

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

#endif
