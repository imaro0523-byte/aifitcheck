/**
 * AISpecLab — Single Source of Truth Type Contract
 *
 * ALL agents (Antigravity, Codex, Claude Code) MUST import and strictly obey
 * every interface and union defined in this file.
 * Do NOT invent mismatched JSON keys or omit required fields.
 */

/* ==========================================================================
   1. Locales & Multilingual Primitives
   ========================================================================== */

export type Locale =
  | 'en'
  | 'ko'
  | 'ja'
  | 'zh-cn'
  | 'zh-tw'
  | 'vi'
  | 'id'
  | 'th'
  | 'es'
  | 'hi'
  | 'ar'
  | 'fr'
  | 'de'
  | 'pt'
  | 'it';

export type LocalizedString = Partial<Record<Locale, string>> & { en: string };

export type LocalizedStringArray = Partial<Record<Locale, string[]>> & { en: string[] };

/* ==========================================================================
   Editorial Guides Catalog (`src/data/guides.json` -> GuideArticle[])
   ========================================================================== */

export interface GuideArticleSection {
  heading: LocalizedString;
  paragraphs: LocalizedStringArray;
}

export interface GuideComparisonTable {
  caption: LocalizedString;
  headers: LocalizedStringArray;
  rows: LocalizedStringArray[];
}

export interface GuideCommunityVerdict {
  title: LocalizedString;
  pros: LocalizedStringArray;
  cons: LocalizedStringArray;
  bottomLine: LocalizedString;
}

export interface GuideArticle {
  slug: string;
  publishedAt: string;
  updatedAt: string;
  readMinutes: number;
  badge: LocalizedString;
  title: LocalizedString;
  summary: LocalizedString;
  keyTakeaways: LocalizedStringArray;
  comparisonTable?: GuideComparisonTable;
  sections: GuideArticleSection[];
  communityVerdict?: GuideCommunityVerdict;
  relatedDeviceSlugs?: string[];
  relatedModelSlugs?: string[];
}

/* ==========================================================================
   2. Hardware / Device Catalog (`src/data/devices.json` -> DeviceSpec[])
   ========================================================================== */

export type DeviceCategory =
  | 'desktop-gpu'
  | 'laptop-gpu'
  | 'apple-silicon'
  | 'integrated-gpu'
  | 'smartphone';

export type ComputeArchitecture =
  | 'cuda'
  | 'rocm'
  | 'apple-unified'
  | 'intel-arc'
  | 'integrated'
  | 'mobile-npu';

export type MemoryType = 'dedicated-vram' | 'unified-memory' | 'mobile-ram';

export type GpuVendor =
  | 'nvidia'
  | 'amd'
  | 'apple'
  | 'intel'
  | 'qualcomm'
  | 'samsung'
  | 'google'
  | 'mediatek'
  | 'other';

export interface DeviceSpec {
  /** URL-safe unique slug, e.g., "rtx-4060-8gb", "iphone-16-pro", "macbook-air-m4-16gb" */
  slug: string;
  /** Consumer-friendly full display name, e.g., "NVIDIA GeForce RTX 4060 (8GB)" */
  name: string;
  /** Concise chip/device name for compact badges, e.g., "RTX 4060 8GB" */
  shortName: string;
  /** Lowercase search keywords & WebGPU/WebGL renderer match tokens */
  aliases: string[];
  category: DeviceCategory;
  vendor: GpuVendor;
  architecture: ComputeArchitecture;
  memoryType: MemoryType;
  /** Dedicated VRAM (GB) for discrete GPUs, or unified/device memory (GB) for Apple Silicon & smartphones */
  vramGB: number;
  /** Typical system RAM (GB) paired with this hardware */
  defaultRamGB: number;
  /** Effective memory bandwidth in GB/s (used for realistic tok/s calculation) */
  memoryBandwidthGBs: number;
  /** Approximate FP16 compute throughput in TFLOPS */
  fp16Tflops: number;
  /** True for desktop discrete GPUs eligible for 1x / 2x / 4x Multi-GPU selector */
  supportsMultiGpu: boolean;
  /** True for laptop GPUs / MacBooks / thin-and-light laptops */
  isLaptop: boolean;
  /** True for integrated graphics (Intel UHD/Iris Xe, AMD Radeon(TM) Graphics) */
  isIntegrated: boolean;
  releaseYear: number;
  /** 1 = highest popularity (used for default picker ordering & SEO prominence) */
  popularityRank: number;
  /** Baseline 0-100 Local AI Score when selected manually or via URL query */
  benchmarkScore: number;
  /** Architecture-specific practical tip (CUDA vs Unified Memory vs NPU vs Vulkan) for SEO pages */
  architectureTip: LocalizedString;
  /** 2-3 localized highlights (strengths/caveats) for programmatic /device/[slug] pages */
  highlights: LocalizedStringArray;
}

