import type { Locale, RankingCategory } from '@/types/schema';

export type RankingViewMode = 'all' | 'combined' | 'local' | 'cloud';

export interface RankingsUiCopy {
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  heroTitle: string;
  heroSubtitle: string;
  scopeNote: string;
  lastSyncedLabel: string;
  autoUpdateBadge: string;
  viewModeLabel: string;
  viewModes: Record<RankingViewMode, string>;
  trackHeaders: {
    combinedTitle: string;
    combinedSubtitle: string;
    localTitle: string;
    localSubtitle: string;
    cloudTitle: string;
    cloudSubtitle: string;
  };
  trackBadges: {
    local: string;
    cloud: string;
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
  metaTitle: 'AI Model Ranking & Leaderboard (December 2026) — Local + Cloud',
  metaDescription:
    'December 2026 AI model ranking: Claude Opus 5.6, GPT-6.3 Astra and Gemini 4 lead the combined leaderboard. Compare local vs cloud AI by benchmark, price and hardware.',
  badge: 'Global AI Leaderboard · Updated Weekly',
  heroTitle: 'AI Ranking: Best AI Models Ranked (December 2026)',
  heroSubtitle:
    'Objective global rankings across all existing AI models—not limited to your current PC. Compare the strongest Open-Weight Local AIs, Frontier Cloud AIs, and the Unified Combined Top 5 side-by-side based on LMArena, Artificial Analysis, SWE-bench Verified, and Hugging Face Open ASR.',
  scopeNote:
    'Ranked by global benchmark performance across all existing models (including full server-scale open weights), independent of your current PC specs.',
  lastSyncedLabel: 'Last Auto-Synced',
  autoUpdateBadge: 'GitHub Actions Weekly Auto-Sync',
  viewModeLabel: 'Ranking View',
  viewModes: {
    all: 'All (Combined + Separate)',
    combined: 'Combined Top 5 (Local + Cloud)',
    local: 'Local AI Only (Open-Weight)',
    cloud: 'Cloud AI Only (Web / API)',
  },
  trackHeaders: {
    combinedTitle: 'Combined Overall Ranking (Local + Cloud Top 5)',
    combinedSubtitle:
      'Head-to-head unified ranking merging proprietary Cloud AI and Open-Weight Local AI on one leaderboard',
    localTitle: 'Existing Local AI Top 3 (Open-Weight Models)',
    localSubtitle:
      'Strongest open-weight models available worldwide (from full multi-GPU flagships to consumer-PC versions)',
    cloudTitle: 'Existing Cloud AI Top 3 (Frontier Web / API)',
    cloudSubtitle:
      'Leading closed-weight frontier services accessible via official web apps & APIs',
  },
  trackBadges: {
    local: 'Local · Open-Weight',
    cloud: 'Cloud AI',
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
  checkMyPcCta: 'PC Compatibility →',
  officialSiteCta: 'Official Site',
  cloudGuideCta: 'Cloud AI Guide',
  vramOrPriceLabel: {
    local: 'Hardware / Weights Scale',
    cloud: 'Pricing / Free Tier',
  },
  liveDownloadsLabel: 'HF 30d Downloads',
  liveContextLabel: 'Context',
  autoSyncPanelTitle: 'How This Ranking Stays Automatically Updated',
  autoSyncPanelBody:
    'Every Monday (04:00 UTC), our GitHub Actions pipeline queries the Hugging Face Hub API and OpenRouter public model API, verifies every official leaderboard and model URL, refreshes live download and context metrics, and opens a validated Pull Request.',
  hfTrendingTitle: 'Trending Open-Weight Local Models (Hugging Face API)',
  openRouterNewTitle: 'Newest Frontier Releases (OpenRouter API)',
  scannerBannerTitle: 'Want to Check Which Local AI Runs on Your Own PC?',
  scannerBannerSubtitle:
    'Run a 100% browser-local WebGPU scan in 3 seconds — zero hardware data uploaded.',
  scannerBannerCta: 'Check My PC Specs →',
};

const KO_RANKINGS: RankingsUiCopy = {
  navLabel: 'AI 랭킹',
  metaTitle: 'AI 모델 순위·리더보드 (2026년 12월) — 로컬+클라우드 통합',
  metaDescription:
    '2026년 12월 AI 모델 순위: Claude Opus 5.6, OpenAI GPT-6.3 Astra, Gemini 4 및 오픈웨이트 로컬 AI(Kimi K3.1·DeepSeek V4.1·Qwen 4)를 벤치마크·가격·필요 VRAM 기준으로 한눈에 비교합니다.',
  badge: '글로벌 AI 리더보드 · 매주 동기화',
  heroTitle: 'AI 모델 순위·리더보드 (2026년 12월) — 로컬 + 클라우드 통합',
  heroSubtitle:
    '내 PC 사양 제한 없이 현존하는 전 세계 AI 모델 중 각 분야 최상위 순위를 정리했습니다. LMArena, Artificial Analysis, SWE-bench Verified, Hugging Face Open ASR 등 공신력 있는 리더보드를 바탕으로 로컬 AI 단독, 클라우드 AI 단독, 그리고 두 진영을 합친 통합 TOP 5 순위를 한눈에 비교해 보세요.',
  scopeNote:
    '※ 본 순위는 접속한 기기 사양이 아닌, 서버급 대형 오픈웨이트를 포함한 현존 글로벌 AI 모델의 객관적 성능 벤치마크 기준입니다.',
  lastSyncedLabel: '최근 자동 동기화',
  autoUpdateBadge: 'GitHub Actions 매주 자동 갱신',
  viewModeLabel: '랭킹 보기',
  viewModes: {
    all: '전체 보기 (통합 + 개별 비교)',
    combined: '통합 랭킹 (로컬 + 클라우드 TOP 5)',
    local: '로컬 AI 단독 (현존 오픈웨이트)',
    cloud: '클라우드 AI 단독 (웹 · API)',
  },
  trackHeaders: {
    combinedTitle: '통합 종합 순위 TOP 5 (로컬 AI + 클라우드 AI 합산)',
    combinedSubtitle:
      '로컬 오픈웨이트 모델과 상용 클라우드 AI를 하나의 기준으로 합쳤을 때의 분야별 종합 순위',
    localTitle: '현존 로컬 AI TOP 3 (오픈웨이트 최상위)',
    localSubtitle:
      '풀 파라미터 대형 오픈웨이트부터 개인 PC 실행 가능 버전까지, 현존 최강 오픈소스 모델 순위',
    cloudTitle: '현존 클라우드 AI TOP 3 (프론티어 웹 · API)',
    cloudSubtitle:
      '하드웨어 제약 없이 공식 웹·API로 바로 이용하는 최상위 상용 프론티어 모델 순위',
  },
  trackBadges: {
    local: '로컬 AI · 오픈웨이트',
    cloud: '클라우드 AI',
  },
  categories: {
    chat: '종합 대화·지식',
    reasoning: '추론·수학 분석',
    coding: '코딩·개발',
    image: '이미지 생성',
    audio: '음성(녹취·TTS)',
    video: '영상 생성',
  },
  sourcesLabel: '공신력 리더보드 출처 (직접 확인)',
  checkMyPcCta: '개인 PC 호환 확인 →',
  officialSiteCta: '공식 사이트',
  cloudGuideCta: '클라우드 AI 가이드',
  vramOrPriceLabel: {
    local: '구동 규모 / 권장 사양',
    cloud: '요금 / 무료 티어',
  },
  liveDownloadsLabel: 'HF 최근 30일 다운로드',
  liveContextLabel: '컨텍스트',
  autoSyncPanelTitle: '이 랭킹 페이지가 자동으로 최신 상태를 유지하는 원리',
  autoSyncPanelBody:
    '매주 월요일(UTC 04:00) GitHub Actions 자동화 봇이 Hugging Face Hub 공식 API와 OpenRouter 공개 모델 API를 조회해 다운로드·인기 급상승 오픈웨이트 모델, 신규 프론티어 출시 모델, 그리고 모든 공식 출처 링크 유효성을 자동 검증한 뒤 Pull Request로 안전하게 갱신합니다.',
  hfTrendingTitle: '이번 주 허깅페이스 급상승 오픈웨이트 모델 (자동 수집)',
  openRouterNewTitle: '최근 출시 주요 프론티어 모델 (OpenRouter 자동 수집)',
  scannerBannerTitle: '내 PC에서 직접 돌릴 수 있는 로컬 AI를 찾고 계신가요?',
  scannerBannerSubtitle:
    '서버 전송 0% 브라우저 WebGPU 진단으로 내 PC·맥북·스마트폰에 딱 맞는 모델을 3초 만에 확인하세요.',
  scannerBannerCta: '내 PC 3초 무료 진단 →',
};

const JA_RANKINGS: RankingsUiCopy = {
  autoUpdateBadge: 'GitHub Actionsで毎週自動同期',
  viewModeLabel: 'ランキング表示',
  sourcesLabel: '主要ベンチマークの出典',
  cloudGuideCta: 'クラウドAIガイド',
  vramOrPriceLabel: {
    local: 'ハードウェア・重みの規模',
    cloud: '料金・無料枠',
  },
  liveDownloadsLabel: 'HFダウンロード数（30日間）',
  liveContextLabel: 'コンテキスト',
  autoSyncPanelTitle: 'ランキングの自動更新の仕組み',
  autoSyncPanelBody:
    '毎週月曜日（04:00 UTC）にGitHub ActionsでHugging Face Hub APIとOpenRouterの公開モデルAPIに問い合わせます。各公式ランキングとモデルのURLを確認し、ダウンロード数とコンテキストの指標を更新して、検証済みのプルリクエストを作成します。',
  hfTrendingTitle: '注目の重み公開ローカルモデル（Hugging Face API）',
  openRouterNewTitle: '最新の最先端モデル（OpenRouter API）',
  scannerBannerTitle: 'お使いのPCで動くローカルAIを調べませんか？',
  scannerBannerSubtitle:
    'WebGPUで3秒で診断できます。処理は100%ブラウザ内で行い、ハードウェア情報は送信しません。',
  navLabel: 'AIランキング',
  metaTitle: 'ローカルAI・クラウドAI・統合 機能別ランキング — 信頼ベンチマーク比較',
  metaDescription:
    '現存する最強のローカルAI（オープンウェイト）、クラウドAI、および両者を統合したTOP 5ランキングを毎週自動更新で比較。',
  badge: '信頼ベンチマーク基準・毎週自動更新',
  heroTitle: 'ローカルAI・クラウドAI・統合 機能別ランキング',
  heroSubtitle:
    '手元のPCスペックに縛られず、現存する全AIモデルの客観的ベンチマーク順位をローカル単独・クラウド単独・統合TOP 5で比較します。',
  scopeNote:
    '※ 本ランキングはご自身のPC基準ではなく、サーバー級モデルを含む現存AIの客観的ベンチマーク順位です。',
  lastSyncedLabel: '最終自動同期',
  viewModes: {
    all: 'すべて表示（統合＋個別比較）',
    combined: '統合ランキング（ローカル＋クラウド TOP 5）',
    local: 'ローカルAI単独（オープンウェイト）',
    cloud: 'クラウドAI単独（Web・API）',
  },
  trackHeaders: {
    combinedTitle: '統合総合ランキング TOP 5（ローカル＋クラウド合算）',
    combinedSubtitle: 'オープンウェイトと商用クラウドを同一基準で比較した総合順位',
    localTitle: '現存ローカルAI TOP 3（オープンウェイト最強）',
    localSubtitle: '現存する世界トップクラスのオープンウェイトモデル',
    cloudTitle: '現存クラウドAI TOP 3（フロンティアWeb・API）',
    cloudSubtitle: 'ハードウェア制限なしで利用できる最上位クラウドモデル',
  },
  trackBadges: {
    local: 'ローカルAI・オープン',
    cloud: 'クラウドAI',
  },
  categories: {
    chat: '総合チャット',
    reasoning: '推論・数学',
    coding: 'コーディング',
    image: '画像生成',
    audio: '音声・文字起こし',
    video: '動画生成',
  },
  checkMyPcCta: 'PC互換性を診断 →',
  officialSiteCta: '公式サイト',
  scannerBannerCta: '自分のPCを3秒診断 →',
};

const ES_RANKINGS: RankingsUiCopy = {
  autoUpdateBadge: 'Sincronización semanal automática con GitHub Actions',
  viewModeLabel: 'Vista de la clasificación',
  trackHeaders: {
    combinedTitle: 'Clasificación general (5 mejores de IA local y en la nube)',
    combinedSubtitle:
      'Compara en una sola lista la IA propietaria en la nube y la IA local de pesos abiertos.',
    localTitle: 'Los 3 mejores modelos de IA local (pesos abiertos)',
    localSubtitle:
      'Los modelos de pesos abiertos más potentes disponibles en todo el mundo, desde equipos con varias GPU hasta PC de uso doméstico.',
    cloudTitle: 'Los 3 mejores servicios de IA en la nube (web / API de vanguardia)',
    cloudSubtitle:
      'Servicios líderes de pesos cerrados disponibles en aplicaciones web y API oficiales.',
  },
  sourcesLabel: 'Fuentes de referencia de las pruebas de rendimiento',
  cloudGuideCta: 'Guía de IA en la nube',
  vramOrPriceLabel: {
    local: 'Hardware y tamaño de los pesos',
    cloud: 'Precios y plan gratuito',
  },
  liveDownloadsLabel: 'Descargas en HF (30 días)',
  liveContextLabel: 'Contexto',
  autoSyncPanelTitle: 'Cómo se actualiza automáticamente la clasificación',
  autoSyncPanelBody:
    'Cada lunes (04:00 UTC), GitHub Actions consulta la API de Hugging Face Hub y la API pública de modelos de OpenRouter, verifica las URL oficiales de las clasificaciones y los modelos, actualiza las métricas de descargas y contexto y abre una solicitud de incorporación de cambios validada.',
  hfTrendingTitle: 'Modelos locales de pesos abiertos en tendencia (Hugging Face API)',
  openRouterNewTitle: 'Últimos lanzamientos de modelos de vanguardia (OpenRouter API)',
  scannerBannerTitle: '¿Quieres saber qué IA local funciona en tu PC?',
  scannerBannerSubtitle:
    'Analiza tu PC en 3 segundos con WebGPU. El análisis se realiza 100% en tu navegador sin enviar datos del hardware.',
  scannerBannerCta: 'Ver las especificaciones de mi PC →',
  navLabel: 'Ranking IA',
  metaTitle: 'Ranking IA Local, Cloud IA y Combinado por Categoría',
  metaDescription:
    'Rankings globales de los mejores modelos de IA Local (pesos abiertos), Cloud IA y Top 5 combinado en chat, razonamiento, código, imagen, audio y video.',
  badge: 'Benchmarks Globales · Actualización Semanal',
  heroTitle: 'Ranking Global: IA Local, Cloud IA y Clasificación Combinada',
  heroSubtitle:
    'Clasificación objetiva de todos los modelos actuales (independiente de tu PC): IA Local de pesos abiertos, Cloud IA y Top 5 unificado.',
  scopeNote:
    '※ Basado en benchmarks globales de todos los modelos existentes, sin limitarse al hardware de tu PC.',
  lastSyncedLabel: 'Última sincronización',
  viewModes: {
    all: 'Todo (Combinado + Separado)',
    combined: 'Ranking Combinado (Top 5)',
    local: 'Solo IA Local (Abierta)',
    cloud: 'Solo Cloud IA',
  },
  trackBadges: {
    local: 'IA Local · Abierta',
    cloud: 'Cloud IA',
  },
  categories: {
    chat: 'Chat General',
    reasoning: 'Razonamiento',
    coding: 'Programación',
    image: 'Imágenes',
    audio: 'Voz y Audio',
    video: 'Video',
  },
  checkMyPcCta: 'Ver compatibilidad PC →',
  officialSiteCta: 'Sitio Oficial',
};

const HI_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'AI रैंकिंग',
  heroTitle: 'Local AI, Cloud AI और संयुक्त (Combined) श्रेणी रैंकिंग',
  categories: {
    chat: 'सामान्य चैट',
    reasoning: 'तर्क और गणित',
    coding: 'कोडिंग',
    image: 'इमेज जनरेशन',
    audio: 'ऑडियो और वॉइस',
    video: 'वीडियो जनरेशन',
  },
  checkMyPcCta: 'PC संगतता जांचें →',
};

const AR_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'تصنيف AI',
  heroTitle: 'تصنيف نماذج الذكاء الاصطناعي المحلي والسحابي والترتيب الموحد',
  categories: {
    chat: 'الدردشة العامة',
    reasoning: 'الاستدلال والرياضيات',
    coding: 'البرمجة',
    image: 'توليد الصور',
    audio: 'الصوت والتفريغ',
    video: 'توليد الفيديو',
  },
  checkMyPcCta: 'فحص توافق الجهاز ←',
};

