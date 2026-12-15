import type { Locale, NewsStoryCategory } from '@/types/schema';

export interface NewsUiCopy {
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  heroTitle: string;
  heroSubtitle: string;
  lastSyncedLabel: string;
  latestIssueBadge: string;
  issuePrefix: string;
  readTimeSuffix: string;
  searchPlaceholder: string;
  allCategories: string;
  categories: Record<NewsStoryCategory, string>;
  tldrTitle: string;
  storiesTitle: string;
  communityReactionLabel: string;
  hardwareTakeawayLabel: string;
  sourceLabel: string;
  communityPulseTitle: string;
  hotDebateLabel: string;
  praisedLabel: string;
  criticizedLabel: string;
  bottomLineLabel: string;
  readFullIssueCta: string;
  backToNewsCta: string;
  checkDeviceCta: string;
  checkModelCta: string;
  previousIssueLabel: string;
  nextIssueLabel: string;
  emptyResults: string;
  homeStripTitle: string;
  homeStripSubtitle: string;
  viewAllIssuesCta: string;
  scannerBannerTitle: string;
  scannerBannerSubtitle: string;
  scannerBannerCta: string;
  editorialNote: string;
}

const EN_NEWS: NewsUiCopy = {
  navLabel: 'AI News',
  metaTitle: 'Daily AI Briefing & Real-User Community Digest — Local & Cloud AI News',
  metaDescription:
    'Daily curated newsletter combining AI experts on X/Bluesky, official AI lab launches, Reddit r/LocalLLaMA & GeekNews real-user reactions, and practical PC/Mac/smartphone hardware impact.',
  badge: 'Daily AI Newsletter · Expert & Community Pulse',
  heroTitle: 'Daily AI News & Real-User Briefing',
  heroSubtitle:
    'Fresh daily digests synthesizing X/Bluesky AI experts, official AI lab releases, Reddit r/LocalLLaMA, Hacker News, and GeekNews—translated into what actually runs on your hardware.',
  lastSyncedLabel: 'Latest Issue',
  latestIssueBadge: 'LATEST BRIEFING',
  issuePrefix: 'Issue',
  readTimeSuffix: 'min read',
  searchPlaceholder: 'Search models, GPUs, or topics (e.g., Solar, Ergo, Qwen4, RTX 4060)...',
  allCategories: 'All Topics',
  categories: {
    'local-ai': 'Local / Open-Weight AI',
    'cloud-ai': 'Cloud AI',
    hardware: 'GPU & Hardware',
    'coding-agent': 'Coding & Agents',
    'community-pulse': 'Community & Security',
  },
  tldrTitle: "Today's 3-Line TL;DR",
  storiesTitle: 'Key Stories & Hardware Impact',
  communityReactionLabel: 'Real-User & Community Reaction',
  hardwareTakeawayLabel: 'Your PC / Local AI Takeaway',
  sourceLabel: 'Original Source',
  communityPulseTitle: 'Expert & Community Sentiment Pulse (X · Bluesky · Reddit · HN · GeekNews)',
  hotDebateLabel: 'Hottest Debate',
  praisedLabel: 'What Users Praise',
  criticizedLabel: 'Watchouts & Skepticism',
  bottomLineLabel: 'Editorial Bottom Line',
  readFullIssueCta: 'Read Full Briefing',
  backToNewsCta: 'All Daily Briefings',
  checkDeviceCta: 'Check Device Specs',
  checkModelCta: 'Check Model Specs',
  previousIssueLabel: 'Previous Issue',
  nextIssueLabel: 'Next Issue',
  emptyResults: 'No matching daily briefings found. Try another keyword or reset the category filter.',
  homeStripTitle: 'Daily AI Newsletter & Real-User Briefing',
  homeStripSubtitle: 'Fresh AI news, Reddit & developer community reactions, and hardware takeaways updated daily.',
  viewAllIssuesCta: 'View All Briefings',
  scannerBannerTitle: 'Want to Check If Today’s New Models Run on Your PC?',
  scannerBannerSubtitle: 'Run a 3-second 100% local browser WebGPU scan—zero hardware data uploaded.',
  scannerBannerCta: 'Scan My PC Now →',
  editorialNote:
    'All daily briefings are independently written editorial summaries with verified original source links. No third-party articles or video transcripts are copied verbatim.',
};

