#!/usr/bin/env node
/* ============================================================
   Monnit Korea — 정적 프리렌더 + AI/SEO 자산 빌드 스크립트
   실행:  node build.js
   Cloudflare: wrangler.toml [build] command 에서 실행 (node build.js → cloudflare/prepare.mjs)
   ------------------------------------------------------------
   app.js 의 콘텐츠 데이터(APPS/PRODUCTS/CASE_DATA 등)를 읽어
   - robots.txt / sitemap.xml / llms.txt / llms-full.txt
   - /pages/*.html  (JS 없이 읽히는 정적 콘텐츠 페이지)
   를 생성합니다. 해시 SPA는 그대로 두고, 크롤러용 정적 경로를 병행 제공.
   ============================================================ */
const fs = require('fs');
const path = require('path');

/* ---------- 배포 전 필수 파일 점검 (2026-09-17) ----------
   폴더째 덮어쓰기(Finder 「대치」 등)로 js/·server/functions/ 안의 파일이 통째로 사라진 채
   커밋된 적이 두 번 있었습니다(2026-09-16 · 09-17). 그러면 함수 묶기 단계에서 알아보기 어려운
   오류로 배포가 멈추고, 사이트는 예전 배포에 머뭅니다. 여기서 먼저 찾아 한국어로 알려 줍니다.
   · 함수 파일이 불러오는 상대 경로(import · require)가 실제로 있는지
   · index.html · 프로모션 랜딩이 불러오는 /js/*.js · 루트 스크립트가 있는지 */
(function preflight() {
  const missing = [];
  const exists = f => fs.existsSync(f);
  const FN = path.join(__dirname, 'server', 'functions');
  const scan = (dir) => {
    if (!exists(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const f = path.join(dir, name);
      if (fs.statSync(f).isDirectory()) { scan(f); continue; }
      if (!/\.(m?js)$/.test(name)) continue;
      const src = fs.readFileSync(f, 'utf8');
      const re = /(?:import\s[^'"]*?from\s*|import\s*\(\s*|require\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
      let m;
      while ((m = re.exec(src))) {
        const target = path.resolve(path.dirname(f), m[1]);
        if (!exists(target) && !exists(target + '.js') && !exists(target + '.mjs')) missing.push(path.relative(__dirname, f) + ' → ' + m[1]);
      }
    }
  };
  scan(FN);
  scan(path.join(__dirname, 'server', 'lib'));
  scan(path.join(__dirname, 'server', 'edge'));
<<<<<<< HEAD
  const pages = ['index.html', 'promo-consulting.html', 'promo-modbus.html', 'promo-proposal.html', 'promo-alarm.html', 'promo-residence.html', 'promo-remote.html', 'promo-scada.html', 'promo-fab-utility.html', 'bio/index.html', 'factory/index.html', 'insurance/index.html', 'hvac/index.html', 'promo.html', 'visit.html', 'promo/temperature/index.html', 'promo/webinar/index.html'];
=======
  const pages = ['index.html', 'promo-consulting.html', 'promo-modbus.html', 'promo-proposal.html', 'promo-alarm.html', 'promo-residence.html', 'promo-remote.html', 'promo-scada.html', 'promo-fab-utility.html', 'promo-knowhow.html', 'promo.html', 'visit.html', 'promo/temperature/index.html', 'promo/webinar/index.html'];
>>>>>>> 35bd455a62fbe58a497544782f46032103df6687
  for (const pg of pages) {
    const f = path.join(__dirname, pg);
    if (!exists(f)) { missing.push('(페이지 없음) ' + pg); continue; }
    const html = fs.readFileSync(f, 'utf8');
    for (const m of html.matchAll(/<script[^>]+src=["'](\/[^"'?#]+\.js)/g)) {
      if (!exists(path.join(__dirname, m[1]))) missing.push(pg + ' → ' + m[1]);
    }
    /* 2026-10-02 알리미 랜딩이 외부 CSS(/css/promo-alarm.css)를 쓰게 되어 스타일시트도 확인 */
    for (const m of html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["'](\/[^"'?#]+\.css)/g)) {
      if (!exists(path.join(__dirname, m[1]))) missing.push(pg + ' → ' + m[1]);
    }
  }
  /* 2026-10-02 폼 전송 설정 일치 — js/monnit-send.js 는 app.js 의 sendLead 사본입니다.
     한쪽만 바꾸면 알리미 랜딩 접수가 다른 경로로 나가므로 배포를 멈춥니다. */
  try {
    const sendJs = path.join(__dirname, 'js', 'monnit-send.js');
    if (exists(sendJs)) {
      const a = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
      const b = fs.readFileSync(sendJs, 'utf8');
      for (const k of ['NOTIFY_VIA', 'NOTIFY_BOTH', 'STATICFORMS_KEY', 'WEB3FORMS_KEY']) {
        const re = new RegExp('const ' + k + '\\s*=\\s*([^;]+);');
        const va = (a.match(re) || [])[1], vb = (b.match(re) || [])[1];
        if (!va || !vb || va.trim() !== vb.trim()) missing.push('폼 전송 설정 불일치 ' + k + ' — app.js 와 js/monnit-send.js 를 같은 값으로 맞춰 주세요');
      }
    }
  } catch (e) { missing.push('폼 전송 설정 검사 실패: ' + e.message); }
  if (missing.length) {
    console.error('\n[build] ✖ 필수 파일이 빠져 있어 배포를 멈춥니다 (' + missing.length + '곳)');
    missing.slice(0, 40).forEach(x => console.error('   · ' + x));
    console.error('   → 폴더를 통째로 「대치」하지 말고 파일 단위로 덮어쓰거나, 이전 커밋에서 파일을 되살려 주세요.\n');
    process.exit(1);
  }
  console.log('[build] 필수 파일 점검 OK');
  if (process.env.PREFLIGHT_ONLY) process.exit(0);   /* 점검만 (적용-복구파일.sh) */
})();

/* ═══ 배포 불가 파일명 정리 (2026-10-02) ═══
   서버는 이름에 # 또는 ? 가 들어간 파일이 하나라도 있으면 배포 전체를 거부합니다.
     "Invalid filename '…#Uc9c1….md'. Deployed filenames cannot contain # or ? characters"
   맥에서 압축을 풀 때 한글 파일명이 「#Uc801#Uc6a9…」 처럼 깨진 사본이 생기고,
   그게 저장소에 함께 올라가 10/1 오후부터 배포가 전부 실패했습니다.
   폴더를 덮어써도 저장소의 옛 파일은 지워지지 않으므로, 빌드할 때마다 여기서 정리합니다.
     · 한글 이름 원본이 있으면 깨진 사본을 지움
     · 원본이 없으면 한글 이름으로 되돌림 */
(function cleanBadFilenames() {
  const dec = n => n.replace(/#U([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  let removed = 0, renamed = 0, left = [];
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === '.wrangler') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!/[#?]/.test(e.name)) continue;
      const fixed = dec(e.name).replace(/[#?]/g, '_');
      const q = path.join(d, fixed);
      try {
        if (fs.existsSync(q)) { fs.unlinkSync(p); removed++; }
        else { fs.renameSync(p, q); renamed++; }
      } catch (err) { left.push(path.relative(__dirname, p)); }
    }
  };
  walk(__dirname);
  if (removed || renamed) console.log('[build] 배포 불가 파일명 정리 — 깨진 사본 ' + removed + '개 삭제, ' + renamed + '개 이름 복원');
  if (left.length) { console.error('[build] ✖ # · ? 가 들어간 파일을 정리하지 못했습니다: ' + left.join(', ')); process.exit(1); }
})();

/* ═══ 꼭 있어야 하는 파일 점검 (2026-10-04) ═══
   제안서 PDF 글꼴 · 메일 로고/표지 · 알리미 메일 이미지가 저장소에서 빠진 채 배포되어
   제안서 「생성 실패」·메일 이미지 깨짐이 났다. 빠지면 배포 로그 맨 위에 크게 남긴다. */
(function checkRequiredAssets(){
  const need = ['assets/fonts/Pretendard-Regular.ttf', 'assets/fonts/Pretendard-Bold.ttf', 'assets/fonts/Pretendard-ExtraBold.ttf',
    'assets/brand/monnit-korea-white-480.png', 'assets/brand/proposal-cover-1200.jpg', 'email/images/case-fire.jpg'];
  const miss = need.filter(f => !fs.existsSync(path.join(__dirname, f)));
  if (miss.length) console.error('\n[build] ⚠ 필수 파일이 저장소에 없습니다 — ' + miss.join(', ') + '\n        제안서 PDF·메일 이미지가 깨집니다. 해당 폴더를 저장소에 올려 주세요.\n');
  else console.log('[build] 필수 파일 확인 — 글꼴·메일 이미지 OK');
})();

const SITE = 'https://monnit.co.kr';           // 대표 도메인
const TODAY = new Date().toISOString().slice(0, 10);
const OUT_PAGES = path.join(__dirname, 'pages');

/* ---------- app.js 에서 데이터 리터럴 추출 (괄호 균형 파싱) ---------- */
const APPJS = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
function extract(decl) {
  const i = APPJS.indexOf(decl);
  if (i < 0) return null;
  let j = APPJS.indexOf('=', i) + 1;
  while (/\s/.test(APPJS[j])) j++;
  const open = APPJS[j], close = open === '[' ? ']' : '}';
  let depth = 0, inStr = false, strCh = '', esc = false, k = j;
  for (; k < APPJS.length; k++) {
    const c = APPJS[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === strCh) inStr = false; continue; }
    if (c === '"' || c === "'" || c === '`') { inStr = true; strCh = c; continue; }
    if (c === '/' && APPJS[k + 1] === '*') { k = APPJS.indexOf('*/', k) + 1; continue; }
    if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) { k++; break; } }
  }
  try { return (new Function('return (' + APPJS.slice(j, k) + ')'))(); }
  catch (e) { console.warn('[build] 추출 실패:', decl, e.message); return null; }
}

/* ============================================================
   ========== 데이터 소스: 구글 시트 우선, 실패 시 리터럴 폴백 ==========
   빌드 시 시트를 직접 읽어 사람(SPA)과 봇(정적 페이지)이 항상
   같은 콘텐츠를 보게 합니다. 시트 응답 실패 시 app.js 하드코딩
   리터럴로 자동 폴백 — 빌드는 절대 실패하지 않습니다.
   환경변수 SHEET_SOURCE=off 로 폴백을 강제할 수 있습니다.
   ============================================================ */
const SHEET_ID = '1CoU6Mm3heJHCLnWGqKthP015CADdc-J73YMb_Bf8qsc';

function parseCSVBuild(text) {
  const rows = []; let row = [], field = '', i = 0, inQ = false;
  text = text.replace(/^\uFEFF/, '');
  while (i < text.length) {
    const ch = text[i];
    if (inQ) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } inQ = false; i++; continue; } field += ch; i++; continue; }
    if (ch === '"') { inQ = true; i++; continue; }
    if (ch === ',') { row.push(field); field = ''; i++; continue; }
    if (ch === '\r') { i++; continue; }
    if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
    field += ch; i++;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}
function csvToObjects(text) {
  const rows = parseCSVBuild(text);
  if (rows.length < 2) return [];
  const head = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map(r => { const o = {}; head.forEach((h, idx) => { if (h) o[h] = (r[idx] || '').trim(); }); return o; });
}
async function fetchTab(tab) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}&_=${Date.now()}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { redirect: 'follow' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const t = await res.text();
      if (/^\s*</.test(t)) throw new Error('HTML 응답(시트 비공개?)');
      return csvToObjects(t);
    } catch (e) { if (attempt === 3) throw new Error(`[${tab}] ${e.message}`); await new Promise(r => setTimeout(r, 700 * attempt)); }
  }
}
const splitL = (s, sep) => String(s || '').split(sep || '||').map(x => x.trim()).filter(Boolean);
const partsOf = s => String(s || '').split('::').map(x => x.trim());

/* 시트 행 → 빌더가 쓰는 구조로 변환 */
function convertSheet(D, prodCats) {
  const CATEGORIES = {};
  D.AppCategories.forEach(r => { if (r.key) CATEGORIES[r.key] = { name: r.name || r.key, label: r.label || '' }; });
  const APPS = D.Applications.filter(r => r.id && r.name).map(r => ({
    id: r.id, name: r.name, cat: r.cat, desc: r.desc || '', sensors: r.sensors || '',
    popularity: parseFloat(r.popularity) || 0, isNew: /^(true|1)$/i.test(r.isnew || ''), added: r.added || ''
  }));
  const APP_DETAILS = {};
  D.AppDetails.forEach(r => {
    if (!r.key) return;
    const has = f => (r[f] || '').trim();
    if (!has('customerlead') && !has('challengelead') && !has('solutionlead')) return;
    APP_DETAILS[r.key] = {
      snapshot: splitL(r.snapshot).map(x => { const p = partsOf(x); return { label: p[0] || '', value: p[1] || '', desc: p[2] || '' }; }),
      customer: { lead: r.customerlead || '', paragraphs: splitL(r.customerparagraphs) },
      challenge: { lead: r.challengelead || '', pains: splitL(r.pains).map(x => { const p = partsOf(x); return { title: p[0] || '', desc: p.slice(1).join(' · ') }; }) },
      solution: { lead: r.solutionlead || '', paragraphs: splitL(r.solutionparagraphs), sensors: splitL(r.sensors) },
      proposal: { lead: r.proposallead || '', phases: splitL(r.phases).map(x => { const p = partsOf(x); return { tag: p[0] || '', title: p[1] || '', desc: p[2] || '', duration: p[3] || '' }; }) },
      roi: { lead: r.roilead || '', metrics: splitL(r.metrics).map(x => { const p = partsOf(x); return { num: p[0] || '', desc: p.slice(1).join(' · ') }; }), before: r.before || '', after: r.after || '' }
    };
  });
  const CASE_DATA = {};
  D.Cases.forEach(r => {
    if (!r.key || !r.name) return;
    CASE_DATA[r.key] = {
      num: r.num || '', industry: r.industry || '', name: r.name, title: r.title || '', tagline: r.tagline || '', about: r.about || '',
      qs: splitL(r.qs).map(x => { const p = partsOf(x); return { n: p[0] || '', l: p[1] || '' }; }),
      challenges: splitL(r.challenges),
      solutions: splitL(r.solutions).map(x => { const p = partsOf(x); return { t: p[0] || '', d: p.slice(1).join(' · ') }; }),
      results: splitL(r.results).map(x => { const p = partsOf(x); return { n: p[0] || '', l: p[1] || '' }; }),
      quote: r.quote || '', cite: r.cite || ''
    };
  });
  const koToCat = {}; (prodCats || []).forEach(c => { koToCat[(c.ko || '').trim()] = c.id; });
  const PRODUCTS = D.Products.filter(r => r.name).map(r => ({
    c: koToCat[(r.category || '').trim()] || r.category || '', g: r.group || '', n: r.name, d: r.desc || '', u: r.url || ''
  }));
  return {
    CATEGORIES, APPS, APP_DETAILS, CASE_DATA, PRODUCTS,
    CUSTOMERS: D.Customers.filter(r => r.name).map(r => ({ n: r.name, i: r.industry || '', h: r.headline || '', a: r.apps || '' })),
    AWARDS: D.Awards.filter(r => r.name).map(r => ({ y: r.year || '', n: r.name, c: r.category || '', note: r.note || '', url: r.url || '' })),
    PARTNERS: D.Partners.filter(r => r.name).map(r => ({ n: r.name, r: r.region || '', d: r.desc || '', url: r.url || '' })),
    BLOG: D.Blog.filter(r => r.title).map(r => ({ date: r.date || '', title: r.title, body: r.body || '', thumb: r.thumb || '', url: r.url || '' })),
    WHITEPAPERS: D.Whitepapers.filter(r => r.title).map(r => ({ icon: r.icon || '', title: r.title, desc: r.desc || '', url: r.url || '' })),
    PROMOS: D.Promotions.filter(r => r.title).map(r => ({ id: r.id || '', title: r.title, period: r.period || '', badge: r.badge || '', ended: /^(true|1)$/i.test(r.ended || ''), desc: r.desc || '', link: r.link || '', order: r.order || '' }))
  };
}

async function loadDataSource(prodCats) {
  if (process.env.SHEET_SOURCE === 'off') throw new Error('SHEET_SOURCE=off (폴백 강제)');
  const tabNames = ['AppCategories', 'Applications', 'AppDetails', 'Cases', 'Customers', 'Awards', 'Partners', 'Blog', 'Whitepapers', 'Promotions', 'Products'];
  const D = {};
  for (const t of tabNames) D[t] = await fetchTab(t);
  if (D.Applications.length < 10 || D.Products.length < 10 || !D.Cases.length) throw new Error('필수 탭이 비어있거나 비정상');
  return convertSheet(D, prodCats);
}

/* ---- 코드 영역 데이터(시트에 없는 것)는 항상 리터럴에서 ---- */
const PRODUCT_CATS = extract('var PRODUCT_CATS =') || [];
const APP_TO_CUSTOMERS = extract('const APP_TO_CUSTOMERS =') || {};
const CAT_DESCRIPTIONS = extract('const CAT_DESCRIPTIONS =') || {};
const REGION_KO = extract('const REGION_KO =') || {};

