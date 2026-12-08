# AIFitCheck — 국내·해외 커뮤니티 자연 유입 런칭 포스트 5종 패키지 (Phase 3)

> **원칙:** "사이트 홍보글"은 어느 커뮤니티에서나 삭제되거나 반감을 삽니다. 아래 5개 포스트는 **독자가 링크를 클릭하지 않아도 글 자체만으로 충분한 가치(실측 비교표·기술 원리·보안 팁)를 얻도록 설계**하고, `AIFitCheck` 링크는 하단 참고 도구로만 자연스럽게 배치했습니다.
> *(커스텀 도메인 연결 후에는 글 안의 `https://aifitcheck.pages.dev/`를 새 도메인으로 바꾸어 재활용하세요!)*

---

## 1. 긱뉴스 (GeekNews — Show GN 게시판용)

**제목:** `Show GN: 서버 전송 0% 브라우저 WebGPU 로컬 AI 사양 진단기 & 2026 AI 통합 랭킹 (AIFitCheck)`

**URL 입력칸:** `https://aifitcheck.pages.dev/ko/`

**본문:**
> 안녕하세요! 내 PC·맥북·스마트폰에서 어떤 로컬 AI 모델이 실제로 안 튕기고 돌아가는지 3초 만에 계산해 주는 100% 정적 웹 도구 **AIFitCheck**를 만들어 공유합니다.
>
> **만든 배경**
> - 주변에서 VRAM 8GB 표기만 보고 14B 모델을 받았다가 OOM으로 튕기거나, 구글 검색 상단 스폰서 광고로 사칭된 가짜 Ollama·LM Studio 악성코드에 당하는 사례를 자주 보았습니다.
> - 또 2026년 말 기준 Claude Fable 5.2, Gemini 4, GPT-6.2, Kimi K3.1, DeepSeek V4, Qwen4 등 모델이 매주 쏟아져 "내 기기 기준"과 "글로벌 객관 순위"를 같이 볼 수 있는 가벼운 도구가 필요했습니다.
>
> **핵심 기술 포인트**
> 1. **100% 클라이언트 정적 아키텍처 (Zero Telemetry):** 백엔드 API·DB·쿠키 없이 Next.js 15 Static Export + Cloudflare Pages로 1,286개 정적 페이지(10개 국어 + 아랍어 RTL)를 배포했습니다. WebGPU/WebGL2 진단, 딥스캔 파싱, PNG 전투력 카드 생성이 전부 브라우저 메모리 안에서만 실행됩니다.
> 2. **현실적인 OS 메모리 여유분 & 하이브리드 오프로딩 계산:** 단순 VRAM 비교 대신 외장 GPU(`VRAM - 1GB`), 애플 실리콘(`통합 메모리 70%`), 스마트폰(`RAM 60%`) 마진을 적용하고, 가용 VRAM을 40% 이내로 초과 시 시스템 RAM 부분 오프로딩(`partial-offload`) 속도 저하까지 분리 예측합니다.
> 3. **Anti-ClickFix 투명 읽기 전용 딥스캔:** 윈도우 브라우저 절전 정책으로 외장 RTX가 숨겨질 때 `curl`/`iwr`/`iex`/Base64 없이 100% 읽기 전용 명령어로 `nvidia-smi` + 64비트 레지스트리(`qwMemorySize`)를 조회해 4GB WMI 버그를 우회합니다.
> 4. **GitHub Actions 주간 자동 동기화:** 매주 월요일 Hugging Face Hub API·OpenRouter 공개 API·공식 URL 유효성을 검증하고 Pull Request를 열어 로컬·클라우드·통합 랭킹(`/ko/rankings/`)을 최신화합니다.
>
> 피드백이나 추가되었으면 하는 GPU·오픈웨이트 모델이 있다면 편하게 댓글로 알려주세요!

---

## 2. 퀘이사존 / 쿨엔조이 (하드웨어·그래픽카드 게시판용)

