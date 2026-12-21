#!/usr/bin/env node
/**
 * AISpecLab — Weekly AI Data & Link Sync
 *
 * Pure Node 20+ ESM, zero npm dependencies (native fetch + fs/promises).
 *
 *   node scripts/sync-ai-data.mjs            # sync, write data + sync-report.md
 *   node scripts/sync-ai-data.mjs --dry-run  # sync, print report, write nothing
 *
 * Tasks:
 *  1. Read src/data/local-models.json + src/data/cloud-ai.json
 *  2. Query Hugging Face Hub public API for every model with `hfRepoId`
 *  3. Query OpenRouter public model list for new frontier cloud models
 *  4. Verify HTTP reachability of every official URL (HEAD -> GET fallback, 8s timeout)
 *  5. Optional: draft 4-language notes for new trending models via the free Gemini API
 *     (only when GEMINI_API_KEY is set; drafts go into the report for human review only)
 *  6. Validate JSON integrity before writing; emit sync-report.md for the PR body
 *
 * Data files are only touched to refresh `lastVerified` / `lastSynced` dates for entries
 * whose links were all verified reachable. Nothing is ever pushed — CI opens a PR.
 */

import { readFile, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/* ==========================================================================
   Config
   ========================================================================== */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCAL_MODELS_PATH = path.join(ROOT, 'src', 'data', 'local-models.json');
const CLOUD_AI_PATH = path.join(ROOT, 'src', 'data', 'cloud-ai.json');
const RANKINGS_PATH = path.join(ROOT, 'src', 'data', 'rankings.json');
const HARDWARE_ROI_PATH = path.join(ROOT, 'src', 'data', 'hardware-roi.json');
const TRENDS_PATH = path.join(ROOT, 'src', 'data', 'trends.json');
const REPORT_PATH = path.join(ROOT, 'sync-report.md');
const RADAR_REPORT_PATH = path.join(ROOT, 'frontier-radar-report.md');

const DRY_RUN = process.argv.includes('--dry-run');
const HARDWARE_ONLY = process.argv.includes('--hardware-only');
const RADAR_ONLY = process.argv.includes('--radar-only');
const TODAY = new Date().toISOString().slice(0, 10);

const LINK_TIMEOUT_MS = 8_000;
const API_TIMEOUT_MS = 12_000;
const LINK_CONCURRENCY = 6;
const HF_CONCURRENCY = 4;
const NEW_MODEL_WINDOW_DAYS = 14;
const USER_AGENT = 'AISpecLab-DataSync/1.0 (+weekly link verification bot)';

const LOCALES = ['en', 'ko', 'ja', 'es'];
const BIG6_HF_ORGS = [
  'meta-models',
  'meta-llama',
  'deepseek-ai',
  'Qwen',
  'google',
  'moonshotai',
  'mistralai',
];
const FRONTIER_PROVIDERS = [
  'openai',
  'anthropic',
  'google',
  'meta',
  'meta-models',
  'meta-llama',
  'mistralai',
  'qwen',
  'deepseek',
  'moonshotai',
  'z-ai',
  'minimax',
  'x-ai',
  'microsoft',
  'nvidia',
  'amazon',
];

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

/* ==========================================================================
   Utilities
   ========================================================================== */

const log = (...args) => console.log('[sync]', ...args);

async function fileExists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function readJson(p) {
  const raw = await readFile(p, 'utf8');
  return JSON.parse(raw.replace(/^﻿/, ''));
}

async function fetchWithTimeout(url, init = {}, timeoutMs = API_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: 'follow',
      ...init,
      signal: controller.signal,
      headers: { 'user-agent': USER_AGENT, ...(init.headers || {}) },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, init = {}, timeoutMs = API_TIMEOUT_MS) {
  const res = await fetchWithTimeout(url, { ...init, headers: { accept: 'application/json', ...(init.headers || {}) } }, timeoutMs);
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const i = index++;
      try {
        results[i] = await fn(items[i], i);
      } catch (error) {
        results[i] = { error: String(error?.message || error) };
      }
    }
  });
  await Promise.all(workers);
  return results;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isHttpsUrl = (v) => typeof v === 'string' && /^https:\/\/[^\s]+$/i.test(v);
const isLocalizedString = (v) => isObj(v) && LOCALES.every((l) => typeof v[l] === 'string');
const isLocalizedArray = (v) => isObj(v) && LOCALES.every((l) => Array.isArray(v[l]) && v[l].every((s) => typeof s === 'string'));
const mdEscape = (s) => String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

/* ==========================================================================
   Validation (mirrors src/types/schema.ts)
   ========================================================================== */

const MODEL_CATEGORIES = ['chat', 'coding', 'image', 'voice-video', 'mobile'];
const MODEL_SUBCATEGORIES = ['llm', 'coding-llm', 'image-gen', 'stt', 'tts', 'video-gen', 'mobile-app'];
const SPEED_UNITS = ['tok/s', 'sec/img', 'realtime-x', 'sec/clip'];
const LINK_TYPES = ['website', 'github', 'huggingface', 'app-store', 'play-store', 'docs'];
const CLOUD_TIERS = ['free-combo', 'pro-20', 'specialized'];
const CLOUD_CATEGORIES = ['all-round', 'writing-coding', 'research', 'docs-study', 'multimodal'];
const RANKING_CATEGORIES = ['chat', 'reasoning', 'coding', 'image', 'audio', 'video'];
const RANKING_TRACKS = ['cloud', 'local'];

