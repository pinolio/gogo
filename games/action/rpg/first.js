/* =========================================================
 * skillcom RPG — 처음 3분 (선생님 2027-01-02 「처음 3분도 흥미롭게 수정해보자」)
 *  전에는 첫 20초 동안 마을 길을 걷기만 했음. 이제 시작하자마자 사건이 터짐
 *   1. 의주 나루 : 강에서 물가 들개 셋이 올라와 꼬마 콩이를 쫓음 → 물리치면 골드와 첫 장비. 마을 사람들이 몰려와 고마워하고, 이 일을 기억함 (kin.js 의 큰 도움)
 *   2. 길       : 콩이가 첫 사냥터까지 함께 뛰며 이야기함 (요괴왕, 지금 왕이 내린 명령)
 *   3. 보리밭   : 콩이 아버지가 도깨비에게 쫓기고 있음 → 쓰러뜨리면 레벨 3과 정예 장비. 도깨비가 요괴왕의 이름을 남김
 *  저장은 S.op 하나 (1 나루 · 2 길 · 3 도깨비와 싸움 · 9 끝). 새로 시작한 사람만. 안내의 ✕ 를 누르면 그만둠
 *  X = { G, S, map(id), mk, solid, say, Fx, exp, need, gear(정예), fond, folk, order, dirty, shake }
 * ========================================================= */