const KO_NEWS: NewsUiCopy = {
  navLabel: 'AI 뉴스',
  metaTitle: 'AI 데일리 뉴스레터 · X 전문가·레딧·개발자 실사용 브리핑',
  metaDescription:
    '매일 X(트위터)·블루스카이 AI 전문가 동향, 공식 AI 랩 발표, 레딧(r/LocalLLaMA)·긱뉴스·해커뉴스 실사용자 여론을 내 PC·맥북·폰 로컬 AI 관점으로 정리합니다.',
  badge: '매일 업데이트 · AI 데일리 뉴스레터',
  heroTitle: 'AI 데일리 브리핑 & 실사용 평 뉴스레터',
  heroSubtitle:
    'X·블루스카이 AI 전문가 요약(Latent Space·Simon Willison·Ethan Mollick), 공식 AI 랩 발표, 레딧·긱뉴스·해커뉴스 실사용 반응을 모아 내 PC·맥북·스마트폰에서 무엇이 달라지는지 매일 정리합니다.',
  lastSyncedLabel: '최근 발행일',
  latestIssueBadge: '최신 브리핑',
  issuePrefix: '제',
  readTimeSuffix: '분 읽기',
  searchPlaceholder: '모델명·GPU·키워드 검색 (예: 솔라, 에르고, Qwen4, RTX 4060)...',
  allCategories: '전체 주제',
  categories: {
    'local-ai': '로컬 · 오픈 AI',
    'cloud-ai': '클라우드 AI',
    hardware: 'GPU · 하드웨어',
    'coding-agent': '코딩 · 에이전트',
    'community-pulse': '실사용 여론 · 보안',
  },
  tldrTitle: '오늘의 핵심 3줄 요약',
  storiesTitle: '주요 AI 뉴스 & 내 PC 영향 분석',
  communityReactionLabel: 'X 전문가 · 커뮤니티 실사용 반응',
  hardwareTakeawayLabel: '내 PC · 로컬 AI 체크포인트',
  sourceLabel: '원문 출처',
  communityPulseTitle: '오늘의 AI 커뮤니티 실사용 온도계',
  hotDebateLabel: '가장 뜨거운 논쟁',
  praisedLabel: '실사용자 호평 포인트',
  criticizedLabel: '우려 · 아쉬운 점',
  bottomLineLabel: '에디터 한 줄 정리',
  readFullIssueCta: '브리핑 전문 읽기',
  backToNewsCta: '전체 뉴스레터 목록',
  checkDeviceCta: '기기 사양 확인',
  checkModelCta: '모델 요구사양',
  previousIssueLabel: '이전 호',
  nextIssueLabel: '다음 호',
  emptyResults: '일치하는 뉴스레터가 없습니다. 다른 키워드나 전체 주제를 선택해 보세요.',
  homeStripTitle: 'AI 데일리 뉴스레터 & 실사용 브리핑',
  homeStripSubtitle: 'X·블루스카이 AI 전문가, 공식 랩 발표, 레딧·긱뉴스 실사용 평가와 내 PC 로컬 AI 관점 분석을 매일 쌓아갑니다.',
  viewAllIssuesCta: '전체 브리핑 보기',
  scannerBannerTitle: '오늘 뉴스에 나온 AI, 내 PC에서도 돌아갈까?',
  scannerBannerSubtitle: '서버 전송 0% 브라우저 WebGPU 진단으로 3초 만에 확인해 보세요.',
  scannerBannerCta: '내 PC 3초 무료 진단 →',
  editorialNote:
    '모든 데일리 브리핑은 공개된 공식 발표·커뮤니티 화제를 바탕으로 AISpecLab이 독자적으로 요약·재구성한 편집 콘텐츠이며, 원문 기사나 영상 대본을 그대로 복제하지 않습니다.',
};

const JA_NEWS: NewsUiCopy = {
  ...EN_NEWS,
  navLabel: 'AIニュース',
  metaTitle: 'デイリーAIニュースレター・Reddit・実ユーザー評価まとめ',
  metaDescription:
    '毎日の最新AIニュース、Reddit r/LocalLLaMAや開発者コミュニティの実使用レビュー、PC・MacローカルAIへの影響をニュースレター形式で毎日お届けします。',
  badge: '毎日更新 · AIデイリーブリーフィング',
  heroTitle: 'AIデイリーニュース＆実使用レビュー',
  heroSubtitle:
    'Reddit・Hacker News・国内外のAIニュースから注目トピックとリアルな評判を厳選し、自分のPC・Macで実際にどう活かせるか分かりやすく整理します。',
  lastSyncedLabel: '最新号',
  latestIssueBadge: '最新ブリーフィング',
  readTimeSuffix: '分で読了',
  allCategories: 'すべて',
  tldrTitle: '今日の3行まとめ',
  storiesTitle: '注目ニュース＆ハードウェア視点',
  communityReactionLabel: 'コミュニティ・実ユーザーの声',
  hardwareTakeawayLabel: 'ローカルAI・PCへの影響',
  communityPulseTitle: '今日のコミュニティ温度感',
  readFullIssueCta: 'ブリーフィングを読む',
  backToNewsCta: 'ニュース一覧へ戻る',
  homeStripTitle: 'AIデイリーニュースレター',
  homeStripSubtitle: '毎日の最新AIニュースと実ユーザーの評価・ローカルPC影響を分かりやすく解説。',
  viewAllIssuesCta: 'すべて見る',
  scannerBannerTitle: '話題の最新AI、自分のPCで動くか3秒チェック',
  scannerBannerCta: '自分のPCを診断 →',
};

