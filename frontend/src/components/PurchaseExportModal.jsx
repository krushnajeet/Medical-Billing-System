import React, { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  FileJson,
  X,
  CheckCircle2,
  Truck,
  ShieldCheck
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function PurchaseExportModal({
  isOpen,
  onClose,
  totalPurchasesCount = 0,
  currentSupplierId = 'ALL',
  currentStatus = 'ALL',
  currentPaymentStatus = 'ALL',
  currentFromDate = '',
  currentToDate = ''
}) {
  const [format, setFormat] = useState('xlsx'); // 'xlsx' | 'csv' | 'pdf' | 'json'
  const [scope, setScope] = useState('all'); // 'all' | 'filtered' | 'overdue'
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    posSound.playClick();
    setDownloading(true);

    const params = new URLSearchParams();
    if (scope === 'filtered') {
      if (currentSupplierId !== 'ALL') params.append('supplier_id', currentSupplierId);
      if (currentStatus !== 'ALL') params.append('status', currentStatus);
      if (currentPaymentStatus !== 'ALL') params.append('payment_status', currentPaymentStatus);
      if (currentFromDate) params.append('from_date', currentFromDate);
      if (currentToDate) params.append('to_date', currentToDate);
    } else if (scope === 'overdue') {
      params.append('payment_status', 'OVERDUE');
    }

    const qs = params.toString() ? `?${params.toString()}` : '';
    const downloadUrl = `/api/purchases/export/${format}${qs}`;
    try {
      await api.downloadFile(downloadUrl, `purchases_export.${format}`);
      onClose();
    } catch (err) {
      alert('Export failed: ' + err.message);
    } finally {
      setDownloading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <GlobalModalPortal isOpen={isOpen}>
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-md overflow-hidden animate-scale-up font-sans">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-blue-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {getWindowTitle(WINDOW_IDS.EXPORT_PURCHASES, 'Export Purchases')}
              </h2>
              <p className="text-xs text-slate-300">
                Total Available Records: <strong>{totalPurchasesCount}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs">
          {/* Format Selection */}
          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              1. Choose Export File Format
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {/* Excel */}
              <button
                type="button"
                onClick={() => setFormat('xlsx')}
                className={`p-3 rounded-2xl border flex items-center gap-2.5 transition text-left ${
                  format === 'xlsx'
                    ? 'border-emerald-600 bg-emerald-50/60 text-emerald-950 font-bold shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <FileSpreadsheet className={`w-5 h-5 ${format === 'xlsx' ? 'text-emerald-600' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs">Excel Sheet</div>
                  <div className="text-[10px] text-slate-400 font-mono">.xlsx workbook</div>
                </div>
              </button>

              {/* CSV */}
              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`p-3 rounded-2xl border flex items-center gap-2.5 transition text-left ${
                  format === 'csv'
                    ? 'border-blue-600 bg-blue-50/60 text-blue-950 font-bold shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <FileText className={`w-5 h-5 ${format === 'csv' ? 'text-blue-600' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs">CSV Text</div>
                  <div className="text-[10px] text-slate-400 font-mono">UTF-8 with BOM</div>
                </div>
              </button>

              {/* PDF */}
              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={`p-3 rounded-2xl border flex items-center gap-2.5 transition text-left ${
                  format === 'pdf'
                    ? 'border-purple-600 bg-purple-50/60 text-purple-950 font-bold shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <Download className={`w-5 h-5 ${format === 'pdf' ? 'text-purple-600' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs">PDF Document</div>
                  <div className="text-[10px] text-slate-400 font-mono">Landscape A4</div>
                </div>
              </button>

              {/* JSON */}
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`p-3 rounded-2xl border flex items-center gap-2.5 transition text-left ${
                  format === 'json'
                    ? 'border-amber-600 bg-amber-50/60 text-amber-950 font-bold shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <FileJson className={`w-5 h-5 ${format === 'json' ? 'text-amber-600' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs">JSON Backup</div>
                  <div className="text-[10px] text-slate-400 font-mono">Structured Data</div>
                </div>
              </button>
            </div>
          </div>

          {/* Scope Selection */}
          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              2. Select Data Scope
            </label>
            <div className="space-y-1.5">
              <label className="flex items-center gap-2.5 p-2.5 bg-slate-50 hover:bg-slate-100 rounded-xl cursor-pointer transition border border-slate-200">
                <input
                  type="radio"
                  name="scope"
                  value="all"
                  checked={scope === 'all'}
                  onChange={() => setScope('all')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="font-bold text-slate-800">All Purchase Records</span>
                  <span className="text-[10px] text-slate-400 block">Export complete purchase register database</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 bg-slate-50 hover:bg-slate-100 rounded-xl cursor-pointer transition border border-slate-200">
                <input
                  type="radio"
                  name="scope"
                  value="filtered"
                  checked={scope === 'filtered'}
                  onChange={() => setScope('filtered')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="font-bold text-slate-800">Currently Filtered View</span>
                  <span className="text-[10px] text-slate-400 block">Applies active date range, supplier and status filters</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 bg-slate-50 hover:bg-slate-100 rounded-xl cursor-pointer transition border border-slate-200">
                <input
                  type="radio"
                  name="scope"
                  value="overdue"
                  checked={scope === 'overdue'}
                  onChange={() => setScope('overdue')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="font-bold text-slate-800">Overdue Payables Only</span>
                  <span className="text-[10px] text-slate-400 block">Bills where due date has passed with pending balance &gt; 0</span>
                </div>
              </label>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-md shadow-blue-600/20"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'Generating...' : `Export ${format.toUpperCase()}`}</span>
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
