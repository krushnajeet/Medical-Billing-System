import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  MASTER_SHORTCUTS
} from '../utils/shortcutRegistry';
import {
  normalizeKeyEvent,
  normalizeKeySequence,
  formatKeyForDisplay,
  isTypingInInput,
  loadCustomShortcuts,
  saveCustomShortcuts,
  getEffectiveShortcuts,
  detectConflictForRebind,
  detectAllConflicts
} from '../utils/shortcutManager';
import { useModules } from './ModuleContext';
import { posSound } from '../utils/sound';

const ShortcutContext = createContext(null);

export function ShortcutProvider({ children, currentTab = 'billing' }) {
  const { isModuleEnabled, canAccessModule, hasPermission } = useModules();

  const [effectiveShortcuts, setEffectiveShortcuts] = useState(() => getEffectiveShortcuts());
  const [activeContext, setActiveContext] = useState(currentTab);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [conflicts, setConflicts] = useState(() => detectAllConflicts(getEffectiveShortcuts()));

  // Active registered handlers map: { [shortcutId]: Function }
  const handlersRef = useRef({});

  // Sync activeContext with tab changes
  useEffect(() => {
    setActiveContext(currentTab);
  }, [currentTab]);

  // Register an action handler for a specific shortcut ID
  const registerAction = useCallback((shortcutId, handler) => {
    handlersRef.current[shortcutId] = handler;
    return () => {
      delete handlersRef.current[shortcutId];
    };
  }, []);

  // Update a shortcut binding with conflict checking
  const updateShortcutKey = useCallback((shortcutId, newKey) => {
    const norm = normalizeKeySequence(newKey);
    if (!norm) return { success: false, error: 'Invalid key combination.' };

    const conflict = detectConflictForRebind(shortcutId, norm, effectiveShortcuts);
    if (conflict) {
      return { success: false, error: conflict.message, conflict };
    }

    const currentMap = loadCustomShortcuts();
    currentMap[shortcutId] = norm;
    saveCustomShortcuts(currentMap);

    const updated = getEffectiveShortcuts();
    setEffectiveShortcuts(updated);
    setConflicts(detectAllConflicts(updated));

    posSound.playClick();
    return { success: true };
  }, [effectiveShortcuts]);

  // Reset a single shortcut to default
  const resetShortcutKey = useCallback((shortcutId) => {
    const currentMap = loadCustomShortcuts();
    delete currentMap[shortcutId];
    saveCustomShortcuts(currentMap);

    const updated = getEffectiveShortcuts();
    setEffectiveShortcuts(updated);
    setConflicts(detectAllConflicts(updated));

    posSound.playClick();
  }, []);

  // Reset all shortcuts to system defaults
  const resetAllShortcuts = useCallback(() => {
    saveCustomShortcuts({});
    const updated = getEffectiveShortcuts();
    setEffectiveShortcuts(updated);
    setConflicts(detectAllConflicts(updated));
    posSound.playClick();
  }, []);

  // Get current key badge for a shortcut ID (for rendering on UI buttons)
  const getShortcutBadge = useCallback((shortcutId) => {
    const sc = effectiveShortcuts.find((s) => s.id === shortcutId);
    if (!sc) return '';
    return formatKeyForDisplay(sc.currentKey);
  }, [effectiveShortcuts]);

  // =========================================================================
  // MASTER KEYDOWN LISTENER (SINGLETON EVENT DISPATCHER)
  // =========================================================================
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 1. SAFETY: Never interfere with native clipboard & text editing in inputs
      const inInput = isTypingInInput(e.target);
      if (inInput) {
        // Allow standard Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+A, Ctrl+Z, Ctrl+Y
        if (
          e.ctrlKey &&
          !e.altKey &&
          ['c', 'v', 'x', 'a', 'z', 'y'].includes(e.key.toLowerCase())
        ) {
          return; // Let browser natively handle
        }
      }

      // 2. Open Keyboard Shortcuts Help: Ctrl + / or ?
      if (
        (e.ctrlKey && (e.key === '/' || e.code === 'Slash')) ||
        (e.key === '?' && !inInput)
      ) {
        e.preventDefault();
        e.stopPropagation();
        posSound.playClick();
        setIsHelpOpen((prev) => !prev);
        return;
      }

      // 3. Normalize the pressed key sequence
      const pressedSeq = normalizeKeyEvent(e);
      if (!pressedSeq) return;

      // 4. Find all registered shortcuts matching this key sequence
      const matchingShortcuts = effectiveShortcuts.filter(
        (sc) => sc.currentKey === pressedSeq
      );

      if (matchingShortcuts.length === 0) return;

      // 5. Select the best match based on context precedence (Active Context > Global)
      let candidate = matchingShortcuts.find(
        (sc) => sc.context === activeContext
      );

      if (!candidate) {
        candidate = matchingShortcuts.find((sc) => sc.context === 'global');
      }

      if (!candidate) return;

      // 5b. CONTEXT PRIORITY & MODAL SUPPRESSION (Priority 1: Active Modal Dialog)
      // If a modal overlay/dialog is currently active, suppress background page-level
      // shortcuts (e.g. F8, F9, Ctrl+N in billing) so they never execute behind open dialogs.
      const isModalActive = () => {
        if (typeof document === 'undefined') return false;
        const modalEl = document.querySelector(
          '[data-portal-modal="true"], [role="dialog"], .fixed.inset-0.z-\\[9999\\], .fixed.inset-0.z-50, .fixed.inset-0.bg-slate-900\\/60, .fixed.inset-0.bg-slate-950\\/70'
        );
        if (modalEl) return true;
        if (document.body && document.body.style.overflow === 'hidden') return true;
        return false;
      };

      if (isModalActive()) {
        if (candidate.context !== 'modal' && !candidate.id.startsWith('modal.')) {
          return;
        }
      }

      // 6. Input focus safety check
      if (inInput && !candidate.allowInInput) {
        // Shortcut is not allowed while editing a text field
        return;
      }

      // 7. Module activation check
      if (candidate.moduleId && isModuleEnabled) {
        if (!isModuleEnabled(candidate.moduleId)) {
          // Module is disabled globally! Reject shortcut execution safely
          e.preventDefault();
          posSound.playWarning();
          console.warn(`[ShortcutManager] Action blocked: module "${candidate.moduleId}" is deactivated.`);
          return;
        }
      }

      // 8. User authorization / Permission check
      if (candidate.moduleId && candidate.requiredAction && hasPermission) {
        if (!hasPermission(candidate.moduleId, candidate.requiredAction)) {
          e.preventDefault();
          posSound.playWarning();
          console.warn(`[ShortcutManager] Action blocked: insufficient privilege for "${candidate.requiredAction}" on "${candidate.moduleId}".`);
          return;
        }
      }

      // 9. Check if an action handler is currently mounted for this shortcut
      const handler = handlersRef.current[candidate.id];
      if (typeof handler === 'function') {
        e.preventDefault();
        e.stopPropagation();
        try {
          handler(e);
        } catch (err) {
          console.error(`[ShortcutManager] Error executing handler for ${candidate.id}:`, err);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true); // Use capture phase
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [effectiveShortcuts, activeContext, isModuleEnabled, hasPermission]);

  const value = {
    shortcuts: effectiveShortcuts,
    activeContext,
    setActiveContext,
    isHelpOpen,
    setIsHelpOpen,
    conflicts,
    registerAction,
    updateShortcutKey,
    resetShortcutKey,
    resetAllShortcuts,
    getShortcutBadge
  };

  return (
    <ShortcutContext.Provider value={value}>
      {children}
    </ShortcutContext.Provider>
  );
}

/**
 * Hook to consume ShortcutContext
 */
export function useShortcuts() {
  const ctx = useContext(ShortcutContext);
  if (!ctx) {
    throw new Error('useShortcuts must be used within a ShortcutProvider');
  }
  return ctx;
}

/**
 * Hook for components to bind an action to a shortcut ID
 */
export function useShortcut(shortcutId, handler, deps = []) {
  const { registerAction } = useShortcuts();
  useEffect(() => {
    if (!shortcutId || typeof handler !== 'function') return;
    return registerAction(shortcutId, handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shortcutId, registerAction, ...deps]);
}

/**
 * Hook for pages/components to bind multiple context shortcuts in a batch
 */
export function useContextShortcuts(contextName, actionsMap = {}, deps = []) {
  const { registerAction, setActiveContext } = useShortcuts();

  useEffect(() => {
    if (contextName) {
      setActiveContext(contextName);
    }
    const unregisters = [];
    Object.entries(actionsMap).forEach(([id, handler]) => {
      if (typeof handler === 'function') {
        unregisters.push(registerAction(id, handler));
      }
    });

    return () => {
      unregisters.forEach((unreg) => unreg && unreg());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextName, ...deps]);
}
