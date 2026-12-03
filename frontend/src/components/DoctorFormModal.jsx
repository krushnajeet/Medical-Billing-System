import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import {
  User,
  Stethoscope,
  Building2,
  IndianRupee,
  Calendar,
  Clock,
  MapPin,
  Lock,
  FileText,
  Upload,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Eye,
  Camera,
  Award,
  Phone,
  Mail,
  ShieldCheck,
  Check,
  AlertCircle
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi (NCT)', 'Chandigarh', 'Jammu and Kashmir', 'Ladakh', 'Puducherry'
];

const MEDICAL_COUNCILS = [
  'National Medical Commission (NMC)',
  'Maharashtra Medical Council',
  'Delhi Medical Council',
  'Karnataka Medical Council',
  'Tamil Nadu Medical Council',
  'West Bengal Medical Council',
  'Gujarat Medical Council',
  'Uttar Pradesh Medical Council',
  'Andhra Pradesh Medical Council',
  'Kerala State Medical Councils',
  'Rajasthan Medical Council',
  'Madhya Pradesh Medical Council',
  'Medical Council of India (MCI)'
];

const DEPARTMENTS = [
  'General Medicine', 'Cardiology', 'Orthopaedics', 'Neurology', 'Paediatrics',
  'Obstetrics & Gynaecology', 'Dermatology', 'Ophthalmology', 'ENT (Otolaryngology)',
  'General Surgery', 'Gastroenterology', 'Pulmonology', 'Psychiatry', 'Urology',
  'Nephrology', 'Endocrinology & Diabetology', 'Oncology', 'Dental Surgery',
  'Ayurveda & Integrative Medicine', 'Homoeopathy', 'Physiotherapy & Rehab'
];

const SPECIALIZATIONS = [
  'General Physician', 'Cardiologist', 'Orthopaedic Surgeon', 'Neurologist',
  'Paediatrician', 'Gynaecologist & Obstetrician', 'Dermatologist & Cosmetologist',
  'Ophthalmologist', 'ENT Specialist', 'General Surgeon', 'Gastroenterologist',
  'Pulmonologist / Chest Physician', 'Psychiatrist', 'Urologist', 'Nephrologist',
  'Diabetologist', 'Ayurvedic Physician', 'Homoeopath', 'Dentist', 'Radiologist'
];

const DAYS_OF_WEEK = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
];

const DEFAULT_SCHEDULES = DAYS_OF_WEEK.map((day) => ({
  day,
  enabled: day !== 'Sunday',
  morningStart: '09:00',
  morningEnd: '13:00',
  eveningStart: '17:00',
  eveningEnd: '21:00',
  breakStart: '13:00',
  breakEnd: '17:00',
  maxCapacity: 30
}));

