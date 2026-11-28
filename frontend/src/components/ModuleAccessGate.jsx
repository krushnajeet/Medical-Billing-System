import React from 'react';
import { ShieldAlert, PowerOff, Lock, UserX, ArrowLeft, Settings, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useModules } from '../context/ModuleContext';
import { posSound } from '../utils/sound';

export default function ModuleAccessGate({
  moduleId,
  moduleName = 'Requested Module',
  action = 'view',
  onNavigateHome,
  onOpenModuleManager,
  children
}) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { isModuleEnabled, canAccessModule, loading: modLoading } = useModules();

  if (authLoading || modLoading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px] text-slate-400 text-xs font-semibold">
        <RefreshCw className="w-5 h-5 animate-spin mr-2 text-emerald-600" />
        Verifying module authorization...
      </div>
    );
  }

  // 1. Is user authenticated?
  if (!isAuthenticated || !user) {
    return (
      <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-slate-200/90 shadow-sm text-center select-none animate-fade-in space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900">
            Authentication Session Required
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
            Access to <strong>{moduleName}</strong> is protected. An authenticated user session is required. The main login module will supply this session.
          </p>
        </div>
        <div className="pt-2 text-[11px] text-slate-400 bg-slate-50 p-3 rounded-xl border border-slate-200/60 font-mono">
          Security Status: Unauthenticated Session (Access Denied)
        </div>
      </div>
    );
  }

  // 2. Is the user account active?
  if (!user.isActive) {
    return (
      <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-rose-200/90 shadow-sm text-center select-none animate-fade-in space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
          <UserX className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900">
            Account Deactivated
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
            Your user account (<strong>{user.username}</strong>) is currently deactivated. Protected operations have been locked. Please contact your system administrator.
          </p>
        </div>
      </div>
    );
  }

  // 3. Is the module globally turned OFF?
  const isEnabled = isModuleEnabled(moduleId);
  if (!isEnabled) {
    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes((user.role || '').toUpperCase().trim());

    return (
      <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-slate-200/90 shadow-sm text-center select-none animate-fade-in space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-600">
          <PowerOff className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300 uppercase tracking-wider mb-1">
            Module Inactive
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {moduleName} is Currently Deactivated
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
            This module has been turned <strong>OFF</strong> by a system administrator.
            All historical business records, customer files, invoices, and audit ledgers remain safely preserved in the database.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
          {onNavigateHome && (
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                onNavigateHome();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Counter
            </button>
          )}

          {isAdmin && onOpenModuleManager && (
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                onOpenModuleManager();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-sm"
            >
              <Settings className="w-3.5 h-3.5" />
              Manage Modules
            </button>
          )}
        </div>
      </div>
    );
  }

  // 4. Does the user's role have permission to view / access this module?
  const hasAccess = canAccessModule(moduleId);
  if (!hasAccess) {
    return (
      <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-rose-200/90 shadow-sm text-center select-none animate-fade-in space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300 uppercase tracking-wider mb-1">
            Access Restricted
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Permission Required for {moduleName}
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
            Your current assigned role (<strong>{user.role}</strong>) does not have <strong>{action}</strong> permission for this module. Contact an administrator to request access.
          </p>
        </div>

        {onNavigateHome && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                onNavigateHome();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Counter
            </button>
          </div>
        )}
      </div>
    );
  }

  // All 4 tiers satisfied: render requested module view
  return <>{children}</>;
}
