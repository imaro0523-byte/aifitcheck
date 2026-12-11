import Link from 'next/link';
import { Lock, ShieldCheck } from 'lucide-react';
import type { Locale } from '@/types/schema';
import { LOCALE_META, SITE_NAME, SUPPORTED_LOCALES } from '@/lib/site-config';
import { VisitorCounter } from '@/components/VisitorCounter';

export interface FooterLabels {
  tagline: string;
  privacyNote: string;
  productTitle: string;
  trustTitle: string;
  languagesTitle: string;
  copyright: string;
  home: string;
  rankings: string;
  roi: string;
  trends: string;
  news: string;
  cloudAi: string;
  guides: string;
  about: string;
  privacy: string;
  disclaimer: string;
  contact: string;
}

interface FooterProps {
  locale: Locale;
  labels: FooterLabels;
}

export function Footer({ locale, labels }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <Link
              href={`/${locale}/`}
              className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{SITE_NAME}</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {labels.tagline}
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{labels.privacyNote}</span>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {labels.productTitle}
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href={`/${locale}/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.home}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/rankings/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.rankings}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/roi/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.roi}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/trends/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.trends}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/news/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.news}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/cloud-ai/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.cloudAi}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/guides/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.guides}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {labels.trustTitle}
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href={`/${locale}/about/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.about}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/privacy/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.privacy}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/disclaimer/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.disclaimer}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/contact/`}
                  className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                >
                  {labels.contact}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {labels.languagesTitle}
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              {SUPPORTED_LOCALES.map((loc) => (
                <li key={loc}>
                  <Link
                    href={`/${loc}/`}
                    dir={LOCALE_META[loc].dir}
                    className={`transition hover:text-blue-600 dark:hover:text-blue-400 ${
                      loc === locale
                        ? 'font-semibold text-blue-600 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {LOCALE_META[loc].nativeLabel}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:text-slate-400">
          <span>{labels.copyright}</span>
          <VisitorCounter locale={locale} />
        </div>
      </div>
    </footer>
  );
}
