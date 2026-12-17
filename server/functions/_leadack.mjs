/** 접수 확인 메일 — 고객에게, 모든 문의·프로모션 신청 공통 (2026-12-10)
 *
 *  ── 왜 필요한가 ─────────────────────────────────────────────────────
 *  2026-12-10 점검 때 접점별로 고객이 무엇을 받는지 다시 확인했다.
 *    · 알리미 4종          → _alarmmail.mjs (제품 소개 메일)
 *    · 기술지원·원격 관제  → _supportmail.mjs (접수 확인)
 *    · IoT몰·제품몰 견적   → _mall.mjs (접수 확인)
 *    · 백서·자료 신청      → sendpw.js (자료 링크)
 *    · 컨설팅 무경험       → sendguide.js (가이드)
 *    · 맞춤 제안서         → 제안서 시스템 자체 메일
 *  그 밖의 접수 — SCADA 프로모션, 컨설팅 유경험, 현장 진단 예약, 알리미 사전예약·프로모션 신청(커스텀),
 *  레지던스, 교회, 홈·문의 페이지 상담 — 은 담당자에게만 메일이 가고 고객에게는 아무것도 가지 않았다.
 *  이 모듈이 그 빈자리만 채운다. 위 목록에 해당하는 접수에는 보내지 않는다(두 통이 되지 않게).
 *
 *  · 절대 throw 하지 않는다 — 메일 실패가 접수를 막으면 안 된다
 *  · 문의 접수(contact)에만 보낸다. 자료 신청·구독은 각자의 경로가 있다
 *  · 시간 약속은 페이지에 이미 적어 둔 것(컨설팅 3~4영업일)만 쓴다
 *  · 답장 주소는 korea@monnit.com — 고객이 답장하면 같은 건으로 이어진다
 *
 *  환경변수
 *    BREVO_API_KEY    없으면 조용히 건너뛴다 (접수는 그대로 성공)
 *    MAIL_FROM        보내는 주소 (기본 no-reply@monnit.co.kr)
 *    LEAD_ACK_OFF     '1' 이면 끈다 (긴급 차단용)
 *    SITE_ORIGIN      메일 속 링크 기준 (기본 https://monnit.co.kr)
 */
import { productsOf } from './_alarmmail.mjs';
import { supportKind } from './_supportmail.mjs';
import { kindOf, isGuideLead } from './_route.mjs';
import { isQuickQuote } from './_quickquote.mjs';

const env = (k, d = '') => {
  try { const v = globalThis.__MNK_ENV_GET && globalThis.__MNK_ENV_GET(k); if (v != null && v !== '') return v; } catch (e) { /* 무시 */ }
  const v = process.env[k];
  return v == null || v === '' ? d : v;
};
const SENDER = () => ({ name: '모넷코리아', email: env('MAIL_FROM', 'no-reply@monnit.co.kr') });
const REPLY_TO = { name: '모넷코리아', email: 'korea@monnit.com' };
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[A-Za-z]{2,}$/;
const escH = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ── 접점별 문구 ─────────────────────────────────────────────────── */
const KINDS = {
  scada: {
    head: 'SCADA·HMI AI 예지보전 문의를 받았습니다',
    steps: ['담당자가 운영 중인 SCADA·HMI 환경과 대상 설비를 확인합니다.',
      '기존 시스템과의 연동 방식(Modbus 등)과 센서 구성을 검토해 안내드립니다.',
      '필요하면 현장 진단 일정을 함께 정합니다.'],
    link: ['/promo/scada/', 'SCADA AI 예지보전 소개 다시 보기']
  },
  consulting: {
    head: '회전설비 AI 예지보전 무료 체험 신청을 받았습니다',
    steps: ['담당 엔지니어가 남겨 주신 설비·라인 정보를 검토합니다.',
      '영업일 기준 3~4일 이내에 남겨 주신 연락처로 연락드립니다.',
      '현장 진단 일정과 체험 범위를 함께 정합니다.'],
    link: ['/visit', '현장 진단 일정 먼저 예약하기']
  },
  visit: {
    head: '예지보전 현장 진단 예약을 받았습니다',
    steps: ['담당자가 예약 일정과 방문지·대상 설비를 확인합니다.',
      '확인 후 남겨 주신 연락처로 방문 일정을 확정해 드립니다.',
      '일정 변경이 필요하시면 이 메일에 답장으로 알려 주세요.']
  },
  promo: {
    head: '프로모션 신청을 받았습니다',
    steps: ['담당자가 신청 내용과 설치 환경을 확인합니다.',
      '남겨 주신 연락처로 구성과 프로모션 조건을 안내드립니다.']
  },
  residence: {
    head: '객실 누수 고민 접수를 받았습니다',
    steps: ['담당자가 남겨 주신 객실 수와 고민 내용을 확인합니다.',
      '객실 구조에 맞는 물 넘침 감지 구성을 안내드립니다.']
  },
  church: {
    head: '교회 시설 안전 문의를 받았습니다',
    steps: ['담당자가 문의 내용과 시설 규모를 확인합니다.',
      '남겨 주신 연락처로 필요한 구성과 비용을 안내드립니다.']
  },
  general: {
    head: '문의를 받았습니다',
    steps: ['담당자가 문의 내용을 확인합니다.',
      '남겨 주신 연락처로 필요한 제품·구성·일정을 안내드립니다.']
  }
};

