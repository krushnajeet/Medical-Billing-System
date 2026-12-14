import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import { useBilling } from '../context/BillingContext';
import { useContextShortcuts } from '../context/ShortcutContext';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import { generateQRCodeSVG } from '../utils/qr';

// Modals
import TaxBifurcationModal from '../components/TaxBifurcationModal';
import ProductInfoModal from '../components/ProductInfoModal';
import RegularMedicinesModal from '../components/RegularMedicinesModal';
import BatchPickerModal from '../components/BatchPickerModal';
import DaySummaryDrawer from '../components/DaySummaryDrawer';
import CustomerSummaryModal from '../components/CustomerSummaryModal';
import BonusProductsModal from '../components/BonusProductsModal';
import CustomerModal from '../components/CustomerModal';
import GlobalModalPortal from '../components/GlobalModalPortal';
import BillingHistoryView from '../components/BillingHistoryView';
import BillingReportsView from '../components/BillingReportsView';
import InvoiceDetailModal from '../components/InvoiceDetailModal';

import {
  Search,
  Barcode,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  PauseCircle,
  Play,
  RotateCcw,
  Sparkles,
  CreditCard,
  QrCode,
  DollarSign,
  User,
  Stethoscope,
  X,
  AlertTriangle,
  Receipt,
  Printer,
  ChevronDown,
  Layers,
  ArrowRight,
  Info,
  History,
  Bookmark,
  FileText,
  Gift,
  HelpCircle,
  Tag,
  Coins,
  Wallet,
  Phone,
  MapPin,
  Mail,
  Edit2,
  TrendingUp
} from 'lucide-react';

function convertNumberToIndianWords(num) {
  if (!num || isNaN(num) || num <= 0) return 'Zero Rupees Only';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const inWords = (n) => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
    if (n < 1000) return inWords(Math.floor(n / 100)) + ' Hundred' + (n % 100 !== 0 ? ' and ' + inWords(n % 100) : '');
    if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + inWords(n % 1000) : '');
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + inWords(n % 100000) : '');
    return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + inWords(n % 10000000) : '');
  };
  const integerPart = Math.floor(num);
  const decimalPart = Math.round((num - integerPart) * 100);
  let words = inWords(integerPart) + ' Rupees';
  if (decimalPart > 0) words += ' and ' + inWords(decimalPart) + ' Paise';
  return words + ' Only';
}

