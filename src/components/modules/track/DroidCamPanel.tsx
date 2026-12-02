import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Usb, Video, VideoOff, RefreshCw, Maximize2, Minimize2, AlertCircle } from 'lucide-react';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';

type DroidCamTransport = 'USB_WEBCAM' | 'HTTP_MJPEG';
type DroidCamStatus = 'IDLE' | 'CONNECTING' | 'LIVE' | 'DISCONNECTED' | 'ERROR';

interface DroidCamPanelProps {
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export const DroidCamPanel: React.FC<DroidCamPanelProps> = ({
  isExpanded = false,
  onToggleExpand,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [transport, setTransport] = useState<DroidCamTransport>('USB_WEBCAM');
  const [status, setStatus] = useState<DroidCamStatus>('IDLE');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [activeDeviceLabel, setActiveDeviceLabel] = useState<string>('Not connected');
  const [videoResolution, setVideoResolution] = useState<string | null>(null);

  const [mjpegUrlInput, setMjpegUrlInput] = useState<string>('http://127.0.0.1:4747/video');
  const [activeMjpegUrl, setActiveMjpegUrl] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setVideoResolution(null);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setErrorMsg('Browser mediaDevices API is unavailable. Use HTTPS or localhost.');
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(cams);
      const preferredDroidCam =
        cams.find((d) => /droidcam.*source\s*2/i.test(d.label)) ||
        cams.find((d) => /droidcam\s*video/i.test(d.label)) ||
        cams.find((d) => /droidcam/i.test(d.label));
      if (!selectedDeviceId && preferredDroidCam) {
        setSelectedDeviceId(preferredDroidCam.deviceId);
      } else if (!selectedDeviceId && cams.length > 0) {
        setSelectedDeviceId(cams[0].deviceId);
      }
      return cams;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to enumerate camera devices.');
      return [];
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    refreshDevices();
    return () => {
      stopStream();
    };
  }, [refreshDevices, stopStream]);

