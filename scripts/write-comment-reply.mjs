#!/usr/bin/env node
/** One comment as JSON on stdin, a checked reply as JSON on stdout. Called by feedback_triage.py. */
import { askAi, searchWeb } from './lib/ask-ai.mjs';
import { readPages, researchPrompt, writeReply } from './lib/comment-reply.mjs';
import { extractArticleText, isReadableUrl } from './lib/news-grounding.mjs';

const AGENT = { 'User-Agent': 'Mozilla/5.0 (compatible; ShortsNewsReader/1.0)' };

/** No addresses inside this network, no forums or social media. */
function mustBePublic(url) {
  if (!isReadableUrl(url) || !/\.[a-z]{2,}$/i.test(new URL(url).hostname)) throw new Error('not a public page');
}

async function read(url) {
  mustBePublic(url);
  const res = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  mustBePublic(res.url); // search results are often redirects
  return { url: res.url, text: extractArticleText(await res.text()) };
}

async function research(input) {
  const { json } = await searchWeb(researchPrompt(input));
  const pages = await readPages(json, read);
  for (const p of pages) console.error(`[reply] ${p.text.length} characters from ${p.url}`);
  console.error(`[reply] looked up: ${json.question} -> ${pages.map((p) => p.url).join(' ') || 'nothing readable'}`);
  return pages;
}

let raw = '';
for await (const chunk of process.stdin.setEncoding('utf8')) raw += chunk;
try {
  const input = JSON.parse(raw);
  if (input.sourceUrl && isReadableUrl(input.sourceUrl)) {
    input.article = (await read(input.sourceUrl)).text;
  }
  process.stdout.write(JSON.stringify(await writeReply(input, askAi, research)));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