const FR_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Classement IA',
  heroTitle: 'Classement IA Locale, Cloud IA et Classement Combiné',
  categories: {
    chat: 'Chat Général',
    reasoning: 'Raisonnement',
    coding: 'Code & Dev',
    image: 'Images',
    audio: 'Audio & Voix',
    video: 'Vidéo',
  },
  checkMyPcCta: 'Compatibilité PC →',
};

const DE_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'KI-Ranking',
  heroTitle: 'Lokale KI, Cloud-KI & Kombiniertes Gesamtranking',
  categories: {
    chat: 'Allgemeiner Chat',
    reasoning: 'Logik & Mathe',
    coding: 'Programmieren',
    image: 'Bildgenerierung',
    audio: 'Sprache & Audio',
    video: 'Videogenerierung',
  },
  checkMyPcCta: 'PC-Kompatibilität →',
};

const PT_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Ranking IA',
  heroTitle: 'Ranking Global: IA Local, Cloud IA e Classificação Combinada',
  categories: {
    chat: 'Chat Geral',
    reasoning: 'Raciocínio',
    coding: 'Programação',
    image: 'Imagens',
    audio: 'Áudio e Voz',
    video: 'Vídeo',
  },
  checkMyPcCta: 'Compatibilidade PC →',
};

const IT_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Classifica IA',
  heroTitle: 'Classifica Globale: IA Locale, Cloud IA e Classifica Combinata',
  categories: {
    chat: 'Chat Generale',
    reasoning: 'Ragionamento',
    coding: 'Programmazione',
    image: 'Immagini',
    audio: 'Audio e Voce',
    video: 'Video',
  },
  checkMyPcCta: 'Compatibilità PC →',
};

