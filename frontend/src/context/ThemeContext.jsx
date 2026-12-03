import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { api } from '../api';
import { posSound } from '../utils/sound';

export const PRESET_THEMES = {
  light: {
    id: 'light',
    name: 'Light Clean',
    description: 'Crisp clinical design with emerald accents and high readability',
    mode: 'light',
    colors: {
      primary: '#059669',
      primaryHover: '#047857',
      primaryText: '#ffffff',
      secondary: '#0d9488',
      accent: '#0284c7',
      bgMain: '#f8fafc',
      bgSurface: '#ffffff',
      bgSidebar: '#0f172a',
      textSidebar: '#f8fafc',
      sidebarActiveBg: '#059669',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: 'rgba(255, 255, 255, 0.08)',
      bgHeader: '#ffffff',
      bgCard: '#ffffff',
      textMain: '#0f172a',
      textMuted: '#64748b',
      border: '#e2e8f0',
      inputBg: '#ffffff',
      inputBorder: '#cbd5e1',
      inputText: '#0f172a',
      inputFocus: '#059669',
      tableHeaderBg: '#f1f5f9',
      tableHeaderText: '#334155',
      tableRowBg: '#ffffff',
      tableAltRowBg: '#f8fafc',
      tableSelectedBg: '#ecfdf5',
      success: '#10b981',
      warning: '#f59e0b',
      danger: '#ef4444',
      info: '#0284c7'
    }
  },
  dark: {
    id: 'dark',
    name: 'Dark Midnight',
    description: 'Sleek dark theme optimized for reduced eye strain during night shifts',
    mode: 'dark',
    colors: {
      primary: '#10b981',
      primaryHover: '#059669',
      primaryText: '#ffffff',
      secondary: '#14b8a6',
      accent: '#38bdf8',
      bgMain: '#090d16',
      bgSurface: '#0f172a',
      bgSidebar: '#020617',
      textSidebar: '#f1f5f9',
      sidebarActiveBg: '#10b981',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: 'rgba(255, 255, 255, 0.08)',
      bgHeader: '#0f172a',
      bgCard: '#1e293b',
      textMain: '#f8fafc',
      textMuted: '#94a3b8',
      border: '#334155',
      inputBg: '#1e293b',
      inputBorder: '#475569',
      inputText: '#f8fafc',
      inputFocus: '#10b981',
      tableHeaderBg: '#1e293b',
      tableHeaderText: '#cbd5e1',
      tableRowBg: '#0f172a',
      tableAltRowBg: '#162032',
      tableSelectedBg: '#064e3b',
      success: '#34d399',
      warning: '#fbbf24',
      danger: '#f87171',
      info: '#38bdf8'
    }
  },
  blue: {
    id: 'blue',
    name: 'Blue Professional',
    description: 'Executive royal navy and corporate clinical aesthetics',
    mode: 'light',
    colors: {
      primary: '#2563eb',
      primaryHover: '#1d4ed8',
      primaryText: '#ffffff',
      secondary: '#1e40af',
      accent: '#0ea5e9',
      bgMain: '#f0f4f8',
      bgSurface: '#ffffff',
      bgSidebar: '#1e3a8a',
      textSidebar: '#f0f9ff',
      sidebarActiveBg: '#2563eb',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: 'rgba(255, 255, 255, 0.12)',
      bgHeader: '#ffffff',
      bgCard: '#ffffff',
      textMain: '#0f172a',
      textMuted: '#64748b',
      border: '#dbeafe',
      inputBg: '#ffffff',
      inputBorder: '#bfdbfe',
      inputText: '#0f172a',
      inputFocus: '#2563eb',
      tableHeaderBg: '#eff6ff',
      tableHeaderText: '#1e40af',
      tableRowBg: '#ffffff',
      tableAltRowBg: '#f8fafc',
      tableSelectedBg: '#dbeafe',
      success: '#10b981',
      warning: '#f59e0b',
      danger: '#ef4444',
      info: '#2563eb'
    }
  },
  medical: {
    id: 'medical',
    name: 'Medical Green',
    description: 'Hospital & dispensary clinical mint green branding',
    mode: 'light',
    colors: {
      primary: '#059669',
      primaryHover: '#047857',
      primaryText: '#ffffff',
      secondary: '#15803d',
      accent: '#0d9488',
      bgMain: '#f0fdf4',
      bgSurface: '#ffffff',
      bgSidebar: '#064e3b',
      textSidebar: '#ecfdf5',
      sidebarActiveBg: '#059669',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: 'rgba(255, 255, 255, 0.1)',
      bgHeader: '#ffffff',
      bgCard: '#ffffff',
      textMain: '#064e3b',
      textMuted: '#047857',
      border: '#bbf7d0',
      inputBg: '#ffffff',
      inputBorder: '#86efac',
      inputText: '#064e3b',
      inputFocus: '#059669',
      tableHeaderBg: '#dcfce7',
      tableHeaderText: '#166534',
      tableRowBg: '#ffffff',
      tableAltRowBg: '#f0fdf4',
      tableSelectedBg: '#bbf7d0',
      success: '#059669',
      warning: '#d97706',
      danger: '#dc2626',
      info: '#0284c7'
    }
  },
  teal: {
    id: 'teal',
    name: 'Teal Modern',
    description: 'Contemporary Caribbean turquoise and fresh healthcare styling',
    mode: 'light',
    colors: {
      primary: '#0d9488',
      primaryHover: '#0f766e',
      primaryText: '#ffffff',
      secondary: '#0891b2',
      accent: '#06b6d4',
      bgMain: '#f0fdfa',
      bgSurface: '#ffffff',
      bgSidebar: '#134e4a',
      textSidebar: '#f0fdfa',
      sidebarActiveBg: '#0d9488',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: 'rgba(255, 255, 255, 0.1)',
      bgHeader: '#ffffff',
      bgCard: '#ffffff',
      textMain: '#134e4a',
      textMuted: '#0f766e',
      border: '#ccfbf1',
      inputBg: '#ffffff',
      inputBorder: '#99f6e4',
      inputText: '#134e4a',
      inputFocus: '#0d9488',
      tableHeaderBg: '#ccfbf1',
      tableHeaderText: '#115e59',
      tableRowBg: '#ffffff',
      tableAltRowBg: '#f0fdfa',
      tableSelectedBg: '#99f6e4',
      success: '#10b981',
      warning: '#f59e0b',
      danger: '#ef4444',
      info: '#06b6d4'
    }
  },
  purple: {
    id: 'purple',
    name: 'Purple Professional',
    description: 'Modern amethyst and deep indigo pharmaceutical styling',
    mode: 'light',
    colors: {
      primary: '#7c3aed',
      primaryHover: '#6d28d9',
      primaryText: '#ffffff',
      secondary: '#6d28d9',
      accent: '#c026d3',
      bgMain: '#faf5ff',
      bgSurface: '#ffffff',
      bgSidebar: '#3b0764',
      textSidebar: '#fdf4ff',
      sidebarActiveBg: '#7c3aed',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: 'rgba(255, 255, 255, 0.12)',
      bgHeader: '#ffffff',
      bgCard: '#ffffff',
      textMain: '#3b0764',
      textMuted: '#7e22ce',
      border: '#f3e8ff',
      inputBg: '#ffffff',
      inputBorder: '#d8b4fe',
      inputText: '#3b0764',
      inputFocus: '#7c3aed',
      tableHeaderBg: '#f3e8ff',
      tableHeaderText: '#581c87',
      tableRowBg: '#ffffff',
      tableAltRowBg: '#faf5ff',
      tableSelectedBg: '#e9d5ff',
      success: '#10b981',
      warning: '#f59e0b',
      danger: '#ef4444',
      info: '#7c3aed'
    }
  },
  grey: {
    id: 'grey',
    name: 'Grey Minimal',
    description: 'Architectural monochrome styling for ultra-focused operations',
    mode: 'light',
    colors: {
      primary: '#475569',
      primaryHover: '#334155',
      primaryText: '#ffffff',
      secondary: '#334155',
      accent: '#64748b',
      bgMain: '#f8fafc',
      bgSurface: '#ffffff',
      bgSidebar: '#1e293b',
      textSidebar: '#f8fafc',
      sidebarActiveBg: '#475569',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: 'rgba(255, 255, 255, 0.08)',
      bgHeader: '#ffffff',
      bgCard: '#ffffff',
      textMain: '#0f172a',
      textMuted: '#64748b',
      border: '#e2e8f0',
      inputBg: '#ffffff',
      inputBorder: '#cbd5e1',
      inputText: '#0f172a',
      inputFocus: '#475569',
      tableHeaderBg: '#f1f5f9',
      tableHeaderText: '#334155',
      tableRowBg: '#ffffff',
      tableAltRowBg: '#f8fafc',
      tableSelectedBg: '#e2e8f0',
      success: '#10b981',
      warning: '#f59e0b',
      danger: '#ef4444',
      info: '#64748b'
    }
  },
  high_contrast: {
    id: 'high_contrast',
    name: 'High Contrast (WCAG AAA)',
    description: 'Ultra-high visibility pitch black with yellow and cyan neon accents',
    mode: 'dark',
    colors: {
      primary: '#ffff00',
      primaryHover: '#facc15',
      primaryText: '#000000',
      secondary: '#00ffff',
      accent: '#ffffff',
      bgMain: '#000000',
      bgSurface: '#121212',
      bgSidebar: '#000000',
      textSidebar: '#ffff00',
      sidebarActiveBg: '#ffff00',
      sidebarActiveText: '#000000',
      sidebarHoverBg: 'rgba(255, 255, 0, 0.2)',
      bgHeader: '#121212',
      bgCard: '#1a1a1a',
      textMain: '#ffffff',
      textMuted: '#ffff00',
      border: '#ffff00',
      inputBg: '#000000',
      inputBorder: '#ffff00',
      inputText: '#ffffff',
      inputFocus: '#00ffff',
      tableHeaderBg: '#262626',
      tableHeaderText: '#ffff00',
      tableRowBg: '#000000',
      tableAltRowBg: '#171717',
      tableSelectedBg: '#333300',
      success: '#00ff00',
      warning: '#ffff00',
      danger: '#ff3333',
      info: '#00ffff'
    }
  }
};

