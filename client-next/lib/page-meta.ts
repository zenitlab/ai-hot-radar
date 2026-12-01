import 'server-only';
import type { Metadata } from 'next';
import { localizePath, type Locale } from './i18n';
import { getLocale } from './locale-server';
import { ogImages, twitterImages } from './og-meta';

type Copy = { title: string; description?: string; /** Shorter description for share cards. */ share?: string };

/**
 * Metadata for a page that exists in both languages (/x and /en/x): title and
 * description in the request's language, canonical pointing at that language's
 * URL, and hreflang links between the two. `absolute` skips the
 * "| AI 热点雷达" suffix (homepage-style titles that already lead with the brand).
 */
export function bilingualMeta(
  locale: Locale,
  path: string,
  copy: { zh: Copy; en: Copy },
  opts: { absolute?: boolean; noindex?: boolean; images?: boolean } = {},
): Metadata {
  const c = copy[locale];
  const share = c.share ?? c.description;
  const images = opts.images !== false;
  return {
    title: opts.absolute ? { absolute: c.title } : c.title,
    ...(c.description ? { description: c.description } : {}),
    alternates: {
      canonical: localizePath(path, locale),
      languages: { 'zh-CN': path, en: localizePath(path, 'en'), 'x-default': path },
    },
    openGraph: {
      ...(images ? ogImages : {}),
      title: c.title,
      ...(share ? { description: share } : {}),
      locale: locale === 'en' ? 'en_US' : 'zh_CN',
    },
    twitter: { ...(images ? twitterImages : { card: 'summary_large_image' as const }), title: c.title, ...(share ? { description: share } : {}) },
    ...(opts.noindex ? { robots: { index: false, follow: false } } : {}),
  };
}

/** `export const generateMetadata = metaFor('/about', {...})` for static copy. */
export const metaFor =
  (path: string, copy: { zh: Copy; en: Copy }, opts?: Parameters<typeof bilingualMeta>[3]) =>
  async (): Promise<Metadata> =>
    bilingualMeta(await getLocale(), path, copy, opts);
