import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  Boxes,
  X,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Minus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  RotateCcw
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function StockAdjustModal({
  isOpen,
  onClose,
  medicine,
  onAdjusted
}) {
  if (!isOpen || !medicine) return null;

  const [batches, setBatches] = useState([]);
  const [selectedBatchNumber, setSelectedBatchNumber] = useState('');
  const [adjustmentType, setAdjustmentType] = useState('ADD_STOCK'); // ADD_STOCK, REMOVE_STOCK, RETURN_STOCK, CORRECTION
  const [quantityDelta, setQuantityDelta] = useState(10);
  const [reason, setReason] = useState('Inward stock receipt');
  const [loading, setLoading] = useState(false);
  const [loadingBatches, setLoadingBatches] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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

  // Fetch all batches for this medicine
  useEffect(() => {
    if (!medicine) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoadingBatches(true);

    const medId = medicine.id || medicine.medicineId;
    api.getBatches(medId)
      .then((res) => {
        if (res.success && res.batches) {
          setBatches(res.batches);
          if (res.batches.length > 0) {
            setSelectedBatchNumber(res.batches[0].batchNumber);
          }
        }
      })
      .catch((err) => {
        console.error('Error fetching batches:', err);
      })
      .finally(() => {
        setLoadingBatches(false);
      });
  }, [medicine]);

  const activeBatch = batches.find((b) => b.batchNumber === selectedBatchNumber) || batches[0];
  const currentQty = activeBatch ? Number(activeBatch.quantity) : 0;

  let calculatedNewQty = currentQty;
  if (adjustmentType === 'ADD_STOCK' || adjustmentType === 'RETURN_STOCK') {
    calculatedNewQty = currentQty + Number(quantityDelta || 0);
  } else if (adjustmentType === 'REMOVE_STOCK') {
    calculatedNewQty = Math.max(0, currentQty - Number(quantityDelta || 0));
  } else if (adjustmentType === 'CORRECTION') {
    calculatedNewQty = Number(quantityDelta || 0);
  }

  const handleTypeChange = (type) => {
    setAdjustmentType(type);
    if (type === 'ADD_STOCK') setReason('Inward stock purchase receipt');
    else if (type === 'REMOVE_STOCK') setReason('Damaged / broken / expired packaging disposal');
    else if (type === 'RETURN_STOCK') setReason('Patient / customer prescription return');
    else if (type === 'CORRECTION') setReason('Physical shelf inventory audit reconciliation');
  };

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMsg('');

    if (!selectedBatchNumber) {
      setErrorMsg('Please select a batch to adjust.');
      return;
    }

    if (quantityDelta <= 0 && adjustmentType !== 'CORRECTION') {
      setErrorMsg('Adjustment quantity must be greater than zero.');
      return;
    }

    if (adjustmentType === 'REMOVE_STOCK' && quantityDelta > currentQty) {
      setErrorMsg(`Cannot remove ${quantityDelta} units. Maximum available stock is ${currentQty} units.`);
      return;
    }

    if (!reason.trim()) {
      setErrorMsg('A mandatory audit reason is required.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        medicineId: medicine.id || medicine.medicineId,
        batchNumber: selectedBatchNumber,
        adjustmentType: adjustmentType,
        quantityDelta: Number(quantityDelta),
        reason: reason.trim()
      };

      const res = await api.adjustStock(payload);
      if (res.success) {
        posSound.playSuccess();
        setSuccessMsg(res.message || 'Stock successfully adjusted!');
        setTimeout(() => {
          onAdjusted?.();
          onClose?.();
        }, 600);
      } else {
        throw new Error(res.detail || res.message || 'Stock adjustment failed');
      }
    } catch (err) {
      posSound.playWarning();
      setErrorMsg(err.message || 'Failed to adjust stock. Please check inputs.');
    } finally {
      setLoading(false);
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
        className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. FIXED HEADER (shrink-0) */}
        <div className="shrink-0 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-5 sm:px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
              <Boxes className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-base leading-tight">
                {getWindowTitle(WINDOW_IDS.STOCK_ADJUSTMENT, 'Stock Adjustment')}
              </h3>
              <p className="text-[11px] text-emerald-100 font-medium">
                {medicine.name} • [{medicine.medicineId || medicine.id}]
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
        {successMsg && (
          <div className="shrink-0 mx-5 mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* 2. FORM WRAPPER (flex-1 min-h-0 flex flex-col) */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* SCROLLABLE BODY */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs text-slate-700">
            {/* Action Type Selector */}
            <div>
              <label className="font-bold text-slate-700 block mb-1.5">Adjustment Action Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleTypeChange('ADD_STOCK')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    adjustmentType === 'ADD_STOCK'
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Inward Stock</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('REMOVE_STOCK')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    adjustmentType === 'REMOVE_STOCK'
                      ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Minus className="w-3.5 h-3.5" />
                  <span>- Damage / Disposal</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('RETURN_STOCK')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    adjustmentType === 'RETURN_STOCK'
                      ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Patient Return</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('CORRECTION')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    adjustmentType === 'CORRECTION'
                      ? 'bg-purple-600 border-purple-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Audit Correction</span>
                </button>
              </div>
            </div>

            {/* Target Batch Selection */}
            <div>
              <label className="font-bold text-slate-700 block mb-1">Target Batch for Adjustment</label>
              {loadingBatches ? (
                <div className="py-2 text-slate-400">Loading batches...</div>
              ) : batches.length === 0 ? (
                <div className="p-3 bg-amber-50 rounded-xl text-amber-800 font-medium">
                  No existing batches found. Please add a batch in the Edit form first.
                </div>
              ) : (
                <select
                  value={selectedBatchNumber}
                  onChange={(e) => setSelectedBatchNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-slate-900 outline-none focus:bg-white focus:border-emerald-500"
                >
                  {batches.map((b) => (
                    <option key={b.batchNumber} value={b.batchNumber}>
                      {b.batchNumber} (Current Stock: {b.quantity} | Exp: {b.expiryDate})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Quantity Input & Real-time Calculation */}
            <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {adjustmentType === 'CORRECTION' ? 'Exact Audited Stock' : 'Quantity Units'}
                </label>
                <input
                  type="number"
                  min={adjustmentType === 'CORRECTION' ? 0 : 1}
                  value={quantityDelta}
                  onChange={(e) => setQuantityDelta(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl font-mono font-bold text-base text-slate-900 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex flex-col justify-center">
                <span className="text-[10px] text-slate-500 font-bold uppercase">New Resulting Stock</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-xl font-black font-mono text-emerald-700">
                    {calculatedNewQty}
                  </span>
                  <span className="text-[11px] text-slate-400">units</span>
                  <span className="text-[10px] text-slate-400 ml-1">
                    (was {currentQty})
                  </span>
                </div>
              </div>
            </div>

            {/* Mandatory Audit Reason */}
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Mandatory Reason / Audit Note <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Inward consignment from vendor, broken bottle during shelf restocking"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>
          </div>

          {/* 3. FIXED STICKY ACTION BAR (shrink-0) */}
          <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition active:scale-95 shadow-2xs"
            >
              Cancel (Esc)
            </button>
            <button
              type="submit"
              disabled={loading || batches.length === 0}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition flex items-center gap-1.5 shadow-md shadow-emerald-600/25 active:scale-95 disabled:opacity-60"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Commit Stock Change</span>
            </button>
          </div>
        </form>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