export default function DoctorFormModal({
  isOpen,
  onClose,
  doctorId = null,
  onSaved
}) {
  const [activeTab, setActiveTab] = useState('basic');
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [regStatus, setRegStatus] = useState({ checking: false, exists: false, msg: '' });

  // Profile Photo input
  const fileInputRef = useRef(null);

  // Form State
  const [form, setForm] = useState({
    // Basic
    doctorId: '',
    photoUrl: '',
    firstName: '',
    middleName: '',
    lastName: '',
    gender: 'Male',
    dob: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    bloodGroup: '',

    // Professional
    registrationNumber: '',
    medicalCouncil: 'Maharashtra Medical Council',
    registrationState: 'Maharashtra',
    qualifications: [{ degree: 'MBBS', institution: '', year: '', remarks: '' }],
    specialization: 'General Physician',
    subSpecialization: '',
    experienceYears: 5,
    previousHospital: '',
    designation: 'Consultant Physician',
    biography: '',

    // Hospital
    clinicHospitalName: 'City Care Hospital & OPD',
    department: 'General Medicine',
    branch: 'Main Hospital',
    roomNumber: 'OPD-102',
    employmentType: 'Full-time',
    joiningDate: new Date().toISOString().split('T')[0],
    availabilityStatus: 'Available',

    // Consultation Fees
    fees: {
      generalFee: 500,
      followUpFee: 300,
      emergencyFee: 1000,
      videoFee: 600,
      durationMinutes: 15,
      followUpValidityDays: 7,
      gstApplicable: false,
      gstPercent: 0
    },

    // Working Schedule
    schedules: JSON.parse(JSON.stringify(DEFAULT_SCHEDULES)),

    // Address
    addressLine1: '',
    addressLine2: '',
    city: 'Pune',
    district: 'Pune',
    state: 'Maharashtra',
    pincode: '411001',
    country: 'India',

    // Account & Documents
    account: {
      username: '',
      password: '',
      confirmPassword: '',
      role: 'Doctor',
      accountStatus: 'Active'
    },
    documents: []
  });

  // Load next doctor ID or existing doctor details
  useEffect(() => {
    if (!isOpen) return;

    setErrorMsg('');
    setSuccessMsg('');
    setActiveTab('basic');

    if (doctorId) {
      setInitialLoading(true);
      api.getDoctor(doctorId)
        .then((res) => {
          if (res.success && res.doctor) {
            const d = res.doctor;
            setForm({
              id: d.id || d._id,
              doctorId: d.doctorId || '',
              photoUrl: d.photoUrl || '',
              firstName: d.firstName || '',
              middleName: d.middleName || '',
              lastName: d.lastName || '',
              gender: d.gender || 'Male',
              dob: d.dob || '',
              mobile: d.mobile || d.phone || '',
              alternateMobile: d.alternateMobile || '',
              email: d.email || '',
              bloodGroup: d.bloodGroup || '',
              registrationNumber: d.registrationNumber || '',
              medicalCouncil: d.medicalCouncil || 'Maharashtra Medical Council',
              registrationState: d.registrationState || 'Maharashtra',
              qualifications: (d.qualifications && d.qualifications.length > 0)
                ? d.qualifications
                : [{ degree: d.qualification || 'MBBS', institution: '', year: '', remarks: '' }],
              specialization: d.specialization || 'General Physician',
              subSpecialization: d.subSpecialization || '',
              experienceYears: d.experienceYears ?? 5,
              previousHospital: d.previousHospital || '',
              designation: d.designation || 'Consultant Physician',
              biography: d.biography || '',
              clinicHospitalName: d.clinicHospitalName || d.clinicName || 'City Care Hospital & OPD',
              department: d.department || 'General Medicine',
              branch: d.branch || 'Main Hospital',
              roomNumber: d.roomNumber || '',
              employmentType: d.employmentType || 'Full-time',
              joiningDate: d.joiningDate || '',
              availabilityStatus: d.availabilityStatus || 'Available',
              fees: d.fees || {
                generalFee: d.generalFee || 500,
                followUpFee: d.followUpFee || 300,
                emergencyFee: d.emergencyFee || 1000,
                videoFee: d.videoFee || 600,
                durationMinutes: 15,
                followUpValidityDays: 7,
                gstApplicable: false,
                gstPercent: 0
              },
              schedules: (d.schedules && d.schedules.length > 0)
                ? d.schedules
                : JSON.parse(JSON.stringify(DEFAULT_SCHEDULES)),
              addressLine1: d.addressLine1 || d.address || '',
              addressLine2: d.addressLine2 || '',
              city: d.city || 'Pune',
              district: d.district || 'Pune',
              state: d.state || 'Maharashtra',
              pincode: d.pincode || '',
              country: d.country || 'India',
              account: {
                username: d.account?.username || '',
                password: '',
                confirmPassword: '',
                role: d.account?.role || 'Doctor',
                accountStatus: d.account?.accountStatus || 'Active'
              },
              documents: d.documents || []
            });
          }
        })
        .catch((err) => {
          setErrorMsg(err.message || 'Failed to load doctor details');
        })
        .finally(() => setInitialLoading(false));
    } else {
      // Auto-generate next Doctor ID
      api.getNextDoctorId()
        .then((res) => {
          if (res.success && res.doctorId) {
            setForm((prev) => ({ ...prev, doctorId: res.doctorId }));
          }
        })
        .catch(() => {});
    }
  }, [isOpen, doctorId]);

  // Real-time Medical Registration Number Uniqueness Check (debounced)
  useEffect(() => {
    const reg = form.registrationNumber.trim();
    if (!reg || reg.length < 3) {
      setRegStatus({ checking: false, exists: false, msg: '' });
      return;
    }
    const timer = setTimeout(() => {
      setRegStatus((prev) => ({ ...prev, checking: true }));
      api.validateDoctorRegNo(reg, form.id || form.doctorId)
        .then((res) => {
          if (res.exists) {
            setRegStatus({ checking: false, exists: true, msg: 'Registration number already registered!' });
          } else {
            setRegStatus({ checking: false, exists: false, msg: 'Registration number verified unique' });
          }
        })
        .catch(() => {
          setRegStatus({ checking: false, exists: false, msg: '' });
        });
    }, 400);

    return () => clearTimeout(timer);
  }, [form.registrationNumber, form.id, form.doctorId]);

  if (!isOpen) return null;

  // Helpers
  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateFee = (field, value) => {
    setForm((prev) => ({
      ...prev,
      fees: { ...prev.fees, [field]: value }
    }));
  };

  const updateAccount = (field, value) => {
    setForm((prev) => ({
      ...prev,
      account: { ...prev.account, [field]: value }
    }));
  };

  // Profile Photo Upload (converts to data URL with 2MB limit)
  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert('Photo size must not exceed 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateForm('photoUrl', reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Document Upload
  const handleDocUpload = (e, docType) => {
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
        docType,
        fileName: file.name,
        fileSize: file.size,
        fileData: reader.result,
        uploadedAt: new Date().toISOString()
      };
      setForm((prev) => ({
        ...prev,
        documents: [...prev.documents.filter((d) => d.docType !== docType), newDoc]
      }));
    };
    reader.readAsDataURL(file);
  };

  const removeDoc = (docType) => {
    setForm((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.docType !== docType)
    }));
  };

  // Qualifications list
  const addQualification = () => {
    setForm((prev) => ({
      ...prev,
      qualifications: [...prev.qualifications, { degree: '', institution: '', year: '', remarks: '' }]
    }));
  };

  const updateQualification = (idx, field, val) => {
    setForm((prev) => {
      const q = [...prev.qualifications];
      q[idx] = { ...q[idx], [field]: val };
      return { ...prev, qualifications: q };
    });
  };

  const removeQualification = (idx) => {
    setForm((prev) => ({
      ...prev,
      qualifications: prev.qualifications.filter((_, i) => i !== idx)
    }));
  };

  // Schedules
  const updateSchedule = (idx, field, val) => {
    setForm((prev) => {
      const s = [...prev.schedules];
      s[idx] = { ...s[idx], [field]: val };
      return { ...prev, schedules: s };
    });
  };

  // Overlap validator warning
  const getScheduleWarning = (s) => {
    if (!s.enabled) return null;
    if (s.morningStart >= s.morningEnd) return 'Morning end must be after start';
    if (s.eveningStart >= s.eveningEnd) return 'Evening end must be after start';
    if (s.morningEnd > s.eveningStart) return 'Morning and evening shifts overlap';
    return null;
  };

  // Reset form
  const handleReset = () => {
    if (confirm('Are you sure you want to reset all entered doctor details?')) {
      posSound.playClick();
      setForm({
        doctorId: '',
        photoUrl: '',
        firstName: '',
        middleName: '',
        lastName: '',
        gender: 'Male',
        dob: '',
        mobile: '',
        alternateMobile: '',
        email: '',
        bloodGroup: '',
        registrationNumber: '',
        medicalCouncil: 'Maharashtra Medical Council',
        registrationState: 'Maharashtra',
        qualifications: [{ degree: 'MBBS', institution: '', year: '', remarks: '' }],
        specialization: 'General Physician',
        subSpecialization: '',
        experienceYears: 5,
        previousHospital: '',
        designation: 'Consultant Physician',
        biography: '',
        clinicHospitalName: 'City Care Hospital & OPD',
        department: 'General Medicine',
        branch: 'Main Hospital',
        roomNumber: 'OPD-102',
        employmentType: 'Full-time',
        joiningDate: new Date().toISOString().split('T')[0],
        availabilityStatus: 'Available',
        fees: {
          generalFee: 500,
          followUpFee: 300,
          emergencyFee: 1000,
          videoFee: 600,
          durationMinutes: 15,
          followUpValidityDays: 7,
          gstApplicable: false,
          gstPercent: 0
        },
        schedules: JSON.parse(JSON.stringify(DEFAULT_SCHEDULES)),
        addressLine1: '',
        addressLine2: '',
        city: 'Pune',
        district: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
        country: 'India',
        account: {
          username: '',
          password: '',
          confirmPassword: '',
          role: 'Doctor',
          accountStatus: 'Active'
        },
        documents: []
      });
      api.getNextDoctorId().then((res) => {
        if (res.success) updateForm('doctorId', res.doctorId);
      });
    }
  };

  // Keyboard navigation: Escape to close, Ctrl+S to save
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        handleSubmit(e);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, form]);

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    // Validation checks
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    if (!firstName) {
      setActiveTab('basic');
      setErrorMsg('First Name is required.');
      return;
    }

    if (form.mobile.trim()) {
      const mob = form.mobile.replace(/[\s\-\+\(\)]/g, '');
      const validMob = /^[6-9]\d{9}$/.test(mob.slice(-10));
      if (!validMob) {
        setActiveTab('basic');
        setErrorMsg('Please enter a valid 10-digit Indian Mobile Number starting with 6, 7, 8, or 9.');
        return;
      }
    }

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setActiveTab('basic');
      setErrorMsg('Please enter a valid Email Address.');
      return;
    }

    if (!form.registrationNumber.trim()) {
      setActiveTab('professional');
      setErrorMsg('Medical Council Registration Number is required.');
      return;
    }

    if (regStatus.exists) {
      setActiveTab('professional');
      setErrorMsg('This Medical Registration Number is already registered with another doctor.');
      return;
    }

    // Password matching if filled
    if (form.account.password && form.account.password !== form.account.confirmPassword) {
      setActiveTab('account');
      setErrorMsg('Account Password and Confirm Password do not match.');
      return;
    }

    // Schedule validation
    for (const sc of form.schedules) {
      const w = getScheduleWarning(sc);
      if (w) {
        setActiveTab('schedule');
        setErrorMsg(`Schedule error on ${sc.day}: ${w}`);
        return;
      }
    }

    setLoading(true);
    try {
      const payload = {
        ...form,
        name: `Dr. ${firstName} ${form.middleName.trim()} ${lastName}`.replace(/\s+/g, ' ').trim(),
        qualification: form.qualifications.map((q) => q.degree).filter(Boolean).join(', ') || 'MBBS'
      };

      const result = form.id
        ? await api.updateDoctor(form.id, payload)
        : await api.createDoctor(payload);

      if (result.success && result.doctor) {
        posSound.playSuccess();
        setSuccessMsg(result.message || 'Doctor saved successfully!');
        setTimeout(() => {
          onSaved?.(result.doctor);
          onClose?.();
        }, 600);
      } else {
        throw new Error(result.message || 'Operation failed');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save doctor details.');
      posSound.playWarning();
    } finally {
      setLoading(false);
    }
  };

  const TABS = [
    { id: 'basic', label: '1. Basic Info', icon: User },
    { id: 'professional', label: '2. Professional', icon: Award },
    { id: 'hospital', label: '3. Hospital & OPD', icon: Building2 },
    { id: 'fees', label: '4. Fees (₹)', icon: IndianRupee },
    { id: 'schedule', label: '5. OPD Schedule', icon: Clock },
    { id: 'address', label: '6. Address', icon: MapPin },
    { id: 'account', label: '7. Docs & Login', icon: Lock }
  ];

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={() => {
          if (confirm('Close without saving? Any unsaved changes will be lost.')) {
            onClose();
          }
        }}
      >
      <div
        className="relative w-full max-w-5xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Top Header Toolbar ── */}
        <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-6 py-4 flex items-center justify-between text-white shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
              <Stethoscope className="w-6 h-6 text-white" strokeWidth={2.3} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-lg tracking-tight leading-tight">
                  {doctorId
                    ? getWindowTitle(WINDOW_IDS.EDIT_DOCTOR, 'Edit Doctor')
                    : getWindowTitle(WINDOW_IDS.ADD_DOCTOR, 'Add Doctor')}
                </h3>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white/20 font-bold border border-white/30 text-white tracking-wider">
                  {form.doctorId || 'DOC-0001'}
                </span>
              </div>
              <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                Aarogyam Clinical &amp; Medical Billing ERP • Enterprise Doctor Registry
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition flex items-center gap-1.5 border border-white/20 active:scale-95"
              title="Reset Form"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition active:scale-95"
              title="Cancel & Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ── Navigation Tab Strip ── */}
        <div className="shrink-0 bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25 ring-1 ring-blue-600'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── Alerts ── */}
        {errorMsg && (
          <div className="px-6 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {successMsg && (
          <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* ── Form Container with Scrollable Body & Sticky Action Footer ── */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 bg-white space-y-5 text-xs text-slate-700">
          {initialLoading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <p className="font-semibold text-slate-500">Loading doctor record...</p>
            </div>
          ) : (
            <>
              {/* ==================== TAB 1: BASIC INFORMATION ==================== */}
              {activeTab === 'basic' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <User className="w-4 h-4 text-blue-600" />
                    <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wide">
                      A. Personal &amp; Basic Information
                    </h4>
                  </div>

                  {/* Profile Photo & Doctor ID Card */}
                  <div className="p-4 bg-gradient-to-r from-blue-50/60 to-indigo-50/40 rounded-2xl border border-blue-100 flex flex-col sm:flex-row items-center gap-5">
                    <div className="relative group shrink-0">
                      <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-blue-300 bg-white shadow-sm flex items-center justify-center">
                        {form.photoUrl ? (
                          <img src={form.photoUrl} alt="Doctor" className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-center p-2 text-slate-400">
                            <Camera className="w-8 h-8 mx-auto text-blue-300 mb-1" />
                            <span className="text-[10px] font-bold">No Photo</span>
                          </div>
                        )}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute -bottom-2 -right-2 p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md transition"
                        title="Upload Profile Picture"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex-1 space-y-1.5 text-center sm:text-left">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <span className="text-[10px] uppercase font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
                          System Doctor ID
                        </span>
                        <span className="font-mono font-extrabold text-sm text-slate-900">
                          {form.doctorId || 'Auto Generated'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Upload formal passport-size photograph (PNG, JPG, max 2MB). Photograph will appear on patient prescription slips and digital bills.
                      </p>
                      {form.photoUrl && (
                        <button
                          type="button"
                          onClick={() => updateForm('photoUrl', '')}
                          className="text-[11px] font-bold text-rose-600 hover:underline flex items-center gap-1 mx-auto sm:mx-0"
                        >
                          <Trash2 className="w-3 h-3" /> Remove Photo
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Name Row: First, Middle, Last */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        First Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.firstName}
                        onChange={(e) => updateForm('firstName', e.target.value)}
                        placeholder="e.g. Rajesh"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Middle Name
                      </label>
                      <input
                        type="text"
                        value={form.middleName}
                        onChange={(e) => updateForm('middleName', e.target.value)}
                        placeholder="e.g. Kumar"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Last Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.lastName}
                        onChange={(e) => updateForm('lastName', e.target.value)}
                        placeholder="e.g. Sharma"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>

                  {/* Gender, DOB, Blood Group */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Gender
                      </label>
                      <select
                        value={form.gender}
                        onChange={(e) => updateForm('gender', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        value={form.dob}
                        onChange={(e) => updateForm('dob', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Blood Group (Optional)
                      </label>
                      <select
                        value={form.bloodGroup}
                        onChange={(e) => updateForm('bloodGroup', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      >
                        <option value="">Select Blood Group</option>
                        {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Contact Phone & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1 flex items-center justify-between">
                        <span>Mobile Number</span>
                        <span className="text-[10px] text-blue-600 font-semibold normal-case">10 digits (6-9)</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="tel"
                          maxLength={10}
                          value={form.mobile}
                          onChange={(e) => updateForm('mobile', e.target.value)}
                          placeholder="98XXXXXXXX"
                          className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Alternate Mobile
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="tel"
                          maxLength={10}
                          value={form.alternateMobile}
                          onChange={(e) => updateForm('alternateMobile', e.target.value)}
                          placeholder="97XXXXXXXX"
                          className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Official Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) => updateForm('email', e.target.value)}
                          placeholder="doctor@hospital.com"
                          className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 2: PROFESSIONAL INFORMATION ==================== */}
              {activeTab === 'professional' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <Award className="w-4 h-4 text-blue-600" />
                    <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wide">
                      B. Statutory Medical Registration &amp; Credentials
                    </h4>
                  </div>

                  {/* Medical Registration & Council */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1 flex items-center justify-between">
                        <span>Medical Reg. Number <span className="text-rose-500">*</span></span>
                        {regStatus.checking && <span className="text-[10px] text-blue-500">Verifying...</span>}
                      </label>
                      <input
                        type="text"
                        required
                        value={form.registrationNumber}
                        onChange={(e) => updateForm('registrationNumber', e.target.value)}
                        placeholder="e.g. MMC/2012/12345"
                        className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl font-mono font-bold text-slate-900 focus:bg-white ${
                          regStatus.exists
                            ? 'border-rose-400 bg-rose-50/50'
                            : 'border-slate-200 focus:border-blue-500'
                        }`}
                      />
                      {regStatus.msg && (
                        <p className={`text-[10px] mt-1 font-semibold flex items-center gap-1 ${
                          regStatus.exists ? 'text-rose-600' : 'text-emerald-600'
                        }`}>
                          {regStatus.exists ? <AlertTriangle className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                          {regStatus.msg}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Medical Council
                      </label>
                      <input
                        type="text"
                        list="councils-list"
                        value={form.medicalCouncil}
                        onChange={(e) => updateForm('medicalCouncil', e.target.value)}
                        placeholder="Select or enter council"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                      <datalist id="councils-list">
                        {MEDICAL_COUNCILS.map((c) => <option key={c} value={c} />)}
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Registration State
                      </label>
                      <select
                        value={form.registrationState}
                        onChange={(e) => updateForm('registrationState', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      >
                        {INDIAN_STATES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Specialization & Sub-specialization */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Primary Specialization <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        list="specs-list"
                        required
                        value={form.specialization}
                        onChange={(e) => updateForm('specialization', e.target.value)}
                        placeholder="e.g. Cardiologist"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                      <datalist id="specs-list">
                        {SPECIALIZATIONS.map((s) => <option key={s} value={s} />)}
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Sub-Specialization
                      </label>
                      <input
                        type="text"
                        value={form.subSpecialization}
                        onChange={(e) => updateForm('subSpecialization', e.target.value)}
                        placeholder="e.g. Interventional Cardiology"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Years of Experience
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={65}
                        value={form.experienceYears}
                        onChange={(e) => updateForm('experienceYears', Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {/* Designation & Previous Hospital */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Designation / Role in Hospital
                      </label>
                      <input
                        type="text"
                        value={form.designation}
                        onChange={(e) => updateForm('designation', e.target.value)}
                        placeholder="e.g. Senior Consultant / HOD"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Previous Hospital / Association
                      </label>
                      <input
                        type="text"
                        value={form.previousHospital}
                        onChange={(e) => updateForm('previousHospital', e.target.value)}
                        placeholder="e.g. Apollo Hospitals / Fortis"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {/* Dynamic Multi-Qualifications Section */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-800 uppercase tracking-wide">
                        Degrees &amp; Qualifications (MBBS, MD, MS, DNB, DM...)
                      </span>
                      <button
                        type="button"
                        onClick={addQualification}
                        className="px-2.5 py-1 bg-blue-100 hover:bg-blue-200 text-blue-800 text-[11px] font-bold rounded-lg transition flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Add Degree
                      </button>
                    </div>

                    <div className="space-y-2">
                      {form.qualifications.map((q, idx) => (
                        <div key={idx} className="flex flex-col sm:flex-row items-center gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
                          <input
                            type="text"
                            required
                            placeholder="Degree (e.g. MBBS)"
                            value={q.degree}
                            onChange={(e) => updateQualification(idx, 'degree', e.target.value)}
                            className="w-full sm:w-1/4 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
                          />
                          <input
                            type="text"
                            placeholder="Institution / Medical College"
                            value={q.institution}
                            onChange={(e) => updateQualification(idx, 'institution', e.target.value)}
                            className="w-full sm:flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                          />
                          <input
                            type="text"
                            placeholder="Passing Year"
                            value={q.year}
                            onChange={(e) => updateQualification(idx, 'year', e.target.value)}
                            className="w-full sm:w-24 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                          />
                          {form.qualifications.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeQualification(idx)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Biography */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Professional Summary / Biography
                    </label>
                    <textarea
                      rows={2}
                      value={form.biography}
                      onChange={(e) => updateForm('biography', e.target.value)}
                      placeholder="Doctor's clinical experience, patient care philosophy, or academic achievements..."
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-900 focus:bg-white focus:border-blue-500"
                    />
                  </div>
                </div>
              )}

              {/* ==================== TAB 3: HOSPITAL & OPD ==================== */}
              {activeTab === 'hospital' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wide">
                      C. Hospital Affiliation &amp; Departmental Placement
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Hospital / Clinic Name
                      </label>
                      <input
                        type="text"
                        value={form.clinicHospitalName}
                        onChange={(e) => updateForm('clinicHospitalName', e.target.value)}
                        placeholder="e.g. Aarogyam Super Speciality"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Department
                      </label>
                      <select
                        value={form.department}
                        onChange={(e) => updateForm('department', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Hospital Branch / Facility
                      </label>
                      <input
                        type="text"
                        value={form.branch}
                        onChange={(e) => updateForm('branch', e.target.value)}
                        placeholder="e.g. Main Hospital, Shivaji Nagar"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Room / OPD Chamber No.
                      </label>
                      <input
                        type="text"
                        value={form.roomNumber}
                        onChange={(e) => updateForm('roomNumber', e.target.value)}
                        placeholder="e.g. OPD Room 102"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Employment Type
                      </label>
                      <select
                        value={form.employmentType}
                        onChange={(e) => updateForm('employmentType', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      >
                        <option value="Full-time">Full-time Regular</option>
                        <option value="Part-time">Part-time Consultant</option>
                        <option value="Visiting">Visiting Specialist</option>
                        <option value="On-Call">On-Call Emergency</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Joining Date
                      </label>
                      <input
                        type="date"
                        value={form.joiningDate}
                        onChange={(e) => updateForm('joiningDate', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Doctor Availability Status
                      </label>
                      <select
                        value={form.availabilityStatus}
                        onChange={(e) => updateForm('availabilityStatus', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white focus:border-blue-500"
                      >
                        <option value="Available">🟢 Available for Consultation</option>
                        <option value="In Consultation">🟡 In Consultation (Busy)</option>
                        <option value="On Leave">🔴 On Leave</option>
                        <option value="Inactive">⚪ Inactive / Resigned</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 4: CONSULTATION FEES ==================== */}
              {activeTab === 'fees' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <IndianRupee className="w-4 h-4 text-emerald-600" />
                    <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wide">
                      D. Consultation Fees &amp; Billing Schedule (INR ₹)
                    </h4>
                  </div>

                  <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-emerald-900 text-xs">
                    💡 Fees configured here will automatically populate when creating a medical consultation bill or patient receipt. Historical bills remain untouched.
                  </div>

                  {/* Fee Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase">
                        General OPD Consultation (₹) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          min={0}
                          step={50}
                          required
                          value={form.fees.generalFee}
                          onChange={(e) => updateFee('generalFee', Number(e.target.value))}
                          className="w-full pl-8 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-emerald-500"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400">Standard walk-in / regular consultation charge</p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase">
                        Follow-Up Consultation (₹)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={form.fees.followUpFee}
                          onChange={(e) => updateFee('followUpFee', Number(e.target.value))}
                          className="w-full pl-8 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-emerald-500"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400">Applicable within follow-up validity days</p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase">
                        Emergency Consultation (₹)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={form.fees.emergencyFee}
                          onChange={(e) => updateFee('emergencyFee', Number(e.target.value))}
                          className="w-full pl-8 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-emerald-500"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400">After hours / critical casualty attendance</p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase">
                        Tele / Video Consultation (₹)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={form.fees.videoFee}
                          onChange={(e) => updateFee('videoFee', Number(e.target.value))}
                          className="w-full pl-8 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-emerald-500"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400">Online video or phone telemedicine call</p>
                    </div>
                  </div>

                  {/* Duration & Validity */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Average Consultation Duration
                      </label>
                      <select
                        value={form.fees.durationMinutes}
                        onChange={(e) => updateFee('durationMinutes', Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-emerald-500"
                      >
                        <option value={10}>10 Minutes per patient</option>
                        <option value={15}>15 Minutes (Standard)</option>
                        <option value={20}>20 Minutes</option>
                        <option value={30}>30 Minutes</option>
                        <option value={45}>45 Minutes (Specialist)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Follow-Up Validity (Days)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={form.fees.followUpValidityDays}
                        onChange={(e) => updateFee('followUpValidityDays', Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:bg-white focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* GST Options */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800 text-xs">
                        <input
                          type="checkbox"
                          checked={form.fees.gstApplicable}
                          onChange={(e) => updateFee('gstApplicable', e.target.checked)}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                        />
                        <span>GST Applicable on Consultation Services</span>
                      </label>
                      <p className="text-[10px] text-slate-500 mt-0.5 ml-6">
                        (Note: Healthcare diagnosis by clinical establishments is generally GST exempt under Indian GST law)
                      </p>
                    </div>

                    {form.fees.gstApplicable && (
                      <div className="w-full sm:w-44">
                        <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                          GST Slab (%)
                        </label>
                        <select
                          value={form.fees.gstPercent}
                          onChange={(e) => updateFee('gstPercent', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900"
                        >
                          <option value={0}>0%</option>
                          <option value={5}>5%</option>
                          <option value={12}>12%</option>
                          <option value={18}>18%</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ==================== TAB 5: WORKING SCHEDULE ==================== */}
              {activeTab === 'schedule' && (
                <div className="space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600" />
                      <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wide">
                        E. 7-Day OPD Working Schedule &amp; Time Slots
                      </h4>
                    </div>
                    <span className="text-[10px] text-slate-400 font-semibold">
                      Prevents overlapping timings
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {form.schedules.map((sc, idx) => {
                      const warn = getScheduleWarning(sc);
                      return (
                        <div
                          key={sc.day}
                          className={`p-3 rounded-2xl border transition-all ${
                            !sc.enabled
                              ? 'bg-slate-50/50 border-slate-200/60 opacity-60'
                              : warn
                              ? 'bg-rose-50/60 border-rose-300'
                              : 'bg-white border-slate-200 shadow-2xs'
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
                            {/* Day Checkbox */}
                            <label className="flex items-center gap-2.5 cursor-pointer min-w-[130px]">
                              <input
                                type="checkbox"
                                checked={sc.enabled}
                                onChange={(e) => updateSchedule(idx, 'enabled', e.target.checked)}
                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                              />
                              <span className={`font-bold text-xs ${sc.enabled ? 'text-slate-900' : 'text-slate-400'}`}>
                                {sc.day}
                              </span>
                            </label>

                            {/* Shift Times */}
                            {sc.enabled ? (
                              <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] w-full">
                                <div>
                                  <span className="text-[10px] text-slate-400 font-semibold block">Morning From</span>
                                  <input
                                    type="time"
                                    value={sc.morningStart}
                                    onChange={(e) => updateSchedule(idx, 'morningStart', e.target.value)}
                                    className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                                  />
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-semibold block">Morning To</span>
                                  <input
                                    type="time"
                                    value={sc.morningEnd}
                                    onChange={(e) => updateSchedule(idx, 'morningEnd', e.target.value)}
                                    className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                                  />
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-semibold block">Evening From</span>
                                  <input
                                    type="time"
                                    value={sc.eveningStart}
                                    onChange={(e) => updateSchedule(idx, 'eveningStart', e.target.value)}
                                    className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                                  />
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-semibold block">Evening To</span>
                                  <input
                                    type="time"
                                    value={sc.eveningEnd}
                                    onChange={(e) => updateSchedule(idx, 'eveningEnd', e.target.value)}
                                    className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                                  />
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-400 font-semibold block">Max Patients</span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={100}
                                    value={sc.maxCapacity}
                                    onChange={(e) => updateSchedule(idx, 'maxCapacity', Number(e.target.value))}
                                    className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                                  />
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">OPD Closed</span>
                            )}
                          </div>

                          {warn && (
                            <p className="text-[10px] text-rose-600 font-semibold mt-2 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> {warn}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==================== TAB 6: ADDRESS ==================== */}
              {activeTab === 'address' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <MapPin className="w-4 h-4 text-violet-600" />
                    <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wide">
                      F. Residential &amp; Clinic Address Information
                    </h4>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Address Line 1 (Street / Building / Flat)
                    </label>
                    <input
                      type="text"
                      value={form.addressLine1}
                      onChange={(e) => updateForm('addressLine1', e.target.value)}
                      placeholder="e.g. 402, Sunshine Heights, J.M. Road"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Address Line 2 (Area / Landmark)
                    </label>
                    <input
                      type="text"
                      value={form.addressLine2}
                      onChange={(e) => updateForm('addressLine2', e.target.value)}
                      placeholder="e.g. Near Deccan Gymkhana"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        City
                      </label>
                      <input
                        type="text"
                        value={form.city}
                        onChange={(e) => updateForm('city', e.target.value)}
                        placeholder="Pune"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        District
                      </label>
                      <input
                        type="text"
                        value={form.district}
                        onChange={(e) => updateForm('district', e.target.value)}
                        placeholder="Pune"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        State
                      </label>
                      <select
                        value={form.state}
                        onChange={(e) => updateForm('state', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:border-blue-500"
                      >
                        {INDIAN_STATES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        PIN Code (6 digits)
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={form.pincode}
                        onChange={(e) => updateForm('pincode', e.target.value)}
                        placeholder="411001"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:bg-white focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Country
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={form.country}
                        className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-600"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 7: ACCOUNT & DOCUMENTS ==================== */}
              {activeTab === 'account' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <Lock className="w-4 h-4 text-blue-600" />
                    <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wide">
                      G. Doctor Account Credentials &amp; Verification Documents
                    </h4>
                  </div>

                  {/* Doctor Portal Login */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3.5">
                    <span className="font-bold text-xs text-slate-800 uppercase tracking-wide block">
                      Hospital ERP Doctor Portal Login
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                          Username
                        </label>
                        <input
                          type="text"
                          value={form.account.username}
                          onChange={(e) => updateAccount('username', e.target.value)}
                          placeholder="e.g. dr.sharma"
                          className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                          Password {doctorId && <span className="normal-case text-slate-400 font-normal">(Leave blank to keep)</span>}
                        </label>
                        <input
                          type="password"
                          value={form.account.password}
                          onChange={(e) => updateAccount('password', e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                          Confirm Password
                        </label>
                        <input
                          type="password"
                          value={form.account.confirmPassword}
                          onChange={(e) => updateAccount('confirmPassword', e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                          Doctor User Role
                        </label>
                        <select
                          value={form.account.role}
                          onChange={(e) => updateAccount('role', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900"
                        >
                          <option value="Doctor">Doctor (Consultation &amp; Prescriptions)</option>
                          <option value="Chief Medical Officer">Chief Medical Officer (CMO)</option>
                          <option value="Consultant">Visiting Consultant</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                          Account Access Status
                        </label>
                        <select
                          value={form.account.accountStatus}
                          onChange={(e) => updateAccount('accountStatus', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900"
                        >
                          <option value="Active">Active (Permitted Login)</option>
                          <option value="Suspended">Suspended</option>
                          <option value="Pending Verification">Pending Verification</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Document Uploads */}
                  <div className="space-y-3">
                    <span className="font-bold text-xs text-slate-800 uppercase tracking-wide block">
                      Verification Documents (PDF, JPEG, PNG - Max 5MB)
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {[
                        { type: 'REG_CERT', label: '1. Medical Registration Certificate' },
                        { type: 'QUAL_CERT', label: '2. Highest Qualification Certificate' },
                        { type: 'ID_PROOF', label: '3. Identity Proof (Aadhaar / PAN)' },
                        { type: 'SIGNATURE', label: '4. Digital Signature Specimen' }
                      ].map((item) => {
                        const uploaded = form.documents.find((d) => d.docType === item.type);
                        return (
                          <div key={item.type} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <span className="font-bold text-xs text-slate-900 block truncate">{item.label}</span>
                              {uploaded ? (
                                <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  {uploaded.fileName} ({(uploaded.fileSize / 1024).toFixed(0)} KB)
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Not uploaded</span>
                              )}
                            </div>

                            <div className="shrink-0 flex items-center gap-1.5">
                              {uploaded ? (
                                <button
                                  type="button"
                                  onClick={() => removeDoc(item.type)}
                                  className="p-1.5 text-rose-600 hover:bg-rose-100 rounded-lg transition"
                                  title="Delete Document"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <label className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[11px] font-bold cursor-pointer transition flex items-center gap-1 active:scale-95 shadow-sm">
                                  <Upload className="w-3 h-3" />
                                  <span>Upload</span>
                                  <input
                                    type="file"
                                    className="hidden"
                                    accept=".pdf,image/*"
                                    onChange={(e) => handleDocUpload(e, item.type)}
                                  />
                                </label>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
          </div>

          {/* ── Fixed Sticky Footer Action Bar (shrink-0) ── */}
          <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-[11px] text-slate-500 font-medium">
              Fields marked with <span className="text-rose-500 font-bold">*</span> are mandatory
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition active:scale-95 disabled:opacity-50 shadow-2xs"
              >
                Cancel (Esc)
              </button>
              <button
                type="submit"
                disabled={loading || regStatus.exists}
                className="flex-1 sm:flex-none px-7 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs shadow-md shadow-blue-600/25 transition flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4 text-blue-200" />
                <span>{loading ? 'Saving Record...' : doctorId ? 'Update Doctor' : 'Save & Register Doctor (Ctrl+S)'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
