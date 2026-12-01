import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/hotspot', {
  zh: { title: "AI 资讯实时动态：全部 AI 新闻滚动更新", description: "AI 全部动态：70 多个信息源每 30 分钟抓取的 AI 资讯，不做精选筛选，附 AI 评出的重要度、热度与真伪判断，同一事件多源去重。", share: "70 多个信息源每 30 分钟抓取的全部 AI 资讯" },
  en: { title: "All AI news, live", description: "Every AI story collected from 70+ sources every 30 minutes, unfiltered, with AI-rated importance and heat, and reports of the same story grouped together.", share: "Every AI story from 70+ sources, updated every 30 minutes" },
});

export default function HotspotLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
