import React, { useState, useEffect, useRef } from 'react';
import {
  Keyboard,
  X,
  Search,
  RotateCcw,
  AlertTriangle,
  Check,
  Edit2,
  Lock,
  Sliders,
  Sparkles,
  Command,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { useShortcuts } from '../context/ShortcutContext';
import { CATEGORIES_ORDER } from '../utils/shortcutRegistry';
import { formatKeyForDisplay, normalizeKeyEvent } from '../utils/shortcutManager';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function ShortcutsModal({ isOpen, onClose }) {
  const {
    shortcuts,
    updateShortcutKey,
    resetShortcutKey,
    resetAllShortcuts,
    conflicts
  } = useShortcuts();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [editingShortcutId, setEditingShortcutId] = useState(null);
  const [recordedKey, setRecordedKey] = useState('');
  const [rebindError, setRebindError] = useState('');
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setSelectedCategory('All');
      setEditingShortcutId(null);
      setRecordedKey('');
      setRebindError('');
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Key recording listener when in rebind mode
  useEffect(() => {
    if (!editingShortcutId) return;

    const handleRecord = (e) => {
      e.preventDefault();
      e.stopPropagation();

      // Escape cancels recording
      if (e.key === 'Escape') {
        setEditingShortcutId(null);
        setRecordedKey('');
        setRebindError('');
        return;
      }

      const seq = normalizeKeyEvent(e);
      if (seq) {
        setRecordedKey(seq);
        setRebindError('');
      }
    };

    window.addEventListener('keydown', handleRecord, true);
    return () => window.removeEventListener('keydown', handleRecord, true);
  }, [editingShortcutId]);

  if (!isOpen) return null;

  // Filtered shortcuts
  const filteredShortcuts = shortcuts.filter((sc) => {
    const matchesCategory =
      selectedCategory === 'All' || sc.category === selectedCategory;
    if (!matchesCategory) return false;

    if (!search.trim()) return true;
    const q = search.toLowerCase().trim();
    return (
      sc.label.toLowerCase().includes(q) ||
      sc.description.toLowerCase().includes(q) ||
      sc.currentKey.toLowerCase().includes(q) ||
      formatKeyForDisplay(sc.currentKey).toLowerCase().includes(q) ||
      sc.category.toLowerCase().includes(q) ||
      sc.context.toLowerCase().includes(q)
    );
  });

  // Group by category
  const groupedCategories = CATEGORIES_ORDER.map((cat) => ({
    name: cat,
    items: filteredShortcuts.filter((s) => s.category === cat)
  })).filter((group) => group.items.length > 0);

  const handleSaveRebind = () => {
    if (!recordedKey) return;
    const res = updateShortcutKey(editingShortcutId, recordedKey);
    if (!res.success) {
      setRebindError(res.error || 'Failed to rebind shortcut');
      posSound.playWarning();
    } else {
      setEditingShortcutId(null);
      setRecordedKey('');
      setRebindError('');
    }
  };

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md select-none animate-fade-in"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white flex items-center justify-between border-b border-slate-700/80">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-400 flex items-center justify-center shadow-inner shrink-0">
                <Keyboard className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <h3 className="font-extrabold text-base tracking-tight text-white flex items-center gap-2">
                  {getWindowTitle(WINDOW_IDS.SHORTCUT_SETTINGS, 'Shortcut Settings')}
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold tracking-wider">
                    Full Coverage Active
                  </span>
                </h3>
                <p className="text-xs text-slate-300 font-medium">
                  Operate every workstation and dialog using professional retail keyboard shortcuts
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Reset all keyboard shortcuts to system factory defaults?')) {
                    resetAllShortcuts();
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors"
                title="Reset all customized shortcuts"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Subheader: Search & Category Pills */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search shortcuts by action, key (e.g. F2, Ctrl+N), or module..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs text-slate-800 font-medium placeholder:text-slate-400"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="text-xs font-mono text-slate-500 bg-white px-3 py-2 rounded-xl border border-slate-200 shrink-0">
                {filteredShortcuts.length} Shortcuts
              </div>
            </div>

            {/* Category filter pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors shrink-0 ${
                  selectedCategory === 'All'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                All Modules
              </button>
              {CATEGORIES_ORDER.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {conflicts.length > 0 && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Shortcut Conflict Detected:</strong> Multiple actions share the same key sequence. Use the rebind button to resolve collisions.
                </span>
              </div>
            )}
          </div>

          {/* Rebind Modal Overlay when editing */}
          {editingShortcutId && (
            <div className="p-4 bg-indigo-50 border-b border-indigo-200 shrink-0 flex items-center justify-between gap-4 animate-fade-in">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-indigo-950">
                    Rebind Key: {shortcuts.find((s) => s.id === editingShortcutId)?.label}
                  </div>
                  <div className="text-[11px] text-indigo-700">
                    Press any key combination on your keyboard now (e.g. F2, Ctrl+Alt+S, Alt+Insert)...
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="px-3 py-1.5 bg-white rounded-lg border-2 border-indigo-500 font-mono text-sm font-black text-indigo-700 min-w-[120px] text-center shadow-inner">
                  {recordedKey ? formatKeyForDisplay(recordedKey) : 'Press key...'}
                </div>
                <button
                  type="button"
                  onClick={handleSaveRebind}
                  disabled={!recordedKey}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingShortcutId(null);
                    setRecordedKey('');
                    setRebindError('');
                  }}
                  className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
              </div>

              {rebindError && (
                <div className="text-xs text-rose-600 font-bold col-span-full">
                  {rebindError}
                </div>
              )}
            </div>
          )}

          {/* Shortcuts List Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {groupedCategories.length === 0 ? (
              <div className="text-center py-12 text-slate-400 space-y-2">
                <Keyboard className="w-10 h-10 mx-auto text-slate-300" />
                <p className="text-sm font-semibold">No shortcuts match your search query.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategory('All');
                  }}
                  className="text-xs text-indigo-600 font-bold hover:underline"
                >
                  Clear search filters
                </button>
              </div>
            ) : (
              groupedCategories.map((group) => (
                <div key={group.name} className="space-y-2.5">
                  <div className="flex items-center gap-2 pb-1 border-b border-slate-200">
                    <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                      {group.name}
                    </h4>
                    <span className="text-[11px] text-slate-400 font-mono">
                      ({group.items.length})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {group.items.map((sc) => (
                      <div
                        key={sc.id}
                        className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          sc.isCustomized
                            ? 'bg-amber-50/60 border-amber-200'
                            : 'bg-white hover:bg-slate-50 border-slate-200/90 shadow-sm'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-900 truncate">
                              {sc.label}
                            </span>
                            {sc.isCustomized && (
                              <span className="text-[9px] uppercase font-mono px-1.5 py-0.2 rounded bg-amber-200 text-amber-800 font-bold">
                                Custom
                              </span>
                            )}
                            <span className="text-[10px] font-mono text-slate-400 px-1.5 py-0.2 rounded bg-slate-100 border border-slate-200">
                              {sc.context}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-1">
                            {sc.description}
                          </p>
                        </div>

                        {/* Key Badge & Action Controls */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <kbd className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-extrabold shadow-sm border border-slate-700 min-w-[70px] text-center tracking-wide">
                            {formatKeyForDisplay(sc.currentKey)}
                          </kbd>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingShortcutId(sc.id);
                              setRecordedKey('');
                              setRebindError('');
                            }}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Rebind shortcut key"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {sc.isCustomized && (
                            <button
                              type="button"
                              onClick={() => resetShortcutKey(sc.id)}
                              className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                              title="Reset to default key"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-3.5 bg-slate-100 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-4 text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono font-bold text-slate-700">
                  Ctrl + /
                </kbd>{' '}
                or{' '}
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono font-bold text-slate-700">
                  ?
                </kbd>{' '}
                Open Help
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono font-bold text-slate-700">
                  Esc
                </kbd>{' '}
                Close Window
              </span>
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Permissions & Module Protection Active
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
