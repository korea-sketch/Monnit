# Gemini 전용 전환 · /ops 회사명 클릭 상세 — 적용 안내 (2026-11-23)

## 1. /ops 「접수·견적 진행」 — 회사명을 누르면 접수 내용이 그 자리에 펼쳐집니다
- 회사명(점선 밑줄)을 누르면 담당 · 연락 · 산업·시설 · 규모·시점 · 기준 과제 · 추가 관심 · 목표 · 메모 · 유입 · 마케팅 동의와 보낸 메일 목록이 바로 보입니다. 다시 누르면 접힙니다.
- 맞춤 제안서 접수가 있는 건은 이메일(없으면 전화번호)로 가장 최근 접수를 찾아 채웁니다. 없는 건(수기·전화 등)은 접수 원장에 있는 값만 보여 줍니다.
- 바꾼 파일: `server/functions/_ops_ui.mjs`, `ui/ops-app.html`, `server/functions/proposal-admin.mjs`(POST `/ops/proposals/job` 추가 — 읽기 전용)

## 2. 사이트 AI 를 Gemini 로만 — Claude 호출 제거
- 제안서 문안, 재생성 검토, 영업 인사이트, 「대화로 신청」, 기술지원 챗봇, 맞견적 견적서 판독이 모두 `GEMINI_API_KEY` 로만 동작합니다.
- `server/lib/proposal/claudeguard.mjs` 는 삭제하고 `server/lib/proposal/gemini.mjs` 를 새로 넣었습니다.

### 배포 전에 확인할 것
1. **저장소에서 `server/lib/proposal/claudeguard.mjs` 를 지워 주세요.** (zip 을 덮어쓰는 것만으로는 지워지지 않습니다. 남아 있어도 불리지는 않습니다.)
2. `GEMINI_API_KEY` 가 **두 곳 모두**에 있어야 합니다.
   - Cloudflare → Variables and Secrets
   - GitHub → Settings → Secrets and variables → Actions (제안서 PDF 는 GitHub Actions 가 만들기 때문입니다)
   키가 없으면 제안서는 템플릿 문안으로 나갑니다.
3. 이제 쓰지 않는 변수(지워도 됩니다): `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID`, `AI_PROVIDER`, `CLAUDE_PAUSE_HOURS`, `PROPOSAL_CHAT_MODEL`
4. 제안서 문안 모델은 `PROPOSAL_AI_MODEL` 이 `gemini-…` 일 때만 적용되고, 없으면 `GEMINI_MODEL`(기본 `gemini-3.5-flash-lite`)을 씁니다.