function validateLocalModels(models) {
  const errors = [];
  if (!Array.isArray(models)) return ['local-models.json: root must be an array (LocalModelSpec[])'];
  const slugs = new Set();
  models.forEach((m, i) => {
    const where = `local-models.json[${i}]${m && m.slug ? ` (${m.slug})` : ''}`;
    if (!isObj(m)) return errors.push(`${where}: entry must be an object`);
    if (!isNonEmptyString(m.slug) || !/^[a-z0-9-]+$/.test(m.slug)) errors.push(`${where}: invalid slug`);
    if (slugs.has(m.slug)) errors.push(`${where}: duplicate slug`);
    slugs.add(m.slug);
    for (const k of ['name', 'developer', 'recommendedQuant', 'cloudEquivalent', 'license']) {
      if (!isNonEmptyString(m[k])) errors.push(`${where}: missing string "${k}"`);
    }
    if (!MODEL_CATEGORIES.includes(m.category)) errors.push(`${where}: invalid category`);
    if (!MODEL_SUBCATEGORIES.includes(m.subCategory)) errors.push(`${where}: invalid subCategory`);
    if (!SPEED_UNITS.includes(m.speedUnit)) errors.push(`${where}: invalid speedUnit`);
    for (const k of [
      'popularityRank',
      'parameterCountB',
      'minMemoryGB',
      'recommendedMemoryGB',
      'longContextExtraGB',
      'diskSizeGB',
      'workloadFactor',
    ]) {
      if (typeof m[k] !== 'number' || !Number.isFinite(m[k]) || m[k] < 0) errors.push(`${where}: invalid number "${k}"`);
    }
    if (typeof m.minMemoryGB === 'number' && typeof m.recommendedMemoryGB === 'number' && m.recommendedMemoryGB < m.minMemoryGB) {
      errors.push(`${where}: recommendedMemoryGB < minMemoryGB`);
    }
    for (const k of ['koreanFluent', 'mobileCompatible', 'amdIntelWindowsNote']) {
      if (typeof m[k] !== 'boolean') errors.push(`${where}: missing boolean "${k}"`);
    }
    for (const k of ['tagline', 'description']) if (!isLocalizedString(m[k])) errors.push(`${where}: invalid LocalizedString "${k}"`);
    for (const k of ['bestFor', 'limitations']) if (!isLocalizedArray(m[k])) errors.push(`${where}: invalid LocalizedStringArray "${k}"`);
    if (!Array.isArray(m.officialLinks)) errors.push(`${where}: officialLinks must be an array`);
    else
      m.officialLinks.forEach((l, j) => {
        if (!isObj(l) || !isNonEmptyString(l.label) || !isHttpsUrl(l.url) || !LINK_TYPES.includes(l.type)) {
          errors.push(`${where}: invalid officialLinks[${j}]`);
        }
      });
    const g = m.installGuide;
    if (!isObj(g)) errors.push(`${where}: missing installGuide`);
    else {
      if (!isNonEmptyString(g.guiToolName)) errors.push(`${where}: installGuide.guiToolName missing`);
      if (!isHttpsUrl(g.guiToolUrl)) errors.push(`${where}: installGuide.guiToolUrl must be https`);
      if (!isLocalizedArray(g.guiSteps)) errors.push(`${where}: installGuide.guiSteps invalid`);
      if (!isLocalizedString(g.scamWarningExample)) errors.push(`${where}: installGuide.scamWarningExample invalid`);
      if (!isIsoDate(g.lastVerified)) errors.push(`${where}: installGuide.lastVerified must be YYYY-MM-DD`);
      for (const k of ['cliToolUrl', 'iosStoreUrl', 'androidStoreUrl']) {
        if (g[k] !== undefined && !isHttpsUrl(g[k])) errors.push(`${where}: installGuide.${k} must be https`);
      }
      if (g.cliSteps !== undefined && !isLocalizedArray(g.cliSteps)) errors.push(`${where}: installGuide.cliSteps invalid`);
    }
    if (!isIsoDate(m.lastVerified)) errors.push(`${where}: lastVerified must be YYYY-MM-DD`);
  });
  return errors;
}

function validateCloudCatalog(catalog) {
  const errors = [];
  if (!isObj(catalog)) return ['cloud-ai.json: root must be an object (CloudAiCatalog)'];
  if (!isIsoDate(catalog.lastSynced)) errors.push('cloud-ai.json: lastSynced must be YYYY-MM-DD');
  if (!Array.isArray(catalog.services)) errors.push('cloud-ai.json: services must be an array');
  else {
    const ids = new Set();
    catalog.services.forEach((s, i) => {
      const where = `cloud-ai.json services[${i}]${s && s.id ? ` (${s.id})` : ''}`;
      if (!isObj(s)) return errors.push(`${where}: entry must be an object`);
      if (!isNonEmptyString(s.id)) errors.push(`${where}: missing id`);
      if (ids.has(s.id)) errors.push(`${where}: duplicate id`);
      ids.add(s.id);
      for (const k of ['name', 'provider']) if (!isNonEmptyString(s[k])) errors.push(`${where}: missing "${k}"`);
      if (!Array.isArray(s.tiers) || !s.tiers.every((t) => CLOUD_TIERS.includes(t))) errors.push(`${where}: invalid tiers`);
      if (!CLOUD_CATEGORIES.includes(s.bestForCategory)) errors.push(`${where}: invalid bestForCategory`);
      if (!(s.proPriceMonthlyUsd === null || (typeof s.proPriceMonthlyUsd === 'number' && s.proPriceMonthlyUsd >= 0))) {
        errors.push(`${where}: proPriceMonthlyUsd must be number|null`);
      }
      for (const k of ['freeTierHighlight', 'proTierHighlight']) if (!isLocalizedString(s[k])) errors.push(`${where}: invalid "${k}"`);
      if (!isLocalizedArray(s.bestFor)) errors.push(`${where}: invalid bestFor`);
      if (!isHttpsUrl(s.officialWebUrl)) errors.push(`${where}: officialWebUrl must be https`);
      for (const k of ['iosAppStoreUrl', 'androidPlayStoreUrl']) {
        if (s[k] !== undefined && !isHttpsUrl(s[k])) errors.push(`${where}: ${k} must be https`);
      }
      const o = s.optOutGuide;
      if (!isObj(o)) errors.push(`${where}: missing optOutGuide`);
      else {
        if (typeof o.supported !== 'boolean') errors.push(`${where}: optOutGuide.supported must be boolean`);
        if (!isLocalizedString(o.settingPath)) errors.push(`${where}: optOutGuide.settingPath invalid`);
        if (!isLocalizedArray(o.steps)) errors.push(`${where}: optOutGuide.steps invalid`);
        if (!isHttpsUrl(o.privacyUrl)) errors.push(`${where}: optOutGuide.privacyUrl must be https`);
      }
      if (!isIsoDate(s.lastVerified)) errors.push(`${where}: lastVerified must be YYYY-MM-DD`);
    });
  }
  if (!Array.isArray(catalog.comparisonMatrix)) errors.push('cloud-ai.json: comparisonMatrix must be an array');
  else
    catalog.comparisonMatrix.forEach((r, i) => {
      const ok =
        isObj(r) &&
        isLocalizedString(r.criterion) &&
        isLocalizedString(r.localAi) &&
        isLocalizedString(r.cloudAi) &&
        ['local', 'cloud', 'tie'].includes(r.winner);
      if (!ok) errors.push(`cloud-ai.json comparisonMatrix[${i}]: invalid row`);
    });
  return errors;
}

