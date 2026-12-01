/**
 * An item's title in both languages: Chinese (our translation, else the
 * original) and English (our translation, else the original). Which shows is
 * decided by CSS from `data-title-mode` on <html> (set to "en" on English
 * pages in app/layout.tsx; see globals.css), so it works the same in server
 * components and needs no client JS. Identical forms render once.
 */
export function ItemTitle({ item }: { item: { title: string; titleZh?: string | null; titleEn?: string | null } }) {
  const orig = item.title.trim();
  const zh = item.titleZh?.trim() || orig;
  const en = item.titleEn?.trim() || orig;
  if (zh === en) return <>{zh}</>;
  return (
    <>
      <span className="title-zh">{zh}</span>
      <span className="title-en">{en}</span>
    </>
  );
}
