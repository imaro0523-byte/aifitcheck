/** Pure builders for Bluesky and Dev.to posts (no network, no secrets). */

const BLUESKY_LIMIT = 300;
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

function clip(text, max) {
  const chars = [...segmenter.segment(text)].map((s) => s.segment);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

export const newsUrl = (issue, site) => `${site}/en/news/${issue.slug}/`;
export const guideUrl = (guide, site) => `${site}/en/guides/${guide.slug}/`;

/** Appends UTM tracking parameters without clobbering existing query params or hash fragments. */
export function withUtm(rawUrl, { source, medium = 'social', campaign, content }) {
  const parsed = new URL(rawUrl);
  if (source) parsed.searchParams.set('utm_source', source);
  if (medium) parsed.searchParams.set('utm_medium', medium);
  if (campaign) parsed.searchParams.set('utm_campaign', campaign);
  if (content) parsed.searchParams.set('utm_content', content);
  return parsed.toString();
}

/** Strips utm_* query params while keeping functional query params and hash fragments for deduplication. */
export function stripTracking(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.toLowerCase().startsWith('utm_')) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Curated device-comparison and search-demand Shorts campaign posts for Bluesky.
 * All numbers match AISpecLab's calculator estimates and verified campaign drafts.
 */
export const DEVICE_CAMPAIGN_POSTS = [
  {
    id: 'mini',
    campaign: 'device_fit_en',
    content: 'mini',
    path: '/en/shorts/#clip-mini',
    title: 'Which local coding LLM fits a 16GB Mac mini M4?',
    description: 'Qwen2.5 Coder 14B takes ~9.8 GB for a short review and ~13.3 GB at 32K context. Compare 16GB vs 24GB estimates.',
    text: 'Which local coding LLM fits a Mac mini M4 16GB? Qwen2.5 Coder 14B takes ~9.8 GB for one function, rising to ~13.3 GB at 32K context (over the 11.2 GB AI budget). Compare 16GB vs 24GB estimates:',
  },
  {
    id: '4060',
    campaign: 'device_fit_en',
    content: '4060',
    path: '/en/shorts/#clip-4060',
    title: 'Can an RTX 4060 8GB run Gemma 4 12B?',
    description: 'After a 1 GB display reserve, Gemma 4 12B (~8.2 GB) exceeds 7 GB VRAM by 1.2 GB. Compare RTX 4060 8GB vs RTX 3060 12GB.',
    text: 'Can an RTX 4060 8GB run Gemma 4 12B? After a 1 GB display reserve, 8.2 GB spills ~1.2 GB over the 7 GB VRAM budget into system RAM. Try Qwen3.5 9B for short chats or compare against RTX 3060 12GB:',
  },
  {
    id: 'air',
    campaign: 'mac_fit_en',
    content: 'air',
    path: '/en/mac/?mac=macbook-air-m4-16gb&compare=macbook-air-m4-24gb&task=coding&context=long',
    title: '16GB vs 24GB MacBook Air M4 for local coding',
    description: 'Long-context coding with Qwen2.5 Coder 14B needs ~13.3 GB: 2.1 GB short on 16GB Air (11.2 GB budget), fits 24GB Air (16.8 GB).',
    text: '16GB vs 24GB MacBook Air for local coding: Qwen2.5 Coder 14B at Q4_K_M needs ~9.8 GB for short prompts and ~13.3 GB for long code context. Our M4 Air budgets are 11.2 GB vs 16.8 GB. Side-by-side:',
  },
  {
    id: '5090',
    campaign: 'device_fit_en',
    content: '5090',
    path: '/en/shorts/#clip-5090',
    title: 'Will Qwen4 35B fit entirely on an RTX 5090 32GB?',
    description: 'UD-Q4_K_M weights plus lookup table need ~36.5 GB. Gemma 4 31B needs ~19.5 GB for short chats.',
    text: 'Will Qwen4 35B fit entirely on an RTX 5090 32GB? Loading both UD-Q4_K_M weights and the lookup table needs ~36.5 GB. Use partial offload/SSD streaming, or run Gemma 4 31B (~19.5 GB). Full breakdown:',
  },
  {
    id: 'oneplus',
    campaign: 'device_fit_en',
    content: 'oneplus',
    path: '/en/shorts/#clip-oneplus',
    title: 'OnePlus 15 (16GB) vs Xiaomi 18 Pro (12GB) for offline AI',
    description: 'Gemma 4 E4B fits both for short chats, but at 32K (~7.3 GB) it exceeds the 12GB phone budget (7.2 GB).',
    text: 'OnePlus 15 16GB vs Xiaomi 18 Pro 12GB for offline AI: Gemma 4 E4B fits both for short chats, but at 32K context (~7.3 GB) it nudges past Xiaomi 12GB’s 7.2 GB AI budget. Compare Android phones:',
  },
  {
    id: 'laptop',
    campaign: 'local_ai_devices',
    content: 'laptop',
    path: '/en/laptop/?device=intel-iris-xe&compare=amd-radeon-890m',
    title: 'No dedicated GPU? Local AI on a 16GB laptop',
    description: 'With integrated graphics (~8 GB budget), Qwen3.5 9B needs ~6.2 GB for short chats and ~8.7 GB for long prompts.',
    text: 'No dedicated GPU on a 16GB laptop? With integrated graphics (~8 GB AI budget), Qwen3.5 9B needs ~6.2 GB for short chats and ~8.7 GB for long PDFs. Adjust RAM and compare laptops:',
  },
  {
    id: 'iphone',
    campaign: 'local_ai_devices',
    content: 'iphone',
    path: '/en/iphone/?device=iphone-17&compare=iphone-18-pro-max',
    title: 'Can the base iPhone 17 run AI offline?',
    description: 'With 4.8 GB budgeted out of 8 GB RAM, Qwen3.5 2B needs ~1.9 GB for short offline prompts.',
    text: 'Offline AI on a base iPhone 17: with 4.8 GB budgeted out of 8 GB RAM, Qwen3.5 2B needs ~1.9 GB for short prompts in airplane mode. Compare iPhone models and compatible apps:',
  },
  {
    id: 'galaxy',
    campaign: 'local_ai_devices',
    content: 'galaxy',
    path: '/en/galaxy/?device=galaxy-s26-ultra-12gb&compare=galaxy-s26-ultra-16gb',
    title: 'Galaxy S26 Ultra: 12GB vs 16GB for local AI',
    description: '60% RAM budget leaves 7.2 GB or 9.6 GB for AI; Gemma 4 E4B needs ~5.7 GB for short chats.',
    text: 'Galaxy S26 Ultra 12GB vs 16GB for local AI: our 60% RAM budget leaves 7.2 GB vs 9.6 GB. Gemma 4 E4B clears both for short chats (~5.7 GB), with extra headroom on 16GB for long context:',
  },
  {
    id: 'studio',
    campaign: 'mac_fit_en',
    content: 'studio',
    path: '/en/mac/?mac=mac-studio-m5-max-128gb',
    title: 'Does a 128GB Mac Studio replace Claude?',
    description: 'Llama 3.3 70B at Q4_K_M needs ~43 GB on short chats. Compare local models vs cloud intelligence scores.',
    text: 'Does a 128GB Mac Studio replace Claude? Llama 3.3 70B at Q4_K_M uses ~43 GB on short chats. Compare local speed estimates and benchmark gaps against cloud models:',
  },
  {
    id: 'redmi',
    campaign: 'device_fit_en',
    content: 'redmi',
    path: '/en/shorts/#clip-redmi',
    title: 'REDMI Note 15 Pro+ 8GB vs POCO F8 Ultra 12GB for Gemma',
    description: 'Excluding virtual RAM gives 4.8 GB vs 7.2 GB budgets. E4B (~5.7 GB) fits POCO; E2B runs on both.',
    text: 'Offline Gemma on 8GB vs 12GB Android phones: excluding virtual RAM leaves 4.8 GB (REDMI Note 15 Pro+) vs 7.2 GB (POCO F8 Ultra). E4B needs ~5.7 GB; E2B fits both. Compare Android specs:',
  },
];

export function campaignPost(entry, site) {
  const baseUrl = `${site}${entry.path}`;
  const topicTag =
    entry.id === 'mini' || entry.id === 'air' || entry.id === 'studio'
      ? 'AppleSilicon'
      : entry.id === '4060' || entry.id === '5090'
        ? 'RTX'
        : entry.id === 'oneplus' || entry.id === 'galaxy' || entry.id === 'redmi'
          ? 'Android'
          : entry.id === 'iphone'
            ? 'iPhone'
            : 'Hardware';
  return {
    id: entry.id,
    text: clip(entry.text, BLUESKY_LIMIT),
    tags: ['LocalAI', 'LocalLLM', topicTag],
    url: withUtm(baseUrl, {
      source: 'bluesky',
      medium: 'social',
      campaign: entry.campaign,
      content: entry.content,
    }),
    canonicalUrl: baseUrl,
    title: entry.title,
    description: entry.description,
  };
}

export function nextCampaignPost(postedUrls, site) {
  const posted = new Set(postedUrls.map((u) => stripTracking(u)));
  const entry = DEVICE_CAMPAIGN_POSTS.find((e) => !posted.has(stripTracking(`${site}${e.path}`)));
  return entry ? campaignPost(entry, site) : null;
}

export function newsPost(issue, site) {
  const lines = issue.stories.slice(0, 3).map((s) => `• ${clip(s.headline.en, 85)}`);
  return {
    text: clip(['AI news, checked against the original sources:', '', ...lines].join('\n'), BLUESKY_LIMIT),
    url: newsUrl(issue, site),
    title: issue.title.en,
    description: issue.subtitle.en,
  };
}

export function guidePost(guide, site) {
  return {
    text: clip(guide.summary.en, BLUESKY_LIMIT),
    url: guideUrl(guide, site),
    title: guide.title.en,
    description: guide.keyTakeaways?.en?.[0] || guide.summary.en,
  };
}

/** Extract Bluesky ATProto UTF-8 byte-offset hashtag facets so posts surface in tag feeds. */
export function extractHashtagFacets(text) {
  const facets = [];
  const encoder = new TextEncoder();
  const re = /(^|[\s\n])#([A-Za-z][A-Za-z0-9_]{1,40})/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const hashCharIdx = m.index + m[1].length;
    const tag = m[2];
    const byteStart = encoder.encode(text.slice(0, hashCharIdx)).length;
    const byteEnd = byteStart + encoder.encode(`#${tag}`).length;
    facets.push({
      index: { byteStart, byteEnd },
      features: [{ $type: 'app.bsky.richtext.facet#tag', tag }],
    });
  }
  return facets;
}

