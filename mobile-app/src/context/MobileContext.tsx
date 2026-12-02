import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as Device from 'expo-device';
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import {
  CameraSlot,
  CameraSessionInfo,
  FirebaseConnectionStatus,
  FirebaseGateTelemetry,
  MonitoringDirection,
  SignalItem,
} from '../types';
import { mobileApi } from '../services/api';
import { secureStorage } from '../services/storage';
import { MobileWebRtcPublisher } from '../services/webrtc';
import {
  observeFirebaseAuth,
  signInFirebase as firebaseSignIn,
  signOutFirebase as firebaseSignOut,
  subscribeToGateTelemetry,
} from '../services/firebase';

const DEFAULT_BACKEND_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://railway-obstacle-detection.onrender.com';
const DEFAULT_GATE_MODULE_ID =
  process.env.EXPO_PUBLIC_GATE_MODULE_ID || 'ESP32-GATE-01';

interface MobileContextType {
  backendUrl: string;
  setBackendUrl: (url: string) => Promise<void>;
  backendConnected: boolean;
  backendError: string | null;
  checkBackend: () => Promise<void>;

  deviceUid: string;
  deviceName: string;
  platformInfo: string;
  appVersion: string;
  isRegistered: boolean;
  lastHeartbeat: string | null;
  registerDevice: () => Promise<{ ok: boolean; error?: string }>;

  operatorJwt: string;
  setOperatorJwt: (jwt: string) => Promise<void>;

  cameraSlot: CameraSlot;
  setCameraSlot: (slot: CameraSlot) => Promise<void>;
  calibrationConfirmed: boolean;
  setCalibrationConfirmed: (confirmed: boolean) => void;

  signals: SignalItem[];
  assignedSignal: SignalItem | null;
  refreshSignals: () => Promise<void>;
  selectSignal: (signal: SignalItem) => Promise<{ ok: boolean; error?: string }>;
  releaseAssignedSignal: () => Promise<{ ok: boolean; error?: string }>;
  registerManualSignal: (payload: {
    signal_id: string;
    signal_name: string;
    prototype_location: string;
    monitoring_direction: MonitoringDirection;
  }) => Promise<{ ok: boolean; error?: string }>;

  activeSession: CameraSessionInfo | null;
  startMonitoring: () => Promise<{ ok: boolean; error?: string }>;
  stopMonitoring: () => Promise<{ ok: boolean; error?: string }>;

  gateModuleId: string;
  setGateModuleId: (id: string) => Promise<void>;
  firebaseUserEmail: string | null;
  firebaseStatus: FirebaseConnectionStatus;
  firebaseError: string | null;
  gateTelemetry: FirebaseGateTelemetry | null;
  signInFirebase: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOutFirebase: () => Promise<void>;
}

const MobileContext = createContext<MobileContextType | undefined>(undefined);

