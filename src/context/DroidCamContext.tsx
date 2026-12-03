import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { API_BASE_URL, backendApi } from '../services/api';
import { useApp } from './AppContext';

export type DroidCamTransport = 'USB_WEBCAM' | 'HTTP_MJPEG';
export type DroidCamStatus = 'IDLE' | 'CONNECTING' | 'LIVE' | 'DISCONNECTED' | 'ERROR';
export type AiState = 'CHECKING' | 'READY' | 'UNAVAILABLE';
export type TrackStatusLabel =
  | 'CAMERA DISCONNECTED'
  | 'AI DETECTION UNAVAILABLE'
  | 'TRACK CLEAR'
  | 'WARNING: HUMAN DETECTED'
  | 'WARNING: ANIMAL DETECTED'
  | 'WARNING: VEHICLE DETECTED'
  | 'WARNING: UNKNOWN OBSTACLE DETECTED'
  | 'WARNING: OBSTACLE DETECTED';

export interface DetectedObj {
  trackingId: string;
  className: string;
  category: string;
  confidence: number;
  classification: 'STATIONARY' | 'MOVING' | 'UNKNOWN';
  stationaryDurationSec: number;
  inTrackRoi: boolean;
  bbox: [number, number, number, number];
  detectedAt: string;
}

export interface GlobalObstacleNotification {
  id: string;
  warning: TrackStatusLabel;
  category: string;
  className: string;
  confidence: number;
  timestamp: string;
}

interface DroidCamContextType {
  stream: MediaStream | null;
  transport: DroidCamTransport;
  setTransport: (t: DroidCamTransport) => void;
  status: DroidCamStatus;
  errorMsg: string | null;
  videoDevices: MediaDeviceInfo[];
  selectedDeviceId: string;
  activeDeviceLabel: string;
  videoResolution: string | null;
  mjpegUrlInput: string;
  setMjpegUrlInput: (u: string) => void;
  activeMjpegUrl: string | null;
  setMjpegStatus: (s: DroidCamStatus, err?: string | null) => void;

  aiState: AiState;
  aiError: string | null;
  aiEndpointLabel: string;
  inferenceRan: boolean;
  detections: DetectedObj[];
  trackWarning: TrackStatusLabel;
  effectiveTrackStatus: TrackStatusLabel;
  lastDetectionAt: string | null;
  notifications: GlobalObstacleNotification[];
  clearNotifications: () => void;

  roiEnabled: boolean;
  setRoiEnabled: (v: boolean) => void;
  roiPoints: Array<[number, number]>;
  setRoiPoints: (pts: Array<[number, number]>) => void;
  resetRoi: () => void;

  refreshDevices: () => Promise<MediaDeviceInfo[]>;
  startCamera: (explicitDeviceId?: string, userPicked?: boolean) => Promise<void>;
  stopCamera: () => void;
  connectMjpegStream: () => void;
}

const STORAGE_DEVICE_KEY = 'railmonitor_droidcam_device_id';
const CLEAR_HYSTERESIS_FRAMES = 3;
export const DEFAULT_ROI_POLYGON: Array<[number, number]> = [
  [0.25, 0.35],
  [0.75, 0.35],
  [0.9, 0.95],
  [0.1, 0.95],
];

function sortDroidCamFirst(devices: MediaDeviceInfo[]): MediaDeviceInfo[] {
  const score = (label: string): number => {
    if (/droidcam.*source\s*2/i.test(label)) return 0;
    if (/droidcam\s*video/i.test(label)) return 1;
    if (/droidcam/i.test(label)) return 2;
    return 3;
  };
  return [...devices].sort((a, b) => score(a.label) - score(b.label));
}

function classifyTrackWarning(detections: DetectedObj[]): {
  label: TrackStatusLabel;
  primary: DetectedObj | null;
} {
  const inRoi = detections.filter((d) => d.inTrackRoi && d.category !== 'train');
  if (inRoi.length === 0) return { label: 'TRACK CLEAR', primary: null };

  const human = inRoi.find((d) => d.category === 'person');
  if (human) return { label: 'WARNING: HUMAN DETECTED', primary: human };

  const animal = inRoi.find((d) => ['dog', 'cat', 'cow', 'animal'].includes(d.category));
  if (animal) return { label: 'WARNING: ANIMAL DETECTED', primary: animal };

  const vehicle = inRoi.find((d) => d.category === 'vehicle');
  if (vehicle) return { label: 'WARNING: VEHICLE DETECTED', primary: vehicle };

  const unknown = inRoi.find(
    (d) => d.category === 'unknown_obstacle' || d.className === 'unknown_obstacle'
  );
  if (unknown) return { label: 'WARNING: UNKNOWN OBSTACLE DETECTED', primary: unknown };

  return { label: 'WARNING: OBSTACLE DETECTED', primary: inRoi[0] };
}

