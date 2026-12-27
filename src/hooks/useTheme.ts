import { create } from 'zustand';
import { STORAGE_KEYS } from '@/constants';

export const THEME_COLOR_LIGHT = '#F7F5F0';
export const THEME_COLOR_DARK = '#121110';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.THEME);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return 'system';
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? getSystemTheme() : mode;
}

function applyThemeToDOM(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.style.colorScheme = resolved;
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute(
        'content',
        resolved === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT,
      );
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

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialMode,
  resolvedTheme: resolveTheme(initialMode),
  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      try {
        if (theme === 'system') {
          localStorage.removeItem(STORAGE_KEYS.THEME);
        } else {
          localStorage.setItem(STORAGE_KEYS.THEME, theme);
        }
      } catch {
        // Ignore storage access errors
      }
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

export function initTheme(): void {
  const mode = useThemeStore.getState().theme;
  const resolvedTheme = applyThemeToDOM(mode);
  useThemeStore.setState({ resolvedTheme });
}
