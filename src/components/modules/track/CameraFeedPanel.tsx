import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Maximize2, 
  Minimize2, 
  AlertTriangle, 
  CheckCircle, 
  Power, 
  Smartphone, 
  Laptop, 
  Video, 
  Eye, 
  Activity,
  Layers,
  Sparkles
} from 'lucide-react';
import { CameraSource, TrackZoneStatus } from '../../../types';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';
import { useApp } from '../../../context/AppContext';

interface CameraFeedPanelProps {
  camera: CameraSource;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export const CameraFeedPanel: React.FC<CameraFeedPanelProps> = ({
  camera,
  isExpanded = false,
  onToggleExpand
}) => {
  const { updateCameraStatus, toggleCameraOnline } = useApp();
  const [useWebcam, setUseWebcam] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Status visual variants
  const getZoneStatusBadge = (status: TrackZoneStatus) => {
    switch (status) {
      case 'SAFE':
        return <Badge variant="success" pulse={false}>CLEAR TRACK - SAFE</Badge>;
      case 'HUMAN DETECTED':
        return <Badge variant="danger" pulse={true}>HUMAN DETECTED ON TRACK</Badge>;
      case 'ANIMAL DETECTED':
        return <Badge variant="warning" pulse={true}>ANIMAL IN CLEARANCE ENVELOPE</Badge>;
      case 'OBSTACLE DETECTED':
        return <Badge variant="danger" pulse={true}>STATIONARY OBSTACLE DETECTED</Badge>;
      case 'CAMERA OFFLINE':
        return <Badge variant="neutral">CAMERA OFFLINE</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  // Hardware webcam stream for laptop camera
  const toggleLiveHardwareFeed = async () => {
    if (useWebcam) {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      setUseWebcam(false);
      setWebcamError(null);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: { ideal: 1280 }, height: { ideal: 720 } } 
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
        setUseWebcam(true);
        setWebcamError(null);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Webcam permission denied or unavailable';
        setWebcamError(message);
        setUseWebcam(false);
      }
    }
  };

  // Cleanup webcam stream on unmount
  useEffect(() => {
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Synthetic railway track video canvas rendering (simulated camera CCTV feed)
  useEffect(() => {
    if (useWebcam || camera.status === 'OFFLINE') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrame: number;
    let offset = 0;

    const render = () => {
      offset = (offset + 0.5) % 80;
      const w = canvas.width;
      const h = canvas.height;

      // Deep dark railway track scene backdrop
      ctx.fillStyle = '#081120';
      ctx.fillRect(0, 0, w, h);

      // Night sky with stars/fog
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, '#040813');
      gradient.addColorStop(0.5, '#0c1b33');
      gradient.addColorStop(1, '#071021');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      // Railway horizon perspective
      const vpX = w * 0.5;
      const vpY = h * 0.35;

      // Ballast gravel ground
      ctx.fillStyle = '#141e30';
      ctx.beginPath();
      ctx.moveTo(vpX - 40, vpY);
      ctx.lineTo(0, h);
      ctx.lineTo(w, h);
      ctx.lineTo(vpX + 40, vpY);
      ctx.closePath();
      ctx.fill();

      // Railway sleepers (ties)
      ctx.strokeStyle = '#273549';
      ctx.lineWidth = 4;
      for (let y = vpY + 15; y < h; y += 18 + (y - vpY) * 0.1) {
        const progress = (y - vpY) / (h - vpY);
        const span = 80 + progress * (w * 0.7);
        ctx.beginPath();
        ctx.moveTo(vpX - span / 2, y);
        ctx.lineTo(vpX + span / 2, y);
        ctx.stroke();
      }

      // Dual Steel Running Rails
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 6;
      
      // Left rail
      ctx.beginPath();
      ctx.moveTo(vpX - 25, vpY);
      ctx.lineTo(w * 0.18, h);
      ctx.stroke();

      // Right rail
      ctx.beginPath();
      ctx.moveTo(vpX + 25, vpY);
      ctx.lineTo(w * 0.82, h);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Trackside signal mast representation
      const mastX = w * 0.85;
      ctx.fillStyle = '#334155';
      ctx.fillRect(mastX, h * 0.2, 8, h * 0.7);
      
      // Signal Aspect Lamp
      const signalColor = camera.zoneStatus === 'SAFE' ? '#10b981' : '#ef4444';
      ctx.fillStyle = signalColor;
      ctx.shadowColor = signalColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(mastX + 4, h * 0.22, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Digital CCTV Scanlines and grain
      ctx.fillStyle = 'rgba(6, 182, 212, 0.03)';
      for (let i = 0; i < h; i += 4) {
        ctx.fillRect(0, i, w, 1);
      }

      // CCTV Timecode & Timestamp HUD
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillText(`REC • [${camera.id}] ${camera.signalId}`, 15, 22);
      ctx.fillText(`FPS: ${camera.streamFps} | LAT: ${camera.latencyMs}ms | RES: ${camera.resolution}`, 15, 38);

      animFrame = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animFrame);
  }, [useWebcam, camera.status, camera.zoneStatus, camera.id, camera.signalId, camera.streamFps, camera.latencyMs, camera.resolution]);

  const isHazard = camera.zoneStatus !== 'SAFE' && camera.zoneStatus !== 'CAMERA OFFLINE';

  return (
    <div className={`rounded-xl border transition-all duration-300 relative flex flex-col ${
      camera.zoneStatus === 'SAFE'
        ? 'glass-panel border-cyan-500/20'
        : camera.zoneStatus === 'CAMERA OFFLINE'
        ? 'glass-panel-subtle border-slate-700/40 opacity-75'
        : 'glass-panel-danger border-rose-500/50 shadow-glow-red'
    } ${isExpanded ? 'col-span-full ring-2 ring-cyan-400' : ''}`}>
      
      {/* Header Bar */}
      <div className="p-4 border-b border-cyan-500/15 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${
            camera.type === 'android_phone'
              ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
              : 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
          }`}>
            {camera.type === 'android_phone' ? (
              <Smartphone className="w-5 h-5" />
            ) : (
              <Laptop className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm text-slate-100">{camera.name}</h3>
              <DemoBadge label={camera.type === 'android_phone' ? 'PHONE MOCK' : 'WEBCAM SOURCE'} />
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-slate-400 mt-0.5">
              <span className="text-cyan-400">Signal: {camera.signalId}</span>
              <span>•</span>
              <span>{camera.zoneName}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {getZoneStatusBadge(camera.zoneStatus)}
          
          <button
            onClick={() => toggleCameraOnline(camera.id)}
            className={`p-1.5 rounded-lg border transition-colors ${
              camera.status === 'ONLINE'
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30'
                : 'bg-slate-800 border-slate-700 text-slate-500 hover:text-slate-300'
            }`}
            title={camera.status === 'ONLINE' ? 'Turn Camera Offline' : 'Turn Camera Online'}
          >
            <Power className="w-4 h-4" />
          </button>

          {onToggleExpand && (
            <button
              onClick={onToggleExpand}
              className="p-1.5 rounded-lg bg-slate-800/60 border border-slate-700 text-slate-300 hover:text-cyan-400 transition-colors"
              title={isExpanded ? 'Collapse Feed' : 'Enlarge Feed'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Main Video Screen Area */}
      <div className={`relative bg-black overflow-hidden flex items-center justify-center ${
        isExpanded ? 'h-[480px]' : 'h-72'
      }`}>
        {camera.status === 'OFFLINE' ? (
          <div className="flex flex-col items-center justify-center p-6 text-center">
            <Video className="w-12 h-12 text-slate-600 mb-2" />
            <span className="text-sm font-semibold text-slate-400">CAMERA OFFLINE</span>
            <span className="text-xs text-slate-500 max-w-xs mt-1">
              Feed disconnected. Signal zone {camera.signalId} monitoring suspended.
            </span>
            <button
              onClick={() => toggleCameraOnline(camera.id)}
              className="mt-3 px-3 py-1.5 rounded-lg bg-cyan-600/20 border border-cyan-500/40 text-xs font-mono text-cyan-300 hover:bg-cyan-600/30 transition-all"
            >
              Reconnect Stream
            </button>
          </div>
        ) : (
          <>
            {/* Live Hardware Webcam or Synthetic Railway Canvas */}
            {useWebcam ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={800}
                height={450}
                className="w-full h-full object-cover"
              />
            )}

            {/* Warning Glow Border Overlay if Hazard */}
            {isHazard && (
              <div className="absolute inset-0 border-4 border-rose-500/70 pointer-events-none animate-pulse" />
            )}

            {/* Bounding Box Overlays (Simulated Detections) */}
            {camera.detectedObjects.map((obj) => (
              <div
                key={obj.id}
                style={{
                  left: `${obj.x}%`,
                  top: `${obj.y}%`,
                  width: `${obj.width}%`,
                  height: `${obj.height}%`,
                }}
                className={`absolute border-2 transition-all duration-300 pointer-events-none shadow-lg ${
                  obj.category === 'human'
                    ? 'border-rose-400 bg-rose-500/15'
                    : obj.category === 'animal'
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-purple-400 bg-purple-500/15'
                }`}
              >
                {/* Bounding Box Header Tag */}
                <div className={`absolute -top-6 left-0 text-[10px] font-mono px-1.5 py-0.5 rounded flex items-center gap-1 whitespace-nowrap shadow-md ${
                  obj.category === 'human'
                    ? 'bg-rose-950 text-rose-200 border border-rose-500/60'
                    : obj.category === 'animal'
                    ? 'bg-amber-950 text-amber-200 border border-amber-500/60'
                    : 'bg-purple-950 text-purple-200 border border-purple-500/60'
                }`}>
                  <span className="font-bold">{obj.label}</span>
                  <span className="text-slate-300 opacity-90">({Math.round(obj.confidence * 100)}% SIM)</span>
                </div>

                {/* Tracking Corner Reticles */}
                <span className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-white" />
                <span className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-white" />
                <span className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-white" />
                <span className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-white" />

                {/* Clearance distance indicator */}
                <div className="absolute -bottom-5 left-0 text-[9px] font-mono bg-black/80 text-cyan-300 px-1 rounded border border-cyan-500/30">
                  Track Clearance: {obj.trackClearanceMeters}m
                </div>
              </div>
            ))}

            {/* Clear Zone Overlay Banner */}
            {camera.zoneStatus === 'SAFE' && (
              <div className="absolute top-4 right-4 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 px-2.5 py-1 rounded text-xs font-mono flex items-center gap-1.5 shadow-md">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span>NO OBSTACLES DETECTED</span>
              </div>
            )}

            {/* Bottom HUD Bar */}
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 flex items-center justify-between text-[11px] font-mono text-slate-300">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 text-cyan-400">
                  <Activity className="w-3.5 h-3.5" /> {camera.deviceModel}
                </span>
                <span>Last Scan: {camera.lastDetectionTime}</span>
              </div>

              {camera.type === 'laptop_webcam' && (
                <button
                  onClick={toggleLiveHardwareFeed}
                  className={`px-2.5 py-1 rounded border text-[11px] font-mono transition-colors flex items-center gap-1.5 ${
                    useWebcam
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                      : 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/30'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  {useWebcam ? 'Switch to Synthetic Sim' : 'Connect Real Laptop Webcam'}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {webcamError && (
        <div className="p-2 bg-rose-950/40 border-b border-rose-500/30 text-rose-300 text-xs px-4">
          Camera Error: {webcamError}. Using high-fidelity synthetic railway scene instead.
        </div>
      )}

      {/* Interactive Demonstration Controls & State Switcher */}
      <div className="p-3 bg-slate-900/60 border-t border-cyan-500/10 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-mono text-slate-400">DEMO INJECTION:</span>
          <div className="inline-flex rounded-lg bg-slate-800/80 p-0.5 border border-slate-700">
            <button
              onClick={() => updateCameraStatus(camera.id, 'SAFE')}
              className={`px-2 py-1 text-[11px] font-mono rounded transition-colors ${
                camera.zoneStatus === 'SAFE'
                  ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Safe
            </button>
            <button
              onClick={() => updateCameraStatus(camera.id, 'HUMAN DETECTED')}
              className={`px-2 py-1 text-[11px] font-mono rounded transition-colors ${
                camera.zoneStatus === 'HUMAN DETECTED'
                  ? 'bg-rose-500/20 text-rose-300 font-bold border border-rose-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              + Human
            </button>
            <button
              onClick={() => updateCameraStatus(camera.id, 'ANIMAL DETECTED')}
              className={`px-2 py-1 text-[11px] font-mono rounded transition-colors ${
                camera.zoneStatus === 'ANIMAL DETECTED'
                  ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              + Animal
            </button>
            <button
              onClick={() => updateCameraStatus(camera.id, 'OBSTACLE DETECTED')}
              className={`px-2 py-1 text-[11px] font-mono rounded transition-colors ${
                camera.zoneStatus === 'OBSTACLE DETECTED'
                  ? 'bg-purple-500/20 text-purple-300 font-bold border border-purple-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              + Debris
            </button>
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2">
          <span>Signal Aspect:</span>
          <span className={`inline-block w-2.5 h-2.5 rounded-full ${
            camera.zoneStatus === 'SAFE' ? 'bg-emerald-400 shadow-glow-cyan' : 'bg-rose-500 shadow-glow-red animate-ping'
          }`} />
          <span className="font-semibold text-slate-200">
            {camera.zoneStatus === 'SAFE' ? 'PROCEED (GREEN)' : 'DANGER - STOP (RED)'}
          </span>
        </div>
      </div>
    </div>
  );
};
