#include <Arduino.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>
#include "config.h"

#ifndef SERIAL_BAUDRATE
#define SERIAL_BAUDRATE 115200
#endif

#ifndef RADAR_STEP_DEG
#define RADAR_STEP_DEG 2
#endif

#ifndef RADAR_STEP_INTERVAL_MS
#define RADAR_STEP_INTERVAL_MS 35
#endif

Servo scanServo;

int currentServoAngle = SERVO_MIN_ANGLE;
int servoDir = 1;
unsigned long lastMotionTs = 0;
unsigned long lastServoStepTs = 0;
unsigned long lastTelemetryTs = 0;
bool hasRemoteGateCmd = false;
bool remoteGateClosed = false;
bool remoteCommandHoldActive = false;
bool lastPhysicalGateClosed = false;
String serialRxBuffer = "";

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

void emitJsonTelemetry(
  const String& gateStatus,
  bool pirMotion,
  float distanceCm,
  int servoAngle,
  const String& scanStatus,
  bool obstacleDetected,
  bool buzzerOn,
  bool redLedOn,
  bool greenLedOn,
  unsigned long uptimeMs
) {
  float clampedDist = distanceCm;
  if (clampedDist < 0.0f) clampedDist = 0.0f;
  if (clampedDist > 500.0f) clampedDist = 500.0f;
  int clampedAngle = servoAngle;
  if (clampedAngle < 0) clampedAngle = 0;
  if (clampedAngle > 180) clampedAngle = 180;

  JsonDocument doc;
  doc["gate_module_id"] = GATE_MODULE_ID;
  doc["gate_status"] = gateStatus;
  doc["pir_motion"] = pirMotion;
  doc["distance_cm"] = roundf(clampedDist * 100.0f) / 100.0f;
  doc["servo_angle"] = clampedAngle;
  doc["scan_status"] = scanStatus;
  doc["obstacle_detected"] = obstacleDetected;
  doc["buzzer_on"] = buzzerOn;
  doc["red_led_on"] = redLedOn;
  doc["green_led_on"] = greenLedOn;
  doc["timestamp"] = String("T+") + String(uptimeMs) + "ms";

  String jsonLine;
  serializeJson(doc, jsonLine);
  Serial.println(jsonLine);
}

void setup() {
  Serial.begin(SERIAL_BAUDRATE);
  delay(200);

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
  currentServoAngle = SERVO_MIN_ANGLE;
  scanServo.write(currentServoAngle);
  lastPhysicalGateClosed = (digitalRead(PIN_GATE_SWITCH) == LOW);
}

void applyGateCommand(const String& rawCmd) {
  String cmd = rawCmd;
  cmd.trim();
  cmd.toUpperCase();
  if (cmd == "OPEN") {
    hasRemoteGateCmd = true;
    remoteGateClosed = false;
    remoteCommandHoldActive = true;
    currentServoAngle = SERVO_MIN_ANGLE;
    scanServo.write(currentServoAngle);
    lastTelemetryTs = 0;
  } else if (cmd == "CLOSE") {
    hasRemoteGateCmd = true;
    remoteGateClosed = true;
    remoteCommandHoldActive = true;
    currentServoAngle = 90;
    scanServo.write(currentServoAngle);
    lastTelemetryTs = 0;
  } else if (cmd == "SCAN" || cmd == "RADAR") {
    hasRemoteGateCmd = false;
    remoteCommandHoldActive = false;
    lastTelemetryTs = 0;
  }
}

void processSerialCommands() {
  while (Serial.available() > 0) {
    char c = static_cast<char>(Serial.read());
    if (c == '\r') {
      continue;
    }
    if (c == '\n') {
      serialRxBuffer.trim();
      if (serialRxBuffer.length() > 0) {
        if (serialRxBuffer.startsWith("{")) {
          JsonDocument doc;
          if (!deserializeJson(doc, serialRxBuffer)) {
            const char* cmdVal = doc["command"] | "";
            if (cmdVal[0] != '\0') {
              applyGateCommand(String(cmdVal));
            }
          }
        } else {
          applyGateCommand(serialRxBuffer);
        }
      }
      serialRxBuffer = "";
    } else if (serialRxBuffer.length() < 256) {
      serialRxBuffer += c;
    }
  }
}

void loop() {
  unsigned long now = millis();
  processSerialCommands();

  // 1. Physical gate switch priority: any physical switch change overrides remote hold and resumes radar mode
  bool physicalGateClosed = (digitalRead(PIN_GATE_SWITCH) == LOW);
  if (physicalGateClosed != lastPhysicalGateClosed) {
    lastPhysicalGateClosed = physicalGateClosed;
    hasRemoteGateCmd = false;
    remoteCommandHoldActive = false;
    currentServoAngle = physicalGateClosed ? 90 : SERVO_MIN_ANGLE;
    scanServo.write(currentServoAngle);
    lastTelemetryTs = 0;
  }
  bool gateClosed = hasRemoteGateCmd ? remoteGateClosed : physicalGateClosed;
  String gateStatus = gateClosed ? "CLOSED" : "OPEN";

  // 2. Read PIR HC-SR501 motion sensor
  bool pirMotion = (digitalRead(PIN_PIR) == HIGH);
  if (pirMotion) {
    lastMotionTs = now;
  }

  // 3. Continuous non-blocking RADAR sweep (0 -> 180 -> 0) unless paused by a remote gate command
  bool scanningActive = !remoteCommandHoldActive;
  String scanStatus = scanningActive ? "SCANNING" : "IDLE";

  if (scanningActive && (now - lastServoStepTs >= RADAR_STEP_INTERVAL_MS)) {
    lastServoStepTs = now;
    currentServoAngle += (servoDir * RADAR_STEP_DEG);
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
  bool obstacleDetected = (scanningActive || gateClosed) && (distanceCm > 2.0f && distanceCm <= OBSTACLE_THRESHOLD_CM);

  // 4. Local safety indicators (work 100% independently without laptop or internet)
  bool buzzerOn = obstacleDetected;
  bool redLedOn = obstacleDetected;
  bool greenLedOn = !obstacleDetected;

  digitalWrite(PIN_BUZZER, buzzerOn ? HIGH : LOW);
  digitalWrite(PIN_LED_RED, redLedOn ? HIGH : LOW);
  digitalWrite(PIN_LED_GREEN, greenLedOn ? HIGH : LOW);

  // 5. Emit one JSON Line per interval over USB Serial
  if (now - lastTelemetryTs >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryTs = now;
    emitJsonTelemetry(
      gateStatus,
      pirMotion,
      distanceCm,
      currentServoAngle,
      scanStatus,
      obstacleDetected,
      buzzerOn,
      redLedOn,
      greenLedOn,
      now
    );
  }

  yield();
}
