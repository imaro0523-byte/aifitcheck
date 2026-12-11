#!/usr/bin/env node
/**
 * AISpecLab — Daily AI News & Real-User Community Briefing Auto-Collector
 *
 * Collects live public AI headlines, researcher posts & developer discussions daily from:
 *   1. Latent Space [AINews] RSS (매일 AI X/Twitter 전문가·연구자·디스코드 핵심 종합)
 *   2. AI Expert Direct Feeds (Simon Willison Atom, Ethan Mollick Bluesky 공식 RSS, Nathan Lambert Interconnects)
 *   3. Official Primary AI Labs (Hugging Face Blog, Google DeepMind Blog, OpenAI News)
 *   4. X & Threads Viral AI Buzz RSS (Google News Global & Korea X/Threads/AI 뉴스) + AI타임스 Korea RSS
 *   5. GeekNews Atom RSS (국내 개발자 실사용 반응) & Hacker News Algolia AI API
 *   6. Hugging Face Daily Papers API, YouTube JoCoding & Reddit r/LocalLLaMA (graceful optional)
 *
 * Synthesizes a 100% ORIGINAL, copyright-safe structured daily newsletter issue
 * (never copying transcripts or articles verbatim) via Gemini API (if GEMINI_API_KEY is set)
 * with a deterministic zero-key fallback, validates against `DailyNewsIssue`, prepends to
 * `src/data/news.json`, and writes `daily-news-report.md` for GitHub Actions PR creation.
 *
 * Usage:
 *   node scripts/sync-daily-ai-news.mjs
 *   node scripts/sync-daily-ai-news.mjs --dry-run
 *   node scripts/sync-daily-ai-news.mjs --force
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NEWS_PATH = path.resolve(ROOT, 'src/data/news.json');
const TRENDS_PATH = path.resolve(ROOT, 'src/data/trends.json');
const DEVICES_PATH = path.resolve(ROOT, 'src/data/devices.json');
const MODELS_PATH = path.resolve(ROOT, 'src/data/local-models.json');
const REPORT_PATH = path.resolve(ROOT, 'daily-news-report.md');

const UA = 'AISpecLabDailyNewsBot/1.0 (+https://aispeclab.com)';
const VALID_CATEGORIES = new Set([
  'local-ai',
  'cloud-ai',
  'hardware',
  'coding-agent',
  'community-pulse',
]);
const JOCODING_CHANNEL_ID = 'UCQNE2JmbasNYbjGAcuBiRRg';
const MAX_STORED_ISSUES = 180;

const ARGS = new Set(process.argv.slice(2));
const DRY_RUN = ARGS.has('--dry-run');
const FORCE = ARGS.has('--force');
const TRENDS_ONLY = ARGS.has('--trends-only');

/* --------------------------------------------------------------------------
   Load local gitignored .env files (when running locally outside GitHub Actions)
   -------------------------------------------------------------------------- */
function loadLocalEnv() {
  for (const fname of ['.env.shorts.local', '.env.local', '.env']) {
    const p = path.resolve(ROOT, fname);
    if (!fs.existsSync(p)) continue;
    for (const raw of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#') || !line.includes('=')) continue;
      const idx = line.indexOf('=');
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (k && v && !process.env[k]) {
        process.env[k] = v;
      }
    }
  }
}

loadLocalEnv();

