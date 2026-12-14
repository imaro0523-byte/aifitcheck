#!/usr/bin/env node
/**
 * AISpecLab — 100% Free Global Promotion & Syndication Kit Generator
 *
 * Reads live AISpecLab catalogs (devices, hardware-roi, rankings, news, trends)
 * and generates ready-to-paste, community-rule-compliant global promotion packs:
 *   - Hacker News (Show HN)
 *   - Reddit (r/LocalLLaMA, r/macmini, r/SideProject)
 *   - Dev.to / Hashnode / Medium canonical cross-posts (with rel=canonical!)
 *   - Product Hunt launch kit + 100% Free AI/SaaS directories
 *   - Multilingual X/Threads/Bluesky posts (EN, KO, JA, ES)
 *   - Regional hubs (Korea GeekNews/Disquiet, Japan Zenn/Qiita, Spain Menéame)
 *   - GitHub Awesome Lists 1-line PR snippets
 *
 * Output:
 *   promo-kits/global-promo-pack.json   (consumed by Local Creator Studio UI)
 *   promo-kits/*.md                     (clean copy-paste Markdown files)
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_DIR = path.resolve(ROOT, 'promo-kits');
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://aispeclab.com').replace(/\/+$/, '');

fs.mkdirSync(OUT_DIR, { recursive: true });

const devices = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'src/data/devices.json'), 'utf8'));
const models = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'src/data/local-models.json'), 'utf8'));
const hwRoi = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'src/data/hardware-roi.json'), 'utf8'));
const rankings = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'src/data/rankings.json'), 'utf8'));
const news = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'src/data/news.json'), 'utf8'));

const today = new Date().toISOString().slice(0, 10);
const deviceCount = devices.length;
const modelCount = models.length;
const latestIssue = (news.issues || [])[0];
const topLocalChat = (rankings.entries || []).find((e) => e.track === 'local' && e.category === 'chat' && e.rank === 1);
const topCloudChat = (rankings.entries || []).find((e) => e.track === 'cloud' && e.category === 'chat' && e.rank === 1);

const mac24 = hwRoi.presets.find((p) => p.deviceSlug === 'mac-mini-m4-24gb');
const macPro64 = hwRoi.presets.find((p) => p.deviceSlug === 'mac-mini-m4-pro-64gb');
const macStudio128 = hwRoi.presets.find((p) => p.deviceSlug === 'mac-studio-m5-max-128gb');
const dgxSpark = hwRoi.presets.find((p) => p.deviceSlug === 'nvidia-dgx-spark-128gb');

const channels = [
  {
    id: 'hacker-news-show',
    tier: 'community',
    region: 'GLOBAL (EN)',
    name: 'Hacker News — Show HN',
    cost: '100% Free',
    impact: '★★★★★ (글로벌 개발자·북마크 유입 최상)',
    submitUrl: 'https://news.ycombinator.com/submit',
    tips: '화~목 미국 동부 오전 9~11시(한국시간 밤 11시~새벽 1시) 등록 추천. 과장 문구 절대 금지, 본문 올린 직후 첫 댓글로 기술 배경을 담백하게 남기세요.',
    title: `Show HN: AISpecLab – 100% client-side WebGPU check for what Local AI fits your GPU/Mac`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Hi HN! I built AISpecLab (${SITE_URL}/en/) to answer a recurring question cleanly: "Which open-weight Local AI models actually run on my PC, Mac, or phone without OOM crashes or exaggerated specs?"

Technical design choices:
- 100% static Next.js export on Cloudflare Pages — zero backend APIs, zero cookies, zero hardware telemetry uploads.
- Dual-adapter WebGPU probing (high-performance + low-power) with silent WebGL2 fallback and an ${deviceCount}-device catalog (consumer GPUs, Apple Silicon, smartphones, plus NVIDIA DGX Spark).
- Applies realistic OS memory margins (Discrete VRAM - 1GB, Apple Unified 70%, Mobile 60%), Q4_K_M+ quality floor, and Hybrid GPU+RAM offload detection up to +40%.
- Anti-ClickFix diagnostic helper: optional Windows/macOS read-only local clipboard snippets (reads 64-bit qwMemorySize to bypass Windows' 32-bit 4GB WMI AdapterRAM cap — zero curl/iwr/iex).
- Also includes a Mac mini / Mac Studio / DGX Spark vs Cloud AI electricity & payback calculator (${SITE_URL}/en/roi/) and weekly HTTP-verified official download links to avoid fake ad clones.

Would love feedback on the tok/s bandwidth heuristics and unified-memory margins!`,
  },
  {
    id: 'reddit-localllama',
    tier: 'community',
    region: 'GLOBAL (EN)',
    name: 'Reddit — r/LocalLLaMA',
    cost: '100% Free',
    impact: '★★★★★ (로컬 AI 핵심 타겟 정확도 100%)',
    submitUrl: 'https://www.reddit.com/r/LocalLLaMA/submit',
    tips: '단순 링크 홍보 대신, 표와 현실적 수치(대역폭·전력·본전 기간)를 본문에 먼저 제공하고 맨 아래에 무료 도구 링크를 자연스럽게 첨부해야 업보트가 잘 나옵니다.',
    title: `I built a 100% local-browser calculator comparing Mac mini M4, Mac Studio M5 Max, and NVIDIA DGX Spark (cost, watts, tok/s & realistic Cloud AI parity)`,
    urlToSubmit: `${SITE_URL}/en/roi/`,
    body: `I kept seeing the same debate here every week: "Should I buy a Mac mini M4 24GB/64GB, Mac Studio 128GB, or NVIDIA DGX Spark — or just stick with a $20–$40/mo cloud plan?"

So I put together a free, zero-telemetry static web tool that calculates usable memory (with realistic OS margins), estimated tok/s from memory bandwidth, electricity bills (including 24/7 idle server mode), and break-even timelines against monthly Cloud AI spend:

| Machine | Est. Price | Safe Usable Mem | Bandwidth | AI Load | Sweet Spot |
| --- | --- | --- | --- | --- | --- |
| Mac mini M4 24GB | ~$${mac24?.priceUsd ?? 799} | ~16.8 GB | 120 GB/s | ~${mac24?.loadWatts ?? 28}W | Silent 24/7 14B box (~$2/mo power) |
| Mac mini M4 Pro 64GB | ~$${macPro64?.priceUsd ?? 1999} | ~44.8 GB | 273 GB/s | ~${macPro64?.loadWatts ?? 45}W | 32B long-context + MoE |
| Mac Studio M5 Max 128GB | ~$${macStudio128?.priceUsd ?? 3799} | ~89.6 GB | 614 GB/s | ~${macStudio128?.loadWatts ?? 95}W | Fastest quiet 70B single-user chat |
| NVIDIA DGX Spark 128GB | ~$${dgxSpark?.priceUsd ?? 4699}+ | ~89.6 GB | 273 GB/s | ~${dgxSpark?.loadWatts ?? 170}W | Native CUDA, 70B fine-tuning, FP4 up to 200B |

Honest takeaway that surprised nobody who runs the math: if you only spend $20/mo on Claude/ChatGPT, dedicated local hardware almost never pays back on subscription savings alone — you buy it for digital independence, zero rate limits, privacy, or heavy $100–$200+/mo workloads.

Interactive calculator (runs 100% in your browser, no account, no hardware upload):
- Hardware vs Cloud Calculator: ${SITE_URL}/en/roi/
- 3-Second WebGPU Local Model Checker (${deviceCount} GPUs/Macs/Phones, ${modelCount} models): ${SITE_URL}/en/

Happy to fix any bandwidth/wattage numbers or add missing GPUs/Macs if you spot anything off!`,
  },
  {
    id: 'reddit-macmini',
    tier: 'community',
    region: 'GLOBAL (EN)',
    name: 'Reddit — r/macmini',
    cost: '100% Free',
    impact: '★★★★☆ (맥미니 구매 예정자 고전환)',
    submitUrl: 'https://www.reddit.com/r/macmini/submit',
    tips: '맥미니 16GB vs 24GB vs 64GB 메모리 선택 고민글이 매일 올라오는 곳입니다. 구매 전 참고 가이드 형식으로 공유하세요.',
    title: `Guide + Free Calculator: What Local AI models actually run on Mac mini M4 (16GB vs 24GB vs M4 Pro 64GB) and what it costs in electricity`,
    urlToSubmit: `${SITE_URL}/en/roi/`,
    body: `For anyone deciding between 16GB, 24GB, and 48GB/64GB on a Mac mini for Local AI (Ollama / LM Studio / Apple MLX), here is a realistic breakdown using a safe 70% macOS memory budget:

- **16GB (~11.2 GB safe):** Smooth for 7B–9B models (Qwen 2.5 7B, Llama 3.1 8B) + Whisper STT. Hits a wall on 14B+.
- **24GB (~16.8 GB safe):** Best budget sweet spot — runs 14B reasoning/coding models (DeepSeek-R1 14B, Phi-4, Qwen 14B) at ~28W (~$2–$3/mo even on 24/7 home server).
- **M4 Pro 48GB–64GB (~33.6–44.8 GB safe, 273 GB/s):** Comfortably runs 32B coding/chat models with long context and MoE models at ~45W.

I built a free, 100% client-side calculator where you can plug in your exact Mac mini price, electricity rate, and current ChatGPT/Claude subscription to compare TCO and runnable models side-by-side:
${SITE_URL}/en/roi/

Also lets you inspect individual Mac mini specs & official LM Studio/Ollama links without ad-clone traps:
${SITE_URL}/en/device/mac-mini-m4-24gb/`,
  },
  {
    id: 'reddit-sideproject',
    tier: 'community',
    region: 'GLOBAL (EN)',
    name: 'Reddit — r/SideProject',
    cost: '100% Free',
    impact: '★★★★☆ (인디 메이커·기술 공유 호응 높음)',
    submitUrl: 'https://www.reddit.com/r/SideProject/submit',
    tips: '서버비 0원 정적 아키텍처 + 10개 국어 자동화 경험을 스토리로 공유하면 반응이 매우 좋습니다.',
    title: `I built a $0-server-cost, 10-language Local AI hardware checker (Next.js static export + Cloudflare Pages + WebGPU)`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Hey r/SideProject! Sharing what I built: **AISpecLab** (${SITE_URL}/en/) — a 100% client-side Local AI hardware compatibility & PC-vs-Cloud cost comparison tool across 10 languages (1,400+ static pages).

Why $0/month hosting?
- Everything (WebGPU adapter probing, WebGL2 fallback, VRAM math, spec card canvas PNG export) executes strictly inside the user's browser — zero backend servers, zero user hardware uploads.
- Weekly & daily GitHub Actions workflows automatically verify official download URLs, sync Hugging Face / OpenRouter metadata, track USD/KRW hardware prices, and open safe PRs.
- Hosted free on Cloudflare Pages with multilingual RSS feeds and IndexNow instant indexing.

Would love honest UX feedback on the PC vs Cloud comparison page (${SITE_URL}/en/roi/) and the AI Trends / Vibe Coding hub (${SITE_URL}/en/trends/)!`,
  },
  {
    id: 'devto-canonical',
    tier: 'syndication',
    region: 'GLOBAL (EN)',
    name: 'Dev.to (Canonical 기사 + RSS 자동 가져오기)',
    cost: '100% Free',
    impact: '★★★★★ (구글 SEO 백링크 + 개발자 유입)',
    submitUrl: 'https://dev.to/new',
    tips: '1) https://dev.to/settings/extensions 에서 RSS Feed URL에 https://aispeclab.com/rss-en.xml 을 넣으면 새 글이 자동으로 Canonical 초안으로 들어옵니다! 2) 아래 완성된 마크다운을 바로 발행할 수도 있습니다.',
    title: `Mac mini M4 vs Mac Studio M5 Max vs NVIDIA DGX Spark for Local AI: Bandwidth, Watts, and Real Break-Even Math`,
    urlToSubmit: `${SITE_URL}/en/roi/`,
    body: `---
title: Mac mini M4 vs Mac Studio M5 Max vs NVIDIA DGX Spark for Local AI: Bandwidth, Watts, and Real Break-Even Math
published: true
tags: ai, localllm, hardware, webdev
canonical_url: ${SITE_URL}/en/roi/
---

Everyone running open-weight models locally hits the same hardware crossroads in 2026:

> Should you buy a silent **Mac mini M4**, upgrade to a **Mac Studio M5 Max (128GB)**, invest in an **NVIDIA DGX Spark (128GB)**, or just keep paying $20–$40/month for frontier Cloud AI?

When we built **[AISpecLab](${SITE_URL}/en/)**, a 100% client-side WebGPU hardware compatibility checker, we modeled real OS memory margins, memory bandwidth ceilings, and electricity TCO side by side.

## 1. Why Memory Bandwidth Beats Marketing Hype for Single-User LLMs

Single-user LLM token generation (\`tok/s\`) is overwhelmingly **memory-bandwidth bound**:

| Machine | Safe Usable Memory | Bandwidth | AI Power Draw | Realistic Ceiling |
| --- | --- | --- | --- | --- |
| **Mac mini M4 (24GB)** | ~16.8 GB (70%) | 120 GB/s | ~28W | 14B Q4_K_M (~8 tok/s) |
| **Mac mini M4 Pro (64GB)** | ~44.8 GB (70%) | 273 GB/s | ~45W | 32B long context + MoE |
| **Mac Studio M5 Max (128GB)** | ~89.6 GB (70%) | 614 GB/s | ~95W | 70B–120B fast single-user chat |
| **NVIDIA DGX Spark (128GB)** | ~89.6 GB (70%) | 273 GB/s | ~170W | 70B LoRA fine-tuning, FP4 up to 200B, CUDA |
| **RTX 5090 PC (32GB)** | ~31 GB (-1GB OS) | 1,792 GB/s | ~580W | Blazing 32B + FLUX/Video |

Notice the surprising twist: for **single-user 70B interactive chat**, Mac Studio M5 Max (**614 GB/s**) outputs tokens more than **2x faster** than NVIDIA DGX Spark (**273 GB/s**) at a lower street price. Meanwhile, DGX Spark wins decisively if you need **native CUDA, TensorRT-LLM NVFP4, local 70B fine-tuning, or 2-node 256GB ConnectX-7 clustering**.

## 2. The Brutally Honest Cloud Subscription Math

- A single $20/mo subscription costs **$720 over 3 years**.
- Even a $799 Mac mini M4 24GB + electricity takes over 3 years to break even on pure subscription savings alone — while frontier cloud models (${topCloudChat?.name || 'Claude / GPT / Gemini'}) still lead on massive multi-file architecture.
- Local AI hardware shines financially when replacing **$100–$200+/mo API/team bills**, or when **privacy, zero rate limits, and digital independence** are your real requirements.

## Try the Free Interactive Tools (100% Browser-Local, Zero Uploads)

- **PC vs Cloud Cost & Reddit Level Calculator:** ${SITE_URL}/en/roi/
- **3-Second WebGPU Local AI Scanner (${deviceCount}+ Devices):** ${SITE_URL}/en/
- **Weekly Local + Cloud AI Rankings:** ${SITE_URL}/en/rankings/
- **AI Search Trends & Verified Free Courses:** ${SITE_URL}/en/trends/`,
  },
  {
    id: 'hashnode-medium',
    tier: 'syndication',
    region: 'GLOBAL (EN)',
    name: 'Medium & Hashnode (1-Click Canonical Import)',
    cost: '100% Free',
    impact: '★★★★☆ (도메인 권위 DA 90+ 무료 노출)',
    submitUrl: 'https://medium.com/p/import',
    tips: 'Medium Import Story(https://medium.com/p/import)에 아래 URL을 붙여넣으면 원문 SEO 점수를 aispeclab.com으로 유지(rel=canonical)한 채 10초 만에 미디엄에 배포됩니다! Hashnode도 동일하게 Canonical URL 지정 가능.',
    title: `1-Click Canonical Import URLs for Medium & Hashnode`,
    urlToSubmit: `${SITE_URL}/en/guides/rtx-4060-8gb-vs-rtx-3060-12gb-local-ai/`,
    body: `Paste any of these high-intent English guides into Medium Import (https://medium.com/p/import) or Hashnode:

1. RTX 4060 8GB vs RTX 3060 12GB for Local AI:
   ${SITE_URL}/en/guides/rtx-4060-8gb-vs-rtx-3060-12gb-local-ai/

2. MacBook Air M4 16GB vs 24GB Local AI Real-World Review:
   ${SITE_URL}/en/guides/macbook-air-m4-16gb-vs-24gb-local-ai-review/

3. ChatGPT Plus vs Claude Pro vs Gemini vs Gemini Notebook ($20 Review):
   ${SITE_URL}/en/guides/chatgpt-plus-vs-claude-pro-vs-gemini-vs-notebooklm-20-review/

4. English RSS Feed for Auto-Syndication (Dev.to / Flipboard / Feedly):
   ${SITE_URL}/rss-en.xml`,
  },
  {
    id: 'product-hunt',
    tier: 'directory',
    region: 'GLOBAL (EN)',
    name: 'Product Hunt (글로벌 런칭)',
    cost: '100% Free',
    impact: '★★★★★ (글로벌 얼리어답터 + 고품질 백링크)',
    submitUrl: 'https://www.producthunt.com/posts/new',
    tips: '태평양 표준시(PST) 00:01(한국시간 오후 4~5시) 예약 런칭 추천. 썸네일은 public/og-image.png, 갤러리는 홈 스캐너·장비 vs 구독·AI 랭킹·검색 트렌드 캡처 4장을 올리세요.',
    title: `AISpecLab — Check which Local AI fits your PC, Mac or Phone (100% local)`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Tagline (<=60 chars):
100% browser-local AI hardware check & PC vs Cloud calculator

Short Description (<=260 chars):
Scan your GPU, Apple Silicon Mac, DGX Spark, or phone in 3 seconds with zero server upload. See which Local AI models actually run, compare Mac mini/DGX Spark costs vs Cloud AI plans, track weekly rankings, and use HTTP-verified anti-scam download links.

Topics:
Artificial Intelligence, Developer Tools, Privacy, Open Source, Productivity

Maker's First Comment:
Hey Product Hunt! 👋

Buying hardware or downloading 20GB Local AI models only to hit an Out-of-Memory crash (or click a fake malware ad) is frustrating.

I built AISpecLab so anyone — from MacBook/Mac mini beginners to CUDA engineers — can check what actually runs in 3 seconds, 100% inside their own browser:
- 🔒 Zero Server Uploads: WebGPU/WebGL2 probing runs strictly client-side.
- 🧮 Realistic OS Memory Margins: Subtracts OS VRAM overhead (Discrete -1GB, Apple Unified 70%, Mobile 60%) instead of quoting marketing specs.
- ⚖️ PC vs Cloud Cost & Level Guide: Compare Mac mini M4, Mac Studio M5 Max, NVIDIA DGX Spark & RTX PCs against monthly Cloud AI plans with real Reddit r/LocalLLaMA parity notes.
- 🛡️ Anti-Scam Shield: Weekly automated HTTP checks keep all LM Studio, Ollama, and free official course links verified.
- 🌍 Available in 10 languages (${SITE_URL}/en/).

Would love your feedback & hardware requests in the comments!`,
  },
  {
    id: 'alternativeto',
    tier: 'directory',
    region: 'GLOBAL (EN)',
    name: 'AlternativeTo (무료 영구 백링크)',
    cost: '100% Free',
    impact: '★★★★★ (DA 80+ 검색 유입 지속)',
    submitUrl: 'https://alternativeto.net/manage-item/',
    tips: '"Can You Run It", "Hugging Face Space VRAM Calculator", "LM Studio" 관련 도구/대안으로 등록하면 무료 영구 유입이 생깁니다.',
    title: `AISpecLab`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Name: AISpecLab
Website: ${SITE_URL}/en/
License / Cost: Free (Web, Privacy-First, Zero Account)
Category: AI Tools / System Information Utilities / Hardware Benchmarks

Description:
AISpecLab is a 100% browser-local WebGPU hardware compatibility checker and PC-vs-Cloud cost calculator for Local AI models (Qwen, DeepSeek, Llama, EXAONE, FLUX, Whisper). Supports 82+ GPUs, Apple Silicon Macs, NVIDIA DGX Spark, and smartphones across 10 languages with zero server hardware uploads and HTTP-verified official download links.`,
  },
  {
    id: 'saashub-uneed-directories',
    tier: 'directory',
    region: 'GLOBAL (EN)',
    name: 'SaaSHub · Uneed · SimpleLister · TAAFT · Futurepedia (무료 AI 디렉토리 6곳)',
    cost: '100% Free Queue',
    impact: '★★★★☆ (초기 도메인 신뢰도/백링크 확보)',
    submitUrl: 'https://www.saashub.com/services/submit',
    tips: '아래 6개 글로벌 무료 디렉토리에 동일한 설명 복붙으로 15분 안에 한 번에 등록할 수 있습니다 (유료 패스트트랙 결제 불필요, Free 옵션만 선택!).',
    title: `AISpecLab — Free Local AI Hardware Compatibility & PC vs Cloud Calculator`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Free Submission Links (choose Free tier only):
1. SaaSHub:       https://www.saashub.com/services/submit
2. Uneed:         https://www.uneed.best/submit-a-tool
3. SimpleLister:  https://simplelister.com/submit
4. Futurepedia:   https://www.futurepedia.io/submit-tool
5. Toolify:       https://www.toolify.ai/submit
6. BetaList:      https://betalist.com/submit

Standard Copy (copy-paste ready):
- Name: AISpecLab
- URL: ${SITE_URL}/en/
- One-liner: Privacy-first 100% local-browser Local AI hardware checker, Mac mini/DGX Spark vs Cloud calculator, and weekly Local+Cloud AI rankings (10 languages).
- Pricing: 100% Free (No signup required)
- Tags: Local AI, LLM, WebGPU, Hardware Benchmark, Ollama, LM Studio, Mac mini, DGX Spark`,
  },
  {
    id: 'github-awesome-lists',
    tier: 'directory',
    region: 'GLOBAL (EN)',
    name: 'GitHub Awesome Lists (영구 개발자 백링크 PR)',
    cost: '100% Free',
    impact: '★★★★★ (개발자 최상위 레퍼런스 유입)',
    submitUrl: 'https://github.com/search?q=awesome+local+ai+OR+awesome+ollama&type=repositories',
    tips: 'GitHub의 awesome-ollama / awesome-local-ai / awesome-llm 저장소에 정중한 1줄 Pull Request를 보내면 승인 시 평생 무료 고권위 백링크가 유지됩니다.',
    title: `Add AISpecLab (100% client-side Local AI hardware compatibility checker)`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Markdown line for Awesome Lists PR:
- [AISpecLab](${SITE_URL}/en/) - 100% browser-local WebGPU hardware compatibility checker for open-weight Local AI models (82+ GPUs/Macs/DGX Spark/phones), PC-vs-Cloud cost calculator, and HTTP-verified official download links.

PR Description:
Hi! Adding [AISpecLab](${SITE_URL}/en/), a free, zero-telemetry static web tool that checks which Local AI models fit your GPU/Apple Silicon/smartphone directly in the browser using realistic OS memory margins and links exclusively to verified official install pages.`,
  },
  {
    id: 'x-bluesky-threads-en',
    tier: 'social',
    region: 'GLOBAL (EN)',
    name: 'X (Twitter) · Bluesky · Threads (영어 스레드)',
    cost: '100% Free',
    impact: '★★★★☆ (AI 커뮤니티 리포스트 확산)',
    submitUrl: 'https://twitter.com/intent/tweet',
    tips: '링크는 첫 트윗이 아닌 마지막 답글(2~4번째)에 달면 X 알고리즘 도달률이 훨씬 높아집니다. public/og-image.png가 자동으로 멋진 카드로 뜹니다!',
    title: `Global EN 3-Post Thread (Mac mini vs DGX Spark vs Cloud)`,
    urlToSubmit: `${SITE_URL}/en/roi/`,
    body: `[Post 1 — Hook]
Thinking of buying a Mac mini M4 or NVIDIA DGX Spark to "save money" on ChatGPT/Claude?

I ran the actual bandwidth, power, and break-even math across 8 Local AI machines. One number surprises almost everyone 🧵👇

[Post 2 — Surprising Data]
For single-user 70B chat, Mac Studio M5 Max (614 GB/s) outputs tokens 2.2x faster than NVIDIA DGX Spark (273 GB/s) at a lower street price.

DGX Spark wins for native CUDA, 70B fine-tuning & 200B FP4 — NOT casual $20/mo chat replacement.
Meanwhile, Mac mini M4 24GB runs 14B models 24/7 on ~$2/mo electricity.

[Post 3 — Free Tool CTA]
Built a 100% free, zero-upload browser tool to test your exact hardware & compare PC vs Cloud payback + live rankings (${topLocalChat?.name || 'Local'} vs ${topCloudChat?.name || 'Cloud'}):

Calculator: ${SITE_URL}/en/roi/
3-sec WebGPU Scan: ${SITE_URL}/en/`,
  },
  {
    id: 'korea-geeknews-disquiet',
    tier: 'regional',
    region: 'KOREA (KO)',
    name: '한국 — GeekNews (Show GN) · Disquiet (디스콰이엇)',
    cost: '100% Free',
    impact: '★★★★★ (국내 IT·AI 실사용자 유입 1순위)',
    submitUrl: 'https://news.hada.io/write',
    tips: 'GeekNews는 제목 앞에 `Show GN:`을 붙이고 기술적·현실적 구현 포인트(서버 전송 0%, OS 여유 메모리 보정, 4GB WMI 버그 우회, 사기 광고 차단)를 담백하게 적으면 반응이 폭발적입니다. Disquiet(https://disquiet.io/)에도 메이커로그로 동시 게시하세요.',
    title: `Show GN: AISpecLab – 서버 전송 0% 브라우저 WebGPU 로컬 AI 사양 진단 & 맥미니·DGX 스파크 vs 클라우드 비교`,
    urlToSubmit: `${SITE_URL}/ko/`,
    body: `내 PC·맥미니·맥북·스마트폰에서 로컬 AI(EXAONE, Qwen, DeepSeek, FLUX, Whisper 등)가 실제로 돌아가는지, 그리고 맥미니나 NVIDIA DGX 스파크를 사는 게 클라우드 구독보다 이득인지 3초 만에 확인하는 무료 웹 앱을 만들었습니다.

주요 특징:
1. 100% 브라우저 로컬 실행 (서버 전송 0%): Next.js 정적 Export + Cloudflare Pages로 백엔드 없이 WebGPU/WebGL2 진단이 브라우저 안에서만 끝납니다.
2. 현실적인 OS 메모리 여유분 반영: 외장 GPU는 VRAM-1GB, 애플 실리콘은 70%, 스마트폰은 60% 안전 마진과 GPU+RAM 하이브리드 오프로드(+40%)를 적용했습니다.
3. 장비 vs 구독 비교 (${SITE_URL}/ko/roi/): 레딧 r/LocalLLaMA 실사용 평 기반 클라우드 대비 체감 수준 + 기기값·전기료 vs 월 구독료 본전 계산기를 제공합니다.
4. AI 랭킹·검색 트렌드·검증 무료 강의 (${SITE_URL}/ko/trends/): 가짜 악성코드 광고를 피하도록 매주 GitHub Actions로 공식 링크 HTTP 접속을 자동 검증합니다.

피드백이나 추가 원하는 GPU·장비가 있으면 편하게 알려주세요!
- 바로가기: ${SITE_URL}/ko/
- 맥미니·DGX 스파크 vs 클라우드 비교: ${SITE_URL}/ko/roi/`,
  },
  {
    id: 'japan-zenn-qiita',
    tier: 'regional',
    region: 'JAPAN (JA)',
    name: '일본 — Zenn.dev · Qiita · はてなブックマーク',
    cost: '100% Free',
    impact: '★★★★☆ (일본은 Mac·프라이버시 로컬 AI 관심 최상위)',
    submitUrl: 'https://zenn.dev/',
    tips: '일본 개발자 커뮤니티(Zenn / Qiita)는 Mac mini M4 + 프라이버시 + 오프라인 로컬 AI 글이 북마크가 엄청 잘 됩니다. 아래 일본어 초안을 Zenn/Qiita에 올리면 일본어 페이지(/ja/)로 바로 유입됩니다.',
    title: `Mac mini M4・Mac Studio・NVIDIA DGX SparkでローカルAIはどこまで動く？ブラウザ完結の無料診断＆クラウド課金比較ツールを作った`,
    urlToSubmit: `${SITE_URL}/ja/roi/`,
    body: `「自分のPCやMacでどのローカルAI（Qwen・DeepSeek・Llama・FLUX・Whisper）が動くのか」「Mac mini M4やDGX Sparkを買うのと、ChatGPT/Claudeの月額課金はどちらが得か」を**サーバー送信ゼロ・ブラウザ内完結**で診断できる無料Webツール **AISpecLab** を公開しました。

### 主な機能（完全無料・登録不要・日本語対応）
- **3秒WebGPUローカル診断** (${SITE_URL}/ja/)：OS安全メモリ枠（専用VRAM-1GB、Apple Silicon 70%、スマホ60%）を考慮し、実行可能モデルと推定速度（tok/s）を算出。
- **機材 vs クラウド課金比較** (${SITE_URL}/ja/roi/)：Mac mini M4（16GB/24GB/64GB）・Mac Studio M5 Max・NVIDIA DGX Spark・RTX PCの本体価格＋電気代と月額課金の損益分岐点を比較。Reddit実使用レビューに基づくクラウド比の体感水準も掲載。
- **ローカル・クラウドAI最新ランキング＆検索トレンド** (${SITE_URL}/ja/rankings/ · ${SITE_URL}/ja/trends/)：公式リンクのみを毎週HTTP検証して掲載。

日本語RSSフィードも配信しています: ${SITE_URL}/rss-ja.xml`,
  },
  {
    id: 'spanish-community',
    tier: 'regional',
    region: 'SPANISH (ES)',
    name: '스페인어권 — Menéame · Reddit r/programacion · X (ES)',
    cost: '100% Free',
    impact: '★★★★☆ (중남미·스페인 무료 AI/가성비 수요 매우 높음)',
    submitUrl: 'https://www.reddit.com/r/programacion/submit',
    tips: '스페인어권은 가성비 PC/노트북 로컬 AI + 100% 무료 클라우드 조합 관심도가 매우 높습니다.',
    title: `Herramienta gratuita y 100% local en el navegador para saber qué modelos de IA corren en tu PC, Mac o móvil (sin subir datos)`,
    urlToSubmit: `${SITE_URL}/es/`,
    body: `Creé **AISpecLab** (${SITE_URL}/es/), una herramienta web 100% gratuita que detecta tu GPU/Mac/móvil mediante WebGPU directamente en el navegador (cero envío de datos a servidores) y te muestra qué modelos de IA local (Qwen, DeepSeek, Llama, FLUX, Whisper) realmente corren sin saturar la memoria.

También incluye:
- Comparador **PC vs Suscripción Cloud AI** (Mac mini M4, RTX 3060, DGX Spark vs planes mensuales): ${SITE_URL}/es/roi/
- Guía de **Combo Cloud AI 100% gratuito ($0)** para equipos modestos: ${SITE_URL}/es/cloud-ai/
- Enlaces oficiales verificados automáticamente cada semana para evitar anuncios falsos con malware.`,
  },
];

const pack = {
  generatedAt: today,
  siteUrl: SITE_URL,
  stats: {
    devices: deviceCount,
    models: modelCount,
    locales: 10,
    rssFeeds: ['rss.xml', 'rss-en.xml', 'rss-ko.xml', 'rss-ja.xml', 'rss-es.xml'],
    latestNewsSlug: latestIssue?.slug || null,
  },
  channels,
};

fs.writeFileSync(
  path.join(OUT_DIR, 'global-promo-pack.json'),
  JSON.stringify(pack, null, 2) + '\n',
  'utf8',
);

// Also write standalone copy-paste Markdown files for convenience
for (const ch of channels) {
  const md = [
    `# ${ch.name} (${ch.region} · ${ch.cost})`,
    '',
    `- **Submit URL:** ${ch.submitUrl}`,
    `- **Target Landing URL:** ${ch.urlToSubmit}`,
    `- **Impact:** ${ch.impact}`,
    `- **Tip:** ${ch.tips}`,
    '',
    '## Title',
    ch.title,
    '',
    '## Body',
    ch.body,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT_DIR, `${ch.id}.md`), md, 'utf8');
}

console.log(`[promo-kit] Generated ${channels.length} global free promotion packs in promo-kits/global-promo-pack.json (${today})`);
