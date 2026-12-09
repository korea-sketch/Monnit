/** 먼데이 「프로젝트」 보드 — 진짜 문의만 「신규 문의📥」 그룹에 올린다 (2026-12-09)
 *
 *  ── 왜 ──────────────────────────────────────────────────────────────
 *  영업이 매일 보는 보드는 「프로젝트」다(현황: NEW → 통화/자료송부 → 제안중 → 견적발행 → 완료/무산).
 *  리드 원장(Lead CRM)에는 모든 접수가 쌓이지만, 영업 진행은 프로젝트 보드에서 본다.
 *  그래서 컨설팅·알리미·견적 같은 진짜 문의는 프로젝트 보드에도 바로 올린다.
 *
 *  ── 무엇을 올리나 ──────────────────────────────────────────────────
 *    올림: 일반 문의 · 알리미 문의 · 현장진단 예약 · 몰 견적 · 전화(수기)
 *    안 올림: 자료 신청(예지보전 가이드 등 다운로드) · 맞춤 제안서 · 구독 · 기술지원 · 「(전화 클릭)」 · 테스트 접수
 *    체험·상담 신청만 있고 견적·구매·알리미 뜻이 없는 접수도 뺀다 (진짜 문의·돈 되는 것만).
 *    (2026-12-09 Jay: 예지보전 다운로드·제안서는 빼기 — 접점·관심·유입 페이지에 가이드 다운로드/제안서 흔적이 있으면 구분과 상관없이 뺀다)
 *  같은 사람(이메일·전화·회사)이 같은 날 또 접수하면 새 줄을 만들지 않고 기존 줄에 업데이트로 붙인다.
 *
 *  ── 칸 ─────────────────────────────────────────────────────────────
 *    이름 = 회사명 · 프로젝트(text) = 「알리미 문의 · 프로모션 신청 · 긴급 경보 알리미 (메타)」 · 현황 = NEW
 *    연락처·이메일·문의 내용·리드 원장 링크는 첫 업데이트(댓글)로 남긴다.
 *
 *  ── 연락처 칸 · 고객리스트 (2026-12-09 추가) ─────────────────────────
 *    전화번호(phone) · 이메일(email) · 문의일(date) 칸을 바로 채워서 줄에서 바로 전화·메일을 할 수 있게 한다.
 *    같은 연락처를 「고객리스트」 보드에도 저장하고(전화 → 이메일 순으로 찾아 있으면 재사용), 「고객담당자」 칸으로 잇는다.
 *    연락처 칸이나 고객리스트가 실패해도 프로젝트 줄은 그대로 남는다.
 *
 *  환경변수: MONDAY_PROJECT_BOARD_ID(기본 9578284471) · MONDAY_PROJECT_OFF=1 ·
 *            MONDAY_PROJECT_FROM(이 시각 이후 접수만, 기본 2026-12-09T01:30:00Z — 그 전 11월~ 건은 손으로 옮겼다) ·
 *            MONDAY_CUSTOMER_BOARD_ID(기본 9578369547) · MONDAY_CUSTOMER_GROUP(기본 group_mkswzxdp) · MONDAY_CUSTOMER_OFF=1
 */
import { get, set } from './_store.mjs';
import { mondayGql as gql, mondayToken } from './_monday.mjs';