/** 접점 → 문구 종류 */
export function ackKindOf(lead, payload) {
  const p = payload || {};
  const point = String((lead && lead.point) || p['접점'] || '');
  const hay = [point, lead && lead.interest, lead && lead.landing, p['신청 프로모션']].map(v => String(v || '')).join(' ');
  if (/promo_scada|SCADA/i.test(hay)) return 'scada';
  if (/visit_booking|현장진단 예약|현장\s*진단\s*·/.test(hay)) return 'visit';
  if (/promo_consulting|promo[\/-]consulting/.test(hay)) return 'consulting';
  if (/promo_residence|레지던스/.test(hay)) return 'residence';
  if (/church|교회/.test(hay)) return 'church';
  if (/promo_apply|promo_lp|flame_reservation|사전\s*(예약|신청)|프로모션/.test(hay)) return 'promo';
  return 'general';
}

/** 이 접수에 접수 확인 메일을 보내는가 — 다른 고객 메일이 나가는 접수는 뺀다.
 *  @returns {{kind?:string, skipped?:string}} */
export function ackPlan(lead, payload) {
  const p = payload || {};
  if (!lead || lead.type !== 'contact') return { skipped: 'not_contact' };
  if (!EMAIL_RE.test(String(lead.email || '').trim())) return { skipped: 'no_email' };
  const rk = kindOf(lead, p);
  if (rk === 'proposal') return { skipped: 'proposal_mail' };          /* 제안서 시스템이 보낸다 */
  if (isQuickQuote(lead, p)) return { skipped: 'quick_quote' };         /* _quickquote.mjs 가 견적서 메일을 보낸다 */
  if (rk === 'mall') return { skipped: 'mall_ack' };                   /* _mall.mjs sendMallAck */
  if (supportKind(lead.interest)) return { skipped: 'support_ack' };   /* _supportmail.mjs (원격 관제 포함) */
  if (isGuideLead(lead, p)) return { skipped: 'guide_mail' };          /* sendguide.js */
  /* 알리미 소개 메일이 나가는 건 — _alarmmail.sendAlarmReply 와 같은 조건 */
  const raw = String(lead.product || lead.interest || '');
  if (/알리미/.test(raw) && !/기술지원|설치\s*확인|AS\s*접수|수리/.test(raw) && productsOf(raw).length) return { skipped: 'alarm_reply' };
  return { kind: ackKindOf(lead, p) };
}

function kstOf(ts) {
  try {
    return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts || Date.now()));
  } catch (e) { return ''; }
}

