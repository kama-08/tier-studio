import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { subscribeToDataCleared } from '@/services/storage/data-sync';

export const SIDEBAR_STORAGE_KEY = 'tier-studio.sidebar.v1';
const PHONE_MEDIA_QUERY = '(max-width: 550px)';

export function isPhonePinnedSidebarRoute(pathname: string) {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/' || normalized === '/settings';
}

function subscribeToPhoneViewport(onChange: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const media = window.matchMedia(PHONE_MEDIA_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getIsPhoneViewport() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(PHONE_MEDIA_QUERY).matches;
}

export function useIsPhoneViewport() {
  return useSyncExternalStore(subscribeToPhoneViewport, getIsPhoneViewport, () => false);
}

function readSidebarVisibility() {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) !== 'hidden';
  } catch {
    return true;
  }
}

export const useSidebarStore = create<{
  visible: boolean;
  toggle: () => void;
}>((set, get) => ({
  visible: readSidebarVisibility(),
  toggle: () => {
    const visible = !get().visible;
    set({ visible });
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, visible ? 'visible' : 'hidden');
    } catch {
      // The toggle still works when persistent storage is unavailable.
    }
  },
}));

export function resetSidebarVisibility() {
  useSidebarStore.setState({ visible: true });
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === SIDEBAR_STORAGE_KEY || event.key === null) {
      useSidebarStore.setState({ visible: readSidebarVisibility() });
    }
  });
  subscribeToDataCleared(() => {
    useSidebarStore.setState({ visible: readSidebarVisibility() });
  });
}
