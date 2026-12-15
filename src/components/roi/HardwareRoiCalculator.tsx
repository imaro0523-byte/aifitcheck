'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Flame,
  MessageSquareQuote,
  RefreshCw,
  Scale,
  Server,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TriangleAlert,
  Zap,
} from 'lucide-react';
import type {
  CloudAiService,
  DeviceSpec,
  HardwareRoiCatalog,
  Locale,
  LocalModelSpec,
  ModelRecommendation,
} from '@/types/schema';
import {
  buildHybridDiagnosisReport,
  buildProfileFromDevice,
} from '@/lib/calculator';
import { pickText } from '@/lib/i18n';
import {
  CLOUD_SUBSCRIPTION_PRESETS,
  getRoiPresetBySlug,
  getRoiUiCopy,
  ROI_MATCHUP_PRESETS,
  type HardwareRoiPreset,
} from '@/lib/roi-data';

interface HardwareRoiCalculatorProps {
  locale: Locale;
  devices: DeviceSpec[];
  models: LocalModelSpec[];
  cloudServices: CloudAiService[];
  hardwareCatalog: HardwareRoiCatalog;
}

interface ComputedMachineMetrics {
  preset: HardwareRoiPreset;
  device: DeviceSpec;
  price: number;
  monthlyPowerCost: number;
  cumulativePowerCost: number;
  totalTco: number;
  netDiffVsCloud: number;
  breakEvenMonths: number | null;
  usableMemoryGB: number;
  runnableCount: number;
  optimalCount: number;
  totalModelsCount: number;
  topChat: ModelRecommendation | null;
  topCoding: ModelRecommendation | null;
  topImage: ModelRecommendation | null;
}

type CurrencyCode = 'USD' | 'KRW' | 'CNY' | 'TWD' | 'VND' | 'IDR' | 'THB';

interface CurrencyConfig {
  code: CurrencyCode;
  label: string;
  rateFromUsd: number;
  priceStep: number;
  elecStep: number;
  cloudStep: number;
  defaultElecPerKwh: number;
}

const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', label: 'USD ($)', rateFromUsd: 1, priceStep: 50, elecStep: 0.02, cloudStep: 5, defaultElecPerKwh: 0.16 },
  KRW: { code: 'KRW', label: 'KRW (₩)', rateFromUsd: 1450, priceStep: 50000, elecStep: 10, cloudStep: 5000, defaultElecPerKwh: 200 },
  CNY: { code: 'CNY', label: 'CNY (¥)', rateFromUsd: 7.25, priceStep: 200, elecStep: 0.1, cloudStep: 20, defaultElecPerKwh: 0.6 },
  TWD: { code: 'TWD', label: 'TWD (NT$)', rateFromUsd: 32.5, priceStep: 1000, elecStep: 0.5, cloudStep: 100, defaultElecPerKwh: 3.5 },
  VND: { code: 'VND', label: 'VND (₫)', rateFromUsd: 25400, priceStep: 500000, elecStep: 200, cloudStep: 50000, defaultElecPerKwh: 2500 },
  IDR: { code: 'IDR', label: 'IDR (Rp)', rateFromUsd: 15900, priceStep: 500000, elecStep: 100, cloudStep: 50000, defaultElecPerKwh: 1500 },
  THB: { code: 'THB', label: 'THB (฿)', rateFromUsd: 34.5, priceStep: 1000, elecStep: 0.5, cloudStep: 100, defaultElecPerKwh: 4.5 },
};

function defaultCurrencyForLocale(locale: Locale): CurrencyCode {
  if (locale === 'ko') return 'KRW';
  if (locale === 'zh-cn') return 'CNY';
  if (locale === 'zh-tw') return 'TWD';
  if (locale === 'vi') return 'VND';
  if (locale === 'id') return 'IDR';
  if (locale === 'th') return 'THB';
  return 'USD';
}

