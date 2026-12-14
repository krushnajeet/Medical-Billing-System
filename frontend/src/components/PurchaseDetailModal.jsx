import React, { useState, useEffect } from 'react';
import {
  Truck,
  Building2,
  Calendar,
  FileText,
  DollarSign,
  Download,
  Printer,
  X,
  CreditCard,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Paperclip,
  Pill,
  ShieldCheck,
  Layers,
  IndianRupee
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function PurchaseDetailModal({
  isOpen,
  onClose,
  purchaseId,
  onRecordPayment,
  onCreateReturn,
  onPurchaseUpdated
}) {
  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('items'); // 'items' | 'payments' | 'returns' | 'attachments'

  const loadDetails = async () => {
    if (!purchaseId) return;
    try {
      setLoading(true);
      const res = await api.getPurchase(purchaseId);
      if (res.success) {
        setPurchase(res.purchase);
      }
    } catch (err) {
      console.error('Failed to load purchase details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !purchaseId) return;
    loadDetails();
  }, [isOpen, purchaseId]);

  const handleCancelBill = async () => {
    if (!purchase) return;
    const reason = window.prompt(
      `Are you sure you want to cancel Purchase Bill #${purchase.purchaseInvoiceNumber}?\n\nThis will REVERSE all medicine batch stock increments and deduct from the supplier ledger.\n\nEnter cancellation reason:`,
      'Incorrect billing / goods rejected'
    );
    if (reason === null) return;

    try {
      const res = await api.cancelPurchase(purchase.id || purchase.purchaseInvoiceNumber, reason);
      if (res.success) {
        posSound.playSuccess();
        alert(res.message || 'Purchase cancelled successfully.');
        loadDetails();
        if (onPurchaseUpdated) onPurchaseUpdated();
      }
    } catch (err) {
      alert(`Error cancelling purchase: ${err.message || 'Server error'}`);
    }
  };

  const handleDownloadPDF = async () => {
    if (!purchase) return;
    const pid = purchase.id || purchase.purchaseInvoiceNumber;
    try {
      await api.downloadFile(`/api/purchases/${pid}/pdf`, `purchase_${pid}.pdf`, false);
    } catch (err) {
      alert('Failed to download PDF: ' + err.message);
    }
  };

  const handleOpenPdfInTab = async () => {
    if (!purchase) return;
    const pid = purchase.id || purchase.purchaseInvoiceNumber;
    try {
      await api.downloadFile(`/api/purchases/${pid}/pdf`, `purchase_${pid}.pdf`, true);
    } catch (err) {
      alert('Failed to open PDF: ' + err.message);
    }
  };

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  if (!isOpen) return null;

  return (
    <GlobalModalPortal isOpen={isOpen}>
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-scale-up font-sans">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight font-mono">
                  {purchase?.purchaseInvoiceNumber || getWindowTitle(WINDOW_IDS.PURCHASE_DETAILS, 'Purchase Details')}
                </h2>
                {purchase && (
                  <>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      purchase.status === 'RECEIVED' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                      purchase.status === 'CANCELLED' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                      'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      {purchase.status}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      purchase.paymentStatus === 'PAID' ? 'bg-emerald-500/20 text-emerald-300' :
                      purchase.paymentStatus === 'PARTIAL' ? 'bg-blue-500/20 text-blue-300' :
                      'bg-rose-500/20 text-rose-300'
                    }`}>
                      {purchase.paymentStatus}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Supplier: <strong className="text-white">{purchase?.supplierName || 'Distributor'}</strong> • Supplier Inv: <strong className="text-blue-300 font-mono">{purchase?.supplierInvoiceNumber || '-'}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPDF}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5"
              title="Download GRN / Purchase Bill PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span>GRN PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        {loading || !purchase ? (
          <div className="py-24 flex flex-col items-center justify-center gap-2 text-slate-400">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-semibold">Loading purchase dossier...</span>
          </div>
        ) : (
          <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
            {/* Metadata Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Supplier Info */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/90 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-blue-600" />
                  <span>Supplier Details</span>
                </span>
                <div className="font-extrabold text-slate-900 text-xs">{purchase.supplierName}</div>
                <div className="text-[11px] font-mono text-slate-600">GSTIN: {purchase.supplierGstin || 'Unregistered'}</div>
                <div className="text-[11px] text-slate-500">State: {purchase.supplierState} ({purchase.supplierStateCode})</div>
              </div>

              {/* Bill Details */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/90 space-y-1 font-mono">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 font-sans">
                  <Calendar className="w-3 h-3 text-blue-600" />
                  <span>Dates & Terms</span>
                </span>
                <div className="text-slate-800">Inward Date: <strong>{String(purchase.purchaseDate).slice(0, 10)}</strong></div>
                <div className="text-slate-800">Due Date: <strong>{purchase.dueDate ? String(purchase.dueDate).slice(0, 10) : 'N/A'}</strong></div>
                <div className="text-slate-600 text-[10px]">Terms: {purchase.paymentTerms} • Type: {purchase.purchaseType}</div>
              </div>

              {/* Financial Snapshot */}
              <div className="bg-blue-50/50 p-3.5 rounded-2xl border border-blue-200/90 space-y-1 font-mono">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1 font-sans">
                  <IndianRupee className="w-3 h-3 text-blue-600" />
                  <span>Financial Status</span>
                </span>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-600">Total Bill:</span>
                  <strong className="text-slate-900">{formatCurrency(purchase.totalAmount)}</strong>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-600">Paid:</span>
                  <strong className="text-emerald-700">{formatCurrency(purchase.paidAmount)}</strong>
                </div>
                <div className="flex justify-between items-center text-xs pt-0.5 border-t border-blue-200">
                  <span className="font-bold text-slate-800">Due:</span>
                  <strong className={Number(purchase.outstandingAmount) > 0 ? 'text-rose-700 font-extrabold' : 'text-slate-700'}>
                    {formatCurrency(purchase.outstandingAmount)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <button
                onClick={() => setActiveTab('items')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 ${
                  activeTab === 'items' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Pill className="w-3.5 h-3.5" />
                <span>Medicine Items ({purchase.items?.length || 0})</span>
              </button>

              <button
                onClick={() => setActiveTab('payments')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 ${
                  activeTab === 'payments' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Payment History ({purchase.paymentHistory?.length || 0})</span>
              </button>

              <button
                onClick={() => setActiveTab('returns')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 ${
                  activeTab === 'returns' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Purchase Returns ({purchase.returnHistory?.length || 0})</span>
              </button>

              <button
                onClick={() => setActiveTab('attachments')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 ${
                  activeTab === 'attachments' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Original Bill ({purchase.attachments?.length || 0})</span>
              </button>
            </div>

            {/* TAB 1: Items Table */}
            {activeTab === 'items' && (
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-soft">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[9px] tracking-wider">
                      <th className="py-2.5 px-3 w-8 text-center">#</th>
                      <th className="py-2.5 px-3">Medicine Formulation</th>
                      <th className="py-2.5 px-2">Batch No</th>
                      <th className="py-2.5 px-2">Expiry</th>
                      <th className="py-2.5 px-2 text-right">Qty</th>
                      <th className="py-2.5 px-2 text-right">Free</th>
                      <th className="py-2.5 px-2 text-right">Rate (₹)</th>
                      <th className="py-2.5 px-2 text-right">Taxable (₹)</th>
                      <th className="py-2.5 px-2 text-right">GST %</th>
                      <th className="py-2.5 px-3 text-right">Line Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {purchase.items?.map((it, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 text-center text-slate-400 font-bold text-[10px]">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-extrabold text-slate-900">{it.medicineName}</div>
                          {it.genericName && <div className="text-[10px] text-slate-400">{it.genericName}</div>}
                        </td>
                        <td className="py-2.5 px-2 font-mono font-bold text-slate-800">{it.batchNumber}</td>
                        <td className="py-2.5 px-2 font-mono text-slate-600">{it.expiryDate}</td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-800">{it.quantity}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-500">{it.freeQuantity || 0}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{formatCurrency(it.purchasePrice)}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{it.gstRate}%</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{formatCurrency(it.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 2: Payment History */}
            {activeTab === 'payments' && (
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-soft">
                {(!purchase.paymentHistory || purchase.paymentHistory.length === 0) ? (
                  <div className="py-12 text-center text-slate-400">
                    No payment disbursements recorded against this bill yet.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                        <th className="py-2.5 px-4">Receipt #</th>
                        <th className="py-2.5 px-4">Payment Date</th>
                        <th className="py-2.5 px-4">Mode</th>
                        <th className="py-2.5 px-4">Reference / UTR</th>
                        <th className="py-2.5 px-4 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {purchase.paymentHistory.map((pay, pIdx) => (
                        <tr key={pIdx} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{pay.receiptNumber}</td>
                          <td className="py-2.5 px-4 font-mono">{pay.paymentDate}</td>
                          <td className="py-2.5 px-4"><span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{pay.paymentMode}</span></td>
                          <td className="py-2.5 px-4 font-mono text-[11px]">{pay.referenceNumber || '-'}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-700">{formatCurrency(pay.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* TAB 3: Returns History */}
            {activeTab === 'returns' && (
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-soft">
                {(!purchase.returnHistory || purchase.returnHistory.length === 0) ? (
                  <div className="py-12 text-center text-slate-400">
                    No purchase returns issued against this bill.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                        <th className="py-2.5 px-4">Return #</th>
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Credit Note</th>
                        <th className="py-2.5 px-4">Reason</th>
                        <th className="py-2.5 px-4 text-right">Return Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {purchase.returnHistory.map((ret, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{ret.returnNumber}</td>
                          <td className="py-2.5 px-4 font-mono">{ret.returnDate}</td>
                          <td className="py-2.5 px-4 font-mono font-bold text-blue-700">{ret.creditNoteNumber}</td>
                          <td className="py-2.5 px-4">{ret.returnReason}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-rose-700">{formatCurrency(ret.totalReturnAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* TAB 4: Original Supplier Bill Attachment */}
            {activeTab === 'attachments' && (
              <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-3">
                <h4 className="font-bold text-slate-800 text-xs">Attached Original Supplier Bills</h4>
                {(!purchase.attachments || purchase.attachments.length === 0) ? (
                  <div className="py-8 text-center text-slate-400 italic">
                    No digital bill attachment uploaded with this purchase entry.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {purchase.attachments.map((att, aIdx) => {
                      const pid = purchase.id || purchase.purchaseInvoiceNumber;
                      const isPdf = att.filename.toLowerCase().endsWith('.pdf');
                      return (
                        <div key={aIdx} className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between shadow-xs">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                              {isPdf ? 'PDF' : 'IMG'}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 text-xs truncate max-w-[200px]">{att.filename}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{(att.fileSize / 1024).toFixed(1)} KB • {att.uploadedAt?.slice(0, 10)}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => api.downloadFile(`/api/purchases/${pid}/attachments/${att.id}/view`, att.filename, true).catch((err) => alert(err.message || 'Failed to open attachment'))}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                              title="View Document"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => api.downloadFile(`/api/purchases/${pid}/attachments/${att.id}/download`, att.filename).catch((err) => alert(err.message || 'Failed to download attachment'))}
                              className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition"
                              title="Download Original"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {purchase && purchase.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={handleCancelBill}
                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Cancel & Reverse</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {purchase && Number(purchase.outstandingAmount) > 0 && purchase.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onRecordPayment) onRecordPayment(purchase);
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-xs"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Settle Due ({formatCurrency(purchase.outstandingAmount)})</span>
              </button>
            )}

            {purchase && purchase.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onCreateReturn) onCreateReturn(purchase);
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Create Return</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenPdfInTab}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5"
              title="Preview & Print Official GRN / Purchase Bill PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print GRN PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="px-3 py-2 bg-teal-700 hover:bg-teal-600 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5"
              title="Download Purchase Bill PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold text-xs transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