const ES_NEWS: NewsUiCopy = {
  ...EN_NEWS,
  navLabel: 'Noticias AI',
  metaTitle: 'Boletín Diario de IA y Opiniones Reales — Local y Cloud AI',
  metaDescription:
    'Resumen diario de noticias de IA, reacciones reales en Reddit r/LocalLLaMA y Hacker News, e impacto práctico para tu PC, Mac o smartphone.',
  badge: 'Boletín Diario de IA · Comunidad',
  heroTitle: 'Boletín Diario de IA y Opiniones Reales',
  heroSubtitle:
    'Lo más importante de Reddit, Hacker News y lanzamientos de IA cada día, explicado con enfoque práctico en hardware real y alternativas gratuitas.',
  lastSyncedLabel: 'Última edición',
  latestIssueBadge: 'ÚLTIMO BOLETÍN',
  readTimeSuffix: 'min de lectura',
  allCategories: 'Todos',
  tldrTitle: 'Resumen en 3 líneas',
  storiesTitle: 'Noticias clave e impacto en hardware',
  communityReactionLabel: 'Reacción real de usuarios',
  hardwareTakeawayLabel: 'Impacto para tu PC / IA Local',
  readFullIssueCta: 'Leer boletín completo',
  backToNewsCta: 'Todos los boletines',
  homeStripTitle: 'Boletín Diario de IA y Comunidad',
  homeStripSubtitle: 'Noticias diarias, debate real en Reddit y qué significa para tu equipo.',
  viewAllIssuesCta: 'Ver todos los boletines',
  scannerBannerTitle: '¿Corren los modelos de hoy en tu PC?',
  scannerBannerCta: 'Analizar mi PC en 3s →',
};

const EXTRA_NAV_LABELS: Partial<Record<Locale, string>> = {
  'zh-cn': 'AI 日报',
  'zh-tw': 'AI 日報',
  vi: 'Tin tức AI',
  id: 'Berita AI',
  th: 'ข่าว AI',
  hi: 'AI न्यूज़',
  ar: 'أخبار AI',
  fr: 'Actu IA',
  de: 'KI-News',
  pt: 'Notícias IA',
  it: 'News IA',
};

const ZH_CN_NEWS: NewsUiCopy = {
  ...EN_NEWS,
  navLabel: 'AI 日报',
  metaTitle: '每日 AI 简报与玩家实测口碑 — 本地开源与云端大模型',
  badge: '每日 AI 简报 · 社区实测',
  heroTitle: '每日 AI 简报与社区真实评价',
  heroSubtitle: '每日精选开源大模型发布、Reddit r/LocalLLaMA 与 Hacker News 真实反馈，重点拆解对你自己电脑/Mac 的实际影响。',
  lastSyncedLabel: '最新一期',
  latestIssueBadge: '最新简报',
  readTimeSuffix: '分钟阅读',
  allCategories: '全部',
  tldrTitle: '今日 3 行速览',
  readFullIssueCta: '阅读完整简报',
  backToNewsCta: '返回全部简报',
  homeStripTitle: 'AI 每日简报',
  homeStripSubtitle: '每天一分钟看懂最新 AI 动态、玩家真实吐槽与本地电脑实操建议。',
  viewAllIssuesCta: '查看全部',
  scannerBannerTitle: '今天的热门新模型，你的电脑跑得动吗？',
  scannerBannerCta: '3 秒检测我的电脑 →',
};

const ZH_TW_NEWS: NewsUiCopy = {
  ...EN_NEWS,
  navLabel: 'AI 日報',
  metaTitle: '每日 AI 簡報與社群實測口碑 — 本地開源與雲端模型',
  badge: '每日 AI 簡報 · 社群實測',
  heroTitle: '每日 AI 簡報與玩家真實評價',
  heroSubtitle: '每日精選開源模型發布、Reddit r/LocalLLaMA 與 Hacker News 真實回饋，直接整理對你電腦與 Mac 的實用影響。',
  lastSyncedLabel: '最新一期',
  latestIssueBadge: '最新簡報',
  readTimeSuffix: '分鐘閱讀',
  allCategories: '全部',
  tldrTitle: '今日 3 行重點',
  readFullIssueCta: '閱讀完整簡報',
  backToNewsCta: '返回全部簡報',
  homeStripTitle: 'AI 每日簡報',
  homeStripSubtitle: '每天 1 分鐘掌握最新 AI 動態、真實玩家評價與本地硬體影響。',
  viewAllIssuesCta: '查看全部',
  scannerBannerTitle: '今天的熱門新模型，你的電腦跑得動嗎？',
  scannerBannerCta: '3 秒檢測我的電腦 →',
};

export function getNewsUiCopy(locale: Locale): NewsUiCopy {
  if (locale === 'ko') return KO_NEWS;
  if (locale === 'ja') return JA_NEWS;
  if (locale === 'es') return ES_NEWS;
  if (locale === 'zh-cn') return ZH_CN_NEWS;
  if (locale === 'zh-tw') return ZH_TW_NEWS;
  const extraNav = EXTRA_NAV_LABELS[locale];
  return extraNav ? { ...EN_NEWS, navLabel: extraNav } : EN_NEWS;
}
