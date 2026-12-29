/**
 * AISpecLab — Local AI Compatibility Calculator
 *
 * Pure, deterministic, side-effect-free math. Safe to import from Server
 * Components (static export), Client Components and build scripts alike.
 */

import type {
  AiGrade,
  CloudAiService,
  CloudBestForCategory,
  CompatibilityStatus,
  DetectionSource,
  DeviceSpec,
  HardwareProfile,
  HybridDiagnosisReport,
  HybridVerdictTier,
  LocalModelSpec,
  ModelCategory,
  ModelRecommendation,
  MultiGpuCount,
  SpeedTier,
} from '@/types/schema';
import { MODEL_CATEGORIES } from '@/types/schema';

/* ==========================================================================
   Small numeric helpers
   ========================================================================== */

const round1 = (n: number): number => Math.round(n * 10) / 10;

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

const safeNum = (n: unknown, fallback = 0): number =>
  typeof n === 'number' && Number.isFinite(n) ? n : fallback;

const normalizeGpuCount = (n: unknown): MultiGpuCount => (n === 2 || n === 4 ? n : 1);

/* ==========================================================================
   Grades & tiers
   ========================================================================== */

export function scoreToGrade(score: number): AiGrade {
  const s = safeNum(score);
  if (s >= 90) return 'S';
  if (s >= 75) return 'A';
  if (s >= 60) return 'B';
  if (s >= 40) return 'C';
  if (s >= 25) return 'D';
  return 'F';
}

export function scoreToTier(score: number): HybridVerdictTier {
  const s = safeNum(score);
  if (s >= 75) return 'high-spec';
  if (s >= 40) return 'mid-spec';
  return 'low-spec';
}

/**
 * Heuristic 0-100 score used when no catalog device could be matched
 * (e.g. unknown renderer string or a deep-scan paste of an unlisted GPU).
 */
export function estimateScoreFromUsableMemory(usableMemoryGB: number): number {
  const usable = Math.max(0, safeNum(usableMemoryGB));
  return Math.round(clamp(12 + usable * 3.4, 5, 98));
}

/**
 * Score of hardware without a catalogue page: the score of the closest device that has one.
 * Memory counts double because it decides which models run at all.
 */
export function estimateScoreFromSimilarDevice(
  hardware: Pick<HardwareProfile, 'vendor' | 'memoryType' | 'architecture' | 'vramGB' | 'memoryBandwidthGBs' | 'fp16Tflops'>,
  devices: DeviceSpec[],
): number | null {
  const gap = (a: number, b: number): number => Math.abs(Math.log(Math.max(0.1, safeNum(a)) / Math.max(0.1, safeNum(b))));
  const isIntegrated = hardware.architecture === 'integrated';
  let best: DeviceSpec | null = null;
  let bestGap = Infinity;
  for (const device of Array.isArray(devices) ? devices : []) {
    if (device.memoryType !== hardware.memoryType || (device.architecture === 'integrated') !== isIntegrated) continue;
    const total =
      2 * gap(device.vramGB, hardware.vramGB) +
      gap(device.memoryBandwidthGBs, hardware.memoryBandwidthGBs) +
      0.5 * gap(device.fp16Tflops, hardware.fp16Tflops) +
      (device.vendor === hardware.vendor ? 0 : 0.3);
    if (total < bestGap) {
      best = device;
      bestGap = total;
    }
  }
  return best ? best.benchmarkScore : null;
}

/* ==========================================================================
   Memory
   ========================================================================== */

