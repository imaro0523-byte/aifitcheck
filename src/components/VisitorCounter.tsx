'use client';

import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { Locale } from '@/types/schema';
import { VISITOR_COUNTER_NAMESPACE } from '@/lib/site-config';
import { buildAttributionPlan } from '@/lib/traffic-attribution';

interface VisitorCounterProps {
  locale: Locale;
}

const LABELS: Record<Locale, { today: string; total: string; numLocale: string }> = {
  en: { today: 'Today', total: 'Total', numLocale: 'en-US' },
  ko: { today: '오늘 방문자', total: '총 방문자', numLocale: 'ko-KR' },
  ja: { today: '本日', total: '累計', numLocale: 'ja-JP' },
  'zh-cn': { today: '今日访客', total: '累计访客', numLocale: 'zh-CN' },
  'zh-tw': { today: '今日訪客', total: '累計訪客', numLocale: 'zh-TW' },
  vi: { today: 'Hôm nay', total: 'Tổng cộng', numLocale: 'vi-VN' },
  id: { today: 'Hari ini', total: 'Total', numLocale: 'id-ID' },
  th: { today: 'วันนี้', total: 'ทั้งหมด', numLocale: 'th-TH' },
  es: { today: 'Hoy', total: 'Total', numLocale: 'es-ES' },
  hi: { today: 'आज', total: 'कुल', numLocale: 'hi-IN' },
  ar: { today: 'اليوم', total: 'الإجمالي', numLocale: 'ar-SA' },
  fr: { today: "Aujourd'hui", total: 'Total', numLocale: 'fr-FR' },
  de: { today: 'Heute', total: 'Gesamt', numLocale: 'de-DE' },
  pt: { today: 'Hoje', total: 'Total', numLocale: 'pt-BR' },
  it: { today: 'Oggi', total: 'Totale', numLocale: 'it-IT' },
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
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${API_BASE}/${mode}/${namespace}/${key}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (res.status === 404) return 0;
    if (!res.ok) return null;
    const data = (await res.json()) as { value?: unknown };
    return typeof data.value === 'number' && Number.isFinite(data.value)
      ? data.value
      : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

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

    if (!isLocalHost) {
      const plan = buildAttributionPlan(dateKey, {
        search: window.location.search,
        pathname: window.location.pathname,
        referrer: document.referrer || '',
        currentHost: window.location.hostname,
      });
      const attrSessionKey = `aifitcheck-attr-${plan.dedupeId}`;
      let attrRecorded = false;
      try {
        attrRecorded = sessionStorage.getItem(attrSessionKey) === '1';
      } catch {
        attrRecorded = false;
      }

      if ((mode === 'hit' || plan.hasExplicitUtm) && !attrRecorded) {
        try {
          sessionStorage.setItem(attrSessionKey, '1');
        } catch {
          // Ignore storage restrictions
        }
        void Promise.allSettled(
          plan.keys.map((key) =>
            fetchCount('hit', VISITOR_COUNTER_NAMESPACE, key)
          )
        );
      }
    }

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

  const label = LABELS[locale] ?? LABELS.en;

  if (!counts) {
    return (
      <div
        aria-live="polite"
        data-testid="visitor-counter-skeleton"
        className="inline-flex h-7 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500"
      >
        <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label.today}: —</span>
        <span aria-hidden="true">·</span>
        <span>{label.total}: —</span>
      </div>
    );
  }

  const fmt = new Intl.NumberFormat(label.numLocale);

  return (
    <div
      aria-live="polite"
      data-testid="visitor-counter"
      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
    >
      <BarChart3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
      <span>
        {label.today}:{' '}
        <strong data-testid="visitor-today" className="font-bold text-slate-900 dark:text-white">
          {fmt.format(counts.today)}
        </strong>
      </span>
      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
        |
      </span>
      <span>
        {label.total}:{' '}
        <strong data-testid="visitor-total" className="font-bold text-blue-600 dark:text-blue-400">
          {fmt.format(counts.total)}
        </strong>
      </span>
    </div>
  );
}
