import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  X,
  Search,
  Truck,
  AlertTriangle,
  Receipt,
  Building,
  Calendar,
  CreditCard,
  CheckCircle2,
  Package,
  Layers,
  ArrowRight,
  ClipboardCheck
} from 'lucide-react';
import GlobalModalPortal from './GlobalModalPortal';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function PartialPurchaseBillReturnModal({ onClose, onSuccess, initialPurchaseNumber = '' }) {
  const [searchQuery, setSearchQuery] = useState(initialPurchaseNumber);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [loadingPurchase, setLoadingPurchase] = useState(false);
  const [error, setError] = useState('');

  // Items return state: { [key]: { selected: bool, returnQty: int, condition: str, physicalCondition: str, packagingCondition: str, returnReason: str } }
  const [returnItemsState, setReturnItemsState] = useState({});

  // Settlement & Assessment
  const [settlementMethod, setSettlementMethod] = useState('CREDIT_NOTE');
  const [settlementStatus, setSettlementStatus] = useState('SETTLED');
  const [creditNoteNumber, setCreditNoteNumber] = useState('');
  const [settlementReference, setSettlementReference] = useState('');
  const [overallReason, setOverallReason] = useState('Partial Return - Damaged / Near Expiry');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialPurchaseNumber) {
      handleLookup(initialPurchaseNumber);
    }
  }, [initialPurchaseNumber]);

  const handleLookup = async (qToUse) => {
    const q = (typeof qToUse === 'string' ? qToUse : searchQuery).trim();
    if (!q) return;
    setSearching(true);
    setError('');
    setSelectedPurchase(null);

    try {
      const res = await api.searchOriginalPurchases(q);
      if (res.success && res.purchases && res.purchases.length > 0) {
        setSearchResults(res.purchases);
        const exact = res.purchases.find(
          (p) =>
            p.purchaseInvoiceNumber?.toLowerCase() === q.toLowerCase() ||
            p.id === q ||
            p.supplierInvoiceNumber?.toLowerCase() === q.toLowerCase()
        );
        if (exact) {
          selectPurchase(exact);
        } else if (res.purchases.length === 1) {
          selectPurchase(res.purchases[0]);
        }
      } else {
        setSearchResults([]);
        setError(`No purchase bill matching "${q}" was found.`);
      }
    } catch (err) {
      console.error('Failed to lookup purchase:', err);
      setError('Failed to lookup purchase bills.');
    } finally {
      setSearching(false);
    }
  };

  const selectPurchase = async (p) => {
    setLoadingPurchase(true);
    setError('');
    try {
      const res = await api.getOriginalPurchaseWithReturns(p.id || p.purchaseInvoiceNumber);
      const purchaseObj = (res.success && res.purchase) ? res.purchase : p;
      setSelectedPurchase(purchaseObj);
      setCreditNoteNumber(`CN-${purchaseObj.supplierInvoiceNumber || purchaseObj.purchaseInvoiceNumber}`);

      // Initialize return state for each item
      const initialMap = {};
      (purchaseObj.items || []).forEach((it) => {
        const key = `${it.medicineId}_${it.batchNumber}`;
        const rem = it.remainingReturnableQuantity || 0;
        initialMap[key] = {
          selected: false,
          returnQty: rem > 0 ? 1 : 0,
          condition: 'APPROVED_FOR_RETURN',
          physicalCondition: 'INTACT',
          packagingCondition: 'ORIGINAL_SEALED',
          returnReason: 'Damaged / Excess Stock'
        };
      });
      setReturnItemsState(initialMap);
    } catch (err) {
      console.error('Failed to load purchase return state:', err);
      setSelectedPurchase(p);
    } finally {
      setLoadingPurchase(false);
    }
  };

  const toggleItemSelect = (key) => {
    setReturnItemsState((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        selected: !prev[key]?.selected
      }
    }));
  };

  const updateItemQty = (key, val, maxVal) => {
    const parsed = parseInt(val, 10);
    const validQty = isNaN(parsed) ? 0 : Math.max(0, Math.min(parsed, maxVal));
    setReturnItemsState((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        returnQty: validQty,
        selected: validQty > 0 ? true : prev[key]?.selected
      }
    }));
  };

  const updateItemField = (key, field, val) => {
    setReturnItemsState((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: val
      }
    }));
  };

  // Calculate totals for currently selected items
  const calculateSelectedTotals = () => {
    if (!selectedPurchase?.items) {
      return { count: 0, totalQty: 0, taxable: 0, gst: 0, grandTotal: 0 };
    }

    let count = 0;
    let totalQty = 0;
    let taxable = 0;
    let gst = 0;
    let grandTotal = 0;

    selectedPurchase.items.forEach((it) => {
      const key = `${it.medicineId}_${it.batchNumber}`;
      const state = returnItemsState[key];
      if (state?.selected && state.returnQty > 0) {
        count += 1;
        const qty = state.returnQty;
        const rate = Number(it.purchasePrice || 0);
        const discPct = Number(it.discountPercent || 0);
        const gstRate = Number(it.gstRate || 12.0);

        const gross = rate * qty;
        const disc = (gross * discPct) / 100.0;
        const lineTaxable = gross - disc;
        const lineTax = (lineTaxable * gstRate) / 100.0;
        const lineTot = lineTaxable + lineTax;

        totalQty += qty;
        taxable += lineTaxable;
        gst += lineTax;
        grandTotal += lineTot;
      }
    });

    return {
      count,
      totalQty,
      taxable: Number(taxable.toFixed(2)),
      gst: Number(gst.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2))
    };
  };

  const totals = calculateSelectedTotals();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPurchase) {
      setError('Please search and select a valid supplier purchase bill.');
      return;
    }

    const itemsToSend = [];
    selectedPurchase.items.forEach((it) => {
      const key = `${it.medicineId}_${it.batchNumber}`;
      const state = returnItemsState[key];
      if (state?.selected && state.returnQty > 0) {
        itemsToSend.push({
          medicineId: it.medicineId,
          medicineName: it.medicineName,
          batchNumber: it.batchNumber,
          returnQuantity: state.returnQty,
          purchasePrice: it.purchasePrice,
          gstRate: it.gstRate,
          discountPercent: it.discountPercent,
          returnReason: state.returnReason || overallReason,
          packagingCondition: state.packagingCondition || 'ORIGINAL_SEALED',
          physicalCondition: state.physicalCondition || 'INTACT',
          inspectionResult: state.condition || 'APPROVED_FOR_RETURN'
        });
      }
    });

    if (itemsToSend.length === 0) {
      setError('Please select at least one medicine with return quantity > 0.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        purchaseId: selectedPurchase.id,
        purchaseInvoiceNumber: selectedPurchase.purchaseInvoiceNumber,
        supplierId: selectedPurchase.supplierId,
        supplierName: selectedPurchase.supplierName,
        returnReason: overallReason,
        settlementMethod,
        settlementStatus,
        creditNoteNumber,
        settlementReference,
        notes,
        managerAuthorized: true,
        items: itemsToSend
      };

      const res = await api.createPartialPurchaseBillReturn(payload);
      if (res.success) {
        posSound.playComplete();
        onSuccess && onSuccess(res.return);
        onClose();
      } else {
        setError(res.error || 'Failed to process partial purchase return.');
      }
    } catch (err) {
      console.error('Partial purchase return error:', err);
      setError(err.message || 'An error occurred while submitting the return.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150"
          style={{ boxShadow: '0 25px 70px -10px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.06)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 px-6 py-4 bg-gradient-to-r from-indigo-800 via-blue-800 to-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20">
                <Layers className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/20 text-white tracking-wider">
                    Method 2 • Option B
                  </span>
                  <span className="text-[10px] text-indigo-200">Selected Medicines Return</span>
                </div>
                <h2 className="text-lg font-black tracking-tight text-white mt-0.5">
                  {getWindowTitle(WINDOW_IDS.PARTIAL_PURCHASE_RETURN)}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/50">
            {/* Search Bar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-indigo-600" />
                <span>Search Original Purchase Bill / Supplier Invoice</span>
              </label>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleLookup(searchQuery)}
                    placeholder="Enter Internal Purchase Bill # (PINV-...), Supplier Bill #, or Supplier Name..."
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:bg-white focus:outline-none focus:border-indigo-600 transition"
                  />
                  {searching && (
                    <div className="absolute right-3 top-3 text-[10px] font-mono text-slate-400">
                      Searching...
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleLookup(searchQuery)}
                  disabled={searching}
                  className="px-5 py-2.5 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-md shadow-indigo-700/20 flex items-center gap-1.5 shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Lookup Bill</span>
                </button>
              </div>

              {/* Suggestions */}
              {searchResults.length > 1 && !selectedPurchase && (
                <div className="mt-2 p-2 bg-slate-50 rounded-xl border border-slate-200 max-h-40 overflow-y-auto space-y-1">
                  <div className="text-[10px] font-bold text-slate-400 px-2 py-0.5 uppercase">
                    Select a Purchase Bill ({searchResults.length} matches):
                  </div>
                  {searchResults.map((p) => (
                    <button
                      key={p.id || p.purchaseInvoiceNumber}
                      type="button"
                      onClick={() => selectPurchase(p)}
                      className="w-full text-left p-2 hover:bg-indigo-50 rounded-lg text-xs flex items-center justify-between transition"
                    >
                      <div>
                        <span className="font-mono font-bold text-slate-800">{p.purchaseInvoiceNumber}</span>
                        {p.supplierInvoiceNumber && (
                          <span className="text-slate-500 ml-2 font-mono">({p.supplierInvoiceNumber})</span>
                        )}
                        <span className="text-slate-700 ml-3">{p.supplierName}</span>
                      </div>
                      <div className="font-mono font-bold text-indigo-700">₹{p.totalAmount}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {error && (
              <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Selected Purchase Bill & Multi-Medicine Selector */}
            {selectedPurchase && (
              <div className="space-y-4">
                {/* Purchase Bill Summary Card */}
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Purchase Bill #</span>
                    <span className="font-mono font-extrabold text-slate-900 text-sm">
                      {selectedPurchase.purchaseInvoiceNumber}
                    </span>
                    {selectedPurchase.supplierInvoiceNumber && (
                      <span className="text-[10px] text-slate-500 font-mono block">
                        Vendor Inv: {selectedPurchase.supplierInvoiceNumber}
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Supplier</span>
                    <span className="font-bold text-slate-800 text-sm block">
                      {selectedPurchase.supplierName || 'Unknown Supplier'}
                    </span>
                    {selectedPurchase.supplierGstin && (
                      <span className="text-[10px] text-slate-400 font-mono block">
                        GSTIN: {selectedPurchase.supplierGstin}
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Purchase Date</span>
                    <span className="font-mono text-slate-800 text-sm">
                      {selectedPurchase.purchaseDate?.slice(0, 10) || '-'}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Bill Total Amount</span>
                    <span className="font-mono font-black text-indigo-700 text-base">
                      ₹{Number(selectedPurchase.totalAmount || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Dynamic Medicine Entry Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="font-extrabold text-xs text-slate-800 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-indigo-600" />
                      <span>Select Medicines & Specify Return Quantities</span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-indigo-700">
                      {totals.count} medicines selected ({totals.totalQty} units)
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 text-[10px] font-bold uppercase">
                        <tr>
                          <th className="p-3 w-10 text-center">Select</th>
                          <th className="p-3">Medicine Description</th>
                          <th className="p-3">Batch</th>
                          <th className="p-3">Expiry</th>
                          <th className="p-3 text-center">Remaining</th>
                          <th className="p-3 text-center w-28 bg-indigo-50/40 text-indigo-900">Return Qty</th>
                          <th className="p-3 text-right">Purchase Rate</th>
                          <th className="p-3 text-right">GST</th>
                          <th className="p-3 text-right">Return Debit</th>
                          <th className="p-3">Return Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                        {selectedPurchase.items?.map((it, idx) => {
                          const key = `${it.medicineId}_${it.batchNumber}`;
                          const state = returnItemsState[key] || {};
                          const remQty = it.remainingReturnableQuantity || 0;
                          const isFullyReturned = remQty === 0;

                          const rate = Number(it.purchasePrice || 0);
                          const discPct = Number(it.discountPercent || 0);
                          const gstRate = Number(it.gstRate || 12.0);
                          const currentQty = state.selected ? (state.returnQty || 0) : 0;
                          const gross = rate * currentQty;
                          const disc = (gross * discPct) / 100.0;
                          const lineTaxable = gross - disc;
                          const lineTax = (lineTaxable * gstRate) / 100.0;
                          const lineTot = lineTaxable + lineTax;

                          return (
                            <tr
                              key={idx}
                              className={
                                isFullyReturned
                                  ? 'bg-slate-50 text-slate-400 opacity-50'
                                  : state.selected
                                  ? 'bg-indigo-50/40'
                                  : 'hover:bg-slate-50/70'
                              }
                            >
                              <td className="p-3 text-center">
                                <input
                                  type="checkbox"
                                  disabled={isFullyReturned}
                                  checked={state.selected || false}
                                  onChange={() => toggleItemSelect(key)}
                                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </td>
                              <td className="p-3">
                                <div className="font-bold text-slate-900">{it.medicineName}</div>
                                {it.genericName && (
                                  <div className="text-[10px] text-slate-400">{it.genericName}</div>
                                )}
                              </td>
                              <td className="p-3 font-mono text-slate-700">{it.batchNumber}</td>
                              <td className="p-3 font-mono text-slate-600">{it.expiryDate || '-'}</td>
                              <td className="p-3 text-center font-mono font-bold text-slate-700">
                                {remQty}
                              </td>
                              <td className="p-2.5 text-center bg-indigo-50/40">
                                <input
                                  type="number"
                                  min="1"
                                  max={remQty}
                                  disabled={!state.selected || isFullyReturned}
                                  value={state.returnQty || ''}
                                  onChange={(e) => updateItemQty(key, e.target.value, remQty)}
                                  className="w-20 px-2 py-1 text-center font-mono font-black text-indigo-900 bg-white border border-indigo-300 rounded-lg text-xs focus:outline-none focus:border-indigo-600 disabled:opacity-40"
                                />
                              </td>
                              <td className="p-3 text-right font-mono">₹{rate.toFixed(2)}</td>
                              <td className="p-3 text-right font-mono text-slate-500">{gstRate}%</td>
                              <td className="p-3 text-right font-mono font-extrabold text-slate-900">
                                ₹{lineTot.toFixed(2)}
                              </td>
                              <td className="p-2.5">
                                <select
                                  disabled={!state.selected || isFullyReturned}
                                  value={state.returnReason || overallReason}
                                  onChange={(e) => updateItemField(key, 'returnReason', e.target.value)}
                                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-[11px] focus:outline-none focus:border-indigo-600 disabled:opacity-40"
                                >
                                  <option value="Damaged / Broken">Damaged / Broken</option>
                                  <option value="Expired / Near Expiry">Expired / Near Expiry</option>
                                  <option value="Manufacturing Defect">Manufacturing Defect</option>
                                  <option value="Wrong Medicine / Batch">Wrong Medicine / Batch</option>
                                  <option value="Excess Quantity">Excess Quantity</option>
                                  <option value="Product Recall">Product Recall</option>
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Settlement Options */}
                {totals.count > 0 && (
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        Settlement Method
                      </label>
                      <select
                        value={settlementMethod}
                        onChange={(e) => setSettlementMethod(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-indigo-600"
                      >
                        <option value="CREDIT_NOTE">Supplier Credit Note</option>
                        <option value="INVOICE_ADJUSTMENT">Adjust Against Supplier Outstanding</option>
                        <option value="SUPPLIER_REFUND">Bank / Cheque Refund</option>
                        <option value="PENDING">Pending Supplier Approval</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        Supplier Credit Note # (Optional)
                      </label>
                      <input
                        type="text"
                        value={creditNoteNumber}
                        onChange={(e) => setCreditNoteNumber(e.target.value)}
                        placeholder="e.g., CN-2026-0049"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-indigo-600"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        Overall Return Remark
                      </label>
                      <input
                        type="text"
                        value={overallReason}
                        onChange={(e) => setOverallReason(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
            >
              Cancel
            </button>

            <div className="flex items-center gap-3">
              {totals.count > 0 && (
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 font-mono">
                    {totals.count} Medicines ({totals.totalQty} units)
                  </div>
                  <div className="text-base font-black text-indigo-700 font-mono">
                    ₹{totals.grandTotal.toFixed(2)}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || totals.count === 0}
                className="px-6 py-2.5 bg-gradient-to-r from-indigo-700 to-blue-800 hover:from-indigo-800 hover:to-blue-900 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition shadow-lg shadow-indigo-800/20 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {submitting ? 'Processing Debit Note...' : `Issue Partial Return (${totals.count} Items)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