export function calculateUsableMemoryGB(
  profile: Pick<HardwareProfile, 'memoryType' | 'architecture' | 'vramGB' | 'ramGB' | 'gpuCount'>,
): { usableMemoryGB: number; totalEffectiveVramGB: number } {
  const vramGB = Math.max(0, safeNum(profile.vramGB));
  const ramGB = Math.max(0, safeNum(profile.ramGB));
  const gpuCount = normalizeGpuCount(profile.gpuCount);

  // Integrated graphics share system RAM regardless of the declared memory type.
  if (profile.architecture === 'integrated') {
    const usable = round1(Math.min(ramGB * 0.5, Math.max(1, ramGB - 4.0)));
    return { usableMemoryGB: Math.max(0, usable), totalEffectiveVramGB: Math.max(0, usable) };
  }

  switch (profile.memoryType) {
    case 'dedicated-vram':
      return {
        usableMemoryGB: round1(Math.max(0, (vramGB - 1.0) * gpuCount)),
        totalEffectiveVramGB: round1(vramGB * gpuCount),
      };
    case 'unified-memory':
      return { usableMemoryGB: round1(ramGB * 0.7), totalEffectiveVramGB: round1(ramGB) };
    case 'mobile-ram':
      return { usableMemoryGB: round1(ramGB * 0.6), totalEffectiveVramGB: round1(ramGB) };
    default:
      return { usableMemoryGB: 0, totalEffectiveVramGB: 0 };
  }
}

/* ==========================================================================
   Download time
   ========================================================================== */

/** 100 Mbps ≈ 12.5 MB/s. Returns whole minutes, minimum 1. */
export function calculateDownloadMinutes(diskSizeGB: number, mbps = 100): number {
  const size = Math.max(0, safeNum(diskSizeGB));
  const rate = safeNum(mbps) > 0 ? mbps : 100;
  const megabytesPerSecond = rate / 8;
  const seconds = (size * 1000) / megabytesPerSecond;
  return Math.max(1, Math.round(seconds / 60));
}

/* ==========================================================================
   Profile construction
   ========================================================================== */

export interface BuildProfileOptions {
  ramGB?: number;
  gpuCount?: MultiGpuCount;
  source?: DetectionSource;
  rawGpuName?: string;
  isMobileDevice?: boolean;
  isWindowsIntegratedSuspect?: boolean;
  isAmdOrIntelWindows?: boolean;
  webgpuSupported?: boolean;
  benchmarkScore?: number;
  benchmarkRan?: boolean;
  benchmarkDurationMs?: number | null;
  cpuCores?: number;
}

export function buildProfileFromDevice(device: DeviceSpec, options: BuildProfileOptions = {}): HardwareProfile {
  const customRam = safeNum(options.ramGB, NaN);
  const hasCustomRam = Number.isFinite(customRam) && customRam > 0;
  const ramGB = hasCustomRam ? customRam : Math.max(0, safeNum(device.defaultRamGB));

  // Apple Silicon / smartphones: device memory IS the system RAM pool.
  const sharesRamPool = device.memoryType === 'unified-memory' || device.memoryType === 'mobile-ram';
  const vramGB = sharesRamPool && hasCustomRam ? customRam : Math.max(0, safeNum(device.vramGB));

  const gpuCount: MultiGpuCount = device.supportsMultiGpu ? normalizeGpuCount(options.gpuCount) : 1;
  const benchmarkScore = Math.round(clamp(safeNum(options.benchmarkScore, safeNum(device.benchmarkScore)), 0, 100));

  return {
    detectionSource: options.source ?? 'manual-selection',
    rawGpuName: options.rawGpuName ?? device.name,
    matchedDevice: device,
    deviceSlug: device.slug,
    gpuName: device.name,
    vendor: device.vendor,
    category: device.category,
    architecture: device.architecture,
    memoryType: device.memoryType,
    vramGB,
    ramGB,
    gpuCount,
    cpuCores: Math.max(1, Math.round(safeNum(options.cpuCores, 8))),
    memoryBandwidthGBs: Math.max(0, safeNum(device.memoryBandwidthGBs)),
    fp16Tflops: Math.max(0, safeNum(device.fp16Tflops)),
    benchmarkScore,
    benchmarkRan: options.benchmarkRan ?? false,
    benchmarkDurationMs: options.benchmarkDurationMs ?? null,
    grade: scoreToGrade(benchmarkScore),
    isMobileDevice: options.isMobileDevice ?? device.category === 'smartphone',
    isLaptop: device.isLaptop,
    isWindowsIntegratedSuspect: options.isWindowsIntegratedSuspect ?? false,
    isAmdOrIntelWindows: options.isAmdOrIntelWindows ?? false,
    webgpuSupported: options.webgpuSupported ?? false,
  };
}

