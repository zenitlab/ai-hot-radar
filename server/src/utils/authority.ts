import type { SourceTier } from '../rss-feeds/feeds.config';
import {
  jaccardSimilarity,
  overlapCoefficient,
  TITLE_SIM_THRESHOLD,
  TITLE_OVERLAP_THRESHOLD,
  MIN_TOKENS_FOR_FUZZY,
  EVENT_WORDS_THRESHOLD,
  EVENT_MIN_SHARED,
  EVENT_TITLE_OVERLAP,
  NEAR_DUPLICATE_THRESHOLD,
} from './title-cluster';

/**
 * Compute an authority score for a hotspot's source. Higher = more authoritative.
 *
 * Used for cluster main selection: when multiple sources cover the same event,
 * the main item should be the most authoritative one (e.g. OpenAI Blog beats V2EX repost).
 */
export function getAuthorityScore(source: string, sourceTier: SourceTier | null | undefined): number {
  const tierScore = sourceTier === 'T1' ? 1000 : sourceTier === 'T1.5' ? 500 : 100;

  let sourceBonus = 0;
  if (source.startsWith('rss_')) {
    const cat = source.slice(4);
    const officialLabs = new Set([
      'openai', 'anthropic', 'google_ai', 'deepmind', 'hugging_face', 'microsoft_ai',
      'mit_tech', 'arxiv_ai', 'arxiv_lg', 'arxiv_cl', 'arxiv_cv',
    ]);
    sourceBonus = officialLabs.has(cat) ? 100 : 50;
  } else if (source.startsWith('twitter_')) {
    // X account-sourced items (e.g. twitter_openai). More authoritative than generic
    // keyword-search twitter results because these are direct subscriptions.
    sourceBonus = 80;
  } else if (source === 'twitter') {
    sourceBonus = 30;
  } else if (source === 'hackernews') {
    sourceBonus = 20;
  } else if (source === 'bing') {
    sourceBonus = 10;
  } else {
    // sogou / bilibili / weibo — search/community, lowest
    sourceBonus = 5;
  }

  return tierScore + sourceBonus;
}

export type ClusterClaim = {
  /** ID of the current main hotspot for this cluster, if it has been persisted. */
  hotspotId?: string;
  authority: number;
  /** Token set of the cluster main's title (Chinese title when present), used for fuzzy (方案2) matching. */
  tokens?: string[];
  /** Words of the main's model-written event slug (see eventKeyWords). */
  eventWords?: string[];
  /** Source of the main; same-source matches need a near-copy headline. */
  source?: string;
  /** The main is a roundup (isRoundupTitle): it neither joins nor absorbs events. */
  roundup?: boolean;
};

/**
 * Sources whose items come from many independent people (as in
 * event-heat.ts participantOf), plus search results from many sites: the
 * same-source rule doesn't apply to them.
 */
const MULTI_AUTHOR_SOURCES = new Set(['hackernews', 'bilibili', 'twitter', 'bing', 'sogou', 'weibo']);

/** What is known about the item being placed, beyond its title tokens. */
export type MatchHints = { eventWords?: string[]; source?: string; roundup?: boolean };

/**
 * 方案2: resolve which cluster a new item belongs to.
 *
 * 1. Exact key already claimed → join it (方案1 token-set hash already matched).
 * 2. Otherwise compare the item's title tokens against every claimed cluster's
 *    tokens; if the best Jaccard similarity clears TITLE_SIM_THRESHOLD, join that
 *    cluster — this merges reworded headlines of the same event that didn't hash
 *    identically.
 * 3. Or: the model-written event slugs mostly agree and the titles overlap
 *    somewhat (EVENT_* constants in title-cluster.ts). This is what joins an
 *    English and a Chinese report, or two headlines worded differently.
 * 4. No match → keep the item's own key (it starts a new cluster).
 *
 * Conservative by design: short titles skip fuzzy matching, and similarity must
 * strictly exceed the threshold, so distinct events are not wrongly merged.
 */
