import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { 
  CameraSource, 
  GateSensorState, 
  TrainSimulationState, 
  SystemAlert, 
  DetectionEvent, 
  SystemSettingsConfig,
  TrackZoneStatus,
  CollisionRiskLevel,
  GateStatus,
  CrossingZoneStatus
} from '../types';
import { 
  INITIAL_CAMERAS, 
  INITIAL_GATE_STATE, 
  INITIAL_TRAIN_SIMULATION, 
  INITIAL_ALERTS, 
  INITIAL_HISTORY, 
  INITIAL_SETTINGS 
} from '../data/mockData';

export type NavigationPage = 
  | 'overview' 
  | 'track' 
  | 'gate' 
  | 'collision' 
  | 'alerts' 
  | 'history' 
  | 'cameras' 
  | 'settings' 
  | 'about';

interface AppContextType {
  activePage: NavigationPage;
  setActivePage: (page: NavigationPage) => void;
  isSidebarCollapsed: boolean;
  setIsSidebarCollapsed: (collapsed: boolean) => void;
  
  // Audio synthesizer
  playAlertSound: (type: 'beep' | 'radar' | 'warning' | 'critical') => void;
  
  // Cameras
  cameras: CameraSource[];
  selectedCameraId: string | null;
  setSelectedCameraId: (id: string | null) => void;
  updateCameraStatus: (id: string, status: TrackZoneStatus) => void;
  toggleCameraOnline: (id: string) => void;
  addCamera: (camera: Omit<CameraSource, 'id'>) => void;
  editCamera: (id: string, partial: Partial<CameraSource>) => void;
  deleteCamera: (id: string) => void;
  
  // Gate & Radar
  gateState: GateSensorState;
  toggleGateStatus: () => void;
  togglePirMotion: () => void;
  triggerCrossingSimulation: (hasObstacle: boolean) => void;
  resetGateToClear: () => void;
  
  // Train Simulation
  trainSim: TrainSimulationState;
  startTrainSimulation: () => void;
  pauseTrainSimulation: () => void;
  resumeTrainSimulation: () => void;
  resetTrainSimulation: () => void;
  updateTrainASpeed: (speed: number) => void;
  updateTrainBSpeed: (speed: number) => void;
  setSimMultiplier: (mult: number) => void;
  
  // Alerts
  alerts: SystemAlert[];
  acknowledgeAlert: (id: string) => void;
  resolveAlert: (id: string) => void;
  clearResolvedAlerts: () => void;
  createManualAlert: (alert: Omit<SystemAlert, 'id' | 'timestamp' | 'status'>) => void;
  unreadAlertCount: number;
  
  // Detection History
  history: DetectionEvent[];
  addHistoryEvent: (event: Omit<DetectionEvent, 'id' | 'timestamp'>) => void;
  
  // Settings
  settings: SystemSettingsConfig;
  updateSettings: (newSettings: Partial<SystemSettingsConfig>) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<NavigationPage>('overview');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [cameras, setCameras] = useState<CameraSource[]>(INITIAL_CAMERAS);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [gateState, setGateState] = useState<GateSensorState>(INITIAL_GATE_STATE);
  const [trainSim, setTrainSim] = useState<TrainSimulationState>(INITIAL_TRAIN_SIMULATION);
  const [alerts, setAlerts] = useState<SystemAlert[]>(INITIAL_ALERTS);
  const [history, setHistory] = useState<DetectionEvent[]>(INITIAL_HISTORY);
  const [settings, setSettings] = useState<SystemSettingsConfig>(INITIAL_SETTINGS);

