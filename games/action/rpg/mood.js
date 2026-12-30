/* =========================================================
 * skillcom RPG — 살아가는 세상 10단계: 식량과 민심의 순환 (선생님 2026-12-29)
 *  「마을에서 만든 곡식을 실제로 먹고, 모자라면 굶주림·값 오름·떠나는 사람」 「세금·균열 피해·굶주림이 민심을 깎고, 낮으면 도적이나 이장 교체, 심하면 민란」
 *  rift.js 와 life.js 다음, guildui.js 앞에서 부를 것
 *
 *  곡식 값: 마을에 남은 날치로 정해짐 gk = √(45 ÷ 남은 날치), 0.65~3배. 이장이 사 올 때와 모험가가 나를 때 이 값을 씀
 *  민심    : 0~100. 까닭 다섯 가지 [먹을 것, 세금, 난리, 안전, 이장] 을 52 에 더한 곳으로 게임 하루에 조금씩 움직임
 *            이장도 까닭이 됨: 시설을 잘 돌보면 오르고, 세금을 빼돌리는 욕심 많은 이장(greed)이면 42 내려감
 *            20 아래면 도적 · 닷새 이어지면 이장 교체 · 사흘 이어지고 18 아래면 민란(나흘). 왕은 나흘에 한 곳씩 어사를 보냄
 *  세율    : 열이틀에 한 번 정함. 나라 금고가 비면 28%, 넉넉하면 15%, 보통 20%
 *  곡식 나르기: 40일치 넘는 마을에서 사서(35일치는 남김) 30일치가 안 되는 마을에 넘김. 한 번에 한 짐, 게임 하루에 세 번
 *  E.mo = { v: { 마을: { m 민심, lo 20 아래로 지난 날, til 민란이 저절로 끝나는 날, cd 다음 큰일까지, am 어사가 다녀간 날, c 까닭 다섯 } } }
 *  ※ CFG 숫자나 셈을 고치면 gogo-work 작업도구/rpg_mood_v12_body.sql 도 같이 고칠 것
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, GU = window.GoRPGGuild, FO = window.GoRPGFolk, KG = window.GoRPGKing, D = window.GoRPGData, VS = D.KOREA.VIL, BY = VL.BY, H = 3600e3;
  const CFG = { MID: 45, KLO: 0.65, KHI: 3, BASE: 52, PULL: 0.2, DOWN: 6, UP: 5, LOW: 20, BAD: 18, CALM: 34, DAYS: 4, REST: 24, MAXUP: 2, BANDIT: 0.3, RISK: 0.08, ENVOY: 20, ECOST: 500, EMIN: 900, EGAP: 8, EGAIN: 14, EGOLD: 300,
    LOAD: 40, RICH: 40, LEAVE: 35, NEED: 30, FEE: 1.1, BACK: 0.7, DAYN: 3, MINN: 5, FOODK: 0.03, FOODD: 20, GREED: 0.05, GDAYS: 30, GHURT: 42, TDAYS: 12, EDAYS: 4 };
  const LD = () => window.GoRPGLand;   // 치안 · 재해 (land.js)
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), gk = d => clamp(Math.sqrt(CFG.MID / Math.max(1, d)), CFG.KLO, CFG.KHI), price = s => FO.CFG.PRICE * gk(FO.days(s));
  const fresh = () => ({ m: 55, lo: 0, til: null, cd: 0, am: -99, c: [0, 0, 0, 0, 0] }), of = (E, v) => { const M = E.mo || (E.mo = { v: {} }); return M.v[v] || (M.v[v] = fresh()); };
  const inc = (E, v) => { const o = E.mo && E.mo.v[v]; return o ? (o.til != null ? 0.2 : 0.75 + 0.5 * o.m / 100) : 1; }, unrest = (E, v) => { const o = E.mo && E.mo.v[v]; return (o && (o.til != null || o.m < CFG.LOW) ? CFG.RISK : 0) + LD().risk(E, v); };
  const taxOf = K => (K.tr == null ? 0.2 : K.tr), taxNext = K => (K.gold < 1200 ? 0.28 : K.gold > 9000 ? 0.15 : taxOf(K) > 0.2 && K.gold < 3000 ? 0.28 : taxOf(K) < 0.2 && K.gold > 6000 ? 0.15 : 0.2);
  // 욕심 많은 이장(세금을 빼돌림): 이장마다 서른 날에 한 번 5%. 어사가 오거나 백성이 내보내면 바뀜
  const greed = (V, s, d) => { const n = VL.VN[V.id]; return window.GoRPGLife.hash(n + 303 * Math.floor((d + n * 7) / CFG.GDAYS), 950 + (s.mp || 0) % 50) < CFG.GREED; };
  /* ---------- 민심의 까닭 다섯 ---------- */
  function causes(E, V, s, t) {
    const day = 24 * H, d = FO.days(s), n = FO.natOf(V), tr = taxOf(E.n[n]), R = E.rf, x = (R && R.v[V.id]) || { r: 0, l: 0 }, raid = ((R && R.raid) || []).filter(r => r.v === V.id && r.till > t - day), inv = ((E.dm && E.dm.inv) || []).filter(r => r.v === V.id && r.till > t - day), no = L => L.filter(r => r.ok === false).length, ld = LD().why(E, V, s, FO.dayNo(t));
    return [s.hun >= 1 ? -(12 + 2.4 * Math.min(10, s.hun)) : d < 12 ? -8 : d >= 50 ? 10 : 3, KG.on(E, t, 'X').some(o => o.a === V.id) ? 6 : tr > 0.24 ? -10 : tr < 0.18 ? 6 : 0,
      Math.max(-30, -0.5 * x.r - 60 * (x.l || 0) / FO.BASE[V.id] - 6 * no(raid) - 8 * no(inv)) + Math.min(6, 2 * raid.filter(r => r.ok).length) + ld[0],
      -0.3 * Math.max(0, GU.around(E.hot, V.id) - 45) - Math.min(6, 1.5 * (s.hurt || 0)) + ld[1], Math.min(12, 0.8 * (s.w + s.m + s.g + s.f) + 2 * ((s.wa || 0) + (s.re || 0) + (s.br || 0))) + (KG.on(E, t, 'F').some(o => o.n === n) ? 6 : 0) - (greed(V, s, FO.dayNo(t)) ? CFG.GHURT : 0)];
  }
  const vnews = (s, a) => { s.news.unshift(a); if (s.news.length > 12) s.news.length = 12; }, nnews = (E, i, a) => { const n = E.n[i].news; n.unshift(a); if (n.length > 10) n.length = 10; };
  function calm(E, W, v, d, t, who) { const o = of(E, v); if (o.til == null) return; o.til = null; o.lo = 0; o.m = Math.max(o.m, CFG.CALM); o.cd = d + CFG.REST; if (greed(BY[v], W.vil(v), d)) chief(E, W, v, d); vnews(W.vil(v), [t, 'mE', who]); nnews(E, FO.natOf(BY[v]), [t, 'mE', v, who]); }   // who 0 저절로 · 1 어사 · 2 모험가
  function chief(E, W, v, d) { const s = W.vil(v), k = s.hun >= 1 || FO.days(s) < 15 ? 'w' : (s.hurt || 0) >= 2 || GU.around(E.hot, v) >= 55 ? 'g' : 'm'; s.mi = s.m0 = k; s.mp = (s.mp || 0) + 1; s.mr = 0; s.ms = d; }
  /* ---------- 게임 하루에 한 번 (folk.js 의 step 이 부름) ---------- */
  function day(E, W, t, d, rnd) {
    if (!E.n || !E.hot) return; const vil = W.vil, st = k => { if (E.stat) E.stat[k] = (E.stat[k] || 0) + 1; };
    if (d % CFG.TDAYS === 0) E.n.forEach((K, i) => { const x = taxNext({ gold: K.last && K.last.ga != null ? K.last.ga : K.gold, tr: K.tr }); if (x !== taxOf(K)) nnews(E, i, [t, 'mt', Math.round(x * 100)]); K.tr = x; });
    VS.forEach(V => { const o = of(E, V.id); o.c = causes(E, V, vil(V.id), t); const T = clamp(CFG.BASE + o.c.reduce((a, x) => a + x, 0), 0, 100); o.m = clamp(o.m + clamp((T - o.m) * CFG.PULL, -CFG.DOWN, CFG.UP), 0, 100); if (o.til == null) o.lo = o.m < CFG.LOW ? o.lo + 1 : 0; });
    VS.forEach(V => { const o = of(E, V.id); if (o.til == null) return; if (o.til <= d) { chief(E, W, V.id, d); calm(E, W, V.id, d, t, 0); } else if (o.m >= CFG.CALM) calm(E, W, V.id, d, t, 0); });
    VS.filter(V => { const o = of(E, V.id); return o.lo > 0 && o.til == null; }).sort((a, b) => of(E, a.id).m - of(E, b.id).m).forEach(V => {
      const o = of(E, V.id), s = vil(V.id), n = FO.natOf(V);
      if (o.lo >= 3 && o.m < CFG.BAD && o.cd <= d && VS.filter(U => FO.natOf(U) === n && of(E, U.id).til != null).length < CFG.MAXUP) {
        const f = ['w', 'm', 'g', 'f'].filter(k => s[k] > 0).sort((a, b) => s[b] - s[a])[0] || null; o.til = d + CFG.DAYS; o.lo = 0; s.gold *= 0.6; if (f) s[f]--; const x = E.rf && E.rf.v[V.id]; if (x) x.s *= 0.7; vnews(s, [t, 'mu', f]); nnews(E, n, [t, 'mu', V.id]); st('민란');
      } else if (o.lo >= 5 && o.cd <= d) { chief(E, W, V.id, d); o.m += 12; o.lo = 0; o.cd = d + CFG.REST; vnews(s, [t, 'mm']); st('이장교체'); } else if (rnd() < CFG.BANDIT && !LD().safe(E, V.id, d)) { const g = Math.round(s.gold * 0.08); s.gold -= g; s.food *= 0.97; s.hurt = (s.hurt || 0) + 1; vnews(s, [t, 'mb', g]); st('도적'); }
    });
    E.n.forEach((K, i) => {   // 어사
      if (K.gold < CFG.EMIN || VS.some(U => FO.natOf(U) === i && of(E, U.id).am > d - CFG.EDAYS)) return; const V = VS.filter(U => { const o = of(E, U.id); return FO.natOf(U) === i && o.m < CFG.ENVOY && o.am < d - CFG.EGAP && (o.til == null || o.til < d + CFG.DAYS); }).sort((a, b) => { const x = of(E, a.id), y = of(E, b.id); return (x.til == null) - (y.til == null) || x.m - y.m; })[0]; if (!V) return;
      const o = of(E, V.id), s = vil(V.id); K.gold -= CFG.ECOST; if (K.sp) K.sp[1] += CFG.ECOST; s.gold += CFG.EGOLD; o.m += CFG.EGAIN; o.am = d; const bad = greed(V, s, d) ? 1 : 0; if (bad) { chief(E, W, V.id, d); st('파직'); } vnews(s, [t, 'ma', i, bad]); nnews(E, i, [t, 'ma', V.id, bad]); st('어사'); if (o.til != null) calm(E, W, V.id, d, t, 1);
    });
  }
  /* ---------- 이 기기의 세상 ---------- */
  const today = () => FO.dayNo(Date.now()), bag = E => { const g = E.grain || (E.grain = { d: 0, used: 0, sold: -1, src: null, n: 0, c: 0 }), d = today(); if (g.d !== d) { g.d = d; g.used = 0; } return g; };
  const loc = {
    vill(E, v) { const o = of(E, v); return { m: Math.round(o.m), lo: o.lo, til: o.til, c: o.c.map(Math.round) }; },
    get(E, vil) { if (!E.n) return null; const g = bag(E), up = {}; VS.forEach(V => { const o = of(E, V.id); if (o.til != null) up[V.id] = o.til; }); return { m: VS.map(V => Math.round(of(E, V.id).m)), d: VS.map(V => Math.floor(FO.days(vil(V.id)))), up, tr: E.n.map(taxOf), my: { v: g.src, n: g.n, c: g.c, u: g.used } }; },
    buy(v, n) { const L = VL.local(), E = L.E, s = L.vil(v), g = bag(E), e = FO.eat(s); if (g.n) return { no: 'have' }; if (g.used >= CFG.DAYN) return { no: 'day' }; const q = Math.floor(Math.min(CFG.LOAD, n, s.food - e * CFG.LEAVE)); if (FO.days(s) < CFG.RICH || q < CFG.MINN || of(E, v).til != null) return { no: 'few' }; const c = Math.ceil(q * price(s) * CFG.FEE); s.food -= q; s.gold += c; Object.assign(g, { used: g.used + 1, src: v, n: q, c }); L.save(); return { n: q, g: c, food: Math.round(s.food), gold: Math.round(s.gold), u: g.used }; },
    sell(v) {
      const L = VL.local(), E = L.E, s = L.vil(v), g = bag(E), o = of(E, v), e = FO.eat(s), was = o.til != null, nat = FO.natOf(BY[v]), K = E.n[nat]; if (!g.n) return { no: 'none' }; if (g.src === v) return { no: 'same' }; if (FO.days(s) >= CFG.NEED && s.hun < 1 && !was) return { no: 'full' };
      const w = g.n * price(s), a = Math.floor(Math.min(w, Math.max(0, s.gold - 100))), b = Math.floor(Math.min(w - a, Math.max(0, K.gold - 500) * 0.1)), n = g.n; s.gold -= a; K.gold -= b; if (K.sp) K.sp[1] += b; s.food += n; s.hun = Math.max(0, s.hun - Math.min(3, n / (e * 3))); o.m = Math.min(100, o.m + 3 + Math.min(7, n / e)); vnews(s, [Date.now(), 'mg', n, g.src]);
      (E.hero = E.hero || []).unshift([Date.now(), '나', 'A', v, nat, n]); E.hero.length = Math.min(40, E.hero.length); let mer = null; if (g.sold < g.d) { E.merit = E.merit || {}; mer = E.merit[nat] = (E.merit[nat] || 0) + 1; } Object.assign(g, { n: 0, src: null, c: 0, sold: g.d }); if (was && o.m >= 30) calm(E, L, v, g.d, Date.now(), 2); L.save();
      return { n, g: a + b, food: Math.round(s.food), gold: Math.round(s.gold), hun: s.hun, mo: Math.round(o.m), calm: was && o.til == null, merit: mer, nat };
    },
    back() { const L = VL.local(), g = bag(L.E); if (!g.n) return { no: 'none' }; const s = L.vil(g.src), x = Math.floor(g.c * CFG.BACK); s.food += g.n; s.gold -= Math.min(Math.max(0, s.gold), x); Object.assign(g, { n: 0, src: null, c: 0 }); L.save(); return { g: x }; }
  };

  /* ---------- 화면. U = guildui.js 가 넘겨주는 것 { W, call, row, bar, nm, vName, jo, F, load } ---------- */
  const STEP = [[20, '폭발 직전', '#FF6B6B', '백성이 더는 참지 못해요. 도적이 되는 사람까지 있어요'], [35, '들끓음', '#FF9F45', '장터마다 이장을 탓하는 소리가 들려요'], [55, '보통', '#FFD23F', '불평도 있지만 살 만하다고 해요'], [75, '좋음', '#7CF0A0', '이장을 믿고 따라요'], [101, '태평성대', '#8FE3FF', '노랫소리가 끊이지 않아요']], stepOf = m => STEP.find(x => m < x[0]);
  const CN = ['먹을 것', '세금', '난리', '안전', '이장'], ENV = ['암행어사', '감찰관', '순안어사', '칸의 자르구치'], FOODS = () => window.GoRPGPaper.CFG.FOOD;
  let WD = () => ({});   // 세상 소식(rpg_world_get)의 mo 를 읽는 곳
  const daysAt = v => { const st = window.GoRPGMarket && window.GoRPGMarket.state(BY[v]); if (st && st.s.food != null && st.s.pop) return FO.days(st.s); const a = (WD().mo || {}).d; return a ? a[VL.VN[v]] : null; };
  // 곡식이 스무 날치보다 적은 마을은 먹을 채집물도 비싸짐 (많아야 1.6배). alive.js 의 물가가 곱함
  const foodK = (V, k) => { if (!FOODS().includes(k)) return 1; const d = daysAt(V.id); return d == null ? 1 : 1 + CFG.FOODK * Math.max(0, CFG.FOODD - d); };
  function engine(X, U) {
    const { G } = X, S = () => X.S(), { row, bar, vName, jo, F } = U, mo = () => U.W().mo || null, my = () => (mo() || {}).my || { n: 0, u: 0 }; WD = U.W; let busy = false;
    const big = (t, c, z) => `<b style="flex:none;width:76px;text-align:center;font-size:${z || 19}px;color:${c}">${t}</b>`, sign = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x), left = til => { const n = Math.max(1, til - today()); return `게임 날짜로 ${n}일`; };
    const btn = (k, t, off, ghost) => `<button type="button" class="rg-mini${ghost ? ' ghost' : ''}" data-grain="${k}" ${off || busy ? 'disabled' : ''}>${t}</button>`;
    /* ---- 이장 댁: 민심 · 곡식 값 · 곡식 나르기 ---- */
    function townHtml(V, st) {
      const s = st.s, o = st.mo; if (!o || !s.pop) return ''; const [, n, c, say] = stepOf(o.m), up = o.til != null, d = FO.days(s), p = price(s), K = gk(d), b = my(), tr = ((mo() || {}).tr || [])[FO.natOf(V)], why = o.c.map((x, i) => [x, CN[i]]).filter(x => x[0]).sort((a, b) => a[0] - b[0]).map(([x, k]) => `<span style="white-space:nowrap;color:${x < 0 ? '#FFB36B' : '#7CF0A0'}">${k} ${sign(x)}</span>`).join(' · ');
      let bad = greed(V, s, today()); let h = `<h4>민심과 곡식 값</h4><ul class="rg-list">${bad ? row(big('소문', '#FFB36B'), '이장이 세금을 빼돌린다는 소문이 돌아요', '민심이 날마다 떨어져요. 어사가 오거나 백성이 이장을 내보내면 끝나요') : ''}${up ? row(big('민란', '#FF6B6B'), '성난 백성이 관아를 에워쌌어요', `저절로 가라앉기까지 ${left(o.til)}. 곡식을 날라 민심을 30 위로 올리거나 왕의 ${ENV[FO.natOf(V)]}가 오면 바로 끝나요`) : ''}${row(big(o.m, c), `민심 <small style="color:${c};white-space:nowrap">${n}</small>`, `${say}${bar(o.m, 100, c)}<span style="display:block;margin-top:5px">${why}</span>`)}`
        + row(big(`${Math.round(p)} G`, K > 1.3 ? '#FF9F45' : K < 0.95 ? '#7CF0A0' : '#FFD23F'), `곡식 한 섬 값 <small style="color:#9AE6FF;white-space:nowrap">보통 ${FO.CFG.PRICE} G</small>`, `${K > 1.3 ? '곡식이 모자라 값이 올랐어요' : K < 0.95 ? '곡식이 넉넉해 값이 싸요' : '값이 보통이에요'}${d < CFG.FOODD ? ` · 먹을 채집물도 ${Math.round((foodK(V, FOODS()[0]) - 1) * 100)}% 비싸요` : ''}${tr != null ? ` · 나라 세금 ${Math.round(tr * 100)}%` : ''}`) + '</ul>';
      const L = (need) => { const N = VL.near(V.id).map(([v, hop]) => [v, hop, ((mo() || {}).d || [])[VL.VN[v]]]).filter(x => x[2] != null && (need ? x[2] < CFG.NEED : x[2] >= CFG.RICH)).sort((a, b) => (need ? a[2] - b[2] : b[2] - a[2])).slice(0, 3); return N.length ? `가까운 ${need ? '모자란' : '넉넉한'} 마을: ${N.map(x => `<b style="color:#FFE45C;white-space:nowrap">${vName(x[0])} ${x[2]}일치</b>`).join(', ')}` : `가까운 곳에는 ${need ? '모자란' : '넉넉한'} 마을이 없어요. 세상 소식의 「민심과 곡식」에서 찾아보세요`; };
      h += '<h4>곡식 나르기</h4><ul class="rg-list">';
      if (b.n) { const same = b.v === V.id, ok = !same && (d < CFG.NEED || s.hun >= 1 || up), w0 = b.n * p, w1 = Math.floor(Math.min(w0, Math.max(0, s.gold - 100))), nk = (U.W().n || [])[FO.natOf(V)], w = w1 + Math.floor(Math.min(w0 - w1, Math.max(0, ((nk && nk.gold) || 0) - 500) * 0.1)); h += row(big(`${b.n}섬`, '#FFE45C'), `${vName(b.v)}에서 산 곡식을 지고 있어요`, ok ? `이 마을에 넘기면 ${F(w)} G쯤 받고 민심이 올라요 (산 값 ${F(b.c)} G)${w < w0 * 0.9 ? '. 마을 금고가 모자라 제값을 다 주지는 못해요' : ''}` : same ? `모자란 마을에 가져다주세요. ${L(true)}` : `이 마을은 곡식이 넉넉해요. ${L(true)}`, ok ? btn('sell', '넘기기') : '') + row(big('짐', '#9AE6FF', 15), '짐을 돌려보내기', `산 값의 70%인 ${F(b.c * CFG.BACK)} G를 돌려받아요`, btn('back', '돌려보내기', false, true)); }
      else { const q = Math.floor(Math.min(CFG.LOAD, s.food - FO.eat(s) * CFG.LEAVE)), ok = d >= CFG.RICH && q >= CFG.MINN && !up, g = ok ? Math.ceil(q * p * CFG.FEE) : 0, end = b.u >= CFG.DAYN; h += row(big(ok ? `${q}섬` : '없음', ok ? '#FFE45C' : '#FFB36B', ok ? 19 : 15), ok ? `곡식 한 짐 ${F(g)} G` : '이 마을은 팔 곡식이 없어요', `${ok ? `곡식이 ${CFG.NEED}일치보다 적은 마을에 넘기면 비싸게 받고 민심이 올라요. ` : ''}오늘 ${b.u || 0}/${CFG.DAYN}번 · ${L(ok)}`, ok ? btn('buy', end ? '오늘은 끝' : '사서 지기', end || S().gold < g) : ''); }
      return h + '</ul>';
    }
    /* ---- 세상 소식: 민심과 곡식 ---- */
    function html(nat) {
      const M = mo(); if (!M) return ''; const L = VS.map((V, i) => ({ V, n: FO.natOf(V), m: M.m[i], d: M.d[i] })), avg = (A, k) => A.reduce((a, x) => a + x[k], 0) / Math.max(1, A.length), vis = new Set(S().visited || []), b = M.my || { n: 0 }, tag = x => `${FO.NAT[x.n][1]} ${vis.has(x.V.id) ? '' : '· 아직 가 보지 않은 곳'}`;
      const A = L.filter(x => x.n === nat), ups = Object.keys(M.up).map(v => L[VL.VN[v]]).filter(Boolean), low = A.filter(x => M.up[x.V.id] == null).sort((x, y) => x.m - y.m).slice(0, 5), hungry = L.filter(x => x.d < CFG.NEED).sort((x, y) => (y.n === nat) - (x.n === nat) || x.d - y.d).slice(0, 6), rich = A.filter(x => x.d >= CFG.RICH).sort((x, y) => vis.has(y.V.id) - vis.has(x.V.id) || y.d - x.d).slice(0, 5);
      const one = x => { const [, n, c] = stepOf(x.m); return row(big(x.m, c), `${x.V.name} <small style="color:${c};white-space:nowrap">${n}</small>`, `${tag(x)} · 곡식 ${x.d}일치`); }, gr = x => row(big(`${x.d}일치`, x.d < 12 ? '#FF6B6B' : x.d < CFG.NEED ? '#FF9F45' : '#7CF0A0', 17), x.V.name, `${tag(x)} · <span style="white-space:nowrap">곡식 한 섬 ${Math.round(FO.CFG.PRICE * gk(x.d))} G</span>`);
      return `<p class="sub">마을은 거둔 곡식을 날마다 먹어요. 모자라면 값이 오르고 백성이 떠나요. 굶주림, 무거운 세금, 균열과 전쟁의 피해가 쌓이면 <b>민심</b>이 떨어지고, 20보다 낮은 날이 이어지면 도적이 나오거나 이장이 바뀌거나 민란이 일어나요.</p>`
        + (b.n ? `<ul class="rg-list">${row(big(`${b.n}섬`, '#FFE45C'), `${vName(b.v)}에서 산 곡식을 지고 있어요`, '아래 「곡식이 모자란 마을」의 이장 댁에 넘기세요')}</ul>` : '')
        + (ups.length ? `<h4 style="color:#FF9A8A">민란이 일어난 마을</h4><ul class="rg-list">${ups.map(x => row(big('민란', '#FF6B6B', 17), x.V.name, `${tag(x)} · 민심 ${x.m} · 가라앉기까지 ${left(M.up[x.V.id])}`)).join('')}</ul>` : '')
        + `<h4>네 나라의 민심</h4><ul class="rg-list">${FO.NAT.map((_, i) => { const B = L.filter(x => x.n === i), m = Math.round(avg(B, 'm')), [, n, c] = stepOf(m), t = Math.round(M.tr[i] * 100); return row(big(m, c), `${FO.NAT[i][1]} <small style="color:${c}">${n}</small>`, `나라 세금 <b style="color:${t > 20 ? '#FF9F45' : t < 20 ? '#7CF0A0' : '#FFD23F'}">${t}%</b>${t > 20 ? ' (금고가 비어 무겁게 걷어요)' : t < 20 ? ' (금고가 넉넉해 가볍게 걷어요)' : ''} · 곡식 평균 ${Math.round(avg(B, 'd'))}일치${bar(m, 100, c)}`); }).join('')}</ul>`
        + `<h4>곡식이 모자란 마을</h4><ul class="rg-list">${hungry.length ? hungry.map(gr).join('') : '<li class="rg-row">지금은 곡식이 모자란 마을이 없어요</li>'}</ul><h4>${FO.NAT[nat][1]}에서 곡식을 살 수 있는 마을</h4><ul class="rg-list">${rich.length ? rich.map(gr).join('') : '<li class="rg-row">지금은 남는 곡식이 있는 마을이 없어요</li>'}</ul><h4>${FO.NAT[nat][1]}에서 민심이 낮은 마을</h4><ul class="rg-list">${low.map(one).join('')}</ul>`;
    }
    /* ---- 마을에 서 있는 사람 ---- */
    const IMG = [['npc_vil1', 'npc_vil4', 'jo_militia'], ['npc_jp3', 'npc_jp2', 'npc_jp2'], ['npc_cn3', 'npc_cn2', 'npc_cn4'], ['npc_ju3', 'npc_ju2', 'npc_ju4']];
    function defs(V, st) { return st && st.mo && st.mo.til != null ? [] : folk(V, st); }   // 민란 때 모인 사람은 crowd() 가 따로 세움
    function folk(V, st) {
      const o = st && st.mo, s = st && st.s; if (!o) return []; const I = IMG[FO.natOf(V)], w = o.c.indexOf(Math.min(...o.c)), WHY = ['창고가 바닥인데 곡식 값만 오르고 있소!', '세금이 너무 무겁소. 남는 것이 없소!', '집이 무너졌는데 돌봐 주는 이가 없소!', '길이 험해 장에도 못 나가오!', '이장이 세금을 빼돌린다는 소문이 파다하오!'];
      if (o.til != null) return [{ name: '농민 대표', img: I[2], h: 66, color: '#FF9A8A', nearSay: '더는 못 참겠소!', lines: [WHY[w], '곡식을 가져다주는 이가 있으면 우리도 돌아가겠소.', '우리는 싸우러 온 것이 아니라 살려고 온 것이오.'] }, { name: '성난 백성', img: I[0], h: 64, color: '#FFB36B', lines: ['이장은 나와서 말해 보시오!', WHY[w]] }, { name: '성난 백성', img: I[1], h: 64, color: '#FFB36B', lines: ['우리 말을 들어 주시오!', '아이들이 굶고 있소.'].slice(0, s.hun >= 1 ? 2 : 1) }, { name: '성난 백성', img: I[2], h: 64, color: '#FFB36B', lines: ['오늘은 꼭 대답을 듣고 가겠소!'] }, { name: '성난 백성', img: I[0], h: 64, color: '#FFB36B', lines: ['열심히 농사지어도 남는 것이 없소.'] }];
      return o.m < 35 ? [{ name: '한숨 쉬는 백성', img: I[0], h: 64, color: '#FFB36B', lines: [WHY[w], '이러다 다들 떠나겠소.'] }] : o.m >= 75 ? [{ name: '흥겨운 백성', img: I[0], h: 64, color: '#7CF0A0', lines: ['요즘만 같으면 바랄 것이 없소!', '이장님이 마을을 잘 돌봐 주신다오.'] }] : [];
    }
    function crowd(V, st) {   // 민란: 이장 댁 앞에 모여 섬
      const map = G.map, TS = X.TS, b = (map.doors || []).find(q => q.type === 'chief'); if (!b) return; const cx = (b.door.x + 0.5) * TS, cy = (b.door.y + 1) * TS, ok = (x, y) => [[0, -4], [-18, -4], [18, -4], [0, 14]].every(([a, c]) => !X.solid(map, x + a, y + c)), used = [], SP = []; for (let y = 24; y <= 200; y += 22) for (let x = -190; x <= 190; x += 20) if (Math.hypot(x, y) > 85) SP.push([x, y]); SP.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
      folk(V, st).forEach((def, i) => { const p = SP.map(([x, y]) => [cx + x, cy + y]).find(([x, y]) => ok(x, y) && used.every(u => Math.hypot(u[0] - x, u[1] - y) > 62) && G.npcs.every(q => ANGRY.includes((q.def || {}).name) || Math.hypot(q.x - x, q.y - y) > 40)); if (!p) return; used.push(p); G.npcs.push({ key: 'mob' + i, def, worker: true, walker: true, x: p[0], y: p[1], hx: p[0], hy: p[1], range: 8, spd: 14, face: p[0] < cx ? 1 : -1, ph: i * 1.7, wt: 1 + i * 0.7, vx: 0, vy: 0 }); });
    }
    function enter(M, st) {   // 마을에 들어올 때 한마디
      const o = st && st.mo; if (!o) return; const b = my(); if (o.til != null) { crowd(M, st); G.title = { t: 0, text: '민란이 일어난 마을', sub: '성난 백성이 관아를 에워쌌어요 · 이장 댁에서 까닭을 볼 수 있어요' }; return; }
      if (b.n && b.v !== M.id && (FO.days(st.s) < CFG.NEED || st.s.hun >= 1)) X.say(`이 마을은 곡식이 모자라요. 이장 댁에서 지고 온 ${b.n}섬을 넘길 수 있어요`, 5);
    }
    const ANGRY = ['농민 대표', '성난 백성'], FT = { w: '일터', m: '시장', g: '치안', f: '대장간' };
    const FN = { mb: q => ['살기 어려워 도적이 된 사람들이 마을을 털었어요', `금고에서 ${F(q[2])} G를 빼앗김`], mm: () => ['백성이 이장을 내보내고 새 이장을 뽑았어요', '민심이 조금 나아졌어요'], mu: q => ['민란이 일어났어요. 백성이 관아를 에워쌌어요', q[2] ? `${FT[q[2]]} 한 단계가 무너짐` : ''], mE: q => [['백성이 새 이장을 세우고 집으로 돌아갔어요', '어사가 백성의 말을 듣고 민란을 가라앉혔어요', '모험가가 가져온 곡식으로 민란이 가라앉았어요'][q[2]], ''], ma: q => [`${FO.NAT[q[2]][2]}이 보낸 ${ENV[q[2]]}가 다녀갔어요`.replace('황제이', '황제가'), q[3] ? '세금을 빼돌린 이장을 내보냈어요' : '억울한 일을 풀어 주어 민심이 올랐어요'], mg: q => [`모험가가 ${vName(q[3])}에서 곡식 ${F(q[2])}섬을 날라 왔어요`, ''] };
    const NN = { mt: q => `나라 세금을 ${q[2]}%로 바꾸었어요`, mu: q => `${vName(q[2])}에서 민란이 일어났어요`, mE: q => `${vName(q[2])}의 민란이 가라앉았어요`, ma: q => `${vName(q[2])}에 어사를 보내 ${q[3] ? '욕심 많은 이장을 내보냈어요' : '백성의 말을 들었어요'}` };
    const NO = { have: '이미 곡식을 지고 있어요. 먼저 넘기거나 돌려보내 주세요', day: '오늘은 세 번 다 날랐어요. 게임 하루가 지나면 또 나를 수 있어요', few: '이 마을은 팔 만큼 곡식이 남지 않았어요', none: '지고 있는 곡식이 없어요', same: '곡식을 산 마을에는 넘길 수 없어요', full: '이 마을은 곡식이 넉넉해졌어요' };
    async function go(k) {
      const V = G.map && G.map.M; if (busy || !V || V.kind !== 'village') return; const st = window.GoRPGMarket.state(V); if (!st) return; if (k === 'buy' && S().gold < Math.ceil(CFG.MINN * price(st.s) * CFG.FEE)) return; busy = true; let r = null;
      // 가진 돈으로 살 수 있는 만큼만
      const n = k === 'buy' ? Math.min(CFG.LOAD, Math.floor(S().gold / (price(st.s) * CFG.FEE * 1.02))) : 0; try { r = await (k === 'buy' ? U.call('rpg_grain_buy', { p_v: V.id, p_n: n }, () => loc.buy(V.id, n)) : k === 'sell' ? U.call('rpg_grain_sell', { p_v: V.id }, () => loc.sell(V.id)) : U.call('rpg_grain_back', {}, loc.back)); } catch (e) { X.say((e && e.message) || '곡식을 옮기지 못했어요', 3); }
      busy = false; if (!r) { X.redraw(['chief']); return; } if (r.no) { X.say(NO[r.no] || '지금은 할 수 없어요', 3.5); U.load(true).then(() => X.redraw(['chief'])); return; }
      const M = mo() || {}, s = st.s; if (r.food != null) { s.food = r.food; s.gold = r.gold; if (M.d) M.d[VL.VN[V.id]] = Math.floor(FO.days(s)); }
      if (k === 'buy') { S().gold = Math.max(0, S().gold - r.g); M.my = { v: V.id, n: r.n, c: r.g, u: r.u }; X.say(`곡식 ${r.n}섬을 ${F(r.g)} G에 샀어요. 모자란 마을의 이장 댁에 넘겨주세요`, 4.5); }
      else if (k === 'back') { S().gold += r.g; M.my = { n: 0, u: my().u }; X.say(`곡식을 돌려보내고 ${F(r.g)} G를 받았어요`, 3.5); }
      else {
        S().gold += r.g; M.my = { n: 0, u: my().u }; s.hun = r.hun; if (st.mo) { st.mo.m = r.mo; if (r.calm) st.mo.til = null; } if (M.m) M.m[VL.VN[V.id]] = r.mo; if (r.calm && M.up) delete M.up[V.id]; const w = U.W(); if (r.merit) (w.merit = w.merit || {})[r.nat] = r.merit; X.Fx.levelUp(G.px, G.py);
        G.title = { t: 0, text: r.calm ? `${V.name}의 민란이 가라앉았어요` : `${V.name}에 곡식을 날랐어요`, sub: r.merit ? `${FO.NAT[r.nat][1]}에 세운 공로 ${r.merit}번 · 이름이 명예 비석에 새겨졌어요` : `민심이 ${r.mo}로 올랐어요` }; X.say(`곡식 ${r.n}섬을 넘기고 ${F(r.g)} G를 받았어요 · 민심 ${r.mo}`, 4.5); if (r.calm) G.npcs = G.npcs.filter(q => !q.def || !ANGRY.includes(q.def.name));
      }
      X.dirty(); X.redraw(['chief', 'world']);
    }
    function click(d) { if (d.grain) { go(d.grain); return true; } return false; }
    return { townHtml, html, defs, enter, click, FN, NN };
  }
  window.GoRPGMood = { CFG, gk, price, of, inc, unrest, taxOf, causes, greed, day, loc, foodK, stepOf, engine };
})();