(async () => { /* ===== 메인: 데이터 로드 후 전체 빌드 ===== */
let __src = null, __from = '구글 시트';
try { __src = await loadDataSource(PRODUCT_CATS); }
catch (e) { __from = 'app.js 리터럴 (폴백: ' + e.message + ')'; }
console.log('[build] 데이터 소스:', __from);
const CATEGORIES = __src ? __src.CATEGORIES : (extract('let CATEGORIES =') || {});
const APPS = __src ? __src.APPS : (extract('let APPS =') || []);
const PRODUCTS = __src ? __src.PRODUCTS : (extract('var PRODUCTS =') || []);
const CASE_DATA = __src ? __src.CASE_DATA : (extract('let CASE_DATA =') || {});
/* 2026-11-19 활용 분야 콘텐츠 출처 스위치 — app.js 의 APP_CONTENT_FROM_CODE 와 같은 값으로 유지 */
const APP_CONTENT_FROM_CODE = true;
const APP_DETAILS = (__src && !APP_CONTENT_FROM_CODE) ? __src.APP_DETAILS : (extract('let APP_DETAILS =') || {});
if (APP_CONTENT_FROM_CODE && __src) { const _d = {}; (extract('let APPS =') || []).forEach(a => { _d[a.id] = a.desc; }); APPS.forEach(a => { if (_d[a.id]) a.desc = _d[a.id]; }); }
const AWARDS = __src ? __src.AWARDS : (extract('let AWARDS =') || []);
const PARTNERS = __src ? __src.PARTNERS : (extract('let PARTNERS =') || []);
const CUSTOMERS = __src ? __src.CUSTOMERS : (extract('let CUSTOMERS =') || []);
const BLOG = __src ? __src.BLOG : (extract('let BLOG =') || []);
const WHITEPAPERS = __src ? __src.WHITEPAPERS : (extract('let WHITEPAPERS =') || []);
let PROMOS = __src ? __src.PROMOS : (extract('let PROMOS =') || []);
/* app.js 의 내장 프로모션(시트에 없는 항목)을 정적 페이지에도 반영 */
const BUILTIN_PROMOS = extract('const BUILTIN_PROMOS =') || [];
BUILTIN_PROMOS.forEach(b => { if (!PROMOS.some(p => p.id === b.id)) PROMOS.push(b); });
/* 시트 행의 link·image 가 비어 있으면 같은 id 내장값으로 채움 (app.js 와 같은 규칙, 2026-11-02) */
PROMOS.forEach(p => { const b = BUILTIN_PROMOS.find(x => x.id === p.id); if (!b) return; if (!p.link && b.link) p.link = b.link; if (!p.image && b.image) p.image = b.image; });
/* order 는 0 도 유효한 값입니다. parseInt()||999 로 쓰면 0 이 falsy 라
   맨 앞에 두려던 카드가 맨 뒤로 갑니다. 실제로 「긴급 경보 알리미」가
   화면에서는 첫 칸, 이 정적 스냅샷에서는 마지막 칸으로 어긋나 있었습니다.
   app.js 의 sortPromos 는 (a.order||0) 을 쓰므로 둘이 달랐던 것입니다. */
const promoOrd = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 999; };
PROMOS = PROMOS.sort((a, b) => promoOrd(a.order) - promoOrd(b.order));

/* ---------- data.js 에서 지식베이스/가이드 로드 ---------- */
let KNOWLEDGEBASE = [], GUIDES = [];
try {
  const DATAJS = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
  /* data.js 는 브라우저용이라 값을 window.__KB_BASE / window.GUIDES 에 담는다.
     Node 에는 window 가 없어 예전 코드는 "window is not defined" 로 통째로 실패했고,
     그 결과 knowledgebase, guides, kb- 및 guide- 계열 15개 페이지가 생성되지 않았다.
     생성되지 않은 pages 하위 html 은 아래 정리 단계에서 삭제되므로 배포본이 404 가 됐다.
     window/document 를 흉내 낸 샌드박스를 넣어 값만 안전하게 꺼낸다. */
  const win = {};
  const doc = {
    addEventListener() {}, removeEventListener() {},
    querySelector() { return null; }, querySelectorAll() { return []; },
    getElementById() { return null; },
    createElement() { return { style: {}, setAttribute() {}, appendChild() {} }; },
    head: { appendChild() {} }, body: { appendChild() {} }
  };
  (new Function('window', 'self', 'globalThis', 'document', 'location', 'navigator', DATAJS))(
    win, win, win, doc, { href: '', hostname: '' }, { userAgent: '' }
  );
  KNOWLEDGEBASE = win.__KB_BASE || win.KNOWLEDGEBASE || [];
  GUIDES        = win.GUIDES    || [];
  console.log(`[build] data.js 로드 OK — 지식베이스 ${KNOWLEDGEBASE.length}건, 가이드 ${GUIDES.length}건`);
} catch (e) { console.warn('[build] data.js 로드 실패(지식베이스 생략):', e.message); }

/* 본문 HTML 새니타이즈 — script/iframe/이벤트핸들러 제거 */
const sanitize = h => String(h || '')
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<iframe[\s\S]*?(<\/iframe>|\/>)/gi, '')
  .replace(/<style[\s\S]*?<\/style>/gi, '')
  .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
  .replace(/\son\w+\s*=\s*'[^']*'/gi, '');
/* 카테고리↔슬러그 표는 app.js 가 유일한 출처입니다 (라우터도 같은 표를 씁니다).
   여기서 따로 들고 있으면 한쪽만 고쳤을 때 생성 경로와 라우터가 어긋납니다. */
const CAT_SLUG_MAP = extract('const CAT_SLUG_MAP');
if (!CAT_SLUG_MAP) {
  console.error('[build] app.js 에서 CAT_SLUG_MAP 을 찾지 못했습니다 — 빌드를 멈춥니다.');
  process.exit(1);
}
const slugKo = s => CAT_SLUG_MAP[s] || String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'etc';

/* ---------- 유틸 ---------- */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const CATNAME = { sensors: '무선 센서', gateways: '게이트웨이', software: '통합관제 소프트웨어', accessories: '액세서리·연동장치' };

/* ═══════════════════════════════════════════════════════════════════
   SSG — 경로마다 완전한 HTML 파일을 만듭니다 (2026-07 path 라우팅 전환)
   · /pages/app-temp.html  →  /app/temp/index.html
   · 이름이 달랐던 정적 슬러그를 SPA 라우트 이름으로 통일합니다
     company→who-we-are · solutions→applications · cases→stories
   · 각 파일은 index.html(SPA 껍데기)에 그 경로의 제목·설명·본문을 넣은 것이라
     크롤러는 바로 읽고, 사람은 그 위에서 SPA 로 이어집니다.
   ═══════════════════════════════════════════════════════════════════ */
let _lastParts = null;
const SLUG_ROUTE = {
  company:'who-we-are', solutions:'applications', cases:'stories',
  customers:'customers', products:'products', partners:'partners', awards:'awards',
  blog:'blog', knowledgebase:'knowledgebase', guides:'guides',
  contact:'contact', promotions:'promotions'
};
function slugToRoute(slug){
  if (slug.indexOf('app-')===0)   return 'app/'   + slug.slice(4);
  if (slug.indexOf('case-')===0)  return 'case/'  + slug.slice(5);
  if (slug.indexOf('kb-')===0)    return 'kb/'    + slug.slice(3);
  if (slug.indexOf('guide-')===0) return 'guide/' + slug.slice(6);
  return SLUG_ROUTE[slug] || slug;
}
const slugToPath = slug => '/' + slugToRoute(slug);

