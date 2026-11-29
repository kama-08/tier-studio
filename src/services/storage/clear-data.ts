import { languages, languagePackPath } from '@/app/language-catalog';
import { LANGUAGE_STORAGE_KEY, resetLanguage } from '@/app/language';
import { SIDEBAR_STORAGE_KEY, resetSidebarVisibility } from '@/app/layout';
import { projects } from '@/app/services';
import { THEME_STORAGE_KEY, resetThemePreference } from '@/app/theme';
import { resetEditorState } from '@/features/editor/editor-store';
import { trackOperation, waitForOperations } from '@/services/operations';
import { notifyDataCleared } from './data-sync';
import type { ProjectRepository } from './project-repository';
import { STYLE_PRESETS_STORAGE_KEY } from './style-presets';

export const APP_STORAGE_PREFIX = 'tier-studio.';

export const KNOWN_APP_STORAGE_KEYS: readonly string[] = [
  THEME_STORAGE_KEY,
  SIDEBAR_STORAGE_KEY,
  STYLE_PRESETS_STORAGE_KEY,
  LANGUAGE_STORAGE_KEY,
  ...languages.flatMap(({ id }) =>
    id === 'en' ? [] : [`${APP_STORAGE_PREFIX}${languagePackPath(id)}`],
  ),
];

export function clearAppLocalStorage(storage?: Storage): void {
  const target =
    storage ?? (typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage);
  if (!target) return;
  const keys = new Set<string>(KNOWN_APP_STORAGE_KEYS);
  const length = typeof target.length === 'number' ? target.length : 0;
  if (typeof target.key === 'function') {
    for (let index = 0; index < length; index++) {
      const key = target.key(index);
      if (key?.startsWith(APP_STORAGE_PREFIX)) keys.add(key);
    }
  }
  for (const key of keys) {
    target.removeItem(key);
  }
}

export type ClearSavedDataOptions = {
  repository?: Pick<ProjectRepository, 'clearAll'>;
  storage?: Storage;
  resetState?: () => void;
  notify?: () => void;
};

/**
 * Deletes all user-saved Tier Studio data in the current installation
 * (IndexedDB projects/assets and `tier-studio.*` localStorage keys)
 * without touching the service worker, Cache Storage offline shell,
 * unrelated origin storage, or user-exported `.tier`/`.png` files.
 */
export async function clearAllSavedData(options: ClearSavedDataOptions = {}): Promise<void> {
  const repository = options.repository ?? projects;
  const resetState =
    options.resetState ??
    (() => {
      resetThemePreference();
      resetSidebarVisibility();
      resetLanguage();
    });
  const notify = options.notify ?? notifyDataCleared;

  await waitForOperations();
  await trackOperation(async () => {
    await repository.clearAll();
    resetEditorState();
    try {
      clearAppLocalStorage(options.storage);
    } catch (error) {
      // IndexedDB was already cleared; inform open tabs before surfacing the failure for retry.
      notify();
      throw error;
    }
    resetState();
    notify();
  });
}
