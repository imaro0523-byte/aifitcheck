'use client';

import { useEffect } from 'react';
import type { Locale } from '@/types/schema';

export function LocaleHtmlLang({ locale }: { locale: Locale }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return null;
}
