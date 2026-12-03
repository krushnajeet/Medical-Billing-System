import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Shield, ShieldCheck, Key, Lock, Unlock, Users, User, UserCheck,
  CheckCircle2, XCircle, AlertTriangle, Sliders, Search, Filter,
  RefreshCw, Power, Layers, Eye, EyeOff, Edit3, Trash2, Copy, Plus,
  Save, RotateCcw, Check, X, ChevronRight, HelpCircle, FileText,
  Clock, ShieldAlert, ArrowRight, Settings, Info
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useModules } from '../context/ModuleContext';
import { posSound } from '../utils/sound';
import { MENU_IDS, getMenuName, getSortedMenus } from '../config/kmenu';
import { WINDOW_IDS, WINDOWS, REPORTS, getWindowTitle } from '../config/mmenu';

const STANDARD_ACTIONS = [
  { id: 'view', label: 'View', desc: 'Browse records & lists' },
  { id: 'view_menu', label: 'View Menu', desc: 'See navigation menu item' },
  { id: 'open_window', label: 'Open Window', desc: 'Open module windows & dialogs' },
  { id: 'view_report', label: 'View Report', desc: 'View & open reports' },
  { id: 'add', label: 'Add', desc: 'Create new records' },
  { id: 'edit', label: 'Edit', desc: 'Modify existing records' },
  { id: 'delete', label: 'Delete', desc: 'Remove records' },
  { id: 'search', label: 'Search', desc: 'Query database' },
  { id: 'export', label: 'Export', desc: 'Download CSV / Excel' },
  { id: 'import', label: 'Import', desc: 'Upload CSV / JSON' },
  { id: 'print', label: 'Print', desc: 'Generate thermal & invoices' },
  { id: 'approve', label: 'Approve', desc: 'Approve returns / adjustments' },
  { id: 'cancel', label: 'Cancel', desc: 'Void bills or orders' },
  { id: 'manage_settings', label: 'Manage', desc: 'Configure module rules' },
];

const PROTECTED_SYSTEM_ROLES = ['ADMIN', 'SUPER_ADMIN', 'PHARMACIST', 'CASHIER', 'INVENTORY_MANAGER'];

