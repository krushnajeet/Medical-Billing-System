import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  X,
  Search,
  Truck,
  AlertTriangle,
  Receipt,
  Building,
  Package,
  Layers,
  ArrowRight,
  CreditCard
} from 'lucide-react';
import GlobalModalPortal from './GlobalModalPortal';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function CreatePurchaseReturnModal({ onClose, onSuccess, initialPurchaseId = '' }) {
  const [searchQuery, setSearchQuery] = useState(initialPurchaseId);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [loadingPurchase, setLoadingPurchase] = useState(false);
  const [error, setError] = useState('');

  // key: `${medicineId}__${batchNumber}`
  const [returnItemsState, setReturnItemsState] = useState({});
  const [returnReason, setReturnReason] = useState('Damaged in Transit');
  const [settlementMethod, setSettlementMethod] = useState('CREDIT_NOTE');
  const [settlementStatus, setSettlementStatus] = useState('SETTLED');
  const [creditNoteNumber, setCreditNoteNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialPurchaseId) {
      handleLookup(initialPurchaseId);
    }
  }, [initialPurchaseId]);

  const handleLookup = async (queryToUse) => {
    const q = (typeof queryToUse === 'string' ? queryToUse : searchQuery).trim();
    if (!q) return;
    setSearching(true);
    setError('');
    setSelectedPurchase(null);
    setReturnItemsState({});

    try {
      const res = await api.searchOriginalPurchases(q);
      if (res.success && res.purchases && res.purchases.length > 0) {
        setSearchResults(res.purchases);
        const exact = res.purchases.find(
          (p) =>
            p.purchaseInvoiceNumber?.toLowerCase() === q.toLowerCase() ||
            p.supplierInvoiceNumber?.toLowerCase() === q.toLowerCase() ||
            p.id === q
        );
        if (exact) {
          selectPurchase(exact);
        } else if (res.purchases.length === 1) {
          selectPurchase(res.purchases[0]);
        }
      } else {
        setError('No purchase bill found matching your search.');
        posSound.playWarning();
      }
    } catch (err) {
      setError(err.message || 'Error searching purchase bills');
    } finally {
      setSearching(false);
    }
  };

  const selectPurchase = async (purchase) => {
    setLoadingPurchase(true);
    setError('');
    try {
      const res = await api.getOriginalPurchaseWithReturns(purchase.purchaseInvoiceNumber || purchase.id);
      if (res.success && res.purchase) {
        setSelectedPurchase(res.purchase);
        const initialMap = {};
        res.purchase.items.forEach((it) => {
          const key = `${it.medicineId}__${it.batchNumber}`;
          initialMap[key] = {
            medicineId: it.medicineId,
            medicineName: it.medicineName,
            batchNumber: it.batchNumber,
            purchasedQuantity: it.purchasedQuantity,
            remainingReturnableQuantity: it.remainingReturnableQuantity,
            returnQuantity: 0,
            purchasePrice: it.purchasePrice,
            discountPercent: it.discountPercent,
            gstRate: it.gstRate,
            returnReason: 'Damaged in Transit'
          };
        });
        setReturnItemsState(initialMap);
        posSound.playSuccess();
      }
    } catch (err) {
      setError(err.message || 'Failed to load purchase details');
    } finally {
      setLoadingPurchase(false);
    }
  };

  const updateItemQty = (key, qty) => {
    setReturnItemsState((prev) => {
      const current = prev[key];
      if (!current) return prev;
      const validQty = Math.max(0, Math.min(Number(qty) || 0, current.remainingReturnableQuantity));
      return {
        ...prev,
        [key]: {
          ...current,
          returnQuantity: validQty
        }
      };
    });
  };

  const updateItemField = (key, field, value) => {
    setReturnItemsState((prev) => {
      const current = prev[key];
      if (!current) return prev;
      return {
        ...prev,
        [key]: {
          ...current,
          [field]: value
        }
      };
    });
  };

  const selectAllReturnable = () => {
    setReturnItemsState((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        next[k] = {
          ...next[k],
          returnQuantity: next[k].remainingReturnableQuantity
        };
      });
      return next;
    });
  };

  const activeReturnItems = Object.values(returnItemsState).filter((i) => i.returnQuantity > 0);
  const totalReturnQty = activeReturnItems.reduce((sum, i) => sum + i.returnQuantity, 0);

  let calcTaxable = 0;
  let calcTax = 0;
  let calcGrandTotal = 0;

  activeReturnItems.forEach((it) => {
    const gross = (Number(it.purchasePrice) || 0) * it.returnQuantity;
    const disc = (gross * (Number(it.discountPercent) || 0)) / 100;
    const taxable = gross - disc;
    const tax = (taxable * (Number(it.gstRate) || 12)) / 100;
    const net = taxable + tax;

    calcTaxable += taxable;
    calcTax += tax;
    calcGrandTotal += net;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPurchase || activeReturnItems.length === 0) {
      alert('Please select at least one medicine item to return.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        purchaseId: selectedPurchase.purchaseInvoiceNumber || selectedPurchase.id,
        returnReason,
        creditNoteNumber,
        settlementMethod,
        settlementStatus,
        notes,
        items: activeReturnItems.map((i) => ({
          medicineId: i.medicineId,
          medicineName: i.medicineName,
          batchNumber: i.batchNumber,
          returnQuantity: i.returnQuantity,
          returnReason: i.returnReason || returnReason
        }))
      };

      const res = await api.createPurchaseReturnV2(payload);
      if (res.success) {
        posSound.playSuccess();
        alert(`Debit note #${res.return.returnNumber} created successfully! Stock decremented.`);
        if (onSuccess) onSuccess(res.return);
        onClose();
      }
    } catch (err) {
      alert(`Error processing purchase return: ${err.message || 'Server error'}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 bg-gradient-to-r from-rose-700 via-red-700 to-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 rounded-2xl backdrop-blur-md">
                <Truck className="w-5 h-5 text-rose-200" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>{getWindowTitle(WINDOW_IDS.CREATE_SUPPLIER_RETURN) || 'Create Supplier Medicine Return'}</span>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-400/20 text-rose-200 uppercase tracking-wider border border-rose-300/30">
                    Vendor Debit Note
                  </span>
                </h3>
                <p className="text-xs text-rose-200/80">
                  Return medicines to distributor, decrement batch stock & reconcile supplier balance
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {/* Step 1: Look up Original Purchase */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Step 1: Look up Inward Purchase Bill (GRN)
              </label>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleLookup();
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by Purchase # (e.g. PUR-2026-0001), Supplier Invoice #, or Distributor Name..."
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600 transition"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching || !searchQuery.trim()}
                  className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm"
                >
                  {searching ? 'Searching...' : 'Find Purchase'}
                </button>
              </form>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Multiple matched purchases picker */}
              {!selectedPurchase && searchResults.length > 1 && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">
                    Select a Purchase Bill:
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    {searchResults.map((p) => (
                      <div
                        key={p.id || p.purchaseInvoiceNumber}
                        onClick={() => selectPurchase(p)}
                        className="p-3 bg-white rounded-xl border border-slate-200 hover:border-rose-500 hover:bg-rose-50/50 cursor-pointer transition flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">{p.purchaseInvoiceNumber}</div>
                          <div className="text-slate-500 text-[11px] truncate max-w-[180px]">
                            {p.supplierName} (Inv: {p.supplierInvoiceNumber || '-'})
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-rose-700">₹{p.totalAmount?.toFixed(2)}</div>
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-700">
                            {p.totalReturnableQuantity} units
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Selected Purchase & Line Items */}
            {selectedPurchase && (
              <div className="space-y-4">
                {/* Purchase Summary Strip */}
                <div className="p-4 bg-rose-50/60 rounded-2xl border border-rose-200/80 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-rose-700" />
                      <span className="font-mono font-black text-slate-900 text-sm">
                        {selectedPurchase.purchaseInvoiceNumber}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                        ORIGINAL GRN
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        Distributor: <b>{selectedPurchase.supplierName}</b>
                      </span>
                      {selectedPurchase.supplierInvoiceNumber && (
                        <span>Supplier Bill: <b>{selectedPurchase.supplierInvoiceNumber}</b></span>
                      )}
                      <span>
                        Date: {selectedPurchase.purchaseDate ? new Date(selectedPurchase.purchaseDate).toLocaleDateString() : '-'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Total Purchase Amount</div>
                    <div className="text-base font-mono font-black text-slate-900">
                      ₹{selectedPurchase.totalAmount?.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Items Selection Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <Package className="w-4 h-4 text-rose-600" />
                      <span>Step 2: Select Items to Return to Supplier</span>
                    </label>
                    <button
                      type="button"
                      onClick={selectAllReturnable}
                      className="text-[11px] font-bold text-rose-700 hover:text-rose-800 hover:underline"
                    >
                      Return All Quantities
                    </button>
                  </div>

                  <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <div className="overflow-x-auto max-h-72">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] sticky top-0 backdrop-blur-md">
                          <tr>
                            <th className="p-3">Medicine Description</th>
                            <th className="p-3">Batch</th>
                            <th className="p-3 text-center">Purchased</th>
                            <th className="p-3 text-center text-rose-800">Returnable</th>
                            <th className="p-3 text-center w-28">Return Qty</th>
                            <th className="p-3 w-40">Reason</th>
                            <th className="p-3 text-right">Debit Total (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                          {selectedPurchase.items?.map((it) => {
                            const key = `${it.medicineId}__${it.batchNumber}`;
                            const rowState = returnItemsState[key] || {};
                            const isReturning = (rowState.returnQuantity || 0) > 0;
                            const isExhausted = it.remainingReturnableQuantity <= 0;

                            const lineGross = (Number(it.purchasePrice) || 0) * (rowState.returnQuantity || 0);
                            const lineDisc = (lineGross * (Number(it.discountPercent) || 0)) / 100;
                            const lineTaxable = lineGross - lineDisc;
                            const lineTax = (lineTaxable * (Number(it.gstRate) || 12)) / 100;
                            const lineTotal = lineTaxable + lineTax;

                            return (
                              <tr
                                key={key}
                                className={`transition ${
                                  isReturning
                                    ? 'bg-rose-50/70 font-semibold text-slate-900'
                                    : isExhausted
                                    ? 'bg-slate-50/50 opacity-60'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="p-3">
                                  <div className="font-bold text-slate-900">{it.medicineName}</div>
                                  <div className="text-[10px] text-slate-400 font-mono">
                                    Rate: ₹{Number(it.purchasePrice || 0).toFixed(2)} • GST: {it.gstRate}%
                                  </div>
                                </td>
                                <td className="p-3 font-mono text-[11px]">{it.batchNumber || '-'}</td>
                                <td className="p-3 text-center font-mono">{it.purchasedQuantity}</td>
                                <td className="p-3 text-center font-mono font-bold text-rose-700">
                                  {it.remainingReturnableQuantity}
                                </td>
                                <td className="p-3 text-center">
                                  <input
                                    type="number"
                                    min="0"
                                    max={it.remainingReturnableQuantity}
                                    disabled={isExhausted}
                                    value={rowState.returnQuantity || 0}
                                    onChange={(e) => updateItemQty(key, e.target.value)}
                                    className="w-20 px-2 py-1.5 text-center font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-rose-600 disabled:bg-slate-100 disabled:text-slate-400"
                                  />
                                </td>
                                <td className="p-3">
                                  <select
                                    disabled={!isReturning}
                                    value={rowState.returnReason || returnReason}
                                    onChange={(e) => updateItemField(key, 'returnReason', e.target.value)}
                                    className="w-full px-2 py-1.5 text-[11px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-rose-600 disabled:bg-slate-100 disabled:text-slate-400"
                                  >
                                    <option value="Damaged in Transit">Damaged in Transit</option>
                                    <option value="Expired / Short Expiry">Expired / Short Expiry</option>
                                    <option value="Incorrect Product Supplied">Wrong Product</option>
                                    <option value="Excess Quantity Supplied">Excess Supply</option>
                                    <option value="Quality Defect / Recall">Quality Defect / Recall</option>
                                  </select>
                                </td>
                                <td className="p-3 text-right font-mono font-bold text-rose-900">
                                  ₹{lineTotal.toFixed(2)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Step 3: Settlement & Debit Note Options */}
                {activeReturnItems.length > 0 && (
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-rose-600" />
                      <span>Step 3: Supplier Settlement & Debit Note</span>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Settlement Mode</label>
                        <select
                          value={settlementMethod}
                          onChange={(e) => setSettlementMethod(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-rose-800 focus:outline-none focus:border-rose-600"
                        >
                          <option value="CREDIT_NOTE">Supplier Credit Note</option>
                          <option value="INVOICE_ADJUSTMENT">Adjust Against Outstanding Balance</option>
                          <option value="SUPPLIER_REFUND">Direct Cash/Bank Refund</option>
                          <option value="PENDING">Pending Settlement</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Supplier Credit Note #</label>
                        <input
                          type="text"
                          value={creditNoteNumber}
                          onChange={(e) => setCreditNoteNumber(e.target.value)}
                          placeholder="Supplier CN # (if issued)..."
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-xs focus:outline-none focus:border-rose-600"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Remarks / Notes</label>
                        <input
                          type="text"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Courier / Challan / Defect notes..."
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-rose-600"
                        />
                      </div>
                    </div>

                    {/* Summary Strip */}
                    <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap gap-6 text-xs text-slate-600">
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Total Returning:</div>
                          <div className="font-mono font-bold text-slate-900">{totalReturnQty} units</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Taxable Debit:</div>
                          <div className="font-mono font-bold text-slate-900">₹{calcTaxable.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-bold">GST Reversed:</div>
                          <div className="font-mono font-bold text-slate-900">₹{calcTax.toFixed(2)}</div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[10px] text-rose-600 uppercase font-black tracking-wider">
                          Total Debit Note Amount:
                        </div>
                        <div className="text-2xl font-mono font-black text-rose-700">
                          ₹{calcGrandTotal.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200/80 rounded-xl transition"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || !selectedPurchase || activeReturnItems.length === 0}
              className="px-6 py-2.5 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-md shadow-rose-700/20 flex items-center gap-2"
            >
              {submitting ? (
                <span>Generating Debit Note...</span>
              ) : (
                <>
                  <Truck className="w-4 h-4" />
                  <span>Issue Debit Note (₹{calcGrandTotal.toFixed(2)})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