export const DEFAULT_THEME_CONFIG = {
  activeThemeId: 'light',
  customThemes: [],
  colors: { ...PRESET_THEMES.light.colors },

  // Typography
  fontFamily: "'Segoe UI', Arial, Calibri, Tahoma, Verdana, sans-serif",
  globalFontSize: 14,
  headingSize: 20,
  tableFontSize: 13,
  sidebarFontSize: 13,
  dialogFontSize: 14,
  cardFontSize: 14,
  fontWeight: 'medium',

  // Buttons
  buttonStyle: 'rounded', // 'rounded' | 'slightly_rounded' | 'square' | 'outlined' | 'filled' | 'minimal'
  buttonRadius: 12, // px
  buttonHeight: 'standard', // 'compact' (32px), 'standard' (40px), 'comfortable' (48px)
  buttonWeight: 'bold',

  // Sidebar
  sidebarWidth: 260, // px (200 - 340)
  sidebarMode: 'expanded', // 'expanded' | 'compact' | 'icon_only'
  sidebarSpacing: 'standard',

  // Tables
  tableDensity: 'comfortable', // 'compact' | 'comfortable' | 'spacious'
  gridLines: true,
  alternateRowColors: true,

  // Inputs
  inputHeight: 'standard', // 'compact' (34px) | 'standard' (40px) | 'comfortable' (48px)
  inputRadius: 12,

  // Windows & Dialogs
  dialogRadius: 24,
  dialogBackdropBlur: true,

  // Dashboard & Cards
  cardRadius: 16,
  cardShadow: 'soft', // 'none' | 'soft' | 'medium' | 'hard'
  cardSpacing: 'standard',

  // Layout & Spacing
  layoutDensity: 'standard', // 'compact' | 'standard' | 'comfortable'

  // Accessibility
  highContrast: false,
  largerText: false,
  focusIndicator: true,
  reducedMotion: false
};

