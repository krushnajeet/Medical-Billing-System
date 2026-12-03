import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FileJson,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  X,
  Upload,
  RefreshCw,
  Info,
  ShieldAlert
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { getToken } from '../api';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function DoctorImportPreviewModal({
  isOpen,
  onClose,
  previewData,
  onCommitSuccess
}) {
  if (!isOpen || !previewData) return null;

  const [rows, setRows] = useState(previewData.rows || []);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedCount = rows.filter((r) => r.selected).length;

  // Keyboard navigation: Escape to close
  React.useEffect(() => {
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
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        selected: r.status === 'VALID' || (updateExisting && r.status === 'DUPLICATE')
      }))
    );
  };

  const handleUpdateToggle = (e) => {
    const checked = e.target.checked;
    if (checked) {
      const confirmed = window.confirm(
        'Warning: Update Mode is enabled.\n\nAny records that match existing Doctor IDs, Registration Numbers, Emails, or Mobile Numbers will OVERWRITE existing doctor profiles.\n\nAre you sure you want to allow updating existing records?'
      );
      if (!confirmed) return;
    }
    setUpdateExisting(checked);
    // If enabling update mode, automatically select duplicate rows as eligible
    if (checked) {
      setRows((prev) =>
        prev.map((r) =>
          r.status === 'DUPLICATE' ? { ...r, selected: true } : r
        )
      );
    }
  };

  const handleCommit = async () => {
    const selectedRows = rows.filter((r) => r.selected);
    if (selectedRows.length === 0) {
      setErrorMsg('Please select at least one doctor record to import.');
      return;
    }

    setCommitting(true);
    setErrorMsg('');
    try {
      const token = getToken();
      const res = await fetch('/api/doctors/import/commit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          rows: selectedRows,
          updateExisting,
          performedBy: 'Administrator',
          sourceFileName: previewData.filename || 'import_file',
          sourceFormat: previewData.format || 'CSV'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        posSound.playSuccess();
        onCommitSuccess?.(data.summary);
        onClose();
      } else {
        throw new Error(data.detail || data.message || 'Import commit failed');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to commit import records.');
      posSound.playWarning();
    } finally {
      setCommitting(false);
    }
  };

  const isCsv = previewData.format === 'CSV';

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
      <div
        className="relative w-full max-w-6xl bg-white rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Top Header ── */}
        <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold">
              {isCsv ? (
                <FileSpreadsheet className="w-5 h-5 text-white" />
              ) : (
                <FileJson className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base leading-tight">
                  {getWindowTitle(WINDOW_IDS.IMPORT_DOCTORS, 'Import Doctors')} ({previewData.format || 'CSV'} Preview)
                </h3>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white/20 font-bold border border-white/30 text-white">
                  {previewData.filename || 'Import File'}
                </span>
              </div>
              <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                Inspect and verify doctor records before writing to database.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Metric Summary Cards ── */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="grid grid-cols-4 gap-2.5 flex-1 min-w-[280px]">
            <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-center">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Total Rows</span>
              <span className="text-base font-black font-mono text-slate-900">{previewData.total_rows}</span>
            </div>
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
              <span className="text-[10px] text-emerald-700 font-bold uppercase block">Valid Records</span>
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

          {/* Selection & Update Mode Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 font-bold text-[11px] text-slate-600">
              <button
                type="button"
                onClick={handleSelectAll}
                className="px-2.5 py-1 hover:bg-slate-100 rounded-lg transition"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={handleSelectValidOnly}
                className="px-2.5 py-1 hover:bg-slate-100 text-emerald-700 rounded-lg transition"
              >
                Select Valid
              </button>
              <button
                type="button"
                onClick={handleDeselectAll}
                className="px-2.5 py-1 hover:bg-slate-100 text-slate-500 rounded-lg transition"
              >
                Deselect All
              </button>
            </div>

            <label className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 font-bold text-xs cursor-pointer hover:bg-amber-100/70 transition">
              <input
                type="checkbox"
                checked={updateExisting}
                onChange={handleUpdateToggle}
                className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 border-amber-300"
              />
              <span>Update Existing Records</span>
            </label>
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="px-6 py-2 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ── Table Content ── */}
        <div className="flex-1 overflow-y-auto p-4">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-100/95 backdrop-blur-sm z-10 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={selectedCount > 0 && selectedCount === rows.length}
                    onChange={(e) => (e.target.checked ? handleSelectAll() : handleDeselectAll())}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                </th>
                <th className="py-2.5 px-2 w-12 text-center">Row</th>
                <th className="py-2.5 px-3">Doctor Name &amp; ID</th>
                <th className="py-2.5 px-3">Specialization &amp; Dept</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3 text-right">Fee (₹)</th>
                <th className="py-2.5 px-3 text-center">Validation Status</th>
                <th className="py-2.5 px-3">Details / Collisions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, idx) => {
                const isDup = r.status === 'DUPLICATE';
                const isInvalid = r.status === 'INVALID';
                const isValid = r.status === 'VALID';

                return (
                  <tr
                    key={idx}
                    className={`hover:bg-slate-50/80 transition ${
                      r.selected ? 'bg-blue-50/30' : ''
                    }`}
                  >
                    <td className="py-3 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={r.selected}
                        onChange={() => handleToggleRow(idx)}
                        disabled={isInvalid}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 disabled:opacity-30 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-2 text-center font-mono font-bold text-slate-500">
                      #{r.row_number}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-extrabold text-slate-900">{r.doctor_name}</div>
                      <div className="text-[10px] font-mono text-slate-400 font-semibold">
                        {r.doctor_id}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-blue-700">{r.specialization || '—'}</div>
                      <div className="text-[10px] text-slate-400">{r.department || '—'}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono text-slate-800">{r.mobile_number || '—'}</div>
                      <div className="text-[10px] text-slate-400">{r.email || '—'}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                      ₹{r.consultation_fee}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {isValid && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Valid
                        </span>
                      )}
                      {isDup && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertTriangle className="w-3 h-3" /> Duplicate
                        </span>
                      )}
                      {isInvalid && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertCircle className="w-3 h-3" /> Invalid
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {isDup && (
                        <div className="text-[11px] text-amber-800 font-medium">
                          {r.duplicate_reason}
                          {updateExisting && (
                            <span className="block text-[10px] font-bold text-amber-600 mt-0.5">
                              (Will be updated upon import)
                            </span>
                          )}
                        </div>
                      )}
                      {isInvalid && (
                        <div className="text-[11px] text-rose-700 font-medium">
                          {r.error_message}
                        </div>
                      )}
                      {isValid && (
                        <span className="text-[11px] text-slate-400 italic">Ready to insert</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* ── Footer ── */}
        <div className="shrink-0 p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-600 font-medium">
            <span className="font-bold text-slate-900">{selectedCount}</span> of{' '}
            <span className="font-bold text-slate-900">{rows.length}</span> records selected
            {updateExisting && (
              <span className="ml-2 px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold text-[10px]">
                Update Mode Active
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={committing}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition"
            >
              Cancel Import
            </button>

            <button
              type="button"
              onClick={handleCommit}
              disabled={committing || selectedCount === 0}
              className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-emerald-600/25 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {committing ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>
                {committing
                  ? 'Writing to Database...'
                  : `Commit Import (${selectedCount} Doctors)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
