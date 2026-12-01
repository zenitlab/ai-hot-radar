import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/digest', {
  zh: { title: "AI 日报：每日 AI 新闻与人工智能最新消息", description: "每日早上 8:00 自动生成的 AI 行业日报。覆盖模型发布、产品更新、行业动态、论文速递、社区讨论六大板块，一份日报读懂 AI 圈昨天发生了什么。", share: "每日 AI 行业日报，6 大板块全面覆盖" },
  en: { title: "AI Daily: the day in AI news", description: "An AI industry digest generated every morning at 8:00 Beijing time, covering model releases, products, industry, papers and community discussion. The digest itself is written in Chinese.", share: "A daily AI industry digest in six sections" },
});

export default function DigestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
