import type {
  HardwareRoiPresetItem,
  Locale,
  LocalizedString,
} from '@/types/schema';

export type HardwareRoiPreset = HardwareRoiPresetItem;

export interface CloudSubscriptionPreset {
  id: string;
  label: LocalizedString;
  detail: LocalizedString;
  monthlyKrw: number;
  monthlyUsd: number;
}

export interface RoiMatchupPreset {
  id: string;
  label: LocalizedString;
  primarySlug: string;
  compareSlug: string;
  cloudPresetId: string;
}

export const CLOUD_SUBSCRIPTION_PRESETS: CloudSubscriptionPreset[] = [
  {
    id: 'single-20',
    label: {
      en: '1 Pro Plan ($20/mo)',
      ko: '기본 유료 1개 (월 2.9만 원 · $20)',
      ja: '有料1プラン（月$20）',
      es: '1 plan Pro ($20/mes)',
    },
    detail: {
      en: 'ChatGPT Plus, Claude Pro, or Google AI Pro (1 subscription)',
      ko: 'ChatGPT Plus · Claude Pro · Google AI Pro 중 1개 구독',
      ja: 'ChatGPT Plus / Claude Pro / Google AI Pro のいずれか1つ',
      es: 'ChatGPT Plus, Claude Pro o Google AI Pro (1 suscripción)',
    },
    monthlyKrw: 29000,
    monthlyUsd: 20,
  },
  {
    id: 'dual-40',
    label: {
      en: '2 Plans ($40/mo)',
      ko: '실무 2개 조합 (월 5.8만 원 · $40)',
      ja: '実務2プラン併用（月$40）',
      es: '2 planes combinados ($40/mes)',
    },
    detail: {
      en: 'ChatGPT + Claude or Cursor Pro + AI Assistant',
      ko: 'ChatGPT + Claude 또는 Cursor Pro + 일반 AI 2개 동시 구독',
      ja: 'ChatGPT + Claude、またはCursor Pro + 汎用AIの2つ併用',
      es: 'ChatGPT + Claude o Cursor Pro + asistente principal',
    },
    monthlyKrw: 58000,
    monthlyUsd: 40,
  },
  {
    id: 'heavy-100',
    label: {
      en: 'Heavy Builder ($100/mo)',
      ko: '헤비 개발·제작 (월 14.5만 원 · $100)',
      ja: 'ヘビー開発者（月$100）',
      es: 'Uso intensivo / API ($100/mes)',
    },
    detail: {
      en: 'Claude Max / Cursor + API tokens + Image/Video credits',
      ko: 'Claude Max · 코딩 에이전트 API · 이미지/영상 크레딧 합산',
      ja: 'Claude Max・開発API・画像/動画生成クレジット合算',
      es: 'Claude Max / Cursor + tokens de API + créditos de imagen/vídeo',
    },
    monthlyKrw: 145000,
    monthlyUsd: 100,
  },
  {
    id: 'pro-200',
    label: {
      en: 'Power / Small Team ($200/mo)',
      ko: '최상위 프로 · 팀 (월 29만 원 · $200)',
      ja: '最上位プロ・小規模チーム（月$200）',
      es: 'Pro máximo / Equipo ($200/mes)',
    },
    detail: {
      en: 'ChatGPT Pro / Claude Ultra / Small team API spend',
      ko: 'ChatGPT Pro · Claude Ultra · 3~5인 소규모 팀 공용 API',
      ja: 'ChatGPT Pro / Claude Ultra / 小規模チームAPI利用',
      es: 'ChatGPT Pro / Claude Ultra / Gasto API de equipo pequeño',
    },
    monthlyKrw: 290000,
    monthlyUsd: 200,
  },
];

export const ROI_MATCHUP_PRESETS: RoiMatchupPreset[] = [
  {
    id: 'mini-vs-spark',
    label: {
      en: 'Mac mini M4 24GB vs DGX Spark',
      ko: '맥미니 M4 24GB vs DGX 스파크',
      ja: 'Mac mini M4 24GB vs DGX Spark',
      es: 'Mac mini M4 24GB vs DGX Spark',
    },
    primarySlug: 'mac-mini-m4-24gb',
    compareSlug: 'nvidia-dgx-spark-128gb',
    cloudPresetId: 'dual-40',
  },
  {
    id: 'studio-vs-spark',
    label: {
      en: 'Mac Studio M5 Max vs DGX Spark (128GB)',
      ko: '맥 스튜디오 M5 Max vs DGX 스파크 (128GB 맞대결)',
      ja: 'Mac Studio M5 Max vs DGX Spark（128GB対決）',
      es: 'Mac Studio M5 Max vs DGX Spark (128GB)',
    },
    primarySlug: 'mac-studio-m5-max-128gb',
    compareSlug: 'nvidia-dgx-spark-128gb',
    cloudPresetId: 'pro-200',
  },
  {
    id: 'mini-vs-3060',
    label: {
      en: 'Mac mini M4 24GB vs RTX 3060 12GB PC',
      ko: '맥미니 M4 24GB vs RTX 3060 PC (입문 가성비)',
      ja: 'Mac mini M4 24GB vs RTX 3060 PC',
      es: 'Mac mini M4 24GB vs PC RTX 3060 12GB',
    },
    primarySlug: 'mac-mini-m4-24gb',
    compareSlug: 'rtx-3060-12gb',
    cloudPresetId: 'single-20',
  },
  {
    id: 'pro64-vs-5090',
    label: {
      en: 'Mac mini M4 Pro 64GB vs RTX 5090 PC',
      ko: '맥미니 M4 Pro 64GB vs RTX 5090 PC',
      ja: 'Mac mini M4 Pro 64GB vs RTX 5090 PC',
      es: 'Mac mini M4 Pro 64GB vs PC RTX 5090',
    },
    primarySlug: 'mac-mini-m4-pro-64gb',
    compareSlug: 'rtx-5090-32gb',
    cloudPresetId: 'heavy-100',
  },
];

