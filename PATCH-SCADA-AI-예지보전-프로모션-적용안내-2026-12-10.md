# SCADA·HMI AI 예지보전 프로모션 추가 — 적용 안내 (2026-12-10)

원본: `SCADA_AI_예지보전_웹페이지_최종_수정본_v12` (index.html + 이미지 5장)

## 어디에 보이나
- **프로모션 목록** `/promotions` — 맨 앞 카드 「SCADA 시스템에 AI 예지보전을 더하다」 (app.js `BUILTIN_PROMOS`, id `scada`, order 0)
- **홈 상단 프로모션 배너** — 두 번째 슬라이드 (index.html `#hpPromoBar`)
- **랜딩 주소** `https://monnit.co.kr/promo/scada/` (짧은 주소 `/scada`, `/promotions/scada`, `/promo-scada.html` → 301)

## 바뀐 파일
| 파일 | 내용 |
|---|---|
| `promo-scada.html` (신규) | v12 페이지 원본 + 사이트 공통 요소. build.js 가 `promo/scada/index.html` 로 복사 |
| `promo/scada/index.html` (신규) | 위 파일 사본 (빌드 결과와 동일) |
| `images/promo-scada/*` (신규) | v12 이미지 5장. 아이콘 2장은 1254px → 256px 로 축소(약 1.2MB → 47KB) |
| `images/promo-scada.webp` · `.jpg` (신규) | 프로모션 카드 썸네일(1200×675) · 공유용 og 이미지(1200×630) |
| `app.js` | BUILTIN_PROMOS 에 `scada` 추가 |
| `index.html` | 홈 배너 슬라이드 추가, `app.js?v=222` 로 캐시 갱신 |
| `build.js` | `/promo/scada` 사본 생성, 스크립트 점검 목록·sitemap·llms.txt 에 추가 |
| `_redirects` · `_headers` | `/promo/scada` 라우팅(와일드카드보다 위) · no-cache |
| `sitemap.xml` · `llms.txt` | `/promo/scada/` 추가 |
| `server/functions/health.mjs` | 상태 점검에 `/promo/scada/` 추가 |

## v12 원본에서 손본 부분 (디자인·문구는 그대로)
1. **문의 폼** — 원래는 메일 앱(mailto)만 열었음 → 다른 프로모션과 같은 `/api/lead` 접수로 연결
   (원장·먼데이·담당자 메일·고객 접수확인 메일). 서버 실패 시 StaticForms → Web3Forms → 메일 앱 순.
   접점 `promo_scada`, 관심분야 「공장 설비 예지보전 (SCADA·HMI 연동)」 → 먼데이 「공장 설비 컨설팅」 라벨.
2. **React 스크립트 주소** — `unpkg.com` 은 사이트 보안 정책(CSP)에서 막혀 제목 애니메이션이 안 돌기 때문에
   허용된 `cdn.jsdelivr.net` 으로 변경 (GSAP 은 원래 jsDelivr).
3. **이미지 경로** — 작성 PC 경로(`file:///C:/Users/...`) 제거, `/images/promo-scada/` 절대 경로로.
4. **head** — canonical·og·파비콘, 쿠키 동의/GTM/GA4(`monnit-consent.js`), 입력 검증·리드·행동 기록 스크립트 추가.
5. 하단 MONNIT KOREA 로고 → 사이트 홈 링크, 폼 안내 문구에 개인정보처리방침 링크.

## 내리기
app.js `BUILTIN_PROMOS` 의 `scada` 항목에 `end` 날짜를 넣거나 항목을 지우고, index.html 배너 슬라이드(`data-promo="scada"`)를 지웁니다.

## 추가 수정 (2026-12-10 오후)
- 하단 로고를 MONNIT KR 로고 이미지(`images/promo-scada/monnit-kr-logo.png`, 배경 없음)로 교체 — 누르면 홈(`/`)으로 이동
- 하단 오른쪽에 「← 모넷코리아 홈페이지로 돌아가기」 버튼 추가 (모바일은 전체 폭)
- 바뀐 파일: `promo-scada.html`, `promo/scada/index.html`, `images/promo-scada/monnit-kr-logo.png`(신규)

## 단독 랜딩 전환 · 최적화 · 점검 (2026-12-10 저녁)
**방향 변경**: /promotions 목록 카드와 홈 배너 슬라이드에서 뺐습니다. `/promo/scada/` 단독 랜딩으로만 씁니다(광고·직접 링크용).
기능 연결(접수·먼데이·메일·전환 신호)과 사이트맵·llms.txt 색인은 그대로 둡니다.

### 바뀐 파일
- `promo-scada.html`, `promo/scada/index.html` — 아래 최적화
- `images/promo-scada/*.webp` (신규 8장: hero-network, solution-*, click-*) — 본문 base64 이미지를 파일로 분리
- `images/promo-scada.webp` 삭제 (프로모션 카드 썸네일 — 더는 안 씀)
- `app.js` — BUILTIN_PROMOS 의 `scada` 항목 삭제
- `index.html` — 홈 배너 슬라이드 삭제, `app.js?v=223`
- `build.js` — 주석만(단독 랜딩)

### 최적화
- 페이지 크기 1.0MB → 약 110KB (이미지 분리 + 화면 밖 이미지 지연 로드, 첫 화면 이미지는 우선 로드)
- React·ReactDOM(CDN 2개, 약 140KB) 제거 — 제목 글자 애니메이션은 같은 동작을 GSAP 만으로 구현. GSAP 이 못 떠도 제목은 그대로 보임
- 글꼴: 사이트 Pretendard(가변)를 실제로 불러옴. 기존 선언 이름(`Pretendard`)이 사이트 글꼴 이름(`Pretendard Variable`)과 달라 대체 글꼴로 보이던 것
- SEO: robots·keywords·og:image:alt, 구조화 데이터(WebPage·BreadcrumbList·Service·HowTo 6단계·Organization)
- 전환 신호: CTA·전화·블로그·홈 이동 클릭 → dataLayer `scada_cta_click` (GTM 에서 트리거로 사용 가능). 접수는 `lead_contact`·`lead_submit`, 메타 Lead(픽셀+CAPI 같은 이벤트 ID)
- 모바일: 제목이 단어 중간에서 줄바꿈되던 것, 줄바꿈 숨김 시 단어가 붙던 것(22곳), 전화번호 줄바꿈, 입력칸 16px(iOS 확대 방지), 자동완성·키패드 종류
- 오류: 입력 오류 안내가 흰 배경에 연분홍이라 안 보이던 것 → 빨강

### 점검 결과 (로컬 서버 + 실제 lead.mjs, 외부 서비스는 가짜 응답)
브라우저 폼 제출 → /api/lead 204 → 리드 원장 기록 → 먼데이 리드 보드(관심분야 「공장 설비 컨설팅」, 접수 구분 「프로모션 신청」, 채널 「메타」)·프로젝트 보드·연락처 → 담당자 메일(1015@·0702yeom@) → 고객 접수 확인 메일(scada 문구) → 메타 CAPI Lead.
GTM·GA4·실제 발송은 운영 환경에서만 확인 가능.
