import Link from 'next/link';

import { TopicIcon } from '@/components/topics/TopicIcon';
import { FollowButton } from '@/components/follows/FollowButton';
import { fetchTopicsSSR } from '@/lib/server-api';
import { metaFor } from '@/lib/page-meta';
import { getT } from '@/lib/locale-server';
import { topicCopy, topicGroupCopy } from '@/lib/topics-en';
import { generateBreadcrumbSchema, safeJsonLd } from '@/lib/structured-data';

/**
 * Topic index, modeled on aihot.news/topics: companies & models, technical
 * directions and content types, each with its 30-day count and latest item.
 * Topics are defined in server/src/topics/topics.config.ts.
 */
export const dynamic = 'force-dynamic';

export const generateMetadata = metaFor('/topics', {
  zh: {
    title: 'AI 主题：公司、模型与技术方向的最新动态',
    description: '按公司与模型、技术方向、内容类型浏览 AI 资讯：OpenAI、Anthropic、DeepSeek、Agent、AI 编程、推理部署等主题的最新精选与重要进展。',
  },
  en: {
    title: 'AI topics: the latest from companies, models and research fields',
    description: 'Browse AI news by company and model, technical direction and content type: OpenAI, Anthropic, DeepSeek, agents, AI coding, inference and more.',
  },
});

export default async function TopicsPage() {
  const data = await fetchTopicsSSR();
  const { locale, tr, lh } = await getT();
  const groups = (data?.groups ?? []).map((g) => ({
    ...g,
    ...topicGroupCopy(g.group, g, locale),
    topics: g.topics.filter((t) => t.count > 0).map((t) => ({ ...t, ...topicCopy(t.slug, t, locale) })),
  }));
  const total = groups.reduce((n, g) => n + g.topics.length, 0);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(generateBreadcrumbSchema([{ name: tr('AI 主题', 'AI topics'), path: lh('/topics') }])) }}
      />
      <article className="px-4 py-6 max-w-4xl mx-auto">
        <header className="mb-6">
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">{tr('按主题看 AI', 'AI by topic')}</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {tr(
              `按公司与模型、技术方向、内容类型浏览 ${total} 个主题，追踪近 ${data?.windowDays ?? 30} 天的精选与重要进展。点「关注」后，在`,
              `${total} topics by company and model, technical direction and content type, with picks from the last ${data?.windowDays ?? 30} days. Follow a topic to see it in`,
            )}
            <Link href={lh('/keywords')} className="mx-1 font-semibold text-[var(--accent-blue)] hover:underline">{tr('我的关注', 'Following')}</Link>
            {tr('里看这些主题的最新动态。', '.')}
          </p>
        </header>

        {total === 0 && (
          <p className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]">
            {tr('暂时没有可显示的主题，稍后再来看看。', 'No topics to show yet. Check back later.')}
          </p>
        )}

        <div className="space-y-8">
          {groups.filter((g) => g.topics.length > 0).map((g) => (
            <section key={g.group} aria-labelledby={`g-${g.group}`}>
              <h2 id={`g-${g.group}`} className="text-base font-bold text-[var(--text-primary)]">{g.name}</h2>
              <p className="mb-3 text-xs text-[var(--text-muted)]">{g.description}</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {g.topics.map((t) => (
                  <li key={t.slug} className="relative">
                    <Link
                      href={lh(`/topics/${t.slug}`)}
                      className="group flex h-full items-start gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3.5 pr-24 hover:border-[var(--card-border-hover)] transition-colors"
                    >
                      <TopicIcon slug={t.slug} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-blue)]">{t.name}</span>
                        <span className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {tr(`近 ${data?.windowDays ?? 30} 天 ${t.count} 条`, `${t.count} in ${data?.windowDays ?? 30} days`)}
                        </span>
                        {t.latest && locale === 'zh' && (
                          <span className="mt-1 text-[13px] leading-snug text-[var(--text-secondary)] line-clamp-2">{t.latest.title}</span>
                        )}
                      </span>
                    </Link>
                    {/* Outside the link so a click follows instead of navigating. */}
                    <FollowButton slug={t.slug} name={t.name} className="absolute right-3 top-3.5" />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </article>
    </>
  );
}
