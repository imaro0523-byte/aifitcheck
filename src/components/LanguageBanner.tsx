'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Globe, X } from 'lucide-react';
import type { Locale } from '@/types/schema';
import { LOCALE_META } from '@/lib/site-config';

interface LanguageBannerProps {
  currentLocale: Locale;
}

const BANNER_COPY: Record<
  Locale,
  { message: string; button: string; dismiss: string }
> = {
  en: {
    message: 'Prefer viewing AIFitCheck in English?',
    button: 'Switch to English',
    dismiss: 'Dismiss language suggestion',
  },
  ko: {
    message: '브라우저 언어가 한국어입니다. 한국어 페이지로 보시겠어요?',
    button: '한국어로 보기',
    dismiss: '언어 안내 닫기',
  },
  ja: {
    message: 'ブラウザの言語設定に合わせて日本語版をご覧になりますか？',
    button: '日本語に切り替え',
    dismiss: '言語バナーを閉じる',
  },
  es: {
    message: '¿Prefieres ver AIFitCheck en español?',
    button: 'Cambiar a Español',
    dismiss: 'Cerrar sugerencia de idioma',
  },
};

function detectPreferredLocale(): Locale | null {
  if (typeof navigator === 'undefined') return null;
  const candidates =
    navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

  for (const raw of candidates) {
    if (!raw) continue;
    const prefix = raw.toLowerCase().split('-')[0];
    if (prefix === 'ko' || prefix === 'ja' || prefix === 'es' || prefix === 'en') {
      return prefix;
    }
  }
  return null;
}

export function LanguageBanner({ currentLocale }: LanguageBannerProps) {
  const pathname = usePathname() || `/${currentLocale}/`;
  const [suggestedLocale, setSuggestedLocale] = useState<Locale | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('aifitcheck-lang-dismissed') === '1') {
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    const detected = detectPreferredLocale();
    if (detected && detected !== currentLocale) {
      setSuggestedLocale(detected);
    }
  }, [currentLocale]);

  if (!suggestedLocale || dismissed) {
    return null;
  }

  const copy = BANNER_COPY[suggestedLocale];
  const restPath = pathname.replace(/^\/(en|ko|ja|es)(\/|$)/, '/');
  const targetHref = `/${suggestedLocale}${restPath === '/' ? '/' : restPath}`;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('aifitcheck-lang-dismissed', '1');
    } catch {
      // Ignore
    }
  };

  return (
    <div
      role="region"
      aria-label="Language suggestion"
      className="border-b border-blue-200 bg-blue-50/90 px-4 py-2 text-sm text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/60 dark:text-blue-100"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{copy.message}</span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={targetHref}
            className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            {copy.button} ({LOCALE_META[suggestedLocale].nativeLabel})
          </Link>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={copy.dismiss}
            className="rounded-md p-1 text-blue-700 transition hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
