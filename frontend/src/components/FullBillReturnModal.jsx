import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  X,
  Search,
  RotateCcw,
  AlertTriangle,
  Receipt,
  User,
  Calendar,
  CreditCard,
  Building,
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

export default function FullBillReturnModal({ onClose, onSuccess, initialInvoiceNumber = '' }) {
  const [searchQuery, setSearchQuery] = useState(initialInvoiceNumber);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedSale, setSelectedSale] = useState(null);
  const [loadingSale, setLoadingSale] = useState(false);
  const [error, setError] = useState('');

  // Inspection states
  const [physicalCondition, setPhysicalCondition] = useState('INTACT');
  const [packagingCondition, setPackagingCondition] = useState('ORIGINAL_SEALED');
  const [sealCondition, setSealCondition] = useState('INTACT');
  const [inspectionResult, setInspectionResult] = useState('SALEABLE');
  const [inspectionNotes, setInspectionNotes] = useState('');

  // Refund & Settlement
  const [refundMethod, setRefundMethod] = useState('CASH');
  const [refundStatus, setRefundStatus] = useState('REFUNDED');
  const [refundReference, setRefundReference] = useState('');
  const [returnReason, setReturnReason] = useState('Full Bill Return - Unused');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialInvoiceNumber) {
      handleLookup(initialInvoiceNumber);
    }
  }, [initialInvoiceNumber]);

  const handleLookup = async (qToUse) => {
    const q = (typeof qToUse === 'string' ? qToUse : searchQuery).trim();
    if (!q) return;
    setSearching(true);
    setError('');
    setSelectedSale(null);

    try {
      const res = await api.searchOriginalSales(q);
      if (res.success && res.bills && res.bills.length > 0) {
        setSearchResults(res.bills);
        const exact = res.bills.find(
          (b) => b.invoiceNumber?.toLowerCase() === q.toLowerCase() || b.id === q
        );
        if (exact) {
          selectSale(exact);
        } else if (res.bills.length === 1) {
          selectSale(res.bills[0]);
        }
      } else {
        setError('No sales invoice found matching your query.');
        posSound.playWarning();
      }
    } catch (err) {
      setError(err.message || 'Error searching sales bills');
    } finally {
      setSearching(false);
    }
  };

  const selectSale = async (sale) => {
    setLoadingSale(true);
    setError('');
    try {
      const res = await api.getOriginalSale(sale.invoiceNumber || sale.id);
      if (res.success && res.bill) {
        if (!res.bill.hasReturnableItems || res.bill.totalReturnableQuantity <= 0) {
          setError(`All items on Invoice #${res.bill.invoiceNumber} have already been returned.`);
          posSound.playWarning();
          return;
        }
        setSelectedSale(res.bill);
        posSound.playSuccess();
      }
    } catch (err) {
      setError(err.message || 'Failed to load bill details');
    } finally {
      setLoadingSale(false);
    }
  };

  // Compute Full Return totals based strictly on remaining returnable items
  const returnableItems = selectedSale?.items?.filter((it) => it.remainingReturnableQuantity > 0) || [];
  const totalReturnQty = returnableItems.reduce((sum, it) => sum + it.remainingReturnableQuantity, 0);

  let calcGross = 0;
  let calcDiscount = 0;
  let calcTax = 0;
  let calcGrandTotal = 0;

  returnableItems.forEach((it) => {
    const gross = (Number(it.unitPrice) || 0) * it.remainingReturnableQuantity;
    const disc = (gross * (Number(it.discountPercent) || 0)) / 100;
    const taxable = gross - disc;
    const tax = (taxable * (Number(it.gstRate) || 12)) / 100;
    const net = taxable + tax;

    calcGross += gross;
    calcDiscount += disc;
    calcTax += tax;
    calcGrandTotal += net;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSale || returnableItems.length === 0) {
      alert('No returnable medicines found on this invoice.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        returnType: 'FULL_BILL_RETURN',
        originalInvoiceNumber: selectedSale.invoiceNumber,
        returnReason,
        condition: inspectionResult,
        physicalCondition,
        packagingCondition,
        sealCondition,
        inspectionNotes,
        refundMethod,
        refundStatus,
        refundAmount: Number(calcGrandTotal.toFixed(2)),
        refundReference,
        notes,
        items: returnableItems.map((it) => ({
          medicineId: it.medicineId,
          medicineName: it.medicineName,
          batchNumber: it.batchNumber,
          returnQuantity: it.remainingReturnableQuantity,
          condition: inspectionResult,
          physicalCondition,
          packagingCondition,
          sealCondition,
          inspectionResult,
          inspectionNotes,
          returnReason
        }))
      };

      const res = await api.createFullBillReturn(payload);
      if (res.success) {
        posSound.playSuccess();
        alert(`Full Bill Return voucher #${res.return.returnNumber} processed successfully! Refund of ₹${res.return.refundAmount?.toFixed(2)} recorded.`);
        if (onSuccess) onSuccess(res.return);
        onClose();
      }
    } catch (err) {
      alert(`Error processing full bill return: ${err.message || 'Server error'}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 rounded-2xl backdrop-blur-md">
                <RotateCcw className="w-5 h-5 text-blue-200" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>{getWindowTitle(WINDOW_IDS.FULL_BILL_RETURN)}</span>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-400/20 text-blue-200 uppercase tracking-wider border border-blue-300/30">
                    Complete Return
                  </span>
                </h3>
                <p className="text-xs text-blue-200/80">
                  Return all remaining medicines from the invoice with original rates & statutory tax reversal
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
            {/* Step 1: Search Original Bill */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Step 1: Select Original Tax Invoice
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
                    placeholder="Search by Invoice #, Bill #, Customer Name, Mobile, or Barcode..."
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching || !searchQuery.trim()}
                  className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm"
                >
                  {searching ? 'Searching...' : 'Find Invoice'}
                </button>
              </form>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Matched bills selector */}
              {!selectedSale && searchResults.length > 1 && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">
                    Multiple Bills Matched. Click to Select:
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    {searchResults.map((b) => (
                      <div
                        key={b.id || b.invoiceNumber}
                        onClick={() => selectSale(b)}
                        className="p-3 bg-white rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 cursor-pointer transition flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">{b.invoiceNumber}</div>
                          <div className="text-slate-500 text-[11px]">
                            {b.customerName || 'Walk-in'} • {b.saleDate ? new Date(b.saleDate).toLocaleDateString() : '-'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-blue-700">₹{b.grandTotal?.toFixed(2)}</div>
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                              b.hasReturnableItems
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {b.hasReturnableItems ? `${b.totalReturnableQuantity} Returnable` : 'Fully Returned'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Selected Invoice Details & Items Breakdown */}
            {selectedSale && (
              <div className="space-y-5">
                {/* Full Bill Detail Card */}
                <div className="p-4 bg-blue-50/60 rounded-2xl border border-blue-200/80 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Receipt className="w-5 h-5 text-blue-700" />
                      <span className="font-mono font-black text-slate-900 text-base">
                        {selectedSale.invoiceNumber}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold">
                        ORIGINAL TAX INVOICE
                      </span>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] uppercase font-bold text-slate-400">Original Grand Total</div>
                      <div className="text-lg font-mono font-black text-slate-900">
                        ₹{selectedSale.grandTotal?.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-700 border-t border-blue-200/60 pt-3">
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Customer</div>
                      <div className="font-bold text-slate-900">{selectedSale.customerName || 'Walk-in'}</div>
                      <div className="text-[10px] text-slate-500">{selectedSale.customerPhone || 'N/A'}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Bill Date</div>
                      <div>{selectedSale.saleDate ? new Date(selectedSale.saleDate).toLocaleDateString() : '-'}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Payment Mode</div>
                      <div className="font-semibold">{selectedSale.paymentMode || 'CASH'}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Prior Returns</div>
                      <div className="font-mono text-amber-700 font-bold">
                        ₹{Number(selectedSale.previousReturnAmount || 0).toFixed(2)} ({selectedSale.previousReturnedQuantity || 0} units)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Items in Full Return Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <Package className="w-4 h-4 text-blue-600" />
                      <span>Medicines Included in Full Return ({returnableItems.length} items, {totalReturnQty} units)</span>
                    </label>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      Auto-Populated at Remaining Eligible Quantities
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="p-3">Medicine Description</th>
                          <th className="p-3">Batch</th>
                          <th className="p-3 text-center">Billed</th>
                          <th className="p-3 text-center">Prev Ret</th>
                          <th className="p-3 text-center text-blue-700 font-bold">Return Qty</th>
                          <th className="p-3 text-right">Unit Rate</th>
                          <th className="p-3 text-right">Disc %</th>
                          <th className="p-3 text-right">Net Return (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                        {selectedSale.items?.map((it, idx) => {
                          const isEligible = it.remainingReturnableQuantity > 0;
                          const lineGross = (Number(it.unitPrice) || 0) * it.remainingReturnableQuantity;
                          const lineDisc = (lineGross * (Number(it.discountPercent) || 0)) / 100;
                          const lineTaxable = lineGross - lineDisc;
                          const lineTax = (lineTaxable * (Number(it.gstRate) || 12)) / 100;
                          const lineTotal = lineTaxable + lineTax;

                          return (
                            <tr
                              key={idx}
                              className={isEligible ? 'bg-blue-50/40' : 'bg-slate-50/60 opacity-50'}
                            >
                              <td className="p-3">
                                <div className="font-bold text-slate-900">{it.medicineName}</div>
                                <div className="text-[10px] text-slate-400 font-mono">GST: {it.gstRate}%</div>
                              </td>
                              <td className="p-3 font-mono text-[11px]">{it.batchNumber || '-'}</td>
                              <td className="p-3 text-center font-mono">{it.soldQuantity}</td>
                              <td className="p-3 text-center font-mono text-slate-400">
                                {it.alreadyReturnedQuantity || 0}
                              </td>
                              <td className="p-3 text-center font-mono font-bold text-blue-700">
                                {it.remainingReturnableQuantity}
                              </td>
                              <td className="p-3 text-right font-mono">₹{Number(it.unitPrice || 0).toFixed(2)}</td>
                              <td className="p-3 text-right font-mono">{it.discountPercent || 0}%</td>
                              <td className="p-3 text-right font-mono font-bold text-blue-900">
                                ₹{lineTotal.toFixed(2)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Medicine Inspection Section */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-blue-600" />
                    <span>Medicine Inspection & Quality Verification</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Physical Condition</label>
                      <select
                        value={physicalCondition}
                        onChange={(e) => setPhysicalCondition(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl"
                      >
                        <option value="INTACT">Intact (Good Condition)</option>
                        <option value="DAMAGED">Damaged / Broken</option>
                        <option value="LEAKING">Leaking / Melted</option>
                        <option value="DISCOLORED">Discolored / Contaminated</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Packaging Condition</label>
                      <select
                        value={packagingCondition}
                        onChange={(e) => setPackagingCondition(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl"
                      >
                        <option value="ORIGINAL_SEALED">Original Box / Sealed</option>
                        <option value="OPENED_STRIP">Strip Opened / Cut</option>
                        <option value="CRUSHED">Crushed / Torn Packaging</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Safety Seal</label>
                      <select
                        value={sealCondition}
                        onChange={(e) => setSealCondition(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl"
                      >
                        <option value="INTACT">Tamper Seal Intact</option>
                        <option value="BROKEN">Seal Broken / Missing</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Stock Disposition</label>
                      <select
                        value={inspectionResult}
                        onChange={(e) => setInspectionResult(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl font-bold text-blue-800"
                      >
                        <option value="SALEABLE">Saleable (Restock to Inventory)</option>
                        <option value="DAMAGED">Damaged (Move to Damaged Stock)</option>
                        <option value="EXPIRED">Expired (Quarantine Expired)</option>
                        <option value="QUARANTINED">Quarantined (Manager Review)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Refund & Settlement Strip */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-blue-600" />
                    <span>Refund & Settlement Disposition</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Refund Method</label>
                      <select
                        value={refundMethod}
                        onChange={(e) => setRefundMethod(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-blue-800"
                      >
                        <option value="CASH">Cash Refund</option>
                        <option value="UPI">UPI / Instant Online</option>
                        <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                        <option value="CARD">Original Card Reversal</option>
                        <option value="STORE_CREDIT">Store Credit (Khata Ledger)</option>
                        <option value="CREDIT_NOTE">Issue Sales Credit Note</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Transaction Ref / UTR #</label>
                      <input
                        type="text"
                        value={refundReference}
                        onChange={(e) => setRefundReference(e.target.value)}
                        placeholder="Reference / UTR / Cheque..."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Overall Return Reason</label>
                      <select
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-medium"
                      >
                        <option value="Full Bill Return - Unused">Full Bill Return - Unused Medicines</option>
                        <option value="Prescription Changed Completely">Complete Prescription Change</option>
                        <option value="Patient Discharged / Treatment Ended">Treatment Completed / Discharged</option>
                        <option value="Duplicate Billing Error">Duplicate / Cashier Error</option>
                        <option value="Other">Other / Special Approval</option>
                      </select>
                    </div>
                  </div>

                  {/* Summary calculations */}
                  <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap gap-6 text-xs text-slate-600">
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Total Returning:</div>
                        <div className="font-mono font-bold text-slate-900">{totalReturnQty} units</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Gross Subtotal:</div>
                        <div className="font-mono font-bold text-slate-900">₹{calcGross.toFixed(2)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Discount Reversed:</div>
                        <div className="font-mono font-bold text-slate-900">- ₹{calcDiscount.toFixed(2)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase font-bold">GST Reversed:</div>
                        <div className="font-mono font-bold text-slate-900">₹{calcTax.toFixed(2)}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] text-blue-600 uppercase font-black tracking-wider">
                        Full Refund Due:
                      </div>
                      <div className="text-2xl font-mono font-black text-blue-700">
                        ₹{calcGrandTotal.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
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
              disabled={submitting || !selectedSale || returnableItems.length === 0}
              className="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-md shadow-blue-700/20 flex items-center gap-2"
            >
              {submitting ? (
                <span>Processing Full Return...</span>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Execute Full Bill Return (₹{calcGrandTotal.toFixed(2)})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
