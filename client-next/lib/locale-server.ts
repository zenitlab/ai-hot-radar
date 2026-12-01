import 'server-only';
import { headers } from 'next/headers';
import { LOCALE_HEADER, localizePath, picker, translator, type Locale } from './i18n';

/** The request's language, as proxy.ts decided it from the URL. */
export async function getLocale(): Promise<Locale> {
  return (await headers()).get(LOCALE_HEADER) === 'en' ? 'en' : 'zh';
}

/** Locale plus its translator, for server components and generateMetadata. */
export async function getT() {
  const locale = await getLocale();
  return { locale, t: translator(locale), tr: picker(locale), lh: (p: string) => localizePath(p, locale) };
}
