# CLAUDE.md — AIFitCheck Multi-Agent Engineering Rules

> **Authority:** Derived from `AIFITCHECK_MASTER_SPEC.md` and synchronized 100% with `AGENTS.md`. Every AI agent (Antigravity, Codex, Claude Code) MUST obey all rules below without exception.

---

## 1. Project Identity
- **Brand:** `AISpecLab` — Privacy-first, 100% local-browser Local AI & Cloud AI hardware compatibility platform.
- **Supported Locales (15):** `en` (Global Default), `ko`, `ja`, `zh-cn`, `zh-tw`, `vi`, `id`, `th`, `es`, `hi`, `ar` (RTL), `fr`, `de`, `pt`, `it`.
- **Single Site URL Source:** Always import `SITE_URL` from `src/lib/site-config.ts` (`process.env.NEXT_PUBLIC_SITE_URL || 'https://aispeclab.com'`). **NEVER hardcode domains** anywhere else.

---

## 2. NON-NEGOTIABLE Cloudflare Pages Static Export Rules
1. **100% Static Export Only:**
   - Stack: Next.js 15 (App Router) + TypeScript (`strict: true`) + Tailwind CSS v4 + Lucide Icons.
   - `next.config.ts` MUST keep `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`.
2. **STRICTLY FORBIDDEN:**
   - NO `src/middleware.ts`.
   - NO API routes (`src/app/api/**`).
   - NO Server Actions (`'use server'`).
   - NO runtime SSR calls (`cookies()`, `headers()`, `noStore()`, dynamic server rendering).
3. **Static Route & Metadata Rules:**
   - Every dynamic route (`[lang]`, `[slug]`) MUST export `generateStaticParams()`.
   - `src/app/sitemap.ts` and `src/app/robots.ts` MUST declare `export const dynamic = 'force-static';`.
   - Any Client Component calling `useSearchParams()` MUST be wrapped in `<Suspense>`.
   - Root `/` MUST NOT force server redirects; provide clean routing/links to `/en/`, `/ko/`, `/ja/`, `/es/`.

---

## 3. Single Source of Truth Type Contract (`src/types/schema.ts`)
- `src/types/schema.ts` is the **immutable contract** across all agents.
- **Claude Code** (`src/lib/`, `scripts/`, `.github/workflows/`) MUST import all shared types from `@/types/schema` (`HardwareProfile`, `DeepScanParseResult`, `ModelRecommendation`, `HybridDiagnosisReport`, `SpecCardPayload`, `DeviceSpec`, `LocalModelSpec`, `CloudAiCatalog`, etc.).
- **Codex** (`src/data/`, `src/i18n/`) MUST match every JSON interface (`DeviceSpec[]`, `LocalModelSpec[]`, `CloudAiCatalog`, `Dictionary`) to the exact key and value union.
- UI (`src/app/`, `src/components/`, `public/`) consumes these types; see section 4 for who may edit it.

---

## 4. Strict Folder Ownership
- **Claude Code Owns:**
  - `src/lib/hardware-detector.ts` (3-layer detection: WebGPU dual-adapter auto-wake + 2s compute shader benchmark + silent WebGL2 fallback + Windows iGPU dual-GPU detector)
  - `src/lib/deep-scan-parser.ts` (Anti-ClickFix transparent read-only Windows PowerShell & macOS commands + 64-bit Registry `qwMemorySize` >4GB parser + `nvidia-smi` + RAM parser)
  - `src/lib/calculator.ts` (OS safe memory margins, Hybrid GPU+RAM offloading up to +40%, Multi-GPU `1x/2x/4x`, tok/s speed tiers, download time at 100Mbps, Long PDF warning, AMD/Intel Windows Vulkan/Cloud tip, Hybrid Diagnosis Report)
  - `src/lib/spec-card-canvas.ts` (Pure HTML5 2D vector Canvas PNG card renderer, 1200×630, zero external images / zero CORS taint, CJK-safe system fonts, `SITE_URL` watermark)
  - `scripts/sync-ai-data.mjs` (Node 20 ESM zero-dep script: Hugging Face API + OpenRouter Public API + HTTP 200 URL verification + optional Free Gemini API via `GEMINI_API_KEY` + strict JSON validation)
  - `.github/workflows/weekly-ai-sync.yml` (`permissions: contents: write, pull-requests: write`, weekly cron + `workflow_dispatch`, runs sync + typecheck, opens Safe GitHub PR — never pushes directly to `main`)
