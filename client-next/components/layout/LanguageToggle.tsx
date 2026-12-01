'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { EN_PREFIX, stripLocale } from '@/lib/i18n';
import { useLocale } from '@/providers/LocaleProvider';
import { cn } from '@/lib/utils';

/**
 * 中 / EN: the same page in the other language. Plain <a> links, not
 * next/link, because the root layout (and with it <html lang> and the
 * LocaleProvider) has to re-render; they also work before hydration and are
 * what crawlers follow to find the English pages.
 */
function Toggle() {
  const { locale, t } = useLocale();
  const pathname = stripLocale(usePathname() || '/');
  const params = useSearchParams();

  const query = new URLSearchParams(params?.toString());
  query.delete('lang');
  const enQuery = query.toString();
  query.set('lang', 'zh');

  const zhHref = `${pathname}?${query.toString()}`;
  const enHref = `${EN_PREFIX}${pathname === '/' ? '' : pathname}${enQuery ? `?${enQuery}` : ''}`;

  const option = (value: 'zh' | 'en', label: string, href: string, hint: string, lang: string) => {
    const active = locale === value;
    return (
      <a
        href={href}
        hrefLang={lang}
        lang={lang}
        aria-current={active ? 'true' : undefined}
        title={hint}
        className={cn(
          'flex h-7 items-center rounded-md px-2 text-[13px] transition-colors',
          active
            ? 'bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] shadow-[0_0_0_1px_var(--border-default)]'
            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
        )}
      >
        {label}
      </a>
    );
  };

  return (
    <div role="group" aria-label={t('lang.switchLabel')} className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-elevated)] p-0.5">
      {option('zh', '中', zhHref, t('lang.toZh'), 'zh-CN')}
      {option('en', 'EN', enHref, t('lang.toEn'), 'en')}
    </div>
  );
}

/** useSearchParams needs a Suspense boundary; the fallback keeps the space. */
export function LanguageToggle() {
  return (
    <Suspense fallback={<span className="block h-8 w-[76px]" aria-hidden="true" />}>
      <Toggle />
    </Suspense>
  );
}