export default function BillingPage({ onOpenMenu, onOpenHeldBills, onSelectSaleForPrint, onOpenAI, initialView = null, navTs = 0 }) {
  const { canOpenWindow, hasPermission } = useModules();
  const canCreateBill = canOpenWindow(WINDOW_IDS.CREATE_BILL) && hasPermission('billing', 'add');
  const canViewHistory = canOpenWindow(WINDOW_IDS.BILL_LIST);
  const canViewReports = canOpenWindow(WINDOW_IDS.BILLING_REPORTS);
  const canPrintBill = hasPermission('billing', 'print');
  const {
    cartItems,
    customer,
    doctor,
    paymentMode,
    billDiscountPercent,
    paidAmount,
    notes,
    addItem,
    updateQuantity,
    updateItemDiscount,
    updateBatch,
    removeItem,
    clearCart,
    holdBill,
    setCustomer,
    setDoctor,
    setPaymentMode,
    setBillDiscountPercent,
    setPaidAmount,
    setNotes,
    subtotal,
    itemDiscountTotal,
    billDiscountAmount,
    totalDiscount,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    totalTax,
    roundOff,
    grandTotal
  } = useBilling();

  // Search & Master Data State
  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchIndex, setSearchIndex] = useState(0);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [customers, setCustomers] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [storeSettings, setStoreSettings] = useState(null);
  const [lastAddedMedicine, setLastAddedMedicine] = useState(null);

  // Keyboard Navigation: Selected Cart Item Index
  const [selectedCartIndex, setSelectedCartIndex] = useState(0);

  // Mutually Exclusive Search Dropdown State: 'patient' | 'medicine' | 'doctor' | null
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [patientSearchIndex, setPatientSearchIndex] = useState(0);

  // Customer smart-search state
  const [custSearch, setCustSearch] = useState('');
  const custSearchRef = useRef(null);
  const patientRowRefs = useRef([]);
  const patientSearchContainerRef = useRef(null);

  // Doctor smart-search state
  const [docSearch, setDocSearch] = useState('');
  const docSearchRef = useRef(null);
  const doctorSearchContainerRef = useRef(null);

  // Medicine search container & row refs
  const medicineSearchContainerRef = useRef(null);
  const medicineRowRefs = useRef([]);

  // Modals State
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [loadingCheckout, setLoadingCheckout] = useState(false);
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);

  // Retail Platinum Specific Modals
  const [isTaxBifurcationOpen, setIsTaxBifurcationOpen] = useState(false);
  const [isProductInfoOpen, setIsProductInfoOpen] = useState(false);
  const [selectedInfoMed, setSelectedInfoMed] = useState(null);
  const [isRegularKitsOpen, setIsRegularKitsOpen] = useState(false);
  const [regularKitsMode, setRegularKitsMode] = useState('load'); // 'load' | 'save'
  const [isBatchPickerOpen, setIsBatchPickerOpen] = useState(false);
  const [isDaySummaryOpen, setIsDaySummaryOpen] = useState(false);
  const [isCustomerSummaryOpen, setIsCustomerSummaryOpen] = useState(false);
  const [isBonusProductsOpen, setIsBonusProductsOpen] = useState(false);
  const [isPerforma, setIsPerforma] = useState(false); // Ctrl + F12
  const [activeUserToast, setActiveUserToast] = useState('');

  // Cash Denomination & Checkout State
  const [cashTendered, setCashTendered] = useState('');
  const [autoPrint, setAutoPrint] = useState(true);

  // Top View Navigation
  const [billingView, setBillingView] = useState(initialView || 'pos'); // 'pos' | 'history' | 'reports'

  useEffect(() => {
    if (!initialView) return;
    if (initialView === 'pos' && canCreateBill) setBillingView('pos');
    else if (initialView === 'history' && canViewHistory) setBillingView('history');
    else if (initialView === 'reports' && canViewReports) setBillingView('reports');
  }, [initialView, navTs, canCreateBill, canViewHistory, canViewReports]);

  // Three Billing Methods State
  const [billingMethod, setBillingMethod] = useState('method_b'); // 'method_a' (Existing) | 'method_b' (Walk-in) | 'method_c' (New Patient)
  const [billPatientName, setBillPatientName] = useState('Walk-in Customer');
  const [billPatientPhone, setBillPatientPhone] = useState('');
  const [billPatientGender, setBillPatientGender] = useState('Male');
  const [billPatientAge, setBillPatientAge] = useState('');
  const [billPatientAddress, setBillPatientAddress] = useState('');
  const [prescriptionRef, setPrescriptionRef] = useState('');

  // Split Payment Details
  const [splitCashAmount, setSplitCashAmount] = useState('');
  const [splitOnlineAmount, setSplitOnlineAmount] = useState('');
  const [splitOnlineMode, setSplitOnlineMode] = useState('UPI');

  // Generated Invoice Detail
  const [createdInvoiceDetailId, setCreatedInvoiceDetailId] = useState(null);

  // DOM Refs for Keyboard Control
  const searchInputRef = useRef(null);
  const barcodeInputRef = useRef(null);
  const discountInputRef = useRef(null);
  const qtyInputRefs = useRef([]);

  // Filtered customer/doctor lists for smart search
  const filteredCustomers = custSearch.trim()
    ? customers.filter(
        (c) =>
          c.name?.toLowerCase().includes(custSearch.toLowerCase()) ||
          c.mobile?.includes(custSearch) ||
          c.alternatePhone?.includes(custSearch) ||
          c.customerId?.toLowerCase().includes(custSearch.toLowerCase()) ||
          (c.id && String(c.id).toLowerCase().includes(custSearch.toLowerCase())) ||
          c.address?.toLowerCase().includes(custSearch.toLowerCase())
      )
    : customers.slice(0, 8);

  const filteredDoctors = docSearch.trim()
    ? doctors.filter(
        (d) =>
          d.name?.toLowerCase().includes(docSearch.toLowerCase()) ||
          d.specialization?.toLowerCase().includes(docSearch.toLowerCase())
      )
    : doctors.slice(0, 6);

  // Reset highlighted patient index when search changes
  useEffect(() => {
    setPatientSearchIndex(0);
  }, [custSearch]);

  // Click-outside listener: closes active search dropdown
  useEffect(() => {
    const handlePointerDownOutside = (e) => {
      const isInsidePatient = patientSearchContainerRef.current?.contains(e.target);
      const isInsideMedicine = medicineSearchContainerRef.current?.contains(e.target);
      const isInsideDoctor = doctorSearchContainerRef.current?.contains(e.target);

      if (!isInsidePatient && !isInsideMedicine && !isInsideDoctor) {
        setActiveDropdown(null);
      }
    };

    document.addEventListener('pointerdown', handlePointerDownOutside);
    return () => document.removeEventListener('pointerdown', handlePointerDownOutside);
  }, []);

  // Auto-focus search on mount
  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  // Sync selected cart index when cart changes
  useEffect(() => {
    if (cartItems.length > 0) {
      if (selectedCartIndex >= cartItems.length) {
        setSelectedCartIndex(cartItems.length - 1);
      }
    } else {
      setSelectedCartIndex(0);
    }
  }, [cartItems.length]);

  // Load master catalog on mount
  useEffect(() => {
    async function loadMasterData() {
      try {
        const [medsRes, batchesRes, custsRes, docsRes, settRes] = await Promise.all([
          api.getMedicines(),
          api.getBatches(),
          api.getCustomers(),
          api.getDoctors(),
          api.getSettings()
        ]);
        if (medsRes.success) setMedicines(medsRes.medicines || []);
        if (batchesRes.success) setBatches(batchesRes.batches || []);
        if (custsRes.success) setCustomers(custsRes.customers || []);
        if (docsRes.success) setDoctors(docsRes.doctors || []);
        if (settRes.success && settRes.settings) setStoreSettings(settRes.settings);
      } catch (err) {
        console.error('Failed to load billing catalog:', err);
      }
    }
    loadMasterData();
  }, []);

  // Live Medicine Search Filtering
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      setSearchResults([]);
      setSearchIndex(0);
      return;
    }
    const filtered = medicines.filter(
      (m) =>
        m.name?.toLowerCase().includes(q) ||
        m.genericName?.toLowerCase().includes(q) ||
        m.barcode?.includes(q) ||
        m.manufacturer?.toLowerCase().includes(q)
    );
    setSearchResults(filtered.slice(0, 10));
    setSearchIndex(0);
  }, [searchQuery, medicines]);

  // Patient Smart Search Selection (Mouse or Keyboard Enter)
  const handleSelectCustomer = (c) => {
    if (!c) return;
    posSound.playClick();
    setCustomer(c);
    setCustSearch('');
    setActiveDropdown(null);
    setBillPatientName(c.name || '');
    setBillPatientPhone(c.mobile || '');
    setBillPatientGender(c.gender || 'Male');
    setBillPatientAge(c.age || '');
    setBillPatientAddress(c.address || '');
    if (c.doctorName) {
      const matchedDoc = doctors.find((d) =>
        c.doctorName.toLowerCase().includes(d.name.toLowerCase())
      );
      if (matchedDoc) setDoctor(matchedDoc);
    }
    // Auto move focus to Medicine Search field immediately
    setTimeout(() => {
      setActiveDropdown('medicine');
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    }, 50);
  };

  // Keyboard navigation for Patient Search input
  const handlePatientSearchKeyDown = (e) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'a') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setActiveDropdown(null);
      return;
    }
    if (activeDropdown !== 'patient') {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        setActiveDropdown('patient');
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredCustomers.length > 0) {
        setPatientSearchIndex((prev) => {
          const next = (prev + 1) % filteredCustomers.length;
          patientRowRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredCustomers.length > 0) {
        setPatientSearchIndex((prev) => {
          const next = (prev - 1 + filteredCustomers.length) % filteredCustomers.length;
          patientRowRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredCustomers.length > 0 && filteredCustomers[patientSearchIndex]) {
        handleSelectCustomer(filteredCustomers[patientSearchIndex]);
      } else if (filteredCustomers.length === 0) {
        setBillingMethod('method_c');
        setActiveDropdown(null);
      }
    } else if (e.key === 'Tab') {
      setActiveDropdown(null);
    }
  };

  // Keyboard navigation for Medicine Search input
  const handleMedicineSearchKeyDown = (e) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'a') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setSearchQuery('');
      setSearchResults([]);
      setActiveDropdown(null);
      return;
    }
    if (searchResults.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSearchIndex((prev) => {
          const next = (prev + 1) % searchResults.length;
          medicineRowRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
        return;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSearchIndex((prev) => {
          const next = (prev - 1 + searchResults.length) % searchResults.length;
          medicineRowRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
        return;
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (searchResults[searchIndex]) {
          handleSelectMedicine(searchResults[searchIndex]);
        }
        return;
      }
    }
    if (e.key === 'Tab') {
      setActiveDropdown(null);
    }
  };

  // Add medicine to cart with automatic keyboard workflow
  const handleSelectMedicine = (med) => {
    if (!med) return;
    posSound.playScan();
    // Find earliest expiring non-expired batch for this medicine (FEFO)
    const today = new Date().toISOString().split('T')[0];
    const medBatches = batches.filter(
      (b) =>
        (b.medicineId === med.id || b.medicineId === med.medicineId) &&
        b.quantity > 0 &&
        (!b.expiryDate || b.expiryDate >= today)
    );
    medBatches.sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'));
    const fefoBatch = medBatches[0] || null;

    addItem(med, fefoBatch, 1);
    setLastAddedMedicine(med);
    setSearchQuery('');
    setSearchResults([]);
    setActiveDropdown(null);

    // Immediately select the new row and focus its Qty input for zero-latency keyboard editing
    const newIdx = cartItems.length;
    setSelectedCartIndex(newIdx);
    setTimeout(() => {
      if (qtyInputRefs.current[newIdx]) {
        qtyInputRefs.current[newIdx].focus();
        qtyInputRefs.current[newIdx].select();
      }
    }, 50);
  };

  // Quick 1-Click Cash Checkout (F8 / Alt + P / Alt + F3)
  const handleQuickCashCheckout = async () => {
    if (cartItems.length === 0 || loadingCheckout) return;
    setLoadingCheckout(true);
    try {
      const stored = localStorage.getItem('aarogyam_user');
      const u = stored ? JSON.parse(stored) : { username: 'admin' };
      const pharmacist = u.fullName || u.username || 'Admin Pharmacist';

      const payload = {
        patientType: billingMethod === 'method_a' ? 'REGISTERED' : 'WALK_IN',
        customerId: billingMethod === 'method_a' ? (customer?.id || customer?.customerId || null) : null,
        patientId: billingMethod === 'method_a' ? (customer?.id || customer?.customerId || null) : null,
        customerName: billPatientName || customer?.name || 'Walk-in Customer',
        customerPhone: billPatientPhone || customer?.mobile || '',
        customerAddress: billPatientAddress || customer?.address || '',
        patientGender: billPatientGender || customer?.gender || 'Male',
        patientAge: billPatientAge || customer?.age || '',
        prescriptionRef: prescriptionRef || '',
        pharmacistName: pharmacist,
        doctorName: doctor?.name ? `Dr. ${doctor.name}` : (doctor || 'Dr. Self / Counter Sale'),
        paymentMode: 'CASH',
        subtotal: subtotal,
        discountAmount: totalDiscount,
        discountPercent: billDiscountPercent,
        taxAmount: totalTax,
        roundOff: roundOff,
        grandTotal: grandTotal,
        paidAmount: grandTotal,
        notes: isPerforma ? 'PERFORMA / ESTIMATE INVOICE' : notes || '',
        items: cartItems.map((item) => ({
          medicineId: item.medicineId || item.id,
          medicineName: item.medicineName || item.name,
          genericName: item.genericName || '',
          batchId: item.batchId || null,
          batchNumber: item.batchNumber || 'BAT-001',
          expiryDate: item.expiryDate || '2027-12-31',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          mrp: item.mrp || item.unitPrice,
          discountPercent: item.discountPercent || 0,
          gstRate: item.gstRate || 0,
          packSize: item.packSize || '10s',
          unit: item.unit || 'Strip',
          scheduleCategory: item.scheduleCategory || 'OTC',
          lineTotal: item.lineTotal || (item.quantity * item.unitPrice)
        }))
      };
      const res = await api.createSale(payload);
      if (res.success && res.sale) {
        posSound.playSuccess();
        clearCart();
        setIsCheckoutModalOpen(false);
        if (autoPrint) {
          const invRef = res.sale.invoiceNumber || res.sale.id;
          api.openPdfDirect(api.getSalePdfUrl(invRef, false), `Tax_Invoice_${invRef}.pdf`).catch((e) => {
            console.error('Direct Bill PDF open failed:', e);
            if (onSelectSaleForPrint) onSelectSaleForPrint(res.sale);
          });
        } else {
          setCreatedInvoiceDetailId(res.sale.invoiceNumber || res.sale.id);
        }
      }
    } catch (err) {
      posSound.playWarning();
      alert(`Quick Cash Checkout Failed: ${err.message || 'Server error'}`);
    } finally {
      setLoadingCheckout(false);
    }
  };

  // Complete Standard Checkout (supports Method C: Create Bill Only vs Create Patient & Bill)
  const handleCompleteSale = async (createPatient = false) => {
    if (cartItems.length === 0) return;
    if (billingMethod === 'method_c' && createPatient && !billPatientName.trim()) {
      alert('Patient name is required to create a patient profile.');
      return;
    }

    setLoadingCheckout(true);
    try {
      const stored = localStorage.getItem('aarogyam_user');
      const u = stored ? JSON.parse(stored) : { username: 'admin' };
      const pharmacist = u.fullName || u.username || 'Admin Pharmacist';

      let actualPaid = Number(paidAmount);
      if (paymentMode === 'CREDIT') {
        actualPaid = 0.0;
      } else if (paymentMode === 'SPLIT') {
        actualPaid = (parseFloat(splitCashAmount) || 0) + (parseFloat(splitOnlineAmount) || 0);
      } else if (!actualPaid && actualPaid !== 0) {
        actualPaid = grandTotal;
      }

      const salePayload = {
        patientType: (billingMethod === 'method_a' || (billingMethod === 'method_c' && createPatient)) ? 'REGISTERED' : 'WALK_IN',
        customerId: billingMethod === 'method_a' ? (customer?.id || customer?.customerId || null) : null,
        patientId: billingMethod === 'method_a' ? (customer?.id || customer?.customerId || null) : null,
        customerName: billPatientName || customer?.name || 'Walk-in Customer',
        customerPhone: billPatientPhone || customer?.mobile || '',
        customerAddress: billPatientAddress || customer?.address || '',
        patientGender: billPatientGender || customer?.gender || 'Male',
        patientAge: billPatientAge || customer?.age || '',
        createCustomerProfile: billingMethod === 'method_c' && createPatient,
        prescriptionRef: prescriptionRef || '',
        pharmacistName: pharmacist,
        doctorName: doctor?.name ? `Dr. ${doctor.name}` : (doctor || 'Dr. Self / Counter Sale'),
        paymentMode: paymentMode || 'CASH',
        splitCashAmount: paymentMode === 'SPLIT' ? parseFloat(splitCashAmount) || 0 : undefined,
        splitOnlineAmount: paymentMode === 'SPLIT' ? parseFloat(splitOnlineAmount) || 0 : undefined,
        splitOnlineMode: paymentMode === 'SPLIT' ? splitOnlineMode : undefined,
        subtotal: subtotal,
        discountAmount: totalDiscount,
        discountPercent: billDiscountPercent,
        taxAmount: totalTax,
        roundOff: roundOff,
        grandTotal: grandTotal,
        paidAmount: actualPaid,
        notes: isPerforma ? 'PERFORMA / ESTIMATE INVOICE' : notes || '',
        items: cartItems.map((item) => ({
          medicineId: item.medicineId || item.id,
          medicineName: item.medicineName || item.name,
          genericName: item.genericName || '',
          batchId: item.batchId || null,
          batchNumber: item.batchNumber || 'BAT-001',
          expiryDate: item.expiryDate || '2027-12-31',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          mrp: item.mrp || item.unitPrice,
          discountPercent: item.discountPercent || 0,
          gstRate: item.gstRate || 0,
          packSize: item.packSize || '10s',
          unit: item.unit || 'Strip',
          scheduleCategory: item.scheduleCategory || 'OTC',
          lineTotal: item.lineTotal || (item.quantity * item.unitPrice)
        }))
      };

      const res = await api.createSale(salePayload);
      if (res.success && res.sale) {
        posSound.playSuccess();
        clearCart();
        setIsCheckoutModalOpen(false);
        if (autoPrint) {
          const invRef = res.sale.invoiceNumber || res.sale.id;
          api.openPdfDirect(api.getSalePdfUrl(invRef, false), `Tax_Invoice_${invRef}.pdf`).catch((e) => {
            console.error('Direct Bill PDF open failed:', e);
            if (onSelectSaleForPrint) onSelectSaleForPrint(res.sale);
          });
        } else {
          setCreatedInvoiceDetailId(res.sale.invoiceNumber || res.sale.id);
        }
      }
    } catch (err) {
      posSound.playWarning();
      alert(`Sale Checkout Failed: ${err.message || 'Server error'}`);
    } finally {
      setLoadingCheckout(false);
    }
  };

  // Barcode Fast Scanner Submit (F3)
  const handleBarcodeSubmit = (e) => {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    const matched = medicines.find(
      (m) => m.barcode === code || m.sku === code || m.id === code || m.medicineId === code
    );
    if (matched) {
      handleSelectMedicine(matched);
      setBarcodeInput('');
    } else {
      posSound.playWarning();
      alert(`No medicine found with barcode: ${code}`);
    }
  };

  // Active highlighted medicine details
  const activeCartItem = cartItems[selectedCartIndex] || null;
  const activeSelectedMedicine = activeCartItem
    ? medicines.find((m) => m.id === activeCartItem.medicineId || m.medicineId === activeCartItem.medicineId) || {
        name: activeCartItem.medicineName,
        genericName: activeCartItem.genericName,
        storageLocation: activeCartItem.storageLocation || 'A1'
      }
    : null;

  const activeMedicineBatches = activeSelectedMedicine
    ? batches.filter(
        (b) =>
          b.medicineId === activeSelectedMedicine.id ||
          b.medicineId === activeSelectedMedicine.medicineId
      )
    : [];

  // =========================================================================
  // CENTRALIZED BILLING SHORTCUTS REGISTRATION
  // =========================================================================
  useContextShortcuts(
    'billing',
    {
      'billing.new_bill': () => {
        if (!isCheckoutModalOpen) {
          posSound.playClick();
          clearCart();
          setCustomer(null);
          setBillPatientName('');
          setBillPatientPhone('');
          setBillPatientAddress('');
          setSearchQuery('');
          setSearchResults([]);
          setCustSearch('');
          setActiveDropdown('patient');
          custSearchRef.current?.focus();
          custSearchRef.current?.select();
        }
      },
      'billing.patient_search': () => {
        posSound.playClick();
        setBillingMethod('method_a');
        setActiveDropdown('patient');
        custSearchRef.current?.focus();
        custSearchRef.current?.select();
      },
      'billing.medicine_search': () => {
        posSound.playClick();
        setActiveDropdown('medicine');
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      },
      'billing.change_qty': () => {
        if (cartItems.length > 0) {
          posSound.playClick();
          const idx = selectedCartIndex >= 0 ? selectedCartIndex : cartItems.length - 1;
          qtyInputRefs.current[idx]?.focus();
          qtyInputRefs.current[idx]?.select();
        }
      },
      'billing.apply_discount': () => {
        posSound.playClick();
        discountInputRef.current?.focus();
        discountInputRef.current?.select();
      },
      'billing.open_payment': () => {
        if (cartItems.length > 0) {
          posSound.playClick();
          setActiveDropdown(null);
          setIsCheckoutModalOpen(true);
        }
      },
      'billing.preview_bill': () => {
        if (cartItems.length > 0) {
          posSound.playClick();
          setActiveDropdown(null);
          setIsCheckoutModalOpen(true);
        } else {
          onOpenHeldBills && onOpenHeldBills();
        }
      },
      'billing.save_bill': () => {
        if (cartItems.length > 0 && !loadingCheckout && !isCheckoutModalOpen) {
          posSound.playClick();
          setActiveDropdown(null);
          setAutoPrint(false);
          handleQuickCashCheckout();
        }
      },
      'billing.save_and_print': () => {
        if (cartItems.length > 0 && !loadingCheckout && !isCheckoutModalOpen) {
          posSound.playClick();
          setActiveDropdown(null);
          setAutoPrint(true);
          handleQuickCashCheckout();
        }
      },
      'billing.walkin_billing': () => {
        posSound.playClick();
        setBillingMethod('method_b');
        setCustomer(null);
        setBillPatientName('Walk-in Customer');
        setActiveDropdown('medicine');
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      },
      'billing.add_row': () => {
        posSound.playClick();
        setActiveDropdown('medicine');
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      },
      'billing.remove_row': () => {
        if (cartItems.length > 0 && selectedCartIndex >= 0 && selectedCartIndex < cartItems.length) {
          posSound.playWarning();
          removeItem(selectedCartIndex);
        }
      },
      'billing.batch_picker': () => {
        if (cartItems.length > 0 && activeSelectedMedicine) {
          posSound.playClick();
          setActiveDropdown(null);
          setIsBatchPickerOpen(true);
        }
      },
      'billing.tax_bifurcation': () => {
        posSound.playClick();
        setActiveDropdown(null);
        setIsTaxBifurcationOpen(true);
      },
      'billing.product_info': () => {
        posSound.playClick();
        const target = activeSelectedMedicine || lastAddedMedicine || medicines[0];
        setSelectedInfoMed(target);
        setActiveDropdown(null);
        setIsProductInfoOpen(true);
      },
      'billing.hold_bill': () => {
        if (cartItems.length > 0) {
          posSound.playClick();
          holdBill();
          setActiveDropdown('medicine');
          searchInputRef.current?.focus();
        }
      },
      'billing.recall_held': () => {
        onOpenHeldBills && onOpenHeldBills();
      },
      'billing.performa_toggle': () => {
        posSound.playClick();
        setIsPerforma((prev) => !prev);
        setActiveUserToast(!isPerforma ? 'Mode: PERFORMA / ESTIMATE INVOICE' : 'Mode: OFFICIAL GST TAX INVOICE');
        setTimeout(() => setActiveUserToast(''), 3000);
      }
    },
    [
      cartItems,
      selectedCartIndex,
      activeSelectedMedicine,
      lastAddedMedicine,
      medicines,
      customer,
      isPerforma,
      loadingCheckout,
      isCheckoutModalOpen,
      clearCart,
      holdBill,
      removeItem,
      onOpenHeldBills
    ]
  );

  // Local interactive keyboard navigation (Cart table navigation, Escape)
  useEffect(() => {
    const handleLocalKeyDown = (e) => {
      // 1. If an active search dropdown is open, let its dedicated handler control keys
      if (activeDropdown !== null) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setActiveDropdown(null);
        }
        return;
      }

      // 2. Cart Table Arrow Navigation & Quick Qty Stepper
      const isInputFocused = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      if (cartItems.length > 0 && (!isInputFocused || (document.activeElement === searchInputRef.current && !searchQuery.trim()))) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedCartIndex((prev) => (prev + 1) % cartItems.length);
          return;
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedCartIndex((prev) => (prev - 1 + cartItems.length) % cartItems.length);
          return;
        } else if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          updateQuantity(selectedCartIndex, (cartItems[selectedCartIndex]?.quantity || 1) + 1);
          return;
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          updateQuantity(selectedCartIndex, Math.max(1, (cartItems[selectedCartIndex]?.quantity || 1) - 1));
          return;
        }
      }

      // 3. Escape: Close any open dialog or clear search dropdown
      if (e.key === 'Escape') {
        setIsCheckoutModalOpen(false);
        setIsNewCustomerModalOpen(false);
        setEditingCustomer(null);
        setIsTaxBifurcationOpen(false);
        setIsProductInfoOpen(false);
        setIsRegularKitsOpen(false);
        setIsBatchPickerOpen(false);
        setIsDaySummaryOpen(false);
        setIsCustomerSummaryOpen(false);
        setIsBonusProductsOpen(false);
        setSearchResults([]);
        setActiveDropdown(null);
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleLocalKeyDown);
    return () => window.removeEventListener('keydown', handleLocalKeyDown);
  }, [
    activeDropdown,
    cartItems,
    selectedCartIndex,
    searchQuery,
    updateQuantity
  ]);

  const handleLoadKitItems = (kitItems) => {
    kitItems.forEach((it) => {
      const matched = medicines.find(
        (m) => m.name.toLowerCase() === it.name.toLowerCase() || m.id === it.id
      );
      if (matched) {
        handleSelectMedicine(matched);
      } else {
        addItem({
          id: it.id || `custom-${Date.now()}`,
          name: it.name,
          genericName: it.genericName || '',
          sellingPrice: it.unitPrice || 0,
          mrp: it.unitPrice || 0,
          quantity: it.quantity || 1
        });
      }
    });
  };

  // UPI Dynamic QR
  const upiVpa = storeSettings?.upiVpa || 'aarogyam@upi';
  const upiQrString = `upi://pay?pa=${encodeURIComponent(upiVpa)}&pn=${encodeURIComponent(storeSettings?.storeName || 'Aarogyam Pharmacy')}&am=${grandTotal.toFixed(2)}&cu=INR`;
  const upiQrSvg = generateQRCodeSVG(upiQrString, 160);

  // Cash change
  const tenderedNum = Number(cashTendered || 0);
  const changeReturn = tenderedNum > grandTotal ? tenderedNum - grandTotal : 0;

  return (
    <div className="h-full flex flex-col bg-slate-100/90 select-none overflow-hidden font-sans">
      {/* Active User Alert Toast (Ctrl + U / Ctrl + F12) */}
      {activeUserToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 backdrop-blur-md text-white px-5 py-2.5 rounded-xl shadow-2xl border border-slate-700 text-xs font-mono font-bold flex items-center gap-2.5 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{activeUserToast}</span>
        </div>
      )}

      {/* Top Station View Switcher Header */}
      <div className="bg-white border-b border-slate-200/90 px-4 py-2 shrink-0 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {canCreateBill && (
            <button
              type="button"
              onClick={() => setBillingView('pos')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                billingView === 'pos'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 text-teal-600" />
              <span>{getWindowTitle(WINDOW_IDS.CREATE_BILL, 'Create Bill')}</span>
            </button>
          )}
          {canViewHistory && (
            <button
              type="button"
              onClick={() => setBillingView('history')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                billingView === 'history'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5 text-teal-600" />
              <span>{getWindowTitle(WINDOW_IDS.BILL_LIST, 'Bill List')}</span>
            </button>
          )}
          {canViewReports && (
            <button
              type="button"
              onClick={() => setBillingView('reports')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                billingView === 'reports'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-teal-600" />
              <span>{getWindowTitle(WINDOW_IDS.BILLING_REPORTS, 'Billing Reports & Invoicing Analytics')}</span>
            </button>
          )}
        </div>

        {/* Status / Shortcut Hints */}
        <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-500 font-mono">
          <span className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-slate-100 border text-[10px] font-bold text-slate-700">F2</span>
            <span>Patient</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-slate-100 border text-[10px] font-bold text-slate-700">F3</span>
            <span>Search Med</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-slate-100 border text-[10px] font-bold text-slate-700">F6</span>
            <span>Payment</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-slate-100 border text-[10px] font-bold text-slate-700">F8</span>
            <span>Save</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-slate-100 border text-[10px] font-bold text-slate-700">F9</span>
            <span>Save & Print</span>
          </span>
        </div>
      </div>

      {billingView === 'history' && (
        <BillingHistoryView
          onSelectSaleForPrint={onSelectSaleForPrint}
          onOpenPos={() => setBillingView('pos')}
          onInitiateReturn={(type, invNo) => {
            if (onSelectSaleForPrint) {
              onSelectSaleForPrint({ invoiceNumber: invNo });
            }
          }}
        />
      )}

      {billingView === 'reports' && (
        <BillingReportsView />
      )}

      {billingView === 'pos' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Top Station Header / Customer & Voucher Metadata Strip */}
          <div className="bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 py-2.5 shrink-0 shadow-2xs space-y-2.5 relative z-30">
            {/* ── Patient Billing Methods & Information ── */}
            <div className="flex flex-wrap items-start gap-3">
              {/* Patient Selection Box */}
              <div className="flex-1 min-w-[320px] max-w-[620px] bg-slate-50/80 p-2.5 rounded-2xl border border-slate-200 relative z-40">
                {/* Method Switcher Tabs */}
                <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded-xl w-fit mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBillingMethod('method_a');
                      custSearchRef.current?.focus();
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                      billingMethod === 'method_a'
                        ? 'bg-white text-teal-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <User className="w-3 h-3 text-teal-600" />
                    <span>Method A: Existing Patient (F2)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBillingMethod('method_b');
                      setCustomer(null);
                      setBillPatientName('Walk-in Customer');
                      setBillPatientPhone('');
                      setBillPatientAddress('');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                      billingMethod === 'method_b'
                        ? 'bg-white text-amber-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Receipt className="w-3 h-3 text-amber-600" />
                    <span>Method B: Walk-in / Unregistered</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBillingMethod('method_c');
                      setCustomer(null);
                      setBillPatientName('');
                      setBillPatientPhone('');
                      setBillPatientAddress('');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                      billingMethod === 'method_c'
                        ? 'bg-white text-blue-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Plus className="w-3 h-3 text-blue-600" />
                    <span>Method C: New Patient Entry</span>
                  </button>
                </div>

                {/* METHOD A: SEARCH EXISTING REGISTERED PATIENT */}
                {billingMethod === 'method_a' && (
                  <div ref={patientSearchContainerRef} className="space-y-1.5 relative z-50">
                    <div className="relative z-50">
                      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
                        customer
                          ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-200'
                          : activeDropdown === 'patient'
                          ? 'bg-white border-emerald-400 ring-2 ring-emerald-500/20'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}>
                        <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <input
                          ref={custSearchRef}
                          type="text"
                          value={customer ? customer.name : custSearch}
                          onChange={(e) => {
                            if (customer) {
                              setCustomer(null);
                              setCustSearch(e.target.value);
                            } else {
                              setCustSearch(e.target.value);
                            }
                            setActiveDropdown('patient');
                          }}
                          onFocus={() => {
                            setActiveDropdown('patient');
                          }}
                          onKeyDown={handlePatientSearchKeyDown}
                          placeholder="Search patient by name, mobile, address, or patient ID (F2)..."
                          className="flex-1 bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none min-w-0"
                        />
                        {customer && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setCustomer(null);
                              setCustSearch('');
                              setBillPatientName('Walk-in Customer');
                              setBillPatientPhone('');
                              setBillPatientAddress('');
                              setActiveDropdown('patient');
                              custSearchRef.current?.focus();
                            }}
                            className="text-slate-400 hover:text-rose-500 transition shrink-0"
                            title="Clear patient"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Dropdown Results */}
                      {activeDropdown === 'patient' && !customer && (
                        <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-2xl border border-slate-200/90 max-h-64 overflow-y-auto z-50 animate-scale-in ring-1 ring-slate-900/10">
                          {filteredCustomers.length === 0 ? (
                            <div className="px-4 py-4 text-xs text-slate-500 flex flex-col items-center gap-1.5 text-center">
                              <span className="font-bold text-slate-700">No Patients Found</span>
                              <span className="text-[11px] text-slate-400">No registered patient matched "{custSearch}".</span>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setBillingMethod('method_c');
                                  setActiveDropdown(null);
                                }}
                                className="mt-1 text-emerald-600 font-bold hover:underline"
                              >
                                + Switch to Method C: New Patient Details
                              </button>
                            </div>
                          ) : (
                            <>
                              {filteredCustomers.map((c, idx) => {
                                const isSelected = idx === patientSearchIndex;
                                return (
                                  <div
                                    key={c.id || c.customerId || idx}
                                    ref={(el) => (patientRowRefs.current[idx] = el)}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => handleSelectCustomer(c)}
                                    onMouseEnter={() => setPatientSearchIndex(idx)}
                                    className={`px-3 py-2.5 cursor-pointer transition flex items-center gap-3 border-b border-slate-50 last:border-0 ${
                                      isSelected
                                        ? 'bg-emerald-50 border-l-4 border-emerald-600 font-medium'
                                        : 'hover:bg-slate-50'
                                    }`}
                                  >
                                    <div className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center uppercase shrink-0 ${
                                      isSelected ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-700'
                                    }`}>
                                      {c.name?.charAt(0) || 'C'}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="font-bold text-slate-900 text-xs truncate flex items-center gap-1.5">
                                        <span>{c.name}</span>
                                        <span className="text-[10px] text-slate-400 font-mono">({c.customerId || c.id})</span>
                                      </div>
                                      <div className="text-[10px] text-slate-500 flex gap-2 flex-wrap">
                                        {c.mobile && <span>📞 {c.mobile}</span>}
                                        {c.alternatePhone && <span>📱 {c.alternatePhone}</span>}
                                        {c.address && <span className="truncate">📍 {c.address}</span>}
                                        {c.doctorName && <span className="text-blue-600 font-medium">🩺 {c.doctorName}</span>}
                                      </div>
                                    </div>
                                    {Number(c.outstandingBalance || 0) > 0 && (
                                      <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 shrink-0">
                                        Due: ₹{Number(c.outstandingBalance).toFixed(0)}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Customer Loaded - Editable for this bill only */}
                    {customer && (
                      <div className="p-2 bg-white rounded-xl border border-emerald-200 text-xs space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-bold text-emerald-800">Bill Contact Details (Editable for this invoice):</span>
                          <span className="text-[10px] text-slate-400 italic">Master record remains untouched</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          <div>
                            <input
                              type="text"
                              value={billPatientName}
                              onChange={(e) => setBillPatientName(e.target.value)}
                              placeholder="Patient Name"
                              className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded font-semibold focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <input
                              type="text"
                              value={billPatientPhone}
                              onChange={(e) => setBillPatientPhone(e.target.value)}
                              placeholder="Mobile Number"
                              className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded font-mono focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <input
                              type="text"
                              value={billPatientAge}
                              onChange={(e) => setBillPatientAge(e.target.value)}
                              placeholder="Age (yrs)"
                              className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded font-mono focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <select
                              value={billPatientGender}
                              onChange={(e) => setBillPatientGender(e.target.value)}
                              className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded font-semibold focus:bg-white focus:outline-none"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* METHOD B: WALK-IN / UNREGISTERED PATIENT */}
                {billingMethod === 'method_b' && (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      <div>
                        <input
                          type="text"
                          value={billPatientName}
                          onChange={(e) => setBillPatientName(e.target.value)}
                          placeholder="Walk-in Name (e.g. Walk-in Customer)"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          value={billPatientPhone}
                          onChange={(e) => setBillPatientPhone(e.target.value)}
                          placeholder="Mobile Number (Optional)"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          value={billPatientAddress}
                          onChange={(e) => setBillPatientAddress(e.target.value)}
                          placeholder="Address / Locality (Optional)"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                    <div className="text-[10px] text-amber-800 bg-amber-50/80 px-2.5 py-1 rounded-lg border border-amber-200/80 flex items-center justify-between">
                      <span>✓ Walk-in Bill: No patient registration forced. Can be retroactively linked anytime.</span>
                      <span className="font-bold font-mono">Status: UNREGISTERED</span>
                    </div>
                  </div>
                )}

                {/* METHOD C: NEW PATIENT ENTRY */}
                {billingMethod === 'method_c' && (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={billPatientName}
                          onChange={(e) => setBillPatientName(e.target.value)}
                          placeholder="Full Patient Name *"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          value={billPatientPhone}
                          onChange={(e) => setBillPatientPhone(e.target.value)}
                          placeholder="Mobile Number"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                      <div className="flex gap-1">
                        <input
                          type="text"
                          value={billPatientAge}
                          onChange={(e) => setBillPatientAge(e.target.value)}
                          placeholder="Age"
                          className="w-14 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-xl font-mono focus:outline-none"
                        />
                        <select
                          value={billPatientGender}
                          onChange={(e) => setBillPatientGender(e.target.value)}
                          className="flex-1 px-1 py-1.5 text-xs bg-white border border-slate-200 rounded-xl font-bold focus:outline-none"
                        >
                          <option value="Male">M</option>
                          <option value="Female">F</option>
                          <option value="Other">O</option>
                        </select>
                      </div>
                    </div>
                    <div className="text-[10px] text-blue-800 bg-blue-50/80 px-2.5 py-1 rounded-lg border border-blue-200/80 flex items-center justify-between">
                      <span>⚡ During checkout, choose: "Create Bill Only" OR "Create Patient & Bill".</span>
                      <span className="font-bold">Two Distinct Actions</span>
                    </div>
                  </div>
                )}
              </div>

              {/* ── Doctor & Prescription Ref Block ── */}
              <div ref={doctorSearchContainerRef} className="min-w-[200px] max-w-[280px] space-y-1.5 relative z-40">
                <div className="relative">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-0.5 ml-0.5">
                    Referred By (Doctor)
                  </label>
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
                    doctor
                      ? 'bg-sky-50 border-sky-300 ring-1 ring-sky-200'
                      : activeDropdown === 'doctor'
                      ? 'bg-white border-sky-400 ring-2 ring-sky-500/20'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}>
                    <Stethoscope className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <input
                      ref={docSearchRef}
                      type="text"
                      value={doctor ? `Dr. ${doctor.name}` : docSearch}
                      onChange={(e) => {
                        if (doctor) {
                          setDoctor(null);
                          setDocSearch(e.target.value);
                        } else {
                          setDocSearch(e.target.value);
                        }
                        setActiveDropdown('doctor');
                      }}
                      onFocus={() => setActiveDropdown('doctor')}
                      placeholder="OTC / Self / Search Doctor..."
                      className="flex-1 bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none min-w-0"
                    />
                    {doctor && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => { setDoctor(null); setDocSearch(''); setActiveDropdown(null); docSearchRef.current?.focus(); }}
                        className="text-slate-400 hover:text-rose-500 transition shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {activeDropdown === 'doctor' && !doctor && (
                    <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-52 overflow-y-auto z-50 animate-scale-in ring-1 ring-slate-900/10">
                      <div
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => { setDoctor(null); setDocSearch(''); setActiveDropdown(null); }}
                        className="px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-50 cursor-pointer border-b border-slate-100"
                      >
                        OTC / Self / Counter Sale
                      </div>
                      {filteredDoctors.map((d) => (
                        <div
                          key={d.id || d.doctorId}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => { setDoctor(d); setDocSearch(''); setActiveDropdown(null); }}
                          className="px-3 py-2 cursor-pointer hover:bg-sky-50 transition border-b border-slate-50 last:border-0"
                        >
                          <div className="font-bold text-slate-900 text-xs">Dr. {d.name}</div>
                          {d.specialization && (
                            <div className="text-[10px] text-slate-400">{d.specialization}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Prescription Ref Input */}
                <div>
                  <input
                    type="text"
                    value={prescriptionRef}
                    onChange={(e) => setPrescriptionRef(e.target.value)}
                    placeholder="Prescription Ref # (e.g. RX-1029)"
                    className="w-full px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-mono focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* ── Barcode Scanner Input ── */}
              <div className="min-w-[130px]">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-0.5 ml-0.5">
                  Barcode Scan (F4)
                </label>
                <form onSubmit={handleBarcodeSubmit}>
                  <div className="relative">
                    <Barcode className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                    <input
                      ref={barcodeInputRef}
                      type="text"
                      value={barcodeInput}
                      onChange={(e) => setBarcodeInput(e.target.value)}
                      placeholder="Scan barcode..."
                      className="pl-8 pr-2.5 py-1.5 bg-slate-50 border border-slate-200/90 rounded-xl text-xs font-mono font-medium focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all w-full shadow-2xs"
                    />
                  </div>
                </form>
              </div>

              {/* ── Bill Type Toggle ── */}
              <div className="flex flex-col justify-end">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-0.5 ml-0.5">
                  Bill Type
                </label>
                <button
                  type="button"
                  onClick={() => setIsPerforma(!isPerforma)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-mono font-bold transition-all flex items-center gap-1 shadow-2xs active:scale-95 ${
                    isPerforma
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/60'
                  }`}
                  title="Toggle Tax Bill / Performa"
                >
                  <span>{isPerforma ? 'PERFORMA' : 'TAX INVOICE'}</span>
                </button>
              </div>

              {/* ── Right: Cart & Total Metrics ── */}
              <div className="ml-auto flex items-end gap-3 text-xs font-mono pb-0.5">
                <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="text-slate-500 font-sans font-medium">Cart:</span>
                  <span className="font-extrabold text-slate-900 text-xs">{cartItems.length}</span>
                </div>
                <div className="flex items-center gap-2 bg-emerald-50/80 px-3 py-1.5 rounded-xl border border-emerald-200/80 shadow-2xs">
                  <span className="text-emerald-700 font-sans font-medium">Net:</span>
                  <span className="font-extrabold text-emerald-800 text-sm">₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

      {/* Main Split Workstation */}
      <div className="flex-1 flex overflow-hidden relative z-10">
        {/* Left Section (Search & Items Table Grid) */}
        <div className="flex-1 flex flex-col p-3 lg:p-4 overflow-hidden space-y-2.5">
          {/* Medicine Search Bar */}
          <div ref={medicineSearchContainerRef} className="relative z-20">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveDropdown('medicine');
                }}
                onFocus={() => {
                  setActiveDropdown('medicine');
                }}
                onKeyDown={handleMedicineSearchKeyDown}
                placeholder="Search medicines by brand, generic salt or formulation (F3)..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200/90 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400 shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 transition-all"
              />
            </div>

            {/* Live Auto-Complete Search Results Dropdown with Arrow Navigation */}
            {activeDropdown === 'medicine' && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-80 overflow-y-auto divide-y divide-slate-100 z-30 animate-scale-in ring-1 ring-slate-900/10">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 bg-white rounded-xl">
                    <div className="font-bold text-slate-700">No Medicines Found</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      No matching medicine found for "{searchQuery}". Check spelling or generic salt.
                    </div>
                  </div>
                ) : (
                  searchResults.map((med, idx) => {
                    const today = new Date().toISOString().split('T')[0];
                    const medBatches = batches.filter(
                      (b) =>
                        (b.medicineId === med.id || b.medicineId === med.medicineId) &&
                        b.quantity > 0 &&
                        (!b.expiryDate || b.expiryDate >= today)
                    );
                    medBatches.sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'));
                    const fefoBatch = medBatches[0] || null;
                    const isStockAvailable = medBatches.length > 0 || (med.totalStock || med.stock || 0) > 0;
                    const isSelected = idx === searchIndex;
                    return (
                      <div
                        key={med.id || idx}
                        ref={(el) => (medicineRowRefs.current[idx] = el)}
                        onClick={() => handleSelectMedicine(med)}
                        onMouseEnter={() => setSearchIndex(idx)}
                        className={`p-3 flex items-center justify-between cursor-pointer transition-colors duration-100 ${
                          isSelected
                            ? 'bg-emerald-50/90 border-l-4 border-emerald-600'
                            : 'hover:bg-slate-50'
                        } ${!isStockAvailable ? 'opacity-60 bg-slate-50' : ''}`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-xs sm:text-sm">
                              {med.name}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.2 rounded-full border uppercase ${
                                med.scheduleCategory === 'H1'
                                  ? 'bg-amber-50 text-amber-700 border-amber-300'
                                  : med.scheduleCategory === 'Rx'
                                  ? 'bg-blue-50 text-blue-700 border-blue-300'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {med.scheduleCategory || 'OTC'}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                              <span>Rack:</span>
                              <strong className="text-slate-800">{med.storageLocation || 'A1'}</strong>
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-normal">
                            {med.genericName} • <span className="text-slate-600 font-medium">{med.manufacturer || 'Standard'}</span>
                          </div>
                          {/* Batch & Expiry FEFO Details */}
                          {fefoBatch ? (
                            <div className="text-[10px] text-emerald-700 font-mono flex items-center gap-2 mt-0.5">
                              <span className="bg-emerald-100/80 px-1.5 py-0.2 rounded border border-emerald-300 font-bold">
                                Batch: {fefoBatch.batchNumber || 'BAT-01'}
                              </span>
                              <span>Exp: {fefoBatch.expiryDate || 'N/A'}</span>
                              <span className="text-slate-400 font-sans">(FEFO Batch)</span>
                            </div>
                          ) : (
                            <div className="text-[10px] text-slate-400 font-mono italic mt-0.5">
                              No non-expired batch in stock
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-4 text-right font-mono">
                          <div>
                            <div className="font-extrabold text-slate-900 text-xs sm:text-sm">
                              ₹{Number(med.sellingPrice || med.mrp || 0).toFixed(2)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              MRP: ₹{Number(med.mrp || 0).toFixed(2)}
                            </div>
                          </div>

                          <div>
                            <span
                              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                                isStockAvailable
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-rose-50 text-rose-800 border-rose-200'
                              }`}
                            >
                              {med.totalStock || med.stock || 0} in stock
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Cart Prescription Table with Full Keyboard Navigation */}
          <div className="flex-1 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px] sticky top-0 z-10 font-mono">
                    <th className="py-2 px-3 w-10 text-center">#</th>
                    <th className="py-2 px-3 min-w-[170px]">Item & Generic Salt</th>
                    <th className="py-2 px-2 w-16 text-center">Rack</th>
                    <th className="py-2 px-3 w-24">Batch</th>
                    <th className="py-2 px-3 w-22">Expiry</th>
                    <th className="py-2 px-3 text-center w-28">Quantity</th>
                    <th className="py-2 px-3 text-right w-22">Rate (₹)</th>
                    <th className="py-2 px-2 text-right w-14">Disc %</th>
                    <th className="py-2 px-2 text-center w-12">GST</th>
                    <th className="py-2 px-3 text-right w-24">Total (₹)</th>
                    <th className="py-2 px-2 text-center w-10">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800 font-medium">
                  {cartItems.length === 0 ? (
                    <tr>
                      <td colSpan="11" className="py-16 text-center text-slate-400">
                        <div className="max-w-md mx-auto space-y-2">
                          <Receipt className="w-10 h-10 text-slate-300 mx-auto stroke-1 animate-float" />
                          <p className="font-extrabold text-slate-800 text-sm">
                            Register Ready for Prescription Entry
                          </p>
                          <p className="text-xs text-slate-500 leading-relaxed font-sans">
                            Search for medicines above or scan barcode to add to bill.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    cartItems.map((item, idx) => {
                      const isRowSelected = idx === selectedCartIndex;
                      return (
                        <tr
                          key={idx}
                          onClick={() => setSelectedCartIndex(idx)}
                          className={`transition-colors duration-100 cursor-pointer ${
                            isRowSelected
                              ? 'bg-emerald-50/70 border-l-3 border-l-emerald-600 font-semibold'
                              : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="py-2 px-3 font-mono font-bold text-center text-slate-500">
                            {isRowSelected ? (
                              <span className="text-emerald-700 font-extrabold">►{idx + 1}</span>
                            ) : (
                              idx + 1
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-bold text-slate-900 text-xs leading-snug">
                              {item.medicineName || item.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-normal truncate max-w-[240px]">
                              {item.genericName || 'Standard Formulation'}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-[11px] text-slate-600">
                            <span className="bg-slate-100/90 px-1.5 py-0.5 rounded">
                              📍{item.storageLocation || 'A1'}
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCartIndex(idx);
                                setIsBatchPickerOpen(true);
                              }}
                              className="font-mono text-xs font-bold text-emerald-800 hover:text-emerald-950 underline decoration-dotted flex items-center gap-1 transition"
                              title="Change Batch"
                            >
                              <span>{item.batchNumber || 'BAT-001'}</span>
                            </button>
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                            {item.expiryDate ? item.expiryDate.slice(0, 10) : '2027-12-31'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <div className="inline-flex items-center bg-slate-100 border border-slate-300/80 rounded-lg p-0.5 shadow-2xs">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  posSound.playClick();
                                  updateQuantity(idx, Math.max(1, item.quantity - 1));
                                }}
                                className="w-5 h-5 rounded bg-white hover:bg-slate-200 text-slate-700 flex items-center justify-center transition active:scale-95"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                ref={(el) => (qtyInputRefs.current[idx] = el)}
                                type="number"
                                min="1"
                                value={item.quantity}
                                onFocus={(e) => {
                                  setSelectedCartIndex(idx);
                                  e.target.select();
                                }}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value) || 1;
                                  updateQuantity(idx, val);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setActiveDropdown('medicine');
                                    searchInputRef.current?.focus();
                                    searchInputRef.current?.select();
                                  } else if (e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    setSelectedCartIndex((prev) => (prev + 1) % cartItems.length);
                                  } else if (e.key === 'ArrowUp') {
                                    e.preventDefault();
                                    setSelectedCartIndex((prev) => (prev - 1 + cartItems.length) % cartItems.length);
                                  }
                                }}
                                className="w-9 text-center font-mono font-bold text-xs bg-transparent focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  posSound.playClick();
                                  updateQuantity(idx, item.quantity + 1);
                                }}
                                className="w-5 h-5 rounded bg-white hover:bg-slate-200 text-slate-700 flex items-center justify-center transition active:scale-95"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 text-xs">
                            ₹{Number(item.unitPrice || 0).toFixed(2)}
                          </td>
                          <td className="py-2 px-2 text-right">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={item.discountPercent || 0}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => updateItemDiscount(idx, parseFloat(e.target.value) || 0)}
                              className="w-12 px-1 py-0.5 text-right font-mono text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-emerald-600"
                            />
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-[11px] text-slate-600">
                            {item.gstRate || 12}%
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-extrabold text-slate-900 text-xs">
                            ₹{Number(item.lineTotal || (item.quantity * item.unitPrice * (1 - (item.discountPercent || 0) / 100))).toFixed(2)}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                posSound.playWarning();
                                removeItem(idx);
                              }}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition active:scale-95"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Live Item Specifications & FEFO Intelligence Strip */}
            {activeSelectedMedicine && (
              <div className="px-3.5 py-1.5 bg-emerald-50/50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="flex items-center gap-3 overflow-hidden text-xs">
                  <span className="font-bold text-slate-900 font-sans truncate">{activeSelectedMedicine.name}</span>
                  <span className="text-slate-500 font-sans text-[11px] hidden sm:inline truncate">
                    Formula: <strong className="text-slate-800">{activeSelectedMedicine.genericName || 'Standard'}</strong>
                  </span>
                  <span className="text-slate-600 font-sans text-[11px] flex items-center gap-1">
                    <span>Rack:</span>
                    <strong className="text-slate-900 font-mono">📍{activeSelectedMedicine.storageLocation || 'A1'}</strong>
                  </span>
                  <span className="text-emerald-800 font-bold text-[10px] bg-emerald-100/90 px-2 py-0.5 rounded-full border border-emerald-300">
                    Schedule {activeSelectedMedicine.scheduleCategory || 'OTC'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsBatchPickerOpen(true)}
                    className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg font-bold text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-1 shadow-2xs transition active:scale-95"
                  >
                    <Layers className="w-3 h-3 text-emerald-600" />
                    <span>Batch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedInfoMed(activeSelectedMedicine);
                      setIsProductInfoOpen(true);
                    }}
                    className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg font-bold text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-1 shadow-2xs transition active:scale-95"
                  >
                    <Info className="w-3 h-3 text-blue-600" />
                    <span>Drug Info</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Section (Order Summary & Settlement Dock) */}
        <div className="w-76 xl:w-84 bg-white border-l border-slate-200/90 flex flex-col justify-between p-3.5 space-y-3 shadow-2xs shrink-0 overflow-y-auto">
          <div className="space-y-3 pr-0.5">
            <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-sm tracking-tight flex items-center gap-1.5">
                <span>Voucher Summary</span>
                {isPerforma && (
                  <span className="text-[10px] font-mono bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                    PERFORMA
                  </span>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setIsTaxBifurcationOpen(true)}
                className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1 transition active:scale-95"
                title="Tax Breakdown"
              >
                <span>Tax Breakdown</span>
              </button>
            </div>

            {/* Bill Discount Controller */}
            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5 font-mono text-xs shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5 font-sans text-xs">
                  <span>Bill Discount</span>
                </span>
                <div className="flex items-center gap-1">
                  <input
                    ref={discountInputRef}
                    type="number"
                    min="0"
                    max="100"
                    value={billDiscountPercent}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setBillDiscountPercent(parseFloat(e.target.value) || 0)}
                    className="w-14 px-2 py-0.5 text-right font-mono font-bold text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                  />
                  <span className="text-slate-500 font-bold text-xs">%</span>
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs">
                {[0, 5, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setBillDiscountPercent(pct)}
                    className={`flex-1 py-0.5 rounded-lg border transition-all text-xs font-bold active:scale-95 ${
                      billDiscountPercent === pct
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            {/* Financial Breakdown Table */}
            <div className="space-y-1.5 text-xs font-mono pt-0.5 text-slate-600">
              <div className="flex items-center justify-between">
                <span className="font-sans text-slate-500">Gross Subtotal:</span>
                <span className="font-bold text-slate-800">₹{subtotal.toFixed(2)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-700">
                  <span className="font-sans">Total Discount:</span>
                  <span className="font-bold">-₹{totalDiscount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="font-sans text-slate-500">Taxable Turnover:</span>
                <span>₹{taxableAmount.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-500">
                <span className="font-sans">CGST + SGST (50/50):</span>
                <span>₹{totalTax.toFixed(2)}</span>
              </div>
              {roundOff !== 0 && (
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span className="font-sans">Round-Off:</span>
                  <span>{roundOff > 0 ? `+₹${roundOff.toFixed(2)}` : `-₹${Math.abs(roundOff).toFixed(2)}`}</span>
                </div>
              )}
            </div>

            {/* High-Contrast Large Grand Total Display */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white p-3.5 rounded-2xl border border-slate-700/80 space-y-1 shadow-md">
              <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-emerald-400 block">
                NET PAYABLE AMOUNT
              </span>
              <div className="text-2xl font-black font-mono tracking-tight text-white flex items-baseline justify-between">
                <span>₹{grandTotal.toFixed(2)}</span>
                <span className="text-[11px] font-normal text-slate-300 font-sans">
                  {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
                </span>
              </div>
            </div>

            {/* Payment Method Selector Tabs */}
            <div className="space-y-1.5 font-mono">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block font-sans">
                Payment Tender
              </span>
              <div className="grid grid-cols-4 gap-1 text-xs">
                {['CASH', 'UPI', 'CARD', 'CREDIT'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      posSound.playClick();
                      setPaymentMode(mode);
                    }}
                    className={`py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center active:scale-95 ${
                      paymentMode === mode
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic UPI QR Box */}
            {paymentMode === 'UPI' && grandTotal > 0 && (
              <div className="p-2.5 bg-indigo-50/80 border border-indigo-200 rounded-xl flex items-center gap-3 animate-fade-in font-mono shadow-2xs">
                <div
                  className="w-16 h-16 bg-white p-1 rounded-xl border border-indigo-200 shrink-0 shadow-2xs flex items-center justify-center"
                  dangerouslySetInnerHTML={{ __html: upiQrSvg }}
                />
                <div className="text-xs space-y-0.5 min-w-0">
                  <span className="font-bold text-indigo-950 text-xs block font-sans truncate">Scan & Pay ₹{grandTotal.toFixed(2)}</span>
                  <span className="text-[11px] text-indigo-700 block truncate">{upiVpa}</span>
                  <span className="text-[10px] text-slate-500 font-sans block">Instant UPI QR</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Action Buttons */}
          <div className="space-y-2 pt-2 border-t border-slate-100 font-mono">
            {/* 1-Touch Cash Bill */}
            <button
              type="button"
              onClick={handleQuickCashCheckout}
              disabled={cartItems.length === 0 || loadingCheckout}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 transition-all duration-150 active:scale-98 flex items-center justify-center gap-2"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>CASH BILL & PRINT</span>
            </button>

            {/* Standard Checkout Modal Trigger */}
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                setIsCheckoutModalOpen(true);
              }}
              disabled={cartItems.length === 0 || loadingCheckout}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-xs transition-all duration-150 active:scale-98 flex items-center justify-center gap-1.5"
            >
              <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
              <span>Full Settlement Dialog</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )}

      {/* ========================================================================= */}
      {/* MODALS */}
      {/* ========================================================================= */}

      {/* 1. Batch / Expiry / MRP Picker Modal (F2) */}
      <BatchPickerModal
        isOpen={isBatchPickerOpen}
        onClose={() => setIsBatchPickerOpen(false)}
        medicine={activeSelectedMedicine}
        batches={activeMedicineBatches}
        currentBatchNumber={activeCartItem?.batchNumber}
        onSelectBatch={(newBatch) => updateBatch(selectedCartIndex, newBatch)}
      />

      {/* 2. Tax Bifurcation Modal (Alt + T) */}
      <TaxBifurcationModal
        isOpen={isTaxBifurcationOpen}
        onClose={() => setIsTaxBifurcationOpen(false)}
        cartItems={cartItems}
        subtotal={subtotal}
        taxableAmount={taxableAmount}
        cgstAmount={cgstAmount}
        sgstAmount={sgstAmount}
        totalTax={totalTax}
        grandTotal={grandTotal}
      />

      {/* 3. Product Information Modal (Ctrl + I) */}
      <ProductInfoModal
        isOpen={isProductInfoOpen}
        onClose={() => setIsProductInfoOpen(false)}
        medicine={selectedInfoMed || activeSelectedMedicine}
      />

      {/* 4. Regular Medicines Kit Modal (Alt + G / Alt + R) */}
      <RegularMedicinesModal
        isOpen={isRegularKitsOpen}
        onClose={() => setIsRegularKitsOpen(false)}
        mode={regularKitsMode}
        currentCartItems={cartItems}
        onLoadKit={handleLoadKitItems}
      />

      {/* 5. Daily Cash & Sale Summary Drawer (Ctrl + T) */}
      <DaySummaryDrawer
        isOpen={isDaySummaryOpen}
        onClose={() => setIsDaySummaryOpen(false)}
      />

      {/* 6. Current Customer Purchase Summary Modal (Ctrl + F10) */}
      <CustomerSummaryModal
        isOpen={isCustomerSummaryOpen}
        onClose={() => setIsCustomerSummaryOpen(false)}
        customer={customer}
        onAddPastItem={handleSelectMedicine}
      />

      {/* 7. Bonus Products Modal (Alt + F + U) */}
      <BonusProductsModal
        isOpen={isBonusProductsOpen}
        onClose={() => setIsBonusProductsOpen(false)}
      />

      {/* 8. Full Checkout & Settlement Modal (F5) */}
      {isCheckoutModalOpen && (
        <GlobalModalPortal>
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
            style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
            onClick={() => setIsCheckoutModalOpen(false)}
          >
            <div
              className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
              style={{
                boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="shrink-0 p-5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-2xs shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-white tracking-tight">{getWindowTitle(WINDOW_IDS.CHECKOUT_SETTLEMENT)}</h3>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">Total Payable: ₹{grandTotal.toFixed(2)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCheckoutModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4 bg-slate-50 font-mono">
                {/* Total Bill Box */}
                <div className="p-4 bg-white rounded-2xl border border-slate-200 text-center shadow-2xs">
                  <span className="text-xs text-slate-400 block uppercase font-bold font-sans">Total Bill Amount</span>
                  <span className="text-3xl font-extrabold text-slate-900 mt-1 block font-mono">₹{grandTotal.toFixed(2)}</span>
                  <span className="text-[11px] text-teal-700 italic font-sans block mt-1">
                    {convertNumberToIndianWords(grandTotal)}
                  </span>
                </div>

                {/* Payment Tender Selector */}
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                  <label className="text-xs font-bold text-slate-700 block font-sans">Payment Tender Mode</label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 text-xs">
                    {['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'SPLIT', 'CREDIT'].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          posSound.playClick();
                          setPaymentMode(mode);
                          if (mode === 'SPLIT' && !splitCashAmount) {
                            setSplitCashAmount(Math.round(grandTotal / 2).toString());
                            setSplitOnlineAmount((grandTotal - Math.round(grandTotal / 2)).toFixed(2));
                          }
                        }}
                        className={`py-1.5 rounded-xl border text-[11px] font-bold transition-all flex items-center justify-center active:scale-95 ${
                          paymentMode === mode
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {mode === 'BANK_TRANSFER' ? 'BANK' : mode}
                      </button>
                    ))}
                  </div>
                </div>

                {/* CASH Tender Inputs */}
                {paymentMode === 'CASH' && (
                  <div className="space-y-2.5 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                    <label className="text-xs font-bold text-slate-700 block font-sans">Cash Tendered by Customer</label>
                    <input
                      type="number"
                      autoFocus
                      placeholder="Enter amount received..."
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                    />
                    {changeReturn > 0 && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800 font-bold">
                        <span>Change to Return:</span>
                        <span className="text-base font-mono font-extrabold">₹{changeReturn.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* SPLIT Payment Inputs */}
                {paymentMode === 'SPLIT' && (
                  <div className="space-y-2.5 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs text-xs">
                    <span className="font-bold text-slate-800 font-sans block">Split Payment Breakdown</span>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-500 font-bold block mb-1">Cash Tender (₹):</label>
                        <input
                          type="number"
                          step="0.01"
                          value={splitCashAmount}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSplitCashAmount(val);
                            const rem = grandTotal - (parseFloat(val) || 0);
                            setSplitOnlineAmount(rem > 0 ? rem.toFixed(2) : '0');
                          }}
                          className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 font-bold block mb-1">Online Tender (₹):</label>
                        <input
                          type="number"
                          step="0.01"
                          value={splitOnlineAmount}
                          onChange={(e) => setSplitOnlineAmount(e.target.value)}
                          className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1 font-sans">
                      <span className="text-[11px] text-slate-500">Online Mode:</span>
                      {['UPI', 'CARD', 'BANK_TRANSFER'].map((om) => (
                        <button
                          key={om}
                          type="button"
                          onClick={() => setSplitOnlineMode(om)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            splitOnlineMode === om ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {om}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* CREDIT Mode Warning */}
                {paymentMode === 'CREDIT' && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 space-y-1">
                    <span className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>Credit Sale (Outstanding Receivables)</span>
                    </span>
                    <p className="text-[11px] text-rose-700">
                      Paid amount will be recorded as ₹0.00. Balance due of ₹{grandTotal.toFixed(2)} will be tracked in patient's ledger.
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs font-sans text-slate-600 pt-1">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoPrint}
                      onChange={(e) => setAutoPrint(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                    />
                    <span className="font-semibold text-slate-700">Auto-print receipt upon invoice creation</span>
                  </label>
                </div>

                {/* Method C: Two Distinct Action Buttons */}
                {billingMethod === 'method_c' ? (
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 font-sans">
                      <p className="font-bold">Method C New Patient Action Required:</p>
                      <p className="text-[11px] text-blue-800 mt-0.5">
                        Please select whether to register "{billPatientName || 'New Patient'}" in your permanent patient directory or create the bill only:
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Create bill for ${billPatientName || 'Walk-in'} as an unregistered bill without creating a permanent patient profile?`)) {
                            handleCompleteSale(false);
                          }
                        }}
                        disabled={loadingCheckout}
                        className="p-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white rounded-xl text-left transition shadow-xs"
                      >
                        <div className="font-extrabold text-xs flex items-center gap-1.5">
                          <Receipt className="w-4 h-4 text-amber-400" />
                          <span>Action 1: Create Bill Only</span>
                        </div>
                        <p className="text-[10px] text-slate-300 font-sans mt-0.5">
                          Saves bill as walk-in. Does not save to patient directory.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!billPatientName.trim()) {
                            alert('Please enter a patient name first.');
                            return;
                          }
                          if (window.confirm(`Register permanent patient "${billPatientName}" into Customer Management and link this invoice?`)) {
                            handleCompleteSale(true);
                          }
                        }}
                        disabled={loadingCheckout}
                        className="p-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-left transition shadow-md shadow-emerald-600/20"
                      >
                        <div className="font-extrabold text-xs flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                          <span>Action 2: Create Patient & Bill</span>
                        </div>
                        <p className="text-[10px] text-emerald-100 font-sans mt-0.5">
                          Creates patient profile in registry and links invoice.
                        </p>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsCheckoutModalOpen(false)}
                      className="w-full py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs rounded-xl transition"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="pt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setIsCheckoutModalOpen(false)}
                      className="flex-1 py-3 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl transition active:scale-95"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCompleteSale(false)}
                      disabled={loadingCheckout}
                      className="flex-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 active:scale-98"
                    >
                      <Printer className="w-4 h-4" />
                      <span>COMPLETE SALE & PRINT</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </GlobalModalPortal>
      )}

      {/* View Created Invoice Detail Modal */}
      {createdInvoiceDetailId && (
        <InvoiceDetailModal
          isOpen={!!createdInvoiceDetailId}
          onClose={() => setCreatedInvoiceDetailId(null)}
          invoiceNumber={createdInvoiceDetailId}
        />
      )}

      {/* 9. Register / Edit Customer Modal */}
      <CustomerModal
        isOpen={isNewCustomerModalOpen}
        onClose={() => {
          setIsNewCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
        customer={editingCustomer}
        doctors={doctors}
        initialName={!editingCustomer && isNaN(Number(custSearch.trim())) ? custSearch.trim() : ''}
        initialMobile={!editingCustomer && !isNaN(Number(custSearch.trim())) ? custSearch.trim() : ''}
        onSaved={(savedCust) => {
          setCustomers((prev) => {
            const idx = prev.findIndex((c) => c.id === savedCust.id);
            if (idx >= 0) {
              const updated = [...prev];
              updated[idx] = savedCust;
              return updated;
            }
            return [...prev, savedCust];
          });
          setCustomer(savedCust);
          setCustSearch('');
          if (savedCust.doctorName) {
            const matched = doctors.find((d) =>
              savedCust.doctorName.toLowerCase().includes(d.name.toLowerCase())
            );
            if (matched) setDoctor(matched);
          }
          setActiveUserToast(`Selected patient: ${savedCust.name}`);
          setTimeout(() => setActiveUserToast(''), 3000);
        }}
      />
    </div>
  );
}