/* ==========================================================================
   3. Local AI Model Catalog (`src/data/local-models.json` -> LocalModelSpec[])
   ========================================================================== */

export type ModelCategory = 'chat' | 'coding' | 'image' | 'voice-video' | 'mobile';

export const MODEL_CATEGORIES: readonly ModelCategory[] = [
  'chat',
  'coding',
  'image',
  'voice-video',
  'mobile',
] as const;

export type ModelSubCategory =
  | 'llm'
  | 'coding-llm'
  | 'image-gen'
  | 'stt'
  | 'tts'
  | 'video-gen'
  | 'mobile-app';

export type CompatibilityStatus =
  | 'optimal'
  | 'runnable'
  | 'partial-offload'
  | 'too-heavy';

export type SpeedTier = 'lightning' | 'smooth' | 'usable' | 'too-slow';

export type SpeedUnit = 'tok/s' | 'sec/img' | 'realtime-x' | 'sec/clip';

export interface OfficialLink {
  label: string;
  url: string;
  type: 'website' | 'github' | 'huggingface' | 'app-store' | 'play-store' | 'docs';
}

export interface InstallGuide {
  /** Beginner-friendly GUI app name, e.g., "LM Studio", "Jan", "PocketPal AI", "Draw Things" */
  guiToolName: string;
  /** Verified official URL for the GUI app */
  guiToolUrl: string;
  /** 3 concise beginner steps per locale */
  guiSteps: LocalizedStringArray;
  /** Optional CLI tool name, e.g., "Ollama" */
  cliToolName?: string;
  /** Verified official URL for the CLI tool */
  cliToolUrl?: string;
  /** 1-click copy CLI command, e.g., "ollama run qwen2.5:7b" */
  cliCommand?: string;
  /** Optional 3 CLI steps per locale */
  cliSteps?: LocalizedStringArray;
  /** Optional iOS App Store official URL (for mobile models/apps) */
  iosStoreUrl?: string;
  /** Optional Google Play Store official URL (for mobile models/apps) */
  androidStoreUrl?: string;
  /** Concrete warning against fake Google Ad clones or scam wrapper apps */
  scamWarningExample: LocalizedString;
  /** ISO date YYYY-MM-DD when official URLs were last verified */
  lastVerified: string;
}

export interface LocalModelSpec {
  /** URL-safe unique slug, e.g., "llama-3-1-8b", "qwen-2-5-7b", "flux-1-schnell" */
  slug: string;
  name: string;
  developer: string;
  category: ModelCategory;
  subCategory: ModelSubCategory;
  /** Popularity rank within its category (1 = top item) */
  popularityRank: number;
  /** Parameter count in billions (e.g., 8, 7.8, 14, 32, 1.5) */
  parameterCountB: number;
  /** Minimum quality-safe quantization (default Q4_K_M or higher) */
  recommendedQuant: string;
  /** Minimum usable VRAM/Unified memory (GB) for short chat / base inference */
  minMemoryGB: number;
  /** Recommended usable VRAM/Unified memory (GB) for smooth inference + context headroom */
  recommendedMemoryGB: number;
  /** Additional memory (GB) required for long PDF / 32K+ context sessions */
  longContextExtraGB: number;
  /** Required disk storage & download size in GB */
  diskSizeGB: number;
  /**
   * Calibrated workload factor used by `src/lib/calculator.ts`:
   * - For `tok/s`: active weights read per token in GB (roughly `diskSizeGB` for dense models, smaller for MoE)
   * - For `sec/img`: baseline seconds on a 30 FP16 TFLOPS GPU
   * - For `realtime-x`: baseline realtime multiplier on a 15 FP16 TFLOPS GPU
   * - For `sec/clip`: baseline seconds per short clip on a 40 FP16 TFLOPS GPU
   */
  workloadFactor: number;
  speedUnit: SpeedUnit;
  /** Authoritative Cloud AI intelligence equivalence badge, e.g., "≈ ChatGPT-4o mini" */
  cloudEquivalent: string;
  /** Highlights Korean-fluent badge on `/ko` */
  koreanFluent: boolean;
  /** Optional Japanese fluency highlight */
  japaneseFluent?: boolean;
  /** Optional Spanish fluency highlight */
  spanishFluent?: boolean;
  /** True when runnable on modern smartphones via offline mobile apps */
  mobileCompatible: boolean;
  /** True for image/video/CUDA-heavy models where Windows AMD/Intel users benefit from Cloud AI tip */
  amdIntelWindowsNote: boolean;
  license: string;
  /** Optional Hugging Face repo ID for automated weekly sync, e.g., "Qwen/Qwen2.5-7B-Instruct" */
  hfRepoId?: string;
  /** Optional OpenRouter model ID for automated benchmark/equivalence tracking */
  openRouterId?: string;
  tagline: LocalizedString;
  description: LocalizedString;
  bestFor: LocalizedStringArray;
  limitations: LocalizedStringArray;
  officialLinks: OfficialLink[];
  installGuide: InstallGuide;
  /** ISO date YYYY-MM-DD */
  lastVerified: string;
}

