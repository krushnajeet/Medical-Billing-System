import React, { useState, useEffect, useMemo, useRef } from 'react';
import { api } from '../api';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  Building2,
  Search,
  Plus,
  Edit3,
  DollarSign,
  Phone,
  Mail,
  MapPin,
  FileText,
  Upload,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  CreditCard,
  Calendar,
  Layers,
  Trash2,
  Eye,
  Filter,
  X,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  ShieldCheck,
  CheckSquare,
  Square
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import SupplierModal from '../components/SupplierModal';
import SupplierProfileModal from '../components/SupplierProfileModal';
import SupplierPaymentModal from '../components/SupplierPaymentModal';
import SupplierImportModal from '../components/SupplierImportModal';
import SupplierExportModal from '../components/SupplierExportModal';
import SupplierReportsModal from '../components/SupplierReportsModal';

const SUPPLIER_TYPES = [
  'ALL',
  'Distributor',
  'Wholesaler',
  'Manufacturer',
  'Stockist',
  'Importer',
  'Retailer'
];

export default function SuppliersPage({ initialAction = null, navTs = 0 }) {
  const { canOpenWindow, hasPermission } = useModules();
  const canAdd = hasPermission('suppliers', 'add');
  const canEdit = hasPermission('suppliers', 'edit');
  const canDelete = hasPermission('suppliers', 'delete');
  const canImport = hasPermission('suppliers', 'import');
  const canExport = hasPermission('suppliers', 'export');
  const canDisburse = canOpenWindow(WINDOW_IDS.SUPPLIER_PAYMENT_ENTRY) || hasPermission('payments', 'add') || canEdit;
  // Data state
  const [suppliers, setSuppliers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters state
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [hasDueOnly, setHasDueOnly] = useState(false);

  // Selection & Pagination
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal Mutual Exclusion State: Only ONE modal open at any time
  // 'add_edit' | 'profile' | 'payment' | 'import' | 'export' | 'reports' | null
  const [activeModal, setActiveModal] = useState(null);
  const [targetSupplier, setTargetSupplier] = useState(null);
  const searchInputRef = useRef(null);

  // Centralized Shortcuts Registration for Suppliers
  useContextShortcuts(
    'suppliers',
    {
      'suppliers.search': () => {
        posSound.playClick();
        searchInputRef.current?.focus();
      },
      'suppliers.add_new': () => {
        posSound.playClick();
        setTargetSupplier(null);
        setActiveModal('add_edit');
      },
      'suppliers.edit_selected': () => {
        const target = targetSupplier || (suppliers.length > 0 ? suppliers[0] : null);
        if (target) {
          posSound.playClick();
          setTargetSupplier(target);
          setActiveModal('add_edit');
        }
      },
      'suppliers.make_payment': () => {
        const target = targetSupplier || (suppliers.length > 0 ? suppliers[0] : null);
        if (target) {
          posSound.playClick();
          setTargetSupplier(target);
          setActiveModal('payment');
        }
      },
      'suppliers.import': () => {
        posSound.playClick();
        setActiveModal('import');
      },
      'suppliers.export': () => {
        posSound.playClick();
        setActiveModal('export');
      },
      'suppliers.refresh': () => {
        posSound.playClick();
        loadData();
      }
    },
    [suppliers, targetSupplier]
  );

  // Fetch metrics and supplier directory
  const loadData = async () => {
    try {
      setLoading(true);
      const [suppRes, statsRes] = await Promise.all([
        api.getSuppliers(search, selectedType, selectedCity, selectedStatus, hasDueOnly),
        api.getSupplierStats()
      ]);

      if (suppRes?.success) {
        setSuppliers(suppRes.suppliers || []);
      }
      if (statsRes?.success) {
        setStats(statsRes.stats);
      }
    } catch (err) {
      console.error('Error fetching suppliers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, selectedType, selectedCity, selectedStatus, hasDueOnly]);

  // Unique cities list for filtering
  const availableCities = useMemo(() => {
    const set = new Set();
    suppliers.forEach((s) => {
      if (s.city && s.city.trim()) {
        set.add(s.city.trim());
      }
    });
    return Array.from(set).sort();
  }, [suppliers]);

  // Paginated suppliers
  const totalRecords = suppliers.length;
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;
  const paginatedSuppliers = useMemo(() => {
    const start = (page - 1) * pageSize;
    return suppliers.slice(start, start + pageSize);
  }, [suppliers, page, pageSize]);

  // Adjust page if beyond bounds
  useEffect(() => {
    if (page > totalPages && totalPages > 0) {
      setPage(1);
    }
  }, [totalPages, page]);

  // Row selection handlers
  const handleToggleSelectAll = () => {
    if (selectedIds.size === paginatedSuppliers.length && paginatedSuppliers.length > 0) {
      setSelectedIds(new Set());
    } else {
      const newSet = new Set(selectedIds);
      paginatedSuppliers.forEach((s) => newSet.add(s.id));
      setSelectedIds(newSet);
    }
  };

  const handleToggleRow = (id) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  // Actions (RBAC enforced)
  const handleOpenAdd = () => {
    if (!canAdd || !canOpenWindow(WINDOW_IDS.ADD_SUPPLIER)) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.ADD_SUPPLIER, 'Add Supplier')}`);
      return;
    }
    posSound.playClick();
    setTargetSupplier(null);
    setActiveModal('add_edit');
  };

  const handleOpenEdit = (s) => {
    if (!canEdit || !canOpenWindow(WINDOW_IDS.EDIT_SUPPLIER)) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.EDIT_SUPPLIER, 'Edit Supplier')}`);
      return;
    }
    posSound.playClick();
    setTargetSupplier(s);
    setActiveModal('add_edit');
  };

  const handleOpenProfile = (s) => {
    if (!canOpenWindow(WINDOW_IDS.SUPPLIER_DETAILS)) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.SUPPLIER_DETAILS, 'Supplier Details')}`);
      return;
    }
    posSound.playClick();
    setTargetSupplier(s);
    setActiveModal('profile');
  };

  const handleOpenPayment = (s) => {
    if (!canDisburse) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.SUPPLIER_PAYMENT_ENTRY, 'Supplier Payment Entry')}`);
      return;
    }
    posSound.playClick();
    setTargetSupplier(s);
    setActiveModal('payment');
  };

  useEffect(() => {
    if (!initialAction || loading) return;
    if (initialAction === 'add') handleOpenAdd();
    else if (initialAction === 'import' && canImport && canOpenWindow(WINDOW_IDS.IMPORT_SUPPLIERS)) setActiveModal('import');
    else if (initialAction === 'export' && canExport && canOpenWindow(WINDOW_IDS.EXPORT_SUPPLIERS)) setActiveModal('export');
    else if (initialAction === 'payment' && suppliers.length > 0) {
      const dueSup = suppliers.find((s) => Number(s.outstandingBalance || s.currentBalance || 0) > 0) || suppliers[0];
      if (dueSup) handleOpenPayment(dueSup);
    }
  }, [initialAction, navTs]);

  const handleDelete = async (s) => {
    posSound.playClick();
    const isDue = (s.outstandingBalance || 0) > 0;
    const msg = isDue
      ? `Supplier "${s.name}" has an outstanding payable of ₹${s.outstandingBalance.toFixed(2)}.\n\nDeleting this supplier will archive their account to INACTIVE status to preserve purchase audit trails.\n\nAre you sure you want to proceed?`
      : `Are you sure you want to delete or archive supplier "${s.name}" (${s.supplierId || s.id})?`;

    if (!window.confirm(msg)) return;

    try {
      const res = await api.deleteSupplier(s.id);
      if (res.success) {
        posSound.playSuccess();
        alert(res.message || 'Supplier deleted/archived successfully.');
        loadData();
      } else {
        alert(res.detail || 'Failed to delete supplier');
      }
    } catch (err) {
      alert(`Error deleting supplier: ${err.message || 'Server error'}`);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedType('ALL');
    setSelectedCity('ALL');
    setSelectedStatus('ALL');
    setHasDueOnly(false);
    setPage(1);
  };

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto select-none animate-fade-in font-sans">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>{getWindowTitle(WINDOW_IDS.SUPPLIER_LIST, 'Supplier List')}</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-mono font-bold border border-emerald-200">
                  {stats?.totalSuppliers ?? suppliers.length} Registered
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Pharmaceutical wholesale distributors, accounts payable, GSTIN & Drug License compliance, ledger reconciliation
              </p>
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadData}
            title="Refresh Data"
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition shadow-sm active:scale-95"
          >
            <RotateCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {canImport && canOpenWindow(WINDOW_IDS.IMPORT_SUPPLIERS) && (
            <button
              onClick={() => {
                posSound.playClick();
                setActiveModal('import');
              }}
              className="px-3.5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-bold text-xs rounded-xl transition shadow-sm hover:bg-slate-50 flex items-center gap-1.5 active:scale-95"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span>Import</span>
            </button>
          )}

          {canExport && canOpenWindow(WINDOW_IDS.EXPORT_SUPPLIERS) && (
            <button
              onClick={() => {
                posSound.playClick();
                setActiveModal('export');
              }}
              className="px-3.5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-bold text-xs rounded-xl transition shadow-sm hover:bg-slate-50 flex items-center gap-1.5 active:scale-95"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Export</span>
            </button>
          )}

          {canOpenWindow(WINDOW_IDS.SUPPLIER_REPORTS) && (
            <button
              onClick={() => {
                posSound.playClick();
                setActiveModal('reports');
              }}
              className="px-3.5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-bold text-xs rounded-xl transition shadow-sm hover:bg-slate-50 flex items-center gap-1.5 active:scale-95"
            >
              <FileText className="w-3.5 h-3.5 text-purple-600" />
              <span>Reports</span>
            </button>
          )}

          {canAdd && canOpenWindow(WINDOW_IDS.ADD_SUPPLIER) && (
            <button
              onClick={handleOpenAdd}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-md shadow-emerald-600/20 flex items-center gap-2 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>{getWindowTitle(WINDOW_IDS.ADD_SUPPLIER, 'Add Supplier')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Dynamic 8-Card Dashboard Metrics Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* Total Suppliers */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Suppliers</span>
            <Building2 className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-lg font-black text-slate-900 font-mono">
            {stats?.totalSuppliers ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Total registered</div>
        </div>

        {/* Active Suppliers */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-emerald-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-lg font-black text-emerald-700 font-mono">
            {stats?.activeSuppliers ?? 0}
          </div>
          <div className="text-[10px] text-emerald-600/80 mt-0.5">In operational order</div>
        </div>

        {/* Inactive Suppliers */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Inactive</span>
            <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="text-lg font-black text-slate-600 font-mono">
            {stats?.inactiveSuppliers ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Archived / Dormant</div>
        </div>

        {/* New This Month */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-indigo-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">New Month</span>
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div className="text-lg font-black text-indigo-700 font-mono">
            {stats?.newThisMonth ?? 0}
          </div>
          <div className="text-[10px] text-indigo-600/80 mt-0.5">Added recently</div>
        </div>

        {/* Total Purchases */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Purchases</span>
            <Layers className="w-3.5 h-3.5 text-slate-600" />
          </div>
          <div className="text-sm font-black text-slate-900 font-mono truncate" title={formatCurrency(stats?.totalPurchases)}>
            {formatCurrency(stats?.totalPurchases)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Billed procurements</div>
        </div>

        {/* Total Paid */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-emerald-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Paid</span>
            <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-sm font-black text-emerald-700 font-mono truncate" title={formatCurrency(stats?.totalPaid)}>
            {formatCurrency(stats?.totalPaid)}
          </div>
          <div className="text-[10px] text-emerald-600/80 mt-0.5">Disbursed funds</div>
        </div>

        {/* Total Outstanding */}
        <div className="bg-rose-50/50 rounded-2xl p-3.5 border border-rose-200/90 shadow-soft">
          <div className="flex items-center justify-between text-rose-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Payables Due</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="text-sm font-black text-rose-700 font-mono truncate" title={formatCurrency(stats?.totalOutstanding)}>
            {formatCurrency(stats?.totalOutstanding)}
          </div>
          <div className="text-[10px] text-rose-600/80 mt-0.5 font-semibold">Total dues owed</div>
        </div>

        {/* Suppliers with Pending */}
        <div className="bg-amber-50/50 rounded-2xl p-3.5 border border-amber-200/90 shadow-soft">
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Pending Dues</span>
            <DollarSign className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-lg font-black text-amber-800 font-mono">
            {stats?.suppliersWithPending ?? 0}
          </div>
          <div className="text-[10px] text-amber-700/80 mt-0.5">Accounts due</div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-soft space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by supplier name, contact person, mobile, GSTIN or city... [/]"
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-emerald-600 focus:bg-white transition"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Supplier Type filter */}
          <div className="w-full md:w-44">
            <select
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600 transition"
            >
              {SUPPLIER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === 'ALL' ? 'All Supplier Types' : t}
                </option>
              ))}
            </select>
          </div>

          {/* City filter */}
          <div className="w-full md:w-40">
            <select
              value={selectedCity}
              onChange={(e) => {
                setSelectedCity(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600 transition"
            >
              <option value="ALL">All Cities</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Status filter */}
          <div className="w-full md:w-36">
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600 transition"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
          </div>

          {/* Due Only Toggle */}
          <label className="flex items-center gap-2 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer transition select-none">
            <input
              type="checkbox"
              checked={hasDueOnly}
              onChange={(e) => {
                setHasDueOnly(e.target.checked);
                setPage(1);
              }}
              className="w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span>Due &gt; 0 Only</span>
          </label>

          {/* Reset Filters button */}
          {(search || selectedType !== 'ALL' || selectedCity !== 'ALL' || selectedStatus !== 'ALL' || hasDueOnly) && (
            <button
              onClick={handleResetFilters}
              className="px-3 py-2 text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Selected Batch Bar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs">
            <div className="flex items-center gap-2 font-bold text-emerald-800">
              <CheckSquare className="w-4 h-4 text-emerald-600" />
              <span>{selectedIds.size} supplier(s) selected</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  posSound.playClick();
                  setActiveModal('export');
                }}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs transition flex items-center gap-1 shadow-sm"
              >
                <Download className="w-3 h-3" />
                <span>Export Selected</span>
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="px-2.5 py-1 text-slate-600 hover:text-slate-800 font-semibold"
              >
                Clear Selection
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Suppliers Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3 w-8 text-center">
                  <button
                    onClick={handleToggleSelectAll}
                    className="text-slate-500 hover:text-slate-700"
                  >
                    {selectedIds.size === paginatedSuppliers.length && paginatedSuppliers.length > 0 ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-3">Supplier ID & Type</th>
                <th className="py-3 px-4">Supplier / Firm Name</th>
                <th className="py-3 px-3">Contact Person & Phone</th>
                <th className="py-3 px-3">GSTIN & PAN</th>
                <th className="py-3 px-3">Location</th>
                <th className="py-3 px-3">Terms</th>
                <th className="py-3 px-3 text-right">Purchases (₹)</th>
                <th className="py-3 px-3 text-right">Paid (₹)</th>
                <th className="py-3 px-3 text-right">Outstanding (₹)</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan="12" className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-7 h-7 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                      <span className="font-semibold text-xs">Loading supplier records...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedSuppliers.length === 0 ? (
                <tr>
                  <td colSpan="12" className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Building2 className="w-10 h-10 text-slate-300" />
                      <span className="font-bold text-sm text-slate-600">No supplier records found</span>
                      <p className="text-xs text-slate-400 max-w-sm">
                        {search || selectedType !== 'ALL' || selectedCity !== 'ALL' || selectedStatus !== 'ALL' || hasDueOnly
                          ? 'No suppliers match the current search or filter criteria. Try resetting the filters.'
                          : 'No suppliers registered in the system yet. Click "Add Supplier" to create your first distributor.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedSuppliers.map((s) => {
                  const isSelected = selectedIds.has(s.id);
                  const balance = Number(s.outstandingBalance || 0);
                  const purchases = Number(s.totalPurchases || 0);
                  const paid = Number(s.totalPaid || 0);
                  const isActive = (s.status || 'ACTIVE').toUpperCase() === 'ACTIVE';

                  return (
                    <tr
                      key={s.id}
                      className={`hover:bg-slate-50/80 transition ${
                        isSelected ? 'bg-emerald-50/40' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          onClick={() => handleToggleRow(s.id)}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>

                      {/* Supplier ID & Type */}
                      <td className="py-3.5 px-3 font-mono">
                        <div className="font-bold text-slate-900 text-xs">
                          {s.supplierId || s.id.substring(0, 8)}
                        </div>
                        <span className="inline-block mt-0.5 px-2 py-0.5 text-[9px] font-bold rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                          {s.supplierType || 'Distributor'}
                        </span>
                      </td>

                      {/* Firm Name */}
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleOpenProfile(s)}
                          className="text-left font-black text-slate-900 text-xs hover:text-emerald-700 transition"
                          title="Click to view dossier & ledger"
                        >
                          {s.name}
                        </button>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span>{s.category || 'Pharmaceutical'}</span>
                          {s.dlNumberWholesale && (
                            <span className="font-mono text-slate-500">
                              • DL: {s.dlNumberWholesale}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contact Person & Phone */}
                      <td className="py-3.5 px-3 font-mono">
                        <div className="font-semibold text-slate-800 text-xs">
                          {s.contactPerson || '-'}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-2.5 h-2.5 text-slate-400" />
                          <span>{s.phone || '-'}</span>
                        </div>
                      </td>

                      {/* GSTIN & PAN */}
                      <td className="py-3.5 px-3 font-mono text-[11px]">
                        {s.gstin ? (
                          <div className="font-bold text-slate-800 tracking-tight">
                            {s.gstin}
                          </div>
                        ) : (
                          <div className="text-slate-400 italic text-[10px]">Unregistered</div>
                        )}
                        {s.panNumber && (
                          <div className="text-[10px] text-slate-500 font-semibold">
                            PAN: {s.panNumber}
                          </div>
                        )}
                      </td>

                      {/* Location */}
                      <td className="py-3.5 px-3 text-slate-600">
                        <div className="font-semibold text-xs flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{s.city || '-'}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 pl-4">
                          {s.state || 'Maharashtra'}
                        </div>
                      </td>

                      {/* Payment Terms */}
                      <td className="py-3.5 px-3 font-mono text-[11px] text-slate-600">
                        <div>{s.paymentTerms || 'Net 30'}</div>
                        {s.creditPeriodDays > 0 && (
                          <div className="text-[10px] text-slate-400">
                            {s.creditPeriodDays} days credit
                          </div>
                        )}
                      </td>

                      {/* Total Purchases */}
                      <td className="py-3.5 px-3 text-right font-mono font-bold text-xs text-slate-800">
                        {formatCurrency(purchases)}
                      </td>

                      {/* Total Paid */}
                      <td className="py-3.5 px-3 text-right font-mono font-bold text-xs text-emerald-700">
                        {formatCurrency(paid)}
                      </td>

                      {/* Outstanding Payable */}
                      <td className="py-3.5 px-3 text-right font-mono font-extrabold text-xs">
                        <span
                          className={
                            balance > 0
                              ? 'text-rose-700 bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-200'
                              : 'text-slate-600'
                          }
                        >
                          {formatCurrency(balance)}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      {/* Action buttons */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {/* Settle Payment Button (if due > 0) */}
                          {balance > 0 && canDisburse && (
                            <button
                              onClick={() => handleOpenPayment(s)}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-lg font-bold text-[10px] transition flex items-center gap-1 shadow-xs"
                              title={getWindowTitle(WINDOW_IDS.SUPPLIER_PAYMENT_ENTRY, 'Supplier Payment Entry')}
                            >
                              <CreditCard className="w-3 h-3" />
                              <span>Settle</span>
                            </button>
                          )}

                          {/* View Dossier */}
                          {canOpenWindow(WINDOW_IDS.SUPPLIER_DETAILS) && (
                            <button
                              onClick={() => handleOpenProfile(s)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                              title={getWindowTitle(WINDOW_IDS.SUPPLIER_DETAILS, 'Supplier Details')}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Edit Supplier */}
                          {canEdit && canOpenWindow(WINDOW_IDS.EDIT_SUPPLIER) && (
                            <button
                              onClick={() => handleOpenEdit(s)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                              title={getWindowTitle(WINDOW_IDS.EDIT_SUPPLIER, 'Edit Supplier')}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Delete/Archive */}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(s)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700 transition"
                              title="Delete or Archive Supplier"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

        {/* Pagination bar */}
        <div className="p-3.5 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>
              Showing{' '}
              <strong className="text-slate-900 font-mono">
                {totalRecords === 0 ? 0 : (page - 1) * pageSize + 1}
              </strong>{' '}
              to{' '}
              <strong className="text-slate-900 font-mono">
                {Math.min(page * pageSize, totalRecords)}
              </strong>{' '}
              of <strong className="text-slate-900 font-mono">{totalRecords}</strong> suppliers
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="ml-2 px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600"
            >
              <option value="10">10 / page</option>
              <option value="25">25 / page</option>
              <option value="50">50 / page</option>
              <option value="100">100 / page</option>
            </select>
          </div>

          <div className="flex items-center gap-1 font-mono">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 transition"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-3 py-1 font-bold text-slate-800 text-xs">
              Page {page} of {totalPages}
            </span>

            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 transition"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          STRICT SINGLE ACTIVE MODAL SYSTEM
          All modals render via GlobalModalPortal inside their respective components
          Ensures EXACT screen center and eliminates modal stacking completely.
          ========================================================================= */}

      {/* 1. Add / Edit Supplier Modal */}
      {activeModal === 'add_edit' && (
        <SupplierModal
          isOpen={true}
          supplier={targetSupplier}
          onClose={() => {
            setActiveModal(null);
            setTargetSupplier(null);
          }}
          onSaved={() => {
            setActiveModal(null);
            setTargetSupplier(null);
            loadData();
          }}
        />
      )}

      {/* 2. Supplier Profile / Dossier & Ledger Modal */}
      {activeModal === 'profile' && targetSupplier && (
        <SupplierProfileModal
          isOpen={true}
          supplierId={targetSupplier.id}
          onClose={() => {
            setActiveModal(null);
            setTargetSupplier(null);
          }}
          onSettlePayment={(supp) => {
            // Smoothly switch modal from profile to payment
            setTargetSupplier(supp);
            setActiveModal('payment');
          }}
        />
      )}

      {/* 3. Record Payment & Settle Payable Modal */}
      {activeModal === 'payment' && targetSupplier && (
        <SupplierPaymentModal
          isOpen={true}
          supplier={targetSupplier}
          onClose={() => {
            setActiveModal(null);
            setTargetSupplier(null);
          }}
          onPaymentSuccess={() => {
            setActiveModal(null);
            setTargetSupplier(null);
            loadData();
          }}
        />
      )}

      {/* 4. Import Suppliers Modal */}
      {activeModal === 'import' && (
        <SupplierImportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          onImportSuccess={() => {
            setActiveModal(null);
            loadData();
          }}
        />
      )}

      {/* 5. Export Suppliers Modal */}
      {activeModal === 'export' && (
        <SupplierExportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          totalSuppliersCount={totalRecords}
          selectedSuppliers={suppliers.filter((s) => selectedIds.has(s.id))}
          currentSupplierType={selectedType}
          currentCity={selectedCity}
          currentStatus={selectedStatus}
          currentHasDue={hasDueOnly}
        />
      )}

      {/* 6. Pre-packaged Reports Modal */}
      {activeModal === 'reports' && (
        <SupplierReportsModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