function validateRankingsCatalog(rankings) {
  const errors = [];
  if (!isObj(rankings)) return ['rankings.json: root must be an object (RankingsCatalog)'];
  if (!isIsoDate(rankings.lastSynced)) errors.push('rankings.json: lastSynced must be YYYY-MM-DD');
  if (!isLocalizedString(rankings.methodologyNote)) errors.push('rankings.json: methodologyNote invalid');
  if (!isObj(rankings.sources)) errors.push('rankings.json: sources must be an object');
  else {
    for (const cat of RANKING_CATEGORIES) {
      const list = rankings.sources[cat];
      if (!Array.isArray(list) || list.length === 0) {
        errors.push(`rankings.json: sources.${cat} must be a non-empty array`);
      } else {
        list.forEach((s, j) => {
          if (!isObj(s) || !isNonEmptyString(s.name) || !isHttpsUrl(s.url) || !isNonEmptyString(s.metric)) {
            errors.push(`rankings.json: invalid sources.${cat}[${j}]`);
          }
        });
      }
    }
  }
  if (!Array.isArray(rankings.entries)) errors.push('rankings.json: entries must be an array');
  else {
    const ids = new Set();
    rankings.entries.forEach((e, i) => {
      const where = `rankings.json entries[${i}]${e && e.id ? ` (${e.id})` : ''}`;
      if (!isObj(e)) return errors.push(`${where}: must be object`);
      if (!isNonEmptyString(e.id)) errors.push(`${where}: missing id`);
      if (ids.has(e.id)) errors.push(`${where}: duplicate id`);
      ids.add(e.id);
      if (typeof e.rank !== 'number' || e.rank < 1) errors.push(`${where}: invalid rank`);
      if (!RANKING_TRACKS.includes(e.track)) errors.push(`${where}: invalid track`);
      if (!RANKING_CATEGORIES.includes(e.category)) errors.push(`${where}: invalid category`);
      for (const k of ['name', 'provider', 'primaryBenchmark', 'scoreDisplay', 'minVramOrPrice', 'licenseOrAccess']) {
        if (!isNonEmptyString(e[k])) errors.push(`${where}: missing "${k}"`);
      }
      if (!isLocalizedString(e.highlight)) errors.push(`${where}: invalid highlight`);
      if (!isLocalizedString(e.bestFor)) errors.push(`${where}: invalid bestFor`);
      if (!isHttpsUrl(e.officialUrl)) errors.push(`${where}: officialUrl must be https`);
      if (!isIsoDate(e.lastVerified)) errors.push(`${where}: lastVerified must be YYYY-MM-DD`);
    });
  }
  return errors;
}

function collectRankingUrls(rankings) {
  const urls = [];
  if (!isObj(rankings)) return urls;
  if (isObj(rankings.sources)) {
    for (const list of Object.values(rankings.sources)) {
      if (Array.isArray(list)) for (const s of list) if (s && s.url) urls.push(s.url);
    }
  }
  if (Array.isArray(rankings.entries)) {
    for (const e of rankings.entries) if (e && e.officialUrl) urls.push(e.officialUrl);
  }
  return urls;
}

/* ==========================================================================
   Link verification
   ========================================================================== */

function collectModelUrls(m) {
  const urls = [];
  for (const l of Array.isArray(m.officialLinks) ? m.officialLinks : []) if (l && l.url) urls.push(l.url);
  const g = m.installGuide || {};
  for (const k of ['guiToolUrl', 'cliToolUrl', 'iosStoreUrl', 'androidStoreUrl']) if (g[k]) urls.push(g[k]);
  return urls;
}

function collectServiceUrls(s) {
  const urls = [];
  for (const k of ['officialWebUrl', 'iosAppStoreUrl', 'androidPlayStoreUrl']) if (s[k]) urls.push(s[k]);
  if (s.optOutGuide && s.optOutGuide.privacyUrl) urls.push(s.optOutGuide.privacyUrl);
  return urls;
}

/**
 * Result kinds:
 *  - ok:         2xx/3xx
 *  - restricted: 401/403/429 (bot protection; page exists) -> not treated as broken
 *  - broken:     404/410/5xx/network error after GET fallback
 */
async function checkUrl(url) {
  if (!isHttpsUrl(url)) return { url, kind: 'broken', status: 0, note: 'not an https URL' };
  const attempt = async (method) => {
    const res = await fetchWithTimeout(url, { method, headers: { accept: 'text/html,*/*' } }, LINK_TIMEOUT_MS);
    if (method === 'GET') {
      try {
        await res.body?.cancel();
      } catch {
        /* ignore */
      }
    }
    return res.status;
  };

  let status = 0;
  let note = '';
  try {
    status = await attempt('HEAD');
  } catch (error) {
    note = String(error?.name === 'AbortError' ? 'timeout' : error?.message || error);
  }
  if (status === 0 || status >= 400) {
    try {
      status = await attempt('GET');
      note = '';
    } catch (error) {
      note = String(error?.name === 'AbortError' ? 'timeout' : error?.message || error);
    }
  }

  if (status >= 200 && status < 400) return { url, kind: 'ok', status, note };
  if ([401, 403, 429].includes(status)) return { url, kind: 'restricted', status, note: 'bot-protected (page exists)' };
  return { url, kind: 'broken', status, note: note || `HTTP ${status}` };
}

/* ==========================================================================
   Hugging Face + OpenRouter
   ========================================================================== */

function hfApiUrl(repoId) {
  return `https://huggingface.co/api/models/${String(repoId).split('/').map(encodeURIComponent).join('/')}`;
}

async function queryHuggingFace(models) {
  const targets = models.filter((m) => isNonEmptyString(m.hfRepoId));
  const results = await mapLimit(targets, HF_CONCURRENCY, async (m) => {
    try {
      const data = await fetchJson(hfApiUrl(m.hfRepoId));
      return {
        slug: m.slug,
        repoId: m.hfRepoId,
        ok: true,
        lastModified: data.lastModified || null,
        downloads: typeof data.downloads === 'number' ? data.downloads : null,
        likes: typeof data.likes === 'number' ? data.likes : null,
        gated: data.gated ?? false,
      };
    } catch (error) {
      return { slug: m.slug, repoId: m.hfRepoId, ok: false, error: String(error?.message || error), status: error?.status ?? 0 };
    }
  });
  return results;
}

function normalizeModelFamilyKey(repoId) {
  const lower = String(repoId || '').toLowerCase().split(':')[0];
  const [org, name = ''] = lower.includes('/') ? lower.split('/', 2) : ['', lower];
  const cleaned = name
    .replace(/-(executorch|nvfp4|fp8|fp4|int4|int8|awq|gptq|gguf|mlx|bf16|exl2|assistant|instruct|chat|base|preview).*$/i, '')
    .replace(/[^a-z0-9.]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${org}/${cleaned}`;
}

const AI_PIPELINE_TAGS = new Set([
  'text-generation',
  'image-text-to-text',
  'any-to-any',
  'text-to-image',
  'text-to-video',
  'image-to-video',
  'text-to-audio',
  'text-to-speech',
  'audio-text-to-text',
  'automatic-speech-recognition',
]);

async function queryBig6HuggingFaceOrgs(knownRepoIds) {
  const knownExact = new Set([...knownRepoIds].map((id) => id.toLowerCase()));
  const knownFamilies = new Set([...knownRepoIds].map((id) => normalizeModelFamilyKey(id)));
  const cutoffMs = Date.now() - NEW_MODEL_WINDOW_DAYS * 86400 * 1000;
  const seenFamilies = new Set();
  const discovered = [];
  const errors = [];

  await Promise.all(
    BIG6_HF_ORGS.map(async (org) => {
      try {
        const url = `https://huggingface.co/api/models?author=${encodeURIComponent(org)}&sort=lastModified&direction=-1&limit=6`;
        const list = await fetchJson(url);
        if (!Array.isArray(list)) return;
        for (const m of list) {
          const id = m.id || m.modelId;
          if (!isNonEmptyString(id)) continue;
          const ts = Date.parse(m.lastModified || '');
          if (Number.isNaN(ts) || ts < cutoffMs) continue;
          const downloads = typeof m.downloads === 'number' ? m.downloads : 0;
          const likes = typeof m.likes === 'number' ? m.likes : 0;
          const tag = String(m.pipeline_tag || '');
          // Keep consumer AI models (or viral >= 150 likes) and skip niche bioinformatics/non-AI checkpoints
          if (org === 'google' && tag && !AI_PIPELINE_TAGS.has(tag) && likes < 150) continue;
          if (org === 'google' && !tag && likes < 150) continue;
          if (downloads < 300 && likes < 15) continue;
          const lower = id.toLowerCase();
          const family = normalizeModelFamilyKey(id);
          if (seenFamilies.has(family)) continue;
          seenFamilies.add(family);
          discovered.push({
            id,
            org,
            likes,
            downloads,
            lastModified: String(m.lastModified || '').slice(0, 10),
            alreadyTracked: knownExact.has(lower) || knownFamilies.has(family),
          });
        }
      } catch (err) {
        errors.push(`${org}: ${String(err?.message || err)}`);
      }
    }),
  );

  discovered.sort((a, b) => (b.likes * 10 + b.downloads / 100) - (a.likes * 10 + a.downloads / 100));
  return {
    ok: discovered.length > 0 || errors.length < BIG6_HF_ORGS.length,
    items: discovered,
    untracked: discovered.filter((d) => !d.alreadyTracked),
    errors,
  };
}