/* ==========================================================================
   4. Cloud AI Guide Catalog (`src/data/cloud-ai.json` -> CloudAiCatalog)
   ========================================================================== */

export type CloudTier = 'free-combo' | 'pro-20' | 'specialized';

export type CloudBestForCategory =
  | 'all-round'
  | 'writing-coding'
  | 'research'
  | 'docs-study'
  | 'multimodal';

export interface OptOutGuide {
  supported: boolean;
  /** 1-line UI path, e.g., "Settings → Data Controls → Improve the model for everyone → OFF" */
  settingPath: LocalizedString;
  steps: LocalizedStringArray;
  privacyUrl: string;
}

export interface CloudAiService {
  id: string;
  name: string;
  provider: string;
  tiers: CloudTier[];
  bestForCategory: CloudBestForCategory;
  freeTierHighlight: LocalizedString;
  /** Monthly Pro plan price in USD, or null if completely free */
  proPriceMonthlyUsd: number | null;
  proTierHighlight: LocalizedString;
  bestFor: LocalizedStringArray;
  officialWebUrl: string;
  iosAppStoreUrl?: string;
  androidPlayStoreUrl?: string;
  optOutGuide: OptOutGuide;
  /** ISO date YYYY-MM-DD */
  lastVerified: string;
}

export interface LocalVsCloudRow {
  criterion: LocalizedString;
  localAi: LocalizedString;
  cloudAi: LocalizedString;
  winner: 'local' | 'cloud' | 'tie';
}

export interface CloudAiCatalog {
  lastSynced: string;
  services: CloudAiService[];
  comparisonMatrix: LocalVsCloudRow[];
}

/* ==========================================================================
   5. Runtime Hardware Detection, Deep Scan & Calculator Contracts (`src/lib/*`)
   ========================================================================== */

export type DetectionSource =
  | 'webgpu-high-perf'
  | 'webgpu-low-power'
  | 'webgl2-fallback'
  | 'deep-scan-paste'
  | 'manual-selection'
  | 'url-query';

export type AiGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

export type MultiGpuCount = 1 | 2 | 4;

export interface HardwareProfile {
  detectionSource: DetectionSource;
  rawGpuName: string;
  matchedDevice: DeviceSpec | null;
  deviceSlug: string | null;
  gpuName: string;
  vendor: GpuVendor;
  category: DeviceCategory;
  architecture: ComputeArchitecture;
  memoryType: MemoryType;
  /** Per-GPU VRAM (GB) for discrete GPUs, or total unified/mobile RAM (GB) */
  vramGB: number;
  /** Total System RAM (GB) */
  ramGB: number;
  gpuCount: MultiGpuCount;
  cpuCores: number;
  memoryBandwidthGBs: number;
  fp16Tflops: number;
  /** 0-100 Local AI Score */
  benchmarkScore: number;
  benchmarkRan: boolean;
  benchmarkDurationMs: number | null;
  grade: AiGrade;
  isMobileDevice: boolean;
  isLaptop: boolean;
  /** True when Windows integrated graphics detected -> show Dual-GPU Amber Alert */
  isWindowsIntegratedSuspect: boolean;
  /** True when Windows + AMD or Intel GPU -> show honest Vulkan/Cloud AI note */
  isAmdOrIntelWindows: boolean;
  webgpuSupported: boolean;
}