export interface RoiUiCopy {
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  heroTitle: string;
  heroSubtitle: string;
  priceSyncedBadge: string;
  redditGuideTitle: string;
  redditGuideSubtitle: string;
  repModelsLabel: string;
  cloudParityTitle: string;
  prosLabel: string;
  consLabel: string;
  testInCalcCta: string;
  watchlistTitle: string;
  watchlistSubtitle: string;
  watchlistEmpty: string;
  openArticleCta: string;
  quickMatchupsTitle: string;
  selectPrimaryLabel: string;
  selectCompareLabel: string;
  settingsTitle: string;
  priceLabel: string;
  comparePriceLabel: string;
  dailyHoursLabel: string;
  server24x7Label: string;
  server24x7Hint: string;
  electricityRateLabel: string;
  horizonLabel: string;
  cloudTierLabel: string;
  customCloudLabel: string;
  yearsSuffix: string;
  monthsSuffix: string;
  perMonthSuffix: string;
  hoursPerDaySuffix: string;
  tcoComparisonTitle: string;
  hardwareUpfrontLabel: string;
  cumulativePowerLabel: string;
  monthlyPowerLabel: string;
  totalTcoLabel: string;
  cloudTotalLabel: string;
  breakEvenLabel: string;
  netDiffLabel: string;
  savesMoneyLabel: string;
  costsMoreLabel: string;
  neverBreakEvenLabel: string;
  capabilityTitle: string;
  usableMemLabel: string;
  bandwidthLabel: string;
  runnableModelsLabel: string;
  topChatLabel: string;
  topCodingLabel: string;
  topImageLabel: string;
  maxLocalTierLabel: string;
  cloudEquivLabel: string;
  bestForLabel: string;
  caveatLabel: string;
  viewFullSpecsCta: string;
  verdictTitle: string;
  verdictHwWin: string;
  verdictHybridWin: string;
  verdictCloudWin: string;
  cloudGuideCta: string;
  scannerCta: string;
  homeCardBadge: string;
  homeCardTitle: string;
  homeCardSubtitle: string;
  homeCardCta: string;
  faqTitle: string;
  faqs: Array<{ q: string; a: string }>;
}

const EN_ROI: RoiUiCopy = {
  navLabel: 'PC vs Cloud',
  metaTitle: 'Mac Studio vs NVIDIA DGX Spark for Local AI (2026): Cost, Watts & Speed',
  metaDescription:
    'Mac Studio vs DGX Spark for local AI: memory bandwidth, usable RAM, watts, electricity cost and break-even vs cloud AI. Run the payback calculator with your own usage.',
  badge: 'Mac Studio · Mac mini · DGX Spark vs Cloud AI',
  heroTitle: 'Mac Studio vs DGX Spark: Local AI Cost & Performance',
  heroSubtitle:
    'Compare Mac Studio (M5 Max & M3 Ultra), NVIDIA DGX Spark, and Mac mini M4 for Local AI: memory bandwidth, safe usable RAM, power draw, Reddit user consensus, and break-even cost vs Cloud AI subscriptions.',
  priceSyncedBadge: 'Prices & FX Auto-Tracked Weekly',
  redditGuideTitle: 'Real-World Local AI Level by Machine (Reddit r/LocalLLaMA Consensus)',
  redditGuideSubtitle:
    'Plain-English breakdown of what models each Mac / DGX Spark actually runs and how close they feel to paid Cloud AI, synthesized from real user reviews.',
  repModelsLabel: 'Popular Local Models',
  cloudParityTitle: 'Real-World Feel vs Paid Cloud AI',
  prosLabel: 'What Owners Love',
  consLabel: 'Honest Limitations',
  testInCalcCta: 'Compare Cost in Calculator',
  watchlistTitle: 'Auto-Tracked New Local AI Hardware & Price Moves',
  watchlistSubtitle:
    'Automatically refreshed weekly alongside USD/KRW exchange rates so new Apple Silicon Macs, NVIDIA DGX Spark updates, and GPU price shifts surface promptly.',
  watchlistEmpty: 'Hardware launch & price feed syncs automatically each week.',
  openArticleCta: 'Read Update',
  quickMatchupsTitle: 'Popular Head-to-Head Matchups',
  selectPrimaryLabel: 'Machine A (Primary)',
  selectCompareLabel: 'Machine B (Compare)',
  settingsTitle: 'Customize Your Usage & Costs',
  priceLabel: 'Machine A Price ($)',
  comparePriceLabel: 'Machine B Price ($)',
  dailyHoursLabel: 'Active AI Usage / Day',
  server24x7Label: '24/7 Home AI Server (Count Idle Power)',
  server24x7Hint: 'Includes idle electricity for remaining hours of the day',
  electricityRateLabel: 'Electricity Rate ($/kWh)',
  horizonLabel: 'Comparison Period',
  cloudTierLabel: 'Cloud AI Subscription Benchmark',
  customCloudLabel: 'Custom Monthly Cloud Spend ($/mo)',
  yearsSuffix: 'yr',
  monthsSuffix: 'mo',
  perMonthSuffix: '/mo',
  hoursPerDaySuffix: 'h/day',
  tcoComparisonTitle: 'Total Hardware Cost (Price + Electricity) vs Cloud Subscription',
  hardwareUpfrontLabel: 'Hardware Upfront',
  cumulativePowerLabel: 'Electricity',
  monthlyPowerLabel: 'Est. Electricity',
  totalTcoLabel: 'Total Hardware Cost',
  cloudTotalLabel: 'Cloud Subscription Total',
  breakEvenLabel: 'Payback Time',
  netDiffLabel: 'Net Difference vs Cloud',
  savesMoneyLabel: 'Hardware Saves',
  costsMoreLabel: 'Cloud Is Cheaper by',
  neverBreakEvenLabel: 'Over 15+ years (Cloud wins on cost)',
  capabilityTitle: 'Live Local AI Capability Check (Real Catalog Math)',
  usableMemLabel: 'Safe Usable Memory',
  bandwidthLabel: 'Memory Bandwidth',
  runnableModelsLabel: 'Runnable Catalog Models',
  topChatLabel: 'Top Local Chat',
  topCodingLabel: 'Top Local Coding',
  topImageLabel: 'Top Local Image',
  maxLocalTierLabel: 'Realistic Ceiling',
  cloudEquivLabel: 'Cloud Intelligence Equiv.',
  bestForLabel: 'Best For',
  caveatLabel: 'Honest Caveat',
  viewFullSpecsCta: 'Full Compatibility Report',
  verdictTitle: 'Honest Buying Verdict',
  verdictHwWin:
    'Pays for itself within your target period! Buying dedicated Local AI hardware makes strong financial sense alongside 100% privacy and zero rate limits.',
  verdictHybridWin:
    'Takes a bit longer to pay back on subscription savings alone, but great value if you prioritize privacy, unlimited offline runs, or also use it as your daily computer.',
  verdictCloudWin:
    'On pure cost, Cloud AI subscriptions win by a wide margin at this monthly spend. Only buy this machine if you strictly need offline privacy, native CUDA fine-tuning, or team workloads.',
  cloudGuideCta: 'See $0 Free Cloud AI Combo',
  scannerCta: 'Scan My Current PC First',
  homeCardBadge: 'MAC MINI · MACBOOK · DGX SPARK',
  homeCardTitle: 'Buy a Mac mini / DGX Spark vs Pay for Cloud AI? (Cost + Real Level)',
  homeCardSubtitle:
    'See how Local AI on Mac mini, MacBook, Mac Studio, and DGX Spark compares to ChatGPT/Claude based on Reddit reviews — plus upfront price, electricity bill, and payback calculator.',
  homeCardCta: 'Compare PC vs Cloud',
  faqTitle: 'Local AI Hardware Buying FAQ (2026)',
  faqs: [
    {
      q: 'Mac mini M4 vs NVIDIA DGX Spark: Which one makes more sense for Local AI?',
      a: 'For individual Local AI starters, Mac mini M4 (24GB) or M4 Pro (48–64GB) wins overwhelmingly on cost, silence, and electricity (~28–45W). NVIDIA DGX Spark (about $6,950) is built for AI engineers and labs needing native CUDA, 128GB unified memory for 70B LoRA fine-tuning, TensorRT-LLM FP4 (up to 200B), or 2-unit 256GB ConnectX-7 clustering.',
    },
    {
      q: 'Why is Mac Studio M5 Max (128GB) or M3 Ultra faster than DGX Spark for 70B single-user chat?',
      a: 'Single-user LLM token generation is memory-bandwidth bound. Mac Studio M5 Max delivers ~614 GB/s and Mac Studio M3 Ultra delivers 819 GB/s (up to 512GB unified memory) vs NVIDIA DGX Spark’s 273 GB/s LPDDR5X — 2.2x to 3.0x faster interactive token output. DGX Spark pulls ahead on native CUDA compute, TensorRT-LLM NVFP4, prompt prefill, and local LoRA fine-tuning.',
    },
    {
      q: 'Mac Studio M3 Ultra vs NVIDIA DGX Spark: Which should I choose?',
      a: 'Choose Mac Studio M3 Ultra (96GB–512GB, 819 GB/s) if you want maximum interactive tok/s on 70B–400B+ MoE models via Apple MLX/llama.cpp with quiet desktop acoustics. Choose NVIDIA DGX Spark (128GB, 273 GB/s) if you strictly need native NVIDIA CUDA, NeMo/Unsloth fine-tuning, TensorRT-LLM prototyping, or 2-unit 256GB ConnectX-7 clustering.',
    },
    {
      q: 'If I only spend $20/mo on ChatGPT or Claude, should I buy a Local AI box to save money?',
      a: 'Purely for saving money, no — $20/mo is $720 over 3 years, which is cheaper than almost any dedicated AI machine while giving access to frontier models. Dedicated Local AI hardware pays off financially when replacing $100–$200+/mo API/team bills, or when privacy, offline work, and uncapped local runs are your real priority.',
    },
  ],
};

