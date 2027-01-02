/* =========================================================
 * skillcom RPG — 살아가는 세상 5단계: 요괴왕과 세 나라의 동맹
 *  선생님 2026-12-28 「요괴 왕도 AI 넣자. 3국이 서로 견제하는데 요괴 견제를 위해 때로는 협력하게 하자. 요괴는 때로는 침공을 하는데 각 나라가 방어도 하고 협력해서 막기도 하자.
 *  그때 플레이어가 합류해서 돕는 것도 하자. 일정량 요괴를 잡으면 요괴 침공을 저지하는 식으로」
 *  bond.js 다음, guildui.js 앞에서 부를 것
 *
 *  요괴왕 : 게임 하루(실제 6시간)마다 형편을 보고 계략 하나. S 기세 부추기기 · L 길목 막기 · D 이간질 · I 침공. 군세가 차고 지난 침공에서 GAP 일이 지나야 침공함
 *  나라 사이: 여섯 짝 [조선·일본, 일본·명나라, 조선·명나라, 조선·건주여진, 명나라·건주여진, 일본·건주여진] 0~100 (건주여진 12/30). 힘 차이가 크면 견제로 멀어지고, 요괴왕의 군세가 강하면 가까워져 동맹을 맺음. 나라끼리의 전쟁은 rift.js (v534)
 *  침공  : 마을 하나를 노림. 게임 하루 안에 need 마리를 물리쳐야 막음 = 마을과 나라 군사 + 동맹국 원군 + 모험가. 못 막으면 시설이 무너지고 금고와 곡식을 빼앗김(죽는 이야기는 넣지 않음)
 *  ※ CFG 숫자를 고치면 gogo-work 작업도구/rpg_demon_v5_body.sql 도 같이 고칠 것
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, GU = window.GoRPGGuild, FO = window.GoRPGFolk, D = window.GoRPGData, VS = D.KOREA.VIL, BY = VL.BY, H = 3600e3;
  const PAIR = [[0, 1], [1, 2], [0, 2], [0, 3], [2, 3], [1, 3]], REL0 = [45, 45, 45, 44, 32, 45], LEAN = [0, 0, 0, -1, -12, 0], NOWAR = 5, CFG = {
    PW0: 35, GROW: 5, HOTG: 0.2, INV: 60, GAP: 4, KEEP: 12, WINPW: 45, LOSEPW: 30, NEED: 200, NEEDP: 4, SCOUT: 0.95, SCOUTR: 0.25,
    OWN: 5, OWNG: 1.5, OWNW: 2, PAY: 40, PAYK: 4, AIDK: 6, AIDPAY: 30, WATCH: 0.85, UP: 20, UPMAX: 85, DOWN: 25, LOSEUP: 15,
    PULL: 0.06, MID: 47, GAPS: 0.05, RIVAL: 3, RIVK: 30, FEAR: 40, FEARK: 8, ALLYPW: 45, ALLY: 52, ALLYD: 6, BREAK: 40, COLD: 38, SPLIT: 14, WINREL: 8,
    STIR: 12, BLOCK: 25, HELP: 40, BOSS: 15, PRIZE: 60, SHOW: 72
  };
  const pairOf = (a, b) => PAIR.findIndex(p => p.includes(a) && p.includes(b)), other = (p, n) => (PAIR[p][0] === n ? PAIR[p][1] : PAIR[p][0]);
  const near = {}; GU.ROAD.forEach(r => { [r.a, r.b].forEach(v => (near[v] = near[v] || []).push(r.i)); });
  const onRoad = (inv, r) => !!inv && inv.till > Date.now() && inv.ok == null && (near[inv.v] || []).includes(r);
  // 마을과 나라 군사가 10분에 물리치는 수(평균). 요괴왕은 이것을 살펴보고 그만큼 넉넉히 데려옴 → 나라가 튼튼해져도 침공이 싱거워지지 않음
  const cold = (M, n) => PAIR.some((p, j) => p.includes(n) && M.rel[j] < CFG.COLD), guard = (E, M, s, n) => (CFG.OWN + CFG.OWNG * s.g + CFG.OWNW * (s.wa || 0) + (E.n[n].gold >= 1000 ? CFG.PAYK : 0)) * (cold(M, n) ? CFG.WATCH : 1);
  /* ---------- 셈: 10분마다 ---------- */
  function tick(E, W, t, rnd) {
    if (!E.n) return; const { vil } = W, day = FO.dayNo(t), M = E.dm || (E.dm = { pw: CFG.PW0, rel: REL0.slice(), ally: PAIR.map(() => 0), plan: null, lastn: -1, lastd: day - 2, day, news: [], inv: [], id: 0 });
    while (M.rel.length < PAIR.length) { M.rel.push(REL0[M.rel.length]); M.ally.push(0); }   // 나라가 셋이던 때의 기록
    const news = a => { M.news.unshift([t, ...a]); if (M.news.length > 14) M.news.length = 14; }, vnews = (v, a) => { const n = vil(v).news; n.unshift([t, ...a]); if (n.length > 12) n.length = 12; }, stat = (k, n) => { if (E.stat) E.stat[k] = (E.stat[k] || 0) + (n || 1); };
    const I = M.inv.find(x => x.ok == null);
    if (I) {   // 막는 중: 마을과 나라의 군사, 동맹국의 원군
      const s = vil(I.v), K = E.n[I.n], x = guard(E, M, s, I.n); if (K.gold >= 1000) { K.gold -= CFG.PAY; if (K.sp) K.sp[0] += CFG.PAY; }
      I.own += x * (0.8 + 0.4 * rnd()); I.al.forEach(n => { if (E.n[n].gold >= 800) { E.n[n].gold -= CFG.AIDPAY; if (E.n[n].sp) E.n[n].sp[0] += CFG.AIDPAY; I.aid += CFG.AIDK * (0.8 + 0.4 * rnd()); } });
      if (I.own + I.aid + I.hunt >= I.need) end(E, W, I, true, t); else if (I.till <= t) end(E, W, I, false, t);
    }
    M.inv = M.inv.filter(x => x.ok == null || x.till > t - CFG.SHOW * H); if (M.day === day) return; M.day = day;
    /* 하루가 바뀌면: 나라 사이 → 요괴왕의 계략 */
    const P = FO.power(E, vil), hot = E.hot.reduce((a, x) => a + x, 0) / E.hot.length, top = Math.max(...P.map(a => a.score)); M.pw = Math.min(100, Math.max(5, M.pw + CFG.GROW + CFG.HOTG * (hot - 35)));
    PAIR.forEach(([a, b], j) => {
      let r = M.rel[j]; r += (CFG.MID + LEAN[j] - r) * CFG.PULL + rnd() * 6 - 3; r -= Math.min(CFG.RIVAL, Math.max(0, Math.abs(P[a].score - P[b].score) / top - CFG.GAPS) * CFG.RIVK); if (M.pw >= CFG.FEAR) r += (M.pw - CFG.FEAR) / CFG.FEARK; M.rel[j] = r = Math.min(100, Math.max(0, r));
      if (M.ally[j] && M.ally[j] <= day) { M.ally[j] = 0; news(['Z', j]); } if (!M.ally[j] && M.pw >= CFG.ALLYPW && r >= CFG.ALLY) { M.ally[j] = day + CFG.ALLYD; news(['A', j]); stat('동맹'); }
    });
    if (M.inv.some(x => x.ok == null)) { M.plan = { k: 'I', d: day }; return; }
    const strong = FO.NAT.map((_, i) => i).filter(n => n !== M.lastn).map(n => [P[n].score + rnd() * 15, n]).sort((a, b) => b[0] - a[0])[0][1];
    if (M.pw >= CFG.INV && day - M.lastd >= CFG.GAP) {   // 침공: 가장 센 나라(지난번에 친 나라는 빼고)의 요괴가 들끓는 마을
      const V = VS.filter(v => FO.natOf(v) === strong && !FO.CAPITAL[v.name] && (near[v.id] || []).some(r => GU.ROAD[r].S.length) && !(vil(v.id).iv > day - CFG.KEEP)).map(v => [GU.around(E.hot, v.id) + rnd() * 30 + (v.big ? 8 : 0), v]).sort((a, b) => b[0] - a[0])[0][1];
      const al = PAIR.map((p, j) => (p.includes(strong) && M.ally[j] ? other(j, strong) : -1)).filter(n => n >= 0), o = { id: ++M.id, n: strong, v: V.id, need: Math.round(Math.max(CFG.NEED + CFG.NEEDP * M.pw, guard(E, M, vil(V.id), strong) * FO.HD * 6 * (CFG.SCOUT + CFG.SCOUTR * rnd()))), own: 0, aid: 0, hunt: 0, al, at: t, till: t + FO.HD * H, ok: null, hn: 0, top: '' };
      M.inv.unshift(o); M.lastn = strong; M.lastd = day; vil(V.id).iv = day; near[V.id].forEach(r => { E.hot[r] = Math.max(E.hot[r], Math.min(CFG.UPMAX, E.hot[r] + CFG.UP)); }); news(['I', strong, V.id, o.need]); vnews(V.id, ['J', o.need]); M.plan = { k: 'I', n: strong, v: V.id, d: day }; stat('침공'); return;
    }
    const bj = PAIR.map((_, i) => i).sort((a, b) => M.rel[b] - M.rel[a])[0], u = { S: 30 + rnd() * 20, L: 24 + rnd() * 20, D: M.rel[bj] - 28 + (M.ally[bj] ? 14 : 0) + rnd() * 14 }, k = Object.keys(u).sort((a, b) => u[b] - u[a])[0], R = GU.ROAD.filter(r => FO.natOf(BY[r.a]) === strong && r.S.length);
    if (k === 'S') { const L = R.map(r => [rnd(), r.i]).sort((a, b) => a[0] - b[0]).slice(0, 4); L.forEach(([, r]) => { E.hot[r] = Math.max(E.hot[r], Math.min(CFG.UPMAX, E.hot[r] + CFG.STIR)); }); M.plan = { k, n: strong, d: day }; news(['S', strong]); }
    else if (k === 'L') { const r = R.map(q => [E.hot[q.i] + rnd() * 25, q.i]).sort((a, b) => b[0] - a[0])[0][1]; E.hot[r] = Math.max(E.hot[r], Math.min(CFG.UPMAX, E.hot[r] + CFG.BLOCK)); M.plan = { k, n: strong, r, d: day }; news(['L', r]); }
    else { M.rel[bj] = Math.max(0, M.rel[bj] - CFG.SPLIT); let br = 0; if (M.ally[bj] && M.rel[bj] < CFG.BREAK) { M.ally[bj] = 0; br = 1; } M.plan = { k, j: bj, d: day }; news(['D', bj, br]); } stat('계략' + k);
  }
  function end(E, W, I, ok, t) {
    const M = E.dm, s = W.vil(I.v), day = FO.dayNo(t), nw = (L, a, n) => { L.unshift([t, ...a]); if (L.length > n) L.length = n; }; I.ok = ok; I.till = Math.min(I.till, t);
    if (ok) { M.pw = Math.max(5, M.pw - CFG.WINPW); near[I.v].forEach(r => { E.hot[r] = Math.max(0, E.hot[r] - CFG.DOWN); }); I.al.forEach(n => { const j = pairOf(n, I.n); M.rel[j] = Math.min(100, M.rel[j] + CFG.WINREL); }); }
    else { M.pw = Math.max(5, M.pw - CFG.LOSEPW); near[I.v].forEach(r => { E.hot[r] = Math.min(CFG.UPMAX, E.hot[r] + CFG.LOSEUP); }); const n = (s.wa || 0) > 0 ? 1 : 2; for (let i = 0; i < n; i++) { const f = ['w', 'm', 'g', 'f'].sort((x, y) => s[y] - s[x])[0]; if (s[f] > 0) s[f]--; } s.gold *= 0.75; if (s.food) s.food *= 0.8; s.hurt += 4; }
    nw(M.news, [ok ? 'W' : 'F', I.v, I.al.length], 14); nw(s.news, ['j', ok ? 1 : 0], 12); if (E.stat) { E.stat[ok ? '막음' : '못막음'] = (E.stat[ok ? '막음' : '못막음'] || 0) + 1; } return day;
  }
  /* ---------- 이 기기의 세상 ---------- */
  const loc = {
    get(E) { const M = E.dm; return M ? { pw: Math.round(M.pw), rel: M.rel.map(Math.round), ally: M.ally, plan: M.plan, news: M.news, inv: M.inv.map(x => Object.assign({}, x, { own: Math.round(x.own), aid: Math.round(x.aid) })), my: E.ivh || {}, won: E.ivw || [] } : null; },
    hunt(E, W, r, n, b) {   // 침공당한 마을 둘레 길에서 잡은 요괴
      const M = E.dm, I = M && M.inv.find(x => onRoad(x, r)); if (!I || !n && !b) return null; const k = n + (b ? CFG.BOSS : 0), h = E.ivh = E.ivh || {}, was = h[I.id] || 0, out = { id: I.id }; h[I.id] = out.n = was + k; I.hunt += k; I.hn = 1; I.top = '나'; if (I.own + I.aid + I.hunt >= I.need) end(E, W, I, true, Date.now());
      out.got = Math.round(I.own + I.aid + I.hunt); out.ok = I.ok; if (was < CFG.HELP && out.n >= CFG.HELP) { E.merit = E.merit || {}; out.merit = E.merit[I.n] = (E.merit[I.n] || 0) + 1; out.nat = I.n; } return out;
    },
    win(E, id) { const I = E.dm && E.dm.inv.find(x => x.id === id), w = E.ivw = E.ivw || []; if (!I || !I.ok || ((E.ivh || {})[id] || 0) < CFG.HELP) return { no: 'none' }; if (w.includes(id)) return { no: 'done' }; w.unshift(id); if (w.length > 20) w.length = 20; return { ok: 1 }; }
  };
  /* ---------- 화면. U = guildui.js 가 넘겨주는 것 { W, call, okField, row, bar, left, vName, jo, F, news } ---------- */
  const NT = FO.NAT, NCOL = ['#7CF0A0', '#FF9FD6', '#FFD23F', '#FFA766'], AIDER = ['npc_guard', 'sg_ninja', 'jo_monk', 'rs_ju0'], KEEPER = ['수성장', '성 지키는 반가시라', '성 지키는 수비', '성 지키는 우크신'], nn = n => NT[n][1];
  function engine(X, U) {
    const { G } = X, S = () => X.S(), { row, bar, left, vName, jo, F } = U, dm = () => U.W().dm || null; let busy = false, sp = 0, cap = null, big = null, seen = 0, hud = 0; const AR = window.GoRPGArmy.engine(X);
    const cur = () => { const M = dm(); return M && M.inv.find(x => x.ok == null && x.till > Date.now()) || null; }, got = I => Math.min(I.need, I.own + I.aid + I.hunt), here = () => { const I = cur(); return I && G.map && !G.room && onRoad(I, GU.RS[G.map.M.id]) ? I : null; }, my = id => ((dm() || {}).my || {})[id] || 0;
    const ally = j => { const M = dm(); return M.ally[j] > FO.dayNo(Date.now()); }, tie = j => { const r = dm().rel[j]; return ally(j) ? ['동맹', '#7CF0A0'] : r < CFG.COLD ? ['견제', '#FF9A8A'] : r >= CFG.ALLY ? ['가까움', '#8FE3FF'] : ['서로 살핌', '#FFD23F']; };
    const PN = j => `${jo(nn(PAIR[j][0]), '과', '와')} ${nn(PAIR[j][1])}`, RN = r => { const R = GU.ROAD[r]; return `${jo(vName(R.a), '과', '와')} ${vName(R.b)} 사이`; };
    const PLAN = {
      S: p => ['기세 부추기기', `${nn(p.n)}의 힘이 너무 커졌다. 길마다 요괴를 풀어 발을 묶어라.`], L: p => ['길목 막기', `${RN(p.r)} 길을 틀어막아라. 장사꾼이 다니지 못하면 나라도 마른다.`],
      D: p => ['이간질', `${PN(p.j)} 사이가 너무 좋구나. 헛소문을 퍼뜨려 갈라놓아라.`], I: p => ['침공', p.v ? `${jo(vName(p.v), '을', '를')} 쳐라! 인간들의 성벽이 얼마나 버티는지 보자.` : '물러서지 말고 몰아쳐라!']
    };
    const NEWS = {
      S: q => `요괴왕이 ${nn(q[2])} 땅의 요괴를 부추겼어요`, L: q => `요괴왕이 ${RN(q[2])} 길목을 막게 했어요`, D: q => `요괴왕의 헛소문으로 ${PN(q[2])} 사이가 멀어졌어요${q[3] ? '. 동맹도 깨졌어요' : ''}`, I: q => `요괴왕의 군세가 ${nn(q[2])}의 ${jo(vName(q[3]), '으로', '로').replace('울으로', '울로')} 쳐들어왔어요`,
      W: q => `${vName(q[2])}에서 요괴왕의 침공을 막아 냈어요${q[3] ? '. 이웃 나라의 원군도 함께했어요' : ''}`, F: q => `${jo(vName(q[2]), '이', '가')} 요괴왕의 군세에 짓밟혔어요`, A: q => `${jo(PN(q[2]), '이', '가')} 요괴에 맞서 동맹을 맺었어요`, Z: q => `${PN(q[2])}의 동맹이 끝났어요`
    };
    /* ---------- 창 ---------- */
    function invRow(I) {
      const g = got(I), n = my(I.id), R = (near[I.v] || []).map(r => GU.ROAD[r]).filter(r => r.S.length), P = (x, c, t) => (x > 0 ? `<b style="color:${c};white-space:nowrap">${t} ${F(x)}</b>` : ''), part = [P(I.own, '#FFD23F', `${nn(I.n)} 군사`), P(I.aid, '#8FE3FF', '동맹국 원군'), P(I.hunt, '#7CF0A0', '모험가')].filter(Boolean).join(' · ');
      const run = I.ok == null, vis = new Set(S().visited || []), L = R.flatMap(r => r.S).filter(s => vis.has(s)).slice(0, 4).map(vName2);
      return `<li class="rg-row" style="border-left:5px solid ${run ? '#FF6B6B' : I.ok ? '#7CF0A0' : '#FF9F45'}"><span class="grow"><span class="nm"><b style="color:${run ? '#FF9A8A' : I.ok ? '#7CF0A0' : '#FFB36B'}">${nn(I.n)} ${vName(I.v)}</b> <small style="color:#9AE6FF;white-space:nowrap">${run ? `${left(I.till)} 남음` : I.ok ? '막아 냈어요' : '막지 못했어요'}</small></span><span class="ds">물리친 요괴 <b style="color:#FFE45C">${F(g)}/${F(I.need)}</b>${part ? ` (${part})` : ''}${bar(g, I.need, I.ok === false ? '#FF9F45' : '#7CF0A0')}</span>`
        + `<span class="ds">${I.al.length ? `원군을 보낸 나라: ${I.al.map(nn).join(', ')}` : '원군을 보낼 동맹국이 없었어요'}${I.hn ? ` · 함께한 모험가 ${I.hn}명${I.top ? ` · 으뜸 ${String(I.top).replace(/[<>&"]/g, '')}` : ''}` : ''}</span>`
        + (run ? `<span class="ds"><b style="color:#FFF4D0">싸움터</b> ${R.map(r => RN(r.i)).slice(0, 3).join(', ')}${L.length ? `<br><b style="color:#7CF0A0">가 본 사냥터</b> ${L.join(', ')}` : ''}</span>` : '') + (run || n ? `<span class="ds"><b style="color:${n >= CFG.HELP ? '#7CF0A0' : '#FFD23F'}">내가 물리친 요괴 ${n}${n >= CFG.HELP ? '마리 · 공로를 세웠어요' : `/${CFG.HELP}`}</b></span>` : '') + `</span>${I.ok && n >= CFG.HELP ? `<button type="button" class="rg-mini" data-invwin="${I.id}" ${(dm().won || []).includes(I.id) || busy ? 'disabled' : ''}>${(dm().won || []).includes(I.id) ? '받았어요' : `승전 상<br>${F(prize())} G`}</button>` : ''}</li>`;
    }
    const vName2 = s => (BY[s] || (D.MAPS.find(m => m.id === s)) || {}).name || s, prize = () => Math.round(D.F.monGold(S().lv) * D.F.payK * CFG.PRIZE);
    function html() {
      const M = dm(); if (!M) return '<p class="sub">요괴왕의 움직임을 살피고 있어요…</p>'; const I = cur(), p = M.plan && PLAN[M.plan.k] ? PLAN[M.plan.k](M.plan) : null, old = M.inv.filter(x => x !== I && x.ok != null), pw = Math.round(M.pw);
      return `<p class="sub">요괴왕은 게임 하루(실제 6시간)마다 세상 형편을 보고 계략을 하나씩 써요. 군세가 ${CFG.INV}을 넘으면 마을로 쳐들어와요. 모두가 물리친 요괴를 더해 정해진 수를 채우면 침공을 막아요.</p>`
        + (I ? `<h4 style="color:#FF9A8A">지금 쳐들어온 곳</h4><ul class="rg-list">${invRow(I)}</ul>` : '')
        + `<ul class="rg-list">${row(`<b style="flex:none;width:52px;text-align:center;font-size:22px;color:${pw >= CFG.INV ? '#FF6B6B' : pw >= 40 ? '#FF9F45' : '#7CF0A0'}">${pw}</b>`, '요괴왕의 군세', `${pw >= CFG.INV ? '언제든 쳐들어올 수 있어요' : pw >= 40 ? '군사를 모으고 있어요' : '잠시 숨을 고르고 있어요'}${bar(pw, 100, pw >= CFG.INV ? '#FF6B6B' : '#FF9F45')}`)}${p ? row('<b style="flex:none;width:52px;text-align:center;font-size:15px;color:#C78BFF">계략</b>', `${p[0]}`, `<span style="color:#FFF4D0">「${M.plan.s ? window.GoRPGMind.esc(M.plan.s) : p[1]}」</span>`) : ''}</ul>`
        + `<h4>네 나라 사이</h4><ul class="rg-list">${PAIR.map((_, j) => { const t = tie(j); return row(`<b style="flex:none;width:52px;text-align:center;font-size:14px;color:${t[1]}">${t[0]}</b>`, `${PN(j)}`, `${ally(j) ? '한쪽이 침공당하면 원군을 보내요' : t[0] === '견제' ? '국경을 지키느라 침공을 막는 힘이 15% 줄어요' : '요괴왕의 군세가 커지면 가까워져요'}`); }).join('')}</ul><p class="sub">힘이 한쪽으로 기울면 서로 견제하고, 요괴왕이 강해지면 손을 잡아요. 점수와 무역, 방어 협정은 수도의 외교관이 알려 줘요.</p>`
        + (old.length ? `<h4>지난 침공</h4><ul class="rg-list">${old.slice(0, 5).map(invRow).join('')}</ul>` : '') + `<h4>요괴왕 소식</h4><ul class="rg-list">${U.news(M.news.filter(q => NEWS[q[1]]).slice(0, 8).map(q => [q[0], NEWS[q[1]](q)]))}</ul>`;
    }
    function siegeHtml() { const I = cur(); return X.head(KEEPER[I ? I.n : 0], I ? `${jo(vName(I.v), '을', '를')} 함께 지켜 주시오` : '침공이 끝났어요') + (I ? `<ul class="rg-list">${invRow(I)}</ul><p class="sub">마을 밖 싸움터에서 요괴를 잡으면 돼요. ${CFG.HELP}마리를 넘기면 상금과 공로를 받고, 막아 내면 승전 상도 받아요.</p>` : '') + '<div class="rg-tabs"><button type="button" class="rg-mini" data-world="y">요괴왕 소식 보기</button></div>'; }
    const invadedAt = V => { const I = cur(); return I && I.v === V.id ? I : null; };
    function defs(V) {
      const I = invadedAt(V); if (!I) return []; return [{ key: 'siege', name: KEEPER[I.n], img: ['npc_guard', 'npc_jp2', 'jo_militia', 'rs_ju0'][I.n], h: 68, color: '#FF9A8A', nearSay: '요괴왕의 군세가 몰려오고 있소!', lines: ['힘을 보태 주시오.'] },
        ...I.al.map(n => ({ name: `${nn(n)} 원군`, img: AIDER[n], h: 66, color: NCOL[n], lines: [`${nn(n)}에서 도우러 왔소. 요괴 앞에서는 이웃이오.`] }))];
    }
    /* ---------- 싸움터 ---------- */
    function enter(M) {
      sp = 2; cap = big = null; const I = here(); if (!I || !U.okField()) return; X.say(`요괴왕의 군세가 ${jo(vName(I.v), '으로', '로').replace('울으로', '울로')} 가고 있어요. 요괴를 물리쳐 침공을 막으세요!`, 5);
      [I.n, ...I.al].forEach((n, j) => { const p = X.roadSpot(100 + j * 60, 420 + j * 80); if (p) G.npcs.push({ key: 'troop', def: { name: j ? `${nn(n)} 원군` : `${nn(n)} 군사`, img: AIDER[n], h: 66, color: NCOL[n], lines: [j ? '동맹의 약속을 지키러 왔소.' : '여기가 뚫리면 마을이 위험하오!'] }, worker: true, x: p.x, y: p.y, hx: p.x, hy: p.y, face: j ? -1 : 1, ph: j * 2, wt: 1, vx: 0, vy: 0, walker: true, range: 40, spd: 26 }); });
    }
    function put(M, p, o, k) { const m = X.mk(Object.assign({}, M.mon, o), M.rec); Object.assign(m, { inv: true, x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, aggro: true }); m.max = m.hp = Math.round(m.hp * k); G.mons.push(m); return m; }
    function tick(dt) {
      const I = cur(); if (I && I.id !== seen && G.map && !G.room) { seen = I.id; if (!here()) X.say(`요괴왕이 ${nn(I.n)}의 ${jo(vName(I.v), '으로', '로').replace('울으로', '울로')} 쳐들어왔어요. 세상 소식에서 살펴보세요`, 5); }
      hud = 0; const h = here(); if (big && !h) big.o.stop = 1; if (big) { big.run(dt); if (big.o.mc) return; } if (!h || !U.okField() || G.dead) return;
      if (!big && !X.sync()) { const p = AR.MC && X.cut() && X.roadSpot(480, 820) || X.roadSpot(260, 560) || X.roadSpot(140, 900), M0 = G.map.M, T = [h.n, ...h.al]; if (p) { const o = { x: p.x, y: p.y, big: true, make: (x, y) => Object.assign(put(M0, { x, y }, { name: `요괴왕의 졸개 ${M0.mon.name}` }, 1.2), { aggro: false }), arm: () => [`rs_${['kr', 'jp', 'cn', 'ju'][T[Math.floor(Math.random() * T.length)]]}${Math.random() < 0.6 ? 0 : 1}`, '군사'], cine: { id: 'd' + h.id, us: T.length > 1 ? '나라들의 군사가 모였습니다' : `${nn(h.n)}의 군사가 나아갑니다`, usSub: '요괴왕의 군세를 막으러 행군해요', them: '요괴왕의 군세', themSub: '요괴 떼가 길을 메우고 몰려와요' } }; big = { o, run: AR.field(o) }; } }   // 요괴왕의 졸개 떼와 여러 나라 군사 (army.js)
      hud = h; const M = G.map.M; if ((sp -= dt) > 0) return; sp = 9; const L = G.mons.filter(m => m.inv && !m.cr && !m.dead); if (L.length >= 6) return;
      for (let i = 0; i < 3; i++) { const p = X.roadSpot(220, 520); if (p) put(M, p, { name: `요괴왕의 졸개 ${M.mon.name}`, kind: 'aggro' }, 1.2); }
      if (!cap) { const p = X.roadSpot(360, 800); if (p) { cap = put(M, p, { name: `요괴왕의 선봉장 ${M.mon.name}`, h: Math.round((M.mon.h || 64) * 1.6), kind: 'aggro' }, 12); Object.assign(cap, { hb: true, exp: cap.exp * 8, gold: cap.gold * 8, atk: Math.round(cap.atk * 1.4), r: 22 }); } }
    }
    function draw(c, cx, cy, w) {   // 화면 위쪽: 함께 물리친 요괴 수
      if (!hud) return; const I = hud, g = got(I), W1 = Math.min(280, w * 0.5), x = cx + w / 2 - W1 / 2, y = cy + 104, k = g / I.need; c.save(); c.fillStyle = '#1D2340'; c.fillRect(x - 3, y - 3, W1 + 6, 16); c.fillStyle = '#FF6B6B'; c.fillRect(x, y, W1, 10); c.fillStyle = '#7CF0A0'; c.fillRect(x, y, W1 * k, 10);
      c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.fillStyle = '#FFFFFF'; const t = `침공 막기 ${F(g)}/${F(I.need)} · 나 ${my(I.id)} · ${left(I.till)}`; c.strokeText(t, cx + w / 2, y + 30); c.fillText(t, cx + w / 2, y + 30); c.restore();
    }
    // 사냥 결과가 돌아왔을 때 (guildui.js 의 flush)
    function result(r, g) {
      const M = dm(), I = M && M.inv.find(x => x.id === r.id); if (!I) return; I.hunt = Math.max(I.hunt, r.got - I.own - I.aid); if (r.n > my(I.id)) (M.my = M.my || {})[I.id] = r.n;
      if (r.merit) { const x = Math.max(100, Math.round(g * CFG.HELP)); (U.W().merit = U.W().merit || {})[r.nat] = r.merit; S().gold += x; X.dirty(); X.say(`${nn(r.nat)}에 공로를 세웠어요 · 상금 ${F(x)} G`, 4.5); }
      if (r.ok && I.ok == null) { I.ok = true; I.till = Math.min(I.till, Date.now()); hud = 0; G.mons.forEach(m => { if (m.inv && !m.dead) { m.dead = true; m.noRespawn = true; } }); G.title = { t: 0, text: '요괴왕의 침공을 막아 냈어요', sub: my(I.id) >= CFG.HELP ? '세상 소식의 요괴왕에서 승전 상을 받으세요' : `${jo(vName(I.v), '이', '가')} 무사해요` }; X.redraw(['world', 'siege']); }
    }
    function click(d) {
      if (d.invwin == null) return false; const id = +d.invwin; if (busy) return true; busy = true;
      U.call('rpg_inv_win', { p_id: id }, () => U.local(E => loc.win(E, id))).then(r => { if (!r || r.no) { X.say(r && r.no === 'done' ? '이미 받은 상이에요' : '승전 상을 받지 못했어요', 3); if (r && r.no === 'done') (dm().won = dm().won || []).push(id); return; } const x = prize(); (dm().won = dm().won || []).push(id); S().gold += x; X.dirty(); X.float(G.px, G.py - 80, `+${F(x)} G`, '#FFE45C', true); X.say(`승전 상 ${F(x)} G를 받았어요`, 3.5); }).catch(e => X.say((e && e.message) || '승전 상을 받지 못했어요', 3)).then(() => { busy = false; X.redraw(['world', 'siege']); }); return true;
    }
    return { html, siegeHtml, defs, enter, tick, draw, result, click, here, cur };
  }
  window.GoRPGDemon = { NOWAR, REL0, CFG, PAIR, pairOf, other, near, onRoad, tick, end, loc, engine, now: M => (M && M.inv.find(x => x.ok == null && x.till > Date.now())) || null };
})();
