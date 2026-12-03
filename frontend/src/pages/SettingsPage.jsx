import React, { useState, useEffect } from 'react';
import {
  Settings, ChevronRight, Search, Keyboard
} from 'lucide-react';
import { useContextShortcuts } from '../context/ShortcutContext';
import { useModules } from '../context/ModuleContext';
import { posSound } from '../utils/sound';
import { MENU_IDS, getMenuName, getSettingsSubmenus } from '../config/kmenu';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

// Settings sub-pages
import GeneralSettings from './settings/GeneralSettings';
import BillingSettings from './settings/BillingSettings';
import InventorySettings from './settings/InventorySettings';
import BackupRestoreSettings from './settings/BackupRestoreSettings';
import AppearanceSettingsPage from './AppearanceSettingsPage';
import SecuritySettings from './settings/SecuritySettings';

function PageFor({ category, onOpenShortcuts }) {
  switch (category) {
    case 'general':    return <GeneralSettings />;
    case 'appearance': return <AppearanceSettingsPage embedded initialSection="presets" />;
    case 'fonts':      return <AppearanceSettingsPage embedded initialSection="fonts" />;
    case 'billing':    return <BillingSettings />;
    case 'inventory':  return <InventorySettings />;
    case 'security':   return <SecuritySettings />;
    case 'backup':     return <BackupRestoreSettings />;
    case 'shortcuts':
      return (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Keyboard className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">
              {getWindowTitle(WINDOW_IDS.SHORTCUT_SETTINGS, 'Shortcut Settings')}
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              View, customize, or reset keyboard hotkeys across billing, inventory, returns, and navigation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              posSound.playClick();
              onOpenShortcuts && onOpenShortcuts();
            }}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition"
          >
            Open {getWindowTitle(WINDOW_IDS.SHORTCUT_SETTINGS, 'Shortcut Settings')}
          </button>
        </div>
      );
    default:
      return <div className="text-xs text-slate-400 py-10 text-center">Select a settings category</div>;
  }
}

export default function SettingsPage({ initialCategory = null, navTs = 0, onOpenShortcuts }) {
  const { canViewMenu, canOpenWindow } = useModules();
  const [activeCategory, setActiveCategory] = useState(initialCategory || 'general');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
    }
  }, [initialCategory, navTs]);

  useContextShortcuts('settings', {
    'settings.save': () => {},
    'settings.backup': () => {
      if (canOpenWindow(WINDOW_IDS.BACKUP_SETTINGS)) {
        setActiveCategory('backup');
        posSound.playClick();
      }
    },
  }, [canOpenWindow]);

  const navItems = getSettingsSubmenus().filter((item) => {
    if (!canViewMenu(item)) return false;
    if (item.windowId && !canOpenWindow(item.windowId)) return false;
    return true;
  });

  const filteredNav = navItems.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (item.shortLabel || item.name).toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q)
    );
  });

  const activeNavItem = navItems.find((i) => i.subTab === activeCategory);
  const activeTitle = activeNavItem?.windowId
    ? getWindowTitle(activeNavItem.windowId, activeNavItem.name)
    : activeNavItem?.name || activeCategory;

  return (
    <div className="flex h-full min-h-0 select-none animate-fade-in" style={{ maxHeight: 'calc(100vh - 64px)' }}>
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 bg-slate-50 border-r border-slate-200 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center gap-2 mb-3">
            <Settings className="w-5 h-5 text-slate-700" />
            <h2 className="font-black text-slate-900 text-sm">
              {getMenuName(MENU_IDS.SETTINGS, 'Settings')}
            </h2>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search settings…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {filteredNav.map((item) => {
            const Icon = item.icon || Settings;
            const catId = item.subTab;
            const active = activeCategory === catId;
            return (
              <button
                key={item.id}
                onClick={() => {
                  posSound.playClick();
                  setActiveCategory(catId);
                  setSearchQuery('');
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition group ${
                  active
                    ? 'bg-white border border-slate-200 shadow-sm'
                    : 'hover:bg-white hover:border hover:border-slate-200'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${active ? 'bg-slate-900' : 'bg-slate-100 group-hover:bg-slate-200'}`}>
                  <Icon className={`w-4 h-4 ${active ? 'text-white' : (item.color || 'text-slate-600')}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className={`text-xs font-black truncate ${active ? 'text-slate-900' : 'text-slate-700'}`}>
                    {item.name}
                  </div>
                  <div className="text-xs text-slate-400 truncate">{item.description}</div>
                </div>
                {active && <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 text-center">
          <p className="text-xs text-slate-400">Aarogyam ERP v2.0</p>
        </div>
      </aside>

      {/* Content Area */}
      <main className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
        <div className="max-w-4xl mx-auto">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 mb-5 text-xs text-slate-500">
            <Settings className="w-3.5 h-3.5" />
            <span>{getMenuName(MENU_IDS.SETTINGS, 'Settings')}</span>
            <ChevronRight className="w-3 h-3" />
            <span className="font-bold text-slate-900">{activeTitle}</span>
          </div>

          <PageFor category={activeCategory} onOpenShortcuts={onOpenShortcuts} />
        </div>
      </main>
    </div>
  );
}