(function () {
  'use strict';
  const CFG = { V: 'v1', F: 'f1', DOG: 'f25', IMP: 'f9', GOLD: [100, 200], HP: [26, 190], ATK: [3, 6], LV: 3 }, KID = '꼬마 콩이', DAD = '콩이 아버지';
  const TALK = [[1.2, '따라오세요! 아버지가 성문 밖 보리밭에 계세요!'], [5.2, '강 건너 요괴들이 자꾸 넘어와요. 요괴왕이 깨어났대요.'], [9.6, null], [14.2, '저도 크면 꼭 그렇게 싸울 거예요!'], [18.4, '다 왔어요. 저 길 끝이에요!']];
  const THANK = ['콩이를 구해 주었구려!', '이 은혜를 잊지 않겠소!', '어디서 이런 용사가 왔을까!', '우리 마을에 귀인이 오셨네!'];
  function engine(X) {
    const G = X.G, S = () => X.S(); let R = null, t = 0, wait = 0;
    const on = () => !!(S() && S().op && S().op < 9), set = k => { S().op = k; X.dirty(); }, alive = () => (R ? R.L.filter(m => !m.dead).length : 0);
    const spot = (x, y) => { for (const [a, b] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40], [80, 0], [-80, 0], [0, 80], [0, -80]]) if (!X.solid(x + a, y + b)) return { x: x + a, y: y + b }; return { x: G.px + 60, y: G.py }; };
    const npc = (name, img, h, x, y) => { const n = { key: 'first', season: true, def: { name, img, h, color: '#FFE45C', lines: [''] }, x, y, hx: x, hy: y, face: 1, ph: 1, walker: true, range: 0, spd: 0, wt: 1, vx: 0, vy: 0 }; G.npcs.push(n); return n; };
    const word = (n, s, d) => { n.say = s; n.sayT = d || 3; };
    function foe(id, name, x, y, big) {
      const b = X.map(id).mon, m = X.mk(Object.assign({}, b, { name, kind: 'aggro', el: null }, big ? { h: 104 } : {}), big ? 3 : 1), p = spot(x, y); Object.assign(m, { x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, aggro: true, op: big ? 2 : 1, el: null, exp: big ? 10 : 6, gold: big ? 20 : 5, atk: CFG.ATK[big ? 1 : 0], cd: big ? 1.2 : 0.9 }); m.max = m.hp = CFG.HP[big ? 1 : 0]; if (big) { m.spd = 62; m.r = 22; } G.mons.push(m);
      X.Fx.burst(m.x, m.y - 24, big ? 26 : 14, big ? ['#B45CFF', '#FF5AA8', '#FFD23F'] : ['#7FD0FF', '#DDF4FF', '#3E8BD0']); return m;
    }
    function enter(M) {   // 지도에 들어올 때마다
      R = null; if (!on()) return; const s = S(); if (M.id !== CFG.V && M.id !== CFG.F) { if (s.op >= 2 && s.lv >= CFG.LV) set(9); return; }
      R = { map: G.map, L: [], k: s.op, t: 0, i: 0, kid: null }; G.npcs = G.npcs.filter(n => !(n.def && n.def.name === KID && n.key !== 'first')); if (M.id === CFG.V && s.op === 1) { t = 0; wait = 1.6; } else if (M.id === CFG.V) { R.k = 2; R.kid = npc(KID, 'npc_vil1', 54, G.px + 50, G.py - 10); } else { set(3); R.k = 3; R.boss = 1; wait = 1.2; }
    }
    function raid() {   // 1. 나루
      R.go = 1; const x = G.px, y = G.py; G.title = { t: 0, text: '강에서 요괴가 올라왔어요!', sub: '꼬마 콩이를 구하세요' }; X.shake(9); const k = spot(x + 150, y + 6); R.kid = npc(KID, 'npc_vil1', 54, k.x, k.y); word(R.kid, '으아앙! 살려 주세요!', 4);
      [[250, -46], [290, 34], [330, -6]].forEach(([a, b]) => R.L.push(foe(CFG.DOG, '물가 들개', x + a, y + b)));
    }
    function saved() {
      set(2); R.k = 2; R.t = 0; R.i = 0; S().gold += CFG.GOLD[0]; X.exp(Math.max(0, X.need(1) - S().exp)); const g = X.gear(false); X.fond(CFG.V, 10); G.title = { t: 0, text: '꼬마 콩이를 구했어요!', sub: `골드 ${CFG.GOLD[0]}${g ? ` · 첫 장비 「${g}」` : ''}` }; X.dirty();
      word(R.kid, '고맙습니다! 정말 무서웠어요!', 3); const F = X.folk().map(n => [Math.hypot(n.x - G.px, n.y - G.py), n]).filter(a => a[0] < 620).sort((a, b) => a[0] - b[0]).slice(0, 4); F.forEach(([, n], i) => setTimeout(() => { if (R && G.map === R.map) { n.say = THANK[i]; n.sayT = 3.4; n.g = { k: 'bow', e: 0, d: 1.6, f: G.px < n.x ? -1 : 1 }; } }, 700 + i * 900));
    }
    function field() {   // 3. 보리밭
      R.go = 1; const x = G.px, y = G.py; G.title = { t: 0, text: '다리 밑 도깨비가 나타났어요!', sub: '콩이 아버지를 구하세요' }; X.shake(12); const a = spot(x + 190, y + 4), b = spot(x + 40, y - 20); R.dad = npc(DAD, 'tf_kr5', 64, a.x, a.y); word(R.dad, '이보시오, 좀 도와주시오!', 4); R.kid = npc(KID, 'npc_vil1', 54, b.x, b.y); word(R.kid, '아버지!', 2.5);
      R.L.push(foe(CFG.IMP, '다리 밑 도깨비', x + 320, y, true)); G.mons.forEach(m => { if (!m.op && Math.hypot(m.x - x, m.y - y) < 420) { m.aggro = false; m.hold = 1; } });
    }
    function won(m) {
      set(9); R.k = 9; R.t = 0; const s = S(); G.slowmo = 0.8; X.shake(12); G.flash = 0.3; X.Fx.burst(m.x, m.y - 40, 40, ['#B45CFF', '#FFD23F', '#FFFFFF']); s.gold += CFG.GOLD[1]; let n = 0; while (s.lv < CFG.LV && n++ < 5) X.exp(X.need(s.lv) - s.exp); const g = X.gear(true); X.fond(CFG.V, 10);
      setTimeout(() => { G.title = { t: 0, text: '도깨비를 물리쳤어요!', sub: `골드 ${CFG.GOLD[1]} · 레벨 ${s.lv}${g ? ` · 정예 장비 「${g}」` : ''}` }; X.dirty(); }, 900);
      setTimeout(() => X.say('도깨비의 마지막 말: 「요괴왕께서… 네 얼굴을 기억하실 것이다…」', 6), 4200); word(R.dad, '고맙소! 온 마을이 이 일을 기억할 거요.', 5); setTimeout(() => { if (R && R.kid) word(R.kid, '우리 영웅이다! 의주에 꼭 다시 들러 주세요!', 4); }, 2600);
    }
    function kill(m) { if (!m.op || !R) return; if (m.op === 2) won(m); else if (!alive()) saved(); }
    function walk(n, tx, ty, v, dt) { const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy); if (d < 8) { n.moving = false; return; } const s = Math.min(d, v * dt), nx = n.x + dx / d * s, ny = n.y + dy / d * s; if (!X.solid(nx, n.y)) n.x = nx; if (!X.solid(n.x, ny)) n.y = ny; n.hx = n.x; n.moving = true; n.walk = (n.walk || 0) + dt; if (Math.abs(dx) > 3) n.face = dx < 0 ? -1 : 1; }
    function tick(dt) {
      if (!R || R.map !== G.map || G.room) return; if (!on() && R.k !== 9) { stop(); return; } R.t += dt; if (wait > 0 && (wait -= dt) <= 0) { if (R.boss) field(); else if (R.k === 1) raid(); } if (!R.kid) return;
      const K = R.kid;
      if (R.k === 1) { const f = R.L.find(m => !m.dead); if (f) { if (R.t % 3.2 < dt) word(K, ['도와주세요!', '저리 가!', '무서워요!'][R.i++ % 3], 2); walk(K, G.px - 46, G.py + 14, 120, dt); } }   // 모험가 뒤로 숨음
      else if (R.k === 2) {
        const E = R.map.startR, far = Math.hypot(K.x - G.px, K.y - G.py); if (far > 520) { K.x = G.px - 30; K.y = G.py; } walk(K, Math.min(G.px + 96, E ? E.x - 20 : 1e9), G.py - 14, far > 150 ? 210 : 165, dt); const q = TALK[R.i]; if (q && R.t > q[0] + 2.4) { R.i++; const o = q[1] ? '' : X.order(); word(K, q[1] || (o ? `나라님이 「${o}」 명령을 내리셨대요.` : '나라님도 걱정이 많으시대요.'), 3.6); }
      } else if (R.k === 3 && R.dad) { const f = R.L.find(m => !m.dead); if (f) { if (R.t % 4 < dt) word(R.dad, ['방망이를 조심하시오!', '빈틈이 보이오, 지금이오!'][R.i++ % 2], 2.4); walk(R.dad, G.px - 70, G.py + 10, 110, dt); walk(K, G.px - 100, G.py - 14, 110, dt); } }
      else if (R.k === 9) { if (R.t > 9) { [R.kid, R.dad].forEach(n => { if (n) walk(n, 40, R.map.startL ? R.map.startL.y : n.y, 120, dt); }); } if (R.t > 20) stop(); }
    }
    function stop() { G.npcs = G.npcs.filter(n => n.key !== 'first'); G.mons = G.mons.filter(m => !m.op || m.dead); R = null; }
    function guide(tch) {   // 안내 한 줄: [글, 화살표]. 없으면 null
      if (!on() || !R || R.map !== G.map) return null; const b = tch ? '공격 버튼' : 'Space';
      if (R.k === 1) return R.go ? [`가까이 가서 <b>${b}</b>로 물리치세요 · 이동: ${tch ? '화면 왼쪽 끌기' : '방향키'} (${3 - alive()}/3마리)`, false] : ['', false];
      if (R.k === 2) return [`콩이를 따라 <b>오른쪽 길 끝</b>으로 가세요 · 이동: ${tch ? '화면 왼쪽 끌기' : '방향키'}`, true];
      return R.go ? [`<b>${b}</b>로 때리고 스킬은 <b>1</b> · 체력이 줄면 <b>${tch ? '빨간 포션' : 'Z'}</b>`, false] : ['', false];
    }
    return { fight: () => !!(R && R.k === 1 && R.map === G.map && alive()), enter, tick, kill, guide, on, begin: () => { S().op = 1; }, skip: () => { if (on()) { S().op = 9; if (R) stop(); } }, R: () => R };
  }
  window.GoRPGFirst = { CFG, engine };
})();
