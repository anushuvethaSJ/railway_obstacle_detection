import {
  SignalRecord,
  SignalAssignmentHistory,
  RegisteredDevice,
  CameraFeedSession,
  CollisionAnalysisState,
  GateTelemetryState,
  GateSensorHistoryEntry,
  SystemAlertRecord,
} from '../types';

const DEFAULT_RENDER_BACKEND_URL = 'https://railway-obstacle-detection.onrender.com';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_RENDER_BACKEND_URL
).replace(/\/+$/, '');

export const WS_BASE_URL =
  import.meta.env.VITE_WS_URL ||
  `${API_BASE_URL.replace(/^http/i, 'ws')}/ws/telemetry`;

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

type RawRecord = Record<string, any>;

function normalizeSignal(r: RawRecord): SignalRecord {
  return {
    id: String(r.id ?? ''),
    signalId: String(r.signalId ?? r.signal_id ?? ''),
    signalName: String(r.signalName ?? r.signal_name ?? ''),
    prototypeLocation: String(r.prototypeLocation ?? r.prototype_location ?? ''),
    monitoringDirection: (r.monitoringDirection ?? r.monitoring_direction ?? 'DIRECTION_A') as SignalRecord['monitoringDirection'],
    isEnabled: Boolean(r.isEnabled ?? r.is_enabled ?? true),
    registrationType: (r.registrationType ?? r.registration_type ?? 'PREDEFINED') as SignalRecord['registrationType'],
    assignmentStatus: (r.assignmentStatus ?? r.assignment_status ?? 'AVAILABLE') as SignalRecord['assignmentStatus'],
    assignedDeviceId: r.assignedDeviceId ?? r.assigned_device_id ?? null,
    assignedDeviceName: r.assignedDeviceName ?? r.assigned_device_name ?? null,
    status: (r.status ?? 'IDLE') as SignalRecord['status'],
    createdAt: String(r.createdAt ?? r.created_at ?? ''),
    updatedAt: String(r.updatedAt ?? r.updated_at ?? ''),
  };
}

function normalizeSignalHistory(r: RawRecord): SignalAssignmentHistory {
  return {
    id: String(r.id ?? ''),
    signalId: String(r.signalId ?? r.signal_id ?? ''),
    deviceId: String(r.deviceId ?? r.device_id ?? ''),
    deviceName: String(r.deviceName ?? r.device_name ?? 'SYSTEM'),
    action: (r.action ?? 'CREATED') as SignalAssignmentHistory['action'],
    performedBy: String(r.performedBy ?? r.performed_by ?? 'SYSTEM'),
    timestamp: String(r.timestamp ?? ''),
  };
}

function normalizeDevice(r: RawRecord): RegisteredDevice {
  return {
    id: String(r.id ?? ''),
    deviceUid: String(r.deviceUid ?? r.device_uid ?? ''),
    deviceName: String(r.deviceName ?? r.device_name ?? ''),
    deviceType: (r.deviceType ?? r.device_type ?? 'ANDROID_PHONE') as RegisteredDevice['deviceType'],
    platform: String(r.platform ?? ''),
    appVersion: String(r.appVersion ?? r.app_version ?? '1.0.0'),
    assignedSignalId: r.assignedSignalId ?? r.assigned_signal_id ?? null,
    onlineState: (r.onlineState ?? r.online_state ?? 'OFFLINE') as RegisteredDevice['onlineState'],
    lastHeartbeat: r.lastHeartbeat ?? r.last_heartbeat ?? null,
    activeSessionId: r.activeSessionId ?? r.active_session_id ?? null,
    isRevoked: Boolean(r.isRevoked ?? r.is_revoked ?? false),
    registeredAt: String(r.registeredAt ?? r.registered_at ?? ''),
  };
}

function normalizeGateTelemetry(r: RawRecord): GateTelemetryState {
  return {
    gateModuleId: String(r.gateModuleId ?? r.gate_module_id ?? 'ESP32-GATE-01'),
    gateStatus: (r.gateStatus ?? r.gate_status ?? 'UNKNOWN') as GateTelemetryState['gateStatus'],
    pirMotionDetected: r.pirMotionDetected ?? r.pir_motion ?? null,
    ultrasonicDistanceCm:
      r.ultrasonicDistanceCm !== undefined
        ? r.ultrasonicDistanceCm
        : r.ultrasonic_cm !== undefined && r.ultrasonic_cm !== null
        ? Number(r.ultrasonic_cm)
        : null,
    servoPositionDeg: r.servoPositionDeg ?? r.servo_angle ?? null,
    servoScanStatus: (r.servoScanStatus ?? r.servo_scan_status ?? 'OFFLINE') as GateTelemetryState['servoScanStatus'],
    obstacleDetected: r.obstacleDetected ?? r.obstacle_detected ?? null,
    buzzerActive: r.buzzerActive ?? r.buzzer_active ?? null,
    redLedActive: r.redLedActive ?? r.red_led_active ?? null,
    greenLedActive: r.greenLedActive ?? r.green_led_active ?? null,
    esp32WifiStatus: (r.esp32WifiStatus ?? r.wifi_status ?? 'OFFLINE') as GateTelemetryState['esp32WifiStatus'],
    lastSensorUpdate: r.lastSensorUpdate ?? r.recorded_at ?? null,
  };
}

