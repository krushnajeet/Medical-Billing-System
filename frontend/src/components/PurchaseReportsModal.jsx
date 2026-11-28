import React, { useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Download,
  X,
  Truck,
  IndianRupee,
  Calendar,
  Clock,
  ShieldCheck,
  CreditCard,
  RotateCcw
} from 'lucide-react';
import { posSound } from '../utils/sound';
import GlobalModalPortal from './GlobalModalPortal';

export default function PurchaseReportsModal({
  isOpen,
  onClose
}) {
  const [fromDate, setFromDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  );
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));

  const downloadReport = (format, reportType) => {
    posSound.playClick();
    const params = new URLSearchParams();
    if (fromDate) params.append('from_date', fromDate);
    if (toDate) params.append('to_date', toDate);

    if (reportType === 'overdue') {
      params.append('payment_status', 'OVERDUE');
    }

    const url = `/api/purchases/export/${format}?${params.toString()}`;
    window.open(url, '_blank');
  };

  if (!isOpen) return null;

  return (
    <GlobalModalPortal isOpen={isOpen}>
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-2xl overflow-hidden animate-scale-up font-sans">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-purple-900 to-indigo-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/30 border border-purple-400/40 flex items-center justify-center text-purple-300">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Purchase & Procurement Audit Reports</h2>
              <p className="text-xs text-purple-200">
                Official GST purchase registers, vendor payable schedules, and input tax credits
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-purple-300 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs">
          {/* Date Filter Bar */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-purple-600" />
              <span className="font-bold text-slate-700">Audit Period:</span>
            </div>
            <div className="flex items-center gap-2 font-mono">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
              />
            </div>
          </div>

          {/* Pre-packaged Reports Cards */}
          <div className="space-y-3">
            {/* 1. Master Inward Purchase Register */}
            <div className="p-4 bg-white border border-slate-200 hover:border-purple-300 rounded-2xl flex items-center justify-between shadow-xs transition">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Master Inward Purchase Register</h4>
                  <p className="text-[11px] text-slate-500">
                    Comprehensive chronological listing of all purchase bills with taxable values and GST totals
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => downloadReport('xlsx', 'all')}
                  className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-lg font-bold text-[11px] transition"
                >
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => downloadReport('pdf', 'all')}
                  className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-600 text-purple-700 hover:text-white rounded-lg font-bold text-[11px] transition"
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadReport('csv', 'all')}
                  className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-lg font-bold text-[11px] transition"
                >
                  CSV
                </button>
              </div>
            </div>

            {/* 2. Outstanding Accounts Payable Schedule */}
            <div className="p-4 bg-white border border-slate-200 hover:border-rose-300 rounded-2xl flex items-center justify-between shadow-xs transition">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                  <IndianRupee className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Overdue Accounts Payable Schedule</h4>
                  <p className="text-[11px] text-slate-500">
                    Vendor balances that have exceeded the credit period, with aging and pending dues
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => downloadReport('xlsx', 'overdue')}
                  className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-lg font-bold text-[11px] transition"
                >
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => downloadReport('pdf', 'overdue')}
                  className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded-lg font-bold text-[11px] transition"
                >
                  PDF
                </button>
              </div>
            </div>

            {/* 3. GST Input Tax Credit (ITC) Purchase Report */}
            <div className="p-4 bg-white border border-slate-200 hover:border-blue-300 rounded-2xl flex items-center justify-between shadow-xs transition">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">GST Input Tax Credit (ITC) Purchase Report</h4>
                  <p className="text-[11px] text-slate-500">
                    B2B purchase register formatted for GSTR-2B reconciliation with CGST, SGST & IGST breakdown
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => downloadReport('xlsx', 'all')}
                  className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-lg font-bold text-[11px] transition"
                >
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => downloadReport('pdf', 'all')}
                  className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-lg font-bold text-[11px] transition"
                >
                  PDF
                </button>
              </div>
            </div>
          </div>

          {/* Close */}
          <div className="flex items-center justify-end pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
