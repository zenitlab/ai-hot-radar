import { NextResponse, type NextRequest } from 'next/server';
import { EN_PREFIX, LOCALE_COOKIE, LOCALE_HEADER, stripLocale } from '@/lib/i18n';

/**
 * Language routing (lib/i18n.ts). `/en/...` is rewritten to the same route
 * without the prefix and tagged `x-aihot-locale: en`; bare paths are Chinese.
 *
 * The choice is remembered in a cookie: a reader who picked English and then
 * follows a link without the prefix is sent to the /en version, so links in
 * pages that don't localise their hrefs still keep the language. `?lang=zh`
 * (the 中文 link) clears it. Crawlers keep no cookies, so they always see the
 * URL's own language.
 */
const YEAR = 60 * 60 * 24 * 365;

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const isEn = pathname === EN_PREFIX || pathname.startsWith(`${EN_PREFIX}/`);
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;

  // The 中文 link: forget English and show the bare URL.
  if (!isEn && searchParams.get('lang') === 'zh') {
    const url = request.nextUrl.clone();
    url.searchParams.delete('lang');
    const res = NextResponse.redirect(url);
    res.cookies.set(LOCALE_COOKIE, 'zh', { path: '/', maxAge: YEAR, sameSite: 'lax' });
    return res;
  }

  if (!isEn && cookie === 'en') {
    const url = request.nextUrl.clone();
    url.pathname = pathname === '/' ? `${EN_PREFIX}/curated` : `${EN_PREFIX}${pathname}`;
    return NextResponse.redirect(url);
  }

  // /en itself: go straight to the English home instead of / → /curated → /en/curated.
  if (pathname === EN_PREFIX || pathname === `${EN_PREFIX}/`) {
    const url = request.nextUrl.clone();
    url.pathname = `${EN_PREFIX}/curated`;
    return NextResponse.redirect(url, 308);
  }

  const headers = new Headers(request.headers);
  // Always overwrite: the language comes from the URL, never from a client header.
  headers.set(LOCALE_HEADER, isEn ? 'en' : 'zh');

  if (!isEn) return NextResponse.next({ request: { headers } });

  const url = request.nextUrl.clone();
  url.pathname = stripLocale(pathname);
  const res = NextResponse.rewrite(url, { request: { headers } });
  if (cookie !== 'en') res.cookies.set(LOCALE_COOKIE, 'en', { path: '/', maxAge: YEAR, sameSite: 'lax' });
  return res;
}

export const config = {
  // Pages only: not the API, sockets, build assets, OG images, agent routes or
  // any file with an extension (llms.txt, skill.md, robots.txt, the Baidu
  // verification file, source icons…).
  matcher: ['/((?!api/|socket\\.io|_next/|aihot-skill|.*opengraph-image|.*\\.[A-Za-z0-9]+$).*)'],
};