**제목:** `RTX 4060(8GB) vs RTX 3060(12GB) 로컬 AI 실사용 비교 정리 (VRAM 8GB 벽 체감)`

**본문:**
> 요즘 로컬 LLM(DeepSeek, Qwen, EXAONE)이나 FLUX 이미지 생성 입문하시면서 RTX 4060(8GB)이랑 구형 RTX 3060(12GB) 사이에서 고민하시는 분들이 많아, Reddit `r/LocalLLaMA` 실사용 데이터와 OS 메모리 여유분 계산 기준으로 핵심만 표로 정리해 봤습니다.
>
> | 항목 | RTX 4060 (8GB) | RTX 3060 (12GB) |
> | --- | --- | --- |
> | **실가용 AI VRAM (OS -1GB)** | **약 7.0 GB** | **약 11.0 GB** |
> | **메모리 대역폭** | 272 GB/s | **360 GB/s** (더 넓음) |
> | **7B~8B 채팅 (EXAONE / Qwen)** | 쾌적 (약 30+ tok/s) | 매우 쾌적 (약 35~45 tok/s) |
> | **14B 추론·코딩 (DeepSeek / Qwen Coder)** | RAM 오프로딩 발생 → 급격히 느려짐 | **VRAM 완전 적재 가능** |
> | **FLUX FP8 / SDXL 이미지 생성** | 8GB 한계로 스왑 빈번 | 12GB로 훨씬 안정적 |
>
> **실사용 1줄 요약**
> - **게이밍 전성비 + 가벼운 7B~8B 로컬 채팅** 위주라면 → `RTX 4060 (8GB)`
> - **14B 추론·코딩 모델, FLUX 이미지 생성 등 로컬 AI 목적**이라면 → 3년 된 구형이어도 **`RTX 3060 (12GB)`**이 체감상 압승입니다. ("연산력은 속도를 결정하지만, VRAM은 애초에 돌아가느냐를 결정한다"는 말이 딱 맞습니다.)
>
> 혹시 본인 그래픽카드나 노트북(듀얼 GPU 포함)으로 어떤 모델까지 몇 tok/s로 돌아가는지 미리 계산해 보고 싶으신 분들을 위해, 서버 전송 없이 브라우저에서만 계산하는 무료 툴에도 비교표와 기기별 진단을 정리해 두었습니다.
> - 상세 비교표: https://aifitcheck.pages.dev/ko/guides/rtx-4060-8gb-vs-rtx-3060-12gb-local-ai/
> - 내 글카 3초 무료 확인: https://aifitcheck.pages.dev/ko/

---

## 3. 클리앙 / 뽐뿌 / 에펨코리아 (IT·실속 꿀팁 게시판용)

**제목:** `챗GPT 월 3만 원 결제 전에 써볼 만한 '0원 무료 AI 4종 황금 조합' + 10초 학습 끄기 정리`

