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
  lastSyncedLabel: '同期日',
  searchTrendsTitle: '2026年のAI検索トレンド（Google Trends形式）',
  searchTrendsSubtitle:
    'AIモデル、ローカルAI環境（Mac mini、DGX Spark、Ollama）、注目の話題（バイブコーディング、AIゲーム、副業）の検索動向を12か月間で比較できます。月をクリックすると数値が表示されます。',
  openGoogleTrendsCta: 'Google Trendsで最新データを見る',
  monthLabelPrefix: '2026.',
  indexFootnote:
    '検索への関心度を0–100で示した相対指数です（2026.01–2026.12）。地域別の最新情報は「Google Trendsで最新データを見る」から確認できます。',
  searchPlaceholder: 'バイブコーディング、Godot、YouTube自動化、無料講座、プロンプトなどを検索',
  allCategories: 'すべてのトレンド',
  categories: {
    'vibe-coding-games': 'AIゲーム開発とバイブコーディング',
    'ai-side-hustle': 'AI副業の実情',
    'free-courses': '無料の公式AI講座',
    'ai-tips': 'AI活用のコツ',
  },
  difficultyLabels: {
    beginner: '初心者向け',
    intermediate: '開発者・クリエイター向け',
    all: '全レベル対象',
  },
  playbooksTitle: '厳選した実践ガイド（誇張なし）',
  actionStepsTitle: '手順別チェックリスト',
  hardwareReqTitle: 'この作業におすすめのPC・Macの仕様',
  recommendedGearCta: '仕様を見る',
  officialLinksLabel: '公式ツールと無料講座',
  linksVerifiedBadge: '公式URL確認済み',
  relatedToolCta: '関連するAISpecLabツールを開く',
  livePulseTitle: '注目の最新トレンド（毎日自動同期）',
  livePulseSubtitle:
    'バイブコーディング、AIゲーム制作、AI副業、活用のコツに関する最新の公開記事や議論を自動で更新します。',
  livePulseEmpty: '現在の条件に一致する最新情報はまだありません。',
  readSourceCta: '記事を開く',
  emptyResults: '該当するガイドがありません。別のキーワードやカテゴリをお試しください。',
  roiBannerSubtitle:
    'RedditユーザーによるローカルAIとクラウドAIの品質比較に加え、本体価格と電気代の合計を月額料金と比較できます。',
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
  lastSyncedLabel: 'Última sincronización de tendencias',
  searchTrendsTitle: 'Tendencias de búsqueda sobre IA en 2026 (estilo Google Trends)',
  searchTrendsSubtitle:
    'Compara 12 meses de búsquedas sobre modelos de IA, equipos y herramientas de IA local (Mac mini, DGX Spark, Ollama) y temas en auge (vibe coding, juegos con IA e ingresos extra). Haz clic en un mes para ver los valores.',
  openGoogleTrendsCta: 'Ver datos en vivo en Google Trends',
  monthLabelPrefix: '2026.',
  indexFootnote:
    'Índice relativo de interés de búsqueda de 0–100 (2026.01–2026.12). Haz clic en «Ver datos en vivo en Google Trends» para consultar datos regionales en tiempo real.',
  searchPlaceholder: 'Busca vibe coding, Godot, automatización de YouTube, cursos gratuitos, prompts…',
  allCategories: 'Todas las tendencias',
  categories: {
    'vibe-coding-games': 'Desarrollo de juegos con IA y vibe coding',
    'ai-side-hustle': 'La realidad de ganar dinero extra con IA',
    'free-courses': 'Cursos oficiales gratuitos de IA',
    'ai-tips': 'Consejos prácticos de IA',
  },
  difficultyLabels: {
    beginner: 'Para principiantes',
    intermediate: 'Desarrolladores y creadores',
    all: 'Todos los niveles',
  },
  playbooksTitle: 'Guías prácticas seleccionadas sin exageraciones',
  actionStepsTitle: 'Lista de tareas paso a paso',
  hardwareReqTitle: 'Especificaciones de PC o Mac recomendadas para este proceso',
  recommendedGearCta: 'Ver especificaciones',
  officialLinksLabel: 'Herramientas oficiales y cursos gratuitos',
  linksVerifiedBadge: 'URL oficiales verificadas',
  relatedToolCta: 'Abrir herramienta relacionada de AISpecLab',
  livePulseTitle: 'Tendencias del momento (sincronización diaria automática)',
  livePulseSubtitle:
    'Artículos y debates públicos recientes sobre vibe coding, creación de juegos con IA, ingresos extra con IA y consejos prácticos. Se actualizan automáticamente.',
  livePulseEmpty: 'Aún no hay novedades que coincidan con tu filtro.',
  readSourceCta: 'Abrir artículo',
  emptyResults: 'No hay guías que coincidan con tu búsqueda. Prueba otra palabra clave o categoría.',
  roiBannerSubtitle:
    'Consulta cómo comparan los usuarios de Reddit la calidad de la IA local y en la nube, y contrasta el precio inicial y la electricidad con las cuotas mensuales.',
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

