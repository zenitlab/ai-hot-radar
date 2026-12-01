import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';

import { TopicIcon } from '@/components/topics/TopicIcon';
import { FollowButton } from '@/components/follows/FollowButton';
import { categoryLabel } from '@/lib/categories';
import { getT } from '@/lib/locale-server';
import { topicCopy } from '@/lib/topics-en';
import { htmlLang, type Locale, type Pick2 } from '@/lib/i18n';
import { fetchTopicSSR, type TopicItem, type TopicResponse } from '@/lib/server-api';
import { ogImages, twitterImages } from '@/lib/og-meta';
import { getSourceIcon, getSourceLabel } from '@/lib/sourceMeta';
import { generateBreadcrumbSchema, safeJsonLd } from '@/lib/structured-data';
import { localSummary, localTitle } from '@/lib/utils';
import { ItemTitle } from '@/components/common/ItemTitle';

/**
 * One topic: its curated items of the last 30 days, newest first and grouped
 * by day, with the most-covered events of the last two weeks on top. Modeled
 * on aihot.news/topics/<slug>. Page 2+ is noindex: the first page carries the
 * topic, deeper pages are for readers.
 */
export const dynamic = 'force-dynamic';

const SLUG_RE = /^[a-z0-9-]{2,40}$/;
/** Below this many items a topic page is too thin to index. */
const MIN_INDEXABLE = 3;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://aihotradar.com';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };

/** The topic with its name and description in the request's language. */
async function load(props: Props): Promise<TopicResponse | null> {
  const [{ slug }, { page }] = await Promise.all([props.params, props.searchParams]);
  if (!SLUG_RE.test(slug)) return null;
  const d = await fetchTopicSSR(slug, Math.max(1, parseInt(page ?? '1', 10) || 1));
  if (!d) return null;
  const { locale } = await getT();
  return {
    ...d,
    topic: { ...d.topic, ...topicCopy(d.topic.slug, d.topic, locale) },
    related: d.related.map((r) => ({ ...r, name: topicCopy(r.slug, { name: r.name, description: '' }, locale).name })),
  };
}

const titleOf = (d: TopicResponse, tr: Pick2) => tr(`${d.topic.name} 最新动态与精选`, `${d.topic.name}: latest news and picks`);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const d = await load(props);
  const { tr, lh } = await getT();
  if (!d) return { title: tr('主题不存在', 'Topic not found'), robots: { index: false, follow: true } };
  const title = titleOf(d, tr);
  const description = tr(`${d.topic.description}近 ${d.windowDays} 天 ${d.count} 条精选。`, `${d.topic.description} ${d.count} picks in ${d.windowDays} days.`).slice(0, 160);
  const firstPage = d.pagination.page === 1;
  const base = `/topics/${d.topic.slug}`;
  return {
    title,
    description,
    alternates: {
      canonical: lh(firstPage ? base : `${base}?page=${d.pagination.page}`),
      ...(firstPage ? { languages: { 'zh-CN': base, en: `/en${base}`, 'x-default': base } } : {}),
    },
    robots: firstPage && d.count >= MIN_INDEXABLE ? undefined : { index: false, follow: true },
    openGraph: { ...ogImages, title, description },
    twitter: { ...twitterImages, title, description },
  };
}

const itemTime = (i: TopicItem) => i.publishedAt || i.createdAt;

const fmtDay = (iso: string, locale: Locale) =>
  new Date(iso).toLocaleDateString(htmlLang(locale), { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric', weekday: 'long' });

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false });

function parseTags(tags: string | null | undefined): string[] {
  if (!tags) return [];
  try {
    const parsed: unknown = JSON.parse(tags);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string').slice(0, 3) : [];
  } catch {
    return [];
  }
}

