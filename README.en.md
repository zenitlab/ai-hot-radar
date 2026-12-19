# 🛰️ AI Hot Radar

<p align="center">
  <a href="README.md">简体中文</a> ·
  <strong>English</strong>
</p>

<p align="center">
  <a href="https://aihotradar.com"><strong>🌐 Live demo at aihotradar.com</strong></a>
</p>

<p align="center">
  <img alt="License" src="https://img.shields.io/github/license/zenitlab/ai-hot-radar?color=blue">
  <img alt="Stars" src="https://img.shields.io/github/stars/zenitlab/ai-hot-radar?style=flat&logo=github">
  <img alt="Last commit" src="https://img.shields.io/github/last-commit/zenitlab/ai-hot-radar?color=orange">
  <img alt="Node" src="https://img.shields.io/badge/node-%E2%89%A518-43853d?logo=node.js&logoColor=white">
  <img alt="NestJS" src="https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white">
</p>

> A real-time, multi-source AI news radar with AI-driven curation and daily digests.

## 1. Overview

AI Hot Radar is a hotspot tracker built for AI practitioners. Every 30 minutes by day (hourly at night) it pulls from 20+ sources — Twitter / X, Bing, HackerNews, IT Home, Xueqiu, Bilibili, Google DeepMind Blog and more — then runs a two-stage AI scoring pipeline (short pre-filter prompt + full 5-dim scoring) to drop noise and surface only what's worth reading.

**Stack**

- **Backend**: NestJS 11 + Express + Prisma + SQLite + Socket.io
- **Frontend**: Next.js 15 (App Router) + React 19 + TailwindCSS + lucide-react
- **AI**: any OpenAI-compatible model (DashScope / SiliconFlow / DeepSeek / OpenAI), plus Tencent CloudBase
- **Sources**: RSS, Bing / HackerNews scraping, Blipbird, Bilibili

## 2. Features

### 2.1 Hotspot Radar

- 8+ ingestion sources, with keyword pre-filter to drop non-AI items from general feeds (IT Home, 36Kr, etc.)
- Two-stage AI scoring: cheap model pre-filter, full scorer for survivors — saves on AI cost
- Cross-source dedup with authority weighting (OpenAI Blog beats a V2EX repost)
- Event grouping (`resolveClusterKey` in `server/src/utils/authority.ts`): the scoring call also returns an English event slug `eventKey` (e.g. `anthropic-deny-claude-sabotage`) at no extra model cost, stored in `Hotspot.eventKey`. New items are matched against events from the last 48 hours by identical slug, by mostly matching slugs plus some title overlap, or by similarity of the Chinese titles, so English and Chinese reports of one story merge. Items in the same batch can join an event an earlier item in that batch started. Items from one outlet (community sources excepted) merge only when the headlines are near-copies, and roundups never merge. Thresholds live in `server/src/utils/title-cluster.ts`
- Regroup stored data: `cd server && npx ts-node src/regroup-recent-clusters.ts` (dry run over 72 hours by default, `--apply` writes); `--event-keys` first labels rows that have no slug (40 headlines per call, about 7 calls for two days of items)
- "Trending across sources": events covered by 2+ independent sources in the last 48h, ranked by cross-source heat (each source decays with a 24h half-life), tagged new / rising
- Sorted by actual publish time, automatic 30-day cleanup at 03:30 daily

### 2.1.1 Chinese / English interface

The 中 / EN switch in the header changes the interface language, the way agihunt.info does it: Chinese at the bare paths (`/hot`), English under `/en` (`/en/hot`), linked with `hreflang`.

- `client-next/proxy.ts` rewrites `/en/...` to the same route with an `x-aihot-locale: en` header, so no page is duplicated. The choice is remembered in the `aihot-lang` cookie so unprefixed links stay English; the 中 link carries `?lang=zh` to clear it. Crawlers keep no cookies and always get the URL's own language. The API, static files, `skill.md`, `llms.txt` and the Baidu verification file bypass it
- Shared strings live in the dictionary in `client-next/lib/i18n.ts`; one-off page copy is written inline as `tr('中文', 'English')`. Server components use `getT()` (`lib/locale-server.ts`), client components `useLocale()` (`providers/LocaleProvider.tsx`); internal links go through `href()` / `lh()`; page metadata uses `metaFor` in `lib/page-meta.ts` for per-language canonical and hreflang
- English titles and summaries: `server/src/hotspots/translate-en.job.ts` runs at :25 and :55 and writes 20 items per call for recent cluster mains (`TRANSLATE_EN_PER_RUN`, default 20, 0 turns it off; about 4–5 calls a day for new items). Items whose original title is English only get a summary. Output passes English guards in `writing-rules.ts` (`unsupportedTermsEn`, `unsupportedYears`, `groundSummaryEn`): versions, numbers, model variants and years the source doesn't contain are rejected and nothing is shown. Stored in `Hotspot.titleEn` / `Hotspot.summaryEn`
- English pages use `titleEn` (else the original title) and `summaryEn` (else no summary). Story overviews and reasons are Chinese only and are labelled or folded away. English topic names are in `client-next/lib/topics-en.ts`
- English digest: every hour at :45, today's and yesterday's digests are translated if they have no English edition yet (`DigestService.translateRecentEn`, `server/src/utils/digest-en.ts`), about 2 model calls per issue, stored in `DailyDigest.dataEn`. Older issues aren't translated; their English page shows the Chinese original, labelled. Each line passes the English guards; one that fails falls back to the report's own English title and summary, or is left out. Briefs and rule-based digests use the reports' English titles with no model call. Regenerating a digest voids its English edition, which is rewritten on the next run. Admins can retranslate a day with `POST /api/digest/translate-en?date=YYYY-MM-DD`
- Indexing: English item and story pages become indexable once they have an English summary; an English digest page once it has an English edition; picks, trending, topics, about and the rest are indexable in both languages
- Merged events keep their old address: `ClusterAlias` maps old keys to new ones (written by the regroup script) and `/story/<old key>` redirects permanently

