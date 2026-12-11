import type { AiTrendCategory, Locale } from '@/types/schema';

export interface TrendsUiCopy {
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  heroTitle: string;
  heroSubtitle: string;
  lastSyncedLabel: string;
  searchTrendsTitle: string;
  searchTrendsSubtitle: string;
  openGoogleTrendsCta: string;
  monthLabelPrefix: string;
  indexFootnote: string;
  searchPlaceholder: string;
  allCategories: string;
  categories: Record<AiTrendCategory, string>;
  difficultyLabels: {
    beginner: string;
    intermediate: string;
    all: string;
  };
  playbooksTitle: string;
  actionStepsTitle: string;
  hardwareReqTitle: string;
  recommendedGearCta: string;
  officialLinksLabel: string;
  linksVerifiedBadge: string;
  relatedToolCta: string;
  livePulseTitle: string;
  livePulseSubtitle: string;
  livePulseEmpty: string;
  readSourceCta: string;
  emptyResults: string;
  roiBannerTitle: string;
  roiBannerSubtitle: string;
  roiBannerCta: string;
  homeCardBadge: string;
  homeCardTitle: string;
  homeCardSubtitle: string;
  homeCardCta: string;
}

const EN_TRENDS: TrendsUiCopy = {
  navLabel: 'AI Trends',
  metaTitle: 'AI Search Trends, Practical Tips, Free Official Courses & Vibe Coding Games',
  metaDescription:
    'Visual Google Trends-style AI keyword tracker (ChatGPT, Claude, Gemini, Mac mini AI, DGX Spark, Vibe Coding), HTTP-verified free official courses, AI game-dev playbooks, and daily trend feeds.',
  badge: 'AI Search Trends · Vibe Coding · Side Hustle · Verified Free Courses',
  heroTitle: 'AI Search Trends, Game Dev & Practical Tips Hub',
  heroSubtitle:
    'Track rising AI models, Mac mini/DGX Spark searches, and Vibe Coding momentum in an interactive chart — plus zero-hype playbooks with HTTP-verified official links and hardware requirements.',
  lastSyncedLabel: 'Trend Pulse Synced',
  searchTrendsTitle: '2026 AI Search Interest Trends (Google Trends Style)',
  searchTrendsSubtitle:
    'Compare 12-month search momentum across AI models, Local AI gear (Mac mini, DGX Spark, Ollama), and breakout topics (Vibe Coding, AI Games, Side Hustles). Click any month to inspect values.',
  openGoogleTrendsCta: 'Open Live on Google Trends',
  monthLabelPrefix: '2026.',
  indexFootnote:
    'Relative 0–100 search interest index (2026.01–2026.12). Click "Open Live on Google Trends" for real-time regional data.',
  searchPlaceholder: 'Search Vibe Coding, Godot, YouTube automation, free courses, prompts...',
  allCategories: 'All Trends',
  categories: {
    'vibe-coding-games': 'AI Game Dev & Vibe Coding',
    'ai-side-hustle': 'AI Side Hustle Reality',
    'free-courses': 'Free Official AI Courses',
    'ai-tips': 'Practical AI Tips',
  },
  difficultyLabels: {
    beginner: 'Beginner Friendly',
    intermediate: 'Builder / Creator',
    all: 'All Levels',
  },
  playbooksTitle: 'Curated Action Playbooks (Zero-Hype Guides)',
  actionStepsTitle: 'Step-by-Step Action Checklist',
  hardwareReqTitle: 'Recommended PC / Mac Spec for This Workflow',
  recommendedGearCta: 'View Spec',
  officialLinksLabel: 'Official Tools & Free Courses',
  linksVerifiedBadge: 'Official URLs Verified',
  relatedToolCta: 'Open Related AISpecLab Tool',
  livePulseTitle: 'Live Hot Trends Pulse (Auto-Synced Daily)',
  livePulseSubtitle:
    'Fresh public articles & discussions on Vibe Coding, AI game creation, AI side hustles, and practical tips — refreshed automatically.',
  livePulseEmpty: 'No live pulse items match your current filter yet.',
  readSourceCta: 'Open Article',
  emptyResults: 'No playbooks match your search. Try another keyword or category.',
  roiBannerTitle: 'Should You Buy a Mac mini or DGX Spark vs Pay for Cloud AI?',
  roiBannerSubtitle:
    'See real Reddit user comparisons of Local AI vs Cloud AI quality, plus upfront cost + electricity vs monthly subscriptions.',
  roiBannerCta: 'Compare PC vs Cloud',
  homeCardBadge: 'HOT · AI SEARCH TRENDS · VIBE CODING · FREE COURSES',
  homeCardTitle: 'AI Search Trends · AI Game Dev · Verified Free Courses · Side Hustle Hub',
  homeCardSubtitle:
    'Google Trends-style AI keyword charts, 1-hour Vibe Coding game playbooks, honest AI side-hustle reality checks, and HTTP-verified 100% free official courses.',
  homeCardCta: 'Explore AI Trends Hub',
};

