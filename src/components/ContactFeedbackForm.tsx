'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Check,
  Copy,
  ExternalLink,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import type { Locale } from '@/types/schema';
import { REPORT_ISSUE_BASE_URL } from '@/lib/site-config';
import type { ContactCopy, ReportKind } from '@/lib/contact-i18n';

interface ContactFeedbackFormProps {
  copy: ContactCopy;
  locale: Locale;
}

const KIND_ICON: Record<ReportKind, typeof Bug> = {
  'spec-correction': Bug,
  'idea-request': Lightbulb,
  'scam-report': AlertTriangle,
  general: MessageSquare,
};

export function ContactFeedbackForm({ copy, locale }: ContactFeedbackFormProps) {
  const [kind, setKind] = useState<ReportKind>('spec-correction');
  const [target, setTarget] = useState('');
  const [details, setDetails] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const kindInfo = copy.kinds[kind];
  const localized = copy.report;
  const issueTitle = `${kindInfo.prefix} ${target.trim() || localized.title}`;
  const issueBody = [
    `- **${localized.category}:** ${copy.useLabel ? kindInfo.label : kind}`,
    `- **${localized.lang}:** ${locale}`,
    `- **${localized.target}:** ${target.trim() || '(' + localized.missing + ')'}`,
    `- **${localized.url}:** ${sourceUrl.trim() || '(' + localized.none + ')'}`,
    '',
    `### ${copy.heading}`,
    details.trim() || `(${localized.hint})`,
  ].join('\n');

  const submitHref = `${REPORT_ISSUE_BASE_URL}?labels=${encodeURIComponent(
    `user-feedback,${kind}`
  )}&title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${issueTitle}\n\n${issueBody}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
        {copy.title}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {copy.subtitle}
      </p>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>{copy.promise}</span>
      </div>

      {/* Category Pills */}
      <div className="mt-5">
        <span className="block text-xs font-bold text-slate-600 dark:text-slate-300">
          {copy.kindLabel}
        </span>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(copy.kinds) as ReportKind[]).map((k) => {
            const Icon = KIND_ICON[k];
            const active = kind === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-start text-xs font-bold transition ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.kinds[k].label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inputs */}
      <div className="mt-4 space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.targetLabel}
          </label>
          <input
            type="text"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={copy.targetPlaceholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.detailLabel}
          </label>
          <textarea
            rows={4}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={kindInfo.placeholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.sourceLabel}
          </label>
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder={copy.sourcePlaceholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <a
          href={submitHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
        >
          <span>{copy.submitBtn}</span>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>{copy.copiedBtn}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{copy.copyBtn}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
