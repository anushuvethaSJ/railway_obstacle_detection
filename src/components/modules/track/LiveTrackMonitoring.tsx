import React, { useState } from 'react';
import { 
  Camera, 
  ShieldAlert, 
  Activity, 
  Layers, 
  Sliders, 
  Info,
  Maximize2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { CameraFeedPanel } from './CameraFeedPanel';
import { GlassCard } from '../../common/GlassCard';
import { DemoBadge } from '../../common/DemoBadge';

export const LiveTrackMonitoring: React.FC = () => {
  const { cameras, selectedCameraId, setSelectedCameraId } = useApp();
  const [filterMode, setFilterMode] = useState<'all' | 'hazard' | 'safe'>('all');

  const filteredCameras = cameras.filter(cam => {
    if (filterMode === 'hazard') return cam.zoneStatus !== 'SAFE' && cam.zoneStatus !== 'CAMERA OFFLINE';
    if (filterMode === 'safe') return cam.zoneStatus === 'SAFE';
    return true;
  });

  const hazardCount = cameras.filter(c => c.zoneStatus !== 'SAFE' && c.zoneStatus !== 'CAMERA OFFLINE').length;

  return (
    <div className="space-y-6">
      {/* Page Title & Operational Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <Camera className="w-6 h-6 text-cyan-400" />
              Live Railway Track Obstacle Monitoring
            </h1>
            <DemoBadge label="DUAL CAMERA VISION" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
            Simulated computer-vision track obstacle identification at railway signals.
            Monitors humans, animals, and stationary obstacles inside track clearance envelopes.
            (Moving trains are recognized as scheduled traffic and excluded from track obstacle alerts).
          </p>
        </div>

        {/* Global Zone Hazard Stat Bar */}
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/80 border border-cyan-500/20 flex items-center gap-3 text-xs font-mono">
            <div>
              <span className="text-slate-400 block text-[10px]">TOTAL ZONES</span>
              <span className="text-base font-bold text-slate-200">{cameras.length} Zones</span>
            </div>
            <div className="w-[1px] h-7 bg-slate-800" />
            <div>
              <span className="text-slate-400 block text-[10px]">HAZARD ACTIVE</span>
              <span className={`text-base font-bold ${hazardCount > 0 ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}>
                {hazardCount} Active
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Operational Warning Banner if any obstacle is active */}
      {hazardCount > 0 && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/50 shadow-glow-red flex items-center justify-between flex-wrap gap-3 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-rose-200 font-mono">
                TRACK HAZARD WARNING: OBSTACLE DETECTED IN SIGNAL CLEARANCE ZONE
              </h4>
              <p className="text-xs text-rose-300/80 mt-0.5">
                Simulated AI vision identified track encroachment. Signal aspect held at RED to hold approaching trains.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1 rounded bg-rose-500/30 text-rose-200 border border-rose-500/50">
            AUDIO & SIGNAL INTERLOCK ACTIVE
          </span>
        </div>
      )}

      {/* Filter and View Mode Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-400">Filter Zones:</span>
          <div className="inline-flex rounded-lg bg-slate-900/80 border border-slate-700/60 p-0.5 text-xs font-mono">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded ${filterMode === 'all' ? 'bg-cyan-500/20 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'}`}
            >
              All Zones ({cameras.length})
            </button>
            <button
              onClick={() => setFilterMode('hazard')}
              className={`px-3 py-1 rounded ${filterMode === 'hazard' ? 'bg-rose-500/20 text-rose-300 font-semibold' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Hazards Only ({hazardCount})
            </button>
            <button
              onClick={() => setFilterMode('safe')}
              className={`px-3 py-1 rounded ${filterMode === 'safe' ? 'bg-emerald-500/20 text-emerald-300 font-semibold' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Safe Zones ({cameras.length - hazardCount})
            </button>
          </div>
        </div>

        <div className="text-xs font-mono text-slate-400 flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-cyan-400" />
          <span>Click demo injection buttons beneath each camera to simulate obstacle changes</span>
        </div>
      </div>

      {/* Grid of Independent Camera Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredCameras.map((camera) => (
          <CameraFeedPanel
            key={camera.id}
            camera={camera}
            isExpanded={selectedCameraId === camera.id}
            onToggleExpand={() => {
              setSelectedCameraId(selectedCameraId === camera.id ? null : camera.id);
            }}
          />
        ))}
      </div>

      {/* Technical Specifications Summary Card */}
      <GlassCard className="p-4 border-slate-700/40">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-cyan-400 font-semibold block mb-1">CAMERA SOURCE 1: ANDROID PHONE</span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Mounted at Signal 4A outer boundary. RTSP/IP Wi-Fi video stream simulated with track geometry perspective.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-cyan-400 font-semibold block mb-1">CAMERA SOURCE 2: LAPTOP WEBCAM</span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Mounted at Central Crossover 7B. Supports live webcam feed toggle with simulated detection overlay integration.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-cyan-400 font-semibold block mb-1">OBSTACLE CATEGORIZATION MODEL</span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Differentiates between Track Workers (Human), Stray Cattle (Animal), Fallen Sleepers/Boulders (Debris).
            </p>
          </div>
        </div>
      </GlassCard>
    </div>
  );
};
