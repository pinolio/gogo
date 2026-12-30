/* =========================================================
 * skillcom RPG — 플레이어의 평판과 신분 (선생님 2026-12-30 「나라와 상단, 각 마을에서의 평판 수치와 종합 수치를 따져서 계급을 만들자」)
 *  guildui.js 앞에서 부를 것 · 스탯 창 관계 칸(guildui.js meHtml) 맨 위 「신분」
 *
 *  평판 1000 = 나라 400 (공로가 많은 세 나라만 더해 하나에 4 · 나라가 넷이 되어도 그대로 어렵게) + 상단 300 (친분 열 곳을 더해 하나에 0.6) + 마을 300 (친분을 더해 하나에 0.5)
 *  신분 아홉 단계: 종합 평판과 나라 · 상단 · 마을 조건을 모두 채워야 오름. 이름은 공로가 가장 많은 나라의 벼슬 이름
 *  악명   : 상단·마을 친분과 나라 공로가 0 아래로 내려간 만큼을 모두 더한 것 (선생님 12/30 「있는 친분을 마이너스로 써서 게이지가 떨어지게 하자」). 새 수치가 아님
 *           습격하면 그 상단·마을 친분 −25, 포졸을 쓰러뜨리면 그 마을 −10 과 나라 공로 −1. 하나에 −100 까지, 악명은 1,000 까지
 *           RAP 다섯 단계: 물건 값이 오르고 포졸이 여럿 덤빔. 잡히면 골드와 경험치를 잃고 악명 150 이 줄어듦. 좋은 일·배상금·하루 10 으로도 줄어듦
 *           짝이 되는 서버 함수: rpg_cart_rob · rpg_infamy_down · rpg_cop_beat (gogo-work 작업도구/rpg_infamy_v16_run.sql)
 *  ※ 계급 대전의 「계급」과 헷갈리지 않게 화면에는 늘 「신분」이라고 적음. 저장은 S.tw.cp [날, 쓰러뜨린 포졸, 포졸이 쉬는 때] 와 S.tw.ev (악명이 마지막으로 줄어든 때) 뿐
 * ========================================================= */
