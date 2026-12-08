import type { Locale, RankingCategory } from '@/types/schema';

export interface RankingsUiCopy {
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  heroTitle: string;
  heroSubtitle: string;
  lastSyncedLabel: string;
  autoUpdateBadge: string;
  viewModeLabel: string;
  viewModes: {
    both: string;
    local: string;
    cloud: string;
  };
  trackHeaders: {
    localTitle: string;
    localSubtitle: string;
    cloudTitle: string;
    cloudSubtitle: string;
  };
  categories: Record<RankingCategory, string>;
  sourcesLabel: string;
  checkMyPcCta: string;
  officialSiteCta: string;
  cloudGuideCta: string;
  vramOrPriceLabel: {
    local: string;
    cloud: string;
  };
  liveDownloadsLabel: string;
  liveContextLabel: string;
  autoSyncPanelTitle: string;
  autoSyncPanelBody: string;
  hfTrendingTitle: string;
  openRouterNewTitle: string;
  scannerBannerTitle: string;
  scannerBannerSubtitle: string;
  scannerBannerCta: string;
}

const EN_RANKINGS: RankingsUiCopy = {
  navLabel: 'AI Rankings',
  metaTitle: 'Local AI & Cloud AI Category Rankings — Verified Benchmarks',
  metaDescription:
    'Live-synced Top Local AI (Open-Weight) vs Cloud AI rankings by category: Chat, Reasoning, Coding, Image, Speech/ASR, and Video from LMArena, Artificial Analysis, SWE-bench, and Hugging Face.',
  badge: 'Verified Benchmarks · Auto-Synced Weekly',
  heroTitle: 'Local AI vs Cloud AI — #1 Rankings by Category',
  heroSubtitle:
    'See who leads each AI task right now—side-by-side for Local Open-Weight models you can run on your own PC and Frontier Cloud AIs—grounded in LMArena, Artificial Analysis, SWE-bench Verified, LiveCodeBench, and Hugging Face Open ASR.',
  lastSyncedLabel: 'Last Auto-Synced',
  autoUpdateBadge: 'GitHub Actions Weekly Auto-Sync',
  viewModeLabel: 'Display Mode',
  viewModes: {
    both: 'Side-by-Side (Local vs Cloud)',
    local: 'Local AI Only (Open-Weight)',
    cloud: 'Cloud AI Only (Web / API)',
  },
  trackHeaders: {
    localTitle: 'Local AI Champions (Open-Weight)',
    localSubtitle: 'Download & run privately on your PC, Mac, or workstation ($0/mo)',
    cloudTitle: 'Cloud AI Champions (Frontier Web/API)',
    cloudSubtitle: 'Zero hardware required — instant access via official web/apps',
  },
  categories: {
    chat: 'General Chat',
    reasoning: 'Reasoning & Math',
    coding: 'Coding & Dev',
    image: 'Image Gen',
    audio: 'Speech & Audio',
    video: 'Video Gen',
  },
  sourcesLabel: 'Authoritative Benchmark Sources',
  checkMyPcCta: 'Check on My PC →',
  officialSiteCta: 'Official Site',
  cloudGuideCta: 'Compare $0 / $20 Plans',
  vramOrPriceLabel: {
    local: 'Min VRAM / Hardware',
    cloud: 'Pricing / Free Tier',
  },
  liveDownloadsLabel: 'HF 30d Downloads',
  liveContextLabel: 'Context',
  autoSyncPanelTitle: 'How This Ranking Stays Automatically Updated',
  autoSyncPanelBody:
    'Every Monday (04:00 UTC), our open GitHub Actions pipeline queries the Hugging Face Hub API and OpenRouter public catalog, verifies every official benchmark/model link, refreshes live download/context signals, and opens an automated Pull Request for review.',
  hfTrendingTitle: 'Trending Open-Weight Local Models (Hugging Face API)',
  openRouterNewTitle: 'Newest Frontier Releases (OpenRouter API)',
  scannerBannerTitle: 'Can Your PC Actually Run These #1 Local AI Models?',
  scannerBannerSubtitle:
    'Run a 100% browser-local WebGPU scan in 3 seconds — zero data uploaded.',
  scannerBannerCta: 'Scan My PC Now →',
};

