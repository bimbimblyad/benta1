'use client';

import { useEffect } from 'react';

/**
 * Auth screens are light by default. Dark mode is used here only when the user
 * explicitly chose it earlier (stored preference from the in-app toggle).
 */
export default function AuthThemeGuard() {
  useEffect(() => {
    let chosenDark = false;
    try {
      chosenDark = localStorage.getItem('ebentau-theme') === 'dark';
    } catch {
      /* storage unavailable — stay light */
    }
    document.documentElement.classList.toggle('dark', chosenDark);
  }, []);

  return null;
}
