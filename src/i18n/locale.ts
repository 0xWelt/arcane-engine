/** Keep this key identical to the anti-flash script in index.html. */
export const LOCALE_KEY = 'arcane-engine.locale';

export const LOCALES = ['zh-Hans', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export function isLocale(value: string | null | undefined): value is Locale {
  return value === 'zh-Hans' || value === 'en';
}

/** `zh*` → zh-Hans. Any other tag, including an empty one, → en. */
export function localeFromLanguage(language: string | null | undefined): Locale {
  const value = (language ?? '').toLowerCase();
  if (value.startsWith('zh')) return 'zh-Hans';
  return 'en';
}

/**
 * A saved choice wins. Anything else is not a saved choice, so the caller
 * falls through to the browser language.
 */
export function readLocale(
  stored: string | null | undefined,
  language: string | null | undefined,
): Locale {
  if (isLocale(stored)) return stored;
  return localeFromLanguage(language);
}

export function loadLocale(): Locale {
  let stored: string | null = null;
  try {
    stored = globalThis.localStorage?.getItem(LOCALE_KEY) ?? null;
  } catch {
    stored = null;
  }
  const language = globalThis.navigator?.language;
  return readLocale(stored, language);
}

export function saveLocale(locale: Locale): void {
  try {
    globalThis.localStorage?.setItem(LOCALE_KEY, locale);
  } catch {
    // The choice still applies to this view.
  }
}

export function pick(locale: Locale | undefined, zh: string, en: string): string {
  return locale === 'en' ? en : zh;
}
