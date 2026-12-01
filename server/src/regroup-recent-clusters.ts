/**
 * Regroup recent events: merge clusters that the old matching left apart.
 *
 * Before v0.9 a new item was compared with existing events by its *original*
 * title (English vs Chinese never matched), only against events created in the
 * last 24h, and never against items in the same scoring batch. Most reports of
 * one event therefore became events of their own, and the 热点榜 (which needs
 * two independent sources per event) stayed nearly empty. New items now match
 * correctly (utils/authority.ts resolveClusterKey); this script fixes the
 * events already stored, using the same rules, so the board fills up at once
 * instead of over the next 48 hours.
 *
 * By default no model calls: it compares the stored Chinese titles (and event
 * slugs where a row has one). Rows stored before scoring returned a slug have
 * none, and titles alone join few reports; `--event-keys` first labels those
 * rows in batches of EVENT_KEY_BATCH headlines per call (about 7 calls for two
 * days of items) and, with --apply, stores the slugs. Each cluster is compared, oldest first, with the clusters
 * before it; a match moves all its items into the earlier cluster, and the
 * most authoritative item of the merged event becomes its main.
 *
 * Every merged-away key gets a ClusterAlias row, so /story/<old key> (possibly
 * indexed, it was in the sitemap if it had two sources) keeps working: the
 * story API follows the alias and the page redirects permanently.
 *
 * Usage (in server/; in the production container use `node dist/regroup-recent-clusters.js`):
 *   npx ts-node src/regroup-recent-clusters.ts               # dry run, last 72h
 *   npx ts-node src/regroup-recent-clusters.ts --hours 96    # wider window
 *   npx ts-node src/regroup-recent-clusters.ts --event-keys  # + model-labelled slugs (dry run)
 *   npx ts-node src/regroup-recent-clusters.ts --event-keys --apply
 */
import 'reflect-metadata';
import dotenv from 'dotenv';
dotenv.config();

import { PrismaClient } from '@prisma/client';
import { getAuthorityScore, resolveClusterKey, type ClusterClaim } from './utils/authority';
import { eventKeyWords, isRoundupTitle, matchTokens } from './utils/title-cluster';
import type { SourceTier } from './rss-feeds/feeds.config';
import { AiService } from './services/ai.service';
import { buildEventKeyMessages, EVENT_KEY_BATCH, parseEventKeys } from './utils/event-key-backfill';

const prisma = new PrismaClient();

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const EVENT_KEYS = args.includes('--event-keys');
const hoursArg = args.indexOf('--hours');
const HOURS = hoursArg >= 0 ? Math.max(1, Number(args[hoursArg + 1]) || 72) : 72;

type Row = {
  id: string;
  title: string;
  titleZh: string | null;
  eventKey: string | null;
  clusterKey: string | null;
  isClusterMain: boolean;
  source: string;
  sourceTier: string | null;
  publishedAt: Date | null;
  createdAt: Date;
};

const time = (r: Row) => (r.publishedAt ?? r.createdAt).getTime();
const authority = (r: Row) => getAuthorityScore(r.source, r.sourceTier as SourceTier | null);
const label = (r: Row) => `[${r.source}] ${(r.titleZh || r.title).slice(0, 60)}`;

