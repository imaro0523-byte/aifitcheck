/**
 * Text generation for everything except Shorts.
 *
 * Uses the owner's Antigravity (`agy`) and Claude Code (`claude -p`) subscriptions, which cost nothing extra.
 * The paid Gemini API is used only last and only when a caller explicitly allows it.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const AGY_MODEL = process.env.AGY_NEWS_MODEL || 'gemini-4-neon-high';
const CLAUDE_MODEL = process.env.CLAUDE_NEWS_MODEL || 'sonnet';
const GEMINI_BASE = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
const GEMINI_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'];

export const AGY_SETTINGS = Object.freeze({
  agentMode: '',
  toolPermission: 'strict',
  enableTerminalSandbox: true,
  allowNonWorkspaceAccess: false,
  disableSlashCommands: true,
  modelProvider: '',
  useG1Credits: false,
  permissions: {
    allow: [],
    ask: [],
    deny: ['command(*)', 'read_file(*)', 'write_file(*)', 'read_url(*)', 'execute_url(*)', 'mcp(*)'],
  },
});

export function agyArgs(model = AGY_MODEL) {
  return [
    '--model', model,
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    '--sandbox',
    '--disable-slash-commands',
    '--print-timeout', '280s',
    '--settings', JSON.stringify(AGY_SETTINGS),
  ];
}

export function parseJsonAnswer(text) {
  const start = text.search(/[{[]/);
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (start === -1 || end < start) throw new Error(`No JSON in the answer: ${text.slice(0, 120)}`);
  return JSON.parse(text.slice(start, end + 1));
}

export function parseClaudeOutput(stdout) {
  const out = JSON.parse(stdout);
  if (out.is_error) throw new Error(`Claude Code: ${String(out.result).slice(0, 200)}`);
  return parseJsonAnswer(String(out.result));
}

const SEARCH_TOOL = 'search_web';

export function parseAntigravityOutput(stdout, { search = false } = {}) {
  let result = null;
  let tool = '';
  for (const raw of String(stdout || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('{')) continue;
    try {
      const evt = JSON.parse(line);
      if (evt?.event === 'result' && evt.result) result = evt.result;
      if (evt?.step_update?.step_type === 'tool' && !(search && evt.step_update.tool_name === SEARCH_TOOL)) {
        tool = evt.step_update.tool_name || 'unknown';
      }
    } catch {}
  }
  // The deny list has no rule for web search, so an answer made with any tool is not trusted.
  if (tool) throw new Error(`Antigravity used a tool (${tool}); answer discarded`);
  if (!result) throw new Error('Antigravity returned no result event');
  if (result.status !== 'SUCCESS') {
    throw new Error(`Antigravity (${result.status || 'ERROR'}): ${String(result.error || result.response || '').slice(0, 200)}`);
  }
  return parseJsonAnswer(String(result.response || ''));
}

/** Without API keys CLIs can only bill subscriptions; without session vars they start fresh. */
export function subscriptionEnv(env) {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([k]) => !/^(ANTHROPIC_|CLAUDE|ORCA_|ANTIGRAVITY_|GEMINI_|GOOGLE_API_KEY|OPENAI_)|_API_KEY$/i.test(k),
    ),
  );
}

export function askAntigravitySubscription(prompt, { search = false } = {}) {
  // Prompts contain untrusted web text: empty temp cwd, strict + deny-all settings, stdin stream-json.
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aispeclab-agy-'));
  const cleanup = () => {
    try { fs.rmSync(cwd, { recursive: true, force: true }); } catch {}
  };
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, val) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn(val);
    };
    const child = spawn('agy', agyArgs(AGY_MODEL), {
      cwd,
      env: subscriptionEnv(process.env),
      windowsHide: true,
      timeout: search ? 150000 : 300000, // the story writer as a whole gets 15 minutes
    });
    let out = '';
    let err = '';
    child.stdout.setEncoding('utf8').on('data', (d) => {
      out += d;
      if (!search && /"step_type":"tool".*\n/.test(out)) child.kill();
    });
    child.stderr.setEncoding('utf8').on('data', (d) => (err += d));
    child.stdin.on('error', () => {});
    child.on('error', (e) => finish(reject, new Error(`Antigravity could not start: ${e.message}`)));
    child.on('close', (code, signal) => {
      try {
        finish(resolve, { json: parseAntigravityOutput(out, { search }), model: `agy-${AGY_MODEL} (subscription)` });
      } catch (e) {
        const fallback = signal
          ? `Antigravity terminated (${signal})`
          : `Antigravity exited ${code}: ${err.trim().slice(0, 200)}`;
        finish(reject, new Error(out.trim() ? e.message : fallback));
      }
    });
    const tools = search ? `Use no tool except ${SEARCH_TOOL}, at most 4 times.` : 'Do not call any tools.';
    const content = `Follow the task exactly and answer with JSON only. ${tools}\n\n${prompt}`;
    child.stdin.end(`${JSON.stringify({ event: 'user', message: { content } })}\n`, 'utf8');
  });
}

