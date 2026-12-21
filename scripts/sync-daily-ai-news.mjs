#!/usr/bin/env node
/**
 * AISpecLab — Daily AI News & Real-User Community Briefing Auto-Collector
 *
 * Collects live public AI headlines, researcher posts & developer discussions daily from:
 *   1. Latent Space [AINews] RSS (매일 AI X/Twitter 전문가·연구자·디스코드 핵심 종합)
 *   2. AI Expert Direct Feeds (Simon Willison Atom, Ethan Mollick Bluesky 공식 RSS, Nathan Lambert Interconnects)
 *   3. Official Primary AI Labs (OpenAI, Anthropic, Google DeepMind, Alibaba Qwen, Meta AI, Hugging Face)
 *   4. Big-6 AI Labs Direct Real-Time APIs (Hugging Face Official Orgs + OpenRouter Frontier Launches)
 *   5. Big-6 X (Twitter) & Threads Breaking Launch Buzz (Global EN & Korea KO) + AI타임스 Korea RSS
 *   6. GeekNews Atom RSS, Hacker News Algolia AI API, Hugging Face Daily Papers, YouTube JoCoding & Reddit r/LocalLLaMA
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
const EVENING_REFRESH = ARGS.has('--evening-refresh');
const TRENDS_ONLY = ARGS.has('--trends-only');

const BIG6_HF_ORGS = [
  'meta-models',
  'meta-llama',
  'deepseek-ai',
  'Qwen',
  'google',
  'moonshotai',
  'mistralai',
];

const BIG6_OPENROUTER_PREFIXES = new Set([
  'openai',
  'anthropic',
  'google',
  'deepseek',
  'qwen',
  'meta',
  'meta-llama',
  'moonshotai',
  'x-ai',
  'mistralai',
]);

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
  /\b(ai|llm|gpt|claude|fable|astra|gemini|helium|carbon|neon|deepseek|qwen|meta|muse|glimmer|llama|mistral|kimi|flux|veo|wan|kling|seedance|solar|ergo|ollama|vram|gpu|rtx|nvidia|agent|coding|copilot|openrouter|huggingface|hugging face|whisper|local ai|open-weight|로컬|인공지능|클로드|제미나이|오픈ai|앤트로픽|딥시크|큐웬|메타|뮤즈|글리머|솔라|에르고|에이전트|모델|코딩)\b/i;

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

  // 9. Official Primary AI Labs (Hugging Face, Google DeepMind, OpenAI, Anthropic, Alibaba Qwen, Meta AI)
  {
    const labFeeds = [
      { name: 'Hugging Face Official Blog', bucket: 'lab-hf', url: 'https://huggingface.co/blog/feed.xml', maxAgeDays: 5 },
      { name: 'Google DeepMind Blog', bucket: 'lab-deepmind', url: 'https://deepmind.google/blog/rss.xml', maxAgeDays: 7 },
      { name: 'OpenAI Official News', bucket: 'lab-openai', url: 'https://openai.com/news/rss.xml', maxAgeDays: 5 },
      { name: 'Anthropic Official News', bucket: 'lab-anthropic', url: 'https://www.anthropic.com/news/rss.xml', maxAgeDays: 7 },
      { name: 'Alibaba Qwen Official Blog', bucket: 'lab-qwen', url: 'https://qwenlm.github.io/blog/index.xml', maxAgeDays: 10 },
      { name: 'Meta AI Engineering Blog', bucket: 'lab-meta', url: 'https://engineering.fb.com/category/ai-research/feed/', maxAgeDays: 7 },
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

  // 10. Big-6 AI Labs X (Twitter) & Breaking Release Radar (Global EN + Korea KO) + AI Times Korea RSS
  {
    const big6XEnUrl =
      'https://news.google.com/rss/search?q=(OpenAI+OR+Anthropic+OR+Claude+OR+%22Google+DeepMind%22+OR+Gemini+OR+DeepSeek+OR+%22Alibaba+Qwen%22+OR+%22Meta+AI%22+OR+%22Muse+Glimmer%22)+(release+OR+launch+OR+announces+OR+%22open-weight%22+OR+%22on+X%22+OR+%22posted+on+X%22)+when:2d&hl=en-US&gl=US&ceid=US:en';
    const r = await fetchWithTimeout(big6XEnUrl);
    if (r.ok) {
      const items = parseRssOrAtom(r.text, 6, { maxAgeDays: 3 });
      if (items.length > 0) {
        sourcesTracked.push('Big-6 AI Labs X & Launch Radar (Global)');
        for (const it of items) {
          collected.push({ source: 'Big-6 X & Launch Radar', bucket: 'big6-x-en', lang: 'en', ...it });
        }
      }
    }
  }

  {
    const big6XKoUrl =
      'https://news.google.com/rss/search?q=(%EC%98%A4%ED%94%88AI+OR+%EC%95%A4%ED%8A%B8%EB%A1%9C%ED%94%BD+OR+%ED%81%B4%EB%A1%9C%EB%93%9C+OR+%EC%A0%9C%EB%AF%B8%EB%82%98%EC%9D%B4+OR+%EB%94%A5%EC%8B%9C%ED%81%AC+OR+%ED%81%90%EC%9B%AC+OR+%EB%A9%94%ED%83%80+OR+%22%EB%AE%A4%EC%A6%88+%EA%B8%80%EB%A6%AC%EB%A8%B8%22)+(%EC%B6%9C%EC%8B%9C+OR+%EA%B3%B5%EA%B0%9C+OR+%EB%B0%9C%ED%91%9C+OR+%EC%98%A4%ED%94%88%EC%86%8C%EC%8A%A4+OR+X+OR+%ED%8A%B8%EC%9C%84%ED%84%B0)+when:2d&hl=ko&gl=KR&ceid=KR:ko';
    const r = await fetchWithTimeout(big6XKoUrl);
    if (r.ok) {
      const items = parseRssOrAtom(r.text, 5, { maxAgeDays: 3 });
      if (items.length > 0) {
        sourcesTracked.push('Big-6 AI Labs X & 신모델 속보 (Korea)');
        for (const it of items) {
          collected.push({ source: 'Big-6 신모델 속보 (KR)', bucket: 'big6-x-ko', lang: 'ko', ...it });
        }
      }
    }
  }

  // 11. Direct Big-6 Hugging Face Official Org Live Release Monitor (Zero-Key, Instant)
  const big6BreakingReleases = [];
  {
    const cutoffMs = Date.now() - 7 * 24 * 3600 * 1000;
    const orgResults = await Promise.all(
      BIG6_HF_ORGS.map(async (org) => {
        const r = await fetchWithTimeout(
          `https://huggingface.co/api/models?author=${encodeURIComponent(org)}&sort=lastModified&direction=-1&limit=4`,
          {},
          10000,
        );
        if (!r.ok) return [];
        try {
          const arr = JSON.parse(r.text);
          if (!Array.isArray(arr)) return [];
          return arr
            .filter((m) => {
              const ts = Date.parse(m.lastModified || '');
              return !Number.isNaN(ts) && ts >= cutoffMs && ((m.downloads || 0) >= 100 || (m.likes || 0) >= 10);
            })
            .slice(0, 2)
            .map((m) => ({
              org,
              id: m.id || m.modelId,
              downloads: m.downloads || 0,
              likes: m.likes || 0,
              lastModified: String(m.lastModified || '').slice(0, 10),
            }));
        } catch {
          return [];
        }
      }),
    );
    const hfFresh = orgResults.flat().sort((a, b) => (b.likes + b.downloads / 100) - (a.likes + a.downloads / 100));
    if (hfFresh.length > 0) {
      sourcesTracked.push('Big-6 Hugging Face Orgs (Live API)');
      for (const m of hfFresh.slice(0, 6)) {
        big6BreakingReleases.push(m.id);
        collected.push({
          source: `HF Official Org (${m.org})`,
          bucket: 'big6-hf-api',
          lang: 'en',
          title: `[New Open Model Release] ${m.id} (${m.downloads.toLocaleString('en-US')} downloads, ${m.likes} likes, updated ${m.lastModified})`,
          url: `https://huggingface.co/${m.id}`,
          published: m.lastModified,
        });
      }
    }
  }

  // 12. Direct OpenRouter Big-6 Frontier Model Launch Monitor (Zero-Key, Instant)
  {
    const r = await fetchWithTimeout('https://openrouter.ai/api/v1/models', {}, 12000);
    if (r.ok) {
      try {
        const j = JSON.parse(r.text);
        const list = Array.isArray(j?.data) ? j.data : [];
        const cutoffSec = Date.now() / 1000 - 7 * 86400;
        const seenBase = new Set();
        const freshOr = list
          .filter((m) => typeof m.created === 'number' && m.created >= cutoffSec)
          .filter((m) => BIG6_OPENROUTER_PREFIXES.has(String(m.id || '').split('/')[0]))
          .sort((a, b) => b.created - a.created)
          .filter((m) => {
            const base = String(m.id || '').split(':')[0];
            if (seenBase.has(base)) return false;
            seenBase.add(base);
            return true;
          })
          .slice(0, 6);
        if (freshOr.length > 0) {
          sourcesTracked.push('OpenRouter Big-6 Frontier Launches (Live API)');
          for (const m of freshOr) {
            const createdStr = new Date(m.created * 1000).toISOString().slice(0, 10);
            big6BreakingReleases.push(m.id);
            collected.push({
              source: 'OpenRouter Frontier Launch',
              bucket: 'big6-openrouter-api',
              lang: 'en',
              title: `[New Frontier Launch] ${m.name || m.id} (${m.id}, ${m.context_length ? `${Math.round(m.context_length / 1000)}K ctx, ` : ''}released ${createdStr})`,
              url: `https://openrouter.ai/${String(m.id).split(':')[0]}`,
              published: createdStr,
            });
          }
        }
      } catch {
        // Ignore parse failure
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

  return {
    collected: balanceCollected(collected, 38),
    sourcesTracked: Array.from(new Set(sourcesTracked)),
    big6BreakingReleases: Array.from(new Set(big6BreakingReleases)),
  };
}

/* --------------------------------------------------------------------------
   Copyright-Safe Original Editorial Synthesis via Gemini API
   -------------------------------------------------------------------------- */
