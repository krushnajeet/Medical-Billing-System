import React, { useState, useEffect } from 'react';
import {
  Shield, Lock, Key, Clock, AlertTriangle, CheckCircle2,
  Save, RotateCcw, Eye, EyeOff, Smartphone, FileText, Check
} from 'lucide-react';
import { api } from '../../api';
import { WINDOW_IDS, getWindowTitle } from '../../config/mmenu';
import { posSound } from '../../utils/sound';

export default function SecuritySettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState(null);

  const [securitySettings, setSecuritySettings] = useState({
    sessionTimeoutMinutes: 60,
    allowMultipleSessions: true,
    minPasswordLength: 6,
    requirePasswordChange: false,
    passwordExpiryDays: 90,
    maxLoginAttempts: 5,
    lockoutDurationMinutes: 15,
    enableAuditLog: true,
    auditLogRetentionDays: 365,
    twoFactorEnabled: false
  });

  const notify = (msg, type = 'success') => {
    setNotification({ msg, type });
    if (type === 'success') posSound.playSuccess();
    else posSound.playError();
    setTimeout(() => setNotification(null), 4000);
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await api.getAppSettingsCategory('security');
      if (res && res.settings) {
        setSecuritySettings(prev => ({
          ...prev,
          ...res.settings
        }));
      }
    } catch (err) {
      console.warn('Could not load security settings from backend:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    try {
      setSaving(true);
      posSound.playClick();
      await api.updateAppSettingsCategory('security', securitySettings);
      notify('Security policies saved and applied successfully');
    } catch (err) {
      notify(err.message || 'Failed to save security policies', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Reset security policies to system recommended defaults?')) return;
    try {
      posSound.playClick();
      await api.resetAppSettings('security');
      await loadSettings();
      notify('Security policies reset to system defaults');
    } catch (err) {
      notify(err.message || 'Failed to reset settings', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-500 text-sm">
        <Clock className="w-5 h-5 animate-spin mr-2 text-emerald-600" />
        Loading Security Policies...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Notification */}
      {notification && (
        <div className={`p-4 rounded-xl flex items-center gap-3 text-xs font-bold animate-fade-in ${
          notification.type === 'error'
            ? 'bg-rose-50 text-rose-800 border border-rose-200'
            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
        }`}>
          {notification.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          )}
          <span>{notification.msg}</span>
        </div>
      )}

      {/* Intro Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-base">{getWindowTitle(WINDOW_IDS.SECURITY_SETTINGS)} Policies</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure system-wide session timeouts, credential requirements, lockout rules, and audit logging.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl transition shadow-xs flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Policies'}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Session & Inactivity Controls */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Clock className="w-4 h-4 text-blue-600" />
            <h4 className="font-bold text-slate-900 text-sm">Session Inactivity & Terminal Concurrency</h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Session Timeout (Minutes)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="5"
                  max="480"
                  value={securitySettings.sessionTimeoutMinutes || 60}
                  onChange={(e) => setSecuritySettings(prev => ({
                    ...prev,
                    sessionTimeoutMinutes: parseInt(e.target.value, 10) || 60
                  }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Auto-lock application after this duration of user inactivity (Recommended: 30 - 60 mins).
              </p>
            </div>

            <div className="flex flex-col justify-center">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(securitySettings.allowMultipleSessions)}
                  onChange={(e) => setSecuritySettings(prev => ({
                    ...prev,
                    allowMultipleSessions: e.target.checked
                  }))}
                  className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                />
                <span className="text-xs font-bold text-slate-800">
                  Allow Concurrent Terminal Logins
                </span>
              </label>
              <p className="text-[11px] text-slate-400 mt-1 ml-6">
                When disabled, logging into another computer terminates any earlier active sessions.
              </p>
            </div>
          </div>
        </div>

        {/* Section 2: Credential & Password Requirements */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Key className="w-4 h-4 text-emerald-600" />
            <h4 className="font-bold text-slate-900 text-sm">Password Security & Complexity Standards</h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Minimum Password Length
              </label>
              <input
                type="number"
                min="4"
                max="24"
                value={securitySettings.minPasswordLength || 6}
                onChange={(e) => setSecuritySettings(prev => ({
                  ...prev,
                  minPasswordLength: parseInt(e.target.value, 10) || 6
                }))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Minimum characters required when creating or changing staff passwords.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Password Expiry Cycle (Days)
              </label>
              <input
                type="number"
                min="30"
                max="365"
                disabled={!securitySettings.requirePasswordChange}
                value={securitySettings.passwordExpiryDays || 90}
                onChange={(e) => setSecuritySettings(prev => ({
                  ...prev,
                  passwordExpiryDays: parseInt(e.target.value, 10) || 90
                }))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Enforce mandatory password reset after interval.
              </p>
            </div>

            <div className="flex flex-col justify-center">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(securitySettings.requirePasswordChange)}
                  onChange={(e) => setSecuritySettings(prev => ({
                    ...prev,
                    requirePasswordChange: e.target.checked
                  }))}
                  className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                />
                <span className="text-xs font-bold text-slate-800">
                  Enforce Periodic Password Rotation
                </span>
              </label>
              <p className="text-[11px] text-slate-400 mt-1 ml-6">
                Prompts users on login once their password reaches the expiry day limit.
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Brute-Force & Lockout Defense */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Lock className="w-4 h-4 text-rose-600" />
            <h4 className="font-bold text-slate-900 text-sm">Failed Login Protection & Account Lockout</h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Max Failed Login Attempts
              </label>
              <input
                type="number"
                min="3"
                max="10"
                value={securitySettings.maxLoginAttempts || 5}
                onChange={(e) => setSecuritySettings(prev => ({
                  ...prev,
                  maxLoginAttempts: parseInt(e.target.value, 10) || 5
                }))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Number of consecutive incorrect passwords before account is locked.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Lockout Cooling Duration (Minutes)
              </label>
              <input
                type="number"
                min="1"
                max="120"
                value={securitySettings.lockoutDurationMinutes || 15}
                onChange={(e) => setSecuritySettings(prev => ({
                  ...prev,
                  lockoutDurationMinutes: parseInt(e.target.value, 10) || 15
                }))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Minutes account remains frozen before allowing another login attempt.
              </p>
            </div>
          </div>
        </div>

        {/* Section 4: Audit & Regulatory Compliance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <FileText className="w-4 h-4 text-purple-600" />
            <h4 className="font-bold text-slate-900 text-sm">Audit Trails & Verification Standards</h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(securitySettings.enableAuditLog)}
                  onChange={(e) => setSecuritySettings(prev => ({
                    ...prev,
                    enableAuditLog: e.target.checked
                  }))}
                  className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                />
                <span className="text-xs font-bold text-slate-800">
                  Enable Security & Authorization Audit Logging
                </span>
              </label>
              <p className="text-[11px] text-slate-400 mt-1 ml-6">
                Logs all permission checks, role edits, user suspensions and authentication events.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Audit Trail Retention (Days)
              </label>
              <input
                type="number"
                min="30"
                max="730"
                value={securitySettings.auditLogRetentionDays || 365}
                onChange={(e) => setSecuritySettings(prev => ({
                  ...prev,
                  auditLogRetentionDays: parseInt(e.target.value, 10) || 365
                }))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Statutory audit retention period (Recommended: 365 days for pharmacy compliance).
              </p>
            </div>
          </div>
        </div>

        {/* Note on Separation */}
        <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Access Separation Notice</p>
            <p className="text-amber-800 text-[11px] mt-0.5">
              Specific user accounts, roles, module permissions, and field-level permissions are managed exclusively through the 
              dedicated <strong>Administration → Access Management</strong> module, not from Settings.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
