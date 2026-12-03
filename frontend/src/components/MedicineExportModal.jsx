import React, { useState, useEffect } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  X,
  CheckCircle2,
  Filter,
  AlertTriangle,
  Boxes,
  ShieldCheck
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function MedicineExportModal({
  isOpen,
  onClose,
  totalMedicinesCount = 0,
  selectedMedicines = [],
  currentCategory = 'All',
  currentStockStatus = 'ALL'
}) {
  if (!isOpen) return null;

  const [format, setFormat] = useState('xlsx'); // 'xlsx', 'csv', 'pdf'
  const [reportType, setReportType] = useState('inventory'); // 'inventory', 'low_stock', 'expiry', 'valuation'
  const [scope, setScope] = useState(selectedMedicines.length > 0 ? 'selected' : 'all'); // 'all', 'selected', 'filtered', 'low_stock'
  const [downloading, setDownloading] = useState(false);

  const selectedCount = selectedMedicines.length;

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

  const handleDownload = async () => {
    posSound.playClick();
    setDownloading(true);

    const params = new URLSearchParams();

    if (scope === 'selected' && selectedCount > 0) {
      params.append('ids', selectedMedicines.join(','));
    } else if (scope === 'filtered') {
      if (currentCategory && currentCategory !== 'All' && currentCategory !== 'ALL') {
        params.append('category', currentCategory);
      }
      if (currentStockStatus && currentStockStatus !== 'ALL') {
        params.append('stockStatus', currentStockStatus);
      }
    } else if (scope === 'low_stock') {
      params.append('stockStatus', 'LOW_STOCK');
    }

    let downloadUrl = '';
    if (format === 'xlsx') {
      downloadUrl = `/api/medicines/export/xlsx?${params.toString()}`;
    } else if (format === 'csv') {
      downloadUrl = `/api/medicines/export/csv?${params.toString()}`;
    } else {
      params.append('reportType', reportType);
      downloadUrl = `/api/medicines/export/pdf?${params.toString()}`;
    }

    try {
      await api.downloadFile(downloadUrl, `medicines_export.${format}`);
      posSound.playSuccess();
      onClose();
    } catch (err) {
      alert('Export failed: ' + err.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
      <div
        className="relative w-full max-w-xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. FIXED HEADER (shrink-0) */}
        <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-5 sm:px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
              <Download className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-base leading-tight">
                {getWindowTitle(WINDOW_IDS.EXPORT_MEDICINES, 'Export Medicines')}
              </h3>
              <p className="text-[11px] text-blue-100 font-medium">
                Generate clinical sheets, Excel workbooks, or PDF directories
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
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs text-slate-700">
          {/* Format Selection */}
          <div>
            <label className="font-bold text-[11px] text-slate-500 uppercase tracking-wider block mb-2">
              1. Choose Export Format
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setFormat('xlsx')}
                className={`p-3 rounded-2xl border text-center transition flex flex-col items-center gap-1.5 ${
                  format === 'xlsx'
                    ? 'border-emerald-600 bg-emerald-50/70 text-emerald-900 ring-2 ring-emerald-600 font-bold'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
                <span className="font-bold text-xs">Excel (.xlsx)</span>
                <span className="text-[10px] text-slate-400">Multi-sheet Workbook</span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`p-3 rounded-2xl border text-center transition flex flex-col items-center gap-1.5 ${
                  format === 'csv'
                    ? 'border-blue-600 bg-blue-50/70 text-blue-900 ring-2 ring-blue-600 font-bold'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Download className="w-6 h-6 text-blue-600" />
                <span className="font-bold text-xs">CSV Table</span>
                <span className="text-[10px] text-slate-400">Excel UTF-8 BOM</span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={`p-3 rounded-2xl border text-center transition flex flex-col items-center gap-1.5 ${
                  format === 'pdf'
                    ? 'border-rose-600 bg-rose-50/70 text-rose-900 ring-2 ring-rose-600 font-bold'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <FileText className="w-6 h-6 text-rose-600" />
                <span className="font-bold text-xs">PDF Document</span>
                <span className="text-[10px] text-slate-400">Official Report</span>
              </button>
            </div>
          </div>

          {/* PDF Report Type (If PDF is selected) */}
          {format === 'pdf' && (
            <div className="p-3.5 bg-rose-50/60 rounded-2xl border border-rose-200 space-y-2">
              <label className="font-bold text-rose-900 block text-xs">Choose PDF Report Style</label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setReportType('inventory')}
                  className={`p-2 rounded-xl border text-left font-semibold ${
                    reportType === 'inventory' ? 'bg-white border-rose-500 text-rose-900 shadow-2xs font-bold' : 'border-rose-200 text-rose-800'
                  }`}
                >
                  Complete Inventory Catalog
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('low_stock')}
                  className={`p-2 rounded-xl border text-left font-semibold ${
                    reportType === 'low_stock' ? 'bg-white border-rose-500 text-rose-900 shadow-2xs font-bold' : 'border-rose-200 text-rose-800'
                  }`}
                >
                  Critical Low Stock Sheet
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('expiry')}
                  className={`p-2 rounded-xl border text-left font-semibold ${
                    reportType === 'expiry' ? 'bg-white border-rose-500 text-rose-900 shadow-2xs font-bold' : 'border-rose-200 text-rose-800'
                  }`}
                >
                  Expiry Surveillance Audit
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('valuation')}
                  className={`p-2 rounded-xl border text-left font-semibold ${
                    reportType === 'valuation' ? 'bg-white border-rose-500 text-rose-900 shadow-2xs font-bold' : 'border-rose-200 text-rose-800'
                  }`}
                >
                  Financial Stock Valuation
                </button>
              </div>
            </div>
          )}

          {/* Scope Selection */}
          <div>
            <label className="font-bold text-[11px] text-slate-500 uppercase tracking-wider block mb-2">
              2. Select Medicines Scope
            </label>
            <div className="space-y-2">
              <label className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200 cursor-pointer transition">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === 'all'}
                  onChange={() => setScope('all')}
                  className="w-4 h-4 text-blue-600"
                />
                <div>
                  <span className="font-bold text-slate-800 block">
                    All Medicines in Pharmacy ({totalMedicinesCount} items)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Exports the entire hospital formulary master database
                  </span>
                </div>
              </label>

              {selectedCount > 0 && (
                <label className="flex items-center gap-3 p-3 bg-blue-50/60 hover:bg-blue-50 rounded-2xl border border-blue-200 cursor-pointer transition">
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === 'selected'}
                    onChange={() => setScope('selected')}
                    className="w-4 h-4 text-blue-600"
                  />
                  <div>
                    <span className="font-bold text-blue-900 block">
                      Selected Medicines Only ({selectedCount} items)
                    </span>
                    <span className="text-[11px] text-blue-700">
                      Exports only the medicines currently ticked in the inventory table
                    </span>
                  </div>
                </label>
              )}

              <label className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200 cursor-pointer transition">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === 'filtered'}
                  onChange={() => setScope('filtered')}
                  className="w-4 h-4 text-blue-600"
                />
                <div>
                  <span className="font-bold text-slate-800 block">Current Filtered View</span>
                  <span className="text-[11px] text-slate-500">
                    Category: {currentCategory} | Stock: {currentStockStatus}
                  </span>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200 cursor-pointer transition">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === 'low_stock'}
                  onChange={() => setScope('low_stock')}
                  className="w-4 h-4 text-blue-600"
                />
                <div>
                  <span className="font-bold text-slate-800 block">Low Stock Medicines Only</span>
                  <span className="text-[11px] text-slate-500">
                    Items requiring immediate vendor purchase order
                  </span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* 3. FIXED STICKY ACTION BAR (shrink-0) */}
        <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Formula injection &amp; Excel safe</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={downloading}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition active:scale-95 shadow-2xs"
            >
              Cancel (Esc)
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-blue-600/25 active:scale-95 disabled:opacity-60 flex items-center gap-1.5"
            >
              {downloading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>Generate &amp; Download File</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