function normalizeGateHistory(r: RawRecord): GateSensorHistoryEntry {
  return {
    id: String(r.id ?? ''),
    gateModuleId: String(r.gateModuleId ?? r.gate_module_id ?? r.gate_device_id ?? 'ESP32-GATE-01'),
    pirMotion: Boolean(r.pirMotion ?? r.pir_motion ?? false),
    ultrasonicCm: Number(r.ultrasonicCm ?? r.ultrasonic_cm ?? 0),
    servoAngle: Number(r.servoAngle ?? r.servo_angle ?? 0),
    obstacleDetected: Boolean(r.obstacleDetected ?? r.obstacle_detected ?? false),
    recordedAt: String(r.recordedAt ?? r.recorded_at ?? ''),
  };
}

export function normalizeAlert(r: RawRecord): SystemAlertRecord {
  return {
    id: String(r.id ?? ''),
    alertId: String(r.alertId ?? r.alert_id ?? ''),
    category: (r.category ?? 'STATIONARY_OBSTACLE') as SystemAlertRecord['category'],
    sourceDevice: String(r.sourceDevice ?? r.source_device ?? ''),
    signalId: r.signalId ?? r.signal_id ?? null,
    severity: (r.severity ?? 'info') as SystemAlertRecord['severity'],
    description: String(r.description ?? ''),
    timestamp: String(r.timestamp ?? ''),
    acknowledged: Boolean(r.acknowledged ?? false),
    acknowledgedBy: r.acknowledgedBy ?? r.acknowledged_by ?? null,
    acknowledgedAt: r.acknowledgedAt ?? r.acknowledged_at ?? null,
    supportingData: r.supportingData ?? r.supporting_data ?? null,
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const token = localStorage.getItem('railmonitor_token');
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      return { ok: false, error: text || `HTTP ${res.status}` };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Backend unreachable',
    };
  }
}

