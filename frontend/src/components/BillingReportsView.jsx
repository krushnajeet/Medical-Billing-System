import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  Calendar,
  FileSpreadsheet,
  FileText,
  Download,
  DollarSign,
  PieChart,
  BarChart2,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Printer,
  Eye
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { REPORTS, WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function BillingReportsView() {
  const { canViewReport, hasPermission } = useModules();
  const canExport = hasPermission('billing', 'export') || hasPermission('reports', 'export');

  const categories = REPORTS
    .filter((r) => r.inBillingReports && r.enabled !== false && canViewReport(r))
    .map((r) => ({ id: r.billingCategory, label: r.name, report: r }));

  const [category, setCategory] = useState(() => categories[0]?.id || 'daily');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await api.getBillingReports({
        category,
        from_date: fromDate,
        to_date: toDate
      });
      if (res.success) {
        setReportData(res);
      }
    } catch (err) {
      console.error('Failed to load billing report:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [category]);

  const handleExportCsv = async () => {
    if (!canExport) {
      posSound.playWarning();
      alert('Access denied: Export permission required.');
      return;
    }
    posSound.playClick();
    try {
      await api.downloadFile(
        api.getBillingCsvExportUrl({ category, from_date: fromDate, to_date: toDate }),
        `billing_${category}_report.csv`
      );
    } catch (err) {
      alert('CSV export failed: ' + err.message);
    }
  };

  const handleExportXlsx = async () => {
    if (!canExport) {
      posSound.playWarning();
      alert('Access denied: Export permission required.');
      return;
    }
    posSound.playClick();
    try {
      await api.downloadFile(
        api.getBillingXlsxExportUrl({ category, from_date: fromDate, to_date: toDate }),
        `billing_${category}_report.xlsx`
      );
    } catch (err) {
      alert('Excel export failed: ' + err.message);
    }
  };

  const handleExportPdf = async () => {
    if (!canExport) {
      posSound.playWarning();
      alert('Access denied: Export permission required.');
      return;
    }
    posSound.playClick();
    try {
      await api.downloadFile(
        api.getBillingPdfExportUrl({ category, from_date: fromDate, to_date: toDate, inline: false }),
        `billing_${category}_report.pdf`
      );
    } catch (err) {
      alert('PDF export failed: ' + err.message);
    }
  };

  const summary = reportData?.summary || {};
  const rows = reportData?.rows || [];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 overflow-y-auto p-4 sm:p-6 space-y-4">
      {/* 1. Header Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-teal-700" />
            <span>{getWindowTitle(WINDOW_IDS.BILLING_REPORTS, 'Billing Reports & Invoicing Analytics')}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time audit-verified sales, tax, payment, and inventory dispensing summaries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              posSound.playClick();
              api.openPdfDirect(api.getBillingPdfExportUrl({ category, from_date: fromDate, to_date: toDate }), `billing_${category}_report.pdf`).catch((err) => alert('PDF open failed: ' + err.message));
            }}
            className="px-3.5 py-2 bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Open / Print PDF</span>
          </button>
          {canExport && (
            <>
              <button
                type="button"
                onClick={handleExportPdf}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-2xs"
              >
                <FileText className="w-3.5 h-3.5 text-teal-700" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportXlsx}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-2xs"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Excel</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={fetchReport}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
            title="Refresh Report Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-teal-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. Controls & Categories Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                category === cat.id
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Date Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-500 uppercase text-[10px]">Date Range:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="py-1 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-mono text-xs focus:outline-none"
            />
            <span className="text-slate-400 font-bold">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="py-1 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-mono text-xs focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={fetchReport}
            className="px-3 py-1 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg transition"
          >
            Apply Dates
          </button>
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => { setFromDate(''); setToDate(''); }}
              className="text-slate-400 hover:text-slate-600 text-xs underline"
            >
              Clear Dates
            </button>
          )}
        </div>
      </div>

      {/* 3. Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Billed Volume</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block font-mono">
            {summary.billCount || rows.length || 0} bills
          </span>
          <span className="text-xs text-slate-500 mt-0.5 block">Aggregated records</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Gross Turnover</span>
          <span className="text-2xl font-black text-teal-800 mt-1 block font-mono">
            ₹{Number(summary.totalGross || summary.totalRevenue || 0).toFixed(2)}
          </span>
          <span className="text-xs text-emerald-600 font-bold mt-0.5 block">Total Invoiced</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Collected / Paid</span>
          <span className="text-2xl font-black text-emerald-700 mt-1 block font-mono">
            ₹{Number(summary.totalPaid || 0).toFixed(2)}
          </span>
          <span className="text-xs text-slate-500 mt-0.5 block">Cleared Tender</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Outstanding / Due</span>
          <span className="text-2xl font-black text-rose-600 mt-1 block font-mono">
            ₹{Number(summary.totalOutstanding || 0).toFixed(2)}
          </span>
          <span className="text-xs text-rose-500 font-bold mt-0.5 block">Pending Receivables</span>
        </div>
      </div>

      {/* 4. Detailed Breakdown Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex-1">
        <div className="px-5 py-3.5 bg-slate-100/70 border-b border-slate-200 flex justify-between items-center">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
            {categories.find((c) => c.id === category)?.label || 'Report'} Breakdown
          </h4>
          <span className="text-xs text-slate-500 font-mono">{rows.length} entries</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                <th className="p-3">#</th>
                <th className="p-3">Category / Identifier</th>
                <th className="p-3 text-center">Invoices</th>
                <th className="p-3 text-right">Taxable Turnover</th>
                <th className="p-3 text-right">Total Tax (GST)</th>
                <th className="p-3 text-right">Discounts</th>
                <th className="p-3 text-right">Net Grand Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2 font-sans">
                      <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                      <span>Computing analytical breakdown...</span>
                    </div>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400 font-sans">
                    No records found for the selected reporting parameters.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition">
                    <td className="p-3 text-slate-400 font-sans">{idx + 1}</td>
                    <td className="p-3 font-sans font-bold text-slate-900">
                      {row.label || row.name || row.group || 'General'}
                    </td>
                    <td className="p-3 text-center text-slate-700 font-semibold">{row.count || 1}</td>
                    <td className="p-3 text-right text-slate-600">₹{Number(row.taxable || 0).toFixed(2)}</td>
                    <td className="p-3 text-right text-slate-600">₹{Number(row.tax || 0).toFixed(2)}</td>
                    <td className="p-3 text-right text-emerald-700">-₹{Number(row.discount || 0).toFixed(2)}</td>
                    <td className="p-3 text-right font-black text-slate-900">
                      ₹{Number(row.total || row.amount || 0).toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
