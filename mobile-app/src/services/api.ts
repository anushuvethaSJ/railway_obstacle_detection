import { CameraSlot, CameraSessionInfo, MonitoringDirection, SignalItem } from '../types';
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://railway-obstacle-detection.onrender.com';
export interface MobileApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function request<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {}
): Promise<MobileApiResult<T>> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  try {
    const res = await fetch(`${cleanBase}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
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
      error: err instanceof Error ? err.message : 'Network unavailable',
    };
  }
}

export const mobileApi = {
  health: (baseUrl: string) =>
    request<{ status: string; timestamp: string }>(baseUrl, '/health'),

  registerDevice: (
    baseUrl: string,
    payload: {
      device_uid: string;
      device_name: string;
      device_type: 'ANDROID_PHONE';
      platform: string;
      app_version: string;
    }
  ) =>
    request<{ device_id: string; device_uid: string; device_token: string }>(
      baseUrl,
      '/api/devices/register',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  sendHeartbeat: (baseUrl: string, deviceUid: string, deviceToken: string) =>
    request<{ status: string; timestamp: string }>(baseUrl, '/api/devices/heartbeat', {
      method: 'POST',
      headers: {
        'X-Device-Uid': deviceUid,
        'X-Device-Token': deviceToken,
      },
    }),

  getSignals: (baseUrl: string) => request<SignalItem[]>(baseUrl, '/api/signals'),

  assignSignal: (baseUrl: string, signalId: string, deviceUid: string, deviceToken: string) =>
    request<SignalItem>(baseUrl, `/api/signals/${encodeURIComponent(signalId)}/assign`, {
      method: 'POST',
      headers: {
        'X-Device-Uid': deviceUid,
        'X-Device-Token': deviceToken,
      },
    }),

  releaseSignal: (baseUrl: string, signalId: string, deviceUid: string, deviceToken: string) =>
    request<SignalItem>(baseUrl, `/api/signals/${encodeURIComponent(signalId)}/release`, {
      method: 'POST',
      headers: {
        'X-Device-Uid': deviceUid,
        'X-Device-Token': deviceToken,
      },
    }),

  registerManualSignal: (
    baseUrl: string,
    operatorJwt: string,
    payload: {
      signal_id: string;
      signal_name: string;
      prototype_location: string;
      monitoring_direction: MonitoringDirection;
    }
  ) =>
    request<SignalItem>(baseUrl, '/api/signals/manual', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${operatorJwt}`,
      },
      body: JSON.stringify(payload),
    }),

  startCameraSession: (
    baseUrl: string,
    deviceUid: string,
    deviceToken: string,
    payload: {
      slot: CameraSlot;
      signal_id: string;
      monitoring_direction: MonitoringDirection;
    }
  ) =>
    request<CameraSessionInfo>(baseUrl, '/api/camera-sessions/start', {
      method: 'POST',
      headers: {
        'X-Device-Uid': deviceUid,
        'X-Device-Token': deviceToken,
      },
      body: JSON.stringify(payload),
    }),

  stopCameraSession: (
    baseUrl: string,
    sessionId: string,
    deviceUid: string,
    deviceToken: string
  ) =>
    request<CameraSessionInfo>(baseUrl, `/api/camera-sessions/${encodeURIComponent(sessionId)}/stop`, {
      method: 'POST',
      headers: {
        'X-Device-Uid': deviceUid,
        'X-Device-Token': deviceToken,
      },
    }),
};
