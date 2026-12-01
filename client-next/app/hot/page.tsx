import type { Metadata } from 'next';
import Link from 'next/link';

import { fetchTrendingBoardSSR } from '@/lib/server-api';
import { ogImages, twitterImages } from '@/lib/og-meta';
import { getSourceLabel } from '@/lib/sourceMeta';
import { generateBreadcrumbSchema, safeJsonLd } from '@/lib/structured-data';
import { displayTitle, localSummary, localTitle } from '@/lib/utils';
import { HEAT_LEGEND, heatColor, heatIndex } from '@/lib/heat';
import type { TrendingEvent } from '@/services/api';
import { getT } from '@/lib/locale-server';
import { htmlLang, localizePath, type Locale, type Translate } from '@/lib/i18n';

/**
 * 热点榜: the events most sources are discussing in the last 48 hours, ranked
 * by cross-source heat (server/src/utils/event-heat.ts). Modeled on
 * aihot.news/hot. Server-rendered with no client JS so the ranking is in the
 * first HTML for crawlers; per request because the backend isn't reachable at
 * build time (see lib/server-api.ts).
 */
export const dynamic = 'force-dynamic';

const TOP = 3;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getT();
  const title = t('hot.metaTitle');
  const description = t('hot.metaDescription');
  return {
    title,
    description,
    alternates: {
      canonical: localizePath('/hot', locale),
      languages: { 'zh-CN': '/hot', en: '/en/hot', 'x-default': '/hot' },
    },
    openGraph: { ...ogImages, title, description, locale: locale === 'en' ? 'en_US' : 'zh_CN' },
    twitter: { ...twitterImages, title, description },
  };
}

/** Event overviews are Chinese; English readers get the main report's English (or original) title. */
const eventTitle = (e: TrendingEvent, locale: Locale) =>
  locale === 'en' ? localTitle(e, locale) : e.overview?.title || displayTitle(e);
const eventHref = (e: TrendingEvent) => (e.clusterKey ? `/story/${e.clusterKey}` : `/items/${e.id}`);

const fmtTime = (iso: string, locale: Locale) =>
  new Date(iso).toLocaleString(htmlLang(locale), {
    timeZone: 'Asia/Shanghai', month: locale === 'en' ? 'short' : 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }) + (locale === 'en' ? ' (UTC+8)' : '');

/** "爆" / "新" / "发酵中": what the discussion is doing right now. */
function Badge({ e, t }: { e: TrendingEvent; t: Translate }) {
  const [label, color] = e.surge
    ? [t('hot.badgeSurge'), 'var(--heat-5)']
    : e.trend === 'new'
      ? [t('hot.badgeNew'), 'var(--heat-2)']
      : e.trend === 'rising'
        ? [t('hot.badgeRising'), 'var(--heat-4)']
        : [null, ''];
  if (!label) return null;
  return (
    <span className="ml-2 inline-block rounded border px-1.5 align-[2px] text-[11px] font-semibold leading-[18px]" style={{ color, borderColor: color }}>
      {label}
    </span>
  );
}

/** Change against six hours ago; new events have nothing to compare with. */
function Change({ e, t }: { e: TrendingEvent; t: Translate }) {
  const pct = e.changePct;
  if (pct === null || pct === undefined) return <span>{t('hot.firstTime')}</span>;
  if (Math.abs(pct) < 5) return <span>{t('hot.flat')}</span>;
  return pct > 0 ? (
    <span className="text-[var(--heat-5)]">{t('hot.change', { pct: `+${pct}` })}</span>
  ) : (
    <span>{t('hot.change', { pct })}</span>
  );
}

function Coverage({ e, t, locale }: { e: TrendingEvent; t: Translate; locale: Locale }) {
  const outlets = e.outletCount ?? e.sourceCount;
  // Participants like "hackernews:alice" share one outlet name; list each outlet once.
  const labels = [...new Set(e.sources.map((s) => getSourceLabel(s.split(':')[0], locale)))];
  return (
    <span>
      {t('hot.coverage', { n: outlets })}
      {e.sourceCount > outlets && t('hot.participants', { n: e.sourceCount })}
      {': '}
      {labels.slice(0, 3).join(t('hot.listSep'))}
      {labels.length > 3 && t('hot.etc')}
    </span>
  );
}

