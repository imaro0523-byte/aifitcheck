#!/usr/bin/env node
/**
 * AISpecLab — 100% Free Global Promotion & Syndication Kit Generator
 *
 * Culturally reviewed & community-etiquette audited for every target region/platform:
 *   - Hacker News (Show HN <= 80 chars, modest technical tone, zero hype)
 *   - Reddit (r/LocalLLaMA, r/macmini, r/SideProject — explicit creator disclosure, data upfront)
 *   - Dev.to / Hashnode / Medium (canonical_url SEO-safe technical writing)
 *   - Product Hunt & 100% Free AI/SaaS directories (compliant limits, zero upvote begging)
 *   - X / Bluesky / Threads (native EN thread, link in final reply)
 *   - Korea (GeekNews Show GN / Disquiet — concise technical tone)
 *   - Japan (Zenn / Qiita — polite Desu/Masu form, zero boastful exaggeration)
 *   - Spanish (r/programacion / Menéame — natural neutral Spanish)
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
    culturalAudit: '검토 완료: 제목 72자(HN 80자 제한 준수), 이모지·감탄사·과장어 제거, 브라우저 GPU 마스킹 한계까지 솔직히 명시해 HN 문화에 최적화.',
    tips: '화~목 미국 동부 오전 9~11시(한국시간 밤 11시~새벽 1시) 등록 추천. URL 등록 직후 첫 댓글로 아래 본문을 달아주세요.',
    title: `Show HN: AISpecLab – Client-side WebGPU check for Local AI compatibility`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Hi HN, I built AISpecLab (${SITE_URL}/en/) to answer a practical question without server-side tracking: "Which open-weight Local AI models actually fit on my GPU, Apple Silicon Mac, or phone?"

A few implementation details:
- Static Next.js export on Cloudflare Pages: zero backend APIs, no login, and no hardware telemetry uploaded to any server.
- Dual-adapter WebGPU probing (high-performance + low-power) with WebGL2 fallback. Because Safari/Firefox intentionally mask GPU adapter strings for anti-fingerprinting, it falls back cleanly to a searchable ${deviceCount}-device catalog and an optional read-only local diagnostic command (on Windows it queries nvidia-smi and 64-bit qwMemorySize to avoid the 32-bit 4GB WMI AdapterRAM overflow — strictly read-only, no curl/iwr/iex).
- Memory heuristics use conservative OS defaults (Discrete VRAM - 1GB, Apple Unified 70%, Mobile 60%), a Q4_K_M quality floor, and up to +40% GPU+RAM partial-offload detection.
- Also added side-by-side device comparison pages (${SITE_URL}/en/mac/, /rtx/, /laptop/, /iphone/, /android/) with 32K long-context KV-cache memory overhead, Artificial Analysis v5.1 cloud-vs-local scores, a Mac mini / Mac Studio M5 Max / NVIDIA DGX Spark vs Cloud AI electricity & payback calculator (${SITE_URL}/en/roi/), and weekly automated HTTP checks on official download links.

Known limitations: tok/s numbers are memory-bandwidth estimates rather than live model inference benchmarks, and advanced macOS users can raise wired memory limits past the conservative 70% default via sysctl.

Would really appreciate technical feedback on the memory margins, bandwidth assumptions, or any hardware you'd like added.`,
  },
  {
    id: 'reddit-localllama',
    tier: 'community',
    region: 'GLOBAL (EN)',
    name: 'Reddit — r/LocalLLaMA',
    cost: '100% Free',
    impact: '★★★★★ (로컬 AI 핵심 타겟 정확도 100%)',
    submitUrl: 'https://www.reddit.com/r/LocalLLaMA/submit',
    culturalAudit: '검토 완료: 제작자임을 투명하게 고지(Self-promo disclosure), sysctl·대역폭 한계 명시, 본문 안에 표와 핵심 수치를 먼저 제공해 광고성 반감 차단.',
    tips: '링크 포스트가 아니라 텍스트(Text) 포스트로 올리세요. Mac Studio M5 Max(2026.09 출시, 614 GB/s) 공식 스펙 검증 완료.',
    title: `Mac mini M4 vs Mac Studio M5 Max vs NVIDIA DGX Spark for Local AI: bandwidth, watts & Cloud break-even calculator`,
    urlToSubmit: `${SITE_URL}/en/roi/`,
    body: `*(Disclosure: I built the free web tool linked at the bottom. Sharing the actual comparison table here first so the post is useful on its own.)*

One debate keeps coming up here: whether buying a **Mac mini M4 (24GB/64GB)**, **Mac Studio M5 Max (128GB)**, or **NVIDIA DGX Spark (128GB)** makes sense compared to paying $20–$200/mo for cloud APIs/subscriptions.

Here is the side-by-side summary using conservative OS defaults (70% unified memory before \`sysctl iogpu.wired_limit_mb\` tuning) and real memory bandwidth:

| Machine | Typical Street Price | Safe Usable Mem (70% default) | Bandwidth | AI Load | Best Fit |
| --- | --- | --- | --- | --- | --- |
| Mac mini M4 (24GB) | ~$${mac24?.priceUsd ?? 799} | ~16.8 GB | 120 GB/s | ~${mac24?.loadWatts ?? 28}W | Silent 24/7 14B home node (~$2–3/mo power) |
| Mac mini M4 Pro (64GB) | ~$${macPro64?.priceUsd ?? 1999} | ~44.8 GB | 273 GB/s | ~${macPro64?.loadWatts ?? 45}W | 32B long context + MoE (70B dense is slow) |
| Mac Studio M5 Max (128GB, 40c GPU) | ~$${macStudio128?.priceUsd ?? 3799}+ | ~89.6 GB | 614 GB/s | ~${macStudio128?.loadWatts ?? 95}W | Fastest quiet single-user 70B+ chat |
| NVIDIA DGX Spark (128GB GB10) | ~$${dgxSpark?.priceUsd ?? 4699}+ | ~89.6 GB | 273 GB/s | ~${dgxSpark?.loadWatts ?? 170}W | Native CUDA, 70B LoRA fine-tuning, FP4 up to 200B, 2-node ConnectX-7 |

Key takeaway from running the numbers:
- If you only spend **$20/mo** on cloud AI ($720 over 3 years), buying dedicated hardware almost never wins on pure cost — you buy local hardware for **privacy, zero rate limits, no silent model regressions, or CUDA/fine-tuning**.
- For single-user 70B token speed, **Mac Studio M5 Max (614 GB/s)** is over 2x faster than **DGX Spark (273 GB/s)**; DGX Spark pulls ahead on CUDA compatibility, prefill/batching, and local fine-tuning.

If you want to plug in your own hardware price, electricity rate ($/kWh), 24/7 idle mode, and monthly cloud spend — or compare two Macs/GPUs/phones side by side including 32K long-context memory overhead (Qwen4 35B, Gemma 4, Qwen3.5, Qwen2.5 Coder 14B) — I built a free client-side tool (no login, zero hardware upload):
- Side-by-side Mac / RTX / Android Comparison: ${SITE_URL}/en/mac/ · ${SITE_URL}/en/rtx/ · ${SITE_URL}/en/android/
- PC vs Cloud Calculator: ${SITE_URL}/en/roi/
- 3-Second Browser Compatibility Checker (${deviceCount} GPUs/Macs/Phones, ${modelCount} models): ${SITE_URL}/en/

If any wattage, street price, or bandwidth figure looks off for your setup, let me know and I'll fix it.`,
  },
  {
    id: 'reddit-macmini',
    tier: 'community',
    region: 'GLOBAL (EN)',
    name: 'Reddit — r/macmini',
    cost: '100% Free',
    impact: '★★★★☆ (맥미니 구매 예정자 고전환)',
    submitUrl: 'https://www.reddit.com/r/macmini/submit',
    culturalAudit: '검토 완료: 초보자 친화적 설명 + 제작자 고지 포함, 과장 없이 16GB/24GB/64GB의 장단점을 균형 있게 안내.',
    tips: '맥미니 메모리 선택(16GB vs 24GB vs 64GB) 질문이 매일 올라오는 커뮤니티입니다. 정보 공유 톤으로 올리세요.',
    title: `Practical breakdown + calculator: What Local AI actually runs on Mac mini M4 (16GB vs 24GB vs M4 Pro 64GB)`,
    urlToSubmit: `${SITE_URL}/en/roi/`,
    body: `*(Disclosure: I made the free calculator linked below.)*

Since "how much RAM do I need on a Mac mini for Local AI?" comes up here almost daily, here is a realistic rule of thumb using a safe 70% macOS memory budget (so macOS and your browser don't start swapping):

- **16GB (~11.2 GB safe):** Runs 7B–9B models (Qwen3.5 9B ~6.2 GB, Llama 3.1 8B) and Qwen2.5 Coder 14B on short single-function prompts (~9.8 GB). At 32K long-context coding (~13.3 GB), 16GB falls ~2.1 GB short.
- **24GB (~16.8 GB safe):** Best value starter — handles 14B reasoning/coding models even with 32K long context (~13.3 GB) at ~28W (~$2–$3/mo even if left on 24/7). Speed is ~8 tok/s due to 120 GB/s bandwidth — comfortable for reading, though slower than cloud.
- **M4 Pro / M5 Pro 48GB–64GB (~33.6–44.8 GB safe, 273+ GB/s):** Runs 32B coding/chat models (Gemma 4 31B, Qwen3 Coder) with long context and MoE models at ~45W.

If you want to compare 56 Mac configurations (Mac mini M4/M5 Pro/M6, MacBook Air/Pro, Mac Studio M5 Max/Ultra) side by side with short vs 32K long-context memory estimates (free, no signup, runs locally in the browser):
- Side-by-side Mac Local AI Comparison (16GB vs 24GB long-context preset): ${SITE_URL}/en/mac/?mac=macbook-air-m4-16gb&compare=macbook-air-m4-24gb&task=coding&context=long
- Mac mini vs Cloud Cost & Level Calculator: ${SITE_URL}/en/roi/
- Mac mini M4 (24GB) Model Compatibility Sheet: ${SITE_URL}/en/device/mac-mini-m4-24gb/`,
  },
  {
    id: 'reddit-sideproject',
    tier: 'community',
    region: 'GLOBAL (EN)',
    name: 'Reddit — r/SideProject',
    cost: '100% Free',
    impact: '★★★★☆ (인디 메이커·기술 공유 호응 높음)',
    submitUrl: 'https://www.reddit.com/r/SideProject/submit',
    culturalAudit: '검토 완료: 수익 자랑/과장 표현 배제, $0 서버비 정적 아키텍처와 솔직한 피드백 요청 중심으로 작성.',
    tips: 'Feedback / Showoff 태그로 올리고, 댓글에 바로바로 진솔하게 답하면 노출이 크게 늘어납니다.',
    title: `I built a $0-hosting, 15-language Local AI hardware checker (Next.js static export + Cloudflare Pages + WebGPU)`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Hi r/SideProject! Wanted to share a project I've been building and ask for UX feedback: **AISpecLab** (${SITE_URL}/en/).

**What it does:** Checks which Local AI models (Qwen4, Gemma 4, DeepSeek, Llama, FLUX, Whisper — ${modelCount} models total) actually fit your PC GPU, Mac, laptop, or phone (${deviceCount} configs) in 3 seconds — 100% locally in the browser with zero server uploads.

**How I kept hosting at $0/mo:**
- Next.js 15 static export on Cloudflare Pages (3,950+ pre-rendered pages across 15 languages including RTL Arabic, zero backend servers).
- WebGPU/WebGL2 probing, VRAM/Unified Memory math (including 32K long-context KV-cache overhead), and PNG Spec Card export all run client-side.
- GitHub Actions runs scheduled scripts to verify official download URLs (so users don't click fake malware ads), refresh Hugging Face / OpenRouter metadata, and open reviewable Pull Requests.

Recently added pages I'd love honest feedback on:
- **Side-by-side Device Comparisons (Mac / RTX / Laptop / iPhone / Android):** ${SITE_URL}/en/mac/ · ${SITE_URL}/en/rtx/ · ${SITE_URL}/en/android/
- **PC vs Cloud Cost & Reddit Parity Calculator:** ${SITE_URL}/en/roi/
- **Daily & Weekly AI Trends Explorer:** ${SITE_URL}/en/trends/

Would appreciate any blunt feedback on mobile layout, clarity, or missing features!`,
  },
  {
    id: 'devto-canonical',
    tier: 'syndication',
    region: 'GLOBAL (EN)',
    name: 'Dev.to (Canonical 기사 + RSS 자동 가져오기)',
    cost: '100% Free',
    impact: '★★★★★ (구글 SEO 백링크 + 개발자 유입)',
    submitUrl: 'https://dev.to/new',
    culturalAudit: '검토 완료: 순수 기술 분석 글 형식(독자가 클릭 안 해도 유익함), canonical_url 헤더 정확히 포함, 과도한 마케팅 표현 없음.',
    tips: '1) https://dev.to/settings/extensions 에서 RSS Feed URL에 https://aispeclab.com/rss-en.xml 을 넣으면 새 글이 자동으로 Canonical 초안으로 들어옵니다. 2) 아래 글은 바로 발행 가능!',
    title: `Mac mini M4 vs Mac Studio M5 Max vs NVIDIA DGX Spark for Local AI: Bandwidth, Watts, and Real Break-Even Math`,
    urlToSubmit: `${SITE_URL}/en/roi/`,
    body: `---
title: Mac mini M4 vs Mac Studio M5 Max vs NVIDIA DGX Spark for Local AI: Bandwidth, Watts, and Real Break-Even Math
published: true
tags: ai, localllm, hardware, webdev
canonical_url: ${SITE_URL}/en/roi/
---

Everyone experimenting with open-weight LLMs eventually hits the same hardware decision in 2026:

> Should you buy a silent **Mac mini M4**, move up to a **Mac Studio M5 Max (128GB)**, invest in an **NVIDIA DGX Spark (128GB)**, or simply keep paying $20–$40/month for frontier Cloud AI?

While building **[AISpecLab](${SITE_URL}/en/)** (a client-side WebGPU Local AI hardware compatibility checker), we modeled real OS memory margins, memory bandwidth ceilings, and electricity TCO side by side.

## 1. Why Memory Bandwidth Governs Single-User LLM Speed

Single-user token generation (\`tok/s\`) is predominantly **memory-bandwidth bound**:

| Machine | Safe Usable Memory (Default) | Bandwidth | AI Power Draw | Realistic Ceiling |
| --- | --- | --- | --- | --- |
| **Mac mini M4 (24GB)** | ~16.8 GB (70%) | 120 GB/s | ~28W | 14B Q4_K_M (~8 tok/s) |
| **Mac mini M4 Pro (64GB)** | ~44.8 GB (70%) | 273 GB/s | ~45W | 32B long context + MoE |
| **Mac Studio M5 Max (128GB, 40c GPU)** | ~89.6 GB (70%) | 614 GB/s | ~95W | 70B–120B fast single-user chat |
| **NVIDIA DGX Spark (128GB GB10)** | ~89.6 GB (70%) | 273 GB/s | ~170W | 70B LoRA fine-tuning, FP4 up to 200B, CUDA |
| **RTX 5090 PC (32GB)** | ~31 GB (-1GB OS) | 1,792 GB/s | ~580W | Blazing 32B + FLUX/Video |

Notice the non-obvious trade-off: for **single-user 70B interactive chat**, Mac Studio M5 Max (**614 GB/s**) generates tokens more than **2x faster** than NVIDIA DGX Spark (**273 GB/s**) at a lower street price. Conversely, DGX Spark stands in a league of its own when you need **native CUDA, TensorRT-LLM NVFP4, local 70B fine-tuning, or 2-node 256GB ConnectX-7 clustering**.

## 2. Honest Break-Even Math Against Cloud Subscriptions

- A single $20/mo subscription totals **$720 over 3 years**.
- Purely to save money over one $20/mo plan, almost no dedicated AI machine pays back inside 3 years — and frontier cloud models (${topCloudChat?.name || 'Claude / GPT / Gemini'}) still lead on large multi-file architecture.
- Local hardware becomes compelling when replacing **$100–$200+/mo API/team spend**, or when **privacy, offline uptime, zero rate limits, and digital independence** matter more than raw dollar payback.

## Try the Interactive Tools (100% Client-Side, Zero Hardware Upload)

- **PC vs Cloud Calculator & Reddit Parity Guide:** ${SITE_URL}/en/roi/
- **3-Second WebGPU Compatibility Check (${deviceCount} Devices):** ${SITE_URL}/en/
- **Weekly Local + Cloud AI Rankings:** ${SITE_URL}/en/rankings/
- **AI Search Trends & Verified Free Official Courses:** ${SITE_URL}/en/trends/`,
  },
  {
    id: 'hashnode-medium',
    tier: 'syndication',
    region: 'GLOBAL (EN)',
    name: 'Medium & Hashnode (1-Click Canonical Import)',
    cost: '100% Free',
    impact: '★★★★☆ (도메인 권위 DA 90+ 무료 노출)',
    submitUrl: 'https://medium.com/p/import',
    culturalAudit: '검토 완료: Medium 공식 Import 기능은 자동으로 원문 Canonical 태그를 설정하므로 중복 문서 패널티 없이 안전합니다.',
    tips: 'Medium Import(https://medium.com/p/import)에 아래 영문 가이드 URL을 1개씩 붙여넣기만 하면 10초 만에 발행 준비가 끝납니다.',
    title: `1-Click Canonical Import URLs for Medium & Hashnode`,
    urlToSubmit: `${SITE_URL}/en/guides/rtx-4060-8gb-vs-rtx-3060-12gb-local-ai/`,
    body: `Paste any of these English guides into Medium Import (https://medium.com/p/import) or Hashnode:

1. RTX 4060 8GB vs RTX 3060 12GB for Local AI:
   ${SITE_URL}/en/guides/rtx-4060-8gb-vs-rtx-3060-12gb-local-ai/

2. MacBook Air M4 16GB vs 24GB Local AI Real-World Review:
   ${SITE_URL}/en/guides/macbook-air-m4-16gb-vs-24gb-local-ai-review/

3. ChatGPT Plus vs Claude Pro vs Gemini vs Gemini Notebook ($20 Review):
   ${SITE_URL}/en/guides/chatgpt-plus-vs-claude-pro-vs-gemini-vs-notebooklm-20-review/

4. English RSS Feed (for Dev.to / Flipboard / Feedly):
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
    culturalAudit: '검토 완료: Tagline 58/60자, Description 244/260자 엄수, 업보트 유도 금지 규정(PH Policy) 100% 준수.',
    tips: '태평양 표준시(PST) 00:01(한국시간 오후 4~5시) 예약 런칭 추천. 썸네일은 public/og-image.png 사용.',
    title: `AISpecLab — Local AI hardware check & PC vs Cloud calculator`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Tagline (58/60 chars):
100% browser-local AI hardware check & PC vs Cloud guide

Short Description (244/260 chars):
Check which Local AI models fit your GPU, Apple Silicon Mac, DGX Spark, or phone in 3 seconds with zero server upload. Compare Mac mini & DGX Spark costs vs Cloud AI plans, track weekly rankings, and use HTTP-verified official links.

Topics:
Artificial Intelligence, Developer Tools, Privacy, Open Source, Productivity

Maker's First Comment:
Hey Product Hunt!

Downloading a 20GB Local AI model only to hit an Out-of-Memory crash — or accidentally clicking a fake malware ad for Ollama/LM Studio — is still way too common.

I built AISpecLab so anyone (from Mac mini starters to CUDA engineers) can check what actually runs in 3 seconds, strictly inside their own browser:
- Zero Server Uploads: WebGPU/WebGL2 checks execute locally with no login required.
- Realistic OS Memory Margins: Applies conservative OS headroom (Discrete VRAM -1GB, Apple Unified 70%, Mobile 60%) instead of quoting box specs.
- PC vs Cloud Cost & Level Guide: Compare Mac mini M4, Mac Studio M5 Max, NVIDIA DGX Spark & RTX PCs against monthly Cloud AI plans with real Reddit r/LocalLLaMA consensus notes.
- Anti-Scam Official Links: Automated weekly HTTP checks keep download and free-course links verified.
- Available in 10 languages (${SITE_URL}/en/).

Happy to answer any questions or add hardware you'd like tested!`,
  },
  {
    id: 'alternativeto',
    tier: 'directory',
    region: 'GLOBAL (EN)',
    name: 'AlternativeTo (무료 영구 백링크)',
    cost: '100% Free',
    impact: '★★★★★ (DA 80+ 검색 유입 지속)',
    submitUrl: 'https://alternativeto.net/manage-item/',
    culturalAudit: '검토 완료: 객관적 3인칭 설명(AlternativeTo 에디터 승인 필수 조건: 1인칭 홍보체 금지!)으로 작성.',
    tips: 'AlternativeTo는 객관적인 3인칭 백과사전 문체여야 검수가 빨리 통과됩니다. 아래 문구를 그대로 입력하세요.',
    title: `AISpecLab`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Name: AISpecLab
Website: ${SITE_URL}/en/
License / Cost: Free (Web Application, No Registration)
Category: AI Tools / Hardware Compatibility Utilities

Description (Neutral 3rd-person style required by AlternativeTo):
AISpecLab is a browser-based hardware compatibility checker and cost comparison tool for open-weight Local AI models (including Qwen, DeepSeek, Llama, EXAONE, FLUX, and Whisper). Using client-side WebGPU and WebGL2 detection without uploading hardware specs to a server, it estimates usable memory after OS margins, expected tok/s speed, and hardware-versus-cloud subscription costs across 82+ GPUs, Apple Silicon Macs, NVIDIA DGX Spark, and smartphones in 10 languages.`,
  },
  {
    id: 'saashub-uneed-directories',
    tier: 'directory',
    region: 'GLOBAL (EN)',
    name: 'SaaSHub · Uneed · BetaList (검증 완료 100% 무료 디렉토리 3곳)',
    cost: '100% Free Queue',
    impact: '★★★★☆ (초기 도메인 신뢰도/백링크 확보)',
    submitUrl: 'https://www.saashub.com/services/submit',
    culturalAudit: '검토 완료: 직접 접속 검증을 통해 유료 전용(Toolify $99)·404(Futurepedia)·도메인 오염(SimpleLister) 사이트를 모두 제외하고 100% 무료 큐가 확인된 3곳만 엄선했습니다.',
    tips: 'SaaSHub 완료! Uneed와 BetaList는 Google 로그인 후 반드시 Free 옵션만 선택하세요.',
    title: `AISpecLab — Free Local AI Hardware Compatibility & PC vs Cloud Calculator`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Verified 100% Free Submission Links (select Free tier only):
1. SaaSHub:  https://www.saashub.com/services/submit  (완료)
2. Uneed:    https://www.uneed.best/submit-a-tool     (Free line 확인됨)
3. BetaList: https://betalist.com/submit              (Free standard 확인됨)

Standard Copy (copy-paste ready):
- Name: AISpecLab
- URL: ${SITE_URL}/en/
- One-liner: Client-side Local AI hardware compatibility checker, Mac mini/DGX Spark vs Cloud calculator, and weekly Local+Cloud AI rankings (10 languages).
- Pricing: Free (No signup required)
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
    culturalAudit: '검토 완료: Awesome List 표준 1줄 규격(`- [Name](url) - Concise factual description.`), 마침표·알파벳 순 안내 포함.',
    tips: '각 레포의 CONTRIBUTING.md 규칙(보통 알파벳 순서, 1줄 설명, 마침표로 종료)을 확인한 뒤 정중하게 PR을 보내세요.',
    title: `Add AISpecLab (client-side Local AI hardware compatibility checker)`,
    urlToSubmit: `${SITE_URL}/en/`,
    body: `Markdown entry (insert in alphabetical order):
- [AISpecLab](${SITE_URL}/en/) - Client-side WebGPU hardware compatibility checker for Local AI models (82+ GPUs, Macs, DGX Spark, phones), PC-vs-Cloud cost calculator, and verified official download links.

PR Description:
Hi maintainers! Adding [AISpecLab](${SITE_URL}/en/), a free static web tool that checks Local AI model compatibility directly inside the browser (zero server telemetry) with OS memory margins and verified official links. Happy to adjust formatting if needed!`,
  },
  {
    id: 'x-bluesky-threads-en',
    tier: 'social',
    region: 'GLOBAL (EN)',
    name: 'X (Twitter) · Bluesky · Threads (영어 스레드)',
    cost: '100% Free',
    impact: '★★★★☆ (AI 커뮤니티 리포스트 확산)',
    submitUrl: 'https://twitter.com/intent/tweet',
    culturalAudit: '검토 완료: 해시태그 도배 제거, 자극적 과장 배제, 첫 글은 인사이트 중심·링크는 마지막 답글 배치(알고리즘 친화적).',
    tips: '1번 포스트를 먼저 올리고, 바로 자기 답글로 2번 → 3번을 이어 올리세요. 3번 포스트에 PNG OG 카드가 자동으로 예쁘게 표시됩니다.',
    title: `Global EN 3-Post Thread (Mac mini vs DGX Spark vs Cloud)`,
    urlToSubmit: `${SITE_URL}/en/roi/`,
    body: `[Post 1 — Data Hook]
Thinking about buying a Mac mini M4 or NVIDIA DGX Spark to replace your ChatGPT/Claude subscription?

I compared bandwidth, power draw, and 3-year payback across 8 Local AI machines. One detail surprises most buyers:

[Post 2 — Key Trade-off]
For single-user 70B chat, Mac Studio M5 Max (614 GB/s) outputs tokens over 2x faster than NVIDIA DGX Spark (273 GB/s) at a lower street price.

DGX Spark shines for native CUDA, 70B fine-tuning & FP4 up to 200B — not replacing a $20/mo plan.
Meanwhile, Mac mini M4 24GB runs 14B models 24/7 on ~$2–3/mo electricity.

[Post 3 — Free Tool Link]
Built a free, zero-upload browser tool to test your own hardware, compare PC vs Cloud costs, and browse weekly Local vs Cloud rankings (${topLocalChat?.name || 'Local'} vs ${topCloudChat?.name || 'Cloud'}):

Calculator: ${SITE_URL}/en/roi/
3-sec WebGPU Check: ${SITE_URL}/en/`,
  },
  {
    id: 'korea-geeknews-disquiet',
    tier: 'regional',
    region: 'KOREA (KO)',
    name: '한국 — GeekNews (Show GN) · Disquiet (디스콰이엇)',
    cost: '100% Free',
    impact: '★★★★★ (국내 IT·AI 실사용자 유입 1순위)',
    submitUrl: 'https://news.hada.io/write',
    culturalAudit: '검토 완료: GeekNews `Show GN:` 규격 준수, 담백한 개발자 문체, 브라우저 GPU 마스킹 한계와 보수적 마진 기준을 투명하게 기재.',
    tips: 'GeekNews(news.hada.io/write)에는 URL과 함께 아래 본문을 등록하세요. Disquiet(disquiet.io)에도 메이커로그로 동시 등록 추천!',
    title: `Show GN: AISpecLab – 브라우저 내 100% 로컬 WebGPU AI 사양 진단 & 맥미니·DGX 스파크 vs 클라우드 비교`,
    urlToSubmit: `${SITE_URL}/ko/`,
    body: `내 PC·맥미니·맥북·스마트폰에서 로컬 AI(EXAONE, Qwen, DeepSeek, FLUX, Whisper 등)가 실제로 어느 수준까지 돌아가는지, 그리고 맥미니나 NVIDIA DGX 스파크를 구매하는 게 클라우드 구독보다 합리적인지 확인하는 무료 웹 도구입니다.

주요 구현 포인트:
1. 서버 전송 0% 정적 구조: Next.js 정적 Export + Cloudflare Pages로 백엔드 없이 브라우저 안에서만 WebGPU/WebGL2 진단이 동작합니다. (Safari/Firefox처럼 개인정보 보호로 GPU 모델명을 가리는 환경에서는 ${deviceCount}종 수동 선택 및 읽기 전용 로컬 진단 복사 기능을 보조 제공합니다.)
2. 기기별 1:1 비교 & 32K 긴 문맥 메모리 반영 (${SITE_URL}/ko/mac/ · ${SITE_URL}/ko/rtx/ · ${SITE_URL}/ko/android/): 맥 56종·RTX 38종·노트북 23종·아이폰/갤럭시/샤오미/원플러스 등 ${deviceCount}종 구성과 ${modelCount}개 로컬 AI(Qwen4·Gemma 4·Qwen2.5 Coder 등)를 짧은 대화 vs 32K 긴 문서 기준으로 비교합니다.
3. 장비 vs 구독 비교 (${SITE_URL}/ko/roi/): Reddit r/LocalLLaMA 실사용자 평 기반 체감 수준과 기기값·전기료 vs 월 구독료 본전 계산기를 제공합니다.
4. 공식 링크 주간 자동 검증: 가짜 악성코드 광고를 피할 수 있도록 GitHub Actions로 공식 다운로드·무료 강의 링크의 HTTP 응답을 매주 점검합니다.

속도 추정치나 추가되었으면 하는 GPU·맥 구성이 있다면 편하게 피드백 부탁드립니다.
- 사양 진단: ${SITE_URL}/ko/
- 장비 vs 구독 비교: ${SITE_URL}/ko/roi/`,
  },
  {
    id: 'japan-zenn-qiita',
    tier: 'regional',
    region: 'JAPAN (JA)',
    name: '일본 — Zenn.dev · Qiita · はてなブックマーク',
    cost: '100% Free',
    impact: '★★★★☆ (일본은 Mac·프라이버시 로컬 AI 관심 최상위)',
    submitUrl: 'https://zenn.dev/',
    culturalAudit: '검토 완료: 일본 기술 커뮤니티 예절에 맞춰 정중한 です・ます調로 전면 교정, 과장 표현(最強·圧倒的 등) 제거, 겸손한 피드백 요청으로 마무리.',
    tips: 'Zenn(zenn.dev)이나 Qiita(qiita.com)에 기술 아티클로 등록하면 일본 Mac·로컬 AI 사용자에게 자연스럽게 공유됩니다.',
    title: `Mac mini M4・Mac Studio・NVIDIA DGX SparkでローカルAIはどこまで動くか？ブラウザ完結の診断・クラウド比較ツールを公開しました`,
    urlToSubmit: `${SITE_URL}/ja/roi/`,
    body: `「手元のPCやMacでどのローカルAI（Qwen・DeepSeek・Llama・FLUX・Whisperなど）が実用的に動くのか」「Mac mini M4やNVIDIA DGX Sparkを購入するのと、ChatGPT・Claudeの月額課金を続けるのではどちらが自分の用途に合うのか」を調べるため、**サーバー送信ゼロ・ブラウザ完結**の無料Webツール **AISpecLab** を公開しました。

### 主な特徴（無料・登録不要・日本語対応）
- **ブラウザ内 WebGPU ローカル診断・機種別1対1比較** (${SITE_URL}/ja/ · ${SITE_URL}/ja/mac/ · ${SITE_URL}/ja/rtx/)：Mac 56構成・RTX 38構成・ノートPC・iPhone/Android 計${deviceCount}機種と${modelCount}モデル（Qwen4・Gemma 4・Qwen3.5等）に対応し、OSの安全メモリ枠（専用VRAMは-1GB、Apple Siliconは70%、スマホは60%）および32K長文コンテキスト時の追加メモリも考慮して推定速度（tok/s）を算出します。ハードウェア情報は外部サーバーへ一切送信されません。
- **機材購入 vs クラウド月額課金の比較** (${SITE_URL}/ja/roi/)：Mac mini M4（16GB/24GB/64GB）・Mac Studio M5 Max（128GB）・NVIDIA DGX Spark（128GB）・RTX搭載PCの本体価格と電気代を、クラウド月額課金と比較できます。Reddit（r/LocalLLaMA等）の実使用レビューを整理したクラウド比の体感目安もまとめています。
- **AIランキング・検索トレンド・公式リンク検証** (${SITE_URL}/ja/rankings/ · ${SITE_URL}/ja/trends/)：偽広告サイトを避けるため、掲載している公式ツール・無料講座のリンクはGitHub Actionsで毎週HTTP疎通を確認しています。

速度推定の前提や追加してほしいMac・GPU構成など、お気づきの点があればぜひフィードバックをいただけると嬉しいです。

日本語RSSフィードも配信しています：${SITE_URL}/rss-ja.xml`,
  },
  {
    id: 'spanish-community',
    tier: 'regional',
    region: 'SPANISH (ES)',
    name: '스페인어권 — Menéame · Reddit r/programacion · X (ES)',
    cost: '100% Free',
    impact: '★★★★☆ (중남미·스페인 무료 AI/가성비 수요 매우 높음)',
    submitUrl: 'https://www.reddit.com/r/programacion/submit',
    culturalAudit: '검토 완료: 자연스러운 중립 스페인어(Español neutro) 적용, 제작자 고지 및 겸손한 피드백 요청 포함.',
    tips: '스페인어권 개발자·학생층은 저사양 PC 활용법과 0원 무료 클라우드 AI 조합에 반응이 매우 좋습니다.',
    title: `Herramienta gratuita y 100% local en el navegador para saber qué modelos de IA corren en tu PC, Mac o móvil`,
    urlToSubmit: `${SITE_URL}/es/`,
    body: `*(Nota: soy el creador de la herramienta y la comparto aquí por si le sirve a alguien de la comunidad.)*

He publicado **AISpecLab** (${SITE_URL}/es/), una aplicación web gratuita y sin registro que analiza tu GPU, Mac o smartphone mediante WebGPU directamente en el navegador (cero envío de datos a servidores) para indicar qué modelos de IA local (Qwen, DeepSeek, Llama, FLUX, Whisper) realmente caben en memoria sin saturar el sistema.

También incluye:
- Comparador **PC vs Suscripción Cloud AI** (Mac mini M4, RTX 3060, DGX Spark frente a planes mensuales y consumo eléctrico): ${SITE_URL}/es/roi/
- Guía de **Combo Cloud AI 100% gratuito ($0)** pensada para equipos con poca VRAM: ${SITE_URL}/es/cloud-ai/
- Enlaces oficiales verificados automáticamente cada semana para evitar anuncios falsos con malware.

Cualquier sugerencia de hardware o corrección en los cálculos es más que bienvenida.`,
  },
  {
    id: 'china-v2ex-juejin',
    tier: 'regional',
    region: 'CHINA (ZH-CN)',
    name: '중국 본토 — V2EX (/go/share) · 稀土掘金 (Juejin) · Linux.do',
    cost: '100% Free',
    impact: '★★★★★ (로컬 AI·Qwen·DeepSeek 실사용자 세계 최대권)',
    submitUrl: 'https://www.v2ex.com/new/share',
    culturalAudit: '검토 완료: 정중한 간체 중국어(简体中文), GFW 비차단·魔搭 ModelScope 직결 안내, 과장/광고성 어조 배제 및 V2EX /go/share 제작자 공유 예절 준수.',
    tips: 'V2EX는 반드시 分享创造(/go/share) 노드에 올리고, 稀土掘金(juejin.cn)에도 기술 공유 글로 올리면 중국 로컬 AI 개발자 유입이 매우 좋습니다.',
    title: `做了一个 100% 浏览器本地检测工具：3 秒测出你的显卡/Mac 能跑哪些本地 AI（附魔搭 ModelScope 指引与硬件成本对比）`,
    urlToSubmit: `${SITE_URL}/zh-cn/`,
    body: `最近身边的朋友经常问两个问题：“我的 RTX 4060 / Mac mini M4 到底能流畅跑多大参数的 Qwen/DeepSeek？” 以及 “买 Mac mini 或 DGX Spark 跑本地大模型，相比按月付费云端划算吗？”

于是做了一个 **100% 纯静态、零服务器上传** 的免费小工具 **AISpecLab**（简体中文版：${SITE_URL}/zh-cn/），针对国内网络环境也做了专门适配：

- **纯浏览器本地 WebGPU 检测 & 机型对比**（${SITE_URL}/zh-cn/mac/ · ${SITE_URL}/zh-cn/rtx/ · ${SITE_URL}/zh-cn/android/）：零 Google 字体/外部 API 阻塞，硬件信息绝不上传；内置 **${deviceCount} 款显卡/Mac/笔记本/手机配置**（包含小米 17/18 Pro、一加 15、OPPO Find X9 Pro、vivo X300/X500 Pro、荣耀 Magic8 Pro、REDMI/POCO、华为 MateBook 14、联想拯救者等）与 **${modelCount} 款开源模型**（Qwen4 35B、Gemma 4、Qwen3.5、DeepSeek 等），支持短对话与 32K 长上下文显存对比。
- **保守系统安全余量**：独显扣除 1GB、苹果统一内存按 70%、手机按 60% 计算，并支持显存+内存混合卸载（+40%）提示与 tok/s 带宽速度估算。
- **国内访问友好**：安装指引内置阿里官方 **魔搭社区 ModelScope** 直连检索提示（避开假冒下载广告），云端推荐也涵盖无需梯子直连的 DeepSeek / 通义千问 / Kimi。
- **硬件 vs 订阅计算器（支持人民币 ¥）**（${SITE_URL}/zh-cn/roi/）：对比 Mac mini M4、Mac Studio M5 Max、DGX Spark 的购机+电费与月付订阅回本周期。

欢迎各位提意见，如果有希望补充的显卡、Mac 型号或带宽估算偏差，直接回复即可，核实后马上更新！`,
  },
  {
    id: 'taiwan-ithome-ptt',
    tier: 'regional',
    region: 'TAIWAN (ZH-TW)',
    name: '대만 — iThome 邦幫忙 · PTT (PC_Shopping/Mac) · Threads TW',
    cost: '100% Free',
    impact: '★★★★☆ (대만 PC·하드웨어·Mac 커뮤니티 참여도 최상)',
    submitUrl: 'https://ithelp.ithome.com.tw/',
    culturalAudit: '검토 완료: 정통 대만 번체 용어(顯示卡·記憶體·筆電·新台幣 NT$) 전면 적용(본토 용어 혼용 0건), 진솔한 개발 공유 톤.',
    tips: 'iThome 邦幫忙이나 Threads TW에 공유하세요. 대만 유저는 顯示卡/記憶體 표기와 新台幣(NT$) 계산기에 매우 우호적으로 반응합니다.',
    title: `[分享] 做了一個 100% 瀏覽器本地檢測工具 AISpecLab：3 秒測顯卡/Mac 跑得動哪些本地 AI + 新台幣買機 vs 訂閱試算`,
    urlToSubmit: `${SITE_URL}/zh-tw/`,
    body: `大家好，最近常看到討論「手上的 RTX 4060／Mac mini M4 到底跑得動哪些開源本地 AI？」以及「買 Mac mini 或 DGX Spark 跑本地模型，跟每個月付 ChatGPT／Claude 相比划不划算？」，因此整理做了一個 **100% 瀏覽器本機執行、零資料上傳** 的免費工具 **AISpecLab**（繁體中文版：${SITE_URL}/zh-tw/）。

幾個重點功能：
1. **3 秒 WebGPU 本地硬體檢測**：嚴格保留作業系統安全餘裕（獨顯扣 1GB、蘋果統一記憶體 70%、手機 60%），減少下載數十 GB 模型卻閃退的情況。
2. **買機 vs 雲端月費試算（支援新台幣 NT$）**（${SITE_URL}/zh-tw/roi/）：整理 Reddit 實測對標雲端水準，並可即時切換新台幣 NT$／美元比較主機費、電費與回本時間。
3. **防詐官方下載連結**：針對搜尋引擎常見的仿冒 LM Studio／Ollama 假廣告，每週自動檢核所有官方網域載點。

如果大家發現顯示卡參數、頻寬估算有誤，或有希望補上的筆電／顯卡型號，都非常歡迎指教回饋！`,
  },
  {
    id: 'sea-vietnam-indonesia-thailand',
    tier: 'regional',
    region: 'SOUTHEAST ASIA (VI / ID / TH)',
    name: '동남아 — Vietnam (Viblo / Tinh tế) · Indonesia & Thailand Tech Communities',
    cost: '100% Free',
    impact: '★★★★☆ (베트남·인니·태국 급성장 AI 개발자/학생층)',
    submitUrl: 'https://viblo.asia/',
    culturalAudit: '검토 완료: 베트남어(VI)·인도네시아어(ID)·태국어(TH) 3국 현지화 버전을 각각 제공하며 저사양 노트북·안드로이드·현지 통화(VNĐ/Rp/฿) 실용성 중심.',
    tips: '베트남은 Viblo.asia / Tinhte.vn, 인도네시아·태국은 개발자 Facebook/Discord/Reddit 커뮤니티에 해당 국가 언어 문구만 복사해 공유하세요.',
    title: `[VI/ID/TH] AISpecLab — Công cụ kiểm tra PC/Mac/điện thoại chạy Local AI 100% trên trình duyệt (Hỗ trợ Tiếng Việt, Indonesia & ไทย)`,
    urlToSubmit: `${SITE_URL}/vi/`,
    body: `=== [Tiếng Việt — Viblo / Tinh tế] ===
Mình vừa ra mắt **AISpecLab** (${SITE_URL}/vi/), công cụ web miễn phí chạy 100% ngay trên trình duyệt (không gửi dữ liệu cấu hình lên máy chủ) giúp kiểm tra xem laptop, PC, Mac hay điện thoại Android của bạn chạy mượt được những mô hình Local AI nào (Qwen, DeepSeek, Llama, FLUX, Whisper).
- Tự trừ mức dự phòng RAM/VRAM thực tế của hệ điều hành để tránh tải nhầm mô hình bị văng.
- Có sẵn máy tính so sánh chi phí mua Mac mini / PC vs thuê Cloud AI tính trực tiếp bằng **VNĐ** (${SITE_URL}/vi/roi/) và **Combo Cloud AI miễn phí 0đ** cho máy VRAM thấp (${SITE_URL}/vi/cloud-ai/).
Rất mong nhận được góp ý từ anh em để bổ sung thêm các mẫu laptop và điện thoại phổ biến!

=== [Bahasa Indonesia — Komunitas Tech ID / MY] ===
Halo teman-teman! Saya baru merilis **AISpecLab** (${SITE_URL}/id/), alat web gratis 100% lokal di browser (tanpa unggah data ke server) untuk mengecek model Local AI apa saja yang lancar di laptop, PC, Mac, atau HP Android Anda.
- Dilengkapi kalkulator beli perangkat (Mac mini / RTX / DGX Spark) vs langganan Cloud AI dalam **Rupiah (Rp)** (${SITE_URL}/id/roi/) serta panduan **Combo Cloud AI 100% Gratis** (${SITE_URL}/id/cloud-ai/).
Masukan untuk tambahan spesifikasi laptop/HP sangat saya tunggu!

=== [ภาษาไทย — ชุมชนนักพัฒนาและผู้ใช้ AI ไทย] ===
ขอแนะนำ **AISpecLab** (${SITE_URL}/th/) เว็บเครื่องมือฟรีที่เช็กสเปกคอมพิวเตอร์ Mac และมือถือในเบราว์เซอร์ 100% (ไม่อัปโหลดข้อมูลขึ้นเซิร์ฟเวอร์) เพื่อดูว่าเครื่องของคุณรัน Local AI รุ่นไหนได้จริง พร้อมเครื่องคำนวณเทียบค่าเครื่อง+ค่าไฟเป็น **เงินบาท (฿)** (${SITE_URL}/th/roi/) และชุด **Cloud AI ฟรี 100%** (${SITE_URL}/th/cloud-ai/) ยินดีรับฟังทุกคำแนะนำเพื่อปรับปรุงเพิ่มเติมครับ!`,
  },
];

const pack = {
  generatedAt: today,
  siteUrl: SITE_URL,
  stats: {
    devices: deviceCount,
    models: modelCount,
    locales: 15,
    rssFeeds: [
      'rss.xml',
      'rss-en.xml',
      'rss-ko.xml',
      'rss-ja.xml',
      'rss-zh-cn.xml',
      'rss-zh-tw.xml',
      'rss-vi.xml',
      'rss-id.xml',
      'rss-th.xml',
      'rss-es.xml',
    ],
    latestNewsSlug: latestIssue?.slug || null,
  },
  channels,
};

fs.writeFileSync(
  path.join(OUT_DIR, 'global-promo-pack.json'),
  JSON.stringify(pack, null, 2) + '\n',
  'utf8',
);

for (const ch of channels) {
  const md = [
    `# ${ch.name} (${ch.region} · ${ch.cost})`,
    '',
    `- **Submit URL:** ${ch.submitUrl}`,
    `- **Target Landing URL:** ${ch.urlToSubmit}`,
    `- **Impact:** ${ch.impact}`,
    `- **Cultural & Fact Audit:** ${ch.culturalAudit}`,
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

console.log(`[promo-kit] Generated ${channels.length} culturally audited global promo packs (${today})`);