const ZH_CN_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'AI 趋势',
  metaTitle: 'AI 搜索热词趋势 · 实用技巧 · 核验免费官方课程 · AI 做游戏 (Vibe Coding)',
  badge: 'AI 搜索趋势 · Vibe Coding · AI 副业真相 · 官方免费课',
  heroTitle: 'AI 热门搜索趋势 · AI 做游戏 · 免费官方课与实用技巧',
  heroSubtitle:
    '用折线图直观对比热门大模型、Mac mini/DGX Spark 与 Vibe Coding 的 12 个月搜索热度，并附定期核验的免费官方课程与推荐电脑配置判定。',
  roiBannerTitle: '买 Mac mini / DGX Spark 还是付云端订阅更划算？',
  roiBannerCta: '对比硬件 vs 订阅',
  homeCardBadge: '热词趋势 · VIBE CODING · 免费官方课 · AI 技巧',
  homeCardTitle: 'AI 搜索热词趋势 · AI 做游戏 · 官方免费课 · 实用攻略',
  homeCardSubtitle:
    'AI 关键词热度走势图、1 小时 AI 做小游戏实战、去水分副业分析与已核验 100% 免费官方课程。',
  homeCardCta: '查看 AI 趋势中心',
};

const ZH_TW_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'AI 趨勢',
  metaTitle: 'AI 搜尋趨勢 · 實用技巧 · 驗證免費官方課程 · AI 做遊戲 (Vibe Coding)',
  badge: 'AI 搜尋趨勢 · Vibe Coding · AI 副業真相 · 免費官方課',
  heroTitle: 'AI 搜尋熱度趨勢 · 遊戲製作 · 免費官方課與實戰技巧',
  heroSubtitle:
    '透過互動走勢圖掌握熱門模型、Mac mini/DGX Spark 與 Vibe Coding 熱度變化，搭配定期驗證的官方免費課程與對應電腦規格判定。',
  roiBannerTitle: '買 Mac mini / DGX Spark 還是付雲端月費划算？',
  roiBannerCta: '比較買機 vs 訂閱',
  homeCardBadge: '搜尋趨勢 · VIBE CODING · 免費官方課 · 實戰技巧',
  homeCardTitle: 'AI 搜尋趨勢 · AI 獨立遊戲 · 官方免費課 · 實戰指南',
  homeCardSubtitle:
    '互動式 AI 搜尋熱度圖表、1 小時 Vibe Coding 做遊戲攻略、理性副業分析與已驗證 100% 免費官方課。',
  homeCardCta: '探索 AI 趨勢中心',
};

const VI_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'Xu hướng AI',
  metaTitle: 'Xu Hướng Tìm Kiếm AI · Vibe Coding Làm Game · Khóa Học Miễn Phí Chính Thức',
  badge: 'Xu hướng AI · Vibe Coding · Khóa học miễn phí · Mẹo AI',
  heroTitle: 'Xu Hướng AI, Làm Game Vibe Coding & Khóa Học Chính Thức Miễn Phí',
  roiBannerTitle: 'Nên mua Mac mini / DGX Spark hay trả phí Cloud AI?',
  roiBannerCta: 'So sánh Mua máy vs Cloud',
  homeCardBadge: 'XU HƯỚNG · VIBE CODING · KHÓA HỌC MIỄN PHÍ',
  homeCardTitle: 'Xu Hướng Tìm Kiếm AI · Làm Game · Khóa Học Miễn Phí Đã Xác Minh',
  homeCardCta: 'Khám phá Xu hướng AI',
};

const ID_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'Tren AI',
  metaTitle: 'Tren Pencarian AI · Vibe Coding Game · Kursus Resmi Gratis Terverifikasi',
  badge: 'Tren AI · Vibe Coding · Kursus Resmi Gratis · Tips AI',
  heroTitle: 'Tren Pencarian AI, Bikin Game & Kursus Resmi 100% Gratis',
  roiBannerTitle: 'Beli Mac mini / DGX Spark atau Langganan Cloud AI?',
  roiBannerCta: 'Bandingkan PC vs Cloud',
  homeCardBadge: 'TREN AI · VIBE CODING · KURSUS GRATIS',
  homeCardTitle: 'Tren Pencarian AI · Bikin Game AI · Kursus Resmi Terverifikasi',
  homeCardCta: 'Jelajahi Tren AI',
};

const TH_TRENDS: TrendsUiCopy = {
  ...EN_TRENDS,
  navLabel: 'เทรนด์ AI',
  metaTitle: 'เทรนด์ค้นหา AI · สร้างเกม Vibe Coding · คอร์สฟรีทางการที่ตรวจสอบแล้ว',
  badge: 'เทรนด์ AI · Vibe Coding · คอร์สฟรีทางการ · ทิปใช้งาน',
  heroTitle: 'เทรนด์ค้นหา AI, สร้างเกมด้วย AI และคอร์สทางการฟรี 100%',
  roiBannerTitle: 'ซื้อ Mac mini / DGX Spark หรือจ่าย Cloud AI คุ้มกว่า?',
  roiBannerCta: 'เทียบซื้อเครื่อง vs คลาวด์',
  homeCardBadge: 'เทรนด์ AI · VIBE CODING · คอร์สฟรีทางการ',
  homeCardTitle: 'เทรนด์ค้นหา AI · สร้างเกม · คอร์สฟรีทางการที่ตรวจสอบแล้ว',
  homeCardCta: 'ดูศูนย์รวมเทรนด์ AI',
};

const TRENDS_COPY_MAP: Partial<Record<Locale, TrendsUiCopy>> = {
  en: EN_TRENDS,
  ko: KO_TRENDS,
  ja: JA_TRENDS,
  'zh-cn': ZH_CN_TRENDS,
  'zh-tw': ZH_TW_TRENDS,
  vi: VI_TRENDS,
  id: ID_TRENDS,
  th: TH_TRENDS,
  es: ES_TRENDS,
};

export function getTrendsUiCopy(locale: Locale): TrendsUiCopy {
  return TRENDS_COPY_MAP[locale] ?? EN_TRENDS;
}