/* ==========================================================================
   Model compatibility & speed
   ========================================================================== */

const MULTI_GPU_SCALING: Record<MultiGpuCount, number> = { 1: 1, 2: 1.75, 4: 3.1 };

function isDiscreteGpu(profile: HardwareProfile): boolean {
  return (
    profile.memoryType === 'dedicated-vram' &&
    profile.architecture !== 'integrated' &&
    profile.category !== 'integrated-gpu' &&
    profile.category !== 'smartphone'
  );
}

/** Fraction of theoretical bandwidth realistically achieved by llama.cpp-class runtimes. */
function bandwidthEfficiency(profile: HardwareProfile): number {
  if (profile.architecture === 'integrated') return 0.45;
  switch (profile.memoryType) {
    case 'unified-memory':
      return 0.62;
    case 'mobile-ram':
      return 0.4;
    default:
      return 0.58;
  }
}

/** Fraction of theoretical FP16 compute realistically achieved by diffusion / speech runtimes. */
function computeEfficiencyTflops(profile: HardwareProfile): number {
  const tflops = Math.max(0.3, safeNum(profile.fp16Tflops));
  if (profile.architecture === 'cuda') return tflops;
  if (profile.architecture === 'apple-unified') return tflops * 0.8;
  if (profile.architecture === 'rocm' || profile.architecture === 'intel-arc') return tflops * 0.6;
  return tflops * 0.5;
}

function speedTierFor(unit: LocalModelSpec['speedUnit'], value: number): SpeedTier {
  switch (unit) {
    case 'tok/s':
      if (value >= 30) return 'lightning';
      if (value >= 10) return 'smooth';
      if (value >= 4) return 'usable';
      return 'too-slow';
    case 'sec/img': // lower is better
      if (value <= 5) return 'lightning';
      if (value <= 15) return 'smooth';
      if (value <= 45) return 'usable';
      return 'too-slow';
    case 'realtime-x': // higher is better
      if (value >= 10) return 'lightning';
      if (value >= 3) return 'smooth';
      if (value >= 1) return 'usable';
      return 'too-slow';
    case 'sec/clip': // lower is better
      if (value <= 60) return 'lightning';
      if (value <= 180) return 'smooth';
      if (value <= 600) return 'usable';
      return 'too-slow';
    default:
      return 'too-slow';
  }
}

type InferenceSpec = Pick<LocalModelSpec, 'minMemoryGB' | 'recommendedMemoryGB' | 'workloadFactor' | 'speedUnit'>;

function classifyStatus(model: InferenceSpec, profile: HardwareProfile, usable: number): CompatibilityStatus {
  const minMem = Math.max(0, safeNum(model.minMemoryGB));
  const recMem = Math.max(minMem, safeNum(model.recommendedMemoryGB, minMem));
  if (usable >= recMem) return 'optimal';
  if (usable >= minMem) return 'runnable';
  if (
    isDiscreteGpu(profile) &&
    usable > 0 &&
    minMem <= round1Ratio(usable * 1.4) &&
    safeNum(profile.ramGB) - 4 >= (minMem - usable) * 1.25
  ) {
    return 'partial-offload';
  }
  return 'too-heavy';
}

