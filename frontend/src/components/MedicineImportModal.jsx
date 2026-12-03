import React, { useState, useRef, useEffect } from 'react';
import { api } from '../api';
import {
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  X,
  FileText,
  ShieldCheck,
  CheckSquare,
  Square,
  ArrowLeft
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function MedicineImportModal({
  isOpen,
  onClose,
  onImportSuccess
}) {
  if (!isOpen) return null;

  const fileInputRef = useRef(null);
  const [step, setStep] = useState('upload'); // 'upload', 'preview', 'summary'
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [rows, setRows] = useState([]);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [summaryData, setSummaryData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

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

  const handleFileSelect = async (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setErrorMsg('');
    setFile(selectedFile);
    setUploading(true);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await api.previewMedicineImport(formData);
      if (res.success && res.rows) {
        posSound.playClick();
        setPreviewData(res);
        setRows(res.rows);
        setStep('preview');
      } else {
        throw new Error(res.detail || res.message || 'Failed to validate uploaded file');
      }
    } catch (err) {
      posSound.playWarning();
      setErrorMsg(err.message || 'Error parsing import file.');
    } finally {
      setUploading(false);
    }
  };

  const handleToggleRow = (idx) => {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], selected: !next[idx].selected };
      return next;
    });
  };

  const handleSelectAll = () => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: true })));
  };

  const handleDeselectAll = () => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: false })));
  };

  const handleSelectValidOnly = () => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: r.status === 'VALID' })));
  };

  const selectedCount = rows.filter((r) => r.selected).length;

  const handleCommit = async () => {
    const selectedRows = rows.filter((r) => r.selected);
    if (selectedRows.length === 0) {
      setErrorMsg('Please select at least one record to import.');
      return;
    }

    if (!window.confirm(`Are you sure you want to write ${selectedRows.length} medicine records to the database?`)) {
      return;
    }

    setCommitting(true);
    setErrorMsg('');

    try {
      const res = await api.commitMedicineImport({
        rows: selectedRows.map((r) => r.raw),
        updateExisting: updateExisting,
        performedBy: 'System Administrator'
      });

      if (res.success && res.summary) {
        posSound.playSuccess();
        setSummaryData(res.summary);
        setStep('summary');
        onImportSuccess?.();
      } else {
        throw new Error(res.detail || res.message || 'Import commit failed');
      }
    } catch (err) {
      posSound.playWarning();
      setErrorMsg(err.message || 'Commit execution error');
    } finally {
      setCommitting(false);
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
        className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. FIXED HEADER (shrink-0) */}
        <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-5 sm:px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
              <Upload className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-base leading-tight">
                {step === 'upload' && getWindowTitle(WINDOW_IDS.IMPORT_MEDICINES, 'Import Medicines')}
                {step === 'preview' && `Import Preview: ${file?.name || 'Uploaded File'}`}
                {step === 'summary' && 'Import Execution Summary'}
              </h3>
              <p className="text-[11px] text-blue-100 font-medium">
                {step === 'upload' && 'Supports Excel (.xlsx, .xls) and CSV spreadsheet files'}
                {step === 'preview' && `Found ${rows.length} rows • Review and select records to write`}
                {step === 'summary' && 'Batch catalog update completed'}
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

        {/* NOTIFICATIONS (shrink-0) */}
        {errorMsg && (
          <div className="shrink-0 mx-5 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 1: UPLOAD ZONE */}
        {step === 'upload' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6 text-xs text-slate-700">
              {/* Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-blue-300 hover:border-blue-500 bg-blue-50/40 hover:bg-blue-50/70 rounded-3xl p-8 sm:p-10 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3"
              >
                <div className="w-16 h-16 rounded-3xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25">
                  <FileSpreadsheet className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="font-extrabold text-slate-800 text-base">
                    Click to browse or drag &amp; drop file here
                  </h4>
                  <p className="text-slate-500 text-xs mt-1">
                    Accepts Excel (.xlsx, .xls) and CSV (.csv) spreadsheets
                  </p>
                </div>

                <button
                  type="button"
                  disabled={uploading}
                  className="mt-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition shadow-sm"
                >
                  {uploading ? 'Validating File...' : 'Select File from Computer'}
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </div>

              {/* Template Helpers */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-slate-500 shrink-0" />
                  <div>
                    <span className="font-bold text-slate-800 block text-xs">
                      Need standard sample headers?
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Download our pre-formatted templates with validation rules
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => api.downloadFile('/api/medicines/templates/xlsx', 'medicine_import_template.xlsx').catch((err) => setError(err.message || 'Failed to download template'))}
                    className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-emerald-700 font-bold text-xs rounded-xl border border-emerald-200 transition flex items-center gap-1.5 shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => api.downloadFile('/api/medicines/templates/csv', 'medicine_import_template.csv').catch((err) => setError(err.message || 'Failed to download template'))}
                    className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-blue-700 font-bold text-xs rounded-xl border border-blue-200 transition flex items-center gap-1.5 shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600" />
                    <span>CSV Template</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Sticky Action Footer */}
            <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition active:scale-95 shadow-2xs"
              >
                Cancel (Esc)
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: PREVIEW & SELECTION */}
        {step === 'preview' && previewData && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Top Stats Banner */}
            <div className="shrink-0 bg-slate-50 border-b border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="grid grid-cols-4 gap-2 flex-1 min-w-[280px]">
                <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-center shadow-2xs">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Total Rows</span>
                  <span className="text-base font-black font-mono text-slate-900">{previewData.total_rows}</span>
                </div>
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                  <span className="text-[10px] text-emerald-700 font-bold uppercase block">Valid</span>
                  <span className="text-base font-black font-mono text-emerald-700">{previewData.valid_count}</span>
                </div>
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-center">
                  <span className="text-[10px] text-amber-700 font-bold uppercase block">Duplicates</span>
                  <span className="text-base font-black font-mono text-amber-700">{previewData.duplicate_count}</span>
                </div>
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-center">
                  <span className="text-[10px] text-rose-700 font-bold uppercase block">Invalid</span>
                  <span className="text-base font-black font-mono text-rose-700">{previewData.invalid_count}</span>
                </div>
              </div>

              {/* Selection Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 font-bold text-[11px] text-slate-600 shadow-2xs">
                  <button type="button" onClick={handleSelectAll} className="px-2.5 py-1 hover:bg-slate-100 rounded-lg">Select All</button>
                  <button type="button" onClick={handleSelectValidOnly} className="px-2.5 py-1 hover:bg-slate-100 text-emerald-700 rounded-lg">Select Valid</button>
                  <button type="button" onClick={handleDeselectAll} className="px-2.5 py-1 hover:bg-slate-100 text-slate-500 rounded-lg">Deselect All</button>
                </div>

                <label className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 font-bold text-xs cursor-pointer hover:bg-amber-100/70 transition">
                  <input
                    type="checkbox"
                    checked={updateExisting}
                    onChange={(e) => {
                      setUpdateExisting(e.target.checked);
                      if (e.target.checked) {
                        setRows((prev) => prev.map((r) => (r.status === 'DUPLICATE' ? { ...r, selected: true } : r)));
                      }
                    }}
                    className="w-4 h-4 text-amber-600 rounded"
                  />
                  <span>Update existing records if ID / batch matches</span>
                </label>
              </div>
            </div>

            {/* Scrollable Preview Table */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 text-center">#</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Medicine Name</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Batch Number</th>
                      <th className="py-2.5 px-3">Expiry Date</th>
                      <th className="py-2.5 px-3 text-right">MRP (₹)</th>
                      <th className="py-2.5 px-3 text-center">Stock</th>
                      <th className="py-2.5 px-3">Validation Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {rows.map((r, idx) => (
                      <tr
                        key={idx}
                        className={`hover:bg-slate-50 transition cursor-pointer ${
                          r.selected ? 'bg-blue-50/40' : ''
                        }`}
                        onClick={() => handleToggleRow(idx)}
                      >
                        <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={r.selected}
                            onChange={() => handleToggleRow(idx)}
                            className="w-4 h-4 rounded text-blue-600"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              r.status === 'VALID'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.status === 'DUPLICATE'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">{r.name}</td>
                        <td className="py-2 px-3 text-slate-600">{r.category || 'Antibiotics'}</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-800">{r.batchNumber || '-'}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{r.expiryDate || '-'}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                          ₹{Number(r.mrp || 0).toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-slate-900">
                          {r.quantity}
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-500">{r.reason || 'OK'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sticky Action Footer */}
            <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition active:scale-95 shadow-2xs flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Upload Different File</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition active:scale-95 shadow-2xs"
                >
                  Cancel (Esc)
                </button>
                <button
                  type="button"
                  disabled={committing || selectedCount === 0}
                  onClick={handleCommit}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-emerald-600/25 active:scale-95 disabled:opacity-60 flex items-center gap-1.5"
                >
                  {committing ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Commit {selectedCount} Records</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: FINAL SUMMARY */}
        {step === 'summary' && summaryData && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto p-8 space-y-6 text-xs text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-lg font-black text-slate-900">Medicine Import Completed Successfully!</h4>
                <p className="text-slate-500 mt-1">
                  Database records and inventory batches have been updated permanently.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center">
                  <span className="text-[10px] text-emerald-700 font-bold uppercase block">New Added</span>
                  <span className="text-2xl font-black font-mono text-emerald-700">{summaryData.imported_count}</span>
                </div>
                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 text-center">
                  <span className="text-[10px] text-blue-700 font-bold uppercase block">Updated</span>
                  <span className="text-2xl font-black font-mono text-blue-700">{summaryData.updated_count}</span>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Skipped</span>
                  <span className="text-2xl font-black font-mono text-slate-700">{summaryData.skipped_count}</span>
                </div>
              </div>
            </div>

            {/* Sticky Action Footer */}
            <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl transition shadow-md active:scale-95"
              >
                Close &amp; Return to Inventory
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    </GlobalModalPortal>
  );
}