const ZH_CN_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'AI 排行榜',
  metaTitle: '2026 全球 AI 模型权威排行榜 — 本地开源 · 云端旗舰 · 综合总榜',
  metaDescription:
    '按对话、推理、代码、绘图、语音与视频分类，对比全球最强本地开源 AI、云端 AI 与综合排名，数据源自 LMArena、LiveBench 与 Artificial Analysis。',
  badge: 'LMArena · LiveBench · Artificial Analysis 权威综合榜',
  heroTitle: '全球本地 AI · 云端 AI · 综合实力排行榜',
  heroSubtitle:
    '不局限于单台电脑配置，一眼看清当前全球最强的本地开源模型（Qwen、DeepSeek、Llama 等）、云端旗舰模型与合并总榜。',
  categories: {
    chat: '综合对话',
    reasoning: '推理与数学',
    coding: '代码编程',
    image: 'AI 绘图',
    audio: '语音与音频',
    video: '视频生成',
  },
  checkMyPcCta: '测测我的电脑能否运行 →',
  officialSiteCta: '访问官网',
};

const ZH_TW_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'AI 排行榜',
  metaTitle: '2026 全球 AI 模型權威排行榜 — 本地開源 · 雲端旗艦 · 綜合總榜',
  metaDescription:
    '依對話、推理、程式設計、繪圖、語音與影片分類，完整對照全球最強本地 AI、雲端 AI 與合併總榜，參考 LMArena、LiveBench 與 Artificial Analysis。',
  badge: 'LMArena · LiveBench · Artificial Analysis 權威總覽',
  heroTitle: '全球本地 AI · 雲端 AI · 綜合實力排行榜',
  heroSubtitle:
    '不受限於單機硬體，直接看清現今最強的開源本地模型、雲端旗艦模型與雙邊合併總排名。',
  categories: {
    chat: '日常對話',
    reasoning: '推理與數學',
    coding: '程式開發',
    image: 'AI 繪圖',
    audio: '語音與音訊',
    video: '影片生成',
  },
  checkMyPcCta: '測測我的電腦跑得動嗎 →',
  officialSiteCta: '官方網站',
};

