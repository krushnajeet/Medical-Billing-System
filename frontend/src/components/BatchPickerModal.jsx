import React, { useState, useEffect, useRef } from 'react';
import { Layers, X, Calendar, Check, AlertTriangle, Package } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function BatchPickerModal({ isOpen, onClose, medicine, batches, currentBatchNumber, onSelectBatch }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      // Find current selected batch index
      const idx = batches.findIndex((b) => b.batchNumber === currentBatchNumber);
      setSelectedIndex(idx >= 0 ? idx : 0);
      containerRef.current?.focus();
    }
  }, [isOpen, batches, currentBatchNumber]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKey = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % (batches.length || 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + (batches.length || 1)) % (batches.length || 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (batches[selectedIndex]) {
          posSound.playClick();
          onSelectBatch(batches[selectedIndex]);
          onClose();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, batches, selectedIndex, onSelectBatch, onClose]);

  if (!isOpen || !medicine) return null;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
      <div
        ref={containerRef}
        tabIndex={0}
        className="w-full max-w-xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh] focus:outline-none animate-scale-in"
      >
        {/* Header */}
        <div className="shrink-0 p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-inner">
              <Layers className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white tracking-tight flex items-center gap-2.5">
                <span>{getWindowTitle(WINDOW_IDS.BATCH_PICKER, 'Select Batch / Expiry / MRP')}</span>
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  FEFO Priority
                </span>
              </h3>
              <p className="text-xs text-slate-300 font-medium mt-0.5">
                {medicine.name} • <span className="font-mono text-slate-300">{medicine.genericName || 'Standard Formulation'}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition btn-tactile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Batch List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50">
          {batches.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs font-medium">
              No registered inventory batches found for this product. Default batch will be assigned.
            </div>
          ) : (
            batches.map((b, idx) => {
              const isSelected = idx === selectedIndex;
              const isCurrent = b.batchNumber === currentBatchNumber;

              return (
                <div
                  key={b.id || idx}
                  onClick={() => {
                    setSelectedIndex(idx);
                    posSound.playClick();
                    onSelectBatch(b);
                    onClose();
                  }}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-4 ${
                    isSelected
                      ? 'bg-emerald-50 border-emerald-500 shadow-md ring-2 ring-emerald-500/20 translate-x-1'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center font-mono text-xs font-bold shadow-xs ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-sm text-slate-900">
                          {b.batchNumber}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">
                            Current
                          </span>
                        )}
                        {idx === 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                            Earliest Exp (FEFO)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-slate-500 mt-1 font-mono">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>Exp: {b.expiryDate ? b.expiryDate.slice(0, 10) : '2027-12-31'}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-slate-400" />
                          <span>Stock: <strong>{b.quantity} units</strong></span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right font-mono">
                    <div className="text-sm font-extrabold text-slate-900">
                      ₹{Number(b.sellingPrice || b.mrp || 0).toFixed(2)}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      MRP: ₹{Number(b.mrp || b.sellingPrice || 0).toFixed(2)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 p-3.5 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Click any batch or use arrow keys &amp; Enter</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition active:scale-95"
          >
            Cancel (Esc)
          </button>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
