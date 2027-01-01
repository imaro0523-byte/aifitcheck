/**
 * The popularity box on /rankings/ (`trendingFromApis`) and the rule that lets the 6-hour radar
 * publish it without a person. Pure functions; `sync-ai-data.mjs` and `check-radar-change.mjs` use them.
 */

export const BIG6_HF_ORGS = [
  'meta-models',
  'meta-llama',
  'deepseek-ai',
  'Qwen',
  'google',
  'moonshotai',
  'mistralai',
];

export const FRONTIER_PROVIDERS = [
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

/**
 * The models shown in the box: first list first, no repeats, at most eight. Accounts we do not follow
 * are left out here, because one of them would make `reasonsToWait` hold back every other number too.
 */
export function popularityBox(...lists) {
  const box = new Map();
  for (const m of lists.flat()) {
    const id = String(m?.id || '');
    const key = id.toLowerCase();
    if (!BIG6_HF_ORGS.includes(id.split('/')[0]) || box.has(key)) continue;
    box.set(key, { id, likes: m.likes ?? null, downloads: m.downloads ?? null, url: `https://huggingface.co/${id}` });
    if (box.size >= 8) break;
  }
  return [...box.values()];
}

/** Puts new numbers in the box. `lastSynced` stays: the page shows it as the date of the ranking, and nothing was re-ranked. */
export function withRadarFeed(rankings, feed) {
  if (JSON.stringify(rankings.trendingFromApis || {}) === JSON.stringify(feed)) return { changed: false, rankings };
  return { changed: true, rankings: { ...rankings, trendingFromApis: feed } };
}

/** Drops the models listed in `scripts/radar-ignore.json`, which we looked at and chose not to rank. */
export function withoutIgnored(models, ignored) {
  const ids = new Set(ignored.map((m) => m.id));
  return models.filter((m) => !ids.has(String(m.id).toLowerCase().split(':')[0]));
}

/** Why a radar change has to wait for a person. An empty list means it may merge by itself. */
export function reasonsToWait(before, after) {
  const { trendingFromApis: _old, ...restBefore } = before;
  const { trendingFromApis: feed, ...restAfter } = after;
  const reasons = [];
  if (JSON.stringify(restBefore) !== JSON.stringify(restAfter)) reasons.push('something other than the popularity box changed');
  if (!feed?.hfTrendingLocal?.length) return [...reasons, 'the popularity box is empty'];
  const strangers = [
    ...feed.hfTrendingLocal.filter((m) => !BIG6_HF_ORGS.includes(m.id.split('/')[0]) || m.url !== `https://huggingface.co/${m.id}`),
    ...(feed.openRouterNewest || []).filter((m) => !FRONTIER_PROVIDERS.includes(m.id.split('/')[0])),
  ];
  if (strangers.length) reasons.push(`not from a company we follow: ${strangers.map((m) => m.id).join(', ')}`);
  return reasons;
}
