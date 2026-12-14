import {
  Users,
  IndianRupee,
  Award,
  Clock,
  Boxes,
  TrendingDown,
  Calendar,
  DollarSign,
  History,
  Building2,
  FileSpreadsheet,
  ShieldCheck,
  TrendingUp,
  RotateCcw,
  Truck,
  Package,
  BarChart3,
  CreditCard,
  AlertTriangle
} from 'lucide-react';

/**
 * Centralized Window & Report Configuration (mmenu.jsx)
 *
 * Contains two strictly separated sections:
 *   A. WINDOWS  — All application pages, windows, modals, dialogs, and forms.
 *   B. REPORTS  — All application reports, analytics views, and exportable report presets.
 *
 * Adding, renaming, enabling, or disabling any window or report here automatically
 * propagates to all application components and Access Management previews.
 */

// ============================================================================
// SECTION A: APPLICATION WINDOWS, PAGES, MODALS, DIALOGS & FORMS
// ============================================================================

export const WINDOW_IDS = {
  // Dashboard & Global
  DASHBOARD: 'win_dashboard',
  LOGIN: 'win_login',
  QUICK_MENU: 'win_quick_menu',
  AI_COPILOT: 'win_ai_copilot',
  CONTACT_BOOK: 'win_contact_book',

  // Patient Windows
  PATIENT_LIST: 'win_patient_list',
  ADD_PATIENT: 'win_add_patient',
  EDIT_PATIENT: 'win_edit_patient',
  PATIENT_DETAILS: 'win_patient_details',
  IMPORT_PATIENTS: 'win_import_patients',
  EXPORT_PATIENTS: 'win_export_patients',
  PATIENT_CATEGORIES: 'win_patient_categories',
  PATIENT_REPORTS: 'win_patient_reports',
  PATIENT_SUMMARY: 'win_patient_summary',

  // Doctor Windows
  DOCTOR_LIST: 'win_doctor_list',
  ADD_DOCTOR: 'win_add_doctor',
  EDIT_DOCTOR: 'win_edit_doctor',
  DOCTOR_DETAILS: 'win_doctor_details',
  IMPORT_DOCTORS: 'win_import_doctors',
  EXPORT_DOCTORS: 'win_export_doctors',
  DOCTOR_HISTORY: 'win_doctor_history',

  // Medicine Windows
  MEDICINE_LIST: 'win_medicine_list',
  ADD_MEDICINE: 'win_add_medicine',
  EDIT_MEDICINE: 'win_edit_medicine',
  MEDICINE_DETAILS: 'win_medicine_details',
  IMPORT_MEDICINES: 'win_import_medicines',
  EXPORT_MEDICINES: 'win_export_medicines',
  MEDICINE_CATEGORIES: 'win_medicine_categories',
  MEDICINE_REPORTS: 'win_medicine_reports',
  PRODUCT_INFO: 'win_product_info',
  BONUS_PRODUCTS: 'win_bonus_products',
  REGULAR_MEDICINES_SAVE: 'win_regular_medicines_save',
  REGULAR_MEDICINES_LOAD: 'win_regular_medicines_load',

  // Supplier Windows
  SUPPLIER_LIST: 'win_supplier_list',
  ADD_SUPPLIER: 'win_add_supplier',
  EDIT_SUPPLIER: 'win_edit_supplier',
  SUPPLIER_DETAILS: 'win_supplier_details',
  IMPORT_SUPPLIERS: 'win_import_suppliers',
  EXPORT_SUPPLIERS: 'win_export_suppliers',
  SUPPLIER_REPORTS: 'win_supplier_reports',

  // Purchase Windows
  PURCHASE_LIST: 'win_purchase_list',
  ADD_PURCHASE: 'win_add_purchase',
  EDIT_PURCHASE: 'win_edit_purchase',
  PURCHASE_DETAILS: 'win_purchase_details',
  PURCHASE_BILL: 'win_purchase_bill',
  IMPORT_PURCHASES: 'win_import_purchases',
  EXPORT_PURCHASES: 'win_export_purchases',
  PURCHASE_REPORTS: 'win_purchase_reports',

  // Billing Windows
  BILL_LIST: 'win_bill_list',
  CREATE_BILL: 'win_create_bill',
  EDIT_BILL: 'win_edit_bill',
  BILL_DETAILS: 'win_bill_details',
  PRINT_BILL: 'win_print_bill',
  HELD_BILLS: 'win_held_bills',
  DAY_SUMMARY: 'win_day_summary',
  TAX_BIFURCATION: 'win_tax_bifurcation',
  BATCH_PICKER: 'win_batch_picker',
  LINK_UNREGISTERED_BILL: 'win_link_unregistered_bill',
  CHECKOUT_SETTLEMENT: 'win_checkout_settlement',
  BILLING_REPORTS: 'win_billing_reports',

  // Payment Windows
  PAYMENT_ENTRY: 'win_payment_entry',
  PAYMENT_DETAILS: 'win_payment_details',
  PATIENT_PAYMENT_ENTRY: 'win_patient_payment_entry',
  SUPPLIER_PAYMENT_ENTRY: 'win_supplier_payment_entry',
  ACCOUNT_LEDGER: 'win_account_ledger',
  DAY_BOOK: 'win_day_book',

  // Return Windows
  SALES_RETURN_FROM_PATIENT: 'win_sales_return_from_patient',
  CREATE_SALES_RETURN: 'win_create_sales_return',
  SALES_RETURN_DETAILS: 'win_sales_return_details',
  FULL_BILL_RETURN: 'win_full_bill_return',
  PARTIAL_BILL_RETURN: 'win_partial_bill_return',
  SEPARATE_MEDICINE_RETURN: 'win_separate_medicine_return',
  RETURN_TO_SUPPLIER: 'win_return_to_supplier',
  CREATE_SUPPLIER_RETURN: 'win_create_supplier_return',
  SUPPLIER_RETURN_DETAILS: 'win_supplier_return_details',
  FULL_PURCHASE_RETURN: 'win_full_purchase_return',
  PARTIAL_PURCHASE_RETURN: 'win_partial_purchase_return',
  SEPARATE_SUPPLIER_RETURN: 'win_separate_supplier_return',

  // Inventory Windows
  STOCK_LIST: 'win_stock_list',
  STOCK_ADJUSTMENT: 'win_stock_adjustment',
  STOCK_TRANSFER: 'win_stock_transfer',
  BATCH_DETAILS: 'win_batch_details',
  EXPIRY_DETAILS: 'win_expiry_details',
  STOCK_AUDIT_TRAIL: 'win_stock_audit_trail',

  // Staff & Access Windows
  STAFF_LIST: 'win_staff_list',
  ADD_STAFF: 'win_add_staff',
  EDIT_STAFF: 'win_edit_staff',
  STAFF_DETAILS: 'win_staff_details',
  RESET_STAFF_PASSWORD: 'win_reset_staff_password',
  ROLE_MANAGEMENT: 'win_role_management',
  USER_ACCESS: 'win_user_access',
  MODULE_SWITCHBOARD: 'win_module_switchboard',
  PERMISSION_MATRIX: 'win_permission_matrix',
  FIELD_ACCESS: 'win_field_access',
  ACCESS_PREVIEW: 'win_access_preview',

  // Settings Windows
  APPLICATION_SETTINGS: 'win_application_settings',
  THEME_SETTINGS: 'win_theme_settings',
  FONT_SETTINGS: 'win_font_settings',
  SHORTCUT_SETTINGS: 'win_shortcut_settings',
  BILLING_SETTINGS: 'win_billing_settings',
  INVENTORY_SETTINGS: 'win_inventory_settings',
  SECURITY_SETTINGS: 'win_security_settings',
  BACKUP_SETTINGS: 'win_backup_settings',
  FORM_BUILDER: 'win_form_builder'
};

