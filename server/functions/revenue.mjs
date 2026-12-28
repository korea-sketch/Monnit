/** 매출 추적 — /ops/revenue (2026-12-28)
 *
 *  문의(어디서 들어왔나) → 담당(누구에게 할당됐나) → 견적(누가 썼나) → ERP 판매 → 거래명세서(완료) 를 건별로 잇는다.
 *  보상 기준 자료라 「완료」는 ERP 에서 거래명세서가 발행된 건만 센다. 견적시스템의 수주·출고는 완료가 아니다.
 *
 *  읽는 곳
 *    문의·담당   먼데이 「리드 원장」 · 「프로젝트」 (사이트 접수는 lead.mjs 가 접수 즉시 리드 원장에 넣는다)
 *    견적        견적시스템 서명 요청(salesFromQs) — 작성자는 ERP 가 만드는 먼데이 「ERP 견적」 보드가 있으면 거기서
 *    판매·명세서 먼데이 「ERP 판매」 — 거래명세서 칸은 제목으로 찾는다(ERP 수정본 배포 뒤 생김)
 *  쓰는 곳       R2 ops/revenue-edits.jsonl 에 바꾼 내용만 한 줄씩. 먼데이·ERP·견적시스템은 읽기만 한다.
 *
 *    GET  /ops/revenue        화면 (연결·집계는 브라우저가 한다 — Worker CPU 를 아끼려고)
 *    GET  /ops/revenue/data   원자료 (45초 보관, ?fresh=1 이면 새로)
 *    POST /ops/revenue/save   { k, f, v, by, snap } 한 칸 저장
 *
 *  환경변수(없어도 됨): MONDAY_ERP_SALES_BOARD · MONDAY_ERP_QUOTE_BOARD · MONDAY_WORKSPACE_ID */
import * as auth from './_ops_auth.mjs';
import { get, set, append, readLines } from './_store.mjs';
import { mondayGql, mondayToken, mondayBoard } from './_monday.mjs';
import { PROJECT_BOARD } from './_monday_project.mjs';
import { salesFromQs, readQuoteLink } from './_mall.mjs';
import { isTestLead } from './_istest.mjs';
import { PAGE } from './_revenue_ui.mjs';

export const config = { path: ['/ops/revenue', '/ops/revenue/data', '/ops/revenue/save'] };

const H = {
  'cache-control': 'no-store, no-cache, must-revalidate',
  'x-robots-tag': 'noindex, nofollow, noarchive',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; font-src 'self' data: https://cdn.jsdelivr.net; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};
const j = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...H, 'content-type': 'application/json; charset=utf-8' } });
const env = (k, d = '') => process.env[k] || d;

const EDITS = 'revenue-edits.jsonl', SNAP = 'cache/revenue.json';
const QUOTE_DAYS = 240;

/* 우리 쪽 이름 ← 먼데이 칸 id */
const LEAD = { s: 'color_mm6ta6wq', ch: 'color_mm6tdfp7', cu: 'text_mm6tvchx', ph: 'phone_mm6temtg', em: 'email_mm6txhmr', iq: 'date_mm6tymbz', qd: 'date_mm6tnx9v', w: 'multiple_person_mm6ty9ks', k: 'numeric_mm6tjf32', it: 'dropdown_mm6tjqet', memo: 'long_text_mm6tbx0s' };
const PROJ = { s: 'status', w: 'person', pj: 'text_mm0d1fx0', dn: 'date4', ph: 'phone_mm9wp27e', em: 'email_mm9wrx29', iq: 'date_mm9wgh80' };
/* ERP 보드는 칸 id 가 만들 때마다 달라서 제목으로 찾는다 */
const SALES_T = { 'ERP ID': 'e', '출고상태': 's', '고객': 'cu', '판매일': 'd', '공급가': 'k', '견적번호': 'q', '담당': 'w', '메모': 'm', '거래명세서 번호': 'sn', '거래명세서 발행일': 'sd', '거래명세서 금액': 'sa', '거래명세서 발행자': 'sb', '견적 작성자': 'qa' };
const QUOTE_T = { 'ERP ID': 'e', '견적번호': 'q', '작성자': 'w' };
const DATES = new Set(['iq', 'qd', 'dn', 'd', 'sd']);

