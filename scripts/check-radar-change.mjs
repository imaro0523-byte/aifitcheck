#!/usr/bin/env node
/** Tells `frontier-lab-radar.yml` whether the radar change may merge by itself (`safe=true`). */
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { reasonsToWait } from './lib/radar-feed.mjs';

const FILE = 'src/data/rankings.json';
const before = JSON.parse(execFileSync('git', ['show', `HEAD:${FILE}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
const reasons = reasonsToWait(before, JSON.parse(readFileSync(FILE, 'utf8')));

console.log(reasons.length ? `Waiting for a person: ${reasons.join('; ')}` : 'Only the popularity box changed: safe to merge.');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `safe=${reasons.length === 0}\n`);
