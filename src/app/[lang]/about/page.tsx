import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookOpenCheck, ExternalLink, ShieldCheck } from 'lucide-react';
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
    title: dict.meta.aboutTitle,
    description: dict.meta.aboutDescription,
    alternates: {
      canonical: buildCanonicalUrl(`/${lang}/about/`),
      languages: buildLocaleAlternates('/about/'),
    },
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const page = dict.trustPages.about;

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <header className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
          <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Methodology & Transparency
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          {page.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {page.subtitle}
        </p>
      </header>

      <div className="space-y-6">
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

        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 dark:border-emerald-900/60 dark:bg-emerald-950/20">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{page.sourcesTitle}</span>
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {page.sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <p className="flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white">
                    <span>{src.name}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {src.role}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
}