export interface DeepScanParseResult {
  success: boolean;
  gpuName: string | null;
  vramGB: number | null;
  ramGB: number | null;
  platform: 'windows' | 'macos' | 'linux' | 'unknown';
  matchedDeviceSlug: string | null;
  used64BitRegistry: boolean;
  warnings: string[];
  rawLinesParsed: number;
}

export interface ModelRecommendation {
  model: LocalModelSpec;
  status: CompatibilityStatus;
  /** Usable memory after OS safety margins (GB) */
  usableMemoryGB: number;
  /** Total effective GPU VRAM including multi-GPU (GB) */
  effectiveVramGB: number;
  /** 0 when running 100% on GPU/Unified memory; 0 < ratio <= 0.40 when partial CPU RAM offload */
  offloadRatio: number;
  /** Estimated speed numeric value (in `model.speedUnit`) */
  estimatedSpeed: number;
  speedTier: SpeedTier;
  /** Estimated download minutes at 100 Mbps */
  downloadMinutesAt100Mbps: number;
  /** True when usable memory is tight for long PDF / 32K+ context */
  longPdfWarning: boolean;
  showAmdIntelCloudTip: boolean;
  showPowerAdapterTip: boolean;
  showCloseBackgroundAppsTip: boolean;
}

export type HybridVerdictTier = 'low-spec' | 'mid-spec' | 'high-spec';

export interface HybridDiagnosisReport {
  score: number;
  grade: AiGrade;
  tier: HybridVerdictTier;
  usableMemoryGB: number;
  totalEffectiveVramGB: number;
  estimatedMonthlySavingsUsd: number;
  runnableCount: number;
  optimalCount: number;
  topChatModelSlug: string | null;
  topCodingModelSlug: string | null;
  topImageModelSlug: string | null;
  recommendedCloudIds: string[];
  recommendationsByCategory: Record<ModelCategory, ModelRecommendation[]>;
}

export interface SpecCardPayload {
  locale: Locale;
  deviceName: string;
  ramGB: number;
  vramGB: number;
  gpuCount: MultiGpuCount;
  score: number;
  grade: AiGrade;
  tier: HybridVerdictTier;
  topModelName: string;
  topModelCloudEquiv: string;
  topSpeedLabel: string;
  siteUrl: string;
  labels: {
    title: string;
    scoreLabel: string;
    gradeLabel: string;
    vramRamLabel: string;
    topMatchLabel: string;
    privacyBadge: string;
    watermarkPrefix: string;
  };
}

/* ==========================================================================
   6. 4-Language UI Dictionary Schema (`src/i18n/{en,ko,ja,es}.json`)
   ========================================================================== */

export interface FaqItem {
  q: string;
  a: string;
}

export interface GuideSection {
  heading: string;
  body: string;
}

export interface TrustSection {
  heading: string;
  paragraphs: string[];
}

