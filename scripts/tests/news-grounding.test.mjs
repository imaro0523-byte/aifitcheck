import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyVerdicts,
  buildIssue,
  checkStory,
  extractArticleText,
  isReadableUrl,
  mergeIntoIssue,
  numberValues,
  unsupportedNumbers,
} from '../lib/news-grounding.mjs';

const L = (s) => ({ en: s, ko: s, ja: s, es: s });
const ARTICLE = {
  id: 'a1',
  source: 'Example Lab',
  url: 'https://example.com/post',
  title: 'Claude 5.6',
  body: 'On December 21 we released Opus 5.6. Both models keep their predecessors\' prices: Opus $4/$20 and Sonnet $2/$10. Context is 1,000,000 tokens and it scores 73.2% on Terminal-Bench.',
  comments: [],
};
const story = (over = {}) => ({
  articleId: 'a1',
  category: 'cloud-ai',
  headline: L('Opus 5.6 released at $4/$20'),
  keyPoint: L('Prices stay at $4/$20.'),
  summary: L('Opus 5.6 scores 73.2% and keeps its price.'),
  hardwareTakeaway: L('Runs in the cloud, so no GPU is needed.'),
  ...over,
});
const ctx = { articles: new Map([['a1', ARTICLE]]), catalogFacts: '', dateStr: '2026-12-22' };

test('article text drops scripts, menus and tags', () => {
  const html = '<html><nav>Menu 99</nav><script>var x=1</script><article><h1>Hi</h1><p>Price is &#36;4 &amp; up</p></article><footer>f</footer></html>';
  assert.equal(extractArticleText(html), 'Hi Price is $4 & up');
});

test('article text falls back to the whole page when <article> is only a teaser', () => {
  const long = 'word '.repeat(300);
  assert.match(extractArticleText(`<article>x</article><div>${long}</div>`), /word word/);
});

test('links whose body cannot be read are refused', () => {
  assert.equal(isReadableUrl('https://news.google.com/rss/articles/abc'), false);
  assert.equal(isReadableUrl('https://www.youtube.com/watch?v=1'), false);
  assert.equal(isReadableUrl('http://example.com/a'), false);
  assert.equal(isReadableUrl('https://openai.com/index/x'), true);
});

test('the same quantity written in different languages is the same number', () => {
  for (const s of ['1,000,000 tokens', '1M tokens', '1 million tokens', '100만 토큰', '100万トークン', '1 millón de tokens']) {
    assert.deepEqual([...numberValues(s)], [1e6], s);
  }
  assert.deepEqual([...numberValues('4.0 and ７３.2%')], [4, 73.2]);
});

test('spanish decimal commas and thousands dots are understood', () => {
  assert.ok(numberValues('73,2 %').has(73.2));
  assert.ok(numberValues('1.000.000 tokens').has(1e6));
});

test('a letter that merely follows a number is not a scale', () => {
  assert.deepEqual([...numberValues('5 models, 3 brands, 24GB')], [5, 3, 24]);
});

test('numbers missing from the source are reported', () => {
  assert.deepEqual(unsupportedNumbers('10x cheaper at $4', ARTICLE.body), [10]);
  assert.deepEqual(unsupportedNumbers('100만 토큰, 73.2%', ARTICLE.body), []);
});

test('month numbers match month names in the source', () => {
  assert.deepEqual(unsupportedNumbers('12월 21일 공개', ARTICLE.body), []);
  assert.deepEqual(unsupportedNumbers('11월 21일 공개', ARTICLE.body), [11]);
});

test('a story that matches its source passes', () => {
  assert.deepEqual(checkStory(story(), ctx), []);
});

test('the false "10x cheaper" headline is rejected', () => {
  const problems = checkStory(story({ headline: L('Claude 5.6 cuts prices 10x') }), ctx);
  assert.match(problems.join(), /10/);
});

test('a wrong number in one language only is still rejected', () => {
  const bad = story({ summary: { ...L('Scores 73.2%'), ja: '83.2%を記録' } });
  assert.match(checkStory(bad, ctx).join(), /83\.2/);
});

test('hardware advice may use our own catalogue numbers', () => {
  const s = story({ hardwareTakeaway: L('Needs 28GB of memory.') });
  assert.notDeepEqual(checkStory(s, ctx), []);
  assert.deepEqual(checkStory(s, { ...ctx, catalogFacts: 'Muse Glimmer minMemoryGB 28' }), []);
});

test('unknown source, missing language, links and markup are rejected', () => {
  assert.notDeepEqual(checkStory(story({ articleId: 'zzz' }), ctx), []);
  assert.notDeepEqual(checkStory(story({ summary: { en: 'only english' } }), ctx), []);
  assert.notDeepEqual(checkStory(story({ summary: L('see https://evil.example') }), ctx), []);
  assert.notDeepEqual(checkStory(story({ summary: L('<b>x</b>') }), ctx), []);
});

test('community reaction is only accepted when real comments were read', () => {
  const withReaction = story({ communityReaction: L('Developers love it.') });
  const issue = buildIssue({ stories: [withReaction, withReaction], pulse: null, ...ctx, issueNumber: 12 });
  assert.doesNotMatch(issue.stories[0].communityReaction.en, /love it/);

  const articles = new Map([['a1', { ...ARTICLE, comments: Array(5).fill('nice price') }]]);
  const issue2 = buildIssue({ stories: [withReaction, withReaction], pulse: null, ...ctx, articles, issueNumber: 12 });
  assert.equal(issue2.stories[0].communityReaction.en, 'Developers love it.');
});

