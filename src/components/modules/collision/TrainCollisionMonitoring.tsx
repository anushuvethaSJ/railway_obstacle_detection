import React from 'react';
import { GitFork, AlertTriangle, Info } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';

export const TrainCollisionMonitoring: React.FC = () => {
  const { collisionAnalysis } = useApp();

  const riskVariant =
    collisionAnalysis.riskAssessment === 'HIGH PROTOTYPE RISK'
      ? 'danger'
      : collisionAnalysis.riskAssessment === 'POTENTIAL CONFLICT'
      ? 'warning'
      : collisionAnalysis.riskAssessment === 'NORMAL'
      ? 'success'
      : 'neutral';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <GitFork className="w-5 h-5 text-sky-400" />
            Experimental Train Collision Monitoring
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Evaluates track identity, geometry, route conflict, calibrated speed, common conflict point, and data freshness.
          </p>
        </div>

        <Badge variant={riskVariant}>{collisionAnalysis.riskAssessment}</Badge>
      </div>

      {/* Risk Assessment Summary */}
      <GlassCard
        variant={
          collisionAnalysis.riskAssessment === 'HIGH PROTOTYPE RISK'
            ? 'danger'
            : collisionAnalysis.riskAssessment === 'POTENTIAL CONFLICT'
            ? 'warning'
            : 'default'
        }
        className="p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          {collisionAnalysis.riskAssessment === 'INSUFFICIENT DATA' ? (
            <Info className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-100">
              Risk Assessment: {collisionAnalysis.riskAssessment}
            </h2>
            <p className="text-xs text-slate-300">{collisionAnalysis.potentialConflictInfo}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
          <div className="p-3 rounded-lg bg-[#0b111e] border border-[#233048]">
            <span className="text-slate-400 block text-[11px]">Common Conflict Point</span>
            <span className="text-slate-200 font-medium">
              {collisionAnalysis.commonConflictPoint || 'UNKNOWN'}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[#0b111e] border border-[#233048]">
            <span className="text-slate-400 block text-[11px]">Estimated Time to Conflict</span>
            <span className="text-slate-200 font-medium">
              {collisionAnalysis.estimatedTimeToConflictSec !== null
                ? `${collisionAnalysis.estimatedTimeToConflictSec}s`
                : 'INSUFFICIENT DATA'}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[#0b111e] border border-[#233048]">
            <span className="text-slate-400 block text-[11px]">Data Freshness</span>
            <span className="text-slate-200 font-medium">{collisionAnalysis.dataFreshness}</span>
          </div>
        </div>

        {collisionAnalysis.missingRequirements.length > 0 && (
          <div className="pt-3 border-t border-[#233048] text-xs font-mono">
            <span className="text-slate-400 block mb-1.5">Missing / Uncalibrated Requirements:</span>
            <ul className="list-disc list-inside text-slate-400 space-y-0.5">
              {collisionAnalysis.missingRequirements.map((req) => (
                <li key={req}>{req}</li>
              ))}
            </ul>
          </div>
        )}
      </GlassCard>

      {/* Active Train Tracking Table */}
      <GlassCard className="overflow-hidden">
        <div className="p-4 border-b border-[#233048] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Tracked Trains</h2>
          <span className="text-xs font-mono text-slate-400">
            Opposite directions alone do not imply collision.
          </span>
        </div>

        {collisionAnalysis.activeTrains.length === 0 ? (
          <div className="py-10 text-center text-xs font-mono text-slate-400">
            No calibrated train detections available.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#0b111e] border-b border-[#233048] text-slate-400">
                <tr>
                  <th className="py-3 px-4">Train Tracking ID</th>
                  <th className="py-3 px-4">Camera / Signal</th>
                  <th className="py-3 px-4">Assigned Track</th>
                  <th className="py-3 px-4">Est. Direction</th>
                  <th className="py-3 px-4">Est. Speed</th>
                  <th className="py-3 px-4">Confidence</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]">
                {collisionAnalysis.activeTrains.map((t) => (
                  <tr key={t.trainTrackingId}>
                    <td className="py-3 px-4 text-sky-400 font-semibold">{t.trainTrackingId}</td>
                    <td className="py-3 px-4 text-slate-200">
                      {t.cameraSource} ({t.signalId})
                    </td>
                    <td className="py-3 px-4 text-slate-200">{t.assignedTrack}</td>
                    <td className="py-3 px-4 text-slate-300">{t.estimatedDirection}</td>
                    <td className="py-3 px-4 text-slate-200">
                      {t.isCalibrated && t.estimatedSpeedKmh !== null
                        ? `${t.estimatedSpeedKmh} km/h`
                        : 'UNCALIBRATED'}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {Math.round(t.detectionConfidence * 100)}%
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {new Date(t.detectedAt).toLocaleTimeString()}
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