function getKstDateString() {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWithTimeout(url, headers = {}, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, ...headers },
      signal: ctrl.signal,
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch (err) {
    return { ok: false, status: 0, text: '', error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(str) {
  return decodeXmlEntities(String(str || '').replace(/<[^>]+>/g, ' '));
}

function isRecentDate(publishedStr, maxDays = 5) {
  if (!publishedStr) return true;
  const ts = Date.parse(publishedStr);
  if (Number.isNaN(ts)) return true;
  return Date.now() - ts <= maxDays * 24 * 60 * 60 * 1000;
}

function parseRssOrAtom(xml, limit = 8, { fallbackDescriptionTitle = false, maxAgeDays = 7 } = {}) {
  const items = [];
  const blocks = [...xml.matchAll(/<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi)];
  for (const m of blocks) {
    const block = m[1];
    const titleM = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descM = block.match(/<(?:description|summary)[^>]*>([\s\S]*?)<\/(?:description|summary)>/i);
    const linkAttrM = block.match(/<link[^>]*href=['"]([^'"]+)['"]/i);
    const linkTagM = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const pubM = block.match(/<(?:pubDate|published|updated)[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated)>/i);
    let title = decodeXmlEntities(titleM?.[1] || '');
    if (!title && fallbackDescriptionTitle && descM?.[1]) {
      title = stripHtml(descM[1]).slice(0, 140);
    }
    const url = decodeXmlEntities(linkAttrM?.[1] || linkTagM?.[1] || '');
    const published = decodeXmlEntities(pubM?.[1] || '');
    if (title && url.startsWith('http') && isRecentDate(published, maxAgeDays)) {
      items.push({ title, url, published });
    }
    if (items.length >= limit) break;
  }
  return items;
}

/** Round-robin balance across sources so X experts, official labs, and Korean/global communities all appear fairly. */
function balanceCollected(items, maxTotal = 32) {
  const bySource = new Map();
  for (const it of items) {
    const key = it.bucket || it.source;
    if (!bySource.has(key)) bySource.set(key, []);
    bySource.get(key).push(it);
  }
  const queues = [...bySource.values()];
  const out = [];
  const seenUrls = new Set();
  let progressed = true;
  while (out.length < maxTotal && progressed) {
    progressed = false;
    for (const q of queues) {
      while (q.length > 0) {
        const next = q.shift();
        if (seenUrls.has(next.url)) continue;
        seenUrls.add(next.url);
        out.push(next);
        progressed = true;
        break;
      }
      if (out.length >= maxTotal) break;
    }
  }
  return out;
}

const AI_KEYWORD_RE =
  /\b(ai|llm|gpt|claude|gemini|deepseek|qwen|llama|mistral|kimi|flux|veo|wan|solar|ergo|ollama|vram|gpu|rtx|nvidia|agent|coding|copilot|openrouter|huggingface|hugging face|whisper|local ai|open-weight|로컬|인공지능|클로드|제미나이|오픈ai|솔라|에르고|에이전트|모델|코딩)\b/i;

/* --------------------------------------------------------------------------
   Live Public Feed Collectors
   -------------------------------------------------------------------------- */
async function collectAllFeeds() {
  const collected = [];
  const sourcesTracked = [];

  // 1. Google News Korea AI RSS
  {
    const url =
      'https://news.google.com/rss/search?q=AI+모델+OR+클로드+OR+제미나이+OR+로컬AI+OR+오픈AI+when:2d&hl=ko&gl=KR&ceid=KR:ko';
    const r = await fetchWithTimeout(url);
    if (r.ok) {
      const items = parseRssOrAtom(r.text, 8);
      if (items.length > 0) {
        sourcesTracked.push('Google News Korea AI');
        for (const it of items) {
          collected.push({ source: 'Google News Korea AI', lang: 'ko', ...it });
        }
      }
    }
  }

  // 2. Google News Global Local/Open-Weight AI RSS
  {
    const url =
      'https://news.google.com/rss/search?q=%22r/LocalLLaMA%22+OR+%22local+LLM%22+OR+%22open-weight%22+OR+%22Claude%22+OR+%22Gemini%22+when:2d&hl=en-US&gl=US&ceid=US:en';
    const r = await fetchWithTimeout(url);
    if (r.ok) {
      const items = parseRssOrAtom(r.text, 8);
      if (items.length > 0) {
        sourcesTracked.push('Google News Global AI');
        for (const it of items) {
          collected.push({ source: 'Google News Global AI', lang: 'en', ...it });
        }
      }
    }
  }

  // 3. GeekNews Korea Atom RSS (AI-filtered)
  {
    const r = await fetchWithTimeout('https://news.hada.io/rss/news');
    if (r.ok) {
      const items = parseRssOrAtom(r.text, 25).filter((it) => AI_KEYWORD_RE.test(it.title));
      if (items.length > 0) {
        sourcesTracked.push('GeekNews (news.hada.io)');
        for (const it of items.slice(0, 6)) {
          collected.push({ source: 'GeekNews', lang: 'ko', ...it });
        }
      }
    }
  }

  // 4. Hacker News Algolia AI API
  {
    const sinceTs = Math.floor(Date.now() / 1000) - 48 * 3600;
    const url = `https://hn.algolia.com/api/v1/search_by_date?tags=story&query=AI&numericFilters=points>40,created_at_i>${sinceTs}&hitsPerPage=8`;
    const r = await fetchWithTimeout(url);
    if (r.ok) {
      try {
        const data = JSON.parse(r.text);
        const hits = (data.hits || []).filter((h) => h.title);
        if (hits.length > 0) {
          sourcesTracked.push('Hacker News AI');
          for (const h of hits.slice(0, 6)) {
            collected.push({
              source: `Hacker News (${h.points} pts, ${h.num_comments} comments)`,
              lang: 'en',
              title: h.title,
              url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
              published: h.created_at || '',
            });
          }
        }
      } catch {
        // Ignore parse failure
      }
    }
  }

  // 5. Hugging Face Daily Papers & Trending Models
  {
    const r = await fetchWithTimeout('https://huggingface.co/api/daily_papers');
    if (r.ok) {
      try {
        const arr = JSON.parse(r.text);
        if (Array.isArray(arr) && arr.length > 0) {
          sourcesTracked.push('Hugging Face Daily Papers');
          for (const p of arr.slice(0, 4)) {
            if (p.title && p.paper?.id) {
              collected.push({
                source: `Hugging Face Paper (${p.paper?.upvotes ?? 0} upvotes)`,
                lang: 'en',
                title: p.title,
                url: `https://huggingface.co/papers/${p.paper.id}`,
                published: p.publishedAt || '',
              });
            }
          }
        }
      } catch {
        // Ignore
      }
    }
  }

  // 6. Optional YouTube JoCoding RSS + Reddit r/LocalLLaMA (graceful non-fatal)
  {
    const yt = await fetchWithTimeout(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${JOCODING_CHANNEL_ID}`,
      { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    );
    if (yt.ok) {
      const items = parseRssOrAtom(yt.text, 5).filter((it) => AI_KEYWORD_RE.test(it.title));
      if (items.length > 0) {
        sourcesTracked.push('YouTube JoCoding AI News');
        for (const it of items.slice(0, 3)) {
          collected.push({ source: 'JoCoding YouTube RSS', lang: 'ko', ...it });
        }
      }
    }
  }

  {
    const rd = await fetchWithTimeout('https://www.reddit.com/r/LocalLLaMA/hot.json?limit=8');
    if (rd.ok) {
      try {
        const j = JSON.parse(rd.text);
        const posts = (j.data?.children || [])
          .map((c) => c.data)
          .filter((d) => d && !d.stickied && d.title);
        if (posts.length > 0) {
          sourcesTracked.push('Reddit r/LocalLLaMA');
          for (const d of posts.slice(0, 4)) {
            collected.push({
              source: `Reddit r/LocalLLaMA (${d.score} upvotes, ${d.num_comments} comments)`,
              lang: 'en',
              title: d.title,
              url: `https://www.reddit.com${d.permalink}`,
              published: '',
            });
          }
        }
      } catch {
        // Ignore
      }
    }
  }

  // 7. Latent Space [AINews] — Daily AI X (Twitter) & Discord Expert Digest (swyx)
  {
    const r = await fetchWithTimeout('https://www.latent.space/feed');
    if (r.ok) {
      const items = parseRssOrAtom(r.text, 4, { maxAgeDays: 5 });
      if (items.length > 0) {
        sourcesTracked.push('Latent Space [AINews] (X AI Experts)');
        for (const it of items) {
          collected.push({ source: 'Latent Space [AINews] (X/Twitter AI Experts)', bucket: 'x-experts', lang: 'en', ...it });
        }
      }
    }
  }

  // 8. Top AI Expert Direct Official Feeds (Simon Willison Atom, Ethan Mollick Bluesky RSS, Nathan Lambert Interconnects)
  {
    const expertFeeds = [
      {
        name: 'Simon Willison (AI Builder)',
        bucket: 'expert-simon',
        url: 'https://simonwillison.net/atom/everything/',
        fallbackDescriptionTitle: false,
        maxAgeDays: 4,
        filterAi: true,
      },
      {
        name: 'Ethan Mollick (Bluesky / X Expert)',
        bucket: 'expert-mollick',
        url: 'https://bsky.app/profile/emollick.bsky.social/rss',
        fallbackDescriptionTitle: true,
        maxAgeDays: 4,
        filterAi: false,
      },
      {
        name: 'Nathan Lambert (Interconnects Open AI)',
        bucket: 'expert-lambert',
        url: 'https://www.interconnects.ai/feed',
        fallbackDescriptionTitle: false,
        maxAgeDays: 7,
        filterAi: false,
      },
    ];
    for (const ef of expertFeeds) {
      const r = await fetchWithTimeout(ef.url);
      if (!r.ok) continue;
      let items = parseRssOrAtom(r.text, 6, {
        fallbackDescriptionTitle: ef.fallbackDescriptionTitle,
        maxAgeDays: ef.maxAgeDays,
      });
      if (ef.filterAi) items = items.filter((it) => AI_KEYWORD_RE.test(it.title));
      if (items.length > 0) {
        sourcesTracked.push(ef.name);
        for (const it of items.slice(0, 3)) {
          collected.push({ source: ef.name, bucket: ef.bucket, lang: 'en', ...it });
        }
      }
    }
  }

  // 9. Official Primary AI Labs (Hugging Face Blog, Google DeepMind Blog, OpenAI News)
  {
    const labFeeds = [
      { name: 'Hugging Face Official Blog', bucket: 'lab-hf', url: 'https://huggingface.co/blog/feed.xml', maxAgeDays: 5 },
      { name: 'Google DeepMind Blog', bucket: 'lab-deepmind', url: 'https://deepmind.google/blog/rss.xml', maxAgeDays: 7 },
      { name: 'OpenAI Official News', bucket: 'lab-openai', url: 'https://openai.com/news/rss.xml', maxAgeDays: 5 },
    ];
    for (const lf of labFeeds) {
      const r = await fetchWithTimeout(lf.url);
      if (!r.ok) continue;
      const items = parseRssOrAtom(r.text, 3, { maxAgeDays: lf.maxAgeDays });
      if (items.length > 0) {
        sourcesTracked.push(lf.name);
        for (const it of items) {
          collected.push({ source: lf.name, bucket: lf.bucket, lang: 'en', ...it });
        }
      }
    }
  }

  // 10. X & Threads Viral AI Buzz (Google News Global) + AI Times Korea RSS
  {
    const xThreadsUrl =
      'https://news.google.com/rss/search?q=(%22on+X%22+OR+%22posted+on+X%22+OR+%22Threads%22)+(Claude+OR+Gemini+OR+OpenAI+OR+DeepSeek+OR+%22local+AI%22+OR+Anthropic)+when:3d&hl=en-US&gl=US&ceid=US:en';
    const r = await fetchWithTimeout(xThreadsUrl);
    if (r.ok) {
      const items = parseRssOrAtom(r.text, 4, { maxAgeDays: 4 });
      if (items.length > 0) {
        sourcesTracked.push('X & Threads AI Buzz (Global)');
        for (const it of items) {
          collected.push({ source: 'X & Threads AI Buzz', bucket: 'x-threads-buzz', lang: 'en', ...it });
        }
      }
    }
  }

  {
    const r = await fetchWithTimeout('https://www.aitimes.com/rss/allArticle.xml');
    if (r.ok) {
      const items = parseRssOrAtom(r.text, 6, { maxAgeDays: 3 });
      if (items.length > 0) {
        sourcesTracked.push('AI타임스 (Korea AI)');
        for (const it of items.slice(0, 4)) {
          collected.push({ source: 'AI타임스', bucket: 'aitimes-ko', lang: 'ko', ...it });
        }
      }
    }
  }

  return { collected: balanceCollected(collected, 32), sourcesTracked: Array.from(new Set(sourcesTracked)) };
}

