import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  BackendConnectionStatus,
  SignalRecord,
  SignalAssignmentHistory,
  RegisteredDevice,
  CameraFeedSession,
  CollisionAnalysisState,
  GateTelemetryState,
  GateSensorHistoryEntry,
  SystemAlertRecord,
  SystemConfiguration,
  UserProfile,
} from '../types';
import { backendApi, API_BASE_URL, WS_BASE_URL, normalizeAlert } from '../services/api';
import { TelemetryWebSocketClient, TelemetryEvent } from '../services/ws';

const DEFAULT_CAMERA_SESSIONS: CameraFeedSession[] = [
  {
    slot: 'CAMERA_A',
    sessionId: null,
    deviceId: null,
    phoneName: null,
    signalId: null,
    monitoringDirection: null,
    connectionStatus: 'UNASSIGNED',
    streamStatus: 'DISCONNECTED',
    aiProcessingStatus: 'UNAVAILABLE',
    detectedObjects: [],
    lastReceivedFrameAt: null,
    lastHeartbeatAt: null,
    roiConfigured: false,
    calibrated: false,
  },
  {
    slot: 'CAMERA_B',
    sessionId: null,
    deviceId: null,
    phoneName: null,
    signalId: null,
    monitoringDirection: null,
    connectionStatus: 'UNASSIGNED',
    streamStatus: 'DISCONNECTED',
    aiProcessingStatus: 'UNAVAILABLE',
    detectedObjects: [],
    lastReceivedFrameAt: null,
    lastHeartbeatAt: null,
    roiConfigured: false,
    calibrated: false,
  },
];

const DEFAULT_COLLISION_STATE: CollisionAnalysisState = {
  riskAssessment: 'INSUFFICIENT DATA',
  potentialConflictInfo: 'Waiting for calibrated dual-camera train tracking and track geometry data from backend.',
  commonConflictPoint: null,
  estimatedTimeToConflictSec: null,
  dataFreshness: 'MISSING',
  lastEvaluatedAt: null,
  activeTrains: [],
  missingRequirements: [
    'Backend API connection',
    'Calibrated Camera A & Camera B train tracking',
    'Track geometry & route conflict mapping',
  ],
};

const DEFAULT_GATE_STATE: GateTelemetryState = {
  gateModuleId: 'ESP32-GATE-01',
  gateStatus: 'UNKNOWN',
  pirMotionDetected: null,
  ultrasonicDistanceCm: null,
  servoPositionDeg: null,
  servoScanStatus: 'OFFLINE',
  obstacleDetected: null,
  buzzerActive: null,
  redLedActive: null,
  greenLedActive: null,
  esp32WifiStatus: 'OFFLINE',
  lastSensorUpdate: null,
};

interface AppContextType {
  isSidebarCollapsed: boolean;
  setIsSidebarCollapsed: (collapsed: boolean) => void;
  backendStatus: BackendConnectionStatus;
  backendError: string | null;
  lastSystemUpdate: string | null;
  isRefreshing: boolean;
  refreshAllData: () => Promise<void>;

  currentUser: UserProfile | null;
  signals: SignalRecord[];
  signalHistory: SignalAssignmentHistory[];
  devices: RegisteredDevice[];
  cameraSessions: CameraFeedSession[];
  collisionAnalysis: CollisionAnalysisState;
  gateTelemetry: GateTelemetryState;
  gateHistory: GateSensorHistoryEntry[];
  alerts: SystemAlertRecord[];
  unacknowledgedAlertCount: number;
  config: SystemConfiguration;
  updateConfig: (partial: Partial<SystemConfiguration>) => void;

