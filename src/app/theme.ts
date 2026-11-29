import { useEffect } from 'react';
import { create } from 'zustand';
import { setNativeTheme } from '@/platform/theme';
import { subscribeToDataCleared } from '@/services/storage/data-sync';

export type ThemePreference = 'light' | 'dark' | 'system';
type Theme = 'light' | 'dark';
export const THEME_STORAGE_KEY = 'tier-studio.theme.v1';
const SYSTEM_QUERY = '(prefers-color-scheme: dark)';

function parsePreference(value: string | null | undefined): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

function resolveTheme(preference: ThemePreference): Theme {
  if (preference !== 'system') return preference;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia(SYSTEM_QUERY).matches ? 'dark' : 'light';
}

function applyTheme(preference: ThemePreference): Theme {
  const theme = resolveTheme(preference);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.themePreference = preference;
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#141419' : '#f5f3ee');
  }
  setNativeTheme(preference === 'system' ? null : theme);
  return theme;
}

const initialPreference = parsePreference(
  typeof document === 'undefined' ? undefined : document.documentElement.dataset.themePreference,
);

export const useThemeStore = create<{
  preference: ThemePreference;
  theme: Theme;
  setPreference: (preference: ThemePreference) => void;
}>((set) => ({
  preference: initialPreference,
  theme: resolveTheme(initialPreference),
  setPreference: (preference) => {
    const theme = applyTheme(preference);
    set({ preference, theme });
    try {
      localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Keep the selected theme usable even when persistent storage is blocked.
    }
  },
}));

export function resetThemePreference() {
  useThemeStore.setState({ preference: 'system', theme: applyTheme('system') });
}

export function useThemeSynchronization() {
  useEffect(() => {
    function synchronize(preference: ThemePreference) {
      useThemeStore.setState({ preference, theme: applyTheme(preference) });
    }
    function systemChanged() {
      if (useThemeStore.getState().preference === 'system') synchronize('system');
    }
    function storageChanged(event: StorageEvent) {
      if (event.key === THEME_STORAGE_KEY || event.key === null)
        synchronize(parsePreference(event.newValue));
    }
    const system = window.matchMedia(SYSTEM_QUERY);
    synchronize(useThemeStore.getState().preference);
    system.addEventListener('change', systemChanged);
    window.addEventListener('storage', storageChanged);
    const unsubscribeClear = subscribeToDataCleared(() => {
      try {
        synchronize(parsePreference(localStorage.getItem(THEME_STORAGE_KEY)));
      } catch {
        synchronize('system');
      }
    });
    return () => {
      system.removeEventListener('change', systemChanged);
      window.removeEventListener('storage', storageChanged);
      unsubscribeClear();
    };
  }, []);
}
