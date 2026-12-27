'use client';

import { pickLang } from '@/lib/pick-lang';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpDown,
  Check,
  Cloud,
  Code2,
  Cpu,
  Download,
  Filter,
  HardDrive,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Mic,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type {
  AiGrade,
  AiTrendPlaybook,
  CloudAiService,
  CompatibilityStatus,
  DeepScanParseResult,
  DeviceSpec,
  Dictionary,
  HardwareProfile,
  Locale,
  LocalModelSpec,
  ModelCategory,
  ModelRecommendation,
  MultiGpuCount,
  SpecCardPayload,
  SpeedTier,
} from '@/types/schema';
import { SITE_URL } from '@/lib/site-config';
import { RegionalAccessBanner } from '@/components/RegionalAccessBanner';
import { pickText } from '@/lib/i18n';
import {
  getUiEnhancementsCopy,
  type ModelSortOption,
  type ModelStatusFilter,
} from '@/lib/ui-enhancements-i18n';
import {
  buildHybridDiagnosisReport,
  buildProfileFromDevice,
} from '@/lib/calculator';
import {
  detectHardwareProfile,
  detectMobileEnvironment,
} from '@/lib/hardware-detector';
import { applyDeepScanToProfile } from '@/lib/deep-scan-parser';
import { downloadSpecCardPng, generateSpecCardDataUrl } from '@/lib/spec-card-canvas';
import { DualGpuBanner } from './DualGpuBanner';
import { DevicePicker } from './DevicePicker';
import { ModelCard } from './ModelCard';
import { SafeInstallModal } from './SafeInstallModal';

export type GoalPlaybook = Pick<AiTrendPlaybook, 'title' | 'hardwareReq'>;

interface HomeDashboardProps {
  locale: Locale;
  dict: Dictionary;
  devices: DeviceSpec[];
  models: LocalModelSpec[];
  cloudServices: CloudAiService[];
  /** Playbooks a visitor can arrive from with `?goal=`; passed in so the full catalogue stays out of the browser bundle. */
  goalPlaybooks: GoalPlaybook[];
  /** Static editorial sections rendered between Local AI results and Hybrid Cloud Prescription (so Hybrid sits right above FAQ). */
  midEditorialSlot?: React.ReactNode;
}

interface UrlQuerySyncProps {
  devices: DeviceSpec[];
  onRestoreFromQuery: (profile: HardwareProfile) => void;
  onNoQueryParams: () => void;
  onGoalFromQuery: (goalId: string | null) => void;
}

/**
 * Isolated component using useSearchParams() — MUST remain wrapped in <Suspense>
 * for Next.js static export compliance.
 */
function UrlQuerySync({
  devices,
  onRestoreFromQuery,
  onNoQueryParams,
  onGoalFromQuery,
}: UrlQuerySyncProps) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const deviceParam = searchParams.get('device');
    const ramParam = searchParams.get('ram');
    const gpusParam = searchParams.get('gpus');
    const goalParam = searchParams.get('goal');

    onGoalFromQuery(goalParam ? goalParam.trim().toLowerCase() : null);

    if (deviceParam) {
      const matched = devices.find(
        (d) => d.slug.toLowerCase() === deviceParam.trim().toLowerCase()
      );
      if (matched) {
        const parsedRam = ramParam ? Number(ramParam) : undefined;
        const validRam =
          parsedRam && Number.isFinite(parsedRam) && parsedRam >= 2 && parsedRam <= 512
            ? Math.round(parsedRam)
            : matched.defaultRamGB;
        const parsedGpus = Number(gpusParam);
        const validGpus: MultiGpuCount =
          matched.supportsMultiGpu && (parsedGpus === 2 || parsedGpus === 4)
            ? parsedGpus
            : 1;

        const restored = buildProfileFromDevice(matched, {
          ramGB: validRam,
          gpuCount: validGpus,
          source: 'url-query',
        });
        onRestoreFromQuery(restored);
        return;
      }
    }

    onNoQueryParams();
  }, [searchParams, devices, onRestoreFromQuery, onNoQueryParams, onGoalFromQuery]);

  return null;
}

/**
 * Runs `task` once the page has loaded and the browser is idle, and returns a cancel function.
 * Probing the GPU blocks the page, so it must not compete with the first paint.
 */
