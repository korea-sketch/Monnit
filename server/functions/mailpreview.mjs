/** 알리미 자동 응답 메일 미리보기 · 테스트 발송
 *
 *  폼을 실제로 넣어보지 않고도 무엇이 나가는지 확인할 수 있어야 한다.
 *  문구를 고치고 배포한 뒤 여기서 한 번 열어보는 것이 마지막 점검이다.
 *
 *  ── 쓰는 법 ────────────────────────────────────────────────────────
 *    미리보기   GET /api/mailpreview?p=fire
 *               p = fire | power | alarm | water  (기본 alarm)
 *               &name=홍길동 을 붙이면 인사말이 바뀐다
 *
 *    테스트발송 GET /api/mailpreview?p=fire&to=내주소@회사.com&t=<MAIL_PREVIEW_TOKEN>
 *               토큰이 맞아야만 실제로 나간다. 없으면 400.
 *
 *  본문은 우리가 광고에 쓰는 소개 내용이라 미리보기 자체는 비밀이 아니다.
 *  다만 발송은 남용될 수 있으므로 토큰으로 잠근다. 검색엔진에는 노출하지 않는다.
 */
import { renderEmail, sendAlarmReply, configured } from './_alarmmail.mjs';
import { renderAck, ACK_KINDS } from './_leadack.mjs';   /* 접수 확인 메일 미리보기 (2026-12-10) */
import EQ from './_eq.js';                /* 토큰은 상수시간으로 비교 (2026-09-18) */

export const config = { path: '/api/mailpreview' };

const TOKEN = process.env.MAIL_PREVIEW_TOKEN || '';

export default async (req) => {
  const u = new URL(req.url);
  const p = (u.searchParams.get('p') || 'alarm').trim();
  const to = (u.searchParams.get('to') || '').trim();
  const name = (u.searchParams.get('name') || '홍길동').trim();
  const origin = u.origin;

  const H = {
    'X-Robots-Tag': 'noindex, nofollow',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    /* 메일 본문을 그대로 화면에 띄우는 곳 — 스크립트는 아예 못 돌게 한다. (2026-09-19) */
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https: data:; font-src 'self' https: data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  };
  const json = (code, obj) =>
    new Response(JSON.stringify(obj, null, 2), { status: code, headers: { ...H, 'Content-Type': 'application/json; charset=utf-8' } });

  /* 설정 점검용 — 키가 꽂혀 있는지, 어디로 나가는지 */
  if (u.searchParams.get('status') != null) return json(200, configured());

  /* 접수 확인 메일 미리보기 (2026-12-10) — GET /api/mailpreview?ack=scada
     ack = scada | consulting | visit | promo | residence | church | doc_bio | doc_factory | doc_insurance | doc_hvac | doc_fab | general. 발송은 하지 않는다(미리보기 전용). */
  const ack = (u.searchParams.get('ack') || '').trim();
  if (ack) {
    if (!ACK_KINDS.includes(ack)) return json(400, { ok: false, error: 'ack 는 ' + ACK_KINDS.join(' · ') + ' 중 하나여야 합니다.' });
    const r = renderAck(ack, { name, company: '(예시) 모넷산업', interest: ack === 'visit' ? '예지보전 현장 진단 · 12월 15일(월) 10:00 · V-0000' : '(예시) 접수 내용', ts: new Date().toISOString(), origin });
    const bar = `<div style="background:#0F2B5B;color:#fff;padding:10px 16px;font:13px/1.5 -apple-system,'Apple SD Gothic Neo',sans-serif"><b>미리보기</b> · 제목: ${r.subject.replace(/</g, '&lt;')} · 종류: ${ack}</div>`;
    return new Response(`<!doctype html><meta charset="utf-8"><body style="margin:0">${bar}<div style="padding:20px">${r.html}</div></body>`, { status: 200, headers: { ...H, 'Content-Type': 'text/html; charset=utf-8' } });
  }

  try {
    if (to) {
      if (!TOKEN) return json(400, { ok: false, error: 'MAIL_PREVIEW_TOKEN 환경변수가 없어 테스트 발송이 잠겨 있습니다.' });
      if (!EQ.eq(u.searchParams.get('t'), TOKEN)) return json(403, { ok: false, error: '토큰이 맞지 않습니다.' });
      const r = await sendAlarmReply({ product: p, email: to, name, origin });
      return json(200, { ok: !!r.sent, ...r, to });
    }

    const { subject, html } = await renderEmail(p, { CUSTOMER_NAME: name, SITE_ORIGIN: origin });

    /* 제목은 브라우저에서 안 보이므로 본문 맨 위에 한 줄 얹어 준다.
       예전 코드는 <body ...> 앞에 막대를 끼워 넣은 뒤 곧바로 같은 문자열을
       다시 지우고 있어서(두 번째 replace 가 첫 번째를 되돌렸다) 막대가
       한 번도 보이지 않았다. 여는 <body ...> 태그 "뒤"에 넣는 것이 맞다 —
       <body> 바깥의 요소는 브라우저가 body 안으로 옮겨 버려 배경색이 깨진다. */
    const bar = `<div style="background:#0F2B5B;color:#fff;padding:10px 16px;font:13px/1.5 -apple-system,'Apple SD Gothic Neo',sans-serif">`
      + `<b>미리보기</b> · 제목: ${subject.replace(/</g, '&lt;')} · 제품키: ${p}</div>`;
    const shown = html.replace(/<body\b[^>]*>/i, m => m + bar);

    return new Response(shown, {
      status: 200,
      headers: { ...H, 'Content-Type': 'text/html; charset=utf-8' }
    });
  } catch (e) {
    return json(400, { ok: false, error: String((e && e.message) || e), hint: 'p 는 fire · power · alarm · water 중 하나여야 합니다.' });
  }
};
