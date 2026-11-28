/**
 * AAROGYAM PHARMACY ERP - CENTRALIZED SHORTCUT MANAGER UTILITIES
 * Normalization, Conflict Detection, Local Persistence & Event Resolution
 */

import { MASTER_SHORTCUTS } from './shortcutRegistry';

const STORAGE_KEY = 'aarogyam_custom_shortcuts_v2';

/**
 * Normalizes a keyboard event into a standardized lowercase string (e.g. "ctrl+alt+delete")
 */
export function normalizeKeyEvent(e) {
  if (!e || typeof e.key !== 'string') return '';

  const parts = [];

  // Modifiers in canonical order: ctrl, alt, shift, meta
  if (e.ctrlKey) parts.push('ctrl');
  if (e.altKey) parts.push('alt');
  if (e.shiftKey) parts.push('shift');
  if (e.metaKey) parts.push('meta');

  // Normalize special keys
  let rawKey = e.key.toLowerCase();

  // If the key is just a modifier itself, don't double count
  if (['control', 'alt', 'shift', 'meta'].includes(rawKey)) {
    return '';
  }

  // Map key names
  const keyMap = {
    ' ': 'space',
    'spacebar': 'space',
    'esc': 'escape',
    'del': 'delete',
    'ins': 'insert',
    'return': 'enter',
    'up': 'arrowup',
    'down': 'arrowdown',
    'left': 'arrowleft',
    'right': 'arrowright'
  };

  const cleanKey = keyMap[rawKey] || rawKey;
  parts.push(cleanKey);

  return parts.join('+');
}

/**
 * Normalizes a key sequence string (e.g., "Ctrl + N" -> "ctrl+n")
 */
export function normalizeKeySequence(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .replace(/\s+/g, '')
    .split('+')
    .sort((a, b) => {
      const order = { ctrl: 1, alt: 2, shift: 3, meta: 4 };
      const oa = order[a] || 5;
      const ob = order[b] || 5;
      return oa - ob;
    })
    .join('+');
}

/**
 * Formats a normalized sequence for human-readable display in the UI (e.g. "ctrl+n" -> "Ctrl + N")
 */
export function formatKeyForDisplay(normalized) {
  if (!normalized) return '';
  const parts = normalized.split('+');
  return parts
    .map((p) => {
      switch (p.toLowerCase()) {
        case 'ctrl':
          return 'Ctrl';
        case 'alt':
          return 'Alt';
        case 'shift':
          return 'Shift';
        case 'meta':
          return 'Win';
        case 'space':
          return 'Space';
        case 'enter':
          return 'Enter';
        case 'escape':
          return 'Esc';
        case 'insert':
          return 'Insert';
        case 'delete':
          return 'Delete';
        case 'arrowup':
          return '↑';
        case 'arrowdown':
          return '↓';
        case 'arrowleft':
          return '←';
        case 'arrowright':
          return '→';
        default:
          return p.toUpperCase();
      }
    })
    .join(' + ');
}

/**
 * Checks whether the currently focused element is an interactive text input
 * where standard typing must be protected.
 */
export function isTypingInInput(target) {
  if (!target) {
    target = document.activeElement;
  }
  if (!target || !target.tagName) return false;

  const tag = target.tagName.toUpperCase();
  if (tag === 'INPUT') {
    const type = (target.getAttribute('type') || 'text').toLowerCase();
    // Exclude button-like inputs
    const nonTextTypes = ['checkbox', 'radio', 'submit', 'reset', 'button', 'range', 'color'];
    return !nonTextTypes.includes(type);
  }
  if (tag === 'TEXTAREA') return true;
  if (target.isContentEditable) return true;
  return false;
}

/**
 * Load user customized shortcut mappings from localStorage
 */
export function loadCustomShortcuts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load custom shortcuts:', err);
    return {};
  }
}

/**
 * Persist user customized shortcut mappings to localStorage
 */
export function saveCustomShortcuts(customMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(customMap));
  } catch (err) {
    console.error('Failed to save custom shortcuts:', err);
  }
}

/**
 * Compute the effective shortcuts list by merging MASTER_SHORTCUTS with custom overrides
 */
export function getEffectiveShortcuts() {
  const customMap = loadCustomShortcuts();
  return MASTER_SHORTCUTS.map((sc) => {
    const customKey = customMap[sc.id];
    return {
      ...sc,
      currentKey: customKey ? normalizeKeySequence(customKey) : normalizeKeySequence(sc.defaultKey),
      isCustomized: Boolean(customKey && normalizeKeySequence(customKey) !== normalizeKeySequence(sc.defaultKey))
    };
  });
}

/**
 * Detect conflicts for a proposed key assignment in a given context.
 * A conflict occurs if another shortcut in the same context (or in 'global')
 * uses the exact same key.
 */
export function detectConflictForRebind(shortcutId, newKey, effectiveList) {
  const target = effectiveList.find((s) => s.id === shortcutId);
  if (!target) return null;

  const normNew = normalizeKeySequence(newKey);
  if (!normNew) return null;

  // Search for colliding shortcuts
  for (const other of effectiveList) {
    if (other.id === shortcutId) continue;
    if (other.currentKey === normNew) {
      // Direct context collision
      if (other.context === target.context) {
        return {
          collidingWith: other,
          type: 'exact',
          message: `Conflict: Already assigned to "${other.label}" in the same context (${other.context}).`
        };
      }
      // Global collision
      if (other.context === 'global' || target.context === 'global') {
        return {
          collidingWith: other,
          type: 'global',
          message: `Conflict: Collides with global shortcut "${other.label}".`
        };
      }
    }
  }

  return null;
}

/**
 * Finds all active conflicts across the entire shortcut registry.
 */
export function detectAllConflicts(effectiveList) {
  const conflicts = [];
  const map = new Map();

  for (const item of effectiveList) {
    const key = `${item.context}:${item.currentKey}`;
    if (map.has(key)) {
      conflicts.push({
        key: item.currentKey,
        items: [map.get(key), item]
      });
    } else {
      map.set(key, item);
    }
  }

  return conflicts;
}
