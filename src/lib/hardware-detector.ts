/**
 * AISpecLab — 3-Layer Browser Hardware Detector
 *
 * Layer 1: WebGPU dual-adapter auto-wake (high-performance + low-power) with a
 *          ~1.6s WGSL compute-shader FMA benchmark (hard 2500ms timeout).
 * Layer 2: Silent WebGL2/WebGL fallback (WEBGL_debug_renderer_info + UA heuristics).
 * Layer 3: Windows integrated-GPU (dual-GPU) suspect detector.
 *
 * 100% client-side. Every browser API is feature-checked and wrapped so this
 * module NEVER throws — not in SSR/static export, headless, Safari, Firefox or iOS.
 */

import type {
  ComputeArchitecture,
  DetectionSource,
  DeviceCategory,
  DeviceSpec,
  GpuVendor,
  HardwareProfile,
  MemoryType,
} from '@/types/schema';
import {
  buildProfileFromDevice,
  calculateUsableMemoryGB,
  estimateScoreFromSimilarDevice,
  estimateScoreFromUsableMemory,
  scoreToGrade,
} from './calculator';
import { KNOWN_GPUS, type KnownGpu } from './known-gpus';

/* ==========================================================================
   Minimal WebGPU typings (lib.dom does not ship WebGPU types)
   ========================================================================== */

interface GpuAdapterInfoLike {
  vendor?: string;
  architecture?: string;
  device?: string;
  description?: string;
  isFallbackAdapter?: boolean;
}

interface GpuBufferLike {
  destroy(): void;
}

interface GpuDeviceLike {
  queue: {
    submit(buffers: unknown[]): void;
    onSubmittedWorkDone(): Promise<void>;
  };
  createShaderModule(desc: { code: string }): unknown;
  createComputePipeline(desc: {
    layout: 'auto';
    compute: { module: unknown; entryPoint: string };
  }): { getBindGroupLayout(index: number): unknown };
  createBuffer(desc: { size: number; usage: number }): GpuBufferLike;
  createBindGroup(desc: { layout: unknown; entries: { binding: number; resource: { buffer: GpuBufferLike } }[] }): unknown;
  createCommandEncoder(): {
    beginComputePass(): {
      setPipeline(p: unknown): void;
      setBindGroup(index: number, group: unknown): void;
      dispatchWorkgroups(x: number): void;
      end(): void;
    };
    finish(): unknown;
  };
  destroy?: () => void;
}

interface GpuAdapterLike {
  info?: GpuAdapterInfoLike;
  isFallbackAdapter?: boolean;
  requestAdapterInfo?: () => Promise<GpuAdapterInfoLike>;
  requestDevice(): Promise<GpuDeviceLike>;
}

interface GpuLike {
  requestAdapter(options?: { powerPreference?: 'high-performance' | 'low-power' }): Promise<GpuAdapterLike | null>;
}

type NavigatorWithExtras = Navigator & {
  gpu?: GpuLike;
  deviceMemory?: number;
  userAgentData?: { mobile?: boolean; platform?: string };
};

/* ==========================================================================
   Generic safe helpers
   ========================================================================== */

const hasWindow = (): boolean => typeof window !== 'undefined' && typeof navigator !== 'undefined';

function getNavigator(): NavigatorWithExtras | null {
  try {
    return hasWindow() ? (navigator as NavigatorWithExtras) : null;
  } catch {
    return null;
  }
}

function getUserAgent(userAgent?: string): string {
  if (typeof userAgent === 'string') return userAgent;
  try {
    return getNavigator()?.userAgent ?? '';
  } catch {
    return '';
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise.then(
      (value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      },
    );
  });
}

const now = (): number => {
  try {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  } catch {
    return Date.now();
  }
};

/* ==========================================================================
   Renderer string normalization & device matching
   ========================================================================== */

/**
 * Firefox replaces the real model with one placeholder per brand: every Mac is "Apple M1", every
 * recent GeForce is "GeForce GTX 980". Only the brand is true.
 * https://github.com/mozilla-firefox/firefox/blob/main/dom/canvas/SanitizeRenderer.cpp
 */
const MASKED_SUFFIX = /,\s*or similar\s*$/i;

const isMaskedRenderer = (raw: string): boolean => MASKED_SUFFIX.test(String(raw ?? ''));

/** Extracts the GPU model part from ANGLE / Direct3D / OpenGL / Metal renderer strings. */
function extractRendererCore(raw: string): string {
  let s = String(raw ?? '').trim().replace(MASKED_SUFFIX, '');
  // "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Direct3D11 vs_5_0 ps_5_0, D3D11)"
  const angle = /^ANGLE\s*\((.*)\)\s*$/i.exec(s);
  if (angle) {
    const parts = angle[1].split(/,\s*/);
    s = parts.length >= 2 ? parts[1] : parts[0];
  }
  return s;
}

