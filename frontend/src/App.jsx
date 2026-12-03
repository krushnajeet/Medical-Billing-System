import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from './context/AuthContext';
import { useModules } from './context/ModuleContext';
import { ShortcutProvider, useShortcuts, useContextShortcuts } from './context/ShortcutContext';
import { BillingProvider, useBilling } from './context/BillingContext';
import { posSound } from './utils/sound';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import ModuleAccessGate from './components/ModuleAccessGate';
import ThermalReceiptModal from './components/ThermalReceiptModal';
import HoldBillsDrawer from './components/HoldBillsDrawer';
import AICopilotModal from './components/AICopilotModal';
import ShortcutsModal from './components/ShortcutsModal';
import QuickMenuModal from './components/QuickMenuModal';
import DayBookModal from './components/DayBookModal';
import ContactBookModal from './components/ContactBookModal';
import AccountLedgerModal from './components/AccountLedgerModal';
import { MENU_IDS, getMenuName } from './config/kmenu';
import { WINDOW_IDS, getWindowTitle } from './config/mmenu';
import { CreditCard, DollarSign, Users, Building2, ArrowRight, ShieldAlert } from 'lucide-react';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import BillingPage from './pages/BillingPage';
import MedicinesPage from './pages/MedicinesPage';
import InventoryPage from './pages/InventoryPage';
import PurchasesPage from './pages/PurchasesPage';
import CustomersPage from './pages/CustomersPage';
import DoctorsPage from './pages/DoctorsPage';
import SuppliersPage from './pages/SuppliersPage';
import ReturnsPage from './pages/ReturnsPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import AppearanceSettingsPage from './pages/AppearanceSettingsPage';
import AccessManagementPage from './pages/AccessManagementPage';
import UsersPage from './pages/UsersPage';
import { SettingsProvider } from './context/SettingsContext';

