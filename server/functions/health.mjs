/** 사이트·폼 상시 감시 (15분 주기)
 *  광고가 도는 동안 신청 폼이 죽으면 광고비가 전액 낭비된다. 그 공백을 없앤다. */
import { append, set, get } from './_store.mjs';
import { runOnce as backfillOnce } from './_backfill.mjs';
import { syncOnce as mondaySyncOnce } from './_monday_sync.mjs';   /* 리드 원장 ↔ 먼데이 자동 맞춤 (2026-10-28) */
import { remindOnce as mondayRemindOnce } from './_monday_remind.mjs';   /* 기록 후 3시간 응대 없는 리드 알림 (2026-12-09) */
import { withMust } from './_staffto.mjs';
import { sendBrevo } from './_route.mjs';

export const config = { schedule: '*/15 * * * *' };

const SITE = 'https://monnit.co.kr';
/* 사이트 장애 알림 수신자. 접수 알림과 같은 스위치를 쓴다.
   다만 Web3Forms 로 나가는 경로는 키에 등록된 주소로만 가므로,
   실제로 주소를 바꾸려면 Brevo 경로(_notify.mjs)를 타야 한다. */
/* 키·개인 주소를 코드에 두지 않는다 (2026-09-18) — 없으면 그 경로를 건너뛴다 */
const ALERT_TO = process.env.NOTIFY_TO || 'korea@monnit.com';
const WEB3FORMS_KEY = process.env.WEB3FORMS_KEY || '';

