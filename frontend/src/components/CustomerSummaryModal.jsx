import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { X, User, Phone, MapPin, Stethoscope, AlertTriangle, Clock, ShoppingCart, Check } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function CustomerSummaryModal({ isOpen, onClose, customer, onAddPastItem }) {
  const [pastSales, setPastSales] = useState([]);
  const [pastItems, setPastItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCustomerHistory() {
      if (!customer) {
        setPastSales([]);
        setPastItems([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await api.getSales();
        if (res.success && res.sales) {
          const custSales = res.sales.filter(
            (s) =>
              s.customerId === customer.id ||
              s.customerId === customer.customerId ||
              (s.customerName && s.customerName.toLowerCase() === customer.name.toLowerCase())
          );
          setPastSales(custSales);

          // Aggregate past medicines bought
          const itemMap = {};
          custSales.forEach((s) => {
            (s.items || []).forEach((it) => {
              const name = it.medicineName || it.name;
              if (!itemMap[name]) {
                itemMap[name] = {
                  ...it,
                  count: 0,
                  lastDate: s.saleDate
                };
              }
              itemMap[name].count += it.quantity || 1;
            });
          });
          setPastItems(Object.values(itemMap));
        }
      } catch (err) {
        console.error('Failed to load customer history:', err);
      } finally {
        setLoading(false);
      }
    }

    if (isOpen) {
      loadCustomerHistory();
    }
  }, [isOpen, customer]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const bal = Number(customer?.outstandingBalance || 0);
  const limit = Number(customer?.creditLimit || 5000);
  const usagePct = limit > 0 ? (bal / limit) * 100 : 0;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
      <div
        className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col z-10 animate-modal-pop border border-white/80 max-h-[85vh] my-auto"
        style={{ boxShadow: '0 25px 60px -10px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.05)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/25 backdrop-blur-sm flex items-center justify-center shadow-sm">
              <User className="w-5 h-5 text-white" strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="font-extrabold text-base leading-tight">
                {getWindowTitle(WINDOW_IDS.PATIENT_SUMMARY, 'Patient Purchase History & Past Bills')}
              </h3>
              <p className="text-[11px] text-white/85 font-medium mt-0.5">
                {customer ? `${customer.name} • ${customer.mobile || customer.phone || 'No Mobile'}` : 'Walk-in Customer'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition active:scale-95"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 bg-slate-50 flex-1">
          {!customer ? (
            <div className="p-10 text-center text-slate-500 text-xs">
              No registered customer selected. (Select a customer to inspect ledger balance and medication history).
            </div>
          ) : (
            <>
              {/* Profile Card */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <User className="w-5 h-5 text-emerald-600" />
                    <span className="font-extrabold text-base text-slate-900">{customer.name}</span>
                  </div>
                  <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200/60">
                    ID: {customer.customerId || customer.id}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-xs text-slate-400 font-semibold block">Mobile Number</span>
                    <span className="font-mono font-bold text-slate-800 text-sm">{customer.mobile || customer.phone || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-semibold block">Attending Doctor</span>
                    <span className="font-bold text-slate-800 text-sm">{customer.doctorName || 'General / Self'}</span>
                  </div>
                </div>

                {/* Khata Health Meter */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 font-mono text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 font-semibold font-sans">Pending Khata Due:</span>
                    <span className="text-lg font-black text-slate-900">₹{bal.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 font-sans mt-1">
                    <span>Credit Limit: ₹{limit.toFixed(2)}</span>
                    <span className={usagePct >= 80 ? 'text-rose-600 font-bold' : 'text-emerald-700 font-bold'}>
                      {usagePct.toFixed(1)}% Used
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden mt-1.5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        usagePct >= 80 ? 'bg-rose-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, usagePct)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Past Medicines List */}
              <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-5 py-3.5 bg-slate-100/80 border-b border-slate-200 font-bold text-xs text-slate-800 flex items-center justify-between">
                  <span>Frequently Purchased Medicines</span>
                  <span className="text-xs font-mono font-normal text-slate-500">{pastItems.length} items on record</span>
                </div>

                {pastItems.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-xs font-mono">
                    No past purchase items on record for this customer.
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {pastItems.map((item, idx) => (
                      <div key={idx} className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{item.medicineName || item.name}</div>
                          <div className="text-xs text-slate-400 font-mono mt-0.5">
                            Bought {item.count} units • Last: {item.lastDate ? item.lastDate.slice(0, 10) : 'N/A'}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            posSound.playScan();
                            onAddPastItem && onAddPastItem(item);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 flex items-center gap-1.5 transition btn-tactile"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>+ Add</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 p-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-sans">
          <span className="font-medium text-slate-500">Patient Medication &amp; Purchase History</span>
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
