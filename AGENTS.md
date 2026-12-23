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
- **Claude Code** (`src/lib/`, `scripts/`, `.github/workflows/`) MUST import all shared types from `@/types/schema` (`HardwareProfile`, `DeepScanParseResult`, `ModelRecommendation`, `HybridDiagnosisReport`, `SpecCardPayload`, etc.).
- **Antigravity** (`src/app/`, `src/components/`, `public/`) consumes `@/types/schema`, `src/data/`, `src/i18n/`, and `src/lib/`.

---

## 4. Strict Folder Ownership
| Agent | Owned Paths | Do NOT Overwrite |
| --- | --- | --- |
| **Antigravity (Lead Orchestrator)** | `src/types/schema.ts`, `src/lib/site-config.ts`, `src/app/`, `src/components/`, `public/`, `AGENTS.md`, `CLAUDE.md`, `tasks/` | Respect Phase B outputs once verified |
| **Codex (Data & i18n Specialist)** | `src/data/devices.json`, `src/data/local-models.json`, `src/data/cloud-ai.json`, `src/i18n/en.json`, `src/i18n/ko.json`, `src/i18n/ja.json`, `src/i18n/es.json` | Do NOT edit `src/types/schema.ts`, `src/app/`, `src/lib/` |
| **Claude Code (Core Engine & CI Specialist)** | `src/lib/hardware-detector.ts`, `src/lib/deep-scan-parser.ts`, `src/lib/calculator.ts`, `src/lib/spec-card-canvas.ts`, `scripts/sync-ai-data.mjs`, `.github/workflows/weekly-ai-sync.yml` | Since 2026-12-23 also `src/app/` and `src/components/` for work the owner requests. Do NOT edit `src/types/schema.ts`, `src/data/`, `src/i18n/` without asking |

Client components (`'use client'`) MUST NOT import `@/lib/catalog` or `@/data/*`; pass data as props through `localizeForClient()` (`src/lib/localize.ts`).

---

## 5. Security, Privacy & Anti-ClickFix Rules
1. **Zero Server Telemetry for Hardware Scans:** All WebGPU, WebGL2, and deep-scan parsing execute 100% locally inside the user's browser.
2. **Anti-ClickFix Deep Scan Commands (`src/lib/deep-scan-parser.ts`):**
   - PowerShell & macOS Terminal commands MUST be short, plain-text, and **100% read-only** (pipe to clipboard only).
   - **STRICTLY FORBIDDEN in user-copied commands:** `curl`, `wget`, `iwr`, `Invoke-WebRequest`, `Invoke-RestMethod`, `iex`, `Invoke-Expression`, downloads, remote script execution, or Base64/obfuscated strings.
   - Windows VRAM detection MUST read `nvidia-smi` AND 64-bit Registry `HardwareInformation.qwMemorySize` to bypass Windows' 32-bit 4GB WMI `AdapterRAM` overflow bug.
3. **Anti-Scam Official Links Only:** All tool/model/cloud links in `src/data/*.json` MUST point exclusively to verified official websites, official GitHub repos, Hugging Face, Apple App Store, or Google Play Store.
4. **GitHub Actions Safety (`.github/workflows/weekly-ai-sync.yml`):**
   - MUST declare explicit `permissions: contents: write, pull-requests: write`.
   - MUST validate JSON and open a **Pull Request** — NEVER push directly to `main`.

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
  - Windows/Linux Discrete GPU: `Usable VRAM = VRAM - 1.0 GB` (scaled across Multi-GPU `1x / 2x / 4x`).
  - Apple Silicon Unified Memory: `Usable Memory = Total RAM * 0.70`.
  - Smartphones (iOS/Android): `Usable Memory = Total RAM * 0.60`.
- **Quantization Floor:** Recommend `Q4_K_M` or higher by default.
- **Hybrid GPU+RAM Offloading:** Exceeding usable VRAM by up to `40%` with sufficient system RAM classifies as `'partial-offload'` (runnable, slower), NOT hard fail.
- **Speed Tiers (`tok/s`):** `30+` (`lightning`), `10–29` (`smooth`), `4–9` (`usable`), `<4` (`too-slow`).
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