export interface Dictionary {
  meta: {
    siteTitle: string;
    siteDescription: string;
    cloudAiTitle: string;
    cloudAiDescription: string;
    guidesTitle: string;
    guidesDescription: string;
    aboutTitle: string;
    aboutDescription: string;
    privacyTitle: string;
    privacyDescription: string;
    disclaimerTitle: string;
    disclaimerDescription: string;
    contactTitle: string;
    contactDescription: string;
  };
  nav: {
    home: string;
    cloudAi: string;
    guides: string;
    about: string;
    privacy: string;
    disclaimer: string;
    contact: string;
    darkMode: string;
    lightMode: string;
    language: string;
    openMenu: string;
    closeMenu: string;
  };
  langBanner: {
    suggestion: string;
    switchButton: string;
    dismissButton: string;
  };
  hero: {
    privacyBadge: string;
    title: string;
    subtitle: string;
    scanButton: string;
    scanningStatus: string;
    reScanButton: string;
  };
  scanner: {
    scoreLabel: string;
    gradeLabel: string;
    detectedGpu: string;
    vramLabel: string;
    unifiedMemoryLabel: string;
    ramLabel: string;
    usableMemoryLabel: string;
    cpuLabel: string;
    multiGpuLabel: string;
    sourceLabels: Record<DetectionSource, string>;
    webglFallbackNote: string;
    benchmarkCompleteNote: string;
    manualOverrideNote: string;
  };
  dualGpuAlert: {
    title: string;
    body: string;
    optionAButton: string;
    optionBButton: string;
    b1Title: string;
    b1Steps: string[];
    b2Title: string;
    b2Subtitle: string;
    b2SafetyBadge: string;
    windowsTab: string;
    macosTab: string;
    copyCommand: string;
    copied: string;
    pasteLabel: string;
    pastePlaceholder: string;
    parseButton: string;
    parseSuccess: string;
    parseError: string;
  };
  devicePicker: {
    title: string;
    searchPlaceholder: string;
    quickPopularLabel: string;
    allCategories: string;
    categoryLabels: Record<DeviceCategory, string>;
    noResults: string;
    customRamLabel: string;
    multiGpuHint: string;
  };
  share: {
    copyLink: string;
    linkCopied: string;
    downloadCard: string;
    generatingCard: string;
    cardDownloaded: string;
  };
  hybridReport: {
    sectionTitle: string;
    lowSpecTitle: string;
    lowSpecBody: string;
    lowSpecCta: string;
    midSpecTitle: string;
    midSpecBody: string;
    highSpecTitle: string;
    highSpecBody: string;
    savingsBadge: string;
    usableMemoryNote: string;
    cloudEquivExplainer: string;
    runnableSummary: string;
  };
  tabs: {
    chat: string;
    coding: string;
    image: string;
    voiceVideo: string;
    mobile: string;
    mobileAutoPinnedBadge: string;
  };
  modelCard: {
    statusOptimal: string;
    statusRunnable: string;
    statusPartialOffload: string;
    statusTooHeavy: string;
    speedLightning: string;
    speedSmooth: string;
    speedUsable: string;
    speedTooSlow: string;
    diskLabel: string;
    downloadTimeLabel: string;
    minUnit: string;
    quantLabel: string;
    shortChatOk: string;
    longPdfWarning: string;
    powerAdapterTip: string;
    closeAppsTip: string;
    amdIntelWindowsTip: string;
    koreanFluentBadge: string;
    cloudEquivPrefix: string;
    installButton: string;
    detailsLink: string;
    memoryReqLabel: string;
  };
  installModal: {
    titlePrefix: string;
    scamBannerTitle: string;
    scamBannerBody: string;
    verifiedSafeBadge: string;
    lastVerifiedLabel: string;
    guiTabLabel: string;
    cliTabLabel: string;
    mobileTabLabel: string;
    copyCommand: string;
    copied: string;
    openOfficialLink: string;
    troubleshootTitle: string;
    troubleshootItems: FaqItem[];
    reportButton: string;
    reportPanelTitle: string;
    reportPlaceholder: string;
    reportGitHubButton: string;
    reportCopyButton: string;
    reportCopied: string;
    close: string;
  };
  cloudAiPage: {
    badge: string;
    heroTitle: string;
    heroSubtitle: string;
    freeComboTitle: string;
    freeComboSubtitle: string;
    pro20Title: string;
    pro20Subtitle: string;
    perMonth: string;
    freeForever: string;
    matrixTitle: string;
    matrixColCriterion: string;
    matrixColLocal: string;
    matrixColCloud: string;
    optOutTitle: string;
    optOutSubtitle: string;
    optOutPathLabel: string;
    optOutPrivacyLink: string;
    officialWebButton: string;
    iosButton: string;
    androidButton: string;
    verifiedLabel: string;
  };
  seoHome: {
    guideTitle: string;
    guideSections: GuideSection[];
    faqTitle: string;
    faqs: FaqItem[];
  };
  deviceDetail: {
    breadcrumbHome: string;
    specsTitle: string;
    architectureTipTitle: string;
    highlightsTitle: string;
    compatibleModelsTitle: string;
    checkYourDeviceCta: string;
    runnableModelsCount: string;
  };
  modelDetail: {
    breadcrumbHome: string;
    requirementsTitle: string;
    bestForTitle: string;
    limitationsTitle: string;
    installSectionTitle: string;
    compatibleDevicesTitle: string;
    testMyDeviceCta: string;
  };
  trustPages: {
    about: {
      title: string;
      subtitle: string;
      sections: TrustSection[];
      sourcesTitle: string;
      sources: { name: string; role: string; url: string }[];
    };
    privacy: {
      title: string;
      subtitle: string;
      sections: TrustSection[];
    };
    disclaimer: {
      title: string;
      subtitle: string;
      sections: TrustSection[];
    };
    contact: {
      title: string;
      subtitle: string;
      sections: TrustSection[];
      reportCtaLabel: string;
    };
  };
  specCard: {
    title: string;
    scoreLabel: string;
    gradeLabel: string;
    vramRamLabel: string;
    topMatchLabel: string;
    privacyBadge: string;
    watermarkPrefix: string;
  };
  footer: {
    tagline: string;
    privacyNote: string;
    productTitle: string;
    trustTitle: string;
    languagesTitle: string;
    copyright: string;
  };
  guidesPage: {
    badge: string;
    heroTitle: string;
    heroSubtitle: string;
    readTimeSuffix: string;
    updatedLabel: string;
    keyTakeawaysTitle: string;
    readGuideCta: string;
    backToGuides: string;
    tryScannerCta: string;
  };
  notFound: {
    code: string;
    title: string;
    description: string;
    chooseLanguage: string;
  };
}

