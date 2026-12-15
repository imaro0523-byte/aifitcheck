'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Globe, X } from 'lucide-react';
import type { Locale } from '@/types/schema';
import { LOCALE_META, stripLocalePrefix } from '@/lib/site-config';
import {
  getSavedUserLocale,
  resolvePreferredLocale,
  saveUserPreferredLocale,
} from '@/lib/geo-locale';

interface LanguageBannerProps {
  currentLocale: Locale;
}

const BANNER_COPY: Record<
  Locale,
  { message: string; button: string; dismiss: string }
> = {
  en: {
    message: 'Prefer viewing AISpecLab in English?',
    button: 'Switch to English',
    dismiss: 'Dismiss language suggestion',
  },
  ko: {
    message: '접속 지역/브라우저 설정에 맞춰 한국어로 보시겠어요?',
    button: '한국어로 보기',
    dismiss: '언어 안내 닫기',
  },
  ja: {
    message: '地域・ブラウザ設定に合わせて日本語版をご覧になりますか？',
    button: '日本語に切り替え',
    dismiss: '言語バナーを閉じる',
  },
  'zh-cn': {
    message: '已根据您的地区与浏览器语言推荐简体中文版，是否立即切换？',
    button: '切换至简体中文',
    dismiss: '关闭语言提示',
  },
  'zh-tw': {
    message: '已依您的地區與瀏覽器設定推薦繁體中文版，要立即切換嗎？',
    button: '切換為繁體中文',
    dismiss: '關閉語言提示',
  },
  vi: {
    message: 'Bạn có muốn xem AISpecLab bằng Tiếng Việt theo khu vực của mình không?',
    button: 'Chuyển sang Tiếng Việt',
    dismiss: 'Đóng gợi ý ngôn ngữ',
  },
  id: {
    message: 'Ingin membuka AISpecLab dalam Bahasa Indonesia sesuai wilayah Anda?',
    button: 'Ganti ke Bahasa Indonesia',
    dismiss: 'Tutup saran bahasa',
  },
  th: {
    message: 'ต้องการใช้งาน AISpecLab เป็นภาษาไทยตามภูมิภาคของคุณหรือไม่?',
    button: 'เปลี่ยนเป็นภาษาไทย',
    dismiss: 'ปิดแถบแนะนำภาษา',
  },
  es: {
    message: '¿Prefieres ver AISpecLab en español según tu región?',
    button: 'Cambiar a Español',
    dismiss: 'Cerrar sugerencia de idioma',
  },
  hi: {
    message: 'क्या आप अपने क्षेत्र के अनुसार AISpecLab को हिन्दी में देखना चाहते हैं?',
    button: 'हिन्दी में देखें',
    dismiss: 'भाषा सुझाव बंद करें',
  },
  ar: {
    message: 'هل تفضّل عرض AISpecLab باللغة العربية حسب منطقتك؟',
    button: 'التبديل إلى العربية',
    dismiss: 'إغلاق اقتراح اللغة',
  },
  fr: {
    message: 'Souhaitez-vous afficher AISpecLab en français selon votre région ?',
    button: 'Passer en Français',
    dismiss: 'Fermer la suggestion de langue',
  },
  de: {
    message: 'Möchten Sie AISpecLab passend zu Ihrer Region auf Deutsch anzeigen?',
    button: 'Auf Deutsch wechseln',
    dismiss: 'Sprachhinweis schließen',
  },
  pt: {
    message: 'Prefere visualizar o AISpecLab em português para sua região?',
    button: 'Mudar para Português',
    dismiss: 'Fechar sugestão de idioma',
  },
  it: {
    message: 'Preferisci visualizzare AISpecLab in italiano per la tua regione?',
    button: 'Passa a Italiano',
    dismiss: 'Chiudi suggerimento lingua',
  },
};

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
      // Ignore storage restrictions
    }

    // If the user explicitly selected a language, do not nag them
    if (getSavedUserLocale() === currentLocale) {
      return;
    }

    let active = true;
    void resolvePreferredLocale().then((resolved) => {
      if (!active) return;
      if (resolved.locale && resolved.locale !== currentLocale) {
        setSuggestedLocale(resolved.locale);
      }
    });

    return () => {
      active = false;
    };
  }, [currentLocale]);

  if (!suggestedLocale || dismissed) {
    return null;
  }

  const copy = BANNER_COPY[suggestedLocale];
  const restPath = stripLocalePrefix(pathname);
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
      dir={LOCALE_META[suggestedLocale].dir}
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
            onClick={() => saveUserPreferredLocale(suggestedLocale)}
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