/** Lowercase, wrapper-stripped, space-normalized token string used for alias comparison. */
export function normalizeRendererString(raw: string): string {
  let s = extractRendererCore(raw).toLowerCase();
  s = s
    .replace(/\(tm\)|\(r\)|™|®/g, ' ')
    .replace(/\(0x[0-9a-f]+\)/g, ' ')
    .replace(/angle metal renderer:?/g, ' ')
    .replace(/\bdirect3d\s*\d+\w*\b/g, ' ')
    .replace(/\bd3d\d+\w*\b/g, ' ')
    .replace(/\b[vp]s_\d_\d\b/g, ' ')
    .replace(/\bopengl( engine| es)?\b[\s\d.]*/g, ' ')
    .replace(/\bvulkan\b[\s\d.]*/g, ' ')
    .replace(/\/pcie\/sse2|\/sse2|\/pcie/g, ' ')
    .replace(/\bcompatibility mode\b|\bunspecified version\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    // "4060ti" -> "4060 ti", "7900xtx" -> "7900 xtx"; keeps letter+digit tokens like "m3" intact.
    .replace(/(\d)([a-z])/g, '$1 $2');
  return s.replace(/\s+/g, ' ').trim();
}

const LAPTOP_TOKENS = /\b(laptop|mobile|max q|maxq|notebook)\b/;

/** Laptop chip, judged by its name. "RTX PRO 6000 Max-Q Workstation Edition" is a desktop card. */
const isLaptopName = (normalized: string): boolean => LAPTOP_TOKENS.test(normalized) && !/\bworkstation\b/.test(normalized);

/** Words that turn a model into another product: "RTX 4070" and "RTX 4070 Ti", "M4" and "M4 Pro". */
const VARIANT_WORD = /^(ti|super|xt|xtx|gre|pro|max|ultra|m|s|d)\b/;

const MEMORY_IN_NAME = /\b(\d+) gb\b/;

/**
 * Brand / filler words removed before specificity scoring so that a verbose alias like
 * "geforce rtx 4060" cannot outrank the more specific "rtx 4060 ti".
 */
const GENERIC_WORDS =
  /\b(nvidia|geforce|amd|ati|radeon|intel|apple|qualcomm|graphics|gpu|corporation|corp|inc|series|tm|r)\b/g;

const stripGeneric = (s: string): string => s.replace(GENERIC_WORDS, ' ').replace(/\s+/g, ' ').trim();

/** True when `model` stands in `haystack` as whole words and no variant word follows it. */
function namesModel(haystack: string, model: string): boolean {
  const at = haystack.indexOf(` ${model} `);
  return at >= 0 && !VARIANT_WORD.test(haystack.slice(at + model.length + 2));
}

/** Finds a GPU or Mac chip that is not in the catalogue. */
export function findKnownGpu(rawRenderer: string): KnownGpu | null {
  if (!rawRenderer || isMaskedRenderer(rawRenderer)) return null;
  const normalized = normalizeRendererString(rawRenderer);
  const haystack = ` ${stripGeneric(normalized)} `;
  const laptop = isLaptopName(normalized);
  let best: KnownGpu | null = null;
  for (const gpu of KNOWN_GPUS) {
    if (best && gpu.name.length <= best.name.length) continue;
    if (gpu.kind === 'desktop' && laptop) continue;
    // GeForce laptop chips share the desktop name; other brands mark them in the model itself.
    if (gpu.kind === 'laptop' && !laptop && /^[rg]tx /.test(gpu.name)) continue;
    if (namesModel(haystack, gpu.name)) best = gpu;
  }
  if (!best) return null;
  const isCard = best.kind !== 'integrated' && best.kind !== 'apple';
  const named = isCard ? MEMORY_IN_NAME.exec(haystack) : null; // "GTX 1060 3GB"
  return named ? { ...best, memoryGB: Number(named[1]) } : best;
}

/**
 * Matches a raw renderer / GPU name to the most specific catalog device.
 * Longest whole-token alias wins, so "RTX 4060 Ti" beats "RTX 4060" and
 * "RTX 4060 Laptop" beats the desktop "RTX 4060".
 * Returns null rather than a similar product with a different memory size.
 */
export function matchDeviceByRenderer(rawRenderer: string, devices: DeviceSpec[]): DeviceSpec | null {
  try {
    if (!rawRenderer || !Array.isArray(devices) || devices.length === 0) return null;
    if (isMaskedRenderer(rawRenderer)) return null;
    const normalized = normalizeRendererString(rawRenderer);
    const haystack = ` ${stripGeneric(normalized)} `;
    if (haystack.trim().length === 0) return null;
    const rendererIsLaptop = isLaptopName(normalized);
    const namedMemory = MEMORY_IN_NAME.exec(haystack);
    const known = findKnownGpu(rawRenderer);

    let best: DeviceSpec | null = null;
    let bestScore = -Infinity;

    for (const device of devices) {
      if (!device) continue;
      if (rendererIsLaptop && device.category === 'desktop-gpu') continue;
      if (namedMemory && device.memoryType === 'dedicated-vram' && device.vramGB !== Number(namedMemory[1])) continue;
      const ownName = stripGeneric(normalizeRendererString(device.shortName ?? '')).replace(MEMORY_IN_NAME, '').trim();
      const candidates = [...(Array.isArray(device.aliases) ? device.aliases : []), device.shortName, device.name];
      let deviceBest = -Infinity;
      for (const candidate of candidates) {
        if (typeof candidate !== 'string') continue;
        const needle = stripGeneric(normalizeRendererString(candidate));
        // Require a model-identifying token (digit) or a reasonably long name to avoid vague matches.
        if (needle.length < 2 || (!/\d/.test(needle) && needle.length < 4)) continue;
        if (!namesModel(haystack, needle)) continue;
        // An alias may point to a similar product; the exact entry for this GPU is better.
        if (known && needle.length <= known.name.length && !namesModel(haystack, ownName)) continue;
        const tokenCount = needle.split(' ').length;
        const score = needle.length + tokenCount * 4;
        if (score > deviceBest) deviceBest = score;
      }
      if (deviceBest === -Infinity) continue;

      // Laptop vs desktop consistency.
      if (rendererIsLaptop === Boolean(device.isLaptop)) deviceBest += 3;
      else deviceBest -= 3;

      const better =
        deviceBest > bestScore ||
        (deviceBest === bestScore && best !== null && device.popularityRank < best.popularityRank);
      if (better) {
        best = device;
        bestScore = deviceBest;
      }
    }
    return best;
  } catch {
    return null;
  }
}

/* ==========================================================================
   Renderer classification helpers
   ========================================================================== */

const DISCRETE_PATTERN =
  /\b(rtx|gtx|quadro|titan|tesla|radeon rx|rx \d{3,4}|radeon pro|radeon vii|arc a\d{3}|arc b\d{3}|geforce)\b/;

const INTEGRATED_PATTERN =
  /(intel.*\b(uhd|hd|iris|xe)\b|\biris\b|\bintel graphics\b|\barc graphics\b|\bradeon graphics\b|\bradeon vega\b|\bvega \d+ graphics\b|microsoft basic render|swiftshader|llvmpipe|\bmesa\b.*\bintel\b)/;

/** True when the renderer looks like integrated graphics (and not an explicit discrete GPU). */
export function isLikelyIntegratedRenderer(rawRenderer: string): boolean {
  const s = normalizeRendererString(rawRenderer ?? '');
  if (!s) return false;
  if (isMaskedRenderer(rawRenderer)) return /\bintel\b|\bradeon hd 3200\b/.test(s);
  const known = findKnownGpu(rawRenderer);
  if (known) return known.kind === 'integrated';
  if (DISCRETE_PATTERN.test(s)) return false;
  return INTEGRATED_PATTERN.test(s);
}

export function inferVendorFromRenderer(rawRenderer: string): GpuVendor {
  const s = normalizeRendererString(rawRenderer ?? '');
  if (/\b(nvidia|geforce|rtx|gtx|quadro|tesla|titan)\b/.test(s)) return 'nvidia';
  if (/\b(amd|radeon|ati)\b/.test(s)) return 'amd';
  if (/\bintel\b|\biris\b|\barc\b/.test(s)) return 'intel';
  if (/\bapple\b|\bm[1-9]\b/.test(s)) return 'apple';
  if (/\b(adreno|qualcomm|snapdragon)\b/.test(s)) return 'qualcomm';
  if (/\b(xclipse|exynos|samsung)\b/.test(s)) return 'samsung';
  if (/\b(immortalis|dimensity|mediatek)\b/.test(s)) return 'mediatek';
  if (/\b(tensor|google)\b/.test(s)) return 'google';
  return 'other';
}

const isWindowsUa = (ua: string): boolean => /windows nt|win64|win32|windows/i.test(ua) && !/windows phone/i.test(ua);

export function detectWindowsIntegratedSuspect(rawRenderer: string, userAgent?: string): boolean {
  try {
    const ua = getUserAgent(userAgent);
    if (!isWindowsUa(ua)) return false;
    // Radeon 8060S / 8050S computers have no second graphics card to look for.
    if ((findKnownGpu(rawRenderer)?.bandwidthGBs ?? 0) >= 256) return false;
    return isLikelyIntegratedRenderer(rawRenderer);
  } catch {
    return false;
  }
}

export function detectAmdOrIntelWindows(vendor: GpuVendor, userAgent?: string): boolean {
  try {
    return (vendor === 'amd' || vendor === 'intel') && isWindowsUa(getUserAgent(userAgent));
  } catch {
    return false;
  }
}

export function detectMobileEnvironment(userAgent?: string, screenWidth?: number): boolean {
  try {
    const ua = getUserAgent(userAgent);
    if (/android|iphone|ipod|ipad|iemobile|windows phone|blackberry|opera mini|mobile/i.test(ua)) return true;

    // Only consult live navigator hints when the caller did not supply an explicit UA.
    if (typeof userAgent !== 'string') {
      const nav = getNavigator();
      if (nav?.userAgentData?.mobile === true) return true;
      // iPadOS 13+ reports a desktop Mac UA but has a multi-touch screen.
      const touchPoints = typeof nav?.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0;
      if (/macintosh/i.test(ua) && touchPoints > 1) return true;
      const width =
        typeof screenWidth === 'number' ? screenWidth : typeof screen !== 'undefined' ? safeScreenWidth() : undefined;
      if (typeof width === 'number' && width > 0 && width < 600 && touchPoints > 0) return true;
      return false;
    }

    // Explicit UA without mobile tokens: only a phone-sized screen counts as mobile.
    return typeof screenWidth === 'number' && screenWidth > 0 && screenWidth < 480;
  } catch {
    return false;
  }
}

function safeScreenWidth(): number | undefined {
  try {
    const w = Math.min(screen.width, screen.height);
    return Number.isFinite(w) && w > 0 ? w : undefined;
  } catch {
    return undefined;
  }
}

/* ==========================================================================
   Layer 2: WebGL renderer probe
   ========================================================================== */

function probeWebGlRenderer(): string {
  if (typeof document === 'undefined') return '';
  let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const attrs: WebGLContextAttributes = { failIfMajorPerformanceCaveat: false, powerPreference: 'high-performance' };
    gl =
      (canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null);
    if (!gl) return '';

    let renderer = '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const value: unknown = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (typeof value === 'string') renderer = value;
    }
    if (!renderer) {
      // Firefox (ext deprecated) returns the sanitized renderer from RENDERER directly.
      const value: unknown = gl.getParameter(gl.RENDERER);
      if (typeof value === 'string') renderer = value;
    }
    return renderer.trim();
  } catch {
    return '';
  } finally {
    try {
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      /* ignore */
    }
  }
}

