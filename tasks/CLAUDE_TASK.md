# CLAUDE_TASK.md — AIFitCheck Core Engines, Canvas Renderer & Weekly Sync CI Brief

> **Role:** Claude Code (Core Detection Engine, Math, Canvas & CI Specialist)
> **Authority:** MUST obey `CLAUDE.md`, `AGENTS.md`, and `src/types/schema.ts` 100%.
> **Ownership Constraint:** ONLY create/edit the 6 owned files listed below. Do NOT modify `src/types/schema.ts`, `src/lib/site-config.ts`, `src/data/*`, `src/i18n/*`, `src/app/*`, or `src/components/*`.

---

## Owned Files to Create
1. `src/lib/hardware-detector.ts`
2. `src/lib/deep-scan-parser.ts`
3. `src/lib/calculator.ts`
4. `src/lib/spec-card-canvas.ts`
5. `scripts/sync-ai-data.mjs`
6. `.github/workflows/weekly-ai-sync.yml`

---

## Exact Exported API Contracts (MUST Match Exactly)

### 1. `src/lib/calculator.ts`
Import shared types from `@/types/schema`. Export:
- `scoreToGrade(score: number): AiGrade`
  - `>= 90` `'S'`, `>= 75` `'A'`, `>= 60` `'B'`, `>= 40` `'C'`, `>= 25` `'D'`, else `'F'`.
- `calculateUsableMemoryGB(profile: Pick<HardwareProfile, 'memoryType' | 'architecture' | 'vramGB' | 'ramGB' | 'gpuCount'>): { usableMemoryGB: number; totalEffectiveVramGB: number }`
  - `dedicated-vram`: `totalEffectiveVramGB = vramGB * gpuCount`; `usableMemoryGB = Math.max(0, (vramGB - 1.0) * gpuCount)` (for 1x: `VRAM - 1.0 GB`, rounded to 1 decimal).
  - `unified-memory` (Apple Silicon): `usableMemoryGB = round1(ramGB * 0.70)`.
  - `mobile-ram` (Smartphones): `usableMemoryGB = round1(ramGB * 0.60)`.
  - Integrated GPU (`architecture === 'integrated'`): `usableMemoryGB = round1(Math.min(ramGB * 0.50, Math.max(1, ramGB - 4.0)))`.
- `calculateDownloadMinutes(diskSizeGB: number, mbps?: number): number` (default `mbps = 100`, where 100 Mbps ≈ 12.5 MB/s; return `Math.max(1, Math.round(...))`).
- `buildProfileFromDevice(device: DeviceSpec, options?: { ramGB?: number; gpuCount?: MultiGpuCount; source?: DetectionSource; rawGpuName?: string; isMobileDevice?: boolean; isWindowsIntegratedSuspect?: boolean; isAmdOrIntelWindows?: boolean; webgpuSupported?: boolean; benchmarkScore?: number; benchmarkRan?: boolean; benchmarkDurationMs?: number | null; cpuCores?: number }): HardwareProfile`
- `evaluateModelCompatibility(model: LocalModelSpec, profile: HardwareProfile): ModelRecommendation`
  - `status`:
    - `'optimal'` if `usableMemoryGB >= model.recommendedMemoryGB`
    - `'runnable'` if `usableMemoryGB >= model.minMemoryGB`
    - `'partial-offload'` if discrete GPU (`dedicated-vram` and not integrated) AND `usableMemoryGB > 0` AND `model.minMemoryGB <= usableMemoryGB * 1.40` AND `(profile.ramGB - 4) >= (model.minMemoryGB - usableMemoryGB) * 1.25`
    - `'too-heavy'` otherwise
  - Speed estimation:
    - For `speedUnit === 'tok/s'`: bandwidth-bound formula (`(effectiveBandwidth / Math.max(0.8, model.workloadFactor)) * efficiency`), scaled cleanly for Multi-GPU (`2x` ≈ `1.75`, `4x` ≈ `3.1`) and penalized realistically during `'partial-offload'` (proportional to offload ratio, ~45–65% slowdown) or `'too-heavy'`.
    - `speedTier`: for `tok/s`: `>= 30` `'lightning'`, `>= 10` `'smooth'`, `>= 4` `'usable'`, `< 4` `'too-slow'`. For `sec/img`, `realtime-x`, `sec/clip`: map sensibly to the same 4 tiers (`lightning` / `smooth` / `usable` / `too-slow`).
  - `longPdfWarning`: `usableMemoryGB < model.minMemoryGB + model.longContextExtraGB`
  - Practical flags:
    - `showAmdIntelCloudTip`: `profile.isAmdOrIntelWindows && model.amdIntelWindowsNote`
    - `showPowerAdapterTip`: `profile.isLaptop && status !== 'too-heavy'`
    - `showCloseBackgroundAppsTip`: `profile.isMobileDevice || profile.category === 'smartphone'`
