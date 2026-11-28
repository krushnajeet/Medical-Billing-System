/**
 * AAROGYAM PHARMACY ERP - MASTER SHORTCUT REGISTRY
 * Centralized catalog of all keyboard shortcuts across all application modules.
 * Every shortcut specifies:
 * - id: unique identifier
 * - defaultKey: canonical key sequence (normalized: 'ctrl+n', 'alt+insert', 'f2', etc.)
 * - label: short title
 * - description: detailed explanation
 * - category: grouping for documentation and help window
 * - context: 'global' | 'billing' | 'medicines' | 'customers' | 'doctors' | 'suppliers' | 'purchases' | 'returns' | 'inventory' | 'reports' | 'settings' | 'appearance' | 'modules' | 'users'
 * - moduleId: associated application module for activation/permission checks
 * - requiredAction: action required (e.g., 'view', 'add', 'edit', 'delete', 'print', 'export')
 * - allowInInput: boolean (whether key should trigger even when input element is focused, e.g., F-keys)
 * - implemented: boolean
 */

export const MASTER_SHORTCUTS = [
  // =========================================================================
  // 1. GLOBAL APPLICATION & NAVIGATION SHORTCUTS (Context: 'global')
  // =========================================================================
  {
    id: 'global.help_shortcuts',
    defaultKey: 'ctrl+/',
    label: 'Keyboard Shortcuts Help',
    description: 'Open the searchable Keyboard Shortcuts cheatsheet and customizer',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: null,
    requiredAction: null,
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.help_shortcuts_alt',
    defaultKey: '?',
    label: 'Shortcuts Help (Quick)',
    description: 'Open Keyboard Shortcuts cheatsheet when outside text input fields',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: null,
    requiredAction: null,
    allowInInput: false,
    implemented: true
  },
  {
    id: 'global.quick_menu',
    defaultKey: 'ctrl+f1',
    label: 'Quick Menu Command Palette',
    description: 'Open the universal command palette and quick action search',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: null,
    requiredAction: null,
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.quick_menu_alt',
    defaultKey: 'ctrl+k',
    label: 'Quick Command Palette (Alt)',
    description: 'Open command palette when outside text input fields',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: null,
    requiredAction: null,
    allowInInput: false,
    implemented: true
  },
  {
    id: 'global.toggle_menu',
    defaultKey: 'f1',
    label: 'Navigation Menu Bar',
    description: 'Toggle the navigation side drawer with all modules',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: null,
    requiredAction: null,
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.ai_copilot',
    defaultKey: 'ctrl+space',
    label: 'ChatGPT Medical AI Assistant',
    description: 'Launch the AI copilot for drug interactions, salts, and billing advice',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'ai_copilot',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.ai_copilot_f4',
    defaultKey: 'ctrl+alt+a',
    label: 'Toggle AI Copilot Assistant',
    description: 'Direct shortcut to open ChatGPT Medical AI assistant',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'ai_copilot',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_billing',
    defaultKey: 'f8',
    label: 'Go to Counter Sale Billing',
    description: 'Switch to the POS Sales Billing Counter workstation',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'billing',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_billing_f11',
    defaultKey: 'f11',
    label: 'Go to Billing (Alias F11)',
    description: 'Direct function key switch to POS Sales Billing workstation',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'billing',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_purchases',
    defaultKey: 'f9',
    label: 'Go to Inward Purchases (GRN)',
    description: 'Switch to Distributor Inward Purchases and Goods Receipt',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'purchases',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_returns',
    defaultKey: 'f10',
    label: 'Go to Returns & Credit Notes',
    description: 'Switch to Patient and Supplier Medicine Returns Workstation',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'patient_returns',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_inventory',
    defaultKey: 'shift+f10',
    label: 'Go to Stock & Expiry Monitor',
    description: 'Switch to Batch stock inventory and near-expiry surveillance',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'inventory',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_dashboard',
    defaultKey: 'ctrl+alt+d',
    label: 'Go to Executive Dashboard',
    description: 'Switch to Executive Dashboard telemetry and revenue charts',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'dashboard',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_medicines',
    defaultKey: 'ctrl+alt+m',
    label: 'Go to Medicines & Formulations',
    description: 'Switch to master drug catalogue and salt directory',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'medicines',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_customers',
    defaultKey: 'ctrl+alt+c',
    label: 'Go to Customers & Patients',
    description: 'Switch to Patient profiles, credit ledger, and contacts',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'customers',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_doctors',
    defaultKey: 'ctrl+alt+r',
    label: 'Go to Doctors Directory',
    description: 'Switch to Prescribing Doctors and Clinics directory',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'doctors',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_suppliers',
    defaultKey: 'ctrl+alt+s',
    label: 'Go to Distributors & Vendors',
    description: 'Switch to Pharma distributors, accounts, and vendor list',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'suppliers',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_reports',
    defaultKey: 'ctrl+alt+i',
    label: 'Go to GST & Financial Reports',
    description: 'Switch to GST tax, sales velocity, and financial reports',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'reports',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_settings',
    defaultKey: 'ctrl+alt+t',
    label: 'Go to Store Settings',
    description: 'Switch to GSTIN, Pharmacy info, and print configuration',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'system_settings',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_appearance',
    defaultKey: 'alt+a',
    label: 'Go to Appearance & Themes',
    description: 'Switch to UI theme, font scaling, and color customization',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'appearance',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'global.nav_modules',
    defaultKey: 'ctrl+shift+m',
    label: 'Go to Module & Access Management',
    description: 'Switch to Module ON/OFF switches and role permission matrix',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'system_settings',
    requiredAction: 'manage_settings',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.nav_users',
    defaultKey: 'ctrl+shift+u',
    label: 'Go to Staff & Terminal Access',
    description: 'Switch to Staff logins, terminal credentials, and role assignments',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'users',
    requiredAction: 'manage_settings',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.day_book',
    defaultKey: 'ctrl+alt+b',
    label: 'Open Day Book Summary',
    description: 'Open the daily cash drawer, sales, and expense register',
    category: 'Accounting & Finance',
    context: 'global',
    moduleId: 'accounts',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.contact_book',
    defaultKey: 'ctrl+alt+g',
    label: 'Open General Contact Directory',
    description: 'Open quick address book for patients, doctors, and dealers',
    category: 'Global & Navigation',
    context: 'global',
    moduleId: 'customers',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'global.account_ledger',
    defaultKey: 'ctrl+alt+l',
    label: 'Open Account Ledger & Outstanding',
    description: 'Open customer and supplier khata ledger with due balances',
    category: 'Accounting & Finance',
    context: 'global',
    moduleId: 'accounts',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 2. POS SALES BILLING WORKSTATION (Context: 'billing')
  // =========================================================================
  {
    id: 'billing.new_bill',
    defaultKey: 'ctrl+n',
    label: 'New Bill / Reset Cart',
    description: 'Clear current cart and start a fresh patient billing voucher',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.patient_search',
    defaultKey: 'f2',
    label: 'Search Patient / Customer',
    description: 'Focus patient search bar by name, mobile, or loyalty ID',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.medicine_search',
    defaultKey: 'f3',
    label: 'Search Medicine Catalog',
    description: 'Focus medicine search input to find and add medicines',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.change_qty',
    defaultKey: 'f4',
    label: 'Change Item Quantity',
    description: 'Focus quantity input for the selected medicine row in cart',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.apply_discount',
    defaultKey: 'f5',
    label: 'Apply Overall Bill Discount',
    description: 'Focus the total bill discount percentage input field',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.open_payment',
    defaultKey: 'f6',
    label: 'Open Payment & Settlement',
    description: 'Open full payment settlement modal (Cash, UPI, Card, Credit)',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.preview_bill',
    defaultKey: 'f7',
    label: 'Preview Bill Summary',
    description: 'Preview the bill invoice summary and tax breakdown before saving',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.save_bill',
    defaultKey: 'f8',
    label: 'Save Bill (Cash Bill)',
    description: 'Directly validate and save bill as completed cash sale',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.save_and_print',
    defaultKey: 'f9',
    label: 'Save and Print Receipt',
    description: 'Validate, save bill to database, and trigger thermal print',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'print',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.walkin_billing',
    defaultKey: 'alt+w',
    label: 'Walk-in / Cash Customer',
    description: 'Instantly select standard walk-in cash customer profile',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.add_row',
    defaultKey: 'alt+insert',
    label: 'Add Medicine Row',
    description: 'Quickly focus medicine catalog to insert another drug item',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.remove_row',
    defaultKey: 'alt+delete',
    label: 'Remove Selected Medicine Row',
    description: 'Remove the currently selected item row from the billing cart',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.batch_picker',
    defaultKey: 'ctrl+b',
    label: 'Select Batch & Expiry',
    description: 'Open batch selection modal for the active medicine in cart',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.tax_bifurcation',
    defaultKey: 'alt+t',
    label: 'View Tax Bifurcation',
    description: 'Display detailed CGST, SGST, and taxable rate breakdown',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.product_info',
    defaultKey: 'ctrl+i',
    label: 'Clinical Product Info',
    description: 'View drug salt composition, side effects, and manufacturer specs',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'medicines',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.hold_bill',
    defaultKey: 'ctrl+h',
    label: 'Hold / Suspend Current Bill',
    description: 'Save in-progress bill to temporary hold queue to serve next patient',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.recall_held',
    defaultKey: 'alt+h',
    label: 'Recall Held Bills Drawer',
    description: 'Open the suspended bills drawer to resume an earlier cart',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'billing.performa_toggle',
    defaultKey: 'ctrl+f12',
    label: 'Toggle Performa / GST Invoice',
    description: 'Toggle between Performa / Quotation estimate and Official GST Invoice',
    category: 'POS Sales Billing',
    context: 'billing',
    moduleId: 'billing',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 3. MEDICINES & DRUG MASTER (Context: 'medicines')
  // =========================================================================
  {
    id: 'medicines.search',
    defaultKey: '/',
    label: 'Search Medicines',
    description: 'Focus search bar to filter drugs by name, salt, or barcode',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'medicines',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'medicines.add_new',
    defaultKey: 'alt+n',
    label: 'Add New Medicine',
    description: 'Open form to register a new drug formulation or OTC product',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'medicines',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'medicines.edit_selected',
    defaultKey: 'alt+e',
    label: 'Edit Selected Medicine',
    description: 'Open editing modal for the selected drug in table',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'medicines',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'medicines.stock_adjust',
    defaultKey: 'alt+s',
    label: 'Stock Adjustment Entry',
    description: 'Open opening stock / manual inventory reconciliation modal',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'inventory',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'medicines.categories',
    defaultKey: 'alt+c',
    label: 'Drug Categories & Salt Master',
    description: 'Manage therapeutic categories, scheduled drug classifications',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'medicines',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'medicines.import',
    defaultKey: 'alt+i',
    label: 'Import Medicines CSV/Excel',
    description: 'Bulk import medicines and initial inventory from spreadsheet',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'medicines',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'medicines.export',
    defaultKey: 'alt+x',
    label: 'Export Medicines to CSV',
    description: 'Export complete medicines catalog and prices to CSV file',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'medicines',
    requiredAction: 'export',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'medicines.reports',
    defaultKey: 'alt+r',
    label: 'Medicine Valuation Reports',
    description: 'View medicine catalog analytics, price lists, and margin reports',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'medicines',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'medicines.refresh',
    defaultKey: 'f5',
    label: 'Refresh Medicine Catalog',
    description: 'Reload latest medicines list and batch metrics from server',
    category: 'Medicine Management',
    context: 'medicines',
    moduleId: 'medicines',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 4. CUSTOMERS & PATIENT MANAGEMENT (Context: 'customers')
  // =========================================================================
  {
    id: 'customers.search',
    defaultKey: '/',
    label: 'Search Customers',
    description: 'Focus search input for patients by name, mobile, or address',
    category: 'Customer Management',
    context: 'customers',
    moduleId: 'customers',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'customers.add_new',
    defaultKey: 'alt+n',
    label: 'Add New Patient / Customer',
    description: 'Register a new patient account with khata balance and contact',
    category: 'Customer Management',
    context: 'customers',
    moduleId: 'customers',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'customers.edit_selected',
    defaultKey: 'alt+e',
    label: 'Edit Selected Customer',
    description: 'Modify customer contact details, credit limit, or category',
    category: 'Customer Management',
    context: 'customers',
    moduleId: 'customers',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'customers.collect_payment',
    defaultKey: 'alt+p',
    label: 'Receive Customer Khata Payment',
    description: 'Open payment receipt dialog to record credit settlement from patient',
    category: 'Customer Management',
    context: 'customers',
    moduleId: 'customers',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'customers.import',
    defaultKey: 'alt+i',
    label: 'Import Customers Spreadsheet',
    description: 'Bulk import patient contacts and initial balances from CSV',
    category: 'Customer Management',
    context: 'customers',
    moduleId: 'customers',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'customers.export',
    defaultKey: 'alt+x',
    label: 'Export Customers List',
    description: 'Download customer contact list and outstanding dues to CSV',
    category: 'Customer Management',
    context: 'customers',
    moduleId: 'customers',
    requiredAction: 'export',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'customers.reports',
    defaultKey: 'alt+r',
    label: 'Customer Aging & Ledger Reports',
    description: 'View customer balance aging and khata transaction statements',
    category: 'Customer Management',
    context: 'customers',
    moduleId: 'customers',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'customers.refresh',
    defaultKey: 'f5',
    label: 'Refresh Customers',
    description: 'Reload patient list and outstanding balances from database',
    category: 'Customer Management',
    context: 'customers',
    moduleId: 'customers',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 5. DOCTORS DIRECTORY (Context: 'doctors')
  // =========================================================================
  {
    id: 'doctors.search',
    defaultKey: '/',
    label: 'Search Doctors',
    description: 'Search doctors by name, clinic, or medical council registration',
    category: 'Doctor Management',
    context: 'doctors',
    moduleId: 'doctors',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'doctors.add_new',
    defaultKey: 'alt+n',
    label: 'Add New Doctor',
    description: 'Register a new referring physician or consultant',
    category: 'Doctor Management',
    context: 'doctors',
    moduleId: 'doctors',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'doctors.edit_selected',
    defaultKey: 'alt+e',
    label: 'Edit Selected Doctor',
    description: 'Update physician registration, specialization, and phone',
    category: 'Doctor Management',
    context: 'doctors',
    moduleId: 'doctors',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'doctors.import',
    defaultKey: 'alt+i',
    label: 'Import Doctors Directory',
    description: 'Import doctor records from CSV or JSON with validation preview',
    category: 'Doctor Management',
    context: 'doctors',
    moduleId: 'doctors',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'doctors.export',
    defaultKey: 'alt+x',
    label: 'Export Doctors Dossier',
    description: 'Export doctor directory and prescription stats to CSV or PDF',
    category: 'Doctor Management',
    context: 'doctors',
    moduleId: 'doctors',
    requiredAction: 'export',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'doctors.refresh',
    defaultKey: 'f5',
    label: 'Refresh Doctors List',
    description: 'Reload doctor records from database',
    category: 'Doctor Management',
    context: 'doctors',
    moduleId: 'doctors',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 6. DISTRIBUTORS & SUPPLIER MANAGEMENT (Context: 'suppliers')
  // =========================================================================
  {
    id: 'suppliers.search',
    defaultKey: '/',
    label: 'Search Suppliers',
    description: 'Search distributors by agency name, GSTIN, or mobile number',
    category: 'Supplier Management',
    context: 'suppliers',
    moduleId: 'suppliers',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'suppliers.add_new',
    defaultKey: 'alt+n',
    label: 'Add New Supplier',
    description: 'Register a new pharmaceutical distributor / vendor profile',
    category: 'Supplier Management',
    context: 'suppliers',
    moduleId: 'suppliers',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'suppliers.edit_selected',
    defaultKey: 'alt+e',
    label: 'Edit Selected Supplier',
    description: 'Update distributor GSTIN, DL number, credit term, or contact',
    category: 'Supplier Management',
    context: 'suppliers',
    moduleId: 'suppliers',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'suppliers.make_payment',
    defaultKey: 'alt+p',
    label: 'Pay Supplier Balance',
    description: 'Open outward payment modal to settle distributor purchase invoices',
    category: 'Supplier Management',
    context: 'suppliers',
    moduleId: 'suppliers',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'suppliers.import',
    defaultKey: 'alt+i',
    label: 'Import Suppliers CSV',
    description: 'Bulk import vendor profiles from spreadsheet',
    category: 'Supplier Management',
    context: 'suppliers',
    moduleId: 'suppliers',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'suppliers.export',
    defaultKey: 'alt+x',
    label: 'Export Suppliers List',
    description: 'Download vendor contact and due balance directory to CSV',
    category: 'Supplier Management',
    context: 'suppliers',
    moduleId: 'suppliers',
    requiredAction: 'export',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'suppliers.refresh',
    defaultKey: 'f5',
    label: 'Refresh Suppliers List',
    description: 'Reload supplier list and payable ledger from database',
    category: 'Supplier Management',
    context: 'suppliers',
    moduleId: 'suppliers',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 7. INWARD PURCHASES & GRN (Context: 'purchases')
  // =========================================================================
  {
    id: 'purchases.search',
    defaultKey: '/',
    label: 'Search Purchase Invoices',
    description: 'Search purchase bills by invoice number, supplier, or date',
    category: 'Purchase Management',
    context: 'purchases',
    moduleId: 'purchases',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'purchases.new_entry',
    defaultKey: 'alt+n',
    label: 'New Purchase Entry (GRN)',
    description: 'Open Inward Purchase voucher entry dialog for distributor invoice',
    category: 'Purchase Management',
    context: 'purchases',
    moduleId: 'purchases',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'purchases.payment',
    defaultKey: 'alt+p',
    label: 'Record Purchase Payment',
    description: 'Record payment against inward purchase bill',
    category: 'Purchase Management',
    context: 'purchases',
    moduleId: 'purchases',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'purchases.import',
    defaultKey: 'alt+i',
    label: 'Import Purchase Bills',
    description: 'Import supplier electronic invoice / CSV into purchases',
    category: 'Purchase Management',
    context: 'purchases',
    moduleId: 'purchases',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'purchases.export',
    defaultKey: 'alt+x',
    label: 'Export Purchases Ledger',
    description: 'Export purchase register and input tax summary to CSV',
    category: 'Purchase Management',
    context: 'purchases',
    moduleId: 'purchases',
    requiredAction: 'export',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'purchases.reports',
    defaultKey: 'alt+r',
    label: 'Purchase Reports & GST',
    description: 'View supplier-wise purchase summaries and Input Tax Credit (ITC)',
    category: 'Purchase Management',
    context: 'purchases',
    moduleId: 'purchases',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'purchases.refresh',
    defaultKey: 'f5',
    label: 'Refresh Purchases',
    description: 'Reload inward purchase bills and supplier payables',
    category: 'Purchase Management',
    context: 'purchases',
    moduleId: 'purchases',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 8. PATIENT & SUPPLIER MEDICINE RETURNS (Context: 'returns')
  // =========================================================================
  {
    id: 'returns.full_sales_return',
    defaultKey: 'alt+1',
    label: 'Full Original Bill Return',
    description: 'Open full return voucher linked to an existing patient invoice',
    category: 'Returns & Credit Notes',
    context: 'returns',
    moduleId: 'patient_returns',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'returns.partial_sales_return',
    defaultKey: 'alt+2',
    label: 'Partial Bill Return',
    description: 'Return specific medicines and quantities from an original bill',
    category: 'Returns & Credit Notes',
    context: 'returns',
    moduleId: 'patient_returns',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'returns.separate_medicine_return',
    defaultKey: 'alt+3',
    label: 'Separate Patient Return (No Bill)',
    description: 'Process patient medicine return without selecting an original bill',
    category: 'Returns & Credit Notes',
    context: 'returns',
    moduleId: 'patient_returns',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'returns.full_purchase_return',
    defaultKey: 'alt+4',
    label: 'Full Purchase Return (Debit Note)',
    description: 'Return full purchase invoice back to distributor',
    category: 'Returns & Credit Notes',
    context: 'returns',
    moduleId: 'supplier_returns',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'returns.partial_purchase_return',
    defaultKey: 'alt+5',
    label: 'Partial Purchase Return',
    description: 'Return specific damaged or expired items to distributor',
    category: 'Returns & Credit Notes',
    context: 'returns',
    moduleId: 'supplier_returns',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'returns.separate_supplier_return',
    defaultKey: 'alt+6',
    label: 'Direct Vendor Debit Note',
    description: 'Create supplier debit note for expired or recalled stock',
    category: 'Returns & Credit Notes',
    context: 'returns',
    moduleId: 'supplier_returns',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'returns.search',
    defaultKey: '/',
    label: 'Search Return Vouchers',
    description: 'Filter return transactions by credit note #, customer, or drug',
    category: 'Returns & Credit Notes',
    context: 'returns',
    moduleId: 'patient_returns',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'returns.refresh',
    defaultKey: 'ctrl+r',
    label: 'Refresh Returns List',
    description: 'Reload return vouchers, refund balances, and restock records',
    category: 'Returns & Credit Notes',
    context: 'returns',
    moduleId: 'patient_returns',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 9. INVENTORY & EXPIRY MONITOR (Context: 'inventory')
  // =========================================================================
  {
    id: 'inventory.search',
    defaultKey: '/',
    label: 'Search Inventory Batches',
    description: 'Search stock by brand name, salt, batch number, or rack shelf',
    category: 'Inventory & Expiry',
    context: 'inventory',
    moduleId: 'inventory',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'inventory.filter_low_stock',
    defaultKey: 'alt+l',
    label: 'Filter Low Stock',
    description: 'Show only items below minimum reorder threshold',
    category: 'Inventory & Expiry',
    context: 'inventory',
    moduleId: 'inventory',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'inventory.filter_expired',
    defaultKey: 'alt+e',
    label: 'Filter Expired & Near-Expiry',
    description: 'Show expired drugs and batches expiring within next 30-90 days',
    category: 'Inventory & Expiry',
    context: 'inventory',
    moduleId: 'expiry',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'inventory.filter_all',
    defaultKey: 'alt+a',
    label: 'Show All Stock Items',
    description: 'Reset all filters to display complete store inventory',
    category: 'Inventory & Expiry',
    context: 'inventory',
    moduleId: 'inventory',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'inventory.export',
    defaultKey: 'alt+x',
    label: 'Export Inventory Valuation',
    description: 'Export batch-wise inventory valuation and purchase cost report',
    category: 'Inventory & Expiry',
    context: 'inventory',
    moduleId: 'inventory',
    requiredAction: 'export',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'inventory.refresh',
    defaultKey: 'f5',
    label: 'Refresh Stock Telemetry',
    description: 'Reload real-time batch stock and valuation indicators',
    category: 'Inventory & Expiry',
    context: 'inventory',
    moduleId: 'inventory',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 10. GST & FINANCIAL REPORTS (Context: 'reports')
  // =========================================================================
  {
    id: 'reports.tab_sales',
    defaultKey: 'alt+1',
    label: 'Sales Revenue Report',
    description: 'Switch to sales turnover, margin, and cashier collection report',
    category: 'Reports & Analytics',
    context: 'reports',
    moduleId: 'reports',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'reports.tab_gstr1',
    defaultKey: 'alt+2',
    label: 'GSTR-1 Tax Report',
    description: 'Switch to GST rate-wise tax collection (B2B, B2C, HSN summary)',
    category: 'Reports & Analytics',
    context: 'reports',
    moduleId: 'reports',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'reports.tab_inventory',
    defaultKey: 'alt+3',
    label: 'Stock Movement Report',
    description: 'Switch to fast-moving, slow-moving, and non-moving drug audit',
    category: 'Reports & Analytics',
    context: 'reports',
    moduleId: 'reports',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'reports.tab_daybook',
    defaultKey: 'alt+4',
    label: 'Daily Cash Book Tab',
    description: 'Switch to daily cash, bank, and digital collection breakdown',
    category: 'Reports & Analytics',
    context: 'reports',
    moduleId: 'reports',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'reports.export_csv',
    defaultKey: 'alt+x',
    label: 'Export Active Report to CSV',
    description: 'Download the active report dataset with UTF-8 BOM encoding',
    category: 'Reports & Analytics',
    context: 'reports',
    moduleId: 'reports',
    requiredAction: 'export',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'reports.print',
    defaultKey: 'ctrl+p',
    label: 'Print Report Summary',
    description: 'Trigger desktop print preview for the active report statement',
    category: 'Reports & Analytics',
    context: 'reports',
    moduleId: 'reports',
    requiredAction: 'print',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'reports.refresh',
    defaultKey: 'f5',
    label: 'Refresh Report Data',
    description: 'Recalculate report calculations and tax summaries',
    category: 'Reports & Analytics',
    context: 'reports',
    moduleId: 'reports',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 11. MODULE ON/OFF & ACCESS CONTROL (Context: 'modules')
  // =========================================================================
  {
    id: 'modules.tab_switchboard',
    defaultKey: 'alt+1',
    label: 'Module ON/OFF Switchboard',
    description: 'Switch to Central Module Activation & Deactivation switchboard',
    category: 'Administration & Security',
    context: 'modules',
    moduleId: 'system_settings',
    requiredAction: 'manage_settings',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'modules.tab_matrix',
    defaultKey: 'alt+2',
    label: 'Role Permission Matrix',
    description: 'Switch to Role-based permission matrix grid editor',
    category: 'Administration & Security',
    context: 'modules',
    moduleId: 'system_settings',
    requiredAction: 'manage_settings',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'modules.tab_overrides',
    defaultKey: 'alt+3',
    label: 'User Overrides Editor',
    description: 'Switch to User-specific explicit ALLOW/DENY permission rules',
    category: 'Administration & Security',
    context: 'modules',
    moduleId: 'system_settings',
    requiredAction: 'manage_settings',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'modules.tab_audit',
    defaultKey: 'alt+4',
    label: 'Security Audit Trail',
    description: 'Switch to Authorization events and module status history log',
    category: 'Administration & Security',
    context: 'modules',
    moduleId: 'system_settings',
    requiredAction: 'manage_settings',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'modules.search',
    defaultKey: '/',
    label: 'Search Modules & Roles',
    description: 'Filter modules by name or role in the matrix',
    category: 'Administration & Security',
    context: 'modules',
    moduleId: 'system_settings',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'modules.refresh',
    defaultKey: 'f5',
    label: 'Refresh Modules & Matrix',
    description: 'Reload latest module states, permissions, and audit logs',
    category: 'Administration & Security',
    context: 'modules',
    moduleId: 'system_settings',
    requiredAction: 'manage_settings',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 12. APPEARANCE & THEMES (Context: 'appearance')
  // =========================================================================
  {
    id: 'appearance.toggle_dark',
    defaultKey: 'alt+d',
    label: 'Toggle Dark / Light Mode',
    description: 'Instantly toggle between high-contrast dark and light themes',
    category: 'Settings & Appearance',
    context: 'appearance',
    moduleId: 'appearance',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'appearance.reset_defaults',
    defaultKey: 'alt+r',
    label: 'Reset Appearance to Defaults',
    description: 'Revert all color palettes, font scaling, and border radii',
    category: 'Settings & Appearance',
    context: 'appearance',
    moduleId: 'appearance',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'appearance.save',
    defaultKey: 'ctrl+s',
    label: 'Save Theme Preset',
    description: 'Persist current theme and density preferences to disk',
    category: 'Settings & Appearance',
    context: 'appearance',
    moduleId: 'appearance',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 13. SYSTEM SETTINGS & BACKUP (Context: 'settings')
  // =========================================================================
  {
    id: 'settings.save',
    defaultKey: 'ctrl+s',
    label: 'Save System Settings',
    description: 'Save pharmacy profile, tax rules, and receipt printer options',
    category: 'Settings & Appearance',
    context: 'settings',
    moduleId: 'system_settings',
    requiredAction: 'edit',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'settings.backup',
    defaultKey: 'alt+b',
    label: 'Instant Master Database Backup',
    description: 'Trigger immediate master backup snapshot of database to disk',
    category: 'Settings & Appearance',
    context: 'settings',
    moduleId: 'backup_restore',
    requiredAction: 'manage_settings',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'settings.refresh',
    defaultKey: 'f5',
    label: 'Refresh Store Settings',
    description: 'Reload store settings from database',
    category: 'Settings & Appearance',
    context: 'settings',
    moduleId: 'system_settings',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  },

  // =========================================================================
  // 14. USERS & TERMINAL STAFF (Context: 'users')
  // =========================================================================
  {
    id: 'users.add_new',
    defaultKey: 'alt+n',
    label: 'Add Terminal Staff Account',
    description: 'Register a new cashier, pharmacist, or store manager account',
    category: 'Administration & Security',
    context: 'users',
    moduleId: 'users',
    requiredAction: 'add',
    allowInInput: true,
    implemented: true
  },
  {
    id: 'users.search',
    defaultKey: '/',
    label: 'Search Staff Accounts',
    description: 'Filter staff accounts by username, display name, or role',
    category: 'Administration & Security',
    context: 'users',
    moduleId: 'users',
    requiredAction: 'view',
    allowInInput: false,
    implemented: true
  },
  {
    id: 'users.refresh',
    defaultKey: 'f5',
    label: 'Refresh Users Table',
    description: 'Reload user accounts and active login sessions',
    category: 'Administration & Security',
    context: 'users',
    moduleId: 'users',
    requiredAction: 'view',
    allowInInput: true,
    implemented: true
  }
];

export const CATEGORIES_ORDER = [
  'Global & Navigation',
  'POS Sales Billing',
  'Medicine Management',
  'Customer Management',
  'Doctor Management',
  'Supplier Management',
  'Purchase Management',
  'Returns & Credit Notes',
  'Inventory & Expiry',
  'Accounting & Finance',
  'Reports & Analytics',
  'Settings & Appearance',
  'Administration & Security'
];
