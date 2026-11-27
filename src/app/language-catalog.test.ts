import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  languages,
  languagePackPath,
  languagePackVersion,
  type DownloadableLocale,
} from './language-catalog';

function readPack(locale: DownloadableLocale) {
  const source = readFileSync(
    new URL(`../../${languagePackPath(locale)}`, import.meta.url),
    'utf8',
  );
  return JSON.parse(source) as {
    locale: string;
    version: number;
    messages: Record<string, unknown>;
  };
}

const englishKeys = Object.keys(readPack('zh-Hans').messages).sort();
const locales = languages.flatMap(({ id }) => (id === 'en' ? [] : [id]));

it.each(locales)('ships a complete and usable %s translation', (locale) => {
  const pack = readPack(locale);
  expect(pack.locale).toBe(locale);
  expect(pack.version).toBe(languagePackVersion);
  expect(Object.keys(pack.messages).sort()).toEqual(englishKeys);
  const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(' ');
  const invalidMessages = Object.entries(pack.messages)
    .filter(
      ([english, translation]) =>
        typeof translation !== 'string' ||
        !translation.trim() ||
        placeholders(translation) !== placeholders(english),
    )
    .map(([english]) => english);
  expect(invalidMessages).toEqual([]);
});
