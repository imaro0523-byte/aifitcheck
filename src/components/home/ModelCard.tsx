'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Cloud,
  Download,
  HardDrive,
  Info,
  ShieldCheck,
  Smartphone,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  CompatibilityStatus,
  Dictionary,
  Locale,
  LocalModelSpec,
  ModelRecommendation,
  SpeedTier,
} from '@/types/schema';
import { pickText } from '@/lib/i18n';

interface ModelCardProps {
  recommendation: ModelRecommendation;
  locale: Locale;
  dict: Dictionary;
  onOpenInstall: (model: LocalModelSpec) => void;
}

function formatSpeedValue(rec: ModelRecommendation): string {
  const { estimatedSpeed, model } = rec;
  switch (model.speedUnit) {
    case 'tok/s':
      return `${estimatedSpeed} tok/s`;
    case 'sec/img':
      return `~${estimatedSpeed}s / img`;
    case 'realtime-x':
      return `${estimatedSpeed}x RT`;
    case 'sec/clip':
      return `~${estimatedSpeed}s / clip`;
    default:
      return `${estimatedSpeed}`;
  }
}

export function ModelCard({
  recommendation,
  locale,
  dict,
  onOpenInstall,
}: ModelCardProps) {
  const { model, status, speedTier } = recommendation;
  const copy = dict.modelCard;

  const statusMeta: Record<
    CompatibilityStatus,
    { label: string; badgeClass: string; icon: React.ReactNode }
  > = {
    optimal: {
      label: copy.statusOptimal,
      badgeClass:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
      icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    runnable: {
      label: copy.statusRunnable,
      badgeClass:
        'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
      icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    'partial-offload': {
      label: copy.statusPartialOffload,
      badgeClass:
        'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
      icon: <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    'too-heavy': {
      label: copy.statusTooHeavy,
      badgeClass:
        'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/70',
      icon: <XCircle className="h-3.5 w-3.5" aria-hidden="true" />,
    },
  };

  const speedMeta: Record<SpeedTier, { label: string; emoji: string; className: string }> = {
    lightning: {
      label: copy.speedLightning,
      emoji: '⚡',
      className: 'text-emerald-700 dark:text-emerald-400',
    },
    smooth: {
      label: copy.speedSmooth,
      emoji: '🟢',
      className: 'text-blue-700 dark:text-blue-400',
    },
    usable: {
      label: copy.speedUsable,
      emoji: '🟡',
      className: 'text-amber-700 dark:text-amber-400',
    },
    'too-slow': {
      label: copy.speedTooSlow,
      emoji: '🔴',
      className: 'text-red-600 dark:text-red-400',
    },
  };

  const st = statusMeta[status];
  const sp = speedMeta[speedTier];

  return (
    <article
      data-testid={`model-card-${model.slug}`}
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:shadow-md dark:bg-slate-900 ${
        status === 'too-heavy'
          ? 'border-slate-200/80 opacity-80 dark:border-slate-800'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div>
        {/* Top Badges Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${st.badgeClass}`}
          >
            {st.icon}
            <span>{st.label}</span>
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {model.koreanFluent && locale === 'ko' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                🇰🇷 {copy.koreanFluentBadge}
              </span>
            )}
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {copy.quantLabel}: {model.recommendedQuant}
            </span>
          </div>
        </div>

        {/* Title & Developer */}
        <div className="mt-3">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            <Link
              href={`/${locale}/model/${model.slug}/`}
              className="hover:text-blue-600 dark:hover:text-blue-400"
            >
              {model.name}
            </Link>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {model.developer} · {model.parameterCountB}B · {model.license}
          </p>
        </div>

        {/* Authoritative Cloud AI Equivalence Badge */}
        <div className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-blue-200/80 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200">
          <Cloud className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span className="truncate">
            {copy.cloudEquivPrefix}: {model.cloudEquivalent}
          </span>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {pickText(model.tagline, locale)}
        </p>

        {/* Speed & Storage Metrics Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950/70">
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className={`font-bold ${sp.className}`}>
              {sp.emoji} {sp.label}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              ({formatSpeedValue(recommendation)})
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              {copy.memoryReqLabel}: <strong>{model.minMemoryGB}GB</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <HardDrive className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              {copy.diskLabel}: <strong>{model.diskSizeGB} GB</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              {copy.downloadTimeLabel}:{' '}
              <strong>
                ~{recommendation.downloadMinutesAt100Mbps} {copy.minUnit}
              </strong>
            </span>
          </div>
        </div>

        {/* Contextual Tips & Warnings */}
        <div className="mt-3 space-y-1.5 text-xs">
          {status !== 'too-heavy' && (
            <p
              className={`flex items-start gap-1.5 ${
                recommendation.longPdfWarning
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {recommendation.longPdfWarning
                  ? copy.longPdfWarning
                  : copy.shortChatOk}
              </span>
            </p>
          )}

          {recommendation.showAmdIntelCloudTip && (
            <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.amdIntelWindowsTip}</span>
            </p>
          )}

          {recommendation.showPowerAdapterTip && (
            <p className="flex items-start gap-1.5 text-slate-500 dark:text-slate-400">
              <BatteryCharging className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.powerAdapterTip}</span>
            </p>
          )}

          {recommendation.showCloseBackgroundAppsTip && (
            <p className="flex items-start gap-1.5 text-slate-500 dark:text-slate-400">
              <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.closeAppsTip}</span>
            </p>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <button
          type="button"
          onClick={() => onOpenInstall(model)}
          data-testid={`install-btn-${model.slug}`}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>{copy.installButton}</span>
        </button>

        <Link
          href={`/${locale}/model/${model.slug}/`}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-200"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.detailsLink}</span>
        </Link>
      </div>
    </article>
  );
}
