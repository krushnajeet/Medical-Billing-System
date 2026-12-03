import React, { useState, useEffect, useMemo } from 'react';
import {
  Truck,
  Plus,
  Trash2,
  X,
  Search,
  Upload,
  FileText,
  Calendar,
  Building2,
  IndianRupee,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Pill,
  CreditCard,
  FileSpreadsheet,
  Layers,
  ArrowRight
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

const GST_RATES = [0, 5, 12, 18, 28];
const PAYMENT_TERMS_OPTIONS = ['Immediate', 'Net 7', 'Net 15', 'Net 30', 'Net 45', 'Net 60', 'Net 90'];

export default function PurchaseEntryModal({
  isOpen,
  onClose,
  purchaseToEdit = null,
  onSaved
}) {
  const [suppliers, setSuppliers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Bill Header Form
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [purchaseType, setPurchaseType] = useState('CREDIT'); // 'CASH' | 'CREDIT'
  const [paymentTerms, setPaymentTerms] = useState('Net 30');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [status, setStatus] = useState('RECEIVED'); // 'DRAFT' | 'RECEIVED'
  const [notes, setNotes] = useState('');

  // Charges & Additional Discounts
  const [additionalDiscount, setAdditionalDiscount] = useState(0);
  const [transportCharges, setTransportCharges] = useState(0);
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);

  // File Attachment
  const [attachedFile, setAttachedFile] = useState(null);

  // Line items
  const [items, setItems] = useState([
    {
      medicineId: '',
      medicineName: '',
      genericName: '',
      category: 'Tablet',
      manufacturer: '',
      batchNumber: '',
      expiryDate: '',
      manufacturingDate: '',
      quantity: 10,
      freeQuantity: 0,
      unit: 'Box',
      hsnCode: '',
      barcode: '',
      purchasePrice: 0,
      mrp: 0,
      sellingPrice: 0,
      discountPercent: 0,
      gstRate: 12,
      isInclusiveGst: false
    }
  ]);

  // Load suppliers and medicines catalogue
  useEffect(() => {
    if (!isOpen) return;
    const fetchPrereqs = async () => {
      try {
        setLoadingInitial(true);
        const [suppRes, medsRes] = await Promise.all([
          api.getSuppliers(),
          api.getMedicines()
        ]);
        if (suppRes?.success) setSuppliers(suppRes.suppliers || []);
        if (medsRes?.success) setMedicines(medsRes.medicines || []);
      } catch (err) {
        console.error('Failed to load purchase form dependencies:', err);
      } finally {
        setLoadingInitial(false);
      }
    };
    fetchPrereqs();
  }, [isOpen]);

  // Pre-fill if editing existing purchase
  useEffect(() => {
    if (!isOpen) return;
    if (purchaseToEdit) {
      setSupplierId(purchaseToEdit.supplierId || '');
      setSupplierInvoiceNumber(purchaseToEdit.supplierInvoiceNumber || '');
      setPoNumber(purchaseToEdit.poNumber || '');
      setPurchaseDate(purchaseToEdit.purchaseDate ? purchaseToEdit.purchaseDate.slice(0, 10) : new Date().toISOString().slice(0, 10));
      setInvoiceDate(purchaseToEdit.invoiceDate ? purchaseToEdit.invoiceDate.slice(0, 10) : new Date().toISOString().slice(0, 10));
      setDueDate(purchaseToEdit.dueDate ? purchaseToEdit.dueDate.slice(0, 10) : '');
      setPurchaseType(purchaseToEdit.purchaseType || 'CREDIT');
      setPaymentTerms(purchaseToEdit.paymentTerms || 'Net 30');
      setReferenceNumber(purchaseToEdit.referenceNumber || '');
      setStatus(purchaseToEdit.status || 'RECEIVED');
      setNotes(purchaseToEdit.notes || '');
      setAdditionalDiscount(Number(purchaseToEdit.additionalDiscount || 0));
      setTransportCharges(Number(purchaseToEdit.transportCharges || 0));
      setAdditionalCharges(Number(purchaseToEdit.additionalCharges || 0));
      setPaidAmount(Number(purchaseToEdit.paidAmount || 0));

      if (purchaseToEdit.items && purchaseToEdit.items.length > 0) {
        setItems(purchaseToEdit.items.map(it => ({
          medicineId: it.medicineId || '',
          medicineName: it.medicineName || '',
          genericName: it.genericName || '',
          category: it.category || 'Tablet',
          manufacturer: it.manufacturer || '',
          batchNumber: it.batchNumber || '',
          expiryDate: it.expiryDate || '',
          manufacturingDate: it.manufacturingDate || '',
          quantity: Number(it.quantity || 1),
          freeQuantity: Number(it.freeQuantity || 0),
          unit: it.unit || 'Box',
          hsnCode: it.hsnCode || '',
          barcode: it.barcode || '',
          purchasePrice: Number(it.purchasePrice || 0),
          mrp: Number(it.mrp || 0),
          sellingPrice: Number(it.sellingPrice || 0),
          discountPercent: Number(it.discountPercent || 0),
          gstRate: Number(it.gstRate || 12),
          isInclusiveGst: Boolean(it.isInclusiveGst)
        })));
      }
    } else {
      // Defaults for new purchase
      setSupplierId('');
      setSupplierInvoiceNumber('');
      setPoNumber('');
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setInvoiceDate(new Date().toISOString().slice(0, 10));
      setDueDate('');
      setPurchaseType('CREDIT');
      setPaymentTerms('Net 30');
      setStatus('RECEIVED');
      setNotes('');
      setAdditionalDiscount(0);
      setTransportCharges(0);
      setAdditionalCharges(0);
      setPaidAmount(0);
      setAttachedFile(null);
      setErrorMsg('');
      setItems([
        {
          medicineId: '',
          medicineName: '',
          genericName: '',
          category: 'Tablet',
          manufacturer: '',
          batchNumber: '',
          expiryDate: '',
          manufacturingDate: '',
          quantity: 10,
          freeQuantity: 0,
          unit: 'Box',
          hsnCode: '',
          barcode: '',
          purchasePrice: 0,
          mrp: 0,
          sellingPrice: 0,
          discountPercent: 0,
          gstRate: 12,
          isInclusiveGst: false
        }
      ]);
    }
  }, [isOpen, purchaseToEdit]);

  // Selected supplier details
  const selectedSupplier = useMemo(() => {
    return suppliers.find(s => s.id === supplierId || s.supplierId === supplierId) || null;
  }, [suppliers, supplierId]);

  // Determine if Inter-State or Intra-State based on Supplier State code (Maharashtra = 27)
  const isInterState = useMemo(() => {
    if (!selectedSupplier) return false;
    const sCode = String(selectedSupplier.stateCode || '');
    if (sCode && sCode !== '27') return true;
    const g = String(selectedSupplier.gstin || '');
    if (g.length >= 2 && g.slice(0, 2) !== '27') return true;
    return false;
  }, [selectedSupplier]);

  // Add / Remove / Update Item Row
  const handleAddItemRow = () => {
    setItems([
      ...items,
      {
        medicineId: '',
        medicineName: '',
        genericName: '',
        category: 'Tablet',
        manufacturer: '',
        batchNumber: '',
        expiryDate: '',
        manufacturingDate: '',
        quantity: 10,
        freeQuantity: 0,
        unit: 'Box',
        hsnCode: '',
        barcode: '',
        purchasePrice: 0,
        mrp: 0,
        sellingPrice: 0,
        discountPercent: 0,
        gstRate: 12,
        isInclusiveGst: false
      }
    ]);
  };

  const handleRemoveItemRow = (idx) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleUpdateItem = (idx, field, val) => {
    const next = [...items];
    next[idx][field] = val;

    if (field === 'medicineId') {
      const med = medicines.find(m => m.id === val || m.medicineId === val);
      if (med) {
        next[idx].medicineName = med.name;
        next[idx].genericName = med.genericName || '';
        next[idx].category = med.category || 'Tablet';
        next[idx].manufacturer = med.manufacturer || '';
        next[idx].hsnCode = med.hsnCode || '';
        next[idx].purchasePrice = Number(med.costPrice || med.purchasePrice || 0);
        next[idx].mrp = Number(med.mrp || 0);
        next[idx].sellingPrice = Number(med.sellingPrice || med.mrp || 0);
        next[idx].gstRate = Number(med.gstRate || 12);
      }
    }
    setItems(next);
  };

  // Live Bill Calculation
  const billCalc = useMemo(() => {
    let subtotal = 0;
    let itemDiscountTotal = 0;
    let taxableTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let taxTotal = 0;

    const calculatedItems = items.map(it => {
      const qty = Number(it.quantity || 0);
      const rate = Number(it.purchasePrice || 0);
      const discPct = Number(it.discountPercent || 0);
      const gstRate = Number(it.gstRate || 12);

      const baseVal = qty * rate;
      const discAmt = discPct > 0 ? (baseVal * discPct) / 100 : 0;
      const taxableVal = baseVal - discAmt;
      const itemTax = (taxableVal * gstRate) / 100;

      let cgst = 0;
      let sgst = 0;
      let igst = 0;

      if (isInterState) {
        igst = itemTax;
      } else {
        cgst = itemTax / 2;
        sgst = itemTax / 2;
      }

      const lineTotal = taxableVal + itemTax;

      subtotal += baseVal;
      itemDiscountTotal += discAmt;
      taxableTotal += taxableVal;
      cgstTotal += cgst;
      sgstTotal += sgst;
      igstTotal += igst;
      taxTotal += itemTax;

      return {
        ...it,
        discountAmount: discAmt,
        taxableAmount: taxableVal,
        cgstAmount: cgst,
        sgstAmount: sgst,
        igstAmount: igst,
        taxAmount: itemTax,
        totalAmount: lineTotal
      };
    });

    const netTaxable = Math.max(0, taxableTotal - Number(additionalDiscount || 0));
    const rawGrandTotal = netTaxable + taxTotal + Number(transportCharges || 0) + Number(additionalCharges || 0);
    const roundedGrandTotal = Math.round(rawGrandTotal);
    const roundOff = (roundedGrandTotal - rawGrandTotal);
    const outstanding = Math.max(0, roundedGrandTotal - Number(paidAmount || 0));

    return {
      items: calculatedItems,
      subtotal,
      itemDiscountTotal,
      taxableTotal: netTaxable,
      cgstTotal,
      sgstTotal,
      igstTotal,
      taxTotal,
      roundOff,
      grandTotal: roundedGrandTotal,
      outstanding
    };
  }, [items, isInterState, additionalDiscount, transportCharges, additionalCharges, paidAmount]);

  // Auto-set paid amount when purchase type is CASH
  useEffect(() => {
    if (purchaseType === 'CASH') {
      setPaidAmount(billCalc.grandTotal);
    }
  }, [purchaseType, billCalc.grandTotal]);

  // Form submission
  const handleSubmit = async (submitStatus = status) => {
    if (!supplierId) {
      setErrorMsg('Please select a distributor/supplier from the list.');
      return;
    }
    if (!supplierInvoiceNumber.trim()) {
      setErrorMsg('Supplier Invoice / Bill number is required.');
      return;
    }
    if (items.some(it => !it.medicineName.trim())) {
      setErrorMsg('All line items must have a valid medicine name.');
      return;
    }
    if (items.some(it => !it.batchNumber.trim())) {
      setErrorMsg('All medicine items must specify a Batch Number.');
      return;
    }
    if (items.some(it => !it.expiryDate.trim())) {
      setErrorMsg('All medicine items must specify an Expiry Date.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');

      const payload = {
        supplierId,
        supplierName: selectedSupplier ? selectedSupplier.name : '',
        supplierInvoiceNumber: supplierInvoiceNumber.trim(),
        poNumber: poNumber.trim(),
        purchaseDate,
        invoiceDate,
        dueDate,
        purchaseType,
        paymentTerms,
        referenceNumber,
        additionalDiscount: Number(additionalDiscount || 0),
        transportCharges: Number(transportCharges || 0),
        additionalCharges: Number(additionalCharges || 0),
        paidAmount: Number(paidAmount || 0),
        status: submitStatus,
        notes,
        items: billCalc.items.map(it => ({
          medicineId: it.medicineId || '',
          medicineName: it.medicineName,
          genericName: it.genericName || '',
          category: it.category || 'Tablet',
          manufacturer: it.manufacturer || '',
          batchNumber: it.batchNumber.trim().toUpperCase(),
          expiryDate: it.expiryDate.trim(),
          manufacturingDate: it.manufacturingDate ? it.manufacturingDate.trim() : '',
          quantity: Number(it.quantity || 1),
          freeQuantity: Number(it.freeQuantity || 0),
          unit: it.unit || 'Box',
          hsnCode: it.hsnCode || '',
          barcode: it.barcode || '',
          purchasePrice: Number(it.purchasePrice || 0),
          mrp: Number(it.mrp || 0),
          sellingPrice: Number(it.sellingPrice || 0),
          discountPercent: Number(it.discountPercent || 0),
          discountAmount: Number(it.discountAmount || 0),
          gstRate: Number(it.gstRate || 12),
          isInclusiveGst: Boolean(it.isInclusiveGst)
        }))
      };

      let res;
      if (purchaseToEdit && purchaseToEdit.id) {
        res = await api.updatePurchase(purchaseToEdit.id, payload);
      } else {
        res = await api.createPurchase(payload);
      }

      if (res.success) {
        posSound.playSuccess();
        const createdId = res.purchase?.id || res.purchase?.purchaseInvoiceNumber;

        // Upload original bill attachment if provided
        if (attachedFile && createdId) {
          try {
            await api.uploadPurchaseAttachment(createdId, attachedFile);
          } catch (attErr) {
            console.error('Attachment upload error:', attErr);
          }
        }

        alert(res.message || 'Purchase bill inwarded successfully!');
        if (onSaved) onSaved();
        onClose();
      } else {
        setErrorMsg(res.detail || 'Failed to save purchase');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Server error while saving purchase');
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (num) => {
    return `₹${Number(num || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <GlobalModalPortal isOpen={isOpen}>
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-scale-up font-sans">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                <span>
                  {purchaseToEdit
                    ? getWindowTitle(WINDOW_IDS.EDIT_PURCHASE, 'Edit Purchase')
                    : getWindowTitle(WINDOW_IDS.ADD_PURCHASE, 'Add Purchase')}
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                  status === 'RECEIVED' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}>
                  {status}
                </span>
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Record supplier invoices, synchronize batch stock, and reconcile accounts payable
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Error Alert Bar */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Main Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* SECTION 1: Supplier & Bill Metadata */}
          <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/90 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                <Building2 className="w-4 h-4 text-blue-600" />
                <span>Supplier & Bill Information</span>
              </h3>
              {selectedSupplier && (
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-slate-500">GSTIN: <strong className="text-slate-800">{selectedSupplier.gstin || 'Unregistered'}</strong></span>
                  <span className="text-slate-500">State: <strong className="text-slate-800">{selectedSupplier.state || 'Maharashtra'} ({selectedSupplier.stateCode || '27'})</strong></span>
                  <span className={`px-2 py-0.5 rounded font-bold ${isInterState ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}>
                    {isInterState ? 'INTER-STATE (IGST)' : 'INTRA-STATE (CGST + SGST)'}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Supplier Dropdown */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Supplier / Distributor <span className="text-rose-500">*</span>
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
                >
                  <option value="">-- Select Registered Supplier --</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.city || 'Pune'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Supplier Invoice Number */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Supplier Invoice / Bill No <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  placeholder="e.g. SUN-INV-9901"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-semibold text-slate-800 focus:outline-none focus:border-blue-600 uppercase"
                />
              </div>

              {/* Purchase Date */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Bill / Inward Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-600"
                />
              </div>

              {/* Purchase Type */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Purchase Type
                </label>
                <select
                  value={purchaseType}
                  onChange={(e) => setPurchaseType(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
                >
                  <option value="CREDIT">Credit (Accounts Payable)</option>
                  <option value="CASH">Cash / Spot Payment</option>
                </select>
              </div>

              {/* PO Number */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  PO Number (Optional)
                </label>
                <input
                  type="text"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="PO-2026-0012"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-600 uppercase"
                />
              </div>

              {/* Payment Terms */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Payment Terms
                </label>
                <select
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
                >
                  {PAYMENT_TERMS_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              {/* Due Date */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Payment Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-600"
                />
              </div>

              {/* Status */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Bill Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                >
                  <option value="RECEIVED">Received & Post to Stock</option>
                  <option value="DRAFT">Draft (Do Not Update Stock)</option>
                </select>
              </div>
            </div>
          </div>

          {/* SECTION 2: Medicines Line Items Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                <Pill className="w-4 h-4 text-emerald-600" />
                <span>Purchased Medicine Line Items ({items.length})</span>
              </h3>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Medicine Item</span>
              </button>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-soft">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-600 font-bold uppercase text-[9px] tracking-wider">
                    <th className="py-2.5 px-3 w-8 text-center">#</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Medicine Name / Generic</th>
                    <th className="py-2.5 px-2 w-28">Batch No *</th>
                    <th className="py-2.5 px-2 w-24">Expiry *</th>
                    <th className="py-2.5 px-2 w-16 text-right">Qty *</th>
                    <th className="py-2.5 px-2 w-16 text-right">Free</th>
                    <th className="py-2.5 px-2 w-20 text-right">Rate (₹) *</th>
                    <th className="py-2.5 px-2 w-20 text-right">MRP (₹)</th>
                    <th className="py-2.5 px-2 w-16 text-right">Disc %</th>
                    <th className="py-2.5 px-2 w-20 text-right">GST %</th>
                    <th className="py-2.5 px-3 w-24 text-right">Total (₹)</th>
                    <th className="py-2.5 px-2 w-10 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {items.map((it, idx) => {
                    const calcItem = billCalc.items[idx] || it;
                    return (
                      <tr key={idx} className="hover:bg-slate-50/80 transition">
                        {/* Index */}
                        <td className="py-2 px-3 text-center text-slate-400 font-bold text-[10px]">
                          {idx + 1}
                        </td>

                        {/* Medicine Selector / Name */}
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            list={`meds-list-${idx}`}
                            value={it.medicineName}
                            onChange={(e) => {
                              const v = e.target.value;
                              handleUpdateItem(idx, 'medicineName', v);
                              const match = medicines.find(m => m.name.toLowerCase() === v.toLowerCase());
                              if (match) {
                                handleUpdateItem(idx, 'medicineId', match.id);
                              }
                            }}
                            placeholder="Search medicine catalog..."
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                          <datalist id={`meds-list-${idx}`}>
                            {medicines.map(m => (
                              <option key={m.id} value={m.name}>
                                {m.genericName ? `(${m.genericName})` : ''} - MRP: ₹{m.mrp}
                              </option>
                            ))}
                          </datalist>
                        </td>

                        {/* Batch Number */}
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={it.batchNumber}
                            onChange={(e) => handleUpdateItem(idx, 'batchNumber', e.target.value)}
                            placeholder="BAT-901"
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs font-bold uppercase focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* Expiry Date */}
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={it.expiryDate}
                            onChange={(e) => handleUpdateItem(idx, 'expiryDate', e.target.value)}
                            placeholder="YYYY-MM"
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* Quantity */}
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="1"
                            value={it.quantity}
                            onChange={(e) => handleUpdateItem(idx, 'quantity', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right font-mono font-bold text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* Free Qty */}
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="0"
                            value={it.freeQuantity}
                            onChange={(e) => handleUpdateItem(idx, 'freeQuantity', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right font-mono text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* Rate */}
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={it.purchasePrice}
                            onChange={(e) => handleUpdateItem(idx, 'purchasePrice', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right font-mono font-bold text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* MRP */}
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={it.mrp}
                            onChange={(e) => handleUpdateItem(idx, 'mrp', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right font-mono text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* Discount % */}
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={it.discountPercent}
                            onChange={(e) => handleUpdateItem(idx, 'discountPercent', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right font-mono text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* GST % */}
                        <td className="py-2 px-2">
                          <select
                            value={it.gstRate}
                            onChange={(e) => handleUpdateItem(idx, 'gstRate', Number(e.target.value))}
                            className="w-full px-1.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right font-mono text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                          >
                            {GST_RATES.map(r => (
                              <option key={r} value={r}>{r}%</option>
                            ))}
                          </select>
                        </td>

                        {/* Line Total */}
                        <td className="py-2 px-3 text-right font-mono font-extrabold text-xs text-slate-900">
                          {formatCurrency(calcItem.totalAmount)}
                        </td>

                        {/* Remove */}
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            disabled={items.length <= 1}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 disabled:opacity-20 transition"
                            title="Remove Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 3: Additional Charges & Financial Totals */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Original Supplier Bill Attachment & Notes */}
            <div className="space-y-4">
              <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/90 space-y-3">
                <h4 className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                  <Upload className="w-4 h-4 text-blue-600" />
                  <span>Attach Original Supplier Invoice / Bill</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  Upload PDF, JPG or PNG format. Stored permanently in the purchase bill repository.
                </p>

                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    id="purchase-bill-upload"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setAttachedFile(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />
                  <label
                    htmlFor="purchase-bill-upload"
                    className="px-3 py-2 bg-white border border-slate-200 hover:border-slate-300 rounded-xl font-bold text-xs text-slate-700 cursor-pointer transition flex items-center gap-2 shadow-xs"
                  >
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    <span>Choose Invoice File</span>
                  </label>

                  {attachedFile ? (
                    <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="truncate max-w-[200px]">{attachedFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachedFile(null)}
                        className="text-slate-400 hover:text-slate-600 ml-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-slate-400 italic text-[11px]">No file attached</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Procurement / Inspection Remarks
                </label>
                <textarea
                  rows="2"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Received in good order, cold-chain temperature 4°C verified..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
            </div>

            {/* Right: Financial Settlement & Tax Breakdown */}
            <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/90 space-y-2.5 font-mono">
              <h4 className="font-bold text-slate-800 font-sans text-xs flex items-center gap-1.5 pb-1 border-b border-slate-200">
                <IndianRupee className="w-4 h-4 text-blue-600" />
                <span>Financial & GST Settlement</span>
              </h4>

              <div className="flex justify-between items-center text-slate-600">
                <span>Subtotal (Base Items):</span>
                <span className="font-bold">{formatCurrency(billCalc.subtotal)}</span>
              </div>

              <div className="flex justify-between items-center text-slate-600">
                <span>Total Item Discounts:</span>
                <span className="font-bold text-emerald-700">-{formatCurrency(billCalc.itemDiscountTotal)}</span>
              </div>

              <div className="flex justify-between items-center gap-3">
                <span className="text-slate-600">Additional Bill Discount:</span>
                <div className="flex items-center gap-1">
                  <span>-₹</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={additionalDiscount}
                    onChange={(e) => setAdditionalDiscount(Number(e.target.value))}
                    className="w-24 px-2 py-1 bg-white border border-slate-200 rounded-lg text-right font-bold text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-between items-center gap-3">
                <span className="text-slate-600">Freight & Transportation:</span>
                <div className="flex items-center gap-1">
                  <span>+₹</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={transportCharges}
                    onChange={(e) => setTransportCharges(Number(e.target.value))}
                    className="w-24 px-2 py-1 bg-white border border-slate-200 rounded-lg text-right font-bold text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200">
                <span>Taxable Amount:</span>
                <span className="font-bold">{formatCurrency(billCalc.taxableTotal)}</span>
              </div>

              {/* GST breakdown */}
              {isInterState ? (
                <div className="flex justify-between items-center text-amber-700 font-bold">
                  <span>IGST Total:</span>
                  <span>+{formatCurrency(billCalc.igstTotal)}</span>
                </div>
              ) : (
                <div className="flex justify-between items-center text-blue-700 font-bold">
                  <span>CGST + SGST Total:</span>
                  <span>+{formatCurrency(billCalc.cgstTotal + billCalc.sgstTotal)}</span>
                </div>
              )}

              <div className="flex justify-between items-center text-slate-400 text-[10px]">
                <span>Rounding Adjustment:</span>
                <span>{billCalc.roundOff >= 0 ? `+${billCalc.roundOff.toFixed(2)}` : billCalc.roundOff.toFixed(2)}</span>
              </div>

              {/* Grand Total */}
              <div className="flex justify-between items-center py-2.5 px-3 bg-blue-900 text-white rounded-xl font-sans mt-2">
                <span className="font-bold text-xs">Grand Invoice Total:</span>
                <span className="font-mono font-black text-lg text-emerald-300">
                  {formatCurrency(billCalc.grandTotal)}
                </span>
              </div>

              {/* Paid & Pending Input */}
              <div className="flex justify-between items-center gap-3 pt-2">
                <span className="text-slate-700 font-bold font-sans">Payment Disbursed (₹):</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(Number(e.target.value))}
                  className="w-32 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-right font-mono font-bold text-xs focus:border-blue-600"
                />
              </div>

              <div className="flex justify-between items-center text-xs pt-1">
                <span className="text-slate-600 font-sans font-semibold">Remaining Payable:</span>
                <span className={`font-mono font-extrabold ${billCalc.outstanding > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {formatCurrency(billCalc.outstanding)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
            <span>Items: <strong>{items.length}</strong></span>
            <span>•</span>
            <span>Total Units: <strong>{items.reduce((s, it) => s + Number(it.quantity || 0) + Number(it.freeQuantity || 0), 0)}</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs transition"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => handleSubmit('DRAFT')}
              disabled={submitting}
              className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold text-xs transition"
            >
              Save as Draft
            </button>

            <button
              type="button"
              onClick={() => handleSubmit('RECEIVED')}
              disabled={submitting}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition shadow-md shadow-emerald-600/20 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Posting...' : 'Post Inward & Update Stock'}</span>
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