async function queryBig6XHeadlines() {
  const url =
    'https://news.google.com/rss/search?q=(OpenAI+OR+Anthropic+OR+Claude+OR+%22Google+DeepMind%22+OR+Gemini+OR+DeepSeek+OR+%22Alibaba+Qwen%22+OR+%22Meta+AI%22+OR+%22Muse+Glimmer%22)+(release+OR+launch+OR+announces+OR+%22on+X%22)+when:2d&hl=en-US&gl=US&ceid=US:en';
  try {
    const res = await fetchWithTimeout(url, {}, 10_000);
    if (!res.ok) return [];
    const xml = await res.text();
    return parseSimpleRss(xml, 8);
  } catch {
    return [];
  }
}

async function queryHuggingFaceTrending(knownRepoIds) {
  try {
    const url = 'https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=30&filter=text-generation';
    const list = await fetchJson(url);
    if (!Array.isArray(list)) return { ok: false, items: [], error: 'unexpected response' };
    const known = new Set([...knownRepoIds].map((id) => id.toLowerCase()));
    const items = list
      .map((m) => ({ id: m.id || m.modelId, likes: m.likes ?? null, downloads: m.downloads ?? null }))
      .filter((m) => isNonEmptyString(m.id) && !known.has(m.id.toLowerCase()))
      .slice(0, 10);
    return { ok: true, items };
  } catch (error) {
    return { ok: false, items: [], error: String(error?.message || error) };
  }
}

async function queryOpenRouter(models) {
  try {
    const data = await fetchJson('https://openrouter.ai/api/v1/models');
    const list = Array.isArray(data?.data) ? data.data : [];
    const ids = new Set(list.map((m) => m.id));
    const cutoff = Date.now() / 1000 - NEW_MODEL_WINDOW_DAYS * 86400;
    const seenBaseIds = new Set();
    const newFrontier = list
      .filter((m) => typeof m.created === 'number' && m.created >= cutoff)
      .filter((m) => FRONTIER_PROVIDERS.includes(String(m.id).split('/')[0]))
      .sort((a, b) => b.created - a.created)
      .filter((m) => {
        const base = String(m.id || '').toLowerCase().split(':')[0];
        if (seenBaseIds.has(base)) return false;
        seenBaseIds.add(base);
        return true;
      })
      .slice(0, 15)
      .map((m) => ({
        id: String(m.id).split(':')[0],
        name: String(m.name || m.id).replace(/\s*\((batch|free|extended|beta)\)\s*$/i, ''),
        created: new Date(m.created * 1000).toISOString().slice(0, 10),
        contextLength: m.context_length ?? null,
      }));
    const missingTracked = models
      .filter((m) => isNonEmptyString(m.openRouterId) && !ids.has(m.openRouterId))
      .map((m) => ({ slug: m.slug, openRouterId: m.openRouterId }));
    const byId = new Map(list.map((m) => [m.id, m]));
    return { ok: true, total: list.length, newFrontier, missingTracked, byId };
  } catch (error) {
    return { ok: false, total: 0, newFrontier: [], missingTracked: [], byId: new Map(), error: String(error?.message || error) };
  }
}

/* ==========================================================================
   Optional: Gemini drafts (report-only, human reviewed)
   ========================================================================== */

async function draftGeminiNotes(trending, frontier) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ran: false, reason: 'GEMINI_API_KEY not set — skipped.' };
  const names = [...trending.map((t) => t.id), ...frontier.map((f) => f.id)].slice(0, 12);
  if (names.length === 0) return { ran: false, reason: 'No new trending models — skipped.' };

  const prompt = [
    'You are helping maintain a consumer website that explains which AI models run locally on personal hardware.',
    'For each model id below, write ONE neutral, factual sentence (max 25 words) describing what it is, in 4 languages.',
    'If you are not sure about a model, say so explicitly instead of guessing.',
    'Return ONLY JSON: an array of {"id": string, "en": string, "ko": string, "ja": string, "es": string}.',
    '',
    ...names.map((n) => `- ${n}`),
  ].join('\n');

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
        }),
      },
      30_000,
    );
    if (!res.ok) return { ran: false, reason: `Gemini API returned HTTP ${res.status} — skipped.` };
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return { ran: false, reason: 'Gemini returned non-array JSON — skipped.' };
    const notes = parsed
      .filter((n) => isObj(n) && isNonEmptyString(n.id) && LOCALES.every((l) => typeof n[l] === 'string'))
      .map((n) => ({ id: n.id, ...Object.fromEntries(LOCALES.map((l) => [l, n[l].slice(0, 300)])) }));
    return { ran: true, notes };
  } catch (error) {
    return { ran: false, reason: `Gemini request failed (${String(error?.message || error)}) — skipped.` };
  }
}

/* ==========================================================================
   Report
   ========================================================================== */

