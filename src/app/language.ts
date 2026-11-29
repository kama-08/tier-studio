import { create } from 'zustand';
import {
  languages,
  languagePackOrigin,
  languagePackPath,
  languagePackVersion,
  type DownloadableLocale,
  type Locale,
} from './language-catalog';
import { subscribeToDataCleared } from '@/services/storage/data-sync';

type Messages = Record<string, string>;
type Pack = { locale: DownloadableLocale; version: number; messages: Messages };
type InstalledPacks = Partial<Record<DownloadableLocale, Pack>>;
type Values = Record<string, string | number>;
export const LANGUAGE_STORAGE_KEY = 'tier-studio.language';
const packKey = (locale: DownloadableLocale) => `tier-studio.${languagePackPath(locale)}`;
let generation = 0;

function parsePack(locale: DownloadableLocale, value: unknown): Pack | null {
  if (!value || typeof value !== 'object') return null;
  const { locale: id, version, messages } = value as Partial<Pack>;
  if (id !== locale || version !== languagePackVersion || !messages || typeof messages !== 'object')
    return null;
  const entries = Object.values(messages);
  if (
    Array.isArray(messages) ||
    !entries.length ||
    entries.some((text) => typeof text !== 'string')
  )
    return null;
  return { locale, version, messages };
}

function getSavedLanguage() {
  const packs: InstalledPacks = {};
  let locale: Locale = 'en';
  for (const { id } of languages) {
    if (id === 'en') continue;
    try {
      const pack = parsePack(id, JSON.parse(localStorage.getItem(packKey(id)) ?? 'null'));
      if (pack) packs[id] = pack;
    } catch {
      // An unreadable pack can be downloaded again in Settings.
    }
  }
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    locale = languages.find(({ id }) => id !== 'en' && id === saved && packs[id])?.id ?? 'en';
  } catch {
    // English is available even when persistent storage is blocked.
  }
  return { locale, packs, t: translator(locale, packs) };
}

function translator(locale: Locale, packs: InstalledPacks) {
  const messages = locale === 'en' ? undefined : packs[locale]?.messages;
  return (english: string, values?: Values) => {
    const text =
      messages && Object.hasOwn(messages, english) ? messages[english] || english : english;
    return values
      ? text.replace(/\{(\w+)\}/g, (token, key: string) =>
          Object.hasOwn(values, key) ? String(values[key]) : token,
        )
      : text;
  };
}

const initial = getSavedLanguage();

export const useLanguageStore = create<{
  locale: Locale;
  packs: InstalledPacks;
  t: ReturnType<typeof translator>;
  pending: DownloadableLocale | null;
  failure: { locale: Locale; reason: 'download' | 'save' } | null;
  choose: (locale: Locale, desktop: boolean) => Promise<void>;
}>((set, get) => {
  function activate(locale: Locale, packs: InstalledPacks) {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
    if (typeof document !== 'undefined') document.documentElement.lang = locale;
    set({ locale, t: translator(locale, packs) });
  }

  return {
    ...initial,
    pending: null,
    failure: null,
    async choose(locale, desktop) {
      if (get().pending || get().locale === locale) return;
      const { packs } = get();
      const startedGeneration = generation;
      set({ failure: null });
      if (locale === 'en' || packs[locale]) {
        try {
          activate(locale, packs);
        } catch {
          set({ failure: { locale, reason: 'save' } });
        }
        return;
      }

      set({ pending: locale });
      let pack: Pack | null = null;
      try {
        const origin = desktop && !import.meta.env.DEV ? languagePackOrigin : '';
        const response = await fetch(`${origin}/${languagePackPath(locale)}`, {
          credentials: 'omit',
          signal: AbortSignal.timeout(15_000),
        });
        if (response.ok) pack = parsePack(locale, await response.json());
      } catch {
        // The user can retry a failed or interrupted download.
      }
      if (generation !== startedGeneration) return;
      try {
        if (pack) {
          localStorage.setItem(packKey(locale), JSON.stringify(pack));
          const installed = { ...get().packs, [locale]: pack };
          set({ packs: installed });
          if (!desktop) activate(locale, installed);
        } else {
          set({ failure: { locale, reason: 'download' } });
        }
      } catch {
        set({ failure: { locale, reason: 'save' } });
      } finally {
        if (generation === startedGeneration) set({ pending: null });
      }
    },
  };
});

export function resetLanguage() {
  generation += 1;
  if (typeof document !== 'undefined') document.documentElement.lang = 'en';
  useLanguageStore.setState({
    locale: 'en',
    packs: {},
    t: translator('en', {}),
    pending: null,
    failure: null,
  });
}

export function useTranslation() {
  return useLanguageStore((state) => state.t);
}

export function translate(english: string, values?: Values) {
  return useLanguageStore.getState().t(english, values);
}

function synchronizeLanguageFromStorage(cancelPending = false) {
  if (cancelPending) generation += 1;
  const saved = getSavedLanguage();
  if (typeof document !== 'undefined') document.documentElement.lang = saved.locale;
  useLanguageStore.setState(cancelPending ? { ...saved, pending: null, failure: null } : saved);
}

if (typeof window !== 'undefined') {
  document.documentElement.lang = initial.locale;
  window.addEventListener('storage', (event) => {
    if (
      event.key !== null &&
      event.key !== LANGUAGE_STORAGE_KEY &&
      !event.key.startsWith('tier-studio.languages/')
    )
      return;
    synchronizeLanguageFromStorage(event.newValue === null);
  });
  subscribeToDataCleared(() => synchronizeLanguageFromStorage(true));
}