const KO_ROI: RoiUiCopy = {
  navLabel: '장비 vs 구독',
  metaTitle: 'Mac Studio vs DGX Spark 로컬 AI 비교 (2026): 비용·전력·속도',
  metaDescription:
    'Mac Studio(M5 Max·M3 Ultra) vs NVIDIA DGX Spark·맥미니 로컬 AI 비교: 메모리 대역폭, 안전 가용 RAM, 소비전력·전기료, 클라우드 구독 대비 본전 회수 기간을 직접 계산해 보세요.',
  badge: 'Mac Studio · 맥미니 · DGX Spark vs 클라우드 AI 비교',
  heroTitle: 'Mac Studio vs DGX Spark & 맥미니: 로컬 AI 비용·성능 비교',
  heroSubtitle:
    '맥 스튜디오(M5 Max·M3 Ultra), NVIDIA DGX Spark, 맥미니 M4로 어떤 로컬 AI를 돌릴 수 있고 ChatGPT·Claude 대비 체감 수준은 어느 정도인지 레딧 실사용 평과 기기값·월 전기료·본전 계산기로 한 번에 비교해 보세요.',
  priceSyncedBadge: '가격·환율·신제품 주간 자동 추적',
  redditGuideTitle: '맥미니·맥북·DGX 스파크 로컬 AI 실사용 체감 수준 (레딧·사용자 평 종합)',
  redditGuideSubtitle:
    '어려운 스펙 숫자 대신, 실제 구매자(Reddit r/LocalLLaMA·맥 커뮤니티)들이 평가한 “돌릴 수 있는 대표 모델”과 “유료 클라우드 AI 대비 체감 수준”을 쉽게 정리했습니다.',
  repModelsLabel: '대표 실행 로컬 AI',
  cloudParityTitle: '유료 클라우드 AI 대비 실사용 체감 수준',
  prosLabel: '실사용자 호평',
  consLabel: '솔직한 한계점',
  testInCalcCta: '이 장비로 비용 계산하기',
  watchlistTitle: '신규 로컬 AI 장비 출시 · 가격 변동 자동 감지',
  watchlistSubtitle:
    '매주 환율(USD/KRW)과 애플 실리콘(M5/M6)·NVIDIA DGX 스파크·GPU 신제품/가격 소식을 자동으로 수집해 반영합니다.',
  watchlistEmpty: '신규 로컬 AI 장비 및 가격 변동 소식이 매주 자동 수집됩니다.',
  openArticleCta: '소식 보기',
  quickMatchupsTitle: '인기 맞대결 바로 비교',
  selectPrimaryLabel: '비교 기기 A (메인)',
  selectCompareLabel: '비교 기기 B (대조)',
  settingsTitle: '내 사용 패턴 · 비용 조건 조절 (가격 직접 수정 가능)',
  priceLabel: '기기 A 가격 (원)',
  comparePriceLabel: '기기 B 가격 (원)',
  dailyHoursLabel: '하루 AI 집중 사용 시간',
  server24x7Label: '24시간 개인 AI 서버 가동 (대기전력 포함)',
  server24x7Hint: 'AI 미사용 시간에도 전원을 켜두는 대기전력 전기료를 합산합니다',
  electricityRateLabel: '전기요금 단가 (원/kWh)',
  horizonLabel: '비교 기간',
  cloudTierLabel: '비교할 클라우드 AI 월 구독료',
  customCloudLabel: '직접 입력 (월 클라우드 지출, 원)',
  yearsSuffix: '년',
  monthsSuffix: '개월',
  perMonthSuffix: '/월',
  hoursPerDaySuffix: '시간/일',
  tcoComparisonTitle: '총 비용(기기값 + 전기료) vs 클라우드 누적 구독료',
  hardwareUpfrontLabel: '초기 기기값',
  cumulativePowerLabel: '누적 전기료',
  monthlyPowerLabel: '월 예상 전기료',
  totalTcoLabel: '총 유지비',
  cloudTotalLabel: '클라우드 누적 구독료',
  breakEvenLabel: '구독료 본전 회수 기간',
  netDiffLabel: '클라우드 대비 차액',
  savesMoneyLabel: '로컬이 절약',
  costsMoreLabel: '클라우드가 저렴',
  neverBreakEvenLabel: '15년 이상 (비용만 보면 클라우드 압승)',
  capabilityTitle: '실제 카탈로그 기반 로컬 AI 실행 모델 & 속도 비교',
  usableMemLabel: 'OS 안전 가용 메모리',
  bandwidthLabel: '메모리 대역폭',
  runnableModelsLabel: '실행 가능 모델 수',
  topChatLabel: '최상위 로컬 채팅',
  topCodingLabel: '최상위 로컬 코딩',
  topImageLabel: '최상위 로컬 이미지',
  maxLocalTierLabel: '실전 한계 티어',
  cloudEquivLabel: '체감 클라우드 AI 수준',
  bestForLabel: '이런 분께 추천',
  caveatLabel: '솔직한 주의점',
  viewFullSpecsCta: '기기 상세 호환성 보기',
  verdictTitle: '현실적인 구매 판정',
  verdictHwWin:
    '설정한 기간 안에 클라우드 구독료 본전을 뽑습니다! 무제한 사용과 100% 보안 이점까지 고려하면 전용 로컬 AI 장비 투자가 매우 합리적입니다.',
  verdictHybridWin:
    '순수 구독료 회수에는 시간이 조금 더 걸리지만, 일상 PC·작업용 컴퓨터를 겸하거나 보안·무제한 오프라인 활용이 중요하다면 충분히 만족스러운 선택입니다.',
  verdictCloudWin:
    '순수 비용만 따지면 현재 월 구독료 구간에서는 클라우드 AI 구독이 압도적으로 유리합니다. 오프라인 기밀 보안, CUDA 파인튜닝, 팀 공용 서버 목적이 아니라면 먼저 무료 클라우드 조합을 추천합니다.',
  cloudGuideCta: '0원 무료 클라우드 황금 조합 보기',
  scannerCta: '내 현재 PC 먼저 3초 진단',
  homeCardBadge: '맥미니 · 맥북 · DGX 스파크 실사용 비교',
  homeCardTitle: '맥미니·맥북·DGX 스파크로 어디까지 될까? 기기값·전기료 vs 클라우드 구독 비교',
  homeCardSubtitle:
    '레딧 실사용 평으로 정리한 맥·DGX 스파크의 클라우드 AI 대비 체감 수준부터, 기기 가격·월 전기료·구독료 본전 계산까지 한눈에 비교해 보세요.',
  homeCardCta: '장비 vs 구독 비교하기',
  faqTitle: '로컬 AI 장비 입문 자주 묻는 질문 (2026)',
  faqs: [
    {
      q: '맥미니 M4 입문 vs NVIDIA DGX 스파크, 일반 사용자에게 뭐가 맞나요?',
      a: '개인 로컬 AI 입문과 일상 활용은 맥미니 M4(24GB)나 M4 Pro(48~64GB)가 가격·소음·전기료(25~45W) 모두 압도적으로 합리적입니다. NVIDIA DGX 스파크(국내 실거래가 약 950만 원대)는 128GB 통합 메모리에서 네이티브 CUDA·70B 파인튜닝·TensorRT-LLM FP4(최대 200B)·2대 직결(256GB)이 꼭 필요한 AI 개발자·연구실용 머신입니다.',
    },
    {
      q: '왜 같은 128GB인데 70B 챗봇 속도는 맥 스튜디오(M5 Max·M3 Ultra)가 DGX 스파크보다 빠른가요?',
      a: '단일 사용자의 LLM 텍스트 생성 속도(tok/s)는 연산력보다 메모리 대역폭에 비례합니다. 맥 스튜디오 M5 Max(614 GB/s)와 M3 Ultra(819 GB/s · 최대 512GB)는 DGX 스파크(273 GB/s)보다 대역폭이 2.2~3배 넓어 70B 대화·코딩 속도가 훨씬 빠릅니다. 반면 DGX 스파크는 네이티브 CUDA, TensorRT-LLM NVFP4, 대량 배치 처리, 로컬 파인튜닝에서 압도적입니다.',
    },
    {
      q: 'Mac Studio M3 Ultra vs NVIDIA DGX Spark 중 어떤 선택이 맞나요?',
      a: '70B~400B급 대형 MoE 모델(DeepSeek V4·Kimi K3 등)을 조용하고 빠른 대화 속도(819 GB/s)로 추론하는 것이 목적이라면 Mac Studio M3 Ultra(96GB~512GB)가 유리합니다. 반면 NVIDIA CUDA 기반 파인튜닝(Unsloth/NeMo), FP4 배포 테스트, 2대 직결(256GB) 클러스터가 필수라면 NVIDIA DGX Spark가 정답입니다.',
    },
    {
      q: '월 2만 9천 원짜리 ChatGPT나 Claude 구독을 아끼려고 맥미니를 사는 게 이득인가요?',
      a: '순수 구독료 절약만 놓고 보면 월 2.9만 원은 3년에 약 104만 원이라 129만 원짜리 맥미니 M4 24GB로도 3년 안에 본전을 뽑기 어렵고 지능도 최신 클라우드 프론티어가 높습니다. 대신 원래 맥을 메인 PC로 쓰면서 로컬 AI를 덤으로 활용하거나, 월 10만~30만 원대 헤비 API·사내 기밀 문서를 다룰 때 투자 가치가 극대화됩니다.',
    },
  ],
};

