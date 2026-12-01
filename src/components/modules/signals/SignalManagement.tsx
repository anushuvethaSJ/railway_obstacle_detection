import React, { useState } from 'react';
import { Radio, Plus, Power, Trash2, History, AlertCircle } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { MonitoringDirection, SignalRecord } from '../../../types';

export const SignalManagement: React.FC = () => {
  const {
    signals,
    signalHistory,
    backendStatus,
    createSignal,
    toggleSignalEnabled,
    deleteSignal,
    config,
    updateConfig,
  } = useApp();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [signalId, setSignalId] = useState('');
  const [signalName, setSignalName] = useState('');
  const [prototypeLocation, setPrototypeLocation] = useState('');
  const [monitoringDirection, setMonitoringDirection] = useState<MonitoringDirection>('DIRECTION_A');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!signalId.trim() || !signalName.trim() || !prototypeLocation.trim()) {
      setFormError('Signal ID, Signal Name, and Prototype Location are required.');
      return;
    }

    setSubmitting(true);
    const res = await createSignal({
      signalId: signalId.trim().toUpperCase(),
      signalName: signalName.trim(),
      prototypeLocation: prototypeLocation.trim(),
      monitoringDirection,
      registrationType: 'PREDEFINED',
      isEnabled: true,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error || 'Failed to register signal.');
      return;
    }

    setSignalId('');
    setSignalName('');
    setPrototypeLocation('');
    setShowCreateForm(false);
  };

  const handleToggle = async (sig: SignalRecord) => {
    const res = await toggleSignalEnabled(sig);
    if (!res.ok && res.error) {
      setFormError(res.error);
    }
  };

  const handleDelete = async (sig: SignalRecord) => {
    if (sig.assignmentStatus === 'ASSIGNED') {
      setFormError(`Cannot delete ${sig.signalId} while assigned to a device.`);
      return;
    }
    const res = await deleteSignal(sig.signalId);
    if (!res.ok && res.error) {
      setFormError(res.error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <Radio className="w-5 h-5 text-sky-400" />
            Signal Management
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Predefined signal administration &amp; authorized manual signal registration tracking (prototype identifiers only, e.g. SIG-001).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() =>
              updateConfig({ allowManualSignalRegistration: !config.allowManualSignalRegistration })
            }
            className="px-3 py-1.5 rounded-lg bg-[#111827] border border-[#233048] text-xs font-mono text-slate-300"
          >
            Mobile Manual Registration:{' '}
            <span className={config.allowManualSignalRegistration ? 'text-emerald-400' : 'text-rose-400'}>
              {config.allowManualSignalRegistration ? 'ALLOWED' : 'BLOCKED'}
            </span>
          </button>

          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Create Predefined Signal
          </button>
        </div>
      </div>

      {formError && (
        <GlassCard variant="danger" className="p-3 flex items-center gap-2 text-xs text-rose-300 font-mono">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{formError}</span>
        </GlassCard>
      )}

      {showCreateForm && (
        <GlassCard className="p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-3">Create Predefined Prototype Signal</h2>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1 font-mono">Signal ID (Unique)</label>
              <input
                type="text"
                placeholder="SIG-001"
                value={signalId}
                onChange={(e) => setSignalId(e.target.value)}
                className="w-full bg-[#0b111e] border border-[#233048] rounded-lg px-3 py-2 text-slate-200 font-mono outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-mono">Signal Name</label>
              <input
                type="text"
                placeholder="North Corridor Point A"
                value={signalName}
                onChange={(e) => setSignalName(e.target.value)}
                className="w-full bg-[#0b111e] border border-[#233048] rounded-lg px-3 py-2 text-slate-200 outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-mono">Prototype Location / Section</label>
              <input
                type="text"
                placeholder="Test Section 1 - Eastbound"
                value={prototypeLocation}
                onChange={(e) => setPrototypeLocation(e.target.value)}
                className="w-full bg-[#0b111e] border border-[#233048] rounded-lg px-3 py-2 text-slate-200 outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-mono">Monitoring Direction</label>
              <select
                value={monitoringDirection}
                onChange={(e) => setMonitoringDirection(e.target.value as MonitoringDirection)}
                className="w-full bg-[#0b111e] border border-[#233048] rounded-lg px-3 py-2 text-slate-200 font-mono outline-none focus:border-sky-500"
              >
                <option value="DIRECTION_A">DIRECTION_A</option>
                <option value="DIRECTION_B">DIRECTION_B</option>
                <option value="BIDIRECTIONAL">BIDIRECTIONAL</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="px-3 py-1.5 rounded-lg bg-[#151e30] border border-[#233048] text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save to Backend'}
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Registered Signals Table */}
      <GlassCard className="overflow-hidden">
        <div className="p-4 border-b border-[#233048] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Registered Signals</h2>
          <span className="text-xs font-mono text-slate-400">{signals.length} total</span>
        </div>

        {signals.length === 0 ? (
          <div className="py-12 text-center text-xs font-mono text-slate-400">
            {backendStatus === 'CONNECTED'
              ? 'No signals registered yet. Create a predefined signal or register from the Expo app.'
              : 'Backend offline — connect FastAPI + Supabase (Phase 3) to manage persistent signals.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#0b111e] border-b border-[#233048] text-slate-400">
                <tr>
                  <th className="py-3 px-4">Signal ID</th>
                  <th className="py-3 px-4">Name &amp; Location</th>
                  <th className="py-3 px-4">Direction</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Assigned Phone</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]">
                {signals.map((sig) => (
                  <tr key={sig.id} className="hover:bg-[#151e30]/60">
                    <td className="py-3 px-4 font-semibold text-sky-400">{sig.signalId}</td>
                    <td className="py-3 px-4">
                      <div className="text-slate-200 font-sans font-medium">{sig.signalName}</div>
                      <div className="text-[11px] text-slate-400">{sig.prototypeLocation}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{sig.monitoringDirection}</td>
                    <td className="py-3 px-4">
                      <Badge variant={sig.registrationType === 'MANUAL' ? 'info' : 'neutral'} size="sm">
                        {sig.registrationType}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {sig.assignedDeviceName || <span className="text-slate-500">Unassigned</span>}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={!sig.isEnabled ? 'neutral' : sig.status === 'ACTIVE' ? 'success' : 'warning'}
                        size="sm"
                      >
                        {!sig.isEnabled ? 'DISABLED' : sig.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => handleToggle(sig)}
                        className="p-1.5 rounded bg-[#151e30] border border-[#233048] text-slate-300 hover:text-sky-400"
                        title={sig.isEnabled ? 'Disable Signal' : 'Enable Signal'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(sig)}
                        className="p-1.5 rounded bg-[#151e30] border border-[#233048] text-slate-400 hover:text-rose-400"
                        title="Delete Signal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Assignment History */}
      <GlassCard className="p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[#233048]">
          <History className="w-4 h-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">Assignment &amp; Registration History</h2>
        </div>

        {signalHistory.length === 0 ? (
          <p className="py-6 text-center text-xs font-mono text-slate-400">
            No assignment history available.
          </p>
        ) : (
          <div className="divide-y divide-[#1e293b] mt-2 text-xs font-mono">
            {signalHistory.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="text-sky-400 font-semibold">{item.signalId}</span>
                  <span className="text-slate-400"> — {item.action} ({item.deviceName})</span>
                </div>
                <span className="text-slate-500">{new Date(item.timestamp).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
