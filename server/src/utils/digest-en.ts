import type { DigestData } from '../digest/digest.service';
import {
  ANTI_HALLUCINATION_RULES,
  CHINESE_NAMES_EN,
  UNTRUSTED_NOTE,
  isEnglishText,
  unsupportedTermsEn,
  unsupportedYears,
} from './writing-rules';

/**
 * English version of a daily digest, for /en/digest. Pure helpers; the job is
 * DigestService.translateRecentEn.
 *
 * The Chinese digest is split into numbered segments (one per text field), the
 * model translates them in chunks of DIGEST_EN_CHUNK, and every answer is
 * checked against the Chinese text plus the reports it links to before it is
 * used. What fails falls back to text we already have in English (the
 * report's titleEn / English original title / summaryEn) or is left out, so
 * the English digest never shows Chinese and never names what the reports
 * don't. 快讯 (briefs) and a rule-based (fallback) digest take no model call:
 * they are built from the reports' English titles.
 */

/** English digest as stored in DailyDigest.dataEn. */
export interface DigestDataEn extends DigestData {
  /** `generatedAt` of the Chinese digest this was translated from; a regenerated digest makes it stale. */
  fromGeneratedAt: string;
}

/** What we know in English about a report the digest links to (by URL). */
export interface DigestReport {
  url: string;
  title: string;
  titleZh: string | null;
  titleEn: string | null;
  summary: string | null;
  summaryEn: string | null;
  content: string;
}

export interface DigestSegment {
  id: string;
  text: string;
  /** The linked report's original title, shown to the model as a hint for names. */
  hint?: string;
  /** Text the English must be supported by. */
  source: string;
}

/** Segments per call: a full digest is ~100, so two calls a day. */
export const DIGEST_EN_CHUNK = 60;

const SIMPLE_SECTIONS = ['domestic', 'international', 'products', 'community'] as const;

/** Fixed change labels of 模型情报, translated by rule. */
export const CHANGE_EN: Record<string, string> = {
  新发布: 'New release',
  发布: 'New release',
  降价: 'Price cut',
  涨价: 'Price rise',
  性能提升: 'Performance gain',
  更新: 'Update',
  开源: 'Open-sourced',
};

const normUrl = (u?: string) => (u ?? '').trim().replace(/\/+$/u, '');

/** English title we already have for a report: its titleEn, or its original title when that is English. */
export function reportTitleEn(r: DigestReport | undefined): string {
  if (!r) return '';
  if (r.titleEn) return r.titleEn;
  return isEnglishText(r.title) ? r.title : '';
}

function reportSource(r: DigestReport | undefined): string {
  if (!r) return '';
  return [r.title, r.titleZh, r.titleEn, r.summary, r.summaryEn, r.content.slice(0, 1500)].filter(Boolean).join('\n');
}

export function reportsByUrl(reports: DigestReport[]): Map<string, DigestReport> {
  return new Map(reports.map((r) => [normUrl(r.url), r]));
}

