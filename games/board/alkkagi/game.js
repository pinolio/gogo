/*
 * gogo?gogo! — 장기 알까기
 *  - 내 알을 누른 채 뒤로 당겼다 놓으면 반대쪽으로 튕겨 나갑니다. (새총처럼)
 *  - 판 밖으로 나간 알은 없어집니다. 상대 알을 모두 떨어뜨리면 승리!
 *  - 한 번 쏠 때마다 차례가 바뀝니다. 30번씩 쏘아도 끝나지 않으면 남은 알이 많은 쪽이 승리.
 *  - 3D 달밤 연못(pond.js)으로 보기가 기본 · [2D로 보기] 를 누르거나 3D 를 못 여는 기기면 예전 나무판 그대로
 *    규칙·물리·컴퓨터는 이 파일 하나뿐이고, 3D 는 보여 주는 일만 함
 */
(function () {
  'use strict';
  const Bd = window.GoBoard;
  const SRC = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';   // 3D 파일(pond.js)·생각 일꾼을 부를 때 같은 자리·같은 번호
  const W = 560, H = 500, PW = 420, OX = (W - PW) / 2;   // 화면 560×500 가운데에 판 420×500 (휴대폰 세로는 가운데만 크게)
  const L = 18, T = 18, R = PW - 18, BOT = H - 18;   // 판 테두리
  const FRICTION = 0.976, STOP = 0.04, MAXV = 14, E = 0.88;   // 마찰·최대 힘 (밸런스 조정 가능)
  const RAD = { K: 18, C: 15, P: 15, H: 15, E: 15, A: 13, S: 12 };
  const KO = { K: ['楚', '漢'], C: ['車', '車'], P: ['包', '包'], H: ['馬', '馬'], E: ['象', '象'], A: ['士', '士'], S: ['卒', '兵'] };   // 장기알 정식 한자
  const MAX_SHOTS = 60;

  function initial() {
    const ps = [], gx = i => 40 + i * 42.5, gy = j => 40 + j * 46.7;
    const put = (i, j, t, s) => ps.push({ x: gx(i), y: gy(j), vx: 0, vy: 0, r: RAD[t], m: RAD[t] * RAD[t], t, s, alive: true, fall: 0 });
    const back = ['C', 'H', 'E', 'A', null, 'A', 'E', 'H', 'C'];
    back.forEach((t, i) => { if (t) { put(i, 9, t, 0); put(i, 0, t, 1); } });
    put(4, 8, 'K', 0); put(4, 1, 'K', 1);
    put(1, 7, 'P', 0); put(7, 7, 'P', 0); put(1, 2, 'P', 1); put(7, 2, 'P', 1);
    [0, 2, 4, 6, 8].forEach(i => { put(i, 6, 'S', 0); put(i, 3, 'S', 1); });
    return ps;
  }
  const clone = ps => ps.map(p => Object.assign({}, p));
  const onBoard = p => p.x >= L && p.x <= R && p.y >= T && p.y <= BOT;
  // 한 걸음 물리 계산. 움직이는 알이 있으면 true (onHit = 부딪힌 순간 알림 · 계산은 그대로)
  function step(ps, onHit) {
    let moving = false;
    for (const p of ps) {
      if (!p.alive) continue;
      if (p.fall) { p.fall += 1; if (p.fall > 18) p.alive = false; continue; }
      p.x += p.vx; p.y += p.vy; p.vx *= FRICTION; p.vy *= FRICTION;
      if (Math.abs(p.vx) < STOP && Math.abs(p.vy) < STOP) { p.vx = 0; p.vy = 0; } else moving = true;
      if (!onBoard(p)) { p.fall = 1; moving = true; }
    }
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i]; if (!a.alive || a.fall) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j]; if (!b.alive || b.fall) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, rr = a.r + b.r;
        if (d2 >= rr * rr || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const over = rr - d, ta = b.m / (a.m + b.m), tb = a.m / (a.m + b.m);
        a.x -= nx * over * ta; a.y -= ny * over * ta; b.x += nx * over * tb; b.y += ny * over * tb;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel >= 0) continue;
        if (onHit) onHit(i, j, a.x + nx * a.r, a.y + ny * a.r, Math.min(1, -rel / MAXV));
        const jimp = -(1 + E) * rel / (1 / a.m + 1 / b.m);
        a.vx -= jimp * nx / a.m; a.vy -= jimp * ny / a.m; b.vx += jimp * nx / b.m; b.vy += jimp * ny / b.m;
        moving = true;
      }
    }
    return moving;
  }
  function simulate(ps, maxSteps) { let n = 0; while (step(ps) && n++ < (maxSteps || 900)); return ps; }
  const count = (ps, s) => ps.filter(p => p.alive && !p.fall && p.s === s).length;

  /* ---------- 컴퓨터 ---------- */
  /* v61 단계 1~10
   *  pairs = 살펴보는 (내 알 → 상대 알) 짝 수 · offs = 비껴 조준 각도들 · pows = 힘들 · angle·power = 손 떨림(작을수록 정확)
   *  safe = 쏜 뒤 내 알이 가장자리에 남으면 감점 (상대에게 잘 안 맞게 · 0 이면 안 봄)
   *  reply = 좋은 수 몇 개는 '상대가 바로 되받아치면?' 까지 둬 봄 (8단계부터) · ms = 생각 시간 한도 */
  const O3 = [0, -0.12, 0.12], O5 = [0, -0.06, 0.06, -0.12, 0.12], O7 = [0, -0.04, 0.04, -0.08, 0.08, -0.14, 0.14];
  const LV = [null,
    { pairs: 2, offs: O3, pows: [0.6, 0.85, 1], angle: 0.13, power: 0.25 },
    { pairs: 3, offs: O3, pows: [0.6, 0.85, 1], angle: 0.09, power: 0.19 },   // v399 쉽게 (예전 5·0.05·0.12 = 학생 11판 2승)
    { pairs: 4, offs: O3, pows: [0.6, 0.85, 1], angle: 0.06, power: 0.13 },   // v399 쉽게 (예전 9·0.015·0.05 = 학생 20판 0승)
    { pairs: 12, offs: O5, pows: [0.6, 0.8, 1], angle: 0.01, power: 0.04, safe: 0, ms: 600 },
    { pairs: 16, offs: O5, pows: [0.6, 0.8, 1], angle: 0.008, power: 0.03, safe: 1, ms: 800 },
    { pairs: 20, offs: O7, pows: [0.5, 0.7, 0.85, 1], angle: 0.006, power: 0.025, safe: 1.5, ms: 1000 },
    { pairs: 28, offs: O7, pows: [0.5, 0.7, 0.85, 1], angle: 0.004, power: 0.02, safe: 2, ms: 1300 },
    { pairs: 36, offs: O7, pows: [0.5, 0.7, 0.85, 1], angle: 0.003, power: 0.015, safe: 2, reply: 3, ms: 1700 },
    { pairs: 48, offs: O7, pows: [0.45, 0.6, 0.75, 0.9, 1], angle: 0.002, power: 0.01, safe: 2.5, reply: 4, ms: 2100 },
    { pairs: 999, offs: O7, pows: [0.45, 0.6, 0.75, 0.9, 1], angle: 0.001, power: 0.006, safe: 3, reply: 5, ms: 2600 }
  ];
  // 가장자리에 가까울수록 위험 (0 ~ 1)
  const edgeRisk = p => { const d = Math.min(p.x - L, R - p.x, p.y - T, BOT - p.y); return d >= 60 ? 0 : (60 - d) / 60; };
  function judge(sim, before, side, mi, Lv) {
    const lostMine = before[0] - count(sim, side), lostFoe = before[1] - count(sim, 1 - side);
    let sc = lostFoe * 10 - lostMine * 12 - (lostMine && sim[mi].alive === false ? 3 : 0);
    if (Lv.safe) sim.forEach(p => { if (!p.alive || p.fall) return; sc += (p.s === side ? -1 : 0.6) * edgeRisk(p) * Lv.safe; });
    return sc;
  }
  function aiShot(ps, side, level, quick) {
    const n = Bd.step(level), Lv = LV[n], mine = ps.filter(p => p.alive && p.s === side), foes = ps.filter(p => p.alive && p.s !== side);
    const stop = Lv.ms ? Bd.deadline(quick ? Lv.ms / 6 : Lv.ms) : () => false;
    const pairs = [];
    mine.forEach(m => foes.forEach(f => pairs.push({ mi: ps.indexOf(m), fi: ps.indexOf(f), d: Math.hypot(f.x - m.x, f.y - m.y) })));
    pairs.sort((a, b) => a.d - b.d);
    const before = [count(ps, side), count(ps, 1 - side)], tried = [];
    for (const pr of pairs.slice(0, quick ? Math.min(8, Lv.pairs) : Lv.pairs)) {
      const m = ps[pr.mi], f = ps[pr.fi];
      // 상대 알을 판 밖 가까운 쪽으로 밀어내도록 살짝 비껴 조준
      for (const off of Lv.offs) for (const pw of Lv.pows) {
        const ang = Math.atan2(f.y - m.y, f.x - m.x) + off;
        const sim = simulate(clone(ps).map((p, k) => (k === pr.mi ? Object.assign(p, { vx: Math.cos(ang) * MAXV * pw, vy: Math.sin(ang) * MAXV * pw }) : p)));
        tried.push({ i: pr.mi, ang, pw, score: judge(sim, before, side, pr.mi, Lv) + Math.random() * (n <= 3 ? 1 : 0.3), sim });
      }
      if (stop()) break;
    }
    if (!tried.length) return null;
    tried.sort((a, b) => b.score - a.score);
    // 8단계부터: 좋은 수 몇 개는 상대가 되받아치는 것까지 계산
    if (Lv.reply && !quick) {
      for (const t of tried.slice(0, Lv.reply)) {
        const after = t.sim.filter(p => p.alive && !p.fall).map(p => Object.assign({}, p, { vx: 0, vy: 0 }));
        if (!count(after, 1 - side)) { t.score += 50; continue; }
        const r = aiShot(after, 1 - side, 'l5', true);
        if (r) { const sim2 = simulate(clone(after).map((p, k) => (k === r.i ? Object.assign(p, { vx: r.vx, vy: r.vy }) : p))); t.score += (count(sim2, side) - count(after, side)) * 6 - (count(sim2, 1 - side) - count(after, 1 - side)) * 3; }
      }
      tried.sort((a, b) => b.score - a.score);
    }
    const best = tried[0];
    if (quick) return { i: best.i, vx: Math.cos(best.ang) * MAXV * best.pw, vy: Math.sin(best.ang) * MAXV * best.pw };
    const a2 = best.ang + (Math.random() - 0.5) * 2 * Lv.angle, pw2 = Math.min(1, best.pw * (1 + (Math.random() - 0.5) * Lv.power));
    return { i: best.i, vx: Math.cos(a2) * MAXV * pw2, vy: Math.sin(a2) * MAXV * pw2 };
  }

  /* ---------- 화면 ---------- */
  const COLOR = [{ rim: '#1E7A4F', ink: '#1E7A4F' }, { rim: '#C9343A', ink: '#C9343A' }];
  function drawPiece(ctx, p, sel) {
    const k = COLOR[p.s], scale = p.fall ? Math.max(0.1, 1 - p.fall / 18) : 1, r = p.r * scale;
    ctx.globalAlpha = p.fall ? Math.max(0, 1 - p.fall / 18) : 1;
    if (r > 4) {
      ctx.globalAlpha = p.fall ? Math.max(0, 1 - p.fall / 18) : 1;
      Bd.janggiPiece(ctx, p.x, p.y, Math.max(5, r * 0.98), KO[p.t][p.s], p.s === 0 ? '#11603A' : '#B21F2A', sel);
      ctx.globalAlpha = 1; return;
    }
    Bd.disc(ctx, p.x + 2, p.y + 3, r + 1, 'rgba(0,0,0,.25)', { shine: false, px: 2 });
    Bd.disc(ctx, p.x, p.y, r + 2, k.rim, { shine: false, px: 2 });
    Bd.disc(ctx, p.x, p.y, r, sel ? '#FFE9A0' : '#F6EEDB', { rim: '#C8B994', px: 2, light: '#FFFCF2' });
    if (r > 6) Bd.label(ctx, KO[p.t][p.s], p.x, p.y + 1, Math.round(r * 1.22), k.ink, 900, 'hanja');
    ctx.globalAlpha = 1;
  }
  function drawScene(ctx, ps, aim) {   // 예전 2D 나무판
    const GP = window.GoPixel, bg = GP.img('bd_alkkagi.jpg'), tb = GP.img('table');
    if (GP.ok(bg)) { ctx.save(); ctx.imageSmoothingEnabled = true; GP.cover(ctx, bg, 0, 0, W, H); ctx.fillStyle = 'rgba(30,16,4,.35)'; ctx.fillRect(OX + L + 8, T + 10, R - L, BOT - T); ctx.restore(); }   // v206 한옥 방 (Gemini)
    else if (GP.ok(tb)) { ctx.save(); ctx.imageSmoothingEnabled = false; const iw = tb.naturalWidth, ih = tb.naturalHeight; ctx.drawImage(tb, iw * 0.3, ih * 0.3, iw * 0.4, ih * 0.4 * H / W * (iw / ih) * 1, 0, 0, W, H); ctx.fillStyle = 'rgba(12,8,20,.25)'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    else { ctx.fillStyle = '#1A2144'; ctx.fillRect(0, 0, W, H); }
    ctx.save(); ctx.translate(OX, 0);
    Bd.wood(ctx, L, T, R - L, BOT - T);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(L + 4, BOT, R - L, 4); ctx.fillRect(R, T + 4, 4, BOT - T);
    for (let j = 0; j < 10; j++) Bd.line(ctx, 40, 40 + j * 46.7, 380, 40 + j * 46.7, 'rgba(90,58,26,.45)', 1);
    for (let i = 0; i < 9; i++) Bd.line(ctx, 40 + i * 42.5, 40, 40 + i * 42.5, 460, 'rgba(90,58,26,.45)', 1);
    ps.filter(p => p.alive).forEach(p => drawPiece(ctx, p, aim && aim.p === p));
    if (aim && aim.pow > 0.05) {
      const p = aim.p, len = 30 + aim.pow * 110, ex = p.x + Math.cos(aim.ang) * len, ey = p.y + Math.sin(aim.ang) * len;
      const n = Math.floor(len / 10);
      for (let k = 1; k <= n; k++) { ctx.fillStyle = k / n > 0.8 ? '#FF5A5F' : '#FFD23F'; const t = k / n; ctx.fillRect(p.x + (ex - p.x) * t - 3, p.y + (ey - p.y) * t - 3, 6, 6); }
      ctx.fillStyle = '#FFD23F'; ctx.fillRect(L, H - 12, (R - L) * aim.pow, 6);
    }
    ctx.restore();
  }

  /* ---------- 3D 달밤 연못 부르기 ---------- */
  const PREF = 'gogogogo.alkkagi3d';
  const pref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(PREF) || '{}'); if (v === undefined) return o[k]; o[k] = v; localStorage.setItem(PREF, JSON.stringify(o)); } catch (e) { /* noop */ } return v; };
  let glOk = null, pondP = null;
  const canGL = () => { if (glOk == null) { try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); glOk = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { glOk = false; } } return glOk; };
  const loadPond = () => pondP || (pondP = new Promise((res, rej) => {
    if (window.GoAkPond) return res(window.GoAkPond); const sc = document.createElement('script'); sc.src = SRC.replace(/game\.js/, 'pond.js') || 'games/board/alkkagi/pond.js';
    sc.onload = () => (window.GoAkPond ? res(window.GoAkPond) : rej(new Error('pond'))); sc.onerror = () => rej(new Error('pond')); document.head.appendChild(sc);
  }).then(Z => Z.load().then(T3 => [Z, T3])).catch(e => { pondP = null; throw e; }));
  // 컴퓨터 생각을 뒤에서 (생각하는 동안 3D 화면이 멈추지 않게). 못 만들면 예전처럼 바로 계산
  function brain() {
    let w = null, id = 0, cb = null, args = null;
    const local = () => { const c = cb, a = args; cb = null; if (c) c(aiShot(a[0], 1, a[1])); };
    try {
      const code = 'self.window=self;self.GoGames={};self.GO_AI_TIME=' + (+window.GO_AI_TIME || 1) + ';self.GoBoard={step:' + Bd.step.toString().replace(/^step/, 'function') + ',deadline:' + Bd.deadline.toString().replace(/^deadline/, 'function') + '};importScripts(' + JSON.stringify(SRC) + ');onmessage=function(e){postMessage({id:e.data.id,s:GoGames.alkkagi.aiShot(e.data.ps,1,e.data.lv)})};';
      const u = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); w = new Worker(u); URL.revokeObjectURL(u);
      w.onmessage = e => { if (e.data.id !== id || !cb) return; const c = cb; cb = null; c(e.data.s); };
      w.onerror = () => { try { w.terminate(); } catch (e) { /* noop */ } w = null; if (cb) local(); };
    } catch (e) { w = null; }
    return { ask(ps, lv, f) { id++; cb = f; args = [ps, lv]; if (w) w.postMessage({ id, ps, lv }); else setTimeout(local, 30); }, drop() { id++; cb = null; }, close() { cb = null; if (w) w.terminate(); w = null; } };
  }
  // 쏘기 전에 미리 굴려 보기: 누가 언제 떨어지는지 (3D 카메라가 미리 준비 · 규칙에는 쓰지 않음)
  function foresee(ps, i, vx, vy) {
    const q = clone(ps), falls = []; q[i].vx = vx; q[i].vy = vy; const was = q.map(p => !p.alive || p.fall > 0); let n = 0;
    while (step(q) && n++ < 900) q.forEach((p, k) => { if (p.fall && !was[k]) { was[k] = true; falls.push({ i: k, step: n, x: p.x, y: p.y }); } });
    return { falls, over: !count(q, 0) || !count(q, 1) };
  }

  window.GoGames.alkkagi = {
    id: 'alkkagi', size: [W, H], initial, step, simulate, aiShot, count,
    thumb(ctx, w, h) {
      ctx.fillStyle = '#1A2144'; ctx.fillRect(0, 0, w, h); Bd.wood(ctx, 8, 8, w - 16, h - 16);
      [[40, 110, 'C', 0], [90, 100, 'K', 0], [150, 40, 'C', 1], [190, 70, 'S', 1], [120, 50, 'H', 1]].forEach(([x, y, t, s]) => drawPiece(ctx, { x, y, r: RAD[t] * 0.9, t, s, fall: 0 }));
      for (let k = 1; k <= 5; k++) { ctx.fillStyle = '#FFD23F'; ctx.fillRect(90 + k * 9, 100 - k * 9, 5, 5); }
    },
    create(canvas, hooks) {
      const ctx = window.GoPixel.setup(canvas, W, H), clock = window.GoPixel.clock();
      let log = [];   // v62 기보 [알 번호, vx, vy]
      let ps = initial(), turn = 0, mode = 'ai', level = 'normal', aim = null, rolling = false, over = false, shots = 0, raf = 0, timer = 0;
      // v32 온라인 (학생 의견 '다른 기기로 2인 하게 해 주세요'): side = 내 자리(0 초 · 1 한), 튕긴 알과 속도만 보내고 두 기기가 똑같이 굴림.
      //   알이 멈추면 튕긴 쪽 기기가 최종 위치(sync)를 보내 맞춤 (계산이 같아도 혹시 모를 차이를 없앰)
      let side = 0, waitSync = false, pendingSync = null;
      let run = null;   // 굴러가는 중: { acc 남은 걸음, mine 내가 쏨, foe·own 떨어진 수 }
      let pond = null, pondReady = null, gone = false, started = false, tk = 0, ai = null, overT = null, banner = null, who = { name: ['', ''], av: [null, null] }, fitT = 0;
      const VIEWS = [['far', '기본'], ['top', '위에서'], ['low', '낮게'], ['side', '비스듬히']]; let viewI = Math.max(0, VIEWS.findIndex(v => v[0] === pref('view')));
      const name = s => (s === 0 ? '초' : '한');
      const online = () => mode === 'online';
      const send = m => { if (online() && hooks.onMove) hooks.onMove(m); };
      const human = () => !over && !rolling && !waitSync && (mode === 'local' || (online() ? turn === side : turn === 0));
      const draw = () => { if (pond) { pond.turn(started && human() ? turn : -1); return; } drawScene(ctx, ps, aim); };   // 3D 는 스스로 계속 그림
      function turnText() {
        if (over) return;
        const w = rolling || waitSync ? '알이 굴러가는 중…' : online() ? (turn === side ? '내 차례 (' + name(turn) + ') · 알을 당겼다 놓으세요' : '상대 차례… (' + name(turn) + ')') : mode === 'ai' ? (turn === 0 ? '내 차례 (초) · 알을 당겼다 놓으세요' : '컴퓨터가 조준 중… (한)') : name(turn) + ' 차례 · 알을 당겼다 놓으세요';
        hooks.onTurn({ text: w + ` · 남은 알 초 ${count(ps, 0)} : 한 ${count(ps, 1)}`, side: turn });
      }
      const snap = () => ps.map(p => [p.x, p.y, p.vx, p.vy, p.alive ? 1 : 0, p.fall || 0]);
      function applySnap(a) { a.forEach((v, k) => { const p = ps[k]; if (!p) return; p.x = v[0]; p.y = v[1]; p.vx = v[2]; p.vy = v[3]; p.alive = !!v[4]; p.fall = v[5]; }); if (pond) pond.pose(ps); }

      /* ----- 3D 켜고 끄기 ----- */
      const buttons = () => { if (gone) return; hooks.onButtons(!canGL() ? [] : pond ? [{ id: 'v2d', label: '2D로 보기' }, { id: 'view', label: '시점 · ' + VIEWS[viewI][1] }, { id: 'fx', label: '이펙트 · ' + (pref('simple') ? '간단히' : '화려하게') }, { id: 'sfx', label: '효과음 ' + (pond.sfx.muted() ? '켜기' : '끄기') }] : [{ id: 'v3d', label: pondReady ? '3D 준비 중…' : '3D로 보기', disabled: !!pondReady }]); };
      function open3d() {
        if (pond || pondReady || !canGL()) return; let live = true; pondReady = { stop() { live = false; } }; buttons();
        loadPond().then(([Z, THREE]) => {
          if (!live || gone) return; let v;
          try { v = Z.create({ THREE, w: W, h: H, px: canvas.width, onFrame: paint3d, onStep: advance, onSlow: () => { close3d(); if (hooks.onToast) hooks.onToast('이 기기에서는 3D가 느려서 2D로 바꿨어요'); }, onLost: () => close3d() }); } catch (e) { glOk = false; pondReady = null; buttons(); draw(); return; }
          cancelAnimationFrame(raf); aim = null; pond = v; pondReady = null; v.simple(!!pref('simple')); v.view(VIEWS[viewI][0]); fit3d(); v.side(online() ? side : 0); v.reset(ps); v.idle(!started); canvas.style.imageRendering = 'auto'; buttons(); draw();
        }).catch(() => { if (!live || gone) return; pondReady = null; buttons(); if (hooks.onToast) hooks.onToast('3D를 불러오지 못해 2D로 보여 드려요'); });
      }
      function close3d() {   // 2D 로 · 굴러가던 알은 2D 에서 이어서 굴러감
        if (pondReady) { pondReady.stop(); pondReady = null; } if (!pond) { buttons(); return; }
        const v = pond; pond = null; aim = null; v.destroy(); canvas.style.imageRendering = ''; buttons(); draw(); if (pull) pull.go(); if (run) roll2d(); if (overT) overT();
      }
      const fit3d = () => { const pw = canvas.parentElement ? canvas.parentElement.clientWidth : 0, cw = canvas.clientWidth; pond.fit(pw && cw && pw < cw * 0.96 ? pw / cw : 1); };

      /* ----- 3D 그림 위에 얹는 글자: 남은 알 · 힘 · 딱! 쾅! · 더블 아웃 ----- */
      const JUA = '"Jua", "Noto Sans KR", sans-serif', TC = ['#3DFFA2', '#FF7A74'];
      function pop(text, x, y, size, fill, rot, sc) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(sc || 1, sc || 1); ctx.font = '700 ' + size + 'px ' + JUA; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.26; ctx.strokeStyle = '#1D1238'; ctx.strokeText(text, 0, 0); ctx.fillStyle = fill; ctx.fillText(text, 0, 0); ctx.restore(); }
      function plate(s, right, x0, x1) {   // 남은 알 판
        const w = 138, h = 40, x = right ? x1 - w : x0, y = 9, on = !over && turn === s, AV = window.GoAvatar, av = who.av[s], n = count(ps, s);
        ctx.fillStyle = 'rgba(24,14,52,.82)'; ctx.strokeStyle = on ? '#FFD23F' : TC[s]; ctx.lineWidth = on ? 3 : 1.5; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, 12); else ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
        if (av && AV) { ctx.save(); ctx.beginPath(); ctx.rect(x, y - 8, w, h + 6); ctx.clip(); const sc = 1.9, ax = right ? x + w - 38 : x + 4; if (right) { ctx.translate(ax * 2 + 18 * sc, 0); ctx.scale(-1, 1); } try { AV.draw(ctx, av, ax, y + 1, sc, { breathe: true, hold: who.hold[s] }); } catch (e) { /* noop */ } ctx.restore(); }
        const tx = right ? x + 10 : x + w - 10; ctx.textAlign = right ? 'left' : 'right'; ctx.textBaseline = 'middle'; ctx.font = '700 11px ' + JUA; ctx.fillStyle = '#FFFFFF'; let nm = name(s) + (who.name[s] ? ' · ' + who.name[s] : ''); while (nm.length > 3 && ctx.measureText(nm).width > 84) nm = nm.slice(0, -2) + '…'; ctx.fillText(nm, tx, y + 11);
        ctx.font = '700 21px ' + JUA; ctx.fillStyle = TC[s]; ctx.fillText(n + '알', tx, y + 28);
      }
      function paint3d() {
        if (!pond || gone) return; const now = performance.now(); if (now - fitT > 700) { fitT = now; fit3d(); }
        ctx.imageSmoothingEnabled = true; ctx.drawImage(pond.canvas, 0, 0, W, H); if (!started) return;
        const ci = pond.cine(), fl = pond.flash(); if (fl > 0.03) { ctx.fillStyle = 'rgba(255,240,205,' + (fl * 0.3).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
        const vw = canvas.parentElement && canvas.parentElement.clientWidth < canvas.clientWidth * 0.96 ? W * canvas.parentElement.clientWidth / canvas.clientWidth : W, x0 = (W - vw) / 2 + 9, x1 = W - x0;
        if (ci > 0.01) { const b = 34 * ci; ctx.fillStyle = '#0B0620'; ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); }
        if (ci < 0.98) { ctx.save(); ctx.globalAlpha = 1 - ci; const me = online() ? side : 0; plate(me, false, x0, x1); plate(1 - me, true, x0, x1); pop(shots + ' / ' + MAX_SHOTS, W / 2, 20, 14, '#FFE9A8'); ctx.restore(); }
        pond.pops().forEach(p => { if (!p.at.ok) return; const k = p.t / 0.7, s = k < 0.14 ? 0.4 + k / 0.14 * 0.85 : 1.25 - Math.min(0.25, (k - 0.14) * 1.2); ctx.save(); ctx.globalAlpha = Math.min(1, (1 - k) * 3); pop(p.text, p.at.x, p.at.y, 18 + p.pw * 26, p.pw > 0.6 ? '#FF6A3A' : '#FFD23F', p.r, s); ctx.restore(); });
        if (aim && aim.pow > 0.05) {
          const w = Math.min(280, vw - 70), x = (W - w) / 2, y = H - 25, g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#FFE27A'); g.addColorStop(0.6, '#FF9A2E'); g.addColorStop(1, '#FF3B22'); ctx.fillStyle = '#1D1238'; ctx.fillRect(x - 4, y - 4, w + 8, 20); ctx.fillStyle = '#5A3A9A'; ctx.fillRect(x, y, w, 12); ctx.fillStyle = g; ctx.fillRect(x, y, w * aim.pow, 12);
          const full = aim.pow > 0.97; pop(full ? '힘 최대!' : '힘 ' + Math.round(aim.pow * 100), W / 2, y - 16, full ? 20 : 15, full ? '#FFF06A' : '#FFE9A8', 0, full ? 1 + Math.sin(now / 45) * 0.05 : 1);
        }
        if (banner) { const t = (now - banner.t0) / 1000, LT = banner.lt; if (t > LT) banner = null; else { const by = H * (0.27 + 0.5 * ci); const s = t < 0.16 ? 2.1 - t / 0.16 * 1.1 : 1 + Math.sin(Math.min(1, (t - 0.16) * 5) * Math.PI) * 0.06; ctx.save(); ctx.globalAlpha = Math.min(1, t * 9, (LT - t) * 3.5); pop(banner.text, W / 2, by, Math.min(banner.size, (vw - 30) / banner.text.length * 1.25), banner.color, -0.045, s); if (banner.sub) pop(banner.sub, W / 2, by + 36, 18, '#FFFFFF', -0.045, 1); ctx.restore(); } }
      }
      function say(text, color, size, sub, lt) { banner = { lt: lt || 1.5, text, color, size: size || 44, sub, t0: performance.now() }; }
      function fell(k) {   // 알이 판을 벗어난 순간
        if (!run || !pond) return; const p = ps[k], foe = p.s !== run.s, mineShot = mode === 'local' || run.s === (online() ? side : 0);
        if (foe) { run.foe++; const n = run.foe, T1 = ['', '한 알 아웃!', '더블 아웃!!', '트리플 아웃!!!', '쿼드라 아웃!!!!'][n] || n + '알 아웃!!!!!'; if (mineShot) { say(T1, n > 2 ? '#FF7A3A' : '#FFD23F', 40 + n * 4, p.t === 'K' ? '왕이 풍덩!' : ''); pond.sfx.play(p.t === 'K' ? 'gong' : 'combo', n); } else { say(n > 1 ? '내 알 ' + n + '개가 풍덩!' : p.t === 'K' ? '내 왕이 풍덩!' : '내 알이 풍덩!', '#FF8FB0', 36); pond.sfx.play('oops'); } } else { run.own++; if (!run.foe) say(mineShot ? '앗, 내 알이!' : '상대 알이 스스로 풍덩!', mineShot ? '#FF8FB0' : '#7DFFC4', 36); if (mineShot) pond.sfx.play('oops'); }
      }

      /* ----- 쏘기 ----- */
      let pull = null;   // 컴퓨터·온라인 상대가 당기는 모습 (3D 에서만 잠깐 보여 줌)
      function pullThen(i, vx, vy, ms, cb) {
        if (!pond) return cb(); const pow = Math.min(1, Math.hypot(vx, vy) / MAXV), ang = Math.atan2(vy, vx), t0 = performance.now(), my = tk; rolling = true; pond.turn(-1);
        const me = pull = { go() { if (pull !== me) return; pull = null; cancelAnimationFrame(raf); if (pond) pond.aim(null); if (my !== tk || over || gone) return; cb(); } };
        const tick = () => { if (pull !== me) return; if (my !== tk || !pond) { pull = null; return; } const k = Math.min(1, (performance.now() - t0) / ms), e = Math.min(1, k / 0.75), w = 1 - Math.pow(1 - e, 3); pond.aim({ i, ang: ang + (1 - w) * 0.35, pow: pow * w }); if (k < 1) raf = requestAnimationFrame(tick); else me.go(); }; raf = requestAnimationFrame(tick);
      }
      function shoot(i, vx, vy, fromRemote) {
        if (online() && !fromRemote) send({ i, vx, vy, n: shots });
        log.push([i, Math.round(vx * 1000) / 1000, Math.round(vy * 1000) / 1000]);
        if (pond) pond.launch(i, Math.min(1, Math.hypot(vx, vy) / MAXV), foresee(ps, i, vx, vy));
        ps[i].vx = vx; ps[i].vy = vy; rolling = true; shots++; run = { acc: 0, mine: !online() || !fromRemote, s: ps[i].s, foe: 0, own: 0 }; turnText();
        if (!pond) roll2d();
      }
      // 물리는 1초에 120걸음 (화면이 빠른 모니터에서도 같은 빠르기). 3D 는 pond 가, 2D 는 roll2d 가 시간을 넘겨 줌
      function advance(dt) {
        if (!run) return; run.acc += dt * 120; let moving = true;
        while (run.acc >= 1 && moving) { run.acc -= 1; const out = pond ? ps.map(p => p.fall) : null; moving = step(ps, pond ? pond.hit : null); if (out) { pond.pose(ps); ps.forEach((p, k) => { if (p.fall && !out[k]) fell(k); }); } }
        if (!pond) draw(); if (!moving) settled();
      }
      function roll2d() { let last = 0; cancelAnimationFrame(raf); const loop = t => { if (!run || pond) return; const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60; last = t; raf = requestAnimationFrame(loop); advance(dt); }; raf = requestAnimationFrame(loop); }
      function settled() {
        const mineShot = run.mine; run = null; rolling = false; if (!pond) cancelAnimationFrame(raf); else pond.settle();
        if (!online()) return next();
        if (mineShot) { send({ sync: snap(), n: shots }); return next(); }
        if (pendingSync && pendingSync.n === shots) { applySnap(pendingSync.sync); pendingSync = null; draw(); return next(); }
        waitSync = true; turnText(); draw();   // 상대 기기의 최종 위치를 기다림
      }
      function next() {
        const a = count(ps, 0), b = count(ps, 1);
        if (!a || !b) return end(!a && !b ? -1 : a ? 0 : 1, !a && !b ? '양쪽 알이 모두 떨어졌어요 — 무승부' : name(a ? 0 : 1) + ' 승! 상대 알을 모두 떨어뜨렸어요', true);
        if (shots >= MAX_SHOTS) return end(a === b ? -1 : a > b ? 0 : 1, `${MAX_SHOTS}번 판정: 초 ${a}알 · 한 ${b}알 — ` + (a === b ? '무승부' : name(a > b ? 0 : 1) + ' 승'), true);
        turn = 1 - turn; turnText(); draw();
        if (mode === 'ai' && turn === 1) {
          const my = tk, go = s => { if (my !== tk || over || gone || !s) return; pullThen(s.i, s.vx, s.vy, 850, () => shoot(s.i, s.vx, s.vy)); };
          timer = Bd.think(() => { if (pond) { ai = ai || brain(); ai.ask(clone(ps), level, go); } else go(aiShot(ps, 1, level)); }, 600);
        }
      }
      function end(w, msg, show) {
        over = true; run = null; pull = null; rolling = false; clock.stop(); draw(); if (ai) ai.drop();
        hooks.onTurn({ text: msg, side: -1 });
        const res = { winner: w, message: msg, moves: shots, duration_sec: clock.sec(), extra: { shots, left0: count(ps, 0), left1: count(ps, 1) }, record: { side, moves: log.slice() } };
        const tell = () => { overT = null; hooks.onOver(res); };
        if (!pond) return tell(); pond.aim(null); pond.turn(-1);
        if (!show) return tell();   // 기권·상대 나감은 바로
        overT = tell; const lose = (mode === 'ai' && w === 1) || (online() && w === 1 - side); setTimeout(() => { if (overT === tell && pond) say(w < 0 ? '무승부!' : lose ? '아쉬워요!' : mode === 'local' ? name(w) + ' 승리!' : '승리!', w < 0 ? '#FFD23F' : lose ? '#FFB0C8' : '#FFE27A', 58, w < 0 ? '' : name(w) + ' ' + count(ps, w) + '알 남음', 2.6); }, 700);
        pond.finale(w).then(() => { if (overT === tell) tell(); });   // 화면을 나가면 destroy 가 바로 알림
      }
      let grab = null;
      const off = Bd.pointer(canvas, W, H, (t, x, y) => {
        const sx0 = x, sy0 = y; if (pond && t !== 'leave') { const g = pond.ground(x, y, 0.2); x = g.x; y = g.y; } else x -= OX;
        if (t === 'down' && (aim || grab)) return;   // 두 번째 손가락은 무시
        if (t === 'down') {
          if (human() && started) { let p = null, bd = 1e9; ps.forEach(q => { if (!q.alive || q.fall || q.s !== turn) return; const d = Math.hypot(q.x - x, q.y - y); if (d <= q.r + (pond ? 9 : 6) && d < bd) { bd = d; p = q; } }); if (p) { aim = { p, i: ps.indexOf(p), sx: x, sy: y, ang: 0, pow: 0 }; if (pond) pond.aim(aim); draw(); return; } }
          if (pond) grab = [sx0, sy0];   // 빈 곳을 끌면 돌려 보기
        } else if (t === 'move' && aim) {
          const dx = aim.sx - x, dy = aim.sy - y, d = Math.hypot(dx, dy);
          aim.ang = Math.atan2(dy, dx); aim.pow = Math.min(1, d / 120); if (pond) pond.aim(aim); draw();
        } else if (t === 'move' && grab && pond) { pond.orbit(sx0 - grab[0], sy0 - grab[1]); grab = [sx0, sy0]; } else if ((t === 'up' || t === 'leave') && aim) {
          const a = aim; aim = null; if (pond) pond.aim(null);
          if (t === 'up' && a.pow > 0.06 && human()) shoot(a.i, Math.cos(a.ang) * MAXV * a.pow, Math.sin(a.ang) * MAXV * a.pow);
          else draw();
        } else if (t !== 'move') grab = null;
      });
      draw(); Bd.whenHanja(() => { if (!gone) draw(); });
      const onImg = () => draw(); window.addEventListener('gogo:img', onImg);
      buttons(); if (pref('off') !== true) open3d();
      if (window.__GOGO_QA) window.__GOGO_QA.alkkagi = { ps: v => { if (v) { ps = v; if (pond) pond.reset(ps); draw(); } return ps; }, info: () => ({ turn, shots, rolling, over, waitSync, run: !!run }) };   // 시험용
      return {
        get state() { return over ? 'over' : 'playing'; },
        start(o) {
          if (overT) overT();   // 끝 장면 중에 다시 시작하면 앞 판 결과부터 저장
          cancelAnimationFrame(raf); clearTimeout(timer); tk++; pull = null; run = null; banner = null; grab = null; if (ai) ai.drop(); o = o || {}; mode = o.mode || 'ai'; level = o.level || 'normal';
          side = o.side || 0; waitSync = false; pendingSync = null; started = true;
          { const pl = Bd.players ? Bd.players(mode, o, side, 'alkkagi', level) : { av: [], name: [] }; who = { av: pl.av, name: pl.name.map(n => n || ''), hold: [{}, {}] }; }
          ps = initial(); log = []; turn = 0; shots = 0; rolling = false; over = false; aim = null;
          if (pond) { pond.still(); pond.aim(null); pond.side(online() ? side : 0); pond.reset(ps); pond.idle(false); }
          clock.reset(); clock.start(); hooks.onState('playing'); buttons(); draw(); turnText();
        },
        remote(m) {
          if (over || !m) return;
          if (m.resign) { cancelAnimationFrame(raf); rolling = false; return end(side, (m.left ? '상대가 나갔어요 · ' : name(1 - side) + ' 기권 · ') + name(side) + ' 승'); }
          if (m.sync) {
            if (waitSync && m.n === shots) { waitSync = false; applySnap(m.sync); draw(); next(); }
            else pendingSync = m;
            return;
          }
          if (m.i != null && !rolling && turn !== side && m.n === shots && ps[m.i]) pullThen(m.i, m.vx, m.vy, 520, () => shoot(m.i, m.vx, m.vy, true));
        },
        press(id) {
          if (id === 'resign' && !over) { cancelAnimationFrame(raf); clearTimeout(timer); tk++; aim = null; rolling = false; const loser = mode === 'ai' ? 0 : online() ? side : turn; send({ resign: 1 }); return end(1 - loser, name(loser) + ' 기권 · ' + name(1 - loser) + ' 승'); }
          if (id === 'v2d') { pref('off', true); return close3d(); }
          if (id === 'v3d') { pref('off', false); return open3d(); }
          if (id === 'view' && pond) { viewI = (viewI + 1) % VIEWS.length; pref('view', VIEWS[viewI][0]); pond.view(VIEWS[viewI][0]); return buttons(); }
          if (id === 'fx' && pond) { pref('simple', !pref('simple')); pond.simple(!!pref('simple')); return buttons(); }
          if (id === 'sfx' && pond) { pond.sfx.toggle(); return buttons(); }
        },
        togglePause() {}, action() {},
        destroy() { if (overT) try { overT(); } catch (e) { /* noop */ } gone = true; tk++; pull = null; run = null; if (pondReady) pondReady.stop(); if (ai) ai.close(); if (pond) { const v = pond; pond = null; v.destroy(); } window.removeEventListener('gogo:img', onImg); cancelAnimationFrame(raf); clearTimeout(timer); off(); }
      };
    }
  };
})();
