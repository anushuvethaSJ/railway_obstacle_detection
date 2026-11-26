import React, { useState } from 'react';
import { 
  History, 
  Search, 
  Filter, 
  Download, 
  Eye, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Clock,
  MapPin,
  Calendar,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';
import { DetectionEvent } from '../../../types';

export const DetectionHistory: React.FC = () => {
  const { history } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedEvent, setSelectedEvent] = useState<DetectionEvent | null>(null);

  const filteredHistory = history.filter(event => {
    if (categoryFilter !== 'all' && event.category !== categoryFilter) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchLoc = event.location.toLowerCase().includes(term);
      const matchCam = event.cameraOrSensorId.toLowerCase().includes(term);
      const matchNotes = event.notes.toLowerCase().includes(term);
      const matchId = event.id.toLowerCase().includes(term);
      return matchLoc || matchCam || matchNotes || matchId;
    }
    return true;
  });

  const exportAsJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(history, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `railguard-detection-audit-${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-6">
      {/* Title & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <History className="w-6 h-6 text-cyan-400" />
              Historical Detection Logs & Sensor Audit Trail
            </h1>
            <DemoBadge label="AUDIT DATABASE" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
            Immutable log of track detections, PIR motion events, ultrasonic echoes, and warning interlocks.
          </p>
        </div>

        <button
          onClick={exportAsJSON}
          className="px-3.5 py-2 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-xs font-mono font-medium flex items-center gap-2 transition-colors self-start md:self-auto"
        >
          <Download className="w-3.5 h-3.5" /> Export Audit Log (.JSON)
        </button>
      </div>

      {/* Filter and Search Bar */}
      <GlassCard className="p-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by event ID, signal, zone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900/90 border border-slate-700/60 rounded-lg pl-9 pr-3 py-2 text-slate-200 placeholder:text-slate-500 outline-none focus:border-cyan-500/50"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-slate-400">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-2 outline-none w-full sm:w-auto"
            >
              <option value="all">All Categories</option>
              <option value="human">Human / Track Personnel</option>
              <option value="animal">Animal / Stray Cattle</option>
              <option value="stationary_obstacle">Stationary Obstacle</option>
              <option value="track_debris">Track Debris</option>
              <option value="PROXIMITY_ALERT">Proximity Alert (Radar)</option>
              <option value="MOTION_TRIGGER">PIR Motion Trigger</option>
            </select>
          </div>
        </div>
      </GlassCard>

      {/* Event Logs Table */}
      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900/80 border-b border-cyan-500/20 text-slate-400">
              <tr>
                <th className="py-3 px-4">Event ID</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Source Sensor/Cam</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Confidence</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredHistory.map((item) => (
                <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-4 font-bold text-cyan-300">{item.id}</td>
                  <td className="py-3 px-4 text-slate-400 whitespace-nowrap">{item.timestamp}</td>
                  <td className="py-3 px-4 text-slate-200 font-semibold">{item.cameraOrSensorId}</td>
                  <td className="py-3 px-4 text-slate-300">{item.location}</td>
                  <td className="py-3 px-4 uppercase text-slate-300">
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px]">
                      {item.category.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-cyan-400 font-bold">
                    {Math.round(item.confidence * 100)}% (Sim)
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      item.status.includes('DETECTED')
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedEvent(item)}
                      className="p-1 rounded bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 transition-colors"
                      title="Inspect event details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Event Details Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-lg glass-panel-glow rounded-xl p-5 border border-cyan-500/40 shadow-2xl relative">
            <button
              onClick={() => setSelectedEvent(null)}
              className="absolute top-4 right-4 p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 mb-3">
              <span className="text-cyan-400 font-mono font-bold text-sm">
                AUDIT RECORD: {selectedEvent.id}
              </span>
              <DemoBadge label="LOG ENTRY" />
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-400">Timestamp:</span>
                  <span className="text-slate-200">{selectedEvent.timestamp}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Source:</span>
                  <span className="text-cyan-300">{selectedEvent.cameraOrSensorId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Location:</span>
                  <span className="text-slate-200">{selectedEvent.location}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Clearance / Dist:</span>
                  <span className="text-amber-300 font-semibold">{selectedEvent.distanceOrClearance || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Category:</span>
                  <span className="text-slate-200 uppercase">{selectedEvent.category}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Model Confidence:</span>
                  <span className="text-cyan-400 font-bold">{Math.round(selectedEvent.confidence * 100)}% (Simulated AI)</span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 block mb-1">Station Controller Audit Notes:</span>
                <p className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-slate-300 leading-relaxed">
                  {selectedEvent.notes}
                </p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
