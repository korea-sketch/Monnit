/* ==========================================================================
   모넷 바로견적 — /match/ (2026-12-16)
   고객이 건물 용도 · 현장 수 · 모니터링 항목 · 플랫폼 기간을 고르고 접수하면
   서버(server/functions/_quickquote.mjs)가 정가 기준으로 견적을 계산해 고객 이메일로 견적서를 보낸다.
   ▶ 이 화면에는 단가·금액이 없다. 단가는 _quickquote.mjs 의 QQ_PRICE 에만 있다.
   ▶ 항목 id 는 _quickquote.mjs 의 QQ_PRICE.items 와 같아야 한다.
   ========================================================================== */
(function () {
  'use strict';

  /* ── 센서 (2026-12-17) — 제품몰 카탈로그(js/store-data.js) 센서 39종 기준 + 기존 플로트형 ──
     id 는 server/functions/_quickquote.mjs 의 QQ_PRICE.items 와 같아야 한다.
     g = 「더 보기」에서 묶어 보여 줄 분류 (제품몰과 같은 7분류) */
  var GROUPS = [
    { id: 'level',  name: '누수 · 레벨' }, { id: 'power', name: '전원 · 전력' }, { id: 'env', name: '환경 (온도·습도·공기)' },
    { id: 'mech',   name: '기계 · 진동 · 고온' }, { id: 'gas', name: '가스 · 안전' }, { id: 'motion', name: '출입 · 보안' },
    { id: 'iface',  name: '설비 신호 · 계측기 연동' }
  ];
  var ITEMS = [
    /* 누수 · 레벨 */
    { id: 'leakRope',  g: 'level', name: '누수 감지 (로프형)',        desc: '배관·기계실 바닥을 따라 3M 감지 로프',     icon: '💧' },
    { id: 'leakProbe', g: 'level', name: '누수 감지 (프로브형)',      desc: '특정 지점 물 접촉 감지',                  icon: '💧' },
    { id: 'leakPuck',  g: 'level', name: '누수 감지 (퍽형 · 바닥형)',  desc: '바닥에 두는 원반형, 설치 간편',            icon: '💧' },
    { id: 'leakWire',  g: 'level', name: '누수 감지 (전선형)',        desc: '좁은 구간·장비 하부 감지',                icon: '💧' },
    { id: 'leakFloat', g: 'level', name: '수위 감지 (플로트형)',      desc: '집수정·피트 수위 상승 감지',              icon: '🌊' },
    { id: 'level',     g: 'level', name: '초음파 거리 · 수위',        desc: '탱크·집수정 수위, 적재 높이',             icon: '📏' },
    { id: 'pressure',  g: 'level', name: '압력계 (산업용)',           desc: '배관·소화설비·공압 압력',                 icon: '🧭' },
    { id: 'propane',   g: 'level', name: '프로판(LPG) 탱크 잔량',      desc: '가스 탱크 잔량 원격 확인',                icon: '🛢️' },
    /* 전원 · 전력 */
    { id: 'voltage',   g: 'power', name: '정전 · 전압 감지',          desc: 'AC/DC 전원 차단 감지 (500VAC·200VDC)',   icon: '⚡' },
    { id: 'current',   g: 'power', name: 'AC 전류계',                desc: 'CT로 설비 부하·가동 여부 감시',            icon: '🔌' },
    { id: 'cur3',      g: 'power', name: '3상 전류계',                desc: '3상 설비·분전반 전류 측정',               icon: '🔌' },
    { id: 'ac500m',    g: 'power', name: 'AC 전압계 (500VAC)',        desc: '전압 값 측정',                           icon: '⚡' },
    { id: 'dc200m',    g: 'power', name: 'DC 전압계 (200VDC)',        desc: '배터리·직류 전원 전압 측정',               icon: '🔋' },
    /* 환경 */
    { id: 'temp',      g: 'env',   name: '온도',                     desc: '냉장·냉동·기계실 온도',                   icon: '🌡️' },
    { id: 'humid',     g: 'env',   name: '온습도',                   desc: '전산실·창고·보관실 온도와 습도',          icon: '💨' },
    { id: 'dp',        g: 'env',   name: '차압',                     desc: '필터 막힘·클린룸·음압실 실압',            icon: '🎚️' },
    { id: 'airvel',    g: 'env',   name: '풍속',                     desc: '덕트·클린룸 기류 속도',                   icon: '🌬️' },
    { id: 'air',       g: 'env',   name: '공기질 (미세먼지)',         desc: 'PM1·PM2.5·PM10 측정',                    icon: '🌫️' },
    { id: 'lux',       g: 'env',   name: '조도 (Lux)',               desc: '조명 점등·밝기 확인',                     icon: '💡' },
    { id: 'par',       g: 'env',   name: '조도 (PAR · 광합성)',       desc: '스마트팜·온실 광량',                      icon: '🌱' },
    { id: 'soil',      g: 'env',   name: '토양 수분',                 desc: '골프장·조경·스마트팜 관수',               icon: '🌾' },
    /* 기계 · 진동 · 고온 */
    { id: 'vib',       g: 'mech',  name: '진동 (가속도·진동계)',       desc: '모터·펌프·팬 베어링 이상 감지',           icon: '📳' },
    { id: 'thermo',    g: 'mech',  name: '고온 (열전대)',             desc: '배관·보일러·부스바 고온 측정',            icon: '♨️' },
    { id: 'resist',    g: 'mech',  name: '저항 (RTD 등)',             desc: '저항형 온도·계측 신호',                   icon: '〰️' },
    /* 가스 · 안전 */
    { id: 'gas',       g: 'gas',   name: '일산화탄소 (CO)',           desc: '주차장·기계실·보일러실',                  icon: '⚠️' },
    { id: 'co2',       g: 'gas',   name: '이산화탄소 (CO₂)',          desc: '사무실·교실 환기, 온실',                  icon: '🌿' },
    { id: 'h2s',       g: 'gas',   name: '황화수소 (H₂S)',            desc: '하수·정화조·폐수 처리시설',               icon: '☣️' },
    /* 출입 · 보안 */
    { id: 'door',      g: 'motion', name: '출입문 열림 (개폐)',        desc: '기계실·창고·냉장고 문 열림',              icon: '🚪' },
    { id: 'motion',    g: 'motion', name: '동작 · 재실 감지',          desc: '무인 시간대 침입·움직임',                 icon: '👣' },
    { id: 'button',    g: 'motion', name: '비상벨 (버튼)',             desc: '누르면 즉시 문자로 알림',                 icon: '🔔' },
    { id: 'vehicle',   g: 'motion', name: '차량 감지',                desc: '주차면·출입구 차량 유무',                 icon: '🚗' },
    /* 설비 신호 · 계측기 연동 */
    { id: 'contact',   g: 'iface', name: '무전압 접점 (드라이컨택)',   desc: '화재 수신기·설비 경보 접점 연동',         icon: '🔥' },
    { id: 'contact5',  g: 'iface', name: '5채널 드라이컨택',           desc: '경보 접점 여러 개를 한 번에',             icon: '🔥' },
    { id: 'analog',    g: 'iface', name: '0–20mA (4–20mA) 입력',      desc: '기존 유선 계측기 신호를 무선으로',         icon: '🔗' },
    { id: 'v05',       g: 'iface', name: '0–5VDC 입력',               desc: '전압 출력 계측기 연동',                   icon: '🔗' },
    { id: 'v010',      g: 'iface', name: '0–10VDC 입력',              desc: '전압 출력 계측기 연동',                   icon: '🔗' },
    { id: 'bridge',    g: 'iface', name: '저항 브리지 (로드셀 등)',    desc: '하중·스트레인 계측',                      icon: '⚖️' },
    { id: 'pulse1',    g: 'iface', name: '펄스 카운터 (싱글)',         desc: '전력·수도·가스 계량기 펄스',              icon: '🔢' },
    { id: 'pulse2',    g: 'iface', name: '펄스 카운터 (듀얼)',         desc: '계량기 2개 동시 연동',                    icon: '🔢' }
  ];

  /* ── 관심 모니터링 → 추천 센서 ───────────────────────
     고른 모니터링에 맞는 센서만 먼저 보여 주고, 나머지는 「다른 센서 더 보기」로 분류별로 펼친다. */
  var APPS = [
    { id: 'leak',    name: '누수 · 침수',          items: ['leakRope', 'leakProbe', 'leakPuck', 'leakWire', 'leakFloat'] },
    { id: 'power',   name: '정전 · 전원',          items: ['voltage', 'current', 'dc200m'] },
    { id: 'fire',    name: '화재 · 경보 신호',      items: ['contact', 'contact5', 'thermo', 'button'] },
    { id: 'temp',    name: '온도 · 습도',          items: ['temp', 'humid', 'thermo'] },
    { id: 'cold',    name: '냉장 · 냉동 · 콜드체인', items: ['temp', 'humid', 'door'] },
    { id: 'hvac',    name: 'HVAC · 클린룸',        items: ['dp', 'airvel', 'temp', 'humid', 'air'] },
    { id: 'pdm',     name: '설비 예지보전',         items: ['vib', 'current', 'cur3', 'thermo', 'pressure'] },
    { id: 'energy',  name: '에너지 · 전력 사용량',   items: ['cur3', 'current', 'ac500m', 'pulse1', 'pulse2'] },
    { id: 'air',     name: '공기질 · 유해가스',     items: ['air', 'co2', 'gas', 'h2s'] },
    { id: 'secure',  name: '출입 · 보안 · 비상',    items: ['door', 'motion', 'button', 'vehicle'] },
    { id: 'tank',    name: '배관 · 탱크 · 수위',     items: ['pressure', 'level', 'leakFloat', 'propane'] },
    { id: 'legacy',  name: '기존 설비 · 계측기 연동', items: ['contact', 'contact5', 'analog', 'v05', 'v010', 'bridge', 'pulse1'] },
    { id: 'farm',    name: '스마트팜 · 조경',       items: ['soil', 'par', 'lux', 'co2', 'temp'] }
  ];

  /* ── 건물 용도와 추천 구성 (현장 1곳 기준 수량) ───────────── */
  var USES = [
    { id: 'office',    name: '오피스 · 빌딩',       preset: { leakRope: 4, voltage: 1, contact: 1, humid: 1 } },
    { id: 'factory',   name: '공장 · 물류센터',     preset: { leakRope: 2, voltage: 2, contact: 2, temp: 2, door: 1 } },
    { id: 'dc',        name: '데이터센터 · 전산실', preset: { leakRope: 3, humid: 4, voltage: 1, door: 1 } },
    { id: 'hospital',  name: '병원 · 연구소',       preset: { temp: 4, humid: 2, leakRope: 2, voltage: 1 } },
    { id: 'retail',    name: '상가 · 매장 · 외식',   preset: { temp: 3, leakFloat: 1, voltage: 1, contact: 1 } },
    { id: 'apartment', name: '아파트 · 주거시설',   preset: { leakFloat: 2, leakRope: 2, voltage: 1, contact: 1, button: 1 } },
    { id: 'public',    name: '학교 · 공공시설',     preset: { leakRope: 2, contact: 1, voltage: 1, button: 2 } },
    { id: 'church',    name: '교회 · 종교시설',     preset: { leakFloat: 1, contact: 1, voltage: 1, motion: 1 } },
    { id: 'etc',       name: '기타',               preset: {} }
  ];
  var SITES = [1, 2, 3, 4, 5];
  var YEARS = [1, 3, 5];

  /* ── 상태 ─────────────────────────────────────────── */
  var S = { use: '', sites: 1, years: 1, install: 'yes', qty: {}, apps: {}, showAll: false };
  ITEMS.forEach(function (it) { S.qty[it.id] = 0; });

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ── 화면 전환 ───────────────────────────────────── */
  function show(builder) {
    $('intro').hidden = builder; $('builder').hidden = !builder; $('mbar').hidden = !builder;
    window.scrollTo(0, 0);
    try { history.replaceState(null, '', builder ? '#start' : location.pathname); } catch (e) {}
  }
  $('startBtn').addEventListener('click', function () { show(true); push('quick_quote_start'); trk('match_start'); });
  $('backBtn').addEventListener('click', function () { show(false); });
  if (location.hash === '#start') show(true);

  /* ── 선택 버튼 묶음 ───────────────────────────────── */
  function opts(box, list, key, labelFn, onPick) {
    box.innerHTML = list.map(function (v) {
      var val = typeof v === 'object' ? v.id : v;
      return '<button type="button" class="opt" data-v="' + esc(val) + '" aria-pressed="' + (String(S[key]) === String(val)) + '">' + labelFn(v) + '</button>';
    }).join('');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.opt'); if (!b) return;
      var v = b.dataset.v; S[key] = /^\d+$/.test(v) ? +v : v;
      box.querySelectorAll('.opt').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (onPick) onPick(v);
      render();
    });
  }
  opts($('optUse'), USES, 'use', function (u) { return esc(u.name); }, applyPreset);
  opts($('optSites'), SITES, 'sites', function (n) { return n === 5 ? '5곳 이상' : n + '곳'; }, applyPresetIfUntouched);
  opts($('optYears'), YEARS, 'years', function (n) { return n + '년'; });
  opts($('optInstall'), [{ id: 'yes', name: '모넷 설치 요청' }, { id: 'self', name: '직접 설치' }], 'install', function (o) { return o.name; });

  /* 용도를 고르면 추천 구성(현장 수만큼 곱한 수량)을 채운다. 고객이 손댄 뒤에는 현장 수를 바꿔도 덮어쓰지 않는다 */
  var touched = false;
  function applyPreset() {
    var u = USES.filter(function (x) { return x.id === S.use; })[0]; if (!u) return;
    ITEMS.forEach(function (it) { S.qty[it.id] = (u.preset[it.id] || 0) * S.sites; });
    touched = false;
    $('recoBox').hidden = !Object.keys(u.preset).length;
    $('recoUse').textContent = u.name;
    drawItems();
  }
  function applyPresetIfUntouched() { if (S.use && !touched) applyPreset(); }

  /* ── 관심 모니터링 (여러 개 선택) ─────────────────────── */
  $('optApps').innerHTML = APPS.map(function (a) {
    return '<button type="button" class="opt" data-v="' + a.id + '" aria-pressed="false">' + esc(a.name) + '</button>';
  }).join('');
  $('optApps').addEventListener('click', function (e) {
    var b = e.target.closest('.opt'); if (!b) return;
    var on = !S.apps[b.dataset.v];
    if (on) S.apps[b.dataset.v] = 1; else delete S.apps[b.dataset.v];
    b.setAttribute('aria-pressed', String(on));
    push('quick_quote_app', { app: b.dataset.v, on: on });
    drawItems();
  });
  $('moreBtn').addEventListener('click', function () { S.showAll = !S.showAll; drawItems(); });

  /* 추천 센서 = 고른 모니터링의 센서 + 건물 용도 추천 구성 */
  function recoSet() {
    var r = {};
    APPS.forEach(function (a) { if (S.apps[a.id]) a.items.forEach(function (id) { r[id] = 1; }); });
    var u = USES.filter(function (x) { return x.id === S.use; })[0];
    if (u) Object.keys(u.preset).forEach(function (id) { r[id] = 1; });
    return r;
  }

  /* ── 모니터링 항목 ───────────────────────────────── */
  function rowHtml(it, reco, hasReco) {
    var q = S.qty[it.id];
    return '<div class="item' + (q ? ' on' : '') + '" data-id="' + it.id + '">' +
      '<button type="button" class="item-main" aria-pressed="' + (q > 0) + '">' +
        '<span class="item-ic" aria-hidden="true">' + it.icon + '</span>' +
        '<span class="item-tx"><b>' + esc(it.name) + (hasReco && reco[it.id] ? '<span class="tag-reco">추천</span>' : '') + '</b><small>' + esc(it.desc) + '</small></span>' +
      '</button>' +
      '<div class="step" role="group" aria-label="' + esc(it.name) + ' 수량">' +
        '<button type="button" class="st-m" aria-label="빼기">−</button>' +
        '<input type="number" min="0" max="999" inputmode="numeric" value="' + q + '" aria-label="수량">' +
        '<button type="button" class="st-p" aria-label="더하기">+</button>' +
      '</div></div>';
  }
  function drawItems() {
    var reco = recoSet(), hasReco = Object.keys(reco).length > 0;
    /* 먼저 보이는 센서: 추천 + 이미 수량을 넣은 것 */
    var first = ITEMS.filter(function (it) { return reco[it.id] || S.qty[it.id] > 0; });
    var rest = ITEMS.filter(function (it) { return first.indexOf(it) < 0; });
    var html = first.map(function (it) { return rowHtml(it, reco, hasReco); }).join('');
    if (!first.length && !S.showAll) html = '<p class="items-empty">위에서 관심 있는 모니터링이나 건물 용도를 고르면 맞는 센서가 여기에 나옵니다.</p>';
    /* 「더 보기」 — 나머지를 분류별로 */
    if (S.showAll) html += GROUPS.map(function (g) {
      var rows = rest.filter(function (it) { return it.g === g.id; });
      return rows.length ? '<p class="items-group">' + esc(g.name) + '</p>' + rows.map(function (it) { return rowHtml(it, reco, hasReco); }).join('') : '';
    }).join('');
    $('itemList').innerHTML = html;
    var mb = $('moreBtn');
    mb.hidden = rest.length === 0;
    mb.textContent = S.showAll ? '다른 센서 접기 ▴' : (first.length ? '다른 센서 더 보기 (' + rest.length + '종) ▾' : '전체 센서 보기 (' + rest.length + '종) ▾');
  }
  $('itemList').addEventListener('click', function (e) {
    var row = e.target.closest('.item'); if (!row) return;
    var id = row.dataset.id, q = S.qty[id];
    if (e.target.closest('.st-m')) q = Math.max(0, q - 1);
    else if (e.target.closest('.st-p')) q = Math.min(999, q + 1);
    else if (e.target.closest('.item-main')) q = q ? 0 : 1;
    else return;
    setQty(row, id, q);
  });
  $('itemList').addEventListener('input', function (e) {
    if (e.target.tagName !== 'INPUT') return;
    var row = e.target.closest('.item');
    setQty(row, row.dataset.id, Math.max(0, Math.min(999, parseInt(e.target.value, 10) || 0)), true);
  });
  function setQty(row, id, q, typing) {
    S.qty[id] = q; touched = true;
    row.classList.toggle('on', q > 0);
    row.querySelector('.item-main').setAttribute('aria-pressed', String(q > 0));
    if (!typing) row.querySelector('input').value = q;
    render();
  }

  /* ── 요약 (금액 없음) ─────────────────────────────── */
  function counts() {
    var n = 0; ITEMS.forEach(function (it) { n += S.qty[it.id]; });
    return { sensors: n, gws: n ? Math.max(S.sites, Math.ceil(n / 250)) : 0 };
  }
  function render() {
    var c = counts();
    var u = USES.filter(function (x) { return x.id === S.use; })[0];
    var picked = ITEMS.filter(function (it) { return S.qty[it.id] > 0; });
    $('sumCount').textContent = c.sensors;
    $('mbarCount').textContent = c.sensors;
    var rows = [
      ['용도', u ? u.name : '-'],
      ['현장', S.sites === 5 ? '5곳 이상' : S.sites + '곳'],
      ['센서', c.sensors ? c.sensors + '개' : '-'],
      ['게이트웨이', c.gws ? c.gws + '대' : '-'],
      ['플랫폼', 'iMonnit Scube ' + S.years + '년'],
      ['설치', S.install === 'yes' ? '모넷 설치 요청' : '직접 설치']
    ];
    $('sumRows').innerHTML = rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') +
      (picked.length ? '<div class="sum-items">' + picked.map(function (it) { return '<span>' + esc(it.name) + ' ' + S.qty[it.id] + '</span>'; }).join('') + '</div>' : '');
  }

  /* ── 이메일 도메인 ───────────────────────────────── */
  $('qMailPick').addEventListener('change', function () {
    var d = $('qMailDomain'); d.value = this.value; d.readOnly = !!this.value;
  });

  /* ── 접수 → 서버가 견적서를 메일로 보낸다 ─────────────── */
  function push(ev, extra) { try { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: ev }, extra || {})); } catch (e) {} }
  /* 고객 여정(/ops/journey)은 match_ 로 시작하는 이벤트를 주요 행동으로 센다 (2026-12-17) */
  function trk(n, p) { try { window.MonnitTrack && window.MonnitTrack.event(n, p || {}); } catch (e) {} }

  $('sendBtn').addEventListener('click', async function () {
    var btn = this, c = counts();
    var company = $('qCompany').value.trim(), name = $('qName').value.trim(), phone = $('qPhone').value.trim();
    var email = $('qMailId').value.trim() + '@' + $('qMailDomain').value.trim();
    var need = [];
    if (!company) need.push(['qCompany', '회사(현장)명']);
    if (!name) need.push(['qName', '담당자명']);
    if (!/^[0-9+\-\s()]{8,}$/.test(phone)) need.push(['qPhone', '연락처']);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) need.push(['qMailId', '이메일']);
    if (!S.use) need.push(['optUse', '건물 용도']);
    if (!c.sensors) need.push(['itemList', '모니터링 항목']);
    if (!$('qAgree').checked) need.push(['qAgree', '개인정보 수집·이용 동의']);
    if (need.length) {
      alert(need.map(function (n) { return n[1]; }).join(', ') + ' 을(를) 확인해 주세요.');
      var el = $(need[0][0]); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (el.focus) setTimeout(function () { el.focus({ preventScroll: true }); }, 300); }
      return;
    }
    var u = USES.filter(function (x) { return x.id === S.use; })[0];
    var qty = {}; ITEMS.forEach(function (it) { if (S.qty[it.id]) qty[it.id] = S.qty[it.id]; });
    var budget = $('qBudget').value.trim();
    var payload = {
      구분: '바로견적', 회사명: company, 담당자명: name, 전화번호: phone, 이메일: email,
      건물용도: u.name, 현장수: S.sites === 5 ? '5곳 이상' : S.sites + '곳',
      모니터링구성: ITEMS.filter(function (it) { return S.qty[it.id] > 0; }).map(function (it) { return it.name + ' ' + S.qty[it.id] + '개'; }).join(' / '),
      게이트웨이: c.gws + '대',
      플랫폼: 'iMonnit Scube ' + S.years + '년',
      설치: S.install === 'yes' ? '모넷 설치 요청 (설치비 별도)' : '직접 설치',
      희망예산: budget,
      추가할인상담: $('qDiscount').checked ? '요청' : '',
      /* 서버가 견적을 계산하는 데 쓰는 값 */
      견적데이터: JSON.stringify({ use: S.use, sites: S.sites, years: S.years, install: S.install, qty: qty })
    };
    btn.disabled = true; btn.textContent = '견적서 보내는 중…';
    var ok = false;
    try {
      if (window.MonnitLead) {
        var p = window.MonnitLead.build('contact', 'quick_quote', '바로견적 — ' + company + ' / ' + u.name + ' / 센서 ' + c.sensors + '개', payload);
        ok = await window.MonnitLead.submit(p);
        if (ok) window.MonnitLead.track('contact', { page: 'quick_quote', interest: '바로견적' });
      }
    } catch (e) { ok = false; }
    if (!ok) {
      /* 접수 서버가 응답하지 않으면 메일 앱으로 이어서 보낸다 — 접수를 잃지 않게 */
      var body = Object.keys(payload).filter(function (k) { return k !== '견적데이터'; }).map(function (k) { return k + ': ' + payload[k]; }).join('\n');
      location.href = 'mailto:korea' + '@' + 'monnit.com?subject=' + encodeURIComponent('[모넷 바로견적] ' + company) + '&body=' + encodeURIComponent(body);
    }
    push('quick_quote_submit', { sensors: c.sensors, sites: S.sites });
    trk('match_quote', { n: c.sensors });
    $('sum').hidden = true; $('done').hidden = false; $('mbar').hidden = true;
    $('doneMail').textContent = email;
    $('done').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('mbarGo').addEventListener('click', function () { $('sum').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  /* 오른쪽 요약이 화면에 보이면 아래 막대는 숨긴다 */
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    es.forEach(function (e) { document.body.classList.toggle('sum-visible', e.isIntersecting); });
  }).observe($('sum'));

  drawItems();
  render();
})();