  createSignal: (payload: Partial<SignalRecord>) => Promise<{ ok: boolean; error?: string }>;
  toggleSignalEnabled: (signal: SignalRecord) => Promise<{ ok: boolean; error?: string }>;
  deleteSignal: (signalId: string) => Promise<{ ok: boolean; error?: string }>;
  revokeDevice: (deviceId: string) => Promise<{ ok: boolean; error?: string }>;
  acknowledgeAlert: (alertId: string) => Promise<{ ok: boolean; error?: string }>;
  playAlertBeep: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [backendStatus, setBackendStatus] = useState<BackendConnectionStatus>('CONNECTING');
  const [backendError, setBackendError] = useState<string | null>(null);
  const [lastSystemUpdate, setLastSystemUpdate] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [currentUser] = useState<UserProfile | null>(null);
  const [signals, setSignals] = useState<SignalRecord[]>([]);
  const [signalHistory, setSignalHistory] = useState<SignalAssignmentHistory[]>([]);
  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [cameraSessions, setCameraSessions] = useState<CameraFeedSession[]>(DEFAULT_CAMERA_SESSIONS);
  const [collisionAnalysis, setCollisionAnalysis] = useState<CollisionAnalysisState>(DEFAULT_COLLISION_STATE);
  const [gateTelemetry, setGateTelemetry] = useState<GateTelemetryState>(DEFAULT_GATE_STATE);
  const [gateHistory, setGateHistory] = useState<GateSensorHistoryEntry[]>([]);
  const [alerts, setAlerts] = useState<SystemAlertRecord[]>([]);

  const [config, setConfig] = useState<SystemConfiguration>({
    backendBaseUrl: API_BASE_URL,
    wsUrl: WS_BASE_URL,
    allowManualSignalRegistration: true,
    stationaryThresholdSec: 5,
    aiConfidenceThreshold: 0.55,
    gateObstacleThresholdCm: 120,
    audioAlertsEnabled: true,
  });

  const playAlertBeep = useCallback(() => {
    if (!config.audioAlertsEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // Ignore audio errors
    }
  }, [config.audioAlertsEnabled]);

  const refreshAllData = useCallback(async () => {
    setIsRefreshing(true);
    const health = await backendApi.health();
    if (!health.ok) {
      setBackendStatus('OFFLINE');
      setBackendError(health.error || 'Backend server is offline or unreachable.');
      setIsRefreshing(false);
      return;
    }

    setBackendStatus('CONNECTED');
    setBackendError(null);
    setLastSystemUpdate(new Date().toISOString());

    const [sigRes, histRes, devRes, camRes, colRes, gateRes, gateHistRes, alertRes] = await Promise.all([
      backendApi.getSignals(),
      backendApi.getSignalHistory(),
      backendApi.getDevices(),
      backendApi.getCameraSessions(),
      backendApi.getCollisionAnalysis(),
      backendApi.getGateTelemetry(),
      backendApi.getGateHistory(),
      backendApi.getAlerts(),
    ]);

    if (sigRes.ok && sigRes.data) setSignals(sigRes.data);
    if (histRes.ok && histRes.data) setSignalHistory(histRes.data);
    if (devRes.ok && devRes.data) setDevices(devRes.data);
    if (camRes.ok && camRes.data && camRes.data.length > 0) setCameraSessions(camRes.data);
    if (colRes.ok && colRes.data) setCollisionAnalysis(colRes.data);
    if (gateRes.ok && gateRes.data) setGateTelemetry(gateRes.data);
    if (gateHistRes.ok && gateHistRes.data) setGateHistory(gateHistRes.data);
    if (alertRes.ok && alertRes.data) setAlerts(alertRes.data);

    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    refreshAllData();

    let wasOffline = false;
    const wsClient = new TelemetryWebSocketClient(
      (status) => {
        if (status === 'CONNECTED') {
          setBackendStatus('CONNECTED');
          setBackendError(null);
          if (wasOffline) {
            wasOffline = false;
            refreshAllData();
          }
        } else if (status === 'OFFLINE' || status === 'ERROR') {
          wasOffline = true;
          setBackendStatus(status);
        }
      },
      (event: TelemetryEvent) => {
        setLastSystemUpdate(event.timestamp || new Date().toISOString());
        if (event.type === 'SIGNAL_UPDATED') {
          backendApi.getSignals().then((r) => r.ok && r.data && setSignals(r.data));
        } else if (event.type === 'DEVICE_HEARTBEAT') {
          backendApi.getDevices().then((r) => r.ok && r.data && setDevices(r.data));
        } else if (event.type === 'CAMERA_SESSION_UPDATED') {
          backendApi.getCameraSessions().then((r) => r.ok && r.data && setCameraSessions(r.data));
        } else if (event.type === 'TRACK_DETECTION' && event.payload) {
          const data = event.payload as {
            sessionId?: string;
            signalId?: string;
            detections?: CameraFeedSession['detectedObjects'];
          };
          setCameraSessions((prev) =>
            prev.map((cam) =>
              cam.sessionId === data.sessionId || (data.signalId && cam.signalId === data.signalId)
                ? {
                    ...cam,
                    aiProcessingStatus: 'ACTIVE',
                    detectedObjects: data.detections || [],
                    lastReceivedFrameAt: event.timestamp || new Date().toISOString(),
                  }
                : cam
            )
          );
        } else if (event.type === 'GATE_TELEMETRY' && event.payload) {
          setGateTelemetry(event.payload as GateTelemetryState);
          backendApi.getGateHistory().then((r) => r.ok && r.data && setGateHistory(r.data));
        } else if (event.type === 'COLLISION_ANALYSIS' && event.payload) {
          setCollisionAnalysis(event.payload as CollisionAnalysisState);
        } else if (event.type === 'ALERT_CREATED' && event.payload) {
          setAlerts((prev) => [normalizeAlert(event.payload as Record<string, unknown>), ...prev]);
          playAlertBeep();
        } else if (event.type === 'ALERT_ACKNOWLEDGED' && event.payload) {
          const acked = normalizeAlert(event.payload as Record<string, unknown>);
          setAlerts((prev) => prev.map((a) => (a.alertId === acked.alertId ? acked : a)));
        }
      }
    );

    wsClient.connect();
    const gatePollInterval = window.setInterval(() => {
      backendApi.getGateTelemetry().then((r) => {
        if (r.ok && r.data) {
          setGateTelemetry(r.data);
        }
      });
      backendApi.getGateHistory().then((r) => {
        if (r.ok && r.data) {
          setGateHistory(r.data);
        }
      });
    }, 5000);

    return () => {
      window.clearInterval(gatePollInterval);
      wsClient.disconnect();
    };
  }, [refreshAllData, playAlertBeep]);

