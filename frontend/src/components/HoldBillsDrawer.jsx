import React from 'react';
import { useBilling } from '../context/BillingContext';
import { PauseCircle, Play, Trash2, X, Clock, User, ShoppingBag } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function HoldBillsDrawer({ isOpen, onClose }) {
  const { heldBills, recallBill, removeHeldBill } = useBilling();

  if (!isOpen) return null;

  const handleRecall = (id) => {
    posSound.playClick();
    recallBill(id);
    onClose();
  };

  const handleDelete = (id, e) => {
    e.stopPropagation();
    posSound.playWarning();
    removeHeldBill(id);
  };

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
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                <PauseCircle className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-white tracking-tight">
                  {getWindowTitle(WINDOW_IDS.HELD_BILLS, 'Suspended / Held Bills')}
                </h3>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  {heldBills.length} temporarily parked customer transactions
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition btn-tactile"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* List of Held Bills */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-3.5 bg-slate-50">
            {heldBills.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400 space-y-3">
                <ShoppingBag className="w-12 h-12 text-slate-300 stroke-1" />
                <div>
                  <p className="font-bold text-slate-700 text-sm">No Bills On Hold</p>
                  <p className="text-xs text-slate-400 mt-1">Press F6 at billing station to park an active customer cart.</p>
                </div>
              </div>
            ) : (
              heldBills.map((bill) => {
                const total = bill.items.reduce(
                  (sum, item) => sum + (item.selling_price * item.quantity),
                  0
                );
                const timeStr = new Date(bill.heldAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div
                    key={bill.id}
                    className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:border-amber-300 transition space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-slate-400" />
                        <span className="font-bold text-slate-900 text-sm">
                          {bill.customer ? bill.customer.name : 'Walk-in Customer'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{timeStr}</span>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-slate-600 font-mono">
                      {bill.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span className="truncate max-w-[200px] font-sans font-medium text-slate-800">
                            {item.name}
                          </span>
                          <span>
                            {item.quantity} x ₹{item.selling_price.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <div className="font-mono">
                        <span className="text-xs text-slate-400 block font-sans">Total Amount</span>
                        <span className="text-base font-extrabold text-slate-900">
                          ₹{total.toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleDelete(bill.id, e)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
                          title="Discard Held Bill"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRecall(bill.id)}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Resume Bill</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 text-xs text-slate-400 text-center font-mono">
            Held bills are cached in browser local storage for current cashier session.
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
