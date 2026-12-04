// Hooks and the document helper live with the provider; they are not separate components.
/* oxlint-disable react/only-export-components */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { productPage, productName } from '../branding.ts';
import { loadLocale, saveLocale, type Locale } from './locale.ts';

interface LocaleApi {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleApi>({
  locale: 'zh-Hans',
  setLocale: () => {},
});

export function LocaleProvider({ initial, children }: { initial?: Locale; children?: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => initial ?? loadLocale());

  const api = useMemo<LocaleApi>(
    () => ({
      locale,
      setLocale: (next) => {
        saveLocale(next);
        if (typeof document !== 'undefined') document.documentElement.lang = next;
        setLocaleState(next);
      },
    }),
    [locale],
  );

  return <LocaleContext.Provider value={api}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext).locale;
}

export function useSetLocale(): (locale: Locale) => void {
  return useContext(LocaleContext).setLocale;
}

export function applyLocaleToDocument(locale: Locale, stageTitle?: string): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.lang = locale;
  const name = stageTitle ?? productName(locale);
  document.title = name;
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', productPage(locale));
}