/** The text fields of a Chinese digest, each with what supports it. */
export function digestSegments(data: DigestData, reports: Map<string, DigestReport>): DigestSegment[] {
  const out: DigestSegment[] = [];
  const add = (id: string, text: string | undefined, source: string, hint?: string) => {
    if (text?.trim()) out.push({ id, text: text.trim(), source: `${text}\n${source}`, ...(hint ? { hint } : {}) });
  };
  // The day line and model intel point at no single report: they may name anything in the day's reports.
  const all = [...reports.values()].map((r) => `${r.title}\n${r.titleZh ?? ''}\n${r.summary ?? ''}`).join('\n');

  add('summary', data.summary, all);
  data.highlights.forEach((h, i) => {
    const r = reports.get(normUrl(h.url));
    const src = reportSource(r);
    add(`h${i}.title`, h.title, src, r?.title);
    add(`h${i}.summary`, h.summary, src);
    add(`h${i}.why`, h.whyImportant, `${h.title}\n${h.summary}\n${src}`);
    add(`h${i}.affects`, (h.affects ?? []).join(' | '), `${h.title}\n${h.summary}\n${h.whyImportant}\n${src}`);
  });
  for (const section of SIMPLE_SECTIONS) {
    (data[section] ?? []).forEach((x, i) => {
      const r = reports.get(normUrl(x.url));
      const src = reportSource(r);
      add(`${section}${i}.title`, x.title, src, r?.title);
      add(`${section}${i}.summary`, x.summary, src);
    });
  }
  (data.papers ?? []).forEach((p, i) => {
    const r = reports.get(normUrl(p.url));
    const src = reportSource(r);
    add(`papers${i}.title`, p.title, src, r?.title);
    add(`papers${i}.summary`, p.summary, src);
    add(`papers${i}.impact`, p.impact, `${p.title}\n${p.summary}\n${src}`);
  });
  (data.modelIntel ?? []).forEach((m, i) => {
    const row = `${m.model}\n${m.change}\n${m.detail}\n${m.impact}`;
    if (/[一-鿿]/u.test(m.model)) add(`model${i}.model`, m.model, `${row}\n${all}`);
    if (!CHANGE_EN[m.change?.trim()]) add(`model${i}.change`, m.change, row);
    add(`model${i}.detail`, m.detail, `${row}\n${all}`);
    add(`model${i}.impact`, m.impact, `${row}\n${all}`);
  });
  return out;
}

export function chunkSegments(segments: DigestSegment[], size = DIGEST_EN_CHUNK): DigestSegment[][] {
  const chunks: DigestSegment[][] = [];
  for (let i = 0; i < segments.length; i += size) chunks.push(segments.slice(i, i + size));
  return chunks;
}

export function buildDigestEnMessages(date: string, segments: DigestSegment[]): Array<{ role: 'system' | 'user'; content: string }> {
  const lines = segments.map((s) => `${s.id}: ${s.text}${s.hint && s.hint !== s.text ? `\n  (original headline: ${s.hint})` : ''}`);
  return [
    {
      role: 'system',
      content: `You are the English editor of AI Hot Radar, an AI news site. Translate parts of today's Chinese AI digest into English for the English edition.
${UNTRUSTED_NOTE}

- Translate each line faithfully; don't add, drop or soften facts. Keep product, model and project names exactly as the original headline writes them.
- ${CHINESE_NAMES_EN}
- Write the way an English tech newsletter would: natural word order and articles ("open-sources", "a 4B-parameter model"), not word-for-word. Sentence case everywhere: capitalize only the first word and names ("agent development", not "Agent Development").
- Titles under 110 characters, no clickbait.
- Lines ending in ".affects" are short tags separated by " | ": translate each tag (2-4 words) and keep the " | " separators.
- No years, numbers or names the line doesn't contain.

${ANTI_HALLUCINATION_RULES}
(The rules above apply to the English text: only what the line says, keep its tense and certainty.)

Output only a JSON object mapping each line id to its English, nothing else: {"summary": "...", "h0.title": "..."}.`,
    },
    { role: 'user', content: `Digest for ${date}:\n\n${lines.join('\n')}` },
  ];
}

/** English for one segment if it passes the guards, else ''. */
export function acceptSegmentEn(raw: unknown, segment: DigestSegment): string {
  if (typeof raw !== 'string') return '';
  const text = raw.replace(/\s+/gu, ' ').trim();
  if (!text || /[一-鿿]/u.test(text) || text.length > 600) return '';
  const short = segment.id.endsWith('.model') || segment.id.endsWith('.change') || segment.id.endsWith('.affects');
  if (!short && !isEnglishText(text)) return '';
  if (unsupportedTermsEn(text, segment.source).length > 0 || unsupportedYears(text, segment.source).length > 0) return '';
  return text;
}

