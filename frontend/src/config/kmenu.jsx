import {
  LayoutDashboard,
  Users,
  Stethoscope,
  Pill,
  Building2,
  Truck,
  ShoppingCart,
  CreditCard,
  RotateCcw,
  ArrowLeftRight,
  PackageSearch,
  BarChart3,
  ShieldCheck,
  Shield,
  Settings,
  Sparkles,
  DollarSign,
  BookOpen,
  Keyboard,
  Palette,
  Type,
  Sliders,
  FileText,
  Package,
  HardDrive,
  Clock,
  History,
  SlidersHorizontal,
  Plus,
  Upload,
  Download,
  List,
  Receipt,
  TrendingUp,
  Layers,
  Power,
  Eye,
  Key
} from 'lucide-react';

/**
 * Centralized Menu Configuration (kmenu.jsx)
 *
 * Single source of truth for ALL sidebar menus, submenus, navigation tabs,
 * paths, icons, ordering, visibility (enabled/disabled), and access control bindings.
 *
 * Adding, renaming, removing, or reordering any menu in this file automatically
 * updates the Sidebar, Quick Command Palette, Settings navigation, and Access Management preview.
 */

export const MENU_CATEGORIES = ['Main Navigation', 'Administration', 'Configuration'];

export const CATEGORY_COLORS = {
  'Main Navigation': {
    dot: 'bg-emerald-500',
    label: 'text-emerald-700',
    bg: 'bg-emerald-50 border-emerald-200'
  },
  Administration: {
    dot: 'bg-purple-500',
    label: 'text-purple-700',
    bg: 'bg-purple-50 border-purple-200'
  },
  Configuration: {
    dot: 'bg-slate-500',
    label: 'text-slate-700',
    bg: 'bg-slate-50 border-slate-200'
  }
};

export const MENU_IDS = {
  DASHBOARD: 'menu_dashboard',
  PATIENTS: 'menu_patients',
  DOCTORS: 'menu_doctors',
  MEDICINES: 'menu_medicines',
  SUPPLIERS: 'menu_suppliers',
  PURCHASES: 'menu_purchases',
  BILLING: 'menu_billing',
  PAYMENTS: 'menu_payments',
  SALES_RETURN: 'menu_sales_return',
  SUPPLIER_RETURN: 'menu_supplier_return',
  INVENTORY: 'menu_inventory',
  REPORTS: 'menu_reports',
  STAFF_MANAGEMENT: 'menu_staff_management',
  ACCESS_MANAGEMENT: 'menu_access_management',
  SETTINGS: 'menu_settings'
};

