/** 바로견적 — /match/ 에서 고른 구성으로 견적서를 계산해 고객 이메일로 보낸다 (2026-12-16)
 *
 *  · 단가는 이 파일에만 둔다 — 화면(js/match-quote.js)에는 단가가 없다
 *  · 견적은 정가×1.05(1만 원 미만 버림) 기준. 추가 할인 여지는 남겨 두고 메일에 「추가 할인 협의 가능」으로 안내한다
 *  · 절대 throw 하지 않는다 — 메일 실패가 접수를 막으면 안 된다
 *
 *  환경변수
 *    BREVO_API_KEY     없으면 보내지 않는다 (접수는 그대로 성공, 담당자 알림에는 견적 금액이 들어간다)
 *    MAIL_FROM         보내는 주소 (기본 no-reply@monnit.co.kr)
 *    QUICKQUOTE_OFF    '1' 이면 고객 메일을 끈다 (긴급 차단용)
 */

/* ── 단가 (원, VAT 별도) — 바꿀 때는 여기만 ───────────────────────── */
export const QQ_PRICE = {
  gateway: 900000,        /* IoT 게이트웨이(셀룰러) — 현장 1곳당 1대, 센서 250개마다 1대 */
  platformYear: 500000,   /* iMonnit Scube 전용 플랫폼 — 연 구독 (문자메시지 알람 · 시스템 알람) */
  /* 센서 — 화면(js/match-quote.js ITEMS)과 id 가 같아야 한다. 제품몰 카탈로그 39종 + 플로트형 (2026-12-17)
     price: 정가(VAT 별도). 2026-11 맞견적 정가표 + 2026-12-17 모넷코리아 단가표(판매가, 상용 AA 기준)로 채움.
     null = 정가표에 단가 없음 → 견적서에 「담당자 확인」, 합계에서 제외. 단가가 정해지면 숫자만 넣는다. */
  items: {
    leakRope:  { name: '물감지 로프센서 (누수 감시 · 감지 로프 3M 포함)', price: 440000 },
    leakProbe: { name: '물감지 프로브형 센서',                           price: 280000 },
    leakPuck:  { name: '물감지 퍽형(바닥형) 센서',                        price: 305000 },
    leakWire:  { name: '물감지 전선형 센서',                             price: 240000 },
    leakFloat: { name: '물감지 플로트형 센서 (집수정·피트 수위)',         price: 280000 },
    level:     { name: '초음파 거리·수위 센서',                          price: 480000 },
    pressure:  { name: '산업용 무선 압력센서',                           price: 1050000 },
    propane:   { name: '프로판(LPG) 탱크 잔량 센서',                      price: null },
    voltage:   { name: 'AC/DC 전압감지 센서 (정전·전압 감시)',           price: 360000 },
    current:   { name: 'AC 전류계 센서 (CT · 단상 20A 기준)',                           price: 340000 },
    cur3:      { name: '3상 전류계 센서 (산업용 · 20A 기준)',                                price: 1100000 },
    ac500m:    { name: 'AC 전압계 센서 (500VAC)',                        price: 360000 },
    dc200m:    { name: 'DC 전압계 센서 (200VDC)',                        price: 360000 },
    temp:      { name: '온도센서',                                      price: 250000 },
    humid:     { name: '온습도센서',                                    price: 350000 },
    dp:        { name: '차압 센서',                                     price: 740000 },
    airvel:    { name: '풍속 센서',                                     price: 970000 },
    air:       { name: '공기질(미세먼지) 센서',                           price: 730000 },
    lux:       { name: '조도(Lux) 센서',                                 price: 300000 },
    par:       { name: '조도(PAR·광합성) 센서',                           price: 3450000 },
    soil:      { name: '토양 수분 센서 (산업용)',                                 price: 900000 },
    vib:       { name: '진동(가속도·진동계) 센서',                        price: 250000 },
    thermo:    { name: '산업용 무선 열전대(K-Type) 온도센서',              price: 560000 },
    resist:    { name: '저항 입력 센서',                                 price: 320000 },
    gas:       { name: '일산화탄소(CO) 센서',                            price: 540000 },
    co2:       { name: '이산화탄소(CO₂) 센서',                           price: 750000 },
    h2s:       { name: '황화수소(H₂S) 센서',                             price: 550000 },
    door:      { name: '도어센서 (출입문 열림)',                         price: 240000 },
    motion:    { name: '동작감지센서',                                  price: 260000 },
    button:    { name: '비상벨 (버튼)',                                 price: 300000 },
    vehicle:   { name: '차량 감지 센서',                                 price: null },
    contact:   { name: '무전압접점 센서 (화재 신호·설비 접점)',           price: 250000 },
    contact5:  { name: '5채널 무전압접점 센서',                           price: 440000 },
    analog:    { name: '0–20mA(4–20mA) 입력 센서',                       price: 280000 },
    v05:       { name: '0–5VDC 입력 센서',                               price: 360000 },
    v010:      { name: '0–10VDC 입력 센서',                              price: 360000 },
    bridge:    { name: '저항 브리지(로드셀) 입력 센서',                    price: 580000 },
    pulse1:    { name: '펄스 카운터 센서 (싱글)',                         price: 280000 },
    pulse2:    { name: '펄스 카운터 센서 (듀얼)',                         price: null }
  }
};
const priced = it => typeof it.price === 'number' && it.price > 0;
/* 견적 단가 = 정가 × 1.05, 1만 원 미만 버림 (2026-12-17 지시) — 센서·게이트웨이·플랫폼 모두 같은 규칙.
   QQ_PRICE 에는 정가를 그대로 두고, 견적서에 찍히는 값만 여기서 만든다. */