- **UI (`src/app/`, `src/components/`):** open to Claude Code since 2026-12-23, when the owner moved the project here from Antigravity. Only change what the owner asked for, and check the built page before publishing.
- **Do NOT modify without asking the owner:** `src/types/schema.ts`, `src/lib/site-config.ts`, `src/data/*`, `src/i18n/*` (the sync and news scripts write their own data files).
- **Client components (`'use client'`)** MUST NOT import `@/lib/catalog` or `@/data/*`: it bundles every news issue and translation into the page. Pass data as props through `localizeForClient()` (`src/lib/localize.ts`).

---

## 5. Security, Privacy & Anti-ClickFix Rules
1. **Zero Server Telemetry for Hardware Scans:** All browser hardware detection and deep-scan parsing run 100% client-side.
2. **Anti-ClickFix Deep Scan Commands (`src/lib/deep-scan-parser.ts`):**
   - PowerShell & macOS commands MUST be short, human-auditable plain text and **100% read-only**.
   - **STRICTLY FORBIDDEN:** `curl`, `wget`, `iwr`, `Invoke-WebRequest`, `Invoke-RestMethod`, `iex`, `Invoke-Expression`, downloads, remote script execution, or Base64/encoded strings.
   - Windows VRAM reading MUST combine `nvidia-smi` + 64-bit Registry `HardwareInformation.qwMemorySize` (avoiding Windows' 4GB 32-bit WMI `AdapterRAM` overflow bug) + `Win32_ComputerSystem` RAM piped to `Set-Clipboard`.
3. **Zero Unhandled Browser Exceptions:** `hardware-detector.ts` MUST safely handle missing `navigator.gpu`, null WebGPU adapters, missing `WEBGL_debug_renderer_info`, headless browsers, and Safari/iOS quirks without throwing or showing scary errors.
4. **Pure Canvas No-CORS Rule:** `spec-card-canvas.ts` MUST draw 100% vector shapes & text (zero external `Image` loads) so `canvas.toDataURL('image/png')` NEVER throws `SecurityError`.

---

## 6. Domain Calculation Specifications (`src/lib/calculator.ts`)
- **OS Safe Memory Margin:**
  - Windows/Linux Discrete GPU (`dedicated-vram`): `Usable VRAM = max(0, (vramGB - 1.0) * gpuCount)` (for 1x: `VRAM - 1.0 GB`).
  - Apple Silicon Unified Memory (`unified-memory`): `Usable Memory = ramGB * 0.70`.
  - Smartphones (`mobile-ram`): `Usable Memory = ramGB * 0.60`.
  - Integrated GPU (`integrated`): `Usable Memory = min(ramGB * 0.50, max(1, ramGB - 4.0))`.
- **Quantization Floor:** Recommend `Q4_K_M` or higher by default.
- **Hybrid GPU+RAM Offloading:** When discrete GPU usable VRAM is below `model.minMemoryGB` by at most 40% (`model.minMemoryGB <= usableVramGB * 1.40`) and system RAM has sufficient headroom (`ramGB - 4 >= (model.minMemoryGB - usableVramGB) * 1.25`), classify as `'partial-offload'` with realistic speed penalty.
- **Speed Tiers (`tok/s`):** `>= 30` (`lightning`), `10–29` (`smooth`), `4–9` (`usable`), `< 4` (`too-slow`).
- **Hybrid Verdict Tiers:** `< 40` (`low-spec`), `40–74` (`mid-spec`), `75+` (`high-spec`).

---

## 7. Mandatory Verification Commands
Before finishing, verify:
```bash
npx tsc --noEmit
```
TypeScript MUST report **0 errors** across the entire workspace.