export function estimateInference(model: InferenceSpec, profile: HardwareProfile) {
  const { usableMemoryGB, totalEffectiveVramGB } = calculateUsableMemoryGB(profile);
  const status = classifyStatus(model, profile, usableMemoryGB);

  const minMem = Math.max(0, safeNum(model.minMemoryGB));
  const offloadRatio =
    status === 'partial-offload' && minMem > 0
      ? round1Ratio(clamp((minMem - usableMemoryGB) / minMem, 0.01, 0.4))
      : 0;

  // Partial offload: ~45% slowdown at tiny ratios, up to ~65% at the 40% ceiling.
  const offloadMultiplier = status === 'partial-offload' ? 1 - (0.45 + (offloadRatio / 0.4) * 0.2) : 1;
  const workload = Math.max(0.01, safeNum(model.workloadFactor, 1));
  const gpuScale = isDiscreteGpu(profile) ? MULTI_GPU_SCALING[normalizeGpuCount(profile.gpuCount)] : 1;

  let estimatedSpeed: number;
  switch (model.speedUnit) {
    case 'tok/s': {
      const bandwidth = Math.max(10, safeNum(profile.memoryBandwidthGBs)) * gpuScale;
      let tps = (bandwidth / Math.max(0.8, workload)) * bandwidthEfficiency(profile) * offloadMultiplier;
      // Too heavy: the model would thrash between disk/system RAM — realistically unusable.
      if (status === 'too-heavy') tps = Math.min(tps * 0.1, 3.5);
      estimatedSpeed = round1(Math.max(0.1, tps));
      break;
    }
    case 'sec/img': {
      let sec = (workload * 30) / computeEfficiencyTflops(profile);
      sec /= offloadMultiplier;
      if (status === 'too-heavy') sec = Math.max(sec * 10, 60);
      estimatedSpeed = round1(Math.max(0.1, sec));
      break;
    }
    case 'realtime-x': {
      let rt = (workload * computeEfficiencyTflops(profile)) / 15;
      rt *= offloadMultiplier;
      if (status === 'too-heavy') rt = Math.min(rt * 0.1, 0.9);
      estimatedSpeed = round1(Math.max(0.1, rt));
      break;
    }
    case 'sec/clip': {
      let sec = (workload * 40) / computeEfficiencyTflops(profile);
      sec /= offloadMultiplier;
      if (status === 'too-heavy') sec = Math.max(sec * 10, 900);
      estimatedSpeed = Math.round(Math.max(1, sec));
      break;
    }
    default:
      estimatedSpeed = 0;
  }

  const speedTier: SpeedTier = status === 'too-heavy' ? 'too-slow' : speedTierFor(model.speedUnit, estimatedSpeed);

  return {
    status,
    usableMemoryGB,
    effectiveVramGB: totalEffectiveVramGB,
    offloadRatio,
    estimatedSpeed,
    speedTier,
  };
}

export function evaluateModelCompatibility(model: LocalModelSpec, profile: HardwareProfile): ModelRecommendation {
  const result = estimateInference(model, profile);
  return {
    model,
    ...result,
    downloadMinutesAt100Mbps: calculateDownloadMinutes(model.diskSizeGB),
    longPdfWarning: result.usableMemoryGB < round1Ratio(safeNum(model.minMemoryGB) + Math.max(0, safeNum(model.longContextExtraGB))),
    showAmdIntelCloudTip: profile.isAmdOrIntelWindows && model.amdIntelWindowsNote,
    showPowerAdapterTip: profile.isLaptop && result.status !== 'too-heavy',
    showCloseBackgroundAppsTip: profile.isMobileDevice || profile.category === 'smartphone',
  };
}

