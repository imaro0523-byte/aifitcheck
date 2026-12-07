'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  darkLabel?: string;
  lightLabel?: string;
}

export function ThemeToggle({
  darkLabel = 'Switch to dark mode',
  lightLabel = 'Switch to light mode',
}: ThemeToggleProps) {
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      try {
        localStorage.setItem('aifitcheck-theme', 'dark');
      } catch {
        // Ignore storage restrictions
      }
    } else {
      document.documentElement.classList.remove('dark');
      try {
        localStorage.setItem('aifitcheck-theme', 'light');
      } catch {
        // Ignore storage restrictions
      }
    }
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={mounted && isDark ? lightLabel : darkLabel}
      title={mounted && isDark ? lightLabel : darkLabel}
      data-testid="theme-toggle"
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-400 dark:hover:text-blue-400"
    >
      {mounted && isDark ? (
        <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
      )}
    </button>
  );
}
