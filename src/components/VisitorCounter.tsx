'use client';

import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { Locale } from '@/types/schema';
import { VISITOR_COUNTER_NAMESPACE } from '@/lib/site-config';

interface VisitorCounterProps {
  locale: Locale;
}

const LABELS: Record<Locale, { today: string; total: string }> = {
  en: { today: 'Today', total: 'Total' },
  ko: { today: '오늘 방문자', total: '총 방문자' },
  ja: { today: '本日', total: '累計' },
  es: { today: 'Hoy', total: 'Total' },
};

const API_BASE = 'https://abacus.jasoncameron.dev';

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

async function fetchCount(
  mode: 'hit' | 'get',
  namespace: string,
  key: string
): Promise<number | null> {
  try {
    const res = await fetch(`${API_BASE}/${mode}/${namespace}/${key}`, {
      cache: 'no-store',
    });
    if (res.status === 404) return 0;
    if (!res.ok) return null;
    const data = (await res.json()) as { value?: unknown };
    return typeof data.value === 'number' && Number.isFinite(data.value)
      ? data.value
      : null;
  } catch {
    return null;
  }
}

/**
 * Privacy-first, 100% static Today & Total visitor counter.
 * - Uses zero Cloudflare Workers/KV quota ($0 forever).
 * - Sends zero hardware specs, zero cookies, zero PII.
 * - Deduplicates increments once per browser session per day via sessionStorage.
 * - Strictly client-only inside useEffect for zero React hydration warnings.
 */
export function VisitorCounter({ locale }: VisitorCounterProps) {
  const [counts, setCounts] = useState<{ today: number; total: number } | null>(
    null
  );

  useEffect(() => {
    let active = true;
    const dateKey = getUtcDateKey();
    const dailyKey = `day-${dateKey}`;
    const totalKey = 'total';
    const sessionKey = `aifitcheck-visited-${dateKey}`;

    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    let alreadyCounted = false;
    try {
      alreadyCounted = sessionStorage.getItem(sessionKey) === '1';
    } catch {
      alreadyCounted = false;
    }

    const mode: 'hit' | 'get' = !isLocalHost && !alreadyCounted ? 'hit' : 'get';

    void Promise.all([
      fetchCount(mode, VISITOR_COUNTER_NAMESPACE, dailyKey),
      fetchCount(mode, VISITOR_COUNTER_NAMESPACE, totalKey),
    ]).then(([todayVal, totalVal]) => {
      if (!active) return;
      if (todayVal !== null && totalVal !== null) {
        if (mode === 'hit') {
          try {
            sessionStorage.setItem(sessionKey, '1');
          } catch {
            // Ignore storage restrictions
          }
        }
        setCounts({
          today: todayVal,
          total: Math.max(totalVal, todayVal),
        });
      }
    });

    return () => {
      active = false;
    };
  }, []);

  if (!counts) {
    return (
      <div
        aria-live="polite"
        data-testid="visitor-counter-skeleton"
        className="inline-flex h-7 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500"
      >
        <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{LABELS[locale].today}: —</span>
        <span aria-hidden="true">·</span>
        <span>{LABELS[locale].total}: —</span>
      </div>
    );
  }

  const fmt = new Intl.NumberFormat(locale === 'ko' ? 'ko-KR' : locale === 'ja' ? 'ja-JP' : locale === 'es' ? 'es-ES' : 'en-US');

  return (
    <div
      aria-live="polite"
      data-testid="visitor-counter"
      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
    >
      <BarChart3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
      <span>
        {LABELS[locale].today}:{' '}
        <strong data-testid="visitor-today" className="font-bold text-slate-900 dark:text-white">
          {fmt.format(counts.today)}
        </strong>
      </span>
      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
        |
      </span>
      <span>
        {LABELS[locale].total}:{' '}
        <strong data-testid="visitor-total" className="font-bold text-blue-600 dark:text-blue-400">
          {fmt.format(counts.total)}
        </strong>
      </span>
    </div>
  );
}
