#!/usr/bin/env node
/**
 * AISpecLab — free automatic promotion on accounts we own.
 *
 *   Bluesky: today's news issue, plus one guide every 3 days.
 *   Dev.to:  one guide a week (published under DEVTO_ORG_ID, otherwise left as a draft).
 *
 * What was already posted is read back from each platform, so re-running never duplicates.
 * A platform without its secrets is skipped. Reddit, Hacker News and GeekNews are
 * deliberately absent: they forbid or punish automated self-promotion.
 *
 * Secrets: BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, DEVTO_API_KEY, DEVTO_ORG_ID (optional).
 * Usage:   node scripts/post-social.mjs [--dry-run]
 */

import fs from 'node:fs';
import {
  blueskyRecord,
  daysSince,
  devtoArticle,
  guidePost,
  newsPost,
  newsUrl,
  nextCampaignPost,
  nextGuide,
  stripTracking,
  withUtm,
} from './lib/social-posts.mjs';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://aispeclab.com').replace(/\/+$/, '');
const DRY_RUN = process.argv.includes('--dry-run');
const env = (name) => (process.env[name] || '').trim();
const issue = JSON.parse(fs.readFileSync('src/data/news.json', 'utf8')).issues[0];
const guides = JSON.parse(fs.readFileSync('src/data/guides.json', 'utf8'));

async function request(url, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'User-Agent': 'AISpecLabBot/1.0', Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}

const isLive = async (url) => (await fetch(url, { signal: AbortSignal.timeout(20000) })).ok;

