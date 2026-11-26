import React from 'react';
import { 
  GitFork, 
  Play, 
  Pause, 
  RotateCcw, 
  AlertOctagon, 
  ShieldAlert, 
  ShieldCheck, 
  Gauge, 
  Clock, 
  Zap,
  Info,
  SlidersHorizontal,
  Compass
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { AnimatedTrackVisualizer } from './AnimatedTrackVisualizer';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';

export const TrainCollisionMonitoring: React.FC = () => {
  const { 
    trainSim, 
    startTrainSimulation, 
    pauseTrainSimulation, 
    resumeTrainSimulation, 
    resetTrainSimulation,
    updateTrainASpeed,
    updateTrainBSpeed,
    setSimMultiplier
  } = useApp();

  const isRisk = trainSim.riskLevel === 'COLLISION RISK';
  const isCaution = trainSim.riskLevel === 'CAUTION';

  // Format Time to Meet
  const formatTimeToMeet = (totalSeconds: number) => {
    if (totalSeconds >= 9999 || totalSeconds <= 0) return 'Immediate / Reached';
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}m ${secs.toString().padStart(2, '0')}s`;
  };

  return (
    <div className="space-y-6">
      {/* Title & Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <GitFork className="w-6 h-6 text-cyan-400" />
              Train Collision Warning & Telemetry Simulator
            </h1>
            <DemoBadge label="PHYSICS SIMULATOR" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
            Demonstrates an interactive anti-collision monitoring logic for two opposing trains on a shared single-track block.
            Calculates closing velocity, relative separation distance, and estimated time-to-meet.
            <strong className="text-cyan-300"> Note:</strong> This is a software demonstration model, not connected to live Indian Railways GPS/Kavach hardware.
          </p>
        </div>

        {/* Global Collision Risk Status Pill */}
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-700/60 flex items-center gap-2.5 text-xs font-mono">
            <span className="text-slate-400">STATUS:</span>
            {isRisk ? (
              <Badge variant="danger" pulse={true}>COLLISION RISK</Badge>
            ) : isCaution ? (
              <Badge variant="warning" pulse={true}>CAUTION THRESHOLD</Badge>
            ) : (
              <Badge variant="success">SAFE CLEARANCE</Badge>
            )}
          </div>
        </div>
      </div>

      {/* Critical Collision Threat Alert Banner */}
      {isRisk && (
        <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/60 shadow-glow-red flex items-center justify-between flex-wrap gap-4 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30">
              <AlertOctagon className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-bold text-rose-200 font-mono">
                CRITICAL WARNING: OPPOSING TRAINS DETECTED WITHIN EMERGENCY BRAKING DISTANCE
              </h4>
              <p className="text-xs text-rose-300/90 mt-1">
                Separation distance decreased to {trainSim.separationDistanceKm} km (Threshold &lt; {trainSim.dangerThresholdKm} km).
                Automatic emergency brake advisory and cab acoustic alert triggered!
              </p>
            </div>
          </div>
          <div className="text-right font-mono">
            <span className="text-xs text-rose-300 block">Estimated Time to Meet:</span>
            <span className="text-xl font-black text-white">{formatTimeToMeet(trainSim.timeToMeetSec)}</span>
          </div>
        </div>
      )}

      {/* Miniature Visual Track Graphic */}
      <GlassCard className="p-5">
        <div className="flex items-center justify-between border-b border-cyan-500/15 pb-3 mb-4">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Gauge className="w-4 h-4 text-cyan-400" />
            Single-Track Dynamic Block Visualizer
          </h3>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <span>Simulation Time Multiplier:</span>
            <button
              onClick={() => setSimMultiplier(1)}
              className={`px-2 py-0.5 rounded ${trainSim.simulationSpeedMultiplier === 1 ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
            >
              1x
            </button>
            <button
              onClick={() => setSimMultiplier(2)}
              className={`px-2 py-0.5 rounded ${trainSim.simulationSpeedMultiplier === 2 ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
            >
              2x
            </button>
            <button
              onClick={() => setSimMultiplier(4)}
              className={`px-2 py-0.5 rounded ${trainSim.simulationSpeedMultiplier === 4 ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
            >
              4x
            </button>
          </div>
        </div>

        <AnimatedTrackVisualizer trainSim={trainSim} />

        {/* Simulation Control Buttons */}
        <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            {!trainSim.isRunning ? (
              <button
                onClick={startTrainSimulation}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold transition-all shadow-glow-cyan flex items-center gap-2"
              >
                <Play className="w-4 h-4" /> Start Simulation
              </button>
            ) : trainSim.isPaused ? (
              <button
                onClick={resumeTrainSimulation}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold transition-all flex items-center gap-2"
              >
                <Play className="w-4 h-4" /> Resume Simulation
              </button>
            ) : (
              <button
                onClick={pauseTrainSimulation}
                className="px-4 py-2 rounded-lg bg-amber-600/30 hover:bg-amber-600/40 text-amber-300 border border-amber-500/40 font-mono text-xs font-bold transition-all flex items-center gap-2"
              >
                <Pause className="w-4 h-4" /> Pause Simulation
              </button>
            )}

            <button
              onClick={resetTrainSimulation}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-xs transition-colors flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Positions
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
            <span className="flex items-center gap-1 text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Safe (&gt;15km)
            </span>
            <span className="flex items-center gap-1 text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-400" /> Caution (&le;15km)
            </span>
            <span className="flex items-center gap-1 text-rose-400">
              <span className="w-2 h-2 rounded-full bg-rose-400" /> Collision Risk (&le;6km)
            </span>
          </div>
        </div>
      </GlassCard>

      {/* Opposing Trains Telemetry Specs & Speed Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Train A Card (Eastbound) */}
        <GlassCard className="p-4 border-cyan-500/20">
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-xs font-mono">
                A
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-100">{trainSim.trainA.name}</h4>
                <span className="text-[10px] font-mono text-cyan-400">{trainSim.trainA.locomotiveType}</span>
              </div>
            </div>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40 font-bold">
              EASTBOUND →
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4 text-xs font-mono">
            <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400 text-[10px] block">CURRENT POSITION</span>
              <span className="text-base font-bold text-white">{trainSim.trainA.currentPositionKm.toFixed(2)} km</span>
            </div>
            <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400 text-[10px] block">SIMULATED VELOCITY</span>
              <span className="text-base font-bold text-cyan-300">{trainSim.trainA.speedKmh} km/h</span>
            </div>
          </div>

          {/* Speed Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono text-slate-400">
              <span>Throttle / Speed Adjustment:</span>
              <span className="text-cyan-300 font-bold">{trainSim.trainA.speedKmh} km/h</span>
            </div>
            <input
              type="range"
              min="20"
              max="130"
              step="5"
              value={trainSim.trainA.speedKmh}
              onChange={(e) => updateTrainASpeed(Number(e.target.value))}
              className="w-full accent-cyan-400 bg-slate-800 cursor-pointer h-1.5 rounded-lg"
            />
          </div>
        </GlassCard>

        {/* Train B Card (Westbound) */}
        <GlassCard className="p-4 border-purple-500/20">
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-xs font-mono">
                B
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-100">{trainSim.trainB.name}</h4>
                <span className="text-[10px] font-mono text-purple-400">{trainSim.trainB.locomotiveType}</span>
              </div>
            </div>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-500/40 font-bold">
              ← WESTBOUND
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4 text-xs font-mono">
            <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400 text-[10px] block">CURRENT POSITION</span>
              <span className="text-base font-bold text-white">{trainSim.trainB.currentPositionKm.toFixed(2)} km</span>
            </div>
            <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400 text-[10px] block">SIMULATED VELOCITY</span>
              <span className="text-base font-bold text-purple-300">{trainSim.trainB.speedKmh} km/h</span>
            </div>
          </div>

          {/* Speed Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono text-slate-400">
              <span>Throttle / Speed Adjustment:</span>
              <span className="text-purple-300 font-bold">{trainSim.trainB.speedKmh} km/h</span>
            </div>
            <input
              type="range"
              min="20"
              max="130"
              step="5"
              value={trainSim.trainB.speedKmh}
              onChange={(e) => updateTrainBSpeed(Number(e.target.value))}
              className="w-full accent-purple-400 bg-slate-800 cursor-pointer h-1.5 rounded-lg"
            />
          </div>
        </GlassCard>
      </div>

      {/* Physics and Metrics Calculation Box */}
      <GlassCard className="p-4 bg-slate-900/60 border-slate-700/40">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-center font-mono text-xs">
          <div className="p-3 rounded-lg bg-slate-800/40">
            <span className="text-slate-400 block text-[10px] mb-1">RELATIVE CLOSING SPEED</span>
            <span className="text-lg font-bold text-cyan-300">
              {trainSim.trainA.speedKmh + trainSim.trainB.speedKmh} km/h
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-800/40">
            <span className="text-slate-400 block text-[10px] mb-1">SEPARATION DISTANCE</span>
            <span className={`text-lg font-bold ${isRisk ? 'text-rose-400' : isCaution ? 'text-amber-400' : 'text-emerald-400'}`}>
              {trainSim.separationDistanceKm.toFixed(2)} km
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-800/40">
            <span className="text-slate-400 block text-[10px] mb-1">ESTIMATED TIME TO MEET</span>
            <span className="text-lg font-bold text-white">
              {formatTimeToMeet(trainSim.timeToMeetSec)}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-800/40">
            <span className="text-slate-400 block text-[10px] mb-1">BRAKING REGIME</span>
            <span className={`text-sm font-bold ${isRisk ? 'text-rose-400' : 'text-slate-300'}`}>
              {isRisk ? 'FULL EMERGENCY STOP' : isCaution ? 'SERVICE BRAKE READY' : 'CLEAR RUNWAY'}
            </span>
          </div>
        </div>
      </GlassCard>
    </div>
  );
};