function afterPageSettles(task: () => void): () => void {
  let cancelled = false;
  const run = () => {
    if (!cancelled) task();
  };
  const whenIdle = () => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(run, { timeout: 3000 });
    } else {
      window.setTimeout(run, 300); // Safari
    }
  };
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('load', whenIdle);
  };
}

const STATUS_RANK: Record<CompatibilityStatus, number> = {
  optimal: 0,
  runnable: 1,
  'partial-offload': 2,
  'too-heavy': 3,
};

const SPEED_TIER_RANK: Record<SpeedTier, number> = {
  lightning: 0,
  smooth: 1,
  usable: 2,
  'too-slow': 3,
};

function compareBySpeedBest(a: ModelRecommendation, b: ModelRecommendation): number {
  const runnableDiff =
    (a.status === 'too-heavy' ? 1 : 0) - (b.status === 'too-heavy' ? 1 : 0);
  if (runnableDiff !== 0) return runnableDiff;

  const tierDiff = SPEED_TIER_RANK[a.speedTier] - SPEED_TIER_RANK[b.speedTier];
  if (tierDiff !== 0) return tierDiff;

  const lowerIsBetter =
    a.model.speedUnit === 'sec/img' || a.model.speedUnit === 'sec/clip';
  if (a.model.speedUnit === b.model.speedUnit) {
    const valDiff = lowerIsBetter
      ? a.estimatedSpeed - b.estimatedSpeed
      : b.estimatedSpeed - a.estimatedSpeed;
    if (valDiff !== 0) return valDiff;
  }
  return a.model.popularityRank - b.model.popularityRank;
}

function gradeBadgeColor(grade: AiGrade): string {
  switch (grade) {
    case 'S':
    case 'A':
      return 'bg-emerald-500 text-white';
    case 'B':
      return 'bg-blue-600 text-white';
    case 'C':
    case 'D':
      return 'bg-amber-500 text-white';
    default:
      return 'bg-red-500 text-white';
  }
}