/** Appends space-separated hashtags if they fit inside Bluesky's 300-grapheme limit. */
export function appendTags(text, tags = []) {
  const clean = (tags || []).filter(Boolean).map((t) => (t.startsWith('#') ? t : `#${t}`));
  if (!clean.length) return clip(text, BLUESKY_LIMIT);
  const tagLine = clean.join(' ');
  const reserve = [...segmenter.segment(`\n\n${tagLine}`)].length;
  if (reserve >= BLUESKY_LIMIT - 40) return clip(text, BLUESKY_LIMIT);
  const body = clip(text, BLUESKY_LIMIT - reserve);
  return `${body}\n\n${tagLine}`;
}

export function blueskyRecord(post, createdAt) {
  const text = post.tags?.length ? appendTags(post.text, post.tags) : clip(post.text, BLUESKY_LIMIT);
  const facets = extractHashtagFacets(text);
  return {
    $type: 'app.bsky.feed.post',
    text,
    langs: ['en'],
    createdAt,
    ...(facets.length ? { facets } : {}),
    embed: {
      $type: 'app.bsky.embed.external',
      external: { uri: post.url, title: clip(post.title, 200), description: clip(post.description, 250) },
    },
  };
}

export function nextGuide(guides, postedUrls, site) {
  const posted = new Set(postedUrls.map((u) => stripTracking(u)));
  return (
    [...guides]
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .find((g) => !posted.has(stripTracking(guideUrl(g, site)))) || null
  );
}

