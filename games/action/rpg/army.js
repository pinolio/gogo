/* =========================================================
 * skillcom RPG — 큰 싸움: 균열·나라 전쟁·요괴왕 침공에 나오는 졸개 떼와 우리 군사 부대
 *  선생님 2027-01-01 「병력을 더 배치해줘. 그리고 요괴도 더 나오게 해줘. 숫자가 적어서 정말 없어보여. 더 규모가 크게해줘」
 *  졸개(m.cr)  : 체력 절반, 경험치·골드·전리품은 넷에 하나, 잡은 수도 넷에 하나로 셈. 먼저 덤비지 않고 군사와 싸움 (때리면 덤빔)
 *                그래서 예전처럼 나오는 보통 적의 수·세기·보상은 그대로이고, 화면의 규모만 커짐
 *  부대(n.sq)  : 우리 군사와 원군. 말을 걸 수 없음. 쓰러지면 잠시 뒤 뒤쪽에서 새 군사가 달려옴
 *  riftui.js·demon.js 보다 먼저 부를 것
 * ========================================================= */
(function () {
  'use strict';
  const C = {
    FOE: 34, BFOE: 50, SOL: 22, BSOL: 32, TOUCH: 0.6, LOW: 0.6,   // 졸개 수(보통·큰 싸움), 우리 군사 수, 휴대폰과 느린 기기에서는 이 몫만큼
    FIRST: 0.7, WAVE: 9, EVERY: 2.5, BACK: 0.6, HP: 0.5, PAY: 0.25, EACH: 4,   // 처음 한꺼번에 나오는 몫, 한 떼의 수, 떼가 나오는 사이(초), 군사 한 명이 다시 오는 사이
    DMG: 0.07, LIFE: 18, SEE: 420, REACH: 44, SPD: 82
  };
  function engine(X) {
    const { G, TS, Fx } = X, rnd = (a, b) => a + Math.random() * (b - a), few = () => (G.touch ? C.TOUCH : 1) * (Fx.fxK != null && Fx.fxK < 0.75 ? C.LOW : 1);
    const caps = big => { const k = few(); return { foe: Math.round((big ? C.BFOE : C.FOE) * k), sol: Math.round((big ? C.BSOL : C.SOL) * k) }; };
    const MC = window.GoRPGMarch ? window.GoRPGMarch.engine(X) : null; let cnt = 0;   // 행군 장면과 깃발 (march.js)
    const crowd = m => { m.cr = 1; m.kind = 'calm'; m.max = m.hp = Math.max(1, Math.round(m.hp * C.HP)); m.exp = Math.max(1, Math.round(m.exp * C.PAY)); m.gold = Math.max(1, Math.round(m.gold * C.PAY)); m.jx = rnd(-13, 13); m.jy = rnd(-9, 9); m.cdh = rnd(0.2, 1.2); if (MC) MC.bearFoe(m); return m; };
    const skip = m => !!m.cr && ++cnt % C.EACH !== 0;   // 잡은 수는 졸개 넷에 하나
    const squad = () => G.npcs.filter(n => n.sq);
    function soldier(a, x, y) { const n = { key: 'rsol', aid: 1, sq: 1, worker: true, def: { name: a[1], img: a[0], h: 68, color: '#FFFFFF', lines: ['물러서지 마라!'] }, x, y, ox0: x, oy0: y, face: G.px > x ? -1 : 1, ph: Math.random() * 6, hpq: C.LIFE, atk: rnd(0, 1) }; if (MC) MC.bear(n); G.npcs.push(n); return n; }
    const sweep = () => { for (let i = G.mons.length - 1; i >= 0; i--) if (G.mons[i].cr && G.mons[i].dead) G.mons.splice(i, 1); };   // 쓰러진 졸개가 쌓이지 않게
    const step = (o, dx, dy) => { const m = G.map; if (!X.solid(m, o.x + dx, o.y - 4 + dy)) { o.x += dx; o.y += dy; return true; } const s = Math.hypot(dx, dy); if (Math.abs(dx) > 0.05 && !X.solid(m, o.x + Math.sign(dx) * s, o.y - 4)) { o.x += Math.sign(dx) * s; return true; } if (Math.abs(dy) > 0.05 && !X.solid(m, o.x, o.y - 4 + Math.sign(dy) * s)) { o.y += Math.sign(dy) * s; return true; } return false; };
    const nearest = (o, L, see, ok) => { let t = null, d = see; for (const q of L) { if (q.dead || q.hpq <= 0 || ok && !ok(q, o)) continue; const e = Math.hypot(q.x - o.x, (q.y - o.y) * 1.2); if (e < d) { d = e; t = q; } } return [t, d]; };
    // 겹쳐 선 사람을 조금씩 벌림 (길을 따라 걷는 중인 적은 빼고)
    function spread(L, dt) {
      const Q = L.filter(o => o.nx == null), s = 90 * dt; Q.sort((a, b) => a.x - b.x);
      for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length && Q[j].x - Q[i].x < 38; j++) { const a = Q[i], b = Q[j], dy = b.y - a.y; if (Math.abs(dy) > 25) continue; const dx = b.x - a.x || 0.1, d = Math.hypot(dx, dy) || 1, ux = dx / d * s, uy = (dy || 0.1) / d * s * 0.7; if (!X.solid(G.map, a.x - ux, a.y - 4 - uy)) { a.x -= ux; a.y -= uy; } if (!X.solid(G.map, b.x + ux, b.y - 4 + uy)) { b.x += ux; b.y += uy; } }
    }
    function soldiers(S, L, dt, ok) {
      S.forEach(n => {
        n.walk = (n.walk || 0) + dt; n.moving = false; const [t, d] = nearest(n, L, C.SEE, ok), x = t ? t.x : n.ox0, y = t ? t.y : n.oy0, e = t ? d : Math.hypot(x - n.x, y - n.y);
        if (e > (t ? C.REACH : 10)) { const q = Math.hypot(x - n.x, y - n.y) || 1, s = Math.min(q, C.SPD * dt); n.moving = step(n, (x - n.x) / q * s, (y - n.y) / q * s); if (Math.abs(x - n.x) > 4) n.face = x < n.x ? -1 : 1; }
        else if (t && (n.atk -= dt) <= 0) { n.atk = rnd(0.8, 1.3); n.face = t.x < n.x ? -1 : 1; n.hitT = 0.2; n.sw = performance.now(); t.hp -= t.max * (t.cr ? C.DMG : t.r > 20 ? 0.004 : 0.02); t.flash = 0.12; if (Math.random() < 0.5) Fx.burst(t.x, t.y - 28, 4, Fx.pal('light')); if (t.hp <= 0) { t.dead = true; t.noRespawn = true; Fx.death(t.x, t.y - 28, t.def.colors, false); } }
      });
    }
    // 졸개가 가까운 군사와 싸움. 싸우고 있으면 true
    function duel(m, S, dt, ok) {
      const [t, d] = nearest(m, S, C.REACH + 14, ok); if (!t) return false; m.nx = null; if (d > C.REACH) return false; m.fcx = t.x < m.x ? -1 : 1;
      if ((m.cdh = (m.cdh || 0) - dt) <= 0) { m.cdh = rnd(0.9, 1.4); m.lunge = 0.25; if (m.nd) m.nd.sw = performance.now(); if (--t.hpq <= 0) { Fx.burst(t.x, t.y - 28, 8, Fx.pal('earth')); G.npcs = G.npcs.filter(n => n !== t); } } return true;
    }
    /* 들판의 큰 싸움: o = { x, y 적이 나오는 곳, big, make(x, y) 적 하나 만들기, arm() 군사 [그림, 이름], cine 행군 장면(march.js) } · o.mc 가 있으면 행군하는 중 */
    function field(o) {
      const map = G.map, dir = G.px < o.x ? -1 : 1, cap = () => caps(o.big); let t = 0.3, bt = 0, sw = 0, first = true;
      const free = (cx, cy, rx, ry) => { for (let i = 0; i < 14; i++) { const x = cx + rnd(-rx, rx), y = cy + rnd(-ry, ry); if (x > 50 && y > 70 && x < map.w * TS - 50 && y < map.h * TS - 30 && !X.solid(map, x, y - 4) && !X.solid(map, x - 10, y - 4) && !X.solid(map, x + 10, y - 4)) return [x, y]; } return null; };
      const foeAt = far => { const p = free(o.x + dir * (far ? 70 : 20), o.y + 24, far ? 120 : 70, far ? 110 : 46); if (!p) return; const m = crowd(o.make(p[0], p[1])); m.hx = m.x; m.hy = m.y; if (o.fx && !far) o.fx(m); };
      const solAt = far => { const p = free(o.x + dir * (far ? 420 : 260), o.y + 30, far ? 50 : 70, 130); if (p) soldier(o.arm(), p[0], p[1]); };
      return dt => {
        if (o.mc && !o.mc.tick(dt)) o.mc = null; if (o.mc || G.map !== map || G.room || X.sync()) return; const K = cap();
        if (first && MC && !o.stop && MC.want(o)) { first = false; t = C.EVERY; o.mc = MC.start(o, { sol: K.sol, foe: Math.round(K.foe * C.FIRST) }, { sol: (x, y) => soldier(o.arm(), x, y), foe: (x, y) => crowd(o.make(x, y)), free }); if (o.mc) return; first = true; t = 0; }
        const L = G.mons.filter(m => m.cr && !m.dead); let S = squad(); if (!o.stop) {
          if ((t -= dt) <= 0 && !G.dead) { t = C.EVERY; const n = first ? Math.round(K.foe * C.FIRST) : Math.min(C.WAVE, K.foe - L.length); for (let i = 0; i < n; i++) foeAt(first); if (first) { for (let i = 0; i < K.sol; i++) solAt(false); first = false; } }
          if ((bt -= dt) <= 0) { bt = C.BACK; if (!first && S.length < K.sol) solAt(true); } }
        if ((sw += dt) > 2) { sw = 0; sweep(); } const A = G.mons.filter(m => !m.dead && m.rfI != null || m.inv && !m.dead); S = squad(); soldiers(S, A, dt);
        L.forEach(m => { m.wx = m.wy = 0; m.wt = 9; m.hx = m.x; m.hy = m.y; if (m.aggro && !G.dead || m.stun > 0) return; m.aggro = false; if (duel(m, S, dt)) return; const [q] = nearest(m, S, 700), s = m.spd * 0.75 * (m.slow > 0 ? 0.5 : 1) * dt; if (q) { const d = Math.hypot(q.x - m.x, q.y - m.y) || 1; step(m, (q.x - m.x) / d * s, (q.y - m.y) / d * s); } });
        spread(L.concat(S), dt);
      };
    }
    return { C, MC, caps, crowd, skip, squad, soldier, sweep, soldiers, duel, spread, field };
  }
  window.GoRPGArmy = { C, engine };
})();