  const updateConfig = (partial: Partial<SystemConfiguration>) => {
    setConfig((prev) => ({ ...prev, ...partial }));
  };

  const createSignal = async (payload: Partial<SignalRecord>) => {
    const res = await backendApi.createSignal(payload);
    if (res.ok && res.data) {
      setSignals((prev) => [res.data!, ...prev]);
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Failed to create signal' };
  };

  const toggleSignalEnabled = async (signal: SignalRecord) => {
    const res = await backendApi.updateSignal(signal.signalId, {
      isEnabled: !signal.isEnabled,
    });
    if (res.ok && res.data) {
      setSignals((prev) => prev.map((s) => (s.signalId === signal.signalId ? res.data! : s)));
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Failed to update signal' };
  };

  const deleteSignal = async (signalId: string) => {
    const res = await backendApi.deleteSignal(signalId);
    if (res.ok) {
      setSignals((prev) => prev.filter((s) => s.signalId !== signalId));
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Failed to delete signal' };
  };

  const revokeDevice = async (deviceId: string) => {
    const res = await backendApi.revokeDevice(deviceId);
    if (res.ok && res.data) {
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? res.data! : d)));
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Failed to revoke device' };
  };

  const acknowledgeAlert = async (alertId: string) => {
    const res = await backendApi.acknowledgeAlert(alertId);
    if (res.ok && res.data) {
      setAlerts((prev) => prev.map((a) => (a.alertId === alertId ? res.data! : a)));
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Failed to acknowledge alert' };
  };

  const unacknowledgedAlertCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <AppContext.Provider
      value={{
        isSidebarCollapsed,
        setIsSidebarCollapsed,
        backendStatus,
        backendError,
        lastSystemUpdate,
        isRefreshing,
        refreshAllData,
        currentUser,
        signals,
        signalHistory,
        devices,
        cameraSessions,
        collisionAnalysis,
        gateTelemetry,
        gateHistory,
        alerts,
        unacknowledgedAlertCount,
        config,
        updateConfig,
        createSignal,
        toggleSignalEnabled,
        deleteSignal,
        revokeDevice,
        acknowledgeAlert,
        playAlertBeep,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within an AppProvider');
  return ctx;
};
