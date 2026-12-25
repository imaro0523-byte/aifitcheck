import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://aispeclab.com'
).replace(/\/+$/, '');

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const models = JSON.parse(
  fs.readFileSync(path.resolve('src/data/local-models.json'), 'utf8')
);
const devices = JSON.parse(
  fs.readFileSync(path.resolve('src/data/devices.json'), 'utf8')
);
const guides = JSON.parse(
  fs.readFileSync(path.resolve('src/data/guides.json'), 'utf8')
);
const newsCatalog = JSON.parse(
  fs.readFileSync(path.resolve('src/data/news.json'), 'utf8')
);

const builtAt = new Date().toUTCString();

/** Only pages with a real publication day carry one; a build is not a publication. */
const dateTag = (day) =>
  day ? `\n      <pubDate>${new Date(`${day}T07:00:00+09:00`).toUTCString()}</pubDate>` : '';

const items = [
  {
    title: 'AISpecLab — Local & Cloud AI Hardware Compatibility Checker (EN)',
    link: `${SITE_URL}/en/`,
    description:
      '100% local browser WebGPU hardware check for Local AI models with realistic OS memory margins and Anti-Scam official download links.',
  },
  {
    title: 'AISpecLab — 내 PC·맥북·스마트폰 로컬 AI 무료 진단 (KO)',
    link: `${SITE_URL}/ko/`,
    description:
      '서버 전송 0% 브라우저 로컬 진단! EXAONE 3.5, Qwen 2.5, DeepSeek, FLUX, Whisper 호환성과 무료 클라우드 AI 황금 조합을 확인하세요.',
  },
  {
    title: 'AISpecLab — PC・Mac・スマホ ローカルAI無料診断 (JA)',
    link: `${SITE_URL}/ja/`,
    description:
      'ブラウザ内完結・データ送信ゼロで最適なローカルAIとクラウドAIを安全に診断します。',
  },
  {
    title: 'AISpecLab — 电脑/Mac/手机本地 AI 配置免费检测 (简体中文)',
    link: `${SITE_URL}/zh-cn/`,
    description:
      '100% 浏览器本地 WebGPU 硬件检测，支持 Qwen、DeepSeek、Llama 兼容性评估与魔搭 ModelScope 官方直连指南。',
  },
  {
    title: 'AISpecLab — 電腦／Mac／手機本地 AI 規格免費檢測 (繁體中文)',
    link: `${SITE_URL}/zh-tw/`,
    description:
      '100% 瀏覽器本地隱私檢測顯示卡 VRAM 與記憶體，搭配防詐官方載點與新台幣 NT$ 買機試算。',
  },
  {
    title: 'AISpecLab — Kiểm tra phần cứng Local AI miễn phí (Tiếng Việt)',
    link: `${SITE_URL}/vi/`,
    description:
      'Chẩn đoán WebGPU 100% cục bộ trên trình duyệt cho PC, Mac và điện thoại kèm Combo Cloud AI miễn phí.',
  },
  {
    title: 'AISpecLab — Cek Spesifikasi Local AI Gratis (Bahasa Indonesia)',
    link: `${SITE_URL}/id/`,
    description:
      'Pemeriksaan WebGPU 100% lokal di browser untuk PC, Mac, dan HP Android lengkap dengan panduan Cloud AI gratis.',
  },
  {
    title: 'AISpecLab — เช็กสเปก Local AI ฟรีในเบราว์เซอร์ (ภาษาไทย)',
    link: `${SITE_URL}/th/`,
    description:
      'ตรวจสเปก WebGPU 100% ในเครื่องสำหรับคอมพิวเตอร์ Mac และมือถือ พร้อมลิงก์ทางการปลอดภัยและคู่มือ Cloud AI ฟรี',
  },
  {
    title: 'AISpecLab — Test de IA Local y Guía Cloud AI (ES)',
    link: `${SITE_URL}/es/`,
    description:
      'Diagnóstico 100% local en tu navegador para descubrir qué modelos de IA corren en tu PC, Mac o smartphone.',
  },
  {
    title: 'AISpecLab — Local AI हार्डवेयर जांच (HI)',
    link: `${SITE_URL}/hi/`,
    description:
      '100% लोकल ब्राउज़र WebGPU जांच और मुफ्त Cloud AI गोल्डन कॉम्बो गाइड।',
  },
  {
    title: 'AISpecLab — فحص توافق الذكاء الاصطناعي المحلي (AR)',
    link: `${SITE_URL}/ar/`,
    description:
      'فحص محلي 100% داخل المتصفح لاكتشاف نماذج الذكاء الاصطناعي المناسبة لجهازك.',
  },
  {
    title: 'AISpecLab — Test Matériel IA Locale (FR)',
    link: `${SITE_URL}/fr/`,
    description:
      'Diagnostic WebGPU 100 % local pour savoir quels modèles IA tournent sur votre PC, Mac ou mobile.',
  },
  {
    title: 'AISpecLab — Lokaler KI-Hardware-Check (DE)',
    link: `${SITE_URL}/de/`,
    description:
      '100 % lokaler Browser-Check für lokale KI-Modelle mit sicheren offiziellen Download-Links.',
  },
  {
    title: 'AISpecLab — Teste de Hardware para IA Local (PT)',
    link: `${SITE_URL}/pt/`,
    description:
      'Diagnóstico 100% local no navegador para descobrir quais modelos de IA rodam no seu equipamento.',
  },
  {
    title: 'AISpecLab — Test Hardware IA Locale (IT)',
    link: `${SITE_URL}/it/`,
    description:
      'Diagnostica WebGPU 100% locale per scoprire quali modelli IA girano sul tuo PC, Mac o smartphone.',
  },
];

