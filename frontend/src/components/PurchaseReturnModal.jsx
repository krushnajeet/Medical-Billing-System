import React, { useState, useEffect } from 'react';
import {
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  Truck,
  Building2,
  Pill,
  IndianRupee,
  FileText
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

const RETURN_REASONS = [
  'Damaged / Broken Medicine',
  'Near Expiry / Expired on Delivery',
  'Incorrect Medicine Formulation',
  'Excess Quantity Supplied',
  'Quality / Seal Defect',
  'Price Discrepancy',
  'Other'
];

export default function PurchaseReturnModal({
  isOpen,
  onClose,
  purchase,
  onReturnSuccess
}) {
  const [returnItems, setReturnItems] = useState([]);
  const [returnReason, setReturnReason] = useState('Damaged / Broken Medicine');
  const [creditNoteNumber, setCreditNoteNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !purchase) return;
    setReturnReason('Damaged / Broken Medicine');
    setCreditNoteNumber(`CN-RET-${Date.now().toString().slice(-6)}`);
    setNotes('');
    setErrorMsg('');

    // Pre-populate items with eligible return quantities
    if (purchase.items && purchase.items.length > 0) {
      setReturnItems(purchase.items.map(it => ({
        medicineId: it.medicineId,
        medicineName: it.medicineName,
        batchNumber: it.batchNumber,
        expiryDate: it.expiryDate,
        originalQty: Number(it.quantity || 0),
        returnQuantity: 0,
        purchasePrice: Number(it.purchasePrice || 0),
        gstRate: Number(it.gstRate || 12)
      })));
    }
  }, [isOpen, purchase]);

  const handleUpdateQty = (idx, qty) => {
    const next = [...returnItems];
    const orig = next[idx].originalQty;
    next[idx].returnQuantity = Math.max(0, Math.min(orig, Number(qty || 0)));
    setReturnItems(next);
  };

  // Calculate return totals
  const totalReturnStats = returnItems.reduce((acc, it) => {
    const q = it.returnQuantity;
    if (q > 0) {
      const taxable = q * it.purchasePrice;
      const tax = (taxable * it.gstRate) / 100;
      const total = taxable + tax;
      acc.totalTaxable += taxable;
      acc.totalTax += tax;
      acc.grandTotal += total;
      acc.totalQty += q;
    }
    return acc;
  }, { totalTaxable: 0, totalTax: 0, grandTotal: 0, totalQty: 0 });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (totalReturnStats.totalQty <= 0) {
      setErrorMsg('Please specify return quantity for at least one medicine item.');
      return;
    }

    const itemsToReturn = returnItems
      .filter(it => it.returnQuantity > 0)
      .map(it => ({
        medicineId: it.medicineId,
        medicineName: it.medicineName,
        batchNumber: it.batchNumber,
        returnQuantity: it.returnQuantity,
        purchasePrice: it.purchasePrice,
        gstRate: it.gstRate
      }));

    try {
      setLoading(true);
      setErrorMsg('');
      const pid = purchase.id || purchase.purchaseInvoiceNumber;
      const res = await api.createPurchaseReturn(pid, {
        items: itemsToReturn,
        returnReason,
        creditNoteNumber: creditNoteNumber.trim(),
        notes: notes.trim(),
        returnDate: new Date().toISOString().slice(0, 10)
      });

      if (res.success) {
        posSound.playSuccess();
        alert(res.message || 'Purchase return processed! Stock decremented and credit note logged.');
        if (onReturnSuccess) onReturnSuccess();
        onClose();
      } else {
        setErrorMsg(res.detail || 'Failed to process purchase return.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Server error while returning purchase.');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  if (!isOpen || !purchase) return null;

  return (
    <GlobalModalPortal isOpen={isOpen}>
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-3xl overflow-hidden animate-scale-up font-sans">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {getWindowTitle(WINDOW_IDS.CREATE_SUPPLIER_RETURN, 'Create Supplier Return')}
              </h2>
              <p className="text-xs text-amber-100">
                Bill #{purchase.purchaseInvoiceNumber} • {purchase.supplierName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-amber-200 hover:text-white hover:bg-white/10 transition"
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
          {/* Metadata Row */}
          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Reason for Return <span className="text-rose-500">*</span>
              </label>
              <select
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none focus:border-amber-600"
              >
                {RETURN_REASONS.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Credit Note / Debit Note #
              </label>
              <input
                type="text"
                value={creditNoteNumber}
                onChange={(e) => setCreditNoteNumber(e.target.value)}
                placeholder="CN-2026-..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:border-amber-600"
              />
            </div>
          </div>

          {/* Return Quantity Line Items Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-soft">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[9px] tracking-wider">
                  <th className="py-2.5 px-3">Medicine Formulation</th>
                  <th className="py-2.5 px-2">Batch #</th>
                  <th className="py-2.5 px-2 text-right">Inward Qty</th>
                  <th className="py-2.5 px-2 text-right w-24">Return Qty</th>
                  <th className="py-2.5 px-2 text-right">Rate (₹)</th>
                  <th className="py-2.5 px-3 text-right">Credit Value (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {returnItems.map((it, idx) => {
                  const retVal = it.returnQuantity * it.purchasePrice * (1 + (it.gstRate / 100));
                  return (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <div className="font-extrabold text-slate-900">{it.medicineName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">Exp: {it.expiryDate}</div>
                      </td>
                      <td className="py-2.5 px-2 font-mono font-bold text-slate-800">{it.batchNumber}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-600">{it.originalQty}</td>
                      <td className="py-2.5 px-2 text-right">
                        <input
                          type="number"
                          min="0"
                          max={it.originalQty}
                          value={it.returnQuantity}
                          onChange={(e) => handleUpdateQty(idx, e.target.value)}
                          className="w-20 px-2 py-1 bg-amber-50/60 border border-amber-300 rounded-lg text-right font-mono font-bold text-xs focus:outline-none focus:bg-white focus:border-amber-600"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">{formatCurrency(it.purchasePrice)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-700">
                        {it.returnQuantity > 0 ? formatCurrency(retVal) : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Internal Return Remarks
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Returned to representative, replacement or credit note expected"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-amber-600"
            />
          </div>

          {/* Summary Banner & Action Buttons */}
          <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-between font-mono">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 font-sans block">
                Total Return Units: <strong>{totalReturnStats.totalQty}</strong>
              </span>
              <span className="text-xs text-amber-800">
                Taxable: {formatCurrency(totalReturnStats.totalTaxable)} • GST: {formatCurrency(totalReturnStats.totalTax)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 font-sans block">
                Total Credit Value
              </span>
              <span className="text-lg font-black text-amber-900">
                {formatCurrency(totalReturnStats.grandTotal)}
              </span>
            </div>
          </div>

          {/* Buttons */}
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
              disabled={loading || totalReturnStats.totalQty <= 0}
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-md shadow-amber-600/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Processing...' : 'Issue Return & Debit Note'}</span>
            </button>
          </div>
        </form>
      </div>
    </GlobalModalPortal>
  );
}