/* 본문 안의 예전 주소를 새 경로로 바꿉니다 (정적 페이지끼리 서로 거는 링크) */
function fixLinks(html){
  return String(html || '')
    .replace(/\/pages\/app-([a-z0-9-]+)\.html/gi,   '/app/$1')
    .replace(/\/pages\/case-([a-z0-9-]+)\.html/gi,  '/case/$1')
    .replace(/\/pages\/kb-([a-z0-9-]+)\.html/gi,    '/kb/$1')
    .replace(/\/pages\/guide-([a-z0-9-]+)\.html/gi, '/guide/$1')
    .replace(/\/pages\/company\.html/gi,    '/who-we-are')
    .replace(/\/pages\/solutions\.html/gi,  '/applications')
    .replace(/\/pages\/cases\.html/gi,      '/stories')
    .replace(/\/pages\/([a-z0-9-]+)\.html/gi, '/$1')
    .replace(/\/#(app|case|kb|guide|promotions)\//g, '/$1/')
    .replace(/\/#([a-z-]+)/g, '/$1')
    /* 같은 페이지를 다시 가리키는 "인터랙티브 버전 보기" 안내는 뺍니다 */
    .replace(/\s*·\s*<a href="[^"]*">인터랙티브 버전 보기<\/a>/g, '');
}

/* index.html 껍데기를 읽어 경로별 SEO 머리말과 본문을 심습니다 */
let SHELL = '';
try { SHELL = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'); }
catch (e) { console.warn('[build] index.html 을 읽지 못해 SSG 를 건너뜁니다'); }

/* ═══════════════════════════════════════════════════════════════════
   껍데기(index.html) 온전성 검사 — 빌드 시작 전에 막습니다.

   이 검사가 없어서 생긴 사고(2026-08-29):
     랜딩 페이지 파일이 index.html 이라는 이름 그대로 루트에 저장되면서
     홈페이지를 덮어썼고, build.js 가 그 랜딩을 껍데기로 삼아
     faqs · our-solution · what-we-do · whitepaper · newsletter 를 생성했습니다.
     생성된 페이지들은 자기 제목만 남고 본문이 전부 랜딩으로 바뀌었습니다.
     또 홈에 다른 페이지의 크롤러 블록(ssg-content)이 남아
     접속 직후 1초간 엉뚱한 화면이 스쳐 지나갔습니다.
   → 이제 껍데기가 정상이 아니면 빌드가 즉시 멈춥니다.
   ═══════════════════════════════════════════════════════════════════ */
(function verifyShell(){
  if (!SHELL) return;
  const views = new Set([...SHELL.matchAll(/id="view-([a-z-]+)"/g)].map(m => m[1]));
  const bad = [];
  if (views.size < 15)          bad.push('SPA 화면(view-*) 이 ' + views.size + '개뿐입니다 — 홈페이지 껍데기가 아닌 것 같습니다');
  if (!/id="view-home"/.test(SHELL)) bad.push('view-home 이 없습니다');
  if (!/src="\/app\.js/.test(SHELL))  bad.push('app.js 를 불러오지 않습니다');
  if (/id="ssg-content"/.test(SHELL)) bad.push('다른 페이지의 크롤러 블록(ssg-content)이 홈에 남아 있습니다 — 접속 직후 그 내용이 잠깐 보입니다');
  if (bad.length){
    console.error('\n[build] ✗ index.html 이 정상 홈페이지 껍데기가 아닙니다:');
    bad.forEach(x => console.error('        · ' + x));
    console.error('        → 정상 index.html 로 되돌린 뒤 다시 빌드하세요.');
    console.error('        이대로 두면 사이트 전체 페이지가 잘못된 내용으로 생성됩니다.\n');
    process.exit(1);
  }
  console.log('[build] 껍데기 검사 OK — SPA 화면 ' + views.size + '개 확인');
})();

/* [SEO 2026-08-28] 생성 페이지에는 페이지 고유 <h1> 이 따로 들어갑니다.
   공통 셸의 히어로 제목까지 <h1> 이면 페이지마다 H1 이 2개가 되어
   검색엔진이 그 페이지의 주제를 판단하지 못합니다. → 셸 쪽만 <h2> 로 낮춥니다.
   스타일은 .nh-hero-title 클래스가 담당하므로 화면은 전혀 바뀌지 않습니다.
   (index.html 홈 자체는 build.js 가 쓰지 않으므로 <h1> 그대로 유지됩니다) */
try { SHELL = SHELL.replace(/<h1(\s+class="nh-hero-title"[\s\S]*?)<\/h1>/, '<h2$1</h2>'); } catch (e) {}

/* ═══════════════════════════════════════════════════════════════════
   공통 셸(SPA 뷰 19개) 격납 — 페이지 간 중복 콘텐츠 제거
   ───────────────────────────────────────────────────────────────────
   index.html 에는 홈·제품·활용분야·회사소개 등 모든 화면이 통째로 들어 있습니다.
   SSG 페이지는 이 껍데기를 재사용하므로, 지금까지 모든 경로가 서로 98% 동일한
   HTML 을 내보내 크롤러가 중복으로 판정했습니다.

   그래서 크롤러가 받는 HTML 에서는 <section class="view"> 19개를 통째로 빼
   <script type="text/html"> 안에 넣습니다. 스크립트 내용은 문서 텍스트로 취급되지
   않으므로 각 페이지에는 [네비게이션 + 그 페이지 고유 본문(#ssg-content) + 푸터]
   만 남습니다.

   브라우저에서는 바로 아래 부트스트랩이 app.js 보다 먼저 실행돼 원래 DOM 을
   <main> 안에 그대로 복원합니다. createContextualFragment 를 쓰므로 뷰 안의
   인라인 <script>(홈 솔루션 파인더 등)도 정상 실행됩니다. 즉 사람이 보는 화면과
   SPA 동작은 이전과 완전히 동일합니다.

   ※ index.html(홈) 자체는 건드리지 않습니다 — 홈은 뷰가 그대로 있어야 합니다.
   ═══════════════════════════════════════════════════════════════════ */
function stashShellViews(html){
  const lines = html.split('\n');
  const kept = [], stash = [];
  let buf = null;
  for (const ln of lines){
    if (buf === null){
      if (/^<section class="view[ "]/.test(ln)) { buf = [ln]; continue; }
      kept.push(ln);
      continue;
    }
    buf.push(ln);
    if (/^<\/section>/.test(ln)) { stash.push(buf.join('\n')); buf = null; }
  }
  /* 파싱이 어긋나면(껍데기 구조 변경 등) 아무것도 하지 않고 원본을 그대로 씁니다 */
  if (buf !== null || !stash.length) return html;

  let out = kept.join('\n');
  if (out.indexOf('</main>') < 0) return html;

  /* 스크립트 안에 들어가므로 </script> 시퀀스만 무해화 (복원 시 되돌립니다) */
  const payload = stash.join('\n').replace(/<\/script/gi, '<\\/script');

  const boot =
    '\n<!-- SPA 화면 원본 — 아래 스크립트가 app.js 보다 먼저 <main> 으로 복원합니다 -->\n'
    + '<script type="text/html" id="mk-shell-views">' + payload + '</script>\n'
    + '<script>(function(){'
    +   'var b=document.getElementById("mk-shell-views"),m=document.querySelector("main");'
    +   'if(!b||!m)return;'
    +   'var h=b.textContent.replace(/<\\\\\\/script/g,"<\\/script");'
    +   'var t=document.createElement("div");t.innerHTML=h;'
    /* innerHTML 로 만든 <script> 는 실행되지 않으므로, 삽입 뒤 새 script 로 교체해
       원래처럼 실행시킵니다 (홈 솔루션 파인더 등 뷰 안 인라인 스크립트 3개) */
    +   'var s=[].slice.call(t.querySelectorAll("script"));'
    +   'while(t.firstChild)m.appendChild(t.firstChild);'
    +   'for(var i=0;i<s.length;i++){var o=s[i],n=document.createElement("script"),k;'
    +     'for(k=0;k<o.attributes.length;k++)n.setAttribute(o.attributes[k].name,o.attributes[k].value);'
    +     'n.text=o.textContent;'
    +     'if(o.parentNode)o.parentNode.replaceChild(n,o);}'
    +   'if(b.parentNode)b.parentNode.removeChild(b);'
    + '})();</script>\n';

  return out.replace('</main>', '</main>' + boot);
}

function ssgWrite(slug, parts){
  if (!SHELL || !parts) return;
  const route = slugToRoute(slug);
  const url   = SITE + '/' + route;
  const title = String(parts.title || '');
  const desc  = String(parts.desc  || '');
  let h = SHELL;
  const set = (re, val) => { h = h.replace(re, val); };
  set(/<title>[\s\S]*?<\/title>/, '<title>' + esc(title) + '</title>');
  set(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">');
  set(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + url + '">');
  set(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(title) + '">');
  set(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(desc) + '">');
  set(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + url + '">');
  set(/<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + esc(title) + '">');
  set(/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + esc(desc) + '">');
  if (parts.image){
    set(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + parts.image + '">');
    set(/<meta name="twitter:image" content="[^"]*">/, '<meta name="twitter:image" content="' + parts.image + '">');
  }
  if (parts.jsonld){
    h = h.replace('</head>', '<script type="application/ld+json">' + JSON.stringify(parts.jsonld) + '</script>\n</head>');
  }

  /* [SEO] 이동 경로(BreadcrumbList) — 검색결과에 계층이 표시됩니다.
     예: monnit.co.kr › 활용 분야 › 온도 모니터링 */
  {
    const SEC = { 'app':['활용 분야','/applications'], 'case':['도입 사례','/stories'],
                  'kb':['기술 지식베이스','/knowledgebase'], 'guide':['기술지원 가이드','/guides'],
                  'promotions':['프로모션','/promotions'] };
    const crumbs = [{ '@type':'ListItem', position:1, name:'Monnit Korea', item: SITE + '/' }];
    const seg = route.split('/');
    if (seg.length > 1 && SEC[seg[0]]) crumbs.push({ '@type':'ListItem', position:2, name: SEC[seg[0]][0], item: SITE + SEC[seg[0]][1] });
    crumbs.push({ '@type':'ListItem', position: crumbs.length + 1, name: strip(parts.h1 || title).slice(0,90), item: url });
    h = h.replace('</head>', '<script type="application/ld+json">' + JSON.stringify({ '@context':'https://schema.org','@type':'BreadcrumbList', itemListElement: crumbs }) + '</script>\n</head>');
  }
  /* 크롤러가 바로 읽는 본문.
     · 사람 눈에는 보이면 안 됩니다 — app.js 가 뜰 때까지 이 날것의 텍스트가
       화면에 그대로 보이던 문제가 있었습니다(느린 망에서 수 초간 노출).
     · 그래서 처음부터 숨기고, 다음 두 경우에만 다시 보여줍니다.
         ① 자바스크립트가 꺼진 환경(= JS 안 돌리는 크롤러) → noscript 규칙
         ② SPA 가 5초 안에 안 뜬 경우 → 빈 화면 대신 글이라도 보이게
     · DOM 에는 그대로 남으므로 크롤링·색인에는 영향이 없습니다. */
  const block =
      '<style>#ssg-content{display:none}</style>'
    + '<noscript><style>#ssg-content{display:block}</style></noscript>'
    + '<div id="ssg-content" data-route="' + route + '">'
    + '<h1>' + esc(parts.h1 || title) + '</h1>' + fixLinks(parts.bodyHtml || '')
    + '</div>'
    + '<script>setTimeout(function(){var e=document.getElementById("ssg-content");'
    + 'if(e)e.style.display="block";},5000)<\/script>';
  h = h.replace('<body>', '<body>\n' + block);
  h = stashShellViews(h);            // 페이지 간 중복(공통 셸) 제거
  const dir = path.join(__dirname, route);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), h);
  ssgCount++;
}
let ssgCount = 0;

function page({ slug, title, desc, h1, bodyHtml, jsonld, image }) {
  _lastParts = { slug, title, desc, h1, bodyHtml, jsonld, image };
  const url = SITE + slugToPath(slug);   // canonical 은 항상 새 경로
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<!-- 분석·광고 태그는 동의 뒤에만 — 예전에는 이 페이지들만 gtag 를 직접 심어
     방문 즉시 GA4·Clarity 가 떴다(SPA·프로모션 페이지는 동의를 거치는데 여기만 샜다).
     monnit-consent.js 가 「기본 거부」를 먼저 선언한 뒤 GTM·GA4·Clarity 를 올린다. (2026-09-18) -->
<script>window.MONNIT_CONSENT_CONFIG={gtmId:'GTM-T8H73VW',ga4Id:'G-49THHRYKR4',clarityId:'x38egtft64',privacyUrl:'/privacy.html'};</script>
<script src="/js/monnit-consent.js" defer></script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image || SITE + '/images/img-41.jpg'}">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:site_name" content="Monnit Korea">
<meta name="robots" content="index,follow">
${jsonld ? '<script type="application/ld+json">' + JSON.stringify(jsonld) + '</script>' : ''}
<style>body{font-family:'Pretendard',system-ui,sans-serif;max-width:900px;margin:0 auto;padding:32px 20px;line-height:1.7;color:#1a2130;background:#fff}a{color:#2E5C9A}h1{font-size:30px}h2{font-size:22px;margin-top:36px;border-top:1px solid #e5e8ef;padding-top:24px}h3{font-size:17px;margin:20px 0 4px}.muted{color:#666}.back{display:inline-block;margin-bottom:20px;font-size:14px}nav.crumb{font-size:13px;color:#888;margin-bottom:8px}ul{padding-left:18px}li{margin:6px 0}.card{border:1px solid #e5e8ef;border-radius:10px;padding:16px 18px;margin:12px 0}</style>
</head>
<body>
<nav class="crumb"><a href="${SITE}/">Monnit Korea</a> / ${esc(title.split('—')[0].trim())}</nav>
<a class="back" href="${SITE}/">← 메인으로</a>
<h1>${esc(h1)}</h1>
${fixLinks(bodyHtml)}
<hr style="margin:40px 0;border:none;border-top:1px solid #e5e8ef">
<p class="muted">이 페이지는 검색·AI 크롤러를 위한 정적 콘텐츠 버전입니다. 인터랙티브 버전은 <a href="${SITE}/">monnit.co.kr</a> 에서 확인하세요.</p>
<p class="muted">문의: <a href="mailto:korea@monnit.com">korea@monnit.com</a> · 02-2088-1454</p>
</body>
</html>`;
}

if (!fs.existsSync(OUT_PAGES)) fs.mkdirSync(OUT_PAGES);
const generated = [];   // {loc, title}
globalThis.SSG_ROUTES = globalThis.SSG_ROUTES || [];   // 라우터 검증용 — 이 빌드가 실제로 만든 경로 목록
function writePage(slug, html, title) {
  fs.writeFileSync(path.join(OUT_PAGES, slug + '.html'), html);   // 예전 주소 (301 로 새 경로에 넘깁니다)
  ssgWrite(slug, _lastParts);                                      // 새 경로에 완전한 HTML
  generated.push({ loc: SITE + slugToPath(slug), title, slug });
  globalThis.SSG_ROUTES.push(slugToRoute(slug));
}

const ORG_LD = {
  '@context': 'https://schema.org', '@type': 'Organization', name: 'Monnit Korea',
  url: SITE, email: 'korea@monnit.com', telephone: '+82-2-2088-1454',
  description: '산업용 무선 IoT 센서와 통합관제 플랫폼으로 화재·누수·설비 이상·환경 데이터를 실시간 모니터링하고 사고를 예방하는 산업용 IoT 전문기업.',
  sameAs: ['https://www.monnit.com']
};

/* ---------- 1) 회사 소개 ---------- */
writePage('company', page({
  slug: 'company', title: 'Monnit Korea 회사 소개 — 산업용 무선 IoT 전문기업',
  desc: 'Monnit은 2010년부터 고정밀 산업용 무선 센서를 개발해 온 글로벌 IoT 기업입니다. 130여 개국·64,000여 고객사·하루 750억 건 데이터 처리, 방산 전용 신뢰성으로 검증되었습니다.',
  h1: '신뢰성으로 세상을 모니터링합니다',
  jsonld: ORG_LD,
  bodyHtml: `
<p>Monnit은 신뢰성 높은 <strong>고정밀 산업용 등급의 무선 센서</strong>로 전 세계 핵심 도시 인프라와 주요 생산 시설, 건물을 실시간 모니터링합니다. 대형 사고를 사전에 예방하고 에너지·운영 비용을 절감하며, 다양한 산업의 탄소 배출량 감소에 앞장섭니다.</p>
<p>Monnit Korea는 글로벌 역량을 국내 현장에 맞춰 직접 컨설팅·구축·운영하는 통합 솔루션 파트너입니다. — Monnit Korea 대표이사 염정훈</p>
<h2>숫자로 보는 Monnit</h2>
<ul>
<li><strong>Since 2010</strong> — IoT 태동기부터 센싱 기술 개발</li>
<li><strong>64,000+</strong> 전 세계 고객사</li>
<li><strong>130+</strong> 개국 글로벌 납품</li>
<li><strong>2,000+</strong> 제품군</li>
<li><strong>하루 750억 건</strong> 데이터 처리</li>
<li><strong>방산 전용</strong> — 현장 검증 신뢰성</li>
</ul>
<h2>왜 Monnit인가</h2>
<h3>산업 현장에서 검증된 신뢰성</h3><p>미군·삼성·현대 등 최고 수준의 보안과 내구성을 요구하는 현장에서 검증되었습니다.</p>
<h3>AI 기반 예지보전 및 이상 감지</h3><p>하루 750억 건의 데이터로 설비 고장과 이상 징후를 미리 예측합니다.</p>
<h3>대규모 통합관제 역량</h3><p>수천~수만 개 사이트를 단일 플랫폼으로 안정적으로 통합 관제합니다.</p>
<h2>설계부터 제조·검증까지</h2>
<p>본사 R&amp;D 센터, PCB 회로 설계, 자체 SMT 생산 라인까지 제품 설계부터 제조·검증을 직접 관리합니다.</p>
<p><a href="${SITE}/products">제품 전체 보기</a> · <a href="${SITE}/applications">활용 분야</a> · <a href="${SITE}/stories">도입 사례</a></p>`
}), 'Monnit Korea 회사 소개');

/* ---------- 2) 제품 ---------- */
(function () {
  const cats = PRODUCT_CATS.length ? PRODUCT_CATS : [{ id: 'sensors', ko: '센서' }, { id: 'gateways', ko: '게이트웨이' }, { id: 'software', ko: '소프트웨어' }, { id: 'accessories', ko: '액세서리' }];
  let body = `<p>Monnit은 무선 센서·게이트웨이·통합관제 소프트웨어·연동장치를 하나의 흐름(감지→전송→분석→대응)으로 제공합니다. 총 ${PRODUCTS.length}개 제품.</p>`;
  const itemLd = [];
  cats.forEach(cat => {
    const items = PRODUCTS.filter(p => p.c === cat.id);
    if (!items.length) return;
    body += `<h2>${esc(CATNAME[cat.id] || cat.ko)} (${items.length})</h2>`;
    items.forEach(p => {
      body += `<div class="card"><h3>${esc(p.n)}</h3><p>${esc(p.d)}</p>${p.u ? `<p class="muted"><a href="${esc(p.u)}" rel="nofollow">데이터시트(PDF)</a></p>` : ''}</div>`;
      itemLd.push({ name: strip(p.n), description: strip(p.d) });
    });
  });
  writePage('products', page({
    slug: 'products', title: 'Monnit 제품 전체 — 무선 센서·게이트웨이·소프트웨어·액세서리',
    desc: `Monnit 산업용 IoT 제품 ${PRODUCTS.length}종 — 온도·진동·누수·전류 등 무선 센서, 게이트웨이, 통합관제 소프트웨어(iMonnit), 액세서리·연동장치 전체 목록.`,
    h1: '제품 — 감지에서 대응까지 하나로',
    jsonld: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: itemLd.map((it, i) => ({ '@type': 'ListItem', position: i + 1, ...it })) },
    bodyHtml: body
  }), 'Monnit 제품 전체');
})();

/* ---------- 3) 솔루션 / 활용 분야 (Applications) ---------- */
(function () {
  let body = `<p>산업별로 검증된 ${APPS.length}개 활용 분야입니다. 화재·안전, 설비 예지보전, 누수·침수, 환경·공기질, 에너지 관리, 대규모 시설 통합관제까지.</p>`;
  Object.entries(CATEGORIES).forEach(([key, info]) => {
    const items = APPS.filter(a => a.cat === key);
    if (!items.length) return;
    body += `<h2>${esc(info.name)} (${items.length})</h2><ul>`;
    items.forEach(a => { body += `<li><a href="${SITE}/app/${esc(a.id)}"><strong>${esc(a.name)}</strong></a>: ${esc(a.desc)}${a.sensors ? ` <span class="muted">[${esc(a.sensors)}]</span>` : ''}</li>`; });
    body += '</ul>';
  });
  writePage('solutions', page({
    slug: 'solutions', title: 'Monnit 활용 분야 | 산업별 IoT 모니터링 솔루션',
    desc: `화재·안전, 설비 예지보전, 누수·침수, 환경·공기질, 에너지 관리, 통합관제 등 ${APPS.length}개 산업용 IoT 활용 분야.`,
    h1: '활용 분야: 현장의 문제를 데이터로',
    bodyHtml: body
  }), 'Monnit 활용 분야');
})();

/* ---------- 4) 도입 사례 (Cases) ---------- */
(function () {
  const keys = Object.keys(CASE_DATA);
  let idx = `<p>글로벌 기업들이 12개 산업 현장에서 선택한 검증된 도입 사례입니다.</p><ul>`;
  keys.forEach(id => {
    const c = CASE_DATA[id];
    idx += `<li><a href="${SITE}/case/${esc(id)}"><strong>${esc(c.name || id)}</strong></a> — ${esc(strip(c.tagline || ''))}</li>`;
    // per-case page
    const q = (c.qs || []).map(x => `<li><strong>${esc(x.n)}</strong> — ${esc(x.l)}</li>`).join('');
    const ch = (c.challenges || []).map(x => `<li>${esc(strip(x))}</li>`).join('');
    const sol = (c.solutions || []).map(x => `<li><strong>${esc(x.t)}</strong> — ${esc(strip(x.d || ''))}</li>`).join('');
    const rs = (c.results || []).map(x => `<li><strong>${esc(x.n)}</strong> — ${esc(x.l)}</li>`).join('');
    const body = `
<p class="muted">${esc(c.industry || '')}</p>
<p>${esc(strip(c.tagline || ''))}</p>
${c.about ? `<h2>고객 소개</h2><p>${esc(strip(c.about))}</p>` : ''}
${ch ? `<h2>당면 과제</h2><ul>${ch}</ul>` : ''}
${sol ? `<h2>적용 솔루션</h2><ul>${sol}</ul>` : ''}
${rs ? `<h2>성과</h2><ul>${rs}</ul>` : ''}
${q ? `<h2>핵심 성과 지표</h2><ul>${q}</ul>` : ''}
${c.quote ? `<h2>고객의 말</h2><p>“${esc(strip(c.quote))}”${c.cite ? ` <span class="muted">— ${esc(c.cite)}</span>` : ''}</p>` : ''}
<p><a href="${SITE}/stories">← 전체 도입 사례</a></p>`;
    writePage('case-' + id, page({
      slug: 'case-' + id, title: `${strip(c.name || id)} 도입 사례 — ${strip(c.industry || '산업용')} 무선 IoT 모니터링 | Monnit Korea`,
      desc: (function(){ var nm=strip(c.name||id), ind=strip(c.industry||''), tg=strip(c.tagline||'');
        var d = nm + (ind?'('+ind+')':'') + '의 Monnit 산업용 무선 IoT 모니터링 도입 사례. ' + (tg?tg+(/[.。]$/.test(tg)?'':'.')+' ':'') + '실시간 데이터로 사고를 예방하고 설비·에너지 운영 효율을 높인 성과를 소개합니다.';
        return d.slice(0, 160); })(),
      h1: `${strip(c.name || id)} — ${strip((c.title || '').replace(/<br>/g, ' '))}`,
      jsonld: { '@context': 'https://schema.org', '@type': 'Article', headline: strip(c.name || id) + ' 도입 사례', publisher: ORG_LD, about: strip(c.tagline || '') },
      bodyHtml: body
    }), strip(c.name || id) + ' 도입 사례');
  });
  idx += '</ul>';
  writePage('cases', page({
    slug: 'cases', title: 'Monnit 도입 사례 — 글로벌 기업 IoT 모니터링 성공 사례',
    desc: 'Samsung Biologics, ExxonMobil, Walmart, Microsoft, 현대자동차 등 글로벌 기업의 Monnit 산업용 IoT 도입 사례와 성과.',
    h1: '도입 사례 — 글로벌이 신뢰하는 파트너',
    bodyHtml: idx
  }), 'Monnit 도입 사례');
})();

/* ---------- 4-1) 활용 분야 상세 (60개) ---------- */
(function () {
  APPS.forEach(a => {
    const d = APP_DETAILS[a.id];
    const catInfo = CATEGORIES[a.cat] || {};
    const custs = APP_TO_CUSTOMERS[a.id] || [];
    let body = `<p class="muted">${esc(catInfo.name || '')}${a.sensors ? ' · 적용 센서: ' + esc(a.sensors) : ''}</p>
<p><strong>${esc(strip(a.desc))}</strong></p>`;
    if (CAT_DESCRIPTIONS[a.cat]) body += `<p class="muted">${esc(CAT_DESCRIPTIONS[a.cat])}</p>`;

    if (d) {
      if (Array.isArray(d.snapshot) && d.snapshot.length) {
        body += `<h2>한눈에 보기</h2><ul>` + d.snapshot.map(s =>
          `<li><strong>${esc(s.label)}</strong>: ${esc(s.value)}${s.desc ? ` <span class="muted">(${esc(s.desc)})</span>` : ''}</li>`).join('') + `</ul>`;
      }
      if (d.customer) {
        body += `<h2>01 · 고객 프로필</h2><p><strong>${esc(strip(d.customer.lead || ''))}</strong></p>`;
        (d.customer.paragraphs || []).forEach(p => body += `<p>${esc(strip(p))}</p>`);
      }
      if (d.challenge) {
        body += `<h2>02 · 현재의 문제점</h2><p><strong>${esc(strip(d.challenge.lead || ''))}</strong></p>`;
        if ((d.challenge.pains || []).length) body += `<ul>` + d.challenge.pains.map(p =>
          `<li><strong>${esc(p.title)}</strong>: ${esc(strip(p.desc || ''))}</li>`).join('') + `</ul>`;
      }
      if (d.solution) {
        body += `<h2>03 · Monnit 솔루션</h2><p><strong>${esc(strip(d.solution.lead || ''))}</strong></p>`;
        (d.solution.paragraphs || []).forEach(p => body += `<p>${esc(strip(p))}</p>`);
        if (d.solution.sensors) body += `<p class="muted">구성 센서: ${esc(Array.isArray(d.solution.sensors) ? d.solution.sensors.join(' · ') : d.solution.sensors)}</p>`;
      }
      if (d.proposal) {
        body += `<h2>04 · 제안 단계</h2><p><strong>${esc(strip(d.proposal.lead || ''))}</strong></p>`;
        if ((d.proposal.phases || []).length) body += `<ul>` + d.proposal.phases.map(p =>
          `<li><strong>${esc(p.tag || '')} ${esc(p.title || '')}</strong>${p.duration ? ` <span class="muted">(${esc(p.duration)})</span>` : ''}: ${esc(strip(p.desc || ''))}</li>`).join('') + `</ul>`;
      }
      if (d.roi) {
        body += `<h2>05 · 예상 ROI</h2><p><strong>${esc(strip(d.roi.lead || ''))}</strong></p>`;
        if ((d.roi.metrics || []).length) body += `<ul>` + d.roi.metrics.map(m =>
          `<li><strong>${esc(m.num)}</strong>: ${esc(strip(m.desc || ''))}</li>`).join('') + `</ul>`;
        if (d.roi.before) body += `<p><strong>도입 전:</strong> ${esc(strip(d.roi.before))}</p>`;
        if (d.roi.after) body += `<p><strong>도입 후:</strong> ${esc(strip(d.roi.after))}</p>`;
      }
    } else {
      body += `<h2>도입 방식</h2>
<p>무선 센서를 부착만으로 설치(현장당 보통 1일 이내)하고, 게이트웨이가 데이터를 수집해 iMonnit 플랫폼에서 실시간 모니터링·알림을 제공합니다. 임계값 초과 시 SMS·이메일·전화로 즉시 통보되며, 현장 평가부터 설치·설정·교육까지 Monnit Korea가 지원합니다.</p>`;
    }
    if (custs.length) {
      body += `<h2>이 솔루션을 도입한 고객사</h2><p>${custs.map(esc).join(' · ')}</p>`;
    }
    body += `<p><a href="${SITE}/applications">← 활용 분야 전체</a> · <a href="${SITE}/contact">상담·문의</a></p>`;

    writePage('app-' + a.id, page({
      slug: 'app-' + a.id,
      title: `${strip(a.name)} 무선 IoT 모니터링 솔루션 | Monnit Korea`,
      desc: (strip(a.desc) + (a.sensors ? ' 적용 센서: ' + a.sensors + '.' : '')).slice(0, 158),
      h1: strip(a.name),
      jsonld: {
        '@context': 'https://schema.org', '@type': 'Service',
        name: strip(a.name) + ' 무선 IoT 모니터링', serviceType: strip(a.name),
        description: strip(a.desc), provider: ORG_LD, areaServed: 'KR',
        url: SITE + '/app/' + a.id
      },
      bodyHtml: body
    }), strip(a.name) + ' 솔루션');
  });
})();

/* ---------- 4-2) 고객사 전체 ---------- */
(function () {
  if (!CUSTOMERS.length) return;
  let body = `<p>제조·에너지·바이오·유통·데이터센터 등 ${CUSTOMERS.length}개 고객사가 12개 산업 현장에서 Monnit을 선택했습니다.</p><ul>`;
  CUSTOMERS.forEach(c => {
    body += `<li><strong>${esc(c.n)}</strong>${c.i ? ` <span class="muted">(${esc(c.i)})</span>` : ''}${c.h ? ` — ${esc(strip(c.h))}` : ''}</li>`;
  });
  body += `</ul><p><a href="${SITE}/stories">상세 도입 사례 보기</a></p>`;
  writePage('customers', page({
    slug: 'customers', title: `Monnit 고객사 ${CUSTOMERS.length}곳 — 산업별 도입 현황 | Monnit Korea`,
    desc: `SK하이닉스·삼성SDS·현대건설·카카오 등 ${CUSTOMERS.length}개 고객사의 Monnit 무선 IoT 도입 현황과 적용 내용.`,
    h1: `고객사 — ${CUSTOMERS.length}곳의 선택`,
    bodyHtml: body
  }), 'Monnit 고객사 전체');
})();

/* ---------- 4-3) 수상·인증 ---------- */
(function () {
  if (!AWARDS.length) return;
  const byYear = {};
  AWARDS.forEach(a => { (byYear[a.y] = byYear[a.y] || []).push(a); });
  let body = `<p>2010년 첫 수상 이후 센서·플랫폼·스마트시티 등 9개 분야에서 ${AWARDS.length}회 이상의 글로벌 어워드로 기술력을 인정받았습니다. CE·FCC·KC 등 글로벌 제품 인증 보유.</p>`;
  Object.keys(byYear).sort((x, y) => y - x).forEach(y => {
    body += `<h2>${esc(y)}</h2><ul>` + byYear[y].map(a =>
      `<li><strong>${esc(a.n)}</strong>${a.c ? ` <span class="muted">(${esc(a.c)})</span>` : ''}${a.note ? ` — ${esc(a.note)}` : ''}</li>`).join('') + `</ul>`;
  });
  writePage('awards', page({
    slug: 'awards', title: `Monnit 수상·인증 ${AWARDS.length}건 — 15년 글로벌 IoT 리더십 | Monnit Korea`,
    desc: `IoT Sensor Company of the Year 등 ${AWARDS.length}회 글로벌 수상 기록과 CE·FCC·KC 제품 인증.`,
    h1: '수상·인증 — 매년 더해지는 기록',
    bodyHtml: body
  }), 'Monnit 수상·인증');
})();

/* ---------- 4-4) 글로벌 파트너 ---------- */
(function () {
  if (!PARTNERS.length) return;
  const byRegion = {};
  PARTNERS.forEach(p => { const r = REGION_KO[p.r] || p.r || '기타'; (byRegion[r] = byRegion[r] || []).push(p); });
  let body = `<p>6개 대륙 30여 개국의 파트너 ${PARTNERS.length}곳과 함께 산업용 IoT 솔루션을 공급합니다.</p>`;
  Object.entries(byRegion).forEach(([r, arr]) => {
    body += `<h2>${esc(r)} (${arr.length})</h2><ul>` + arr.map(p =>
      `<li><strong>${esc(p.n)}</strong>${p.d ? ` — ${esc(strip(p.d))}` : ''}</li>`).join('') + `</ul>`;
  });
  body += `<p>파트너 문의: <a href="mailto:korea@monnit.com">korea@monnit.com</a></p>`;
  writePage('partners', page({
    slug: 'partners', title: `Monnit 글로벌 파트너 ${PARTNERS.length}곳 — 6개 대륙 네트워크 | Monnit Korea`,
    desc: `6개 대륙 30여 개국 ${PARTNERS.length}개 파트너와 함께하는 Monnit 글로벌 공급 네트워크.`,
    h1: '글로벌 파트너 네트워크',
    bodyHtml: body
  }), 'Monnit 글로벌 파트너');
})();

/* ---------- 4-5) 기술 지식베이스 (본문 포함) ---------- */
const KB_SLUGS = {};
(function () {
  if (!KNOWLEDGEBASE.length) return;
  const byCat = {};
  KNOWLEDGEBASE.forEach(k => { (byCat[k.category] = byCat[k.category] || []).push(k); });
  let idx = `<p>센서·게이트웨이·iMonnit 설치·설정·문제 해결 기술 문서 ${KNOWLEDGEBASE.length}건. 영문 원문: <a href="https://monnit.crisp.help/en-us/" rel="nofollow">Monnit Knowledge Base</a></p><ul>`;
  Object.entries(byCat).forEach(([cat, arr]) => {
    const slug = 'kb-' + (slugKo(cat) || 'etc');
    KB_SLUGS[cat] = slug;
    idx += `<li><a href="${SITE}${slugToPath(slug)}"><strong>${esc(cat)}</strong></a> — ${arr.length}건</li>`;
    let body = `<p class="muted">기술 지식베이스 / ${esc(cat)} · ${arr.length}건</p>`;
    arr.forEach(k => {
      body += `<h2>${esc(k.title)}</h2>${sanitize(k.body || ('<p>' + esc(k.desc || '') + '</p>'))}`;
    });
    body += `<p><a href="${SITE}/knowledgebase">← 지식베이스 전체</a></p>`;
    writePage(slug, page({
      slug, title: `${cat} 기술 문서 ${arr.length}건 — Monnit 지식베이스 | Monnit Korea`,
      desc: `Monnit ${cat} 설치·설정·문제 해결 기술 문서 ${arr.length}건 전문.`,
      h1: `지식베이스 — ${cat}`,
      bodyHtml: body
    }), `지식베이스 · ${cat}`);
  });
  idx += `</ul>`;
  writePage('knowledgebase', page({
    slug: 'knowledgebase', title: `Monnit 기술 지식베이스 ${KNOWLEDGEBASE.length}건 — 설치·설정·문제 해결 | Monnit Korea`,
    desc: `센서·게이트웨이·iMonnit 소프트웨어의 설치·설정·문제 해결 한국어 기술 문서 ${KNOWLEDGEBASE.length}건.`,
    h1: '기술 지식베이스',
    bodyHtml: idx
  }), 'Monnit 기술 지식베이스');
})();

/* ---------- 4-6) 제품별 기술지원 가이드 (본문 포함) ---------- */
(function () {
  if (!GUIDES.length) return;
  const byCat = {};
  GUIDES.forEach(g => { (byCat[g.category] = byCat[g.category] || []).push(g); });
  let idx = `<p>제품별 설치·설정·활용 가이드 ${GUIDES.length}건.</p><ul>`;
  Object.entries(byCat).forEach(([cat, arr]) => {
    const slug = 'guide-' + (slugKo(cat) || 'etc');
    idx += `<li><a href="${SITE}${slugToPath(slug)}"><strong>${esc(cat)}</strong></a> — ${arr.length}건</li>`;
    let body = `<p class="muted">기술지원 가이드 / ${esc(cat)} · ${arr.length}건</p>`;
    arr.forEach(g => {
      body += `<h2>${esc(g.title)}</h2>${g.sub ? `<p class="muted">${esc(g.sub)}</p>` : ''}${sanitize(g.body || ('<p>' + esc(g.desc || '') + '</p>'))}`;
    });
    body += `<p><a href="${SITE}/guides">← 가이드 전체</a></p>`;
    writePage(slug, page({
      slug, title: `${cat} 가이드 ${arr.length}건 — Monnit 기술지원 | Monnit Korea`,
      desc: `Monnit ${cat} 제품의 설치·설정·활용 가이드 ${arr.length}건 전문.`,
      h1: `기술지원 가이드 — ${cat}`,
      bodyHtml: body
    }), `기술지원 · ${cat}`);
  });
  idx += `</ul>`;
  writePage('guides', page({
    slug: 'guides', title: `Monnit 기술지원 가이드 ${GUIDES.length}건 — 제품별 설치·활용 | Monnit Korea`,
    desc: `센서·게이트웨이·소프트웨어·액세서리 제품별 설치·설정·활용 한국어 가이드 ${GUIDES.length}건.`,
    h1: '기술지원 가이드',
    bodyHtml: idx
  }), 'Monnit 기술지원 가이드');
})();

/* ---------- 4-7) 블로그·기술 백서 ---------- */
(function () {
  if (!BLOG.length && !WHITEPAPERS.length) return;
  let body = `<p>현장 적용 노하우, 센서 기술, 예지보전 인사이트. 더 많은 글은 <a href="https://blog.naver.com/monnitkorea" rel="nofollow">Monnit Korea 네이버 블로그</a>에서 확인하세요.</p>`;
  BLOG.forEach(b => {
    body += `<h2>${esc(strip(b.title))}</h2><p class="muted">${esc(b.date || '')}</p><p>${esc(strip(b.body || ''))}</p>${b.url ? `<p><a href="${esc(b.url)}" rel="nofollow">전문 보기</a></p>` : ''}`;
  });
  if (WHITEPAPERS.length) {
    body += `<h2>기술 백서 (Whitepapers)</h2><ul>` + WHITEPAPERS.map(w =>
      `<li><strong>${esc(strip(w.title || w.t || ''))}</strong>${(w.desc || w.d) ? ` — ${esc(strip(w.desc || w.d))}` : ''}</li>`).join('') + `</ul>`;
  }
  writePage('blog', page({
    slug: 'blog', title: '블로그·기술 백서 — Monnit Korea 인사이트',
    desc: '무선 IoT 현장 적용 노하우, 예지보전 인사이트, 신제품 소식과 산업별 기술 백서.',
    h1: '블로그 & 기술 백서',
    bodyHtml: body
  }), 'Monnit 블로그·백서');
})();

/* ---------- 4-8) 프로모션 (이미지 → 텍스트) ---------- */
(function () {
  if (!PROMOS.length) return;
  const UNLISTED = ['flame-reservation'];   /* 직링크 전용 — 목록·색인 비노출 */
  const act = PROMOS.filter(p => !p.ended && UNLISTED.indexOf(p.id) < 0), ended = PROMOS.filter(p => p.ended && UNLISTED.indexOf(p.id) < 0);
  let body = `<p>이미지 배너로 안내되는 프로모션 내용을 텍스트로 제공합니다. 신청·상세: <a href="${SITE}/#promotions">monnit.co.kr 프로모션</a></p>`;
  const block = (p) => `<h2>${esc(strip(p.title))}${p.badge ? ` <span class="muted">[${esc(p.badge)}]</span>` : ''}${p.ended ? ' <span class="muted">(종료)</span>' : ''}</h2>${p.desc ? `<p>${esc(strip(p.desc))}</p>` : ''}${p.period ? `<p class="muted">기간: ${esc(p.period)}</p>` : ''}<p><a href="${p.link ? (p.link.indexOf('http')===0 ? p.link : SITE + p.link) : SITE + '/promotions/' + esc(p.id)}">프로모션 상세·신청 →</a></p>`;
  act.forEach(p => body += block(p));
  if (ended.length) { body += `<h2>종료된 프로모션</h2>`; ended.forEach(p => body += block(p)); }
  writePage('promotions', page({
    slug: 'promotions', title: '프로모션 안내 — Monnit Korea',
    desc: (act.map(p => strip(p.title)).join(' · ') || 'Monnit Korea 프로모션 안내').slice(0, 155),
    h1: '진행 중인 프로모션',
    bodyHtml: body
  }), 'Monnit 프로모션');
})();

/* ═══════════════════════════════════════════════════════════════════
   4-8-b) 프로모션 상세 — slug 별 정적 페이지 생성
   ───────────────────────────────────────────────────────────────────
   지금까지 /promotions/fire · /promotions/church 등은 모두 promo.html 한 장을
   그대로 받아, URL 만 다르고 HTML 이 완전히 동일했습니다.
     · title / description   : 전부 "Monnit Korea 프로모션"
     · og:image              : 전부 promo-fire.jpg (교회 프로모션도 화재 이미지)
     · canonical             : 없음
     · 본문                  : JS 가 URL 을 읽어 클라이언트에서 주입
   크롤러는 JS 실행 전 HTML 만 보므로 7개가 같은 빈 페이지 1개로 보였습니다.
   → slug 별로 고유 메타와 정적 본문을 서버에서 미리 박아 파일로 내보냅니다.
      (promo.html 의 폼·디자인·시트 연동은 그대로 유지)
   ═══════════════════════════════════════════════════════════════════ */
const PROMO_SEO = {
  fire: {
    title: '물류센터 화재 사전예방 알리미 — 0.1초 화재 감지',
    desc: '물류센터·창고 화재 징후를 0.1초 안에 감지해 담당자 휴대폰으로 즉시 알립니다. 배선 공사 없이 15분 설치, 배터리 최대 10년. 무료 현장 진단 신청.',
    img: '/images/promo-fire.jpg'
  },
  flame: {
    title: '무선 불꽃감지기 출시 특가 — 화재 징조 즉시 대처',
    desc: '초정밀 무선 불꽃감지기 출시 특가 프로모션. 불꽃 파장을 직접 감지해 연기가 퍼지기 전에 알립니다. 무선이라 기존 설비를 건드리지 않고 설치합니다.',
    img: '/images/promo-flame.webp'
  },
  water: {
    title: '실시간 침수 알리미 — 누수·침수 사전 감지',
    desc: '전기실·기계실·서버실의 누수와 침수를 사전 감지해 피해를 최소화합니다. 물이 닿는 즉시 SMS·이메일 알림, 무선 설치로 공사 부담이 없습니다.',
    img: '/images/promo-water.webp'
  },
  elect: {
    title: '실시간 정전 알리미 — 정전·차단기 트립 즉시 통보',
    desc: '정전과 차단기 트립을 실시간 모니터링해 즉시 알립니다. 무인 시간대 정전으로 인한 냉동·냉장 손실, 설비 정지 피해를 막습니다.',
    img: '/images/promo-elect.webp'
  },
  church: {
    title: '스마트 교회 알리미 — 24시간 무인 시간대 감시',
    desc: '주중 무인 시간대의 화재·누수·동파·정전을 24시간 감시해 담당 집사님 휴대폰으로 바로 알립니다. 배선 공사 없이 설치, 배터리로 수년간 동작합니다.',
    img: '/images/promo-church.webp'
  },
  soil: {
    title: '산사태 사전예방 — 토양 수분·경사 변위 계측',
    desc: '사면·절개지의 토양 수분과 경사 변위를 무선으로 계측해 산사태 징후를 사전에 포착합니다. 전원·통신이 없는 현장에도 설치할 수 있습니다.',
    img: '/images/promo-soil.webp'
  }
};

const promoPages = [];   // sitemap 용

/* 전용 상담 랜딩도 일반 정적 서버에서 canonical 경로로 바로 열리게 합니다.
   서버에서는 _redirects가 처리하지만, 로컬/단순 호스팅은 실제 index.html이 필요합니다. */
(function buildConsultingPromoAlias() {
  const source = path.join(__dirname, 'promo-consulting.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'consulting');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();

/* /promo/residence 도 동일 — 실제 파일이 있으면 서버가 어떤 리다이렉트 규칙보다
   먼저 파일을 서빙하므로, /promo/* → promo.html 와일드카드에 잡히지 않습니다. */
(function buildResidencePromoAlias() {
  const source = path.join(__dirname, 'promo-residence.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'residence');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();

/* /promo/proposal — 광고 전용(검색 비노출) 제안 가이드 랜딩.
   사이트 메뉴·sitemap 에는 넣지 않고, 광고 링크로만 들어옵니다. */
(function buildProposalPromoAlias() {
  const source = path.join(__dirname, 'promo-proposal.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'proposal');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();

/* /promo/webinar — 웨비나 무료 참석권 (2026-12-15).
   직링크 전용 — 실제 파일(promo/webinar/index.html)을 직접 둡니다(사본 생성 없음).
   홈·메뉴·푸터·/promotions·sitemap·llms.txt 어디에도 넣지 마세요. 색인 차단은 페이지 메타 + _headers + site-rules.toml. */

/* /promo/modbus — Modbus 구성 제안 랜딩.
   2026-09-09 에는 광고 직링크 전용(noindex)이었으나, /promotions 목록에 올리면서
   색인 대상으로 바꿉니다. 실제 파일이 있어야 서버가 /promo/* 와일드카드보다
   먼저 서빙하므로 여기서 사본을 만듭니다. */
(function buildModbusPromoAlias() {
  const source = path.join(__dirname, 'promo-modbus.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'modbus');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();

/* /promo/remote — 건물 원격 통합 관제 랜딩 (2026-11-02).
   광고 영상 클릭 후 도착 · /promotions 카드 · 사이트맵 색인 대상.
   원본은 promo-remote.html, 작업 원본은 source/remote-monitoring/. */
(function buildRemotePromoAlias() {
  const source = path.join(__dirname, 'promo-remote.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'remote');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();

/* /promo/scada — SCADA·HMI AI 예지보전 랜딩 (2026-12-10).
   단독 광고 랜딩 — /promotions 목록·홈 배너에는 넣지 않음(2026-12-10 결정), 사이트맵·llms.txt 색인 대상. 원본은 promo-scada.html,
   이미지는 /images/promo-scada/ (절대 경로라 사본 위치와 무관하게 열립니다). */
(function buildScadaPromoAlias() {
  const source = path.join(__dirname, 'promo-scada.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'scada');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();

/* /promo/fab-utility — 팹 유틸리티 AI 예지보전 제안서 랜딩 (2026-12-17).
   SCADA 랜딩과 같은 단독 광고 랜딩 — /promotions 목록·홈 배너에는 넣지 않음, 사이트맵·llms.txt 색인 대상.
   원본은 promo-fab-utility.html, 이미지는 /images/promo-fab-utility/, 제안서 PDF 는 /files/fab-utility-ai-pdm-proposal.pdf. */
(function buildFabUtilityPromoAlias() {
  const source = path.join(__dirname, 'promo-fab-utility.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'fab-utility');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();

<<<<<<< HEAD
/* 직링크 전용 단독 랜딩 4종 (2026-12-22) — /bio · /factory · /insurance · /hvac.
   실제 파일(bio/index.html 등)을 직접 둡니다(사본 생성 없음). 접수·PDF·추적만 공용 기능에 연결.
   홈·메뉴·푸터·/promotions·sitemap·llms.txt 어디에도 넣지 마세요. 색인 차단은 페이지 메타 + _headers + site-rules.toml.
   /promo/knowhow(옛 공장장 노하우 랜딩)는 /factory/ 로 301! — promo-knowhow.html·promo/knowhow/ 는 지웠습니다(사본 생성도 중단). */
=======
/* /promo/knowhow — 공장장 노하우 데이터 승계 제안서 랜딩 (2026-12-17).
   팹 유틸리티 랜딩과 같은 단독 광고 랜딩 — /promotions 목록·홈 배너에는 넣지 않음, 사이트맵·llms.txt 색인 대상.
   원본은 promo-knowhow.html, 로고는 /images/promo-knowhow/, 제안서 PDF 는 /files/knowhow-retention-sensor-proposal.pdf. */
(function buildKnowhowPromoAlias() {
  const source = path.join(__dirname, 'promo-knowhow.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'knowhow');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();
>>>>>>> 35bd455a62fbe58a497544782f46032103df6687

(function buildAlarmPromoAlias() {
  const source = path.join(__dirname, 'promo-alarm.html');
  if (!fs.existsSync(source)) return;
  const targetDir = path.join(__dirname, 'promo', 'alarm');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, 'index.html'));
})();

(function () {
  let TPL = '';
  try { TPL = fs.readFileSync(path.join(__dirname, 'promo.html'), 'utf8'); }
  catch (e) { console.warn('[build] promo.html 을 읽지 못해 프로모션 정적 페이지를 건너뜁니다'); return; }

  /* [SEO 2026-08-28] seoBlock 이 프로모션별 고유 <h1> 을 넣으므로
     템플릿의 히어로 제목은 <h2> 로 낮춥니다 (스타일은 id/class 가 담당 — 화면 동일) */
  try { TPL = TPL.replace(/<h1(\s+id="pTitle"[\s\S]*?)<\/h1>/, '<h2$1</h2>'); } catch (e) {}

  /* 시트(PROMOS) 값이 있으면 우선, 없으면 위 PROMO_SEO 를 씁니다.
     link 가 외부/전용 랜딩(예: consulting → /promo/consulting)인 프로모션은
     이미 자기 페이지가 있으므로 여기서 만들지 않습니다. */
  const ids = new Set(Object.keys(PROMO_SEO));
  PROMOS.forEach(p => { if (p.id && !/^https?:/i.test(p.link || '') && !(p.link || '').startsWith('/promo-') && !(p.link || '').startsWith('/promo/')) ids.add(p.id); });

  ids.forEach(id => {
    const seo   = PROMO_SEO[id] || {};
    const sheet = PROMOS.find(p => p.id === id) || {};
    const title = strip(sheet.title || seo.title || 'Monnit 프로모션');
    const desc  = strip(sheet.desc  || seo.desc  || 'Monnit 무선 IoT 알리미 프로모션 — 실시간 감지·즉시 알림. 공사 없이 15분 설치.');
    const img   = seo.img || '/images/promo-' + id + '.webp';
    const url   = SITE + '/promotions/' + id;
    const fullTitle = title + ' | Monnit Korea';
    const ended = !!sheet.ended;

    /* 사전예약 상세는 범용 광고 랜딩이 아니라 사이트 SPA 셸과 전용 시네마틱 UI를 사용합니다. */
    let h = id === 'flame-reservation' ? SHELL : TPL;
    h = h.replace(/<title>[\s\S]*?<\/title>/, '<title>' + esc(fullTitle) + '</title>');
    h = h.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">');
    h = h.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(fullTitle) + '">');
    h = h.replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(desc) + '">');
    h = h.replace(/<meta property="og:image" content="[^"]*">/,
      '<meta property="og:image" content="' + SITE + img + '">\n'
      + '<meta property="og:url" content="' + url + '">\n'
      + '<link rel="canonical" href="' + url + '">\n'
      + '<meta name="twitter:card" content="summary_large_image">\n'
      + '<meta name="twitter:title" content="' + esc(fullTitle) + '">\n'
      + '<meta name="twitter:description" content="' + esc(desc) + '">');
    /* 종료된 프로모션은 색인에서 빼되 링크는 따라가게 둡니다 */
    if (ended) h = h.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex,follow">');
    /* 직링크 전용 프로모션 — 검색엔진 색인·링크 추적 완전 차단 */
    if (id === 'flame-reservation') {
      if (/<meta name="robots"/.test(h)) h = h.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex,nofollow">');
      else h = h.replace('</head>', '<meta name="robots" content="noindex,nofollow">\n</head>');
    }

    /* 크롤러가 JS 없이 바로 읽는 본문 — SPA/스크립트가 그리기 전에 존재합니다 */
    const ssgStyle = '<style>#promo-ssg{max-width:820px;margin:0 auto;padding:48px 20px;font-family:system-ui,-apple-system,\'Apple SD Gothic Neo\',\'Malgun Gothic\',sans-serif;line-height:1.75;color:#e8ecf2}#promo-ssg h1{font-size:26px;line-height:1.4;margin:0 0 14px}#promo-ssg h2{font-size:19px;margin:28px 0 10px}#promo-ssg p{margin:8px 0}#promo-ssg a{color:#7fb2ff;text-decoration:underline}</style>';
  const seoBlock = ssgStyle + '<div id="promo-ssg" data-promo="' + esc(id) + '">'
      + '<h1>' + esc(title) + '</h1>'
      + '<p>' + esc(desc) + '</p>'
      + (sheet.period ? '<p>기간: ' + esc(strip(sheet.period)) + '</p>' : '')
      + (ended ? '<p>이 프로모션은 종료되었습니다.</p>' : '')
      + '<ul>'
      +   '<li>배선 공사 없이 약 15분 설치 — 기존 설비를 건드리지 않습니다</li>'
      +   '<li>이상 감지 시 SMS·이메일·전화로 즉시 알림</li>'
      +   '<li>배터리 최대 10년 · Encrypt-RF® 암호화 무선 통신</li>'
      + '</ul>'
      + '<p>문의: <a href="mailto:korea@monnit.com">korea@monnit.com</a> · '
      +   '<a href="tel:0220881454">02-2088-1454</a> · '
      +   '<a href="' + SITE + '/promotions">전체 프로모션</a></p>'
      + '</div>'
      /* 사람이 볼 때는 아래 실제 랜딩이 이 블록을 대체합니다 */
      + '<script>(function(){var b=document.getElementById("promo-ssg");if(!b||!b.parentNode)return;/* 2026-10-02 검색 최적화: 화면이 뜬 뒤에도 제목 h1 하나는 보이지 않게 남긴다 */var h=b.querySelector("h1");if(h){var k=document.createElement("h1");k.textContent=h.textContent;k.setAttribute("style","position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0");b.parentNode.insertBefore(k,b);}b.parentNode.removeChild(b);})();</script>';

    h = h.replace('<body>', '<body>\n' + seoBlock);

    const dir = path.join(__dirname, 'promotions', id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), h);
    if (!ended && id !== 'flame-reservation') promoPages.push({ loc: url, pri: '0.7' });
  });
  console.log(`[build] 프로모션 상세 정적 페이지 ${ids.size}개 생성 (/promotions/*)`);
})();

/* ═══════════════════════════════════════════════════════════════════
   4-9) SPA 전용이던 5개 화면을 정적 페이지로 승격
   ───────────────────────────────────────────────────────────────────
   /our-solution · /what-we-do · /faqs · /whitepaper · /newsletter 는
   _redirects 에서 index.html 을 그대로 내보내고 있었습니다. 그래서 5개 모두
   title·description·canonical 이 홈페이지 값(canonical=https://monnit.co.kr/)
   이었고, 구글은 "이 URL 의 정본은 홈"으로 해석해 홈에 통합했습니다.
   → 다른 11개 라우트와 동일하게 고유 메타 + 고유 본문을 갖도록 생성합니다.
   (아래 writePage 가 실제 파일을 만들면 _redirects 의 SPA 폴백보다 우선합니다)
   ═══════════════════════════════════════════════════════════════════ */

/* --- 4-9-1) 솔루션 --- */
writePage('our-solution', page({
  slug: 'our-solution',
  title: 'Monnit 솔루션 — 감지·분석·자동제어 통합 플랫폼',
  desc: '무선 센서로 수집한 온도·진동·전류 데이터를 AI가 분석해 이상을 예측하고, 엣지 게이트웨이가 서버 없이 설비를 직접 제어합니다. 통신 거리·보안·배터리 핵심 사양과 실제 관제 대시보드를 확인하세요.',
  h1: '감지하고, 분석하고, 스스로 제어합니다',
  jsonld: ORG_LD,
  bodyHtml: `
<p>현장의 온도·진동·전류 같은 데이터를 무선으로 수집하고, AI가 분석해 이상을 예측하며, 필요하면 설비를 자동으로 제어합니다.</p>

<h2>어떻게 작동하는가 — Sense → Transmit → Act</h2>
<h3>01 · SENSE — 80종 이상의 무선 센서</h3>
<p>온도·진동·전류·가스 등 현장 물리량을 FHSS 무선으로 측정합니다. AES-128 암호화와 센서 자체 로컬 저장을 지원합니다.</p>
<h3>02 · TRANSMIT — 게이트웨이</h3>
<p>다수 센서의 데이터를 암호화·수집해 전송합니다. 통신이 끊겨도 오프라인 버퍼가 데이터를 보호하고, MQTT 멀티 클라우드 연동과 FOTA 펌웨어 업데이트를 지원합니다. PoE·WiFi 센서는 게이트웨이 없이도 동작합니다.</p>
<h3>03 · ACT — 플랫폼 · AI</h3>
<p>분석·알림·AI 예지보전·자동제어를 수행합니다. 엣지 게이트웨이는 서버 없이 BMS/BACnet 설비를 직접 제어하고, REST API 로 기존 시스템과 연동합니다.</p>

<h2>핵심 사양</h2>
<h3>무선 성능 · 연동</h3>
<ul>
<li>통신 거리 — 실내 최대 약 600m (구조물·층간 환경에 따라 변동)</li>
<li>RF 기술 — Sub-GHz FHSS</li>
<li>센서 연결 — 게이트웨이 모델별 다수 센서 연결</li>
<li>데이터 로깅 — 센서·게이트웨이 로컬 저장</li>
<li>외부 연동 — REST API · MQTT · Webhook · JSON/XML · Modbus TCP</li>
</ul>
<h3>보안 · 인증</h3>
<ul>
<li>키 교환 — 256-bit Key Exchange</li>
<li>데이터 암호화 — AES-128 CTR</li>
<li>보안 체계 — Encrypt-RF®</li>
<li>계정 보안 — 2단계 인증(2FA) 지원</li>
<li>펌웨어 — OTA/FOTA 업데이트 지원</li>
<li>인증 — FCC · IC · CE/ETSI · 방폭 모델 별도 지원</li>
</ul>
<h3>배터리 · 전력</h3>
<ul>
<li>최장 수명 — AA 타입 기준 최대 10년 이상</li>
<li>배터리 타입 — AA / 코인셀 / 산업용 리튬</li>
<li>잔량 확인 — 배터리 잔량 모니터링 · 저잔량 알림</li>
<li>설치 방식 — 배선 부담을 줄인 무선 설치</li>
</ul>
<p class="muted">※ 통신 거리, 배터리 수명, 센서 연결 수, 인증 항목은 모델 및 현장 환경에 따라 달라질 수 있습니다.</p>

<h2>현장 통합 대시보드 (iMonnit)</h2>
<ul>
<li>HVAC 예지보전 — 공조 설비 상태와 에너지 효율을 함께 감시</li>
<li>진동 예지보전 — 회전설비 진동을 ISO 20816-3 기준으로 AI 진단(불균형·정렬불량·베어링 결함 등)</li>
<li>현장 통합관제 — 자산별 정상/경고/위험 상태를 한 화면에서 관리</li>
</ul>
<p><a href="${SITE}/products">제품군 보기</a> · <a href="${SITE}/applications">활용 분야 보기</a> · <a href="${SITE}/contact">상담·문의</a></p>`
}), 'Monnit 솔루션');

/* --- 4-9-2) 사업 영역 --- */
writePage('what-we-do', page({
  slug: 'what-we-do',
  title: 'Monnit 사업 영역 — 커스텀 센서 제작부터 SI까지',
  desc: '국방·오일가스·발전·데이터센터 등 8개 산업 대상. OEM/ODM 무선 센서 제작, 커스텀 소프트웨어 개발, 예지보전 패트롤, 레거시 관제 연동 등 6대 서비스를 제공합니다.',
  h1: '현장이 필요로 하는 모든 것을 합니다',
  jsonld: ORG_LD,
  bodyHtml: `
<p>단순 센서 공급을 넘어, 컨설팅부터 커스텀 제작·소프트웨어 개발·시스템 연동·예지보전까지 산업 IoT의 전 과정을 책임집니다.</p>

<h2>사업 영역 — Industries we serve</h2>
<ul>
<li><strong>국방</strong> — 미군 부대 핵심 전략 자산 모니터링</li>
<li><strong>오일가스</strong> — 정유·석유화학 설비 안전 감시</li>
<li><strong>발전소</strong> — 전력 생산 설비 상태 진단</li>
<li><strong>데이터센터</strong> — 온습도·전력·누수 통합 관제</li>
<li><strong>인프라</strong> — 고속도로·기차·공항·항만·댐·공공시설</li>
<li><strong>대형 상업건물</strong> — 스마트 빌딩 에너지·환경 관리</li>
<li><strong>물류창고</strong> — 콜드체인·재고 환경 모니터링</li>
<li><strong>생산시설</strong> — 반도체·제약·자동차 등 정밀 생산 라인</li>
</ul>

<h2>주요 서비스 — Core services</h2>
<h3>01. 맞춤형 무선 센서 제작 (OEM · ODM)</h3><p>자동 제어가 가능한 커스텀 무선 센서를 현장 요구에 맞춰 설계·제작합니다.</p>
<h3>02. 프로젝트별 소프트웨어 커스텀 개발</h3><p>대시보드·관제·자동화 로직을 프로젝트 단위로 맞춤 구현합니다.</p>
<h3>03. 설비 예지보전 패트롤 서비스</h3><p>진동·온도 데이터를 기반으로 한 정기 점검 패트롤로 고장을 사전에 차단합니다.</p>
<h3>04. 레거시 및 관제 시스템 연동 (SI)</h3><p>기존 관제·SCADA·MES 시스템과 ALTA 데이터를 매끄럽게 통합합니다.</p>
<h3>05. AI 분석용 맞춤형 빅데이터 제공 · 분석</h3><p>AI 예지보전을 위한 정제된 데이터 셋을 구축하고 분석 모델을 제공합니다.</p>
<h3>06. 전문 컨설팅 기반 솔루션 제안</h3><p>현장을 이해하는 엔지니어가 직접 진단하고 최적의 해결책과 솔루션을 제시합니다.</p>
<p><a href="${SITE}/who-we-are">회사 소개</a> · <a href="${SITE}/stories">도입 사례</a> · <a href="${SITE}/contact">상담·문의</a></p>`
}), 'Monnit 사업 영역');

/* --- 4-9-3) FAQ (FAQPage 스키마) --- */
const FAQ_ITEMS = [
  ['센서 무선 통신 거리는 얼마나 되나요?', 'ALTA 무선 센서는 비가시선 기준 벽 12장을 관통해 1,200ft 이상, ALTA XL 게이트웨이 사용 시 벽 18장 관통 2,000ft 이상까지 통신합니다. 안테나 방향과 설치 환경에 따라 최적 성능이 달라집니다.'],
  ['센서 배터리는 얼마나 가나요?', '사용 환경에 따라 다르지만, 단일 AA 배터리로 최대 10년 이상 사용 가능합니다. 데이터 전송 주기(하트비트), 통신 거리, 장애물 수가 수명에 영향을 줍니다. 배터리 잔량은 iMonnit에서 백분율로 확인할 수 있고, 설정 임계값 이하가 되면 알림을 받을 수 있습니다.'],
  ['인터넷이 끊기면 데이터가 사라지나요?', '아닙니다. 게이트웨이 연결이 끊겨도 센서가 자체적으로 최대 4,000건의 측정값을 저장하며, 연결이 복구되면 누락 없이 전송합니다. 게이트웨이 역시 내부 메모리에 다수의 메시지를 저장합니다.'],
  ['데이터 보안은 어떻게 보장되나요?', 'Encrypt-RF® 기술로 256-bit ECDH 키 교환과 AES-128 암호화를 적용해 센서~게이트웨이 구간을 보안 터널로 보호합니다. 또한 패킷 변조 검증 루틴으로 위·변조 및 재전송 공격을 차단합니다.'],
  ['알림은 어떤 방식으로 받나요?', '사용자가 설정한 조건을 초과하면 iMonnit이 SMS 문자, 이메일, 전화로 즉시 알림을 보냅니다. 임계값과 수신자는 자유롭게 설정할 수 있습니다.'],
  ['설치와 설정은 어렵지 않나요?', '대부분의 ALTA 센서는 전원을 켜는 즉시 게이트웨이에 연결되는 플러그앤플레이 방식으로, 시스템 구성에 보통 15분이면 충분합니다. Monnit Korea가 현장 설치와 초기 설정을 지원합니다.']
];
/* 2026-10-20 — 기술지원 지식베이스(js/support-kb.js)의 문제 해결 문서도 같은 페이지·스키마에 싣는다.
   (빌드 순서: support-sync → build.js. 파일이 없거나 읽지 못하면 기존 6문항만) */
const SUPPORT_ITEMS = (() => {
  try {
    const box = { window: {} };
    require('vm').runInNewContext(fs.readFileSync(path.join(__dirname, 'js/support-kb.js'), 'utf8'), box);
    const K = box.window.MKSupportKB;
    return K.ARTICLES.filter(a => a.cat !== 'general').map(a => {
      const c = (K.CATS.find(x => x.key === a.cat) || {}).name || '';
      const steps = (a.steps || []).map((x, i) => `${i + 1}) ${x}`).join(' ');
      return [a.title, a.lead + (steps ? ' 확인 순서: ' + steps : ''), c];
    });
  } catch (e) { console.warn('[build] support-kb 읽기 실패 — FAQ 기본 문항만', e.message); return []; }
})();
writePage('faqs', page({
  slug: 'faqs',
  title: 'Monnit 자주 묻는 질문 — 통신 거리·배터리·보안·문제 해결',
  desc: '무선 통신 거리, 배터리 수명, 보안 같은 도입 전 질문과 센서 연결·게이트웨이 LED·알림 미수신·오류 메시지 등 사용 중 문제 해결 방법을 정리했습니다.',
  h1: '자주 묻는 질문',
  jsonld: {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.concat(SUPPORT_ITEMS).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  },
  bodyHtml: `
<p>도입 전 질문부터 사용 중 문제 해결까지 정리했습니다. 찾는 답이 없으면 사이트의 모니에게 물어보세요.</p>
${FAQ_ITEMS.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('\n')}
${SUPPORT_ITEMS.length ? '<h2>사용 중 문제 해결</h2>\n' + SUPPORT_ITEMS.map(([q, a, c]) => `<h3>${esc(q)}</h3><p>${c ? '[' + esc(c) + '] ' : ''}${esc(a)}</p>`).join('\n') : ''}
<p><a href="${SITE}/contact">상담·문의</a> · <a href="${SITE}/knowledgebase">기술 지식베이스</a> · <a href="${SITE}/guides">설치 가이드</a></p>`
}), 'Monnit 자주 묻는 질문');

/* --- 4-9-4) 산업별 제안서 --- */
const WP_FALLBACK = [
  ['데이터센터 · IDC 모니터링', '랙 단위 열편차와 과냉각을 실측해, 더 차갑게가 아니라 정확하게 냉방하는 방법.'],
  ['공장 설비 예지보전', '모터·펌프·감속기의 진동과 전류로 고장을 7~30일 전에 잡아내는 예지보전 설계.'],
  ['진동 · 구조안전 계측', '배관 피로, 구조 부재 변형, 회전설비 진동을 24bit 정밀도로 무선 계측합니다.'],
  ['건설 · 토목 구조물 모니터링', '전원도 통신도 없는 초기 현장부터 사면·흙막이·양생 구간을 24시간 계측합니다.'],
  ['UPS · ESS · 전력 설비 모니터링', '배터리 열화와 수배전반 과열을 활선 상태에서 비접촉으로 감시합니다.'],
  ['무선 화재경보 · 소방 안전', '기존 수신반은 그대로 두고 경보만 담당자 휴대폰으로 직접 전달합니다.'],
  ['스마트 FM · 시설관리', '민원이 들어오기 전에 먼저 아는 예지형 FM. 관리 성과가 리포트로 남습니다.'],
  ['공공 · 국방 시설 안전관리', '배선 공사 승인 없이, 보안 요건을 충족하는 암호화 무선 계측으로 시작합니다.'],
  ['호텔 · 리조트 시설 모니터링', '객실 누수와 빈 객실 냉난방, 비수기 동파를 컴플레인이 접수되기 전에 잡아냅니다.'],
  ['학교 · 교회 · 공공시설 모니터링', '방학·주말 무인 기간의 동파와 누수를 감시하고 급식실 온도 기록을 자동으로 남깁니다.'],
  ['온도 · 누수 · 동파 · HVAC 통합', '배관이 얼기 전에, 물이 차기 전에. 전기실·기계실·공조·저온창고 통합 감시.'],
  ['농업 · 골프장 토양 수분', '물을 얼마나 줄지 감이 아니라 수분 포텐셜(kPa) 수치로 결정합니다.'],
  ['바이오 · 제약 유틸리티 모니터링', 'GMP 환경의 온습도·차압·유틸리티를 자동 기록해 감사 대응 근거를 남깁니다.'],
  ['실버타운 · 시니어 안전', '몸에 아무것도 차지 않아도 되는 비접촉 센서로 어르신의 일상을 살핍니다.'],
  ['콜드체인 · 물류 온도 관리', '창고에서 차량까지 온도 이력이 끊기지 않게. HACCP 기록을 자동으로 남깁니다.'],
  ['리테일 · 매장 · 외식 온도 관리', '여러 점포의 냉장 진열대와 주방 냉동고를 본사 한 화면에서 보고 HACCP 기록을 자동화합니다.']
];
const WP_LIST = (WHITEPAPERS && WHITEPAPERS.length)
  ? WHITEPAPERS.map(w => [strip(w.title), strip(w.desc)])
  : WP_FALLBACK;
writePage('whitepaper', page({
  slug: 'whitepaper',
  title: `산업별 제안서 ${WP_LIST.length}종 — Monnit Korea`,
  desc: `데이터센터·공장 예지보전·콜드체인·바이오 등 ${WP_LIST.length}개 산업별 제안서. 각 16페이지 분량으로 과제 정의, 시스템 구성도, 존별 센서 배치, 투자 대비 효과, 도입 절차를 담았습니다.`,
  h1: '산업별 제안서',
  bodyHtml: `
<p>현장에서 실제로 겪는 문제부터 출발해, 센서 구성·설치·운영·도입 효과까지 ${WP_LIST.length}종의 산업별 제안서로 정리했습니다. 각 제안서는 16페이지 분량으로 과제 정의, 시스템 구성도, 존별 센서 배치, 투자 대비 효과, 도입 절차와 체크리스트를 담고 있습니다.</p>
<p>필요한 제안서를 선택하고 이메일을 입력해 신청하시면 다운로드가 바로 시작됩니다. PDF는 비밀번호 없이 열람할 수 있으며, 무단 편집·수정을 막기 위해 보호되어 있습니다.</p>
<h2>제안서 목록</h2>
${WP_LIST.map(([t, d]) => `<h3>${esc(t)}</h3><p>${esc(d)}</p>`).join('\n')}
<p><a href="${SITE}/applications">활용 분야 보기</a> · <a href="${SITE}/contact">제안서 신청·문의</a></p>`
}), '산업별 제안서');

/* --- 4-9-4b) 맞춤 제안서 (2026-09-17) — SPA 화면 view-proposal 의 크롤러용 본문 ---
   산업별 플레이북(data/proposal/playbooks/*.json)의 고질적 문제·세부 업종을 그대로 싣습니다.
   진행 현황(/proposal/status)은 개인 화면이라 만들지 않습니다(_redirects SPA 폴백 · robots 차단). */
{
  const PB_DIR = path.join(__dirname, 'data', 'proposal', 'playbooks');
  const IND_LABEL = { manufacturing: '제조·생산 공장', bio_pharma: '제약·바이오·연구소', datacenter: '데이터센터·전산실', building_fm: '빌딩·복합시설 FM', energy: '에너지·발전·수처리', cold_chain: '유통·콜드체인·물류', public: '공공·국방·인프라', education: '학교·교육기관', edu_med: '병원·요양·복지시설', food_agri: '식품·외식·농수산', construction: '건설·현장', small_biz: '소상공인·자영업 매장', general: '그 외 시설', residential: '주거·호텔·숙박' };
  let pbs = [];
  try { pbs = fs.readdirSync(PB_DIR).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(PB_DIR, f), 'utf8'))); }
  catch (e) { console.warn('[build] 플레이북을 읽지 못했습니다 — 맞춤 제안서 본문을 간단히 만듭니다:', e.message); }
  const FAQ = [
    ['맞춤 제안서는 비용이 드나요?', '무료입니다. 받아보신 뒤 도입 여부에 대한 제약도 없습니다.'],
    ['언제 받을 수 있나요?', '담당자가 확인한 뒤 접수 1시간 이내에 이메일로 보내드립니다. 입력 내용만으로 판단이 어려운 경우에는 담당 엔지니어가 확인한 뒤 영업일 기준 1일 안에 보내드립니다. 바로 상담이 필요하시면 견적 요청이나 전화(02-2088-1454)로 연락 주세요.'],
    ['여러 과제를 한꺼번에 볼 수 있나요?', '무료 맞춤 제안서는 가장 고민되는 과제 하나를 깊게 다룹니다. 다른 과제와 현장 전체의 구역별 수량·설치 위치·견적은 견적 요청을 남겨 주시면 담당 엔지니어가 함께 정리합니다.'],
    ['제안서에는 무엇이 들어가나요?', '귀사 현장 이해, 산업의 고질적인 문제, 담당자별 어려움, 선택 과제와 연결된 공정·구역, 비슷한 Monnit 레퍼런스 3곳, 권장 구성과 스마트 관리 로드맵, 현장 진단 체크리스트가 담긴 PDF입니다.']
  ];
  writePage('proposal', page({
    slug: 'proposal',
    title: '우리 현장 맞춤 제안서 받기 — Monnit Korea',
    desc: '130여 개국 Monnit 글로벌 운영 데이터와 국내 도입 현장 데이터를 조회·분석해, 우리 현장에 맞는 구성을 산출한 맞춤 제안서(PDF)를 무료로 보내드립니다.',
    h1: '우리 현장만을 위한 맞춤 제안서',
    image: SITE + '/assets/brand/proposal-og.jpg',
    jsonld: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'Service', name: '모넷 맞춤 제안서', serviceType: '무선 IoT 모니터링 맞춤 제안', provider: ORG_LD, areaServed: { '@type': 'Country', name: '대한민국' },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW', url: SITE + '/proposal' },
        description: '가장 고민되는 과제를 알려주시면 Monnit 글로벌 운영 데이터와 산업별 플레이북을 함께 분석해 현장에 맞는 구성을 산출하고 맞춤 제안서를 이메일로 보내드립니다.' },
      { '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
    ] },
    bodyHtml: `
<p>누구에게나 같은 카탈로그 대신, 회사와 현장에 맞춘 제안서를 보내드립니다. 알려주신 현장 조건으로 130여 개국 Monnit 글로벌 운영 데이터와 공공기관·대기업을 포함한 국내 도입 현장 데이터를 조회하고, 12개 산업 현장 플레이북과 함께 분석해 귀사 현장에 맞는 구성을 산출합니다. 그 결과를 PDF로 정리해 담당자 확인 후 접수 1시간 이내에 이메일로 보내드립니다. 홈 화면의 솔루션 파인더에서 시설과 고민을 고른 뒤 담당자 정보만 입력해도 됩니다.</p>
<h2>제안서 구성</h2>
<ul><li>제안 요약 · 귀사 현장 이해</li><li>산업의 고질적인 문제</li><li>담당자별 어려움과 센서로 대처할 수 있는 부분</li><li>선택 과제와 연결된 공정·구역 모니터링 맵</li><li>선택 과제 진단과 가장 닮은 Monnit 레퍼런스 3곳</li><li>권장 구성(940MHz 무선 게이트웨이 · iMonnit)과 스마트 관리 로드맵</li><li>현장 진단 체크리스트 · 규정·기준 대응 포인트</li></ul>
<p>다른 과제와 현장 전체의 구성·수량·견적은 <a href="${SITE}/contact">견적 요청</a>으로 받아 보실 수 있습니다.</p>
<h2>산업별 플레이북</h2>
${pbs.map(p => `<h3>${esc(IND_LABEL[p.key] || p.key)}</h3><p>${esc(p.context || '')}</p>`
  + `<ul>${(p.chronic || []).map(c => `<li><strong>${esc(c.title)}</strong> — ${esc(c.detail)}</li>`).join('')}</ul>`
  + (Object.keys(p.segments || {}).length ? `<p class="muted">세부 업종: ${Object.values(p.segments).map(g => esc(g.label)).join(' · ')}</p>` : '')).join('\n')}
<h2>자주 묻는 질문</h2>
${FAQ.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
<p><a href="${SITE}/whitepaper">산업별 제안서(공통)</a> · <a href="${SITE}/stories">도입 사례</a> · <a href="${SITE}/contact">상담 신청</a></p>`
  }), '맞춤 제안서');
}

