/**
 * Zero-cost IP Country & Browser Language Auto-Detection
 *
 * Uses Cloudflare Pages' built-in same-origin `/cdn-cgi/trace` endpoint (`loc=XX`)
 * which consumes ZERO Workers/Functions quota, requires ZERO third-party IP APIs,
 * and never uploads hardware specs or personal identifiers.
 */

import type { Locale } from '@/types/schema';
import { DEFAULT_LOCALE, isValidLocale } from '@/lib/site-config';

const PREFERRED_LOCALE_KEY = 'aifitcheck-preferred-locale';
const SESSION_COUNTRY_KEY = 'aifitcheck-cf-country';

export const COUNTRY_TO_LOCALE: Record<string, Locale> = {
  // Korean
  KR: 'ko',
  // Japanese
  JP: 'ja',
  // Hindi (India)
  IN: 'hi',
  // Arabic (MENA)
  SA: 'ar',
  AE: 'ar',
  EG: 'ar',
  QA: 'ar',
  KW: 'ar',
  BH: 'ar',
  OM: 'ar',
  JO: 'ar',
  LB: 'ar',
  MA: 'ar',
  DZ: 'ar',
  TN: 'ar',
  IQ: 'ar',
  LY: 'ar',
  YE: 'ar',
  SY: 'ar',
  PS: 'ar',
  SD: 'ar',
  // French
  FR: 'fr',
  MC: 'fr',
  LU: 'fr',
  SN: 'fr',
  CI: 'fr',
  CM: 'fr',
  // German
  DE: 'de',
  AT: 'de',
  LI: 'de',
  // Italian
  IT: 'it',
  SM: 'it',
  VA: 'it',
  // Portuguese
  BR: 'pt',
  PT: 'pt',
  AO: 'pt',
  MZ: 'pt',
  // Spanish
  ES: 'es',
  MX: 'es',
  AR: 'es',
  CO: 'es',
  CL: 'es',
  PE: 'es',
  VE: 'es',
  EC: 'es',
  GT: 'es',
  CU: 'es',
  BO: 'es',
  DO: 'es',
  HN: 'es',
  PY: 'es',
  SV: 'es',
  NI: 'es',
  CR: 'es',
  PA: 'es',
  UY: 'es',
  PR: 'es',
};

/** Multilingual European countries where browser language disambiguates best */
const MULTILINGUAL_COUNTRIES: Record<string, Locale[]> = {
  CH: ['de', 'fr', 'it'],
  BE: ['fr', 'de'],
};

export function getSavedUserLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem(PREFERRED_LOCALE_KEY);
    if (saved && isValidLocale(saved)) return saved;
  } catch {
    // Storage unavailable
  }
  return null;
}

export function saveUserPreferredLocale(locale: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREFERRED_LOCALE_KEY, locale);
  } catch {
    // Storage unavailable
  }
}

export function detectLocaleFromBrowser(): Locale | null {
  if (typeof navigator === 'undefined') return null;
  const candidates =
    navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

  for (const raw of candidates) {
    if (!raw) continue;
    const prefix = raw.toLowerCase().split('-')[0];
    if (isValidLocale(prefix)) {
      return prefix;
    }
  }
  return null;
}

export function mapCountryToLocale(countryCode: string | null): Locale | null {
  if (!countryCode) return null;
  const cc = countryCode.trim().toUpperCase();

  if (MULTILINGUAL_COUNTRIES[cc]) {
    const browserLocale = detectLocaleFromBrowser();
    if (browserLocale && MULTILINGUAL_COUNTRIES[cc].includes(browserLocale)) {
      return browserLocale;
    }
    return MULTILINGUAL_COUNTRIES[cc][0];
  }

  return COUNTRY_TO_LOCALE[cc] ?? null;
}

/**
 * Fetches 2-letter ISO country code from Cloudflare's built-in `/cdn-cgi/trace`.
 * Skips silently on localhost so dev/preview produces zero 404 console errors.
 */
export async function detectCountryCodeViaCloudflareTrace(
  timeoutMs = 900
): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  try {
    const cached = sessionStorage.getItem(SESSION_COUNTRY_KEY);
    if (cached) return cached === 'NONE' ? null : cached;
  } catch {
    // Ignore sessionStorage errors
  }

  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
    return null;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('/cdn-cgi/trace', {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const text = await res.text();
    const match = text.match(/^loc=([A-Z]{2})$/m);
    const code = match ? match[1] : null;
    try {
      sessionStorage.setItem(SESSION_COUNTRY_KEY, code ?? 'NONE');
    } catch {
      // Ignore
    }
    return code;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface GeoLocaleResolution {
  locale: Locale;
  source: 'saved' | 'ip-country' | 'browser' | 'default';
  countryCode: string | null;
}

/**
 * Priority:
 * 1. Explicit manual user choice saved in localStorage
 * 2. IP Country via Cloudflare `/cdn-cgi/trace` (`loc=XX`)
 * 3. Browser `navigator.languages`
 * 4. Default `'en'`
 */
export async function resolvePreferredLocale(): Promise<GeoLocaleResolution> {
  const saved = getSavedUserLocale();
  if (saved) {
    return { locale: saved, source: 'saved', countryCode: null };
  }

  const countryCode = await detectCountryCodeViaCloudflareTrace();
  const ipLocale = mapCountryToLocale(countryCode);
  if (ipLocale) {
    return { locale: ipLocale, source: 'ip-country', countryCode };
  }

  const browserLocale = detectLocaleFromBrowser();
  if (browserLocale) {
    return { locale: browserLocale, source: 'browser', countryCode };
  }

  return { locale: DEFAULT_LOCALE, source: 'default', countryCode };
}
