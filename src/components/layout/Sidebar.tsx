import React from 'react';
import { 
  LayoutDashboard, 
  Camera, 
  ShieldCheck, 
  GitFork, 
  AlertOctagon, 
  History, 
  Video, 
  Settings, 
  Info,
  ChevronRight,
  TrainTrack
} from 'lucide-react';
import { useApp, NavigationPage } from '../../context/AppContext';

interface NavItem {
  id: NavigationPage;
  label: string;
  sublabel: string;
  icon: React.ElementType;
  badge?: number | string;
  badgeColor?: 'rose' | 'cyan' | 'amber';
}

export const Sidebar: React.FC = () => {
  const { 
    activePage, 
    setActivePage, 
    isSidebarCollapsed, 
    unreadAlertCount,
    gateState,
    trainSim
  } = useApp();

  const navItems: NavItem[] = [
    {
      id: 'overview',
      label: 'Overview Dashboard',
      sublabel: 'Central Operations Grid',
      icon: LayoutDashboard
    },
    {
      id: 'track',
      label: 'Live Track Monitoring',
      sublabel: 'Dual Vision Obstacle AI',
      icon: Camera,
      badge: '2 CAM',
      badgeColor: 'cyan'
    },
    {
      id: 'gate',
      label: 'Gate Monitoring',
      sublabel: 'PIR + Servo Ultrasonic',
      icon: ShieldCheck,
      badge: gateState.gateStatus,
      badgeColor: gateState.gateStatus === 'CLOSED' ? 'rose' : 'cyan'
    },
    {
      id: 'collision',
      label: 'Train Collision Monitoring',
      sublabel: 'Opposing Telemetry Sim',
      icon: GitFork,
      badge: trainSim.riskLevel === 'COLLISION RISK' ? 'RISK' : undefined,
      badgeColor: 'rose'
    },
    {
      id: 'alerts',
      label: 'Alert Center',
      sublabel: 'Active Incident Dispatch',
      icon: AlertOctagon,
      badge: unreadAlertCount > 0 ? unreadAlertCount : undefined,
      badgeColor: 'rose'
    },
    {
      id: 'history',
      label: 'Detection History',
      sublabel: 'Archived Audit Logs',
      icon: History
    },
    {
      id: 'cameras',
      label: 'Camera Management',
      sublabel: 'Source Feeds & Zones',
      icon: Video
    },
    {
      id: 'settings',
      label: 'System Settings',
      sublabel: 'Thresholds & Config',
      icon: Settings
    },
    {
      id: 'about',
      label: 'About Project',
      sublabel: 'Architecture & Disclaimer',
      icon: Info
    }
  ];

  return (
    <aside
      className={`h-[calc(100vh-4rem)] sticky top-16 z-30 transition-all duration-300 border-r border-cyan-500/20 bg-[#070e1d]/90 backdrop-blur-xl flex flex-col justify-between shrink-0 ${
        isSidebarCollapsed ? 'w-20' : 'w-72'
      }`}
    >
      {/* Navigation List */}
      <div className="py-4 px-3 space-y-1.5 overflow-y-auto flex-1">
        <div className={`px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 font-semibold ${isSidebarCollapsed ? 'text-center' : ''}`}>
          {isSidebarCollapsed ? 'NAV' : 'OPERATIONS MODULES'}
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-left transition-all group relative ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 shadow-glow-cyan/50 font-medium'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
              }`}
              title={isSidebarCollapsed ? `${item.label} (${item.sublabel})` : undefined}
            >
              <div
                className={`p-2 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-cyan-500/20 text-cyan-400 shadow-sm'
                    : 'bg-slate-800/40 text-slate-400 group-hover:text-cyan-400 group-hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
              </div>

              {!isSidebarCollapsed && (
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium truncate">{item.label}</span>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold uppercase ${
                          item.badgeColor === 'rose'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : item.badgeColor === 'amber'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 truncate font-mono">
                    {item.sublabel}
                  </p>
                </div>
              )}

              {isActive && !isSidebarCollapsed && (
                <ChevronRight className="w-4 h-4 text-cyan-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Status Card */}
      {!isSidebarCollapsed && (
        <div className="p-3 m-3 rounded-xl bg-slate-900/80 border border-cyan-500/20 text-xs text-slate-400 font-mono">
          <div className="flex items-center justify-between text-cyan-300 font-semibold mb-1">
            <span className="flex items-center gap-1.5">
              <TrainTrack className="w-3.5 h-3.5 text-cyan-400" /> PROTOTYPE NODE
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              READY
            </span>
          </div>
          <div className="text-[11px] text-slate-400 leading-relaxed">
            3-Tier Track, Gate & Collision Demonstration active.
          </div>
        </div>
      )}
    </aside>
  );
};
