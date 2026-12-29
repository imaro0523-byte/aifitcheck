/** Offline test: a visitor's own GPU must never be answered with the memory size of a similar product. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';

const repo = path.resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const ts = require('typescript');

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hw-match-'));
after(() => fs.rmSync(out, { recursive: true, force: true }));
for (const file of ['types/schema', 'lib/known-gpus', 'lib/hardware-detector', 'lib/deep-scan-parser', 'lib/calculator', 'lib/compare']) {
  const source = fs.readFileSync(path.join(repo, `src/${file}.ts`), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: 'commonjs', target: 'es2022' } });
  fs.writeFileSync(path.join(out, `${path.basename(file)}.js`), outputText.replace(/require\("@\/(lib|types)\//g, 'require("./'));
}
const { KNOWN_GPUS } = require(path.join(out, 'known-gpus.js'));
const { detectHardwareProfile, findKnownGpu, isLikelyIntegratedRenderer, matchDeviceByRenderer } = require(path.join(out, 'hardware-detector.js'));
const { applyDeepScanToProfile, parseDeepScanText } = require(path.join(out, 'deep-scan-parser.js'));
const devices = JSON.parse(fs.readFileSync(path.join(repo, 'src/data/devices.json'), 'utf8'));
const models = JSON.parse(fs.readFileSync(path.join(repo, 'src/data/local-models.json'), 'utf8'));
const { defaults, familyOf, modelsFor } = require(path.join(out,'compare.js'));
const { estimateInference, buildProfileFromDevice } = require(path.join(out,'calculator.js'));

test('comparison defaults resolve to real devices and filter OS-specific apps', () => {
  for (const [family, pair] of Object.entries(defaults)) {
    for (const slug of pair) assert.equal(familyOf(devices.find(d => d.slug === slug)), family);
  }
  const has = (family, slug) => modelsFor(family, models).some(m => m.slug === slug);
  assert.ok(has('iphone','private-llm-gemma-2-2b'));
  assert.ok(!has('galaxy','private-llm-gemma-2-2b'));
  assert.ok(has('galaxy','qwen-3-5-2b'));
  assert.ok(has('rtx','qwen-4-35b-a3b'));
  assert.ok(has('mac','meta-muse-glimmer-1-5-30b'));
});

test('GPU offload ceiling and shared RAM budgets agree with the comparison', () => {
  const profile = slug => buildProfileFromDevice(devices.find(d => d.slug === slug));
  const gpu = profile('rtx-5060-8gb');
  const gemma = models.find(m => m.slug === 'gemma-4-12b');
  assert.equal(estimateInference(gemma, gpu).status, 'partial-offload');
  assert.equal(estimateInference({...gemma,minMemoryGB:9.8}, gpu).status, 'partial-offload');
  assert.equal(estimateInference({...gemma,minMemoryGB:9.81}, gpu).status, 'too-heavy');
  for (const [slug, budget] of [['iphone-17',4.8],['galaxy-s26-ultra-16gb',9.6],['mac-mini-m6-16gb',11.2]]) {
    assert.equal(estimateInference(gemma,profile(slug)).usableMemoryGB, budget);
  }
  const qwen = models.find(m => m.slug === 'qwen-3-5-9b');
  const laptop = {...profile('intel-iris-xe'),ramGB:16};
  assert.notEqual(estimateInference(qwen,laptop).status, 'too-heavy');
  assert.equal(estimateInference({...qwen, minMemoryGB:qwen.minMemoryGB+qwen.longContextExtraGB},laptop).status, 'too-heavy');
});

const nvidia = (n) => `ANGLE (NVIDIA, NVIDIA GeForce ${n} (0x00002D04) Direct3D11 vs_5_0 ps_5_0, D3D11)`;
const amd = (n) => `ANGLE (AMD, AMD Radeon${n} (0x00007550) Direct3D11 vs_5_0 ps_5_0, D3D11)`;
const intel = (n) => `ANGLE (Intel, Intel(R) ${n} (0x000064A0) Direct3D11 vs_5_0 ps_5_0, D3D11)`;
const mac = (n) => `ANGLE (Apple, ANGLE Metal Renderer: Apple ${n}, Unspecified Version)`;

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36';
const MACOS = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36';

/** Runs the real page entry point with a browser that reports `renderer`. */
async function detect(renderer, userAgent = WINDOWS) {
  const gl = { RENDERER: 1, getExtension: () => null, getParameter: () => renderer };
  const fakes = {
    window: {},
    navigator: { userAgent, hardwareConcurrency: 8, maxTouchPoints: 0 },
    document: { createElement: () => ({ getContext: () => gl }) },
  };
  for (const [key, value] of Object.entries(fakes)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  return detectHardwareProfile(devices, { runBenchmark: false });
}

test('cards outside the catalogue are reported with their own memory', async () => {
  const cases = [
    [nvidia('RTX 5060'), 8],
    [nvidia('RTX 5060 Ti'), 8],
    [nvidia('RTX 5050'), 8],
    [nvidia('RTX 4070 Ti'), 12],
    [nvidia('RTX 2060'), 6],
    [nvidia('GTX 1650'), 4],
    [nvidia('GTX 1060 3GB'), 3],
    [nvidia('GTX 1080 Ti'), 11],
    [nvidia('GTX 970'), 4],
    [nvidia('MX450'), 2],
    [nvidia('RTX 5090 Laptop GPU'), 24],
    [nvidia('RTX 5080 Laptop GPU'), 16],
    [nvidia('RTX 5070 Ti Laptop GPU'), 12],
    [nvidia('RTX 5070 Laptop GPU'), 8],
    [nvidia('RTX 5060 Laptop GPU'), 8],
    [nvidia('RTX 3080 Laptop GPU'), 8],
    [nvidia('RTX 3050 6GB Laptop GPU'), 6],
    [nvidia('GTX 1660 Ti with Max-Q Design'), 6],
    [nvidia('RTX 5090 D V2'), 24],
    ['ANGLE (NVIDIA, NVIDIA RTX PRO 6000 Blackwell Workstation Edition (0x00002BB1) Direct3D11 vs_5_0 ps_5_0, D3D11)', 96],
    [amd(' RX 9060 XT'), 8],
    [amd(' RX 9070 GRE'), 12],
    [amd(' RX 7600 XT'), 16],
    [amd(' RX 6700'), 10],
    [amd(' RX 6800M'), 12],
    [amd(' RX 6800S'), 8],
    [amd(' RX 5700 XT'), 8],
    [intel('Arc(TM) A750 Graphics'), 8],
    [intel('Arc(TM) B570 Graphics'), 10],
  ];
  for (const [renderer, vramGB] of cases) {
    const profile = await detect(renderer);
    assert.equal(profile.vramGB, vramGB, `${renderer} → ${profile.gpuName} ${profile.vramGB} GB`);
    assert.equal(profile.memoryType, 'dedicated-vram', renderer);
    assert.equal(profile.isLaptop, /Laptop|Max-Q|RX \d+[MS]\b/.test(renderer), renderer);
  }
});

test('every listed card is found by its own name', () => {
  const brand = (g) => (g.kind === 'apple' ? 'Apple' : /^r?[tg]?tx|^titan/.test(g.name) ? 'NVIDIA GeForce' : /^arc/.test(g.name) ? 'Intel(R)' : 'AMD Radeon');
  for (const g of KNOWN_GPUS) {
    const label = `${brand(g)} ${g.name}${g.kind === 'laptop' && /^[rg]tx /.test(g.name) ? ' Laptop GPU' : ''}`;
    assert.equal(findKnownGpu(label), g, label);
  }
});

test('cards in the catalogue still open their own page', () => {
  const cases = [
    [nvidia('RTX 5090'), 'rtx-5090-32gb'],
    [nvidia('RTX 5070'), 'rtx-5070-12gb'],
    [nvidia('RTX 5070 Ti'), 'rtx-5070-ti-16gb'],
    [nvidia('RTX 4070 Ti SUPER'), 'rtx-4070-ti-super-16gb'],
    [nvidia('RTX 4070 SUPER'), 'rtx-4070-super-12gb'],
    [nvidia('RTX 4060 Ti'), 'rtx-4060-ti-8gb'],
    [nvidia('RTX 4060 Laptop GPU'), 'rtx-4060-laptop-8gb'],
    [nvidia('RTX 4060'), 'rtx-4060-8gb'],
    [nvidia('RTX 3050 Laptop GPU'), 'rtx-3050-laptop-4gb'],
    [nvidia('GTX 1660 SUPER'), 'gtx-1660-super-6gb'],
    [amd(' RX 7900 XTX'), 'rx-7900-xtx-24gb'],
    [amd(' RX 6700 XT'), 'rx-6700-xt-12gb'],
    [amd(' RX 7700S'), 'rx-7700s-laptop-8gb'],
    [amd(' 780M Graphics'), 'amd-radeon-780m'],
    [intel('Arc(TM) B580 Graphics'), 'intel-arc-b580-12gb'],
    [mac('M4'), 'macbook-air-m4-16gb'],
    [mac('M4 Pro'), 'macbook-pro-m4-pro-24gb'],
    [mac('M4 Max'), 'macbook-pro-m4-max-36gb'],
    [mac('M1'), 'macbook-air-m1-8gb'],
  ];
  for (const [renderer, slug] of cases) assert.equal(matchDeviceByRenderer(renderer, devices)?.slug, slug, renderer);
  for (const d of devices.filter((x) => x.category !== 'smartphone')) {
    const own = matchDeviceByRenderer(d.shortName, devices);
    assert.ok(own === null || own.vramGB === d.vramGB, `${d.shortName} → ${own?.slug}`);
  }
});

test('a Mac chip gets the smallest memory it was sold with, never another chip', async () => {
  const cases = [
    ['M1 Pro', 16, 200],
    ['M1 Max', 32, 400],
    ['M2 Ultra', 64, 800],
    ['M3 Max', 36, 300],
    ['M3 Ultra', 96, 819],
    ['M5 Ultra', 96, 1200],
    ['M5', 16, 153],
    ['M5 Pro', 24, 307],
    ['M5 Max', 36, 460],
    ['M6', 16, 153],
  ];
  for (const [chip, ramGB, bandwidth] of cases) {
    const p = await detect(mac(chip), MACOS);
    assert.deepEqual([p.gpuName, p.category, p.vramGB, p.memoryBandwidthGBs], [`Apple ${chip}`, 'apple-silicon', ramGB, bandwidth]);
  }
});

test('Firefox hides the model, so the placeholder it sends is not taken as the real card', async () => {
  // https://github.com/mozilla-firefox/firefox/blob/main/dom/canvas/SanitizeRenderer.cpp
  const onMac = await detect('ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar', MACOS);
  assert.deepEqual([onMac.matchedDevice, onMac.gpuName, onMac.ramGB], [null, 'Apple Silicon', 16]);

  const nv = await detect('ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar');
  assert.deepEqual([nv.matchedDevice, nv.gpuName, nv.vramGB], [null, 'NVIDIA GeForce', 8]);

  const arc = await detect('ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics Direct3D11 vs_5_0 ps_5_0), or similar');
  assert.deepEqual([arc.matchedDevice, arc.gpuName, arc.category], [null, 'Intel Graphics', 'integrated-gpu']);

  const apu = await detect('ANGLE (AMD, Radeon HD 3200 Graphics Direct3D11 vs_5_0 ps_5_0), or similar');
  assert.deepEqual([apu.gpuName, apu.category], ['AMD Radeon', 'integrated-gpu']);
});

test('graphics built into a processor are not mistaken for a card', async () => {
  for (const r of [amd('(TM) 680M'), amd('(TM) 8060S Graphics'), intel('Arc(TM) 140V GPU (16GB)'), intel('Arc(TM) B390 GPU')]) {
    assert.ok(isLikelyIntegratedRenderer(r), r);
    assert.equal((await detect(r)).category, 'integrated-gpu', r);
  }
  for (const r of [amd(' RX 6800M'), intel('Arc(TM) B580 Graphics'), nvidia('RTX 5060')]) assert.ok(!isLikelyIntegratedRenderer(r), r);
});

test('a pasted scan keeps the measured memory and the right speed', async () => {
  const scan = async (text, renderer, ua) => applyDeepScanToProfile(await detect(renderer, ua), parseDeepScanText(text, devices), devices);

  const m1max = await scan('Chip: Apple M1 Max\nMemory: 64 GB', mac('M1 Max'), MACOS);
  assert.deepEqual([m1max.ramGB, m1max.vramGB, m1max.memoryBandwidthGBs], [64, 64, 400]);

  const m4max = await scan('Chip: Apple M4 Max\nMemory: 128 GB', 'Apple GPU', MACOS);
  assert.deepEqual([m4max.deviceSlug, m4max.vramGB], ['macbook-pro-m4-max-128gb', 128]);

  const ti16 = await scan('NVIDIA GeForce RTX 4060 Ti, 16380 MiB\nRAM_BYTES: 34359738368', nvidia('RTX 4060 Ti'));
  assert.deepEqual([ti16.deviceSlug, ti16.vramGB], ['rtx-4060-ti-16gb', 16]);

  // The 5070 laptop chip is sold with 8 GB and with 12 GB.
  const laptop12 = await scan('NVIDIA GeForce RTX 5070 Laptop GPU, 12227 MiB\nRAM_BYTES: 34359738368', 'Intel(R) UHD Graphics');
  assert.deepEqual([laptop12.matchedDevice?.slug, laptop12.vramGB, laptop12.memoryBandwidthGBs, laptop12.category], ['rtx-5070-laptop-12gb', 12, 384, 'laptop-gpu']);
  const laptop8 = await scan('NVIDIA GeForce RTX 5070 Laptop GPU, 8188 MiB\nRAM_BYTES: 17179869184', 'Intel(R) UHD Graphics');
  assert.equal(laptop8.matchedDevice?.slug, 'rtx-5070-laptop-8gb');

  const card12 = await scan('NVIDIA GeForce RTX 3080, 12288 MiB\nRAM_BYTES: 34359738368', nvidia('RTX 3080'));
  assert.equal(card12.vramGB, 12);
});

test('an unlisted card is not graded below a slower listed one', async () => {
  const score = async (r, ua) => (await detect(r, ua)).benchmarkScore;
  assert.ok((await score(nvidia('RTX 5060'))) >= (await score(nvidia('RTX 4060'))));
  assert.ok((await score(nvidia('RTX 5090 Laptop GPU'))) >= (await score(nvidia('RTX 4090 Laptop GPU'))));
  assert.ok((await score(nvidia('GTX 1650'))) < (await score(nvidia('RTX 3050'))));
  assert.ok((await score(mac('M5'), MACOS)) >= (await score(mac('M4'), MACOS)));
  assert.ok((await score(mac('M1 Max'), MACOS)) > (await score(mac('M4'), MACOS)));
  assert.ok((await score(amd('(TM) 680M'))) < (await score(nvidia('RTX 4060'))));
});
