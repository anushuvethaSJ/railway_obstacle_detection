#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>
#include <time.h>
#include "config.h"

struct TelemetrySample {
  String gateStatus;
  bool pirMotion;
  float ultrasonicCm;
  int servoAngle;
  String servoScanStatus;
  bool obstacleDetected;
  bool buzzerActive;
  bool redLedActive;
  bool greenLedActive;
  String recordedAt;
};

Servo scanServo;
TelemetrySample ringBuffer[RING_BUFFER_SIZE];
int bufHead = 0;
int bufCount = 0;

int currentServoAngle = SERVO_MIN_ANGLE;
int servoDir = 1;
unsigned long lastMotionTs = 0;
unsigned long lastServoStepTs = 0;
unsigned long lastTelemetryTs = 0;
unsigned long lastHeartbeatTs = 0;
unsigned long lastWifiAttemptTs = 0;

String getIsoTimestamp() {
  struct tm timeinfo;
  if (getLocalTime(&timeinfo, 10)) {
    char buf[32];
    strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
    return String(buf);
  }
  return String("1970-01-01T00:00:00Z");
}

float measureUltrasonicCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  long duration = pulseIn(PIN_ECHO, HIGH, 25000); // 25ms timeout (~430cm)
  if (duration == 0) {
    return 400.0; // No echo within range
  }
  return (duration * 0.0343f) / 2.0f;
}

void pushToRingBuffer(const TelemetrySample& sample) {
  int idx = (bufHead + bufCount) % RING_BUFFER_SIZE;
  if (bufCount < RING_BUFFER_SIZE) {
    bufCount++;
  } else {
    bufHead = (bufHead + 1) % RING_BUFFER_SIZE; // Overwrite oldest
  }
  ringBuffer[idx] = sample;
}

bool postTelemetrySample(const TelemetrySample& sample) {
  if (WiFi.status() != WL_CONNECTED) return false;

  HTTPClient http;
  String url = String(BACKEND_BASE_URL) + "/api/gate/telemetry";
  http.begin(url);
  http.setTimeout(3000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Uid", DEVICE_UID);
  http.addHeader("X-Device-Token", DEVICE_TOKEN);

  JsonDocument doc;
  doc["gate_module_id"] = GATE_MODULE_ID;
  doc["gate_status"] = sample.gateStatus;
  doc["pir_motion"] = sample.pirMotion;
  doc["ultrasonic_cm"] = sample.ultrasonicCm;
  doc["servo_angle"] = sample.servoAngle;
  doc["servo_scan_status"] = sample.servoScanStatus;
  doc["obstacle_detected"] = sample.obstacleDetected;
  doc["buzzer_active"] = sample.buzzerActive;
  doc["red_led_active"] = sample.redLedActive;
  doc["green_led_active"] = sample.greenLedActive;
  doc["recorded_at"] = sample.recordedAt;

  String body;
  serializeJson(doc, body);
  int code = http.POST(body);
  http.end();
  return (code >= 200 && code < 300);
}

void flushRingBuffer() {
  while (bufCount > 0 && WiFi.status() == WL_CONNECTED) {
    if (!postTelemetrySample(ringBuffer[bufHead])) {
      break; // Stop flushing if network fails again
    }
    bufHead = (bufHead + 1) % RING_BUFFER_SIZE;
    bufCount--;
  }
}

void sendHeartbeat() {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  String url = String(BACKEND_BASE_URL) + "/api/devices/heartbeat";
  http.begin(url);
  http.setTimeout(2500);
  http.addHeader("X-Device-Uid", DEVICE_UID);
  http.addHeader("X-Device-Token", DEVICE_TOKEN);
  http.POST("");
  http.end();
}

void ensureWifiConnected() {
  if (WiFi.status() == WL_CONNECTED) return;
  unsigned long now = millis();
  if (now - lastWifiAttemptTs < 10000) return;
  lastWifiAttemptTs = now;
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

void setup() {
  Serial.begin(115200);

  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_GATE_SWITCH, INPUT_PULLUP);

  digitalWrite(PIN_BUZZER, LOW);
  digitalWrite(PIN_LED_RED, LOW);
  digitalWrite(PIN_LED_GREEN, HIGH);

  scanServo.attach(PIN_SERVO);
  scanServo.write(90);

  // Non-blocking Wi-Fi startup (local detection works immediately even if Wi-Fi is down)
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
}

void loop() {
  unsigned long now = millis();

  // 1. Read manual gate limit switch (gate is strictly manual)
  bool gateClosed = (digitalRead(PIN_GATE_SWITCH) == LOW);
  String gateStatus = gateClosed ? "CLOSED" : "OPEN";

  // 2. Read PIR HC-SR501 motion sensor
  bool pirMotion = (digitalRead(PIN_PIR) == HIGH);
  if (pirMotion) {
    lastMotionTs = now;
  }

  // 3. Offline-capable local ultrasonic scan when gate is closed & motion triggered
  bool scanningActive = gateClosed && (pirMotion || (now - lastMotionTs < SCAN_HOLD_MS));
  String scanStatus = scanningActive ? "SCANNING" : "IDLE";

  if (scanningActive && (now - lastServoStepTs >= 200)) {
    lastServoStepTs = now;
    currentServoAngle += (servoDir * SERVO_STEP_DEG);
    if (currentServoAngle >= SERVO_MAX_ANGLE) {
      currentServoAngle = SERVO_MAX_ANGLE;
      servoDir = -1;
    } else if (currentServoAngle <= SERVO_MIN_ANGLE) {
      currentServoAngle = SERVO_MIN_ANGLE;
      servoDir = 1;
    }
    scanServo.write(currentServoAngle);
  }

  float distanceCm = measureUltrasonicCm();
  bool obstacleDetected = scanningActive && (distanceCm > 2.0f && distanceCm <= OBSTACLE_THRESHOLD_CM);

  // 4. Local safety indicators (work 100% offline without Wi-Fi/internet)
  bool buzzerOn = obstacleDetected;
  bool redLedOn = obstacleDetected;
  bool greenLedOn = !obstacleDetected;

  digitalWrite(PIN_BUZZER, buzzerOn ? HIGH : LOW);
  digitalWrite(PIN_LED_RED, redLedOn ? HIGH : LOW);
  digitalWrite(PIN_LED_GREEN, greenLedOn ? HIGH : LOW);

  // 5. Wireless Wi-Fi synchronization + ring-buffer recovery
  ensureWifiConnected();

  if (now - lastTelemetryTs >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryTs = now;
    TelemetrySample sample{
      gateStatus,
      pirMotion,
      distanceCm,
      currentServoAngle,
      scanStatus,
      obstacleDetected,
      buzzerOn,
      redLedOn,
      greenLedOn,
      getIsoTimestamp()
    };

    flushRingBuffer();
    if (!postTelemetrySample(sample)) {
      pushToRingBuffer(sample);
    }
  }

  if (now - lastHeartbeatTs >= HEARTBEAT_INTERVAL_MS) {
    lastHeartbeatTs = now;
    sendHeartbeat();
  }
}
