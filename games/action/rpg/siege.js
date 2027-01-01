/* =========================================================
 * skillcom RPG — 공성전: 성벽과 성문의 체력 · 성벽 위에서 싸우기
 *  선생님 2026-12-29 23:26 「요괴 침공 또는 다른 나라가 쳐들어와서 공성전도 할 수 있게 성벽에 체력을 둬줘. 성벽 위에서 공격도 되고 아래에서 성벽 위에 공격도 하고
 *  성벽 아래에서 위로 공격하면 데미지 50%만 받게 해줘」
 *  riftui.js 다음, guildui.js 앞에서 부를 것. 내성이 있는 마을(map.cityWall.inner · world.js RING)에서만 움직임
 *  쳐들어온 적과 때(균열·나라 전쟁·요괴왕)는 riftui.js 의 것을 그대로 씀. 성벽 체력은 화면마다 따로 셈(서버에는 적지 않음)
 * ========================================================= */
(function () {
  const C = { GATE: 18000, WALL: 24000, HIT: 40, BIG: 160, UP: 0.5, FIX: 0.02, CLIMB: 0.05, CLIMBERS: 4, ONWALL: 16, ARROW: 1.5, RANGE: 380, DMG: 0.05, STONE: 2.6 };   // 문·벽 체력, 적이 한 번 칠 때, 우두머리, 아래에서 위로 칠 때의 몫, 싸움이 끝난 뒤 1초에 고치는 몫, 사다리로 오를 확률·수·머무는 초, 궁수가 쏘는 사이·거리·피해(최대 체력의 몫), 아래에서 던지는 사이
  const NM = { l: '서쪽', r: '동쪽', u: '북쪽', d: '남쪽' };
  function engine(X) {
    const { G, TS, Fx } = X, rnd = (a, b) => a + Math.random() * (b - a); let sg = null;
    const map = () => G.map, on = () => !!(sg && sg.map === G.map && !G.room), up = () => on() && !!G.sgUp;
    /* ---------- 성벽 모양 ---------- */
    function build(m) {
      const I = m.cityWall, X0 = I.x0 * TS, X1 = (I.x1 + 1) * TS, top = I.y0 * TS, bot = (I.y1 + 1) * TS, P = [], mid = s => { const g = I.gates.find(q => q.side === s); return (g.cut[0] + g.cut[1] + 1) / 2; };
      I.gates.forEach(g => { const c = mid(g.side), v = g.side === 'l' || g.side === 'r', cells = []; for (let a = g.cut[0]; a <= g.cut[1]; a++) { if (v) for (const x of g.side === 'l' ? [I.x0, I.x0 + 1] : [I.x1 - 1, I.x1]) cells.push([x, a]); else for (let y = g.side === 'u' ? I.y0 - 1 : I.y1 - 3; y <= (g.side === 'u' ? I.y0 + 2 : I.y1); y++) cells.push([a, y]); }
        const [tx, ty] = g.side === 'l' ? [I.x0 - 1.5, c] : g.side === 'r' ? [I.x1 + 2.5, c] : g.side === 'u' ? [c, I.y0 - 2.4] : [c, I.y1 + 2]; P.push({ gate: true, side: g.side, name: (I.names || {})[g.side] || `${NM[g.side]} 성문`, cells, tx: tx * TS, ty: ty * TS, bx: v ? (g.side === 'l' ? X0 + 32 : X1 - 32) : c * TS, by: v ? c * TS - 60 : g.side === 'u' ? top - 6 : bot - 64, max: C.GATE, hp: C.GATE }); });
      const seg = (side, a) => { const v = side === 'l' || side === 'r', cells = []; for (let k = a; k < a + 3; k++) { if (v) for (const x of side === 'l' ? [I.x0, I.x0 + 1] : [I.x1 - 1, I.x1]) cells.push([x, k]); else for (let y = side === 'u' ? I.y0 - 1 : I.y1 - 3; y <= (side === 'u' ? I.y0 + 2 : I.y1); y++) cells.push([k, y]); }
        const c = a + 1.5, [tx, ty] = side === 'l' ? [I.x0 - 1, c] : side === 'r' ? [I.x1 + 2, c] : side === 'u' ? [c, I.y0 - 1.6] : [c, I.y1 + 1.8]; P.push({ side, name: `${NM[side]} 성벽`, cells, tx: tx * TS, ty: ty * TS, bx: v ? (side === 'l' ? X0 + 32 : X1 - 32) : c * TS, by: v ? c * TS : side === 'u' ? top + 40 : bot - 50, max: C.WALL, hp: C.WALL }); };
      (I.weak || []).forEach(q => seg(q[0], q[1]));
      const A = []; (I.archers || []).forEach(([s, v]) => A.push(s === 'u' ? { s, x: v * TS, y: top - 12 } : s === 'd' ? { s, x: v * TS, y: bot - 103 } : { s, x: s === 'l' ? X0 + 28 : X1 - 28, y: v * TS })); A.forEach((a, i) => { a.cd = rnd(0, C.ARROW); a.ph = i * 1.7; a.down = 0; });
      return { map: m, I, X0, X1, top, bot, P, A, st: I.stairs || [], fly: [], lad: [], ver: 0, war: false, rep: 0 };
    }
    function settle(m) { G.sgUp = false; sg = m && m.cityWall && m.cityWall.inner && m.cityWall.stairs ? m.sg || (m.sg = build(m)) : null; if (!sg) return; sg.war = false;
      G.npcs.forEach(n => { const q = sg.st.find(z => n.x > z.x * TS - 40 && n.x < (z.x + 2) * TS + 40 && (z.s === 'u' ? n.y > sg.top && n.y < sg.top + 150 : n.y > sg.bot - 210 && n.y < sg.bot - 60)); if (!q) return; for (const d of [120, -120, 170, -170, 220]) if (!X.solid(m, n.x + d, n.y - 4) && !X.solid(m, n.x + d + 14, n.y - 4)) { n.x += d; n.ox = n.x; if (n.hx != null) n.hx = n.x; return; } }); }   // 계단 앞은 비워 둠
    const inside = (x, y) => sg && x > sg.X0 + 32 && x < sg.X1 - 32 && y > sg.top + 40 && y < sg.bot - 60, cellOf = p => p.cells;
    const holeAt = (x, y) => sg.P.some(p => !p.gate && p.hp <= 0 && p.cells.some(([a, b]) => x >= a * TS - 6 && x < a * TS + TS + 6 && y >= b * TS - 6 && y < b * TS + TS + 6));
    // 성벽 위에서 설 수 있는 곳: 네모로 이어진 성벽 길 + 계단
    const inStair = (x, y) => sg.st.find(q => x > q.x * TS + 4 && x < (q.x + 2) * TS - 4 && (q.s === 'u' ? y > sg.top + 2 && y < sg.top + 26 : y > sg.bot - 134 && y < sg.bot - 114));
    function stand(x, y) {
      const { X0, X1, top, bot } = sg; if (x < X0 + 14 || x > X1 - 14 || y < top - 28 || y > bot - 94) return false; if (holeAt(x, y)) return false;
      return y <= top + 4 || y >= bot - 120 || x <= X0 + 50 || x >= X1 - 50 || !!inStair(x, y);
    }
    function climb() {   // 계단을 밟으면 오르내림
      const x = G.px, y = G.py, q = sg.st.find(s => x > s.x * TS && x < (s.x + 2) * TS); if (!q) return; const { top, bot } = sg;
      if (!G.sgUp) { if (q.s === 'u' ? y > top && y < top + 40 : y > bot - 118 && y < bot - 80) { G.sgUp = true; G.py = q.s === 'u' ? top - 6 : bot - 106; if (!sg.told) { sg.told = 1; X.say('성벽 위에 올라왔어요. 아래에서 오는 공격은 피해를 절반만 받아요', 4.5); } } }
      else if (q.s === 'u' ? y > top + 18 : y < bot - 126) { G.sgUp = false; G.py = q.s === 'u' ? top + 56 : bot - 140; }
    }
    /* ---------- 공격 규칙 ---------- */
    const apart = m => on() && (!!m.up !== !!G.sgUp || !m.up && sg.war && !broken() && inside(m.x, m.y) !== inside(G.px, G.py)), broken = () => sg.P.some(p => p.hp <= 0);
    const hitK = m => (on() && m.up && !G.sgUp ? C.UP : 1);   // 내가 아래, 적이 성벽 위
    const hurtK = src => (up() && !(src && src.up) ? C.UP : 1);   // 내가 성벽 위, 적이 아래
    const over = (s, x, y) => { if (!on()) return false; if (!(s.over || s.mine && (G.sgUp || G.mons.some(m => m.up && !m.dead)))) return false; const I = sg.I, tx = Math.floor(x / TS), ty = Math.floor(y / TS); return tx >= I.x0 && tx <= I.x1 && ty >= I.y0 - 1 && ty <= I.y1 && (tx < I.x0 + 2 || tx > I.x1 - 2 || ty < I.y0 + 3 || ty > I.y1 - 4); };
    const shut = (m, x, y) => !!(sg && sg.map === m && sg.war && sg.P.some(p => p.gate && p.hp > 0 && p.cells.some(q => q[0] === x && q[1] === y)));
    const same = (m, o) => !on() || broken() || inside(m.x, m.y) === inside(o.x, o.y);
    function aim(m, nav) {   // 적이 칠 성문이나 성벽 (무너진 곳이 있으면 절반은 그리로 들어감)
      if (!on() || !sg.war || inside(m.x, m.y) || Math.random() > (broken() ? 0.3 : 0.65)) return null; const L = sg.P.filter(p => p.hp > 0).map(p => [Math.hypot(p.tx - m.x, p.ty - m.y) * (p.gate ? 0.7 : 1) + Math.random() * 260, p]).sort((a, b) => a[0] - b[0]); if (!L.length) return null;
      const p = L[0][1], c = nav.near(p.tx + rnd(-24, 24), p.ty, 3); return c < 0 ? null : { s: p, c, t: 40 };
    }
    function strike(p, m) {
      if (p.hp <= 0) return true; const d = m.r > 20 ? C.BIG : m.cr ? C.HIT / 8 : C.HIT; p.hp = Math.max(0, p.hp - d); p.fl = 0.2; Fx.burst(p.bx + rnd(-30, 30), p.by + rnd(-6, 22), 6, Fx.pal('earth')); if (Math.random() < 0.25) X.float(p.bx, p.by - 20, `-${d}`, '#FFB36B', false);
      if (p.hp <= 0) fall(p); else if (!p.gate && !m.up && m.r <= 20 && Math.random() < C.CLIMB && G.mons.filter(q => q.up && !q.dead).length < C.CLIMBERS) mount(m, p); return p.hp <= 0;
    }
    function mount(m, p) {   // 사다리를 걸고 성벽 위로
      const { X0, X1, top, bot } = sg; sg.lad.push({ x: m.x, y: m.y, s: p.side, t: C.ONWALL }); if (p.side === 'u') m.y = top - 8; else if (p.side === 'd') m.y = bot - 104; else m.x = p.side === 'l' ? X0 + 32 : X1 - 32; m.up = true; m.upT = C.ONWALL; m.go = null; m.nx = null; X.float(m.x, m.y - 70, '성벽에 올라왔다!', '#FF9A8A', true);
    }
    /* ---------- 무너짐과 고치기 ---------- */
    function patch(p, g) {   // 무너진 자리: 풀밭 조각을 울퉁불퉁하게 덮고 돌무더기를 놓음
      const xs = p.cells.map(q => q[0]), ys = p.cells.map(q => q[1]), x = Math.min(...xs) * TS - 10, y = Math.min(...ys) * TS - 20, w = (Math.max(...xs) + 1) * TS + 10 - x, h = (Math.max(...ys) + 1) * TS + 14 - y, c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d');
q.filter = 'blur(3px)'; q.fillStyle = '#5E4629'; for (let i = 0; i < 80; i++) { const a = X.hash(i, 3) * w, b = X.hash(i, 7) * h, e = Math.min(a, b, w - a, h - b), r = Math.min(26, e); if (r > 5) { q.beginPath(); q.ellipse(a, b, r, r * 0.8, 0, 0, 7); q.fill(); } } q.filter = 'none'; q.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 160; i++) { q.fillStyle = i % 2 ? 'rgba(150,118,74,.5)' : 'rgba(48,32,18,.4)'; q.fillRect(X.hash(i, 13) * w, X.hash(i, 17) * h, 3, 2); } q.globalCompositeOperation = 'source-over';
      const B = Array.from({ length: Math.round(w * h / 420) }, (_, i) => { const z = X.hash(i, 23); return { a: (z < 0.5 ? X.hash(i, 25) * 0.3 : 1 - X.hash(i, 25) * 0.3) * (w - 26) + 13, b: X.hash(i, 27) * (h - 26) + 13, r: 5 + X.hash(i, 29) * 8, t: X.hash(i, 31) * 3, k: i % 3 }; }).sort((u, v) => u.b - v.b);   // 가장자리에 더 많이 쌓인 성돌
      B.forEach(u => { q.save(); q.translate(u.a, u.b); q.fillStyle = 'rgba(20,12,6,.4)'; q.beginPath(); q.ellipse(2, u.r * 0.6, u.r * 1.1, u.r * 0.5, 0, 0, 7); q.fill(); q.rotate((u.t - 1.5) * 0.35); const W = u.r * 1.7, H = u.r * 1.15; q.fillStyle = '#6E6250'; q.fillRect(-W / 2, -H / 2, W, H); q.fillStyle = ['#D8CCB0', '#C9BB9A', '#E4DAC0'][u.k]; q.fillRect(-W / 2 + 1, -H / 2 + 1, W - 2, H * 0.62); q.fillStyle = '#A89A7A'; q.fillRect(-W / 2 + 1, -H / 2 + 1 + H * 0.62, W - 2, H * 0.38 - 2); q.restore(); });
      return { x, y, c, g };
    }
    function carve(p) {
      const m = sg.map, g = m.ground && m.ground.getContext('2d'); if (!g || p.gate || m.gjob) return; const q = p.pt = patch(p); q.on = m.ground; q.sv = document.createElement('canvas'); q.sv.width = q.c.width; q.sv.height = q.c.height; q.sv.getContext('2d').drawImage(m.ground, -q.x, -q.y); g.drawImage(q.c, q.x, q.y);
      if (p.side === 'd') (m.objs || []).forEach(o => { if (!o.wall || !o.img || o.x > q.x + q.c.width || o.x + o.img.width < q.x) return; const k = document.createElement('canvas'); k.width = o.img.width; k.height = o.img.height; const z = k.getContext('2d'); z.drawImage(o.img, 0, 0); z.globalCompositeOperation = 'destination-out'; z.fillRect(q.x + 8 - o.x, 0, q.c.width - 16, k.height); for (let i = 0; i < 12; i++) { z.beginPath(); z.arc((i % 2 ? q.x + 8 : q.x + q.c.width - 8) - o.x, i * 9, 5 + X.hash(i, 5) * 9, 0, 7); z.fill(); } q.ob = q.ob || []; q.ob.push([o, o.img]); o.img = k; });
    }
    function fall(p) {
      p.hp = 0; sg.ver++; if (!p.gate) { p.old = p.cells.map(([x, y]) => sg.map.at(x, y)); p.cells.forEach(([x, y]) => sg.map.set(x, y, 1)); carve(p); } for (let i = 0; i < 4; i++) Fx.burst(p.bx + rnd(-50, 50), p.by + rnd(-30, 30), 22, Fx.pal(i % 2 ? 'earth' : 'fire')); G.shake = Math.max(G.shake || 0, 9); G.title = { t: 0, text: `${p.name}${p.gate ? '이 뚫렸어요!' : '이 무너졌어요!'}`, sub: '적이 성안으로 들어오고 있어요' };
    }
    function mend(p) {
      sg.ver++; if (p.gate) return; const inHole = o => p.cells.some(([a, b]) => o.x >= a * TS - 10 && o.x < a * TS + TS + 10 && o.y >= b * TS - 4 && o.y < b * TS + TS + 6), me = { x: G.px, y: G.py }; if (inHole(me)) { p.hp = 0; return; } p.cells.forEach(([x, y], i) => sg.map.set(x, y, p.old[i])); const q = p.pt; if (q) { if (q.on === sg.map.ground) q.on.getContext('2d').drawImage(q.sv, q.x, q.y); (q.ob || []).forEach(([o, im]) => { o.img = im; }); p.pt = null; }
      G.npcs.forEach(n => { if (inHole(n)) { n.y += p.side === 'u' ? 110 : p.side === 'd' ? 100 : 0; n.x += p.side === 'l' ? -70 : p.side === 'r' ? 70 : 0; } });
    }
    /* ---------- 한 틱 ---------- */
    function war(I) { if (!on() || sg.war === !!I) return; sg.war = !!I; sg.ver++; if (I) { sg.I2 = I; X.say(`성문을 닫았어요! 계단으로 성벽에 올라가 활 든 군사들과 함께 막으세요`, 5); } else { G.mons.forEach(m => { m.up = false; }); sg.lad = []; } }
    function mon(m, dt, nav) {   // true = 여기서 움직임을 다 정함
      if (!on() || m.dead) return false;
      if (m.up) {
        m.hx = m.x; m.hy = m.y; m.upT -= dt; if (holeAt(m.x, m.y) || m.upT <= 0) { const { top, bot, X0, X1 } = sg, cx = (X0 + X1) / 2, s = m.y < top + 10 ? 'u' : m.y > bot - 124 ? 'd' : m.x < cx ? 'l' : 'r', c = nav.near(m.x + (s === 'l' ? 90 : s === 'r' ? -90 : 0), m.y + (s === 'u' ? 130 : s === 'd' ? -60 : 0), 5); if (c < 0) { m.upT = 4; return true; } m.up = false; m.x = (c % nav.w + 0.5) * TS; m.y = (Math.floor(c / nav.w) + 0.75) * TS; m.nx = null; m.go = null; return true; }
        const t = G.sgUp && !G.dead && Math.hypot(G.px - m.x, G.py - m.y) < 520 ? { x: G.px, y: G.py, me: 1 } : sg.A.filter(a => a.down <= 0).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0]; m.aggro = !!(t && t.me); if (!t || t.me) return true;
        const d = Math.hypot(t.x - m.x, t.y - m.y); if (d < 30) { t.down = 9; m.lunge = 0.25; X.float(t.x, t.y - 66, '쓰러졌어요', '#FFB0A0', true); } else { const s = m.spd * 0.7 * dt, ux = (t.x - m.x) / d * s, uy = (t.y - m.y) / d * s; if (stand(m.x + ux, m.y)) m.x += ux; if (stand(m.x, m.y + uy)) m.y += uy; } return true;
      }
      if (apart(m)) {   // 나와 성벽을 사이에 둠: 쫓지 않고, 내가 성벽 위에 있으면 돌이나 화살을 던짐
        const near = Math.hypot(G.px - m.x, G.py - m.y), was = m.aggro; m.aggro = false; m.path = null;
        if (G.sgUp && !G.dead && near < 330 && (m.stT = (m.stT == null ? rnd(0.4, C.STONE) : m.stT) - dt) <= 0) { m.stT = rnd(C.STONE * 0.8, C.STONE * 1.3); m.lunge = 0.2; const a = Math.atan2(G.py - 24 - (m.y - 34), G.px - m.x); G.shots.push({ x: m.x, y: m.y - 34, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, life: 1.6, dmg: m.atk * 0.9, lvl: m.lvl, r: 6, color: '#FF9A4A', color2: '#FFE0A0', mine: false, over: true }); }
        if (was) { m.nx = null; m.go = null; }
      }
      if (shut(sg.map, Math.floor(m.x / TS), Math.floor((m.y - 4) / TS))) { if (m.okx != null) { m.x = m.okx; m.y = m.oky; } m.nx = null; m.go = null; } else { m.okx = m.x; m.oky = m.y; }
      return false;
    }
    function tick(dt) {
      if (!sg) return; if (sg.map !== G.map) { G.sgUp = false; sg = null; return; } if (G.room) return; climb(); if (G.sgUp && !stand(G.px, G.py)) { G.sgUp = false; if (holeAt(G.px, G.py)) X.say('성벽이 무너져 아래로 떨어졌어요!', 3); else { const q = sg.st[0]; if (q) { G.px = (q.x + 1) * TS; G.py = q.s === 'u' ? sg.top + 70 : sg.bot - 140; } } }
      sg.P.forEach(p => { if (p.fl > 0) p.fl -= dt; if (p.pt ? p.pt.on !== sg.map.ground : p.hp <= 0 && !p.gate && sg.map.ground && !sg.map.gjob) carve(p); if (!sg.war && p.hp < p.max) { const z = p.hp <= 0; p.hp = Math.min(p.max, p.hp + p.max * C.FIX * dt); if (z) mend(p); } });
      sg.lad = sg.lad.filter(l => (l.t -= dt) > 0); const foes = sg.war ? G.mons.filter(m => m.rfI != null && !m.dead) : [];
      sg.A.forEach(a => { if (a.down > 0) { a.down -= dt; return; } if (!foes.length || (a.cd -= dt) > 0) return; let t = null, d = C.RANGE; foes.forEach(m => { const q = Math.hypot(m.x - a.x, m.y - a.y); if (q < d) { d = q; t = m; } }); a.cd = C.ARROW * rnd(0.8, 1.25); if (!t) { a.cd = 0.4; return; } a.f = t.x < a.x ? -1 : 1; a.sh = 0.25; sg.fly.push({ x: a.x, y: a.y - 34, x0: a.x, y0: a.y - 34, m: t, t: 0, T: Math.max(0.18, d / 620) }); });
      sg.A.forEach(a => { if (a.sh > 0) a.sh -= dt; });
      sg.fly = sg.fly.filter(f => { f.t += dt; const m = f.m; if (f.t < f.T) return !m.dead; if (!m.dead) { m.hp -= m.max * (m.r > 20 ? C.DMG * 0.2 : C.DMG); m.flash = 0.12; Fx.burst(m.x, m.y - 28, 4, Fx.pal('light')); if (m.hp <= 0) { m.dead = true; m.noRespawn = true; Fx.death(m.x, m.y - 28, m.def.colors, false); } } return false; });
    }
    /* ---------- 그리기 ---------- */
    function list(L, now) {
      if (!on()) return; const BW = sg.I.bow || ['jo_bow', 'tw_jo_bow'], fr = X.img(BW[0]) || X.img('jo_bow'), tw = X.img(BW[1]) || X.img('tw_jo_bow');
      sg.A.forEach(a => L.push({ y: a.y, drp: c => { if (a.down > 0) { c.save(); c.globalAlpha = 0.9; c.translate(a.x, a.y); c.rotate(1.35); if (fr) c.drawImage(fr, -20, -58, 40, 61); c.restore(); return; } c.save(); c.fillStyle = 'rgba(20,14,30,.3)'; c.beginPath(); c.ellipse(a.x, a.y, 14, 4.5, 0, 0, 7); c.fill(); c.translate(a.x, a.y + 2 + (a.sh > 0 ? -2 : Math.sin(now / 620 + a.ph) * 0.8)); const s = a.s, f = s === 'l' ? -1 : s === 'r' ? 1 : a.f || 1; if (f < 0) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
        if (s === 'd') { if (fr) { const w = 62 * fr.naturalWidth / fr.naturalHeight; c.drawImage(fr, -w / 2, -62, w, 62); } } else if (tw) { const w = tw.naturalWidth / 4, k = 62 / tw.naturalHeight; c.drawImage(tw, (s === 'u' ? 2 : 1) * w, 0, w, tw.naturalHeight, -w * k / 2, -62, w * k, 62); } c.restore(); } }));
      sg.fly.forEach(f => L.push({ y: 1e6, drp: c => { const k = f.t / f.T, x = f.x0 + (f.m.x - f.x0) * k, y = f.y0 + (f.m.y - 28 - f.y0) * k - Math.sin(k * Math.PI) * 26, k2 = k + 0.04, x2 = f.x0 + (f.m.x - f.x0) * k2, y2 = f.y0 + (f.m.y - 28 - f.y0) * k2 - Math.sin(k2 * Math.PI) * 26, a = Math.atan2(y2 - y, x2 - x); c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = '#4A2E14'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-13, 0); c.lineTo(9, 0); c.stroke(); c.fillStyle = '#FFF3C8'; c.beginPath(); c.moveTo(14, 0); c.lineTo(7, -3.4); c.lineTo(7, 3.4); c.fill(); c.fillStyle = '#E2463A'; c.fillRect(-14, -3, 5, 6); c.restore(); } }));
      if (sg.war) sg.P.forEach(p => { if (!p.gate || p.hp <= 0 || p.side === 'l' || p.side === 'r') return; const d = p.side === 'd', by = d ? sg.bot : sg.top + 97, [w, h, sq] = ((sg.I.art || {})[p.side] || [])[2] || (sg.I.door || {})[p.side] || (d ? [23, 44] : [19, 34]); L.push({ y: d ? sg.bot - 25 : sg.top + 74, drp: c => {   // 닫힌 문짝
        c.save(); c.beginPath(); c.moveTo(p.bx - w, by); if (sq) { c.lineTo(p.bx - w, by - h); c.lineTo(p.bx + w, by - h); } else { c.lineTo(p.bx - w, by - h + w); c.arc(p.bx, by - h + w, w, Math.PI, 0); } c.lineTo(p.bx + w, by); c.clip(); c.fillStyle = '#7A3B26'; c.fillRect(p.bx - w, by - h - 2, w * 2, h + 2); c.fillStyle = '#4E2214'; for (let i = -w; i < w; i += 8) c.fillRect(p.bx + i, by - h, 1.5, h); c.fillRect(p.bx - 1.5, by - h, 3, h); c.fillStyle = '#E8BE54'; for (let j = 1; j < 4; j++) for (const i of [-0.72, -0.28, 0.28, 0.72]) { c.beginPath(); c.arc(p.bx + i * w, by - h + j * h / 4, 2, 0, 7); c.fill(); } c.restore(); } }); });
      sg.lad.forEach(l => L.push({ y: l.s === 'u' ? sg.top - 30 : l.y - 1, drp: c => { const v = l.s === 'u' || l.s === 'd'; c.save(); c.strokeStyle = '#7A4E28'; c.lineWidth = 4; if (v) { const y0 = l.s === 'd' ? sg.bot + 14 : sg.top - 54, y1 = l.s === 'd' ? sg.bot - 104 : sg.top - 14; c.beginPath(); c.moveTo(l.x - 11, y0); c.lineTo(l.x - 9, y1); c.moveTo(l.x + 11, y0); c.lineTo(l.x + 9, y1); c.stroke(); c.lineWidth = 3; for (let i = 1; i < 9; i++) { const y = y0 + (y1 - y0) * i / 9; c.beginPath(); c.moveTo(l.x - 10, y); c.lineTo(l.x + 10, y); c.stroke(); } } else { const x0 = l.s === 'l' ? sg.X0 - 30 : sg.X1 + 30, x1 = l.s === 'l' ? sg.X0 + 12 : sg.X1 - 12; c.beginPath(); c.moveTo(x0, l.y + 6); c.lineTo(x1, l.y - 26); c.moveTo(x0, l.y - 12); c.lineTo(x1, l.y - 44); c.stroke(); } c.restore(); } }));
      sg.P.forEach(p => { if (p.hp >= p.max && !(sg.war && p.gate)) return; L.push({ y: 1e6 + 1, drp: c => { const w = p.gate ? 96 : 70, k = p.hp / p.max, x = p.bx - w / 2, y = p.by; c.save(); c.fillStyle = '#1D2340'; c.fillRect(x - 2, y - 2, w + 4, 12); c.fillStyle = p.fl > 0 ? '#FFFFFF' : k > 0.5 ? '#7CF0A0' : k > 0.2 ? '#FFD23F' : '#FF6B6B'; c.fillRect(x, y, w * k, 8); c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; const t = p.hp <= 0 ? (p.gate ? '뚫림' : '무너짐') : sg.war ? `${p.name} ${Math.ceil(p.hp).toLocaleString()}` : '고치는 중'; c.strokeText(t, p.bx, y - 5); c.fillStyle = '#FFF3C8'; c.fillText(t, p.bx, y - 5); c.restore(); } }); });
    }
    const alpha = o => (o.under && !G.room && Math.abs(G.px - o.cx) < o.pw * 0.5 && G.py < o.by + 6 && G.py > o.by - o.pw * 1.7 && !(o.gv ? false : G.sgUp) ? 0.5 : 1);   // 성문 밑이나 뒤를 지날 때 비쳐 보임
    return { C, settle, war, tick, mon, aim, strike, list, stand, up, apart, hitK, hurtK, over, shut, same, inside, alpha, ver: () => (sg ? sg.ver : 0), dbg: () => sg, fall };
  }
  window.GoRPGSiege = { C, engine };
})();
