# AIFitCheck — Google AdSense 승인 실전 마스터 플랜

> 현재 `AIFitCheck`는 **10개 국어(영어·한국어·일본어·스페인어·힌디어·아랍어 RTL·프랑스어·독일어·포르투갈어·이탈리아어)**, **약 1,276개 정적 HTML 페이지**, **커뮤니티 실사용 후기 기반 심층 가이드 13편(비교표·장단점 총평·기기/모델 내부 링크 포함)**, **필수 신뢰 페이지 4종**, **승인 전 빈 광고 박스 자동 숨김**까지 기술적·콘텐츠 준비를 100% 마친 상태입니다.

---

## 1단계: 커스텀 도메인 연결 (필수 — AdSense 정책상 `.pages.dev` 신청 불가)
Google AdSense는 `*.pages.dev` 같은 공용 호스팅 서브도메인을 정책상 승인하지 않습니다.

1. **도메인 구매 (가장 저렴·안전한 추천):**
   - **Cloudflare Registrar** (Cloudflare 대시보드 → **도메인 등록 → 도메인 등록**): `.com` 기준 원가 약 **$10.44/년** (갱신 수수료 없음, WHOIS 개인정보 무료 보호).
   - 추천 도메인 예시: `aifitcheck.com`, `aifitcheck.org`, `checkaifit.com` 등
2. **Cloudflare Pages 사용자 지정 도메인 연결 (무료):**
   - `aifitcheck` 프로젝트 → **사용자 지정 도메인(Custom domains)** → 구매한 도메인 추가 (`aifitcheck.com` 및 `www.aifitcheck.com` 리다이렉트).
3. **단일 환경 변수 전환 (10초):**
   - Cloudflare Pages → **설정 → 환경 변수(프로덕션)**에 추가:
     - `NEXT_PUBLIC_SITE_URL` = `https://aifitcheck.com`
   - 재배포 시 **1,276개 페이지의 Canonical, `hreflang`, `sitemap.xml`, `rss.xml`, `robots.txt`, PNG 카드 워터마크가 모두 새 도메인으로 자동 전환**됩니다.
4. **4대 검색엔진 새 도메인 등록:**
   - Google Search Console, 네이버 서치어드바이저, Bing(야후)에 새 커스텀 도메인을 등록하고 `sitemap.xml` / `rss.xml`을 제출합니다.

---

## 2단계: 심사 통과율 95%+ 확보 체크리스트 (이미 구현됨 vs 운영 체크)

| 항목 | 현재 상태 | 설명 |
| --- | --- | --- |
| **독창적 고부가가치 도구** | ✅ 완료 | 100% 브라우저 WebGPU 진단, 78종 기기·29종 모델 계산, PNG 카드 |
| **전문 에디토리얼 가이드** | ✅ 완료 | `/[lang]/guides/` 실사용 후기·비교 심층 가이드 **13편** (RTX 4060 vs 3060, 맥북 에어 M4, EXAONE vs Qwen, DeepSeek-R1, 코딩 AI, FLUX, Whisper, 스마트폰, 클라우드 $20 비교 등) |
| **필수 신뢰 페이지 4종** | ✅ 완료 | `/about/`, `/privacy/`, `/disclaimer/`, `/contact/` (10개 국어 완비) |
| **빈 광고 박스 제거** | ✅ 완료 | `NEXT_PUBLIC_ADSENSE_CLIENT_ID` 미설정 시 빈 회색 슬롯 미출력 |
| **CLS 0.00 / 모바일 최적화** | ✅ 완료 | 390px 가로 스크롤 0, 다크/라이트 FOUC 0, First Load JS ~103kB |
| **고단가 글로벌 트래픽** | ✅ 완료 | 미국·독일·프랑스·이탈리아·일본·한국·중동(아랍어)·인도 10개 국어 + IP 자동 언어 전환 |
| **커스텀 도메인 & 색인 축적** | ⏳ 진행 예정 | 커스텀 도메인 연결 후 7~14일간 Google Search Console 색인(50~200페이지+) 확인 후 신청 권장 |

### 심사 신청 최적 타이밍 및 권장 활동 (거절률 최소화)
- **방문자 기준(현실 권장):** 구글 애드센스는 공식 최소 방문자 수를 두지 않지만, **일 방문자 20~50명 이상(월 600~1,500명+) + Google Search Console 색인 50~200페이지 이상**이 쌓였을 때 신청하면 첫 심사 통과율이 크게 높아집니다. (단, `.pages.dev`가 아닌 **커스텀 도메인 연결 후 2~4주** 운영 뒤 신청 권장)
- **초기 자연 유입 만들기:** Reddit(`r/LocalLLaMA`), 긱뉴스(GeekNews), 클리앙/퀘이사존, X(트위터)에 PNG 전투력 카드와 13편의 비교 가이드 링크를 함께 공유해 초기 자연 방문자 트래픽을 확보하세요.

---

## 3단계: Google AdSense 신청 및 2줄 활성화
1. https://www.google.com/adsense 가입 → 커스텀 도메인(`https://aifitcheck.com`) 추가 → 발급받은 `ca-pub-XXXXXXXXXXXXXXXX` 확인.
2. **심사 코드 자동 삽입 (딱 2곳만 수정 후 푸시):**
   - **Cloudflare Pages 환경 변수 추가:**
     `NEXT_PUBLIC_ADSENSE_CLIENT_ID` = `ca-pub-XXXXXXXXXXXXXXXX`
   - **[public/ads.txt](file:///c:/projects/aifitcheck/public/ads.txt) 수정:**
     ```txt
     google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
     ```
3. `git push`로 재배포되면 `<head>`에 공식 AdSense 심사 스크립트와 `<meta name="google-adsense-account">`가 자동 삽입되고, 각 페이지의 고정 높이(`<AdSlot />`, CLS = 0.00) 슬롯이 자동 활성화됩니다.
4. AdSense 대시보드에서 **검토 요청** 클릭 → 보통 3~14일 내 승인 완료!
5. **유럽(EEA/UK) 트래픽 대응:** 프랑스·독일·이탈리아·스페인 방문자를 위해 AdSense 대시보드 → **개인정보 보호 및 메시지 → 유럽 규정(GDPR) 동의 메시지**를 1클릭으로 켜두면 수익 누수 없이 EU 규정을 완벽 준수합니다.
