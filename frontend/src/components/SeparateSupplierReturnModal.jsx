import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  X,
  Search,
  Truck,
  AlertTriangle,
  Receipt,
  Building,
  Calendar,
  CreditCard,
  CheckCircle2,
  Package,
  Layers,
  Plus,
  Trash2,
  ClipboardCheck,
  ShieldAlert,
  ShieldCheck,
  HelpCircle,
  Link as LinkIcon
} from 'lucide-react';
import GlobalModalPortal from './GlobalModalPortal';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function SeparateSupplierReturnModal({ onClose, onSuccess }) {
  // Supplier Information State
  const [supplierMode, setSupplierMode] = useState('existing'); // 'existing' | 'manual'
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierResults, setSupplierResults] = useState([]);
  const [selectedSupplier, setSelectedSupplier] = useState(null);

  const [supplierName, setSupplierName] = useState('');
  const [supplierGstin, setSupplierGstin] = useState('');
  const [supplierContact, setSupplierContact] = useState('');

  // Medicines List
  const [medicinesMaster, setMedicinesMaster] = useState([]);
  const [returnedItems, setReturnedItems] = useState([
    {
      id: 1,
      medicineId: '',
      medicineName: '',
      genericName: '',
      manufacturer: '',
      batchNumber: '',
      expiryDate: '',
      returnQuantity: 1,
      purchasePrice: 0.0,
      gstRate: 12.0,
      returnReason: 'Damaged Packaging',
      physicalCondition: 'INTACT',
      packagingCondition: 'ORIGINAL_SEALED',
      inspectionResult: 'APPROVED_FOR_RETURN',
      inspectionNotes: ''
    }
  ]);

  // Verification & Audit State
  const [verificationToolOpen, setVerificationToolOpen] = useState(false);
  const [verificationQuery, setVerificationQuery] = useState('');
  const [verificationResults, setVerificationResults] = useState([]);
  const [verifying, setVerifying] = useState(false);
  const [linkedPurchaseInvoice, setLinkedPurchaseInvoice] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [verificationNotes, setVerificationNotes] = useState('');

  // Manager Approval State
  const [managerAuthorized, setManagerAuthorized] = useState(false);
  const [managerNotes, setManagerNotes] = useState('');
  const [supportingProof, setSupportingProof] = useState('');

  // Settlement Preferences
  const [settlementMethod, setSettlementMethod] = useState('PENDING'); // 'CREDIT_NOTE', 'INVOICE_ADJUSTMENT', 'SUPPLIER_REFUND', 'PENDING'
  const [creditNoteNumber, setCreditNoteNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      const [suppRes, medRes] = await Promise.all([
        api.getSuppliers ? api.getSuppliers() : Promise.resolve({ success: false }),
        api.getMedicines ? api.getMedicines() : Promise.resolve({ success: false })
      ]);
      if (suppRes.success && suppRes.suppliers) {
        setSupplierResults(suppRes.suppliers);
      }
      if (medRes.success && medRes.medicines) {
        setMedicinesMaster(medRes.medicines);
      }
    } catch (err) {
      console.error('Failed to load initial data:', err);
    }
  };

  const handleSelectSupplier = (s) => {
    setSelectedSupplier(s);
    setSupplierName(s.name || s.companyName || '');
    setSupplierGstin(s.gstin || '');
    setSupplierContact(s.phone || s.mobile || '');
    posSound.playClick();
  };

  // Medicine Rows Management
  const addMedicineRow = () => {
    posSound.playClick();
    setReturnedItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        medicineId: '',
        medicineName: '',
        genericName: '',
        manufacturer: '',
        batchNumber: '',
        expiryDate: '',
        returnQuantity: 1,
        purchasePrice: 0.0,
        gstRate: 12.0,
        returnReason: 'Damaged Packaging',
        physicalCondition: 'INTACT',
        packagingCondition: 'ORIGINAL_SEALED',
        inspectionResult: 'APPROVED_FOR_RETURN',
        inspectionNotes: ''
      }
    ]);
  };

  const removeMedicineRow = (id) => {
    if (returnedItems.length <= 1) return;
    posSound.playClick();
    setReturnedItems((prev) => prev.filter((it) => it.id !== id));
  };

  const updateItemField = (id, field, value) => {
    setReturnedItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        return { ...it, [field]: value };
      })
    );
  };

  const handleSelectMasterMedicine = (rowId, med) => {
    setReturnedItems((prev) =>
      prev.map((it) => {
        if (it.id !== rowId) return it;
        return {
          ...it,
          medicineId: med.id || med.medicineId || '',
          medicineName: med.name || '',
          genericName: med.genericName || '',
          manufacturer: med.manufacturer || '',
          purchasePrice: Number(med.purchasePrice || (Number(med.mrp || 0) * 0.7).toFixed(2)),
          gstRate: Number(med.gstRate || 12.0)
        };
      })
    );
  };

  // Historical Purchase Verification Tool
  const runVerificationSearch = async () => {
    setVerifying(true);
    setVerificationResults([]);
    try {
      const firstItem = returnedItems[0] || {};
      const params = {
        supplierId: selectedSupplier?.id || '',
        supplierName: supplierName || verificationQuery,
        medicineName: firstItem.medicineName || verificationQuery,
        batchNumber: firstItem.batchNumber || ''
      };
      const res = await api.verifyPreviousPurchases(params);
      if (res.success && res.candidates) {
        setVerificationResults(res.candidates);
      }
    } catch (err) {
      console.error('Verification scan failed:', err);
    } finally {
      setVerifying(false);
    }
  };

  const linkVerifiedPurchase = (cand) => {
    setLinkedPurchaseInvoice(cand.purchaseInvoiceNumber || cand.purchaseId);
    setIsVerified(true);
    setSupplierName(cand.supplierName || supplierName);
    setSupplierGstin(cand.supplierGstin || supplierGstin);
    setVerificationNotes(`Verified matching purchase record on ${cand.purchaseDate} (Batch: ${cand.batchNumber})`);
    setVerificationToolOpen(false);
    posSound.playComplete();
  };

  // Calculations
  const calculateTotals = () => {
    let totalQty = 0;
    let taxable = 0;
    let gst = 0;
    let grandTotal = 0;

    returnedItems.forEach((it) => {
      const q = parseInt(it.returnQuantity, 10) || 0;
      const rate = Number(it.purchasePrice || 0);
      const gstRate = Number(it.gstRate || 12.0);

      const lineTaxable = rate * q;
      const lineTax = (lineTaxable * gstRate) / 100.0;
      const lineTotal = lineTaxable + lineTax;

      totalQty += q;
      taxable += lineTaxable;
      gst += lineTax;
      grandTotal += lineTotal;
    });

    return {
      totalQty,
      taxable: Number(taxable.toFixed(2)),
      gst: Number(gst.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2))
    };
  };

  const totals = calculateTotals();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!supplierName.trim()) {
      setError('Please provide supplier name or select a registered supplier.');
      return;
    }

    const validItems = returnedItems.filter(
      (it) => it.medicineName?.trim() && (parseInt(it.returnQuantity, 10) || 0) > 0
    );

    if (validItems.length === 0) {
      setError('Please add at least one medicine with valid name and quantity > 0.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        supplierId: selectedSupplier?.id || '',
        supplierName: supplierName.trim(),
        supplierGstin: supplierGstin.trim(),
        supplierContact: supplierContact.trim(),
        isOriginalPurchaseVerified: isVerified,
        purchaseInvoiceNumber: isVerified ? linkedPurchaseInvoice : '',
        managerAuthorized,
        verificationNotes,
        supportingProof,
        settlementMethod,
        creditNoteNumber,
        notes: (notes + (managerNotes ? ` | Auth: ${managerNotes}` : '')).trim(),
        items: validItems.map((it) => ({
          medicineId: it.medicineId || '',
          medicineName: it.medicineName.trim(),
          batchNumber: it.batchNumber?.trim() || 'UNBATCHED',
          expiryDate: it.expiryDate || '',
          returnQuantity: parseInt(it.returnQuantity, 10) || 1,
          purchasePrice: Number(it.purchasePrice || 0),
          gstRate: Number(it.gstRate || 12.0),
          returnReason: it.returnReason || 'Defective / Excess',
          packagingCondition: it.packagingCondition || 'ORIGINAL_SEALED',
          physicalCondition: it.physicalCondition || 'INTACT',
          inspectionResult: it.inspectionResult || 'APPROVED_FOR_RETURN',
          inspectionNotes: it.inspectionNotes || ''
        }))
      };

      const res = await api.createSeparateSupplierReturn(payload);
      if (res.success) {
        posSound.playComplete();
        onSuccess && onSuccess(res.return);
        onClose();
      } else {
        setError(res.error || 'Failed to process separate supplier return.');
      }
    } catch (err) {
      console.error('Separate supplier return error:', err);
      setError(err.message || 'An error occurred during submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150"
          style={{ boxShadow: '0 25px 70px -10px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.06)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 px-6 py-4 bg-gradient-to-r from-amber-700 via-orange-700 to-rose-800 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20">
                <Plus className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/20 text-white tracking-wider">
                    Method 3 • Option C
                  </span>
                  <span className="text-[10px] text-amber-200">Without Original Purchase Bill</span>
                </div>
                <h2 className="text-lg font-black tracking-tight text-white mt-0.5">
                  {getWindowTitle(WINDOW_IDS.SEPARATE_SUPPLIER_RETURN)}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/50">
            {/* Verification Status Banner */}
            <div
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                isVerified
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {isVerified ? (
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
                )}
                <div>
                  <div className="font-extrabold text-xs">
                    {isVerified ? 'Verified Against Past Purchase Bill' : 'Unverified Purchase Return (No Original Bill)'}
                  </div>
                  <div className="text-[11px] opacity-80">
                    {isVerified
                      ? `Linked Bill: ${linkedPurchaseInvoice} • ${verificationNotes}`
                      : 'Manager authorization required. No fake bill will be created in ledger.'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setVerificationToolOpen((v) => !v)}
                className="px-3 py-1.5 bg-white text-slate-800 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs hover:bg-slate-50 transition flex items-center gap-1.5 shrink-0"
              >
                <Search className="w-3.5 h-3.5 text-amber-700" />
                <span>{verificationToolOpen ? 'Close Verification Tool' : 'Scan Past Purchases'}</span>
              </button>
            </div>

            {/* Embedded Purchase Verification Tool */}
            {verificationToolOpen && (
              <div className="p-4 bg-white rounded-2xl border border-amber-200 shadow-sm space-y-3">
                <div className="text-xs font-extrabold text-slate-800 flex items-center justify-between">
                  <span>Historical Purchase Verification Scanner</span>
                  <span className="text-[10px] text-slate-400 font-mono">Matches supplier, drug, or batch</span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={verificationQuery}
                    onChange={(e) => setVerificationQuery(e.target.value)}
                    placeholder="Search past purchase records by medicine name, supplier, or batch..."
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={runVerificationSearch}
                    disabled={verifying}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition"
                  >
                    {verifying ? 'Scanning...' : 'Scan Purchases'}
                  </button>
                </div>

                {verificationResults.length > 0 && (
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {verificationResults.map((cand, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 hover:bg-amber-50 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-slate-800">
                            {cand.purchaseInvoiceNumber}
                          </span>
                          <span className="text-slate-500 ml-2">({cand.purchaseDate})</span>
                          <div className="text-[11px] text-slate-700">
                            {cand.supplierName} • {cand.medicineName} (Batch: {cand.batchNumber})
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => linkVerifiedPurchase(cand)}
                          className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold text-[11px] hover:bg-emerald-700 transition"
                        >
                          Link Bill
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Supplier Details Section */}
            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="text-xs font-extrabold text-slate-800 flex items-center gap-2">
                  <Building className="w-4 h-4 text-amber-600" />
                  <span>Supplier / Vendor Information</span>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="suppMode"
                      checked={supplierMode === 'existing'}
                      onChange={() => setSupplierMode('existing')}
                      className="text-amber-600 focus:ring-amber-500"
                    />
                    <span>Existing Supplier</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="suppMode"
                      checked={supplierMode === 'manual'}
                      onChange={() => setSupplierMode('manual')}
                      className="text-amber-600 focus:ring-amber-500"
                    />
                    <span>Manual Entry</span>
                  </label>
                </div>
              </div>

              {supplierMode === 'existing' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Select Supplier
                    </label>
                    <select
                      value={selectedSupplier?.id || ''}
                      onChange={(e) => {
                        const s = supplierResults.find((x) => x.id === e.target.value);
                        if (s) handleSelectSupplier(s);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-amber-600"
                    >
                      <option value="">-- Choose Registered Supplier --</option>
                      {supplierResults.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name || s.companyName} ({s.gstin || 'No GSTIN'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Supplier GSTIN
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={supplierGstin}
                      className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono text-slate-700"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Supplier Name *
                    </label>
                    <input
                      type="text"
                      value={supplierName}
                      onChange={(e) => setSupplierName(e.target.value)}
                      placeholder="e.g., Apex Pharmaceuticals Ltd."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-amber-600"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Supplier GSTIN
                    </label>
                    <input
                      type="text"
                      value={supplierGstin}
                      onChange={(e) => setSupplierGstin(e.target.value)}
                      placeholder="27AABCA1234F1Z8"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-amber-600"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Contact / Phone
                    </label>
                    <input
                      type="text"
                      value={supplierContact}
                      onChange={(e) => setSupplierContact(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:border-amber-600"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Multi-Medicine Dynamic Entry Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div className="font-extrabold text-xs text-slate-800 flex items-center gap-2">
                  <Package className="w-4 h-4 text-amber-600" />
                  <span>Returned Medicines ({returnedItems.length} items)</span>
                </div>

                <button
                  type="button"
                  onClick={addMedicineRow}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Medicine Row</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 text-[10px] font-bold uppercase">
                    <tr>
                      <th className="p-3">Medicine Description *</th>
                      <th className="p-3 w-28">Batch No *</th>
                      <th className="p-3 w-28">Expiry Date</th>
                      <th className="p-3 w-24 text-center">Return Qty</th>
                      <th className="p-3 w-28 text-right">Purchase Rate (₹)</th>
                      <th className="p-3 w-20 text-right">GST %</th>
                      <th className="p-3 w-28 text-right">Debit Total</th>
                      <th className="p-3">Reason & Condition</th>
                      <th className="p-3 w-10 text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {returnedItems.map((it) => {
                      const q = parseInt(it.returnQuantity, 10) || 0;
                      const rate = Number(it.purchasePrice || 0);
                      const gstRate = Number(it.gstRate || 12.0);
                      const gross = rate * q;
                      const lineTax = (gross * gstRate) / 100.0;
                      const lineTot = gross + lineTax;

                      return (
                        <tr key={it.id} className="hover:bg-slate-50/50">
                          <td className="p-2.5">
                            <input
                              type="text"
                              value={it.medicineName}
                              onChange={(e) => updateItemField(it.id, 'medicineName', e.target.value)}
                              placeholder="Medicine Name / Brand..."
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold focus:bg-white focus:outline-none focus:border-amber-600"
                            />
                            {/* Autocomplete suggestions if matches */}
                            {it.medicineName && !it.medicineId && medicinesMaster.length > 0 && (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                Matching catalog:
                                {medicinesMaster
                                  .filter((m) =>
                                    m.name.toLowerCase().includes(it.medicineName.toLowerCase())
                                  )
                                  .slice(0, 2)
                                  .map((m) => (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() => handleSelectMasterMedicine(it.id, m)}
                                      className="ml-1 text-amber-700 underline font-semibold hover:text-amber-900"
                                    >
                                      {m.name}
                                    </button>
                                  ))}
                              </div>
                            )}
                          </td>

                          <td className="p-2.5">
                            <input
                              type="text"
                              value={it.batchNumber}
                              onChange={(e) => updateItemField(it.id, 'batchNumber', e.target.value.toUpperCase())}
                              placeholder="BATCH-123"
                              className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold focus:bg-white focus:outline-none focus:border-amber-600 uppercase"
                            />
                          </td>

                          <td className="p-2.5">
                            <input
                              type="date"
                              value={it.expiryDate}
                              onChange={(e) => updateItemField(it.id, 'expiryDate', e.target.value)}
                              className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-amber-600"
                            />
                          </td>

                          <td className="p-2.5 text-center">
                            <input
                              type="number"
                              min="1"
                              value={it.returnQuantity}
                              onChange={(e) => updateItemField(it.id, 'returnQuantity', e.target.value)}
                              className="w-16 px-2 py-1.5 text-center font-mono font-black text-amber-900 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:border-amber-600"
                            />
                          </td>

                          <td className="p-2.5 text-right">
                            <input
                              type="number"
                              step="0.01"
                              value={it.purchasePrice}
                              onChange={(e) => updateItemField(it.id, 'purchasePrice', e.target.value)}
                              className="w-24 px-2 py-1.5 text-right font-mono font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:border-amber-600"
                            />
                          </td>

                          <td className="p-2.5 text-right">
                            <select
                              value={it.gstRate}
                              onChange={(e) => updateItemField(it.id, 'gstRate', e.target.value)}
                              className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none"
                            >
                              <option value="0">0%</option>
                              <option value="5">5%</option>
                              <option value="12">12%</option>
                              <option value="18">18%</option>
                            </select>
                          </td>

                          <td className="p-2.5 text-right font-mono font-extrabold text-slate-900">
                            ₹{lineTot.toFixed(2)}
                          </td>

                          <td className="p-2.5">
                            <select
                              value={it.returnReason}
                              onChange={(e) => updateItemField(it.id, 'returnReason', e.target.value)}
                              className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] focus:outline-none focus:border-amber-600"
                            >
                              <option value="Damaged Packaging">Damaged Packaging</option>
                              <option value="Expired Medicine">Expired Medicine</option>
                              <option value="Near Expiry">Near Expiry</option>
                              <option value="Manufacturing Defect">Manufacturing Defect</option>
                              <option value="Wrong Batch">Wrong Batch</option>
                              <option value="Excess Stock">Excess Stock</option>
                              <option value="Product Recall">Product Recall</option>
                            </select>
                          </td>

                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => removeMedicineRow(it.id)}
                              disabled={returnedItems.length <= 1}
                              className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-20 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Manager Approval & Settlement Box */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Manager Approval Box */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 border-b border-slate-100 pb-2">
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  <span>Manager Approval & Statutory Audit Authorization</span>
                </div>

                <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-900">
                    <input
                      type="checkbox"
                      checked={managerAuthorized}
                      onChange={(e) => setManagerAuthorized(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                    <span>Authorize & Approve Debit Note Upfront as Store Manager</span>
                  </label>
                  <p className="text-[10px] text-amber-700 leading-tight">
                    If left unchecked, return will be placed into <b>PENDING_APPROVAL</b> state and stock will not be adjusted until manager reviews.
                  </p>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                    Approval / Inspection Notes
                  </label>
                  <input
                    type="text"
                    value={managerNotes}
                    onChange={(e) => setManagerNotes(e.target.value)}
                    placeholder="e.g., Verified physical goods returned from dispensary; approved for pickup."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-amber-600"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                    Supporting Proof / Gate Pass Reference
                  </label>
                  <input
                    type="text"
                    value={supportingProof}
                    onChange={(e) => setSupportingProof(e.target.value)}
                    placeholder="e.g., Courier Waybill / Gate Pass # GP-9941"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-amber-600"
                  />
                </div>
              </div>

              {/* Financial Settlement Box */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 border-b border-slate-100 pb-2">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>Settlement Preference & Accounting</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Settlement Mode
                    </label>
                    <select
                      value={settlementMethod}
                      onChange={(e) => setSettlementMethod(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-amber-600"
                    >
                      <option value="PENDING">Pending Supplier Credit Note</option>
                      <option value="CREDIT_NOTE">Supplier Credit Note Issued</option>
                      <option value="INVOICE_ADJUSTMENT">Adjust Against Outstanding</option>
                      <option value="SUPPLIER_REFUND">Bank / Cheque Refund</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Credit Note # (If available)
                    </label>
                    <input
                      type="text"
                      value={creditNoteNumber}
                      onChange={(e) => setCreditNoteNumber(e.target.value)}
                      placeholder="e.g., CN-2026-X"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-amber-600"
                    />
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>Total Units Returned:</span>
                    <span className="font-bold text-slate-800">{totals.totalQty} units</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>Taxable Subtotal:</span>
                    <span className="font-bold text-slate-800">₹{totals.taxable.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>Input GST Adjustment:</span>
                    <span className="font-bold text-slate-800">₹{totals.gst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-black text-amber-900 pt-1.5 border-t border-slate-200">
                    <span>Total Debit Amount:</span>
                    <span>₹{totals.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
            >
              Cancel
            </button>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-[10px] text-slate-400 font-mono">
                  {totals.totalQty} units across {returnedItems.length} lines
                </div>
                <div className="text-base font-black text-amber-800 font-mono">
                  ₹{totals.grandTotal.toFixed(2)}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || totals.totalQty === 0}
                className="px-6 py-2.5 bg-gradient-to-r from-amber-600 to-orange-700 hover:from-amber-700 hover:to-orange-800 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition shadow-lg shadow-amber-800/20 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {submitting
                    ? 'Processing...'
                    : managerAuthorized
                    ? 'Issue & Approve Return'
                    : 'Submit for Manager Review'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