async function columnsOf(board, titles) {
  const d = await mondayGql('query($b:[ID!]){ boards(ids:$b){ columns{ id title } } }', { b: [board] });
  const cols = d?.boards?.[0]?.columns;
  if (!cols) throw new Error('보드를 읽을 수 없습니다 (' + board + ')');
  const out = {};
  for (const c of cols) { const k = titles[String(c.title || '').trim()]; if (k && !out[k]) out[k] = c.id; }
  return out;
}

async function rowsOf(board, map) {
  const ids = Object.values(map), key = Object.fromEntries(Object.entries(map).map(([k, id]) => [id, k]));
  const F = 'cursor items{ id name created_at column_values(ids:$c){ id text } }';
  const out = [];
  let cursor = null;
  for (let page = 0; page < 10; page++) {
    const d = cursor
      ? await mondayGql(`query($u:String!,$c:[String!]){ next_items_page(limit:500, cursor:$u){ ${F} } }`, { u: cursor, c: ids })
      : await mondayGql(`query($b:[ID!],$c:[String!]){ boards(ids:$b){ items_page(limit:500){ ${F} } } }`, { b: [board], c: ids });
    const p = cursor ? d.next_items_page : d?.boards?.[0]?.items_page;
    if (!p) throw new Error('보드를 읽을 수 없습니다 (' + board + ')');
    for (const it of p.items || []) {
      const r = { id: String(it.id), n: it.name || '', c: it.created_at || '' };
      for (const v of it.column_values || []) { const t = String(v.text || '').trim(), k = key[v.id]; if (t && k) r[k] = DATES.has(k) ? t.slice(0, 10) : t; }
      out.push(r);
    }
    cursor = p.cursor;
    if (!cursor) return out;
  }
  throw new Error('보드가 너무 큽니다 (' + board + ')');   /* 일부만 읽고 집계하지 않는다 */
}

