# AI Hot Radar — notes for Claude

## UI changes follow DESIGN.md

Read `DESIGN.md` (repo root) before touching any page or component: palette variables, type scale, layout and the list of things the site deliberately doesn't do. Colors come from the CSS variables in `client-next/app/globals.css`; don't add raw colors or Tailwind `dark:` variants (the theme switches via `data-theme`, so `dark:` never applies). The design skill used for it is in `.claude/skills/frontend-design`.

## Source icons

Source names render with the source's own site icon (`getSourceIcon` / `<SourceTag>` in `client-next/lib/sourceMeta.tsx`, `components/common/SourceTag.tsx`). Icons are static files in `client-next/public/source-icons/<domain>.png`, mapped from `client-next/lib/source-domains.json`. When adding a feed, add its source key and domain there and run `node scripts/fetch-source-icons.mjs` in `client-next/`; the site never fetches icons from third parties at runtime.

## Changelog entries

`client-next/components/changelog/ChangelogView.tsx` is read by site visitors. Each version has a `title` and a few items saying what readers can now see or do (new sources, pages, redesigns, what was fixed), in plain Chinese, no emoji, no implementation details (cron, prompts, guards, component names). Releases with no visible effect get no entry. Technical detail belongs in the commit message.

## Baidu site verification (do not remove)

aihotradar.com is verified on 百度搜索资源平台 with:

```html
<meta name="baidu-site-verification" content="codeva-scasn4IZS3" />
```

It lives in `client-next/app/layout.tsx` as `verification.other` in the metadata returned by `generateMetadata` (both languages), so every Next.js page inherits it. If it disappears, Baidu drops the verified status, and with it sitemap submission and the 普通收录 API push (`BAIDU_PUSH_TOKEN`, used by `server/src/hotspots/discovery.job.ts`).

Baidu file verification is also in place: `client-next/public/baidu_verify_codeva-scasn4IZS3.html` (content `80b95b950191c544113102051d02b1c7`), served at `https://aihotradar.com/baidu_verify_codeva-scasn4IZS3.html`. Never delete or rename it, and keep it reachable without redirects or auth.

- When editing metadata, never remove or rename `verification` in the root layout.
- Any new HTML entry point that doesn't go through the root layout must include the same tag: static `.html` in `client-next/public/`, a layout that renders its own `<html>`/`<head>`, the legacy `client/index.html` if it's revived, or error pages served outside Next.
- After layout or metadata changes, check with `curl -s <url> | grep baidu-site-verification`.

## Reader-facing text goes through the writing rules

Every prompt that produces text readers see (Chinese title, summary, recommend reason, event overview, digest) must include the rule blocks from `server/src/utils/writing-rules.ts`, and its output must pass that file's guards before it is stored.

