import {
  Bookmark,
  CalendarDays,
  Compass,
  Flame,
  Github,
  Layers,
  LayoutGrid,
  Mail,
  PenLine,
  Plug,
  Radio,
  Scale,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { BackToTop } from "../common/BackToTop";
import { OrganizationSchema, WebSiteSchema } from "../seo/StructuredData";
import { useLocale } from "@/providers/LocaleProvider";
import type { Locale } from "@/lib/i18n";

/**
 * 关于页 — 项目介绍 + 核心能力 + 数据源 + 内容怎么写 + 联系方式 + 版权说明。
 *
 * 微信二维码：client-next/public/wechat-qr.png（约 400×400px）。
 */

type Feature = { icon: typeof Sparkles; title: string; desc: string; href: string };

const FEATURES: Record<Locale, Feature[]> = {
  zh: [
    { icon: Sparkles, title: "精选", desc: "每条资讯经 AI 五维评分，官方一手、专业媒体、社区三级信源门槛不同；同一事件只留最好的一篇。", href: "/curated" },
    { icon: Flame, title: "热点榜与事件页", desc: "过去 48 小时多家来源同时报道的事件按热度排行；每个事件一页，汇总全部报道，分出已确认、尚未确认和为什么重要。", href: "/hot" },
    { icon: LayoutGrid, title: "主题", desc: "按公司（OpenAI、Anthropic、DeepSeek……）、技术方向（Agent、AI 编程、多模态……）和内容类型看近 30 天动态。", href: "/topics" },
    { icon: CalendarDays, title: "AI 日报", desc: "每天早上 8 点自动生成：当日总结、重点事件、六大板块和快讯。按重要性排序，一件事只写一次，一周内不重复。", href: "/digest" },
    { icon: Bookmark, title: "我的关注", desc: "站长持续追踪的公司、模型和产品，每个都有简介、关系图、近 7 天提及趋势和最新相关资讯。", href: "/keywords" },
    { icon: Plug, title: "Agent 接入", desc: "可安装的 Skill、RSS 和免认证 JSON 接口，Claude Code 等 AI 助手、RSS 阅读器、企业 IM 机器人都能直接用。", href: "/agent" },
  ],
  en: [
    { icon: Sparkles, title: "Picks", desc: "Every item gets a five-dimension AI score, with different bars for first-party, professional media and community sources; only the best report of each story is kept.", href: "/curated" },
    { icon: Flame, title: "Trending & stories", desc: "Stories several sources covered in the last 48 hours, ranked by heat. Each story has a page with every report, split into confirmed, not yet confirmed and why it matters.", href: "/hot" },
    { icon: LayoutGrid, title: "Topics", desc: "The last 30 days by company (OpenAI, Anthropic, DeepSeek…), technical direction (agents, AI coding, multimodal…) and content type.", href: "/topics" },
    { icon: CalendarDays, title: "AI Daily", desc: "Generated every morning at 8:00 Beijing time: a summary of the day, top stories, six sections and briefs. Ranked by importance, each story told once and not repeated within a week. Written in Chinese.", href: "/digest" },
    { icon: Bookmark, title: "Following", desc: "Follow topics in your browser, and see the companies, models and products the editor tracks, each with a profile, a relationship graph, a 7-day mention trend and the latest news.", href: "/keywords" },
    { icon: Plug, title: "For agents", desc: "An installable Skill, RSS and a no-auth JSON API that Claude Code and other AI assistants, RSS readers and chat bots can use directly.", href: "/agent" },
  ],
};

/** Mirrors server/src/rss-feeds/feeds.config.ts (active feeds) plus the keyword-search sources. */
const SOURCE_ITEMS = {
  labs: [
    "OpenAI", "Anthropic", "Claude.dev", "Google AI", "Google DeepMind", "Google Research", "Meta AI",
    "Microsoft Research", "Microsoft AI", "NVIDIA", "Apple ML Research", "Mistral AI", "Hugging Face",
    "AWS ML", "Amazon Science", "Ai2", "Sakana AI", "BAIR", "PyTorch", "LangChain", "Together AI",
    "OpenRouter", "Databricks", "Modal", "Meta Engineering", "GitHub",
  ],
  papers: ["arXiv（cs.AI / CL / LG / CV）", "HuggingFace Daily Papers", "Epoch AI", "MIT News"],
  media: [
    "MIT Technology Review", "The Verge", "TechCrunch", "Ars Technica", "VentureBeat", "The Decoder",
    "MarkTechPost", "Synced", "SemiAnalysis", "Platformer", "Newcomer", "ChinaTalk", "Recode China AI",
    "O'Reilly Radar",
  ],
  writers: [
    "Simon Willison", "Import AI", "Latent Space", "Interconnects", "Ahead of AI", "Dwarkesh Patel",
    "Gary Marcus", "a16z", "Where's Your Ed At",
  ],
  chinese: ["IT之家", "36氪", "财联社", "InfoQ", "掘金", "V2EX", "雪球", "中国新闻网"],
  community: ["Hacker News", "Bing 新闻", "Bilibili"],
};
const SOURCE_GROUPS: Record<Locale, Record<keyof typeof SOURCE_ITEMS, string>> = {
  zh: { labs: "官方与实验室", papers: "论文与研究", media: "国际媒体", writers: "独立作者", chinese: "中文", community: "社区与搜索" },
  en: { labs: "Labs & companies", papers: "Papers & research", media: "International media", writers: "Independent writers", chinese: "Chinese media", community: "Community & search" },
};

/** How titles, summaries and overviews are written; see server/src/utils/writing-rules.ts. */
const METHOD: Record<Locale, string[]> = {
  zh: [
    "标题、摘要、推荐理由和事件概览由 AI 根据原文写成，选题标准和写作规则由人工制定。",
    "原文只有一句话时，系统会先抓取原文正文再评分和写摘要；写出来的内容会被程序逐条检查，提到原文里没有的名字、年份或说法的，直接丢弃。",
    "事件页把只有单一来源的说法和传闻单独放进「尚未确认」，并写明是谁说的；官方或当事方自己发布的内容标为「一手来源」。",
    "每条内容都标明来源并链接原文，判断以原文为准。",
  ],
  en: [
    "Titles, summaries, reasons and story overviews are written by AI from the source; the selection criteria and writing rules are set by a person. English titles and summaries are translated by AI and checked against the source; story overviews and the daily digest are in Chinese.",
    "When a feed item is a single sentence, the article is fetched before scoring and summarizing. Every generated text is checked by code, and anything that names people, years or claims not in the source is thrown away.",
    "Story pages put single-source claims and rumours under \"not yet confirmed\" and say who made them; what a company or party published itself is marked as a first-party source.",
    "Every item names its source and links to it. The source is authoritative.",
  ],
};

const STACK: Record<Locale, Array<{ label: string; value: string }>> = {
  zh: [
    { label: "前端", value: "Next.js 16（App Router）、React 19、Tailwind CSS" },
    { label: "后端", value: "NestJS 11、Prisma、SQLite、Socket.io" },
    { label: "AI 模型", value: "兼容 OpenAI 协议的模型服务（百炼、硅基流动、DeepSeek、OpenAI），支持腾讯云开发 CloudBase" },
    { label: "数据采集", value: "RSS；Bing、Hacker News、Bilibili 关键词搜索；正文补抓（遵守 robots.txt）" },
  ],
  en: [
    { label: "Frontend", value: "Next.js 16 (App Router), React 19, Tailwind CSS" },
    { label: "Backend", value: "NestJS 11, Prisma, SQLite, Socket.io" },
    { label: "AI models", value: "Any OpenAI-compatible model service (Bailian, SiliconFlow, DeepSeek, OpenAI); Tencent CloudBase supported" },
    { label: "Collection", value: "RSS; keyword search on Bing, Hacker News and Bilibili; article fetching that respects robots.txt" },
  ],
};

const SECTION_IDS = ["features", "sources", "method", "stack", "contact", "copyright"] as const;
type SectionId = (typeof SECTION_IDS)[number];
const SECTION_ICONS: Record<SectionId, typeof Compass> = {
  features: Compass, sources: Radio, method: PenLine, stack: Layers, contact: Mail, copyright: Scale,
};
const SECTION_TITLES: Record<Locale, Record<SectionId, string>> = {
  zh: { features: "能做什么", sources: "数据来源", method: "内容怎么写", stack: "技术栈", contact: "联系作者", copyright: "版权与内容说明" },
  en: { features: "What it does", sources: "Sources", method: "How the text is written", stack: "Tech stack", contact: "Contact", copyright: "Copyright & content" },
};

const NUMBERS: Record<Locale, Array<{ value: string; label: string }>> = {
  zh: [
    { value: "70+", label: "个信息源" },
    { value: "30", label: "分钟更新一次（白天）" },
    { value: "8:05", label: "每天出日报" },
  ],
  en: [
    { value: "70+", label: "sources" },
    { value: "30", label: "minutes between updates (daytime)" },
    { value: "8:05", label: "daily digest (UTC+8)" },
  ],
};

const CARD = "rounded-[14px] border border-[var(--card-border)] bg-[var(--card-bg)]";

/** Section with an icon heading; one icon colour (DESIGN.md), no coloured tiles. */
function Section({ id, children }: { id: SectionId; children: React.ReactNode }) {
  const { locale } = useLocale();
  const title = SECTION_TITLES[locale][id];
  const Icon = SECTION_ICONS[id];
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6">
      <h2 id={`${id}-h`} className="mb-3 flex items-center gap-2 text-lg font-bold">
        <Icon className="h-5 w-5 text-[var(--accent-blue)]" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

export function AboutView() {
  const { locale, tr, href } = useLocale();
  return (
    <div className="mx-auto grid max-w-[1180px] gap-10 px-4 pb-12 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_240px] lg:pt-8">
      <div className="min-w-0 space-y-10">
        <header>
          <h1 className="mb-3 text-[22px] font-bold sm:text-[26px]">{tr("关于 AI 热点雷达", "About AI Hot Radar")}</h1>
          {locale === "en" ? (
            <div className="max-w-[720px] space-y-3 text-[15px] leading-[1.85] text-[var(--text-secondary)]">
              <p>
                This started as the AI news tool I use myself. There is too much AI news, too many model releases and product
                updates to follow account by account. I wanted a system that does three things for me:{" "}
                <strong className="text-[var(--text-primary)]">collect everything</strong>,{" "}
                <strong className="text-[var(--text-primary)]">keep the best</strong> and{" "}
                <strong className="text-[var(--text-primary)]">sum it up</strong>.
              </p>
              <p>
                AI Hot Radar collects the latest stories from 70+ sources on a schedule, filters the noise with a two-stage AI
                score (a quick pre-filter, then a full five-dimension score), merges reports of the same story from different
                outlets into one event, and organizes the result into picks, a trending board, topics and a daily digest. The
                site is built for Chinese readers first: story overviews and the digest are written in Chinese, and the English pages show
                English headlines and summaries. If it is useful to you too, enjoy.
              </p>
            </div>
          ) : (
          <div className="max-w-[720px] space-y-3 text-[15px] leading-[1.85] text-[var(--text-secondary)]">
            <p>
              这是我自己用的 AI 资讯聚合工具。每天的 AI 新闻、模型发布、产品更新太多，一个个看公众号、刷 X、订 RSS
              太累。我希望系统帮我做三件事：<strong className="text-[var(--text-primary)]">抓全</strong>、
              <strong className="text-[var(--text-primary)]">筛精</strong>、
              <strong className="text-[var(--text-primary)]">总结</strong>。
            </p>
            <p>
              于是有了 AI 热点雷达：它定时从 70 多个信息源抓取最新资讯，用两阶段 AI 评分（快速预筛加完整五维评分）筛掉噪音，把多家来源报道的同一件事合成一个事件，最后整理成精选、热点榜、主题和
              AI 日报几个视图。如果它对你也有用，欢迎用起来。
            </p>
          </div>
          )}
          <dl className={`${CARD} mt-6 grid grid-cols-3 divide-x divide-[var(--border-subtle)]`}>
            {NUMBERS[locale].map((n) => (
              <div key={n.label} className="px-4 py-4 sm:px-6">
                <dd className="text-2xl font-extrabold tabular-nums text-[var(--accent-blue)] sm:text-[28px]" style={{ fontStretch: "80%" }}>
                  {n.value}
                </dd>
                <dt className="mt-0.5 text-[13px] text-[var(--text-muted)]">{n.label}</dt>
              </div>
            ))}
          </dl>
        </header>

        <Section id="features">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {FEATURES[locale].map((f) => {
              const Icon = f.icon;
              return (
                <Link key={f.title} href={href(f.href)} className={`${CARD} group p-4 hover:border-[var(--card-border-hover)]`}>
                  <h3 className="flex items-center gap-2 text-[15px] font-semibold group-hover:text-[var(--accent-blue)]">
                    <Icon className="h-[18px] w-[18px] text-[var(--accent-blue)]" aria-hidden="true" />
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">{f.desc}</p>
                </Link>
              );
            })}
          </div>
        </Section>

        <Section id="sources">
          <div className={CARD}>
            <dl className="divide-y divide-[var(--border-subtle)] px-4 sm:px-6">
              {(Object.keys(SOURCE_ITEMS) as Array<keyof typeof SOURCE_ITEMS>).map((key) => (
                <div key={key} className="grid gap-x-6 gap-y-1 py-3.5 sm:grid-cols-[120px_minmax(0,1fr)]">
                  <dt className="text-sm font-semibold">
                    {SOURCE_GROUPS[locale][key]}
                    <span className="ml-1.5 font-normal tabular-nums text-[var(--text-muted)]">{SOURCE_ITEMS[key].length}</span>
                  </dt>
                  <dd className="text-sm leading-relaxed text-[var(--text-secondary)]">{SOURCE_ITEMS[key].map((n) => (locale === "en" && n === "Bing 新闻" ? "Bing News" : n)).join(tr("、", ", "))}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-[var(--text-muted)]">
            {tr(
              "共 68 个 RSS 信源，外加 Bing、Hacker News、Bilibili 的关键词搜索。信源分官方一手、专业媒体、社区与个人三级，级别越低，进入精选的分数门槛越高。",
              "68 RSS feeds, plus keyword search on Bing, Hacker News and Bilibili. Sources come in three tiers: first-party, professional media, and community and individuals; the lower the tier, the higher the score an item needs to become a pick.",
            )}
          </p>
        </Section>

        <Section id="method">
          <ol className={`${CARD} divide-y divide-[var(--border-subtle)] px-4 sm:px-6`}>
            {METHOD[locale].map((m, i) => (
              <li key={m} className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-2 py-3.5 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                <span className="font-bold tabular-nums text-[var(--accent-blue)]">{i + 1}</span>
                {m}
              </li>
            ))}
          </ol>
        </Section>

        <Section id="stack">
          <dl className="grid gap-3 sm:grid-cols-2">
            {STACK[locale].map((r) => (
              <div key={r.label} className={`${CARD} p-4`}>
                <dt className="text-[13px] text-[var(--text-muted)]">{r.label}</dt>
                <dd className="mt-1 text-sm leading-relaxed">{r.value}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="contact">
          <div className={`${CARD} flex flex-col gap-6 p-4 sm:flex-row sm:items-center sm:p-6`}>
            <figure className="shrink-0">
              {/* White backing keeps the QR scannable in dark mode. */}
              <div className="h-36 w-36 rounded-xl border border-[var(--card-border)] bg-white p-2.5">
                <Image src="/wechat-qr.png" alt={tr("作者微信二维码", "WeChat QR code of the author")} width={124} height={124} className="h-full w-full object-contain" />
              </div>
              <figcaption className="mt-2 text-[13px] text-[var(--text-muted)]">{tr("微信扫码加好友", "Scan to add on WeChat")}</figcaption>
            </figure>
            <dl className="space-y-3 text-[15px]">
              <div>
                <dt className="text-[13px] text-[var(--text-muted)]">{tr("邮箱", "Email")}</dt>
                <dd>
                  <a href="mailto:gundam_zzc@126.com" className="inline-flex items-center gap-1.5 hover:text-[var(--accent-blue)]">
                    <Mail className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                    gundam_zzc@126.com
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-[var(--text-muted)]">{tr("代码仓库", "Code")}</dt>
                <dd>
                  <a
                    href="https://github.com/zenitlab/ai-hot-radar"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[var(--accent-blue)]"
                  >
                    <Github className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                    github.com/zenitlab/ai-hot-radar
                  </a>
                </dd>
              </div>
              <dd className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {tr("用的时候遇到问题、有想法或建议，欢迎发邮件或加微信。项目开源，也欢迎提 PR。", "Problems, ideas or suggestions are welcome by email or WeChat. The project is open source and pull requests are welcome too.")}
              </dd>
            </dl>
          </div>
        </Section>

        <Section id="copyright">
          {locale === "en" ? (
            <div className={`${CARD} space-y-2.5 p-4 text-[15px] leading-relaxed text-[var(--text-secondary)] sm:p-6`}>
              <p>
                AI Hot Radar is a summary and reading index of AI news. Every item names its source and links to it; the
                articles belong to their sources. The site shows titles, AI-written summaries and reasons only, never the
                full text.
              </p>
              <p>Summaries, reasons and story overviews are written by AI from the source and may contain mistakes; the source is authoritative.</p>
              <p>
                If you publish one of the sources and want something corrected, removed or shown differently, email{" "}
                <a href="mailto:gundam_zzc@126.com" className="text-[var(--accent-blue)] hover:underline">
                  gundam_zzc@126.com
                </a>{" "}
                and I will handle it quickly.
              </p>
            </div>
          ) : (
          <div className={`${CARD} space-y-2.5 p-4 text-[15px] leading-relaxed text-[var(--text-secondary)] sm:p-6`}>
            <p>
              AI 热点雷达是 AI 资讯的聚合摘要和阅读索引。每条内容都标明来源并链接原文，原文版权归各来源所有；站内只展示标题、AI
              生成的摘要和推荐理由，不转载全文。
            </p>
            <p>摘要、推荐理由和事件概览由 AI 根据原文生成，可能存在偏差，请以原文为准。</p>
            <p>
              如果你是内容来源方，希望更正、下架或调整展示方式，请发邮件到{" "}
              <a href="mailto:gundam_zzc@126.com" className="text-[var(--accent-blue)] hover:underline">
                gundam_zzc@126.com
              </a>
              ，我会尽快处理。
            </p>
          </div>
          )}
        </Section>

        <p className="text-[13px] text-[var(--text-muted)]">Made with a lot of coffee.</p>
      </div>

      <aside className="hidden lg:block lg:sticky lg:top-6 lg:self-start" aria-label={tr("本页目录", "On this page")}>
        <nav className={`${CARD} p-4`}>
          <h2 className="mb-2 text-[15px] font-bold">{tr("本页目录", "On this page")}</h2>
          <ul>
            {SECTION_IDS.map((id) => {
              const Icon = SECTION_ICONS[id];
              const title = SECTION_TITLES[locale][id];
              return (
              <li key={id}>
                <a href={`#${id}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]">
                  <Icon className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  {title}
                </a>
              </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <BackToTop />
      <OrganizationSchema />
      <WebSiteSchema />
    </div>
  );
}
