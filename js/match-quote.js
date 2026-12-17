/* ==========================================================================
   모넷 바로견적 — /match/ (2026-12-16)
   고객이 건물 용도 · 현장 수 · 모니터링 항목 · 플랫폼 기간을 고르고 접수하면
   서버(server/functions/_quickquote.mjs)가 정가 기준으로 견적을 계산해 고객 이메일로 견적서를 보낸다.
   ▶ 이 화면에는 단가·금액이 없다. 단가는 _quickquote.mjs 의 QQ_PRICE 에만 있다.
   ▶ 항목 id 는 _quickquote.mjs 의 QQ_PRICE.items 와 같아야 한다.
   ========================================================================== */
(function () {
  'use strict';

  /* ── 모니터링 항목 ─────────────────────────────── */
  var ITEMS = [
    { id: 'leakRope',  name: '누수 감시 (로프형)',   desc: '배관·기계실 바닥을 따라 3M 감지 로프', icon: '💧' },
    { id: 'leakFloat', name: '누수 감시 (플로트형)', desc: '집수정·피트 수위 상승 감지',           icon: '🌊' },
    { id: 'voltage',   name: '정전 · 전압 감시',     desc: '분전반·설비 전원 차단 감지',            icon: '⚡' },
    { id: 'contact',   name: '화재 신호 · 설비 접점', desc: '소방 수신기·설비 경보 접점 연동',       icon: '🔥' },
    { id: 'temp',      name: '온도',                desc: '냉장·냉동·기계실 온도',                 icon: '🌡️' },
    { id: 'humid',     name: '온습도',              desc: '전산실·창고·보관실 온도와 습도',        icon: '💨' },
    { id: 'door',      name: '출입문 열림',          desc: '기계실·창고 출입 감지',                 icon: '🚪' },
    { id: 'motion',    name: '동작 감지',            desc: '무인 시간대 침입·움직임 감지',          icon: '👣' },
    { id: 'button',    name: '비상벨',              desc: '누르면 즉시 문자로 알림',               icon: '🔔' },
    { id: 'pressure',  name: '압력 (산업용)',        desc: '배관·소화설비 압력',                    icon: '🧭' }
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
  var S = { use: '', sites: 1, years: 1, install: 'yes', qty: {} };
  ITEMS.forEach(function (it) { S.qty[it.id] = 0; });

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ── 화면 전환 ───────────────────────────────────── */
  function show(builder) {
    $('intro').hidden = builder; $('builder').hidden = !builder; $('mbar').hidden = !builder;
    window.scrollTo(0, 0);
    try { history.replaceState(null, '', builder ? '#start' : location.pathname); } catch (e) {}
  }
  $('startBtn').addEventListener('click', function () { show(true); push('quick_quote_start'); });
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

  /* ── 모니터링 항목 ───────────────────────────────── */
  function drawItems() {
    $('itemList').innerHTML = ITEMS.map(function (it) {
      var q = S.qty[it.id];
      return '<div class="item' + (q ? ' on' : '') + '" data-id="' + it.id + '">' +
        '<button type="button" class="item-main" aria-pressed="' + (q > 0) + '">' +
          '<span class="item-ic" aria-hidden="true">' + it.icon + '</span>' +
          '<span class="item-tx"><b>' + esc(it.name) + '</b><small>' + esc(it.desc) + '</small></span>' +
        '</button>' +
        '<div class="step" role="group" aria-label="' + esc(it.name) + ' 수량">' +
          '<button type="button" class="st-m" aria-label="빼기">−</button>' +
          '<input type="number" min="0" max="999" inputmode="numeric" value="' + q + '" aria-label="수량">' +
          '<button type="button" class="st-p" aria-label="더하기">+</button>' +
        '</div></div>';
    }).join('');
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
      비교견적서: $('qCompare').checked ? '필요' : '불필요',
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
