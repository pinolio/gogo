/* 고고고고 — 스네이크 (20×20, 사과 1개당 10점, 먹을수록 빨라짐) */
(function () {
  'use strict';
  const P = window.GoPixel;
  const N = 20, C = 20, W = N * C, H = N * C;
  const BODY = '#3DDC84', HEAD = '#21B866', APPLE = '#FF5A5F', LEAF = '#3DDC84';
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

  function apple(ctx, x, y, s) {
    const im = P.img('apple');
    if (P.ok(im)) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(im, x - s * 0.05, y - s * 0.05, s * 1.1, s * 1.1); ctx.restore(); return; }
    const u = s / 10;
    ctx.fillStyle = APPLE;
    ctx.fillRect(x + 2 * u, y + 3 * u, 6 * u, 6 * u);
    ctx.fillRect(x + 1 * u, y + 4 * u, 8 * u, 4 * u);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + 3 * u, y + 4 * u, 2 * u, 2 * u);
    ctx.fillStyle = '#7A4A2A'; ctx.fillRect(x + 5 * u, y + 1 * u, 1 * u, 2 * u);
    ctx.fillStyle = LEAF; ctx.fillRect(x + 6 * u, y + 1 * u, 2 * u, 1 * u);
  }
  // v205 그래픽 업그레이드 (선생님 11/24): 꽃·버섯 정원 바닥 · 비늘 마디 뱀(눈·혀·꼬리 방울) · 과일 여러 가지 · 먹으면 하트·별 + '+10' · 지나간 자리 반짝이
  const GARDEN = (() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g.fillStyle = (x + y) % 2 ? '#8ED35E' : '#7CC650'; g.fillRect(x * C, y * C, C, C); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x * C, y * C, C, 2); }
    for (let k = 0; k < 160; k++) { g.fillStyle = rn() < 0.5 ? '#6AB743' : '#A6E072'; g.fillRect(rn() * W | 0, rn() * H | 0, 2, 3); }   // 풀잎
    const FL = ['#FF8AD8', '#FFE45C', '#FFFFFF', '#8FC8FF', '#FF9A6A'];
    for (let k = 0; k < 26; k++) { const x = rn() * W | 0, y = rn() * H | 0, c = FL[k % 5]; g.fillStyle = c; g.fillRect(x - 2, y, 2, 2); g.fillRect(x + 2, y, 2, 2); g.fillRect(x, y - 2, 2, 2); g.fillRect(x, y + 2, 2, 2); g.fillStyle = '#FFD23F'; g.fillRect(x, y, 2, 2); }   // 꽃
    for (let k = 0; k < 6; k++) { const x = rn() * (W - 12) | 0, y = rn() * (H - 12) | 0; g.fillStyle = '#F4E6C8'; g.fillRect(x + 3, y + 5, 3, 4); g.fillStyle = k % 2 ? '#FF5A5F' : '#B57BFF'; g.fillRect(x, y + 1, 9, 4); g.fillRect(x + 1, y, 7, 1); g.fillStyle = '#FFFFFF'; g.fillRect(x + 2, y + 2, 2, 1); g.fillRect(x + 6, y + 1, 1, 1); }   // 버섯
    const vg = g.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, W * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,60,10,.28)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return c; })();
  const FRUIT = ['apple', 'straw', 'grape', 'gold'];
  function fruit(ctx, x, y, s, kind, t) {
    if (kind === 'apple') return apple(ctx, x, y, s);
    const u = s / 10, bob = Math.sin((t || 0) / 220) * u * 0.6; y += bob;
    if (kind === 'straw') { ctx.fillStyle = '#FF3D5A'; ctx.fillRect(x + 2 * u, y + 3 * u, 6 * u, 4 * u); ctx.fillRect(x + 3 * u, y + 7 * u, 4 * u, 1.5 * u); ctx.fillRect(x + 4 * u, y + 8.5 * u, 2 * u, 1 * u); ctx.fillStyle = '#FFE45C'; [[3, 4], [6, 4], [4.5, 5.5], [3.5, 7], [6, 6.5]].forEach(([a, b]) => ctx.fillRect(x + a * u, y + b * u, u * 0.8, u * 0.8)); ctx.fillStyle = '#3DDC84'; ctx.fillRect(x + 2.5 * u, y + 2 * u, 5 * u, 1.3 * u); ctx.fillRect(x + 4.5 * u, y + 0.8 * u, u, 1.4 * u); return; }
    if (kind === 'grape') { ctx.fillStyle = '#9A5BFF'; [[3, 3], [5, 3], [7, 3], [4, 5], [6, 5], [5, 7]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(x + a * u, y + b * u + u, u * 1.25, 0, Math.PI * 2); ctx.fill(); }); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(x + 2.6 * u, y + 3.4 * u, u * 0.8, u * 0.8); ctx.fillStyle = '#3DDC84'; ctx.fillRect(x + 5 * u, y + 0.6 * u, 2 * u, u); return; }
    // gold: 반짝이는 황금 사과 (점수는 같음)
    ctx.save(); ctx.shadowColor = '#FFE45C'; ctx.shadowBlur = 8; ctx.fillStyle = '#FFC83D'; ctx.fillRect(x + 2 * u, y + 3 * u, 6 * u, 6 * u); ctx.fillRect(x + 1 * u, y + 4 * u, 8 * u, 4 * u); ctx.restore();
    ctx.fillStyle = '#FFF4B0'; ctx.fillRect(x + 3 * u, y + 4 * u, 2 * u, 2 * u); ctx.fillStyle = '#7A4A2A'; ctx.fillRect(x + 5 * u, y + 1 * u, u, 2 * u); ctx.fillStyle = '#3DDC84'; ctx.fillRect(x + 6 * u, y + 1 * u, 2 * u, u);
    if (Math.floor((t || 0) / 300) % 2) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + 8 * u, y + 1.5 * u, u, u); ctx.fillRect(x + 1 * u, y + 8 * u, u * 0.8, u * 0.8); }
  }
  function snakeDraw(ctx, sn, dir, t, alive) {   // 마디 뱀: 꼬리 → 머리
    const n = sn.length, cx = p => p.x * C + C / 2, cy = p => p.y * C + C / 2;
    for (let i = n - 1; i >= 1; i--) {   // 마디 사이를 이어 둥근 몸
      const a = sn[i], b = sn[i - 1], k = i / Math.max(1, n - 1), r = C * (0.42 - 0.12 * k);
      ctx.fillStyle = i % 2 ? '#3DBE5C' : '#4FD36C'; ctx.beginPath(); ctx.arc(cx(a), cy(a), r, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(Math.min(cx(a), cx(b)) - (a.y !== b.y ? r : 0), Math.min(cy(a), cy(b)) - (a.x !== b.x ? r : 0), Math.abs(cx(a) - cx(b)) + (a.y !== b.y ? r * 2 : 0), Math.abs(cy(a) - cy(b)) + (a.x !== b.x ? r * 2 : 0));
    }
    for (let i = n - 1; i >= 1; i--) { const a = sn[i], k = i / Math.max(1, n - 1), r = C * (0.42 - 0.12 * k);   // 비늘 무늬 · 반짝이
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(cx(a) - r * 0.3, cy(a) - r * 0.3, r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i % 3 ? 'rgba(20,90,40,.35)' : '#FFE45C'; ctx.fillRect(cx(a) - 1.5, cy(a) - 1.5, 3, 3); }
    if (n > 1) { const tl = sn[n - 1]; ctx.fillStyle = '#FFD23F'; ctx.beginPath(); ctx.arc(cx(tl), cy(tl), C * 0.18, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#C8922E'; ctx.fillRect(cx(tl) - 1, cy(tl) - 3, 2, 6); }   // 꼬리 방울
    const h = sn[0], hx = cx(h), hy = cy(h), ang = Math.atan2(dir.y, dir.x);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
    if (alive && Math.floor(t / 420) % 3 === 0) { ctx.fillStyle = '#FF3D5A'; ctx.fillRect(C * 0.45, -1, C * 0.32, 2); ctx.fillRect(C * 0.72, -3, 3, 2); ctx.fillRect(C * 0.72, 1, 3, 2); }   // 혀 날름
    ctx.fillStyle = '#2FAE52'; ctx.beginPath(); ctx.ellipse(0, 0, C * 0.56, C * 0.48, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(-C * 0.1, -C * 0.18, C * 0.28, C * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    [-1, 1].forEach(sg => { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(C * 0.18, sg * C * 0.22, C * 0.17, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0F1430'; ctx.beginPath(); ctx.arc(C * 0.24, sg * C * 0.22, C * 0.09, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(C * 0.22, sg * C * 0.22 - 2, 2, 2); });
    ctx.fillStyle = '#FF8AB0'; ctx.fillRect(-C * 0.05, -C * 0.42, 3, 2); ctx.fillRect(-C * 0.05, C * 0.38, 3, 2);   // 볼
    ctx.restore();
  }
  function board(ctx, w, h, s) {
    if (w === W && h === H) { ctx.drawImage(GARDEN, 0, 0); return; }   // v205 정원 바닥
    const im = P.img('grass');
    if (P.ok(im)) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(im, 0, 0, w, h); ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < h / s; y++) for (let x = 0; x < w / s; x++) if ((x + y) % 2) ctx.fillRect(x * s, y * s, s, s); ctx.restore(); return; }
    for (let y = 0; y < h / s; y++) for (let x = 0; x < w / s; x++) {
      ctx.fillStyle = (x + y) % 2 ? P.BOARD : '#1A2144';
      ctx.fillRect(x * s, y * s, s, s);
    }
  }

  /* ---------- v445 3D 화면 「하늘 정원」 (snake3d.js) : 이 게임을 처음 열 때만 받음. 안 되면 예전 2D 그대로 ---------- */
  let g3P = null;
  function load3d() {
    return g3P || (g3P = new Promise(ok => { if (window.GoSnake3D) return ok(); const sc = document.createElement('script'); sc.src = 'games/arcade/snake/snake3d.js?v=555'; sc.onload = sc.onerror = ok; document.head.appendChild(sc); }).then(() => window.GoSnake3D && window.GoSnake3D.load()).catch(() => {}));
  }
  const G3 = () => window.GoSnake3D, qa = () => window.__GOGO_QA;
  /* 방향키 반응 (12/30 선생님: 방향키가 잘 안 먹고 느리다)
   *  LATE  : 칸을 막 지나친 뒤 이만큼(한 걸음의 비율) 안에 누르면 방금 그 칸에서 꺾은 것으로 침
   *  RUSH  : 그보다 늦게 누르면 남은 걸음을 이 배수로 빨리 마치고 꺾음
   *  GRACE : 벽·꼬리에 부딪히기 직전 이만큼(ms) 더 기다려 줌
   *  KEEP  : 미리 눌러 둔 방향을 이만큼까지 기억 */
  const LATE = 0.35, RUSH = 2.2, GRACE = 70, KEEP = 3;
  const WAIT_MS = 6000;   // 첫 판은 3D 를 받을 때까지 이만큼만 기다림

  window.GoGames.snake = {
    id: 'snake', size: [W, H],

    thumb(ctx, w, h) {
      if (w === W && h === H) {   // v205 큰 그림(카드 사진 만들기용): 새 정원 · 긴 뱀 · 딸기
        board(ctx, W, H, C); const path = [[3, 14], [4, 14], [5, 14], [6, 14], [7, 14], [7, 13], [7, 12], [7, 11], [8, 11], [9, 11], [10, 11], [11, 11], [12, 11], [12, 10], [12, 9], [12, 8], [13, 8], [14, 8]].reverse().map(([x, y]) => ({ x, y }));
        fruit(ctx, 16 * C, 8 * C, C, 'straw', 0); fruit(ctx, 4 * C, 5 * C, C, 'gold', 300); snakeDraw(ctx, path, { x: 1, y: 0 }, 0, true);
        [[15.5, 8.5], [16.8, 7.6], [15.9, 7.2]].forEach(([a, b], k) => { ctx.fillStyle = k % 2 ? '#FF5A8A' : '#FFE45C'; ctx.fillRect(a * C - 3, b * C - 1, 6, 2); ctx.fillRect(a * C - 1, b * C - 3, 2, 6); });
        return;
      }
      const s = 15; board(ctx, w, h, s);
      const path = [[3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [7, 5], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]];
      path.forEach(([x, y], i) => P.flat(ctx, x * s, y * s, s, i === path.length - 1 ? HEAD : BODY));
      apple(ctx, 13 * s, 4 * s, s);
    },

    create(canvas, hooks) {
      const ctx = P.setup(canvas, W, H);
      const clock = P.clock();
      let snake, dir, queue, food, score, apples, step, acc, state = 'ready', last = 0, raf = 0, fx = [], trail = [];
      const goal = (window.GoSettings && GoSettings.get && GoSettings.get('snake') || { goal: { apples: 10 } }).goal.apples;
      let rush = false, fresh = false, hold = 0;   // hold: 부딪히기 직전 기다린 시간 · rush: 눌린 방향으로 빨리 꺾는 중 · fresh: 방금 걸음을 고쳐 꺾을 수 있음
      let tailWas = null, use3 = false, wait = 0, gone = false, note = null, fpsA = [], fpsT = 0;   // 보이는 것에만 씀
      load3d().then(() => { if (!gone && G3()) G3().reset(); });
      const loading = () => { const g = G3(); return !g3Done && (!g || g.state === 'load' || g.state === 'none') && !off3(); };
      let g3Done = false; g3P.then(() => { g3Done = true; });
      const off3 = () => { try { return localStorage.getItem('gogogogo.snake3d') === 'off'; } catch (e) { return false; } };

      function place() {
        if (snake.length >= N * N) return over();
        do { food = { x: Math.random() * N | 0, y: Math.random() * N | 0 }; }
        while (snake.some(s => s.x === food.x && s.y === food.y));
        food.kind = FRUIT[Math.random() < 0.12 ? 3 : Math.floor(Math.random() * 3)];   // v205 과일 모양만 여러 가지 (점수는 모두 10)
      }
      function reset() {
        snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
        dir = { x: 1, y: 0 }; queue = []; rush = fresh = false; hold = 0; score = 0; apples = 0; step = 140; acc = 0; clock.reset(); tailWas = null; if (G3() && G3().state === 'ok') G3().reset();
        place(); hooks.onScore(0);
      }
      function turn(name) {
        const d = DIRS[name]; if (!d) return;
        const ref = queue.length ? queue[queue.length - 1] : dir;
        if ((ref.x === -d[0] && ref.y === -d[1]) || (ref.x === d[0] && ref.y === d[1])) return;
        if (!queue.length && bend(d)) return;
        if (queue.length < KEEP) { queue.push({ x: d[0], y: d[1] }); rush = true; }
      }
      // 이 방향으로 한 걸음 가면 부딪히는지 (꼬리 끝 칸은 비워지므로 괜찮음. 과일을 먹는 걸음이면 안 비워짐)
      function hits(h, sn) {
        const eat = h.x === food.x && h.y === food.y, n = sn.length - (eat ? 0 : 1);
        if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= N) return true;
        for (let i = 0; i < n; i++) if (sn[i].x === h.x && sn[i].y === h.y) return true;
        return false;
      }
      function bend(d) {   // 살짝 늦게 눌렀을 때: 방금 옮긴 머리를 새 방향의 칸으로 고침
        if (!fresh || wait > 0 || acc >= step * LATE) return false;
        const from = snake[1], h = { x: from.x + d[0], y: from.y + d[1] };
        if ((h.x === food.x && h.y === food.y) || hits(h, snake.slice(1).concat(tailWas))) return false;   // 과일을 먹거나 부딪히는 칸이면 고치지 않고 다음 걸음에 꺾음
        if (G3() && G3().bend) G3().bend(snake[0], h);
        snake[0] = h; dir = { x: d[0], y: d[1] }; fresh = false; return true;
      }
      function advance() {
        fresh = !queue.length; if (queue.length) dir = queue.shift(); rush = queue.length > 0;
        const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        const eating = h.x === food.x && h.y === food.y;
        if (hits(h, snake)) return over();
        if (eating) fresh = false;
        snake.unshift(h);
        const tl = snake[snake.length - 1]; trail.push({ x: tl.x * C + C / 2, y: tl.y * C + C / 2, t: 0 });   // 지나간 자리 반짝이
        if (eating) {
          tailWas = null; if (use3) G3().eat(h.x, h.y, food.kind, apples + 1, goal);
          for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; fx.push({ x: h.x * C + C / 2, y: h.y * C + C / 2, vx: Math.cos(a) * 0.07, vy: Math.sin(a) * 0.07 - 0.03, t: 0, kind: k % 2 ? 'heart' : 'star' }); }
          fx.push({ x: h.x * C + C / 2, y: h.y * C, t: 0, kind: 'txt' });
          apples++; score += 10; step = Math.max(65, 140 - apples * 3);
          hooks.onScore(score); place();
        } else tailWas = snake.pop();
      }
      function over() {
        if (state === 'over') return;
        state = 'over'; if (use3) G3().dead(); clock.stop(); hooks.onState('over');
        hooks.onOver({ score, duration_sec: clock.sec(), extra: { apples, length: snake.length } });
      }
      function draw3(dt) {   // snake3d.js 가 그린 그림을 깔아 줌. 못 그리면 false → 2D
        const g = G3();
        try {
          const im = g.frame({ dt: state === 'paused' || wait > 0 ? 0 : dt / 1000, state: wait > 0 ? 'ready' : state, snake, tail: tailWas, dir, p: acc / step, apples, food, scale: Math.min(canvas.width, canvas.clientWidth ? canvas.clientWidth * (window.devicePixelRatio || 1) : canvas.width) / W });
          if (!im) return false; ctx.imageSmoothingEnabled = true; ctx.drawImage(im, 0, 0, W, H);
          ctx.save(); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; g.txt.forEach(([x, y, k, gold]) => { const q = k < 0.18 ? 0.5 + k / 0.18 * 0.75 : Math.max(1, 1.25 - (k - 0.18) * 1.6); ctx.globalAlpha = Math.min(1, (1 - k) * 2.6); ctx.font = '900 ' + (21 * q).toFixed(1) + 'px "Arial Black", system-ui, sans-serif'; ctx.lineWidth = 5; ctx.strokeStyle = '#1D2340'; ctx.strokeText('+10', x, y); ctx.fillStyle = gold ? '#FFD23F' : '#FFFFFF'; ctx.fillText('+10', x, y); }); ctx.restore();
          hud3(); return true;
        } catch (e) { g.state = 'fail'; g.err = String(e && e.stack || e); console.warn('[3D]', g.err); return false; }
      }
      function hud3() {   // 오른쪽 위: 먹은 사과 / 목표
        const win = apples >= goal, w = 86, h = 26, x = W - w - 8, y = 8; ctx.save(); ctx.fillStyle = 'rgba(18,26,66,.72)'; ctx.beginPath(); ctx.moveTo(x + 13, y); ctx.arcTo(x + w, y, x + w, y + h, 13); ctx.arcTo(x + w, y + h, x, y + h, 13); ctx.arcTo(x, y + h, x, y, 13); ctx.arcTo(x, y, x + w, y, 13); ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = win ? '#FFD23F' : 'rgba(255,255,255,.55)'; ctx.stroke();
        if (win) { ctx.fillStyle = '#FFD23F'; ctx.beginPath(); [[7, 19], [6, 8], [11, 13], [15.5, 6], [20, 13], [25, 8], [24, 19]].forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](x + a, y + b)); ctx.closePath(); ctx.fill(); }
        else { ctx.fillStyle = '#FF4650'; ctx.beginPath(); ctx.arc(x + 13, y + 14.5, 5.4, 0, 7); ctx.arc(x + 18, y + 14.5, 5.4, 0, 7); ctx.fill(); ctx.strokeStyle = '#FFE0B0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 15.5, y + 10); ctx.lineTo(x + 16.5, y + 5.5); ctx.stroke(); ctx.fillStyle = '#5FE07A'; ctx.beginPath(); ctx.ellipse(x + 20, y + 6.6, 3.4, 1.7, -0.4, 0, 7); ctx.fill(); }
        ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = win ? '#FFE48A' : '#FFFFFF'; ctx.fillText(win ? '× ' + apples : apples + ' / ' + goal, x + 55, y + h / 2 + 1); ctx.restore();
      }
      function say(m) { note = { m, t: 1600 }; }
      function draw(dt) {
        const t = performance.now(); dt = dt || 16;
        const g = G3(), ok3 = !!(g && g.ready()); if (state !== 'playing' || !ok3 || wait > 0) use3 = ok3;   // 하는 도중에 갑자기 화면이 바뀌지 않게
        const d3 = use3 && draw3(dt); if (canvas.style.imageRendering !== (d3 ? 'auto' : '')) canvas.style.imageRendering = d3 ? 'auto' : '';
        if (!d3) { ctx.imageSmoothingEnabled = false; draw2(t, dt); } else { trail.length = fx.length = 0; }
        if (wait > 0) tip('하늘 정원을 준비하고 있어요…'); else if (note) { note.t -= dt; tip(note.m); if (note.t <= 0) note = null; }
      }
      function tip(m) { ctx.save(); ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(m).width + 30; ctx.fillStyle = 'rgba(18,26,66,.85)'; ctx.fillRect((W - w) / 2, H / 2 - 17, w, 34); ctx.fillStyle = '#FFE48A'; ctx.fillText(m, W / 2, H / 2 + 1); ctx.restore(); }
      function draw2(t, dt) {   // 예전 2D 화면
        board(ctx, W, H, C);
        trail = trail.filter(p => (p.t += dt) < 600); trail.forEach(p => { const q = p.t / 600; ctx.globalAlpha = 0.8 * (1 - q); ctx.fillStyle = '#FFF4B0'; ctx.fillRect(p.x - 1, p.y - 3, 2, 6); ctx.fillRect(p.x - 3, p.y - 1, 6, 2); }); ctx.globalAlpha = 1;
        { const fx0 = food.x * C + C / 2, fy0 = food.y * C + C / 2, gl = ctx.createRadialGradient(fx0, fy0, 2, fx0, fy0, C); gl.addColorStop(0, 'rgba(255,244,176,.55)'); gl.addColorStop(1, 'rgba(255,244,176,0)'); ctx.fillStyle = gl; ctx.fillRect(fx0 - C, fy0 - C, C * 2, C * 2); }
        fruit(ctx, food.x * C, food.y * C, C, food.kind || 'apple', t);
        snakeDraw(ctx, snake, dir, t, state !== 'over');
        fx = fx.filter(f => (f.t += dt) < 700); fx.forEach(f => { const q = f.t / 700; ctx.globalAlpha = 1 - q;
          if (f.kind === 'txt') { ctx.font = '12px "Press Start 2P", "Courier New", monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#1D2340'; ctx.strokeText('+10', f.x, f.y - q * 26); ctx.fillStyle = '#FFE45C'; ctx.fillText('+10', f.x, f.y - q * 26); }
          else { const x = f.x + f.vx * f.t, y = f.y + f.vy * f.t; if (f.kind === 'heart') { ctx.fillStyle = '#FF5A8A'; ctx.fillRect(x - 3, y - 2, 2, 2); ctx.fillRect(x + 1, y - 2, 2, 2); ctx.fillRect(x - 3, y, 6, 2); ctx.fillRect(x - 2, y + 2, 4, 1); ctx.fillRect(x - 1, y + 3, 2, 1); } else { ctx.fillStyle = '#FFE45C'; ctx.fillRect(x - 3, y - 0.5, 6, 1.5); ctx.fillRect(x - 0.75, y - 3, 1.5, 6); } }
          ctx.globalAlpha = 1; });
        P.text(ctx, 'x' + apples, W - 8, 8, 10, 'rgba(29,35,64,.7)', 'right');
      }
      function tick(t) {
        raf = requestAnimationFrame(tick);
        const gap = t - (last || t), dt = Math.min(100, gap); last = t;
        if (wait > 0 && state === 'playing') { wait -= dt; if (wait <= 0 || !loading()) { wait = 0; use3 = !!(G3() && G3().ready()); clock.start(); } draw(dt); return; }
        if (state === 'playing') {
          acc += rush && acc < step ? Math.min(dt * RUSH, step - acc + dt) : dt;
          while (acc >= step && state === 'playing') {
            if (!queue.length && hold < GRACE && hits({ x: snake[0].x + dir.x, y: snake[0].y + dir.y }, snake)) { hold += dt; acc = step; break; }   // 부딪히기 직전 잠깐 봐줌
            acc -= step; hold = 0; advance();
          }
        }
        draw(dt);
        // 느리면 3D 를 저절로 가볍게 (1.5초씩, 시작 전 화면에서도 재어서). 가운데 값으로 재서 잠깐 멈칫한 것에는 속지 않음
        if (use3 && (state === 'playing' || state === 'ready') && !(qa() && qa().snake3dSoft) && gap < 500 && document.hasFocus()) { fpsA.push(gap); fpsT += gap; if (fpsT > 1500) { const g = G3(), fps = 1000 / fpsA.sort((a, b) => a - b)[fpsA.length >> 1]; if (fps < [50, 44, 27][g.lv]) g.slower(); fpsA = []; fpsT = 0; } }
      }
      const key = e => {   // V: 3D ↔ 예전 화면
        if (e.code !== 'KeyV' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(input|textarea|select)$/i.test(e.target && e.target.tagName || '')) return;
        const g = G3(); if (!g || (g.state !== 'ok' && g.state !== 'slow')) return; const v = g.toggle(); use3 = g.ready(); fpsA = []; fpsT = 0; say(v ? '3D 화면' : '예전 2D 화면');
      };
      document.addEventListener('keydown', key);
      if (qa()) qa().snake = { get: () => ({ snake, dir, food, score, apples, step, state, tailWas, acc, use3, wait }), set: o => { if (o.snake) snake = o.snake; if (o.dir) dir = o.dir; if (o.food) food = o.food; if (o.apples != null) apples = o.apples; if (o.step) step = o.step; if ('tail' in o) tailWas = o.tail; }, turn, draw, tick: t => { cancelAnimationFrame(raf); tick(t); } };   // 시험용

      reset();
      raf = requestAnimationFrame(tick);

      return {
        get state() { return state; },
        start() {
          if (state === 'over') reset();
          state = 'playing'; if (loading()) wait = WAIT_MS; else clock.start(); hooks.onState('playing');
        },
        togglePause() {
          if (state === 'playing') { state = 'paused'; clock.stop(); hooks.onState('paused'); }
          else if (state === 'paused') { state = 'playing'; if (!(wait > 0)) clock.start(); hooks.onState('playing'); }
        },
        action(a) { if (state === 'playing') turn(a); },
        destroy() { gone = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', key); }
      };
    }
  };
})();
