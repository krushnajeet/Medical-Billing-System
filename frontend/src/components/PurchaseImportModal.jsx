import React, { useState, useRef } from 'react';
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
  Truck
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function PurchaseImportModal({
  isOpen,
  onClose,
  onImportSuccess
}) {
  const [step, setStep] = useState('upload'); // 'upload' | 'preview' | 'result'
  const [file, setFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [rows, setRows] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [importResult, setImportResult] = useState(null);
  const fileInputRef = useRef(null);

  const resetState = () => {
    setStep('upload');
    setFile(null);
    setPreviewData(null);
    setRows([]);
    setUploading(false);
    setCommitting(false);
    setErrorMsg('');
    setImportResult(null);
  };

  const handleFileChange = async (selectedFile) => {
    if (!selectedFile) return;
    setFile(selectedFile);
    setErrorMsg('');

    try {
      setUploading(true);
      const res = await api.previewPurchaseImport(selectedFile);
      if (res.success) {
        setPreviewData(res);
        setRows(res.rows || []);
        setStep('preview');
        posSound.playClick();
      } else {
        setErrorMsg(res.message || 'Failed to preview file.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error uploading file for preview.');
    } finally {
      setUploading(false);
    }
  };

  const handleCommitImport = async () => {
    if (!rows || rows.length === 0) return;
    try {
      setCommitting(true);
      setErrorMsg('');
      const res = await api.commitPurchaseImport({ rows });
      if (res.success) {
        posSound.playSuccess();
        setImportResult(res);
        setStep('result');
      } else {
        setErrorMsg(res.detail || 'Import commit failed.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Server error while importing.');
    } finally {
      setCommitting(false);
    }
  };

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  if (!isOpen) return null;

  return (
    <GlobalModalPortal isOpen={isOpen}>
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-up font-sans">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-blue-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {getWindowTitle(WINDOW_IDS.IMPORT_PURCHASES, 'Import Purchases')}
              </h2>
              <p className="text-xs text-slate-300">
                Batch import distributor invoices from Excel (.xlsx), CSV, or JSON
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              resetState();
              onClose();
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: Upload File */}
        {step === 'upload' && (
          <div className="p-8 space-y-6 text-xs flex-1 overflow-y-auto">
            {/* Drag & Drop Zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileChange(e.dataTransfer.files[0]);
                }
              }}
              className="border-2 border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 rounded-3xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.json"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileChange(e.target.files[0]);
                  }
                }}
                className="hidden"
              />
              <div className="w-16 h-16 rounded-2xl bg-blue-100/70 text-blue-600 flex items-center justify-center mb-4 group-hover:scale-110 transition">
                <FileSpreadsheet className="w-8 h-8" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 mb-1">
                {uploading ? 'Analyzing Purchase Data...' : 'Choose or drag & drop purchase import file'}
              </h3>
              <p className="text-slate-400 text-xs max-w-sm mb-4">
                Supports Microsoft Excel (.xlsx), CSV (.csv with UTF-8), and JSON backup files
              </p>
              <span className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-xs shadow-md shadow-blue-600/20 group-hover:bg-blue-700 transition">
                Browse Files
              </span>
            </div>

            {/* Template Download Section */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                <Download className="w-4 h-4 text-blue-600" />
                <span>Download Sample Purchase Templates</span>
              </h4>
              <p className="text-[11px] text-slate-500">
                Pre-formatted columns including Supplier Name, Invoice Number, Batch Number, and GST Rates:
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => api.downloadFile('/api/purchases/templates/xlsx', 'purchase_import_template.xlsx').catch((err) => alert(err.message || 'Failed to download template'))}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl font-bold text-xs text-slate-700 flex items-center gap-1.5 shadow-xs transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Excel Template (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => api.downloadFile('/api/purchases/templates/csv', 'purchase_import_template.csv').catch((err) => alert(err.message || 'Failed to download template'))}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl font-bold text-xs text-slate-700 flex items-center gap-1.5 shadow-xs transition"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>CSV Template (.csv)</span>
                </button>
                <button
                  type="button"
                  onClick={() => api.downloadFile('/api/purchases/templates/json', 'purchase_import_template.json').catch((err) => alert(err.message || 'Failed to download template'))}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl font-bold text-xs text-slate-700 flex items-center gap-1.5 shadow-xs transition"
                >
                  <FileJson className="w-3.5 h-3.5 text-purple-600" />
                  <span>JSON Template (.json)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Preview & Validation Table */}
        {step === 'preview' && previewData && (
          <div className="p-6 space-y-4 text-xs flex-1 overflow-y-auto">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-4 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl font-mono">
                <span className="text-[10px] text-slate-500 block uppercase font-sans font-bold">Total Rows</span>
                <span className="text-base font-black text-slate-900">{previewData.totalRows}</span>
              </div>
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl font-mono">
                <span className="text-[10px] text-emerald-700 block uppercase font-sans font-bold">Valid Items</span>
                <span className="text-base font-black text-emerald-700">{previewData.validCount}</span>
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl font-mono">
                <span className="text-[10px] text-amber-700 block uppercase font-sans font-bold">Duplicate Invoices</span>
                <span className="text-base font-black text-amber-700">{previewData.duplicateCount}</span>
              </div>
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl font-mono">
                <span className="text-[10px] text-rose-700 block uppercase font-sans font-bold">Errors</span>
                <span className="text-base font-black text-rose-700">{previewData.invalidCount}</span>
              </div>
            </div>

            {/* Preview Table */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-soft">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[9px]">
                    <th className="py-2 px-3 w-8">#</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 px-3">Supplier Name</th>
                    <th className="py-2 px-3">Supplier Invoice #</th>
                    <th className="py-2 px-3">Medicine Name</th>
                    <th className="py-2 px-2">Batch #</th>
                    <th className="py-2 px-2">Expiry</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Rate</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {rows.slice(0, 50).map((r, idx) => (
                    <tr key={idx} className={r.status === 'VALID' ? 'hover:bg-slate-50' : 'bg-rose-50/40'}>
                      <td className="py-2 px-3 text-slate-400 font-bold">{r.rowNumber}</td>
                      <td className="py-2 px-2">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          r.status === 'VALID' ? 'bg-emerald-100 text-emerald-800' :
                          r.status === 'DUPLICATE' ? 'bg-amber-100 text-amber-800' :
                          'bg-rose-100 text-rose-800'
                        }`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-semibold">{r.supplierName}</td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-900">{r.supplierInvoiceNumber}</td>
                      <td className="py-2 px-3">{r.medicineName}</td>
                      <td className="py-2 px-2 font-mono font-bold">{r.batchNumber}</td>
                      <td className="py-2 px-2 font-mono">{r.expiryDate}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold">{r.quantity}</td>
                      <td className="py-2 px-2 text-right font-mono">{formatCurrency(r.purchasePrice)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">{formatCurrency(r.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {rows.length > 50 && (
              <p className="text-center text-slate-400 text-[10px] italic">
                Showing first 50 rows of {rows.length} total entries.
              </p>
            )}
          </div>
        )}

        {/* STEP 3: Result Summary */}
        {step === 'result' && importResult && (
          <div className="p-8 text-center space-y-4 flex-1 flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center animate-bounce">
              <Check className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Purchase Import Completed Successfully!
            </h3>
            <p className="text-xs text-slate-600 max-w-sm">
              Created <strong>{importResult.createdCount}</strong> new purchase bills with automatic batch synchronization.
            </p>
            <button
              type="button"
              onClick={() => {
                resetState();
                if (onImportSuccess) onImportSuccess();
                onClose();
              }}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-md shadow-emerald-600/20"
            >
              Done & Refresh Inward Register
            </button>
          </div>
        )}

        {/* Bottom Actions */}
        {step === 'preview' && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setStep('upload')}
              className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs transition"
            >
              Back to Upload
            </button>
            <button
              type="button"
              onClick={handleCommitImport}
              disabled={committing || previewData.validCount <= 0}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-md shadow-blue-600/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{committing ? 'Importing & Updating Stock...' : `Commit Import (${previewData.validCount} valid bills)`}</span>
            </button>
          </div>
        )}
      </div>
    </GlobalModalPortal>
  );
}
