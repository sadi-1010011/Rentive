import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '@/constants';

function mockMatchMedia(prefersDark: boolean) {
  const listeners = new Set<() => void>();
  const mq = {
    matches: prefersDark,
    media: '(prefers-color-scheme: dark)',
    addEventListener: vi.fn((_ev: string, cb: () => void) => listeners.add(cb)),
    removeEventListener: vi.fn((_ev: string, cb: () => void) => listeners.delete(cb)),
    addListener: vi.fn((cb: () => void) => listeners.add(cb)),
    removeListener: vi.fn((cb: () => void) => listeners.delete(cb)),
    dispatchEvent: vi.fn(),
  };
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn(() => mq),
  });
  return {
    setDark(next: boolean) {
      mq.matches = next;
      listeners.forEach((cb) => cb());
    },
  };
}

describe('useThemeStore', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    document.documentElement.className = '';
    document.documentElement.style.colorScheme = '';
    document.head.innerHTML = '<meta name="theme-color" content="#F7F5F0" />';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to system mode and resolves light when OS prefers light', async () => {
    mockMatchMedia(false);
    const { useThemeStore, initTheme, THEME_COLOR_LIGHT } = await import('@/hooks/useTheme');

    initTheme();
    const state = useThemeStore.getState();
    expect(state.theme).toBe('system');
    expect(state.resolvedTheme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOR_LIGHT,
    );
  });

  it('defaults to system mode and resolves dark when OS prefers dark', async () => {
    mockMatchMedia(true);
    const { useThemeStore, initTheme, THEME_COLOR_DARK } = await import('@/hooks/useTheme');

    initTheme();
    const state = useThemeStore.getState();
    expect(state.theme).toBe('system');
    expect(state.resolvedTheme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOR_DARK,
    );
  });

  it('persists explicit dark/light overrides and removes key when returning to system', async () => {
    mockMatchMedia(false);
    const { useThemeStore, THEME_COLOR_DARK, THEME_COLOR_LIGHT } = await import(
      '@/hooks/useTheme'
    );

    useThemeStore.getState().setTheme('dark');
    expect(localStorage.getItem(STORAGE_KEYS.THEME)).toBe('dark');
    expect(useThemeStore.getState().resolvedTheme).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOR_DARK,
    );

    useThemeStore.getState().setTheme('light');
    expect(localStorage.getItem(STORAGE_KEYS.THEME)).toBe('light');
    expect(useThemeStore.getState().resolvedTheme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOR_LIGHT,
    );

    useThemeStore.getState().setTheme('system');
    expect(localStorage.getItem(STORAGE_KEYS.THEME)).toBeNull();
    expect(useThemeStore.getState().theme).toBe('system');
    expect(useThemeStore.getState().resolvedTheme).toBe('light');
  });

  it('falls back to system when stored value is invalid or legacy "system"', async () => {
    localStorage.setItem(STORAGE_KEYS.THEME, 'invalid-mode');
    mockMatchMedia(true);
    const { useThemeStore } = await import('@/hooks/useTheme');

    expect(useThemeStore.getState().theme).toBe('system');
    expect(useThemeStore.getState().resolvedTheme).toBe('dark');
  });

  it('syncSystemTheme updates DOM only when theme is system', async () => {
    const media = mockMatchMedia(false);
    const { useThemeStore } = await import('@/hooks/useTheme');

    media.setDark(true);
    useThemeStore.getState().syncSystemTheme();
    expect(useThemeStore.getState().resolvedTheme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Explicit light override must ignore OS dark change
    useThemeStore.getState().setTheme('light');
    media.setDark(true);
    useThemeStore.getState().syncSystemTheme();
    expect(useThemeStore.getState().resolvedTheme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