  // Audio synthesizer using Web Audio API
  const playAlertSound = (type: 'beep' | 'radar' | 'warning' | 'critical') => {
    if (!settings.soundAlertsEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();

      if (type === 'beep') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.16);
      } else if (type === 'radar') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1400, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.13);
      } else if (type === 'warning') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(554.37, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.36);
      } else if (type === 'critical') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(750, ctx.currentTime);
        osc.frequency.setValueAtTime(950, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.42);
      }
    } catch {
      // AudioContext muted/unsupported silently
    }
  };

  // Unread active alerts count
  const unreadAlertCount = alerts.filter(a => a.status === 'ACTIVE').length;

  // Camera Management Helpers
  const updateCameraStatus = (id: string, status: TrackZoneStatus) => {
    setCameras(prev => prev.map(cam => {
      if (cam.id !== id) return cam;
      let newObjects = cam.detectedObjects;
      if (status === 'SAFE') {
        newObjects = [];
      } else if (status === 'HUMAN DETECTED') {
        newObjects = [{
          id: `det-${Date.now()}`,
          category: 'human',
          label: 'Human / Intruder (Simulated)',
          confidence: 0.95,
          x: 45,
          y: 40,
          width: 14,
          height: 38,
          trackClearanceMeters: 0.7,
          detectedAt: new Date().toLocaleTimeString()
        }];
      } else if (status === 'ANIMAL DETECTED') {
        newObjects = [{
          id: `det-${Date.now()}`,
          category: 'animal',
          label: 'Animal / Stray Cattle (Simulated)',
          confidence: 0.91,
          x: 32,
          y: 52,
          width: 25,
          height: 26,
          trackClearanceMeters: 0.5,
          detectedAt: new Date().toLocaleTimeString()
        }];
      } else if (status === 'OBSTACLE DETECTED') {
        newObjects = [{
          id: `det-${Date.now()}`,
          category: 'stationary_obstacle',
          label: 'Track Debris / Heavy Log (Simulated)',
          confidence: 0.93,
          x: 40,
          y: 65,
          width: 20,
          height: 18,
          trackClearanceMeters: 0.2,
          detectedAt: new Date().toLocaleTimeString()
        }];
      }
      return {
        ...cam,
        zoneStatus: status,
        lastDetectionTime: status === 'SAFE' ? cam.lastDetectionTime : 'Just now',
        detectedObjects: newObjects
      };
    }));

    if (status !== 'SAFE' && status !== 'CAMERA OFFLINE') {
      playAlertSound('warning');
    }
  };

  const toggleCameraOnline = (id: string) => {
    setCameras(prev => prev.map(cam => {
      if (cam.id !== id) return cam;
      const nextStatus = cam.status === 'ONLINE' ? 'OFFLINE' : 'ONLINE';
      return {
        ...cam,
        status: nextStatus,
        zoneStatus: nextStatus === 'OFFLINE' ? 'CAMERA OFFLINE' : 'SAFE',
        detectedObjects: nextStatus === 'OFFLINE' ? [] : cam.detectedObjects
      };
    }));
  };

  const addCamera = (newCam: Omit<CameraSource, 'id'>) => {
    const id = `CAM-0${cameras.length + 1}-${newCam.type === 'android_phone' ? 'PHONE' : 'DEV'}`;
    setCameras(prev => [...prev, { ...newCam, id }]);
  };

  const editCamera = (id: string, partial: Partial<CameraSource>) => {
    setCameras(prev => prev.map(c => c.id === id ? { ...c, ...partial } : c));
  };

  const deleteCamera = (id: string) => {
    setCameras(prev => prev.filter(c => c.id !== id));
  };

  // Gate & Radar Actions
  const toggleGateStatus = () => {
    setGateState(prev => {
      const nextGate: GateStatus = prev.gateStatus === 'CLOSED' ? 'OPEN' : 'CLOSED';
      // If opened, motion checking settles
      return {
        ...prev,
        gateStatus: nextGate,
        lastGateChangeTime: 'Just now',
        crossingZoneStatus: nextGate === 'OPEN' ? 'CLEAR' : prev.crossingZoneStatus
      };
    });
    playAlertSound('beep');
  };

  const togglePirMotion = () => {
    setGateState(prev => {
      const nextMotion = !prev.pirMotionDetected;
      return {
        ...prev,
        pirMotionDetected: nextMotion,
        pirLastTriggerTime: nextMotion ? 'Just now' : prev.pirLastTriggerTime,
        crossingZoneStatus: nextMotion ? 'OCCUPIED' : 'CLEAR',
        isObstaclePresent: nextMotion
      };
    });
    if (!gateState.pirMotionDetected) {
      playAlertSound('radar');
    }
  };

  const triggerCrossingSimulation = (hasObstacle: boolean) => {
    setGateState(prev => ({
      ...prev,
      pirMotionDetected: hasObstacle,
      pirLastTriggerTime: hasObstacle ? 'Just now' : prev.pirLastTriggerTime,
      isObstaclePresent: hasObstacle,
      crossingZoneStatus: hasObstacle ? 'OCCUPIED' : 'CLEAR',
      ultrasonicDistanceCm: hasObstacle ? Math.floor(Math.random() * 80 + 60) : 340,
      detectedCrossingObstacles: hasObstacle ? [
        { angle: Math.floor(Math.random() * 60 + 60), distanceCm: 110, intensity: 0.94, timestamp: new Date().toLocaleTimeString() }
      ] : []
    }));
    playAlertSound(hasObstacle ? 'warning' : 'beep');
  };

  const resetGateToClear = () => {
    setGateState(prev => ({
      ...prev,
      pirMotionDetected: false,
      isObstaclePresent: false,
      crossingZoneStatus: 'CLEAR',
      ultrasonicDistanceCm: 350,
      detectedCrossingObstacles: []
    }));
  };

  // Radar continuous servo sweep animation ticker
  useEffect(() => {
    const servoInterval = setInterval(() => {
      setGateState(prev => {
        let newAngle = prev.servoAngle;
        let newDir = prev.servoDirection;
        const step = 4;

        if (prev.servoDirection === 'CW') {
          newAngle += step;
          if (newAngle >= 180) {
            newAngle = 180;
            newDir = 'CCW';
          }
        } else {
          newAngle -= step;
          if (newAngle <= 0) {
            newAngle = 0;
            newDir = 'CW';
          }
        }

        // Ultrasonic distance simulation depending on whether obstacle is present
        let currentDist = prev.ultrasonicDistanceCm;
        if (prev.isObstaclePresent && Math.abs(newAngle - 75) < 30) {
          currentDist = 110 + Math.floor(Math.sin(newAngle / 10) * 15);
        } else {
          currentDist = 340 + Math.floor(Math.random() * 20);
        }

        return {
          ...prev,
          servoAngle: newAngle,
          servoDirection: newDir,
          ultrasonicDistanceCm: currentDist
        };
      });
    }, 100);

    return () => clearInterval(servoInterval);
  }, []);

  // Train Simulation Controls & Ticker
  const startTrainSimulation = () => {
    setTrainSim(prev => ({ ...prev, isRunning: true, isPaused: false }));
    playAlertSound('beep');
  };

  const pauseTrainSimulation = () => {
    setTrainSim(prev => ({ ...prev, isPaused: true }));
  };

  const resumeTrainSimulation = () => {
    setTrainSim(prev => ({ ...prev, isPaused: false }));
  };

  const resetTrainSimulation = () => {
    setTrainSim({
      ...INITIAL_TRAIN_SIMULATION,
      isRunning: false,
      isPaused: false
    });
    playAlertSound('beep');
  };

  const updateTrainASpeed = (speed: number) => {
    setTrainSim(prev => ({
      ...prev,
      trainA: { ...prev.trainA, speedKmh: speed, targetSpeedKmh: speed }
    }));
  };

  const updateTrainBSpeed = (speed: number) => {
    setTrainSim(prev => ({
      ...prev,
      trainB: { ...prev.trainB, speedKmh: speed, targetSpeedKmh: speed }
    }));
  };

  const setSimMultiplier = (mult: number) => {
    setTrainSim(prev => ({ ...prev, simulationSpeedMultiplier: mult }));
  };

  // Train Simulation Physics Ticker
  const previousRiskLevelRef = useRef<CollisionRiskLevel>(trainSim.riskLevel);
  useEffect(() => {
    if (!trainSim.isRunning || trainSim.isPaused) return;

    const interval = setInterval(() => {
      setTrainSim(prev => {
        // Delta time scaled for demo visualization
        const dtHours = (settings.simulationTickRateMs / 1000 / 3600) * 80 * prev.simulationSpeedMultiplier;

        // Train A moves Eastbound (from 0 km towards trackLength)
        let newPosA = prev.trainA.currentPositionKm + prev.trainA.speedKmh * dtHours;
        // Train B moves Westbound (from trackLength down towards 0)
        let newPosB = prev.trainB.currentPositionKm - prev.trainB.speedKmh * dtHours;

        // Separation distance
        let separation = newPosB - newPosA;

        // If they meet or pass each other, loop or reset
        if (separation <= 0.2) {
          // Reset positions to keep demo engaging
          newPosA = 2.0;
          newPosB = prev.trackLengthKm - 2.0;
          separation = newPosB - newPosA;
        }

        const relativeSpeed = prev.trainA.speedKmh + prev.trainB.speedKmh;
        const timeToMeetSec = relativeSpeed > 0 ? Math.round((separation / relativeSpeed) * 3600) : 9999;

        // Determine Risk Level
        let risk: CollisionRiskLevel = 'SAFE';
        if (separation <= settings.dangerDistanceThresholdKm) {
          risk = 'COLLISION RISK';
        } else if (separation <= settings.cautionDistanceThresholdKm) {
          risk = 'CAUTION';
        }

        if (risk === 'COLLISION RISK' && previousRiskLevelRef.current !== 'COLLISION RISK') {
          playAlertSound('critical');
        } else if (risk === 'CAUTION' && previousRiskLevelRef.current === 'SAFE') {
          playAlertSound('warning');
        }
        previousRiskLevelRef.current = risk;

        return {
          ...prev,
          trainA: { ...prev.trainA, currentPositionKm: Number(newPosA.toFixed(2)) },
          trainB: { ...prev.trainB, currentPositionKm: Number(newPosB.toFixed(2)) },
          separationDistanceKm: Number(separation.toFixed(2)),
          timeToMeetSec,
          riskLevel: risk
        };
      });
    }, settings.simulationTickRateMs);

    return () => clearInterval(interval);
  }, [trainSim.isRunning, trainSim.isPaused, trainSim.simulationSpeedMultiplier, settings]);

  // Alert Actions
  const acknowledgeAlert = (id: string) => {
    setAlerts(prev => prev.map(a => {
      if (a.id !== id) return a;
      return {
        ...a,
        status: 'ACKNOWLEDGED',
        acknowledgedBy: 'Officer In-Charge',
        acknowledgedAt: new Date().toLocaleTimeString()
      };
    }));
    playAlertSound('beep');
  };

  const resolveAlert = (id: string) => {
    setAlerts(prev => prev.map(a => {
      if (a.id !== id) return a;
      return {
        ...a,
        status: 'RESOLVED',
        resolvedAt: new Date().toLocaleTimeString()
      };
    }));
    playAlertSound('beep');
  };

  const clearResolvedAlerts = () => {
    setAlerts(prev => prev.filter(a => a.status !== 'RESOLVED'));
  };

  const createManualAlert = (newAlert: Omit<SystemAlert, 'id' | 'timestamp' | 'status'>) => {
    const alert: SystemAlert = {
      ...newAlert,
      id: `ALT-${Math.floor(Math.random() * 9000 + 1000)}`,
      timestamp: new Date().toLocaleString(),
      status: 'ACTIVE'
    };
    setAlerts(prev => [alert, ...prev]);
    playAlertSound(alert.severity === 'critical' ? 'critical' : 'warning');
  };

  // History Helper
  const addHistoryEvent = (event: Omit<DetectionEvent, 'id' | 'timestamp'>) => {
    const newEvt: DetectionEvent = {
      ...event,
      id: `EVT-${Math.floor(Math.random() * 9000 + 1000)}`,
      timestamp: new Date().toLocaleString()
    };
    setHistory(prev => [newEvt, ...prev]);
  };

  // Settings
  const updateSettings = (newSettings: Partial<SystemSettingsConfig>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  return (
    <AppContext.Provider
      value={{
        activePage,
        setActivePage,
        isSidebarCollapsed,
        setIsSidebarCollapsed,
        playAlertSound,
        cameras,
        selectedCameraId,
        setSelectedCameraId,
        updateCameraStatus,
        toggleCameraOnline,
        addCamera,
        editCamera,
        deleteCamera,
        gateState,
        toggleGateStatus,
        togglePirMotion,
        triggerCrossingSimulation,
        resetGateToClear,
        trainSim,
        startTrainSimulation,
        pauseTrainSimulation,
        resumeTrainSimulation,
        resetTrainSimulation,
        updateTrainASpeed,
        updateTrainBSpeed,
        setSimMultiplier,
        alerts,
        acknowledgeAlert,
        resolveAlert,
        clearResolvedAlerts,
        createManualAlert,
        unreadAlertCount,
        history,
        addHistoryEvent,
        settings,
        updateSettings
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
