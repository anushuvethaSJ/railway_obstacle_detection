export type MonitoringDirection = 'DIRECTION_A' | 'DIRECTION_B' | 'BIDIRECTIONAL';
export type CameraSlot = 'CAMERA_A' | 'CAMERA_B';

export interface SignalItem {
  id: string;
  signal_id: string;
  signal_name: string;
  prototype_location: string;
  monitoring_direction: MonitoringDirection;
  is_enabled: boolean;
  registration_type: 'PREDEFINED' | 'MANUAL';
  assignment_status: 'AVAILABLE' | 'ASSIGNED' | 'DISABLED';
  assigned_device_id: string | null;
  status: string;
}

export interface CameraSessionInfo {
  id: string;
  slot: CameraSlot;
  signal_id: string;
  monitoring_direction: MonitoringDirection;
  stream_status: 'STREAMING' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR';
  started_at: string;
}

export interface FirebaseGateTelemetry {
  gate_status: string;
  pir_motion: boolean;
  distance_cm: number;
  servo_angle: number;
  scan_status: string;
  obstacle_detected: boolean;
  buzzer_on: boolean;
  red_led_on: boolean;
  green_led_on: boolean;
  timestamp: string;
}

export type FirebaseConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'AUTH_REQUIRED'
  | 'ERROR';
