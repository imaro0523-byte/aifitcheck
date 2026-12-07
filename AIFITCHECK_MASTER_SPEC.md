# AIFitCheck — Master Architecture, PRD & Multi-Agent Orchestration Spec

## 1. Project Overview & Brand Identity
- **Brand Name:** `AIFitCheck`
- **Core Value Proposition:**
  1. Auto-detect PC, Mac, and Smartphone specs 100% locally in the browser (Privacy-first, zero server upload).
  2. Recommend suitable **Local AI** models (ordered by popularity) with realistic hardware margins, storage warnings, human-readable speed, and **Cloud AI intelligence equivalents** (e.g., `≈ ChatGPT-4o mini`).
  3. Protect users from fake Google Ad malware & scam wrapper apps via an **Anti-Scam Official Download Shield**.
  4. Provide a dedicated **Cloud AI Guide by User Level** (Free Tier Master / $20 Pro / Privacy Opt-Out Guides) so even low-spec device users get maximum value.
- **Languages (4 Global Locales):** `en` (Global Default), `ko` (Korean), `ja` (Japanese), `es` (Spanish).
- **Hosting & Monetization:**
  - **100% Static Export (`output: 'export'`)** on **Cloudflare Pages** ($0 bandwidth, 0 Workers requests, ~400–600 static HTML files).
  - Phase 1 Launch URL: `https://aifitcheck.pages.dev` -> Phase 2 Custom Domain: `https://aifitcheck.com` (controlled via a SINGLE env variable `NEXT_PUBLIC_SITE_URL`).
  - Monetization: **Google AdSense** (strict CLS = 0.00 reserved slots + rich SEO content + 4 mandatory trust pages).

---

## 2. CRITICAL Engineering & Cloudflare Static Export Rules (NON-NEGOTIABLE)
1. **Static Export Only:**
   - Stack: Next.js (App Router) + TypeScript + Tailwind CSS + Lucide Icons.
   - `next.config.ts`: MUST have `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`.
   - **STRICTLY FORBIDDEN:** No `src/middleware.ts`, no API routes (`/api/*`), no Server Actions, no runtime SSR cookies/headers.
   - Every dynamic route (`[lang]`, `[slug]`) MUST export `generateStaticParams()`.
   - `src/app/sitemap.ts` and `src/app/robots.ts` MUST declare `export const dynamic = 'force-static';`.
   - Any component calling `useSearchParams()` MUST be wrapped in `<Suspense>`.
