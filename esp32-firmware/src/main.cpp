#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>
#include <time.h>
#include "config.h"

struct TelemetrySample {
  String gateStatus;
  bool pirMotion;
  float distanceCm;
  int servoAngle;
  String scanStatus;
  bool obstacleDetected;
  bool buzzerOn;
  bool redLedOn;
  bool greenLedOn;
  String timestamp;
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
unsigned long lastWifiAttemptTs = 0;

// Firebase Auth state (kept in RAM, refreshed automatically before expiry)
String firebaseIdToken = "";
String firebaseRefreshToken = "";
unsigned long firebaseTokenAcquiredMs = 0;
unsigned long firebaseTokenExpiresInMs = 3300000UL; // ~55 min default
unsigned long lastAuthAttemptTs = 0;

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

bool signInFirebaseEmailPassword() {
  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;

  String url = String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + FIREBASE_API_KEY;
  if (!http.begin(client, url)) return false;

  http.setTimeout(3500);
  http.addHeader("Content-Type", "application/json");

  JsonDocument reqDoc;
  reqDoc["email"] = FIREBASE_AUTH_EMAIL;
  reqDoc["password"] = FIREBASE_AUTH_PASSWORD;
  reqDoc["returnSecureToken"] = true;

  String body;
  serializeJson(reqDoc, body);
  int code = http.POST(body);

  bool ok = false;
  if (code >= 200 && code < 300) {
    JsonDocument respDoc;
    if (deserializeJson(respDoc, http.getString()) == DeserializationError::Ok) {
      const char* idTok = respDoc["idToken"];
      const char* refTok = respDoc["refreshToken"];
      const char* expStr = respDoc["expiresIn"];
      if (idTok && strlen(idTok) > 0) {
        firebaseIdToken = String(idTok);
        firebaseRefreshToken = refTok ? String(refTok) : "";
        unsigned long expSec = expStr ? strtoul(expStr, nullptr, 10) : 3600UL;
        // Refresh 5 minutes early
        firebaseTokenExpiresInMs = (expSec > 300UL ? (expSec - 300UL) : expSec) * 1000UL;
        firebaseTokenAcquiredMs = millis();
        ok = true;
        Serial.println("Firebase Auth sign-in succeeded.");
      }
    }
  } else {
    Serial.printf("Firebase Auth sign-in failed (HTTP %d)\n", code);
  }
  http.end();
  return ok;
}

bool refreshFirebaseToken() {
  if (firebaseRefreshToken.length() == 0) {
    return signInFirebaseEmailPassword();
  }

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;

  String url = String("https://securetoken.googleapis.com/v1/token?key=") + FIREBASE_API_KEY;
  if (!http.begin(client, url)) return false;

  http.setTimeout(3500);
  http.addHeader("Content-Type", "application/x-www-form-urlencoded");

  String body = String("grant_type=refresh_token&refresh_token=") + firebaseRefreshToken;
  int code = http.POST(body);

  bool ok = false;
  if (code >= 200 && code < 300) {
    JsonDocument respDoc;
    if (deserializeJson(respDoc, http.getString()) == DeserializationError::Ok) {
      const char* idTok = respDoc["id_token"];
      const char* refTok = respDoc["refresh_token"];
      const char* expStr = respDoc["expires_in"];
      if (idTok && strlen(idTok) > 0) {
        firebaseIdToken = String(idTok);
        if (refTok && strlen(refTok) > 0) {
          firebaseRefreshToken = String(refTok);
        }
        unsigned long expSec = expStr ? strtoul(expStr, nullptr, 10) : 3600UL;
        firebaseTokenExpiresInMs = (expSec > 300UL ? (expSec - 300UL) : expSec) * 1000UL;
        firebaseTokenAcquiredMs = millis();
        ok = true;
      }
    }
  } else {
    firebaseIdToken = "";
    firebaseRefreshToken = "";
  }
  http.end();
  return ok;
}

bool ensureFirebaseAuthenticated() {
  if (WiFi.status() != WL_CONNECTED) return false;

  unsigned long now = millis();
  if (firebaseIdToken.length() > 0 && (now - firebaseTokenAcquiredMs < firebaseTokenExpiresInMs)) {
    return true;
  }

  if (now - lastAuthAttemptTs < 10000) return false;
  lastAuthAttemptTs = now;

  if (firebaseRefreshToken.length() > 0) {
    if (refreshFirebaseToken()) return true;
  }
  return signInFirebaseEmailPassword();
}

bool postTelemetrySampleToFirebase(const TelemetrySample& sample) {
  if (WiFi.status() != WL_CONNECTED) return false;
  if (!ensureFirebaseAuthenticated()) return false;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;

  String url = String(FIREBASE_DATABASE_URL) + "/gates/" + GATE_MODULE_ID + "/latest.json?auth=" + firebaseIdToken;
  if (!http.begin(client, url)) return false;

  http.setTimeout(3000);
  http.addHeader("Content-Type", "application/json");

  JsonDocument doc;
  doc["gate_status"] = sample.gateStatus;
  doc["pir_motion"] = sample.pirMotion;
  doc["distance_cm"] = sample.distanceCm;
  doc["servo_angle"] = sample.servoAngle;
  doc["scan_status"] = sample.scanStatus;
  doc["obstacle_detected"] = sample.obstacleDetected;
  doc["buzzer_on"] = sample.buzzerOn;
  doc["red_led_on"] = sample.redLedOn;
  doc["green_led_on"] = sample.greenLedOn;
  doc["timestamp"] = sample.timestamp;

  String body;
  serializeJson(doc, body);
  int code = http.PUT(body);
  http.end();

  if (code == 401 || code == 403) {
    // Force token refresh on next attempt
    firebaseIdToken = "";
    return false;
  }
  return (code >= 200 && code < 300);
}

void flushRingBuffer() {
  while (bufCount > 0 && WiFi.status() == WL_CONNECTED) {
    if (!postTelemetrySampleToFirebase(ringBuffer[bufHead])) {
      break; // Stop flushing if network/auth fails
    }
    bufHead = (bufHead + 1) % RING_BUFFER_SIZE;
    bufCount--;
  }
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

  // Non-blocking Wi-Fi startup (local safety works immediately even if Wi-Fi is down)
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

  // 4. Local safety indicators (work 100% offline without Wi-Fi/Firebase)
  bool buzzerOn = obstacleDetected;
  bool redLedOn = obstacleDetected;
  bool greenLedOn = !obstacleDetected;

  digitalWrite(PIN_BUZZER, buzzerOn ? HIGH : LOW);
  digitalWrite(PIN_LED_RED, redLedOn ? HIGH : LOW);
  digitalWrite(PIN_LED_GREEN, greenLedOn ? HIGH : LOW);

  // 5. Wireless Wi-Fi synchronization + Firebase RTDB upload + ring-buffer recovery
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
    if (!postTelemetrySampleToFirebase(sample)) {
      pushToRingBuffer(sample);
    }
  }
}