- `buildHybridDiagnosisReport(profile: HardwareProfile, models: LocalModelSpec[], cloudServices?: CloudAiService[]): HybridDiagnosisReport`
  - Adjusts effective score slightly if multi-GPU (`2x`/`4x`) is active on discrete GPUs.
  - `tier`: `< 40` `'low-spec'`, `40–74` `'mid-spec'`, `75+` `'high-spec'`.
  - `estimatedMonthlySavingsUsd`: `0` (`low-spec`), `10` (`mid-spec`), `20` (`high-spec`).
  - Groups and sorts recommendations within every `ModelCategory` (`chat`, `coding`, `image`, `voice-video`, `mobile`) by `model.popularityRank` ascending!
  - Populates `recommendedCloudIds` (for `low-spec`: `['chatgpt', 'notebooklm', 'perplexity', 'claude', 'gemini']`; for `mid-spec`/`high-spec`: top complementary cloud services).

---

### 2. `src/lib/hardware-detector.ts`
Import shared types from `@/types/schema` and helpers from `./calculator`. Export:
- `matchDeviceByRenderer(rawRenderer: string, devices: DeviceSpec[]): DeviceSpec | null`
  - Normalizes ANGLE/Direct3D/OpenGL/Metal strings (e.g., `ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Direct3D11 vs_5_0 ps_5_0, D3D11)`), strips wrapper tokens, matches longest/most specific alias cleanly (e.g., distinguishes `RTX 4060 Ti` vs `RTX 4060`, `Laptop` vs desktop).
- `detectWindowsIntegratedSuspect(rawRenderer: string, userAgent?: string): boolean`
  - True when Windows UA AND renderer looks like Intel UHD / Iris Xe / Arc integrated / AMD Radeon(TM) Graphics / Microsoft Basic Render Driver (and NOT an explicit discrete RTX/GTX/RX GPU).
- `detectAmdOrIntelWindows(vendor: GpuVendor, userAgent?: string): boolean`
- `detectMobileEnvironment(userAgent?: string, screenWidth?: number): boolean`
- `detectHardwareProfile(devices: DeviceSpec[], options?: { runBenchmark?: boolean; onStage?: (stage: 'webgpu' | 'benchmark' | 'webgl2' | 'done') => void }): Promise<HardwareProfile>`
  - **100% browser-safe (never throws in SSR, headless, Safari, Firefox, or iOS).**
  - **Layer 1 (WebGPU Dual-Adapter Auto-Wake + ~2s Compute Shader Benchmark):**
    - Requests BOTH `powerPreference: 'high-performance'` AND `'low-power'` adapters via `navigator.gpu.requestAdapter`.
    - Reads adapter info safely (`adapter.info` or legacy `requestAdapterInfo?.()`).
    - Prefers discrete / non-integrated adapter when both exist (auto-waking hidden RTX/Radeon GPUs).
    - When `runBenchmark !== false`, runs a lightweight WGSL compute shader FMA workload bounded to ~1.5–2.0 seconds (with hard 2500ms timeout and `device.destroy()` in `finally`) to measure throughput and blend with matched hardware baseline into a 0–100 score & S–F grade.
  - **Layer 2 (Silent WebGL2 Fallback):**
    - If WebGPU is unavailable or adapters fail, silently creates an offscreen `<canvas>` WebGL2/WebGL context, queries `WEBGL_debug_renderer_info` (`UNMASKED_RENDERER_WEBGL`), inspects `navigator.hardwareConcurrency`, `(navigator as { deviceMemory?: number }).deviceMemory`, screen resolution, and UA heuristics (Apple Silicon / iPhone / Android detection). Zero error modals or thrown exceptions!

---

