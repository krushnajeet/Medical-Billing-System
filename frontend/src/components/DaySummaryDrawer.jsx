import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { X, DollarSign, CreditCard, QrCode, FileText, CheckCircle2, TrendingUp, RefreshCw } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function DaySummaryDrawer({ isOpen, onClose }) {
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState([]);
  const [stats, setStats] = useState({
    totalTurnover: 0,
    totalBills: 0,
    cashTotal: 0,
    upiTotal: 0,
    cardTotal: 0,
    creditTotal: 0
  });

  const loadSummary = async () => {
    setLoading(true);
    try {
      const res = await api.getSales();
      if (res.success && res.sales) {
        const todayStr = new Date().toISOString().slice(0, 10);
        const todaySales = res.sales.filter((s) => s.saleDate && s.saleDate.startsWith(todayStr));
        const target = todaySales.length > 0 ? todaySales : res.sales.slice(0, 15);

        let tot = 0, cash = 0, upi = 0, card = 0, credit = 0;
        target.forEach((s) => {
          const amt = Number(s.grandTotal || 0);
          tot += amt;
          const mode = (s.paymentMode || 'CASH').toUpperCase();
          if (mode === 'CASH') cash += amt;
          else if (mode === 'UPI') upi += amt;
          else if (mode === 'CARD') card += amt;
          else if (mode === 'CREDIT') credit += amt;
        });

        setSales(target);
        setStats({
          totalTurnover: tot,
          totalBills: target.length,
          cashTotal: cash,
          upiTotal: upi,
          cardTotal: card,
          creditTotal: credit
        });
      }
    } catch (err) {
      console.error('Failed to load day summary:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadSummary();
    }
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

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-2xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-mono font-bold text-xs shadow-inner">
              Ctrl+T
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-extrabold text-base text-white tracking-tight">
                  {getWindowTitle(WINDOW_IDS.DAY_SUMMARY, 'Day-End Cash Summary')}
                </h3>
                <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold uppercase tracking-wider">
                  Live Register
                </span>
              </div>
              <p className="text-xs text-slate-300 font-medium mt-0.5">
                Today's counter collections & tender bifurcation
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadSummary}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition btn-tactile"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition btn-tactile"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 bg-slate-50 flex-1">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 font-mono">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block font-sans">Total Revenue</span>
              <span className="text-2xl font-black text-emerald-700 block mt-1">₹{stats.totalTurnover.toFixed(2)}</span>
              <span className="text-xs text-slate-400 mt-1 block font-sans">{stats.totalBills} bill(s) issued</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block font-sans">Cash In Hand</span>
              <span className="text-xl font-black text-slate-900 block mt-1">₹{stats.cashTotal.toFixed(2)}</span>
              <span className="text-xs text-emerald-600 font-bold mt-1 block font-sans">Drawer Cash</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block font-sans">Digital (UPI/QR)</span>
              <span className="text-xl font-black text-indigo-700 block mt-1">₹{stats.upiTotal.toFixed(2)}</span>
              <span className="text-xs text-slate-400 mt-1 block font-sans">Bank settlement</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block font-sans">Card / POS</span>
              <span className="text-lg font-black text-slate-800 block mt-1">₹{stats.cardTotal.toFixed(2)}</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block font-sans">Market Credit (Khata)</span>
              <span className="text-lg font-black text-amber-700 block mt-1">₹{stats.creditTotal.toFixed(2)}</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block font-sans">Avg Ticket Size</span>
              <span className="text-lg font-black text-slate-800 block mt-1">
                ₹{stats.totalBills > 0 ? (stats.totalTurnover / stats.totalBills).toFixed(2) : '0.00'}
              </span>
            </div>
          </div>

          {/* Recent Invoices Table */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-100/80 border-b border-slate-200 font-bold text-xs text-slate-800 flex items-center justify-between">
              <span>Today's Counter Invoices</span>
              <span className="text-xs font-mono font-normal text-slate-500">{sales.length} transactions</span>
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-xs uppercase font-mono font-bold text-slate-500 border-b border-slate-200">
                    <th className="px-4 py-3">Bill #</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-xs">
                  {sales.map((s, idx) => (
                    <tr key={s.id || idx} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-2.5 font-bold text-emerald-800">#{s.invoiceNumber}</td>
                      <td className="px-4 py-2.5 text-slate-500">{s.saleDate ? s.saleDate.slice(11, 16) : '--:--'}</td>
                      <td className="px-4 py-2.5 text-slate-800 truncate max-w-[160px] font-sans font-semibold">{s.customerName || 'Walk-in'}</td>
                      <td className="px-4 py-2.5 font-bold text-slate-700">{s.paymentMode}</td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-slate-900 text-sm">₹{Number(s.grandTotal || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-mono">
          <span>Daily Cash Summary Ledger</span>
          <button
            type="button"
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
