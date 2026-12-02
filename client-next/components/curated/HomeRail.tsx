import Link from 'next/link';
import type { TopicsResponse } from '@/lib/server-api';
import type { DailyDigest } from '@/types';
import { BRAND_ICONS } from '@/lib/brandIcons';
import { getT } from '@/lib/locale-server';
import type { Locale, Pick2 } from '@/lib/i18n';
import { topicCopy } from '@/lib/topics-en';
import { digestFor } from '@/lib/utils';

const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
type L = { tr: Pick2; lh: (p: string) => string; locale: Locale };

const shortName = (name: string) => name.split(' / ')[0];

function DigestCard({ digest, today, tr, lh, locale }: { digest: DailyDigest; today: string } & L) {
  const [, m, d] = digest.date.split('-').map(Number);
  // English shows the English edition; without one, just the heading and the link.
  const { data, inChinese } = digestFor(digest, locale);
  const items = inChinese ? [] : data?.highlights ?? [];
  const count = data?.itemCount;
  return (
    <section aria-labelledby="rail-digest" className="rounded-[14px] border border-[var(--card-border)] bg-[var(--card-bg)] p-5">
      <h2 id="rail-digest" className="text-base font-bold">
        {digest.date === today ? tr('今日日报', "Today's digest") : tr(`${m}月${d}日日报`, `Digest, ${MONTH_EN[m - 1]} ${d}`)}
      </h2>
      {inChinese && <p className="mt-0.5 text-xs text-[var(--text-muted)]">The digest is written in Chinese.</p>}
      {!inChinese && data?.summary && (
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-muted)] line-clamp-2">{data.summary}</p>
      )}
      {items.length > 0 && (
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-snug marker:text-[var(--text-muted)]">
          {items.slice(0, 4).map((h) => (
            <li key={h.url}>
              <Link href={lh(`/digest/${digest.date}`)} className="hover:text-[var(--accent-blue)]">
                {h.title}
              </Link>
            </li>
          ))}
        </ol>
      )}
      <Link href={lh(`/digest/${digest.date}`)} className="mt-3 inline-block text-sm font-semibold text-[var(--accent-blue)] hover:underline">
        {inChinese
          ? count ? `Read the digest (${count} items, in Chinese)` : 'Read the digest (in Chinese)'
          : count ? tr(`读日报，共 ${count} 条`, `Read the digest (${count} items)`) : tr('读日报', 'Read the digest')}
      </Link>
    </section>
  );
}

function CompanyGrid({ topics, tr, lh, locale }: { topics: TopicsResponse } & L) {
  const companies = topics.groups
    .find((g) => g.group === 'company')
    ?.topics.filter((t) => t.count > 0 && BRAND_ICONS[t.slug])
    .slice(0, 12);
  const total = topics.groups.reduce((n, g) => n + g.topics.filter((t) => t.count > 0).length, 0);
  if (!companies?.length) return null;
  return (
    <section aria-labelledby="rail-companies" className="rounded-[14px] border border-[var(--card-border)] bg-[var(--card-bg)] p-5">
      <h2 id="rail-companies" className="text-base font-bold">{tr('按公司看', 'By company')}</h2>
      <ul className="mt-3 grid grid-cols-3 gap-1">
        {companies.map((t) => (
          <li key={t.slug}>
            <Link
              href={lh(`/topics/${t.slug}`)}
              title={tr(`${t.name}：近 ${topics.windowDays} 天 ${t.count} 条`, `${topicCopy(t.slug, t, locale).name}: ${t.count} items in ${topics.windowDays} days`)}
              className="flex flex-col items-center gap-1.5 rounded-lg px-1 py-2.5 text-center text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <span className="h-6 w-6 text-[var(--text-primary)]" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BRAND_ICONS[t.slug] }} />
              {shortName(topicCopy(t.slug, t, locale).name)}
            </Link>
          </li>
        ))}
      </ul>
      <Link href={lh('/topics')} className="mt-2 inline-block text-sm font-semibold text-[var(--accent-blue)] hover:underline">
        {tr(`全部 ${total} 个主题`, `All ${total} topics`)}
      </Link>
    </section>
  );
}

/** Homepage right column: the latest digest and a way in by company. Server component. */
export async function HomeRail({ digest, topics, today }: { digest: DailyDigest | null; topics: TopicsResponse | null; today: string }) {
  if (!digest && !topics) return null;
  const { tr, lh, locale } = await getT();
  return (
    <aside className="flex flex-col gap-5">
      {digest && <DigestCard digest={digest} today={today} tr={tr} lh={lh} locale={locale} />}
      {topics && <CompanyGrid topics={topics} tr={tr} lh={lh} locale={locale} />}
    </aside>
  );
}
