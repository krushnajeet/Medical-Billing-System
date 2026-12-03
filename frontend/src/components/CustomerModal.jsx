import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import {
  User,
  UserPlus,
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
  Shield,
  Clock,
  Sparkles
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

const INDIAN_STATES = [
  'Maharashtra', 'Gujarat', 'Karnataka', 'Goa', 'Madhya Pradesh',
  'Andhra Pradesh', 'Telangana', 'Tamil Nadu', 'Kerala', 'Rajasthan',
  'Delhi (NCT)', 'Uttar Pradesh', 'West Bengal', 'Punjab', 'Haryana'
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const CUSTOMER_TYPES = [
  'Regular', 'Walk-in', 'Corporate', 'Senior Citizen', 'Monthly Chronic Care', 'VIP / Preferred'
];

export default function CustomerModal({
  isOpen,
  onClose,
  customer = null,
  onSaved,
  doctors = [],
  initialName = '',
  initialMobile = ''
}) {
  const [activeTab, setActiveTab] = useState('personal');
  const [formData, setFormData] = useState({
    customerId: '',
    patientId: '',
    name: '',
    firstName: '',
    middleName: '',
    lastName: '',
    gender: 'Male',
    dateOfBirth: '',
    age: '',
    bloodGroup: '',
    customerType: 'Regular',
    category: 'Regular Customer',
    mobile: '',
    altMobile: '',
    whatsapp: '',
    email: '',
    address: '',
    addressLine1: '',
    addressLine2: '',
    city: 'Pune',
    district: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    pincode: '',
    doctorName: '',
    preferredHospital: '',
    allergies: '',
    medicalConditions: '',
    currentMedications: '',
    medicalNotes: '',
    emergencyContactName: '',
    emergencyRelationship: '',
    emergencyMobile: '',
    emergencyAddress: '',
    gstin: '',
    creditLimit: 5000,
    openingBalance: 0,
    paymentPreference: 'Cash',
    discountPercent: 0,
    notes: '',
    status: 'ACTIVE',
    registeredBy: 'System Administrator',
    customFields: {}
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formSchema, setFormSchema] = useState(null);
  const nameInputRef = useRef(null);

  // Fetch published patient form schema for dynamic layout & custom fields
  useEffect(() => {
    if (isOpen) {
      api.getFormDetail('patient_form').then(res => {
        if (res && res.form) setFormSchema(res.form);
      }).catch(() => {});
    }
  }, [isOpen]);

  const isFieldInLayout = (key) => {
    if (!formSchema || !formSchema.sections) return true;
    for (const sec of formSchema.sections) {
      const f = (sec.fields || []).find(fld => fld.fieldKey === key);
      if (f) return f.isInLayout !== false;
    }
    return true;
  };

  const customFieldsList = [];
  if (formSchema && formSchema.sections) {
    for (const sec of formSchema.sections) {
      for (const fld of (sec.fields || [])) {
        if (fld.isCustom && fld.isInLayout !== false) {
          customFieldsList.push(fld);
        }
      }
    }
  }

  // Sync form state whenever modal opens or customer changes
  useEffect(() => {
    if (isOpen) {
      setError('');
      setActiveTab('personal');
      if (customer) {
        setFormData({
          customerId: customer.customerId || '',
          patientId: customer.patientId || customer.customerId || '',
          name: customer.name || '',
          firstName: customer.firstName || (customer.name ? customer.name.split(' ')[0] : ''),
          middleName: customer.middleName || '',
          lastName: customer.lastName || (customer.name && customer.name.split(' ').length > 1 ? customer.name.split(' ').slice(1).join(' ') : ''),
          gender: customer.gender || 'Male',
          dateOfBirth: customer.dateOfBirth || '',
          age: customer.age || '',
          bloodGroup: customer.bloodGroup || '',
          customerType: customer.customerType || 'Regular',
          category: customer.category || 'Regular Customer',
          mobile: customer.mobile || customer.phone || '',
          altMobile: customer.altMobile || '',
          whatsapp: customer.whatsapp || customer.mobile || customer.phone || '',
          email: customer.email || '',
          address: customer.address || customer.addressLine1 || '',
          addressLine1: customer.addressLine1 || customer.address || '',
          addressLine2: customer.addressLine2 || '',
          city: customer.city || 'Pune',
          district: customer.district || customer.city || 'Pune',
          state: customer.state || 'Maharashtra',
          country: customer.country || 'India',
          pincode: customer.pincode || '',
          doctorName: customer.doctorName || '',
          preferredHospital: customer.preferredHospital || '',
          allergies: customer.allergies || '',
          medicalConditions: customer.medicalConditions || '',
          currentMedications: customer.currentMedications || '',
          medicalNotes: customer.medicalNotes || '',
          emergencyContactName: customer.emergencyContactName || '',
          emergencyRelationship: customer.emergencyRelationship || '',
          emergencyMobile: customer.emergencyMobile || '',
          emergencyAddress: customer.emergencyAddress || '',
          gstin: customer.gstin || '',
          creditLimit: customer.creditLimit ?? 5000,
          openingBalance: customer.openingBalance ?? 0,
          paymentPreference: customer.paymentPreference || 'Cash',
          discountPercent: customer.discountPercent ?? 0,
          notes: customer.notes || '',
          status: customer.status || 'ACTIVE',
          registeredBy: customer.registeredBy || 'System Administrator',
          customFields: customer.customFields || customer.custom_fields || {}
        });
      } else {
        const initName = initialName || '';
        const nameParts = initName.trim().split(' ');
        setFormData({
          customerId: '',
          patientId: '',
          name: initName,
          firstName: nameParts[0] || '',
          middleName: '',
          lastName: nameParts.length > 1 ? nameParts.slice(1).join(' ') : '',
          gender: 'Male',
          dateOfBirth: '',
          age: '',
          bloodGroup: '',
          customerType: 'Regular',
          category: 'Regular Customer',
          mobile: initialMobile || '',
          altMobile: '',
          whatsapp: initialMobile || '',
          email: '',
          address: '',
          addressLine1: '',
          addressLine2: '',
          city: 'Pune',
          district: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          pincode: '',
          doctorName: '',
          preferredHospital: '',
          allergies: '',
          medicalConditions: '',
          currentMedications: '',
          medicalNotes: '',
          emergencyContactName: '',
          emergencyRelationship: '',
          emergencyMobile: '',
          emergencyAddress: '',
          gstin: '',
          creditLimit: 5000,
          openingBalance: 0,
          paymentPreference: 'Cash',
          discountPercent: 0,
          notes: '',
          status: 'ACTIVE',
          registeredBy: 'System Administrator',
          customFields: {}
        });
      }
      setTimeout(() => nameInputRef.current?.focus(), 150);
    }
  }, [isOpen, customer, initialName, initialMobile]);

  // Keyboard navigation: Escape to close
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

  // Handle Date of Birth change and auto-calculate Age
  const handleDobChange = (e) => {
    const dob = e.target.value;
    let computedAge = formData.age;
    if (dob) {
      try {
        const birthDate = new Date(dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        if (age >= 0 && age <= 125) {
          computedAge = age;
        }
      } catch {}
    }
    setFormData((prev) => ({ ...prev, dateOfBirth: dob, age: computedAge }));
  };

  const handleNameChange = (first, middle, last) => {
    const full = [first, middle, last].filter(Boolean).join(' ');
    setFormData((prev) => ({
      ...prev,
      firstName: first,
      middleName: middle,
      lastName: last,
      name: full
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setActiveTab('personal');
      setError('Customer Full Name is required.');
      return;
    }

    const mob = formData.mobile.replace(/[\s\-\+\(\)]/g, '');
    if (mob) {
      const validMob = /^[6-9]\d{9}$/.test(mob.slice(-10));
      if (!validMob) {
        setActiveTab('contact');
        setError('Please enter a valid 10-digit Indian Mobile Number starting with 6, 7, 8, or 9.');
        return;
      }
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setActiveTab('contact');
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...formData,
        name: trimmedName,
        mobile: mob.slice(-10),
        creditLimit: Number(formData.creditLimit) || 0,
        openingBalance: Number(formData.openingBalance) || 0,
        discountPercent: Number(formData.discountPercent) || 0,
        age: Number(formData.age) || 0
      };

      let res;
      if (customer && (customer.id || customer.customerId)) {
        res = await api.updateCustomer(customer.id || customer.customerId, payload);
      } else {
        res = await api.createCustomer(payload);
      }

      if (res.success && res.customer) {
        posSound.playSuccess();
        onSaved?.(res.customer);
        onClose();
      } else {
        throw new Error(res.message || 'Operation failed');
      }
    } catch (err) {
      setError(err.message || 'Failed to save customer record.');
      posSound.playWarning();
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const TABS = [
    { id: 'personal', label: '1. Personal Info', icon: User },
    { id: 'contact', label: '2. Contact & Address', icon: Phone },
    { id: 'medical', label: '3. Clinical & Allergies', icon: Heart },
    { id: 'emergency', label: '4. Emergency Contact', icon: AlertTriangle },
    { id: 'billing', label: '5. Credit & Category', icon: CreditCard },
    { id: 'additional', label: '6. Status & Notes', icon: FileText }
  ];

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 1. FIXED HEADER (shrink-0) */}
          <div className="shrink-0 bg-gradient-to-r from-teal-700 via-emerald-700 to-teal-800 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold text-white shadow-inner shrink-0">
                <UserPlus className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-black text-lg tracking-tight leading-tight">
                  {customer
                    ? getWindowTitle(WINDOW_IDS.EDIT_PATIENT, 'Edit Patient')
                    : getWindowTitle(WINDOW_IDS.ADD_PATIENT, 'Add Patient')}
                </h3>
                <p className="text-xs text-teal-100 font-medium mt-0.5">
                  Complete demographic, clinical alert, and credit limit configuration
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

          {/* Tab Navigation */}
          <div className="shrink-0 bg-slate-100/90 border-b border-slate-200 px-4 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Error Banner */}
          {error && (
            <div className="shrink-0 bg-rose-50 border-b border-rose-200 px-6 py-2.5 flex items-center gap-2 text-xs font-bold text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 2. SCROLLABLE BODY (flex-1 min-h-0 overflow-y-auto) */}
          <form id="customer-form" onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 text-xs text-slate-700">
            {/* TAB 1: PERSONAL INFORMATION */}
            {activeTab === 'personal' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      First Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={nameInputRef}
                      type="text"
                      required
                      placeholder="e.g. Ramesh"
                      value={formData.firstName}
                      onChange={(e) => handleNameChange(e.target.value, formData.middleName, formData.lastName)}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Middle Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Kumar"
                      value={formData.middleName}
                      onChange={(e) => handleNameChange(formData.firstName, e.target.value, formData.lastName)}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Last Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Verma"
                      value={formData.lastName}
                      onChange={(e) => handleNameChange(formData.firstName, formData.middleName, e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Gender</label>
                    <select
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-bold"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {isFieldInLayout('dateOfBirth') && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={formData.dateOfBirth}
                        onChange={handleDobChange}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Age (Years)</label>
                    <input
                      type="number"
                      min="0"
                      max="125"
                      placeholder="Calculated"
                      value={formData.age}
                      onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono font-bold"
                    />
                  </div>

                  {isFieldInLayout('bloodGroup') && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Blood Group</label>
                      <select
                        value={formData.bloodGroup}
                        onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-bold"
                      >
                        <option value="">Unknown / None</option>
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>{bg}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Customer / Patient Type</label>
                    <select
                      value={formData.customerType}
                      onChange={(e) => setFormData({ ...formData, customerType: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-bold"
                    >
                      {CUSTOMER_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Assigned Customer ID</label>
                    <input
                      type="text"
                      disabled
                      placeholder="Auto-generated on Save (e.g. CUST-0008)"
                      value={formData.customerId || 'Auto-generated on Save'}
                      className="w-full px-3.5 py-2 bg-slate-100 border border-slate-300 rounded-xl text-slate-500 font-mono font-bold"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: CONTACT & ADDRESS */}
            {activeTab === 'contact' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Primary Mobile <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="10-digit mobile (e.g. 9890012345)"
                      value={formData.mobile}
                      onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Alternate Phone</label>
                    <input
                      type="tel"
                      placeholder="Landline / Alt mobile"
                      value={formData.altMobile}
                      onChange={(e) => setFormData({ ...formData, altMobile: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">WhatsApp Number</label>
                    <input
                      type="tel"
                      placeholder="WhatsApp notifications"
                      value={formData.whatsapp}
                      onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="patient.email@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                  />
                </div>

                {isFieldInLayout('address') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Address Line 1</label>
                      <input
                        type="text"
                        placeholder="House / Flat No., Society / Building"
                        value={formData.addressLine1}
                        onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value, address: e.target.value })}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Address Line 2</label>
                      <input
                        type="text"
                        placeholder="Road, Area, Landmark"
                        value={formData.addressLine2}
                        onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {isFieldInLayout('city') && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">City</label>
                      <input
                        type="text"
                        placeholder="Pune"
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value, district: e.target.value })}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">District</label>
                    <input
                      type="text"
                      placeholder="Pune"
                      value={formData.district}
                      onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">State</label>
                    <select
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">PIN Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="411001"
                      value={formData.pincode}
                      onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono font-bold"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CLINICAL & ALLERGIES */}
            {activeTab === 'medical' && (
              <div className="space-y-4">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-2.5 text-xs text-amber-900">
                  <Shield className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Medical information is optional and stored securely for pharmacy contraindication warnings. Not a substitute for a doctor's diagnosis.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Preferred Prescribing Doctor</label>
                    <input
                      type="text"
                      list="doctors-list"
                      placeholder="Select or enter doctor name..."
                      value={formData.doctorName}
                      onChange={(e) => setFormData({ ...formData, doctorName: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                    />
                    <datalist id="doctors-list">
                      {doctors.map((d, i) => (
                        <option key={i} value={d.name || d.firstName} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Preferred Hospital / Clinic</label>
                    <input
                      type="text"
                      placeholder="e.g. Sancheti Hospital Pune / Ruby Hall"
                      value={formData.preferredHospital}
                      onChange={(e) => setFormData({ ...formData, preferredHospital: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-rose-700 mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    <span>Known Drug Allergies (Crucial for dispensing alerts)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Penicillin, Sulfa drugs, Aspirin, NSAIDs"
                    value={formData.allergies}
                    onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                    className="w-full px-3.5 py-2 bg-rose-50/50 border border-rose-300 rounded-xl focus:bg-white focus:border-rose-600 font-semibold text-rose-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Existing Medical Conditions</label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Type 2 Diabetes, Hypertension, Asthma"
                      value={formData.medicalConditions}
                      onChange={(e) => setFormData({ ...formData, medicalConditions: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Current Active Medications</label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Metformin 500mg BD, Telmisartan 40mg OD"
                      value={formData.currentMedications}
                      onChange={(e) => setFormData({ ...formData, currentMedications: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: EMERGENCY CONTACT */}
            {activeTab === 'emergency' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Emergency Contact Person</label>
                    <input
                      type="text"
                      placeholder="e.g. Sunita Verma"
                      value={formData.emergencyContactName}
                      onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Relationship</label>
                    <input
                      type="text"
                      placeholder="e.g. Spouse, Son, Father"
                      value={formData.emergencyRelationship}
                      onChange={(e) => setFormData({ ...formData, emergencyRelationship: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Emergency Mobile Number</label>
                    <input
                      type="tel"
                      placeholder="10-digit mobile"
                      value={formData.emergencyMobile}
                      onChange={(e) => setFormData({ ...formData, emergencyMobile: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Emergency Address / Landmark</label>
                  <input
                    type="text"
                    placeholder="Alternate residential address for emergencies"
                    value={formData.emergencyAddress}
                    onChange={(e) => setFormData({ ...formData, emergencyAddress: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600"
                  />
                </div>
              </div>
            )}

            {/* TAB 5: CREDIT & CATEGORY */}
            {activeTab === 'billing' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Customer Category</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-bold"
                    >
                      <option value="Regular Customer">Regular Customer</option>
                      <option value="Senior Citizen">Senior Citizen (5% Disc)</option>
                      <option value="Corporate / TPA Patient">Corporate / TPA Patient</option>
                      <option value="VIP / Preferred Patron">VIP / Preferred Patron</option>
                      <option value="Monthly Chronic Care">Monthly Chronic Care</option>
                      <option value="Walk-in Customer">Walk-in Customer</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Credit Limit (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={formData.creditLimit}
                      onChange={(e) => setFormData({ ...formData, creditLimit: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono font-bold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Customer Discount (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={formData.discountPercent}
                      onChange={(e) => setFormData({ ...formData, discountPercent: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Preferred Tender</label>
                    <select
                      value={formData.paymentPreference}
                      onChange={(e) => setFormData({ ...formData, paymentPreference: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-bold"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI / Digital</option>
                      <option value="Card">Debit / Credit Card</option>
                      <option value="Credit">Udhaar / Credit Ledger</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">GSTIN (Optional)</label>
                    <input
                      type="text"
                      placeholder="27AAAAA0000A1Z5"
                      value={formData.gstin}
                      onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-mono uppercase"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Opening Udhaar Balance (₹)</label>
                    <input
                      type="number"
                      step="1"
                      disabled={Boolean(customer)}
                      value={formData.openingBalance}
                      onChange={(e) => setFormData({ ...formData, openingBalance: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-100 border border-slate-300 rounded-xl font-mono font-bold text-slate-700"
                      title={customer ? "Opening balance can only be settled via Payment Transactions" : "Initial outstanding balance if migrating existing accounts"}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: STATUS & NOTES */}
            {activeTab === 'additional' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Account Status</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600 font-bold"
                    >
                      <option value="ACTIVE">ACTIVE (Can be billed at POS)</option>
                      <option value="INACTIVE">INACTIVE (Suspended account)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Registered By</label>
                    <input
                      type="text"
                      disabled
                      value={formData.registeredBy}
                      className="w-full px-3.5 py-2 bg-slate-100 border border-slate-300 rounded-xl text-slate-500 font-semibold"
                    />
                  </div>
                </div>

                {isFieldInLayout('notes') && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Internal Store Remarks & Preferences</label>
                    <textarea
                      rows={3}
                      placeholder="e.g. Always prefers generic substitution, delivery to security gate"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-teal-600"
                    />
                  </div>
                )}

                {/* Dynamic Custom Fields Section */}
                {customFieldsList.length > 0 && (
                  <div className="pt-4 border-t border-slate-200">
                    <h4 className="text-xs font-bold text-teal-800 mb-3 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-teal-600" /> Additional Custom Fields
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {customFieldsList.map(cf => (
                        <div key={cf.fieldKey}>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            {cf.fieldLabel} {cf.isRequired && <span className="text-red-500">*</span>}
                          </label>
                          {cf.options && cf.options.length > 0 ? (
                            <select
                              value={formData.customFields?.[cf.fieldKey] || ''}
                              onChange={(e) => setFormData(prev => ({
                                ...prev,
                                customFields: { ...(prev.customFields || {}), [cf.fieldKey]: e.target.value }
                              }))}
                              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold"
                            >
                              <option value="">Select {cf.fieldLabel}</option>
                              {cf.options.map(opt => (
                                <option key={opt.value || opt} value={opt.value || opt}>{opt.label || opt.value || opt}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={cf.fieldType === 'integer' || cf.fieldType === 'decimal' || cf.fieldType === 'currency' ? 'number' : cf.fieldType === 'date' ? 'date' : 'text'}
                              placeholder={cf.placeholder || cf.fieldLabel}
                              value={formData.customFields?.[cf.fieldKey] || ''}
                              onChange={(e) => setFormData(prev => ({
                                ...prev,
                                customFields: { ...(prev.customFields || {}), [cf.fieldKey]: e.target.value }
                              }))}
                              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                            />
                          )}
                          {cf.helpText && <p className="text-[10px] text-slate-400 mt-0.5">{cf.helpText}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>

          {/* 3. STICKY ACTION FOOTER (shrink-0) */}
          <div className="shrink-0 p-4 sm:p-5 bg-white border-t border-slate-200 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-mono">
              Press <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-600">Esc</kbd> to discard
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="customer-form"
                disabled={loading}
                className="px-6 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-teal-700/25 flex items-center gap-2 active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{loading ? 'Saving Record...' : customer ? 'Update Profile' : 'Register Customer'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