2. **Environment & Config Files:**
   - Root `.node-version` set to `20`.
   - `src/lib/site-config.ts`: `export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://aifitcheck.pages.dev';` (NEVER hardcode domain elsewhere).
   - `public/_headers`: Add Cloudflare security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`) + immutable cache for `/_next/static/*`.
   - `public/ads.txt` (placeholder comment), `public/manifest.json` (PWA), `public/llms.txt` (GEO for ChatGPT/Perplexity/Claude), `src/app/not-found.tsx` (friendly 4-language 404 page).
3. **Hydration Safety & Dark Mode (Style A):**
   - Design Style A (Modern Security & Tech): Light Mode (default) + Dark Mode toggle.
   - Colors: Trust Blue `#2563EB` | Verified Safe Green `#10B981` | Caution Amber `#F59E0B` | Scam Alert Red `#EF4444`.
   - If Tailwind CSS v4 is installed, MUST include `@custom-variant dark (&:where(.dark, .dark *));` in `src/app/globals.css`.
   - Add a tiny inline `<script>` in `layout.tsx` `<head>` to apply the saved `dark` class before first paint (zero FOUC).
   - ALL browser-dependent APIs (`navigator`, `window`, WebGPU, mobile tab pin, language toast) MUST run strictly inside `useEffect` (mounted guard) to guarantee zero React Hydration errors.
   - Fonts: Load `Inter` via `next/font/google` for Latin; use fast native system UI fallbacks for Korean/Japanese to achieve 95+ Mobile PageSpeed.
4. **Single Source of Truth Types (`src/types/schema.ts`):**
   - ALL agents MUST strictly import and obey `src/types/schema.ts`. Never invent mismatched JSON keys.

---

## 3. Multi-Agent Orchestration & Folder Ownership
- **Antigravity (Lead Orchestrator, Architect, UI & Browser QA):**
  - Owns: `src/types/schema.ts`, `src/app/`, `src/components/`, `public/`, `AGENTS.md`, `CLAUDE.md`.
  - Runs `npm run build` and conducts live UI/console verification in its built-in browser.
- **Codex (Data & 4-Language Localization Specialist):**
  - Owns: `src/data/` (`devices.json`, `local-models.json`, `cloud-ai.json`), `src/i18n/` (`en.json`, `ko.json`, `ja.json`, `es.json`).
- **Claude Code (Core Detection Engine, Math & Automation Specialist):**
  - Owns: `src/lib/` (`hardware-detector.ts`, `deep-scan-parser.ts`, `calculator.ts`, `spec-card-canvas.ts`), `scripts/sync-ai-data.mjs`, `.github/workflows/weekly-ai-sync.yml`.

---

## 4. Detailed Functional Requirements (Phase 1 MVP)

### A. 3-Layer Hardware Detection + Dual-GPU Laptop Protection
1. **Layer 1 (WebGPU Dual-Adapter Auto-Wake + Benchmark):**
   - Request BOTH `powerPreference: 'high-performance'` and `'low-power'` adapters to wake hidden discrete RTX/Radeon GPUs automatically.
   - Run a 2-second lightweight WebGPU Compute Shader benchmark to output a **0–100 Local AI Score** and **S–F Grade**.
2. **Layer 2 (Graceful WebGL2 Fallback):**
   - If WebGPU is unavailable (Safari/older iOS/Firefox), silently fall back to `WEBGL_debug_renderer_info`, `navigator.hardwareConcurrency`, and screen/UA heuristics (ZERO scary error screens).
3. **Layer 3 (Consumer-Friendly Picker + Multi-GPU):**
   - Search & select by consumer product names (*"iPhone 16 Pro", "Galaxy S25", "MacBook Air M4", "RTX 4060"*) instead of chip codes (`Adreno 750`).
   - Include Multi-GPU toggle (`1x / 2x / 4x`) for desktop power users + RAM selector.
4. **Dual-GPU Laptop Guard:**
   - When Windows integrated graphics (`Intel UHD / Iris Xe / AMD Radeon(TM) Graphics`) is detected, display an Amber banner alerting users that browser power-saving may hide their RTX GPU, offering:
     - **Option A:** 1-click manual GPU selection.
     - **Option B (Zero-Install Safe Deep Scan Accordion):**
       - **B-1:** Visual 3-step `Ctrl+Shift+Esc` Task Manager guide.
       - **B-2 (Anti-ClickFix Transparent Command):** Short, plain-text, **100% read-only** PowerShell 1-liner (`nvidia-smi` + 64-bit Registry `qwMemorySize` to bypass Windows' 4GB WMI bug + `Win32_ComputerSystem` RAM piped to `Set-Clipboard`) and macOS Terminal equivalent. **FORBIDDEN:** Zero `curl`, `iwr`, `iex`, downloads, or Base64! User reviews copied text and pastes it into AIFitCheck -> `parseDeepScanText()` auto-fills exact GPU/VRAM/RAM!

### B. Realistic Calculation & Recommendation Engine
- **OS Safe Memory Margin:**
  - Windows/Linux Discrete GPU: `Usable VRAM = VRAM - 1.0 GB`
  - Apple Silicon Unified Memory: `Usable Memory = Total RAM * 0.70`
  - Smartphones (iOS/Android): `Usable Memory = Total RAM * 0.60`
- **Quantization Floor:** Recommend `Q4_K_M` or higher by default so users never suffer broken/hallucinating local AI.
- **Hybrid GPU+RAM Offloading:** If a model exceeds `Usable VRAM` by up to 40% while System RAM has sufficient headroom, classify as `partial-offload` (`🟡 Partial GPU Offload — Runnable, Slower`) instead of hard fail.
- **AMD/Intel Windows Compatibility Tip:** Display an honest note that Chat works great via LM Studio (Vulkan), whereas Image/Video generation on Windows is easier via Cloud AI.
- **Human-Readable Speed & Practical Tips:**
  - `30+ tok/s`: ⚡ Lightning Fast | `10–29 tok/s`: 🟢 Smooth Chat | `4–9 tok/s`: 🟡 Usable | `<4 tok/s`: 🔴 Too Slow.
  - Display **Required Disk Storage (`GB`)**, **Est. Download Time (100Mbps)**, **Short Chat vs. Long PDF warning**, and **Laptop power-adapter / Mobile close-background-apps tips**.
- **Popularity-Ordered Tabs:**
  1. 💬 Chat & Doc Summary (Highlight 🇰🇷 Korean-fluent badge on `/ko`)
  2. 💻 Coding Assistants
  3. 🎨 Image Generation (FLUX, SDXL)
  4. 🎙️ Voice (Whisper/TTS) & 🎬 Video Generation
  5. 📱 Offline Smartphone Apps (*Auto-pinned first on iOS/Android via `useEffect`*)
- **Cloud AI Equivalence & Hybrid Diagnosis Box:**
  - Every Local AI card displays its authoritative **Cloud AI Equivalence Badge** (e.g., `≈ ChatGPT-4o mini`).
  - **Low-Spec (<40 pts):** Recommend lightweight offline AI only for quick notes, and direct users to **100% Free Cloud AIs** (ChatGPT Free, NotebookLM, Perplexity, Claude) so nobody leaves disappointed.
  - **High-Spec (75+ pts):** Highlight $20/mo subscription savings + ideal Local/Cloud hybrid workflow.

### C. Anti-Scam Official Download Shield (`<SafeInstallModal />`)
- Prominent warning against fake Google Ad malware sites & scam mobile wrapper apps.
- Verified Safe Badge + `Last Verified: YYYY-MM-DD` date.
- Dual Beginner Guide Tabs: **[Easy GUI: LM Studio / Jan]** vs **[1-Click Copy CLI: Ollama]**.
- Collapsible **3-Line Quick-Fix Troubleshooting FAQ** (Mac unidentified developer popup, NVIDIA driver update, Mobile OOM crash fix).
- Static-compatible **`[🚨 Report Scam / Broken Link]`** form (Web3Forms client fetch or pre-filled GitHub Issue link — zero backend!).

### D. Dedicated Cloud AI Guide (`/[lang]/cloud-ai`)
- Categorized by User Level:
  - 🌱 **100% Free Tier Golden Combo** (ChatGPT Free, Claude Free, Gemini, Perplexity, NotebookLM)
  - 🚀 **$20/mo Pro Comparison** (Best single subscription by purpose)
  - ⚖️ **Local AI vs. Cloud AI Comparison Matrix**
- **🔒 10-Second "Turn Off AI Training (Opt-Out)" Privacy Guide** for ChatGPT, Claude, and Gemini.
- 100% Verified Official Web & App Store / Play Store links.

### E. Global 4-Language SEO, Virality, AdSense & Automation
- **4-Language Localization Nuances (No Forced Redirects):**
  - Root `/` cleanly routes to `/en/` with static clickable links. Non-intrusive top toast banner suggests matching browser language.
  - `en`: Global/US focus | `ko`: EXAONE/ClovaNote comparisons & Korean fluency | `ja`: Privacy & Mac/iPhone focus | `es`: Budget Android/laptop & Free Cloud AI focus.
- **Virality:** URL Query Share (`/[lang]/?device=rtx-4060-8gb&ram=16`) + Pure Canvas Vector **PNG Spec Card Download** (no external images/CORS taint, works cleanly in EN/KO/JA/ES with `SITE_URL` watermark).
- **SEO & AdSense Essentials:**
  - Fixed-height `<AdSlot />` (`min-h-[100px]` / `min-h-[250px]`, CLS = 0.00).
  - Rich text guides + FAQ accordion below the interactive tool + JSON-LD (`SoftwareApplication`, `FAQPage`).
  - Programmatic SEO pages (`/[lang]/device/[slug]`, `/[lang]/model/[slug]`) with unique architecture-specific tips (CUDA vs Unified Memory vs NPU).
  - 4 Mandatory Trust Pages: `/[lang]/about` (Methodology & Authoritative Sources: LMArena, Hugging Face, LiveBench, OpenRouter), `/[lang]/privacy` (100% local browser scanning guarantee), `/[lang]/disclaimer`, `/[lang]/contact`.
- **$0 Weekly Automated Authoritative Sync (`.github/workflows/weekly-ai-sync.yml`):**
  - Explicit `permissions: contents: write, pull-requests: write`.
  - Weekly cron fetches Hugging Face API + OpenRouter Public API + verifies HTTP 200 on all official URLs in `local-models.json` and `cloud-ai.json` + optionally calls Free Google Gemini API (`GEMINI_API_KEY` secret) for 4-language summaries -> validates JSON -> opens a **Safe GitHub Pull Request** (never pushes blindly to `main`)!

---

## 5. Phase 2 Expansion Hooks (Do NOT block MVP, keep architecture clean for later)
1. Pre-Purchase Device Comparator (`/[lang]/compare`)
2. 30-Second AI Golden Combo Quiz Wizard
3. Zero-Install WebLLM 10-Second Browser Trial Sandbox