function convertPresetPrice(preset: HardwareRoiPreset, currency: CurrencyCode): number {
  if (currency === 'USD') return preset.priceUsd;
  if (currency === 'KRW') return preset.priceKrw;
  const cfg = CURRENCIES[currency];
  return Math.round((preset.priceUsd * cfg.rateFromUsd) / cfg.priceStep) * cfg.priceStep;
}

function convertCloudPreset(
  cp: { monthlyUsd: number; monthlyKrw: number },
  currency: CurrencyCode,
): number {
  if (currency === 'USD') return cp.monthlyUsd;
  if (currency === 'KRW') return cp.monthlyKrw;
  const cfg = CURRENCIES[currency];
  return Math.round((cp.monthlyUsd * cfg.rateFromUsd) / cfg.cloudStep) * cfg.cloudStep;
}

function formatMoney(amount: number, currency: CurrencyCode): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? '-' : '';
  switch (currency) {
    case 'KRW':
      if (abs >= 10000) {
        const man = Math.round(abs / 1000) / 10;
        const manStr = Number.isInteger(man) ? man.toLocaleString('en-US') : man.toFixed(1);
        return `${sign}${manStr}만 원`;
      }
      return `${sign}${abs.toLocaleString('en-US')}원`;
    case 'CNY':
      return `${sign}¥${abs.toLocaleString('en-US')}`;
    case 'TWD':
      return `${sign}NT$${abs.toLocaleString('en-US')}`;
    case 'VND':
      if (abs >= 1_000_000) {
        const tr = Math.round(abs / 100_000) / 10;
        return `${sign}${tr.toLocaleString('en-US')}tr ₫`;
      }
      if (abs >= 1000) {
        return `${sign}${Math.round(abs / 1000).toLocaleString('en-US')}k ₫`;
      }
      return `${sign}${abs.toLocaleString('en-US')}₫`;
    case 'IDR':
      if (abs >= 1_000_000) {
        const jt = Math.round(abs / 100_000) / 10;
        return `${sign}Rp${jt.toLocaleString('en-US')}jt`;
      }
      if (abs >= 1000) {
        return `${sign}Rp${Math.round(abs / 1000).toLocaleString('en-US')}rb`;
      }
      return `${sign}Rp${abs.toLocaleString('en-US')}`;
    case 'THB':
      return `${sign}฿${abs.toLocaleString('en-US')}`;
    default:
      return `${sign}$${abs.toLocaleString('en-US')}`;
  }
}

function formatSpeed(rec: ModelRecommendation | null): string {
  if (!rec) return '-';
  const val = rec.estimatedSpeed;
  switch (rec.model.speedUnit) {
    case 'tok/s':
      return `${val} tok/s`;
    case 'sec/img':
      return `${val}s/img`;
    case 'realtime-x':
      return `${val}x RT`;
    case 'sec/clip':
      return `${val}s/clip`;
    default:
      return String(val);
  }
}