export function daysSince(dates, now = Date.now()) {
  if (dates.length === 0) return Infinity;
  return Math.floor((now - Math.max(...dates.map((d) => Date.parse(d)))) / 86400000);
}

function markdownTable({ caption, headers, rows }) {
  const line = (cells) => `| ${cells.map((c) => String(c).replace(/\|/g, '\\|')).join(' | ')} |`;
  return [`**${caption.en}**`, '', line(headers.en), line(headers.en.map(() => '---')), ...rows.map((r) => line(r.en))].join('\n');
}

const DEVTO_TAG = 'abotwrotethis';

/**
 * A guide this script saved and the owner has not reviewed yet. DEV also imports our RSS feed as a new
 * draft every day: a title and one line, without this tag. Those must not hold the queue up.
 */
const savedByUs = (a) => [a.tag_list ?? a.tags ?? []].flat().join(',').split(/,\s*/).includes(DEVTO_TAG);

export const guideAwaitingReview = (articles) => articles.find((a) => !a.published && savedByUs(a)) || null;

/** Addresses that already have a real article, so an imported stub does not count as the guide. */
export const devtoCovered = (articles) => articles.filter((a) => a.published || savedByUs(a)).map((a) => a.canonical_url).filter(Boolean);

/**
 * DEV allows AI-assisted articles only when disclosed, and company-blog cross-posts only
 * under the company's own organization. Without an organization id this stays a draft.
 */
export function devtoArticle(guide, site, organizationId) {
  const body = [
    `*Written with AI assistance for [AISpecLab](${site}). Speeds and memory figures are estimates or vendor specs unless a source is named; corrections are welcome.*`,
    guide.summary.en,
    ['## Key points', '', ...guide.keyTakeaways.en.map((t) => `- ${t}`)].join('\n'),
    guide.comparisonTable ? markdownTable(guide.comparisonTable) : '',
    ...guide.sections.map((s) => [`## ${s.heading.en}`, ...s.paragraphs.en].join('\n\n')),
  ];
  return {
    article: {
      title: guide.title.en,
      body_markdown: body.filter(Boolean).join('\n\n'),
      description: clip(guide.summary.en, 150),
      tags: `ai, hardware, llm, ${DEVTO_TAG}`,
      canonical_url: guideUrl(guide, site),
      published: Boolean(organizationId),
      ...(organizationId ? { organization_id: Number(organizationId) } : {}),
    },
  };
}
