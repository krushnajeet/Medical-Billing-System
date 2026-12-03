import React, { useState } from 'react';
import { api } from '../api';
import {
  X,
  RotateCcw,
  Printer,
  Download,
  AlertTriangle,
  Receipt,
  User,
  Calendar,
  CreditCard,
  FileText,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Ban,
  Check,
  XCircle,
  ClipboardCheck
} from 'lucide-react';
import GlobalModalPortal from './GlobalModalPortal';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function SalesReturnDetailModal({ returnData, onClose, onRefresh }) {
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Approval state
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectPrompt, setShowRejectPrompt] = useState(false);

  if (!returnData) return null;

  const isCancelled = returnData.status === 'CANCELLED';
  const isPendingApproval = returnData.approvalStatus === 'PENDING_APPROVAL';
  const isRejected = returnData.approvalStatus === 'REJECTED';
  const isUnverified = !returnData.isOriginalInvoiceVerified || returnData.originalInvoiceNumber?.includes('UNVERIFIED');

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const url = api.getSalesReturnVoucherPdfUrl(returnData.returnNumber || returnData.id);
      await api.downloadFile(url, `${returnData.returnNumber || 'sales-return'}.pdf`, true);
    } catch (err) {
      alert(err.message || 'Failed to open Sales Return Voucher PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleApproveReturn = async () => {
    setApproving(true);
    try {
      const res = await api.approveSalesReturn(returnData.returnNumber || returnData.id, 'Manager Approved & Verified');
      if (res.success) {
        posSound.playSuccess();
        alert(`Sales return #${returnData.returnNumber} has been approved and saleable items added to inventory.`);
        if (onRefresh) onRefresh();
        onClose();
      }
    } catch (err) {
      alert(`Approval error: ${err.message || 'Server error'}`);
    } finally {
      setApproving(false);
    }
  };

  const handleRejectReturn = async () => {
    if (!rejectReason.trim()) {
      alert('Please provide a reason for rejecting this return.');
      return;
    }

    setRejecting(true);
    try {
      const res = await api.rejectSalesReturn(returnData.returnNumber || returnData.id, rejectReason.trim());
      if (res.success) {
        posSound.playWarning();
        alert(`Sales return #${returnData.returnNumber} rejected.`);
        if (onRefresh) onRefresh();
        onClose();
      }
    } catch (err) {
      alert(`Rejection error: ${err.message || 'Server error'}`);
    } finally {
      setRejecting(false);
    }
  };

  const handleCancelReturn = async () => {
    if (!cancelReason.trim()) {
      alert('Please enter a cancellation reason.');
      return;
    }

    setCancelling(true);
    try {
      const res = await api.cancelSalesReturn(returnData.returnNumber || returnData.id, cancelReason.trim());
      if (res.success) {
        posSound.playWarning();
        alert(`Sales return #${returnData.returnNumber} was cancelled and inventory reversed.`);
        if (onRefresh) onRefresh();
        onClose();
      }
    } catch (err) {
      alert(`Error cancelling return: ${err.message || 'Server error'}`);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 bg-gradient-to-r from-purple-800 via-indigo-900 to-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 rounded-2xl backdrop-blur-md">
                <Receipt className="w-5 h-5 text-purple-200" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black tracking-tight text-white font-mono">
                    {returnData.returnNumber}
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-white uppercase tracking-wider">
                    {returnData.returnType?.replace(/_/g, ' ') || 'SALES RETURN'}
                  </span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      isCancelled || isRejected
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                        : isPendingApproval
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                        : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                    }`}
                  >
                    {isPendingApproval ? 'PENDING APPROVAL' : returnData.status}
                  </span>
                </div>
                <p className="text-xs text-purple-200/80">
                  {getWindowTitle(WINDOW_IDS.SALES_RETURN_DETAILS)} — Voucher &amp; Statutory Credit Note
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
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {/* Unverified Notice */}
            {isUnverified && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-2xl text-amber-900 text-xs flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <b>Separate Medicine Return (No Original Bill Provided):</b> Processed under manual inspection.
                </span>
              </div>
            )}

            {/* Cancellation Notice */}
            {isCancelled && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs space-y-1">
                <div className="flex items-center gap-2 font-bold text-rose-900">
                  <Ban className="w-4 h-4 text-rose-600" />
                  <span>This Sales Return Has Been Cancelled / Voided</span>
                </div>
                <div>Reason: {returnData.cancelledReason || 'Voided by Administrator'}</div>
                <div className="text-[10px] text-rose-500">
                  Cancelled At: {returnData.cancelledAt ? new Date(returnData.cancelledAt).toLocaleString() : '-'}
                </div>
              </div>
            )}

            {/* Pending Approval Action Card */}
            {isPendingApproval && (
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-amber-950">
                    <ShieldCheck className="w-4 h-4 text-amber-700" />
                    <span>Manager Authorization Required to Finalize Stock & Refund</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={approving}
                      onClick={handleApproveReturn}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1 shadow-sm"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{approving ? 'Approving...' : 'Approve & Restock'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRejectPrompt(true)}
                      className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1 shadow-sm"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>

                {showRejectPrompt && (
                  <div className="pt-2 border-t border-amber-200 space-y-2">
                    <input
                      type="text"
                      required
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Enter rejection reason..."
                      className="w-full px-3 py-1.5 bg-white border border-rose-300 rounded-lg text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRejectPrompt(false)}
                        className="px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-md"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={rejecting || !rejectReason.trim()}
                        onClick={handleRejectReturn}
                        className="px-3 py-1 bg-rose-700 text-white font-bold text-xs rounded-md"
                      >
                        {rejecting ? 'Rejecting...' : 'Confirm Rejection'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Original Invoice</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5 truncate">
                  {returnData.originalInvoiceNumber || '-'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Return Date</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {returnData.returnDate || '-'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Customer / Patient</div>
                <div className="font-bold text-slate-900 mt-0.5 truncate">
                  {returnData.customerName || 'Walk-in'}
                </div>
                <div className="text-[10px] text-slate-400">{returnData.customerMobile || '-'}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Refund Method</div>
                <div className="font-bold text-purple-700 mt-0.5">
                  {returnData.refundMethod}
                </div>
                <div className="text-[10px] text-slate-500 font-bold">
                  Status: {returnData.refundStatus}
                </div>
              </div>
            </div>

            {/* Returned Items with Inspection Results */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-purple-600" />
                <span>Returned Medicines & Quality Inspection</span>
              </h4>
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Medicine Description</th>
                      <th className="p-3">Batch</th>
                      <th className="p-3 text-center">Ret Qty</th>
                      <th className="p-3 text-right">Unit Rate</th>
                      <th className="p-3">Seal / Packaging</th>
                      <th className="p-3">Inspection Result</th>
                      <th className="p-3 text-right">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {returnData.items?.map((it, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{it.medicineName}</div>
                          {it.returnReason && (
                            <div className="text-[10px] text-slate-400">{it.returnReason}</div>
                          )}
                        </td>
                        <td className="p-3 font-mono text-[11px]">{it.batchNumber || '-'}</td>
                        <td className="p-3 text-center font-mono font-bold text-purple-700">
                          {it.returnQuantity || it.quantity}
                        </td>
                        <td className="p-3 text-right font-mono">₹{Number(it.unitPrice || 0).toFixed(2)}</td>
                        <td className="p-3 text-[10px] text-slate-600">
                          <div>Seal: {it.sealCondition || 'INTACT'}</div>
                          <div className="text-slate-400">{it.packagingCondition || 'SEALED'}</div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              (it.inspectionResult || it.condition) === 'SALEABLE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {it.inspectionResult || it.condition || 'SALEABLE'}
                          </span>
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

            {/* Financial Summary */}
            <div className="p-4 bg-purple-50/70 border border-purple-200/80 rounded-2xl flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 text-xs text-slate-600">
                <div>
                  Return Reason: <b>{returnData.returnReason || 'Customer Return'}</b>
                </div>
                <div>
                  Authorized / Inspected By: <b>{returnData.approvedBy || returnData.authorizedBy || 'Administrator'}</b>
                </div>
                {returnData.verificationNotes && (
                  <div>Verification Notes: {returnData.verificationNotes}</div>
                )}
                {returnData.refundReference && (
                  <div className="font-mono">Ref: {returnData.refundReference}</div>
                )}
              </div>

              <div className="text-right">
                <div className="text-[10px] text-purple-600 font-bold uppercase">Total Refund Amount</div>
                <div className="text-2xl font-mono font-black text-purple-900">
                  ₹{Number(returnData.totalReturnAmount || returnData.refundAmount || 0).toFixed(2)}
                </div>
              </div>
            </div>

            {/* Cancel Return Prompt */}
            {showCancelPrompt && !isCancelled && (
              <div className="p-4 bg-rose-50 border border-rose-300 rounded-2xl space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Are you sure you want to cancel and reverse this sales return?</span>
                </div>
                <p className="text-[11px] text-rose-700">
                  Cancelling this return will decrement any restocked inventory and reverse patient khata credits.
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
            <div>
              {!isCancelled && !showCancelPrompt && (
                <button
                  type="button"
                  onClick={() => setShowCancelPrompt(true)}
                  className="px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl transition flex items-center gap-1.5"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel Return & Reverse</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl transition shadow-sm flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Print / Download Voucher PDF</span>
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
