import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Command,
  ShoppingCart,
  Truck,
  RotateCcw,
  Boxes,
  Users,
  Building2,
  BarChart3,
  BookOpen,
  FileSpreadsheet,
  Download,
  Upload,
  Sparkles,
  X,
  CreditCard,
  DollarSign,
  Palette,
  Shield
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { useAuth } from '../context/AuthContext';
import GlobalModalPortal from './GlobalModalPortal';

export default function QuickMenuModal({
  isOpen,
  onClose,
  setTab,
  onOpenDayBook,
  onOpenContactBook,
  onOpenAccountLedger,
  onOpenAI
}) {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  const { isModuleEnabled, canAccessModule } = useModules();
  const { user } = useAuth();
  const role = (user?.role || '').toUpperCase().trim();
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';

  const menuOptions = [
    {
      id: 'billing',
      moduleId: 'billing',
      title: 'Voucher Entry - Counter Sale',
      category: 'Transactions',
      hotkey: 'F8 / F11',
      icon: ShoppingCart,
      action: () => setTab('billing')
    },
    {
      id: 'purchases',
      moduleId: 'purchases',
      title: 'Voucher Entry - Inward Purchase',
      category: 'Transactions',
      hotkey: 'F9',
      icon: Truck,
      action: () => setTab('purchases')
    },
    {
      id: 'returns',
      moduleId: 'patient_returns',
      title: 'Voucher Entry - Sales Return & Credit Note',
      category: 'Transactions',
      hotkey: 'F10',
      icon: RotateCcw,
      action: () => setTab('returns')
    },
    {
      id: 'daybook',
      moduleId: 'accounts',
      title: 'Day Book (Cash & Register Summary)',
      category: 'Accounting',
      hotkey: 'Ctrl+Alt+B',
      icon: DollarSign,
      action: () => onOpenDayBook && onOpenDayBook()
    },
    {
      id: 'account_ledger',
      moduleId: 'accounts',
      title: 'Account Ledger (Party Outstanding Due)',
      category: 'Accounting',
      hotkey: 'Ctrl+Alt+L',
      icon: CreditCard,
      action: () => onOpenAccountLedger && onOpenAccountLedger()
    },
    {
      id: 'contacts',
      moduleId: 'customers',
      title: 'General Contact Book (Customers & Suppliers)',
      category: 'Directories',
      hotkey: 'Ctrl+Alt+G',
      icon: Users,
      action: () => onOpenContactBook && onOpenContactBook()
    },
    {
      id: 'inventory',
      moduleId: 'inventory',
      title: 'Product Stock & Expiry Surveillance',
      category: 'Inventory',
      hotkey: 'Ctrl+Alt+K',
      icon: Boxes,
      action: () => setTab('inventory')
    },
    {
      id: 'reports',
      moduleId: 'reports',
      title: 'Criterion Sale & GST Tax Report',
      category: 'Reports',
      hotkey: 'Ctrl+Alt+I',
      icon: BarChart3,
      action: () => setTab('reports')
    },
    {
      id: 'ai_copilot',
      moduleId: 'ai_copilot',
      title: 'ChatGPT Medical AI Assistant',
      category: 'AI Assistant',
      hotkey: 'Ctrl+Space / F4',
      icon: Sparkles,
      action: () => onOpenAI && onOpenAI()
    },
    {
      id: 'customers',
      moduleId: 'customers',
      title: 'Customer Info & Loyalty Accounts',
      category: 'Directories',
      hotkey: 'Alt+H',
      icon: Users,
      action: () => setTab('customers')
    },
    {
      id: 'suppliers',
      moduleId: 'suppliers',
      title: 'Supplier Info & Distributor Directory',
      category: 'Directories',
      hotkey: 'F9',
      icon: Building2,
      action: () => setTab('suppliers')
    },
    {
      id: 'stock_adjust',
      moduleId: 'inventory',
      title: 'Opening Stock & Adjustment Entry',
      category: 'Inventory',
      hotkey: 'Shift+F10',
      icon: Boxes,
      action: () => setTab('inventory')
    },
    {
      id: 'appearance',
      moduleId: 'appearance',
      title: 'Appearance, Themes & UI Customization',
      category: 'Settings',
      hotkey: 'Alt+A',
      icon: Palette,
      action: () => setTab('appearance')
    },
    {
      id: 'modules',
      moduleId: 'system_settings',
      title: 'Module Activation & Access Control',
      category: 'Administration',
      hotkey: 'Ctrl+Shift+M',
      icon: Shield,
      action: () => setTab('modules')
    }
  ];

  const filtered = menuOptions.filter((item) => {
    const modId = item.moduleId || item.id;
    // Check module status and access
    if (canAccessModule && !canAccessModule(modId)) return false;
    if (isModuleEnabled && !isModuleEnabled(modId) && !isAdmin) return false;

    return (
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase()) ||
      item.hotkey.toLowerCase().includes(search.toLowerCase())
    );
  });

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(filtered.length, 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % Math.max(filtered.length, 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          posSound.playClick();
          filtered[selectedIndex].action();
          onClose();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filtered, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Command Search Bar */}
          <div className="shrink-0 p-4 sm:p-5 border-b border-slate-200 flex items-center gap-3.5 bg-slate-50">
            <Command className="w-5 h-5 text-emerald-600 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Type command, report, or jump to window..."
              className="w-full bg-transparent text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Options List with Arrow Key Selection */}
          <div className="overflow-y-auto p-3 space-y-1.5 flex-1 min-h-0">
            {filtered.length === 0 ? (
              <div className="py-14 text-center text-slate-400 text-xs">
                No matching commands or vouchers found.
              </div>
            ) : (
              filtered.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === selectedIndex;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      posSound.playClick();
                      item.action();
                      onClose();
                    }}
                    className={`flex items-center justify-between p-3.5 rounded-2xl cursor-pointer transition select-none ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 translate-x-1'
                        : 'hover:bg-slate-100/80 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className={`font-bold text-sm ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                          {item.title}
                        </div>
                        <div className={`text-xs ${isSelected ? 'text-emerald-100' : 'text-slate-400'}`}>
                          {item.category}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                          isSelected
                            ? 'bg-emerald-700 text-emerald-100 border-emerald-500'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {item.hotkey}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Status Footer */}
          <div className="shrink-0 p-3 bg-slate-50 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between font-sans">
            <span>Quick Command Palette</span>
            <span>{filtered.length} actions available</span>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
