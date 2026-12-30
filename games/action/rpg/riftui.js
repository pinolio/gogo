/* =========================================================
 * skillcom RPG — 살아가는 세상 9단계의 화면: 들판의 균열과 적의 진영 · 마을 안 싸움 · 부서진 집과 재건 · 군사 · 수도의 나라 사이 관계도
 *  셈은 rift.js, 서버는 rpg_rift_v11 (rpg_world_get 의 rf · rpg_raid_hit). guildui.js 가 engine 을 부름
 *  서버에 rf 가 아직 없으면 아무것도 보이지 않음
 * ========================================================= */
(function () {
  'use strict';
  const RF = window.GoRPGRift, DM = window.GoRPGDemon, VL = window.GoRPGVillage, FO = window.GoRPGFolk, GU = window.GoRPGGuild, D = window.GoRPGData, BY = VL.BY, C = RF.CFG, PAIR = DM.PAIR, NT = FO.NAT;
  const UI = { MOBS: 9, FIRST: 4, EVERY: 5, BURN: 4, HIT: 1.1, LOCAL: 0.35, SOLD: 6, DMG: 0.13, SEND: 8, LOOT: 2, BMOBS: 14, DOWN: 16 };   // 한 화면의 적 수, 나오는 사이(초), 집이 무너질 때까지 맞는 횟수, 한 번 싸움에서 화면으로 무너지는 집의 몫
  const NC = ['#7CF0A0', '#FF9FD6', '#FFD23F', '#FFA766'], K3 = ['kr', 'jp', 'cn', 'cn'], THATCH = [/_h[123]s?$|choga|small/, /_h[123]b?$/, /_h1$/, /_h[24]$/], ENVOY = ['예조의 외교관', '막부의 외교관', '예부의 외교관', '칸의 박시'];
  const SOL = [[['rs_kr0', '창 든 살수'], ['rs_kr1', '활 든 사수']], [['rs_jp0', '야리 아시가루'], ['rs_jp1', '사무라이']], [['rs_cn0', '장창수'], ['rs_cn1', '등패수']], [['rs_ju0', '창 든 우크신'], ['rs_ju1', '활 든 우크신']]], CHIEF = ['병마절도사', '사무라이다이쇼', '총병', '구사 에젠'], nn = n => NT[n][1], hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

  function engine(X, U) {   // U = { W, call, okField, row, bar, left, ago, vName, jo, ro, F, news, tf() }
    const { G } = X, S = () => X.S(), { row, bar, left, vName, jo, ro, F } = U, TS = X.TS, Fx = X.Fx, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
    const rf = () => U.W().rf || null, live = () => ((rf() || {}).raid || []).filter(I => I.ok == null && I.till > Date.now()), my = id => ((rf() || {}).my || {})[id] || 0, march = I => I.at + (I.k === 'r' ? C.MARCH : C.WMARCH) * 6e4, got = I => Math.min(I.need, Math.round(I.own + I.hunt)), who = I => (I.k === 'r' ? '요괴' : `${nn(I.f)} 군사`);
    const SG = window.GoRPGSiege ? window.GoRPGSiege.engine(Object.assign(Object.create(X), { hash })) : null;   // 공성전 (siege.js)
    let P = null, B = null, acc = { id: 0, n: 0, t: 0 }, hud = null, ask = 0, seen = null, look = null;
    // 요괴왕의 본대가 쳐들어온 마을도 같은 싸움터로 (잡은 수는 그 마을 둘레 길의 사냥으로 셈)
    const demonAt = v => { const I = DM.now(U.W().dm); return I && I.v === v ? { id: 'd' + I.id, k: 'r', v, n: I.n, f: -1, need: I.need, own: I.own + I.aid, hunt: I.hunt, at: 0, till: I.till, ok: null, d: I, road: (DM.near[v] || []).find(r => GU.ROAD[r].S.length) } : null; };
    const warAt = v => live().find(I => I.v === v && Date.now() >= march(I)) || demonAt(v), soonAt = v => live().find(I => I.v === v && Date.now() < march(I)) || null, stOf = v => ((rf() || {}).v || {})[v] || [0, 0, 0];
    /* ---------- 잡은 수 보내기 ---------- */
    function send() { const a = acc; if (!a.n) return; acc = { id: a.id, n: 0, t: 0 }; U.call('rpg_raid_hit', { p_id: a.id, p_n: a.n }, () => { const L = VL.local(), r = RF.loc.hit(L.E, L, a.id, a.n); L.save(); return r; }).then(r => { if (r && !r.no) result(r); }).catch(() => {}); }
    const loot = m => (P && !P.end && P.I.k === 'r' && P.map === G.map || m.rf && m.rd !== 'rs' ? UI.LOOT : 1);   // 균열이 열린 들판의 몬스터 · 마을에 쳐들어온 균열의 요괴
    function hunted(m) { if (m.rfd != null) return m.rfd; if (!m.rf) return null; if (acc.id !== m.rf) { send(); acc = { id: m.rf, n: 0, t: 0 }; } acc.n++; if (acc.n >= UI.SEND) send(); return -1; }   // -1 = 여기서 셈
    function result(r) {
      const R = rf(), I = R && R.raid.find(x => x.id === r.id); if (!I) return; I.hunt = Math.max(I.hunt, r.got - I.own); (R.my = R.my || {})[I.id] = Math.max(my(I.id), r.n);
      if (r.merit) { const g = Math.max(100, Math.round(D.F.monGold(S().lv) * D.F.monGoldK * C.HELP * 2)); (U.W().merit = U.W().merit || {})[r.nat] = r.merit; S().gold += g; X.dirty(); X.float(G.px, G.py - 80, `+${F(g)} G`, '#FFE45C', true); X.say(`${nn(r.nat)}에 공로를 세웠어요 · 상금 ${F(g)} G`, 4.5); }
      if (r.ok && I.ok == null) { I.ok = true; I.till = Math.min(I.till, Date.now()); G.title = { t: 0, text: I.k === 'r' ? '균열의 요괴를 모두 물리쳤어요' : `${nn(I.f)} 군사를 물리쳤어요`, sub: `${jo(vName(I.v), '이', '가')} 무사해요` }; }
    }
    /* ---------- 적 만들기 ---------- */
    let kin = null, kinM = 0;   // 비슷한 레벨의 사냥터에서 두 종류를 더 데려옴
    function foe(I, M, p, big) {
      if (kinM !== M.id) { kinM = M.id; const L = RF.SPOT.map(s => BY[s[0]]).filter(q => q.id !== M.id && Math.abs(q.rec - M.rec) <= 6 && q.nat === M.nat); kin = [M.mon, M.mon, ...(L.length ? [pick(L).mon, pick(L).mon] : [])]; }
      const M0 = !!B && B.map === G.map, w = I.k === 'w', a = w ? SOL[I.f][Math.random() < 0.65 ? 0 : 1] : null, base = w ? M.mon : pick(kin), m = X.mk(Object.assign({}, base, { name: w ? `${nn(I.f)} ${big ? CHIEF[I.f] : a[1]}` : `${big ? '균열의 우두머리' : '균열의'} ${base.name}`, kind: 'aggro', h: Math.round((base.h || 64) * (big ? 1.6 : 1)) }), M.rec);
      Object.assign(m, { x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, kind: M0 || M.rec <= 10 ? 'calm' : 'aggro', rfI: I.id, bornT: 0 }); if (I.d) { m.rfd = I.road; m.inv = true; } else m.rf = I.id; if (w) { m.rd = 'rs'; m.el = null; m.nd = { def: { name: m.def.name, img: big ? SOL[I.f][1][0] : a[0], h: big ? 88 : 68, color: '#FF9A8A' }, ph: Math.random() * 6 }; m.spr = Object.assign({}, m.spr, { w: 54, h: 66, wait: false }); }
      m.max = m.hp = Math.round(m.hp * (big ? 9 : 1.1)); if (big) { m.exp *= 6; m.gold *= 6; m.atk = Math.round(m.atk * 1.3); m.r = 22; } G.mons.push(m); return m;
    }
    const mine = I => G.mons.filter(m => m.rfI === I.id && !m.dead), rout = id => { G.mons.forEach(m => { if (m.rfI === id && !m.dead) { m.dead = true; m.noRespawn = true; Fx.burst(m.x, m.y - 28, 10, Fx.pal('dark') || Fx.pal('light')); } }); };
    function kill() { return false; }   // 적 군사도 보통 몬스터처럼 경험치와 골드를 줌
    function drawMon(c, m, now) {
      if (m.rd !== 'rs') return false; const mv = m.lx != null && (Math.abs(m.x - m.lx) > 0.2 || Math.abs(m.y - m.ly) > 0.2); if (mv && Math.abs(m.x - m.lx) > 0.2) m.fcx = m.x > m.lx ? 1 : -1; m.lx = m.x; m.ly = m.y; Object.assign(m.nd, { x: m.x + (m.lunge > 0 ? (m.fcx || 1) * 8 : 0), y: m.y, face: m.aggro ? (G.px > m.x ? 1 : -1) : m.fcx || 1, moving: mv, walk: now / 1000, walker: true });
      c.save(); if (m.flash > 0) c.filter = 'brightness(1.8)'; X.drawArmy(c, m.nd, now); c.restore(); if (m.hp < m.max || m.max > 0 && m.r > 20) { const y = m.y - m.nd.def.h - 22, k = Math.max(0, m.hp / m.max); c.fillStyle = '#1D2340'; c.fillRect(m.x - 28, y, 56, 9); c.fillStyle = '#FF5A5A'; c.fillRect(m.x - 26, y + 2, 52 * k, 5); } return true;
    }

    /* ---------- 들판: 차원의 균열 또는 적의 진영 ---------- */
    function field(M) {
      const I = live().find(x => x.st === M.id); if (!I || !U.okField() || P && P.map === G.map && P.I.id === I.id) return; const p = X.roadSpot(260, 620) || X.roadSpot(140, 900); if (!p) return;
      P = { I, map: G.map, x: p.x, y: p.y, t: 0, sp: 0.6, end: 0, big: 0 }; if (I.k === 'r') { X.say(`${RF.big(I) ? '큰 ' : ''}차원의 균열이 열려 있어요! 요괴들이 ${ro(vName(I.v))} 몰려가고 있어요`, 5); G.title = { t: 0, text: RF.big(I) ? '큰 차원의 균열' : '차원의 균열', sub: `${jo(vName(I.v), '을', '를')} 지키려면 요괴를 물리치세요` }; } else { X.say(`${nn(I.f)} 군사가 ${jo(vName(I.v), '을', '를')} 치려고 진을 쳤어요!`, 5); G.title = { t: 0, text: `${nn(I.f)} 군사의 진영`, sub: `${nn(I.n)}의 ${jo(vName(I.v), '을', '를')} 노리고 있어요` }; }
    }
    function fieldTick(dt) {
      if (!P) return; if (P.map !== G.map) { P = null; return; } if (G.room) return; P.t += dt; const I = P.I, cur = (rf() || { raid: [] }).raid.find(x => x.id === I.id) || I; P.I = cur;
      if (P.end || cur.ok != null || cur.till <= Date.now()) { if (!P.end) { P.end = 0.01; send(); rout(cur.id); X.say(cur.k === 'r' ? cur.ok ? '요괴를 물리쳐 균열이 닫혔어요' : '시간이 지나 균열이 닫혔어요' : cur.ok ? '적의 진영을 무너뜨렸어요' : '적이 진영을 거두고 물러갔어요', 4); } if ((P.end += dt) > 2.4) P = null; return; }
      hud = cur; if (G.dead || (P.sp -= dt) > 0 || X.sync()) return; const n = mine(cur).length; P.sp = UI.EVERY; if (n >= (RF.big(cur) ? UI.BMOBS : UI.MOBS)) return;
      for (let i = 0; i < (n < 3 ? UI.FIRST : RF.big(cur) ? 3 : 2); i++) { let q = null; for (let t = 0; t < 8 && !q; t++) { const a = Math.random() * 6.28, r = rnd(26, 90), x = P.x + Math.cos(a) * r, y = P.y + 10 + Math.sin(a) * r * 0.5; if (!X.solid(P.map, x, y - 4)) q = { x, y }; } if (q) { const m = foe(cur, P.map.M, q, !P.big && P.t > 6); if (!P.big && P.t > 6) P.big = 1; m.hx = q.x; m.hy = q.y; if (cur.k === 'r') Fx.burst(q.x, q.y - 26, 14, ['#B45CFF', '#FF5AA8', '#FFB05A'], { min: 40, max: 150 }); } }
    }
    function list(L, now) {
      if (SG) SG.list(L, now);
      if (P && P.map === G.map && !G.room) { const p = P, k = p.end ? Math.max(0, 1 - p.end / 2) : Math.min(1, p.t / 0.8); if (p.I.k === 'r') L.push({ y: p.y, drp: c => portal(c, p.x, p.y, k, now) }); else [[-78, -6, 1], [82, 4, 0]].forEach(([dx, dy, f]) => L.push({ y: p.y + dy, drp: c => tent(c, p.x + dx, p.y + dy, k, f) })); }
      if (B && B.map === G.map && !G.room) (B.map.fields || []).forEach((f, i) => { if (i < B.burnt) L.push({ y: f.y * TS - 40, drp: c => scorch(c, f, i, now) }); });
    }
    function portal(c, x, y, k, now) {
      const im = X.img('rf_rift'), z = now / 1000, h = 250 * k, w = 170 * k * (0.96 + 0.05 * Math.sin(z * 2.3)), cy = y - 112; if (k <= 0.02) return; c.save(); c.fillStyle = 'rgba(60,10,90,.35)'; c.beginPath(); c.ellipse(x, y, 74 * k, 17 * k, 0, 0, 7); c.fill();
      c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, cy, 150 * k, '#A040FF', 0.42 + 0.12 * Math.sin(z * 3.1)); Fx.drawGlow(c, x, y - 6, 90 * k, '#FF5A8A', 0.3); c.globalCompositeOperation = 'source-over'; if (im) c.drawImage(im, x - w / 2, cy - h / 2, w, h);
      c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const q = (z * 0.45 + i / 9) % 1, a = i * 2.4 + z * 0.8, r = (1 - q) * 105 * k; c.globalAlpha = Math.sin(q * Math.PI) * 0.9; c.fillStyle = i % 3 ? '#D58BFF' : '#FFB36B'; c.beginPath(); c.arc(x + Math.cos(a) * r, cy + Math.sin(a) * r * 1.1, 2.6 - q, 0, 7); c.fill(); } c.restore();
      tag(c, x, cy - h / 2 - 8, RF.big(P.I) ? '큰 차원의 균열' : '차원의 균열', '#E3B8FF');
    }
    const tag = (c, x, y, t, col) => { c.save(); c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); c.restore(); };
    function tent(c, x, y, k, lab) { const im = X.img('rs_tent'); c.save(); c.globalAlpha = k; if (im) { const w = 138, h = w * im.naturalHeight / im.naturalWidth; c.drawImage(im, x - w / 2, y - h + 6, w, h); if (lab) tag(c, x, y - h - 2, `${nn(P.I.f)} 군사의 진영`, '#FF9A8A'); } c.restore(); }
    function scorch(c, f, i, now) {   // 불타고 짓밟힌 밭
      const x = f.x * TS, y = f.y * TS, w = f.w * TS, h = f.h * TS; c.save(); c.beginPath(); c.roundRect(x + 2, y + 2, w - 4, h - 4, 10); c.clip(); c.fillStyle = 'rgba(52,32,22,.74)'; c.fillRect(x, y, w, h);
      for (let j = 0; j < 26; j++) { const a = x + hash(i * 40 + j, 3) * w, b = y + hash(i * 40 + j, 4) * h, r = 6 + hash(j, 5) * 13; c.fillStyle = j % 3 ? 'rgba(24,14,12,.5)' : 'rgba(96,60,34,.55)'; c.beginPath(); c.ellipse(a, b, r, r * 0.5, 0, 0, 7); c.fill(); }
      c.strokeStyle = '#C79A4E'; c.lineWidth = 2; for (let j = 0; j < 22; j++) { const a = x + 8 + hash(i * 60 + j, 6) * (w - 16), b = y + 10 + hash(i * 60 + j, 7) * (h - 14), l = 7 + hash(j, 8) * 8, s = hash(j, 9) < 0.5 ? -1 : 1; c.beginPath(); c.moveTo(a, b); c.lineTo(a + s * 3, b - l * 0.6); c.lineTo(a + s * l, b - l * 0.45); c.stroke(); }
      if (B.I) { c.globalCompositeOperation = 'lighter'; for (let j = 0; j < 3; j++) Fx.drawGlow(c, x + hash(i, 20 + j) * w, y + hash(i, 30 + j) * h, 26, '#FF7A2A', 0.35 + 0.2 * Math.sin(now / 130 + j * 2)); } c.restore();
    }

    /* ---------- 마을: 부서진 집과 밭 ---------- */
    function houses(map, V) {   // 사람 사는 집만 (가게와 궁궐은 안 부서짐)
      const L = [], cap = !!FO.CAPITAL[V.name], n = FO.natOf(V); (map.props || []).forEach(p => { if (!p.house || p.label || cap && !p.ap) return; const cx = (p.x + p.fw / 2) * TS, by = (p.y + p.fh) * TS, o = (map.objs || []).find(q => q.p79 && Math.abs(q.cx - cx) < 3 && Math.abs(q.by - by) < 5 && !/^r[fx]_/.test(q.p79)) || (map.objs || []).find(q => q.p0 && Math.abs(q.cx - cx) < 3 && Math.abs(q.by - by) < 5); if (!o) return; if (!o.p0) Object.assign(o, { p0: o.p79, pw0: o.pw, sm0: o.smoke, fr0: o.fire, dr0: o.dr }); L.push({ o, p, n, t: THATCH[n].test(o.p0) ? 0 : 1, z: hash(L.length + 1, (VL.VN[V.id] || 3) * 7.3) }); });
      return L.sort((a, b) => a.z - b.z);
    }
    function wreck(q, k) {   // 0 멀쩡 · 1 불이 붙음 · 2 부서짐 · 3 고치는 중
      const o = q.o; q.k = k; if (k < 2) Object.assign(o, { p79: o.p0, pw: o.pw0 }); else Object.assign(o, { p79: `${k === 3 ? 'rx' : 'rf'}_${K3[q.n]}${q.t}`, pw: o.pw0 * (q.n === 0 ? 1.04 : 1) }); o.dr = k === 1 || k === 2 || o.dr0; o.fire = k === 1 || o.fr0; o.smoke = k === 2 && B && B.I ? 1 : k === 1 ? 0 : o.sm0;
    }
    function redo() { const o = B.H; B.H = houses(B.map, B.V); B.obs = B.map.objs; B.H.forEach((q, i) => { if (o[i] && o[i].k) { q.h = o[i].h; wreck(q, o[i].k); } }); if (o.length !== B.H.length) dress(); }   // 그림을 다 받아 마을을 다시 그리면 집을 다시 찾음
    function dress() {   // 서버가 알려 준 부서진 정도만큼 집과 밭을 바꿈
      if (!B) return; const ru = stOf(B.V.id)[1], H = B.H, n = ru < 1 ? 0 : Math.max(1, Math.round(ru / C.RMAX * 0.7 * H.length)), fight = !!B.I; H.forEach((q, i) => { if (i < n) wreck(q, fight || i < n / 2 ? 2 : 3); else if (!fight && q.k) wreck(q, 0); }); if (fight) H.forEach((q, i) => { if (i < n && i % 3 === 0) wreck(q, 1); }); B.n = n; B.ru = ru; const f = (B.map.fields || []).length; B.burnt = ru < 4 ? 0 : Math.max(B.burnt || 0, Math.ceil(ru / C.RMAX * f)); if (!fight) B.burnt = ru < 4 ? 0 : Math.ceil(ru / C.RMAX * f);
    }
    /* ---------- 마을에 서 있는 사람들: 군사 · 목수 · 다친 사람 · 외교관 (villageui.js 의 place 가 자리를 잡음) ---------- */
    function defs(V) {
      const R = rf(); if (!R) return []; const n = FO.natOf(V), [sol, ru, dd] = stOf(V.id), out = [], I = warAt(V.id), so = soonAt(V.id), k = sol < 1 ? 0 : Math.min(UI.SOLD, Math.max(1, Math.round(sol / RF.full(V) * (RF.royal(V) ? 6 : 4)))), king = RF.royal(V) ? NT[n][2] : '이장';
      const say = I ? ['물러서지 마라!', '여기를 지켜야 하오!'] : so ? [`${jo(who(so), '이', '가')} 몰려온다는 소식이오. 채비를 단단히 하시오!`] : ['이장님이 거두신 세금으로 우리가 밥을 먹는다오.', `지금 군사 ${F(sol)}명이 마을을 지키고 있소.`, '요괴 기세가 오르면 군사를 더 모은다오.'];
      for (let i = 0; i < k; i++) { const a = SOL[n][i % 2]; out.push({ key: 'rsol', name: a[1], img: a[0], h: 68, color: NC[n], lines: say }); }
      if (!I && ru >= 1) { out.push({ name: '집을 고치는 목수', img: 'rs_carp', h: 66, color: '#FFD23F', lines: ['이장님 말씀대로 부서진 집부터 고치고 있소.', '기둥만 바로 서면 금방이라오.', '밭도 다시 갈아야 한다오.'] }); if (ru >= 8) out.push({ name: '쌓아 둔 재료', img: 'rx_pile', h: 62, color: '#FFE45C', still: true, lines: ['집을 다시 지을 나무와 기와'] }); }
      if (dd >= 2) out.push({ name: '다친 사람', img: 'rs_hurt', h: 48, color: '#FFB0A0', still: true, lines: ['다리를 다쳤지만 며칠 쉬면 낫는다 했소.', '군사들이 아니었으면 큰일 날 뻔했소.'] });
      if (FO.CAPITAL[V.name]) out.push({ key: 'envoy', name: ENVOY[n], img: ['rs_ekr', 'rs_ejp', 'rs_ecn', 'rs_eju'][n], h: 70, color: '#8FE3FF', nearSay: R.war && PAIR[R.war.j].includes(n) ? '나라가 전쟁 중이라 마음이 무겁소.' : '나라 사이의 일이 궁금하시오?', lines: ['나라 사이의 일을 맡고 있소.'] });
      return out;
    }
    const down = V => { const q = V ? stOf(V.id) : [0, 0, 0]; return Math.min(0.6, q[2] / 100 + (q[4] || 0) / FO.BASE[V ? V.id : ''] || 0); }, alarm = V => !!(rf() && V && warAt(V.id));   // townsfolk.js 가 물어봄
    function settle(map, V) { if (SG) SG.settle(map); if (!rf()) { B = null; return; } send(); B = { map, V, I: null, H: houses(map, V), t: 0, sp: 1, broke: 0, burnt: 0, big: 0, ru: -1 }; B.obs = map.objs; envoy(); B.I = warAt(V.id); dress(); if (B.I) begin(); else { const s = soonAt(V.id); if (s) { X.say(`${jo(who(s), '이', '가')} 몰려오고 있어요! ${left(march(s))} 뒤에 닿아요`, 5); G.title = { t: 0, text: `${jo(who(s), '이', '가')} 오고 있어요`, sub: `${V.name}의 군사들이 채비하고 있어요 · ${left(march(s))}` }; } } }
    function envoy() {   // 외교관은 궁궐 앞에 섬
      const n = G.npcs.find(q => q.key === 'envoy'), b = n && (B.map.buildings || []).find(q => q.type === 'castle'); if (!b) return; const N = NAV(B.map), c = N.near((b.door.x - 2.4) * TS, (b.door.y + 2) * TS, 5); if (c < 0) return; n.x = (c % N.w + 0.5) * TS; n.y = (Math.floor(c / N.w) + 0.75) * TS; n.walker = false; n.wander = 0;
    }
    function begin() { const I = B.I; B.sp = 0.8; B.big = 0; G.title = { t: 0, text: I.k === 'r' ? `${I.d ? '요괴왕의 본대' : '균열의 요괴'}가 쳐들어왔어요!` : `${nn(I.f)} 군사가 쳐들어왔어요!`, sub: `군사들과 함께 ${jo(B.V.name, '을', '를')} 지키세요` }; const n = I.d ? I.d.al : []; n.forEach(a => add(a, `${nn(a)} 원군`)); if (!I.d && rf()) PAIR.forEach((p, j) => { if (p.includes(I.n) && (U.W().dm || { ally: [] }).ally[j] > FO.dayNo(Date.now())) { const a = DM.other(j, I.n); if (a !== I.f) add(a, `${nn(a)} 원군`); } }); }
    function add(n, name) { const g = gate(); if (g) G.npcs.push({ key: 'rsol', aid: 1, smith: true, def: { name, img: SOL[n][0][0], h: 68, color: NC[n], lines: ['동맹의 약속을 지키러 왔소.'] }, x: g.x + rnd(-40, 40), y: g.y, face: 1, ph: Math.random() * 6 }); }
    /* 길 찾기: 목적지마다 걸음 수를 한 번 셈해 둠 */
    let nav = null; const NAV = map => {
      const ver = SG ? SG.ver() : 0; if (nav && nav.map === map && nav.ver === ver) return nav; const w = map.w, h = map.h, ok = new Uint8Array(w * h), q = [], fr = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && !X.solid(map, (x + 0.5) * TS, (y + 0.5) * TS) && !(SG && SG.shut(map, x, y)), s = map.startL || { x: G.px, y: G.py };
      [[s.x, s.y], [G.px, G.py]].forEach(([a, b]) => { const x = Math.floor(a / TS), y = Math.floor((b - 4) / TS); if (fr(x, y) && !ok[y * w + x]) { ok[y * w + x] = 1; q.push(y * w + x); } }); for (let i = 0; i < q.length; i++) { const a = q[i], x = a % w, y = (a - x) / w; for (const [i1, j1] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = (y + j1) * w + x + i1; if (!ok[b] && fr(x + i1, y + j1)) { ok[b] = 1; q.push(b); } } }
      const near = (px, py, r) => { let best = -1, bd = 1e9; const x = px / TS, y = py / TS; for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i > 0 && j > 0 && i < w && j < h && ok[j * w + i]) { const d = (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2; if (d < bd) { bd = d; best = j * w + i; } } return best; };
      const Fm = new Map(), flow = c => { let f = Fm.get(c); if (f) return f; if (nav.fr === G.t0) return null; nav.fr = G.t0; f = new Uint16Array(w * h).fill(65535); const Q = [c]; f[c] = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], e = f[a] + 1; for (const b of [a + 1, a - 1, a + w, a - w]) if (ok[b] && f[b] > e) { f[b] = e; Q.push(b); } } if (Fm.size > 14) Fm.delete(Fm.keys().next().value); Fm.set(c, f); return f; };
      G.mons.forEach(m => { if (m.rfI != null) { m.go = null; m.nx = null; } }); return (nav = { map, w, h, ok, near, flow, all: q, ver });
    };
    function go(o, c, sp) {   // o 를 칸 c 쪽으로 한 걸음. 닿으면 true
      const N = nav, f = N.flow(c); if (!f) return false; if (o.nx == null) { const at = N.near(o.x, o.y - 6, 2); if (at < 0) return true; if (at === c) return true; const x = at % N.w, y = (at - x) / N.w; let b = at, v = f[at]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const e = (y + j) * N.w + x + i; if (!N.ok[e] || i && j && !(N.ok[y * N.w + x + i] && N.ok[(y + j) * N.w + x])) continue; if (f[e] < v) { v = f[e]; b = e; } } if (b === at) return true; o.nx = (b % N.w + 0.5) * TS + (o.jx || 0); o.ny = (Math.floor(b / N.w) + 0.75) * TS; }
      const dx = o.nx - o.x, dy = o.ny - o.y, d = Math.hypot(dx, dy); if (d <= sp) { o.x = o.nx; o.y = o.ny; o.nx = null; } else { o.x += dx / d * sp; o.y += dy / d * sp; if (Math.abs(dx) > 2) o.face = o.fcx = dx < 0 ? -1 : 1; } return false;
    }
    function gate() { const map = B.map, N = NAV(map), L = (map.gates || []).map(g => { const m = (g.a0 + g.a1 + 1) / 2, [x, y] = g.side === 'l' ? [4, m] : g.side === 'r' ? [map.w - 4, m] : g.side === 'u' ? [m, 4] : [m, map.h - 4]; return N.near(x * TS, y * TS, 4); }).filter(c => c >= 0).map(c => ({ c, x: (c % N.w + 0.5) * TS, y: (Math.floor(c / N.w) + 0.75) * TS })); if (!L.length) { const c = N.all[N.all.length - 1]; return c == null ? null : { c, x: (c % N.w + 0.5) * TS, y: (Math.floor(c / N.w) + 0.75) * TS }; } L.sort((a, b) => Math.hypot(a.x - G.px, a.y - G.py) - Math.hypot(b.x - G.px, b.y - G.py)); return Math.random() < 0.65 ? L[0] : pick(L); }
    const people = () => { const T = U.tf && U.tf(); return T ? T.out() : []; };
    function aim(m) {   // 적이 노릴 곳: 가까운 사람 · 성한 집
      const z = SG && SG.aim(m, nav); if (z) { m.go = z; return; }
      const L = people().filter(n => n.st !== 'down' && (!SG || SG.same(m, n)) && Math.hypot(n.x - m.x, n.y - m.y) < 420); if (L.length && Math.random() < 0.45) { const n = L.sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0]; m.go = { n, c: nav.near(n.x, n.y - 6, 2), t: 7 }; return; }
      const H = B.H.filter(q => q.k !== 2 && q.k !== 3).map(q => [Math.hypot(q.o.cx - m.x, q.o.by - m.y) + Math.random() * 240, q]).sort((a, b) => a[0] - b[0]); if (!H.length) { m.go = { c: pick(nav.all), t: 12 }; return; } const q = H[0][1], c = nav.near(q.o.cx + rnd(-50, 50), q.o.by + 14, 3); m.go = { q, c: c < 0 ? pick(nav.all) : c, t: 26 };
    }
    function villTick(dt) {
      if (SG) { SG.war(B && B.map === G.map ? B.I : null); SG.tick(dt); } if (!B) return; if (B.map !== G.map) { B = nav = null; return; } if (G.room) return; if (B.obs !== B.map.objs) redo(); B.t += dt; const was = B.I, now = warAt(B.V.id);
      if (!was && now) { B.I = now; dress(); begin(); } else if (was) { const cur = was.d ? now : ((rf() || { raid: [] }).raid.find(x => x.id === was.id) || was); if (!cur || cur.ok != null || cur.till <= Date.now()) { send(); rout(was.id); B.I = null; const ok = cur ? cur.ok : true, T = U.tf && U.tf(); G.npcs = G.npcs.filter(n => !n.aid); B.H.forEach(q => { if (q.k === 1) wreck(q, 0); else if (q.k === 2) wreck(q, 3); }); X.say(ok ? '적을 모두 물리쳤어요! 이장이 부서진 집을 고치기 시작해요' : '적이 물러갔어요. 이장이 부서진 집과 밭을 살피고 있어요', 5); if (T && T.calm) T.calm(); ask = 99; } else B.I = cur; } if (!B.I) { if (B.ru !== stOf(B.V.id)[1]) dress(); return; }
      const I = B.I; hud = I; NAV(B.map); if (X.sync()) return; const L = mine(I);
      if ((B.sp -= dt) <= 0 && !G.dead) { B.sp = UI.EVERY; const n = L.length < 3 ? UI.FIRST : 2; if (L.length < (RF.big(I) ? UI.BMOBS : UI.MOBS)) { const g = gate(), M = BY[I.st] && BY[I.st].mon ? BY[I.st] : BY[(RF.CAMP[I.v] || [RF.SPOT[0][0]])[0]]; if (g) for (let i = 0; i < n; i++) { const big = !B.big && B.t > 8, m = foe(I, M, { x: g.x + rnd(-14, 14), y: g.y }, big); if (big) B.big = 1; m.jx = rnd(-9, 9); m.cdh = rnd(0.2, 1); if (I.k === 'r') Fx.burst(m.x, m.y - 26, 8, ['#B45CFF', '#FF5AA8']); } } }
      L.forEach(m => {
        m.hx = m.x; m.hy = m.y; m.wx = m.wy = 0; m.wt = 9; if (SG && SG.mon(m, dt, nav)) return; if (m.aggro && !G.dead) { m.nx = null; m.go = null; return; } const g = m.go; if (!g || (g.t -= dt) <= 0 || g.n && (g.n.st === 'in' || g.n.st === 'down') || g.q && g.q.k >= 2 || g.s && g.s.hp <= 0) { m.nx = null; aim(m); return; }
        if (g.n) { const d = Math.hypot(g.n.x - m.x, g.n.y - m.y); if (d < 34) { m.lunge = 0.25; m.go = null; const T = U.tf && U.tf(); if (!T) return; if (B.fell == null) B.fell = 0; if (B.fell < Math.max(2, Math.round(T.size() * 0.18))) { B.fell++; T.fall(g.n); X.float(g.n.x, g.n.y - 70, '쓰러졌어요', '#FFB0A0', true); } return; } if (m.nx == null) g.c = nav.near(g.n.x, g.n.y - 6, 2); }
        if (g.c < 0) { m.go = null; return; } if (go(m, g.c, m.spd * 0.62 * (m.slow > 0 ? 0.5 : 1) * dt)) { if (g.s) { if ((m.cdh = (m.cdh || 0) - dt) <= 0) { m.cdh = UI.HIT; m.lunge = 0.25; if (Math.hypot(g.s.tx - m.x, g.s.ty - m.y) > 150 || SG.strike(g.s, m)) m.go = null; } return; } if (!g.q) { m.go = null; return; } if ((m.cdh = (m.cdh || 0) - dt) <= 0) { m.cdh = UI.HIT; m.lunge = 0.25; const q = g.q, o = q.o; q.h = (q.h || 0) + 1; Fx.burst(o.cx + rnd(-40, 40), o.by - rnd(20, 70), 8, Fx.pal('fire')); if (q.h === 1 && q.k !== 1) wreck(q, 1); if (q.h >= UI.BURN) { m.go = null; if (B.broke < Math.max(1, B.H.length * UI.LOCAL)) { B.broke++; wreck(q, 2); Fx.burst(o.cx, o.by - 40, 26, Fx.pal('earth')); if (Math.hypot(o.cx - G.px, o.by - G.py) < 420) G.shake = Math.max(G.shake || 0, 4); if (B.broke % 3 === 1 && B.burnt < (B.map.fields || []).length) B.burnt++; } else q.h = 1; } } }
      });
      G.npcs.forEach(n => {   // 군사: 가까운 적에게 달려가 싸움
        if (n.key !== 'rsol') return; if (n.ox0 == null) { n.ox0 = n.x; n.oy0 = n.y; } let t = null, d = 460; for (const m of L) if (!m.dead) { const q = Math.hypot(m.x - n.x, m.y - n.y); if (q < d) { d = q; t = m; } } n.moving = false; n.walk = (n.walk || 0) + dt;
        const x = t ? t.x : n.ox0, y = t ? t.y : n.oy0, r = t ? 40 : 6, e = t ? d : Math.hypot(x - n.x, y - n.y); if (e > r && (t || e > 30)) { const s = Math.min(e, 74 * dt), ux = (x - n.x) / e * s, uy = (y - n.y) / e * s; n.moving = true; if (Math.abs(ux) > 0.1) n.face = ux < 0 ? -1 : 1; if (!X.solid(B.map, n.x + ux, n.y - 4 + uy)) { n.x += ux; n.y += uy; } else if (!X.solid(B.map, n.x + Math.sign(ux) * s, n.y - 4)) n.x += Math.sign(ux) * s; else if (!X.solid(B.map, n.x, n.y - 4 + Math.sign(uy) * s)) n.y += Math.sign(uy) * s; }
        else if (t && (n.atk = (n.atk || 0) - dt) <= 0) { n.atk = rnd(0.8, 1.3); n.face = t.x < n.x ? -1 : 1; t.hp -= t.max * (t.r > 20 ? 0.02 : UI.DMG); t.flash = 0.12; Fx.burst(t.x, t.y - 28, 6, Fx.pal('light')); if (Math.random() < 0.06) { n.say = pick(['막아라!', '물러서지 마라!', '백성을 지켜라!']); n.sayT = 2; } if (t.hp <= 0) { t.dead = true; t.noRespawn = true; Fx.death(t.x, t.y - 28, t.def.colors, false); } }
      });
    }
    /* ---------- 틱과 그리기 ---------- */
    function tick(dt) {
      hud = null; if (!rf() || !G.map) return; G.t0 = (G.t0 || 0) + 1; if (acc.n && (acc.t += dt) > 12) send(); fieldTick(dt); villTick(dt); if (P || B && (B.I || soonAt(B.V.id))) { if ((ask += dt) > 60) { ask = 0; window.GoRPGGuildUI.load(true); } }
      if ((look = (look || 0) + dt) > 5) { look = 0; const L = live(); if (seen === null) seen = Math.max(0, ...L.map(I => I.id)); const v = G.map.M.kind === 'village' ? G.map.M.id : '', hm = v || S().home; L.forEach(I => { if (I.id <= seen) return; seen = I.id; if (I.v === hm && !(P && P.I.id === I.id)) X.say(I.k === 'r' ? `${vName(I.v)} 가까이에 ${RF.big(I) ? '큰 ' : ''}차원의 균열이 열렸어요!` : `${nn(I.f)} 군사가 ${jo(vName(I.v), '을', '를')} 치러 오고 있어요!`, 5); }); if (!P && U.okField()) field(G.map.M); }
    }
    function draw(c, cx, cy, w) {
      if (!hud) return; const I = hud, g = got(I), W1 = Math.min(280, w * 0.5), x = cx + w / 2 - W1 / 2, y = cy + 104, k = Math.min(1, g / I.need); c.save(); c.fillStyle = '#1D2340'; c.fillRect(x - 3, y - 3, W1 + 6, 16); c.fillStyle = '#FF6B6B'; c.fillRect(x, y, W1, 10); c.fillStyle = '#7CF0A0'; c.fillRect(x, y, W1 * k, 10);
      c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.fillStyle = '#FFFFFF'; const t = `${vName(I.v)} 지키기 ${F(g)}/${F(I.need)}${I.d ? '' : ` · 나 ${my(I.id) + (acc.id === I.id ? acc.n : 0)}`} · ${left(I.till)}`; c.strokeText(t, cx + w / 2, y + 30); c.fillText(t, cx + w / 2, y + 30); c.restore();
    }

    /* ---------- 창 ---------- */
    function raidRow(I) {
      const run = I.ok == null && I.till > Date.now(), n = my(I.id), g = got(I), m = run && Date.now() < march(I), col = run ? '#FF6B6B' : I.ok ? '#7CF0A0' : '#FF9F45', s = BY[I.st], vis = (S().visited || []).includes(I.st);
      return `<li class="rg-row" style="border-left:5px solid ${col}"><span class="grow"><span class="nm"><b style="color:${I.k === 'r' ? '#D9A8FF' : NC[I.f]}">${I.k === 'r' ? RF.big(I) ? '큰 균열의 요괴' : '균열의 요괴' : `${nn(I.f)} ${RF.big(I) ? '큰 군대' : '군사'}`}</b> <span style="color:#FFF4D0">${nn(I.n)} ${vName(I.v)}</span> <small style="color:#9AE6FF;white-space:nowrap">${run ? m ? `${left(march(I))} 뒤 마을에 닿음` : `싸우는 중 · ${left(I.till)} 남음` : I.ok ? '막아 냈어요' : '막지 못했어요'}</small></span><span class="ds">물리친 적 <b style="color:#FFE45C">${F(g)}/${F(I.need)}</b> (마을 군사 ${F(I.own)}${I.hunt ? ` · 모험가 ${F(I.hunt)}` : ''})${bar(g, I.need, I.ok === false ? '#FF9F45' : '#7CF0A0')}</span>`
        + (I.ru || I.dd ? `<span class="ds">부서진 정도 +${Math.round(I.ru)}% · 줄어든 주민 ${F(I.dd)}명</span>` : '') + (run ? `<span class="ds"><b style="color:#FFF4D0">${I.k === 'r' ? '균열이 열린 곳' : '적의 진영'}</b> ${s ? s.name : ''}${vis ? '' : ' (아직 가 보지 않은 곳)'}</span>` : '') + (run || n ? `<span class="ds"><b style="color:${n >= C.HELP ? '#7CF0A0' : '#FFD23F'}">내가 물리친 적 ${n}${n >= C.HELP ? ' · 공로를 세웠어요' : `/${C.HELP}`}</b></span>` : '') + '</span></li>';
    }
    const PN = j => `${jo(nn(PAIR[j][0]), '과', '와')} ${nn(PAIR[j][1])}`, pct = x => Math.round(x);
    const TXT = {
      o: q => (q[2] === 'r' ? `${nn(FO.natOf(BY[q[3]]))} ${vName(q[3])} 가까이에 차원의 균열이 열렸어요` : `${nn(q[4])} 군사가 ${nn(FO.natOf(BY[q[3]]))}의 ${jo(vName(q[3]), '을', '를')} 치러 떠났어요`), e: q => `${jo(vName(q[3]), '이', '가')} ${q[2] === 'r' ? '균열의 요괴' : `${nn(q[4])} 군사`}를 ${q[5] ? '막아 냈어요' : '막지 못했어요'}${q[6] ? `. 집과 밭 ${q[6]}%가 부서졌어요` : ''}`,
      w: q => `${jo(nn(q[2]), '이', '가')} ${nn(q[3])}에 전쟁을 선포했어요`, p: q => `${jo(nn(q[2]), '과', '와')} ${jo(nn(q[3]), '이', '가')} 싸움을 멈추었어요${q[4] >= 0 ? `. ${jo(nn(q[4]), '이', '가')} 배상금 ${F(q[5])} G를 받았어요` : ''}`, m: q => `${PN(q[2])}: ${(RF.EVT[q[3]] || [0, ''])[1]} (사이 ${RF.EVT[q[3]][0] > 0 ? '+' : ''}${RF.EVT[q[3]][0]})`
    }, newsOf = (R, ks, n) => U.news(R.news.filter(q => ks.includes(q[1]) && TXT[q[1]]).slice(0, n).map(q => [q[0], TXT[q[1]](q)]));
    function warRow(R) { const w = R.war; return w ? `<ul class="rg-list"><li class="rg-row" style="border-left:5px solid #FF6B6B"><span class="grow"><span class="nm"><b style="color:#FF9A8A">전쟁 중</b> <b style="color:${NC[w.a]}">${nn(w.a)} ${w.wa}승</b> · <b style="color:${NC[w.b]}">${nn(w.b)} ${w.wb}승</b></span><span class="ds">${left(w.till)} 뒤에 휴전해요. 진 나라는 금고의 10%를 배상금으로 내요. 두 나라 사이의 상단 마차는 다니지 않아요.</span></span></li></ul>` : ''; }
    function html() {
      const R = rf(); if (!R) return '<p class="sub">싸움 소식을 모으고 있어요…</p>'; const L = R.raid, A = live(), Z = L.filter(I => !A.includes(I) && I.ok != null);
      return `<p class="sub">차원의 균열은 아무 들판에나 열리고 1시간 뒤에 닫혀요. 20분이 지나면 요괴가 가까운 마을에 닿아 집과 밭을 부숴요. 사이가 아주 나쁜 나라끼리는 전쟁도 나요. 들판이나 마을에서 적을 ${C.HELP}마리 물리치면 상금과 공로를 받아요. 넷에 하나쯤은 요괴가 아주 많은 큰 균열이라, 모험가가 돕지 않으면 마을이 크게 부서져요. <b style="color:#D9A8FF">균열이 열린 곳의 요괴는 장비를 ${UI.LOOT}배 자주 떨어뜨려요.</b></p>` + warRow(R) + `<h4>지금 싸우는 곳</h4><ul class="rg-list">${A.length ? A.map(raidRow).join('') : '<li class="rg-row">지금은 조용해요</li>'}</ul>` + (Z.length ? `<h4>지난 싸움</h4><ul class="rg-list">${Z.slice(0, 6).map(raidRow).join('')}</ul>` : '') + `<h4>나라 사이 소식</h4><ul class="rg-list">${newsOf(R, ['w', 'p', 'm'], 6)}</ul><p class="sub">나라 사이의 점수와 무역, 방어 협정은 수도(한양, 교토, 북경, 심양)의 외교관이 알려 줘요.</p>`;
    }
    // 두 나라의 형편: [이름, 색]
    const tie = (M, R, j) => { const r = M.rel[j], al = M.ally[j] > FO.dayNo(Date.now()); return R.war && R.war.j === j ? ['전쟁 중', '#FF6B6B'] : al ? ['동맹', '#7CF0A0'] : r < C.CUT ? ['원수', '#FF6B6B'] : r < C.TAX ? ['사이가 나쁨', '#FF9F45'] : r >= C.GOOD ? ['친한 사이', '#7CF0A0'] : ['보통', '#FFD23F']; };
    const TR = k => (k === 0 ? ['끊김', '#FF9A8A', '상단 마차가 두 나라를 오가지 않아요'] : k < 1 ? ['관세 15%', '#FFB36B', '상단이 버는 돈의 15%를 관세로 내요'] : k === C.ALLYR ? ['동맹 우대 +8%', '#7CF0A0', '상단이 8% 더 벌어 자주 오가요'] : k > 1 ? ['우대 +5%', '#7CF0A0', '상단이 5% 더 벌어요'] : ['보통', '#FFD23F', '관세 없이 오가요']);
    function relHtml() {   // 수도의 외교관
      const R = rf(), M = U.W().dm, day = FO.dayNo(Date.now()); if (!R || !M) return X.head('나라 사이의 관계', '장부를 펴고 있어요…'); const me = FO.natOf(G.map.M), PT = [[70, 290], [330, 290], [70, 60], [330, 60]], NP = [0, 1, 2, 3], pos = n => PT[n], mid = j => { const [a, b] = PAIR[j].map(pos); const k = j === 1 ? 0.3 : j === 3 ? 0.3 : 0.5; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };   // 두 대각선은 점수 칸이 겹치지 않게 한쪽으로
      const svg = `<svg viewBox="0 0 400 350" style="display:block;width:100%;max-width:440px;margin:4px auto 8px" role="img" aria-label="네 나라 사이의 관계도">` + PAIR.map((p, j) => { const t = tie(M, R, j), [a, b] = p.map(pos); return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${t[1]}" stroke-width="${3 + M.rel[j] / 14}" ${M.rel[j] < C.TAX || t[0] === '전쟁 중' ? 'stroke-dasharray="11 8"' : ''} stroke-linecap="round"/>`; }).join('')
        + PAIR.map((_, j) => { const t = tie(M, R, j), [x, y] = mid(j); return `<g><rect x="${x - 45}" y="${y - 24}" width="90" height="46" rx="11" fill="#1D2340" stroke="${t[1]}" stroke-width="2"/><text x="${x}" y="${y - 3}" text-anchor="middle" font-size="19" font-weight="bold" fill="${t[1]}">${pct(M.rel[j])}</text><text x="${x}" y="${y + 14}" text-anchor="middle" font-size="12.5" fill="#FFF4D0">${t[0]}</text></g>`; }).join('')
        + NP.map(n => { const [x, y] = pos(n); return `<g><circle cx="${x}" cy="${y}" r="34" fill="${NC[n]}" stroke="${n === me ? '#FFFFFF' : '#1D2340'}" stroke-width="${n === me ? 4 : 2}"/><text x="${x}" y="${y + 6}" text-anchor="middle" font-size="${nn(n).length > 3 ? 15 : 18}" font-weight="bold" fill="#1D2340">${nn(n)}</text></g>`; }).join('') + '</svg>';
      const PR = PAIR.map((p, j) => { const t = tie(M, R, j), k = TR(RF.trade({ rel: M.rel, ally: M.ally.map(a => (a > day ? a : 0)) }, R.war, p[0], p[1])), al = M.ally[j] > day, w = R.war && R.war.j === j; return `<li class="rg-row" style="border-left:5px solid ${t[1]}"><span class="grow"><span class="nm">${PN(j)} <b style="color:${t[1]}">${pct(M.rel[j])}점 · ${t[0]}</b></span><span class="ds"><b style="color:#FFF4D0">무역</b> <b style="color:${k[1]}">${k[0]}</b> · ${k[2]}</span><span class="ds"><b style="color:#FFF4D0">방어 협정</b> ${al ? `<b style="color:#7CF0A0">맺음</b> · 한쪽이 공격받으면 원군을 보내요 (게임 날짜로 ${M.ally[j] - day}일 남음)` : '<b style="color:#FFB36B">없음</b>'}</span>${w ? `<span class="ds"><b style="color:#FF9A8A">전쟁 중</b> · ${left(R.war.till)} 뒤 휴전 · ${nn(R.war.a)} ${R.war.wa}승, ${nn(R.war.b)} ${R.war.wb}승</span>` : R.tr[j] > day ? `<span class="ds"><b style="color:#8FE3FF">휴전 약속</b> · 게임 날짜로 ${R.tr[j] - day}일 동안 전쟁하지 않아요</span>` : M.rel[j] < C.WREL && !al && j !== DM.NOWAR ? '<span class="ds"><b style="color:#FF9A8A">언제든 전쟁이 날 수 있어요</b></span>' : ''}${bar(M.rel[j], 100, t[1])}</span></li>`; }).join('');
      const VS = D.KOREA.VIL, N = [me, ...NP.filter(n => n !== me)].map(n => { let s = 0, f = 0, z = 0, u = 0; VS.forEach(V => { if (FO.natOf(V) !== n) return; const v = stOf(V.id); s += v[0]; f += RF.full(V); if (v[1] >= 1) z++; u += v[4] || 0; }); const on = live().filter(I => I.n === n).length; return row(`<b style="flex:none;width:76px;text-align:center;font-size:18px;color:${NC[n]}">${F(s)}명</b>`, `${nn(n)}의 군사 <small style="color:#9AE6FF;white-space:nowrap">하루 유지비 ${F(Math.round(s * C.SKEEP))} G</small>`, `지금 싸우는 마을 ${on}곳 · 고치는 마을 ${z}곳 · 침공으로 줄어든 주민 ${F(u)}명${bar(s, f * C.SMAX, NC[n])}`); }).join('');
      return X.head(ENVOY[me], '네 나라 사이의 관계도') + warRow(R) + svg + `<h4>무역과 방어 협정</h4><ul class="rg-list">${PR}</ul><h4>네 나라의 군사</h4><ul class="rg-list">${N}</ul><h4>나라 사이에 있었던 일</h4><ul class="rg-list">${newsOf(R, ['m', 'w', 'p'], 6)}</ul>`
        + `<h4>점수가 뜻하는 것</h4><ul class="rg-list">${[['60점부터', '#7CF0A0', '무역 우대 +5%'], [`${C.TAX}점 아래`, '#FFB36B', '관세 15%'], [`${C.WREL}점 아래`, '#FF9A8A', '전쟁이 날 수 있음'], [`${C.CUT}점 아래`, '#FF6B6B', '무역이 끊김']].map(a => row(`<b style="flex:none;width:92px;text-align:center;color:${a[1]}">${a[0]}</b>`, a[2], '')).join('')}</ul><p class="sub">상단이 많이 오가고 침공을 함께 막으면 사이가 좋아지고, 국경의 시비나 요괴왕의 헛소문은 사이를 나쁘게 해요. 요괴왕이 강해지면 동맹을 맺기도 해요.</p>`;
    }
    function townHtml(V) {   // 이장 댁: 군사와 재건
      const R = rf(); if (!R || !R.v[V.id]) return ''; const [s, ru, dd, hp, lo] = stOf(V.id), full = RF.full(V), I = live().find(q => q.v === V.id), n = FO.natOf(V), a = NC[n];
      return `<h4>군사와 재건</h4>` + (I ? `<ul class="rg-list">${raidRow(I)}</ul>` : '') + `<ul class="rg-list">${row(`<b style="flex:none;width:64px;text-align:center;font-size:19px;color:${a}">${F(s)}명</b>`, `마을을 지키는 군사 <small style="color:#9AE6FF;white-space:nowrap">하루 유지비 ${F(Math.round(s * C.SKEEP))} G</small>`, `이장이 마을에서 걷은 세금으로 군사를 먹여요. 군사가 많을수록 유지비가 늘고, 둘레가 위험할수록 더 모아요${bar(s, full * C.SMAX, a)}`)}`
        + (hp ? row(`<b style="flex:none;width:64px;text-align:center;font-size:15px;color:${hp > 0 ? '#FFE45C' : '#FF9F45'}">${hp > 0 ? `+${F(hp)} G` : '못 받음'}</b>`, `왕에게 청한 도움 <small style="color:#9AE6FF;white-space:nowrap">오늘</small>`, hp > 0 ? `세금이 모자라 ${nn(n)}의 ${jo(NT[n][2], '이', '가')} 나라 금고에서 보내 줬어요` : '나라 금고도 비어 군사 일부가 고향으로 돌아갔어요') : '')
        + (ru >= 1 ? row(`<b style="flex:none;width:64px;text-align:center;font-size:19px;color:#FF9F45">${ru}%</b>`, '부서진 집과 밭', `이장이 목수를 불러 고치고 있어요${bar(ru, 70, '#FF9F45')}`) : row('<b style="flex:none;width:64px;text-align:center;font-size:19px;color:#7CF0A0">0%</b>', '부서진 집과 밭', '모두 멀쩡해요')) + (dd >= 1 ? row(`<b style="flex:none;width:64px;text-align:center;font-size:19px;color:#FFB0A0">${dd}%</b>`, '다쳐서 쉬는 사람', '게임 하루(실제 6시간)가 지나면 모두 돌아와요') : '') + (lo >= 1 ? row(`<b style="flex:none;width:64px;text-align:center;font-size:19px;color:#FF9F45">-${F(lo)}명</b>`, '침공으로 줄어든 주민', ru >= 1 ? '집을 다 고치면 새 이웃이 이사 와요' : '날마다 새 이웃이 이사 와서 빈자리를 채우고 있어요') : '') + '</ul>';
    }
    const by = (k, f) => (k === 'r' ? '균열의 요괴' : `${nn(f)} 군사`), FN = {
      ro: q => [q[2] === 'r' ? '가까운 들판에 차원의 균열이 열렸어요' : `${nn(q[3])} 군사가 쳐들어오고 있어요`, `적 ${F(q[4])}`], re: q => [`${jo(by(q[2], q[3]), '을', '를')} ${q[4] ? '막아 냈어요' : '막지 못했어요'}`, `${q[5] ? `집과 밭 ${q[5]}%가 부서짐` : '부서진 곳 없음'}${q[6] ? ` · 주민 ${F(q[6])}명이 줄어듦` : ''}`], rk: q => q[2] > 0 ? ['이장이 군사를 먹일 돈이 모자라 왕에게 도움을 청했어요', `나라 금고에서 ${F(q[2])} G를 보내 줌`] : ['이장이 왕에게 도움을 청했지만 나라 금고도 비어 있었어요', '군사 일부가 고향으로 돌아감'], rb: () => ['부서진 집과 밭을 모두 고쳤어요', '']
    };
    const fight = () => !!(B && B.I && B.map === G.map && !G.room);   // 적이 쳐들어온 마을: 이때만 마을에서도 공격할 수 있음
    return { SG, fight, defs, settle, loot, field, tick, draw, list, hunted, kill, drawMon, html, relHtml, townHtml, FN, alarm, down, warAt, soonAt, live, stOf, dbg: () => ({ P, B, hud, acc }) };
  }
  window.GoRPGRiftUI = { UI, engine };
})();
