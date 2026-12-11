import type { AiTrendCategory, Locale } from '@/types/schema';

export interface TrendsUiCopy {
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  heroTitle: string;
  heroSubtitle: string;
  lastSyncedLabel: string;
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
  officialLinksLabel: string;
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
  metaTitle: 'AI Practical Tips, Free Courses, Vibe Coding Games & Side Hustle Hot Trends',
  metaDescription:
    'Actionable AI playbooks and daily auto-synced hot trends: building games with Vibe Coding, honest AI side-hustle reality checks, 100% free official AI courses, and hybrid cost-saving tips.',
  badge: 'AI Playbooks · Vibe Coding · Side Hustle · Free Courses',
  heroTitle: 'AI Practical Tips, Game Dev & Hot Trends Hub',
  heroSubtitle:
    'Cut through the hype. Explore step-by-step playbooks for building games with Vibe Coding, honest AI side-hustle reality checks, 100% free official AI courses, and daily auto-synced trend feeds.',
  lastSyncedLabel: 'Trend Pulse Synced',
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
  officialLinksLabel: 'Verified Official Tools & Courses',
  relatedToolCta: 'Try Related AISpecLab Tool',
  livePulseTitle: 'Live Hot Trends Pulse (Auto-Synced Daily)',
  livePulseSubtitle:
    'Fresh public articles & discussions on Vibe Coding, AI game creation, AI side hustles, and practical tips — refreshed automatically.',
  livePulseEmpty: 'No live pulse items match your current filter yet.',
  readSourceCta: 'Open Article',
  emptyResults: 'No playbooks match your search. Try another keyword or category.',
  roiBannerTitle: 'Thinking of Buying a Mac mini or DGX Spark for Your AI Projects?',
  roiBannerSubtitle:
    'Compare purchase price, electricity bill, and max runnable Local AI models against monthly Cloud AI subscriptions.',
  roiBannerCta: 'Open Hardware ROI Calculator',
  homeCardBadge: 'HOT · VIBE CODING · FREE COURSES · SIDE HUSTLE',
  homeCardTitle: 'AI Practical Tips · AI Game Dev · Free Courses · Side Hustle Trends',
  homeCardSubtitle:
    'How non-coders ship web games in 1 hour, AI side-hustle YouTube hype vs reality, 100% free official courses, and daily live trend feeds.',
  homeCardCta: 'Explore AI Trends Hub',
};