**본문:**
> AI 유료 구독이 이제 월 3만 원대라 부담스러우신 분들이 많은데요. 무료 플랜을 **1개만** 쓰면 하루 몇 번 만에 한도에 걸리지만, 아래처럼 **작업 단계별로 강점이 다른 무료 AI 4개를 분업 조합**하면 웬만한 보고서·시험공부·업무는 월 0원으로도 상당히 쾌적하게 끝낼 수 있습니다.
>
> **월 0원 무료 AI 역할 분업 흐름**
> 1. **최신 검색·출처 확인 → `Perplexity 무료`** (광고 많은 검색 대신 출처 링크와 함께 팩트체크)
> 2. **PDF·논문·회의 녹취록 분석 → `Google NotebookLM (100% 무료)`** (최대 50개 자료 기반으로 환각 없이 정확히 정리 + 기본 학습 제외)
> 3. **문장 다듬기·코딩 → `Claude 무료 + ChatGPT 무료 교차 사용`** (두 서비스 무료 한도를 번갈아 써서 끊김 방지)
> 4. **기밀 문서·무제한 녹취 → `내 PC 로컬 AI (EXAONE 3.5 · Whisper Turbo)`** (외부 유출 0%, 클로바노트 월 300분 한도 초과 시 Whisper 오프라인 무료)
>
> **보너스 팁: 업무 문서 넣기 전 10초 'AI 학습 끄기' 체크**
> - ChatGPT: 설정 → 데이터 제어 → `모두를 위해 모델 개선` OFF
> - Claude: 설정 → Privacy → `Claude 개선 도움` OFF
> - Perplexity: 설정 → `AI Data Retention` OFF
>
> 서비스별 공식 링크(구글 가짜 스폰서 사기 광고 주의!)와 목적별 0원 조합 레시피 3종, 그리고 내 PC에서 로컬 AI가 돌아가는지 확인하는 페이지도 정리해 두었으니 필요하신 분은 참고해 보세요.
> - 무료 황금 조합 & 10초 학습 끄기: https://aifitcheck.pages.dev/ko/cloud-ai/
> - 2026년 12월 최신 AI 통합 랭킹: https://aifitcheck.pages.dev/ko/rankings/

---

## 4. Reddit `r/LocalLLaMA` (글로벌 고단가 영어 트래픽 핵심!)

**Title:** `I built a 100% client-side, zero-telemetry Local AI hardware & hybrid offload calculator + auto-synced 2026 Open-Weight vs Cloud rankings (AIFitCheck)`

**Body:**
> Hey r/LocalLLaMA!
>
> I kept running into friends buying 8GB GPUs expecting to run 14B+ models, or accidentally clicking sponsored malware clones when Googling Ollama / LM Studio. So I built **AIFitCheck**—a 100% static, zero-backend web app that runs entirely in your browser.
>
> **What makes it different from naive VRAM tables:**
> - **Realistic OS Safety Margins:** Subtracts 1GB for Windows/Linux display overhead, uses 70% usable Unified Memory for Apple Silicon, and 60% RAM for smartphones.
> - **Hybrid GPU + RAM Partial Offload:** Instead of binary pass/fail, models exceeding usable VRAM by up to 40% (with sufficient system RAM) are classified as `partial-offload` with realistic speed penalties rather than hard red X.
> - **Anti-ClickFix Read-Only Deep Scan:** For Windows dual-GPU laptops where browsers hide the discrete RTX GPU behind integrated graphics, the optional copy command is 100% read-only (`nvidia-smi` + 64-bit registry `qwMemorySize` to bypass the 4GB WMI bug)—zero `curl`/`iwr`/`iex`/Base64.
> - **Auto-Synced Dec 2026 Local vs Cloud + Combined Rankings (`/en/rankings/`):** Weekly GitHub Actions syncs Hugging Face Hub & OpenRouter public APIs to compare open-weight leaders (Kimi K3.1 Pro, DeepSeek V4.1, Qwen4-35B-A3B, Qwen3.8-27B, FLUX 3 Klein, Wan 2.2, LTX-2.5) head-to-head against closed frontier models (Claude Fable 5.2, Gemini 4, GPT-6.2 Astra).
>
> - Live Tool (100% browser local): https://aifitcheck.pages.dev/en/
> - Open-Weight vs Cloud Rankings: https://aifitcheck.pages.dev/en/rankings/
>
> Would love feedback from the community—especially on our tok/s bandwidth formula or any newly dropped December 2026 open-weight models you'd like added to the hardware calculator!

---

## 5. Reddit `r/MacBookAir` (애플 실리콘 구매 고민 타깃 — 클릭률 최고!)

**Title:** `MacBook Air M4 16GB vs 24GB for Local AI (MLX speeds, 70% Unified Memory math & fanless thermal reality)`

