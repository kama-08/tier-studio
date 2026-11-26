export const languages = [
  { id: 'en', name: 'English' },
  { id: 'zh-Hans', name: '简体中文' },
  { id: 'zh-Hant', name: '繁體中文' },
] as const;

export type Locale = (typeof languages)[number]['id'];
export type DownloadableLocale = Exclude<Locale, 'en'>;

export const languagePackVersion = 1;
export const languagePackOrigin = 'https://tier-studio.kama-08.workers.dev';

export function languagePackPath(locale: DownloadableLocale) {
  return `languages/v${languagePackVersion}/${locale}.json`;
}
