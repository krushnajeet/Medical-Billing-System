import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ShieldCheck, Key, User, CheckCircle2, AlertTriangle, Sliders, Search,
  RefreshCw, Power, Layers, Eye, Trash2, Copy, Plus, Save, X, ShieldAlert
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useModules } from '../context/ModuleContext';
import { posSound } from '../utils/sound';
import { MENU_IDS, getMenuName, getSortedMenus } from '../config/kmenu';
import { WINDOWS, REPORTS } from '../config/mmenu';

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

const ALL_ACTION_IDS = STANDARD_ACTIONS.map((a) => a.id);
const EMPTY_ACTIONS = [];
const PROTECTED_SYSTEM_ROLES = ['ADMIN', 'SUPER_ADMIN', 'PHARMACIST', 'CASHIER', 'INVENTORY_MANAGER'];

// ── Lightweight Section Skeletons ────────────────────────────────────────────
function SectionSkeleton({ rows = 4 }) {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 animate-pulse">
      <div className="h-5 w-48 bg-slate-200 rounded-lg" />
      <div className="h-3 w-72 bg-slate-100 rounded-lg" />
      <div className="space-y-2 pt-2">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-10 bg-slate-100 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

// ── Memoized Row for Feature Permissions Matrix (avoids 336+ checkbox rerenders)
const MatrixModuleRow = React.memo(function MatrixModuleRow({
  mod,
  roleId,
  moduleActions,
  onToggleAction,
  onSelectAllRow,
  onClearRow
}) {
  const isModOff = !mod.isEnabled;
  const actionSet = useMemo(() => new Set(moduleActions || EMPTY_ACTIONS), [moduleActions]);

  return (
    <tr className={`hover:bg-slate-50 transition ${isModOff ? 'bg-slate-50/50 opacity-70' : ''}`}>
      <td className="py-3 px-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-bold text-slate-900">{mod.name}</div>
            <div className="text-[10px] text-slate-400 font-mono">{mod.id}</div>
          </div>
          {!isModOff && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectAllRow(roleId, mod.id)}
                className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold"
                title="Select all actions for this module"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => onClearRow(roleId, mod.id)}
                className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
                title="Clear all actions for this module"
              >
                None
              </button>
            </div>
          )}
        </div>
      </td>

      {STANDARD_ACTIONS.map((act) => {
        const checked = actionSet.has(act.id);
        return (
          <td key={act.id} className="py-3 px-2.5 text-center">
            <input
              type="checkbox"
              checked={checked}
              disabled={isModOff}
              onChange={() => onToggleAction(roleId, mod.id, act.id)}
              className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            />
          </td>
        );
      })}
    </tr>
  );
});

// ── Memoized Row for Field-Level Access Table ────────────────────────────────
const FieldPermissionRow = React.memo(function FieldPermissionRow({ field, perm, onToggleFieldProp }) {
  return (
    <tr className="hover:bg-slate-50 transition">
      <td className="py-3 px-4">
        <div className="font-bold text-slate-900">{field.fieldLabel}</div>
        <div className="text-[10px] text-slate-400 font-mono">{field.fieldKey}</div>
      </td>
      <td className="py-3 px-3 text-slate-500 text-[11px] font-mono">
        {field.fieldType}
      </td>
      <td className="py-3 px-3 text-center">
        <input
          type="checkbox"
          checked={Boolean(perm.canView)}
          onChange={() => onToggleFieldProp(field.fieldKey, 'canView')}
          className="w-4 h-4 text-emerald-600 rounded border-slate-300 cursor-pointer"
        />
      </td>
      <td className="py-3 px-3 text-center">
        <input
          type="checkbox"
          checked={Boolean(perm.canAdd)}
          onChange={() => onToggleFieldProp(field.fieldKey, 'canAdd')}
          className="w-4 h-4 text-emerald-600 rounded border-slate-300 cursor-pointer"
        />
      </td>
      <td className="py-3 px-3 text-center">
        <input
          type="checkbox"
          checked={Boolean(perm.canEdit)}
          onChange={() => onToggleFieldProp(field.fieldKey, 'canEdit')}
          className="w-4 h-4 text-emerald-600 rounded border-slate-300 cursor-pointer"
        />
      </td>
      <td className="py-3 px-3 text-center">
        <input
          type="checkbox"
          checked={Boolean(perm.isRequired)}
          onChange={() => onToggleFieldProp(field.fieldKey, 'isRequired')}
          className="w-4 h-4 text-amber-600 rounded border-slate-300 cursor-pointer"
        />
      </td>
      <td className="py-3 px-3 text-center">
        <input
          type="checkbox"
          checked={Boolean(perm.isReadOnly)}
          onChange={() => onToggleFieldProp(field.fieldKey, 'isReadOnly')}
          className="w-4 h-4 text-blue-600 rounded border-slate-300 cursor-pointer"
        />
      </td>
      <td className="py-3 px-3 text-center">
        <input
          type="checkbox"
          checked={Boolean(perm.isRestricted)}
          onChange={() => onToggleFieldProp(field.fieldKey, 'isRestricted')}
          className="w-4 h-4 text-purple-600 rounded border-slate-300 cursor-pointer"
        />
      </td>
    </tr>
  );
});

