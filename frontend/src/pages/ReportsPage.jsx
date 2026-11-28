import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  BarChart3,
  FileSpreadsheet,
  Download,
  Calendar,
  DollarSign,
  TrendingUp,
  Percent,
  Printer,
  Search,
  Filter
} from 'lucide-react';
import { posSound } from '../utils/sound';

export default function ReportsPage({ onSelectSaleForPrint }) {
  const [taxReport, setTaxReport] = useState(null);
  const [topSelling, setTopSelling] = useState([]);
  const [recentSales, setRecentSales] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReports = async () => {
    try {
      setLoading(true);
      const [taxRes, topRes, salesRes] = await Promise.all([
        api.getTaxReport(),
        api.getTopSelling(15),
        api.getSales('', 50)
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

  const handleExportCSV = () => {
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
        posSound.playClick();
        window.print();
      },
      'reports.refresh': () => {
        posSound.playClick();
        loadReports();
      }
    },
    [recentSales]
  );

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto select-none animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>GST & Financial Intelligence</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase">
              GSTR-1 Ready
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Output tax analysis, product revenue ranking & Tally/Excel transaction export
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition shadow-md flex items-center gap-2"
        >
          <Download className="w-4 h-4 text-emerald-400" />
          <span>Export Sales CSV</span>
        </button>
      </div>

      {/* GST Slabs Grid */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm">GSTR-1 Tax Collection Breakdown</h3>
            <p className="text-xs text-slate-400">CGST & SGST grouped by statutory tariff slabs</p>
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

      {/* Top Selling Products */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm">Top Velocity Medicines</h3>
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
    </div>
  );
}