(function () {
  'use strict';
  const CFG = { NAT: [4, 400], GUILD: [0.6, 300], TOWN: [0.5, 300], OFF: [0, 0.01, 0.01, 0.02, 0.02, 0.03, 0.03, 0.04, 0.05], GLV: 10, NEAR: 420, SPD: 105,
    LOW: -100, MAX: 1000, ROB: 25, COPV: 10, CATCH: 150, DAY: 10, FREE: 60, REST: 300, MORE: [6, 15], HIT: 130, WAIT: [45, 80] };   // OFF 신분마다 포션·장비·강화 할인 (채집물은 되팔 수 있어 뺌) · GLV 수배 중 호위무사 레벨 더하기 · NEAR·SPD 포졸이 알아보는 거리와 걸음
  // [평판, 나라 공로, 상단 [친분, 몇 곳], 마을 [친분, 몇 곳], 색, [조선, 일본, 명나라, 건주여진]]
  const STEP = [
    [0, 0, null, null, '#FFFFFF', ['백성', '조닌', '백성', '이르겐']],
    [40, 0, null, null, '#9AE6FF', ['포졸', '아시가루', '포쾌', '우크신']],
    [120, 3, null, null, '#9AE6FF', ['초관', '도신', '파총', '니루 에젠']],
    [240, 8, [20, 1], null, '#7CF0A0', ['현감', '요리키', '지현', '잘란 에젠']],
    [380, 15, [20, 2], [20, 3], '#7CF0A0', ['군수', '다이칸', '지주', '메이런 에젠']],
    [530, 25, [50, 1], [50, 1], '#FFD23F', ['목사', '마치부교', '지부', '구사 에젠']],
    [680, 40, [50, 2], [50, 3], '#FFD23F', ['관찰사', '와카도시요리', '포정사', '암반']],
    [820, 55, [80, 1], [80, 1], '#FFB36B', ['판서', '쇼시다이', '상서', '버일러']],
    [950, 75, [80, 2], [80, 2], '#FF9FD6', ['정승', '로주', '대학사', '호쇼이 버일러']]
  ];
  // 악명 단계 [악명, 이름, 물건 값 곱하기, 포졸 수, 잡히면 잃는 몫, 포졸 레벨 더하기, 체력, 공격, 배상금(악명 하나에 몬스터 몇 마리 몫)]
  const RAP = [[0, '', 1, 0, 0, 0, 0, 0, 0], [50, '수배자', 1, 1, 0.03, 0, 7, 1, 4], [150, '무법자', 1.1, 2, 0.07, 4, 8, 1.15, 6], [300, '대도적', 1.25, 3, 0.12, 8, 9, 1.3, 8], [500, '대역죄인', 1.5, 4, 0.16, 12, 10, 1.5, 10], [800, '천하의 공적', 2, 5, 0.2, 16, 12, 1.7, 12]];
  const debt = o => Object.values(o || {}).reduce((a, n) => a + Math.max(0, -Number(n) || 0), 0);
  const vals = o => Object.values(o || {}).map(Number).filter(n => n > 0), sum = L => L.reduce((a, n) => a + n, 0), part = (n, [k, m]) => Math.min(m, Math.floor(n * k));
  // d = { merit 나라별 공로, fond 상단 친분, town 마을 친분 }
  function calc(d) {
    const M = [0, 1, 2, 3].map(i => Number((d.merit || {})[i]) || 0), G = vals(d.fond), T = vals(d.town), mer = sum(M.filter(n => n > 0).sort((a, b) => b - a).slice(0, 3)), p = [part(mer, CFG.NAT), part(sum(G), CFG.GUILD), part(sum(T), CFG.TOWN)], sc = sum(p), cnt = (L, q) => L.filter(n => n >= q[0]).length;
    const need = s => { const o = []; if (sc < s[0]) o.push(['s', sc, s[0]]); if (mer < s[1]) o.push(['n', mer, s[1]]); if (s[2] && cnt(G, s[2]) < s[2][1]) o.push(['g', cnt(G, s[2]), s[2][1], s[2][0]]); if (s[3] && cnt(T, s[3]) < s[3][1]) o.push(['v', cnt(T, s[3]), s[3][1], s[3][0]]); return o; };
    let k = 0; while (k + 1 < STEP.length && !need(STEP[k + 1]).length) k++;
    const nat = M.indexOf(Math.max(...M)), evil = Math.min(CFG.MAX, debt(d.merit) + debt(d.fond) + debt(d.town)), rap = RAP.filter(r => evil >= r[0]).length - 1, x = STEP[k + 1];
    return { k, nat, name: STEP[k][5][nat], color: STEP[k][4], sc, p, mer, evil, rap, rob: RAP[rap][1], wanted: rap > 0, next: x ? { name: x[5][nat], sc: x[0], need: need(x) } : null };
  }
  // 이름표에 쓰는 번호: 단계×3+나라(조선·일본·명나라) · 27~31 수배자부터 천하의 공적 · 40+단계 건주여진 (12/30) · −1 없음(백성이거나 숨김)
  const WANTED = 27, code = z => (z.wanted ? WANTED - 1 + z.rap : z.k ? (z.nat === 3 ? JUC + z.k : z.k * 3 + z.nat) : -1), JUC = 40, tag = n => (n > JUC && STEP[n - JUC] ? [STEP[n - JUC][5][3], STEP[n - JUC][4]] : (n >= WANTED && RAP[n - WANTED + 1] ? [RAP[n - WANTED + 1][1], '#FF8A7A'] : n > 2 && n < WANTED ? [STEP[Math.floor(n / 3)][5][n % 3], STEP[Math.floor(n / 3)][4]] : null));
  const COP = [
    { name: '포졸', cap: '포도청 종사관', img: 'npc_guard', lines: ['게 섰거라! 백성을 괴롭힌 자가 너로구나.', '방에 붙은 얼굴과 똑같구나. 순순히 오라를 받아라!', '네 이놈, 죗값을 치러야 하느니라.'] },
    { name: '도신', cap: '요리키', img: 'tf_jp21', lines: ['거기 멈추시오! 부교쇼에서 찾는 얼굴이군.', '마차를 친 죄가 무겁소. 순순히 따라오시오!', '도망쳐도 소용없소.'] },
    { name: '포쾌', cap: '포두', img: 'rs_cn1', lines: ['멈춰라! 아문에서 너를 찾고 있다.', '표국의 짐을 친 자로군. 순순히 잡혀라!', '방문이 온 고을에 붙었다. 달아날 곳은 없다.'] },
    { name: '우크신', cap: '니루 에젠', img: 'rs_ju0', lines: ['멈춰라! 칸의 땅에서 도적질을 한 자로구나.', '장사길을 막은 죄는 무겁다. 말에서 내려라!', '숲으로 달아나도 발자국은 남는 법이다.'] }
  ];
  /* ---------- 이 기기의 세상 (서버가 없을 때) · 서버 부르기 ---------- */
  const loc = {
    beat(E, nat) { const m = E.merit = E.merit || {}; return { merit: m[nat] = Math.max(CFG.LOW, (m[nat] || 0) - 1) }; },
    down(E, n) {
      const b = E.bond || (E.bond = {}), m = E.merit || (E.merit = {}), L = Object.keys(b).map(g => [b[g].n, x => { b[g].n = x; }]).concat(Object.keys(m).map(i => [m[i], x => { m[i] = x; }]));
      pay(L, n); return { fond: Object.fromEntries(Object.keys(b).map(g => [g, b[g].n])), merit: Object.assign({}, m) };
    }
  };
  function pay(L, n) { L.filter(q => q[0] < 0).sort((a, b) => a[0] - b[0]).forEach(([v, set]) => { const x = Math.min(n, -v); if (x > 0) { set(v + x); n -= x; } }); return n; }   // 가장 나쁜 사이부터 0 쪽으로
  async function rpc(fn, arg, back) { const h = window.GameHub; if (!(h && h.mode === 'online' && h._sb && h.user)) return back(); const { data, error } = await h._sb.rpc(fn, arg); if (error) throw new Error(error.message || '관아에 알리지 못했어요'); return data || {}; }

  function engine(X, U) {   // U = { W, FO, VL, quiet, town 마을 친분 바꾸기 }
    const { G } = X, S = () => X.S(), D = window.GoRPGData, F = n => Math.round(n).toLocaleString('ko-KR'), DAY = 864e5; let z = null, at = 0, was = null, sent = null, next = 0, busy = false, map = null;
    const now = f => { if (f || !z || Date.now() - at > 1000) { at = Date.now(); z = calc({ merit: U.W().merit, fond: U.W().fond, town: (S().tw || {}).f }); } return z; };
    const ready = () => !!(U.W().n && U.W().g), off = () => { if (!ready()) return 0; const q = now(); return q.wanted ? 0 : CFG.OFF[q.k]; }, price = () => (ready() ? RAP[now().rap][2] : 1);
    const tw = () => S().tw || (S().tw = {}), today = () => Math.floor((Date.now() + 324e5) / DAY), cp = () => { const t = tw(); if (!Array.isArray(t.cp)) t.cp = [today(), 0, 0]; if (t.cp[0] !== today()) { t.cp[0] = today(); t.cp[1] = 0; } return t.cp; }, rest = () => Math.max(0, Math.ceil((cp()[2] - Date.now()) / 1000));
    const nat = () => U.FO.natOf(G.map.M), size = q => RAP[q.rap][3] + CFG.MORE.filter(n => cp()[1] >= n).length, comes = (V, q) => q.wanted && (V.big || q.rap >= 3);
    const defs = V => { if (!ready()) return []; const q = now(true); if (!comes(V, q)) return []; const c = COP[U.FO.natOf(V)]; return Array.from({ length: Math.min(3, RAP[q.rap][3]) }, () => ({ name: c.name, img: c.img, h: 66, color: '#FFB0A0', cop: true, lines: c.lines })); };
    /* ---------- 악명 줄이기 ---------- */
    async function down(n) {   // 마을 친분은 저장에 있고 상단·나라는 서버에 있음
      const f = tw().f || (tw().f = {}), r = n - Math.min(n, debt(f)), w = U.W(); if (r > 0 && debt(w.fond) + debt(w.merit) > 0) { const o = await rpc('rpg_infamy_down', { p_n: r }, () => { const { E, save } = U.VL.local(), x = loc.down(E, r); save(); return x; }); if (o.fond) w.fond = o.fond; if (o.merit) w.merit = o.merit; }
      pay(Object.keys(f).map(v => [f[v], x => { f[v] = x; }]), n); X.dirty(); now(true);
    }
    const fee = q => Math.max(100, Math.round(q.evil * D.F.monGold(S().lv) * D.F.monGoldK * RAP[q.rap][8] / 100) * 100), feeOf = q => (q.evil ? q.rap ? fee(q) : Math.max(100, Math.round(q.evil * D.F.monGold(S().lv) * D.F.monGoldK * RAP[1][8] / 100) * 100) : 0);
    function click(d) {
      if (!('evilpay' in d)) return false; const q = now(true), g = feeOf(q); if (busy || !g || S().gold < g) return true; busy = true;
      down(CFG.MAX * 3).then(() => { S().gold = Math.max(0, S().gold - g); X.dirty(); clear(); X.say(`배상금 ${F(g)} G를 내고 죄를 씻었어요`, 4); }).catch(e => X.say((e && e.message) || '배상금을 내지 못했어요', 3)).then(() => { busy = false; X.redraw(['stat']); }); return true;
    }
    /* ---------- 포졸과 싸우기 ---------- */
    const mine = () => G.mons.filter(m => m.rd === 'cop' && !m.dead), clear = () => { mine().forEach(m => { m.dead = true; m.noRespawn = true; }); }, base = () => G.map.M.mon || (Object.values(U.VL.BY).find(M => M.mon) || D.MAPS.find(M => M.mon)).mon;
    function spot(x, y, i, n) { for (let k = 0; k < 24; k++) { const a = (i / n) * 6.283 + k * 0.7, r = 46 + (k % 6) * 26, p = [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7]; if (!X.solid(G.map, p[0], p[1]) && !X.solid(G.map, p[0] - 9, p[1] - 4) && !X.solid(G.map, p[0] + 9, p[1] - 4)) return p; } return [x, y]; }
    function fight(x, y) {
      const q = now(true), R = RAP[q.rap], n = size(q), c = COP[nat()], lv = Math.max(1, S().lv + R[5]), cap = q.rap === 5; G.npcs = G.npcs.filter(p => !p.def.cop);
      for (let i = 0; i < n + (cap ? 1 : 0); i++) {
        const b = cap && i === n, L = lv + (b ? 5 : 0), def = { name: `Lv.${L} ${b ? c.cap : c.name}`, img: c.img, h: b ? 86 : 70, color: '#FFB0A0' }, m = X.mk(Object.assign({}, base(), { name: def.name, kind: 'aggro' }), 1), [px, py] = spot(x, y, i, n + 1);
        Object.assign(m, { rd: 'cop', nd: { def, ph: i }, x: px, y: py, hx: px, hy: py, noRespawn: true, exp: 0, gold: 0, el: null, aggro: true, lvl: L, mdef: D.F.monDef(L), spd: 112 + q.rap * 4, cd: 0.6 + i * 0.25 }); m.max = m.hp = Math.round(D.F.monHp(L) * R[6] * (b ? 2.5 : 1)); m.atk = Math.round(D.F.monAtk(L) * R[7] * (b ? 1.3 : 1)); m.spr = Object.assign({}, m.spr, { w: b ? 66 : 56, h: b ? 82 : 68, wait: false }); G.mons.push(m); X.Fx.burst(m.x, m.y - 30, 12, X.Fx.pal('light'));
      }
      G.title = { t: 0, text: `${c.name} ${n}명${cap ? `과 ${c.cap}` : ''}${/[명]$/.test(cap ? '' : '명') ? '이' : c.cap === '포두' || c.cap === '요리키' ? '가' : '이'} 덤벼요!`, sub: `잡히면 골드와 경험치를 ${Math.round(R[4] * 100)}% 잃어요 · 물리치거나 달아나세요` };
    }
    function kill(m) {
      if (m.rd !== 'cop') return false; if (m.dead) return true; m.dead = true; m.hp = 0; m.noRespawn = true; X.Fx.burst(m.x, m.y - 30, 18, X.Fx.pal('earth')); const i = nat(), V = G.map.M.kind === 'village' ? G.map.M.id : S().home, c = cp(); c[1]++; U.town(V, -CFG.COPV);
      rpc('rpg_cop_beat', { p_nat: i }, () => { const { E, save } = U.VL.local(), r = loc.beat(E, i); save(); return r; }).then(r => { if (r.merit != null) { (U.W().merit = U.W().merit || {})[i] = r.merit; now(true); } }).catch(() => {});
      if (!mine().length) { c[2] = Date.now() + CFG.FREE * 1000; const x = size(now(true)); G.title = { t: 0, text: '포졸을 모두 물리쳤어요', sub: `${CFG.FREE}초 안에 달아나세요 · 악명이 올랐고 다음에는 ${x}명이 와요` }; } X.dirty(); return true;
    }
    const caught = () => mine().some(m => Math.hypot(m.x - G.px, m.y - G.py) < 700);
    function arrest() {   // 잡힘: 악명 단계만큼 잃고 악명이 줄어듦
      const q = now(true), R = RAP[Math.max(1, q.rap)], s = S(), exp = Math.min(s.exp, Math.round(D.F.need(s.lv) * R[4])), gold = Math.floor(s.gold * R[4]); s.exp -= exp; s.gold -= gold; cp()[2] = Date.now() + CFG.REST * 1000; clear(); down(CFG.CATCH).catch(() => {}); return { exp, gold, name: R[1], pct: Math.round(R[4] * 100), evil: Math.max(0, q.evil - CFG.CATCH) };
    }
    function npcs(dt, q) {   // 마을에 서 있던 포졸이 알아보고 쫓아와 덤빔
      const free = rest() > 0; for (const p of G.npcs) {
        if (!p.def.cop) continue; if (!q.wanted || free) { p.walker = true; p.moving = false; p.see = 0; continue; } const dx = G.px - p.x, dy = G.py - p.y, d = Math.hypot(dx, dy), go = d < CFG.NEAR && d > 105 && Math.hypot(p.hx - p.x, p.hy - p.y) < CFG.NEAR * 1.5; p.walker = d >= CFG.NEAR; if (p.walker) { p.hx = p.x; p.hy = p.y; p.see = 0; continue; }
        p.moving = false; if (d > 4) p.face = dx < 0 ? -1 : 1; if (go) { const vx = dx / d * CFG.SPD * dt, vy = dy / d * CFG.SPD * dt; if (!X.solid(G.map, p.x + vx + Math.sign(vx) * 10, p.y - 4)) { p.x += vx; p.moving = true; } if (!X.solid(G.map, p.x, p.y + vy - 4 + Math.sign(vy) * 4)) { p.y += vy; p.moving = true; } p.walk = (p.walk || 0) + dt; }
        if ((p.cst = (p.cst || 0) - dt) <= 0 && d < 240) { p.cst = 5; p.ci = ((p.ci == null ? Math.floor(Math.random() * 3) : p.ci) + 1) % 3; p.say = p.def.lines[p.ci]; p.sayT = 3.6; }
        if (d < CFG.HIT && !X.pane() && (p.see = (p.see || 0) + dt) > 1.4) { fight(p.x, p.y); return; }   // 말을 건 뒤 덤빔
      }
    }
    function tick(dt) {
      if (!ready()) return; const q = now(), n = code(q), t = tw();
      if (was) {   // 처음 읽은 값은 알리지 않음
        if (q.rap > was.rap) { G.title = { t: 0, text: `「${q.rob}」${/[자적인]$/.test(q.rob) && !/자$/.test(q.rob) ? '이' : '가'} 되었어요`, sub: `악명 ${q.evil} · ${RAP[q.rap][2] > 1 ? `물건이 ${q.rap === 5 ? '두 배' : `${Math.round(RAP[q.rap][2] * 100 - 100)}%`} 비싸지고 ` : ''}포졸이 잡으러 와요` }; next = 0; }
        else if (!q.wanted && was.wanted) X.say('수배가 풀렸어요. 신분을 되찾았어요', 4); else if (!q.wanted && q.k > was.k) { G.title = { t: 0, text: `「${q.name}」 신분에 올랐어요`, sub: `종합 평판 ${q.sc} · 포션, 장비, 강화를 ${Math.round(CFG.OFF[q.k] * 100)}% 싸게 해요` }; X.Fx.levelUp(G.px, G.py); }
      }
      was = q; if (sent !== n) { sent = n; if (X.retrack) X.retrack(); }
      if (!q.evil) { if (t.ev) delete t.ev; } else if (!t.ev || t.ev > Date.now()) t.ev = Date.now(); else if (Date.now() - t.ev >= DAY) { const k = Math.floor((Date.now() - t.ev) / DAY); t.ev += k * DAY; down(k * CFG.DAY).catch(() => {}); }   // 하루에 10씩 잊혀짐
      if (map !== G.map) { map = G.map; next = 0; } if (!G.map || G.room || G.duel || G.dead) return; const L = mine();
      if (L.length) { if (!q.wanted) { clear(); return; } L.forEach(m => { const d = Math.hypot(m.x - G.px, m.y - G.py); m.hx = m.x; m.hy = m.y; m.wt = 9; m.wx = m.wy = 0; m.aggro = d < 500; });
        L.forEach((m, i) => L.slice(i + 1).forEach(o => { let dx = m.x - o.x, dy = (m.y - o.y) * 1.4, d = Math.hypot(dx, dy); if (d > 44) return; if (d < 1) { dx = 1; dy = 0; d = 1; } const s = 90 * dt / d; [[m, 1], [o, -1]].forEach(([q, k]) => { const x = q.x + dx * s * k, y = q.y + dy * s * k * 0.7; if (!X.solid(G.map, x, y)) { q.x = x; q.y = y; } }); })); return; }   // 겹쳐 서지 않게
      const M = G.map.M, V = M.kind === 'village'; if (V && !U.quiet(M) && !X.sync()) npcs(dt, q); if (mine().length || !q.wanted || rest() || X.sync() || X.pane() || U.quiet(M)) return;
      if (V ? !comes(M, q) || G.npcs.some(p => p.def.cop) : q.rap < 4 || !U.okField()) return;
      if (!next) next = V ? 12 : CFG.WAIT[0] + Math.random() * (CFG.WAIT[1] - CFG.WAIT[0]); else if ((next -= dt) <= 0) { next = 0; const a = Math.random() * 6.283; fight(...spot(G.px + Math.cos(a) * 230, G.py + Math.sin(a) * 150, 0, 1)); }   // 물리친 뒤 머물러 있거나 사냥터까지 쫓아온 때
    }
    function draw(c, cx, cy, w) {
      const q = ready() ? now() : null; if (!q || !q.wanted || G.room || G.dead) return; const n = mine().length, r = rest(); if (!n && !r) return; const t = n ? `쫓아오는 포졸 ${n}명 · 악명 ${F(q.evil)}` : `포졸이 쉬는 시간 ${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
      c.save(); c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.fillStyle = n ? '#FF9A8A' : '#7CF0A0'; c.strokeText(t, cx + w / 2, cy + 160); c.fillText(t, cx + w / 2, cy + 160); c.restore();
    }
    /* ---------- 스탯 창 「신분」 안의 악명 ---------- */
    function evilHtml() {
      const q = now(), R = RAP[q.rap], N = RAP[q.rap + 1], g = feeOf(q), D3 = [['나라', debt(U.W().merit)], ['상단', debt(U.W().fond)], ['마을', debt((S().tw || {}).f)]].filter(x => x[1]);
      return `<div class="ev"><p><b style="color:${q.evil ? '#FF9A8A' : '#7CF0A0'}">악명 ${F(q.evil)}</b>/${F(CFG.MAX)}${q.rap ? ` · <b style="color:#FF9A8A">${R[1]}</b>` : ''}${D3.length ? ` (${D3.map(x => `${x[0]} ${F(x[1])}`).join(' · ')})` : ''}</p><div class="bar">${`<u style="width:${q.evil / CFG.MAX * 100}%;background:#FF5A5A"></u>`}${RAP.slice(1).map(r => `<s style="left:${r[0] / CFG.MAX * 100}%"></s>`).join('')}</div>`
        + `<p>${q.rap ? `${R[2] > 1 ? `물건이 <b style="color:#FFB36B">${q.rap === 5 ? '두 배' : `${Math.round(R[2] * 100 - 100)}%`} 비싸요</b>` : '신분 할인을 받을 수 없어요'} · 포졸 <b style="color:#FFB36B">${size(q)}명</b>이 ${q.rap >= 4 ? '사냥터까지' : q.rap === 3 ? '모든 마을에서' : '큰 도시에서'} 쫓아와요 · 잡히면 골드와 경험치 <b style="color:#FFB36B">${Math.round(R[4] * 100)}%</b>를 잃어요` : '보부상이나 마차를 습격하면 친분이 0 아래로 내려가고, 그만큼 악명이 쌓여요'}${N ? ` · 악명 ${N[0]}부터 「${N[1]}」` : ''}</p>`
        + (q.evil ? `<p>부탁을 들어주고 공로를 세우면 줄어들고, 하루에 ${CFG.DAY}씩 잊혀져요. 잡히면 ${CFG.CATCH}이 줄어요.</p><button type="button" class="rg-mini" data-evilpay ${S().gold >= g && !busy ? '' : 'disabled'}>배상금 ${F(g)} G 내고 모두 씻기</button>` : '') + '</div>';
    }
    const why = () => { if (!ready()) return ''; const q = now(), o = off(); return q.wanted ? `<p class="sub"><b style="color:#FFB36B">${q.rob} · 악명 ${F(q.evil)}</b> · ${q.rap > 1 ? `물건이 ${q.rap === 5 ? '두 배' : `${Math.round(price() * 100 - 100)}%`} 비싸요` : '신분 할인을 받을 수 없어요'}</p>` : o ? `<p class="sub"><b style="color:${q.color}">${q.name} 신분</b> · 포션, 장비, 강화를 ${Math.round(o * 100)}% 싸게 해요</p>` : ''; };
    return { now, off, price, defs, tick, why, draw, kill, caught, arrest, click, evilHtml, down, code: () => (ready() && !S().sdOff ? code(now()) : -1), guardN: () => (ready() && now().wanted ? 1 : 0), guardLv: () => (ready() && now().wanted ? CFG.GLV : 0) };
  }
  window.GoRPGStanding = { CFG, STEP, RAP, WANTED, calc, code, tag, loc, engine };
})();
