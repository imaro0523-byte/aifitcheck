import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGY_SETTINGS,
  agyArgs,
  askAi,
  claudeArgs,
  parseAntigravityOutput,
  parseClaudeOutput,
  parseJsonAnswer,
  subscriptionEnv,
} from '../lib/ask-ai.mjs';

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

test('Antigravity is tried first and Claude second', async () => {
  const order = [];
  const antigravity = async () => { order.push('agy'); return { json: { ok: 1 }, model: 'agy' }; };
  const claude = async () => { order.push('claude'); return { json: { ok: 2 }, model: 'claude' }; };
  const r = await askAi('hi', { antigravity, claude, paid: broken('paid'), allowPaid: true });
  assert.equal(r.model, 'agy');
  assert.deepEqual(order, ['agy']);
});

test('when the first subscription fails it logs one short line and falls back to the second', async () => {
  const warnings = [];
  const origWarn = console.warn;
  console.warn = (msg) => warnings.push(String(msg));
  try {
    const r = await askAi('hi', {
      antigravity: broken('agy quota used up'),
      claude: ok('claude-sonnet'),
      paid: broken('paid'),
      allowPaid: false,
    });
    assert.equal(r.model, 'claude-sonnet');
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /agy quota used up/);
    assert.doesNotMatch(warnings[0], /\n/);
  } finally {
    console.warn = origWarn;
  }
});

test('after the cutoff date a failing Claude falls back to Antigravity', async () => {
  const r = await askAi('hi', {
    claude: broken('claude limit'),
    antigravity: ok('agy-neon'),
    paid: broken('paid'),
    allowPaid: false,
  });
  assert.equal(r.model, 'agy-neon');
});

test('when all subscriptions fail every reason is in the error and paid is used only if allowPaid is set', async () => {
  let paidCalls = 0;
  const paid = async () => { paidCalls++; throw new Error('gemini depleted'); };
  await assert.rejects(
    askAi('hi', { antigravity: broken('agy missing'), claude: broken('claude timeout'), paid, allowPaid: false }),
    (err) => /agy missing/.test(err.message) && /claude timeout/.test(err.message),
  );
  assert.equal(paidCalls, 0);

  await assert.rejects(
    askAi('hi', { antigravity: broken('agy missing'), claude: broken('claude timeout'), paid, allowPaid: true }),
    (err) => /agy missing/.test(err.message) && /claude timeout/.test(err.message) && /gemini depleted/.test(err.message),
  );
  assert.equal(paidCalls, 1);
});

test('a claude error result is an error, not an answer', () => {
  assert.throws(() => parseClaudeOutput(JSON.stringify({ is_error: true, result: 'usage limit reached' })), /usage limit/);
  assert.deepEqual(parseClaudeOutput(JSON.stringify({ is_error: false, result: '```json\n{"a":1}\n```' })), { a: 1 });
});

test('antigravity stream-json output parses final JSON result and rejects errors or non-JSON', () => {
  const okStream = [
    JSON.stringify({ event: 'init', init: { model: 'gemini-4-neon-xhigh' } }),
    JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: '```json\n{"ok":true}\n```\n' } }),
  ].join('\n');
  assert.deepEqual(parseAntigravityOutput(okStream), { ok: true });

  const errStream = JSON.stringify({ event: 'result', result: { status: 'ERROR', error: 'quota exceeded', response: '' } });
  assert.throws(() => parseAntigravityOutput(errStream), /quota exceeded/);

  const nonJsonStream = JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: 'plain text only' } });
  assert.throws(() => parseAntigravityOutput(nonJsonStream), /JSON/);

  assert.throws(() => parseAntigravityOutput(''), /no result/i);
});

test('an Antigravity answer is thrown away when any tool was used, because web search cannot be denied', () => {
  const step = (s) => JSON.stringify({ event: 'step_update', step_update: s });
  const answer = JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: '{"ok":true}' } });
  const searched = [step({ step_type: 'tool', tool_name: 'search_web', state: 'ACTIVE' }), answer].join('\n');
  assert.throws(() => parseAntigravityOutput(searched), /search_web/);
  const quoted = [step({ step_type: 'agent_response', text_delta: '"step_type":"tool"' }), answer].join('\n');
  assert.deepEqual(parseAntigravityOutput(quoted), { ok: true });
});

