'use client';

import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import type { Locale } from '@/types/schema';

interface SocialShareBarProps {
  locale: Locale;
  url: string;
  title: string;
  hashtags?: string[];
}

const LABELS: Partial<
  Record<Locale, { heading: string; copy: string; copied: string }>
> = {
  ko: {
    heading: '이 페이지가 도움이 되었다면 공유해 주세요',
    copy: '링크 복사',
    copied: '복사됨!',
  },
  ja: {
    heading: 'このページが役立ったらシェアしてください',
    copy: 'リンクをコピー',
    copied: 'コピー完了!',
  },
  'zh-cn': {
    heading: '觉得有用？分享给身边的本地 AI 玩家',
    copy: '复制链接',
    copied: '已复制!',
  },
  'zh-tw': {
    heading: '覺得實用嗎？分享給關注本地 AI 的朋友',
    copy: '複製連結',
    copied: '已複製!',
  },
  vi: {
    heading: 'Thấy hữu ích? Chia sẻ với cộng đồng của bạn',
    copy: 'Sao chép liên kết',
    copied: 'Đã sao chép!',
  },
  id: {
    heading: 'Bermanfaat? Bagikan ke komunitas AI Anda',
    copy: 'Salin Tautan',
    copied: 'Tersalin!',
  },
  th: {
    heading: 'เห็นว่ามีประโยชน์ไหม? แชร์ให้เพื่อนสาย AI เลย',
    copy: 'คัดลอกลิงก์',
    copied: 'คัดลอกแล้ว!',
  },
  es: {
    heading: '¿Te resultó útil? Compártelo con tu comunidad',
    copy: 'Copiar enlace',
    copied: '¡Copiado!',
  },
  hi: {
    heading: 'क्या यह उपयोगी लगा? अपने दोस्तों के साथ साझा करें',
    copy: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया!',
  },
  ar: {
    heading: 'هل وجدت هذا مفيدًا؟ شاركه مع مجتمعك',
    copy: 'نسخ الرابط',
    copied: 'تم النسخ!',
  },
  fr: {
    heading: 'Cela vous a été utile ? Partagez-le avec votre communauté',
    copy: 'Copier le lien',
    copied: 'Copié !',
  },
  de: {
    heading: 'War das hilfreich? Teilen Sie es mit Ihrer Community',
    copy: 'Link kopieren',
    copied: 'Kopiert!',
  },
  pt: {
    heading: 'Achou útil? Compartilhe com a sua comunidade',
    copy: 'Copiar link',
    copied: 'Copiado!',
  },
  it: {
    heading: 'Ti è stato utile? Condividilo con la tua community',
    copy: 'Copia link',
    copied: 'Copiato!',
  },
  en: {
    heading: 'Found this helpful? Share it with your community',
    copy: 'Copy Link',
    copied: 'Copied!',
  },
};

export function SocialShareBar({
  locale,
  url,
  title,
  hashtags = ['LocalAI', 'AISpecLab'],
}: SocialShareBarProps) {
  const [copied, setCopied] = useState(false);
  const copy = LABELS[locale] ?? LABELS.en!;

  const encUrl = encodeURIComponent(url);
  const encTitle = encodeURIComponent(title);
  const encTags = encodeURIComponent(hashtags.join(','));

  const regionalLinks =
    locale === 'zh-cn'
      ? [
          {
            name: '微博 Weibo',
            href: `https://service.weibo.com/share/share.php?url=${encUrl}&title=${encTitle}`,
            cls: 'hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400',
          },
        ]
      : locale === 'zh-tw' || locale === 'th' || locale === 'ja'
        ? [
            {
              name: 'LINE',
              href: `https://social-plugins.line.me/lineit/share?url=${encUrl}`,
              cls: 'hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400',
            },
          ]
        : locale === 'id' || locale === 'vi'
          ? [
              {
                name: 'WhatsApp',
                href: `https://api.whatsapp.com/send?text=${encodeURIComponent(`${title} ${url}`)}`,
                cls: 'hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400',
              },
            ]
          : [];

  const links = [
    ...regionalLinks,
    {
      name: 'X (Twitter)',
      href: `https://twitter.com/intent/tweet?text=${encTitle}&url=${encUrl}&hashtags=${encTags}`,
      cls: 'hover:border-slate-900 hover:text-slate-900 dark:hover:border-white dark:hover:text-white',
    },
    {
      name: 'Reddit',
      href: `https://www.reddit.com/submit?url=${encUrl}&title=${encTitle}`,
      cls: 'hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400',
    },
    {
      name: 'Hacker News',
      href: `https://news.ycombinator.com/submitlink?u=${encUrl}&t=${encTitle}`,
      cls: 'hover:border-amber-600 hover:text-amber-700 dark:hover:text-amber-400',
    },
    {
      name: 'Bluesky',
      href: `https://bsky.app/intent/compose?text=${encodeURIComponent(`${title} ${url}`)}`,
      cls: 'hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400',
    },
    {
      name: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`,
      cls: 'hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-400',
    },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-200">
        <Share2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
        <span>{copy.heading}</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {links.map((item) => (
          <a
            key={item.name}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${item.cls}`}
          >
            {item.name}
          </a>
        ))}

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>{copy.copied}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.copy}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