async function postToBluesky() {
  const xrpc = 'https://bsky.social/xrpc';
  const session = await request(`${xrpc}/com.atproto.server.createSession`, {
    method: 'POST',
    body: { identifier: env('BLUESKY_HANDLE').replace(/^@/, ''), password: env('BLUESKY_APP_PASSWORD') },
  });
  const headers = { Authorization: `Bearer ${session.accessJwt}` };

  // Ensure the Bluesky profile bio is populated so visitors know what AISpecLab does.
  if (!DRY_RUN) {
    try {
      const existing = await request(
        `${xrpc}/com.atproto.repo.getRecord?repo=${encodeURIComponent(session.did)}&collection=app.bsky.actor.profile&rkey=self`,
        { headers },
      ).catch(() => null);
      const val = existing?.value || { $type: 'app.bsky.actor.profile' };
      if (!String(val.description || '').trim()) {
        await request(`${xrpc}/com.atproto.repo.putRecord`, {
          method: 'POST',
          headers,
          body: {
            repo: session.did,
            collection: 'app.bsky.actor.profile',
            rkey: 'self',
            record: {
              ...val,
              $type: 'app.bsky.actor.profile',
              displayName: val.displayName || 'AISpecLab',
              description:
                'Check which Local AI models fit your Mac, RTX GPU, laptop, or phone — 100% locally in your browser. Zero upload. Free specs & comparisons: https://aispeclab.com/en/',
            },
          },
        });
        console.log('[social] Bluesky profile bio initialized.');
      }
    } catch (err) {
      console.warn(`[social] Bluesky bio sync skipped: ${err.message}`);
    }
  }

  const { records } = await request(
    `${xrpc}/com.atproto.repo.listRecords?repo=${encodeURIComponent(session.did)}&collection=app.bsky.feed.post&limit=100`,
    { headers },
  );
  const posted = records
    .map((r) => ({ url: r.value?.embed?.external?.uri, at: r.value?.createdAt }))
    .filter((r) => r.url);
  const urls = posted.map((p) => p.url);
  const normalizedUrls = new Set(urls.map((u) => stripTracking(u)));

  const queue = [];
  if (daysSince([issue.date]) <= 1 && !normalizedUrls.has(stripTracking(newsUrl(issue, SITE)))) {
    const p = newsPost(issue, SITE);
    queue.push({
      ...p,
      tags: ['AI', 'LocalAI', 'AINews'],
      url: withUtm(p.url, { source: 'bluesky', medium: 'social', campaign: 'bluesky_daily', content: 'news' }),
    });
  }
  const guide = nextGuide(guides, urls, SITE);
  if (guide && daysSince(posted.filter((p) => p.url.includes('/guides/')).map((p) => p.at)) >= 3) {
    const p = guidePost(guide, SITE);
    queue.push({
      ...p,
      tags: ['LocalAI', 'LocalLLM', 'Hardware'],
      url: withUtm(p.url, { source: 'bluesky', medium: 'social', campaign: 'bluesky_daily', content: 'guide' }),
    });
  }

  // Rotate curated device-comparison & search Shorts spotlights (at most 1 per day).
  const campaignDates = posted
    .filter((p) => /\/(shorts|mac|rtx|laptop|iphone|galaxy|android)\//.test(p.url))
    .map((p) => p.at);
  const campaign = nextCampaignPost(urls, SITE);
  const hoursSinceCampaign = campaignDates.length
    ? (Date.now() - Math.max(...campaignDates.map((d) => Date.parse(d)))) / 3600000
    : Infinity;
  if (campaign && hoursSinceCampaign >= 20) {
    queue.push(campaign);
  }

  for (const post of queue) {
    const checkUrl = stripTracking(post.url).split('#')[0];
    if (!(await isLive(checkUrl))) throw new Error(`Page is not live: ${checkUrl}`);
    if (DRY_RUN) {
      console.log(`[social] dry run, Bluesky would post ${post.url}`);
      continue;
    }
    await request(`${xrpc}/com.atproto.repo.createRecord`, {
      method: 'POST',
      headers,
      body: { repo: session.did, collection: 'app.bsky.feed.post', record: blueskyRecord(post, new Date().toISOString()) },
    });
    console.log(`[social] Bluesky posted ${post.url}`);
  }
  if (queue.length === 0) console.log('[social] Bluesky: nothing new to post.');
}

async function postToDevto() {
  const headers = { 'api-key': env('DEVTO_API_KEY'), Accept: 'application/vnd.forem.api-v1+json' };
  const mine = await request('https://dev.to/api/articles/me/all?per_page=1000', { headers });
  // Drafts carry no date, so an unpublished one means "wait until it is reviewed".
  if (mine.some((a) => !a.published && a.canonical_url?.startsWith(SITE))) {
    console.log('[social] Dev.to: a draft is still waiting for review.');
    return;
  }
  const guide = nextGuide(guides, mine.map((a) => a.canonical_url), SITE);
  if (!guide || daysSince(mine.map((a) => a.published_at).filter(Boolean)) < 7) {
    console.log('[social] Dev.to: nothing due this week.');
    return;
  }
  const body = devtoArticle(guide, SITE, env('DEVTO_ORG_ID') || null);
  if (DRY_RUN) {
    console.log(`[social] dry run, Dev.to would create ${body.article.canonical_url}`);
    return;
  }
  await request('https://dev.to/api/articles', { method: 'POST', headers, body });
  console.log(`[social] Dev.to ${body.article.published ? 'published' : 'draft saved'}: ${body.article.canonical_url}`);
}

const platforms = [
  ['Bluesky', ['BLUESKY_HANDLE', 'BLUESKY_APP_PASSWORD'], postToBluesky],
  ['Dev.to', ['DEVTO_API_KEY'], postToDevto],
];
let failed = false;
for (const [name, secrets, run] of platforms) {
  const missing = secrets.filter((s) => !env(s));
  if (missing.length) {
    console.log(`[social] ${name} skipped: ${missing.join(', ')} not set.`);
    continue;
  }
  try {
    await run();
  } catch (err) {
    failed = true;
    console.error(`[social] ${name} FAILED: ${err.message}`);
  }
}
process.exitCode = failed ? 1 : 0;
