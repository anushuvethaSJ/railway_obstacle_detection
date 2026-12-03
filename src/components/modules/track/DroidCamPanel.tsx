import React, { useEffect, useRef, useState } from 'react';
import {
  Usb,
  Video,
  VideoOff,
  RefreshCw,
  Maximize2,
  Minimize2,
  AlertCircle,
  ShieldAlert,
  ShieldCheck,
  Crosshair,
  Activity,
  RotateCcw,
} from 'lucide-react';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { useApp } from '../../../context/AppContext';
import { useDroidCam } from '../../../context/DroidCamContext';

interface DroidCamPanelProps {
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export const DroidCamPanel: React.FC<DroidCamPanelProps> = ({
  isExpanded = false,
  onToggleExpand,
}) => {
  const { backendStatus } = useApp();
  const {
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
    effectiveTrackStatus,
    lastDetectionAt,
    roiEnabled,
    setRoiEnabled,
    roiPoints,
    setRoiPoints,
    resetRoi,
    refreshDevices,
    startCamera,
    stopCamera,
    connectMjpegStream,
  } = useDroidCam();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawingRoi, setDrawingRoi] = useState<boolean>(false);
  const [draftRoiPoints, setDraftRoiPoints] = useState<Array<[number, number]>>([]);

  // Attach existing global MediaStream to viewport <video>; never stop global stream on unmount
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (transport === 'USB_WEBCAM' && stream) {
      if (videoEl.srcObject !== stream) {
        videoEl.srcObject = stream;
      }
      videoEl.play().catch(() => {});
    } else {
      videoEl.srcObject = null;
    }
  }, [stream, transport]);

  // Draw ROI polygon + real YOLO bounding boxes onto overlay canvas
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    const videoEl = videoRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(1, Math.round(rect.width));
    const ch = Math.max(1, Math.round(rect.height));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    ctx.clearRect(0, 0, cw, ch);
    if (status !== 'LIVE') return;

    const vw = videoEl?.videoWidth || cw;
    const vh = videoEl?.videoHeight || ch;
    const scale = Math.min(cw / vw, ch / vh);
    const drawW = vw * scale;
    const drawH = vh * scale;
    const offsetX = (cw - drawW) / 2;
    const offsetY = (ch - drawH) / 2;

    const activePoly = drawingRoi ? draftRoiPoints : roiEnabled ? roiPoints : [];
    if (activePoly.length >= 2) {
      ctx.save();
      ctx.beginPath();
      activePoly.forEach(([nx, ny], idx) => {
        const px = offsetX + nx * drawW;
        const py = offsetY + ny * drawH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      const hasWarning = effectiveTrackStatus.startsWith('WARNING:');
      if (!drawingRoi && activePoly.length >= 3) {
        ctx.closePath();
        ctx.fillStyle = hasWarning ? 'rgba(244, 63, 94, 0.14)' : 'rgba(56, 189, 248, 0.10)';
        ctx.fill();
      }
      ctx.strokeStyle = drawingRoi ? '#fbbf24' : hasWarning ? '#f43f5e' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    for (const det of detections) {
      const [x1, y1, x2, y2] = det.bbox;
      const bx = offsetX + x1 * drawW;
      const by = offsetY + y1 * drawH;
      const bw = Math.max(2, (x2 - x1) * drawW);
      const bh = Math.max(2, (y2 - y1) * drawH);

      const isObstacle = det.inTrackRoi && det.category !== 'train';
      const color =
        det.classification === 'STATIONARY' && isObstacle
          ? '#f43f5e'
          : isObstacle
          ? '#fbbf24'
          : '#34d399';

      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);

      const label = `${det.className} ${Math.round(det.confidence * 100)}% • ${det.classification}`;
      ctx.font = '12px monospace';
      const textW = ctx.measureText(label).width;
      const labelY = Math.max(18, by);
      ctx.fillStyle = color;
      ctx.fillRect(bx, labelY - 18, textW + 10, 18);
      ctx.fillStyle = '#070b14';
      ctx.fillText(label, bx + 5, labelY - 5);
    }
  }, [status, detections, roiEnabled, roiPoints, drawingRoi, draftRoiPoints, effectiveTrackStatus]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawingRoi || status !== 'LIVE') return;
    const canvas = overlayCanvasRef.current;
    const videoEl = videoRef.current;
    if (!canvas || !videoEl || !videoEl.videoWidth) return;

    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / videoEl.videoWidth, rect.height / videoEl.videoHeight);
    const drawW = videoEl.videoWidth * scale;
    const drawH = videoEl.videoHeight * scale;
    const offsetX = (rect.width - drawW) / 2;
    const offsetY = (rect.height - drawH) / 2;

    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left - offsetX) / drawW));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top - offsetY) / drawH));
    const next = [
      ...draftRoiPoints,
      [Number(nx.toFixed(3)), Number(ny.toFixed(3))] as [number, number],
    ];
    if (next.length >= 4) {
      setRoiPoints(next);
      setRoiEnabled(true);
      setDraftRoiPoints([]);
      setDrawingRoi(false);
    } else {
      setDraftRoiPoints(next);
    }
  };

  const isWarning = effectiveTrackStatus.startsWith('WARNING:');
  const badgeVariant =
    status === 'LIVE' ? 'success' : status === 'ERROR' || status === 'DISCONNECTED' ? 'danger' : 'neutral';

  return (
    <GlassCard className={`flex flex-col overflow-hidden ${isExpanded ? 'col-span-full' : ''}`}>
      {/* Header */}
      <div className="p-4 border-b border-[#233048] flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[#151e30] border border-[#233048] text-emerald-400">
            <Usb className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-slate-100">
                DroidCam External Feed (Global Always-On)
              </h2>
              <Badge variant={badgeVariant} size="sm">
                {status === 'DISCONNECTED' ? 'CAMERA DISCONNECTED' : status}
              </Badge>
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
              Source: {activeDeviceLabel}
              {videoResolution ? ` • ${videoResolution}` : ''} • AI Host: {aiEndpointLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#0b111e] border border-[#233048] p-0.5 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setTransport('USB_WEBCAM')}
              className={`px-2.5 py-1 rounded ${
                transport === 'USB_WEBCAM'
                  ? 'bg-[#1a253a] text-emerald-400 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              USB Webcam
            </button>
            <button
              type="button"
              onClick={() => setTransport('HTTP_MJPEG')}
              className={`px-2.5 py-1 rounded ${
                transport === 'HTTP_MJPEG'
                  ? 'bg-[#1a253a] text-emerald-400 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              USB/LAN MJPEG
            </button>
          </div>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="p-1.5 rounded-lg bg-[#151e30] border border-[#233048] text-slate-300 hover:text-sky-400"
              title={isExpanded ? 'Exit expanded view' : 'Expand DroidCam view'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* 5 Separate Status Indicators */}
      <div className="px-4 py-2 bg-[#0b111e] border-b border-[#233048] grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono">
        <div className="px-2.5 py-1.5 rounded bg-[#111827] border border-[#233048]">
          <span className="text-slate-500 block">1. CAMERA</span>
          <span className={status === 'LIVE' ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
            {status === 'LIVE' ? 'CONNECTED' : status === 'CONNECTING' ? 'CONNECTING' : 'DISCONNECTED'}
          </span>
        </div>
        <div className="px-2.5 py-1.5 rounded bg-[#111827] border border-[#233048]">
          <span className="text-slate-500 block">2. BACKEND</span>
          <span className={aiState === 'READY' || backendStatus === 'CONNECTED' ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
            {aiState === 'READY' || backendStatus === 'CONNECTED' ? 'CONNECTED' : 'UNAVAILABLE'}
          </span>
        </div>
        <div className="px-2.5 py-1.5 rounded bg-[#111827] border border-[#233048]">
          <span className="text-slate-500 block">3. AI MODEL</span>
          <span className={aiState === 'READY' ? 'text-sky-400 font-semibold' : 'text-rose-400 font-semibold'}>
            {aiState === 'READY' ? 'YOLOv8 READY' : 'UNAVAILABLE'}
          </span>
        </div>
        <div className="px-2.5 py-1.5 rounded bg-[#111827] border border-[#233048]">
          <span className="text-slate-500 block">4. DETECTION</span>
          <span className={status === 'LIVE' && aiState === 'READY' && inferenceRan ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
            {status === 'LIVE' && aiState === 'READY' && inferenceRan ? 'SCANNING (2 FPS)' : aiState === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'STANDBY'}
          </span>
        </div>
        <div className="px-2.5 py-1.5 rounded bg-[#111827] border border-[#233048] col-span-2 sm:col-span-1">
          <span className="text-slate-500 block">5. TRACK STATUS</span>
          <span
            className={
              effectiveTrackStatus === 'TRACK CLEAR'
                ? 'text-emerald-400 font-semibold'
                : isWarning
                ? 'text-rose-400 font-semibold'
                : 'text-amber-400 font-semibold'
            }
          >
            {effectiveTrackStatus}
          </span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="px-4 py-2.5 bg-[#0f1624] border-b border-[#233048] flex flex-wrap items-center gap-2 text-xs font-mono">
        {transport === 'USB_WEBCAM' ? (
          <>
            <select
              value={selectedDeviceId}
              onChange={(e) => startCamera(e.target.value, true)}
              className="flex-1 min-w-[200px] bg-[#111827] border border-[#233048] rounded-md px-2.5 py-1.5 text-slate-200"
            >
              {videoDevices.length === 0 ? (
                <option value="">No video input detected — click Reconnect</option>
              ) : (
                videoDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId}>
                    {dev.label || `Camera ${idx + 1}`}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={() => refreshDevices()}
              className="p-1.5 rounded-md bg-[#151e30] border border-[#233048] text-slate-300 hover:text-sky-400"
              title="Refresh camera devices"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => startCamera(selectedDeviceId || undefined, true)}
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              {status === 'LIVE' ? 'Reconnect USB' : 'Start Camera'}
            </button>
          </>
        ) : (
          <>
            <input
              type="text"
              value={mjpegUrlInput}
              onChange={(e) => setMjpegUrlInput(e.target.value)}
              placeholder="http://127.0.0.1:4747/video"
              className="flex-1 min-w-[220px] bg-[#111827] border border-[#233048] rounded-md px-2.5 py-1.5 text-slate-200"
            />
            <button
              type="button"
              onClick={connectMjpegStream}
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              Connect Stream
            </button>
          </>
        )}

        {(status === 'LIVE' || status === 'CONNECTING') && (
          <button
            type="button"
            onClick={stopCamera}
            className="px-3 py-1.5 rounded-md bg-rose-700 hover:bg-rose-600 text-white font-semibold"
          >
            Stop Camera
          </button>
        )}

        <button
          type="button"
          onClick={() => setRoiEnabled(!roiEnabled)}
          className={`px-2.5 py-1.5 rounded-md border ${
            roiEnabled
              ? 'bg-[#152438] border-sky-500/50 text-sky-400'
              : 'bg-[#151e30] border-[#233048] text-slate-400'
          }`}
        >
          ROI: {roiEnabled ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawingRoi((prev) => !prev);
            setDraftRoiPoints([]);
          }}
          disabled={status !== 'LIVE'}
          className="px-2.5 py-1.5 rounded-md bg-[#151e30] border border-[#233048] text-slate-300 hover:text-amber-300 disabled:opacity-40 flex items-center gap-1"
        >
          <Crosshair className="w-3.5 h-3.5" />
          {drawingRoi ? `Click 4 pts (${draftRoiPoints.length}/4)` : 'Draw ROI'}
        </button>
        <button
          type="button"
          onClick={() => {
            resetRoi();
            setDrawingRoi(false);
            setDraftRoiPoints([]);
          }}
          className="px-2.5 py-1.5 rounded-md bg-[#151e30] border border-[#233048] text-slate-400 hover:text-slate-200 flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" />
          Reset ROI
        </button>
      </div>

      {/* Video Viewport + BBox/ROI Overlay */}
      <div
        className={`relative bg-[#070b14] flex items-center justify-center ${
          isExpanded ? 'h-[440px]' : 'h-80'
        }`}
      >
        {transport === 'USB_WEBCAM' ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-contain bg-black ${
              status === 'LIVE' ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none'
            }`}
          />
        ) : (
          activeMjpegUrl && (
            <img
              src={activeMjpegUrl}
              alt="DroidCam Live Feed"
              onLoad={() => setMjpegStatus('LIVE', null)}
              onError={() =>
                setMjpegStatus(
                  'ERROR',
                  'Failed to load DroidCam MJPEG stream. Verify adb forward tcp:4747 tcp:4747 and DroidCam app.'
                )
              }
              className={`w-full h-full object-contain ${status === 'LIVE' ? 'block' : 'hidden'}`}
            />
          )
        )}

        <canvas
          ref={overlayCanvasRef}
          onClick={handleCanvasClick}
          className={`absolute inset-0 w-full h-full ${
            drawingRoi ? 'cursor-crosshair pointer-events-auto' : 'pointer-events-none'
          }`}
        />

        {status !== 'LIVE' && (
          <div className="flex flex-col items-center justify-center text-center p-6 max-w-md z-10">
            {status === 'ERROR' || status === 'DISCONNECTED' ? (
              <AlertCircle className="w-10 h-10 text-rose-400 mb-3" />
            ) : status === 'CONNECTING' ? (
              <Video className="w-10 h-10 text-sky-400 mb-3 animate-pulse" />
            ) : (
              <VideoOff className="w-10 h-10 text-slate-600 mb-3" />
            )}
            <span className="text-sm font-medium text-slate-200">
              {status === 'CONNECTING'
                ? 'Connecting to DroidCam...'
                : status === 'DISCONNECTED'
                ? 'CAMERA DISCONNECTED'
                : 'DroidCam Connection Error'}
            </span>
            <p className="text-xs text-slate-400 mt-1.5">
              {errorMsg || 'Connect your phone via USB and start DroidCam Client on Windows.'}
            </p>
          </div>
        )}
      </div>

      {/* Detection Status & Results Footer */}
      <div className="p-3.5 bg-[#0f1624] border-t border-[#233048] space-y-2.5 text-xs font-mono">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            {effectiveTrackStatus === 'TRACK CLEAR' ? (
              <Badge variant="success" size="sm">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> TRACK CLEAR
                </span>
              </Badge>
            ) : isWarning ? (
              <Badge variant="danger" size="sm">
                <span className="flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" /> {effectiveTrackStatus}
                </span>
              </Badge>
            ) : (
              <Badge variant="danger" size="sm">
                <span className="flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {effectiveTrackStatus}
                </span>
              </Badge>
            )}
          </div>

          <span className="text-slate-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-slate-500" />
            Last Detection:{' '}
            {lastDetectionAt ? new Date(lastDetectionAt).toLocaleTimeString() : 'NONE'}
          </span>
        </div>

        {aiError && <p className="text-[11px] text-rose-400">{aiError}</p>}

        <div className="pt-2 border-t border-[#1e293b]">
          <span className="text-slate-400 block mb-1">
            Detected Objects ({detections.length}):
          </span>
          {detections.length === 0 ? (
            <span className="text-slate-500 text-[11px]">
              {status !== 'LIVE'
                ? 'CAMERA DISCONNECTED — waiting for DroidCam video feed.'
                : aiState === 'UNAVAILABLE'
                ? 'AI DETECTION UNAVAILABLE — start the Python backend (uvicorn) with YOLO.'
                : inferenceRan
                ? 'TRACK CLEAR — no obstacles detected inside railway track ROI.'
                : 'Awaiting first inference frame...'}
            </span>
          ) : (
            <div className="space-y-1">
              {detections.map((obj) => (
                <div
                  key={obj.trackingId}
                  className="flex items-center justify-between px-2 py-1 rounded bg-[#111827] border border-[#233048]"
                >
                  <span className="text-slate-200">
                    #{obj.trackingId} • {obj.className} ({obj.category}) • {obj.classification}
                    {obj.stationaryDurationSec > 0 ? ` (${obj.stationaryDurationSec}s)` : ''}
                  </span>
                  <span className="text-sky-400">{Math.round(obj.confidence * 100)}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </GlassCard>
  );
};
