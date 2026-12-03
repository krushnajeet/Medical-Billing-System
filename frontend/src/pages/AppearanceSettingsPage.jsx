import React, { useState, useRef, useEffect } from 'react';
import { useContextShortcuts } from '../context/ShortcutContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import {
  Palette,
  Sparkles,
  Check,
  RefreshCw,
  Undo2,
  Save,
  Download,
  Upload,
  Sliders,
  Type,
  Square,
  Layout,
  Table as TableIcon,
  CheckSquare,
  Eye,
  ShieldAlert,
  Sun,
  Moon,
  Contrast,
  ChevronRight,
  Copy,
  Trash2,
  Edit3,
  Plus,
  HelpCircle,
  Monitor
} from 'lucide-react';
import { useTheme, PRESET_THEMES, calculateContrastRatio } from '../context/ThemeContext';
import { posSound } from '../utils/sound';

export default function AppearanceSettingsPage({ embedded = false, initialSection = 'presets' }) {
  const {
    theme,
    savedTheme,
    hasUnsavedChanges,
    selectPresetTheme,
    updateColor,
    updateSetting,
    applyChanges,
    saveChanges,
    cancelChanges,
    resetSection,
    restoreDefaultAppearance,
    saveAsCustomTheme,
    deleteCustomTheme,
    renameCustomTheme,
    duplicateCustomTheme,
    exportThemeJSON,
    importThemeJSON
  } = useTheme();

  // Active section tab
  const [activeSection, setActiveSection] = useState(initialSection || 'presets');

  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection]);

  // Centralized Shortcuts Registration for Appearance
  useContextShortcuts(
    'appearance',
    {
      'appearance.toggle_dark': () => {
        posSound.playClick();
        updateSetting('darkMode', !theme.darkMode);
      },
      'appearance.reset_defaults': () => {
        if (window.confirm('Restore system default appearance settings?')) {
          posSound.playClick();
          restoreDefaultAppearance();
        }
      },
      'appearance.save': () => {
        posSound.playSuccess();
        saveChanges();
      }
    },
    [theme.darkMode, updateSetting, restoreDefaultAppearance, saveChanges]
  );

  // Custom theme dialog state
  const [customThemeName, setCustomThemeName] = useState('');
  const [isSavingCustom, setIsSavingCustom] = useState(false);
  const [editingCustomId, setEditingCustomId] = useState(null);
  const [editingCustomName, setEditingCustomName] = useState('');

  // Import file ref
  const fileInputRef = useRef(null);

  // Live preview interactive state
  const [previewSampleInput, setPreviewSampleInput] = useState('Paracetamol 650mg');
  const [previewSelectedRow, setPreviewSelectedRow] = useState(0);

  const SECTIONS = [
    { id: 'presets', label: 'Theme & Presets', icon: Palette, desc: '8 curated medical themes & custom themes' },
    { id: 'colors', label: 'Color Shades', icon: Sparkles, desc: '24 individual brand, UI & status colors' },
    { id: 'fonts', label: 'Font Sizes', icon: Type, desc: 'Global base size & hierarchy scaling' },
    { id: 'typography', label: 'Font Family & Style', icon: Sliders, desc: 'System font family & font weight' },
    { id: 'buttons', label: 'Button Styling', icon: Square, desc: 'Corner radius, heights, styles & borders' },
    { id: 'sidebar', label: 'Sidebar Navigation', icon: Layout, desc: 'Width slider, compact modes & colors' },
    { id: 'tables', label: 'Tables & Data Grids', icon: TableIcon, desc: 'Density, striping, row highlights & borders' },
    { id: 'forms', label: 'Forms & Inputs', icon: CheckSquare, desc: 'Height, radius, focus rings & borders' },
    { id: 'cards', label: 'Dashboard & Cards', icon: Layout, desc: 'Card radius, soft shadows & padding' },
    { id: 'dialogs', label: 'Windows & Dialogs', icon: Eye, desc: 'Backdrop blur, radius & title bar' },
    { id: 'layout', label: 'Layout & Spacing', icon: Sliders, desc: 'Screen density, margins & section gaps' },
    { id: 'accessibility', label: 'Accessibility', icon: ShieldAlert, desc: 'High contrast, large text & focus outlines' }
  ];

  // Helper for WCAG contrast evaluation
  const renderContrastBadge = (fgHex, bgHex) => {
    const ratio = calculateContrastRatio(fgHex, bgHex);
    let level = 'AAA';
    let badgeClass = 'bg-emerald-100 text-emerald-800 border-emerald-300';

    if (ratio < 3.0) {
      level = 'Fail';
      badgeClass = 'bg-rose-100 text-rose-800 border-rose-300';
    } else if (ratio < 4.5) {
      level = 'AA Large';
      badgeClass = 'bg-amber-100 text-amber-800 border-amber-300';
    } else if (ratio < 7.0) {
      level = 'AA';
      badgeClass = 'bg-sky-100 text-sky-800 border-sky-300';
    }

    return (
      <span
        title={`Contrast: ${ratio}:1 (${level})`}
        className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border ${badgeClass}`}
      >
        {ratio}:1 ({level})
      </span>
    );
  };

  const handleImportFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        importThemeJSON(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveCustomThemeSubmit = (e) => {
    e.preventDefault();
    if (!customThemeName.trim()) return;
    saveAsCustomTheme(customThemeName.trim());
    setCustomThemeName('');
    setIsSavingCustom(false);
  };

  const handleRenameCustomThemeSubmit = (customId) => {
    if (!editingCustomName.trim()) return;
    renameCustomTheme(customId, editingCustomName.trim());
    setEditingCustomId(null);
    setEditingCustomName('');
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto select-none animate-fade-in text-slate-800 pb-20">
      {/* Hidden File Input for JSON Theme Import */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImportFileChange}
        accept=".json"
        className="hidden"
      />

      {/* Top Application Header & Quick Action Bar */}
      <div className="bg-white rounded-2xl p-4 lg:p-5 border border-slate-200/90 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
            <Palette className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                {activeSection === 'fonts' || activeSection === 'typography'
                  ? getWindowTitle(WINDOW_IDS.FONT_SETTINGS, 'Font Settings')
                  : getWindowTitle(WINDOW_IDS.THEME_SETTINGS, 'Theme Settings')}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Active: {PRESET_THEMES[theme.activeThemeId]?.name || theme.activeThemeId}
              </span>
              {hasUnsavedChanges && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  Unsaved Changes
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize complete application colors, typography, button ergonomics, table density, and live UI preview.
            </p>
          </div>
        </div>

        {/* Global Toolbar Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={applyChanges}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors shadow-sm"
            title="Apply live preview to entire window"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Apply Live
          </button>

          <button
            type="button"
            onClick={cancelChanges}
            disabled={!hasUnsavedChanges}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-colors shadow-sm ${
              hasUnsavedChanges
                ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
            title="Revert all unsaved tweaks back to current saved state"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Cancel Changes
          </button>

          <button
            type="button"
            onClick={saveChanges}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md shadow-emerald-600/25 active:scale-95"
            title="Permanently save appearance settings across restarts"
          >
            <Save className="w-3.5 h-3.5" />
            Save Changes
          </button>

          <div className="h-6 w-px bg-slate-200 mx-1"></div>

          <button
            type="button"
            onClick={exportThemeJSON}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
            title="Export Theme as JSON file"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
            title="Import Theme from JSON file"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>

          <button
            type="button"
            onClick={restoreDefaultAppearance}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-rose-200 bg-rose-50/60 hover:bg-rose-100/80 text-rose-700 transition-colors"
            title="Reset complete system to factory default Light Clean theme"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Restore Factory Defaults
          </button>
        </div>
      </div>

      {/* Main Split Interface: Left Customization Controls, Right Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Navigation Tabs + Active Section Controls */}
        <div className="xl:col-span-7 space-y-5">
          {/* 12-Section Navigation Bar Pills */}
          <div className="bg-white rounded-xl p-2 border border-slate-200 shadow-sm flex flex-wrap gap-1.5">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    posSound.playClick();
                    setActiveSection(sec.id);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </div>

          {/* Section Quick Header & Reset Section Button */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  {SECTIONS.find((s) => s.id === activeSection)?.label}
                </h2>
                <p className="text-xs text-slate-500">
                  {SECTIONS.find((s) => s.id === activeSection)?.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => resetSection(activeSection)}
                className="text-xs font-medium text-slate-500 hover:text-emerald-700 hover:underline flex items-center gap-1"
                title="Reset this section back to active theme preset values"
              >
                <Undo2 className="w-3 h-3" />
                Reset Section
              </button>
            </div>

            {/* ======================================================== */}
            {/* SECTION 1: THEME & COLOR PRESETS */}
            {/* ======================================================== */}
            {activeSection === 'presets' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    8 Official Medical Presets
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {Object.values(PRESET_THEMES).map((preset) => {
                      const isSelected = theme.activeThemeId === preset.id;
                      return (
                        <div
                          key={preset.id}
                          onClick={() => selectPresetTheme(preset.id)}
                          className={`cursor-pointer rounded-xl p-3.5 border transition-all text-left relative overflow-hidden group ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-50/40 shadow-sm ring-2 ring-emerald-500/20'
                              : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                          }`}
                        >
                          {isSelected && (
                            <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow">
                              <Check className="w-3 h-3" />
                            </div>
                          )}

                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="font-bold text-sm text-slate-900">{preset.name}</span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                preset.mode === 'dark'
                                  ? 'bg-slate-800 text-slate-200'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {preset.mode}
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 line-clamp-2 mb-3">
                            {preset.description}
                          </p>

                          {/* 4 Swatch Color Blocks */}
                          <div className="flex items-center gap-1.5 pt-1">
                            <div
                              className="w-6 h-6 rounded-md shadow-sm border border-black/10"
                              style={{ backgroundColor: preset.colors.primary }}
                              title={`Primary: ${preset.colors.primary}`}
                            />
                            <div
                              className="w-6 h-6 rounded-md shadow-sm border border-black/10"
                              style={{ backgroundColor: preset.colors.secondary }}
                              title={`Secondary: ${preset.colors.secondary}`}
                            />
                            <div
                              className="w-6 h-6 rounded-md shadow-sm border border-black/10"
                              style={{ backgroundColor: preset.colors.bgMain }}
                              title={`Background: ${preset.colors.bgMain}`}
                            />
                            <div
                              className="w-6 h-6 rounded-md shadow-sm border border-black/10"
                              style={{ backgroundColor: preset.colors.bgSidebar }}
                              title={`Sidebar: ${preset.colors.bgSidebar}`}
                            />
                            <div
                              className="w-6 h-6 rounded-md shadow-sm border border-black/10"
                              style={{ backgroundColor: preset.colors.accent }}
                              title={`Accent: ${preset.colors.accent}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Custom User Themes Management */}
                <div className="pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      User Custom Themes ({theme.customThemes?.length || 0})
                    </h3>
                    {!isSavingCustom && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomThemeName(`Custom Theme ${Date.now().toString().slice(-4)}`);
                          setIsSavingCustom(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Save Current as Custom
                      </button>
                    )}
                  </div>

                  {isSavingCustom && (
                    <form onSubmit={handleSaveCustomThemeSubmit} className="flex items-center gap-2 mb-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <input
                        type="text"
                        value={customThemeName}
                        onChange={(e) => setCustomThemeName(e.target.value)}
                        placeholder="Enter theme name (e.g. My Clinic Teal)"
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        autoFocus
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-sm"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSavingCustom(false)}
                        className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-700"
                      >
                        Cancel
                      </button>
                    </form>
                  )}

                  {theme.customThemes && theme.customThemes.length > 0 ? (
                    <div className="space-y-2">
                      {theme.customThemes.map((ct) => (
                        <div
                          key={ct.id}
                          className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
                        >
                          {editingCustomId === ct.id ? (
                            <div className="flex items-center gap-2 flex-1 mr-2">
                              <input
                                type="text"
                                value={editingCustomName}
                                onChange={(e) => setEditingCustomName(e.target.value)}
                                className="flex-1 px-2.5 py-1 text-xs border border-emerald-500 rounded-lg focus:outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => handleRenameCustomThemeSubmit(ct.id)}
                                className="px-2 py-1 text-xs bg-emerald-600 text-white rounded-md font-semibold"
                              >
                                Done
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCustomId(null)}
                                className="px-2 py-1 text-xs text-slate-500"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-3">
                              <div
                                className="w-5 h-5 rounded-md border border-slate-300 shadow-sm"
                                style={{ backgroundColor: ct.colors?.primary || '#059669' }}
                              />
                              <div>
                                <span className="font-semibold text-xs text-slate-900">{ct.name}</span>
                                <span className="text-[10px] text-slate-400 ml-2">ID: {ct.id}</span>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => selectPresetTheme(ct.id)}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md border border-emerald-200"
                              title="Apply this custom theme"
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCustomId(ct.id);
                                setEditingCustomName(ct.name);
                              }}
                              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100"
                              title="Rename custom theme"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateCustomTheme(ct.id)}
                              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100"
                              title="Duplicate custom theme"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Delete custom theme "${ct.name}"?`)) {
                                  deleteCustomTheme(ct.id);
                                }
                              }}
                              className="p-1.5 text-rose-400 hover:text-rose-600 rounded-md hover:bg-rose-50"
                              title="Delete custom theme"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-4 bg-slate-50/70 rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                      No custom themes saved yet. Customize any colors below and click "Save Current as Custom".
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 2: COLOR SHADES (24 COLOR PICKERS) */}
            {/* ======================================================== */}
            {activeSection === 'colors' && (
              <div className="space-y-6">
                {[
                  {
                    category: 'Brand & Accent Colors',
                    keys: [
                      { key: 'primary', label: 'Primary Brand Color', desc: 'Main action buttons, active states, key accents', bgComp: 'primaryText' },
                      { key: 'primaryHover', label: 'Primary Hover', desc: 'Hover state for primary buttons and interactive items' },
                      { key: 'primaryText', label: 'Primary Text', desc: 'Text rendered on top of primary brand elements', bgComp: 'primary' },
                      { key: 'secondary', label: 'Secondary Color', desc: 'Secondary pills, auxiliary badges, subtle buttons' },
                      { key: 'accent', label: 'Accent / Highlight', desc: 'Focus rings, badge highlights, KPI indicators' }
                    ]
                  },
                  {
                    category: 'Surfaces & Main Canvas',
                    keys: [
                      { key: 'bgMain', label: 'Application Background', desc: 'Main window backdrop behind all modules', bgComp: 'textMain' },
                      { key: 'bgSurface', label: 'Card & Sheet Surface', desc: 'Form sheets, tables, modal bodies, cards', bgComp: 'textMain' },
                      { key: 'bgCard', label: 'KPI Card Background', desc: 'Dashboard metric cards & widget boxes' },
                      { key: 'bgHeader', label: 'Window Header Background', desc: 'Top navigation bar & store identity banner' }
                    ]
                  },
                  {
                    category: 'Sidebar Navigation',
                    keys: [
                      { key: 'bgSidebar', label: 'Sidebar Background', desc: 'Left navigation bar background canvas', bgComp: 'textSidebar' },
                      { key: 'textSidebar', label: 'Sidebar Text', desc: 'Navigation item text and menu headers', bgComp: 'bgSidebar' },
                      { key: 'sidebarActiveBg', label: 'Active Menu Item BG', desc: 'Background for currently active menu tab', bgComp: 'sidebarActiveText' },
                      { key: 'sidebarActiveText', label: 'Active Menu Item Text', desc: 'Text color on active menu tab', bgComp: 'sidebarActiveBg' },
                      { key: 'sidebarHoverBg', label: 'Sidebar Hover BG', desc: 'Hover highlight color on menu items' }
                    ]
                  },
                  {
                    category: 'Text & Borders',
                    keys: [
                      { key: 'textMain', label: 'Primary Text', desc: 'Main body text, headings, table contents', bgComp: 'bgMain' },
                      { key: 'textMuted', label: 'Muted / Caption Text', desc: 'Subtitles, timestamps, placeholder text', bgComp: 'bgMain' },
                      { key: 'border', label: 'Border & Divider', desc: 'Card borders, table dividers, panel splitters' }
                    ]
                  },
                  {
                    category: 'Forms & Inputs',
                    keys: [
                      { key: 'inputBg', label: 'Input Background', desc: 'Search boxes, text inputs, dropdown selects', bgComp: 'inputText' },
                      { key: 'inputBorder', label: 'Input Border', desc: 'Border around form controls' },
                      { key: 'inputText', label: 'Input Text', desc: 'Text typed inside inputs & selects', bgComp: 'inputBg' },
                      { key: 'inputFocus', label: 'Input Focus Ring', desc: 'Glow border when field has keyboard focus' }
                    ]
                  },
                  {
                    category: 'Data Tables & Grids',
                    keys: [
                      { key: 'tableHeaderBg', label: 'Table Header BG', desc: 'Column header row background', bgComp: 'tableHeaderText' },
                      { key: 'tableHeaderText', label: 'Table Header Text', desc: 'Text inside column header cells', bgComp: 'tableHeaderBg' },
                      { key: 'tableRowBg', label: 'Table Row BG', desc: 'Default row background in data grids', bgComp: 'textMain' },
                      { key: 'tableAltRowBg', label: 'Table Alternating Row BG', desc: 'Zebra striping alternating row background' },
                      { key: 'tableSelectedBg', label: 'Selected Row Highlight', desc: 'Highlight background when row is clicked or active' }
                    ]
                  },
                  {
                    category: 'Feedback & Alert Colors',
                    keys: [
                      { key: 'success', label: 'Success / Completed', desc: 'Paid status, in-stock badges, save alerts' },
                      { key: 'warning', label: 'Warning / Caution', desc: 'Near expiry alerts, partial payments' },
                      { key: 'danger', label: 'Danger / Destructive', desc: 'Expired drugs, overdue bills, delete actions' },
                      { key: 'info', label: 'Info / Notice', desc: 'System tips, schedule notices, helper alerts' }
                    ]
                  }
                ].map((group) => (
                  <div key={group.category} className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1.5">
                      {group.category}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {group.keys.map((item) => {
                        const val = theme.colors?.[item.key] || '#059669';
                        return (
                          <div
                            key={item.key}
                            className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50/50 transition-colors"
                          >
                            <div className="flex-1 mr-3">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-xs text-slate-900">{item.label}</span>
                                {item.bgComp && theme.colors?.[item.bgComp] && (
                                  renderContrastBadge(val, theme.colors[item.bgComp])
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 line-clamp-1">{item.desc}</p>
                            </div>

                            <div className="flex items-center gap-2">
                              {/* Color swatch with hidden native picker */}
                              <label className="relative cursor-pointer">
                                <div
                                  className="w-8 h-8 rounded-lg shadow-sm border border-slate-300 transition-transform active:scale-95"
                                  style={{ backgroundColor: val }}
                                />
                                <input
                                  type="color"
                                  value={val.startsWith('#') && val.length === 7 ? val : '#059669'}
                                  onChange={(e) => updateColor(item.key, e.target.value)}
                                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                                />
                              </label>

                              {/* HEX Text Input */}
                              <input
                                type="text"
                                value={val}
                                onChange={(e) => updateColor(item.key, e.target.value)}
                                className="w-20 px-2 py-1 text-xs font-mono font-semibold uppercase bg-slate-50 border border-slate-200 rounded-md text-slate-700 text-center focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 3: FONT SETTINGS */}
            {/* ======================================================== */}
            {activeSection === 'fonts' && (
              <div className="space-y-6">
                {/* Global Base Font Size */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-sm text-slate-900">Global Base Font Size</span>
                      <p className="text-xs text-slate-500">
                        Controls primary text scaling throughout the application
                      </p>
                    </div>
                    <span className="text-sm font-bold font-mono px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {theme.globalFontSize}px
                    </span>
                  </div>

                  {/* Preset Pills */}
                  <div className="flex items-center gap-2 pt-1">
                    {[
                      { label: 'Small', size: 12 },
                      { label: 'Medium', size: 14 },
                      { label: 'Large', size: 16 },
                      { label: 'Extra Large', size: 18 }
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => updateSetting('globalFontSize', p.size)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                          theme.globalFontSize === p.size
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {p.label} ({p.size}px)
                      </button>
                    ))}
                  </div>

                  {/* Slider */}
                  <div className="pt-2">
                    <input
                      type="range"
                      min="11"
                      max="22"
                      value={theme.globalFontSize}
                      onChange={(e) => updateSetting('globalFontSize', parseInt(e.target.value, 10))}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1">
                      <span>11px (Ultra Compact)</span>
                      <span>14px (Standard)</span>
                      <span>22px (Accessibility)</span>
                    </div>
                  </div>
                </div>

                {/* Specific Component Hierarchy Font Sizes */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Component Hierarchy Scaling
                  </h3>

                  {[
                    { key: 'headingSize', label: 'Section Headings & Title Bar', min: 16, max: 30, desc: 'Top window headers, section titles' },
                    { key: 'tableFontSize', label: 'Data Tables & Grids', min: 11, max: 18, desc: 'Prescription items, medicines inventory rows' },
                    { key: 'sidebarFontSize', label: 'Sidebar Navigation Menu', min: 11, max: 18, desc: 'Menu tabs and category labels' },
                    { key: 'cardFontSize', label: 'Cards & Metrics Labels', min: 11, max: 18, desc: 'KPI counters, bill summary tiles' },
                    { key: 'dialogFontSize', label: 'Windows & Dialogs', min: 12, max: 20, desc: 'Modal dialog content, confirmation prompts' }
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white"
                    >
                      <div className="flex-1 mr-4">
                        <span className="font-semibold text-xs text-slate-900">{item.label}</span>
                        <p className="text-[11px] text-slate-400">{item.desc}</p>
                      </div>

                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min={item.min}
                          max={item.max}
                          value={theme[item.key] || 14}
                          onChange={(e) => updateSetting(item.key, parseInt(e.target.value, 10))}
                          className="w-28 accent-emerald-600 cursor-pointer"
                        />
                        <span className="w-12 text-center text-xs font-mono font-bold px-2 py-1 rounded bg-slate-100 text-slate-700">
                          {theme[item.key] || 14}px
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 4: FONT FAMILY & STYLE */}
            {/* ======================================================== */}
            {activeSection === 'typography' && (
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    System Font Family
                  </label>
                  <p className="text-xs text-slate-500 mb-3">
                    Select from clean system fonts guaranteed to render crisply on Windows without network latency:
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {[
                      { name: 'Segoe UI (Windows Default)', value: "'Segoe UI', -apple-system, sans-serif" },
                      { name: 'Arial (Clean Classic)', value: "Arial, Helvetica, sans-serif" },
                      { name: 'Calibri (Modern Office)', value: "Calibri, Candara, Segoe, sans-serif" },
                      { name: 'Aptos (New Microsoft Standard)', value: "Aptos, 'Segoe UI', sans-serif" },
                      { name: 'Tahoma (Compact Legible)', value: "Tahoma, Geneva, Verdana, sans-serif" },
                      { name: 'Verdana (High Readability)', value: "Verdana, Geneva, sans-serif" },
                      { name: 'Inter (UI Specialist)', value: "Inter, 'Segoe UI', sans-serif" },
                      { name: 'System Default (Fastest)', value: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif" }
                    ].map((font) => (
                      <button
                        key={font.name}
                        type="button"
                        onClick={() => updateSetting('fontFamily', font.value)}
                        className={`text-left p-3 rounded-xl border transition-all ${
                          theme.fontFamily === font.value
                            ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20 font-bold'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                        style={{ fontFamily: font.value }}
                      >
                        <div className="text-xs text-slate-900">{font.name}</div>
                        <div className="text-xs text-slate-500 mt-1">
                          Aarogyam Pharmacy &bull; Rx 500mg ₹140.00
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Weight */}
                <div className="pt-4 border-t border-slate-100">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Default UI Font Weight
                  </label>
                  <div className="flex items-center gap-2">
                    {[
                      { label: 'Normal (400)', value: 'normal' },
                      { label: 'Medium (500)', value: 'medium' },
                      { label: 'Semi-Bold (600)', value: 'semibold' },
                      { label: 'Bold (700)', value: 'bold' }
                    ].map((w) => (
                      <button
                        key={w.value}
                        type="button"
                        onClick={() => updateSetting('fontWeight', w.value)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                          theme.fontWeight === w.value
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Sample Sentence */}
                <div
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1"
                  style={{ fontFamily: theme.fontFamily }}
                >
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                    Live Typography Rendering
                  </span>
                  <div className="text-sm font-semibold text-slate-900">
                    Aarogyam Pharmacy ERP — Fast dispensing, GST compliance & batch traceability.
                  </div>
                  <div className="text-xs text-slate-500">
                    The quick brown fox jumps over the lazy dog &bull; 0123456789 &bull; ₹48,250.00
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 5: BUTTON CUSTOMIZATION */}
            {/* ======================================================== */}
            {activeSection === 'buttons' && (
              <div className="space-y-6">
                {/* Corner Radius */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                        Button Corner Radius
                      </span>
                      <p className="text-xs text-slate-400">Control edge sharpness on buttons</p>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                      {theme.buttonRadius}px
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {[
                      { label: 'Square (0px)', r: 0 },
                      { label: 'Subtle (6px)', r: 6 },
                      { label: 'Rounded (12px)', r: 12 },
                      { label: 'Pill (24px)', r: 24 }
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => updateSetting('buttonRadius', p.r)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                          theme.buttonRadius === p.r
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="range"
                    min="0"
                    max="28"
                    value={theme.buttonRadius}
                    onChange={(e) => updateSetting('buttonRadius', parseInt(e.target.value, 10))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>

                {/* Button Style Variant */}
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Button Visual Style
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'rounded', label: 'Rounded Modern' },
                      { id: 'square', label: 'Sharp Professional' },
                      { id: 'outlined', label: 'Outlined Minimal' },
                      { id: 'filled', label: 'Solid Elevated' },
                      { id: 'minimal', label: 'Flat Clean' }
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => updateSetting('buttonStyle', st.id)}
                        className={`p-2.5 text-xs font-semibold rounded-lg border transition-all ${
                          theme.buttonStyle === st.id
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800 font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Button Height */}
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Button Touch Height
                  </span>
                  <div className="flex items-center gap-2">
                    {[
                      { id: 'compact', label: 'Compact (32px)' },
                      { id: 'standard', label: 'Standard (40px)' },
                      { id: 'comfortable', label: 'Comfortable (48px)' }
                    ].map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => updateSetting('buttonHeight', h.id)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                          theme.buttonHeight === h.id
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Button Showcase */}
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Live Button Hierarchy Preview
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <button
                      type="button"
                      style={{ borderRadius: `${theme.buttonRadius}px` }}
                      className="px-4 py-2 text-xs font-bold bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
                    >
                      Primary Action (F10)
                    </button>
                    <button
                      type="button"
                      style={{ borderRadius: `${theme.buttonRadius}px` }}
                      className="px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                    >
                      Secondary
                    </button>
                    <button
                      type="button"
                      style={{ borderRadius: `${theme.buttonRadius}px` }}
                      className="px-3 py-2 text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      style={{ borderRadius: `${theme.buttonRadius}px` }}
                      className="px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 6: SIDEBAR CUSTOMIZATION */}
            {/* ======================================================== */}
            {activeSection === 'sidebar' && (
              <div className="space-y-6">
                {/* Sidebar Width */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                        Sidebar Navigation Width
                      </span>
                      <p className="text-xs text-slate-400">Adjust sidebar drawer width</p>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                      {theme.sidebarWidth}px
                    </span>
                  </div>

                  <input
                    type="range"
                    min="200"
                    max="340"
                    value={theme.sidebarWidth}
                    onChange={(e) => updateSetting('sidebarWidth', parseInt(e.target.value, 10))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                    <span>200px (Slim)</span>
                    <span>260px (Standard)</span>
                    <span>340px (Wide)</span>
                  </div>
                </div>

                {/* Sidebar Display Mode */}
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Sidebar Navigation Mode
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'expanded', label: 'Expanded', desc: 'Full icons, labels & category headers' },
                      { id: 'compact', label: 'Compact', desc: 'Condensed item height and tighter padding' },
                      { id: 'icon_only', label: 'Icon Bar', desc: 'Slim icon-only view for maximum desk space' }
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateSetting('sidebarMode', m.id)}
                        className={`p-3 text-left rounded-xl border transition-all ${
                          theme.sidebarMode === m.id
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">{m.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Key Sidebar Colors */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Sidebar Color Scheme
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { key: 'bgSidebar', label: 'Sidebar Background' },
                      { key: 'textSidebar', label: 'Sidebar Text' },
                      { key: 'sidebarActiveBg', label: 'Active Tab Background' },
                      { key: 'sidebarActiveText', label: 'Active Tab Text' }
                    ].map((sc) => (
                      <div
                        key={sc.key}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white"
                      >
                        <span className="text-xs font-semibold text-slate-800">{sc.label}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={theme.colors?.[sc.key] || '#0f172a'}
                            onChange={(e) => updateColor(sc.key, e.target.value)}
                            className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                          />
                          <span className="font-mono text-xs text-slate-600 uppercase">
                            {theme.colors?.[sc.key]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 7: TABLES & DATA GRIDS */}
            {/* ======================================================== */}
            {activeSection === 'tables' && (
              <div className="space-y-6">
                {/* Table Density */}
                <div className="space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Row Density & Spacing
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'compact', label: 'Compact (32px)', desc: 'High data density for busy POS' },
                      { id: 'comfortable', label: 'Comfortable (44px)', desc: 'Balanced readability' },
                      { id: 'spacious', label: 'Spacious (56px)', desc: 'Touch-friendly relaxed view' }
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => updateSetting('tableDensity', d.id)}
                        className={`p-3 text-left rounded-xl border transition-all ${
                          theme.tableDensity === d.id
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">{d.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{d.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Toggles */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Display Options
                  </span>

                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
                    <div>
                      <span className="text-xs font-semibold text-slate-900">
                        Alternating Row Colors (Zebra Striping)
                      </span>
                      <p className="text-[11px] text-slate-400">
                        Alternate shading on every other row for easier horizontal tracking
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={theme.alternateRowColors}
                      onChange={(e) => updateSetting('alternateRowColors', e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
                    <div>
                      <span className="text-xs font-semibold text-slate-900">Show Grid Borders</span>
                      <p className="text-[11px] text-slate-400">
                        Draw clear cell divider lines between table rows and columns
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={theme.gridLines}
                      onChange={(e) => updateSetting('gridLines', e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 8: FORMS & INPUTS */}
            {/* ======================================================== */}
            {activeSection === 'forms' && (
              <div className="space-y-6">
                {/* Input Corner Radius */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                        Input Corner Radius
                      </span>
                      <p className="text-xs text-slate-400">Controls roundness of text fields & selects</p>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                      {theme.inputRadius}px
                    </span>
                  </div>

                  <input
                    type="range"
                    min="0"
                    max="20"
                    value={theme.inputRadius}
                    onChange={(e) => updateSetting('inputRadius', parseInt(e.target.value, 10))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>

                {/* Input Height */}
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Input Field Height
                  </span>
                  <div className="flex items-center gap-2">
                    {[
                      { id: 'compact', label: 'Compact (34px)' },
                      { id: 'standard', label: 'Standard (40px)' },
                      { id: 'comfortable', label: 'Comfortable (48px)' }
                    ].map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => updateSetting('inputHeight', h.id)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                          theme.inputHeight === h.id
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Input Field Interactive Sandbox */}
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Interactive Input Sandbox (Test typing & focus glow)
                  </span>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Patient / Customer Name
                      </label>
                      <input
                        type="text"
                        defaultValue="Rahul Sharma (+91 98765 43210)"
                        style={{
                          borderRadius: `${theme.inputRadius}px`,
                          backgroundColor: theme.colors?.inputBg,
                          borderColor: theme.colors?.inputBorder,
                          color: theme.colors?.inputText
                        }}
                        className="w-full px-3 py-2 text-xs border focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 9: DASHBOARD & CARDS */}
            {/* ======================================================== */}
            {activeSection === 'cards' && (
              <div className="space-y-6">
                {/* Card Corner Radius */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                        Card Corner Radius
                      </span>
                      <p className="text-xs text-slate-400">Controls rounding on metric tiles & panels</p>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                      {theme.cardRadius}px
                    </span>
                  </div>

                  <input
                    type="range"
                    min="0"
                    max="28"
                    value={theme.cardRadius}
                    onChange={(e) => updateSetting('cardRadius', parseInt(e.target.value, 10))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>

                {/* Card Shadow */}
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Card Elevation / Shadow
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'none', label: 'Flat (No Shadow)' },
                      { id: 'soft', label: 'Soft Shadow' },
                      { id: 'medium', label: 'Medium Elevation' },
                      { id: 'hard', label: 'High Elevation' }
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => updateSetting('cardShadow', s.id)}
                        className={`p-2.5 text-xs font-semibold rounded-lg border transition-all ${
                          theme.cardShadow === s.id
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800 font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 10: WINDOWS & DIALOGS */}
            {/* ======================================================== */}
            {activeSection === 'dialogs' && (
              <div className="space-y-6">
                {/* Dialog Corner Radius */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                        Dialog Corner Radius
                      </span>
                      <p className="text-xs text-slate-400">Edge rounding on popup dialogs & drawers</p>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                      {theme.dialogRadius}px
                    </span>
                  </div>

                  <input
                    type="range"
                    min="8"
                    max="36"
                    value={theme.dialogRadius}
                    onChange={(e) => updateSetting('dialogRadius', parseInt(e.target.value, 10))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>

                {/* Backdrop Blur Toggle */}
                <div className="pt-4 border-t border-slate-100">
                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
                    <div>
                      <span className="text-xs font-semibold text-slate-900">
                        Frosted Glass Backdrop Blur
                      </span>
                      <p className="text-[11px] text-slate-400">
                        Blurs background workspace when dialogs (e.g. Receipt, Held Bills) open
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={theme.dialogBackdropBlur}
                      onChange={(e) => updateSetting('dialogBackdropBlur', e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 11: LAYOUT & SPACING */}
            {/* ======================================================== */}
            {activeSection === 'layout' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-500">
                    Overall Application Layout Density
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'compact', label: 'Compact Mode', desc: 'Maximum screen space, small gaps' },
                      { id: 'standard', label: 'Standard Balance', desc: 'Standard clinical workflow ergonomics' },
                      { id: 'comfortable', label: 'Comfortable Touch', desc: 'Airy padding, ideal for touchscreen POS' }
                    ].map((ld) => (
                      <button
                        key={ld.id}
                        type="button"
                        onClick={() => updateSetting('layoutDensity', ld.id)}
                        className={`p-3 text-left rounded-xl border transition-all ${
                          theme.layoutDensity === ld.id
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">{ld.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{ld.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* SECTION 12: ACCESSIBILITY */}
            {/* ======================================================== */}
            {activeSection === 'accessibility' && (
              <div className="space-y-4">
                <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
                  <div>
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Contrast className="w-3.5 h-3.5 text-amber-500" />
                      High Contrast Mode (WCAG AAA)
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Forces maximum contrast neon palette on dark backgrounds for vision impairment
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={theme.highContrast || theme.activeThemeId === 'high_contrast'}
                    onChange={(e) => {
                      if (e.target.checked) {
                        selectPresetTheme('high_contrast');
                        updateSetting('highContrast', true);
                      } else {
                        selectPresetTheme('light');
                        updateSetting('highContrast', false);
                      }
                    }}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
                  <div>
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Type className="w-3.5 h-3.5 text-emerald-600" />
                      Larger Text Mode (+2px)
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Scales all application labels, inputs, and tables up by 2px across the board
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={theme.largerText}
                    onChange={(e) => updateSetting('largerText', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
                  <div>
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-sky-600" />
                      Clear Focus Indicators
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Shows visible high-visibility 2px focus ring on focused buttons and inputs
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={theme.focusIndicator}
                    onChange={(e) => updateSetting('focusIndicator', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
                  <div>
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-purple-600" />
                      Reduced Motion & Animation
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Disables transitions, fades, and drawer slides for sensitive users or maximum speed
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={theme.reducedMotion}
                    onChange={(e) => updateSetting('reducedMotion', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Live Interactive Preview Window */}
        <div className="xl:col-span-5 sticky top-4 space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-md space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Live Interactive Preview
                </h3>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                Updates in Real-Time
              </span>
            </div>

            {/* Mock Application Container */}
            <div
              className="rounded-xl border overflow-hidden shadow-inner flex flex-col text-slate-800"
              style={{
                fontFamily: theme.fontFamily,
                backgroundColor: theme.colors?.bgMain,
                borderColor: theme.colors?.border
              }}
            >
              {/* Mock Top Navbar */}
              <div
                className="px-3 py-2 border-b flex items-center justify-between"
                style={{
                  backgroundColor: theme.colors?.bgHeader,
                  borderColor: theme.colors?.border
                }}
              >
                <div className="flex items-center gap-1.5">
                  <div
                    className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] text-white font-bold"
                    style={{ backgroundColor: theme.colors?.primary }}
                  >
                    Rx
                  </div>
                  <span
                    className="font-bold text-xs"
                    style={{ color: theme.colors?.textMain }}
                  >
                    Aarogyam Pharmacy
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                    style={{
                      backgroundColor: theme.colors?.success + '20',
                      color: theme.colors?.success
                    }}
                  >
                    ONLINE
                  </span>
                  <div
                    className="w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-bold"
                    style={{
                      backgroundColor: theme.colors?.primary,
                      color: theme.colors?.primaryText,
                      borderColor: theme.colors?.border
                    }}
                  >
                    A
                  </div>
                </div>
              </div>

              {/* Mock Workspace: Mini Sidebar + Mini Content */}
              <div className="flex h-96 overflow-hidden">
                {/* Mini Sidebar */}
                <div
                  className="p-2 border-r flex flex-col justify-between shrink-0"
                  style={{
                    width: theme.sidebarMode === 'icon_only' ? '48px' : '110px',
                    backgroundColor: theme.colors?.bgSidebar,
                    borderColor: theme.colors?.border,
                    fontSize: `${theme.sidebarFontSize}px`
                  }}
                >
                  <div className="space-y-1">
                    {[
                      { label: 'POS Billing', icon: '🛒', active: true },
                      { label: 'Medicines', icon: '💊', active: false },
                      { label: 'Inventory', icon: '📦', active: false },
                      { label: 'Customers', icon: '👥', active: false }
                    ].map((item, idx) => (
                      <div
                        key={idx}
                        className="px-2 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold transition-colors"
                        style={{
                          backgroundColor: item.active
                            ? theme.colors?.sidebarActiveBg
                            : 'transparent',
                          color: item.active
                            ? theme.colors?.sidebarActiveText
                            : theme.colors?.textSidebar
                        }}
                      >
                        <span>{item.icon}</span>
                        {theme.sidebarMode !== 'icon_only' && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </div>
                    ))}
                  </div>

                  <div
                    className="text-[10px] text-center opacity-50"
                    style={{ color: theme.colors?.textSidebar }}
                  >
                    v2.5
                  </div>
                </div>

                {/* Mini Content Area */}
                <div className="flex-1 p-3 space-y-3 overflow-y-auto">
                  {/* Mini KPI Card */}
                  <div
                    className="p-2.5 rounded-lg border transition-all"
                    style={{
                      backgroundColor: theme.colors?.bgCard || theme.colors?.bgSurface,
                      borderColor: theme.colors?.border,
                      borderRadius: `${theme.cardRadius}px`,
                      boxShadow:
                        theme.cardShadow === 'hard'
                          ? '0 10px 15px -3px rgba(0,0,0,0.1)'
                          : theme.cardShadow === 'medium'
                          ? '0 4px 6px -1px rgba(0,0,0,0.08)'
                          : theme.cardShadow === 'soft'
                          ? '0 1px 3px rgba(0,0,0,0.05)'
                          : 'none'
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px] font-medium"
                        style={{ color: theme.colors?.textMuted }}
                      >
                        Today's Revenue
                      </span>
                      <span
                        className="text-[10px] font-bold px-1.5 py-0.2 rounded"
                        style={{
                          backgroundColor: theme.colors?.success + '20',
                          color: theme.colors?.success
                        }}
                      >
                        +14.2%
                      </span>
                    </div>
                    <div
                      className="text-base font-bold mt-0.5"
                      style={{ color: theme.colors?.textMain }}
                    >
                      ₹48,250.00
                    </div>
                  </div>

                  {/* Mini Form Input */}
                  <div className="space-y-1">
                    <label
                      className="block text-[10px] font-semibold"
                      style={{ color: theme.colors?.textMain }}
                    >
                      Search Medicine (F2)
                    </label>
                    <input
                      type="text"
                      value={previewSampleInput}
                      onChange={(e) => setPreviewSampleInput(e.target.value)}
                      style={{
                        backgroundColor: theme.colors?.inputBg,
                        borderColor: theme.colors?.inputBorder,
                        color: theme.colors?.inputText,
                        borderRadius: `${theme.inputRadius}px`
                      }}
                      className="w-full px-2 py-1 text-[11px] border focus:outline-none focus:ring-1 transition-all"
                    />
                  </div>

                  {/* Mini Data Grid */}
                  <div
                    className="border rounded-lg overflow-hidden text-[11px]"
                    style={{ borderColor: theme.colors?.border }}
                  >
                    <div
                      className="grid grid-cols-4 px-2 py-1 font-bold border-b text-[10px] uppercase tracking-wider"
                      style={{
                        backgroundColor: theme.colors?.tableHeaderBg,
                        color: theme.colors?.tableHeaderText,
                        borderColor: theme.colors?.border
                      }}
                    >
                      <span className="col-span-2">Item</span>
                      <span className="text-center">Qty</span>
                      <span className="text-right">Amt</span>
                    </div>

                    {[
                      { name: 'Paracetamol 650', batch: 'B781', qty: 2, amt: '₹40.00' },
                      { name: 'Amoxicillin 500', batch: 'A412', qty: 1, amt: '₹120.00' },
                      { name: 'Cetirizine 10mg', batch: 'C990', qty: 1, amt: '₹35.00' }
                    ].map((row, idx) => {
                      const isSelected = previewSelectedRow === idx;
                      const isAlt = idx % 2 === 1 && theme.alternateRowColors;
                      return (
                        <div
                          key={idx}
                          onClick={() => setPreviewSelectedRow(idx)}
                          className="grid grid-cols-4 px-2 py-1 cursor-pointer transition-colors"
                          style={{
                            backgroundColor: isSelected
                              ? theme.colors?.tableSelectedBg
                              : isAlt
                              ? theme.colors?.tableAltRowBg
                              : theme.colors?.tableRowBg,
                            color: theme.colors?.textMain,
                            borderBottom: theme.gridLines ? `1px solid ${theme.colors?.border}` : 'none'
                          }}
                        >
                          <span className="col-span-2 truncate font-medium">
                            {row.name}
                          </span>
                          <span className="text-center font-mono">{row.qty}</span>
                          <span className="text-right font-mono font-bold">{row.amt}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Mini Action Buttons */}
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      style={{
                        backgroundColor: theme.colors?.primary,
                        color: theme.colors?.primaryText,
                        borderRadius: `${theme.buttonRadius}px`
                      }}
                      className="flex-1 py-1 text-[11px] font-bold shadow-sm"
                    >
                      F10 Pay ₹195
                    </button>
                    <button
                      type="button"
                      style={{
                        borderColor: theme.colors?.border,
                        borderRadius: `${theme.buttonRadius}px`,
                        color: theme.colors?.textMuted
                      }}
                      className="px-2 py-1 text-[11px] font-semibold border bg-white"
                    >
                      Hold
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Helper Notice */}
            <div className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-start gap-2">
              <HelpCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Tip: Changes apply to live preview immediately. Click <strong>"Save Changes"</strong> to keep them permanently across application restarts.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
