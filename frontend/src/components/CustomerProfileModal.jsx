import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  User,
  Phone,
  Mail,
  MapPin,
  Building2,
  Stethoscope,
  CreditCard,
  FileText,
  X,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Heart,
  Clock,
  Printer,
  Edit,
  DollarSign,
  Receipt,
  Download,
  Shield,
  Activity
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';
import LinkUnregisteredBillModal from './LinkUnregisteredBillModal';
import InvoiceDetailModal from './InvoiceDetailModal';

export default function CustomerProfileModal({
  isOpen,
  onClose,
  customerId,
  onEditCustomer,
  onRecordPayment
}) {
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [viewInvoiceId, setViewInvoiceId] = useState(null);

  useEffect(() => {
    if (!isOpen || !customerId) return;
    async function loadProfile() {
      setLoading(true);
      try {
        const res = await api.getCustomer(customerId);
        if (res.success) {
          setProfileData(res);
        }
      } catch (err) {
        console.error('Failed to load customer profile:', err);
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [isOpen, customerId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const customer = profileData?.customer || {};
  const salesHistory = profileData?.salesHistory || [];
  const paymentHistory = profileData?.paymentHistory || [];
  const summary = profileData?.summary || {};

  const handleDownloadStatement = async () => {
    posSound.playClick();
    const id = customer.customerId || customer.id;
    try {
      await api.downloadFile(`/api/customers/${id}/statement/pdf`, `patient_statement_${id}.pdf`, true);
    } catch (err) {
      alert('Statement download failed: ' + err.message);
    }
  };

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-5xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 1. FIXED HEADER (shrink-0) */}
          <div className="shrink-0 bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-800 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-xl text-white shadow-inner shrink-0">
                {customer.name ? customer.name.charAt(0).toUpperCase() : 'C'}
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="font-black text-lg tracking-tight leading-tight text-white">
                    {customer.name || getWindowTitle(WINDOW_IDS.PATIENT_DETAILS, 'Patient Details')}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-900/60 text-teal-200 border border-teal-500/40 text-xs font-mono font-bold">
                    {customer.customerId || 'CUST'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    customer.status === 'INACTIVE'
                      ? 'bg-rose-500/20 text-rose-200 border border-rose-500/30'
                      : 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'
                  }`}>
                    {customer.status || 'ACTIVE'}
                  </span>
                </div>
                <p className="text-xs text-teal-100 font-medium mt-0.5">
                  {customer.category || 'Regular Customer'} • Registered on {customer.createdAt ? customer.createdAt.slice(0, 10) : 'N/A'}
                </p>
              </div>
            </div>

            {/* Quick Actions in Header */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadStatement}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 transition active:scale-95"
                title="Download Account Ledger Statement (PDF)"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Statement</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditCustomer?.(customer);
                }}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 transition active:scale-95"
                title="Edit Customer Details"
              >
                <Edit className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Edit</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition active:scale-95"
                title="Close (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Stats Bar */}
          <div className="shrink-0 bg-slate-50 border-b border-slate-200 px-6 py-2.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Purchases</span>
              <span className="font-extrabold font-mono text-sm text-slate-900">
                ₹{Number(summary.totalSpent || customer.totalPurchases || 0).toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Outstanding Udhaar</span>
              <span className={`font-extrabold font-mono text-sm ${Number(summary.outstandingBalance || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                ₹{Number(summary.outstandingBalance || 0).toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Credit Limit</span>
              <span className="font-extrabold font-mono text-sm text-slate-900">
                ₹{Number(summary.creditLimit || customer.creditLimit || 5000).toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Visits / Bills</span>
              <span className="font-extrabold font-mono text-sm text-teal-700">
                {summary.totalBills || salesHistory.length} Invoices
              </span>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="shrink-0 bg-white border-b border-slate-200 px-6 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {[
              { id: 'overview', label: '1. Overview & Contact', icon: User },
              { id: 'clinical', label: '2. Clinical & Allergies', icon: Heart },
              { id: 'invoices', label: `3. Billing History (${salesHistory.length})`, icon: Receipt },
              { id: 'payments', label: `4. Payments (${paymentHistory.length})`, icon: DollarSign },
              { id: 'ledger', label: '5. Credit Ledger', icon: CreditCard }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 border border-teal-200'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* 2. SCROLLABLE BODY (flex-1 min-h-0 overflow-y-auto) */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 text-xs text-slate-700">
            {loading ? (
              <div className="py-20 text-center text-slate-400 font-medium">
                Loading customer dossier & transaction history...
              </div>
            ) : (
              <>
                {/* TAB 1: OVERVIEW & CONTACT */}
                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Demographics Card */}
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
                        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-teal-700" />
                          <span>Personal Demographics</span>
                        </h4>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-slate-400 block text-[10px]">Gender</span>
                            <span className="font-semibold text-slate-800">{customer.gender || 'Not specified'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Date of Birth / Age</span>
                            <span className="font-semibold text-slate-800">
                              {customer.dateOfBirth || '—'} {customer.age ? `(${customer.age} yrs)` : ''}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Blood Group</span>
                            <span className="font-bold text-rose-700 font-mono">{customer.bloodGroup || 'Not Tested'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Customer Type</span>
                            <span className="font-semibold text-slate-800">{customer.customerType || 'Regular'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Contact Channels Card */}
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
                        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-teal-700" />
                          <span>Contact Channels</span>
                        </h4>
                        <div className="space-y-1.5 text-xs font-mono">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 font-sans">Primary Mobile:</span>
                            <span className="font-bold text-slate-900">{customer.mobile || '—'}</span>
                          </div>
                          {customer.altMobile && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 font-sans">Alt Phone:</span>
                              <span className="font-semibold text-slate-800">{customer.altMobile}</span>
                            </div>
                          )}
                          {customer.email && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 font-sans">Email:</span>
                              <span className="font-semibold text-slate-800 font-sans">{customer.email}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Address & Emergency Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-teal-700" />
                          <span>Residential Address</span>
                        </h4>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {customer.address || customer.addressLine1 || 'No address specified'}
                          {customer.city ? `, ${customer.city}` : ''}
                          {customer.state ? `, ${customer.state}` : ''}
                          {customer.pincode ? ` - ${customer.pincode}` : ''}
                        </p>
                      </div>

                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          <span>Emergency Contact</span>
                        </h4>
                        <div className="text-xs space-y-1">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Contact Person:</span>
                            <span className="font-bold text-slate-800">{customer.emergencyContactName || '—'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Relationship:</span>
                            <span className="font-semibold text-slate-800">{customer.emergencyRelationship || '—'}</span>
                          </div>
                          <div className="flex justify-between font-mono">
                            <span className="text-slate-400 font-sans">Emergency Phone:</span>
                            <span className="font-bold text-slate-900">{customer.emergencyMobile || '—'}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: CLINICAL & ALLERGIES */}
                {activeTab === 'clinical' && (
                  <div className="space-y-4">
                    {/* Allergy Alert Banner */}
                    <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-1.5">
                      <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                        <span>Known Drug Contraindications & Allergies</span>
                      </div>
                      <p className="text-xs font-semibold text-rose-800">
                        {customer.allergies || 'No known allergies reported for this patient.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Chronic Medical Conditions</span>
                        <p className="font-semibold text-slate-800 text-xs">
                          {customer.medicalConditions || 'No chronic conditions listed.'}
                        </p>
                      </div>

                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Active Daily Medications</span>
                        <p className="font-semibold text-slate-800 text-xs">
                          {customer.currentMedications || 'No current medications logged.'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Prescribing Physician</span>
                        <span className="font-bold text-teal-800 text-sm block">
                          {customer.doctorName ? `Dr. ${customer.doctorName}` : 'Self / Counter Referral'}
                        </span>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Preferred Clinic / Hospital</span>
                        <span className="font-semibold text-slate-800 text-sm block">
                          {customer.preferredHospital || 'Local Retail Pharmacy Walk-in'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: BILLING & INVOICES */}
                {activeTab === 'invoices' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                          Patient Invoices ({salesHistory.length} total)
                        </h4>
                        <button
                          type="button"
                          onClick={() => setIsLinkModalOpen(true)}
                          className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold text-xs transition flex items-center gap-1.5 shadow-2xs"
                          title="Search and link an unregistered walk-in bill to this patient profile"
                        >
                          <Receipt className="w-3.5 h-3.5 text-teal-600" />
                          <span>Link Walk-in Bill</span>
                        </button>
                      </div>
                      <span className="text-xs text-slate-500 font-mono">
                        Total Billed: ₹{Number(summary.totalSpent || 0).toFixed(2)}
                      </span>
                    </div>

                    {salesHistory.length === 0 ? (
                      <div className="py-16 text-center text-slate-400">
                        No previous purchase invoices found for this customer.
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                              <th className="p-3">Invoice #</th>
                              <th className="p-3">Date</th>
                              <th className="p-3">Items Dispensed</th>
                              <th className="p-3 text-right">Bill Amount</th>
                              <th className="p-3 text-center">Tender</th>
                              <th className="p-3 text-center">Status</th>
                              <th className="p-3 text-center">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {salesHistory.map((s, idx) => (
                              <tr
                                key={idx}
                                className="hover:bg-slate-50/80 transition cursor-pointer"
                                onClick={() => setViewInvoiceId(s.invoiceNumber || s.id)}
                              >
                                <td className="p-3 font-bold text-teal-800 hover:underline">{s.invoiceNumber}</td>
                                <td className="p-3 text-slate-600 font-sans">{s.saleDate ? s.saleDate.slice(0, 10) : '—'}</td>
                                <td className="p-3 text-slate-700 font-sans max-w-xs truncate">
                                  {s.items?.map((item) => `${item.name} (x${item.quantity})`).join(', ') || `${s.itemsCount} medicines`}
                                </td>
                                <td className="p-3 text-right font-extrabold text-slate-900">₹{s.grandTotal.toFixed(2)}</td>
                                <td className="p-3 text-center">
                                  <span className="px-2 py-0.5 rounded bg-slate-100 font-sans font-semibold text-slate-700">
                                    {s.paymentMode}
                                  </span>
                                </td>
                                <td className="p-3 text-center">
                                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                    {s.paymentStatus || 'PAID'}
                                  </span>
                                </td>
                                <td className="p-3 text-center">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setViewInvoiceId(s.invoiceNumber || s.id);
                                    }}
                                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded text-[11px] text-slate-700 font-sans font-bold"
                                  >
                                    View
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: PAYMENTS & SETTLEMENTS */}
                {activeTab === 'payments' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                        Payment Receipts & Udhaar Clearances
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onRecordPayment?.(customer);
                        }}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-xs"
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>Settle Udhaar Payment</span>
                      </button>
                    </div>

                    {paymentHistory.length === 0 ? (
                      <div className="py-16 text-center text-slate-400">
                        No separate payment receipts logged yet.
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                              <th className="p-3">Payment ID</th>
                              <th className="p-3">Date</th>
                              <th className="p-3">Mode</th>
                              <th className="p-3">Ref / UTR</th>
                              <th className="p-3 text-right">Amount Paid</th>
                              <th className="p-3 text-right">Balance After</th>
                              <th className="p-3 text-center">Receipt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {paymentHistory.map((p, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/80 transition">
                                <td className="p-3 font-bold text-slate-800">{p.paymentId || p.id}</td>
                                <td className="p-3 text-slate-600 font-sans">{p.paymentDate ? p.paymentDate.slice(0, 10) : '—'}</td>
                                <td className="p-3 font-sans font-semibold text-slate-700">{p.paymentMode || 'Cash'}</td>
                                <td className="p-3 text-slate-500">{p.referenceNumber || '—'}</td>
                                <td className="p-3 text-right font-extrabold text-emerald-700">₹{Number(p.amount || 0).toFixed(2)}</td>
                                <td className="p-3 text-right font-extrabold text-slate-900">₹{Number(p.balanceAfterPayment || 0).toFixed(2)}</td>
                                <td className="p-3 text-center font-sans">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const cid = customer.customerId || customer.id;
                                      const pid = p.paymentId || p.id;
                                      api.downloadFile(api.getCustomerPaymentPdfUrl(cid, pid), `receipt_${pid}.pdf`, true).catch((err) => alert('Receipt PDF failed: ' + err.message));
                                    }}
                                    className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 rounded-lg text-[11px] font-bold"
                                  >
                                    Receipt PDF
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 5: CREDIT LEDGER */}
                {activeTab === 'ledger' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Credit Limit Granted</span>
                        <span className="text-xl font-black font-mono text-slate-900">
                          ₹{Number(customer.creditLimit || 5000).toFixed(2)}
                        </span>
                      </div>
                      <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200">
                        <span className="text-[10px] text-amber-700 font-bold uppercase block">Current Udhaar Outstanding</span>
                        <span className="text-xl font-black font-mono text-amber-950">
                          ₹{Number(summary.outstandingBalance || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200">
                        <span className="text-[10px] text-emerald-700 font-bold uppercase block">Available Remaining Credit</span>
                        <span className="text-xl font-black font-mono text-emerald-950">
                          ₹{Math.max(0, Number(customer.creditLimit || 5000) - Number(summary.outstandingBalance || 0)).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
                      <h4 className="font-bold text-slate-800">Financial Terms & Credit Policy</h4>
                      <p className="text-slate-600 leading-relaxed">
                        Customer category: <b>{customer.category || 'Regular Customer'}</b>. Default discount of <b>{customer.discountPercent || 0}%</b> applied automatically during counter checkout. Maximum permitted outstanding credit is ₹{Number(customer.creditLimit || 5000).toFixed(2)}.
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 3. STICKY ACTION FOOTER (shrink-0) */}
          <div className="shrink-0 p-4 sm:p-5 bg-white border-t border-slate-200 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-mono">
              Patient ID: {customer.customerId || 'CUST'}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadStatement}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Statement</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition active:scale-95"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Link Unregistered Bill Modal */}
      {isLinkModalOpen && (
        <LinkUnregisteredBillModal
          isOpen={isLinkModalOpen}
          onClose={() => setIsLinkModalOpen(false)}
          customer={customer}
          onSuccess={() => {
            api.getCustomer(customerId).then((res) => {
              if (res.success) setProfileData(res);
            });
          }}
        />
      )}

      {/* View Bill Invoice Detail Modal */}
      {viewInvoiceId && (
        <InvoiceDetailModal
          isOpen={!!viewInvoiceId}
          onClose={() => setViewInvoiceId(null)}
          invoiceNumber={viewInvoiceId}
          onBillUpdated={() => {
            api.getCustomer(customerId).then((res) => {
              if (res.success) setProfileData(res);
            });
          }}
        />
      )}
    </GlobalModalPortal>
  );
}