const KO_RANKINGS: RankingsUiCopy = {
  navLabel: 'AI 랭킹',
  metaTitle: '로컬 AI · 클라우드 AI 기능별 랭킹 — 공신력 벤치마크 총정리',
  metaDescription:
    'LMArena, Artificial Analysis, SWE-bench Verified, LiveCodeBench, Hugging Face Open ASR 등 공신력 있는 글로벌 리더보드를 바탕으로 채팅·추론·코딩·이미지·음성·영상 분야별 로컬 AI와 클라우드 AI 1위 모델을 자동 업데이트로 비교합니다.',
  badge: '공신력 글로벌 리더보드 · 주간 자동 업데이트',
  heroTitle: '로컬 AI · 클라우드 AI 기능별 일짱 랭킹',
  heroSubtitle:
    '지금 각 분야에서 가장 뛰어난 AI는 무엇일까요? LMArena, Artificial Analysis, SWE-bench Verified, Hugging Face Open ASR 등 검증된 공신력 출처를 바탕으로 내 PC에서 돌리는 로컬 AI와 클라우드 AI 순위를 한눈에 비교합니다.',
  lastSyncedLabel: '최근 자동 동기화',
  autoUpdateBadge: 'GitHub Actions 매주 자동 갱신',
  viewModeLabel: '보기 방식',
  viewModes: {
    both: '로컬 vs 클라우드 나란히 비교',
    local: '로컬 AI만 보기 (오픈웨이트)',
    cloud: '클라우드 AI만 보기 (웹·API)',
  },
  trackHeaders: {
    localTitle: '로컬 AI 분야별 TOP 3 (내 PC 오프라인)',
    localSubtitle: '구독료 0원 · 개인정보 유출 없이 내 PC/맥북에서 직접 실행',
    cloudTitle: '클라우드 AI 분야별 TOP 3 (웹 · API)',
    cloudSubtitle: '사양 제한 0% · 초고성능 프론티어 모델 즉시 사용',
  },
  categories: {
    chat: '종합 대화·지식',
    reasoning: '추론·수학 분석',
    coding: '코딩·개발',
    image: '이미지 생성',
    audio: '음성(녹취·TTS)',
    video: '영상 생성',
  },
  sourcesLabel: '참고 공신력 리더보드 출처 (직접 확인)',
  checkMyPcCta: '내 PC 실행 가능 확인 →',
  officialSiteCta: '공식 사이트',
  cloudGuideCta: '무료·$20 비교 가이드',
  vramOrPriceLabel: {
    local: '최소 VRAM / 사양',
    cloud: '요금 / 무료 티어',
  },
  liveDownloadsLabel: 'HF 최근 30일 다운로드',
  liveContextLabel: '컨텍스트',
  autoSyncPanelTitle: '이 랭킹 페이지가 자동으로 최신 상태를 유지하는 원리',
  autoSyncPanelBody:
    '매주 월요일(UTC 04:00) GitHub Actions 자동화 봇이 Hugging Face Hub 공식 API와 OpenRouter 공개 모델 API를 조회해 다운로드·인기 급상승 오픈소스 모델, 신규 프론티어 출시 모델, 그리고 모든 공식 출처 링크 유효성을 자동 검증한 뒤 Pull Request로 안전하게 갱신합니다.',
  hfTrendingTitle: '이번 주 허깅페이스 급상승 오픈웨이트 모델 (자동 수집)',
  openRouterNewTitle: '최근 출시 주요 프론티어 모델 (OpenRouter 자동 수집)',
  scannerBannerTitle: '이 1위 로컬 AI 모델들, 내 PC에서도 돌아갈까요?',
  scannerBannerSubtitle:
    '서버 전송 0% 브라우저 WebGPU 진단으로 3초 만에 내 기기 호환성을 확인하세요.',
  scannerBannerCta: '내 PC 3초 무료 진단 →',
};

const JA_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'AIランキング',
  metaTitle: 'ローカルAI・クラウドAI機能別ランキング — 信頼ベンチマーク比較',
  metaDescription:
    'LMArena、Artificial Analysis、SWE-bench、Hugging Face Open ASRに基づき、チャット・推論・コーディング・画像・音声・動画の各分野TOPモデルを毎週自動更新で比較。',
  badge: '信頼ベンチマーク基準・毎週自動更新',
  heroTitle: 'ローカルAI vs クラウドAI 機能別No.1ランキング',
  heroSubtitle:
    'LMArena・Artificial Analysis・SWE-bench・Hugging Face Open ASRなど公信力あるベンチマークをもとに、各分野の最強モデルをローカルとクラウドで並べて比較します。',
  lastSyncedLabel: '最終自動同期',
  viewModes: {
    both: 'ローカル vs クラウド並列比較',
    local: 'ローカルAIのみ',
    cloud: 'クラウドAIのみ',
  },
  categories: {
    chat: '総合チャット',
    reasoning: '推論・数学',
    coding: 'コーディング',
    image: '画像生成',
    audio: '音声・文字起こし',
    video: '動画生成',
  },
  checkMyPcCta: '自分のPCで診断 →',
  officialSiteCta: '公式サイト',
  scannerBannerCta: '自分のPCを3秒診断 →',
};

