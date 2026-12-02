#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>
#include <time.h>
#include "config.h"

#define HEARTBEAT_LOG_INTERVAL_MS 10000UL
#define WIFI_RETRY_INTERVAL_MS 10000UL
#define AUTH_RETRY_INTERVAL_MS 10000UL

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
unsigned long lastHeartbeatLogTs = 0;
unsigned long lastWifiAttemptTs = 0;
bool wasWifiConnected = false;

// Firebase Auth state (kept in RAM, refreshed automatically before expiry; never logged)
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

void logLine(const char* tag, const String& msg) {
  Serial.printf("[%lu ms | %s] [%s] %s\n", millis(), getIsoTimestamp().c_str(), tag, msg.c_str());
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
  client.setHandshakeTimeout(5);

  HTTPClient http;
  String url = String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + FIREBASE_API_KEY;
  if (!http.begin(client, url)) {
    logLine("AUTH", "Failed to initialize HTTPS client for sign-in.");
    return false;
  }

  http.setConnectTimeout(3500);
  http.setTimeout(3500);
  http.addHeader("Content-Type", "application/json");

  JsonDocument reqDoc;
  reqDoc["email"] = FIREBASE_AUTH_EMAIL;
  reqDoc["password"] = FIREBASE_AUTH_PASSWORD;
  reqDoc["returnSecureToken"] = true;

  String body;
  serializeJson(reqDoc, body);

  logLine("AUTH", "Signing in to Firebase Auth...");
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
        firebaseTokenExpiresInMs = (expSec > 300UL ? (expSec - 300UL) : expSec) * 1000UL;
        firebaseTokenAcquiredMs = millis();
        ok = true;
        logLine("AUTH", "Firebase Auth sign-in succeeded (expiresIn=" + String(expSec) + "s).");
      } else {
        logLine("AUTH", "Firebase Auth response missing token.");
      }
    } else {
      logLine("AUTH", "Failed to parse Firebase Auth JSON response.");
    }
  } else {
    logLine("AUTH", "Firebase Auth sign-in failed: HTTP " + String(code) + " (" + http.errorToString(code) + ")");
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
  client.setHandshakeTimeout(5);

  HTTPClient http;
  String url = String("https://securetoken.googleapis.com/v1/token?key=") + FIREBASE_API_KEY;
  if (!http.begin(client, url)) {
    logLine("AUTH", "Failed to initialize HTTPS client for token refresh.");
    return false;
  }

  http.setConnectTimeout(3500);
  http.setTimeout(3500);
  http.addHeader("Content-Type", "application/x-www-form-urlencoded");

  String body = String("grant_type=refresh_token&refresh_token=") + firebaseRefreshToken;
  logLine("AUTH", "Refreshing Firebase ID token...");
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
        logLine("AUTH", "Firebase token refresh succeeded.");
      }
    }
  } else {
    logLine("AUTH", "Firebase token refresh failed: HTTP " + String(code) + " (" + http.errorToString(code) + ")");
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

  if (now - lastAuthAttemptTs < AUTH_RETRY_INTERVAL_MS) return false;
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
  client.setHandshakeTimeout(5);

  HTTPClient http;
  String url = String(FIREBASE_DATABASE_URL) + "/gates/" + GATE_MODULE_ID + "/latest.json?auth=" + firebaseIdToken;
  if (!http.begin(client, url)) {
    logLine("RTDB", "Failed to initialize HTTPS client for RTDB write.");
    return false;
  }

  http.setConnectTimeout(3000);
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

  logLine("RTDB", "PUT /gates/" + String(GATE_MODULE_ID) + "/latest.json ...");
  int code = http.PUT(body);
  if (code >= 200 && code < 300) {
    logLine("RTDB", "Write OK (HTTP " + String(code) + ")");
  } else {
    logLine("RTDB", "Write FAILED: HTTP " + String(code) + " (" + http.errorToString(code) + ")");
  }
  http.end();

  if (code == 401 || code == 403) {
    firebaseIdToken = "";
    return false;
  }
  return (code >= 200 && code < 300);
}

void flushOneBufferedSample() {
  // Flush at most 1 sample per telemetry tick so the sensor/servo loop never stalls
  if (bufCount > 0 && WiFi.status() == WL_CONNECTED) {
    if (postTelemetrySampleToFirebase(ringBuffer[bufHead])) {
      bufHead = (bufHead + 1) % RING_BUFFER_SIZE;
      bufCount--;
      logLine("BUFFER", "Flushed buffered sample; remaining=" + String(bufCount));
    }
  }
}

void ensureWifiConnected() {
  bool connected = (WiFi.status() == WL_CONNECTED);
  if (connected) {
    if (!wasWifiConnected) {
      wasWifiConnected = true;
      logLine("WIFI", "Connected! IP=" + WiFi.localIP().toString() + " RSSI=" + String(WiFi.RSSI()) + " dBm");
    }
    return;
  }

  if (wasWifiConnected) {
    wasWifiConnected = false;
    logLine("WIFI", "Disconnected from Wi-Fi.");
  }

  unsigned long now = millis();
  if (now - lastWifiAttemptTs < WIFI_RETRY_INTERVAL_MS) return;
  lastWifiAttemptTs = now;
  logLine("WIFI", "Reconnecting to Wi-Fi SSID: " + String(WIFI_SSID));
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

void setup() {
  Serial.begin(115200);
  delay(250);
  Serial.println();
  logLine("BOOT", "Railway Monitor ESP32 starting (Gate=" + String(GATE_MODULE_ID) + ")...");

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
  logLine("BOOT", "GPIO pins and servo initialized.");

  // Non-blocking Wi-Fi startup (local safety works immediately even if Wi-Fi is down)
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  lastWifiAttemptTs = millis();
  logLine("WIFI", "Connecting to Wi-Fi SSID: " + String(WIFI_SSID));

  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  logLine("BOOT", "NTP time sync requested.");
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

  // 5. Wireless Wi-Fi synchronization + Firebase RTDB upload + non-blocking buffer recovery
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

    logLine(
      "SENSORS",
      "gate=" + gateStatus +
      " pir=" + String(pirMotion ? 1 : 0) +
      " dist=" + String(distanceCm, 1) + "cm" +
      " servo=" + String(currentServoAngle) + "deg(" + scanStatus + ")" +
      " obstacle=" + String(obstacleDetected ? "YES" : "NO") +
      " buzzer=" + String(buzzerOn ? "ON" : "OFF")
    );

    if (bufCount > 0) {
      flushOneBufferedSample();
    }
    if (!postTelemetrySampleToFirebase(sample)) {
      pushToRingBuffer(sample);
      logLine("BUFFER", "Queued sample offline; buffered=" + String(bufCount));
    }
  }

  if (now - lastHeartbeatLogTs >= HEARTBEAT_LOG_INTERVAL_MS) {
    lastHeartbeatLogTs = now;
    logLine(
      "HEARTBEAT",
      "wifi=" + String(WiFi.status() == WL_CONNECTED ? "OK" : "DOWN") +
      " rssi=" + String(WiFi.RSSI()) + "dBm" +
      " heap=" + String(ESP.getFreeHeap()) + "B" +
      " buffered=" + String(bufCount)
    );
  }

  yield();
}
