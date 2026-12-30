/* =========================================================
 * skillcom RPG — 스스로 살아가는 마을 1단계: 일꾼 · 보부상 · 이장 (선생님 2026-12-27)
 *  「직업을 가진 NPC 가 잡화점에 물품을 공급」 「모자라면 보부상이 다른 마을에서 구해 와 판매」 「이장은 이윤에서 세금을 걷어 마을 강화와 치안에」 「보부상을 너무 많이 공격하면 마을 출입 금지」
 *  region.js 다음, market.js 앞에서 부를 것 · 화면은 game.js (잡화점·약방·장비 상인·대장간·이장 댁·사냥터의 보부상)
 *
 *  일꾼  : 채집물마다 풍년과 흉년이 천천히 돌아옴(wave). 시각만 알면 셈할 수 있어 서버에 적지 않음
 *  보부상: 마을마다 한 명. 가장 모자란 물건을 HOP 마을 안에서 구해 와 팖. 이윤의 TAX 는 이장에게
 *  이장  : 하루 한 번 장터 세금을 걷고, 시설(일터·시장·치안·대장간) 하나를 골라 올림. 돌볼 돈이 없으면 시설이 낡음
 *  세상은 서버의 rpg_world_tick() 이 10분마다 굴림. 서버를 못 쓰면(체험 모드·SQL 전) 여기 engine 이 이 기기 안에서 똑같이 굴림
 *  ※ CFG 숫자를 고치면 gogo-work 작업도구/rpg_village_v1.sql 도 같이 고칠 것 (두 곳이 같은 셈법)
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, MAT = window.GoRPGMat, BY = {}; D.MAPS.forEach(m => { BY[m.id] = m; });
  const CFG = {
    WORK: 0.06, TAX: 0.1, PTAX: 0.05, HOP: 3, LEG: 25, CARRY: 9000, REST: 110, RESTR: 130, FULL: 1.8, LEAVE: 0.6, MARKET: 0.2, FORGE: 0.02,
    BANDIT: 0.1, GUARD: 0.018, INCOME: 420, COST: 1500, GROW: 1.7, KEEP: 0.02, MAXLV: 5,
    BUILD: 0.25, ROB_BAN: 3, ROB_KEEP: 72, BAN: 24, FINE: 5000, STEP: 10
  };
  const H = 3600e3, KEYS = MAT.LIST.map(l => l[0]), KN = {}, PRICE = {}; MAT.LIST.forEach((l, i) => { KN[l[0]] = i; PRICE[l[0]] = l[2]; });
  // 어느 마을 잡화점에서나 파는 기본 채집물 12가지
  const BASIC = ['mugwort', 'herbs', 'jelly', 'vine', 'petal', 'lotus', 'iron', 'stone', 'wood', 'hide', 'cotton', 'salt'];
  const FAC = [['w', '일터', '일꾼이 채집물을 더 많이 가져와요'], ['m', '시장', '보부상이 한 번에 더 많이 날라요'], ['g', '치안', '보부상이 도적을 덜 만나요'], ['f', '대장간', '강화 비용이 싸져요']];
  const VN = {}; KR.VIL.forEach((v, i) => { VN[v.id] = i; });
  const BUILD = ['stone', 'wood', 'iron'], GU = () => window.GoRPGGuild, FO = () => window.GoRPGFolk, MO = () => window.GoRPGMood;   // 시설을 올릴 때 쓰는 재료
  const size = V => (V.big ? 2 : V.small ? 0.6 : 1);
  /* ---------- 풍년과 흉년: 보통 때의 0.65~1.35배 (사흘·이레 주기 두 물결) ---------- */
  const wave = (vn, kn, t) => { const h = t / H, s = (p, q) => Math.sin(2 * Math.PI * (h / p + q / 360)); return 1 + 0.22 * s(72, (vn * 37 + kn * 101) % 360) + 0.13 * s(175, (vn * 53 + kn * 29) % 360); };

  /* ---------- 마을끼리 이어진 길 ---------- */
  const nb = m => [m.prev, m.next, ...(m.links || []).map(l => l.to)].filter(Boolean);
  let ROADS = null;   // { 마을: { 이웃 마을: [사이 스테이지…] } }
  function roads() {
    if (ROADS) return ROADS; ROADS = {}; const isV = id => !!BY[id] && BY[id].kind === 'village';
    KR.VIL.forEach(v => { const o = ROADS[v.id] = {}; nb(v).forEach(s => { const path = []; let p = v.id, c = s, g = 0; while (c && !isV(c) && g++ < 30) { const m = BY[c]; if (!m) return; path.push(c); const nx = nb(m).filter(x => x !== p)[0]; p = c; c = nx; } if (c && isV(c) && c !== v.id && (!o[c] || o[c].length > path.length)) o[c] = path; }); });
    return ROADS;
  }
  const NEAR = {};   // 마을 → [[마을, 몇 마을 건너, 바로 앞 마을]…] (HOP 안)
  function near(id) {
    if (NEAR[id]) return NEAR[id]; const R = roads(), seen = { [id]: 1 }, out = []; let L = [id];
    for (let h = 1; h <= CFG.HOP; h++) { const N = []; L.forEach(a => Object.keys(R[a] || {}).sort((x, y) => VN[x] - VN[y]).forEach(b => { if (!seen[b]) { seen[b] = 1; N.push(b); out.push([b, h, a]); } })); L = N; }
    return (NEAR[id] = out);
  }
  // from 마을에서 home 마을까지 지나는 스테이지 (차례대로)
  function stages(from, home) { const L = near(home), out = []; let c = from, g = 0; while (c !== home && g++ < 9) { const e = L.find(x => x[0] === c); if (!e) break; out.push(...(roads()[c][e[2]] || [])); c = e[2]; } return out; }

  /* ---------- 시설 ---------- */
  const zCost = V => (V.big ? 1.6 : V.small ? 0.7 : 1);
  const cost = (V, lv) => Math.round(CFG.COST * zCost(V) * Math.pow(CFG.GROW, lv));   // lv → lv+1 에 드는 돈
  const spent = (V, lv) => { let s = 0; for (let i = 0; i < lv; i++) s += cost(V, i); return s; };
  const keep = (V, s) => Math.round(FAC.reduce((a, [f]) => a + spent(V, s[f]), 0) * CFG.KEEP);   // 하루 돌보는 돈
  const fresh = () => ({ w: 0, m: 0, g: 0, f: 0, gold: 500, tax: 0, may: 0, hurt: 0, news: [] });
  // 이장의 성격: 마을마다 다름 (먼저 올리고 싶어 하는 시설)
  const noForge = V => (V.noForge != null ? V.noForge : !!V.small && V.job !== '대장장이');   // 아주 작은 마을은 대장간이 없음 (대장장이가 사는 마을은 빼고)
  const MIND = [['w', '부지런한 이장'], ['m', '장사를 좋아하는 이장'], ['g', '엄격한 이장'], ['f', '대장장이 출신 이장']], mind = (V, s) => { const m = (s && MIND.find(x => x[0] === s.mi)) || MIND[(VN[V.id] * 7 + 3) % 4]; return noForge(V) && m[0] === 'f' ? MIND[0] : m; }, facs = V => (noForge(V) ? FAC.slice(0, 3) : FAC);
  // 다음에 올릴 시설 고르기: 단계가 낮을수록, 성격에 맞을수록, 도적에게 많이 당했으면 치안을, 모자란 물건이 많으면 일터를 먼저
  function choose(V, s, lack) {
    let best = null, bs = -1e9; facs(V).forEach(([f]) => { if (s[f] >= CFG.MAXLV) return; const q = -s[f] + (mind(V, s)[0] === f ? 0.8 : 0) + (f === 'g' ? Math.min(2, s.hurt * 0.5) : 0) + (f === 'w' ? Math.min(1, lack * 0.05) : 0); if (q > bs) { bs = q; best = f; } }); return best;
  }

  /* ---------- 세상 굴리기 (체험 모드·모의 계산). E.off = { 마을: { 채집물: [차이, 적은 때] } } ---------- */
  function engine(E, MK, rnd) {
    rnd = rnd || Math.random;
    const VS = KR.VIL, vil = id => E.v[id] || (E.v[id] = fresh()), oGet = (v, k, t) => { const a = (E.off[v] || {})[k]; return a ? MK.fade(a[0], Math.max(0, t - a[1]) / H, MK.need(BY[v], k)) : 0; };
    const oAdd = (v, k, d, t) => { const o = E.off[v] || (E.off[v] = {}); o[k] = [oGet(v, k, t) + d, t]; };
    const stock = (V, k, t) => Math.max(0, MK.restAt(V, k, t, vil(V.id).w, E.hot && GU() ? GU().around(E.hot, V.id) : 0) + oGet(V.id, k, t)), news = (id, a) => { const n = vil(id).news; n.unshift(a); if (n.length > 12) n.length = 12; };
    function go(V, t) {   // 보부상: 모자란 물건을 골라 떠남
      const L = near(V.id); if (!L.length) return null; const s = vil(V.id);
      const want = KEYS.map(k => ({ k, r: stock(V, k, t) / MK.need(V, k) })).filter(x => x.r < 0.95).sort((a, b) => a.r - (BASIC.includes(a.k) ? 0.15 : 0) - b.r + (BASIC.includes(b.k) ? 0.15 : 0)), ok = [];
      for (const { k, r } of want) {
        let U = null, bu = 0, hop = 0; L.forEach(([u, h]) => { const W = BY[u], q = stock(W, k, t) / MK.need(W, k), v = q - r - 0.08 * h; if (q - r >= 0.25 && v > bu) { bu = v; U = W; hop = h; } }); if (!U) continue;
        const have = stock(V, k, t), src = stock(U, k, t), n = Math.floor(Math.min(CFG.FULL * MK.need(V, k) - have, src - CFG.LEAVE * MK.need(U, k), CFG.CARRY * (1 + CFG.MARKET * s.m) / PRICE[k])); if (n < 3 || n * PRICE[k] < 60) continue;
        const c = Math.round(n * PRICE[k] * MK.rateAt(U, k, src - n / 2)), g = n * PRICE[k] * MK.rateAt(V, k, have + n / 2); if (g <= c) continue;
        ok.push({ k, n, u: U.id, c, hop }); if (ok.length === 3) break;
      }
      if (!ok.length) return null; const q = ok[Math.floor(rnd() * ok.length)]; oAdd(q.u, q.k, -q.n, t); vil(q.u).gold += Math.round(q.c * CFG.PTAX); vil(q.u).tax += Math.round(q.c * CFG.PTAX); return q;
    }
    function tick(t) {
      VS.forEach((V, i) => {
        const p = E.p[V.id] || (E.p[V.id] = { st: 'r', at: t + Math.floor(rnd() * 120) * 6e4 }), s = vil(V.id); if (!s.may) s.may = t + Math.floor(rnd() * 24 * 60) * 6e4;
        if (p.at <= t) {
          if (p.st === 'g') {   // 돌아옴: 도적을 만나거나, 팔아서 이윤을 남김
            if (rnd() < (E.hot && GU() ? GU().pedRisk(Math.max(0, ...GU().route(p.u, V.id).map(x => E.hot[x])), s.g) : CFG.BANDIT - CFG.GUARD * s.g) + MO().unrest(E, V.id)) { news(V.id, [t, 'b', p.k, p.n]); s.hurt++; E.stat && (E.stat.bandit++); }
            else { const g = Math.round(p.n * PRICE[p.k] * MK.rateAt(V, p.k, stock(V, p.k, t) + p.n / 2)), pr = Math.max(0, g - p.c), tx = Math.round(pr * CFG.TAX); oAdd(V.id, p.k, p.n, t); s.gold += tx; s.tax += tx; news(V.id, [t, 'i', p.k, p.n, p.u, tx]); if (E.stat) { E.stat.trip++; E.stat.profit += pr; } }
            p.st = 'r'; p.at = t + (CFG.REST + Math.floor(rnd() * CFG.RESTR)) * 6e4;
          } else { const q = go(V, t); if (q) Object.assign(p, { st: 'g', k: q.k, n: q.n, u: q.u, c: q.c, dep: t, at: t + q.hop * CFG.LEG * 6e4 * window.GoRPGLife.slow(V.id, t) }); else { p.st = 'r'; p.at = t + 60 * 6e4; } }
        }
        if (s.may <= t) {   // 이장의 하루
          s.may += 24 * H; if (s.may <= t) s.may = t + 24 * H; const inc = Math.round(CFG.INCOME * size(V) * (s.pop && FO() ? Math.min(1.4, s.pop / FO().BASE[V.id]) : 1) * (0.7 + 0.6 * rnd()) * (1 + 0.08 * s.m) * (1 + 0.05 * (s.br || 0)) * MO().inc(E, V.id)); s.gold += inc; s.tax += inc; if (FO()) FO().nationTax(E, V, s, t);
          const up = keep(V, s); if (s.gold >= up) s.gold -= up; else { s.gold = 0; const f = FAC.map(x => x[0]).sort((a, b) => s[b] - s[a])[0]; if (s[f] > 0) { s[f]--; news(V.id, [t, 'd', f, s[f]]); } }
          const lack = KEYS.filter(k => stock(V, k, t) < 0.7 * MK.need(V, k)).length, f = s.hun >= 1 ? null : choose(V, s, lack); if (f && s.gold >= cost(V, s[f])) { s.gold -= cost(V, s[f]); s[f]++; BUILD.forEach(k => oAdd(V.id, k, -Math.round(MK.need(V, k) * CFG.BUILD), t)); news(V.id, [t, 'u', f, s[f]]); } s.hurt = Math.floor(s.hurt / 2);
        }
      }); if (GU()) GU().tick(E, { stock, vil, oAdd }, MK, t, rnd);
      if (GU() && FO() && FO().hourNo(t) !== E.fd) { E.fd = FO().hourNo(t); FO().step(E, { vil, stock, oAdd }, t, rnd); } if (window.GoRPGLand) window.GoRPGLand.tick(E, { vil }, t); E.at = t;
    }
    return { tick, stock, vil, oGet, oAdd };
  }

  /* ---------- 서버 또는 이 기기 ---------- */
  const Hub = () => window.GameHub, live = () => { const h = Hub(); return !!(h && h.mode === 'online' && h._sb && h.user); };
  const LKEY = 'gogogogo.rpg.world', MKEY = 'gogogogo.rpg.market';
  let shared = true, L = null, W = { at: 0, p: [], ban: {}, cnt: {} };   // W = 길 위의 보부상과 나의 출입 금지
  const noFn = e => /rpg_vill|rpg_ped|rpg_fine|schema cache|does not exist/i.test((e && e.message) || '');
  const rd = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* noop */ } };
  async function call(fn, arg, back) {
    if (!live() || !shared) return back();
    const { data, error } = await Hub()._sb.rpc(fn, arg);
    if (error) { if (noFn(error)) { shared = false; return back(); } throw new Error(error.message || '마을 소식을 받지 못했어요'); }
    return data || {};
  }
  function local() {   // 이 기기 안의 세상: 지난 시간만큼 굴림 (많아야 12시간)
    const MK = window.GoRPGMarket, now = Date.now(), step = CFG.STEP * 6e4; if (!L) { L = rd(LKEY); if (!L.v) L = { at: 0, v: {}, p: {}, ban: {}, cnt: {} }; }
    L.off = rd(MKEY); const E = engine(L, MK); let t = Math.max(L.at || 0, now - 72 * step); if (t > now) t = now; let n = 0; while (t + step <= now) { t += step; E.tick(t); n++; }
    if (n) { wr(MKEY, L.off); const { off, ...o } = L; wr(LKEY, o); } return E;
  }
  const saveL = () => { const { off, ...o } = L; wr(LKEY, o); };
  const loc = {
    get(v) { const E = local(), s = E.vil(v), off = {}; Object.keys(L.off[v] || {}).forEach(k => { const x = Math.round(E.oGet(v, k, Date.now())); if (x) off[k] = x; }); return { off, mo: L.n ? MO().loc.vill(L, v) : null, ld: L.n ? window.GoRPGLand.loc.vill(L, v) : null, h: L.hot ? GU().around(L.hot, v) : 0, s: { w: s.w, m: s.m, g: s.g, f: s.f, gold: Math.round(s.gold), tax: Math.round(s.tax), pop: Math.round(s.pop || 0), food: Math.round(s.food || 0), hun: s.hun || 0, inf: L.inf && L.inf[v], wa: s.wa || 0, re: s.re || 0, br: s.br || 0, mi: s.mi || null, mp: s.mp || 0, ms: s.ms, mr: s.mr || 0 }, news: s.news, ped: L.p[v] || null }; },
    peds() { local(); const ban = {}, now = Date.now(); Object.keys(L.ban).forEach(v => { if (L.ban[v] > now) ban[v] = L.ban[v]; }); return { p: Object.keys(L.p).filter(v => L.p[v].st === 'g' && L.p[v].at > now).map(v => { const p = L.p[v]; return [v, p.u, p.k, p.n, p.dep, p.at]; }), ban, cnt: Object.fromEntries(Object.entries(L.cnt).filter(([, c]) => now - c[1] < CFG.ROB_KEEP * H).map(([v, c]) => [v, c[0]])) }; },
    rob(v) {
      loc.peds(); const p = L.p[v], now = Date.now(); if (!p || p.st !== 'g' || p.at <= now) return { no: 'gone' };
      const c = L.cnt[v], n = (c && now - c[1] < CFG.ROB_KEEP * H ? c[0] : 0) + 1, r = { k: p.k, n: p.n, cnt: n }; L.cnt[v] = [n, now]; if (n >= CFG.ROB_BAN) { L.ban[v] = now + CFG.BAN * H; r.ban = L.ban[v]; }
      const s = L.v[v]; s.hurt++; s.news.unshift([now, 'r', p.k, p.n]); s.news.length = Math.min(12, s.news.length); p.st = 'r'; p.at = now + 3 * H; window.GoRPGSect.loc.rob(L, -1, v); saveL(); return r;
    },
    fine(v) { loc.peds(); const g = fineOf(v); if (!g) return { g: 0 }; const s = L.v[v]; s.gold += g; s.tax += g; s.news.unshift([Date.now(), 'x', g]); s.news.length = Math.min(12, s.news.length); delete L.ban[v]; delete L.cnt[v]; saveL(); return { g }; },
    tax(v, g) { const s = local().vil(v); s.gold += g; s.tax += g; saveL(); }
  };
  const get = V => call('rpg_vill_get', { p_v: V.id }, () => (live() ? null : loc.get(V.id)));   // 온라인인데 함수가 없으면 null → 예전 시장 함수로
  async function peds(force) { if (!force && Date.now() - W.at < 120e3) return W; const r = await call('rpg_peds', {}, () => (live() ? { p: [], ban: {}, cnt: {} } : loc.peds())); W = Object.assign({ p: [], ban: {}, cnt: {} }, r, { at: Date.now() }); return W; }
  async function rob(v) { const r = await call('rpg_ped_rob', { p_v: v }, () => loc.rob(v)); if (r.k) { W.p = W.p.filter(q => q[0] !== v); W.cnt[v] = r.cnt; if (r.ban) W.ban[v] = r.ban; } return r; }
  async function fine(v) { const r = await call('rpg_fine', { p_v: v }, () => loc.fine(v)); delete W.ban[v]; delete W.cnt[v]; return r; }
  const fineOf = v => ((W.ban[v] || (L && L.ban[v]) || 0) > Date.now() ? CFG.FINE * Math.max(CFG.ROB_BAN, W.cnt[v] || 0) : 0);
  const banned = v => (W.ban[v] || 0) > Date.now();
  // 이 스테이지를 지금 지나는 보부상 (있으면 한 명)
  function pedAt(mapId) {
    const now = Date.now(); for (const q of W.p) { const [home, src, k, n, dep, at] = q; if (at <= now) continue; const S = stages(src, home); const i = S.indexOf(mapId); if (i < 0) continue; const x = (now - dep) / (at - dep) * S.length; if (x > i - 0.6 && x < i + 1.6) return { home, src, k, n, at }; } return null;
  }
  window.GoRPGVillage = { CFG, KEYS, KN, VN, PRICE, BASIC, FAC, facs, noForge, BY, wave, size, near, roads, stages, cost, keep, mind, fresh, engine, get, peds, rob, fine, fineOf, banned, pedAt, tax: (v, g) => { if (!live()) loc.tax(v, g); }, local: () => { const E = local(); return { E: L, vil: E.vil, save: saveL }; }, W: () => W, isShared: () => live() && shared };
})();
