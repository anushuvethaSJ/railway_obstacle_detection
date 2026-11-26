import React from 'react';
import { 
  Settings, 
  Volume2, 
  VolumeX, 
  Sliders, 
  Palette, 
  ShieldAlert, 
  Cpu, 
  Camera, 
  Radio, 
  RotateCcw,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';

export const SystemSettings: React.FC = () => {
  const { settings, updateSettings, playAlertSound } = useApp();

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <Settings className="w-6 h-6 text-cyan-400" />
              System Calibration & Demonstration Configuration
            </h1>
            <DemoBadge label="OPERATIONS CONFIG" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
            Fine-tune sensory polling rates, collision alarm distance thresholds, audio synthesizer feedback, and theme highlights.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Collision Warning Thresholds */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-cyan-500/15">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-sm text-slate-100 font-mono">Module 3: Collision Thresholds</h3>
          </div>

          <div className="space-y-3 text-xs font-mono">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Caution Alarm Threshold:</span>
                <span className="text-amber-300 font-bold">{settings.cautionDistanceThresholdKm} km</span>
              </div>
              <input
                type="range"
                min="8"
                max="25"
                step="1"
                value={settings.cautionDistanceThresholdKm}
                onChange={(e) => updateSettings({ cautionDistanceThresholdKm: Number(e.target.value) })}
                className="w-full accent-amber-400 bg-slate-800 cursor-pointer h-1.5 rounded-lg"
              />
              <span className="text-[10px] text-slate-500">
                Advisory slow-down warning emitted when opposing trains are within this distance.
              </span>
            </div>

            <div className="pt-2">
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Critical Danger Alarm Threshold:</span>
                <span className="text-rose-400 font-bold">{settings.dangerDistanceThresholdKm} km</span>
              </div>
              <input
                type="range"
                min="2"
                max="10"
                step="0.5"
                value={settings.dangerDistanceThresholdKm}
                onChange={(e) => updateSettings({ dangerDistanceThresholdKm: Number(e.target.value) })}
                className="w-full accent-rose-500 bg-slate-800 cursor-pointer h-1.5 rounded-lg"
              />
              <span className="text-[10px] text-slate-500">
                Emergency braking interlock commanded when opposing trains breach this boundary.
              </span>
            </div>
          </div>
        </GlassCard>

        {/* Audio Synthesizer & Alarm Tones */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-cyan-500/15">
            <Volume2 className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-sm text-slate-100 font-mono">Audio & Acoustic Warnings</h3>
          </div>

          <div className="space-y-3 text-xs font-mono">
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-900/60 border border-slate-800">
              <div>
                <span className="text-slate-200 font-bold block">Acoustic Audio Alarm</span>
                <span className="text-[11px] text-slate-400">Web Audio API synthesized tone alerts</span>
              </div>
              <button
                onClick={() => {
                  const next = !settings.soundAlertsEnabled;
                  updateSettings({ soundAlertsEnabled: next });
                  if (next) playAlertSound('beep');
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-bold transition-colors ${
                  settings.soundAlertsEnabled
                    ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {settings.soundAlertsEnabled ? 'ENABLED' : 'MUTED'}
              </button>
            </div>

            <div>
              <span className="text-slate-400 block mb-2">Test Synthesizer Sounds:</span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => playAlertSound('beep')}
                  className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                >
                  Subtle Beep
                </button>
                <button
                  onClick={() => playAlertSound('radar')}
                  className="px-2 py-1.5 rounded bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/30 transition-colors"
                >
                  Radar Chirp
                </button>
                <button
                  onClick={() => playAlertSound('critical')}
                  className="px-2 py-1.5 rounded bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 transition-colors"
                >
                  Critical Horn
                </button>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Hardware Mock Interfaces & Pinout Placeholders */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-cyan-500/15">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-sm text-slate-100 font-mono">Microcontroller Interface Pinout</h3>
          </div>

          <div className="space-y-2 text-xs font-mono text-slate-400">
            <p className="text-[11px] leading-relaxed">
              Planned pin mapping for Arduino Uno / ESP32 edge deployment (future backend integration):
            </p>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
              <div className="flex justify-between">
                <span>PIR HC-SR501 Digital In:</span>
                <span className="text-cyan-300 font-bold">GPIO 14 (D14)</span>
              </div>
              <div className="flex justify-between">
                <span>HC-SR04 Trigger / Echo:</span>
                <span className="text-cyan-300 font-bold">GPIO 12 (Trig) / GPIO 13 (Echo)</span>
              </div>
              <div className="flex justify-between">
                <span>MG90S Servo PWM Out:</span>
                <span className="text-cyan-300 font-bold">GPIO 15 (PWM Channel 0)</span>
              </div>
              <div className="flex justify-between">
                <span>Signal Aspect Red / Green Relay:</span>
                <span className="text-cyan-300 font-bold">GPIO 18 / GPIO 19</span>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* UI Theme Customization */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-cyan-500/15">
            <Palette className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-sm text-slate-100 font-mono">Dark Glassmorphism UI Accents</h3>
          </div>

          <div className="space-y-3 text-xs font-mono">
            <span className="text-slate-400 block">Select Primary Operations Accent Glow:</span>
            <div className="grid grid-cols-4 gap-2">
              <button
                onClick={() => updateSettings({ themeAccent: 'cyan' })}
                className={`p-2 rounded-lg border text-center transition-all ${
                  settings.themeAccent === 'cyan'
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 font-bold shadow-glow-cyan'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                Cyan Blue
              </button>
              <button
                onClick={() => updateSettings({ themeAccent: 'blue' })}
                className={`p-2 rounded-lg border text-center transition-all ${
                  settings.themeAccent === 'blue'
                    ? 'border-blue-400 bg-blue-500/20 text-blue-300 font-bold shadow-glow-blue'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                Cobalt
              </button>
              <button
                onClick={() => updateSettings({ themeAccent: 'purple' })}
                className={`p-2 rounded-lg border text-center transition-all ${
                  settings.themeAccent === 'purple'
                    ? 'border-purple-400 bg-purple-500/20 text-purple-300 font-bold'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                Violet
              </button>
              <button
                onClick={() => updateSettings({ themeAccent: 'emerald' })}
                className={`p-2 rounded-lg border text-center transition-all ${
                  settings.themeAccent === 'emerald'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 font-bold'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                Emerald
              </button>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
