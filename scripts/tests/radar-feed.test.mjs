import test from 'node:test';
import assert from 'node:assert/strict';
import { reasonsToWait, withRadarFeed } from '../lib/radar-feed.mjs';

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

test('an empty or missing box waits for a person', () => {
  assert.equal(reasonsToWait(RANKINGS, { ...RANKINGS, trendingFromApis: { hfTrendingLocal: [], openRouterNewest: [] } }).length, 1);
  assert.equal(reasonsToWait(RANKINGS, { lastSynced: '2026-12-22', entries: RANKINGS.entries }).length, 1);
});
