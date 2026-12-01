import React from 'react';
import { Link } from 'react-router-dom';
import {
  Radio,
  Wifi,
  WifiOff,
  Camera,
  AlertOctagon,
  GitFork,
  ShieldCheck,
  ArrowRight,
  Clock,
  ServerCrash,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';

export const OverviewDashboard: React.FC = () => {
  const {
    backendStatus,
    backendError,
    lastSystemUpdate,
    signals,
    devices,
    cameraSessions,
    alerts,
    collisionAnalysis,
    gateTelemetry,
    refreshAllData,
  } = useApp();

  const onlineDevices = devices.filter((d) => d.onlineState === 'ONLINE').length;
  const offlineDevices = devices.filter((d) => d.onlineState !== 'ONLINE').length;
  const activeCameraSessions = cameraSessions.filter((c) => c.streamStatus === 'STREAMING').length;
  const activeTrackAlerts = alerts.filter(
    (a) =>
      !a.acknowledged &&
      (a.category === 'HUMAN_DETECTION' ||
        a.category === 'ANIMAL_DETECTION' ||
        a.category === 'STATIONARY_OBSTACLE')
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Overview Dashboard</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Centralized monitoring summary from backend records.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
          <Badge variant={backendStatus === 'CONNECTED' ? 'success' : 'danger'}>
            Backend: {backendStatus}
          </Badge>
          <span className="text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Last Update: {lastSystemUpdate ? new Date(lastSystemUpdate).toLocaleTimeString() : 'WAITING FOR DATA'}
          </span>
        </div>
      </div>

      {/* Backend Offline Notice */}
      {backendStatus !== 'CONNECTED' && (
        <GlassCard variant="warning" className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ServerCrash className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-medium text-amber-200">
                Backend Server Not Connected
              </h2>
              <p className="text-xs text-amber-300/80 mt-0.5">
                {backendError || 'Waiting for FastAPI backend connection. No simulated telemetry is displayed.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => refreshAllData()}
            className="px-3 py-1.5 rounded-lg bg-[#151e30] hover:bg-[#1a253a] border border-amber-500/40 text-xs font-mono text-amber-200 shrink-0"
          >
            Retry Connection
          </button>
        </GlassCard>
      )}

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Registered Signals</span>
            <Radio className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-slate-100">{signals.length}</div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {signals.filter((s) => s.isEnabled).length} enabled
          </div>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Online Devices</span>
            <Wifi className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-emerald-400">{onlineDevices}</div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">Phones + ESP32</div>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Offline Devices</span>
            <WifiOff className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-slate-300">{offlineDevices}</div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">Disconnected / stale</div>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Active Camera Sessions</span>
            <Camera className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-slate-100">{activeCameraSessions}</div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">WebRTC streams</div>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Active Track Alerts</span>
            <AlertOctagon className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-rose-400">{activeTrackAlerts}</div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">Unacknowledged</div>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Total Alerts</span>
            <AlertOctagon className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-slate-100">{alerts.length}</div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">Recorded events</div>
        </GlassCard>
      </div>

      {/* Module Status Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Track Monitoring Summary */}
        <GlassCard className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#233048]">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-slate-100">Module A: Track Monitoring</h2>
              </div>
              <Badge variant={activeCameraSessions > 0 ? 'success' : 'neutral'} size="sm">
                {activeCameraSessions > 0 ? 'STREAMING' : 'OFFLINE'}
              </Badge>
            </div>

            <div className="my-4 space-y-2 text-xs font-mono">
              {cameraSessions.map((cam) => (
                <div
                  key={cam.slot}
                  className="p-2.5 rounded-lg bg-[#0b111e] border border-[#233048] flex items-center justify-between"
                >
                  <div>
                    <span className="text-slate-200 font-medium block">{cam.slot}</span>
                    <span className="text-[11px] text-slate-400">
                      {cam.signalId ? `Signal: ${cam.signalId}` : 'No signal assigned'}
                    </span>
                  </div>
                  <Badge variant={cam.streamStatus === 'STREAMING' ? 'success' : 'neutral'} size="sm">
                    {cam.streamStatus}
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          <Link
            to="/track"
            className="w-full py-2 px-3 rounded-lg bg-[#151e30] hover:bg-[#1a253a] border border-[#233048] text-xs font-mono text-sky-400 flex items-center justify-center gap-2"
          >
            Open Track Monitoring <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </GlassCard>

        {/* Train Collision Summary */}
        <GlassCard className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#233048]">
              <div className="flex items-center gap-2">
                <GitFork className="w-4 h-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-slate-100">Train Monitoring Status</h2>
              </div>
              <Badge
                variant={
                  collisionAnalysis.riskAssessment === 'HIGH PROTOTYPE RISK'
                    ? 'danger'
                    : collisionAnalysis.riskAssessment === 'POTENTIAL CONFLICT'
                    ? 'warning'
                    : collisionAnalysis.riskAssessment === 'NORMAL'
                    ? 'success'
                    : 'neutral'
                }
                size="sm"
              >
                {collisionAnalysis.riskAssessment}
              </Badge>
            </div>

            <div className="my-4 space-y-2 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-[#0b111e] border border-[#233048] flex justify-between">
                <span className="text-slate-400">Tracked Trains</span>
                <span className="text-slate-200">{collisionAnalysis.activeTrains.length}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0b111e] border border-[#233048] flex justify-between">
                <span className="text-slate-400">Data Freshness</span>
                <span className="text-slate-200">{collisionAnalysis.dataFreshness}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                {collisionAnalysis.potentialConflictInfo}
              </p>
            </div>
          </div>

          <Link
            to="/collision"
            className="w-full py-2 px-3 rounded-lg bg-[#151e30] hover:bg-[#1a253a] border border-[#233048] text-xs font-mono text-sky-400 flex items-center justify-center gap-2"
          >
            Open Collision Analysis <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </GlassCard>

        {/* Gate Monitoring Summary */}
        <GlassCard className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#233048]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-slate-100">Module B: Gate Monitoring</h2>
              </div>
              <Badge
                variant={gateTelemetry.esp32WifiStatus === 'ONLINE' ? 'success' : 'neutral'}
                size="sm"
              >
                ESP32: {gateTelemetry.esp32WifiStatus}
              </Badge>
            </div>

            <div className="my-4 space-y-2 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-[#0b111e] border border-[#233048] flex justify-between">
                <span className="text-slate-400">Manual Gate Status</span>
                <span className="text-slate-200">{gateTelemetry.gateStatus}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0b111e] border border-[#233048] flex justify-between">
                <span className="text-slate-400">Ultrasonic Distance</span>
                <span className="text-slate-200">
                  {gateTelemetry.ultrasonicDistanceCm !== null
                    ? `${gateTelemetry.ultrasonicDistanceCm} cm`
                    : 'WAITING FOR DATA'}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0b111e] border border-[#233048] flex justify-between">
                <span className="text-slate-400">Last Sensor Update</span>
                <span className="text-slate-200">
                  {gateTelemetry.lastSensorUpdate
                    ? new Date(gateTelemetry.lastSensorUpdate).toLocaleTimeString()
                    : 'OFFLINE'}
                </span>
              </div>
            </div>
          </div>

          <Link
            to="/gate"
            className="w-full py-2 px-3 rounded-lg bg-[#151e30] hover:bg-[#1a253a] border border-[#233048] text-xs font-mono text-sky-400 flex items-center justify-center gap-2"
          >
            Open Gate Monitoring <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </GlassCard>
      </div>

      {/* Recent Alerts */}
      <GlassCard className="p-5">
        <div className="flex items-center justify-between pb-3 border-b border-[#233048]">
          <h2 className="text-sm font-semibold text-slate-100">Recent Alerts</h2>
          <Link to="/alerts" className="text-xs font-mono text-sky-400 hover:underline">
            View All Alerts
          </Link>
        </div>

        {alerts.length === 0 ? (
          <div className="py-10 text-center text-xs font-mono text-slate-400">
            {backendStatus === 'CONNECTED'
              ? 'No alerts recorded in backend database.'
              : 'Waiting for backend connection to load alerts.'}
          </div>
        ) : (
          <div className="divide-y divide-[#1e293b] mt-2">
            {alerts.slice(0, 5).map((alert) => (
              <div key={alert.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        alert.severity === 'critical' || alert.severity === 'high'
                          ? 'danger'
                          : alert.severity === 'warning'
                          ? 'warning'
                          : 'info'
                      }
                      size="sm"
                    >
                      {alert.severity}
                    </Badge>
                    <span className="font-medium text-slate-200">{alert.category}</span>
                    {alert.signalId && (
                      <span className="font-mono text-sky-400">[{alert.signalId}]</span>
                    )}
                  </div>
                  <p className="text-slate-400 mt-1">{alert.description}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                  {new Date(alert.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