### 2.2 Curated

A high-quality stream filtered by 5-axis AI scoring (weights vary by content type; routine updates, promos and teasers are capped) + source-tier bonus + threshold cut, ranked by importance.

### 2.3 Daily Digest

Auto-generated at 08:00 Beijing time every morning. Six sections: Top Stories, Model Intel, Domestic, International, AI Products, Community, Papers. Manual regeneration supported.

### 2.4 My Keywords

Subscribe to custom keywords; AI expands synonyms and judges authenticity / relevance. Updates pushed live via WebSocket; high-importance hits trigger email notifications.

### 2.5 Agent Integrations

The system exposes itself in three ways for AI apps, RSS readers, and third-party services:

- **Skill** — install on Claude Code, Cursor, or other Skill-aware tools (`/install-skill`); the AI assistant gains "query digest / curated / search by keyword" capabilities
- **RSS** — three feeds (curated / all / digest), ready for Feedly, Inoreader, etc.
- **REST API** — five auth-free JSON endpoints, drop-in for Feishu / WeCom bots and automation pipelines

## 3. Quick Start

> Local dev: [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md).
> Docker deploy: [docs/DEPLOY.md](docs/DEPLOY.md).

### Prerequisites

- Node.js ≥ 18 (20 LTS recommended)
- One AI API key: any OpenAI-compatible provider (DashScope / SiliconFlow / DeepSeek / OpenAI), or Tencent CloudBase

### Install

```bash
git clone https://github.com/zenitlab/ai-hot-radar.git
cd ai-hot-radar

cd server && pnpm install && npx prisma generate && npx prisma db push
cd ../client-next && pnpm install
```

### Configure

```bash
cp server/.env.example server/.env
```

Edit `server/.env`, fill in at least the AI key:

```env
OPENAI_API_KEY=your_api_key_here
OPENAI_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
MODEL_NAME=qwen-coder-turbo

# optional
# Optional server-side X reads. TwitterAPI.io discontinued service (410). A separate paid Blipbird key takes precedence over TWITTER_API_KEY.
BLIPBIRD_API_KEY=
```

To use Tencent CloudBase AI (e.g. plans that only allow SDK calls), set instead:

```env
LLM_PROVIDER=cloudbase
CLOUDBASE_ENV=your_cloudbase_env_id
OPENAI_API_KEY=your_cloudbase_api_key
MODEL_NAME=hy3
```

### Run (two terminals)

```bash
# terminal 1
cd server && pnpm run dev   # http://localhost:3001

# terminal 2
cd client-next && pnpm run dev   # http://localhost:3000
```

Open http://localhost:3000 to use the app.

| Service       | URL                              |
| ------------- | -------------------------------- |
| Frontend      | http://localhost:3000            |
| Backend API   | http://localhost:3001            |
| Prisma Studio | `cd server && npx prisma studio` |

## 4. Project Structure

```
ai-hot-radar/
├── client-next/         # Next.js frontend (App Router)
│   ├── proxy.ts         # /en routes and the language cookie
│   ├── lib/i18n.ts      # dictionary and locale helpers
│   └── components/
│       ├── curated/
│       ├── hotspot/
│       ├── digest/
│       ├── keywords/
│       ├── agent/
│       └── changelog/
├── server/              # NestJS backend
│   └── src/
│       ├── agent/       # RSS / API / Skill exports
│       ├── curated/
│       ├── digest/
│       ├── entities/
│       ├── hotspots/    # ingestion + scoring
│       ├── keywords/
│       ├── rss-feeds/
│       ├── scheduler/
│       └── notifications/
├── skills/hot-monitor/  # Agent Skill bundle
└── docs/
```

## 5. Agent Endpoints

Once the server is running:

```bash
# Curated RSS
curl http://localhost:3001/api/agent/rss/curated.xml

# Today's digest
curl http://localhost:3001/api/agent/digest

# Keyword search
curl "http://localhost:3001/api/agent/search?q=Claude&limit=5"

# Skill descriptor
curl http://localhost:3001/aihot-skill
```

Full reference is on the in-app **Agent** page.

## 6. License

MIT
