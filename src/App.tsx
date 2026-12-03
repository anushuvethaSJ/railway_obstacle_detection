import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { DroidCamProvider } from './context/DroidCamContext';
import { TopNavigation } from './components/layout/TopNavigation';
import { GlobalCameraBar } from './components/layout/GlobalCameraBar';
import { Sidebar } from './components/layout/Sidebar';
import { OverviewDashboard } from './components/modules/overview/OverviewDashboard';
import { SignalManagement } from './components/modules/signals/SignalManagement';
import { LiveTrackMonitoring } from './components/modules/track/LiveTrackMonitoring';
import { TrainCollisionMonitoring } from './components/modules/collision/TrainCollisionMonitoring';
import { GateMonitoring } from './components/modules/gate/GateMonitoring';
import { AlertsAndHistory } from './components/modules/alerts/AlertsAndHistory';
import { DeviceManagement } from './components/modules/devices/DeviceManagement';
import { SystemSettings } from './components/modules/settings/SystemSettings';
import { AboutProject } from './components/modules/about/AboutProject';

const AppLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#0b111e] flex flex-col font-sans">
      <TopNavigation />
      <GlobalCameraBar />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-7xl mx-auto w-full">
          <Routes>
            <Route path="/" element={<OverviewDashboard />} />
            <Route path="/signals" element={<SignalManagement />} />
            <Route path="/track" element={<LiveTrackMonitoring />} />
            <Route path="/collision" element={<TrainCollisionMonitoring />} />
            <Route path="/gate" element={<GateMonitoring />} />
            <Route path="/alerts" element={<AlertsAndHistory />} />
            <Route path="/devices" element={<DeviceManagement />} />
            <Route path="/settings" element={<SystemSettings />} />
            <Route path="/about" element={<AboutProject />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>

          <footer className="mt-10 pt-4 border-t border-[#233048] text-xs font-mono text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>RAILWAY MONITOR — EXPERIMENTAL PROTOTYPE</span>
            <span>NOT FOR SAFETY-CRITICAL RAILWAY CONTROL</span>
          </footer>
        </main>
      </div>
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <DroidCamProvider>
        <BrowserRouter>
          <AppLayout />
        </BrowserRouter>
      </DroidCamProvider>
    </AppProvider>
  );
}

export default App;
