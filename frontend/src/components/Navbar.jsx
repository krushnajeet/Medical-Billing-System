import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { isSoundEnabled, setSoundEnabled, posSound } from '../utils/sound';
import {
  Activity,
  Sparkles,
  Volume2,
  VolumeX,
  LogOut,
  ShieldCheck,
  Clock,
  Wifi,
  WifiOff,
  ChevronDown
} from 'lucide-react';

export default function Navbar({ onOpenAI }) {
  const { user, logout } = useAuth();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [onlineStatus, setOnlineStatus] = useState(true);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const [showUserMenu, setShowUserMenu] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function ping() {
      try {
        const res = await api.checkHealth();
        setOnlineStatus(res.status === 'ONLINE');
      } catch {
        setOnlineStatus(false);
      }
    }
    ping();
    const poll = setInterval(ping, 20000);
    return () => clearInterval(poll);
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) posSound.playClick();
  };

  return (
    <header className="h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 lg:px-5 flex items-center justify-between sticky top-0 z-30 select-none shadow-2xs transition-all">
      {/* Brand & Store Identity */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-xs ring-2 ring-emerald-100/70 shrink-0">
          <Activity className="w-5 h-5 text-white" strokeWidth={2.5} />
        </div>

        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-extrabold text-slate-900 text-base tracking-tight leading-none">
              Aarogyam
            </h1>
            <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/90 uppercase font-mono leading-none">
              RETAIL POS
            </span>
          </div>
          <p className="text-[11px] font-medium text-slate-400 mt-0.5 leading-none hidden sm:block">
            Smart Medical Billing &amp; Dispensary
          </p>
        </div>
      </div>

      {/* Middle — Clock & Server Status */}
      <div className="hidden lg:flex items-center gap-2.5 text-xs">
        {/* Live Clock */}
        <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 border border-slate-200/80 rounded-lg text-slate-600 font-mono text-xs">
          <Clock className="w-3.5 h-3.5 text-emerald-600" />
          <span>
            {currentTime.toLocaleDateString('en-IN', {
              weekday: 'short',
              day: 'numeric',
              month: 'short'
            })}
          </span>
          <span className="w-1 h-1 rounded-full bg-slate-300"></span>
          <span className="font-bold text-slate-900">
            {currentTime.toLocaleTimeString('en-IN')}
          </span>
        </div>

        {/* Server Status Pill */}
        <div
          className={`flex items-center gap-2 px-3 py-1 rounded-lg border text-xs font-semibold ${
            onlineStatus
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {onlineStatus ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
              </span>
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
              <span>POS Core Online</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-rose-600"></span>
              <WifiOff className="w-3.5 h-3.5 text-rose-600" />
              <span>Offline Mode</span>
            </>
          )}
        </div>
      </div>

      {/* Right Controls & User Profile */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Sound FX Toggle */}
        <button
          onClick={toggleSound}
          title={soundOn ? 'Scanner Beeps: ON' : 'Scanner Beeps: OFF'}
          className={`p-2 rounded-lg border transition-all active:scale-95 ${
            soundOn
              ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
          }`}
        >
          {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
        </button>

        {/* AI Copilot */}
        <button
          onClick={onOpenAI}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-700 hover:to-indigo-700 text-white rounded-lg text-xs font-bold transition-all hover:shadow-xs active:scale-95"
          title="ChatGPT Medical Copilot"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>AI Copilot</span>
        </button>

        {/* User Profile Pill & Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 border border-transparent hover:border-slate-200 transition active:scale-95"
          >
            <div className="w-7 h-7 rounded-lg bg-slate-900 text-white font-bold text-xs flex items-center justify-center uppercase">
              {user?.fullName?.charAt(0) || user?.username?.charAt(0) || 'A'}
            </div>
            <div className="text-left hidden sm:block">
              <div className="text-xs font-bold text-slate-900 leading-none">
                {user?.fullName || user?.username || 'System Administrator'}
              </div>
              <div className="text-[10px] font-semibold text-emerald-600 uppercase leading-none mt-0.5">
                {user?.role || 'ADMIN'}
              </div>
            </div>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-elevated border border-slate-200 p-2 z-50 animate-scale-in">
              <div className="px-3 py-2 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-900">
                  {user?.fullName || user?.username}
                </p>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  Role: <span className="font-semibold text-slate-700">{user?.role?.toUpperCase()}</span>
                </p>
              </div>

              <div className="py-1">
                <div className="px-3 py-1.5 text-xs text-slate-600 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Active Terminal Session</span>
                </div>
              </div>

              <div className="pt-1 border-t border-slate-100">
                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-rose-600 hover:bg-rose-50 text-xs font-semibold rounded-lg transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
