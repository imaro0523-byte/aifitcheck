/**
 * Text generation for everything except Shorts.
 *
 * Uses the owner's Claude Code subscription (`claude -p`), which costs nothing extra.
 * The paid Gemini API is used only when a caller explicitly allows it.
 */

import { spawn } from 'node:child_process';
import os from 'node:os';

const CLAUDE_MODEL = process.env.CLAUDE_NEWS_MODEL || 'sonnet';
const GEMINI_BASE = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
const GEMINI_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'];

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

/** Without API keys `claude` can only bill the subscription; without CLAUDE* it is a fresh session. */
export function subscriptionEnv(env) {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !/^(ANTHROPIC_|CLAUDE|ORCA_)/.test(k)));
}

export function askClaudeSubscription(prompt) {
  // Prompts contain untrusted web text, so the session gets no tools, no MCP servers and no settings.
  const args = [
    '-p', '--model', CLAUDE_MODEL, '--output-format', 'json', '--tools', '', '--strict-mcp-config',
    '--setting-sources', '', '--no-session-persistence', '--system-prompt', 'Follow the task exactly and answer with JSON only.',
  ];
  return new Promise((resolve, reject) => {
    const child = spawn('claude', args, { cwd: os.tmpdir(), env: subscriptionEnv(process.env), windowsHide: true, timeout: 600000 });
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

export async function askAi(
  prompt,
  { subscription = askClaudeSubscription, paid = askGeminiApi, allowPaid = process.env.ALLOW_PAID_API === '1' } = {},
) {
  try {
    return await subscription(prompt);
  } catch (err) {
    if (!allowPaid) throw err;
    console.warn(`[ai] ${err.message}; using the paid API for this backup run.`);
    return paid(prompt);
  }
}