function Item({ item, locale, tr, lh }: { item: TopicItem; locale: Locale; tr: Pick2; lh: (p: string) => string }) {
  // Tags are Chinese labels written by scoring; English shows the category only.
  const tags = locale === 'en' ? [] : parseTags(item.tags);
  const category = categoryLabel(item.category, locale);
  const time = itemTime(item);
  return (
    <li className="py-4">
      <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
        <time dateTime={time}>{fmtTime(time)}</time>
        <span className="inline-flex items-center gap-1">
          {getSourceIcon(item.source, 'w-3 h-3')}
          {getSourceLabel(item.source, locale)}
        </span>
        {item.qualityScore != null && (
          <span className="tabular-nums">{tr('评分', 'Score')} {Math.round(item.qualityScore)}</span>
        )}
      </div>
      <h3 className="text-[16px] font-semibold leading-snug">
        <Link href={lh(`/items/${item.id}`)} className="text-[var(--text-primary)] hover:text-[var(--accent-blue)] break-words">
          <ItemTitle item={item} />
        </Link>
      </h3>
      {localSummary(item, locale) && <p className="mt-1.5 text-[14px] leading-[1.7] text-[var(--text-secondary)]">{localSummary(item, locale)}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        {category && (
          <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[var(--text-secondary)]">{category}</span>
        )}
        {tags.map((t) => (
          <span key={t} className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[var(--text-secondary)]">{t}</span>
        ))}
        {item.otherSourceCount > 0 && item.clusterKey && (
          <Link href={lh(`/story/${item.clusterKey}`)} className="text-[var(--text-muted)] hover:text-[var(--accent-blue)]">
            {tr(`另有 ${item.otherSourceCount} 家来源报道：`, `Also covered by ${item.otherSourceCount}: `)}
            {item.otherSources.map((s) => getSourceLabel(s, locale)).join(tr('、', ', '))}
            {item.otherSourceCount > item.otherSources.length && tr(' 等', ' and more')}
          </Link>
        )}
      </div>
      {item.recommendReason && locale === 'zh' && (
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--text-primary)]">推荐理由：</span>
          {item.recommendReason}
        </p>
      )}
    </li>
  );
}

