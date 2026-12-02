import React, { useState } from 'react';
import { Camera } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { CameraFeedPanel } from './CameraFeedPanel';
import { DroidCamPanel } from './DroidCamPanel';

type CameraSource = 'DROIDCAM' | 'WEBRTC';

export const LiveTrackMonitoring: React.FC = () => {
  const { cameraSessions } = useApp();
  const [cameraSource, setCameraSource] = useState<CameraSource>('DROIDCAM');
  const [viewMode, setViewMode] = useState<'BOTH' | 'CAMERA_A' | 'CAMERA_B'>('BOTH');
  const [droidCamExpanded, setDroidCamExpanded] = useState<boolean>(true);

  const visibleSessions = cameraSessions.filter((s) =>
    viewMode === 'BOTH' ? true : s.slot === viewMode
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <Camera className="w-5 h-5 text-sky-400" />
            Track Monitoring
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {cameraSource === 'DROIDCAM'
              ? 'Primary DroidCam USB / laptop external camera feed (independent from ESP32 telemetry).'
              : 'Existing WebRTC feeds from Phone A and Phone B with YOLO + ROI stationary obstacle detection.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Camera Source Selector (DroidCam First Priority) */}
          <div className="inline-flex rounded-lg bg-[#111827] border border-[#233048] p-0.5 text-xs font-mono">
            <button
              type="button"
              onClick={() => setCameraSource('DROIDCAM')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                cameraSource === 'DROIDCAM'
                  ? 'bg-[#1a253a] text-emerald-400 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              DroidCam (Primary)
            </button>
            <button
              type="button"
              onClick={() => setCameraSource('WEBRTC')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                cameraSource === 'WEBRTC'
                  ? 'bg-[#1a253a] text-sky-400 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Existing WebRTC
            </button>
          </div>

          {cameraSource === 'WEBRTC' && (
            <div className="inline-flex rounded-lg bg-[#111827] border border-[#233048] p-0.5 text-xs font-mono">
              {(['BOTH', 'CAMERA_A', 'CAMERA_B'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-3 py-1.5 rounded-md transition-colors ${
                    viewMode === mode
                      ? 'bg-[#1a253a] text-sky-400 font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode === 'BOTH'
                    ? 'View Both'
                    : mode === 'CAMERA_A'
                    ? 'Camera A Only'
                    : 'Camera B Only'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {cameraSource === 'DROIDCAM' ? (
        <div className="grid grid-cols-1 gap-5">
          <DroidCamPanel
            isExpanded={droidCamExpanded}
            onToggleExpand={() => setDroidCamExpanded((prev) => !prev)}
          />
        </div>
      ) : (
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
      )}
    </div>
  );
};
