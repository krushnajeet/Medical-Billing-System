import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';
import { posSound } from '../utils/sound';

const ModuleContext = createContext();

export function ModuleProvider({ children }) {
  const { user, isAuthenticated, effectivePermissions, refreshSession } = useAuth();

  const [modules, setModules] = useState([]);
  const [summary, setSummary] = useState({
    totalModules: 0,
    enabledModules: 0,
    disabledModules: 0,
    restrictedModules: 0
  });
  const [loading, setLoading] = useState(true);

  // Load modules list and summary
  const loadModules = useCallback(async () => {
    try {
      setLoading(true);
      // If user is admin, fetch admin module list & summary
      const role = (user?.role || '').toUpperCase().trim();
      if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
        const [resList, resSummary] = await Promise.all([
          api.getModules().catch(() => ({ modules: [] })),
          api.getModuleSummary().catch(() => ({ summary: {} }))
        ]);
        if (resList.success && resList.modules) {
          setModules(resList.modules);
        }
        if (resSummary.success && resSummary.summary) {
          setSummary(resSummary.summary);
        }
      } else {
        // Normal user gets module status from effectivePermissions
        const perms = effectivePermissions || {};
        const parsed = Object.values(perms).map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          icon: p.icon,
          isEnabled: p.isEnabled,
          canAccess: p.canAccess,
          actions: p.actions
        }));
        setModules(parsed);
      }
    } catch (err) {
      console.warn('Failed to load module state:', err);
    } finally {
      setLoading(false);
    }
  }, [user, effectivePermissions]);

  useEffect(() => {
    loadModules();
  }, [loadModules]);

  /**
   * Checks whether a module is globally turned ON in the system.
   * If module is unknown or disabled -> returns false.
   */
  const isModuleEnabled = useCallback(
    (moduleId) => {
      if (!moduleId) return false;
      const target = modules.find((m) => m.id === moduleId);
      if (target) {
        return Boolean(target.isEnabled);
      }
      // Check from effective permissions fallback
      const perm = effectivePermissions?.[moduleId];
      if (perm) {
        return Boolean(perm.isEnabled);
      }
      return true; // default open for standard modules before loading
    },
    [modules, effectivePermissions]
  );

  /**
   * Checks whether the current user has permission to view / open a module.
   * Requires:
   * 1. User is authenticated
   * 2. Module is globally enabled
   * 3. User's role or individual override permits 'view'
   */
  const canAccessModule = useCallback(
    (moduleId) => {
      if (!isAuthenticated) return false;
      if (!isModuleEnabled(moduleId)) return false;

      const role = (user?.role || '').toUpperCase().trim();
      if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
        return true;
      }

      const perm = effectivePermissions?.[moduleId];
      if (!perm) return false;

      return Boolean(perm.canAccess || perm.actions?.view);
    },
    [isAuthenticated, isModuleEnabled, user, effectivePermissions]
  );

  /**
   * Checks whether the current user has a specific granular action permission on a module.
   * (e.g. 'add', 'edit', 'delete', 'approve', 'export', 'print', 'manage_settings')
   */
  const hasPermission = useCallback(
    (moduleId, action = 'view') => {
      if (!isAuthenticated) return false;
      if (!isModuleEnabled(moduleId)) return false;

      const role = (user?.role || '').toUpperCase().trim();
      if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
        return true;
      }

      const perm = effectivePermissions?.[moduleId];
      if (!perm || !perm.actions) return false;

      return Boolean(perm.actions[action]);
    },
    [isAuthenticated, isModuleEnabled, user, effectivePermissions]
  );

  /**
   * Administrative control to toggle module ON or OFF
   */
  const toggleModuleStatus = async (moduleId, isEnabled, force = false, reason = '') => {
    try {
      const res = await api.updateModuleStatus(moduleId, { isEnabled, force, reason });
      if (res.requiresConfirmation) {
        return res; // returns warning with dependents info for modal prompt
      }
      if (res.success) {
        posSound.playSuccess();
        await loadModules();
        await refreshSession();
      }
      return res;
    } catch (err) {
      posSound.playWarning();
      throw err;
    }
  };

  return (
    <ModuleContext.Provider
      value={{
        modules,
        summary,
        loading,
        isModuleEnabled,
        canAccessModule,
        hasPermission,
        toggleModuleStatus,
        refreshModules: loadModules
      }}
    >
      {children}
    </ModuleContext.Provider>
  );
}

export function useModules() {
  const context = useContext(ModuleContext);
  if (!context) {
    throw new Error('useModules must be used within a ModuleProvider');
  }
  return context;
}