export function resolveClusterKey(
  tokens: string[],
  exactKey: string,
  claims: Map<string, ClusterClaim>,
  hints: MatchHints = {},
): string {
  if (claims.has(exactKey)) return exactKey;
  if (hints.roundup) return exactKey;
  const eventWords = hints.eventWords ?? [];

  // Two measures on the title (Jaccard for similar-length titles, overlap
  // coefficient for a short headline contained in a longer rewrite) plus the
  // event-slug route, each ranked by how far it clears its own bar so the
  // scales are comparable.
  let bestKey = exactKey;
  let bestMargin = 0;
  for (const [key, claim] of claims) {
    if (claim.roundup) continue;
    const ct = claim.tokens ?? [];
    const fuzzyOk = tokens.length >= MIN_TOKENS_FOR_FUZZY && ct.length >= MIN_TOKENS_FOR_FUZZY;
    if (!fuzzyOk) continue;
    const jaccard = jaccardSimilarity(tokens, ct);

    // One outlet's own items (a tutorial series, two models on one platform)
    // share their template wording; only a near-copy is the same event.
    if (hints.source && claim.source && hints.source === claim.source && !MULTI_AUTHOR_SOURCES.has(hints.source)) {
      const margin = jaccard - NEAR_DUPLICATE_THRESHOLD + 1e-9;
      if (margin > bestMargin) {
        bestMargin = margin;
        bestKey = key;
      }
      continue;
    }

    const overlap = overlapCoefficient(tokens, ct);
    let margin = Math.max(jaccard - TITLE_SIM_THRESHOLD, overlap - TITLE_OVERLAP_THRESHOLD);

    const cw = claim.eventWords ?? [];
    if (eventWords.length > 0 && cw.length > 0 && overlap >= EVENT_TITLE_OVERLAP) {
      const shared = eventWords.filter((w) => cw.includes(w)).length;
      if (shared >= EVENT_MIN_SHARED) {
        margin = Math.max(margin, jaccardSimilarity(eventWords, cw) - EVENT_WORDS_THRESHOLD + 1e-9);
      }
    }

    if (margin > bestMargin) {
      bestMargin = margin;
      bestKey = key;
    }
  }
  return bestKey;
}

/**
 * Resolve a whole scoring batch. Items are matched one after another and each
 * new event an earlier item starts is visible to the later ones, so two
 * reports of one event that arrive in the same batch (two feeds publishing the
 * same press release) join one cluster. Items that won't be stored
 * (`passes: false`) are resolved but start nothing. `claims` is not modified;
 * the caller records real mains once they are persisted.
 */
export function resolveBatchKeys(
  items: Array<{ tokens: string[]; eventWords: string[]; baseKey: string; passes: boolean; source?: string; roundup?: boolean }>,
  claims: Map<string, ClusterClaim>,
): string[] {
  const view = new Map(claims);
  return items.map((it) => {
    const key = resolveClusterKey(it.tokens, it.baseKey, view, it);
    if (it.passes && !view.has(key)) {
      view.set(key, { authority: -Infinity, tokens: it.tokens, eventWords: it.eventWords, source: it.source, roundup: it.roundup });
    }
    return key;
  });
}

/**
 * For a batch of items, decide which cluster gets a new main and which old main needs demotion.
 * Returns:
 *   - mainIdx: Map<clusterKey, idx> — the winning index per cluster within this batch (only items that pass filter)
 *   - demotions: Set<oldHotspotId> — IDs of existing mains that lost to a batch winner
 */
export function planClusterMains(
  itemCount: number,
  getItem: (idx: number) => { clusterKey: string; authority: number; passes: boolean },
  existingClaims: Map<string, ClusterClaim>,
): { mainIdx: Map<string, number>; demotions: Set<string> } {
  const mainIdx = new Map<string, number>();
  const demotions = new Set<string>();

  for (let i = 0; i < itemCount; i++) {
    const it = getItem(i);
    if (!it.passes) continue;

    const existing = existingClaims.get(it.clusterKey);
    const currentWinner = mainIdx.get(it.clusterKey);

    // Compare against existing DB main first
    if (existing && it.authority <= existing.authority) continue;

    // Compare against batch-internal winner
    if (currentWinner !== undefined) {
      const winnerAuth = getItem(currentWinner).authority;
      if (it.authority <= winnerAuth) continue;
    }

    mainIdx.set(it.clusterKey, i);
  }

  // Compute demotions: any cluster where batch winner beats existing main
  for (const [ck, idx] of mainIdx.entries()) {
    const existing = existingClaims.get(ck);
    const auth = getItem(idx).authority;
    if (existing?.hotspotId && auth > existing.authority) {
      demotions.add(existing.hotspotId);
    }
  }

  return { mainIdx, demotions };
}

