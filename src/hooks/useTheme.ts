import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'rentive-theme';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark' || stored === 'system') {
    return stored;
  }
  return 'system';
}

function applyThemeToDOM(mode: ThemeMode): ResolvedTheme {
  const resolved: ResolvedTheme = mode === 'system' ? getSystemTheme() : mode;
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.style.colorScheme = resolved;
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', resolved === 'dark' ? '#0e0e0d' : '#faf9f6');
    }
  }
  return resolved;
}

interface ThemeState {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemeMode) => void;
  syncSystemTheme: () => void;
}

const initialMode = getStoredTheme();
const initialResolved = applyThemeToDOM(initialMode);

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialMode,
  resolvedTheme: initialResolved,
  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, theme);
    }
    const resolvedTheme = applyThemeToDOM(theme);
    set({ theme, resolvedTheme });
  },
  syncSystemTheme: () => {
    const { theme } = get();
    if (theme === 'system') {
      const resolvedTheme = applyThemeToDOM('system');
      set({ resolvedTheme });
    }
  },
}));
