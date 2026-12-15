#!/usr/bin/env node
/**
 * AISpecLab — IndexNow Instant Global Search Engine Indexing
 *
 * Pings https://api.indexnow.org/indexnow (100% free, no API key / no CAPTCHA)
 * which immediately notifies Bing, ChatGPT Search, Microsoft Copilot,
 * DuckDuckGo, Yandex, Seznam, and Naver-linked search crawlers.
 *
 * Usage:
 *   node scripts/ping-indexnow.mjs
 *   node scripts/ping-indexnow.mjs --dry-run
 */

import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://aispeclab.com').replace(/\/+$/, '');
const HOST = new URL(SITE_URL).host;
const INDEXNOW_KEY = 'a15ec1ab2026f9d4c8e7b3a05421e9c2';
const KEY_LOCATION = `${SITE_URL}/${INDEXNOW_KEY}.txt`;
const DRY_RUN = process.argv.includes('--dry-run');

const LOCALES = [
  'en',
  'ko',
  'ja',
  'zh-cn',
  'zh-tw',
  'vi',
  'id',
  'th',
  'es',
  'hi',
  'ar',
  'fr',
  'de',
  'pt',
  'it',
];
const PRIORITY_LOCALES = ['en', 'ko', 'ja', 'zh-cn', 'zh-tw', 'vi', 'id', 'th', 'es'];
const CORE_PATHS = ['', 'rankings/', 'roi/', 'trends/', 'news/', 'cloud-ai/', 'guides/'];
const PRIORITY_DEVICES = [
  'nvidia-dgx-spark-128gb',
  'mac-mini-m4-24gb',
  'mac-mini-m4-pro-64gb',
  'mac-studio-m5-max-128gb',
  'rtx-5090-32gb',
  'rtx-4060-8gb',
  'rtx-3060-12gb',
  'macbook-air-m4-16gb',
];

function collectUrls() {
  const urls = new Set([`${SITE_URL}/`]);

  // All 10 locales x core hubs (70 URLs)
  for (const lang of LOCALES) {
    for (const p of CORE_PATHS) {
      urls.add(`${SITE_URL}/${lang}/${p}`);
    }
  }

  // Latest 5 news issues x priority locales
  try {
    const news = JSON.parse(fs.readFileSync(path.resolve('src/data/news.json'), 'utf8'));
    for (const issue of (news.issues || []).slice(0, 5)) {
      for (const lang of PRIORITY_LOCALES) {
        urls.add(`${SITE_URL}/${lang}/news/${issue.slug}/`);
      }
    }
  } catch {
    // non-fatal
  }

  // Top viral hardware pages x priority locales
  for (const slug of PRIORITY_DEVICES) {
    for (const lang of PRIORITY_LOCALES) {
      urls.add(`${SITE_URL}/${lang}/device/${slug}/`);
    }
  }

  // All editorial guides x EN + KO
  try {
    const guides = JSON.parse(fs.readFileSync(path.resolve('src/data/guides.json'), 'utf8'));
    for (const g of guides.slice(0, 15)) {
      urls.add(`${SITE_URL}/en/guides/${g.slug}/`);
      urls.add(`${SITE_URL}/ko/guides/${g.slug}/`);
    }
  } catch {
    // non-fatal
  }

  return [...urls];
}

async function main() {
  const urlList = collectUrls();
  console.log(`[indexnow] Host: ${HOST} | Key: ${KEY_LOCATION} | URLs: ${urlList.length}`);

  if (DRY_RUN) {
    console.log('[indexnow] --dry-run sample URLs:', urlList.slice(0, 10));
    return;
  }

  // Verify the key file is actually live before pinging IndexNow
  const keyCheck = await fetch(KEY_LOCATION);
  const keyText = (await keyCheck.text()).trim();
  if (!keyCheck.ok || keyText !== INDEXNOW_KEY) {
    console.error(
      `[indexnow] Key file not yet live at ${KEY_LOCATION} (HTTP ${keyCheck.status}). Wait for Cloudflare Pages deploy and re-run.`
    );
    process.exit(1);
  }

  const payload = {
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  };

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });

  const body = await res.text();
  if (res.status === 200 || res.status === 202) {
    console.log(`[indexnow] SUCCESS (HTTP ${res.status}): submitted ${urlList.length} URLs to global IndexNow network!`);
  } else {
    console.error(`[indexnow] FAILED (HTTP ${res.status}): ${body.slice(0, 300)}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[indexnow] Error:', err);
  process.exit(1);
});
