/** Offline unit tests for privacy-first anonymous traffic attribution allowlists. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';

const repo = path.resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const ts = require('typescript');

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'traffic-attr-'));
after(() => fs.rmSync(out, { recursive: true, force: true }));

for (const file of ['lib/translation-coverage', 'lib/site-config', 'lib/traffic-attribution']) {
  const source = fs.readFileSync(path.join(repo, `src/${file}.ts`), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: 'commonjs', target: 'es2022' } });
  fs.writeFileSync(path.join(out, `${path.basename(file)}.js`), outputText.replace(/require\("@\/(lib|types)\//g, 'require("./'));
}

const {
  buildAttributionPlan,
  classifyCampaign,
  classifyChannel,
  classifyClip,
  classifySection,
} = require(path.join(out, 'traffic-attribution.js'));

test('classifies explicit UTM sources into allowlisted channels only', () => {
  assert.equal(classifyChannel('youtube', '', 'aispeclab.com'), 'youtube');
  assert.equal(classifyChannel('THREADS', '', 'aispeclab.com'), 'threads');
  assert.equal(classifyChannel('twitter', '', 'aispeclab.com'), 'x');
  assert.equal(classifyChannel('bsky', '', 'aispeclab.com'), 'bluesky');
  assert.equal(classifyChannel('instagram', '', 'aispeclab.com'), 'instagram');
  assert.equal(classifyChannel('evil_injection_payload?foo=1', '', 'aispeclab.com'), 'other');
});

test('classifies organic referrers when UTM source is absent', () => {
  assert.equal(classifyChannel('', 'https://www.google.co.kr/search?q=mac+mini', 'aispeclab.com'), 'google');
  assert.equal(classifyChannel('', 'https://m.search.naver.com/search.naver', 'aispeclab.com'), 'naver');
  assert.equal(classifyChannel('', 'https://t.co/abc123', 'aispeclab.com'), 'x');
  assert.equal(classifyChannel('', 'https://l.threads.com/', 'aispeclab.com'), 'threads');
  assert.equal(classifyChannel('', 'https://www.youtube.com/', 'aispeclab.com'), 'youtube');
  assert.equal(classifyChannel('', 'https://bsky.app/', 'aispeclab.com'), 'bluesky');
  assert.equal(classifyChannel('', 'https://aispeclab.com/ko/mac/', 'aispeclab.com'), 'direct');
  assert.equal(classifyChannel('', '', 'aispeclab.com'), 'direct');
});

test('classifies localized paths into landing sections', () => {
  assert.equal(classifySection('/ko/mac/'), 'mac');
  assert.equal(classifySection('/en/rtx/'), 'rtx');
  assert.equal(classifySection('/zh-cn/android/'), 'android');
  assert.equal(classifySection('/ko/shorts/'), 'shorts');
  assert.equal(classifySection('/en/device/rtx-4060-8gb/'), 'device');
  assert.equal(classifySection('/en/model/qwen-4-35b-a3b/'), 'model');
  assert.equal(classifySection('/en/'), 'home');
  assert.equal(classifySection('/'), 'home');
  assert.equal(classifySection('/en/cloud-ai/'), 'cloud');
  assert.equal(classifySection('/ko/privacy/'), 'other');
});

test('rejects unknown campaign/clip tags so arbitrary strings are never sent to counter API', () => {
  assert.equal(classifyCampaign('device_fit_ko'), 'device_fit_ko');
  assert.equal(classifyCampaign('unknown_campaign_secret'), null);
  assert.equal(classifyClip('4060'), '4060');
  assert.equal(classifyClip('user_email@example.com'), null);
});

test('builds complete anonymous attribution keys for campaign URLs', () => {
  const plan = buildAttributionPlan('2026-12-30', {
    search: '?utm_source=threads&utm_medium=social&utm_campaign=device_fit_ko&utm_content=mini',
    pathname: '/ko/shorts/',
    referrer: 'https://www.threads.com/',
    currentHost: 'aispeclab.com',
  });
  assert.equal(plan.channel, 'threads');
  assert.equal(plan.section, 'shorts');
  assert.equal(plan.campaign, 'device_fit_ko');
  assert.equal(plan.clip, 'mini');
  assert.equal(plan.hasExplicitUtm, true);
  assert.deepEqual(plan.keys, [
    'd-2026-12-30-ch-threads',
    'd-2026-12-30-sec-shorts',
    'd-2026-12-30-camp-device_fit_ko',
    'd-2026-12-30-clip-mini',
  ]);
});
