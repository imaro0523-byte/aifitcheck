# CODEX_TASK.md — AIFitCheck Data Catalog & 4-Language Localization Brief

> **Role:** Codex (Data & 4-Language Localization Specialist)
> **Authority:** MUST obey `AGENTS.md` and `src/types/schema.ts` 100% without modifying `src/types/schema.ts`, `src/app/`, `src/components/`, or `src/lib/`.

---

## Owned Files to Create
1. `src/data/devices.json` — Type: `DeviceSpec[]`
2. `src/data/local-models.json` — Type: `LocalModelSpec[]`
3. `src/data/cloud-ai.json` — Type: `CloudAiCatalog`
4. `src/i18n/en.json` — Type: `Dictionary`
5. `src/i18n/ko.json` — Type: `Dictionary`
6. `src/i18n/ja.json` — Type: `Dictionary`
7. `src/i18n/es.json` — Type: `Dictionary`

---

## 1. `src/data/devices.json` (`DeviceSpec[]` — Minimum 60 Devices, Target 65+)
Create a comprehensive, realistic consumer hardware catalog matching `DeviceSpec` in `src/types/schema.ts`:
- **Desktop GPUs (`desktop-gpu`):** RTX 5090 32GB, RTX 5080 16GB, RTX 5070 Ti 16GB, RTX 5070 12GB, RTX 4090 24GB, RTX 4080 Super 16GB, RTX 4070 Ti Super 16GB, RTX 4070 Super 12GB, RTX 4070 12GB, RTX 4060 Ti 16GB, RTX 4060 Ti 8GB, RTX 4060 8GB (`slug: "rtx-4060-8gb"` REQUIRED for URL query tests), RTX 3090 24GB, RTX 3080 Ti 12GB, RTX 3080 10GB, RTX 3070 8GB, RTX 3060 Ti 8GB, RTX 3060 12GB, RTX 3050 8GB, GTX 1660 Super 6GB, RX 9070 XT 16GB, RX 7900 XTX 24GB, RX 7900 XT 20GB, RX 7800 XT 16GB, RX 7700 XT 12GB, RX 7600 8GB, RX 6800 XT 16GB, RX 6700 XT 12GB, RX 6600 8GB, Intel Arc B580 12GB, Intel Arc A770 16GB.
- **Laptop GPUs (`laptop-gpu`):** RTX 4090 Laptop 16GB, RTX 4080 Laptop 12GB, RTX 4070 Laptop 8GB, RTX 4060 Laptop 8GB, RTX 4050 Laptop 6GB, RTX 3070 Ti Laptop 8GB, RTX 3060 Laptop 6GB, RTX 3050 Laptop 4GB, RX 7700S 8GB.
- **Apple Silicon (`apple-silicon`):** MacBook Air M1 (8GB, 16GB), MacBook Air M2 (8GB, 16GB), MacBook Air M3 (16GB, 24GB), MacBook Air M4 (16GB, 24GB), Mac mini M4 (16GB, 24GB), MacBook Pro M3 Pro (18GB, 36GB), MacBook Pro M4 Pro (24GB, 48GB), MacBook Pro M4 Max (36GB, 64GB, 128GB), Mac Studio M2 Ultra (192GB).
- **Integrated GPUs (`integrated-gpu`):** Intel Iris Xe Graphics, Intel UHD Graphics, Intel Core Ultra Arc iGPU, AMD Radeon 890M iGPU, AMD Radeon 780M iGPU, AMD Radeon(TM) Graphics.
- **Smartphones (`smartphone`):** iPhone 16 Pro Max, iPhone 16 Pro (`slug: "iphone-16-pro"` REQUIRED), iPhone 16, iPhone 15 Pro, iPhone 15, iPhone 14, Samsung Galaxy S25 Ultra, Galaxy S25, Galaxy S24 Ultra, Galaxy S24, Galaxy A55 5G, Google Pixel 9 Pro, Pixel 9, Pixel 8a, Xiaomi 14 Ultra, OnePlus 13, Redmi Note 13 Pro.

### Strict Rules for `devices.json`
- Accurate, realistic `vramGB`, `defaultRamGB`, `memoryBandwidthGBs`, `fp16Tflops`, `benchmarkScore` (0–100).
- `aliases` MUST include lowercase consumer names AND common WebGL/WebGPU renderer strings so auto-matching works cleanly.
- `architectureTip` and `highlights` MUST be localized across all 4 locales (`en`, `ko`, `ja`, `es`) with unique architecture guidance (CUDA vs Unified Memory vs Vulkan vs NPU).
- Unique `slug` on every entry.

