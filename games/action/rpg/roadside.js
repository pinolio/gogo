/* 시즌 2 「길에서 생기는 일」 (선생님 12/24 11:10): 보물 상자 · 황금 도깨비 · 길에서 만나는 사람
 *  상자 = 모두 45개 (처음엔 홀수 사냥터에 하나씩) · 길에서 떨어진 풀숲에 놓임 · 연 상자는 6시간 뒤에, 가 본 다른 사냥터 가운데 한 곳에 생김 (선생님 12/24 23:32)
 *  저장 S.road.cx = [[사냥터 번호, 자리 씨앗, 열리는 때 ms]…] · 예전 저장 S.road.ch = { 번호: 연 때 } 는 처음 한 번 옮겨 적음 (지우지 않음)
 *  도깨비·사람 = 사냥터 1~90 (보스 사냥터 빼고) 에서 가끔 · 파티원과 같은 맵에 있을 때 도깨비와 상인은 안 나옴 (몬스터를 방장이 정하므로)
 *  숫자는 CFG 만 고치면 됨. gold·exp = 그 사냥터 몬스터 몇 마리 몫인지 */
(function () {
  'use strict';
  const JS = window.GoRPGJobSkill, spr = JS.spr;
  // v426 보물 상자: 흙바닥까지 한 그림이라 테두리·그림자를 따로 그리지 않음 (테두리가 있으면 땅에서 떠 보임)
  const chest = (c, open, x, y) => { const im = JS.img(open ? 'ch2' : 'ch1'); if (!im) return; const w = 66, h = w * im.naturalHeight / im.naturalWidth; c.drawImage(im, Math.round(x - w / 2), Math.round(y - h), w, h); };
  const CFG = {
    chest: { wait: 21600, gold: 30, exp: 0, pot: 2, gear: 0.25 },
    gob: { enter: 0.10, stay: 0.08, wait: 240, life: 25, hp: 8, bit: 4, gold: 50 },   // 들어올 때·머무는 동안(40초마다) 나올 확률 · 다시 나올 때까지(초) · 달아나기까지(초) · 체력(보통 몬스터의 몇 배) · 맞을 때마다 떨어뜨리는 골드(8번) · 잡으면
    npc: { enter: 0.15, stay: 0.10, wait: 300, gold: 40, exp: 8, pot: 2 },
    stayEvery: 40, foxes: 6, foxT: 60, girlT: 60, herbs: 3, herbT: 60
  };
  const F = '"Jua", "Malgun Gothic", sans-serif', TS = 32;
  const tag = (c, t, x, y, col, sz) => { c.font = (sz || 13) + 'px ' + F; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3.5; c.strokeStyle = '#1D2340'; c.strokeText(t, x, y); c.fillStyle = col || '#FFF6C2'; c.fillText(t, x, y); };
  const mark = (c, x, y, now) => { y -= Math.abs(Math.sin(now / 260)) * 6; c.fillStyle = '#1D2340'; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); c.fillStyle = '#FFD23F'; c.beginPath(); c.arc(x, y, 9.5, 0, 7); c.fill(); c.fillStyle = '#1D2340'; c.fillRect(x - 1.5, y - 6, 3, 7); c.fillRect(x - 1.5, y + 3, 3, 3); };

  const banner = (c, tx, W, y, hot) => { c.font = '17px ' + F; const w = c.measureText(tx).width + 34; c.fillStyle = 'rgba(10,14,36,.88)'; c.beginPath(); c.roundRect(W / 2 - w / 2, y, w, 32, 16); c.fill(); c.lineWidth = 2.5; c.strokeStyle = hot ? '#FF7A5A' : '#FFD23F'; c.stroke(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = hot ? '#FFC0A8' : '#FFF6C2'; c.fillText(tx, W / 2, y + 17); };
  const arrow = (c, G, cam, now, x, y, col) => { const X0 = G.px - cam.x, Y0 = G.py - 26 - cam.y, dx = x - cam.x - X0, dy = y - cam.y - Y0, d = Math.hypot(dx, dy); if (d < 120) return; const a = Math.atan2(dy, dx), R = 70 + 5 * Math.sin(now / 160); c.save(); c.translate(X0 + Math.cos(a) * R, Y0 + Math.sin(a) * R * 0.9); c.rotate(a); c.fillStyle = col; c.strokeStyle = '#1D2340'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(15, 0); c.lineTo(-8, -11); c.lineTo(-3, 0); c.lineTo(-8, 11); c.closePath(); c.stroke(); c.fill(); c.restore(); };

  function engine(X) {
    const { G, Fx, float } = X, A = { gob: null, q: null, map: null, stay: 0 };
    const st = () => { const S = X.S(); const r = S.road && typeof S.road === 'object' ? S.road : (S.road = {}); if (!r.ch || typeof r.ch !== 'object' || Array.isArray(r.ch)) r.ch = {}; return r; };
    // 보물 상자 45개: 사냥터 하나에 많아야 하나
    const CHN = 45, boxes = () => {
      const r = st(), n = Date.now(), ok = q => Array.isArray(q) && q[0] >= 1 && q[0] <= 90 && q[0] % 10 && Number.isInteger(q[0]);
      if (!Array.isArray(r.cx) || r.cx.length !== CHN || !r.cx.every(ok) || new Set(r.cx.map(q => q[0])).size !== CHN) r.cx = Array.from({ length: CHN }, (_, i) => { const no = i * 2 + 1, t = +r.ch[no] || 0; return [no, 1, t ? Math.min(t, n) + CFG.chest.wait * 1000 : 0]; });
      r.cx.forEach(q => { q[2] = Math.min(+q[2] || 0, n + CFG.chest.wait * 1000); }); return r.cx;   // 기기 시계가 앞서 있던 때의 값도 6시간을 넘지 않게
    };
    const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 16777619) ^ b; h = Math.imul(h ^ (h >>> 15), 0x5bd1e995); return (h ^ (h >>> 13)) >>> 0; };
    function chestAt(seed) {   // 길에서 3.5칸, 출구·이정표에서 6칸 넘게 떨어진 빈 곳 (같은 씨앗이면 늘 같은 자리)
      const map = G.map, roads = [].concat(...(map.roads || []).map(r => r.d)), gs = (map.gates || []).map(g => X.gatePos(map, g)).concat(map.way || []), L = X.spots(map);
      const far = L.filter(p => roads.every(q => Math.hypot(q[0] * TS - p.x, q[1] * TS - p.y) > 3.5 * TS) && gs.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 6 * TS)), Z = far.length ? far : L; if (!Z.length) return null;
      const p = Z[hash(M().no, seed) % Z.length]; return { x: p.x, y: p.y };
    }
    function nextChest(q) {   // 연 상자가 다음에 생길 곳
      const S = X.S(), used = new Set(boxes().map(b => b[0])), L = (S.visited || []).map(v => /^f(\d+)$/.exec(v)).filter(Boolean).map(m => +m[1]).filter(n => n % 10 && !used.has(n)); if (L.length) q[0] = L[Math.floor(Math.random() * L.length)];   // 빈 사냥터가 없으면 같은 곳의 다른 자리
      q[1] = 1 + Math.floor(Math.random() * 99999); q[2] = Date.now() + CFG.chest.wait * 1000;
    }
    const chMap = () => okMap() && !M().sid;
    const M = () => G.map.M, F_ = () => X.F, near = (o, r) => Math.hypot(G.px - o.x, G.py - o.y) < r;
    const okMap = () => !!(G.map && !G.room && !G.duel && M().flow && !M().boss);
    const pay = (r, x, y) => { const lv = M().rec, S = X.S(), g = Math.round(F_().monGold(lv) * r.gold); S.gold += g; float(x, y, `+${g.toLocaleString()} G`, '#FFD23F', true); if (r.exp) X.exp(Math.round(F_().monExp(lv) * r.exp)); if (r.pot) { const t = Math.min(9, M().region + 1); X.item('hp' + t, r.pot); X.item('mp' + t, r.pot); } X.dirty(); return g; };
    const coins = (x, y, n) => Fx.burst(x, y, n, ['#FFF6C2', '#FFD23F', '#FFB020', '#FFE98A'], { min: 60, max: 190, shape: 'star', lmin: 0.4, lmax: 0.9 });
    const spots = (lo, hi, from) => { const f = from || { x: G.px, y: G.py }, L = X.spots(G.map), a = L.filter(p => { const d = Math.hypot(p.x - f.x, p.y - f.y); return d > lo && d < hi; }); return a.length ? a : L; };
    const pick = L => L[Math.floor(Math.random() * L.length)];
    const roadSpot = (lo, hi) => { const R = G.map.roads && G.map.roads[0], L = spots(lo, hi), N = R ? L.filter(p => R.d.some(q => Math.hypot(q[0] * TS - p.x, q[1] * TS - p.y) < 70)) : []; return pick(N.length ? N : L); };
    const now0 = () => Date.now();

    /* ---- 황금 도깨비 ---- */
    function spawnGob() {
      const p = pick(spots(190, 330)); if (!p) return; const m = X.mk(Object.assign({}, M().mon, { name: '황금 도깨비', rd: 'gob', noKnock: false }), M().rec);
      Object.assign(m, { rd: 'gob', x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, atk: 0, gold: 0, exp: 0, t: CFG.gob.life, a: Math.random() * 6.28, bit: 8, el: null, face: 1, spr: Object.assign({}, m.spr, { w: 56, h: 62, wait: false }) }); m.max = m.hp = Math.round(F_().monHp(M().rec) * CFG.gob.hp);
      G.mons.push(m); A.gob = m; st().gob = now0(); m.born = performance.now(); ['gr1', 'gr2', 'gr3', 'gr4', 'gr5', 'gr6', 'gd1', 'gd2', 'gd3', 'gd4', 'gd5'].forEach(JS.img || (() => 0)); coins(p.x, p.y - 30, 24); G.title = { t: 0, text: '황금 도깨비!', sub: '달아나기 전에 잡으면 골드를 쏟아요' }; X.ding();
    }
    /* 도깨비 동작 (12/28 선생님 「황금도깨비 모션 업그레이드」): 달리기 여섯 장 gr1~6 · 킥킥 gd1 · 깡충 gd2 · 빙글 gd3 · 메롱 gd4 · 깜짝 gd5
     *  멀찍이 달아나면 멈춰서 춤추고 놀림 · 나타날 때 톡 튀어나옴 · 잡으면 동전을 쏟으며 날아감 · 시간이 다 되면 연기 속으로 뿅 */
    const DANCE = [[1, 2, 1, 2, 1, 2], [2, 3, 2, 3, 2, 3], [1, 4, 4, 4, 1, 4]];
    function gobGone(m, how) { m.dead = true; A.gob = null; if (m.rd === 'gob') A.out = { x: m.x, y: m.y, f: m.face || 1, t0: performance.now(), how: how || 'puff' }; }
    function gobPose(m, now) {   // [그림, 위로 뜬 높이, 가로 배율, 세로 배율, 기울기]
      const T = now / 1000; if (m.ow > 0 || m.stun > 0) return ['gd5', m.ow > 0 ? Math.sin(Math.min(1, m.ow / 0.45) * Math.PI) * 16 : 0, 1, 1, m.stun > 0 ? Math.sin(T * 9) * 0.06 : -0.1];
      if (m.dz > 0) { const L = DANCE[m.dk || 0], q = (1.8 - m.dz) / 0.3, i = Math.min(5, Math.floor(q)), k = q - Math.floor(q), n = L[i], up = n === 2 ? Math.sin(k * Math.PI) * 13 : Math.abs(Math.sin(k * Math.PI)) * 3, sq = 1 - 0.07 * Math.cos(k * Math.PI * 2); return ['gd' + n, up, 2 - sq, sq, n === 3 ? Math.sin(k * Math.PI) * 0.12 : 0]; }
      const u = (m.st || 0) / 15, i = Math.floor(u) % 6, k = u % 1; return ['gr' + (i + 1), Math.abs(Math.sin(u / 3 * Math.PI)) * 5, 1, 1 - 0.035 * Math.cos(k * Math.PI * 2), 0.05]; }
    function gobSpr(c, id, x, y, sx, sy, rot, f, a) { c.save(); c.translate(x, y); c.scale(sx, sy); c.translate(-x, -y); spr(c, id, x, y + 2, 96, f, a, rot); c.restore(); }

    /* ---- 길에서 만나는 사람 ---- */
    function spawnNpc(k) {
      const p = roadSpot(230, 620); if (!p) return; const K = k || pick(X.sync() ? ['girl', 'gran'] : ['merc', 'girl', 'gran']);
      A.q = { k: K, x: p.x, y: p.y, st: 'wait', t: 0, f: G.px < p.x ? -1 : 1 }; st().npc = now0();
    }
    const NAME = { merc: '짐수레 상인', girl: '길 잃은 아이', gran: '약초 할머니' };
    function start(q) {
      q.st = 'go'; X.ding();
      if (q.k === 'merc') { q.t = CFG.foxT; q.m = []; for (let i = 0; i < CFG.foxes; i++) { const a = i / CFG.foxes * 6.28, L = spots(60, 230, q), p = L.length ? L[Math.floor((i + Math.random()) / CFG.foxes * L.length)] : { x: q.x + Math.cos(a) * 90, y: q.y + Math.sin(a) * 60 }; const m = X.mk(Object.assign({}, M().mon, { name: '여우 도적', rd: 'fox' }), M().rec); Object.assign(m, { rd: 'fox', x: p.x, y: p.y, hx: q.x, hy: q.y, noRespawn: true, aggro: true, face: 1, spr: Object.assign({}, m.spr, { w: 50, h: 62, wait: false }) }); G.mons.push(m); q.m.push(m); Fx.burst(p.x, p.y - 24, 8, Fx.pal('earth')); } X.say(`상인: 여우 도적이 짐을 노려요! ${CFG.foxes}마리를 쫓아 주세요!`, 4); }
      else if (q.k === 'girl') { q.t = CFG.girlT; let b = null, bd = -1; for (let i = 0; i < 10; i++) { const p = pick(spots(420, 1000, q)), d = Math.hypot(p.x - q.x, p.y - q.y); if (d > bd) { bd = d; b = p; } } q.to = { x: b.x, y: b.y }; X.say('아이: 할머니를 잃어버렸어요… 노란 화살표 쪽으로 같이 가 주세요!', 4); }
      else { q.t = CFG.herbT; q.h = []; for (let i = 0; i < CFG.herbs; i++) { let p; for (let n = 0; n < 12; n++) { p = pick(spots(170, 620, q)); if (!q.h.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 130)) break; } q.h.push({ x: p.x, y: p.y }); } X.say(`할머니: 붉은 열매가 달린 약초 ${CFG.herbs}포기를 찾아 주겠니?`, 4); }
    }
    function win(q) {
      const x = q.k === 'girl' ? q.to.x : q.x, y = (q.k === 'girl' ? q.to.y : q.y); q.st = 'win'; q.t = 6; X.quest('help'); G.flash = Math.max(G.flash, 0.2); Fx.levelUp(x, y); coins(x, y - 40, 20); pay(CFG.npc, G.px, G.py - 90);
      X.say({ merc: '상인: 덕분에 짐을 지켰어요! 고마워요!', girl: '아이: 할머니다! 데려다줘서 고마워요!', gran: '할머니: 고맙구나! 이 약을 가져가렴' }[q.k] + ` (골드 · 경험치 · 물약 ${CFG.npc.pot}개씩)`, 5);
    }
    function lose(q) { q.st = 'lose'; q.t = 4; (q.m || []).forEach(m => { m.dead = true; }); X.say({ merc: '상인: 아이고, 짐을 조금 빼앗겼네요. 그래도 고마워요!', girl: '아이: 여기서 기다려 볼게요. 고마워요!', gran: '할머니: 괜찮다, 다음에 또 부탁하마' }[q.k], 3.5); }

    const E = {
      A, CFG, spawnGob, spawnNpc, boxes, chestAt, roadSpot,
      reset() { A.gob = null; A.out = null; A.q = null; A.box = null; A.map = null; },
      tick(dt) {
        if (A.map !== G.map) { A.map = G.map; A.gob = null; A.out = null; A.q = null; A.box = null; A.look = null; A.stay = 0; A.full = 0; A.roll = 1.6; }
        if (!okMap() || G.dead || G.ptDown) return; const r = st();
        // 보물 상자
        if (chMap() && !A.box) { const q = boxes().find(b => b[0] === M().no && b[2] <= Date.now()); if (q && (A.look = (A.look == null ? 0.8 : A.look) - dt) <= 0) { const p = chestAt(q[1]); if (p) { A.box = { q, x: p.x, y: p.y }; X.say('이 사냥터 어딘가에 보물 상자가 있어요!', 3.5); } } }
        const ch = A.box;
        if (ch && !ch.open && near(ch, 40)) {
          if (X.full()) { if (!(A.full > 0)) { A.full = 4; X.say('가방이 가득 차서 상자를 열 수 없어요!', 2.5); } }
          else { ch.open = 1; nextChest(ch.q); coins(ch.x, ch.y - 24, 34); Fx.levelUp(ch.x, ch.y); G.flash = Math.max(G.flash, 0.25); X.ding(); const g = pay(CFG.chest, ch.x, ch.y - 74); let ex = ''; if (Math.random() < CFG.chest.gear) { const n = X.gear(M().region); if (n) ex = ` · 장비 「${n}」`; } X.quest('chest'); G.title = { t: 0, text: '보물 상자!', sub: `${g.toLocaleString()} G · 물약 ${CFG.chest.pot}개씩${ex}` }; X.save(); X.say('6시간 뒤에 다른 사냥터에 새 보물 상자가 생겨요.', 4); }
        }
        if (A.full > 0) A.full -= dt;
        // 언제 나올지
        const roll = (pg, pn) => { if (A.gob || A.q || M().sideEnd) return; if (X.busy()) return; const t = now0(), wg = X.want('gob'), wn = X.want('help'); if (!X.sync() && t - (r.gob || 0) > (wg ? 40 : CFG.gob.wait) * 1000 && Math.random() < (wg ? 0.6 : pg)) spawnGob(); else if (t - (r.npc || 0) > (wn ? 40 : CFG.npc.wait) * 1000 && Math.random() < (wn ? 0.6 : pn)) spawnNpc(); };   // 오늘의 부탁에 있으면 훨씬 잘 나옴
        if (A.roll > 0 && (A.roll -= dt) <= 0 && !A.off) roll(CFG.gob.enter, CFG.npc.enter);
        if ((A.stay += dt) > CFG.stayEvery) { A.stay = 0; if (!A.off) roll(CFG.gob.stay, CFG.npc.stay); }
        if (A.gob && (X.sync() || A.gob.dead)) { if (!A.gob.dead) gobGone(A.gob); A.gob = null; }
        const q = A.q; if (!q) return; q.w = (q.w || 0) + dt;
        if (q.st === 'wait') { if (near(q, 58)) start(q); else if (q.w > 120) A.q = null; return; }
        q.t -= dt; if (q.st !== 'go') { if (q.t <= 0) A.q = null; return; }
        if (q.k === 'merc') { if (X.sync()) { q.m.forEach(m => { m.dead = true; }); A.q = null; return; } q.left = q.m.filter(m => !m.dead).length; if (!q.left) return win(q); }
        else if (q.k === 'girl') { const d = Math.hypot(G.px - q.x, G.py - q.y); if (d > 40) { const v = Math.min(d - 36, (d > 170 ? 330 : 170) * dt); q.x += (G.px - q.x) / d * v; q.y += (G.py - q.y) / d * v; q.f = G.px > q.x ? 1 : -1; q.mv = 0.2; } else q.mv = Math.max(0, (q.mv || 0) - dt); if (near(q.to, 62)) return win(q); }
        else { q.h.forEach(o => { if (!o.got && near(o, 36)) { o.got = true; float(o.x, o.y - 50, '약초!', '#9CFFB0', true); Fx.burst(o.x, o.y - 20, 14, Fx.pal('wind')); X.ding(); } }); if (q.h.every(o => o.got)) return win(q); }
        if (q.t <= 0) lose(q);
      },
      // 몬스터 갈고리: 도깨비는 스스로 달아남
      tickMon(m, dt) {
        if (m.rd !== 'gob') return false; m.flash -= dt; if (m.burn) m.burn = null; if ((m.t -= dt) <= 0) { coins(m.x, m.y - 30, 12); float(m.x, m.y - 80, '도깨비가 달아났어요!', '#FFD23F', true); gobGone(m); return true; }
        const f = m.hp / m.max; while (m.bit > 0 && f < m.bit / 8 - 0.001) { m.bit--; if (m.hp > 0) { const g = Math.round(F_().monGold(M().rec) * F_().monGoldK * CFG.gob.bit); X.S().gold += g; float(m.x, m.y - 86, `+${g} G`, '#FFD23F'); coins(m.x, m.y - 34, 9); m.ow = 0.45; } }
        if (m.ow > 0) m.ow -= dt; if (m.stun > 0) { m.stun -= dt; return true; } if (m.slow > 0) m.slow -= dt; if (m.curse > 0) m.curse -= dt;
        const d = Math.hypot(m.x - G.px, m.y - G.py), sp = (d < 230 ? 128 : 62) * (m.slow > 0 ? 0.6 : 1) * dt; if ((m.tn = (m.tn || 0) - dt) <= 0) { m.tn = 0.5 + Math.random() * 0.5; if (d < 260) m.a = Math.atan2(m.y - G.py, m.x - G.px) + (Math.random() - 0.5) * 1.5; else m.a += (Math.random() - 0.5) * 2; }
        if (m.ow > 0 || d < 200) m.dz = 0; else if (m.dz > 0) { m.dz -= dt; m.face = G.px > m.x ? 1 : -1; if (Math.random() < 0.12) coins(m.x + (Math.random() - 0.5) * 40, m.y - 44, 1); return true; } else if ((m.dn = (m.dn == null ? 1.2 : m.dn) - dt) <= 0) { m.dn = 2.6 + Math.random() * 2.4; m.dz = 1.8; m.dk = Math.floor(Math.random() * DANCE.length); }
        const x0 = m.x, y0 = m.y; X.move(m, Math.cos(m.a) * sp, Math.sin(m.a) * sp); if (Math.hypot(m.x - x0, m.y - y0) < sp * 0.35) { m.a += 1.3 + Math.random(); m.tn = 0.35; } if (Math.abs(m.x - x0) > 0.1) m.face = m.x > x0 ? 1 : -1; m.st = (m.st || 0) + Math.hypot(m.x - x0, m.y - y0); return true;
      },
      kill(m) {
        if (m.rd === 'fox') { m.dead = true; m.hp = 0; m.noRespawn = true; coins(m.x, m.y - 26, 8); Fx.burst(m.x, m.y - 26, 10, Fx.pal('earth')); return true; }
        if (m.rd !== 'gob') return false; if (m.dead) return true; m.hp = 0; gobGone(m, 'fly'); X.quest('gob'); coins(m.x, m.y - 30, 46); Fx.levelUp(m.x, m.y); G.shake = Math.max(G.shake, 7); G.flash = Math.max(G.flash, 0.3); const g = pay({ gold: CFG.gob.gold, exp: 0, pot: 0 }, m.x, m.y - 90); G.title = { t: 0, text: '황금 도깨비를 잡았어요!', sub: `${g.toLocaleString()} G 를 쏟았어요` }; X.ding(); return true;
      },
      drawMon(c, m, now) {
        if (!m.rd) return false; const gob = m.rd === 'gob', h = gob ? 82 : 68, f = gob ? m.face : G.px > m.x ? 1 : -1;
        if (gob) { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, m.x, m.y - 36, 54, '#FFD23F', 0.42 + 0.13 * Math.sin(now / 160)); c.restore(); if (!(m.dz > 0) && Math.random() < 0.25) coins(m.x - m.face * 20, m.y - 30, 1); }
        if (m.flash > 0) { c.save(); c.filter = 'brightness(1.8)'; }
        if (gob) { const [id, up, sx, sy, rot] = gobPose(m, now), b = Math.min(1, (now - (m.born || 0)) / 420), pop = b < 1 ? Math.max(0.05, b * (1 + 0.5 * Math.sin(b * Math.PI))) : 1; gobSpr(c, id, m.x, m.y - up, sx * pop, sy * pop, rot, f, 1); } else spr(c, 'fox', m.x, m.y - Math.abs(Math.sin(now / 110 + m.hx + m.x / 20)) * 4, h, f, 1);
        if (m.flash > 0) c.restore();
        const w = gob ? 60 : 44, k = Math.max(0, m.hp / m.max), y = m.y - h - 14; c.fillStyle = '#1D2340'; c.fillRect(m.x - w / 2 - 2, y - 2, w + 4, 9); c.fillStyle = gob ? '#FFD23F' : '#FF5A5A'; c.fillRect(m.x - w / 2, y, w * k, 5); tag(c, gob ? `황금 도깨비 ${Math.ceil(m.t)}초` : '여우 도적', m.x, y - 6, gob ? '#FFE98A' : '#FFC9A0', 12); return true;
      },
      list(L, now) {
        if (!okMap()) return; const ch = A.box, O = A.out;
        if (O) { const t = Math.max(0, now - O.t0) / 1000, L1 = O.how === 'fly' ? 1.1 : 0.55; if (t > L1) A.out = null; else L.push({ y: O.y, drp: c => { const k = t / L1; if (O.how === 'fly') { gobSpr(c, 'gd5', O.x - O.f * k * 90, O.y - Math.sin(k * Math.PI * 0.8) * 120, 1 - k * 0.3, 1 - k * 0.3, -k * 7, O.f, Math.min(1, (1 - k) * 3)); if (Math.random() < 0.6) coins(O.x - O.f * k * 90, O.y - 40 - Math.sin(k * Math.PI * 0.8) * 120, 2); } else { gobSpr(c, 'gd4', O.x, O.y - k * 26, 1 - k * 0.8, 1 + k * 0.25, 0, O.f, 1 - k); c.save(); c.globalAlpha = (1 - k) * 0.8; c.fillStyle = '#FFF2C4'; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; c.beginPath(); c.arc(O.x + Math.cos(a) * k * 38, O.y - 32 + Math.sin(a) * k * 26, 13 * (1 - k * 0.5), 0, 7); c.fill(); } c.restore(); } } }); }
        if (ch) L.push({ y: ch.y, drp: c => { if (!ch.open) { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, ch.x, ch.y - 18, 44, '#FFD23F', 0.16 + 0.1 * Math.sin(now / 420)); c.restore(); } chest(c, ch.open, ch.x, ch.y + 10); if (near(ch, 130)) tag(c, ch.open ? '열었어요!' : '보물 상자', ch.x, ch.y - 62, ch.open ? '#BFE8FF' : '#FFE98A'); } });
        const q = A.q; if (!q) return; const nm = NAME[q.k], a = q.st === 'win' || q.st === 'lose' ? Math.min(1, q.t) : 1, who = (id, x, y, h, f, bob) => L.push({ y, drp: c => { spr(c, id, x, y - (bob || 0), h, f, a); } });
        if (q.k === 'merc') { who('cart', q.x + 62, q.y + 4, 62, 1); who('merc', q.x, q.y, 82, q.f); }
        else if (q.k === 'girl') { const mv = q.st === 'go' && q.mv > 0; who(q.st === 'wait' ? 'girl1' : 'girl2', q.x, q.y, 62, q.f, mv ? Math.abs(Math.sin(now / 90)) * 4 : 0); if (q.to && q.st !== 'lose') who('gran', q.to.x + 26, q.to.y, 74, -1); }
        else { who('gran', q.x, q.y, 76, q.f); (q.h || []).forEach(o => { if (!o.got && q.st === 'go') L.push({ y: o.y, drp: c => { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, o.x, o.y - 20, 40, '#7CFF9A', 0.5 + 0.2 * Math.sin(now / 200)); c.restore(); spr(c, 'herb', o.x, o.y + 4, 50, 1, 1); } }); }); }
        L.push({ y: 99998, drp: c => { tag(c, nm, q.x, q.y - (q.k === 'girl' ? 68 : 86), '#9AE6FF'); if (q.st === 'wait') { mark(c, q.x, q.y - (q.k === 'girl' ? 98 : 116), now); if (near(q, 190)) tag(c, { merc: '도적이 나타났어요! 도와주세요!', girl: '흑흑… 도와주세요', gran: '젊은이, 잠깐만 도와주겠나?' }[q.k], q.x, q.y + 20, '#FFF6C2', 12); } } });
        if (q.k === 'girl' && q.st === 'go') L.push({ y: 99998, drp: c => mark(c, q.to.x + 26, q.to.y - 96, now) });
      },
      // 화면 위 안내 줄 + 가리키는 화살표 (cam = 화면 왼쪽 위)
      hud(c, now, cam, W, H) {
        if (!okMap() || G.dead) return; const q = A.q, T = [];
        if (A.gob && !A.gob.dead) T.push([A.gob.x, A.gob.y - 36, '#FFD23F']);
        if (q && q.st === 'wait') T.push([q.x, q.y - 40, '#9AE6FF']);
        if (q && q.st === 'go') {
          if (q.k === 'girl') T.push([q.to.x, q.to.y - 36, '#FFD23F']); else if (q.k === 'gran') q.h.forEach(o => { if (!o.got) T.push([o.x, o.y - 20, '#7CFF9A']); });
          const s = Math.max(0, Math.ceil(q.t)), t = q.k === 'merc' ? `여우 도적 쫓아내기 ${CFG.foxes - (q.left == null ? CFG.foxes : q.left)}/${CFG.foxes}` : q.k === 'girl' ? '아이를 할머니에게 데려다주기' : `약초 찾기 ${q.h.filter(o => o.got).length}/${CFG.herbs}`;
          banner(c, `${t} · ${s}초`, W, 62, s <= 10);
        }
        T.forEach(([x, y, col]) => arrow(c, G, cam, now, x, y, col));
      }
    };
    return E;
  }
  window.GoRPGRoad = { CFG, engine, ui: { tag, mark, banner, arrow } };
})();