const env = (k, d = '') => {
  try { const v = globalThis.__MNK_ENV_GET && globalThis.__MNK_ENV_GET(k); if (v != null && v !== '') return v; } catch (e) { /* 무시 */ }
  const v = process.env[k];
  return v == null || v === '' ? d : v;
};
export const PROJECT_BOARD = () => env('MONDAY_PROJECT_BOARD_ID', '9578284471');
export const PCOL = { project: 'text_mm0d1fx0', status: 'status', phone: 'phone_mm9wp27e', email: 'email_mm9wrx29', date: 'date_mm9wgh80', customer: 'board_relation_mkstkppk' };
export const CUSTOMER_BOARD = () => env('MONDAY_CUSTOMER_BOARD_ID', '9578369547');
export const CCOL = { company: 'text_mkswv6sb', phone: 'phone_mkswkkkk', email: 'email_mkswcd6e' };
export const NEW_GROUP_TITLE = '신규 문의';
const MAP_KEY = 'monday-project.json';
const ALLOWED = ['일반 문의', '알리미 문의', '현장진단 예약', '몰 견적', '전화(수기)'];
/* 체험·상담 신청만 있고 견적·구매 뜻이 없으면 돈이 되는 문의가 아니다 (Jay 2026-12-09) */
const TRIAL_RE = /체험|무료\s*진단|세미나|웨비나/;
const BUY_RE = /견적|구매|구입|가격|설치|도입|발주|알리미/;
const SKIP_RE = /pdm-guide|예지\s*보전\s*가이드|가이드\s*(다운|신청|받기)|다운로드|whitepaper|제안서|proposal/i;

const kstDate = (ts) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ts ? new Date(ts) : new Date());
const norm = v => String(v || '').replace(/[\s·()（）\-_/]/g, '').toLowerCase();
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** 프로젝트 보드에 올릴 접수인가 — 순수 함수(테스트용) */
export function shouldPush(lead, category) {
  if (!lead || !ALLOWED.includes(category)) return false;
  if (/전화\s*클릭/.test(String(lead.company || ''))) return false;
  if (SKIP_RE.test(`${lead.point || ''} ${lead.interest || ''} ${lead.landing || ''}`)) return false;
  const what = `${lead.point || ''} ${lead.interest || ''} ${lead.product || ''} ${lead.memo || ''}`;
  if (TRIAL_RE.test(what) && !BUY_RE.test(what)) return false;
  const from = env('MONDAY_PROJECT_FROM', '2026-12-09T01:30:00Z');
  if (lead.ts && String(lead.ts) < from) return false;
  return true;
}

/** 프로젝트 칸 한 줄 — 순수 함수 */
export function projectText(lead, category, kind) {
  const bits = [category];
  if (kind && kind !== '기타') bits.push(kind);
  if (lead.interest && !bits.some(b => String(lead.interest).includes(b))) bits.push(String(lead.interest).slice(0, 60));
  return (bits.join(' · ') + (lead.channel ? ` (${lead.channel})` : '')).slice(0, 200);
}

/** 전화번호 → 먼데이 phone 칸 값용 숫자만. +82 는 0 으로 — 순수 함수 */
export function phoneDigits(v) {
  let d = String(v || '').replace(/[^0-9]/g, '');
  if (d.startsWith('82') && d.length >= 11) d = '0' + d.slice(2);
  return d.length >= 8 && d.length <= 13 ? d : '';
}
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

/** 프로젝트 줄의 전화·이메일·문의일 칸 값 — 순수 함수 */
export function contactCols(lead) {
  const cv = { [PCOL.date]: { date: kstDate(lead.ts) } };
  const ph = phoneDigits(lead.phone);
  if (ph) cv[PCOL.phone] = { phone: ph, countryShortName: 'KR' };
  const em = String(lead.email || '').trim();
  if (emailOk(em)) cv[PCOL.email] = { email: em, text: em };
  return cv;
}