function buildReport(ctx) {
  const L = [];
  L.push(`# 🔄 Weekly AI Data & Link Sync — ${TODAY}`);
  L.push('');
  L.push('> Automated by `scripts/sync-ai-data.mjs`. Review every change before merging — nothing is auto-merged.');
  L.push('');
  L.push('## Summary');
  L.push('');
  L.push(`- Mode: ${DRY_RUN ? '**dry run** (no files written)' : 'write'}`);
  L.push(`- Local models: ${ctx.models ? ctx.models.length : 'n/a (file missing)'}`);
  L.push(`- Cloud services: ${ctx.catalog ? ctx.catalog.services.length : 'n/a (file missing)'}`);
  L.push(`- Ranked AI entries: ${ctx.rankings ? ctx.rankings.entries.length : 'n/a (file missing)'}`);
  L.push(`- Links checked: ${ctx.linkResults.length} (✅ ${ctx.linkStats.ok} · 🛡️ ${ctx.linkStats.restricted} restricted · ❌ ${ctx.linkStats.broken} broken)`);
  L.push(`- Entries re-verified (lastVerified → ${TODAY}): ${ctx.reverified.length}`);
  L.push(`- Files changed: ${ctx.changedFiles.length ? ctx.changedFiles.map((f) => `\`${f}\``).join(', ') : 'none'}`);
  L.push('');

  if (ctx.validationErrors.length) {
    L.push('## ❗ Validation errors (no files were written)');
    L.push('');
    for (const e of ctx.validationErrors.slice(0, 100)) L.push(`- ${mdEscape(e)}`);
    L.push('');
  }

  if (ctx.warnings.length) {
    L.push('## ⚠️ Warnings');
    L.push('');
    for (const w of ctx.warnings) L.push(`- ${mdEscape(w)}`);
    L.push('');
  }

  L.push('## ❌ Broken links');
  L.push('');
  const broken = ctx.linkResults.filter((r) => r.kind === 'broken');
  if (broken.length === 0) L.push('None 🎉');
  else {
    L.push('| URL | Status | Used by |');
    L.push('|---|---|---|');
    for (const r of broken) L.push(`| ${mdEscape(r.url)} | ${r.status || mdEscape(r.note)} | ${mdEscape((ctx.urlOwners.get(r.url) || []).join(', '))} |`);
  }
  L.push('');

  const restricted = ctx.linkResults.filter((r) => r.kind === 'restricted');
  if (restricted.length) {
    L.push('<details><summary>🛡️ Bot-protected links (likely fine, verify manually)</summary>');
    L.push('');
    for (const r of restricted) L.push(`- ${mdEscape(r.url)} (HTTP ${r.status})`);
    L.push('');
    L.push('</details>');
    L.push('');
  }

  L.push('## 🤗 Hugging Face repos');
  L.push('');
  if (ctx.hf.length === 0) L.push('No models with `hfRepoId`.');
  else {
    L.push('| Model | Repo | Status | Last modified | Downloads |');
    L.push('|---|---|---|---|---|');
    for (const h of ctx.hf) {
      L.push(
        `| ${mdEscape(h.slug)} | ${mdEscape(h.repoId)} | ${h.ok ? '✅' : `❌ ${mdEscape(h.error)}`} | ${h.lastModified ? String(h.lastModified).slice(0, 10) : '—'} | ${h.downloads ?? '—'} |`,
      );
    }
  }
  L.push('');

  L.push('## 📈 New trending Hugging Face models (not yet in catalog)');
  L.push('');
  if (!ctx.trending.ok) L.push(`Skipped: ${mdEscape(ctx.trending.error || 'unavailable')}`);
  else if (ctx.trending.items.length === 0) L.push('None.');
  else for (const t of ctx.trending.items) L.push(`- [${mdEscape(t.id)}](https://huggingface.co/${t.id}) — ❤️ ${t.likes ?? '—'} · ⬇️ ${t.downloads ?? '—'}`);
  L.push('');

  L.push(`## ☁️ OpenRouter — new frontier models (last ${NEW_MODEL_WINDOW_DAYS} days)`);
  L.push('');
  if (!ctx.openRouter.ok) L.push(`Skipped: ${mdEscape(ctx.openRouter.error || 'unavailable')}`);
  else {
    if (ctx.openRouter.newFrontier.length === 0) L.push('None.');
    for (const m of ctx.openRouter.newFrontier) L.push(`- \`${mdEscape(m.id)}\` — ${mdEscape(m.name)} (${m.created}${m.contextLength ? `, ${m.contextLength.toLocaleString('en-US')} ctx` : ''})`);
    if (ctx.openRouter.missingTracked.length) {
      L.push('');
      L.push('**Tracked `openRouterId` values no longer listed:**');
      for (const m of ctx.openRouter.missingTracked) L.push(`- ${mdEscape(m.slug)} → \`${mdEscape(m.openRouterId)}\``);
    }
  }
  L.push('');

  L.push('## ✍️ Gemini draft notes (for human review only — NOT applied to data)');
  L.push('');
  if (!ctx.gemini.ran) L.push(mdEscape(ctx.gemini.reason));
  else if (ctx.gemini.notes.length === 0) L.push('No usable drafts returned.');
  else
    for (const n of ctx.gemini.notes) {
      L.push(`- **${mdEscape(n.id)}**`);
      for (const l of LOCALES) L.push(`  - ${l}: ${mdEscape(n[l])}`);
    }
  L.push('');

  return L.join('\n');
}

/* ==========================================================================
   Hardware ROI Prices (FX) & New Hardware Launch Watchlist Sync
   ========================================================================== */

