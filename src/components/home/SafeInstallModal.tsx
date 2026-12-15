'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Flag,
  Monitor,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import type { Dictionary, Locale, LocalModelSpec } from '@/types/schema';
import { REPORT_ISSUE_BASE_URL, SITE_NAME } from '@/lib/site-config';
import { pickList, pickText } from '@/lib/i18n';
import { ChinaModelScopeHint } from '@/components/RegionalAccessBanner';

interface SafeInstallModalProps {
  model: LocalModelSpec | null;
  locale: Locale;
  dict: Dictionary;
  onClose: () => void;
}

export function SafeInstallModal({
  model,
  locale,
  dict,
  onClose,
}: SafeInstallModalProps) {
  const [activeTab, setActiveTab] = useState<'gui' | 'cli' | 'mobile'>('gui');
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reportCopied, setReportCopied] = useState(false);

  useEffect(() => {
    if (!model) return;
    setActiveTab(model.category === 'mobile' ? 'mobile' : 'gui');
    setCopiedCmd(false);
    setOpenFaqIdx(null);
    setReportOpen(false);
    setReportText('');
    setReportCopied(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [model, onClose]);

  if (!model) return null;

  const { installGuide } = model;
  const copy = dict.installModal;
  const hasCli = Boolean(installGuide.cliCommand);
  const hasMobileStore = Boolean(installGuide.iosStoreUrl || installGuide.androidStoreUrl);

  const handleCopyCommand = async () => {
    if (!installGuide.cliCommand) return;
    try {
      await navigator.clipboard.writeText(installGuide.cliCommand);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const buildReportBody = () => {
    const details = reportText.trim() || '(Describe broken link or suspicious ad here)';
    return `Model: ${model.name} (${model.slug})\nLocale: ${locale}\nVerified URL: ${installGuide.guiToolUrl}\n\nDetails:\n${details}`;
  };

  const githubReportHref = `${REPORT_ISSUE_BASE_URL}?title=${encodeURIComponent(
    `[Scam/Broken Link] ${model.name} (${model.slug})`
  )}&body=${encodeURIComponent(buildReportBody())}`;

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReportBody());
      setReportCopied(true);
      window.setTimeout(() => setReportCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="safe-install-modal-title"
      data-testid="safe-install-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.verifiedSafeBadge}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {copy.lastVerifiedLabel}: {installGuide.lastVerified}
              </span>
            </div>
            <h2
              id="safe-install-modal-title"
              className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white"
            >
              {copy.titlePrefix}: {model.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            data-testid="close-install-modal"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Anti-Scam Red Warning */}
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/70 dark:bg-red-950/40">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400"
                aria-hidden="true"
              />
              <div className="space-y-1 text-sm">
                <p className="font-bold text-red-800 dark:text-red-200">
                  {copy.scamBannerTitle}
                </p>
                <p className="text-red-700 dark:text-red-300">
                  {pickText(installGuide.scamWarningExample, locale)}
                </p>
              </div>
            </div>
          </div>

          {/* China ModelScope Direct Download Hint */}
          <ChinaModelScopeHint locale={locale} modelName={model.name} />

          {/* Guide Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('gui')}
              data-testid="modal-tab-gui"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                activeTab === 'gui'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Monitor className="h-4 w-4" aria-hidden="true" />
              <span>
                {copy.guiTabLabel}: {installGuide.guiToolName}
              </span>
            </button>

            {hasCli && (
              <button
                type="button"
                onClick={() => setActiveTab('cli')}
                data-testid="modal-tab-cli"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  activeTab === 'cli'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Terminal className="h-4 w-4" aria-hidden="true" />
                <span>
                  {copy.cliTabLabel} ({installGuide.cliToolName})
                </span>
              </button>
            )}

            {hasMobileStore && (
              <button
                type="button"
                onClick={() => setActiveTab('mobile')}
                data-testid="modal-tab-mobile"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  activeTab === 'mobile'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>{copy.mobileTabLabel}</span>
              </button>
            )}
          </div>

          {/* Tab Panel: GUI or Mobile */}
          {(activeTab === 'gui' || activeTab === 'mobile') && (
            <div className="space-y-4">
              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                {pickList(installGuide.guiSteps, locale).map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <a
                  href={installGuide.guiToolUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {copy.openOfficialLink}: {installGuide.guiToolName}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>

                {installGuide.iosStoreUrl && (
                  <a
                    href={installGuide.iosStoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <span>App Store</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}

                {installGuide.androidStoreUrl && (
                  <a
                    href={installGuide.androidStoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <span>Google Play</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Tab Panel: CLI */}
          {activeTab === 'cli' && hasCli && (
            <div className="space-y-4">
              {installGuide.cliSteps && (
                <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                  {pickList(installGuide.cliSteps, locale).map((step, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        {i + 1}
                      </span>
                      <span className="pt-0.5 leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 font-mono text-sm text-emerald-300 dark:border-slate-700">
                <code className="overflow-x-auto whitespace-nowrap">
                  {installGuide.cliCommand}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCommand}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-600"
                >
                  {copiedCmd ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span>{copy.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.copyCommand}</span>
                    </>
                  )}
                </button>
              </div>

              {installGuide.cliToolUrl && (
                <a
                  href={installGuide.cliToolUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {copy.openOfficialLink}: {installGuide.cliToolName}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {/* Verified Official Model Links */}
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            {model.officialLinks.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <span>{link.label}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>

          {/* Collapsible 3-Line Quick-Fix Troubleshooting FAQ */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>{copy.troubleshootTitle}</span>
            </h3>
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {copy.troubleshootItems.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={idx} className="py-2 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-slate-800 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400"
                    >
                      <span>{item.q}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Static Report Scam / Broken Link Drawer */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setReportOpen((prev) => !prev)}
              data-testid="toggle-report-panel"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>🚨 {copy.reportButton}</span>
            </button>

            {reportOpen && (
              <div className="mt-3 space-y-3 rounded-xl border border-red-200 bg-red-50/60 p-4 dark:border-red-900/50 dark:bg-red-950/25">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {copy.reportPanelTitle} · {SITE_NAME}
                </p>
                <textarea
                  rows={2}
                  value={reportText}
                  onChange={(e) => setReportText(e.target.value)}
                  placeholder={copy.reportPlaceholder}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <div className="flex flex-wrap gap-2">
                  <a
                    href={githubReportHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700"
                  >
                    <span>{copy.reportGitHubButton}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {reportCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span>{copy.reportCopied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copy.reportCopyButton}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
