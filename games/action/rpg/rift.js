/* =========================================================
 * skillcom RPG — 살아가는 세상 9단계: 차원의 균열 · 나라 전쟁 · 군사 배치 · 재건 · 나라 사이의 관계
 *  선생님 2026-12-29 「요괴는 맵의 랜덤지역에 차원의 균열이 생기며 많은 요괴가 균열을 통해 넘어올 수 있게. 특정 시간이 지나면 다시 닫히게.
 *  요괴들은 근처 마을이나 도시를 공격하고 집이나 농장을 파괴하며 NPC를 죽일 수 있어(잡화점·대장간 등 특정 NPC는 안 죽음). 이장과 왕이 군사를 배치하여 방어. 침공이 끝날 때쯤 이장은 재건.
 *  다른 나라에서 쳐들어와도 마을을 부수거나 NPC를 죽이게. 나라 사이의 관계도는 무역, 방어협정에 영향을 주고 수도에서 확인」
 *  demon.js 다음, guildui.js 앞에서 부를 것. 나라 사이 점수(rel)와 동맹(ally)은 demon.js 의 것을 그대로 씀
 *
 *  싸움(raid) 하나 = { id, k 'r' 균열 · 'w' 전쟁, v 마을, n 그 마을의 나라, f 쳐들어온 나라(-1 요괴), st 균열이나 진영이 선 사냥터, need 적의 수, own 군사가 물리친 수, hunt 모험가, at, till, ok, hn, top, ru 부서진 만큼, dd 줄어든 주민 }
 *  마을(E.rf.v) = { s 군사, h 오늘 왕에게 받은 돈(-1 = 청했으나 못 받음), r 부서진 정도 0~70, d 다쳐서 누운 사람 0~60(%), t 마지막으로 다친 때, l 침공으로 줄어 아직 못 채운 주민 }
 *  침공을 받으면 마을 인구가 실제로 줄어듦 (선생님 12/29 16:14, 앞서 정한 「인구는 줄지 않음」을 바꿈). 집을 다 고치고 굶지 않으면 하루에 모자란 수의 8%씩 새 이웃이 이사 와 채움. 가게 사람들은 그대로
 *  ※ CFG 숫자를 고치면 gogo-work 작업도구/rpg_rift_v11_body.sql 도 같이 고칠 것
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, GU = window.GoRPGGuild, FO = window.GoRPGFolk, DM = window.GoRPGDemon, D = window.GoRPGData, VS = D.KOREA.VIL, BY = VL.BY, H = 3600e3, TEN = 6e5, PAIR = DM.PAIR;
  const CFG = {
    P: 0.2, PPW: 0.3, MAX: 6, LIFE: 60, MARCH: 20, N0: 75, N1: 85, NPW: 0.5, BIGP: 0.25, BIGK: 1.7, REST: 3,
    SOL: 40, SLOW: 0.75, SHI: 0.5, SBORD: 0.3, SMAX: 1.5, RECR: 0.25, SCOST: 10, SKEEP: 0.7, KMIN: 400, SQUIT: 0.15, POOR: 300, NPOOR: 1500,
    KILL: 0.85, KWA: 0.12, KG: 0.05, AID: 0.25, AIDPAY: 60, DIE: 0.05, RU: 7, DD: 5, WALL: 0.15, LOOT: 0.03, POP: 0.0024, BACK: 0.08, PMIN: 0.3, HOLD: 0.15, RMAX: 70, DMAX: 60,
    IRU: 0.7, IDD: 0.5, IFR: 18, IFD: 10, FIX: 0.4, FIXPOOR: 0.15, FCOST: 28, HEAL: 6, HELPN: 4000,
    WREL: 28, WARP: 0.3, WLEN: 2, WREST: 16, WCOST: 300, WMIN: 200, WN0: 140, WN1: 120, WLIFE: 90, WMARCH: 30, WGAP: 60, WGAPR: 60, WAFTER: 36, WPAY: 0.1, WMEND: 0.5, FOE: 8,
    EVP: 0.4, CUT: 20, THAW: 3, TAX: 38, TAXR: 0.15, GOOD: 60, GOODR: 1.05, ALLYR: 1.08, TREL: 0.3, TMAX: 1.5, HELP: 20, SHOW: 24
  };
  // 두 나라 사이에 생기는 일: [번호, 사이가 바뀌는 점수, 이름]. 하루에 짝마다 EVP 의 확률로 하나
  const EVT = [[8, '사신이 오가며 선물을 나누었어요'], [6, '바다에서 표류한 어부를 돌려보내 주었어요'], [10, '함께 큰 장터를 열었어요'], [-12, '국경에서 군사들끼리 시비가 붙었어요'], [-9, '몰래 물건을 빼돌리다 들켰어요'], [-11, '해적이 바닷가 마을을 털고 달아났어요'], [-8, '사신을 홀대했다는 소문이 퍼졌어요']];
  const pairOf = DM.pairOf, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), okF = id => { const M = BY[id]; return !!(M && M.kind === 'field' && !M.boss && !M.ship && M.mon); };
  const size = V => (FO.CAPITAL[V.name] ? 4 : V.big ? 1.6 : V.small ? 0.6 : 1), full = V => CFG.SOL * size(V), royal = V => !!V.big || !!FO.CAPITAL[V.name];   // royal = 왕이 군사를 두는 도시와 수도
  /* 균열이 열릴 수 있는 사냥터와 거기서 가까운 마을 */
  // 합친 사냥터는 합치기 전 번호로 펼쳐서 셈 (서버의 표 rpg_rspot 과 같은 순서와 같은 마을) → 번호만 대표 번호로 적음 (bigmap.js)
  const SPOT = []; GU.ROAD.forEach(r => { const H = BY[r.S[0]], fw = (H.parts ? H.parts[0] : H).prev === r.a, S0 = r.S.flatMap(s => { const P = BY[s].parts; return P ? (fw ? P : P.slice().reverse()) : [BY[s]]; }), m = (S0.length - 1) / 2; S0.forEach((M, i) => { if (!M.boss && !M.ship && M.mon) SPOT.push([D.sid(M.id), i < m || (i === m && r.i % 2) ? r.a : r.b]); }); });
  const CAMP = {}; SPOT.forEach(([s, v]) => (CAMP[v] = CAMP[v] || []).push(s));   // 마을 → 적이 진을 치는 사냥터
  /* 국경: 나라를 잇는 길에서 몇 마을 안쪽인지. 일본과 명나라는 바로 이어진 길이 없어 바닷길로 건너옴 */
  const EDGE = PAIR.map(() => ({}));
  { const id = n => (VS.find(v => v.name === n) || {}).id, seeds = PAIR.map(() => new Set()); GU.ROAD.forEach(r => { const a = FO.natOf(BY[r.a]), b = FO.natOf(BY[r.b]); if (a !== b) { const s = seeds[pairOf(a, b)]; s.add(r.a); s.add(r.b); } }); ['이즈하라', '적산 법화원', '임해'].forEach(n => { if (id(n)) seeds[1].add(id(n)); }); seeds[DM.NOWAR].clear();   // 일본과 건주여진은 땅이 멀어 전쟁은 하지 않음 (바다 건너 사신만)
   
    seeds.forEach((S, j) => { let L = [...S]; L.forEach(v => { EDGE[j][v] = 0; }); for (let h = 1; h <= 3; h++) { const N = []; L.forEach(v => (GU.ADJ[v] || []).forEach(r => { const R = GU.ROAD[r], w = R.a === v ? R.b : R.a; if (EDGE[j][w] == null && FO.natOf(BY[w]) === FO.natOf(BY[v]) && PAIR[j].includes(FO.natOf(BY[w]))) { EDGE[j][w] = h; N.push(w); } })); L = N; } }); }
  /* ---------- 나라 사이가 장사에 주는 영향: 0 끊김 · 0.85 관세 · 1 보통 · 1.05 우대 · 1.08 동맹 ---------- */
  const trade = (M, war, a, b) => { if (a === b || !M) return 1; const j = pairOf(a, b); if (war && war.j === j) return 0; const r = M.rel[j]; return M.ally[j] ? CFG.ALLYR : r < CFG.CUT ? 0 : r < CFG.TAX ? 1 - CFG.TAXR : r >= CFG.GOOD ? CFG.GOODR : 1; };
  const tradeOf = (E, u, v) => trade(E.dm, E.rf && E.rf.war, FO.natOf(BY[u]), FO.natOf(BY[v]));
  function arrived(E, u, v, rev) {   // 마차가 닿음: 관세는 받는 나라의 금고로, 오간 장사는 사이를 좋게 함. 돌려주는 값 = 상단이 받는 돈
    const a = FO.natOf(BY[u]), b = FO.natOf(BY[v]); if (a === b || !E.dm) return rev; const j = pairOf(a, b), k = tradeOf(E, u, v); if (E.rf) E.rf.tv[j] = (E.rf.tv[j] || 0) + 1; if (k >= 1) return rev * k; const t = rev * CFG.TAXR; if (E.n) E.n[b].gold += t; if (E.stat) E.stat.관세 = (E.stat.관세 || 0) + t; return rev - t;
  }
  /* ---------- 셈: 10분마다 ---------- */
  const seed = (E, t) => { const R = E.rf = { id: 0, raid: [], day: FO.dayNo(t), war: null, tr: PAIR.map(() => 0), tv: PAIR.map(() => 0), news: [], v: {} }; VS.forEach(V => { R.v[V.id] = { s: Math.round(full(V) * 0.85), r: 0, d: 0 }; }); return R; };
  const st0 = (R, v) => R.v[v] || (R.v[v] = { s: Math.round(full(BY[v]) * 0.85), r: 0, d: 0 });
  // 군사를 얼마나 둘지: 둘레 요괴 기세가 높을수록, 싸우는 나라와 맞닿을수록 많이
  const want = (E, V) => { const w = E.rf.war, e = w && EDGE[w.j][V.id] != null ? CFG.SBORD : 0; return Math.round(full(V) * Math.min(CFG.SMAX, CFG.SLOW + CFG.SHI * clamp((GU.around(E.hot, V.id) - 20) / 50, 0, 1) + e)); };
  const mass = V => Math.pow(size(V), 0.8);   // 쳐들어오는 적의 수: 큰 마을일수록 많이
  const big = I => I.need >= 200 * mass(BY[I.v]);   // 큰 균열 · 큰 군대: 마을 군사만으로는 막기 어려움
  function hurt(E, W, I, V, ru, dd, k, t) {   // 부서지고, 빼앗기고, 다치고, 주민이 줄어듦
    const R = E.rf, x = st0(R, V.id), s = W.vil(V.id), wall = 1 - CFG.WALL * (s.wa || 0), r0 = x.r, d0 = x.d; x.r = Math.min(CFG.RMAX, x.r + ru * wall); x.d = Math.min(CFG.DMAX, x.d + dd * wall); s.gold *= 1 - CFG.LOOT * k; if (s.food) s.food *= 1 - CFG.LOOT * k;
    if (x.d > d0) x.t = t; const p = Math.max(0, Math.min((s.pop || 0) * CFG.POP * dd * wall, (s.pop || 0) - FO.BASE[V.id] * CFG.PMIN)); if (p) { s.pop -= p; x.l = (x.l || 0) + p; } if (I) { I.ru = (I.ru || 0) + x.r - r0; I.dd = (I.dd || 0) + p; } if (E.stat) E.stat.인구잃음 = (E.stat.인구잃음 || 0) + p; return x;
  }
  function tick(E, W, t, rnd) {
    if (!E.n || !E.dm) return; const R = E.rf || seed(E, t); while (R.tr.length < PAIR.length) { R.tr.push(0); R.tv.push(0); } const M = E.dm, day = FO.dayNo(t), stat = (k, n) => { if (E.stat) E.stat[k] = (E.stat[k] || 0) + (n || 1); }, news = a => { R.news.unshift([t, ...a]); if (R.news.length > 16) R.news.length = 16; }, vnews = (v, a) => { const n = W.vil(v).news; n.unshift([t, ...a]); if (n.length > 12) n.length = 12; };
    const live = R.raid.filter(x => x.ok == null), busy = v => live.some(x => x.v === v) || M.inv.some(x => x.ok == null && x.v === v);
    const open = (k, v, st, f, need, life) => { const V = BY[v], o = { id: ++R.id, k, v, n: FO.natOf(V), f, st, need: Math.round(need), own: 0, hunt: 0, at: t, till: t + life * 6e4, ok: null, hn: 0, top: '', ru: 0, dd: 0 }; R.raid.unshift(o); live.push(o); news(['o', k, v, f, o.need, st]); vnews(v, ['ro', k, f, o.need]); stat(k === 'r' ? '균열' : '출병'); return o; };
    /* 싸움 */
    live.forEach(I => {
      const V = BY[I.v], s = W.vil(I.v), x = st0(R, I.v), march = (I.k === 'r' ? CFG.MARCH : CFG.WMARCH) * 6e4; let L = I.need - I.own - I.hunt;
      if (L > 0 && t - I.at >= march) {
        const al = PAIR.map((p, j) => (p.includes(I.n) && M.ally[j] ? DM.other(j, I.n) : -1)).filter(n => n >= 0 && n !== I.f && E.n[n].gold >= CFG.NPOOR), k = x.s * CFG.KILL * (0.8 + 0.4 * rnd()) * (1 + CFG.KWA * (s.wa || 0) + CFG.KG * s.g) * (1 + CFG.AID * al.length); al.forEach(n => { E.n[n].gold -= CFG.AIDPAY; if (E.n[n].sp) E.n[n].sp[0] += CFG.AIDPAY; });
        I.own += Math.min(L, k); x.s = Math.max(0, x.s - L * CFG.DIE * (1 - CFG.WALL * (s.wa || 0))); L = I.need - I.own - I.hunt; if (L > 0) { const q = L / I.need; hurt(E, W, I, V, CFG.RU * q, CFG.DD * q, q, t); }
      }
      if (L <= 0) close(E, W, I, true, t); else if (I.till <= t) close(E, W, I, L <= I.need * CFG.HOLD, t);
    });
    M.inv.forEach(I => { if (I.ok == null && t - I.at >= H) { const q = Math.max(0, 1 - (I.own + I.aid + I.hunt) / I.need), x = st0(R, I.v); hurt(E, W, null, BY[I.v], CFG.IRU * q * (1 - 0.5 * Math.min(1, x.s / full(BY[I.v]))), CFG.IDD * q, 0, t); x.s = Math.max(0, x.s - q * 0.5); } else if (I.ok === false && !I.rf) { I.rf = 1; hurt(E, W, null, BY[I.v], CFG.IFR, CFG.IFD, 1, t); } });   // 요괴왕의 본대가 쳐들어온 마을
    R.raid = R.raid.filter(x => x.ok == null || x.till > t - CFG.SHOW * H);
    /* 균열이 열림 */
    if (R.raid.filter(x => x.ok == null && x.k === 'r').length < CFG.MAX && rnd() < CFG.P + CFG.PPW * M.pw / 100) for (let i = 0; i < 4; i++) { const [st, v] = SPOT[Math.floor(rnd() * SPOT.length)]; if (busy(v) || R.raid.some(x => x.v === v && x.till > t - CFG.REST * H)) continue; open('r', v, st, -1, (CFG.N0 + CFG.N1 * rnd() + CFG.NPW * M.pw) * mass(BY[v]) * (rnd() < CFG.BIGP ? CFG.BIGK : 1), CFG.LIFE); break; }
    /* 전쟁: 한쪽이 군사를 보냄 */
    if (R.war) { const w = R.war; if (w.till <= t) peace(E, t, news, stat); else if (w.next <= t && !live.some(x => x.k === 'w' && x.ok == null)) {
      w.next = t + (CFG.WGAP + CFG.WGAPR * rnd()) * 6e4; const f = rnd() < 0.62 ? w.a : w.b, n = f === w.a ? w.b : w.a, K = E.n[f];
      if (K.gold >= CFG.WCOST + CFG.WMIN) { const L = Object.keys(EDGE[w.j]).filter(v => FO.natOf(BY[v]) === n && CAMP[v] && !busy(v)).map(v => [(4 - EDGE[w.j][v]) * (0.4 + rnd()) - st0(R, v).r / 25, v]).sort((a, b) => b[0] - a[0]); if (L.length) { const v = L[0][1], C = CAMP[v]; K.gold -= CFG.WCOST; if (K.sp) K.sp[0] += CFG.WCOST; open('w', v, C[Math.floor(rnd() * C.length)], f, (CFG.WN0 + CFG.WN1 * rnd()) * mass(BY[v]), CFG.WLIFE); } } } }
    /* 재건: 싸움이 끝나 갈 때부터 이장이 고치기 시작. 돈이 모자라면 나라가 돕고, 그것도 없으면 손으로 천천히 */
    VS.forEach(V => { const x = st0(R, V.id); if (!x.r && !x.d) return; const b = live.find(q => q.v === V.id && q.ok == null); if (b ? b.till - t > TEN : busy(V.id)) return; const s = W.vil(V.id), K = E.n[FO.natOf(V)];
      if (x.r > 0) { const c = Math.round(CFG.FCOST * CFG.FIX * VL.cost(V, 0) / VL.CFG.COST); let f = CFG.FIXPOOR; if (s.gold >= c + CFG.POOR) { s.gold -= c; f = CFG.FIX; } else if (K.gold >= CFG.HELPN) { K.gold -= c; if (K.sp) K.sp[1] += c; f = CFG.FIX; } x.r = Math.max(0, x.r - f); } if (x.d && t - (x.t || 0) >= CFG.HEAL * H) x.d = 0; if (!x.r && !x.d) { vnews(V.id, ['rb']); stat('재건'); } });
    if (R.day === day) return; R.day = day;
    /* 하루: 군사 모으기 → 나라 사이 */
    // 유지비는 군사 수만큼. 이장이 마을 세금(마을 금고)으로 내고, 모자라면 왕에게 도움을 청함. 왕도 못 도우면 새로 뽑지 못하고 군사가 떠남 (선생님 12/29)
    VS.forEach(V => {
      const x = st0(R, V.id), T = want(E, V), s = W.vil(V.id), K = E.n[FO.natOf(V)], h0 = x.h || 0; let n = x.s > T * 1.15 ? -Math.ceil((x.s - T) * 0.2) : Math.min(Math.max(0, T - x.s), Math.ceil(full(V) * CFG.RECR));
      const c = x.s * CFG.SKEEP + Math.max(0, n) * CFG.SCOST, pay = Math.min(c, Math.max(0, s.gold - CFG.POOR)); let sh = c - pay, back = 0; s.gold -= pay; x.h = 0;
      if (sh >= 1) { const g = Math.min(sh, Math.max(0, K.gold - CFG.KMIN)); K.gold -= g; if (K.sp) K.sp[0] += g; sh -= g; x.h = g >= 1 ? Math.round(g) : -1; }
      if (sh >= 1) { const q = Math.min(Math.max(0, n), Math.ceil(sh / CFG.SCOST)); n -= q; sh -= q * CFG.SCOST; if (sh < 0) back = -sh; else if (sh >= 1) n -= Math.ceil(x.s * CFG.SQUIT); s.gold += back; }
      if (x.l && x.r < 1 && s.hun < 1) { const g = Math.min(x.l, Math.max(1, x.l * CFG.BACK)); s.pop += g; x.l -= g; if (E.stat) E.stat.인구돌아옴 = (E.stat.인구돌아옴 || 0) + g; }   // 새 이웃이 이사 옴
      x.s = Math.max(0, x.s + n); if (x.h && !h0) vnews(V.id, ['rk', x.h]); if (E.stat) { E.stat.군비 = (E.stat.군비 || 0) + c; if (x.h) E.stat[x.h > 0 ? '왕도움' : '도움못받음'] = (E.stat[x.h > 0 ? '왕도움' : '도움못받음'] || 0) + 1; }
    });
    R.tv.forEach((n, j) => { M.rel[j] = Math.min(100, M.rel[j] + Math.min(CFG.TMAX, n * CFG.TREL)); R.tv[j] = 0; });
    PAIR.forEach((p, j) => { if (R.war && R.war.j === j || rnd() >= CFG.EVP) return; const k = Math.floor(rnd() * EVT.length); M.rel[j] = clamp(M.rel[j] + EVT[k][0], 0, 100); news(['m', j, k]); });
    if (M.rel[DM.NOWAR] < CFG.CUT) M.rel[DM.NOWAR] += CFG.THAW;   // 전쟁이 없는 짝(일본·건주여진)은 휴전으로 풀릴 일이 없어, 무역이 끊긴 채 오래 가지 않게
    if (!R.war) { const j = PAIR.map((_, i) => i).filter(q => q !== DM.NOWAR && M.rel[q] < CFG.WREL && !M.ally[q] && R.tr[q] <= day).sort((a, b) => M.rel[a] - M.rel[b])[0]; if (j != null && rnd() < CFG.WARP) { const P = FO.power(E, W.vil), [a, b] = PAIR[j], z = P[a].score + rnd() * 20 >= P[b].score + rnd() * 20; R.war = { j, a: z ? a : b, b: z ? b : a, at: t, till: t + CFG.WLEN * FO.HD * H, next: t + 6e5, wa: 0, wb: 0 }; M.rel[j] = Math.max(0, M.rel[j] - CFG.FOE); news(['w', R.war.a, R.war.b]); stat('전쟁'); } }
  }
  function close(E, W, I, ok, t) {
    const R = E.rf, s = W.vil(I.v); I.ok = ok; I.till = Math.min(I.till, t); I.ru = Math.round((I.ru || 0) * 10) / 10; R.news.unshift([t, 'e', I.k, I.v, I.f, ok ? 1 : 0, Math.round(I.ru), Math.round(I.dd)]); if (R.news.length > 16) R.news.length = 16; s.news.unshift([t, 're', I.k, I.f, ok ? 1 : 0, Math.round(I.ru), Math.round(I.dd)]); if (s.news.length > 12) s.news.length = 12;
    if (I.k === 'w' && R.war) { const f = ok ? I.n : I.f; if (f === R.war.a) R.war.wa++; else R.war.wb++; } if (!ok) s.hurt = (s.hurt || 0) + 2; if (E.stat) { const k = (I.k === 'r' ? '균열' : '전투') + (ok ? '막음' : '당함'); E.stat[k] = (E.stat[k] || 0) + 1; }
  }
  function peace(E, t, news, stat) {   // 휴전: 진 나라가 금고의 10%를 물어 주고, 한동안 다시 싸우지 않음
    const R = E.rf, w = R.war, M = E.dm, win = w.wa === w.wb ? -1 : w.wa > w.wb ? w.a : w.b, lose = win < 0 ? -1 : win === w.a ? w.b : w.a; let g = 0; if (win >= 0) { g = Math.round(E.n[lose].gold * CFG.WPAY); E.n[lose].gold -= g; E.n[win].gold += g; } M.rel[w.j] = Math.max(M.rel[w.j], CFG.WAFTER); R.tr[w.j] = FO.dayNo(t) + CFG.WREST; news(['p', w.a, w.b, win, g]); R.war = null; stat('휴전');
  }
  /* ---------- 이 기기의 세상 ---------- */
  const loc = {
    get(E) { const R = E.rf; if (!R) return null; const v = {}; VS.forEach(V => { const x = st0(R, V.id); v[V.id] = [Math.round(x.s), Math.round(x.r), Math.round(x.d), x.h || 0, Math.round(x.l || 0)]; }); return { raid: R.raid.slice(0, 40).map(x => Object.assign({}, x, { own: Math.round(x.own), dd: Math.round(x.dd || 0) })), v, war: R.war, tr: R.tr, tv: R.tv, news: R.news, my: E.rfh || {} }; },
    hit(E, W, id, n) { const I = E.rf && E.rf.raid.find(x => x.id === id); if (!I || I.ok != null || I.till <= Date.now()) return { no: 'end' }; const h = E.rfh = E.rfh || {}, was = h[id] || 0, out = { id, n: (h[id] = was + n) }; I.hunt += n; I.hn = 1; I.top = '나'; if (I.own + I.hunt >= I.need) close(E, W, I, true, Date.now()); out.got = Math.round(I.own + I.hunt); out.ok = I.ok; if (was < CFG.HELP && out.n >= CFG.HELP) { E.merit = E.merit || {}; out.merit = E.merit[I.n] = (E.merit[I.n] || 0) + 1; out.nat = I.n; } return out; }
  };
  window.GoRPGRift = { CFG, EVT, SPOT, CAMP, EDGE, big, size, full, royal, trade, tradeOf, arrived, want, tick, close, loc };
})();
