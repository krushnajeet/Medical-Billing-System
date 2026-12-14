import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { useContextShortcuts } from '../context/ShortcutContext';
import { useModules } from '../context/ModuleContext';
import {
  BarChart3,
  FileSpreadsheet,
  FileText,
  Download,
  Printer,
  Search,
  Eye,
  X,
  RefreshCw
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { MENU_IDS, getMenuName } from '../config/kmenu';
import {
  REPORTS,
  REPORT_IDS,
  getEnabledReports,
  getReportTitle
} from '../config/mmenu';

export default function ReportsPage({ onSelectSaleForPrint, initialReportSubTab = null, navTs = 0 }) {
  const { canViewReport, hasPermission } = useModules();

  const [taxReport, setTaxReport] = useState(null);
  const [topSelling, setTopSelling] = useState([]);
  const [recentSales, setRecentSales] = useState([]);
  const [loading, setLoading] = useState(true);

  const [reportSearch, setReportSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [activeReportPreview, setActiveReportPreview] = useState(null);
  const [previewRows, setPreviewRows] = useState([]);
  const [previewSummary, setPreviewSummary] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const canExport = hasPermission('reports', 'export');
  const canPrint = hasPermission('reports', 'print');

  const loadReports = async () => {
    try {
      setLoading(true);
      const [taxRes, topRes, salesRes] = await Promise.all([
        api.getTaxReport().catch(() => ({})),
        api.getTopSelling(15).catch(() => ({})),
        api.getSales('', 50).catch(() => ({}))
      ]);
      if (taxRes.success) setTaxReport(taxRes);
      if (topRes.success) setTopSelling(topRes.topSelling || []);
      if (salesRes.success) setRecentSales(salesRes.sales || []);
    } catch (err) {
      console.error('Error fetching report data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  // Auto-select category or open report when navigated from sidebar submenu
  useEffect(() => {
    if (!initialReportSubTab) return;
    const subMap = {
      sales: REPORT_IDS.SALES_REPORT,
      stock: REPORT_IDS.STOCK_REPORT,
      expiry: REPORT_IDS.EXPIRY_REPORT,
      pnl: REPORT_IDS.PROFIT_AND_LOSS_REPORT
    };
    const repId = subMap[initialReportSubTab];
    if (repId) {
      const rep = REPORTS.find((r) => r.id === repId);
      if (rep && canViewReport(rep)) {
        handleOpenReport(rep);
      }
    }
  }, [initialReportSubTab, navTs]);

  const handleOpenReport = async (rep) => {
    if (!canViewReport(rep)) {
      posSound.playWarning();
      alert(`Access denied: You do not have permission to view "${rep.name}".`);
      return;
    }

    posSound.playClick();
    setActiveReportPreview(rep);
    setPreviewRows([]);
    setPreviewSummary(null);
    setPreviewLoading(true);

    try {
      if (rep.billingCategory) {
        const res = await api.getBillingReports({ category: rep.billingCategory });
        if (res.success) {
          setPreviewRows(res.rows || []);
          setPreviewSummary(res.summary || null);
        }
      } else if (rep.id === REPORT_IDS.PATIENT_REPORT || rep.id === REPORT_IDS.PATIENT_DUES_REPORT || rep.id === REPORT_IDS.PATIENT_CLINICAL_REPORT || rep.id === REPORT_IDS.PATIENT_INACTIVE_REPORT) {
        const res = await api.getCustomers();
        let list = res.customers || [];
        if (rep.id === REPORT_IDS.PATIENT_DUES_REPORT) list = list.filter((c) => Number(c.currentCredit || 0) > 0);
        if (rep.id === REPORT_IDS.PATIENT_INACTIVE_REPORT) list = list.filter((c) => c.status === 'INACTIVE');
        setPreviewRows(list.map((c) => ({
          ID: c.customerId || c.id,
          Name: c.name,
          Mobile: c.mobile || c.phone || '—',
          Type: c.customerType || 'Regular',
          DueBalance: `₹${Number(c.currentCredit || 0).toFixed(2)}`
        })));
      } else if (rep.id === REPORT_IDS.SUPPLIER_REPORT || rep.id === REPORT_IDS.SUPPLIER_DUES_REPORT || rep.id === REPORT_IDS.SUPPLIER_INACTIVE_REPORT) {
        const res = await api.getSuppliers();
        let list = res.suppliers || [];
        if (rep.id === REPORT_IDS.SUPPLIER_DUES_REPORT) list = list.filter((s) => Number(s.currentBalance || 0) > 0);
        if (rep.id === REPORT_IDS.SUPPLIER_INACTIVE_REPORT) list = list.filter((s) => s.status === 'INACTIVE');
        setPreviewRows(list.map((s) => ({
          Name: s.companyName || s.name,
          Contact: s.contactPerson || '—',
          Phone: s.phone || '—',
          GSTIN: s.gstin || '—',
          Payable: `₹${Number(s.currentBalance || 0).toFixed(2)}`
        })));
      } else if (rep.id === REPORT_IDS.PURCHASE_REPORT || rep.id === REPORT_IDS.PURCHASE_SUMMARY_REPORT || rep.id === REPORT_IDS.PURCHASE_OVERDUE_REPORT || rep.id === REPORT_IDS.PURCHASE_ITC_REPORT) {
        const res = await api.getPurchases();
        let list = res.purchases || [];
        if (rep.id === REPORT_IDS.PURCHASE_OVERDUE_REPORT) list = list.filter((p) => Number(p.balanceDue || 0) > 0);
        setPreviewRows(list.map((p) => ({
          InvoiceNo: p.purchaseInvoiceNumber || p.id,
          Supplier: p.supplierName || '—',
          Date: (p.purchaseDate || p.createdAt || '').slice(0, 10),
          Total: `₹${Number(p.totalAmount || 0).toFixed(2)}`,
          BalanceDue: `₹${Number(p.balanceDue || 0).toFixed(2)}`
        })));
      } else if (rep.id === REPORT_IDS.LOW_STOCK_REPORT) {
        const res = await api.getLowStock();
        setPreviewRows((res.medicines || res.items || []).map((m) => ({
          Medicine: m.name,
          Category: m.category || '—',
          Stock: m.totalStock ?? 0,
          MinReorder: m.minimumStock ?? 0
        })));
      } else if (rep.id === REPORT_IDS.EXPIRY_REPORT) {
        const res = await api.getExpiringStock(90);
        setPreviewRows((res.batches || []).map((b) => ({
          Medicine: b.medicineName || b.name || '—',
          Batch: b.batchNumber,
          Expiry: b.expiryDate,
          Qty: b.quantity,
          MRP: `₹${Number(b.mrp || 0).toFixed(2)}`
        })));
      } else if (rep.id === REPORT_IDS.STOCK_REPORT || rep.id === REPORT_IDS.MEDICINE_REPORT || rep.id === REPORT_IDS.BATCH_WISE_STOCK_REPORT || rep.id === REPORT_IDS.MEDICINE_MOVEMENT_REPORT) {
        if (rep.id === REPORT_IDS.MEDICINE_MOVEMENT_REPORT) {
          const res = await api.getInventoryLedger();
          setPreviewRows((res.ledger || res.entries || []).slice(0, 100).map((e) => ({
            Date: (e.createdAt || e.timestamp || '').slice(0, 10),
            Medicine: e.medicineName || e.medicineId || '—',
            Type: e.transactionType || e.type || '—',
            Change: e.quantityChange ?? e.change ?? 0,
            Balance: e.balanceAfter ?? e.balance ?? '—'
          })));
        } else {
          const res = await api.getAllStock();
          setPreviewRows((res.batches || res.stock || []).slice(0, 100).map((b) => ({
            Medicine: b.medicineName || b.name || '—',
            Batch: b.batchNumber || '—',
            Expiry: b.expiryDate || '—',
            Qty: b.quantity ?? 0,
            CostVal: `₹${(Number(b.quantity || 0) * Number(b.purchasePrice || 0)).toFixed(2)}`,
            RetailVal: `₹${(Number(b.quantity || 0) * Number(b.sellingPrice || b.mrp || 0)).toFixed(2)}`
          })));
        }
      } else if (rep.id === REPORT_IDS.SUPPLIER_RETURN_REPORT) {
        const res = await api.getPurchaseReturns({ limit: 50 });
        setPreviewRows((res.returns || []).map((r) => ({
          ReturnNo: r.returnNumber || r.id,
          Supplier: r.supplierName || '—',
          Date: (r.returnDate || r.createdAt || '').slice(0, 10),
          Amount: `₹${Number(r.totalReturnAmount || 0).toFixed(2)}`,
          Status: r.status || '—'
        })));
      } else if (rep.id === REPORT_IDS.GST_TAX_REPORT) {
        const slabs = taxReport?.taxSlabs || {};
        setPreviewRows(['0', '5', '12', '18'].map((rate) => {
          const d = slabs[rate] || {};
          return {
            GSTSlab: `${rate}%`,
            TaxableSales: `₹${Number(d.taxable || 0).toFixed(2)}`,
            CGST: `₹${Number(d.cgst || 0).toFixed(2)}`,
            SGST: `₹${Number(d.sgst || 0).toFixed(2)}`
          };
        }));
      } else if (rep.id === REPORT_IDS.TOP_VELOCITY_REPORT) {
        setPreviewRows(topSelling.map((it, idx) => ({
          Rank: `#${idx + 1}`,
          Medicine: it.name,
          UnitsSold: it.unitsSold,
          Revenue: `₹${Number(it.revenue || 0).toFixed(2)}`
        })));
      }
    } catch (err) {
      console.error('Failed to preview report:', err);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handlePreviewPdf = (rep) => {
    if (!canViewReport(rep)) {
      posSound.playWarning();
      alert(`Access denied: You do not have permission to view "${rep.name}".`);
      return;
    }
    posSound.playClick();
    api.openPdfDirect(api.getReportPdfUrl(rep.id), `${rep.id}.pdf`).catch((err) => alert('Failed to open PDF: ' + err.message));
  };

  const handleDownloadReport = async (rep, format) => {
    if (!canViewReport(rep) || !canExport) {
      posSound.playWarning();
      alert('Access denied: Export permission is required.');
      return;
    }
    posSound.playClick();
    try {
      let url = '';
      if (format === 'pdf') {
        url = api.getReportPdfUrl(rep.id, { inline: false });
      } else if (rep.medicineReportKey) {
        url = `/api/medicines/reports/${rep.medicineReportKey}?format=${format}`;
      } else if (rep.customerReportKey) {
        const qs = rep.customerReportKey === 'due' ? 'has_due=true' : rep.customerReportKey === 'inactive' ? 'status=INACTIVE' : rep.customerReportKey === 'medical' ? 'include_medical=true' : '';
        url = `/api/customers/export/${format}?${qs}`;
      } else if (rep.supplierReportKey) {
        const qs = rep.supplierReportKey === 'due' ? 'has_due=true' : rep.supplierReportKey === 'inactive' ? 'status=INACTIVE' : '';
        url = `/api/suppliers/export/${format}?${qs}`;
      } else if (rep.purchaseReportKey) {
        const qs = rep.purchaseReportKey === 'overdue' ? 'payment_status=OVERDUE' : '';
        url = `/api/purchases/export/${format}?${qs}`;
      } else if (rep.billingCategory) {
        url = format === 'xlsx'
          ? api.getBillingXlsxExportUrl({ category: rep.billingCategory })
          : api.getBillingCsvExportUrl({ category: rep.billingCategory });
      } else if (rep.exportBaseUrl) {
        url = `${rep.exportBaseUrl}/${format}`;
      }
      if (!url) {
        handleExportCSV();
        return;
      }
      await api.downloadFile(url, `${rep.id}.${format}`);
    } catch (err) {
      alert('Export failed: ' + err.message);
    }
  };

  const handleExportCSV = () => {
    if (!canExport) {
      posSound.playWarning();
      alert('Access denied: Export permission required.');
      return;
    }
    posSound.playClick();
    if (!recentSales.length) return;

    const headers = ['InvoiceNo', 'Date', 'Customer', 'PaymentMode', 'Subtotal', 'Tax', 'GrandTotal'];
    const rows = recentSales.map((s) => [
      s.invoiceNumber || s.id,
      s.createdAt?.slice(0, 10) || '',
      `"${s.customerName || 'Walk-in'}"`,
      s.paymentMode || 'Cash',
      s.subtotal || 0,
      s.taxAmount || 0,
      s.grandTotal || s.totalAmount || 0
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Aarogyam_Sales_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const taxSlabs = taxReport?.taxSlabs || {};

  // Centralized Shortcuts Registration for Reports
  useContextShortcuts(
    'reports',
    {
      'reports.export_csv': handleExportCSV,
      'reports.print': () => {
        if (!canPrint) {
          posSound.playWarning();
          alert('Access denied: Print permission required.');
          return;
        }
        posSound.playClick();
        window.print();
      },
      'reports.refresh': () => {
        posSound.playClick();
        loadReports();
      }
    },
    [recentSales, canExport, canPrint]
  );

  // Permitted & Enabled reports from mmenu.jsx
  const availableReports = getEnabledReports().filter((r) => canViewReport(r));
  const reportCategories = ['ALL', ...Array.from(new Set(availableReports.map((r) => r.category)))];
  const filteredReports = availableReports.filter((r) => {
    if (selectedCategory !== 'ALL' && r.category !== selectedCategory) return false;
    if (!reportSearch.trim()) return true;
    const q = reportSearch.toLowerCase();
    return r.name.toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q);
  });

  const canViewTax = canViewReport(REPORT_IDS.GST_TAX_REPORT);
  const canViewVelocity = canViewReport(REPORT_IDS.TOP_VELOCITY_REPORT);

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto select-none animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>{getMenuName(MENU_IDS.REPORTS, 'Reports')} &amp; Financial Intelligence</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase">
              GSTR-1 Ready
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Centralized statutory reports, stock audits, profit &amp; loss, and Excel/PDF/CSV exports
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canPrint && (
            <button
              onClick={() => {
                posSound.playClick();
                window.print();
              }}
              className="px-3.5 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Print</span>
            </button>
          )}
          {canExport && (
            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition shadow-md flex items-center gap-2"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Export Sales CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Centralized Reports Directory from mmenu.jsx */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600" />
              <span>All Available Reports ({filteredReports.length})</span>
            </h3>
            <p className="text-xs text-slate-400">
              Configured centrally in mmenu.jsx and filtered by your role &amp; report permissions
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
              placeholder="Search reports..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {reportCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => { posSound.playClick(); setSelectedCategory(cat); }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Reports Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredReports.map((rep) => {
            const Icon = rep.icon || FileText;
            const isSelected = activeReportPreview?.id === rep.id;
            return (
              <div
                key={rep.id}
                className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-emerald-50/70 border-emerald-400 shadow-sm'
                    : 'bg-slate-50/80 border-slate-200/80 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-emerald-700 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-slate-900 text-xs">{rep.name}</h4>
                    <span className="inline-block text-[10px] font-semibold text-slate-400 mt-0.5">{rep.category}</span>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{rep.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenReport(rep)}
                      className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Data</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePreviewPdf(rep)}
                      className="px-2.5 py-1.5 bg-teal-700 hover:bg-teal-600 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
                      title="Preview & Print Enterprise PDF"
                    >
                      <Printer className="w-3 h-3" />
                      <span>PDF</span>
                    </button>
                  </div>

                  {canExport && (
                    <div className="flex items-center gap-1">
                      {(rep.formats || []).slice(0, 3).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => handleDownloadReport(rep, fmt)}
                          className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-md text-[10px] font-bold uppercase"
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Report Preview Drawer/Card */}
        {activeReportPreview && (
          <div className="mt-4 bg-white rounded-2xl border-2 border-emerald-300 p-5 space-y-3 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-black text-slate-900 text-sm">{activeReportPreview.name}</h4>
                <p className="text-xs text-slate-500">{activeReportPreview.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePreviewPdf(activeReportPreview)}
                  className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Preview / Print PDF</span>
                </button>
                {canExport && (
                  <button
                    type="button"
                    onClick={() => handleDownloadReport(activeReportPreview, 'pdf')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveReportPreview(null)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {previewLoading ? (
              <div className="py-8 flex items-center justify-center text-xs text-slate-500 gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                <span>Generating report data...</span>
              </div>
            ) : previewRows.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No matching rows found for this report period.
                {previewSummary && (
                  <pre className="mt-2 text-left bg-slate-50 p-3 rounded-xl inline-block font-mono text-[11px] text-slate-700">
                    {JSON.stringify(previewSummary, null, 2)}
                  </pre>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                      {Object.keys(previewRows[0]).map((col) => (
                        <th key={col} className="py-2 px-3">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {previewRows.slice(0, 50).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        {Object.values(row).map((val, cIdx) => (
                          <td key={cIdx} className="py-2 px-3 font-mono text-[11px]">
                            {typeof val === 'object' ? JSON.stringify(val) : String(val ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* GST Slabs Grid */}
      {canViewTax && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">
                {getReportTitle(REPORT_IDS.GST_TAX_REPORT, 'GST & Tax Report (GSTR-1)')}
              </h3>
              <p className="text-xs text-slate-400">CGST &amp; SGST grouped by statutory tariff slabs</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
              <span>Total GST Collected:</span>
              <span>₹{Number(taxReport?.totalTaxCollected || 0).toFixed(2)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: '0% Nil / Exempt', rate: '0' },
              { label: '5% Essential Life-saving', rate: '5' },
              { label: '12% Standard Formulations', rate: '12' },
              { label: '18% Cosmetics / Devices', rate: '18' }
            ].map((slab) => {
              const data = taxSlabs[slab.rate] || {};
              const taxable = Number(data.taxable || 0);
              const cgst = Number(data.cgst || 0);
              const sgst = Number(data.sgst || 0);
              const total = cgst + sgst;

              return (
                <div
                  key={slab.rate}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500 uppercase">
                      {slab.label}
                    </span>
                    <span className="text-xs font-mono font-extrabold text-slate-700">
                      {slab.rate}%
                    </span>
                  </div>

                  <div className="space-y-1 text-xs font-mono">
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>Taxable Sales:</span>
                      <span className="font-semibold text-slate-800">₹{taxable.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>CGST:</span>
                      <span>₹{cgst.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>SGST:</span>
                      <span>₹{sgst.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-emerald-700 pt-1 border-t border-slate-200 text-xs">
                      <span>Total Tax:</span>
                      <span>₹{total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Top Selling Products */}
      {canViewVelocity && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">
                {getReportTitle(REPORT_IDS.TOP_VELOCITY_REPORT, 'Top Velocity Medicines Report')}
              </h3>
              <p className="text-xs text-slate-400">Ranked by prescription volume and revenue generation</p>
            </div>
            <span className="text-xs font-mono text-slate-400">Top 15 Items</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                  <th className="py-2.5 px-3 w-10">Rank</th>
                  <th className="py-2.5 px-3">Medicine Description</th>
                  <th className="py-2.5 px-3 text-center">Units Sold</th>
                  <th className="py-2.5 px-3 text-right">Revenue Generated</th>
                  <th className="py-2.5 px-4">Relative Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {topSelling.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-8 text-center text-slate-400">
                      No sales recorded to compute product rankings.
                    </td>
                  </tr>
                ) : (
                  topSelling.map((it, idx) => {
                    const maxUnits = Math.max(...topSelling.map((x) => x.unitsSold || 1), 1);
                    const barWidth = Math.round(((it.unitsSold || 0) / maxUnits) * 100);

                    return (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-3 px-3 font-mono font-bold text-slate-400">
                          #{idx + 1}
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900">{it.name}</td>
                        <td className="py-3 px-3 text-center font-mono font-extrabold text-slate-800">
                          {it.unitsSold}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                          ₹{Number(it.revenue || 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                            <div
                              style={{ width: `${barWidth}%` }}
                              className="bg-emerald-500 h-full rounded-full"
                            ></div>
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
      )}
    </div>
  );
}
