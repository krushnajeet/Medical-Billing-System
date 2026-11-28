import React, { useState, useEffect } from 'react';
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

// Pages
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
import ModuleManagementPage from './pages/ModuleManagementPage';
import UsersPage from './pages/UsersPage';

function AppContent() {
  const { isAuthenticated, loading } = useAuth();
  const { addItem, clearCart } = useBilling();

  // Navigation Tab State - defaults to 'billing' so Billing is displayed at first
  const [currentTab, setCurrentTab] = useState('billing');
  const [saleForPrint, setSaleForPrint] = useState(null);
  const [pendingReturn, setPendingReturn] = useState(null);

  // Menu Bar Drawer State (opens on Ctrl + M, otherwise screen displays full single window)
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Global Modals State
  const [isHeldBillsOpen, setIsHeldBillsOpen] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [isQuickMenuOpen, setIsQuickMenuOpen] = useState(false);
  const [isDayBookOpen, setIsDayBookOpen] = useState(false);
  const [isContactBookOpen, setIsContactBookOpen] = useState(false);
  const [isAccountLedgerOpen, setIsAccountLedgerOpen] = useState(false);

  const { isHelpOpen, setIsHelpOpen, setActiveContext } = useShortcuts();

  // Sync activeContext with tab
  useEffect(() => {
    setActiveContext(currentTab);
  }, [currentTab, setActiveContext]);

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
        setIsHelpOpen((prev) => !prev);
      },
      'global.help_shortcuts_alt': () => {
        posSound.playClick();
        setIsHelpOpen((prev) => !prev);
      },
      'global.toggle_menu': () => {
        posSound.playClick();
        setIsMenuOpen((prev) => !prev);
      },
      'global.ai_copilot': () => {
        posSound.playClick();
        setIsAIOpen((prev) => !prev);
      },
      'global.ai_copilot_f4': () => {
        posSound.playClick();
        setIsAIOpen((prev) => !prev);
      },
      'global.nav_billing': () => {
        posSound.playClick();
        setCurrentTab('billing');
      },
      'global.nav_billing_f11': () => {
        posSound.playClick();
        setCurrentTab('billing');
      },
      'global.nav_purchases': () => {
        posSound.playClick();
        setCurrentTab('purchases');
      },
      'global.nav_returns': () => {
        posSound.playClick();
        setCurrentTab('returns');
      },
      'global.nav_inventory': () => {
        posSound.playClick();
        setCurrentTab('inventory');
      },
      'global.nav_dashboard': () => {
        posSound.playClick();
        setCurrentTab('dashboard');
      },
      'global.nav_medicines': () => {
        posSound.playClick();
        setCurrentTab('medicines');
      },
      'global.nav_customers': () => {
        posSound.playClick();
        setCurrentTab('customers');
      },
      'global.nav_doctors': () => {
        posSound.playClick();
        setCurrentTab('doctors');
      },
      'global.nav_suppliers': () => {
        posSound.playClick();
        setCurrentTab('suppliers');
      },
      'global.nav_reports': () => {
        posSound.playClick();
        setCurrentTab('reports');
      },
      'global.nav_settings': () => {
        posSound.playClick();
        setCurrentTab('settings');
      },
      'global.nav_appearance': () => {
        posSound.playClick();
        setCurrentTab('appearance');
      },
      'global.nav_modules': () => {
        posSound.playClick();
        setCurrentTab('modules');
      },
      'global.nav_users': () => {
        posSound.playClick();
        setCurrentTab('users');
      },
      'global.day_book': () => {
        posSound.playClick();
        setIsDayBookOpen((prev) => !prev);
      },
      'global.contact_book': () => {
        posSound.playClick();
        setIsContactBookOpen((prev) => !prev);
      },
      'global.account_ledger': () => {
        posSound.playClick();
        setIsAccountLedgerOpen((prev) => !prev);
      }
    },
    [
      setCurrentTab,
      setIsQuickMenuOpen,
      setIsHelpOpen,
      setIsMenuOpen,
      setIsAIOpen,
      setIsDayBookOpen,
      setIsContactBookOpen,
      setIsAccountLedgerOpen
    ]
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
    setCurrentTab('billing');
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

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-800 font-sans selection:bg-emerald-600 selection:text-white">
      {/* Top Professional Navbar with Menu Button */}
      <Navbar
        onOpenAI={() => setIsAIOpen(true)}
      />

      {/* Main Workspace: Full width single window (Billing at first!) */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Navigation Menu Bar Drawer (Opens via F1 or Menu button) */}
        <Sidebar
          isOpen={isMenuOpen}
          onClose={() => setIsMenuOpen(false)}
          currentTab={currentTab}
          setTab={setCurrentTab}
        />

        {/* Full-width Single Window */}
        <main className={`flex-1 w-full ${currentTab === 'billing' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          {currentTab === 'billing' && (
            <ModuleAccessGate
              moduleId="billing"
              moduleName="POS Billing Counter"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <BillingPage
                onOpenMenu={() => setIsMenuOpen(true)}
                onOpenHeldBills={() => setIsHeldBillsOpen(true)}
                onSelectSaleForPrint={(s) => setSaleForPrint(s)}
                onOpenAI={() => setIsAIOpen(true)}
              />
            </ModuleAccessGate>
          )}
          {currentTab === 'dashboard' && (
            <ModuleAccessGate
              moduleId="dashboard"
              moduleName="Executive Dashboard"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <DashboardPage
                setTab={setCurrentTab}
                onSelectSaleForPrint={(s) => setSaleForPrint(s)}
              />
            </ModuleAccessGate>
          )}
          {currentTab === 'medicines' && (
            <ModuleAccessGate
              moduleId="medicines"
              moduleName="Medicines & Formulations"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <MedicinesPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'inventory' && (
            <ModuleAccessGate
              moduleId="inventory"
              moduleName="Stock & Expiry Monitor"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <InventoryPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'purchases' && (
            <ModuleAccessGate
              moduleId="purchases"
              moduleName="Inward Purchases"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <PurchasesPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'customers' && (
            <ModuleAccessGate
              moduleId="customers"
              moduleName="Customers & Patients"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <CustomersPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'doctors' && (
            <ModuleAccessGate
              moduleId="doctors"
              moduleName="Doctors Directory"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <DoctorsPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'suppliers' && (
            <ModuleAccessGate
              moduleId="suppliers"
              moduleName="Distributors & Vendors"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <SuppliersPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'returns' && (
            <ModuleAccessGate
              moduleId="patient_returns"
              moduleName="Returns & Credit / Debit Notes"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <ReturnsPage
                initialReturnMode={pendingReturn?.type}
                initialInvoiceNumber={pendingReturn?.invNo}
              />
            </ModuleAccessGate>
          )}
          {currentTab === 'reports' && (
            <ModuleAccessGate
              moduleId="reports"
              moduleName="GST & Financial Reports"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <ReportsPage onSelectSaleForPrint={(s) => setSaleForPrint(s)} />
            </ModuleAccessGate>
          )}
          {currentTab === 'settings' && (
            <ModuleAccessGate
              moduleId="system_settings"
              moduleName="Store Settings"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <SettingsPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'appearance' && (
            <ModuleAccessGate
              moduleId="appearance"
              moduleName="Appearance & Themes"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <AppearanceSettingsPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'modules' && (
            <ModuleAccessGate
              moduleId="system_settings"
              moduleName="Module Activation & Access Control"
              action="manage_settings"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <ModuleManagementPage />
            </ModuleAccessGate>
          )}
          {currentTab === 'users' && (
            <ModuleAccessGate
              moduleId="users"
              moduleName="Staff & Terminal Access"
              action="manage_settings"
              onNavigateHome={() => setCurrentTab('billing')}
              onOpenModuleManager={() => setCurrentTab('modules')}
            >
              <UsersPage />
            </ModuleAccessGate>
          )}
        </main>
      </div>

      {/* Global Thermal Receipt Modal */}
      {saleForPrint && (
        <ThermalReceiptModal
          sale={saleForPrint}
          onClose={() => setSaleForPrint(null)}
          onInitiateReturn={(type, invNo) => {
            setSaleForPrint(null);
            setPendingReturn({ type, invNo });
            setCurrentTab('returns');
          }}
        />
      )}

      {/* Suspended Bills Slide Drawer */}
      <HoldBillsDrawer
        isOpen={isHeldBillsOpen}
        onClose={() => setIsHeldBillsOpen(false)}
      />

      {/* ChatGPT-Style Medical AI Assistant */}
      <AICopilotModal
        isOpen={isAIOpen}
        onClose={() => setIsAIOpen(false)}
        onApplyBillItems={handleApplyAIBillItems}
        onSelectSaleForPrint={(s) => setSaleForPrint(s)}
        setTab={setCurrentTab}
      />

      {/* Quick Menu Command Palette (Ctrl + F1) */}
      <QuickMenuModal
        isOpen={isQuickMenuOpen}
        onClose={() => setIsQuickMenuOpen(false)}
        setTab={setCurrentTab}
        onOpenDayBook={() => setIsDayBookOpen(true)}
        onOpenContactBook={() => setIsContactBookOpen(true)}
        onOpenAccountLedger={() => setIsAccountLedgerOpen(true)}
        onOpenAI={() => setIsAIOpen(true)}
      />

      {/* Day Book Status Modal (Ctrl + Alt + B) */}
      <DayBookModal
        isOpen={isDayBookOpen}
        onClose={() => setIsDayBookOpen(false)}
      />

      {/* General Contact Directory (Ctrl + Alt + G) */}
      <ContactBookModal
        isOpen={isContactBookOpen}
        onClose={() => setIsContactBookOpen(false)}
      />

      {/* Account Ledger Outstanding Modal (Ctrl + Alt + L) */}
      <AccountLedgerModal
        isOpen={isAccountLedgerOpen}
        onClose={() => setIsAccountLedgerOpen(false)}
      />

      {/* Retail Platinum Keyboard Shortcuts Cheatsheet & Customizer */}
      <ShortcutsModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <BillingProvider>
      <ShortcutProvider>
        <AppContent />
      </ShortcutProvider>
    </BillingProvider>
  );
}