const QQ_MARKUP = 1.05, QQ_ROUND = 10000;
export const qqUnit = base => Math.floor(Math.round(base * QQ_MARKUP) / QQ_ROUND) * QQ_ROUND;
const VALID_DAYS = 30;

const env = (k, d = '') => {
  try { const v = globalThis.__MNK_ENV_GET && globalThis.__MNK_ENV_GET(k); if (v != null && v !== '') return v; } catch (e) { /* 무시 */ }
  const v = typeof process !== 'undefined' && process.env ? process.env[k] : undefined;
  return v == null || v === '' ? d : v;
};
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[A-Za-z]{2,}$/;
const escH = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const won = n => Math.round(n).toLocaleString('ko-KR');

/** 바로견적 접수인가 */
export function isQuickQuote(lead, p) {
  const x = p || {};
  return String(x['구분'] || '') === '바로견적' || /quick_quote/.test(String((lead && lead.point) || ''));
}

/** 화면이 보낸 구성(JSON) → 견적 줄 · 합계. 알 수 없는 값은 버린다 */
export function quoteOf(p) {
  let d = {};
  try { d = JSON.parse(String((p || {})['견적데이터'] || '{}')) || {}; } catch (e) { d = {}; }
  const qty = d.qty && typeof d.qty === 'object' ? d.qty : {};
  const lines = [];
  let count = 0;
  for (const [id, it] of Object.entries(QQ_PRICE.items)) {
    const q = Math.max(0, Math.min(999, parseInt(qty[id], 10) || 0));
    if (!q) continue;
    count += q;
    if (priced(it)) { const u = qqUnit(it.price); lines.push({ name: it.name, qty: q, unit: u, amount: u * q }); }
    else lines.push({ name: it.name, qty: q, unit: 0, amount: 0, tbd: true });
  }
  if (!count) return null;
  const sites = Math.max(1, Math.min(50, parseInt(d.sites, 10) || 1));
  const years = [1, 3, 5].includes(+d.years) ? +d.years : 1;
  const gws = Math.max(sites, Math.ceil(count / 250));
  lines.push({ name: 'IoT 게이트웨이 (센서 250개 연결 · 정전 시 내장 배터리 2~3일 작동)', qty: gws, unit: qqUnit(QQ_PRICE.gateway), amount: qqUnit(QQ_PRICE.gateway) * gws });
  lines.push({ name: `iMonnit Scube 전용 플랫폼 구독 (문자메시지 알람 · 시스템 알람) ${years}년`, qty: years, unit: qqUnit(QQ_PRICE.platformYear), amount: qqUnit(QQ_PRICE.platformYear) * years, unitLabel: '년' });
  const supply = lines.reduce((s, l) => s + l.amount, 0);
  const vat = Math.round(supply * 0.1);
  return { lines, count, gws, sites, years, install: d.install === 'self' ? 'self' : 'yes', supply, vat, total: supply + vat, partial: lines.some(l => l.tbd) };
}

/** 담당자 알림·원장에 견적 금액이 보이도록 payload 에 덧붙인다 (원본 키는 건드리지 않음) */
export function annotateQuickQuote(p) {
  try {
    const q = quoteOf(p);
    if (!q) return null;
    p['견적금액(견적가·VAT 별도)'] = won(q.supply) + '원';
    p['견적금액(VAT 포함)'] = won(q.total) + '원';
    p['견적 줄'] = q.lines.map(l => l.tbd ? `${l.name} ${l.qty} × 담당자 확인` : `${l.name} ${l.qty} × ${won(l.unit)} = ${won(l.amount)}`).join(' / ');
    if (q.partial) p['견적 비고'] = '단가 미정 항목 포함 — 담당자 확인 필요(합계 제외)';
    return q;
  } catch (e) { return null; }
}

