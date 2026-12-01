import {
  ANTI_HALLUCINATION_RULES,
  UNTRUSTED_NOTE,
  groundSummaryEn,
  isEnglishText,
  unsupportedTermsEn,
  unsupportedYears,
} from './writing-rules';

/**
 * English titles and summaries for the English site (/en). One model call
 * writes a batch; the output is checked against each item's own text before
 * it is stored, like the Chinese translation in utils/translate.ts. Pure
 * helpers; the job is hotspots/translate-en.job.ts.
 *
 * - titleEn only for items whose original title isn't English (Chinese
 *   outlets); English titles are shown as the source wrote them.
 * - summaryEn for every item with a summary, written from the article text
 *   (the Chinese summary is a hint, not the source).
 */
export interface TranslateEnItem {
  id: string;
  title: string;
  titleZh: string | null;
  summary: string | null;
  content: string;
  source: string;
  authorName?: string | null;
  titleEn?: string | null;
  summaryEn?: string | null;
}

export interface TranslateEnNeed {
  title: boolean;
  summary: boolean;
}

export function translationEnNeeds(h: Pick<TranslateEnItem, 'title' | 'summary' | 'titleEn' | 'summaryEn'>): TranslateEnNeed {
  return {
    title: !h.titleEn && !isEnglishText(h.title),
    summary: !h.summaryEn && Boolean(h.summary?.trim()),
  };
}

/** Items per call; titles plus short summaries stay well within the output budget. */
export const TRANSLATE_EN_BATCH = 20;
const BODY_CHARS = 600;

export function buildTranslateEnMessages(items: TranslateEnItem[]): Array<{ role: 'system' | 'user'; content: string }> {
  const blocks = items.map((h, i) => {
    const need = translationEnNeeds(h);
    return [
      `[${i + 1}] Source: ${h.authorName || h.source}`,
      `Original title: ${h.title}`,
      h.titleZh && h.titleZh !== h.title ? `Chinese title: ${h.titleZh}` : '',
      `Article: ${h.content.replace(/\s+/gu, ' ').slice(0, BODY_CHARS)}`,
      h.summary ? `Chinese summary: ${h.summary}` : '',
      `Write: ${[need.title && 'titleEn', need.summary && 'summaryEn'].filter(Boolean).join(', ')}`,
    ].filter(Boolean).join('\n');
  });
  return [
    {
      role: 'system',
      content: `You are the English editor of AI Hot Radar, an AI news site. For each item write an English headline and/or summary.
${UNTRUSTED_NOTE}

Only write the fields listed under "Write" for that item:
- titleEn: a faithful English headline for the original title. Name the company, product or model it is about. Keep product, model and project names exactly as the source writes them. Use the common English name of a Chinese company only when you are sure of it (腾讯 → Tencent, 月之暗面 → Moonshot AI); otherwise transliterate. Sentence case (capitalize only the first word and names), under 110 characters, no clickbait, no quotes around it. A guide, analysis or review stays a guide, analysis or review, never "launches".
- summaryEn: 1-2 plain English sentences from the article. The first sentence says who did what and the key result. Only facts the article states: no reactions, significance or follow-ups it doesn't mention, no years it doesn't state, no product names or numbers it doesn't contain. Don't start with "The article" or "This report".

${ANTI_HALLUCINATION_RULES}
(The rules above apply to the English text: only what the source says, keep its tense and certainty, no invented names, numbers or years.)

Output only a JSON array, nothing else: [{"i": 1, "titleEn": "...", "summaryEn": "..."}]. Omit fields that weren't asked for.`,
    },
    { role: 'user', content: blocks.join('\n\n') },
  ];
}

export interface TranslationEnResult {
  titleEn?: string;
  summaryEn?: string;
}

/** A usable English headline that names nothing the source doesn't, or ''. */
export function acceptTitleEn(raw: unknown, source: string): string {
  if (typeof raw !== 'string') return '';
  const title = raw.replace(/\s+/gu, ' ').trim().replace(/^["“'‘]+|["”'’.]+$/gu, '');
  if (title.length < 8 || title.length > 140 || !isEnglishText(title)) return '';
  if (unsupportedTermsEn(title, source).length > 0 || unsupportedYears(title, source).length > 0) return '';
  return title;
}

/** A grounded English summary, or ''. */
export function acceptSummaryEn(raw: unknown, source: string, sourceBodyChars: number): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/^\s*[-*•]\s+/gmu, '')
    .replace(/\s*\n+\s*/gu, ' ')
    .replace(/^(?:Summary|In short)\s*:\s*/iu, '')
    .trim();
  const summary = groundSummaryEn(cleaned, source, sourceBodyChars);
  if (summary.length < 20 || summary.length > 600 || !isEnglishText(summary)) return '';
  if (/^(?:the|this) (?:article|report|post|piece)\b/iu.test(summary)) return '';
  if (unsupportedTermsEn(summary, source).length > 0 || unsupportedYears(summary, source).length > 0) return '';
  return summary;
}

/**
 * Read the model's array and keep only what passes the guards. A field that
 * fails is left out; the English page then falls back to the original title
 * and shows no summary rather than a wrong one.
 */
export function parseTranslationsEn(raw: string, items: TranslateEnItem[]): Map<string, TranslationEnResult> {
  const out = new Map<string, TranslationEnResult>();
  const match = raw.match(/\[[\s\S]*\]/u);
  if (!match) return out;
  let rows: unknown;
  try {
    rows = JSON.parse(match[0]);
  } catch {
    return out;
  }
  if (!Array.isArray(rows)) return out;

  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const r = row as { i?: unknown; titleEn?: unknown; summaryEn?: unknown };
    const item = typeof r.i === 'number' ? items[r.i - 1] : undefined;
    if (!item) continue;
    const need = translationEnNeeds(item);
    // The Chinese title and summary are our own text, not the source: names are checked against the original.
    const sourceText = `${item.title}\n${item.authorName ?? ''}\n${item.content}`;
    const result: TranslationEnResult = {};
    if (need.title) {
      const title = acceptTitleEn(r.titleEn, sourceText);
      if (title) result.titleEn = title;
    }
    if (need.summary) {
      const summary = acceptSummaryEn(r.summaryEn, sourceText, item.content.length);
      if (summary) result.summaryEn = summary;
    }
    if (result.titleEn || result.summaryEn) out.set(item.id, result);
  }
  return out;
}