// Include Local & Cloud AI Rankings (KO + EN)
items.push(
  {
    title: 'AISpecLab — 로컬 AI · 클라우드 AI 기능별 종합 랭킹 (매주 자동 업데이트)',
    link: `${SITE_URL}/ko/rankings/`,
    description:
      'LMArena, Artificial Analysis, SWE-bench Verified, Hugging Face Open ASR 기반 채팅·추론·코딩·이미지·음성·영상 분야별 로컬·클라우드·통합 순위 비교.',
  },
  {
    title: 'AISpecLab — Local AI, Cloud AI & Combined Category Rankings (Auto-Synced Weekly)',
    link: `${SITE_URL}/en/rankings/`,
    description:
      'Compare top Local Open-Weight, Frontier Cloud AI, and Unified Combined rankings across Chat, Reasoning, Coding, Image, Speech/ASR, and Video.',
  }
);

// Include Hardware vs Cloud Comparison & AI Trends Hub (KO + EN)
items.push(
  {
    title: 'AISpecLab — 맥미니·맥북·DGX 스파크 vs 클라우드 AI 비교 (레딧 실사용 수준 & 유지비)',
    link: `${SITE_URL}/ko/roi/`,
    description:
      '맥미니 M4, 맥북 프로, 맥 스튜디오 M5 Max, NVIDIA DGX 스파크의 레딧 실사용 체감 수준과 기기값·전기료 유지비를 클라우드 월 구독료와 비교합니다.',
  },
  {
    title: 'AISpecLab — Mac mini, MacBook & DGX Spark vs Cloud AI (Reddit Level & Cost Calculator)',
    link: `${SITE_URL}/en/roi/`,
    description:
      'See real Reddit comparisons of Local AI vs Cloud AI quality plus upfront hardware price, electricity bills, and payback time.',
  },
  {
    title: 'AISpecLab — AI 검색어 트렌드 · AI 게임 만들기(바이브 코딩) · 검증 무료 공식 강의',
    link: `${SITE_URL}/ko/trends/`,
    description:
      'Google Trends 스타일 AI 검색어 변화 그래프, 비전공자 1시간 웹게임 제작 공식, HTTP 검증 완료 100% 무료 공식 AI 강의와 작업별 권장 PC 사양 판정.',
  },
  {
    title: 'AISpecLab — AI Search Trends, Verified Free Courses & Vibe Coding Game Dev Hub',
    link: `${SITE_URL}/en/trends/`,
    description:
      'Google Trends-style AI keyword tracker, HTTP-verified free official courses, Vibe Coding game playbooks, and daily live trend feeds.',
  }
);

// Include Daily AI Newsletter Briefings (KO + EN)
items.push(
  {
    title: 'AISpecLab — AI 데일리 브리핑 & 실사용 평 뉴스레터 (매일 업데이트)',
    link: `${SITE_URL}/ko/news/`,
    description:
      '레딧 r/LocalLLaMA·긱뉴스·해커뉴스·국내외 AI 뉴스 핵심 소식과 실사용자 장단점 여론, 내 PC 로컬 AI 관점 분석을 매일 정리합니다.',
  },
  {
    title: 'AISpecLab — Daily AI News & Real-User Community Briefing',
    link: `${SITE_URL}/en/news/`,
    description:
      'Daily curated digests combining Local & Cloud AI releases, Reddit & Hacker News community sentiment, and practical PC/Mac hardware impact.',
  }
);

