import React from 'react';
import { TrainSimulationState } from '../../../types';
import { ArrowRight, ArrowLeft, AlertTriangle } from 'lucide-react';

interface AnimatedTrackVisualizerProps {
  trainSim: TrainSimulationState;
}

export const AnimatedTrackVisualizer: React.FC<AnimatedTrackVisualizerProps> = ({ trainSim }) => {
  const { trainA, trainB, trackLengthKm, separationDistanceKm, riskLevel } = trainSim;

  // Percentage calculations for positions along track
  const posAPct = Math.min(Math.max((trainA.currentPositionKm / trackLengthKm) * 100, 2), 96);
  const posBPct = Math.min(Math.max((trainB.currentPositionKm / trackLengthKm) * 100, 4), 98);

  const isRisk = riskLevel === 'COLLISION RISK';
  const isCaution = riskLevel === 'CAUTION';

  return (
    <div className="w-full space-y-4">
      {/* Top Track Distance Scale Labels */}
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 px-2">
        <span className="text-cyan-400 font-semibold">0.0 km (West Junction Terminus)</span>
        <span className="text-slate-500">Track Segment: Single Line Bi-Directional Section</span>
        <span className="text-purple-400 font-semibold">{trackLengthKm}.0 km (East Junction Terminus)</span>
      </div>

      {/* Main Miniature Track Graphic Container */}
      <div className={`relative h-44 rounded-xl p-4 overflow-hidden border transition-all duration-300 ${
        isRisk
          ? 'bg-[#18080c] border-rose-500/60 shadow-glow-red'
          : isCaution
          ? 'bg-[#181308] border-amber-500/50 shadow-glow-amber'
          : 'bg-[#060e1d] border-cyan-500/30'
      }`}>
        
        {/* Track sleepers background */}
        <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-14 flex items-center justify-between opacity-30 pointer-events-none">
          {Array.from({ length: 42 }).map((_, i) => (
            <div key={i} className="w-1 h-full bg-slate-500 rounded-sm" />
          ))}
        </div>

        {/* Steel Rail Line Graphic */}
        <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-4">
          {/* Top Rail */}
          <div className="w-full h-1 bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-400 shadow-sm" />
          <div className="h-2" />
          {/* Bottom Rail */}
          <div className="w-full h-1 bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-400 shadow-sm" />
        </div>

        {/* Central Collision Danger Zone Highlight if trains are close */}
        {(isRisk || isCaution) && (
          <div
            style={{
              left: `${posAPct}%`,
              width: `${Math.max(posBPct - posAPct, 0)}%`,
            }}
            className={`absolute top-1/2 -translate-y-1/2 h-16 pointer-events-none transition-all duration-300 ${
              isRisk
                ? 'bg-rose-500/25 border-x-2 border-rose-400 animate-pulse'
                : 'bg-amber-500/20 border-x-2 border-amber-400'
            }`}
          >
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded shadow ${
                isRisk ? 'bg-rose-950 text-rose-200 border border-rose-500' : 'bg-amber-950 text-amber-200 border border-amber-500'
              }`}>
                {separationDistanceKm} km GAP
              </span>
            </div>
          </div>
        )}

        {/* TRAIN A Representation (Moving Eastbound →) */}
        <div
          style={{ left: `${posAPct}%` }}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-full transition-all duration-300 z-10 flex flex-col items-center"
        >
          {/* Train A Tag */}
          <div className="bg-cyan-950/90 border border-cyan-500/60 text-cyan-200 px-2 py-0.5 rounded text-[10px] font-mono font-bold mb-1 shadow-md whitespace-nowrap flex items-center gap-1">
            <span>{trainA.code}</span>
            <ArrowRight className="w-3 h-3 text-cyan-400 animate-pulse" />
          </div>

          {/* Locomotive Body */}
          <div className="w-16 h-8 rounded-lg bg-gradient-to-r from-cyan-700 to-blue-600 border border-cyan-300 flex items-center justify-center shadow-lg relative">
            <span className="text-[10px] font-bold text-white font-mono">TR-101</span>
            {/* Headlights beam */}
            <div className="absolute right-0 top-1.5 w-8 h-5 bg-gradient-to-r from-cyan-300/60 to-transparent clip-path-beam pointer-events-none" />
            <div className="absolute -bottom-1 left-2 w-2 h-2 rounded-full bg-slate-300 border border-slate-700" />
            <div className="absolute -bottom-1 right-2 w-2 h-2 rounded-full bg-slate-300 border border-slate-700" />
          </div>

          {/* Distance Indicator Tag */}
          <span className="text-[10px] font-mono text-cyan-300 mt-1">
            {trainA.currentPositionKm.toFixed(1)} km
          </span>
        </div>

        {/* TRAIN B Representation (Moving Westbound ←) */}
        <div
          style={{ left: `${posBPct}%` }}
          className="absolute top-1/2 -translate-y-1/2 transition-all duration-300 z-10 flex flex-col items-center"
        >
          {/* Train B Tag */}
          <div className="bg-purple-950/90 border border-purple-500/60 text-purple-200 px-2 py-0.5 rounded text-[10px] font-mono font-bold mb-1 shadow-md whitespace-nowrap flex items-center gap-1">
            <ArrowLeft className="w-3 h-3 text-purple-400 animate-pulse" />
            <span>{trainB.code}</span>
          </div>

          {/* Locomotive Body */}
          <div className="w-16 h-8 rounded-lg bg-gradient-to-l from-purple-700 to-indigo-600 border border-purple-300 flex items-center justify-center shadow-lg relative">
            <span className="text-[10px] font-bold text-white font-mono">TR-204</span>
            {/* Headlights beam */}
            <div className="absolute left-0 top-1.5 w-8 h-5 bg-gradient-to-l from-purple-300/60 to-transparent pointer-events-none" />
            <div className="absolute -bottom-1 left-2 w-2 h-2 rounded-full bg-slate-300 border border-slate-700" />
            <div className="absolute -bottom-1 right-2 w-2 h-2 rounded-full bg-slate-300 border border-slate-700" />
          </div>

          {/* Distance Indicator Tag */}
          <span className="text-[10px] font-mono text-purple-300 mt-1">
            {trainB.currentPositionKm.toFixed(1)} km
          </span>
        </div>

        {/* Kilometer Tick Marks along track */}
        <div className="absolute inset-x-6 bottom-1 flex justify-between text-[9px] font-mono text-slate-400">
          <span>0km</span>
          <span>10km</span>
          <span>20km (Midpoint)</span>
          <span>30km</span>
          <span>40km</span>
        </div>
      </div>
    </div>
  );
};
