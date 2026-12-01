import React from 'react';
import { Info, AlertTriangle, Camera, ShieldCheck } from 'lucide-react';
import { GlassCard } from '../../common/GlassCard';

export const AboutProject: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
          <Info className="w-5 h-5 text-sky-400" />
          About Railway Monitor
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Experimental multi-module railway safety monitoring prototype.
        </p>
      </div>

      <GlassCard variant="warning" className="p-4 text-xs text-amber-200 space-y-1.5">
        <div className="flex items-center gap-2 font-semibold text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          Experimental Research &amp; Demonstration Prototype Disclaimer
        </div>
        <p className="text-amber-200/90 leading-relaxed">
          Railway Monitor is an experimental engineering prototype and is not certified railway safety equipment.
          It must never be connected to or used to control actual trains, railway signals, or real railway gates.
        </p>
      </GlassCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GlassCard className="p-5 space-y-2">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Camera className="w-4 h-4 text-sky-400" />
            Module A — Railway Track Monitoring
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Uses two movable Android phones running the Railway Monitor Expo app, streaming live video wirelessly over WebRTC
            to a Python FastAPI + OpenCV/YOLO AI engine with per-camera track ROI polygons, multi-frame stationary obstacle detection,
            and experimental train conflict analysis.
          </p>
        </GlassCard>

        <GlassCard className="p-5 space-y-2">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-400" />
            Module B — Railway Gate Monitoring
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Uses an ESP32 DevKit with PIR HC-SR501, HC-SR04 ultrasonic sensor, MG90S 180-degree servo, active buzzer, and Red/Green LEDs.
            Local obstacle detection continues offline without internet, while Wi-Fi transmits real-time telemetry and heartbeats to the backend.
            The gate remains strictly manual.
          </p>
        </GlassCard>
      </div>
    </div>
  );
};
