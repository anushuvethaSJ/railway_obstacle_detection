import React, { useEffect, useState } from 'react';
import { ShieldCheck, Wifi, WifiOff, Cpu, Info } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { backendApi } from '../../../services/api';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';

export const GateMonitoring: React.FC = () => {
  const { gateTelemetry, gateHistory, backendStatus } = useApp();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [commandPending, setCommandPending] = useState<'OPEN' | 'CLOSE' | null>(null);
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const isBackendUp = backendStatus === 'CONNECTED';
  const lastUpdateMs = gateTelemetry.lastSensorUpdate ? Date.parse(gateTelemetry.lastSensorUpdate) : NaN;
  const hasData = Number.isFinite(lastUpdateMs);
  const isStale = hasData && nowMs - lastUpdateMs > 15000;
  const isOnline =
    isBackendUp &&
    gateTelemetry.esp32WifiStatus === 'ONLINE' &&
    hasData &&
    !isStale;

  const connectionState: 'ONLINE' | 'OFFLINE' | 'ERROR' = !isBackendUp
    ? 'ERROR'
    : isOnline
    ? 'ONLINE'
    : 'OFFLINE';

  const connectionVariant =
    connectionState === 'ONLINE'
      ? 'success'
      : connectionState === 'ERROR'
      ? 'danger'
      : 'neutral';

  const handleGateCommand = async (cmd: 'OPEN' | 'CLOSE') => {
    setCommandPending(cmd);
    setCommandFeedback(null);
    const res = await backendApi.sendGateCommand(gateTelemetry.gateModuleId || 'ESP32-GATE-01', cmd);
    setCommandPending(null);
    if (res.ok) {
      setCommandFeedback(`Command ${cmd} queued for ESP32`);
    } else {
      setCommandFeedback(res.error || `Failed to send ${cmd} command`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-sky-400" />
            Gate Monitoring (Module B — ESP32 Hardware)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Gate Module ID: <span className="font-mono text-slate-200">{gateTelemetry.gateModuleId}</span> •
            Manual gate only (no automatic opening or closing control).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!isBackendUp || commandPending !== null}
            onClick={() => handleGateCommand('OPEN')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition"
          >
            {commandPending === 'OPEN' ? 'Sending...' : 'OPEN Gate'}
          </button>
          <button
            type="button"
            disabled={!isBackendUp || commandPending !== null}
            onClick={() => handleGateCommand('CLOSE')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600/80 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition"
          >
            {commandPending === 'CLOSE' ? 'Sending...' : 'CLOSE Gate'}
          </button>
          <Badge variant={connectionVariant}>
            {connectionState === 'ONLINE' ? (
              <span className="flex items-center gap-1.5">
                <Wifi className="w-3 h-3" /> ESP32: ONLINE
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <WifiOff className="w-3 h-3" /> ESP32: {connectionState}
              </span>
            )}
          </Badge>
          <Badge variant="neutral">Gate: {gateTelemetry.gateStatus}</Badge>
        </div>
      </div>

      {commandFeedback && (
        <div className="text-xs font-mono text-slate-300 bg-slate-800/70 border border-slate-700/60 rounded-lg px-3 py-2">
          {commandFeedback}
        </div>
      )}

      {/* Sensor Telemetry Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <GlassCard className="p-4">
          <span className="text-slate-400 block mb-1">PIR Motion (GPIO 27)</span>
          <span className="text-base font-semibold text-slate-100">
            {gateTelemetry.pirMotionDetected === null
              ? 'WAITING'
              : gateTelemetry.pirMotionDetected
              ? 'MOTION DETECTED'
              : 'NO MOTION'}
          </span>
        </GlassCard>

        <GlassCard className="p-4">
          <span className="text-slate-400 block mb-1">Ultrasonic (GPIO 25/26)</span>
          <span className="text-base font-semibold text-slate-100">
            {gateTelemetry.ultrasonicDistanceCm !== null
              ? `${gateTelemetry.ultrasonicDistanceCm} cm`
              : 'WAITING'}
          </span>
        </GlassCard>

        <GlassCard className="p-4">
          <span className="text-slate-400 block mb-1">Servo MG90S (GPIO 18)</span>
          <span className="text-base font-semibold text-slate-100">
            {gateTelemetry.servoPositionDeg !== null
              ? `${gateTelemetry.servoPositionDeg}° (${gateTelemetry.servoScanStatus})`
              : gateTelemetry.servoScanStatus}
          </span>
        </GlassCard>

        <GlassCard className="p-4">
          <span className="text-slate-400 block mb-1">Obstacle Status</span>
          <span
            className={`text-base font-semibold ${
              gateTelemetry.obstacleDetected === true
                ? 'text-rose-400'
                : gateTelemetry.obstacleDetected === false
                ? 'text-emerald-400'
                : 'text-slate-400'
            }`}
          >
            {gateTelemetry.obstacleDetected === null
              ? 'UNKNOWN'
              : gateTelemetry.obstacleDetected
              ? 'OBSTACLE PRESENT'
              : 'CLEAR'}
          </span>
        </GlassCard>
      </div>

      {/* Hardware Indicators & Last Update */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GlassCard className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-400" />
            Local Hardware Indicators
          </h2>
          <div className="grid grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg bg-[#0b111e] border border-[#233048]">
              <span className="text-slate-400 block">Buzzer (GPIO 17)</span>
              <span className="text-slate-200 font-semibold mt-1 block">
                {gateTelemetry.buzzerActive === null
                  ? 'UNKNOWN'
                  : gateTelemetry.buzzerActive
                  ? 'ON'
                  : 'OFF'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#0b111e] border border-[#233048]">
              <span className="text-slate-400 block">Red LED (GPIO 4)</span>
              <span className="text-slate-200 font-semibold mt-1 block">
                {gateTelemetry.redLedActive === null
                  ? 'UNKNOWN'
                  : gateTelemetry.redLedActive
                  ? 'ON'
                  : 'OFF'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#0b111e] border border-[#233048]">
              <span className="text-slate-400 block">Green LED (GPIO 16)</span>
              <span className="text-slate-200 font-semibold mt-1 block">
                {gateTelemetry.greenLedActive === null
                  ? 'UNKNOWN'
                  : gateTelemetry.greenLedActive
                  ? 'ON'
                  : 'OFF'}
              </span>
            </div>
          </div>
          <div className="text-xs font-mono text-slate-400 pt-1">
            Last Sensor Update:{' '}
            {gateTelemetry.lastSensorUpdate
              ? new Date(gateTelemetry.lastSensorUpdate).toLocaleString()
              : 'NO TELEMETRY RECEIVED'}
          </div>
        </GlassCard>

        <GlassCard className="p-5 space-y-2 text-xs text-slate-400 leading-relaxed">
          <div className="flex items-center gap-2 text-slate-200 font-semibold text-sm">
            <Info className="w-4 h-4 text-sky-400" />
            Gate Sensor &amp; Safety Notes
          </div>
          <p>
            • The railway gate is <strong>manual</strong>; this dashboard never opens or closes a physical gate.
          </p>
          <p>
            • PIR detects infrared motion and HC-SR04 measures acoustic distance; neither sensor reliably classifies humans vs. animals.
          </p>
          <p>
            • Local detection (PIR, servo scan, ultrasonic, buzzer, LEDs) operates independently on the ESP32 even without a laptop or internet connection.
          </p>
          <p>
            • Live telemetry is transmitted from ESP32 over USB Serial (115200 baud) to the laptop Python bridge and forwarded to FastAPI.
          </p>
        </GlassCard>
      </div>

      {/* Sensor History */}
      <GlassCard className="overflow-hidden">
        <div className="p-4 border-b border-[#233048] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Sensor History</h2>
          <span className="text-xs font-mono text-slate-400">{gateHistory.length} records</span>
        </div>
        {gateHistory.length === 0 ? (
          <div className="py-10 text-center text-xs font-mono text-slate-400">
            Waiting for wireless ESP32 sensor readings.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#0b111e] border-b border-[#233048] text-slate-400">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">PIR Motion</th>
                  <th className="py-3 px-4">Ultrasonic (cm)</th>
                  <th className="py-3 px-4">Servo Angle</th>
                  <th className="py-3 px-4">Obstacle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]">
                {gateHistory.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 px-4 text-slate-300">
                      {new Date(row.recordedAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4">{row.pirMotion ? 'YES' : 'NO'}</td>
                    <td className="py-2.5 px-4">{row.ultrasonicCm} cm</td>
                    <td className="py-2.5 px-4">{row.servoAngle}°</td>
                    <td className="py-2.5 px-4">
                      <Badge variant={row.obstacleDetected ? 'danger' : 'success'} size="sm">
                        {row.obstacleDetected ? 'DETECTED' : 'CLEAR'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
};
