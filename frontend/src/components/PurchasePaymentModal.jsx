import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  X,
  Truck,
  Building2,
  Calendar,
  FileText
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function PurchasePaymentModal({
  isOpen,
  onClose,
  purchase,
  onPaymentSuccess
}) {
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('BANK_TRANSFER');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const currentDue = Number(purchase?.outstandingAmount || 0);

  useEffect(() => {
    if (!isOpen || !purchase) return;
    setAmount(currentDue > 0 ? String(currentDue) : '');
    setPaymentMode('BANK_TRANSFER');
    setReferenceNumber('');
    setNotes('');
    setErrorMsg('');
  }, [isOpen, purchase, currentDue]);

  const numAmount = Number(amount || 0);
  const remainingDue = Math.max(0, currentDue - numAmount);

  const handleApplyQuickChip = (val) => {
    posSound.playClick();
    setAmount(String(val));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!purchase) return;
    if (numAmount <= 0) {
      setErrorMsg('Payment amount must be greater than zero.');
      return;
    }
    if (numAmount > currentDue + 0.01) {
      setErrorMsg(`Payment cannot exceed outstanding balance of ₹${currentDue.toFixed(2)}.`);
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');
      const pid = purchase.id || purchase.purchaseInvoiceNumber;
      const res = await api.recordPurchasePayment(pid, {
        amount: numAmount,
        paymentMode,
        referenceNumber: referenceNumber.trim(),
        notes: notes.trim()
      });

      if (res.success) {
        posSound.playSuccess();
        alert(res.message || 'Payment successfully logged!');
        if (onPaymentSuccess) onPaymentSuccess();
        onClose();
      } else {
        setErrorMsg(res.detail || 'Payment recording failed.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Server error recording payment.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !purchase) return null;

  return (
    <GlobalModalPortal isOpen={isOpen}>
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-lg overflow-hidden animate-scale-up font-sans">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-blue-900 to-indigo-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {getWindowTitle(WINDOW_IDS.SUPPLIER_PAYMENT_ENTRY, 'Supplier Payment Entry')}
              </h2>
              <p className="text-xs text-blue-200">
                Bill #{purchase.purchaseInvoiceNumber} • {purchase.supplierName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {/* Outstanding Banner */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between font-mono">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-sans block">
                Outstanding Payable
              </span>
              <span className="text-lg font-black text-rose-700">
                ₹{currentDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-sans block">
                Remaining Balance
              </span>
              <span className={`text-base font-bold ${remainingDue <= 0 ? 'text-emerald-700' : 'text-slate-800'}`}>
                ₹{remainingDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Payment Amount Input */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Payment Amount (₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={currentDue}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white transition"
                required
              />
            </div>
          </div>

          {/* Quick Amount Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleApplyQuickChip(currentDue)}
              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-lg font-bold text-[10px] transition border border-blue-200"
            >
              Full Due (100%)
            </button>
            {currentDue > 1000 && (
              <button
                type="button"
                onClick={() => handleApplyQuickChip(Math.round(currentDue / 2))}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[10px] transition"
              >
                50% (₹{Math.round(currentDue / 2)})
              </button>
            )}
            {[5000, 10000, 25000].filter(v => v < currentDue).map(val => (
              <button
                key={val}
                type="button"
                onClick={() => handleApplyQuickChip(val)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-mono font-bold text-[10px] transition"
              >
                ₹{val.toLocaleString('en-IN')}
              </button>
            ))}
          </div>

          {/* Payment Mode */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
              >
                <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS/IMPS)</option>
                <option value="UPI">UPI / QR Code</option>
                <option value="CHEQUE">Cheque / Demand Draft</option>
                <option value="CASH">Cash Payment</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                UTR / Cheque / Ref #
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="UTR20261124..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Payment Remarks
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Cleared via HDFC Bank netbanking"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-md shadow-blue-600/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Disbursing...' : `Disburse ₹${numAmount.toFixed(2)}`}</span>
            </button>
          </div>
        </form>
      </div>
    </GlobalModalPortal>
  );
}
