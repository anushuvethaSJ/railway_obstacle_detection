import React, { useState } from 'react';
import { AlertOctagon, Search, Download, Check, Eye, X } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { AlertCategory, SystemAlertRecord } from '../../../types';

const ALL_CATEGORIES: AlertCategory[] = [
  'HUMAN_DETECTION',
  'ANIMAL_DETECTION',
  'STATIONARY_OBSTACLE',
  'TRAIN_TRACKING',
  'POTENTIAL_CONFLICT',
  'GATE_MOTION',
  'GATE_OBSTACLE',
  'DEVICE_DISCONNECTION',
  'SENSOR_FAILURE',
];

export const AlertsAndHistory: React.FC = () => {
  const { alerts, acknowledgeAlert, backendStatus } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [ackFilter, setAckFilter] = useState<'ALL' | 'UNACKED' | 'ACKED'>('ALL');
  const [selectedAlert, setSelectedAlert] = useState<SystemAlertRecord | null>(null);

  const filtered = alerts.filter((a) => {
    if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
    if (ackFilter === 'UNACKED' && a.acknowledged) return false;
    if (ackFilter === 'ACKED' && !a.acknowledged) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        a.alertId.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.sourceDevice.toLowerCase().includes(q) ||
        (a.signalId || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const exportJson = () => {
    const uri = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(filtered, null, 2));
    const el = document.createElement('a');
    el.setAttribute('href', uri);
    el.setAttribute('download', `railway-monitor-alerts-${Date.now()}.json`);
    document.body.appendChild(el);
    el.click();
    el.remove();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <AlertOctagon className="w-5 h-5 text-sky-400" />
            Alerts &amp; History
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Track detections, potential conflicts, gate alerts, device disconnections, and sensor failures.
          </p>
        </div>

        <button
          onClick={exportJson}
          disabled={filtered.length === 0}
          className="px-3.5 py-1.5 rounded-lg bg-[#151e30] hover:bg-[#1a253a] border border-[#233048] text-xs font-mono text-slate-200 flex items-center gap-1.5 disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" /> Export JSON
        </button>
      </div>

      {/* Filters */}
      <GlassCard className="p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs font-mono">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search alert ID, signal, device..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#0b111e] border border-[#233048] rounded-lg pl-8 pr-3 py-2 text-slate-200 outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[#0b111e] border border-[#233048] rounded-lg px-2.5 py-2 text-slate-200 outline-none"
          >
            <option value="ALL">All Categories</option>
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg bg-[#0b111e] border border-[#233048] p-0.5">
            {(['ALL', 'UNACKED', 'ACKED'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setAckFilter(st)}
                className={`px-2.5 py-1 rounded ${
                  ackFilter === st ? 'bg-[#1a253a] text-sky-400 font-medium' : 'text-slate-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      {/* Alerts Table */}
      <GlassCard className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs font-mono text-slate-400">
            {backendStatus === 'CONNECTED'
              ? 'No alerts match the current filter.'
              : 'Backend offline — connect backend to view persisted alerts and history.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#0b111e] border-b border-[#233048] text-slate-400">
                <tr>
                  <th className="py-3 px-4">Alert ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Source / Signal</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]">
                {filtered.map((alert) => (
                  <tr key={alert.id} className="hover:bg-[#151e30]/50">
                    <td className="py-3 px-4 text-sky-400 font-semibold">{alert.alertId}</td>
                    <td className="py-3 px-4 text-slate-200">{alert.category}</td>
                    <td className="py-3 px-4 text-slate-300">
                      {alert.sourceDevice} {alert.signalId ? `(${alert.signalId})` : ''}
                    </td>
                    <td className="py-3 px-4">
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
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {new Date(alert.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={alert.acknowledged ? 'success' : 'warning'} size="sm">
                        {alert.acknowledged ? 'ACKNOWLEDGED' : 'OPEN'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedAlert(alert)}
                        className="p-1.5 rounded bg-[#151e30] border border-[#233048] text-slate-300 hover:text-sky-400"
                        title="View supporting data"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {!alert.acknowledged && (
                        <button
                          onClick={() => acknowledgeAlert(alert.alertId)}
                          className="p-1.5 rounded bg-[#151e30] border border-[#233048] text-emerald-400 hover:bg-emerald-950/50"
                          title="Acknowledge alert"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Supporting Data Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="w-full max-w-lg control-panel-elevated p-5 relative space-y-3 text-xs font-mono">
            <button
              onClick={() => setSelectedAlert(null)}
              className="absolute top-4 right-4 p-1 rounded bg-[#0b111e] border border-[#233048] text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-semibold text-slate-100">
              Alert {selectedAlert.alertId} — Supporting Details
            </h3>
            <p className="text-slate-300 font-sans">{selectedAlert.description}</p>
            <pre className="p-3 rounded-lg bg-[#0b111e] border border-[#233048] text-[11px] text-slate-300 overflow-x-auto">
              {JSON.stringify(selectedAlert.supportingData || {}, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
