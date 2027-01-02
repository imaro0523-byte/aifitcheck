import test from 'node:test';
import assert from 'node:assert/strict';
import { excerpt, readPages, replyProblems, writeReply } from '../lib/comment-reply.mjs';

const input = {
  comment: '납땜하는 거면 1660 Ti는 어렵겠네', where: 'YouTube', author: 'a', facts: '', post: '프로그램만으로 RTX 된 GTX 1650',
  article: 'Enthusiasts are unlocking RTX-class capabilities through software alone. Not every GTX 1650 features the TU106 die.',
};
const stated = { claim: '소프트웨어로 해제', type: 'stated', quote: 'RTX-class capabilities through software  alone' };
const fine = { claims: [stated], problems: [] };
const GOOD = '기사에 따르면 납땜 없이 소프트웨어만으로 해제한 사례예요.';

test('a reply whose claims are quoted from the article passes', () => {
  assert.deepEqual(replyProblems(GOOD, fine, input), []);
  assert.deepEqual(replyProblems('재미있게 봐 주셔서 고맙습니다.', { claims: [], problems: [] }, input), []);
});

test('an invented quote, outside knowledge or a made-up number is caught without trusting the AI', () => {
  const check = (reply, claim) => replyProblems(reply, { claims: claim ? [claim] : [], problems: [] }, input).length;
  assert.equal(check(GOOD, { ...stated, quote: 'the 1660 Ti is a full TU116 chip' }), 1);
  assert.equal(check(GOOD, { ...stated, quote: '납땜하는 거면 1660 Ti는' }), 1, 'the comment itself is no source');
  assert.equal(check(GOOD, { ...stated, quote: '' }), 1);
  assert.equal(check(GOOD, { claim: '풀칩', type: 'unsupported' }), 1);
  assert.equal(check('코어가 1,536개라 그래요.'), 1);
  assert.equal(replyProblems(GOOD, {}, input).length, 1, 'no usable check is not a pass');
});

test('"the article does not mention it" has to be true', () => {
  const absent = (term) => replyProblems('기사에는 그 얘기가 없어요.', { claims: [{ claim: 'x', type: 'absent', term }], problems: [] }, input).length;
  assert.equal(absent('1660'), 0);
  assert.equal(absent('TU106'), 1);
  assert.equal(absent(''), 1);
});

test('promises nobody keeps are refused', () => {
  for (const s of ['꼼꼼히 확인해 보고 다시 알려드리겠습니다!', '확인해서 공유드릴게요', '바로 고치겠습니다', "I'll double-check and get back to you"]) {
    assert.ok(replyProblems(s, { claims: [], problems: [] }, input).length, s);
  }
});

test('a rejected draft is rewritten with the reasons, and never passes by running out of attempts', async () => {
  const prompts = [];
  const ask = (reviews) => async (prompt) => {
    prompts.push(prompt);
    const isReview = prompt.includes('REPLY TO CHECK');
    return { model: 'm', json: isReview ? reviews.shift() : { needsReply: true, verdict: 'question_or_thanks', draftReply: GOOD } };
  };
  const bad = { claims: [], problems: ['agrees that soldering is needed'] };
  const fixed = await writeReply(input, ask([bad, fine]));
  assert.equal(fixed.review.passed, true);
  assert.match(prompts[2], /agrees that soldering is needed/);
  const never = await writeReply(input, ask([bad, bad, bad]));
  assert.deepEqual([never.review.passed, never.review.problems.length], [false, 1]);
});

test('an insult gets no reply and no check', async () => {
  let calls = 0;
  const r = await writeReply(input, async () => { calls++; return { model: 'm', json: { needsReply: true, verdict: 'spam_or_troll', draftReply: '네?' } }; });
  assert.deepEqual([calls, r.draftReply, r.review.passed], [1, '', false]);
});

test('a comment that needs no reply gets none, also when the answer does not say', async () => {
  for (const needsReply of [false, undefined, 'true']) {
    const r = await writeReply(input, async () => ({ model: 'm', json: { needsReply, verdict: 'question_or_thanks', draftReply: GOOD } }));
    assert.deepEqual([r.needsReply, r.draftReply, r.review.passed], [false, '', false]);
  }
});

const draft = (over) => ({ needsReply: true, answered: true, verdict: 'question_or_thanks', draftReply: GOOD, ...over });
const script = (...answers) => {
  const prompts = [];
  return { prompts, ask: async (prompt) => { prompts.push(prompt); return { model: 'm', json: answers.shift() }; } };
};
const PAGE = { url: 'https://www.nvidia.com/a', text: 'The GTX 1660 Ti uses the full TU116 chip with all 24 SMs enabled.' };
const ANSWER = '1660 Ti는 칩의 코어를 이미 전부 쓰는 카드라 더 풀 것이 없어요.';
const proof = { claims: [{ claim: '이미 전부 사용', type: 'derived', quote: 'full TU116 chip with all 24 SMs enabled' }], problems: [], answersQuestion: true };

test('a question the article does not answer is looked up once and the page is named', async () => {
  for (const first of [[draft({ answered: false, draftReply: '' })], [draft(), { ...fine, answersQuestion: false }]]) {
    let searches = 0;
    const { ask, prompts } = script(...first, draft({ draftReply: ANSWER }), proof);
    const r = await writeReply(input, ask, async () => { searches++; return [PAGE]; });
    assert.deepEqual([searches, r.review.passed, r.draftReply, r.review.claims[0].url], [1, true, ANSWER, PAGE.url]);
    assert.ok(prompts.at(-1).includes(PAGE.text));
  }
});

test('without an answer there is no button instead of "the article does not say"', async () => {
  const empty = async () => [];
  const broken = async () => { throw new Error('limit'); };
  for (const research of [empty, broken]) {
    const r = await writeReply(input, script(draft({ answered: false })).ask, research);
    assert.deepEqual([r.needsReply, r.review.passed, r.review.problems.length], [true, false, 1]);
  }
  const still = await writeReply(input, script(draft({ answered: false }), draft({ answered: false })).ask, async () => [PAGE]);
  assert.equal(still.review.passed, false);
});

test('only text we read ourselves counts, and an unreadable page is left out', async () => {
  const read = async (url) => { if (url.includes('bad')) throw new Error('403'); return { url: PAGE.url, text: `${'x '.repeat(3000)}${PAGE.text}` }; };
  const pages = await readPages({ pages: [{ url: 'https://bad.com/', why: 'all cores' }, { url: 'https://redirect.com/1' }, { url: PAGE.url }], terms: ['TU116'] }, read);
  assert.deepEqual(pages.map((p) => p.url), [PAGE.url]);
  assert.match(pages[0].text, /all 24 SMs enabled/);
  assert.equal(excerpt('nothing here', ['TU116']), '');
  assert.deepEqual(await readPages({}, read), []);
});