/* ==========================================================================
   8. Authoritative Local & Cloud AI Rankings (`src/data/rankings.json`)
   ========================================================================== */

export type RankingCategory =
  | 'chat'
  | 'reasoning'
  | 'coding'
  | 'image'
  | 'audio'
  | 'video';

export const RANKING_CATEGORIES: readonly RankingCategory[] = [
  'chat',
  'reasoning',
  'coding',
  'image',
  'audio',
  'video',
] as const;

export type RankingTrack = 'cloud' | 'local';

export interface RankingSourceBadge {
  name: string;
  url: string;
  metric: string;
}

export interface RankingLiveMetrics {
  hfDownloads?: number | null;
  hfLikes?: number | null;
  contextLength?: number | null;
  lastApiCheck?: string;
}

export interface RankedAiEntry {
  /** Rank within its own track (local or cloud): 1, 2, 3 */
  rank: number;
  /** Optional head-to-head rank (1..5) when Local + Cloud AI are combined in this category */
  combinedRank?: number;
  id: string;
  name: string;
  provider: string;
  track: RankingTrack;
  category: RankingCategory;
  primaryBenchmark: string;
  scoreDisplay: string;
  highlight: LocalizedString;
  bestFor: LocalizedString;
  minVramOrPrice: string;
  licenseOrAccess: string;
  officialUrl: string;
  localModelSlug?: string;
  hfRepoId?: string;
  openRouterId?: string;
  liveMetrics?: RankingLiveMetrics;
  lastVerified: string;
}

export interface RankingTrendingFeed {
  hfTrendingLocal: Array<{
    id: string;
    likes: number | null;
    downloads: number | null;
    url: string;
  }>;
  openRouterNewest: Array<{
    id: string;
    name: string;
    created: string;
    contextLength: number | null;
  }>;
}

export interface RankingsCatalog {
  lastSynced: string;
  methodologyNote: LocalizedString;
  sources: Record<RankingCategory, RankingSourceBadge[]>;
  entries: RankedAiEntry[];
  trendingFromApis: RankingTrendingFeed;
}

/* ==========================================================================
   9. Daily AI News & Community Briefing Newsletter (`src/data/news.json`)
   ========================================================================== */

export type NewsStoryCategory =
  | 'local-ai'
  | 'cloud-ai'
  | 'hardware'
  | 'coding-agent'
  | 'community-pulse';

export const NEWS_STORY_CATEGORIES: readonly NewsStoryCategory[] = [
  'local-ai',
  'cloud-ai',
  'hardware',
  'coding-agent',
  'community-pulse',
] as const;

export interface DailyNewsStory {
  id: string;
  category: NewsStoryCategory;
  headline: LocalizedString;
  summary: LocalizedString;
  /** Synthesized real-user reactions from Reddit, GeekNews, HN, and AI YouTube discussions */
  communityReaction: LocalizedString;
  /** Practical takeaway for local PC / Mac / mobile hardware & free cloud combos */
  hardwareTakeaway: LocalizedString;
  sourceName: string;
  sourceUrl: string;
  relatedModelSlug?: string;
  relatedDeviceSlug?: string;
}

export interface DailyNewsCommunityPulse {
  hotDebate: LocalizedString;
  praised: LocalizedString;
  criticized: LocalizedString;
  bottomLine: LocalizedString;
}