const JA_ROI: RoiUiCopy = {
  priceSyncedBadge: '価格と為替を毎週自動更新',
  redditGuideTitle: '機種別に見るローカルAIの実力（Reddit r/LocalLLaMAでの評価）',
  redditGuideSubtitle:
    '各MacやDGX Sparkで実際に動くモデルと、有料クラウドAIにどこまで近い使い心地かを、利用者のレビューからわかりやすくまとめました。',
  repModelsLabel: '人気のローカルモデル',
  cloudParityTitle: '有料クラウドAIとの使用感の違い',
  prosLabel: '利用者が評価する点',
  consLabel: '実際の制約',
  testInCalcCta: '計算ツールで費用を比較する',
  watchlistTitle: 'ローカルAI向け新機種と価格動向の自動追跡',
  watchlistSubtitle:
    'USD/KRWの為替レートとともに毎週自動更新し、Apple Silicon搭載Macの新機種、NVIDIA DGX Sparkの最新情報、GPUの価格変動をお知らせします。',
  watchlistEmpty: '新製品と価格の情報は毎週自動で同期します。',
  openArticleCta: '最新情報を読む',
  quickMatchupsTitle: 'よく比較される機種',
  selectPrimaryLabel: '機種A（基準）',
  selectCompareLabel: '機種B（比較対象）',
  settingsTitle: '使用時間と費用の設定',
  priceLabel: '機種Aの価格 ($)',
  comparePriceLabel: '機種Bの価格 ($)',
  dailyHoursLabel: '1日のAI稼働時間',
  server24x7Label: '24/7稼働の自宅AIサーバー（待機電力を含む）',
  server24x7Hint: '稼働時間以外の待機電力にかかる電気代も含めます。',
  electricityRateLabel: '電気料金単価 ($/kWh)',
  horizonLabel: '比較期間',
  cloudTierLabel: '比較するクラウドAIの料金プラン',
  customCloudLabel: 'クラウドの月額費用を指定 ($/mo)',
  yearsSuffix: '年',
  monthsSuffix: 'か月',
  perMonthSuffix: '/月',
  hoursPerDaySuffix: 'h/日',
  tcoComparisonTitle: '機器の総費用（本体価格＋電気代）とクラウド利用料の比較',
  hardwareUpfrontLabel: '本体価格',
  cumulativePowerLabel: '電気代',
  monthlyPowerLabel: '推定電気代',
  totalTcoLabel: '機器の総費用',
  cloudTotalLabel: 'クラウド利用料の合計',
  breakEvenLabel: '費用の回収期間',
  netDiffLabel: 'クラウドとの差額',
  savesMoneyLabel: '機器購入で節約できる額',
  costsMoreLabel: 'クラウドで節約できる額',
  neverBreakEvenLabel: '15年以上（クラウドのほうが割安です）',
  capabilityTitle: 'カタログの数値からローカルAIの性能をリアルタイムで判定',
  usableMemLabel: '余裕を持って使えるメモリ',
  bandwidthLabel: 'メモリ帯域幅',
  runnableModelsLabel: 'カタログ内で動作するモデル',
  topChatLabel: 'チャット向けの最適なローカルモデル',
  topCodingLabel: 'コーディング向けの最適なローカルモデル',
  topImageLabel: '画像向けの最適なローカルモデル',
  maxLocalTierLabel: '実用上の上限',
  cloudEquivLabel: '同等の性能のクラウドAI',
  bestForLabel: '適した用途',
  caveatLabel: '注意点',
  viewFullSpecsCta: '互換性レポートの詳細',
  verdictTitle: '購入の判断',
  verdictHwWin:
    '目標期間内に費用を回収できます。プライバシーを100%守れ、利用回数の制限もないため、ローカルAI専用機の購入は経済的にも有利です。',
  verdictHybridWin:
    '月額料金の節約だけで費用を回収するにはもう少し時間がかかります。プライバシーや無制限のオフライン利用を重視する方、普段使いのPCを兼ねる方にはお得です。',
  verdictCloudWin:
    'この月額ならクラウドAIが大幅に割安です。オフラインでの機密保持、ネイティブCUDAでの微調整、チームでの処理が必須の場合に限り、購入をご検討ください。',
  cloudGuideCta: '無料クラウドAIの組み合わせを見る（$0）',
  scannerCta: 'まず今のPCを診断する',
  faqTitle: 'ローカルAI用機器の購入に関するよくある質問（2026）',
  faqs: [
    {
      q: 'ローカルAIにはMac mini M4とNVIDIA DGX Sparkのどちらが向いていますか？',
      a: '個人で始めるなら、価格、静音性、消費電力（~28–45W）でMac mini M4（24GB）かM4 Pro（48–64GB）が圧倒的に有利です。NVIDIA DGX Spark（約$6,950）は、ネイティブCUDA、70BのLoRA微調整用の128GBユニファイドメモリ、TensorRT-LLM FP4（最大200B）、ConnectX-7で2台をつなぐ256GBクラスタが必要なAIエンジニアや研究室向けです。',
    },
    {
      q: '70Bで1人でチャットする場合、Mac Studio M5 Max（128GB）やM3 UltraがDGX Sparkより速いのはなぜですか？',
      a: '1人で使う場合、LLMのトークン生成速度はメモリ帯域幅で決まります。NVIDIA DGX SparkのLPDDR5Xは273 GB/sで、Mac Studio M5 Maxは~614 GB/s、Mac Studio M3 Ultraは819 GB/s（ユニファイドメモリ最大512GB）です。対話時の出力速度は2.2x～3.0xです。ネイティブCUDA演算、TensorRT-LLM NVFP4、プロンプトの事前処理、ローカルでのLoRA微調整ではDGX Sparkが優位です。',
    },
    {
      q: 'Mac Studio M3 UltraとNVIDIA DGX Sparkのどちらを選べばよいですか？',
      a: '静かなデスクトップ環境でApple MLX/llama.cppを使い、70B–400B+のMoEモデルで対話時のtok/sを最大化するならMac Studio M3 Ultra（96GB–512GB、819 GB/s）がおすすめです。ネイティブNVIDIA CUDA、NeMo/Unslothでの微調整、TensorRT-LLMでの試作、ConnectX-7で2台をつなぐ256GBクラスタが必須ならNVIDIA DGX Spark（128GB、273 GB/s）が適しています。',
    },
    {
      q: 'ChatGPTやClaudeの支払いが$20/moだけなら、節約のためにローカルAI専用機を買うべきですか？',
      a: '節約だけが目的ならおすすめしません。$20/moなら3年間で$720です。ほとんどのAI専用機より安く、最先端モデルも使えます。APIやチームの費用が$100–$200+/moで、その代わりに使う場合や、プライバシー、オフライン作業、無制限のローカル実行を重視する場合は専用機を買う価値があります。',
    },
  ],
  navLabel: '機材 vs 課金',
  metaTitle: 'Mac mini・MacBook・DGX Spark vs クラウドAI比較 — 実使用レベル＆維持費計算',
  metaDescription:
    'Mac mini M4、MacBook Pro、Mac Studio M5 Max、NVIDIA DGX Sparkで動くローカルAIの体感レベル（Reddit実使用まとめ）と本体・電気代 vs クラウド月額課金を徹底比較。',
  badge: 'Mac mini · MacBook · DGX Spark vs クラウドAI',
  heroTitle: 'ローカルAI機材購入 vs クラウド月額課金、どちらが得？',
  heroSubtitle:
    'Mac miniやMacBook、DGX Sparkで動くローカルAIはChatGPTやClaudeと比べてどの水準なのか？Redditユーザーの実体験まとめと本体価格・電気代 vs クラウド課金比較を一目で確認できます。',
  homeCardBadge: 'MAC MINI · MACBOOK · DGX SPARK',
  homeCardTitle: 'Mac mini・DGX Sparkはどこまで動く？ 機材費・電気代 vs クラウド課金比較',
  homeCardSubtitle:
    'Reddit実使用レビューに基づくクラウドAI比較レベルと、本体＋電気代 vs 月額課金の損益分岐点計算機。',
  homeCardCta: '機材 vs 課金を比較する',
};

