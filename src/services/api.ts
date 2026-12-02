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
  getSignals: () => request<SignalRecord[]>('/api/signals'),
  createSignal: (payload: Partial<SignalRecord>) =>
    request<SignalRecord>('/api/signals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSignal: (signalId: string, payload: Partial<SignalRecord>) =>
    request<SignalRecord>(`/api/signals/${encodeURIComponent(signalId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteSignal: (signalId: string) =>
    request<{ deleted: boolean }>(`/api/signals/${encodeURIComponent(signalId)}`, {
      method: 'DELETE',
    }),
  getSignalHistory: () =>
    request<SignalAssignmentHistory[]>('/api/signals/history'),
  getDevices: () => request<RegisteredDevice[]>('/api/devices'),
  revokeDevice: (deviceId: string) =>
    request<RegisteredDevice>(`/api/devices/${encodeURIComponent(deviceId)}/revoke`, {
      method: 'POST',
    }),
  getCameraSessions: () => request<CameraFeedSession[]>('/api/camera-sessions/active'),
  getCollisionAnalysis: () => request<CollisionAnalysisState>('/api/collision/analysis'),
  getGateTelemetry: () => request<GateTelemetryState>('/api/gate/latest'),
  getGateHistory: () => request<GateSensorHistoryEntry[]>('/api/gate/history'),
  getAlerts: () => request<SystemAlertRecord[]>('/api/alerts'),
  acknowledgeAlert: (alertId: string) =>
    request<SystemAlertRecord>(`/api/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
      method: 'POST',
    }),
};
