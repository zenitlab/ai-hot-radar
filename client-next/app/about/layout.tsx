import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/about', {
  zh: { title: "关于 AI 热点雷达（AI Hot Radar）：AI 新闻聚合与精选", description: "AI 热点雷达（AI Hot Radar）是开源的 AI 资讯聚合工具，每 30 分钟从 70 多个信息源抓取最新资讯，用 AI 评分筛掉噪音，整理成精选、热点榜、主题和 AI 日报；附信源清单、内容写作方法与版权说明。", share: "开源的 AI 资讯聚合工具：AI 评分精选、热点榜、主题与每日 AI 日报" },
  en: { title: "About AI Hot Radar: an open-source AI news aggregator", description: "AI Hot Radar is an open-source AI news aggregator. Every 30 minutes it collects the latest stories from 70+ sources, scores them with AI to cut the noise, and organizes them into picks, a trending board, topics and a daily AI digest. Sources, writing method and copyright notes included.", share: "Open-source AI news aggregator: AI-scored picks, trending board, topics and a daily digest" },
}, { absolute: true });

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
