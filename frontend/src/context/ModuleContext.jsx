import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';
import { posSound } from '../utils/sound';
import { getMenuById } from '../config/kmenu';
import { getWindowById, getReportById } from '../config/mmenu';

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

  const userId = user?.id || user?.userId || '';
  const userRole = (user?.role || '').toUpperCase().trim();

  // Load modules list and summary
  const loadModules = useCallback(async () => {
    try {
      setLoading(true);
      if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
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
  }, [userId, userRole, effectivePermissions]);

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
   * Evaluates whether the current user can see/access a specific menu or submenu from kmenu.jsx.
   * Disabled menus (`enabled: false`) never appear in the sidebar.
   */
  const canViewMenu = useCallback(
    (menuOrId) => {
      const menu = typeof menuOrId === 'string' ? getMenuById(menuOrId) : menuOrId;
      if (!menu || menu.enabled === false) return false;
      if (!isAuthenticated) return false;

      const role = (user?.role || '').toUpperCase().trim();
      const isSuperAdmin = role === 'SUPER_ADMIN';
      const isAdmin = role === 'ADMIN' || isSuperAdmin;

      const modId = menu.moduleId;
      if (modId) {
        if (!isModuleEnabled(modId) && !isAdmin) return false;

        // Check explicit granular overrides (DENY overrides ALLOW)
        const ovr = effectivePermissions?.[modId]?.resourceOverrides || {};
        if (!isSuperAdmin) {
          if (ovr[`menu:${menu.id}`] === false || ovr.view_menu === false) return false;
          if (ovr[`menu:${menu.id}`] === true) return isModuleEnabled(modId);
        }

        if (!isAdmin) {
          if (!canAccessModule(modId)) return false;
          if (menu.requiredPermission && !hasPermission(modId, menu.requiredPermission)) {
            return false;
          }
        }
      }

      return true;
    },
    [isAuthenticated, user, isModuleEnabled, canAccessModule, hasPermission, effectivePermissions]
  );

  /**
   * Evaluates whether the current user can open a specific window/modal/dialog from mmenu.jsx.
   */
  const canOpenWindow = useCallback(
    (windowOrId, actionOverride = null) => {
      const win = typeof windowOrId === 'string' ? getWindowById(windowOrId) : windowOrId;
      if (!win || win.enabled === false) return false;
      if (!isAuthenticated) return false;

      const role = (user?.role || '').toUpperCase().trim();
      const isSuperAdmin = role === 'SUPER_ADMIN';
      const isAdmin = role === 'ADMIN' || isSuperAdmin;

      const modId = win.moduleId;
      if (!modId) return true;
      if (!isModuleEnabled(modId)) return false;

      const ovr = effectivePermissions?.[modId]?.resourceOverrides || {};
      if (!isSuperAdmin) {
        if (ovr[`window:${win.id}`] === false || ovr.open_window === false) return false;
        if (ovr[`window:${win.id}`] === true) return true;
      }

      if (isAdmin) return true;

      const reqAction = actionOverride || win.requiredPermission || 'view';
      return hasPermission(modId, reqAction);
    },
    [isAuthenticated, user, isModuleEnabled, hasPermission, effectivePermissions]
  );

  /**
   * Evaluates whether the current user can view/run a specific report from mmenu.jsx.
   */
  const canViewReport = useCallback(
    (reportOrId) => {
      const rep = typeof reportOrId === 'string' ? getReportById(reportOrId) : reportOrId;
      if (!rep || rep.enabled === false) return false;
      if (!isAuthenticated) return false;

      const role = (user?.role || '').toUpperCase().trim();
      const isSuperAdmin = role === 'SUPER_ADMIN';
      const isAdmin = role === 'ADMIN' || isSuperAdmin;

      const modId = rep.moduleId || 'reports';
      if (!isModuleEnabled(modId)) return false;

      const ovrMod = effectivePermissions?.[modId]?.resourceOverrides || {};
      const ovrRep = effectivePermissions?.reports?.resourceOverrides || {};
      if (!isSuperAdmin) {
        if (
          ovrMod[`report:${rep.id}`] === false ||
          ovrRep[`report:${rep.id}`] === false ||
          ovrMod.view_report === false ||
          ovrRep.view_report === false
        ) {
          return false;
        }
        if (ovrMod[`report:${rep.id}`] === true || ovrRep[`report:${rep.id}`] === true) {
          return true;
        }
      }

      if (isAdmin) return true;

      const reqAction = rep.requiredPermission || 'view';
      return hasPermission(modId, reqAction) || hasPermission('reports', reqAction);
    },
    [isAuthenticated, user, isModuleEnabled, hasPermission, effectivePermissions]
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
        canViewMenu,
        canOpenWindow,
        canViewReport,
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