/** The model's JSON object, keeping only segments that pass. */
export function parseDigestEn(raw: string, segments: DigestSegment[]): Map<string, string> {
  const out = new Map<string, string>();
  const match = raw.match(/\{[\s\S]*\}/u);
  if (!match) return out;
  let obj: unknown;
  try {
    obj = JSON.parse(match[0]);
  } catch {
    return out;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  const rows = obj as Record<string, unknown>;
  for (const s of segments) {
    const en = acceptSegmentEn(rows[s.id], s);
    if (en) out.set(s.id, en);
  }
  return out;
}

const cleanTitle = (t: string) => t.replace(/^["“'‘]+|["”'’.。]+$/gu, '').trim();

/**
 * Put the English digest together from the accepted segments. An entry whose
 * title has no English (neither translated nor known for its report) is
 * dropped; a missing summary falls back to the report's summaryEn, other
 * missing text is left empty (the page hides empty fields).
 */
export function assembleDigestEn(data: DigestData, en: Map<string, string>, reports: Map<string, DigestReport>): DigestDataEn {
  const report = (url: string) => reports.get(normUrl(url));
  const title = (id: string, url: string) => cleanTitle(en.get(`${id}.title`) || reportTitleEn(report(url)));
  const summary = (id: string, url: string) => en.get(`${id}.summary`) || report(url)?.summaryEn || '';

  const highlights = data.highlights
    .map((h, i) => ({
      ...h,
      title: title(`h${i}`, h.url),
      summary: summary(`h${i}`, h.url),
      whyImportant: en.get(`h${i}.why`) ?? '',
      affects: (en.get(`h${i}.affects`) ?? '').split('|').map((t) => t.trim()).filter(Boolean).slice(0, 4),
    }))
    .filter((h) => h.title);

  const simple = (section: (typeof SIMPLE_SECTIONS)[number]) =>
    (data[section] ?? [])
      .map((x, i) => ({ ...x, title: title(`${section}${i}`, x.url), summary: summary(`${section}${i}`, x.url) }))
      .filter((x) => x.title);

  return {
    ...data,
    summary: en.get('summary') ?? '',
    highlights,
    domestic: simple('domestic'),
    international: simple('international'),
    products: simple('products'),
    community: simple('community'),
    papers: (data.papers ?? [])
      .map((p, i) => ({ ...p, title: title(`papers${i}`, p.url), summary: summary(`papers${i}`, p.url), impact: en.get(`papers${i}.impact`) ?? '' }))
      .filter((p) => p.title),
    modelIntel: (data.modelIntel ?? [])
      .map((m, i) => ({
        model: /[一-鿿]/u.test(m.model) ? en.get(`model${i}.model`) ?? '' : m.model,
        change: CHANGE_EN[m.change?.trim()] ?? en.get(`model${i}.change`) ?? '',
        detail: en.get(`model${i}.detail`) ?? '',
        impact: en.get(`model${i}.impact`) ?? '',
      }))
      .filter((m) => m.model && (m.detail || m.impact)),
    briefs: (data.briefs ?? [])
      .map((b) => ({ ...b, title: reportTitleEn(report(b.url)) }))
      .filter((b) => b.title),
    fromGeneratedAt: data.generatedAt,
  };
}

/**
 * English for a rule-based (fallback) digest, with no model call: the
 * reports' English titles and summaries, nothing else.
 */
export function ruleDigestEn(data: DigestData, reports: Map<string, DigestReport>): DigestDataEn {
  return { ...assembleDigestEn(data, new Map(), reports), modelIntel: [] };
}

/** The stored English edition, or null when there is none or it was made from an older version of the digest. */
export function freshDigestEn(raw: string | null, data: Pick<DigestData, 'generatedAt'>): DigestDataEn | null {
  if (!raw) return null;
  try {
    const en = JSON.parse(raw) as DigestDataEn;
    return en.fromGeneratedAt === data.generatedAt ? en : null;
  } catch {
    return null;
  }
}

/** Every URL a digest links to. */
export function digestUrls(data: DigestData): string[] {
  const urls = new Set<string>();
  for (const arr of [data.highlights, data.domestic, data.international, data.products, data.community, data.papers, data.briefs]) {
    for (const x of arr ?? []) if (x?.url) urls.add(x.url);
  }
  return [...urls];
}
