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
export function localSummary(item: { summary?: string | null; summaryEn?: string | null }, locale: 'zh' | 'en'): string | null {
  return (locale === 'en' ? item.summaryEn : item.summary)?.trim() || null;
}
