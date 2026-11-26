import { CameraSource, GateSensorState, TrainSimulationState, SystemAlert, DetectionEvent, SystemSettingsConfig } from '../types';

export const INITIAL_CAMERAS: CameraSource[] = [
  {
    id: 'CAM-01-PHONE',
    name: 'Signal Zone 4A - West Track',
    type: 'android_phone',
    deviceModel: 'Android Phone IP Stream (Pixel 7 Pro)',
    signalId: 'SIG-4A-W',
    trackZoneId: 'ZONE-A1',
    zoneName: 'Western Approach - km 12.4',
    status: 'ONLINE',
    streamFps: 30,
    resolution: '1920x1080 (1080p)',
    latencyMs: 42,
    lastDetectionTime: '2 mins ago',
    zoneStatus: 'HUMAN DETECTED',
    isSimulatedDetection: true,
    feedUrlPlaceholder: 'android-feed-mock',
    detectedObjects: [
      {
        id: 'det-01',
        category: 'human',
        label: 'Human / Track Worker',
        confidence: 0.94,
        x: 48,
        y: 42,
        width: 14,
        height: 38,
        trackClearanceMeters: 0.8,
        detectedAt: '2026-11-26 20:51:14'
      }
    ]
  },
  {
    id: 'CAM-02-WEBCAM',
    name: 'Signal Zone 7B - East Switch',
    type: 'laptop_webcam',
    deviceModel: 'Integrated HD Laptop Webcam (Logitech/Built-in)',
    signalId: 'SIG-7B-E',
    trackZoneId: 'ZONE-B2',
    zoneName: 'Central Junction Crossover - km 14.8',
    status: 'ONLINE',
    streamFps: 30,
    resolution: '1280x720 (720p)',
    latencyMs: 18,
    lastDetectionTime: '12 secs ago',
    zoneStatus: 'ANIMAL DETECTED',
    isSimulatedDetection: true,
    feedUrlPlaceholder: 'webcam-feed-mock',
    detectedObjects: [
      {
        id: 'det-02',
        category: 'animal',
        label: 'Stray Cattle / Bovine',
        confidence: 0.89,
        x: 28,
        y: 54,
        width: 26,
        height: 28,
        trackClearanceMeters: 0.4,
        detectedAt: '2026-11-26 20:53:40'
      }
    ]
  }
];

export const INITIAL_GATE_STATE: GateSensorState = {
  gateStatus: 'CLOSED',
  manualOverrideEnabled: true,
  lastGateChangeTime: '10 mins ago',
  pirMotionDetected: true,
  pirLastTriggerTime: '15 seconds ago',
  servoAngle: 72,
  servoDirection: 'CW',
  ultrasonicDistanceCm: 115,
  isObstaclePresent: true,
  crossingZoneStatus: 'OCCUPIED',
  detectedCrossingObstacles: [
    { angle: 68, distanceCm: 112, intensity: 0.9, timestamp: '20:54:10' },
    { angle: 72, distanceCm: 115, intensity: 0.95, timestamp: '20:54:15' },
    { angle: 76, distanceCm: 118, intensity: 0.88, timestamp: '20:54:20' }
  ],
  trainArrivalImminent: true,
  timeToSimulatedArrivalSec: 94
};

export const INITIAL_TRAIN_SIMULATION: TrainSimulationState = {
  isRunning: true,
  isPaused: false,
  trackLengthKm: 40.0,
  trainA: {
    id: 'TR-101',
    name: 'Express 12625 (Kerala Exp)',
    code: 'TR-A (Down)',
    direction: 'EASTBOUND',
    currentPositionKm: 8.5,
    speedKmh: 75,
    targetSpeedKmh: 75,
    brakingForceApplied: false,
    locomotiveType: 'WAP-7 Electric AC'
  },
  trainB: {
    id: 'TR-204',
    name: 'Superfast 12626 (Return Up)',
    code: 'TR-B (Up)',
    direction: 'WESTBOUND',
    currentPositionKm: 31.5,
    speedKmh: 68,
    targetSpeedKmh: 68,
    brakingForceApplied: false,
    locomotiveType: 'WAG-9 Heavy Freight'
  },
  separationDistanceKm: 23.0,
  timeToMeetSec: 579, // ~9.6 minutes
  riskLevel: 'SAFE',
  cautionThresholdKm: 15.0,
  dangerThresholdKm: 6.0,
  simulationSpeedMultiplier: 1
};