test('issue text is assembled only from checked stories and the real source link', () => {
  const issue = buildIssue({ stories: [story(), story()], pulse: null, ...ctx, issueNumber: 12 });
  assert.equal(issue.slug, '2026-12-22-daily-ai-briefing');
  assert.equal(issue.stories[0].sourceUrl, ARTICLE.url);
  assert.match(issue.title.ko, /Opus 5\.6 released/);
  assert.deepEqual(issue.tldr.en, ['Prices stay at $4/$20.', 'Prices stay at $4/$20.']);
  assert.deepEqual(issue.sourcesTracked, ['Example Lab']);
  assert.ok(issue.communityPulse.hotDebate.ko && issue.communityPulse.bottomLine.ja);
  assert.notEqual(issue.stories[0].id, issue.stories[1].id);
});

test('an evening update adds stories and keeps what was already published', () => {
  const morning = buildIssue({ stories: [story(), story()], pulse: null, ...ctx, issueNumber: 12 });
  const evening = buildIssue({ stories: [story({ headline: L('New model') })], pulse: null, ...ctx, issueNumber: 12, idPrefix: 'pm' });
  const merged = mergeIntoIssue(morning, evening);
  assert.equal(merged.stories.length, 3);
  assert.deepEqual(merged.stories.slice(0, 2), morning.stories);
  assert.deepEqual(merged.title, morning.title);
  assert.equal(merged.tldr.ko.length, 3);
});

test('korean compound numbers are read as one quantity', () => {
  assert.deepEqual([...numberValues('1만 2000명')], [12000]);
  assert.deepEqual([...numberValues('3천만 원')], [3e7]);
  assert.deepEqual([...numberValues('300억')], [...numberValues('30B')]);
});

test('spelled-out small numbers in the source count as numbers', () => {
  assert.deepEqual(unsupportedNumbers('모델 2종, 3배', 'Both models are three times faster'), []);
});

test('only stories the reviewer explicitly approved survive', () => {
  const stories = [story({ headline: L('A') }), story({ headline: L('B') }), story({ headline: L('C') })];
  const kept = applyVerdicts(stories, [
    { index: 0, supported: true, reactionSupported: true },
    { index: 1, supported: false, problems: ['price is wrong'] },
  ]);
  assert.deepEqual(kept.map((s) => s.headline.en), ['A']);
  assert.deepEqual(applyVerdicts(stories, null), []);
});

test('an unsupported community reaction is removed without losing the story', () => {
  const [kept] = applyVerdicts([story({ communityReaction: L('Everyone hates it') })], [
    { index: 0, supported: true, reactionSupported: false },
  ]);
  assert.equal(kept.communityReaction, undefined);
});

test('a multiplier needs a multiplier in the source, not just the same digit', () => {
  for (const claim of ['10x', '10배', '10倍', '10 veces', '10-fold']) {
    assert.deepEqual(unsupportedNumbers(claim, 'costs $10'), [10], claim);
    assert.deepEqual(unsupportedNumbers(claim, 'it is 10 times faster'), [], claim);
  }
  assert.deepEqual(unsupportedNumbers('2배', 'nearly double the score'), []);
  assert.deepEqual(unsupportedNumbers('1280x720', 'at 1280 by 720'), []);
});

test('an outside headline is not evidence; the body has to say it', () => {
  const article = { ...ARTICLE, title: '10x drop in cost of intelligence' };
  const s = story({ headline: L('Claude 5.6 is 10x cheaper') });
  assert.notDeepEqual(checkStory(s, { ...ctx, articles: new Map([['a1', article]]) }), []);
});

test('units directly followed by a Korean or Japanese particle are still read', () => {
  assert.deepEqual(unsupportedNumbers('LFM3-1.7B는 빠릅니다', 'LFM3-1.7B generates text'), []);
  assert.deepEqual(unsupportedNumbers('GSM8K scores', "'GSM8K'에서는, GSM8K에서"), []);
  assert.deepEqual(unsupportedNumbers('10x로 증가', 'costs $10'), [10]);
});

test('spelled-out scales, bare month names and periods in the source count as numbers', () => {
  for (const [text, source] of [
    ['100만 토큰', 'It has a million-token context window.'],
    ['100만 토큰당 0.3달러', 'It costs $0.3 per million tokens.'],
    ['200만 명', 'Two million people use it.'],
    ['11월', 'The test started in November.'],
    ['5월', 'It shipped in May.'],
    ['10년', 'The first change in a decade.'],
    ['1개월', 'It took a month.'],
  ]) assert.deepEqual(unsupportedNumbers(text, source), [], `${text} <- ${source}`);
});

test('the wider reading does not prove numbers the source never gave', () => {
  assert.deepEqual(unsupportedNumbers('100만 토큰', 'Millions of people use it.'), [1000000]);
  assert.deepEqual(unsupportedNumbers('100만 토큰', 'It has 5 million users.'), [1000000]);
  assert.deepEqual(unsupportedNumbers('200만 명', 'One million people use it.'), [2000000]);
  assert.deepEqual(unsupportedNumbers('5월', 'It may ship soon.'), [5]);
  assert.deepEqual(unsupportedNumbers('12월', 'It shipped in November.'), [12]);
});
