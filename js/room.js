/*
 * gogo?gogo! — 내 방 (GoRoom, 주소 #room · 친구 방 #room/아이디, v88)
 *  - 싸이월드 미니룸처럼 비스듬히 내려다보는 방. 바닥을 누르면 아바타가 걸어가고, 가구를 누르면 그 앞으로 가서 동작
 *    (옷장 = 열고 옷 갈아입기 · 침대 = 눕기 · 의자 = 앉기 · 조명 = 켜기 · 창문 = 낮/밤 · 스피커·피아노 = 음악 …)
 *  - [방 꾸미기]: 아래 '내 가구'에서 골라 놓기 · 끌어서 옮기기 · 돌리기 · 보관 · 벽지/바닥/옷장 바꾸기 → [저장]
 *  - 방 아래: 오늘/전체 방문 수 · 방명록 · 이 사람의 게임별 기록 (하나의 프로필)
 *  - 가구 그림·목록 = js/furniture.js (GoFurn) · 저장 = GameHub.saveRoom (온라인: supabase/room_v88.sql)
 */
(function () {
  'use strict';
  const Hub = window.GameHub, AV = window.GoAvatar, F = window.GoFurn, SET = window.GoSettings;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const N = 10, WH = 150, VW = 560, VH = 440, OX = 280, OY = 178, S = 2;   // v154 방 10×10칸 (예전 8×8 · 놓아 둔 가구 자리는 그대로) · 벽 높이 · 화면(논리) 크기 · 바닥 위 꼭짓점
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let A = null, root = null, key = null, owner = null, room = null, draft = null, edit = false, raf = 0, cv = null, ctx = null, closetCleanup = null;
  let shell = null, shellKey = '', tab = 'furn', sel = null, carry = null, busy = false, stats = null,  visits = null, loadErr = null;
  const st = { on: {}, night: false, wdOpen: 0, wdTarget: 0, sparkle: 0, bubble: null, notes: 0 };
  /* v90 처음 내 방에 오면 보여 주는 안내 (이 기기에서 한 번 · 방 아래 '도움말'로 다시 보기) */
  const TUT = [
    ['🏠', '내 방에 온 걸 환영해요!', '여기는 나만의 방이에요. <b>바닥을 누르면</b> 아바타가 그곳으로 걸어가요.', '#rmCv', null],
    ['👕', '옷장 = 옷 갈아입기', '반짝이는 <b>옷장</b>을 누르면 아바타가 걸어가 문을 열어요. 옷을 골라 <b>이대로 입기</b>를 누르면 짠! 갈아입어요.', '#rmCv', 'wd'],
    ['🛏️', '가구를 눌러 보세요', '침대는 <b>눕기</b>, 의자·소파는 <b>앉기</b>, 조명·TV는 <b>켜기</b>, 창문은 <b>낮 ↔ 밤</b>, 스피커·피아노는 <b>음악</b>이 나와요.', '#rmCv', null],
    ['🛠️', '방 꾸미기', '<b>방 꾸미기</b>를 누르면 아래에 내 가구가 나와요. 골라서 놓고, <b>끌어서 옮기고</b>, 돌리고, 보관할 수 있어요. 다 했으면 <b>저장</b>!', '[data-rm="edit"]', null],
    ['🛒', '가구 상점', '게임에서 모은 포인트로 <b>가구 상점</b>에서 가구·벽지·바닥·옷장을 사요. (227종 · 8~80P)', '.room-btns [data-shopfurn]', null],
    ['💌', '프로필 · 음악 · 친구 방', '왼쪽 <b>프로필</b>에 자기소개를 쓰고 <b>저장</b>하세요. 상점에서 산 <b>게임 음악</b>을 방 음악으로 고를 수 있어요. 랭킹에서 친구 이름을 누르면 <b>친구 방</b>에 놀러 가요. 방 아래에는 내 <b>게임 기록</b>이 모여요.', '#rmSide', null]
  ];
  let tut = -1;
  const tutKey = () => 'gogo.roomTut.' + (Hub.user ? Hub.user.id : 'guest');
  function tutSeen() { try { return localStorage.getItem(tutKey()) === '1'; } catch (e) { return false; } }
  function tutDone() { try { localStorage.setItem(tutKey(), '1'); } catch (e) { /* noop */ } tut = -1; renderTut(); }
  function renderTut() {
    if (!root) return;
    $$('.rm-tut-hl', root).forEach(e => e.classList.remove('rm-tut-hl'));
    const box = $('#rmTut'); if (!box) return;
    if (tut < 0) { box.hidden = true; box.innerHTML = ''; return; }
    const [ic, t, d, sel] = TUT[tut], last = tut === TUT.length - 1;
    box.hidden = false;
    box.innerHTML = `<div class="rm-tut-card" role="dialog" aria-label="내 방 안내"><div class="rm-tut-ic" aria-hidden="true">${ic}</div><div class="rm-tut-tx"><small>${tut + 1} / ${TUT.length}</small><b>${t}</b><p>${d}</p></div>
      <div class="rm-tut-btn"><button class="link" type="button" data-tut="skip">건너뛰기</button>${tut ? '<button class="btn btn-sm" type="button" data-tut="prev">이전</button>' : ''}<button class="btn btn-sm btn-primary" type="button" data-tut="next">${last ? '시작하기!' : '다음 ▶'}</button></div>
      <div class="rm-tut-dots">${TUT.map((_, i) => `<i class="${i === tut ? 'on' : ''}"></i>`).join('')}</div></div>`;
    const hl = sel && $(sel, root); if (hl) hl.classList.add('rm-tut-hl');
  }
  const me = { i: 4.5, j: 5.5, path: [], act: null, actItem: null, face: 1, walkT: 0, after: null, idleT: 2 };   // 내가 움직이는 아바타 (내 방 = 주인, 친구 방 = 손님인 나)
  const host = { i: 4.5, j: 4.5, path: [], act: null, face: -1, walkT: 0, idleT: 1.5 };                            // v90 친구 방: 방 주인 아바타 (혼자 돌아다님)
  const visiting = () => !!(owner && !mine());
  const hasMe = () => !!(owner && Hub.user && !Hub.user.banned) && (mine() || !!Hub.user);

  const mine = () => !!(Hub.user && owner && Hub.user.id === owner.id);
  const R = () => (edit ? draft : room);
  const P = (i, j, z) => [OX + (i - j) * F.TW, OY + (i + j) * F.TH - (z || 0)];
  const size = (it, r) => (r ? [it.d, it.w] : [it.w, it.d]);
  const esc = s => A.esc(s);

  /* ---------- 칸 · 길 찾기 ---------- */
  function blocks(rm, skip) {   // 아바타가 못 지나가는 칸 (러그 빼고)
    const b = new Set();
    const put = (i0, j0, w, d) => { for (let i = i0; i < i0 + w; i++) for (let j = j0; j < j0 + d; j++) b.add(i + ',' + j); };
    rm.items.forEach((x, k) => { if (skip === k) return; const it = F.byId[x[0]]; if (!it || it.slot === 'rug') return; const [w, d] = size(it, x[3]); put(x[1], x[2], w, d); });
    if (skip !== 'wd') put(rm.wdAt[0], rm.wdAt[1], 1, 1);
    return b;
  }
  function path(from, to, rm) {
    const b = blocks(rm), sk = from[0] + ',' + from[1], goal = to[0] + ',' + to[1];
    if (b.has(goal)) return null;
    const prev = { [sk]: null }, q = [from];
    while (q.length) {
      const [i, j] = q.shift(); if (i + ',' + j === goal) break;
      // v154 대각선으로도 (양옆 칸이 둘 다 비어 있을 때만 · 가구 모서리를 스치지 않게)
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([di, dj]) => { const ni = i + di, nj = j + dj, k = ni + ',' + nj; if (ni < 0 || nj < 0 || ni >= N || nj >= N || b.has(k) || k in prev) return;
        if (di && dj && (b.has((i + di) + ',' + j) || b.has(i + ',' + (j + dj)))) return; prev[k] = i + ',' + j; q.push([ni, nj]); });
    }
    if (!(goal in prev)) return null;
    const out = []; let k = goal; while (k) { const [i, j] = k.split(',').map(Number); out.unshift([i + 0.5, j + 0.5]); k = prev[k]; }
    return smooth(out, b).slice(1);
  }
  // v154 길 다듬기: 곧게 갈 수 있으면 중간 칸을 건너뜀 (지그재그 대신 부드러운 직선)
  function clearLine(a, c, b) {
    const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) * 4);
    for (let s2 = 1; s2 < n; s2++) { const t = s2 / n, x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t;
      for (const [ox, oy] of [[0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]]) if (b.has(Math.floor(x + ox) + ',' + Math.floor(y + oy))) return false; }
    return true;
  }
  function smooth(pts, b) {
    if (pts.length < 3) return pts; const out = [pts[0]]; let a = 0;
    while (a < pts.length - 1) { let c = pts.length - 1; while (c > a + 1 && !clearLine(pts[a], pts[c], b)) c--; out.push(pts[c]); a = c; }
    return out;
  }
  const myTile = () => [Math.max(0, Math.min(N - 1, Math.floor(me.i))), Math.max(0, Math.min(N - 1, Math.floor(me.j)))];
  // 가구 앞(또는 옆)의 빈 칸 중 가장 가까운 곳
  function frontOf(rm, i0, j0, w, d, r) {
    const b = blocks(rm), cand = [];
    const front = r ? (j => [i0 + w, j]) : (i => [i, j0 + d]);
    for (let a = 0; a < (r ? d : w); a++) cand.push(r ? front(j0 + a) : front(i0 + a));
    for (let i = i0 - 1; i <= i0 + w; i++) for (let j = j0 - 1; j <= j0 + d; j++) if (i < i0 || j < j0 || i >= i0 + w || j >= j0 + d) cand.push([i, j]);
    const [mi, mj] = myTile();
    const ok = cand.filter(([i, j]) => i >= 0 && j >= 0 && i < N && j < N && !b.has(i + ',' + j));
    let best = null, bl = 1e9; ok.forEach(c => { const p = path([mi, mj], c, rm); const l = c[0] === mi && c[1] === mj ? 0 : p ? p.length : 1e9; if (l < bl) { bl = l; best = c; } });
    return best;
  }
  function walkTo(tile, after) {
    const p = tile && path(myTile(), tile, R());
    me.act = null; me.actItem = null;
    if (!p) { if (after && tile && tile[0] === myTile()[0] && tile[1] === myTile()[1]) after(); else bubble('갈 수 없어요'); return; }
    me.path = p; me.after = after || null; if (!p.length && after) { me.after = null; after(); }
  }
  function freeSpot() {   // 꾸미고 나서 아바타가 가구 속에 있으면 가까운 빈 칸으로
    const b = blocks(R()), [i, j] = myTile();
    if (!b.has(i + ',' + j)) return;
    for (let r = 1; r < N; r++) for (let a = -r; a <= r; a++) for (const [x, y] of [[i + a, j - r], [i + a, j + r], [i - r, j + a], [i + r, j + a]]) if (x >= 0 && y >= 0 && x < N && y < N && !b.has(x + ',' + y)) { me.i = x + 0.5; me.j = y + 0.5; return; }
  }

  /* ---------- 그리기 ---------- */
  function shellCanvas(rm) {
    const k = rm.wp + '|' + rm.fl + '|' + st.night + '|' + (F.texImg && F.texImg(rm.wp) ? 1 : 0) + (F.texImg && F.texImg(rm.fl) ? 1 : 0);   // v156 벽지·바닥 그림을 다 받으면 다시 그림
    if (shell && shellKey === k) return shell;
    shell = document.createElement('canvas'); shell.width = VW * S; shell.height = VH * S;
    const c = shell.getContext('2d'); c.scale(S, S); c.lineJoin = 'round';
    F.drawRoomShell(F.pen(c, OX, OY), N, WH, rm.wp, rm.fl, false);
    shellKey = k; return shell;
  }
  function hull(i, j, w, d, h) { return [P(i, j + d, 0), P(i + w, j + d, 0), P(i + w, j, 0), P(i + w, j, h), P(i, j, h), P(i, j + d, h)]; }
  function drawList(rm) {
    const L = [];
    rm.items.forEach((x, k) => { const it = F.byId[x[0]]; if (!it || it.slot === 'rug') return; const [w, d] = size(it, x[3]); L.push({ k, it, i: x[1], j: x[2], w, d, r: x[3] }); });
    const wd = F.byId[rm.wd]; L.push({ k: 'wd', it: wd, i: rm.wdAt[0], j: rm.wdAt[1], w: 1, d: 1, r: rm.wdAt[2] });
    const onFurn = () => me.act && me.actItem != null && rm.items[me.actItem];
    if (!edit && hasMe() && !onFurn()) L.push({ k: 'me', av: me, i: me.i - 0.3, j: me.j - 0.3, w: 0.6, d: 0.6 });
    if (!edit && visiting()) L.push({ k: 'host', av: host, i: host.i - 0.3, j: host.j - 0.3, w: 0.6, d: 0.6 });
    // 앞뒤 순서: 겹치지 않는 상자는 한쪽이 확실히 뒤 → 위상 정렬
    const behind = (a, b) => (a.i + a.w <= b.i + 0.001) || (a.j + a.d <= b.j + 0.001);
    const out = [], left = L.slice();
    while (left.length) {
      let pick = left.findIndex(a => !left.some(b => b !== a && behind(b, a) && !behind(a, b)));
      if (pick < 0) pick = left.reduce((m, a, n) => (a.i + a.j + (a.w + a.d) / 2 < left[m].i + left[m].j + (left[m].w + left[m].d) / 2 ? n : m), 0);
      out.push(left.splice(pick, 1)[0]);
    }
    return out;
  }
  // v92 앉는 자리 [가로 u, 깊이 v, 앉는 높이] (가구 좌표) · 침대 [매트리스 높이, 이불 색, 이불 가로 u0~u1]
  const SEAT = { f_chair: [0.35, 0.44, 18], f_sofa: [0.62, 0.6, 16], f_beanbag: [0.5, 0.55, 20], f_rocking: [0.35, 0.48, 22],
    f_sofa2: [0.6, 0.6, 16], f_armchair: [0.5, 0.6, 16], f_stool: [0.5, 0.5, 20], f_gamechair: [0.5, 0.55, 20], f_swing: [0.5, 0.58, 28], f_bench: [0.6, 0.55, 18] };
  const BED = { f_bed1: [16, '#4A8AE8', 0.05, 0.95], f_bed2: [17, '#FF9AC0', 0.06, 0.98], f_bunk: [13, '#7FE0C4', 0.05, 0.95], f_canopy: [17, '#FF9AC0', 0.06, 0.98], f_yo: [4, '#4A8AE8', 0.05, 0.95] };
  function nameTag(c, e, x, y) {
    if (!visiting()) return;
    const isHost = e === host;
    c.font = '10px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center';
    const t = isHost ? owner.nickname + ' (주인)' : '나', tw = c.measureText(t).width + 10;
    c.fillStyle = isHost ? 'rgba(29,35,64,.85)' : 'rgba(255,210,63,.95)'; c.fillRect(x - tw / 2, y - 10, tw, 13);
    c.fillStyle = isHost ? '#FFFFFF' : '#1D2340'; c.fillText(t, x, y); c.textAlign = 'left';
  }
  const myAv = () => (Hub.user ? Hub.user.avatar : AV.normalize({}));
  function drawAvatar(c, now, e) {
    e = e || me;
    const isHost = e === host, av = isHost ? owner.avatar : myAv();
    const [x, y] = P(e.i, e.j, 0);
    const moving = e.path.length > 0;
    // v220 걸음을 RPG 처럼: 흔들림이 출발 0.08초·멈춤 0.15초 동안 서서히 · 멈출 때 두 발 모으기 · 돌아설 때 0.1초 살짝 좁아졌다 펴짐 · 멈추는 동안은 옆모습 유지
    const dtW = Math.min(0.1, (now - (e._wt || now)) / 1000); e._wt = now;
    const walking = AV.step ? AV.step(e, e._d || 0, dtW, moving, 0.52) : moving; e._d = 0;
    if (!walking && !moving && e.view === 's') e.view = 'f';
    // 걷기: 다리와 팔을 번갈아 (RPG 와 같은 4단계)
    const frame = moving && !reduce ? [1, 0, 3, 0][Math.floor(e.walkT * 7) % 4] : 0;
    nameTag(c, e, x, y - 62);
    c.save();
    c.fillStyle = 'rgba(29,35,64,.2)'; c.beginPath(); c.ellipse(x + 2, y + 1, 12, 5, 0, 0, Math.PI * 2); c.fill();   // v94 가구 그림자와 같은 색 · 같은 방향
    const bob = 0;   // v154 서 있을 때 들썩임 대신 숨쉬기(AV.draw breathe)
    c.translate(x, y);
    { const tk = AV.turnK ? AV.turnK(e) : 1; if (e.face < 0 || tk < 1) c.scale((e.face < 0 ? -1 : 1) * tk, 1); }
    const view = e.view || 'f';   // v106 방향 (멈춰도 마지막 방향 유지)
    AV.draw(c, av, -18, -56 + (walking ? 0 : bob), 2, walking && !reduce ? { walk: AV.step ? e.wph : e.walkT * Math.PI * 3.5, amp: e.wamp == null ? 1 : e.wamp, view, hold: e } : { frame, view: view === 's' ? 'f' : view, breathe: !reduce, hold: e });   // v172 hold = 새 그림을 받는 동안 전 그림 (깜빡임 방지)   // v105 부드러운 걷기 · v154 서 있을 때 숨쉬기
    c.restore();
  }
  /* v404 새 아바타에 맞춘 자세 — 자리는 모두 가구 그림 안의 비율 [가로 u(왼→오른쪽), 세로 v(위→아래)]
   *  앉기: [엉덩이 u, 앉는 면 v, 보는 쪽(1 오른쪽 아래 · -1 왼쪽 아래), 몸 앞으로 다시 그릴 곳(팔걸이) 다각형들] */
  const SEATI = {
    f_chair: [0.42, 0.575, -1], f_stool: [0.55, 0.3, 1], f_bench: [0.55, 0.6, 1],
    f_gamechair: [0.42, 0.6, -1, [[0.56, 0.55, 0.84, 0.475, 0.87, 0.56, 0.62, 0.65]]],
    f_armchair: [0.37, 0.6, -1, [[0.47, 0.6, 0.6, 0.5, 0.95, 0.35, 1, 0.5, 0.95, 0.85, 0.55, 1, 0.47, 0.9]]],
    f_sofa: [0.47, 0.6, 1, [[0, 0.45, 0.12, 0.47, 0.35, 0.6, 0.375, 0.72, 0.36, 1, 0, 1]]],
    f_sofa2: [0.47, 0.6, 1, [[0, 0.45, 0.12, 0.47, 0.35, 0.6, 0.375, 0.72, 0.36, 1, 0, 1]]],
    f_beanbag: [0.44, 0.6, -1],
    f_rocking: [0.42, 0.6, -1, [[0.48, 0.545, 0.86, 0.42, 0.9, 0.49, 0.62, 0.6, 0.6, 0.71, 0.53, 0.71, 0.53, 0.6, 0.48, 0.59]]],
    f_swing: [0.7, 0.71, 1] };
  // 눕기: [머리 가운데 u, v, 이불 두께(px · 0 = 이불 그림 그대로), 몸 앞으로 다시 그릴 곳(난간·커튼) 다각형들]
  const BEDI = {
    f_bed1: [0.72, 0.35, 4, [[0, 0.46, 0.08, 0.5, 0.36, 0.66, 0.42, 0.63, 0.45, 1, 0, 1]]], f_bed2: [0.79, 0.38, 4],
    f_bunk: [0.73, 0.19, 3, [[0, 0.27, 0.07, 0.3, 0.34, 0.465, 0.42, 0.43, 0.42, 0.62, 0, 0.5], [0.57, 0.38, 0.95, 0.22, 1, 0.22, 1, 0.37, 0.6, 0.52]]],   // 위층에서 잠
    f_canopy: [0.77, 0.5, 4, [[0, 0, 1, 0, 1, 0.29, 0.47, 0.475, 0, 0.3], [0.36, 0.42, 0.63, 0.42, 0.6, 0.6, 0.54, 0.75, 0.62, 1, 0.38, 1]]],
    f_yo: [0.72, 0.17, 0] };
  // 이불 속 몸: 침대 그림을 위로 살짝 올려 타원 모양으로 부드럽게 오려 냄 (48×48 칸 · 가운데 = 몸 가운데)
  let bumpCv = null;
  function bump(ib, x, y, up) {
    const K = 4, w = bumpCv || (bumpCv = document.createElement('canvas')); w.width = w.height = 48 * K; const b = w.getContext('2d'); b.scale(K, K); b.translate(24, 24);
    b.save(); b.translate(-x, -y - up); b.imageSmoothingQuality = 'high'; b.drawImage(ib.im, -ib.w / 2, -ib.h, ib.w, ib.h); b.restore(); b.globalCompositeOperation = 'source-atop';
    const g = b.createLinearGradient(-3.8, -8.5, 3.8, 8.5); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.4, 'rgba(255,255,255,.08)'); g.addColorStop(0.62, 'rgba(24,20,70,.10)'); g.addColorStop(1, 'rgba(24,20,70,.36)'); b.fillStyle = g; b.fillRect(-24, -24, 48, 48);
    b.globalCompositeOperation = 'destination-in'; b.translate(0, -up * 0.5); b.rotate(Math.atan2(1, -2)); b.scale(14, 8); const m = b.createRadialGradient(0, 0, 0, 0, 0, 1); m.addColorStop(0, '#000'); m.addColorStop(0.74, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); b.fillStyle = m; b.fillRect(-4, -4, 8, 8);
    return w;
  }
  function overlay(c, ib, polys) {   // 팔걸이·난간처럼 몸보다 앞에 있는 부분을 다시 그림 (원점 = 그림 가운데 아래)
    if (!polys) return; c.save(); c.beginPath();
    polys.forEach(q => { for (let n = 0; n < q.length; n += 2) c[n ? 'lineTo' : 'moveTo']((q[n] - 0.5) * ib.w, (q[n + 1] - 1) * ib.h); c.closePath(); });
    c.clip(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(ib.im, -ib.w / 2, -ib.h, ib.w, ib.h); c.restore();
  }
  // 옆모습으로 앉기: 원점 = 앉는 면 위 엉덩이 · 오른쪽을 봄 (몸 그림 72×116 → 반으로 줄여 그림)
  function sitSide(c, bs, drop) {
    const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true;
    const hy = -6, A = 0.46, T = 13, kx = Math.cos(A) * T, ky = hy + Math.sin(A) * T, L = Math.max(0, Math.min(6, drop - 16));   // 허벅지(T)는 바닥 방향(앞 아래)으로 · 종아리 늘림 L
    c.drawImage(bs, 0, 92, 72, 8, kx - 20, ky - 1, 36, 5 + L);            // 종아리 (바지 끝·다리)
    c.drawImage(bs, 0, 100, 72, 16, kx - 20, ky + 3 + L, 36, 8);           // 신발
    c.save(); c.translate(0, hy); c.rotate(-Math.PI / 2 + A);              // 허벅지: 앞으로 눕힘
    c.drawImage(bs, 20, 80, 30, 18, -7, -1, 15, T + 2); c.restore();
    c.drawImage(bs, 0, 0, 72, 81, -17, hy - 40, 36, 40.5);                 // 머리·몸통 (엉덩이까지)
    c.drawImage(bs, 40, 74, 16, 16, 3, hy - 3, 8, 8);                      // 손 (허벅지 위)
    c.imageSmoothingEnabled = sm;
  }
  // 의자에 앉은 모습 · 침대에 누워 이불 덮은 모습 (그 가구를 그린 바로 다음에 그림)
  function drawOnFurn(c, g, now, o) {
    const it = o.it, L = F.local(g, o.i, o.j, o.r), av = myAv(), ib = F.imgBox ? F.imgBox(g, it, o.i, o.j, o.r) : null;
    const useB = AV.useBody && AV.useBody(av);
    if (me.act === 'sit' && ib && SEATI[it.id] && AV.sit) {
      const q = SEATI[it.id], x = (q[0] - 0.5) * ib.w, y = (q[1] - 1) * ib.h;
      c.save(); c.translate(ib.cx, ib.by); if (ib.r) c.scale(-1, 1);
      c.save(); c.translate(x, y); c.fillStyle = 'rgba(29,20,50,.22)'; c.beginPath(); c.ellipse(0, 0.5, 8, 3.2, 0, 0, Math.PI * 2); c.fill(); c.scale(q[2], 1); AV.sit(c, av, 2, 'd'); c.restore();
      overlay(c, ib, q[3]); c.restore();
      nameTag(c, me, ib.cx + (ib.r ? -x : x), ib.by + y - 52); return;
    }
    if (me.act === 'sleep' && ib && BEDI[it.id]) {
      const q = BEDI[it.id], bf = useB ? AV.bodyCanvas(av, AV.sit ? 'z' : 'f') : null; if (!bf) return;
      const hx = (q[0] - 0.5) * ib.w, hy = (q[1] - 1) * ib.h, ux = -2 / Math.sqrt(5), uy = 1 / Math.sqrt(5);   // u = 머리에서 발 쪽 (침대 길이 방향)
      const br = reduce ? 0 : Math.sin(now / 900), img = dy => c.drawImage(ib.im, -ib.w / 2, -ib.h + dy, ib.w, ib.h);
      c.save(); c.translate(ib.cx, ib.by); if (ib.r) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.fillStyle = 'rgba(40,40,90,.16)'; c.beginPath(); c.ellipse(hx + 1, hy + 4, 14, 8, 0.46, 0, Math.PI * 2); c.fill();   // 베개에 눌린 그늘
      c.save(); c.translate(hx, hy); c.rotate(Math.atan2(2, 1)); c.scale(0.94, 0.94); { const z = bf.width / 72; c.drawImage(bf, 0, 0, 72 * z, 84 * z, -18, -17, 36, 42); } c.restore();
      // 이불: 같은 침대 그림을 가슴 아래(발 쪽)만 다시 그려 몸을 덮고, 몸 모양으로 살짝 부풀림 (숨 쉴 때 오르내림)
      const ex = hx + ux * 14, ey = hy + uy * 14, big = ib.w * 3;
      c.save(); c.beginPath(); c.moveTo(ex - 2 * big, ey - big); c.lineTo(ex + 2 * big, ey + big); c.lineTo(ex + 2 * big + ux * 3 * big, ey + big + uy * 3 * big); c.lineTo(ex - 2 * big + ux * 3 * big, ey - big + uy * 3 * big); c.closePath(); c.clip(); img(0);
      if (q[2]) c.drawImage(bump(ib, hx + ux * 24, hy + uy * 24, q[2] + br * 0.6), hx + ux * 24 - 24, hy + uy * 24 - 24, 48, 48);
      c.restore(); overlay(c, ib, q[3]); c.restore();
      const zx = ib.cx + (ib.r ? -hx : hx), zy = ib.by + hy;
      nameTag(c, me, zx, zy - 24);
      c.font = '12px "Jua", sans-serif'; c.fillStyle = '#4A5AA8'; const t = (now / 600) % 3; c.fillText('Z', zx + 10 + t * 4, zy - 12 - t * 8); c.fillText('z', zx + 18 + t * 3, zy - 26 - t * 6);
      return;
    }
  // 의자에 앉은 모습 · 침대에 누워 이불 덮은 모습 (그 가구를 그린 바로 다음에 그림)
    if (me.act === 'sit') {
      const s = SEAT[it.id] || [it.w / 2, it.d / 2, 16], [x, y] = L.P(s[0], s[1], 0);
      nameTag(c, me, x, y - s[2] - 46);
      c.save(); c.translate(x, y); if (me.face < 0) c.scale(-1, 1);
      const bc = AV.useBody && AV.useBody(av) ? AV.bodyCanvas(av, 'f') : null;   // v163 앉은 모습: 엉덩이 = 앉는 면 · 허벅지는 앞으로 짧게 · 종아리는 의자 앞으로 내려옴
      if (bc && AV.sit) { c.translate(0, -s[2]); AV.sit(c, av, 2, 'f'); } else if (bc) { const H = s[2], sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true;
        c.drawImage(bc, 0, 97, 72, 19, -18, -H + 4, 36, 9.5);    // 종아리·신발 (무릎 아래)
        c.drawImage(bc, 0, 80, 72, 17, -18.5, -H - 0.5, 37, 5);  // 허벅지 (앞으로 뻗어 짧아 보임)
        c.drawImage(bc, 0, 0, 72, 81, -18, -H - 40, 36, 40.5);   // 머리·몸통
        c.imageSmoothingEnabled = sm; }
      // v120 몸 그림을 받는 중이면 잠깐 안 그림 (예전 도트는 안 씀)
      c.restore(); return;
    }
    const b = BED[it.id] || [16, '#4A8AE8', 0.05, 0.95], z = b[0] + 2;
    // 아바타 그림(36 × 58)을 매트리스 위 평면에 눕힘: 머리 = 베개 쪽(v 작음) · 발 = 침대 끝
    const o0 = L.P(0.05, 0.02, z + 16), ox = L.P(1.05, 0.02, z + 16), oy = L.P(0.05, 1.86, z + 1);   // 머리 쪽을 베개 위로 살짝 세움
    const bcs = AV.useBody && AV.useBody(av) ? AV.bodyCanvas(av, AV.sit ? 'z' : 'f') : null;   // v114 새 몸 그림
    const hi = bcs; if (!hi) return;   // v120 예전 도트(자는 모습)는 안 씀
    c.save(); c.transform((ox[0] - o0[0]) / 36, (ox[1] - o0[1]) / 36, (oy[0] - o0[0]) / 58, (oy[1] - o0[1]) / 58, o0[0], o0[1]);
    const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = !!bcs; c.drawImage(hi, 0, 0, 36, 58); c.imageSmoothingEnabled = sm; c.restore();
    // 이불: 어깨 아래부터 덮음 (접힌 하얀 끝단 + 이불)
    L.box(b[2], 0.9, b[3] - b[2], 1.05, 6, b[0], b[1]);
    L.flat(b[2], 0.9, b[3], 1.04, b[0] + 6, '#FFFFFF');
    const [x, y] = L.P(0.5, 0.4, z + 10);
    nameTag(c, me, x, y - 18);
    c.font = '12px "Jua", sans-serif'; c.fillStyle = '#4A5AA8'; const t = (now / 600) % 3; c.fillText('Z', x + 10 + t * 4, y - 6 - t * 8); c.fillText('z', x + 18 + t * 3, y - 20 - t * 6);
  }
  function drawWallItems(c, g, rm) {
    rm.walls.forEach((x, k) => { const it = F.byId[x[0]]; if (!it) return; if (edit && sel && sel.kind === 'wall' && sel.k === k) { c.save(); c.shadowColor = '#FFD23F'; c.shadowBlur = 10; } F.drawWallItem(g, it, x[1], x[2], { night: st.night }); if (edit && sel && sel.kind === 'wall' && sel.k === k) c.restore(); });
  }
  function frameDraw(now) {
    if (!ctx) return;
    const c = ctx, rm = R();
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.drawImage(shellCanvas(rm), 0, 0);
    c.setTransform(S, 0, 0, S, 0, 0); c.lineJoin = 'round';
    const g = F.pen(c, OX, OY);
    // 러그 → 벽 장식 → 가구·아바타 (뒤부터)
    rm.items.forEach((x, k) => { const it = F.byId[x[0]]; if (it && it.slot === 'rug' && !(carry && carry.from === k)) F.drawItem(g, it, x[1], x[2], x[3], {}); });
    // v94 가구·옷장 그림자 (러그 위 · 가구 아래)
    rm.items.forEach((x, k) => { const it = F.byId[x[0]]; if (it && it.slot !== 'rug' && !(carry && carry.from === k)) F.drawShadow(g, it, x[1], x[2], x[3]); });
    if (!(carry && carry.from === 'wd')) F.drawShadow(g, F.byId[rm.wd], rm.wdAt[0], rm.wdAt[1], rm.wdAt[2]);
    drawWallItems(c, g, rm);
    drawList(rm).forEach(o => {
      if (carry && carry.from === o.k) return;
      if (o.av) return drawAvatar(c, now, o.av);
      const hl = edit && sel && sel.kind !== 'wall' && sel.k === o.k;
      if (hl) { c.save(); c.shadowColor = '#FFD23F'; c.shadowBlur = 12; }
      F.drawItem(g, o.it, o.i, o.j, o.r, { on: st.on[o.it.id], open: o.k === 'wd' ? st.wdOpen : 0 });
      if (hl) c.restore();
      if (!edit && me.act && me.actItem === o.k && hasMe()) drawOnFurn(c, g, now, o);
    });
    if (st.night) { c.fillStyle = 'rgba(16,14,60,.38)'; c.fillRect(0, 0, VW, VH); Object.keys(st.on).forEach(id => { if (!st.on[id]) return; const x = rm.items.find(y => y[0] === id); const it = F.byId[id]; if (!x || !it || it.act !== 'light') return; const p = P(x[1] + 0.5, x[2] + 0.5, it.h - 8); const gr = c.createRadialGradient(p[0], p[1], 2, p[0], p[1], 110); gr.addColorStop(0, 'rgba(255,230,160,.45)'); gr.addColorStop(1, 'rgba(255,230,160,0)'); c.fillStyle = gr; c.fillRect(p[0] - 110, p[1] - 110, 220, 220); }); }
    if (tut >= 0 && TUT[tut][4] === 'wd') {   // 안내 중: 옷장 반짝
      const p = P(rm.wdAt[0] + 0.5, rm.wdAt[1] + 0.5, 50), a = 0.45 + 0.25 * Math.sin(now / 200);
      c.save(); c.globalAlpha = a; c.strokeStyle = '#FFD23F'; c.lineWidth = 4; c.beginPath(); c.ellipse(p[0], p[1], 44, 62, 0, 0, Math.PI * 2); c.stroke(); c.restore();
      c.font = '20px sans-serif'; c.textAlign = 'center'; c.fillText('👇', p[0], p[1] - 70 + 4 * Math.sin(now / 180)); c.textAlign = 'left';
    }
    if (carry) drawCarry(c, g);
    if (st.sparkle > 0) { const [x, y] = P(me.i, me.j, 30); for (let n = 0; n < 10; n++) { const a = n / 10 * Math.PI * 2 + now / 300, r = 24 + 8 * Math.sin(now / 120 + n); c.fillStyle = n % 2 ? '#FFE45C' : '#FFFFFF'; c.fillRect(x + Math.cos(a) * r - 2, y + Math.sin(a) * r * 0.8 - 2, 4, 4); } }
    if (st.notes > 0) { const [x, y] = P(me.i, me.j, 64); c.font = '14px sans-serif'; c.fillStyle = '#7E4DE0'; for (let n = 0; n < 3; n++) { const t = ((now / 900) + n / 3) % 1; c.globalAlpha = 1 - t; c.fillText(n % 2 ? '♪' : '♫', x - 16 + n * 14, y - t * 30); } c.globalAlpha = 1; }
    if (st.bubble) { const [x, y] = P(me.i, me.j, (me.act === 'sit' ? 82 : 68) + (visiting() ? 18 : 0)); c.font = '12px "Jua", "Malgun Gothic", sans-serif'; const tw = c.measureText(st.bubble.t).width + 16; c.fillStyle = '#FFFFFF'; c.strokeStyle = '#1D2340'; c.lineWidth = 1.5; c.beginPath(); c.roundRect ? c.roundRect(x - tw / 2, y - 22, tw, 22, 8) : c.rect(x - tw / 2, y - 22, tw, 22); c.fill(); c.stroke(); c.fillStyle = '#1D2340'; c.textAlign = 'center'; c.fillText(st.bubble.t, x, y - 7); c.textAlign = 'left'; }
  }
  function drawCarry(c, g) {
    const it = carry.it;
    c.save(); c.globalAlpha = 0.85;
    if (it.slot === 'wall') { F.drawWallItem(g, it, carry.side, carry.i, {}); c.globalAlpha = 0.35; if (!carry.ok) { c.fillStyle = '#FF3B3B'; const q = carry.side === 'R' ? [P(carry.i, 0, 30), P(carry.i + it.w, 0, 30), P(carry.i + it.w, 0, 120), P(carry.i, 0, 120)] : [P(0, carry.i, 30), P(0, carry.i + it.w, 30), P(0, carry.i + it.w, 120), P(0, carry.i, 120)]; g.poly(q, '#FF3B3B', false); } }
    else {
      const [w, d] = it.slot === 'wardrobe' ? [1, 1] : size(it, carry.r);
      g.flat(carry.i, carry.j, carry.i + w, carry.j + d, 0, carry.ok ? 'rgba(90,220,140,.45)' : 'rgba(255,60,60,.5)', carry.ok ? '#2E9A5A' : '#C82020');
      F.drawShadow(g, it, carry.i, carry.j, carry.r);
      F.drawItem(g, it, carry.i, carry.j, carry.r, { open: 0 });
    }
    c.restore();
  }
  function loop(now) {
    if (!root || !cv || !cv.isConnected) { raf = 0; return; }
    step(Math.min(0.05, (now - (loop.t || now)) / 1000)); loop.t = now;
    frameDraw(now); raf = requestAnimationFrame(loop);
  }
  function step(dt) {
    if (st.bubble && (st.bubble.t2 -= dt) <= 0) st.bubble = null;
    if (st.sparkle > 0) st.sparkle -= dt; if (st.notes > 0) st.notes -= dt;
    st.wdOpen += Math.sign(st.wdTarget - st.wdOpen) * Math.min(Math.abs(st.wdTarget - st.wdOpen), dt * 4);
    if (edit) return;
    walkStep(me, dt);
    if (visiting()) {   // 친구 방: 주인 아바타가 가끔 돌아다님
      walkStep(host, dt);
      if (!host.path.length && (host.idleT -= dt) <= 0) { host.idleT = 3 + Math.random() * 4; const t = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; const p = path([Math.floor(host.i), Math.floor(host.j)], t, R()); if (p) host.path = p; }
    }
  }
  /* v154 부드럽게 걷기: 천천히 출발해 속도를 올리고 도착 전에 줄임 · 화면에서 옆으로 가면 옆모습(걷는 다리) · 걸음은 간 거리만큼 (발이 미끄러지지 않게) */
  function walkStep(e, dt) {
    if (!e.path.length) { e.v = 0; return; }
    const [ti, tj] = e.path[0], di = ti - e.i, dj = tj - e.j, dist = Math.hypot(di, dj);
    let left = dist; for (let k = 1; k < e.path.length; k++) left += Math.hypot(e.path[k][0] - e.path[k - 1][0], e.path[k][1] - e.path[k - 1][1]);
    const vmax = 2.7, want = Math.min(vmax, 0.8 + left * 2.2);
    e.v = Math.min(want, (e.v || 0) + dt * 7); if (e.v > want) e.v = want;
    const sp = Math.max(0.6, e.v) * dt;
    const sx = (di - dj), sy = (di + dj) / 2;   // 화면 위 움직임 (가로 · 세로)
    if (Math.abs(sx) > 0.01) e.face = sx > 0 ? 1 : -1;
    if (dist > 0.02) { if (AV.viewOf) AV.viewOf(e, sx, sy); else e.view = Math.abs(sx) > Math.abs(sy) * 1.3 ? 's' : sy > 0 ? 'f' : 'b'; }   // v106 앞·뒤 · v154 옆 · v220 문턱 둘(대각선에서 깜빡이지 않게)
    const mv = Math.min(dist, sp);
    if (dist <= sp) { e.i = ti; e.j = tj; e.path.shift(); if (!e.path.length) { e.v = 0; if (e.after) { const f = e.after; e.after = null; f(); } } }
    else { e.i += di / dist * sp; e.j += dj / dist * sp; }
    e.walkT += mv * 0.55;   // 걸음 위상 = 간 거리
    e._d = (e._d || 0) + mv;   // v220 그릴 때 AV.step 에 넘김
  }
  function bubble(t, sec) { st.bubble = { t, t2: sec || 1.8 }; }

  /* ---------- 누르기 ---------- */
  function toLogical(ev) { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) * VW / r.width, (ev.clientY - r.top) * VH / r.height]; }
  function toTile(x, y) { const a = (x - OX) / F.TW, b = (y - OY) / F.TH; return [(a + b) / 2, (b - a) / 2]; }
  function hitAt(x, y) {
    const rm = R(), list = drawList(rm).filter(o => !o.av).reverse();
    for (const o of list) { const h = o.k === 'wd' ? 96 : o.it.h || 30; const pts = hull(o.i, o.j, o.w, o.d, h); const pth = new Path2D(); pts.forEach((p, n) => (n ? pth.lineTo(p[0], p[1]) : pth.moveTo(p[0], p[1]))); pth.closePath(); if (ctx.isPointInPath(pth, x * S, y * S)) return { kind: o.k === 'wd' ? 'wd' : 'furn', k: o.k, o }; }
    for (let k = rm.walls.length - 1; k >= 0; k--) { const x0 = rm.walls[k], it = F.byId[x0[0]]; if (!it) continue; const W2 = it.wall; const q = x0[1] === 'R' ? [P(x0[2], 0, W2.z0 - 4), P(x0[2] + it.w, 0, W2.z0 - 4), P(x0[2] + it.w, 0, W2.z1 + 4), P(x0[2], 0, W2.z1 + 4)] : [P(0, x0[2], W2.z0 - 4), P(0, x0[2] + it.w, W2.z0 - 4), P(0, x0[2] + it.w, W2.z1 + 4), P(0, x0[2], W2.z1 + 4)]; const pth = new Path2D(); q.forEach((p, n) => (n ? pth.lineTo(p[0], p[1]) : pth.moveTo(p[0], p[1]))); pth.closePath(); if (ctx.isPointInPath(pth, x * S, y * S)) return { kind: 'wall', k, it }; }
    const rug = rm.items.map((x0, k) => ({ x0, k })).reverse().find(({ x0 }) => { const it = F.byId[x0[0]]; if (!it || it.slot !== 'rug') return false; const [w, d] = size(it, x0[3]); const [ti, tj] = toTile(x, y); return ti >= x0[1] && tj >= x0[2] && ti < x0[1] + w && tj < x0[2] + d; });
    if (rug) return { kind: 'rug', k: rug.k };
    return null;
  }
  function useItem(h) {
    const rm = R();
    if (h.kind === 'wall') { const it = h.it; if (it.act === 'window') { st.night = !st.night; bubble(st.night ? '밤이 됐어요 🌙' : '아침이에요 ☀'); } else bubble(it.name); return; }
    const o = h.o, it = o.it;
    const spot = frontOf(rm, o.i, o.j, o.w, o.d, o.r);
    if (!spot) { bubble('가까이 갈 수 없어요'); return; }
    walkTo(spot, () => {
      const [ci, cj] = [o.i + o.w / 2, o.j + o.d / 2]; me.face = (ci - cj) - (me.i - me.j) >= 0 ? 1 : -1;
      if (it.act === 'wardrobe') openWardrobe();
      else if (it.act === 'sleep') { me.i = o.i + o.w / 2; me.j = o.j + o.d / 2; me.act = 'sleep'; me.actItem = o.k; bubble('쿨쿨…'); }
      else if (it.act === 'sit') { me.i = o.i + o.w / 2; me.j = o.j + o.d / 2; me.act = 'sit'; me.actItem = o.k; bubble('편하다~'); }
      else if (it.act === 'light' || it.act === 'screen') { st.on[it.id] = !st.on[it.id]; bubble(st.on[it.id] ? '켰어요' : '껐어요'); }
      else if (it.act === 'music') { st.notes = 5; bubble('♪ 랄랄라'); }
      else if (it.act === 'play') bubble(['재밌다!', '좋아요 ♥', '헤헤'][Math.floor(Math.random() * 3)]);
      else bubble(it.name);
    });
  }
  function getUp() { if (me.act) { const t = frontOf(R(), Math.floor(me.i), Math.floor(me.j), 1, 1, 0); me.act = null; me.actItem = null; if (t) { me.i = t[0] + 0.5; me.j = t[1] + 0.5; } } }
  function onTap(ev) {
    const [x, y] = toLogical(ev);
    if (edit) return;
    if (tut >= 0) return;   // 안내 중에는 방이 움직이지 않음
    if (!hasMe()) { A.toast('로그인하면 내 아바타로 친구 방에 놀러 갈 수 있어요'); return; }
    const h = hitAt(x, y);
    if (h && h.kind !== 'rug') { getUp(); useItem(h); return; }
    const [ti, tj] = toTile(x, y);
    if (ti < 0 || tj < 0 || ti >= N || tj >= N) return;
    getUp(); walkTo([Math.floor(ti), Math.floor(tj)]);
  }

  /* ---------- 옷장 ---------- */
  function openWardrobe() {
    if (!mine()) { bubble('주인만 열 수 있는 옷장이에요 🔒'); return; }
    st.wdTarget = 1; const before = JSON.stringify(Hub.user.avatar);
    setTimeout(() => {
      const m = document.createElement('div'); m.className = 'room-modal'; m.innerHTML = '<div class="room-modal-in" role="dialog" aria-label="옷장"><button class="btn btn-sm room-x" type="button">옷장 닫기 ✕</button><div class="room-closet"></div></div>';
      document.body.appendChild(m); document.body.classList.add('room-modal-open');
      closetCleanup = window.GoCloset.render($('.room-closet', m), A);
      const close = () => { if (closetCleanup) { try { closetCleanup(); } catch (e) { /* noop */ } closetCleanup = null; } m.remove(); document.body.classList.remove('room-modal-open'); st.wdTarget = 0; if (Hub.user && JSON.stringify(Hub.user.avatar) !== before) { st.sparkle = 1.4; bubble('짠! 갈아입었어요'); } document.removeEventListener('keydown', onKey); };
      const onKey = e => { if (e.key === 'Escape') close(); };
      $('.room-x', m).addEventListener('click', close); m.addEventListener('click', e => { if (e.target === m) close(); }); document.addEventListener('keydown', onKey);
    }, reduce ? 0 : 380);
  }

  /* ---------- 꾸미기 ---------- */
  function okSpot(it, i, j, r, skipK) {
    const rm = draft;
    if (it.slot === 'wall') { if (i < 0 || i + it.w > N) return false; return !rm.walls.some((x, k) => k !== skipK && x[1] === carry.side && i < x[2] + F.byId[x[0]].w && x[2] < i + it.w); }
    const [w, d] = it.slot === 'wardrobe' ? [1, 1] : size(it, r);
    if (i < 0 || j < 0 || i + w > N || j + d > N) return false;
    if (it.slot === 'rug') return !rm.items.some((x, k) => { if (k === skipK) return false; const o = F.byId[x[0]]; if (!o || o.slot !== 'rug') return false; const [w2, d2] = size(o, x[3]); return i < x[1] + w2 && x[1] < i + w && j < x[2] + d2 && x[2] < j + d; });
    const b = blocks(rm, skipK);
    for (let a = i; a < i + w; a++) for (let c = j; c < j + d; c++) if (b.has(a + ',' + c)) return false;
    return true;
  }
  function placeCarry() {
    const it = carry.it;
    if (!carry.ok) { bubble('여기엔 놓을 수 없어요'); if (carry.from == null) { carry = null; renderBar(); } return false; }
    if (it.slot === 'wall') { if (carry.from != null) draft.walls[carry.from] = [it.id, carry.side, carry.i]; else draft.walls.push([it.id, carry.side, carry.i]); sel = { kind: 'wall', k: carry.from != null ? carry.from : draft.walls.length - 1 }; }
    else if (it.slot === 'wardrobe') { draft.wdAt = [carry.i, carry.j, carry.r]; sel = { kind: 'wd', k: 'wd' }; }
    else { const row = [it.id, carry.i, carry.j, carry.r]; if (carry.from != null) draft.items[carry.from] = row; else draft.items.push(row); sel = { kind: 'furn', k: carry.from != null ? carry.from : draft.items.length - 1 }; }
    carry = null; renderBar(); return true;
  }
  function moveCarry(x, y) {
    const it = carry.it;
    if (it.slot === 'wall') { carry.side = x < OX ? 'L' : 'R'; const t = carry.side === 'R' ? (x - OX) / F.TW : (OX - x) / F.TW; carry.i = Math.max(0, Math.min(N - it.w, Math.round(t - it.w / 2))); carry.ok = okSpot(it, carry.i, 0, 0, carry.from); return; }
    const [w, d] = it.slot === 'wardrobe' ? [1, 1] : size(it, carry.r), [ti, tj] = toTile(x, y);
    carry.i = Math.round(ti - w / 2); carry.j = Math.round(tj - d / 2);
    carry.ok = okSpot(it, carry.i, carry.j, carry.r, it.slot === 'wardrobe' ? 'wd' : carry.from);
  }
  let down = null;
  function onDown(ev) {
    if (!edit) return;
    const [x, y] = toLogical(ev);
    if (carry) { moveCarry(x, y); return; }
    const h = hitAt(x, y);
    if (!h) { sel = null; renderBar(); return; }
    sel = { kind: h.kind === 'rug' ? 'furn' : h.kind, k: h.k }; renderBar();
    down = { x, y, h, moved: false };
    try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
  }
  function onMove(ev) {
    if (!edit) return;
    const [x, y] = toLogical(ev);
    if (carry) { moveCarry(x, y); return; }
    if (down && !down.moved && Math.hypot(x - down.x, y - down.y) > 6) {   // 끌기 시작 → 들어 올림
      down.moved = true; const h = down.h;
      if (h.kind === 'wall') { const r0 = draft.walls[h.k]; carry = { it: F.byId[r0[0]], from: h.k, side: r0[1], i: r0[2], r: 0, drag: true }; }
      else if (h.kind === 'wd') carry = { it: F.byId[draft.wd], from: 'wd', i: draft.wdAt[0], j: draft.wdAt[1], r: draft.wdAt[2], drag: true };
      else { const r0 = draft.items[h.k]; carry = { it: F.byId[r0[0]], from: h.k, i: r0[1], j: r0[2], r: r0[3], drag: true }; }
      moveCarry(x, y);
    }
  }
  function onUp(ev) {
    if (!edit) return;
    if (carry && carry.drag) { if (!placeCarry()) carry = null; down = null; return; }
    if (carry && !carry.drag) { const [x, y] = toLogical(ev); moveCarry(x, y); placeCarry(); }
    down = null;
  }
  function rotateSel() {
    if (!sel) return;
    if (sel.kind === 'wd') { const r = draft.wdAt[2] ? 0 : 1; draft.wdAt[2] = r; return; }
    if (sel.kind === 'wall') return;
    const x = draft.items[sel.k], it = F.byId[x[0]], r = x[3] ? 0 : 1;
    const old = x[3]; x[3] = r; if (!okSpot(it, x[1], x[2], r, sel.k)) { x[3] = old; bubble('돌릴 자리가 없어요'); }
  }
  function storeSel() {
    if (!sel) return;
    if (sel.kind === 'wd') { bubble('옷장은 방에 꼭 있어야 해요'); return; }
    if (sel.kind === 'wall') draft.walls.splice(sel.k, 1); else draft.items.splice(sel.k, 1);
    sel = null; renderBar();
  }
  function pickFromBar(id) {
    const it = F.byId[id]; if (!it) return;
    if (it.slot === 'wallpaper') { draft.wp = id; renderBar(); return; }
    if (it.slot === 'floor') { draft.fl = id; renderBar(); return; }
    if (it.slot === 'wardrobe') { draft.wd = id; sel = { kind: 'wd', k: 'wd' }; renderBar(); return; }
    const k = it.slot === 'wall' ? draft.walls.findIndex(x => x[0] === id) : draft.items.findIndex(x => x[0] === id);
    if (k >= 0) { sel = { kind: it.slot === 'wall' ? 'wall' : 'furn', k }; renderBar(); return; }   // 이미 놓은 것 → 고르기
    carry = { it, from: null, i: 3, j: 3, r: 0, side: 'R', ok: false, drag: false }; moveCarry(OX, OY + 96); renderBar();
  }
  const placed = id => { const it = F.byId[id]; if (!it) return false; if (it.slot === 'wallpaper') return draft.wp === id; if (it.slot === 'floor') return draft.fl === id; if (it.slot === 'wardrobe') return draft.wd === id; return (it.slot === 'wall' ? draft.walls : draft.items).some(x => x[0] === id); };
  function renderBar() {
    const bar = $('#rmBar'); if (!bar) return;
    if (!edit) { bar.hidden = true; return; }
    bar.hidden = false;
    const slots = { furn: ['furn'], wall: ['wall'], rug: ['rug'], wardrobe: ['wardrobe'], wallpaper: ['wallpaper'], floor: ['floor'] }[tab];
    const list = F.ITEMS.filter(it => slots.includes(it.slot) && Hub.owns(it.id));
    const selName = sel ? (sel.kind === 'wd' ? F.byId[draft.wd].name : sel.kind === 'wall' ? (F.byId[(draft.walls[sel.k] || [])[0]] || {}).name : (F.byId[(draft.items[sel.k] || [])[0]] || {}).name) : '';
    bar.innerHTML = `
      <div class="rm-tools">${carry ? `<span class="rm-hint">방 안에서 놓을 곳을 누르세요 · <b>${esc(carry.it.name)}</b></span><button class="btn btn-sm" type="button" data-rm="cancelCarry">그만두기</button>`
        : sel ? `<span class="rm-hint">고른 것: <b>${esc(selName || '')}</b> · 끌어서 옮겨요</span>${sel.kind !== 'wall' ? '<button class="btn btn-sm" type="button" data-rm="rot">↻ 돌리기</button>' : ''}${sel.kind !== 'wd' ? '<button class="btn btn-sm" type="button" data-rm="store">보관하기</button>' : ''}`
        : '<span class="rm-hint">가구를 끌어서 옮기거나, 아래에서 골라 놓으세요</span>'}</div>
      <div class="mini-tabs rm-tabs">${F.CATS.map(([k, n]) => `<button type="button" data-rmtab="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div>
      <div class="rm-list">${list.length ? list.map(it => `<button type="button" class="rm-it ${placed(it.id) ? 'on' : ''}" data-rmit="${it.id}" title="${esc(it.name)}"><canvas data-th="${it.id}" width="128" height="128"></canvas><span>${esc(it.name)}</span>${placed(it.id) ? '<i>놓음</i>' : ''}</button>`).join('') : '<p class="empty">이 종류의 가구가 아직 없어요. <a href="#shop/furn" data-shopfurn>상점</a>에서 사 오세요!</p>'}
        <a class="rm-it rm-buy" href="#shop/furn" data-shopfurn><b>＋</b><span>가구 사러 가기</span></a></div>`;
    $$('canvas[data-th]', bar).forEach(c => { const t = F.thumb(c.dataset.th, 64); const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128); g.drawImage(t, 0, 0, 128, 128); });
  }

  /* ---------- 화면 ---------- */
  function sfmt(gid, v) { const s = SET && SET.get(gid); return s && s.scoreText ? s.scoreText(v) : A.fmt(v); }
  function profileHTML() {
    if (!stats) return '<p class="empty">기록을 불러오는 중…</p>';
    const games = SET.listAll().filter(g => stats.per[g.id] && stats.per[g.id].plays > 0).sort((a, b) => stats.per[b.id].plays - stats.per[a.id].plays);
    const L = Hub.levelInfo(owner.earned || 0);
    return `<div class="tiles rm-tiles">
        <div class="tile"><span class="lbl">LEVEL</span><b class="num">Lv.${L.level}</b><span class="small" style="margin:0">누적 ${A.fmt(owner.earned || 0)}P</span></div>
        <div class="tile"><span class="lbl">TOTAL PLAYS</span><b class="num">${A.fmt(stats.total.plays)}판</b></div>
        <div class="tile"><span class="lbl">WIN / LOSE</span><b class="num"><span class="plus">${A.fmt(stats.total.wins)}승</span> <span class="minus">${A.fmt(stats.total.losses)}패</span></b></div>
        <div class="tile"><span class="lbl">GAMES</span><b class="num">${games.length}개</b></div>
      </div>
      ${games.length ? `<div class="tbl-wrap"><table><thead><tr><th>게임</th><th class="n">최고 기록</th><th class="n">승</th><th class="n">패</th><th class="n">플레이</th><th>마지막</th></tr></thead><tbody>
      ${games.map(g => { const p = stats.per[g.id]; return `<tr><td><a href="#${g.id}"><b>${esc(g.name)}</b></a></td><td class="n">${sfmt(g.id, p.best)}</td><td class="n plus">${A.fmt(p.wins)}</td><td class="n minus">${A.fmt(p.losses)}</td><td class="n">${A.fmt(p.plays)}</td><td>${p.last ? A.ago(p.last) : '-'}</td></tr>`; }).join('')}
      </tbody></table></div>` : '<p class="empty">아직 게임 기록이 없어요.</p>'}`;
  }
  /* v91 방 왼쪽 프로필: 아바타 · 이름 · 레벨 · 자기소개(100자, 주인만 고침) · 방 음악(상점에서 산 게임 BGM) */
  let music = null, musicId = null, musicOn = false;
  function stopMusic() { if (music) { music.pause(); music.removeAttribute('src'); try { music.load(); } catch (e) { /* noop */ } } music = null; musicId = null; musicOn = false; syncMusicBtn(); }
  function playMusic(id) {
    const it = id && F.byId[id]; if (!it || it.slot !== 'music') { stopMusic(); return; }
    if (musicId !== id) { stopMusic(); music = new Audio(it.file); music.loop = true; music.volume = 0.4; musicId = id; }
    music.play().then(() => { musicOn = true; syncMusicBtn(); }).catch(() => { musicOn = false; syncMusicBtn(); });
  }
  function syncMusicBtn() { const b = root && $('[data-rm="mplay"]', root); if (b) b.textContent = musicOn ? '■ 멈추기' : '▶ 듣기'; }
  const TURN = [['f', '앞'], ['s', '오른쪽'], ['b', '뒤'], ['s', '왼쪽', true]]; let turnI = 0;
  function sideHTML() {
    turnI = 0;
    const own = mine(), rm = room || {}, L = Hub.levelInfo(owner.earned || 0), FL = window.GoFilter, bio = rm.bio || '';
    const cur = rm.bgm && F.byId[rm.bgm];
    const mine2 = own ? F.ITEMS.filter(it => it.slot === 'music' && Hub.owns(it.id)) : [];
    const bioBox = own
      ? `<form class="rm-bio-form" id="rmBioForm"><textarea id="rmBio" maxlength="100" rows="4" placeholder="나를 소개해 보세요 (100자)">${esc(bio)}</textarea><div class="rm-bio-row"><small id="rmBioN">${bio.length}/100</small><button class="btn btn-sm btn-primary" type="submit">저장</button></div></form>`
      : `<p class="rm-bio">${bio ? (FL ? FL.html(bio) : esc(bio)) : '<span class="small">아직 자기소개가 없어요.</span>'}</p>`;
    const musicBox = own
      ? (mine2.length ? `<select id="rmBgm" aria-label="방 음악 고르기"><option value="">음악 없음</option>${mine2.map(it => `<option value="${it.id}" ${rm.bgm === it.id ? 'selected' : ''}>${esc(it.game)}</option>`).join('')}</select>` : '<p class="small">아직 가진 음악이 없어요.</p>')
        + `<div class="rm-bio-row">${cur ? `<button class="btn btn-sm" type="button" data-rm="mplay">${musicOn ? '■ 멈추기' : '▶ 듣기'}</button>` : ''}<a class="btn btn-sm btn-sun" href="#shop/music">음악 사기 (50P)</a></div>`
      : (cur ? `<p class="rm-song">♪ ${esc(cur.game)}</p><button class="btn btn-sm" type="button" data-rm="mplay">${musicOn ? '■ 멈추기' : '▶ 듣기'}</button>` : '<p class="small">음악이 없는 방이에요.</p>');
    return `<div class="rm-side-av" data-rm="turn" title="눌러서 돌려 보기">${A.avCanvas(own ? Hub.user.avatar : owner.avatar, 5, 'full', 'rm-side-cv', true)}<small class="rm-turn">눌러서 돌려 보기 · <b>${TURN[turnI][1]}</b></small></div>
      <b class="rm-side-nm">${esc(owner.nickname)}</b><span class="lv">Lv.${L.level}</span>${own ? `<div class="sub">@${esc(owner.username)} <small>(나만 보여요)</small></div>` : ''}
      <h4>자기소개</h4>${bioBox}
      <h4>🎵 방 음악</h4><div class="rm-music">${musicBox}</div>`;
  }
  function render() {
    if (!root) return;
    if (loadErr) { root.innerHTML = `<div class="panel"><p class="err">${esc(loadErr)}</p><a class="btn" href="#room">내 방으로</a></div>`; return; }
    if (!owner) {
      if (!key && !Hub.user) { root.innerHTML = `<div class="panel gate"><h2>로그인하면 내 방이 생겨요</h2><p>가구를 사서 방을 꾸미고, 옷장을 열어 옷을 갈아입고, 게임 음악을 틀고, 친구 방에 놀러 가 보세요.</p><div class="row" style="justify-content:center"><button class="btn" type="button" data-auth="login">로그인</button><button class="btn btn-primary" type="button" data-auth="signup">회원가입</button></div></div>`; return; }
      root.innerHTML = '<div class="panel"><p class="empty">방을 불러오는 중…</p></div>'; return;
    }
    const own = mine();
    root.innerHTML = `
      <div class="stack room-page">
        <div class="room-layout">
        <aside class="panel rm-side" id="rmSide">${sideHTML()}</aside>
        <div class="panel room-box">
          <div class="room-head">
            <div class="room-who"><div><h1 class="room-title">${esc(owner.nickname)}<small>의 방</small></h1>${own ? `<div class="sub">@${esc(owner.username)}</div>` : ''}</div></div>
            <div class="room-count"><span>TODAY <b class="num" id="rmToday">${visits ? A.fmt(visits.today) : '-'}</b></span><span>TOTAL <b class="num" id="rmTotal">${visits ? A.fmt(visits.total) : '-'}</b></span></div>
            <div class="row room-btns">${own ? (edit ? '<button class="btn btn-primary" type="button" data-rm="save">저장</button><button class="btn" type="button" data-rm="cancel">취소</button>' : '<button class="btn btn-sun" type="button" data-rm="edit">방 꾸미기</button><a class="btn" href="#shop/furn" data-shopfurn>가구 상점</a>')
              : `${Hub.user ? '<a class="btn btn-room" href="#room"><span>내 방으로</span></a>' : ''}`}</div>
          </div>
          <div class="room-stage${edit ? ' editing' : ''}"><canvas id="rmCv" width="${VW * S}" height="${VH * S}" aria-label="${esc(owner.nickname)}의 방"></canvas>
            <div class="rm-tut" id="rmTut" hidden></div>
            ${!edit ? `<p class="room-tip">${own ? '바닥을 누르면 걸어가요 · <b>옷장</b>을 누르면 옷을 갈아입어요 · 침대·의자·조명·창문도 눌러 보세요 <button class="link" type="button" data-tut="again">도움말</button>' : (Hub.user ? '나는 <b>손님</b>이에요 · 바닥·가구를 누르면 내 아바타가 움직여요 (옷장은 주인만)' : '로그인하면 내 아바타로 놀러 갈 수 있어요')}</p>` : ''}</div>
          <div class="room-bar" id="rmBar" hidden></div>
          ${Hub.noRoom && own ? '<p class="small err">아직 서버에 내 방 저장 칸이 없어요. 관리자가 supabase/room_v88.sql 을 실행하면 저장돼요.</p>' : ''}
        </div>
        </div>
        <div class="panel rm-prof"><h3>${esc(owner.nickname)}님의 게임 기록</h3><div id="rmProf">${profileHTML()}</div></div>
      </div>`;
    AV.paintAll(root);
    cv = $('#rmCv'); ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    cv.addEventListener('click', onTap); cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp);
    renderBar();
    if (own && !edit && tut < 0 && !tutSeen()) tut = 0;
    renderTut();
    if (!raf) { loop.t = 0; raf = requestAnimationFrame(loop); }
  }
  function partial() {   // 기록 · 방문 수만 다시
    const p = $('#rmProf'); if (p) p.innerHTML = profileHTML();
    const t = $('#rmToday'), tt = $('#rmTotal'); if (t && visits) { t.textContent = A.fmt(visits.today); tt.textContent = A.fmt(visits.total); }
  }
  async function load() {
    loadErr = null; owner = null; stats = null; visits = null; stopMusic(); edit = false; carry = null; sel = null;
    const k = key || (Hub.user && Hub.user.id);
    if (!k) { render(); return; }
    render();
    try { owner = await Hub.profileOf(k); } catch (e) { loadErr = e.message; render(); return; }
    if (!root) return;
    if (!owner) { loadErr = '그 방을 찾지 못했어요. 닉네임을 다시 확인해 주세요.'; render(); return; }
    room = Hub.normRoom(owner.room);
    const b = blocks(room); me.i = 4.5; me.j = 5.5; me.path = []; me.act = null; me.after = null; if (b.has('4,5')) freeSpotFor(room);
    if (!mine()) {   // 친구 방: 나는 방 앞쪽(입구)에서, 주인은 방 안쪽에서 시작
      const free = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !b.has(i + ',' + j);
      const spot = [[7, 7], [6, 7], [7, 6], [5, 7], [7, 5], [6, 6]].find(([i, j]) => free(i, j)); if (spot) { me.i = spot[0] + 0.5; me.j = spot[1] + 0.5; }
      const hs = [[3, 3], [4, 3], [3, 4], [2, 3], [4, 4], [2, 2]].find(([i, j]) => free(i, j)) || [Math.floor(me.i), Math.floor(me.j)]; host.i = hs[0] + 0.5; host.j = hs[1] + 0.5; host.path = []; host.act = null; host.idleT = 2;
      me.face = -1;
    }
    render();
    Hub.roomVisit(owner.id).then(v => { visits = v; partial(); }).catch(() => {});
    if (room.bgm && !(window.GoBGM && window.GoBGM.isMuted())) playMusic(room.bgm);   // 방 음악 (브라우저가 막으면 '▶ 듣기')
    Hub.userStats(owner.id).then(s => { stats = s; partial(); }).catch(() => { stats = { per: {}, total: { plays: 0, wins: 0, losses: 0 } }; partial(); });
  }
  function freeSpotFor(rm) { const b = blocks(rm); for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) if (!b.has(i + ',' + j)) { me.i = i + 0.5; me.j = j + 0.5; return; } }

  async function onClick(e) {
    const t = e.target.closest('[data-rm],[data-rmtab],[data-rmit],[data-tut]');
    if (!t || !root || !root.contains(t)) return;
    if (t.dataset.tut) { const a2 = t.dataset.tut; if (a2 === 'skip') tutDone(); else if (a2 === 'again') { tut = 0; renderTut(); } else if (a2 === 'prev') { tut = Math.max(0, tut - 1); renderTut(); } else { if (tut >= TUT.length - 1) tutDone(); else { tut++; renderTut(); } } return; }
    if (t.dataset.rmtab) { tab = t.dataset.rmtab; renderBar(); return; }
    if (t.dataset.rmit) { pickFromBar(t.dataset.rmit); return; }
    const a = t.dataset.rm;
    if (a === 'turn') {   // v106 프로필 아바타 돌려 보기: 앞 → 오른쪽 → 뒤 → 왼쪽
      turnI = (turnI + 1) % TURN.length; const cv = $('.rm-side-cv', t), [v, nm, flip] = TURN[turnI];
      if (cv) { let av = {}; try { av = JSON.parse(cv.dataset.avatar || '{}'); } catch (e2) { /* noop */ } AV.paint(cv, av, { scale: 5, scene: true, view: v }); cv.style.transform = flip ? 'scaleX(-1)' : ''; }
      const b = $('.rm-turn b', t); if (b) b.textContent = nm; return;
    }
    if (a === 'edit') { if (tut >= 0) tutDone(); edit = true; draft = JSON.parse(JSON.stringify(room)); sel = null; carry = null; me.act = null; me.path = []; render(); }
    else if (a === 'cancel') { edit = false; draft = null; carry = null; sel = null; render(); }
    else if (a === 'save') {
      if (busy) return; busy = true; t.disabled = true;
      try { room = await Hub.saveRoom(draft); edit = false; draft = null; carry = null; sel = null; freeSpot(); A.toast('방을 저장했어요!'); render(); }
      catch (err) { A.toast(err.message); t.disabled = false; }
      finally { busy = false; }
    }
    else if (a === 'mplay') { if (musicOn) { if (music) music.pause(); musicOn = false; syncMusicBtn(); } else playMusic(room.bgm); }
    else if (a === 'rot') rotateSel();
    else if (a === 'store') storeSel();
    else if (a === 'cancelCarry') { carry = null; renderBar(); }
  }
  async function saveSide(patch, msg) {   // 자기소개 · 음악 저장 (방 배치는 그대로)
    if (busy || !mine()) return; busy = true;
    try { room = await Hub.saveRoom(Object.assign({}, room, patch)); A.toast(msg); const sd = $('#rmSide'); if (sd) { sd.innerHTML = sideHTML(); AV.paintAll(sd); } }
    catch (err) { A.toast(err.message); }
    finally { busy = false; }
  }
  async function onSubmit(e) {
    if (e.target.id !== 'rmBioForm') return; e.preventDefault();
    const v = $('#rmBio').value.replace(/\s+/g, ' ').trim().slice(0, 100);
    if (window.GoFilter && window.GoFilter.has(v)) { A.toast('고운 말로 소개해 주세요.'); return; }
    await saveSide({ bio: v }, '자기소개를 저장했어요!');
  }
  function onInput(e) {
    if (e.target.id === 'rmBio') { const n = $('#rmBioN'); if (n) n.textContent = e.target.value.length + '/100'; }
  }
  async function onChange(e) {
    if (e.target.id !== 'rmBgm') return;
    const id = e.target.value || null;
    await saveSide({ bgm: id }, id ? '방 음악을 바꿨어요 ♪' : '방 음악을 껐어요');
    if (id) playMusic(id); else stopMusic();
  }

  window.GoRoom = {
    render(el, app, k) {
      A = app; root = el; key = k || null; tab = 'furn'; st.on = {}; st.night = false; st.wdOpen = 0; st.wdTarget = 0;
      el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit); el.addEventListener('input', onInput); el.addEventListener('change', onChange);
      load();
      Hub.loadPrices && Hub.loadPrices().catch(() => {});
      return function cleanup() {
        el.removeEventListener('click', onClick); el.removeEventListener('submit', onSubmit); el.removeEventListener('input', onInput); el.removeEventListener('change', onChange); stopMusic();
        if (raf) cancelAnimationFrame(raf); raf = 0; root = null; cv = null; ctx = null;
        if (closetCleanup) { try { closetCleanup(); } catch (e) { /* noop */ } closetCleanup = null; }
        const m = document.querySelector('.room-modal'); if (m) { m.remove(); document.body.classList.remove('room-modal-open'); }
      };
    },
    refresh() { if (!root || edit) return; if (!key || (owner && Hub.user && owner.id === Hub.user.id)) load(); else render(); },
    // 시험용
    _state: () => ({ owner, room, draft, edit, me, host, st, sel, carry, tut })
  };
})();
