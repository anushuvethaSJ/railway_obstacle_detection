import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Radio,
  Camera,
  GitFork,
  ShieldCheck,
  AlertOctagon,
  Cpu,
  Settings,
  Info,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface NavEntry {
  to: string;
  label: string;
  icon: React.ElementType;
  badge?: string | number;
}

export const Sidebar: React.FC = () => {
  const { isSidebarCollapsed, unacknowledgedAlertCount, signals, backendStatus } = useApp();

  const navItems: NavEntry[] = [
    { to: '/', label: 'Overview Dashboard', icon: LayoutDashboard },
    { to: '/signals', label: 'Signal Management', icon: Radio, badge: signals.length || undefined },
    { to: '/track', label: 'Track Monitoring', icon: Camera },
    { to: '/collision', label: 'Train Collision', icon: GitFork },
    { to: '/gate', label: 'Gate Monitoring', icon: ShieldCheck },
    {
      to: '/alerts',
      label: 'Alerts & History',
      icon: AlertOctagon,
      badge: unacknowledgedAlertCount > 0 ? unacknowledgedAlertCount : undefined,
    },
    { to: '/devices', label: 'Device Management', icon: Cpu },
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/about', label: 'About Project', icon: Info },
  ];

  return (
    <aside
      className={`h-[calc(100vh-3.5rem)] sticky top-14 z-30 transition-all duration-200 border-r border-[#233048] bg-[#0d1424] flex flex-col justify-between shrink-0 ${
        isSidebarCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      <nav className="py-3 px-2.5 space-y-1 overflow-y-auto flex-1">
        {!isSidebarCollapsed && (
          <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
            Control Modules
          </div>
        )}

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              title={isSidebarCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-[#1a253a] text-sky-400 border border-sky-500/30 font-medium'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#151e30] border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && (
                <div className="flex-1 flex items-center justify-between min-w-0">
                  <span className="truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                      {item.badge}
                    </span>
                  )}
                </div>
              )}
            </NavLink>
          );
        })}
      </nav>

      {!isSidebarCollapsed && (
        <div className="p-3 m-2.5 rounded-lg bg-[#111827] border border-[#233048] text-[11px] font-mono text-slate-400">
          <div className="flex items-center justify-between mb-1">
            <span className="text-slate-300 font-medium">API LINK</span>
            <span className={backendStatus === 'CONNECTED' ? 'text-emerald-400' : 'text-rose-400'}>
              {backendStatus}
            </span>
          </div>
          <p className="text-[10px] text-slate-500">
            Prototype monitoring UI. No simulated telemetry.
          </p>
        </div>
      )}
    </aside>
  );
};
