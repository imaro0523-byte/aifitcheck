import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://aifitcheck.pages.dev'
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

const pubDate = new Date().toUTCString();

const items = [
  {
    title: 'AIFitCheck — Local & Cloud AI Hardware Compatibility Checker (EN)',
    link: `${SITE_URL}/en/`,
    description:
      '100% local browser WebGPU hardware check for Local AI models with realistic OS memory margins and Anti-Scam official download links.',
  },
  {
    title: 'AIFitCheck — 내 PC·맥북·스마트폰 로컬 AI 무료 진단 (KO)',
    link: `${SITE_URL}/ko/`,
    description:
      '서버 전송 0% 브라우저 로컬 진단! EXAONE 3.5, Qwen 2.5, DeepSeek, FLUX, Whisper 호환성과 무료 클라우드 AI 황금 조합을 확인하세요.',
  },
  {
    title: 'AIFitCheck — PC・Mac・スマホ ローカルAI無料診断 (JA)',
    link: `${SITE_URL}/ja/`,
    description:
      'ブラウザ内完結・データ送信ゼロで最適なローカルAIとクラウドAIを安全に診断します。',
  },
  {
    title: 'AIFitCheck — Test de IA Local y Guía Cloud AI (ES)',
    link: `${SITE_URL}/es/`,
    description:
      'Diagnóstico 100% local en tu navegador para descubrir qué modelos de IA corren en tu PC, Mac o smartphone.',
  },
  {
    title: '클라우드 AI 가이드 — 100% 무료 황금 조합 & 10초 학습 끄기',
    link: `${SITE_URL}/ko/cloud-ai/`,
    description:
      'ChatGPT 무료, Claude, Gemini, Perplexity, NotebookLM 무료 조합과 서비스별 AI 학습 거부(Opt-Out) 10초 설정 가이드.',
  },
  {
    title: 'Cloud AI Guide — Free Tier Golden Combo & 10-Second Privacy Opt-Out',
    link: `${SITE_URL}/en/cloud-ai/`,
    description:
      'Compare 100% Free Cloud AI tools, $20/mo Pro plans, Local vs Cloud matrix, and AI training opt-out steps.',
  },
];

// Include top 12 popular models (KO + EN) and top 10 popular devices (KO) for Naver/Daum/Google indexing
for (const model of models.slice(0, 12)) {
  items.push({
    title: `${model.name} 요구 사양 · VRAM 및 공식 안전 설치 가이드`,
    link: `${SITE_URL}/ko/model/${model.slug}/`,
    description: model.description.ko,
  });
  items.push({
    title: `${model.name} Requirements, VRAM & Safe Official Download`,
    link: `${SITE_URL}/en/model/${model.slug}/`,
    description: model.description.en,
  });
}

const topDevices = [...devices]
  .sort((a, b) => a.popularityRank - b.popularityRank)
  .slice(0, 10);

for (const device of topDevices) {
  items.push({
    title: `${device.name} 로컬 AI 호환성 및 추천 모델 진단`,
    link: `${SITE_URL}/ko/device/${device.slug}/`,
    description: device.architectureTip.ko,
  });
}

const xmlItems = items
  .map(
    (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <description>${escapeXml(item.description)}</description>
      <pubDate>${pubDate}</pubDate>
    </item>`
  )
  .join('\n');

const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>AIFitCheck — Local &amp; Cloud AI Compatibility</title>
    <link>${escapeXml(SITE_URL)}/</link>
    <description>Privacy-first 100% local browser Local AI hardware checker, Anti-Scam official download guides, and Cloud AI comparisons.</description>
    <language>ko</language>
    <lastBuildDate>${pubDate}</lastBuildDate>
    <atom:link href="${escapeXml(SITE_URL)}/rss.xml" rel="self" type="application/rss+xml" />
${xmlItems}
  </channel>
</rss>
`;

const outPath = path.resolve('public/rss.xml');
fs.writeFileSync(outPath, rssXml, 'utf8');
console.log(`Generated ${outPath} with ${items.length} items for ${SITE_URL}`);
