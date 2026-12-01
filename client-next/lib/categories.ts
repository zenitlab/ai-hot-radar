import type { Locale } from './i18n';

/** Display labels for hotspot `category`, shared by the curated feed and item pages. */
export const CATEGORY_LABEL: Record<string, string> = {
  model: '模型发布', product: 'AI 产品', industry: '行业动态',
  research: '论文研究', community: '社区讨论', tips: '使用技巧',
};

export const CATEGORY_LABEL_EN: Record<string, string> = {
  model: 'Models', product: 'Products', industry: 'Industry',
  research: 'Research', community: 'Community', tips: 'Tips',
};

export const categoryLabel = (category: string | null | undefined, locale: Locale = 'zh') =>
  category ? (locale === 'en' ? CATEGORY_LABEL_EN : CATEGORY_LABEL)[category] : undefined;
