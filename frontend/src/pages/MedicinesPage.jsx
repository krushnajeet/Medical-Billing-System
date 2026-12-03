import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  Pill,
  Search,
  Plus,
  Edit,
  Trash2,
  Boxes,
  X,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Barcode,
  Calendar,
  DollarSign,
  Tag,
  Download,
  Upload,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Eye,
  MapPin,
  CheckSquare,
  Square,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  HelpCircle,
  Clock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

import MedicineFormModal from '../components/MedicineFormModal';
import MedicineDetailModal from '../components/MedicineDetailModal';
import StockAdjustModal from '../components/StockAdjustModal';
import MedicineImportModal from '../components/MedicineImportModal';
import MedicineExportModal from '../components/MedicineExportModal';
import MedicineCategoriesModal from '../components/MedicineCategoriesModal';
import MedicineReportsModal from '../components/MedicineReportsModal';

export default function MedicinesPage({ initialAction = null, navTs = 0 }) {
  const { canOpenWindow, hasPermission } = useModules();
  const canAdd = hasPermission('medicines', 'add');
  const canEdit = hasPermission('medicines', 'edit');
  const canDelete = hasPermission('medicines', 'delete');
  const canImport = hasPermission('medicines', 'import');
  const canExport = hasPermission('medicines', 'export');
  const canStockAdjust = canOpenWindow(WINDOW_IDS.STOCK_ADJUSTMENT) || hasPermission('inventory', 'edit');
  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [metrics, setMetrics] = useState({
    totalMedicines: 0,
    availableMedicines: 0,
    lowStockMedicines: 0,
    outOfStockMedicines: 0,
    expiredBatchesCount: 0,
    expiringSoon30Count: 0,
    totalStockValue: 0,
    totalMrpValue: 0
  });

  const [loading, setLoading] = useState(true);
  const [metricsLoading, setMetricsLoading] = useState(true);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedManufacturer, setSelectedManufacturer] = useState('All');
  const [stockStatusTab, setStockStatusTab] = useState('ALL'); // 'ALL', 'IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'EXPIRED'
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  // Multi-selection for batch actions & targeted export
  const [selectedMedIds, setSelectedMedIds] = useState([]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modals state - Strict Single Active Modal
  // Values: null | 'form' | 'detail' | 'stock' | 'import' | 'export' | 'categories' | 'reports'
  const [activeModal, setActiveModal] = useState(null);
  const [editingMedicineId, setEditingMedicineId] = useState(null);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [adjustingMedicine, setAdjustingMedicine] = useState(null);
  const searchInputRef = useRef(null);

  // Notification Toast
  const [toastMessage, setToastMessage] = useState('');
  const showToast = (msg, duration = 3000) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), duration);
  };

  // Mutually Exclusive Modal Managers
  const closeAllModals = () => {
    setActiveModal(null);
  };

  const handleOpenAddMedicine = () => {
    if (!canAdd || !canOpenWindow(WINDOW_IDS.ADD_MEDICINE)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.ADD_MEDICINE, 'Add Medicine')}`);
      return;
    }
    posSound.playClick();
    setEditingMedicineId(null);
    setActiveModal('form');
  };

  const handleOpenEditMedicine = (med) => {
    if (!canEdit || !canOpenWindow(WINDOW_IDS.EDIT_MEDICINE)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.EDIT_MEDICINE, 'Edit Medicine')}`);
      return;
    }
    posSound.playClick();
    setEditingMedicineId(med.id || med.medicineId);
    setActiveModal('form');
  };

  const handleOpenDetailModal = (med) => {
    if (!canOpenWindow(WINDOW_IDS.MEDICINE_DETAILS)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.MEDICINE_DETAILS, 'Medicine Details')}`);
      return;
    }
    posSound.playClick();
    setSelectedMedicine(med);
    setActiveModal('detail');
  };

  const handleOpenStockAdjust = (med) => {
    if (!canStockAdjust) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.STOCK_ADJUSTMENT, 'Stock Adjustment')}`);
      return;
    }
    posSound.playClick();
    setAdjustingMedicine(med);
    setActiveModal('stock');
  };

  const handleOpenImportModal = () => {
    if (!canImport || !canOpenWindow(WINDOW_IDS.IMPORT_MEDICINES)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.IMPORT_MEDICINES, 'Import Medicines')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('import');
  };

  const handleOpenExportModal = () => {
    if (!canExport || !canOpenWindow(WINDOW_IDS.EXPORT_MEDICINES)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.EXPORT_MEDICINES, 'Export Medicines')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('export');
  };

  const handleOpenCategoriesModal = () => {
    if (!canEdit || !canOpenWindow(WINDOW_IDS.MEDICINE_CATEGORIES)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.MEDICINE_CATEGORIES, 'Medicine Categories')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('categories');
  };

  const handleOpenReportsModal = () => {
    if (!canOpenWindow(WINDOW_IDS.MEDICINE_REPORTS)) {
      posSound.playWarning();
      showToast(`Permission denied for ${getWindowTitle(WINDOW_IDS.MEDICINE_REPORTS, 'Medicine Reports')}`);
      return;
    }
    posSound.playClick();
    setActiveModal('reports');
  };

  useEffect(() => {
    if (!initialAction || loading) return;
    if (initialAction === 'add') handleOpenAddMedicine();
    else if (initialAction === 'import') handleOpenImportModal();
    else if (initialAction === 'export') handleOpenExportModal();
  }, [initialAction, navTs]);

  // Centralized Shortcuts Registration for Medicines
  useContextShortcuts(
    'medicines',
    {
      'medicines.search': () => {
        posSound.playClick();
        searchInputRef.current?.focus();
      },
      'medicines.add_new': handleOpenAddMedicine,
      'medicines.edit_selected': () => {
        const target = selectedMedicine || (medicines.length > 0 ? medicines[0] : null);
        if (target) handleOpenEditMedicine(target);
      },
      'medicines.stock_adjust': () => {
        const target = selectedMedicine || (medicines.length > 0 ? medicines[0] : null);
        if (target) handleOpenStockAdjust(target);
      },
      'medicines.categories': handleOpenCategoriesModal,
      'medicines.import': handleOpenImportModal,
      'medicines.export': handleOpenExportModal,
      'medicines.reports': handleOpenReportsModal,
      'medicines.refresh': () => {
        posSound.playClick();
        setSelectedMedIds([]);
        fetchMetrics();
        fetchMedicines();
        showToast('Inventory & metrics refreshed.');
      }
    },
    [medicines, selectedMedicine]
  );

  // Fetch Metrics
  const fetchMetrics = async () => {
    try {
      setMetricsLoading(true);
      const res = await api.getMedicineMetrics();
      if (res.success && res.metrics) {
        setMetrics(res.metrics);
      }
    } catch (err) {
      console.error('Error fetching medicine metrics:', err);
    } finally {
      setMetricsLoading(false);
    }
  };

  // Fetch Medicines
  const fetchMedicines = async () => {
    try {
      setLoading(true);
      const extra = {
        manufacturer: selectedManufacturer,
        stockStatus: stockStatusTab === 'EXPIRED' ? 'ALL' : stockStatusTab,
        expiryStatus: stockStatusTab === 'EXPIRED' ? 'EXPIRED' : 'ALL',
        sortBy: sortBy,
        sortOrder: sortOrder
      };
      const res = await api.getMedicines(search, selectedCategory, extra);
      if (res.success) {
        setMedicines(res.medicines || []);
      }
    } catch (err) {
      console.error('Error fetching medicines:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Categories
  const fetchCategories = async () => {
    try {
      const res = await api.getCategories();
      if (res.success) {
        setCategories(res.categories || []);
      }
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  };

  useEffect(() => {
    fetchMetrics();
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchMedicines();
    setCurrentPage(1);
  }, [search, selectedCategory, selectedManufacturer, stockStatusTab, sortBy, sortOrder]);

  const handleRefresh = () => {
    posSound.playClick();
    setSelectedMedIds([]);
    fetchMetrics();
    fetchMedicines();
    showToast('Inventory & metrics refreshed.');
  };

  // Extract unique manufacturers for dropdown filter
  const manufacturers = Array.from(
    new Set(medicines.map((m) => m.manufacturer).filter(Boolean))
  ).sort();

  // Selection Handlers
  const handleToggleSelect = (medId) => {
    setSelectedMedIds((prev) =>
      prev.includes(medId) ? prev.filter((id) => id !== medId) : [...prev, medId]
    );
  };

  const handleSelectAll = () => {
    const pageIds = paginatedMedicines.map((m) => m.medicineId || m.id);
    setSelectedMedIds(pageIds);
  };

  const handleDeselectAll = () => {
    setSelectedMedIds([]);
  };

  // Delete Medicine
  const handleDelete = async (med) => {
    const medName = med.name || 'this medicine';
    if (!confirm(`Are you sure you want to remove "${medName}" from catalogue? This action is audited.`)) {
      return;
    }
    try {
      await api.deleteMedicine(med.id || med.medicineId);
      posSound.playSuccess();
      showToast(`Medicine "${medName}" removed from catalogue.`);
      fetchMedicines();
      fetchMetrics();
    } catch (err) {
      alert(err.message || 'Failed to delete medicine');
    }
  };

  // Pagination calculation
  const totalPages = Math.ceil(medicines.length / pageSize) || 1;
  const paginatedMedicines = medicines.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 animate-fade-in text-slate-800">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[2000] px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-xl flex items-center gap-2 border border-slate-700 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ── TOP HEADER ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-700 via-indigo-700 to-sky-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <Pill className="w-6 h-6 text-white" strokeWidth={2.3} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight">
                {getWindowTitle(WINDOW_IDS.MEDICINE_LIST, 'Medicine List')}
              </h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-mono font-bold">
                {metrics.totalMedicines} Formulations
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Comprehensive drug formulary, FEFO batch tracking, barcode lookup &amp; stock valuation
            </p>
          </div>
        </div>

        {/* Quick Report Link */}
        {canOpenWindow(WINDOW_IDS.MEDICINE_REPORTS) && (
          <button
            type="button"
            onClick={handleOpenReportsModal}
            className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition shadow-2xs flex items-center gap-1.5 active:scale-95"
          >
            <FileText className="w-4 h-4 text-indigo-600" />
            <span>{getWindowTitle(WINDOW_IDS.MEDICINE_REPORTS, 'Medicine Reports')}</span>
          </button>
        )}
      </div>

      {/* ── 1. SUMMARY METRICS DASHBOARD CARDS ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {/* Total Medicines */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Items</span>
            <Pill className="w-4 h-4 text-blue-600" />
          </div>
          <div className="font-mono font-black text-lg text-slate-900">
            {metrics.totalMedicines}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Catalogued Formulations</span>
        </div>

        {/* Available Medicines */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Available</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono font-black text-lg text-emerald-700">
            {metrics.availableMedicines}
          </div>
          <span className="text-[10px] text-emerald-600/80 font-medium">In Healthy Stock</span>
        </div>

        {/* Low Stock Medicines */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Low Stock</span>
            <TrendingDown className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono font-black text-lg text-amber-700">
            {metrics.lowStockMedicines}
          </div>
          <span className="text-[10px] text-amber-600/80 font-medium">Below Reorder Level</span>
        </div>

        {/* Out of Stock Medicines */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-rose-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Out of Stock</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-mono font-black text-lg text-rose-700">
            {metrics.outOfStockMedicines}
          </div>
          <span className="text-[10px] text-rose-600/80 font-medium">Zero Shelf Inventory</span>
        </div>

        {/* Expired Medicines */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-rose-700 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Expired Batches</span>
            <AlertTriangle className="w-4 h-4 text-rose-700" />
          </div>
          <div className="font-mono font-black text-lg text-rose-800">
            {metrics.expiredBatchesCount}
          </div>
          <span className="text-[10px] text-rose-700/80 font-medium">Non-billable Quarantine</span>
        </div>

        {/* Expiring Soon */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Expiring &lt;30d</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono font-black text-lg text-amber-800">
            {metrics.expiringSoon30Count}
          </div>
          <span className="text-[10px] text-amber-600/80 font-medium">Priority Dispense</span>
        </div>

        {/* Total Stock Value */}
        <div className="bg-gradient-to-br from-blue-700 to-indigo-800 rounded-2xl p-3.5 text-white shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-blue-200 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Value</span>
            <DollarSign className="w-4 h-4 text-blue-300" />
          </div>
          <div className="font-mono font-black text-base text-white truncate">
            ₹{Number(metrics.totalStockValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] text-blue-200 block truncate">
            MRP: ₹{Number(metrics.totalMrpValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
          </span>
        </div>
      </div>

      {/* ── 2. ACTION BAR (Primary Buttons) ── */}
      <div className="bg-white rounded-3xl p-3 sm:p-4 border border-slate-200/80 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Button 1: Add Medicine */}
            {canAdd && canOpenWindow(WINDOW_IDS.ADD_MEDICINE) && (
              <button
                type="button"
                onClick={handleOpenAddMedicine}
                className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl transition shadow-md shadow-blue-600/25 flex items-center gap-2 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>{getWindowTitle(WINDOW_IDS.ADD_MEDICINE, 'Add Medicine')}</span>
              </button>
            )}

            {/* Button 2: Import Medicines */}
            {canImport && canOpenWindow(WINDOW_IDS.IMPORT_MEDICINES) && (
              <button
                type="button"
                onClick={handleOpenImportModal}
                className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-2xl transition flex items-center gap-2 active:scale-95"
              >
                <Upload className="w-4 h-4 text-emerald-600" />
                <span>{getWindowTitle(WINDOW_IDS.IMPORT_MEDICINES, 'Import Medicines')}</span>
              </button>
            )}

            {/* Button 3: Export Medicines */}
            {canExport && canOpenWindow(WINDOW_IDS.EXPORT_MEDICINES) && (
              <button
                type="button"
                onClick={handleOpenExportModal}
                className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition flex items-center gap-2 active:scale-95"
              >
                <Download className="w-4 h-4 text-emerald-600" />
                <span>{getWindowTitle(WINDOW_IDS.EXPORT_MEDICINES, 'Export Medicines')}</span>
              </button>
            )}

            {/* Button 4: Categories */}
            {canEdit && canOpenWindow(WINDOW_IDS.MEDICINE_CATEGORIES) && (
              <button
                type="button"
                onClick={handleOpenCategoriesModal}
                className="px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition flex items-center gap-1.5 active:scale-95"
              >
                <Tag className="w-4 h-4 text-blue-600" />
                <span>Categories</span>
              </button>
            )}
          </div>

          {/* Right Group: Refresh & Quick Template */}
          <div className="flex items-center gap-2">
            {canImport && (
              <button
                type="button"
                onClick={() => api.downloadFile(api.medicineXlsxTemplateUrl, 'aarogyam_medicine_template.xlsx').catch((err) => alert(err.message || 'Download failed'))}
                className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 font-semibold text-xs rounded-xl border border-slate-200 transition flex items-center gap-1.5 active:scale-95"
                title="Download Excel import template"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>Excel Template</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleRefresh}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition active:scale-95"
              title="Refresh Medicine List"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Multi-Selection Floating Action Strip */}
        {selectedMedIds.length > 0 && (
          <div className="mt-3 p-2.5 bg-blue-50 border border-blue-200 rounded-2xl flex items-center justify-between text-xs animate-fade-in">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-blue-950 font-mono">
                {selectedMedIds.length}
              </span>
              <span className="text-blue-800 font-medium">medicines selected for targeted export or review</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDeselectAll}
                className="px-2.5 py-1 text-slate-600 hover:text-slate-900 font-semibold"
              >
                Clear Selection
              </button>
              <button
                type="button"
                onClick={handleOpenExportModal}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Selected</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── 3. SEARCH & ADVANCED FILTERS ── */}
      <div className="bg-white rounded-3xl p-3 sm:p-4 border border-slate-200/80 shadow-2xs space-y-3">
        {/* Quick Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1 text-xs font-bold border-b border-slate-100">
          {[
            { id: 'ALL', label: 'All Medicines', count: metrics.totalMedicines },
            { id: 'IN_STOCK', label: 'In Stock', count: metrics.availableMedicines },
            { id: 'LOW_STOCK', label: 'Low Stock Alerts', count: metrics.lowStockMedicines },
            { id: 'OUT_OF_STOCK', label: 'Out of Stock', count: metrics.outOfStockMedicines },
            { id: 'EXPIRED', label: 'Expired Batches', count: metrics.expiredBatchesCount }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStockStatusTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 shrink-0 ${
                stockStatusTab === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  stockStatusTab === tab.id ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Live Search */}
          <div className="relative flex-1 min-w-[240px]">
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by medicine name, generic salt, ID, barcode, or batch... [/]"
              className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-500 outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:border-blue-500 outline-none"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Manufacturer Dropdown */}
          <select
            value={selectedManufacturer}
            onChange={(e) => setSelectedManufacturer(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:border-blue-500 outline-none"
          >
            <option value="All">All Manufacturers</option>
            {manufacturers.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          {/* Sort By Dropdown */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:border-blue-500 outline-none"
          >
            <option value="name">Sort by Name</option>
            <option value="stock">Sort by Available Stock</option>
            <option value="expiry">Sort by Expiry Date (FEFO)</option>
            <option value="price">Sort by Price (MRP)</option>
            <option value="id">Sort by Medicine ID</option>
          </select>

          {/* Clear Filters */}
          {(search || selectedCategory !== 'All' || selectedManufacturer !== 'All' || stockStatusTab !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('All');
                setSelectedManufacturer('All');
                setStockStatusTab('ALL');
              }}
              className="text-xs font-bold text-slate-500 hover:text-rose-600 transition flex items-center gap-1 px-2 py-1"
            >
              <X className="w-3.5 h-3.5" /> Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* ── 4. MEDICINE LIST DATA TABLE ── */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="py-24 text-center text-slate-400 font-semibold flex flex-col items-center gap-2">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs">Loading medicine catalogue...</span>
          </div>
        ) : medicines.length === 0 ? (
          /* Empty State */
          <div className="py-20 text-center px-6 space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
              <Pill className="w-8 h-8" />
            </div>
            <h3 className="font-black text-base text-slate-900">No medicines found matching filters</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Try clearing your search query or catalog a new medicine formulation with "+ Add Medicine".
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={
                        paginatedMedicines.length > 0 &&
                        paginatedMedicines.every((m) => selectedMedIds.includes(m.medicineId || m.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) handleSelectAll();
                        else handleDeselectAll();
                      }}
                      className="w-4 h-4 rounded text-blue-600"
                    />
                  </th>
                  <th className="py-3 px-3">Item ID</th>
                  <th className="py-3 px-4">Medicine Name &amp; Salt</th>
                  <th className="py-3 px-3">Category &amp; Form</th>
                  <th className="py-3 px-3">Manufacturer &amp; Rack</th>
                  <th className="py-3 px-3 text-center">Available Stock</th>
                  <th className="py-3 px-3 text-right">Cost Price (₹)</th>
                  <th className="py-3 px-3 text-right">MRP (₹)</th>
                  <th className="py-3 px-3 text-right">Selling Price (₹)</th>
                  <th className="py-3 px-3 text-center">Active Batch &amp; Expiry</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {paginatedMedicines.map((med) => {
                  const medId = med.medicineId || med.id;
                  const isSelected = selectedMedIds.includes(medId);
                  const activeB = med.activeBatch;
                  const stock = med.totalStock || 0;
                  const minStock = med.minimumStock || 10;
                  const isExpired = med.isExpired;
                  const isLow = stock <= minStock;

                  return (
                    <tr
                      key={medId}
                      className={`hover:bg-slate-50/80 transition ${isSelected ? 'bg-blue-50/40' : ''}`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(medId)}
                          className="w-4 h-4 rounded text-blue-600"
                        />
                      </td>

                      {/* Item ID */}
                      <td className="py-3 px-3 font-mono font-bold text-slate-900 text-[11px]">
                        {med.medicineId || med.id}
                      </td>

                      {/* Medicine Name & Salt */}
                      <td className="py-3 px-4">
                        <div
                          onClick={() => handleOpenDetailModal(med)}
                          className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer flex items-center gap-1.5"
                        >
                          <span>{med.name}</span>
                          {med.prescriptionRequired && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
                              Rx
                            </span>
                          )}
                        </div>
                        {med.genericName && (
                          <div className="text-[10px] text-slate-400 font-normal truncate max-w-xs">
                            {med.genericName}
                          </div>
                        )}
                      </td>

                      {/* Category & Type */}
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-700">{med.category}</div>
                        <span className="text-[10px] text-slate-400 font-normal">
                          {med.medicineType || 'Tablet'} • {med.unit || 'Strip'}
                        </span>
                      </td>

                      {/* Manufacturer & Location */}
                      <td className="py-3 px-3">
                        <div className="text-slate-800 font-medium truncate max-w-[140px]">
                          {med.manufacturer || '—'}
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{med.rack || med.storageLocation || 'Unassigned'}</span>
                        </div>
                      </td>

                      {/* Available Stock */}
                      <td className="py-3 px-3 text-center font-mono">
                        {stock === 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-black text-[10px]">
                            OUT OF STOCK
                          </span>
                        ) : isLow ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                            {stock} (Low &le;{minStock})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            {stock} {med.unit || ''}
                          </span>
                        )}
                      </td>

                      {/* Cost Price */}
                      <td className="py-3 px-3 text-right font-mono text-slate-500">
                        ₹{activeB ? Number(activeB.purchasePrice || 0).toFixed(2) : '—'}
                      </td>

                      {/* MRP */}
                      <td className="py-3 px-3 text-right font-mono text-slate-700 font-semibold">
                        ₹{activeB ? Number(activeB.mrp || 0).toFixed(2) : '—'}
                      </td>

                      {/* Selling Price */}
                      <td className="py-3 px-3 text-right font-mono font-extrabold text-emerald-700">
                        ₹{activeB ? Number(activeB.sellingPrice || 0).toFixed(2) : '—'}
                      </td>

                      {/* Active Batch & Expiry */}
                      <td className="py-3 px-3 text-center">
                        {activeB ? (
                          <div>
                            <div className="font-mono font-bold text-slate-800 text-[11px]">
                              {activeB.batchNumber}
                            </div>
                            <div className="text-[10px] mt-0.5">
                              {isExpired ? (
                                <span className="text-rose-600 font-bold">Expired</span>
                              ) : med.nearestDaysToExpiry !== null && med.nearestDaysToExpiry <= 60 ? (
                                <span className="text-amber-600 font-bold">
                                  {(activeB.expiryDate || '').split('T')[0]} ({med.nearestDaysToExpiry}d)
                                </span>
                              ) : (
                                <span className="text-slate-400 font-mono">
                                  {(activeB.expiryDate || '').split('T')[0]}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[10px]">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {canOpenWindow(WINDOW_IDS.MEDICINE_DETAILS) && (
                            <button
                              type="button"
                              onClick={() => handleOpenDetailModal(med)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                              title={getWindowTitle(WINDOW_IDS.MEDICINE_DETAILS, 'Medicine Details')}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canEdit && canOpenWindow(WINDOW_IDS.EDIT_MEDICINE) && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditMedicine(med)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition"
                              title={getWindowTitle(WINDOW_IDS.EDIT_MEDICINE, 'Edit Medicine')}
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canStockAdjust && (
                            <button
                              type="button"
                              onClick={() => handleOpenStockAdjust(med)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition"
                              title={getWindowTitle(WINDOW_IDS.STOCK_ADJUSTMENT, 'Stock Adjustment')}
                            >
                              <Boxes className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(med)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                              title="Remove Medicine"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── 5. PAGINATION BAR ── */}
        {medicines.length > 0 && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-500">
              <span>Showing</span>
              <span className="font-mono font-bold text-slate-800">
                {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, medicines.length)}
              </span>
              <span>of</span>
              <span className="font-mono font-bold text-slate-800">{medicines.length}</span>
              <span>formulations</span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 outline-none"
              >
                <option value={10}>10 / page</option>
                <option value={15}>15 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>

              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="font-mono font-bold px-2 text-slate-800">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── ALL MODALS (Strictly Mutually Exclusive) ── */}

      {/* 1. Add / Edit Medicine Form Modal */}
      {activeModal === 'form' && (
        <MedicineFormModal
          isOpen={true}
          onClose={() => {
            setActiveModal(null);
            setEditingMedicineId(null);
          }}
          medicineId={editingMedicineId}
          categories={categories}
          onSaved={() => {
            fetchMedicines();
            fetchMetrics();
          }}
        />
      )}

      {/* 2. Medicine Detail Modal */}
      {activeModal === 'detail' && selectedMedicine && (
        <MedicineDetailModal
          isOpen={true}
          onClose={() => {
            setActiveModal(null);
            setSelectedMedicine(null);
          }}
          medicine={selectedMedicine}
          onEdit={(med) => handleOpenEditMedicine(med)}
          onAdjustStock={(med) => handleOpenStockAdjust(med)}
        />
      )}

      {/* 3. Stock Adjustment Modal */}
      {activeModal === 'stock' && adjustingMedicine && (
        <StockAdjustModal
          isOpen={true}
          onClose={() => {
            setActiveModal(null);
            setAdjustingMedicine(null);
          }}
          medicine={adjustingMedicine}
          onAdjusted={() => {
            fetchMedicines();
            fetchMetrics();
          }}
        />
      )}

      {/* 4. Import Modal (Excel / CSV) */}
      {activeModal === 'import' && (
        <MedicineImportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          onImportSuccess={() => {
            fetchMedicines();
            fetchMetrics();
            fetchCategories();
          }}
        />
      )}

      {/* 5. Export Modal */}
      {activeModal === 'export' && (
        <MedicineExportModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          totalMedicinesCount={medicines.length}
          selectedMedicines={selectedMedIds}
          currentCategory={selectedCategory}
          currentStockStatus={stockStatusTab}
        />
      )}

      {/* 6. Categories Manager Modal */}
      {activeModal === 'categories' && (
        <MedicineCategoriesModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          categories={categories}
          onCategoriesChanged={() => {
            fetchCategories();
            fetchMedicines();
          }}
        />
      )}

      {/* 7. Reports Modal */}
      {activeModal === 'reports' && (
        <MedicineReportsModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