/* --------------------------------------------------------------------------
   Copyright-Safe Original Editorial Synthesis via Gemini API
   -------------------------------------------------------------------------- */
async function synthesizeWithGemini({ dateStr, issueNumber, collected, sourcesTracked, deviceSlugs, modelSlugs }) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || !apiKey.isascii?.() && /[^\x00-\x7F]/.test(apiKey)) {
    return null;
  }

  const model = (process.env.NEWS_GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const feedSummary = collected
    .slice(0, 32)
    .map((it, idx) => `${idx + 1}. [${it.source}] ${it.title} | URL: ${it.url}`)
    .join('\n');

  const prompt = `You are the lead editor of AISpecLab (a privacy-first Local AI & Cloud AI hardware compatibility platform).
Write Issue #${issueNumber} (${dateStr}) of our Daily AI Briefing newsletter based ONLY on the real headlines collected today below.

STRICT COPYRIGHT & QUALITY RULES:
- Write 100% ORIGINAL, fresh editorial prose in Korean (ko), English (en), Japanese (ja), and Spanish (es).
- In Korean text, keep standard official brand spellings: "OpenAI" (or "오픈AI", NEVER "오프나이"/"오픈아이"), "Claude" ("클로드"), "Gemini" ("제미나이"), "Anthropic" ("앤트로픽"), "DeepSeek" ("딥시크"), "Hugging Face" ("허깅페이스").
- NEVER copy-paste or translate any source article or YouTube script verbatim.
- Pick the 3 to 4 most practical, high-impact stories from today's feed (prioritize official AI lab launches, X/Bluesky AI expert takes, Local AI & Open-Weight models, GPU/Mac/Phone hardware, Coding Agents, and Cloud AI value).
- For every story, include:
  1) summary: concise factual overview (2-3 sentences),
  2) communityReaction: realistic summary of how AI experts (X/Bluesky/researchers) and Reddit/GeekNews/Hacker News developers react (pros & skepticism),
  3) hardwareTakeaway: actionable advice for consumer PC (8-24GB GPU), Apple Silicon Mac, smartphone, or $0 free cloud users!
- sourceUrl MUST be one of the exact HTTPS URLs from today's feed (or a verified official domain like https://huggingface.co/papers or https://news.ycombinator.com/). NEVER invent fake URLs.
- relatedDeviceSlug (optional) MUST be chosen ONLY from: ${deviceSlugs.slice(0, 25).join(', ')}
- relatedModelSlug (optional) MUST be chosen ONLY from: ${modelSlugs.slice(0, 25).join(', ')}
- category MUST be one of: "local-ai", "cloud-ai", "hardware", "coding-agent", "community-pulse".

TODAY'S COLLECTED PUBLIC HEADLINES (${dateStr}):
${feedSummary}

Return ONLY valid raw JSON (no markdown code fences) matching this exact TypeScript shape:
{
  "slug": "${dateStr}-daily-ai-briefing",
  "issueNumber": ${issueNumber},
  "date": "${dateStr}",
  "badge": { "en": "Issue #${issueNumber} · ${dateStr}", "ko": "제${issueNumber}호 · ${dateStr} 데일리 브리핑", "ja": "第${issueNumber}号 · ${dateStr}", "es": "Edición #${issueNumber} · ${dateStr}" },
  "title": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
  "subtitle": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
  "tldr": { "en": ["...", "...", "..."], "ko": ["...", "...", "..."], "ja": ["...", "...", "..."], "es": ["...", "...", "..."] },
  "stories": [
    {
      "id": "url-safe-id",
      "category": "local-ai",
      "headline": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
      "summary": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
      "communityReaction": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
      "hardwareTakeaway": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
      "sourceName": "...",
      "sourceUrl": "https://...",
      "relatedModelSlug": "optional-valid-slug",
      "relatedDeviceSlug": "optional-valid-slug"
    }
  ],
  "communityPulse": {
    "hotDebate": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
    "praised": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
    "criticized": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
    "bottomLine": { "en": "...", "ko": "...", "ja": "...", "es": "..." }
  },
  "shortsIdea": { "en": "...", "ko": "...", "ja": "...", "es": "..." },
  "sourcesTracked": ${JSON.stringify(sourcesTracked)},
  "readingTimeMin": 5
}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.35,
        },
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      console.warn(`[daily-news] Gemini HTTP ${res.status}: ${errBody.slice(0, 200)}`);
      return null;
    }
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/^```json\s*|\s*```$/g, '').trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.warn(`[daily-news] Gemini synthesis failed (${err.message}); using deterministic fallback.`);
    return null;
  }
}

/* --------------------------------------------------------------------------
   Deterministic Zero-Key Fallback Builder
   -------------------------------------------------------------------------- */
function buildFallbackIssue({ dateStr, issueNumber, collected, sourcesTracked }) {
  const picked = collected.slice(0, 3);
  const stories = picked.map((item, idx) => ({
    id: `story-${dateStr}-${idx + 1}`,
    category: idx === 0 ? 'local-ai' : idx === 1 ? 'cloud-ai' : 'hardware',
    headline: {
      en: item.title,
      ko: item.title,
      ja: item.title,
      es: item.title,
    },
    summary: {
      en: `Tracked today via ${item.source}. This topic drew strong attention across developer and AI hardware communities.`,
      ko: `오늘 ${item.source}에서 주목받은 핵심 AI 이슈입니다. 원문 링크에서 상세 발표 내용과 토론을 확인할 수 있습니다.`,
      ja: `本日 ${item.source} で話題となったAIトピックです。詳細は元ソースをご確認ください。`,
      es: `Destacado hoy en ${item.source} dentro de la comunidad de IA y hardware.`,
    },
    communityReaction: {
      en: 'Developers are actively debating real-world speed, pricing, and practical benefits over marketing benchmarks.',
      ko: '개발자와 실사용자들은 단순 벤치마크 수치보다 실제 체감 속도·비용 절감·로컬 실행 가능 여부에 초점을 맞춰 토론하고 있습니다.',
      ja: '実ユーザーはベンチマークよりも実速度やコスト面の実用性を重視して議論しています。',
      es: 'La comunidad debate la velocidad real y el ahorro frente a los benchmarks teóricos.',
    },
    hardwareTakeaway: {
      en: 'Check your own GPU/Mac/Phone usable memory in AISpecLab before downloading large weights or paying for new subscriptions.',
      ko: '새 모델 설치나 유료 구독 전에 AISpecLab에서 내 PC·맥북·스마트폰의 안전 가용 메모리를 먼저 3초 진단해 보세요.',
      ja: '導入や課金の前に、AISpecLabで自分のPC・Macの実効メモリを3秒チェックしましょう。',
      es: 'Verifica tu memoria útil en AISpecLab antes de descargar modelos pesados o pagar suscripciones.',
    },
    sourceName: item.source,
    sourceUrl: item.url,
  }));

  return {
    slug: `${dateStr}-daily-ai-briefing`,
    issueNumber,
    date: dateStr,
    badge: {
      en: `Issue #${issueNumber} · ${dateStr}`,
      ko: `제${issueNumber}호 · ${dateStr} 데일리 브리핑`,
      ja: `第${issueNumber}号 · ${dateStr}`,
      es: `Edición #${issueNumber} · ${dateStr}`,
    },
    title: {
      en: `Daily AI Digest (${dateStr}): Top Local AI, Cloud AI & Developer Community Highlights`,
      ko: `AI 데일리 브리핑 (${dateStr}): 오늘의 로컬·클라우드 AI 핵심 뉴스 & 커뮤니티 화제`,
      ja: `AIデイリーブリーフィング（${dateStr}）：注目AIニュース＆開発者コミュニティまとめ`,
      es: `Boletín Diario de IA (${dateStr}): noticias clave y pulso de la comunidad`,
    },
    subtitle: {
      en: `Automated daily synthesis from ${sourcesTracked.join(', ')}.`,
      ko: `${sourcesTracked.join(' · ')}에서 수집한 오늘의 핵심 AI 소식과 하드웨어 관점 정리입니다.`,
      ja: `${sourcesTracked.join('・')}から収集した本日のAI注目トピックまとめ。`,
      es: `Resumen diario automatizado de ${sourcesTracked.join(', ')}.`,
    },
    tldr: {
      en: stories.map((s) => s.headline.en),
      ko: stories.map((s) => s.headline.ko),
      ja: stories.map((s) => s.headline.ja),
      es: stories.map((s) => s.headline.es),
    },
    stories,
    communityPulse: {
      hotDebate: {
        en: 'Balancing local open-weight privacy with fast cloud frontier convenience.',
        ko: '로컬 오픈웨이트 AI의 프라이버시·무료 장점과 클라우드 프론티어 모델의 편의성을 어떻게 조합할 것인가.',
        ja: 'ローカルAIのプライバシーとクラウドAIの利便性の最適なバランス。',
        es: 'Cómo equilibrar la privacidad de la IA local con la potencia en la nube.',
      },
      praised: {
        en: 'Rapid progress in efficient open-weight and single-GPU friendly models.',
        ko: '개인 PC·단일 GPU에서도 돌릴 수 있는 경량·고효율 모델의 빠른 발전.',
        ja: '個人PC・単一GPUで動く高効率モデルの急速な進化。',
        es: 'El rápido avance de modelos abiertos eficientes para GPUs domésticas.',
      },
      criticized: {
        en: 'Subscription fatigue and misleading marketing benchmarks.',
        ko: '다중 유료 구독 피로감과 실사용과 괴리가 큰 과장된 벤치마크 마케팅.',
        ja: '複数サブスクへの疲れと実測とかけ離れた宣伝ベンチマーク。',
        es: 'Fatiga por múltiples suscripciones y benchmarks poco realistas.',
      },
      bottomLine: {
        en: 'Stay hybrid: run local 7B–14B models for private daily work and pair with $0 free cloud combos.',
        ko: '기밀·일상 요약은 내 PC 로컬 AI로, 무거운 최신 작업은 0원 무료 클라우드 조합으로 해결하는 하이브리드가 정석입니다.',
        ja: '機密作業はローカルAI、重い処理は無料クラウドのハイブリッド運用が最適です。',
        es: 'Usa un enfoque híbrido: IA local para privacidad y capas gratuitas en la nube para tareas pesadas.',
      },
    },
    shortsIdea: {
      en: `Today in AI (${dateStr}): ${stories[0]?.headline.en || 'Top Local AI News'}`,
      ko: `오늘의 AI 핵심 이슈 (${dateStr}): ${stories[0]?.headline.ko || '로컬 AI 최신 동향'}`,
      ja: `今日のAIニュース（${dateStr}）`,
      es: `Noticias de IA hoy (${dateStr})`,
    },
    sourcesTracked,
    readingTimeMin: 4,
  };
}