const ES_ROI: RoiUiCopy = {
  priceSyncedBadge: 'Actualización automática semanal de precios y tipos de cambio',
  redditGuideTitle: 'Rendimiento real de la IA local por equipo (consenso de Reddit r/LocalLLaMA)',
  redditGuideSubtitle:
    'Descubre qué modelos funcionan en cada Mac o DGX Spark y cómo se compara la experiencia con la IA de pago en la nube según las reseñas de usuarios.',
  repModelsLabel: 'Modelos locales populares',
  cloudParityTitle: 'Experiencia frente a la IA de pago en la nube',
  prosLabel: 'Lo que más valoran los usuarios',
  consLabel: 'Limitaciones reales',
  testInCalcCta: 'Comparar costos en la calculadora',
  watchlistTitle: 'Seguimiento automático de nuevos equipos de IA local y cambios de precio',
  watchlistSubtitle:
    'La actualización automática semanal incluye el tipo de cambio USD/KRW, los nuevos Mac con Apple Silicon, las novedades de NVIDIA DGX Spark y los cambios de precio de las GPU.',
  watchlistEmpty: 'Los lanzamientos y precios se sincronizan automáticamente cada semana.',
  openArticleCta: 'Leer la novedad',
  quickMatchupsTitle: 'Comparaciones populares',
  selectPrimaryLabel: 'Equipo A (principal)',
  selectCompareLabel: 'Equipo B (comparación)',
  settingsTitle: 'Ajusta el uso y los costos',
  priceLabel: 'Precio del equipo A ($)',
  comparePriceLabel: 'Precio del equipo B ($)',
  dailyHoursLabel: 'Uso activo de IA al día',
  server24x7Label: 'Servidor doméstico de IA 24/7 (incluye consumo en reposo)',
  server24x7Hint: 'Incluye el consumo en reposo durante las horas restantes del día.',
  electricityRateLabel: 'Tarifa eléctrica ($/kWh)',
  horizonLabel: 'Periodo de comparación',
  cloudTierLabel: 'Suscripción de IA en la nube de referencia',
  customCloudLabel: 'Gasto mensual personalizado en la nube ($/mo)',
  yearsSuffix: ' años',
  monthsSuffix: ' meses',
  perMonthSuffix: '/mes',
  hoursPerDaySuffix: 'h/día',
  tcoComparisonTitle: 'Costo total del equipo (precio + electricidad) frente a la suscripción en la nube',
  hardwareUpfrontLabel: 'Precio inicial del equipo',
  cumulativePowerLabel: 'Electricidad',
  monthlyPowerLabel: 'Electricidad estimada',
  totalTcoLabel: 'Costo total del equipo',
  cloudTotalLabel: 'Total de la suscripción en la nube',
  breakEvenLabel: 'Tiempo de amortización',
  netDiffLabel: 'Diferencia neta frente a la nube',
  savesMoneyLabel: 'Ahorro con el equipo',
  costsMoreLabel: 'Ahorro con la nube',
  neverBreakEvenLabel: 'Más de 15 años (la nube cuesta menos)',
  capabilityTitle: 'Capacidad de IA local en tiempo real según los datos del catálogo',
  usableMemLabel: 'Memoria disponible con margen de seguridad',
  bandwidthLabel: 'Ancho de banda de memoria',
  runnableModelsLabel: 'Modelos compatibles del catálogo',
  topChatLabel: 'Mejor modelo local de chat',
  topCodingLabel: 'Mejor modelo local de programación',
  topImageLabel: 'Mejor modelo local de imagen',
  maxLocalTierLabel: 'Límite práctico',
  cloudEquivLabel: 'IA en la nube de capacidad equivalente',
  bestForLabel: 'Ideal para',
  caveatLabel: 'Aspectos que debes tener en cuenta',
  viewFullSpecsCta: 'Informe completo de compatibilidad',
  verdictTitle: 'Recomendación de compra',
  verdictHwWin:
    'Recuperas la inversión dentro del plazo elegido. Comprar un equipo dedicado a la IA local es rentable y te ofrece 100% de privacidad sin límites de uso.',
  verdictHybridWin:
    'Con el ahorro en suscripciones tardas un poco más en amortizar la compra. Vale la pena si priorizas la privacidad, el uso sin conexión ni límites o si también usas el equipo a diario.',
  verdictCloudWin:
    'Con este gasto mensual, la IA en la nube cuesta mucho menos. Compra este equipo solo si necesitas privacidad sin conexión, ajuste fino con CUDA nativo o procesamiento para tu equipo de trabajo.',
  cloudGuideCta: 'Ver combinación gratuita de IA en la nube ($0)',
  scannerCta: 'Analizar primero mi PC actual',
  faqTitle: 'Preguntas frecuentes sobre la compra de equipos para IA local (2026)',
  faqs: [
    {
      q: '¿Qué te conviene más para IA local, Mac mini M4 o NVIDIA DGX Spark?',
      a: 'Si empiezas por tu cuenta, Mac mini M4 (24GB) o M4 Pro (48–64GB) destacan por su precio, bajo ruido y consumo (~28–45W). NVIDIA DGX Spark (unos $6,950) está diseñado para ingenieros de IA y laboratorios que necesitan CUDA nativo, 128GB de memoria unificada para ajuste fino con LoRA en modelos de 70B, TensorRT-LLM FP4 (hasta 200B) o un clúster de 2 unidades con 256GB y ConnectX-7.',
    },
    {
      q: '¿Por qué Mac Studio M5 Max (128GB) o M3 Ultra supera a DGX Spark en chats de 70B con un solo usuario?',
      a: 'El ancho de banda de memoria limita la generación de tokens de un LLM para un único usuario. Mac Studio M5 Max ofrece ~614 GB/s y Mac Studio M3 Ultra, 819 GB/s (hasta 512GB de memoria unificada), frente a los 273 GB/s de la LPDDR5X de NVIDIA DGX Spark. La velocidad de generación interactiva aumenta de 2.2x a 3.0x. DGX Spark lleva ventaja en cálculo con CUDA nativo, TensorRT-LLM NVFP4, procesamiento inicial de prompts y ajuste fino local con LoRA.',
    },
    {
      q: '¿Cuál elijo entre Mac Studio M3 Ultra y NVIDIA DGX Spark?',
      a: 'Elige Mac Studio M3 Ultra (96GB–512GB, 819 GB/s) si buscas el máximo rendimiento interactivo en tok/s con modelos MoE de 70B–400B+ mediante Apple MLX/llama.cpp y un equipo silencioso. Elige NVIDIA DGX Spark (128GB, 273 GB/s) si necesitas NVIDIA CUDA nativo, ajuste fino con NeMo/Unsloth, prototipos con TensorRT-LLM o un clúster de 2 unidades con 256GB y ConnectX-7.',
    },
    {
      q: 'Si solo gasto $20/mo en ChatGPT o Claude, ¿me conviene comprar un equipo de IA local para ahorrar?',
      a: 'Si solo buscas ahorrar, no. A $20/mo pagas $720 en 3 años, menos de lo que cuesta casi cualquier equipo dedicado a IA, y tienes acceso a modelos de vanguardia. La compra compensa si sustituye gastos de API o de equipo de $100–$200+/mo o si priorizas la privacidad, el trabajo sin conexión y el uso local ilimitado.',
    },
  ],
  navLabel: 'PC vs Nube',
  metaTitle: 'Mac mini, MacBook y DGX Spark vs Cloud AI — Nivel Real y Calculadora de Coste',
  metaDescription:
    'Descubre qué modelos locales corren en Mac mini M4, Mac Studio y NVIDIA DGX Spark frente a ChatGPT/Claude según Reddit, y compara precio + electricidad contra suscripciones Cloud AI.',
  badge: 'Mac mini · MacBook · DGX Spark vs Cloud AI',
  heroTitle: '¿Comprar Hardware IA Local o Pagar Suscripción Cloud?',
  heroSubtitle:
    'Revisa primero el nivel real de IA local en Mac mini, MacBook y DGX Spark según usuarios de Reddit, y compara coste de equipo + electricidad frente a planes mensuales en la nube.',
  homeCardBadge: 'MAC MINI · MACBOOK · DGX SPARK',
  homeCardTitle: '¿Qué corre en un Mac mini o DGX Spark? Coste y Nivel vs Cloud AI',
  homeCardSubtitle:
    'Consenso real de Reddit sobre calidad local frente a ChatGPT/Claude + calculadora de precio, electricidad y amortización.',
  homeCardCta: 'Comparar PC vs Nube',
};

