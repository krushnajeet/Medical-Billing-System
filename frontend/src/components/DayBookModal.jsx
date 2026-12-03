import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { DollarSign, X, Calendar, CreditCard, QrCode, ArrowDownRight, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function DayBookModal({ isOpen, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    async function load() {
      try {
        setLoading(true);
        const res = await api.getDashboardSummary();
        if (res.success) setData(res);
      } catch (err) {
        console.error('Failed to load day book:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const metrics = data?.metrics || {};
  const recentSales = data?.recentSales || [];
  const todaySales = Number(metrics.todaySalesTotal || 0);
  const todayPurchases = Number(metrics.todayPurchasesTotal || 0);

  // Compute breakdown by payment mode from recentSales for today
  const cashTotal = recentSales
    .filter((s) => (s.paymentMode || 'Cash').toLowerCase() === 'cash')
    .reduce((sum, s) => sum + (Number(s.grandTotal || s.totalAmount) || 0), 0);

  const upiTotal = recentSales
    .filter((s) => (s.paymentMode || '').toLowerCase().includes('upi'))
    .reduce((sum, s) => sum + (Number(s.grandTotal || s.totalAmount) || 0), 0);

  const cardTotal = recentSales
    .filter((s) => (s.paymentMode || '').toLowerCase().includes('card'))
    .reduce((sum, s) => sum + (Number(s.grandTotal || s.totalAmount) || 0), 0);

  const creditTotal = recentSales
    .filter((s) => (s.paymentMode || '').toLowerCase().includes('credit'))
    .reduce((sum, s) => sum + (Number(s.grandTotal || s.totalAmount) || 0), 0);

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
                <DollarSign className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="font-extrabold text-base tracking-tight text-white">
                  {getWindowTitle(WINDOW_IDS.DAY_BOOK, 'Day Book & Cash Drawer Status')}
                </h3>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  Date: {new Date().toLocaleDateString('en-IN')}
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

          {/* Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 text-xs font-mono bg-slate-50">
            {/* Main Highlights */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-xs">
                <span className="text-xs text-emerald-800 font-bold uppercase font-sans tracking-wide">
                  Today's Gross Sales (IN)
                </span>
                <div className="text-2xl font-black text-emerald-950 mt-1.5 font-mono">
                  ₹{todaySales.toFixed(2)}
                </div>
                <div className="text-xs text-emerald-700 font-sans font-medium mt-1">
                  {metrics.todaySalesCount || 0} Bills Cleared
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 shadow-xs">
                <span className="text-xs text-blue-800 font-bold uppercase font-sans tracking-wide">
                  Purchases Inward (OUT)
                </span>
                <div className="text-2xl font-black text-blue-950 mt-1.5 font-mono">
                  ₹{todayPurchases.toFixed(2)}
                </div>
                <div className="text-xs text-blue-700 font-sans font-medium mt-1">
                  GRN Procurement
                </div>
              </div>
            </div>

            {/* Payment Modes Ledger Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 font-sans shadow-xs">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Realized Tender Channels
              </h4>

              <div className="space-y-2.5 font-mono text-xs">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-700 font-sans font-semibold text-sm">💵 Cash in Drawer:</span>
                  <span className="font-extrabold text-slate-900 text-sm">₹{cashTotal.toFixed(2)}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-700 font-sans font-semibold text-sm">📱 UPI / QR Digital:</span>
                  <span className="font-extrabold text-emerald-700 text-sm">₹{upiTotal.toFixed(2)}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-700 font-sans font-semibold text-sm">💳 Card Terminal POS:</span>
                  <span className="font-extrabold text-blue-700 text-sm">₹{cardTotal.toFixed(2)}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-700 font-sans font-semibold text-sm">📋 Patient Udhaar / Credit:</span>
                  <span className="font-extrabold text-amber-700 text-sm">₹{creditTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>Automatic Day Book Aggregation</span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold font-sans transition btn-tactile"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