const KO_TRENDS: TrendsUiCopy = {
  navLabel: 'AI 트렌드',
  metaTitle: 'AI 실전 꿀팁 · 무료 강의 · AI 게임 만들기(바이브 코딩) · AI 부업 핫트렌드',
  metaDescription:
    '비전공자 1시간 AI 게임 만들기(바이브 코딩), AI 부업 유튜브 과장 vs 현실 점검, 100% 무료 글로벌 공식 AI 강의, 비용 90% 아끼는 실전 AI 꿀팁과 매일 자동 수집되는 핫트렌드를 확인하세요.',
  badge: 'AI 실전 활용 · 바이브 코딩 게임 · AI 부업 · 무료 강의',
  heroTitle: 'AI 실전 팁 · 게임 제작 · 무료 강의 · 핫트렌드 허브',
  heroSubtitle:
    '과장된 유료 강의 광고는 걸러내고 진짜 써먹는 AI 트렌드만 모았습니다. 비전공자 바이브 코딩 게임 만들기, AI 부업 유튜브 현실 해부, 100% 무료 공식 AI 강의, 매일 자동 수집되는 최신 트렌드까지 한곳에서 확인하세요.',
  lastSyncedLabel: '트렌드 자동 수집',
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
  playbooksTitle: '과장 없는 AI 실전 플레이북 (검증 공식 링크)',
  actionStepsTitle: '바로 따라 하는 실전 단계',
  officialLinksLabel: '검증된 공식 툴 · 무료 강의 링크',
  relatedToolCta: '연관 AISpecLab 도구 바로가기',
  livePulseTitle: '실시간 AI 활용 · 부업 · 바이브 코딩 핫트렌드 (매일 자동 수집)',
  livePulseSubtitle:
    '국내외에서 지금 뜨고 있는 바이브 코딩, AI 게임 제작, AI 부업·유튜브 자동화, AI 강의·실전 팁 최신 기사를 매일 자동으로 모아 보여드립니다.',
  livePulseEmpty: '현재 필터에 해당하는 실시간 트렌드 항목이 없습니다.',
  readSourceCta: '원문 기사 보기',
  emptyResults: '검색 조건에 맞는 플레이북이 없습니다. 다른 키워드나 카테고리를 선택해 보세요.',
  roiBannerTitle: 'AI 프로젝트·부업 때문에 맥미니나 DGX 스파크 구매를 고민 중이신가요?',
  roiBannerSubtitle:
    '기기 가격 + 월 전기료 유지비 + 돌릴 수 있는 로컬 AI 수준을 클라우드 월 구독료와 직접 비교해 손익분기점을 계산해 보세요.',
  roiBannerCta: '장비 ROI 계산기 열기',
  homeCardBadge: '핫트렌드 · 바이브 코딩 · 무료 강의 · AI 부업',
  homeCardTitle: 'AI 실전 꿀팁 · AI 게임 만들기 · 무료 강의 · AI 부업 트렌드',
  homeCardSubtitle:
    '비전공자 1시간 웹게임 제작 공식, ‘AI 부업 유튜브’ 과장 vs 현실 해부, 글로벌 0원 공식 AI 강의와 매일 자동 수집되는 최신 트렌드.',
  homeCardCta: 'AI 트렌드 허브 보기',
};

const JA_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'AIトレンド',
  metaTitle: 'AI実践ワザ・無料講座・AIゲーム制作（バイブコーディング）・AI副業ホットトレンド',
  metaDescription:
    'バイブコーディングでのゲーム制作、AI副業YouTubeの現実チェック、公式無料AI講座、実用AIワザと毎日自動収集のトレンドフィード。',
  badge: 'AI実践ワザ · バイブコーディング · AI副業 · 無料講座',
  heroTitle: 'AI実践ワザ・ゲーム制作・無料講座・ホットトレンド',
  heroSubtitle:
    '誇張を排した実用AIプレイブック。バイブコーディングでのゲーム制作、AI副業の現実分析、公式無料AI講座、毎日自動更新のトレンド記事をまとめて確認できます。',
  homeCardBadge: '注目 · バイブコーディング · 無料講座 · AI副業',
  homeCardTitle: 'AI実践ワザ・AIゲーム制作・無料講座・AI副業トレンド',
  homeCardSubtitle:
    '1時間Webゲーム制作手順、AI副業の現実チェック、公式無料AI講座と毎日のトレンド速報。',
  homeCardCta: 'AIトレンドを見る',
};

const ES_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'Tendencias AI',
  metaTitle: 'Trucos IA, Cursos Gratis, Juegos con Vibe Coding y Tendencias de Ingresos con IA',
  metaDescription:
    'Guías prácticas de IA sin humo: cómo crear juegos con Vibe Coding, realidad de los negocios con IA en YouTube, cursos oficiales 100% gratis y pulso diario automático.',
  badge: 'Trucos IA · Vibe Coding · Cursos Gratis · Tendencias',
  heroTitle: 'Hub de Trucos IA, Creación de Juegos y Tendencias',
  heroSubtitle:
    'Guías honestas paso a paso: juegos web con Vibe Coding, análisis real de ingresos con IA en YouTube, cursos oficiales gratuitos y tendencias actualizadas automáticamente.',
  homeCardBadge: 'TENDENCIA · VIBE CODING · CURSOS GRATIS · INGRESOS IA',
  homeCardTitle: 'Trucos IA · Juegos con IA · Cursos Gratis · Tendencias de Negocios IA',
  homeCardSubtitle:
    'Cómo crear juegos web en 1 hora, realidad de la automatización en YouTube, cursos oficiales gratis y pulso diario.',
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
