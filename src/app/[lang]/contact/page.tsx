import { getContactCopy } from '@/lib/contact-i18n';
import { translateUi } from '@/lib/ui-text';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ExternalLink, Flag } from 'lucide-react';
import {
  buildPageMetadata,
  isValidLocale,
  REPORT_ISSUE_BASE_URL,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary } from '@/lib/i18n';
import { ContactFeedbackForm } from '@/components/ContactFeedbackForm';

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
  return buildPageMetadata({
    locale: lang,
    subpath: '/contact/',
    title: dict.meta.contactTitle,
    description: dict.meta.contactDescription,
  });
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const page = dict.trustPages.contact;

  const issueHref = `${REPORT_ISSUE_BASE_URL}?title=${encodeURIComponent(
    '[AISpecLab] Broken Link / Scam Ad / Hardware Request'
  )}&body=${encodeURIComponent(
    `Locale: ${lang}\nDevice or Model:\nURL / Details:\n`
  )}`;

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <header className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          Anti-Scam & Community Support
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          {page.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {page.subtitle}
        </p>
      </header>

      <ContactFeedbackForm copy={translateUi(lang, getContactCopy(lang))} locale={lang} />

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
          <div className="mt-6">
            <a
              href={issueHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              <span>{page.reportCtaLabel}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </section>
      ))}
    </article>
  );
}
