import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { resolveStorySiteUrl, storyProblems, topicsWithPhotos, toScript, withScreenText } from '../lib/story-short.mjs';
import { loadBankStories, mergeCandidates, pickPrompt, sameEvent, verifyPrompt, verifyPromptEn, viewerProblems, viewerPrompt, viewerPromptEn, writePrompt, writePromptEn } from '../write-story-short.mjs';

const SOURCE = 'Two broken phones bought for $340 run a 35B model at 25 tokens per second with 14GB each.';
const topics = ['phone', 'dollar', 'ram'];

function story(change = {}) {
  const shots = Array.from({ length: 12 }, (_, i) => ({ say: '깨진 폰으로 인공지능을 돌림', photo: topics[i % 3] }));
  shots[1].big = '340달러';
  return {
    slug: 'Broken Phones!', title: '액정 깨진 폰의 재취업 근황', headline: ['액정 깨진 폰의', '재취업 근황'],
    description: '깨진 폰 이야기.', comment: '서랍을 다시 봄', derived: [],
    arc: { question: '왜 샀나', answer: '인공지능을 돌리려고', meaning: '깨진 폰도 쓸모가 있다' },
    beats: [0, 3, 6, 9].map((n) => ({ shots: shots.slice(n, n + 3) })), ...change,
  };
}
const problems = (s) => storyProblems(s, { source: SOURCE });

test('a sound story passes and becomes a script the pipeline understands', () => {
  assert.deepEqual(problems(story()), []);
  const s = toScript(story(), { date: '2026-12-24', article: { source: 'Wccftech', url: 'https://wccftech.com/x/' } });
  assert.equal(s.id, 'story-2026-12-24-broken-phones-ko');
  assert.equal(s.beats[0].narration, '깨진 폰으로 인공지능을 돌림 깨진 폰으로 인공지능을 돌림 깨진 폰으로 인공지능을 돌림');
});

test('abbreviations spelled out by sound go back to their usual spelling everywhere on screen', () => {
  const s = story({ title: '유에스비 툴 돌렸더니 지티엑스 1650 근황', headline: ['유에스비 꽂았더니', '지티엑스 1650 근황'], description: '지티엑스를 다시 켰다.' });
  Object.assign(s.beats[1].shots[0], { say: '디엘에스에스 켜면 빨라짐', card: '에이아이 칩', bars: [{ label: '브이램', value: 14, unit: 'GB' }] });
  const fixed = withScreenText(s);
  assert.equal(fixed.title, 'USB 툴 돌렸더니 GTX 1650 근황');
  assert.deepEqual(fixed.headline, ['USB 꽂았더니', 'GTX 1650 근황']);
  assert.equal(fixed.description, 'GTX를 다시 켰다.');
  const shot = fixed.beats[1].shots[0];
  assert.deepEqual([shot.say, shot.card, shot.bars[0].label], ['DLSS 켜면 빨라짐', 'AI 칩', 'VRAM']);
  assert.equal(toScript(fixed, { date: '2027-01-02', article: { source: 'x', url: 'https://x.com/' } }).beats[1].narration.includes('DLSS 켜면'), true);
  assert.deepEqual(withScreenText(story()).beats.map((b) => b.shots.map((x) => x.say)), story().beats.map((b) => b.shots.map((x) => x.say)));
  assert.deepEqual(withScreenText({ title: '깨진 답' }).title, '깨진 답');
});

test('numbers must come from the source or a correct sum', () => {
  const bars = (value) => {
    const s = story();
    s.beats[2].shots[0].bars = [{ label: '폰', value, unit: 'GB' }, { label: '한 대', value: 14, unit: 'GB' }];
    return s;
  };
  assert.match(problems(bars(28)).join(), /not in the source/);
  assert.match(problems({ ...bars(28), derived: [{ value: 28, from: [14, 2], op: '*' }] }).join(), /does not follow/);
  assert.deepEqual(problems({ ...bars(28), derived: [{ value: 28, from: [14, 14], op: '+' }] }), []);
});

