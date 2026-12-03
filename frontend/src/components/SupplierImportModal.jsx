import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  FileSpreadsheet,
  FileJson,
  FileText,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  X,
  Download,
  Check,
  RefreshCw,
  ShieldCheck,
  Building2
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function SupplierImportModal({
  isOpen,
  onClose,
  onImportSuccess
}) {
  const [step, setStep] = useState('upload'); // 'upload' | 'preview' | 'result'
  const [file, setFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [rows, setRows] = useState([]);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importSummary, setImportSummary] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef(null);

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

  const handleFilePicked = async (chosenFile) => {
    if (!chosenFile) return;
    const ext = chosenFile.name.split('.').pop()?.toLowerCase();
    if (!['csv', 'xlsx', 'xls', 'json'].includes(ext)) {
      setErrorMsg('Unsupported file type. Please upload a CSV, Excel (.xlsx), or JSON file.');
      posSound.playWarning();
      return;
    }

    setFile(chosenFile);
    setErrorMsg('');
    setLoading(true);
    posSound.playClick();

    try {
      const res = await api.previewSupplierImport(chosenFile);
      if (res.success) {
        setPreviewData(res);
        setRows(res.rows || []);
        setStep('preview');
        posSound.playSuccess();
      } else {
        setErrorMsg(res.message || 'Failed to parse supplier file.');
        posSound.playWarning();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error uploading file for validation.');
      posSound.playWarning();
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRow = (idx) => {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], selected: !next[idx].selected };
      return next;
    });
  };

  const handleSelectAll = (select) => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: select })));
  };

  const handleSelectValidOnly = () => {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        selected: r.status === 'VALID' || (updateExisting && r.status === 'DUPLICATE')
      }))
    );
  };

  const selectedCount = rows.filter((r) => r.selected).length;

  const handleCommit = async () => {
    const selectedRows = rows.filter((r) => r.selected);
    if (selectedRows.length === 0) {
      alert('Please select at least one row to import.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    posSound.playClick();

    try {
      const res = await api.commitSupplierImport({
        rows: selectedRows,
        update_existing: updateExisting
      });

      if (res.success) {
        setImportSummary(res.summary);
        setStep('result');
        posSound.playSuccess();
        if (onImportSuccess) onImportSuccess();
      } else {
        setErrorMsg(res.message || 'Failed to commit import records.');
        posSound.playWarning();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Server error committing import.');
      posSound.playWarning();
    } finally {
      setLoading(false);
    }
  };

  const downloadTemplate = async (format) => {
    posSound.playClick();
    try {
      await api.downloadFile(`/api/suppliers/templates/${format}`, `suppliers_template.${format}`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to download template.');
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
          className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
                <Upload className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-black text-base leading-tight">
                  {getWindowTitle(WINDOW_IDS.IMPORT_SUPPLIERS, 'Import Suppliers')}
                </h3>
                <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                  Batch import distributors from Excel (.xlsx), CSV, or JSON with preview validation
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
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2.5 text-rose-800 text-xs">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-semibold">{errorMsg}</span>
              </div>
            )}

            {step === 'upload' && (
              <div className="space-y-5">
                {/* Drag and Drop Zone */}
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped) handleFilePicked(dropped);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3 ${
                    dragOver
                      ? 'border-blue-500 bg-blue-50/50 scale-[0.99]'
                      : 'border-slate-300 bg-slate-50/50 hover:bg-slate-100/60 hover:border-slate-400'
                  }`}
                >
                  <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center">
                    <Upload className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900">
                      Drag &amp; Drop Supplier Spreadsheet or JSON
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Supports .xlsx (Excel), .csv (Comma-delimited), and .json backup files
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    className="mt-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md transition flex items-center gap-2"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{loading ? 'Validating File...' : 'Browse Computer Files'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFilePicked(f);
                    }}
                  />
                </div>

                {/* Templates Section */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Official Supplier Import Templates
                    </span>
                    <span className="text-[10px] text-slate-400">Download formatted blank files with headers</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => downloadTemplate('csv')}
                      className="p-3 bg-white hover:bg-emerald-50 rounded-xl border border-slate-200 hover:border-emerald-300 text-left transition flex items-center gap-2.5"
                    >
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div>
                        <span className="font-bold text-slate-800 text-xs block">CSV Template</span>
                        <span className="text-[10px] text-slate-400">Excel UTF-8 BOM</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTemplate('xlsx')}
                      className="p-3 bg-white hover:bg-blue-50 rounded-xl border border-slate-200 hover:border-blue-300 text-left transition flex items-center gap-2.5"
                    >
                      <FileSpreadsheet className="w-5 h-5 text-blue-600 shrink-0" />
                      <div>
                        <span className="font-bold text-slate-800 text-xs block">Excel (.xlsx) Template</span>
                        <span className="text-[10px] text-slate-400">Standard Workbook</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTemplate('json')}
                      className="p-3 bg-white hover:bg-amber-50 rounded-xl border border-slate-200 hover:border-amber-300 text-left transition flex items-center gap-2.5"
                    >
                      <FileJson className="w-5 h-5 text-amber-600 shrink-0" />
                      <div>
                        <span className="font-bold text-slate-800 text-xs block">JSON Template</span>
                        <span className="text-[10px] text-slate-400">System Records Array</span>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {step === 'preview' && (
              <div className="space-y-4">
                {/* Stats Summary Bar */}
                <div className="grid grid-cols-4 gap-2.5">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-center">
                    <span className="text-[10px] text-slate-500 font-bold uppercase block">Total Rows</span>
                    <span className="text-xl font-black font-mono text-slate-900">{previewData?.totalRows || 0}</span>
                  </div>
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center">
                    <span className="text-[10px] text-emerald-700 font-bold uppercase block">Valid Records</span>
                    <span className="text-xl font-black font-mono text-emerald-700">{previewData?.validCount || 0}</span>
                  </div>
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-center">
                    <span className="text-[10px] text-amber-700 font-bold uppercase block">Duplicates</span>
                    <span className="text-xl font-black font-mono text-amber-700">{previewData?.duplicateCount || 0}</span>
                  </div>
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-center">
                    <span className="text-[10px] text-rose-700 font-bold uppercase block">Invalid</span>
                    <span className="text-xl font-black font-mono text-rose-700">{previewData?.invalidCount || 0}</span>
                  </div>
                </div>

                {/* Selection and Update Toggle Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectAll(true)}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-bold text-[11px]"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectAll(false)}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-bold text-[11px]"
                    >
                      Deselect All
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectValidOnly}
                      className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-emerald-800 font-bold text-[11px]"
                    >
                      Select Valid Only
                    </button>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-800 font-bold text-xs">
                    <input
                      type="checkbox"
                      checked={updateExisting}
                      onChange={(e) => setUpdateExisting(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>Update existing suppliers if Mobile/GSTIN matches</span>
                  </label>
                </div>

                {/* Preview Table */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-64 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 sticky top-0 text-[10px] font-bold text-slate-600 uppercase">
                      <tr>
                        <th className="py-2.5 px-3 w-10 text-center">#</th>
                        <th className="py-2.5 px-3 w-10 text-center">Sel</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Supplier ID</th>
                        <th className="py-2.5 px-3">Company Name</th>
                        <th className="py-2.5 px-3">Contact Person</th>
                        <th className="py-2.5 px-3">Mobile</th>
                        <th className="py-2.5 px-3">GSTIN</th>
                        <th className="py-2.5 px-3">City</th>
                        <th className="py-2.5 px-3">Validation Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((row, idx) => (
                        <tr
                          key={idx}
                          className={`hover:bg-slate-50 transition ${
                            row.selected ? 'bg-blue-50/20' : ''
                          }`}
                        >
                          <td className="py-2 px-3 text-center text-slate-400 font-mono text-[10px]">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={() => handleToggleRow(idx)}
                              className="w-3.5 h-3.5 rounded text-blue-600"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                row.status === 'VALID'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : row.status === 'DUPLICATE'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-slate-800">
                            {row.supplierId || 'AUTO'}
                          </td>
                          <td className="py-2 px-3 font-bold text-slate-900">
                            {row.companyName || '—'}
                          </td>
                          <td className="py-2 px-3 text-slate-700">
                            {row.contactPerson || '—'}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-600">
                            {row.mobile || '—'}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                            {row.gstin || '—'}
                          </td>
                          <td className="py-2 px-3 text-slate-600">
                            {row.city || '—'}
                          </td>
                          <td className="py-2 px-3 text-[10px]">
                            {row.errors && row.errors.length > 0 ? (
                              <span className="text-rose-600 font-medium">
                                {row.errors.join(', ')}
                              </span>
                            ) : row.status === 'DUPLICATE' ? (
                              <span className="text-amber-700 font-medium">
                                {row.duplicateReason || 'Existing supplier match found'}
                              </span>
                            ) : (
                              <span className="text-emerald-600 font-medium flex items-center gap-1">
                                <Check className="w-3 h-3" /> Ready
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {step === 'result' && importSummary && (
              <div className="space-y-4 py-2">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-3xl flex items-center gap-3 text-emerald-900">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm">Batch Import Completed Successfully</h4>
                    <p className="text-[11px] text-emerald-700 mt-0.5">
                      Selected supplier records have been registered in the database directory.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-center">
                    <span className="text-[10px] text-slate-500 font-bold uppercase block">Selected</span>
                    <span className="text-xl font-black font-mono text-slate-900">{importSummary.totalSelected}</span>
                  </div>
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center">
                    <span className="text-[10px] text-emerald-700 font-bold uppercase block">Imported</span>
                    <span className="text-xl font-black font-mono text-emerald-700">{importSummary.importedCount}</span>
                  </div>
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-center">
                    <span className="text-[10px] text-blue-700 font-bold uppercase block">Updated</span>
                    <span className="text-xl font-black font-mono text-blue-700">{importSummary.updatedCount}</span>
                  </div>
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-center">
                    <span className="text-[10px] text-amber-700 font-bold uppercase block">Skipped</span>
                    <span className="text-xl font-black font-mono text-amber-700">{importSummary.skippedCount}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between gap-3">
            {step === 'upload' && (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition"
                >
                  Cancel (Esc)
                </button>
                <span className="text-[11px] text-slate-400 font-medium">
                  Select a valid supplier file to begin verification
                </span>
              </>
            )}

            {step === 'preview' && (
              <>
                <button
                  type="button"
                  onClick={() => setStep('upload')}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition"
                >
                  Back to File Picker
                </button>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-600">
                    {selectedCount} of {rows.length} rows selected
                  </span>
                  <button
                    type="button"
                    onClick={handleCommit}
                    disabled={loading || selectedCount === 0}
                    className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{loading ? 'Importing...' : `Import ${selectedCount} Suppliers`}</span>
                  </button>
                </div>
              </>
            )}

            {step === 'result' && (
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition shadow-md"
              >
                Done &amp; Return to Supplier Directory
              </button>
            )}
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
