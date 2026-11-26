import React, { useState } from 'react';
import { 
  Video, 
  Plus, 
  Smartphone, 
  Laptop, 
  Radio, 
  Power, 
  Settings2, 
  Trash2, 
  Edit3, 
  CheckCircle2, 
  AlertCircle,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GlassCard } from '../../common/GlassCard';
import { Badge } from '../../common/Badge';
import { DemoBadge } from '../../common/DemoBadge';
import { CameraSource } from '../../../types';

export const CameraManagement: React.FC = () => {
  const { cameras, addCamera, editCamera, deleteCamera, toggleCameraOnline } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCamera, setEditingCamera] = useState<CameraSource | null>(null);

  // Form State for Add/Edit
  const [formData, setFormData] = useState<{
    name: string;
    type: 'android_phone' | 'laptop_webcam' | 'ip_cctv';
    deviceModel: string;
    signalId: string;
    trackZoneId: string;
    zoneName: string;
    resolution: string;
    streamFps: number;
  }>({
    name: '',
    type: 'android_phone',
    deviceModel: '',
    signalId: '',
    trackZoneId: '',
    zoneName: '',
    resolution: '1920x1080',
    streamFps: 30
  });

  const handleOpenAdd = () => {
    setFormData({
      name: `Signal Zone ${cameras.length + 1} - Approach`,
      type: 'android_phone',
      deviceModel: 'Android Phone IP Stream (Pixel/Galaxy)',
      signalId: `SIG-${cameras.length + 1}C-N`,
      trackZoneId: `ZONE-C${cameras.length + 1}`,
      zoneName: `Northern Sector km ${(16.2 + cameras.length * 2).toFixed(1)}`,
      resolution: '1920x1080 (1080p)',
      streamFps: 30
    });
    setEditingCamera(null);
    setShowAddModal(true);
  };

  const handleSaveCamera = () => {
    if (editingCamera) {
      editCamera(editingCamera.id, formData);
    } else {
      addCamera({
        ...formData,
        status: 'ONLINE',
        latencyMs: 38,
        lastDetectionTime: 'Just now',
        zoneStatus: 'SAFE',
        detectedObjects: [],
        feedUrlPlaceholder: 'mock-feed',
        isSimulatedDetection: true
      });
    }
    setShowAddModal(false);
    setEditingCamera(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <Video className="w-6 h-6 text-cyan-400" />
              Camera Feed & Vision Node Management
            </h1>
            <DemoBadge label="DEVICE REGISTRY" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
            Configure camera sources (Android phone RTSP streams and Laptop webcam devices) allocated to railway signal zones.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-semibold flex items-center gap-1.5 transition-all shadow-glow-cyan self-start md:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Camera Feed Node
        </button>
      </div>

      {/* Camera Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {cameras.map(camera => (
          <GlassCard key={camera.id} className="p-5 flex flex-col justify-between">
            <div>
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-cyan-500/15">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${
                    camera.type === 'android_phone' ? 'bg-purple-500/20 text-purple-400' : 'bg-cyan-500/20 text-cyan-400'
                  }`}>
                    {camera.type === 'android_phone' ? <Smartphone className="w-5 h-5" /> : <Laptop className="w-5 h-5" />}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-100">{camera.name}</h3>
                    <span className="text-[10px] font-mono text-slate-400">{camera.id}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={camera.status === 'ONLINE' ? 'success' : 'neutral'}>
                    {camera.status}
                  </Badge>
                  <button
                    onClick={() => toggleCameraOnline(camera.id)}
                    className={`p-1.5 rounded-lg border transition-colors ${
                      camera.status === 'ONLINE' ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400' : 'bg-slate-800 text-slate-500'
                    }`}
                    title="Toggle Camera Online/Offline"
                  >
                    <Power className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Specs Grid */}
              <div className="my-4 grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
                  <span className="text-slate-400 text-[10px] block">SIGNAL ALLOCATION</span>
                  <span className="text-cyan-300 font-bold">{camera.signalId}</span>
                </div>
                <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
                  <span className="text-slate-400 text-[10px] block">ZONE SECTION</span>
                  <span className="text-slate-200 font-semibold truncate block">{camera.zoneName}</span>
                </div>
                <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
                  <span className="text-slate-400 text-[10px] block">RESOLUTION & FPS</span>
                  <span className="text-slate-200">{camera.resolution} @ {camera.streamFps}fps</span>
                </div>
                <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
                  <span className="text-slate-400 text-[10px] block">STREAM LATENCY</span>
                  <span className="text-emerald-400 font-bold">{camera.latencyMs} ms (Sim)</span>
                </div>
              </div>

              <div className="text-xs font-mono text-slate-400">
                <span className="text-slate-500">Hardware Profile:</span> {camera.deviceModel}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-mono">
              <span className="text-[10px] text-slate-400">Current Zone: {camera.zoneStatus}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingCamera(camera);
                    setFormData({
                      name: camera.name,
                      type: camera.type,
                      deviceModel: camera.deviceModel,
                      signalId: camera.signalId,
                      trackZoneId: camera.trackZoneId,
                      zoneName: camera.zoneName,
                      resolution: camera.resolution,
                      streamFps: camera.streamFps
                    });
                    setShowAddModal(true);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                {cameras.length > 2 && (
                  <button
                    onClick={() => deleteCamera(camera.id)}
                    className="p-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition-colors"
                    title="Remove Camera"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Modal for Add / Edit Camera */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel-glow rounded-xl p-5 border border-cyan-500/40 shadow-2xl relative">
            <button
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 right-4 p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="font-bold text-base text-slate-100 font-mono mb-4">
              {editingCamera ? 'Edit Vision Node' : 'Register New Camera Feed'}
            </h3>

            <div className="space-y-3 text-xs font-mono">
              <div>
                <label className="text-slate-400 block mb-1">Camera Name:</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-200 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Source Type:</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-200 outline-none"
                >
                  <option value="android_phone">Android Phone (RTSP Wi-Fi)</option>
                  <option value="laptop_webcam">Laptop Webcam (USB/Built-in)</option>
                  <option value="ip_cctv">IP CCTV High-Mount</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Signal ID:</label>
                  <input
                    type="text"
                    value={formData.signalId}
                    onChange={(e) => setFormData({ ...formData, signalId: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Zone Name:</label>
                  <input
                    type="text"
                    value={formData.zoneName}
                    onChange={(e) => setFormData({ ...formData, zoneName: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-200 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Hardware / Device Model:</label>
                <input
                  type="text"
                  value={formData.deviceModel}
                  onChange={(e) => setFormData({ ...formData, deviceModel: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-200 outline-none"
                />
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end gap-2 text-xs font-mono">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCamera}
                className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold shadow-glow-cyan"
              >
                {editingCamera ? 'Update Node' : 'Save Camera'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