const ZH_CN_ROI: RoiUiCopy = {
  ...EN_ROI,
  navLabel: '硬件 vs 订阅',
  metaTitle: 'Mac mini · MacBook · DGX Spark 买硬件还是付云端订阅？实测水平与回本计算器',
  metaDescription:
    '对比 Mac mini M4、MacBook Pro、Mac Studio M5 Max 与 NVIDIA DGX Spark 本地 AI 真实智商水平（Reddit 玩家口碑汇总）及购机+电费 vs 云端月付订阅回本周期。',
  badge: 'Mac mini · MacBook · DGX Spark vs 云端订阅',
  heroTitle: '买本地 AI 硬件还是按月付费云端？一算便知',
  heroSubtitle:
    '先看 Reddit 玩家实测：Mac mini、MacBook 与 DGX Spark 跑本地模型相当于云端什么水准，再用下方计算器对比购机成本、电费与云端订阅费。',
  homeCardBadge: 'MAC MINI · MACBOOK · DGX SPARK',
  homeCardTitle: 'Mac mini · DGX Spark 到底能跑多强？购机+电费 vs 云端订阅对比',
  homeCardSubtitle:
    '汇总社区实测的本地 vs 云端差距，并用本地货币一键算清硬件+电费与月付订阅的回本周期。',
  homeCardCta: '对比硬件 vs 订阅',
};

