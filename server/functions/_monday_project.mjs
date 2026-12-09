/** 먼데이 「프로젝트」 보드 — 진짜 문의만 「신규 문의📥」 그룹에 올린다 (2026-12-09)
 *
 *  ── 왜 ──────────────────────────────────────────────────────────────
 *  영업이 매일 보는 보드는 「프로젝트」다(현황: NEW → 통화/자료송부 → 제안중 → 견적발행 → 완료/무산).
 *  리드 원장(Lead CRM)에는 모든 접수가 쌓이지만, 영업 진행은 프로젝트 보드에서 본다.
 *  그래서 컨설팅·알리미·견적 같은 진짜 문의는 프로젝트 보드에도 바로 올린다.
 *
 *  ── 무엇을 올리나 ──────────────────────────────────────────────────
 *    올림: 일반 문의 · 알리미 문의 · 현장진단 예약 · 몰 견적 · 맞춤 제안서 · 전화(수기)
 *    안 올림: 자료 신청(예지보전 가이드 등 다운로드) · 구독 · 기술지원 · 「(전화 클릭)」 · 테스트 접수
 *  같은 사람(이메일·전화·회사)이 같은 날 또 접수하면 새 줄을 만들지 않고 기존 줄에 업데이트로 붙인다.
 *
 *  ── 칸 ─────────────────────────────────────────────────────────────
 *    이름 = 회사명 · 프로젝트(text) = 「알리미 문의 · 프로모션 신청 · 긴급 경보 알리미 (메타)」 · 현황 = NEW
 *    연락처·이메일·문의 내용·리드 원장 링크는 첫 업데이트(댓글)로 남긴다.
 *
 *  환경변수: MONDAY_PROJECT_BOARD_ID(기본 9578284471) · MONDAY_PROJECT_OFF=1 ·
 *            MONDAY_PROJECT_FROM(이 시각 이후 접수만, 기본 2026-12-09T01:30:00Z — 그 전 11월~ 건은 손으로 옮겼다)
 */
import { get, set } from './_store.mjs';
import { mondayGql as gql, mondayToken } from './_monday.mjs';

const env = (k, d = '') => {
  try { const v = globalThis.__MNK_ENV_GET && globalThis.__MNK_ENV_GET(k); if (v != null && v !== '') return v; } catch (e) { /* 무시 */ }
  const v = process.env[k];
  return v == null || v === '' ? d : v;
};
export const PROJECT_BOARD = () => env('MONDAY_PROJECT_BOARD_ID', '9578284471');
export const PCOL = { project: 'text_mm0d1fx0', status: 'status' };
export const NEW_GROUP_TITLE = '신규 문의';
const MAP_KEY = 'monday-project.json';
const ALLOWED = ['일반 문의', '알리미 문의', '현장진단 예약', '몰 견적', '맞춤 제안서', '전화(수기)'];

const kstDate = (ts) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ts ? new Date(ts) : new Date());
const norm = v => String(v || '').replace(/[\s·()（）\-_/]/g, '').toLowerCase();
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** 프로젝트 보드에 올릴 접수인가 — 순수 함수(테스트용) */
export function shouldPush(lead, category) {
  if (!lead || !ALLOWED.includes(category)) return false;
  if (/전화\s*클릭/.test(String(lead.company || ''))) return false;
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
    return { ok: true, itemId };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}
