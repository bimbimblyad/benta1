'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

/** Light/dark switch for the auth screens. Uses the same persisted choice as
 * the in-app hamburger toggle so the preference carries into the app. */
export default function AuthThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggle = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('ebentau-theme', next ? 'dark' : 'light');
    } catch {
      /* storage unavailable */
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="fixed top-4 right-4 z-50 grid place-items-center w-10 h-10 rounded-full border border-[#bbf7d0] bg-white/90 text-[#4b7a5e] shadow-sm backdrop-blur transition-colors hover:border-[#16a34a] hover:text-[#16a34a] dark:bg-[#122018] dark:border-[#26432f] dark:text-[#9fb8a7] dark:hover:text-[#86efac]"
    >
      {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}