/* --------------------------------------------------------------------------
   Strict Schema Validation & Sanitization
   -------------------------------------------------------------------------- */
function validateAndSanitizeIssue(issue, validDeviceSlugs, validModelSlugs) {
  const errors = [];
  if (!issue || typeof issue !== 'object') return ['Issue must be an object'];
  if (!/^\d{4}-\d{2}-\d{2}-daily-ai-briefing$/.test(issue.slug || '')) {
    errors.push(`Invalid slug: ${issue.slug}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(issue.date || '')) {
    errors.push(`Invalid date: ${issue.date}`);
  }
  if (!issue.title?.en || !issue.title?.ko) errors.push('Missing title.en or title.ko');
  if (!issue.subtitle?.en || !issue.subtitle?.ko) errors.push('Missing subtitle.en or subtitle.ko');
  if (!Array.isArray(issue.tldr?.en) || issue.tldr.en.length < 2) errors.push('tldr.en must have >=2 items');
  if (!Array.isArray(issue.tldr?.ko) || issue.tldr.ko.length < 2) errors.push('tldr.ko must have >=2 items');
  if (!Array.isArray(issue.stories) || issue.stories.length < 2) {
    errors.push('stories must contain >=2 entries');
  } else {
    for (const s of issue.stories) {
      if (!VALID_CATEGORIES.has(s.category)) {
        s.category = 'community-pulse';
      }
      if (!s.headline?.en || !s.headline?.ko) errors.push(`Story ${s.id} missing headline`);
      if (!s.summary?.en || !s.summary?.ko) errors.push(`Story ${s.id} missing summary`);
      if (!s.communityReaction?.en || !s.communityReaction?.ko) {
        errors.push(`Story ${s.id} missing communityReaction`);
      }
      if (!s.hardwareTakeaway?.en || !s.hardwareTakeaway?.ko) {
        errors.push(`Story ${s.id} missing hardwareTakeaway`);
      }
      if (typeof s.sourceUrl !== 'string' || !s.sourceUrl.startsWith('https://')) {
        s.sourceUrl = 'https://huggingface.co/papers';
      }
      if (s.relatedDeviceSlug && !validDeviceSlugs.has(s.relatedDeviceSlug)) {
        delete s.relatedDeviceSlug;
      }
      if (s.relatedModelSlug && !validModelSlugs.has(s.relatedModelSlug)) {
        delete s.relatedModelSlug;
      }
    }
  }
  if (!issue.communityPulse?.hotDebate?.ko || !issue.communityPulse?.bottomLine?.ko) {
    errors.push('Missing communityPulse fields');
  }
  return errors;
}

/* --------------------------------------------------------------------------
   Daily Live Trends Pulse Sync (`src/data/trends.json` -> livePulse)
   -------------------------------------------------------------------------- */
function splitNewsTitleAndSource(rawTitle, fallbackSource) {
  const idx = rawTitle.lastIndexOf(' - ');
  if (idx > 12 && idx < rawTitle.length - 3) {
    return {
      title: rawTitle.slice(0, idx).trim(),
      source: rawTitle.slice(idx + 3).trim() || fallbackSource,
    };
  }
  return { title: rawTitle.trim(), source: fallbackSource };
}

function toIsoDate(dateText, fallbackDate) {
  const ts = Date.parse(dateText || '');
  if (Number.isNaN(ts)) return fallbackDate;
  return new Date(ts + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function syncTrendsLivePulse(dateStr) {
  if (!fs.existsSync(TRENDS_PATH)) return 0;
  const trendsCatalog = JSON.parse(fs.readFileSync(TRENDS_PATH, 'utf8'));

  const feeds = [
    {
      category: 'vibe-coding-games',
      lang: 'ko',
      fallbackSource: 'Google News KR',
      url: 'https://news.google.com/rss/search?q=%22%EB%B0%94%EC%9D%B4%EB%B8%8C+%EC%BD%94%EB%94%A9%22+OR+%22AI+%EA%B2%8C%EC%9E%84+%EB%A7%8C%EB%93%A4%EA%B8%B0%22+OR+%22AI+%EA%B2%8C%EC%9E%84+%EA%B0%9C%EB%B0%9C%22&hl=ko&gl=KR&ceid=KR:ko',
    },
    {
      category: 'ai-side-hustle',
      lang: 'ko',
      fallbackSource: 'Google News KR',
      url: 'https://news.google.com/rss/search?q=%22AI+%EB%B6%80%EC%97%85%22+OR+%22AI+%EC%9C%A0%ED%8A%9C%EB%B8%8C+%EC%9E%90%EB%8F%99%ED%99%94%22+OR+%221%EC%9D%B8+AI+%EC%88%98%EC%9D%B5%22&hl=ko&gl=KR&ceid=KR:ko',
    },
    {
      category: 'free-courses',
      lang: 'ko',
      fallbackSource: 'Google News KR',
      url: 'https://news.google.com/rss/search?q=%22AI+%EB%AC%B4%EB%A3%8C+%EA%B0%95%EC%9D%98%22+OR+%22AI+%EA%B5%90%EC%9C%A1+%EB%AC%B4%EB%A3%8C%22&hl=ko&gl=KR&ceid=KR:ko',
    },
    {
      category: 'ai-tips',
      lang: 'ko',
      fallbackSource: 'Google News KR',
      url: 'https://news.google.com/rss/search?q=%22AI+%ED%99%9C%EC%9A%A9+%ED%8C%81%22+OR+%22%ED%94%84%EB%A1%AC%ED%94%84%ED%8A%B8+%ED%99%9C%EC%9A%A9%EB%B2%95%22+OR+%22%EB%A7%A5%EB%AF%B8%EB%8B%88+%EB%A1%9C%EC%BB%AC+AI%22&hl=ko&gl=KR&ceid=KR:ko',
    },
    {
      category: 'vibe-coding-games',
      lang: 'en',
      fallbackSource: 'Google News Global',
      url: 'https://news.google.com/rss/search?q=%22vibe+coding%22+game+OR+%22AI+game+development%22&hl=en-US&gl=US&ceid=US:en',
    },
    {
      category: 'ai-side-hustle',
      lang: 'en',
      fallbackSource: 'Google News Global',
      url: 'https://news.google.com/rss/search?q=%22AI+side+hustle%22+OR+%22solo+developer+AI+workflow%22&hl=en-US&gl=US&ceid=US:en',
    },
    {
      category: 'free-courses',
      lang: 'en',
      fallbackSource: 'Google News Global',
      url: 'https://news.google.com/rss/search?q=%22free+AI+course%22+OR+%22DeepLearning.AI%22+course&hl=en-US&gl=US&ceid=US:en',
    },
    {
      category: 'ai-tips',
      lang: 'en',
      fallbackSource: 'Google News Global',
      url: 'https://news.google.com/rss/search?q=%22DGX+Spark%22+OR+%22Mac+mini+local+AI%22+OR+%22AI+productivity+tips%22&hl=en-US&gl=US&ceid=US:en',
    },
  ];

  const results = await Promise.all(feeds.map((f) => fetchWithTimeout(f.url, {}, 12000)));
  const seen = new Set();
  const keptTokens = [];
  const collected = [];

  const tokenize = (text) =>
    new Set(
      String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9가-힣\s]+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !['ai', 'the', 'for', 'and', 'with', 'how', 'your', '활용', '활용팁'].includes(w)),
    );

  const isTooSimilar = (tokens) => {
    for (const prev of keptTokens) {
      let overlap = 0;
      for (const t of tokens) {
        if (prev.has(t)) overlap += 1;
      }
      if (overlap >= 3) return true;
    }
    return false;
  };

  feeds.forEach((feed, idx) => {
    const res = results[idx];
    if (!res.ok) return;
    const items = parseRssOrAtom(res.text, 8, { maxAgeDays: 45 });
    let addedForFeed = 0;
    for (const it of items) {
      const { title, source } = splitNewsTitleAndSource(it.title, feed.fallbackSource);
      const norm = title.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '');
      const tokens = tokenize(title);
      if (norm.length < 8 || seen.has(norm) || isTooSimilar(tokens)) continue;
      seen.add(norm);
      keptTokens.push(tokens);
      collected.push({
        id: `pulse-${feed.lang}-${feed.category}-${collected.length + 1}`,
        category: feed.category,
        lang: feed.lang,
        title,
        source,
        url: it.url,
        publishedAt: toIsoDate(it.published, dateStr),
      });
      addedForFeed += 1;
      if (addedForFeed >= 3) break;
    }
  });

  if (collected.length === 0) {
    console.warn('[daily-trends] No live trend items fetched; keeping existing livePulse.');
    return 0;
  }

  collected.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const trimmed = collected.slice(0, 18);

  if (DRY_RUN) {
    console.log(`[daily-trends] --dry-run: fetched ${trimmed.length} live trend pulse items.`);
    return trimmed.length;
  }

  trendsCatalog.lastSynced = dateStr;
  trendsCatalog.livePulse = trimmed;
  fs.writeFileSync(TRENDS_PATH, JSON.stringify(trendsCatalog, null, 2) + '\n', 'utf8');
  console.log(`[daily-trends] Updated ${TRENDS_PATH} with ${trimmed.length} live trend pulse items.`);
  return trimmed.length;
}

/* --------------------------------------------------------------------------
   Main
   -------------------------------------------------------------------------- */
async function main() {
  const dateStr = getKstDateString();

  if (TRENDS_ONLY) {
    console.log(`[daily-trends] Refreshing AI Trends Live Pulse for ${dateStr}...`);
    await syncTrendsLivePulse(dateStr);
    return;
  }

  const catalog = JSON.parse(fs.readFileSync(NEWS_PATH, 'utf8'));
  const devices = JSON.parse(fs.readFileSync(DEVICES_PATH, 'utf8'));
  const models = JSON.parse(fs.readFileSync(MODELS_PATH, 'utf8'));
  const validDeviceSlugs = new Set(devices.map((d) => d.slug));
  const validModelSlugs = new Set(models.map((m) => m.slug));

  const existingIdx = (catalog.issues || []).findIndex((i) => i.date === dateStr);
  if (existingIdx !== -1 && !FORCE && !DRY_RUN) {
    console.log(`[daily-news] Issue for ${dateStr} already exists (${catalog.issues[existingIdx].slug}). Skipping.`);
    return;
  }

  console.log(`[daily-news] Collecting live AI news & community feeds for ${dateStr}...`);
  const { collected, sourcesTracked } = await collectAllFeeds();
  console.log(`[daily-news] Collected ${collected.length} raw items across ${sourcesTracked.length} live sources: ${sourcesTracked.join(', ')}`);

  if (collected.length < 3) {
    console.error('[daily-news] Too few feed items fetched (<3). Aborting cleanly without modifying news.json.');
    process.exit(1);
  }

  const maxNum = (catalog.issues || []).reduce((acc, it) => Math.max(acc, Number(it.issueNumber) || 0), 0);
  const nextIssueNumber = existingIdx !== -1 ? catalog.issues[existingIdx].issueNumber : maxNum + 1;

  let issue = await synthesizeWithGemini({
    dateStr,
    issueNumber: nextIssueNumber,
    collected,
    sourcesTracked,
    deviceSlugs: [...validDeviceSlugs],
    modelSlugs: [...validModelSlugs],
  });
  let mode = (process.env.NEWS_GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();

  if (!issue) {
    issue = buildFallbackIssue({ dateStr, issueNumber: nextIssueNumber, collected, sourcesTracked });
    mode = 'deterministic-fallback';
  }

  const validationErrors = validateAndSanitizeIssue(issue, validDeviceSlugs, validModelSlugs);
  if (validationErrors.length > 0) {
    console.warn(`[daily-news] Validation errors on ${mode}:`, validationErrors);
    issue = buildFallbackIssue({ dateStr, issueNumber: nextIssueNumber, collected, sourcesTracked });
    mode = 'deterministic-fallback-after-validation';
    const fallbackErrs = validateAndSanitizeIssue(issue, validDeviceSlugs, validModelSlugs);
    if (fallbackErrs.length > 0) {
      console.error('[daily-news] Fallback validation failed:', fallbackErrs);
      process.exit(1);
    }
  }

  console.log(`[daily-news] Generated Issue #${issue.issueNumber} (${mode}): ${issue.title.ko}`);

  if (DRY_RUN) {
    console.log('[daily-news] --dry-run enabled: skipping write to src/data/news.json.');
    console.log(JSON.stringify({ slug: issue.slug, titleKo: issue.title.ko, stories: issue.stories.length, sourcesTracked }, null, 2));
    return;
  }

  const remaining = (catalog.issues || []).filter((i) => i.date !== dateStr);
  catalog.lastSynced = dateStr;
  catalog.issues = [issue, ...remaining].slice(0, MAX_STORED_ISSUES);

  fs.writeFileSync(NEWS_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  await syncTrendsLivePulse(dateStr).catch((err) => {
    console.warn(`[daily-trends] Non-fatal sync error: ${err.message}`);
  });

  const reportLines = [
    `# Daily AI Briefing Sync Report (${dateStr})`,
    '',
    `- **Issue:** #${issue.issueNumber} (\`${issue.slug}\`)`,
    `- **Synthesis Mode:** \`${mode}\``,
    `- **Headline (KO):** ${issue.title.ko}`,
    `- **Headline (EN):** ${issue.title.en}`,
    `- **Stories Included:** ${issue.stories.length}`,
    `- **Live Sources Tracked:** ${sourcesTracked.join(', ')}`,
    `- **Suggested Shorts Hook:** ${issue.shortsIdea?.ko || ''}`,
    '',
    '## Included Stories',
    ...issue.stories.map((s, idx) => `${idx + 1}. **[${s.category}]** ${s.headline.ko} — _${s.sourceName}_`),
    '',
    '> Auto-validated against `DailyNewsIssue` TypeScript schema. Review and merge this PR to publish to Cloudflare Pages.',
  ];
  fs.writeFileSync(REPORT_PATH, reportLines.join('\n') + '\n', 'utf8');
  console.log(`[daily-news] Updated ${NEWS_PATH} (${catalog.issues.length} total issues) and wrote ${REPORT_PATH}`);
}

main().catch((err) => {
  console.error('[daily-news] Fatal error:', err);
  process.exit(1);
});
