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
  Plus,
  Trash2,
  Upload,
  Globe,
  Tag,
  Calendar,
  IndianRupee,
  Lock
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

const INDIAN_STATES = [
  'Maharashtra', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi (NCT)', 'Chandigarh', 'Jammu and Kashmir', 'Ladakh', 'Puducherry'
];

const SUPPLIER_TYPES = [
  'Distributor', 'Wholesaler', 'Manufacturer', 'Stockist', 'Importer', 'Retailer'
];

const SUPPLIER_CATEGORIES = [
  'Pharmaceutical', 'Surgical & Consumables', 'Generic Medicines',
  'Ayurvedic & Herbal', 'Medical Devices', 'OTC & Wellness', 'Vaccines & Cold Chain'
];

const BUSINESS_TYPES = [
  'Private Limited', 'Partnership Firm', 'Proprietorship',
  'Public Limited', 'Limited Liability Partnership (LLP)'
];

const GST_REG_TYPES = [
  'Regular', 'Composition', 'Consumer', 'Unregistered', 'Special Economic Zone (SEZ)'
];

export default function SupplierModal({
  isOpen,
  onClose,
  supplier = null,
  onSupplierSaved
}) {
  const [activeTab, setActiveTab] = useState('basic');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    companyName: '',
    supplierType: 'Distributor',
    contactPerson: '',
    businessRegNumber: '',
    category: 'Pharmaceutical',
    status: 'ACTIVE',
    phone: '',
    altPhone: '',
    whatsapp: '',
    email: '',
    website: '',
    officePhone: '',
    address: '',
    addressLine1: '',
    addressLine2: '',
    city: 'Pune',
    district: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    pincode: '',
    gstin: '',
    panNumber: '',
    gstRegistrationType: 'Regular',
    stateCode: '27',
    drugLicense: '',
    wholesaleLicense: '',
    licenseExpiryDate: '',
    businessType: 'Private Limited',
    openingBalance: 0,
    creditLimit: 500000,
    paymentTermsDays: 30,
    paymentTerms: 'Net 30',
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    ifscCode: '',
    upiId: '',
    registrationDate: new Date().toISOString().split('T')[0],
    notes: '',
    documents: []
  });

  useEffect(() => {
    if (!isOpen) return;

    if (supplier) {
      setForm({
        companyName: supplier.companyName || supplier.name || '',
        supplierType: supplier.supplierType || 'Distributor',
        contactPerson: supplier.contactPerson || '',
        businessRegNumber: supplier.businessRegNumber || '',
        category: supplier.category || 'Pharmaceutical',
        status: supplier.status || 'ACTIVE',
        phone: supplier.phone || supplier.mobile || '',
        altPhone: supplier.altPhone || '',
        whatsapp: supplier.whatsapp || '',
        email: supplier.email || '',
        website: supplier.website || '',
        officePhone: supplier.officePhone || '',
        address: supplier.address || '',
        addressLine1: supplier.addressLine1 || supplier.address || '',
        addressLine2: supplier.addressLine2 || '',
        city: supplier.city || 'Pune',
        district: supplier.district || 'Pune',
        state: supplier.state || 'Maharashtra',
        country: supplier.country || 'India',
        pincode: supplier.pincode || '',
        gstin: supplier.gstin || '',
        panNumber: supplier.panNumber || '',
        gstRegistrationType: supplier.gstRegistrationType || 'Regular',
        stateCode: supplier.stateCode || '27',
        drugLicense: supplier.drugLicense || supplier.dlNumber || '',
        wholesaleLicense: supplier.wholesaleLicense || '',
        licenseExpiryDate: supplier.licenseExpiryDate || '',
        businessType: supplier.businessType || 'Private Limited',
        openingBalance: supplier.openingBalance || 0,
        creditLimit: supplier.creditLimit || 500000,
        paymentTermsDays: supplier.paymentTermsDays || 30,
        paymentTerms: supplier.paymentTerms || 'Net 30',
        bankName: supplier.bankName || '',
        accountHolderName: supplier.accountHolderName || supplier.companyName || '',
        accountNumber: supplier.accountNumber || '',
        ifscCode: supplier.ifscCode || '',
        upiId: supplier.upiId || '',
        registrationDate: supplier.registrationDate || (supplier.createdAt ? supplier.createdAt.split('T')[0] : ''),
        notes: supplier.notes || '',
        documents: supplier.documents || []
      });
    } else {
      setForm({
        companyName: '',
        supplierType: 'Distributor',
        contactPerson: '',
        businessRegNumber: '',
        category: 'Pharmaceutical',
        status: 'ACTIVE',
        phone: '',
        altPhone: '',
        whatsapp: '',
        email: '',
        website: '',
        officePhone: '',
        address: '',
        addressLine1: '',
        addressLine2: '',
        city: 'Pune',
        district: 'Pune',
        state: 'Maharashtra',
        country: 'India',
        pincode: '',
        gstin: '',
        panNumber: '',
        gstRegistrationType: 'Regular',
        stateCode: '27',
        drugLicense: '',
        wholesaleLicense: '',
        licenseExpiryDate: '',
        businessType: 'Private Limited',
        openingBalance: 0,
        creditLimit: 500000,
        paymentTermsDays: 30,
        paymentTerms: 'Net 30',
        bankName: '',
        accountHolderName: '',
        accountNumber: '',
        ifscCode: '',
        upiId: '',
        registrationDate: new Date().toISOString().split('T')[0],
        notes: '',
        documents: []
      });
    }

    setActiveTab('basic');
    setErrorMsg('');

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, supplier]);

  if (!isOpen) return null;

  const updateForm = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      // Auto PAN extraction from GSTIN if 15 chars
      if (field === 'gstin') {
        const cleanGst = String(value || '').trim().toUpperCase();
        if (cleanGst.length >= 12 && !prev.panNumber) {
          next.panNumber = cleanGst.substring(2, 12);
        }
        if (cleanGst.length >= 2 && cleanGst.substring(0, 2).match(/^\d+$/)) {
          next.stateCode = cleanGst.substring(0, 2);
        }
      }
      return next;
    });
  };

  const handleDocUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Document size must not exceed 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const newDoc = {
        id: `doc-${Date.now()}`,
        name: file.name,
        size: file.size,
        data: reader.result,
        uploadedAt: new Date().toISOString()
      };
      setForm((prev) => ({
        ...prev,
        documents: [...(prev.documents || []), newDoc]
      }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const removeDoc = (id) => {
    setForm((prev) => ({
      ...prev,
      documents: (prev.documents || []).filter((d) => d.id !== id)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.companyName.trim()) {
      setActiveTab('basic');
      setErrorMsg('Company / Supplier Name is required.');
      return;
    }

    const cleanMob = form.phone.replace(/[\s\-\+\(\)]/g, '');
    if (!cleanMob || !/^[6-9]\d{9}$/.test(cleanMob.slice(-10))) {
      setActiveTab('contact');
      setErrorMsg('Please enter a valid 10-digit Indian Mobile Number (starting with 6, 7, 8, 9).');
      return;
    }

    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setActiveTab('contact');
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (form.gstin && form.gstin.trim().length !== 15) {
      setActiveTab('tax');
      setErrorMsg('GSTIN must be exactly 15 characters long.');
      return;
    }

    setLoading(true);
    posSound.playClick();

    try {
      if (supplier) {
        const sid = supplier.id || supplier.supplierId;
        const res = await api.updateSupplier(sid, form);
        if (res.success) {
          posSound.playSuccess();
          if (onSupplierSaved) onSupplierSaved();
          onClose();
        } else {
          setErrorMsg(res.message || 'Failed to update supplier.');
          posSound.playWarning();
        }
      } else {
        const res = await api.createSupplier(form);
        if (res.success) {
          posSound.playSuccess();
          if (onSupplierSaved) onSupplierSaved();
          onClose();
        } else {
          setErrorMsg(res.message || 'Failed to register supplier.');
          posSound.playWarning();
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Server error saving supplier details.');
      posSound.playWarning();
    } finally {
      setLoading(false);
    }
  };

  const TABS = [
    { id: 'basic', label: '1. Basic Info', icon: Building2 },
    { id: 'contact', label: '2. Contact', icon: Phone },
    { id: 'address', label: '3. Address', icon: MapPin },
    { id: 'tax', label: '4. Tax & Licenses', icon: ShieldCheck },
    { id: 'financial', label: '5. Financial & Bank', icon: CreditCard },
    { id: 'additional', label: '6. Notes & Attachments', icon: FileText }
  ];

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-base leading-tight">
                    {supplier
                      ? getWindowTitle(WINDOW_IDS.EDIT_SUPPLIER, 'Edit Supplier')
                      : getWindowTitle(WINDOW_IDS.ADD_SUPPLIER, 'Add Supplier')}
                  </h3>
                  <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white/20 font-bold border border-white/30 text-white">
                    {supplier ? (supplier.supplierId || supplier.id) : 'AUTO-GEN'}
                  </span>
                </div>
                <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                  Aarogyam ERP • Pharmaceutical Distributors &amp; Medical Wholesalers Directory
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition active:scale-95"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Tab Bar */}
          <div className="shrink-0 bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Form Content */}
          <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs text-slate-700">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-800 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Tab 1: Basic Information */}
              {activeTab === 'basic' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Company / Supplier Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.companyName}
                        onChange={(e) => updateForm('companyName', e.target.value)}
                        placeholder="e.g. Cipla Healthcare Distributors Ltd."
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Supplier Type <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={form.supplierType}
                        onChange={(e) => updateForm('supplierType', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      >
                        {SUPPLIER_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Supplier Category
                      </label>
                      <select
                        value={form.category}
                        onChange={(e) => updateForm('category', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      >
                        {SUPPLIER_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Contact Person Name
                      </label>
                      <input
                        type="text"
                        value={form.contactPerson}
                        onChange={(e) => updateForm('contactPerson', e.target.value)}
                        placeholder="e.g. Rajesh Sharma (Area Manager)"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Business Registration / CIN Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={form.businessRegNumber}
                        onChange={(e) => updateForm('businessRegNumber', e.target.value)}
                        placeholder="e.g. U24239MH2010PTC123456"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Supplier Status
                      </label>
                      <select
                        value={form.status}
                        onChange={(e) => updateForm('status', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="ACTIVE">ACTIVE (Operational Vendor)</option>
                        <option value="INACTIVE">INACTIVE (Dormant / Blocked)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Contact Information */}
              {activeTab === 'contact' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Primary Mobile Number <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="tel"
                          required
                          value={form.phone}
                          onChange={(e) => updateForm('phone', e.target.value)}
                          placeholder="e.g. 9822012345 (10-digits)"
                          className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Alternative Mobile Number (Optional)
                      </label>
                      <input
                        type="tel"
                        value={form.altPhone}
                        onChange={(e) => updateForm('altPhone', e.target.value)}
                        placeholder="e.g. 9822099999"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        WhatsApp Number (Optional)
                      </label>
                      <input
                        type="tel"
                        value={form.whatsapp}
                        onChange={(e) => updateForm('whatsapp', e.target.value)}
                        placeholder="e.g. 9822012345 for order invoices"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Email Address (Optional)
                      </label>
                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) => updateForm('email', e.target.value)}
                          placeholder="orders@cipladistributors.com"
                          className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Website (Optional)
                      </label>
                      <div className="relative">
                        <Globe className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="url"
                          value={form.website}
                          onChange={(e) => updateForm('website', e.target.value)}
                          placeholder="https://www.ciplapharma.com"
                          className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Office Landline Phone (Optional)
                      </label>
                      <input
                        type="tel"
                        value={form.officePhone}
                        onChange={(e) => updateForm('officePhone', e.target.value)}
                        placeholder="020-27471234"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: Address Information */}
              {activeTab === 'address' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Warehouse / Office Address Line 1
                      </label>
                      <input
                        type="text"
                        value={form.addressLine1}
                        onChange={(e) => updateForm('addressLine1', e.target.value)}
                        placeholder="Plot No. 42, Sector 10, MIDC Industrial Area"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Address Line 2 (Optional)
                      </label>
                      <input
                        type="text"
                        value={form.addressLine2}
                        onChange={(e) => updateForm('addressLine2', e.target.value)}
                        placeholder="Near Tata Motors, Bhosari"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        City
                      </label>
                      <input
                        type="text"
                        value={form.city}
                        onChange={(e) => updateForm('city', e.target.value)}
                        placeholder="Pune"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        District
                      </label>
                      <input
                        type="text"
                        value={form.district}
                        onChange={(e) => updateForm('district', e.target.value)}
                        placeholder="Pune"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        State
                      </label>
                      <select
                        value={form.state}
                        onChange={(e) => updateForm('state', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        PIN Code
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={form.pincode}
                        onChange={(e) => updateForm('pincode', e.target.value)}
                        placeholder="411026"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 4: Tax & Business Information */}
              {activeTab === 'tax' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        GSTIN Number (15 Characters)
                      </label>
                      <input
                        type="text"
                        maxLength={15}
                        value={form.gstin}
                        onChange={(e) => updateForm('gstin', e.target.value.toUpperCase())}
                        placeholder="27AAAAA0000A1Z5"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold uppercase text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        PAN Number
                      </label>
                      <input
                        type="text"
                        maxLength={10}
                        value={form.panNumber}
                        onChange={(e) => updateForm('panNumber', e.target.value.toUpperCase())}
                        placeholder="AAAAA0000A"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold uppercase text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        GST Registration Type
                      </label>
                      <select
                        value={form.gstRegistrationType}
                        onChange={(e) => updateForm('gstRegistrationType', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      >
                        {GST_REG_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Constitution / Business Type
                      </label>
                      <select
                        value={form.businessType}
                        onChange={(e) => updateForm('businessType', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      >
                        {BUSINESS_TYPES.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Drug License Number (20B / 21B)
                      </label>
                      <input
                        type="text"
                        value={form.drugLicense}
                        onChange={(e) => updateForm('drugLicense', e.target.value)}
                        placeholder="MH-PUN-20B-12345"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Wholesale License Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={form.wholesaleLicense}
                        onChange={(e) => updateForm('wholesaleLicense', e.target.value)}
                        placeholder="MH-PUN-21B-67890"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        License Expiry Date (Optional)
                      </label>
                      <input
                        type="date"
                        value={form.licenseExpiryDate}
                        onChange={(e) => updateForm('licenseExpiryDate', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 5: Financial Information & Banking */}
              {activeTab === 'financial' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Opening Balance (₹ Payable)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.openingBalance}
                        onChange={(e) => updateForm('openingBalance', parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Credit Limit (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={form.creditLimit}
                        onChange={(e) => updateForm('creditLimit', parseFloat(e.target.value) || 0)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Payment Terms (Days)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="365"
                        value={form.paymentTermsDays}
                        onChange={(e) => {
                          const days = parseInt(e.target.value) || 30;
                          updateForm('paymentTermsDays', days);
                          updateForm('paymentTerms', `Net ${days}`);
                        }}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        value={form.bankName}
                        onChange={(e) => updateForm('bankName', e.target.value)}
                        placeholder="e.g. HDFC Bank Ltd. / SBI"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Account Holder Name
                      </label>
                      <input
                        type="text"
                        value={form.accountHolderName}
                        onChange={(e) => updateForm('accountHolderName', e.target.value)}
                        placeholder="e.g. Cipla Healthcare Distributors"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Bank Account Number
                      </label>
                      <input
                        type="text"
                        value={form.accountNumber}
                        onChange={(e) => updateForm('accountNumber', e.target.value)}
                        placeholder="50200012345678"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        IFSC Code (11 Characters)
                      </label>
                      <input
                        type="text"
                        maxLength={11}
                        value={form.ifscCode}
                        onChange={(e) => updateForm('ifscCode', e.target.value.toUpperCase())}
                        placeholder="HDFC0000123"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold uppercase text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Vendor UPI ID (Optional)
                      </label>
                      <input
                        type="text"
                        value={form.upiId}
                        onChange={(e) => updateForm('upiId', e.target.value)}
                        placeholder="cipladist@okaxis"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 6: Notes & Documents */}
              {activeTab === 'additional' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Supplier Notes &amp; Terms
                    </label>
                    <textarea
                      rows={3}
                      value={form.notes}
                      onChange={(e) => updateForm('notes', e.target.value)}
                      placeholder="Special discount agreements, delivery schedules, return policies, or remarks..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="font-bold text-[11px] text-slate-700">
                        License &amp; Agreement Documents (PDF / Images)
                      </label>
                      <label className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-[11px] font-bold cursor-pointer transition flex items-center gap-1 active:scale-95">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload File</span>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={handleDocUpload}
                        />
                      </label>
                    </div>

                    {form.documents && form.documents.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {form.documents.map((doc) => (
                          <div
                            key={doc.id}
                            className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-xs text-slate-900 block truncate">
                                {doc.name}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {(doc.size / 1024).toFixed(0)} KB • Attached
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeDoc(doc.id)}
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg transition"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 border border-dashed border-slate-200 rounded-2xl text-center text-slate-400 text-xs">
                        No files uploaded. You can attach Wholesale Drug License, GST Registration, or Rate Contracts.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400">
                Fields marked with <span className="text-rose-500 font-bold">*</span> are mandatory
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition"
                >
                  Cancel (Esc)
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{loading ? 'Saving...' : supplier ? 'Update Supplier' : 'Save Supplier'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