export const WINDOWS = [
  // ── Dashboard & Global ────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.DASHBOARD,
    name: 'Dashboard',
    subtitle: 'Real-time dispensing metrics, inventory valuation, FEFO expiry surveillance & GST compliance',
    type: 'page',
    category: 'Dashboard',
    moduleId: 'dashboard',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.LOGIN,
    name: 'Aarogyam Pharmacy POS',
    subtitle: 'Medical Billing, Inventory Valuation & Drug License Compliance',
    type: 'page',
    category: 'Authentication',
    moduleId: null,
    requiredPermission: null,
    enabled: true
  },
  {
    id: WINDOW_IDS.QUICK_MENU,
    name: 'Quick Command Palette',
    subtitle: 'Jump to menus, windows, vouchers or actions',
    type: 'modal',
    category: 'Global',
    moduleId: null,
    requiredPermission: null,
    enabled: true
  },
  {
    id: WINDOW_IDS.AI_COPILOT,
    name: 'Medical AI Copilot',
    subtitle: 'Drug interactions, generic salt substitutes & natural language billing',
    type: 'modal',
    category: 'Global',
    moduleId: 'ai_copilot',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.CONTACT_BOOK,
    name: 'General Contact Directory',
    subtitle: 'Patient & Supplier Phone Numbers and Credit Status',
    type: 'modal',
    category: 'Global',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Patient Windows ───────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.PATIENT_LIST,
    name: 'Patient List',
    subtitle: 'Manage patients, chronic profiles, credit khata & payment receipts',
    type: 'page',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.ADD_PATIENT,
    name: 'Add Patient',
    subtitle: 'Register new patient profile, clinical allergies & credit limit',
    type: 'modal',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'add',
    formCode: 'patient_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.EDIT_PATIENT,
    name: 'Edit Patient',
    subtitle: 'Update patient demographics, medical history & khata limit',
    type: 'modal',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'edit',
    formCode: 'patient_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.PATIENT_DETAILS,
    name: 'Patient Details',
    subtitle: 'Complete clinical profile, invoice ledger & payment history',
    type: 'modal',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.IMPORT_PATIENTS,
    name: 'Import Patients',
    subtitle: 'Bulk import patient directory from CSV, Excel or JSON',
    type: 'modal',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'import',
    enabled: true
  },
  {
    id: WINDOW_IDS.EXPORT_PATIENTS,
    name: 'Export Patients',
    subtitle: 'Export patient directory in CSV, Excel, PDF or JSON',
    type: 'modal',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'export',
    enabled: true
  },
  {
    id: WINDOW_IDS.PATIENT_CATEGORIES,
    name: 'Patient Categories & Loyalty Tiers',
    subtitle: 'Configure chronic tiers, default discounts & credit caps',
    type: 'modal',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'edit',
    enabled: true
  },
  {
    id: WINDOW_IDS.PATIENT_REPORTS,
    name: 'Patient & Customer Reports',
    subtitle: 'Generate accounting ledgers, pending due audits & registry summaries',
    type: 'modal',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.PATIENT_SUMMARY,
    name: 'Patient Purchase History & Past Bills',
    subtitle: 'Inspect historical dispensing items and quick-reorder medicines',
    type: 'modal',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Doctor Windows ────────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.DOCTOR_LIST,
    name: 'Doctors Directory',
    subtitle: 'Consulting & referring doctors, medical council registrations & clinics',
    type: 'page',
    category: 'Doctors',
    moduleId: 'doctors',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.ADD_DOCTOR,
    name: 'Add Doctor',
    subtitle: 'Register new prescribing doctor with registration & specialization',
    type: 'modal',
    category: 'Doctors',
    moduleId: 'doctors',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.EDIT_DOCTOR,
    name: 'Edit Doctor',
    subtitle: 'Update doctor registration, clinic details & qualifications',
    type: 'modal',
    category: 'Doctors',
    moduleId: 'doctors',
    requiredPermission: 'edit',
    enabled: true
  },
  {
    id: WINDOW_IDS.DOCTOR_DETAILS,
    name: 'Doctor Details',
    subtitle: 'Full physician profile, credentials & prescription volume',
    type: 'modal',
    category: 'Doctors',
    moduleId: 'doctors',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.IMPORT_DOCTORS,
    name: 'Import Doctors',
    subtitle: 'Preview & commit bulk doctors CSV / JSON import',
    type: 'modal',
    category: 'Doctors',
    moduleId: 'doctors',
    requiredPermission: 'import',
    enabled: true
  },
  {
    id: WINDOW_IDS.EXPORT_DOCTORS,
    name: 'Export Doctors',
    subtitle: 'Download doctors directory in CSV, JSON or PDF',
    type: 'modal',
    category: 'Doctors',
    moduleId: 'doctors',
    requiredPermission: 'export',
    enabled: true
  },
  {
    id: WINDOW_IDS.DOCTOR_HISTORY,
    name: 'Doctor Import & Export History',
    subtitle: 'Chronological audit log of batch doctor imports and exports',
    type: 'modal',
    category: 'Doctors',
    moduleId: 'doctors',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Medicine Windows ──────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.MEDICINE_LIST,
    name: 'Medicine List',
    subtitle: 'Formulation catalog, drug salts, HSN codes, schedules & batches',
    type: 'page',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.ADD_MEDICINE,
    name: 'Add Medicine',
    subtitle: 'Register new medicine formulation, salt composition & opening batch',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'add',
    formCode: 'medicine_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.EDIT_MEDICINE,
    name: 'Edit Medicine',
    subtitle: 'Modify medicine profile, GST slab, schedule & reorder level',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'edit',
    formCode: 'medicine_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.MEDICINE_DETAILS,
    name: 'Medicine Details',
    subtitle: 'Full formulation dossier, active batches, pricing & shelf location',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.IMPORT_MEDICINES,
    name: 'Import Medicines',
    subtitle: 'Bulk upload medicine master & inventory batches via CSV / Excel',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'import',
    enabled: true
  },
  {
    id: WINDOW_IDS.EXPORT_MEDICINES,
    name: 'Export Medicines',
    subtitle: 'Export medicine master & batch valuations to PDF, Excel or CSV',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'export',
    enabled: true
  },
  {
    id: WINDOW_IDS.MEDICINE_CATEGORIES,
    name: 'Medicine Categories Manager',
    subtitle: 'Manage therapeutic classes & medicine category tags',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'edit',
    enabled: true
  },
  {
    id: WINDOW_IDS.MEDICINE_REPORTS,
    name: 'Pharmacy Inventory & Stock Reports',
    subtitle: 'Official clinical & stock valuation reports ready for download',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.PRODUCT_INFO,
    name: 'Product Formulation Information',
    subtitle: 'View drug composition, generic substitutes & shelf stock batches',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'medicines',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.BONUS_PRODUCTS,
    name: 'Active Bonus Schemes & Free Goods',
    subtitle: 'Apply promotional free-goods schemes to active billing lines',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.REGULAR_MEDICINES_SAVE,
    name: 'Save Regular Medicine Bundle',
    subtitle: 'Save current prescription cart as a reusable quick-dispense kit',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'billing',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.REGULAR_MEDICINES_LOAD,
    name: 'Load Regular Medicine Bundle',
    subtitle: 'Load saved chronic/regular medicine kits directly into POS bill',
    type: 'modal',
    category: 'Medicines',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Supplier Windows ──────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.SUPPLIER_LIST,
    name: 'Supplier List',
    subtitle: 'Distributors, stockists, drug license verification & payable ledgers',
    type: 'page',
    category: 'Suppliers',
    moduleId: 'suppliers',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.ADD_SUPPLIER,
    name: 'Add Supplier',
    subtitle: 'Register new pharmaceutical distributor or wholesale vendor',
    type: 'modal',
    category: 'Suppliers',
    moduleId: 'suppliers',
    requiredPermission: 'add',
    formCode: 'supplier_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.EDIT_SUPPLIER,
    name: 'Edit Supplier',
    subtitle: 'Update supplier license, GSTIN, credit terms & bank details',
    type: 'modal',
    category: 'Suppliers',
    moduleId: 'suppliers',
    requiredPermission: 'edit',
    formCode: 'supplier_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.SUPPLIER_DETAILS,
    name: 'Supplier Details',
    subtitle: 'Complete distributor profile, purchase bills & running ledger',
    type: 'modal',
    category: 'Suppliers',
    moduleId: 'suppliers',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.IMPORT_SUPPLIERS,
    name: 'Import Suppliers',
    subtitle: 'Bulk import wholesale distributors from CSV, Excel or JSON',
    type: 'modal',
    category: 'Suppliers',
    moduleId: 'suppliers',
    requiredPermission: 'import',
    enabled: true
  },
  {
    id: WINDOW_IDS.EXPORT_SUPPLIERS,
    name: 'Export Suppliers',
    subtitle: 'Export distributor directory in CSV, Excel, PDF or JSON',
    type: 'modal',
    category: 'Suppliers',
    moduleId: 'suppliers',
    requiredPermission: 'export',
    enabled: true
  },
  {
    id: WINDOW_IDS.SUPPLIER_REPORTS,
    name: 'Supplier & Vendor Reports',
    subtitle: 'Accounts payable audits, vendor rosters & reconciliation ledgers',
    type: 'modal',
    category: 'Suppliers',
    moduleId: 'suppliers',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Purchase Windows ──────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.PURCHASE_LIST,
    name: 'Purchase List',
    subtitle: 'Inward GRN bills, distributor invoices & payable tracking',
    type: 'page',
    category: 'Purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.ADD_PURCHASE,
    name: 'Add Purchase',
    subtitle: 'Create inward purchase entry (GRN) with batch & expiry intake',
    type: 'modal',
    category: 'Purchases',
    moduleId: 'purchases',
    requiredPermission: 'add',
    formCode: 'purchase_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.EDIT_PURCHASE,
    name: 'Edit Purchase',
    subtitle: 'Update inward purchase bill quantities, rates & tax details',
    type: 'modal',
    category: 'Purchases',
    moduleId: 'purchases',
    requiredPermission: 'edit',
    formCode: 'purchase_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.PURCHASE_DETAILS,
    name: 'Purchase Details',
    subtitle: 'Inspect inward purchase line items, attached invoices & settlements',
    type: 'modal',
    category: 'Purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.PURCHASE_BILL,
    name: 'Purchase Bill',
    subtitle: 'Distributor purchase bill voucher & GST input tax credit summary',
    type: 'modal',
    category: 'Purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.IMPORT_PURCHASES,
    name: 'Import Purchases',
    subtitle: 'Bulk import distributor purchase bills & stock inward via file',
    type: 'modal',
    category: 'Purchases',
    moduleId: 'purchases',
    requiredPermission: 'import',
    enabled: true
  },
  {
    id: WINDOW_IDS.EXPORT_PURCHASES,
    name: 'Export Purchases',
    subtitle: 'Export inward purchase register to Excel, PDF, CSV or JSON',
    type: 'modal',
    category: 'Purchases',
    moduleId: 'purchases',
    requiredPermission: 'export',
    enabled: true
  },
  {
    id: WINDOW_IDS.PURCHASE_REPORTS,
    name: 'Purchase & Procurement Audit Reports',
    subtitle: 'Official GST purchase registers, payable schedules & ITC reports',
    type: 'modal',
    category: 'Purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Billing Windows ───────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.BILL_LIST,
    name: 'Bill List',
    subtitle: 'Historical invoices, payment collection & return initiation',
    type: 'view',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.CREATE_BILL,
    name: 'Create Bill',
    subtitle: 'POS billing counter, FEFO dispensing, discounts & GST checkout',
    type: 'page',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'add',
    formCode: 'billing_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.EDIT_BILL,
    name: 'Edit Bill',
    subtitle: 'Modify draft/held bill items, discounts & patient details',
    type: 'view',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'edit',
    enabled: true
  },
  {
    id: WINDOW_IDS.BILL_DETAILS,
    name: 'Bill Details',
    subtitle: 'Inspect dispensed medicines, GST breakdown & payment history',
    type: 'modal',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.PRINT_BILL,
    name: 'Print Bill',
    subtitle: 'Thermal 80mm / A4 GST tax invoice print preview',
    type: 'modal',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'print',
    enabled: true
  },
  {
    id: WINDOW_IDS.HELD_BILLS,
    name: 'Suspended / Held Bills',
    subtitle: 'Park & recall active draft counter bills',
    type: 'drawer',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.DAY_SUMMARY,
    name: 'Day-End Cash Summary',
    subtitle: 'Closing register reconciliation across Cash, UPI & Card',
    type: 'drawer',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.TAX_BIFURCATION,
    name: 'GST Tax Bifurcation',
    subtitle: 'Slab-wise taxable value, CGST & SGST breakdown for current bill',
    type: 'modal',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.BATCH_PICKER,
    name: 'Select Batch / Expiry / MRP',
    subtitle: 'Choose active shelf batch prioritized by FEFO expiry order',
    type: 'modal',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.LINK_UNREGISTERED_BILL,
    name: 'Link Unregistered Bill to Patient',
    subtitle: 'Retroactively attach a walk-in invoice to a registered patient',
    type: 'modal',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'edit',
    enabled: true
  },
  {
    id: WINDOW_IDS.CHECKOUT_SETTLEMENT,
    name: 'Checkout & Settlement',
    subtitle: 'Select payment tender (Cash / UPI / Card / Credit) and finalize invoice',
    type: 'modal',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.BILLING_REPORTS,
    name: 'Billing Reports & Invoicing Analytics',
    subtitle: 'Real-time sales, tax, payment & dispensing summaries',
    type: 'view',
    category: 'Billing',
    moduleId: 'billing',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Payment Windows ───────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.PAYMENT_ENTRY,
    name: 'Payment Entry',
    subtitle: 'Record patient khata receipts and distributor bill disbursements',
    type: 'page',
    category: 'Payments',
    moduleId: 'payments',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.PAYMENT_DETAILS,
    name: 'Payment Details',
    subtitle: 'View outstanding receivables, supplier payables & cash register ledger',
    type: 'page',
    category: 'Payments',
    moduleId: 'payments',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.PATIENT_PAYMENT_ENTRY,
    name: 'Patient Payment Entry',
    subtitle: 'Settle patient outstanding khata balance via Cash / UPI / Card',
    type: 'modal',
    category: 'Payments',
    moduleId: 'payments',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.SUPPLIER_PAYMENT_ENTRY,
    name: 'Supplier Payment Entry',
    subtitle: 'Disburse payment to wholesale distributor against purchase bills',
    type: 'modal',
    category: 'Payments',
    moduleId: 'payments',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.ACCOUNT_LEDGER,
    name: 'Party Outstanding & Due Ledger',
    subtitle: 'Receivables from patients & payables to stockists',
    type: 'modal',
    category: 'Payments',
    moduleId: 'accounts',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.DAY_BOOK,
    name: 'Day Book & Cash Drawer Status',
    subtitle: 'Daily sales receipts vs inward procurement & realized tender modes',
    type: 'modal',
    category: 'Payments',
    moduleId: 'accounts',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Return Windows ────────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.SALES_RETURN_FROM_PATIENT,
    name: 'Sales Return from Patient',
    subtitle: 'Patient medicine returns, credit notes & refund reconciliation',
    type: 'page',
    category: 'Returns',
    moduleId: 'patient_returns',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.CREATE_SALES_RETURN,
    name: 'Create Sales Return',
    subtitle: 'Create patient medicine return & credit note voucher',
    type: 'modal',
    category: 'Returns',
    moduleId: 'patient_returns',
    requiredPermission: 'add',
    formCode: 'sales_return_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.SALES_RETURN_DETAILS,
    name: 'Sales Return Details',
    subtitle: 'Inspect returned medicines, quality condition & refund ledger',
    type: 'modal',
    category: 'Returns',
    moduleId: 'patient_returns',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.FULL_BILL_RETURN,
    name: 'Full Original Bill Return',
    subtitle: 'Return all items from an original patient tax invoice',
    type: 'modal',
    category: 'Returns',
    moduleId: 'patient_returns',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.PARTIAL_BILL_RETURN,
    name: 'Return Selected Medicines (Partial Bill)',
    subtitle: 'Select specific dispensed lines and quantities to return',
    type: 'modal',
    category: 'Returns',
    moduleId: 'patient_returns',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.SEPARATE_MEDICINE_RETURN,
    name: 'Separate Medicine Return (Without Original Bill)',
    subtitle: 'Process standalone patient medicine return with inspection check',
    type: 'modal',
    category: 'Returns',
    moduleId: 'patient_returns',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.RETURN_TO_SUPPLIER,
    name: 'Return to Supplier',
    subtitle: 'Vendor debit notes, batch recalls & expired stock return ledger',
    type: 'page',
    category: 'Returns',
    moduleId: 'supplier_returns',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.CREATE_SUPPLIER_RETURN,
    name: 'Create Supplier Return',
    subtitle: 'Create purchase return / vendor debit note voucher',
    type: 'modal',
    category: 'Returns',
    moduleId: 'supplier_returns',
    requiredPermission: 'add',
    formCode: 'purchase_return_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.SUPPLIER_RETURN_DETAILS,
    name: 'Supplier Return Details',
    subtitle: 'Inspect returned distributor batches & debit note settlement',
    type: 'modal',
    category: 'Returns',
    moduleId: 'supplier_returns',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.FULL_PURCHASE_RETURN,
    name: 'Full Purchase Bill Return',
    subtitle: 'Return all items against an original distributor GRN invoice',
    type: 'modal',
    category: 'Returns',
    moduleId: 'supplier_returns',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.PARTIAL_PURCHASE_RETURN,
    name: 'Partial Purchase Bill Return',
    subtitle: 'Select specific purchase batch quantities to return to supplier',
    type: 'modal',
    category: 'Returns',
    moduleId: 'supplier_returns',
    requiredPermission: 'add',
    enabled: true
  },
  {
    id: WINDOW_IDS.SEPARATE_SUPPLIER_RETURN,
    name: 'Separate Supplier Medicine Return',
    subtitle: 'Return damaged or expired batch stock to vendor without original GRN',
    type: 'modal',
    category: 'Returns',
    moduleId: 'supplier_returns',
    requiredPermission: 'add',
    enabled: true
  },

  // ── Inventory Windows ─────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.STOCK_LIST,
    name: 'Stock List',
    subtitle: 'Live stock balances, retail & cost asset valuation across batches',
    type: 'page',
    category: 'Inventory',
    moduleId: 'inventory',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.STOCK_ADJUSTMENT,
    name: 'Stock Adjustment',
    subtitle: 'Reconcile physical stock counts, damage write-offs & opening adjustments',
    type: 'modal',
    category: 'Inventory',
    moduleId: 'inventory',
    requiredPermission: 'edit',
    enabled: true
  },
  {
    id: WINDOW_IDS.STOCK_TRANSFER,
    name: 'Stock Transfer',
    subtitle: 'Transfer medicine batch quantities across rack locations or stores',
    type: 'view',
    category: 'Inventory',
    moduleId: 'inventory',
    requiredPermission: 'edit',
    enabled: true
  },
  {
    id: WINDOW_IDS.BATCH_DETAILS,
    name: 'Batch Details',
    subtitle: 'Batch numbers, purchase prices, MRP, shelf locations & quantities',
    type: 'view',
    category: 'Inventory',
    moduleId: 'inventory',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.EXPIRY_DETAILS,
    name: 'Expiry Details',
    subtitle: 'FEFO near-expiry surveillance across 30/60/90-day horizons',
    type: 'view',
    category: 'Inventory',
    moduleId: 'expiry',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.STOCK_AUDIT_TRAIL,
    name: 'Double-Entry Stock Audit Trail',
    subtitle: 'Chronological ledger of sales deductions, inward GRNs & adjustments',
    type: 'view',
    category: 'Inventory',
    moduleId: 'inventory',
    requiredPermission: 'view',
    enabled: true
  },

  // ── Staff & Access Windows ────────────────────────────────────────────────
  {
    id: WINDOW_IDS.STAFF_LIST,
    name: 'Staff List',
    subtitle: 'Employee directory, terminal accounts, roles & status management',
    type: 'page',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.ADD_STAFF,
    name: 'Add Staff',
    subtitle: 'Register new staff member with role assignment & credentials',
    type: 'modal',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'add',
    formCode: 'staff_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.EDIT_STAFF,
    name: 'Edit Staff',
    subtitle: 'Update staff profile, employment details & assigned role',
    type: 'modal',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'edit',
    formCode: 'staff_form',
    enabled: true
  },
  {
    id: WINDOW_IDS.STAFF_DETAILS,
    name: 'Staff Profile & Activity',
    subtitle: 'View staff permissions, overrides & terminal login history',
    type: 'modal',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.RESET_STAFF_PASSWORD,
    name: 'Reset Staff Password',
    subtitle: 'Securely reset terminal login credentials for a staff member',
    type: 'modal',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'edit',
    enabled: true
  },
  {
    id: WINDOW_IDS.ROLE_MANAGEMENT,
    name: 'Role Management',
    subtitle: 'Create, duplicate, edit & manage RBAC role definitions',
    type: 'view',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'manage_settings',
    enabled: true
  },
  {
    id: WINDOW_IDS.USER_ACCESS,
    name: 'User Access',
    subtitle: 'Individual staff overrides, module ON/OFF, feature & field security',
    type: 'page',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'manage_settings',
    enabled: true
  },
  {
    id: WINDOW_IDS.MODULE_SWITCHBOARD,
    name: 'Module Activation Switchboard',
    subtitle: 'Globally turn application modules ON or OFF with dependency validation',
    type: 'view',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'manage_settings',
    enabled: true
  },
  {
    id: WINDOW_IDS.PERMISSION_MATRIX,
    name: 'Feature-Level Permission Matrix',
    subtitle: 'Configure role permissions across View, Add, Edit, Delete, Print, Export & Import',
    type: 'view',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'manage_settings',
    enabled: true
  },
  {
    id: WINDOW_IDS.FIELD_ACCESS,
    name: 'Field-Level Access & Data Security',
    subtitle: 'Control field visibility, read-only state & masking per role',
    type: 'view',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'manage_settings',
    enabled: true
  },
  {
    id: WINDOW_IDS.ACCESS_PREVIEW,
    name: 'Effective Access Preview & Audit',
    subtitle: 'Inspect effective menu, window, report & module access for any role or staff',
    type: 'view',
    category: 'Staff & Access',
    moduleId: 'users',
    requiredPermission: 'manage_settings',
    enabled: true
  },

  // ── Settings Windows ──────────────────────────────────────────────────────
  {
    id: WINDOW_IDS.APPLICATION_SETTINGS,
    name: 'Application Settings',
    subtitle: 'Store identity, regulatory drug licenses, GSTIN & regional settings',
    type: 'page',
    category: 'Settings',
    moduleId: 'settings',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.THEME_SETTINGS,
    name: 'Theme Settings',
    subtitle: 'Official medical themes, 24 color shades, custom palettes & dark mode',
    type: 'page',
    category: 'Settings',
    moduleId: 'appearance',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.FONT_SETTINGS,
    name: 'Font Settings',
    subtitle: 'Base font scale, typography family, headings & dialog text sizing',
    type: 'page',
    category: 'Settings',
    moduleId: 'appearance',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.SHORTCUT_SETTINGS,
    name: 'Shortcut Settings',
    subtitle: 'Keyboard shortcuts cheatsheet & custom hotkey bindings',
    type: 'modal',
    category: 'Settings',
    moduleId: 'settings',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.BILLING_SETTINGS,
    name: 'Billing & Invoice Settings',
    subtitle: 'Invoice numbering, tax rules, credit limits & thermal printer setup',
    type: 'view',
    category: 'Settings',
    moduleId: 'settings',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.INVENTORY_SETTINGS,
    name: 'Medicine & Inventory Settings',
    subtitle: 'Low stock thresholds, expiry alerts & FEFO/FIFO dispensing rules',
    type: 'view',
    category: 'Settings',
    moduleId: 'settings',
    requiredPermission: 'view',
    enabled: true
  },
  {
    id: WINDOW_IDS.SECURITY_SETTINGS,
    name: 'Application Security Policies',
    subtitle: 'Session inactivity timeout, password complexity & login lockout rules',
    type: 'view',
    category: 'Settings',
    moduleId: 'settings',
    requiredPermission: 'manage_settings',
    enabled: true
  },
  {
    id: WINDOW_IDS.BACKUP_SETTINGS,
    name: 'Backup & Restore',
    subtitle: 'Automated local snapshots, JSON database backups & safe restoration',
    type: 'view',
    category: 'Settings',
    moduleId: 'backup',
    requiredPermission: 'manage_settings',
    enabled: true
  },
  {
    id: WINDOW_IDS.FORM_BUILDER,
    name: 'Dynamic Form Editor & Layout Manager',
    subtitle: 'Add, rename, reorder & customize sections and fields across forms',
    type: 'view',
    category: 'Settings',
    moduleId: 'settings',
    requiredPermission: 'manage_settings',
    enabled: true
  }
];