async function main() {
  const since = new Date(Date.now() - HOURS * 3600_000);
  const rows: Row[] = await prisma.hotspot.findMany({
    where: {
      clusterKey: { not: null },
      OR: [{ publishedAt: { gte: since } }, { AND: [{ publishedAt: null }, { createdAt: { gte: since } }] }],
    },
    select: {
      id: true, title: true, titleZh: true, eventKey: true, clusterKey: true, isClusterMain: true,
      source: true, sourceTier: true, publishedAt: true, createdAt: true,
    },
  });
  console.log(`🔍 ${rows.length} items with a cluster in the last ${HOURS}h`);

  if (EVENT_KEYS) {
    const missing = rows.filter((r) => !r.eventKey).sort((a, b) => time(a) - time(b));
    const ai = new AiService();
    let labelled = 0;
    for (let i = 0; i < missing.length; i += EVENT_KEY_BATCH) {
      const batch = missing.slice(i, i + EVENT_KEY_BATCH);
      try {
        const raw = await ai.callRaw(buildEventKeyMessages(batch.map((r) => r.titleZh || r.title)), 2000, 'eventKeyBackfill');
        const keys = parseEventKeys(ai.cleanModelResponse(raw), batch.length);
        batch.forEach((r, j) => {
          if (keys[j]) {
            r.eventKey = keys[j]!;
            labelled++;
          }
        });
      } catch (err) {
        console.warn(`   batch ${i / EVENT_KEY_BATCH + 1} failed: ${err instanceof Error ? err.message : err}`);
      }
    }
    console.log(`🏷  ${labelled}/${missing.length} rows got an event slug`);
    if (APPLY) {
      const withKey = missing.filter((r) => r.eventKey);
      for (let i = 0; i < withKey.length; i += 100) {
        await prisma.$transaction(withKey.slice(i, i + 100).map((r) =>
          prisma.hotspot.update({ where: { id: r.id }, data: { eventKey: r.eventKey } })));
      }
    }
  }

  const byCluster = new Map<string, Row[]>();
  for (const r of rows) {
    const list = byCluster.get(r.clusterKey!) ?? [];
    list.push(r);
    byCluster.set(r.clusterKey!, list);
  }

  // Oldest event first, so later reports fold into the event that started the story.
  const clusters = [...byCluster.entries()]
    .map(([key, items]) => ({
      key,
      items,
      rep: items.find((i) => i.isClusterMain) ?? items.reduce((a, b) => (authority(b) > authority(a) ? b : a)),
      first: Math.min(...items.map(time)),
    }))
    .sort((a, b) => a.first - b.first);

  const claims = new Map<string, ClusterClaim>();
  const mergedInto = new Map<string, string>(); // cluster → surviving cluster
  for (const c of clusters) {
    const tokens = matchTokens(c.rep.title, c.rep.titleZh);
    const words = eventKeyWords(c.rep.eventKey);
    const roundup = isRoundupTitle(`${c.rep.title} ${c.rep.titleZh ?? ''}`);
    const target = resolveClusterKey(tokens, c.key, claims, { eventWords: words, source: c.rep.source, roundup });
    if (target !== c.key) {
      mergedInto.set(c.key, target);
    } else {
      claims.set(c.key, { authority: authority(c.rep), tokens, eventWords: words, source: c.rep.source, roundup });
    }
  }

  const groups = new Map<string, Row[]>();
  for (const c of clusters) {
    const root = mergedInto.get(c.key) ?? c.key;
    groups.set(root, [...(groups.get(root) ?? []), ...c.items]);
  }

  let moved = 0;
  let mergedEvents = 0;
  const updates: Array<{ id: string; clusterKey: string; isClusterMain: boolean }> = [];
  for (const [root, items] of groups) {
    const absorbed = [...mergedInto.entries()].filter(([, to]) => to === root).map(([from]) => from);
    if (absorbed.length === 0) continue;
    mergedEvents++;
    const main = items.reduce((a, b) =>
      authority(b) > authority(a) || (authority(b) === authority(a) && time(b) < time(a)) ? b : a);
    console.log(`\n🧩 ${root} ← ${absorbed.join(', ')}  (${new Set(items.map((i) => i.source)).size} sources)`);
    for (const it of items.sort((a, b) => time(a) - time(b))) {
      console.log(`   ${it.id === main.id ? '★' : ' '} ${label(it)}`);
      const isClusterMain = it.id === main.id;
      if (it.clusterKey !== root || it.isClusterMain !== isClusterMain) {
        updates.push({ id: it.id, clusterKey: root, isClusterMain });
        if (it.clusterKey !== root) moved++;
      }
    }
  }

  console.log(`\n📈 ${mergedEvents} events gain reports; ${moved} items move, ${updates.length} rows change`);
  if (!APPLY) {
    console.log('Dry run. Re-run with --apply to write.');
    return;
  }
  // Aliases first: if the run stops halfway, no old address is left without a target.
  const aliases = [...mergedInto.entries()];
  for (let i = 0; i < aliases.length; i += 100) {
    await prisma.$transaction(
      aliases.slice(i, i + 100).flatMap(([fromKey, toKey]) => [
        prisma.clusterAlias.upsert({ where: { fromKey }, create: { fromKey, toKey }, update: { toKey } }),
        // Earlier merges into this key now point straight at the survivor.
        prisma.clusterAlias.updateMany({ where: { toKey: fromKey }, data: { toKey } }),
      ]),
    );
  }
  for (let i = 0; i < updates.length; i += 100) {
    await prisma.$transaction(
      updates.slice(i, i + 100).map((u) =>
        prisma.hotspot.update({ where: { id: u.id }, data: { clusterKey: u.clusterKey, isClusterMain: u.isClusterMain } })),
    );
  }
  console.log(`✅ Written. ${aliases.length} old story addresses now redirect.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
