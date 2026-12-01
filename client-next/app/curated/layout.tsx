import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/curated', {
  zh: { title: "AI 热点雷达：今日 AI 新闻、热点与大模型动态精选", description: "经 AI 五维评分筛选的高质量 AI 资讯，每条都值得读。覆盖 OpenAI、Anthropic、Google AI 等官方动态，arXiv 最新论文，行业分析与产品发布。", share: "经 AI 五维评分筛选的高质量 AI 资讯" },
  en: { title: "AI Hot Radar: today's AI news, trending stories and model releases", description: "High-quality AI news picked by a five-dimension AI score: official updates from OpenAI, Anthropic, Google AI and others, the latest arXiv papers, industry analysis and product launches.", share: "AI news picked by a five-dimension AI score" },
}, { absolute: true });

export default function CuratedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
