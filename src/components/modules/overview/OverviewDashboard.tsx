import React from 'react';
import { 
  Camera, 
  ShieldCheck, 
  GitFork, 
  AlertOctagon, 
  Activity, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Cpu,
  Layers,
  Sparkles,
  Compass,
  TrainTrack
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';

export const OverviewDashboard: React.FC = () => {
  const { 
    cameras, 
    gateState, 
    trainSim, 
    alerts, 
    history, 
    setActivePage 
  } = useApp();

  const activeCameras = cameras.filter(c => c.status === 'ONLINE').length;
  const safeZones = cameras.filter(c => c.zoneStatus === 'SAFE').length;
  const activeAlerts = alerts.filter(a => a.status === 'ACTIVE');
  const criticalCount = activeAlerts.filter(a => a.severity === 'critical').length;

  return (
    <div className="space-y-6">
      {/* Welcome & System Summary Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100">
              Railway Safety Operations Central Overview
            </h1>
            <DemoBadge label="SYSTEM COCKPIT" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Real-time multi-tier sensory telemetry across Track Obstacles, Level Crossing Gate, and Opposing Train Vectors.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900/80 border border-cyan-500/20 text-xs font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-slate-300">SYSTEM RUNTIME:</span>
            <span className="text-cyan-300 font-bold">14h 22m ONLINE</span>
          </div>
        </div>
      </div>

      {/* Top 6 KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* Monitored Zones */}
        <GlassCard className="p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-mono">TRACK ZONES</span>
            <Layers className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <div className="text-2xl font-black font-mono text-slate-100">{cameras.length}</div>
            <span className="text-[10px] text-cyan-400 font-mono">Zones Monitored</span>
          </div>
        </GlassCard>

        {/* Active Cameras */}
        <GlassCard className="p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-mono">ACTIVE CAMERAS</span>
            <Camera className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="text-2xl font-black font-mono text-emerald-400">{activeCameras} / {cameras.length}</div>
            <span className="text-[10px] text-slate-400 font-mono">Phone & Webcam</span>
          </div>
        </GlassCard>

        {/* Safe Track Zones */}
        <GlassCard className="p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-mono">SAFE TRACKS</span>
            <CheckCircle2 className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <div className="text-2xl font-black font-mono text-slate-100">{safeZones}</div>
            <span className="text-[10px] text-slate-400 font-mono">Clear Envelopes</span>
          </div>
        </GlassCard>

        {/* Active Obstacle Alerts */}
        <GlassCard className={`p-3.5 flex flex-col justify-between ${criticalCount > 0 ? 'border-rose-500/50 shadow-glow-red' : ''}`}>
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-mono">ACTIVE ALERTS</span>
            <AlertOctagon className={`w-4 h-4 ${activeAlerts.length > 0 ? 'text-rose-400 animate-pulse' : 'text-slate-400'}`} />
          </div>
          <div>
            <div className={`text-2xl font-black font-mono ${activeAlerts.length > 0 ? 'text-rose-400' : 'text-slate-100'}`}>
              {activeAlerts.length}
            </div>
            <span className="text-[10px] text-rose-300 font-mono">{criticalCount} Critical</span>
          </div>
        </GlassCard>

        {/* Level Crossing Gate Status */}
        <GlassCard className="p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-mono">GATE LC-24</span>
            <ShieldCheck className="w-4 h-4 text-purple-400" />
          </div>
          <div>
            <div className={`text-base font-black font-mono ${gateState.gateStatus === 'CLOSED' ? 'text-amber-400' : 'text-cyan-400'}`}>
              {gateState.gateStatus}
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              Zone: {gateState.crossingZoneStatus}
            </span>
          </div>
        </GlassCard>

        {/* Train Collision Risk */}
        <GlassCard className="p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-mono">COLLISION SIM</span>
            <GitFork className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <div className={`text-sm font-black font-mono ${
              trainSim.riskLevel === 'COLLISION RISK'
                ? 'text-rose-400 animate-pulse'
                : trainSim.riskLevel === 'CAUTION'
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}>
              {trainSim.riskLevel}
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              Gap: {trainSim.separationDistanceKm.toFixed(1)} km
            </span>
          </div>
        </GlassCard>
      </div>

      {/* 3 Core Interactive Module Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Module 1: Live Track Vision Quick Card */}
        <GlassCard className="p-5 flex flex-col justify-between group hover:border-cyan-500/40 transition-colors">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-400">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">Module 1: Track Obstacles</h3>
                  <span className="text-[10px] font-mono text-cyan-400">Dual Camera Vision AI</span>
                </div>
              </div>
              <Badge variant="info">2 FEEDS</Badge>
            </div>

            <div className="my-4 space-y-2.5 text-xs font-mono">
              {cameras.map(cam => (
                <div key={cam.id} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                  <div className="truncate mr-2">
                    <span className="text-slate-200 font-medium block truncate">{cam.name}</span>
                    <span className="text-[10px] text-slate-400">{cam.signalId} • {cam.resolution}</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase whitespace-nowrap ${
                    cam.zoneStatus === 'SAFE'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : cam.zoneStatus === 'CAMERA OFFLINE'
                      ? 'bg-slate-700/40 text-slate-400'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                  }`}>
                    {cam.zoneStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => setActivePage('track')}
            className="w-full py-2 px-3 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 text-xs font-mono font-medium flex items-center justify-center gap-2 border border-cyan-500/30 transition-colors"
          >
            Launch Track Vision Control <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </GlassCard>

        {/* Module 2: Level Crossing Radar Quick Card */}
        <GlassCard className="p-5 flex flex-col justify-between group hover:border-purple-500/40 transition-colors">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">Module 2: Gate LC-24</h3>
                  <span className="text-[10px] font-mono text-purple-400">PIR + Servo HC-SR04</span>
                </div>
              </div>
              <Badge variant={gateState.gateStatus === 'CLOSED' ? 'danger' : 'info'}>
                {gateState.gateStatus}
              </Badge>
            </div>

            <div className="my-4 space-y-2.5 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Servo Sweep Angle</span>
                <span className="text-cyan-300 font-bold">{gateState.servoAngle}° ({gateState.servoDirection})</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Ultrasonic Echo</span>
                <span className="text-slate-200 font-bold">{gateState.ultrasonicDistanceCm} cm</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">PIR Infrared Motion</span>
                <span className={gateState.pirMotionDetected ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                  {gateState.pirMotionDetected ? 'TRIGGERED' : 'CLEAR'}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setActivePage('gate')}
            className="w-full py-2 px-3 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 text-xs font-mono font-medium flex items-center justify-center gap-2 border border-purple-500/30 transition-colors"
          >
            Open 180° Radar Monitor <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </GlassCard>

        {/* Module 3: Train Collision Telemetry Quick Card */}
        <GlassCard className="p-5 flex flex-col justify-between group hover:border-blue-500/40 transition-colors">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400">
                  <GitFork className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">Module 3: Collision Warning</h3>
                  <span className="text-[10px] font-mono text-blue-400">Opposing Train Physics</span>
                </div>
              </div>
              <Badge variant={trainSim.riskLevel === 'COLLISION RISK' ? 'danger' : 'success'}>
                {trainSim.riskLevel}
              </Badge>
            </div>

            <div className="my-4 space-y-2.5 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Separation Distance</span>
                <span className="text-cyan-300 font-bold">{trainSim.separationDistanceKm.toFixed(2)} km</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Closing Velocity</span>
                <span className="text-slate-200 font-bold">
                  {trainSim.trainA.speedKmh + trainSim.trainB.speedKmh} km/h
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Sim State</span>
                <span className="text-emerald-400 font-bold">
                  {trainSim.isRunning ? (trainSim.isPaused ? 'PAUSED' : 'ACTIVE RUN') : 'STOPPED'}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setActivePage('collision')}
            className="w-full py-2 px-3 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 text-xs font-mono font-medium flex items-center justify-center gap-2 border border-blue-500/30 transition-colors"
          >
            Inspect Collision Telemetry <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </GlassCard>
      </div>

      {/* Bottom Row: Recent Safety Alerts Feed + Track Network Schematic */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Alerts Feed (7 cols) */}
        <div className="lg:col-span-7">
          <GlassCard className="p-5 h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-cyan-500/15">
                <div className="flex items-center gap-2">
                  <AlertOctagon className="w-4 h-4 text-rose-400" />
                  <h3 className="font-semibold text-sm text-slate-100">Live Incident & Alert Dispatch</h3>
                </div>
                <button
                  onClick={() => setActivePage('alerts')}
                  className="text-xs font-mono text-cyan-400 hover:text-cyan-300"
                >
                  View All ({alerts.length}) →
                </button>
              </div>

              <div className="divide-y divide-slate-800/80 my-3">
                {alerts.slice(0, 4).map(alert => (
                  <div key={alert.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded uppercase ${
                          alert.severity === 'critical' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                          alert.severity === 'high' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                          'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        }`}>
                          {alert.severity}
                        </span>
                        <span className="text-xs font-semibold text-slate-200">{alert.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-1">{alert.description}</p>
                      <span className="text-[10px] font-mono text-slate-500">
                        Source: {alert.sourceName} • {alert.timestamp}
                      </span>
                    </div>

                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase shrink-0 ${
                      alert.status === 'ACTIVE'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse'
                        : alert.status === 'ACKNOWLEDGED'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    }`}>
                      {alert.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Automatic Alert Dispatching active</span>
              <span className="text-cyan-400">Standard SOP: Signal Interlocking RED</span>
            </div>
          </GlassCard>
        </div>

        {/* Railway Territory Map Schematic (5 cols) */}
        <div className="lg:col-span-5">
          <GlassCard className="p-5 h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-cyan-500/15">
                <div className="flex items-center gap-2">
                  <TrainTrack className="w-4 h-4 text-cyan-400" />
                  <h3 className="font-semibold text-sm text-slate-100">Railway Section Division Map</h3>
                </div>
                <span className="text-[10px] font-mono text-slate-400">SECTION 4-B</span>
              </div>

              {/* Simplified stylized schematic graphic */}
              <div className="my-4 p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-4 font-mono text-xs">
                {/* Node 1: Signal 4A */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-glow-cyan" />
                    <span className="text-slate-200">Signal 4A (km 12.4)</span>
                  </div>
                  <span className="text-[10px] text-purple-300 bg-purple-950/80 px-1.5 py-0.5 rounded border border-purple-500/30">
                    Android Cam Zone
                  </span>
                </div>

                {/* Connecting track line */}
                <div className="h-0.5 bg-gradient-to-r from-cyan-500 via-slate-600 to-purple-500 mx-2" />

                {/* Node 2: Gate LC-24 */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-glow-amber" />
                    <span className="text-slate-200">Level Crossing LC-24</span>
                  </div>
                  <span className="text-[10px] text-amber-300 bg-amber-950/80 px-1.5 py-0.5 rounded border border-amber-500/30">
                    PIR + Ultrasonic Radar
                  </span>
                </div>

                {/* Connecting track line */}
                <div className="h-0.5 bg-gradient-to-r from-amber-500 via-slate-600 to-blue-500 mx-2" />

                {/* Node 3: Signal 7B */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-400 shadow-glow-blue" />
                    <span className="text-slate-200">Signal 7B Crossover (km 14.8)</span>
                  </div>
                  <span className="text-[10px] text-cyan-300 bg-cyan-950/80 px-1.5 py-0.5 rounded border border-cyan-500/30">
                    Webcam Zone
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] font-mono text-slate-400 leading-relaxed">
              All sensors and camera nodes relay simulated telemetry back to this centralized operations station.
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
