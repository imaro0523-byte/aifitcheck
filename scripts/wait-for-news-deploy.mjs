#!/usr/bin/env node
/** Waits until the newest news issue, including its last story, is live on the site. */
import fs from 'node:fs';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://aispeclab.com').replace(/\/+$/, '');
const issue = JSON.parse(fs.readFileSync('src/data/news.json', 'utf8')).issues[0];
const url = `${SITE}/en/news/${issue.slug}/`;
const lastSource = issue.stories.at(-1).sourceUrl.replace(/&/g, '&amp;');
const deadline = Date.now() + 12 * 60 * 1000;

for (;;) {
  const page = await fetch(`${url}?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) })
    .then((r) => (r.ok ? r.text() : ''))
    .catch(() => '');
  if (page.includes(lastSource)) {
    console.log(`Live: ${url}`);
    break;
  }
  if (Date.now() > deadline) {
    console.error(`Still not live after 12 minutes: ${url}`);
    process.exit(1);
  }
  await new Promise((resolve) => setTimeout(resolve, 20000));
}
