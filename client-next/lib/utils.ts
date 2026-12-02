import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Headline to show for an item: the Chinese title when the backend wrote one
 * that passed its source check, else the original title.
 */
export function displayTitle(item: { title: string; titleZh?: string | null }): string {
  return item.titleZh?.trim() || item.title;
}

type Titled = { title: string; titleZh?: string | null; titleEn?: string | null };

/**
 * Plain-text title in the page's language. English: our English title
 * (server/src/hotspots/translate-en.job.ts), else the source's original.
 */
export function localTitle(item: Titled, locale: 'zh' | 'en'): string {
  return locale === 'en' ? item.titleEn?.trim() || item.title : displayTitle(item);
}

/** Summary in the page's language; English pages get null until an English summary exists. */
/**
 * The digest to show in `locale`: the English edition on English pages when
 * there is one, else the Chinese digest (`inChinese` tells the page to say so).
 */
export function digestFor<D>(record: { data: D; dataEn?: D | null } | null | undefined, locale: 'zh' | 'en'): { data: D | undefined; inChinese: boolean } {
  const en = locale === 'en' ? record?.dataEn ?? null : null;
  return { data: en ?? record?.data, inChinese: locale === 'en' && !en };
}

/** One-line digest summary for the date list, in `locale` ('' when there is no English one). */
export function digestSummaryFor(d: { summary?: string; summaryEn?: string }, locale: 'zh' | 'en'): string {
  return (locale === 'en' ? d.summaryEn : d.summary) ?? '';
}

export function localSummary(item: { summary?: string | null; summaryEn?: string | null }, locale: 'zh' | 'en'): string | null {
  return (locale === 'en' ? item.summaryEn : item.summary)?.trim() || null;
}