### 3. `src/lib/deep-scan-parser.ts`
Import shared types from `@/types/schema` and helpers from `./hardware-detector` & `./calculator`. Export:
- `WINDOWS_DEEP_SCAN_COMMAND: string`
  - **ANTI-CLICKFIX MANDATORY:** Short, human-auditable plain-text PowerShell 1-liner that is **100% READ-ONLY** and pipes to `Set-Clipboard`.
  - **STRICTLY FORBIDDEN:** `curl`, `wget`, `iwr`, `Invoke-WebRequest`, `Invoke-RestMethod`, `iex`, `Invoke-Expression`, downloads, remote script execution, Base64/obfuscated strings.
  - MUST gather:
    1. `nvidia-smi --query-gpu=name,memory.total --format=csv,noheader` (when installed)
    2. 64-bit Registry `HardwareInformation.qwMemorySize` & `DriverDesc` under `HKLM:\SYSTEM\ControlSet001\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0*` (bypasses Windows' 32-bit 4GB WMI `AdapterRAM` overflow bug!)
    3. `(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory`
    4. Pipe formatted plain text to `Set-Clipboard`.
- `MACOS_DEEP_SCAN_COMMAND: string`
  - Short, plain-text, 100% read-only macOS Terminal 1-liner:
    `system_profiler SPDisplaysDataType SPHardwareDataType | grep -E "Chip|Chipset Model|VRAM|Memory" | pbcopy`
- `parseDeepScanText(rawText: string, devices: DeviceSpec[]): DeepScanParseResult`
  - Parses `nvidia-smi` lines (e.g., `NVIDIA GeForce RTX 4060 Laptop GPU, 8188 MiB` -> `8` GB; `24564 MiB` -> `24` GB).
  - Parses 64-bit Registry `qwMemorySize` byte integers (including >4GB values like `8589934592` -> `8` GB, `12884901888` -> `12` GB, `17179869184` -> `16` GB, `25769803776` -> `24` GB) and sets `used64BitRegistry: true`.
  - Parses `TotalPhysicalMemory` / `RAM_BYTES:` / `Memory: 16 GB` / `32GB RAM`.
  - Parses macOS `system_profiler` lines (`Chip: Apple M3 Pro`, `Memory: 18 GB`).
  - Handles multi-GPU systems by prioritizing the discrete GPU with highest VRAM over integrated graphics!
  - Matches detected GPU against `devices` via `matchDeviceByRenderer` to return `matchedDeviceSlug`.
- `applyDeepScanToProfile(current: HardwareProfile, parsed: DeepScanParseResult, devices: DeviceSpec[]): HardwareProfile`

---

### 4. `src/lib/spec-card-canvas.ts`
Import `SpecCardPayload` from `@/types/schema`. Export:
- `generateSpecCardDataUrl(payload: SpecCardPayload): string`
  - Pure HTML5 `<canvas>` 2D vector renderer (`1200 x 630`, zero external images -> ZERO CORS taint!).
  - Clean Style A visual design: deep navy/slate gradient card with subtle grid accent, Trust Blue (`#2563EB`) vector shield icon, circular score gauge (`0–100`) colored by grade (`#10B981` S/A, `#2563EB` B, `#F59E0B` C/D, `#EF4444` F), bold S–F Grade pill, Device Name + VRAM/RAM specs, Top Local AI Match + Cloud Equivalence pill + Speed label, Verified Privacy badge, and `payload.siteUrl` watermark at bottom.
  - Uses CJK-safe system font stack (`Inter, "Apple SD Gothic Neo", "Malgun Gothic", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif`) so EN/KO/JA/ES text never clips or renders tofu boxes.
  - Gracefully wraps/truncates long device or model names.
- `downloadSpecCardPng(payload: SpecCardPayload, filename?: string): boolean`
  - Triggers client PNG download via `<a download>` and returns `true` on success, `false` safely if canvas unavailable.

---

### 5. `scripts/sync-ai-data.mjs`
- Pure Node 20 ESM script (zero npm dependencies, uses native `fetch` and `fs/promises`).
- Supports `--dry-run` CLI flag (logs report without writing files).
- Tasks:
  1. Reads `src/data/local-models.json` and `src/data/cloud-ai.json`.
  2. Queries Hugging Face Hub public API (`https://huggingface.co/api/models/<hfRepoId>`) for models with `hfRepoId` (with polite timeout & error isolation).
  3. Queries OpenRouter Public API (`https://openrouter.ai/api/v1/models`) to check latest frontier cloud models.
  4. Verifies HTTP reachability (HEAD with GET fallback, timeout 8s) on official URLs in `local-models.json` and `cloud-ai.json` and records broken links cleanly without crashing.
  5. If `process.env.GEMINI_API_KEY` is set and new trending models are detected, calls Free Google Gemini API (`generativelanguage.googleapis.com`) to draft 4-language summary notes; gracefully skips if env var is missing.
  6. Validates JSON integrity (parses & checks required keys on all entries) before writing updates, and outputs `sync-report.md` summary for the PR body.

---

### 6. `.github/workflows/weekly-ai-sync.yml`
- Name: `Weekly AI Data & Link Sync`
- Triggers: `schedule` (`cron: '0 4 * * 1'`) + `workflow_dispatch`
- **MANDATORY explicit permissions:**
  ```yaml
  permissions:
    contents: write
    pull-requests: write
  ```
- Steps:
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4` (reads `.node-version`)
  3. `npm ci`
  4. Run `node scripts/sync-ai-data.mjs` with `GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}`
  5. Validate JSON & types (`npx tsc --noEmit`)
  6. Open a **Safe GitHub Pull Request** via `peter-evans/create-pull-request@v6` (branch `chore/weekly-ai-sync`, NEVER push directly to `main`!).

---

## Verification
Run `npx tsc --noEmit` to ensure 0 TypeScript errors in `src/lib/*`.
