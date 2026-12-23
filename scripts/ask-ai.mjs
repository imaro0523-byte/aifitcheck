#!/usr/bin/env node
/** Prompt on stdin, JSON answer on stdout. Lets the Python scripts use the subscription too. */
import { askAi } from './lib/ask-ai.mjs';

let prompt = '';
for await (const chunk of process.stdin.setEncoding('utf8')) prompt += chunk;
try {
  process.stdout.write(JSON.stringify(await askAi(prompt)));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
