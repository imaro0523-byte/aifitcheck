# AISpecLab — Privacy-First Local AI & Cloud AI Hardware Compatibility Platform

[![Live Site](https://img.shields.io/badge/Live-aispeclab.com-2563EB?style=for-the-badge)](https://aispeclab.com/en/)
[![10 Languages](https://img.shields.io/badge/Languages-10_Global_Locales-10B981?style=for-the-badge)](https://aispeclab.com/en/)
[![Zero Telemetry](https://img.shields.io/badge/Hardware_Upload-0%25_Client_Only-0F172A?style=for-the-badge)](https://aispeclab.com/en/privacy/)
[![Static Export](https://img.shields.io/badge/Stack-Next.js_15_%2B_Cloudflare_Pages-F59E0B?style=for-the-badge)](https://aispeclab.com/en/about/)

**Live Platform:** https://aispeclab.com/

**AISpecLab** checks which open-weight Local AI models (Qwen, DeepSeek, Llama, EXAONE, Gemma, FLUX, Whisper, Wan/LTX Video) actually fit and run on your **PC GPU, Apple Silicon Mac (Mac mini / MacBook / Mac Studio), NVIDIA DGX Spark, or Smartphone** — executing **100% locally inside your browser** with zero hardware uploads.

---

## Core Features

| Feature | Live Link (EN) | Live Link (KO) | What It Does |
| --- | --- | --- | --- |
| **3-Second WebGPU Local Scan** | [`/en/`](https://aispeclab.com/en/) | [`/ko/`](https://aispeclab.com/ko/) | Dual-adapter WebGPU + WebGL2 fallback, realistic OS safe VRAM margins (Discrete `-1GB`, Apple Silicon `70%`, Mobile `60%`), Hybrid GPU+RAM Offload detection, and tok/s estimates across **82+ devices**. |
| **PC vs Cloud Cost & Level Guide** | [`/en/roi/`](https://aispeclab.com/en/roi/) | [`/ko/roi/`](https://aispeclab.com/ko/roi/) | Reddit `r/LocalLLaMA` real-user parity guide + interactive TCO/electricity payback calculator comparing **Mac mini M4/M4 Pro**, **MacBook Pro**, **Mac Studio M5 Max**, **NVIDIA DGX Spark (128GB)**, and **RTX PCs** vs monthly Cloud AI subscriptions. |
| **Local + Cloud AI Rankings** | [`/en/rankings/`](https://aispeclab.com/en/rankings/) | [`/ko/rankings/`](https://aispeclab.com/ko/rankings/) | Weekly auto-synced leaderboards across Chat, Reasoning, Coding, Image, Audio/ASR, and Video (Local, Cloud, and Combined Top 5). |
| **AI Search Trends & Verified Playbooks** | [`/en/trends/`](https://aispeclab.com/en/trends/) | [`/ko/trends/`](https://aispeclab.com/ko/trends/) | Google Trends-style 2026 AI keyword tracker, Vibe Coding / AI game dev workflows, honest AI side-hustle reality checks, HTTP-verified 100% free official courses, and goal-specific PC suitability checks. |
| **Daily AI News & Community Briefing** | [`/en/news/`](https://aispeclab.com/en/news/) | [`/ko/news/`](https://aispeclab.com/ko/news/) | Automated daily digests synthesizing official AI labs, X/Bluesky researchers, Hacker News, GeekNews, and Reddit into practical hardware takeaways. |
| **Anti-Scam Official Links & Cloud Guide** | [`/en/cloud-ai/`](https://aispeclab.com/en/cloud-ai/) | [`/ko/cloud-ai/`](https://aispeclab.com/ko/cloud-ai/) | Protects users from fake Google Ad malware clones by linking strictly to HTTP-verified official websites/GitHub/App Stores, plus $0 Free Cloud AI combinations and 10-second AI training opt-out steps. |

---

## Global Localization (10 Languages · 1,400+ Static Pages)

- English (Default): https://aispeclab.com/en/
- 한국어 (Korean): https://aispeclab.com/ko/
- 日本語 (Japanese): https://aispeclab.com/ja/
- Español (Spanish): https://aispeclab.com/es/
- हिन्दी (Hindi): https://aispeclab.com/hi/
- العربية (Arabic, RTL): https://aispeclab.com/ar/
- Français (French): https://aispeclab.com/fr/
- Deutsch (German): https://aispeclab.com/de/
- Português (Portuguese): https://aispeclab.com/pt/
- Italiano (Italian): https://aispeclab.com/it/

## Feeds & Machine-Readable Endpoints

- English RSS: https://aispeclab.com/rss-en.xml
- Korean RSS: https://aispeclab.com/rss-ko.xml
- Japanese RSS: https://aispeclab.com/rss-ja.xml
- Spanish RSS: https://aispeclab.com/rss-es.xml
- All-Languages RSS: https://aispeclab.com/rss.xml
- Sitemap: https://aispeclab.com/sitemap.xml
- AI Agent Summary (`llms.txt`): https://aispeclab.com/llms.txt

## Security & Privacy Architecture

1. **Zero Server Telemetry:** No backend API routes, no Server Actions, no cookies for hardware scanning. All WebGPU / WebGL2 / deep-scan parsing runs strictly inside the client browser.
2. **Anti-ClickFix Read-Only Deep Scan:** User-copied diagnostic commands are short, transparent, read-only local queries (never `curl`, `iwr`, `iex`, or obfuscated payloads).
3. **Weekly Automated Official Link Verification:** GitHub Actions verifies every official link, Hugging Face repo, OpenRouter model, and USD/KRW hardware price parity via Pull Request — never pushing unverified edits straight to `main`.

## Local Development

```bash
npm install
npm run dev
npx tsc --noEmit
npm run build
```