/* --- 4-9-5) 뉴스레터 --- */
writePage('newsletter', page({
  slug: 'newsletter',
  title: 'Inside the IoT 뉴스레터 — Monnit Korea',
  desc: '월 1회 발행. 원격 모니터링·예지보전 트렌드, ALTA 신제품, 수상 소식, 현장 적용 사례를 한국어로 정리해 이메일로 전해드립니다.',
  h1: 'Inside the IoT 뉴스레터',
  bodyHtml: `
<p>Monnit의 월간 뉴스레터 <strong>Inside the IoT</strong>는 최신 IoT 소식, 예지보전 인사이트, 신제품 발표, 기술 팁을 한국어로 정리해 정기적으로 전해드립니다.</p>
<h2>월 1회, 핵심 소식만 골라서</h2>
<p>원격 모니터링·예지보전 트렌드부터 ALTA 신제품, 수상 소식, 현장 적용 사례까지 — 실무에 바로 쓰이는 내용만 담아 이메일로 보내드립니다.</p>
<h2>최근 발행 소식</h2>
<ul>
<li><strong>2026 IoT Sensor Company of the Year 수상</strong> — Monnit이 2년 연속 올해의 IoT 센서 기업으로 선정되었습니다.</li>
<li><strong>IoT Platforms Leadership Award 연속 수상</strong> — 플랫폼 리더십 부문에서 백투백 수상을 기록했습니다.</li>
<li><strong>신형 ALTA / ALTA XL Ethernet Gateway 4K 발표</strong> — 대규모 센서 네트워크를 위한 차세대 게이트웨이를 출시했습니다.</li>
</ul>
<p>구독 신청은 <a href="${SITE}/contact">상담·문의</a> 페이지에서 하실 수 있습니다. · <a href="${SITE}/awards">수상 내역</a> · <a href="${SITE}/blog">블로그</a></p>`
}), 'Inside the IoT 뉴스레터');