// ============================================================================
// SECTION B: REPORT CONFIGURATION
// ============================================================================

export const REPORT_IDS = {
  // Primary Core Reports
  PATIENT_REPORT: 'rep_patient',
  MEDICINE_REPORT: 'rep_medicine',
  STOCK_REPORT: 'rep_stock',
  LOW_STOCK_REPORT: 'rep_low_stock',
  EXPIRY_REPORT: 'rep_expiry',
  SUPPLIER_REPORT: 'rep_supplier',
  PURCHASE_REPORT: 'rep_purchase',
  SALES_REPORT: 'rep_sales',
  PAYMENT_REPORT: 'rep_payment',
  SALES_RETURN_REPORT: 'rep_sales_return',
  SUPPLIER_RETURN_REPORT: 'rep_supplier_return',
  PROFIT_AND_LOSS_REPORT: 'rep_profit_loss',
  DAILY_SALES_REPORT: 'rep_daily_sales',
  MONTHLY_SALES_REPORT: 'rep_monthly_sales',
  OUTSTANDING_PAYMENT_REPORT: 'rep_outstanding_payment',
  PURCHASE_SUMMARY_REPORT: 'rep_purchase_summary',
  MEDICINE_MOVEMENT_REPORT: 'rep_medicine_movement',
  BATCH_WISE_STOCK_REPORT: 'rep_batch_wise_stock',

  // Specialized Sub-Reports & Statutory Analytics
  GST_TAX_REPORT: 'rep_gst_tax',
  TOP_VELOCITY_REPORT: 'rep_top_velocity',
  WEEKLY_SALES_REPORT: 'rep_weekly_sales',
  PATIENT_WISE_SALES_REPORT: 'rep_patient_wise_sales',
  WALK_IN_SALES_REPORT: 'rep_walk_in_sales',
  MEDICINE_WISE_SALES_REPORT: 'rep_medicine_wise_sales',
  CANCELLED_BILLS_REPORT: 'rep_cancelled_bills',
  PATIENT_DUES_REPORT: 'rep_patient_dues',
  PATIENT_CLINICAL_REPORT: 'rep_patient_clinical',
  PATIENT_INACTIVE_REPORT: 'rep_patient_inactive',
  SUPPLIER_DUES_REPORT: 'rep_supplier_dues',
  SUPPLIER_INACTIVE_REPORT: 'rep_supplier_inactive',
  PURCHASE_OVERDUE_REPORT: 'rep_purchase_overdue',
  PURCHASE_ITC_REPORT: 'rep_purchase_itc'
};