/** 고객리스트에서 전화 → 이메일 순으로 찾고, 없으면 만든다. 고객리스트 줄 id 를 돌려준다. */
async function upsertCustomer(lead, map) {
  const ph = phoneDigits(lead.phone);
  const em = emailOk(lead.email) ? String(lead.email).trim().toLowerCase() : '';
  if (!ph && !em) return null;
  const keys = [ph && 'c:t:' + ph, em && 'c:e:' + em].filter(Boolean);
  for (const k of keys) if (map[k]) return map[k];
  const find = async (col, val) => {
    try {
      const d = await gql(`query($b:ID!,$c:String!,$v:String!){ items_page_by_column_values(board_id:$b, limit:1, columns:[{column_id:$c, column_values:[$v]}]){ items{ id } } }`,
        { b: CUSTOMER_BOARD(), c: col, v: val });
      return d?.items_page_by_column_values?.items?.[0]?.id || null;
    } catch (e) { return null; }
  };
  let cid = (ph && await find(CCOL.phone, ph)) || (em && await find(CCOL.email, em)) || null;
  if (!cid) {
    const person = String(lead.name || '').trim().split(/[\s/]/)[0];
    const name = (person || String(lead.company || '').trim() || ph || em).slice(0, 200);
    const cv = { [CCOL.company]: String(lead.company || '').slice(0, 200) };
    if (ph) cv[CCOL.phone] = { phone: ph, countryShortName: 'KR' };
    if (em) cv[CCOL.email] = { email: em, text: em };
    const g = env('MONDAY_CUSTOMER_GROUP', 'group_mkswzxdp');
    let r;
    try {
      r = await gql(`mutation($b:ID!,$g:String!,$n:String!,$v:JSON!){ create_item(board_id:$b, group_id:$g, item_name:$n, column_values:$v){ id } }`,
        { b: CUSTOMER_BOARD(), g, n: name, v: JSON.stringify(cv) });
    } catch (e) {
      r = await gql(`mutation($b:ID!,$n:String!,$v:JSON!){ create_item(board_id:$b, item_name:$n, column_values:$v){ id } }`,
        { b: CUSTOMER_BOARD(), n: name, v: JSON.stringify(cv) });
    }
    cid = r.create_item.id;
  }
  await writeMap(Object.fromEntries(keys.map(k => [k, cid])));
  return cid;
}

/** 새 프로젝트 줄에 연락처 칸 채우고 고객리스트와 잇는다. 실패해도 throw 안 함. */
async function fillContact(itemId, lead, map) {
  const out = {};
  const setCols = cv => gql(`mutation($b:ID!,$i:ID!,$v:JSON!){ change_multiple_column_values(board_id:$b, item_id:$i, column_values:$v){ id } }`,
    { b: PROJECT_BOARD(), i: itemId, v: JSON.stringify(cv) });
  const cv = contactCols(lead);
  try { await setCols(cv); out.contact = true; }
  catch (e) { try { await setCols({ [PCOL.date]: cv[PCOL.date] }); } catch (e2) { /* 무시 */ } out.contact = String(e && e.message || e); }
  if (env('MONDAY_CUSTOMER_OFF') !== '1') {
    try {
      const cid = await upsertCustomer(lead, map);
      if (cid) { await setCols({ [PCOL.customer]: { item_ids: [Number(cid)] } }); out.customerId = cid; }
    } catch (e) { out.customer = String(e && e.message || e); }
  }
  return out;
}

function bodyOf(lead, category, leadItemId) {
  const rows = [
    `<b>사이트 문의 (자동 등록) — ${esc(category)}</b>`,
    `접수: ${esc(new Date(lead.ts || Date.now()).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }))}`,
    lead.name ? `고객 담당자: ${esc(lead.name)}` : '',
    lead.phone ? `연락처: ${esc(lead.phone)}` : '',
    lead.email ? `이메일: ${esc(lead.email)}` : '',
    lead.region ? `지역: ${esc(lead.region)}` : '',
    lead.interest ? `관심 분야: ${esc(lead.interest)}` : '',
    lead.product ? `제품: ${esc(lead.product)}` : '',
    lead.memo ? `문의 내용: ${esc(String(lead.memo).slice(0, 1000))}` : '',
    lead.channel ? `유입 채널: ${esc(lead.channel)}` : '',
    leadItemId ? `리드 원장: https://monnitk.monday.com/boards/${esc(env('MONDAY_BOARD_ID', '18429299666'))}/pulses/${esc(leadItemId)}` : ''
  ];
  return rows.filter(Boolean).join('<br>');
}

