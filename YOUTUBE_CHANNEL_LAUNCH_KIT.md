# AIFitCheck — YouTube Shorts & Bridge Funnel 런칭 마스터 체크리스트

> **핵심 원리:** 유튜브 쇼츠 설명란/댓글 URL은 모바일에서 클릭이 안 되므로, **① 16:9 1분 브릿지 영상 1개를 먼저 업로드**한 뒤 **② 모든 쇼츠의 '관련 동영상(Related Video)'에 그 브릿지 영상을 연결**하는 것이 클릭 유입률 1위 공식입니다!

---

## 1단계. 유튜브 브랜드 채널 10초 개설 & 프로필 세팅 (클릭 가능 링크 확보)

- **브랜드 채널 바로 만들기 (기존 구글 계정 안에 독립 채널 생성):**
  - https://www.youtube.com/channel_switcher 접속 → **`채널 만들기`** 클릭
- **패션 사이트와 0% 겹치는 추천 채널명 / 핸들:**
  - 1순위 추천: **`AISpecLab — 로컬 AI 사양·랭킹·뉴스`** / 핸들 `@aispeclab`
  - 대안: `RunAICheck` (`@runaicheck`), `LocalAIRadar` (`@localairadar`), `MyAISpec` (`@myaispec`)
- **채널 설명 (복붙):**
  > 서버 전송 0% · 설치 없이 3초 만에 내 PC·맥북·스마트폰에서 돌아가는 무료 로컬 AI, 2026 최신 AI 통합 랭킹, 그리고 매일 업데이트되는 AI 데일리 뉴스레터를 제공합니다.
  > 👉 무료 진단 & 데일리 브리핑: https://aifitcheck.pages.dev/ko/
- **채널 프로필 외부 링크 (최상단 4개 등록 — 모바일 홈에서 바로 클릭 가능!):**
  1. `내 PC 로컬 AI 3초 무료 진단` → `https://aifitcheck.pages.dev/ko/`
  2. `2026.12 로컬+클라우드 AI 통합 랭킹` → `https://aifitcheck.pages.dev/ko/rankings/`
  3. `매일 업데이트 AI 데일리 뉴스레터` → `https://aifitcheck.pages.dev/ko/news/`
  4. `월 0원 무료 클라우드 AI 황금 조합` → `https://aifitcheck.pages.dev/ko/cloud-ai/`

---

## 2단계. 16:9 '관련 동영상' 브릿지 영상 먼저 업로드 (1회만!)

1. `shorts-videos/bridge-aifitcheck-intro-ko.mp4` 업로드 *(일반 가로 동영상으로 자동 인식됨)*
2. `shorts-videos/bridge-aifitcheck-intro-ko-upload.txt`의 **제목·설명·고정댓글** 그대로 복사·붙여넣기
3. 업로드 후 댓글에 고정댓글 작성 → **우측 점 3개 → 상단에 고정**
   - *(영어 채널도 운영하신다면 `bridge-aifitcheck-intro-en.mp4` 동일하게 먼저 업로드)*

---

## 3단계. 10일 자동 예약 업로드 스케줄 (하루 1편, 오후 6~9시 권장)

> **모든 쇼츠 업로드 시 필수 체크 2가지:**
> 1. YouTube Studio → 세부정보 → **관련 동영상(Related video)** → `bridge-aifitcheck-intro-ko` 선택!
> 2. 옆에 생성된 `*-upload.txt`의 제목·설명·해시태그·고정댓글 복붙!

| 일차 | 파일 (`shorts-videos/`) | 적용된 흥행 공식 | 기대 효과 |
| --- | --- | --- | --- |
| **Day 1** | `rankings-dec-2026-ko.mp4` | 공식 ①/⑤ · 2026.12 최신 AI 랭킹 | 최신 트렌드 검색·시드 노출 폭발 |
| **Day 2** | `guide-rtx-4060-8gb-vs-rtx-3060-12gb-local-ai-ko.mp4` | 공식 ① · 반전 스펙 대결형 | 4060 vs 3060 진영 토론 댓글 폭발 |
| **Day 3** | `guide-chatgpt-plus-vs-claude-pro-vs-gemini-vs-notebooklm-20-review-ko.mp4` | 공식 ② · 돈 아끼기 충격형 (\$0 조합) | 저장·공유율 1위 |
| **Day 4** | `guide-anti-scam-local-ai-security-guide-ko.mp4` | 공식 ③ · 보안 경고형 (사기 광고) | 첫 3초 스와이프 방어(VVSA) 1위 |
| **Day 5** | `device-macbook-air-m4-16gb-ko.mp4` | 공식 ④ · 내 기기 3초 검증 시리즈 | "내 기기도 해주세요" 댓글 무한 생성 |
| **Day 6** | `guide-exaone-3-5-vs-qwen-2-5-korean-multilingual-review-ko.mp4` | 공식 ⑤ · 한국어 실사용 팩트체크 | 구독 전환율 1위 |
| **Day 7~10** | `*-en.mp4` 4편 (글로벌 영어 채널 또는 다국어 테스트) | 글로벌 고단가 영미권 트래픽 확보 | 애드센스 RPM 상승 |

---

## 4단계. 매주 새 쇼츠 1클릭 추가 생산 명령어 (PowerShell)

```powershell
# 1. 최신 데이터로 대본 재생성 (매주 월요일 자동 PR 머지 후)
npm run shorts:generate

# 2. 방법 A(월 30편 무료 크레딧) -> 한도 도달 시 방법 B(Google Flow 3종 풀) 자동 전환!
.venv-shorts\Scripts\python.exe scripts\render_shorts.py --limit 3 --veo

# 3. API 크레딧 0원 소모 — 방법 B(Google Flow 풀)로만 무제한 렌더링
.venv-shorts\Scripts\python.exe scripts\render_shorts.py --limit 3

# 4. 특정 인기 기기 요청 댓글이 달렸을 때 (예: rtx-4070-12gb, iphone-16-pro)
node scripts/generate-shorts-scripts.mjs --device rtx-4070-12gb --lang ko
.venv-shorts\Scripts\python.exe scripts\render_shorts.py --id device-rtx-4070-12gb-ko

# 5. 16:9 관련 동영상 브릿지 영상 재생성 (도메인 변경 시)
npm run shorts:bridge
```

---

## 5단계. 커뮤니티 초기 시드 유입 (Phase 3 병행)

유튜브 첫 3편을 예약 걸어둔 날, `COMMUNITY_LAUNCH_KIT.md`의 5개 초안을 아래 순서로 1일 1곳씩 올리면 초기 검색 노출 + 자연 유입 시너지가 극대화됩니다:
1. **GeekNews (Show GN)** — 개발자·AI 얼리어답터 첫 백링크
2. **퀘이사존 / 쿨엔조이** — RTX 4060 vs 3060 실측 비교 & 내 PC 점수 공유
3. **클리앙 / 뽐뿌** — 월 0원 무료 클라우드 AI 조합 & 사기 광고 예방
4. **Reddit `r/LocalLLaMA` & `r/MacBookAir`** — 글로벌 영문 유입 & 고단가 트래픽