const people = (s) => String(s || '').split(',').map((x) => x.trim()).filter((x) => x && x !== '삭제된 팀원');
const num = (s) => { const n = Number(String(s ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
/* 광고 = 광고 링크 표시(유료 매체 utm_medium · 광고 클릭 번호)가 남은 접수만. 검색·메일·전화 utm 은 광고가 아니다 */
const isAd = (t) => /(utm_medium=(paid|cpc|ppc|display)|fbclid=|gclid=|gbraid=|wbraid=|naver_ad=|kakao_ad=|n_media=|n_query=)/i.test(t);

function leadRow(r) {
  const m = /^\[(.+?)\]\s*(.*)$/.exec(r.n), memo = r.memo || '';
  return { id: r.id, n: (m && m[2]) || r.n, kd: (m && m[1]) || '', c: r.c, s: r.s, ch: r.ch, cu: r.cu, ph: r.ph, em: r.em, iq: r.iq, qd: r.qd, w: people(r.w), k: num(r.k), it: r.it, cp: (/utm_campaign=([^\s&·]+)/.exec(memo) || [])[1], ad: isAd(memo) ? 1 : undefined };
}

let _qBoard = null;
async function quoteBoard() {
  const fixed = env('MONDAY_ERP_QUOTE_BOARD');
  if (fixed) return fixed;
  if (_qBoard && Date.now() - _qBoard.at < 10 * 60e3) return _qBoard.id;
  const d = await mondayGql('query($w:[ID]){ boards(limit:200, workspace_ids:$w){ id name } }', { w: [env('MONDAY_WORKSPACE_ID', '9016366')] });
  const b = (d.boards || []).find((x) => /^ERP 견적 \(모넷코리아\)$/.test(String(x.name || '').trim()));
  _qBoard = { at: Date.now(), id: b ? String(b.id) : '' };
  return _qBoard.id;
}

async function quotes() {
  const link = await readQuoteLink();
  if (!link.configured) throw new Error('견적시스템 연동이 꺼져 있습니다');
  const r = await salesFromQs(new Date(Date.now() - QUOTE_DAYS * 864e5).toISOString());
  if (!r || !r.ok) throw new Error((r && (r.error || r.skipped)) || '견적시스템 응답 없음');
  return (r.quotes || []).map((q) => ({ e: String(q.id || q.no || ''), q: q.no || '', s: q.status || '', cu: q.buyer_name || '', k: Number(q.total) || 0, w: q.author || '', m: q.subject || '', d: String(q.created_at || '').slice(0, 10), em: q.email || '', ph: q.phone || '' })).filter((q) => q.e);
}

/* 한 곳이 응답하지 않아도 나머지는 보여 준다. 실패한 곳은 직전에 받은 자료를 쓰고 화면에 알린다 */
let _c = null, _busy = null;
async function load(fresh) {
  if (_c && Date.now() - _c.t < (fresh ? 5e3 : 45e3)) return _c.data;
  if (_busy) return _busy;
  _busy = (async () => {
    const errors = [];
    let prev = null;
    const before = async () => { if (prev === null) { try { prev = JSON.parse(await get('ops', SNAP) || '{}') || {}; } catch (e) { prev = {}; } } return prev; };
    const part = async (key, label, fn) => {
      try { return await fn(); }
      catch (e) { const p = await before(); errors.push({ label, error: String((e && e.message) || e).slice(0, 200), old: p[key] ? p.at : '' }); return p[key] || null; }
    };
    const md = (fn) => async () => { if (!mondayToken()) throw new Error('MONDAY_TOKEN 이 없습니다'); return fn(); };
    const sales = String(env('MONDAY_ERP_SALES_BOARD', '18438207719'));
    const [leads, projs, erp, qs, authors] = await Promise.all([
      part('leads', '먼데이 리드 원장', md(async () => (await rowsOf(mondayBoard(), LEAD)).filter((r) => !isTestLead({ company: r.n, email: r.em })).map(leadRow))),
      part('projs', '먼데이 프로젝트', md(async () => (await rowsOf(PROJECT_BOARD(), PROJ)).map((r) => ({ ...r, w: people(r.w) })))),
      part('erp', 'ERP 판매', md(async () => {
        const cols = await columnsOf(sales, SALES_T);
        if (!cols.e || !cols.cu || !cols.k) throw new Error('ERP 판매 보드의 칸 이름이 바뀌었습니다');
        return { statement: !!cols.sd, rows: (await rowsOf(sales, cols)).filter((r) => r.e).map((r) => ({ ...r, k: num(r.k), sa: r.sa ? num(r.sa) : undefined })) };
      })),
      part('quotes', '견적시스템', quotes),
      part('authors', 'ERP 견적', md(async () => { const b = await quoteBoard(); return b ? Object.fromEntries((await rowsOf(b, await columnsOf(b, QUOTE_T))).filter((r) => r.q && r.w).map((r) => [r.q, r.w])) : {}; }))
    ]);
    const data = { at: new Date().toISOString(), leads, projs, erp, quotes: qs, authors, errors };
    if (errors.length < 5) {
      _c = { t: Date.now(), data };
      if (!errors.length) await set('ops', SNAP, JSON.stringify({ at: data.at, leads, projs, erp, quotes: qs, authors }));
    }
    return data;
  })();
  try { return await _busy; } finally { _busy = null; }
}

/* ── 사람이 고친 값 ── 덮어쓰지 않고 한 줄씩 쌓아 두고, 읽을 때 순서대로 적용한다 (동시에 고쳐도 유실 없음, 이력이 그대로 남음) */
const FIELDS = { li: '연결된 문의', as: '리드 담당', qa: '견적 작성', cl: '클로징', sd: '명세서 발행일', sn: '명세서 번호', sa: '명세서 금액', x: '제외', ok: '실적 확정' };
export function replay(rows) {
  const D = {};
  for (const r of [...rows].sort((a, b) => a.t - b.t)) {
    if (!r || !r.k || !Object.hasOwn(FIELDS, r.f)) continue;
    const d = D[r.k] || (D[r.k] = { log: [] });
    d.log.push({ t: r.t, by: r.by, f: FIELDS[r.f], a: d[r.f] === undefined || typeof d[r.f] === 'object' ? '' : String(d[r.f]), b: r.f === 'ok' ? '확정' : String(r.v ?? '') });
    if (r.f === 'ok') { for (const f of ['li', 'as', 'qa', 'cl']) if (r.snap && r.snap[f]) d[f] = r.snap[f]; d.ok = { by: r.by, t: r.t }; continue; }
    if (r.v === '' || r.v == null || r.v === false) delete d[r.f]; else d[r.f] = r.v;
    delete d.ok;   /* 확정한 뒤 무엇이든 바꾸면 다시 확정해야 한다 */
  }
  return D;
}
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
export function clean(b) {
  const k = String((b && b.k) || ''), f = String((b && b.f) || ''), by = str(b && b.by, 20);
  if (!/^[eqg][A-Za-z0-9_-]{1,80}$/.test(k)) return { error: '건 번호가 올바르지 않습니다' };
  if (!Object.hasOwn(FIELDS, f)) return { error: '바꿀 수 없는 항목입니다' };
  if (!by) return { error: '기록자 이름을 먼저 골라 주세요' };
  let v = b.v;
  if (f === 'x') v = !!v;
  else if (f === 'ok') v = true;
  else if (f === 'sa') { v = v === '' || v == null ? '' : Number(v); if (v !== '' && !(v >= 0 && v < 1e12)) return { error: '금액을 확인해 주세요' }; }
  else if (f === 'sd') { v = str(v, 10); if (v && (!/^20\d\d-\d\d-\d\d$/.test(v) || !Number.isFinite(Date.parse(v)))) return { error: '날짜를 확인해 주세요' }; }
  else if (f === 'li') { v = str(v, 30); if (v && !/^(-|\d+)$/.test(v)) return { error: '문의를 확인해 주세요' }; }
  else v = str(v, 40);
  const rec = { t: Date.now(), k, f, v, by };
  if (f === 'ok') {
    const s = b.snap || {};
    rec.snap = { li: /^\d+$/.test(String(s.li || '')) ? String(s.li) : '', as: str(s.as, 40), qa: str(s.qa, 40), cl: str(s.cl, 40) };
    if (!rec.snap.as || !rec.snap.qa || !rec.snap.cl) return { error: '리드 담당, 견적 작성, 클로징을 모두 정해야 확정할 수 있습니다' };
  }
  return { rec };
}

export default async (req) => {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  const ok = auth.configured() && auth.valid(auth.cookieFrom({ cookie: req.headers.get('cookie') || '' }));
  if (!ok) return path === '/ops/revenue' ? new Response(null, { status: 302, headers: { ...H, location: '/ops' } }) : j({ error: 'unauthorized' }, 401);
  if (path === '/ops/revenue') return new Response(PAGE, { headers: { ...H, 'content-type': 'text/html; charset=utf-8' } });
  try {
    if (path === '/ops/revenue/data') {
      const [data, rows] = await Promise.all([load(new URL(req.url).searchParams.has('fresh')), readLines('ops', EDITS)]);
      return j({ ok: true, ...data, deals: replay(rows) });
    }
    if (path === '/ops/revenue/save') {
      if (req.method !== 'POST') return j({ error: 'method' }, 405);
      const c = clean(await req.json().catch(() => null));
      if (c.error) return j({ error: c.error }, 400);
      if (!(await append('ops', EDITS, c.rec))) return j({ error: '저장소에 쓰지 못했습니다' }, 500);
      const deals = replay(await readLines('ops', EDITS));
      return j({ ok: true, k: c.rec.k, deal: deals[c.rec.k] || null });
    }
  } catch (e) { return j({ error: String((e && e.message) || e) }, 500); }
  return j({ error: 'not found' }, 404);
};