async function synthesizeWithGemini({ dateStr, issueNumber, collected, sourcesTracked, deviceSlugs, modelSlugs }) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || !apiKey.isascii?.() && /[^\x00-\x7F]/.test(apiKey)) {
    return null;
  }

  const candidateModels = Array.from(
    new Set(
      [
        (process.env.NEWS_GEMINI_MODEL || '').trim(),
        'gemini-helium',
        'gemini-3.5-flash-lite',
        'gemini-2.5-flash',
      ].filter(Boolean),
    ),
  );

  const feedSummary = collected
    .slice(0, 38)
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

  for (const model of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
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
        console.warn(`[daily-news] Gemini (${model}) HTTP ${res.status}: ${errBody.slice(0, 180)}`);
        continue;
      }
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*|\s*```$/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return { issue: parsed, modelUsed: model };
    } catch (err) {
      console.warn(`[daily-news] Gemini (${model}) synthesis failed (${err.message}); trying next fallback model...`);
    }
  }
  console.warn('[daily-news] All Gemini models failed; using deterministic fallback.');
  return null;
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
  if (existingIdx !== -1 && !FORCE && !DRY_RUN && !EVENING_REFRESH) {
    console.log(`[daily-news] Issue for ${dateStr} already exists (${catalog.issues[existingIdx].slug}). Skipping.`);
    return;
  }

  console.log(`[daily-news] Collecting live AI news, Big-6 Labs & X feeds for ${dateStr}...`);
  const { collected, sourcesTracked, big6BreakingReleases } = await collectAllFeeds();
  console.log(`[daily-news] Collected ${collected.length} raw items across ${sourcesTracked.length} live sources: ${sourcesTracked.join(', ')}`);

  if (existingIdx !== -1 && EVENING_REFRESH && !FORCE && !DRY_RUN) {
    const existingBlob = JSON.stringify(catalog.issues[existingIdx]).toLowerCase();
    const newUnmentioned = big6BreakingReleases.filter((rid) => {
      const shortName = String(rid).split('/').pop()?.split(':')[0]?.toLowerCase() || '';
      const baseStem = shortName.replace(/-(int4|nvfp4|fp8|gguf|executorch|assistant|instruct|preview).*$/i, '');
      return baseStem.length >= 5 && !existingBlob.includes(baseStem);
    });
    if (newUnmentioned.length === 0) {
      console.log(`[daily-news] --evening-refresh: Issue for ${dateStr} already covers all fresh Big-6 releases. Skipping.`);
      return;
    }
    console.log(`[daily-news] --evening-refresh: Detected unmentioned Big-6 release(s) (${newUnmentioned.slice(0, 4).join(', ')}) — refreshing today's issue!`);
  }

  if (collected.length < 3) {
    console.error('[daily-news] Too few feed items fetched (<3). Aborting cleanly without modifying news.json.');
    process.exit(1);
  }

  const maxNum = (catalog.issues || []).reduce((acc, it) => Math.max(acc, Number(it.issueNumber) || 0), 0);
  const nextIssueNumber = existingIdx !== -1 ? catalog.issues[existingIdx].issueNumber : maxNum + 1;

  const synthResult = await synthesizeWithGemini({
    dateStr,
    issueNumber: nextIssueNumber,
    collected,
    sourcesTracked,
    deviceSlugs: [...validDeviceSlugs],
    modelSlugs: [...validModelSlugs],
  });
  let issue = synthResult?.issue || null;
  let mode = synthResult?.modelUsed || 'deterministic-fallback';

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
