/** 신규 문의 3시간 응대 알림 (2026-12-09)
 *
 *  대상 보드: 「프로젝트」 보드의 「신규 문의📥」 그룹 (영업이 실제로 보는 곳 — 같은 날 리드 원장에서 옮김)
 *
 *  ── 왜 ──────────────────────────────────────────────────────────────
 *  문의가 보드에 기록된 뒤 아무도 손대지 않으면 「팔렸나 안 팔렸나」를 끝까지 추적할 수 없다.
 *  그래서 기록 후 3시간이 지나도록 응대가 적히지 않은 아이템을 찾아 담당자에게 알린다.
 *
 *  ── 「응대가 적혔다」의 기준 ────────────────────────────────────────
 *    · 「현황」이 NEW 에서 다른 값(통화/자료송부 · 제안중 · 견적발행 · 무산 …)으로 바뀌었다, 또는
 *    · 사람이 업데이트(댓글)를 하나라도 더 남겼다 — 첫 업데이트는 사이트가 자동으로 단 연락처라 세지 않는다
 *
 *  ── 알림 ────────────────────────────────────────────────────────────
 *    · 먼데이 알림(종 · 앱 푸시) — 보드 구독자 전원. MONDAY_REMIND_USERS(쉼표로 먼데이 사용자 id)로 바꿀 수 있다
 *    · 메일 한 통(밀린 건을 묶어서) — 일반 문의 담당(1015@) · 알리미 건이 있으면 알리미 담당도.
 *      MONDAY_REMIND_MAIL_TO 로 바꿀 수 있다. MONDAY_REMIND_MAIL_OFF=1 이면 메일 없음.
 *    · 한 아이템에 한 번만 (ops/monday-remind.json 에 기록)
 *    · 업무 시간(한국 08~20시)에만 보낸다. 밤사이 쌓인 건은 아침 8시 이후 첫 점검에 한꺼번에 간다.
 *    · 보드 기록 후 24시간이 지난 건, MONDAY_REMIND_SINCE(기본 2026-12-09T03:00:00Z) 전에 만든 건은 대상이 아니다
 *      (11월~ 문의를 한꺼번에 옮긴 줄들이 울리지 않게).
 *
 *  환경변수: MONDAY_REMIND_HOURS(기본 3) · MONDAY_REMIND_OFF=1 · MONDAY_REMIND_USERS · MONDAY_REMIND_MAIL_TO · MONDAY_REMIND_MAIL_OFF
 */
import { get, set } from './_store.mjs';
import { mondayGql as gql, mondayToken } from './_monday.mjs';
import { PROJECT_BOARD as BOARD, PCOL, NEW_GROUP_TITLE } from './_monday_project.mjs';
import { withMust } from './_staffto.mjs';
import { sendBrevo, generalTo, alarmTo } from './_route.mjs';

const env = (k, d = '') => {
  try { const v = globalThis.__MNK_ENV_GET && globalThis.__MNK_ENV_GET(k); if (v != null && v !== '') return v; } catch (e) { /* 무시 */ }
  const v = process.env[k];
  return v == null || v === '' ? d : v;
};
const KEY = 'monday-remind.json';
const H = 3600 * 1000;

/** 한국 시각 0~23 */
const kstHour = (t) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false }).format(new Date(t)));

/** 아이템 목록에서 알릴 대상을 고른다 — 순수 함수(테스트용) */
export function pickOverdue(items, { now, hours, sent, since }) {
  const s0 = since ? new Date(since).getTime() : 0;
  return (items || []).filter(it => {
    const t = new Date(it.created_at).getTime();
    if (!t) return false;
    if (t < s0) return false;                        // 한꺼번에 옮긴 줄
    if (now - t < hours * H) return false;           // 아직 3시간 안 됨
    if (now - t > 24 * H) return false;              // 너무 오래된 건은 대상 아님
    if (sent && sent[it.id]) return false;            // 이미 알림
    if ((it.updates || []).length > 1) return false; // 자동 업데이트 말고 사람이 남긴 것이 있음
    const st = ((it.column_values || []).find(c => c.id === PCOL.status) || {}).text || '';
    if (st && st !== 'NEW') return false;            // 현황이 바뀜
    return true;
  });
}

async function readSent() { try { return JSON.parse(await get('ops', KEY) || '{}'); } catch { return {}; } }