const KO_TRENDS: TrendsUiCopy = {
  navLabel: 'AI 트렌드',
  metaTitle: 'AI 검색어 트렌드 · 실전 꿀팁 · 무료 공식 강의 · AI 게임 만들기(바이브 코딩)',
  metaDescription:
    '구글 트렌드 스타일 AI 검색어 변화(ChatGPT·Claude·Gemini·맥미니 AI·DGX 스파크·바이브 코딩), HTTP 검증 무료 공식 AI 강의, 작업별 권장 PC 사양 판정까지 한눈에 확인하세요.',
  badge: 'AI 검색어 트렌드 · 바이브 코딩 · AI 부업 · 검증 무료 강의',
  heroTitle: 'AI 검색어 트렌드 · 게임 제작 · 무료 강의 · 실전 팁',
  heroSubtitle:
    '지금 어떤 AI 모델·장비·키워드가 뜨는지 구글 트렌드 스타일 그래프로 한눈에 확인하고, 직접 HTTP 접속 검증을 마친 공식 무료 강의·툴과 작업별 권장 PC 사양 판정까지 바로 이어가세요.',
  lastSyncedLabel: '트렌드 자동 수집',
  searchTrendsTitle: '2026 AI 핵심 검색어 관심도 변화 (Google Trends 스타일)',
  searchTrendsSubtitle:
    'AI 모델, 맥미니·DGX 스파크 같은 로컬 AI 장비, 바이브 코딩·AI 부업 키워드의 12개월 흐름을 비교해 보세요. 그래프 월별 지점을 클릭하면 세부 수치가 보입니다.',
  openGoogleTrendsCta: 'Google Trends에서 실시간 보기',
  monthLabelPrefix: '2026.',
  indexFootnote:
    '0~100 상대 관심도 지수(2026년 1~12월 종합 추이)이며, 우측 버튼으로 Google Trends 실시간 원문 데이터를 바로 조회할 수 있습니다.',
  searchPlaceholder: '바이브 코딩, 게임 만들기, AI 부업, 무료 강의, 프롬프트 검색...',
  allCategories: '전체 보기',
  categories: {
    'vibe-coding-games': 'AI 게임 · 바이브 코딩',
    'ai-side-hustle': 'AI 부업 현실 분석',
    'free-courses': '100% 무료 공식 강의',
    'ai-tips': '실전 AI 활용 꿀팁',
  },
  difficultyLabels: {
    beginner: '입문자 추천',
    intermediate: '실전 제작자',
    all: '전 레벨 필수',
  },
  playbooksTitle: '과장 없는 AI 실전 플레이북 (공식 링크 검증 완료)',
  actionStepsTitle: '바로 따라 하는 실전 단계',
  hardwareReqTitle: '이 작업을 위한 권장 PC·맥 사양 기준',
  recommendedGearCta: '권장 장비 보기',
  officialLinksLabel: '공식 툴 · 무료 강의 바로가기',
  linksVerifiedBadge: '공식 링크 검증 완료',
  relatedToolCta: '연관 도구 바로가기',
  livePulseTitle: '실시간 AI 활용 · 부업 · 바이브 코딩 핫트렌드 (매일 자동 수집)',
  livePulseSubtitle:
    '국내외에서 지금 뜨고 있는 바이브 코딩, AI 게임 제작, AI 부업·유튜브 자동화, AI 강의·실전 팁 최신 기사를 매일 자동으로 모아 보여드립니다.',
  livePulseEmpty: '현재 필터에 해당하는 실시간 트렌드 항목이 없습니다.',
  readSourceCta: '원문 기사 보기',
  emptyResults: '검색 조건에 맞는 플레이북이 없습니다. 다른 키워드나 카테고리를 선택해 보세요.',
  roiBannerTitle: '맥미니·맥북·DGX 스파크 구매 vs 클라우드 구독, 뭐가 이득일까?',
  roiBannerSubtitle:
    '레딧 실사용 평으로 정리한 로컬 AI의 클라우드 대비 체감 수준과 기기값·전기료 vs 월 구독료 비교 계산기를 확인해 보세요.',
  roiBannerCta: '장비 vs 구독 비교하기',
  homeCardBadge: '트렌드 그래프 · 바이브 코딩 · 무료 강의 · AI 부업',
  homeCardTitle: 'AI 검색어 트렌드 · AI 게임 만들기 · 검증 무료 강의 · 실전 꿀팁',
  homeCardSubtitle:
    'AI 모델·맥미니·바이브 코딩 검색 변화 그래프, 1시간 웹게임 제작 공식, AI 부업 현실 해부와 HTTP 검증을 마친 100% 무료 공식 강의.',
  homeCardCta: 'AI 트렌드 허브 보기',
};

