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
