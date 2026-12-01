import React from 'react';
import { Settings, Server, Shield, Sliders, Volume2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';

export const SystemSettings: React.FC = () => {
  const { config, updateConfig, backendStatus, playAlertBeep } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
          <Settings className="w-5 h-5 text-sky-400" />
          System Settings
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Backend connection info, AI &amp; ROI thresholds, signal/camera policies, and alert configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Backend Connection Info */}
        <GlassCard className="p-5 space-y-3 text-xs font-mono">
          <div className="flex items-center justify-between pb-2 border-b border-[#233048]">
            <span className="text-sm font-sans font-semibold text-slate-100 flex items-center gap-2">
              <Server className="w-4 h-4 text-sky-400" /> Backend Connection
            </span>
            <Badge variant={backendStatus === 'CONNECTED' ? 'success' : 'danger'} size="sm">
              {backendStatus}
            </Badge>
          </div>
          <div className="space-y-2">
            <div>
              <span className="text-slate-400 block">REST API Base URL (VITE_API_BASE_URL)</span>
              <div className="mt-1 p-2 rounded bg-[#0b111e] border border-[#233048] text-slate-200">
                {config.backendBaseUrl}
              </div>
            </div>
            <div>
              <span className="text-slate-400 block">WebSocket Telemetry URL (VITE_WS_URL)</span>
              <div className="mt-1 p-2 rounded bg-[#0b111e] border border-[#233048] text-slate-200">
                {config.wsUrl}
              </div>
            </div>
          </div>
        </GlassCard>

        {/* User Roles & Permissions */}
        <GlassCard className="p-5 space-y-3 text-xs">
          <div className="pb-2 border-b border-[#233048]">
            <span className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Shield className="w-4 h-4 text-sky-400" /> Roles &amp; Signal Authorization
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-[#0b111e] border border-[#233048]">
            <div>
              <span className="text-slate-200 font-medium block">Allow Manual Signal Registration</span>
              <span className="text-slate-400">Controls whether authorized Expo app users can register new signals.</span>
            </div>
            <button
              onClick={() =>
                updateConfig({ allowManualSignalRegistration: !config.allowManualSignalRegistration })
              }
              className={`px-3 py-1 rounded font-mono border ${
                config.allowManualSignalRegistration
                  ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-400'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {config.allowManualSignalRegistration ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            User management &amp; Supabase RLS role policies are enforced server-side in Phase 3.
          </p>
        </GlassCard>

        {/* AI & ROI Detection Thresholds */}
        <GlassCard className="p-5 space-y-3 text-xs font-mono">
          <div className="pb-2 border-b border-[#233048]">
            <span className="text-sm font-sans font-semibold text-slate-100 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-400" /> AI &amp; Gate Thresholds
            </span>
          </div>

          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>Stationary Obstacle Duration Threshold</span>
              <span className="text-sky-400">{config.stationaryThresholdSec}s</span>
            </div>
            <input
              type="range"
              min="2"
              max="30"
              value={config.stationaryThresholdSec}
              onChange={(e) => updateConfig({ stationaryThresholdSec: Number(e.target.value) })}
              className="w-full accent-sky-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>YOLO Confidence Threshold</span>
              <span className="text-sky-400">{Math.round(config.aiConfidenceThreshold * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="0.95"
              step="0.05"
              value={config.aiConfidenceThreshold}
              onChange={(e) => updateConfig({ aiConfidenceThreshold: Number(e.target.value) })}
              className="w-full accent-sky-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>Gate Ultrasonic Obstacle Threshold</span>
              <span className="text-sky-400">{config.gateObstacleThresholdCm} cm</span>
            </div>
            <input
              type="range"
              min="30"
              max="300"
              step="10"
              value={config.gateObstacleThresholdCm}
              onChange={(e) => updateConfig({ gateObstacleThresholdCm: Number(e.target.value) })}
              className="w-full accent-sky-400"
            />
          </div>
        </GlassCard>

        {/* Alert Audio Configuration */}
        <GlassCard className="p-5 space-y-3 text-xs font-mono">
          <div className="pb-2 border-b border-[#233048]">
            <span className="text-sm font-sans font-semibold text-slate-100 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-sky-400" /> Alert Notification Audio
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-[#0b111e] border border-[#233048]">
            <span className="text-slate-300">Audible Alert Tone on Incoming WebSocket Alerts</span>
            <button
              onClick={() => updateConfig({ audioAlertsEnabled: !config.audioAlertsEnabled })}
              className={`px-3 py-1 rounded border ${
                config.audioAlertsEnabled
                  ? 'bg-sky-950/60 border-sky-700/50 text-sky-400'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {config.audioAlertsEnabled ? 'ON' : 'MUTED'}
            </button>
          </div>
          <button
            onClick={playAlertBeep}
            className="px-3 py-1.5 rounded bg-[#151e30] border border-[#233048] text-slate-300 hover:text-sky-400"
          >
            Test Alert Tone
          </button>
        </GlassCard>
      </div>
    </div>
  );
};