export default function AccessManagementPage({ initialTab = null, navTs = 0 }) {
  const { refreshSession } = useAuth();
  const { refreshModules } = useModules();

  const [activeTab, setActiveTab] = useState(initialTab || 'staff'); // 'staff' | 'roles' | 'modules' | 'features' | 'fields' | 'preview'

  useEffect(() => {
    if (initialTab && ['staff', 'roles', 'modules', 'features', 'fields', 'preview'].includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab, navTs]);

  // Granular loading & error states (shell paints immediately)
  const [coreLoading, setCoreLoading] = useState(true);
  const [coreError, setCoreError] = useState('');
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState('');
  const [fieldsLoading, setFieldsLoading] = useState(false);
  const [fieldsError, setFieldsError] = useState('');
  const [notification, setNotification] = useState(null);

  // Action submit locks (prevent duplicate requests)
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [savingFields, setSavingFields] = useState(false);
  const [savingOverride, setSavingOverride] = useState(false);
  const [savingRole, setSavingRole] = useState(false);

  // Common data
  const [modules, setModules] = useState([]);
  const [roles, setRoles] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [staffTotal, setStaffTotal] = useState(0);
  const [staffPage, setStaffPage] = useState(1);
  const [staffSearchQuery, setStaffSearchQuery] = useState('');
  const [forms, setForms] = useState([]);

  // Tab A: Staff Access State
  const [selectedStaffId, setSelectedStaffId] = useState('');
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

  // Tab E: Form and Field Level Access State (lazy loaded when tab opens)
  const [selectedFormCode, setSelectedFormCode] = useState('patient_form');
  const [formDetail, setFormDetail] = useState(null);
  const [fieldPermissions, setFieldPermissions] = useState({});
  const [fieldPermsDirty, setFieldPermsDirty] = useState(false);

  // Tab F: Access Preview State
  const [previewTargetType, setPreviewTargetType] = useState('role'); // 'role' | 'staff'
  const [previewRoleId, setPreviewRoleId] = useState('PHARMACIST');
  const [previewStaffId, setPreviewStaffId] = useState('');

  // Client-side section caches so switching tabs/staff/forms never re-fetches unchanged data
  const staffCacheRef = useRef({});       // { [staffId]: { overrides, effectivePermissions } }
  const formDetailCacheRef = useRef({});  // { [formCode]: form }
  const fieldPermsCacheRef = useRef({});  // { [`${formCode}::${roleCode}`]: { map, dirty } }
  const [cacheTick, setCacheTick] = useState(0);

  const notifyTimerRef = useRef(null);
  const notify = useCallback((msg, type = 'success') => {
    setNotification({ msg, type });
    if (type === 'success') posSound.playSuccess();
    else posSound.playError();
    if (notifyTimerRef.current) clearTimeout(notifyTimerRef.current);
    notifyTimerRef.current = setTimeout(() => setNotification(null), 4000);
  }, []);

  // Static centralized definitions computed ONCE from kmenu.jsx & mmenu.jsx
  const staticMenus = useMemo(() => getSortedMenus({ includeDisabled: false }), []);
  const staticWindows = useMemo(() => WINDOWS.filter((w) => w.enabled !== false), []);
  const staticReports = useMemo(() => REPORTS.filter((r) => r.enabled !== false), []);

  // ── 1. Load Core Access Management Data (SINGLE call on mount, NO selectedStaffId dep!) ──
  const loadCoreData = useCallback(async (forceRefresh = false, pageOverride = staffPage, searchOverride = staffSearchQuery) => {
    setCoreLoading(true);
    setCoreError('');
    try {
      const opts = forceRefresh ? { skipCache: true } : {};
      const staffParams = { page: pageOverride, limit: 50 };
      if (searchOverride.trim()) staffParams.search = searchOverride.trim();

      const [resRoles, resUsers, resMods, resMatrix] = await Promise.allSettled([
        api.getRolesList(opts),
        api.getStaff(staffParams, opts),
        api.getModules(opts),
        api.getRolePermissionMatrix(opts)
      ]);

      let anyOk = false;

      if (resRoles.status === 'fulfilled' && resRoles.value?.success) {
        setRoles(resRoles.value.roles || []);
        anyOk = true;
      }
      if (resUsers.status === 'fulfilled' && resUsers.value?.success) {
        const uList = resUsers.value.staff || resUsers.value.users || [];
        setUsersList(uList);
        setStaffTotal(resUsers.value.total || uList.length);
        if (uList.length > 0) {
          setSelectedStaffId((prev) => (prev && uList.some((u) => u.id === prev) ? prev : uList[0].id));
          setPreviewStaffId((prev) => (prev && uList.some((u) => u.id === prev) ? prev : uList[0].id));
        }
        anyOk = true;
      }
      if (resMods.status === 'fulfilled' && resMods.value?.success) {
        setModules(resMods.value.modules || []);
        anyOk = true;
      }
      if (resMatrix.status === 'fulfilled' && resMatrix.value?.success) {
        const mat = {};
        Object.entries(resMatrix.value.matrix || {}).forEach(([rid, obj]) => {
          mat[rid] = obj.permissions || {};
        });
        setRoleMatrix(mat);
        anyOk = true;
      }

      if (!anyOk) {
        setCoreError('Unable to reach Access Management services. Please retry.');
      }
    } catch (err) {
      setCoreError(err.message || 'Failed to load access management data');
    } finally {
      setCoreLoading(false);
    }
  }, [staffPage, staffSearchQuery]);

  useEffect(() => {
    loadCoreData(false);
  }, [loadCoreData]);

  // Derived selected staff (no duplicate state copy needed)
  const selectedStaff = useMemo(
    () => usersList.find((u) => u.id === selectedStaffId) || null,
    [usersList, selectedStaffId]
  );

  // ── 2. Load Selected Staff Breakdown (Cached per staffId + only when needed) ──
  const fetchStaffBreakdown = useCallback(async (staffId, forceRefresh = false) => {
    if (!staffId) return;
    if (!forceRefresh && staffCacheRef.current[staffId]) {
      const cached = staffCacheRef.current[staffId];
      setStaffOverrides(cached.overrides);
      setStaffEffectivePerms(cached.effectivePermissions);
      setStaffError('');
      return;
    }

    setStaffLoading(true);
    setStaffError('');
    try {
      const res = await api.getUserPermissionsBreakdown(staffId, forceRefresh ? { skipCache: true } : {});
      if (res?.success) {
        const entry = {
          overrides: res.overrides || [],
          effectivePermissions: res.effectivePermissions || null
        };
        staffCacheRef.current[staffId] = entry;
        setStaffOverrides(entry.overrides);
        setStaffEffectivePerms(entry.effectivePermissions);
        setCacheTick((t) => t + 1);
      }
    } catch (err) {
      setStaffError(err.message || 'Failed to load user permissions breakdown');
    } finally {
      setStaffLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'staff' && selectedStaffId) {
      fetchStaffBreakdown(selectedStaffId, false);
    }
  }, [activeTab, selectedStaffId, fetchStaffBreakdown]);

  // Also ensure preview staff breakdown is available if simulating staff on Tab F
  useEffect(() => {
    if (activeTab === 'preview' && previewTargetType === 'staff') {
      const targetId = previewStaffId || usersList[0]?.id;
      if (targetId && !staffCacheRef.current[targetId]) {
        fetchStaffBreakdown(targetId, false);
      }
    }
  }, [activeTab, previewTargetType, previewStaffId, usersList, fetchStaffBreakdown]);

  // ── 3. Lazy-Load Forms & Field Permissions ONLY when Tab E ('fields') is open ──
  const loadFieldsTabData = useCallback(async (formCode, roleCode, forceRefresh = false) => {
    if (!formCode || !roleCode) return;
    setFieldsError('');

    const cacheKey = `${formCode}::${roleCode}`;
    const hasForms = forms.length > 0 && !forceRefresh;
    const cachedDetail = !forceRefresh ? formDetailCacheRef.current[formCode] : null;
    const cachedPerms = !forceRefresh ? fieldPermsCacheRef.current[cacheKey] : null;

    if (hasForms && cachedDetail && cachedPerms) {
      setFormDetail(cachedDetail);
      setFieldPermissions(cachedPerms.map);
      setFieldPermsDirty(Boolean(cachedPerms.dirty));
      return;
    }

    setFieldsLoading(true);
    try {
      const opts = forceRefresh ? { skipCache: true } : {};
      const [resForms, resDetail, resPerms] = await Promise.all([
        hasForms ? Promise.resolve(null) : api.getForms(opts),
        cachedDetail ? Promise.resolve({ success: true, form: cachedDetail }) : api.getFormDetail(formCode, opts),
        cachedPerms ? Promise.resolve(null) : api.getFieldPermissions(formCode, roleCode, null, opts)
      ]);

      if (resForms?.success) {
        setForms(resForms.forms || []);
      }
      if (resDetail?.success && resDetail.form) {
        formDetailCacheRef.current[formCode] = resDetail.form;
        setFormDetail(resDetail.form);
      }
      if (resPerms?.success) {
        const map = {};
        (resPerms.permissions || []).forEach((p) => {
          map[p.fieldKey] = p;
        });
        fieldPermsCacheRef.current[cacheKey] = { map, dirty: false };
        setFieldPermissions(map);
        setFieldPermsDirty(false);
      } else if (cachedPerms) {
        setFieldPermissions(cachedPerms.map);
        setFieldPermsDirty(Boolean(cachedPerms.dirty));
      }
    } catch (err) {
      setFieldsError(err.message || 'Failed to load form & field permissions');
    } finally {
      setFieldsLoading(false);
    }
  }, [forms.length]);

  useEffect(() => {
    if (activeTab === 'fields' && selectedFormCode && selectedRoleCode) {
      loadFieldsTabData(selectedFormCode, selectedRoleCode, false);
    }
  }, [activeTab, selectedFormCode, selectedRoleCode, loadFieldsTabData]);

  // Manual full refresh (clears caches & reloads current view)
  const handleManualRefresh = () => {
    posSound.playClick();
    api.invalidateCache();
    staffCacheRef.current = {};
    formDetailCacheRef.current = {};
    fieldPermsCacheRef.current = {};
    loadCoreData(true);
    if (activeTab === 'staff' && selectedStaffId) fetchStaffBreakdown(selectedStaffId, true);
    if (activeTab === 'fields') loadFieldsTabData(selectedFormCode, selectedRoleCode, true);
    notify('Access Management data refreshed.');
  };

  // ── Tab A Actions: Staff Access ──
  const handleUpdateStaffRole = async (newRole) => {
    if (!selectedStaff) return;
    try {
      posSound.playClick();
      const res = await api.assignStaffRole(selectedStaff.id, { role: newRole });
      if (res?.success) {
        notify(`Role updated to ${newRole} for ${selectedStaff.fullName || selectedStaff.username}`);
        setUsersList((prev) => prev.map((u) => (u.id === selectedStaff.id ? { ...u, role: newRole } : u)));
        delete staffCacheRef.current[selectedStaff.id];
        fetchStaffBreakdown(selectedStaff.id, true);
        loadCoreData(true); // refresh role staff counts in background cache
      }
    } catch (err) {
      notify(err.message || 'Failed to update staff role', 'error');
    }
  };

  const handleToggleStaffStatus = async () => {
    if (!selectedStaff) return;
    const nextStatus = selectedStaff.isActive ? 'Suspended' : 'Active';
    try {
      posSound.playClick();
      const res = await api.updateStaffStatus(selectedStaff.id, { accountStatus: nextStatus });
      if (res?.success) {
        const isNowActive = nextStatus === 'Active';
        notify(`Account for ${selectedStaff.fullName || selectedStaff.username} is now ${nextStatus.toUpperCase()}`);
        setUsersList((prev) => prev.map((u) => (u.id === selectedStaff.id ? { ...u, isActive: isNowActive } : u)));
        delete staffCacheRef.current[selectedStaff.id];
        fetchStaffBreakdown(selectedStaff.id, true);
      }
    } catch (err) {
      notify(err.message || 'Failed to update staff status', 'error');
    }
  };

  const handleAddOverride = async (e) => {
    e.preventDefault();
    if (!selectedStaff || savingOverride) return;
    setSavingOverride(true);
    try {
      posSound.playClick();
      const res = await api.setUserOverride(selectedStaff.id, newOverride);
      if (res?.success) {
        notify(`Override added: ${newOverride.effect} ${newOverride.action} on ${newOverride.moduleId}`);
        setShowAddOverrideModal(false);
        setNewOverride({ moduleId: 'billing', action: 'delete', effect: 'DENY', reason: '' });
        delete staffCacheRef.current[selectedStaff.id];
        await fetchStaffBreakdown(selectedStaff.id, true);
        refreshSession && refreshSession();
      }
    } catch (err) {
      notify(err.message || 'Failed to create override', 'error');
    } finally {
      setSavingOverride(false);
    }
  };

  const handleRemoveOverride = async (overrideId) => {
    if (!selectedStaff) return;
    try {
      posSound.playClick();
      const res = await api.removeUserOverride(selectedStaff.id, overrideId);
      if (res?.success) {
        notify('User override removed');
        delete staffCacheRef.current[selectedStaff.id];
        await fetchStaffBreakdown(selectedStaff.id, true);
        refreshSession && refreshSession();
      }
    } catch (err) {
      notify(err.message || 'Failed to remove override', 'error');
    }
  };

  // ── Tab B Actions: Role Management ──
  const handleCreateRole = async (e) => {
    e.preventDefault();
    if (!newRoleForm.code.trim() || !newRoleForm.name.trim() || savingRole) return;
    setSavingRole(true);
    try {
      posSound.playClick();
      const payload = {
        id: newRoleForm.code.toUpperCase().trim().replace(/\s+/g, '_'),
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
        loadCoreData(true);
      }
    } catch (err) {
      notify(err.message || 'Failed to create role', 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleDuplicateRole = async (e) => {
    e.preventDefault();
    if (!newRoleForm.code.trim() || !newRoleForm.name.trim() || savingRole) return;
    setSavingRole(true);
    try {
      posSound.playClick();
      const res = await api.duplicateRole(selectedRoleCode, {
        newRoleId: newRoleForm.code.toUpperCase().trim().replace(/\s+/g, '_'),
        newRoleName: newRoleForm.name.trim(),
        description: newRoleForm.description.trim()
      });
      if (res?.success) {
        notify(`Role duplicated into ${newRoleForm.name}`);
        setShowDuplicateRoleModal(false);
        setNewRoleForm({ code: '', name: '', description: '', color: '#059669', baseRole: 'CASHIER' });
        loadCoreData(true);
      }
    } catch (err) {
      notify(err.message || 'Failed to duplicate role', 'error');
    } finally {
      setSavingRole(false);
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
        if (selectedRoleCode === roleId) setSelectedRoleCode('PHARMACIST');
        loadCoreData(true);
      }
    } catch (err) {
      notify(err.message || 'Failed to delete role', 'error');
    }
  };

  // ── Tab C Actions: Module ON/OFF ──
  const handleToggleModuleStatus = async (mod) => {
    const nextState = !mod.isEnabled;
    // Optimistic update for snappy UI, rolled back if server rejects
    setModules((prev) => prev.map((m) => (m.id === mod.id ? { ...m, isEnabled: nextState } : m)));
    try {
      posSound.playClick();
      const res = await api.updateModuleStatus(mod.id, {
        isEnabled: nextState,
        reason: 'Admin toggle via Access Management'
      });
      if (res?.success) {
        notify(`Module '${mod.name}' is now ${nextState ? 'ENABLED (ON)' : 'DISABLED (OFF)'}`);
        refreshModules && refreshModules();
      } else if (res?.requiresConfirmation) {
        // Revert optimistic toggle and confirm force-disable if dependents exist
        setModules((prev) => prev.map((m) => (m.id === mod.id ? { ...m, isEnabled: mod.isEnabled } : m)));
        if (window.confirm(`${res.message}\n\nDisable '${mod.name}' anyway?`)) {
          const forceRes = await api.updateModuleStatus(mod.id, { isEnabled: nextState, force: true, reason: 'Admin force toggle' });
          if (forceRes?.success) {
            setModules((prev) => prev.map((m) => (m.id === mod.id ? { ...m, isEnabled: nextState } : m)));
            notify(`Module '${mod.name}' disabled.`);
            refreshModules && refreshModules();
          }
        }
      }
    } catch (err) {
      setModules((prev) => prev.map((m) => (m.id === mod.id ? { ...m, isEnabled: mod.isEnabled } : m)));
      notify(err.message || 'Failed to change module state', 'error');
    }
  };

  // ── Tab D Actions: Memoized Checkbox Handlers & Select All / Deselect All ──
  const handleToggleMatrixAction = useCallback((roleId, moduleId, action) => {
    posSound.playClick();
    setRoleMatrix((prev) => {
      const currentRole = prev[roleId] || {};
      const currentActions = currentRole[moduleId] || EMPTY_ACTIONS;
      const hasAction = currentActions.includes(action);
      const nextActions = hasAction
        ? currentActions.filter((a) => a !== action)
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
  }, []);

  const handleSelectAllModuleRow = useCallback((roleId, moduleId) => {
    posSound.playClick();
    setRoleMatrix((prev) => ({
      ...prev,
      [roleId]: {
        ...(prev[roleId] || {}),
        [moduleId]: [...ALL_ACTION_IDS]
      }
    }));
    setMatrixDirty(true);
  }, []);

  const handleClearModuleRow = useCallback((roleId, moduleId) => {
    posSound.playClick();
    setRoleMatrix((prev) => ({
      ...prev,
      [roleId]: {
        ...(prev[roleId] || {}),
        [moduleId]: []
      }
    }));
    setMatrixDirty(true);
  }, []);

  const handleBulkMatrixSelectAll = useCallback((selectAll) => {
    posSound.playClick();
    setRoleMatrix((prev) => {
      const nextRole = {};
      modules.forEach((m) => {
        if (m.isEnabled) {
          nextRole[m.id] = selectAll ? [...ALL_ACTION_IDS] : [];
        } else {
          nextRole[m.id] = (prev[selectedRoleCode] || {})[m.id] || [];
        }
      });
      return {
        ...prev,
        [selectedRoleCode]: nextRole
      };
    });
    setMatrixDirty(true);
  }, [modules, selectedRoleCode]);

  const handleSaveRoleMatrix = async () => {
    if (savingMatrix) return;
    setSavingMatrix(true);
    try {
      posSound.playClick();
      const rolePerms = roleMatrix[selectedRoleCode] || {};
      const res = await api.updateRolePermissionsBulk(selectedRoleCode, rolePerms);
      if (res?.success) {
        notify(`Feature permissions saved for role: ${selectedRoleCode}`);
        setMatrixDirty(false);
        staffCacheRef.current = {}; // Invalidate cached effective breakdowns
        refreshSession && refreshSession();
      }
    } catch (err) {
      notify(err.message || 'Failed to save feature permissions', 'error');
    } finally {
      setSavingMatrix(false);
    }
  };

  // ── Tab E Actions: Form & Field-Level Access (preserves edits per form+role in cache) ──
  const handleFieldPermToggle = useCallback((fieldKey, prop) => {
    posSound.playClick();
    setFieldPermissions((prev) => {
      const cur = prev[fieldKey] || {
        fieldKey,
        canView: true,
        canAdd: true,
        canEdit: true,
        isRequired: false,
        isReadOnly: false,
        isRestricted: false
      };
      const updatedMap = {
        ...prev,
        [fieldKey]: {
          ...cur,
          [prop]: !cur[prop]
        }
      };
      const cacheKey = `${selectedFormCode}::${selectedRoleCode}`;
      fieldPermsCacheRef.current[cacheKey] = { map: updatedMap, dirty: true };
      return updatedMap;
    });
    setFieldPermsDirty(true);
  }, [selectedFormCode, selectedRoleCode]);

  const handleSelectAllFieldView = useCallback((allowView) => {
    if (!formDetail?.fields) return;
    posSound.playClick();
    setFieldPermissions((prev) => {
      const next = { ...prev };
      formDetail.fields.forEach((f) => {
        const cur = next[f.fieldKey] || {
          fieldKey: f.fieldKey,
          canView: f.isVisible ?? true,
          canAdd: true,
          canEdit: !f.isReadOnly,
          isRequired: f.isRequired ?? false,
          isReadOnly: f.isReadOnly ?? false,
          isRestricted: false
        };
        next[f.fieldKey] = { ...cur, canView: allowView };
      });
      fieldPermsCacheRef.current[`${selectedFormCode}::${selectedRoleCode}`] = { map: next, dirty: true };
      return next;
    });
    setFieldPermsDirty(true);
  }, [formDetail, selectedFormCode, selectedRoleCode]);

  const handleSaveFieldPerms = async () => {
    if (savingFields) return;
    setSavingFields(true);
    try {
      posSound.playClick();
      const permsArray = Object.values(fieldPermissions);
      const res = await api.saveFieldPermissions(selectedFormCode, {
        roleId: selectedRoleCode,
        permissions: permsArray
      });
      if (res?.success) {
        const cacheKey = `${selectedFormCode}::${selectedRoleCode}`;
        fieldPermsCacheRef.current[cacheKey] = { map: fieldPermissions, dirty: false };
        notify(`Field-level permissions saved for '${selectedFormCode}' (${selectedRoleCode})`);
        setFieldPermsDirty(false);
      }
    } catch (err) {
      notify(err.message || 'Failed to save field permissions', 'error');
    } finally {
      setSavingFields(false);
    }
  };

  // ── Memoized UI Lists ──
  const filteredModules = useMemo(() => {
    const q = moduleSearch.trim().toLowerCase();
    return modules.filter((m) => {
      if (moduleCategoryFilter !== 'ALL' && m.category !== moduleCategoryFilter) return false;
      if (q) {
        return m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
      }
      return true;
    });
  }, [modules, moduleCategoryFilter, moduleSearch]);

  const staffCountByRole = useMemo(() => {
    const map = {};
    usersList.forEach((u) => {
      const r = (u.role || '').toUpperCase().trim();
      if (r) map[r] = (map[r] || 0) + 1;
    });
    return map;
  }, [usersList]);

  const overrideOptionsForModule = useMemo(() => {
    const modId = newOverride.moduleId;
    return {
      menus: staticMenus.filter((m) => m.moduleId === modId),
      windows: staticWindows.filter((w) => w.moduleId === modId),
      reports: staticReports.filter((r) => r.moduleId === modId || modId === 'reports')
    };
  }, [newOverride.moduleId, staticMenus, staticWindows, staticReports]);

  // ── Memoized Access Preview (only calculated when preview tab active) ──
  const previewData = useMemo(() => {
    if (activeTab !== 'preview') return null;

    const targetStaffId = previewStaffId || usersList[0]?.id || '';
    const staffObj = previewTargetType === 'staff' ? usersList.find((u) => u.id === targetStaffId) : null;
    const effectiveRole = (
      previewTargetType === 'role'
        ? previewRoleId
        : (staffObj?.role || 'CASHIER')
    ).toUpperCase().trim();

    const isSuperAdmin = effectiveRole === 'SUPER_ADMIN';
    const isAdminRole = effectiveRole === 'ADMIN' || isSuperAdmin;
    const cachedStaffBreakdown = staffObj ? staffCacheRef.current[staffObj.id]?.effectivePermissions : null;
    const modEnabledMap = Object.fromEntries(modules.map((m) => [m.id, Boolean(m.isEnabled)]));

    const roleHasPerm = (modId, act = 'view') => {
      if (!modId) return true;
      if (modEnabledMap[modId] === false) return false;
      if (previewTargetType === 'staff' && cachedStaffBreakdown?.[modId]) {
        const ep = cachedStaffBreakdown[modId];
        if (act === 'view') return Boolean(ep.canAccess || ep.actions?.view);
        return Boolean(ep.actions?.[act]);
      }
      if (isAdminRole) return true;
      const acts = roleMatrix[effectiveRole]?.[modId] || EMPTY_ACTIONS;
      return acts.includes(act) || acts.includes('all');
    };

    const visibleMenusPreview = staticMenus.filter((menu) => {
      const modId = menu.moduleId;
      if (!modId) return true;
      if (previewTargetType === 'staff' && cachedStaffBreakdown?.[modId]) {
        const ovr = cachedStaffBreakdown[modId].resourceOverrides || {};
        if (!isSuperAdmin) {
          if (ovr[`menu:${menu.id}`] === false || ovr.view_menu === false) return false;
          if (ovr[`menu:${menu.id}`] === true) return modEnabledMap[modId] !== false;
        }
      }
      return roleHasPerm(modId, menu.requiredPermission || 'view');
    });

    const visibleWindowsPreview = staticWindows.filter((w) => {
      const modId = w.moduleId;
      if (!modId) return true;
      if (previewTargetType === 'staff' && cachedStaffBreakdown?.[modId]) {
        const ovr = cachedStaffBreakdown[modId].resourceOverrides || {};
        if (!isSuperAdmin) {
          if (ovr[`window:${w.id}`] === false || ovr.open_window === false) return false;
          if (ovr[`window:${w.id}`] === true) return modEnabledMap[modId] !== false;
        }
      }
      return roleHasPerm(modId, w.requiredPermission || 'view');
    });

    const visibleReportsPreview = staticReports.filter((r) => {
      const modId = r.moduleId || 'reports';
      if (previewTargetType === 'staff' && cachedStaffBreakdown) {
        const ovrMod = cachedStaffBreakdown[modId]?.resourceOverrides || {};
        const ovrRep = cachedStaffBreakdown.reports?.resourceOverrides || {};
        if (!isSuperAdmin) {
          if (ovrMod[`report:${r.id}`] === false || ovrRep[`report:${r.id}`] === false || ovrMod.view_report === false || ovrRep.view_report === false) {
            return false;
          }
          if (ovrMod[`report:${r.id}`] === true || ovrRep[`report:${r.id}`] === true) {
            return modEnabledMap[modId] !== false;
          }
        }
      }
      return roleHasPerm(modId, r.requiredPermission || 'view') || roleHasPerm('reports', r.requiredPermission || 'view');
    });

    return {
      effectiveRole,
      isAdminRole,
      visibleMenusPreview,
      visibleWindowsPreview,
      visibleReportsPreview
    };
  }, [
    activeTab, previewTargetType, previewRoleId, previewStaffId,
    usersList, modules, roleMatrix, cacheTick, staticMenus, staticWindows, staticReports
  ]);

  const totalStaffPages = Math.max(1, Math.ceil(staffTotal / 50));

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-50 animate-fade-in" style={{ maxHeight: 'calc(100vh - 64px)' }}>
      {/* Top Banner & Title — renders immediately on mount */}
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

        {/* Global Tab Bar + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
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

          <button
            type="button"
            onClick={handleManualRefresh}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition"
            title="Refresh permissions cache"
          >
            <RefreshCw className={`w-4 h-4 ${coreLoading ? 'animate-spin' : ''}`} />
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

      {/* Core Error Banner with Retry */}
      {coreError && (
        <div className="mx-6 mt-4 p-3.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            <span>{coreError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadCoreData(true)}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto space-y-6">

          {/* ══════════════════════════════════════════════════════════════════
              TAB A: STAFF ACCESS & OVERRIDES
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'staff' && (
            coreLoading && usersList.length === 0 ? (
              <SectionSkeleton rows={4} />
            ) : (
              <div className="space-y-6">
                {/* Staff Member Selector Bar + Search + Pagination */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <label className="text-xs font-black text-slate-900 block">Select Staff Member</label>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <input
                          type="text"
                          value={staffSearchQuery}
                          onChange={(e) => {
                            setStaffPage(1);
                            setStaffSearchQuery(e.target.value);
                          }}
                          placeholder="Filter staff..."
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none w-36"
                        />
                        <select
                          value={selectedStaffId}
                          onChange={(e) => setSelectedStaffId(e.target.value)}
                          className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none"
                        >
                          {usersList.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.fullName || u.username} ({u.role}) — {u.isActive ? 'Active' : 'Suspended'}
                            </option>
                          ))}
                        </select>
                        {totalStaffPages > 1 && (
                          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-600">
                            <button
                              type="button"
                              disabled={staffPage <= 1}
                              onClick={() => setStaffPage((p) => Math.max(1, p - 1))}
                              className="px-2 py-1 rounded border border-slate-300 disabled:opacity-40"
                            >
                              Prev
                            </button>
                            <span>{staffPage}/{totalStaffPages}</span>
                            <button
                              type="button"
                              disabled={staffPage >= totalStaffPages}
                              onClick={() => setStaffPage((p) => Math.min(totalStaffPages, p + 1))}
                              className="px-2 py-1 rounded border border-slate-300 disabled:opacity-40"
                            >
                              Next
                            </button>
                          </div>
                        )}
                      </div>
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
                            Specific grants or denials that take precedence over the staff member&apos;s inherited role.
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

                      {staffError ? (
                        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
                          <span>{staffError}</span>
                          <button
                            type="button"
                            onClick={() => fetchStaffBreakdown(selectedStaffId, true)}
                            className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold"
                          >
                            Retry
                          </button>
                        </div>
                      ) : staffLoading ? (
                        <div className="space-y-2 animate-pulse">
                          <div className="h-10 bg-slate-100 rounded-xl" />
                          <div className="h-10 bg-slate-100 rounded-xl" />
                        </div>
                      ) : staffOverrides.length === 0 ? (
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
                                      ov.effect === 'ALLOW' || ov.effect === 'GRANT'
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
            )
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB B: ROLE MANAGEMENT
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'roles' && (
            coreLoading && roles.length === 0 ? (
              <SectionSkeleton rows={4} />
            ) : (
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
                    const staffCount = r.staffCount ?? staffCountByRole[roleId.toUpperCase()] ?? 0;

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
            )
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB C: MODULE ACCESS SWITCHBOARD
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'modules' && (
            coreLoading && modules.length === 0 ? (
              <SectionSkeleton rows={5} />
            ) : (
              <div className="space-y-6">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base">Module Activation Switchboard</h3>
                    <p className="text-xs text-slate-500">
                      Master ON/OFF switches for all {modules.length} application modules. Turning a module OFF immediately disables it for all staff.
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
                      <option value="Parties & CRM">Parties &amp; CRM</option>
                      <option value="Returns & Credit">Returns &amp; Credit</option>
                      <option value="Finance & Accounts">Finance &amp; Accounts</option>
                      <option value="Governance & System">Governance &amp; System</option>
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
            )
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB D: FEATURE-LEVEL PERMISSIONS MATRIX
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'features' && (
            coreLoading && modules.length === 0 ? (
              <SectionSkeleton rows={6} />
            ) : (
              <div className="space-y-6">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base">Feature-Level Permission Matrix</h3>
                    <p className="text-xs text-slate-500">
                      Assign exact allowed actions (View, Add, Edit, Delete, Export, Print, Approve) per module for each role.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-700">Target Role:</span>
                      <select
                        value={selectedRoleCode}
                        onChange={(e) => setSelectedRoleCode(e.target.value)}
                        className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                      >
                        {roles.map((r) => (
                          <option key={r.id || r.code} value={r.id || r.code}>
                            {r.name || r.id}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleBulkMatrixSelectAll(true)}
                      className="px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkMatrixSelectAll(false)}
                      className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition"
                    >
                      Deselect All
                    </button>

                    <button
                      onClick={handleSaveRoleMatrix}
                      disabled={!matrixDirty || savingMatrix}
                      className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 rounded-xl transition flex items-center gap-1.5 shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingMatrix ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                  </div>
                </div>

                {/* Action Matrix Table with Memoized Rows */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                          <th className="py-3 px-4 min-w-[220px]">Application Module</th>
                          {STANDARD_ACTIONS.map((act) => (
                            <th key={act.id} className="py-3 px-2.5 text-center min-w-[70px]" title={act.desc}>
                              {act.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {modules.map((m) => (
                          <MatrixModuleRow
                            key={m.id}
                            mod={m}
                            roleId={selectedRoleCode}
                            moduleActions={roleMatrix[selectedRoleCode]?.[m.id] || EMPTY_ACTIONS}
                            onToggleAction={handleToggleMatrixAction}
                            onSelectAllRow={handleSelectAllModuleRow}
                            onClearRow={handleClearModuleRow}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB E: FORM & FIELD-LEVEL ACCESS (Lazy loaded on open)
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

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">Form:</span>
                    <select
                      value={selectedFormCode}
                      onChange={(e) => setSelectedFormCode(e.target.value)}
                      className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50"
                    >
                      {forms.map((f) => (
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
                      {roles.map((r) => (
                        <option key={r.id || r.code} value={r.id || r.code}>{r.name || r.id}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectAllFieldView(true)}
                    disabled={fieldsLoading || !formDetail}
                    className="px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl disabled:opacity-40"
                  >
                    Allow All View
                  </button>

                  <button
                    onClick={handleSaveFieldPerms}
                    disabled={!fieldPermsDirty || savingFields}
                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 rounded-xl transition flex items-center gap-1.5 shadow-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingFields ? 'Saving...' : 'Save Field Rules'}</span>
                  </button>
                </div>
              </div>

              {fieldsError ? (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between">
                  <span>{fieldsError}</span>
                  <button
                    type="button"
                    onClick={() => loadFieldsTabData(selectedFormCode, selectedRoleCode, true)}
                    className="px-3 py-1 rounded-lg bg-rose-600 text-white"
                  >
                    Retry
                  </button>
                </div>
              ) : fieldsLoading && !formDetail ? (
                <SectionSkeleton rows={6} />
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  {!formDetail || !(formDetail.allFields || formDetail.fields)?.length ? (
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
                          {(formDetail.allFields || formDetail.fields).map((f) => {
                            const perm = fieldPermissions[f.fieldKey] || {
                              fieldKey: f.fieldKey,
                              canView: f.isVisible ?? true,
                              canAdd: true,
                              canEdit: !f.isReadOnly,
                              isRequired: f.isRequired ?? false,
                              isReadOnly: f.isReadOnly ?? false,
                              isRestricted: false
                            };
                            return (
                              <FieldPermissionRow
                                key={f.fieldKey}
                                field={f}
                                perm={perm}
                                onToggleFieldProp={handleFieldPermToggle}
                              />
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB F: ACCESS PREVIEW & SIMULATION (Memoized with kmenu & mmenu)
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'preview' && (
            coreLoading && modules.length === 0 ? (
              <SectionSkeleton rows={4} />
            ) : (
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
                        {roles.map((r) => (
                          <option key={r.id || r.code} value={r.id || r.code}>{r.name || r.id}</option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={previewStaffId || (usersList[0]?.id || '')}
                        onChange={(e) => setPreviewStaffId(e.target.value)}
                        className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50"
                      >
                        {usersList.map((u) => (
                          <option key={u.id} value={u.id}>{u.fullName || u.username} ({u.role})</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {previewData && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Simulated Sidebar Menu (from kmenu.jsx) */}
                      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-400">
                          Simulated Sidebar Menus ({previewData.visibleMenusPreview.length})
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Exact navigation items from kmenu.jsx visible in the sidebar:
                        </p>

                        <div className="space-y-1.5 pt-2 max-h-96 overflow-y-auto">
                          {previewData.visibleMenusPreview.map((menu) => (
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
                          Permitted Windows ({previewData.visibleWindowsPreview.length})
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Windows, modals &amp; dialogs from mmenu.jsx allowed to open:
                        </p>

                        <div className="space-y-1.5 pt-2 max-h-96 overflow-y-auto">
                          {previewData.visibleWindowsPreview.map((win) => (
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
                          Permitted Reports ({previewData.visibleReportsPreview.length})
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Reports from mmenu.jsx accessible to this role/staff:
                        </p>

                        <div className="space-y-1.5 pt-2 max-h-96 overflow-y-auto">
                          {previewData.visibleReportsPreview.map((rep) => (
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
                          const rolePerms = roleMatrix[previewData.effectiveRole]?.[m.id] || EMPTY_ACTIONS;
                          const isPermitted = m.isEnabled && (rolePerms.length > 0 || previewData.isAdminRole);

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
                                {STANDARD_ACTIONS.map((act) => {
                                  const basePerm = act.id === 'view_menu' || act.id === 'open_window' || act.id === 'view_report'
                                    ? rolePerms.includes('view') || rolePerms.includes(act.id)
                                    : rolePerms.includes(act.id);
                                  const allowed = isPermitted && (basePerm || previewData.isAdminRole);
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
                )}
              </div>
            )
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
                  onChange={(e) => setNewOverride((prev) => ({ ...prev, moduleId: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                >
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.id})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Action / Menu / Window / Report</label>
                <select
                  value={newOverride.action}
                  onChange={(e) => setNewOverride((prev) => ({ ...prev, action: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                >
                  <optgroup label="Standard Module Actions">
                    {STANDARD_ACTIONS.map((a) => (
                      <option key={a.id} value={a.id}>{a.label} ({a.id})</option>
                    ))}
                  </optgroup>
                  <optgroup label="Specific Menus (kmenu.jsx)">
                    {overrideOptionsForModule.menus.map((m) => (
                      <option key={m.id} value={`menu:${m.id}`}>Menu: {m.name}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Specific Windows (mmenu.jsx)">
                    {overrideOptionsForModule.windows.map((w) => (
                      <option key={w.id} value={`window:${w.id}`}>Window: {w.name}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Specific Reports (mmenu.jsx)">
                    {overrideOptionsForModule.reports.map((r) => (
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
                      onChange={() => setNewOverride((prev) => ({ ...prev, effect: 'ALLOW' }))}
                    />
                    <span className="font-bold text-emerald-700">ALLOW (Explicit Grant)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="overrideEffect"
                      value="DENY"
                      checked={newOverride.effect === 'DENY'}
                      onChange={() => setNewOverride((prev) => ({ ...prev, effect: 'DENY' }))}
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
                  onChange={(e) => setNewOverride((prev) => ({ ...prev, reason: e.target.value }))}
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
                  disabled={savingOverride}
                  className="px-4 py-2 text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl font-bold"
                >
                  {savingOverride ? 'Saving...' : 'Add Override'}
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
                  onChange={(e) => setNewRoleForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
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
                  onChange={(e) => setNewRoleForm((prev) => ({ ...prev, name: e.target.value }))}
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
                  onChange={(e) => setNewRoleForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Badge Color</label>
                <input
                  type="color"
                  value={newRoleForm.color}
                  onChange={(e) => setNewRoleForm((prev) => ({ ...prev, color: e.target.value }))}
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
                  disabled={savingRole}
                  className="px-4 py-2 text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl font-bold"
                >
                  {savingRole ? 'Creating...' : 'Create Role'}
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
                  onChange={(e) => setNewRoleForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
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
                  onChange={(e) => setNewRoleForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={newRoleForm.description}
                  onChange={(e) => setNewRoleForm((prev) => ({ ...prev, description: e.target.value }))}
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
                  disabled={savingRole}
                  className="px-4 py-2 text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl font-bold"
                >
                  {savingRole ? 'Cloning...' : 'Clone Permissions & Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