for (const issue of (newsCatalog.issues || []).slice(0, 20)) {
  items.push({
    title: issue.title.ko || issue.title.en,
    link: `${SITE_URL}/ko/news/${issue.slug}/`,
    description: issue.subtitle.ko || issue.subtitle.en,
    date: issue.date,
  });
  items.push({
    title: issue.title.en,
    link: `${SITE_URL}/en/news/${issue.slug}/`,
    description: issue.subtitle.en,
    date: issue.date,
  });
}

// Include all deep-dive editorial guides (KO + EN)
for (const guide of guides) {
  items.push({
    title: guide.title.ko || guide.title.en,
    link: `${SITE_URL}/ko/guides/${guide.slug}/`,
    description: guide.summary.ko || guide.summary.en,
    date: guide.publishedAt,
  });
  items.push({
    title: guide.title.en,
    link: `${SITE_URL}/en/guides/${guide.slug}/`,
    description: guide.summary.en,
    date: guide.publishedAt,
  });
}

// Top 10 popular models (KO + EN)
for (const model of models.slice(0, 10)) {
  items.push({
    title: `${model.name} 요구 사양 · VRAM 및 공식 안전 설치 가이드`,
    link: `${SITE_URL}/ko/model/${model.slug}/`,
    description: model.description.ko || model.description.en,
  });
  items.push({
    title: `${model.name} Requirements, VRAM & Safe Official Download`,
    link: `${SITE_URL}/en/model/${model.slug}/`,
    description: model.description.en,
  });
}

// Top 10 popular devices (KO)
const topDevices = [...devices]
  .sort((a, b) => a.popularityRank - b.popularityRank)
  .slice(0, 10);

for (const device of topDevices) {
  items.push({
    title: `${device.name} 로컬 AI 호환성 및 추천 모델 진단`,
    link: `${SITE_URL}/ko/device/${device.slug}/`,
    description: device.architectureTip.ko || device.architectureTip.en,
  });
}

