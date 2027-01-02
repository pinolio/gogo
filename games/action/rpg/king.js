/* =========================================================
 * skillcom RPG — 스스로 살아가는 마을 3단계: 왕의 명령 (선생님 2026-12-28 「3단계 하자」)
 *  「각 나라의 왕들은 각 마을이나 도시에 명령을 내리고 나라를 운영」 「요괴들 치안을 방어하는데 신경」 「이장이랑 왕 추천한 대로」(토벌대 50 · 구휼 30 · 큰 공사 10 · 수도와 잔치 10)
 *  folk.js 다음, guildui.js 앞에서 부를 것
 *
 *  왕은 게임 하루(실제 6시간)마다 나라 형편을 보고 급한 순서대로 명령을 많아야 DAYN 개 내림(큰 공사는 따로 하루에 하나). 습격 위험이 있는 길이 언제나 먼저
 *  H 토벌령 · P 포졸 보내기 · T 봉수대와 성벽 · R 저수지 · B 다리 · W 시설 공사 돕기 · M 재료 보내기 · X 세금 덜어 주기 · G 상단 호위 · F 나라 잔치 · C 새 이장 · S 나라마다 하나뿐인 명령(v634: 조선 향약 · 일본 자유 시장 · 명나라 둔전 · 건주여진 마시)
 *  v634 (선생님 1/2 「왕마다 명령을 고르게」): 같은 명령은 하루에 하나(아주 급한 토벌령만 둘), 최근 나흘에 내린 명령은 점수를 낮춤. 서버에서는 AI 왕이 고른 명령이 먼저(mind.js)
 *  명령 하나 = { id, n 나라, k 종류, a·b 곳, x 덧붙임, q 수, w 까닭이 된 숫자, at, till, hn 함께한 모험가, top 가장 많이 도운 사람 }
 *  ※ CFG·점수를 고치면 gogo-work 작업도구/rpg_mind_v21_run.sql 의 rpg_king 도 같이 고칠 것 (두 곳이 같은 셈법)
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, GU = window.GoRPGGuild, FO = window.GoRPGFolk, VS = window.GoRPGData.KOREA.VIL, BY = VL.BY, H = 3600e3, GD = FO.HD * H;
  const CFG = {
    DAYN: 3, HOT: 62, SCOUT: 4, FIRE: 7, HCOST: 1500, HCUT: 15, KILL2: 2, PRIZE: 60,
    WORK: 4000, WORKUP: 0.5, KEEP: 6000, RICH: 15000, SITES: 3, FUND: 0.1, MAXW: 3, WALLHOT: 0.4, SAFE: [1, 0.5, 0.35, 0.2], FARM: 0.05, ROAD: 0.05,
    MAT: 400, ESC: 900, ESCCUT: 0.5, FEAST: 3000, FEASTHOT: 55, HURT: 3, TAXN: 2, LACK: 0.75, GAPF: 24, GAPG: 6, GAPC: 40, GAPS: 4, HOTU: [20, 0.8], REPEAT: 4, URGENT: 80, SCOST: 500, SIGN: [8, 600, 8, 6], LONG: { S: 4, H: 3, T: 8, R: 8, B: 8, X: 7, G: 3, F: 2 }, SHOW: 72
  };
  const WORKS = { T: ['wa', '봉수대와 성벽', '요괴 습격의 피해가 줄고, 왕이 위험한 길을 더 일찍 알아요'], R: ['re', '저수지', '가물어도 농사가 잘돼요'], B: ['br', '다리', '장꾼이 많이 찾아와 장터 세금이 늘어요'] };
  // 네 왕의 성격: 조선 = 백성의 형편, 일본 = 항구와 정찰, 명나라 = 큰 길과 성벽, 건주여진 = 장사길과 겨울 양식
  const PERS = [{ M: 1.35, X: 1.2, R: 1.25 }, { G: 1.35, B: 1.25 }, { T: 1.25, P: 1.25 }, { G: 1.2, M: 1.25, H: 1 }], MIND = ['w', 'm', 'g', 'f'];
  const MINDSET = ['백성의 끼니를 가장 먼저 살펴요', '항구와 정찰을 가장 먼저 살펴요', '큰 길과 성벽을 가장 먼저 살펴요', '장사길과 겨울 양식을 가장 먼저 살펴요'], TROOP = [['착호갑사', '의승군'], ['이가의 닌자', '고카의 닌자'], ['소림의 무승', '무당의 검객'], ['바투루 용사', '팔기 우크신']];
  const on = (E, t, k) => (E.o || []).filter(o => o.k === k && o.till > t), lvW = (s, k) => s[WORKS[k][0]] || 0;
  const thr = (i, A, B) => CFG.HOT - (i === 1 ? CFG.SCOUT : 0) - (Math.max(A.wa || 0, B.wa || 0) > 0 ? CFG.FIRE : 0);   // 토벌령을 내리는 기세: 봉수대가 있으면 일찍 앎
  const workCost = (V, l) => CFG.WORK * (V.big ? 1.6 : V.small ? 0.7 : 1) * (1 + CFG.WORKUP * l);
  /* ---------- 10분마다: 토벌대가 길을 지키고, 끝난 공사를 올림 ---------- */
  function tick(E, W, t) {
    if (!E.o) return; const { vil } = W;
    E.o.forEach(o => {
      if (o.k === 'H' && o.till > t) { const r = GU.RID[o.a + '|' + o.b]; E.hot[r] = Math.max(0, E.hot[r] - CFG.HCUT / FO.HD / 6); }
      if (WORKS[o.k] && !o.ok && o.till <= t) { o.ok = 1; const s = vil(o.a), f = WORKS[o.k][0]; s[f] = Math.min(CFG.MAXW, (s[f] || 0) + 1); s.news.unshift([o.till, 'E', o.k, s[f]]); if (s.news.length > 12) s.news.length = 12; }
    });
    E.o = E.o.filter(o => o.till > t - CFG.SHOW * H);
  }
  /* ---------- 왕의 하루. c = 비용 배수(약한 나라는 싸게), P = folk.js power ---------- */
  function rule(E, W, t, rnd, i, c, P) {
    const { vil } = W, MK = window.GoRPGMarket, K = E.n[i], d = FO.dayNo(t), L = [], pers = PERS[i], mine = VS.filter(V => FO.natOf(V) === i), ar = {}; E.o = E.o || []; K.last = K.last || {}; K.sp = K.sp || [0, 0, 0, 0]; K.wk = K.wk || 0; K.fe = K.fe || 0;
    mine.forEach(V => { ar[V.id] = GU.around(E.hot, V.id); }); const tops = (A, f) => A.map(V => [f(V, vil(V.id)), V]).filter(x => x[0] != null).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]), best = (A, f) => tops(A, f)[0] || null;
    const put = (k, u, cost, sp, o, keep) => { if (o) L.push({ u: (k === 'H' ? u : u * (pers[k] || 1)) - CFG.REPEAT * E.o.filter(q => q.n === i && q.k === k && q.at > t - GD * 4).length, cost: Math.round(cost), sp, keep: keep || 0, o: Object.assign({ n: i, k, a: null, b: null, x: null, q: 0, w: 0 }, o) }); }, age = k => d - (K.last[k] == null ? -999 : K.last[k]);
    const run = on(E, t, 'H'); GU.ROAD.filter(r => FO.natOf(BY[r.a]) === i && E.hot[r.i] >= thr(i, vil(r.a), vil(r.b)) && !run.some(o => o.a === r.a && o.b === r.b)).sort((a, b) => E.hot[b.i] - E.hot[a.i]).slice(0, CFG.DAYN).forEach(r => put('H', CFG.HOTU[0] + CFG.HOTU[1] * E.hot[r.i], CFG.HCOST * c, 0, { a: r.a, b: r.b, w: Math.round(E.hot[r.i]) }, P.hun ? FO.CFG.RESERVE : 0));
    { const L3 = tops(mine, (V, s) => (s.g < 5 && ar[V.id] >= 42 && s.gold >= VL.cost(V, s.g) / 2 ? ar[V.id] - 14 * s.g : null)); for (const V of L3) { const s = vil(V.id); put('P', 30 + ar[V.id] - 40, VL.cost(V, s.g) / 2 * c, 0, { a: V.id, q: s.g + 1, w: Math.round(ar[V.id]) }); } }
    const busy = E.o.filter(o => o.n === i && WORKS[o.k] && o.till > t), site = busy.filter(o => o.x !== 'p');   // x = 'p' 는 모험가가 청한 공사 (deed.js)
    if (site.length < Math.min(CFG.SITES, 1 + Math.floor(K.wk / CFG.RICH))) {   // 큰 공사는 한 번에 하나, 공사 몫이 넉넉하면 셋까지
      const pick = (k, f, w) => { const L3 = tops(mine, (V, s) => (lvW(s, k) < CFG.MAXW && !busy.some(o => o.a === V.id) ? f(V, s) : null)); for (const V of L3) { const s = vil(V.id); put(k, 44 - (K.lw === k ? 14 : K.lx === k ? 12 : 0), workCost(V, lvW(s, k)) * c, 2, { a: V.id, q: lvW(s, k) + 1, w: Math.round(w(V, s)) }, -1); } };
      pick('T', (V, s) => ar[V.id] + 6 * s.hurt - 18 * (s.wa || 0) + (V.big ? 6 : 0), V => ar[V.id]); pick('R', (V, s) => -FO.days(s) - 18 * (s.re || 0), (V, s) => FO.days(s)); pick('B', (V, s) => s.pop / (1 + 2 * (s.br || 0)), (V, s) => s.pop);
    }
    { const V = best(mine, (V, s) => -VL.facs(V).reduce((a, [f]) => a + s[f], 0) / VL.facs(V).length - s.hun), s = vil(V.id), f = VL.facs(V).map(x => x[0]).sort((x, y) => s[x] - s[y])[0]; if (s[f] < VL.CFG.MAXLV) put('W', 36, VL.cost(V, s[f]) * c, 2, { a: V.id, x: f, q: s[f] + 1 }, CFG.KEEP); }
    {   // 재료: 기본 채집물이 가장 모자란 마을로, 가장 넉넉한 우리 나라 마을에서
      let m = CFG.LACK, V = null, k = ''; mine.forEach(U => VL.BASIC.forEach(q => { const r = W.stock(U, q, t) / MK.need(U, q); if (r < m) { m = r; V = U; k = q; } }));
      if (V) { let b = 1.1, U = null; mine.forEach(X => { const r = W.stock(X, k, t) / MK.need(X, k); if (r > b) { b = r; U = X; } }); if (U) { const n = Math.floor(Math.min(MK.need(V, k) * 0.5, W.stock(U, k, t) - 0.9 * MK.need(U, k))); if (n >= 5) put('M', 34 + 40 * (CFG.LACK - m), CFG.MAT * c, 1, { a: V.id, b: U.id, x: k, q: n, w: Math.round(m * 100) }); } }
    }
    { const ex = on(E, t, 'X').filter(o => o.n === i), L3 = ex.length >= CFG.TAXN ? [] : tops(mine, (V, s) => (s.hurt >= CFG.HURT && !ex.some(o => o.a === V.id) ? s.hurt : null)); for (const V of L3) put('X', 48, 0, 1, { a: V.id, w: Math.round(vil(V.id).hurt) }); }
    if (age('G') >= CFG.GAPG) { let g = -1; GU.LIST.forEach(x => { if (FO.natOf(BY[x.home]) === i && (g < 0 || E.g[x.i].cap < E.g[g].cap)) g = x.i; }); put('G', 33, CFG.ESC * c, 0, { a: GU.LIST[g].home, x: String(g) }); }
    if (age('F') >= CFG.GAPF && P.hot < CFG.FEASTHOT && !P.hun && K.fe >= CFG.FEAST * c) put('F', 70, CFG.FEAST * c, 3, { a: mine.find(V => FO.CAPITAL[V.name]).id, w: Math.round(P.hot) }, -2);
    if (d > 20 && age('C') >= CFG.GAPC) { const V = best(mine, (V, s) => (s.w + s.m + s.g < 4 ? -(s.w + s.m + s.g) - s.gold / 5000 - s.hun : null)); if (V) put('C', 32, 0, 3, { a: V.id, x: MIND[(MIND.indexOf(VL.mind(V, vil(V.id))[0]) + 1 + Math.floor(rnd() * 2)) % 3], w: 0 }); }
    if (age('S') >= CFG.GAPS) {   // 나라마다 하나뿐인 명령
      const MO = window.GoRPGMood, cap = mine.find(V => FO.CAPITAL[V.name]), q = CFG.SIGN[i], rel = E.dm && E.dm.rel, V = i === 0 ? best(mine, V => -MO.of(E, V.id).m) : i === 1 ? best(mine, (V, s) => -s.gold / (V.big ? 1.6 : V.small ? 0.7 : 1)) : i === 2 ? best(mine, (V, s) => -FO.days(s)) : cap, s = V && vil(V.id), j = i === 3 && rel ? (rel[3] <= rel[4] ? 3 : 4) : -1;
      if (V && (i < 3 || rel)) put('S', 50, CFG.SCOST * c, 1, { a: V.id, x: String(i), q: i === 2 ? Math.round(s.pop / 100 * q) : i === 3 ? j + 1 : q, w: Math.round(i === 0 ? MO.of(E, V.id).m : i === 1 ? s.gold : i === 2 ? FO.days(s) : rel[j]) });
    }
    let n = 0, hn = 0; const used = {}, seen = {}; L.sort((a, b) => b.u - a.u).forEach(q => {
      const o = q.o; if (seen[o.k] && !(o.k === 'H' && hn < 2 && o.w >= CFG.URGENT)) return; const f = q.keep === -1 ? (K.wk >= q.cost ? 'wk' : K.gold >= q.cost + CFG.KEEP * 2 ? 'gold' : '') : q.keep === -2 ? 'fe' : K.gold >= q.cost + q.keep ? 'gold' : ''; if (!f || (WORKS[o.k] ? used.w : n >= CFG.DAYN)) return; if (WORKS[o.k]) { used.w = 1; K.lx = K.lw; K.lw = o.k; } else n++; seen[o.k] = 1; if (o.k === 'H') hn++; if ('GFCS'.includes(o.k)) K.last[o.k] = d;
      K[f] -= q.cost; K.sp[q.sp] += q.cost; o.id = E.oid = (E.oid || 0) + 1; o.at = t; o.till = t + (CFG.LONG[o.k] || 0) * GD; o.hn = 0; o.top = ''; E.o.unshift(o); const s = vil(o.a);
      if (o.k === 'H') { K.army++; } else if (o.k === 'P') { s.gold -= Math.round(VL.cost(BY[o.a], s.g) / 2); s.g++; } else if (o.k === 'W') { s[o.x]++; K.work = (K.work || 0) + 1; } else if (WORKS[o.k]) K.work = (K.work || 0) + 1; else if (o.k === 'M') { W.oAdd(o.b, o.x, -o.q, t); W.oAdd(o.a, o.x, o.q, t); } else if (o.k === 'C') s.mi = o.x; else if (o.k === 'S') { if (i === 0) { const m = window.GoRPGMood.of(E, o.a); m.m = Math.min(100, m.m + o.q); } else if (i === 1) s.gold += o.q; else if (i === 2) { s.food += o.q; s.hun = Math.max(0, s.hun - 1); } else E.dm.rel[o.q - 1] = Math.min(100, E.dm.rel[o.q - 1] + CFG.SIGN[3]); }
      s.news.unshift([t, 'O', o.k, o.x, o.q, o.b]); if (s.news.length > 12) s.news.length = 12; if (E.stat) E.stat['명' + o.k] = (E.stat['명' + o.k] || 0) + 1;
    });
  }
  window.GoRPGKing = { CFG, WORKS, PERS, MINDSET, TROOP, on, thr, workCost, tick, rule, GD };
})();
