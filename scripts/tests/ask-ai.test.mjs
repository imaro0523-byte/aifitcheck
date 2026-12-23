import test from 'node:test';
import assert from 'node:assert/strict';
import { askAi, parseClaudeOutput, parseJsonAnswer, subscriptionEnv } from '../lib/ask-ai.mjs';

const ok = (model) => async () => ({ json: { from: model }, model });
const broken = (msg) => async () => { throw new Error(msg); };

test('the subscription answers first and the paid API is not touched', async () => {
  let paidCalls = 0;
  const paid = async () => { paidCalls++; return { json: {}, model: 'paid' }; };
  const r = await askAi('hi', { subscription: ok('claude'), paid, allowPaid: true });
  assert.equal(r.model, 'claude');
  assert.equal(paidCalls, 0);
});

test('without permission a failing subscription never falls back to the paid API', async () => {
  let paidCalls = 0;
  const paid = async () => { paidCalls++; return { json: {}, model: 'paid' }; };
  await assert.rejects(askAi('hi', { subscription: broken('limit reached'), paid, allowPaid: false }), /limit reached/);
  assert.equal(paidCalls, 0);
});

test('the backup run may use the paid API', async () => {
  const r = await askAi('hi', { subscription: broken('not installed'), paid: ok('gemini'), allowPaid: true });
  assert.equal(r.model, 'gemini');
});

test('a claude error result is an error, not an answer', () => {
  assert.throws(() => parseClaudeOutput(JSON.stringify({ is_error: true, result: 'usage limit reached' })), /usage limit/);
  assert.deepEqual(parseClaudeOutput(JSON.stringify({ is_error: false, result: '```json\n{"a":1}\n```' })), { a: 1 });
});

test('json is found even with a sentence around it', () => {
  assert.deepEqual(parseJsonAnswer('Here it is:\n{"a":{"b":2}}\nDone.'), { a: { b: 2 } });
  assert.throws(() => parseJsonAnswer('sorry'), /JSON/);
});

test('paid API keys and parent-session settings are not handed to claude', () => {
  const env = subscriptionEnv({ PATH: 'p', ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: 'u', CLAUDECODE: '1', CLAUDE_CODE_SESSION_ID: 's', CLAUDE_CONFIG_DIR: 'c' });
  assert.deepEqual(env, { PATH: 'p' });
});
