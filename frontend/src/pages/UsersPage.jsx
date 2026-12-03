import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  UserPlus,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Key,
  Lock,
  Unlock,
  RefreshCw,
  Search,
  Filter,
  Download,
  Eye,
  Edit,
  Trash2,
  Copy,
  Plus,
  Save,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  History,
  Building2,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Briefcase,
  FileText,
  Clock,
  Layers,
  ChevronRight,
  MoreVertical,
  Sliders,
  Check,
  X
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useModules } from '../context/ModuleContext';
import { useContextShortcuts } from '../context/ShortcutContext';
import { posSound } from '../utils/sound';
import { MENU_IDS, getMenuName } from '../config/kmenu';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from '../components/GlobalModalPortal';

// Standard 13 default roles in exact specified order
const DEFAULT_ROLE_ORDER = [
  { id: 'SUPER_ADMIN', name: 'Super Admin', desc: 'Complete system control' },
  { id: 'ADMIN', name: 'Admin', desc: 'Application administration' },
  { id: 'MANAGER', name: 'Manager', desc: 'Daily business management' },
  { id: 'PHARMACIST', name: 'Pharmacist', desc: 'Medicine and dispensing operations' },
  { id: 'DOCTOR', name: 'Doctor', desc: 'Authorized patient and prescription access' },
  { id: 'CASHIER', name: 'Cashier', desc: 'Billing and payment operations' },
  { id: 'BILLING_STAFF', name: 'Billing Staff', desc: 'Sales and invoice management' },
  { id: 'INVENTORY_MANAGER', name: 'Inventory Manager', desc: 'Complete inventory management' },
  { id: 'INVENTORY_STAFF', name: 'Inventory Staff', desc: 'Stock-related operations' },
  { id: 'PURCHASE_MANAGER', name: 'Purchase Manager', desc: 'Supplier and purchase operations' },
  { id: 'ACCOUNTANT', name: 'Accountant', desc: 'Financial and payment records' },
  { id: 'RECEPTIONIST', name: 'Receptionist', desc: 'Patient registration and basic information' },
  { id: 'REPORTS_VIEWER', name: 'Reports Viewer', desc: 'Read-only reporting access' }
];

const ALL_PERMISSION_ACTIONS = [
  'view', 'add', 'edit', 'delete', 'search', 'export', 'import', 'print', 'approve', 'cancel', 'restore', 'manage_settings'
];

