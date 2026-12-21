/*
 * gogo?gogo! — 메이커 · 👕 아바타 작업실 (v304, 2026-12-10)
 *  - #avstudio : 메이커·관리자만. 레고식 새 아바타(8방향) 부품 위치를 맞추고 저장.
 *    (원래 gogo-work 아바타작업/위치맞추기도구/index.html 을 사이트 안으로 옮긴 것 · 그리는 순서·값 형식 같음)
 *  - 그림: avatar/lego/parts.json (부품 base64 PNG · base 20261206-2) · 처음 값: avatar/lego/moves_seed.json (선생님이 맞춘 38개)
 *  - 저장: Supabase avatar_studio (메이커 1명당 작업본 1개) · 반영: avatar_applied (관리자만, 기록이 쌓임 · 맨 마지막 = 확정본)
 *    → supabase/maker_avatar_v304.sql
 *  - 값 하나 = [dx, dy, 크기, 뒤집기]. 키: legs_v · upper_v · face_v · hair_<id>_v(+얼굴) · top_<id>_v(+흰 티) · bottom_<id>_v(+청바지)
 *  - 아직 사이트 아바타(GoAvatar)는 바꾸지 않음. 확정본을 실제 아바타에 쓰는 일은 다음 단계.
 */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const Hub = window.GameHub;
  const VER = 304;
  const ORDER = ['front', 'front_right', 'right', 'back_right', 'back', 'back_left', 'left', 'front_left'];
  const NM = { front: '앞', front_right: '앞오른', right: '오른', back_right: '뒤오른', back: '뒤', back_left: '뒤왼', left: '왼', front_left: '앞왼' };
  const AR = { front: '↓', front_right: '↘', right: '→', back_right: '↗', back: '↑', back_left: '↖', left: '←', front_left: '↙' };
  const PARTS = [['legs', '청바지'], ['upper', '흰 티(몸)'], ['face', '얼굴'], ['hair', '헤어'], ['top', '상의 옷'], ['bottom', '하의 옷']];
  const W = 80, H = 140, Z = [0, 0, 1, 0];
  let P = null, SEED = null;   // 한 번 받은 그림은 다시 받지 않음
  const loadParts = () => (P ? Promise.resolve(P) : fetch('avatar/lego/parts.json?v=' + VER).then(r => { if (!r.ok) throw new Error('그림을 불러오지 못했어요'); return r.json(); }).then(j => (P = j)));
  const loadSeed = () => (SEED ? Promise.resolve(SEED) : fetch('avatar/lego/moves_seed.json?v=' + VER).then(r => r.json()).catch(() => ({})).then(j => (SEED = j)));
  const clean = m => { const o = {}; Object.keys(m).sort().forEach(k => { const v = m[k]; if (v && String(v) !== String(Z)) o[k] = [v[0] | 0, v[1] | 0, Math.round((+v[2] || 1) * 100) / 100, v[3] ? 1 : 0]; }); return o; };
  const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));
  const when = t => (t ? String(new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : '-');

  function gate(root, msg) {
    root.innerHTML = `<div class="panel gate"><h2>${msg}</h2><p>메이커는 선생님(관리자)이 회원 관리에서 지정해 줘요.</p>
      <div class="row" style="justify-content:center">${Hub.user ? '<a class="btn" href="#home">홈으로</a>' : '<button class="btn btn-primary" type="button" data-auth="login">로그인</button>'}</div></div>`;
    return () => {};
  }

  /* ---------- #maker 메이커 메뉴 (메이커·관리자) ---------- */
  function renderMaker(root) {
    if (!Hub.isMaker()) return gate(root, '메이커만 들어올 수 있어요');
    root.innerHTML = `
      <div class="maker">
        <div class="page-head"><h1>🛠 메이커</h1><p>메이커는 게임 속 세상을 같이 만드는 사람이에요. 작업을 저장해 두면 선생님(관리자)이 보고 사이트에 반영해요.</p></div>
        <div class="maker-cards">
          <div class="panel maker-card">
            <div class="mk-ic">👕</div>
            <h2>아바타 작업실</h2>
            <p>새 레고식 아바타(8방향)의 청바지·흰 티·얼굴·헤어 12종·상의 10종·하의 10종 위치와 크기를 맞춰요.</p>
            <ol class="mk-steps"><li>부품 고르기</li><li>칸 안에서 끌거나 방향키로 1칸씩 옮기기</li><li>💾 저장 (내 작업본 · 언제든 이어서)</li><li>선생님이 보고 반영</li></ol>
            <div class="row"><a class="btn btn-sun" href="#avstudio">아바타 작업실 열기</a></div>
          </div>
          ${Hub.isAdmin() ? `<div class="panel maker-card">
            <div class="mk-ic">🗺</div>
            <h2>Skillcom RPG 맵 관리 <small>(관리자)</small></h2>
            <p>예전에 메이커에서 받은 지도와 게임 속 공식 맵을 보고 고쳐요. 지도 그리기는 메이커 메뉴에서 뺐어요.</p>
            <div class="row"><a class="btn" href="#mapadmin">맵 관리 열기</a></div>
          </div>` : ''}
        </div>
      </div>`;
    return () => {};
  }

  /* ---------- #avstudio 아바타 작업실 ---------- */
  function render(root, ui) {
    if (!Hub.isMaker()) return gate(root, '메이커만 쓸 수 있어요');
    let alive = true, hid = 'h_short', tid = 't_basic', bid = 'b_basic', sex = 'm', part = 'legs', sel = 'front';
    let moves = {}, saved = {}, hist = [], busy = false, list = [];
    const admin = Hub.isAdmin();
    root.innerHTML = `
      <div class="avs">
        <div class="page-head"><h1>👕 아바타 작업실</h1><p>부품을 고르고 칸 안에서 끌거나 방향키로 1칸씩 옮긴 뒤 <b>저장</b>을 눌러요. 순서: 기본(청바지·흰 티·얼굴) → 헤어 → 상의 → 하의. <a href="#maker">← 메이커</a></p></div>
        <div class="panel avs-tools">
          <div class="avs-grp" id="avsHair"><b>헤어</b></div>
          <div class="avs-grp" id="avsTop"><b>상의</b></div>
          <div class="avs-grp" id="avsBot"><b>하의</b></div>
          <div class="avs-grp" id="avsSex"><b>얼굴</b></div>
          <div class="avs-grp" id="avsPart"><b>옮길 부품</b></div>
          <div class="avs-grp">
            <button type="button" class="btn btn-sm" data-a="smaller">작게 −</button>
            <button type="button" class="btn btn-sm" data-a="bigger">크게 +</button>
            <button type="button" class="btn btn-sm" data-a="flip">좌우 뒤집기</button>
            <button type="button" class="btn btn-sm" data-a="undo">한 단계 되돌리기</button>
            <button type="button" class="btn btn-sm" data-a="reset">이 방향 처음대로</button>
            <button type="button" class="btn btn-sm btn-primary avs-save" data-a="save">💾 저장</button>
          </div>
        </div>
        <div class="panel avs-info" aria-live="polite">
          <span>고른 방향 <b id="avsDir">앞</b></span><span>부품 <b id="avsPartNm">청바지</b></span>
          <span>옮긴 칸 <b class="num" id="avsVal">0, 0</b></span><span>크기 <b class="num" id="avsScale">100%</b></span><span>뒤집기 <b id="avsFlip">아니오</b></span>
          <span class="avs-arrows"><button type="button" class="btn btn-sm" data-k="ArrowLeft" aria-label="왼쪽">←</button><button type="button" class="btn btn-sm" data-k="ArrowUp" aria-label="위">↑</button><button type="button" class="btn btn-sm" data-k="ArrowDown" aria-label="아래">↓</button><button type="button" class="btn btn-sm" data-k="ArrowRight" aria-label="오른쪽">→</button></span>
          <b id="avsStatus" class="avs-st wait">불러오는 중…</b>
        </div>
        <div class="avs-grid" id="avsGrid"></div>
        <ul class="avs-help">
          <li>왼쪽 3방향(뒤왼·왼·앞왼)은 오른쪽 3방향을 뒤집은 그림이라, 한쪽을 옮기면 다른 쪽도 좌우 대칭으로 같이 움직여요.</li>
          <li><b>얼굴</b>을 옮기면 헤어가, <b>흰 티(몸)</b>을 옮기면 상의 옷이, <b>청바지</b>를 옮기면 하의 옷이 같이 따라가요. 헤어·상의 옷·하의 옷은 고른 것 하나에만 적용돼요.</li>
          <li>'얼굴: 남자/여자'는 보기만 바꿔요(위치값은 남녀 같이 씀). 크게·작게는 5%씩. 키보드: 방향키 1칸 · + − 크기 · F 뒤집기.</li>
          <li>저장하면 <b>내 작업본</b>에만 들어가요. 실제 사이트 아바타는 선생님이 <b>반영</b>한 뒤에 바뀌어요.</li>
        </ul>
        ${admin ? `<div class="panel avs-apply"><h2>✅ 반영 (관리자)</h2><p class="small" id="avsCur">지금 확정본: 불러오는 중…</p><div id="avsList"><p class="empty">불러오는 중…</p></div></div>` : ''}
      </div>`;
    const st = (t, c) => { const s = $('#avsStatus', root); if (s) { s.textContent = t; s.className = 'avs-st ' + c; } };
    const key = (p, v) => (p === 'hair' ? `hair_${hid}_${v}` : p === 'top' ? `top_${tid}_${v}` : p === 'bottom' ? `bottom_${bid}_${v}` : `${p}_${v}`);
    const get = k => moves[k] || Z;
    const imgs = {};
    function img(e) {
      if (!e) return null;
      const k = e[0].length + ':' + e[0].slice(-40) + e[1] + ',' + e[2];
      if (!imgs[k]) { const i = new Image(); i.onload = () => alive && drawAll(); i.src = 'data:image/png;base64,' + e[0]; imgs[k] = i; }
      return [imgs[k], e[1], e[2]];
    }
    function off(p, n) {
      const b = P.body[n], s = b.fl ? -1 : 1, v = b.v, m = get(key(p, v));
      let x = s * m[0], y = m[1];
      const add = p === 'hair' ? `face_${v}` : p === 'top' ? `upper_${v}` : p === 'bottom' ? `legs_${v}` : null;
      if (add) { const f = get(add); x += s * f[0]; y += f[1]; }
      return [x, y, m[2], m[3]];
    }
    function ctr(e) { const r = img(e); return r && r[0].complete && r[0].naturalWidth ? [r[1] + r[0].naturalWidth / 2, r[2] + r[0].naturalHeight / 2] : [40, 70]; }
    function put(g, e, o, c) {
      const r = img(e); if (!r || !r[0].complete || !r[0].naturalWidth) return;
      const sc = o[2] || 1, fl = o[3] ? -1 : 1; c = c || ctr(e);
      g.save(); g.imageSmoothingEnabled = sc !== 1; g.translate(c[0] + o[0], c[1] + o[1]); g.scale(fl * sc, sc); g.translate(-c[0], -c[1]); g.drawImage(r[0], r[1], r[2]); g.restore();
    }
    // 그리는 순서(12/7 선생님): 하의 → 긴 머리 뒷부분 → 얼굴 → 옷 → 헤어 → 얼굴 덧칠(옷 자리는 빼고)
    function draw(n) {
      const c = $(`canvas[data-n="${n}"]`, root); if (!c || !P) return;
      const g = c.getContext('2d'); g.clearRect(0, 0, W, H);
      const b = P.body[n], x = P.hair[hid][n], fo = off('face', n), ho = off('hair', n), hc = ctr(x.hair), fc = ctr(b.face);
      const face = sex === 'f' && P.face_f ? P.face_f[n] : b.face;
      if (bid === 'b_basic' || !P.bottoms[bid][n]) put(g, b.legs, off('legs', n)); else { const be = P.bottoms[bid][n]; put(g, be, off('bottom', n), ctr(be)); }
      put(g, x.back, ho, hc); put(g, face, fo, fc);
      const T = document.createElement('canvas'); T.width = W; T.height = H; const tg = T.getContext('2d');
      if (tid === 't_basic' || !P.tops[tid][n]) put(tg, b.upper, off('upper', n)); else { const te = P.tops[tid][n]; put(tg, te, off('top', n), ctr(te)); }
      g.drawImage(T, 0, 0); put(g, x.hair, ho, hc);
      if (x.over) { const O = document.createElement('canvas'); O.width = W; O.height = H; const og = O.getContext('2d'); put(og, x.over, fo, fc); og.globalCompositeOperation = 'destination-out'; og.drawImage(T, 0, 0); g.drawImage(O, 0, 0); }
    }
    function drawAll() { if (!alive || !P) return; ORDER.forEach(draw); info(); }
    function info() {
      if (!P) return;
      $('#avsDir', root).textContent = NM[sel] + ' ' + AR[sel];
      $('#avsPartNm', root).textContent = PARTS.find(p => p[0] === part)[1];
      const m = get(key(part, P.body[sel].v));
      $('#avsVal', root).textContent = `${m[0] > 0 ? '+' : ''}${m[0]}, ${m[1] > 0 ? '+' : ''}${m[1]}`;
      $('#avsScale', root).textContent = Math.round(m[2] * 100) + '%';
      $('#avsFlip', root).textContent = m[3] ? '예' : '아니오';
      const dirty = !same(moves, saved);
      $('[data-a="save"]', root).disabled = !dirty || busy;
      $('[data-a="undo"]', root).disabled = !hist.length;
      if (!busy) st(dirty ? '저장하지 않은 변경이 있어요' : '저장됨', dirty ? 'wait' : 'ok');
    }
    const markSel = () => $$('.avs-cell', root).forEach(e => e.classList.toggle('sel', e.dataset.n === sel));
    function nudge(n, dx, dy) {
      const b = P.body[n], s = b.fl ? -1 : 1, k = key(part, b.v), m = get(k);
      hist.push([k, m.slice()]); moves[k] = [m[0] + s * dx, m[1] + dy, m[2], m[3]]; sel = n; markSel(); drawAll();
    }
    function tweak(fn) { const k = key(part, P.body[sel].v), m = get(k); hist.push([k, m.slice()]); moves[k] = fn(m.slice()); drawAll(); }
    const bigger = () => tweak(m => (m[2] = Math.round((m[2] + 0.05) * 100) / 100, m));
    const smaller = () => tweak(m => (m[2] = Math.max(0.5, Math.round((m[2] - 0.05) * 100) / 100), m));
    const flip = () => tweak(m => (m[3] = m[3] ? 0 : 1, m));
    function chipRow(id, label, items, cur, pick, dis) {
      const el = $(id, root);
      el.innerHTML = `<b>${label}</b>` + items.map(([k, t]) => `<button type="button" class="btn btn-sm avs-chip" data-v="${k}" aria-pressed="${k === cur}" ${dis && dis(k) ? 'disabled' : ''}>${ui.esc(t)}</button>`).join('');
      el.onclick = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) { pick(b.dataset.v); chips(); drawAll(); } };
    }
    function chips() {
      chipRow('#avsHair', '헤어', Object.keys(P.hair).map(k => [k, P.hair[k].name]), hid, v => { hid = v; part = 'hair'; });
      chipRow('#avsTop', '상의', Object.keys(P.tops || {}).map(k => [k, P.tops[k].name]), tid, v => { tid = v; if (v !== 't_basic') part = 'top'; else if (part === 'top') part = 'upper'; });
      chipRow('#avsBot', '하의', Object.keys(P.bottoms || {}).map(k => [k, P.bottoms[k].name]), bid, v => { bid = v; if (v !== 'b_basic') part = 'bottom'; else if (part === 'bottom') part = 'legs'; });
      chipRow('#avsSex', '얼굴', [['m', '남자'], ['f', '여자']], sex, v => { sex = v; });
      chipRow('#avsPart', '옮길 부품', PARTS, part, v => { part = v; }, k => (k === 'top' && tid === 't_basic') || (k === 'bottom' && bid === 'b_basic'));
    }
    function build() {
      $('#avsGrid', root).innerHTML = ORDER.map(n => `<div class="avs-cell" data-n="${n}"><canvas data-n="${n}" width="${W}" height="${H}" tabindex="0" aria-label="${NM[n]} 방향"></canvas><div class="avs-cap"><b>${NM[n]} ${AR[n]}</b><span>${P.body[n].fl ? '오른쪽 뒤집기' : '원본'}</span></div></div>`).join('');
      $$('.avs-cell canvas', root).forEach(c => {
        let s0 = null;
        c.addEventListener('pointerdown', e => { sel = c.dataset.n; markSel(); info(); try { c.setPointerCapture(e.pointerId); } catch (er) { /* v395 */ } const r = c.getBoundingClientRect(); s0 = { x: e.clientX, y: e.clientY, u: r.width / W, ax: 0, ay: 0 }; c.focus({ preventScroll: true }); });
        c.addEventListener('pointermove', e => { if (!s0) return; const tx = Math.round((e.clientX - s0.x) / s0.u), ty = Math.round((e.clientY - s0.y) / s0.u); if (tx !== s0.ax || ty !== s0.ay) { nudge(c.dataset.n, tx - s0.ax, ty - s0.ay); s0.ax = tx; s0.ay = ty; } });
        const end = () => { s0 = null; }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
        c.addEventListener('focus', () => { sel = c.dataset.n; markSel(); info(); });
      });
      markSel();
    }
    async function save() {
      busy = true; info(); st('저장 중…', 'wait');
      try { const m = clean(moves); await Hub.studioSave(P.base, m); saved = JSON.parse(JSON.stringify(m)); hist = []; busy = false; info(); ui.toast('💾 내 작업본에 저장했어요'); if (admin) loadList(); }
      catch (e) { busy = false; info(); st(e.message, 'bad'); }
    }
    const KD = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    function onKey(e) {
      if (!alive || !P || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === '+' || e.key === '=') { e.preventDefault(); bigger(); return; }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); smaller(); return; }
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); flip(); return; }
      if (!KD[e.key]) return; e.preventDefault(); nudge(sel, ...KD[e.key]);
    }
    document.addEventListener('keydown', onKey);
    function onUnload(e) { if (alive && P && !same(moves, saved)) { e.preventDefault(); e.returnValue = ''; } }
    window.addEventListener('beforeunload', onUnload);
    root.addEventListener('click', e => {
      if (!alive || !P) return;
      const k = e.target.closest('[data-k]'); if (k) { nudge(sel, ...KD[k.dataset.k]); return; }
      const a = e.target.closest('[data-a]'); if (!a || a.disabled) return;
      const act = a.dataset.a;
      if (act === 'bigger') bigger(); else if (act === 'smaller') smaller(); else if (act === 'flip') flip();
      else if (act === 'undo') { const h = hist.pop(); if (h) { moves[h[0]] = h[1]; drawAll(); } }
      else if (act === 'reset') { const kk = key(part, P.body[sel].v); hist.push([kk, get(kk).slice()]); moves[kk] = Z.slice(); drawAll(); }
      else if (act === 'save') save();
    });

    /* ---- 관리자: 메이커 작업본 보기 · 반영 ---- */
    async function loadList() {
      const box = $('#avsList', root), cur = $('#avsCur', root); if (!box) return;
      try {
        const [rows, ap] = await Promise.all([Hub.studioList(), Hub.avatarApplied()]); if (!alive) return;
        list = rows;
        const last = ap[0];
        cur.innerHTML = last ? `지금 확정본: <b>${ui.esc(last.from_nick || '?')}</b> 작업본 · ${when(last.applied_at)} 반영 · 값 ${Object.keys(last.moves || {}).length}개 (반영 ${ap.length >= 10 ? '10번 이상' : ap.length + '번'})` : '지금 확정본: 아직 없어요. 처음 반영하면 여기에 보여요.';
        box.innerHTML = rows.length ? `<table class="admin-tbl avs-tbl"><thead><tr><th>메이커</th><th>저장한 때</th><th class="n">값</th><th></th></tr></thead><tbody>${rows.map((r, i) => `<tr><td><b>${ui.esc((r.profiles && r.profiles.nickname) || '?')}</b>${r.owner === (Hub.user && Hub.user.id) ? ' <span class="cm-tag mk">나</span>' : ''}${r.base !== P.base ? ' <span class="cm-tag hid">옛 그림 기준</span>' : ''}</td><td>${when(r.updated_at)}</td><td class="n">${Object.keys(r.moves || {}).length}</td>
          <td class="avs-acts"><button type="button" class="btn btn-sm" data-look="${i}">화면에 불러와 보기</button><button type="button" class="btn btn-sm btn-primary" data-apply="${i}" ${r.base !== P.base ? 'disabled' : ''}>✅ 이 작업본 반영</button></td></tr>`).join('')}</tbody></table>`
          : '<p class="empty">아직 저장한 작업본이 없어요.</p>';
      } catch (e) { if (alive) box.innerHTML = `<p class="err">${ui.esc(e.message)}</p>`; }
    }
    if (admin) root.addEventListener('click', async e => {
      if (!alive || !P) return;
      const lk = e.target.closest('[data-look]');
      if (lk) {
        const r = list[+lk.dataset.look]; if (!r) return;
        if (!same(moves, saved) && !confirm('저장하지 않은 변경이 사라져요. 불러올까요?')) return;
        moves = JSON.parse(JSON.stringify(r.moves || {})); hist = []; drawAll();
        ui.toast(((r.profiles && r.profiles.nickname) || '') + ' 작업본을 화면에 불러왔어요 (저장하면 내 작업본이 돼요)');
        window.scrollTo({ top: 0, behavior: 'smooth' }); return;
      }
      const ap = e.target.closest('[data-apply]');
      if (ap) {
        const r = list[+ap.dataset.apply]; if (!r) return;
        if (ap.dataset.sure !== '1') { ap.dataset.sure = '1'; ap.textContent = '한 번 더 누르면 반영'; return; }
        ap.disabled = true;
        try { await Hub.studioApply(r); ui.toast('✅ 확정본으로 반영했어요'); loadList(); } catch (er) { ui.toast(er.message); ap.disabled = false; }
      }
    });

    /* ---- 시작: 그림 → 내 작업본(없으면 확정본, 그것도 없으면 선생님 처음 값) ---- */
    Promise.all([loadParts(), loadSeed()]).then(async () => {
      if (!alive) return;
      let start = null, from = '';
      try { const mine = await Hub.studioGet(); if (mine && mine.base === P.base) { start = mine.moves; saved = JSON.parse(JSON.stringify(mine.moves || {})); from = '내 작업본'; } }
      catch (e) { st(e.message, 'bad'); }
      if (!start) { try { const ap = await Hub.avatarApplied(); if (ap[0] && ap[0].base === P.base) { start = ap[0].moves; from = '확정본'; } } catch (e) { /* 없음 */ } }
      if (!start && SEED && SEED.base === P.base) { start = SEED.moves; from = '선생님 처음 값'; }
      if (!alive) return;
      moves = JSON.parse(JSON.stringify(start || {}));
      chips(); build(); drawAll();
      if (from && from !== '내 작업본') ui.toast(from + '(으)로 시작해요. 저장하면 내 작업본이 생겨요.');
      if (admin) loadList();
    }).catch(e => st(e.message, 'bad'));

    return () => { alive = false; document.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onUnload); };
  }

  window.GoAvStudio = { render, renderMaker };
})();
