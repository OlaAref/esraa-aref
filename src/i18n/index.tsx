import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Locale, LocalizedText } from '@/types';
import { ar } from './ar';
import { en, type Dict } from './en';
import { formatDate, relativeTime } from '@/lib/time';

const dictionaries: Record<Locale, Dict> = { en, ar };
const KEY = 'folio.locale';

interface I18nValue {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  t: Dict;
  setLocale: (l: Locale) => void;
  toggleLocale: () => void;
  /** Picks the current language from a bilingual content field. */
  l: (text: LocalizedText | undefined | null) => string;
  date: (iso: string, opts?: Intl.DateTimeFormatOptions) => string;
  ago: (iso: string) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    /* ignore */
  }
  return navigator.language?.startsWith('ar') ? 'ar' : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem(KEY, locale);
    } catch {
      /* ignore */
    }
  }, [locale, dir]);

  const setLocale = useCallback((l: Locale) => setLocaleState(l), []);
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      dir,
      t: dictionaries[locale],
      setLocale,
      toggleLocale: () => setLocaleState((l) => (l === 'en' ? 'ar' : 'en')),
      l: (text) => (text ? text[locale] || text.en : ''),
      date: (iso, opts) => formatDate(iso, locale, opts),
      ago: (iso) => relativeTime(iso, locale),
    }),
    [locale, dir, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
