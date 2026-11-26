import React from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  Radio, 
  Compass, 
  Activity, 
  Cpu, 
  ToggleLeft, 
  ToggleRight, 
  AlertTriangle, 
  CheckCircle2, 
  RotateCcw,
  Zap,
  Info,
  Clock,
  Train
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { RadarCanvas } from './RadarCanvas';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';

export const GateMonitoring: React.FC = () => {
  const { 
    gateState, 
    toggleGateStatus, 
    togglePirMotion, 
    triggerCrossingSimulation, 
    resetGateToClear 
  } = useApp();

  const isGateClosed = gateState.gateStatus === 'CLOSED';
  const isOccupied = gateState.crossingZoneStatus === 'OCCUPIED';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-cyan-400" />
              Railway Level Crossing / Manual Gate Monitoring
            </h1>
            <DemoBadge label="PIR + MG90S ULTRASONIC" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
            Monitors manual level crossing LC-24. When gate is manual closed, the PIR HC-SR501 motion sensor detects intrusion,
            triggering the 180° MG90S servo-mounted HC-SR04 ultrasonic scanner.
            <strong className="text-cyan-300"> Note:</strong> Neither sensor identifies humans or animals alone; they detect motion and distance respectively.
          </p>
        </div>

        {/* Gate State & Zone Status Pills */}
        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60 flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-400">MANUAL GATE:</span>
            {isGateClosed ? (
              <Badge variant="danger" pulse={true}>CLOSED</Badge>
            ) : (
              <Badge variant="info">OPEN</Badge>
            )}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60 flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-400">CROSSING ZONE:</span>
            {isOccupied ? (
              <Badge variant="danger" pulse={true}>OCCUPIED / OBSTACLE</Badge>
            ) : (
              <Badge variant="success">CLEAR</Badge>
            )}
          </div>
        </div>
      </div>

      {/* Critical Occupancy Warning Banner if Gate Closed + Obstacle */}
      {isGateClosed && isOccupied && (
        <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/60 shadow-glow-red flex items-center justify-between flex-wrap gap-3 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-bold text-rose-200 font-mono flex items-center gap-2">
                WARNING: OBSTACLE REMAINS IN CLOSED CROSSING ZONE BEFORE TRAIN ARRIVAL
              </h4>
              <p className="text-xs text-rose-300/80 mt-1">
                PIR confirmed motion and HC-SR04 ultrasonic echo confirmed obstruction at {gateState.ultrasonicDistanceCm}cm.
                Level crossing is not clear. Approaching train warning signal triggered!
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right font-mono text-xs text-rose-300">
              <span>Simulated Train Arrival:</span>
              <div className="text-base font-bold text-white">{gateState.timeToSimulatedArrivalSec}s</div>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Section: Left Radar Canvas / Right Telemetry Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 180° Radar Visualization (7 cols) */}
        <div className="lg:col-span-7 flex flex-col">
          <GlassCard className="p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-cyan-500/15 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-cyan-400" />
                <h3 className="font-semibold text-sm text-slate-100">
                  MG90S Servo 180° Positional Radar Sweep
                </h3>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="text-slate-400">Angle:</span>
                <span className="text-cyan-300 font-bold px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40">
                  {gateState.servoAngle}° ({gateState.servoDirection})
                </span>
              </div>
            </div>

            {/* Radar Canvas with Angle Indicators */}
            <div className="py-2 flex items-center justify-center">
              <RadarCanvas gateState={gateState} />
            </div>

            {/* Radar Status Footnote */}
            <div className="mt-4 pt-3 border-t border-slate-800 text-xs font-mono text-slate-400 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                <span>Sector: 0° (West) to 180° (East) • Max Detection Radius: 400cm</span>
              </div>
              <span className="text-cyan-400">Sweep Rate: 4° / 100ms</span>
            </div>
          </GlassCard>
        </div>

        {/* Right Column: Sensor Telemetry & Demo Controls (5 cols) */}
        <div className="lg:col-span-5 space-y-4 flex flex-col">
          {/* Ultrasonic Distance Gauge */}
          <GlassCard className="p-4">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
              <span className="text-xs font-mono text-cyan-400 flex items-center gap-1.5">
                <Activity className="w-4 h-4" /> HC-SR04 ULTRASONIC SENSOR
              </span>
              <span className="text-[10px] font-mono text-slate-400">Echo Range: 2cm - 400cm</span>
            </div>
            
            <div className="flex items-baseline justify-between mt-2">
              <div>
                <span className="text-3xl font-extrabold font-mono text-white tracking-tight">
                  {gateState.ultrasonicDistanceCm}
                </span>
                <span className="text-sm font-mono text-slate-400 ml-1">cm</span>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono text-slate-400 block">Proximity Status:</span>
                {gateState.ultrasonicDistanceCm < 150 ? (
                  <span className="text-xs font-mono font-bold text-rose-400">OBSTACLE WITHIN ZONE</span>
                ) : (
                  <span className="text-xs font-mono font-bold text-emerald-400">CLEAR CLEARANCE</span>
                )}
              </div>
            </div>

            {/* Visual Progress Bar */}
            <div className="w-full bg-slate-800/80 h-2 rounded-full overflow-hidden mt-3">
              <div
                className={`h-full transition-all duration-300 ${
                  gateState.ultrasonicDistanceCm < 150
                    ? 'bg-rose-500 shadow-glow-red'
                    : 'bg-cyan-400 shadow-glow-cyan'
                }`}
                style={{ width: `${Math.min((gateState.ultrasonicDistanceCm / 400) * 100, 100)}%` }}
              />
            </div>
          </GlassCard>

          {/* PIR HC-SR501 Motion Sensor State */}
          <GlassCard className="p-4">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
              <span className="text-xs font-mono text-cyan-400 flex items-center gap-1.5">
                <Cpu className="w-4 h-4" /> PIR HC-SR501 MOTION SENSOR
              </span>
              <span className="text-[10px] font-mono text-slate-400">Passive Infrared</span>
            </div>

            <div className="flex items-center justify-between mt-2">
              <div className="flex items-center gap-3">
                <div className={`w-3.5 h-3.5 rounded-full ${
                  gateState.pirMotionDetected ? 'bg-rose-500 animate-ping' : 'bg-emerald-500'
                }`} />
                <div>
                  <span className="font-semibold text-sm text-slate-200">
                    {gateState.pirMotionDetected ? 'MOTION DETECTED (TRIGGERED)' : 'NO MOTION (IDLE)'}
                  </span>
                  <span className="text-xs font-mono text-slate-400 block">
                    Last motion: {gateState.pirLastTriggerTime}
                  </span>
                </div>
              </div>

              <button
                onClick={togglePirMotion}
                className="px-2.5 py-1 text-xs font-mono rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 transition-colors"
                title="Toggle simulated PIR motion state"
              >
                Simulate Trip
              </button>
            </div>
          </GlassCard>

          {/* Manual Gate Status Control (For Demo Only) */}
          <GlassCard className="p-4">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
              <span className="text-xs font-mono text-amber-400 flex items-center gap-1.5">
                <Zap className="w-4 h-4" /> MANUAL GATE CONTROLLER (DEMO ONLY)
              </span>
              <span className="text-[10px] font-mono text-slate-400">No Auto Opening/Closing</span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed mb-3">
              The railway gate is operated manually by the gatekeeper. This toggle is provided solely to demonstrate system behavior when the gate is manually raised or lowered.
            </p>

            <div className="flex items-center justify-between bg-slate-900/60 p-3 rounded-lg border border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-300">Gate Arm Position:</span>
                <span className={`font-mono text-sm font-bold ${isGateClosed ? 'text-rose-400' : 'text-cyan-400'}`}>
                  {gateState.gateStatus}
                </span>
              </div>

              <button
                onClick={toggleGateStatus}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all flex items-center gap-1.5 ${
                  isGateClosed
                    ? 'bg-rose-600/30 hover:bg-rose-600/40 text-rose-200 border border-rose-500/50'
                    : 'bg-cyan-600/30 hover:bg-cyan-600/40 text-cyan-200 border border-cyan-500/50'
                }`}
              >
                {isGateClosed ? <ToggleLeft className="w-4 h-4" /> : <ToggleRight className="w-4 h-4" />}
                Toggle Gate to {isGateClosed ? 'OPEN' : 'CLOSED'}
              </button>
            </div>
          </GlassCard>

          {/* Demonstration Scenario Quick Presets */}
          <GlassCard className="p-4">
            <span className="text-xs font-mono text-cyan-400 block mb-2">QUICK DEMO SIMULATION PRESETS:</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => triggerCrossingSimulation(true)}
                className="px-2.5 py-2 text-xs font-mono rounded bg-rose-950/40 hover:bg-rose-900/40 border border-rose-500/40 text-rose-300 text-left transition-colors"
              >
                + Inject Trapped Obstacle
              </button>
              <button
                onClick={resetGateToClear}
                className="px-2.5 py-2 text-xs font-mono rounded bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-500/40 text-emerald-300 text-left transition-colors flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Clear Zone
              </button>
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Sensor Architecture & Disclaimer Callout */}
      <GlassCard className="p-4 border-slate-700/40 bg-slate-900/50 text-xs font-mono text-slate-400">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold text-slate-200">ACADEMIC SENSOR PIPELINE SPECIFICATION:</span>
            <p>
              1. PIR (HC-SR501) provides fast infrared motion trip detection across the 12-meter gate road span.
              2. MG90S servo sweeps ultrasonic transceiver (HC-SR04) in a 180° radial path to gauge exact distance and position of any trapped vehicle or pedestrian.
              3. Neither PIR nor Ultrasonic sensors perform biological classification; vision classification is handled separately in Module 1.
            </p>
          </div>
        </div>
      </GlassCard>
    </div>
  );
};
