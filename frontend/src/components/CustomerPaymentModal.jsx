import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  DollarSign,
  X,
  CreditCard,
  QrCode,
  CheckCircle2,
  AlertTriangle,
  Receipt
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function CustomerPaymentModal({
  isOpen,
  onClose,
  customer,
  onPaymentSuccess
}) {
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const currentDue = Number(customer?.outstandingBalance ?? customer?.currentCredit ?? 0);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setAmount(currentDue > 0 ? String(currentDue) : '');
      setPaymentMode('Cash');
      setReferenceNumber('');
      setNotes('');
    }
  }, [isOpen, customer, currentDue]);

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

  if (!isOpen || !customer) return null;

  const enteredAmount = Number(amount) || 0;
  const newBalance = Math.max(0, currentDue - enteredAmount);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (enteredAmount <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }

    setLoading(true);
    try {
      const id = customer.customerId || customer.id;
      const res = await api.recordCustomerPayment(id, {
        amount: enteredAmount,
        paymentMode,
        referenceNumber,
        notes,
        invoiceNumber: 'ON-ACCOUNT',
        recordedBy: 'System Administrator'
      });

      if (res.success) {
        posSound.playSuccess();
        onPaymentSuccess?.(res);
        onClose();
      } else {
        throw new Error(res.message || 'Payment recording failed.');
      }
    } catch (err) {
      setError(err.message || 'Failed to record customer payment.');
      posSound.playWarning();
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
          className="relative w-full max-w-md bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
                <DollarSign className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-black text-base leading-tight">
                  {getWindowTitle(WINDOW_IDS.PATIENT_PAYMENT_ENTRY, 'Patient Payment Entry')}
                </h3>
                <p className="text-[11px] text-emerald-100 font-medium mt-0.5">
                  Record cash receipt or digital settlement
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

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4 text-xs">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Customer & Current Due Info Card */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-extrabold text-sm text-slate-900 block">{customer.name}</span>
                  <span className="text-[11px] text-slate-400 font-mono">[{customer.customerId || 'CUST'}] • {customer.mobile || 'No Phone'}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Current Due</span>
                  <span className="text-lg font-black font-mono text-rose-600">
                    ₹{currentDue.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Quick Amount Pills */}
              {currentDue > 0 && (
                <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAmount(String(currentDue))}
                    className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-emerald-800 border border-slate-200 rounded-lg text-[11px] font-bold font-mono transition"
                  >
                    Full: ₹{currentDue.toFixed(0)}
                  </button>
                  {currentDue >= 500 && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(Math.round(currentDue / 2)))}
                      className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-emerald-800 border border-slate-200 rounded-lg text-[11px] font-bold font-mono transition"
                    >
                      50%: ₹{Math.round(currentDue / 2)}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAmount('500')}
                    className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-slate-700 border border-slate-200 rounded-lg text-[11px] font-bold font-mono transition"
                  >
                    ₹500
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmount('1000')}
                    className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-slate-700 border border-slate-200 rounded-lg text-[11px] font-bold font-mono transition"
                  >
                    ₹1,000
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Settlement Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-emerald-600 font-mono font-extrabold text-base text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-emerald-600 font-bold"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI / QR Transfer</option>
                  <option value="Card">Debit / Credit Card</option>
                  <option value="BankTransfer">Bank NEFT / RTGS</option>
                  <option value="Cheque">Account Payee Cheque</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Ref / UTR / Cheque #</label>
                <input
                  type="text"
                  placeholder="e.g. UPI-294812"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-emerald-600 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Payment Notes</label>
              <input
                type="text"
                placeholder="e.g. Partial settlement for bill balance"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-emerald-600"
              />
            </div>

            {/* Live Balance Impact Preview */}
            <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
              <span className="text-emerald-800 font-semibold">Remaining Balance After Settlement:</span>
              <span className="font-mono font-black text-emerald-950 text-sm">
                ₹{newBalance.toFixed(2)}
              </span>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || enteredAmount <= 0}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold rounded-xl shadow-md shadow-emerald-600/25 transition flex items-center gap-2 active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{loading ? 'Recording...' : `Record ₹${enteredAmount.toFixed(2)}`}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