const ZH_TW_ROI: RoiUiCopy = {
  ...EN_ROI,
  navLabel: '買機 vs 訂閱',
  metaTitle: 'Mac mini · MacBook · DGX Spark 買硬體還是付雲端月費？實測水準與回本試算',
  metaDescription:
    '整理 Mac mini M4、MacBook Pro、Mac Studio M5 Max 與 NVIDIA DGX Spark 跑本地 AI 的真實體感水準，並試算主機價格＋電費 vs 雲端月租費。',
  badge: 'Mac mini · MacBook · DGX Spark vs 雲端月費',
  heroTitle: '買本地 AI 主機 vs 付雲端月費，哪個划算？',
  heroSubtitle:
    '先看 Reddit 實測整理：Mac mini、MacBook 與 DGX Spark 跑本地 AI 大約相當於雲端什麼等級，再比較主機費用、電費與雲端月租回本年數。',
  homeCardBadge: 'MAC MINI · MACBOOK · DGX SPARK',
  homeCardTitle: 'Mac mini・DGX Spark 跑得動多強的 AI？主機＋電費 vs 雲端訂閱比較',
  homeCardSubtitle:
    '彙整實測心得比較本地與雲端體感差距，並支援新台幣 NT$ 換算主機與電費回本週期。',
  homeCardCta: '比較買機 vs 訂閱',
};

