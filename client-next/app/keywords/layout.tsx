import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/keywords', {
  zh: { title: "我的关注：只看你关心的 AI 公司和方向", description: "关注 OpenAI、Anthropic、DeepSeek 等公司和 Agent、AI 编程等方向，把它们的最新资讯合在一起按时间看，不用登录。", share: "关注几个公司和技术方向，最新资讯合在一起看" },
  en: { title: "Following: only the AI companies and topics you care about", description: "Follow companies like OpenAI, Anthropic and DeepSeek and topics like agents and AI coding, and read their latest news in one timeline. No sign-in needed.", share: "Follow a few companies and topics and read their news in one place" },
});

export default function KeywordsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
