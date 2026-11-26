export type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export type TrackZoneStatus = 
  | 'SAFE' 
  | 'OBSTACLE DETECTED' 
  | 'HUMAN DETECTED' 
  | 'ANIMAL DETECTED' 
  | 'CAMERA OFFLINE';

export type ObjectCategory = 'human' | 'animal' | 'stationary_obstacle' | 'track_debris';

export interface BoundingBox {
  id: string;
  category: ObjectCategory;
  label: string;
  confidence: number; // 0 to 1 (simulated)
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  width: number; // percentage
  height: number; // percentage
  trackClearanceMeters: number;
  detectedAt: string;
}

export interface CameraSource {
  id: string;
  name: string;
  type: 'android_phone' | 'laptop_webcam' | 'ip_cctv';
  deviceModel: string;
  signalId: string;
  trackZoneId: string;
  zoneName: string;
  status: 'ONLINE' | 'OFFLINE' | 'DEGRADED';
  streamFps: number;
  resolution: string;
  latencyMs: number;
  lastDetectionTime: string;
  zoneStatus: TrackZoneStatus;
  detectedObjects: BoundingBox[];
  feedUrlPlaceholder: string;
  isSimulatedDetection: boolean;
}

export type GateStatus = 'OPEN' | 'CLOSED';
export type CrossingZoneStatus = 'CLEAR' | 'OCCUPIED' | 'CHECKING';

export interface GateSensorState {
  gateStatus: GateStatus;
  manualOverrideEnabled: boolean;
  lastGateChangeTime: string;
  pirMotionDetected: boolean;
  pirLastTriggerTime: string;
  servoAngle: number; // 0 to 180 degrees
  servoDirection: 'CW' | 'CCW'; // scanning back and forth
  ultrasonicDistanceCm: number; // e.g. 10 - 400cm
  isObstaclePresent: boolean;
  crossingZoneStatus: CrossingZoneStatus;
  detectedCrossingObstacles: {
    angle: number;
    distanceCm: number;
    intensity: number;
    timestamp: string;
  }[];
  trainArrivalImminent: boolean;
  timeToSimulatedArrivalSec: number;
}

export type CollisionRiskLevel = 'SAFE' | 'CAUTION' | 'COLLISION RISK';

export interface TrainState {
  id: string;
  name: string;
  code: string;
  direction: 'WESTBOUND' | 'EASTBOUND';
  currentPositionKm: number; // along a 50 km track segment
  speedKmh: number;
  targetSpeedKmh: number;
  brakingForceApplied: boolean;
  locomotiveType: string;
}

export interface TrainSimulationState {
  isRunning: boolean;
  isPaused: boolean;
  trackLengthKm: number;
  trainA: TrainState;
  trainB: TrainState;
  separationDistanceKm: number;
  timeToMeetSec: number;
  riskLevel: CollisionRiskLevel;
  cautionThresholdKm: number; // e.g. 15 km
  dangerThresholdKm: number;  // e.g. 5 km
  simulationSpeedMultiplier: number;
}

export interface SystemAlert {
  id: string;
  timestamp: string;
  sourceModule: 'TRACK_CAMERA' | 'LEVEL_CROSSING' | 'TRAIN_COLLISION' | 'SYSTEM';
  sourceName: string;
  title: string;
  description: string;
  severity: Severity;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  recommendedAction: string;
}

export interface DetectionEvent {
  id: string;
  timestamp: string;
  cameraOrSensorId: string;
  location: string;
  category: ObjectCategory | 'MOTION_TRIGGER' | 'PROXIMITY_ALERT';
  confidence: number;
  status: TrackZoneStatus | 'RESOLVED' | 'CLEARED';
  notes: string;
  snapshotUrl?: string;
  distanceOrClearance?: string;
}

export interface SystemSettingsConfig {
  soundAlertsEnabled: boolean;
  autoAcknowledgeLowSeverity: boolean;
  simulationTickRateMs: number;
  cautionDistanceThresholdKm: number;
  dangerDistanceThresholdKm: number;
  gateCheckingIntervalSec: number;
  themeAccent: 'cyan' | 'blue' | 'purple' | 'emerald';
  highContrastMode: boolean;
}
