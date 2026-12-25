/*
 * gogo?gogo! — 닷지 (옛날 곰플레이어 숨은 게임 '닷지'처럼 총알 피하기)
 *  - 피하는 캐릭터 = 내 아바타. 화면 가장자리에서 총알이 나를 노리고 날아오고, 시간이 갈수록 많아짐 (settings.js)
 *  - 점수 = 버틴 시간 (0.01초). 혼자 · 한 기기 둘이서 · 온라인 둘이서
 *  - 둘이서·온라인 방식(sub): 'coop' 협동 = 한 명이라도 맞으면 바로 끝 / 'vs' 대결 = 먼저 맞는 사람이 짐 (같이 맞으면 무승부)
 *  - 온라인: 방장 기기가 총알을 계산해서 보냄(초당 10번). 손님은 자기 아바타를 직접 움직이고,
 *    자기 화면의 총알에 맞았는지 직접 판단해서 방장에게 알림 (끊김 때문에 억울하게 맞지 않게)
 */
(function () {
  'use strict';
  const PX = window.GoPixel, AV = window.GoAvatar;
  let S = null;   // GoSport 는 이 파일보다 늦게 읽혀서 create() 때 가져옴
  const W = 480, H = 480, STEP = 1 / 60, SNAP_MS = 100, POS_MS = 50;
  const cfg = () => window.GoSettings.get('dodge') || {};
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const RING = ['#FF5A5F', '#4C7DFF'];
  const fmtT = t => t.toFixed(2) + '초';

  // v206 크리스마스 (12월 이벤트): 오로라 밤하늘 배경 · 내리는 눈 · 금빛 별(노랑) · 빨간 장식 방울(빨강) · 산타 모자
  //  노랑에 맞으면 버틴 시간이 기록됨 · 빨강에 맞으면 그 판은 기록·포인트 없음 (규칙·맞는 범위는 그대로)
  const XMAS = true;
  const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 97.13) % W, y: (i * 53.71) % H, s: (i % 3) + 1, v: 6 + (i % 5) * 4, ph: i * 0.7 }));
  function drawBg(ctx, t) {
    ctx.fillStyle = '#05070F'; ctx.fillRect(0, 0, W, H);
    const sp = PX.img(XMAS ? 'xmas_sky.jpg' : 'space.jpg');
    if (PX.ok(sp)) { ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(sp, 0, 0, W, H); ctx.fillStyle = XMAS ? 'rgba(5,7,25,.38)' : 'rgba(5,7,15,.25)'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (XMAS) {   // 천천히 내리는 눈
      STARS.forEach(st => { const y = (st.y + t * (st.v * 1.6)) % H, x = (st.x + Math.sin(t * 0.8 + st.ph) * 8 + W) % W; ctx.globalAlpha = 0.35 + st.s * 0.18; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x, y, st.s * 0.9 + 0.4, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1; return;
    }
    STARS.forEach(st => { const y = (st.y + t * st.v) % H; ctx.fillStyle = st.s === 3 ? '#C8D0FF' : st.s === 2 ? '#7880B8' : '#3E4470'; ctx.fillRect(st.x | 0, y | 0, st.s === 3 ? 2 : 1, st.s === 3 ? 2 : 1); });
  }
  const BUL = {};
  function bulletDraw(ctx, b) {
    const v = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v, L = Math.min(24, 8 + v * 0.06);
    const tg = ctx.createLinearGradient(b.x, b.y, b.x - ux * L, b.y - uy * L);
    if (b.k) { tg.addColorStop(0, 'rgba(255,90,90,.8)'); tg.addColorStop(0.5, 'rgba(255,64,72,.32)'); tg.addColorStop(1, 'rgba(255,64,72,0)'); }
    else { tg.addColorStop(0, 'rgba(255,246,190,.95)'); tg.addColorStop(0.5, 'rgba(255,210,63,.38)'); tg.addColorStop(1, 'rgba(255,210,63,0)'); }
    ctx.strokeStyle = tg; ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - ux * L, b.y - uy * L); ctx.stroke();
    if (XMAS && !b.k) { ctx.fillStyle = 'rgba(255,255,255,.7)'; const q = (b.x * 7 + b.y * 3) % 1 < 0.5; ctx.fillRect(Math.round(b.x - ux * L * 0.6) + (q ? 1 : -1), Math.round(b.y - uy * L * 0.6), 2, 2); }   // 별가루
    ctx.drawImage(bulletImg(b.k), Math.round(b.x - 7), Math.round(b.y - 7));
  }
  function bulletImg(k) {
    k = k ? 1 : 0; if (BUL[k]) return BUL[k];
    const c = document.createElement('canvas'); c.width = c.height = 14; const g = c.getContext('2d');
    if (!XMAS) {
      const col = ['#FFD23F', '#FF4048'][k];
      g.fillStyle = k ? 'rgba(255,64,72,.32)' : 'rgba(255,210,63,.25)'; g.beginPath(); g.arc(7, 7, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(7, 7, 3.6, 0, Math.PI * 2); g.fill(); g.fillStyle = '#FFFFFF'; g.fillRect(6, 6, 2, 2);
      return (BUL[k] = c);
    }
    if (!k) {   // 금빛 별 (빛 번짐 + 다섯 꼭지)
      const gl = g.createRadialGradient(7, 7, 0, 7, 7, 7); gl.addColorStop(0, 'rgba(255,240,160,.75)'); gl.addColorStop(1, 'rgba(255,210,63,0)'); g.fillStyle = gl; g.fillRect(0, 0, 14, 14);
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.2 : 5.4; g.lineTo(7 + Math.cos(a) * r, 7 + Math.sin(a) * r); } g.closePath();
      g.fillStyle = '#FFD23F'; g.fill(); g.strokeStyle = '#FFF6C8'; g.lineWidth = 0.8; g.stroke(); g.fillStyle = '#FFFFFF'; g.fillRect(6, 5, 2, 2);
    } else {   // 빨간 크리스마스 장식 방울 (금 뚜껑 + 반짝)
      const gl = g.createRadialGradient(7, 8, 0, 7, 8, 7); gl.addColorStop(0, 'rgba(255,90,100,.5)'); gl.addColorStop(1, 'rgba(255,64,72,0)'); g.fillStyle = gl; g.fillRect(0, 0, 14, 14);
      const bg = g.createRadialGradient(5.5, 6.5, 0.5, 7, 8, 4.6); bg.addColorStop(0, '#FF9AA0'); bg.addColorStop(0.45, '#F0343E'); bg.addColorStop(1, '#9A1420');
      g.fillStyle = bg; g.beginPath(); g.arc(7, 8, 4.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FFD23F'; g.fillRect(5.5, 2.4, 3, 1.8); g.fillStyle = '#C9A24A'; g.fillRect(6.5, 1.2, 1, 1.3);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(5, 6, 1.6, 1.6);
    }
    return (BUL[k] = c);
  }
  // 아바타 (발밑에 1P 빨강 · 2P 파랑 고리). x, y = 맞는 자리(가슴)
  function drawAvatar(ctx, av, x, y, slot, frame, blink, name) {
    if (blink) return;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 16, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = RING[slot] || RING[0]; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + 16, 10, 3.5, 0, 0, Math.PI * 2); ctx.stroke();
    const fo = frame && typeof frame === 'object' ? frame : null, tk = fo && fo.tk || 1, fl = fo && fo.face < 0 ? -1 : 1;
    if (fl < 0 || tk < 1) { ctx.save(); ctx.translate(Math.round(x), 0); ctx.scale(fl * tk, 1); ctx.translate(-Math.round(x), 0); }   // v220 왼쪽으로 가면 옆모습을 뒤집음 · 돌아설 때 살짝 좁아졌다 펴짐
    AV.draw(ctx, av, Math.round(x - 9), Math.round(y - 15), 1, fo ? fo : { frame });
    if (fl < 0 || tk < 1) ctx.restore();
    if (XMAS && !(av && window.GoAcc && GoAcc.HAT[av.hat])) santaHat(ctx, Math.round(x), Math.round(y - 15));
    if (name) { ctx.font = '700 11px Pretendard, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#05070F'; ctx.strokeText(name, x, y - 20); ctx.fillStyle = RING[slot] ? '#FFFFFF' : '#FFFFFF'; ctx.fillText(name, x, y - 20); }
  }

  function santaHat(ctx, cx, top) {   // v206 머리 위 작은 산타 모자 (그림만)
    ctx.fillStyle = '#E8333A'; ctx.beginPath(); ctx.moveTo(cx - 7, top + 3); ctx.lineTo(cx + 6, top + 3); ctx.lineTo(cx + 9, top - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#B81E2A'; ctx.fillRect(cx + 2, top - 1, 3, 3);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(cx - 8, top + 2, 15, 3); ctx.beginPath(); ctx.arc(cx + 9, top - 6, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  function thumbDraw(ctx, t) {
    drawBg(ctx, t);
    const av = (window.GameHub && window.GameHub.user && window.GameHub.user.avatar) || AV.normalize({});
    for (let i = 0; i < 26; i++) {   // 가운데로 몰려드는 총알
      const a = i * 2.39, r = 70 + (i * 37) % 160, im = bulletImg(i % 2);
      ctx.drawImage(im, W / 2 + Math.cos(a) * r - 6, H / 2 + Math.sin(a) * r - 6);
    }
    drawAvatar(ctx, av, W / 2, H / 2, 0, 0, false, '');
  }

  window.GoGames = window.GoGames || {};
  window.GoGames.dodge = {
    id: 'dodge', size: [W, H],
    thumb(ctx, w, h) {
      ctx.save(); ctx.fillStyle = '#05070F'; ctx.fillRect(0, 0, w, h);
      const k = Math.max(w / W, h / H) * 0.9; ctx.translate(w / 2, h / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
      thumbDraw(ctx, 0);
      ctx.restore();
      ctx.font = '22px "Jua", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#1D2340'; ctx.strokeText('피해라!', w / 2, h * 0.9); ctx.fillStyle = '#FFE45C'; ctx.fillText('피해라!', w / 2, h * 0.9);
    },
    create(canvas, hooks) {
      S = window.GoSport;
      const ctx = PX.setup(canvas, W, H), clock = PX.clock();
      let mode = 'ai', sub = 'coop', phase = 'idle', raf = 0, last = 0, acc = 0, pausedFrom = 'play';
      let P = [], B = [], FX = [], t = 0, readyT = 0, bgT = 0, nextSpawn = 0, net = null, result = null, seedR = Math.random, day = null, shot = 0;   // v429 day = 오늘의 도전 (js/today.js)
      const C = () => cfg();
      const online = () => mode === 'online', isHost = () => !online() || (net && net.host);
      const two = () => P.length > 1;

      /* ---------- 조작 ---------- */
      const KEYS = {
        KeyA: 'k0.left', KeyD: 'k0.right', KeyW: 'k0.up', KeyS: 'k0.down',
        ArrowLeft: 'k1.left', ArrowRight: 'k1.right', ArrowUp: 'k1.up', ArrowDown: 'k1.down',
        KeyP: 'pause', Escape: 'pause'
      };
      const input = S.keys(KEYS, a => { if (a === 'pause') togglePause(); });
      hooks.onTurn({ text: '방식을 골라 주세요', side: -1 });
      const touch = S.touchDevice();
      const ctl = (p, k) => p.ks.some(q => input.down['k' + q + '.' + k]);
      // 휴대폰: 화면을 끌면 그만큼 움직임 (손가락이 아바타를 가리지 않게). 한 기기 둘이서 = 왼쪽 반 1P · 오른쪽 반 2P
      const drags = {};
      const gpos = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height]; };
      const pd = e => {
        if (phase === 'paused') { togglePause(); return; }
        if (phase === 'idle' || phase === 'over') return;
        const [x, y] = gpos(e);
        const who = mode === 'local' ? P[x < W / 2 ? 0 : 1] : P.find(p => p.mine);
        if (!who) return;
        drags[e.pointerId] = { p: who, x, y }; e.preventDefault();
        try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* noop */ }
      };
      const pm = e => {
        const d = drags[e.pointerId]; if (!d) return;
        const [x, y] = gpos(e), p = d.p;
        if (p.alive && phase !== 'paused') { p.x = clamp(p.x + (x - d.x) * 1.3, 10, W - 10); p.y = clamp(p.y + (y - d.y) * 1.3, 16, H - 18); p.moving = 0.15; }
        d.x = x; d.y = y;
      };
      const pu = e => { delete drags[e.pointerId]; };
      canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm);
      ['pointerup', 'pointercancel'].forEach(ev => canvas.addEventListener(ev, pu));
      canvas.style.touchAction = 'none';

      /* ---------- 사람 ---------- */
      function mkPlayer(slot, name, av, ks, mine) {
        return { slot, name, av: av || AV.normalize({}), ks, mine, x: two0(slot), y: H / 2, alive: true, moving: 0, walk: 0, tx: null, ty: null, pend: 0 };
      }
      let nPlayers = 1;
      const two0 = slot => (nPlayers > 1 ? (slot ? W / 2 + 40 : W / 2 - 40) : W / 2);
      function movePlayer(p, dt) {
        if (!p.alive) return;
        let mx = 0, my = 0;
        if (ctl(p, 'left')) mx -= 1; if (ctl(p, 'right')) mx += 1; if (ctl(p, 'up')) my -= 1; if (ctl(p, 'down')) my += 1;
        if (mx || my) { const l = Math.hypot(mx, my), sp = C().moveSpeed || 170; p.x = clamp(p.x + mx / l * sp * dt, 10, W - 10); p.y = clamp(p.y + my / l * sp * dt, 16, H - 18); p.moving = 0.15; }
        if (p.moving > 0) { p.moving -= dt; p.walk += dt; }
      }
      const hitR = () => (C().hitR || 5) + (C().bulletR || 3);
      // v64 맞은 총알을 돌려줌 (없으면 null) — 빨강(k=1)이면 그 사람은 '기록 없음'
      // v207 선생님 11/24 충돌 점검: 총알이 한 번에 움직인 길(전 자리 → 지금 자리)과 몸 사이의 가장 가까운 거리로 판정
      //  (예전엔 지금 자리만 봐서, 1초에 20장 이하로 그려지는 느린 컴퓨터에서 빠른 총알이 몸을 건너뛰어 안 맞을 때가 있었음)
      const segD2 = (b, p) => { const ox = b.ox == null ? b.x : b.ox, oy = b.oy == null ? b.y : b.oy, vx = b.x - ox, vy = b.y - oy, L2 = vx * vx + vy * vy; let t = L2 ? ((p.x - ox) * vx + (p.y - oy) * vy) / L2 : 1; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = ox + vx * t - p.x, dy = oy + vy * t - p.y; return dx * dx + dy * dy; };
      const hitBy = p => B.find(b => segD2(b, p) < hitR() ** 2) || null;
      const hitMark = (p, b) => { p.red = !!(b && b.k); };

      /* ---------- 총알 (방장 · 혼자 · 한 기기가 계산) ---------- */
      const target = () => { const al = P.filter(p => p.alive); return al.length ? al[Math.floor(seedR() * al.length)] : { x: W / 2, y: H / 2 }; };
      function spawn() {
        if (day) seedR = day.rng(shot++);   // v429 몇 번째 총알인지로 정함 → 모두 같은 순서
        let x = 0, y = 0;
        for (let n = 0; n < 8; n++) {   // v397 시작하고 1초 동안은 바로 옆(120점 안)에서 나오지 않게 — 벽에 붙어 시작하면 0초에 맞던 것
          const side = Math.floor(seedR() * 4), u = seedR();
          x = side === 0 ? u * W : side === 1 ? W + 6 : side === 2 ? u * W : -6;
          y = side === 0 ? -6 : side === 1 ? u * H : side === 2 ? H + 6 : u * H;
          if (t >= 1 || !P.some(p => p.alive && Math.hypot(p.x - x, p.y - y) < 120)) break;
        }
        const tg = target(), aim = C().bulletAim == null ? 0.22 : C().bulletAim;
        const a = Math.atan2(tg.y - y, tg.x - x) + (seedR() * 2 - 1) * aim;
        const [s0, s1] = C().bulletSpeed || [100, 165], up = Math.min(C().speedUpMax || 2.2, 1 + t * (C().speedUpPerSec == null ? 0.015 : C().speedUpPerSec)), sp = (s0 + seedR() * (s1 - s0)) * up;   // 시간이 갈수록 빨라짐
        B.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, k: !day && seedR() < (C().redRatio == null ? 0.5 : C().redRatio) ? 1 : 0 });   // v64 빨간 총알 비율 · v429 오늘의 도전은 노란 총알만
      }
      const wantBullets = () => Math.min(C().bulletMax || 150, Math.floor((C().bulletStart || 12) + t * (C().bulletPerSec == null ? 1 : C().bulletPerSec)));
      function stepBullets(dt) {
        B.forEach(b => { b.ox = b.x; b.oy = b.y; b.x += b.vx * dt; b.y += b.vy * dt; });   // v207 지나온 길도 판정 (느린 컴퓨터에서 총알이 몸을 건너뛰지 않게)
        B = B.filter(b => b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);
        let n = 0; while (B.length < wantBullets() && n < 4) { spawn(); n++; }   // 한 번에 조금씩 (한꺼번에 몰려오지 않게)
      }
      function boom(x, y, col) { for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 160; FX.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6 + Math.random() * 0.5, c: i % 3 ? col : '#FFFFFF' }); } }

      function step(dt) {
        bgT += dt;
        if (phase === 'ready') { readyT -= dt; P.forEach(p => movePlayer(p, dt)); if (readyT <= 0) { phase = 'play'; clock.start(); status(); } }
        else if (phase === 'play') {
          t += dt;
          P.forEach(p => { if (p.local) movePlayer(p, dt); else if (p.tx != null) { const k = Math.min(1, dt * 14); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; } });
          stepBullets(dt);
          if (!window.__GOGO_QA || !window.__GOGO_QA.dodgeGod) {
            const dead = P.filter(p => { if (!p.alive || !p.local) return false; const b = hitBy(p); if (b) hitMark(p, b); return !!b; });
            if (dead.length) { dead.forEach(p => { p.alive = false; boom(p.x, p.y, RING[p.slot] || '#FFD23F'); }); decide(); }
          }
        }
        stepFx(dt);
      }
      function stepFx(dt) { FX.forEach(f => { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.96; f.vy *= 0.96; f.life -= dt; }); FX = FX.filter(f => f.life > 0); }

      // 누가 맞았는지로 끝낼지 정함 (방장 · 혼자 · 한 기기)
      function decide() {
        if (phase !== 'play') return;
        const dead = P.filter(p => !p.alive).map(p => p.slot);
        if (!dead.length) return;
        if (!two() || sub === 'coop' || dead.length >= P.length || sub === 'vs') end(dead);
      }
      function end(dead) {
        if (net && net.host) send({ k: 'end', t: Math.round(t * 100), dead, red: P.filter(p => p.red).map(p => p.slot) });
        finish(dead);
      }

      /* ---------- 끝 ---------- */
      function timePoints(sec) { let pt = 0; (C().timePoints || []).forEach(([s, p]) => { if (sec >= s) pt = p; }); return pt; }
      function finish(dead) {
        if (phase === 'over') return;
        phase = 'over'; clock.stop();
        P.forEach(p => { if (dead.includes(p.slot) && p.alive) { p.alive = false; boom(p.x, p.y, RING[p.slot]); } });
        const sec = Math.round(t * 100) / 100, me = P.find(p => p.mine) || P[0];
        // v64 빨간 총알에 맞아 끝났으면 이 판은 기록(버틴 시간·랭킹)과 시간 포인트가 없음
        const voided = P.some(p => dead.includes(p.slot) && p.red), score = voided ? 0 : Math.round(t * 100);
        let title, message, win, winner, points = 0;
        if (!two()) { title = voided ? '빨간 총알! 기록 없음' : fmtT(sec) + ' 버텼어요!'; message = voided ? fmtT(sec) + ' 버텼지만 빨간 총알에 맞아서 기록이 남지 않아요' : '노란 총알에 맞음 · ' + fmtT(sec) + ' 버텼어요'; win = !voided && sec >= 10; winner = win ? 0 : 1; points = voided ? 0 : timePoints(sec); }
        else if (sub === 'coop') {
          const goal = C().coopGoal || 30;
          title = voided ? '빨간 총알! 기록 없음' : '둘이서 ' + fmtT(sec) + '!'; message = '협동 · ' + P.filter(p => dead.includes(p.slot)).map(p => p.name + (p.red ? '(빨강)' : '(노랑)')).join(', ') + ' 맞아서 끝 · 같이 ' + fmtT(sec) + ' 버텼어요' + (voided ? ' · 빨간 총알이라 기록 없음' : '');
          win = !voided && sec >= goal; winner = win ? 0 : 1; points = online() && !voided ? timePoints(sec) : 0;
        } else {
          const alive = P.filter(p => !dead.includes(p.slot));
          if (alive.length === 1) { const w = alive[0]; winner = w.slot; title = w.name + ' 승리!'; message = '대결 · ' + P.find(p => p !== w).name + (P.find(p => p !== w).red ? ' 빨간 총알에' : ' 노란 총알에') + ' 먼저 맞음 · ' + fmtT(sec) + (voided ? ' · 시간 기록은 없음' : ''); }
          else { winner = -1; title = '무승부!'; message = '대결 · 둘이 같이 맞았어요 · ' + fmtT(sec); }
          win = online() ? winner === me.slot : undefined; points = online() && win ? ((C().points || {}).win || 2) : 0;
        }
        result = { title, sec, red: voided };
        hooks.onTurn({ text: title, side: -1 });
        hooks.onOver({ winner, win: mode === 'local' ? undefined : !!win, score, points, title, message, duration_sec: Math.round(sec), extra: { sub: two() ? sub : 'solo', time: sec, players: P.length, red: voided ? 1 : 0, ...(day ? day.extra(t * 100) : {}) } });
        render();
      }

      /* ---------- 온라인 ---------- */
      function send(m) { if (online() && hooks.onMove) hooks.onMove(m); }
      function hostSnap() {
        const b = []; B.forEach(q => b.push(q.x | 0, q.y | 0, q.vx | 0, q.vy | 0, q.k));
        send({ k: 'st', ph: phase, r: Math.round(readyT * 10) / 10, t: Math.round(t * 100), b, p: P.map(p => [p.x | 0, p.y | 0, p.alive ? 1 : 0]) });
      }
      function applySnap(m) {
        if (m.ph !== phase && phase !== 'over') { if (m.ph === 'play' && phase !== 'play') clock.start(); phase = m.ph; status(); }
        readyT = m.r; t = m.t / 100;
        m.p.forEach((a, i) => { const p = P[i]; if (!p || p.mine) return; p.tx = a[0]; p.ty = a[1]; if (p.alive && !a[2]) boom(p.x, p.y, RING[p.slot]); p.alive = !!a[2]; });
        B = []; for (let i = 0; i + 4 < m.b.length; i += 5) B.push({ x: m.b[i], y: m.b[i + 1], vx: m.b[i + 2], vy: m.b[i + 3], k: m.b[i + 4] });
      }
      function clientStep(dt) {
        bgT += dt;
        const me = P.find(p => p.mine);
        if (phase === 'play') t += dt; else if (phase === 'ready') readyT -= dt;
        if (me) {
          if (phase === 'ready' || phase === 'play') movePlayer(me, dt);
          if (phase === 'play' && me.alive && !me.pend && !(window.__GOGO_QA && window.__GOGO_QA.dodgeGod)) { const hb = hitBy(me); if (hb) { hitMark(me, hb); me.pend = performance.now(); me.alive = false; boom(me.x, me.y, RING[me.slot]); send({ k: 'hit', t: Math.round(t * 100), red: me.red ? 1 : 0 }); } }
          if (performance.now() - net.lastPos > POS_MS) { net.lastPos = performance.now(); send({ k: 'pos', x: Math.round(me.x), y: Math.round(me.y) }); }
        }
        P.forEach(p => { if (!p.mine && p.tx != null) { const k = Math.min(1, dt * 12); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.moving = 0.1; p.walk += dt; } });
        B.forEach(b => { b.ox = b.x; b.oy = b.y; b.x += b.vx * dt; b.y += b.vy * dt; });   // v207 지나온 길도 판정 (느린 컴퓨터에서 총알이 몸을 건너뛰지 않게)
        stepFx(dt);
      }

      /* ---------- 화면 ---------- */
      function status() {
        if (phase === 'ready') hooks.onTurn({ text: '준비…', side: -1 });
        else if (phase === 'play') hooks.onTurn({ text: two() ? (sub === 'coop' ? '협동 · 둘이 같이 버텨요!' : '대결 · 먼저 맞으면 져요!') : '피해라!', side: -1 });
      }
      function render() {
        drawBg(ctx, bgT);
        B.forEach(b => bulletDraw(ctx, b));
        P.forEach(p => {
          if (!p.alive) return;
          { const pul = 0.55 + 0.25 * Math.sin(bgT * 5), gr = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, 20); gr.addColorStop(0, 'rgba(143,227,255,0)'); gr.addColorStop(0.75, `rgba(143,227,255,${0.12 * pul})`); gr.addColorStop(1, `rgba(143,227,255,${0.35 * pul})`); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 20, 0, Math.PI * 2); ctx.fill(); }   // v205 얇은 보호막 빛 (맞는 범위와는 상관없음)
          if (phase === 'play') B.forEach(b => { if (b.nm) return; const d2 = (b.x - p.x) ** 2 + (b.y - p.y) ** 2; if (d2 < 22 * 22 && d2 > hitR() ** 2) { b.nm = 1; for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, s2 = 30 + Math.random() * 50; FX.push({ x: b.x, y: b.y, vx: Math.cos(a) * s2, vy: Math.sin(a) * s2, life: 0.35, c: k % 2 ? '#FFFFFF' : (XMAS ? '#FFD23F' : '#8FE3FF') }); } } });   // v205 아슬아슬 피하면 반짝 (v206 금빛)
          // v220 걸음을 RPG 처럼: 간 거리로 걸음(14px 반 걸음) · 출발·멈춤 서서히 · 가는 쪽 모습(앞·뒤·옆) · 돌아설 때 살짝 좁아졌다 펴짐
          let fr = p.moving > 0 ? { walk: p.walk * Math.PI * 4 } : 0;   // v105 부드러운 걷기 (AV.step 이 없을 때)
          if (AV.step) {
            const nw = performance.now(), dtp = Math.min(0.1, (nw - (p._at || nw)) / 1000), dx = p._ax == null ? 0 : p.x - p._ax, dy = p._ax == null ? 0 : p.y - p._ay, d = Math.hypot(dx, dy);
            p._at = nw; p._ax = p.x; p._ay = p.y;
            if (d > 0.3 && d < 60) { if (Math.abs(dx) > 0.2) p.face = dx < 0 ? -1 : 1; AV.viewOf(p, dx, dy); }
            const w = AV.step(p, d < 60 ? d : 0, dtp, p.moving > 0, 14), v = p.view || 'f';
            fr = w ? { walk: p.wph, amp: p.wamp, view: v, face: v === 's' ? p.face : 1, tk: v === 's' ? AV.turnK(p) : 1 } : { frame: 0, view: v, breathe: true, face: v === 's' ? p.face : 1 };
          }
          drawAvatar(ctx, p.av, p.x, p.y, two() ? p.slot : 0, fr, phase === 'ready' && Math.floor(bgT * 6) % 2 === 1, two() ? p.name : '');
        });
        FX.forEach(f => { ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6)); ctx.fillStyle = f.c; ctx.fillRect(f.x - 2, f.y - 2, 4, 4); }); ctx.globalAlpha = 1;
        // 위: 버틴 시간 (크게) · 총알 수
        ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#05070F';
        ctx.font = '700 30px Galmuri11, Pretendard, sans-serif'; const tt = fmtT(t); ctx.strokeText(tt, W / 2, 40); ctx.fillStyle = '#FFE45C'; ctx.fillText(tt, W / 2, 40);
        ctx.font = '700 12px Pretendard, sans-serif'; ctx.fillStyle = '#9AA3D8'; ctx.textAlign = 'right'; ctx.fillText('총알 ' + B.length, W - 10, 20);
        if (two()) { ctx.textAlign = 'left'; ctx.fillStyle = '#C8D0FF'; ctx.fillText(sub === 'coop' ? '협동' : '대결', 10, 20); }
        // v64 총알 색 안내 (왼쪽 아래): 노랑 = 기록 · 빨강 = 기록 없음
        { ctx.textAlign = 'left'; ctx.font = '700 11px Pretendard, sans-serif'; const y0 = H - 10; ctx.drawImage(bulletImg(0), 6, y0 - 10); ctx.fillStyle = '#FFE45C'; ctx.fillText('기록', 20, y0 - 1); if (!day) { ctx.drawImage(bulletImg(1), 52, y0 - 10); ctx.fillStyle = '#FF8A8E'; ctx.fillText('기록 없음', 66, y0 - 1); } }
        if (phase === 'ready') { ctx.textAlign = 'center'; ctx.font = '700 40px Galmuri11, Pretendard, sans-serif'; ctx.lineWidth = 6; const n = String(Math.max(1, Math.ceil(readyT))); ctx.strokeText(n, W / 2, H / 2 - 50); ctx.fillStyle = '#FFFFFF'; ctx.fillText(n, W / 2, H / 2 - 50); }
        if (phase === 'paused') { ctx.fillStyle = 'rgba(5,7,15,.6)'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.font = '700 28px Galmuri11, Pretendard, sans-serif'; ctx.fillStyle = '#FFFFFF'; ctx.fillText('일시정지', W / 2, H / 2); ctx.font = '700 13px Pretendard, sans-serif'; ctx.fillText(touch ? '화면을 누르면 계속' : 'P 를 누르면 계속', W / 2, H / 2 + 26); }
        if (phase === 'over' && result) { ctx.fillStyle = 'rgba(5,7,15,.45)'; ctx.fillRect(0, H / 2 - 40, W, 70); ctx.textAlign = 'center'; ctx.font = '700 28px Galmuri11, Pretendard, sans-serif'; ctx.lineWidth = 5; ctx.strokeText(result.title, W / 2, H / 2 + 6); ctx.fillStyle = result.red ? '#FF8A8E' : '#FFE45C'; ctx.fillText(result.title, W / 2, H / 2 + 6); }
        if (phase === 'idle' && !cfg().soloStart) { ctx.textAlign = 'center'; ctx.font = '700 22px Galmuri11, Pretendard, sans-serif'; ctx.fillStyle = '#C8D0FF'; ctx.fillText('총알을 피해 오래 버티기', W / 2, H - 52); ctx.font = '700 14px Pretendard, sans-serif'; ctx.fillStyle = '#FFE45C'; ctx.fillText('노란 총알에 맞으면 기록 · 빨간 총알에 맞으면 기록 없음', W / 2, H - 30); }
      }
      function loop(ts) {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.1, (ts - (last || ts)) / 1000); last = ts;
        if (phase === 'ready' || phase === 'play') {
          if (isHost()) { acc += dt; let n = 0; while (acc >= STEP && n < 6) { step(STEP); acc -= STEP; n++; } if (n >= 6) acc = 0; }
          else clientStep(dt);
          if (net && net.host && ts - net.lastSnap >= SNAP_MS) { net.lastSnap = ts; hostSnap(); }
        } else { bgT += dt; stepFx(dt); }
        render();
      }
      function togglePause() {
        if (online()) return;
        if (phase === 'paused') { phase = pausedFrom; if (phase === 'play') clock.start(); }
        else if (phase === 'ready' || phase === 'play') { pausedFrom = phase; phase = 'paused'; clock.stop(); }
      }
      const vis = () => { if (document.hidden && !online() && (phase === 'ready' || phase === 'play')) togglePause(); };
      document.addEventListener('visibilitychange', vis);
      raf = requestAnimationFrame(loop);
      // 자동 검사용 (검사 도구가 window.__GOGO_QA 를 켰을 때만)
      if (window.__GOGO_QA) window.__GOGO_QA.dodge = {
        get: () => ({ phase, sub, mode, t: Math.round(t * 100) / 100, B: B.length, P: P.map(p => ({ x: Math.round(p.x), y: Math.round(p.y), alive: p.alive, name: p.name, mine: p.mine })) }),
        hit: slot => { const p = P[slot]; if (p && p.alive && phase === 'play') { if (p.local || isHost()) { p.alive = false; boom(p.x, p.y, '#fff'); if (isHost()) decide(); } if (!isHost() && p.mine) { p.pend = performance.now(); send({ k: 'hit', t: Math.round(t * 100) }); } } },
        skip: sec => { t += sec; }
      };

      return {
        get state() { return phase === 'over' ? 'over' : phase === 'idle' ? 'ready' : 'playing'; },
        start(o) {
          o = o || {}; mode = o.mode || 'ai'; sub = o.sub === 'vs' ? 'vs' : 'coop';
          net = null; P = []; B = []; FX = []; t = 0; acc = 0; result = null; Object.keys(drags).forEach(k => delete drags[k]);
          const myAv = S.myAvatar(), meName = S.myName();
          if (mode === 'online') {
            const roster = o.roster || []; nPlayers = Math.min(2, roster.length || 2);
            net = { host: !!o.host, lastSnap: 0, lastPos: 0 };
            for (let i = 0; i < 2; i++) {
              const r = roster[i]; if (!r) continue;
              const mine = i === o.me, p = mkPlayer(i, mine ? meName : (r.nick || '친구'), mine ? myAv : (r.avatar || S.cpuAvatar(r.id || i)), mine ? [0, 1] : [], mine);
              p.local = mine; p.netId = r.id; P.push(p);
            }
          } else if (mode === 'local') {
            nPlayers = 2;
            const a = mkPlayer(0, '1P', myAv, [0], true), b = mkPlayer(1, '2P', S.cpuAvatar('dodge-2p'), [1], false); a.local = b.local = true; P.push(a, b);
          } else { nPlayers = 1; const a = mkPlayer(0, meName, myAv, [0, 1], true); a.local = true; P.push(a); }
          P.forEach(p => { p.x = two0(p.slot); p.y = H / 2 + 40; });
          day = (mode === 'ai' && window.GoToday && window.GoToday.begin('dodge')) || null; shot = 0; seedR = Math.random;
          phase = 'ready'; readyT = C().readySec || 2; status();
          clock.reset(); hooks.onState('playing');
          hooks.onButtons(online() ? [] : [{ id: 'pause', label: '일시정지 / 계속' }]);
        },
        remote(m) {   // v395 상대 신호가 이상해도(버전이 다른 기기 등) 그 판이 멈추지 않게: 모양이 틀린 신호는 버리고, 처리 중 오류도 막음
          if (!m || typeof m !== 'object') return;
          if ((m.k === 'st' && !(Array.isArray(m.p) && Array.isArray(m.b))) || (m.k === 'end' && !(m.dead == null || Array.isArray(m.dead)))) return;
          try { this._remote(m); } catch (e) { console.warn('[net] 신호 처리 실패', e && e.message); }
        },
        _remote(m) {
          if (!m || !net) return;
          if (m.left && !m.k) {   // 상대가 나감
            if (phase === 'over') return;
            if (!net.host) { if (m.wasHost) finish(sub === 'vs' ? [0] : [0]); return; }
            const p = P.find(q => q.netId === m.left) || P.find(q => !q.mine);
            if (p) { p.alive = false; end([p.slot]); }
            return;
          }
          if (net.host) {
            const p = P.find(q => !q.mine); if (!p) return;
            if (m.k === 'pos') { p.tx = m.x; p.ty = m.y; }
            else if (m.k === 'hit') { if (p.alive && phase === 'play') { p.red = !!m.red; p.alive = false; boom(p.x, p.y, RING[p.slot]); decide(); } }
            else if (m.k === 'quit') { if (phase !== 'over') { p.alive = false; end([p.slot]); } }
          } else {
            if (m.k === 'st') applySnap(m);
            else if (m.k === 'end') { t = m.t / 100; (m.red || []).forEach(sl => { const q = P.find(x => x.slot === sl); if (q) q.red = true; }); finish(m.dead || []); }
          }
        },
        press(id) {
          if (id === 'pause') return togglePause();
          if (id === 'resign' && phase !== 'over' && phase !== 'idle') {
            const me = P.find(p => p.mine) || P[0];
            if (online()) { if (!net.host) { send({ k: 'quit' }); finish([me.slot]); } else end([me.slot]); return; }
            finish(P.map(p => p.slot));
          }
        },
        togglePause,
        action() {},
        destroy() {
          cancelAnimationFrame(raf); input.off();
          canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointermove', pm);
          ['pointerup', 'pointercancel'].forEach(ev => canvas.removeEventListener(ev, pu));
          document.removeEventListener('visibilitychange', vis);
        }
      };
    }
  };
})();
