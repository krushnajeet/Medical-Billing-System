import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * GlobalModalPortal:
 * Centralized portal system that attaches modals directly to document.body.
 * Guarantees that fixed inset-0 spans the exact laptop screen viewport
 * and flex centers popups relative to the entire screen, completely unaffected
 * by any nested parent containers, sidebars, page layouts, or transforms.
 */
export default function GlobalModalPortal({ children }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Lock body scrolling while modal overlay is active
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(children, document.body);
}