let _group = null;
async function newGroupId() {
  if (_group) return _group;
  const d = await gql(`query($b:[ID!]){ boards(ids:$b){ groups{ id title } } }`, { b: [PROJECT_BOARD()] });
  const gs = d?.boards?.[0]?.groups || [];
  const hit = gs.find(g => String(g.title || '').includes(NEW_GROUP_TITLE));
  if (hit) return (_group = hit.id);
  /* 그룹이 지워졌으면 다시 만든다 — 먼데이는 새 그룹을 맨 위에 둔다 */
  const c = await gql(`mutation($b:ID!,$t:String!){ create_group(board_id:$b, group_name:$t){ id } }`, { b: PROJECT_BOARD(), t: '신규 문의📥' });
  return (_group = c.create_group.id);
}

async function readMap() { try { return JSON.parse(await get('ops', MAP_KEY) || '{}'); } catch { return {}; } }
async function writeMap(add) { const m = await readMap(); Object.assign(m, add); return set('ops', MAP_KEY, JSON.stringify(m)); }

/** 접수 한 건 → 프로젝트 보드. 절대 throw 하지 않는다. */
export async function pushProject(id, lead, { category, kind, leadItemId } = {}) {
  try {
    if (env('MONDAY_PROJECT_OFF') === '1') return { skipped: 'off' };
    if (!mondayToken()) return { skipped: 'MONDAY_TOKEN 없음' };
    if (!shouldPush(lead, category)) return { skipped: '대상 아님' };
    const map = await readMap();
    if (map[id]) return { skipped: '이미 등록됨', itemId: map[id] };
    const who = String(lead.email || '').trim().toLowerCase() || String(lead.phone || '').replace(/[^0-9]/g, '') || norm(lead.company);
    const dk = who ? 'p:' + kstDate(lead.ts) + '|' + who : '';
    const body = bodyOf(lead, category, leadItemId);
    /* 같은 사람·같은 날 두 번째 접수 → 기존 줄에 업데이트로 */
    if (dk && map[dk]) {
      await gql(`mutation($i:ID!,$b:String!){ create_update(item_id:$i, body:$b){ id } }`, { i: map[dk], b: body });
      await writeMap({ [id]: map[dk] });
      return { ok: true, itemId: map[dk], merged: true };
    }
    const group = await newGroupId();
    const name = String(lead.company || lead.name || lead.phone || '(미식별 문의)').slice(0, 200);
    const cv = { [PCOL.project]: projectText(lead, category, kind), [PCOL.status]: { label: 'NEW' } };
    let itemId;
    try {
      const r = await gql(`mutation($b:ID!,$g:String!,$n:String!,$v:JSON!){ create_item(board_id:$b, group_id:$g, item_name:$n, column_values:$v){ id } }`,
        { b: PROJECT_BOARD(), g: group, n: name, v: JSON.stringify(cv) });
      itemId = r.create_item.id;
    } catch (e) {
      _group = null;   /* 그룹이 지워졌을 수 있다 — 다음엔 다시 찾는다 */
      const r = await gql(`mutation($b:ID!,$n:String!,$v:JSON!){ create_item(board_id:$b, item_name:$n, column_values:$v){ id } }`,
        { b: PROJECT_BOARD(), n: name, v: JSON.stringify({ [PCOL.project]: cv[PCOL.project] }) });
      itemId = r.create_item.id;
    }
    try { await gql(`mutation($i:ID!,$b:String!){ create_update(item_id:$i, body:$b){ id } }`, { i: itemId, b: body }); } catch (e) { /* 줄은 남았다 */ }
    await writeMap({ [id]: itemId, ...(dk ? { [dk]: itemId } : {}) });
    const contact = await fillContact(itemId, lead, map);
    return { ok: true, itemId, ...contact };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}
