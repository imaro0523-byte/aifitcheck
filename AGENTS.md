# AGENTS.md — AIFitCheck Multi-Agent Engineering Rules

> **Authority:** Derived from `AIFITCHECK_MASTER_SPEC.md`. Every AI agent (Antigravity, Codex, Claude Code) MUST obey 100% of the rules in this file without exception.

---

## 1. Project Identity
- **Brand:** `AISpecLab` — Privacy-first, 100% local-browser Local AI & Cloud AI hardware compatibility platform.
- **Supported Locales (15):** `en` (Global Default), `ko` (Korean), `ja` (Japanese), `zh-cn` (Simplified Chinese), `zh-tw` (Traditional Chinese), `vi` (Vietnamese), `id` (Indonesian), `th` (Thai), `es` (Spanish), `hi` (Hindi), `ar` (Arabic, RTL `dir="rtl"`), `fr` (French), `de` (German), `pt` (Portuguese), `it` (Italian).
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
- **Codex** (`src/data/`, `src/i18n/`) MUST match every JSON interface (`DeviceSpec[]`, `LocalModelSpec[]`, `CloudAiCatalog`, `Dictionary`) to the exact key and value union. Never invent undocumented JSON keys or omit required fields.
- **Claude Code** (`src/lib/`, `scripts/`, `.github/workflows/`) MUST import all shared types from `@/types/schema` (`HardwareProfile`, `DeepScanParseResult`, `ModelRecommendation`, `HybridDiagnosisReport`, `SpecCardPayload`, `DeviceSpec`, `LocalModelSpec`, `CloudAiCatalog`, etc.).
- **Antigravity** (`src/app/`, `src/components/`, `public/`) consumes `@/types/schema`, `src/data/`, `src/i18n/`, and `src/lib/`.

---

## 4. Strict Folder Ownership
| Agent | Owned Paths | Do NOT Overwrite |
| --- | --- | --- |
| **Antigravity (Lead Orchestrator)** | `src/types/schema.ts`, `src/lib/site-config.ts`, `src/app/`, `src/components/`, `public/`, `AGENTS.md`, `CLAUDE.md`, `tasks/` | Respect Phase B outputs once verified |
| **Codex (Data & i18n Specialist)** | `src/data/devices.json`, `src/data/local-models.json`, `src/data/cloud-ai.json`, `src/i18n/en.json`, `src/i18n/ko.json`, `src/i18n/ja.json`, `src/i18n/es.json` | Do NOT edit `src/types/schema.ts`, `src/app/`, `src/lib/` |
| **Claude Code (Core Engine & CI Specialist)** | `src/lib/hardware-detector.ts`, `src/lib/deep-scan-parser.ts`, `src/lib/calculator.ts`, `src/lib/spec-card-canvas.ts`, `scripts/sync-ai-data.mjs`, `.github/workflows/weekly-ai-sync.yml` | Since 2026-12-23 also `src/app/` and `src/components/` for work the owner requests. Do NOT edit `src/types/schema.ts`, `src/data/`, `src/i18n/` without asking |

**Claude Code file scope:**
- `src/lib/hardware-detector.ts`: 3-layer detection: WebGPU dual-adapter auto-wake + 2s compute shader benchmark + silent WebGL2 fallback + Windows iGPU dual-GPU detector.
- `src/lib/deep-scan-parser.ts`: Anti-ClickFix transparent read-only Windows PowerShell & macOS commands + 64-bit Registry `qwMemorySize` >4GB parser + `nvidia-smi` + RAM parser.
- `src/lib/calculator.ts`: OS safe memory margins, Hybrid GPU+RAM offloading up to +40%, Multi-GPU `1x/2x/4x`, tok/s speed tiers, download time at 100Mbps, Long PDF warning, AMD/Intel Windows Vulkan/Cloud tip, Hybrid Diagnosis Report.
- `src/lib/spec-card-canvas.ts`: Pure HTML5 2D vector Canvas PNG card renderer, 1200×630, zero external images / zero CORS taint, CJK-safe system fonts, `SITE_URL` watermark.
- `scripts/sync-ai-data.mjs`: Node 20 ESM zero-dep script: Hugging Face API + OpenRouter Public API + HTTP 200 URL verification + optional Free Gemini API via `GEMINI_API_KEY` + strict JSON validation.
- `.github/workflows/weekly-ai-sync.yml`: weekly cron + `workflow_dispatch`, runs sync + typecheck, opens Safe GitHub PR.
- **UI (`src/app/`, `src/components/`):** open to Claude Code since 2026-12-23, when the owner moved the project here from Antigravity. Only change what the owner asked for, and check the built page before publishing.
- **Claude Code must NOT modify without asking the owner:** `src/types/schema.ts`, `src/lib/site-config.ts`, `src/data/*`, `src/i18n/*` (the sync and news scripts write their own data files).

