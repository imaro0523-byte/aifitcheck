import assert from 'node:assert/strict';
import test from 'node:test';
import { storyProblems, topicsWithPhotos, toScript } from '../lib/story-short.mjs';

const SOURCE = 'Two broken phones bought for $340 run a 35B model at 25 tokens per second with 14GB each.';
const topics = ['phone', 'dollar', 'ram'];

function story(change = {}) {
  const shots = Array.from({ length: 12 }, (_, i) => ({ say: '깨진 폰으로 인공지능을 돌림', photo: topics[i % 3] }));
  shots[1].big = '340달러';
  return {
    slug: 'Broken Phones!', title: '액정 깨진 폰의 재취업 근황', headline: ['액정 깨진 폰의', '재취업 근황'],
    description: '깨진 폰 이야기.', comment: '서랍을 다시 봄', derived: [],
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
