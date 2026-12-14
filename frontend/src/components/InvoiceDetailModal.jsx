import React, { useState, useEffect } from 'react';
import {
  FileText,
  X,
  Printer,
  Download,
  RotateCcw,
  AlertTriangle,
  User,
  Stethoscope,
  Calendar,
  CreditCard,
  Layers,
  CheckCircle2,
  Clock,
  Ban,
  ShieldCheck,
  Tag,
  DollarSign,
  ChevronRight,
  ExternalLink,
  Eye
} from 'lucide-react';
import { api } from '../api';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import { posSound } from '../utils/sound';
import GlobalModalPortal from './GlobalModalPortal';

export default function InvoiceDetailModal({
  isOpen,
  onClose,
  saleId,
  invoiceNumber,
  onInitiateReturn,
  onBillUpdated
}) {
  const { hasPermission, canOpenWindow } = useModules();
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Cancel Modal Sub-dialog
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Subsequent Payment Sub-dialog
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Patient Linking Sub-dialog
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientList, setPatientList] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [linkNotes, setLinkNotes] = useState('Customer identified loyalty profile post-sale');
  const [linking, setLinking] = useState(false);

  const fetchSaleDetail = async () => {
    if (!saleId && !invoiceNumber) return;
    setLoading(true);
    setError('');
    try {
      const idToFetch = saleId || invoiceNumber;
      const res = await api.getSale(idToFetch);
      if (res.success && res.sale) {
        setSale(res.sale);
      } else {
        setError(res.error || 'Invoice not found');
      }
    } catch (err) {
      setError(err.message || 'Failed to load invoice details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSaleDetail();
    } else {
      setSale(null);
      setShowCancelModal(false);
      setShowPaymentModal(false);
      setShowLinkModal(false);
    }
  }, [isOpen, saleId, invoiceNumber]);

  // Escape key handler
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        if (showCancelModal) setShowCancelModal(false);
        else if (showPaymentModal) setShowPaymentModal(false);
        else if (showLinkModal) setShowLinkModal(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showCancelModal, showPaymentModal, showLinkModal, onClose]);

  if (!isOpen) return null;

  const handleOpenPdf = async (duplicate = false) => {
    posSound.playClick();
    const id = sale?.id || sale?._id || sale?.invoiceNumber;
    try {
      await api.downloadFile(api.getSalePdfUrl(id, duplicate), `invoice_${id}.pdf`, true);
    } catch (err) {
      alert('PDF open failed: ' + err.message);
    }
  };

  const handleOpenThermalPdf = async (duplicate = false) => {
    posSound.playClick();
    const id = sale?.id || sale?._id || sale?.invoiceNumber;
    try {
      await api.downloadFile(api.getSaleThermalPdfUrl(id, duplicate), `thermal_${id}.pdf`, true);
    } catch (err) {
      alert('Thermal PDF open failed: ' + err.message);
    }
  };

  // Cancel Bill Action
  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      alert('Please enter a valid reason for cancelling this bill.');
      return;
    }
    setCancelling(true);
    try {
      const id = sale?.id || sale?._id || sale?.invoiceNumber;
      const res = await api.cancelBill(id, cancelReason);
      if (res.success) {
        posSound.playSuccess();
        alert(`Bill #${sale.invoiceNumber} has been successfully cancelled and medicine inventory reversed.`);
        setShowCancelModal(false);
        fetchSaleDetail();
        onBillUpdated?.();
      } else {
        alert(res.error || 'Failed to cancel bill');
      }
    } catch (err) {
      posSound.playWarning();
      alert(`Error cancelling bill: ${err.message}`);
    } finally {
      setCancelling(false);
    }
  };

  // Add Payment Action
  const handleConfirmPayment = async () => {
    const amt = parseFloat(paymentAmount);
    if (!amt || amt <= 0) {
      alert('Please enter a valid positive payment amount.');
      return;
    }
    setSubmittingPayment(true);
    try {
      const id = sale?.id || sale?._id || sale?.invoiceNumber;
      const res = await api.addBillPayment(id, {
        amount: amt,
        paymentMode: paymentMode,
        referenceNumber: paymentRef
      });
      if (res.success) {
        posSound.playSuccess();
        alert(`Payment of ₹${amt.toFixed(2)} recorded successfully.`);
        setShowPaymentModal(false);
        setPaymentAmount('');
        fetchSaleDetail();
        onBillUpdated?.();
      } else {
        alert(res.error || 'Failed to record payment');
      }
    } catch (err) {
      posSound.playWarning();
      alert(`Error recording payment: ${err.message}`);
    } finally {
      setSubmittingPayment(false);
    }
  };

  // Search Patients for Linking
  const handleSearchPatients = async (query) => {
    setPatientSearch(query);
    if (!query.trim()) {
      setPatientList([]);
      return;
    }
    try {
      const res = await api.getCustomers(query.trim());
      if (res.success && res.customers) {
        setPatientList(res.customers.slice(0, 5));
      }
    } catch (err) {
      console.error('Failed to search patients:', err);
    }
  };

  // Link Bill to Patient Action
  const handleConfirmLink = async () => {
    if (!selectedPatient) {
      alert('Please select a patient profile to link.');
      return;
    }
    setLinking(true);
    try {
      const id = sale?.id || sale?._id || sale?.invoiceNumber;
      const cid = selectedPatient.customerId || selectedPatient.id;
      const res = await api.linkBillToPatient(id, cid, linkNotes);
      if (res.success) {
        posSound.playSuccess();
        alert(`Invoice #${sale.invoiceNumber} linked to ${selectedPatient.name} successfully!`);
        setShowLinkModal(false);
        fetchSaleDetail();
        onBillUpdated?.();
      } else {
        alert(res.error || 'Failed to link bill to patient');
      }
    } catch (err) {
      posSound.playWarning();
      alert(`Error linking bill: ${err.message}`);
    } finally {
      setLinking(false);
    }
  };

  const isCancelled = sale?.isCancelled || sale?.status === 'CANCELLED';
  const isWalkIn = sale?.patientType === 'WALK_IN' || (!sale?.customerId && !sale?.patientId);
  const items = sale?.items || [];
  const outstanding = parseFloat(sale?.outstandingAmount || 0);

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-5xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-200"
          style={{ boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 px-6 py-4 flex items-center justify-between text-white border-b border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-400 font-bold">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-lg tracking-tight">
                    {getWindowTitle(WINDOW_IDS.BILL_DETAILS)} #{sale?.invoiceNumber || invoiceNumber || 'INV-00000'}
                  </h3>
                  {isCancelled ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      CANCELLED
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      ACTIVE
                    </span>
                  )}
                  {sale?.paymentStatus === 'PAID' && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                      PAID
                    </span>
                  )}
                  {sale?.paymentStatus === 'PARTIAL' && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      PARTIAL (Due: ₹{outstanding.toFixed(2)})
                    </span>
                  )}
                  {sale?.paymentStatus === 'UNPAID' && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      UNPAID / CREDIT
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300">
                  {sale?.createdAt ? new Date(sale.createdAt).toLocaleString('en-IN') : 'Date N/A'}
                  {sale?.counterName ? ` • Counter: ${sale.counterName}` : ''}
                  {sale?.cashierName ? ` • Billed by: ${sale.cashierName}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {hasPermission('billing', 'view') && (
                <button
                  type="button"
                  onClick={() => handleOpenPdf(false)}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-xs"
                  title="Open A4 Tax Invoice PDF Directly"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Open PDF</span>
                </button>
              )}
              {hasPermission('billing', 'export') && (
                <button
                  type="button"
                  onClick={() => handleOpenPdf(false)}
                  className="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-xs"
                  title="View & Download Official A4 Invoice PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>A4 PDF</span>
                </button>
              )}
              {hasPermission('billing', 'print') && (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenPdf(true)}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                    title="Print Duplicate Invoice Copy with Watermark"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Duplicate Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenThermalPdf(false)}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                    title="Print 80mm Thermal Slip"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>80mm Slip</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition ml-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
            {loading && (
              <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3">
                <div className="w-8 h-8 border-3 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xs font-bold uppercase tracking-wider font-mono">Loading Invoice Data...</p>
              </div>
            )}

            {error && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-sm font-semibold flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {!loading && sale && (
              <>
                {/* Cancellation Banner */}
                {isCancelled && (
                  <div className="p-4 bg-rose-100 border border-rose-300 rounded-2xl text-rose-900 flex items-start gap-3">
                    <Ban className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-sm">This Bill Was Cancelled</p>
                      <p className="mt-0.5">
                        <span className="font-semibold">Reason:</span> {sale.cancelledReason || 'N/A'}
                      </p>
                      <p className="text-slate-600">
                        Cancelled by: {sale.cancelledBy || 'System Admin'} on{' '}
                        {sale.cancelledAt ? new Date(sale.cancelledAt).toLocaleString('en-IN') : 'N/A'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Patient & Doctor Card */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Patient Info */}
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase tracking-wider">
                      <div className="flex items-center gap-1.5 text-teal-800">
                        <User className="w-4 h-4" />
                        <span>Patient Details</span>
                      </div>
                      {isWalkIn ? (
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">
                          Walk-in
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 text-[10px] font-bold">
                          Registered
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="font-extrabold text-slate-800 text-base">
                        {sale.customerName || 'Walk-in Patient'}
                      </p>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        Phone: {sale.customerPhone || 'N/A'}
                        {sale.patientAge ? ` • Age: ${sale.patientAge}y` : ''}
                        {sale.patientGender ? ` • ${sale.patientGender}` : ''}
                      </p>
                      {sale.customerAddress && (
                        <p className="text-xs text-slate-400 truncate mt-1">
                          {sale.customerAddress}
                        </p>
                      )}
                    </div>
                    {isWalkIn && !isCancelled && (
                      <button
                        type="button"
                        onClick={() => setShowLinkModal(true)}
                        className="text-xs text-teal-700 hover:text-teal-900 font-bold flex items-center gap-1 pt-1 underline"
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>Link to Registered Patient Profile</span>
                      </button>
                    )}
                  </div>

                  {/* Doctor & Prescription Info */}
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 uppercase tracking-wider">
                      <Stethoscope className="w-4 h-4" />
                      <span>Doctor & Prescription</span>
                    </div>
                    <div>
                      <p className="font-extrabold text-slate-800 text-base">
                        {sale.doctorName || 'Dr. Self / Counter Sale'}
                      </p>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        Rx Ref: {sale.prescriptionRef || 'OTC / None'}
                      </p>
                      {sale.pharmacistName && (
                        <p className="text-xs text-slate-400 mt-1">
                          Dispensing Pharmacist: {sale.pharmacistName}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Payment Summary */}
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-teal-800 uppercase tracking-wider">
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4" />
                        <span>Tender & Payment</span>
                      </div>
                      <span className="font-mono text-slate-500">{sale.paymentMode || 'CASH'}</span>
                    </div>
                    <div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-slate-500">Grand Total:</span>
                        <span className="text-lg font-black text-slate-900">
                          ₹{parseFloat(sale.grandTotal || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between text-xs mt-1">
                        <span className="text-slate-500">Paid Amount:</span>
                        <span className="font-bold text-emerald-700">
                          ₹{parseFloat(sale.paidAmount || 0).toFixed(2)}
                        </span>
                      </div>
                      {outstanding > 0 && (
                        <div className="flex items-baseline justify-between text-xs mt-1 pt-1 border-t border-slate-100">
                          <span className="text-rose-600 font-bold">Balance Due:</span>
                          <span className="font-black text-rose-600">₹{outstanding.toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                    {outstanding > 0 && !isCancelled && (hasPermission('payments', 'add') || hasPermission('billing', 'edit')) && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentAmount(outstanding.toString());
                          setShowPaymentModal(true);
                        }}
                        className="w-full py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 mt-1 shadow-2xs"
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>Collect Balance (₹{outstanding.toFixed(2)})</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Medicines Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                  <div className="px-5 py-3.5 bg-slate-100/70 border-b border-slate-200 flex items-center justify-between">
                    <h4 className="font-bold text-xs uppercase text-slate-700 tracking-wider">
                      Dispensed Medicines ({items.length} items)
                    </h4>
                    <span className="text-xs text-slate-500 font-mono">
                      Subtotal: ₹{parseFloat(sale.subtotal || 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                          <th className="p-3">#</th>
                          <th className="p-3">Medicine Name</th>
                          <th className="p-3">Batch</th>
                          <th className="p-3">Expiry</th>
                          <th className="p-3 text-right">MRP</th>
                          <th className="p-3 text-right">Rate</th>
                          <th className="p-3 text-center">Qty</th>
                          <th className="p-3 text-right">Disc %</th>
                          <th className="p-3 text-right">GST %</th>
                          <th className="p-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {items.map((it, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80 transition">
                            <td className="p-3 text-slate-400 font-sans">{idx + 1}</td>
                            <td className="p-3 font-sans">
                              <span className="font-bold text-slate-900 block">{it.medicineName || it.name}</span>
                              {it.genericName && (
                                <span className="text-[10px] text-slate-400 block truncate max-w-xs">
                                  {it.genericName}
                                </span>
                              )}
                              {(it.isH1 || it.scheduleCategory === 'H1') && (
                                <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 text-rose-700">
                                  Schedule H1 Rx
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-teal-800 font-bold">{it.batchNumber || '—'}</td>
                            <td className="p-3 text-slate-600">{it.expiryDate || '—'}</td>
                            <td className="p-3 text-right text-slate-500">₹{parseFloat(it.mrp || it.unitPrice || 0).toFixed(2)}</td>
                            <td className="p-3 text-right text-slate-800 font-bold">₹{parseFloat(it.unitPrice || 0).toFixed(2)}</td>
                            <td className="p-3 text-center font-extrabold text-slate-900 bg-slate-50/50">
                              {it.quantity}
                            </td>
                            <td className="p-3 text-right text-slate-600">
                              {parseFloat(it.discountPercent || 0) > 0 ? `${parseFloat(it.discountPercent).toFixed(1)}%` : '0%'}
                            </td>
                            <td className="p-3 text-right text-slate-600">
                              {parseFloat(it.gstRate || 0)}%
                            </td>
                            <td className="p-3 text-right font-black text-slate-900">
                              ₹{parseFloat(it.totalAmount || it.lineTotal || 0).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Calculation Summary & Tax Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Tax Breakdown */}
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-2 text-xs">
                    <h5 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                      Statutory GST Breakdown
                    </h5>
                    <div className="space-y-1 font-mono">
                      <div className="flex justify-between py-0.5 text-slate-600">
                        <span>Taxable Amount (Excl. Tax):</span>
                        <span>₹{parseFloat(sale.taxableAmount || (sale.grandTotal - (sale.taxAmount || 0))).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-0.5 text-slate-600">
                        <span>CGST (Central Tax):</span>
                        <span>₹{parseFloat(sale.cgstAmount || (sale.taxAmount ? sale.taxAmount / 2 : 0)).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-0.5 text-slate-600">
                        <span>SGST (State Tax):</span>
                        <span>₹{parseFloat(sale.sgstAmount || (sale.taxAmount ? sale.taxAmount / 2 : 0)).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-0.5 text-slate-800 font-bold border-t border-slate-100 pt-1">
                        <span>Total Tax Collected:</span>
                        <span>₹{parseFloat(sale.taxAmount || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Grand Totals */}
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-2 text-xs">
                    <h5 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                      Bill Settlement
                    </h5>
                    <div className="space-y-1 font-mono">
                      <div className="flex justify-between py-0.5 text-slate-600">
                        <span>Gross Subtotal:</span>
                        <span>₹{parseFloat(sale.subtotal || 0).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-0.5 text-emerald-700">
                        <span>Total Discounts:</span>
                        <span>- ₹{parseFloat(sale.discountAmount || 0).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-0.5 text-slate-600">
                        <span>Round Off:</span>
                        <span>{parseFloat(sale.roundOff || 0) >= 0 ? `+ ₹${parseFloat(sale.roundOff || 0).toFixed(2)}` : `- ₹${Math.abs(parseFloat(sale.roundOff || 0)).toFixed(2)}`}</span>
                      </div>
                      <div className="flex justify-between py-1 text-slate-900 font-black text-sm border-t border-slate-200 pt-1.5">
                        <span>Final Bill Amount:</span>
                        <span className="text-teal-800">₹{parseFloat(sale.grandTotal || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Return / Refund History if any */}
                {sale.returnHistory && sale.returnHistory.length > 0 && (
                  <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs space-y-2">
                    <div className="flex items-center gap-2 font-bold text-amber-900">
                      <RotateCcw className="w-4 h-4 text-amber-600" />
                      <span>Sales Returns Logged Against This Bill</span>
                    </div>
                    <div className="divide-y divide-amber-200/60 font-mono">
                      {sale.returnHistory.map((ret, rIdx) => (
                        <div key={rIdx} className="py-1.5 flex justify-between items-center text-amber-950">
                          <div>
                            <span className="font-bold">{ret.returnId}</span> ({ret.returnType}) •{' '}
                            <span className="text-slate-600 font-sans">{ret.date}</span>
                          </div>
                          <div className="font-bold text-rose-700">
                            Refund: ₹{parseFloat(ret.refundAmount || 0).toFixed(2)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer Actions */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {!isCancelled && (
                <>
                  {canOpenWindow(WINDOW_IDS.FULL_BILL_RETURN) && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onInitiateReturn?.('full', sale?.invoiceNumber);
                      }}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                      <span>Return Full Bill</span>
                    </button>
                  )}
                  {canOpenWindow(WINDOW_IDS.PARTIAL_BILL_RETURN) && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onInitiateReturn?.('partial', sale?.invoiceNumber);
                      }}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-teal-600" />
                      <span>Return Items (Partial)</span>
                    </button>
                  )}
                  {hasPermission('billing', 'delete') && (
                    <button
                      type="button"
                      onClick={() => setShowCancelModal(true)}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Cancel Invoice</span>
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold transition"
              >
                Close (Esc)
              </button>
            </div>
          </div>

          {/* SUB-MODAL: CANCEL BILL CONFIRMATION */}
          {showCancelModal && (
            <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-rose-200 space-y-4">
                <div className="flex items-center gap-3 text-rose-700">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center font-bold">
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-base text-slate-900">Cancel Invoice #{sale?.invoiceNumber}?</h4>
                    <p className="text-xs text-slate-500">This action will reverse inventory and log an audit trail.</p>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                  <p className="font-bold">Important Statutory Notice:</p>
                  <p className="mt-0.5">
                    The bill record will remain permanently preserved with status CANCELLED. All deducted medicine
                    stock will be automatically restored to their respective batches.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cancellation Reason (Required):
                  </label>
                  <textarea
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Customer cancelled order at counter, bill entered mistakenly, etc."
                    className="w-full text-xs p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCancelModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                  >
                    Abort
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmCancel}
                    disabled={cancelling}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                  >
                    {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUB-MODAL: SUBSEQUENT PAYMENT */}
          {showPaymentModal && (
            <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                <div className="flex items-center gap-3 text-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center font-bold text-teal-700">
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-base text-slate-900">Collect Outstanding Payment</h4>
                    <p className="text-xs text-slate-500">Invoice #{sale?.invoiceNumber} • Due: ₹{outstanding.toFixed(2)}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Amount to Collect (₹):</label>
                    <input
                      type="number"
                      step="0.01"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      className="w-full text-sm font-bold p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode:</label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                      className="w-full text-xs font-bold p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    >
                      <option value="CASH">CASH</option>
                      <option value="UPI">UPI / QR CODE</option>
                      <option value="CARD">DEBIT / CREDIT CARD</option>
                      <option value="BANK_TRANSFER">BANK TRANSFER / NEFT</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Transaction Ref / UTR / Notes:</label>
                    <input
                      type="text"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="e.g. UTR #, Cheque #, or POS terminal slip ref"
                      className="w-full text-xs p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPaymentModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmPayment}
                    disabled={submittingPayment}
                    className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                  >
                    {submittingPayment ? 'Saving...' : 'Record Payment'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUB-MODAL: LINK WALK-IN BILL TO PATIENT */}
          {showLinkModal && (
            <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                <div className="flex items-center gap-3 text-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center font-bold text-teal-700">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-base text-slate-900">Link Bill to Registered Patient</h4>
                    <p className="text-xs text-slate-500">Invoice #{sale?.invoiceNumber} (Currently Unregistered)</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Search Patient:</label>
                  <input
                    type="text"
                    value={patientSearch}
                    onChange={(e) => handleSearchPatients(e.target.value)}
                    placeholder="Search by patient name, mobile, or patient ID..."
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                  {patientList.length > 0 && (
                    <div className="mt-2 border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-40 overflow-y-auto">
                      {patientList.map((p) => (
                        <div
                          key={p.id || p.customerId}
                          onClick={() => setSelectedPatient(p)}
                          className={`p-2.5 text-xs cursor-pointer flex justify-between items-center transition ${
                            selectedPatient?.id === p.id ? 'bg-teal-50 text-teal-900 font-bold' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <span className="font-bold">{p.name}</span>
                            <span className="text-slate-400 font-mono ml-2">({p.customerId})</span>
                            <span className="text-slate-500 block text-[11px]">Mob: {p.mobile || 'N/A'}</span>
                          </div>
                          {selectedPatient?.id === p.id && <CheckCircle2 className="w-4 h-4 text-teal-600" />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selectedPatient && (
                  <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 space-y-1">
                    <p className="font-bold">Selected Patient:</p>
                    <p>
                      {selectedPatient.name} ({selectedPatient.customerId}) • {selectedPatient.mobile}
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Audit Notes / Reason:</label>
                  <input
                    type="text"
                    value={linkNotes}
                    onChange={(e) => setLinkNotes(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowLinkModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmLink}
                    disabled={linking || !selectedPatient}
                    className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                  >
                    {linking ? 'Linking...' : 'Confirm Link'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </GlobalModalPortal>
  );
}