test('guides, promotion and a card as the first frame are refused', () => {
  assert.match(problems(story({ headline: ['맥미니 추천', '용량 3가지'] })).join(), /guide or list/);
  const promo = story();
  promo.beats[3].shots[2].say = '프로필 링크에서 확인';
  assert.match(problems(promo).join(), /promotion/);
  const card = story();
  card.beats[0].shots[0].card = '깨진 폰 보도';
  assert.match(problems(card).join(), /first shot/);
});

test('a real person is never stamped or crossed out', () => {
  const s = story();
  Object.assign(s.beats[1].shots[0], { photo: 'sam-altman', mark: 'x' });
  assert.match(problems(s).join(), /real person/);
});

test('only topics with enough usable photos are offered', () => {
  const p = { file: 'a.jpg' };
  const topics = topicsWithPhotos({ ram: [p, p, p], phone: [p, p, { ...p, skip: true }], unknown: [p, p, p] });
  assert.deepEqual(Object.keys(topics), ['ram']);
  assert.match(storyProblems(story(), { source: SOURCE, topics }).join(), /unknown photo topic: phone/);
});

test('the same photo topic cannot fill four shots in a row', () => {
  const s = story();
  s.beats[0].shots.concat(s.beats[1].shots[0]).forEach((x) => { x.photo = 'phone'; });
  assert.match(problems(s).join(), /fourth in a row/);
});