const JA_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'AIトレンド',
  metaTitle: 'AI検索トレンド・実践ワザ・検証済み無料講座・AIゲーム制作（バイブコーディング）',
  metaDescription:
    'Googleトレンド風AI検索キーワード推移（ChatGPT・Claude・Gemini・Mac mini・DGX Spark・バイブコーディング）、検証済み公式無料講座と推奨PCスペック判定。',
  badge: 'AI検索トレンド · バイブコーディング · AI副業 · 無料講座',
  heroTitle: 'AI検索トレンド・ゲーム制作・無料講座・実践ワザ',
  heroSubtitle:
    '人気AIモデルやMac mini・DGX Spark・バイブコーディングの検索推移をグラフで比較。公式リンク検証済みの無料講座と作業別推奨PCスペック判定も完備。',
  roiBannerTitle: 'Mac miniやDGX Spark購入 vs クラウド課金、どちらが得？',
  roiBannerCta: '機材 vs 課金を比較する',
  homeCardBadge: '検索トレンド · バイブコーディング · 無料講座 · AI副業',
  homeCardTitle: 'AI検索トレンド・AIゲーム制作・検証済み無料講座・実践ワザ',
  homeCardSubtitle:
    'AIモデル・Mac mini・バイブコーディングの検索グラフ、1時間ゲーム制作手順、公式無料講座まとめ。',
  homeCardCta: 'AIトレンドを見る',
};

const ES_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'Tendencias AI',
  metaTitle: 'Tendencias de Búsqueda IA, Trucos, Cursos Gratis Verificados y Vibe Coding',
  metaDescription:
    'Gráfico estilo Google Trends de modelos IA, Mac mini, DGX Spark y Vibe Coding; cursos oficiales gratuitos verificados y comprobador de requisitos de PC.',
  badge: 'Tendencias IA · Vibe Coding · Cursos Verificados · Trucos',
  heroTitle: 'Tendencias de Búsqueda IA, Juegos y Guías Prácticas',
  heroSubtitle:
    'Compara el auge de modelos IA, Mac mini, DGX Spark y Vibe Coding en gráficos interactivos, junto a enlaces oficiales verificados y requisitos reales de hardware.',
  roiBannerTitle: '¿Comprar Mac mini o DGX Spark vs Pagar Cloud AI?',
  roiBannerCta: 'Comparar PC vs Nube',
  homeCardBadge: 'TENDENCIAS · VIBE CODING · CURSOS GRATIS · TRUCOS IA',
  homeCardTitle: 'Tendencias de Búsqueda IA · Juegos · Cursos Gratis Verificados',
  homeCardSubtitle:
    'Gráficos de tendencias IA, cómo crear juegos web en 1 hora, realidad de ingresos con IA y cursos oficiales verificados.',
  homeCardCta: 'Explorar Tendencias IA',
};

const TRENDS_COPY_MAP: Partial<Record<Locale, TrendsUiCopy>> = {
  en: EN_TRENDS,
  ko: KO_TRENDS,
  ja: JA_TRENDS,
  es: ES_TRENDS,
};

export function getTrendsUiCopy(locale: Locale): TrendsUiCopy {
  return TRENDS_COPY_MAP[locale] ?? EN_TRENDS;
}
