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
  ShieldCheck,
  ClipboardCheck
} from 'lucide-react';
import GlobalModalPortal from './GlobalModalPortal';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function FullPurchaseBillReturnModal({ onClose, onSuccess, initialPurchaseNumber = '' }) {
  const [searchQuery, setSearchQuery] = useState(initialPurchaseNumber);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [loadingPurchase, setLoadingPurchase] = useState(false);
  const [error, setError] = useState('');

  // Inspection states
  const [physicalCondition, setPhysicalCondition] = useState('INTACT');
  const [packagingCondition, setPackagingCondition] = useState('ORIGINAL_SEALED');
  const [inspectionResult, setInspectionResult] = useState('APPROVED_FOR_RETURN');
  const [inspectionNotes, setInspectionNotes] = useState('');

  // Settlement states
  const [settlementMethod, setSettlementMethod] = useState('CREDIT_NOTE');
  const [settlementStatus, setSettlementStatus] = useState('SETTLED');
  const [creditNoteNumber, setCreditNoteNumber] = useState('');
  const [settlementReference, setSettlementReference] = useState('');
  const [returnReason, setReturnReason] = useState('Full Purchase Bill Return - Excess/Defective');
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
      setError('Failed to lookup purchase bills. Please verify your connection.');
    } finally {
      setSearching(false);
    }
  };

  const selectPurchase = async (p) => {
    setLoadingPurchase(true);
    setError('');
    try {
      const res = await api.getOriginalPurchaseWithReturns(p.id || p.purchaseInvoiceNumber);
      if (res.success && res.purchase) {
        setSelectedPurchase(res.purchase);
        setCreditNoteNumber(`CN-${res.purchase.supplierInvoiceNumber || res.purchase.purchaseInvoiceNumber}`);
      } else {
        setSelectedPurchase(p);
      }
    } catch (err) {
      console.error('Failed to load purchase return state:', err);
      setSelectedPurchase(p);
    } finally {
      setLoadingPurchase(false);
    }
  };

  const returnableItems = (selectedPurchase?.items || []).filter(
    (it) => (it.remainingReturnableQuantity || 0) > 0
  );

  const calculateFullReturnTotals = () => {
    if (!returnableItems || returnableItems.length === 0) {
      return { totalQty: 0, taxable: 0, gst: 0, grandTotal: 0 };
    }

    let totalQty = 0;
    let taxable = 0;
    let gst = 0;
    let grandTotal = 0;

    returnableItems.forEach((it) => {
      const qty = intVal(it.remainingReturnableQuantity || 0);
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
    });

    return {
      totalQty,
      taxable: Number(taxable.toFixed(2)),
      gst: Number(gst.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2))
    };
  };

  const intVal = (v) => {
    const parsed = parseInt(v, 10);
    return isNaN(parsed) ? 0 : parsed;
  };

  const totals = calculateFullReturnTotals();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPurchase) {
      setError('Please search and select a valid supplier purchase bill.');
      return;
    }

    if (returnableItems.length === 0) {
      setError('All medicines from this purchase bill have already been returned.');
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
        returnReason,
        packagingCondition,
        physicalCondition,
        inspectionResult,
        inspectionNotes,
        settlementMethod,
        settlementStatus,
        creditNoteNumber,
        settlementReference,
        notes,
        managerAuthorized: true,
        items: returnableItems.map((it) => ({
          medicineId: it.medicineId,
          medicineName: it.medicineName,
          batchNumber: it.batchNumber,
          returnQuantity: it.remainingReturnableQuantity,
          purchasePrice: it.purchasePrice,
          gstRate: it.gstRate,
          discountPercent: it.discountPercent,
          returnReason
        }))
      };

      const res = await api.createFullPurchaseBillReturn(payload);
      if (res.success) {
        posSound.playComplete();
        onSuccess && onSuccess(res.return);
        onClose();
      } else {
        setError(res.error || 'Failed to process full purchase return.');
      }
    } catch (err) {
      console.error('Full purchase return error:', err);
      setError(err.message || 'An error occurred while submitting the purchase return.');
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
          className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150"
          style={{ boxShadow: '0 25px 70px -10px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.06)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 px-6 py-4 bg-gradient-to-r from-rose-800 via-rose-700 to-amber-700 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20">
                <Truck className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/20 text-white tracking-wider">
                    Method 1 • Option A
                  </span>
                  <span className="text-[10px] text-rose-200">Supplier Debit Note</span>
                </div>
                <h2 className="text-lg font-black tracking-tight text-white mt-0.5">
                  {getWindowTitle(WINDOW_IDS.FULL_PURCHASE_RETURN)}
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
            {/* Search Purchase Input */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-rose-600" />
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
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:bg-white focus:outline-none focus:border-rose-600 transition"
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
                  className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-md shadow-rose-700/20 flex items-center gap-1.5 shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Lookup Bill</span>
                </button>
              </div>

              {/* Suggestions / Results Dropdown if multiple */}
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
                      className="w-full text-left p-2 hover:bg-rose-50 rounded-lg text-xs flex items-center justify-between transition"
                    >
                      <div>
                        <span className="font-mono font-bold text-slate-800">{p.purchaseInvoiceNumber}</span>
                        {p.supplierInvoiceNumber && (
                          <span className="text-slate-500 ml-2 font-mono">({p.supplierInvoiceNumber})</span>
                        )}
                        <span className="text-slate-700 ml-3">{p.supplierName}</span>
                      </div>
                      <div className="font-mono font-bold text-rose-700">₹{p.totalAmount}</div>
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

            {/* Selected Purchase Bill View */}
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
                    <span className="font-mono font-black text-rose-700 text-base">
                      ₹{Number(selectedPurchase.totalAmount || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="font-extrabold text-xs text-slate-800 flex items-center gap-2">
                      <Package className="w-4 h-4 text-rose-600" />
                      <span>Medicines on Bill & Remaining Eligible Quantities</span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-rose-700">
                      {returnableItems.length} eligible return items
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 text-[10px] font-bold uppercase">
                        <tr>
                          <th className="p-3">Medicine Description</th>
                          <th className="p-3">Batch</th>
                          <th className="p-3">Expiry</th>
                          <th className="p-3 text-center">Purchased</th>
                          <th className="p-3 text-center">Prev. Returned</th>
                          <th className="p-3 text-center text-rose-700 bg-rose-50/50">Return Qty</th>
                          <th className="p-3 text-right">Purchase Rate</th>
                          <th className="p-3 text-right">Taxable</th>
                          <th className="p-3 text-right">GST</th>
                          <th className="p-3 text-right">Total Debit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                        {selectedPurchase.items?.map((it, idx) => {
                          const remQty = it.remainingReturnableQuantity || 0;
                          const isFullyReturned = remQty === 0;

                          const rate = Number(it.purchasePrice || 0);
                          const discPct = Number(it.discountPercent || 0);
                          const gstRate = Number(it.gstRate || 12.0);
                          const gross = rate * remQty;
                          const disc = (gross * discPct) / 100.0;
                          const lineTaxable = gross - disc;
                          const lineTax = (lineTaxable * gstRate) / 100.0;
                          const lineTot = lineTaxable + lineTax;

                          return (
                            <tr
                              key={idx}
                              className={isFullyReturned ? 'bg-slate-50 text-slate-400 opacity-60' : 'hover:bg-rose-50/30'}
                            >
                              <td className="p-3">
                                <div className="font-bold text-slate-900">{it.medicineName}</div>
                                {it.genericName && (
                                  <div className="text-[10px] text-slate-400">{it.genericName}</div>
                                )}
                              </td>
                              <td className="p-3 font-mono text-slate-700">{it.batchNumber}</td>
                              <td className="p-3 font-mono text-slate-600">{it.expiryDate || '-'}</td>
                              <td className="p-3 text-center font-mono">{it.purchasedQuantity}</td>
                              <td className="p-3 text-center font-mono text-amber-700">
                                {it.alreadyReturnedQuantity || 0}
                              </td>
                              <td className="p-3 text-center font-mono font-black text-rose-800 bg-rose-50/50">
                                {remQty}
                              </td>
                              <td className="p-3 text-right font-mono">₹{rate.toFixed(2)}</td>
                              <td className="p-3 text-right font-mono">₹{lineTaxable.toFixed(2)}</td>
                              <td className="p-3 text-right font-mono text-slate-500">{gstRate}%</td>
                              <td className="p-3 text-right font-mono font-extrabold text-slate-900">
                                ₹{lineTot.toFixed(2)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {returnableItems.length === 0 && (
                    <div className="p-6 text-center text-rose-700 font-bold text-xs bg-rose-50">
                      This purchase bill has already been fully returned. No remaining items available.
                    </div>
                  )}
                </div>

                {/* Inspection & Settlement Configurations */}
                {returnableItems.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Inspection Section */}
                    <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 border-b border-slate-100 pb-2">
                        <ClipboardCheck className="w-4 h-4 text-rose-600" />
                        <span>Supplier Return Quality & Packaging Assessment</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                            Physical Condition
                          </label>
                          <select
                            value={physicalCondition}
                            onChange={(e) => setPhysicalCondition(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                          >
                            <option value="INTACT">Intact (Good Condition)</option>
                            <option value="DEFECTIVE">Manufacturing Defect</option>
                            <option value="DAMAGED">Damaged in Transit</option>
                            <option value="LEAKAGE">Leakage / Broken Ampoule</option>
                            <option value="EXPIRED">Expired / Near Expiry</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                            Packaging State
                          </label>
                          <select
                            value={packagingCondition}
                            onChange={(e) => setPackagingCondition(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                          >
                            <option value="ORIGINAL_SEALED">Original Sealed Outer Shipper</option>
                            <option value="OPENED_BOX">Opened Box (Blisters Intact)</option>
                            <option value="DAMAGED_BOX">Crushed / Soiled Packaging</option>
                            <option value="LOOSE_STRIPS">Loose Strips / Units</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                            Inspection Outcome
                          </label>
                          <select
                            value={inspectionResult}
                            onChange={(e) => setInspectionResult(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                          >
                            <option value="APPROVED_FOR_RETURN">Approved for Return to Supplier</option>
                            <option value="PENDING_INSPECTION">Pending Supplier Verification</option>
                            <option value="DEFECTIVE">Defective / Recalled Batch</option>
                            <option value="EXPIRED">Expired Medicine Return</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                            Return Reason
                          </label>
                          <input
                            type="text"
                            value={returnReason}
                            onChange={(e) => setReturnReason(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-rose-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                          Inspection Notes & Auditor Observations
                        </label>
                        <input
                          type="text"
                          value={inspectionNotes}
                          onChange={(e) => setInspectionNotes(e.target.value)}
                          placeholder="e.g., Sealed original cartons verified; awaiting supplier pickup."
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-rose-600"
                        />
                      </div>
                    </div>

                    {/* Settlement & Financial Section */}
                    <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 border-b border-slate-100 pb-2">
                        <CreditCard className="w-4 h-4 text-emerald-600" />
                        <span>Supplier Settlement & Debit Note Accounting</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                            Settlement Method
                          </label>
                          <select
                            value={settlementMethod}
                            onChange={(e) => setSettlementMethod(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                          >
                            <option value="CREDIT_NOTE">Supplier Credit Note</option>
                            <option value="INVOICE_ADJUSTMENT">Adjust Against Supplier Outstanding</option>
                            <option value="SUPPLIER_REFUND">Bank / Cheque Refund</option>
                            <option value="PENDING">Pending Supplier Approval</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                            Settlement Status
                          </label>
                          <select
                            value={settlementStatus}
                            onChange={(e) => setSettlementStatus(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                          >
                            <option value="SETTLED">Settled Immediately</option>
                            <option value="PENDING">Pending Credit Note Receipt</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                            Supplier Credit Note # (Optional)
                          </label>
                          <input
                            type="text"
                            value={creditNoteNumber}
                            onChange={(e) => setCreditNoteNumber(e.target.value)}
                            placeholder="e.g., CN-VEND-1049"
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-rose-600"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                            Transaction Reference
                          </label>
                          <input
                            type="text"
                            value={settlementReference}
                            onChange={(e) => setSettlementReference(e.target.value)}
                            placeholder="e.g., NEFT / Cheque / Gate Pass #"
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-rose-600"
                          />
                        </div>
                      </div>

                      {/* Summary Calculation Box */}
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs font-mono">
                        <div className="flex justify-between text-slate-500 text-[11px]">
                          <span>Total Units Returned:</span>
                          <span className="font-bold text-slate-800">{totals.totalQty} units</span>
                        </div>
                        <div className="flex justify-between text-slate-500 text-[11px]">
                          <span>Taxable Value:</span>
                          <span className="font-bold text-slate-800">₹{totals.taxable.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-slate-500 text-[11px]">
                          <span>Input GST Adjustment:</span>
                          <span className="font-bold text-slate-800">₹{totals.gst.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-sm font-black text-rose-800 pt-1.5 border-t border-slate-200">
                          <span>Total Debit Note Value:</span>
                          <span>₹{totals.grandTotal.toFixed(2)}</span>
                        </div>
                      </div>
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
              {selectedPurchase && returnableItems.length > 0 && (
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 font-mono">Consolidated Return Debit</div>
                  <div className="text-base font-black text-rose-700 font-mono">
                    ₹{totals.grandTotal.toFixed(2)}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || !selectedPurchase || returnableItems.length === 0}
                className="px-6 py-2.5 bg-gradient-to-r from-rose-700 to-rose-800 hover:from-rose-800 hover:to-rose-900 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition shadow-lg shadow-rose-800/20 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>{submitting ? 'Processing Debit Note...' : 'Issue Full Purchase Return'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