/* ==========================================================================
   Layer 1: WebGPU dual-adapter auto-wake + compute benchmark
   ========================================================================== */

interface WebGpuProbe {
  adapter: GpuAdapterLike;
  info: GpuAdapterInfoLike;
  source: Extract<DetectionSource, 'webgpu-high-perf' | 'webgpu-low-power'>;
  label: string;
}

async function readAdapterInfo(adapter: GpuAdapterLike): Promise<GpuAdapterInfoLike> {
  try {
    if (adapter.info && typeof adapter.info === 'object') return adapter.info;
    if (typeof adapter.requestAdapterInfo === 'function') {
      return await withTimeout(adapter.requestAdapterInfo(), 1000, {} as GpuAdapterInfoLike);
    }
  } catch {
    /* ignore */
  }
  return {};
}

function adapterLabel(info: GpuAdapterInfoLike): string {
  const description = (info.description ?? '').trim();
  if (description) return description;
  return [info.vendor, info.architecture, info.device].filter((x) => typeof x === 'string' && x.trim()).join(' ').trim();
}

function adapterLooksIntegrated(info: GpuAdapterInfoLike, label: string): boolean {
  if (isLikelyIntegratedRenderer(label)) return true;
  const vendor = (info.vendor ?? '').toLowerCase();
  const arch = (info.architecture ?? '').toLowerCase();
  if (vendor === 'intel' && !/alchemist|battlemage|arc a|arc b/.test(`${arch} ${label.toLowerCase()}`)) return true;
  if (/^gen-\d+|xe-lpg|xe-lp$/.test(arch)) return true;
  return false;
}

