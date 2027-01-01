/* =========================================================
 * skillcom RPG — 채집물 시장: 마을마다 대표 채집물 · 기준 개수 · 재고에 따라 오르내리는 값 (선생님 2026-12-27 13:41)
 *  「기준보다 적은 채집물을 팔면 가격이 올라가고 많은 채집물을 팔면 내려가게 · 구입할수도 있게 · 수요와 공급을 적용하고 싶어서」
 *  region.js 다음에 부를 것 · 화면은 game.js 의 잡화상 창
 *
 *  기준(need) = 그 마을이 필요로 하는 개수. 재고가 기준보다 적으면 비싸고, 많으면 쌈: 값 = 보통 값 × (기준 ÷ 재고)^POW (LOW~HIGH 배)
 *  보통 때 재고(rest) = 대표(특별) 채집물은 기준의 1.3배(많이 나니 쌈), 기본 채집물 12가지는 1배, 다른 채집물은 0.8배(모자라니 비쌈)
 *    여기에 풍년·흉년(village.js wave)과 그 마을 일터 단계를 곱함
 *  서버에는 보통 때와의 차이(off)만 둠: 팔면 +, 사면 −, HALF 시간마다 절반씩 보통 때로 돌아감 (서버 함수 rpg_market_get · rpg_market_trade)
 *  서버를 못 쓰면(체험 모드·SQL 을 아직 안 돌림) 이 기기 안의 재고로 똑같이 돌아감
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, R = window.GoRPGRegion, MAT = window.GoRPGMat, VL = window.GoRPGVillage;
  const CFG = { POW: 0.6, LOW: 0.5, HIGH: 2, FEE: 1.25, LEAST: 1.06, REP: 1.3, BAS: 1, ETC: 0.8, KEEP: 0.2, HALF: 12, FULL: 1.2, SPARE: 0.4, FAST: 4, MAXN: 2000 };   // FEE = 살 때 상인 몫 (판 것을 바로 되사면 손해) · LEAST = 상단 할인과 장날이 겹쳐도 파는 값의 1.06배보다 싸게는 안 팖 (그보다 싸면 한자리에서 사고팔아 골드가 늘어남) · KEEP = 기본 채집물은 기준의 20%를 남겨 둠
  const PRICE = {}; MAT.LIST.forEach(l => { PRICE[l[0]] = l[2]; });
  const JOBMAT = { 약초꾼: 'herbs', 농부: 'cotton', 광부: 'silver', 대장장이: 'iron', 어부: 'seaweed', 도공: 'celadon', 나무꾼: 'resin', 사냥꾼: 'hide', 목동: 'hide', 상인: 'coin' };
  /* ---------- 대표 채집물 4가지: 둘레 스테이지의 특산을 많이 나는 차례로 + 마을 사람이 하는 일 ---------- */
  const REPS = {};
  function reps(V) {
    if (REPS[V.id]) return REPS[V.id];
    const N = {}, add = (k, n) => { if (k && PRICE[k]) N[k] = (N[k] || 0) + n; }, L = R.local(V);
    L.forEach(m => { const [a, b] = R.matsOf(m); add(a, 3); add(b, 2); add(R.rareOf(m), 1); }); add(JOBMAT[V.job], 4);
    const out = Object.keys(N).sort((a, b) => N[b] - N[a] || PRICE[a] - PRICE[b] || (a < b ? -1 : 1)).slice(0, 4);
    for (const m of L) for (const k of R.TR[R.traitOf(m)].mat) if (out.length < 3 && !out.includes(k)) out.push(k);
    return (REPS[V.id] = out);
  }
  const basic = k => VL.BASIC.includes(k);
  // 기준 개수: 값싼 것은 많이, 귀한 것은 조금 · 큰 도시는 2배 · 기본 채집물은 0.6배 · 나머지는 3분의 1
  /* ---------- 마을 자체 수요 (선생님 12/27 20:21 「적당한 자체 수요가 필요해, 그래야 재고가 넘치지 않아」) ----------
   *  soft: 기준의 FULL 배를 넘게 나는 몫은 주민과 약방·대장간이 써서 SPARE 만 쌓임
   *  fade: 사고판 뒤 남은 차이. 기준의 40% 넘게 쌓인 몫은 FAST 시간마다 절반씩 빨리 쓰고, 나머지는 HALF 시간마다 절반 */
  const soft = r => (r > CFG.FULL ? CFG.FULL + (r - CFG.FULL) * CFG.SPARE : r);
  const fade = (o, h, nd) => { const c = nd * 0.4; if (o <= c) return o * Math.pow(0.5, h / CFG.HALF); const t1 = CFG.FAST * Math.log2(o / c); return h < t1 ? o * Math.pow(0.5, h / CFG.FAST) : c * Math.pow(0.5, (h - t1) / CFG.HALF); };
  const need = (V, k) => { const p = PRICE[k], b = p <= 20 ? 300 : p < 60 ? 180 : 60, z = VL.size(V); return Math.max(10, Math.round(b * z * (reps(V).includes(k) ? 1 : basic(k) ? 0.6 : 1 / 3) / 10) * 10); };
  const restAt = (V, k, t, w, h) => Math.round(need(V, k) * soft((reps(V).includes(k) ? CFG.REP : basic(k) ? CFG.BAS : CFG.ETC) * VL.wave(VL.VN[V.id], VL.KN[k], t) * (1 + VL.CFG.WORK * w) * window.GoRPGGuild.danger(h || 0)));
  const rest = (V, k) => (ready(V) ? restAt(V, k, cur.at, cur.s.w, cur.h) : restAt(V, k, Date.now(), 0));   // 받은 때의 값으로 멈춰 둠 (화면에 보인 값 그대로 사고팔게)
  let fixK = () => 1;   // 부직업 어상·수레 장인은 채집으로만 얻는 것을 조금 비싸게 팖 (subjob.js). 살 수 없는 물건이라 되팔기 이득은 생기지 않음
  const fixed = k => { const it = D.ITEMS['m_' + k]; return it && it.fix ? Math.round(it.sell * fixK(k)) : 0; };   // 채집으로만 얻는 것(gather.js)은 재고 없이 늘 같은 값 · 서버에도 보내지 않음
  const rateAt = (V, k, s) => fixed(k) ? 1 : Math.min(CFG.HIGH, Math.max(CFG.LOW, Math.pow(need(V, k) / Math.max(1, s), CFG.POW)));
  /* ---------- 재고 (off = 보통 때와의 차이) ---------- */
  let cur = null;   // { v 마을 id, at 받은 때, off { 채집물: 차이 }, s 시설 단계와 금고, news 소식, ped 보부상 }
  const Hub = () => window.GameHub, live = () => { const H = Hub(); return !!(H && H.mode === 'online' && H._sb && H.user); };
  const LKEY = 'gogogogo.rpg.market', readL = () => { try { return JSON.parse(localStorage.getItem(LKEY)) || {}; } catch (e) { return {}; } };
  const fadeL = (v, k, o, t) => fade(o, Math.max(0, Date.now() - t) / 3600e3, need(VL.BY[v], k));
  const local = {
    get(v) { const a = readL()[v] || {}, o = {}; Object.keys(a).forEach(k => { const x = Math.round(fadeL(v, k, a[k][0], a[k][1])); if (x) o[k] = x; }); return o; },
    trade(v, mv) { const db = readL(), a = db[v] = db[v] || {}, out = {}; mv.forEach(({ i, d, f }) => { const b = a[i] ? Math.round(fadeL(v, i, a[i][0], a[i][1])) : 0, n = Math.max(d, Math.min(0, f - b)); out[i] = [b, n]; a[i] = [b + n, Date.now()]; }); try { localStorage.setItem(LKEY, JSON.stringify(db)); } catch (e) { /* noop */ } return out; }
  };
  let shared = true;   // 서버 함수가 없으면 false → 이 기기 재고
  const noFn = e => /rpg_market|schema cache|does not exist/i.test((e && e.message) || '');
  async function call(fn, arg, back) {
    if (!live() || !shared) return back();
    const { data, error } = await Hub()._sb.rpc(fn, arg);
    if (error) { if (noFn(error)) { shared = false; return back(); } throw new Error(error.message || '시장 정보를 받지 못했어요'); }
    return data || {};
  }
  async function load(V) {
    const a = await VL.get(V); if (a) return (cur = { v: V.id, at: Date.now(), off: a.off || {}, s: Object.assign(VL.fresh(), a.s), news: a.news || [], ped: a.ped || null, mo: a.mo || null, ld: a.ld || null, h: +a.h || 0, full: true });
    const off = await call('rpg_market_get', { p_v: V.id }, () => local.get(V.id)); return (cur = { v: V.id, at: Date.now(), off, s: VL.fresh(), news: [], ped: null });
  }
  const ready = V => !!cur && cur.v === V.id;
  const offOf = (V, k) => (ready(V) ? +cur.off[k] || 0 : 0);
  const stock = (V, k) => Math.max(0, rest(V, k) + offOf(V, k));
  const floor = (V, k) => (reps(V).includes(k) ? 0 : basic(k) ? Math.round(need(V, k) * CFG.KEEP) : rest(V, k));   // 이만큼은 팔지 않고 남겨 둠
  const canBuy = (V, k) => Math.max(0, stock(V, k) - floor(V, k));   // 대표는 모두, 기본은 20%를 남기고, 다른 것은 누군가 팔고 갔거나 보부상이 가져온 것만
  // n개를 하나씩 사고팔 때의 합: 하나 팔 때마다 재고 +1, 살 때마다 −1
  let hateOf = () => 1;   // 마차를 습격해 상단의 미움을 사면 비싸짐 (guildui.js)
  let levelOf = () => 1, feeOf = () => 1;   // 계절·가뭄·장마의 물가 (사고팔 때 똑같이) · 장날의 싼값 (alive.js)
  function sum(V, k, s, n, buy) { if (fixed(k)) return fixed(k) * n; const lv = levelOf(V, k), hk = lv * (buy ? Math.max(CFG.LEAST, CFG.FEE * hateOf(V) * feeOf(V, k)) : 1); let g = 0; for (let j = 0; j < n; j++) { g += buy ? Math.max(1, Math.ceil(PRICE[k] * hk * rateAt(V, k, s))) : Math.max(1, Math.floor(PRICE[k] * hk * rateAt(V, k, s + 1))); s += buy ? -1 : 1; } return g; }
  const quote = (V, k, n, buy) => sum(V, k, fixed(k) ? 0 : stock(V, k), Math.min(n, CFG.MAXN), buy);
  // 사고팔기: 서버가 재고를 먼저 옮기고, 옮기기 바로 전 재고로 값을 셈함 → { 채집물: { n, g } }
  async function trade(V, list, buy) {
    const own = {}; list = list.slice(0, 60).filter(([k, n]) => { if (!fixed(k)) return true; if (!buy) { const q = Math.min(CFG.MAXN, n); own[k] = { n: q, g: fixed(k) * q }; } return false; }); if (!list.length) return own;
    const mv = list.map(([k, n]) => ({ i: k, d: (buy ? -1 : 1) * Math.min(CFG.MAXN, n), f: Math.min(0, floor(V, k) - rest(V, k)) }));
    const r = await call('rpg_market_trade', { p_v: V.id, p_moves: mv }, () => local.trade(V.id, mv)), out = {};
    if (!ready(V)) cur = { v: V.id, at: Date.now(), off: {}, s: VL.fresh(), news: [], ped: null };
    Object.keys(r).forEach(k => { const [b, d] = r[k], n = Math.abs(d); out[k] = { n, g: sum(V, k, Math.max(0, rest(V, k) + b), n, buy) }; cur.off[k] = b + d; });
    VL.tax(V.id, Math.round(Object.values(out).reduce((a, x) => a + x.g, 0) * VL.CFG.PTAX));   // 장사 세금 (서버에서는 rpg_market_trade 가 걷음)
    return Object.assign(out, own);
  }
  /* ---------- 마을 재고로 정해지는 값 (약방 · 장비 상인 · 대장간) ----------
   *  쓰는 재료들의 (재고 ÷ 기준) 평균 = 넉넉함. 1 = 보통 값, 넉넉하면 싸고 모자라면 비쌈 */
  const plenty = (V, L) => { const a = L.filter((k, i) => PRICE[k] && L.indexOf(k) === i); return a.length ? a.reduce((s, k) => s + Math.min(1.6, stock(V, k) / need(V, k)), 0) / a.length : 1; };
  const byStock = (p, lo, hi) => Math.round(Math.min(hi, Math.max(lo, Math.pow(Math.max(0.05, p), -1.2))) * 100) / 100;
  window.GoRPGMarket = { give: (v, k, n) => local.trade(v, [{ i: k, d: n, f: 0 }]), setFix: f => { fixK = f; }, setHate: f => { hateOf = f; }, setLevel: (f, g) => { levelOf = f; feeOf = g; }, fade, soft, restAt, rateAt, basic, plenty, byStock, state: V => (ready(V) ? cur : null), stale: () => { if (cur) cur.old = 1; }, CFG, PRICE, reps, need, rest, stock, canBuy, rate: (V, k) => (fixed(k) ? 1 : rateAt(V, k, stock(V, k)) * levelOf(V, k)), quote, load, ready, trade, age: () => (cur && !cur.old ? Date.now() - cur.at : 1e9), isShared: () => live() && shared };
})();