export const MobileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [backendUrl, setBackendUrlState] = useState(DEFAULT_BACKEND_URL);
  const [backendConnected, setBackendConnected] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  const [deviceUid, setDeviceUid] = useState('ANDROID-UNSET');
  const [deviceToken, setDeviceToken] = useState<string | null>(null);
  const [operatorJwt, setOperatorJwtState] = useState('');
  const [cameraSlot, setCameraSlotState] = useState<CameraSlot>('CAMERA_A');
  const [calibrationConfirmed, setCalibrationConfirmed] = useState(false);

  const [lastHeartbeat, setLastHeartbeat] = useState<string | null>(null);
  const [signals, setSignals] = useState<SignalItem[]>([]);
  const [assignedSignal, setAssignedSignal] = useState<SignalItem | null>(null);
  const [activeSession, setActiveSession] = useState<CameraSessionInfo | null>(null);
  const publisherRef = React.useRef<MobileWebRtcPublisher | null>(null);

  const [gateModuleId, setGateModuleIdState] = useState(DEFAULT_GATE_MODULE_ID);
  const [firebaseUserEmail, setFirebaseUserEmail] = useState<string | null>(null);
  const [firebaseStatus, setFirebaseStatus] = useState<FirebaseConnectionStatus>('AUTH_REQUIRED');
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const [gateTelemetry, setGateTelemetry] = useState<FirebaseGateTelemetry | null>(null);

  const deviceName = `${Device.manufacturer || 'Android'} ${Device.modelName || 'Phone'}`;
  const platformInfo = `${Platform.OS.toUpperCase()} ${Device.osVersion || ''}`.trim();
  const appVersion = Application.nativeApplicationVersion || '1.0.0';

  // Load persisted settings and tokens securely
  useEffect(() => {
    (async () => {
      try {
        const savedUrl = await secureStorage.getItem(secureStorage.KEYS.BACKEND_URL);
        if (savedUrl) setBackendUrlState(savedUrl);

        const savedToken = await secureStorage.getItem(secureStorage.KEYS.DEVICE_TOKEN);
        if (savedToken) setDeviceToken(savedToken);

        const savedJwt = await secureStorage.getItem(secureStorage.KEYS.OPERATOR_JWT);
        if (savedJwt) setOperatorJwtState(savedJwt);

        const savedSlot = await secureStorage.getItem(secureStorage.KEYS.CAMERA_SLOT);
        if (savedSlot === 'CAMERA_A' || savedSlot === 'CAMERA_B') {
          setCameraSlotState(savedSlot);
        }

        const savedGateId = await secureStorage.getItem(secureStorage.KEYS.GATE_MODULE_ID);
        if (savedGateId) {
          setGateModuleIdState(savedGateId);
        }

        let uid = await secureStorage.getItem(secureStorage.KEYS.DEVICE_UID);
        if (!uid) {
          uid = `RM-${(Device.modelId || Device.modelName || 'ANDROID').replace(/\s+/g, '-').toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
          await secureStorage.setItem(secureStorage.KEYS.DEVICE_UID, uid);
        }
        setDeviceUid(uid);
      } catch {
        // Keep in-memory defaults if secure storage is unavailable
      }
    })();
  }, []);

  const checkBackend = useCallback(async () => {
    const res = await mobileApi.health(backendUrl);
    if (res.ok) {
      setBackendConnected(true);
      setBackendError(null);
    } else {
      setBackendConnected(false);
      setBackendError(res.error || 'Backend unreachable');
    }
  }, [backendUrl]);

  const refreshSignals = useCallback(async () => {
    const res = await mobileApi.getSignals(backendUrl);
    if (res.ok && res.data) {
      setSignals(res.data);
    }
  }, [backendUrl]);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  // Periodic heartbeat when device is registered
  useEffect(() => {
    if (!deviceToken) return;
    const interval = setInterval(async () => {
      const res = await mobileApi.sendHeartbeat(backendUrl, deviceUid, deviceToken);
      if (res.ok && res.data) {
        setLastHeartbeat(res.data.timestamp);
        setBackendConnected(true);
        setBackendError(null);
      } else {
        setBackendConnected(false);
        setBackendError(res.error || 'Heartbeat failed');
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [backendUrl, deviceUid, deviceToken]);

  const setBackendUrl = async (url: string) => {
    const trimmed = url.trim();
    setBackendUrlState(trimmed);
    await secureStorage.setItem(secureStorage.KEYS.BACKEND_URL, trimmed);
  };

  const setOperatorJwt = async (jwt: string) => {
    const trimmed = jwt.trim();
    setOperatorJwtState(trimmed);
    await secureStorage.setItem(secureStorage.KEYS.OPERATOR_JWT, trimmed);
  };

  const setCameraSlot = async (slot: CameraSlot) => {
    setCameraSlotState(slot);
    await secureStorage.setItem(secureStorage.KEYS.CAMERA_SLOT, slot);
  };

  const registerDevice = async () => {
    const res = await mobileApi.registerDevice(backendUrl, {
      device_uid: deviceUid,
      device_name: deviceName,
      device_type: 'ANDROID_PHONE',
      platform: platformInfo,
      app_version: appVersion,
    });
    if (res.ok && res.data) {
      setDeviceToken(res.data.device_token);
      await secureStorage.setItem(secureStorage.KEYS.DEVICE_TOKEN, res.data.device_token);
      setLastHeartbeat(new Date().toISOString());
      setBackendConnected(true);
      setBackendError(null);
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Device registration failed' };
  };

  const selectSignal = async (signal: SignalItem) => {
    if (!deviceToken) {
      return { ok: false, error: 'Register this phone first on Device Status or Home.' };
    }
    const res = await mobileApi.assignSignal(backendUrl, signal.signal_id, deviceUid, deviceToken);
    if (res.ok && res.data) {
      setAssignedSignal(res.data);
      setCalibrationConfirmed(false);
      await refreshSignals();
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Signal assignment rejected by backend' };
  };

  const releaseAssignedSignal = async () => {
    if (!deviceToken || !assignedSignal) return { ok: false, error: 'No signal assigned' };
    const res = await mobileApi.releaseSignal(
      backendUrl,
      assignedSignal.signal_id,
      deviceUid,
      deviceToken
    );
    if (res.ok) {
      setAssignedSignal(null);
      await refreshSignals();
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Failed to release signal' };
  };

  const registerManualSignal = async (payload: {
    signal_id: string;
    signal_name: string;
    prototype_location: string;
    monitoring_direction: MonitoringDirection;
  }) => {
    if (!operatorJwt) {
      return { ok: false, error: 'Operator JWT token required in Settings for manual registration.' };
    }
    const res = await mobileApi.registerManualSignal(backendUrl, operatorJwt, payload);
    if (res.ok) {
      await refreshSignals();
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Manual registration rejected' };
  };

  const startMonitoring = async () => {
    if (!deviceToken) {
      return { ok: false, error: 'Device not registered with backend.' };
    }
    if (!assignedSignal) {
      return { ok: false, error: 'Select and assign a signal before starting monitoring.' };
    }
    if (!calibrationConfirmed) {
      return { ok: false, error: 'Confirm camera position/calibration in Settings or Camera tab first.' };
    }
    const res = await mobileApi.startCameraSession(backendUrl, deviceUid, deviceToken, {
      slot: cameraSlot,
      signal_id: assignedSignal.signal_id,
      monitoring_direction: assignedSignal.monitoring_direction,
    });
    if (res.ok && res.data) {
      setActiveSession(res.data);
      const publisher = new MobileWebRtcPublisher(backendUrl, res.data.id, (status) => {
        setActiveSession((prev) => (prev ? { ...prev, stream_status: status } : prev));
      });
      publisherRef.current = publisher;
      publisher.start();
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Failed to start monitoring session' };
  };

  const stopMonitoring = async () => {
    if (publisherRef.current) {
      publisherRef.current.stop();
      publisherRef.current = null;
    }
    if (!deviceToken || !activeSession) {
      setActiveSession(null);
      return { ok: true };
    }
    const res = await mobileApi.stopCameraSession(
      backendUrl,
      activeSession.id,
      deviceUid,
      deviceToken
    );
    setActiveSession(null);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    return { ok: true };
  };

  useEffect(() => {
    const unsubAuth = observeFirebaseAuth((user) => {
      setFirebaseUserEmail(user?.email || null);
      if (!user) {
        setFirebaseStatus('AUTH_REQUIRED');
        setGateTelemetry(null);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!firebaseUserEmail) {
      setFirebaseStatus('AUTH_REQUIRED');
      return;
    }
    const unsubGate = subscribeToGateTelemetry(
      gateModuleId,
      (data) => setGateTelemetry(data),
      (st) => setFirebaseStatus(st),
      (err) => setFirebaseError(err)
    );
    return () => unsubGate();
  }, [firebaseUserEmail, gateModuleId]);

  const setGateModuleId = async (id: string) => {
    const clean = id.trim() || DEFAULT_GATE_MODULE_ID;
    setGateModuleIdState(clean);
    await secureStorage.setItem(secureStorage.KEYS.GATE_MODULE_ID, clean);
  };

  const signInFirebase = async (email: string, password: string) => {
    const res = await firebaseSignIn(email, password);
    if (!res.ok) {
      setFirebaseError(res.error || 'Firebase sign-in failed');
      return { ok: false, error: res.error };
    }
    setFirebaseError(null);
    return { ok: true };
  };

  const signOutFirebase = async () => {
    await firebaseSignOut();
    setGateTelemetry(null);
    setFirebaseStatus('AUTH_REQUIRED');
  };

  return (
    <MobileContext.Provider
      value={{
        backendUrl,
        setBackendUrl,
        backendConnected,
        backendError,
        checkBackend,
        deviceUid,
        deviceName,
        platformInfo,
        appVersion,
        isRegistered: Boolean(deviceToken),
        lastHeartbeat,
        registerDevice,
        operatorJwt,
        setOperatorJwt,
        cameraSlot,
        setCameraSlot,
        calibrationConfirmed,
        setCalibrationConfirmed,
        signals,
        assignedSignal,
        refreshSignals,
        selectSignal,
        releaseAssignedSignal,
        registerManualSignal,
        activeSession,
        startMonitoring,
        stopMonitoring,
        gateModuleId,
        setGateModuleId,
        firebaseUserEmail,
        firebaseStatus,
        firebaseError,
        gateTelemetry,
        signInFirebase,
        signOutFirebase,
      }}
    >
      {children}
    </MobileContext.Provider>
  );
};

export const useMobile = () => {
  const ctx = useContext(MobileContext);
  if (!ctx) throw new Error('useMobile must be used within MobileProvider');
  return ctx;
};
