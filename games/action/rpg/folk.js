/* =========================================================
 * skillcom RPG — 스스로 살아가는 마을 2단계: 주민 · 식량 · 계절 · 나라 살림 (선생님 2026-12-27)
 *  「농업·수산업·수렵 기능도, 사람들이 굶는지 아닌지도 판단해서 인구수를 파악」 「마을이 힘들면 왕이 나서서 도와주기도」 「세 나라가 한쪽이 우세하지 않게」
 *  「이장이나 왕은 세금으로 무엇을 할지」 → 이장 = 곡식 사기 · 토벌 · 시설 / 왕 = 구휼 · 명령(king.js)
 *  guild.js 다음에 부를 것
 *
 *  실제 6시간 = 게임 하루(선생님 12/27) · 한 해 360일(실제 90일) · 봄부터 석 달씩. step 은 실제 1시간마다 부르지만 주민·구휼·왕의 명령은 게임 하루에 한 번
 *  식량(섬): 100명이 하루에 1섬. 농사는 가을, 고기잡이는 여름, 사냥은 겨울에 많이 남. 창고에는 STORE 날치까지
 *  굶으면 주민이 이웃 마을로 이사하고(죽는 이야기는 넣지 않음), 넉넉하면 조금씩 늘어남
 *  ※ CFG 숫자를 고치면 gogo-work 작업도구/rpg_guild_v2_body.sql 도 같이 고칠 것 (두 곳이 같은 셈법)
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, VL = window.GoRPGVillage, R = window.GoRPGRegion, GU = window.GoRPGGuild, BY = VL.BY, VS = KR.VIL, H = 3600e3, KG = () => window.GoRPGKing;
  const CFG = {
    FERT: 0.84, STORE: 120, THIN: 20, THINK: 0.8, GROW: 0.002, ROOM: 1.5, LEAVE: 0.012, MOVE: 0.7, FULL: 1.7, LOW: 15, SELL: 45, BUY: 20, PRICE: 30, SPEND: 0.5,
    AID: 3, AIDDAY: 15, AIDKEEP: 40, RESERVE: 2500, COURT: 0.004, GAP: 1.1, CHEAP: 0.7, DEAR: 1.15, HOTCUT: 0.25,
    PEOPLE: [1, 1.2, 1.4, 0.3]   // 나라 백성 수의 비: 명나라 > 일본 > 조선 (선생님 12/28) > 건주여진 (마을 20곳, 12/30)
  };
  const NAT = [['kr', '조선', '왕'], ['jp', '일본', '왕'], ['cn', '명나라', '황제'], ['ju', '건주여진', '칸']], CAPITAL = { 한양: 'kr', 교토: 'jp', 북경: 'cn', 심양: 'ju' }, natOf = V => (V.nat === 'jp' ? 1 : V.nat === 'cn' ? 2 : V.nat === 'ju' ? 3 : 0), TURN = [0, 120, 240, 60];   // TURN 큰 풍년이 도는 차례
  /* ---------- 달력 ---------- */
  const T0 = Date.UTC(2026, 11, 26, 15), HD = 6, hourNo = t => Math.floor((t - T0) / H), dayNo = t => Math.floor(hourNo(t) / HD), SEASON = ['봄', '여름', '가을', '겨울'];
  const cal = t => { const d = dayNo(t), y = Math.floor(d / 360), n = d - y * 360; return { y: y + 1, m: Math.floor(n / 30) + 1, d: n % 30 + 1, s: Math.floor(n / 90), n }; };
  const swing = (n, top, a) => 1 + a * Math.cos(2 * Math.PI * (n - top) / 360), YEAR = [n => swing(n, 225, 0.6), n => swing(n, 135, 0.25), n => swing(n, 315, 0.3)];   // 농사 · 고기잡이 · 사냥
  const harvest = (vn, nat, h) => { const s = (p, q) => Math.sin(2 * Math.PI * (h / p + q / 360)); return 1 + 0.28 * s(240, (vn * 47) % 360) + 0.16 * s(97, (vn * 83) % 360) + 0.1 * s(500, TURN[nat]); };   // 마을마다 다른 풍년과 흉년 + 나라마다 차례로 도는 큰 흐름
  /* ---------- 마을마다: 보통 때 주민 수와 먹을 것이 나는 곳 [농사, 고기잡이, 사냥] ---------- */
  const LAND = { field: [3, 0, 0.3], wet: [2, 1.6, 0], forest: [1, 0, 1.8], mount: [0.6, 0, 1.5], cave: [0.5, 0, 0.8], volcano: [0.6, 0, 0.6], war: [1.4, 0, 0.4], snow: [0.3, 0.4, 2], sea: [0.6, 2.8, 0], sand: [0.7, 0, 0.6], ruin: [1.2, 0, 0.5] };
  const JOBF = { 농부: [2, 0, 0], 어부: [0, 2, 0], 사냥꾼: [0, 0, 2], 목동: [0.6, 0, 1.2], 나무꾼: [0, 0, 0.8], 약초꾼: [0.4, 0, 0.6] };
  const BASE = {}, FOOD = {};
  {
    const raw = VS.map((V, i) => (V.big ? 2600 : V.small ? 220 : 900) * (0.8 + ((i * 37) % 41) / 100) * (CAPITAL[V.name] ? 2.5 : 1)), sum = NAT.map(() => 0), made = NAT.map(() => 0); VS.forEach((V, i) => { sum[natOf(V)] += raw[i]; });
    VS.forEach((V, i) => {   // 마을 수가 달라도 세 나라의 백성은 정한 비(PEOPLE)로
      BASE[V.id] = Math.round(raw[i] * CFG.PEOPLE[natOf(V)] * sum[0] / sum[natOf(V)] / 10) * 10; const L = R.local(V), a = [0, 1, 2].map(j => L.reduce((s, m) => s + LAND[R.traitOf(m)][j], L.length ? 0 : [1, 0.3, 0.5][j]) / Math.max(1, L.length) + ((JOBF[V.job] || [])[j] || 0)), n = a[0] + a[1] + a[2];
      const f = Math.min(1.3, Math.max(0.8, 0.7 + n * 0.12)) * (V.big ? 0.85 : V.small ? 1.2 : 1); FOOD[V.id] = a.map(x => x / n * f); made[natOf(V)] += BASE[V.id] * f;
    });
    const tot = NAT.map(() => 0); VS.forEach(V => { tot[natOf(V)] += BASE[V.id]; }); VS.forEach(V => { const n = natOf(V); FOOD[V.id] = FOOD[V.id].map(x => +(x * CFG.FERT * tot[n] / made[n]).toFixed(3)); });
  }
  const eat = s => s.pop / 100, days = s => s.food / Math.max(0.01, eat(s));
  // 오늘 나는 먹을 것 [농사, 고기잡이, 사냥]
  const crop = (V, s, h, hot) => { const n = ((h % 360) + 360) % 360, k = BASE[V.id] / 100 * Math.pow(s.pop / BASE[V.id], 0.6) * harvest(VL.VN[V.id], natOf(V), h) * (1 - CFG.HOTCUT * Math.max(0, (hot - 50) / 50)) * (1 + 0.04 * s.w), re = 1 + 0.05 * (s.re || 0), y = window.GoRPGLife.yieldOf(V, h); return FOOD[V.id].map((f, j) => f * YEAR[j](n) * k * (j ? 1 : re * window.GoRPGLand.farm(V, s, h)) * y[j]); };   // y = 그날 날씨 (life.js)
  const MOOD = [['굶주림', '먹을 것이 없어 이웃 마을로 떠나는 사람이 있어요', '#FF6B6B'], ['빠듯함', '하루 두 끼를 죽으로 때워요', '#FF9F45'], ['보통', '세 끼는 거르지 않아요', '#FFD23F'], ['넉넉함', '창고에 곡식이 쌓여 있어요', '#7CF0A0']], moodOf = s => (s.hun >= 1 ? 0 : days(s) < 12 ? 1 : days(s) < 50 ? 2 : 3);
  // 주민이 하는 일 (보여 주기): 일하는 사람은 100명 가운데 58명
  function jobs(V, s) { const F = FOOD[V.id], f = F[0] + F[1] + F[2], w = s.pop * 0.58, r = 0.7 - 0.12 * (V.big ? 1 : 0), o = [['농부', r * F[0] / f], ['어부', r * F[1] / f], ['사냥꾼', r * F[2] / f], ['채집꾼과 광부', 0.12 + 0.01 * s.w], ['장사꾼', 0.07 + 0.01 * s.m], ['장인', 0.06 + 0.01 * s.f], [['포졸', '도신', '포쾌', '우크신'][natOf(V)], 0.03 + 0.01 * s.g]], z = o.reduce((a, x) => a + x[1], 0); return o.map(([n, x]) => [n, Math.round(w * x / z)]).filter(x => x[1] > 0); }
  /* ---------- 처음 ---------- */
  function start(E, vil) { VS.forEach((V, i) => { const s = vil(V.id); if (s.pop) return; s.pop = Math.round(BASE[V.id] * (0.92 + (i * 13 % 17) / 100)); s.food = Math.round(eat(s) * (40 + i * 29 % 40)); s.hun = 0; s.tx0 = s.tax; }); if (!E.n) E.n = []; while (E.n.length < NAT.length) E.n.push({ gold: 6000, news: [], aid: 0, army: 0 }); }
  /* ---------- 나라 견주기: 백성 35 · 마을 25 · 안전 20 · 곡식 20 ---------- */
  function power(E, vil) {
    const o = NAT.map(() => ({ pop: 0, base: 0, v: 0, lv: 0, hot: 0, r: 0, food: 0, hun: 0 }));
    VS.forEach(V => { const s = vil(V.id), a = o[natOf(V)]; a.pop += s.pop; a.base += BASE[V.id]; a.v++; a.lv += (s.w + s.m + s.g + s.f) / 4; a.food += s.food; if (s.hun >= 1) a.hun++; });
    GU.ROAD.forEach(r => { const a = o[natOf(BY[r.a])]; a.hot += E.hot[r.i]; a.r++; });
    o.forEach(a => { a.lv /= a.v; a.hot /= a.r; a.days = a.food / (a.pop / 100); a.score = 35 * a.pop / a.base + 25 * (1 + a.lv) / 3 + 20 * (120 - a.hot) / 70 + 20 * Math.min(1.5, (30 + a.days) / 90); }); return o;
  }
  /* ---------- 실제 1시간 ---------- */
  function step(E, W, t, rnd) {
    const { vil } = W, h = dayNo(t), vnews = (v, a) => { const n = vil(v).news; n.unshift(a); if (n.length > 12) n.length = 12; }, nnews = (i, a) => { const n = E.n[i].news; n.unshift(a); if (n.length > 10) n.length = 10; };
    start(E, vil);
    const nd = E.day !== h; if (nd) VS.forEach(V => {   // 하루가 바뀌면: 거두기 → 먹기 → 곡식 사기 → 굶으면 이사
      const s = vil(V.id), e = eat(s); s.food += crop(V, s, h, GU.around(E.hot, V.id)).reduce((a, x) => a + x, 0) - e * (days(s) < CFG.THIN ? CFG.THINK : 1);   // 곡식이 적으면 죽으로 아껴 먹음
      if (days(s) < CFG.LOW && s.gold > 100) {   // 이장이 이웃 마을에서 곡식을 사 옴
        let b = null, bv = 0; VL.near(V.id).forEach(([u, hop]) => { const q = days(vil(u)) - 10 * hop; if (days(vil(u)) > CFG.SELL && q > bv) { bv = q; b = u; } });
        if (b) { const S = vil(b), MO = window.GoRPGMood, pr = (MO.price(s) + MO.price(S)) / 2, n = Math.floor(Math.min(e * CFG.BUY, S.food - eat(S) * (CFG.SELL - 10), s.gold * CFG.SPEND / pr)); if (n > 0) { s.food += n; S.food -= n; s.gold -= n * pr; S.gold += n * pr; vnews(V.id, [t, 'q', n, b]); if (E.stat) E.stat.grain = (E.stat.grain || 0) + 1; } }
      }
      if (s.food < 0) {
        const sh = Math.min(1, -s.food / e), out = s.pop * CFG.LEAVE * sh; s.food = 0; if (s.hun < 1 && s.hun + sh * 2 >= 1) vnews(V.id, [t, 'H']); s.hun = Math.min(10, s.hun + sh * 2); s.pop -= out;
        const N = VL.near(V.id).filter(x => vil(x[0]).hun < 1 && vil(x[0]).pop < BASE[x[0]] * CFG.FULL).sort((x, y) => days(vil(y[0])) - days(vil(x[0])))[0]; if (N) vil(N[0]).pop += out * CFG.MOVE;
      } else { s.hun = Math.max(0, s.hun - 0.5); s.food = Math.min(s.food, e * CFG.STORE); s.pop += s.pop * CFG.GROW * (1 - s.pop / (BASE[V.id] * CFG.ROOM)) * (days(s) > 20 ? 1 : 0.3); }
      s.pop = Math.max(BASE[V.id] * 0.1, s.pop);
    });
    E.day = h; if (nd) { window.GoRPGLife.day(E, W, t, h); window.GoRPGSect.day(E, W, t, h); window.GoRPGMood.day(E, W, t, h, rnd); window.GoRPGLand.day(E, W, t, h); }   // 일꾼의 은퇴와 견습, 이장의 임기 (life.js) · 문파와 세력의 하루 (sect.js) · 민심과 민란, 나라 세율 (mood.js)
    // 왕: 굶는 마을 돕기 → 그날의 명령. 약한 나라는 싸게, 센 나라는 비싸게
    const P = power(E, vil), hi = Math.max(...P.map(a => a.score)), lo = Math.min(...P.map(a => a.score));
    E.n.forEach((K, i) => {
      const k = hi / lo > CFG.GAP ? (P[i].score === lo ? CFG.CHEAP : P[i].score === hi ? CFG.DEAR : 1) : 1, need = !nd ? [] : VS.filter(V => natOf(V) === i && vil(V.id).hun >= 1).sort((a, b) => vil(b.id).hun - vil(a.id).hun).slice(0, CFG.AID);
      need.forEach(V => {
        const s = vil(V.id), from = (mine) => { let b = null, bd = CFG.AIDKEEP + 10; VS.forEach(U => { if ((natOf(U) === i) !== mine) return; const d = days(vil(U.id)); if (d > bd) { bd = d; b = U; } }); return b; }, U = from(true) || from(false); if (!U) return; const S = vil(U.id), pr = CFG.PRICE * k;
        const n = Math.floor(Math.min(eat(s) * CFG.AIDDAY, S.food - eat(S) * CFG.AIDKEEP, K.gold / pr)); if (n < 1) return; K.gold -= n * pr; if (K.sp) K.sp[1] += n * pr; S.gold += n * pr; S.food -= n; s.food += n; s.hun = Math.max(0, s.hun - 1); K.aid++; vnews(V.id, [t, 'k', n, U.id]); nnews(i, [t, 'k', V.id, n, U.id]); if (E.stat) E.stat.aid = (E.stat.aid || 0) + 1;
      });
      if (nd) KG().rule(E, W, t, rnd, i, k, P[i]);   // 왕의 명령 (king.js): 토벌령 · 공사 · 재료 보내기 · 잔치
      { const L = K.last = K.last || {}; L.ga = Math.round(((L.ga == null ? K.gold : L.ga) * 23 + K.gold) / 24 * 100) / 100; }   // 하루 동안의 금고 평균: 왕이 돈을 쓴 바로 뒤만 보고 세금을 올리지 않게, 세율은 이것으로 정함 (mood.js · 12/30)
      { const c = K.gold * CFG.COURT, e = (K.fe || 0) * CFG.COURT * 2; K.gold -= c; K.fe = (K.fe || 0) - e; if (K.sp) K.sp[3] += c + e; }   // 궁궐 살림
    });
  }
  // 이장이 하루 결산 때 나라에 내는 세금: 지난 결산 뒤 걷은 세금의 15~28% (mood.js taxOf)
  function nationTax(E, V, s, t) { if (!E.n) return; if (KG().on(E, t, 'X').some(o => o.a === V.id)) { s.tx0 = s.tax; return; } const x = Math.min(s.gold, Math.round(Math.max(0, s.tax - (s.tx0 || 0)) * window.GoRPGMood.taxOf(E.n[natOf(V)]))); s.gold -= x; s.tx0 = s.tax; const K = E.n[natOf(V)], f = Math.round(x * KG().CFG.FUND); K.gold += x - 2 * f; K.wk = (K.wk || 0) + f; K.fe = (K.fe || 0) + f; }   // 10%는 큰 공사, 10%는 수도와 잔치 몫으로 따로 모음
  window.GoRPGFolk = { CFG, NAT, CAPITAL, natOf, SEASON, T0, HD, hourNo, dayNo, cal, BASE, FOOD, YEAR, harvest, eat, days, crop, moodOf, MOOD, jobs, start, power, step, nationTax };
})();