**Client components (`'use client'`)** MUST NOT import `@/lib/catalog` or `@/data/*`: it bundles every news issue and translation into the page. Pass data as props through `localizeForClient()` (`src/lib/localize.ts`).

---

## 5. Security, Privacy & Anti-ClickFix Rules
1. **Zero Server Telemetry for Hardware Scans:** All WebGPU, WebGL2, and deep-scan parsing execute 100% locally inside the user's browser.
2. **Anti-ClickFix Deep Scan Commands (`src/lib/deep-scan-parser.ts`):**
   - PowerShell & macOS Terminal commands MUST be short, human-auditable plain text and **100% read-only** (pipe to clipboard only).
   - **STRICTLY FORBIDDEN in user-copied commands:** `curl`, `wget`, `iwr`, `Invoke-WebRequest`, `Invoke-RestMethod`, `iex`, `Invoke-Expression`, downloads, remote script execution, or Base64/encoded/obfuscated strings.
   - Windows VRAM detection MUST combine `nvidia-smi` + 64-bit Registry `HardwareInformation.qwMemorySize` (bypassing Windows' 32-bit 4GB WMI `AdapterRAM` overflow bug) + `Win32_ComputerSystem` RAM piped to `Set-Clipboard`.
3. **Anti-Scam Official Links Only:** All tool/model/cloud links in `src/data/*.json` MUST point exclusively to verified official websites, official GitHub repos, Hugging Face, Apple App Store, or Google Play Store.
4. **GitHub Actions Safety (`.github/workflows/weekly-ai-sync.yml`):**
   - MUST declare explicit `permissions: contents: write, pull-requests: write`.
   - MUST validate JSON and open a **Pull Request** — NEVER push directly to `main`.
5. **Zero Unhandled Browser Exceptions:** `hardware-detector.ts` MUST safely handle missing `navigator.gpu`, null WebGPU adapters, missing `WEBGL_debug_renderer_info`, headless browsers, and Safari/iOS quirks without throwing or showing scary errors.
6. **Pure Canvas No-CORS Rule:** `spec-card-canvas.ts` MUST draw 100% vector shapes & text (zero external `Image` loads) so `canvas.toDataURL('image/png')` NEVER throws `SecurityError`.

---

## 6. Design System (Style A) & Hydration Rules
- **Style A Palette:** Light Mode default + Dark Mode toggle.
  - Trust Blue: `#2563EB`
  - Verified Safe Green: `#10B981`
  - Caution Amber: `#F59E0B`
  - Scam Alert Red: `#EF4444`
- **Tailwind v4 Dark Mode:** `src/app/globals.css` MUST retain `@custom-variant dark (&:where(.dark, .dark *));`.
- **Zero Hydration Errors:** Wrap ALL browser APIs (`window`, `navigator`, `document`, `localStorage`, WebGPU, WebGL2, UA checks) strictly inside `useEffect` (with mounted state guard).
- **CLS = 0.00:** All ad containers MUST use fixed minimum height `<AdSlot />` (`min-h-[100px]` or `min-h-[250px]`).

---

## 7. Domain Calculation & Localization Rules
- **OS Safe Memory Margin (`src/lib/calculator.ts`):**
  - Windows/Linux Discrete GPU (`dedicated-vram`): `Usable VRAM = max(0, (vramGB - 1.0) * gpuCount)` (for 1x: `VRAM - 1.0 GB`; Multi-GPU `1x / 2x / 4x`).
  - Apple Silicon Unified Memory (`unified-memory`): `Usable Memory = ramGB * 0.70`.
  - Smartphones (iOS/Android, `mobile-ram`): `Usable Memory = ramGB * 0.60`.
  - Integrated GPU (`integrated`): `Usable Memory = min(ramGB * 0.50, max(1, ramGB - 4.0))`.
- **Quantization Floor:** Recommend `Q4_K_M` or higher by default.
- **Hybrid GPU+RAM Offloading:** When discrete GPU usable VRAM is below `model.minMemoryGB` by at most 40% (`model.minMemoryGB <= usableVramGB * 1.40`) and system RAM has sufficient headroom (`ramGB - 4 >= (model.minMemoryGB - usableVramGB) * 1.25`), classify as `'partial-offload'` with realistic speed penalty (runnable, slower), NOT hard fail.
- **Speed Tiers (`tok/s`):** `>= 30` (`lightning`), `10–29` (`smooth`), `4–9` (`usable`), `< 4` (`too-slow`).
- **Hybrid Verdict Tiers:** `< 40` (`low-spec`), `40–74` (`mid-spec`), `75+` (`high-spec`).
- **4-Language Nuances:**
  - `en`: Global/US clarity.
  - `ko`: EXAONE / ClovaNote comparisons & Korean-fluent highlights.
  - `ja`: Privacy & Mac/iPhone polish.
  - `es`: Budget Android/laptop realism & Free Cloud AI emphasis.

---

## 8. Mandatory Verification Commands
Before declaring any phase or task done, run:
```bash
npx tsc --noEmit
npm run build
```
Both MUST exit with **0 errors**.

---

# 프로젝트 운영 · 토큰 최적화 · 무압축 오케스트레이션 지침

## 1. 터미널(Bash / exec) 출력 폭탄 차단
- 50줄 이상 예상되는 빌드·테스트·로그 명령은 파일로 리다이렉트 후 에러 줄 또는 마지막 50줄(`tail -n 50`)만 확인한다.
- `node_modules`, `dist`, `build`, 대형 `.log`/`.csv`/`.jsonl` 파일은 통째로 Read하지 않는다.

## 2. 폭주 루프 브레이커
- 같은 에러·도구 실패가 3회 연속 발생하거나 단일 턴 도구 호출이 15회를 넘길 것 같으면 즉시 중단하고 원인·대안 2가지를 보고한다.

## 3. 무압축(Zero-Compaction) 계획 및 오케스트레이션 원칙
- 새 프로젝트나 큰 기능 계획 시 반드시 `PLAN.md`를 먼저 작성하고, 모든 작업을 **1세션·압축 0회(수정 파일 3~5개, 10턴 이내)**로 끝나는 독립 티켓으로 쪼갠다.
- 각 티켓에는 [완료 기준 / 읽을 최소 파일(≤5개) / 수정 허용 파일(중복 금지) / 50줄 이내 검증 명령]을 명시한다.
- 탐색·계획 세션(`PLAN.md` 작성)과 구현 세션을 분리하고, 티켓 1개가 끝나면 `PLAN.md` 체크 후 새 세션 전환을 권장한다.

## 4. 세션 핸드오프 규칙 (`정리.md`)
- 압축(Compaction)이 발생하거나 사용자가 핸드오프를 요청하면 `정리.md`(1.완료 2.핵심결정 3.수정파일 4.실패·금지경로 5.남은 일)를 저장하고, 새 세션(Claude/Codex/Antigravity)에 바로 복붙할 [다음 세션 시작 프롬프트]를 10줄 이내 코드블록으로 함께 출력한다.

## 5. 서브 에이전트 원칙
- 단순 1~2개 파일 확인은 메인에서 처리하고, 대량 탐색·로그 집계에만 3~5개 이내로 사용한다. 메인에는 핵심 요약과 파일·라인번호만 반환한다.