/** 한 번 돈다 — 절대 throw 하지 않는다 */
export async function remindOnce(opts = {}) {
  try {
    if (env('MONDAY_REMIND_OFF') === '1') return { skipped: 'off' };
    if (!mondayToken()) return { skipped: 'MONDAY_TOKEN 없음' };
    const now = opts.now || Date.now();
    const h = kstHour(now);
    if (!opts.force && (h < 8 || h >= 20)) return { skipped: '업무 시간 아님' };
    const hours = Number(env('MONDAY_REMIND_HOURS', '3')) || 3;

    /* 「신규 문의」 그룹의 줄 — 100개면 하루 접수량보다 넉넉하다 */
    const g = await gql(`query($b:[ID!]){ boards(ids:$b){ groups{ id title } } }`, { b: [BOARD()] });
    const grp = (g?.boards?.[0]?.groups || []).find(x => String(x.title || '').includes(NEW_GROUP_TITLE));
    if (!grp) return { skipped: '신규 문의 그룹 없음' };
    const d = await gql(`query($b:[ID!],$g:[String!]){ boards(ids:$b){ groups(ids:$g){ items_page(limit:100){
        items{ id name url created_at updates(limit:2){ id } column_values(ids:["${PCOL.status}","${PCOL.project}"]){ id text } } } } } }`, { b: [BOARD()], g: [grp.id] });
    const items = d?.boards?.[0]?.groups?.[0]?.items_page?.items || [];
    const sent = await readSent();
    const due = pickOverdue(items, { now, hours, sent, since: env('MONDAY_REMIND_SINCE', '2026-12-09T03:00:00Z') });
    if (!due.length) return { checked: items.length, due: 0 };

    /* 먼데이 알림 — 아이템마다 한 번 */
    let users = String(env('MONDAY_REMIND_USERS', '')).split(/[,\s]+/).filter(Boolean);
    if (!users.length) {
      try {
        const s = await gql(`query($b:[ID!]){ boards(ids:$b){ subscribers{ id } } }`, { b: [BOARD()] });
        users = (s?.boards?.[0]?.subscribers || []).map(u => String(u.id));
      } catch (e) { users = []; }
    }
    let notified = 0;
    for (const it of due) {
      for (const u of users) {
        try {
          await gql(`mutation($u:ID!,$t:ID!,$x:String!){ create_notification(user_id:$u, target_id:$t, target_type:Project, text:$x){ text } }`,
            { u, t: it.id, x: `⏰ 「${it.name}」 문의가 기록된 지 ${hours}시간이 지났는데 응대 기록이 없습니다. 업데이트를 남기거나 현황을 바꿔 주세요.` });
          notified++;
        } catch (e) { /* 다음 사람 */ }
      }
    }

    /* 메일 — 밀린 건 묶어서 한 통 */
    let mail = { skipped: 'off' };
    if (env('MONDAY_REMIND_MAIL_OFF') !== '1') {
      const fixed = String(env('MONDAY_REMIND_MAIL_TO', '')).trim();
      const hasAlarm = due.some(it => /알리미/.test(((it.column_values || []).find(c => c.id === PCOL.project) || {}).text || ''));
      const to = fixed ? withMust(fixed) : withMust([...generalTo(), ...(hasAlarm ? alarmTo() : [])]);
      const fields = {};
      due.forEach((it, i) => {
        const kst = new Date(it.created_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        fields[`${i + 1}. ${it.name}`] = `기록 ${kst}` + (it.url ? ` · ${it.url}` : '');
      });
      fields['할 일'] = '프로젝트 보드 「신규 문의」에서 응대 내용을 업데이트로 남기거나 「현황」을 NEW 에서 바꿔 주세요.';
      try { mail = await sendBrevo({ to, subject: `[신규 문의 응대 알림] ${hours}시간째 응대 기록 없는 문의 ${due.length}건`, fields }); }
      catch (e) { mail = { ok: false, error: String(e && e.message || e) }; }
    }

    const mark = { ...(await readSent()) };
    for (const it of due) mark[it.id] = new Date(now).toISOString();
    /* 지도는 7일 지난 것을 지운다 — 대상은 어차피 24시간 이내뿐 */
    for (const k of Object.keys(mark)) if (now - new Date(mark[k]).getTime() > 7 * 24 * H) delete mark[k];
    await set('ops', KEY, JSON.stringify(mark));
    return { checked: items.length, due: due.length, notified, mail: !!(mail && mail.ok), items: due.map(it => it.name) };
  } catch (e) {
    return { error: String(e && e.message || e) };
  }
}
