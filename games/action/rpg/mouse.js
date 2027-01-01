/* 마우스로 하기 (선생님 12/26 22:18 「컴퓨터로 할 때 마우스로 클릭하면 이동 · 몬스터를 누르면 일반 공격」)
 *  - 땅을 누르면 그 자리까지 걸어감(막힌 곳은 돌아서) · 누르고 있으면 마우스를 계속 따라감 · 방향키를 누르면 바로 멈춤
 *  - 몬스터를 누르면 닿는 거리까지 다가가 쓰러질 때까지 기본 공격 · 사람·건물 문·출구를 누르면 거기로 감
 *  - 지나가는 길에 있는 출구·건물 문·던전 입구는 피해서 감 (그곳을 직접 누른 때만 들어감)
 *  - 멈추기: game.js 가 G.keys 를 새로 만들면(창 열기·영상·쓰러짐·다른 창으로 나감) 저절로 멈춤
 *  - 휴대폰(터치)에서는 쓰지 않음 */
(function () {
  'use strict';
  const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
  const LIMIT = 9000, HOLD = 0.22;   // 길 찾기에서 살펴볼 칸 수 · 이만큼(초) 누르고 있으면 따라감

  /* X = game.js 가 넘겨 주는 것: G · TS · stand(설 수 있는 자리) · solid · gateAt · dungeonAt · mPt · mDist · hidden(누를 수 없는 적) · reach(기본 공격이 닿는 거리) · ranged(지팡이)
   *  hit(기본 공격) · talk · speed(1초에 가는 거리) · world(화면 → 세상 좌표) · busy(창이 열림) · idleSec */
  function engine(X) {
    const { G, TS } = X; let nav = null, hold = null, mark = null;
    const doorAt = (map, x, y, m = 0) => map.doors.find(b => Math.abs((b.door.x + 0.5) * TS - x) < 30 + m && y - 4 >= b.door.y * TS - m && y - 4 < (b.door.y + 2) * TS + m) || null;   // game.js 의 문 판정과 같은 자리
    // 밟으면 다른 곳으로 가는 자리 (0 = 아님)
    const trap = (map, x, y) => (map.room ? (y > (map.exit.y + 0.1) * TS ? 'exit' : 0) : X.gateAt(map, x, y) || X.dungeonAt(map, x, y) || doorAt(map, x, y) || 0);
    const free = (map, x, y, pass) => { if (!X.stand(map, x, y)) return false; const t = trap(map, x, y); return !t || pass.includes(t); };
    const line = (map, x0, y0, x1, y1, pass) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5); for (let i = 1; i <= n; i++) if (!free(map, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, pass)) return false; return true; };

    // 길 찾기 (A*). 못 가는 곳이면 갈 수 있는 가장 가까운 자리까지
    function route(map, gx, gy, pass) {
      const w = map.w, h = map.h, x0 = G.px, y0 = G.py, cx = i => (i % w + 0.5) * TS, cy = i => (Math.floor(i / w) + 0.6) * TS;
      const here = trap(map, x0, y0), ps = here ? pass.concat([here]) : pass;   // 문 앞에 서 있으면 거기서는 나올 수 있게
      if (line(map, x0, y0, gx, gy, ps)) return [[gx, gy]];
      const ok = new Int8Array(w * h), can = i => ok[i] || (ok[i] = free(map, cx(i), cy(i), ps) ? 1 : -1), H = i => Math.hypot(cx(i) - gx, cy(i) - gy) / TS;
      const g = new Float32Array(w * h).fill(1e9), from = new Int32Array(w * h).fill(-1), shut = new Uint8Array(w * h), heap = [];
      const push = (f, i) => { let k = heap.push([f, i]) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[k], heap[c]] = [heap[c], heap[k]]; k = c; } } return top; };
      const tx = Math.floor(x0 / TS), ty = Math.floor((y0 - 2) / TS);
      for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) { if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y * w + x; if (can(i) > 0 && line(map, x0, y0, cx(i), cy(i), ps)) { g[i] = Math.hypot(cx(i) - x0, cy(i) - y0) / TS; push(g[i] + H(i), i); } }
      let best = -1, bh = 1e9, n = 0;
      while (heap.length && n++ < LIMIT) {
        const i = pop()[1]; if (shut[i]) continue; shut[i] = 1; const hi = H(i); if (hi < bh) { bh = hi; best = i; } if (hi < 0.75) break;
        const x = i % w, y = Math.floor(i / w);
        for (const [dx, dy, c] of D8) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const j = ny * w + nx; if (shut[j] || can(j) < 0) continue; if (dx && dy && (can(y * w + nx) < 0 || can(ny * w + x) < 0)) continue; const q = g[i] + c; if (q < g[j]) { g[j] = q; from[j] = i; push(q + H(j), j); } }
      }
      if (best < 0) return [];
      const P = []; for (let i = best; i >= 0; i = from[i]) P.unshift([cx(i), cy(i)]);
      const [bx, by] = P[P.length - 1]; if (line(map, bx, by, gx, gy, ps)) P.push([gx, gy]);
      const out = []; let ax = x0, ay = y0;   // 칸마다 꺾이지 않게 곧은 길로 폄
      for (let k = 0; k < P.length;) { let j = Math.min(P.length - 1, k + 14); while (j > k && !line(map, ax, ay, P[j][0], P[j][1], ps)) j--; out.push(P[j]); [ax, ay] = P[j]; k = j + 1; }
      return out;
    }
    const start = o => { nav = Object.assign({ map: G.map, keys: G.keys, t: 0, age: 0, path: [], stuck: 0, pass: [] }, o); return nav; };
    const stop = () => { nav = null; hold = null; };

    /* ---------- 무엇을 눌렀는지 ---------- */
    function monAt(x, y) {
      let best = null, bd = 1e9;
      G.mons.forEach(m => {
        if (m.dead || X.hidden(m)) return; let d;
        if (m.boss && !m.pvp && !m.dummy) { d = X.mDist(m, x, y); if (d > 14) return; } else { const hw = Math.max(18, (m.spr.w || 40) * 0.42), hh = m.spr.h || 50, lift = m.def && m.def.float ? 26 : 0; if (Math.abs(x - m.x) > hw + 6 || y > m.y + 10 || y < m.y - hh - lift - 6) return; d = Math.hypot(x - m.x, y - (m.y - hh / 2)); }
        if (d < bd) { bd = d; best = m; }
      });
      return best;
    }
    const npcAt = (x, y) => (G.npcs || []).filter(n => !n.sq && Math.abs(x - n.x) < 24 && y < n.y + 10 && y > n.y - (n.def && n.def.h || 64) * (n.scale || 1) - 6).sort((a, b) => (a.life ? 1 : 0) - (b.life ? 1 : 0) || Math.abs(x - a.x) - Math.abs(x - b.x))[0] || null;
    function gateTo(map, x, y) {   // 출구 쪽 가장자리를 눌렀으면 밟을 자리 (아래쪽은 마법 칸에 가려서 조금 넓게)
      if (map.room) return y > (map.exit.y - 0.3) * TS && x > (map.exit.x0 - 0.5) * TS && x < (map.exit.x1 + 1.5) * TS ? { at: 'exit', x: (map.exit.x0 + map.exit.x1 + 1) / 2 * TS, y: map.h * TS - 4 } : null;
      for (const g of map.gates || []) if (g.zone && Math.hypot(x - g.zone.x, (y - g.zone.y) * 1.3) < 44) return { at: g, x: g.zone.x, y: g.zone.y };   // 배 타는 동그라미
      const w = map.w * TS, h = map.h * TS, L = [[x < 1.5 * TS, 5, y], [x > w - 1.5 * TS, w - 5, y], [y < 1.5 * TS, x, 9], [y > h - 2.6 * TS, x, h - 3]];
      for (const [on, gx, gy] of L) { const g = on && X.gateAt(map, gx, gy); if (!g) continue; const v = g.side === 'l' || g.side === 'r', a = (g.a0 + 0.6) * TS, b = (g.a1 + 0.6) * TS, c = q => Math.max(a, Math.min(b, q)); return { at: g, x: v ? gx : c(gx), y: v ? c(gy) : gy }; }
      return null;
    }
    const houseAt = (map, x, y) => map.doors.find(b => (Math.abs((b.door.x + 0.5) * TS - x) < 26 && y > (b.door.y - 0.8) * TS && y < (b.door.y + 1.1) * TS) || (b.w && x > b.x * TS && x < (b.x + b.w) * TS && y > (b.y - 0.6) * TS && y < (b.y + b.h) * TS)) || null;   // 문이나 건물 몸
    function dgAt(map, x, y) { for (const [dx, dy] of [[0, 6], [0, 26], [0, -14], [-20, 6], [20, 6]]) { const d = X.dungeonAt(map, x + dx, y + dy); if (d && X.stand(map, x + dx, y + dy)) return { at: d, x: (Math.floor((x + dx) / TS) + 0.5) * TS, y: (Math.floor((y + dy - 6) / TS) + 0.7) * TS + 6 }; } return null; }
    function pick(x, y) {   // { mon } · { npc } · { to } · null = 그냥 땅
      const map = G.map, m = monAt(x, y); if (m) return { mon: m }; const n = npcAt(x, y), q = !map.room && X.nodeAt && (!n || n.wild) ? X.nodeAt(x, y) : null; if (q) return { node: q };   // 채집 자리 (gather.js) · 채집꾼(townsfolk.js wild)과 겹치면 자리가 먼저
      if (n) return { npc: n };
      const g = gateTo(map, x, y); if (g) return { to: g }; if (map.room) return null;
      const b = houseAt(map, x, y); if (b) return { to: { at: b, x: (b.door.x + 0.5) * TS, y: (b.door.y + 0.8) * TS } };
      const d = dgAt(map, x, y); return d ? { to: d } : null;
    }

    function go(x, y, pass, more) { const map = G.map; x = Math.max(5, Math.min(map.w * TS - 5, x)); y = Math.max(9, Math.min(map.h * TS - 3, y)); start(Object.assign({ gx: x, gy: y, pass: pass || [], path: route(map, x, y, pass || []) }, more)); return nav.path.length > 0; }
    function press(id, q) {   // 마우스를 누름 (q = 화면 자리)
      const p = X.world(q), k = pick(p.x, p.y); hold = null; if (X.nodeGo) X.nodeGo((k && k.node) || null);
      if (k && k.mon) { start({ mon: k.mon }); mark = null; return 'mon'; }
      if (k && k.npc) { const n = k.npc, s = n.talk || { x: n.x, y: n.y + (n.mural ? 30 : 24) }; if (go(s.x, s.y, [], { npc: n })) mark = { x: n.x, y: n.y + 4, t: 0 }; return 'npc'; }
      if (k && k.node) { go(k.node.sx || k.node.x, k.node.sy || k.node.y + 6); mark = { x: k.node.x, y: k.node.y + 4, t: 0 }; return 'node'; }
      if (k && k.to) { go(k.to.x, k.to.y, [k.to.at]); mark = { x: k.to.x, y: k.to.y, t: 0 }; return 'to'; }
      go(p.x, p.y); const e = nav.path[nav.path.length - 1]; if (e) mark = { x: e[0], y: e[1], t: 0 }; hold = { id, q, t: 0, wait: 0 }; return 'go';
    }
    const move = (id, q) => { if (hold && hold.id === id) { hold.q = q; return true; } return false; };
    const release = id => { if (hold && hold.id === id) { if (hold.t > HOLD) nav = null; hold = null; } };   // 끌고 다니다 놓으면 그 자리에 섬
    const kindAt = q => { if (!G.map) return ''; const p = X.world(q), k = pick(p.x, p.y); return !k ? '' : k.mon ? 'mon' : 'use'; };

    const clear = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 12); for (let i = 1; i < n; i++) if (X.solid(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true; };
    const inReach = (m, k) => { const y = G.py - 24, q = X.mPt(m, G.px, y); return Math.hypot(q.x - G.px, q.y - y) - q.rad < X.reach() * (k || 1) && (!X.ranged() || clear(G.px, y, q.x, q.y)); };
    // 이번 순간에 걸어갈 쪽 [x, y] (null = 안 걸음)
    function step(dt) {
      if (mark && (mark.t += dt) > 0.7) mark = null;
      if (!nav) return null; if (nav.map !== G.map || nav.keys !== G.keys || X.busy() || G.dead || G.ptDown) { stop(); return null; }
      nav.age += dt; nav.t -= dt;
      if (hold) {
        hold.t += dt; hold.wait -= dt;
        if (hold.t > HOLD && hold.wait <= 0) { hold.wait = 0.14; const p = X.world(hold.q), g = gateTo(G.map, p.x, p.y); if (Math.hypot(p.x - G.px, p.y - G.py) > 10) { if (g) go(g.x, g.y, [g.at]); else go(p.x, p.y); } else nav.path = []; }
      }
      if (nav.mon) {
        const m = nav.mon; if (m.dead || !G.mons.includes(m) || (X.idleSec && nav.age > X.idleSec)) { stop(); return null; }
        if (X.hidden(m)) return null;
        if (inReach(m, nav.near ? 1 : 0.85)) { nav.near = true; nav.path = []; nav.stuck = 0; X.hit(m); return null; }
        nav.near = false; if (nav.t <= 0) { nav.t = 0.25; nav.path = route(G.map, m.x, m.y + (m.boss ? 0 : 4), []); }
      }
      while (nav.path.length && Math.hypot(nav.path[0][0] - G.px, nav.path[0][1] - G.py) < 2.5) nav.path.shift();
      if (!nav.path.length) {
        if (nav.mon || hold) return null; const n = nav.npc; stop();
        if (n && !X.busy() && Math.hypot((n.talk || n).x - G.px, (n.talk || n).y - G.py) < (n.talk ? n.talk.r * 1.4 : n.mural ? 125 : 90)) { n.met = true; G.onNpc = n; X.talk(n); }
        return null;
      }
      // 막혀서 나아가지 못하면 길을 다시 찾고, 그래도 안 되면 멈춤
      const [tx, ty] = nav.path[0], d = Math.hypot(tx - G.px, ty - G.py);
      if (nav.lx != null && Math.hypot(G.px - nav.lx, G.py - nav.ly) < 0.2) { if ((nav.stuck += dt) > 0.5) { nav.stuck = 0; if ((nav.tries = (nav.tries || 0) + 1) > 2 && !nav.mon) { stop(); return null; } if (!nav.mon) nav.path = route(G.map, nav.gx, nav.gy, nav.pass); } } else nav.stuck = 0;
      nav.lx = G.px; nav.ly = G.py;
      const k = Math.max(0.17, Math.min(1, d / Math.max(0.1, X.speed() * dt))); return [(tx - G.px) / d * k, (ty - G.py) / d * k];
    }
    function draw(c, now) {   // 땅 위 표시: 갈 곳 = 노란 동그라미 · 겨눈 적 = 빨간 동그라미
      const ring = (x, y, r, col, a) => { c.save(); c.globalAlpha = a; c.lineWidth = 5; c.strokeStyle = '#0A0E24'; c.beginPath(); c.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); c.stroke(); c.lineWidth = 3; c.strokeStyle = col; c.stroke(); c.restore(); };
      if (mark) ring(mark.x, mark.y, 7 + 9 * (1 - Math.min(1, mark.t / 0.35)), '#FFE45C', Math.min(1, (0.7 - mark.t) / 0.3));
      const m = nav && nav.mon; if (m && !m.dead && !X.hidden(m)) ring(m.x, m.y, Math.max(18, Math.min(70, (m.spr.w || 40) * 0.42)) + Math.sin(now / 130) * 1.5, '#FF5A5A', 0.95);
    }
    return { press, move, release, stop, step, draw, kindAt, monAt, inReach, route, held: () => !!hold, target: () => (nav && nav.mon) || null, nav: () => nav };
  }
  window.GoRPGMouse = { engine };
})();