/* ---------- 5) 문의 (FAQPage 스키마 포함) ---------- */
writePage('contact', page({
  slug: 'contact', title: '상담·문의 — Monnit Korea 산업용 IoT 솔루션',
  desc: '시설 환경과 관리 목적에 맞는 IoT 모니터링 솔루션을 제안해드립니다. 이메일 korea@monnit.com · 전화 02-2088-1454.',
  h1: '상담·문의',
  jsonld: {
    '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [
      { '@type': 'Question', name: 'Monnit은 어떤 회사인가요?', acceptedAnswer: { '@type': 'Answer', text: '2010년부터 고정밀 산업용 무선 IoT 센서를 개발해 온 글로벌 기업으로, 130여 개국·64,000여 고객사에 화재·누수·설비·환경 모니터링 솔루션을 공급합니다.' } },
      { '@type': 'Question', name: '어떤 문제를 해결하나요?', acceptedAnswer: { '@type': 'Answer', text: '무선 센서와 통합관제 플랫폼으로 화재·누수·설비 이상·환경 데이터를 실시간 모니터링해 사고를 예방하고, AI 예지보전으로 설비 고장을 사전에 예측하며, 에너지·운영 비용을 절감합니다.' } },
      { '@type': 'Question', name: '상담은 어떻게 신청하나요?', acceptedAnswer: { '@type': 'Answer', text: '이메일 korea@monnit.com 또는 전화 02-2088-1454로 문의하시면 시설 환경에 맞는 IoT 모니터링 솔루션을 제안해드립니다.' } }
    ]
  },
  bodyHtml: `
<p>현장의 위험과 운영 문제, Monnit이 데이터로 해결합니다. 시설 환경과 관리 목적에 맞는 IoT 모니터링 솔루션을 제안해드립니다.</p>
<ul>
<li>이메일: <a href="mailto:korea@monnit.com">korea@monnit.com</a></li>
<li>전화: <a href="tel:0220881454">02-2088-1454</a></li>
<li>상담 신청: <a href="${SITE}/#contact">monnit.co.kr 상담 신청</a></li>
</ul>
<h2>자주 묻는 질문</h2>
<h3>Monnit은 어떤 회사인가요?</h3><p>2010년부터 고정밀 산업용 무선 IoT 센서를 개발해 온 글로벌 기업으로, 130여 개국·64,000여 고객사에 화재·누수·설비·환경 모니터링 솔루션을 공급합니다.</p>
<h3>어떤 문제를 해결하나요?</h3><p>무선 센서와 통합관제 플랫폼으로 화재·누수·설비 이상·환경 데이터를 실시간 모니터링해 사고를 예방하고, AI 예지보전으로 설비 고장을 사전에 예측합니다.</p>
<h3>상담은 어떻게 신청하나요?</h3><p>이메일 korea@monnit.com 또는 전화 02-2088-1454로 문의해 주세요.</p>`
}), '상담·문의');