test('story bank skips used and expired entries, ignores 3-day age limit, and keeps top 15 by score', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'story-bank-test-'));
  const file = path.join(dir, 'story-bank.json');
  try {
    const now = Date.parse('2026-12-25T15:00:00+09:00');
    const entries = [
      { url: 'https://example.com/used', source: 'S', title: 'Used', published: '2026-10-01', score: 99, expires: '2027-01-10' },
      { url: 'https://example.com/expired', source: 'S', title: 'Expired', published: '2026-12-24', score: 98, expires: '2026-12-24' },
      { url: 'https://x.com/unreadable', source: 'X', title: 'Unreadable host', published: '2026-12-24', score: 97, expires: '2027-01-10' },
      ...Array.from({ length: 18 }, (_, i) => ({
        url: `https://example.com/old-${i + 1}`,
        source: 'Archive',
        title: `Old story ${i + 1}`,
        published: '2026-09-01', // way older than 3 days, must still be kept
        score: i + 1,
        expires: '2026-12-25', // valid through end of KST day
        hookKo: `훅 ${i + 1}`,
        headlineKo: `헤드라인 ${i + 1}`,
      })),
    ];
    fs.writeFileSync(file, JSON.stringify(entries), 'utf8');
    const picked = loadBankStories(file, { used: new Set(['https://example.com/used']), now });
    assert.equal(picked.length, 15);
    assert.equal(picked[0].score, 18);
    assert.equal(picked[14].score, 4);
    assert.equal(picked[0].bank, true);
    assert.equal(picked[0].hookKo, '훅 18');
    assert.equal(picked[0].headlineKo, '헤드라인 18');
    assert.ok(picked.every((e) => e.url !== 'https://example.com/used' && e.url !== 'https://example.com/expired'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('missing or broken story bank file returns empty list without throwing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'story-bank-broken-'));
  try {
    assert.deepEqual(loadBankStories(path.join(dir, 'missing.json')), []);
    const brokenFile = path.join(dir, 'broken.json');
    fs.writeFileSync(brokenFile, '{not valid json', 'utf8');
    assert.deepEqual(loadBankStories(brokenFile), []);
    const nonArray = path.join(dir, 'obj.json');
    fs.writeFileSync(nonArray, '{"not":"array"}', 'utf8');
    assert.deepEqual(loadBankStories(nonArray), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a story older than two weeks must be told as something that happened back then', () => {
  const now = Date.parse('2026-12-25T15:00:00+09:00');
  const old = { source: 'Archive', published: '2025-06-27', title: 'Shop', body: SOURCE, bank: true };
  assert.match(writePrompt(old, '', { phone: 'x' }, [], now), /happened around 2025-06-27/);
  assert.doesNotMatch(writePrompt({ ...old, published: '2026-12-23' }, '', { phone: 'x' }, [], now), /happened around/);
  assert.match(verifyPrompt(story(), old, '', now), /published 2025-06-27; today is 2026-12-25/); // the checker needs both dates
});

test('mergeCandidates deduplicates bank items already in fresh news and pickPrompt prefers fresh on ties', () => {
  const fresh = [
    { source: 'Wccftech', title: 'Fresh GPU incident', url: 'https://example.com/a', published: '2026-12-25' },
  ];
  const bank = [
    { source: 'Wccftech', title: 'Duplicate in bank', url: 'https://example.com/a', published: '2026-12-25', score: 95, bank: true },
    { source: 'Archive', title: 'Evergreen Mac story', url: 'https://example.com/b', published: '2026-10-01', score: 90, bank: true, hookKo: '맥미니 훅', headlineKo: '맥미니 헤드라인' },
  ];
  const merged = mergeCandidates(fresh, bank);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].url, 'https://example.com/a');
  assert.ok(!merged[0].bank);
  assert.equal(merged[1].url, 'https://example.com/b');
  assert.equal(merged[1].bank, true);

  const prompt = pickPrompt(merged);
  assert.match(prompt, /\[fresh\]/i);
  assert.match(prompt, /\[bank\]/i);
  assert.match(prompt, /slight preference.*fresh/i);
});

test('writePrompt passes bank hookKo and headlineKo as optional non-fact suggestions only when present', () => {
  const baseArticle = { source: 'Archive', published: '2026-10-01', title: 'Broken phones', body: SOURCE };
  const plainPrompt = writePrompt(baseArticle, '', { phone: 'Android phone' }, []);
  assert.doesNotMatch(plainPrompt, /OPTIONAL SUGGESTIONS/);

  const bankArticle = {
    ...baseArticle,
    bank: true,
    hookKo: '999달러짜리 폰이 깨졌다고 함',
    headlineKo: '999달러 폰의 근황',
  };
  const suggestedPrompt = writePrompt(bankArticle, '', { phone: 'Android phone' }, []);
  assert.match(suggestedPrompt, /optional/i);
  assert.match(suggestedPrompt, /never as facts|not facts/i);
  assert.match(suggestedPrompt, /999달러짜리 폰이 깨졌다고 함/);
  assert.match(suggestedPrompt, /999달러 폰의 근황/);

  // Numbers present only in hookKo/headlineKo (999) are still rejected against the article source.
  const bad = story();
  bad.beats[0].shots[0].big = '999달러';
  assert.match(storyProblems(bad, { source: `${bankArticle.title} ${bankArticle.body} ${bankArticle.published}` }).join(), /999/);
});

test('a story without a question, an answer and a meaning is refused', () => {
  assert.ok(problems(story({ arc: undefined })).some((p) => p.includes('arc.answer')));
  assert.ok(problems(story({ arc: { question: 'a', answer: ' ', meaning: 'b' } })).some((p) => p.includes('arc.answer')));
});

test('a viewer who finds no answer or no meaning sends the story back', () => {
  assert.deepEqual(viewerProblems({ happened: 'x', answer: 'y', meaning: 'z', lost: [] }), []);
  assert.equal(viewerProblems({ happened: 'x', answer: '', meaning: ' ', lost: ['뜬금없는 문장'] }).length, 3);
  assert.deepEqual(viewerProblems({ answer: 'y', meaning: 'z', lost: ['하나'] }), []);
  assert.equal(viewerProblems({ answer: 'y', meaning: 'z', lost: ['하나', '둘'] }).length, 2);
  assert.equal(viewerProblems(null).length, 2);
});

test('the viewer sees the narration only, never the article or the planned answer', () => {
  const p = viewerPrompt(story());
  assert.ok(p.includes('깨진 폰으로 인공지능을 돌림'));
  assert.ok(!p.includes('인공지능을 돌리려고'));
});

test('English story validation, prompts, and UTM conversion links work cleanly', () => {
  const enSource = 'Two cracked OnePlus phones bought for $340 run a 35B model with 14GB each at 25 tokens per second.';
  const enShots = Array.from({ length: 12 }, (_, i) => ({
    say: 'Two cracked phones run a 35B model for $340 total.',
    photo: topics[i % 3],
  }));
  enShots[1].big = '$340';
  const enStory = {
    slug: 'broken-phones-local-ai',
    title: 'Why two $340 cracked phones run a 35B local AI',
    headline: ['Two $340 cracked phones', 'running a 35B local AI'],
    description: 'Two cracked phones with 14GB each run a 35B model.',
    comment: 'Time to check the old drawer.',
    derived: [],
    arc: { question: 'How did two cheap phones run 35B?', answer: 'Combined 14GB each across two devices.', meaning: 'Old high-RAM phones can run real offline AI.' },
    beats: [0, 3, 6, 9].map((n) => ({ shots: enShots.slice(n, n + 3) })),
  };
  assert.deepEqual(storyProblems(enStory, { source: enSource, lang: 'en' }), []);

  const script = toScript(enStory, { date: '2026-12-30', article: { source: 'Wccftech', url: 'https://wccftech.com/x/' }, lang: 'en' });
  assert.equal(script.id, 'story-2026-12-30-broken-phones-local-ai-en');
  assert.equal(script.lang, 'en');
  assert.match(script.siteLink, /^https:\/\/aispeclab\.com\/en\/android\/\?utm_source=youtube&utm_medium=social&utm_campaign=story_short_en&utm_content=story$/);
  assert.match(script.pinnedCommentText, /utm_campaign=story_short_en/);

  const gpuUrl = resolveStorySiteUrl({ slug: 'rtx-5090-96gb-mod', title: '96GB RTX 5090', headline: ['96GB RTX 5090', 'appears online'], beats: [] }, { lang: 'en' });
  assert.match(gpuUrl, /\/en\/device\/rtx-5090-32gb\/\?/);

  const pEn = writePromptEn({ source: 'Wccftech', published: '2026-12-30', title: 'Phones', body: enSource }, '', { phone: 'Android phone' }, []);
  assert.match(pEn, /viral English YouTube Shorts/);
  assert.match(verifyPromptEn(enStory, { published: '2026-12-30', title: 'Phones', body: enSource }, ''), /Check a short English video script/);
  assert.match(viewerPromptEn(enStory), /ordinary English-speaking viewer/);
});

test('two reports of one event are recognised, two events around one card are not', () => {
  const wccf = { url: 'https://wccftech.com/nvidia-geforce-gtx-1650-goes-rtx-hidden-2304-cuda-cores-rt-tensor-cores-unlocked-cyberpunk-2077-runs-up-to-3-54x-faster/' };
  const toms = { url: 'https://www.tomshardware.com/pc-components/gpus/gtx-1650-owner-unlocks-full-rtx-2070-core-count-from-salvaged-tu106-silicon-on-budget-card-software-tool-takes-card-from-896-to-2-304-cuda-cores-and-wakes-up-dormant-tensor-cores' };
  const tape = { url: 'https://www.tomshardware.com/pc-components/gpus/used-gtx-1650-has-tape-on-its-vram-chips' };
  assert.equal(sameEvent(wccf, toms), true);
  assert.equal(sameEvent(wccf, tape), false);
  assert.equal(sameEvent({ title: '제목만 있음', url: '' }, toms), false);
});

test('the picker is told which events the channel already covered', () => {
  const list = [{ source: 'S', title: 'T' }];
  assert.match(pickPrompt(list, [{ title: '1650 근황', url: 'https://a.b/c' }]), /ALREADY TOLD[\s\S]*1650 근황/);
  assert.doesNotMatch(pickPrompt(list), /ALREADY TOLD/);
});
