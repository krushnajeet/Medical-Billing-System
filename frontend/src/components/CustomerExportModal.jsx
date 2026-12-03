import React, { useState, useEffect } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  FileJson,
  X,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function CustomerExportModal({
  isOpen,
  onClose,
  totalCustomersCount = 0,
  selectedCustomers = [],
  currentCategory = 'ALL',
  currentGender = 'ALL',
  currentStatus = 'ALL',
  currentHasDue = false
}) {
  const [format, setFormat] = useState('xlsx'); // 'xlsx' | 'csv' | 'pdf' | 'json'
  const [scope, setScope] = useState(selectedCustomers.length > 0 ? 'selected' : 'all'); // 'all' | 'selected' | 'filtered' | 'due_only'
  const [includeMedical, setIncludeMedical] = useState(false);
  const [downloading, setDownloading] = useState(false);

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

  if (!isOpen) return null;

  const handleDownload = async () => {
    posSound.playClick();
    setDownloading(true);

    const params = new URLSearchParams();

    if (scope === 'selected' && selectedCustomers.length > 0) {
      params.append('ids', selectedCustomers.join(','));
    } else if (scope === 'filtered') {
      if (currentCategory && currentCategory !== 'ALL') params.append('category', currentCategory);
      if (currentGender && currentGender !== 'ALL') params.append('gender', currentGender);
      if (currentStatus && currentStatus !== 'ALL') params.append('status', currentStatus);
      if (currentHasDue) params.append('has_due', 'true');
    } else if (scope === 'due_only') {
      params.append('has_due', 'true');
    }

    if (includeMedical) {
      params.append('include_medical', 'true');
    }

    const downloadUrl = `/api/customers/export/${format}?${params.toString()}`;
    try {
      await api.downloadFile(downloadUrl, `patients_export.${format}`);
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
          className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
                <Download className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-black text-base leading-tight">
                  {getWindowTitle(WINDOW_IDS.EXPORT_PATIENTS, 'Export Patients')}
                </h3>
                <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                  Generate verified rosters in Excel (.xlsx), CSV, PDF, or JSON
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

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs text-slate-700">
            {/* 1. Format Selection */}
            <div>
              <label className="font-bold text-[11px] text-slate-500 uppercase tracking-wider block mb-2">
                1. Choose Export Format
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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
                  <span className="text-[10px] text-slate-400">Styled Workbook</span>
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
                  <FileSpreadsheet className="w-6 h-6 text-blue-600" />
                  <span className="font-bold text-xs">CSV</span>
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
                  <span className="font-bold text-xs">PDF Report</span>
                  <span className="text-[10px] text-slate-400">Official Roster</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormat('json')}
                  className={`p-3 rounded-2xl border text-center transition flex flex-col items-center gap-1.5 ${
                    format === 'json'
                      ? 'border-amber-600 bg-amber-50/70 text-amber-900 ring-2 ring-amber-600 font-bold'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <FileJson className="w-6 h-6 text-amber-600" />
                  <span className="font-bold text-xs">JSON Backup</span>
                  <span className="text-[10px] text-slate-400">API Object Array</span>
                </button>
              </div>
            </div>

            {/* 2. Scope Selection */}
            <div>
              <label className="font-bold text-[11px] text-slate-500 uppercase tracking-wider block mb-2">
                2. Select Customer Scope
              </label>
              <div className="space-y-2">
                <label className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200 cursor-pointer transition">
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === 'all'}
                    onChange={() => setScope('all')}
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">All Customers in Registry</span>
                    <span className="text-[10px] text-slate-500">
                      Export complete directory ({totalCustomersCount} registered profiles)
                    </span>
                  </div>
                </label>

                {selectedCustomers.length > 0 && (
                  <label className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200 cursor-pointer transition">
                    <input
                      type="radio"
                      name="scope"
                      checked={scope === 'selected'}
                      onChange={() => setScope('selected')}
                      className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <span className="font-bold text-slate-900 block">
                        Selected Customers Only ({selectedCustomers.length})
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Export only rows manually checked in directory table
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
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">Current Filtered View</span>
                    <span className="text-[10px] text-slate-500">
                      Matches active category, gender, and status filters
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200 cursor-pointer transition">
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === 'due_only'}
                    onChange={() => setScope('due_only')}
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">Outstanding Due / Udhaar Accounts Only</span>
                    <span className="text-[10px] text-slate-500">
                      Export only customers with pending payment balances
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* 3. Clinical Privacy Options */}
            <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-2xl space-y-1.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMedical}
                  onChange={(e) => setIncludeMedical(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="font-bold text-amber-950 block">Include Sensitive Clinical &amp; Allergy Data</span>
                  <span className="text-[10px] text-amber-800">
                    Exports chronic conditions, allergies, and attending doctor names. Leave unchecked for financial/accounting exports to maintain patient privacy.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={downloading}
              className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition"
            >
              Cancel (Esc)
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="px-6 py-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'Generating File...' : 'Generate & Download Export'}</span>
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