test('a provider that failed once is tried last for the rest of the run', async () => {
  let agyCalls = 0;
  const opts = {
    antigravity: async () => { agyCalls++; throw new Error('quota'); },
    claude: ok('claude'), paid: broken('paid'), allowPaid: false,
  };
  const warn = console.warn;
  console.warn = () => {};
  try {
    await askAi('one', opts);
    assert.equal((await askAi('two', opts)).model, 'claude');
  } finally {
    console.warn = warn;
  }
  assert.equal(agyCalls, 1);
});

test('agy arguments enforce stdin stream-json, sandbox, strict permissions, and never skip permissions', () => {
  const args = agyArgs('gemini-4-neon-xhigh');
  assert.ok(!args.includes('--dangerously-skip-permissions'));
  assert.equal(args[args.indexOf('--model') + 1], 'gemini-4-neon-xhigh');
  assert.equal(args[args.indexOf('--input-format') + 1], 'stream-json');
  assert.equal(args[args.indexOf('--output-format') + 1], 'stream-json');
  assert.ok(args.includes('--sandbox'));
  assert.ok(args.includes('--disable-slash-commands'));
  const settings = JSON.parse(args[args.indexOf('--settings') + 1]);
  assert.equal(settings.toolPermission, 'strict');
  assert.equal(settings.allowNonWorkspaceAccess, false);
  assert.equal(settings.enableTerminalSandbox, true);
  assert.equal(settings.useG1Credits, false);
  for (const rule of ['command(*)', 'read_file(*)', 'write_file(*)', 'read_url(*)', 'execute_url(*)', 'mcp(*)']) {
    assert.ok(AGY_SETTINGS.permissions.deny.includes(rule), `missing deny rule ${rule}`);
  }
});

test('json is found even with a sentence around it', () => {
  assert.deepEqual(parseJsonAnswer('Here it is:\n{"a":{"b":2}}\nDone.'), { a: { b: 2 } });
  assert.throws(() => parseJsonAnswer('sorry'), /JSON/);
});

test('paid API keys and parent-session settings are not handed to subscription CLIs', () => {
  const env = subscriptionEnv({
    PATH: 'p',
    ANTHROPIC_API_KEY: 'k',
    ANTHROPIC_BASE_URL: 'u',
    CLAUDECODE: '1',
    CLAUDE_CODE_SESSION_ID: 's',
    CLAUDE_CONFIG_DIR: 'c',
    GEMINI_API_KEY: 'g',
    GEMINI_API_BASE: 'gb',
    GOOGLE_API_KEY: 'gk',
    OPENAI_API_KEY: 'o',
    CUSTOM_API_KEY: 'x',
    ANTIGRAVITY_CSRF_TOKEN: 't',
    ANTIGRAVITY_LS_ADDRESS: 'addr',
    ORCA_AGENT_SESSION_ID: 'os',
  });
  assert.deepEqual(env, { PATH: 'p' });
});

test('Claude gets no tools, or web search alone when asked to look something up', () => {
  const tools = (args) => args[args.indexOf('--tools') + 1];
  assert.equal(tools(claudeArgs()), '');
  assert.ok(!claudeArgs().includes('--allowedTools'));
  assert.equal(tools(claudeArgs({ search: true })), 'WebSearch');
  assert.ok(claudeArgs({ search: true }).includes('--strict-mcp-config'));
});

test('Antigravity may search only when asked to, and no other tool is ever accepted', () => {
  const out = (tool) => [
    JSON.stringify({ event: 'step_update', step_update: { step_type: 'tool', tool_name: tool } }),
    JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: '{"ok":1}' } }),
  ].join('\n');
  assert.deepEqual(parseAntigravityOutput(out('search_web'), { search: true }), { ok: 1 });
  assert.throws(() => parseAntigravityOutput(out('search_web')), /used a tool/);
  assert.throws(() => parseAntigravityOutput(out('run_command'), { search: true }), /used a tool/);
});
