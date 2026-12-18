import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import {
  buildCanonicalUrl,
  buildLocaleAlternates,
  isValidLocale,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary } from '@/lib/i18n';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isValidLocale(lang)) return {};
  const dict = getDictionary(lang);
  return {
    title: dict.meta.disclaimerTitle,
    description: dict.meta.disclaimerDescription,
    alternates: {
      canonical: buildCanonicalUrl(`/${lang}/disclaimer/`),
      languages: buildLocaleAlternates('/disclaimer/'),
    },
  };
}

export default async function DisclaimerPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const page = dict.trustPages.disclaimer;

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <header className="rounded-2xl border border-amber-200 bg-amber-50/70 p-7 dark:border-amber-900/60 dark:bg-amber-950/30">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3 py-1 text-xs font-bold text-white">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Legal & Technical Disclosures
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          {page.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {page.subtitle}
        </p>
      </header>

      {page.sections.map((sec, idx) => (
        <section
          key={idx}
          className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {sec.heading}
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {sec.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </section>
      ))}
    </article>
  );
}
