/* 시즌 2 「길에서 생기는 일」 (선생님 12/24 11:10): 샛길 보물 상자 · 황금 도깨비 · 길에서 만나는 사람
 *  상자 = 사냥터 1·3·5…89 (world.js sidePath 가 샛길과 빈터를 만듦) · 연 뒤 6시간이 지나면 다시 열 수 있음 (선생님 12/24 11:46 · 상자마다 · 저장 S.road.ch = { 사냥터 번호: 연 때 ms })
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
    const chLeft = no => { const r = st(), t = +r.ch[no] || 0, n = Date.now(); if (t > n) r.ch[no] = n; return t ? Math.max(0, CFG.chest.wait - (n - Math.min(t, n)) / 1000) : 0; };   // 다시 열 때까지 남은 초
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
      G.mons.push(m); A.gob = m; st().gob = now0(); coins(p.x, p.y - 30, 24); G.title = { t: 0, text: '황금 도깨비!', sub: '달아나기 전에 잡으면 골드를 쏟아요' }; X.ding();
    }
    function gobGone(m) { m.dead = true; A.gob = null; }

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
      A, CFG, spawnGob, spawnNpc, chLeft,
      reset() { A.gob = null; A.q = null; },
      tick(dt) {
        if (A.map !== G.map) { A.map = G.map; A.gob = null; A.q = null; A.stay = 0; A.op = 0; A.full = 0; A.roll = 1.6; }
        if (!okMap() || G.dead || G.ptDown) return; const r = st(), ch = G.map.chest;
        // 보물 상자
        if (ch && near(ch, 40) && !chLeft(M().no)) {
          if (X.full()) { if (!(A.full > 0)) { A.full = 4; X.say('가방이 가득 차서 상자를 열 수 없어요!', 2.5); } }
          else { r.ch[M().no] = Date.now(); A.op = 1; coins(ch.x, ch.y - 24, 34); Fx.levelUp(ch.x, ch.y); G.flash = Math.max(G.flash, 0.25); X.ding(); const g = pay(CFG.chest, ch.x, ch.y - 74); let ex = ''; if (Math.random() < CFG.chest.gear) { const n = X.gear(M().region); if (n) ex = ` · 장비 「${n}」`; } X.quest('chest'); G.title = { t: 0, text: '샛길 보물 상자!', sub: `${g.toLocaleString()} G · 물약 ${CFG.chest.pot}개씩${ex}` }; X.save(); }
        }
        if (A.full > 0) A.full -= dt;
        // 언제 나올지
        const roll = (pg, pn) => { if (A.gob || A.q) return; if (X.busy()) return; const t = now0(), wg = X.want('gob'), wn = X.want('help'); if (!X.sync() && t - (r.gob || 0) > (wg ? 40 : CFG.gob.wait) * 1000 && Math.random() < (wg ? 0.6 : pg)) spawnGob(); else if (t - (r.npc || 0) > (wn ? 40 : CFG.npc.wait) * 1000 && Math.random() < (wn ? 0.6 : pn)) spawnNpc(); };   // 오늘의 부탁에 있으면 훨씬 잘 나옴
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
        const f = m.hp / m.max; while (m.bit > 0 && f < m.bit / 8 - 0.001) { m.bit--; if (m.hp > 0) { const g = Math.round(F_().monGold(M().rec) * CFG.gob.bit); X.S().gold += g; float(m.x, m.y - 86, `+${g} G`, '#FFD23F'); coins(m.x, m.y - 34, 9); m.ow = 0.45; } }
        if (m.ow > 0) m.ow -= dt; if (m.stun > 0) { m.stun -= dt; return true; } if (m.slow > 0) m.slow -= dt; if (m.curse > 0) m.curse -= dt;
        const d = Math.hypot(m.x - G.px, m.y - G.py), sp = (d < 230 ? 128 : 62) * (m.slow > 0 ? 0.6 : 1) * dt; if ((m.tn = (m.tn || 0) - dt) <= 0) { m.tn = 0.5 + Math.random() * 0.5; if (d < 260) m.a = Math.atan2(m.y - G.py, m.x - G.px) + (Math.random() - 0.5) * 1.5; else m.a += (Math.random() - 0.5) * 2; }
        const x0 = m.x, y0 = m.y; X.move(m, Math.cos(m.a) * sp, Math.sin(m.a) * sp); if (Math.hypot(m.x - x0, m.y - y0) < sp * 0.35) { m.a += 1.3 + Math.random(); m.tn = 0.35; } if (Math.abs(m.x - x0) > 0.1) m.face = m.x > x0 ? 1 : -1; m.st = (m.st || 0) + Math.hypot(m.x - x0, m.y - y0); return true;
      },
      kill(m) {
        if (m.rd === 'fox') { m.dead = true; m.hp = 0; m.noRespawn = true; coins(m.x, m.y - 26, 8); Fx.burst(m.x, m.y - 26, 10, Fx.pal('earth')); return true; }
        if (m.rd !== 'gob') return false; if (m.dead) return true; m.hp = 0; gobGone(m); X.quest('gob'); coins(m.x, m.y - 30, 46); Fx.levelUp(m.x, m.y); G.shake = Math.max(G.shake, 7); G.flash = Math.max(G.flash, 0.3); const g = pay({ gold: CFG.gob.gold, exp: 0, pot: 0 }, m.x, m.y - 90); G.title = { t: 0, text: '황금 도깨비를 잡았어요!', sub: `${g.toLocaleString()} G 를 쏟았어요` }; X.ding(); return true;
      },
      drawMon(c, m, now) {
        if (!m.rd) return false; const gob = m.rd === 'gob', h = gob ? 74 : 68, run = gob ? Math.floor((m.st || 0) / 16) % 2 : 0, id = gob ? (m.ow > 0 || m.stun > 0 ? 'gob3' : run ? 'gob2' : 'gob1') : 'fox', f = gob ? m.face : G.px > m.x ? 1 : -1, bob = gob ? Math.abs(Math.sin((m.st || 0) / 11)) * 7 : Math.abs(Math.sin(now / 110 + m.hx + m.x / 20)) * 4;
        if (gob) { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, m.x, m.y - 34, 52, '#FFD23F', 0.5 + 0.15 * Math.sin(now / 120)); c.restore(); if (Math.random() < 0.25) coins(m.x - m.face * 20, m.y - 30, 1); }
        if (m.flash > 0) { c.save(); c.filter = 'brightness(1.8)'; } spr(c, id, m.x, m.y - bob, h, f, 1); if (m.flash > 0) c.restore();
        const w = gob ? 60 : 44, k = Math.max(0, m.hp / m.max), y = m.y - h - 14; c.fillStyle = '#1D2340'; c.fillRect(m.x - w / 2 - 2, y - 2, w + 4, 9); c.fillStyle = gob ? '#FFD23F' : '#FF5A5A'; c.fillRect(m.x - w / 2, y, w * k, 5); tag(c, gob ? `황금 도깨비 ${Math.ceil(m.t)}초` : '여우 도적', m.x, y - 6, gob ? '#FFE98A' : '#FFC9A0', 12); return true;
      },
      list(L, now) {
        if (!okMap()) return; const map = G.map, ch = map.chest;
        if (ch) { const left = chLeft(M().no), done = left > 0; L.push({ y: ch.y, drp: c => { if (!done) { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, ch.x, ch.y - 18, 44, '#FFD23F', 0.16 + 0.1 * Math.sin(now / 420)); c.restore(); } chest(c, done, ch.x, ch.y + 10); if (near(ch, 130)) tag(c, done ? `${left > 3600 ? Math.floor(left / 3600) + "시간 " : ""}${Math.ceil(left % 3600 / 60)}분 뒤에 다시 열려요` : '보물 상자', ch.x, ch.y - 62, done ? '#BFE8FF' : '#FFE98A'); } });
          if (map.chestSign) { const s = map.chestSign; L.push({ y: s.y, drp: c => spr(c, 'sign', s.x, s.y, 46, s.f, 1) }); } }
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
