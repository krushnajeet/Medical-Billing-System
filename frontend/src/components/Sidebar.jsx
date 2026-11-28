import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  ShoppingCart,
  LayoutDashboard,
  Pill,
  PackageSearch,
  Truck,
  Users,
  Building2,
  RotateCcw,
  BarChart3,
  Settings,
  ShieldCheck,
  X,
  ArrowRight,
  Zap,
  Stethoscope,
  Palette,
  Shield
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { useAuth } from '../context/AuthContext';
import { useModules } from '../context/ModuleContext';
import GlobalModalPortal from './GlobalModalPortal';

const ALL_MENU_ITEMS = [
  {
    id: 'billing',
    label: 'POS Billing Counter',
    description: 'Fast medicine dispensing, barcode scanning & thermal receipts',
    category: 'Core',
    icon: ShoppingCart,
    gradient: 'from-emerald-400 to-teal-500',
    softBg: 'bg-emerald-50',
    softText: 'text-emerald-700',
    softBorder: 'border-emerald-200',
    activeBg: 'bg-emerald-500',
    hoverBg: 'hover:bg-emerald-50',
    emoji: '🛒'
  },
  {
    id: 'dashboard',
    label: 'Executive Dashboard',
    description: 'Live revenue telemetry, 7-day trend & FEFO stock alerts',
    category: 'Core',
    icon: LayoutDashboard,
    gradient: 'from-cyan-400 to-sky-500',
    softBg: 'bg-cyan-50',
    softText: 'text-cyan-700',
    softBorder: 'border-cyan-200',
    activeBg: 'bg-cyan-500',
    hoverBg: 'hover:bg-cyan-50',
    emoji: '📊'
  },
  {
    id: 'medicines',
    label: 'Medicines & Formulations',
    description: 'Drug salts, OTC/Rx schedules & pack size master list',
    category: 'Inventory',
    icon: Pill,
    gradient: 'from-sky-400 to-blue-500',
    softBg: 'bg-sky-50',
    softText: 'text-sky-700',
    softBorder: 'border-sky-200',
    activeBg: 'bg-sky-500',
    hoverBg: 'hover:bg-sky-50',
    emoji: '💊'
  },
  {
    id: 'inventory',
    label: 'Stock & Expiry Monitor',
    description: 'Batch quantities, cost valuation & near-expiry surveillance',
    category: 'Inventory',
    icon: PackageSearch,
    gradient: 'from-amber-400 to-orange-500',
    softBg: 'bg-amber-50',
    softText: 'text-amber-700',
    softBorder: 'border-amber-200',
    activeBg: 'bg-amber-500',
    hoverBg: 'hover:bg-amber-50',
    emoji: '📦'
  },
  {
    id: 'purchases',
    label: 'Inward Purchases (GRN)',
    description: 'Distributor invoices, challan entry & stock inward',
    category: 'Inventory',
    icon: Truck,
    gradient: 'from-blue-400 to-indigo-500',
    softBg: 'bg-blue-50',
    softText: 'text-blue-700',
    softBorder: 'border-blue-200',
    activeBg: 'bg-blue-500',
    hoverBg: 'hover:bg-blue-50',
    emoji: '🚚'
  },
  {
    id: 'customers',
    label: 'Customers & Khata Ledger',
    description: 'Patient accounts, credit balance & payment history',
    category: 'Parties',
    icon: Users,
    gradient: 'from-violet-400 to-purple-500',
    softBg: 'bg-violet-50',
    softText: 'text-violet-700',
    softBorder: 'border-violet-200',
    activeBg: 'bg-violet-500',
    hoverBg: 'hover:bg-violet-50',
    emoji: '👥'
  },
  {
    id: 'doctors',
    label: 'Doctors Directory',
    description: 'Consulting & referring doctors, specializations & clinic info',
    category: 'Parties',
    icon: Stethoscope,
    gradient: 'from-blue-400 to-indigo-500',
    softBg: 'bg-blue-50',
    softText: 'text-blue-700',
    softBorder: 'border-blue-200',
    activeBg: 'bg-blue-500',
    hoverBg: 'hover:bg-blue-50',
    emoji: '🩺'
  },
  {
    id: 'suppliers',
    label: 'Distributors & Vendors',
    description: 'Pharma distributor directory, payment status & contacts',
    category: 'Parties',
    icon: Building2,
    gradient: 'from-purple-400 to-fuchsia-500',
    softBg: 'bg-purple-50',
    softText: 'text-purple-700',
    softBorder: 'border-purple-200',
    activeBg: 'bg-purple-500',
    hoverBg: 'hover:bg-purple-50',
    emoji: '🏢'
  },
  {
    id: 'returns',
    label: 'Returns & Credit / Debit Notes',
    description: 'Patient returns, vendor debit notes, credit notes & batch adjustments',
    category: 'Parties',
    icon: RotateCcw,
    gradient: 'from-orange-400 to-red-500',
    softBg: 'bg-orange-50',
    softText: 'text-orange-700',
    softBorder: 'border-orange-200',
    activeBg: 'bg-orange-500',
    hoverBg: 'hover:bg-orange-50',
    emoji: '↩️'
  },
  {
    id: 'reports',
    label: 'GST & Financial Reports',
    description: 'GSTR-1 tax analysis, velocity rankings & CSV exports',
    category: 'Governance',
    icon: BarChart3,
    gradient: 'from-teal-400 to-emerald-500',
    softBg: 'bg-teal-50',
    softText: 'text-teal-700',
    softBorder: 'border-teal-200',
    activeBg: 'bg-teal-500',
    hoverBg: 'hover:bg-teal-50',
    emoji: '📈'
  },
  {
    id: 'settings',
    label: 'Store Settings',
    description: 'GSTIN, drug license, UPI QR & thermal print config',
    category: 'Governance',
    icon: Settings,
    gradient: 'from-slate-400 to-gray-500',
    softBg: 'bg-slate-50',
    softText: 'text-slate-700',
    softBorder: 'border-slate-200',
    activeBg: 'bg-slate-500',
    hoverBg: 'hover:bg-slate-50',
    emoji: '⚙️'
  },
  {
    id: 'appearance',
    label: 'Appearance & Themes',
    description: 'Customize colors, typography, layout density & dark mode',
    category: 'Governance',
    icon: Palette,
    gradient: 'from-emerald-400 to-teal-500',
    softBg: 'bg-emerald-50',
    softText: 'text-emerald-700',
    softBorder: 'border-emerald-200',
    activeBg: 'bg-emerald-500',
    hoverBg: 'hover:bg-emerald-50',
    emoji: '🎨'
  },
  {
    id: 'modules',
    label: 'Module Activation & Access',
    description: 'Centralized module activation, role permissions & dependency rules',
    category: 'Governance',
    icon: Shield,
    gradient: 'from-indigo-500 to-purple-600',
    softBg: 'bg-indigo-50',
    softText: 'text-indigo-700',
    softBorder: 'border-indigo-200',
    activeBg: 'bg-indigo-600',
    hoverBg: 'hover:bg-indigo-50',
    emoji: '🛡️'
  },
  {
    id: 'users',
    label: 'Staff & Terminal Access',
    description: 'Pharmacist, cashier & admin terminal login control',
    category: 'Governance',
    icon: ShieldCheck,
    gradient: 'from-rose-400 to-pink-500',
    softBg: 'bg-rose-50',
    softText: 'text-rose-700',
    softBorder: 'border-rose-200',
    activeBg: 'bg-rose-500',
    hoverBg: 'hover:bg-rose-50',
    emoji: '🔐'
  }
];