export default async function HotPage() {
  const { events, updatedAt } = await fetchTrendingBoardSSR(10);
  const { locale, t } = await getT();
  const lh = (p: string) => localizePath(p, locale);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://aihotradar.com';

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: t('hot.title'),
      description: t('hot.metaDescription'),
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      numberOfItems: events.length,
      itemListElement: events.map((e, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: eventTitle(e, locale),
        url: `${siteUrl}${lh(eventHref(e))}`,
      })),
    },
    generateBreadcrumbSchema([{ name: t('hot.title'), path: lh('/hot') }]),
  ];

  const max = Math.max(...events.map((e) => e.heat), 0) || 1;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schemas) }} />

      <article className="mx-auto max-w-[860px] px-4 pb-12 pt-6 sm:px-6 lg:pt-8">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <h1 className="text-2xl font-bold">{t('hot.title')}</h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              {events.length === 1 ? t('hot.subtitleOne') : t('hot.subtitle', { n: events.length || 10 })}
              {updatedAt && (
                <time dateTime={updatedAt}>{t('hot.updatedAt', { time: fmtTime(updatedAt, locale) })}</time>
              )}
            </p>
          </div>
          <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]" aria-hidden="true">
            {t('hot.legendLow')}
            {HEAT_LEGEND.map((c) => (
              <i key={c} className="h-1.5 w-3.5 rounded-sm" style={{ background: c }} />
            ))}
            {t('hot.legendHigh')}
          </span>
        </header>

        {events.length === 0 ? (
          <p className="rounded-[14px] border border-[var(--card-border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]">
            {t('hot.empty')}{' '}
            <Link href={lh('/curated')} className="font-semibold text-[var(--accent-blue)] hover:underline">{t('hot.emptyLink')}</Link>
            {locale === 'en' ? '.' : '。'}
          </p>
        ) : (
          <ol className="rounded-[14px] border border-[var(--card-border)] bg-[var(--card-bg)]">
            {events.map((e, i) => {
              const index = heatIndex(e.heat);
              const color = heatColor(index);
              const expanded = i < TOP;
              // Overviews and summaries are Chinese-only; English shows none rather than mixing languages.
              const text = locale === 'en' ? localSummary(e, locale) : e.overview?.text || e.summary;
              return (
                <li key={e.id} className="grid grid-cols-[28px_minmax(0,1fr)_auto] gap-x-3 border-t border-[var(--border-subtle)] px-4 py-4 first:border-t-0 sm:grid-cols-[36px_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-6">
                  <span className="pt-0.5 text-lg font-bold tabular-nums text-[var(--text-muted)]" style={{ fontStretch: '80%' }}>
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    {expanded ? (
                      <h2 className="text-[17px] font-bold leading-snug sm:text-lg">
                        <Link href={lh(eventHref(e))} className="hover:text-[var(--accent-blue)]">{eventTitle(e, locale)}</Link>
                        <Badge e={e} t={t} />
                      </h2>
                    ) : (
                      <h3 className="text-[15px] font-semibold leading-snug sm:text-base">
                        <Link href={lh(eventHref(e))} className="hover:text-[var(--accent-blue)]">{eventTitle(e, locale)}</Link>
                        <Badge e={e} t={t} />
                      </h3>
                    )}
                    <span className="mt-2 block h-1.5 max-w-sm overflow-hidden rounded-full bg-[var(--bg-elevated)]" aria-hidden="true">
                      <span className="block h-full rounded-full" style={{ width: `${Math.max(6, (e.heat / max) * 100)}%`, background: color }} />
                    </span>
                    {expanded && text && (
                      <p className="mt-2.5 whitespace-pre-line text-sm leading-[1.75] text-[var(--text-secondary)] line-clamp-5">{text}</p>
                    )}
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-[var(--text-muted)]">
                      <Coverage e={e} t={t} locale={locale} />
                      <Change e={e} t={t} />
                    </p>
                  </div>
                  <span className="text-right">
                    <span className="block text-2xl font-extrabold leading-none tabular-nums" style={{ color, fontStretch: '80%' }}>
                      {index}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{t('hot.heat')}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        <details className="mt-8 rounded-[14px] border border-[var(--card-border)] bg-[var(--card-bg)] px-5 py-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">{t('hot.howTitle')}</summary>
          <div className="mt-3 space-y-2">
            <p>{t('hot.how1')}</p>
            <p>{t('hot.how2')}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="font-semibold text-[var(--heat-5)]">{t('hot.badgeSurge')}</dt>
              <dd>{t('hot.howSurge')}</dd>
              <dt className="font-semibold text-[var(--heat-2)]">{t('hot.badgeNew')}</dt>
              <dd>{t('hot.howNew')}</dd>
              <dt className="font-semibold text-[var(--heat-4)]">{t('hot.badgeRising')}</dt>
              <dd>{t('hot.howRising')}</dd>
            </dl>
          </div>
        </details>
      </article>
    </>
  );
}
