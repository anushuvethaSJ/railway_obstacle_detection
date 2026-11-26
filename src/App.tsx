import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { TopNavigation } from './components/layout/TopNavigation';
import { Sidebar } from './components/layout/Sidebar';
import { OverviewDashboard } from './components/modules/overview/OverviewDashboard';
import { LiveTrackMonitoring } from './components/modules/track/LiveTrackMonitoring';
import { GateMonitoring } from './components/modules/gate/GateMonitoring';
import { TrainCollisionMonitoring } from './components/modules/collision/TrainCollisionMonitoring';
import { AlertCenter } from './components/modules/alerts/AlertCenter';
import { DetectionHistory } from './components/modules/history/DetectionHistory';
import { CameraManagement } from './components/modules/cameras/CameraManagement';
import { SystemSettings } from './components/modules/settings/SystemSettings';
import { AboutProject } from './components/modules/about/AboutProject';

const MainContent: React.FC = () => {
  const { activePage } = useApp();

  const renderCurrentPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewDashboard />;
      case 'track':
        return <LiveTrackMonitoring />;
      case 'gate':
        return <GateMonitoring />;
      case 'collision':
        return <TrainCollisionMonitoring />;
      case 'alerts':
        return <AlertCenter />;
      case 'history':
        return <DetectionHistory />;
      case 'cameras':
        return <CameraManagement />;
      case 'settings':
        return <SystemSettings />;
      case 'about':
        return <AboutProject />;
      default:
        return <OverviewDashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-[#050a15] flex flex-col font-sans selection:bg-cyan-500 selection:text-black">
      {/* Top Header Bar */}
      <TopNavigation />

      {/* Main Layout Area: Persistent Sidebar + Scrollable Content */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {renderCurrentPage()}

          {/* Footer */}
          <footer className="mt-12 pt-6 border-t border-slate-800/80 text-center text-xs font-mono text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>SMART RAILWAY SAFETY MONITORING SYSTEM • ENGINEERING PROTOTYPE</span>
            <span>MODULAR FRONTEND ARCHITECTURE • REACT + VITE + TAILWIND</span>
          </footer>
        </main>
      </div>
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}

export default App;
