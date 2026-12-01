import { HotspotView } from '@/components/hotspot/HotspotView';
import { fetchHotspotsSSR, fetchTrendingSSR } from '@/lib/server-api';
import { generateHotspotListSchema, safeJsonLd } from '@/lib/structured-data';
import { localTitle, localSummary } from '@/lib/utils';
import { getT } from '@/lib/locale-server';

/**
 * Rendered per request rather than prerendered at build time.
 *
 * `next build` runs in an isolated Docker builder stage that is not on the
 * compose network, so the backend is unreachable and `NEXT_PUBLIC_API_URL` is
 * undefined there. Prerendering would bake an empty page into the image;
 * `force-dynamic` skips it, so the first visitor — often a crawler — gets real
 * content instead.
 */
export const dynamic = 'force-dynamic';

export default async function HotspotPage() {
  const [{ data, pagination }, trending] = await Promise.all([
    fetchHotspotsSSR(20),
    fetchTrendingSSR(5),
  ]);
  const { locale, tr } = await getT();

  // ItemList tells AI engines this page is an aggregated feed rather than one
  // article, each entry links to its /items page.
  const listSchema = generateHotspotListSchema(
    data.map((item) => ({
      id: item.id,
      title: localTitle(item, locale),
      // publishedAt is optional on Hotspot; createdAt is always present.
      publishedAt: item.publishedAt || item.createdAt,
      description: localSummary(item, locale) ?? undefined,
    })),
    {
      name: tr('AI 热点雷达', 'AI Hot Radar'),
      description: tr('实时聚合国内外 AI 资讯，含跨源热度与关键词命中标记', 'AI news from China and abroad, live, with cross-source heat'),
    },
    tr('', '/en'),
  );

  return (
    <>
      {data.length > 0 && (
        <script
          type="application/ld+json"
          // safeJsonLd, not JSON.stringify: titles and summaries come from
          // scraped sources, so a `</script>` in one would break out of the tag.
          dangerouslySetInnerHTML={{ __html: safeJsonLd(listSchema) }}
        />
      )}
      <HotspotView
        initialHotspots={data}
        initialTotal={pagination.total}
        initialTotalPages={pagination.totalPages}
        initialTrending={trending}
      />
    </>
  );
}