export const REPORTS = [
  {
    id: REPORT_IDS.PATIENT_REPORT,
    name: 'Patient Report',
    description: 'Complete registered patients roster with contact info, categories and account status',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true,
    icon: Users,
    color: 'blue',
    formats: ['xlsx', 'csv', 'pdf'],
    exportBaseUrl: '/api/customers/export',
    customerReportKey: 'full',
    inCustomerModal: true
  },
  {
    id: REPORT_IDS.MEDICINE_REPORT,
    name: 'Medicine Report',
    description: 'All catalogued medicines, stock on hand, purchase value and retail MRP valuation',
    category: 'Medicines & Inventory',
    moduleId: 'medicines',
    requiredPermission: 'view',
    enabled: true,
    icon: Boxes,
    color: 'blue',
    formats: ['pdf', 'xlsx', 'csv'],
    exportBaseUrl: '/api/medicines/reports/inventory',
    medicineReportKey: 'inventory',
    inMedicineModal: true
  },
  {
    id: REPORT_IDS.STOCK_REPORT,
    name: 'Stock Report',
    description: 'Detailed cost price vs. retail realization and projected gross pharmacy stock value',
    category: 'Medicines & Inventory',
    moduleId: 'inventory',
    requiredPermission: 'view',
    enabled: true,
    icon: DollarSign,
    color: 'emerald',
    formats: ['pdf', 'xlsx', 'csv'],
    exportBaseUrl: '/api/medicines/reports/valuation',
    medicineReportKey: 'valuation',
    inMedicineModal: true
  },
  {
    id: REPORT_IDS.LOW_STOCK_REPORT,
    name: 'Low Stock Report',
    description: 'Medicines below minimum reorder threshold requiring immediate procurement',
    category: 'Medicines & Inventory',
    moduleId: 'inventory',
    requiredPermission: 'view',
    enabled: true,
    icon: TrendingDown,
    color: 'amber',
    formats: ['pdf', 'xlsx', 'csv'],
    exportBaseUrl: '/api/medicines/reports/low-stock',
    medicineReportKey: 'low-stock',
    inMedicineModal: true
  },
  {
    id: REPORT_IDS.EXPIRY_REPORT,
    name: 'Expiry Report',
    description: 'Batch-wise expiry tracking across 30, 60 and 90-day warning horizons',
    category: 'Medicines & Inventory',
    moduleId: 'expiry',
    requiredPermission: 'view',
    enabled: true,
    icon: Calendar,
    color: 'rose',
    formats: ['pdf', 'xlsx', 'csv'],
    exportBaseUrl: '/api/medicines/reports/expiry',
    medicineReportKey: 'expiry',
    inMedicineModal: true
  },
  {
    id: REPORT_IDS.SUPPLIER_REPORT,
    name: 'Supplier Report',
    description: 'All registered distributors with contact persons, phones, GSTINs and drug licenses',
    category: 'Suppliers & Purchases',
    moduleId: 'suppliers',
    requiredPermission: 'view',
    enabled: true,
    icon: Building2,
    color: 'blue',
    formats: ['xlsx', 'csv', 'pdf'],
    exportBaseUrl: '/api/suppliers/export',
    supplierReportKey: 'full',
    inSupplierModal: true
  },
  {
    id: REPORT_IDS.PURCHASE_REPORT,
    name: 'Purchase Report',
    description: 'Comprehensive chronological listing of purchase bills with taxable values and GST totals',
    category: 'Suppliers & Purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    enabled: true,
    icon: FileSpreadsheet,
    color: 'purple',
    formats: ['xlsx', 'pdf', 'csv'],
    exportBaseUrl: '/api/purchases/export',
    purchaseReportKey: 'all',
    inPurchaseModal: true
  },
  {
    id: REPORT_IDS.SALES_REPORT,
    name: 'Sales Report',
    description: 'Date-wise sales trend, tax collection and invoice transaction ledger',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: TrendingUp,
    color: 'teal',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'date_wise',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.PAYMENT_REPORT,
    name: 'Payment Report',
    description: 'Realized tender breakdown across Cash, UPI QR, Card and Credit collections',
    category: 'Finance & Payments',
    moduleId: 'payments',
    requiredPermission: 'view',
    enabled: true,
    icon: CreditCard,
    color: 'emerald',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'payment_mode',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.SALES_RETURN_REPORT,
    name: 'Sales Return Report',
    description: 'Patient sales returns, credit notes issued and refund reconciliation report',
    category: 'Returns',
    moduleId: 'patient_returns',
    requiredPermission: 'view',
    enabled: true,
    icon: RotateCcw,
    color: 'orange',
    formats: ['pdf', 'csv', 'xlsx'],
    exportBaseUrl: '/api/sales-returns/export',
    billingCategory: 'returns',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.SUPPLIER_RETURN_REPORT,
    name: 'Supplier Return Report',
    description: 'Supplier debit notes, batch recalls and damaged/expired vendor returns',
    category: 'Returns',
    moduleId: 'supplier_returns',
    requiredPermission: 'view',
    enabled: true,
    icon: Truck,
    color: 'rose',
    formats: ['pdf', 'csv', 'xlsx'],
    exportBaseUrl: '/api/purchase-returns/export'
  },
  {
    id: REPORT_IDS.PROFIT_AND_LOSS_REPORT,
    name: 'Profit and Loss Report',
    description: 'Net sales revenue, cost of goods sold, returns and gross margin profit analysis',
    category: 'Finance & Payments',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: BarChart3,
    color: 'emerald',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'net_sales',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.DAILY_SALES_REPORT,
    name: 'Daily Sales Report',
    description: 'Daily counter turnover, bill counts, discounts and realized payments',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: TrendingUp,
    color: 'teal',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'daily',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.MONTHLY_SALES_REPORT,
    name: 'Monthly Sales Report',
    description: 'Month-over-month pharmacy billing revenue and invoice volume summary',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: Calendar,
    color: 'indigo',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'monthly',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.OUTSTANDING_PAYMENT_REPORT,
    name: 'Outstanding Payment Report',
    description: 'Pending credit/udhaar receivables from patients and unpaid invoice aging',
    category: 'Finance & Payments',
    moduleId: 'payments',
    requiredPermission: 'view',
    enabled: true,
    icon: IndianRupee,
    color: 'amber',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'outstanding',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.PURCHASE_SUMMARY_REPORT,
    name: 'Purchase Summary Report',
    description: 'Aggregated inward procurement totals, GST input credits and supplier-wise volume',
    category: 'Suppliers & Purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    enabled: true,
    icon: Truck,
    color: 'indigo',
    formats: ['xlsx', 'pdf', 'csv'],
    exportBaseUrl: '/api/purchases/export',
    purchaseReportKey: 'all'
  },
  {
    id: REPORT_IDS.MEDICINE_MOVEMENT_REPORT,
    name: 'Medicine Movement Report',
    description: 'Complete log of sales deductions, inward purchases and inventory corrections',
    category: 'Medicines & Inventory',
    moduleId: 'inventory',
    requiredPermission: 'view',
    enabled: true,
    icon: History,
    color: 'indigo',
    formats: ['pdf', 'xlsx', 'csv'],
    exportBaseUrl: '/api/medicines/reports/movement',
    medicineReportKey: 'movement',
    inMedicineModal: true
  },
  {
    id: REPORT_IDS.BATCH_WISE_STOCK_REPORT,
    name: 'Batch-wise Stock Report',
    description: 'Granular batch numbers, shelf racks, expiry dates and remaining units on hand',
    category: 'Medicines & Inventory',
    moduleId: 'inventory',
    requiredPermission: 'view',
    enabled: true,
    icon: Package,
    color: 'blue',
    formats: ['pdf', 'xlsx', 'csv'],
    exportBaseUrl: '/api/medicines/reports/inventory'
  },

  // ── Additional Statutory & Module Reports ─────────────────────────────────
  {
    id: REPORT_IDS.GST_TAX_REPORT,
    name: 'GST & Tax Report (GSTR-1)',
    description: 'CGST & SGST grouped by 0%, 5%, 12% and 18% statutory tariff slabs',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: ShieldCheck,
    color: 'emerald',
    formats: ['pdf', 'csv']
  },
  {
    id: REPORT_IDS.TOP_VELOCITY_REPORT,
    name: 'Top Velocity Medicines Report',
    description: 'Fast-moving medicines ranked by prescription volume and revenue generation',
    category: 'Medicines & Inventory',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: TrendingUp,
    color: 'teal',
    formats: ['pdf', 'csv']
  },
  {
    id: REPORT_IDS.WEEKLY_SALES_REPORT,
    name: 'Weekly Sales Report',
    description: 'Weekly sales velocity and payment collections across billing counter',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: Calendar,
    color: 'teal',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'weekly',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.PATIENT_WISE_SALES_REPORT,
    name: 'Patient-wise Sales Report',
    description: 'Registered customer billing summary and purchase frequency',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: Users,
    color: 'violet',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'patient_wise',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.WALK_IN_SALES_REPORT,
    name: 'Walk-in / Counter Sales Report',
    description: 'Direct over-the-counter walk-in sales invoices and cash receipts',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: TrendingUp,
    color: 'emerald',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'walk_in',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.MEDICINE_WISE_SALES_REPORT,
    name: 'Medicine-wise Sales Report',
    description: 'Dispensed quantities and revenue grouped by medicine formulation',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: Boxes,
    color: 'sky',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'medicine_wise',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.CANCELLED_BILLS_REPORT,
    name: 'Cancelled Bills Report',
    description: 'Audit listing of voided or reverted sales invoices',
    category: 'Sales & Billing',
    moduleId: 'reports',
    requiredPermission: 'view',
    enabled: true,
    icon: AlertTriangle,
    color: 'rose',
    formats: ['pdf', 'csv', 'xlsx'],
    billingCategory: 'cancelled',
    inBillingReports: true
  },
  {
    id: REPORT_IDS.PATIENT_DUES_REPORT,
    name: 'Outstanding Dues & Udhaar Ledger Report',
    description: 'Audit list of patients with pending balances, credit limits and phone numbers',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true,
    icon: IndianRupee,
    color: 'rose',
    formats: ['xlsx', 'csv', 'pdf'],
    exportBaseUrl: '/api/customers/export',
    customerReportKey: 'due',
    inCustomerModal: true
  },
  {
    id: REPORT_IDS.PATIENT_CLINICAL_REPORT,
    name: 'Clinical Summary & Chronic Patients List',
    description: 'Patients with documented allergies, chronic conditions and preferred doctors',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true,
    icon: Award,
    color: 'indigo',
    formats: ['xlsx', 'csv', 'pdf'],
    exportBaseUrl: '/api/customers/export',
    customerReportKey: 'medical',
    inCustomerModal: true
  },
  {
    id: REPORT_IDS.PATIENT_INACTIVE_REPORT,
    name: 'Dormant & Inactive Patient Accounts',
    description: 'Accounts flagged as inactive or requiring patient re-engagement outreach',
    category: 'Patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    enabled: true,
    icon: Clock,
    color: 'amber',
    formats: ['xlsx', 'csv', 'pdf'],
    exportBaseUrl: '/api/customers/export',
    customerReportKey: 'inactive',
    inCustomerModal: true
  },
  {
    id: REPORT_IDS.SUPPLIER_DUES_REPORT,
    name: 'Supplier Outstanding Payables & Dues Audit',
    description: 'Audit report of pending vendor balances, payment terms and credit limits',
    category: 'Suppliers & Purchases',
    moduleId: 'suppliers',
    requiredPermission: 'view',
    enabled: true,
    icon: IndianRupee,
    color: 'rose',
    formats: ['xlsx', 'csv', 'pdf'],
    exportBaseUrl: '/api/suppliers/export',
    supplierReportKey: 'due',
    inSupplierModal: true
  },
  {
    id: REPORT_IDS.SUPPLIER_INACTIVE_REPORT,
    name: 'Dormant & Inactive Supplier Accounts',
    description: 'Vendors flagged as inactive or blocked from purchase orders',
    category: 'Suppliers & Purchases',
    moduleId: 'suppliers',
    requiredPermission: 'view',
    enabled: true,
    icon: Clock,
    color: 'amber',
    formats: ['xlsx', 'csv', 'pdf'],
    exportBaseUrl: '/api/suppliers/export',
    supplierReportKey: 'inactive',
    inSupplierModal: true
  },
  {
    id: REPORT_IDS.PURCHASE_OVERDUE_REPORT,
    name: 'Overdue Accounts Payable Schedule',
    description: 'Vendor balances exceeding credit period with aging and pending dues',
    category: 'Suppliers & Purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    enabled: true,
    icon: IndianRupee,
    color: 'rose',
    formats: ['xlsx', 'pdf'],
    exportBaseUrl: '/api/purchases/export',
    purchaseReportKey: 'overdue',
    inPurchaseModal: true
  },
  {
    id: REPORT_IDS.PURCHASE_ITC_REPORT,
    name: 'GST Input Tax Credit (ITC) Purchase Report',
    description: 'B2B purchase register formatted for GSTR-2B reconciliation with CGST/SGST/IGST',
    category: 'Suppliers & Purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    enabled: true,
    icon: ShieldCheck,
    color: 'blue',
    formats: ['xlsx', 'pdf'],
    exportBaseUrl: '/api/purchases/export',
    purchaseReportKey: 'itc',
    inPurchaseModal: true
  }
];

// ============================================================================
// LOOKUP HELPERS (WINDOWS & REPORTS)
// ============================================================================

export function getWindowById(id) {
  return WINDOWS.find((w) => w.id === id) || null;
}

export function getWindowTitle(id, fallback = '') {
  const win = getWindowById(id);
  return win ? win.name : fallback;
}

export function getWindowSubtitle(id, fallback = '') {
  const win = getWindowById(id);
  return win ? win.subtitle : fallback;
}

export function getWindowsByCategory(category = null, { includeDisabled = false } = {}) {
  return WINDOWS.filter((w) => {
    if (!includeDisabled && w.enabled === false) return false;
    if (category && w.category !== category) return false;
    return true;
  });
}

export function getReportById(id) {
  return REPORTS.find((r) => r.id === id) || null;
}

export function getReportTitle(id, fallback = '') {
  const rep = getReportById(id);
  return rep ? rep.name : fallback;
}

export function getReportsByCategory(category = null, { includeDisabled = false } = {}) {
  return REPORTS.filter((r) => {
    if (!includeDisabled && r.enabled === false) return false;
    if (category && r.category !== category) return false;
    return true;
  });
}

export function getEnabledReports() {
  return REPORTS.filter((r) => r.enabled !== false);
}
