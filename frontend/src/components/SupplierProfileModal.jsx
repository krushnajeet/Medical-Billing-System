import React, { useState, useEffect } from 'react';
import {
  Building2,
  Phone,
  Mail,
  MapPin,
  FileText,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Download,
  IndianRupee,
  Clock,
  Layers,
  Calendar,
  Globe,
  Tag,
  Eye,
  FileSpreadsheet,
  Check
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function SupplierProfileModal({
  isOpen,
  onClose,
  supplierId,
  onSettlePayment
}) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'tax' | 'bank' | 'purchases' | 'payments' | 'ledger'
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !supplierId) return;

    fetchProfile();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, supplierId]);

  if (!isOpen) return null;

  const fetchProfile = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.getSupplier(supplierId);
      if (res.success) {
        setProfile(res);
      } else {
        setErrorMsg(res.message || 'Failed to load supplier profile.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error fetching supplier details.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadStatement = async () => {
    posSound.playClick();
    try {
      await api.downloadFile(`/api/suppliers/${supplierId}/statement/pdf`, `supplier_statement_${supplierId}.pdf`, true);
    } catch (err) {
      alert('Failed to download statement: ' + err.message);
    }
  };

  const supplier = profile?.supplier || {};
  const purchases = profile?.purchases || [];
  const payments = profile?.payments || [];
  const ledger = profile?.ledger || [];
  const summary = profile?.summary || {};

  const isDue = (supplier.outstandingBalance || 0) > 0;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold text-lg shrink-0">
                <Building2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-lg tracking-tight leading-tight">
                    {supplier.companyName || supplier.name || getWindowTitle(WINDOW_IDS.SUPPLIER_DETAILS, 'Supplier Details')}
                  </h3>
                  <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white/20 font-bold border border-white/30 text-white">
                    {supplier.supplierId || supplier.id || supplierId}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    supplier.status === 'ACTIVE' ? 'bg-emerald-500/30 text-emerald-100' : 'bg-slate-500/30 text-slate-200'
                  }`}>
                    {supplier.status || 'ACTIVE'}
                  </span>
                </div>
                <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                  {supplier.supplierType || 'Distributor'} • {supplier.category || 'Pharmaceutical'} • {supplier.city || 'Pune'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadStatement}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/25 text-white font-bold text-xs transition flex items-center gap-1.5 border border-white/20"
                title="Download Ledger Statement PDF"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Statement PDF</span>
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

          {/* Financial Stats Ribbon */}
          <div className="shrink-0 bg-slate-50 border-b border-slate-200 px-6 py-3 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="bg-white p-2.5 rounded-xl border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Purchases</span>
              <span className="text-sm font-black font-mono text-slate-900">
                ₹{(summary.totalPurchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Settled</span>
              <span className="text-sm font-black font-mono text-emerald-700">
                ₹{(summary.totalPaid || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-rose-200 bg-rose-50/20 text-center">
              <span className="text-[10px] text-rose-700 font-bold uppercase block">Outstanding Payable</span>
              <span className={`text-sm font-black font-mono ${isDue ? 'text-rose-600' : 'text-slate-700'}`}>
                ₹{(summary.outstandingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Credit Limit</span>
              <span className="text-sm font-black font-mono text-blue-700">
                ₹{(summary.creditLimit || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-slate-200 text-center col-span-2 sm:col-span-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Payment Terms</span>
              <span className="text-sm font-bold text-slate-800">
                {summary.paymentTerms || 'Net 30'}
              </span>
            </div>
          </div>

          {/* Navigation Tab Bar */}
          <div className="shrink-0 bg-white border-b border-slate-200 px-6 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {[
              { id: 'overview', label: 'Overview & Contact', icon: Building2 },
              { id: 'tax', label: 'Tax & Compliance', icon: ShieldCheck },
              { id: 'bank', label: 'Banking & Financial', icon: CreditCard },
              { id: 'purchases', label: `Purchase Bills (${purchases.length})`, icon: FileSpreadsheet },
              { id: 'payments', label: `Payment History (${payments.length})`, icon: IndianRupee },
              { id: 'ledger', label: 'Running Ledger', icon: Layers }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Content Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs text-slate-700">
            {loading ? (
              <div className="p-16 text-center text-slate-400">
                <Clock className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
                <p>Loading complete supplier dossier...</p>
              </div>
            ) : errorMsg ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 font-semibold">
                {errorMsg}
              </div>
            ) : (
              <>
                {/* 1. Overview & Contact */}
                {activeTab === 'overview' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-blue-600" />
                        Company &amp; Registration Particulars
                      </h4>
                      <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                        <div>
                          <span className="text-slate-400 font-semibold block">Company Name:</span>
                          <span className="font-bold text-slate-900">{supplier.companyName || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Supplier Type:</span>
                          <span className="font-bold text-slate-900">{supplier.supplierType || 'Distributor'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Business Reg / CIN:</span>
                          <span className="font-mono font-bold text-slate-900">{supplier.businessRegNumber || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Category:</span>
                          <span className="font-bold text-slate-900">{supplier.category || 'Pharmaceutical'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Registered On:</span>
                          <span className="text-slate-700">{supplier.registrationDate || supplier.createdAt?.split('T')[0] || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Created By:</span>
                          <span className="text-slate-700">{supplier.createdBy || 'System Admin'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <Phone className="w-4 h-4 text-blue-600" />
                        Contact &amp; Communication Channels
                      </h4>
                      <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                        <div>
                          <span className="text-slate-400 font-semibold block">Contact Person:</span>
                          <span className="font-bold text-slate-900">{supplier.contactPerson || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Primary Mobile:</span>
                          <span className="font-mono font-bold text-slate-900">{supplier.phone || supplier.mobile || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Alternative Mobile:</span>
                          <span className="font-mono text-slate-700">{supplier.altPhone || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">WhatsApp:</span>
                          <span className="font-mono text-slate-700">{supplier.whatsapp || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Email Address:</span>
                          <span className="text-slate-900">{supplier.email || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold block">Office Landline:</span>
                          <span className="font-mono text-slate-700">{supplier.officePhone || '—'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-2 p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-blue-600" />
                        Warehouse &amp; Billing Address
                      </h4>
                      <p className="text-[11px] text-slate-800">
                        {supplier.addressLine1 || supplier.address || ''}
                        {supplier.addressLine2 ? `, ${supplier.addressLine2}` : ''}
                        {supplier.city ? `, ${supplier.city}` : ''}
                        {supplier.district ? ` (${supplier.district})` : ''}
                        {supplier.state ? `, ${supplier.state}` : ''}
                        {supplier.pincode ? ` - ${supplier.pincode}` : ''}
                      </p>
                    </div>

                    {supplier.notes && (
                      <div className="sm:col-span-2 p-3 bg-blue-50/60 rounded-xl border border-blue-200 text-blue-900 text-[11px]">
                        <span className="font-bold block mb-0.5">Supplier Notes &amp; Special Contract Terms:</span>
                        <p>{supplier.notes}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Tax & Compliance */}
                {activeTab === 'tax' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        Goods &amp; Services Tax (GST) Information
                      </h4>
                      <div className="space-y-2 pt-1 text-[11px]">
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">GSTIN:</span>
                          <span className="font-mono font-bold text-slate-900">{supplier.gstin || 'Unregistered'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">PAN Number:</span>
                          <span className="font-mono font-bold text-slate-900">{supplier.panNumber || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">GST Registration Type:</span>
                          <span className="font-semibold text-slate-800">{supplier.gstRegistrationType || 'Regular'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">State Code:</span>
                          <span className="font-mono text-slate-800">{supplier.stateCode || '27'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-blue-600" />
                        Drug Licenses &amp; Legal Authorizations
                      </h4>
                      <div className="space-y-2 pt-1 text-[11px]">
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">Retail Drug License (20B/21B):</span>
                          <span className="font-mono font-bold text-slate-900">{supplier.drugLicense || supplier.dlNumber || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">Wholesale Drug License:</span>
                          <span className="font-mono font-bold text-slate-900">{supplier.wholesaleLicense || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">License Expiry Date:</span>
                          <span className="font-semibold text-slate-800">{supplier.licenseExpiryDate || 'Permanent / Not Specified'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Business Constitution:</span>
                          <span className="font-semibold text-slate-800">{supplier.businessType || 'Private Limited'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. Banking & Financial */}
                {activeTab === 'bank' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-blue-600" />
                        Bank Disbursement Details
                      </h4>
                      <div className="space-y-2 pt-1 text-[11px]">
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">Bank Name:</span>
                          <span className="font-bold text-slate-900">{supplier.bankName || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">Account Holder Name:</span>
                          <span className="font-bold text-slate-900">{supplier.accountHolderName || supplier.companyName || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">Account Number:</span>
                          <span className="font-mono font-bold text-slate-900">{supplier.accountNumber || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">IFSC Code:</span>
                          <span className="font-mono font-bold text-slate-900">{supplier.ifscCode || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Vendor UPI ID:</span>
                          <span className="font-mono text-blue-700">{supplier.upiId || '—'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <IndianRupee className="w-4 h-4 text-emerald-600" />
                        Credit Terms &amp; Settlement Policy
                      </h4>
                      <div className="space-y-2 pt-1 text-[11px]">
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">Payment Terms:</span>
                          <span className="font-bold text-slate-900">{supplier.paymentTerms || 'Net 30'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">Credit Period:</span>
                          <span className="font-bold text-slate-900">{supplier.paymentTermsDays || 30} Days</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                          <span className="text-slate-500">Approved Credit Limit:</span>
                          <span className="font-mono font-bold text-blue-700">₹{(supplier.creditLimit || 500000).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Opening Balance:</span>
                          <span className="font-mono font-bold text-slate-900">₹{(supplier.openingBalance || 0).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. Purchase Invoices */}
                {activeTab === 'purchases' && (
                  <div className="space-y-3">
                    {purchases.length === 0 ? (
                      <div className="p-12 text-center text-slate-400">
                        <FileSpreadsheet className="w-10 h-10 mx-auto mb-2 text-slate-300 stroke-[1.5]" />
                        <p className="font-bold text-slate-700 text-xs">No Purchase Invoices Found</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Purchase bills recorded under this supplier will appear here automatically.
                        </p>
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-2xl overflow-hidden">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                            <tr>
                              <th className="py-2.5 px-3">Invoice #</th>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3 text-right">Items</th>
                              <th className="py-2.5 px-3 text-right">Total (₹)</th>
                              <th className="py-2.5 px-3 text-right">Paid (₹)</th>
                              <th className="py-2.5 px-3 text-right">Balance Due (₹)</th>
                              <th className="py-2.5 px-3 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {purchases.map((p, idx) => {
                              const invNo = p.purchaseInvoiceNumber || p.invoiceNumber || '—';
                              const pDate = p.purchaseDate ? p.purchaseDate.split('T')[0] : '—';
                              const itemCount = (p.items || []).length;
                              const pTot = p.totalAmount || 0;
                              const pPaid = p.paidAmount || 0;
                              const pDue = p.outstandingAmount || Math.max(0, pTot - pPaid);

                              return (
                                <tr key={idx} className="hover:bg-slate-50 transition">
                                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{invNo}</td>
                                  <td className="py-2.5 px-3 text-slate-600">{pDate}</td>
                                  <td className="py-2.5 px-3 text-right font-mono text-slate-700">{itemCount} items</td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{pTot.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                  <td className="py-2.5 px-3 text-right font-mono text-emerald-700">₹{pPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">₹{pDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                  <td className="py-2.5 px-3 text-center">
                                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                      p.paymentStatus === 'PAID' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                    }`}>
                                      {p.paymentStatus || (pDue <= 0 ? 'PAID' : 'PENDING')}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Payment History */}
                {activeTab === 'payments' && (
                  <div className="space-y-3">
                    {payments.length === 0 ? (
                      <div className="p-12 text-center text-slate-400">
                        <IndianRupee className="w-10 h-10 mx-auto mb-2 text-slate-300 stroke-[1.5]" />
                        <p className="font-bold text-slate-700 text-xs">No Payment Receipts Logged</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          When you record settlements or payments to this supplier, transaction vouchers will display here.
                        </p>
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-2xl overflow-hidden">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                            <tr>
                              <th className="py-2.5 px-3">Voucher #</th>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Payment Mode</th>
                              <th className="py-2.5 px-3">Reference / UTR</th>
                              <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                              <th className="py-2.5 px-3 text-right">Balance After</th>
                              <th className="py-2.5 px-3">Notes</th>
                              <th className="py-2.5 px-3 text-center">Voucher</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {payments.map((pay, idx) => (
                              <tr key={idx} className="hover:bg-slate-50 transition">
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{pay.id || pay._id}</td>
                                <td className="py-2.5 px-3 text-slate-600">{pay.paymentDate || pay.createdAt?.split('T')[0] || '—'}</td>
                                <td className="py-2.5 px-3 font-semibold text-slate-800">{pay.paymentMode || 'BANK_TRANSFER'}</td>
                                <td className="py-2.5 px-3 font-mono text-slate-600">{pay.referenceNumber || '—'}</td>
                                <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700">₹{Number(pay.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-700">₹{Number(pay.newBalance || pay.balanceAfterPayment || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                <td className="py-2.5 px-3 text-slate-500 text-[11px]">{pay.notes || '—'}</td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const pid = pay.id || pay._id || pay.paymentId;
                                      api.downloadFile(api.getSupplierPaymentPdfUrl(supplierId, pid), `supplier_payment_${pid}.pdf`, true).catch((err) => alert('Voucher PDF failed: ' + err.message));
                                    }}
                                    className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-[11px] font-bold"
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

                {/* 6. Running Ledger */}
                {activeTab === 'ledger' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-blue-600" />
                        Running Balance Account Ledger
                      </span>
                      <button
                        type="button"
                        onClick={handleDownloadStatement}
                        className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-bold text-[11px] transition flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Statement PDF</span>
                      </button>
                    </div>

                    <div className="border border-slate-200 rounded-2xl overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                          <tr>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3">Ref / Invoice #</th>
                            <th className="py-2.5 px-3">Particulars</th>
                            <th className="py-2.5 px-3 text-right">Debit (Payment ₹)</th>
                            <th className="py-2.5 px-3 text-right">Credit (Bill ₹)</th>
                            <th className="py-2.5 px-3 text-right">Running Due (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {ledger.map((l, idx) => (
                            <tr key={idx} className="hover:bg-slate-50 transition">
                              <td className="py-2 px-3 text-slate-600">{l.date}</td>
                              <td className="py-2 px-3 font-semibold text-slate-800">{l.type}</td>
                              <td className="py-2 px-3 font-mono font-bold text-slate-900">{l.refNumber}</td>
                              <td className="py-2 px-3 text-slate-700">{l.particulars}</td>
                              <td className="py-2 px-3 text-right font-mono text-emerald-700">
                                {l.debit > 0 ? `₹${l.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-slate-900">
                                {l.credit > 0 ? `₹${l.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-black text-rose-600">
                                ₹{l.runningBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition"
            >
              Close (Esc)
            </button>

            {isDue && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onSettlePayment) onSettlePayment(supplier);
                }}
                className="px-6 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                <span>Settle Payable (₹{(supplier.outstandingBalance || 0).toLocaleString('en-IN')})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
