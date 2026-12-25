/** Offline test: the feeds must carry real publication dates, not the time of the last build. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const repo = path.resolve(import.meta.dirname, '../..');

test('feed items keep the date they were published', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rss-'));
  try {
    fs.cpSync(path.join(repo, 'src/data'), path.join(dir, 'src/data'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'public'));
    execFileSync(process.execPath, [path.join(repo, 'scripts/generate-rss.mjs')], { cwd: dir, stdio: 'ignore' });
    const { issues } = JSON.parse(fs.readFileSync(path.join(dir, 'src/data/news.json'), 'utf8'));

    for (const feed of ['rss.xml', 'rss-ko.xml', 'rss-en.xml']) {
      const xml = fs.readFileSync(path.join(dir, 'public', feed), 'utf8');
      const items = [...xml.matchAll(/<item>[\s\S]*?<\/item>/g)].map(([x]) => x);
      const old = items.find((x) => x.includes(`/news/${issues[5].slug}/`));
      const day = new Date(Date.parse(old.match(/<pubDate>(.*?)<\/pubDate>/)[1]) + 9 * 3600e3).toISOString().slice(0, 10);
      assert.equal(day, issues[5].date, feed);
      const undated = items.find((x) => /<link>[^<]*\/rankings\/<\/link>/.test(x));
      assert.ok(undated && !undated.includes('<pubDate>'), `${feed}: a page without a publication date claims one`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
