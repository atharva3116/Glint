'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { SunMoonThemeToggle } from '@/components/ui/sun-moon-theme-toggle';

export type GlintTheme = 'light' | 'dark';

const STORAGE_KEY = 'glint_theme_v1';

interface ThemeContextValue {
  theme: GlintTheme;
  isDark: boolean;
  setTheme: (next: GlintTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeToDocument(next: GlintTheme) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', next);
  document.documentElement.style.colorScheme = next;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<GlintTheme>('light');

  useEffect(() => {
    let initial: GlintTheme = 'light';
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        initial = saved;
      }
    } catch {
      initial = 'light';
    }
    applyThemeToDocument(initial);
    const t = window.setTimeout(() => {
      setThemeState(initial);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const setTheme = useCallback((next: GlintTheme) => {
    setThemeState(next);
    applyThemeToDocument(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: GlintTheme = prev === 'dark' ? 'light' : 'dark';
      applyThemeToDocument(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ThemeContext.Provider
        value={{
          theme,
          isDark: theme === 'dark',
          setTheme,
          toggleTheme,
        }}
      >
        {children}
      </ThemeContext.Provider>
    </MotionConfig>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return ctx;
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, isDark, setTheme } = useTheme();

  return (
    <SunMoonThemeToggle
      theme={theme}
      onThemeChange={setTheme}
      syncDocument={false}
      size={40}
      duration={1740}
      sky
      aria-label={isDark ? 'Switch to light mode' : 'Switch to night mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to night mode'}
      aria-pressed={isDark}
      className={`glint-theme-toggle ${className}`}
      classNames={{
        sun: 'text-[#3b5bdb] drop-shadow-[0_0_8px_rgba(91,124,240,0.45)]',
        moon: 'text-[#2fe0d0] drop-shadow-[0_0_8px_rgba(47,224,208,0.65)]',
      }}
    />
  );
}