function PaymentsHub({ onOpenAccountLedger, onOpenDayBook, onNavigate }) {
  const { canOpenWindow, hasPermission } = useModules();
  const canEntry = canOpenWindow(WINDOW_IDS.PAYMENT_ENTRY) || hasPermission('payments', 'add');
  const canDetails = canOpenWindow(WINDOW_IDS.PAYMENT_DETAILS) || hasPermission('payments', 'view');

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto space-y-6 select-none animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-soft">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              {getMenuName(MENU_IDS.PAYMENTS, 'Payments')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Centralized patient khata collections, distributor bill disbursements & cash register audit
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {canEntry && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-base">
                {getWindowTitle(WINDOW_IDS.PATIENT_PAYMENT_ENTRY, 'Patient Payment Entry')}
              </h3>
              <p className="text-xs text-slate-500">
                Collect pending udhaar / credit balances from registered patients via Cash, UPI QR or Card.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                onNavigate('customers', 'payment');
              }}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2"
            >
              <span>Open Patient Payment Settlement</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {canEntry && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-base">
                {getWindowTitle(WINDOW_IDS.SUPPLIER_PAYMENT_ENTRY, 'Supplier Payment Entry')}
              </h3>
              <p className="text-xs text-slate-500">
                Disburse accounts payable against distributor purchase invoices and track vendor ledgers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                onNavigate('suppliers', 'payment');
              }}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2"
            >
              <span>Open Supplier Disbursement</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {canDetails && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-base">
                {getWindowTitle(WINDOW_IDS.ACCOUNT_LEDGER, 'Party Outstanding & Due Ledger')}
              </h3>
              <p className="text-xs text-slate-500">
                Review all pending customer receivables and distributor payables in one consolidated view.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                onOpenAccountLedger();
              }}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2"
            >
              <span>View {getWindowTitle(WINDOW_IDS.PAYMENT_DETAILS, 'Payment Details')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {canDetails && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <DollarSign className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-base">
                {getWindowTitle(WINDOW_IDS.DAY_BOOK, 'Day Book & Cash Drawer Status')}
              </h3>
              <p className="text-xs text-slate-500">
                Inspect daily Cash, UPI QR, Card and Credit tender totals alongside inward procurement.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                posSound.playClick();
                onOpenDayBook();
              }}
              className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2"
            >
              <span>Open Day Book Register</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function AppContent() {
  const { isAuthenticated, loading } = useAuth();
  const { canOpenWindow } = useModules();
  const { addItem } = useBilling();

  // Navigation Tab State - defaults to 'billing' so Billing is displayed at first
  const [currentTab, setCurrentTab] = useState('billing');
  const [navSignal, setNavSignal] = useState({ tab: 'billing', subTab: null, ts: 0 });
  const [saleForPrint, setSaleForPrint] = useState(null);
  const [pendingReturn, setPendingReturn] = useState(null);
  const [permissionAlert, setPermissionAlert] = useState('');

  // Menu Bar Drawer State (opens on F1)
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Global Modals State
  const [isHeldBillsOpen, setIsHeldBillsOpen] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [isQuickMenuOpen, setIsQuickMenuOpen] = useState(false);
  const [isDayBookOpen, setIsDayBookOpen] = useState(false);
  const [isContactBookOpen, setIsContactBookOpen] = useState(false);
  const [isAccountLedgerOpen, setIsAccountLedgerOpen] = useState(false);

  const { isHelpOpen, setIsHelpOpen, setActiveContext } = useShortcuts();

  const notifyDenied = useCallback((windowId, fallbackName) => {
    posSound.playWarning();
    const label = getWindowTitle(windowId, fallbackName);
    setPermissionAlert(`Access denied: You do not have permission to open "${label}".`);
    setTimeout(() => setPermissionAlert(''), 3500);
  }, []);

  const navigateTo = useCallback((tab, subTab = null) => {
    if (tab === 'settings' && subTab === 'shortcuts') {
      if (!canOpenWindow(WINDOW_IDS.SHORTCUT_SETTINGS)) {
        notifyDenied(WINDOW_IDS.SHORTCUT_SETTINGS, 'Shortcut Settings');
        return;
      }
      setIsHelpOpen(true);
      return;
    }
    setCurrentTab(tab);
    setNavSignal({ tab, subTab, ts: Date.now() });
  }, [canOpenWindow, notifyDenied, setIsHelpOpen]);

  // Sync activeContext with tab
  useEffect(() => {
    setActiveContext(currentTab);
  }, [currentTab, setActiveContext]);

  const openOverlayIfAllowed = useCallback((windowId, fallbackTitle, setter) => {
    if (!canOpenWindow(windowId)) {
      notifyDenied(windowId, fallbackTitle);
      return;
    }
    setter((prev) => (typeof prev === 'boolean' ? !prev : true));
  }, [canOpenWindow, notifyDenied]);

  // =========================================================================
  // CENTRALIZED GLOBAL SHORTCUTS BINDINGS
  // =========================================================================
  useContextShortcuts(
    'global',
    {
      'global.quick_menu': () => {
        posSound.playClick();
        setIsQuickMenuOpen((prev) => !prev);
      },
      'global.quick_menu_alt': () => {
        posSound.playClick();
        setIsQuickMenuOpen((prev) => !prev);
      },
      'global.help_shortcuts': () => {
        posSound.playClick();
        openOverlayIfAllowed(WINDOW_IDS.SHORTCUT_SETTINGS, 'Shortcut Settings', setIsHelpOpen);
      },
      'global.help_shortcuts_alt': () => {
        posSound.playClick();
        openOverlayIfAllowed(WINDOW_IDS.SHORTCUT_SETTINGS, 'Shortcut Settings', setIsHelpOpen);
      },
      'global.toggle_menu': () => {
        posSound.playClick();
        setIsMenuOpen((prev) => !prev);
      },
      'global.ai_copilot': () => {
        posSound.playClick();
        openOverlayIfAllowed(WINDOW_IDS.AI_COPILOT, 'Medical AI Copilot', setIsAIOpen);
      },
      'global.ai_copilot_f4': () => {
        posSound.playClick();
        openOverlayIfAllowed(WINDOW_IDS.AI_COPILOT, 'Medical AI Copilot', setIsAIOpen);
      },
      'global.nav_billing': () => {
        posSound.playClick();
        navigateTo('billing');
      },
      'global.nav_billing_f11': () => {
        posSound.playClick();
        navigateTo('billing');
      },
      'global.nav_purchases': () => {
        posSound.playClick();
        navigateTo('purchases');
      },
      'global.nav_returns': () => {
        posSound.playClick();
        navigateTo('returns', 'sales');
      },
      'global.nav_inventory': () => {
        posSound.playClick();
        navigateTo('inventory');
      },
      'global.nav_dashboard': () => {
        posSound.playClick();
        navigateTo('dashboard');
      },
      'global.nav_medicines': () => {
        posSound.playClick();
        navigateTo('medicines');
      },
      'global.nav_customers': () => {
        posSound.playClick();
        navigateTo('customers');
      },
      'global.nav_doctors': () => {
        posSound.playClick();
        navigateTo('doctors');
      },
      'global.nav_suppliers': () => {
        posSound.playClick();
        navigateTo('suppliers');
      },
      'global.nav_reports': () => {
        posSound.playClick();
        navigateTo('reports');
      },
      'global.nav_settings': () => {
        posSound.playClick();
        navigateTo('settings');
      },
      'global.nav_appearance': () => {
        posSound.playClick();
        navigateTo('appearance');
      },
      'global.nav_modules': () => {
        posSound.playClick();
        navigateTo('access');
      },
      'global.nav_access': () => {
        posSound.playClick();
        navigateTo('access');
      },
      'global.nav_users': () => {
        posSound.playClick();
        navigateTo('users');
      },
      'global.day_book': () => {
        posSound.playClick();
        openOverlayIfAllowed(WINDOW_IDS.DAY_BOOK, 'Day Book', setIsDayBookOpen);
      },
      'global.contact_book': () => {
        posSound.playClick();
        openOverlayIfAllowed(WINDOW_IDS.CONTACT_BOOK, 'General Contact Directory', setIsContactBookOpen);
      },
      'global.account_ledger': () => {
        posSound.playClick();
        openOverlayIfAllowed(WINDOW_IDS.ACCOUNT_LEDGER, 'Party Outstanding & Due Ledger', setIsAccountLedgerOpen);
      }
    },
    [navigateTo, openOverlayIfAllowed, setIsHelpOpen]
  );

  // Escape to close side menu when open
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isMenuOpen) {
        e.preventDefault();
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isMenuOpen]);

  // AI generated bill load handler
  const handleApplyAIBillItems = (items) => {
    navigateTo('billing');
    items.forEach((it) => {
      addItem({
        id: it.id || it.medicineId,
        medicineId: it.medicineId || it.id,
        name: it.name || it.medicineName,
        genericName: it.genericName || '',
        sellingPrice: it.sellingPrice || it.unitPrice || 0,
        mrp: it.mrp || it.unitPrice || 0,
        gstRate: it.gstRate || 12,
        quantity: it.quantity || 1
      });
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="font-bold text-xs tracking-wider uppercase text-emerald-400 font-mono">
            Initializing Aarogyam Enterprise Terminal...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const returnsModuleId =
    navSignal.tab === 'returns' && (navSignal.subTab === 'purchases' || navSignal.subTab === 'purchases_create')
      ? 'supplier_returns'
      : 'patient_returns';

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-800 font-sans selection:bg-emerald-600 selection:text-white">
      {/* Top Professional Navbar with Menu Button */}
      <Navbar
        onOpenAI={() => openOverlayIfAllowed(WINDOW_IDS.AI_COPILOT, 'Medical AI Copilot', () => setIsAIOpen(true))}
      />

      {/* Global Permission Denial Toast */}
      {permissionAlert && (
        <div className="fixed top-16 right-4 z-[9998] bg-rose-900 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-rose-700 text-xs font-bold flex items-center gap-2 animate-fade-in">
          <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
          <span>{permissionAlert}</span>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Navigation Menu Bar Drawer (Opens via F1) */}
        <Sidebar
          isOpen={isMenuOpen}
          onClose={() => setIsMenuOpen(false)}
          currentTab={currentTab}
          currentSubTab={navSignal.subTab}
          setTab={navigateTo}
        />

        {/* Full-width Single Window */}
        <main className={`flex-1 w-full ${currentTab === 'billing' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          {currentTab === 'billing' && (
            <ModuleAccessGate
              moduleId="billing"
              moduleName={getMenuName(MENU_IDS.BILLING, 'Billing')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <BillingPage
                onOpenMenu={() => setIsMenuOpen(true)}
                onOpenHeldBills={() => openOverlayIfAllowed(WINDOW_IDS.HELD_BILLS, 'Suspended / Held Bills', () => setIsHeldBillsOpen(true))}
                onSelectSaleForPrint={(s) => {
                  if (!canOpenWindow(WINDOW_IDS.PRINT_BILL)) {
                    notifyDenied(WINDOW_IDS.PRINT_BILL, 'Print Bill');
                    return;
                  }
                  setSaleForPrint(s);
                }}
                onOpenAI={() => openOverlayIfAllowed(WINDOW_IDS.AI_COPILOT, 'Medical AI Copilot', () => setIsAIOpen(true))}
                initialView={navSignal.tab === 'billing' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'dashboard' && (
            <ModuleAccessGate
              moduleId="dashboard"
              moduleName={getMenuName(MENU_IDS.DASHBOARD, 'Dashboard')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <DashboardPage
                setTab={navigateTo}
                onSelectSaleForPrint={(s) => {
                  if (!canOpenWindow(WINDOW_IDS.PRINT_BILL)) {
                    notifyDenied(WINDOW_IDS.PRINT_BILL, 'Print Bill');
                    return;
                  }
                  setSaleForPrint(s);
                }}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'medicines' && (
            <ModuleAccessGate
              moduleId="medicines"
              moduleName={getMenuName(MENU_IDS.MEDICINES, 'Medicines')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <MedicinesPage
                initialAction={navSignal.tab === 'medicines' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'inventory' && (
            <ModuleAccessGate
              moduleId="inventory"
              moduleName={getMenuName(MENU_IDS.INVENTORY, 'Inventory')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <InventoryPage
                initialTab={navSignal.tab === 'inventory' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'purchases' && (
            <ModuleAccessGate
              moduleId="purchases"
              moduleName={getMenuName(MENU_IDS.PURCHASES, 'Purchases')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <PurchasesPage
                initialAction={navSignal.tab === 'purchases' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'customers' && (
            <ModuleAccessGate
              moduleId="customers"
              moduleName={getMenuName(MENU_IDS.PATIENTS, 'Patients')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <CustomersPage
                initialAction={navSignal.tab === 'customers' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'doctors' && (
            <ModuleAccessGate
              moduleId="doctors"
              moduleName={getMenuName(MENU_IDS.DOCTORS, 'Doctors Directory')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <DoctorsPage
                initialAction={navSignal.tab === 'doctors' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'suppliers' && (
            <ModuleAccessGate
              moduleId="suppliers"
              moduleName={getMenuName(MENU_IDS.SUPPLIERS, 'Suppliers')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <SuppliersPage
                initialAction={navSignal.tab === 'suppliers' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'payments' && (
            <ModuleAccessGate
              moduleId="payments"
              moduleName={getMenuName(MENU_IDS.PAYMENTS, 'Payments')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <PaymentsHub
                onNavigate={navigateTo}
                onOpenAccountLedger={() => openOverlayIfAllowed(WINDOW_IDS.ACCOUNT_LEDGER, 'Party Outstanding & Due Ledger', () => setIsAccountLedgerOpen(true))}
                onOpenDayBook={() => openOverlayIfAllowed(WINDOW_IDS.DAY_BOOK, 'Day Book', () => setIsDayBookOpen(true))}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'returns' && (
            <ModuleAccessGate
              moduleId={returnsModuleId}
              moduleName={
                returnsModuleId === 'supplier_returns'
                  ? getMenuName(MENU_IDS.SUPPLIER_RETURN, 'Return to Supplier')
                  : getMenuName(MENU_IDS.SALES_RETURN, 'Sales Return from Patient')
              }
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <ReturnsPage
                initialReturnMode={pendingReturn?.type}
                initialInvoiceNumber={pendingReturn?.invNo}
                initialTab={navSignal.tab === 'returns' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'reports' && (
            <ModuleAccessGate
              moduleId="reports"
              moduleName={getMenuName(MENU_IDS.REPORTS, 'Reports')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <ReportsPage
                onSelectSaleForPrint={(s) => setSaleForPrint(s)}
                initialReportSubTab={navSignal.tab === 'reports' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'settings' && (
            <ModuleAccessGate
              moduleId="settings"
              moduleName={getMenuName(MENU_IDS.SETTINGS, 'Settings')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <SettingsPage
                initialCategory={navSignal.tab === 'settings' ? navSignal.subTab : null}
                navTs={navSignal.ts}
                onOpenShortcuts={() => openOverlayIfAllowed(WINDOW_IDS.SHORTCUT_SETTINGS, 'Shortcut Settings', () => setIsHelpOpen(true))}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'appearance' && (
            <ModuleAccessGate
              moduleId="appearance"
              moduleName={getWindowTitle(WINDOW_IDS.THEME_SETTINGS, 'Theme Settings')}
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <AppearanceSettingsPage />
            </ModuleAccessGate>
          )}

          {(currentTab === 'access' || currentTab === 'modules') && (
            <ModuleAccessGate
              moduleId="users"
              moduleName={getMenuName(MENU_IDS.ACCESS_MANAGEMENT, 'Access Management')}
              action="manage_settings"
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <AccessManagementPage
                initialTab={navSignal.tab === 'access' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}

          {currentTab === 'users' && (
            <ModuleAccessGate
              moduleId="users"
              moduleName={getMenuName(MENU_IDS.STAFF_MANAGEMENT, 'Staff Management')}
              action="manage_settings"
              onNavigateHome={() => navigateTo('billing')}
              onOpenModuleManager={() => navigateTo('access')}
            >
              <UsersPage
                initialAction={navSignal.tab === 'users' ? navSignal.subTab : null}
                navTs={navSignal.ts}
              />
            </ModuleAccessGate>
          )}
        </main>
      </div>

      {/* Global Thermal Receipt Modal */}
      {saleForPrint && canOpenWindow(WINDOW_IDS.PRINT_BILL) && (
        <ThermalReceiptModal
          sale={saleForPrint}
          onClose={() => setSaleForPrint(null)}
          onInitiateReturn={(type, invNo) => {
            setSaleForPrint(null);
            setPendingReturn({ type, invNo });
            navigateTo('returns', 'sales');
          }}
        />
      )}

      {/* Suspended Bills Slide Drawer */}
      {canOpenWindow(WINDOW_IDS.HELD_BILLS) && (
        <HoldBillsDrawer
          isOpen={isHeldBillsOpen}
          onClose={() => setIsHeldBillsOpen(false)}
        />
      )}

      {/* Medical AI Assistant */}
      {canOpenWindow(WINDOW_IDS.AI_COPILOT) && (
        <AICopilotModal
          isOpen={isAIOpen}
          onClose={() => setIsAIOpen(false)}
          onApplyBillItems={handleApplyAIBillItems}
          onSelectSaleForPrint={(s) => setSaleForPrint(s)}
          setTab={navigateTo}
        />
      )}

      {/* Quick Menu Command Palette (Ctrl + F1) */}
      <QuickMenuModal
        isOpen={isQuickMenuOpen}
        onClose={() => setIsQuickMenuOpen(false)}
        setTab={navigateTo}
        onOpenDayBook={() => openOverlayIfAllowed(WINDOW_IDS.DAY_BOOK, 'Day Book', () => setIsDayBookOpen(true))}
        onOpenContactBook={() => openOverlayIfAllowed(WINDOW_IDS.CONTACT_BOOK, 'General Contact Directory', () => setIsContactBookOpen(true))}
        onOpenAccountLedger={() => openOverlayIfAllowed(WINDOW_IDS.ACCOUNT_LEDGER, 'Party Outstanding & Due Ledger', () => setIsAccountLedgerOpen(true))}
        onOpenAI={() => openOverlayIfAllowed(WINDOW_IDS.AI_COPILOT, 'Medical AI Copilot', () => setIsAIOpen(true))}
      />

      {/* Day Book Status Modal (Ctrl + Alt + B) */}
      {canOpenWindow(WINDOW_IDS.DAY_BOOK) && (
        <DayBookModal
          isOpen={isDayBookOpen}
          onClose={() => setIsDayBookOpen(false)}
        />
      )}

      {/* General Contact Directory (Ctrl + Alt + G) */}
      {canOpenWindow(WINDOW_IDS.CONTACT_BOOK) && (
        <ContactBookModal
          isOpen={isContactBookOpen}
          onClose={() => setIsContactBookOpen(false)}
        />
      )}

      {/* Account Ledger Outstanding Modal (Ctrl + Alt + L) */}
      {canOpenWindow(WINDOW_IDS.ACCOUNT_LEDGER) && (
        <AccountLedgerModal
          isOpen={isAccountLedgerOpen}
          onClose={() => setIsAccountLedgerOpen(false)}
        />
      )}

      {/* Retail Platinum Keyboard Shortcuts Cheatsheet & Customizer */}
      {canOpenWindow(WINDOW_IDS.SHORTCUT_SETTINGS) && (
        <ShortcutsModal
          isOpen={isHelpOpen}
          onClose={() => setIsHelpOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <BillingProvider>
        <ShortcutProvider>
          <AppContent />
        </ShortcutProvider>
      </BillingProvider>
    </SettingsProvider>
  );
}
