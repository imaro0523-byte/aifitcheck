/** Pure builders for Bluesky and Dev.to posts (no network, no secrets). */

const BLUESKY_LIMIT = 300;
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

function clip(text, max) {
  const chars = [...segmenter.segment(text)].map((s) => s.segment);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

export const newsUrl = (issue, site) => `${site}/en/news/${issue.slug}/`;
export const guideUrl = (guide, site) => `${site}/en/guides/${guide.slug}/`;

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

export function blueskyRecord(post, createdAt) {
  return {
    $type: 'app.bsky.feed.post',
    text: post.text,
    langs: ['en'],
    createdAt,
    embed: {
      $type: 'app.bsky.embed.external',
      external: { uri: post.url, title: clip(post.title, 200), description: clip(post.description, 250) },
    },
  };
}

export function nextGuide(guides, postedUrls, site) {
  const posted = new Set(postedUrls);
  return (
    [...guides]
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .find((g) => !posted.has(guideUrl(g, site))) || null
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
      tags: 'ai, hardware, llm, abotwrotethis',
      canonical_url: guideUrl(guide, site),
      published: Boolean(organizationId),
      ...(organizationId ? { organization_id: Number(organizationId) } : {}),
    },
  };
}