const ES_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Ranking IA',
  metaTitle: 'Ranking IA Local vs Cloud IA por Categoría — Benchmarks Oficiales',
  metaDescription:
    'Compara los mejores modelos de IA local y en la nube en chat, razonamiento, programación, imagen, audio y video con actualización semanal automática.',
  badge: 'Benchmarks Verificados · Actualización Semanal',
  heroTitle: 'Ranking #1 de IA Local vs Cloud IA por Función',
  heroSubtitle:
    'Descubre qué modelo lidera cada categoría según LMArena, Artificial Analysis, SWE-bench Verified y Hugging Face Open ASR.',
  lastSyncedLabel: 'Última sincronización',
  viewModes: {
    both: 'Lado a lado (Local vs Cloud)',
    local: 'Solo IA Local',
    cloud: 'Solo Cloud IA',
  },
  categories: {
    chat: 'Chat General',
    reasoning: 'Razonamiento',
    coding: 'Programación',
    image: 'Imágenes',
    audio: 'Voz y Audio',
    video: 'Video',
  },
  checkMyPcCta: 'Probar en mi PC →',
  officialSiteCta: 'Sitio Oficial',
};

const HI_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'AI रैंकिंग',
  heroTitle: 'Local AI बनाम Cloud AI — श्रेणी अनुसार #1 रैंकिंग',
  categories: {
    chat: 'सामान्य चैट',
    reasoning: 'तर्क और गणित',
    coding: 'कोडिंग',
    image: 'इमेज जनरेशन',
    audio: 'ऑडियो और वॉइस',
    video: 'वीडियो जनरेशन',
  },
  checkMyPcCta: 'मेरे PC पर जांचें →',
};

const AR_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'تصنيف AI',
  heroTitle: 'أفضل نماذج الذكاء الاصطناعي المحلي والسحابي حسب الفئة',
  categories: {
    chat: 'الدردشة العامة',
    reasoning: 'الاستدلال والرياضيات',
    coding: 'البرمجة',
    image: 'توليد الصور',
    audio: 'الصوت والتفريغ',
    video: 'توليد الفيديو',
  },
  checkMyPcCta: 'فحص التوافق مع جهازي ←',
};

const FR_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Classement IA',
  heroTitle: 'Classement #1 IA Locale vs Cloud IA par Catégorie',
  categories: {
    chat: 'Chat Général',
    reasoning: 'Raisonnement',
    coding: 'Code & Dev',
    image: 'Images',
    audio: 'Audio & Voix',
    video: 'Vidéo',
  },
  checkMyPcCta: 'Tester sur mon PC →',
};

const DE_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'KI-Ranking',
  heroTitle: 'Lokale KI vs. Cloud-KI — Top-Rankings nach Kategorie',
  categories: {
    chat: 'Allgemeiner Chat',
    reasoning: 'Logik & Mathe',
    coding: 'Programmieren',
    image: 'Bildgenerierung',
    audio: 'Sprache & Audio',
    video: 'Videogenerierung',
  },
  checkMyPcCta: 'Auf meinem PC prüfen →',
};

const PT_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Ranking IA',
  heroTitle: 'Ranking #1 IA Local vs Cloud IA por Categoria',
  categories: {
    chat: 'Chat Geral',
    reasoning: 'Raciocínio',
    coding: 'Programação',
    image: 'Imagens',
    audio: 'Áudio e Voz',
    video: 'Vídeo',
  },
  checkMyPcCta: 'Testar no meu PC →',
};

const IT_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Classifica IA',
  heroTitle: 'Classifica #1 IA Locale vs Cloud IA per Categoria',
  categories: {
    chat: 'Chat Generale',
    reasoning: 'Ragionamento',
    coding: 'Programmazione',
    image: 'Immagini',
    audio: 'Audio e Voce',
    video: 'Video',
  },
  checkMyPcCta: 'Verifica sul mio PC →',
};

const RANKINGS_UI_BY_LOCALE: Record<Locale, RankingsUiCopy> = {
  en: EN_RANKINGS,
  ko: KO_RANKINGS,
  ja: JA_RANKINGS,
  es: ES_RANKINGS,
  hi: HI_RANKINGS,
  ar: AR_RANKINGS,
  fr: FR_RANKINGS,
  de: DE_RANKINGS,
  pt: PT_RANKINGS,
  it: IT_RANKINGS,
};

export function getRankingsUiCopy(locale: Locale): RankingsUiCopy {
  return RANKINGS_UI_BY_LOCALE[locale] ?? EN_RANKINGS;
}