**Body:**
> Seeing a lot of "Should I upgrade my MacBook Air M4 from 16GB to 24GB if I want to run local AI?" posts lately, so I pulled together the real memory math and community MLX/Ollama benchmarks:
>
> | Spec | MacBook Air M4 16GB | MacBook Air M4 24GB |
> | --- | --- | --- |
> | **Safe AI Memory (~70% macOS headroom)** | **~11.2 GB** | **~16.8 GB** |
> | **7B–8B Models (Q4_K_M / MLX)** | Smooth (~15–20 tok/s) | Smooth (~15–20 tok/s) |
> | **14B Coding/Reasoning Models** | Tight with browser tabs open | **Fits comfortably (~9–12 tok/s)** |
> | **Fanless Thermal Note** | Short prompts stay cool; 5+ min batch jobs throttle ~15–20% | Same fanless limit, huge win for multitasking |
>
> **Bottom line:** If you only run occasional 7B–8B models and close heavy Chrome tabs, 16GB works surprisingly well. If you want to keep VS Code + browser open AND run 14B local models smoothly, 24GB is the real sweet spot.
>
> Full comparison table + free client-side Mac compatibility checker (no uploads):
> - M4 16GB vs 24GB Guide: https://aifitcheck.pages.dev/en/guides/macbook-air-m4-16gb-vs-24gb-local-ai-review/
> - MacBook Air M4 16GB Spec Page: https://aifitcheck.pages.dev/en/device/macbook-air-m4-16gb/

---

## 🎬 보너스: Google AI Pro (Veo 3.1 Lite & Flow) 쇼츠 3단 자동 폴백 연동 가이드

보유하신 **Google AI Pro (\$19.99/월)** 구독의 **AI Studio 월 \$10 API 크레딧(방식 A)**과 **Google Flow 월 1,000 크레딧(방식 B)**을 하나로 연결해, **초과 과금 0원으로 자동 전환**되도록 [render_shorts.py](file:///c:/projects/aifitcheck/scripts/render_shorts.py)에 구현해 두었습니다.

### 자주 묻는 질문: 영상용 API 키를 따로 발급받아야 하나요?
- **아니요!** Google AI Studio에서 **결제 계정이 연결된 프로젝트의 `GEMINI_API_KEY` 1개**로 텍스트(Gemini)와 영상(Veo 3.1)을 모두 호출할 수 있습니다. (단, 결제 미연동 무료 티어 키는 Veo 호출이 제한되며, Google AI Pro 월 \$10 크레딧이 적용된 프로젝트의 키를 사용하시면 됩니다.)

### 3단 자동 폴백 실행 흐름 (`--veo` 옵션)
1. **1순위 — 방식 A (Veo 3.1 Lite API 자동 생성):** `shorts-assets/.veo-usage.json`에서 월 사용량을 자동 추적하며 기본 안전 상한선(**월 38편 ≈ \$9.50 < \$10 무료 크레딧**) 또는 `429/quota` 도달 전까지 5초 9:16 훅을 자동 생성합니다.
2. **2순위 — 방식 B 자동 전환 (Google Flow 클립 풀 순환):** 월 38편 상한 도달 또는 API 크레딧 소진 시 **자동으로 `shorts-assets/broll/flow/*.mp4` 폴더**의 Flow 클립들을 쇼츠별로 순환 삽입합니다! (월 1,000 Flow 크레딧으로 미리 5~10개 5초 세로 클립을 받아 이 폴더에 넣어두세요.)
3. **3순위 — 방식 C (라이브 화면 캡처):** Flow 폴더가 비어 있어도 오류 없이 실제 `AIFitCheck` 1080×1920 라이브 화면 캡처로 렌더링됩니다.

```powershell
$env:GEMINI_API_KEY="여기에_결제연동_AI_Studio_API키"
# 기본 안전 상한선 월 38편(~$9.50) 도달 시 자동으로 방식 B(shorts-assets/broll/flow/*.mp4)로 전환!
.\.venv-shorts\Scripts\python.exe scripts/render_shorts.py --id rankings-dec-2026-ko --veo
```