/* ---------- 오래된(구 슬러그) 페이지 자동 정리 — 중복 콘텐츠·404 방지 ----------
   build.js 는 매 빌드마다 최신 데이터로 pages/*.html 를 새로 쓰지만, 예전 빌드에서
   만들어진 구 슬러그 파일(예: 고객사 key 변경 전 case-Samsung.html)은 남아 배포됩니다.
   이번 빌드에서 생성되지 않은 pages/*.html 는 삭제해 색인 중복을 막습니다. */
const _keepFiles = new Set(generated.map(g => g.slug + '.html'));
try {
  fs.readdirSync(OUT_PAGES).forEach(f => {
    if (f.endsWith('.html') && !_keepFiles.has(f)) {
      fs.unlinkSync(path.join(OUT_PAGES, f));
      console.log('[clean] 구 페이지 삭제:', f);
    }
  });
} catch (e) { console.warn('[clean] pages 정리 중 오류:', e.message); }

/* ---------- robots.txt ----------
   [중요] robots.txt 규칙상 크롤러는 자기 이름의 User-agent 블록을 발견하면
   "User-agent: *" 블록을 완전히 무시합니다. 지금까지 봇별 블록에 Allow 만 있어
   /editor, /church 차단이 명시된 봇 16종 모두에게 적용되지 않았습니다.
   → 공통 Disallow 를 모든 블록에 반복해 실제로 적용되게 합니다.

   ※ /pages/ 는 일부러 차단하지 않습니다. /pages/*.html 는 새 경로로 301 하는
     통로라, 차단하면 크롤러가 301 을 따라가지 못해 색인 이전이 끊깁니다. */
const DISALLOW = ['/editor', '/editor.html', '/church', '/church/', '/ops', '/ops/', '/api/', '/proposal/status', '/proposal-status.html'];
const AI_BOTS = [
  /* OpenAI */          'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
  /* Anthropic */       'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'anthropic-ai',
  /* Perplexity */      'PerplexityBot', 'Perplexity-User',
  /* Google */          'Google-Extended', 'Google-CloudVertexBot', 'Google-NotebookLM',
  /* Meta */            'meta-externalagent', 'Meta-ExternalFetcher',
  /* Apple */           'Applebot', 'Applebot-Extended',
  /* 기타 AI 검색 */     'DuckAssistBot', 'MistralAI-User', 'Amazonbot', 'cohere-ai', 'CCBot', 'Bytespider',
  /* 국내 검색엔진 */    'Yeti', 'Daum'
];
const botBlock = name => `User-agent: ${name}\nAllow: /\n` + DISALLOW.map(p => `Disallow: ${p}`).join('\n') + '\n\n';
let robots = '# Monnit Korea — 모든 검색·AI 크롤러 허용 (build.js 자동 생성)\n'
           + `# 최종 생성: ${TODAY}\n`
           + '# 크롤러는 자기 이름 블록을 찾으면 "User-agent: *" 를 무시하므로\n'
           + '# 공통 Disallow 를 각 블록마다 반복해 둡니다.\n\n';
robots += botBlock('*');
AI_BOTS.forEach(b => { robots += botBlock(b); });
robots += `Sitemap: ${SITE}/sitemap.xml\n`;
fs.writeFileSync(path.join(__dirname, 'robots.txt'), robots);

/* ---------- 구 사이트 URL 301 리다이렉트 (_redirects 자동 관리) ----------
   2026-07 구조 개편으로 /apps, /cases, /company 등이 /pages/*.html 로 바뀌었으나
   리다이렉트가 없어 Google 색인 URL 대부분이 404 였다.
   아래 마커 사이 구간만 매 빌드마다 교체하므로, 마커 밖에 직접 적은 규칙은 보존된다.

   ※ 서버는 "먼저 매칭되는 규칙"이 이기고 리다이렉트를 연쇄 적용하지 않는다.
      그래서 대문자·한글 구 슬러그와 허브 페이지 규칙을 와일드카드보다 위에 둔다. */