const PAGES = [
  { path: '/promo/consulting', name: '광고 랜딩(예지보전)', must: ['id="apply"', 'monnit-lead.js', 'GTM-T8H73VW'] },
  { path: '/promo/proposal',   name: '광고 랜딩(제안가이드)', must: ['id="fmForm"', 'monnit-lead.js', 'GTM-T8H73VW'] },
  /* 온도 감시 랜딩 — 이미지 11장과 제안서 3종이 함께 걸려 있어 깨질 구석이 많다.
     og-image 경로를 함께 보는 이유: 이미지 폴더를 통째로 안 올리면 페이지는
     멀쩡히 뜨는데 사진만 전부 빈칸이 된다. 그 상태로 광고가 계속 돈다. */
  { path: '/promo/temperature', name: '광고 랜딩(온도감시)',
    must: ['id="fmForm"', 'monnit-lead.js', 'GTM-T8H73VW', '/images/temp-packages/og-image.jpg'] },
  /* Modbus 백서 랜딩 — 백서 신청 폼과 공통 스크립트가 살아 있는지 본다.
     이 페이지는 1MB 단일 HTML 이라 배포가 잘리면 폼만 조용히 사라진다. */
  { path: '/promo/modbus',     name: '광고 랜딩(Modbus백서)',
    must: ['wpForm-main', 'monnit-lead.js', 'GTM-T8H73VW', 'sendpw'] },  /* 2026-10-02 폼 id 는 wpForm-main (wpForm-hero 는 없어 늘 「깨짐」으로 잡히던 것) */
  /* 2026-11-02 — 건물 원격 통합 관제 랜딩. 영상·폼·리드 스크립트 중 하나라도 빠지면 빨간불.
     영상 경로를 함께 보는 이유: videos/ 를 안 올리면 페이지는 뜨는데 히어로가 빈 화면이 된다. */
  { path: '/promo/remote/',    name: '광고 랜딩(원격 통합 관제)',
    must: ['id="inq"', 'monnit-lead.js', 'GTM-T8H73VW', '/videos/promo-remote.mp4', 'promo_remote'] },
  /* 2026-12-10 — SCADA·HMI AI 예지보전 랜딩. 1MB 단일 HTML 이라 배포가 잘리면 폼·리드 스크립트가 조용히 사라진다. */
  { path: '/promo/scada/',     name: '프로모션 랜딩(SCADA AI 예지보전)',
    must: ['id="inquiry-form"', 'monnit-lead.js', 'GTM-T8H73VW', 'promo_scada'] },
  { path: '/promo/fab-utility/', name: '프로모션 랜딩(팹 유틸리티 AI 예지보전)',
    must: ['id="inquiry-form"', 'monnit-lead.js', 'GTM-T8H73VW', 'promo_fab_utility'] },
<<<<<<< HEAD
  /* 2026-12-22 — 직링크 전용 단독 랜딩 4종(바이오·공장·보험·공조). /promo/knowhow 는 /factory/ 로 이동.
     noindex 가 빠지면 홈에서 숨긴 페이지가 검색에 노출되므로 함께 확인한다. 리포트 PDF 경로가 빠져도 빨간불. */
  { path: '/bio/',             name: '단독 랜딩(바이오 사례 리포트)',
    must: ['id="inquiry-form"', 'monnit-lead.js', 'GTM-T8H73VW', 'promo_pharma', 'noindex', '/files/bio-cdmo-case-analysis-report.pdf'] },
  { path: '/factory/',         name: '단독 랜딩(공장장 노하우 데이터 승계)',
    must: ['id="inquiry-form"', 'monnit-lead.js', 'GTM-T8H73VW', 'promo_knowhow', 'noindex', '/files/knowhow-retention-sensor-proposal.pdf'] },
  { path: '/insurance/',       name: '단독 랜딩(보험업 IoT 리포트)',
    must: ['id="inquiry-form"', 'monnit-lead.js', 'GTM-T8H73VW', 'promo_insurance', 'noindex', '/files/insurance-iot-data-case-report.pdf'] },
  { path: '/hvac/',            name: '단독 랜딩(HVAC 적용 사례 리포트)',
    must: ['id="inquiry-form"', 'monnit-lead.js', 'GTM-T8H73VW', 'promo_hvac', 'noindex', '/files/hvac-case-analysis-report.pdf'] },
  { path: '/files/bio-cdmo-case-analysis-report.pdf', name: '바이오 리포트 PDF', must: [], binary: true },
  { path: '/files/knowhow-retention-sensor-proposal.pdf', name: '공장 제안서 PDF', must: [], binary: true },
  { path: '/files/insurance-iot-data-case-report.pdf', name: '보험 리포트 PDF', must: [], binary: true },
  { path: '/files/hvac-case-analysis-report.pdf', name: 'HVAC 리포트 PDF', must: [], binary: true },
=======
  { path: '/promo/knowhow/',   name: '프로모션 랜딩(공장장 노하우 데이터 승계)',
    must: ['id="inquiry-form"', 'monnit-lead.js', 'GTM-T8H73VW', 'promo_knowhow'] },
>>>>>>> 35bd455a62fbe58a497544782f46032103df6687
  /* 2026-10-02 추가 — 긴급 경보 알리미 광고 랜딩 · 맞춤 제안서 */
  { path: '/promo/alarm/',     name: '광고 랜딩(긴급 경보 알리미)', must: ['taBuilderForm', 'monnit-send.js', 'GTM-T8H73VW'] },
  { path: '/proposal/',        name: '맞춤 제안서',          must: ['id="ppRoot"', 'id="ppCta"', 'GTM-T8H73VW'] },
  /* 2026-12-17 — 바로견적(항목 선택 → 견적서 메일). 항목 목록·보내기 버튼·화면 스크립트·리드 스크립트 중 하나라도 빠지면 빨간불
     (2026-11-16 맞견적 기준 id="file"·id="inq"·/js/match.js 는 새 페이지에 없어 늘 「깨짐」으로 잡혔다) */
  { path: '/match/',           name: '바로견적',            must: ['id="itemList"', 'id="sendBtn"', '/js/match-quote.js', 'monnit-lead.js', 'GTM-T8H73VW'] },
  /* 2026-10-04 — 메일·제안서가 쓰는 이미지가 배포에서 빠져도 아무도 몰랐다(메일 로고 깨짐). 파일이 실제로 뜨는지 본다 */
  { path: '/assets/brand/monnit-korea-white-480.png', name: '메일 로고 이미지', must: [], binary: true },
  { path: '/email/images/case-fire.jpg',              name: '알리미 메일 이미지', must: [], binary: true },
  { path: '/',                 name: '홈',                  must: ['mk-leadForm', 'monnit-lead.js', 'GTM-T8H73VW'] },
  { path: '/contact',          name: '문의 페이지',          must: ['GTM-T8H73VW'] }
];

async function checkPage(p) {
  const t0 = Date.now();
  const r = { name: p.name, path: p.path, ok: false, status: 0, ms: 0, missing: [] };
  try {
    const res = await fetch(SITE + p.path, {
      headers: { 'user-agent': 'MonnitHealthCheck/1.0' },
      signal: AbortSignal.timeout(12000)
    });
    r.status = res.status;
    r.ms = Date.now() - t0;
    /* 이미지 등 binary 는 상태 코드만 본다 — 본문을 글자로 풀면 CPU 만 쓴다 */
    if (p.binary || !(p.must && p.must.length)) { try { await res.body?.cancel(); } catch (e) { /* 무시 */ } r.missing = []; }
    else { const html = await res.text(); r.missing = p.must.filter(m => html.indexOf(m) === -1); }
    r.ok = res.ok && r.missing.length === 0;
  } catch (e) {
    r.ms = Date.now() - t0;
    r.error = String(e?.message || e).slice(0, 120);
  }
  return r;
}

async function checkBackend() {
  const r = { name: '폼 전송 백엔드', ok: false, status: 0 };
  try {
    const res = await fetch('https://api.staticforms.dev/submit', { method: 'OPTIONS', signal: AbortSignal.timeout(8000) });
    r.status = res.status;
    r.ok = res.status < 500;
  } catch (e) { r.error = String(e?.message || e).slice(0, 120); }
  return r;
}

