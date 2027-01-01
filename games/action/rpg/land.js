/* =========================================================
 * skillcom RPG — 살아가는 세상 11단계: 치안과 도적 · 태어남과 떠남과 이사 · 가뭄과 역병 · 메마르는 채집 자리 (선생님 2026-12-30)
 *  「치안, 도적, 현상금」 「주민의 출생, 사망, 이주」 「자원 고갈과 재해는 너무 심하지 않게 적당한 수준으로」
 *  여섯 가지 결정(12/30): 세상을 떠난 일은 소식 글로만 · 쇠락하면 가게 일부만 닫힘 · 소굴은 다 함께 · 현상금은 마을과 나라 금고에서 · 고장마다 석 달에 가뭄 한 번과 역병 한 번 · 모두가 캔 만큼 줄어듦
 *  mood.js 다음, guildui.js 앞에서 부를 것
 *
 *  소굴  : 민심이 낮거나(45 아래) 둘레 요괴 기세가 높고(48 위) 치안이 낮은 마을의 사냥터에 12시간. 나라마다 많아야 두 곳. 못 잡으면 마을을 털고 달아남
 *  재해  : 시각만 알면 누구나 같은 날이 나옴(dis). 가뭄이면 비가 오지 않고 농사가 약 25% 줄어듦(저수지 한 단계마다 줄어드는 몫이 1/4씩 적어짐)
 *  역병  : 고장 마을의 30%가 앓음 sk 0~100. 한 번에 많아야 주민의 3%가 떠남. 약초를 나누면 가라앉음
 *  이사  : 민심 40 아래 마을에서 두 마을 안의 민심 좋은 같은 나라 마을로
 *  E.ld = { v: { 마을: { sk, sl, b, d, i, o, ot, last, sh 닫힌 가게 0~2, sf 길이 안전한 날까지, nx 다음 소굴까지 } }, b: [소굴], id, my, paid, dig, cure }
 *  ※ CFG 숫자나 셈을 고치면 gogo-work 작업도구/rpg_land_v15_body.sql 도 같이 고칠 것
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, GU = window.GoRPGGuild, FO = window.GoRPGFolk, RF = window.GoRPGRift, LF = window.GoRPGLife, D = window.GoRPGData, VS = D.KOREA.VIL, BY = VL.BY, H = 3600e3, hash = LF.hash;
  const CFG = { LEN: 12, DRYK: 0.18, DAM: 0.25, SICKP: 0.3, DIE: 0.0025, DIEMAX: 0.03, EASE: 3, FAST: 20, FLOOR: 0.1, MOVE: 40, MGAP: 10, MK: 0.00015, MMAX: 0.005, MRIOT: 0.003, MROOM: 1.3, SHUT: [0.7, 0.5], OPEN: 0.05,
    DENP: 0.35, DENN: 2, DENM: 45, DENH: 48, LIFE: 12, REST: 12, SAFE: 3, RISK: 0.06, PV: 0.15, PVX: 400, PN: 0.03, PNX: 300, JOIN: 8, HELP: 20, WIN: 8, LOSE: 4, HERB: 0.8, HMIN: 5, HMAX: 30, HDAY: 3, DIG0: 120, DIG1: 480, DIGX: 600, HALF: 6, EXP: 20, FOND: 10 };
  const HERBS = ['mugwort', 'herbs', 'danggui', 'insam', 'hasuo', 'ginseng'], fresh = () => ({ sk: 0, sl: 0, b: 0, d: 0, i: 0, o: 0, ot: null, last: null, sh: 0, sf: -1, nx: 0 });
  const of0 = E => E.ld || (E.ld = { v: {}, b: [], id: 0, my: {}, paid: {}, dig: {}, cure: [0, 0] }), of = (E, v) => { const L = of0(E); return L.v[v] || (L.v[v] = fresh()); };
  const DS = {}, dis = (z, y, k) => { const q = z + '|' + y; if (!DS[q]) { const d = 40 + Math.floor(hash(y * 6 + z, 960) * 160), p = 20 + Math.floor(hash(y * 6 + z, 961) * 320); DS[q] = { d, p: Math.abs(p - d) < 20 ? d + 40 : p }; } return DS[q][k]; };
  const within = (z, d, k) => { const y = Math.floor(d / 360), n = d - y * 360, s = dis(z, y, k); return n >= s && n < s + CFG.LEN; }, dry = (z, d) => within(z, d, 'd'), dam = s => Math.max(0, 1 - CFG.DAM * (s.re || 0)), farm = (V, s, d) => (dry(LF.ZONE[V.id], d) ? 1 - CFG.DRYK * dam(s) : 1);
  const den = (E, v) => (E.ld ? E.ld.b.find(x => x.ok == null && x.v === v) : null);
  // 민심의 까닭에 더하는 것: [난리, 안전]
  const why = (E, V, s, d) => [-(dry(LF.ZONE[V.id], d) ? 4 * dam(s) : 0) - 8 * of(E, V.id).sk / 60, den(E, V.id) ? -4 : 0], safe = (E, v, d) => !!E.ld && of(E, v).sf > d, risk = (E, v) => (!E.ld ? 0 : safe(E, v, FO.dayNo(Date.now())) ? -1 : den(E, v) ? CFG.RISK : 0);
  const vnews = (s, a) => { s.news.unshift(a); if (s.news.length > 12) s.news.length = 12; }, nnews = (E, i, a) => { const n = E.n[i].news; n.unshift(a); if (n.length > 10) n.length = 10; }, CAMP = {}; Object.keys(RF.CAMP).forEach(v => { CAMP[v] = [...new Set(RF.CAMP[v])].sort(); });
  const share = (r, n) => Math.floor(r.pot * Math.min(n, r.need) / Math.max(r.need, r.hunt));
  function close(E, W, r, t) {   // 소굴이 끝남
    if (r.ok != null) return; const L = of0(E), s = W.vil(r.v), x = of(E, r.v), o = window.GoRPGMood.of(E, r.v), dd = FO.dayNo(t), R = E.rf && E.rf.v[r.v]; if (r.hunt < r.need) r.own = Math.min(r.need - r.hunt, Math.floor(R ? R.s : 0)); r.ok = r.hunt + r.own >= r.need; r.till = Math.min(r.till, t); x.nx = dd + CFG.REST;
    if (r.ok) { const n = L.my[r.id] || 0, pay = n >= CFG.JOIN ? share(r, n) : 0; s.gold += r.pot - pay; s.hurt = Math.max(0, (s.hurt || 0) - 1); o.m = Math.min(100, o.m + CFG.WIN); x.sf = dd + CFG.SAFE; vnews(s, [t, 'zw', r.hn, pay]); nnews(E, r.n, [t, 'zw', r.v, r.hn]); }
    else { const g = Math.round(s.gold * 0.08); s.gold += r.pot - g; s.food *= 0.97; s.hurt = (s.hurt || 0) + 1; o.m = Math.max(0, o.m - CFG.LOSE); vnews(s, [t, 'zl', g]); nnews(E, r.n, [t, 'zl', r.v]); }
    if (E.stat) { const k = r.ok ? '소굴막음' : '소굴당함'; E.stat[k] = (E.stat[k] || 0) + 1; }
  }
  function tick(E, W, t) { if (!E.ld) return; E.ld.b.forEach(r => { if (r.ok == null && (r.till <= t || r.hunt >= r.need)) close(E, W, r, t); }); E.ld.b = E.ld.b.filter(r => r.ok == null || r.till > t - 48 * H); }
  /* ---------- 게임 하루에 한 번 (folk.js 의 step 이 부름, 민심 다음) ---------- */
  function day(E, W, t, dd) {
    if (!E.n || !E.hot) return; const L = of0(E), vil = W.vil, yy = Math.floor(dd / 360), n0 = dd - yy * 360, MD = window.GoRPGMood;
    for (let k = 0; k < LF.ZN.length; k++) {
      const s = dis(k, yy, 'd'), c = Math.floor(k / 2); if (n0 === s) nnews(E, c, [t, 'zD', k]); else if (n0 === s + CFG.LEN) nnews(E, c, [t, 'zE', k]);
      if (n0 === dis(k, yy, 'p')) { const A = VS.filter((V, i) => LF.ZONE[V.id] === k && hash(i + 303 * yy, 970) < CFG.SICKP); A.forEach(V => { const x = of(E, V.id); x.sk = 50 + 35 * hash(VL.VN[V.id] + 303 * yy, 971); x.sl = 0; vnews(vil(V.id), [t, 'zp']); }); nnews(E, c, [t, 'zP', k, A.length]); }
    }
    VS.forEach(V => { const x = of(E, V.id), s = vil(V.id); if (x.sk <= 0) return; const q = Math.min(s.pop * CFG.DIE * x.sk / 60, Math.max(0, s.pop * CFG.DIEMAX - x.sl), Math.max(0, s.pop - FO.BASE[V.id] * CFG.FLOOR)); s.pop -= q; x.sl += q; x.d += q; x.sk = Math.max(0, x.sk - (within(LF.ZONE[V.id], dd, 'p') ? CFG.EASE : CFG.FAST)); if (!x.sk) vnews(s, [t, 'zq', 0]); });
    VS.forEach(V => { const x = of(E, V.id), s = vil(V.id), q = s.pop / (FO.BASE[V.id] * FO.CFG.ROOM), dr = 0.001 + FO.CFG.GROW * q, nr = FO.CFG.GROW * (1 - q) * (s.hun >= 1 ? 0 : FO.days(s) > 20 ? 1 : 0.3); x.b += s.pop * Math.max(0, dr + nr); x.d += s.pop * dr; });
    const P0 = VS.map(V => vil(V.id).pop);   // 이사 가기 전의 사람 수로 셈함 (서버와 같게)
    VS.forEach((V, vi) => {   // 이사
      const o = MD.of(E, V.id), s = vil(V.id), p0 = P0[vi], n = FO.natOf(V); if (o.m >= CFG.MOVE && o.til == null) return;
      const T = VL.near(V.id).filter(([u, h]) => { const p = MD.of(E, u), z = vil(u); return h <= 2 && FO.natOf(BY[u]) === n && z.hun < 1 && p.til == null && p.m >= o.m + CFG.MGAP && z.pop < FO.BASE[u] * CFG.MROOM; }).sort((a, b) => MD.of(E, b[0]).m - MD.of(E, a[0]).m || VL.VN[a[0]] - VL.VN[b[0]])[0]; if (!T) return;
      const q = Math.min(p0 * (Math.min(CFG.MMAX, CFG.MK * Math.max(0, CFG.MOVE - o.m)) + (o.til != null ? CFG.MRIOT : 0)), Math.max(0, p0 - FO.BASE[V.id] * CFG.FLOOR)); if (q <= 0) return; s.pop -= q; vil(T[0]).pop += q; const x = of(E, V.id); x.o += q; x.ot = T[0]; of(E, T[0]).i += q;
    });
    VS.forEach((V, i) => { if ((dd + i) % 30) return; const x = of(E, V.id), R = Math.round; if (x.b + x.d >= 1) vnews(vil(V.id), [t, 'zb', R(x.b), R(x.d), R(x.i), R(x.o), x.ot]); x.last = [R(x.b), R(x.d), R(x.i), R(x.o), x.ot]; x.b = x.d = x.i = x.o = 0; x.ot = null; });
    VS.forEach(V => { const x = of(E, V.id), p = vil(V.id).pop / FO.BASE[V.id], [a, b] = CFG.SHUT, c = p < b || (x.sh === 2 && p < b + CFG.OPEN) ? 2 : p < a || (x.sh >= 1 && p < a + CFG.OPEN) ? 1 : 0; if (c !== x.sh) { vnews(vil(V.id), [t, 'zs', c, x.sh]); x.sh = c; } });
    for (let k = 0; k < FO.NAT.length; k++) {   // 도적 소굴
      if (hash(dd, 980 + k) >= CFG.DENP || L.b.filter(r => r.n === k && r.ok == null).length >= CFG.DENN) continue; const sc = V => { const h = GU.around(E.hot, V.id), s = vil(V.id); return Math.max(0, CFG.DENM - MD.of(E, V.id).m) / 10 + Math.max(0, h - 45) / 10 + 0.3 * Math.min(5, s.hurt || 0) - 0.7 * s.g + 3 * hash(dd + 5000 + VL.VN[V.id], 985); };
      const V = VS.filter(U => FO.natOf(U) === k && CAMP[U.id] && of(E, U.id).nx <= dd && !den(E, U.id) && (MD.of(E, U.id).m < CFG.DENM || GU.around(E.hot, U.id) >= CFG.DENH)).map(U => [sc(U), U]).sort((a, b) => b[0] - a[0] || VL.VN[a[1].id] - VL.VN[b[1].id]).map(x => x[1])[0]; if (!V) continue;
      const i = VL.VN[V.id], C = CAMP[V.id], st = C[Math.floor(hash(dd + 5000 + i, 986) * C.length)], s = vil(V.id), K = E.n[k], a = Math.floor(Math.min(CFG.PVX, Math.max(0, s.gold) * CFG.PV)), b = Math.floor(Math.min(CFG.PNX, Math.max(0, K.gold - 500) * CFG.PN)), need = Math.round((40 + 40 * hash(dd + 5000 + i, 987)) * Math.pow(RF.size(V), 0.8));
      s.gold -= a; K.gold -= b; if (K.sp) K.sp[0] += b; L.b.unshift({ id: ++L.id, v: V.id, n: k, st, need, hunt: 0, own: 0, pot: a + b, at: t, till: t + CFG.LIFE * H, ok: null, hn: 0, top: '' }); vnews(s, [t, 'zo', st, need, a + b]); nnews(E, k, [t, 'zo', V.id, st, a + b]); if (E.stat) E.stat.소굴 = (E.stat.소굴 || 0) + 1;
    }
  }
  /* ---------- 이 기기의 세상 ---------- */
  const digq = a => (a ? a[0] * Math.pow(0.5, Math.max(0, Date.now() - a[1]) / (CFG.HALF * H)) : 0), today = () => FO.dayNo(Date.now()), merit = (E, n) => { E.merit = E.merit || {}; return (E.merit[n] = (E.merit[n] || 0) + 1); }, hero = (E, k, v, n, q) => { (E.hero = E.hero || []).unshift([Date.now(), '나', k, v, n, q]); E.hero.length = Math.min(40, E.hero.length); };
  const loc = {
    vill(E, v) { const x = of(E, v), R = Math.round; return { sk: R(x.sk), b: R(x.b), d: R(x.d), i: R(x.i), o: R(x.o), ot: x.ot, last: x.last, sh: x.sh, sf: x.sf }; },
    dig(E) { const o = {}, G = of0(E).dig; Object.keys(G).forEach(s => { const q = Math.round(digq(G[s])); if (q >= 30) o[s] = q; else if (q < 1) delete G[s]; }); return o; },
    get(E) { if (!E.n) return null; const L = of0(E), sk = {}, sh = {}; VS.forEach(V => { const x = of(E, V.id); if (x.sk > 0) sk[V.id] = Math.round(x.sk); if (x.sh) sh[V.id] = x.sh; }); return { b: L.b.slice(0, 30).map(r => Object.assign({}, r)), my: Object.assign({}, L.my), due: L.b.filter(r => r.ok && (L.my[r.id] || 0) >= CFG.JOIN && !L.paid[r.id]).map(r => r.id), sk, sh, c: L.cure[0] === today() ? L.cure[1] : 0, dig: loc.dig(E) }; },
    hit(id, n) { const W = VL.local(), E = W.E, L = of0(E), r = L.b.find(x => x.id === id); if (!r || r.ok != null || r.till <= Date.now()) return { no: 'end' }; const was = L.my[id] || 0, a = Math.max(0, Math.min(n, 30, 200 - was, r.need - r.hunt)), cur = L.my[id] = was + a, out = { id, n: cur, nat: r.n }; if (a) { r.hunt += a; r.hn = 1; r.top = '나'; if (was < CFG.HELP && cur >= CFG.HELP) { out.merit = merit(E, r.n); hero(E, 'B', r.v, r.n, cur); } } if (r.hunt >= r.need) close(E, W, r, Date.now()); out.got = r.hunt; out.ok = r.ok; W.save(); return out; },
    pay(id) { const W = VL.local(), L = of0(W.E), r = L.b.find(x => x.id === id), n = L.my[id] || 0; if (!r || !r.ok) return { no: 'yet' }; if (n < CFG.JOIN || L.paid[id]) return { no: 'none' }; L.paid[id] = 1; W.save(); return { id, v: r.v, st: r.st, n, g: share(r, n) }; },
    heal(v, n) { const W = VL.local(), E = W.E, L = of0(E), x = of(E, v), c = L.cure[0] === today() ? L.cure[1] : 0, nat = FO.natOf(BY[v]); if (n < CFG.HMIN) return { no: 'item' }; if (c >= CFG.HDAY) return { no: 'day' }; if (x.sk <= 0) return { no: 'well' }; x.sk = Math.max(0, x.sk - n * CFG.HERB / Math.pow(RF.size(BY[v]), 0.8)); if (x.sk < 1) x.sk = 0; const o = window.GoRPGMood.of(E, v); o.m = Math.min(100, o.m + 3); L.cure = [today(), c + 1]; hero(E, 'M', v, nat, n); vnews(W.vil(v), [Date.now(), 'zh', n]); if (!x.sk) vnews(W.vil(v), [Date.now(), 'zq', 1]); const out = { sk: Math.round(x.sk), c: c + 1, nat, merit: c ? null : merit(E, nat) }; W.save(); return out; },
    digAdd(p) { const W = VL.local(), L = of0(W.E); Object.keys(p).forEach(s => { L.dig[s] = [Math.min(CFG.DIGX, digq(L.dig[s]) + p[s]), Date.now()]; }); W.save(); return loc.dig(W.E); }
  };

  /* ---------- 채집 자리가 메마른 정도 0~1 (gather.js 가 씀). 서버에서 받은 양 + 아직 알리지 않은 내 양 ---------- */
  const SPOTS = new Set(RF.SPOT.map(s => s[0])); let WD = () => ({}), pend = {}, pn = 0;
  const thin = id => { const g = (WD().ld || {}).dig; return !g || !SPOTS.has(id) ? 0 : Math.min(1, Math.max(0, (g[id] || 0) + (pend[id] || 0) - CFG.DIG0) / CFG.DIG1); }, digged = id => { if (WD().ld && SPOTS.has(id)) { pend[id] = (pend[id] || 0) + 1; pn++; } };
  /* ---------- 화면. U = guildui.js 가 넘겨주는 것 { W, call, load, okField, row, bar, left, vName, jo, ro, F, fond } ---------- */
  const SHOP = ['', '장비 상인', '장비 상인과 대장간'], BANDIT = [[['npc_vil4', '산적'], ['jo_militia', '산적']], [['wae_ronin', '노부시'], ['jp_oni', '노부시']], [['npc_cn2', '녹림 도적'], ['npc_cn4', '녹림 도적']], [['npc_cn2', '마적'], ['npc_cn4', '마적']]], ZN = LF.ZN;
  function engine(X, U) {
    const { G } = X, S = () => X.S(), { row, bar, left, vName, jo, ro, F } = U, ld = () => U.W().ld || null, live = () => ((ld() || {}).b || []).filter(r => r.ok == null && r.till > Date.now()), my = id => ((ld() || {}).my || {})[id] || 0, denOf = v => live().find(r => r.v === v), sick = v => ((ld() || {}).sk || {})[v] || 0, shut = V => ((ld() || {}).sh || {})[V.id] || 0; WD = U.W;
    let P = null, acc = { id: 0, n: 0, t: 0 }, busy = false, dt0 = 0, said = ''; const paid = new Set();
    const big = (t, c, z) => `<b style="flex:none;width:76px;text-align:center;font-size:${z || 17}px;color:${c}">${t}</b>`, stage = id => (BY[id] || {}).name || '사냥터', rest = r => Math.max(0, r.need - r.hunt);
    /* ---- 소굴이 있는 사냥터 ---- */
    function field(M) {
      const r = live().find(x => x.st === M.id); if (!r || !U.okField() || P && P.map === G.map) return; const p = X.roadSpot(280, 640) || X.roadSpot(140, 900); if (!p) return;
      P = { r, map: G.map, x: p.x, y: p.y, t: 0, sp: 0.8, end: 0, big: 0 }; const tc = window.GoRPGTeach.den(S(), r.n), tx = [150, -150, 0].find(a => !X.solid(G.map, p.x + a, p.y + (a ? 20 : 60))); if (tc && tx != null) G.npcs.push({ key: 'sjt', def: tc, x: p.x + tx, y: p.y + (tx ? 24 : 64), face: -1, ph: 1, smith: true }); G.title = { t: 0, text: '도적 소굴', sub: `${jo(vName(r.v), '을', '를')} 괴롭히는 도적이 숨어 있어요 · 현상금 ${F(r.pot)} G` }; X.say(`도적 ${F(rest(r))}명이 남았어요. ${CFG.JOIN}명 넘게 물리치면 현상금을 몫만큼 받아요`, 5);
    }
    function mob(M, p, boss, i) {
      const [img, nm] = BANDIT[P.r.n][i % 2], m = X.mk(Object.assign({}, M.mon, { name: boss ? `${nm} 두목` : nm, kind: 'aggro' }), M.rec); Object.assign(m, { rd: 'ev', evk: 'den', bd: P.r.id, nd: { def: { name: boss ? `${nm} 두목` : nm, img, h: boss ? 82 : 66, color: '#FF9A8A' }, ph: Math.random() * 6 }, x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, el: null, spr: Object.assign({}, m.spr, { w: boss ? 62 : 52, h: boss ? 80 : 64, wait: false }) }); if (M.rec <= 10) m.kind = 'calm';
      m.max = m.hp = Math.round(m.hp * (boss ? 6 : 1.2)); if (boss) { m.exp *= 5; m.gold *= 5; m.atk = Math.round(m.atk * 1.3); m.r = 20; } G.mons.push(m);
    }
    function fieldTick(dt) {
      if (!P) return; if (P.map !== G.map) { P = null; send(); return; } if (G.room) return; P.t += dt; const r = P.r = ((ld() || {}).b || []).find(x => x.id === P.r.id) || P.r, mine = G.mons.filter(m => m.bd === r.id && !m.dead);
      if (P.end || r.ok != null || r.till <= Date.now()) { if (!P.end) { P.end = 0.01; send(); mine.forEach(m => { m.dead = true; m.noRespawn = true; X.Fx.burst(m.x, m.y - 28, 10, X.Fx.pal('earth')); }); if (!r.ok) X.say('도적들이 소굴을 버리고 달아났어요', 4); } if ((P.end += dt) > 2) P = null; return; }
      if (G.dead || X.sync() || (P.sp -= dt) > 0) return; P.sp = 4; const lack = Math.min(8, rest(r) - (acc.id === r.id ? acc.n : 0)) - mine.length; for (let i = 0; i < Math.min(mine.length < 3 ? 4 : 2, lack); i++) { let q = null; for (let k = 0; k < 8 && !q; k++) { const a = Math.random() * 6.28, d = 40 + Math.random() * 80, x = P.x + Math.cos(a) * d, y = P.y + 14 + Math.sin(a) * d * 0.5; if (!X.solid(P.map, x, y - 4)) q = { x, y }; } if (q) { const b = !P.big && P.t > 8; if (b) P.big = 1; mob(P.map.M, q, b, i); } }
    }
    function hunted(m) { if (!m.bd) return false; if (acc.id !== m.bd) { send(); acc = { id: m.bd, n: 0, t: 0 }; } acc.n++; const r = P && P.r.id === m.bd ? P.r : null; if (acc.n >= 8 || r && acc.n >= rest(r)) send(); return true; }
    function send() {
      const a = acc; if (!a.n) return; acc = { id: a.id, n: 0, t: 0 };
      U.call('rpg_bandit_hit', { p_id: a.id, p_n: a.n }, () => loc.hit(a.id, a.n)).then(r => {
        const L = ld(), b = L && L.b.find(x => x.id === a.id); if (!r || !b) return; if (r.no) { U.load(true); return; } b.hunt = Math.max(b.hunt, r.got); b.hn = Math.max(1, b.hn || 0); (L.my = L.my || {})[b.id] = r.n; const w = U.W();
        if (r.merit) { (w.merit = w.merit || {})[r.nat] = r.merit; X.say(`${FO.NAT[r.nat][1]}에 공로를 세웠어요 · 이름이 명예 비석에 새겨졌어요`, 4.5); }
        if (r.ok && b.ok == null) { b.ok = true; b.till = Date.now(); delete L.b.dn; G.title = { t: 0, text: '도적 소굴을 소탕했어요', sub: `${vName(b.v)} 가는 길이 게임 날짜로 사흘 동안 안전해요` }; if (r.n >= CFG.JOIN) pay(b.id); }
      }).catch(() => {});
    }
    function pay(id) {   // 현상금: 물리친 몫만큼. 한 번만
      if (paid.has(id)) return; paid.add(id); U.call('rpg_bandit_pay', { p_id: id }, () => loc.pay(id)).then(r => {
        const L = ld(); if (L && L.due) L.due = L.due.filter(x => x !== id); if (!r || r.no) return; const M = BY[r.st], e = Math.round(X.mk(Object.assign({}, M.mon), M.rec).exp * CFG.EXP * Math.min(1, r.n / CFG.HELP)); S().gold += r.g; if (X.exp) X.exp(e); U.fond(r.v, CFG.FOND); X.dirty(); X.float(G.px, G.py - 80, `+${F(r.g)} G`, '#FFE45C', true); X.Fx.levelUp(G.px, G.py); X.say(`${vName(r.v)}에서 현상금 ${F(r.g)} G를 받았어요 · 경험치 ${F(e)} · 마을 친분 +${CFG.FOND}`, 5);
      }).catch(() => { paid.delete(id); });
    }
    function flush() { if (!pn) return; const p = pend; pend = {}; pn = 0; U.call('rpg_dig_add', { p }, () => loc.digAdd(p)).then(r => { const L = ld(); if (r && L) L.dig = r; }).catch(() => {}); }
    function enter(M) { if (M.kind !== 'field' && acc.n) send(); (((ld() || {}).due) || []).forEach(pay); field(M); }
    function town(M) {   // 마을에 들어왔을 때 (사람들이 자리를 잡은 뒤)
      const n = shut(M), r = denOf(M.id), k = sick(M.id); if (n) G.npcs = G.npcs.filter(q => !(q.key === 'gear' || n > 1 && q.key === 'forge')); const t = k ? `이 마을에 역병이 돌고 있어요. 이장 댁에서 약초를 나눌 수 있어요` : r ? `「${stage(r.st)}」에 도적 소굴이 있어요 · 현상금 ${F(r.pot)} G` : n ? `주민이 많이 떠나 ${jo(SHOP[n], '이', '가')} 문을 닫았어요` : ''; const q = M.id + t; if (t && said !== q) { said = q; const map = G.map; setTimeout(() => { if (G.map === map && !G.dead && !X.pane()) X.say(t, 5); }, 6400); }   // 장날 알림(alive.js) 다음에
    }
    const closed = (V, k) => { const n = V && V.kind === 'village' ? shut(V) : 0; return k === 'gear' && n >= 1 || k === 'forge' && n >= 2 ? `주민이 많이 떠나 ${k === 'gear' ? '장비 상인이' : '대장간이'} 문을 닫았어요. 이웃 마을을 이용해 주세요` : ''; };
    function tick(dt) { fieldTick(dt); if (acc.n && (acc.t += dt) > 6) send(); if ((dt0 += dt) > 60) { dt0 = 0; flush(); } }
    function list(L) {
      if (!P || P.map !== G.map || G.room) return; const p = P, k = p.end ? Math.max(0, 1 - p.end / 2) : Math.min(1, p.t / 0.8); [[-66, -4], [70, 6]].forEach(([dx, dy], i) => L.push({ y: p.y + dy, drp: c => { const im = X.img('rs_tent'); if (!im) return; const w = 122, h = w * im.naturalHeight / im.naturalWidth; c.save(); c.globalAlpha = k; c.drawImage(im, p.x + dx - w / 2, p.y + dy - h + 6, w, h); if (i) { c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; const t = `도적 소굴 · 남은 도적 ${F(rest(p.r))}명`; c.strokeText(t, p.x, p.y - h - 4); c.fillStyle = '#FFB36B'; c.fillText(t, p.x, p.y - h - 4); } c.restore(); } }));
    }
    /* ---- 이장 댁 ---- */
    const herbs = () => HERBS.filter(k => X.count('m_' + k) >= CFG.HMIN), denRow = r => { const n = my(r.id), on = r.ok == null; return row(big(on ? '소굴' : r.ok ? '소탕' : '놓침', on ? '#FF9A8A' : r.ok ? '#7CF0A0' : '#FFB36B'), `${vName(r.v)} 둘레 「${stage(r.st)}」 <small style="color:#9AE6FF;white-space:nowrap">권장 Lv.${(BY[r.st] || {}).rec || 1}</small>`, on ? `물리친 도적 ${F(r.hunt)}/${F(r.need)}명 · 현상금 <b style="color:#FFD23F">${F(r.pot)} G</b> · ${left(r.till)} 남음${bar(r.hunt, r.need, '#FF9F45')}${n ? `<span style="display:block;margin-top:4px;color:#7CF0A0">내가 물리친 도적 ${n}명 · 몫 약 ${F(share(r, n))} G</span>` : ''}` : r.ok ? `${r.hn ? `모험가 ${r.hn}명이 ${r.hn > 1 ? '함께 ' : ''}소탕했어요${r.top ? ` · 으뜸 ${String(r.top).replace(/[<>&"]/g, '')}` : ''}` : '관군이 소탕했어요'}` : '도적이 마을을 털고 달아났어요'); };
    function townHtml(V, st) {
      const x = st && st.ld; if (!x || !st.s.pop) return ''; const r = denOf(V.id), z = LF.ZONE[V.id], isDry = dry(z, today()), M = ([b, d, i, o, ot]) => `태어난 아기 <b style="color:#7CF0A0">${F(b)}명</b> · 세상을 떠난 이 <b style="color:#C8D8FF">${F(d)}명</b> · 이사 온 사람 <b style="color:#7CF0A0">${F(i)}명</b> · 이사 간 사람 <b style="color:#FFB36B">${F(o)}명</b>${o >= 1 && ot ? ` (${ro(vName(ot))} 많이 갔어요)` : ''}`;
      let h = ''; if (r || x.sf > today()) h += `<h4>치안</h4><ul class="rg-list">${r ? denRow(r) : row(big('안전', '#7CF0A0'), '도적을 소탕해 길이 안전해요', '보부상이 도적을 거의 만나지 않아요')}</ul>`;
      if (x.sk > 0) { const L = herbs(), end = ((ld() || {}).c || 0) >= CFG.HDAY, sz = Math.pow(RF.size(V), 0.8); h += `<h4 style="color:#FFB36B">역병</h4><p class="sub">약초를 나누면 앓는 사람이 줄어요. 게임 하루에 ${CFG.HDAY}번까지예요(오늘 ${(ld() || {}).c || 0}번). 첫 번째는 나라의 공로가 돼요.</p><ul class="rg-list">${row(big(x.sk, '#FF9F45', 20), '앓는 정도', `0이 되면 역병이 물러가요${bar(x.sk, 100, '#FF9F45')}`)}${L.length ? L.map(k => { const n = Math.min(CFG.HMAX, X.count('m_' + k)); return row(X.icon('m_' + k), `${D.ITEMS['m_' + k].name} ${n}개`, `앓는 정도 −${Math.round(n * CFG.HERB / sz)}`, `<button type="button" class="rg-mini" data-heal="${k}" ${end || busy ? 'disabled' : ''}>나누기</button>`); }).join('') : row(big('약초', '#9AE6FF'), '나눌 약초가 없어요', `${HERBS.map(k => D.ITEMS['m_' + k].name).join(', ')} 가운데 하나를 ${CFG.HMIN}개 넘게 가져와 주세요`)}</ul>`; }
      if (isDry) h += `<h4 style="color:#FFB36B">가뭄</h4><ul class="rg-list">${row(big('가뭄', '#FFB36B'), `${ZN[z]}에 비가 오지 않아요`, `농사가 평소보다 약 ${Math.round((CFG.DRYK * dam(st.s) + 0.07) * 100)}% 줄어요${st.s.re ? ` · 저수지 ${st.s.re}단계가 가뭄을 덜어 줘요` : ' · 저수지가 있으면 덜 줄어요'}`)}</ul>`;
      return h + `<h4>오고 가는 사람들</h4><ul class="rg-list">${x.sh ? row(big('쇠락', '#FF9F45'), `${jo(SHOP[x.sh], '이', '가')} 문을 닫았어요`, `주민이 처음의 ${Math.round((CFG.SHUT[x.sh - 1] + CFG.OPEN) * 100)}%까지 모이면 다시 열어요. 민심이 좋아지면 사람들이 돌아와요`) : ''}${row(big('이번 달', '#FFD23F'), M([x.b, x.d, x.i, x.o, x.ot]), '게임 날짜로 한 달마다 새로 세요')}${x.last ? row(big('지난달', '#9AE6FF'), M(x.last), '') : ''}</ul>`;
    }
    /* ---- 세상 소식: 치안과 재해 ---- */
    function html(nat) {
      const L = ld(); if (!L) return ''; const A = live().sort((a, b) => (b.n === nat) - (a.n === nat) || a.till - b.till), B = L.b.filter(r => r.ok != null).slice(0, 5), d = today(), SK = Object.keys(L.sk || {}).sort((a, b) => (FO.natOf(BY[b]) === nat) - (FO.natOf(BY[a]) === nat) || L.sk[b] - L.sk[a]), SH = Object.keys(L.sh || {}), DR = ZN.map((_, z) => z).filter(z => dry(z, d)), left0 = (z, k) => dis(z, Math.floor(d / 360), k) + CFG.LEN - d % 360, DG = Object.keys(L.dig || {}).filter(s => thin(s) > 0.05).sort((a, b) => thin(b) - thin(a)).slice(0, 6);
      return `<p class="sub">민심이 낮거나 요괴 기세가 높은 마을 둘레에 <b>도적 소굴</b>이 생겨요. 모두가 물리친 수를 합쳐 다 물리치면 끝나고, ${CFG.JOIN}명 넘게 물리친 사람은 마을과 나라가 건 <b>현상금</b>을 몫만큼 받아요. ${CFG.HELP}명을 물리치면 나라의 공로도 세워요. 때를 놓치면 도적이 마을을 털어요.</p>`
        + `<h4>지금 있는 도적 소굴</h4><ul class="rg-list">${A.length ? A.map(denRow).join('') : '<li class="rg-row">지금은 도적 소굴이 없어요</li>'}</ul>${B.length ? `<h4>지난 소굴</h4><ul class="rg-list">${B.map(denRow).join('')}</ul>` : ''}`
        + `<h4>재해</h4><ul class="rg-list">${DR.map(z => row(big('가뭄', '#FFB36B'), ZN[z], `게임 날짜로 ${left0(z, 'd')}일 뒤에 비가 와요 · 농사가 줄고 먹을거리와 약재가 비싸요`)).join('')}${SK.slice(0, 8).map(v => row(big('역병', '#FF9F45'), `${vName(v)} <small style="color:#FFB36B;white-space:nowrap">앓는 정도 ${L.sk[v]}</small>`, '이장 댁에서 약초를 나누면 가라앉아요')).join('')}${SK.length > 8 ? `<li class="rg-row">역병이 도는 마을이 ${SK.length - 8}곳 더 있어요</li>` : ''}${DR.length + SK.length ? '' : '<li class="rg-row">지금은 가뭄도 역병도 없어요</li>'}</ul>`
        + (SH.length ? `<h4>쇠락한 마을</h4><ul class="rg-list">${SH.slice(0, 6).map(v => row(big('쇠락', '#FF9F45'), vName(v), `${jo(SHOP[L.sh[v]], '이', '가')} 문을 닫았어요`)).join('')}</ul>` : '')
        + (DG.length ? `<h4>채집 자리가 메마른 사냥터</h4><ul class="rg-list">${DG.map(s => row(big(`${Math.round(60 * (1 + thin(s)))}초`, '#FFB36B'), stage(s), '많이 캐서 다시 생기는 데 오래 걸려요. 하루쯤 쉬면 되살아나요')).join('')}</ul>` : '');
    }
    /* ---- 마을에 서 있는 사람 ---- */
    function defs(V) {
      const o = [], r = denOf(V.id), n = FO.natOf(V); if (!ld()) return o; if (r) o.push({ name: '현상금 방', img: 'dr_sign', h: 72, color: '#FFB36B', still: true, lines: [`도적을 잡아라! 현상금 ${F(r.pot)} G`, `「${stage(r.st)}」에 도적 ${F(rest(r))}명이 숨어 있음`], nearSay: `도적을 잡아라! 현상금 ${F(r.pot)} G` });
      if (sick(V.id)) o.push({ name: '약을 달이는 의원', img: 'jo_doctor', h: 66, color: '#7CF0A0', lines: ['역병이 돌아 약초가 모자라오.', '이장 댁에 약초를 나누어 주시면 큰 도움이 되오.', '물은 꼭 끓여 드시고, 앓는 이는 푹 쉬어야 하오.'] }, { name: '몸이 아픈 백성', img: ['npc_vil1', 'npc_jp3', 'npc_cn3', 'npc_ju3'][n], h: 64, color: '#FFB36B', lines: ['기운이 하나도 없구려.', '약초 한 줌이면 나을 텐데.'] }); return o;
    }
    const NO = { day: '오늘은 이미 세 번 나누었어요. 게임 하루가 지나면 또 나눌 수 있어요', well: '이 마을의 역병은 이제 물러갔어요', item: `약초는 ${CFG.HMIN}개부터 나눌 수 있어요` };
    async function heal(k) {
      const V = G.map && G.map.M, n = Math.min(CFG.HMAX, X.count('m_' + k)); if (busy || !V || V.kind !== 'village' || !HERBS.includes(k) || n < CFG.HMIN) return; busy = true; let r = null; try { r = await U.call('rpg_heal', { p_v: V.id, p_n: n }, () => loc.heal(V.id, n)); } catch (e) { X.say((e && e.message) || '약초를 나누지 못했어요', 3); }
      busy = false; if (!r) { X.redraw(['chief']); return; } if (r.no) { X.say(NO[r.no] || NO.item, 3.5); U.load(true).then(() => X.redraw(['chief'])); return; } X.take('m_' + k, n); const L = ld() || {}, st = window.GoRPGMarket.state(V), w = U.W(); L.c = r.c; if (L.sk) { if (r.sk) L.sk[V.id] = r.sk; else delete L.sk[V.id]; } if (st && st.ld) st.ld.sk = r.sk; if (r.merit) (w.merit = w.merit || {})[r.nat] = r.merit; U.fond(V.id, 3); X.dirty(); X.Fx.levelUp(G.px, G.py);
      G.title = { t: 0, text: r.sk ? `${V.name}에 약초를 나누었어요` : `${V.name}의 역병이 물러갔어요`, sub: r.merit ? `${FO.NAT[r.nat][1]}에 세운 공로 ${r.merit}번 · 이름이 명예 비석에 새겨졌어요` : '이름이 명예 비석에 새겨졌어요' }; X.say(`${D.ITEMS['m_' + k].name} ${n}개를 나누었어요 · 마을 친분 +3`, 4); if (!r.sk) G.npcs = G.npcs.filter(q => !q.def || !['약을 달이는 의원', '몸이 아픈 백성'].includes(q.def.name)); X.redraw(['chief']);
    }
    const FN = {
      zo: q => ['둘레에 도적 소굴이 생겼어요', `「${stage(q[2])}」 · 도적 ${F(q[3])}명 · 현상금 ${F(q[4])} G`], zw: q => ['도적 소굴을 소탕했어요', q[2] ? `모험가 ${q[2]}명에게 현상금 ${F(q[3])} G를 주었어요` : '관군이 물리쳤어요'], zl: q => ['도적이 마을을 털고 달아났어요', `금고에서 ${F(q[2])} G를 빼앗김`],
      zp: () => ['역병이 돌기 시작했어요', '약초를 나누면 가라앉아요'], zq: q => ['역병이 물러갔어요', q[2] ? '모험가가 나눈 약초 덕분이에요' : ''], zh: q => [`모험가가 약초 ${F(q[2])}개를 나누어 주었어요`, '앓던 사람들이 기운을 차렸어요'],
      zb: q => [`지난달에 아기 ${F(q[2])}명이 태어나고 ${F(q[3])}명이 세상을 떠났어요`, `이사 온 사람 ${F(q[4])}명 · 이사 간 사람 ${F(q[5])}명${q[5] && q[6] ? ` (${ro(vName(q[6]))} 많이 갔어요)` : ''}`], zs: q => (q[2] > q[3] ? [`주민이 많이 떠나 ${q[2] === 1 ? '장비 상인이' : '대장간이'} 문을 닫았어요`, '잡화점과 약방은 그대로 있어요'] : ['사람들이 돌아와 닫힌 가게가 다시 문을 열었어요', ''])
    };
    const NN = { zo: q => `${vName(q[2])} 둘레에 도적 소굴이 생겨 현상금 ${F(q[4])} G를 걸었어요`, zw: q => `${vName(q[2])}의 도적 소굴을 소탕했어요`, zl: q => `도적이 ${jo(vName(q[2]), '을', '를')} 털고 달아났어요`, zD: q => `${ZN[q[2]]}에 가뭄이 들었어요`, zE: q => `${ZN[q[2]]}의 가뭄이 끝났어요`, zP: q => `${ZN[q[2]]}의 마을 ${q[3]}곳에 역병이 돌아요` };
    return { enter, town, tick, list, hunted, closed, townHtml, html, defs, FN, NN, click: d => { if (d.heal) { heal(d.heal); return true; } return false; } };
  }
  window.GoRPGLand = { CFG, HERBS, dis, dry, farm, why, safe, risk, of, day, tick, loc, thin, digged, engine };
})();
