import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import {
  Pill,
  X,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Building2,
  Tag,
  DollarSign,
  Calendar,
  Layers,
  MapPin,
  ShieldCheck,
  FileText,
  Boxes,
  Barcode,
  Plus,
  Percent,
  Check
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

const MEDICINE_TYPES = [
  'Tablet', 'Capsule', 'Syrup', 'Suspension', 'Injection', 'Cream', 'Ointment',
  'Gel', 'Drops', 'Inhaler', 'Powder', 'Lotion', 'Sachet', 'Spray', 'Infusion'
];

const PACK_UNITS = [
  'Strip', 'Bottle', 'Box', 'Vial', 'Ampoule', 'Tube', 'Sachet', 'Blister', 'Jar', 'Piece'
];

const GST_RATES = [0, 5, 12, 18, 28];

export default function MedicineFormModal({
  isOpen,
  onClose,
  medicineId = null,
  categories = [],
  onSaved
}) {
  if (!isOpen) return null;

  // View modes: 6 dedicated tabs or 'all' continuous view
  const [activeTab, setActiveTab] = useState('basic'); // 'basic', 'manufacturer', 'inventory', 'pricing', 'dates', 'additional', 'all'
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  const nameInputRef = useRef(null);

  const getInitialForm = () => ({
    id: '',
    medicineId: '',
    // 1. Basic Medicine Information
    name: '',
    genericName: '',
    brandName: '',
    category: categories.length > 0 ? categories[0] : 'Antibiotics',
    medicineType: 'Tablet',
    composition: '',
    strength: '500 mg',
    description: '',
    // 2. Manufacturer Information
    manufacturer: '',
    supplierName: '',
    // 3. Batch and Inventory Details
    batchNumber: `BAT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    barcode: '',
    availableQuantity: 100,
    minimumStock: 15,
    unit: 'Strip',
    packSize: '10 Tablets/Strip',
    rack: 'Rack A1',
    shelfNumber: 'Shelf 1',
    // 4. Pricing and Tax Details
    purchasePrice: 20.0,
    sellingPrice: 30.0,
    mrp: 35.0,
    gstRate: 12,
    hsnCode: '3004',
    // 5. Manufacturing and Expiry Dates
    manufacturingDate: new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0],
    expiryDate: new Date(Date.now() + 540 * 86400000).toISOString().split('T')[0],
    purchaseDate: new Date().toISOString().split('T')[0],
    // 6. Additional Information
    prescriptionRequired: false,
    status: 'ACTIVE'
  });

  const [form, setForm] = useState(getInitialForm);

  // Load existing medicine details if editing
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');
    setIsDirty(false);
    setActiveTab('basic');

    if (medicineId) {
      setInitialLoading(true);
      api.getMedicine(medicineId)
        .then((res) => {
          if (res.success && res.medicine) {
            const m = res.medicine;
            const primaryBatch = res.batches && res.batches.length > 0 ? res.batches[0] : null;
            setForm({
              id: m.id || m.medicineId,
              medicineId: m.medicineId || '',
              name: m.name || '',
              genericName: m.genericName || '',
              brandName: m.brandName || '',
              category: m.category || 'Antibiotics',
              medicineType: m.medicineType || 'Tablet',
              manufacturer: m.manufacturer || '',
              composition: m.composition || '',
              strength: m.strength || '',
              description: m.description || '',
              // Inventory
              batchNumber: primaryBatch ? primaryBatch.batchNumber : '',
              barcode: m.barcode || (primaryBatch ? primaryBatch.barcode : '') || '',
              purchasePrice: primaryBatch ? primaryBatch.purchasePrice : 0.0,
              sellingPrice: primaryBatch ? primaryBatch.sellingPrice : 0.0,
              mrp: primaryBatch ? primaryBatch.mrp : 0.0,
              availableQuantity: m.totalStock || (primaryBatch ? primaryBatch.quantity : 0),
              minimumStock: m.minimumStock || 10,
              unit: m.unit || 'Strip',
              packSize: m.packSize || '10s',
              rack: m.rack || m.storageLocation || 'Rack A1',
              shelfNumber: m.shelfNumber || '',
              supplierName: m.supplierName || (primaryBatch ? primaryBatch.supplierName : '') || '',
              manufacturingDate: primaryBatch ? primaryBatch.manufacturingDate : '',
              expiryDate: primaryBatch ? primaryBatch.expiryDate : '',
              purchaseDate: new Date().toISOString().split('T')[0],
              prescriptionRequired: Boolean(m.prescriptionRequired),
              gstRate: m.gstRate ?? 12,
              hsnCode: m.hsnCode || '3004',
              status: m.status || 'ACTIVE'
            });
          }
        })
        .catch((err) => {
          setErrorMsg(err.message || 'Error loading medicine details');
        })
        .finally(() => {
          setInitialLoading(false);
        });
    } else {
      setForm(getInitialForm());
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, medicineId]);

  // Keyboard navigation: Escape to cancel, Ctrl+S to save
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        handleSubmit(e, false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, form, isDirty]);

  const updateField = (field, value) => {
    setIsDirty(true);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCancel = () => {
    if (isDirty) {
      if (!window.confirm('Discard unsaved medicine changes?')) {
        return;
      }
    }
    onClose();
  };

  const validateForm = () => {
    if (!form.name.trim()) {
      setActiveTab('basic');
      setErrorMsg('Medicine Name is required.');
      return false;
    }

    if (!medicineId && (!form.batchNumber.trim() || !form.expiryDate.trim())) {
      setActiveTab('inventory');
      setErrorMsg('Batch Number and Expiry Date are required for new medicine inventory tracking.');
      return false;
    }

    if (Number(form.sellingPrice) > Number(form.mrp) && Number(form.mrp) > 0) {
      setActiveTab('pricing');
      setErrorMsg(`Selling Price (₹${form.sellingPrice}) cannot exceed MRP (₹${form.mrp}).`);
      return false;
    }

    return true;
  };

  const handleSubmit = async (e, addAnother = false) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMsg('');

    if (!validateForm()) return;

    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        genericName: form.genericName.trim(),
        brandName: form.brandName.trim(),
        category: form.category,
        medicineType: form.medicineType,
        manufacturer: form.manufacturer.trim(),
        composition: form.composition.trim(),
        strength: form.strength.trim(),
        description: form.description.trim(),
        rack: form.rack.trim(),
        shelfNumber: form.shelfNumber.trim(),
        supplierName: form.supplierName.trim(),
        barcode: form.barcode.trim(),
        hsnCode: form.hsnCode.trim() || '3004',
        packSize: form.packSize.trim() || '10s',
        unit: form.unit,
        gstRate: Number(form.gstRate) || 12.0,
        minimumStock: Number(form.minimumStock) || 10,
        prescriptionRequired: Boolean(form.prescriptionRequired),
        status: form.status,
        storageLocation: form.rack.trim()
      };

      if (!medicineId && form.batchNumber.trim()) {
        payload.initialBatch = {
          batchNumber: form.batchNumber.trim(),
          barcode: form.barcode.trim(),
          purchasePrice: Number(form.purchasePrice) || 0.0,
          sellingPrice: Number(form.sellingPrice) || Number(form.mrp) || 0.0,
          mrp: Number(form.mrp) || 0.0,
          quantity: Number(form.availableQuantity) || 0,
          manufacturingDate: form.manufacturingDate,
          expiryDate: form.expiryDate,
          supplierName: form.supplierName.trim()
        };
      }

      const res = form.id
        ? await api.updateMedicine(form.id, payload)
        : await api.createMedicine(payload);

      if (res.success) {
        posSound.playSuccess();
        setSuccessMsg(res.message || 'Medicine catalogued successfully!');
        setIsDirty(false);
        onSaved?.(res.medicine);

        if (addAnother) {
          // Reset form fields for rapid consecutive entry
          setForm((prev) => ({
            ...getInitialForm(),
            category: prev.category,
            manufacturer: prev.manufacturer,
            supplierName: prev.supplierName,
            rack: prev.rack,
            gstRate: prev.gstRate
          }));
          setActiveTab('basic');
          setTimeout(() => {
            setSuccessMsg('');
            nameInputRef.current?.focus();
          }, 1500);
        } else {
          setTimeout(() => {
            onClose?.();
          }, 600);
        }
      } else {
        throw new Error(res.detail || res.message || 'Failed to save medicine');
      }
    } catch (err) {
      posSound.playWarning();
      setErrorMsg(err.message || 'Operation failed. Check required fields.');
    } finally {
      setLoading(false);
    }
  };

  const SECTIONS = [
    { id: 'basic', label: '1. Basic Info', icon: Pill },
    { id: 'manufacturer', label: '2. Manufacturer', icon: Building2 },
    { id: 'inventory', label: '3. Batch & Stock', icon: Boxes },
    { id: 'pricing', label: '4. Pricing & Tax', icon: DollarSign },
    { id: 'dates', label: '5. Dates & Shelf', icon: Calendar },
    { id: 'additional', label: '6. Additional Info', icon: ShieldCheck },
    { id: 'all', label: 'All Sections', icon: Layers }
  ];

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={handleCancel}
      >
      <div
        className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. FIXED HEADER (shrink-0) */}
        <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-5 sm:px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
              <Pill className="w-5 h-5 text-white" strokeWidth={2.3} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base sm:text-lg tracking-tight leading-tight">
                  {medicineId
                    ? getWindowTitle(WINDOW_IDS.EDIT_MEDICINE, 'Edit Medicine')
                    : getWindowTitle(WINDOW_IDS.ADD_MEDICINE, 'Add Medicine')}
                </h3>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white/20 font-bold border border-white/30 text-white tracking-wider">
                  {form.medicineId || 'AUTO-ID'}
                </span>
              </div>
              <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                Pharmaceutical Formulary Master • FEFO Batches &amp; Inventory Management
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancel}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition active:scale-95"
            title="Cancel & Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. SECTION NAV STRIP (shrink-0) */}
        <div className="shrink-0 bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const isActive = activeTab === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveTab(s.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-600'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* NOTIFICATIONS (shrink-0) */}
        {errorMsg && (
          <div className="shrink-0 mx-5 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {successMsg && (
          <div className="shrink-0 mx-5 mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* FORM CONTAINER: WRAPS BODY + STICKY FOOTER */}
        <form onSubmit={(e) => handleSubmit(e, false)} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* 3. SCROLLABLE FORM BODY (flex-1 min-h-0 overflow-y-auto) */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs text-slate-700">
            {initialLoading ? (
              <div className="py-24 text-center text-slate-400 font-semibold flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <span>Loading medicine formulation details...</span>
              </div>
            ) : (
              <>
                {/* SECTION 1: BASIC MEDICINE INFORMATION */}
                {(activeTab === 'basic' || activeTab === 'all') && (
                  <div className="space-y-3.5 p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80">
                    <div className="flex items-center gap-2 text-slate-900 font-black text-xs uppercase tracking-wider pb-1 border-b border-slate-200">
                      <Pill className="w-4 h-4 text-blue-600" />
                      <span>1. Basic Medicine Information</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="font-bold text-slate-700 block mb-1">
                          Medicine Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          ref={nameInputRef}
                          type="text"
                          required
                          value={form.name}
                          onChange={(e) => updateField('name', e.target.value)}
                          placeholder="e.g. Paracetamol 500mg, Augmentin 625 Duo"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 focus:border-blue-500 outline-none shadow-2xs"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Medicine Category</label>
                        <select
                          value={form.category}
                          onChange={(e) => updateField('category', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900 focus:border-blue-500 outline-none"
                        >
                          {categories.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Generic Name</label>
                        <input
                          type="text"
                          value={form.genericName}
                          onChange={(e) => updateField('genericName', e.target.value)}
                          placeholder="e.g. Amoxicillin + Clavulanic Acid"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Brand Name</label>
                        <input
                          type="text"
                          value={form.brandName}
                          onChange={(e) => updateField('brandName', e.target.value)}
                          placeholder="e.g. GSK, Sun Pharma, Cipla"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Dosage Form Type</label>
                        <select
                          value={form.medicineType}
                          onChange={(e) => updateField('medicineType', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900 focus:border-blue-500 outline-none"
                        >
                          {MEDICINE_TYPES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Strength (Dosage)</label>
                        <input
                          type="text"
                          value={form.strength}
                          onChange={(e) => updateField('strength', e.target.value)}
                          placeholder="e.g. 500 mg, 10 mg/ml"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="font-bold text-slate-700 block mb-1">Composition (Active Ingredients)</label>
                        <input
                          type="text"
                          value={form.composition}
                          onChange={(e) => updateField('composition', e.target.value)}
                          placeholder="e.g. Paracetamol IP 500mg, Caffeine 30mg"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="font-bold text-slate-700 block mb-1">Description &amp; Usage Instructions</label>
                        <input
                          type="text"
                          value={form.description}
                          onChange={(e) => updateField('description', e.target.value)}
                          placeholder="e.g. Antipyretic & analgesic. Take after meals. Store below 25°C."
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 2: MANUFACTURER INFORMATION */}
                {(activeTab === 'manufacturer' || activeTab === 'all') && (
                  <div className="space-y-3.5 p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80">
                    <div className="flex items-center gap-2 text-slate-900 font-black text-xs uppercase tracking-wider pb-1 border-b border-slate-200">
                      <Building2 className="w-4 h-4 text-indigo-600" />
                      <span>2. Manufacturer &amp; Supplier Information</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Manufacturer Name</label>
                        <input
                          type="text"
                          value={form.manufacturer}
                          onChange={(e) => updateField('manufacturer', e.target.value)}
                          placeholder="e.g. GlaxoSmithKline Pharmaceuticals Ltd"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Preferred Supplier Name</label>
                        <input
                          type="text"
                          value={form.supplierName}
                          onChange={(e) => updateField('supplierName', e.target.value)}
                          placeholder="e.g. Apex Pharma Distributors, Metro Medicals"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 3: BATCH AND INVENTORY DETAILS */}
                {(activeTab === 'inventory' || activeTab === 'all') && (
                  <div className="space-y-3.5 p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80">
                    <div className="flex items-center gap-2 text-slate-900 font-black text-xs uppercase tracking-wider pb-1 border-b border-slate-200">
                      <Boxes className="w-4 h-4 text-emerald-600" />
                      <span>3. Batch &amp; Inventory Details</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Batch Number {!medicineId && <span className="text-rose-500">*</span>}
                        </label>
                        <input
                          type="text"
                          value={form.batchNumber}
                          onChange={(e) => updateField('batchNumber', e.target.value)}
                          placeholder="e.g. BAT-2026-9081"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Barcode / QR Code</label>
                        <input
                          type="text"
                          value={form.barcode}
                          onChange={(e) => updateField('barcode', e.target.value)}
                          placeholder="Scan or enter barcode"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Available Quantity {!medicineId && <span className="text-rose-500">*</span>}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={form.availableQuantity}
                          onChange={(e) => updateField('availableQuantity', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Minimum Reorder Stock</label>
                        <input
                          type="number"
                          min="0"
                          value={form.minimumStock}
                          onChange={(e) => updateField('minimumStock', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Unit of Measurement</label>
                        <select
                          value={form.unit}
                          onChange={(e) => updateField('unit', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900 focus:border-blue-500 outline-none"
                        >
                          {PACK_UNITS.map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Pack Size</label>
                        <input
                          type="text"
                          value={form.packSize}
                          onChange={(e) => updateField('packSize', e.target.value)}
                          placeholder="e.g. 10 Tablets/Strip, 100ml Bottle"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Rack / Storage Bin</label>
                        <input
                          type="text"
                          value={form.rack}
                          onChange={(e) => updateField('rack', e.target.value)}
                          placeholder="e.g. Rack A1, Cold Storage"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Shelf / Drawer Number</label>
                        <input
                          type="text"
                          value={form.shelfNumber}
                          onChange={(e) => updateField('shelfNumber', e.target.value)}
                          placeholder="e.g. Shelf 2, Tray 4"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 4: PRICING AND TAX DETAILS */}
                {(activeTab === 'pricing' || activeTab === 'all') && (
                  <div className="space-y-3.5 p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80">
                    <div className="flex items-center gap-2 text-slate-900 font-black text-xs uppercase tracking-wider pb-1 border-b border-slate-200">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      <span>4. Pricing &amp; Tax Details</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Purchase Price (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={form.purchasePrice}
                          onChange={(e) => updateField('purchasePrice', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Selling Price (₹) <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={form.sellingPrice}
                          onChange={(e) => updateField('sellingPrice', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-blue-700 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          MRP (₹) <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={form.mrp}
                          onChange={(e) => updateField('mrp', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-emerald-700 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">GST Rate (%)</label>
                        <select
                          value={form.gstRate}
                          onChange={(e) => updateField('gstRate', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900 focus:border-blue-500 outline-none"
                        >
                          {GST_RATES.map((r) => (
                            <option key={r} value={r}>{r}% GST</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">HSN Code</label>
                        <input
                          type="text"
                          value={form.hsnCode}
                          onChange={(e) => updateField('hsnCode', e.target.value)}
                          placeholder="3004"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 5: MANUFACTURING AND EXPIRY DATES */}
                {(activeTab === 'dates' || activeTab === 'all') && (
                  <div className="space-y-3.5 p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80">
                    <div className="flex items-center gap-2 text-slate-900 font-black text-xs uppercase tracking-wider pb-1 border-b border-slate-200">
                      <Calendar className="w-4 h-4 text-sky-600" />
                      <span>5. Manufacturing &amp; Expiry Dates</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Manufacturing Date</label>
                        <input
                          type="date"
                          value={form.manufacturingDate}
                          onChange={(e) => updateField('manufacturingDate', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Expiry Date {!medicineId && <span className="text-rose-500">*</span>}
                        </label>
                        <input
                          type="date"
                          required={!medicineId}
                          value={form.expiryDate}
                          onChange={(e) => updateField('expiryDate', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Purchase / Inward Date</label>
                        <input
                          type="date"
                          value={form.purchaseDate}
                          onChange={(e) => updateField('purchaseDate', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900 focus:border-blue-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 6: ADDITIONAL INFORMATION */}
                {(activeTab === 'additional' || activeTab === 'all') && (
                  <div className="space-y-3.5 p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80">
                    <div className="flex items-center gap-2 text-slate-900 font-black text-xs uppercase tracking-wider pb-1 border-b border-slate-200">
                      <ShieldCheck className="w-4 h-4 text-amber-600" />
                      <span>6. Regulatory &amp; Catalogue Status</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Medicine Status</label>
                        <select
                          value={form.status}
                          onChange={(e) => updateField('status', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900 focus:border-blue-500 outline-none"
                        >
                          <option value="ACTIVE">Active (Available for POS billing)</option>
                          <option value="INACTIVE">Inactive (Disabled / Discontinued)</option>
                        </select>
                      </div>

                      <div className="flex items-center pt-5">
                        <label className="flex items-center gap-2.5 cursor-pointer font-bold text-slate-800 text-xs">
                          <input
                            type="checkbox"
                            checked={form.prescriptionRequired}
                            onChange={(e) => updateField('prescriptionRequired', e.target.checked)}
                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                          />
                          <span>Prescription Required (Schedule H / H1 / X / Narcotic)</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 4. FIXED STICKY ACTION BAR (shrink-0) */}
          <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition active:scale-95 shadow-2xs"
            >
              Cancel (Esc)
            </button>

            <div className="flex items-center gap-2.5">
              {!medicineId && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={(e) => handleSubmit(e, true)}
                  className="px-4 py-2 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 hover:border-blue-300 font-bold text-xs rounded-xl transition active:scale-95 disabled:opacity-60 flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save &amp; Add Another</span>
                </button>
              )}

              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-blue-600/25 transition active:scale-95 disabled:opacity-60 flex items-center gap-1.5"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>{medicineId ? 'Update Medicine' : 'Save Medicine (Ctrl+S)'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