/* 대화 AI(무료 Gemini) 상태 — 정지 파일이 있으면 통합 관제 「사이트 상태」에 빨간 점으로 뜬다.
   맞춤 제안서 관제(/ops/proposals)에만 팝업이 있으면 /ops 만 보는 날은 모른다. (2026-09-19) */
export async function checkChatAI() {
  const r = { name: '대화 AI(무료 Gemini)', ok: true };
  try {
    const halt = JSON.parse(await get('proposals', 'ai/halt.json') || 'null');
    if (halt) { r.ok = false; r.error = 'AI 정지 — ' + (halt.reason || '') + ' · /ops/proposals 에서 「AI 다시 시도」'; r.name += ' — 정지(' + (halt.reason || '') + ')'; return r; }
    const le = JSON.parse(await get('proposals', 'ai/last-error.json') || 'null');
    if (le && (Number(le.n) || 0) >= 3 && Date.now() - Date.parse(le.at) < 3600000) { r.ok = false; r.error = 'AI 호출 ' + le.n + '회 연속 실패 HTTP ' + le.status; r.name += ' — 연속 실패 ' + le.n + '회'; return r; }
    const m = JSON.parse(await get('proposals', 'ai/gemini-model.json') || 'null');
    if (m && m.model) r.name += ' · ' + m.model;
  } catch (e) { /* 저장소 문제는 다른 항목이 잡는다 */ }
  return r;
}

async function alertMail(fails) {
  const lines = fails.map(f =>
    `· ${f.name} (${f.path || '-'}) — ${f.error ? '응답 없음: ' + f.error
      : f.status >= 400 ? 'HTTP ' + f.status
      : (f.missing?.length) ? '누락: ' + f.missing.join(', ') : '이상'}`).join('\n');
  /* 장애 경보도 1015@ 무조건 (2026-10-28) — 받는 사람을 우리가 정할 수 있는 Brevo 로 먼저 보낸다 */
  try {
    const b = await sendBrevo({
      to: withMust(ALERT_TO), subject: `[모넷·경보] 사이트 점검 이상 ${fails.length}건`,
      fields: { '점검 시각': new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }), '이상 항목': lines,
        '조치': '광고가 계속 집행 중입니다. 신청 폼이 정상인지 즉시 확인해 주세요.' }
    });
    if (b && b.ok) return;   /* 나갔으면 예비 경로(Web3Forms)는 쓰지 않는다 — 중복 방지 */
  } catch (e) {}
  if (!WEB3FORMS_KEY) return;
  try {
    await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        subject: `[모넷·경보] 사이트 점검 이상 ${fails.length}건`,
        from_name: 'Monnit 사이트 감시',
        email: ALERT_TO,
        점검시각: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
        이상항목: lines,
        조치: '광고가 계속 집행 중입니다. 신청 폼이 정상인지 즉시 확인해 주세요.'
      })
    });
  } catch (e) {}
}

export default async () => {
  /* 밀린 접수 1회 자동 발송 — 배포 직후 한 번만 돈다. 실패해도 감시는 계속한다. */
  try { await backfillOnce(); } catch (e) {}
  /* 리드 원장에 있는데 먼데이 「리드 원장 (Lead CRM)」에 없는 접수를 채운다 — 15분마다 (2026-10-28) */
  try { const r = await mondaySyncOnce(); if (r && (r.created || (r.failed && r.failed.length))) await append('ops', 'monday-sync-' + new Date().toISOString().slice(0, 7) + '.jsonl', { ts: new Date().toISOString(), ...r }); } catch (e) {}

  /* 기록 후 3시간이 지나도록 응대(업데이트·단계 변경)가 없는 리드 → 먼데이 알림 + 메일 (2026-12-09) */
  try { const r = await mondayRemindOnce(); if (r && (r.due || r.error)) await append('ops', 'monday-remind-' + new Date().toISOString().slice(0, 7) + '.jsonl', { ts: new Date().toISOString(), ...r }); } catch (e) {}

  const results = [];
  for (const p of PAGES) results.push(await checkPage(p));
  results.push(await checkBackend());
  results.push(await checkChatAI());

  const fails = results.filter(r => !r.ok);
  const snap = { ts: new Date().toISOString(), ok: fails.length === 0, fail_count: fails.length, results };

  const day = new Intl.DateTimeFormat('en-CA',
    { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  await append('health', day + '.jsonl', snap);
  await set('health', 'latest.json', JSON.stringify(snap));

  /* 상태가 바뀔 때만 알린다 — 같은 장애로 15분마다 오지 않게 */
  const sig = fails.map(f => f.name).sort().join('|');
  const prev = await get('health', 'alerted.txt');
  if (fails.length && prev !== sig) { await alertMail(fails); await set('health', 'alerted.txt', sig); }
  if (!fails.length && prev) await set('health', 'alerted.txt', '');

  return new Response(JSON.stringify(snap), { headers: { 'content-type': 'application/json' } });
};