- Prompts: `UNTRUSTED_NOTE` always (feed text is attacker-controlled), plus `ANTI_HALLUCINATION_RULES` and, where they apply, `SELF_CONTAINED_TITLE_RULES` / `ANSWER_FIRST_SUMMARY_RULES`.
- Guards: `acceptTitleZh`, `cleanSummary`, `stripUnsupportedYears`, `groundSummary`, `unsupportedTerms`. They exist because live runs with the production model (agnes-3.0-flash) ignored the prompt rules on thin sources: it padded summaries with invented reactions and wrote sentences about the reporting itself. Don't remove a guard because the prompt already says the same thing.
- `Hotspot.titleZh` is nullable (rejected or pre-existing rows). Visible item titles render through `<ItemTitle item={…} />` (`client-next/components/common/ItemTitle.tsx`), which carries the Chinese and the English title (`titleEn`, else the original); English pages show the English one via `data-title-mode="en"`. (The header's 中 / 原 switch was removed in v0.23; the 中 / EN switch is the only language control.) Plain-text contexts (metadata, JSON-LD, OG images, aria labels) use `displayTitle()` from `client-next/lib/utils.ts`. Never render `item.title` directly.
- English that slipped through scoring is filled in by `server/src/hotspots/translate.job.ts` (`server/src/utils/translate.ts`), one call per 20 items; its output goes through the same guards. `acceptTitleZh` measures length with `displayWidth` (Latin counts half), because translated titles keep Latin product names.
- Event overviews (`StoryDigest`, written by `server/src/hotspots/story-digest.job.ts`) cost one AI call each and are capped by `STORY_DIGEST_PER_RUN`. The same call returns the 已确认 / 尚未确认 / 为什么重要 points (`StoryDigest.points`, JSON); `parseStoryDigest` checks each point on its own, and an unconfirmed point without an attribution (据/称/爆料…) is dropped, because otherwise the site states a rumour in its own voice. The model (agnes-3.0-flash on apihub.agnes-ai.com) is free to call; third-party listings put the limit around 30 requests a minute and no daily quota is published, so check the provider dashboard rather than assuming a number. Throughput is the constraint: anything that adds a call per item or per user needs the user's agreement first. Reader follows (`client-next/lib/follows.ts`) are topic slugs for that reason: following never triggers a model call.

## Event clustering (server/src/utils/authority.ts, title-cluster.ts)

The 热点榜 needs two independent sources per event, so clustering decides how full it is. Before v0.23 nearly every item was its own event (English vs Chinese originals never matched, the lookback was 24h, batch-mates were never compared). Keep these when touching it:

- The scoring call returns `eventKey` (an English slug, stored in `Hotspot.eventKey`) in the same JSON; don't move it into a separate call.
- Match on `matchTokens(title, titleZh)` (Chinese title first), look back `CLUSTER_LOOKBACK_HOURS` (48, the heat window), and resolve batches with `resolveBatchKeys` so items in one batch can join each other.
- Guards against wrong merges (a wrong merge hides the item from 全部动态): same-source items need a near-copy title unless the source is multi-author; `isRoundupTitle` items never merge. Tests in `server/src/__tests__/titleCluster.test.ts` use real headline pairs; add the pair when you change a threshold.
- `server/src/regroup-recent-clusters.ts` regroups stored rows (dry run by default; `--event-keys` costs one call per 40 rows).

## Chinese / English site (client-next/proxy.ts, lib/i18n.ts)

English pages live under `/en` and render from the same routes; `proxy.ts` sets `x-aihot-locale` and the `aihot-lang` cookie. When adding or editing a page:

- Visible text goes through `t()` (shared strings in `lib/i18n.ts`) or `tr('中文', 'English')`; server components get them from `getT()`, client components from `useLocale()`. Internal links go through `href()` / `lh()` so English stays English.
- Page metadata uses `metaFor` / `bilingualMeta` (`lib/page-meta.ts`) for per-language canonical and hreflang. Keep `verification` in the root layout's metadata (it is now built by `generateMetadata`).
- English item text comes from `server/src/hotspots/translate-en.job.ts` (`titleEn`, `summaryEn`; 20 items per call, agreed with the owner on 2026-12-01). It is reader-facing text: keep `UNTRUSTED_NOTE` and `ANTI_HALLUCINATION_RULES` in its prompt and the English guards (`unsupportedTermsEn`, `unsupportedYears`, `groundSummaryEn`) on its output. `unsupportedTermsEn` deliberately skips plain capitalized words (place names, title case) and checks digits, all-caps / mixed-case names and variant words; a live run rejected most good translations when it checked every capitalized word. Render with `localTitle()` / `localSummary()` (`client-next/lib/utils.ts`) and `<ItemTitle>`; English pages without `summaryEn` show no summary. English item and story pages are indexable only with an English summary; an English digest page is indexable only when it shows the English edition.
- English digest (`DailyDigest.dataEn`, `server/src/utils/digest-en.ts`, `DigestService.translateRecentEn` hourly at :45): today's and yesterday's issues only, about 2 calls per issue (60 lines per call), agreed with the owner on 2026-12-02; don't widen the window or backfill without asking. Each line goes through the English guards against the Chinese text plus the linked reports; a line that fails falls back to the report's own English (`titleEn` / English original title / `summaryEn`) or is dropped, never left in Chinese. 快讯 and rule-based (fallback) digests are built from report titles with no call. `dataEn.fromGeneratedAt` must equal `data.generatedAt` (`freshDigestEn`); a regenerate clears it. Chinese company names for English prompts come from `CHINESE_NAMES_EN` (`writing-rules.ts`); add a name there and to `ALIASES` together. Render with `digestFor()` (`client-next/lib/utils.ts`).
- Merged events: `ClusterAlias` (fromKey → toKey) keeps `/story/<old key>` working; `getStory` follows it and the page 308s. Anything that rewrites `Hotspot.clusterKey` must write an alias for every key it removes.
- New topics need an English name in `lib/topics-en.ts`; new Chinese-named sources an English name in `EN_LABELS` (`lib/sourceMeta.tsx`, pass `locale` to `getSourceLabel`). New changelog entries get an `en` block. Chinese-only content (older digests, story overview, recommend reason, entity profiles) is hidden, labelled "in Chinese" or folded away on English pages, never shown as if it were English.
- `proxy.ts`'s matcher must keep excluding `/api`, files with an extension (Baidu verification file, `llms.txt`, `skill.md`) and OG images.

## Article fetching (server/src/services/article-fetch.service.ts)

Thin feed items (< 300 chars) get their article fetched before scoring. Feed URLs are attacker-controlled, so keep both guards when touching it: `safeLookup` refuses private/metadata addresses on every connection, and `isSafeRedirect` covers redirects to IP literals (Node skips DNS for those). `198.18.0.0/15` is deliberately allowed because local Clash TUN answers DNS from it. Fetched text is for the model only: don't store it in `Hotspot.content` or show it on the site.

## Scheduled jobs

Put `@Cron` directly above the method it should run, with nothing in between. A helper inserted between the decorator and `scheduledDigest` once took the cron, so the daily digest silently stopped. `server/src/__tests__/digestSchedule.test.ts` checks the digest crons; do the same for new ones. Model calls in jobs go through `AiService` (queue + 429 retries), never a raw client.

## Accounts and admin

Readers sign up with email + password (`server/src/auth/`: scrypt hashes, sessions as an HttpOnly SameSite=Lax cookie holding a random token whose SHA-256 is stored, per-email and per-IP attempt limits). The admin is the account whose email equals `ADMIN_EMAIL`; there is no role column. Email ownership isn't verified (no outgoing mail yet), so registering `ADMIN_EMAIL` requires `ADMIN_TOKEN` once; keep that check.

Every route that writes data or spends model/API quota must carry `@UseGuards(AdminGuard)` (`server/src/auth/admin.guard.ts`): it accepts the admin's session, or the `x-admin-token` header for scripts, and refuses cookie-authenticated writes whose Origin isn't this site. Neither configured means closed to everyone. On the frontend, admin-only controls render only when `useIsAdmin()` (`client-next/lib/admin.ts`, from the session in `lib/auth.ts`) is true; the cookie travels with same-origin requests, so `services/api.ts` adds nothing. `/admin` is not a secret: its data comes from guarded endpoints.

## Agent skill

`client-next/app/skill.md/route.ts` serves the installable SKILL.md that agents read. When an API endpoint or field it describes changes, update that file (and bump `SKILL_VERSION`), `client-next/public/llms.txt`, and the API table in `components/agent/AgentView.tsx` together.
