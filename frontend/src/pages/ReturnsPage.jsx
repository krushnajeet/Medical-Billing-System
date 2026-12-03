import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  RotateCcw,
  Truck,
  Search,
  Plus,
  Filter,
  FileSpreadsheet,
  Download,
  RefreshCw,
  Printer,
  Eye,
  AlertTriangle,
  Receipt,
  User,
  Calendar,
  CreditCard,
  Building,
  CheckCircle2,
  Ban,
  TrendingDown,
  Layers,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Sparkles,
  Check
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import FullBillReturnModal from '../components/FullBillReturnModal';
import PartialBillReturnModal from '../components/PartialBillReturnModal';
import SeparateMedicineReturnModal from '../components/SeparateMedicineReturnModal';
import SalesReturnDetailModal from '../components/SalesReturnDetailModal';
import FullPurchaseBillReturnModal from '../components/FullPurchaseBillReturnModal';
import PartialPurchaseBillReturnModal from '../components/PartialPurchaseBillReturnModal';
import SeparateSupplierReturnModal from '../components/SeparateSupplierReturnModal';
import PurchaseReturnDetailModal from '../components/PurchaseReturnDetailModal';

export default function ReturnsPage({ initialReturnMode = null, initialInvoiceNumber = '', initialTab = null, navTs = 0 }) {
  const { canAccessModule, canOpenWindow, hasPermission } = useModules();
  const canViewSalesReturns = canAccessModule('patient_returns');
  const canAddSalesReturn = hasPermission('patient_returns', 'add') && canOpenWindow(WINDOW_IDS.CREATE_SALES_RETURN);
  const canViewSupplierReturns = canAccessModule('supplier_returns');
  const canAddSupplierReturn = hasPermission('supplier_returns', 'add') && canOpenWindow(WINDOW_IDS.CREATE_SUPPLIER_RETURN);

  const [activeTab, setActiveTab] = useState(() => {
    if (initialTab === 'purchases' || initialTab === 'purchases_create') return 'purchases';
    if (!canViewSalesReturns && canViewSupplierReturns) return 'purchases';
    return 'sales';
  }); // 'sales' | 'purchases'

  useEffect(() => {
    if (!initialTab) return;
    if (initialTab === 'sales' && canViewSalesReturns) {
      setActiveTab('sales');
    } else if (initialTab === 'sales_create' && canViewSalesReturns) {
      setActiveTab('sales');
      if (canAddSalesReturn) setActiveModal('full_bill_return');
    } else if (initialTab === 'purchases' && canViewSupplierReturns) {
      setActiveTab('purchases');
    } else if (initialTab === 'purchases_create' && canViewSupplierReturns) {
      setActiveTab('purchases');
      if (canAddSupplierReturn) setActiveModal('full_purchase_return');
    }
  }, [initialTab, navTs, canViewSalesReturns, canViewSupplierReturns, canAddSalesReturn, canAddSupplierReturn]);

  // Single active modal state enum to guarantee zero modal stacking
  // 'full_bill_return' | 'partial_bill_return' | 'separate_medicine_return' | 'view_sales' |
  // 'full_purchase_return' | 'partial_purchase_return' | 'separate_supplier_return' | 'view_purchase' | null
  const [activeModal, setActiveModal] = useState(initialReturnMode);
  const [prefillInvoice, setPrefillInvoice] = useState(initialInvoiceNumber);
  const [prefillPurchase, setPrefillPurchase] = useState('');
  const [selectedReturn, setSelectedReturn] = useState(null);
  const searchInputRef = useRef(null);

  // Centralized Shortcuts Registration for Medicine Returns
  useContextShortcuts(
    'returns',
    {
      'returns.full_sales_return': () => {
        posSound.playClick();
        setActiveTab('sales');
        setActiveModal('full_bill_return');
      },
      'returns.partial_sales_return': () => {
        posSound.playClick();
        setActiveTab('sales');
        setActiveModal('partial_bill_return');
      },
      'returns.separate_medicine_return': () => {
        posSound.playClick();
        setActiveTab('sales');
        setActiveModal('separate_medicine_return');
      },
      'returns.full_purchase_return': () => {
        posSound.playClick();
        setActiveTab('purchases');
        setActiveModal('full_purchase_return');
      },
      'returns.partial_purchase_return': () => {
        posSound.playClick();
        setActiveTab('purchases');
        setActiveModal('partial_purchase_return');
      },
      'returns.separate_supplier_return': () => {
        posSound.playClick();
        setActiveTab('purchases');
        setActiveModal('separate_supplier_return');
      },
      'returns.search': () => {
        posSound.playClick();
        searchInputRef.current?.focus();
      },
      'returns.refresh': () => {
        posSound.playClick();
        loadSalesData();
        loadPurchaseData();
      }
    },
    []
  );

  // Sales Returns State
  const [salesStats, setSalesStats] = useState(null);
  const [salesReturns, setSalesReturns] = useState([]);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesSearch, setSalesSearch] = useState('');
  const [salesReturnTypeFilter, setSalesReturnTypeFilter] = useState('');
  const [salesApprovalFilter, setSalesApprovalFilter] = useState('');
  const [salesStatusFilter, setSalesStatusFilter] = useState('');
  const [salesRefundFilter, setSalesRefundFilter] = useState('');
  const [salesStartDate, setSalesStartDate] = useState('');
  const [salesEndDate, setSalesEndDate] = useState('');
  const [salesPage, setSalesPage] = useState(1);
  const [salesTotal, setSalesTotal] = useState(0);

  // Purchase Returns State
  const [purchaseStats, setPurchaseStats] = useState(null);
  const [purchaseReturns, setPurchaseReturns] = useState([]);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchaseSearch, setPurchaseSearch] = useState('');
  const [purchaseReturnTypeFilter, setPurchaseReturnTypeFilter] = useState('');
  const [purchaseApprovalFilter, setPurchaseApprovalFilter] = useState('');
  const [purchaseStatusFilter, setPurchaseStatusFilter] = useState('');
  const [purchaseSettlementFilter, setPurchaseSettlementFilter] = useState('');
  const [purchaseStartDate, setPurchaseStartDate] = useState('');
  const [purchaseEndDate, setPurchaseEndDate] = useState('');
  const [purchasePage, setPurchasePage] = useState(1);
  const [purchaseTotal, setPurchaseTotal] = useState(0);

  useEffect(() => {
    if (initialReturnMode) {
      setActiveModal(initialReturnMode);
    }
    if (initialInvoiceNumber) {
      setPrefillInvoice(initialInvoiceNumber);
    }
  }, [initialReturnMode, initialInvoiceNumber]);

  useEffect(() => {
    loadSalesData();
    loadPurchaseData();
  }, []);

  useEffect(() => {
    if (activeTab === 'sales') {
      loadSalesReturns();
    } else {
      loadPurchaseReturns();
    }
  }, [
    activeTab,
    salesSearch,
    salesReturnTypeFilter,
    salesApprovalFilter,
    salesStatusFilter,
    salesRefundFilter,
    salesStartDate,
    salesEndDate,
    salesPage,
    purchaseSearch,
    purchaseReturnTypeFilter,
    purchaseApprovalFilter,
    purchaseStatusFilter,
    purchaseSettlementFilter,
    purchaseStartDate,
    purchaseEndDate,
    purchasePage
  ]);

  const loadSalesData = async () => {
    loadSalesStats();
    loadSalesReturns();
  };

  const loadPurchaseData = async () => {
    loadPurchaseStats();
    loadPurchaseReturns();
  };

  const loadSalesStats = async () => {
    try {
      const res = await api.getSalesReturnStats();
      if (res.success) setSalesStats(res.stats);
    } catch (err) {
      console.error('Failed to load sales return stats:', err);
    }
  };

  const loadSalesReturns = async () => {
    setSalesLoading(true);
    try {
      const params = {
        search: salesSearch,
        returnType: salesReturnTypeFilter,
        approvalStatus: salesApprovalFilter,
        status: salesStatusFilter,
        refundStatus: salesRefundFilter,
        startDate: salesStartDate,
        endDate: salesEndDate,
        page: salesPage,
        limit: 25
      };
      const res = await api.getSalesReturns(params);
      if (res.success) {
        setSalesReturns(res.returns || []);
        setSalesTotal(res.total || 0);
      }
    } catch (err) {
      console.error('Failed to load sales returns:', err);
    } finally {
      setSalesLoading(false);
    }
  };

  const loadPurchaseStats = async () => {
    try {
      const res = await api.getPurchaseReturnStats();
      if (res.success) setPurchaseStats(res.stats);
    } catch (err) {
      console.error('Failed to load purchase return stats:', err);
    }
  };

  const loadPurchaseReturns = async () => {
    setPurchaseLoading(true);
    try {
      const params = {
        search: purchaseSearch,
        returnType: purchaseReturnTypeFilter,
        approvalStatus: purchaseApprovalFilter,
        status: purchaseStatusFilter,
        settlementStatus: purchaseSettlementFilter,
        startDate: purchaseStartDate,
        endDate: purchaseEndDate,
        page: purchasePage,
        limit: 25
      };
      const res = await api.getPurchaseReturnsList(params);
      if (res.success) {
        setPurchaseReturns(res.returns || []);
        setPurchaseTotal(res.total || 0);
      }
    } catch (err) {
      console.error('Failed to load purchase returns:', err);
    } finally {
      setPurchaseLoading(false);
    }
  };

  const openSalesReturnDetail = (r) => {
    if (!canOpenWindow(WINDOW_IDS.SALES_RETURN_DETAILS)) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.SALES_RETURN_DETAILS, 'Sales Return Details')}`);
      return;
    }
    posSound.playClick();
    setSelectedReturn(r);
    setActiveModal('view_sales');
  };

  const openPurchaseReturnDetail = (r) => {
    if (!canOpenWindow(WINDOW_IDS.SUPPLIER_RETURN_DETAILS)) {
      posSound.playWarning();
      alert(`Permission denied for ${getWindowTitle(WINDOW_IDS.SUPPLIER_RETURN_DETAILS, 'Supplier Return Details')}`);
      return;
    }
    posSound.playClick();
    setSelectedReturn(r);
    setActiveModal('view_purchase');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto select-none animate-fade-in">
      {/* Top Header & Tab Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>
              {activeTab === 'purchases'
                ? getWindowTitle(WINDOW_IDS.RETURN_TO_SUPPLIER, 'Return to Supplier')
                : getWindowTitle(WINDOW_IDS.SALES_RETURN_FROM_PATIENT, 'Sales Return from Patient')}
            </span>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-900 text-white uppercase tracking-wider">
              Statutory Ledger
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage patient medicine returns, customer credit notes, vendor return debit notes & batch reconciliation
          </p>
        </div>

        {/* Tab Toggle Buttons */}
        <div className="p-1 bg-slate-200/80 rounded-2xl flex items-center gap-1 shadow-inner max-w-md">
          {canViewSalesReturns && (
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setActiveTab('sales');
              }}
              className={`flex-1 px-4 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                activeTab === 'sales'
                  ? 'bg-white text-purple-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{getWindowTitle(WINDOW_IDS.SALES_RETURN_FROM_PATIENT, 'Sales Return from Patient')}</span>
            </button>
          )}

          {canViewSupplierReturns && (
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setActiveTab('purchases');
              }}
              className={`flex-1 px-4 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                activeTab === 'purchases'
                  ? 'bg-white text-rose-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>{getWindowTitle(WINDOW_IDS.RETURN_TO_SUPPLIER, 'Return to Supplier')}</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: SALES RETURNS (PATIENT MEDICINE RETURNS) */}
      {/* ========================================================================= */}
      {activeTab === 'sales' && (
        <div className="space-y-6">
          {/* Dynamic 10 KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Total Returns</div>
              <div className="text-base font-black text-slate-900 mt-1 font-mono">
                {salesStats?.totalSalesReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-purple-50/60 rounded-2xl border border-purple-200/80 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-purple-700">Full Bill (A)</div>
              <div className="text-base font-black text-purple-900 mt-1 font-mono">
                {salesStats?.fullBillReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-indigo-50/60 rounded-2xl border border-indigo-200/80 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-indigo-700">Partial Bill (B)</div>
              <div className="text-base font-black text-indigo-900 mt-1 font-mono">
                {salesStats?.partialBillReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-amber-50/60 rounded-2xl border border-amber-200/80 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-amber-700">Separate (C)</div>
              <div className="text-base font-black text-amber-900 mt-1 font-mono">
                {salesStats?.separateMedicineReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Today's Returns</div>
              <div className="text-base font-black text-purple-700 mt-1 font-mono">
                {salesStats?.todayReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">This Month</div>
              <div className="text-base font-black text-slate-800 mt-1 font-mono">
                {salesStats?.thisMonthReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Returned Qty</div>
              <div className="text-base font-black text-slate-800 mt-1 font-mono">
                {salesStats?.totalReturnedMedicines ?? salesStats?.totalReturnedQuantity ?? 0}
              </div>
            </div>

            <div className="p-3 bg-purple-50/70 rounded-2xl border border-purple-200 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-purple-700">Total Return Amt</div>
              <div className="text-sm font-black text-purple-900 mt-1 font-mono">
                ₹{Number(salesStats?.totalReturnAmount || 0).toFixed(2)}
              </div>
            </div>

            <div className="p-3 bg-emerald-50/70 rounded-2xl border border-emerald-200 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-emerald-700">Refunded Total</div>
              <div className="text-sm font-black text-emerald-900 mt-1 font-mono">
                ₹{Number(salesStats?.totalRefundAmount ?? salesStats?.totalRefundedAmount ?? 0).toFixed(2)}
              </div>
            </div>

            <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-amber-700">Pending Refunds</div>
              <div className="text-sm font-black text-amber-900 mt-1 font-mono">
                {salesStats?.pendingRefundsCount || 0} (₹{Number(salesStats?.pendingRefundsAmount || 0).toFixed(0)})
              </div>
            </div>
          </div>

          {/* Three Dedicated Top Action Return Method Cards */}
          {canAddSalesReturn && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Option A: Full Original Bill Return */}
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setPrefillInvoice('');
                setActiveModal('full_bill_return');
              }}
              className="p-4 rounded-2xl bg-gradient-to-br from-purple-700 to-indigo-800 text-white text-left shadow-lg shadow-purple-900/15 hover:shadow-purple-900/25 hover:scale-[1.01] active:scale-[0.99] transition flex items-center justify-between group"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/20 text-white tracking-wider uppercase">
                    Method 1 • Option A
                  </span>
                </div>
                <h3 className="text-sm font-black tracking-tight flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4 text-purple-200 group-hover:-rotate-45 transition-transform" />
                  <span>{getWindowTitle(WINDOW_IDS.FULL_BILL_RETURN, 'Full Original Bill Return')}</span>
                </h3>
                <p className="text-[11px] text-purple-200/90 leading-tight">
                  Return all remaining medicines from an invoice in 1 click
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 ml-3">
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </button>

            {/* Option B: Partial Bill Return */}
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setPrefillInvoice('');
                setActiveModal('partial_bill_return');
              }}
              className="p-4 rounded-2xl bg-gradient-to-br from-indigo-700 to-blue-800 text-white text-left shadow-lg shadow-indigo-900/15 hover:shadow-indigo-900/25 hover:scale-[1.01] active:scale-[0.99] transition flex items-center justify-between group"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/20 text-white tracking-wider uppercase">
                    Method 2 • Option B
                  </span>
                </div>
                <h3 className="text-sm font-black tracking-tight flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-200 group-hover:scale-110 transition-transform" />
                  <span>{getWindowTitle(WINDOW_IDS.PARTIAL_BILL_RETURN, 'Return Selected Medicines (Partial Bill)')}</span>
                </h3>
                <p className="text-[11px] text-indigo-200/90 leading-tight">
                  Choose specific items & quantities from original bill
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 ml-3">
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </button>

            {/* Option C: Separate Medicine Return */}
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setActiveModal('separate_medicine_return');
              }}
              className="p-4 rounded-2xl bg-gradient-to-br from-amber-600 to-orange-700 text-white text-left shadow-lg shadow-amber-900/15 hover:shadow-amber-900/25 hover:scale-[1.01] active:scale-[0.99] transition flex items-center justify-between group"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/20 text-white tracking-wider uppercase">
                    Method 3 • Option C
                  </span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-white/20 text-white">
                    Without Bill
                  </span>
                </div>
                <h3 className="text-sm font-black tracking-tight flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-amber-200 group-hover:rotate-90 transition-transform" />
                  <span>{getWindowTitle(WINDOW_IDS.SEPARATE_MEDICINE_RETURN, 'Separate Medicine Return')}</span>
                </h3>
                <p className="text-[11px] text-amber-100/90 leading-tight">
                  Return medicines without bill + historical verification & manager audit
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 ml-3">
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </button>
          </div>
          )}

          {/* Action Toolbar & Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-soft space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1 max-w-4xl">
                {/* Search */}
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={salesSearch}
                    onChange={(e) => setSalesSearch(e.target.value)}
                    placeholder="Search Return #, Invoice #, Patient Name, or Mobile... [/]"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:border-purple-600 focus:bg-white transition"
                  />
                </div>

                {/* Return Type Filter */}
                <select
                  value={salesReturnTypeFilter}
                  onChange={(e) => setSalesReturnTypeFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-purple-600"
                >
                  <option value="">All Return Types</option>
                  <option value="FULL_BILL_RETURN">Option A: Full Bill</option>
                  <option value="PARTIAL_BILL_RETURN">Option B: Partial Bill</option>
                  <option value="SEPARATE_MEDICINE_RETURN">Option C: Separate (No Bill)</option>
                </select>

                {/* Approval Status */}
                <select
                  value={salesApprovalFilter}
                  onChange={(e) => setSalesApprovalFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-purple-600"
                >
                  <option value="">All Approvals</option>
                  <option value="APPROVED">Approved</option>
                  <option value="PENDING_APPROVAL">Pending Manager</option>
                  <option value="REJECTED">Rejected</option>
                </select>

                {/* Status Filter */}
                <select
                  value={salesStatusFilter}
                  onChange={(e) => setSalesStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-purple-600"
                >
                  <option value="">All Statuses</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>

                {/* Refund Status */}
                <select
                  value={salesRefundFilter}
                  onChange={(e) => setSalesRefundFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-purple-600"
                >
                  <option value="">All Refunds</option>
                  <option value="REFUNDED">Refunded</option>
                  <option value="PENDING">Pending Refund</option>
                </select>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadSalesData}
                  className="p-2.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                  title="Refresh Sales Returns"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => api.downloadFile('/api/sales-returns/export/csv', 'Sales_Returns.csv').catch((err) => alert(err.message || 'CSV export failed'))}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => api.downloadFile('/api/sales-returns/export/xlsx', 'Sales_Returns.xlsx').catch((err) => alert(err.message || 'Excel export failed'))}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Excel</span>
                </button>
              </div>
            </div>
          </div>

          {/* Sales Returns Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="p-3.5">Return Voucher #</th>
                    <th className="p-3.5">Type</th>
                    <th className="p-3.5">Return Date</th>
                    <th className="p-3.5">Original Invoice</th>
                    <th className="p-3.5">Patient / Customer</th>
                    <th className="p-3.5 text-center">Items</th>
                    <th className="p-3.5 text-right">Return Amount</th>
                    <th className="p-3.5">Refund Details</th>
                    <th className="p-3.5 text-center">Approval</th>
                    <th className="p-3.5 text-center">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {salesLoading ? (
                    <tr>
                      <td colSpan="11" className="p-8 text-center text-slate-400">
                        Loading sales returns...
                      </td>
                    </tr>
                  ) : salesReturns.length === 0 ? (
                    <tr>
                      <td colSpan="11" className="p-12 text-center text-slate-400 space-y-2">
                        <RotateCcw className="w-8 h-8 text-slate-300 mx-auto" />
                        <div className="font-bold text-slate-600">No Sales Returns Found</div>
                        <div className="text-xs">Use one of the return buttons above (Option A, Option B, or Option C) to process customer returns.</div>
                      </td>
                    </tr>
                  ) : (
                    salesReturns.map((r) => {
                      const isCancelled = r.status === 'CANCELLED';
                      const rType = r.returnType || 'PARTIAL_BILL_RETURN';
                      const isOptionA = rType === 'FULL_BILL_RETURN';
                      const isOptionC = rType === 'SEPARATE_MEDICINE_RETURN';
                      const isUnverified = isOptionC && !r.isOriginalInvoiceVerified;

                      return (
                        <tr
                          key={r.id || r.returnNumber}
                          className="hover:bg-slate-50/80 transition cursor-pointer"
                          onClick={() => openSalesReturnDetail(r)}
                        >
                          <td className="p-3.5 font-mono font-bold text-purple-700">
                            {r.returnNumber}
                          </td>
                          <td className="p-3.5">
                            {isOptionA && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200">
                                Full Bill (A)
                              </span>
                            )}
                            {!isOptionA && !isOptionC && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-100 text-indigo-800 border border-indigo-200">
                                Partial Bill (B)
                              </span>
                            )}
                            {isOptionC && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                                Separate (C)
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-slate-600">{r.returnDate || '-'}</td>
                          <td className="p-3.5 font-mono text-slate-800">
                            {isUnverified ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                UNVERIFIED / NO BILL
                              </span>
                            ) : (
                              <span className="font-bold text-slate-800">
                                {r.originalInvoiceNumber || '-'}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5">
                            <div className="font-bold text-slate-900">{r.customerName || 'Walk-in'}</div>
                            {r.customerMobile && (
                              <div className="text-[10px] text-slate-400">{r.customerMobile}</div>
                            )}
                          </td>
                          <td className="p-3.5 text-center font-mono">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold text-slate-700 text-[11px]">
                              {r.items?.length || 0}
                            </span>
                          </td>
                          <td className="p-3.5 text-right font-mono font-black text-slate-900">
                            ₹{Number(r.totalReturnAmount ?? r.returnAmount ?? 0).toFixed(2)}
                          </td>
                          <td className="p-3.5">
                            <div className="font-semibold text-slate-800 text-[11px]">
                              {r.refundMethod}
                            </div>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                r.refundStatus === 'REFUNDED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {r.refundStatus}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            {r.approvalStatus === 'PENDING_APPROVAL' ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                <Clock className="w-3 h-3 text-amber-600 animate-pulse" />
                                <span>Pending</span>
                              </span>
                            ) : r.approvalStatus === 'REJECTED' ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                                <span>Rejected</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Approved</span>
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-center">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                                isCancelled
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td
                            className="p-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openSalesReturnDetail(r)}
                                className="p-1.5 text-slate-500 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition"
                                title="View Details"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => api.downloadFile(api.getSalesReturnVoucherPdfUrl(r.returnNumber || r.id), `${r.returnNumber || 'sales-return'}.pdf`, true).catch((err) => alert(err.message || 'Failed to open voucher PDF'))}
                                className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition"
                                title="Print / Download Voucher"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination footer */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <div>Total Records: {salesTotal}</div>
              <div className="flex items-center gap-2">
                <button
                  disabled={salesPage <= 1}
                  onClick={() => setSalesPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="font-mono font-bold">Page {salesPage}</span>
                <button
                  disabled={salesReturns.length < 25}
                  onClick={() => setSalesPage((p) => p + 1)}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PURCHASE RETURNS (SUPPLIER MEDICINE RETURNS & DEBIT NOTES) */}
      {/* ========================================================================= */}
      {activeTab === 'purchases' && (
        <div className="space-y-6">
          {/* 12 Dynamic KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12 gap-2.5">
            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Total Returns</div>
              <div className="text-base font-black text-slate-900 mt-1 font-mono">
                {purchaseStats?.totalSupplierReturns ?? purchaseStats?.totalPurchaseReturns ?? 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Full Bill (A)</div>
              <div className="text-base font-black text-rose-700 mt-1 font-mono">
                {purchaseStats?.fullPurchaseBillReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Partial Bill (B)</div>
              <div className="text-base font-black text-indigo-700 mt-1 font-mono">
                {purchaseStats?.partialPurchaseBillReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Separate (C)</div>
              <div className="text-base font-black text-amber-600 mt-1 font-mono">
                {purchaseStats?.separateMedicineReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Today's Returns</div>
              <div className="text-base font-black text-rose-700 mt-1 font-mono">
                {purchaseStats?.todayReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">This Month</div>
              <div className="text-base font-black text-slate-800 mt-1 font-mono">
                {purchaseStats?.thisMonthReturns || 0}
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-slate-400">Returned Units</div>
              <div className="text-base font-black text-slate-800 mt-1 font-mono">
                {purchaseStats?.totalReturnedQuantity || 0}
              </div>
            </div>

            <div className="p-3 bg-rose-50/70 rounded-2xl border border-rose-200 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-rose-700">Total Debit Amt</div>
              <div className="text-sm font-black text-rose-900 mt-1 font-mono">
                ₹{Number(purchaseStats?.totalReturnAmount || 0).toFixed(2)}
              </div>
            </div>

            <div className="p-3 bg-indigo-50/70 rounded-2xl border border-indigo-200 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-indigo-700">Credit Notes</div>
              <div className="text-base font-black text-indigo-900 mt-1 font-mono">
                {purchaseStats?.creditNotesReceivedCount ?? purchaseStats?.creditNotesReceived ?? 0}
              </div>
            </div>

            <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-amber-700">Pending CNs</div>
              <div className="text-base font-black text-amber-900 mt-1 font-mono">
                {purchaseStats?.pendingCreditNotesCount ?? purchaseStats?.pendingCreditNotes ?? 0}
              </div>
            </div>

            <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-amber-700">Pending Refunds</div>
              <div className="text-base font-black text-amber-900 mt-1 font-mono">
                {purchaseStats?.pendingSupplierRefundsCount ?? purchaseStats?.pendingSupplierRefunds ?? 0}
              </div>
            </div>

            <div className="p-3 bg-emerald-50/70 rounded-2xl border border-emerald-200 shadow-soft">
              <div className="text-[9px] font-bold uppercase text-emerald-700">Completed</div>
              <div className="text-base font-black text-emerald-900 mt-1 font-mono">
                {purchaseStats?.completedSupplierReturns ?? purchaseStats?.completedReturns ?? 0}
              </div>
            </div>
          </div>

          {/* Three Dedicated Top Action Return Method Cards */}
          {canAddSupplierReturn && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Option A: Full Purchase Bill Return */}
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setPrefillPurchase('');
                setActiveModal('full_purchase_return');
              }}
              className="p-4 rounded-2xl bg-gradient-to-br from-rose-700 to-red-800 text-white text-left shadow-lg shadow-rose-900/15 hover:shadow-rose-900/25 hover:scale-[1.01] active:scale-[0.99] transition flex items-center justify-between group"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/20 text-white tracking-wider uppercase">
                    Method 1 • Option A
                  </span>
                </div>
                <h3 className="text-sm font-black tracking-tight flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4 text-rose-200 group-hover:-rotate-45 transition-transform" />
                  <span>{getWindowTitle(WINDOW_IDS.FULL_PURCHASE_RETURN, 'Full Purchase Bill Return')}</span>
                </h3>
                <p className="text-[11px] text-rose-200/90 leading-tight">
                  Return all remaining medicines on a GRN/purchase bill in 1 click
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 ml-3">
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </button>

            {/* Option B: Partial Purchase Bill Return */}
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setPrefillPurchase('');
                setActiveModal('partial_purchase_return');
              }}
              className="p-4 rounded-2xl bg-gradient-to-br from-indigo-700 to-blue-800 text-white text-left shadow-lg shadow-indigo-900/15 hover:shadow-indigo-900/25 hover:scale-[1.01] active:scale-[0.99] transition flex items-center justify-between group"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/20 text-white tracking-wider uppercase">
                    Method 2 • Option B
                  </span>
                </div>
                <h3 className="text-sm font-black tracking-tight flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-200 group-hover:scale-110 transition-transform" />
                  <span>{getWindowTitle(WINDOW_IDS.PARTIAL_BILL_RETURN, 'Return Selected Medicines (Partial Bill)')}</span>
                </h3>
                <p className="text-[11px] text-indigo-200/90 leading-tight">
                  Choose specific items, batches & quantities from purchase invoice
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 ml-3">
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </button>

            {/* Option C: Separate Supplier Medicine Return */}
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setActiveModal('separate_supplier_return');
              }}
              className="p-4 rounded-2xl bg-gradient-to-br from-amber-600 to-orange-700 text-white text-left shadow-lg shadow-amber-900/15 hover:shadow-amber-900/25 hover:scale-[1.01] active:scale-[0.99] transition flex items-center justify-between group"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/20 text-white tracking-wider uppercase">
                    Method 3 • Option C
                  </span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-white/20 text-white">
                    Without Bill
                  </span>
                </div>
                <h3 className="text-sm font-black tracking-tight flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-amber-200 group-hover:rotate-90 transition-transform" />
                  <span>{getWindowTitle(WINDOW_IDS.SEPARATE_SUPPLIER_RETURN, 'Separate Supplier Medicine Return')}</span>
                </h3>
                <p className="text-[11px] text-amber-100/90 leading-tight">
                  Return items without bill + historical purchase scanner & manager audit
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 ml-3">
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </button>
          </div>
          )}

          {/* Action Toolbar & Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-soft space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1 max-w-4xl">
                {/* Search */}
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={purchaseSearch}
                    onChange={(e) => setPurchaseSearch(e.target.value)}
                    placeholder="Search Debit Note #, Purchase #, Supplier Name, or Batch #..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:border-rose-600 focus:bg-white transition"
                  />
                </div>

                {/* Return Type Filter */}
                <select
                  value={purchaseReturnTypeFilter}
                  onChange={(e) => setPurchaseReturnTypeFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-rose-600"
                >
                  <option value="">All Return Types</option>
                  <option value="FULL_PURCHASE_BILL_RETURN">Option A: Full Purchase Bill</option>
                  <option value="PARTIAL_PURCHASE_BILL_RETURN">Option B: Partial Bill</option>
                  <option value="SEPARATE_SUPPLIER_RETURN">Option C: Separate (No Bill)</option>
                </select>

                {/* Approval Status Filter */}
                <select
                  value={purchaseApprovalFilter}
                  onChange={(e) => setPurchaseApprovalFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-rose-600"
                >
                  <option value="">All Approvals</option>
                  <option value="APPROVED">Approved</option>
                  <option value="PENDING_APPROVAL">Pending Approval</option>
                  <option value="REJECTED">Rejected</option>
                </select>

                {/* Status Filter */}
                <select
                  value={purchaseStatusFilter}
                  onChange={(e) => setPurchaseStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-rose-600"
                >
                  <option value="">All Statuses</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>

                {/* Settlement Filter */}
                <select
                  value={purchaseSettlementFilter}
                  onChange={(e) => setPurchaseSettlementFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-rose-600"
                >
                  <option value="">All Settlements</option>
                  <option value="SETTLED">Settled</option>
                  <option value="PENDING">Pending Settlement</option>
                </select>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadPurchaseData}
                  className="p-2.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                  title="Refresh Purchase Returns"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => api.downloadFile('/api/purchase-returns/export/csv', 'Purchase_Returns.csv').catch((err) => alert(err.message || 'CSV export failed'))}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => api.downloadFile('/api/purchase-returns/export/xlsx', 'Purchase_Returns.xlsx').catch((err) => alert(err.message || 'Excel export failed'))}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Excel</span>
                </button>
              </div>
            </div>

            {/* Date range row */}
            <div className="flex items-center gap-2 text-xs text-slate-600 pt-1 border-t border-slate-100">
              <span className="font-semibold text-slate-500">Date Range:</span>
              <input
                type="date"
                value={purchaseStartDate}
                onChange={(e) => setPurchaseStartDate(e.target.value)}
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={purchaseEndDate}
                onChange={(e) => setPurchaseEndDate(e.target.value)}
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              />
              {(purchaseStartDate || purchaseEndDate || purchaseSearch || purchaseReturnTypeFilter || purchaseApprovalFilter || purchaseStatusFilter || purchaseSettlementFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setPurchaseSearch('');
                    setPurchaseReturnTypeFilter('');
                    setPurchaseApprovalFilter('');
                    setPurchaseStatusFilter('');
                    setPurchaseSettlementFilter('');
                    setPurchaseStartDate('');
                    setPurchaseEndDate('');
                    setPurchasePage(1);
                  }}
                  className="ml-auto text-xs text-rose-600 hover:underline font-medium"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Purchase Returns Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="p-3.5">Debit Note #</th>
                    <th className="p-3.5">Return Type</th>
                    <th className="p-3.5">Return Date</th>
                    <th className="p-3.5">Original GRN</th>
                    <th className="p-3.5">Supplier / Vendor</th>
                    <th className="p-3.5 text-center">Items</th>
                    <th className="p-3.5 text-right">Debit Total</th>
                    <th className="p-3.5 text-center">Settlement</th>
                    <th className="p-3.5 text-center">Approval</th>
                    <th className="p-3.5 text-center">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {purchaseLoading ? (
                    <tr>
                      <td colSpan="11" className="p-8 text-center text-slate-400">
                        Loading purchase returns...
                      </td>
                    </tr>
                  ) : purchaseReturns.length === 0 ? (
                    <tr>
                      <td colSpan="11" className="p-12 text-center text-slate-400 space-y-2">
                        <Truck className="w-8 h-8 text-slate-300 mx-auto" />
                        <div className="font-bold text-slate-600">No Purchase Returns Found</div>
                        <div className="text-xs">Use the action cards above to initiate Option A, Option B, or Option C supplier returns.</div>
                      </td>
                    </tr>
                  ) : (
                    purchaseReturns.map((r) => {
                      const isCancelled = r.status === 'CANCELLED';
                      const isSeparate = r.returnType === 'SEPARATE_SUPPLIER_RETURN' || !r.isOriginalPurchaseVerified;
                      const isPartial = r.returnType === 'PARTIAL_PURCHASE_BILL_RETURN';
                      const isApproved = r.approvalStatus === 'APPROVED' || (!r.approvalStatus && !isSeparate);
                      const isPendingApproval = r.approvalStatus === 'PENDING_APPROVAL';
                      const isRejected = r.approvalStatus === 'REJECTED';

                      return (
                        <tr
                          key={r.id || r.returnNumber}
                          className="hover:bg-slate-50/80 transition cursor-pointer"
                          onClick={() => openPurchaseReturnDetail(r)}
                        >
                          <td className="p-3.5 font-mono font-bold text-rose-700">
                            {r.returnNumber}
                          </td>
                          <td className="p-3.5">
                            {isSeparate ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 flex items-center gap-1 w-max">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>Option C (No Bill)</span>
                              </span>
                            ) : isPartial ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 flex items-center gap-1 w-max">
                                <Layers className="w-3 h-3 text-indigo-600" />
                                <span>Option B (Partial)</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 flex items-center gap-1 w-max">
                                <RotateCcw className="w-3 h-3 text-purple-600" />
                                <span>Option A (Full)</span>
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-slate-600">{r.returnDate || '-'}</td>
                          <td className="p-3.5 font-mono">
                            {isSeparate ? (
                              <span className="inline-block px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-extrabold border border-amber-200">
                                UNVERIFIED / NO ORIGINAL PURCHASE BILL
                              </span>
                            ) : (
                              <span className="text-slate-800 font-semibold">
                                {r.purchaseInvoiceNumber || '-'}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 font-bold text-slate-900">
                            {r.supplierName || 'Distributor'}
                          </td>
                          <td className="p-3.5 text-center font-mono">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold text-slate-700 text-[11px]">
                              {r.items?.length || 0}
                            </span>
                          </td>
                          <td className="p-3.5 text-right font-mono font-black text-slate-900">
                            ₹{Number(r.totalReturnAmount || 0).toFixed(2)}
                          </td>
                          <td className="p-3.5 text-center">
                            <span
                              className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                r.settlementStatus === 'SETTLED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {r.settlementStatus || 'PENDING'}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            {isPendingApproval ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1 justify-center">
                                <Clock className="w-3 h-3 text-amber-600" />
                                <span>PENDING APPROVAL</span>
                              </span>
                            ) : isRejected ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1 justify-center">
                                <Ban className="w-3 h-3 text-rose-600" />
                                <span>REJECTED</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1 justify-center">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>APPROVED</span>
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-center">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                                isCancelled
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td
                            className="p-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openPurchaseReturnDetail(r)}
                                className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                                title="View Details & Audit"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => api.downloadFile(api.getPurchaseReturnDebitNotePdfUrl(r.returnNumber || r.id), `${r.returnNumber || 'debit-note'}.pdf`, true).catch((err) => alert(err.message || 'Failed to open debit note PDF'))}
                                className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition"
                                title="Print / Download Debit Note"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination footer */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <div>Total Records: {purchaseTotal}</div>
              <div className="flex items-center gap-2">
                <button
                  disabled={purchasePage <= 1}
                  onClick={() => setPurchasePage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="font-mono font-bold">Page {purchasePage}</span>
                <button
                  disabled={purchaseReturns.length < 25}
                  onClick={() => setPurchasePage((p) => p + 1)}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CENTRALLY MANAGED MODALS (SINGLE ACTIVE MODAL GUARANTEE) */}
      {/* ========================================================================= */}
      {activeModal === 'full_bill_return' && (
        <FullBillReturnModal
          initialInvoiceNumber={prefillInvoice}
          onClose={() => {
            setActiveModal(null);
            setPrefillInvoice('');
          }}
          onSuccess={() => {
            setActiveModal(null);
            setPrefillInvoice('');
            loadSalesData();
          }}
        />
      )}

      {activeModal === 'partial_bill_return' && (
        <PartialBillReturnModal
          initialInvoiceNumber={prefillInvoice}
          onClose={() => {
            setActiveModal(null);
            setPrefillInvoice('');
          }}
          onSuccess={() => {
            setActiveModal(null);
            setPrefillInvoice('');
            loadSalesData();
          }}
        />
      )}

      {activeModal === 'separate_medicine_return' && (
        <SeparateMedicineReturnModal
          onClose={() => setActiveModal(null)}
          onSuccess={() => {
            setActiveModal(null);
            loadSalesData();
          }}
        />
      )}

      {activeModal === 'view_sales' && selectedReturn && (
        <SalesReturnDetailModal
          returnData={selectedReturn}
          onClose={() => {
            setActiveModal(null);
            setSelectedReturn(null);
          }}
          onRefresh={() => {
            loadSalesData();
          }}
        />
      )}

      {/* Supplier Return Modals (Options A, B, C and Detail) */}
      {activeModal === 'full_purchase_return' && (
        <FullPurchaseBillReturnModal
          initialPurchaseNumber={prefillPurchase}
          onClose={() => {
            setActiveModal(null);
            setPrefillPurchase('');
          }}
          onSuccess={() => {
            setActiveModal(null);
            setPrefillPurchase('');
            loadPurchaseData();
          }}
        />
      )}

      {activeModal === 'partial_purchase_return' && (
        <PartialPurchaseBillReturnModal
          initialPurchaseNumber={prefillPurchase}
          onClose={() => {
            setActiveModal(null);
            setPrefillPurchase('');
          }}
          onSuccess={() => {
            setActiveModal(null);
            setPrefillPurchase('');
            loadPurchaseData();
          }}
        />
      )}

      {activeModal === 'separate_supplier_return' && (
        <SeparateSupplierReturnModal
          onClose={() => setActiveModal(null)}
          onSuccess={() => {
            setActiveModal(null);
            loadPurchaseData();
          }}
        />
      )}

      {activeModal === 'view_purchase' && selectedReturn && (
        <PurchaseReturnDetailModal
          returnData={selectedReturn}
          onClose={() => {
            setActiveModal(null);
            setSelectedReturn(null);
          }}
          onRefresh={() => {
            loadPurchaseData();
          }}
        />
      )}
    </div>
  );
}
