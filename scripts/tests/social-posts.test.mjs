import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendTags,
  blueskyRecord,
  campaignPost,
  daysSince,
  DEVICE_CAMPAIGN_POSTS,
  devtoArticle,
  devtoCovered,
  guideAwaitingReview,
  extractHashtagFacets,
  guidePost,
  newsPost,
  nextCampaignPost,
  nextGuide,
  stripTracking,
  withUtm,
} from '../lib/social-posts.mjs';

const L = (s) => ({ en: s, ko: s });
const SITE = 'https://aispeclab.com';
const issue = {
  slug: '2026-12-23-daily-ai-briefing',
  date: '2026-12-23',
  title: L('Opus 5.6 released (+1 more AI story)'),
  subtitle: L('Checked.'),
  stories: [{ headline: L('Opus 5.6 released') }, { headline: L('New GPU') }],
};
const guide = (slug, publishedAt = '2026-12-08') => ({
  slug,
  publishedAt,
  title: L(`Guide ${slug}`),
  summary: L('Compares two cards.'),
  keyTakeaways: { en: ['First point', 'Second point'] },
  comparisonTable: { caption: L('Cards'), headers: { en: ['Metric', 'A|B'] }, rows: [{ en: ['VRAM', '32 GB'] }] },
  sections: [{ heading: L('Why'), paragraphs: { en: ['Para one.'] } }],
  communityVerdict: { title: L('Users say'), bottomLine: L('Users love it') },
});
const graphemes = (s) => [...new Intl.Segmenter().segment(s)].length;

test('news post links to the issue page and lists its headlines', () => {
  const p = newsPost(issue, SITE);
  assert.equal(p.url, 'https://aispeclab.com/en/news/2026-12-23-daily-ai-briefing/');
  assert.match(p.text, /Opus 5\.6 released/);
  assert.match(p.text, /New GPU/);
});

test('posts never exceed the 300 character limit', () => {
  const long = { ...issue, stories: Array(6).fill({ headline: L('가나다 👩‍👩‍👧 '.repeat(30)) }) };
  assert.ok(graphemes(newsPost(long, SITE).text) <= 300);
  assert.ok(graphemes(guidePost({ ...guide('x'), summary: L('word '.repeat(200)) }, SITE).text) <= 300);
});

test('bluesky record carries a link card and a language', () => {
  const r = blueskyRecord(newsPost(issue, SITE), '2026-12-23T00:00:00Z');
  assert.equal(r.$type, 'app.bsky.feed.post');
  assert.equal(r.embed.external.uri, 'https://aispeclab.com/en/news/2026-12-23-daily-ai-briefing/');
  assert.ok(r.embed.external.title && r.embed.external.description);
  assert.deepEqual(r.langs, ['en']);
});

test('the newest guide not yet posted goes next, and none when all are posted', () => {
  const guides = [guide('old', '2026-12-07'), guide('new', '2026-12-18')];
  const url = (g) => `https://aispeclab.com/en/guides/${g.slug}/`;
  assert.equal(nextGuide(guides, [], SITE).slug, 'new');
  assert.equal(nextGuide(guides, [url(guides[1])], SITE).slug, 'old');
  assert.equal(nextGuide(guides, guides.map(url), SITE), null);
});

test('dev.to article discloses AI help, points to the original and stays a draft by default', () => {
  const { article } = devtoArticle(guide('g'), SITE, null);
  assert.equal(article.published, false);
  assert.equal(article.canonical_url, 'https://aispeclab.com/en/guides/g/');
  assert.match(article.body_markdown, /AI/);
  assert.match(article.body_markdown, /\| VRAM \| 32 GB \|/);
  assert.match(article.body_markdown, /A\\\|B/);
  assert.ok(article.tags.split(',').length <= 4);
});

test('dev.to article is published only under our own organization', () => {
  const { article } = devtoArticle(guide('g'), SITE, '77');
  assert.equal(article.published, true);
  assert.equal(article.organization_id, 77);
});

test('unsourced user-opinion sections are not cross-posted', () => {
  assert.doesNotMatch(devtoArticle(guide('g'), SITE, null).article.body_markdown, /Users love it/);
});

test('days since the latest date', () => {
  const now = Date.parse('2026-12-23T00:00:00Z');
  assert.equal(daysSince([], now), Infinity);
  assert.equal(daysSince(['2026-12-10T00:00:00Z', '2026-12-20T00:00:00Z'], now), 3);
});

test('UTM tagging preserves query params and hash fragments, and deduplication strips only UTM', () => {
  const raw = 'https://aispeclab.com/en/mac/?mac=macbook-air-m4-16gb&compare=macbook-air-m4-24gb#top';
  const tagged = withUtm(raw, { source: 'bluesky', campaign: 'mac_fit_en', content: 'air' });
  assert.match(tagged, /mac=macbook-air-m4-16gb/);
  assert.match(tagged, /utm_source=bluesky/);
  assert.match(tagged, /utm_campaign=mac_fit_en/);
  assert.match(tagged, /#top$/);
  assert.equal(stripTracking(tagged), raw);
});

test('all curated Bluesky device campaign posts stay within 300 graphemes and deduplicate cleanly', () => {
  assert.ok(DEVICE_CAMPAIGN_POSTS.length >= 10);
  const posted = [];
  for (const entry of DEVICE_CAMPAIGN_POSTS) {
    const p = campaignPost(entry, SITE);
    const rec = blueskyRecord(p, '2026-12-30T00:00:00Z');
    assert.ok(graphemes(rec.text) <= 300, `${entry.id} exceeds 300 graphemes`);
    assert.ok(rec.facets?.length >= 2, `${entry.id} missing hashtag facets`);
    assert.match(p.url, /utm_source=bluesky/);
    assert.equal(nextCampaignPost(posted, SITE)?.id, entry.id);
    posted.push(p.url);
  }
  assert.equal(nextCampaignPost(posted, SITE), null);
});

test('hashtag facets compute accurate UTF-8 byte offsets even after multibyte characters', () => {
  const txt = appendTags('Check local AI on Mac mini M4 — 16GB vs 24GB', ['LocalAI', 'AppleSilicon']);
  const facets = extractHashtagFacets(txt);
  assert.equal(facets.length, 2);
  const buf = Buffer.from(txt, 'utf8');
  assert.equal(buf.subarray(facets[0].index.byteStart, facets[0].index.byteEnd).toString('utf8'), '#LocalAI');
  assert.equal(buf.subarray(facets[1].index.byteStart, facets[1].index.byteEnd).toString('utf8'), '#AppleSilicon');
});

test('drafts that DEV imports from our feed do not hold up the weekly guide', () => {
  const imported = { published: false, canonical_url: `${SITE}/en/news/x/`, tag_list: [] };
  const ours = { published: false, title: 'G', canonical_url: `${SITE}/en/guides/g/`, tag_list: ['ai', 'abotwrotethis'] };
  assert.equal(guideAwaitingReview([imported]), null);
  assert.equal(guideAwaitingReview([imported, ours]), ours);
  assert.equal(guideAwaitingReview([{ ...ours, tag_list: 'ai, abotwrotethis' }])?.title, 'G');
  assert.equal(guideAwaitingReview([{ ...ours, published: true }]), null);
  assert.deepEqual(devtoCovered([imported, ours]), [ours.canonical_url]);
  assert.deepEqual(devtoCovered([{ ...imported, published: true }]), [imported.canonical_url]);
});
