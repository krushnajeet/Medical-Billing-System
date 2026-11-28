import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sliders,
  Search,
  Filter,
  RefreshCw,
  Power,
  Layers,
  Users,
  Eye,
  Edit3,
  Trash2,
  FileText,
  Lock,
  Unlock,
  History,
  Info,
  HelpCircle,
  Plus,
  Save,
  RotateCcw,
  Check,
  X
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useModules } from '../context/ModuleContext';
import { posSound } from '../utils/sound';

export default function ModuleManagementPage() {
  const { user } = useAuth();
  const { refreshModules } = useModules();

  // Primary data states
  const [modules, setModules] = useState([]);
  const [summary, setSummary] = useState({
    totalModules: 0,
    enabledModules: 0,
    disabledModules: 0,
    restrictedModules: 0
  });
  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals & Drawers
  const [activeTab, setActiveTab] = useState('modules'); // 'modules' | 'matrix' | 'overrides' | 'audit'
  const searchInputRef = useRef(null);

  // Centralized Shortcuts Registration for Modules
  useContextShortcuts(
    'modules',
    {
      'modules.tab_switchboard': () => {
        posSound.playClick();
        setActiveTab('modules');
      },
      'modules.tab_matrix': () => {
        posSound.playClick();
        setActiveTab('matrix');
      },
      'modules.tab_overrides': () => {
        posSound.playClick();
        setActiveTab('overrides');
      },
      'modules.tab_audit': () => {
        posSound.playClick();
        setActiveTab('audit');
      },
      'modules.search': () => {
        posSound.playClick();
        searchInputRef.current?.focus();
      },
      'modules.refresh': () => {
        posSound.playClick();
        fetchData();
      }
    },
    []
  );

  // Dependency Confirmation Modal
  const [pendingDisable, setPendingDisable] = useState(null); // { module, dependents }

  // Status Change History Modal
  const [historyModule, setHistoryModule] = useState(null);
  const [historyLogs, setHistoryLogs] = useState([]);

  // Role Permissions Matrix State
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('PHARMACIST');
  const [roleMatrix, setRoleMatrix] = useState({});
  const [matrixDirty, setMatrixDirty] = useState(false);

  // User Overrides State
  const [usersList, setUsersList] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userOverrides, setUserOverrides] = useState([]);
  const [overrideModule, setOverrideModule] = useState('billing');
  const [overrideAction, setOverrideAction] = useState('view');
  const [overrideEffect, setOverrideEffect] = useState('DENY');
  const [overrideReason, setOverrideReason] = useState('');

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditFilterAction, setAuditFilterAction] = useState('');

  const ALL_ACTIONS = ['view', 'add', 'edit', 'delete', 'approve', 'export', 'print', 'manage_settings'];

  const loadAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [resModules, resSummary, resRoles, resMatrix] = await Promise.all([
        api.getModules(),
        api.getModuleSummary(),
        api.getRolesList(),
        api.getRolePermissionMatrix()
      ]);

      if (resModules.success) setModules(resModules.modules || []);
      if (resSummary.success) setSummary(resSummary.summary || {});
      if (resRoles.success) setRoles(resRoles.roles || []);
      if (resMatrix.success) {
        const mat = {};
        Object.entries(resMatrix.matrix || {}).forEach(([rid, obj]) => {
          mat[rid] = obj.permissions || {};
        });
        setRoleMatrix(mat);
      }
    } catch (err) {
      console.error('Failed to load module configuration:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Load user overrides when tab opens
  useEffect(() => {
    if (activeTab === 'overrides') {
      api.getUsers().then((res) => {
        if (res.success && res.users) {
          setUsersList(res.users);
          if (res.users.length > 0 && !selectedUser) {
            setSelectedUser(res.users[0]);
          }
        }
      });
    } else if (activeTab === 'audit') {
      api.getAuthorizationAuditLogs({ limit: 150 }).then((res) => {
        if (res.success && res.auditLogs) {
          setAuditLogs(res.auditLogs);
        }
      });
    }
  }, [activeTab, selectedUser]);

  // Load specific user overrides
  useEffect(() => {
    if (selectedUser?.id) {
      api.getUserPermissionsBreakdown(selectedUser.id).then((res) => {
        if (res.success && res.overrides) {
          setUserOverrides(res.overrides);
        }
      });
    }
  }, [selectedUser]);

  // Module ON / OFF Toggle
  const handleToggleModule = async (module, force = false) => {
    posSound.playClick();
    const nextState = !module.isEnabled;

    try {
      const res = await api.updateModuleStatus(module.id, {
        isEnabled: nextState,
        force: force,
        reason: nextState ? 'Enabled from Module Manager' : 'Disabled from Module Manager'
      });

      if (res.requiresConfirmation) {
        // Show dependency warning confirmation modal
        posSound.playWarning();
        setPendingDisable({
          module: module,
          dependents: res.dependents || []
        });
        return;
      }

      if (res.success) {
        posSound.playSuccess();
        setPendingDisable(null);
        await loadAllData();
        await refreshModules();
      }
    } catch (err) {
      posSound.playWarning();
      alert(`Operation failed: ${err.message || 'Server error'}`);
    }
  };

  // View Module History
  const handleViewHistory = async (module) => {
    posSound.playClick();
    setHistoryModule(module);
    try {
      const res = await api.getModuleDetail(module.id);
      if (res.success && res.statusHistory) {
        setHistoryLogs(res.statusHistory);
      }
    } catch {
      setHistoryLogs([]);
    }
  };

  // Save Role Permission changes
  const handleToggleRoleAction = (roleId, moduleId, action) => {
    setRoleMatrix((prev) => {
      const currentRolePerms = prev[roleId] || {};
      const currentModuleActions = currentRolePerms[moduleId] || [];
      const hasAction = currentModuleActions.includes(action);

      const nextActions = hasAction
        ? currentModuleActions.filter((a) => a !== action)
        : [...currentModuleActions, action];

      setMatrixDirty(true);
      return {
        ...prev,
        [roleId]: {
          ...currentRolePerms,
          [moduleId]: nextActions
        }
      };
    });
  };

  const handleSaveRoleMatrix = async () => {
    posSound.playClick();
    try {
      const rolePerms = roleMatrix[selectedRole] || {};
      const promises = Object.entries(rolePerms).map(([mid, acts]) =>
        api.updateRoleModulePermissions(selectedRole, mid, acts)
      );
      await Promise.all(promises);
      posSound.playSuccess();
      setMatrixDirty(false);
      alert(`Permissions updated for role ${selectedRole}.`);
      await refreshModules();
    } catch (err) {
      posSound.playWarning();
      alert(`Failed to save role permissions: ${err.message}`);
    }
  };

  const handleResetRoleDefaults = async () => {
    if (!window.confirm(`Reset permissions for role ${selectedRole} back to factory defaults?`)) return;
    posSound.playClick();
    try {
      await api.resetRolePermissions(selectedRole);
      posSound.playSuccess();
      setMatrixDirty(false);
      await loadAllData();
      await refreshModules();
      alert(`Role ${selectedRole} reset to default permissions.`);
    } catch (err) {
      alert(`Reset failed: ${err.message}`);
    }
  };

  // Add Individual User Override
  const handleAddOverride = async (e) => {
    e.preventDefault();
    if (!selectedUser?.id) return;
    posSound.playClick();
    try {
      await api.setUserOverride(selectedUser.id, {
        moduleId: overrideModule,
        action: overrideAction,
        effect: overrideEffect,
        reason: overrideReason || `Individual ${overrideEffect} set by ${user?.username || 'admin'}`
      });
      posSound.playSuccess();
      setOverrideReason('');
      // Reload user overrides
      const res = await api.getUserPermissionsBreakdown(selectedUser.id);
      if (res.success && res.overrides) {
        setUserOverrides(res.overrides);
      }
      await refreshModules();
    } catch (err) {
      posSound.playWarning();
      alert(`Failed to set override: ${err.message}`);
    }
  };

  const handleRemoveOverride = async (overrideId) => {
    if (!selectedUser?.id) return;
    posSound.playClick();
    try {
      await api.removeUserOverride(selectedUser.id, overrideId);
      posSound.playSuccess();
      setUserOverrides((prev) => prev.filter((o) => o.id !== overrideId));
      await refreshModules();
    } catch (err) {
      alert(`Failed to delete override: ${err.message}`);
    }
  };

  // Filtered module list
  const filteredModules = modules.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.id.toLowerCase().includes(search.toLowerCase()) ||
      (m.description || '').toLowerCase().includes(search.toLowerCase());

    const matchesCat = categoryFilter === 'ALL' || m.category === categoryFilter;

    let matchesStatus = true;
    if (statusFilter === 'ENABLED') matchesStatus = m.isEnabled;
    if (statusFilter === 'DISABLED') matchesStatus = !m.isEnabled;

    return matchesSearch && matchesCat && matchesStatus;
  });

  const categories = ['ALL', 'Core POS', 'Inventory', 'Parties & CRM', 'Returns & Credit', 'Finance & Accounts', 'Governance & System'];

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto select-none animate-fade-in text-slate-800 pb-20">
      {/* Header */}
      <div className="bg-white rounded-2xl p-4 lg:p-5 border border-slate-200/90 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-slate-900 to-indigo-950 flex items-center justify-center text-white shadow-md shadow-indigo-950/20">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Module Management & Access Control
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                Governance Engine
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Centralized module activation, dependency tracking, role permissions, and individual user overrides.
            </p>
          </div>
        </div>

        {/* Global Toolbar Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'modules', label: 'Modules & Status', icon: Power },
            { id: 'matrix', label: 'Role Permissions Matrix', icon: Sliders },
            { id: 'overrides', label: 'User Overrides', icon: Users },
            { id: 'audit', label: 'Security Audit Log', icon: History }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  posSound.playClick();
                  setActiveTab(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all shadow-sm ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-md'
                    : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={loadAllData}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 border border-slate-200"
            title="Refresh Data"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4 SUMMARY METRIC CARDS */}
      {/* ======================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Total System Modules</span>
            <Layers className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono">
            {summary.totalModules}
          </div>
          <p className="text-[11px] text-slate-400">All real medical billing subsystems</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-emerald-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
            <span>Enabled Modules</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 font-mono">
            {summary.enabledModules}
          </div>
          <p className="text-[11px] text-emerald-600/70">Active & operational in navigation</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-rose-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-rose-700 font-semibold">
            <span>Disabled Modules</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600 font-mono">
            {summary.disabledModules}
          </div>
          <p className="text-[11px] text-rose-600/70">Turned OFF (Data completely preserved)</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-amber-200 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-amber-700 font-semibold">
            <span>Restricted Modules</span>
            <Lock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600 font-mono">
            {summary.restrictedModules}
          </div>
          <p className="text-[11px] text-amber-600/70">Restricted to Administrators only</p>
        </div>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: MODULES & STATUS (ON / OFF) */}
      {/* ======================================================== */}
      {activeTab === 'modules' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-4 p-4 lg:p-5">
          {/* Search & Category Filter Bar */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search module by name, ID, or description... [/]"
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>Category: {c}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="ALL">Status: All Modules</option>
                <option value="ENABLED">Status: Enabled Only</option>
                <option value="DISABLED">Status: Disabled Only</option>
              </select>
            </div>
          </div>

          {/* Module Grid Table */}
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Module Name & ID</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Dependencies</th>
                  <th className="py-3 px-3">Assigned Role Access</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredModules.map((m) => {
                  const isEnabled = m.isEnabled;
                  return (
                    <tr
                      key={m.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        !isEnabled ? 'bg-slate-50/40 opacity-75' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm border ${
                              isEnabled
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-400 border-slate-200'
                            }`}
                          >
                            <Layers className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-slate-900">{m.name}</span>
                              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                {m.id}
                              </span>
                              {m.isSystemCritical && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300">
                                  CRITICAL
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                              {m.description}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="font-semibold text-slate-700 px-2 py-1 rounded-md bg-slate-100 text-[11px]">
                          {m.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        {m.dependencies && m.dependencies.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {m.dependencies.map((dep) => (
                              <span
                                key={dep}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200"
                              >
                                {dep}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px] italic">None (Root)</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {(m.assignedRoles || []).slice(0, 3).map((role) => (
                            <span
                              key={role}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-medium"
                            >
                              {role}
                            </span>
                          ))}
                          {(m.assignedRoles || []).length > 3 && (
                            <span className="text-[10px] text-slate-400 font-semibold self-center">
                              +{(m.assignedRoles || []).length - 3} more
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                            isEnabled
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-rose-50 text-rose-800 border-rose-300'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                            }`}
                          />
                          {isEnabled ? 'ENABLED' : 'DISABLED'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* ON / OFF Switch */}
                          <button
                            type="button"
                            disabled={m.isSystemCritical}
                            onClick={() => handleToggleModule(m)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                              m.isSystemCritical ? 'opacity-40 cursor-not-allowed' : ''
                            } ${isEnabled ? 'bg-emerald-600' : 'bg-slate-300'}`}
                            title={
                              m.isSystemCritical
                                ? 'System critical core module cannot be disabled'
                                : isEnabled
                                ? 'Click to Disable Module'
                                : 'Click to Enable Module'
                            }
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                                isEnabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleViewHistory(m)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                            title="View Status History"
                          >
                            <History className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: ROLE PERMISSION MATRIX */}
      {/* ======================================================== */}
      {activeTab === 'matrix' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 lg:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>Role Permission Matrix</span>
                {matrixDirty && (
                  <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold animate-pulse">
                    Unsaved Matrix Changes
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500">
                Configure module-level actions (View, Add, Edit, Delete, Approve, Export, Print, Settings) per role.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetRoleDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Role to Defaults
              </button>
              <button
                type="button"
                onClick={handleSaveRoleMatrix}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20"
              >
                <Save className="w-3.5 h-3.5" />
                Save Permissions
              </button>
            </div>
          </div>

          {/* Role Selector Tabs */}
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => {
              const isSelected = selectedRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    posSound.playClick();
                    setSelectedRole(r.id);
                  }}
                  className={`px-3 py-2 text-xs font-bold rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {r.name}
                </button>
              );
            })}
          </div>

          {/* Permission Matrix Table */}
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 min-w-[200px]">Module</th>
                  {ALL_ACTIONS.map((action) => (
                    <th key={action} className="py-3 px-2 text-center capitalize">
                      {action.replace('_', ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modules.map((m) => {
                  const rolePerms = roleMatrix[selectedRole] || {};
                  const allowedActions = rolePerms[m.id] || [];

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div>{m.name}</div>
                        <span className="text-[10px] text-slate-400 font-mono">{m.id}</span>
                      </td>

                      {ALL_ACTIONS.map((act) => {
                        const isChecked = allowedActions.includes(act);
                        const isSuper = selectedRole === 'SUPER_ADMIN';

                        return (
                          <td key={act} className="py-3 px-2 text-center">
                            <input
                              type="checkbox"
                              disabled={isSuper}
                              checked={isChecked}
                              onChange={() => handleToggleRoleAction(selectedRole, m.id, act)}
                              className="w-4 h-4 accent-emerald-600 cursor-pointer disabled:cursor-not-allowed"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: INDIVIDUAL USER OVERRIDES */}
      {/* ======================================================== */}
      {activeTab === 'overrides' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 lg:p-6 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-900">
              Individual User Permission Overrides
            </h2>
            <p className="text-xs text-slate-500">
              Grant additional permissions (ALLOW) or enforce specific restrictions (DENY).
              <strong> Explicit Deny overrides role allowances.</strong>
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* User Selector Left Column */}
            <div className="lg:col-span-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Select User Account
              </span>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {usersList.map((u) => {
                  const isSelected = selectedUser?.id === u.id;
                  return (
                    <div
                      key={u.id}
                      onClick={() => {
                        posSound.playClick();
                        setSelectedUser(u);
                      }}
                      className={`p-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-emerald-50/70 border-l-4 border-l-emerald-600' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-slate-900">{u.fullName}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {u.role}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">@{u.username}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Overrides Table & Form Right Column */}
            <div className="lg:col-span-8 space-y-6">
              {/* Form to Add Override */}
              <form onSubmit={handleAddOverride} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <span className="text-xs font-bold text-slate-800">
                  Add Permission Override for {selectedUser?.fullName || 'User'}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Target Module</label>
                    <select
                      value={overrideModule}
                      onChange={(e) => setOverrideModule(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {modules.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Action</label>
                    <select
                      value={overrideAction}
                      onChange={(e) => setOverrideAction(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg capitalize"
                    >
                      {ALL_ACTIONS.map((a) => (
                        <option key={a} value={a}>{a.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Override Effect</label>
                    <select
                      value={overrideEffect}
                      onChange={(e) => setOverrideEffect(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-bold"
                    >
                      <option value="ALLOW">ALLOW (Explicit Grant)</option>
                      <option value="DENY">DENY (Explicit Restriction)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Administrative Justification</label>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="e.g. Authorized temporary duty by manager"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Apply Override
                  </button>
                </div>
              </form>

              {/* Current Active Overrides */}
              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Active Overrides for {selectedUser?.fullName} ({userOverrides.length})
                </span>

                {userOverrides.length > 0 ? (
                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                    {userOverrides.map((ovr) => (
                      <div key={ovr.id} className="p-3 flex items-center justify-between bg-white hover:bg-slate-50">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-900">{ovr.moduleId}</span>
                            <span className="text-slate-400">&bull;</span>
                            <span className="text-xs text-slate-600 capitalize">{ovr.action}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                ovr.effect === 'ALLOW'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {ovr.effect}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Reason: {ovr.reason} &bull; Granted by {ovr.grantedBy}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveOverride(ovr.id)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg hover:bg-rose-50"
                          title="Revoke Override"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl text-xs text-slate-400">
                    No individual overrides set. User inherits standard permissions from role <strong>{selectedUser?.role}</strong>.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 4: SECURITY AUDIT LOG */}
      {/* ======================================================== */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 lg:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Authorization & Security Audit Logs
              </h2>
              <p className="text-xs text-slate-500">
                Tamper-evident timeline of module state toggles, permission grants, and access denial events.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                api.getAuthorizationAuditLogs({ limit: 150 }).then((res) => {
                  if (res.success && res.auditLogs) setAuditLogs(res.auditLogs);
                });
              }}
              className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 border border-slate-200"
              title="Refresh Logs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Action Event</th>
                  <th className="py-2.5 px-3">Module</th>
                  <th className="py-2.5 px-3">Result</th>
                  <th className="py-2.5 px-4">Details / Justification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500">
                      {(log.timestamp || '').replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">
                      {log.username || log.userId}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-700">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {log.moduleId || 'SYSTEM'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          log.result === 'SUCCESS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {log.result}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 text-[11px]">
                      {log.reason || log.newValue || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DEPENDENCY IMPACT CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {pendingDisable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Dependency Impact Warning
                </h3>
                <p className="text-xs text-slate-500">
                  Disabling <strong>{pendingDisable.module.name}</strong> will impact dependent modules
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
              <p className="text-xs text-amber-900 font-semibold leading-relaxed">
                The following currently active module(s) depend directly on {pendingDisable.module.name}:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {pendingDisable.dependents.map((dep) => (
                  <span
                    key={dep.id}
                    className="px-2 py-1 rounded-md bg-white border border-amber-300 text-amber-950 font-bold text-xs shadow-sm"
                  >
                    {dep.name}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-amber-800 pt-1">
                Note: Deactivation will restrict user access to {pendingDisable.module.name}. Underlying data in the database will <strong>NOT</strong> be deleted.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDisable(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleToggleModule(pendingDisable.module, true)}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors shadow-md shadow-rose-600/25"
              >
                Confirm & Deactivate (Force)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* STATUS CHANGE HISTORY MODAL */}
      {/* ======================================================== */}
      {historyModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <span>Status History: {historyModule.name}</span>
                </h3>
                <p className="text-xs text-slate-500 font-mono">Module ID: {historyModule.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModule(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {historyLogs.length > 0 ? (
                historyLogs.map((h, i) => (
                  <div key={i} className="py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        {h.previousStatus} &rarr; {h.newStatus}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {(h.timestamp || '').replace('T', ' ').slice(0, 19)}
                      </span>
                    </div>
                    <p className="text-slate-500 text-[11px]">Reason: {h.reason || 'None provided'}</p>
                    <p className="text-slate-400 text-[10px]">Changed by: {h.changedBy}</p>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">
                  No status transition events logged for this module yet.
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setHistoryModule(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
