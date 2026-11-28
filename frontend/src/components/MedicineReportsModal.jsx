import React, { useEffect } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Download,
  X,
  Boxes,
  TrendingDown,
  Calendar,
  DollarSign,
  History
} from 'lucide-react';
import { posSound } from '../utils/sound';
import GlobalModalPortal from './GlobalModalPortal';

export default function MedicineReportsModal({
  isOpen,
  onClose
}) {
  if (!isOpen) return null;

  // Keyboard navigation: Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const downloadReport = (reportType, format) => {
    posSound.playClick();
    window.location.href = `/api/medicines/reports/${reportType}?format=${format}`;
  };

  const REPORTS = [
    {
      id: 'inventory',
      title: 'Complete Inventory & Stock Valuation Report',
      desc: 'All catalogued medicines, stock on hand, purchase value, and retail MRP valuation',
      icon: Boxes,
      color: 'blue'
    },
    {
      id: 'low-stock',
      title: 'Low Stock & Critical Reorder Report',
      desc: 'Medicines below minimum threshold requiring immediate purchase orders',
      icon: TrendingDown,
      color: 'amber'
    },
    {
      id: 'expiry',
      title: 'Expiry & Aging Surveillance Report',
      desc: 'Batch-wise expiry tracking across 30, 60, and 90-day warning horizons',
      icon: Calendar,
      color: 'rose'
    },
    {
      id: 'valuation',
      title: 'Financial Stock Valuation Report',
      desc: 'Detailed cost price vs. retail realization and projected gross pharmacy profit',
      icon: DollarSign,
      color: 'emerald'
    },
    {
      id: 'movement',
      title: 'Stock Movement & Transaction Audit Trail',
      desc: 'Complete log of sales deductions, purchase additions, and inventory corrections',
      icon: History,
      color: 'indigo'
    }
  ];

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
      <div
        className="relative w-full max-w-2xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. FIXED HEADER (shrink-0) */}
        <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-5 sm:px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-base leading-tight">
                Pharmacy Inventory &amp; Stock Reports
              </h3>
              <p className="text-[11px] text-blue-100 font-medium">
                Official clinical and financial reports ready for PDF, Excel, and CSV download
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition active:scale-95"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2. SCROLLABLE BODY (flex-1 min-h-0 overflow-y-auto) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-3 text-xs text-slate-700">
          {REPORTS.map((r) => {
            const Icon = r.icon;
            return (
              <div
                key={r.id}
                className="p-3.5 bg-slate-50/70 hover:bg-slate-50 rounded-2xl border border-slate-200/80 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
              >
                <div className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    r.color === 'blue' ? 'bg-blue-100 text-blue-700' :
                    r.color === 'amber' ? 'bg-amber-100 text-amber-700' :
                    r.color === 'rose' ? 'bg-rose-100 text-rose-700' :
                    r.color === 'emerald' ? 'bg-emerald-100 text-emerald-700' :
                    'bg-indigo-100 text-indigo-700'
                  }`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-xs">{r.title}</h4>
                    <p className="text-slate-500 text-[11px] mt-0.5">{r.desc}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadReport(r.id, 'pdf')}
                    className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg border border-rose-200 transition text-[11px] flex items-center gap-1 active:scale-95"
                    title="Download PDF Document"
                  >
                    <FileText className="w-3 h-3 text-rose-600" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadReport(r.id, 'xlsx')}
                    className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-lg border border-emerald-200 transition text-[11px] flex items-center gap-1 active:scale-95"
                    title="Download Excel Workbook"
                  >
                    <FileSpreadsheet className="w-3 h-3 text-emerald-600" />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadReport(r.id, 'csv')}
                    className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg border border-blue-200 transition text-[11px] flex items-center gap-1 active:scale-95"
                    title="Download CSV Spreadsheet"
                  >
                    <Download className="w-3 h-3 text-blue-600" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* 3. FIXED STICKY ACTION BAR (shrink-0) */}
        <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition text-xs active:scale-95 shadow-2xs"
          >
            Close (Esc)
          </button>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
