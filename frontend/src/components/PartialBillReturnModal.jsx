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
  ClipboardCheck
} from 'lucide-react';
import GlobalModalPortal from './GlobalModalPortal';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function PartialBillReturnModal({ onClose, onSuccess, initialInvoiceNumber = '' }) {
  const [searchQuery, setSearchQuery] = useState(initialInvoiceNumber);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedSale, setSelectedSale] = useState(null);
  const [loadingSale, setLoadingSale] = useState(false);
  const [error, setError] = useState('');

  // Items return state: { [key]: { returnQty, condition, physicalCondition, packagingCondition, sealCondition, returnReason, notes } }
  const [returnItemsState, setReturnItemsState] = useState({});
  const [refundMethod, setRefundMethod] = useState('CASH');
  const [refundStatus, setRefundStatus] = useState('REFUNDED');
  const [refundReference, setRefundReference] = useState('');
  const [overallReason, setOverallReason] = useState('Customer Return');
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
    setReturnItemsState({});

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

        const initialMap = {};
        res.bill.items.forEach((it) => {
          const key = `${it.medicineId}__${it.batchNumber}`;
          initialMap[key] = {
            medicineId: it.medicineId,
            medicineName: it.medicineName,
            genericName: it.genericName,
            batchNumber: it.batchNumber,
            batchId: it.batchId,
            expiryDate: it.expiryDate,
            soldQuantity: it.soldQuantity,
            alreadyReturnedQuantity: it.alreadyReturnedQuantity,
            remainingReturnableQuantity: it.remainingReturnableQuantity,
            returnQuantity: 0,
            unitPrice: it.unitPrice,
            mrp: it.mrp,
            discountPercent: it.discountPercent,
            gstRate: it.gstRate,
            condition: 'SALEABLE',
            physicalCondition: 'INTACT',
            packagingCondition: 'ORIGINAL_SEALED',
            sealCondition: 'INTACT',
            inspectionResult: 'SALEABLE',
            inspectionNotes: '',
            returnReason: 'Customer Return'
          };
        });
        setReturnItemsState(initialMap);
        posSound.playSuccess();
      }
    } catch (err) {
      setError(err.message || 'Failed to load bill details');
    } finally {
      setLoadingSale(false);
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

  const clearAllReturnable = () => {
    setReturnItemsState((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        next[k] = {
          ...next[k],
          returnQuantity: 0
        };
      });
      return next;
    });
  };

  const activeReturnItems = Object.values(returnItemsState).filter((i) => i.returnQuantity > 0);
  const totalReturnQty = activeReturnItems.reduce((sum, i) => sum + i.returnQuantity, 0);

  let calcGross = 0;
  let calcDiscount = 0;
  let calcTax = 0;
  let calcGrandTotal = 0;

  activeReturnItems.forEach((it) => {
    const gross = (Number(it.unitPrice) || 0) * it.returnQuantity;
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
    if (!selectedSale || activeReturnItems.length === 0) {
      alert('Please select at least one medicine item with a return quantity > 0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        returnType: 'PARTIAL_BILL_RETURN',
        originalInvoiceNumber: selectedSale.invoiceNumber,
        returnReason: overallReason,
        refundMethod,
        refundStatus,
        refundAmount: Number(calcGrandTotal.toFixed(2)),
        refundReference,
        notes,
        items: activeReturnItems.map((i) => ({
          medicineId: i.medicineId,
          medicineName: i.medicineName,
          genericName: i.genericName,
          batchNumber: i.batchNumber,
          returnQuantity: i.returnQuantity,
          unitPrice: i.unitPrice,
          discountPercent: i.discountPercent,
          gstRate: i.gstRate,
          condition: i.condition,
          physicalCondition: i.physicalCondition,
          packagingCondition: i.packagingCondition,
          sealCondition: i.sealCondition,
          inspectionResult: i.inspectionResult || i.condition,
          inspectionNotes: i.inspectionNotes,
          returnReason: i.returnReason || overallReason
        }))
      };

      const res = await api.createPartialBillReturn(payload);
      if (res.success) {
        posSound.playSuccess();
        alert(`Partial Return Voucher #${res.return.returnNumber} created successfully! Refund of ₹${res.return.refundAmount?.toFixed(2)} recorded.`);
        if (onSuccess) onSuccess(res.return);
        onClose();
      }
    } catch (err) {
      alert(`Error processing partial return: ${err.message || 'Server error'}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 bg-gradient-to-r from-purple-700 via-indigo-700 to-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 rounded-2xl backdrop-blur-md">
                <RotateCcw className="w-5 h-5 text-purple-200" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>{getWindowTitle(WINDOW_IDS.PARTIAL_BILL_RETURN)}</span>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-400/20 text-purple-200 uppercase tracking-wider border border-purple-300/30">
                    Selective Return
                  </span>
                </h3>
                <p className="text-xs text-purple-200/80">
                  Select individual medicines & specific quantities from original invoice with historical rates preserved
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
                Step 1: Look up Original Sales Invoice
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
                    placeholder="Search by Invoice #, Customer Name, Mobile, Doctor, or Barcode..."
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching || !searchQuery.trim()}
                  className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm"
                >
                  {searching ? 'Searching...' : 'Find Bill'}
                </button>
              </form>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Multiple matched bills picker */}
              {!selectedSale && searchResults.length > 1 && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">
                    Select One of Matched Invoices:
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    {searchResults.map((b) => (
                      <div
                        key={b.id || b.invoiceNumber}
                        onClick={() => selectSale(b)}
                        className="p-3 bg-white rounded-xl border border-slate-200 hover:border-purple-500 hover:bg-purple-50/50 cursor-pointer transition flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">{b.invoiceNumber}</div>
                          <div className="text-slate-500 text-[11px]">
                            {b.customerName || 'Walk-in'} • {b.saleDate ? new Date(b.saleDate).toLocaleDateString() : '-'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-purple-700">₹{b.grandTotal?.toFixed(2)}</div>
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

            {/* Step 2: Selected Bill Information & Line Items with Multi-Select */}
            {selectedSale && (
              <div className="space-y-4">
                {/* Invoice Summary Card */}
                <div className="p-4 bg-purple-50/60 rounded-2xl border border-purple-200/80 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-purple-700" />
                      <span className="font-mono font-black text-slate-900 text-sm">
                        {selectedSale.invoiceNumber}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold">
                        ORIGINAL TAX INVOICE
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                      <span>Patient: <b>{selectedSale.customerName || 'Walk-in'}</b> ({selectedSale.customerPhone || 'N/A'})</span>
                      {selectedSale.doctorName && <span>Doctor: <b>{selectedSale.doctorName}</b></span>}
                      <span>Date: {selectedSale.saleDate ? new Date(selectedSale.saleDate).toLocaleDateString() : '-'}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Original Total Billed</div>
                    <div className="text-base font-mono font-black text-slate-900">
                      ₹{selectedSale.grandTotal?.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Items Selection Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <Package className="w-4 h-4 text-purple-600" />
                      <span>Step 2: Select Medicines & Specify Quantities</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={selectAllReturnable}
                        className="text-[11px] font-bold text-purple-700 hover:text-purple-800 hover:underline"
                      >
                        Select All Returnable
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={clearAllReturnable}
                        className="text-[11px] font-bold text-slate-500 hover:text-slate-700 hover:underline"
                      >
                        Reset Qty
                      </button>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <div className="overflow-x-auto max-h-72">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] sticky top-0 backdrop-blur-md">
                          <tr>
                            <th className="p-3">Medicine Description</th>
                            <th className="p-3">Batch</th>
                            <th className="p-3 text-center">Billed</th>
                            <th className="p-3 text-center">Prev Ret</th>
                            <th className="p-3 text-center text-purple-800 font-bold">Eligible</th>
                            <th className="p-3 text-center w-28">Return Qty</th>
                            <th className="p-3 w-36">Disposition</th>
                            <th className="p-3 text-right">Net Return (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                          {selectedSale.items?.map((it) => {
                            const key = `${it.medicineId}__${it.batchNumber}`;
                            const rowState = returnItemsState[key] || {};
                            const isReturning = (rowState.returnQuantity || 0) > 0;
                            const isExhausted = it.remainingReturnableQuantity <= 0;

                            const lineGross = (Number(it.unitPrice) || 0) * (rowState.returnQuantity || 0);
                            const lineDisc = (lineGross * (Number(it.discountPercent) || 0)) / 100;
                            const lineTaxable = lineGross - lineDisc;
                            const lineTax = (lineTaxable * (Number(it.gstRate) || 12)) / 100;
                            const lineTotal = lineTaxable + lineTax;

                            return (
                              <tr
                                key={key}
                                className={`transition ${
                                  isReturning
                                    ? 'bg-purple-50/70 font-semibold text-slate-900'
                                    : isExhausted
                                    ? 'bg-slate-50/50 opacity-60'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="p-3">
                                  <div className="font-bold text-slate-900">{it.medicineName}</div>
                                  <div className="text-[10px] text-slate-400 font-mono">
                                    Rate: ₹{Number(it.unitPrice || 0).toFixed(2)} • Disc: {it.discountPercent || 0}% • GST: {it.gstRate}%
                                  </div>
                                </td>
                                <td className="p-3 font-mono text-[11px]">{it.batchNumber || '-'}</td>
                                <td className="p-3 text-center font-mono">{it.soldQuantity}</td>
                                <td className="p-3 text-center font-mono text-slate-400">
                                  {it.alreadyReturnedQuantity || 0}
                                </td>
                                <td className="p-3 text-center font-mono font-bold text-purple-700">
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
                                    className="w-20 px-2 py-1.5 text-center font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-purple-600 disabled:bg-slate-100 disabled:text-slate-400"
                                  />
                                </td>
                                <td className="p-3">
                                  <select
                                    disabled={!isReturning}
                                    value={rowState.condition || 'SALEABLE'}
                                    onChange={(e) => updateItemField(key, 'condition', e.target.value)}
                                    className="w-full px-2 py-1.5 text-[11px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-purple-600 disabled:bg-slate-100 disabled:text-slate-400 font-medium"
                                  >
                                    <option value="SALEABLE">Saleable (Restock)</option>
                                    <option value="DAMAGED">Damaged / Broken</option>
                                    <option value="EXPIRED">Expired Batch</option>
                                    <option value="QUARANTINED">Quarantined</option>
                                  </select>
                                </td>
                                <td className="p-3 text-right font-mono font-bold text-purple-900">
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

                {/* Step 3: Refund & Settlement Options */}
                {activeReturnItems.length > 0 && (
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-purple-600" />
                      <span>Step 3: Settlement & Refund Disposition</span>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Return Reason</label>
                        <select
                          value={overallReason}
                          onChange={(e) => setOverallReason(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-medium focus:outline-none focus:border-purple-600"
                        >
                          <option value="Customer Return">Customer Return (Not Needed)</option>
                          <option value="Doctor Changed Prescription">Doctor Changed Prescription</option>
                          <option value="Dispensing Error (Wrong Item)">Dispensing / Cashier Error</option>
                          <option value="Damaged / Leaking Package">Damaged / Broken Seal</option>
                          <option value="Adverse Reaction">Adverse Reaction / Allergy</option>
                          <option value="Near Expiry Batch">Near Expiry / Expired</option>
                          <option value="Other">Other Reason</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Refund Method</label>
                        <select
                          value={refundMethod}
                          onChange={(e) => setRefundMethod(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-purple-800 focus:outline-none focus:border-purple-600"
                        >
                          <option value="CASH">Cash Refund</option>
                          <option value="UPI">UPI / Instant Transfer</option>
                          <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                          <option value="CARD">Original Card Reversal</option>
                          <option value="STORE_CREDIT">Store Credit (Khata Ledger)</option>
                          <option value="CREDIT_NOTE">Issue Sales Credit Note</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Reference / UTR #</label>
                        <input
                          type="text"
                          value={refundReference}
                          onChange={(e) => setRefundReference(e.target.value)}
                          placeholder="UTR / Receipt #..."
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-xs focus:outline-none focus:border-purple-600"
                        />
                      </div>
                    </div>

                    {/* Financial Summary Strip */}
                    <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap gap-6 text-xs text-slate-600">
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Selected Items:</div>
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
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Tax Reversed:</div>
                          <div className="font-mono font-bold text-slate-900">₹{calcTax.toFixed(2)}</div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[10px] text-purple-600 uppercase font-black tracking-wider">
                          Partial Refund Due:
                        </div>
                        <div className="text-2xl font-mono font-black text-purple-700">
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
              disabled={submitting || !selectedSale || activeReturnItems.length === 0}
              className="px-6 py-2.5 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-md shadow-purple-700/20 flex items-center gap-2"
            >
              {submitting ? (
                <span>Processing Partial Return...</span>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Execute Partial Return (₹{calcGrandTotal.toFixed(2)})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
