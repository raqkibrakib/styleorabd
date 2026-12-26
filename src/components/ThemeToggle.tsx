'use client';

import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const THEME_STORAGE_KEY = 'styleora_theme_v1';

export function ThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setMounted(true);
    const darkActive = document.documentElement.classList.contains('dark');
    setIsDark(darkActive);

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const nextDark = e.newValue === 'dark';
        document.documentElement.classList.toggle('dark', nextDark);
        document.documentElement.style.colorScheme = nextDark ? 'dark' : 'light';
        setIsDark(nextDark);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleToggle = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    document.documentElement.style.colorScheme = nextDark ? 'dark' : 'light';
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  };

  return (
    <button
      type="button"
      data-testid="theme-toggle-btn"
      onClick={handleToggle}
      aria-pressed={mounted ? isDark : false}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to night mode'}
      title={isDark ? 'Light mode' : 'Night mode'}
      className="w-6 h-6 min-[400px]:w-7 min-[400px]:h-7 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F9C823]"
    >
      <Moon className="w-[15px] h-[15px] min-[400px]:w-[17px] min-[400px]:h-[17px] sm:w-[18px] sm:h-[18px] block dark:hidden" />
      <Sun className="w-[15px] h-[15px] min-[400px]:w-[17px] min-[400px]:h-[17px] sm:w-[18px] sm:h-[18px] text-[#F9C823] hidden dark:block" />
    </button>
  );
}
