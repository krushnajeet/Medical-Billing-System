import React, { useState, useEffect } from 'react';
import {
  History,
  X,
  FileSpreadsheet,
  FileJson,
  FileText,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Clock
} from 'lucide-react';
import { api } from '../api';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function DoctorHistoryModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await api.getDoctorHistory();
      if (res.success) {
        setHistory(res.history || []);
      }
    } catch (err) {
      console.error('Failed to fetch history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [isOpen]);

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

  const getFormatIcon = (format, type) => {
    const isExport = type.includes('EXPORT');
    if (format === 'CSV') {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-600" />;
    }
    if (format === 'PDF') {
      return <FileText className="w-4 h-4 text-rose-600" />;
    }
    return <FileJson className="w-4 h-4 text-blue-600" />;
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
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-5 sm:px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold">
              <History className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-base leading-tight">
                {getWindowTitle(WINDOW_IDS.DOCTOR_HISTORY, 'Doctor Import & Export History')}
              </h3>
              <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                Full chronological history of batch doctor registrations and exports
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchHistory}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
              title="Refresh History"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Table */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2.5 text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
              <span className="text-xs font-semibold">Loading audit records...</span>
            </div>
          ) : history.length === 0 ? (
            <div className="py-20 text-center text-slate-400">
              <Clock className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-bold text-slate-600">No import/export activity recorded yet</p>
              <p className="text-xs text-slate-400">Imports and exports will automatically be logged here.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Operation ID</th>
                  <th className="py-2.5 px-3">Type &amp; File</th>
                  <th className="py-2.5 px-3 text-center">Format</th>
                  <th className="py-2.5 px-3 text-center">Records</th>
                  <th className="py-2.5 px-3">Performed By</th>
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h, idx) => {
                  const isImport = h.operationType.includes('IMPORT');
                  const isSuccess = h.status === 'SUCCESS';
                  const isPartial = h.status === 'PARTIAL';

                  return (
                    <tr key={idx} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-3 font-mono font-bold text-slate-700">
                        {h.id}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                          {isImport ? (
                            <Upload className="w-3.5 h-3.5 text-blue-600" />
                          ) : (
                            <Download className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                          <span>{h.operationType}</span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate max-w-[160px]">
                          {h.fileName}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-slate-100 border border-slate-200">
                          {getFormatIcon(h.fileFormat, h.operationType)}
                          {h.fileFormat}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                        {isImport ? (
                          <span title={`Imported: ${h.importedCount}, Skipped: ${h.skippedCount}, Failed: ${h.failedCount}`}>
                            <span className="text-emerald-700">+{h.importedCount}</span>
                            {h.skippedCount > 0 && <span className="text-amber-600"> / ~{h.skippedCount}</span>}
                            {h.failedCount > 0 && <span className="text-rose-600"> / !{h.failedCount}</span>}
                          </span>
                        ) : (
                          <span>{h.exportedCount || h.totalRecords}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-600">
                        {h.performedBy || 'Admin'}
                      </td>
                      <td className="py-3 px-3 text-slate-500 font-mono text-[11px]">
                        {h.timestamp ? new Date(h.timestamp).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {isSuccess && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            SUCCESS
                          </span>
                        )}
                        {isPartial && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            PARTIAL
                          </span>
                        )}
                        {!isSuccess && !isPartial && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            {h.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-[11px] max-w-[200px] truncate" title={h.details}>
                        {h.details || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 p-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            Total Logged Events: <b>{history.length}</b>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition active:scale-95 shadow-2xs"
          >
            Close (Esc)
          </button>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