async function probeWebGpu(gpu: GpuLike): Promise<{ chosen: WebGpuProbe | null; supported: boolean }> {
  const request = (pref: 'high-performance' | 'low-power'): Promise<GpuAdapterLike | null> => {
    try {
      return withTimeout(gpu.requestAdapter({ powerPreference: pref }), 2000, null);
    } catch {
      return Promise.resolve(null);
    }
  };

  // Request BOTH adapters: some Windows laptops only wake the discrete GPU on high-performance.
  const [high, low] = await Promise.all([request('high-performance'), request('low-power')]);
  const probes: WebGpuProbe[] = [];

  for (const [adapter, source] of [
    [high, 'webgpu-high-perf'],
    [low, 'webgpu-low-power'],
  ] as const) {
    if (!adapter) continue;
    const info = await readAdapterInfo(adapter);
    if (adapter.isFallbackAdapter === true || info.isFallbackAdapter === true) continue; // software renderer
    probes.push({ adapter, info, source, label: adapterLabel(info) });
  }

  const supported = probes.length > 0 || high !== null || low !== null;
  if (probes.length === 0) return { chosen: null, supported };

  // Prefer a discrete / non-integrated adapter when both exist (auto-wakes hidden RTX/Radeon).
  const discrete = probes.find((p) => !adapterLooksIntegrated(p.info, p.label));
  return { chosen: discrete ?? probes[0], supported };
}

