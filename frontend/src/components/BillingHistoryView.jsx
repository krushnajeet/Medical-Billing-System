import React, { useState, useEffect } from 'react';
import {
  Search,
  Calendar,
  Filter,
  Download,
  Printer,
  RotateCcw,
  Ban,
  User,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  FileSpreadsheet,
  FileText,
  DollarSign,
  TrendingUp,
  CreditCard,
  Clock,
  Layers,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye
} from 'lucide-react';
import { api } from '../api';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import { posSound } from '../utils/sound';
import InvoiceDetailModal from './InvoiceDetailModal';
import LinkUnregisteredBillModal from './LinkUnregisteredBillModal';

export default function BillingHistoryView({
  onSelectSaleForPrint,
  onInitiateReturn,
  onOpenPos
}) {
  const { hasPermission, canOpenWindow } = useModules();
  const [sales, setSales] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [patientType, setPatientType] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [billStatus, setBillStatus] = useState('ALL');
  const [paymentMode, setPaymentMode] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Modals
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [linkingBill, setLinkingBill] = useState(null);

  const fetchMetrics = async () => {
    try {
      const res = await api.getBillingStats();
      if (res.success && res.metrics) {
        setMetrics(res.metrics);
      }
    } catch (err) {
      console.error('Failed to load billing metrics:', err);
    }
  };

  const fetchSales = async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: 25,
        search,
        patient_type: patientType,
        payment_status: paymentStatus,
        status: billStatus,
        payment_mode: paymentMode,
        from_date: fromDate,
        to_date: toDate
      };
      const res = await api.searchBills(params);
      if (res.success) {
        setSales(res.sales || []);
        setTotalPages(res.pages || 1);
        setTotalCount(res.total || 0);
      }
    } catch (err) {
      console.error('Failed to search sales:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  useEffect(() => {
    fetchSales();
  }, [page, patientType, paymentStatus, billStatus, paymentMode, fromDate, toDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchSales();
  };

  const handleResetFilters = () => {
    setSearch('');
    setPatientType('ALL');
    setPaymentStatus('ALL');
    setBillStatus('ALL');
    setPaymentMode('ALL');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const handleOpenPdf = async (sale, duplicate = false) => {
    posSound.playClick();
    const id = sale.id || sale._id || sale.invoiceNumber;
    try {
      await api.downloadFile(api.getSalePdfUrl(id, duplicate), `invoice_${id}.pdf`, true);
    } catch (err) {
      alert('PDF open failed: ' + err.message);
    }
  };

  const handleOpenThermalPdf = async (sale) => {
    posSound.playClick();
    const id = sale.id || sale._id || sale.invoiceNumber;
    try {
      await api.downloadFile(api.getSaleThermalPdfUrl(id, false), `thermal_${id}.pdf`, true);
    } catch (err) {
      alert('Thermal PDF open failed: ' + err.message);
    }
  };

  const handleExportCsv = async () => {
    posSound.playClick();
    const params = {
      search,
      patient_type: patientType,
      payment_status: paymentStatus,
      status: billStatus,
      payment_mode: paymentMode,
      from_date: fromDate,
      to_date: toDate
    };
    try {
      await api.downloadFile(api.getBillingCsvExportUrl(params), 'billing_history.csv');
    } catch (err) {
      alert('CSV export failed: ' + err.message);
    }
  };

  const handleExportXlsx = async () => {
    posSound.playClick();
    const params = {
      search,
      patient_type: patientType,
      payment_status: paymentStatus,
      status: billStatus,
      payment_mode: paymentMode,
      from_date: fromDate,
      to_date: toDate
    };
    try {
      await api.downloadFile(api.getBillingXlsxExportUrl(params), 'billing_history.xlsx');
    } catch (err) {
      alert('Excel export failed: ' + err.message);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 overflow-y-auto">
      {/* 1. Dynamic Metric Cards */}
      <div className="p-4 sm:p-6 pb-2">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Invoices</span>
            <span className="text-xl font-black text-slate-900 mt-1 block font-mono">
              {metrics?.totalBills || totalCount || 0}
            </span>
            <span className="text-[10px] text-teal-600 font-bold block mt-0.5">
              Today: {metrics?.todayBills || 0}
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Billed</span>
            <span className="text-xl font-black text-teal-800 mt-1 block font-mono">
              ₹{Number(metrics?.totalRevenue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
            <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
              Net Sales
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Today's Sales</span>
            <span className="text-xl font-black text-emerald-700 mt-1 block font-mono">
              ₹{Number(metrics?.todaySales || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
            <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">
              Active Counter
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Outstanding / Due</span>
            <span className="text-xl font-black text-rose-600 mt-1 block font-mono">
              ₹{Number(metrics?.totalOutstanding || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
            <span className="text-[10px] text-rose-500 font-bold block mt-0.5">
              Credit Bills
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Walk-in Bills</span>
            <span className="text-xl font-black text-amber-700 mt-1 block font-mono">
              {metrics?.walkInBills || 0}
            </span>
            <span className="text-[10px] text-amber-600 font-bold block mt-0.5">
              Unregistered
            </span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Cancelled Bills</span>
            <span className="text-xl font-black text-slate-500 mt-1 block font-mono">
              {metrics?.cancelledBills || 0}
            </span>
            <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
              Stock Restored
            </span>
          </div>
        </div>
      </div>

      {/* 2. Filter & Search Bar */}
      <div className="px-4 sm:px-6 py-3 space-y-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Search Input */}
            <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[280px] relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Bill #, Patient Name, Patient ID, Phone, Medicine..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-none font-medium"
              />
            </form>

            {/* Quick Actions: Export CSV & Excel */}
            <div className="flex items-center gap-2">
              {hasPermission('billing', 'export') && (
                <>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-2xs"
                    title="Export filtered records to sanitized CSV"
                  >
                    <FileText className="w-3.5 h-3.5 text-teal-700" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportXlsx}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-2xs"
                    title="Export styled Excel workbook"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Export Excel</span>
                  </button>
                </>
              )}
              {hasPermission('billing', 'add') && (
                <button
                  type="button"
                  onClick={onOpenPos}
                  className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-xs"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>+ New Bill (F11)</span>
                </button>
              )}
            </div>
          </div>

          {/* Filter Dropdowns */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Patient Type</label>
              <select
                value={patientType}
                onChange={(e) => { setPatientType(e.target.value); setPage(1); }}
                className="w-full py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-bold focus:outline-none"
              >
                <option value="ALL">All Types</option>
                <option value="REGISTERED">Registered Patient</option>
                <option value="WALK_IN">Walk-in Customer</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => { setPaymentStatus(e.target.value); setPage(1); }}
                className="w-full py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-bold focus:outline-none"
              >
                <option value="ALL">All Payment Status</option>
                <option value="PAID">PAID</option>
                <option value="PARTIAL">PARTIAL</option>
                <option value="UNPAID">UNPAID / CREDIT</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Bill Status</label>
              <select
                value={billStatus}
                onChange={(e) => { setBillStatus(e.target.value); setPage(1); }}
                className="w-full py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-bold focus:outline-none"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Payment Mode</label>
              <select
                value={paymentMode}
                onChange={(e) => { setPaymentMode(e.target.value); setPage(1); }}
                className="w-full py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-bold focus:outline-none"
              >
                <option value="ALL">All Modes</option>
                <option value="CASH">CASH</option>
                <option value="UPI">UPI / QR</option>
                <option value="CARD">CARD</option>
                <option value="BANK_TRANSFER">BANK TRANSFER</option>
                <option value="CREDIT">CREDIT</option>
                <option value="SPLIT">SPLIT</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
                className="w-full py-1.5 px-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => { setToDate(e.target.value); setPage(1); }}
                className="w-full py-1.5 px-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none font-mono text-[11px]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Invoices Table */}
      <div className="px-4 sm:px-6 pb-6 flex-1 min-h-0 flex flex-col">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex-1 flex flex-col">
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                  <th className="p-3">Invoice #</th>
                  <th className="p-3">Date & Time</th>
                  <th className="p-3">Patient / Customer</th>
                  <th className="p-3">Doctor</th>
                  <th className="p-3 text-center">Items</th>
                  <th className="p-3 text-right">Bill Total</th>
                  <th className="p-3 text-center">Tender</th>
                  <th className="p-3 text-center">Payment</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-16 text-center text-slate-400">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                        <span className="font-sans text-xs">Loading billing records...</span>
                      </div>
                    </td>
                  </tr>
                ) : sales.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-16 text-center text-slate-400 font-sans">
                      No invoices found matching your filter criteria.
                    </td>
                  </tr>
                ) : (
                  sales.map((sale) => {
                    const isCancelled = sale.isCancelled || sale.status === 'CANCELLED';
                    const isWalkIn = sale.patientType === 'WALK_IN' || (!sale.customerId && !sale.patientId);
                    const totalAmt = parseFloat(sale.grandTotal || sale.totalAmount || 0);
                    const outstanding = parseFloat(sale.outstandingAmount || 0);

                    return (
                      <tr
                        key={sale.id || sale._id || sale.invoiceNumber}
                        className={`hover:bg-slate-50/80 transition ${isCancelled ? 'opacity-60 bg-rose-50/30' : ''}`}
                      >
                        {/* Invoice # */}
                        <td className="p-3 font-bold text-teal-800">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceId(sale.id || sale._id || sale.invoiceNumber)}
                            className="hover:underline text-left font-mono"
                          >
                            {sale.invoiceNumber}
                          </button>
                        </td>

                        {/* Date */}
                        <td className="p-3 text-slate-600 font-sans whitespace-nowrap">
                          {sale.createdAt ? new Date(sale.createdAt).toLocaleDateString('en-IN') : '—'}
                          <span className="block text-[10px] text-slate-400">
                            {sale.createdAt ? new Date(sale.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}
                          </span>
                        </td>

                        {/* Patient */}
                        <td className="p-3 font-sans max-w-xs">
                          <span className="font-bold text-slate-900 block truncate">
                            {sale.customerName || 'Walk-in Customer'}
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {isWalkIn ? (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                Walk-in
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                Registered
                              </span>
                            )}
                            {sale.customerPhone && (
                              <span className="text-[10px] text-slate-500 font-mono">
                                📞 {sale.customerPhone}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Doctor */}
                        <td className="p-3 font-sans text-slate-700 max-w-[140px] truncate">
                          {sale.doctorName || 'Self / Counter'}
                        </td>

                        {/* Items Count */}
                        <td className="p-3 text-center text-slate-700 font-semibold font-mono">
                          {sale.items?.length || 0}
                        </td>

                        {/* Grand Total */}
                        <td className="p-3 text-right font-black text-slate-900 font-mono">
                          ₹{totalAmt.toFixed(2)}
                        </td>

                        {/* Tender */}
                        <td className="p-3 text-center font-sans">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700 text-[11px]">
                            {sale.paymentMode || 'CASH'}
                          </span>
                        </td>

                        {/* Payment Status */}
                        <td className="p-3 text-center font-sans">
                          {sale.paymentStatus === 'PAID' && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                              PAID
                            </span>
                          )}
                          {sale.paymentStatus === 'PARTIAL' && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-bold text-[10px]" title={`Due: ₹${outstanding.toFixed(2)}`}>
                              PARTIAL
                            </span>
                          )}
                          {sale.paymentStatus === 'UNPAID' && (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[10px]">
                              CREDIT
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="p-3 text-center font-sans">
                          {isCancelled ? (
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                              CANCELLED
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                              ACTIVE
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="p-3 text-center font-sans">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedInvoiceId(sale.id || sale._id || sale.invoiceNumber)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-lg transition"
                              title="View Invoice Details"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenPdf(sale, false)}
                              className="p-1 hover:bg-indigo-50 rounded text-indigo-600 transition"
                              title="Open A4 Tax Invoice PDF Directly"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                posSound.playClick();
                                const id = sale.id || sale._id || sale.invoiceNumber;
                                try {
                                  await api.downloadFile(api.getSalePdfUrl(id, false), `Tax_Invoice_${id}.pdf`, false);
                                } catch (err) {
                                  alert('PDF download failed: ' + err.message);
                                }
                              }}
                              className="p-1 hover:bg-slate-100 rounded text-slate-600 transition"
                              title="Download A4 PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenThermalPdf(sale)}
                              className="p-1 hover:bg-slate-100 rounded text-slate-600 transition"
                              title="Print 80mm Thermal Receipt"
                            >
                              <Printer className="w-3.5 h-3.5" />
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

          {/* Pagination */}
          <div className="shrink-0 p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 font-sans">
            <div>
              Showing <span className="font-bold">{sales.length}</span> of{' '}
              <span className="font-bold">{totalCount}</span> invoices
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Detail Modal */}
      {selectedInvoiceId && (
        <InvoiceDetailModal
          isOpen={!!selectedInvoiceId}
          onClose={() => setSelectedInvoiceId(null)}
          saleId={selectedInvoiceId}
          onInitiateReturn={onInitiateReturn}
          onBillUpdated={() => {
            fetchMetrics();
            fetchSales();
          }}
        />
      )}
    </div>
  );
}