export interface DailyNewsIssue {
  /** URL-safe unique slug, e.g., "2026-12-09-daily-ai-briefing" */
  slug: string;
  issueNumber: number;
  /** ISO date YYYY-MM-DD */
  date: string;
  badge: LocalizedString;
  title: LocalizedString;
  subtitle: LocalizedString;
  tldr: LocalizedStringArray;
  stories: DailyNewsStory[];
  communityPulse: DailyNewsCommunityPulse;
  shortsIdea: LocalizedString;
  sourcesTracked: string[];
  readingTimeMin: number;
}

export interface DailyNewsCatalog {
  lastSynced: string;
  issues: DailyNewsIssue[];
}

/* ==========================================================================
   10. AI Practical Tips, Free Courses, Vibe Coding & Hot Trends (`src/data/trends.json`)
   ========================================================================== */

export type AiTrendCategory =
  | 'vibe-coding-games'
  | 'ai-side-hustle'
  | 'free-courses'
  | 'ai-tips';

export const AI_TREND_CATEGORIES: readonly AiTrendCategory[] = [
  'vibe-coding-games',
  'ai-side-hustle',
  'free-courses',
  'ai-tips',
] as const;

export interface AiTrendLink {
  label: string;
  url: string;
}

export interface AiTrendHardwareReq {
  goalId: string;
  minUsableGB: number;
  recommendedUsableGB: number;
  summary: LocalizedString;
  recommendedDeviceSlug?: string;
  recommendedDeviceLabel?: string;
  preferredTab?: ModelCategory;
}

export interface AiTrendPlaybook {
  id: string;
  category: AiTrendCategory;
  badge: LocalizedString;
  title: LocalizedString;
  summary: LocalizedString;
  costLabel: LocalizedString;
  difficulty: 'beginner' | 'intermediate' | 'all';
  actionSteps: LocalizedStringArray;
  realityCheck: LocalizedString;
  hardwareReq?: AiTrendHardwareReq;
  officialLinks: AiTrendLink[];
  linksLastVerified?: string;
  relatedInternalPath?: string;
  relatedToolLabel?: LocalizedString;
  updatedAt: string;
}

export interface LiveTrendPulseItem {
  id: string;
  category: AiTrendCategory;
  lang: 'ko' | 'en';
  title: string;
  source: string;
  url: string;
  publishedAt: string;
}

export interface TrendsCatalog {
  lastSynced: string;
  playbooks: AiTrendPlaybook[];
  livePulse: LiveTrendPulseItem[];
  searchTrends?: SearchTrendGroup[];
}

export interface SearchTrendSeries {
  keyword: string;
  displayLabel: LocalizedString;
  color: string;
  /** 12 monthly relative search interest points (0-100 scale, Google Trends style) */
  points: number[];
  /** Latest point vs 6-month baseline delta text, e.g. "+145%" */
  growthLabel: string;
  takeaway: LocalizedString;
}

export interface SearchTrendGroup {
  id: string;
  tabLabel: LocalizedString;
  subtitle: LocalizedString;
  months: string[];
  googleTrendsUrl: string;
  series: SearchTrendSeries[];
}

/* ==========================================================================
   11. Local AI Hardware vs Cloud Cost & Community Reviews (`src/data/hardware-roi.json`)
   ========================================================================== */

export interface HardwareRoiPresetItem {
  deviceSlug: string;
  tierTag: LocalizedString;
  priceKrw: number;
  priceUsd: number;
  /** If true, weekly sync auto-adjusts priceKrw gently when FX shifts > 4% (rounded to 10,000 KRW) */
  autoSyncKrwFromFx?: boolean;
  loadWatts: number;
  idleWatts: number;
  maxModelSummary: LocalizedString;
  cloudEquivalentSummary: LocalizedString;
  bestFor: LocalizedString;
  caveat: LocalizedString;
}

export interface LocalVsCloudTierReview {
  id: string;
  presetSlug: string;
  tierName: LocalizedString;
  badge: LocalizedString;
  representativeModels: string[];
  cloudParityPercent: number;
  cloudParityLabel: LocalizedString;
  redditSummary: LocalizedString;
  pros: LocalizedString;
  cons: LocalizedString;
  sourcesLabel: string;
}

export interface HardwareWatchlistItem {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  tag: 'apple-silicon' | 'nvidia-dgx' | 'gpu-price';
}

export interface HardwareRoiCatalog {
  lastSynced: string;
  usdToKrw: number;
  presets: HardwareRoiPresetItem[];
  communityTierReviews: LocalVsCloudTierReview[];
  newHardwareWatchlist: HardwareWatchlistItem[];
}


