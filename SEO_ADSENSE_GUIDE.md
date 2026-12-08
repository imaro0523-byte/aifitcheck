# AIFitCheck — 검색엔진 등록 (구글·네이버·다음·야후/Bing) & Google AdSense 승인 가이드

> 이 프로젝트에는 **환경 변수 4개만 Cloudflare Pages에 입력**하면 모든 검색엔진 소유권 인증 메타 태그와 AdSense 코드가 자동 삽입되도록 사전 구현되어 있습니다.

---

## 1. Cloudflare Pages 무료 한도 요약 ($0 영구 무료)
| 항목 | Cloudflare Pages 무료 한도 | AIFitCheck 현재 사용량 |
| --- | --- | --- |
| **정적 대역폭 (트래픽)** | **무제한 (Unlimited)** | 정적 HTML/CSS/JS 100% (트래픽 무제한 $0) |
| **정적 페이지 요청 수** | **무제한 (Unlimited)** | 하루 100만 방문도 $0 |
| **Pages Functions / Workers** | 100,000회 / 일 | **0회** (`output: 'export'` 순수 정적) |
| **월간 빌드 횟수** | **500회 / 월** | 주 1회 자동 동기화 포함 월 10~30회 |
| **배포당 파일 수** | **20,000개** | 약 500개 (한도의 2.5%) |
| **방문자 카운터 (오늘/누적)** | 외부 정적 JSON API (`abacus`) | **Cloudflare 한도 0% 소모** |

---

## 2. 4대 검색엔진 등록 절차 (구글 · 네이버 · 다음 · 야후/Bing)

> **인증 태그 등록 방법 (공통):** Cloudflare Pages 대시보드 (`aifitcheck` → **설정 → 환경 변수 → 프로덕션**)에 아래 환경 변수를 넣고 **다시 배포(Retry deployment)**하면 `<head>`에 자동 반영됩니다.

### ① Google Search Console (구글 + **야후 재팬 Yahoo! JAPAN** 동시 반영)
- 접속: https://search.google.com/search-console
1. **속성 추가** → **URL 접두어**에 `https://aifitcheck.pages.dev` (또는 커스텀 도메인) 입력
2. **HTML 태그** 방식 선택 → `content="여기의_값"` 문자열만 복사
3. Cloudflare Pages 환경 변수 추가:
   - `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` = `복사한 값`
4. 재배포 후 Search Console에서 **확인** 클릭
5. 좌측 **Sitemaps** 메뉴 → `sitemap.xml` 제출!
*(※ 일본 Yahoo! JAPAN은 Google 검색 인덱스를 사용하므로 구글 등록 시 자동 반영됩니다.)*

### ② 네이버 서치어드바이저 (Naver)
- 접속: https://searchadvisor.naver.com
1. **웹마스터 도구** → 사이트 추가 (`https://aifitcheck.pages.dev`)
2. **HTML 태그** 선택 → `content="여기의_값"` 문자열만 복사
3. Cloudflare Pages 환경 변수 추가:
   - `NEXT_PUBLIC_NAVER_SITE_VERIFICATION` = `복사한 값`
4. 재배포 후 **소유확인** 클릭
5. 좌측 **요청** 메뉴에서 아래 2개를 모두 제출:
   - **사이트맵 제출:** `https://aifitcheck.pages.dev/sitemap.xml`
   - **RSS 제출:** `https://aifitcheck.pages.dev/rss.xml` *(빌드 시 자동 생성!)*
6. **검증 → robots.txt**에서 `수집요청` 클릭

### ③ 다음(Daum) 검색등록
- 접속: https://register.search.daum.net/index.daum
1. **신규 등록하기** → **사이트 검색** 선택
2. URL 입력: `https://aifitcheck.pages.dev/ko/`
3. 별도 메타 태그 없이 사이트 제목·설명·이메일 입력 후 제출 (보통 3~7일 내 반영)

### ④ Bing 웹마스터 도구 (**글로벌 야후 Yahoo! Search** 자동 연동)
- 접속: https://www.bing.com/webmasters
1. **방법 A (10초 컷):** Google Search Console 인증 완료 후 **Google Search Console에서 가져오기(Import)** 클릭 → 소유권 확인 + 사이트맵까지 한 번에 자동 완료!
2. **방법 B (직접 인증):** 메타 태그의 `msvalidate.01` 값을 복사해 Cloudflare 환경 변수 추가:
   - `NEXT_PUBLIC_BING_SITE_VERIFICATION` = `복사한 값`
3. 사이트맵 제출: `https://aifitcheck.pages.dev/sitemap.xml`
*(※ 글로벌 Yahoo! Search는 Bing 검색 인덱스를 그대로 사용하므로 Bing 등록 시 야후 검색에 자동 노출됩니다.)*

---

## 3. Google AdSense 승인 준비 및 체크리스트

> **필수 확인사항 (도메인 정책):**
> Google AdSense는 `.pages.dev` 같은 공용 서브도메인을 정책상 승인하지 않습니다. **AdSense 신청 전 반드시 본인 소유 커스텀 도메인**(예: `aifitcheck.com`, Cloudflare Registrar 기준 원가 약 $10/년)을 구매해 Cloudflare Pages → **사용자 지정 도메인**에 연결하고, Cloudflare 환경 변수 `NEXT_PUBLIC_SITE_URL=https://aifitcheck.com`을 설정해 재배포하세요.

### 이미 완료된 애드센스 승인 최적화 항목
- [x] **필수 신뢰 페이지 4종 (4개 국어 16페이지):** `/about/`, `/privacy/`, `/disclaimer/`, `/contact/`
- [x] **고부가가치 텍스트 콘텐츠 & FAQ:** 메인 SEO 가이드, 클라우드 AI 가이드, 기기 78종 + 모델 29종 고유 해설 페이지 (총 458페이지)
- [x] **승인 전 빈 광고 박스 자동 숨김:** `NEXT_PUBLIC_ADSENSE_CLIENT_ID`가 비어 있을 때는 빈 회색 "Sponsored Slot" 박스를 렌더링하지 않아 *"제작 중 / 가치 없는 인벤토리"* 거절 위험 차단
- [x] **승인 후 CLS = 0.00 자동 전환:** `NEXT_PUBLIC_ADSENSE_CLIENT_ID` 입력 시 `<head>` AdSense 스크립트 + `<meta name="google-adsense-account">` + 고정 높이(`100px`/`250px`) `<ins class="adsbygoogle">` 자동 활성화

### 애드센스 신청 및 활성화 2단계
1. 커스텀 도메인 연결 후 https://www.google.com/adsense 에서 사이트 추가 (`ca-pub-XXXXXXXXXXXXXXXX` 발급)
2. 아래 2곳만 업데이트 후 푸시:
   - Cloudflare Pages 환경 변수: `NEXT_PUBLIC_ADSENSE_CLIENT_ID` = `ca-pub-XXXXXXXXXXXXXXXX`
   - `public/ads.txt`: `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0` 주석 해제 후 저장
