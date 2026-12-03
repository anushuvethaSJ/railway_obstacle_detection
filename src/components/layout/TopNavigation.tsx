import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Menu,
  RefreshCw,
  Volume2,
  VolumeX,
  TrainTrack,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useDroidCam } from '../../context/DroidCamContext';
import { Badge } from '../common/Badge';

export const TopNavigation: React.FC = () => {
  const {
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    backendStatus,
    lastSystemUpdate,
    isRefreshing,
    refreshAllData,
    unacknowledgedAlertCount,
    alerts,
    config,
    updateConfig,
    currentUser,
  } = useApp();
  const { notifications, clearNotifications } = useDroidCam();
  const totalNotifications = unacknowledgedAlertCount + notifications.length;

  const [currentDateTime, setCurrentDateTime] = useState<string>('');
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    const tick = () => {
      setCurrentDateTime(
        new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full h-14 border-b border-[#233048] bg-[#0b111e] px-4 lg:px-5 flex items-center justify-between">
      {/* Left: Sidebar Toggle & Brand */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className="p-2 rounded-lg bg-[#111827] hover:bg-[#1a253a] border border-[#233048] text-slate-300 transition-colors"
          aria-label="Toggle sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>

        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#151e30] border border-sky-500/30 flex items-center justify-center">
            <TrainTrack className="w-4 h-4 text-sky-400" />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-sm tracking-wide text-slate-100">
              RAILWAY MONITOR
            </span>
            <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">
              EXPERIMENTAL PROTOTYPE CONTROL
            </span>
          </div>
        </Link>
      </div>

      {/* Center: Backend Status & Clock */}
      <div className="hidden md:flex items-center gap-3">
        <div className="flex items-center gap-2 px-3 py-1 rounded-md bg-[#111827] border border-[#233048] text-xs font-mono">
          {backendStatus === 'CONNECTED' ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">BACKEND: CONNECTED</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-rose-400" />
              <span className="text-rose-400">BACKEND: {backendStatus}</span>
            </>
          )}
        </div>

        <div className="px-3 py-1 rounded-md bg-[#111827] border border-[#233048] text-xs font-mono text-slate-300">
          {currentDateTime}
        </div>

        {lastSystemUpdate && (
          <span className="text-[11px] font-mono text-slate-400 hidden xl:inline">
            Last Sync: {new Date(lastSystemUpdate).toLocaleTimeString()}
          </span>
        )}
      </div>

      {/* Right: Refresh, Audio, Notifications, User */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={() => refreshAllData()}
          disabled={isRefreshing}
          className="p-2 rounded-lg bg-[#111827] hover:bg-[#1a253a] border border-[#233048] text-slate-300 transition-colors disabled:opacity-50"
          title="Refresh backend state"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>

        <button
          onClick={() => updateConfig({ audioAlertsEnabled: !config.audioAlertsEnabled })}
          className="p-2 rounded-lg bg-[#111827] hover:bg-[#1a253a] border border-[#233048] text-slate-300 transition-colors"
          title={config.audioAlertsEnabled ? 'Mute alert tones' : 'Enable alert tones'}
        >
          {config.audioAlertsEnabled ? (
            <Volume2 className="w-4 h-4 text-sky-400" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-500" />
          )}
        </button>

        <div className="relative">
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="p-2 rounded-lg bg-[#111827] hover:bg-[#1a253a] border border-[#233048] text-slate-300 transition-colors relative"
            title="Alerts"
          >
            <Bell className="w-4 h-4" />
            {totalNotifications > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-[10px] font-mono font-bold text-white flex items-center justify-center">
                {totalNotifications}
              </span>
            )}
          </button>

          {showDropdown && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[#111827] border border-[#2a3954] shadow-xl p-3.5 z-50">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#233048]">
                <span className="text-xs font-semibold text-slate-200">Recent Alerts</span>
                <div className="flex items-center gap-2">
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearNotifications}
                      className="text-[10px] font-mono text-slate-400 hover:text-slate-200"
                    >
                      Clear AI
                    </button>
                  )}
                  <Badge variant={totalNotifications > 0 ? 'danger' : 'neutral'} size="sm">
                    {totalNotifications} Active
                  </Badge>
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto divide-y divide-[#1e293b] my-2">
                {notifications.slice(0, 5).map((n) => (
                  <div key={n.id} className="py-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-rose-400">{n.warning}</span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {new Date(n.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      {n.className} ({n.category}) • {Math.round(n.confidence * 100)}%
                    </p>
                  </div>
                ))}
                {alerts.length === 0 && notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400 font-mono">
                    No active alerts recorded.
                  </p>
                ) : (
                  alerts.slice(0, 5).map((alert) => (
                    <div key={alert.id} className="py-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-200">{alert.category}</span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {new Date(alert.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                        {alert.description}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <Link
                to="/alerts"
                onClick={() => setShowDropdown(false)}
                className="block w-full py-1.5 text-center text-xs font-mono text-sky-400 bg-[#151e30] hover:bg-[#1a253a] rounded border border-[#233048]"
              >
                Open Alerts & History
              </Link>
            </div>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#233048]">
          <div className="text-right">
            <span className="text-xs font-medium text-slate-200 block">
              {currentUser ? currentUser.name : 'Guest Operator'}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {currentUser ? currentUser.role.toUpperCase() : 'AUTH PENDING (PHASE 3)'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
