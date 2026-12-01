'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { getScanStatus, triggerHotspotCheck, type ScanStatus } from '@/services/api';
import { useIsAdmin } from '@/lib/admin';
import { cn } from '@/lib/utils';
import { useDismiss } from './useDismiss';
import type { Translate } from '@/lib/i18n';
import { useLocale } from '@/providers/LocaleProvider';

const POLL_MS = 60_000;
const SCANNING_POLL_MS = 5_000;

/**
 * Next scheduled scan, mirroring the crons in server/src/scheduler/hotspot.scheduler.ts:
 * every 30 minutes from 08:00 to 23:30 Beijing time, hourly from 00:00 to 07:00.
 */
export function nextScheduledScan(now: Date): Date {
  const BJ = 8 * 3600_000;
  const t = new Date(now.getTime() + BJ); // Beijing wall clock in UTC fields
  const h = t.getUTCHours();
  const m = t.getUTCMinutes();
  const next = new Date(t);
  next.setUTCSeconds(0, 0);
  if (h >= 8 && m < 30) next.setUTCMinutes(30);
  else {
    next.setUTCMinutes(0);
    next.setUTCHours(h + 1);
  }
  return new Date(next.getTime() - BJ);
}

const minutesBetween = (a: Date, b: Date) => Math.max(0, Math.round((b.getTime() - a.getTime()) / 60_000));

const clock = (d: Date) =>
  d.toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false });

function ago(iso: string | null, now: Date, t: Translate): string {
  if (!iso) return t('update.notYet');
  const min = minutesBetween(new Date(iso), now);
  if (min < 1) return t('update.justNow');
  if (min < 60) return t('update.minutesAgo', { n: min });
  return t('update.hoursAgo', { n: Math.floor(min / 60) });
}

/**
 * "N 分钟前更新" in the header. Visitors can reload the page's data; the
 * admin can also start a scan (the backend allows one every 10 minutes).
 */
export function UpdateStatus() {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const { t } = useLocale();
  const [status, setStatus] = useState<ScanStatus | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));

  const load = useCallback(() => {
    getScanStatus()
      .then((s) => {
        setStatus(s);
        setNow(new Date());
      })
      .catch(() => {});
  }, []);

  // Poll only while the tab is visible: a backgrounded tab used to ask every
  // minute (every 5 s during a scan) for as long as it stayed open, which made
  // /api/scan-status the busiest path on the site. Coming back to the tab
  // checks once right away. The 5 s pace during a scan is for the admin who
  // started it; visitors don't need it.
  const fast = isAdmin && status?.isScanning;
  useEffect(() => {
    let poll: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      clearInterval(poll);
      if (document.visibilityState !== 'visible') return;
      load();
      poll = setInterval(load, fast ? SCANNING_POLL_MS : POLL_MS);
    };
    start();
    document.addEventListener('visibilitychange', start);
    return () => {
      clearInterval(poll);
      document.removeEventListener('visibilitychange', start);
    };
  }, [load, fast]);

  // A scan just finished: show the new items without a full reload.
  const wasScanning = useRef(false);
  useEffect(() => {
    if (wasScanning.current && status && !status.isScanning) router.refresh();
    wasScanning.current = Boolean(status?.isScanning);
  }, [status, router]);

  const scan = async () => {
    setNote('');
    try {
      const res = await triggerHotspotCheck();
      if (res.reason === 'cooldown' && res.nextManualScanAt) {
        setNote(t('update.cooldown', { time: clock(new Date(res.nextManualScanAt)) }));
      } else if (res.reason === 'already_running') {
        setNote(t('update.alreadyRunning'));
      }
      load();
    } catch (err) {
      setNote(err instanceof Error && err.message ? err.message : t('update.scanFailed'));
    }
  };

  const scanning = Boolean(status?.isScanning);
  // Until the first status arrives, say nothing that could be wrong.
  const label = !status ? t('update.status') : scanning ? t('update.updating') : ago(status.lastScanFinishedAt, now, t);
  const next = nextScheduledScan(now);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen((o) => !o);
          load();
        }}
        className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <RefreshCw className={cn('h-4 w-4', scanning && 'animate-spin')} aria-hidden="true" />
        <span className="hidden whitespace-nowrap tabular-nums sm:inline">{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t('update.status')}
          className="absolute right-0 top-11 z-50 w-72 rounded-xl border border-[var(--card-border)] bg-[var(--dropdown-bg)] p-4 text-sm shadow-lg"
        >
          <dl className="space-y-1.5 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">{t('update.last')}</dt>
              <dd className="tabular-nums">
                {status?.lastScanFinishedAt ? clock(new Date(status.lastScanFinishedAt)) : t('update.none')}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">{t('update.next')}</dt>
              <dd className="tabular-nums">
                {scanning ? t('update.inProgress') : t('update.nextAt', { time: clock(next), n: minutesBetween(now, next) })}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
            {t('update.schedule')}
          </p>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                router.refresh();
                load();
              }}
              className="flex-1 rounded-lg border border-[var(--card-border)] px-3 py-1.5 text-[13px] font-medium hover:border-[var(--card-border-hover)]"
            >
              {t('update.refresh')}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={scan}
                disabled={scanning}
                className="flex-1 rounded-lg bg-[var(--accent-blue)] px-3 py-1.5 text-[13px] font-medium text-[var(--on-accent)] disabled:opacity-50"
              >
                {scanning ? t('update.scanning') : t('update.scan')}
              </button>
            )}
          </div>
          {note && <p className="mt-2 text-xs text-[var(--text-secondary)]">{note}</p>}

        </div>
      )}
    </div>
  );
}
