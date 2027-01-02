#!/usr/bin/env node
/** One comment as JSON on stdin, a checked reply as JSON on stdout. Called by feedback_triage.py. */
import { askAi } from './lib/ask-ai.mjs';
import { writeReply } from './lib/comment-reply.mjs';
import { extractArticleText, isReadableUrl } from './lib/news-grounding.mjs';

let raw = '';
for await (const chunk of process.stdin.setEncoding('utf8')) raw += chunk;
try {
  const input = JSON.parse(raw);
  if (input.sourceUrl && isReadableUrl(input.sourceUrl)) {
    const res = await fetch(input.sourceUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ShortsNewsReader/1.0)' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`the article could not be read: HTTP ${res.status}`);
    input.article = extractArticleText(await res.text());
  }
  process.stdout.write(JSON.stringify(await writeReply(input, askAi)));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
