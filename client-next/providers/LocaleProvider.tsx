'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { localizePath, picker, translator, type Locale, type Pick2, type Translate } from '@/lib/i18n';

interface LocaleContextValue {
  locale: Locale;
  t: Translate;
  /** `tr('中文', 'English')`: inline pair for page-specific wording. */
  tr: Pick2;
  /** Site path in the current language (`/hot` → `/en/hot`). */
  href: (path: string) => string;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'zh',
  t: translator('zh'),
  tr: picker('zh'),
  href: (p) => p,
});

/** Set once in app/layout.tsx from the request, so server and client render the same language. */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo(
    () => ({ locale, t: translator(locale), tr: picker(locale), href: (p: string) => localizePath(p, locale) }),
    [locale],
  );
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);