const VI_ROI: RoiUiCopy = {
  ...EN_ROI,
  navLabel: 'Mua máy vs Cloud',
  metaTitle: 'Mac mini, MacBook & DGX Spark vs Gói Cloud AI — Tính chi phí & Hoàn vốn',
  badge: 'Mac mini · MacBook · DGX Spark vs Cloud AI',
  heroTitle: 'Mua máy chạy Local AI hay trả phí Cloud AI hàng tháng?',
  heroSubtitle:
    'Xem mức độ thông minh thực tế của Local AI trên Mac mini, MacBook, DGX Spark so với ChatGPT/Claude theo cộng đồng Reddit, kèm máy tính giá máy + tiền điện theo VNĐ/USD.',
  homeCardBadge: 'MAC MINI · MACBOOK · DGX SPARK',
  homeCardTitle: 'Mac mini & DGX Spark chạy AI mạnh cỡ nào? So sánh giá máy + điện vs Cloud',
  homeCardSubtitle:
    'Tổng hợp đánh giá thực tế từ Reddit cùng công cụ tính tiền máy, tiền điện và thời gian hoàn vốn so với gói Cloud AI.',
  homeCardCta: 'So sánh Mua máy vs Cloud',
};

const ID_ROI: RoiUiCopy = {
  ...EN_ROI,
  navLabel: 'PC vs Cloud',
  metaTitle: 'Mac mini, MacBook & DGX Spark vs Langganan Cloud AI — Hitung Biaya & Balik Modal',
  badge: 'Mac mini · MacBook · DGX Spark vs Cloud AI',
  heroTitle: 'Beli Hardware AI Lokal atau Langganan Cloud AI Bulanan?',
  heroSubtitle:
    'Lihat perbandingan nyata kualitas AI lokal di Mac mini, MacBook & DGX Spark vs ChatGPT/Claude dari pengguna Reddit, lengkap dengan kalkulator harga + listrik dalam Rupiah/USD.',
  homeCardBadge: 'MAC MINI · MACBOOK · DGX SPARK',
  homeCardTitle: 'Seberapa Kuat Mac mini & DGX Spark untuk AI? Biaya + Listrik vs Cloud',
  homeCardSubtitle:
    'Rangkuman ulasan nyata Reddit dan kalkulator biaya perangkat, listrik, serta titik impas dibanding langganan Cloud AI.',
  homeCardCta: 'Bandingkan PC vs Cloud',
};

const TH_ROI: RoiUiCopy = {
  ...EN_ROI,
  navLabel: 'ซื้อเครื่อง vs คลาวด์',
  metaTitle: 'Mac mini, MacBook และ DGX Spark เทียบค่าสมัคร Cloud AI — คำนวณคุ้มทุน',
  badge: 'Mac mini · MacBook · DGX Spark vs Cloud AI',
  heroTitle: 'ซื้อเครื่องรัน Local AI เอง หรือจ่ายรายเดือน Cloud AI คุ้มกว่า?',
  heroSubtitle:
    'ดูระดับความฉลาดจริงของ Local AI บน Mac mini, MacBook และ DGX Spark เทียบกับ ChatGPT/Claude จากผู้ใช้จริง พร้อมเครื่องคำนวณค่าเครื่อง + ค่าไฟเป็นเงินบาท/ดอลลาร์',
  homeCardBadge: 'MAC MINI · MACBOOK · DGX SPARK',
  homeCardTitle: 'Mac mini และ DGX Spark รัน AI ได้แค่ไหน? เทียบค่าเครื่อง+ค่าไฟ vs คลาวด์',
  homeCardSubtitle:
    'สรุปรีวิวผู้ใช้จริงจาก Reddit พร้อมเครื่องคำนวณราคา ค่าไฟ และจุดคุ้มทุนเทียบค่าสมาชิกรายเดือน',
  homeCardCta: 'เทียบซื้อเครื่อง vs คลาวด์',
};

const ROI_COPY_MAP: Partial<Record<Locale, RoiUiCopy>> = {
  en: EN_ROI,
  ko: KO_ROI,
  ja: JA_ROI,
  'zh-cn': ZH_CN_ROI,
  'zh-tw': ZH_TW_ROI,
  vi: VI_ROI,
  id: ID_ROI,
  th: TH_ROI,
  es: ES_ROI,
};

export function getRoiUiCopy(locale: Locale): RoiUiCopy {
  return ROI_COPY_MAP[locale] ?? EN_ROI;
}

export function getRoiPresets(locale: Locale, translate: (text: string) => string) {
  const text = (value: LocalizedString) => translate(value[locale] ?? value.en);
  return {
    subscriptions: CLOUD_SUBSCRIPTION_PRESETS.map(({ label, detail, ...preset }) => ({
      ...preset, label: text(label), detail: text(detail),
    })),
    matchups: ROI_MATCHUP_PRESETS.map(({ label, ...preset }) => ({
      ...preset, label: text(label),
    })),
  };
}

export type CalculatorCopy = RoiUiCopy & ReturnType<typeof getRoiPresets>;