  const isSolidGreenFrame = (videoEl: HTMLVideoElement): boolean => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(videoEl, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      let greenCount = 0;
      const total = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (g > 180 && r < 40 && b < 40) {
          greenCount += 1;
        }
      }
      return greenCount === total;
    } catch {
      return false;
    }
  };

  const connectUsbWebcam = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('ERROR');
      setErrorMsg('Camera access requires a secure context (HTTPS or localhost).');
      return;
    }

    stopStream();
    setActiveMjpegUrl(null);
    setStatus('CONNECTING');
    setErrorMsg(null);

    try {
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        setActiveDeviceLabel(videoTrack.label || 'DroidCam USB Camera');
        videoTrack.onended = () => {
          setStatus('DISCONNECTED');
          setErrorMsg('DroidCam USB video track ended. Check USB cable and DroidCam Client.');
          stopStream();
        };
      }

      const videoEl = videoRef.current;
      if (!videoEl) {
        throw new Error('Video element unavailable.');
      }

      videoEl.srcObject = stream;

      await new Promise<void>((resolve, reject) => {
        const timeoutId = window.setTimeout(() => {
          cleanup();
          reject(new Error('Timed out waiting for video dimensions from DroidCam.'));
        }, 5000);

        const onReady = () => {
          if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
            cleanup();
            resolve();
          }
        };

        const onError = () => {
          cleanup();
          reject(new Error('Video playback failed for the selected camera device.'));
        };

        const cleanup = () => {
          window.clearTimeout(timeoutId);
          videoEl.removeEventListener('loadedmetadata', onReady);
          videoEl.removeEventListener('playing', onReady);
          videoEl.removeEventListener('error', onError);
        };

        videoEl.addEventListener('loadedmetadata', onReady);
        videoEl.addEventListener('playing', onReady);
        videoEl.addEventListener('error', onError);

        videoEl.play().catch((playErr) => {
          cleanup();
          reject(playErr instanceof Error ? playErr : new Error('Browser blocked video playback.'));
        });
      });

      setVideoResolution(`${videoEl.videoWidth}x${videoEl.videoHeight}`);

      // Give the DirectShow virtual driver a moment to deliver the first real frame
      await new Promise((r) => window.setTimeout(r, 250));
      if (isSolidGreenFrame(videoEl)) {
        stopStream();
        setStatus('ERROR');
        setErrorMsg(
          'Selected DroidCam virtual camera is outputting a solid green frame. Start the USB feed in DroidCam Windows Client or switch between DroidCam Source 2 and DroidCam Source 3.'
        );
        return;
      }

      await refreshDevices();
      setStatus('LIVE');
    } catch (err) {
      stopStream();
      setStatus('ERROR');
      const message = err instanceof Error ? err.message : 'Failed to open DroidCam USB camera.';
      if (/NotAllowedError|Permission/i.test(message)) {
        setErrorMsg('Camera permission denied. Allow camera access in your browser site settings.');
      } else if (/NotFoundError|Overconstrained/i.test(message)) {
        setErrorMsg('Selected DroidCam device was not found. Ensure DroidCam Client is running on Windows via USB.');
      } else if (/NotReadableError|TrackStartError/i.test(message)) {
        setErrorMsg('Camera is busy or locked by another application. Close other video apps and retry.');
      } else {
        setErrorMsg(message);
      }
    }
  };

  const connectMjpegStream = () => {
    stopStream();
    const trimmed = mjpegUrlInput.trim();
    if (!trimmed) {
      setStatus('ERROR');
      setErrorMsg('Enter a valid DroidCam stream URL (e.g. http://127.0.0.1:4747/video).');
      return;
    }
    if (window.location.protocol === 'https:' && trimmed.startsWith('http://')) {
      setStatus('ERROR');
      setErrorMsg(
        'Browsers block http:// MJPEG streams inside an https:// page. Use DroidCam USB Virtual Webcam mode above, or run the website locally on http://localhost.'
      );
      return;
    }
    setStatus('CONNECTING');
    setErrorMsg(null);
    setActiveDeviceLabel(trimmed);
    setActiveMjpegUrl(trimmed);
  };

  const handleDisconnect = () => {
    stopStream();
    setActiveMjpegUrl(null);
    setStatus('DISCONNECTED');
    setActiveDeviceLabel('Not connected');
    setErrorMsg(null);
  };

  const badgeVariant =
    status === 'LIVE' ? 'success' : status === 'ERROR' ? 'danger' : 'neutral';

  return (
    <GlassCard className={`flex flex-col overflow-hidden ${isExpanded ? 'col-span-full' : ''}`}>
      {/* Header */}
      <div className="p-4 border-b border-[#233048] flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[#151e30] border border-[#233048] text-emerald-400">
            <Usb className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                DroidCam External Feed (Primary)
              </h2>
              <Badge variant={badgeVariant} size="sm">
                {status}
              </Badge>
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
              Transport: {transport === 'USB_WEBCAM' ? 'USB Virtual Webcam' : 'HTTP MJPEG'} •{' '}
              Source: {activeDeviceLabel}
              {videoResolution ? ` • ${videoResolution}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#0b111e] border border-[#233048] p-0.5 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setTransport('USB_WEBCAM')}
              className={`px-2.5 py-1 rounded ${
                transport === 'USB_WEBCAM'
                  ? 'bg-[#1a253a] text-emerald-400 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              USB Webcam
            </button>
            <button
              type="button"
              onClick={() => setTransport('HTTP_MJPEG')}
              className={`px-2.5 py-1 rounded ${
                transport === 'HTTP_MJPEG'
                  ? 'bg-[#1a253a] text-emerald-400 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              USB/LAN MJPEG
            </button>
          </div>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="p-1.5 rounded-lg bg-[#151e30] border border-[#233048] text-slate-300 hover:text-sky-400"
              title={isExpanded ? 'Exit expanded view' : 'Expand DroidCam view'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="px-4 py-2.5 bg-[#0f1624] border-b border-[#233048] flex flex-wrap items-center gap-2 text-xs font-mono">
        {transport === 'USB_WEBCAM' ? (
          <>
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="flex-1 min-w-[200px] bg-[#111827] border border-[#233048] rounded-md px-2.5 py-1.5 text-slate-200"
            >
              {videoDevices.length === 0 ? (
                <option value="">No video input detected — click Connect to grant permission</option>
              ) : (
                videoDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId}>
                    {dev.label || `Camera ${idx + 1}`}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={refreshDevices}
              className="p-1.5 rounded-md bg-[#151e30] border border-[#233048] text-slate-300 hover:text-sky-400"
              title="Refresh camera devices"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={connectUsbWebcam}
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              Connect DroidCam USB
            </button>
          </>
        ) : (
          <>
            <input
              type="text"
              value={mjpegUrlInput}
              onChange={(e) => setMjpegUrlInput(e.target.value)}
              placeholder="http://127.0.0.1:4747/video"
              className="flex-1 min-w-[220px] bg-[#111827] border border-[#233048] rounded-md px-2.5 py-1.5 text-slate-200"
            />
            <button
              type="button"
              onClick={connectMjpegStream}
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              Connect Stream
            </button>
          </>
        )}

        {(status === 'LIVE' || status === 'CONNECTING') && (
          <button
            type="button"
            onClick={handleDisconnect}
            className="px-3 py-1.5 rounded-md bg-rose-700 hover:bg-rose-600 text-white font-semibold"
          >
            Disconnect
          </button>
        )}
      </div>

      {/* Video Viewport */}
      <div
        className={`relative bg-[#070b14] flex items-center justify-center ${
          isExpanded ? 'h-[440px]' : 'h-80'
        }`}
      >
        {transport === 'USB_WEBCAM' ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-contain ${
              status === 'LIVE' ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none'
            }`}
          />
        ) : (
          activeMjpegUrl && (
            <img
              src={activeMjpegUrl}
              alt="DroidCam Live Feed"
              onLoad={() => setStatus('LIVE')}
              onError={() => {
                setStatus('ERROR');
                setErrorMsg(
                  'Failed to load DroidCam MJPEG stream. Verify adb forward tcp:4747 tcp:4747 and DroidCam app.'
                );
              }}
              className={`w-full h-full object-contain ${status === 'LIVE' ? 'block' : 'hidden'}`}
            />
          )
        )}

        {status !== 'LIVE' && (
          <div className="flex flex-col items-center justify-center text-center p-6 max-w-md">
            {status === 'ERROR' ? (
              <AlertCircle className="w-10 h-10 text-rose-400 mb-3" />
            ) : status === 'CONNECTING' ? (
              <Video className="w-10 h-10 text-sky-400 mb-3 animate-pulse" />
            ) : (
              <VideoOff className="w-10 h-10 text-slate-600 mb-3" />
            )}
            <span className="text-sm font-medium text-slate-200">
              {status === 'CONNECTING'
                ? 'Connecting to DroidCam...'
                : status === 'ERROR'
                ? 'DroidCam Connection Error'
                : 'DroidCam Disconnected'}
            </span>
            <p className="text-xs text-slate-400 mt-1.5">
              {errorMsg ||
                'Connect your phone via USB, start DroidCam Client on Windows, and click "Connect DroidCam USB".'}
            </p>
          </div>
        )}
      </div>
    </GlassCard>
  );
};
