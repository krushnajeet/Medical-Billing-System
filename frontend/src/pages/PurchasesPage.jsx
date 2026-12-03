import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  Truck,
  Plus,
  Trash2,
  Search,
  Upload,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  CreditCard,
  Calendar,
  Layers,
  Eye,
  FileText,
  Building2,
  IndianRupee,
  Clock,
  Printer,
  X,
  ChevronLeft,
  ChevronRight,
  Pill,
  ShieldCheck,
  CheckSquare,
  Square,
  Edit
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import PurchaseEntryModal from '../components/PurchaseEntryModal';
import PurchaseDetailModal from '../components/PurchaseDetailModal';
import PurchasePaymentModal from '../components/PurchasePaymentModal';
import PurchaseReturnModal from '../components/PurchaseReturnModal';
import PurchaseImportModal from '../components/PurchaseImportModal';
import PurchaseExportModal from '../components/PurchaseExportModal';
import PurchaseReportsModal from '../components/PurchaseReportsModal';

export default function PurchasesPage({ initialAction = null, navTs = 0 }) {
  const { canOpenWindow, hasPermission } = useModules();
  const canAdd = hasPermission('purchases', 'add');
  const canEdit = hasPermission('purchases', 'edit');
  const canImport = hasPermission('purchases', 'import');
  const canExport = hasPermission('purchases', 'export');
  const canPrint = hasPermission('purchases', 'print');
  const canPay = canOpenWindow(WINDOW_IDS.SUPPLIER_PAYMENT_ENTRY) || hasPermission('payments', 'add') || canEdit;
  const canReturn = canOpenWindow(WINDOW_IDS.CREATE_SUPPLIER_RETURN) || hasPermission('supplier_returns', 'add');
  const [purchases, setPurchases] = useState([]);
  const [stats, setStats] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Selection & Pagination
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Strict Single Modal State: Only ONE modal can be active at any given moment
  // 'entry' | 'detail' | 'payment' | 'return' | 'import' | 'export' | 'reports' | null
  const [activeModal, setActiveModal] = useState(null);
  const [targetPurchase, setTargetPurchase] = useState(null);
  const searchInputRef = useRef(null);

  // Centralized Shortcuts Registration for Inward Purchases
  useContextShortcuts(
    'purchases',
    {
      'purchases.search': () => {
        posSound.playClick();
        searchInputRef.current?.focus();
      },
      'purchases.new_entry': () => {
        posSound.playClick();
        setActiveModal('entry');
      },
      'purchases.payment': () => {
        const target = targetPurchase || (purchases.length > 0 ? purchases[0] : null);
        if (target) {
          posSound.playClick();
          setTargetPurchase(target);
          setActiveModal('payment');
        }
      },
      'purchases.import': () => {
        posSound.playClick();
        setActiveModal('import');
      },
      'purchases.export': () => {
        posSound.playClick();
        setActiveModal('export');
      },
      'purchases.reports': () => {
        posSound.playClick();
        setActiveModal('reports');
      },
      'purchases.refresh': () => {
        posSound.playClick();
        loadData();
      }
    },
    [purchases, targetPurchase]
  );

  const loadData = async () => {
    try {
      setLoading(true);
      const [purchRes, statsRes, suppRes] = await Promise.all([
        api.getPurchases(search, selectedSupplierId, selectedStatus, selectedPaymentStatus, fromDate, toDate, 1000, 0),
        api.getPurchaseStats(),
        api.getSuppliers()
      ]);

      if (purchRes?.success) setPurchases(purchRes.purchases || []);
      if (statsRes?.success) setStats(statsRes.stats);
      if (suppRes?.success) setSuppliers(suppRes.suppliers || []);
    } catch (err) {
      console.error('Error loading purchase register data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, selectedSupplierId, selectedStatus, selectedPaymentStatus, fromDate, toDate]);

  // Paginated items
  const totalRecords = purchases.length;
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;
  const paginatedPurchases = useMemo(() => {
    const start = (page - 1) * pageSize;
    return purchases.slice(start, start + pageSize);
  }, [purchases, page, pageSize]);

  useEffect(() => {
    if (page > totalPages && totalPages > 0) {
      setPage(1);
    }
  }, [totalPages, page]);

  // Row selection handlers
  const handleToggleSelectAll = () => {
    if (selectedIds.size === paginatedPurchases.length && paginatedPurchases.length > 0) {
      setSelectedIds(new Set());
    } else {
      const newSet = new Set(selectedIds);
      paginatedPurchases.forEach((p) => newSet.add(p.id || p.purchaseInvoiceNumber));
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

  const handleResetFilters = () => {
    setSearch('');
    setSelectedSupplierId('ALL');
    setSelectedStatus('ALL');
    setSelectedPaymentStatus('ALL');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const handleOpenEntry = (purchaseToEdit = null) => {
    const winId = purchaseToEdit ? WINDOW_IDS.EDIT_PURCHASE : WINDOW_IDS.ADD_PURCHASE;
    const permAct = purchaseToEdit ? canEdit : canAdd;
    if (!permAct || !canOpenWindow(winId)) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(winId, 'Purchase Entry')}`);
      return;
    }
    posSound.playClick();
    setTargetPurchase(purchaseToEdit);
    setActiveModal('entry');
  };

  const handleOpenDetail = (p) => {
    if (!canOpenWindow(WINDOW_IDS.PURCHASE_DETAILS)) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.PURCHASE_DETAILS, 'Purchase Details')}`);
      return;
    }
    posSound.playClick();
    setTargetPurchase(p);
    setActiveModal('detail');
  };

  const handleOpenPayment = (p) => {
    if (!canPay) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.SUPPLIER_PAYMENT_ENTRY, 'Supplier Payment Entry')}`);
      return;
    }
    posSound.playClick();
    setTargetPurchase(p);
    setActiveModal('payment');
  };

  const handleOpenReturn = (p) => {
    if (!canReturn) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.CREATE_SUPPLIER_RETURN, 'Create Supplier Return')}`);
      return;
    }
    posSound.playClick();
    setTargetPurchase(p);
    setActiveModal('return');
  };

  const handleDownloadPDF = async (p) => {
    if (!canPrint) {
      posSound.playWarning();
      alert('Permission denied: Print permission required.');
      return;
    }
    posSound.playClick();
    const pid = p.id || p.purchaseInvoiceNumber;
    try {
      await api.downloadFile(`/api/purchases/${pid}/pdf`, `purchase_${pid}.pdf`, true);
    } catch (err) {
      alert('Failed to download purchase PDF: ' + err.message);
    }
  };

  useEffect(() => {
    if (!initialAction || loading) return;
    if (initialAction === 'add') handleOpenEntry(null);
    else if (initialAction === 'import' && canImport && canOpenWindow(WINDOW_IDS.IMPORT_PURCHASES)) setActiveModal('import');
    else if (initialAction === 'export' && canExport && canOpenWindow(WINDOW_IDS.EXPORT_PURCHASES)) setActiveModal('export');
  }, [initialAction, navTs]);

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
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>{getWindowTitle(WINDOW_IDS.PURCHASE_LIST, 'Purchase List')}</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-mono font-bold border border-blue-200">
                  {stats?.totalPurchaseBills ?? purchases.length} Invoices
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Distributor procurement bills, batch stock synchronization, Indian GST settlement, and accounts payable
              </p>
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadData}
            title="Refresh Inward Register"
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition shadow-sm active:scale-95"
          >
            <RotateCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {canImport && canOpenWindow(WINDOW_IDS.IMPORT_PURCHASES) && (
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

          {canExport && canOpenWindow(WINDOW_IDS.EXPORT_PURCHASES) && (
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

          {canOpenWindow(WINDOW_IDS.PURCHASE_REPORTS) && (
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

          {canAdd && canOpenWindow(WINDOW_IDS.ADD_PURCHASE) && (
            <button
              onClick={() => handleOpenEntry(null)}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition shadow-md shadow-blue-600/20 flex items-center gap-2 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>{getWindowTitle(WINDOW_IDS.ADD_PURCHASE, 'Add Purchase')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Dynamic 8-Card Dashboard KPI Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* Total Bills */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Bills</span>
            <Truck className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-lg font-black text-slate-900 font-mono">
            {stats?.totalPurchaseBills ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Inward invoices</div>
        </div>

        {/* Total Purchases */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Purchases</span>
            <IndianRupee className="w-3.5 h-3.5 text-slate-700" />
          </div>
          <div className="text-xs font-black text-slate-900 font-mono truncate" title={formatCurrency(stats?.totalPurchaseAmount)}>
            {formatCurrency(stats?.totalPurchaseAmount)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Total procurement</div>
        </div>

        {/* Today's Purchases */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-indigo-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Today</span>
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div className="text-xs font-black text-indigo-700 font-mono truncate">
            {formatCurrency(stats?.todayPurchases)}
          </div>
          <div className="text-[10px] text-indigo-600/80 mt-0.5">Today's inward</div>
        </div>

        {/* This Month's Purchases */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-teal-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">This Month</span>
            <Layers className="w-3.5 h-3.5 text-teal-600" />
          </div>
          <div className="text-xs font-black text-teal-700 font-mono truncate">
            {formatCurrency(stats?.thisMonthPurchases)}
          </div>
          <div className="text-[10px] text-teal-600/80 mt-0.5">Monthly procurement</div>
        </div>

        {/* Total Paid */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-emerald-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Disbursed</span>
            <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-xs font-black text-emerald-700 font-mono truncate">
            {formatCurrency(stats?.totalPaidAmount)}
          </div>
          <div className="text-[10px] text-emerald-600/80 mt-0.5">Settled to vendors</div>
        </div>

        {/* Total Pending Amount */}
        <div className="bg-rose-50/50 rounded-2xl p-3.5 border border-rose-200/90 shadow-soft">
          <div className="flex items-center justify-between text-rose-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Pending Due</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="text-xs font-black text-rose-700 font-mono truncate" title={formatCurrency(stats?.totalPendingAmount)}>
            {formatCurrency(stats?.totalPendingAmount)}
          </div>
          <div className="text-[10px] text-rose-600/80 mt-0.5 font-semibold">Accounts payable</div>
        </div>

        {/* Overdue Payments */}
        <div className="bg-amber-50/50 rounded-2xl p-3.5 border border-amber-200/90 shadow-soft">
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Overdue</span>
            <Clock className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-lg font-black text-amber-800 font-mono">
            {stats?.overdueSupplierPayments ?? 0}
          </div>
          <div className="text-[10px] text-amber-700/80 mt-0.5">Past due date</div>
        </div>

        {/* Total Returns */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-soft">
          <div className="flex items-center justify-between text-purple-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Returns</span>
            <RotateCcw className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <div className="text-xs font-black text-purple-700 font-mono truncate">
            {formatCurrency(stats?.totalPurchaseReturns)}
          </div>
          <div className="text-[10px] text-purple-600/80 mt-0.5">Debit notes</div>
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
              placeholder="Search by Bill #, Supplier Invoice #, Distributor, Medicine or Batch... [/]"
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-600 focus:bg-white transition"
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

          {/* Supplier dropdown */}
          <div className="w-full md:w-52">
            <select
              value={selectedSupplierId}
              onChange={(e) => {
                setSelectedSupplierId(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-blue-600 transition"
            >
              <option value="ALL">All Distributors</option>
              {suppliers.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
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
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-blue-600 transition"
            >
              <option value="ALL">All Status</option>
              <option value="RECEIVED">Received</option>
              <option value="DRAFT">Draft</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {/* Payment Status filter */}
          <div className="w-full md:w-36">
            <select
              value={selectedPaymentStatus}
              onChange={(e) => {
                setSelectedPaymentStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-blue-600 transition"
            >
              <option value="ALL">All Payment</option>
              <option value="PAID">Paid</option>
              <option value="PARTIAL">Partially Paid</option>
              <option value="UNPAID">Unpaid</option>
              <option value="OVERDUE">Overdue Only</option>
            </select>
          </div>

          {/* Date range pickers */}
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px]"
              title="From Date"
            />
            <span className="text-slate-400 text-[10px]">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px]"
              title="To Date"
            />
          </div>

          {/* Reset Filters */}
          {(search || selectedSupplierId !== 'ALL' || selectedStatus !== 'ALL' || selectedPaymentStatus !== 'ALL' || fromDate || toDate) && (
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
          <div className="flex items-center justify-between p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs">
            <div className="flex items-center gap-2 font-bold text-blue-900">
              <CheckSquare className="w-4 h-4 text-blue-600" />
              <span>{selectedIds.size} purchase bill(s) selected</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  posSound.playClick();
                  setActiveModal('export');
                }}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs transition flex items-center gap-1 shadow-sm"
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

      {/* Purchases Data Table */}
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
                    {selectedIds.size === paginatedPurchases.length && paginatedPurchases.length > 0 ? (
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-3">Bill # & Status</th>
                <th className="py-3 px-3">Supplier Invoice #</th>
                <th className="py-3 px-4">Distributor / Supplier</th>
                <th className="py-3 px-3">Inward Date</th>
                <th className="py-3 px-3 text-center">Items & Qty</th>
                <th className="py-3 px-3 text-right">Taxable (₹)</th>
                <th className="py-3 px-3 text-right">GST (₹)</th>
                <th className="py-3 px-3 text-right">Grand Total (₹)</th>
                <th className="py-3 px-3 text-right">Paid (₹)</th>
                <th className="py-3 px-3 text-right">Outstanding (₹)</th>
                <th className="py-3 px-3 text-center">Payment</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan="13" className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                      <span className="font-semibold text-xs">Loading inward purchase register...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedPurchases.length === 0 ? (
                <tr>
                  <td colSpan="13" className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Truck className="w-10 h-10 text-slate-300" />
                      <span className="font-bold text-sm text-slate-600">No purchase records found</span>
                      <p className="text-xs text-slate-400 max-w-sm">
                        {search || selectedSupplierId !== 'ALL' || selectedStatus !== 'ALL' || selectedPaymentStatus !== 'ALL' || fromDate || toDate
                          ? 'No purchases match your active filters. Try resetting the filters.'
                          : 'No purchase bills inwarded yet. Click "Create Purchase Bill" to record your first distributor invoice.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedPurchases.map((p) => {
                  const pid = p.id || p.purchaseInvoiceNumber;
                  const isSelected = selectedIds.has(pid);
                  const grandTotal = Number(p.totalAmount || 0);
                  const paid = Number(p.paidAmount || 0);
                  const outstanding = Number(p.outstandingAmount || 0);
                  const itemsCount = p.items?.length || 0;
                  const totalUnits = (p.items || []).reduce((sum, it) => sum + Number(it.quantity || 0) + Number(it.freeQuantity || 0), 0);

                  const isCancelled = p.status === 'CANCELLED';
                  const isDraft = p.status === 'DRAFT';

                  return (
                    <tr
                      key={pid}
                      className={`hover:bg-slate-50/80 transition ${
                        isSelected ? 'bg-blue-50/40' : ''
                      } ${isCancelled ? 'opacity-60 bg-rose-50/20' : ''}`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => handleToggleRow(pid)}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>

                      {/* Internal Bill # & Status */}
                      <td className="py-3 px-3 font-mono">
                        <div className="font-bold text-slate-900 text-xs">
                          {p.purchaseInvoiceNumber}
                        </div>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 text-[9px] font-bold rounded-md ${
                            p.status === 'RECEIVED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : p.status === 'CANCELLED'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>

                      {/* Supplier Invoice # */}
                      <td className="py-3 px-3 font-mono">
                        <div className="font-extrabold text-blue-700 text-xs">
                          {p.supplierInvoiceNumber || '-'}
                        </div>
                        {p.attachments && p.attachments.length > 0 && (
                          <div className="text-[10px] text-emerald-600 flex items-center gap-0.5 mt-0.5">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Bill Attached</span>
                          </div>
                        )}
                      </td>

                      {/* Supplier Name */}
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleOpenDetail(p)}
                          className="text-left font-black text-slate-900 text-xs hover:text-blue-700 transition"
                          title="Click to view full purchase dossier"
                        >
                          {p.supplierName}
                        </button>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          GSTIN: {p.supplierGstin || 'Unregistered'}
                        </div>
                      </td>

                      {/* Inward Date */}
                      <td className="py-3 px-3 font-mono text-slate-600 text-[11px]">
                        <div>{String(p.purchaseDate).slice(0, 10)}</div>
                        <div className="text-[10px] text-slate-400">{p.purchaseType}</div>
                      </td>

                      {/* Items & Qty */}
                      <td className="py-3 px-3 text-center font-mono">
                        <div className="font-bold text-slate-800 text-xs">{itemsCount} Items</div>
                        <div className="text-[10px] text-slate-400">{totalUnits} Units</div>
                      </td>

                      {/* Taxable Amount */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-700">
                        {formatCurrency(p.taxableAmount || p.subtotal)}
                      </td>

                      {/* GST */}
                      <td className="py-3 px-3 text-right font-mono text-slate-700">
                        {formatCurrency(p.taxAmount)}
                      </td>

                      {/* Grand Total */}
                      <td className="py-3 px-3 text-right font-mono font-black text-xs text-slate-900">
                        {formatCurrency(grandTotal)}
                      </td>

                      {/* Paid */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                        {formatCurrency(paid)}
                      </td>

                      {/* Outstanding Payable */}
                      <td className="py-3 px-3 text-right font-mono font-extrabold text-xs">
                        <span
                          className={
                            outstanding > 0 && !isCancelled
                              ? 'text-rose-700 bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-200'
                              : 'text-slate-600'
                          }
                        >
                          {formatCurrency(outstanding)}
                        </span>
                      </td>

                      {/* Payment Status Badge */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.paymentStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : p.paymentStatus === 'PARTIAL'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {p.paymentStatus}
                        </span>
                      </td>

                      {/* Action buttons */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {/* Settle Payment Button (if due > 0 and not cancelled) */}
                          {outstanding > 0 && !isCancelled && canPay && (
                            <button
                              onClick={() => handleOpenPayment(p)}
                              className="px-2 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-lg font-bold text-[10px] transition flex items-center gap-1 shadow-xs"
                              title="Record Supplier Payment"
                            >
                              <CreditCard className="w-3 h-3" />
                              <span>Pay</span>
                            </button>
                          )}

                          {/* View Details */}
                          {canOpenWindow(WINDOW_IDS.PURCHASE_DETAILS) && (
                            <button
                              onClick={() => handleOpenDetail(p)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                              title={getWindowTitle(WINDOW_IDS.PURCHASE_DETAILS, 'Purchase Details')}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Print / Download GRN PDF */}
                          {canPrint && (
                            <button
                              onClick={() => handleDownloadPDF(p)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                              title="Download Official GRN PDF"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Create Return */}
                          {!isCancelled && !isDraft && canReturn && (
                            <button
                              onClick={() => handleOpenReturn(p)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-800 transition"
                              title={getWindowTitle(WINDOW_IDS.CREATE_SUPPLIER_RETURN, 'Create Supplier Return')}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Edit if Draft */}
                          {isDraft && canEdit && canOpenWindow(WINDOW_IDS.EDIT_PURCHASE) && (
                            <button
                              onClick={() => handleOpenEntry(p)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                              title={getWindowTitle(WINDOW_IDS.EDIT_PURCHASE, 'Edit Purchase')}
                            >
                              <Edit className="w-3.5 h-3.5" />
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

        {/* Pagination Bar */}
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
              of <strong className="text-slate-900 font-mono">{totalRecords}</strong> purchase bills
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="ml-2 px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:border-blue-600"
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

      {/* 1. Create / Edit Purchase Entry Modal */}
      {activeModal === 'entry' && (
        <PurchaseEntryModal
          isOpen={true}
          purchaseToEdit={targetPurchase}
          onClose={() => {
            setActiveModal(null);
            setTargetPurchase(null);
          }}
          onSaved={() => {
            setActiveModal(null);
            setTargetPurchase(null);
            loadData();
          }}
        />
      )}

      {/* 2. Purchase Detail Dossier & Verification Modal */}
      {activeModal === 'detail' && targetPurchase && (
        <PurchaseDetailModal
          isOpen={true}
          purchaseId={targetPurchase.id || targetPurchase.purchaseInvoiceNumber}
          onClose={() => {
            setActiveModal(null);
            setTargetPurchase(null);
          }}
          onRecordPayment={(p) => {
            setTargetPurchase(p);
            setActiveModal('payment');
          }}
          onCreateReturn={(p) => {
            setTargetPurchase(p);
            setActiveModal('return');
          }}
          onPurchaseUpdated={() => {
            loadData();
          }}
        />
      )}

      {/* 3. Disburse Supplier Payment Modal */}
      {activeModal === 'payment' && targetPurchase && (
        <PurchasePaymentModal
          isOpen={true}
          purchase={targetPurchase}
          onClose={() => {
            setActiveModal(null);
            setTargetPurchase(null);
          }}
          onPaymentSuccess={() => {
            setActiveModal(null);
            setTargetPurchase(null);
            loadData();
          }}
        />
      )}

      {/* 4. Purchase Return / Debit Note Modal */}
      {activeModal === 'return' && targetPurchase && (
        <PurchaseReturnModal
          isOpen={true}
          purchase={targetPurchase}
          onClose={() => {
            setActiveModal(null);
            setTargetPurchase(null);
          }}
          onReturnSuccess={() => {
            setActiveModal(null);
            setTargetPurchase(null);
            loadData();
          }}
        />
      )}

      {/* 5. Import Purchases Modal */}
      {activeModal === 'import' && (
        <PurchaseImportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          onImportSuccess={() => {
            setActiveModal(null);
            loadData();
          }}
        />
      )}

      {/* 6. Export Purchases Modal */}
      {activeModal === 'export' && (
        <PurchaseExportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          totalPurchasesCount={totalRecords}
          currentSupplierId={selectedSupplierId}
          currentStatus={selectedStatus}
          currentPaymentStatus={selectedPaymentStatus}
          currentFromDate={fromDate}
          currentToDate={toDate}
        />
      )}

      {/* 7. Purchase Reports Modal */}
      {activeModal === 'reports' && (
        <PurchaseReportsModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
