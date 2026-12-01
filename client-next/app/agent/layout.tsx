import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/agent', {
  zh: { title: "AI 资讯 API、RSS 与 Agent 接入", description: "免费接入 AI 热点雷达 的 AI 日报、热点榜、事件详情、主题动态、精选与搜索：Claude Code 等 AI 助手一句话安装 Skill，也可用 RSS 订阅或免认证 JSON 接口。", share: "一句话安装 Skill，或用 RSS、JSON 接口接入 AI 热点雷达 的 AI 日报与热点" },
  en: { title: "AI news API, RSS and agent access", description: "Free access to AI Hot Radar's daily digest, trending board, story details, topics, picks and search: install the Skill in Claude Code and other AI assistants with one sentence, or use RSS and the no-auth JSON API.", share: "Install the Skill in one sentence, or use RSS and the JSON API" },
});

export default function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