const xmlItems = items
  .map(
    (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <description>${escapeXml(item.description)}</description>${dateTag(item.date)}
    </item>`
  )
  .join('\n');

const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>AISpecLab — Local &amp; Cloud AI Compatibility (10 Languages)</title>
    <link>${escapeXml(SITE_URL)}/</link>
    <description>Privacy-first 100% local browser Local AI hardware checker, technical guides, Anti-Scam official downloads, and Cloud AI comparisons.</description>
    <language>ko</language>
    <lastBuildDate>${builtAt}</lastBuildDate>
    <atom:link href="${escapeXml(SITE_URL)}/rss.xml" rel="self" type="application/rss+xml" />
${xmlItems}
  </channel>
</rss>
`;

const outPath = path.resolve('public/rss.xml');
fs.writeFileSync(outPath, rssXml, 'utf8');
console.log(`Generated ${outPath} with ${items.length} items for ${SITE_URL}`);

// Also emit clean per-language RSS feeds (`rss-en.xml`, `rss-ko.xml`, `rss-ja.xml`, `rss-es.xml`)
// for global syndication (Dev.to, Hashnode, Feedly, Flipboard, Apple/Google News).
function buildLangFeed(lang, channelTitle, channelDesc, langItems) {
  const selfUrl = `${SITE_URL}/rss-${lang}.xml`;
  const body = langItems
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <description>${escapeXml(item.description)}</description>${dateTag(item.date)}
    </item>`
    )
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channelTitle)}</title>
    <link>${escapeXml(`${SITE_URL}/${lang}/`)}</link>
    <description>${escapeXml(channelDesc)}</description>
    <language>${lang}</language>
    <lastBuildDate>${builtAt}</lastBuildDate>
    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />
${body}
  </channel>
</rss>
`;
  const target = path.resolve(`public/rss-${lang}.xml`);
  fs.writeFileSync(target, xml, 'utf8');
  console.log(`Generated ${target} with ${langItems.length} items`);
}

const langFeedConfigs = [
  {
    lang: 'en',
    title: 'AISpecLab — Local & Cloud AI Hardware Compatibility (English)',
    desc: '100% local browser WebGPU checker, Mac mini/DGX Spark vs Cloud AI calculator, weekly rankings, and daily AI briefings.',
  },
  {
    lang: 'ko',
    title: 'AISpecLab — 로컬 AI 사양 진단 · 장비 비교 · 데일리 브리핑 (한국어)',
    desc: '100% 브라우저 로컬 진단, 맥미니·DGX 스파크 vs 클라우드 비교, AI 랭킹·검색 트렌드·데일리 뉴스.',
  },
  {
    lang: 'ja',
    title: 'AISpecLab — ローカルAIスペック診断・比較・最新AIニュース (日本語)',
    desc: 'ブラウザ完結ローカルAI診断、Mac mini/DGX Spark比較、AIランキングと最新AIニュース。',
  },
  {
    lang: 'zh-cn',
    title: 'AISpecLab — 本地 AI 配置检测 · 硬件对比 · AI 日报 (简体中文)',
    desc: '100% 浏览器本地检测，支持 Qwen/DeepSeek、Mac mini/DGX Spark 人民币成本对比与魔搭 ModelScope 官方直连指南。',
  },
  {
    lang: 'zh-tw',
    title: 'AISpecLab — 本地 AI 規格檢測 · 買機試算 · AI 日報 (繁體中文)',
    desc: '100% 瀏覽器本地隱私檢測顯示卡與記憶體，支援新台幣 NT$ 買機試算、AI 排行榜與最新 AI 簡報。',
  },
  {
    lang: 'vi',
    title: 'AISpecLab — Kiểm tra cấu hình Local AI · So sánh PC vs Cloud (Tiếng Việt)',
    desc: 'Quét phần cứng WebGPU 100% cục bộ, tính chi phí mua máy bằng VNĐ và combo Cloud AI miễn phí 0đ.',
  },
  {
    lang: 'id',
    title: 'AISpecLab — Cek Spek Local AI · Kalkulator PC vs Cloud (Bahasa Indonesia)',
    desc: 'Diagnosis WebGPU 100% lokal di browser, kalkulator harga perangkat Rupiah, dan combo Cloud AI gratis.',
  },
  {
    lang: 'th',
    title: 'AISpecLab — เช็กสเปก Local AI · เทียบซื้อเครื่อง vs คลาวด์ (ภาษาไทย)',
    desc: 'สแกนสเปก WebGPU 100% ในเบราว์เซอร์ คำนวณความคุ้มค่าเป็นเงินบาท และสูตร Cloud AI ฟรี 100%',
  },
  {
    lang: 'es',
    title: 'AISpecLab — Test de Hardware IA Local y Noticias IA (Español)',
    desc: 'Diagnóstico WebGPU 100% local, calculadora PC vs Cloud AI, rankings y boletín diario.',
  },
];

for (const cfg of langFeedConfigs) {
  const L = cfg.lang;
  const pick = (obj) => (obj && (obj[L] || obj.en)) || '';
  const langItems = [
    {
      title: cfg.title,
      link: `${SITE_URL}/${L}/`,
      description: cfg.desc,
    },
    {
      title: `AISpecLab — Local & Cloud AI Rankings (${L.toUpperCase()})`,
      link: `${SITE_URL}/${L}/rankings/`,
      description: cfg.desc,
    },
    {
      title: `AISpecLab — Mac mini, MacBook & DGX Spark vs Cloud AI (${L.toUpperCase()})`,
      link: `${SITE_URL}/${L}/roi/`,
      description: cfg.desc,
    },
    {
      title: `AISpecLab — AI Search Trends, Free Courses & Vibe Coding (${L.toUpperCase()})`,
      link: `${SITE_URL}/${L}/trends/`,
      description: cfg.desc,
    },
    ...(newsCatalog.issues || []).slice(0, 15).map((issue) => ({
      title: pick(issue.title),
      link: `${SITE_URL}/${L}/news/${issue.slug}/`,
      description: pick(issue.subtitle),
      date: issue.date,
    })),
    ...guides.map((g) => ({
      title: pick(g.title),
      link: `${SITE_URL}/${L}/guides/${g.slug}/`,
      description: pick(g.summary),
      date: g.publishedAt,
    })),
    ...topDevices.slice(0, 8).map((d) => ({
      title: `${d.name} — Local AI Compatibility`,
      link: `${SITE_URL}/${L}/device/${d.slug}/`,
      description: pick(d.architectureTip),
    })),
  ];
  buildLangFeed(L, cfg.title, cfg.desc, langItems);
}
