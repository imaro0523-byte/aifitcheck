'use client';

import { useEffect } from 'react';
import type { Locale } from '@/types/schema';
import { LOCALE_META } from '@/lib/site-config';

export function LocaleHtmlLang({ locale }: { locale: Locale }) {
  useEffect(() => {
    const meta = LOCALE_META[locale];
    document.documentElement.lang = meta.htmlLang;
    document.documentElement.dir = meta.dir;
  }, [locale]);

  return null;
}
