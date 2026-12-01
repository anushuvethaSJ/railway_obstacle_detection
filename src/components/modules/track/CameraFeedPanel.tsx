import React, { useEffect, useRef, useState } from 'react';
import { VideoOff, Smartphone, Maximize2, Minimize2, Clock, Activity } from 'lucide-react';
import { CameraFeedSession } from '../../../types';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { WebRtcViewerClient } from '../../../services/webrtc';

interface CameraFeedPanelProps {
  session: CameraFeedSession;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export const CameraFeedPanel: React.FC<CameraFeedPanelProps> = ({
  session,
  isExpanded = false,
  onToggleExpand,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [viewerState, setViewerState] = useState<'IDLE' | 'CONNECTING' | 'LIVE' | 'DISCONNECTED' | 'ERROR'>('IDLE');
  const [viewerError, setViewerError] = useState<string | null>(null);

  const isBackendStreaming = session.streamStatus === 'STREAMING' && Boolean(session.sessionId);

  useEffect(() => {
    if (!isBackendStreaming || !session.sessionId) {
      setViewerState('IDLE');
      if (videoRef.current) videoRef.current.srcObject = null;
      return;
    }

    const client = new WebRtcViewerClient(
      session.sessionId,
      (stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      },
      (status, detail) => {
        setViewerState(status);
        setViewerError(detail || null);
      }
    );

    client.start();
    return () => {
      client.stop();
    };
  }, [isBackendStreaming, session.sessionId]);

  return (
    <GlassCard className={`flex flex-col overflow-hidden ${isExpanded ? 'col-span-full' : ''}`}>
      {/* Header */}
      <div className="p-4 border-b border-[#233048] flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[#151e30] border border-[#233048] text-sky-400">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-100">{session.slot}</h2>
              <Badge variant={viewerState === 'LIVE' ? 'success' : 'neutral'} size="sm">
                {viewerState === 'LIVE' ? 'LIVE' : session.streamStatus}
              </Badge>
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
              Signal: {session.signalId || 'UNASSIGNED'} • Phone: {session.phoneName || 'None'} • Dir:{' '}
              {session.monitoringDirection || 'N/A'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={session.aiProcessingStatus === 'ACTIVE' ? 'info' : 'neutral'} size="sm">
            AI: {session.aiProcessingStatus}
          </Badge>
          {onToggleExpand && (
            <button
              onClick={onToggleExpand}
              className="p-1.5 rounded-lg bg-[#151e30] border border-[#233048] text-slate-300 hover:text-sky-400"
              title={isExpanded ? 'Exit single camera view' : 'Open camera independently'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Video Viewport — Real WebRTC stream or honest Disconnected state */}
      <div
        className={`relative bg-[#070b14] flex items-center justify-center ${
          isExpanded ? 'h-[440px]' : 'h-72'
        }`}
      >
        {isBackendStreaming ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain"
            />
            {viewerState !== 'LIVE' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-xs font-mono text-slate-300">
                <span>WebRTC Viewer: {viewerState}</span>
                {viewerError && <span className="text-rose-400 mt-1">{viewerError}</span>}
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-center p-6">
            <VideoOff className="w-10 h-10 text-slate-600 mb-3" />
            <span className="text-sm font-medium text-slate-300">
              {session.connectionStatus === 'UNASSIGNED'
                ? 'No Phone Assigned to Slot'
                : `Stream ${session.streamStatus}`}
            </span>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              Waiting for Android device registration, signal assignment, and WebRTC video transmission.
            </p>
          </div>
        )}
      </div>

      {/* Detection & Heartbeat Metadata */}
      <div className="p-3.5 bg-[#0f1624] border-t border-[#233048] space-y-2 text-xs font-mono">
        <div className="flex items-center justify-between text-slate-400 flex-wrap gap-2">
          <span className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-slate-500" />
            Last Frame:{' '}
            {session.lastReceivedFrameAt
              ? new Date(session.lastReceivedFrameAt).toLocaleTimeString()
              : 'NONE'}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            Heartbeat:{' '}
            {session.lastHeartbeatAt
              ? new Date(session.lastHeartbeatAt).toLocaleTimeString()
              : 'OFFLINE'}
          </span>
        </div>

        <div className="pt-2 border-t border-[#1e293b]">
          <span className="text-slate-400 block mb-1">
            Detected Objects ({session.detectedObjects.length}):
          </span>
          {session.detectedObjects.length === 0 ? (
            <span className="text-slate-500 text-[11px]">
              {viewerState === 'LIVE' ? 'No objects detected inside track ROI.' : 'Awaiting live AI inference.'}
            </span>
          ) : (
            <div className="space-y-1">
              {session.detectedObjects.map((obj) => (
                <div
                  key={obj.trackingId}
                  className="flex items-center justify-between px-2 py-1 rounded bg-[#111827] border border-[#233048]"
                >
                  <span className="text-slate-200">
                    #{obj.trackingId} • {obj.className} ({obj.classification})
                  </span>
                  <span className="text-sky-400">{Math.round(obj.confidence * 100)}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </GlassCard>
  );
};