export const backendApi = {
  health: () => request<{ status: string; timestamp: string }>('/health'),
  getSignals: async (): Promise<ApiResult<SignalRecord[]>> => {
    const res = await request<RawRecord[]>('/api/signals');
    return res.ok && res.data ? { ok: true, data: res.data.map(normalizeSignal) } : (res as ApiResult<SignalRecord[]>);
  },
  createSignal: async (payload: Partial<SignalRecord>): Promise<ApiResult<SignalRecord>> => {
    const body = {
      signal_id: payload.signalId,
      signal_name: payload.signalName,
      prototype_location: payload.prototypeLocation,
      monitoring_direction: payload.monitoringDirection,
      is_enabled: payload.isEnabled ?? true,
    };
    const res = await request<RawRecord>('/api/signals', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.ok && res.data ? { ok: true, data: normalizeSignal(res.data) } : (res as ApiResult<SignalRecord>);
  },
  updateSignal: async (signalId: string, payload: Partial<SignalRecord>): Promise<ApiResult<SignalRecord>> => {
    const body: RawRecord = {};
    if (payload.signalName !== undefined) body.signal_name = payload.signalName;
    if (payload.prototypeLocation !== undefined) body.prototype_location = payload.prototypeLocation;
    if (payload.monitoringDirection !== undefined) body.monitoring_direction = payload.monitoringDirection;
    if (payload.isEnabled !== undefined) body.is_enabled = payload.isEnabled;

    const res = await request<RawRecord>(`/api/signals/${encodeURIComponent(signalId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return res.ok && res.data ? { ok: true, data: normalizeSignal(res.data) } : (res as ApiResult<SignalRecord>);
  },
  deleteSignal: (signalId: string) =>
    request<{ deleted: boolean }>(`/api/signals/${encodeURIComponent(signalId)}`, {
      method: 'DELETE',
    }),
  getSignalHistory: async (): Promise<ApiResult<SignalAssignmentHistory[]>> => {
    const res = await request<RawRecord[]>('/api/signals/history');
    return res.ok && res.data ? { ok: true, data: res.data.map(normalizeSignalHistory) } : (res as ApiResult<SignalAssignmentHistory[]>);
  },
  getDevices: async (): Promise<ApiResult<RegisteredDevice[]>> => {
    const res = await request<RawRecord[]>('/api/devices');
    return res.ok && res.data ? { ok: true, data: res.data.map(normalizeDevice) } : (res as ApiResult<RegisteredDevice[]>);
  },
  revokeDevice: async (deviceId: string): Promise<ApiResult<RegisteredDevice>> => {
    const res = await request<RawRecord>(`/api/devices/${encodeURIComponent(deviceId)}/revoke`, {
      method: 'POST',
    });
    return res.ok && res.data ? { ok: true, data: normalizeDevice(res.data) } : (res as ApiResult<RegisteredDevice>);
  },
  getCameraSessions: () => request<CameraFeedSession[]>('/api/camera-sessions/active'),
  getCollisionAnalysis: () => request<CollisionAnalysisState>('/api/collision/analysis'),
  getGateTelemetry: async (): Promise<ApiResult<GateTelemetryState>> => {
    const res = await request<RawRecord>('/api/gate/latest');
    return res.ok && res.data ? { ok: true, data: normalizeGateTelemetry(res.data) } : (res as ApiResult<GateTelemetryState>);
  },
  getGateHistory: async (): Promise<ApiResult<GateSensorHistoryEntry[]>> => {
    const res = await request<RawRecord[]>('/api/gate/history');
    return res.ok && res.data ? { ok: true, data: res.data.map(normalizeGateHistory) } : (res as ApiResult<GateSensorHistoryEntry[]>);
  },
  sendGateCommand: async (
    gateModuleId: string,
    command: 'OPEN' | 'CLOSE'
  ): Promise<ApiResult<{ status: string; gate_module_id: string; command: string; queued_at: string }>> => {
    return request('/api/gate/command', {
      method: 'POST',
      body: JSON.stringify({ gate_module_id: gateModuleId, command }),
    });
  },
  getAlerts: async (): Promise<ApiResult<SystemAlertRecord[]>> => {
    const res = await request<RawRecord[]>('/api/alerts');
    return res.ok && res.data ? { ok: true, data: res.data.map(normalizeAlert) } : (res as ApiResult<SystemAlertRecord[]>);
  },
  acknowledgeAlert: async (alertId: string): Promise<ApiResult<SystemAlertRecord>> => {
    const res = await request<RawRecord>(`/api/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
      method: 'POST',
    });
    return res.ok && res.data ? { ok: true, data: normalizeAlert(res.data) } : (res as ApiResult<SystemAlertRecord>);
  },
  getAiStatus: async (overrideBaseUrl?: string) => {
    const base = (overrideBaseUrl || API_BASE_URL).replace(/\/+$/, '');
    try {
      const res = await fetch(`${base}/api/ai/status`);
      if (!res.ok) {
        const text = await res.text().catch(() => res.statusText);
        return { ok: false as const, error: text || `HTTP ${res.status}` };
      }
      const data = (await res.json()) as { enabled: boolean; model: string; error?: string | null };
      return { ok: true as const, data };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Backend unreachable',
      };
    }
  },
  detectFrame: async (
    payload: {
      session_id: string;
      signal_id: string;
      image_base64: string;
      roi_points?: Array<[number, number]> | null;
    },
    overrideBaseUrl?: string
  ) => {
    const base = (overrideBaseUrl || API_BASE_URL).replace(/\/+$/, '');
    try {
      const res = await fetch(`${base}/api/ai/detect-frame`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => res.statusText);
        return { ok: false as const, error: text || `HTTP ${res.status}` };
      }
      const data = (await res.json()) as {
        inferenceRan: boolean;
        sessionId: string;
        signalId: string;
        timestamp: string;
        frameWidth: number;
        frameHeight: number;
        roiConfigured: boolean;
        detections: Array<{
          trackingId: string;
          className: string;
          category: string;
          confidence: number;
          classification: 'STATIONARY' | 'MOVING' | 'UNKNOWN';
          stationaryDurationSec: number;
          inTrackRoi: boolean;
          bbox: [number, number, number, number];
          detectedAt: string;
        }>;
        obstacleDetected: boolean;
      };
      return { ok: true as const, data };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Backend unreachable',
      };
    }
  },
  resetAiBaseline: async (sessionId: string, overrideBaseUrl?: string) => {
    const base = (overrideBaseUrl || API_BASE_URL).replace(/\/+$/, '');
    try {
      const res = await fetch(`${base}/api/ai/reset-baseline/${encodeURIComponent(sessionId)}`, {
        method: 'POST',
      });
      return { ok: res.ok };
    } catch {
      return { ok: false };
    }
  },
};
