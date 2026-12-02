#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>
#include <time.h>
#include "config.h"

#ifndef DEVICE_NAME
#define DEVICE_NAME "Railway Gate ESP32"
#endif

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
Preferences preferences;
String persistedToken = "";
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
unsigned long lastRegisterAttemptTs = 0;

bool beginHttpRequest(HTTPClient& http, WiFiClientSecure& secureClient, const String& url) {
  if (url.startsWith("https://")) {
    secureClient.setInsecure();
    return http.begin(secureClient, url);
  }
  return http.begin(url);
}

void loadPersistedToken() {
  preferences.begin("railmonitor", false);
  persistedToken = preferences.getString("device_token", "");
  if (persistedToken.length() == 0) {
    String fallbackToken = String(DEVICE_TOKEN);
    if (fallbackToken.length() > 0 && fallbackToken != "REPLACE_WITH_REGISTERED_DEVICE_TOKEN") {
      persistedToken = fallbackToken;
      preferences.putString("device_token", persistedToken);
    }
  }
}

bool ensureDeviceRegistered() {
  if (persistedToken.length() > 0) return true;
  if (WiFi.status() != WL_CONNECTED) return false;

  unsigned long now = millis();
  if (now - lastRegisterAttemptTs < 10000) return false;
  lastRegisterAttemptTs = now;

  WiFiClientSecure secureClient;
  HTTPClient http;
  String url = String(BACKEND_BASE_URL) + "/api/devices/register";
  if (!beginHttpRequest(http, secureClient, url)) return false;

  http.setTimeout(5000);
  http.addHeader("Content-Type", "application/json");

  JsonDocument reqDoc;
  reqDoc["device_uid"] = DEVICE_UID;
  reqDoc["device_name"] = DEVICE_NAME;
  reqDoc["device_type"] = "ESP32_GATE";
  reqDoc["platform"] = "ESP32";
  reqDoc["app_version"] = "1.0.0";

  String body;
  serializeJson(reqDoc, body);
  int code = http.POST(body);
  if (code >= 200 && code < 300) {
    String resp = http.getString();
    JsonDocument respDoc;
    if (deserializeJson(respDoc, resp) == DeserializationError::Ok) {
      const char* tok = respDoc["device_token"];
      if (tok && strlen(tok) > 0) {
        persistedToken = String(tok);
        preferences.putString("device_token", persistedToken);
        Serial.println("ESP32 registered and token saved to NVS.");
      }
    }
  }
  http.end();
  return persistedToken.length() > 0;
}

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
  if (!ensureDeviceRegistered()) return false;

  WiFiClientSecure secureClient;
  HTTPClient http;
  String url = String(BACKEND_BASE_URL) + "/api/gate/telemetry";
  if (!beginHttpRequest(http, secureClient, url)) return false;

  http.setTimeout(3000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Uid", DEVICE_UID);
  http.addHeader("X-Device-Token", persistedToken);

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
  if (!ensureDeviceRegistered()) return;

  WiFiClientSecure secureClient;
  HTTPClient http;
  String url = String(BACKEND_BASE_URL) + "/api/devices/heartbeat";
  if (!beginHttpRequest(http, secureClient, url)) return;

  http.setTimeout(2500);
  http.addHeader("X-Device-Uid", DEVICE_UID);
  http.addHeader("X-Device-Token", persistedToken);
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

  loadPersistedToken();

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
