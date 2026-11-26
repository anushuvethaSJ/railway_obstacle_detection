import React, { useState } from 'react';
import { 
  AlertOctagon, 
  ShieldAlert, 
  CheckCircle2, 
  Clock, 
  Filter, 
  PlusCircle, 
  Trash2, 
  Check, 
  Info,
  SlidersHorizontal,
  Volume2
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';
import { Severity } from '../../../types';

export const AlertCenter: React.FC = () => {
  const { 
    alerts, 
    acknowledgeAlert, 
    resolveAlert, 
    clearResolvedAlerts, 
    createManualAlert,
    playAlertSound
  } = useApp();

  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterModule, setFilterModule] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED'>('all');
  const [showSimulateModal, setShowSimulateModal] = useState<boolean>(false);

  // Filtered Alerts
  const filteredAlerts = alerts.filter(alert => {
    if (filterSeverity !== 'all' && alert.severity !== filterSeverity) return false;
    if (filterModule !== 'all' && alert.sourceModule !== filterModule) return false;
    if (filterStatus !== 'all' && alert.status !== filterStatus) return false;
    return true;
  });

  const activeCount = alerts.filter(a => a.status === 'ACTIVE').length;
  const acknowledgedCount = alerts.filter(a => a.status === 'ACKNOWLEDGED').length;
  const resolvedCount = alerts.filter(a => a.status === 'RESOLVED').length;

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <AlertOctagon className="w-6 h-6 text-rose-400" />
              Safety Alert & Incident Dispatch Center
            </h1>
            <DemoBadge label="REAL-TIME DISPATCH" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
            Central repository of threat warnings and interlocks dispatched across all 3 monitoring modules.
            Provides immediate operator acknowledgement and clearance workflows.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              createManualAlert({
                sourceModule: 'TRACK_CAMERA',
                sourceName: 'Zone 4A Simulation Trigger',
                title: 'Simulated Intruder In Danger Area',
                description: 'Demonstration manual alarm: Person spotted near main line switch 4.',
                severity: 'critical',
                recommendedAction: 'Verify via CCTV and hold incoming train at outer home signal.'
              });
            }}
            className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 text-xs font-mono font-medium flex items-center gap-1.5 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" /> + Test Critical Alert
          </button>

          {resolvedCount > 0 && (
            <button
              onClick={clearResolvedAlerts}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-mono flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Resolved ({resolvedCount})
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI Pills */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <GlassCard className="p-4 border-rose-500/30 flex items-center justify-between">
          <div>
            <span className="text-xs font-mono text-slate-400 block">ACTIVE THREATS</span>
            <span className="text-2xl font-bold font-mono text-rose-400">{activeCount} Incidents</span>
          </div>
          <ShieldAlert className="w-8 h-8 text-rose-500/50" />
        </GlassCard>

        <GlassCard className="p-4 border-amber-500/30 flex items-center justify-between">
          <div>
            <span className="text-xs font-mono text-slate-400 block">ACKNOWLEDGED / IN ACTION</span>
            <span className="text-2xl font-bold font-mono text-amber-400">{acknowledgedCount} Pending</span>
          </div>
          <Clock className="w-8 h-8 text-amber-500/50" />
        </GlassCard>

        <GlassCard className="p-4 border-emerald-500/30 flex items-center justify-between">
          <div>
            <span className="text-xs font-mono text-slate-400 block">RESOLVED & CLEARED</span>
            <span className="text-2xl font-bold font-mono text-emerald-400">{resolvedCount} Records</span>
          </div>
          <CheckCircle2 className="w-8 h-8 text-emerald-500/50" />
        </GlassCard>
      </div>

      {/* Multi-Dimensional Filter Bar */}
      <GlassCard className="p-4">
        <div className="flex items-center justify-between flex-wrap gap-4 text-xs font-mono">
          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Status:</span>
            <div className="inline-flex rounded-lg bg-slate-900/80 p-0.5 border border-slate-800">
              <button
                onClick={() => setFilterStatus('all')}
                className={`px-2.5 py-1 rounded ${filterStatus === 'all' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400'}`}
              >
                All ({alerts.length})
              </button>
              <button
                onClick={() => setFilterStatus('ACTIVE')}
                className={`px-2.5 py-1 rounded ${filterStatus === 'ACTIVE' ? 'bg-rose-500/20 text-rose-300 font-bold' : 'text-slate-400'}`}
              >
                Active ({activeCount})
              </button>
              <button
                onClick={() => setFilterStatus('ACKNOWLEDGED')}
                className={`px-2.5 py-1 rounded ${filterStatus === 'ACKNOWLEDGED' ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-400'}`}
              >
                Acknowledged ({acknowledgedCount})
              </button>
              <button
                onClick={() => setFilterStatus('RESOLVED')}
                className={`px-2.5 py-1 rounded ${filterStatus === 'RESOLVED' ? 'bg-emerald-500/20 text-emerald-300 font-bold' : 'text-slate-400'}`}
              >
                Resolved ({resolvedCount})
              </button>
            </div>
          </div>

          {/* Module Filter */}
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Module:</span>
            <select
              value={filterModule}
              onChange={(e) => setFilterModule(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1 outline-none"
            >
              <option value="all">All Modules</option>
              <option value="TRACK_CAMERA">Track Camera (Vision)</option>
              <option value="LEVEL_CROSSING">Level Crossing (Gate/PIR/Ultrasonic)</option>
              <option value="TRAIN_COLLISION">Train Collision Telemetry</option>
            </select>
          </div>

          {/* Severity Filter */}
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Severity:</span>
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1 outline-none"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>
      </GlassCard>

      {/* Alerts Stream List */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <GlassCard className="p-8 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2 opacity-80" />
            <h4 className="font-semibold text-slate-200">No Alerts Match Selected Filters</h4>
            <p className="text-xs text-slate-400 mt-1">
              All safety monitoring zones are currently within nominal tolerances.
            </p>
          </GlassCard>
        ) : (
          filteredAlerts.map(alert => {
            const isCritical = alert.severity === 'critical';
            const isActive = alert.status === 'ACTIVE';
            const isAck = alert.status === 'ACKNOWLEDGED';
            const isResolved = alert.status === 'RESOLVED';

            return (
              <GlassCard
                key={alert.id}
                className={`p-4 transition-all duration-200 ${
                  isActive && isCritical
                    ? 'border-rose-500/60 shadow-glow-red bg-rose-950/20'
                    : isActive
                    ? 'border-amber-500/40 bg-amber-950/15'
                    : isAck
                    ? 'border-cyan-500/30'
                    : 'border-slate-800/80 opacity-70'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  {/* Left: Severity indicator and alert details */}
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase ${
                        alert.severity === 'critical' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse' :
                        alert.severity === 'high' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                        'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      }`}>
                        {alert.severity}
                      </span>

                      <span className="text-xs font-mono text-cyan-400 font-semibold">
                        [{alert.id}]
                      </span>

                      <span className="text-xs font-mono text-slate-400">
                        Module: {alert.sourceModule} ({alert.sourceName})
                      </span>

                      <span className="text-[10px] font-mono text-slate-500">
                        • {alert.timestamp}
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-slate-100">{alert.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{alert.description}</p>

                    <div className="pt-2 text-xs font-mono text-slate-400 flex items-start gap-1.5">
                      <span className="text-cyan-300 font-semibold shrink-0">RECOMMENDED ACTION:</span>
                      <span className="text-slate-300">{alert.recommendedAction}</span>
                    </div>

                    {/* Acknowledgement / Resolution Metadata */}
                    {(alert.acknowledgedBy || alert.resolvedAt) && (
                      <div className="pt-1.5 text-[11px] font-mono text-slate-400 flex items-center gap-3">
                        {alert.acknowledgedBy && (
                          <span>Acknowledged by {alert.acknowledgedBy} at {alert.acknowledgedAt}</span>
                        )}
                        {alert.resolvedAt && (
                          <span className="text-emerald-400">Resolved at {alert.resolvedAt}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right: Action Buttons */}
                  <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                    {isActive && (
                      <button
                        onClick={() => acknowledgeAlert(alert.id)}
                        className="px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 text-xs font-mono font-medium transition-colors"
                      >
                        Acknowledge
                      </button>
                    )}

                    {!isResolved && (
                      <button
                        onClick={() => resolveAlert(alert.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-mono font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" /> Resolve & Clear
                      </button>
                    )}

                    {isResolved && (
                      <span className="text-xs font-mono text-emerald-400 flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5" /> INCIDENT CLOSED
                      </span>
                    )}
                  </div>
                </div>
              </GlassCard>
            );
          })
        )}
      </div>
    </div>
  );
};
