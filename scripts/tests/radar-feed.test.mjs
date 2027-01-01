import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { popularityBox, reasonsToWait, withRadarFeed, withoutIgnored } from '../lib/radar-feed.mjs';

const hf = (id, downloads = 1000) => ({ id, likes: 5, downloads, url: `https://huggingface.co/${id}` });
const FEED = { hfTrendingLocal: [hf('google/gemma-x')], openRouterNewest: [{ id: 'openai/gpt-x', name: 'GPT X' }] };
const RANKINGS = {
  lastSynced: '2026-12-22',
  entries: [{ slug: 'a', rank: 1 }],
  trendingFromApis: FEED,
};
const fresh = (over = {}) => ({ ...FEED, hfTrendingLocal: [hf('google/gemma-x', 2000)], ...over });

test('new numbers change the popularity box only, never the ranking date', () => {
  const { changed, rankings } = withRadarFeed(RANKINGS, fresh());
  assert.equal(changed, true);
  assert.equal(rankings.lastSynced, '2026-12-22');
  assert.deepEqual(rankings.entries, RANKINGS.entries);
  assert.equal(rankings.trendingFromApis.hfTrendingLocal[0].downloads, 2000);
  assert.deepEqual(Object.keys(rankings), Object.keys(RANKINGS));
});

test('the same numbers are not a change', () => {
  assert.equal(withRadarFeed(RANKINGS, structuredClone(FEED)).changed, false);
});

test('a numbers-only change may merge by itself', () => {
  assert.deepEqual(reasonsToWait(RANKINGS, withRadarFeed(RANKINGS, fresh()).rankings), []);
});

test('anything beyond the popularity box waits for a person', () => {
  const next = withRadarFeed(RANKINGS, fresh()).rankings;
  assert.equal(reasonsToWait(RANKINGS, { ...next, lastSynced: '2026-12-24' }).length, 1);
  assert.equal(reasonsToWait(RANKINGS, { ...next, entries: [{ slug: 'b', rank: 1 }] }).length, 1);
  assert.equal(reasonsToWait(RANKINGS, { ...next, extra: 1 }).length, 1);
});

test('models from accounts we do not follow wait for a person', () => {
  const by = (over) => reasonsToWait(RANKINGS, withRadarFeed(RANKINGS, fresh(over)).rankings).length;
  assert.equal(by({ hfTrendingLocal: [hf('google/gemma-x'), hf('someone/anything')] }), 1);
  assert.equal(by({ hfTrendingLocal: [hf('google-fan/gemma-x')] }), 1);
  assert.equal(by({ hfTrendingLocal: [{ ...hf('google/gemma-x'), url: 'https://example.com/' }] }), 1);
  assert.equal(by({ openRouterNewest: [{ id: 'someone/gpt-x', name: 'GPT X' }] }), 1);
});

test('a trending model from an account we do not follow is left out instead of holding back the box', () => {
  const box = popularityBox([{ id: 'google/gemma-x', likes: 5, downloads: 9 }], [{ id: 'someone/anything' }, { id: 'Qwen/qwen-x' }]);
  assert.deepEqual(box.map((m) => m.id), ['google/gemma-x', 'Qwen/qwen-x']);
  assert.deepEqual(box[1], { id: 'Qwen/qwen-x', likes: null, downloads: null, url: 'https://huggingface.co/Qwen/qwen-x' });
  assert.deepEqual(reasonsToWait(RANKINGS, withRadarFeed(RANKINGS, fresh({ hfTrendingLocal: box })).rankings), []);
});

test('the box keeps the first of each model and at most eight', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ id: `google/m${i}`, downloads: i }));
  const box = popularityBox(many, [{ id: 'Google/M0', downloads: 99 }]);
  assert.equal(box.length, 8);
  assert.equal(popularityBox(many.slice(0, 1), [{ id: 'google/M0', downloads: 99 }])[0].downloads, 0);
});

test('an empty or missing box waits for a person', () => {
  assert.equal(reasonsToWait(RANKINGS, { ...RANKINGS, trendingFromApis: { hfTrendingLocal: [], openRouterNewest: [] } }).length, 1);
  assert.equal(reasonsToWait(RANKINGS, { lastSynced: '2026-12-22', entries: RANKINGS.entries }).length, 1);
});

const IGNORED = JSON.parse(readFileSync(new URL('../radar-ignore.json', import.meta.url), 'utf8'));

test('models we chose not to rank are left out of the list, new ones stay', () => {
  const found = [{ id: 'openai/gpt-6.2-cyber' }, { id: 'google/Lyria-4:free' }, { id: 'openai/gpt-7' }];
  assert.deepEqual(withoutIgnored(found, IGNORED).map((m) => m.id), ['openai/gpt-7']);
});

test('a sibling of an ignored model is still reported', () => {
  assert.equal(withoutIgnored([{ id: 'google/gmr-v5' }, { id: 'openai/gpt-6.2' }], IGNORED).length, 2);
});

test('every ignored model says why', () => {
  assert.ok(IGNORED.length > 0);
  for (const m of IGNORED) assert.ok(m.id === m.id.toLowerCase() && m.id.includes('/') && m.why, JSON.stringify(m));
});