export const INITIAL_ALERTS: SystemAlert[] = [
  {
    id: 'ALT-1092',
    timestamp: '2026-11-26 20:53:40',
    sourceModule: 'TRACK_CAMERA',
    sourceName: 'Zone 7B (Laptop Webcam)',
    title: 'Animal Detected Near Track Rails',
    description: 'Simulated computer vision flagged cattle (confidence 89%) standing within 0.4m of running rail clearance envelope.',
    severity: 'critical',
    status: 'ACTIVE',
    recommendedAction: 'Trigger horn sequence on approaching TR-101 & notify Track Patrol Squad 4.'
  },
  {
    id: 'ALT-1091',
    timestamp: '2026-11-26 20:51:14',
    sourceModule: 'TRACK_CAMERA',
    sourceName: 'Zone 4A (Android Phone)',
    title: 'Human Detected in Live Clearance Zone',
    description: 'Person detected near track ballast. Track clearance 0.8m. Simulated AI detection confidence 94%.',
    severity: 'high',
    status: 'ACTIVE',
    recommendedAction: 'Issue acoustic warning signal at Signal 4A and dispatch gatekeeper inspection.'
  },
  {
    id: 'ALT-1090',
    timestamp: '2026-11-26 20:50:02',
    sourceModule: 'LEVEL_CROSSING',
    sourceName: 'Gate LC-24 (PIR + Ultrasonic)',
    title: 'Obstacle Still Occupying Closed Crossing Zone',
    description: 'Manual gate is CLOSED. PIR triggered motion. Ultrasonic scan on MG90S servo confirms obstacle at 72° / 115cm.',
    severity: 'critical',
    status: 'ACTIVE',
    recommendedAction: 'Hold outer distant signal SIG-OUT-24 at RED. Do not give train green line clear.'
  },
  {
    id: 'ALT-1088',
    timestamp: '2026-11-26 20:35:10',
    sourceModule: 'TRAIN_COLLISION',
    sourceName: 'Telemetry Simulation Engine',
    title: 'Speed Calibration Warning on TR-204',
    description: 'TR-204 simulated speed exceeded curve advisory by 4 km/h before automatic dampening.',
    severity: 'medium',
    status: 'RESOLVED',
    acknowledgedBy: 'Chief Controller Rajan',
    acknowledgedAt: '2026-11-26 20:36:00',
    resolvedAt: '2026-11-26 20:38:15',
    recommendedAction: 'Advisory speed target enforced.'
  },
  {
    id: 'ALT-1085',
    timestamp: '2026-11-26 20:12:45',
    sourceModule: 'LEVEL_CROSSING',
    sourceName: 'Gate LC-24 Ultrasonic Scanner',
    title: 'PIR Motion Sensor Transient Trigger',
    description: 'PIR HC-SR501 detected momentary vibration/flutter during gate closing sequence.',
    severity: 'low',
    status: 'RESOLVED',
    acknowledgedBy: 'Auto-Filter System',
    acknowledgedAt: '2026-11-26 20:13:00',
    resolvedAt: '2026-11-26 20:14:20',
    recommendedAction: 'No action needed; ultrasonic verification passed clear.'
  }
];

export const INITIAL_HISTORY: DetectionEvent[] = [
  {
    id: 'EVT-9941',
    timestamp: '2026-11-26 20:53:40',
    cameraOrSensorId: 'CAM-02-WEBCAM',
    location: 'Zone 7B Central Junction (km 14.8)',
    category: 'animal',
    confidence: 0.89,
    status: 'ANIMAL DETECTED',
    notes: 'Stray cattle grazing on outer ballast. Simulated bbox generated.',
    distanceOrClearance: '0.4 m to rail edge'
  },
  {
    id: 'EVT-9940',
    timestamp: '2026-11-26 20:51:14',
    cameraOrSensorId: 'CAM-01-PHONE',
    location: 'Zone 4A West Approach (km 12.4)',
    category: 'human',
    confidence: 0.94,
    status: 'HUMAN DETECTED',
    notes: 'Person walking along embankment without hi-vis uniform.',
    distanceOrClearance: '0.8 m to rail edge'
  },
  {
    id: 'EVT-9939',
    timestamp: '2026-11-26 20:50:02',
    cameraOrSensorId: 'HC-SR04-SERVO-01',
    location: 'Level Crossing LC-24',
    category: 'PROXIMITY_ALERT',
    confidence: 0.96,
    status: 'OBSTACLE DETECTED',
    notes: 'Ultrasonic echo detected 115cm at servo sweep 72 deg after PIR trip.',
    distanceOrClearance: '115 cm from scanner'
  },
  {
    id: 'EVT-9938',
    timestamp: '2026-11-26 20:44:22',
    cameraOrSensorId: 'CAM-01-PHONE',
    location: 'Zone 4A West Approach (km 12.4)',
    category: 'stationary_obstacle',
    confidence: 0.91,
    status: 'RESOLVED',
    notes: 'Fallen wooden log / sleeper piece cleared by track inspector.',
    distanceOrClearance: 'On track center (Cleared)'
  },
  {
    id: 'EVT-9937',
    timestamp: '2026-11-26 20:30:11',
    cameraOrSensorId: 'PIR-HC-SR501',
    location: 'Gate LC-24 Pedestrian Walk',
    category: 'MOTION_TRIGGER',
    confidence: 0.98,
    status: 'CLEARED',
    notes: 'Pedestrian crossed right before gate descent. Cleared in 6 seconds.',
    distanceOrClearance: 'Motion verified'
  },
  {
    id: 'EVT-9936',
    timestamp: '2026-11-26 20:15:05',
    cameraOrSensorId: 'CAM-02-WEBCAM',
    location: 'Zone 7B Central Junction (km 14.8)',
    category: 'track_debris',
    confidence: 0.82,
    status: 'RESOLVED',
    notes: 'Windblown tarpaulin sheet on side signal pole.',
    distanceOrClearance: '1.8 m clearance'
  },
  {
    id: 'EVT-9935',
    timestamp: '2026-11-26 19:58:40',
    cameraOrSensorId: 'CAM-01-PHONE',
    location: 'Zone 4A West Approach (km 12.4)',
    category: 'human',
    confidence: 0.95,
    status: 'RESOLVED',
    notes: 'Authorized lineworker with yellow vest performing point grease inspection.',
    distanceOrClearance: 'Trackside'
  }
];

export const INITIAL_SETTINGS: SystemSettingsConfig = {
  soundAlertsEnabled: true,
  autoAcknowledgeLowSeverity: false,
  simulationTickRateMs: 800,
  cautionDistanceThresholdKm: 15.0,
  dangerDistanceThresholdKm: 6.0,
  gateCheckingIntervalSec: 2,
  themeAccent: 'cyan',
  highContrastMode: false
};