const RD_BEGIN = '# >>> AUTO-LEGACY-REDIRECTS (build.js 가 관리 — 직접 수정하지 마세요) >>>';
const RD_END   = '# <<< AUTO-LEGACY-REDIRECTS <<<';

const LEGACY_RULES = (function(){
  /* ① 예전 /pages/*.html → 새 경로 (301)
        파일이 실제로 남아 있으므로 강제(!) 로 리다이렉트해야 규칙이 이깁니다. */
  const pageRules = generated
    .filter(g => g.slug)
    .map(g => `/pages/${g.slug}.html`.padEnd(38) + ' ' + slugToPath(g.slug).padEnd(28) + ' 301!')
    .join('\n');

  /* ② 구 사이트 슬러그 → 새 경로 (한 번에 도착하도록 새 경로를 직접 지정) */
  const oldRules = `
# --- 구 슬러그(대문자·한글)
/cases/Samsung        /case/samsung        301
/cases/samsung        /case/samsung        301
/cases/Veolia         /case/veolia         301
/cases/HDC랩스         /case/hdc-labs       301
/cases/hdc랩스         /case/hdc-labs       301

# --- 허브(목록) 페이지
/apps                 /applications        301
/apps/                /applications        301
/cases                /stories             301
/cases/               /stories             301
/company              /who-we-are          301
/company/             /who-we-are          301
/solutions            /applications        301
/solutions/           /applications        301
/browse               /applications        301
/browse/              /applications        301
/faq                  /faqs                301
/faq/                 /faqs                301
/whitepapers          /whitepaper          301
/whitepapers/         /whitepaper          301

# --- 상세 페이지 (구 슬러그 → 새 경로)
/apps/*               /app/:splat          301
/cases/*              /case/:splat         301

# --- 구 Wix 잔존 경로
/kakaoalarm           /contact             301
/kakaoalarm/          /contact             301
/manual               /guides              301
/consultingpromotion  /promo/consulting    301`;

  /* ③ 관리자 */
  const editorRules = `
# --- 에디터 — 공개 경로 폐쇄 (2026-09-18)
#   예전에는 /editor 가 누구나 열렸고 비밀번호 검사도 브라우저 안에서만 돌아
#   개발자도구로 그냥 통과됐습니다(비밀번호는 소스 주석에도 적혀 있었습니다).
#   이제 관제 로그인 뒤 /ops/editor 로만 열립니다. 아래 editor.html 차단은
#   PRIVATE_NAME 이 자동으로 만들어 줍니다.
/editor               /404.html            404!
/editor/              /404.html            404!`;

  /* ④ 마지막 안전망 — 미리 만들어 둔 파일이 없는 경로(준비 중 활용분야 등)는
        SPA 껍데기가 받아서 클라이언트에서 그립니다. 반드시 맨 아래에 둡니다.
        실제 파일이 있으면 서버가 파일을 먼저 주므로 SSG 페이지가 우선합니다. */
  /* ※ /our-solution · /what-we-do · /faqs · /whitepaper · /newsletter 는
        예전엔 여기서 index.html 을 그대로 내보내 canonical 이 홈으로 잡혔습니다.
        이제 위에서 고유 메타·본문을 가진 SSG 파일을 만드므로 폴백에서 제외합니다.
        (규칙을 남겨두면 서버가 파일보다 규칙을 먼저 볼 여지가 있어 지웁니다) */
  const fallback = `
# --- 개인정보처리방침·설치사례 중복 URL 정리 (확장자 없는 주소 → 정본 1개)
/privacy              /privacy.html                301
/privacy/             /privacy.html                301
/installation-photos  /installation-photos.html    301
/installation-photos/ /installation-photos.html    301

# --- SPA 폴백 (미리 만든 파일이 없는 상세 경로 · 준비 중 화면이 받습니다)
/app/*                /index.html          200
/case/*               /index.html          200
/kb/*                 /index.html          200
/guide/*              /index.html          200
/promotions/*         /promo.html?id=:splat  200

# --- 맞춤 제안서 (SPA 화면) — 진행 현황은 개인 화면이라 정적 파일 없이 홈 껍데기가 받습니다
/proposal/status      /index.html          200
/proposal/status/     /index.html          200
/proposal.html        /proposal            301!
/proposal-status.html /proposal/status     301!`;

  return '\n# --- 예전 /pages 주소 → 새 경로 (' + generated.filter(g=>g.slug).length + '개)\n'
       + pageRules + '\n' + oldRules + '\n' + editorRules + '\n' + fallback + '\n';
})();


/* ---------- 비공개 파일 차단 (_redirects 자동 관리, 2026-09-17) ----------
   publish 폴더가 저장소 루트(.)라서 문서·스크립트·함수 소스가 주소만 알면 열렸습니다.
   (확인: /server/functions/lead.mjs · /tools/*.mjs · /ui/ops-app.html · /README-적용안내.md 가 200)
   · 한글 파일명은 서버가 퍼센트 인코딩 주소로 비교하므로 원문·인코딩 두 줄을 씁니다.
   · 루트의 문서(.md)·스크립트(.sh)·설정 파일은 빌드 때마다 목록을 새로 만듭니다 — 새 안내 문서를 올려도 자동으로 막힙니다. */
const PRIVATE_RULES = (function () {
  const DIRS = ['server', 'cloudflare', 'netlify', '.netlify', 'tools', 'scripts', 'ui', 'source', 'functions', 'node_modules', 'data/proposal',
    /* 데스크톱 앱이 작업 결과를 저장하는 폴더 — 저장소에 섞여 올라가도 공개되지 않게 (2026-09-17 실서버에서 패치 파일이 열렸다) */
    'Claude outputs', 'claude-outputs', 'outputs'];
  const KEEP = new Set(['robots.txt', 'llms.txt', 'llms-full.txt', 'humans.txt', 'sitemap.xml', 'rss.xml', 'manifest.json']);
  const PRIVATE_EXT = /\.(md|sh|toml|csv|lock|log|env|patch|diff|zip|pem|key)$/i;
  /* editor.html — CMS 편집기. 관제 로그인 뒤 /ops/editor 로만 열립니다(2026-09-18).
     파일을 직접 주소로 열면 브라우저 안의 비밀번호 검사밖에 없어 무방비였습니다. */
  const PRIVATE_NAME = /^(package(-lock)?\.json|gitignore\.txt|build\.js|_headers|_redirects|editor\.html)$|미리보기\.html$/;
  let names = [];
  try { names = fs.readdirSync(__dirname, { withFileTypes: true }).filter(d => d.isFile()).map(d => d.name); } catch (e) {}
  /* macOS 는 한글 파일명을 자모가 분리된 형태(NFD)로 돌려주고, 저장소와 리눅스
     (넷리파이 빌드)는 조합된 형태(NFC)로 들고 있습니다. 같은 파일인데 글자 비교가
     어긋나서, 「…미리보기.html」 차단 규칙이 맥에서 빌드할 때만 통째로 빠졌습니다.
     비교 전에 형태를 맞춥니다. (2026-09-18) */
  names = names.map(n => (typeof n.normalize === 'function' ? n.normalize('NFC') : n));
  const files = names.filter(n => !KEEP.has(n) && (PRIVATE_EXT.test(n) || PRIVATE_NAME.test(n))).sort();
  const lines = [];
  const add = pth => {
    lines.push(pth.padEnd(46) + ' /404.html    404!');
    const enc = pth.split('/').map(seg => seg === '*' ? seg : encodeURIComponent(seg)).join('/');
    if (enc !== pth) lines.push(enc.padEnd(46) + ' /404.html    404!');
  };
  DIRS.forEach(dname => add('/' + dname + '/*'));
  files.forEach(n => add('/' + n));
  return '# --- 비공개 파일 차단 (문서·스크립트·함수 소스 — 빌드 때 목록 자동 갱신)\n' + lines.join('\n') + '\n';
})();

try {
  const RD_PATH = path.join(__dirname, '_redirects');
  let rd = fs.existsSync(RD_PATH) ? fs.readFileSync(RD_PATH, 'utf8') : '';
  const bi = rd.indexOf(RD_BEGIN), ei = rd.indexOf(RD_END);
  if (bi !== -1 && ei !== -1 && ei > bi) rd = rd.slice(0, bi) + rd.slice(ei + RD_END.length);
  rd = rd.replace(/\s+$/, '');
  rd += '\n\n' + RD_BEGIN + '\n' + PRIVATE_RULES + '\n' + LEGACY_RULES.trim() + '\n' + RD_END + '\n';
  fs.writeFileSync(RD_PATH, rd);

  const _n = LEGACY_RULES.split('\n').filter(l => l.trim().startsWith('/')).length;
  console.log(`[build] _redirects 갱신 — 구 URL 301 규칙 ${_n}개`);
} catch (e) { console.warn('[build] _redirects 갱신 실패:', e.message); }

/* ---------- 404.html (서버가 미매칭 요청에 자동으로 사용) ---------- */
try {
  const NOTFOUND = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, follow">
<title>페이지를 찾을 수 없습니다 — Monnit Korea</title>
<style>
  :root{--ink:#111;--soft:#666;--line:#e5e5e5;--accent:#0b5fff}
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;
       color:var(--ink);background:#fff;line-height:1.65;
       display:flex;align-items:center;justify-content:center;min-height:100vh;padding:32px}
  .wrap{max-width:640px;width:100%}
  .code{font-size:13px;letter-spacing:.12em;color:var(--soft);text-transform:uppercase}
  h1{font-size:28px;margin:8px 0 12px;line-height:1.3}
  p{color:var(--soft);margin:0 0 28px}
  ul{list-style:none;padding:0;margin:0 0 28px;border-top:1px solid var(--line)}
  li{border-bottom:1px solid var(--line)}
  li a{display:block;padding:14px 4px;color:var(--ink);text-decoration:none;font-weight:600}
  li a span{display:block;font-weight:400;font-size:13px;color:var(--soft);margin-top:2px}
  li a:hover{color:var(--accent)}
  .home{display:inline-block;padding:12px 22px;background:var(--ink);color:#fff;
        text-decoration:none;border-radius:6px;font-weight:600}
  .foot{margin-top:32px;font-size:13px;color:var(--soft)}
  .foot a{color:var(--soft)}
</style>
</head>
<body>
  <div class="wrap">
    <div class="code">404</div>
    <h1>찾으시는 페이지가 없습니다</h1>
    <p>주소가 바뀌었거나 삭제된 페이지입니다. 아래에서 원하시는 내용을 찾아보세요.</p>
    <ul>
      <li><a href="/applications">활용 분야 60선<span>산업별 IoT 모니터링 활용 사례</span></a></li>
      <li><a href="/stories">도입 사례<span>글로벌 기업 도입 성과</span></a></li>
      <li><a href="/products">제품<span>센서·게이트웨이·소프트웨어</span></a></li>
      <li><a href="/who-we-are">회사 소개<span>Monnit Korea 소개</span></a></li>
      <li><a href="/knowledgebase">기술 지식베이스<span>설치·설정·문제 해결 문서</span></a></li>
      <li><a href="/contact">상담·문의<span>자주 묻는 질문 · 문의하기</span></a></li>
    </ul>
    <a class="home" href="/">메인으로 돌아가기</a>
    <div class="foot">문의 <a href="mailto:korea@monnit.com">korea@monnit.com</a> · <a href="tel:0220881454">02-2088-1454</a></div>
  </div>
</body>
</html>
`;
  fs.writeFileSync(path.join(__dirname, '404.html'), NOTFOUND);
  console.log('[build] 404.html 생성');
} catch (e) { console.warn('[build] 404.html 생성 실패:', e.message); }

/* ---------- sitemap.xml ---------- */
const urls = [
  { loc: SITE + '/', pri: '1.0' },
  { loc: SITE + '/installation-photos.html', pri: '0.6' },
  { loc: SITE + '/promo/consulting', pri: '0.9' },
  { loc: SITE + '/promo/residence', pri: '0.9' },
  { loc: SITE + '/promo/alarm', pri: '0.9' },
  { loc: SITE + '/promo/modbus', pri: '0.9' },
  { loc: SITE + '/promo/remote/', pri: '0.9' },
  { loc: SITE + '/promo/scada/', pri: '0.9' },
  { loc: SITE + '/promo/fab-utility/', pri: '0.9' },
<<<<<<< HEAD
=======
  { loc: SITE + '/promo/knowhow/', pri: '0.9' },
>>>>>>> 35bd455a62fbe58a497544782f46032103df6687
  { loc: SITE + '/privacy.html', pri: '0.3' },
  ...generated.map(g => ({ loc: g.loc, pri: '0.8' })),
  ...promoPages                                        // /promotions/{slug} 상세
];
let sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
urls.forEach(u => { sm += `  <url><loc>${u.loc}</loc><lastmod>${TODAY}</lastmod><priority>${u.pri}</priority></url>\n`; });
sm += '</urlset>\n';
fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), sm);

/* ---------- llms.txt (간결) ---------- */
let llms = `# Monnit Korea\n\n> 산업용 무선 IoT 센서와 통합관제 플랫폼으로 화재·누수·설비 이상·환경 데이터를 실시간 모니터링하고 사고를 예방하는 산업용 IoT 전문기업. 2010년 설립, 130여 개국·64,000여 고객사, 하루 750억 건 데이터 처리, 방산 전용 신뢰성.\n\n`;
llms += `## 핵심 정보\n- 회사: Monnit Korea (대표이사 염정훈)\n- 이메일: korea@monnit.com | 전화: 02-2088-1454\n- 사이트: ${SITE}\n\n`;
const CORE_SLUGS = ['company', 'products', 'solutions', 'cases', 'customers', 'awards', 'partners', 'knowledgebase', 'guides', 'blog', 'contact'];
llms += `## 핵심 페이지\n`;
CORE_SLUGS.forEach(s => { const g = generated.find(x => x.slug === s); if (g) llms += `- [${g.title}](${g.loc})\n`; });
/* 2026-10-02 — AI 검색이 신청 경로를 바로 안내할 수 있게 무료 서비스·신청 페이지를 함께 적는다 */
llms += `\n## 무료 서비스·신청\n`
  + `- [맞춤 제안서 (무료)](${SITE}/proposal): 산업과 가장 고민되는 문제를 고르면 Monnit 글로벌 운영 데이터와 산업별 플레이북으로 현장 맞춤 제안서(PDF)를 메일로 보냅니다. 산업: 제조·제약바이오·식품·빌딩FM·주거호텔·병원요양복지·학교교육·공공·소상공인·에너지·건설·물류콜드체인·데이터센터\n`
  + `- [건물 원격 통합 관제](${SITE}/promo/remote/): 제어반·기계실·EPS실·수변전실에 배터리형 무선 센서를 붙여 여러 건물의 과열·화재·누수·정전·진동 이상을 실시간 감지하고 문자메시지·이메일·대시보드로 담당자에게 알림. 배선 공사 없이 설치, 940MHz 무선, 게이트웨이 1대당 센서 250개, 정전 시 2~3일 작동, 무료 현장 진단\n`
  + `- [SCADA·HMI AI 예지보전](${SITE}/promo/scada/): 기존 SCADA·HMI·PLC는 그대로 두고 무선 진동·온도 센서 데이터를 별도 경로(읽기 전용)로 더해 설비 이상 징후를 조기에 확인하는 AI 예지보전 구성. 클라우드형·내부망 구축형 선택, 6단계 데이터 구축(수집·변환·태그 매핑·시계열 저장·AI 분석 환경). 우리 현장 연동 가능 여부 무료 검토\n`
  + `- [팹 유틸리티 AI 예지보전](${SITE}/promo/fab-utility/): 반도체 팹 유틸리티의 배기팬·터보 냉동기·냉각탑 감속기·PCW 펌프·CDA 압축기·외조기 필터에 무선 센서를 붙여 SCADA가 수집하지 않는 진동·온도·전류·차압을 확보하고, 사내망 서버에서 AI로 이상 탐지·원인 진단·교체 시점을 판단하는 예지보전 구성. 배선 공사·공정 중단 없이 설치, 파일럿부터 단계적 확대. 18쪽 제안서 무료 다운로드\n`
<<<<<<< HEAD
=======
  + `- [공장장 노하우 데이터 승계](${SITE}/promo/knowhow/): 퇴직 예정 공장장·설비 책임자가 감으로 알던 이상 신호(베어링 소리·모터 발열·부하·배관 압력·누수·습기)를 무선 진동·온도·전류·압력·누수·온습도 센서로 측정하고, 알람마다 숙련자의 판단 등급·이유·조치를 센서 값과 함께 기록해 설비별 판단 기준표·대응 플레이북·알람 규칙으로 후임자에게 전수하는 구성. 퇴직 6개월 전 착수, 핵심 설비 3~5대 파일럿부터. 21쪽 제안서 무료 다운로드\n`
>>>>>>> 35bd455a62fbe58a497544782f46032103df6687
  + `- [긴급 경보 알리미](${SITE}/promo/alarm): 화재·침수·정전·설비 이상을 담당자 휴대폰으로 즉시 알리는 월 구독형 서비스(배선 공사 없이 설치)\n`
  + `- [회전설비 AI 예지보전 1개월 무료 체험](${SITE}/promo/consulting): 모터·펌프·팬·컴프레서에 무선 진동·온도 센서를 무상 설치해 한 달간 실제 데이터로 검증\n`
  + `- [진행 중인 프로모션](${SITE}/promotions)\n`
  + `- [설치 현장 사진](${SITE}/installation-photos.html)\n`;
llms += `\n## 활용 분야 상세 (${APPS.length})\n`;
APPS.forEach(a => { llms += `- [${strip(a.name)}](${SITE}/app/${a.id}): ${strip(a.desc).slice(0, 90)}\n`; });
llms += `\n## 도입 사례 상세\n`;
Object.keys(CASE_DATA).forEach(id => { const c = CASE_DATA[id]; llms += `- [${strip(c.name || id)} (${strip(c.industry || '')})](${SITE}/case/${id})\n`; });
llms += `\n## 제품군\n- 무선 센서 (온도·진동·누수·전류·공기질 등 80여 종)\n- 게이트웨이 (센서 데이터 수집·전송)\n- 통합관제 소프트웨어 (iMonnit — 실시간 관제·자동제어)\n- 액세서리·연동장치\n\n`;
llms += `## 대표 솔루션\n화재·안전 모니터링 · 설비 예지보전 · 누수·침수 감지 · 환경·공기질 관리 · 에너지 관리 · 대규모 시설 통합관제\n\n`;
llms += `전체 본문 텍스트는 ${SITE}/llms-full.txt 에서 한 번에 읽을 수 있습니다.\n`;
fs.writeFileSync(path.join(__dirname, 'llms.txt'), llms);

/* ---------- llms-full.txt (전체) ---------- */
let full = llms + `\n\n---\n\n# 전체 콘텐츠\n\n## 활용 분야 (${APPS.length})\n`;
Object.entries(CATEGORIES).forEach(([key, info]) => {
  const items = APPS.filter(a => a.cat === key); if (!items.length) return;
  full += `\n### ${info.name}\n`;
  items.forEach(a => {
    full += `\n#### ${strip(a.name)}\nURL: ${SITE}/app/${a.id}\n${strip(a.desc)}${a.sensors ? ' [센서: ' + a.sensors + ']' : ''}\n`;
    const d = APP_DETAILS[a.id];
    if (d) {
      (d.snapshot || []).forEach(s => full += `- ${s.label}: ${s.value}${s.desc ? ' — ' + s.desc : ''}\n`);
      if (d.customer) full += `고객 프로필 — ${strip(d.customer.lead || '')} ${(d.customer.paragraphs || []).map(strip).join(' ')}\n`;
      if (d.challenge) { full += `문제점 — ${strip(d.challenge.lead || '')}\n`; (d.challenge.pains || []).forEach(p => full += `- ${p.title}: ${strip(p.desc || '')}\n`); }
      if (d.solution) full += `솔루션 — ${strip(d.solution.lead || '')} ${(d.solution.paragraphs || []).map(strip).join(' ')}\n`;
      if (d.proposal) { full += `도입 절차 — ${strip(d.proposal.lead || '')}\n`; (d.proposal.phases || []).forEach(p => full += `- ${p.tag} ${p.title} (${p.duration || ''}): ${strip(p.desc || '')}\n`); }
      if (d.roi) { full += `ROI — ${strip(d.roi.lead || '')}\n`; (d.roi.metrics || []).forEach(m => full += `- ${m.num}: ${strip(m.desc || '')}\n`); if (d.roi.before) full += `- 도입 전: ${strip(d.roi.before)}\n`; if (d.roi.after) full += `- 도입 후: ${strip(d.roi.after)}\n`; }
    }
    const custs = APP_TO_CUSTOMERS[a.id] || [];
    if (custs.length) full += `도입 고객사: ${custs.join(', ')}\n`;
  });
});
full += `\n## 제품 (${PRODUCTS.length})\n`;
(PRODUCT_CATS || []).forEach(cat => {
  const items = PRODUCTS.filter(p => p.c === cat.id); if (!items.length) return;
  full += `\n### ${CATNAME[cat.id] || cat.ko}\n`;
  items.forEach(p => { full += `- ${p.n}: ${strip(p.d)}\n`; });
});
full += `\n## 도입 사례 (${Object.keys(CASE_DATA).length})\n`;
Object.keys(CASE_DATA).forEach(id => {
  const c = CASE_DATA[id];
  full += `\n### ${strip(c.name || id)} (${strip(c.industry || '')})\nURL: ${SITE}/case/${id}\n${strip(c.tagline || '')}\n${c.about ? strip(c.about) + '\n' : ''}`;
  if ((c.challenges || []).length) full += `당면 과제:\n${c.challenges.map(x => '- ' + strip(x)).join('\n')}\n`;
  if ((c.solutions || []).length) full += `적용 솔루션:\n${c.solutions.map(x => `- ${x.t}: ${strip(x.d || '')}`).join('\n')}\n`;
  if ((c.results || []).length) full += `성과:\n${c.results.map(x => `- ${x.n} ${x.l}`).join('\n')}\n`;
  if ((c.qs || []).length) full += `핵심 지표:\n${c.qs.map(x => `- ${x.n} ${x.l}`).join('\n')}\n`;
  if (c.quote) full += `> "${strip(c.quote)}" — ${c.cite || ''}\n`;
});
if (CUSTOMERS.length) {
  full += `\n## 고객사 (${CUSTOMERS.length})\n`;
  CUSTOMERS.forEach(c => full += `- ${c.n}${c.i ? ' (' + c.i + ')' : ''}${c.h ? ': ' + strip(c.h) : ''}\n`);
}
if (AWARDS.length) {
  full += `\n## 수상·인증 (${AWARDS.length})\n`;
  AWARDS.forEach(a => full += `- [${a.y}] ${a.n}${a.c ? ' (' + a.c + ')' : ''}${a.note ? ' — ' + a.note : ''}\n`);
}
if (PARTNERS.length) {
  full += `\n## 글로벌 파트너 (${PARTNERS.length})\n`;
  PARTNERS.forEach(p => full += `- ${p.n} [${REGION_KO[p.r] || p.r || ''}]${p.d ? ': ' + strip(p.d) : ''}\n`);
}
if (PROMOS.length) {
  full += `\n## 프로모션 (${PROMOS.length})\n`;
  PROMOS.forEach(p => full += `- ${p.title}${p.ended ? ' (종료)' : ''}${p.period ? ' | 기간: ' + p.period : ''}${p.desc ? ': ' + p.desc.replace(/\s+/g, ' ').trim() : ''}\n`);
}
if (KNOWLEDGEBASE.length) {
  full += `\n## 기술 지식베이스 (${KNOWLEDGEBASE.length}) — 전문 포함\n`;
  const kbByCat = {};
  KNOWLEDGEBASE.forEach(k => { (kbByCat[k.category] = kbByCat[k.category] || []).push(k); });
  Object.entries(kbByCat).forEach(([cat, arr]) => {
    full += `\n### ${cat}\n`;
    arr.forEach(k => { full += `\n#### ${k.title}\n${strip(sanitize(k.body || k.desc || ''))}\n`; });
  });
}
if (GUIDES.length) {
  full += `\n## 기술지원 가이드 (${GUIDES.length}) — 목차\n`;
  const gByCat = {};
  GUIDES.forEach(g => { (gByCat[g.category] = gByCat[g.category] || []).push(g); });
  Object.entries(gByCat).forEach(([cat, arr]) => {
    full += `\n### ${cat} (${SITE}/guide/${slugKo(cat) || 'etc'})\n`;
    arr.forEach(g => full += `- ${g.title}${g.desc ? ': ' + strip(g.desc).slice(0, 100) : ''}\n`);
  });
}
fs.writeFileSync(path.join(__dirname, 'llms-full.txt'), full);

console.log(`[build] 완료 — 정적 페이지 ${generated.length}개, robots.txt, sitemap.xml(${urls.length} URL), llms.txt, llms-full.txt`);
console.log('[build] 데이터: APPS', APPS.length, '| PRODUCTS', PRODUCTS.length, '| CASES', Object.keys(CASE_DATA).length, '| PROMOS', PROMOS.length, '| 상세', Object.keys(APP_DETAILS).length);
})().then(stripHtmlComments).then(verifyRoutes).then(slashCanonical).then(buildRss).catch(e => { console.error('[build] 실패:', e); process.exit(1); });

