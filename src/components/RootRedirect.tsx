'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/types/schema';
import { resolvePreferredLocale } from '@/lib/geo-locale';

/**
 * Resolves the visitor's country/language via:
 * 1) Saved manual preference (localStorage)
 * 2) Cloudflare Pages IP country (`/cdn-cgi/trace` `loc=XX`, $0 quota)
 * 3) Browser `navigator.languages`
 * 4) Default fallback (`en`)
 * Runs strictly in `useEffect` so static crawlers still see all 10 locale links.
 */
export function RootRedirect({ target = 'en' }: { target?: Locale }) {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    void resolvePreferredLocale().then((resolved) => {
      if (cancelled) return;
      router.replace(`/${resolved.locale || target}/`);
    });
    return () => {
      cancelled = true;
    };
  }, [router, target]);

  return null;
}