/** 메일 본문 — 미리보기(/api/mailpreview?ack=...)와 발송이 같은 함수를 쓴다 */
export function renderAck(kind, { name, company, interest, ts, origin } = {}) {
  const k = KINDS[kind] || KINDS.general;
  const base = String(origin || env('SITE_ORIGIN', 'https://monnit.co.kr')).replace(/\/+$/, '');
  const who = String(name || '').split('/')[0].trim() || '고객';
  const rows = [];
  if (interest) rows.push([kind === 'visit' ? '예약 내용' : '접수 내용', String(interest).slice(0, 160)]);
  if (company && !/^\(?미기재\)?$/.test(String(company).trim())) rows.push(['회사·시설', String(company).slice(0, 80)]);
  rows.push(['접수 시각', kstOf(ts)]);
  const link = k.link ? [base + k.link[0], k.link[1]] : null;

  const text = [
    `${who}님, ${k.head}.`, '',
    ...rows.map(([a, b]) => `${a}: ${b}`), '',
    '진행 순서',
    ...k.steps.map((t, i) => `${i + 1}. ${t}`), '',
    '추가로 전하실 내용이나 자료가 있으면 이 메일에 답장으로 보내 주세요. 같은 건으로 이어서 확인합니다.',
    link ? `${link[1]}: ${link[0]}` : '',
    '', '모넷코리아 · monnit.co.kr'
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');

  const html = `<div style="font-family:Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:14px;line-height:1.7;color:#111820;max-width:560px">
<p style="font-size:16px;font-weight:700;margin:0 0 12px">${escH(who)}님, ${escH(k.head)}.</p>
<table style="border-collapse:collapse;width:100%;margin:0 0 16px;border:1px solid #e3e8ef">${rows.map(([a, b]) =>
    `<tr><th style="text-align:left;padding:8px 12px;background:#f4f6f9;color:#41506b;font-weight:600;white-space:nowrap;border-bottom:1px solid #e3e8ef">${escH(a)}</th><td style="padding:8px 12px;border-bottom:1px solid #e3e8ef;word-break:break-all">${escH(b)}</td></tr>`).join('')}</table>
<p style="margin:0 0 6px;font-weight:700">진행 순서</p>
<ol style="margin:0 0 14px;padding-left:20px">${k.steps.map(t => `<li>${escH(t)}</li>`).join('')}</ol>
<p style="margin:0 0 18px;color:#36404d">추가로 전하실 내용이나 자료가 있으면 <b>이 메일에 답장</b>으로 보내 주세요. 같은 건으로 이어서 확인합니다.</p>
${link ? `<p style="margin:0 0 18px"><a href="${escH(link[0])}" style="display:inline-block;background:#0868f2;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:700">${escH(link[1])}</a></p>` : ''}
<p style="margin:0;color:#7a8492;font-size:12px">모넷코리아 · monnit.co.kr</p></div>`;

  return { subject: `[모넷코리아] ${k.head}`, html, text };
}

/** @returns {{sent:boolean, kind?:string, skipped?:string, error?:string}} */
export async function sendLeadAck(lead, payload, { origin } = {}) {
  try {
    const plan = ackPlan(lead, payload);
    if (!plan.kind) return { sent: false, skipped: plan.skipped };
    if (env('LEAD_ACK_OFF') === '1') return { sent: false, kind: plan.kind, skipped: 'off' };
    const key = env('BREVO_API_KEY');
    if (!key) return { sent: false, kind: plan.kind, skipped: 'no_key' };
    const { subject, html, text } = renderAck(plan.kind, {
      name: lead.name || lead.company, company: lead.company, interest: lead.interest, ts: lead.ts, origin
    });
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: SENDER(), to: [{ email: String(lead.email).trim() }], replyTo: REPLY_TO,
        subject, htmlContent: html, textContent: text,
        tags: ['lead-ack', 'lead-ack-' + plan.kind]
      })
    });
    if (!r.ok) return { sent: false, kind: plan.kind, error: 'brevo ' + r.status };
    return { sent: true, kind: plan.kind };
  } catch (e) {
    return { sent: false, error: String((e && e.message) || e).slice(0, 120) };
  }
}

export const ACK_KINDS = Object.keys(KINDS);