function decodeXmlBasic(str) {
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

function parseSimpleRss(xml, limit = 6) {
  const items = [];
  const blocks = [...String(xml || '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)];
  for (const m of blocks) {
    const block = m[1];
    const titleM = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkM = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const pubM = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
    const rawTitle = decodeXmlBasic(titleM?.[1] || '');
    const url = decodeXmlBasic(linkM?.[1] || '');
    const pub = decodeXmlBasic(pubM?.[1] || '');
    if (!rawTitle || !url.startsWith('http')) continue;
    const sep = rawTitle.lastIndexOf(' - ');
    const title = sep > 10 ? rawTitle.slice(0, sep).trim() : rawTitle;
    const source = sep > 10 ? rawTitle.slice(sep + 3).trim() : 'Tech News';
    const ts = Date.parse(pub);
    const publishedAt = Number.isNaN(ts) ? TODAY : new Date(ts).toISOString().slice(0, 10);
    items.push({ title, source, url, publishedAt });
    if (items.length >= limit) break;
  }
  return items;
}

async function syncHardwareRoiCatalog() {
  if (!(await fileExists(HARDWARE_ROI_PATH))) return { changed: false, count: 0 };
  const hw = await readJson(HARDWARE_ROI_PATH);
  let changed = false;

  // 1. Refresh live USD/KRW FX rate
  try {
    const fx = await fetchJson('https://open.er-api.com/v6/latest/USD', {}, 10_000);
    const krwRate = Number(fx?.rates?.KRW);
    if (Number.isFinite(krwRate) && krwRate >= 1000 && krwRate <= 2500) {
      const roundedRate = Math.round(krwRate);
      const prevRate = Number(hw.usdToKrw) || 1450;
      if (roundedRate !== prevRate) {
        hw.usdToKrw = roundedRate;
        changed = true;
      }
      // Adjust autoSyncKrwFromFx estimates gently if FX shifted > 3%
      const drift = Math.abs(roundedRate - prevRate) / prevRate;
      if (drift >= 0.03 && Array.isArray(hw.presets)) {
        for (const p of hw.presets) {
          if (p.autoSyncKrwFromFx && typeof p.priceUsd === 'number') {
            const estKrw = Math.round((p.priceUsd * roundedRate * 1.05) / 10000) * 10000;
            if (estKrw > 0 && estKrw !== p.priceKrw) {
              p.priceKrw = estKrw;
              changed = true;
            }
          }
        }
      }
      log(`Live FX USD/KRW: ${roundedRate}`);
    }
  } catch (err) {
    log(`FX fetch skipped (${err.message})`);
  }

  // 2. Refresh New Local AI Hardware & Price Moves Watchlist
  const feeds = [
    {
      tag: 'nvidia-dgx',
      url: 'https://news.google.com/rss/search?q=%22DGX+Spark%22+OR+%22NVIDIA+GB10%22+price+OR+launch&hl=en-US&gl=US&ceid=US:en',
    },
    {
      tag: 'apple-silicon',
      url: 'https://news.google.com/rss/search?q=(%22Mac+mini%22+OR+%22Mac+Studio%22)+(%22M5%22+OR+%22M6%22+OR+%22local+AI%22)&hl=en-US&gl=US&ceid=US:en',
    },
    {
      tag: 'gpu-price',
      url: 'https://news.google.com/rss/search?q=(%22RTX+5090%22+OR+%22RTX+5080%22+OR+%22%EB%A7%A5%EB%AF%B8%EB%8B%88%22)+(%22%EA%B0%80%EA%B2%A9%22+OR+%22%EC%B6%9C%EC%8B%9C%22+OR+%22AI%22)&hl=ko&gl=KR&ceid=KR:ko',
    },
  ];

  const watchlist = [];
  const seen = new Set();
  for (const feed of feeds) {
    try {
      const res = await fetchWithTimeout(feed.url, {}, 10_000);
      if (!res.ok) continue;
      const xml = await res.text();
      const items = parseSimpleRss(xml, 5);
      let added = 0;
      for (const it of items) {
        const key = it.title.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '').slice(0, 32);
        if (seen.has(key)) continue;
        seen.add(key);
        watchlist.push({
          id: `hw-${feed.tag}-${watchlist.length + 1}`,
          title: it.title,
          source: it.source,
          url: it.url,
          publishedAt: it.publishedAt,
          tag: feed.tag,
        });
        added += 1;
        if (added >= 2) break;
      }
    } catch {
      // ignore individual feed errors
    }
  }

  if (watchlist.length > 0) {
    watchlist.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    if (JSON.stringify(hw.newHardwareWatchlist || []) !== JSON.stringify(watchlist)) {
      hw.newHardwareWatchlist = watchlist;
      changed = true;
    }
  }

  if (changed) {
    hw.lastSynced = TODAY;
    if (!DRY_RUN) {
      await writeFile(HARDWARE_ROI_PATH, `${JSON.stringify(hw, null, 2)}\n`, 'utf8');
      log(`Updated src/data/hardware-roi.json (FX=${hw.usdToKrw}, watchlist=${watchlist.length})`);
    }
  }
  return { changed, count: watchlist.length };
}

/* ==========================================================================
   Main
   ========================================================================== */

async function runRadarOnly() {
  log(`Starting Big-6 Frontier Lab Radar${DRY_RUN ? ' (dry run)' : ''} — ${TODAY}`);
  const models = (await fileExists(LOCAL_MODELS_PATH)) ? await readJson(LOCAL_MODELS_PATH) : [];
  const rankings = (await fileExists(RANKINGS_PATH)) ? await readJson(RANKINGS_PATH) : null;
  if (!rankings) {
    log('rankings.json missing; aborting radar.');
    process.exitCode = 1;
    return;
  }

  const knownHfRepos = new Set([
    ...models.map((m) => m.hfRepoId).filter(Boolean),
    ...(rankings.entries || []).map((e) => e.hfRepoId).filter(Boolean),
  ]);
  const knownOrIds = new Set(
    [
      ...models.map((m) => m.openRouterId).filter(Boolean),
      ...(rankings.entries || []).map((e) => e.openRouterId).filter(Boolean),
    ].map((id) => String(id).toLowerCase().split(':')[0]),
  );

  const [big6Hf, trending, openRouter, xHeadlines] = await Promise.all([
    queryBig6HuggingFaceOrgs(knownHfRepos),
    queryHuggingFaceTrending(knownHfRepos),
    queryOpenRouter(models),
    queryBig6XHeadlines(),
  ]);

  const untrackedOpenRouter = (openRouter.newFrontier || []).filter(
    (m) => !knownOrIds.has(String(m.id).toLowerCase().split(':')[0]),
  );

  // Merge Big-6 HF org drops first (highest signal), then general HF trending (deduped)
  const mergedHf = [];
  const seenHf = new Set();
  for (const item of [...big6Hf.untracked, ...big6Hf.items, ...(trending.items || [])]) {
    const key = String(item.id || '').toLowerCase();
    if (!key || seenHf.has(key)) continue;
    seenHf.add(key);
    mergedHf.push({
      id: item.id,
      likes: item.likes ?? null,
      downloads: item.downloads ?? null,
      url: `https://huggingface.co/${item.id}`,
    });
    if (mergedHf.length >= 8) break;
  }

  const nextTrendingFeed = {
    hfTrendingLocal: mergedHf.length > 0 ? mergedHf : rankings.trendingFromApis?.hfTrendingLocal || [],
    openRouterNewest: openRouter.ok
      ? openRouter.newFrontier.slice(0, 8)
      : rankings.trendingFromApis?.openRouterNewest || [],
  };

  const rankingsChanged = JSON.stringify(rankings.trendingFromApis || {}) !== JSON.stringify(nextTrendingFeed);
  if (rankingsChanged) {
    rankings.trendingFromApis = nextTrendingFeed;
    if (!rankings.lastSynced || TODAY > rankings.lastSynced) {
      rankings.lastSynced = TODAY;
    }
  }

  const validationErrors = rankingsChanged ? validateRankingsCatalog(rankings) : [];
  if (validationErrors.length > 0) {
    console.error('[radar] Validation errors:', validationErrors);
    process.exitCode = 1;
    return;
  }

  const hasActionableNews = rankingsChanged || big6Hf.untracked.length > 0 || untrackedOpenRouter.length > 0;
  log(
    `Radar result: big6HfUntracked=${big6Hf.untracked.length}, untrackedOpenRouter=${untrackedOpenRouter.length}, xHeadlines=${xHeadlines.length}, rankingsChanged=${rankingsChanged}`,
  );

  const L = [];
  L.push(`# 🚨 Big-6 AI Lab Real-Time Release Radar — ${TODAY}`);
  L.push('');
  L.push('> Automated every 6 hours by `scripts/sync-ai-data.mjs --radar-only` (Anthropic · OpenAI · Google · DeepSeek · Alibaba Qwen · Meta · Moonshot · Mistral).');
  L.push('> Review and merge to update `/rankings/` live launch radar — nothing is ever auto-pushed to `main`.');
  L.push('');
  L.push(`## 🤗 Untracked Big-6 Hugging Face Org Releases (${big6Hf.untracked.length})`);
  L.push('');
  if (big6Hf.untracked.length === 0) L.push('All recent Big-6 HF org flagship models are already tracked in catalog 🎉');
  else {
    for (const m of big6Hf.untracked) {
      L.push(`- **[${mdEscape(m.id)}](https://huggingface.co/${m.id})** (\`${m.org}\`, updated ${m.lastModified}) — ⬇️ ${m.downloads.toLocaleString('en-US')} · ❤️ ${m.likes}`);
    }
  }
  L.push('');
  L.push(`## ☁️ Untracked OpenRouter Big-6 Frontier Releases (${untrackedOpenRouter.length})`);
  L.push('');
  if (untrackedOpenRouter.length === 0) L.push('All recent OpenRouter Big-6 frontier models are already tracked 🎉');
  else {
    for (const m of untrackedOpenRouter) {
      L.push(`- \`${mdEscape(m.id)}\` — **${mdEscape(m.name)}** (${m.created}${m.contextLength ? `, ${m.contextLength.toLocaleString('en-US')} ctx` : ''})`);
    }
  }
  L.push('');
  L.push(`## 𝕏 Latest Big-6 X (Twitter) & Lab Launch Headlines (Last 48h)`);
  L.push('');
  if (xHeadlines.length === 0) L.push('No breaking RSS headlines fetched.');
  else {
    for (const h of xHeadlines) {
      L.push(`- [${mdEscape(h.title)}](${h.url}) — _${mdEscape(h.source)}_ (${h.publishedAt})`);
    }
  }
  L.push('');

  if (DRY_RUN) {
    console.log('\n' + L.join('\n'));
    return;
  }

  if (rankingsChanged) {
    await writeFile(RANKINGS_PATH, `${JSON.stringify(rankings, null, 2)}\n`, 'utf8');
    await writeFile(RADAR_REPORT_PATH, `${L.join('\n')}\n`, 'utf8');
    log(`Updated src/data/rankings.json & wrote ${path.relative(ROOT, RADAR_REPORT_PATH)}`);
  } else if (hasActionableNews) {
    log('Untracked releases noted, but rankings.json trendingFromApis is already up to date — skipping duplicate PR.');
  } else {
    log('No new Big-6 changes — skipping write.');
  }
}

async function main() {
  log(`Starting${DRY_RUN ? ' (dry run)' : ''} — ${TODAY}`);

  if (RADAR_ONLY) {
    await runRadarOnly();
    return;
  }

  if (HARDWARE_ONLY) {
    await syncHardwareRoiCatalog();
    return;
  }
  const warnings = [];
  const validationErrors = [];

  // 1. Read data
  let models = null;
  let catalog = null;
  let rankings = null;
  if (await fileExists(LOCAL_MODELS_PATH)) {
    try {
      models = await readJson(LOCAL_MODELS_PATH);
    } catch (error) {
      validationErrors.push(`local-models.json: invalid JSON (${error.message})`);
    }
  } else warnings.push('src/data/local-models.json not found — model checks skipped.');

  if (await fileExists(CLOUD_AI_PATH)) {
    try {
      catalog = await readJson(CLOUD_AI_PATH);
    } catch (error) {
      validationErrors.push(`cloud-ai.json: invalid JSON (${error.message})`);
    }
  } else warnings.push('src/data/cloud-ai.json not found — cloud checks skipped.');

  if (await fileExists(RANKINGS_PATH)) {
    try {
      rankings = await readJson(RANKINGS_PATH);
    } catch (error) {
      validationErrors.push(`rankings.json: invalid JSON (${error.message})`);
    }
  } else warnings.push('src/data/rankings.json not found — rankings checks skipped.');

  if (models !== null) validationErrors.push(...validateLocalModels(models));
  if (catalog !== null) validationErrors.push(...validateCloudCatalog(catalog));
  if (rankings !== null) validationErrors.push(...validateRankingsCatalog(rankings));
  const inputValid = validationErrors.length === 0;
  const modelList = inputValid && Array.isArray(models) ? models : [];
  const serviceList = inputValid && catalog && Array.isArray(catalog.services) ? catalog.services : [];
  const rankingList = inputValid && rankings && Array.isArray(rankings.entries) ? rankings.entries : [];

  // 2-3. Remote metadata (error-isolated)
  log(`Querying Hugging Face for ${modelList.filter((m) => m.hfRepoId).length} repos…`);
  const hf = await queryHuggingFace(modelList);
  for (const h of hf) if (!h.ok) warnings.push(`Hugging Face repo "${h.repoId}" (${h.slug}) unreachable: ${h.error}`);

  // Also query any extra Hugging Face repos referenced exclusively in rankings.json
  const hfByRepo = new Map(hf.filter((h) => h.ok).map((h) => [h.repoId.toLowerCase(), h]));
  const extraRankingRepos = [...new Set(
    rankingList
      .map((e) => e.hfRepoId)
      .filter((id) => isNonEmptyString(id) && !hfByRepo.has(id.toLowerCase()))
  )];
  if (extraRankingRepos.length > 0) {
    log(`Querying Hugging Face for ${extraRankingRepos.length} extra ranking repos…`);
    const extraHf = await mapLimit(extraRankingRepos, HF_CONCURRENCY, async (repoId) => {
      try {
        const data = await fetchJson(hfApiUrl(repoId));
        return {
          repoId,
          ok: true,
          downloads: typeof data.downloads === 'number' ? data.downloads : null,
          likes: typeof data.likes === 'number' ? data.likes : null,
        };
      } catch (error) {
        return { repoId, ok: false, error: String(error?.message || error) };
      }
    });
    for (const h of extraHf) {
      if (h.ok) hfByRepo.set(h.repoId.toLowerCase(), h);
    }
  }

  const knownHfRepos = new Set([
    ...modelList.map((m) => m.hfRepoId).filter(Boolean),
    ...rankingList.map((e) => e.hfRepoId).filter(Boolean),
  ]);
  const big6Hf = await queryBig6HuggingFaceOrgs(knownHfRepos);
  const trending = await queryHuggingFaceTrending(knownHfRepos);
  log('Querying OpenRouter public model list…');
  const openRouter = await queryOpenRouter(modelList);

  // 4. Link verification
  const urlOwners = new Map();
  const own = (url, owner) => {
    if (!urlOwners.has(url)) urlOwners.set(url, []);
    urlOwners.get(url).push(owner);
  };
  for (const m of modelList) for (const u of collectModelUrls(m)) own(u, `model:${m.slug}`);
  for (const s of serviceList) for (const u of collectServiceUrls(s)) own(u, `cloud:${s.id}`);
  for (const u of collectRankingUrls(rankings)) own(u, 'rankings');
  if (await fileExists(TRENDS_PATH)) {
    try {
      const trends = await readJson(TRENDS_PATH);
      for (const pb of trends?.playbooks || []) {
        for (const l of pb?.officialLinks || []) {
          if (isHttpsUrl(l?.url)) own(l.url, `trends:${pb.id}`);
        }
      }
    } catch {
      // non-fatal
    }
  }
  const urls = [...urlOwners.keys()];
  log(`Verifying ${urls.length} official URLs…`);
  const linkResults = await mapLimit(urls, LINK_CONCURRENCY, checkUrl);
  const byUrl = new Map(linkResults.map((r) => [r.url, r]));
  const linkStats = {
    ok: linkResults.filter((r) => r.kind === 'ok').length,
    restricted: linkResults.filter((r) => r.kind === 'restricted').length,
    broken: linkResults.filter((r) => r.kind === 'broken').length,
  };
  const allReachable = (list) => list.length > 0 && list.every((u) => byUrl.get(u)?.kind !== 'broken');

  // Refresh lastVerified for entries whose links (and HF repo, if any) all verified.
  const reverified = [];
  const hfBySlug = new Map(hf.map((h) => [h.slug, h]));
  let modelsChanged = false;
  let catalogChanged = false;
  let rankingsChanged = false;

  if (inputValid && Array.isArray(models)) {
    for (const m of models) {
      const hfOk = !m.hfRepoId || hfBySlug.get(m.slug)?.ok === true;
      const guideUrls = [m.installGuide.guiToolUrl, m.installGuide.cliToolUrl, m.installGuide.iosStoreUrl, m.installGuide.androidStoreUrl].filter(Boolean);
      if (hfOk && allReachable(collectModelUrls(m))) {
        if (m.lastVerified !== TODAY) {
          m.lastVerified = TODAY;
          modelsChanged = true;
        }
        if (allReachable(guideUrls) && m.installGuide.lastVerified !== TODAY) {
          m.installGuide.lastVerified = TODAY;
          modelsChanged = true;
        }
        reverified.push(`model:${m.slug}`);
      }
    }
  }
  if (inputValid && catalog) {
    for (const s of catalog.services) {
      if (allReachable(collectServiceUrls(s))) {
        if (s.lastVerified !== TODAY) {
          s.lastVerified = TODAY;
          catalogChanged = true;
        }
        reverified.push(`cloud:${s.id}`);
      }
    }
    if (catalogChanged && catalog.lastSynced !== TODAY) catalog.lastSynced = TODAY;
  }
  if (inputValid && rankings) {
    for (const entry of rankings.entries) {
      if (byUrl.get(entry.officialUrl)?.kind !== 'broken' && entry.lastVerified !== TODAY) {
        entry.lastVerified = TODAY;
        rankingsChanged = true;
      }
      if (isNonEmptyString(entry.hfRepoId)) {
        const hfMeta = hfByRepo.get(entry.hfRepoId.toLowerCase());
        if (hfMeta && hfMeta.ok) {
          const nextMetrics = {
            ...(entry.liveMetrics || {}),
            hfDownloads: hfMeta.downloads ?? null,
            hfLikes: hfMeta.likes ?? null,
            lastApiCheck: TODAY,
          };
          if (JSON.stringify(entry.liveMetrics || {}) !== JSON.stringify(nextMetrics)) {
            entry.liveMetrics = nextMetrics;
            rankingsChanged = true;
          }
        }
      }
      if (isNonEmptyString(entry.openRouterId) && openRouter.ok) {
        const orMeta = openRouter.byId.get(entry.openRouterId);
        if (orMeta) {
          const nextMetrics = {
            ...(entry.liveMetrics || {}),
            contextLength: orMeta.context_length ?? null,
            lastApiCheck: TODAY,
          };
          if (JSON.stringify(entry.liveMetrics || {}) !== JSON.stringify(nextMetrics)) {
            entry.liveMetrics = nextMetrics;
            rankingsChanged = true;
          }
        }
      }
    }

    const mergedHfTrending = [];
    const seenHfTrending = new Set();
    for (const t of [...(big6Hf.untracked || []), ...(trending.items || []), ...(big6Hf.items || [])]) {
      const k = String(t.id || '').toLowerCase();
      if (!k || seenHfTrending.has(k)) continue;
      seenHfTrending.add(k);
      mergedHfTrending.push({
        id: t.id,
        likes: t.likes ?? null,
        downloads: t.downloads ?? null,
        url: `https://huggingface.co/${t.id}`,
      });
      if (mergedHfTrending.length >= 8) break;
    }

    const nextTrendingFeed = {
      hfTrendingLocal: mergedHfTrending.length > 0
        ? mergedHfTrending
        : rankings.trendingFromApis?.hfTrendingLocal || [],
      openRouterNewest: openRouter.ok
        ? openRouter.newFrontier.slice(0, 8)
        : rankings.trendingFromApis?.openRouterNewest || [],
    };
    if (JSON.stringify(rankings.trendingFromApis || {}) !== JSON.stringify(nextTrendingFeed)) {
      rankings.trendingFromApis = nextTrendingFeed;
      rankingsChanged = true;
    }
    if (rankingsChanged && rankings.lastSynced !== TODAY) {
      rankings.lastSynced = TODAY;
    }
  }

  // 5. Optional Gemini drafts
  const gemini = await draftGeminiNotes(trending.items, openRouter.newFrontier);
  log(gemini.ran ? `Gemini drafted ${gemini.notes.length} notes.` : gemini.reason);

  // 6. Re-validate before writing
  if (inputValid) {
    if (modelsChanged) validationErrors.push(...validateLocalModels(models));
    if (catalogChanged) validationErrors.push(...validateCloudCatalog(catalog));
    if (rankingsChanged) validationErrors.push(...validateRankingsCatalog(rankings));
  }

  const changedFiles = [];
  const canWrite = !DRY_RUN && validationErrors.length === 0;
  if (canWrite && modelsChanged) {
    await writeFile(LOCAL_MODELS_PATH, `${JSON.stringify(models, null, 2)}\n`, 'utf8');
    changedFiles.push('src/data/local-models.json');
  }
  if (canWrite && catalogChanged) {
    await writeFile(CLOUD_AI_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
    changedFiles.push('src/data/cloud-ai.json');
  }
  if (canWrite && rankingsChanged) {
    await writeFile(RANKINGS_PATH, `${JSON.stringify(rankings, null, 2)}\n`, 'utf8');
    changedFiles.push('src/data/rankings.json');
  }
  const hwSync = await syncHardwareRoiCatalog();
  if (hwSync.changed) {
    changedFiles.push(DRY_RUN ? 'src/data/hardware-roi.json (would change)' : 'src/data/hardware-roi.json');
  }
  if (DRY_RUN) {
    if (modelsChanged) changedFiles.push('src/data/local-models.json (would change)');
    if (catalogChanged) changedFiles.push('src/data/cloud-ai.json (would change)');
    if (rankingsChanged) changedFiles.push('src/data/rankings.json (would change)');
  }

  const report = buildReport({
    models: Array.isArray(models) ? models : null,
    catalog: isObj(catalog) && Array.isArray(catalog.services) ? catalog : null,
    rankings: isObj(rankings) && Array.isArray(rankings.entries) ? rankings : null,
    linkResults,
    linkStats,
    urlOwners,
    reverified,
    changedFiles,
    validationErrors,
    warnings,
    hf,
    trending,
    openRouter,
    gemini,
  });

  if (DRY_RUN) {
    console.log('\n' + report);
  } else {
    await writeFile(REPORT_PATH, `${report}\n`, 'utf8');
    log(`Report written to ${path.relative(ROOT, REPORT_PATH)}`);
  }

  log(`Done — ${linkStats.broken} broken link(s), ${validationErrors.length} validation error(s).`);
  if (validationErrors.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error('[sync] Fatal error:', error);
  process.exitCode = 1;
});
