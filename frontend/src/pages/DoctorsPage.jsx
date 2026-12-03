import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  Stethoscope,
  Search,
  Plus,
  Edit,
  Trash2,
  Phone,
  Mail,
  MapPin,
  Building2,
  FileText,
  X,
  CheckCircle2,
  User,
  Award,
  UserRound,
  UserPlus2,
  IndianRupee,
  Clock,
  Calendar,
  Eye,
  Activity,
  Filter,
  Check,
  AlertCircle,
  AlertTriangle,
  Upload,
  Download,
  FileJson,
  FileSpreadsheet,
  RefreshCw,
  Sparkles,
  History,
  CheckSquare,
  Square,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  ShieldCheck
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import DoctorFormModal from '../components/DoctorFormModal';
import DoctorImportPreviewModal from '../components/DoctorImportPreviewModal';
import DoctorExportModal from '../components/DoctorExportModal';
import DoctorHistoryModal from '../components/DoctorHistoryModal';
import GlobalModalPortal from '../components/GlobalModalPortal';

export default function DoctorsPage({ initialAction = null, navTs = 0 }) {
  const { canOpenWindow, hasPermission } = useModules();
  const canAdd = hasPermission('doctors', 'add');
  const canEdit = hasPermission('doctors', 'edit');
  const canDelete = hasPermission('doctors', 'delete');
  const canImport = hasPermission('doctors', 'import');
  const canExport = hasPermission('doctors', 'export');
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [loading, setLoading] = useState(true);

  // Selection state for batch actions & targeted export
  const [selectedDoctorIds, setSelectedDoctorIds] = useState([]);

  // Strict Single Modal State: Only ONE modal can EVER be active at a time
  // Values: null | 'form' | 'view' | 'preview' | 'export' | 'history' | 'summary'
  const [activeModal, setActiveModal] = useState(null);
  const [editingDoctorId, setEditingDoctorId] = useState(null);
  const [viewingDoctor, setViewingDoctor] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importSummary, setImportSummary] = useState(null);
  const searchInputRef = useRef(null);

  // Centralized Shortcuts Registration for Doctors
  useContextShortcuts(
    'doctors',
    {
      'doctors.search': () => {
        posSound.playClick();
        searchInputRef.current?.focus();
      },
      'doctors.add_new': () => {
        posSound.playClick();
        setEditingDoctorId(null);
        setViewingDoctor(null);
        setActiveModal('form');
      },
      'doctors.edit_selected': () => {
        const target = selectedDoctorIds[0] || (doctors.length > 0 ? (doctors[0].id || doctors[0].doctorId) : null);
        if (target) {
          posSound.playClick();
          setEditingDoctorId(target);
          setActiveModal('form');
        }
      },
      'doctors.export': () => {
        posSound.playClick();
        setActiveModal('export');
      },
      'doctors.refresh': () => {
        posSound.playClick();
        fetchDoctors();
      }
    },
    [doctors, selectedDoctorIds]
  );

  // UI helpers
  const [toastMessage, setToastMessage] = useState('');
  const [showTemplateHelp, setShowTemplateHelp] = useState(false);
  const [importingFile, setImportingFile] = useState(false);

  // Hidden File Inputs for JSON and CSV
  const jsonFileInputRef = useRef(null);
  const csvFileInputRef = useRef(null);

  const showToast = (msg, duration = 3500) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), duration);
  };

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const res = await api.getDoctors(search, selectedDept, selectedStatus);
      if (res.success) {
        setDoctors(res.doctors || []);
      }
    } catch (err) {
      console.error('Error fetching doctors:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, [search, selectedDept, selectedStatus]);

  // ── Doctor Add / Edit Handlers (Guaranteed Mutually Exclusive + RBAC) ──
  const handleOpenAdd = () => {
    if (!canAdd || !canOpenWindow(WINDOW_IDS.ADD_DOCTOR)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.ADD_DOCTOR, 'Add Doctor')}`);
      return;
    }
    posSound.playClick();
    setEditingDoctorId(null);
    setViewingDoctor(null);
    setActiveModal('form');
  };

  const handleOpenEdit = (doc) => {
    if (!canEdit || !canOpenWindow(WINDOW_IDS.EDIT_DOCTOR)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.EDIT_DOCTOR, 'Edit Doctor')}`);
      return;
    }
    posSound.playClick();
    setEditingDoctorId(doc.id || doc.doctorId);
    setViewingDoctor(null);
    setActiveModal('form');
  };

  const handleOpenExport = () => {
    if (!canExport || !canOpenWindow(WINDOW_IDS.EXPORT_DOCTORS)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.EXPORT_DOCTORS, 'Export Doctors')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('export');
  };

  const handleViewDossier = async (doc) => {
    if (!canOpenWindow(WINDOW_IDS.DOCTOR_DETAILS)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.DOCTOR_DETAILS, 'Doctor Details')}`);
      return;
    }
    posSound.playClick();
    try {
      const res = await api.getDoctor(doc.id || doc.doctorId);
      if (res.success && res.doctor) {
        setViewingDoctor(res.doctor);
      } else {
        setViewingDoctor(doc);
      }
    } catch {
      setViewingDoctor(doc);
    }
    setActiveModal('view');
  };

  useEffect(() => {
    if (!initialAction || loading) return;
    if (initialAction === 'add') handleOpenAdd();
  }, [initialAction, navTs]);

  const handleDelete = async (doc) => {
    const docName = doc.name || doc.firstName || 'Doctor';
    if (!confirm(`Are you sure you want to remove ${docName} (${doc.doctorId}) from the hospital registry? All associated qualifications and schedule records will also be deleted.`)) {
      return;
    }
    try {
      await api.deleteDoctor(doc.id || doc.doctorId);
      posSound.playSuccess();
      showToast(`Doctor ${docName} removed from registry.`);
      fetchDoctors();
    } catch (err) {
      alert(err.message || 'Failed to delete doctor');
      posSound.playWarning();
    }
  };

  // ── Doctor Selection Handlers ──
  const handleToggleSelectDoctor = (docId) => {
    setSelectedDoctorIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSelectAllDoctors = () => {
    const allIds = doctors.map((d) => d.doctorId || d.id);
    setSelectedDoctorIds(allIds);
  };

  const handleDeselectAllDoctors = () => {
    setSelectedDoctorIds([]);
  };

  // ── Import Workflow (CSV & JSON Preview) ──
  const handleFilePickedForPreview = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportingFile(true);
    posSound.playClick();
    try {
      const res = await api.previewDoctorImport(file);
      if (res.success) {
        setPreviewData(res);
        setActiveModal('preview');
      } else {
        alert(res.message || 'Failed to parse import file.');
        posSound.playWarning();
      }
    } catch (err) {
      alert(`Import error: ${err.message || 'Failed to preview file.'}`);
      posSound.playWarning();
    } finally {
      setImportingFile(false);
      e.target.value = '';
    }
  };

  const handleCommitSuccess = (summary) => {
    setImportSummary(summary);
    setActiveModal('summary');
    fetchDoctors();
    showToast(`Successfully processed ${summary.total_selected} doctor records!`);
  };

  // ── 9 Action Handlers ──

  // Button 1: Add Doctor -> handleOpenAdd()

  // Button 2: Import JSON
  const handleTriggerImportJson = () => {
    posSound.playClick();
    jsonFileInputRef.current?.click();
  };

  // Button 3: Import CSV
  const handleTriggerImportCsv = () => {
    posSound.playClick();
    csvFileInputRef.current?.click();
  };

  // Direct Export CSV (Excel UTF-8-SIG)
  const handleTriggerExportCsv = async () => {
    posSound.playClick();
    const query = selectedDoctorIds.length > 0 ? `?ids=${selectedDoctorIds.join(',')}` : '';
    try {
      await api.downloadFile(`/api/doctors/export/csv${query}`, 'doctors_export.csv');
      showToast('Exporting doctors to CSV (Excel compatible)...');
    } catch (err) {
      showToast(err.message || 'CSV export failed');
    }
  };

  // Direct Export PDF (Official Directory)
  const handleTriggerExportPdf = async () => {
    posSound.playClick();
    const query = selectedDoctorIds.length > 0 ? `&ids=${selectedDoctorIds.join(',')}` : '';
    try {
      await api.downloadFile(`/api/doctors/export/pdf?style=summary${query}`, 'doctors_directory.pdf', true);
      showToast('Generating official doctor directory PDF...');
    } catch (err) {
      showToast(err.message || 'PDF export failed');
    }
  };

  // Export JSON
  const handleTriggerExportJson = async () => {
    posSound.playClick();
    const query = selectedDoctorIds.length > 0 ? `?ids=${selectedDoctorIds.join(',')}` : '';
    try {
      await api.downloadFile(`/api/doctors/export/json${query}`, 'doctors_export.json');
      showToast('Exporting doctors to JSON format...');
    } catch (err) {
      showToast(err.message || 'JSON export failed');
    }
  };

  // Button 7: Download CSV Template
  const handleDownloadCsvTemplate = async () => {
    posSound.playClick();
    try {
      await api.downloadFile(api.csvTemplateUrl, 'doctor_import_template.csv');
      showToast('Downloaded doctor_import_template.csv');
    } catch (err) {
      showToast(err.message || 'Failed to download CSV template');
    }
  };

  // Button 8: Download JSON Template
  const handleDownloadJsonTemplate = async () => {
    posSound.playClick();
    try {
      await api.downloadFile(api.jsonTemplateUrl, 'doctor_import_template.json');
      showToast('Downloaded doctor_import_template.json');
    } catch (err) {
      showToast(err.message || 'Failed to download JSON template');
    }
  };

  // Button 9: Refresh Doctor List
  const handleRefresh = () => {
    posSound.playClick();
    setSelectedDoctorIds([]);
    fetchDoctors();
    showToast('Doctor directory refreshed.');
  };

  // Button 10: Open History
  const handleOpenHistory = () => {
    posSound.playClick();
    setActiveModal('history');
  };

  // Metrics computation
  const availableCount = doctors.filter((d) => (d.availabilityStatus || 'Available') === 'Available').length;
  const onLeaveCount = doctors.filter((d) => (d.availabilityStatus || '') === 'On Leave').length;
  const busyCount = doctors.filter((d) => (d.availabilityStatus || '') === 'In Consultation').length;

  const DEPARTMENTS_LIST = [
    'General Medicine', 'Cardiology', 'Orthopaedics', 'Neurology', 'Paediatrics',
    'Obstetrics & Gynaecology', 'Dermatology', 'Ophthalmology', 'ENT', 'General Surgery'
  ];

  return (
    <div className="min-h-screen bg-slate-50/70 p-4 sm:p-6 lg:p-7 select-none space-y-5 max-w-7xl mx-auto">

      {/* Hidden File Inputs for Import */}
      <input
        ref={jsonFileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleFilePickedForPreview}
      />
      <input
        ref={csvFileInputRef}
        type="file"
        accept=".csv,text/csv,application/vnd.ms-excel"
        className="hidden"
        onChange={handleFilePickedForPreview}
      />

      {/* Toast Alert Banner */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-[2000] bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold border border-slate-700 animate-slide-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ── Top Header Toolbar with Branding & Mode Switcher ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-700 flex items-center justify-center text-white shadow-md shadow-blue-600/25 shrink-0">
              <Stethoscope className="w-6 h-6 text-white" strokeWidth={2.3} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                  {getWindowTitle(WINDOW_IDS.DOCTOR_LIST, 'Doctors Directory')}
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-mono font-bold">
                  {doctors.length} Doctors
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Enterprise doctor directory, consultation fee schedules, clinical OPD timings, and multi-format batch operations
              </p>
            </div>
          </div>
        </div>

        {/* Audit History */}
        <div className="flex items-center gap-2">
          {/* Audit History Button */}
          <button
            type="button"
            onClick={handleOpenHistory}
            className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition shadow-2xs flex items-center gap-1.5 active:scale-95"
            title="View Import/Export Activity Audit Log (Ctrl+Alt+H)"
          >
            <History className="w-4 h-4 text-slate-500" />
            <span className="hidden sm:inline">Audit Log</span>
          </button>
        </div>
      </div>

      {/* ── ACTION BAR: 4 PROPER BUTTONS ── */}
      <div className="bg-white rounded-3xl p-3 sm:p-4 border border-slate-200/80 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* The 4 Main Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Button 1: Add Doctor */}
            {canAdd && canOpenWindow(WINDOW_IDS.ADD_DOCTOR) && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl transition shadow-md shadow-blue-600/25 flex items-center gap-2 active:scale-95"
                title="Register a new doctor profile (Ctrl+Alt+A)"
              >
                <UserPlus2 className="w-4 h-4" />
                <span>{getWindowTitle(WINDOW_IDS.ADD_DOCTOR, 'Add Doctor')}</span>
              </button>
            )}

            {/* Button 2: Import CSV */}
            {canImport && canOpenWindow(WINDOW_IDS.IMPORT_DOCTORS) && (
              <button
                type="button"
                disabled={importingFile}
                onClick={handleTriggerImportCsv}
                className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-2xl transition flex items-center gap-2 active:scale-95 disabled:opacity-60"
                title="Import doctors from CSV file with preview"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Import CSV</span>
              </button>
            )}

            {/* Button 3: Export CSV */}
            {canExport && canOpenWindow(WINDOW_IDS.EXPORT_DOCTORS) && (
              <>
                <button
                  type="button"
                  onClick={handleTriggerExportCsv}
                  className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition flex items-center gap-2 active:scale-95"
                  title="Export doctor records to CSV (Excel compatible)"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  <span>Export CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerExportPdf}
                  className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition flex items-center gap-2 active:scale-95"
                  title="Download official doctor directory PDF report"
                >
                  <FileText className="w-4 h-4 text-rose-600" />
                  <span>Export PDF</span>
                </button>
              </>
            )}
          </div>

          {/* Right Group: CSV Template & Refresh */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 font-semibold text-xs rounded-xl border border-slate-200 transition flex items-center gap-1.5 active:scale-95"
              title="Download official doctor CSV template"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>CSV Template</span>
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition active:scale-95"
              title="Refresh Doctor Registry (Ctrl+Alt+R)"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Collapsible Template Instructions Helper */}
        {showTemplateHelp && (
          <div className="p-3.5 bg-blue-50/60 rounded-2xl border border-blue-100 text-xs text-blue-900 space-y-1.5 animate-fade-in">
            <div className="flex items-center justify-between font-bold text-[11px] text-blue-800 uppercase tracking-wide">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                Doctor CSV &amp; JSON Import Formatting Standards:
              </span>
              <button onClick={() => setShowTemplateHelp(false)} className="text-blue-500 hover:text-blue-700">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1 text-[11px]">
              <div className="p-2 bg-white rounded-xl border border-blue-100">
                <span className="font-bold text-slate-700 block">Semicolon Multi-Value Delimiter</span>
                <span className="text-slate-500">For qualifications and working days, use semicolons: <code>MBBS;MD</code> and <code>Monday;Tuesday;Wednesday</code></span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-blue-100">
                <span className="font-bold text-slate-700 block">Date &amp; Time Standards</span>
                <span className="text-slate-500">Use <code>YYYY-MM-DD</code> for dates (e.g. <code>1985-05-12</code>) and 24-hr <code>HH:MM</code> for shifts (e.g. <code>09:00</code> to <code>13:00</code>)</span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-blue-100">
                <span className="font-bold text-slate-700 block">Numeric Fee &amp; Contact Formats</span>
                <span className="text-slate-500">Enter plain numeric INR fees (e.g. <code>500</code> without symbols) and standard 10-digit Indian mobile numbers</span>
              </div>
            </div>
          </div>
        )}

        {/* Floating Multi-Doctor Selection Toolbar */}
        {selectedDoctorIds.length > 0 && (
          <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-2xl flex items-center justify-between animate-fade-in text-xs">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-blue-950 font-mono">
                {selectedDoctorIds.length}
              </span>
              <span className="text-blue-800 font-medium">doctors selected for batch export or actions</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDeselectAllDoctors}
                className="px-2.5 py-1 text-slate-600 hover:text-slate-900 font-semibold"
              >
                Clear Selection
              </button>
              <button
                type="button"
                onClick={handleOpenExport}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition flex items-center gap-1.5 shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export {selectedDoctorIds.length} Selected</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Key Performance Metrics ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <UserRound className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-slate-900">{doctors.length}</div>
            <div className="text-[11px] font-semibold text-slate-500">Registered Doctors</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-emerald-700">{availableCount}</div>
            <div className="text-[11px] font-semibold text-slate-500">Available Today</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-amber-700">{busyCount + onLeaveCount}</div>
            <div className="text-[11px] font-semibold text-slate-500">Busy / On Leave</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-violet-700 font-mono">
              ₹{doctors.length > 0 ? (doctors.reduce((acc, d) => acc + (d.generalFee || 500), 0) / doctors.length).toFixed(0) : '0'}
            </div>
            <div className="text-[11px] font-semibold text-slate-500">Avg. OPD Fee</div>
          </div>
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-slate-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by doctor name, specialization, ID, or phone... [/]"
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Department Filter */}
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:bg-white focus:border-blue-500"
          >
            <option value="all">All Departments</option>
            {DEPARTMENTS_LIST.map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          {/* Availability Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:bg-white focus:border-blue-500"
          >
            <option value="all">All Availability</option>
            <option value="Available">Available Only</option>
            <option value="In Consultation">In Consultation</option>
            <option value="On Leave">On Leave</option>
            <option value="Inactive">Inactive</option>
          </select>

          {/* Quick Select All Toggle */}
          <button
            type="button"
            onClick={selectedDoctorIds.length === doctors.length ? handleDeselectAllDoctors : handleSelectAllDoctors}
            className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold text-xs rounded-xl border border-slate-200 transition flex items-center gap-1.5"
            title="Toggle selection for all doctors in view"
          >
            {selectedDoctorIds.length > 0 && selectedDoctorIds.length === doctors.length ? (
              <CheckSquare className="w-4 h-4 text-blue-600" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            <span>{selectedDoctorIds.length === doctors.length ? 'Deselect All' : 'Select All'}</span>
          </button>

          {(search || selectedDept !== 'all' || selectedStatus !== 'all') && (
            <button
              onClick={() => { setSearch(''); setSelectedDept('all'); setSelectedStatus('all'); }}
              className="text-xs font-bold text-slate-500 hover:text-rose-600 transition flex items-center gap-1 px-2 py-1"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Main Content Area: Doctor Directory ── */}
      {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
            <p className="text-xs text-slate-500 font-semibold">Loading doctor registry...</p>
          </div>
        ) : doctors.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs py-20 flex flex-col items-center justify-center gap-5 text-center px-6">
            <div className="w-20 h-20 rounded-3xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-md">
              <Stethoscope className="w-10 h-10" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-800">
                {search || selectedDept !== 'all' || selectedStatus !== 'all'
                  ? 'No Doctors Found'
                  : 'No Doctors Registered Yet'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                {search || selectedDept !== 'all'
                  ? 'No doctor matches your search filters. Try clearing your search.'
                  : 'Register doctors or import sample records to set consultation fee schedules, assign OPD chambers, and connect with patient billing receipts.'}
              </p>
            </div>
            {!search && selectedDept === 'all' && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleOpenAdd}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl shadow-lg shadow-blue-600/25 transition active:scale-95 flex items-center gap-2"
                >
                  <UserPlus2 className="w-4 h-4" />
                  Register First Doctor
                </button>
                <button
                  onClick={handleTriggerImportCsv}
                  className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-2xl shadow-lg shadow-emerald-600/25 transition active:scale-95 flex items-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Import Doctors (CSV)
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Grid of Doctor Cards */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {doctors.map((doc) => {
              const docKey = doc.doctorId || doc.id;
              const isSelected = selectedDoctorIds.includes(docKey);
              const status = doc.availabilityStatus || 'Available';
              const isAvailable = status === 'Available';
              const isOnLeave = status === 'On Leave';
              const isBusy = status === 'In Consultation';

              return (
                <div
                  key={docKey}
                  className={`bg-white rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden group ${
                    isSelected ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-md' : 'border-slate-200/80 shadow-2xs hover:shadow-md'
                  }`}
                >
                  <div className="p-4 space-y-3.5">
                    {/* Top Doctor Row */}
                    <div className="flex items-start gap-3">
                      {/* Checkbox for Multi-select */}
                      <button
                        type="button"
                        onClick={() => handleToggleSelectDoctor(docKey)}
                        className="mt-1 text-slate-400 hover:text-blue-600 transition"
                        title={isSelected ? 'Deselect Doctor' : 'Select Doctor'}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 group-hover:text-slate-400" />
                        )}
                      </button>

                      <div className="relative shrink-0">
                        {doc.photoUrl ? (
                          <img
                            src={doc.photoUrl}
                            alt={doc.name}
                            className="w-13 h-13 rounded-2xl object-cover border border-slate-200 shadow-2xs"
                          />
                        ) : (
                          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-black text-base flex items-center justify-center shadow-2xs">
                            {doc.name ? doc.name.replace(/^Dr\.?\s*/i, '').charAt(0).toUpperCase() : 'D'}
                          </div>
                        )}
                        <span
                          className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white ${
                            isAvailable ? 'bg-emerald-500' : isBusy ? 'bg-amber-500' : isOnLeave ? 'bg-rose-500' : 'bg-slate-400'
                          }`}
                          title={status}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="font-extrabold text-sm text-slate-900 truncate">
                            {doc.name?.startsWith('Dr.') ? doc.name : `Dr. ${doc.name}`}
                          </h4>
                          <span className="font-mono text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                            {doc.doctorId || 'DOC'}
                          </span>
                        </div>

                        <div className="text-[11px] font-bold text-blue-700 truncate">
                          {doc.specialization || 'General Physician'}
                        </div>

                        <div className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                          {doc.qualification || 'MBBS'} • {doc.department || 'General Medicine'}
                        </div>
                      </div>
                    </div>

                    {/* Metadata Strip */}
                    <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-[10px] text-slate-400 font-semibold block">OPD Chamber</span>
                        <span className="font-bold text-slate-700 flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          {doc.roomNumber || 'Chamber 1'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-semibold block">Consultation Fee</span>
                        <span className="font-extrabold font-mono text-emerald-700">
                          ₹{Number(doc.generalFee || 500).toFixed(0)}
                        </span>
                      </div>
                    </div>

                    {/* Reg No & Contact */}
                    <div className="space-y-1 text-[11px] text-slate-600 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-slate-400">Reg No:</span>
                        <span className="font-mono font-bold text-slate-800 text-[10px]">
                          {doc.registrationNumber || 'DEMO-MH-REG'}
                        </span>
                      </div>
                      {doc.mobile && (
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Phone className="w-3 h-3 text-blue-500" />
                          <span className="font-mono font-bold">{doc.mobile}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Action Bar */}
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                      <span className={`w-2 h-2 rounded-full ${isAvailable ? 'bg-emerald-500' : isBusy ? 'bg-amber-500' : 'bg-slate-400'}`} />
                      {status}
                    </span>

                    <div className="flex items-center gap-1">
                      {canOpenWindow(WINDOW_IDS.DOCTOR_DETAILS) && (
                        <button
                          type="button"
                          onClick={() => handleViewDossier(doc)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                          title={getWindowTitle(WINDOW_IDS.DOCTOR_DETAILS, 'Doctor Details')}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canEdit && canOpenWindow(WINDOW_IDS.EDIT_DOCTOR) && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(doc)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition"
                          title={getWindowTitle(WINDOW_IDS.EDIT_DOCTOR, 'Edit Doctor')}
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Remove from Registry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      {/* ── Quick Dossier Modal ── */}
      {activeModal === 'view' && viewingDoctor && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setActiveModal(null)}
          >
            <div
              className="relative w-full max-w-2xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
              style={{
                boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
              }}
              onClick={(e) => e.stopPropagation()}
            >
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center font-black text-lg">
                  {viewingDoctor.name?.replace(/^Dr\.?\s*/i, '').charAt(0) || 'D'}
                </div>
                <div>
                  <h3 className="font-black text-base leading-tight">
                    {viewingDoctor.name?.startsWith('Dr.') ? viewingDoctor.name : `Dr. ${viewingDoctor.name}`}
                  </h3>
                  <p className="text-[11px] text-blue-100 font-medium">
                    {viewingDoctor.specialization} • {viewingDoctor.doctorId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Credentials & Placement */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Medical Reg. Number</span>
                  <span className="font-mono font-bold text-slate-800">{viewingDoctor.registrationNumber || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Medical Council</span>
                  <span className="font-semibold text-slate-800">{viewingDoctor.medicalCouncil || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Department</span>
                  <span className="font-semibold text-slate-800">{viewingDoctor.department || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Chamber No.</span>
                  <span className="font-semibold text-slate-800">{viewingDoctor.roomNumber || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Employment Type</span>
                  <span className="font-semibold text-slate-800">{viewingDoctor.employmentType || 'Full-time'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Availability</span>
                  <span className="font-bold text-emerald-700">{viewingDoctor.availabilityStatus || 'Available'}</span>
                </div>
              </div>

              {/* Consultation Fees Schedule */}
              <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200/80">
                <span className="font-bold text-xs text-emerald-950 uppercase tracking-wide block mb-2.5">
                  Consultation Fee Schedule (₹)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2 bg-white rounded-xl border border-emerald-100">
                    <span className="text-[10px] text-slate-400 font-semibold block">General OPD</span>
                    <span className="font-mono font-extrabold text-emerald-700 text-sm">
                      ₹{viewingDoctor.fees?.generalFee ?? viewingDoctor.generalFee ?? 500}
                    </span>
                  </div>
                  <div className="p-2 bg-white rounded-xl border border-emerald-100">
                    <span className="text-[10px] text-slate-400 font-semibold block">Follow-Up</span>
                    <span className="font-mono font-extrabold text-emerald-700 text-sm">
                      ₹{viewingDoctor.fees?.followUpFee ?? viewingDoctor.followUpFee ?? 300}
                    </span>
                  </div>
                  <div className="p-2 bg-white rounded-xl border border-emerald-100">
                    <span className="text-[10px] text-slate-400 font-semibold block">Emergency</span>
                    <span className="font-mono font-extrabold text-emerald-700 text-sm">
                      ₹{viewingDoctor.fees?.emergencyFee ?? viewingDoctor.emergencyFee ?? 1000}
                    </span>
                  </div>
                  <div className="p-2 bg-white rounded-xl border border-emerald-100">
                    <span className="text-[10px] text-slate-400 font-semibold block">Video Call</span>
                    <span className="font-mono font-extrabold text-emerald-700 text-sm">
                      ₹{viewingDoctor.fees?.videoFee ?? viewingDoctor.videoFee ?? 600}
                    </span>
                  </div>
                </div>
              </div>

              {/* Contact & Edit */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-slate-600">
                <div className="flex items-center gap-3">
                  {viewingDoctor.mobile && (
                    <span className="flex items-center gap-1 font-mono font-bold text-slate-800">
                      <Phone className="w-3.5 h-3.5 text-blue-600" />
                      {viewingDoctor.mobile}
                    </span>
                  )}
                  {viewingDoctor.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-blue-600" />
                      {viewingDoctor.email}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const id = viewingDoctor.id || viewingDoctor.doctorId;
                    setViewingDoctor(null);
                    setEditingDoctorId(id);
                    setActiveModal('form');
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5"
                >
                  <Edit className="w-3.5 h-3.5" /> Edit Profile
                </button>
              </div>
            </div>
          </div>
        </div>
        </GlobalModalPortal>
      )}

      {/* ── Interactive CSV & JSON Import Preview Modal ── */}
      {activeModal === 'preview' && previewData && (
        <DoctorImportPreviewModal
          isOpen={true}
          previewData={previewData}
          onClose={() => {
            setActiveModal(null);
            setPreviewData(null);
          }}
          onCommitSuccess={handleCommitSuccess}
        />
      )}

      {/* ── Multi-Format Export Configuration Modal (CSV, JSON, PDF) ── */}
      {activeModal === 'export' && (
        <DoctorExportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          totalDoctorsCount={doctors.length}
          selectedDoctors={selectedDoctorIds}
          currentDepartment={selectedDept}
          currentSpecialization={selectedStatus}
          currentStatus={selectedStatus}
        />
      )}

      {/* ── Import/Export Audit History Modal ── */}
      {activeModal === 'history' && (
        <DoctorHistoryModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* ── Commit Result Summary Modal ── */}
      {activeModal === 'summary' && importSummary && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setActiveModal(null)}
          >
            <div
              className="relative w-full max-w-2xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
              style={{
                boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
              }}
              onClick={(e) => e.stopPropagation()}
            >
            <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center font-bold">
                  <CheckCircle2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-black text-base leading-tight">
                    Import Execution Summary
                  </h3>
                  <p className="text-[11px] text-emerald-100 font-medium">
                    Batch operation completed successfully
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-4 gap-2.5">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-center">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Selected</span>
                  <span className="text-xl font-black font-mono text-slate-900">{importSummary.total_selected}</span>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center">
                  <span className="text-[10px] text-emerald-700 font-bold uppercase block">Added</span>
                  <span className="text-xl font-black font-mono text-emerald-700">{importSummary.imported_count}</span>
                </div>
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-center">
                  <span className="text-[10px] text-blue-700 font-bold uppercase block">Updated</span>
                  <span className="text-xl font-black font-mono text-blue-700">{importSummary.updated_count || 0}</span>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-center">
                  <span className="text-[10px] text-amber-700 font-bold uppercase block">Skipped</span>
                  <span className="text-xl font-black font-mono text-amber-700">{importSummary.skipped_count}</span>
                </div>
              </div>

              {/* Imported or Updated Doctors List */}
              {importSummary.imported_doctors && importSummary.imported_doctors.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-bold text-xs text-slate-900 block">Committed Doctors:</span>
                  <div className="max-h-40 overflow-y-auto space-y-1 p-2 bg-slate-50 rounded-xl border border-slate-200">
                    {importSummary.imported_doctors.map((d, i) => (
                      <div key={i} className="px-3 py-1.5 bg-white rounded-lg border border-slate-100 flex items-center justify-between text-[11px]">
                        <div>
                          <span className="font-bold text-slate-900">{d.name}</span>
                          <span className="font-mono text-slate-400 text-[10px] ml-1.5">[{d.doctor_id}]</span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${d.action === 'UPDATED' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {d.action}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Skipped List */}
              {importSummary.skipped_doctors && importSummary.skipped_doctors.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-bold text-xs text-slate-900 block">Skipped Duplicates:</span>
                  <div className="max-h-36 overflow-y-auto space-y-1 p-2 bg-amber-50/50 rounded-xl border border-amber-200">
                    {importSummary.skipped_doctors.map((s, i) => (
                      <div key={i} className="px-3 py-1.5 bg-white rounded-lg border border-amber-100 flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-800">[{s.doctor_id}] {s.name}</span>
                        <span className="text-[10px] text-amber-700 font-semibold">{s.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition text-xs active:scale-95"
                >
                  Close &amp; Return to Directory
                </button>
              </div>
            </div>
          </div>
        </div>
        </GlobalModalPortal>
      )}

      {/* ── Enterprise Doctor Registration & Edit Modal ── */}
      {activeModal === 'form' && (
        <DoctorFormModal
          isOpen={true}
          doctorId={editingDoctorId}
          onClose={() => {
            setActiveModal(null);
            setEditingDoctorId(null);
          }}
          onSaved={() => {
            fetchDoctors();
          }}
        />
      )}
    </div>
  );
}