function quoteNo(ts) {
  const d = new Date(ts || Date.now());
  const k = new Date(d.getTime() + 9 * 3600 * 1000);   /* KST */
  const pad = n => String(n).padStart(2, '0');
  return `QQ-${String(k.getUTCFullYear()).slice(2)}${pad(k.getUTCMonth() + 1)}${pad(k.getUTCDate())}-${pad(k.getUTCHours())}${pad(k.getUTCMinutes())}${pad(k.getUTCSeconds())}`;
}
function dateKST(ts, addDays = 0) {
  const d = new Date((ts ? new Date(ts).getTime() : Date.now()) + addDays * 86400000);
  try { return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch (e) { return d.toISOString().slice(0, 10); }
}

/** 견적서 메일 본문 — 미리보기와 발송이 같은 함수를 쓴다 */
export function renderQuickQuote(q, { name, company, use, budget, wantDiscount, compare, ts, origin } = {}) {
  const base = String(origin || env('SITE_ORIGIN', 'https://monnit.co.kr')).replace(/\/+$/, '');
  const who = String(name || '').trim() || '고객';
  const no = quoteNo(ts);
  const notes = [
    '견적 금액은 표준 견적가 기준입니다. 수량·계약 기간·설치 조건에 따라 추가 할인을 협의할 수 있습니다.',
    q.install === 'yes' ? '설치비는 현장 확인 후 별도로 안내드립니다.' : '직접 설치를 선택하셨습니다. 설치 방법 안내는 담당자가 따로 드립니다.',
    '센서 용도와 게이트웨이 수신 범위(설치 위치·거리·구조)를 확인한 뒤 수량이 조정될 수 있습니다.',
    `견적 유효기간: ${dateKST(ts, VALID_DAYS)}까지 (${VALID_DAYS}일)`
  ];
  if (q.partial) notes.unshift('「담당자 확인」 항목은 사양 확인이 필요해 합계에 포함하지 않았습니다. 담당자가 단가를 확인해 따로 안내드립니다.');
  const asks = [];
  if (budget) asks.push(`희망 예산: ${budget}`);
  if (wantDiscount) asks.push('추가 할인 상담을 요청하셨습니다 — 담당자가 조건을 검토해 연락드립니다.');
  if (compare) asks.push('비교견적서를 요청하셨습니다 — 담당자가 함께 보내 드립니다.');

  const th = 'padding:9px 10px;background:#f4f6f9;color:#41506b;font-weight:600;border-bottom:1px solid #e3e8ef;text-align:left;white-space:nowrap';
  const td = 'padding:9px 10px;border-bottom:1px solid #e3e8ef';
  const html = `<div style="font-family:Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:14px;line-height:1.7;color:#111820;max-width:640px">
<p style="font-size:16px;font-weight:700;margin:0 0 6px">${escH(who)}님, 요청하신 바로견적 견적서를 보내 드립니다.</p>
<p style="margin:0 0 16px;color:#41506b">견적번호 ${escH(no)} · 발행일 ${escH(dateKST(ts))}${company ? ' · ' + escH(company) : ''}${use ? ' · ' + escH(use) : ''}</p>
<table style="border-collapse:collapse;width:100%;margin:0 0 6px;border:1px solid #e3e8ef">
<tr><th style="${th}">품목</th><th style="${th};text-align:right">수량</th><th style="${th};text-align:right">단가</th><th style="${th};text-align:right">금액</th></tr>
${q.lines.map(l => `<tr><td style="${td}">${escH(l.name)}</td><td style="${td};text-align:right;white-space:nowrap">${l.qty}${l.unitLabel || ''}</td><td style="${td};text-align:right;white-space:nowrap">${l.tbd ? '담당자 확인' : won(l.unit)}</td><td style="${td};text-align:right;white-space:nowrap">${l.tbd ? '-' : won(l.amount)}</td></tr>`).join('')}
<tr><td colspan="3" style="${td};text-align:right;font-weight:600">공급가액${q.partial ? ' (담당자 확인 항목 제외)' : ''}</td><td style="${td};text-align:right;font-weight:600;white-space:nowrap">${won(q.supply)}</td></tr>
<tr><td colspan="3" style="${td};text-align:right">부가세 (10%)</td><td style="${td};text-align:right;white-space:nowrap">${won(q.vat)}</td></tr>
<tr><td colspan="3" style="padding:11px 10px;text-align:right;font-weight:800;background:#f4f6f9">합계 (VAT 포함)</td><td style="padding:11px 10px;text-align:right;font-weight:800;background:#f4f6f9;white-space:nowrap">${won(q.total)}원</td></tr>
</table>
<p style="margin:0 0 16px;color:#7a8492;font-size:12px">단위: 원</p>
<div style="margin:0 0 16px;padding:12px 14px;border-radius:8px;background:#eef4ff;border:1px solid #cfe0ff">
<p style="margin:0;font-weight:700;color:#0b4fc4">추가 할인 협의 가능</p>
<p style="margin:4px 0 0;color:#36404d">수량·계약 기간·설치 조건에 따라 추가 할인을 협의할 수 있습니다. 이 메일에 답장하시거나 02-2088-1454로 연락 주세요.</p>
</div>
${asks.length ? `<p style="margin:0 0 6px;font-weight:700">요청하신 내용</p><ul style="margin:0 0 14px;padding-left:20px">${asks.map(a => `<li>${escH(a)}</li>`).join('')}</ul>` : ''}
<p style="margin:0 0 6px;font-weight:700">안내</p>
<ul style="margin:0 0 16px;padding-left:20px;color:#36404d">${notes.map(n => `<li>${escH(n)}</li>`).join('')}</ul>
<p style="margin:0 0 18px"><a href="${escH(base)}/contact" style="display:inline-block;background:#0868f2;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:700">상담 신청하기</a></p>
<p style="margin:0;color:#7a8492;font-size:12px">주식회사 모넷코리아 · 서울 서초구 효령로 380, 2층 · 02-2088-1454 · monnit.co.kr</p></div>`;

  const text = [
    `${who}님, 요청하신 바로견적 견적서를 보내 드립니다.`,
    `견적번호 ${no} · 발행일 ${dateKST(ts)}`, '',
    ...q.lines.map(l => l.tbd ? `- ${l.name}: ${l.qty} × 담당자 확인` : `- ${l.name}: ${l.qty}${l.unitLabel || ''} × ${won(l.unit)} = ${won(l.amount)}원`),
    `공급가액 ${won(q.supply)}원 / 부가세 ${won(q.vat)}원 / 합계 ${won(q.total)}원`, '',
    '추가 할인 협의 가능 — 수량·계약 기간·설치 조건에 따라 추가 할인을 협의할 수 있습니다.',
    ...asks.map(a => '· ' + a), '',
    ...notes.map(n => '· ' + n), '',
    '주식회사 모넷코리아 · 02-2088-1454 · monnit.co.kr'
  ].join('\n');

  return { subject: `[모넷코리아] 바로견적 견적서 (${no})`, html, text, no };
}

/** @returns {{sent:boolean, skipped?:string, error?:string, no?:string, total?:number}} */
export async function sendQuickQuote(lead, p, { origin } = {}) {
  try {
    if (!isQuickQuote(lead, p)) return { sent: false, skipped: 'not_quickquote' };
    const to = String((lead && lead.email) || (p && p['이메일']) || '').trim();
    if (!EMAIL_RE.test(to)) return { sent: false, skipped: 'no_email' };
    const q = quoteOf(p);
    if (!q) return { sent: false, skipped: 'no_items' };
    if (env('QUICKQUOTE_OFF') === '1') return { sent: false, skipped: 'off', total: q.total };
    const key = env('BREVO_API_KEY');
    if (!key) return { sent: false, skipped: 'no_key', total: q.total };
    const m = renderQuickQuote(q, {
      name: (lead && lead.name) || p['담당자명'], company: (lead && lead.company) || p['회사명'], use: p['건물용도'],
      budget: p['희망예산'], wantDiscount: /요청/.test(String(p['추가할인상담'] || '')), compare: /필요/.test(String(p['비교견적서'] || '')),
      ts: lead && lead.ts, origin
    });
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: '모넷코리아', email: env('MAIL_FROM', 'no-reply@monnit.co.kr') },
        to: [{ email: to }], replyTo: { name: '모넷코리아', email: env('QUICKQUOTE_REPLY_TO', 'korea' + '@' + 'monnit.com') },
        subject: m.subject, htmlContent: m.html, textContent: m.text, tags: ['quick-quote']
      })
    });
    if (!r.ok) return { sent: false, error: 'brevo ' + r.status, no: m.no, total: q.total };
    return { sent: true, no: m.no, total: q.total };
  } catch (e) {
    return { sent: false, error: String((e && e.message) || e).slice(0, 120) };
  }
}