---

## 2. `src/data/local-models.json` (`LocalModelSpec[]` — Minimum 25 Models, Target 28+)
Cover all 5 `ModelCategory` buckets ordered by `popularityRank`:
1. `chat` (9+ models): Llama 3.1 8B, Qwen 2.5 7B, DeepSeek-R1-Distill-Qwen 14B, EXAONE 3.5 7.8B (`koreanFluent: true`!), Gemma 2 9B, Phi-4 14B, Mistral NeMo 12B, Qwen 2.5 32B, Llama 3.3 70B, Llama 3.2 3B.
2. `coding` (5+ models): Qwen 2.5 Coder 7B, Qwen 2.5 Coder 14B, Qwen 2.5 Coder 32B, DeepSeek-Coder-V2-Lite 16B, Codestral 22B.
3. `image` (5+ models): FLUX.1 Schnell, FLUX.1 Dev, Stable Diffusion XL (SDXL 1.0), Stable Diffusion 3.5 Medium, SD 1.5 Turbo.
4. `voice-video` (4+ models): Whisper Large v3 Turbo (`stt`), Kokoro-82M (`tts`), Wan 2.1 1.3B (`video-gen`), LTX-Video 2B (`video-gen`).
5. `mobile` (5+ models): PocketPal AI · Qwen 2.5 1.5B, PocketPal AI · Llama 3.2 3B, Private LLM (iOS) · Gemma 2 2B, MLC Chat · Phi-3.5 Mini, Draw Things · SDXL Turbo.

### Strict Rules for `local-models.json`
- Quantization Floor: `recommendedQuant` MUST be `Q4_K_M` or higher (or `FP8`/`NF4`/`Q8_0` for image/voice).
- Every model MUST have an authoritative `cloudEquivalent` (e.g., `"≈ ChatGPT-4o mini"`, `"≈ Claude 3.5 Sonnet (Coding)"`).
- `officialLinks` and `installGuide` URLs MUST point 100% to verified official sites (`lmstudio.ai`, `jan.ai`, `ollama.com`, `huggingface.co`, `github.com`, `apps.apple.com`, `play.google.com`, `drawthings.ai`).
- Every `installGuide` MUST include 3 clear `guiSteps` per locale, `cliCommand` + `cliSteps` where applicable, a concrete `scamWarningExample` per locale, and `lastVerified` (`YYYY-MM-DD`).
- Include valid `hfRepoId` where applicable for automated weekly Hugging Face API sync.

---

## 3. `src/data/cloud-ai.json` (`CloudAiCatalog`)
- `services`: ChatGPT, Claude, Google Gemini, Perplexity, Google NotebookLM, DeepSeek Web, GitHub Copilot — covering `free-combo`, `pro-20`, and `specialized` tiers.
- Each service MUST have verified `officialWebUrl`, official `iosAppStoreUrl` / `androidPlayStoreUrl` (where applicable), and an accurate 10-second `optOutGuide` ("Turn Off AI Training") in all 4 locales.
- `comparisonMatrix`: 7+ clear Local AI vs Cloud AI comparison rows in all 4 locales (Privacy, Monthly Cost, Offline Access, Peak Intelligence, Hardware Needed, Image & Video Quality, Long Document Context).

---

## 4. `src/i18n/{en,ko,ja,es}.json` (`Dictionary`)
- MUST match **every single key** of `Dictionary` in `src/types/schema.ts`.
- Natural, idiomatic localization (not robotic translation):
  - `en`: Global/US clarity.
  - `ko`: Natural Korean, mentioning EXAONE / ClovaNote context & Korean-fluent highlights.
  - `ja`: Polite natural Japanese emphasizing privacy and Mac/iPhone workflows.
  - `es`: Natural Spanish highlighting budget Android/laptop practicality and Free Cloud AI options.
- Include substantive, AdSense-ready localized copy for `seoHome` (3 guide sections + 5 FAQs) and `trustPages` (`about` with LMArena/Hugging Face/LiveBench/OpenRouter citations, `privacy`, `disclaimer`, `contact`).

---

## Verification
Run `npx tsc --noEmit` to confirm zero schema mismatches across all JSON files.
