/**
 * 生成式引擎优化：结构化数据工厂
 * 为 AI 搜索引擎（Perplexity、ChatGPT Search、Claude）提供明确的语义标记
 */

type JsonLd = Record<string, unknown>;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://aihotradar.com';

/**
 * HTML-safe JSON serialization for `<script type="application/ld+json">`.
 *
 * `JSON.stringify` does not HTML-escape, so a `</script>` sequence inside any
 * string value would close the tag early and allow injection. Always use this
 * instead of bare `JSON.stringify` when rendering JSON-LD — it matters as soon
 * as a schema carries scraped data (article titles, summaries) rather than
 * hardcoded constants.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

/**
 * 网站主体 Organization Schema
 * 用于根 layout，建立站点身份
 */
export function generateOrganizationSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'AI 热点雷达',
    alternateName: 'AI Hot Radar',
    url: SITE_URL,
    logo: `${SITE_URL}/apple-icon.png`,
    description: '70 多个 AI 信息源实时聚合，AI 评分精选、热点榜和每日 AI 日报',
    sameAs: [
      'https://github.com/zenitlab/ai-hot-radar',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'Technical Support',
      url: `${SITE_URL}/about`,
    },
  };
}

/**
 * 网站整体 WebSite Schema
 * 支持站内搜索功能的发现
 */
export function generateWebSiteSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'AI 热点雷达',
    alternateName: 'AI Hot Radar',
    url: SITE_URL,
    description: '实时聚合 AI 资讯，AI 评分精选，自动生成每日日报',
    inLanguage: 'zh-CN',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/api/agent/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/**
 * 日报页面 Article Schema
 * @param date - 日报日期 YYYY-MM-DD
 * @param sections - 日报各板块内容摘要
 */
export function generateDigestSchema(date: string, sections: string[], locale: 'zh' | 'en' = 'zh') {
  const en = locale === 'en';
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: en ? `AI Daily ${date}` : `AI 日报 ${date}`,
    datePublished: `${date}T08:00:00+08:00`,
    dateModified: `${date}T08:00:00+08:00`,
    author: {
      '@type': 'Organization',
      name: 'AI 热点雷达',
      alternateName: 'AI Hot Radar',
    },
    publisher: {
      '@type': 'Organization',
      name: 'AI 热点雷达',
      alternateName: 'AI Hot Radar',
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/opengraph-image`,
      },
    },
    description: en
      ? `The day in AI: ${sections.slice(0, 3).join(', ')} and more (${sections.length} sections)`
      : `每日 AI 行业动态精选：${sections.slice(0, 3).join('、')}等 ${sections.length} 个板块`,
    articleSection: sections,
    inLanguage: en ? 'en' : 'zh-CN',
    url: `${SITE_URL}${en ? '/en' : ''}/digest/${date}`,
  };
}

/**
 * 热点列表 ItemList Schema
 * 用于精选/热点页，帮助 AI 理解这是一个聚合列表而非单篇文章
 *
 * `name` / `description` 由调用方传入：精选页与热点页的语义不同，共用一段
 * 描述会让 AI 无法区分两者。
 *
 * 条目链接指向本站的 /items/{id}（那里有导读和原文链接），不用原文 URL：
 * 部分信源给的是相对路径，写进 JSON-LD 就成了本站的死链。
 */
export function generateHotspotListSchema(
  items: Array<{
    id: string;
    title: string;
    publishedAt: string;
    description?: string;
  }>,
  meta: { name: string; description: string } = {
    name: 'AI 热点资讯',
    description: 'AI 评分筛选后的高质量 AI 行业资讯',
  },
  /** '/en' on English pages, so list entries point at the English item pages. */
  pathPrefix = '',
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: meta.name,
    description: meta.description,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Article',
        headline: item.title,
        url: `${SITE_URL}${pathPrefix}/items/${item.id}`,
        datePublished: item.publishedAt,
        ...(item.description ? { description: item.description } : {}),
      },
    })),
  };
}

/**
 * 面包屑 BreadcrumbList：告诉搜索引擎页面在站内的层级
 */
export function generateBreadcrumbSchema(crumbs: Array<{ name: string; path: string }>): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: `${SITE_URL}${c.path}`,
    })),
  };
}

/**
 * 事件页 Schema：CollectionPage + 报道时间线 ItemList，并附一个 NewsArticle
 * 描述本站原创的事件摘要（isBasedOn 指向各家原文）。
 *
 * 不用 schema.org 的 Event：它表示线下/线上活动，新闻事件用它属于误用。
 * 作者署 Organization，不署个人，因为摘要由系统生成。
 */
export function generateStorySchema(story: {
  path: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  reports: Array<{ title: string; url: string; source: string; publishedAt: string }>;
}): JsonLd[] {
  const pageUrl = `${SITE_URL}${story.path}`;
  const org = { '@type': 'Organization', name: 'AI 热点雷达', url: SITE_URL };
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      '@id': `${pageUrl}#article`,
      mainEntityOfPage: pageUrl,
      headline: story.headline.slice(0, 110),
      description: story.description.slice(0, 300),
      inLanguage: 'zh-CN',
      datePublished: story.datePublished,
      dateModified: story.dateModified,
      author: org,
      publisher: { ...org, logo: { '@type': 'ImageObject', url: `${SITE_URL}/apple-icon.png` } },
      isAccessibleForFree: true,
      isBasedOn: story.reports.map((r) => r.url),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': pageUrl,
      url: pageUrl,
      name: story.headline,
      description: story.description.slice(0, 300),
      inLanguage: 'zh-CN',
      dateModified: story.dateModified,
      isPartOf: { '@type': 'WebSite', name: 'AI 热点雷达', url: SITE_URL },
      mainEntity: {
        '@type': 'ItemList',
        name: '报道时间线',
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        numberOfItems: story.reports.length,
        itemListElement: story.reports.map((r, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'NewsArticle',
            headline: r.title.slice(0, 110),
            url: r.url,
            datePublished: r.publishedAt,
            publisher: { '@type': 'Organization', name: r.source },
          },
        })),
      },
    },
  ];
}

/**
 * 条目页 NewsArticle：本站对一条外部资讯的摘要与推荐理由。
 * isBasedOn 指向原文；作者署 Organization（摘要由系统生成）。
 */
export function generateItemSchema(item: {
  path: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  sourceUrl: string;
  sourceName: string;
  section?: string;
}): JsonLd {
  const pageUrl = `${SITE_URL}${item.path}`;
  const org = { '@type': 'Organization', name: 'AI 热点雷达', url: SITE_URL };
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    '@id': `${pageUrl}#article`,
    mainEntityOfPage: pageUrl,
    url: pageUrl,
    headline: item.headline.slice(0, 110),
    description: item.description.slice(0, 300),
    inLanguage: 'zh-CN',
    datePublished: item.datePublished,
    dateModified: item.dateModified,
    articleSection: item.section,
    author: org,
    publisher: { ...org, logo: { '@type': 'ImageObject', url: `${SITE_URL}/apple-icon.png` } },
    isAccessibleForFree: true,
    isBasedOn: { '@type': 'NewsArticle', url: item.sourceUrl, publisher: { '@type': 'Organization', name: item.sourceName } },
    isPartOf: { '@type': 'WebSite', name: 'AI 热点雷达', url: SITE_URL },
  };
}