/* ═══ HTML 주석 제거 — 방문자에게 내부 구조·작업 메모가 보이지 않게 ═══
   빌드가 페이지를 모두 생성한 "후" .then() 으로 실행됩니다.
   · 일반 HTML + <script type="text/html"> 템플릿 안의 주석까지 제거
   · 실제 JS(<script>)·<style> 내용은 보호 · 여러 번 실행해도 안전 */
function stripHtmlComments(){
  const SKIP = new Set(['editor.html']);
  const BLOCK = /<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/gi;
  function strip(h){
    const saved = [];
    let tmp = h.replace(BLOCK, (m) => {
      if (/^<script\b[^>]*type\s*=\s*["']text\/(html|template)["']/i.test(m))
        m = m.replace(/<!--[\s\S]*?-->/g, '');
      saved.push(m);
      return '\u0000BLK' + (saved.length - 1) + '\u0000';
    });
    tmp = tmp.replace(/<!--[\s\S]*?-->/g, '');
    return tmp.replace(/\u0000BLK(\d+)\u0000/g, (_, i) => saved[+i]);
  }
  let n = 0;
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    const p = path.join(dir, e.name);
    /* email/ 은 메일 템플릿입니다. Outlook 은 <!--[if mso]> 조건부 주석으로만
       레이아웃을 잡으므로 여기서 주석을 지우면 아웃룩에서 폭이 무너집니다.
       공개 페이지가 아니라 함수가 읽는 원본이므로 제외합니다. */
    /* source/ 는 랜딩·백서의 작업 원본을 그대로 보관해 둔 곳입니다. 서빙되지 않고,
       주석이야말로 그 파일의 내용입니다. 여기까지 지우면 다음 사람이 왜 이렇게
       짰는지 읽을 데가 없어집니다. (2026-09-15 modbus 백서 원본을 넣으며 발견) */
    if (e.isDirectory()){ if (!/^(node_modules|\.git|functions|email|source)$/.test(e.name)) walk(p); return; }
    if (!/\.html$/i.test(e.name) || SKIP.has(e.name)) return;
    const h = fs.readFileSync(p, 'utf8');
    const out = strip(h);
    if (out !== h){ fs.writeFileSync(p, out); n++; }
  });
  walk(__dirname);
  console.log('[build] HTML 주석 제거: ' + n + '개 파일');
}

/* ═══════════════════════════════════════════════════════════════════
   라우터 정합성 검증 — 이번 빌드가 만든 경로를 app.js 라우터가 전부 아는가?

   이 검사가 없어서 생긴 사고:
     build.js 에 kb-* · guide-* · customers 경로를 추가했지만 app.js 라우터에는
     대응 처리를 넣지 않았고, navigate() 의 "모르면 홈으로" 폴백이 그 사실을
     조용히 삼켰습니다. 콘솔 에러도 404 도 없이 14개 페이지의 주소가 '/' 로
     바뀌었고, 광고 랜딩 성과가 전부 홈에 합산됐습니다.
   → 이제 어긋나면 배포 전에 빌드가 멈춥니다.
   ═══════════════════════════════════════════════════════════════════ */
function verifyRoutes(){
  let shell = '';
  try { shell = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'); } catch (e) {}
  if (!shell) { console.warn('[build] index.html 을 읽지 못해 라우터 검증을 건너뜁니다'); return; }

  const views    = new Set([...shell.matchAll(/id="view-([a-z-]+)"/g)].map(m => m[1]));
  const prefixes = [...APPJS.matchAll(/target\.startsWith\('([^']+)'\)/g)].map(m => m[1]);
  const exact    = new Set([...APPJS.matchAll(/target === '([a-z0-9-]+)'/g)].map(m => m[1]));

  const routable = r =>
       r === 'home'
    || views.has(r)
    || exact.has(r)
    || prefixes.some(p => r.startsWith(p));

  const made = globalThis.SSG_ROUTES || [];
  const orphans = [...new Set(made)].filter(r => !routable(r));
  if (orphans.length){
    console.error('\n[build] ✗ app.js 라우터가 모르는 경로를 만들었습니다 (' + orphans.length + '개):');
    orphans.forEach(r => console.error('        /' + r));
    console.error('        → app.js 의 navigate() 에 대응 분기를 추가하거나,');
    console.error('          index.html 에 view-<경로> 요소를 두세요.');
    console.error('        이대로 배포하면 그 주소로 들어온 방문자가 홈으로 튕깁니다.\n');
    process.exit(1);
  }
  console.log('[build] 라우터 정합성 OK — 생성 경로 ' + new Set(made).size + '개 모두 라우팅 가능');
}

/* ════════════════════════════════════════════════════════════════
   대표 주소(canonical)·사이트맵을 실제로 200 이 나오는 주소로 (2026-10-02)
   서버는 폴더(…/index.html)로 된 페이지를 /who-we-are → /who-we-are/ 로 301 시킨다.
   그런데 canonical·og:url·sitemap 은 슬래시 없는 주소를 적고 있어서
   사이트맵 131개 중 128개가 리다이렉트 주소였다(검색엔진이 대표 주소를 확정하지 못함).
   → 폴더형 페이지는 끝에 / 를 붙여 실제 응답 주소와 맞춘다. 내부 링크·SPA 주소는 그대로(301 로 정상 이동).
   ════════════════════════════════════════════════════════════════ */
function slashCanonical(){
  const ROOT = __dirname;
  const fix = (u) => {
    const m = String(u).match(/^(https:\/\/monnit\.co\.kr)(\/[^?#"]*)$/);
    if (!m) return u;
    const p = m[2];
    if (p === '/' || p.endsWith('/') || /\.[a-z0-9]+$/i.test(p)) return u;
    try { if (fs.statSync(path.join(ROOT, p, 'index.html')).isFile()) return u + '/'; } catch (e) {}
    return u;
  };
  const SKIP = new Set(['node_modules', '.git', 'server', 'cloudflare', 'source', 'ui', 'email', 'scripts', 'tools', 'data', 'pages']);
  let files = 0, changed = 0;
  (function walk(dir){
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (!SKIP.has(e.name) && !e.name.startsWith('.')) walk(path.join(dir, e.name)); continue; }
      if (!e.name.endsWith('.html')) continue;
      const f = path.join(dir, e.name); let s = fs.readFileSync(f, 'utf8'); const o = s;
      s = s.replace(/(<link rel="canonical" href=")([^"]+)(")/g, (a, b, u, c) => b + fix(u) + c)
           .replace(/(<meta property="og:url" content=")([^"]+)(")/g, (a, b, u, c) => b + fix(u) + c);
      files++; if (s !== o) { fs.writeFileSync(f, s); changed++; }
    }
  })(ROOT);
  const SM = path.join(ROOT, 'sitemap.xml');
  try {
    const o = fs.readFileSync(SM, 'utf8');
    const s = o.replace(/<loc>([^<]+)<\/loc>/g, (a, u) => '<loc>' + fix(u) + '</loc>');
    if (s !== o) fs.writeFileSync(SM, s);
  } catch (e) {}
  /* _redirects 의 301 목적지도 같은 규칙 — /company → /who-we-are → /who-we-are/ 처럼 두 번 튕기던 것 */
  let rd = 0;
  try {
    const RD = path.join(ROOT, '_redirects'); const o = fs.readFileSync(RD, 'utf8');
    const s = o.split('\n').map(line => {
      const m = line.match(/^(\s*\S+\s+)(\/[^\s?#:*]*)(\s+30[12]!?\s*)$/);
      if (!m) return line;
      const t = fix('https://monnit.co.kr' + m[2]).replace('https://monnit.co.kr', '');
      if (t === m[2]) return line;
      rd++; return m[1] + t + m[3];
    }).join('\n');
    if (s !== o) fs.writeFileSync(RD, s);
  } catch (e) {}
  console.log('[build] 대표 주소 슬래시 정리: HTML ' + changed + '/' + files + '개 · sitemap 갱신 · 리다이렉트 목적지 ' + rd + '개');
}

/* ---------- rss.xml (2026-12-22) ----------
   프로모션·고객 사례·블로그 등 새 소식을 RSS 2.0 으로 냅니다(네이버 서치어드바이저 RSS 제출·피드 리더·AI 크롤러용).
   목록은 방금 만든 sitemap.xml 에서 뽑으므로, 사이트맵에 없는 직링크 전용 랜딩(/bio·/factory·/insurance·/hvac·웨비나 등)은
   자동으로 빠집니다. 페이지에 noindex 가 있으면 한 번 더 걸러 냅니다.
   메인 빌드 → slashCanonical(사이트맵 주소 정리) 다음에 실행됩니다(맨 아래 .then 체인). */
function buildRss() {
  const ROOT = __dirname;
  const FEED = /^\/(promo\/[^/]+|promotions\/[^/]+|case\/[^/]+|stories|blog|whitepaper|newsletter)\/?$/;
  const x = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const unesc = s => String(s || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  let locs = [];
  try { locs = (fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').match(/<loc>[^<]+<\/loc>/g) || []).map(l => l.slice(5, -6)); } catch (e) { return; }
  const now = new Date().toUTCString();
  const items = [];
  locs.forEach(loc => {
    const p = loc.replace(SITE, '');
    if (!FEED.test(p)) return;
    const cands = [path.join(ROOT, p, 'index.html'), path.join(ROOT, p.replace(/\/$/, '') + '.html')];
    const f = cands.find(c => fs.existsSync(c)); if (!f) return;
    const h = fs.readFileSync(f, 'utf8');
    if (/<meta name="robots" content="[^"]*noindex/i.test(h)) return;
    const t = (h.match(/<title>([\s\S]*?)<\/title>/) || [])[1];
    const d = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1];
    if (!t) return;
    const cat = /^\/case\//.test(p) ? '고객 사례' : /^\/promo/.test(p) ? '프로모션' : '소식';
    items.push(`  <item>\n    <title>${x(unesc(t).trim())}</title>\n    <link>${x(loc)}</link>\n    <guid isPermaLink="true">${x(loc)}</guid>\n    <category>${cat}</category>\n    <description>${x(unesc(d || '').trim())}</description>\n    <pubDate>${now}</pubDate>\n  </item>\n`);
  });
  const rss = '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n'
    + '  <title>Monnit Korea — 무선 IoT 모니터링 소식</title>\n'
    + `  <link>${SITE}/</link>\n`
    + `  <atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>\n`
    + '  <description>모넷코리아(Monnit Korea)의 프로모션, 고객 사례, 블로그·백서 소식.</description>\n'
    + '  <language>ko-KR</language>\n'
    + `  <lastBuildDate>${now}</lastBuildDate>\n`
    + items.join('') + '</channel>\n</rss>\n';
  fs.writeFileSync(path.join(ROOT, 'rss.xml'), rss);
  /* robots.txt 에도 피드 위치를 적어 둡니다(사이트맵 줄 아래) */
  try {
    const RB = path.join(ROOT, 'robots.txt'); let r = fs.readFileSync(RB, 'utf8');
    if (!/rss\.xml/.test(r)) { r = r.replace(/(Sitemap: [^\n]*sitemap\.xml\n)/, '$1Sitemap: ' + SITE + '/rss.xml\n');   /* 구글·네이버 모두 RSS 2.0 을 사이트맵으로 받습니다 */ fs.writeFileSync(RB, r); }
  } catch (e) {}
  console.log('[build] rss.xml 생성 — 항목 ' + items.length + '개 (직링크 전용·noindex 제외)');
}