export const MENUS = [
  {
    id: MENU_IDS.DASHBOARD,
    tab: 'dashboard',
    path: '/dashboard',
    moduleId: 'dashboard',
    requiredPermission: 'view',
    name: 'Dashboard',
    description: 'Live revenue telemetry, 7-day trend & FEFO stock alerts',
    category: 'Main Navigation',
    order: 1,
    enabled: true,
    icon: LayoutDashboard,
    hotkey: 'Alt+D',
    gradient: 'from-cyan-400 to-sky-500',
    softBg: 'bg-cyan-50',
    softText: 'text-cyan-700',
    softBorder: 'border-cyan-200',
    activeBg: 'bg-cyan-500',
    hoverBg: 'hover:bg-cyan-50',
    emoji: '📊',
    submenus: []
  },
  {
    id: MENU_IDS.PATIENTS,
    tab: 'customers',
    path: '/patients',
    moduleId: 'customers',
    requiredPermission: 'view',
    name: 'Patients',
    description: 'Patient accounts, credit khata & payment history',
    category: 'Main Navigation',
    order: 2,
    enabled: true,
    icon: Users,
    hotkey: 'Alt+H',
    gradient: 'from-violet-400 to-purple-500',
    softBg: 'bg-violet-50',
    softText: 'text-violet-700',
    softBorder: 'border-violet-200',
    activeBg: 'bg-violet-500',
    hoverBg: 'hover:bg-violet-50',
    emoji: '👥',
    submenus: [
      {
        id: 'menu_patients_list',
        tab: 'customers',
        subTab: 'list',
        path: '/patients/list',
        moduleId: 'customers',
        requiredPermission: 'view',
        windowId: 'win_patient_list',
        name: 'Patient List',
        icon: List,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_patients_add',
        tab: 'customers',
        subTab: 'add',
        path: '/patients/add',
        moduleId: 'customers',
        requiredPermission: 'add',
        windowId: 'win_add_patient',
        name: 'Add Patient',
        icon: Plus,
        order: 2,
        enabled: true
      },
      {
        id: 'menu_patients_import',
        tab: 'customers',
        subTab: 'import',
        path: '/patients/import',
        moduleId: 'customers',
        requiredPermission: 'import',
        windowId: 'win_import_patients',
        name: 'Import Patients',
        icon: Upload,
        order: 3,
        enabled: true
      },
      {
        id: 'menu_patients_export',
        tab: 'customers',
        subTab: 'export',
        path: '/patients/export',
        moduleId: 'customers',
        requiredPermission: 'export',
        windowId: 'win_export_patients',
        name: 'Export Patients',
        icon: Download,
        order: 4,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.DOCTORS,
    tab: 'doctors',
    path: '/doctors',
    moduleId: 'doctors',
    requiredPermission: 'view',
    name: 'Doctors Directory',
    description: 'Consulting & referring doctors, specializations & clinics',
    category: 'Main Navigation',
    order: 3,
    enabled: true,
    icon: Stethoscope,
    hotkey: 'Ctrl+Alt+D',
    gradient: 'from-blue-400 to-indigo-500',
    softBg: 'bg-blue-50',
    softText: 'text-blue-700',
    softBorder: 'border-blue-200',
    activeBg: 'bg-blue-500',
    hoverBg: 'hover:bg-blue-50',
    emoji: '🩺',
    submenus: [
      {
        id: 'menu_doctors_list',
        tab: 'doctors',
        subTab: 'list',
        path: '/doctors/list',
        moduleId: 'doctors',
        requiredPermission: 'view',
        windowId: 'win_doctor_list',
        name: 'Doctor List',
        icon: List,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_doctors_add',
        tab: 'doctors',
        subTab: 'add',
        path: '/doctors/add',
        moduleId: 'doctors',
        requiredPermission: 'add',
        windowId: 'win_add_doctor',
        name: 'Add Doctor',
        icon: Plus,
        order: 2,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.MEDICINES,
    tab: 'medicines',
    path: '/medicines',
    moduleId: 'medicines',
    requiredPermission: 'view',
    name: 'Medicines',
    description: 'Drug salts, OTC/Rx schedules & pack size master list',
    category: 'Main Navigation',
    order: 4,
    enabled: true,
    icon: Pill,
    hotkey: 'Alt+M',
    gradient: 'from-sky-400 to-blue-500',
    softBg: 'bg-sky-50',
    softText: 'text-sky-700',
    softBorder: 'border-sky-200',
    activeBg: 'bg-sky-500',
    hoverBg: 'hover:bg-sky-50',
    emoji: '💊',
    submenus: [
      {
        id: 'menu_medicines_list',
        tab: 'medicines',
        subTab: 'list',
        path: '/medicines/list',
        moduleId: 'medicines',
        requiredPermission: 'view',
        windowId: 'win_medicine_list',
        name: 'Medicine List',
        icon: List,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_medicines_add',
        tab: 'medicines',
        subTab: 'add',
        path: '/medicines/add',
        moduleId: 'medicines',
        requiredPermission: 'add',
        windowId: 'win_add_medicine',
        name: 'Add Medicine',
        icon: Plus,
        order: 2,
        enabled: true
      },
      {
        id: 'menu_medicines_import',
        tab: 'medicines',
        subTab: 'import',
        path: '/medicines/import',
        moduleId: 'medicines',
        requiredPermission: 'import',
        windowId: 'win_import_medicines',
        name: 'Import Medicines',
        icon: Upload,
        order: 3,
        enabled: true
      },
      {
        id: 'menu_medicines_export',
        tab: 'medicines',
        subTab: 'export',
        path: '/medicines/export',
        moduleId: 'medicines',
        requiredPermission: 'export',
        windowId: 'win_export_medicines',
        name: 'Export Medicines',
        icon: Download,
        order: 4,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.SUPPLIERS,
    tab: 'suppliers',
    path: '/suppliers',
    moduleId: 'suppliers',
    requiredPermission: 'view',
    name: 'Suppliers',
    description: 'Pharma distributor directory, payment status & contacts',
    category: 'Main Navigation',
    order: 5,
    enabled: true,
    icon: Building2,
    hotkey: 'F9',
    gradient: 'from-purple-400 to-fuchsia-500',
    softBg: 'bg-purple-50',
    softText: 'text-purple-700',
    softBorder: 'border-purple-200',
    activeBg: 'bg-purple-500',
    hoverBg: 'hover:bg-purple-50',
    emoji: '🏢',
    submenus: [
      {
        id: 'menu_suppliers_list',
        tab: 'suppliers',
        subTab: 'list',
        path: '/suppliers/list',
        moduleId: 'suppliers',
        requiredPermission: 'view',
        windowId: 'win_supplier_list',
        name: 'Supplier List',
        icon: List,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_suppliers_add',
        tab: 'suppliers',
        subTab: 'add',
        path: '/suppliers/add',
        moduleId: 'suppliers',
        requiredPermission: 'add',
        windowId: 'win_add_supplier',
        name: 'Add Supplier',
        icon: Plus,
        order: 2,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.PURCHASES,
    tab: 'purchases',
    path: '/purchases',
    moduleId: 'purchases',
    requiredPermission: 'view',
    name: 'Purchases',
    description: 'Distributor invoices, challan entry & stock inward',
    category: 'Main Navigation',
    order: 6,
    enabled: true,
    icon: Truck,
    hotkey: 'F9',
    gradient: 'from-blue-400 to-indigo-500',
    softBg: 'bg-blue-50',
    softText: 'text-blue-700',
    softBorder: 'border-blue-200',
    activeBg: 'bg-blue-500',
    hoverBg: 'hover:bg-blue-50',
    emoji: '🚚',
    submenus: [
      {
        id: 'menu_purchases_list',
        tab: 'purchases',
        subTab: 'list',
        path: '/purchases/list',
        moduleId: 'purchases',
        requiredPermission: 'view',
        windowId: 'win_purchase_list',
        name: 'Purchase List',
        icon: List,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_purchases_add',
        tab: 'purchases',
        subTab: 'add',
        path: '/purchases/add',
        moduleId: 'purchases',
        requiredPermission: 'add',
        windowId: 'win_add_purchase',
        name: 'Add Purchase',
        icon: Plus,
        order: 2,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.BILLING,
    tab: 'billing',
    path: '/billing',
    moduleId: 'billing',
    requiredPermission: 'view',
    name: 'Billing',
    description: 'Fast medicine dispensing, barcode scanning & thermal receipts',
    category: 'Main Navigation',
    order: 7,
    enabled: true,
    icon: ShoppingCart,
    hotkey: 'F8 / F11',
    gradient: 'from-emerald-400 to-teal-500',
    softBg: 'bg-emerald-50',
    softText: 'text-emerald-700',
    softBorder: 'border-emerald-200',
    activeBg: 'bg-emerald-500',
    hoverBg: 'hover:bg-emerald-50',
    emoji: '🛒',
    submenus: [
      {
        id: 'menu_billing_create',
        tab: 'billing',
        subTab: 'pos',
        path: '/billing/create',
        moduleId: 'billing',
        requiredPermission: 'add',
        windowId: 'win_create_bill',
        name: 'Create Bill',
        icon: Receipt,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_billing_list',
        tab: 'billing',
        subTab: 'history',
        path: '/billing/list',
        moduleId: 'billing',
        requiredPermission: 'view',
        windowId: 'win_bill_list',
        name: 'Bill List',
        icon: History,
        order: 2,
        enabled: true
      },
      {
        id: 'menu_billing_reports',
        tab: 'billing',
        subTab: 'reports',
        path: '/billing/reports',
        moduleId: 'billing',
        requiredPermission: 'view',
        windowId: 'win_billing_reports',
        name: 'Billing Reports & Analytics',
        icon: TrendingUp,
        order: 3,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.PAYMENTS,
    tab: 'payments',
    path: '/payments',
    moduleId: 'payments',
    requiredPermission: 'view',
    name: 'Payments',
    description: 'Patient khata collections, supplier payouts & outstanding ledgers',
    category: 'Main Navigation',
    order: 8,
    enabled: true,
    icon: CreditCard,
    hotkey: 'Ctrl+Alt+L',
    gradient: 'from-amber-400 to-yellow-500',
    softBg: 'bg-amber-50',
    softText: 'text-amber-700',
    softBorder: 'border-amber-200',
    activeBg: 'bg-amber-500',
    hoverBg: 'hover:bg-amber-50',
    emoji: '💳',
    submenus: [
      {
        id: 'menu_payments_entry',
        tab: 'payments',
        subTab: 'entry',
        path: '/payments/entry',
        moduleId: 'payments',
        requiredPermission: 'add',
        windowId: 'win_payment_entry',
        name: 'Payment Entry',
        icon: Plus,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_payments_details',
        tab: 'payments',
        subTab: 'details',
        path: '/payments/details',
        moduleId: 'payments',
        requiredPermission: 'view',
        windowId: 'win_payment_details',
        name: 'Payment Details',
        icon: FileText,
        order: 2,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.SALES_RETURN,
    tab: 'returns',
    subTab: 'sales',
    path: '/returns/sales',
    moduleId: 'patient_returns',
    requiredPermission: 'view',
    name: 'Sales Return from Patient',
    description: 'Patient medicine returns, credit notes & inspection refunds',
    category: 'Main Navigation',
    order: 9,
    enabled: true,
    icon: RotateCcw,
    hotkey: 'F7',
    gradient: 'from-orange-400 to-red-500',
    softBg: 'bg-orange-50',
    softText: 'text-orange-700',
    softBorder: 'border-orange-200',
    activeBg: 'bg-orange-500',
    hoverBg: 'hover:bg-orange-50',
    emoji: '↩️',
    submenus: [
      {
        id: 'menu_sales_return_list',
        tab: 'returns',
        subTab: 'sales',
        path: '/returns/sales',
        moduleId: 'patient_returns',
        requiredPermission: 'view',
        windowId: 'win_sales_return_from_patient',
        name: 'Sales Return from Patient',
        icon: List,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_sales_return_create',
        tab: 'returns',
        subTab: 'sales_create',
        path: '/returns/sales/create',
        moduleId: 'patient_returns',
        requiredPermission: 'add',
        windowId: 'win_create_sales_return',
        name: 'Create Sales Return',
        icon: Plus,
        order: 2,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.SUPPLIER_RETURN,
    tab: 'returns',
    subTab: 'purchases',
    path: '/returns/supplier',
    moduleId: 'supplier_returns',
    requiredPermission: 'view',
    name: 'Return to Supplier',
    description: 'Vendor debit notes, batch recalls & expired drug returns',
    category: 'Main Navigation',
    order: 10,
    enabled: true,
    icon: ArrowLeftRight,
    hotkey: 'Shift+F7',
    gradient: 'from-rose-400 to-red-600',
    softBg: 'bg-rose-50',
    softText: 'text-rose-700',
    softBorder: 'border-rose-200',
    activeBg: 'bg-rose-500',
    hoverBg: 'hover:bg-rose-50',
    emoji: '📦',
    submenus: [
      {
        id: 'menu_supplier_return_list',
        tab: 'returns',
        subTab: 'purchases',
        path: '/returns/supplier',
        moduleId: 'supplier_returns',
        requiredPermission: 'view',
        windowId: 'win_return_to_supplier',
        name: 'Return to Supplier',
        icon: List,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_supplier_return_create',
        tab: 'returns',
        subTab: 'purchases_create',
        path: '/returns/supplier/create',
        moduleId: 'supplier_returns',
        requiredPermission: 'add',
        windowId: 'win_create_supplier_return',
        name: 'Create Supplier Return',
        icon: Plus,
        order: 2,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.INVENTORY,
    tab: 'inventory',
    path: '/inventory',
    moduleId: 'inventory',
    requiredPermission: 'view',
    name: 'Inventory',
    description: 'Batch quantities, cost valuation & near-expiry surveillance',
    category: 'Main Navigation',
    order: 11,
    enabled: true,
    icon: PackageSearch,
    hotkey: 'Ctrl+Alt+K',
    gradient: 'from-amber-400 to-orange-500',
    softBg: 'bg-amber-50',
    softText: 'text-amber-700',
    softBorder: 'border-amber-200',
    activeBg: 'bg-amber-500',
    hoverBg: 'hover:bg-amber-50',
    emoji: '📦',
    submenus: [
      {
        id: 'menu_inventory_stock',
        tab: 'inventory',
        subTab: 'stock',
        path: '/inventory/stock',
        moduleId: 'inventory',
        requiredPermission: 'view',
        windowId: 'win_stock_list',
        name: 'Stock List',
        icon: Package,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_inventory_expiry',
        tab: 'inventory',
        subTab: 'expiring',
        path: '/inventory/expiry',
        moduleId: 'expiry',
        requiredPermission: 'view',
        windowId: 'win_expiry_details',
        name: 'Expiry Details',
        icon: Clock,
        order: 2,
        enabled: true
      },
      {
        id: 'menu_inventory_ledger',
        tab: 'inventory',
        subTab: 'ledger',
        path: '/inventory/ledger',
        moduleId: 'inventory',
        requiredPermission: 'view',
        windowId: 'win_batch_details',
        name: 'Batch Details',
        icon: History,
        order: 3,
        enabled: true
      },
      {
        id: 'menu_inventory_adjust',
        tab: 'inventory',
        subTab: 'adjust',
        path: '/inventory/adjust',
        moduleId: 'inventory',
        requiredPermission: 'edit',
        windowId: 'win_stock_adjustment',
        name: 'Stock Adjustment',
        icon: SlidersHorizontal,
        order: 4,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.REPORTS,
    tab: 'reports',
    path: '/reports',
    moduleId: 'reports',
    requiredPermission: 'view',
    name: 'Reports',
    description: 'GST & Financial Reports, stock analytics, sales & payment summaries',
    category: 'Main Navigation',
    order: 12,
    enabled: true,
    icon: BarChart3,
    hotkey: 'Ctrl+Alt+I',
    gradient: 'from-teal-400 to-emerald-500',
    softBg: 'bg-teal-50',
    softText: 'text-teal-700',
    softBorder: 'border-teal-200',
    activeBg: 'bg-teal-500',
    hoverBg: 'hover:bg-teal-50',
    emoji: '📈',
    submenus: [
      {
        id: 'menu_reports_sales',
        tab: 'reports',
        subTab: 'sales',
        path: '/reports/sales',
        moduleId: 'reports',
        requiredPermission: 'view',
        reportId: 'rep_sales',
        name: 'Sales Report',
        icon: TrendingUp,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_reports_stock',
        tab: 'reports',
        subTab: 'stock',
        path: '/reports/stock',
        moduleId: 'reports',
        requiredPermission: 'view',
        reportId: 'rep_stock',
        name: 'Stock Report',
        icon: Package,
        order: 2,
        enabled: true
      },
      {
        id: 'menu_reports_expiry',
        tab: 'reports',
        subTab: 'expiry',
        path: '/reports/expiry',
        moduleId: 'reports',
        requiredPermission: 'view',
        reportId: 'rep_expiry',
        name: 'Expiry Report',
        icon: Clock,
        order: 3,
        enabled: true
      },
      {
        id: 'menu_reports_pnl',
        tab: 'reports',
        subTab: 'pnl',
        path: '/reports/profit-loss',
        moduleId: 'reports',
        requiredPermission: 'view',
        reportId: 'rep_profit_loss',
        name: 'Profit and Loss Report',
        icon: DollarSign,
        order: 4,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.STAFF_MANAGEMENT,
    tab: 'users',
    path: '/staff',
    moduleId: 'users',
    requiredPermission: 'manage_settings',
    name: 'Staff Management',
    description: 'Staff directory, terminal logins, credentials & activity history',
    category: 'Administration',
    order: 13,
    enabled: true,
    icon: ShieldCheck,
    hotkey: 'Ctrl+Shift+U',
    gradient: 'from-rose-400 to-pink-500',
    softBg: 'bg-rose-50',
    softText: 'text-rose-700',
    softBorder: 'border-rose-200',
    activeBg: 'bg-rose-500',
    hoverBg: 'hover:bg-rose-50',
    emoji: '👥',
    submenus: [
      {
        id: 'menu_staff_list',
        tab: 'users',
        subTab: 'directory',
        path: '/staff/list',
        moduleId: 'users',
        requiredPermission: 'view',
        windowId: 'win_staff_list',
        name: 'Staff List',
        icon: List,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_staff_add',
        tab: 'users',
        subTab: 'add',
        path: '/staff/add',
        moduleId: 'users',
        requiredPermission: 'add',
        windowId: 'win_add_staff',
        name: 'Add Staff',
        icon: Plus,
        order: 2,
        enabled: true
      },
      {
        id: 'menu_staff_roles',
        tab: 'users',
        subTab: 'roles',
        path: '/staff/roles',
        moduleId: 'users',
        requiredPermission: 'manage_settings',
        windowId: 'win_role_management',
        name: 'Role Management',
        icon: Key,
        order: 3,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.ACCESS_MANAGEMENT,
    tab: 'access',
    path: '/access-management',
    moduleId: 'users',
    requiredPermission: 'manage_settings',
    name: 'Access Management',
    description: 'Dedicated RBAC: staff roles, module ON/OFF, feature actions & field access',
    category: 'Administration',
    order: 14,
    enabled: true,
    icon: Shield,
    hotkey: 'Ctrl+Shift+A',
    gradient: 'from-indigo-500 to-purple-600',
    softBg: 'bg-indigo-50',
    softText: 'text-indigo-700',
    softBorder: 'border-indigo-200',
    activeBg: 'bg-indigo-600',
    hoverBg: 'hover:bg-indigo-50',
    emoji: '🛡️',
    submenus: [
      {
        id: 'menu_access_staff',
        tab: 'access',
        subTab: 'staff',
        path: '/access-management/staff',
        moduleId: 'users',
        requiredPermission: 'manage_settings',
        windowId: 'win_user_access',
        name: 'User Access',
        icon: Users,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_access_roles',
        tab: 'access',
        subTab: 'roles',
        path: '/access-management/roles',
        moduleId: 'users',
        requiredPermission: 'manage_settings',
        windowId: 'win_role_management',
        name: 'Role Management',
        icon: Key,
        order: 2,
        enabled: true
      },
      {
        id: 'menu_access_modules',
        tab: 'access',
        subTab: 'modules',
        path: '/access-management/modules',
        moduleId: 'users',
        requiredPermission: 'manage_settings',
        windowId: 'win_module_switchboard',
        name: 'Module ON/OFF',
        icon: Power,
        order: 3,
        enabled: true
      },
      {
        id: 'menu_access_features',
        tab: 'access',
        subTab: 'features',
        path: '/access-management/features',
        moduleId: 'users',
        requiredPermission: 'manage_settings',
        windowId: 'win_permission_matrix',
        name: 'Feature Permissions',
        icon: Sliders,
        order: 4,
        enabled: true
      },
      {
        id: 'menu_access_fields',
        tab: 'access',
        subTab: 'fields',
        path: '/access-management/fields',
        moduleId: 'users',
        requiredPermission: 'manage_settings',
        windowId: 'win_field_access',
        name: 'Field-Level Access',
        icon: Layers,
        order: 5,
        enabled: true
      },
      {
        id: 'menu_access_preview',
        tab: 'access',
        subTab: 'preview',
        path: '/access-management/preview',
        moduleId: 'users',
        requiredPermission: 'manage_settings',
        windowId: 'win_access_preview',
        name: 'Access Preview',
        icon: Eye,
        order: 6,
        enabled: true
      }
    ]
  },
  {
    id: MENU_IDS.SETTINGS,
    tab: 'settings',
    path: '/settings',
    moduleId: 'settings',
    requiredPermission: 'view',
    name: 'Settings',
    description: 'General store info, appearance, fonts, shortcuts, invoices, inventory & backups',
    category: 'Configuration',
    order: 15,
    enabled: true,
    icon: Settings,
    hotkey: 'Ctrl+Shift+S',
    gradient: 'from-slate-400 to-gray-500',
    softBg: 'bg-slate-50',
    softText: 'text-slate-700',
    softBorder: 'border-slate-200',
    activeBg: 'bg-slate-500',
    hoverBg: 'hover:bg-slate-50',
    emoji: '⚙️',
    submenus: [
      {
        id: 'menu_settings_general',
        tab: 'settings',
        subTab: 'general',
        path: '/settings/general',
        moduleId: 'settings',
        requiredPermission: 'view',
        windowId: 'win_application_settings',
        name: 'Application Settings',
        shortLabel: 'General',
        description: 'Store info, licenses, region',
        color: 'text-blue-600',
        icon: Building2,
        order: 1,
        enabled: true
      },
      {
        id: 'menu_settings_appearance',
        tab: 'settings',
        subTab: 'appearance',
        path: '/settings/appearance',
        moduleId: 'appearance',
        requiredPermission: 'view',
        windowId: 'win_theme_settings',
        name: 'Theme Settings',
        shortLabel: 'Appearance & Theme',
        description: 'Colors, presets, dark mode',
        color: 'text-purple-600',
        icon: Palette,
        order: 2,
        enabled: true
      },
      {
        id: 'menu_settings_fonts',
        tab: 'settings',
        subTab: 'fonts',
        path: '/settings/fonts',
        moduleId: 'appearance',
        requiredPermission: 'view',
        windowId: 'win_font_settings',
        name: 'Font Settings',
        shortLabel: 'Font Settings',
        description: 'Font sizes, family & typography',
        color: 'text-fuchsia-600',
        icon: Type,
        order: 3,
        enabled: true
      },
      {
        id: 'menu_settings_shortcuts',
        tab: 'settings',
        subTab: 'shortcuts',
        path: '/settings/shortcuts',
        moduleId: 'settings',
        requiredPermission: 'view',
        windowId: 'win_shortcut_settings',
        name: 'Shortcut Settings',
        shortLabel: 'Shortcut Settings',
        description: 'Keyboard shortcuts & hotkeys',
        color: 'text-amber-600',
        icon: Keyboard,
        order: 4,
        enabled: true
      },
      {
        id: 'menu_settings_billing',
        tab: 'settings',
        subTab: 'billing',
        path: '/settings/billing',
        moduleId: 'settings',
        requiredPermission: 'view',
        windowId: 'win_billing_settings',
        name: 'Billing & Invoice',
        shortLabel: 'Billing & Invoice',
        description: 'Invoice, GST, receipt settings',
        color: 'text-emerald-600',
        icon: FileText,
        order: 5,
        enabled: true
      },
      {
        id: 'menu_settings_inventory',
        tab: 'settings',
        subTab: 'inventory',
        path: '/settings/inventory',
        moduleId: 'settings',
        requiredPermission: 'view',
        windowId: 'win_inventory_settings',
        name: 'Medicine & Inventory',
        shortLabel: 'Medicine & Inventory',
        description: 'Stock alerts, batch, expiry',
        color: 'text-orange-500',
        icon: Package,
        order: 6,
        enabled: true
      },
      {
        id: 'menu_settings_security',
        tab: 'settings',
        subTab: 'security',
        path: '/settings/security',
        moduleId: 'settings',
        requiredPermission: 'manage_settings',
        windowId: 'win_security_settings',
        name: 'Security Policies',
        shortLabel: 'Security Policies',
        description: 'Session timeouts, password & lockout',
        color: 'text-rose-600',
        icon: Shield,
        order: 7,
        enabled: true
      },
      {
        id: 'menu_settings_backup',
        tab: 'settings',
        subTab: 'backup',
        path: '/settings/backup',
        moduleId: 'backup',
        requiredPermission: 'manage_settings',
        windowId: 'win_backup_settings',
        name: 'Backup & Restore',
        shortLabel: 'Backup & Restore',
        description: 'Backup, restore, scheduler',
        color: 'text-indigo-600',
        icon: HardDrive,
        order: 8,
        enabled: true
      }
    ]
  }
];

/**
 * Utility Actions surfaced in the Quick Command Palette (Ctrl+F1 / Ctrl+K)
 * that launch global helper overlays rather than primary sidebar pages.
 */
export const UTILITY_COMMANDS = [
  {
    id: 'cmd_daybook',
    moduleId: 'accounts',
    requiredPermission: 'view',
    name: 'Day Book (Cash & Register Summary)',
    category: 'Accounting',
    hotkey: 'Ctrl+Alt+B',
    icon: DollarSign,
    handlerKey: 'onOpenDayBook',
    enabled: true
  },
  {
    id: 'cmd_account_ledger',
    moduleId: 'accounts',
    requiredPermission: 'view',
    name: 'Account Ledger (Party Outstanding Due)',
    category: 'Accounting',
    hotkey: 'Ctrl+Alt+L',
    icon: CreditCard,
    handlerKey: 'onOpenAccountLedger',
    enabled: true
  },
  {
    id: 'cmd_contacts',
    moduleId: 'customers',
    requiredPermission: 'view',
    name: 'General Contact Book (Patients & Suppliers)',
    category: 'Directories',
    hotkey: 'Ctrl+Alt+G',
    icon: BookOpen,
    handlerKey: 'onOpenContactBook',
    enabled: true
  },
  {
    id: 'cmd_ai_copilot',
    moduleId: 'ai_copilot',
    requiredPermission: 'view',
    name: 'Medical AI Assistant',
    category: 'AI Assistant',
    hotkey: 'Ctrl+Space / F4',
    icon: Sparkles,
    handlerKey: 'onOpenAI',
    enabled: true
  }
];

/**
 * Returns top-level menus sorted by `order` (optionally filtering out disabled ones).
 */
export function getSortedMenus({ includeDisabled = false } = {}) {
  return [...MENUS]
    .filter((m) => includeDisabled || m.enabled !== false)
    .sort((a, b) => (a.order || 999) - (b.order || 999))
    .map((m) => ({
      ...m,
      submenus: [...(m.submenus || [])]
        .filter((s) => includeDisabled || s.enabled !== false)
        .sort((a, b) => (a.order || 999) - (b.order || 999))
    }));
}

/**
 * Looks up a top-level menu or submenu by permanent ID.
 */
export function getMenuById(id) {
  for (const m of MENUS) {
    if (m.id === id) return m;
    for (const sub of m.submenus || []) {
      if (sub.id === id) return sub;
    }
  }
  return null;
}

/**
 * Resolves a menu item by its navigation tab (and optional subTab).
 */
export function getMenuByTab(tab, subTab = null) {
  if (subTab) {
    const exact = MENUS.find((m) => m.tab === tab && m.subTab === subTab);
    if (exact) return exact;
  }
  return MENUS.find((m) => m.tab === tab) || null;
}

/**
 * Returns a menu's centralized display name with safe fallback.
 */
export function getMenuName(idOrTab, fallback = '') {
  const byId = getMenuById(idOrTab);
  if (byId) return byId.name;
  const byTab = getMenuByTab(idOrTab);
  if (byTab) return byTab.name;
  return fallback;
}

/**
 * Returns settings submenus sourced directly from MENUS[SETTINGS].
 */
export function getSettingsSubmenus() {
  const settingsMenu = getMenuById(MENU_IDS.SETTINGS);
  return [...(settingsMenu?.submenus || [])]
    .filter((s) => s.enabled !== false)
    .sort((a, b) => (a.order || 999) - (b.order || 999));
}

/**
 * Flattens all menus and submenus into a single ordered array for command search or access previews.
 */
export function getAllMenuItemsFlat({ includeDisabled = false } = {}) {
  const result = [];
  for (const m of getSortedMenus({ includeDisabled })) {
    result.push({ ...m, isSubmenu: false, parentId: null });
    for (const sub of m.submenus || []) {
      result.push({
        ...sub,
        isSubmenu: true,
        parentId: m.id,
        parentName: m.name,
        category: m.category
      });
    }
  }
  return result;
}
