import type { Metadata } from 'next';
import { ogImages, twitterImages } from '@/lib/og-meta';
import { getT } from '@/lib/locale-server';
import { notFound } from 'next/navigation';

import { DigestView } from '@/components/digest/DigestView';
import { fetchDigestSSR, fetchRecentDigestsSSR } from '@/lib/server-api';
import { generateDigestSchema, safeJsonLd } from '@/lib/structured-data';
import type { DigestData } from '@/types';

/**
 * One indexable URL per day, e.g. `/digest/2026-07-30`.
 *
 * Rendered per request rather than prerendered. `generateStaticParams` would
 * need the backend at build time, but `next build` runs in an isolated Docker
 * builder stage that can't reach it — see `lib/server-api.ts`. Dynamic
 * rendering keeps builds green and still puts real content in the first
 * response, which is what crawlers read.
 */
export const dynamic = 'force-dynamic';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Guard the route segment: it lands in fetch URLs and page metadata. */
function isValidDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ date: string }>;
}): Promise<Metadata> {
  const { date } = await params;
  const { locale, tr, lh } = await getT();

  if (!isValidDate(date)) {
    return { title: tr('日报不存在', 'Digest not found') };
  }

  const record = await fetchDigestSSR(date);
  const summary = record?.data?.summary?.trim();

  // Per-day title and description give each date a distinct snippet in search
  // and AI results, instead of every day sharing the generic /digest metadata.
  const [y, m, d] = date.split('-').map(Number);
  const title = tr(`AI 日报（${y}年${m}月${d}日）：今日 AI 新闻与人工智能最新消息`, `AI Daily, ${date}: the day in AI news`);
  const description = locale === 'zh' && summary
    ? summary.slice(0, 160)
    : tr(`${date} 的 AI 资讯日报，涵盖国内外动态、模型情报、产品发布、社区讨论与论文研究。`,
      `The AI digest for ${date}: news from China and abroad, models, products, community and papers. Written in Chinese.`);

  return {
    title,
    description,
    openGraph: { ...ogImages, title, description, type: 'article' },
    twitter: { ...twitterImages, title, description },
    alternates: { canonical: lh(`/digest/${date}`), languages: { 'zh-CN': `/digest/${date}`, en: `/en/digest/${date}` } },
    // The digest text is Chinese; only the Chinese URL is indexed.
    ...(locale === 'en' ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Section labels present in this digest, used for the Article schema. */
const SECTION_LABELS: Array<[keyof DigestData, string]> = [
  ['domestic', '国内动态'],
  ['international', '国际动态'],
  ['modelIntel', '模型情报'],
  ['products', '产品发布'],
  ['community', '社区讨论'],
  ['papers', '论文研究'],
  ['briefs', '快讯'],
];

export default async function DigestDatePage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;

  if (!isValidDate(date)) notFound();

  // Both in parallel: the digest itself and the sidebar's date list.
  const [record, recent] = await Promise.all([
    fetchDigestSSR(date),
    fetchRecentDigestsSSR(),
  ]);

  // Article schema marks this as a dated, attributable report rather than a
  // generic page — the shape AI search engines look for when deciding what to
  // cite. Only emitted when the digest exists.
  const sections = record?.data
    ? SECTION_LABELS.filter(([key]) => {
        const value = record.data[key];
        return Array.isArray(value) ? value.length > 0 : Boolean(value);
      }).map(([, label]) => label)
    : [];

  return (
    <>
      {sections.length > 0 && (
        <script
          type="application/ld+json"
          // safeJsonLd, not JSON.stringify: section labels are fixed here, but
          // this schema is the one that grows to carry scraped titles.
          dangerouslySetInnerHTML={{
            __html: safeJsonLd(generateDigestSchema(date, sections)),
          }}
        />
      )}
      <DigestView date={date} initialDigest={record} initialRecent={recent} />
    </>
  );
}