const CATEGORY_ORDER = ['Core', 'Inventory', 'Parties', 'Governance'];
const CATEGORY_COLORS = {
  Core:       { dot: 'bg-emerald-500', label: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
  Inventory:  { dot: 'bg-blue-500',    label: 'text-blue-700',    bg: 'bg-blue-50 border-blue-200'    },
  Parties:    { dot: 'bg-violet-500',  label: 'text-violet-700',  bg: 'bg-violet-50 border-violet-200' },
  Governance: { dot: 'bg-slate-500',   label: 'text-slate-700',   bg: 'bg-slate-50 border-slate-200'   },
};

export default function Sidebar({ isOpen, onClose, currentTab, setTab }) {
  const { user } = useAuth();
  const { isModuleEnabled, canAccessModule } = useModules();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const searchInputRef = useRef(null);
  const listContainerRef = useRef(null);

  const role = (user?.role || '').toUpperCase().trim();
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';

  // Filter items in real-time according to module activation and user permissions
  const filteredItems = ALL_MENU_ITEMS.filter((item) => {
    let mid = item.id;
    if (mid === 'returns') mid = 'patient_returns';

    const enabled = isModuleEnabled(mid);
    const accessible = canAccessModule(mid);

    // Normal users must NEVER see disabled modules or modules they cannot access (Requirement 2)
    if (!isAdmin) {
      if (!enabled || !accessible) return false;
    }

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  // Group filtered items by category (preserving order)
  const groupedItems = CATEGORY_ORDER.reduce((acc, cat) => {
    const items = filteredItems.filter((i) => i.category === cat);
    if (items.length) acc.push({ category: cat, items });
    return acc;
  }, []);

  // Focus search input when menu opens
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedIndex(0);
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Keep selected item visible
  useEffect(() => {
    if (listContainerRef.current) {
      const activeEl = listContainerRef.current.querySelector('[data-selected="true"]');
      if (activeEl) activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  const handleSelect = (id) => {
    posSound.playClick();
    setTab(id);
    onClose && onClose();
  };

  const handleKeyDown = (e) => {
    // F1 closes the menu (and prevents browser's native "Help" page)
    if (e.key === 'F1') {
      e.preventDefault();
      e.stopPropagation();
      onClose && onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filteredItems.length ? (prev + 1) % filteredItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (filteredItems.length ? (prev - 1 + filteredItems.length) % filteredItems.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) handleSelect(filteredItems[selectedIndex].id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose && onClose();
    }
  };

  // Flat index tracker for keyboard nav across groups
  let flatIdx = 0;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
        onKeyDown={handleKeyDown}
      >
        {/* Menu Card */}
        <div
          className="relative w-full max-w-xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
        {/* ── Gradient Header Banner ── */}
        <div className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 px-5 pt-5 pb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/25 backdrop-blur-sm flex items-center justify-center shadow-sm">
                <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
              </div>
              <div>
                <h2 className="font-extrabold text-white text-base leading-none tracking-tight">
                  Navigation Menu
                </h2>
                <p className="text-white/75 text-[11px] font-medium mt-0.5">
                  Aarogyam Retail POS — {filteredItems.length} modules
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition-all active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setSelectedIndex(0); }}
              onKeyDown={(e) => {
                // Prevent browser help page and close menu on F1
                if (e.key === 'F1') {
                  e.preventDefault();
                  e.stopPropagation();
                  onClose && onClose();
                }
              }}
              placeholder="Search module by name or category..."
              className="w-full bg-white/95 backdrop-blur-sm border-0 rounded-xl pl-10 pr-4 py-2.5 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-white/60 shadow-sm transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); searchInputRef.current?.focus(); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* ── Menu Items ── */}
        <div
          ref={listContainerRef}
          className="flex-1 overflow-y-auto bg-gray-50/80 max-h-[55vh] no-scrollbar"
        >
          {filteredItems.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <div className="text-4xl mb-3">🔍</div>
              <p className="font-bold text-slate-700 text-sm">No results for "{searchQuery}"</p>
              <p className="text-xs text-slate-400">Try billing, inventory, customers or reports</p>
            </div>
          ) : (
            groupedItems.map(({ category, items }) => {
              const catStyle = CATEGORY_COLORS[category] || CATEGORY_COLORS.Core;
              return (
                <div key={category}>
                  {/* Category Header */}
                  <div className="px-4 pt-3 pb-1.5 flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${catStyle.dot}`} />
                    <span className={`text-[10px] font-extrabold uppercase tracking-widest ${catStyle.label}`}>
                      {category}
                    </span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${catStyle.bg} ${catStyle.label}`}>
                      {items.length}
                    </span>
                  </div>

                  {/* Items in this category */}
                  <div className="px-2.5 pb-1 space-y-0.5">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const myIdx = flatIdx++;
                      const isSelected = myIdx === selectedIndex;
                      const isCurrent = currentTab === item.id;

                      return (
                        <div
                          key={item.id}
                          data-selected={isSelected}
                          onClick={() => handleSelect(item.id)}
                          onMouseEnter={() => setSelectedIndex(myIdx)}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl cursor-pointer transition-all duration-150 group ${
                            isSelected
                              ? `${item.softBg} shadow-sm scale-[1.01]`
                              : isCurrent
                              ? `${item.softBg} opacity-90`
                              : `hover:bg-white hover:shadow-sm`
                          }`}
                        >
                          {/* Icon badge */}
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all duration-150 ${
                              isSelected
                                ? `bg-gradient-to-br ${item.gradient} shadow-md`
                                : isCurrent
                                ? `bg-gradient-to-br ${item.gradient} opacity-80`
                                : `${item.softBg} border ${item.softBorder} group-hover:bg-gradient-to-br group-hover:${item.gradient}`
                            }`}
                          >
                            <Icon
                              className={`w-5 h-5 transition-colors ${
                                isSelected || isCurrent
                                  ? 'text-white'
                                  : `${item.softText} group-hover:text-white`
                              }`}
                              strokeWidth={2.2}
                            />
                          </div>

                          {/* Text */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`font-bold text-sm leading-tight ${isSelected ? 'text-slate-900' : 'text-slate-800'}`}>
                                {item.label}
                              </span>
                              {!isModuleEnabled(item.id === 'returns' ? 'patient_returns' : item.id) && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300 uppercase">
                                  OFF
                                </span>
                              )}
                              {isCurrent && (
                                <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-gradient-to-r ${item.gradient} text-white uppercase tracking-wide`}>
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5 leading-relaxed">
                              {item.description}
                            </p>
                          </div>

                          {/* Arrow */}
                          <ArrowRight
                            className={`w-4 h-4 shrink-0 transition-all duration-150 ${
                              isSelected
                                ? `${item.softText} translate-x-0.5`
                                : 'text-slate-300 group-hover:text-slate-400'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
          <div className="h-2" />
        </div>

        {/* ── Footer ── */}
        <div className="px-4 py-3 bg-white border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <kbd className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-500 font-mono text-[10px]">↑↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-500 font-mono text-[10px]">↵</kbd>
              Open
            </span>
            <span className="flex items-center gap-1">
              <kbd className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-500 font-mono text-[10px]">Esc</kbd>
              Close
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-medium">
            Press <kbd className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-500 font-mono text-[10px]">F1</kbd> to toggle
          </span>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