export default function AccessManagementPage({ initialTab = null, navTs = 0 }) {
  const { user } = useAuth();
  const { refreshModules } = useModules();

  const [activeTab, setActiveTab] = useState(initialTab || 'staff'); // 'staff' | 'roles' | 'modules' | 'features' | 'fields' | 'preview'

  useEffect(() => {
    if (initialTab && ['staff', 'roles', 'modules', 'features', 'fields', 'preview'].includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab, navTs]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Common data
  const [modules, setModules] = useState([]);
  const [roles, setRoles] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [forms, setForms] = useState([]);

  // Tab A: Staff Access State
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [staffOverrides, setStaffOverrides] = useState([]);
  const [staffEffectivePerms, setStaffEffectivePerms] = useState(null);
  const [showAddOverrideModal, setShowAddOverrideModal] = useState(false);
  const [newOverride, setNewOverride] = useState({
    moduleId: 'billing',
    action: 'delete',
    effect: 'DENY',
    reason: ''
  });

  // Tab B: Role Management State
  const [selectedRoleCode, setSelectedRoleCode] = useState('PHARMACIST');
  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);
  const [showDuplicateRoleModal, setShowDuplicateRoleModal] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({
    code: '',
    name: '',
    description: '',
    color: '#059669',
    baseRole: 'CASHIER'
  });

  // Tab C & D: Module Switchboard & Feature Matrix
  const [roleMatrix, setRoleMatrix] = useState({});
  const [matrixDirty, setMatrixDirty] = useState(false);
  const [moduleCategoryFilter, setModuleCategoryFilter] = useState('ALL');
  const [moduleSearch, setModuleSearch] = useState('');

  // Tab E: Form and Field Level Access State
  const [selectedFormCode, setSelectedFormCode] = useState('patient_form');
  const [formDetail, setFormDetail] = useState(null);
  const [fieldPermissions, setFieldPermissions] = useState({});
  const [fieldPermsDirty, setFieldPermsDirty] = useState(false);

  // Tab F: Access Preview State
  const [previewTargetType, setPreviewTargetType] = useState('role'); // 'role' | 'staff'
  const [previewRoleId, setPreviewRoleId] = useState('PHARMACIST');
  const [previewStaffId, setPreviewStaffId] = useState('');

  const notify = (msg, type = 'success') => {
    setNotification({ msg, type });
    if (type === 'success') posSound.playSuccess();
    else posSound.playError();
    setTimeout(() => setNotification(null), 4000);
  };

  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const [resMods, resRoles, resUsers, resForms, resMatrix] = await Promise.all([
        api.getModules(),
        api.getRolesList(),
        api.request ? api.request('/api/staff') : fetch('/api/staff', { headers: { Authorization: `Bearer ${localStorage.getItem('aarogyam_token') || ''}` } }).then(r => r.json()),
        api.getForms(),
        api.getRolePermissionMatrix()
      ]);

      if (resMods?.success) setModules(resMods.modules || []);
      if (resRoles?.success) setRoles(resRoles.roles || []);
      if (resUsers?.success) {
        const uList = resUsers.staff || resUsers.users || [];
        setUsersList(uList);
        if (uList.length > 0 && !selectedStaffId) {
          setSelectedStaffId(uList[0].id);
        }
      }
      if (resForms?.success) {
        setForms(resForms.forms || []);
      }
      if (resMatrix?.success) {
        const mat = {};
        Object.entries(resMatrix.matrix || {}).forEach(([rid, obj]) => {
          mat[rid] = obj.permissions || {};
        });
        setRoleMatrix(mat);
      }
    } catch (err) {
      console.error('Failed to load access management data:', err);
      notify('Failed to load access management data', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedStaffId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load specific staff details & overrides when staff changes
  useEffect(() => {
    if (!selectedStaffId) return;
    const s = usersList.find(u => u.id === selectedStaffId);
    setSelectedStaff(s || null);

    async function loadStaffDetails() {
      try {
        const res = await api.getUserPermissionsBreakdown(selectedStaffId);
        if (res?.success) {
          setStaffOverrides(res.overrides || []);
          setStaffEffectivePerms(res.effectivePermissions || null);
        }
      } catch (err) {
        console.warn('Failed to load user permissions breakdown:', err);
      }
    }
    loadStaffDetails();
  }, [selectedStaffId, usersList]);

  // Load form details and field permissions when form/role changes
  useEffect(() => {
    if (!selectedFormCode || !selectedRoleCode) return;
    async function loadFormAndFields() {
      try {
        const [resDetail, resPerms] = await Promise.all([
          api.getFormDetail(selectedFormCode),
          api.getFieldPermissions(selectedFormCode, selectedRoleCode)
        ]);
        if (resDetail?.success) setFormDetail(resDetail.form);
        const map = {};
        if (resPerms?.success && resPerms.permissions) {
          resPerms.permissions.forEach(p => {
            map[p.fieldKey] = p;
          });
        }
        setFieldPermissions(map);
        setFieldPermsDirty(false);
      } catch (err) {
        console.warn('Failed to load field permissions:', err);
      }
    }
    loadFormAndFields();
  }, [selectedFormCode, selectedRoleCode]);

  // ── Tab A Actions: Staff Access ──
  const handleUpdateStaffRole = async (newRole) => {
    if (!selectedStaff) return;
    try {
      posSound.playClick();
      const res = await api.request(`/api/staff/${selectedStaff.id}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role: newRole })
      });
      if (res?.success) {
        notify(`Role updated to ${newRole} for ${selectedStaff.fullName}`);
        setUsersList(prev => prev.map(u => u.id === selectedStaff.id ? { ...u, role: newRole } : u));
        setSelectedStaff(prev => ({ ...prev, role: newRole }));
      }
    } catch (err) {
      notify(err.message || 'Failed to update staff role', 'error');
    }
  };

  const handleToggleStaffStatus = async () => {
    if (!selectedStaff) return;
    const nextStatus = selectedStaff.isActive ? 'SUSPENDED' : 'ACTIVE';
    try {
      posSound.playClick();
      const res = await api.request(`/api/staff/${selectedStaff.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus })
      });
      if (res?.success) {
        const isNowActive = nextStatus === 'ACTIVE';
        notify(`Account for ${selectedStaff.fullName} is now ${nextStatus}`);
        setUsersList(prev => prev.map(u => u.id === selectedStaff.id ? { ...u, isActive: isNowActive } : u));
        setSelectedStaff(prev => ({ ...prev, isActive: isNowActive }));
      }
    } catch (err) {
      notify(err.message || 'Failed to update staff status', 'error');
    }
  };

  const handleAddOverride = async (e) => {
    e.preventDefault();
    if (!selectedStaff) return;
    try {
      posSound.playClick();
      const res = await api.setUserOverride(selectedStaff.id, newOverride);
      if (res?.success) {
        notify(`Override added: ${newOverride.effect} ${newOverride.action} on ${newOverride.moduleId}`);
        setShowAddOverrideModal(false);
        setNewOverride({ moduleId: 'billing', action: 'delete', effect: 'DENY', reason: '' });
        // Refresh breakdown
        const updated = await api.getUserPermissionsBreakdown(selectedStaff.id);
        if (updated?.success) {
          setStaffOverrides(updated.overrides || []);
          setStaffEffectivePerms(updated.effectivePermissions || null);
        }
      }
    } catch (err) {
      notify(err.message || 'Failed to create override', 'error');
    }
  };

  const handleRemoveOverride = async (overrideId) => {
    if (!selectedStaff) return;
    try {
      posSound.playClick();
      const res = await api.removeUserOverride(selectedStaff.id, overrideId);
      if (res?.success) {
        notify('User override removed');
        const updated = await api.getUserPermissionsBreakdown(selectedStaff.id);
        if (updated?.success) {
          setStaffOverrides(updated.overrides || []);
          setStaffEffectivePerms(updated.effectivePermissions || null);
        }
      }
    } catch (err) {
      notify(err.message || 'Failed to remove override', 'error');
    }
  };

  // ── Tab B Actions: Role Management ──
  const handleCreateRole = async (e) => {
    e.preventDefault();
    if (!newRoleForm.code.trim() || !newRoleForm.name.trim()) return;
    try {
      posSound.playClick();
      const payload = {
        id: newRoleForm.code.toUpperCase().trim().replace(/\\s+/g, '_'),
        name: newRoleForm.name.trim(),
        description: newRoleForm.description.trim(),
        color: newRoleForm.color,
        isCustom: true
      };
      const res = await api.createRole(payload);
      if (res?.success) {
        notify(`Role ${payload.name} created successfully`);
        setShowCreateRoleModal(false);
        setNewRoleForm({ code: '', name: '', description: '', color: '#059669', baseRole: 'CASHIER' });
        loadInitialData();
      }
    } catch (err) {
      notify(err.message || 'Failed to create role', 'error');
    }
  };

  const handleDuplicateRole = async (e) => {
    e.preventDefault();
    if (!newRoleForm.code.trim() || !newRoleForm.name.trim()) return;
    try {
      posSound.playClick();
      const res = await api.duplicateRole(selectedRoleCode, {
        newRoleId: newRoleForm.code.toUpperCase().trim().replace(/\\s+/g, '_'),
        newRoleName: newRoleForm.name.trim(),
        description: newRoleForm.description.trim()
      });
      if (res?.success) {
        notify(`Role duplicated into ${newRoleForm.name}`);
        setShowDuplicateRoleModal(false);
        loadInitialData();
      }
    } catch (err) {
      notify(err.message || 'Failed to duplicate role', 'error');
    }
  };

  const handleDeleteRole = async (roleId) => {
    if (PROTECTED_SYSTEM_ROLES.includes(roleId.toUpperCase())) {
      notify('System protected roles cannot be deleted', 'error');
      return;
    }
    if (!window.confirm(`Delete custom role '${roleId}'? Staff with this role must be reassigned.`)) return;
    try {
      posSound.playClick();
      const res = await api.deleteRole(roleId);
      if (res?.success) {
        notify(`Role ${roleId} deleted`);
        loadInitialData();
      }
    } catch (err) {
      notify(err.message || 'Failed to delete role', 'error');
    }
  };

  // ── Tab C Actions: Module ON/OFF ──
  const handleToggleModuleStatus = async (mod) => {
    const nextState = !mod.isEnabled;
    try {
      posSound.playClick();
      const res = await api.updateModuleStatus(mod.id, {
        isEnabled: nextState,
        reason: `Admin toggle via Access Management`
      });
      if (res?.success) {
        notify(`Module '${mod.name}' is now ${nextState ? 'ENABLED (ON)' : 'DISABLED (OFF)'}`);
        setModules(prev => prev.map(m => m.id === mod.id ? { ...m, isEnabled: nextState } : m));
        refreshModules && refreshModules();
      }
    } catch (err) {
      notify(err.message || 'Failed to change module state', 'error');
    }
  };

  // ── Tab D Actions: Feature Matrix ──
  const handleToggleMatrixAction = (roleId, moduleId, action) => {
    posSound.playClick();
    setRoleMatrix(prev => {
      const currentRole = prev[roleId] || {};
      const currentActions = currentRole[moduleId] || [];
      const hasAction = currentActions.includes(action);
      const nextActions = hasAction
        ? currentActions.filter(a => a !== action)
        : [...currentActions, action];

      return {
        ...prev,
        [roleId]: {
          ...currentRole,
          [moduleId]: nextActions
        }
      };
    });
    setMatrixDirty(true);
  };

  const handleSaveRoleMatrix = async () => {
    try {
      posSound.playClick();
      const rolePerms = roleMatrix[selectedRoleCode] || {};
      const res = await api.updateRolePermissionsBulk(selectedRoleCode, rolePerms);
      if (res?.success) {
        notify(`Feature permissions saved for role: ${selectedRoleCode}`);
        setMatrixDirty(false);
      }
    } catch (err) {
      notify(err.message || 'Failed to save feature permissions', 'error');
    }
  };

  // ── Tab E Actions: Form & Field-Level Access ──
  const handleFieldPermToggle = (fieldKey, prop) => {
    posSound.playClick();
    setFieldPermissions(prev => {
      const cur = prev[fieldKey] || {
        fieldKey,
        canView: true,
        canAdd: true,
        canEdit: true,
        isRequired: false,
        isReadOnly: false,
        isMasked: false
      };
      return {
        ...prev,
        [fieldKey]: {
          ...cur,
          [prop]: !cur[prop]
        }
      };
    });
    setFieldPermsDirty(true);
  };

  const handleSaveFieldPerms = async () => {
    try {
      posSound.playClick();
      const permsArray = Object.values(fieldPermissions);
      const res = await api.saveFieldPermissions(selectedFormCode, {
        roleId: selectedRoleCode,
        permissions: permsArray
      });
      if (res?.success) {
        notify(`Field-level permissions saved for form '${selectedFormCode}' and role '${selectedRoleCode}'`);
        setFieldPermsDirty(false);
      }
    } catch (err) {
      notify(err.message || 'Failed to save field permissions', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-slate-500">
        <Clock className="w-8 h-8 text-emerald-600 animate-spin mb-3" />
        <p className="text-sm font-bold">Loading Access &amp; Permission Systems...</p>
      </div>
    );
  }

  // Filter modules for switchboard / matrix
  const filteredModules = modules.filter(m => {
    if (moduleCategoryFilter !== 'ALL' && m.category !== moduleCategoryFilter) return false;
    if (moduleSearch.trim()) {
      const q = moduleSearch.toLowerCase();
      return m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-50 animate-fade-in" style={{ maxHeight: 'calc(100vh - 64px)' }}>
      {/* Top Banner & Title */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                {getMenuName(MENU_IDS.ACCESS_MANAGEMENT, 'Access Management')} &amp; RBAC
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase font-mono">
                Dedicated Control
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Multi-level governance: staff accounts, roles, module ON/OFF, action features, field security &amp; preview.
            </p>
          </div>
        </div>

        {/* Global Tab Bar */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => { posSound.playClick(); setActiveTab('staff'); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'staff' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5 text-blue-600" />
            <span>Staff Access</span>
          </button>

          <button
            onClick={() => { posSound.playClick(); setActiveTab('roles'); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'roles' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Key className="w-3.5 h-3.5 text-purple-600" />
            <span>Role Management</span>
          </button>

          <button
            onClick={() => { posSound.playClick(); setActiveTab('modules'); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'modules' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Power className="w-3.5 h-3.5 text-emerald-600" />
            <span>Module ON/OFF</span>
          </button>

          <button
            onClick={() => { posSound.playClick(); setActiveTab('features'); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'features' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-indigo-600" />
            <span>Feature Permissions</span>
          </button>

          <button
            onClick={() => { posSound.playClick(); setActiveTab('fields'); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'fields' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-amber-600" />
            <span>Field-Level Access</span>
          </button>

          <button
            onClick={() => { posSound.playClick(); setActiveTab('preview'); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="w-3.5 h-3.5 text-teal-600" />
            <span>Access Preview</span>
          </button>
        </div>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div className={`mx-6 mt-4 p-3.5 rounded-xl flex items-center gap-3 text-xs font-bold animate-fade-in ${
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

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto space-y-6">

          {/* ══════════════════════════════════════════════════════════════════
              TAB A: STAFF ACCESS & OVERRIDES
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              {/* Staff Member Selector Bar */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <label className="text-xs font-black text-slate-900 block">Select Staff Member</label>
                    <select
                      value={selectedStaffId}
                      onChange={(e) => setSelectedStaffId(e.target.value)}
                      className="mt-1 px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none"
                    >
                      {usersList.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName || u.username} ({u.role}) — {u.isActive ? 'Active' : 'Suspended'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedStaff && (
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-[11px] text-slate-400 block font-medium">Assigned Role</span>
                      <select
                        value={selectedStaff.role}
                        onChange={(e) => handleUpdateStaffRole(e.target.value)}
                        className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-300 bg-white"
                      >
                        {roles.map((r) => (
                          <option key={r.id || r.code} value={r.id || r.code}>
                            {r.name || r.id}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="text-right">
                      <span className="text-[11px] text-slate-400 block font-medium">Account Access</span>
                      <button
                        type="button"
                        onClick={handleToggleStaffStatus}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition flex items-center gap-1.5 ${
                          selectedStaff.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{selectedStaff.isActive ? 'ACTIVE' : 'SUSPENDED'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {selectedStaff && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left Column: Staff Profile & Summary */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                      <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white font-black text-base flex items-center justify-center uppercase">
                        {selectedStaff.fullName?.charAt(0) || selectedStaff.username?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-slate-900 text-sm">{selectedStaff.fullName || selectedStaff.username}</h4>
                        <p className="text-xs text-slate-400">@{selectedStaff.username}</p>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-50">
                        <span className="text-slate-400">Staff ID</span>
                        <span className="font-mono font-bold text-slate-700">{selectedStaff.id}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-50">
                        <span className="text-slate-400">Mobile Phone</span>
                        <span className="font-medium text-slate-800">{selectedStaff.phone || '—'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-50">
                        <span className="text-slate-400">Email</span>
                        <span className="font-medium text-slate-800">{selectedStaff.email || '—'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-50">
                        <span className="text-slate-400">Effective Role</span>
                        <span className="font-bold text-indigo-600">{selectedStaff.role}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Login Status</span>
                        <span className={`font-bold ${selectedStaff.isActive ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {selectedStaff.isActive ? 'Permitted' : 'Access Denied'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Individual Permission Overrides */}
                  <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="font-extrabold text-slate-900 text-sm">Individual Permission Overrides</h4>
                        <p className="text-[11px] text-slate-400">
                          Specific grants or denials that take precedence over the staff member's inherited role.
                        </p>
                      </div>
                      <button
                        onClick={() => setShowAddOverrideModal(true)}
                        className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition flex items-center gap-1.5 shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Override</span>
                      </button>
                    </div>

                    {staffOverrides.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                        No specific overrides. This user strictly inherits permissions from role: <strong>{selectedStaff.role}</strong>.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase text-[10px]">
                              <th className="py-2 px-3">Module</th>
                              <th className="py-2 px-3">Action</th>
                              <th className="py-2 px-3">Effect</th>
                              <th className="py-2 px-3">Reason</th>
                              <th className="py-2 px-3 text-right">Remove</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {staffOverrides.map((ov) => (
                              <tr key={ov.id} className="hover:bg-slate-50 transition">
                                <td className="py-2.5 px-3 font-bold text-slate-800 uppercase">{ov.moduleId}</td>
                                <td className="py-2.5 px-3 font-mono text-slate-600">{ov.action}</td>
                                <td className="py-2.5 px-3">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    ov.effect === 'GRANT'
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                      : 'bg-rose-100 text-rose-800 border border-rose-300'
                                  }`}>
                                    {ov.effect}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-slate-500 text-[11px]">{ov.reason || '—'}</td>
                                <td className="py-2.5 px-3 text-right">
                                  <button
                                    onClick={() => handleRemoveOverride(ov.id)}
                                    className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB B: ROLE MANAGEMENT
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'roles' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Application Roles Directory</h3>
                  <p className="text-xs text-slate-500">
                    Define custom access profiles, manage system roles, and duplicate templates safely.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowDuplicateRoleModal(true)}
                    className="px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition flex items-center gap-1.5 shadow-2xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate Role</span>
                  </button>
                  <button
                    onClick={() => setShowCreateRoleModal(true)}
                    className="px-4 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition flex items-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Custom Role</span>
                  </button>
                </div>
              </div>

              {/* Roles Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {roles.map((r) => {
                  const roleId = r.id || r.code;
                  const isProtected = PROTECTED_SYSTEM_ROLES.includes(roleId.toUpperCase());
                  const isSelected = selectedRoleCode === roleId;
                  const staffCount = usersList.filter(u => u.role?.toUpperCase() === roleId.toUpperCase()).length;

                  return (
                    <div
                      key={roleId}
                      onClick={() => { posSound.playClick(); setSelectedRoleCode(roleId); }}
                      className={`p-5 rounded-2xl border transition cursor-pointer relative bg-white ${
                        isSelected
                          ? 'border-purple-600 ring-2 ring-purple-100 shadow-md'
                          : 'border-slate-200 hover:border-slate-300 hover:shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span
                          className="px-2.5 py-1 rounded-lg text-xs font-black uppercase text-white shadow-2xs"
                          style={{ backgroundColor: r.color || '#6366f1' }}
                        >
                          {r.name || roleId}
                        </span>
                        {isProtected ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200" title="System protected role">
                            SYSTEM
                          </span>
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeleteRole(roleId); }}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                            title="Delete custom role"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 line-clamp-2 mb-3 min-h-[32px]">
                        {r.description || 'Standard access role configured for medical store operations.'}
                      </p>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                        <span className="text-slate-400 font-medium">Assigned Staff</span>
                        <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-full">
                          {staffCount} {staffCount === 1 ? 'user' : 'users'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Selected Role Quick Switch to Feature Permissions */}
              <div className="bg-purple-50 border border-purple-200 p-4 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Key className="w-5 h-5 text-purple-600" />
                  <div>
                    <span className="text-xs font-bold text-purple-900 block">
                      Currently viewing permissions for: <strong>{selectedRoleCode}</strong>
                    </span>
                    <span className="text-[11px] text-purple-700">
                      Configure granular action permissions across all modules in the Feature Permissions tab.
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => { posSound.playClick(); setActiveTab('features'); }}
                  className="px-3.5 py-1.5 text-xs font-bold text-purple-900 bg-white hover:bg-purple-100 border border-purple-300 rounded-lg transition"
                >
                  Edit Permissions Matrix →
                </button>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB C: MODULE ACCESS SWITCHBOARD
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'modules' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Module Activation Switchboard</h3>
                  <p className="text-xs text-slate-500">
                    Master ON/OFF switches for all 24 application modules. Turning a module OFF immediately disables it for all staff.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search modules..."
                      value={moduleSearch}
                      onChange={(e) => setModuleSearch(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <select
                    value={moduleCategoryFilter}
                    onChange={(e) => setModuleCategoryFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:outline-none"
                  >
                    <option value="ALL">All Categories</option>
                    <option value="Core POS">Core POS</option>
                    <option value="Inventory">Inventory</option>
                    <option value="Parties & CRM">Parties & CRM</option>
                    <option value="Returns & Credit">Returns & Credit</option>
                    <option value="Finance & Accounts">Finance & Accounts</option>
                    <option value="Governance & System">Governance & System</option>
                  </select>
                </div>
              </div>

              {/* Module Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredModules.map((mod) => (
                  <div
                    key={mod.id}
                    className={`p-5 rounded-2xl border transition bg-white ${
                      mod.isEnabled ? 'border-slate-200 shadow-xs' : 'border-rose-200 bg-rose-50/20 opacity-80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold ${
                          mod.isEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
                        }`}>
                          <Power className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-extrabold text-slate-900 text-sm leading-none">{mod.name}</h4>
                          <span className="text-[10px] text-slate-400 font-mono mt-1 block">ID: {mod.id}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleModuleStatus(mod)}
                        className={`px-3 py-1 text-xs font-black rounded-full border transition flex items-center gap-1.5 ${
                          mod.isEnabled
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        <span>{mod.isEnabled ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>

                    <p className="text-xs text-slate-500 line-clamp-2 my-2 min-h-[32px]">
                      {mod.description || 'Application module for pharmacy operations and transaction processing.'}
                    </p>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                        {mod.category}
                      </span>
                      {mod.dependencies?.length > 0 && (
                        <span className="text-slate-400 text-[10px]">
                          Depends on: {mod.dependencies.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB D: FEATURE-LEVEL PERMISSIONS MATRIX
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'features' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Feature-Level Permission Matrix</h3>
                  <p className="text-xs text-slate-500">
                    Assign exact allowed actions (View, Add, Edit, Delete, Export, Print, Approve) per module for each role.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">Target Role:</span>
                    <select
                      value={selectedRoleCode}
                      onChange={(e) => setSelectedRoleCode(e.target.value)}
                      className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                    >
                      {roles.map(r => (
                        <option key={r.id || r.code} value={r.id || r.code}>
                          {r.name || r.id}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={handleSaveRoleMatrix}
                    disabled={!matrixDirty}
                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 rounded-xl transition flex items-center gap-1.5 shadow-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </button>
                </div>
              </div>

              {/* Action Matrix Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                        <th className="py-3 px-4 min-w-[180px]">Application Module</th>
                        {STANDARD_ACTIONS.map(act => (
                          <th key={act.id} className="py-3 px-2.5 text-center min-w-[70px]" title={act.desc}>
                            {act.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {modules.map((m) => {
                        const curPerms = roleMatrix[selectedRoleCode]?.[m.id] || [];
                        const isModOff = !m.isEnabled;

                        return (
                          <tr key={m.id} className={`hover:bg-slate-50 transition ${isModOff ? 'bg-slate-50/50' : ''}`}>
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{m.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{m.id}</div>
                            </td>

                            {STANDARD_ACTIONS.map(act => {
                              const checked = curPerms.includes(act.id);
                              return (
                                <td key={act.id} className="py-3 px-2.5 text-center">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={isModOff}
                                    onChange={() => handleToggleMatrixAction(selectedRoleCode, m.id, act.id)}
                                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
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
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB E: FORM & FIELD-LEVEL ACCESS
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'fields' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Field-Level Access &amp; Data Security</h3>
                  <p className="text-xs text-slate-500">
                    Control which specific fields within forms a staff role can view, enter, edit, or mask for privacy.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">Form:</span>
                    <select
                      value={selectedFormCode}
                      onChange={(e) => setSelectedFormCode(e.target.value)}
                      className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50"
                    >
                      {forms.map(f => (
                        <option key={f.formCode} value={f.formCode}>{f.formName}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">Role:</span>
                    <select
                      value={selectedRoleCode}
                      onChange={(e) => setSelectedRoleCode(e.target.value)}
                      className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50"
                    >
                      {roles.map(r => (
                        <option key={r.id || r.code} value={r.id || r.code}>{r.name || r.id}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={handleSaveFieldPerms}
                    disabled={!fieldPermsDirty}
                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 rounded-xl transition flex items-center gap-1.5 shadow-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Field Rules</span>
                  </button>
                </div>
              </div>

              {/* Form Fields Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {!formDetail || !formDetail.fields || formDetail.fields.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-400">
                    No fields found for selected form.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                          <th className="py-3 px-4">Field Label &amp; Key</th>
                          <th className="py-3 px-3">Type</th>
                          <th className="py-3 px-3 text-center">Can View</th>
                          <th className="py-3 px-3 text-center">Can Add</th>
                          <th className="py-3 px-3 text-center">Can Edit</th>
                          <th className="py-3 px-3 text-center">Required</th>
                          <th className="py-3 px-3 text-center">Read-Only</th>
                          <th className="py-3 px-3 text-center">Masked</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {formDetail.fields.map(f => {
                          const p = fieldPermissions[f.fieldKey] || {
                            canView: f.isVisible ?? true,
                            canAdd: true,
                            canEdit: !(f.isReadOnly),
                            isRequired: f.isRequired ?? false,
                            isReadOnly: f.isReadOnly ?? false,
                            isMasked: false
                          };

                          return (
                            <tr key={f.fieldKey} className="hover:bg-slate-50 transition">
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900">{f.fieldLabel}</div>
                                <div className="text-[10px] text-slate-400 font-mono">{f.fieldKey}</div>
                              </td>
                              <td className="py-3 px-3 text-slate-500 text-[11px] font-mono">
                                {f.fieldType}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(p.canView)}
                                  onChange={() => handleFieldPermToggle(f.fieldKey, 'canView')}
                                  className="w-4 h-4 text-emerald-600 rounded border-slate-300"
                                />
                              </td>
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(p.canAdd)}
                                  onChange={() => handleFieldPermToggle(f.fieldKey, 'canAdd')}
                                  className="w-4 h-4 text-emerald-600 rounded border-slate-300"
                                />
                              </td>
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(p.canEdit)}
                                  onChange={() => handleFieldPermToggle(f.fieldKey, 'canEdit')}
                                  className="w-4 h-4 text-emerald-600 rounded border-slate-300"
                                />
                              </td>
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(p.isRequired)}
                                  onChange={() => handleFieldPermToggle(f.fieldKey, 'isRequired')}
                                  className="w-4 h-4 text-amber-600 rounded border-slate-300"
                                />
                              </td>
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(p.isReadOnly)}
                                  onChange={() => handleFieldPermToggle(f.fieldKey, 'isReadOnly')}
                                  className="w-4 h-4 text-blue-600 rounded border-slate-300"
                                />
                              </td>
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={Boolean(p.isMasked)}
                                  onChange={() => handleFieldPermToggle(f.fieldKey, 'isMasked')}
                                  className="w-4 h-4 text-purple-600 rounded border-slate-300"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB F: ACCESS PREVIEW & SIMULATION
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'preview' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Effective Access Preview &amp; Audit</h3>
                  <p className="text-xs text-slate-500">
                    Simulate and verify what a specific role or staff member will actually see and be permitted to do.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold">
                    <button
                      onClick={() => setPreviewTargetType('role')}
                      className={`px-3 py-1 rounded-lg transition ${previewTargetType === 'role' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}
                    >
                      By Role
                    </button>
                    <button
                      onClick={() => setPreviewTargetType('staff')}
                      className={`px-3 py-1 rounded-lg transition ${previewTargetType === 'staff' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}
                    >
                      By Staff Member
                    </button>
                  </div>

                  {previewTargetType === 'role' ? (
                    <select
                      value={previewRoleId}
                      onChange={(e) => setPreviewRoleId(e.target.value)}
                      className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50"
                    >
                      {roles.map(r => (
                        <option key={r.id || r.code} value={r.id || r.code}>{r.name || r.id}</option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={previewStaffId || (usersList[0]?.id || '')}
                      onChange={(e) => setPreviewStaffId(e.target.value)}
                      className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50"
                    >
                      {usersList.map(u => (
                        <option key={u.id} value={u.id}>{u.fullName || u.username} ({u.role})</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Simulation Results Grid */}
              {(() => {
                const effectiveRole = (
                  previewTargetType === 'role'
                    ? previewRoleId
                    : (usersList.find(u => u.id === (previewStaffId || usersList[0]?.id))?.role || 'CASHIER')
                ).toUpperCase().trim();
                const isAdminRole = effectiveRole === 'ADMIN' || effectiveRole === 'SUPER_ADMIN';
                const modEnabledMap = Object.fromEntries(modules.map(m => [m.id, Boolean(m.isEnabled)]));
                const roleHasPerm = (modId, act = 'view') => {
                  if (!modId) return true;
                  if (modEnabledMap[modId] === false) return false;
                  if (isAdminRole) return true;
                  const acts = roleMatrix[effectiveRole]?.[modId] || [];
                  return acts.includes(act) || acts.includes('all');
                };

                const visibleMenusPreview = getSortedMenus({ includeDisabled: false }).filter(
                  (menu) => roleHasPerm(menu.moduleId, menu.requiredPermission || 'view')
                );
                const visibleWindowsPreview = WINDOWS.filter(
                  (w) => w.enabled !== false && roleHasPerm(w.moduleId, w.requiredPermission || 'view')
                );
                const visibleReportsPreview = REPORTS.filter(
                  (r) => r.enabled !== false && (roleHasPerm(r.moduleId, r.requiredPermission || 'view') || roleHasPerm('reports', 'view'))
                );

                return (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Simulated Sidebar Menu (from kmenu.jsx) */}
                      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-400">
                          Simulated Sidebar Menus ({visibleMenusPreview.length})
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Exact navigation items from kmenu.jsx visible in the sidebar:
                        </p>

                        <div className="space-y-1.5 pt-2 max-h-96 overflow-y-auto">
                          {visibleMenusPreview.map((menu) => (
                            <div key={menu.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-800">{menu.name}</span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                VISIBLE
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Permitted Windows (from mmenu.jsx) */}
                      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-400">
                          Permitted Windows ({visibleWindowsPreview.length})
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Windows, modals &amp; dialogs from mmenu.jsx allowed to open:
                        </p>

                        <div className="space-y-1.5 pt-2 max-h-96 overflow-y-auto">
                          {visibleWindowsPreview.map((win) => (
                            <div key={win.id} className="p-2 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                              <div>
                                <div className="font-bold text-slate-800">{win.name}</div>
                                <div className="text-[10px] text-slate-400">{win.category}</div>
                              </div>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {win.requiredPermission || 'view'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Permitted Reports (from mmenu.jsx) */}
                      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-400">
                          Permitted Reports ({visibleReportsPreview.length})
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Reports from mmenu.jsx accessible to this role/staff:
                        </p>

                        <div className="space-y-1.5 pt-2 max-h-96 overflow-y-auto">
                          {visibleReportsPreview.map((rep) => (
                            <div key={rep.id} className="p-2 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                              <div>
                                <div className="font-bold text-slate-800">{rep.name}</div>
                                <div className="text-[10px] text-slate-400">{rep.category}</div>
                              </div>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                                ALLOWED
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Simulated Capabilities & Action Rules */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                      <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-400">
                        Effective Action Capabilities Breakdown
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                        {modules.map((m) => {
                          const rolePerms = roleMatrix[effectiveRole]?.[m.id] || [];
                          const isPermitted = m.isEnabled && (rolePerms.length > 0 || isAdminRole);

                          return (
                            <div key={m.id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/50 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-900 text-xs">{m.name}</span>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  isPermitted ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                }`}>
                                  {isPermitted ? 'AUTHORIZED' : 'RESTRICTED'}
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-1">
                                {STANDARD_ACTIONS.map(act => {
                                  const basePerm = act.id === 'view_menu' || act.id === 'open_window' || act.id === 'view_report'
                                    ? rolePerms.includes('view') || rolePerms.includes(act.id)
                                    : rolePerms.includes(act.id);
                                  const allowed = isPermitted && (basePerm || isAdminRole);
                                  return (
                                    <span
                                      key={act.id}
                                      className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                                        allowed
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          : 'bg-slate-100 text-slate-400 line-through'
                                      }`}
                                    >
                                      {act.label}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

        </div>
      </div>

      {/* Add Override Modal */}
      {showAddOverrideModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Add Permission Override</h3>
              <button onClick={() => setShowAddOverrideModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddOverride} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Module</label>
                <select
                  value={newOverride.moduleId}
                  onChange={(e) => setNewOverride(prev => ({ ...prev, moduleId: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                >
                  {modules.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.id})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Action / Menu / Window / Report</label>
                <select
                  value={newOverride.action}
                  onChange={(e) => setNewOverride(prev => ({ ...prev, action: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                >
                  <optgroup label="Standard Module Actions">
                    {STANDARD_ACTIONS.map(a => (
                      <option key={a.id} value={a.id}>{a.label} ({a.id})</option>
                    ))}
                  </optgroup>
                  <optgroup label="Specific Menus (kmenu.jsx)">
                    {getSortedMenus().filter(m => m.moduleId === newOverride.moduleId).map(m => (
                      <option key={m.id} value={`menu:${m.id}`}>Menu: {m.name}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Specific Windows (mmenu.jsx)">
                    {WINDOWS.filter(w => w.moduleId === newOverride.moduleId).map(w => (
                      <option key={w.id} value={`window:${w.id}`}>Window: {w.name}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Specific Reports (mmenu.jsx)">
                    {REPORTS.filter(r => r.moduleId === newOverride.moduleId || newOverride.moduleId === 'reports').map(r => (
                      <option key={r.id} value={`report:${r.id}`}>Report: {r.name}</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Effect</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="overrideEffect"
                      value="ALLOW"
                      checked={newOverride.effect === 'ALLOW'}
                      onChange={() => setNewOverride(prev => ({ ...prev, effect: 'ALLOW' }))}
                    />
                    <span className="font-bold text-emerald-700">ALLOW (Explicit Grant)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="overrideEffect"
                      value="DENY"
                      checked={newOverride.effect === 'DENY'}
                      onChange={() => setNewOverride(prev => ({ ...prev, effect: 'DENY' }))}
                    />
                    <span className="font-bold text-rose-700">DENY (Explicit Block)</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason / Authorization Note</label>
                <input
                  type="text"
                  placeholder="e.g. Authorized by Store Manager"
                  value={newOverride.reason}
                  onChange={(e) => setNewOverride(prev => ({ ...prev, reason: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddOverrideModal(false)}
                  className="px-3 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl font-bold"
                >
                  Add Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Custom Role Modal */}
      {showCreateRoleModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Create Custom Role</h3>
              <button onClick={() => setShowCreateRoleModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRole} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Role Unique Code</label>
                <input
                  type="text"
                  placeholder="e.g. SENIOR_PHARMACIST"
                  value={newRoleForm.code}
                  onChange={(e) => setNewRoleForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Role Display Name</label>
                <input
                  type="text"
                  placeholder="e.g. Senior Pharmacist"
                  value={newRoleForm.name}
                  onChange={(e) => setNewRoleForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  placeholder="Role responsibilities and operational authority"
                  value={newRoleForm.description}
                  onChange={(e) => setNewRoleForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Badge Color</label>
                <input
                  type="color"
                  value={newRoleForm.color}
                  onChange={(e) => setNewRoleForm(prev => ({ ...prev, color: e.target.value }))}
                  className="w-16 h-8 p-0 border-0 rounded cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateRoleModal(false)}
                  className="px-3 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-white bg-purple-600 hover:bg-purple-700 rounded-xl font-bold"
                >
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Duplicate Role Modal */}
      {showDuplicateRoleModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Duplicate Role: {selectedRoleCode}</h3>
              <button onClick={() => setShowDuplicateRoleModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDuplicateRole} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">New Role Code</label>
                <input
                  type="text"
                  placeholder="e.g. PHARMACIST_ASSISTANT"
                  value={newRoleForm.code}
                  onChange={(e) => setNewRoleForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">New Role Name</label>
                <input
                  type="text"
                  placeholder="e.g. Pharmacist Assistant"
                  value={newRoleForm.name}
                  onChange={(e) => setNewRoleForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={newRoleForm.description}
                  onChange={(e) => setNewRoleForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDuplicateRoleModal(false)}
                  className="px-3 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl font-bold"
                >
                  Clone Permissions &amp; Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
