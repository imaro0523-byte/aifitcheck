import test from 'node:test';
import assert from 'node:assert/strict';
import { replyProblems, writeReply } from '../lib/comment-reply.mjs';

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
