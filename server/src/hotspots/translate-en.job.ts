import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../services/ai.service';
import { TRANSLATE_EN_BATCH, buildTranslateEnMessages, parseTranslationsEn, translationEnNeeds } from '../utils/translate-en';
import { RSS_FEEDS } from '../rss-feeds/feeds.config';

const FEED_NAME = new Map(RSS_FEEDS.map((f) => [`rss_${f.category}`, f.name]));

/** Only recent items: older ones have left the homepage and feeds. */
const WINDOW_MS = 72 * 3600_000;
const SCAN_LIMIT = 600;
/** Attempts per item per process, and the wait before the second one. */
const MAX_ATTEMPTS = 2;
const RETRY_AFTER_MS = 3 * 3600_000;

/**
 * English titles and summaries for the English site (/en). Runs at :25 and
 * :55, after the Chinese translation job (:20/:50) so items have their
 * Chinese text first, and spends at most TRANSLATE_EN_PER_RUN / 20 model
 * calls a run (default 1). New items need roughly 4–5 calls a day;
 * TRANSLATE_EN_PER_RUN=0 turns it off and the English site falls back to
 * original titles.
 *
 * Picks (isCurated) go first: they are what the English homepage shows. An
 * item whose output failed the guards gets one more try after
 * RETRY_AFTER_MS (a second attempt usually comes back clean), then is left
 * with its original title; it isn't retried every half hour.
 */
@Injectable()
export class TranslateEnJob {
  private readonly logger = new Logger(TranslateEnJob.name);
  private readonly perRun = Math.max(0, Number(process.env.TRANSLATE_EN_PER_RUN ?? TRANSLATE_EN_BATCH) || 0);
  /** id → attempts so far and when the last one was made. */
  private readonly tried = new Map<string, { count: number; at: number }>();

  private due(id: string, now: number): boolean {
    const t = this.tried.get(id);
    return !t || (t.count < MAX_ATTEMPTS && now - t.at >= RETRY_AFTER_MS);
  }
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
  ) {}

  @Cron('0 25,55 * * * *')
  async run(): Promise<void> {
    if (this.perRun === 0 || !process.env.OPENAI_API_KEY || this.running) return;
    this.running = true;
    try {
      const rows = await this.prisma.hotspot.findMany({
        where: {
          createdAt: { gte: new Date(Date.now() - WINDOW_MS) },
          qualityScore: { gt: 0 },
          isClusterMain: true,
          OR: [{ titleEn: null }, { summaryEn: null }],
        },
        orderBy: [{ isCurated: 'desc' }, { createdAt: 'desc' }],
        take: SCAN_LIMIT,
        select: {
          id: true, title: true, titleZh: true, summary: true, content: true, source: true, authorName: true,
          titleEn: true, summaryEn: true,
        },
      });
      const now = Date.now();
      const todo = rows
        .filter((h) => this.due(h.id, now) && Object.values(translationEnNeeds(h)).some(Boolean))
        .slice(0, this.perRun)
        .map((h) => ({ ...h, authorName: h.authorName || FEED_NAME.get(h.source) || null }));
      if (todo.length === 0) return;

      let written = 0;
      for (let i = 0; i < todo.length; i += TRANSLATE_EN_BATCH) {
        const batch = todo.slice(i, i + TRANSLATE_EN_BATCH);
        const before = new Map(batch.map((h) => [h.id, this.tried.get(h.id)]));
        batch.forEach((h) => this.tried.set(h.id, { count: (this.tried.get(h.id)?.count ?? 0) + 1, at: Date.now() }));
        let raw: string;
        try {
          raw = this.ai.cleanModelResponse(await this.ai.callRaw(buildTranslateEnMessages(batch), 3500, 'translateEn'));
        } catch (err) {
          // Provider error, not a bad translation: the attempt doesn't count.
          batch.forEach((h) => {
            const prev = before.get(h.id);
            if (prev) this.tried.set(h.id, prev);
            else this.tried.delete(h.id);
          });
          this.logger.warn(`TranslateEn: call failed: ${err instanceof Error ? err.message : err}`);
          continue;
        }
        for (const [id, data] of parseTranslationsEn(raw, batch)) {
          await this.prisma.hotspot.update({ where: { id }, data });
          written++;
        }
      }
      this.logger.log(`TranslateEn: ${written}/${todo.length} item(s) now have English`);
    } catch (err) {
      this.logger.warn(`TranslateEn run failed: ${err instanceof Error ? err.message : err}`);
    } finally {
      this.running = false;
    }
  }
}
