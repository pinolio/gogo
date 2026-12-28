/* =========================================================
 * skillcom RPG — 스스로 살아가는 마을 2단계: 상단 10곳 · 마차 · 요괴 기세 (선생님 2026-12-27)
 *  「전 지도에 상단 10개 · 물품을 사서 마차로 다른 마을에 팔아 이윤 · 서로 견제하며 커 나감」 「마차를 너무 공격하면 그 상단이 관리하는 마을에서 비싸게 사거나 살 수 없음」
 *  「왕과 이장은 요괴를 막는 치안에 신경 쓰게」 → 길마다 요괴 기세 0~100
 *  sidepath.js 다음에 부를 것 (지도가 다 만들어진 뒤에 셈해야 함) · 화면은 guildui.js · 지도는 skymap.js
 *
 *  상단  : 넉넉한 마을에서 사서 모자란 마을에 팖. 많이 거래한 마을에 영향력이 쌓이고, 가장 높은 상단이 그 마을을 관리함
 *  기세  : 가만히 두면 오르고, 치안 시설·이장의 토벌·모험가의 사냥이 낮춤. 높으면 보부상과 마차가 털리고 채집물이 덜 들어옴
 *  미움  : 마차를 습격한 횟수. 72시간 동안 습격하지 않거나 배상금을 내면 풀림
 *  ※ CFG 숫자를 고치면 gogo-work 작업도구/rpg_guild_v2.sql 도 같이 고칠 것 (두 곳이 같은 셈법)
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, VL = window.GoRPGVillage, BY = VL.BY, H = 3600e3, DAY = 24 * H, KG = () => window.GoRPGKing, LFE = () => window.GoRPGLife;
  const CFG = {
    LEG: 25, LOAD: 6000, LOADLV: 3000, UNIT: 120, UNITLV: 60, FAR: 0.18, TOLL: 0.03, VTAX: 0.03, INF: 1500, OWN: 20, FULL: 1.8, LEAVE: 0.6, MINN: 0.3, CARMAX: 4, CARN: 0.2, CAR: 18000, KEEPCAR: 3000, KEEPUP: 600, KEEPV: 90, WEALTH: 0.25, POOR: 6000,
    RISE: 7, RISEW: 6, GUARD: 1.1, HUNT: 65, HUNTG: 900, HUNTD: 30, RAID: 90, RAIDP: 1 / 48, AFTER: 45, HERO: 1 / 3600, HEROUP: 45, KILL: 0.08, BOSS: 12, SUPPLY: 0.12,
    HATE1: 1.1, HATE2: 1.2, NOMAT: 3, NOSHOP: 5, HKEEP: 72, FINE: 8000, LOOT: 0.5
  };
  const homeOf = n => KR.VIL.find(v => v.name === n).id;
  // [이름, 본거지, 처음 규모, 색, 성격]
  const LIST = [
    ['송상', '개성', 3, '#FF6B6B', '신용을 가장 무겁게 여겨요'], ['경강상단', '한양', 3, '#FFD23F', '가까운 곳을 부지런히 오가요'], ['만상', '의주', 2, '#7CF0A0', '국경 너머 먼 길을 좋아해요'],
    ['내상', '동래', 2, '#5FD0FF', '바닷길 장사에 밝아요'], 
    ['오사카 상단', '오사카', 3, '#C78BFF', '큰 장사를 즐겨요'], ['에도 상단', '에도', 2, '#FF9F45', '부지런히 새 길을 열어요'], ['하카타 상단', '후쿠오카', 1, '#FFB0D8', '이웃 나라 물건을 좋아해요'], ['산서 상단', '북경', 3, '#FF7AC8', '돈을 모아 크게 써요'], ['휘주 상단', '남경', 2, '#D8FF8A', '차와 비단을 잘 골라요'], ['광동 상단', '광동 광주', 1, '#9CFFD8', '먼바다 물건을 잘 알아봐요']
  ].map(([name, home, lv, color, desc], i) => ({ i, name, home: homeOf(home), homeName: home, lv, color, desc }));
  const CAP0 = [0, 20000, 60000, 150000], CAR0 = [0, 2, 2, 3];
  /* ---------- 길 (마을과 마을 사이) ---------- */
  const ROAD = [], RID = {}, RS = {};   // RID['v1|v2'] = 길 번호, RS[스테이지] = 길 번호
  { const R = VL.roads(); KR.VIL.forEach(a => Object.keys(R[a.id] || {}).forEach(b => { if (RID[a.id + '|' + b] != null) return; const S = R[a.id][b], i = ROAD.length; ROAD.push({ i, a: a.id, b, S, ship: S.some(s => BY[s].ship) }); RID[a.id + '|' + b] = RID[b + '|' + a.id] = i; S.forEach(s => { RS[s] = i; }); })); }
  const ADJ = {}; ROAD.forEach(r => { [r.a, r.b].forEach(v => (ADJ[v] = ADJ[v] || []).push(r.i)); });
  const hot0 = i => 20 + (i * 17) % 35, rise = i => CFG.RISE + (i * 5) % CFG.RISEW;   // 하루에 오르는 기세는 길마다 다름
  const lvOf = c => (c > 600000 ? 5 : c > 300000 ? 4 : c > 120000 ? 3 : c > 45000 ? 2 : 1);
  // from 에서 to 까지 지나는 길 번호 (village.js stages 와 같은 길)
  function route(from, to) { const L = VL.near(to), out = []; let c = from, g = 0; while (c !== to && g++ < 9) { const e = L.find(x => x[0] === c); if (!e) break; out.push(RID[c + '|' + e[2]]); c = e[2]; } return out; }
  const danger = h => 1 - CFG.SUPPLY * Math.min(1, Math.max(0, (h - 30) / 70));   // 둘레 길 기세가 높으면 일꾼이 덜 가져옴
  const around = (hot, v) => { const L = ADJ[v] || []; return L.length ? L.reduce((a, i) => a + hot[i], 0) / L.length : 0; };
  const pedRisk = (h, g) => Math.min(0.2, Math.max(0.01, 0.03 + 0.14 * h / 100 - 0.008 * g)), cartRisk = h => 0.01 + 0.09 * h / 100;
  const ownOf = a => { let b = -1, m = CFG.OWN; (a || []).forEach((x, i) => { if (x > m) { m = x; b = i; } }); return b; };
  const capOf = n => Math.min(CFG.CARMAX, 2 + Math.floor(n * CFG.CARN));   // 관리하는 마을 수로 정해지는 마차 수

  /* ---------- 처음 세상 ---------- */
  function seed(E, t, rnd) {
    E.hot = ROAD.map(r => hot0(r.i)); E.inf = {}; KR.VIL.forEach(v => { E.inf[v.id] = LIST.map(() => 0); });
    E.g = LIST.map(L => { E.inf[L.home][L.i] = 100; VL.near(L.home).slice(0, 3).forEach(n => { E.inf[n[0]][L.i] = 45; }); return { cap: CAP0[L.lv], lv: L.lv, may: t + rnd() * DAY, news: [], car: Array.from({ length: CAR0[L.lv] }, () => ({ at: L.home, st: 'r', arr: t + rnd() * H })) }; });
  }
  /* ---------- 세상 굴리기: 10분에 한 번. W = village.js engine 의 { stock, vil, oAdd }, MK = market.js ---------- */
  function tick(E, W, MK, t, rnd) {
    if (!E.g) seed(E, t, rnd);
    const { stock, vil, oAdd } = W, esc = KG().on(E, t, 'G').map(o => +o.x), P = VL.PRICE, news = (g, a) => { const n = E.g[g].news; n.unshift(a); if (n.length > 8) n.length = 8; }, vnews = (v, a) => { const n = vil(v).news; n.unshift(a); if (n.length > 12) n.length = 12; };
    const own = {}, cnt = LIST.map(() => 0); KR.VIL.forEach(v => { const o = own[v.id] = ownOf(E.inf[v.id]); if (o >= 0) cnt[o]++; });
    // 요괴 기세
    ROAD.forEach(r => {
      const A = vil(r.a), B = vil(r.b); E.hot[r.i] = Math.min(100, Math.max(0, E.hot[r.i] + (rise(r.i) * LFE().hotK(t) - CFG.GUARD * (A.g + B.g) - KG().CFG.WALLHOT * ((A.wa || 0) + (B.wa || 0))) / 144 + (rnd() < CFG.HERO ? CFG.HEROUP : 0)));   // 가끔 요괴 두목이 길목에 자리를 잡아 크게 오름
      if (E.hot[r.i] >= CFG.RAID && rnd() < CFG.RAIDP) {   // 요괴 무리가 마을로 내려옴
        const v = rnd() < 0.5 ? r.a : r.b, s = vil(v), f = ['w', 'm', 'g', 'f'].sort((x, y) => s[y] - s[x])[0]; E.hot[r.i] = CFG.AFTER; const sf = KG().CFG.SAFE[s.wa || 0], dn = s[f] > 0 && rnd() < sf ? 1 : 0; s.hurt += 2; s.gold *= 1 - 0.2 * sf; s[f] -= dn; vnews(v, [t, 'y', f, s[f], dn]); if (E.stat) E.stat.raid = (E.stat.raid || 0) + 1;
      }
    });
    KG().tick(E, W, t);   // 왕의 토벌대와 공사 (king.js)
    window.GoRPGBond.tick(E, W, MK, t, rnd);   // 상단의 새 부탁 (bond.js)
    window.GoRPGDemon.tick(E, W, t, rnd);   // 요괴왕과 침공 (demon.js)
    // 이장의 토벌: 둘레 길이 위험하면 금고를 열어 사람을 보냄
    ROAD.forEach(r => { if (E.hot[r.i] < CFG.HUNT || rnd() > 1 / 24) return; const v = vil(r.a).gold >= vil(r.b).gold ? r.a : r.b, s = vil(v), c = Math.round(CFG.HUNTG * (BY[v].big ? 1.6 : BY[v].small ? 0.7 : 1)); if (s.gold < c) return; s.gold -= c; E.hot[r.i] -= CFG.HUNTD; vnews(v, [t, 'h', v === r.a ? r.b : r.a, c]); if (E.stat) E.stat.hunt = (E.stat.hunt || 0) + 1; });
    E.g.forEach((g, i) => {
      const load = CFG.LOAD + CFG.LOADLV * g.lv, unit = CFG.UNIT + CFG.UNITLV * g.lv;
      g.car.forEach(c => {
        if (c.arr > t) return; if (c.wait) c.wait = 0;
        if (c.st === 'g') {   // 닿음: 도적이나 요괴를 만났으면 일부를 잃고, 남은 것을 팖
          c.at = c.to; c.st = 'r';
          if (c.k) {
            const h = Math.max(0, ...route(c.src, c.to).map(x => E.hot[x])); if (c.esc !== c.dep && rnd() < cartRisk(h) * (esc.includes(i) ? KG().CFG.ESCCUT : 1)) { const lost = Math.ceil(c.n * 0.4); c.n -= lost; news(i, [t, 'b', c.k, lost, c.to]); }
            const V = BY[c.to], rev = c.n * P[c.k] * MK.rateAt(V, c.k, stock(V, c.k, t) + c.n / 2) * c.pm, o = own[c.to], toll = o >= 0 && o !== i ? rev * CFG.TOLL : 0, tx = Math.round(Math.max(0, rev - c.paid) * VL.CFG.TAX);
            oAdd(c.to, c.k, c.n, t); g.cap += rev - toll - tx; if (toll) E.g[o].cap += toll; const s = vil(c.to); s.gold += tx; s.tax += tx; E.inf[c.to][i] += rev / CFG.INF * 8 / (8 + cnt[i]); if (E.stat) { E.stat.cart = (E.stat.cart || 0) + 1; E.stat.cp = (E.stat.cp || 0) + rev - c.paid; }
            if (c.n * P[c.k] > 1200) vnews(c.to, [t, 'c', c.k, c.n, i]); c.k = null;
          }
        }
        // 다음 장사 고르기
        const V = BY[c.at], L = VL.near(c.at); if (!L.length) { c.arr = t + H; return; } let best = null;
        VL.KEYS.forEach(k => {
          const nd = MK.need(V, k), st = stock(V, k, t); if (st / nd < 1.05) return;
          L.forEach(([w, h]) => {
            const U = BY[w], nu = MK.need(U, k), su = stock(U, k, t); if (su / nu > 0.95) return;
            const n = Math.floor(Math.min(unit, load / P[k], st - CFG.LEAVE * nd, nu * CFG.FULL - su, Math.max(0, g.cap) / P[k] / 1.2)); if (n < Math.max(5, CFG.MINN * Math.min(unit, load / P[k]))) return;
            const paid = n * P[k] * 1.05 * MK.rateAt(V, k, st - n / 2), pm = 1 + CFG.FAR * h, e = (n * P[k] * MK.rateAt(U, k, su + n / 2) * pm * 0.97 - paid) / (h + 0.5) * (0.7 + 0.6 * rnd()) * (E.inf[w][i] > 10 ? 1.15 : 1);
            if (e > 0 && (!best || e > best.e)) best = { e, k, n, w, h, pm, paid };
          });
        });
        if (best) { oAdd(c.at, best.k, -best.n, t); const tx = Math.round(best.paid * VL.CFG.PTAX * CFG.VTAX / 0.05); g.cap -= best.paid; vil(c.at).gold += tx; vil(c.at).tax += tx; Object.assign(c, { st: 'g', src: c.at, to: best.w, k: best.k, n: best.n, paid: best.paid, pm: best.pm, dep: t, arr: t + best.h * CFG.LEG * 6e4 * LFE().slow(c.at, t) + 3e5 }); }
        else { const N = L.filter(x => x[1] === 1), w = N[Math.floor(rnd() * N.length)][0]; Object.assign(c, { st: 'g', src: c.at, to: w, k: null, n: 0, paid: 0, pm: 1, dep: t, arr: t + CFG.LEG * 6e4 }); }
      });
      if (g.may > t) return; g.may += DAY; if (g.may <= t) g.may = t + DAY;   // 상단의 하루: 품삯과 유지비 · 마차 늘리기와 줄이기
      const n = g.car.length, home = LIST[i].home, near3 = VL.near(home).slice(0, 3).map(x => x[0]);
      KR.VIL.forEach(v => { const a = E.inf[v.id]; a[i] = Math.max(v.id === home ? 60 : near3.includes(v.id) ? 30 : 0, a[i] * 0.94); });
      g.cap -= n * (CFG.KEEPCAR + CFG.KEEPUP * n) + cnt[i] * CFG.KEEPV + Math.max(0, g.cap) * CFG.WEALTH;
      if (rnd() < 0.05) { const f = rnd() < 0.5; g.cap *= f ? 0.8 : 1.2; news(i, [t, f ? 'l' : 'w']); }   // 큰 손해 · 큰 이득
      if (g.cap > CFG.CAR * 3 && n < capOf(cnt[i])) { g.cap -= CFG.CAR; g.car.push({ at: home, st: 'r', arr: t }); news(i, [t, 'u', n + 1]); }
      else if (n > 2 && (n > capOf(cnt[i]) || g.cap < CFG.CAR / 3)) { const x = g.car.findIndex(c => !c.k); g.car.splice(x < 0 ? n - 1 : x, 1); news(i, [t, 'd', n - 1]); }
      g.cap = Math.max(g.cap, CFG.POOR); const lv = lvOf(g.cap); if (lv !== g.lv) { news(i, [t, lv > g.lv ? 'U' : 'D', lv]); g.lv = lv; }
    });
  }
  window.GoRPGGuild = { CFG, LIST, ROAD, RID, RS, ADJ, route, danger, around, pedRisk, cartRisk, ownOf, capOf, lvOf, rise, hot0, seed, tick };
})();
