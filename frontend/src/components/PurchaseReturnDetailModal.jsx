import React, { useState } from 'react';
import { api } from '../api';
import {
  X,
  Truck,
  Printer,
  Download,
  AlertTriangle,
  Receipt,
  Building,
  Calendar,
  CreditCard,
  Ban,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Check,
  Package
} from 'lucide-react';
import GlobalModalPortal from './GlobalModalPortal';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function PurchaseReturnDetailModal({ returnData, onClose, onRefresh }) {
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Settlement Form
  const [showSettleBox, setShowSettleBox] = useState(false);
  const [settleCreditNote, setSettleCreditNote] = useState(returnData?.creditNoteNumber || '');
  const [settleMethod, setSettleMethod] = useState(returnData?.settlementMethod || 'CREDIT_NOTE');
  const [settleStatus, setSettleStatus] = useState(returnData?.settlementStatus || 'SETTLED');
  const [settleRef, setSettleRef] = useState(returnData?.settlementReference || '');
  const [settling, setSettling] = useState(false);

  // Approval Form
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  if (!returnData) return null;

  const isCancelled = returnData.status === 'CANCELLED' || returnData.approvalStatus === 'REJECTED';
  const isPendingApproval = returnData.approvalStatus === 'PENDING_APPROVAL';
  const isOptionA = returnData.returnType === 'FULL_PURCHASE_BILL_RETURN';
  const isOptionC = returnData.returnType === 'SEPARATE_SUPPLIER_RETURN';
  const isUnverified = isOptionC && !returnData.isOriginalPurchaseVerified;

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const url = api.getPurchaseReturnDebitNotePdfUrl(returnData.returnNumber || returnData.id);
      await api.downloadFile(url, `${returnData.returnNumber || 'purchase-return'}.pdf`, true);
    } catch (err) {
      alert(err.message || 'Failed to open Purchase Return Debit Note PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleApprove = async () => {
    setApproving(true);
    try {
      const res = await api.approvePurchaseReturn(returnData.returnNumber || returnData.id, "Manager Verified and Approved");
      if (res.success) {
        posSound.playComplete();
        alert(`Supplier return #${returnData.returnNumber} has been approved. Stock updated.`);
        if (onRefresh) onRefresh();
        onClose();
      }
    } catch (err) {
      alert(`Approval error: ${err.message || 'Server error'}`);
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      alert('Please enter a rejection reason.');
      return;
    }
    setRejecting(true);
    try {
      const res = await api.rejectPurchaseReturn(returnData.returnNumber || returnData.id, rejectReason.trim());
      if (res.success) {
        posSound.playWarning();
        alert(`Supplier return #${returnData.returnNumber} has been rejected.`);
        if (onRefresh) onRefresh();
        onClose();
      }
    } catch (err) {
      alert(`Rejection error: ${err.message || 'Server error'}`);
    } finally {
      setRejecting(false);
    }
  };

  const handleSettle = async (e) => {
    e.preventDefault();
    setSettling(true);
    try {
      const res = await api.settlePurchaseReturn(returnData.returnNumber || returnData.id, {
        creditNoteNumber: settleCreditNote.trim(),
        settlementMethod: settleMethod,
        settlementStatus: settleStatus,
        settlementReference: settleRef.trim()
      });
      if (res.success) {
        posSound.playComplete();
        alert('Settlement status recorded successfully.');
        if (onRefresh) onRefresh();
        onClose();
      }
    } catch (err) {
      alert(`Settlement error: ${err.message || 'Server error'}`);
    } finally {
      setSettling(false);
    }
  };

  const handleCancelReturn = async () => {
    if (!cancelReason.trim()) {
      alert('Please enter a cancellation reason.');
      return;
    }

    setCancelling(true);
    try {
      const res = await api.cancelPurchaseReturnV2(returnData.returnNumber || returnData.id, cancelReason.trim());
      if (res.success) {
        posSound.playWarning();
        alert(`Purchase return #${returnData.returnNumber} was cancelled and inventory restored.`);
        if (onRefresh) onRefresh();
        onClose();
      }
    } catch (err) {
      alert(`Error cancelling purchase return: ${err.message || 'Server error'}`);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 bg-gradient-to-r from-rose-800 via-rose-700 to-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 rounded-2xl backdrop-blur-md">
                <Truck className="w-5 h-5 text-rose-200" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black tracking-tight text-white font-mono">
                    {returnData.returnNumber}
                  </h3>

                  {isOptionA && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30">
                      Option A • Full Bill
                    </span>
                  )}
                  {!isOptionA && !isOptionC && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                      Option B • Partial Bill
                    </span>
                  )}
                  {isOptionC && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30">
                      Option C • Separate (No Bill)
                    </span>
                  )}

                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      isCancelled
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                        : isPendingApproval
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                        : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                    }`}
                  >
                    {returnData.approvalStatus || returnData.status}
                  </span>
                </div>
                <p className="text-xs text-rose-200/80">
                  {getWindowTitle(WINDOW_IDS.SUPPLIER_RETURN_DETAILS)} — Vendor Debit Note &amp; Return Voucher Details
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
          <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50/50">
            {/* Unverified Alert Banner */}
            {isUnverified && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-900 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <div className="font-extrabold">Unverified Supplier Return (No Original Bill)</div>
                    <div className="text-[11px] opacity-80">
                      {returnData.verificationNotes || 'No matching past purchase bill was found in historical records.'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Pending Manager Approval Action Box */}
            {isPendingApproval && !isCancelled && (
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-300 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                  <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
                  <span>Pending Store Manager Review & Quality Authorization</span>
                </div>
                <p className="text-xs text-amber-800 leading-tight">
                  This return requires managerial verification before stock is decremented and debit note is settled.
                </p>

                <div className="flex gap-2 justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setShowRejectBox(true)}
                    className="px-4 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Reject Return</span>
                  </button>
                  <button
                    type="button"
                    disabled={approving}
                    onClick={handleApprove}
                    className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{approving ? 'Approving...' : 'Approve & Decrement Stock'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Rejection Prompt */}
            {showRejectBox && (
              <div className="p-4 bg-rose-50 border border-rose-300 rounded-2xl space-y-2">
                <label className="text-xs font-bold text-rose-900">Rejection Reason</label>
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g., Supplier rejected return due to expired shelf life window."
                  className="w-full px-3 py-2 bg-white border border-rose-300 rounded-xl text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRejectBox(false)}
                    className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    disabled={rejecting || !rejectReason.trim()}
                    onClick={handleReject}
                    className="px-4 py-1 bg-rose-700 text-white rounded-lg text-xs font-bold"
                  >
                    {rejecting ? 'Rejecting...' : 'Confirm Rejection'}
                  </button>
                </div>
              </div>
            )}

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-white rounded-2xl border border-slate-200 text-xs shadow-sm">
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Original GRN</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">
                  {returnData.purchaseInvoiceNumber || '-'}
                </div>
                {returnData.supplierInvoiceNumber && (
                  <div className="text-[10px] text-slate-400 font-mono">
                    Supp Bill: {returnData.supplierInvoiceNumber}
                  </div>
                )}
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Return Date</div>
                <div className="font-medium text-slate-900 mt-0.5 font-mono">
                  {returnData.returnDate || '-'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Supplier / Vendor</div>
                <div className="font-bold text-slate-900 mt-0.5 truncate">
                  {returnData.supplierName || 'Distributor'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Settlement Mode</div>
                <div className="font-bold text-rose-700 mt-0.5">
                  {returnData.settlementMethod}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                      returnData.settlementStatus === 'SETTLED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {returnData.settlementStatus}
                  </span>
                  {returnData.creditNoteNumber && (
                    <span className="text-[10px] text-slate-400 font-mono truncate">
                      {returnData.creditNoteNumber}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Items Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Returned Medicine Items ({returnData.items?.length || 0} items)
                </h4>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Medicine Description</th>
                      <th className="p-3">Batch</th>
                      <th className="p-3 text-center">Qty Returned</th>
                      <th className="p-3 text-right">Purchase Rate</th>
                      <th className="p-3 text-right">GST %</th>
                      <th className="p-3">Reason</th>
                      <th className="p-3 text-right">Debit Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {returnData.items?.map((it, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{it.medicineName}</td>
                        <td className="p-3 font-mono text-[11px]">{it.batchNumber || '-'}</td>
                        <td className="p-3 text-center font-mono font-bold text-rose-700">
                          {it.returnQuantity || it.quantity}
                        </td>
                        <td className="p-3 text-right font-mono">₹{Number(it.purchasePrice || 0).toFixed(2)}</td>
                        <td className="p-3 text-right font-mono text-slate-500">{it.gstRate || 12}%</td>
                        <td className="p-3 text-slate-600 text-[11px]">
                          {it.returnReason || returnData.returnReason}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-slate-900">
                          ₹{Number(it.returnAmount || it.totalAmount || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial Summary Box */}
            <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 text-xs text-slate-600">
                <div>
                  Authorized Signatory: <b>{returnData.authorizedBy || 'Store Manager'}</b>
                </div>
                {returnData.approvedBy && (
                  <div className="text-emerald-700">
                    Approved By: <b>{returnData.approvedBy}</b> on {returnData.approvedAt?.slice(0, 10)}
                  </div>
                )}
                {returnData.notes && <div>Remarks: {returnData.notes}</div>}
              </div>

              <div className="text-right">
                <div className="text-[10px] text-rose-600 font-bold uppercase">Total Debit Note Amount</div>
                <div className="text-2xl font-mono font-black text-rose-900">
                  ₹{Number(returnData.totalReturnAmount || 0).toFixed(2)}
                </div>
              </div>
            </div>

            {/* Record Settlement Drawer / Section */}
            {showSettleBox && (
              <form onSubmit={handleSettle} className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-3 text-xs">
                <div className="font-extrabold text-emerald-900 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>Record Supplier Settlement & Credit Note</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Credit Note Number
                    </label>
                    <input
                      type="text"
                      value={settleCreditNote}
                      onChange={(e) => setSettleCreditNote(e.target.value)}
                      placeholder="e.g., CN-SUPP-1002"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Settlement Method
                    </label>
                    <select
                      value={settleMethod}
                      onChange={(e) => setSettleMethod(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-emerald-600"
                    >
                      <option value="CREDIT_NOTE">Supplier Credit Note</option>
                      <option value="INVOICE_ADJUSTMENT">Adjust Against Supplier Outstanding</option>
                      <option value="SUPPLIER_REFUND">Bank / Cheque Refund</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Payment / Reference #
                    </label>
                    <input
                      type="text"
                      value={settleRef}
                      onChange={(e) => setSettleRef(e.target.value)}
                      placeholder="e.g., Bank Ref / UTR #"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowSettleBox(false)}
                    className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-lg"
                  >
                    Dismiss
                  </button>
                  <button
                    type="submit"
                    disabled={settling}
                    className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-lg transition"
                  >
                    {settling ? 'Updating...' : 'Save Settlement'}
                  </button>
                </div>
              </form>
            )}

            {/* Cancel Debit Note Prompt */}
            {showCancelPrompt && !isCancelled && (
              <div className="p-4 bg-rose-50 border border-rose-300 rounded-2xl space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Are you sure you want to cancel and reverse this debit note?</span>
                </div>
                <p className="text-[11px] text-rose-700">
                  Cancelling this debit note will restore the returned medicines to inventory and reverse supplier balance adjustments.
                </p>
                <input
                  type="text"
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Enter mandatory cancellation reason..."
                  className="w-full px-3 py-2 bg-white border border-rose-300 rounded-xl text-xs focus:outline-none focus:border-rose-600"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCancelPrompt(false)}
                    className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-lg"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    disabled={cancelling || !cancelReason.trim()}
                    onClick={handleCancelReturn}
                    className="px-4 py-1.5 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition"
                  >
                    {cancelling ? 'Reversing...' : 'Confirm Cancellation'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              {!isCancelled && !showCancelPrompt && (
                <button
                  type="button"
                  onClick={() => setShowCancelPrompt(true)}
                  className="px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl transition flex items-center gap-1.5"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel Debit Note</span>
                </button>
              )}

              {!isCancelled && !showSettleBox && (
                <button
                  type="button"
                  onClick={() => setShowSettleBox(true)}
                  className="px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 border border-emerald-300 rounded-xl transition flex items-center gap-1.5"
                >
                  <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Update Settlement</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl transition shadow-sm flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Print / Download Debit Note PDF</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