export default function UsersPage({ initialAction = null, navTs = 0 }) {
  const { user: currentUser } = useAuth();
  const { canOpenWindow, hasPermission } = useModules();
  const canAddStaff = hasPermission('users', 'add') && canOpenWindow(WINDOW_IDS.ADD_STAFF);
  const canEditStaff = hasPermission('users', 'edit') && canOpenWindow(WINDOW_IDS.EDIT_STAFF);
  const canExportStaff = hasPermission('users', 'export');
  const canManageRoles = hasPermission('users', 'manage_settings') && canOpenWindow(WINDOW_IDS.ROLE_MANAGEMENT);

  // Navigation tab
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'roles' | 'matrix' | 'activity'

  // Data states
  const [staffList, setStaffList] = useState([]);
  const [rolesList, setRolesList] = useState([]);
  const [modulesList, setModulesList] = useState([]);
  const [roleMatrix, setRoleMatrix] = useState({});
  const [loading, setLoading] = useState(true);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  // Stats
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0, suspended: 0 });

  // Dialog & Modal States
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null); // null = Add, obj = Edit
  const [activeStaffFormTab, setActiveStaffFormTab] = useState('personal'); // 'personal' | 'employment' | 'account' | 'role'

  const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [isDuplicateRoleOpen, setIsDuplicateRoleOpen] = useState(false);
  const [roleToDuplicate, setRoleToDuplicate] = useState(null);

  const [profileStaff, setProfileStaff] = useState(null);
  const [profileTab, setProfileTab] = useState('details'); // 'details' | 'permissions' | 'overrides' | 'activity'
  const [staffActivities, setStaffActivities] = useState([]);
  const [staffOverrides, setStaffOverrides] = useState([]);
  const [profileLoading, setProfileLoading] = useState(false);

  const [resetPwStaff, setResetPwStaff] = useState(null);
  const [statusChangeStaff, setStatusChangeStaff] = useState(null);

  // Staff Form Data
  const initialStaffForm = {
    staffId: '',
    employeeId: '',
    firstName: '',
    middleName: '',
    lastName: '',
    fullName: '',
    gender: 'Male',
    dateOfBirth: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    residentialAddress: '',
    city: '',
    state: '',
    country: 'India',
    pinCode: '',
    profilePhoto: '',
    department: 'Pharmacy',
    designation: 'Staff Pharmacist',
    joiningDate: new Date().toISOString().split('T')[0],
    employmentType: 'Full Time',
    employmentStatus: 'Active',
    reportingManager: '',
    branch: 'Main Store',
    employeeNotes: '',
    username: '',
    password: '',
    confirmPassword: '',
    role: 'PHARMACIST',
    accountStatus: 'Active',
    accountExpiryDate: '',
    passwordChangeRequired: false,
    isActive: true
  };
  const [staffForm, setStaffForm] = useState(initialStaffForm);

  // Role Form Data
  const initialRoleForm = {
    name: '',
    code: '',
    description: '',
    department: 'Operations',
    category: 'Custom',
    status: 'ACTIVE',
    copyFromRoleId: '',
    permissions: {}
  };
  const [roleForm, setRoleForm] = useState(initialRoleForm);
  const [duplicateForm, setDuplicateForm] = useState({ name: '', code: '', description: '' });

  // Password Reset Form
  const [resetPwForm, setResetPwForm] = useState({ newPassword: '', confirmPassword: '', passwordChangeRequired: false });

  // Status Change Form
  const [statusForm, setStatusForm] = useState({ accountStatus: 'Active', employmentStatus: 'Active', reason: '' });

  // Override Form
  const [newOverride, setNewOverride] = useState({ moduleId: 'billing', action: 'view', effect: 'ALLOW', reason: '' });

  // Load all primary data
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [resUsers, resRoles, resMatrix] = await Promise.all([
        api.getUsers({
          search: searchQuery,
          role: roleFilter !== 'ALL' ? roleFilter : undefined,
          department: deptFilter !== 'ALL' ? deptFilter : undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          sortBy,
          sortOrder
        }),
        api.getRolesList(),
        api.getRolePermissionMatrix()
      ]);

      if (resUsers.success) {
        setStaffList(resUsers.staff || resUsers.users || []);
        setStats({
          total: resUsers.total || (resUsers.staff || []).length,
          active: resUsers.activeCount ?? 0,
          inactive: resUsers.inactiveCount ?? 0,
          suspended: resUsers.suspendedCount ?? 0
        });
      }

      if (resRoles.success) {
        setRolesList(resRoles.roles || []);
      }

      if (resMatrix.success) {
        setModulesList(resMatrix.modules || []);
        const mat = {};
        Object.entries(resMatrix.matrix || {}).forEach(([rid, obj]) => {
          mat[rid] = obj.permissions || {};
        });
        setRoleMatrix(mat);
      }
    } catch (err) {
      console.error('Failed to load staff management data:', err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, roleFilter, deptFilter, statusFilter, sortBy, sortOrder]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Centralized Shortcuts
  useContextShortcuts(
    'users',
    {
      'users.add_new': () => {
        posSound.playClick();
        handleOpenAddStaff();
      },
      'users.refresh': () => {
        posSound.playClick();
        fetchData();
      }
    },
    []
  );

  // Auto-compose full name when first, middle, or last name changes
  const handleNameChange = (field, val) => {
    const updated = { ...staffForm, [field]: val };
    const parts = [updated.firstName, updated.middleName, updated.lastName].map((s) => (s || '').trim()).filter(Boolean);
    updated.fullName = parts.join(' ');
    setStaffForm(updated);
  };

  // Open Add Staff
  const handleOpenAddStaff = () => {
    if (!canAddStaff) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.ADD_STAFF, 'Add Staff')}`);
      return;
    }
    setEditingStaff(null);
    setStaffForm({
      ...initialStaffForm,
      joiningDate: new Date().toISOString().split('T')[0]
    });
    setActiveStaffFormTab('personal');
    setIsAddStaffOpen(true);
  };

  useEffect(() => {
    if (!initialAction) return;
    if (initialAction === 'add') handleOpenAddStaff();
    else if (initialAction === 'roles' && canManageRoles) setActiveTab('roles');
    else if (initialAction === 'directory') setActiveTab('directory');
  }, [initialAction, navTs]);

  // Open Edit Staff
  const handleOpenEditStaff = (staff) => {
    if (!canEditStaff) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.EDIT_STAFF, 'Edit Staff')}`);
      return;
    }
    setEditingStaff(staff);
    setStaffForm({
      staffId: staff.staffId || '',
      employeeId: staff.employeeId || '',
      firstName: staff.firstName || '',
      middleName: staff.middleName || '',
      lastName: staff.lastName || '',
      fullName: staff.fullName || '',
      gender: staff.gender || 'Male',
      dateOfBirth: staff.dateOfBirth || '',
      mobile: staff.mobile || staff.phone || '',
      alternateMobile: staff.alternateMobile || '',
      email: staff.email || '',
      residentialAddress: staff.residentialAddress || staff.address || '',
      city: staff.city || '',
      state: staff.state || '',
      country: staff.country || 'India',
      pinCode: staff.pinCode || '',
      profilePhoto: staff.profilePhoto || '',
      department: staff.department || 'Pharmacy',
      designation: staff.designation || 'Staff Pharmacist',
      joiningDate: staff.joiningDate || '',
      employmentType: staff.employmentType || 'Full Time',
      employmentStatus: staff.employmentStatus || 'Active',
      reportingManager: staff.reportingManager || '',
      branch: staff.branch || 'Main Store',
      employeeNotes: staff.employeeNotes || staff.notes || '',
      username: staff.username || '',
      password: '',
      confirmPassword: '',
      role: staff.role || 'PHARMACIST',
      accountStatus: staff.accountStatus || 'Active',
      accountExpiryDate: staff.accountExpiryDate || '',
      passwordChangeRequired: staff.passwordChangeRequired || false,
      isActive: staff.isActive ?? true
    });
    setActiveStaffFormTab('personal');
    setIsAddStaffOpen(true);
  };

  // Open Profile Drawer
  const handleOpenProfile = async (staff) => {
    setProfileStaff(staff);
    setProfileTab('details');
    setProfileLoading(true);
    try {
      const [resDetail, resAct] = await Promise.all([
        api.getUser(staff.id),
        api.getUserActivity(staff.id, 50)
      ]);
      if (resDetail.success) {
        setProfileStaff(resDetail.staff || resDetail.user);
        setStaffOverrides(resDetail.overrides || []);
      }
      if (resAct.success) {
        setStaffActivities(resAct.activities || []);
      }
    } catch (err) {
      console.error('Failed to load profile details:', err);
    } finally {
      setProfileLoading(false);
    }
  };

  // Save Staff (Add / Edit)
  const handleSaveStaff = async (e) => {
    e.preventDefault();
    try {
      // Basic validation
      if (!staffForm.firstName.trim() || !staffForm.lastName.trim()) {
        alert('First name and last name are required.');
        setActiveStaffFormTab('personal');
        return;
      }
      if (!staffForm.email.trim()) {
        alert('Email is required.');
        setActiveStaffFormTab('personal');
        return;
      }
      if (!staffForm.mobile.trim()) {
        alert('Mobile contact number is required.');
        setActiveStaffFormTab('personal');
        return;
      }
      if (!editingStaff) {
        if (!staffForm.password || staffForm.password.length < 6) {
          alert('Password is required and must be at least 6 characters.');
          setActiveStaffFormTab('account');
          return;
        }
        if (staffForm.password !== staffForm.confirmPassword) {
          alert('Password and confirm password do not match.');
          setActiveStaffFormTab('account');
          return;
        }
      }

      if (editingStaff) {
        await api.updateUser(editingStaff.id, staffForm);
        posSound.playSuccess();
        alert(`✓ Staff details for "${staffForm.fullName || staffForm.firstName}" updated successfully.`);
      } else {
        await api.createUser(staffForm);
        posSound.playSuccess();
        alert(`✓ New staff member "${staffForm.fullName || staffForm.firstName}" registered successfully.`);
      }

      setIsAddStaffOpen(false);
      fetchData();
    } catch (err) {
      alert(`Save failed: ${err.message || 'Server error'}`);
    }
  };

  // Role Selection Change in Staff Form (detects '+ Add New Role')
  const handleStaffRoleChange = (e) => {
    const val = e.target.value;
    if (val === '__ADD_NEW_ROLE__') {
      // Reset dropdown to current, and open Add Role modal
      setRoleForm({
        ...initialRoleForm,
        code: '',
        name: ''
      });
      setIsAddRoleOpen(true);
      return;
    }
    setStaffForm({ ...staffForm, role: val });
  };

  // Save New Custom Role
  const handleSaveRole = async (e) => {
    e.preventDefault();
    if (!roleForm.name.trim()) {
      alert('Role name is required.');
      return;
    }
    try {
      const res = await api.createRole(roleForm);
      posSound.playSuccess();
      alert(`✓ Custom role "${res.role?.name || roleForm.name}" created successfully.`);
      setIsAddRoleOpen(false);

      // Auto-assign to staff form if open
      if (isAddStaffOpen) {
        setStaffForm((prev) => ({ ...prev, role: res.role?.id || prev.role }));
      }
      fetchData();
    } catch (err) {
      alert(`Role creation failed: ${err.message}`);
    }
  };

  // Duplicate Role
  const handleDuplicateRole = async (e) => {
    e.preventDefault();
    if (!duplicateForm.name.trim()) {
      alert('New role name is required.');
      return;
    }
    try {
      await api.duplicateRole(roleToDuplicate.id, duplicateForm);
      posSound.playSuccess();
      alert(`✓ Role duplicated as "${duplicateForm.name}" successfully.`);
      setIsDuplicateRoleOpen(false);
      fetchData();
    } catch (err) {
      alert(`Duplicate failed: ${err.message}`);
    }
  };

  // Delete Role
  const handleDeleteRole = async (role) => {
    if (role.isBuiltIn) {
      alert('Cannot delete built-in system role.');
      return;
    }
    if ((role.staffCount || 0) > 0) {
      alert(`Cannot delete role "${role.name}" because it is currently assigned to ${role.staffCount} staff member(s). Reassign them first.`);
      return;
    }
    if (!confirm(`Are you sure you want to permanently delete custom role "${role.name}"?`)) return;
    try {
      await api.deleteRole(role.id);
      posSound.playSuccess();
      alert('✓ Role deleted successfully.');
      fetchData();
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  // Reset Role Permissions to default
  const handleResetRole = async (role) => {
    if (!confirm(`Reset permissions for "${role.name}" to factory defaults?`)) return;
    try {
      await api.resetRolePermissions(role.id);
      posSound.playSuccess();
      alert(`✓ Permissions for "${role.name}" reset to factory defaults.`);
      fetchData();
    } catch (err) {
      alert(`Reset failed: ${err.message}`);
    }
  };

  // Delete Staff
  const handleDeleteStaff = async (staff) => {
    if (!confirm(`Permanently remove staff account for "${staff.fullName || staff.username}"? This cannot be undone.`)) return;
    try {
      await api.deleteUser(staff.id);
      posSound.playSuccess();
      alert('✓ Staff account deleted successfully.');
      if (profileStaff?.id === staff.id) setProfileStaff(null);
      fetchData();
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  // Execute Password Reset
  const handleExecutePasswordReset = async (e) => {
    e.preventDefault();
    if (!resetPwForm.newPassword || resetPwForm.newPassword.length < 6) {
      alert('Password must be at least 6 characters.');
      return;
    }
    if (resetPwForm.newPassword !== resetPwForm.confirmPassword) {
      alert('Passwords do not match.');
      return;
    }
    try {
      await api.resetUserPassword(resetPwStaff.id, resetPwForm);
      posSound.playSuccess();
      alert(`✓ Password reset successfully for "${resetPwStaff.fullName || resetPwStaff.username}".`);
      setResetPwStaff(null);
    } catch (err) {
      alert(`Password reset failed: ${err.message}`);
    }
  };

  // Execute Status Update
  const handleExecuteStatusUpdate = async (e) => {
    e.preventDefault();
    try {
      await api.updateUserStatus(statusChangeStaff.id, statusForm);
      posSound.playSuccess();
      alert(`✓ Status updated for "${statusChangeStaff.fullName}".`);
      setStatusChangeStaff(null);
      fetchData();
    } catch (err) {
      alert(`Status update failed: ${err.message}`);
    }
  };

  // Add Individual User Override
  const handleAddOverride = async (e) => {
    e.preventDefault();
    try {
      await api.setUserOverride(profileStaff.id, newOverride);
      posSound.playSuccess();
      const res = await api.getUser(profileStaff.id);
      if (res.success) {
        setStaffOverrides(res.overrides || []);
        setProfileStaff(res.staff || res.user);
      }
      setNewOverride({ moduleId: 'billing', action: 'view', effect: 'ALLOW', reason: '' });
    } catch (err) {
      alert(`Failed to set override: ${err.message}`);
    }
  };

  // Remove Override
  const handleRemoveOverride = async (overrideId) => {
    try {
      await api.removeUserOverride(profileStaff.id, overrideId);
      posSound.playSuccess();
      const res = await api.getUser(profileStaff.id);
      if (res.success) {
        setStaffOverrides(res.overrides || []);
        setProfileStaff(res.staff || res.user);
      }
    } catch (err) {
      alert(`Failed to remove override: ${err.message}`);
    }
  };

  // Quick Export
  const handleExport = async (format = 'csv') => {
    if (!canExportStaff) {
      posSound.playWarning();
      alert('Permission denied: Export permission required.');
      return;
    }
    posSound.playClick();
    try {
      await api.downloadFile(api.exportStaffUrl(format), `staff_records.${format}`);
    } catch (err) {
      alert('Export failed: ' + err.message);
    }
  };

  // Build sorted role options for the Add Staff dropdown
  // 1-13 Default roles in order, then custom roles, then '+ Add New Role'
  const builtInIds = new Set(DEFAULT_ROLE_ORDER.map((r) => r.id));
  const customRoles = rolesList.filter((r) => !builtInIds.has(r.id.toUpperCase()));

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto select-none animate-fade-in">
      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>{getMenuName(MENU_IDS.STAFF_MANAGEMENT, 'Staff Management')} (RBAC)</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono font-bold">
              {stats.total} Team Members
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Role-Based Access Control, Granular Permissions, Multi-Section Profiles &amp; Audit Trails
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canExportStaff && (
            <button
              onClick={() => handleExport('csv')}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
              title="Export CSV"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export CSV</span>
            </button>
          )}

          {canManageRoles && (
            <button
              onClick={() => {
                posSound.playClick();
                setRoleForm(initialRoleForm);
                setIsAddRoleOpen(true);
              }}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition shadow-xs flex items-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>+ Add New Role</span>
            </button>
          )}

          {canAddStaff && (
            <button
              onClick={handleOpenAddStaff}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-md shadow-emerald-600/20 flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ {getWindowTitle(WINDOW_IDS.ADD_STAFF, 'Add Staff')}</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Stat Telemetry Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Total Staff</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">{stats.total}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Registered Accounts</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Active Operators</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-2">{stats.active}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Can login to terminals</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Suspended / Inactive</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-rose-600 mt-2">{stats.inactive + stats.suspended}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Terminal access blocked</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Available Roles</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-purple-600 mt-2">{rolesList.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{customRoles.length} Custom Roles</div>
        </div>
      </div>

      {/* ── Main Navigation Tabs ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => {
            posSound.playClick();
            setActiveTab('directory');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'directory'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Staff Directory</span>
        </button>

        <button
          onClick={() => {
            posSound.playClick();
            setActiveTab('roles');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'roles'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Shield className="w-4 h-4 text-amber-400" />
          <span>Role Management ({rolesList.length})</span>
        </button>

        <button
          onClick={() => {
            posSound.playClick();
            setActiveTab('matrix');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'matrix'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Sliders className="w-4 h-4 text-emerald-400" />
          <span>Permission Matrix</span>
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: STAFF DIRECTORY */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-soft flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search staff by name, email, employee ID, mobile…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
              {/* Role Filter */}
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Roles</option>
                {rolesList.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>

              <button
                onClick={fetchData}
                className="p-2 border border-slate-200 rounded-xl hover:bg-slate-100 text-slate-600 transition"
                title="Refresh Table"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Staff Table */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Staff ID</th>
                    <th className="py-3 px-4">Employee ID</th>
                    <th className="py-3 px-4">Full Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-3">Mobile</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan="9" className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-slate-300" />
                        Loading staff records…
                      </td>
                    </tr>
                  ) : staffList.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-12 text-center text-slate-400">
                        <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        No staff members found matching your search criteria.
                      </td>
                    </tr>
                  ) : (
                    staffList.map((s) => {
                      const isSuperAdmin = (s.role || '').toUpperCase() === 'SUPER_ADMIN';
                      const isActive = boolActive(s);
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/80 transition group">
                          {/* Staff ID */}
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {s.staffId || s.id.slice(0, 8)}
                          </td>

                          {/* Employee ID */}
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {s.employeeId || '—'}
                          </td>

                          {/* Full Name */}
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 flex items-center gap-2">
                              <span>{s.fullName || s.username}</span>
                              {isSuperAdmin && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px] font-black">
                                  SUPER ADMIN
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">{s.designation || 'Staff'}</div>
                          </td>

                          {/* Email */}
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {s.email || '—'}
                          </td>

                          {/* Mobile */}
                          <td className="py-3 px-3 font-mono text-slate-600">
                            {s.mobile || s.phone || '—'}
                          </td>

                          {/* Department */}
                          <td className="py-3 px-3 text-slate-700 font-semibold">
                            {s.department || 'Pharmacy'}
                          </td>

                          {/* Role */}
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                              {s.role}
                            </span>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3 text-center">
                            {isActive ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                Active
                              </span>
                            ) : s.accountStatus === 'Suspended' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                Suspended
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                Inactive
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => handleOpenProfile(s)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                                title="View Complete Profile & Activities"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleOpenEditStaff(s)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition"
                                title="Edit Staff Details"
                              >
                                <Edit className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => {
                                  setResetPwStaff(s);
                                  setResetPwForm({ newPassword: '', confirmPassword: '', passwordChangeRequired: false });
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition"
                                title="Reset Password"
                              >
                                <Key className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => {
                                  setStatusChangeStaff(s);
                                  setStatusForm({
                                    accountStatus: s.accountStatus || 'Active',
                                    employmentStatus: s.employmentStatus || 'Active',
                                    reason: ''
                                  });
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-purple-600 hover:bg-purple-50 transition"
                                title="Change Account / Employment Status"
                              >
                                <Sliders className="w-4 h-4" />
                              </button>

                              {!isSuperAdmin && (
                                <button
                                  onClick={() => handleDeleteStaff(s)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                  title="Delete Staff Member"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: ROLE MANAGEMENT */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'roles' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white rounded-2xl p-4 border border-slate-200/90 shadow-soft">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900">Configured Role Templates</h3>
              <p className="text-xs text-slate-500">13 predefined roles and unlimited custom business roles</p>
            </div>
            <button
              onClick={() => {
                setRoleForm(initialRoleForm);
                setIsAddRoleOpen(true);
              }}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Create Custom Role</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rolesList.map((r) => {
              const isBuiltIn = !!r.isBuiltIn;
              const staffCount = r.staffCount || 0;
              return (
                <div
                  key={r.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-soft flex flex-col justify-between space-y-4 hover:border-slate-300 transition"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs ${
                          r.id === 'SUPER_ADMIN' ? 'bg-amber-100 text-amber-800' :
                          r.id === 'ADMIN' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
                        }`}>
                          <Shield className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-black text-sm text-slate-900">{r.name}</div>
                          <div className="font-mono text-[10px] text-slate-400">{r.id}</div>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isBuiltIn ? 'bg-slate-100 text-slate-600 border border-slate-200' : 'bg-purple-100 text-purple-700 border border-purple-200'
                      }`}>
                        {isBuiltIn ? 'Predefined' : 'Custom'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed min-h-[3rem]">
                      {r.description || 'Custom role with tailored permissions.'}
                    </p>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 font-semibold text-slate-500">
                      <span>Assigned Staff:</span>
                      <span className="font-black text-slate-900">{staffCount} member(s)</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setRoleToDuplicate(r);
                        setDuplicateForm({
                          name: `${r.name} (Copy)`,
                          code: `${r.id}_COPY`,
                          description: `Duplicated from ${r.name}`
                        });
                        setIsDuplicateRoleOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-1"
                      title="Duplicate Role"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Duplicate</span>
                    </button>

                    {isBuiltIn ? (
                      <button
                        onClick={() => handleResetRole(r)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-1"
                        title="Restore Factory Defaults"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Defaults</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleDeleteRole(r)}
                        disabled={staffCount > 0}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                          staffCount > 0
                            ? 'bg-slate-50 text-slate-300 cursor-not-allowed'
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-600'
                        }`}
                        title={staffCount > 0 ? 'Cannot delete: assigned to staff' : 'Delete Role'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: PERMISSION MATRIX */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'matrix' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900">Module-Wise Permission Matrix</h3>
              <p className="text-xs text-slate-500">Cross-tabular display of action authorities by role</p>
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {modulesList.length} Modules &bull; {ALL_PERMISSION_ACTIONS.length} Action Types
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                  <th className="py-2.5 px-3">Module</th>
                  {rolesList.map((r) => (
                    <th key={r.id} className="py-2.5 px-2 text-center whitespace-nowrap">
                      {r.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modulesList.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50 transition">
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      <div>{m.name}</div>
                      <div className="font-mono text-[10px] text-slate-400">{m.id}</div>
                    </td>
                    {rolesList.map((r) => {
                      const acts = (roleMatrix[r.id] && roleMatrix[r.id][m.id]) || [];
                      const isSuper = r.id === 'SUPER_ADMIN' || r.id === 'ADMIN';
                      const hasView = acts.includes('view') || isSuper;
                      const hasWrite = acts.includes('add') || acts.includes('edit') || isSuper;

                      return (
                        <td key={r.id} className="py-2.5 px-2 text-center">
                          {isSuper ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                              FULL
                            </span>
                          ) : acts.length > 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold" title={acts.join(', ')}>
                              {acts.length} actions
                            </span>
                          ) : (
                            <span className="text-slate-300">&mdash;</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODAL 1: ADD / EDIT STAFF MODAL */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {isAddStaffOpen && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setIsAddStaffOpen(false)}
          >
            <div
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4 max-h-[92vh] flex flex-col"
              style={{ boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-shrink-0">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-emerald-600" />
                    <span>{editingStaff ? `${getWindowTitle(WINDOW_IDS.EDIT_STAFF, 'Edit Staff')}: ${editingStaff.fullName}` : getWindowTitle(WINDOW_IDS.ADD_STAFF, 'Add Staff')}</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Complete personal details, employment designation, login credentials and role assignment
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddStaffOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Navigation Tabs */}
              <div className="flex items-center gap-1 border-b border-slate-100 pb-2 flex-shrink-0 text-xs">
                {[
                  { id: 'personal', label: 'A. Personal Information' },
                  { id: 'employment', label: 'B. Employment Info' },
                  { id: 'account', label: 'C. Account & Login' },
                  { id: 'role', label: 'D. Role & Assignment' }
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveStaffFormTab(t.id)}
                    className={`px-3 py-1.5 rounded-xl font-bold transition ${
                      activeStaffFormTab === t.id
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Scrollable Form Body */}
              <form onSubmit={handleSaveStaff} className="flex-1 overflow-y-auto pr-1 space-y-4 text-xs">
                {/* ── SECTION A: PERSONAL INFO ── */}
                {activeStaffFormTab === 'personal' && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">First Name *</label>
                        <input
                          type="text"
                          required
                          value={staffForm.firstName}
                          onChange={(e) => handleNameChange('firstName', e.target.value)}
                          placeholder="e.g. Ramesh"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Middle Name</label>
                        <input
                          type="text"
                          value={staffForm.middleName}
                          onChange={(e) => handleNameChange('middleName', e.target.value)}
                          placeholder="e.g. Kumar"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Last Name *</label>
                        <input
                          type="text"
                          required
                          value={staffForm.lastName}
                          onChange={(e) => handleNameChange('lastName', e.target.value)}
                          placeholder="e.g. Patil"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Full Composed Name</label>
                        <input
                          type="text"
                          readOnly
                          value={staffForm.fullName}
                          className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-xl text-slate-600 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Staff ID (Auto-Generated)</label>
                        <input
                          type="text"
                          readOnly
                          value={staffForm.staffId || 'STF-AUTO'}
                          className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-xl font-mono text-slate-600 font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Email Address * (Unique)</label>
                        <input
                          type="email"
                          required
                          value={staffForm.email}
                          onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                          placeholder="pharmacist@aarogyam.com"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Mobile Number *</label>
                        <input
                          type="tel"
                          required
                          value={staffForm.mobile}
                          onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value })}
                          placeholder="+91 98765 43210"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Alternate Mobile</label>
                        <input
                          type="tel"
                          value={staffForm.alternateMobile}
                          onChange={(e) => setStaffForm({ ...staffForm, alternateMobile: e.target.value })}
                          placeholder="Optional"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Gender</label>
                        <select
                          value={staffForm.gender}
                          onChange={(e) => setStaffForm({ ...staffForm, gender: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                        >
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Date of Birth</label>
                        <input
                          type="date"
                          value={staffForm.dateOfBirth}
                          onChange={(e) => setStaffForm({ ...staffForm, dateOfBirth: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Residential Address</label>
                      <input
                        type="text"
                        value={staffForm.residentialAddress}
                        onChange={(e) => setStaffForm({ ...staffForm, residentialAddress: e.target.value })}
                        placeholder="House / Flat No., Street, Area"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">City</label>
                        <input
                          type="text"
                          value={staffForm.city}
                          onChange={(e) => setStaffForm({ ...staffForm, city: e.target.value })}
                          placeholder="e.g. Pune"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">State</label>
                        <input
                          type="text"
                          value={staffForm.state}
                          onChange={(e) => setStaffForm({ ...staffForm, state: e.target.value })}
                          placeholder="Maharashtra"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Country</label>
                        <input
                          type="text"
                          value={staffForm.country}
                          onChange={(e) => setStaffForm({ ...staffForm, country: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">PIN Code</label>
                        <input
                          type="text"
                          value={staffForm.pinCode}
                          onChange={(e) => setStaffForm({ ...staffForm, pinCode: e.target.value })}
                          placeholder="411001"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* ── SECTION B: EMPLOYMENT INFO ── */}
                {activeStaffFormTab === 'employment' && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Employee ID</label>
                        <input
                          type="text"
                          value={staffForm.employeeId}
                          onChange={(e) => setStaffForm({ ...staffForm, employeeId: e.target.value })}
                          placeholder="e.g. EMP-101"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Department</label>
                        <input
                          type="text"
                          value={staffForm.department}
                          onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                          placeholder="e.g. Pharmacy / Front Desk"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Designation</label>
                        <input
                          type="text"
                          value={staffForm.designation}
                          onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                          placeholder="e.g. Chief Pharmacist"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Joining Date</label>
                        <input
                          type="date"
                          value={staffForm.joiningDate}
                          onChange={(e) => setStaffForm({ ...staffForm, joiningDate: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Employment Type</label>
                        <select
                          value={staffForm.employmentType}
                          onChange={(e) => setStaffForm({ ...staffForm, employmentType: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                        >
                          <option value="Full Time">Full Time</option>
                          <option value="Part Time">Part Time</option>
                          <option value="Contract">Contract</option>
                          <option value="Temporary">Temporary</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Employment Status</label>
                        <select
                          value={staffForm.employmentStatus}
                          onChange={(e) => setStaffForm({ ...staffForm, employmentStatus: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
                        >
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                          <option value="Suspended">Suspended</option>
                          <option value="Resigned">Resigned</option>
                          <option value="Terminated">Terminated</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Reporting Manager</label>
                        <input
                          type="text"
                          value={staffForm.reportingManager}
                          onChange={(e) => setStaffForm({ ...staffForm, reportingManager: e.target.value })}
                          placeholder="e.g. Dr. Kulkarni"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Branch / Store</label>
                        <input
                          type="text"
                          value={staffForm.branch}
                          onChange={(e) => setStaffForm({ ...staffForm, branch: e.target.value })}
                          placeholder="e.g. Main Complex"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Employee Notes</label>
                      <textarea
                        rows="2"
                        value={staffForm.employeeNotes}
                        onChange={(e) => setStaffForm({ ...staffForm, employeeNotes: e.target.value })}
                        placeholder="Internal notes regarding duties, shift timings, certifications…"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      ></textarea>
                    </div>
                  </div>
                )}

                {/* ── SECTION C: ACCOUNT & LOGIN ── */}
                {activeStaffFormTab === 'account' && (
                  <div className="space-y-4 animate-fade-in">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Login Email Address *</label>
                      <input
                        type="email"
                        required
                        value={staffForm.email}
                        onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                        placeholder="Used as primary login identifier"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {editingStaff ? 'New Password (Leave blank to keep existing)' : 'Password * (Min 6 chars)'}
                        </label>
                        <input
                          type="password"
                          required={!editingStaff}
                          value={staffForm.password}
                          onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                          placeholder="••••••••"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Confirm Password</label>
                        <input
                          type="password"
                          value={staffForm.confirmPassword}
                          onChange={(e) => setStaffForm({ ...staffForm, confirmPassword: e.target.value })}
                          placeholder="••••••••"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Account Status</label>
                        <select
                          value={staffForm.accountStatus}
                          onChange={(e) => setStaffForm({ ...staffForm, accountStatus: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
                        >
                          <option value="Active">Active (Permitted to log in)</option>
                          <option value="Inactive">Inactive (Login disabled)</option>
                          <option value="Suspended">Suspended (Access blocked)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Account Expiry Date (Optional)</label>
                        <input
                          type="date"
                          value={staffForm.accountExpiryDate}
                          onChange={(e) => setStaffForm({ ...staffForm, accountExpiryDate: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={staffForm.passwordChangeRequired}
                          onChange={(e) => setStaffForm({ ...staffForm, passwordChangeRequired: e.target.checked })}
                          className="rounded text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="font-bold text-slate-700">Require Password Change at Next Login</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* ── SECTION D: ROLE & PERMISSION ASSIGNMENT ── */}
                {activeStaffFormTab === 'role' && (
                  <div className="space-y-4 animate-fade-in">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Assigned Role Authority *
                      </label>
                      <p className="text-[11px] text-slate-500 mb-2">
                        Select a standard template or custom role. To define a new business role, choose the final option.
                      </p>

                      {/* Dropdown with exact 1-13 predefined roles, custom roles, and + Add New Role as final */}
                      <select
                        value={staffForm.role}
                        onChange={handleStaffRoleChange}
                        className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white font-bold text-slate-900 text-xs shadow-xs"
                      >
                        <optgroup label="Standard Roles">
                          {DEFAULT_ROLE_ORDER.map((r, idx) => (
                            <option key={r.id} value={r.id}>
                              {idx + 1}. {r.name} — ({r.desc})
                            </option>
                          ))}
                        </optgroup>

                        {customRoles.length > 0 && (
                          <optgroup label="Custom Roles">
                            {customRoles.map((r, idx) => (
                              <option key={r.id} value={r.id}>
                                {14 + idx}. {r.name} — (Custom)
                              </option>
                            ))}
                          </optgroup>
                        )}

                        <optgroup label="Create Role">
                          <option value="__ADD_NEW_ROLE__" className="text-emerald-700 font-black">
                            + Add New Role
                          </option>
                        </optgroup>
                      </select>
                    </div>

                    {/* Role Description Card */}
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">Selected Role Overview</span>
                        <span className="font-mono text-[10px] text-slate-500">{staffForm.role}</span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {rolesList.find((r) => r.id === staffForm.role)?.description ||
                          DEFAULT_ROLE_ORDER.find((r) => r.id === staffForm.role)?.desc ||
                          'Role with customized module authorities.'}
                      </p>
                      <div className="text-[11px] text-slate-500 pt-1">
                        Note: You can grant or restrict additional permissions for this individual staff member later via the <strong>Staff Profile &rarr; Overrides</strong> tab without altering the base role template.
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer Buttons */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsAddStaffOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                  >
                    Cancel
                  </button>

                  <div className="flex items-center gap-2">
                    {activeStaffFormTab !== 'role' ? (
                      <button
                        type="button"
                        onClick={() => {
                          const tabs = ['personal', 'employment', 'account', 'role'];
                          const nextIdx = tabs.indexOf(activeStaffFormTab) + 1;
                          if (nextIdx < tabs.length) setActiveStaffFormTab(tabs[nextIdx]);
                        }}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl flex items-center gap-1"
                      >
                        <span>Next Step</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    ) : null}

                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs flex items-center gap-1.5"
                    >
                      <Save className="w-4 h-4" />
                      <span>{editingStaff ? 'Update Staff Member' : 'Save & Register Staff'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </GlobalModalPortal>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODAL 2: ADD / EDIT ROLE MODAL */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {isAddRoleOpen && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setIsAddRoleOpen(false)}
          >
            <div
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
              style={{ boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-amber-500" />
                  <span>Create Custom Role</span>
                </h3>
                <button type="button" onClick={() => setIsAddRoleOpen(false)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleSaveRole} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Role Name *</label>
                  <input
                    type="text"
                    required
                    value={roleForm.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      const code = name.toUpperCase().replace(/[^A-Z0-9]/g, '_');
                      setRoleForm({ ...roleForm, name, code });
                    }}
                    placeholder="e.g. Senior Cashier"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Role Code * (Unique Identifier)</label>
                  <input
                    type="text"
                    required
                    value={roleForm.code}
                    onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. SENIOR_CASHIER"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Department</label>
                    <input
                      type="text"
                      value={roleForm.department}
                      onChange={(e) => setRoleForm({ ...roleForm, department: e.target.value })}
                      placeholder="e.g. Billing"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Copy From Role</label>
                    <select
                      value={roleForm.copyFromRoleId}
                      onChange={(e) => setRoleForm({ ...roleForm, copyFromRoleId: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="">Start from Scratch</option>
                      {rolesList.map((r) => (
                        <option key={r.id} value={r.id}>
                          Copy: {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Role Description</label>
                  <textarea
                    rows="2"
                    value={roleForm.description}
                    onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                    placeholder="Explain the duties and scope of this role…"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  ></textarea>
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsAddRoleOpen(false)}
                    className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs"
                  >
                    Save & Assign Role
                  </button>
                </div>
              </form>
            </div>
          </div>
        </GlobalModalPortal>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODAL 3: DUPLICATE ROLE MODAL */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {isDuplicateRoleOpen && roleToDuplicate && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setIsDuplicateRoleOpen(false)}
          >
            <div
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <Copy className="w-4 h-4 text-blue-600" />
                  <span>Duplicate Role: {roleToDuplicate.name}</span>
                </h3>
                <button type="button" onClick={() => setIsDuplicateRoleOpen(false)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleDuplicateRole} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">New Role Name *</label>
                  <input
                    type="text"
                    required
                    value={duplicateForm.name}
                    onChange={(e) => setDuplicateForm({ ...duplicateForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">New Role Code *</label>
                  <input
                    type="text"
                    required
                    value={duplicateForm.code}
                    onChange={(e) => setDuplicateForm({ ...duplicateForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Description</label>
                  <input
                    type="text"
                    value={duplicateForm.description}
                    onChange={(e) => setDuplicateForm({ ...duplicateForm, description: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsDuplicateRoleOpen(false)}
                    className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl"
                  >
                    Duplicate Role
                  </button>
                </div>
              </form>
            </div>
          </div>
        </GlobalModalPortal>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODAL 4: STAFF PROFILE & ACTIVITY DRAWER */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {profileStaff && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setProfileStaff(null)}
          >
            <div
              className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4 max-h-[92vh] flex flex-col"
              style={{ boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 font-black text-lg flex items-center justify-center">
                    {(profileStaff.firstName || profileStaff.fullName || 'S')[0].toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      <span>{profileStaff.fullName || profileStaff.username}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                        {profileStaff.role}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 font-mono">
                      Staff ID: {profileStaff.staffId} &bull; Emp ID: {profileStaff.employeeId || '—'} &bull; {profileStaff.email}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setProfileStaff(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Profile Sub-Tabs */}
              <div className="flex items-center gap-1 border-b border-slate-100 pb-2 flex-shrink-0 text-xs">
                {[
                  { id: 'details', label: 'Personal & Employment', icon: Users },
                  { id: 'overrides', label: 'Individual Overrides', icon: Sliders },
                  { id: 'activity', label: 'Activity Audit Log', icon: History }
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setProfileTab(t.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition ${
                        profileTab === t.id
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Profile Body */}
              <div className="flex-1 overflow-y-auto pr-1 text-xs space-y-4">
                {/* ── Sub-Tab 1: Details ── */}
                {profileTab === 'details' && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-2">
                      <div className="font-bold text-slate-900 text-xs border-b border-slate-200 pb-1">
                        Personal Information
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <div><span className="text-slate-400 block">Mobile:</span><span className="font-bold">{profileStaff.mobile || profileStaff.phone || '—'}</span></div>
                        <div><span className="text-slate-400 block">Gender:</span><span className="font-bold">{profileStaff.gender || '—'}</span></div>
                        <div><span className="text-slate-400 block">DOB:</span><span className="font-bold">{profileStaff.dateOfBirth || '—'}</span></div>
                        <div><span className="text-slate-400 block">City:</span><span className="font-bold">{profileStaff.city || '—'}</span></div>
                        <div><span className="text-slate-400 block">State:</span><span className="font-bold">{profileStaff.state || '—'}</span></div>
                        <div><span className="text-slate-400 block">PIN:</span><span className="font-mono font-bold">{profileStaff.pinCode || '—'}</span></div>
                        <div className="col-span-2 sm:col-span-3"><span className="text-slate-400 block">Address:</span><span className="font-bold">{profileStaff.residentialAddress || profileStaff.address || '—'}</span></div>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-2">
                      <div className="font-bold text-slate-900 text-xs border-b border-slate-200 pb-1">
                        Employment & Terminal Governance
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <div><span className="text-slate-400 block">Department:</span><span className="font-bold">{profileStaff.department || '—'}</span></div>
                        <div><span className="text-slate-400 block">Designation:</span><span className="font-bold">{profileStaff.designation || '—'}</span></div>
                        <div><span className="text-slate-400 block">Joining Date:</span><span className="font-bold">{profileStaff.joiningDate || '—'}</span></div>
                        <div><span className="text-slate-400 block">Employment Type:</span><span className="font-bold">{profileStaff.employmentType || '—'}</span></div>
                        <div><span className="text-slate-400 block">Account Status:</span><span className="font-bold text-emerald-600">{profileStaff.accountStatus || 'Active'}</span></div>
                        <div><span className="text-slate-400 block">Branch:</span><span className="font-bold">{profileStaff.branch || 'Main Store'}</span></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Sub-Tab 2: Individual Overrides ── */}
                {profileTab === 'overrides' && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-xs">
                      <strong>Explicit Overrides:</strong> Customize permissions for this individual staff member without altering their base role template ({profileStaff.role}). <strong>DENY</strong> takes precedence over inherited grants.
                    </div>

                    {/* Add Override Form */}
                    <form onSubmit={handleAddOverride} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                      <div className="font-bold text-slate-900">Add Individual Permission Override</div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="block text-slate-500 mb-1">Module</label>
                          <select
                            value={newOverride.moduleId}
                            onChange={(e) => setNewOverride({ ...newOverride, moduleId: e.target.value })}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                          >
                            {modulesList.map((m) => (
                              <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-500 mb-1">Action</label>
                          <select
                            value={newOverride.action}
                            onChange={(e) => setNewOverride({ ...newOverride, action: e.target.value })}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                          >
                            {ALL_PERMISSION_ACTIONS.map((a) => (
                              <option key={a} value={a}>{a}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-500 mb-1">Effect</label>
                          <select
                            value={newOverride.effect}
                            onChange={(e) => setNewOverride({ ...newOverride, effect: e.target.value })}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-bold"
                          >
                            <option value="ALLOW" className="text-emerald-700">ALLOW (Grant)</option>
                            <option value="DENY" className="text-rose-700">DENY (Explicit Restrict)</option>
                          </select>
                        </div>

                        <div className="flex items-end">
                          <button
                            type="submit"
                            className="w-full py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg shadow-xs"
                          >
                            Apply Override
                          </button>
                        </div>
                      </div>
                    </form>

                    {/* Active Overrides List */}
                    <div className="space-y-2">
                      <div className="font-bold text-slate-900">Active Individual Overrides ({staffOverrides.length})</div>
                      {staffOverrides.length === 0 ? (
                        <div className="text-slate-400 text-center py-6">
                          No individual overrides assigned. All permissions are inherited from {profileStaff.role}.
                        </div>
                      ) : (
                        staffOverrides.map((ovr) => (
                          <div
                            key={ovr.id}
                            className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl shadow-xs"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900 capitalize">{ovr.moduleId}</span>
                                <span className="text-slate-400">&bull;</span>
                                <span className="font-mono text-slate-600">{ovr.action}</span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                  ovr.effect === 'ALLOW' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                }`}>
                                  {ovr.effect}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                Granted by {ovr.grantedBy} &bull; {ovr.grantedAt ? new Date(ovr.grantedAt).toLocaleString() : ''}
                              </div>
                            </div>
                            <button
                              onClick={() => handleRemoveOverride(ovr.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              title="Remove Override"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* ── Sub-Tab 3: Staff Activity History ── */}
                {profileTab === 'activity' && (
                  <div className="space-y-3 animate-fade-in">
                    <div className="font-bold text-slate-900 flex items-center justify-between">
                      <span>Operational Activities ({staffActivities.length})</span>
                      <span className="text-slate-400 text-[11px]">Audit records, bills, purchases and returns</span>
                    </div>

                    {profileLoading ? (
                      <div className="text-center py-8 text-slate-400">Loading activity trail…</div>
                    ) : staffActivities.length === 0 ? (
                      <div className="text-center py-8 text-slate-400">
                        No activity records found for this operator yet.
                      </div>
                    ) : (
                      staffActivities.map((act, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-2xl shadow-xs"
                        >
                          <div className="mt-0.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${act.badge}`}>
                              {act.type}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-slate-900">{act.title}</div>
                            <div className="text-slate-600 text-[11px] truncate">{act.description}</div>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 whitespace-nowrap">
                            {act.timestamp ? new Date(act.timestamp).toLocaleString() : '—'}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Close Button */}
              <div className="pt-2 border-t border-slate-100 flex justify-end flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setProfileStaff(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  Close Profile
                </button>
              </div>
            </div>
          </div>
        </GlobalModalPortal>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODAL 5: PASSWORD RESET MODAL */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {resetPwStaff && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setResetPwStaff(null)}
          >
            <div
              className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <Key className="w-4 h-4 text-amber-500" />
                  <span>Reset Password: {resetPwStaff.fullName || resetPwStaff.username}</span>
                </h3>
                <button type="button" onClick={() => setResetPwStaff(null)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleExecutePasswordReset} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">New Password * (Min 6 chars)</label>
                  <input
                    type="password"
                    required
                    value={resetPwForm.newPassword}
                    onChange={(e) => setResetPwForm({ ...resetPwForm, newPassword: e.target.value })}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Confirm New Password *</label>
                  <input
                    type="password"
                    required
                    value={resetPwForm.confirmPassword}
                    onChange={(e) => setResetPwForm({ ...resetPwForm, confirmPassword: e.target.value })}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetPwForm.passwordChangeRequired}
                      onChange={(e) => setResetPwForm({ ...resetPwForm, passwordChangeRequired: e.target.checked })}
                      className="rounded text-emerald-600"
                    />
                    <span className="font-bold text-slate-700">Require Change at First Login</span>
                  </label>
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setResetPwStaff(null)}
                    className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </div>
          </div>
        </GlobalModalPortal>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODAL 6: STATUS CHANGE MODAL */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {statusChangeStaff && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setStatusChangeStaff(null)}
          >
            <div
              className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-purple-600" />
                  <span>Update Account Status: {statusChangeStaff.fullName}</span>
                </h3>
                <button type="button" onClick={() => setStatusChangeStaff(null)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleExecuteStatusUpdate} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Account Login Access</label>
                  <select
                    value={statusForm.accountStatus}
                    onChange={(e) => setStatusForm({ ...statusForm, accountStatus: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
                  >
                    <option value="Active">Active (Normal Terminal Access)</option>
                    <option value="Inactive">Inactive (Login Blocked)</option>
                    <option value="Suspended">Suspended (Disciplinary / Hold)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Employment Status</label>
                  <select
                    value={statusForm.employmentStatus}
                    onChange={(e) => setStatusForm({ ...statusForm, employmentStatus: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Resigned">Resigned</option>
                    <option value="Terminated">Terminated</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Reason for Status Change</label>
                  <textarea
                    rows="2"
                    value={statusForm.reason}
                    onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })}
                    placeholder="Provide audit rationale for this change…"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  ></textarea>
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setStatusChangeStaff(null)}
                    className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl"
                  >
                    Apply Status
                  </button>
                </div>
              </form>
            </div>
          </div>
        </GlobalModalPortal>
      )}
    </div>
  );
}

function boolActive(staff) {
  if (staff.accountStatus && staff.accountStatus !== 'Active') return false;
  if (staff.employmentStatus && ['Inactive', 'Suspended', 'Resigned', 'Terminated'].includes(staff.employmentStatus)) return false;
  return bool(staff.isActive);
}

function bool(val) {
  return str(val).toLowerCase() in ['true', '1'] || val === true;
}

function str(val) {
  return String(val ?? '');
}