// Helper: Calculate WCAG relative luminance and contrast ratio
export function calculateContrastRatio(hex1, hex2) {
  function getLuminance(hex) {
    if (!hex || typeof hex !== 'string') return 0;
    let cleanHex = hex.replace('#', '');
    if (cleanHex.length === 3) {
      cleanHex = cleanHex.split('').map((c) => c + c).join('');
    }
    const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
    const a = [r, g, b].map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }

  try {
    const l1 = getLuminance(hex1);
    const l2 = getLuminance(hex2);
    const brightest = Math.max(l1, l2);
    const darkest = Math.min(l1, l2);
    const ratio = (brightest + 0.05) / (darkest + 0.05);
    return parseFloat(ratio.toFixed(2));
  } catch {
    return 4.5;
  }
}

export function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return '0, 0, 0';
  let cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map((c) => c + c).join('');
  }
  const r = parseInt(cleanHex.substring(0, 2), 16) || 0;
  const g = parseInt(cleanHex.substring(2, 4), 16) || 0;
  const b = parseInt(cleanHex.substring(4, 6), 16) || 0;
  return `${r}, ${g}, ${b}`;
}

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  // Saved state vs live preview state
  const [savedTheme, setSavedTheme] = useState(() => {
    try {
      const stored = localStorage.getItem('aarogyam_appearance_theme');
      if (stored) {
        return { ...DEFAULT_THEME_CONFIG, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('Failed to parse local theme settings:', e);
    }
    return DEFAULT_THEME_CONFIG;
  });

  const [currentTheme, setCurrentTheme] = useState(savedTheme);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Sync with backend on startup
  useEffect(() => {
    async function loadBackendTheme() {
      try {
        const res = await api.getThemeSettings();
        if (res.success && res.theme && Object.keys(res.theme).length > 0) {
          const merged = { ...DEFAULT_THEME_CONFIG, ...res.theme };
          setSavedTheme(merged);
          setCurrentTheme(merged);
          localStorage.setItem('aarogyam_appearance_theme', JSON.stringify(merged));
        }
      } catch (err) {
        console.warn('Backend theme sync offline, using local storage cache.');
      }
    }
    loadBackendTheme();
  }, []);

  // Check if live preview has changes compared to saved
  useEffect(() => {
    const isDiff = JSON.stringify(currentTheme) !== JSON.stringify(savedTheme);
    setHasUnsavedChanges(isDiff);
  }, [currentTheme, savedTheme]);

  // Inject CSS Variables & Global Rules into the DOM
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const colors = currentTheme.colors || PRESET_THEMES.light.colors;

    // Apply data-attributes and dark class
    const mode = currentTheme.activeThemeId === 'dark' || currentTheme.activeThemeId === 'high_contrast' ? 'dark' : 'light';
    root.setAttribute('data-theme', currentTheme.activeThemeId);
    root.setAttribute('data-mode', mode);
    root.setAttribute('data-high-contrast', currentTheme.highContrast ? 'true' : 'false');
    root.setAttribute('data-reduced-motion', currentTheme.reducedMotion ? 'true' : 'false');
    root.classList.toggle('dark', mode === 'dark');

    // Font size scaling (if largerText enabled, add 2px)
    const baseFontSize = currentTheme.globalFontSize + (currentTheme.largerText ? 2 : 0);

    // CSS variables
    const vars = {
      '--theme-primary': colors.primary,
      '--theme-primary-hover': colors.primaryHover,
      '--theme-primary-text': colors.primaryText,
      '--theme-secondary': colors.secondary,
      '--theme-accent': colors.accent,
      '--theme-bg-main': colors.bgMain,
      '--theme-bg-surface': colors.bgSurface,
      '--theme-bg-sidebar': colors.bgSidebar,
      '--theme-text-sidebar': colors.textSidebar,
      '--theme-sidebar-active-bg': colors.sidebarActiveBg,
      '--theme-sidebar-active-text': colors.sidebarActiveText,
      '--theme-sidebar-hover-bg': colors.sidebarHoverBg,
      '--theme-bg-header': colors.bgHeader,
      '--theme-bg-card': colors.bgCard,
      '--theme-text-main': colors.textMain,
      '--theme-text-muted': colors.textMuted,
      '--theme-border': colors.border,
      '--theme-input-bg': colors.inputBg,
      '--theme-input-border': colors.inputBorder,
      '--theme-input-text': colors.inputText,
      '--theme-input-focus': colors.inputFocus,
      '--theme-table-header-bg': colors.tableHeaderBg,
      '--theme-table-header-text': colors.tableHeaderText,
      '--theme-table-row-bg': colors.tableRowBg,
      '--theme-table-alt-row-bg': colors.tableAltRowBg,
      '--theme-table-selected-bg': colors.tableSelectedBg,
      '--theme-success': colors.success,
      '--theme-warning': colors.warning,
      '--theme-danger': colors.danger,
      '--theme-info': colors.info,
      '--theme-font-family': currentTheme.fontFamily,
      '--theme-font-size-base': `${baseFontSize}px`,
      '--theme-heading-size': `${currentTheme.headingSize}px`,
      '--theme-table-font-size': `${currentTheme.tableFontSize}px`,
      '--theme-sidebar-font-size': `${currentTheme.sidebarFontSize}px`,
      '--theme-dialog-font-size': `${currentTheme.dialogFontSize}px`,
      '--theme-card-font-size': `${currentTheme.cardFontSize}px`,
      '--theme-btn-radius': `${currentTheme.buttonRadius}px`,
      '--theme-input-radius': `${currentTheme.inputRadius}px`,
      '--theme-card-radius': `${currentTheme.cardRadius}px`,
      '--theme-dialog-radius': `${currentTheme.dialogRadius}px`,
      '--theme-sidebar-width': `${currentTheme.sidebarWidth}px`
    };

    Object.entries(vars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });

    // Dynamic global styles injection for deep application consistency
    let styleTag = document.getElementById('aarogyam-dynamic-theme-style');
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = 'aarogyam-dynamic-theme-style';
      document.head.appendChild(styleTag);
    }

    const isDark = mode === 'dark';
    const isHighContrast = currentTheme.highContrast || currentTheme.activeThemeId === 'high_contrast';

    styleTag.innerHTML = `
      body {
        font-family: var(--theme-font-family) !important;
        background-color: var(--theme-bg-main) !important;
        color: var(--theme-text-main) !important;
        font-size: var(--theme-font-size-base) !important;
        ${currentTheme.reducedMotion ? 'scroll-behavior: auto !important;' : ''}
      }

      ${currentTheme.reducedMotion ? `
        *, *::before, *::after {
          animation-duration: 0.001ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.001ms !important;
        }
      ` : ''}

      ${currentTheme.focusIndicator ? `
        *:focus-visible {
          outline: 2px solid var(--theme-primary) !important;
          outline-offset: 2px !important;
        }
      ` : ''}

      /* Global background overrides for deep consistency */
      .bg-slate-100, .bg-slate-50, .bg-slate-100\\/90 {
        background-color: var(--theme-bg-main) !important;
      }

      .bg-white, .bg-white\\/95 {
        background-color: var(--theme-bg-surface) !important;
      }

      .text-slate-900, .text-slate-800 {
        color: var(--theme-text-main) !important;
      }

      .text-slate-500, .text-slate-400 {
        color: var(--theme-text-muted) !important;
      }

      .border-slate-200, .border-slate-100, .border-slate-200\\/90, .border-slate-200\\/80 {
        border-color: var(--theme-border) !important;
      }

      /* Global inputs & select styling */
      input:not([type="checkbox"]):not([type="radio"]), select, textarea {
        border-radius: var(--theme-input-radius) !important;
        background-color: var(--theme-input-bg) !important;
        color: var(--theme-input-text) !important;
        border-color: var(--theme-input-border) !important;
      }

      input:focus, select:focus, textarea:focus {
        border-color: var(--theme-input-focus) !important;
      }

      /* Custom button radius */
      button {
        border-radius: var(--theme-btn-radius);
      }

      /* Global Table density rules */
      ${currentTheme.tableDensity === 'compact' ? `
        table th, table td {
          padding-top: 0.35rem !important;
          padding-bottom: 0.35rem !important;
          font-size: calc(var(--theme-table-font-size) - 1px) !important;
        }
      ` : currentTheme.tableDensity === 'spacious' ? `
        table th, table td {
          padding-top: 0.85rem !important;
          padding-bottom: 0.85rem !important;
          font-size: var(--theme-table-font-size) !important;
        }
      ` : `
        table th, table td {
          padding-top: 0.55rem !important;
          padding-bottom: 0.55rem !important;
          font-size: var(--theme-table-font-size) !important;
        }
      `}

      ${isHighContrast ? `
        button, a, input, select, textarea, table, th, td {
          border-width: 1.5px !important;
        }
      ` : ''}
    `;
  }, [currentTheme]);

  // Actions
  const selectPresetTheme = (themeId) => {
    const preset = PRESET_THEMES[themeId];
    if (!preset) return;
    posSound.playClick();
    setCurrentTheme((prev) => ({
      ...prev,
      activeThemeId: themeId,
      colors: { ...preset.colors }
    }));
  };

  const updateColor = (colorKey, hexVal) => {
    setCurrentTheme((prev) => ({
      ...prev,
      colors: {
        ...prev.colors,
        [colorKey]: hexVal
      }
    }));
  };

  const updateSetting = (key, value) => {
    setCurrentTheme((prev) => ({
      ...prev,
      [key]: value
    }));
  };

  const applyChanges = () => {
    posSound.playSuccess();
    // Already applied dynamically in preview
  };

  const saveChanges = async () => {
    posSound.playSuccess();
    setSavedTheme(currentTheme);
    localStorage.setItem('aarogyam_appearance_theme', JSON.stringify(currentTheme));
    try {
      await api.updateThemeSettings(currentTheme);
    } catch (err) {
      console.warn('Saved locally, backend sync note:', err.message);
    }
    setHasUnsavedChanges(false);
  };

  const cancelChanges = () => {
    posSound.playClick();
    setCurrentTheme(savedTheme);
    setHasUnsavedChanges(false);
  };

  const resetSection = (sectionKey) => {
    posSound.playClick();
    const preset = PRESET_THEMES[currentTheme.activeThemeId] || PRESET_THEMES.light;
    if (sectionKey === 'colors') {
      setCurrentTheme((prev) => ({
        ...prev,
        colors: { ...preset.colors }
      }));
    } else if (sectionKey === 'fonts') {
      setCurrentTheme((prev) => ({
        ...prev,
        fontFamily: DEFAULT_THEME_CONFIG.fontFamily,
        globalFontSize: DEFAULT_THEME_CONFIG.globalFontSize,
        headingSize: DEFAULT_THEME_CONFIG.headingSize,
        tableFontSize: DEFAULT_THEME_CONFIG.tableFontSize,
        sidebarFontSize: DEFAULT_THEME_CONFIG.sidebarFontSize,
        dialogFontSize: DEFAULT_THEME_CONFIG.dialogFontSize,
        cardFontSize: DEFAULT_THEME_CONFIG.cardFontSize,
        fontWeight: DEFAULT_THEME_CONFIG.fontWeight
      }));
    } else if (sectionKey === 'buttons') {
      setCurrentTheme((prev) => ({
        ...prev,
        buttonStyle: DEFAULT_THEME_CONFIG.buttonStyle,
        buttonRadius: DEFAULT_THEME_CONFIG.buttonRadius,
        buttonHeight: DEFAULT_THEME_CONFIG.buttonHeight,
        buttonWeight: DEFAULT_THEME_CONFIG.buttonWeight
      }));
    } else if (sectionKey === 'sidebar') {
      setCurrentTheme((prev) => ({
        ...prev,
        sidebarWidth: DEFAULT_THEME_CONFIG.sidebarWidth,
        sidebarMode: DEFAULT_THEME_CONFIG.sidebarMode,
        sidebarSpacing: DEFAULT_THEME_CONFIG.sidebarSpacing
      }));
    } else if (sectionKey === 'tables') {
      setCurrentTheme((prev) => ({
        ...prev,
        tableDensity: DEFAULT_THEME_CONFIG.tableDensity,
        gridLines: DEFAULT_THEME_CONFIG.gridLines,
        alternateRowColors: DEFAULT_THEME_CONFIG.alternateRowColors
      }));
    } else if (sectionKey === 'inputs') {
      setCurrentTheme((prev) => ({
        ...prev,
        inputHeight: DEFAULT_THEME_CONFIG.inputHeight,
        inputRadius: DEFAULT_THEME_CONFIG.inputRadius
      }));
    } else if (sectionKey === 'accessibility') {
      setCurrentTheme((prev) => ({
        ...prev,
        highContrast: false,
        largerText: false,
        focusIndicator: true,
        reducedMotion: false
      }));
    }
  };

  const restoreDefaultAppearance = async () => {
    if (!window.confirm('Restore Aarogyam default clinical theme appearance? All custom styling will be reset to factory defaults.')) {
      return;
    }
    posSound.playWarning();
    const defaults = { ...DEFAULT_THEME_CONFIG };
    setSavedTheme(defaults);
    setCurrentTheme(defaults);
    localStorage.setItem('aarogyam_appearance_theme', JSON.stringify(defaults));
    try {
      await api.resetThemeSettings();
    } catch {
      // safe fallback
    }
    setHasUnsavedChanges(false);
  };

  // Custom Themes Management
  const saveAsCustomTheme = (name) => {
    if (!name || !name.trim()) return;
    const newId = `custom_${Date.now()}`;
    const newCustom = {
      id: newId,
      name: name.trim(),
      description: 'User-created custom appearance profile',
      mode: currentTheme.colors.bgMain === '#000000' || currentTheme.colors.bgMain === '#090d16' ? 'dark' : 'light',
      colors: { ...currentTheme.colors }
    };
    setCurrentTheme((prev) => ({
      ...prev,
      activeThemeId: newId,
      customThemes: [...(prev.customThemes || []), newCustom]
    }));
    posSound.playSuccess();
  };

  const deleteCustomTheme = (customId) => {
    if (!window.confirm('Delete this custom theme profile?')) return;
    setCurrentTheme((prev) => ({
      ...prev,
      activeThemeId: prev.activeThemeId === customId ? 'light' : prev.activeThemeId,
      customThemes: (prev.customThemes || []).filter((ct) => ct.id !== customId)
    }));
    posSound.playClick();
  };

  const renameCustomTheme = (customId, newName) => {
    if (!newName || !newName.trim()) return;
    setCurrentTheme((prev) => ({
      ...prev,
      customThemes: (prev.customThemes || []).map((ct) => (ct.id === customId ? { ...ct, name: newName.trim() } : ct))
    }));
    posSound.playClick();
  };

  const duplicateCustomTheme = (customId) => {
    const target = (currentTheme.customThemes || []).find((ct) => ct.id === customId);
    if (!target) return;
    const copyId = `custom_${Date.now()}`;
    const copyObj = {
      ...target,
      id: copyId,
      name: `${target.name} (Copy)`
    };
    setCurrentTheme((prev) => ({
      ...prev,
      customThemes: [...(prev.customThemes || []), copyObj]
    }));
    posSound.playSuccess();
  };

  // Export / Import
  const exportThemeJSON = () => {
    posSound.playClick();
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(currentTheme, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', dataStr);
    dlAnchor.setAttribute('download', `aarogyam-theme-${currentTheme.activeThemeId}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();
  };

  const importThemeJSON = (jsonString) => {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON structure');
      if (!parsed.colors || typeof parsed.colors !== 'object') throw new Error('Missing colors schema in theme file');

      const validated = { ...DEFAULT_THEME_CONFIG, ...parsed };
      setCurrentTheme(validated);
      posSound.playSuccess();
      alert('Theme imported successfully into live preview! Click "Save Changes" to persist.');
    } catch (err) {
      posSound.playWarning();
      alert(`Theme Import Failed: ${err.message}`);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme: currentTheme,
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
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