export function HardwareRoiCalculator({
  locale,
  devices,
  models,
  cloudServices,
  hardwareCatalog,
}: HardwareRoiCalculatorProps) {
  const localCurrency = defaultCurrencyForLocale(locale);
  const [currency, setCurrency] = useState<CurrencyCode>(localCurrency);
  const currCfg = CURRENCIES[currency];
  const copy = getRoiUiCopy(locale);
  const calculatorRef = useRef<HTMLDivElement>(null);

  const presets = hardwareCatalog.presets;

  const deviceMap = useMemo(() => {
    const map = new Map<string, DeviceSpec>();
    for (const d of devices) map.set(d.slug, d);
    return map;
  }, [devices]);

  const [primarySlug, setPrimarySlug] = useState<string>('mac-mini-m4-24gb');
  const [compareSlug, setCompareSlug] = useState<string>('nvidia-dgx-spark-128gb');

  const initialPrimary = getRoiPresetBySlug('mac-mini-m4-24gb');
  const initialCompare = getRoiPresetBySlug('nvidia-dgx-spark-128gb');

  const [primaryPrice, setPrimaryPrice] = useState<number>(
    convertPresetPrice(initialPrimary, localCurrency),
  );
  const [comparePrice, setComparePrice] = useState<number>(
    convertPresetPrice(initialCompare, localCurrency),
  );
  const [dailyHours, setDailyHours] = useState<number>(3);
  const [server24x7, setServer24x7] = useState<boolean>(false);
  const [electricityRate, setElectricityRate] = useState<number>(
    CURRENCIES[localCurrency].defaultElecPerKwh,
  );
  const [horizonYears, setHorizonYears] = useState<number>(3);
  const [cloudPresetId, setCloudPresetId] = useState<string>('dual-40');
  const [monthlyCloudSpend, setMonthlyCloudSpend] = useState<number>(
    convertCloudPreset(
      CLOUD_SUBSCRIPTION_PRESETS.find((c) => c.id === 'dual-40') ?? {
        monthlyUsd: 40,
        monthlyKrw: 58000,
      },
      localCurrency,
    ),
  );

  const switchCurrency = (next: CurrencyCode) => {
    if (next === currency) return;
    setCurrency(next);
    const p1 = presets.find((x) => x.deviceSlug === primarySlug) ?? getRoiPresetBySlug(primarySlug);
    const p2 = presets.find((x) => x.deviceSlug === compareSlug) ?? getRoiPresetBySlug(compareSlug);
    setPrimaryPrice(convertPresetPrice(p1, next));
    setComparePrice(convertPresetPrice(p2, next));
    setElectricityRate(CURRENCIES[next].defaultElecPerKwh);
    const cp = CLOUD_SUBSCRIPTION_PRESETS.find((c) => c.id === cloudPresetId);
    if (cp) {
      setMonthlyCloudSpend(convertCloudPreset(cp, next));
    } else {
      const usdApprox = monthlyCloudSpend / CURRENCIES[currency].rateFromUsd;
      setMonthlyCloudSpend(
        Math.round((usdApprox * CURRENCIES[next].rateFromUsd) / CURRENCIES[next].cloudStep) *
          CURRENCIES[next].cloudStep,
      );
    }
  };

  const selectPrimary = (slug: string) => {
    const p = presets.find((x) => x.deviceSlug === slug) ?? getRoiPresetBySlug(slug);
    setPrimarySlug(slug);
    setPrimaryPrice(convertPresetPrice(p, currency));
  };

  const selectCompare = (slug: string) => {
    const p = presets.find((x) => x.deviceSlug === slug) ?? getRoiPresetBySlug(slug);
    setCompareSlug(slug);
    setComparePrice(convertPresetPrice(p, currency));
  };

  const jumpToCalculatorWith = (slug: string) => {
    selectPrimary(slug);
    calculatorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applyMatchup = (matchupId: string) => {
    const m = ROI_MATCHUP_PRESETS.find((x) => x.id === matchupId);
    if (!m) return;
    selectPrimary(m.primarySlug);
    selectCompare(m.compareSlug);
    const cp = CLOUD_SUBSCRIPTION_PRESETS.find((c) => c.id === m.cloudPresetId);
    if (cp) {
      setCloudPresetId(cp.id);
      setMonthlyCloudSpend(convertCloudPreset(cp, currency));
    }
  };

  const selectCloudPreset = (presetId: string) => {
    const cp = CLOUD_SUBSCRIPTION_PRESETS.find((c) => c.id === presetId);
    if (!cp) return;
    setCloudPresetId(cp.id);
    setMonthlyCloudSpend(convertCloudPreset(cp, currency));
  };

  const horizonMonths = horizonYears * 12;
  const totalCloudCost = monthlyCloudSpend * horizonMonths;

  const computeMetrics = useMemo(() => {
    return (slug: string, customPrice: number): ComputedMachineMetrics | null => {
      const preset =
        presets.find((x) => x.deviceSlug === slug) ?? getRoiPresetBySlug(slug);
      const device = deviceMap.get(slug);
      if (!device) return null;

      const activeKwhPerDay = (preset.loadWatts * dailyHours) / 1000;
      const idleHours = server24x7 ? Math.max(0, 24 - dailyHours) : 0;
      const idleKwhPerDay = (preset.idleWatts * idleHours) / 1000;
      const monthlyKwh = (activeKwhPerDay + idleKwhPerDay) * 30.4;
      const monthlyPowerCost = monthlyKwh * Math.max(0, electricityRate);
      const cumulativePowerCost = monthlyPowerCost * horizonMonths;
      const safePrice = Math.max(0, customPrice);
      const totalTco = safePrice + cumulativePowerCost;
      const netDiffVsCloud = totalCloudCost - totalTco;

      const monthlyNetSavings = monthlyCloudSpend - monthlyPowerCost;
      let breakEvenMonths: number | null = null;
      if (monthlyNetSavings > 0 && safePrice > 0) {
        const months = Math.ceil(safePrice / monthlyNetSavings);
        breakEvenMonths = months <= 180 ? months : null;
      } else if (safePrice === 0 && monthlyNetSavings > 0) {
        breakEvenMonths = 1;
      }

      const profile = buildProfileFromDevice(device);
      const report = buildHybridDiagnosisReport(profile, models, cloudServices);

      const pickBest = (list: ModelRecommendation[]): ModelRecommendation | null => {
        const runnable = list.filter(
          (r) => r.status === 'optimal' || r.status === 'runnable',
        );
        if (runnable.length === 0) return null;
        return [...runnable].sort(
          (a, b) =>
            b.model.parameterCountB - a.model.parameterCountB ||
            b.model.minMemoryGB - a.model.minMemoryGB,
        )[0];
      };

      const desktopModels = models.filter((m) => m.category !== 'mobile');

      return {
        preset,
        device,
        price: safePrice,
        monthlyPowerCost,
        cumulativePowerCost,
        totalTco,
        netDiffVsCloud,
        breakEvenMonths,
        usableMemoryGB: report.usableMemoryGB,
        runnableCount: report.runnableCount,
        optimalCount: report.optimalCount,
        totalModelsCount: desktopModels.length,
        topChat: pickBest(report.recommendationsByCategory.chat),
        topCoding: pickBest(report.recommendationsByCategory.coding),
        topImage: pickBest(report.recommendationsByCategory.image),
      };
    };
  }, [
    cloudServices,
    dailyHours,
    deviceMap,
    electricityRate,
    horizonMonths,
    models,
    monthlyCloudSpend,
    presets,
    server24x7,
    totalCloudCost,
  ]);

  const primary = useMemo(
    () => computeMetrics(primarySlug, primaryPrice),
    [computeMetrics, primaryPrice, primarySlug],
  );
  const compare = useMemo(
    () => computeMetrics(compareSlug, comparePrice),
    [comparePrice, compareSlug, computeMetrics],
  );

  if (!primary || !compare) return null;

  const maxBarCost = Math.max(primary.totalTco, compare.totalTco, totalCloudCost, 1);

  const formatBreakEven = (months: number | null) => {
    if (months === null) return copy.neverBreakEvenLabel;
    if (months < 12) return `${months}${copy.monthsSuffix}`;
    const yrs = (months / 12).toFixed(1);
    return `${months}${copy.monthsSuffix} (${yrs}${copy.yearsSuffix})`;
  };

  const verdictKind: 'hw' | 'hybrid' | 'cloud' =
    primary.breakEvenMonths !== null && primary.breakEvenMonths <= horizonMonths
      ? 'hw'
      : primary.breakEvenMonths !== null && primary.breakEvenMonths <= 60
        ? 'hybrid'
        : 'cloud';

  return (
    <div className="space-y-8">
      {/* 1. Plain-Language Reddit & Real-User Local vs Cloud Level Guide */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-2.5">
          <MessageSquareQuote
            className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl dark:text-white">
              {copy.redditGuideTitle}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-400">
              {copy.redditGuideSubtitle}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {hardwareCatalog.communityTierReviews.map((tier) => (
            <article
              key={tier.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                    {pickText(tier.badge, locale)}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {tier.sourcesLabel}
                  </span>
                </div>

                <h3 className="mt-2.5 text-base font-extrabold text-slate-900 dark:text-white">
                  {pickText(tier.tierName, locale)}
                </h3>

                {/* Cloud AI Parity Bar */}
                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-600 dark:text-slate-300">
                      {copy.cloudParityTitle}
                    </span>
                    <span className="font-black text-blue-600 dark:text-blue-400">
                      {tier.cloudParityPercent}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-teal-500"
                      style={{ width: `${tier.cloudParityPercent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    {pickText(tier.cloudParityLabel, locale)}
                  </p>
                </div>

                {/* Representative Local Models */}
                <div className="mt-3">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {copy.repModelsLabel}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {tier.representativeModels.map((m) => (
                      <span
                        key={m}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Reddit Real-User Consensus */}
                <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {pickText(tier.redditSummary, locale)}
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-emerald-50/70 p-2.5 text-[11px] leading-snug text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-200">
                    <p className="flex items-center gap-1 font-extrabold">
                      <ThumbsUp className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{copy.prosLabel}</span>
                    </p>
                    <p className="mt-1">{pickText(tier.pros, locale)}</p>
                  </div>
                  <div className="rounded-lg bg-amber-50/70 p-2.5 text-[11px] leading-snug text-amber-950 dark:bg-amber-950/30 dark:text-amber-200">
                    <p className="flex items-center gap-1 font-extrabold">
                      <ThumbsDown className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>{copy.consLabel}</span>
                    </p>
                    <p className="mt-1">{pickText(tier.cons, locale)}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-2">
                <button
                  type="button"
                  onClick={() => jumpToCalculatorWith(tier.presetSlug)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-extrabold text-blue-700 transition hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
                >
                  <span>{copy.testInCalcCta}</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 2. Quick Matchups Anchor */}
      <div ref={calculatorRef} className="scroll-mt-24 space-y-8">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            <Flame className="h-4 w-4" aria-hidden="true" />
            <span>{copy.quickMatchupsTitle}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {ROI_MATCHUP_PRESETS.map((m) => {
              const active =
                primarySlug === m.primarySlug && compareSlug === m.compareSlug;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => applyMatchup(m.id)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {pickText(m.label, locale)}
                </button>
              );
            })}
          </div>
        </section>

        {/* Hardware A & B Pickers */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {[
            {
              role: 'A' as const,
              title: copy.selectPrimaryLabel,
              selectedSlug: primarySlug,
              onSelect: selectPrimary,
              accentBorder: 'border-blue-600 ring-2 ring-blue-600/20',
              badgeBg: 'bg-blue-600 text-white',
            },
            {
              role: 'B' as const,
              title: copy.selectCompareLabel,
              selectedSlug: compareSlug,
              onSelect: selectCompare,
              accentBorder: 'border-emerald-600 ring-2 ring-emerald-600/20',
              badgeBg: 'bg-emerald-600 text-white',
            },
          ].map((panel) => (
            <div
              key={panel.role}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-black ${panel.badgeBg}`}
                  >
                    {panel.role}
                  </span>
                  <span>{panel.title}</span>
                </h2>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {presets.map((preset) => {
                  const dev = deviceMap.get(preset.deviceSlug);
                  if (!dev) return null;
                  const isSelected = panel.selectedSlug === preset.deviceSlug;
                  const priceVal = convertPresetPrice(preset, currency);
                  return (
                    <button
                      key={preset.deviceSlug}
                      type="button"
                      onClick={() => panel.onSelect(preset.deviceSlug)}
                      className={`flex flex-col justify-between rounded-xl border p-3 text-start transition ${
                        isSelected
                          ? `${panel.accentBorder} bg-slate-50 dark:bg-slate-800/80`
                          : 'border-slate-200 bg-white hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-[11px] font-bold text-blue-600 dark:text-blue-400">
                            {pickText(preset.tierTag, locale)}
                          </span>
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {preset.loadWatts}W
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                          {dev.shortName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {dev.vramGB}GB · {dev.memoryBandwidthGBs} GB/s
                        </p>
                      </div>
                      <p className="mt-2 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                        {formatMoney(priceVal, currency)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>

        {/* Interactive Controls */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
              <Calculator className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {copy.settingsTitle}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
              {(['USD', 'KRW', 'CNY', 'TWD', 'VND', 'IDR', 'THB'] as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => switchCurrency(c)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    currency === c
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {CURRENCIES[c].label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                {copy.priceLabel} ({currCfg.code})
              </label>
              <input
                type="number"
                min={0}
                step={currCfg.priceStep}
                value={primaryPrice}
                onChange={(e) =>
                  setPrimaryPrice(Math.max(0, Number(e.target.value) || 0))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                {copy.comparePriceLabel} ({currCfg.code})
              </label>
              <input
                type="number"
                min={0}
                step={currCfg.priceStep}
                value={comparePrice}
                onChange={(e) =>
                  setComparePrice(Math.max(0, Number(e.target.value) || 0))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                {copy.electricityRateLabel} ({currCfg.code}/kWh)
              </label>
              <input
                type="number"
                min={0}
                step={currCfg.elecStep}
                value={electricityRate}
                onChange={(e) =>
                  setElectricityRate(Math.max(0, Number(e.target.value) || 0))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                {copy.horizonLabel}
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {[1, 3, 5].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setHorizonYears(yr)}
                    className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                      horizonYears === yr
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {yr}
                    {copy.yearsSuffix}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 border-t border-slate-100 pt-5 md:grid-cols-2 dark:border-slate-800">
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {copy.dailyHoursLabel}
                </label>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-extrabold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  {dailyHours} {copy.hoursPerDaySuffix}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={12}
                step={1}
                value={dailyHours}
                onChange={(e) => setDailyHours(Number(e.target.value))}
                className="mt-2 w-full accent-blue-600"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                <span>1h</span>
                <span>4h</span>
                <span>8h</span>
                <span>12h</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <Server
                    className="h-4 w-4 text-blue-600 dark:text-blue-400"
                    aria-hidden="true"
                  />
                  <span>{copy.server24x7Label}</span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {copy.server24x7Hint}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={server24x7}
                onClick={() => setServer24x7((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                  server24x7 ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                    server24x7 ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {copy.cloudTierLabel}
              </span>
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {copy.customCloudLabel}:
                </label>
                <input
                  type="number"
                  min={0}
                  step={currCfg.cloudStep}
                  value={monthlyCloudSpend}
                  onChange={(e) => {
                    setCloudPresetId('custom');
                    setMonthlyCloudSpend(Math.max(0, Number(e.target.value) || 0));
                  }}
                  className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {CLOUD_SUBSCRIPTION_PRESETS.map((cp) => {
                const active = cloudPresetId === cp.id;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => selectCloudPreset(cp.id)}
                    className={`rounded-xl border p-3 text-start transition ${
                      active
                        ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/40 dark:bg-amber-950/30'
                        : 'border-slate-200 bg-slate-50/60 hover:border-amber-400 dark:border-slate-800 dark:bg-slate-950/50'
                    }`}
                  >
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {pickText(cp.label, locale)}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {pickText(cp.detail, locale)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* TCO Visual Comparison */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
              <Scale className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {copy.tcoComparisonTitle} ({horizonYears}
                {copy.yearsSuffix} · {horizonMonths}
                {copy.monthsSuffix})
              </h2>
            </div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              Cloud: {formatMoney(monthlyCloudSpend, currency)}
              {copy.perMonthSuffix} → {formatMoney(totalCloudCost, currency)}
            </span>
          </div>

          <div className="mt-6 space-y-4">
            {[
              {
                key: 'A',
                label: `[A] ${primary.device.shortName}`,
                upfront: primary.price,
                power: primary.cumulativePowerCost,
                total: primary.totalTco,
                barColor: 'bg-blue-600',
                powerColor: 'bg-blue-300 dark:bg-blue-400',
              },
              {
                key: 'B',
                label: `[B] ${compare.device.shortName}`,
                upfront: compare.price,
                power: compare.cumulativePowerCost,
                total: compare.totalTco,
                barColor: 'bg-emerald-600',
                powerColor: 'bg-emerald-300 dark:bg-emerald-400',
              },
              {
                key: 'CLOUD',
                label: `${copy.cloudTotalLabel} (${horizonYears}${copy.yearsSuffix})`,
                upfront: totalCloudCost,
                power: 0,
                total: totalCloudCost,
                barColor: 'bg-amber-500',
                powerColor: 'bg-amber-300',
              },
            ].map((row) => {
              const upfrontPct = Math.min(100, (row.upfront / maxBarCost) * 100);
              const powerPct = Math.min(
                100 - upfrontPct,
                (row.power / maxBarCost) * 100,
              );
              return (
                <div key={row.key}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {row.label}
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {formatMoney(row.total, currency)}
                      {row.power > 0 && (
                        <span className="ms-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          ({copy.hardwareUpfrontLabel}{' '}
                          {formatMoney(row.upfront, currency)} +{' '}
                          {copy.cumulativePowerLabel} {formatMoney(row.power, currency)})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 flex h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full transition-all duration-300 ${row.barColor}`}
                      style={{ width: `${Math.max(2, upfrontPct)}%` }}
                    />
                    {row.power > 0 && (
                      <div
                        className={`h-full transition-all duration-300 ${row.powerColor}`}
                        style={{ width: `${Math.max(0.8, powerPct)}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { tag: 'A', data: primary, ring: 'border-blue-200 dark:border-blue-900/60' },
              { tag: 'B', data: compare, ring: 'border-emerald-200 dark:border-emerald-900/60' },
            ].map(({ tag, data, ring }) => {
              const saves = data.netDiffVsCloud >= 0;
              return (
                <div
                  key={tag}
                  className={`rounded-xl border ${ring} bg-slate-50/70 p-4 dark:bg-slate-950/60`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      [{tag}] {data.device.shortName}
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        saves
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {saves ? copy.savesMoneyLabel : copy.costsMoreLabel}{' '}
                      {formatMoney(Math.abs(data.netDiffVsCloud), currency)}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-white p-2.5 dark:bg-slate-900">
                      <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                        {copy.monthlyPowerLabel}
                      </dt>
                      <dd className="mt-0.5 flex items-center gap-1 font-extrabold text-slate-900 dark:text-white">
                        <Zap className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                        {formatMoney(data.monthlyPowerCost, currency)}
                        {copy.perMonthSuffix}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-white p-2.5 dark:bg-slate-900">
                      <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                        {copy.breakEvenLabel}
                      </dt>
                      <dd className="mt-0.5 font-extrabold text-blue-700 dark:text-blue-400">
                        {formatBreakEven(data.breakEvenMonths)}
                      </dd>
                    </div>
                  </dl>
                </div>
              );
            })}
          </div>

          <div
            className={`mt-5 rounded-xl border p-4 ${
              verdictKind === 'hw'
                ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
                : verdictKind === 'hybrid'
                  ? 'border-amber-300 bg-amber-50/70 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100'
                  : 'border-blue-300 bg-blue-50/70 text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100'
            }`}
          >
            <div className="flex items-start gap-3">
              {verdictKind === 'hw' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : verdictKind === 'hybrid' ? (
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
              )}
              <div className="text-xs leading-relaxed sm:text-sm">
                <p className="font-extrabold">
                  {copy.verdictTitle} — {primary.device.shortName}
                </p>
                <p className="mt-1">
                  {verdictKind === 'hw'
                    ? copy.verdictHwWin
                    : verdictKind === 'hybrid'
                      ? copy.verdictHybridWin
                      : copy.verdictCloudWin}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Live Local AI Capability Comparison */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
            <Cpu className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {copy.capabilityTitle}
            </h2>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {[
              { tag: 'A', data: primary, badgeClass: 'bg-blue-600 text-white' },
              { tag: 'B', data: compare, badgeClass: 'bg-emerald-600 text-white' },
            ].map(({ tag, data, badgeClass }) => (
              <div
                key={tag}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-black ${badgeClass}`}
                    >
                      {tag}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {data.device.name}
                    </h3>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {copy.usableMemLabel}
                      </p>
                      <p className="mt-0.5 text-sm font-black text-blue-600 dark:text-blue-400">
                        {data.usableMemoryGB} GB
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {copy.bandwidthLabel}
                      </p>
                      <p className="mt-0.5 text-sm font-black text-slate-900 dark:text-white">
                        {data.device.memoryBandwidthGBs} GB/s
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {copy.runnableModelsLabel}
                      </p>
                      <p className="mt-0.5 text-sm font-black text-emerald-600 dark:text-emerald-400">
                        {data.runnableCount} / {models.length}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-start justify-between gap-2">
                      <span className="shrink-0 font-semibold text-slate-500 dark:text-slate-400">
                        {copy.maxLocalTierLabel}
                      </span>
                      <span className="text-end font-extrabold text-slate-900 dark:text-white">
                        {pickText(data.preset.maxModelSummary, locale)}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="shrink-0 font-semibold text-slate-500 dark:text-slate-400">
                        {copy.cloudEquivLabel}
                      </span>
                      <span className="text-end font-bold text-indigo-600 dark:text-indigo-400">
                        {pickText(data.preset.cloudEquivalentSummary, locale)}
                      </span>
                    </div>
                    <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                      <div className="flex items-center justify-between py-0.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          {copy.topChatLabel}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {data.topChat
                            ? `${data.topChat.model.name} (${formatSpeed(data.topChat)})`
                            : '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-0.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          {copy.topCodingLabel}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {data.topCoding
                            ? `${data.topCoding.model.name} (${formatSpeed(data.topCoding)})`
                            : '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-0.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          {copy.topImageLabel}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {data.topImage
                            ? `${data.topImage.model.name} (${formatSpeed(data.topImage)})`
                            : '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 text-xs leading-relaxed">
                    <p className="rounded-lg bg-emerald-50/70 px-3 py-2 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                      <strong className="me-1.5">{copy.bestForLabel}:</strong>
                      {pickText(data.preset.bestFor, locale)}
                    </p>
                    <p className="rounded-lg bg-amber-50/70 px-3 py-2 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                      <strong className="me-1.5">{copy.caveatLabel}:</strong>
                      {pickText(data.preset.caveat, locale)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-2">
                  <Link
                    href={`/${locale}/device/${data.device.slug}/`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-400"
                  >
                    <span>{copy.viewFullSpecsCta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Auto-Tracked New Hardware & Price Shifts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {copy.watchlistTitle}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {copy.watchlistSubtitle}
              </p>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              {hardwareCatalog.lastSynced} · $1 ≈ {hardwareCatalog.usdToKrw.toLocaleString('en-US')}원
            </span>
          </div>

          {hardwareCatalog.newHardwareWatchlist.length === 0 ? (
            <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              {copy.watchlistEmpty}
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {hardwareCatalog.newHardwareWatchlist.slice(0, 6).map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-teal-500 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                      <span className="rounded bg-teal-100 px-1.5 py-0.5 uppercase text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                        {item.tag === 'apple-silicon'
                          ? 'Apple Silicon'
                          : item.tag === 'nvidia-dgx'
                            ? 'NVIDIA DGX'
                            : 'GPU Price'}
                      </span>
                      <span className="text-slate-400">{item.publishedAt}</span>
                    </div>
                    <h3 className="mt-2 line-clamp-2 text-xs font-extrabold leading-snug text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span className="truncate">{item.source}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-teal-600 dark:text-teal-400">
                      {copy.openArticleCta}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