function round1Ratio(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ==========================================================================
   Hybrid Diagnosis Report
   ========================================================================== */

const LOW_SPEC_CLOUD_IDS = ['chatgpt', 'notebooklm', 'perplexity', 'claude', 'gemini'];

/** Cloud categories that best complement a capable local setup, most complementary first. */
const COMPLEMENT_PRIORITY: CloudBestForCategory[] = [
  'research',
  'docs-study',
  'multimodal',
  'all-round',
  'writing-coding',
];

const DEFAULT_COMPLEMENT_IDS: Record<Exclude<HybridVerdictTier, 'low-spec'>, string[]> = {
  'mid-spec': ['perplexity', 'notebooklm', 'gemini'],
  'high-spec': ['perplexity', 'notebooklm'],
};

function pickCloudIds(tier: HybridVerdictTier, services?: CloudAiService[]): string[] {
  const available = Array.isArray(services) ? services : [];

  if (tier === 'low-spec') {
    if (available.length === 0) return [...LOW_SPEC_CLOUD_IDS];
    const ids = new Set(available.map((s) => s.id));
    const filtered = LOW_SPEC_CLOUD_IDS.filter((id) => ids.has(id));
    return filtered.length > 0 ? filtered : [...LOW_SPEC_CLOUD_IDS];
  }

  const limit = tier === 'mid-spec' ? 3 : 2;
  if (available.length === 0) return DEFAULT_COMPLEMENT_IDS[tier].slice(0, limit);

  const rank = (s: CloudAiService): number => {
    const idx = COMPLEMENT_PRIORITY.indexOf(s.bestForCategory);
    const categoryRank = idx === -1 ? COMPLEMENT_PRIORITY.length : idx;
    const freeBonus = s.tiers.includes('free-combo') ? 0 : 0.5;
    return categoryRank + freeBonus;
  };

  const seenCategories = new Set<CloudBestForCategory>();
  const picked: string[] = [];
  for (const s of [...available].sort((a, b) => rank(a) - rank(b))) {
    if (seenCategories.has(s.bestForCategory)) continue; // one per category = complementary mix
    seenCategories.add(s.bestForCategory);
    picked.push(s.id);
    if (picked.length >= limit) break;
  }
  return picked;
}

function pickTopSlug(recs: ModelRecommendation[]): string | null {
  const full = recs.find((r) => r.status === 'optimal' || r.status === 'runnable');
  if (full) return full.model.slug;
  const partial = recs.find((r) => r.status === 'partial-offload');
  return partial ? partial.model.slug : null;
}

export function buildHybridDiagnosisReport(
  profile: HardwareProfile,
  models: LocalModelSpec[],
  cloudServices?: CloudAiService[],
): HybridDiagnosisReport {
  let score = clamp(safeNum(profile.benchmarkScore), 0, 100);
  if (isDiscreteGpu(profile)) {
    const count = normalizeGpuCount(profile.gpuCount);
    if (count === 2) score += 6;
    if (count === 4) score += 12;
  }
  score = Math.round(clamp(score, 0, 100));

  const tier = scoreToTier(score);
  const { usableMemoryGB, totalEffectiveVramGB } = calculateUsableMemoryGB(profile);

  const recommendationsByCategory = MODEL_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat] = [];
      return acc;
    },
    {} as Record<ModelCategory, ModelRecommendation[]>,
  );

  for (const model of Array.isArray(models) ? models : []) {
    const bucket = recommendationsByCategory[model.category];
    if (!bucket) continue;
    bucket.push(evaluateModelCompatibility(model, profile));
  }

  for (const cat of MODEL_CATEGORIES) {
    recommendationsByCategory[cat].sort(
      (a, b) =>
        safeNum(a.model.popularityRank, Number.MAX_SAFE_INTEGER) -
          safeNum(b.model.popularityRank, Number.MAX_SAFE_INTEGER) || a.model.slug.localeCompare(b.model.slug),
    );
  }

  const all = MODEL_CATEGORIES.flatMap((cat) => recommendationsByCategory[cat]);

  return {
    score,
    grade: scoreToGrade(score),
    tier,
    usableMemoryGB,
    totalEffectiveVramGB,
    estimatedMonthlySavingsUsd: tier === 'high-spec' ? 20 : tier === 'mid-spec' ? 10 : 0,
    runnableCount: all.filter((r) => r.status !== 'too-heavy').length,
    optimalCount: all.filter((r) => r.status === 'optimal').length,
    topChatModelSlug: pickTopSlug(recommendationsByCategory.chat),
    topCodingModelSlug: pickTopSlug(recommendationsByCategory.coding),
    topImageModelSlug: pickTopSlug(recommendationsByCategory.image),
    recommendedCloudIds: pickCloudIds(tier, cloudServices),
    recommendationsByCategory,
  };
}
