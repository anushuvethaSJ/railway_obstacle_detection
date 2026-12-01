import React from 'react';
import { Cpu, Smartphone, ShieldAlert } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';

export const DeviceManagement: React.FC = () => {
  const { devices, backendStatus, revokeDevice } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
          <Cpu className="w-5 h-5 text-sky-400" />
          Device Management
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Registered Android phones (Phone A / Phone B) and ESP32 hardware modules, heartbeats, active sessions, and revocation.
        </p>
      </div>

      <GlassCard className="overflow-hidden">
        {devices.length === 0 ? (
          <div className="py-12 text-center text-xs font-mono text-slate-400">
            {backendStatus === 'CONNECTED'
              ? 'No registered devices yet. Register phones via the Expo app or provision ESP32.'
              : 'Backend offline — device registry requires FastAPI + Supabase (Phase 3).'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#0b111e] border-b border-[#233048] text-slate-400">
                <tr>
                  <th className="py-3 px-4">Device ID</th>
                  <th className="py-3 px-4">Name &amp; Type</th>
                  <th className="py-3 px-4">Assigned Signal</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4">Last Heartbeat</th>
                  <th className="py-3 px-4">Active Session</th>
                  <th className="py-3 px-4 text-right">Security</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]">
                {devices.map((dev) => (
                  <tr key={dev.id} className="hover:bg-[#151e30]/50">
                    <td className="py-3 px-4 text-sky-400 font-semibold">{dev.deviceUid}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 text-slate-200 font-sans font-medium">
                        {dev.deviceType === 'ANDROID_PHONE' ? (
                          <Smartphone className="w-3.5 h-3.5 text-sky-400" />
                        ) : (
                          <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        {dev.deviceName}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {dev.platform} • v{dev.appVersion}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {dev.assignedSignalId || <span className="text-slate-500">Unassigned</span>}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={
                          dev.onlineState === 'ONLINE'
                            ? 'success'
                            : dev.onlineState === 'STALE'
                            ? 'warning'
                            : 'danger'
                        }
                        size="sm"
                      >
                        {dev.onlineState}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {dev.lastHeartbeat ? new Date(dev.lastHeartbeat).toLocaleString() : 'NEVER'}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {dev.activeSessionId || <span className="text-slate-500">None</span>}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {!dev.isRevoked ? (
                        <button
                          onClick={() => revokeDevice(dev.id)}
                          className="px-2.5 py-1 rounded bg-[#151e30] border border-rose-500/40 text-rose-400 hover:bg-rose-950/40 inline-flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3 h-3" /> Revoke
                        </button>
                      ) : (
                        <Badge variant="danger" size="sm">REVOKED</Badge>
                      )}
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
