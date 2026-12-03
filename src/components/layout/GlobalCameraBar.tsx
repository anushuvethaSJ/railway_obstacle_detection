import React from 'react';
import { Link } from 'react-router-dom';
import { Camera, Power, ShieldAlert, ShieldCheck, AlertCircle } from 'lucide-react';
import { useDroidCam } from '../../context/DroidCamContext';

export const GlobalCameraBar: React.FC = () => {
  const {
    status,
    aiState,
    inferenceRan,
    effectiveTrackStatus,
    detections,
    lastDetectionAt,
    startCamera,
    stopCamera,
  } = useDroidCam();

  const isCameraConnected = status === 'LIVE';
  const isAiActive = aiState === 'READY';
  const isScanning = isCameraConnected && isAiActive && inferenceRan;
  const isWarning = effectiveTrackStatus.startsWith('WARNING:');
  const primaryDet = detections.find((d) => d.inTrackRoi && d.category !== 'train');

  return (
    <div className="w-full border-b border-[#233048] bg-[#0f1624] z-30">
      {/* Persistent Global Status Strip across all pages */}
      <div className="px-4 lg:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-400">Camera:</span>
            <span className={isCameraConnected ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
              {isCameraConnected ? 'CONNECTED' : status === 'CONNECTING' ? 'CONNECTING' : 'DISCONNECTED'}
            </span>
          </span>

          <span className="text-slate-600">|</span>

          <span>
            <span className="text-slate-400">AI: </span>
            <span className={isAiActive ? 'text-sky-400 font-semibold' : 'text-rose-400 font-semibold'}>
              {isAiActive ? 'ACTIVE' : 'UNAVAILABLE'}
            </span>
          </span>

          <span className="text-slate-600">|</span>

          <span>
            <span className="text-slate-400">Detection: </span>
            <span className={isScanning ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
              {isScanning ? 'SCANNING' : isAiActive ? 'STANDBY' : 'UNAVAILABLE'}
            </span>
          </span>

          <span className="text-slate-600">|</span>

          <span className="flex items-center gap-1">
            <span className="text-slate-400">Track: </span>
            {effectiveTrackStatus === 'TRACK CLEAR' ? (
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> CLEAR
              </span>
            ) : isWarning ? (
              <span className="text-rose-400 font-bold flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 animate-pulse" /> OBSTACLE DETECTED
              </span>
            ) : (
              <span className="text-amber-400 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {effectiveTrackStatus}
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/track"
            className="px-2.5 py-1 rounded bg-[#151e30] border border-[#233048] text-sky-400 hover:bg-[#1a253a]"
          >
            View Feed
          </Link>
          <button
            type="button"
            onClick={() => (isCameraConnected ? stopCamera() : startCamera())}
            className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 ${
              isCameraConnected
                ? 'bg-rose-700 hover:bg-rose-600 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            <Power className="w-3 h-3" />
            {isCameraConnected ? 'Stop Camera' : 'Start Camera'}
          </button>
        </div>
      </div>

      {/* Global Warning Banner visible on ALL pages */}
      {isWarning && (
        <div className="px-4 lg:px-5 py-2 bg-rose-950/95 border-t border-rose-500/60 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-rose-100">
          <div className="flex items-center gap-2 font-bold">
            <ShieldAlert className="w-4 h-4 text-rose-400 animate-pulse" />
            <span>{effectiveTrackStatus}</span>
            {primaryDet && (
              <span className="font-normal text-rose-200">
                ({primaryDet.className} • {Math.round(primaryDet.confidence * 100)}%)
              </span>
            )}
          </div>
          <span className="text-rose-300">
            {lastDetectionAt ? `Detected at ${new Date(lastDetectionAt).toLocaleTimeString()}` : ''}
          </span>
        </div>
      )}
    </div>
  );
};
