import { en } from './en.js';
import { vi } from './vi.js';
import { ko } from './ko.js';
import { zh } from './zh.js';
import type { Language, LocaleData } from './types.js';

export * from './types.js';

export const locales: Record<Language, LocaleData> = {
  en,
  vi,
  ko,
  zh,
};

/** Alias kept for backward compatibility with existing imports. */
export const translations = locales;

export function getLocale(lang: Language): LocaleData {
  return locales[lang] ?? locales.en;
}

export function translate(
  lang: Language,
  keyPath: string,
  params?: Record<string, string | number>,
): string {
  const parts = keyPath.split('.');
  let current: unknown = locales[lang] ?? locales.en;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      current = undefined;
      break;
    }
  }
  if (typeof current !== 'string') {
    let fallback: unknown = locales.en;
    for (const part of parts) {
      if (fallback && typeof fallback === 'object' && part in (fallback as Record<string, unknown>)) {
        fallback = (fallback as Record<string, unknown>)[part];
      } else {
        fallback = undefined;
        break;
      }
    }
    current = typeof fallback === 'string' ? fallback : keyPath;
  }
  let val = current as string;
  if (params) {
    for (const [pKey, pVal] of Object.entries(params)) {
      val = val.replaceAll(`{{${pKey}}}`, String(pVal));
    }
  }
  return val;
}
