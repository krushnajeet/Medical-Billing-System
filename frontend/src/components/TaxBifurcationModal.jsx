import React, { useEffect } from 'react';
import { Percent, X, Receipt } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function TaxBifurcationModal({
  isOpen,
  onClose,
  cartItems,
  subtotal,
  taxableAmount,
  cgstAmount,
  sgstAmount,
  totalTax,
  grandTotal
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-inner shrink-0">
                <Percent className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="font-extrabold text-base tracking-tight text-white">
                  {getWindowTitle(WINDOW_IDS.TAX_BIFURCATION, 'GST Tax Bifurcation')}
                </h3>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  Itemized statutory CGST & SGST output tax ledger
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

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="p-3">Item Name</th>
                    <th className="p-3 text-center">Tax %</th>
                    <th className="p-3 text-right">Taxable</th>
                    <th className="p-3 text-right">CGST</th>
                    <th className="p-3 text-right">SGST</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {cartItems.map((item, idx) => {
                    const rate = item.gst_rate || item.gst || 0;
                    const itemTaxable = (item.total || (item.selling_price * item.quantity)) / (1 + rate / 100);
                    const itemTax = (item.total || (item.selling_price * item.quantity)) - itemTaxable;
                    const itemCgst = itemTax / 2;
                    const itemSgst = itemTax / 2;

                    return (
                      <tr key={idx} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-sans font-medium text-slate-800">{item.name}</td>
                        <td className="p-3 text-center text-slate-600">{rate}%</td>
                        <td className="p-3 text-right text-slate-600">₹{itemTaxable.toFixed(2)}</td>
                        <td className="p-3 text-right text-emerald-700 font-medium">₹{itemCgst.toFixed(2)}</td>
                        <td className="p-3 text-right text-emerald-700 font-medium">₹{itemSgst.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex justify-between text-slate-600 text-xs">
                <span>Total Taxable Turnover:</span>
                <span className="font-bold font-mono text-slate-900">₹{taxableAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600 text-xs">
                <span>Central GST (CGST Output):</span>
                <span className="font-bold font-mono text-slate-900">₹{cgstAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600 text-xs">
                <span>State GST (SGST Output):</span>
                <span className="font-bold font-mono text-slate-900">₹{sgstAmount.toFixed(2)}</span>
              </div>
              <div className="border-t border-slate-200 pt-3 flex justify-between text-sm font-extrabold text-slate-900">
                <span>Total Statutory GST:</span>
                <span className="font-mono text-emerald-700">₹{totalTax.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>Compliant with Indian CGST / SGST Rules</span>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold font-sans transition btn-tactile"
            >
              Close (Esc)
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
