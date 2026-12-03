import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  ArrowRight,
  Zap,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { useAuth } from '../context/AuthContext';
import { useModules } from '../context/ModuleContext';
import { MENU_CATEGORIES, CATEGORY_COLORS, getSortedMenus } from '../config/kmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function Sidebar({ isOpen, onClose, currentTab, currentSubTab, setTab }) {
  const { user } = useAuth();
  const { isModuleEnabled, canViewMenu } = useModules();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [expandedMenus, setExpandedMenus] = useState({});
  const searchInputRef = useRef(null);
  const listContainerRef = useRef(null);

  const role = (user?.role || '').toUpperCase().trim();
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';

  const allMenus = getSortedMenus({ includeDisabled: false });

  // Filter items and nested submenus in real-time according to kmenu.jsx enabled flag, module status & RBAC permissions
  const filteredItems = allMenus
    .map((item) => {
      if (!canViewMenu(item)) return null;

      const visibleSubmenus = (item.submenus || []).filter((sub) => canViewMenu(sub));

      if (!searchQuery.trim()) {
        return { ...item, visibleSubmenus };
      }

      const q = searchQuery.toLowerCase().trim();
      const parentMatches =
        item.name.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q);

      const matchingSubs = visibleSubmenus.filter((s) =>
        s.name.toLowerCase().includes(q)
      );

      if (!parentMatches && matchingSubs.length === 0) return null;

      return {
        ...item,
        visibleSubmenus: parentMatches ? visibleSubmenus : matchingSubs
      };
    })
    .filter(Boolean);

  // Group filtered items by category (preserving order from kmenu.jsx)
  const groupedItems = MENU_CATEGORIES.reduce((acc, cat) => {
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

  const handleSelect = (menuOrSub) => {
    posSound.playClick();
    setTab(menuOrSub.tab, menuOrSub.subTab || null, menuOrSub);
    onClose && onClose();
  };

  const toggleExpand = (e, menuId) => {
    e.stopPropagation();
    posSound.playClick();
    setExpandedMenus((prev) => ({ ...prev, [menuId]: !prev[menuId] }));
  };

  const handleKeyDown = (e) => {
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
      if (filteredItems[selectedIndex]) handleSelect(filteredItems[selectedIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose && onClose();
    }
  };

  let flatIdx = 0;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
        onKeyDown={handleKeyDown}
      >
        <div
          className="relative w-full max-w-xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Gradient Header Banner */}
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
                    Aarogyam Retail POS — {filteredItems.length} menus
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
                  if (e.key === 'F1') {
                    e.preventDefault();
                    e.stopPropagation();
                    onClose && onClose();
                  }
                }}
                placeholder="Search menu, submenu or category..."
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

          {/* Menu Items */}
          <div
            ref={listContainerRef}
            className="flex-1 overflow-y-auto bg-gray-50/80 max-h-[55vh] no-scrollbar"
          >
            {filteredItems.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <div className="text-4xl mb-3">🔍</div>
                <p className="font-bold text-slate-700 text-sm">No results for "{searchQuery}"</p>
                <p className="text-xs text-slate-400">Try billing, inventory, patients or reports</p>
              </div>
            ) : (
              groupedItems.map(({ category, items }) => {
                const catStyle = CATEGORY_COLORS[category] || CATEGORY_COLORS['Main Navigation'];
                return (
                  <div key={category}>
                    <div className="px-4 pt-3 pb-1.5 flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${catStyle.dot}`} />
                      <span className={`text-[10px] font-extrabold uppercase tracking-widest ${catStyle.label}`}>
                        {category}
                      </span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${catStyle.bg} ${catStyle.label}`}>
                        {items.length}
                      </span>
                    </div>

                    <div className="px-2.5 pb-1 space-y-0.5">
                      {items.map((item) => {
                        const Icon = item.icon;
                        const myIdx = flatIdx++;
                        const isSelected = myIdx === selectedIndex;
                        const isCurrent =
                          currentTab === item.tab &&
                          (!item.subTab || currentSubTab === item.subTab);
                        const hasSubmenus = (item.visibleSubmenus || []).length > 0;
                        const isExpanded = Boolean(expandedMenus[item.id] || (searchQuery.trim() && hasSubmenus));

                        return (
                          <div key={item.id} className="space-y-0.5">
                            <div
                              data-selected={isSelected}
                              onClick={() => handleSelect(item)}
                              onMouseEnter={() => setSelectedIndex(myIdx)}
                              className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl cursor-pointer transition-all duration-150 group ${
                                isSelected
                                  ? `${item.softBg} shadow-sm scale-[1.01]`
                                  : isCurrent
                                  ? `${item.softBg} opacity-90`
                                  : 'hover:bg-white hover:shadow-sm'
                              }`}
                            >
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

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className={`font-bold text-sm leading-tight ${isSelected ? 'text-slate-900' : 'text-slate-800'}`}>
                                    {item.name}
                                  </span>
                                  {isAdmin && item.moduleId && !isModuleEnabled(item.moduleId) && (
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

                              {hasSubmenus && (
                                <button
                                  type="button"
                                  onClick={(e) => toggleExpand(e, item.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80 transition"
                                  title="Toggle submenus"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </button>
                              )}

                              <ArrowRight
                                className={`w-4 h-4 shrink-0 transition-all duration-150 ${
                                  isSelected
                                    ? `${item.softText} translate-x-0.5`
                                    : 'text-slate-300 group-hover:text-slate-400'
                                }`}
                              />
                            </div>

                            {/* Nested Submenus from kmenu.jsx */}
                            {hasSubmenus && isExpanded && (
                              <div className="ml-12 mr-2 pl-3 border-l-2 border-slate-200 space-y-0.5 py-1">
                                {item.visibleSubmenus.map((sub) => {
                                  const SubIcon = sub.icon || ArrowRight;
                                  return (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => handleSelect(sub)}
                                      className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-left text-xs font-semibold text-slate-700 hover:bg-white hover:text-slate-900 hover:shadow-2xs transition"
                                    >
                                      <span className="flex items-center gap-2">
                                        <SubIcon className="w-3.5 h-3.5 text-slate-400" />
                                        <span>{sub.name}</span>
                                      </span>
                                      <ArrowRight className="w-3 h-3 text-slate-300" />
                                    </button>
                                  );
                                })}
                              </div>
                            )}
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

          {/* Footer */}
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