const BENCH_WGSL = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> data: array<vec4<f32>>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  var a = data[i];
  let b = vec4<f32>(1.0001, 0.9999, 1.0002, 0.9998);
  let c = vec4<f32>(0.0001, -0.0001, 0.0002, -0.0002);
  for (var k = 0u; k < 256u; k = k + 1u) {
    a = fma(a, b, c);
    a = fma(a, b, c);
    a = fma(a, b, c);
    a = fma(a, b, c);
  }
  data[i] = a;
}
`;

const BENCH_WORKGROUPS = 1024;
const BENCH_INVOCATIONS = BENCH_WORKGROUPS * 64;
/** 256 iterations × 4 FMA × 4 lanes × 2 FLOP */
const BENCH_FLOPS_PER_DISPATCH = BENCH_INVOCATIONS * 256 * 4 * 4 * 2;
const BENCH_TARGET_MS = 1600;
const BENCH_HARD_TIMEOUT_MS = 2500;

// GPUBufferUsage / GPUMapMode constants (inline — the globals may not exist in typings).
const GPU_BUFFER_USAGE_STORAGE = 0x0080;
const GPU_BUFFER_USAGE_COPY_DST = 0x0008;

interface BenchmarkResult {
  tflops: number;
  durationMs: number;
}

async function runComputeBenchmark(adapter: GpuAdapterLike): Promise<BenchmarkResult | null> {
  let device: GpuDeviceLike | null = null;
  let buffer: GpuBufferLike | null = null;
  let aborted = false;
  const started = now();

  const work = (async (): Promise<BenchmarkResult | null> => {
    device = await adapter.requestDevice();
    if (!device || aborted) return null;
    const module = device.createShaderModule({ code: BENCH_WGSL });
    const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
    buffer = device.createBuffer({
      size: BENCH_INVOCATIONS * 16,
      usage: GPU_BUFFER_USAGE_STORAGE | GPU_BUFFER_USAGE_COPY_DST,
    });
    const bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer } }],
    });

    const submitBatch = async (dispatches: number): Promise<void> => {
      const encoder = device!.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      for (let d = 0; d < dispatches; d++) pass.dispatchWorkgroups(BENCH_WORKGROUPS);
      pass.end();
      device!.queue.submit([encoder.finish()]);
      await device!.queue.onSubmittedWorkDone();
    };

    // Warm-up (shader compile, clocks ramp) — not measured.
    await submitBatch(1);
    if (aborted) return null;

    let batch = 2;
    let totalDispatches = 0;
    const t0 = now();
    while (!aborted && now() - t0 < BENCH_TARGET_MS) {
      const b0 = now();
      await submitBatch(batch);
      totalDispatches += batch;
      // Grow batch while it completes quickly, keeping each submit short (avoids driver TDR).
      if (now() - b0 < 60 && batch < 64) batch *= 2;
    }
    const elapsedMs = Math.max(1, now() - t0);
    if (totalDispatches === 0) return null;
    const tflops = (totalDispatches * BENCH_FLOPS_PER_DISPATCH) / (elapsedMs / 1000) / 1e12;
    return { tflops, durationMs: Math.round(now() - started) };
  })().catch(() => null);

  try {
    return await withTimeout(work, BENCH_HARD_TIMEOUT_MS, null);
  } finally {
    aborted = true;
    try {
      (buffer as GpuBufferLike | null)?.destroy();
    } catch {
      /* ignore */
    }
    try {
      (device as GpuDeviceLike | null)?.destroy?.();
    } catch {
      /* ignore */
    }
    // If the device resolves after timeout, destroy it once it arrives.
    void work.then(() => {
      try {
        (device as GpuDeviceLike | null)?.destroy?.();
      } catch {
        /* ignore */
      }
    });
  }
}

/** Log-scale mapping of measured shader throughput (FP32 TFLOPS) to 0-100. */
function scoreFromMeasuredTflops(tflops: number): number {
  if (!Number.isFinite(tflops) || tflops <= 0) return 0;
  return Math.round(Math.min(100, Math.max(1, 35 + 30 * Math.log10(tflops))));
}

/* ==========================================================================
   Generic (unmatched) profile synthesis
   ========================================================================== */

interface GenericClass {
  category: DeviceCategory;
  architecture: ComputeArchitecture;
  memoryType: MemoryType;
  vendor: GpuVendor;
  vramGB: number;
  bandwidth: number;
  tflops: number;
  isLaptop: boolean;
}

/** GT / MX and GTX 400-900 cards: too old or too small for the usual 8 GB guess. */
const OLD_NVIDIA = /\b(gt|mx) ?\d{3,4}\b|\bgtx [4-9]\d{2}\b|\bgeforce 8800\b/;

function isOldNvidia(renderer: string): boolean {
  // Firefox sends "GTX 980, or similar" for every GeForce from the 900 series up to today's.
  if (isMaskedRenderer(renderer) && /gtx 980/i.test(renderer)) return false;
  return OLD_NVIDIA.test(normalizeRendererString(renderer));
}

function inferGenericClass(
  renderer: string,
  ua: string,
  isMobile: boolean,
  ramGB: number,
  webgpuVendorHint?: string,
): GenericClass {
  const vendor = (() => {
    const v = inferVendorFromRenderer(renderer);
    if (v !== 'other') return v;
    return inferVendorFromRenderer(webgpuVendorHint ?? '');
  })();
  const isApplePlatform = /iphone|ipad|ipod|macintosh|mac os x/i.test(ua);
  const known = findKnownGpu(renderer);

  if (isMobile) {
    return {
      category: 'smartphone',
      architecture: 'mobile-npu',
      memoryType: 'mobile-ram',
      vendor: /iphone|ipad|ipod/i.test(ua) ? 'apple' : vendor,
      vramGB: ramGB,
      bandwidth: 60,
      tflops: 2,
      isLaptop: false,
    };
  }

  if (isApplePlatform && (vendor === 'apple' || /apple gpu|apple m\d/i.test(renderer) || vendor === 'other')) {
    return {
      category: 'apple-silicon',
      architecture: 'apple-unified',
      memoryType: 'unified-memory',
      vendor: 'apple',
      vramGB: ramGB,
      bandwidth: known?.bandwidthGBs ?? 100,
      tflops: known?.fp16Tflops ?? 4,
      isLaptop: !/ ultra$/.test(known?.name ?? ''),
    };
  }

  const isLaptop = known?.kind === 'laptop' || isLaptopName(normalizeRendererString(renderer));
  const isKnownCard = known !== null && known.kind !== 'integrated' && known.kind !== 'apple';

  if (
    isLikelyIntegratedRenderer(renderer) ||
    (vendor === 'intel' && !isKnownCard && !/\barc (a|b)\d/.test(normalizeRendererString(renderer)))
  ) {
    const shared = calculateUsableMemoryGB({
      memoryType: 'unified-memory',
      architecture: 'integrated',
      vramGB: 0,
      ramGB,
      gpuCount: 1,
    }).usableMemoryGB;
    return {
      category: 'integrated-gpu',
      architecture: 'integrated',
      memoryType: 'unified-memory',
      vendor: vendor === 'other' ? 'intel' : vendor,
      vramGB: shared,
      bandwidth: known?.bandwidthGBs ?? 70,
      tflops: known?.fp16Tflops ?? 2,
      isLaptop,
    };
  }

  const discreteBase = { category: (isLaptop ? 'laptop-gpu' : 'desktop-gpu') as DeviceCategory, memoryType: 'dedicated-vram' as MemoryType, isLaptop };
  const spec = (vramGB: number, bandwidth: number, tflops: number) =>
    isKnownCard
      ? { vramGB: known.memoryGB, bandwidth: known.bandwidthGBs, tflops: known.fp16Tflops }
      : { vramGB, bandwidth, tflops };
  switch (vendor) {
    case 'nvidia':
      return {
        ...discreteBase,
        architecture: 'cuda',
        vendor,
        ...(isOldNvidia(renderer) ? spec(2, 60, 2) : spec(8, 272, 15)),
      };
    case 'amd':
      return { ...discreteBase, architecture: 'rocm', vendor, ...spec(8, 288, 20) };
    case 'intel':
      return { ...discreteBase, architecture: 'intel-arc', vendor, ...spec(8, 400, 17) };
    default:
      return {
        category: 'integrated-gpu',
        architecture: 'integrated',
        memoryType: 'unified-memory',
        vendor,
        vramGB: Math.max(1, Math.round(ramGB * 0.25)),
        bandwidth: 50,
        tflops: 1,
        isLaptop,
      };
  }
}

function estimateSystemRamGB(nav: NavigatorWithExtras | null, isMobile: boolean): number {
  let reported = 0;
  try {
    reported = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : 0;
  } catch {
    reported = 0;
  }
  // deviceMemory is capped at 8 (and rounded down to a power of two) by browsers.
  if (reported > 0 && reported < 8) return Math.max(2, reported);
  if (reported >= 8) return isMobile ? 8 : 16;
  return isMobile ? 6 : 16;
}

function getCpuCores(nav: NavigatorWithExtras | null): number {
  try {
    const c = nav?.hardwareConcurrency;
    return typeof c === 'number' && c > 0 ? c : 8;
  } catch {
    return 8;
  }
}

/** Safe default profile for SSR / static export or catastrophic failure. */
function fallbackProfile(webgpuSupported = false): HardwareProfile {
  const ramGB = 16;
  const shared = calculateUsableMemoryGB({
    memoryType: 'unified-memory',
    architecture: 'integrated',
    vramGB: 0,
    ramGB,
    gpuCount: 1,
  }).usableMemoryGB;
  const score = estimateScoreFromUsableMemory(shared);
  return {
    detectionSource: 'webgl2-fallback',
    rawGpuName: '',
    matchedDevice: null,
    deviceSlug: null,
    gpuName: 'Unknown GPU',
    vendor: 'other',
    category: 'integrated-gpu',
    architecture: 'integrated',
    memoryType: 'unified-memory',
    vramGB: shared,
    ramGB,
    gpuCount: 1,
    cpuCores: 8,
    memoryBandwidthGBs: 50,
    fp16Tflops: 1,
    benchmarkScore: score,
    benchmarkRan: false,
    benchmarkDurationMs: null,
    grade: scoreToGrade(score),
    isMobileDevice: false,
    isLaptop: false,
    isWindowsIntegratedSuspect: false,
    isAmdOrIntelWindows: false,
    webgpuSupported,
  };
}

function prettifyRenderer(raw: string): string {
  if (isMaskedRenderer(raw)) {
    const brand = inferVendorFromRenderer(raw);
    if (brand === 'nvidia') return 'NVIDIA GeForce';
    if (brand === 'amd') return 'AMD Radeon';
    if (brand === 'intel') return 'Intel Graphics';
    if (brand === 'apple') return 'Apple Silicon';
  }
  const core = extractRendererCore(raw)
    .replace(/\s*Direct3D\s*\d+\w*.*$/i, '')
    .replace(/\s*\(0x[0-9a-f]+\)/gi, '')
    .replace(/^ANGLE Metal Renderer:\s*/i, '')
    .replace(/\s*\/PCIe\/SSE2/i, '')
    .trim();
  return core || 'Unknown GPU';
}

/* ==========================================================================
   Public entry point
   ========================================================================== */

export async function detectHardwareProfile(
  devices: DeviceSpec[],
  options: {
    runBenchmark?: boolean;
    onStage?: (stage: 'webgpu' | 'benchmark' | 'webgl2' | 'done') => void;
  } = {},
): Promise<HardwareProfile> {
  const stage = (s: 'webgpu' | 'benchmark' | 'webgl2' | 'done'): void => {
    try {
      options.onStage?.(s);
    } catch {
      /* UI callback errors must never break detection */
    }
  };

  if (!hasWindow()) {
    stage('done');
    return fallbackProfile();
  }

  try {
    const nav = getNavigator();
    const ua = getUserAgent();
    const catalog = Array.isArray(devices) ? devices : [];
    const isMobile = detectMobileEnvironment();

    /* ---- Layer 1: WebGPU ---- */
    stage('webgpu');
    let webgpuSupported = false;
    let chosen: WebGpuProbe | null = null;
    try {
      const gpu = nav?.gpu;
      if (gpu && typeof gpu.requestAdapter === 'function') {
        const probe = await probeWebGpu(gpu);
        webgpuSupported = probe.supported;
        chosen = probe.chosen;
      }
    } catch {
      chosen = null;
    }

    let benchmark: BenchmarkResult | null = null;
    if (chosen && options.runBenchmark !== false) {
      stage('benchmark');
      try {
        benchmark = await runComputeBenchmark(chosen.adapter);
      } catch {
        benchmark = null;
      }
      // Let the GPU settle before the WebGL probe.
      await sleep(0);
    }

    /* ---- Layer 2: WebGL renderer (precise model name; silent fallback) ---- */
    stage('webgl2');
    const webglRenderer = probeWebGlRenderer();
    const webgpuLabel = chosen?.label ?? '';

    // Prefer whichever string yields a catalog match; WebGL usually carries the exact model.
    const candidates = [webglRenderer, webgpuLabel].filter((s) => s.length > 0);
    let matched: DeviceSpec | null = null;
    let rawRenderer = candidates[0] ?? '';
    for (const c of candidates) {
      const m = matchDeviceByRenderer(c, catalog);
      if (m) {
        matched = m;
        rawRenderer = c;
        break;
      }
    }

    // If WebGL reports an integrated GPU but WebGPU woke a discrete adapter, trust WebGPU's adapter.
    if (
      chosen &&
      webgpuLabel &&
      webglRenderer &&
      isLikelyIntegratedRenderer(webglRenderer) &&
      !adapterLooksIntegrated(chosen.info, webgpuLabel)
    ) {
      const m = matchDeviceByRenderer(webgpuLabel, catalog);
      if (m) {
        matched = m;
        rawRenderer = webgpuLabel;
      }
    }

    const source: DetectionSource = chosen ? chosen.source : 'webgl2-fallback';
    const measuredScore = benchmark ? scoreFromMeasuredTflops(benchmark.tflops) : null;
    const cpuCores = getCpuCores(nav);
    const integratedSuspect = detectWindowsIntegratedSuspect(rawRenderer, ua);

    let profile: HardwareProfile;

    if (matched) {
      const blended =
        measuredScore !== null
          ? Math.round(matched.benchmarkScore * 0.7 + measuredScore * 0.3)
          : matched.benchmarkScore;
      profile = buildProfileFromDevice(matched, {
        source,
        rawGpuName: rawRenderer,
        isMobileDevice: isMobile || matched.category === 'smartphone',
        isWindowsIntegratedSuspect: integratedSuspect,
        isAmdOrIntelWindows: detectAmdOrIntelWindows(matched.vendor, ua),
        webgpuSupported,
        benchmarkScore: blended,
        benchmarkRan: benchmark !== null,
        benchmarkDurationMs: benchmark?.durationMs ?? null,
        cpuCores,
      });
    } else {
      const known = findKnownGpu(rawRenderer);
      const sharesRam = known?.kind === 'apple' || known?.kind === 'integrated';
      const ramGB = (sharesRam && known?.memoryGB) || estimateSystemRamGB(nav, isMobile);
      const cls = inferGenericClass(rawRenderer, ua, isMobile, ramGB, chosen?.info.vendor);
      const usable = calculateUsableMemoryGB({
        memoryType: cls.memoryType,
        architecture: cls.architecture,
        vramGB: cls.vramGB,
        ramGB,
        gpuCount: 1,
      }).usableMemoryGB;
      const estimated =
        estimateScoreFromSimilarDevice(
          { ...cls, memoryBandwidthGBs: cls.bandwidth, fp16Tflops: cls.tflops },
          catalog,
        ) ?? estimateScoreFromUsableMemory(usable);
      const score = measuredScore !== null ? Math.round(estimated * 0.7 + measuredScore * 0.3) : estimated;

      profile = {
        detectionSource: source,
        rawGpuName: rawRenderer,
        matchedDevice: null,
        deviceSlug: null,
        gpuName: rawRenderer ? prettifyRenderer(rawRenderer) : 'Unknown GPU',
        vendor: cls.vendor,
        category: cls.category,
        architecture: cls.architecture,
        memoryType: cls.memoryType,
        vramGB: cls.vramGB,
        ramGB,
        gpuCount: 1,
        cpuCores,
        memoryBandwidthGBs: cls.bandwidth,
        fp16Tflops: benchmark ? Math.max(cls.tflops, Math.round(benchmark.tflops * 2 * 10) / 10) : cls.tflops,
        benchmarkScore: score,
        benchmarkRan: benchmark !== null,
        benchmarkDurationMs: benchmark?.durationMs ?? null,
        grade: scoreToGrade(score),
        isMobileDevice: isMobile,
        isLaptop: cls.isLaptop,
        isWindowsIntegratedSuspect: integratedSuspect,
        isAmdOrIntelWindows: detectAmdOrIntelWindows(cls.vendor, ua),
        webgpuSupported,
      };
    }

    stage('done');
    return profile;
  } catch {
    stage('done');
    return fallbackProfile();
  }
}