export default async function TopicPage(props: Props) {
  const d = await load(props);
  if (!d) notFound();
  const { topic, pagination } = d;
  const { locale, tr, lh } = await getT();

  // Group the page's items by Beijing calendar day, newest first (the API already sorts).
  const byDay: Array<{ day: string; items: TopicItem[] }> = [];
  for (const item of d.items) {
    const day = fmtDay(itemTime(item), locale);
    const last = byDay[byDay.length - 1];
    if (last?.day === day) last.items.push(item);
    else byDay.push({ day, items: [item] });
  }

  const path = lh(`/topics/${topic.slug}`);
  const pageHref = (p: number) => (p === 1 ? path : `${path}?page=${p}`);
  const first = (pagination.page - 1) * pagination.pageSize + 1;
  const last = first + d.items.length - 1;

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}${path}`,
      url: `${SITE_URL}${path}`,
      name: titleOf(d, tr),
      description: topic.description,
      inLanguage: htmlLang(locale),
      isPartOf: { '@type': 'WebSite', name: 'AI 热点雷达', url: SITE_URL },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: d.items.length,
        itemListElement: d.items.map((i, n) => ({
          '@type': 'ListItem',
          position: first + n,
          url: `${SITE_URL}${lh(`/items/${i.id}`)}`,
          name: localTitle(i, locale),
        })),
      },
    },
    generateBreadcrumbSchema([
      { name: tr('AI 主题', 'AI topics'), path: lh('/topics') },
      { name: topic.name, path },
    ]),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schemas) }} />

      <article className="px-4 py-6 max-w-3xl mx-auto">
        <nav aria-label={tr('位置', 'Breadcrumb')} className="mb-4 text-xs text-[var(--text-muted)]">
          <Link href={lh('/topics')} className="inline-flex items-center gap-0.5 hover:text-[var(--text-primary)]">
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            {tr('全部主题', 'All topics')}
          </Link>
        </nav>

        <header className="mb-6">
          <div className="flex items-center gap-3">
            <TopicIcon slug={topic.slug} size="lg" />
            <h1 className="min-w-0 flex-1 text-xl sm:text-2xl font-bold leading-snug text-[var(--text-primary)]">{topic.name}</h1>
            <FollowButton slug={topic.slug} name={topic.name} size="md" />
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{topic.description}</p>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {tr(`近 ${d.windowDays} 天`, `In ${d.windowDays} days:`)} <span className="font-semibold text-[var(--text-secondary)]">{d.count}</span> {tr('条精选', 'picks')}
          </p>
        </header>

        {d.focus.length > 0 && pagination.page === 1 && (
          <section aria-labelledby="focus" className="mb-8 rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4 sm:p-5">
            <h2 id="focus" className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
              <Flame className="w-4 h-4 text-[var(--heat-5)]" aria-hidden="true" />
              {tr('近期焦点', 'In focus')}
            </h2>
            <p className="mb-3 text-xs text-[var(--text-muted)]">{tr('近 14 天 · 按报道来源数', 'Last 14 days, by number of sources')}</p>
            <ol className="space-y-2">
              {d.focus.map((f, i) => (
                <li key={f.id} className="flex items-start gap-2.5 text-sm">
                  <span className="w-4 shrink-0 font-bold tabular-nums text-[var(--text-muted)]">{i + 1}</span>
                  <Link href={lh(`/items/${f.id}`)} className="flex-1 text-[var(--text-primary)] hover:text-[var(--accent-blue)] break-words">
                    {locale === 'en' ? f.titleEn || f.title : f.title}
                  </Link>
                  <span className="shrink-0 text-xs text-[var(--text-muted)]">{tr(`${f.sourceCount} 家来源`, `${f.sourceCount} sources`)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section aria-labelledby="latest">
          <h2 id="latest" className="text-sm font-semibold text-[var(--text-primary)]">
            {tr('最新精选', 'Latest picks')}
            <span className="ml-1.5 font-normal text-xs text-[var(--text-muted)]">
              {d.count > 0 ? tr(`第 ${first}–${last} 条 · 共 ${d.count} 条`, `${first}–${last} of ${d.count}`) : tr('近期暂无', 'None recently')}
            </span>
          </h2>
          {byDay.map(({ day, items }) => (
            <div key={day} className="mt-4">
              <h3 className="border-b border-[var(--border-subtle)] pb-1.5 text-xs font-semibold text-[var(--text-muted)]">
                {day} · {tr(`${items.length} 条`, String(items.length))}
              </h3>
              <ul className="divide-y divide-[var(--border-subtle)]">
                {items.map((item) => <Item key={item.id} item={item} locale={locale} tr={tr} lh={lh} />)}
              </ul>
            </div>
          ))}
        </section>

        {pagination.totalPages > 1 && (
          <nav aria-label={tr('分页', 'Pagination')} className="mt-6 flex items-center justify-between text-sm">
            {pagination.page > 1 ? (
              <Link href={pageHref(pagination.page - 1)} className="inline-flex items-center gap-0.5 text-[var(--accent-blue)] hover:underline">
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />{tr('上一页', 'Previous')}
              </Link>
            ) : <span />}
            <span className="text-xs text-[var(--text-muted)]">{tr(`第 ${pagination.page} / ${pagination.totalPages} 页`, `Page ${pagination.page} of ${pagination.totalPages}`)}</span>
            {pagination.page < pagination.totalPages ? (
              <Link href={pageHref(pagination.page + 1)} className="inline-flex items-center gap-0.5 text-[var(--accent-blue)] hover:underline">
                {tr('下一页', 'Next')}<ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            ) : <span />}
          </nav>
        )}

        {d.related.length > 0 && (
          <section aria-labelledby="related" className="mt-8 border-t border-[var(--card-border)] pt-4">
            <h2 id="related" className="mb-2 text-sm font-semibold text-[var(--text-primary)]">{tr('相关主题', 'Related topics')}</h2>
            <ul className="flex flex-wrap gap-2">
              {d.related.map((r) => (
                <li key={r.slug}>
                  <Link
                    href={lh(`/topics/${r.slug}`)}
                    className="inline-block rounded-full border border-[var(--card-border)] px-3 py-1 text-[13px] text-[var(--text-secondary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                  >
                    {r.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </>
  );
}
