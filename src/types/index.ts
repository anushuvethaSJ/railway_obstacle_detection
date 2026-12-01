export type BackendConnectionStatus = 'CONNECTED' | 'CONNECTING' | 'OFFLINE' | 'ERROR';

export type MonitoringDirection = 'DIRECTION_A' | 'DIRECTION_B' | 'BIDIRECTIONAL';

export type UserRole = 'admin' | 'operator' | 'viewer';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  canRegisterSignals: boolean;
  createdAt: string;
}

export interface SignalRecord {
  id: string;
  signalId: string;
  signalName: string;
  prototypeLocation: string;
  monitoringDirection: MonitoringDirection;
  isEnabled: boolean;
  registrationType: 'PREDEFINED' | 'MANUAL';
  assignmentStatus: 'AVAILABLE' | 'ASSIGNED' | 'DISABLED';
  assignedDeviceId: string | null;
  assignedDeviceName: string | null;
  status: 'ACTIVE' | 'IDLE' | 'OFFLINE' | 'DISABLED';
  createdAt: string;
  updatedAt: string;
}

export interface SignalAssignmentHistory {
  id: string;
  signalId: string;
  deviceId: string;
  deviceName: string;
  action: 'ASSIGNED' | 'RELEASED' | 'CREATED' | 'DISABLED' | 'ENABLED' | 'MANUAL_REGISTERED';
  performedBy: string;
  timestamp: string;
}

export type DeviceType = 'ANDROID_PHONE' | 'ESP32_GATE';
export type DeviceOnlineState = 'ONLINE' | 'OFFLINE' | 'STALE' | 'REVOKED';

export interface RegisteredDevice {
  id: string;
  deviceUid: string;
  deviceName: string;
  deviceType: DeviceType;
  platform: string;
  appVersion: string;
  assignedSignalId: string | null;
  onlineState: DeviceOnlineState;
  lastHeartbeat: string | null;
  activeSessionId: string | null;
  isRevoked: boolean;
  registeredAt: string;
}

export type StreamStatus = 'STREAMING' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR';
export type AiProcessingStatus = 'ACTIVE' | 'PAUSED' | 'UNAVAILABLE' | 'ERROR';

export interface DetectedObjectRecord {
  trackingId: string;
  className: string;
  confidence: number;
  classification: 'STATIONARY' | 'MOVING' | 'UNKNOWN';
  stationaryDurationSec: number;
  inTrackRoi: boolean;
  bbox: [number, number, number, number];
  detectedAt: string;
}

export interface CameraFeedSession {
  slot: 'CAMERA_A' | 'CAMERA_B';
  sessionId: string | null;
  deviceId: string | null;
  phoneName: string | null;
  signalId: string | null;
  monitoringDirection: MonitoringDirection | null;
  connectionStatus: DeviceOnlineState | 'UNASSIGNED';
  streamStatus: StreamStatus;
  aiProcessingStatus: AiProcessingStatus;
  detectedObjects: DetectedObjectRecord[];
  lastReceivedFrameAt: string | null;
  lastHeartbeatAt: string | null;
  roiConfigured: boolean;
  calibrated: boolean;
}

export type CollisionRiskAssessment =
  | 'NORMAL'
  | 'POTENTIAL CONFLICT'
  | 'HIGH PROTOTYPE RISK'
  | 'INSUFFICIENT DATA';

export interface TrainTrackingRecord {
  trainTrackingId: string;
  cameraSource: 'CAMERA_A' | 'CAMERA_B';
  signalId: string;
  assignedTrack: string;
  estimatedDirection: string;
  estimatedSpeedKmh: number | null;
  isCalibrated: boolean;
  detectionConfidence: number;
  detectedAt: string;
}

export interface CollisionAnalysisState {
  riskAssessment: CollisionRiskAssessment;
  potentialConflictInfo: string;
  commonConflictPoint: string | null;
  estimatedTimeToConflictSec: number | null;
  dataFreshness: 'FRESH' | 'STALE' | 'MISSING';
  lastEvaluatedAt: string | null;
  activeTrains: TrainTrackingRecord[];
  missingRequirements: string[];
}

export type GateStatus = 'OPEN' | 'CLOSED' | 'UNKNOWN';
export type ServoScanStatus = 'IDLE' | 'SCANNING' | 'FAULT' | 'OFFLINE';

export interface GateTelemetryState {
  gateModuleId: string;
  gateStatus: GateStatus;
  pirMotionDetected: boolean | null;
  ultrasonicDistanceCm: number | null;
  servoPositionDeg: number | null;
  servoScanStatus: ServoScanStatus;
  obstacleDetected: boolean | null;
  buzzerActive: boolean | null;
  redLedActive: boolean | null;
  greenLedActive: boolean | null;
  esp32WifiStatus: 'ONLINE' | 'OFFLINE' | 'STALE';
  lastSensorUpdate: string | null;
}

export interface GateSensorHistoryEntry {
  id: string;
  gateModuleId: string;
  pirMotion: boolean;
  ultrasonicCm: number;
  servoAngle: number;
  obstacleDetected: boolean;
  recordedAt: string;
}

export type AlertCategory =
  | 'HUMAN_DETECTION'
  | 'ANIMAL_DETECTION'
  | 'STATIONARY_OBSTACLE'
  | 'TRAIN_TRACKING'
  | 'POTENTIAL_CONFLICT'
  | 'GATE_MOTION'
  | 'GATE_OBSTACLE'
  | 'DEVICE_DISCONNECTION'
  | 'SENSOR_FAILURE';

export type AlertSeverity = 'info' | 'warning' | 'high' | 'critical';

export interface SystemAlertRecord {
  id: string;
  alertId: string;
  category: AlertCategory;
  sourceDevice: string;
  signalId: string | null;
  severity: AlertSeverity;
  description: string;
  timestamp: string;
  acknowledged: boolean;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  supportingData: Record<string, unknown> | null;
}

export interface SystemConfiguration {
  backendBaseUrl: string;
  wsUrl: string;
  allowManualSignalRegistration: boolean;
  stationaryThresholdSec: number;
  aiConfidenceThreshold: number;
  gateObstacleThresholdCm: number;
  audioAlertsEnabled: boolean;
}