/** Prompts contain untrusted web text, so the session gets no MCP servers, no settings and no tool but web search. */
export function claudeArgs({ search = false } = {}) {
  return [
    '-p', '--model', CLAUDE_MODEL, '--output-format', 'json', '--tools', search ? 'WebSearch' : '', '--strict-mcp-config',
    ...(search ? ['--allowedTools', 'WebSearch'] : []),
    '--setting-sources', '', '--no-session-persistence', '--system-prompt', 'Follow the task exactly and answer with JSON only.',
  ];
}

/** An answer made with web search. Use it only to find pages; what they say has to be read separately. */
export const searchWeb = (prompt) => askAi(prompt, {
  antigravity: (p) => askAntigravitySubscription(p, { search: true }),
  claude: (p) => askClaudeSubscription(p, { search: true }),
  allowPaid: false,
});

export function askClaudeSubscription(prompt, { search = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('claude', claudeArgs({ search }), { cwd: os.tmpdir(), env: subscriptionEnv(process.env), windowsHide: true, timeout: search ? 240000 : 600000 });
    let out = '';
    let err = '';
    child.stdout.setEncoding('utf8').on('data', (d) => (out += d));
    child.stderr.setEncoding('utf8').on('data', (d) => (err += d));
    child.stdin.on('error', () => {}); // reported through 'close'
    child.on('error', (e) => reject(new Error(`Claude Code could not start: ${e.message}`)));
    child.on('close', (code) => {
      try {
        resolve({ json: parseClaudeOutput(out), model: `claude-${CLAUDE_MODEL} (subscription)` });
      } catch (e) {
        reject(new Error(out ? e.message : `Claude Code exited ${code}: ${err.slice(0, 200)}`));
      }
    });
    child.stdin.end(prompt, 'utf8');
  });
}

export async function askGeminiApi(prompt) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
  let lastError = '';
  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(`${GEMINI_BASE}/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        signal: AbortSignal.timeout(180000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        }),
      });
      const text = await res.text();
      if (!res.ok) {
        lastError = `${model}: HTTP ${res.status} ${text.slice(0, 200)}`;
        if (/spending cap|credits are depleted/i.test(text)) break; // every model shares the same budget
        continue;
      }
      const parts = JSON.parse(text)?.candidates?.[0]?.content?.parts || [];
      return { json: parseJsonAnswer(parts.filter((p) => !p.thought).map((p) => p.text || '').join('')), model };
    } catch (err) {
      lastError = `${model}: ${err.message}`;
    }
  }
  throw new Error(`Gemini failed (${lastError})`);
}

const oneLine = (msg) => String(msg || '').replace(/\s+/g, ' ').trim().slice(0, 200);

// A provider that is out of quota or hangs would cost minutes on every call, so it goes last after one failure.
const failedBefore = new WeakSet();

export async function askAi(
  prompt,
  {
    subscription,
    antigravity = askAntigravitySubscription,
    claude = askClaudeSubscription,
    paid = askGeminiApi,
    allowPaid = process.env.ALLOW_PAID_API === '1',
  } = {},
) {
  const providers = subscription
    ? [['subscription', subscription]]
    : [['antigravity', antigravity], ['claude', claude]]; // the owner keeps the Claude quota for other work
  providers.sort((a, b) => failedBefore.has(a[1]) - failedBefore.has(b[1]));

  const errors = [];
  for (let i = 0; i < providers.length; i++) {
    const [name, run] = providers[i];
    try {
      return await run(prompt);
    } catch (err) {
      const reason = `${name}: ${oneLine(err.message)}`;
      errors.push(reason);
      failedBefore.add(run);
      const next = providers[i + 1]?.[0] || (allowPaid ? 'paid API' : null);
      if (next) console.warn(`[ai] ${reason}; trying ${next}.`);
    }
  }
  if (allowPaid) {
    try {
      return await paid(prompt);
    } catch (err) {
      errors.push(`paid: ${oneLine(err.message)}`);
    }
  }
  throw new Error(`All AI providers failed (${errors.join(' | ')})`);
}
