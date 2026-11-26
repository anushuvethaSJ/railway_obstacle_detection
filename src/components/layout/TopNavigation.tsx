import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  ShieldAlert, 
  Radio, 
  Menu, 
  CheckCircle2, 
  AlertTriangle,
  XCircle,
  Volume2,
  VolumeX,
  Sparkles
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DemoBadge } from '../common/DemoBadge';

export const TopNavigation: React.FC = () => {
  const { 
    isSidebarCollapsed, 
    setIsSidebarCollapsed, 
    unreadAlertCount, 
    alerts, 
    setActivePage,
    settings,
    updateSettings,
    playAlertSound
  } = useApp();

  const [currentDateTime, setCurrentDateTime] = useState<string>('');
  const [showNotificationDropdown, setShowNotificationDropdown] = useState<boolean>(false);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentDateTime(
        now.toLocaleString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // System status calculation
  const hasCriticalAlerts = alerts.some(a => a.status === 'ACTIVE' && a.severity === 'critical');
  const hasActiveAlerts = unreadAlertCount > 0;

  return (
    <header className="sticky top-0 z-40 w-full h-16 border-b border-cyan-500/20 bg-[#070e1d]/80 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between">
      {/* Left: Collapse toggle + Logo Branding */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-700/60 border border-slate-700 text-slate-300 hover:text-cyan-400 transition-colors"
          title="Toggle Sidebar"
          aria-label="Toggle navigation sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => setActivePage('overview')}>
          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-cyan-600 via-blue-600 to-indigo-600 p-[1px] shadow-glow-cyan flex items-center justify-center">
            <div className="w-full h-full bg-[#070f23] rounded-lg flex items-center justify-center">
              <Radio className="w-5 h-5 text-cyan-400 animate-pulse" />
            </div>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-wide bg-gradient-to-r from-cyan-400 via-sky-200 to-blue-400 bg-clip-text text-transparent">
                RAILGUARD AI
              </span>
              <DemoBadge label="PROTOTYPE" />
            </div>
            <span className="text-[10px] text-slate-400 tracking-wider uppercase font-mono hidden sm:inline">
              Smart Railway Safety Monitoring System
            </span>
          </div>
        </div>
      </div>

      {/* Center: Live clock & System Health Status */}
      <div className="hidden md:flex items-center gap-4">
        {/* System telemetry pill */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/70 border border-cyan-500/20 text-xs font-mono">
          <span className="text-slate-400">TELEMETRY:</span>
          {hasCriticalAlerts ? (
            <span className="flex items-center gap-1.5 text-rose-400 font-semibold animate-pulse">
              <XCircle className="w-3.5 h-3.5" /> CRITICAL HAZARD
            </span>
          ) : hasActiveAlerts ? (
            <span className="flex items-center gap-1.5 text-amber-400 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" /> CAUTION ACTIVE
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> ALL SYSTEMS NORMAL
            </span>
          )}
        </div>

        {/* Real-time Clock */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/70 border border-slate-700/40 text-xs font-mono text-cyan-300">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          <span>{currentDateTime}</span>
        </div>
      </div>

      {/* Right: Audio toggle, Alert Notification Bell & Operator Profile */}
      <div className="flex items-center gap-3">
        {/* Audio Mute/Unmute */}
        <button
          onClick={() => {
            const next = !settings.soundAlertsEnabled;
            updateSettings({ soundAlertsEnabled: next });
            if (next) playAlertSound('beep');
          }}
          className={`p-2 rounded-lg border transition-all ${
            settings.soundAlertsEnabled 
              ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20' 
              : 'bg-slate-800/60 border-slate-700 text-slate-500 hover:text-slate-400'
          }`}
          title={settings.soundAlertsEnabled ? 'Sound Alerts: Active' : 'Sound Alerts: Muted'}
        >
          {settings.soundAlertsEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>

        {/* Notification Bell with Badge */}
        <div className="relative">
          <button
            onClick={() => setShowNotificationDropdown(!showNotificationDropdown)}
            className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-700/60 border border-slate-700 text-slate-300 hover:text-cyan-400 transition-colors relative"
            title="System Alerts"
          >
            <Bell className="w-4 h-4" />
            {unreadAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-glow-red animate-pulse">
                {unreadAlertCount}
              </span>
            )}
          </button>

          {/* Dropdown Menu */}
          {showNotificationDropdown && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl glass-panel border border-cyan-500/30 shadow-2xl p-4 z-50 text-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-cyan-400" />
                  <span className="font-semibold text-sm">Active Threat Stream</span>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  {unreadAlertCount} active
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/80 my-2">
                {alerts.slice(0, 4).map(alert => (
                  <div key={alert.id} className="py-2.5 hover:bg-slate-800/40 px-2 rounded transition-colors">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-medium ${alert.severity === 'critical' ? 'text-rose-400' : alert.severity === 'high' ? 'text-amber-400' : 'text-cyan-400'}`}>
                        {alert.title}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {alert.timestamp.split(' ')[1] || alert.timestamp}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 line-clamp-1 mt-0.5">
                      {alert.description}
                    </p>
                    <span className="text-[10px] font-mono text-slate-500 mt-1 inline-block">
                      Source: {alert.sourceName}
                    </span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => {
                  setShowNotificationDropdown(false);
                  setActivePage('alerts');
                }}
                className="w-full mt-2 py-1.5 text-xs text-center font-medium bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 rounded border border-cyan-500/30 transition-colors"
              >
                Open Full Alert Center →
              </button>
            </div>
          )}
        </div>

        {/* User Profile Pill */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-800">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-mono font-bold text-xs text-white shadow-sm ring-1 ring-cyan-400/30">
            OP
          </div>
          <div className="hidden lg:flex flex-col text-left">
            <span className="text-xs font-medium text-slate-200">Zone Controller</span>
            <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> Station Division
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
