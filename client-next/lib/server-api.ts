/**
 * Server-side data fetching for SSR pages.
 *
 * SERVER ONLY — do not import from a `'use client'` module. Client code must
 * keep using `services/api.ts`, whose relative `/api` paths rely on the
 * rewrites in `next.config.ts`. Server components have no origin, so they
 * need an absolute URL, which is why this file exists separately.
 *
 * Why the fallback chain: `NEXT_PUBLIC_API_URL` is only set at runtime in
 * docker-compose (not as a build arg), so during `next build` it is undefined.
 * Pages using this helper must therefore opt out of build-time prerendering
 * with `export const dynamic = 'force-dynamic'`.
 */

import type { DigestData, Hotspot } from '../types';
import type { TrendingEvent } from '../services/api';

const API_ORIGIN =
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:3001';

const TIMEOUT_MS = 5000;

/** Shape of `GET /api/curated` — an object, not a bare array. */
export interface CuratedResponse {
  period: 'today' | 'week';
  total: number;
  limit: number;
  offset: number;
  items: Hotspot[];
}

/** Shape of `GET /api/hotspots` — `{ data, pagination }`, not `{ items, total }`. */
export interface HotspotsResponse {
  data: Hotspot[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** One entry of `GET /api/digest/recent`. */
export interface DigestSummary {
  date: string;
  summary: string;
  /** Summary of the English edition; '' when it has none. */
  summaryEn?: string;
  createdAt: string;
}

/** Shape of `GET /api/digest/:date`. The API returns `null` when absent. */
export interface DigestRecord {
  date: string;
  data: DigestData;
  /** English edition; null until translated (recent issues only). */
  dataEn?: DigestData | null;
  createdAt: string;
}

/**
 * Shared fetch wrapper. Never throws — callers get `null` and decide the
 * fallback, so a backend outage degrades to an empty page rather than a 500.
 */
async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_ORIGIN}${path}`, {
      // Paired with `dynamic = 'force-dynamic'`: fetch fresh on every request.
      // Note Next 16 no longer caches fetch by default, so this is explicit
      // rather than load-bearing.
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      console.error(`[server-api] ${path} returned HTTP ${res.status}`);
      return null;
    }

    // A 200 with an *empty* body is how the backend says "no such record":
    // Nest serialises a `null` return as zero bytes, not the literal `null`.
    // `res.json()` throws on empty input, so read text and guard first.
    const text = await res.text();
    if (!text.trim()) return null;

    return JSON.parse(text) as T;
  } catch (err) {
    // Covers connection refused (backend down), DNS failure, and timeout.
    console.error(`[server-api] failed to fetch ${path}:`, err);
    return null;
  }
}

const EMPTY: CuratedResponse = {
  period: 'today',
  total: 0,
  limit: 0,
  offset: 0,
  items: [],
};

const EMPTY_HOTSPOTS: HotspotsResponse = {
  data: [],
  pagination: { page: 1, limit: 0, total: 0, totalPages: 1 },
};

/**
 * Fetch curated hotspots for the default view (no category/region/search).
 *
 * Never throws: on any failure it returns an empty result so the page still
 * renders and the client-side effect in CuratedView can take over. Returning
 * empty is preferable to a 500 — the shell, metadata, and JSON-LD still reach
 * the crawler even when the backend is down.
 */
export async function fetchCuratedSSR(
  period: 'today' | 'week' = 'today',
  limit = 50,
): Promise<CuratedResponse> {
  const params = new URLSearchParams({
    period,
    limit: String(limit),
    offset: '0',
  });

  const data = await getJson<CuratedResponse>(`/api/curated?${params}`);
  if (!data) return EMPTY;

  return {
    ...EMPTY,
    ...data,
    items: Array.isArray(data.items) ? data.items : [],
  };
}

/**
 * Fetch the default hotspot feed (page 1, no filters) for the initial HTML.
 *
 * Only the list is prefetched. Keywords and the WebSocket subscription stay
 * client-side — they drive live updates, which crawlers never see anyway.
 */
export async function fetchHotspotsSSR(limit = 20): Promise<HotspotsResponse> {
  const params = new URLSearchParams({ limit: String(limit), page: '1' });

  const data = await getJson<HotspotsResponse>(`/api/hotspots?${params}`);
  if (!data) return EMPTY_HOTSPOTS;

  return {
    data: Array.isArray(data.data) ? data.data : [],
    pagination: data.pagination ?? EMPTY_HOTSPOTS.pagination,
  };
}

/**
 * Fetch one day's digest. Returns `null` when that date has no digest yet —
 * the backend answers 200 with an *empty* body rather than a 404 (see the
 * empty-text guard in `getJson`), and callers use `null` to render the empty
 * state (or trigger `notFound()`).
 */
export async function fetchDigestSSR(date: string): Promise<DigestRecord | null> {
  return getJson<DigestRecord>(`/api/digest/${date}`);
}

/**
 * Fetch the list of dates that have a digest, newest first.
 *
 * Used both for the sidebar and for `generateStaticParams` / `sitemap.ts`, so
 * it returns `[]` rather than `null` on failure — a build must not break just
 * because the backend is unreachable.
 */
export async function fetchRecentDigestsSSR(): Promise<DigestSummary[]> {
  const data = await getJson<DigestSummary[]>('/api/digest/recent');
  return Array.isArray(data) ? data : [];
}

/**
 * Fetch the "多源热议" events for the initial HTML, so crawlers see which
 * stories several sources are covering. Empty on any failure.
 */
export async function fetchTrendingSSR(limit = 5): Promise<TrendingEvent[]> {
  return (await fetchTrendingBoardSSR(limit)).events;
}

/** The 热点榜 page: events plus when the ranking was computed. */
export async function fetchTrendingBoardSSR(limit = 10): Promise<{ events: TrendingEvent[]; updatedAt: string | null }> {
  const data = await getJson<{ data: TrendingEvent[]; updatedAt?: string }>(`/api/hotspots/trending?limit=${limit}`);
  return { events: Array.isArray(data?.data) ? data.data : [], updatedAt: data?.updatedAt ?? null };
}

export type TopicGroup = 'company' | 'direction' | 'type';

/** One card on /topics. */
export interface TopicCard {
  slug: string;
  name: string;
  group: TopicGroup;
  description: string;
  count: number;
  latest: { id: string; title: string } | null;
}

/** Shape of `GET /api/topics`. */
export interface TopicsResponse {
  windowDays: number;
  groups: Array<{ group: TopicGroup; name: string; description: string; topics: TopicCard[] }>;
}

export type TopicItem = Pick<
  Hotspot,
  'id' | 'title' | 'titleZh' | 'titleEn' | 'summary' | 'summaryEn' | 'recommendReason' | 'tags' | 'category' | 'source' | 'sourceTier' | 'authorName' | 'qualityScore' | 'url' | 'publishedAt' | 'createdAt'
> & { clusterKey: string | null; otherSources: string[]; otherSourceCount: number };

/** Shape of `GET /api/topics/:slug`. */
export interface TopicResponse {
  topic: { slug: string; name: string; group: TopicGroup; description: string };
  windowDays: number;
  count: number;
  focus: Array<{ id: string; title: string; titleEn?: string; sourceCount: number; clusterKey: string | null }>;
  items: TopicItem[];
  pagination: { page: number; totalPages: number; pageSize: number };
  related: Array<{ slug: string; name: string }>;
}

export async function fetchTopicsSSR(): Promise<TopicsResponse | null> {
  return getJson<TopicsResponse>('/api/topics');
}

/** Topic page data; `null` when the topic doesn't exist or the backend is down. */
export async function fetchTopicSSR(slug: string, page = 1): Promise<TopicResponse | null> {
  return getJson<TopicResponse>(`/api/topics/${encodeURIComponent(slug)}?page=${page}`);
}

/** Topics with enough items to index, for the sitemap. */
export async function fetchTopicSlugsSSR(): Promise<Array<{ slug: string; lastUpdatedAt: string }>> {
  const data = await getJson<Array<{ slug: string; lastUpdatedAt: string }>>('/api/topics/indexable');
  return Array.isArray(data) ? data : [];
}

/** Shape of `GET /api/hotspots/story/:clusterKey` — every report on one event. */
/** 已确认 / 尚未确认 / 为什么重要, written with the event overview. */
export interface StoryPoints {
  confirmed: string[];
  unconfirmed: string[];
  why: string[];
}

export interface StoryResponse {
  clusterKey: string;
  main: Hotspot;
  /** Oldest first. `duplicateOf` is the id of an earlier report whose headline this one all but copies. */
  items: Array<Hotspot & { duplicateOf?: string | null }>;
  sourceCount: number;
  reportCount: number;
  officialCount: number;
  firstReportedAt: string;
  lastUpdatedAt: string;
  /** Event overview written from all reports; null until one exists. Paragraphs are separated by a blank line. */
  digest: { title: string | null; text: string; points?: StoryPoints | null; updatedAt: string } | null;
}

/** Event page data. `null` when the event doesn't exist or the backend is down. */
export async function fetchStorySSR(clusterKey: string): Promise<StoryResponse | null> {
  return getJson<StoryResponse>(`/api/hotspots/story/${encodeURIComponent(clusterKey)}`);
}

/** Recent multi-source events for the sitemap. */
export async function fetchStoryKeysSSR(): Promise<Array<{ clusterKey: string; lastUpdatedAt: string }>> {
  const data = await getJson<{ data: Array<{ clusterKey: string; lastUpdatedAt: string }> }>('/api/hotspots/stories');
  return Array.isArray(data?.data) ? data.data : [];
}

/** Shape of `GET /api/hotspots/item/:id`. */
export interface ItemDetailResponse {
  item: Hotspot;
  story: {
    clusterKey: string;
    sourceCount: number;
    others: Array<{ id: string; title: string; titleZh?: string | null; titleEn?: string | null; url: string; source: string; publishedAt: string | null; createdAt: string }>;
  } | null;
  digestDate: string | null;
  related: Array<{ id: string; title: string; titleZh?: string | null; titleEn?: string | null; source: string; qualityScore: number | null }>;
}

/** Item page data. `null` when missing or the backend is down. */
export async function fetchItemSSR(id: string): Promise<ItemDetailResponse | null> {
  return getJson<ItemDetailResponse>(`/api/hotspots/item/${encodeURIComponent(id)}`);
}

/** Curated item pages for the sitemap. */
export async function fetchItemIdsSSR(): Promise<Array<{ id: string; lastUpdatedAt: string }>> {
  const data = await getJson<{ data: Array<{ id: string; lastUpdatedAt: string }> }>('/api/hotspots/items');
  return Array.isArray(data?.data) ? data.data : [];
}
