import React, { useState, useEffect, useRef } from 'react';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  Users,
  Search,
  Plus,
  Edit,
  Trash2,
  Phone,
  Mail,
  MapPin,
  Building2,
  CheckCircle2,
  X,
  CreditCard,
  AlertCircle,
  AlertTriangle,
  Stethoscope,
  UserRound,
  TrendingDown,
  IndianRupee,
  UserPlus2,
  Download,
  Upload,
  FileSpreadsheet,
  FileText,
  Tag,
  RefreshCw,
  Eye,
  Filter,
  CheckSquare,
  Square,
  ShieldAlert,
  Percent,
  Calendar,
  Layers
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import CustomerModal from '../components/CustomerModal';
import CustomerProfileModal from '../components/CustomerProfileModal';
import CustomerPaymentModal from '../components/CustomerPaymentModal';
import CustomerImportModal from '../components/CustomerImportModal';
import CustomerExportModal from '../components/CustomerExportModal';
import CustomerCategoriesModal from '../components/CustomerCategoriesModal';
import CustomerReportsModal from '../components/CustomerReportsModal';

export default function CustomersPage({ initialAction = null, navTs = 0 }) {
  const { canOpenWindow, hasPermission } = useModules();
  const canAdd = hasPermission('customers', 'add');
  const canEdit = hasPermission('customers', 'edit');
  const canDelete = hasPermission('customers', 'delete');
  const canImport = hasPermission('customers', 'import');
  const canExport = hasPermission('customers', 'export');
  const canCollectPayment = canOpenWindow(WINDOW_IDS.PATIENT_PAYMENT_ENTRY) || hasPermission('payments', 'add') || canEdit;
  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState({
    totalCustomers: 0,
    activeCustomers: 0,
    newThisMonth: 0,
    returningCustomers: 0,
    inactiveCustomers: 0,
    totalOutstanding: 0,
    totalRevenue: 0
  });

  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedGender, setSelectedGender] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [hasDueOnly, setHasDueOnly] = useState(false);

  // Multi-Selection for batch actions
  const [selectedIds, setSelectedIds] = useState([]);

  // Strict Single Modal State
  // Values: null | 'add_edit' | 'profile' | 'payment' | 'import' | 'export' | 'categories' | 'reports'
  const [activeModal, setActiveModal] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const searchInputRef = useRef(null);

  // Centralized Shortcuts Registration for Customers
  useContextShortcuts(
    'customers',
    {
      'customers.search': () => {
        posSound.playClick();
        searchInputRef.current?.focus();
      },
      'customers.add_new': () => handleOpenAdd(),
      'customers.edit_selected': () => {
        const target = selectedCustomer || (customers.length > 0 ? customers[0] : null);
        if (target) handleOpenEdit(target);
      },
      'customers.collect_payment': () => {
        const target = selectedCustomer || (customers.length > 0 ? customers[0] : null);
        if (target) handleOpenPayment(target);
      },
      'customers.import': () => handleOpenImport(),
      'customers.export': () => handleOpenExport(),
      'customers.reports': () => handleOpenReports(),
      'customers.refresh': () => {
        posSound.playClick();
        fetchCustomers();
        fetchStats();
      }
    },
    [customers, selectedCustomer, canAdd, canEdit, canImport, canExport, canCollectPayment]
  );

  // Categories list for filter dropdown
  const [categories, setCategories] = useState([]);

  // Notification Toast
  const [toastMessage, setToastMessage] = useState('');
  const showToast = (msg, duration = 3000) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), duration);
  };

  // Fetch Customers
  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const res = await api.getCustomers(
        search,
        selectedCategory,
        selectedGender,
        selectedStatus,
        hasDueOnly
      );
      if (res.success) {
        setCustomers(res.customers || []);
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      showToast('Error loading customer directory');
    } finally {
      setLoading(false);
    }
  };

  // Fetch KPI Stats
  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const res = await api.getCustomerStats();
      if (res.success && res.stats) {
        setStats(res.stats);
      }
    } catch (err) {
      console.error('Error fetching customer stats:', err);
    } finally {
      setStatsLoading(false);
    }
  };

  // Fetch Categories
  const fetchCategories = async () => {
    try {
      const res = await api.getCustomerCategories();
      if (res.success) {
        setCategories(res.categories || []);
      }
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [search, selectedCategory, selectedGender, selectedStatus, hasDueOnly]);

  useEffect(() => {
    fetchStats();
    fetchCategories();
  }, []);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl+Alt+A: Add Customer
      if (e.ctrlKey && e.altKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        handleOpenAdd();
        return;
      }
      // Ctrl+Alt+R: Refresh
      if (e.ctrlKey && e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        handleRefresh();
        return;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleRefresh = () => {
    posSound.playClick();
    fetchCustomers();
    fetchStats();
    showToast('Customer directory refreshed');
  };

  // Modal Openers (Mutually Exclusive + RBAC Window Enforced)
  const handleOpenAdd = () => {
    if (!canAdd || !canOpenWindow(WINDOW_IDS.ADD_PATIENT)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.ADD_PATIENT, 'Add Patient')}`);
      return;
    }
    posSound.playClick();
    setEditingCustomer(null);
    setActiveModal('add_edit');
  };

  const handleOpenEdit = (c) => {
    if (!canEdit || !canOpenWindow(WINDOW_IDS.EDIT_PATIENT)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.EDIT_PATIENT, 'Edit Patient')}`);
      return;
    }
    posSound.playClick();
    setEditingCustomer(c);
    setActiveModal('add_edit');
  };

  const handleOpenProfile = (c) => {
    if (!canOpenWindow(WINDOW_IDS.PATIENT_DETAILS)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.PATIENT_DETAILS, 'Patient Details')}`);
      return;
    }
    posSound.playClick();
    setSelectedCustomer(c);
    setActiveModal('profile');
  };

  const handleOpenPayment = (c) => {
    if (!canCollectPayment) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.PATIENT_PAYMENT_ENTRY, 'Patient Payment Entry')}`);
      return;
    }
    posSound.playClick();
    setSelectedCustomer(c);
    setActiveModal('payment');
  };

  const handleOpenImport = () => {
    if (!canImport || !canOpenWindow(WINDOW_IDS.IMPORT_PATIENTS)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.IMPORT_PATIENTS, 'Import Patients')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('import');
  };

  const handleOpenExport = () => {
    if (!canExport || !canOpenWindow(WINDOW_IDS.EXPORT_PATIENTS)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.EXPORT_PATIENTS, 'Export Patients')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('export');
  };

  const handleOpenCategories = () => {
    if (!canEdit || !canOpenWindow(WINDOW_IDS.PATIENT_CATEGORIES)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.PATIENT_CATEGORIES, 'Patient Categories')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('categories');
  };

  const handleOpenReports = () => {
    if (!canOpenWindow(WINDOW_IDS.PATIENT_REPORTS)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.PATIENT_REPORTS, 'Patient Reports')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('reports');
  };

  useEffect(() => {
    if (!initialAction || loading) return;
    if (initialAction === 'add') handleOpenAdd();
    else if (initialAction === 'import') handleOpenImport();
    else if (initialAction === 'export') handleOpenExport();
    else if (initialAction === 'payment' && customers.length > 0) {
      const dueCust = customers.find((c) => Number(c.outstandingBalance || c.currentCredit || 0) > 0) || customers[0];
      if (dueCust) handleOpenPayment(dueCust);
    }
  }, [initialAction, navTs]);

  // Row selection handlers
  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === customers.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(customers.map((c) => c.customerId || c.id));
    }
  };

  const handleDelete = async (c) => {
    const name = c.name || c.firstName || 'Customer';
    const cid = c.customerId || c.id;
    if (
      !confirm(
        `Are you sure you want to remove customer ${name} (${cid})? If this customer has existing sales bills, their account will be safely archived to INACTIVE instead of deleting financial history.`
      )
    ) {
      return;
    }

    try {
      posSound.playClick();
      const res = await api.deleteCustomer(cid);
      if (res.success) {
        posSound.playSuccess();
        showToast(res.message || 'Customer record updated.');
        fetchCustomers();
        fetchStats();
      }
    } catch (err) {
      alert(err.message || 'Failed to delete customer');
      posSound.playWarning();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/70 p-4 sm:p-6 lg:p-7 select-none space-y-5 max-w-7xl mx-auto">
      {/* Toast Alert Banner */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-[2000] bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold border border-slate-700 animate-slide-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ── Top Header Toolbar ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-700 flex items-center justify-center text-white shadow-md shadow-blue-600/25 shrink-0">
              <Users className="w-6 h-6 text-white" strokeWidth={2.3} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                  {getWindowTitle(WINDOW_IDS.PATIENT_LIST, 'Patient List')}
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-mono font-bold">
                  {customers.length} Profiles
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Pharmacy patient registry, medical history, credit accounts, and Udhaar balance settlements
              </p>
            </div>
          </div>
        </div>

        {/* Quick Toolbar */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            className="p-2.5 bg-white hover:bg-slate-100 text-slate-700 rounded-2xl border border-slate-200 transition shadow-2xs active:scale-95"
            title="Refresh Directory (Ctrl+Alt+R)"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* ── Action Bar: Clean, High-Contrast Action Buttons ── */}
      <div className="bg-white rounded-3xl p-3 sm:p-4 border border-slate-200/80 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Button 1: Add Patient */}
            {canAdd && canOpenWindow(WINDOW_IDS.ADD_PATIENT) && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl transition shadow-md shadow-blue-600/25 flex items-center gap-2 active:scale-95"
                title="Register a new patient profile (Ctrl+Alt+A)"
              >
                <UserPlus2 className="w-4 h-4" />
                <span>{getWindowTitle(WINDOW_IDS.ADD_PATIENT, 'Add Patient')}</span>
              </button>
            )}

            {/* Button 2: Import */}
            {canImport && canOpenWindow(WINDOW_IDS.IMPORT_PATIENTS) && (
              <button
                type="button"
                onClick={handleOpenImport}
                className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-2xl transition flex items-center gap-2 active:scale-95"
                title="Import patients from Excel (.xlsx), CSV, or JSON"
              >
                <Upload className="w-4 h-4 text-emerald-600" />
                <span>Import</span>
              </button>
            )}

            {/* Button 3: Export */}
            {canExport && canOpenWindow(WINDOW_IDS.EXPORT_PATIENTS) && (
              <button
                type="button"
                onClick={handleOpenExport}
                className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition flex items-center gap-2 active:scale-95"
                title="Export patient directory to Excel, CSV, PDF, or JSON"
              >
                <Download className="w-4 h-4 text-blue-600" />
                <span>Export</span>
              </button>
            )}

            {/* Button 4: Categories & Tiers */}
            {canEdit && canOpenWindow(WINDOW_IDS.PATIENT_CATEGORIES) && (
              <button
                type="button"
                onClick={handleOpenCategories}
                className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition flex items-center gap-2 active:scale-95"
                title="Manage patient loyalty categories, discounts, and credit limits"
              >
                <Tag className="w-4 h-4 text-amber-600" />
                <span>Categories</span>
              </button>
            )}

            {/* Button 5: Reports */}
            {canOpenWindow(WINDOW_IDS.PATIENT_REPORTS) && (
              <button
                type="button"
                onClick={handleOpenReports}
                className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition flex items-center gap-2 active:scale-95"
                title="Generate Udhaar ledger and registry reports"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                <span>Reports</span>
              </button>
            )}
          </div>
        </div>

        {/* ── Selection Action Sub-Bar ── */}
        {selectedIds.length > 0 && (
          <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-2xl flex items-center justify-between text-xs animate-fade-in">
            <span className="font-bold text-blue-900 flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-blue-600" />
              {selectedIds.length} customer(s) selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1 text-slate-600 hover:text-slate-900 font-semibold"
              >
                Clear Selection
              </button>
              <button
                type="button"
                onClick={handleOpenExport}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition flex items-center gap-1.5 shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export {selectedIds.length} Selected</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── 7 Top Dynamic KPI Analytics Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Card 1: Total Registered */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
            Total Registered
          </span>
          <div className="text-lg font-black font-mono text-slate-900">
            {stats.totalCustomers}
          </div>
          <span className="text-[10px] text-blue-600 font-semibold block">All Profiles</span>
        </div>

        {/* Card 2: Active */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
            Active Accounts
          </span>
          <div className="text-lg font-black font-mono text-emerald-700">
            {stats.activeCustomers}
          </div>
          <span className="text-[10px] text-emerald-600 font-semibold block">Verified</span>
        </div>

        {/* Card 3: New This Month */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
            New This Month
          </span>
          <div className="text-lg font-black font-mono text-indigo-700">
            {stats.newThisMonth}
          </div>
          <span className="text-[10px] text-indigo-600 font-semibold block">Recent Onboarding</span>
        </div>

        {/* Card 4: Returning */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
            Returning (&gt;1 bill)
          </span>
          <div className="text-lg font-black font-mono text-sky-700">
            {stats.returningCustomers}
          </div>
          <span className="text-[10px] text-sky-600 font-semibold block">Repeat Patients</span>
        </div>

        {/* Card 5: Inactive */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
            Inactive
          </span>
          <div className="text-lg font-black font-mono text-slate-400">
            {stats.inactiveCustomers}
          </div>
          <span className="text-[10px] text-slate-400 font-semibold block">Dormant</span>
        </div>

        {/* Card 6: Total Outstanding Dues */}
        <div className="bg-white rounded-2xl p-3.5 border border-rose-200 bg-rose-50/20 shadow-2xs space-y-1 col-span-2 sm:col-span-1 lg:col-span-1">
          <span className="text-[10px] text-rose-700 font-bold uppercase tracking-wider block">
            Total Udhaar Due
          </span>
          <div className="text-lg font-black font-mono text-rose-700">
            ₹{stats.totalOutstanding.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <span className="text-[10px] text-rose-600 font-semibold block">Pending Balance</span>
        </div>

        {/* Card 7: Total Revenue */}
        <div className="bg-white rounded-2xl p-3.5 border border-emerald-200 bg-emerald-50/20 shadow-2xs space-y-1 col-span-2 sm:col-span-1 lg:col-span-1">
          <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider block">
            Customer Revenue
          </span>
          <div className="text-lg font-black font-mono text-emerald-800">
            ₹{stats.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <span className="text-[10px] text-emerald-600 font-semibold block">Gross Sales</span>
        </div>
      </div>

      {/* ── Search & Filter Controls Bar ── */}
      <div className="bg-white rounded-3xl p-3.5 border border-slate-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Customer ID, Patient Name, Mobile (e.g. 98220), or City... [/]"
            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat, idx) => (
              <option key={idx} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>

          {/* Gender Filter */}
          <select
            value={selectedGender}
            onChange={(e) => setSelectedGender(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          {/* Pending Due Only Checkbox */}
          <label className="flex items-center gap-1.5 px-3 py-2 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 cursor-pointer">
            <input
              type="checkbox"
              checked={hasDueOnly}
              onChange={(e) => setHasDueOnly(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-rose-600 focus:ring-rose-500"
            />
            <span>Pending Due Only</span>
          </label>
        </div>
      </div>

      {/* ── Customer Directory Table ── */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-16 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-600" />
            <p className="font-semibold text-xs">Loading customer directory...</p>
          </div>
        ) : customers.length === 0 ? (
          <div className="p-16 text-center text-slate-400">
            <Users className="w-12 h-12 mx-auto mb-3 text-slate-300 stroke-[1.5]" />
            <p className="font-bold text-slate-700 text-sm">No Customers Found</p>
            <p className="text-xs text-slate-400 mt-1">
              Try adjusting your search criteria or register a new customer profile.
            </p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold shadow-md hover:bg-blue-700 transition"
            >
              Add First Customer
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 w-10 text-center">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      {selectedIds.length === customers.length && customers.length > 0 ? (
                        <CheckSquare className="w-4 h-4 text-blue-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-4">Customer ID</th>
                  <th className="py-3 px-4">Patient Name &amp; Age</th>
                  <th className="py-3 px-4">Mobile &amp; City</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-center">Invoices</th>
                  <th className="py-3 px-4 text-right">Total Purchases</th>
                  <th className="py-3 px-4 text-right">Outstanding Due</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => {
                  const cid = c.customerId || c.id;
                  const isSelected = selectedIds.includes(cid);
                  const isDue = (c.outstandingBalance || 0) > 0;
                  const hasAllergies = (c.allergies && c.allergies.length > 0) || c.allergyAlert;

                  return (
                    <tr
                      key={cid}
                      className={`hover:bg-slate-50/80 transition ${
                        isSelected ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(cid)}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>

                      {/* Customer ID & Type */}
                      <td className="py-3 px-4 font-mono">
                        <span className="font-bold text-slate-900 block">{cid}</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded font-semibold bg-slate-100 text-slate-600">
                          {c.customerType || 'Regular'}
                        </span>
                      </td>

                      {/* Patient Name & Demographics */}
                      <td className="py-3 px-4">
                        <div
                          onClick={() => handleOpenProfile(c)}
                          className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer flex items-center gap-1.5"
                          title="Click to view full dossier"
                        >
                          <span>{c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim() || '—'}</span>
                          {hasAllergies && (
                            <span
                              className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"
                              title="Patient has documented clinical allergies!"
                            />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {c.gender || '—'}{c.age ? `, ${c.age} yrs` : ''}
                          {c.bloodGroup ? ` • ${c.bloodGroup}` : ''}
                        </div>
                      </td>

                      {/* Mobile & City */}
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-slate-800 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{c.mobile || '—'}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" />
                          <span>{c.city || c.district || 'Maharashtra'}</span>
                        </div>
                      </td>

                      {/* Category & Discount */}
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-800 block">
                          {c.category || 'Regular'}
                        </span>
                        {c.discountPercent > 0 && (
                          <span className="text-[10px] font-mono font-bold text-emerald-700">
                            {c.discountPercent}% Discount
                          </span>
                        )}
                      </td>

                      {/* Invoices Count */}
                      <td className="py-3 px-4 text-center font-mono font-bold text-slate-700">
                        {c.totalBills || 0}
                      </td>

                      {/* Total Purchases */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        ₹{(c.totalPurchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Outstanding Due */}
                      <td className="py-3 px-4 text-right font-mono">
                        <span
                          className={`font-black text-xs ${
                            isDue ? 'text-rose-600' : 'text-slate-400'
                          }`}
                        >
                          ₹{(c.outstandingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        {isDue && (
                          <span className="text-[9px] text-rose-500 block font-semibold">
                            Pending Due
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            c.status === 'ACTIVE' || c.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {c.status || 'ACTIVE'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Dossier Button */}
                          {canOpenWindow(WINDOW_IDS.PATIENT_DETAILS) && (
                            <button
                              type="button"
                              onClick={() => handleOpenProfile(c)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                              title={getWindowTitle(WINDOW_IDS.PATIENT_DETAILS, 'Patient Details')}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Settle Udhaar / Payment Button */}
                          {canCollectPayment && (
                            <button
                              type="button"
                              onClick={() => handleOpenPayment(c)}
                              className={`p-1.5 rounded-lg transition ${
                                isDue
                                  ? 'text-rose-600 hover:bg-rose-50'
                                  : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                              }`}
                              title={getWindowTitle(WINDOW_IDS.PATIENT_PAYMENT_ENTRY, 'Patient Payment Entry')}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Edit Button */}
                          {canEdit && canOpenWindow(WINDOW_IDS.EDIT_PATIENT) && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(c)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition"
                              title={getWindowTitle(WINDOW_IDS.EDIT_PATIENT, 'Edit Patient')}
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Delete / Archive Button */}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(c)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                              title="Archive / Remove Patient"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── ALL MODALS (Strictly Mutually Exclusive via activeModal) ── */}

      {/* 1. Add / Edit Customer Registration Form Modal */}
      {activeModal === 'add_edit' && (
        <CustomerModal
          isOpen={true}
          onClose={() => {
            setActiveModal(null);
            setEditingCustomer(null);
          }}
          customer={editingCustomer}
          onCustomerSaved={() => {
            fetchCustomers();
            fetchStats();
          }}
        />
      )}

      {/* 2. Customer Dossier / Profile Modal */}
      {activeModal === 'profile' && selectedCustomer && (
        <CustomerProfileModal
          isOpen={true}
          onClose={() => {
            setActiveModal(null);
            setSelectedCustomer(null);
          }}
          customerId={selectedCustomer.customerId || selectedCustomer.id}
          onSettlePayment={() => {
            setActiveModal('payment');
          }}
        />
      )}

      {/* 3. Customer Payment / Udhaar Settlement Modal */}
      {activeModal === 'payment' && selectedCustomer && (
        <CustomerPaymentModal
          isOpen={true}
          onClose={() => {
            setActiveModal(null);
            setSelectedCustomer(null);
          }}
          customer={selectedCustomer}
          onPaymentSuccess={() => {
            fetchCustomers();
            fetchStats();
          }}
        />
      )}

      {/* 4. Customer Import Modal */}
      {activeModal === 'import' && (
        <CustomerImportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          onImportSuccess={() => {
            fetchCustomers();
            fetchStats();
            fetchCategories();
          }}
        />
      )}

      {/* 5. Customer Export Modal */}
      {activeModal === 'export' && (
        <CustomerExportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          totalCustomersCount={customers.length}
          selectedCustomers={selectedIds}
          currentCategory={selectedCategory}
          currentGender={selectedGender}
          currentStatus={selectedStatus}
          currentHasDue={hasDueOnly}
        />
      )}

      {/* 6. Customer Categories & Loyalty Tiers Modal */}
      {activeModal === 'categories' && (
        <CustomerCategoriesModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          onCategoryCreated={() => {
            fetchCategories();
          }}
        />
      )}

      {/* 7. Customer Reports Modal */}
      {activeModal === 'reports' && (
        <CustomerReportsModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