const VI_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Bảng xếp hạng AI',
  metaTitle: 'Bảng Xếp Hạng AI Toàn Cầu 2026 — Local AI, Cloud AI & Tổng Hợp',
  heroTitle: 'Bảng Xếp Hạng Toàn Cầu: Local AI, Cloud AI & Tổng Hợp',
  categories: {
    chat: 'Chat tổng quát',
    reasoning: 'Suy luận & Toán',
    coding: 'Lập trình',
    image: 'Tạo ảnh AI',
    audio: 'Giọng nói & Âm thanh',
    video: 'Tạo video AI',
  },
  checkMyPcCta: 'Kiểm tra trên máy tôi →',
  officialSiteCta: 'Trang chính thức',
};

const ID_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'Peringkat AI',
  metaTitle: 'Peringkat AI Global 2026 — Local AI, Cloud AI & Gabungan',
  heroTitle: 'Peringkat Global: Local AI, Cloud AI & Gabungan',
  categories: {
    chat: 'Chat Umum',
    reasoning: 'Penalaran & Matematika',
    coding: 'Coding',
    image: 'Gambar AI',
    audio: 'Suara & Audio',
    video: 'Video AI',
  },
  checkMyPcCta: 'Cek Kompatibilitas PC →',
  officialSiteCta: 'Situs Resmi',
};