const DroidCamContext = createContext<DroidCamContextType | undefined>(undefined);

export const DroidCamProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { playAlertBeep } = useApp();

  const globalVideoRef = useRef<HTMLVideoElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inferenceInFlightRef = useRef<boolean>(false);
  const connectingRef = useRef<boolean>(false);
  const manualStopRef = useRef<boolean>(false);
  const clearStreakRef = useRef<number>(0);
  const activeWarningRef = useRef<TrackStatusLabel>('TRACK CLEAR');
  const aiBaseUrlRef = useRef<string>(API_BASE_URL);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [transport, setTransport] = useState<DroidCamTransport>('USB_WEBCAM');
  const [status, setStatus] = useState<DroidCamStatus>('IDLE');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_DEVICE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [userPickedDevice, setUserPickedDevice] = useState<boolean>(false);
  const [activeDeviceLabel, setActiveDeviceLabel] = useState<string>('Initializing...');
  const [videoResolution, setVideoResolution] = useState<string | null>(null);
  const [mjpegUrlInput, setMjpegUrlInput] = useState<string>('http://127.0.0.1:4747/video');
  const [activeMjpegUrl, setActiveMjpegUrl] = useState<string | null>(null);

  const [aiState, setAiState] = useState<AiState>('CHECKING');
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiEndpointLabel, setAiEndpointLabel] = useState<string>(API_BASE_URL);
  const [inferenceRan, setInferenceRan] = useState<boolean>(false);
  const [detections, setDetections] = useState<DetectedObj[]>([]);
  const [trackWarning, setTrackWarning] = useState<TrackStatusLabel>('TRACK CLEAR');
  const [lastDetectionAt, setLastDetectionAt] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<GlobalObstacleNotification[]>([]);

  const [roiEnabled, setRoiEnabled] = useState<boolean>(true);
  const [roiPoints, setRoiPoints] = useState<Array<[number, number]>>(DEFAULT_ROI_POLYGON);

  const releaseTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (globalVideoRef.current) {
      globalVideoRef.current.srcObject = null;
    }
    setStream(null);
    setVideoResolution(null);
  }, []);

  const checkAiStatus = useCallback(async () => {
    const candidates = [API_BASE_URL];
    if (!candidates.includes('http://localhost:8000')) {
      candidates.push('http://localhost:8000');
    }

    let lastErr = 'AI detection backend unreachable.';
    for (const baseUrl of candidates) {
      const res = await backendApi.getAiStatus(baseUrl);
      if (res.ok && res.data?.enabled) {
        aiBaseUrlRef.current = baseUrl;
        setAiEndpointLabel(baseUrl);
        setAiState('READY');
        setAiError(null);
        return true;
      }
      if (res.ok && res.data && !res.data.enabled) {
        lastErr = res.data.error || `YOLO model not loaded on ${baseUrl}.`;
      } else if (res.error) {
        lastErr = `${baseUrl}: ${res.error}`;
      }
    }

    setAiState('UNAVAILABLE');
    setAiError(lastErr);
    return false;
  }, []);

  const refreshDevices = useCallback(async (): Promise<MediaDeviceInfo[]> => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setErrorMsg('Browser mediaDevices API is unavailable. Use HTTPS or localhost.');
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = sortDroidCamFirst(devices.filter((d) => d.kind === 'videoinput'));
      setVideoDevices(cams);

      const hasLabels = cams.some((c) => Boolean(c.label));
      if (hasLabels && !userPickedDevice) {
        const droidcam = cams.find((d) => /droidcam/i.test(d.label));
        if (droidcam) {
          setSelectedDeviceId(droidcam.deviceId);
        } else if (cams.length > 0 && !selectedDeviceId) {
          setSelectedDeviceId(cams[0].deviceId);
        }
      }
      return cams;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to enumerate camera devices.');
      return [];
    }
  }, [selectedDeviceId, userPickedDevice]);

  const inspectVideoFrame = (videoEl: HTMLVideoElement): { isSolidGreen: boolean } => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 24;
      canvas.height = 24;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { isSolidGreen: false };
      ctx.drawImage(videoEl, 0, 0, 24, 24);
      const data = ctx.getImageData(0, 0, 24, 24).data;
      let greenCount = 0;
      const total = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (g > 160 && r < 50 && b < 50) greenCount += 1;
      }
      return { isSolidGreen: greenCount === total };
    } catch {
      return { isSolidGreen: false };
    }
  };

  const tryOpenDevice = useCallback(
    async (deviceId: string | undefined): Promise<{ ok: boolean; error?: string }> => {
      releaseTracks();
      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: deviceId ? { deviceId: { exact: deviceId } } : true,
        };
        const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = mediaStream;

        const videoTrack = mediaStream.getVideoTracks()[0];
        if (!videoTrack) {
          releaseTracks();
          return { ok: false, error: 'No video track returned by selected camera.' };
        }

        setActiveDeviceLabel(videoTrack.label || 'DroidCam USB Camera');
        videoTrack.onended = () => {
          releaseTracks();
          setStatus('DISCONNECTED');
          setErrorMsg('CAMERA DISCONNECTED: DroidCam USB feed stopped. Reconnecting automatically...');
        };

        const videoEl = globalVideoRef.current;
        if (!videoEl) {
          releaseTracks();
          return { ok: false, error: 'Global video element unavailable.' };
        }

        videoEl.srcObject = mediaStream;

        await new Promise<void>((resolve, reject) => {
          const timeoutId = window.setTimeout(() => {
            cleanup();
            reject(new Error('Timed out waiting for video frames from DroidCam.'));
          }, 5000);

          const onReady = () => {
            if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
              cleanup();
              resolve();
            }
          };

          const onError = () => {
            cleanup();
            reject(new Error('Video playback failed for the selected camera device.'));
          };

          const cleanup = () => {
            window.clearTimeout(timeoutId);
            videoEl.removeEventListener('loadedmetadata', onReady);
            videoEl.removeEventListener('playing', onReady);
            videoEl.removeEventListener('error', onError);
          };

          videoEl.addEventListener('loadedmetadata', onReady);
          videoEl.addEventListener('playing', onReady);
          videoEl.addEventListener('error', onError);

          videoEl.play().catch((playErr) => {
            cleanup();
            reject(playErr instanceof Error ? playErr : new Error('Browser blocked video playback.'));
          });
        });

        setVideoResolution(`${videoEl.videoWidth}x${videoEl.videoHeight}`);

        await new Promise((r) => window.setTimeout(r, 300));
        const frameCheck = inspectVideoFrame(videoEl);
        if (frameCheck.isSolidGreen) {
          releaseTracks();
          return {
            ok: false,
            error: 'Selected DroidCam source is outputting a solid green frame.',
          };
        }

        setStream(mediaStream);
        return { ok: true };
      } catch (err) {
        releaseTracks();
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to open DroidCam USB camera.',
        };
      }
    },
    [releaseTracks]
  );

  const startCamera = useCallback(
    async (explicitDeviceId?: string, userPicked = false) => {
      if (connectingRef.current) return;
      if (!explicitDeviceId && streamRef.current && status === 'LIVE') return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('ERROR');
        setErrorMsg('Camera access requires a secure context (HTTPS or localhost).');
        return;
      }

      if (userPicked) setUserPickedDevice(true);
      connectingRef.current = true;
      manualStopRef.current = false;
      setActiveMjpegUrl(null);
      setStatus('CONNECTING');
      setErrorMsg(null);

      try {
        let cams = await refreshDevices();
        const labelsMissing = cams.length === 0 || cams.every((c) => !c.label);
        if (labelsMissing) {
          const permStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          permStream.getTracks().forEach((t) => t.stop());
          cams = await refreshDevices();
        }

        const droidCamList = cams.filter((d) => /droidcam/i.test(d.label));
        const targetId = explicitDeviceId ?? selectedDeviceId;

        let candidates: MediaDeviceInfo[];
        if ((userPicked || userPickedDevice || explicitDeviceId) && targetId) {
          candidates = cams.filter((c) => c.deviceId === targetId);
        } else if (targetId && droidCamList.some((c) => c.deviceId === targetId)) {
          candidates = [
            ...droidCamList.filter((c) => c.deviceId === targetId),
            ...droidCamList.filter((c) => c.deviceId !== targetId),
          ];
        } else {
          candidates = droidCamList;
        }

        if (candidates.length === 0) {
          setStatus('DISCONNECTED');
          setErrorMsg(
            'CAMERA DISCONNECTED: No DroidCam virtual webcam detected. Start DroidCam Client (USB) on Windows.'
          );
          return;
        }

        let lastError = 'Failed to open DroidCam virtual camera.';
        for (const candidate of candidates) {
          setSelectedDeviceId(candidate.deviceId);
          const attempt = await tryOpenDevice(candidate.deviceId);
          if (attempt.ok) {
            try {
              localStorage.setItem(STORAGE_DEVICE_KEY, candidate.deviceId);
            } catch {
              // Ignore storage errors
            }
            setStatus('LIVE');
            return;
          }
          if (attempt.error) {
            lastError = attempt.error;
          }
        }

        setStatus('ERROR');
        if (/NotAllowedError|Permission/i.test(lastError)) {
          setErrorMsg('Camera permission denied. Allow camera access in browser site settings.');
        } else if (/NotReadableError|TrackStartError/i.test(lastError)) {
          setErrorMsg('DroidCam virtual camera is busy or locked by another application.');
        } else {
          setErrorMsg(lastError);
        }
      } catch (err) {
        releaseTracks();
        setStatus('ERROR');
        setErrorMsg(err instanceof Error ? err.message : 'Camera permission or device error.');
      } finally {
        connectingRef.current = false;
      }
    },
    [refreshDevices, releaseTracks, selectedDeviceId, status, tryOpenDevice, userPickedDevice]
  );

  const stopCamera = useCallback(() => {
    manualStopRef.current = true;
    releaseTracks();
    setActiveMjpegUrl(null);
    setStatus('DISCONNECTED');
    setActiveDeviceLabel('Stopped by user');
    setErrorMsg(null);
    setInferenceRan(false);
    setDetections([]);
    activeWarningRef.current = 'TRACK CLEAR';
    setTrackWarning('TRACK CLEAR');
  }, [releaseTracks]);

  const connectMjpegStream = useCallback(() => {
    manualStopRef.current = false;
    releaseTracks();
    const trimmed = mjpegUrlInput.trim();
    if (!trimmed) {
      setStatus('ERROR');
      setErrorMsg('Enter a valid DroidCam stream URL (e.g. http://127.0.0.1:4747/video).');
      return;
    }
    if (window.location.protocol === 'https:' && trimmed.startsWith('http://')) {
      setStatus('ERROR');
      setErrorMsg('Browsers block http:// MJPEG streams inside an https:// page. Use USB Webcam mode.');
      return;
    }
    setStatus('CONNECTING');
    setErrorMsg(null);
    setActiveDeviceLabel(trimmed);
    setActiveMjpegUrl(trimmed);
  }, [mjpegUrlInput, releaseTracks]);

  const setMjpegStatus = useCallback((s: DroidCamStatus, err?: string | null) => {
    setStatus(s);
    if (err !== undefined) setErrorMsg(err);
  }, []);

  const resetRoi = useCallback(() => {
    setRoiPoints(DEFAULT_ROI_POLYGON);
    setRoiEnabled(true);
    backendApi.resetAiBaseline('DROIDCAM-PRIMARY', aiBaseUrlRef.current);
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  // Initialize global camera + AI status once at app root; release only on full app unmount
  useEffect(() => {
    checkAiStatus();
    startCamera();
    return () => {
      releaseTracks();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-reconnect USB if disconnected unintentionally
  useEffect(() => {
    if (transport !== 'USB_WEBCAM' || manualStopRef.current || status !== 'DISCONNECTED') return;
    const timer = window.setInterval(() => {
      if (!manualStopRef.current && !connectingRef.current) {
        startCamera();
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [status, transport, startCamera]);

  // Periodically retry AI status if unavailable
  useEffect(() => {
    if (aiState !== 'UNAVAILABLE') return;
    const timer = window.setInterval(() => {
      checkAiStatus();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [aiState, checkAiStatus]);

  // Single global continuous 2 FPS AI inference loop (independent of current route)
  useEffect(() => {
    if (status !== 'LIVE' || transport !== 'USB_WEBCAM') {
      return;
    }

    const timer = window.setInterval(async () => {
      const videoEl = globalVideoRef.current;
      if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
        return;
      }
      if (inferenceInFlightRef.current) {
        return;
      }

      if (!captureCanvasRef.current) {
        captureCanvasRef.current = document.createElement('canvas');
      }
      const cap = captureCanvasRef.current;
      const targetW = Math.min(640, videoEl.videoWidth);
      const targetH = Math.round((videoEl.videoHeight / videoEl.videoWidth) * targetW);
      cap.width = targetW;
      cap.height = targetH;

      const ctx = cap.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(videoEl, 0, 0, targetW, targetH);

      const dataUrl = cap.toDataURL('image/jpeg', 0.75);
      inferenceInFlightRef.current = true;
      try {
        const res = await backendApi.detectFrame(
          {
            session_id: 'DROIDCAM-PRIMARY',
            signal_id: 'SIG-DROIDCAM',
            image_base64: dataUrl,
            roi_points: roiEnabled ? roiPoints : [],
          },
          aiBaseUrlRef.current
        );

        if (res.ok && res.data?.inferenceRan) {
          setAiState('READY');
          setAiError(null);
          setInferenceRan(true);
          const nextDets = res.data.detections || [];
          setDetections(nextDets);
          setLastDetectionAt(res.data.timestamp);

          const { label, primary } = classifyTrackWarning(nextDets);
          if (label.startsWith('WARNING:')) {
            clearStreakRef.current = 0;
            if (activeWarningRef.current !== label) {
              playAlertBeep();
              setNotifications((prev) => [
                {
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  warning: label,
                  category: primary?.category || 'obstacle',
                  className: primary?.className || 'obstacle',
                  confidence: primary?.confidence ?? 0,
                  timestamp: res.data!.timestamp,
                },
                ...prev.slice(0, 19),
              ]);
            }
            activeWarningRef.current = label;
            setTrackWarning(label);
          } else {
            clearStreakRef.current += 1;
            if (
              activeWarningRef.current === 'TRACK CLEAR' ||
              clearStreakRef.current >= CLEAR_HYSTERESIS_FRAMES
            ) {
              activeWarningRef.current = 'TRACK CLEAR';
              setTrackWarning('TRACK CLEAR');
            }
          }
        } else {
          setAiState('UNAVAILABLE');
          setAiError(res.error || 'AI inference request failed.');
          setInferenceRan(false);
        }
      } catch (err) {
        setAiState('UNAVAILABLE');
        setAiError(err instanceof Error ? err.message : 'Backend unavailable.');
        setInferenceRan(false);
      } finally {
        inferenceInFlightRef.current = false;
      }
    }, 500);

    return () => {
      window.clearInterval(timer);
      inferenceInFlightRef.current = false;
    };
  }, [status, transport, roiEnabled, roiPoints, playAlertBeep]);

  const effectiveTrackStatus: TrackStatusLabel =
    status !== 'LIVE'
      ? 'CAMERA DISCONNECTED'
      : aiState !== 'READY' || !inferenceRan
      ? 'AI DETECTION UNAVAILABLE'
      : trackWarning;

  return (
    <DroidCamContext.Provider
      value={{
        stream,
        transport,
        setTransport,
        status,
        errorMsg,
        videoDevices,
        selectedDeviceId,
        activeDeviceLabel,
        videoResolution,
        mjpegUrlInput,
        setMjpegUrlInput,
        activeMjpegUrl,
        setMjpegStatus,
        aiState,
        aiError,
        aiEndpointLabel,
        inferenceRan,
        detections,
        trackWarning,
        effectiveTrackStatus,
        lastDetectionAt,
        notifications,
        clearNotifications,
        roiEnabled,
        setRoiEnabled,
        roiPoints,
        setRoiPoints,
        resetRoi,
        refreshDevices,
        startCamera,
        stopCamera,
        connectMjpegStream,
      }}
    >
      {/* Persistent offscreen video keeps MediaStream decoding across all SPA routes */}
      <video
        ref={globalVideoRef}
        autoPlay
        playsInline
        muted
        className="fixed -left-[9999px] -top-[9999px] w-px h-px opacity-0 pointer-events-none"
      />
      {children}
    </DroidCamContext.Provider>
  );
};

export const useDroidCam = () => {
  const ctx = useContext(DroidCamContext);
  if (!ctx) throw new Error('useDroidCam must be used within DroidCamProvider');
  return ctx;
};
