import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  X,
  Search,
  RotateCcw,
  AlertTriangle,
  Receipt,
  User,
  Calendar,
  CreditCard,
  Building,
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

export default function SeparateMedicineReturnModal({ onClose, onSuccess }) {
  // Customer Details
  const [customerMode, setCustomerMode] = useState('manual'); // 'existing' | 'manual'
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerMobile, setCustomerMobile] = useState('');
  const [alternativeMobile, setAlternativeMobile] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerType, setCustomerType] = useState('RETAIL');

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
      barcode: '',
      returnQuantity: 1,
      verifiedSellingPrice: 0.0,
      discountPercent: 0.0,
      gstRate: 12.0,
      physicalCondition: 'INTACT',
      packagingCondition: 'ORIGINAL_SEALED',
      sealCondition: 'INTACT',
      inspectionResult: 'SALEABLE',
      inspectionNotes: '',
      returnReason: 'Customer Return Without Bill'
    }
  ]);

  // Previous Sales Verification Tool
  const [showVerifyTool, setShowVerifyTool] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyMatches, setVerifyMatches] = useState([]);
  const [linkedInvoiceNumber, setLinkedInvoiceNumber] = useState('');

  // Authorization & Settlement
  const [managerAuthorized, setManagerAuthorized] = useState(false);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [supportingProof, setSupportingProof] = useState('');
  const [refundMethod, setRefundMethod] = useState('CASH');
  const [refundReference, setRefundReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    // Load active medicines catalog for quick selection
    api.getMedicines('', 1, 100).then((res) => {
      if (res.success && res.medicines) setMedicinesMaster(res.medicines);
    }).catch(() => {});
  }, []);

  const handleCustomerSearch = async (val) => {
    setCustomerSearch(val);
    if (!val.trim()) {
      setCustomerResults([]);
      return;
    }
    try {
      const res = await api.getCustomers(val.trim());
      if (res.success) setCustomerResults(res.customers || []);
    } catch {}
  };

  const handleSelectCustomer = (c) => {
    setSelectedCustomer(c);
    setCustomerName(c.name || 'Walk-in Customer');
    setCustomerMobile(c.phone || '');
    setCustomerAddress(c.address || '');
    setCustomerType(c.category || 'RETAIL');
    setCustomerResults([]);
    posSound.playClick();
  };

  const handleAddItem = () => {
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
        barcode: '',
        returnQuantity: 1,
        verifiedSellingPrice: 0.0,
        discountPercent: 0.0,
        gstRate: 12.0,
        physicalCondition: 'INTACT',
        packagingCondition: 'ORIGINAL_SEALED',
        sealCondition: 'INTACT',
        inspectionResult: 'SALEABLE',
        inspectionNotes: '',
        returnReason: 'Customer Return Without Bill'
      }
    ]);
  };

  const handleRemoveItem = (idx) => {
    if (returnedItems.length <= 1) return;
    setReturnedItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleItemFieldChange = (idx, field, value) => {
    setReturnedItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };

      // If medicine picked from master, populate generic/manufacturer/rate
      if (field === 'medicineName') {
        const matched = medicinesMaster.find(
          (m) => m.name.toLowerCase() === String(value).toLowerCase()
        );
        if (matched) {
          next[idx].medicineId = matched.medicineId || matched.id;
          next[idx].genericName = matched.genericName || '';
          next[idx].manufacturer = matched.manufacturer || '';
          next[idx].verifiedSellingPrice = Number(matched.sellingPrice || matched.unitPrice || 0);
          next[idx].gstRate = Number(matched.gstRate || 12);
        }
      }
      return next;
    });
  };

  // Run Previous Sales Verification Lookup
  const runVerification = async () => {
    setVerifying(true);
    setVerifyMatches([]);
    try {
      const item0 = returnedItems[0];
      const res = await api.verifyPreviousSales({
        customerPhone: customerMobile,
        customerName: customerName === 'Walk-in Customer' ? '' : customerName,
        medicineName: item0?.medicineName || '',
        batchNumber: item0?.batchNumber || ''
      });
      if (res.success && res.matches) {
        setVerifyMatches(res.matches);
        if (res.matches.length > 0) posSound.playSuccess();
        else posSound.playWarning();
      }
    } catch (err) {
      console.error('Verification error:', err);
    } finally {
      setVerifying(false);
    }
  };

  const linkMatchedInvoice = (match) => {
    setLinkedInvoiceNumber(match.invoiceNumber);
    if (match.customerName) setCustomerName(match.customerName);
    if (match.customerPhone) setCustomerMobile(match.customerPhone);
    posSound.playSuccess();
  };

  // Compute live return totals
  let calcGross = 0;
  let calcDiscount = 0;
  let calcTax = 0;
  let calcGrandTotal = 0;

  returnedItems.forEach((it) => {
    const q = Number(it.returnQuantity) || 0;
    const rate = Number(it.verifiedSellingPrice) || 0;
    const gross = rate * q;
    const disc = (gross * (Number(it.discountPercent) || 0)) / 100;
    const taxable = gross - disc;
    const tax = (taxable * (Number(it.gstRate) || 12)) / 100;
    const net = taxable + tax;

    calcGross += gross;
    calcDiscount += disc;
    calcTax += tax;
    calcGrandTotal += net;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (returnedItems.some((it) => !it.medicineName.trim())) {
      setErrorMsg('Please specify a valid medicine name for all items.');
      return;
    }

    if (returnedItems.some((it) => (Number(it.returnQuantity) || 0) <= 0)) {
      setErrorMsg('Return quantity must be at least 1 for all items.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const payload = {
        returnType: 'SEPARATE_MEDICINE_RETURN',
        originalInvoiceNumber: linkedInvoiceNumber.trim() || 'UNVERIFIED / NO ORIGINAL INVOICE',
        customerId: selectedCustomer?.id || selectedCustomer?.customerId || '',
        customerName: customerName.trim() || 'Walk-in Customer',
        customerMobile: customerMobile.trim(),
        customerAddress: customerAddress.trim(),
        customerType,
        refundMethod,
        refundStatus: managerAuthorized ? 'REFUNDED' : 'PENDING_APPROVAL',
        refundAmount: Number(calcGrandTotal.toFixed(2)),
        refundReference,
        managerAuthorized,
        verificationNotes,
        supportingProof,
        items: returnedItems.map((it) => ({
          medicineId: it.medicineId || '',
          medicineName: it.medicineName.trim(),
          genericName: it.genericName.trim(),
          manufacturer: it.manufacturer.trim(),
          batchNumber: (it.batchNumber || 'NA').trim().toUpperCase(),
          expiryDate: it.expiryDate.trim(),
          returnQuantity: Number(it.returnQuantity),
          verifiedSellingPrice: Number(it.verifiedSellingPrice || 0),
          discountPercent: Number(it.discountPercent || 0),
          gstRate: Number(it.gstRate || 12),
          condition: it.inspectionResult || 'SALEABLE',
          physicalCondition: it.physicalCondition || 'INTACT',
          packagingCondition: it.packagingCondition || 'ORIGINAL_SEALED',
          sealCondition: it.sealCondition || 'INTACT',
          inspectionResult: it.inspectionResult || 'SALEABLE',
          inspectionNotes: it.inspectionNotes || '',
          returnReason: it.returnReason || 'Separate Return Without Bill'
        }))
      };

      const res = await api.createSeparateMedicineReturn(payload);
      if (res.success) {
        posSound.playSuccess();
        alert(
          `Separate return voucher #${res.return.returnNumber} recorded!\n` +
          `Status: ${res.return.approvalStatus} (Approval: ${res.return.status})\n` +
          `Voucher: ${res.return.originalInvoiceNumber}`
        );
        if (onSuccess) onSuccess(res.return);
        onClose();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error creating separate return');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModalPortal>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 bg-gradient-to-r from-amber-600 via-orange-600 to-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 rounded-2xl backdrop-blur-md">
                <RotateCcw className="w-5 h-5 text-amber-200" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>{getWindowTitle(WINDOW_IDS.SEPARATE_MEDICINE_RETURN)}</span>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 uppercase tracking-wider border border-amber-300/30">
                    Non-Invoice / Inspection
                  </span>
                </h3>
                <p className="text-xs text-amber-200/80">
                  Accept medicines brought without original invoice, verify previous purchases & require manager authorization
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {/* Customer Details Section */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <User className="w-4 h-4 text-amber-600" />
                  <span>Customer / Patient Details</span>
                </label>
                <div className="relative z-30">
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => handleCustomerSearch(e.target.value)}
                    placeholder="Search existing customer..."
                    className="w-56 px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-amber-600"
                  />
                  {customerResults.length > 0 && (
                    <div className="absolute right-0 top-full mt-1.5 w-64 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 max-h-48 overflow-y-auto divide-y divide-slate-100 ring-1 ring-slate-900/10 animate-scale-in">
                      {customerResults.map((c) => (
                        <div
                          key={c.id || c.customerId}
                          onClick={() => handleSelectCustomer(c)}
                          className="p-2.5 hover:bg-amber-50 cursor-pointer text-xs transition"
                        >
                          <div className="font-bold text-slate-900">{c.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{c.phone || 'No phone'}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-medium focus:outline-none focus:border-amber-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={customerMobile}
                    onChange={(e) => setCustomerMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-amber-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alt. Contact</label>
                  <input
                    type="tel"
                    value={alternativeMobile}
                    onChange={(e) => setAlternativeMobile(e.target.value)}
                    placeholder="Emergency / Alt phone"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-amber-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Customer Type</label>
                  <select
                    value={customerType}
                    onChange={(e) => setCustomerType(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-medium focus:outline-none focus:border-amber-600"
                  >
                    <option value="RETAIL">Retail Patient</option>
                    <option value="SENIOR_CITIZEN">Senior Citizen</option>
                    <option value="CHRONIC_PATIENT">Chronic Patient</option>
                    <option value="WHOLESALE">Wholesale / Trade</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Returned Medicines Input & Inspection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Package className="w-4 h-4 text-amber-600" />
                  <span>Returned Medicines & Quality Inspection</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Another Medicine</span>
                </button>
              </div>

              <div className="space-y-3">
                {returnedItems.map((it, idx) => (
                  <div
                    key={it.id || idx}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3 relative text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700 font-mono text-[11px] bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                        Item #{idx + 1}
                      </span>
                      {returnedItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="text-rose-600 hover:text-rose-800 p-1 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Row 1: Medicine Name & Catalog search */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block font-bold text-slate-700 mb-1">Medicine Name *</label>
                        <input
                          type="text"
                          required
                          list={`med-list-${idx}`}
                          value={it.medicineName}
                          onChange={(e) => handleItemFieldChange(idx, 'medicineName', e.target.value)}
                          placeholder="Type or pick from drug catalog..."
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:border-amber-600"
                        />
                        <datalist id={`med-list-${idx}`}>
                          {medicinesMaster.map((m) => (
                            <option key={m.id || m.medicineId} value={m.name} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Batch Number *</label>
                        <input
                          type="text"
                          required
                          value={it.batchNumber}
                          onChange={(e) => handleItemFieldChange(idx, 'batchNumber', e.target.value)}
                          placeholder="Batch # on pack"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono uppercase focus:outline-none focus:border-amber-600"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Expiry Date</label>
                        <input
                          type="text"
                          value={it.expiryDate}
                          onChange={(e) => handleItemFieldChange(idx, 'expiryDate', e.target.value)}
                          placeholder="YYYY-MM-DD"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-amber-600"
                        />
                      </div>
                    </div>

                    {/* Row 2: Quantities & Verified Pricing */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Return Qty *</label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={it.returnQuantity}
                          onChange={(e) => handleItemFieldChange(idx, 'returnQuantity', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono font-bold text-amber-700 focus:outline-none focus:border-amber-600"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Verified Selling Rate (₹) *</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={it.verifiedSellingPrice}
                          onChange={(e) => handleItemFieldChange(idx, 'verifiedSellingPrice', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono font-bold focus:outline-none focus:border-amber-600"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Discount %</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={it.discountPercent}
                          onChange={(e) => handleItemFieldChange(idx, 'discountPercent', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-amber-600"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">GST Rate %</label>
                        <select
                          value={it.gstRate}
                          onChange={(e) => handleItemFieldChange(idx, 'gstRate', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-amber-600"
                        >
                          <option value="0">0% (Nil)</option>
                          <option value="5">5%</option>
                          <option value="12">12%</option>
                          <option value="18">18%</option>
                          <option value="28">28%</option>
                        </select>
                      </div>
                    </div>

                    {/* Row 3: Inspection Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Physical Condition</label>
                        <select
                          value={it.physicalCondition}
                          onChange={(e) => handleItemFieldChange(idx, 'physicalCondition', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl"
                        >
                          <option value="INTACT">Intact (Good)</option>
                          <option value="DAMAGED">Damaged / Broken</option>
                          <option value="LEAKING">Leaking</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Packaging</label>
                        <select
                          value={it.packagingCondition}
                          onChange={(e) => handleItemFieldChange(idx, 'packagingCondition', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl"
                        >
                          <option value="ORIGINAL_SEALED">Original Box / Sealed</option>
                          <option value="OPENED">Opened Strip / Box</option>
                          <option value="CRUSHED">Crushed</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Tamper Seal</label>
                        <select
                          value={it.sealCondition}
                          onChange={(e) => handleItemFieldChange(idx, 'sealCondition', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl"
                        >
                          <option value="INTACT">Seal Intact</option>
                          <option value="BROKEN">Seal Broken</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Inspection Result *</label>
                        <select
                          value={it.inspectionResult}
                          onChange={(e) => handleItemFieldChange(idx, 'inspectionResult', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl font-bold text-amber-800"
                        >
                          <option value="SALEABLE">Saleable (Eligible for Stock)</option>
                          <option value="DAMAGED">Damaged Stock</option>
                          <option value="EXPIRED">Expired Quarantine</option>
                          <option value="QUARANTINED">Quarantined / Defect</option>
                          <option value="REJECTED">Rejected (No Return)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Optional Previous Sales Verification Tool */}
            <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                  <span className="text-xs font-bold text-slate-900">
                    Previous Sales Verification Check (Optional)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowVerifyTool(!showVerifyTool);
                    if (!showVerifyTool && verifyMatches.length === 0) runVerification();
                  }}
                  className="text-[11px] font-bold text-amber-800 hover:underline"
                >
                  {showVerifyTool ? 'Hide Verification Tool' : 'Search Past Sales for Matches'}
                </button>
              </div>

              {showVerifyTool && (
                <div className="space-y-3 pt-2">
                  <p className="text-[11px] text-slate-500">
                    Scans customer history & pharmacy records to verify if this drug and batch were sold to this customer:
                  </p>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={runVerification}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{verifying ? 'Scanning Records...' : 'Scan Historical Sales'}</span>
                    </button>
                  </div>

                  {verifyMatches.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        Historical Matches Found ({verifyMatches.length}):
                      </div>
                      {verifyMatches.map((m, mIdx) => (
                        <div
                          key={mIdx}
                          className="p-3 bg-white rounded-xl border border-amber-300 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-mono font-bold text-slate-900">{m.invoiceNumber}</div>
                            <div className="text-slate-500 text-[11px]">
                              {m.medicineName} (Batch: {m.batchNumber}) • Sold on {m.saleDate}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => linkMatchedInvoice(m)}
                            className="px-3 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs rounded-lg flex items-center gap-1"
                          >
                            <LinkIcon className="w-3 h-3" />
                            <span>Link Bill</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 bg-white/80 rounded-xl text-xs text-slate-500 font-medium">
                      {verifying ? 'Searching past sales database...' : 'No historical sales records matched the customer mobile or batch.'}
                    </div>
                  )}
                </div>
              )}

              {/* Verified status badge */}
              <div className="pt-2 flex items-center gap-2 text-xs">
                <span className="font-bold text-slate-500">Invoice Linkage Status:</span>
                {linkedInvoiceNumber ? (
                  <span className="font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                    Linked to Invoice #{linkedInvoiceNumber}
                  </span>
                ) : (
                  <span className="font-mono font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                    UNVERIFIED / NO ORIGINAL INVOICE
                  </span>
                )}
              </div>
            </div>

            {/* Manager Authorization & Refund Section */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-600" />
                <span>Manager Authorization & Refund Settlement</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Refund Method</label>
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-amber-800"
                  >
                    <option value="CASH">Cash Refund</option>
                    <option value="UPI">UPI / Instant Transfer</option>
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                    <option value="STORE_CREDIT">Store Credit (Customer Khata)</option>
                    <option value="CREDIT_NOTE">Issue Sales Credit Note</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ref / UTR Number</label>
                  <input
                    type="text"
                    value={refundReference}
                    onChange={(e) => setRefundReference(e.target.value)}
                    placeholder="Reference / UTR / Note..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Supporting Proof (Optional)</label>
                  <input
                    type="text"
                    value={supportingProof}
                    onChange={(e) => setSupportingProof(e.target.value)}
                    placeholder="Doctor Rx copy / Bottle sticker #..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Manager Approval Toggle */}
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-300 text-xs space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-amber-950">
                  <input
                    type="checkbox"
                    checked={managerAuthorized}
                    onChange={(e) => setManagerAuthorized(e.target.checked)}
                    className="w-4 h-4 text-amber-600 rounded"
                  />
                  <span>Manager Approval Override (Authorize and approve immediately)</span>
                </label>
                {!managerAuthorized && (
                  <p className="text-[11px] text-amber-800">
                    Without manager authorization, this unverified return will be submitted as <b>PENDING APPROVAL</b>. Stock will NOT be added to inventory until formally approved.
                  </p>
                )}
              </div>

              {/* Financial Summary */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-6 text-xs text-slate-600">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Total Items:</div>
                    <div className="font-mono font-bold text-slate-900">{returnedItems.length} lines</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Gross Subtotal:</div>
                    <div className="font-mono font-bold text-slate-900">₹{calcGross.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">GST Amount:</div>
                    <div className="font-mono font-bold text-slate-900">₹{calcTax.toFixed(2)}</div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] text-amber-600 uppercase font-black tracking-wider">
                    Total Refund Amount:
                  </div>
                  <div className="text-2xl font-mono font-black text-amber-700">
                    ₹{calcGrandTotal.toFixed(2)}
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200/80 rounded-xl transition"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-md shadow-amber-600/20 flex items-center gap-2"
            >
              {submitting ? (
                <span>Recording Separate Return...</span>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>
                    Submit Separate Return (₹{calcGrandTotal.toFixed(2)} • {managerAuthorized ? 'Approved' : 'Pending Approval'})
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
