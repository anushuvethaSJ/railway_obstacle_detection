import React, { useState } from 'react';
import { Camera } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { CameraFeedPanel } from './CameraFeedPanel';

export const LiveTrackMonitoring: React.FC = () => {
  const { cameraSessions } = useApp();
  const [viewMode, setViewMode] = useState<'BOTH' | 'CAMERA_A' | 'CAMERA_B'>('BOTH');

  const visibleSessions = cameraSessions.filter((s) =>
    viewMode === 'BOTH' ? true : s.slot === viewMode
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <Camera className="w-5 h-5 text-sky-400" />
            Track Monitoring (Dual Mobile Cameras)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Independent WebRTC feeds from Phone A and Phone B with YOLO + ROI stationary obstacle detection.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-[#111827] border border-[#233048] p-0.5 text-xs font-mono">
          {(['BOTH', 'CAMERA_A', 'CAMERA_B'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                viewMode === mode
                  ? 'bg-[#1a253a] text-sky-400 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode === 'BOTH' ? 'View Both' : mode === 'CAMERA_A' ? 'Camera A Only' : 'Camera B Only'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {visibleSessions.map((session) => (
          <CameraFeedPanel
            key={session.slot}
            session={session}
            isExpanded={viewMode !== 'BOTH'}
            onToggleExpand={() =>
              setViewMode(viewMode === session.slot ? 'BOTH' : session.slot)
            }
          />
        ))}
      </div>
    </div>
  );
};