export function HomeDashboard({
  locale,
  dict,
  devices,
  models,
  cloudServices,
  goalPlaybooks,
  midEditorialSlot,
}: HomeDashboardProps) {
  // Deterministic initial profile matching SSR + first hydration render (zero mismatch)
  const initialDevice = useMemo(
    () => devices.find((d) => d.slug === 'rtx-4060-8gb') ?? devices[0],
    [devices]
  );

  const [profile, setProfile] = useState<HardwareProfile>(() =>
    buildProfileFromDevice(initialDevice, { source: 'manual-selection' })
  );
  const [detectedProfile, setDetectedProfile] = useState<HardwareProfile | null>(null);
  const [isPresetActive, setIsPresetActive] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [activeTab, setActiveTab] = useState<ModelCategory>('chat');
  const [statusFilter, setStatusFilter] = useState<ModelStatusFilter>('all');
  const [sortBy, setSortBy] = useState<ModelSortOption>('popularity');
  const [isMobileClient, setIsMobileClient] = useState(false);
  const [selectedInstallModel, setSelectedInstallModel] =
    useState<LocalModelSpec | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [cardStatus, setCardStatus] = useState<'idle' | 'generating' | 'done'>('idle');
  const [lastCardPreview, setLastCardPreview] = useState<string | null>(null);
  const [activeGoalId, setActiveGoalId] = useState<string | null>(null);

  const activeGoalPlaybook = useMemo(() => {
    if (!activeGoalId) return null;
    return (
      goalPlaybooks.find(
        (p) => p.hardwareReq?.goalId === activeGoalId
      ) ?? null
    );
  }, [activeGoalId, goalPlaybooks]);

  const handleGoalFromQuery = useCallback((goalId: string | null) => {
    setActiveGoalId(goalId);
    if (!goalId) return;
    const pb = goalPlaybooks.find(
      (p) => p.hardwareReq?.goalId === goalId
    );
    if (pb?.hardwareReq?.preferredTab) {
      setActiveTab(pb.hardwareReq.preferredTab);
    }
  }, [goalPlaybooks]);

  const uiCopy = useMemo(() => getUiEnhancementsCopy(locale), [locale]);

  const scanId = useRef(0);
  const cancelPendingScan = useRef<() => void>(() => {});

  /** Drops a waiting or running scan, so a late result cannot overwrite what the visitor chose. */
  const discardScan = useCallback(() => {
    scanId.current += 1;
    cancelPendingScan.current();
    setScanning(false);
  }, []);

  const runLiveScan = useCallback(async () => {
    const id = ++scanId.current;
    setScanning(true);
    try {
      const detected = await detectHardwareProfile(devices, { runBenchmark: true });
      if (id !== scanId.current) return;
      setDetectedProfile(detected);
      setProfile(detected);
      setIsPresetActive(false);
    } finally {
      if (id === scanId.current) setScanning(false);
    }
  }, [devices]);

  // Mobile auto-pin strictly inside useEffect for zero hydration errors
  useEffect(() => {
    const mobile = detectMobileEnvironment();
    setIsMobileClient(mobile);
    if (mobile) {
      setActiveTab('mobile');
    }
  }, []);

  useEffect(() => () => cancelPendingScan.current(), []);

  const handleRestoreFromQuery = useCallback((restored: HardwareProfile) => {
    discardScan();
    setProfile(restored);
    setIsPresetActive(true);
  }, [discardScan]);

  const handleNoQueryParams = useCallback(() => {
    cancelPendingScan.current();
    setScanning(true); // the example result on screen is not the visitor's own yet
    cancelPendingScan.current = afterPageSettles(() => void runLiveScan());
  }, [runLiveScan]);

  const report = useMemo(
    () => buildHybridDiagnosisReport(profile, models, cloudServices),
    [profile, models, cloudServices]
  );

  const orderedTabs: ModelCategory[] = useMemo(() => {
    const base: ModelCategory[] = ['chat', 'coding', 'image', 'voice-video', 'mobile'];
    if (isMobileClient) {
      return ['mobile', 'chat', 'coding', 'image', 'voice-video'];
    }
    return base;
  }, [isMobileClient]);

  const tabMeta: Record<ModelCategory, { label: string; icon: React.ReactNode }> = {
    chat: { label: dict.tabs.chat, icon: <MessageSquare className="h-4 w-4" /> },
    coding: { label: dict.tabs.coding, icon: <Code2 className="h-4 w-4" /> },
    image: { label: dict.tabs.image, icon: <ImageIcon className="h-4 w-4" /> },
    'voice-video': { label: dict.tabs.voiceVideo, icon: <Mic className="h-4 w-4" /> },
    mobile: { label: dict.tabs.mobile, icon: <Smartphone className="h-4 w-4" /> },
  };

  const handleSelectDevice = (device: DeviceSpec) => {
    discardScan();
    setProfile(
      buildProfileFromDevice(device, {
        ramGB: device.defaultRamGB,
        gpuCount: 1,
        source: 'manual-selection',
      })
    );
    setIsPresetActive(true);
  };

  const handleResetToDetected = useCallback(() => {
    if (detectedProfile) {
      setProfile(detectedProfile);
      setIsPresetActive(false);
    } else {
      void runLiveScan();
    }
  }, [detectedProfile, runLiveScan]);

  const handleChangeRam = (newRam: number) => {
    setProfile((prev) => ({
      ...prev,
      ramGB: newRam,
      vramGB:
        prev.memoryType === 'unified-memory' || prev.memoryType === 'mobile-ram'
          ? newRam
          : prev.vramGB,
    }));
  };

  const handleChangeGpuCount = (count: MultiGpuCount) => {
    setProfile((prev) => ({ ...prev, gpuCount: count }));
  };

  const handleApplyDeepScan = (parsed: DeepScanParseResult) => {
    discardScan();
    setProfile((prev) => {
      const updated = applyDeepScanToProfile(prev, parsed, devices);
      setDetectedProfile(updated);
      return updated;
    });
    setIsPresetActive(false);
  };

  const handleCopyShareUrl = async () => {
    const params = new URLSearchParams();
    if (profile.deviceSlug) params.set('device', profile.deviceSlug);
    params.set('ram', String(profile.ramGB));
    if (profile.gpuCount > 1) params.set('gpus', String(profile.gpuCount));

    const origin =
      typeof window !== 'undefined' ? window.location.origin : SITE_URL;
    const url = `${origin}/${locale}/?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const buildSpecPayload = (): SpecCardPayload => {
    const topRec =
      report.recommendationsByCategory.chat.find((r) => r.status !== 'too-heavy') ??
      report.recommendationsByCategory.mobile.find((r) => r.status !== 'too-heavy') ??
      report.recommendationsByCategory.chat[0];

    const speedLabel = topRec
      ? `${topRec.estimatedSpeed} ${topRec.model.speedUnit}`
      : 'Cloud AI Recommended';

    return {
      locale,
      deviceName: profile.gpuName,
      ramGB: profile.ramGB,
      vramGB: profile.vramGB,
      gpuCount: profile.gpuCount,
      score: report.score,
      grade: report.grade,
      tier: report.tier,
      topModelName: topRec ? topRec.model.name : 'Free Cloud AI Combo',
      topModelCloudEquiv: topRec ? topRec.model.cloudEquivalent : 'Gemini + Gemini Notebook Free',
      topSpeedLabel: speedLabel,
      siteUrl: SITE_URL,
      labels: dict.specCard,
    };
  };

  const handleDownloadSpecCard = () => {
    setCardStatus('generating');
    try {
      const payload = buildSpecPayload();
      const dataUrl = generateSpecCardDataUrl(payload);
      if (dataUrl) {
        setLastCardPreview(dataUrl);
      }
      downloadSpecCardPng(
        payload,
        `aispeclab-${profile.deviceSlug || 'spec'}-${report.grade}.png`
      );
      setCardStatus('done');
      window.setTimeout(() => setCardStatus('idle'), 2500);
    } catch {
      setCardStatus('idle');
    }
  };

  const scrollToPicker = () => {
    setPickerOpen(true);
    window.setTimeout(() => {
      const el = document.getElementById('device-picker');
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const input = document.getElementById('device-search-input');
      if (input instanceof HTMLInputElement) input.focus();
    }, 60);
  };

  const activeRecommendations = useMemo(
    () => report.recommendationsByCategory[activeTab] ?? [],
    [report.recommendationsByCategory, activeTab]
  );

  const filterCounts = useMemo(() => {
    let runnable = 0;
    let optimal = 0;
    let tooHeavy = 0;
    for (const r of activeRecommendations) {
      if (r.status === 'optimal') optimal++;
      if (r.status === 'too-heavy') tooHeavy++;
      else runnable++;
    }
    return {
      all: activeRecommendations.length,
      'runnable-only': runnable,
      'optimal-only': optimal,
      'too-heavy-only': tooHeavy,
    };
  }, [activeRecommendations]);

  const displayedRecommendations = useMemo(() => {
    const filtered = activeRecommendations.filter((rec) => {
      if (statusFilter === 'runnable-only') return rec.status !== 'too-heavy';
      if (statusFilter === 'optimal-only') return rec.status === 'optimal';
      if (statusFilter === 'too-heavy-only') return rec.status === 'too-heavy';
      return true;
    });

    const sorted = [...filtered];
    switch (sortBy) {
      case 'status-best':
        sorted.sort(
          (a, b) =>
            STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
            a.model.popularityRank - b.model.popularityRank
        );
        break;
      case 'status-heavy':
        sorted.sort(
          (a, b) =>
            STATUS_RANK[b.status] - STATUS_RANK[a.status] ||
            b.model.minMemoryGB - a.model.minMemoryGB
        );
        break;
      case 'disk-asc':
        sorted.sort(
          (a, b) =>
            a.model.diskSizeGB - b.model.diskSizeGB ||
            a.model.minMemoryGB - b.model.minMemoryGB
        );
        break;
      case 'disk-desc':
        sorted.sort(
          (a, b) =>
            b.model.diskSizeGB - a.model.diskSizeGB ||
            b.model.minMemoryGB - a.model.minMemoryGB
        );
        break;
      case 'speed-best':
        sorted.sort(compareBySpeedBest);
        break;
      case 'popularity':
      default:
        break;
    }
    return sorted;
  }, [activeRecommendations, statusFilter, sortBy]);

  const detectedShortName =
    detectedProfile?.matchedDevice?.shortName ??
    (detectedProfile ? detectedProfile.gpuName : null);

  return (
    <div className="space-y-6">
      {/* Static-export safe URL query state restorer */}
      <Suspense fallback={null}>
        <UrlQuerySync
          devices={devices}
          onRestoreFromQuery={handleRestoreFromQuery}
          onNoQueryParams={handleNoQueryParams}
          onGoalFromQuery={handleGoalFromQuery}
        />
      </Suspense>

      {/* Playbook Goal-Specific Hardware Suitability Banner (when arriving via ?goal=...) */}
      {activeGoalPlaybook && activeGoalPlaybook.hardwareReq && (() => {
        const req = activeGoalPlaybook.hardwareReq;
        const usable = report.usableMemoryGB;
        const fitLevel: 'optimal' | 'min' | 'cloud' =
          usable >= req.recommendedUsableGB
            ? 'optimal'
            : usable >= req.minUsableGB
              ? 'min'
              : 'cloud';
        return (
          <section className="rounded-2xl border-2 border-violet-400/80 bg-gradient-to-br from-violet-50 via-white to-blue-50/70 p-5 shadow-sm dark:border-violet-700/80 dark:from-violet-950/40 dark:via-slate-900 dark:to-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
                  <Target className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                    {pickLang(locale, {
                      ko: '선택한 AI 작업 기준 · 내 PC 적합도 판정',
                      en: 'Target Workflow Hardware Fit Check',
                      ja: '選択した作業にハードウェアが適しているか確認',
                      es: 'Comprueba si tu equipo es adecuado para la tarea elegida',
                    })}
                  </p>
                  <h2 className="mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">
                    {pickText(activeGoalPlaybook.title, locale)}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveGoalId(null)}
                aria-label="Close goal banner"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {pickText(req.summary, locale)}
            </p>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/70">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {pickLang(locale, {
                    ko: '작업 권장 안전 메모리',
                    en: 'Recommended Safe Memory',
                    ja: '余裕を見込んだ推奨メモリ容量',
                    es: 'Memoria recomendada con margen de seguridad',
                  })}
                </p>
                <p className="mt-0.5 text-sm font-black text-slate-900 dark:text-white">
                  {req.recommendedUsableGB} GB+{' '}
                  <span className="text-[11px] font-semibold text-slate-400">
                    ({pickLang(locale, {
                      ko: '최소',
                      en: 'min',
                      ja: '最低',
                      es: 'mín.',
                    })} {req.minUsableGB} GB)
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/70">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {pickLang(locale, {
                    ko: '현재 선택/측정된 내 기기',
                    en: 'Your Scanned / Selected Device',
                    ja: 'スキャンまたは選択したデバイス',
                    es: 'Tu dispositivo analizado o seleccionado',
                  })}
                </p>
                <p className="mt-0.5 truncate text-sm font-black text-blue-600 dark:text-blue-400">
                  {usable} GB · {profile.matchedDevice?.shortName ?? profile.gpuName}
                </p>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  fitLevel === 'optimal'
                    ? 'border-emerald-300 bg-emerald-50/80 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : fitLevel === 'min'
                      ? 'border-amber-300 bg-amber-50/80 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                      : 'border-rose-300 bg-rose-50/80 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                }`}
              >
                <p className="text-[11px] font-bold">
                  {pickLang(locale, {
                    ko: '즉시 적합도 판정',
                    en: 'Instant Fit Verdict',
                    ja: '適合性の即時判定',
                    es: 'Resultado inmediato de compatibilidad',
                  })}
                </p>
                <p className="mt-0.5 text-xs font-extrabold">
                  {fitLevel === 'optimal'
                    ? pickLang(locale, {
                      ko: '권장 사양 충족 · 로컬 AI 쾌적 실행!',
                      en: 'Meets Recommended Spec — Smooth Local Run!',
                      ja: '推奨要件を満たしています。ローカルで快適に動きます！',
                      es: 'Cumples los requisitos recomendados. ¡Funciona con fluidez en local!',
                    })
                    : fitLevel === 'min'
                      ? pickLang(locale, {
                        ko: '최소 사양 충족 · 경량 모델/클라우드 병행 권장',
                        en: 'Meets Minimum — Use Lighter Models or Hybrid',
                        ja: '最低要件を満たしています。軽量モデルかクラウドとの併用をおすすめします。',
                        es: 'Cumples los requisitos mínimos. Usa modelos más ligeros o combina el uso local con la nube.',
                      })
                      : pickLang(locale, {
                        ko: '로컬 단독 부족 · 무료 클라우드 조합/장비 비교 추천',
                        en: 'Under Local Spec — Pair Free Cloud or Check Gear',
                        ja: 'ローカル実行の要件を満たしていません。無料のクラウドを併用するか、機器を確認してください。',
                        es: 'No cumples los requisitos locales. Combina tu equipo con la nube gratuita o revisa el hardware.',
                      })}
                </p>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              {req.recommendedDeviceSlug && (
                <Link
                  href={`/${locale}/device/${req.recommendedDeviceSlug}/`}
                  className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-violet-700"
                >
                  <span>
                    {pickLang(locale, {
                      ko: `권장 장비 사양 보기 (${req.recommendedDeviceLabel})`,
                      en: `View Recommended Gear (${req.recommendedDeviceLabel})`,
                      ja: `推奨機器を見る（${req.recommendedDeviceLabel}）`,
                      es: `Ver equipo recomendado (${req.recommendedDeviceLabel})`,
                    })}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
              <Link
                href={`/${locale}/roi/`}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <span>{pickLang(locale, {
                  ko: '장비 vs 구독 비교하기',
                  en: 'Compare PC vs Cloud',
                  ja: 'PCとクラウドを比較',
                  es: 'Compara tu PC con la nube',
                })}</span>
              </Link>
              <Link
                href={`/${locale}/trends/`}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                <span>{pickLang(locale, {
                  ko: '← AI 트렌드 플레이북으로',
                  en: '← Back to AI Trends',
                  ja: '← AIトレンドに戻る',
                  es: '← Volver a las tendencias de IA',
                })}</span>
              </Link>
            </div>
          </section>
        );
      })()}

      {/* Hero + Live Hardware Scanner Dashboard */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-slate-900 px-6 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              {dict.hero.privacyBadge}
            </span>
            <button
              type="button"
              onClick={() => void runLiveScan()}
              disabled={scanning}
              data-testid="rescan-btn"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/25 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{scanning ? dict.hero.scanningStatus : dict.hero.reScanButton}</span>
            </button>
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
            {dict.hero.title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-blue-100 sm:text-base">
            {dict.hero.subtitle}
          </p>
        </div>

        {/* Detected Specs & Score Grid */}
        <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
          {/* Score & Grade Gauge */}
          <div className="flex items-center gap-5 rounded-xl border border-slate-200 bg-slate-50 p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-white shadow-inner ring-4 ring-blue-600/20 dark:bg-slate-900">
              <div className="text-center">
                <p
                  data-testid="score-value"
                  className="text-3xl font-black leading-none text-slate-900 dark:text-white"
                >
                  {report.score}
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  / 100
                </p>
              </div>
              <span
                data-testid="grade-badge"
                className={`absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-black shadow-md ${gradeBadgeColor(
                  report.grade
                )}`}
              >
                {report.grade}
              </span>
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {dict.scanner.scoreLabel}
              </p>
              <p
                data-testid="detected-gpu-name"
                className="mt-1 truncate text-base font-bold text-slate-900 dark:text-white"
                title={profile.gpuName}
              >
                {profile.gpuName}
              </p>
              <p className="mt-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                {dict.scanner.sourceLabels[profile.detectionSource]}
              </p>
              {isPresetActive && (
                <button
                  type="button"
                  onClick={handleResetToDetected}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>{uiCopy.picker.resetToMyPc}</span>
                </button>
              )}
            </div>
          </div>

          {/* Detailed Hardware Spec Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-8">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {profile.memoryType === 'dedicated-vram'
                  ? dict.scanner.vramLabel
                  : dict.scanner.unifiedMemoryLabel}
              </p>
              <p
                data-testid="detected-vram"
                className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white"
              >
                {profile.gpuCount > 1
                  ? `${profile.vramGB}GB × ${profile.gpuCount}`
                  : `${profile.vramGB} GB`}
              </p>
              <p className="text-[11px] text-slate-500">{profile.memoryBandwidthGBs} GB/s</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {dict.scanner.ramLabel}
              </p>
              <p
                data-testid="detected-ram"
                className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white"
              >
                {profile.ramGB} GB
              </p>
              <p className="text-[11px] text-slate-500">
                {dict.scanner.cpuLabel}: {profile.cpuCores}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                {dict.scanner.usableMemoryLabel}
              </p>
              <p className="mt-1 text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                {report.usableMemoryGB} GB
              </p>
              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
                {report.runnableCount} {dict.hybridReport.runnableSummary}
              </p>
            </div>

            {/* Share & PNG Virality Actions */}
            <div className="flex flex-col justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={handleCopyShareUrl}
                data-testid="copy-share-link-btn"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {linkCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span>{dict.share.linkCopied}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{dict.share.copyLink}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadSpecCard}
                data-testid="download-png-card-btn"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {cardStatus === 'generating'
                    ? dict.share.generatingCard
                    : cardStatus === 'done'
                    ? dict.share.cardDownloaded
                    : dict.share.downloadCard}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Subtle status footer note */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            {profile.detectionSource === 'webgl2-fallback'
              ? dict.scanner.webglFallbackNote
              : profile.benchmarkRan
              ? dict.scanner.benchmarkCompleteNote
              : dict.scanner.manualOverrideNote}
          </span>
          {lastCardPreview && (
            <span
              data-testid="png-card-generated-indicator"
              className="font-semibold text-emerald-600 dark:text-emerald-400"
            >
              ✓ PNG Card Ready ({Math.round(lastCardPreview.length / 1024)} KB)
            </span>
          )}
        </div>
      </section>

      {/* Regional Accessibility & Mirror Helper (China / Taiwan / SEA) */}
      <RegionalAccessBanner locale={locale} context="home" />

      {/* Dual-GPU Laptop Protection & Read-Only Deep Scan */}
      <DualGpuBanner
        visible={profile.isWindowsIntegratedSuspect}
        devices={devices}
        dict={dict}
        onJumpToPicker={scrollToPicker}
        onApplyDeepScan={handleApplyDeepScan}
      />

      {/* Consumer Device Picker + RAM + Multi-GPU (Collapsed by default) */}
      <DevicePicker
        locale={locale}
        devices={devices}
        selectedSlug={profile.deviceSlug}
        selectedDeviceName={profile.matchedDevice?.shortName ?? profile.gpuName}
        isPresetActive={isPresetActive}
        detectedDeviceName={detectedShortName}
        ramGB={profile.ramGB}
        gpuCount={profile.gpuCount}
        supportsMultiGpu={
          profile.matchedDevice?.supportsMultiGpu ??
          (profile.category === 'desktop-gpu' && profile.memoryType === 'dedicated-vram')
        }
        isOpen={pickerOpen}
        onToggleOpen={() => setPickerOpen((prev) => !prev)}
        dict={dict}
        onSelectDevice={handleSelectDevice}
        onResetToDetected={handleResetToDetected}
        onChangeRam={handleChangeRam}
        onChangeGpuCount={handleChangeGpuCount}
      />

      {/* Popularity-Ordered 5 Category Tabs (Immediately visible below scanner!) */}
      <section aria-label="Recommended Local AI Models" className="space-y-4">
        <div
          role="tablist"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {orderedTabs.map((cat) => {
            const meta = tabMeta[cat];
            const recs = report.recommendationsByCategory[cat] ?? [];
            const runnableInTab = recs.filter((r) => r.status !== 'too-heavy').length;
            const isActive = activeTab === cat;

            return (
              <button
                key={cat}
                role="tab"
                type="button"
                aria-selected={isActive}
                data-testid={`tab-${cat}`}
                onClick={() => setActiveTab(cat)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
                  isActive
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {meta.icon}
                <span>{meta.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {runnableInTab}/{recs.length}
                </span>
                {cat === 'mobile' && isMobileClient && (
                  <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold">
                    {dict.tabs.mobileAutoPinnedBadge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Compatibility Status Filter + Sort Controls */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{uiCopy.modelControls.filterLabel}:</span>
            </span>
            {(
              [
                'all',
                'runnable-only',
                'optimal-only',
                'too-heavy-only',
              ] as ModelStatusFilter[]
            ).map((fKey) => {
              const active = statusFilter === fKey;
              const count = filterCounts[fKey];
              return (
                <button
                  key={fKey}
                  type="button"
                  data-testid={`status-filter-${fKey}`}
                  onClick={() => setStatusFilter(fKey)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? fKey === 'optimal-only'
                        ? 'bg-emerald-600 text-white'
                        : fKey === 'too-heavy-only'
                        ? 'bg-red-600 text-white'
                        : 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{uiCopy.modelControls.filters[fKey]}</span>
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="model-sort-select"
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400"
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{uiCopy.modelControls.sortLabel}:</span>
            </label>
            <select
              id="model-sort-select"
              data-testid="model-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ModelSortOption)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {(
                [
                  'popularity',
                  'status-best',
                  'status-heavy',
                  'disk-asc',
                  'disk-desc',
                  'speed-best',
                ] as ModelSortOption[]
              ).map((opt) => (
                <option key={opt} value={opt}>
                  {uiCopy.modelControls.sorts[opt]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{dict.hybridReport.cloudEquivExplainer}</span>
          </p>
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            {uiCopy.modelControls.showingCount(
              displayedRecommendations.length,
              activeRecommendations.length
            )}
          </span>
        </div>

        {/* Model Cards Grid */}
        {displayedRecommendations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-bold text-slate-800 dark:text-white">
              {uiCopy.modelControls.emptyTitle}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {uiCopy.modelControls.emptyBody}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
              >
                {uiCopy.modelControls.resetFilterButton}
              </button>
              <Link
                href={`/${locale}/cloud-ai/`}
                className="rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {dict.hybridReport.lowSpecCta}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {displayedRecommendations.map((rec) => (
              <ModelCard
                key={rec.model.slug}
                recommendation={rec}
                locale={locale}
                dict={dict}
                onOpenInstall={setSelectedInstallModel}
              />
            ))}
          </div>
        )}

        {/* Disk & Quantization reminder strip */}
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <HardDrive className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{dict.hybridReport.usableMemoryNote}</span>
        </div>
      </section>

      {/* Responsive Order Wrapper:
          - PC (md+): Hybrid Prescription ABOVE Core Calculation Principles & Editorial Guides
          - Mobile (<md): Core Calculation Principles & Editorial Guides first, then Hybrid Prescription right above FAQ */}
      <div className="flex flex-col gap-6">
        {midEditorialSlot && (
          <div className="order-1 md:order-2">{midEditorialSlot}</div>
        )}

        {/* Hybrid Local + Cloud AI Diagnosis Box */}
        <section
          aria-label={dict.hybridReport.sectionTitle}
          data-testid="hybrid-diagnosis-box"
          className={`order-2 md:order-1 rounded-2xl border p-6 shadow-xs ${
            report.tier === 'high-spec'
              ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
              : report.tier === 'mid-spec'
              ? 'border-blue-200 bg-blue-50/70 dark:border-blue-900/60 dark:bg-blue-950/30'
              : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30'
          }`}
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {dict.hybridReport.sectionTitle}
                </span>
                {report.estimatedMonthlySavingsUsd > 0 && (
                  <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                    {dict.hybridReport.savingsBadge}: ~${report.estimatedMonthlySavingsUsd}/mo
                  </span>
                )}
              </div>

              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {report.tier === 'high-spec'
                  ? dict.hybridReport.highSpecTitle
                  : report.tier === 'mid-spec'
                  ? dict.hybridReport.midSpecTitle
                  : dict.hybridReport.lowSpecTitle}
              </h2>
              <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {report.tier === 'high-spec'
                  ? dict.hybridReport.highSpecBody
                  : report.tier === 'mid-spec'
                  ? dict.hybridReport.midSpecBody
                  : dict.hybridReport.lowSpecBody}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {dict.hybridReport.usableMemoryNote}
              </p>
            </div>

            <Link
              href={`/${locale}/cloud-ai/`}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Cloud className="h-4 w-4" aria-hidden="true" />
              <span>{dict.hybridReport.lowSpecCta}</span>
            </Link>
          </div>

          {/* Visual $0 Golden Combo Workflow Preview */}
          <div className="mt-4 border-t border-slate-200/80 pt-4 dark:border-slate-700/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                ✨ {uiCopy.homeComboPreview.label}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {uiCopy.homeComboPreview.summary}
              </p>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {uiCopy.homeComboPreview.steps.map((step, idx) => (
                <div key={idx} className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5 text-xs shadow-2xs dark:border-slate-700 dark:bg-slate-900/90">
                    <strong className="font-bold text-blue-700 dark:text-blue-300">
                      {step.tool}
                    </strong>
                    <span className="text-slate-600 dark:text-slate-300">
                      ({step.role})
                    </span>
                  </span>
                  {idx < uiCopy.homeComboPreview.steps.length - 1 && (
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Anti-Scam Safe Official Install Modal */}
      <SafeInstallModal
        model={selectedInstallModel}
        locale={locale}
        dict={dict}
        onClose={() => setSelectedInstallModel(null)}
      />
    </div>
  );
}