const TH_RANKINGS: RankingsUiCopy = {
  ...EN_RANKINGS,
  navLabel: 'อันดับ AI',
  metaTitle: 'อันดับโมเดล AI โลก 2026 — Local AI, Cloud AI และอันดับรวม',
  heroTitle: 'อันดับโมเดล AI โลก: Local AI, Cloud AI และอันดับรวม',
  categories: {
    chat: 'แชตทั่วไป',
    reasoning: 'เหตุผลและคณิตศาสตร์',
    coding: 'เขียนโค้ด',
    image: 'สร้างภาพ AI',
    audio: 'เสียงและพูด',
    video: 'สร้างวิดีโอ AI',
  },
  checkMyPcCta: 'เช็กความเข้ากันได้บนเครื่องฉัน →',
  officialSiteCta: 'เว็บไซต์ทางการ',
};

const RANKINGS_UI_BY_LOCALE: Record<Locale, RankingsUiCopy> = {
  en: EN_RANKINGS,
  ko: KO_RANKINGS,
  ja: JA_RANKINGS,
  'zh-cn': ZH_CN_RANKINGS,
  'zh-tw': ZH_TW_RANKINGS,
  vi: VI_RANKINGS,
  id: ID_RANKINGS,
  th: TH_RANKINGS,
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
