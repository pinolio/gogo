/* =========================================================
 * skillcom RPG — 살아가는 세상 4단계: 상단 부탁과 친분도 (선생님 2026-12-27 「상단의 퀘스트를 하면 친분도가 높아져 물품을 저렴하게 구할 수 있다」)
 *  king.js 다음, guildui.js 앞에서 부를 것 · guildui.js 의 engine 이 여기 engine 을 불러 씀
 *
 *  부탁  : 상단마다 게임 하루(실제 6시간)에 하나. 관리하는 마을에 모자란 기본 채집물을 가져다 달라고 함. 한 사람이 부탁마다 한 번
 *  호위  : 사냥터에서 만난 마차를 노리는 요괴를 두 번 물리침. 호위한 마차는 도착할 때까지 짐을 잃지 않음. 한 사람이 게임 하루에 DAYE 번
 *  길 지키기: 상단마다 게임 하루에 하나. 상단이 자주 다니는 길에서 요괴 KILL 마리를 잡으면 품삯과 친분 +HUNT. 날짜와 상단 번호만으로 정해져 서버에는 들어준 날(rpg_fond.hd)만 적음 (작업도구/rpg_ghunt_v13_run.sql)
 *  친분도: 0~100, 계정에 붙음(캐릭터 셋이 함께 씀). 높으면 그 상단이 관리하는 마을의 물건이 싸짐. 마차를 습격하면 크게 떨어지고, 미움이 있으면 부탁과 호위를 맡기지 않음
 *  ※ CFG 숫자를 고치면 gogo-work 작업도구/rpg_bond_v4_body.sql 도 같이 고칠 것
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, GU = window.GoRPGGuild, FO = window.GoRPGFolk, D = window.GoRPGData, VS = D.KOREA.VIL, GL = GU.LIST;
  const CFG = { VALUE: 500, MINQ: 10, MAXQ: 40, PAY: 1.2, PICK: 5, ASK: 8, ESC: 6, ROB: 25, MAX: 100, DAYE: 4, CUT: 0.3, INF: 0.5, WAVES: [3, 4], TIME: 80, NEAR: 120, LOAD: 100, BITE: 3, PRIZE: 15, KILL: 40, HUNT: 6, HROADS: 8, HCAP: 50 };
  const RANK = [[0, '처음 보는 사이', 0, '#9AE6FF'], [20, '단골', 0.05, '#7CF0A0'], [50, '벗', 0.1, '#FFD23F'], [80, '귀한 손님', 0.15, '#FF9FD6']], BAD = [[-100, '원수', 0, '#FF6B6B'], [-49, '껄끄러운 사이', 0, '#FF9A8A']], rankOf = n => (n < 0 ? BAD[n <= -50 ? 0 : 1] : RANK.filter(r => (n || 0) >= r[0]).pop());   // 0 아래 = 악명 (standing.js)
  /* ---------- 게임 하루에 한 번 새 부탁 ---------- */
  function tick(E, W, MK, t, rnd) {
    const d = FO.dayNo(t); if (!E.g || E.g.every(g => g.ask && g.ask.d === d)) return; const own = GL.map(() => []); VS.forEach(V => { const o = GU.ownOf(E.inf[V.id]); if (o >= 0) own[o].push(V); });
    E.g.forEach((g, i) => {
      const old = g.ask; if (old && old.d === d) return; const L = []; (own[i].length ? own[i] : [VL.BY[GL[i].home]]).forEach(V => VL.BASIC.forEach(k => { if (!old || old.v !== V.id || old.k !== k) L.push([W.stock(V, k, t) / MK.need(V, k), V.id, k]); }));
      const [r, v, k] = L.sort((a, b) => a[0] - b[0])[Math.floor(rnd() * Math.min(CFG.PICK, L.length))], P = VL.PRICE[k], q = Math.min(CFG.MAXQ, Math.max(CFG.MINQ, Math.round(CFG.VALUE / P)));
      g.ask = { d, v, k, q, w: Math.round(r * 100), pay: Math.round(q * P * Math.max(1, MK.rateAt(VL.BY[v], k, W.stock(VL.BY[v], k, t))) * CFG.PAY), hn: 0 };
    });
  }
  /* ---------- 오늘의 길 지키기: 본거지에서 가까운 길 가운데 하나 ---------- */
  const ROADS = GL.map(x => { const o = [], seen = new Set([x.home]); let L = [x.home]; while (L.length && o.length < CFG.HROADS) { const N = []; L.forEach(v => (GU.ADJ[v] || []).forEach(r => { const R = GU.ROAD[r], w = R.a === v ? R.b : R.a; if (R.S.length && !o.includes(r) && o.length < CFG.HROADS) o.push(r); if (!seen.has(w)) { seen.add(w); N.push(w); } })); L = N; } return o; });
  const huntOf = (g, d) => { const R = ROADS[g]; return { d, r: R[Math.floor(window.GoRPGLife.hash(d, 960 + g) * R.length)], q: CFG.KILL }; };
  /* ---------- 이 기기의 세상 (서버가 없을 때) ---------- */
  const me = (E, g) => { const b = E.bond || (E.bond = {}); return b[g] || (b[g] = { n: 0, ad: null, ed: null, en: 0 }); }, today = () => FO.dayNo(Date.now());
  const loc = {
    fond: E => Object.fromEntries(Object.entries(E.bond || {}).map(([g, b]) => [g, b.n])), done: E => Object.entries(E.bond || {}).filter(([, b]) => b.ad === today()).map(([g]) => +g), esc: E => Object.values(E.bond || {}).reduce((a, b) => a + (b.ed === today() ? b.en : 0), 0),
    ask(hate, g) {
      const { E, vil, save } = VL.local(), a = E.g[g].ask, b = me(E, g); if (!a || a.d !== today()) return { no: 'old' }; if (hate[g]) return { no: 'hate' }; if (b.ad === a.d) return { no: 'done' };
      b.ad = a.d; b.n = Math.min(CFG.MAX, b.n + CFG.ASK); a.hn++; E.inf[a.v][g] += CFG.INF; E.g[g].cap += a.pay * CFG.CUT; vil(a.v).news.unshift([Date.now(), 'Q', a.k, a.q, g]); save(); window.GoRPGMarket.give(a.v, a.k, a.q); return { fond: b.n, pay: a.pay, k: a.k, q: a.q };
    },
    escort(hate, id) {
      const { E, save } = VL.local(), g = Math.floor(id / 100), c = E.g[g] && E.g[g].car[id % 100], b = me(E, g), d = today(); if (!c || !c.k || c.st !== 'g' || c.arr <= Date.now() || c.hit === c.dep || c.esc === c.dep) return { no: 'gone' }; if (hate[g]) return { no: 'hate' }; if (loc.esc(E) >= CFG.DAYE) return { no: 'day' };
      c.esc = c.dep; if (b.ed !== d) { b.ed = d; b.en = 0; } b.en++; b.n = Math.min(CFG.MAX, b.n + CFG.ESC); E.inf[c.to][g] += CFG.INF; save(); return { fond: b.n, g };
    },
    hunts: () => { const { E } = VL.local(); return E.g ? { hd: Object.entries(E.bond || {}).filter(([, b]) => b.hd === today()).map(([g]) => +g) } : null; },
    hunt(hate, g, d) { const { E, save } = VL.local(), b = me(E, g); if (d !== today()) return { no: 'old' }; if (hate[g]) return { no: 'hate' }; if (b.hd === d) return { no: 'done' }; b.hd = d; b.n = Math.min(CFG.MAX, b.n + CFG.HUNT); E.g[g].cap += CFG.HCAP; save(); return { fond: b.n }; },
    rob(E, g) { const b = me(E, g); b.n = Math.max(window.GoRPGStanding.CFG.LOW, b.n - CFG.ROB); return b.n; }
  };

  // 길 지키기는 다른 세상 소식과 따로 부름: 서버에 함수가 없으면 이 부탁만 조용히 숨김
  let Q = { at: 0 }, okH = true, waitH = null;
  async function callH(fn, arg, back) {
    const h = window.GameHub; if (!(h && h.mode === 'online' && h._sb && h.user)) return back(); if (!okH) return null; const { data, error } = await h._sb.rpc(fn, arg);
    if (error) { if (/schema cache|does not exist/i.test(error.message || '')) { okH = false; return null; } throw new Error(error.message || '부탁을 전하지 못했어요'); } return data;
  }
  const loadH = () => { if (Date.now() - Q.at < 90e3 && Q.d === today()) return Promise.resolve(Q); return (waitH = waitH || Promise.resolve().then(() => callH('rpg_ghunt_get', {}, loc.hunts)).then(r => { Q = Object.assign({}, r || {}, { at: Date.now(), d: today() }); }, () => { Q.at = Date.now() - 60e3; Q.d = today(); }).then(() => { waitH = null; return Q; })); };

  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { W, call, hate, okField, row, dot, bar, left, nm, vName, jo, F, load }
    const { G } = X, S = () => X.S(), { row, dot, bar, left, nm, vName, jo, F } = U, W = U.W; let busy = false, run = null;   // run = { q 마차, n 마차 NPC, wave, t 남은 시간, load 짐 }
    const fond = g => (W().fond || {})[g] || 0, hate = g => (W().hate || {})[g] || 0, on = () => !!W().ask, have = k => (S().inv.find(x => x.id === 'm_' + k) || {}).n || 0;
    const askOf = g => { const a = on() && W().ask[g]; return a && a.d === today() ? a : null; }, did = g => (W().askd || []).includes(g), asksAt = id => (on() ? GL.map(L => L.i).filter(g => { const a = askOf(g); return a && a.v === id; }) : []);
    const off = g => rankOf(fond(g))[2], endAt = () => FO.T0 + (today() + 1) * FO.HD * 3600e3;
    const NO = { old: '새 부탁이 올라왔어요. 다시 살펴보세요', hate: '이 상단이 아직 화가 나 있어요', done: '이 부탁은 이미 들어주었어요', gone: '마차가 이미 떠났거나 다른 사람이 호위했어요', day: `호위는 게임 하루에 ${CFG.DAYE}번까지 맡겨요` };
    function up(g, n) { const a = rankOf(fond(g)), b = rankOf(n); (W().fond = W().fond || {})[g] = n; if (b[2] > a[2]) G.title = { t: 0, text: `${jo(GL[g].name, '과', '와')} ${b[1]}`.replace(/ 벗$/, ' 벗이 되었어요').replace(/ (단골|귀한 손님)$/, ' $1 사이가 되었어요'), sub: `이 상단이 관리하는 마을의 물건이 ${Math.round(b[2] * 100)}% 싸져요` }; }
    /* ---------- 길 지키기 ---------- */
    let giving = false; const pend = {}, onH = () => on() && !!Q.hd, didH = g => (Q.hd || []).includes(g), box = () => { const s = S(), d = today(); if (!s.ghunt || s.ghunt.d !== d) s.ghunt = { d, k: {} }; return s.ghunt.k; };
    const freshH = () => { if (Date.now() - Q.at > 90e3 || Q.d !== today()) loadH().then(() => X.redraw(['world', 'gask', 'stat'])); };
    function huntRow(g, here) {
      if (!onH()) return ''; const a = huntOf(g, today()), R = GU.ROAD[a.r], n = Math.min(a.q, box()[g] || 0), h = hate(g), dn = didH(g), vis = new Set(S().visited || []), st = R.S.filter(s => vis.has(s)).map(s => VL.BY[s] && VL.BY[s].name).filter(Boolean).slice(0, 3);
      return row(dot(g), `${here ? '' : `<b style="color:${GL[g].color}">${GL[g].name}</b> `}마차가 다니는 길 지키기`, `${vName(R.a)} ~ ${vName(R.b)} 사이 길에서 요괴 ${a.q}마리 · 품삯 · 친분 +${CFG.HUNT}${st.length ? `<br>가 본 사냥터: ${st.join(', ')}` : ''}<br><b style="color:${h ? '#FFB36B' : dn ? '#7CF0A0' : '#FFD23F'}">${h ? '미움을 먼저 풀어야 해요' : dn ? '들어준 부탁이에요. 다음 부탁을 기다려 주세요' : `물리친 요괴 ${n}/${a.q}`}</b>${h || dn ? '' : bar(n, a.q, '#FFD23F')}`, !dn && !h && n >= a.q ? `<button type="button" class="rg-mini" data-ghunt="${g}" ${giving ? 'disabled' : ''}>품삯<br>받기</button>` : '');
    }
    function hunted(r, gold) {
      if (!onH()) return; GL.forEach((_, g) => { if (didH(g) || hate(g)) return; const a = huntOf(g, today()); if (a.r !== r) return; const b = box(), n = b[g] = (b[g] || 0) + 1; if (gold) pend[g] = pend[g] ? pend[g] * 0.9 + gold * 0.1 : gold; if (n === 1) X.say(`${GL[g].name}의 부탁: 이 길의 요괴 ${a.q}마리를 물리쳐 주세요`, 3.5); if (n === a.q) { X.dirty(); giveH(g); } });
    }
    async function giveH(g) {
      const d = today(), a = huntOf(g, d); if (giving || didH(g) || !onH() || (box()[g] || 0) < a.q) return; giving = true;
      try {
        const r = await callH('rpg_ghunt_done', { p_g: g, p_d: d }, () => loc.hunt(W().hate || {}, g, d));
        if (!r || r.no) { X.say(NO[r && r.no] || '부탁을 전하지 못했어요', 3); if (r && r.no === 'done') Q.hd.push(g); else W().at = 0; }
        else { const pay = Math.max(100, Math.round((pend[g] || S().lv * 4) * CFG.PRIZE)); S().gold += pay; Q.hd.push(g); up(g, r.fond); X.dirty(); X.float(G.px, G.py - 80, `+${F(pay)} G`, '#FFE45C', true); X.say(`${GL[g].name}의 길을 지켰어요 · 품삯 ${F(pay)} G · 친분 ${r.fond}`, 4.5); }
      } catch (e) { X.say((e && e.message) || '부탁을 전하지 못했어요', 3); } giving = false; X.redraw(['gask', 'world', 'stat']);
    }
    /* ---------- 상단 행수 (부탁이 있는 마을과 본거지) ---------- */
    const IMG = ['npc_vil4', 'npc_jp2', 'npc_cn2', 'npc_ju2'];
    function defs(V) {
      if (!on()) return []; const L = asksAt(V.id), g = L.length ? L[0] : GL.findIndex(x => x.home === V.id); if (g < 0) return []; const a = L.length ? askOf(g) : null;
      return [{ key: 'gask', name: `${GL[g].name} 행수`, img: IMG[FO.natOf(V)], h: 66, color: GL[g].color, lines: ['어서 오시오.'], nearSay: a && !did(g) && !hate(g) ? `${nm(a.k)} ${a.q}개를 구하고 있소` : '먼 길 오느라 고생했소' }];
    }
    const fondRow = g => { const n = fond(g), r = rankOf(n), x = RANK[RANK.indexOf(r) + 1]; return row(`<b style="flex:none;width:52px;text-align:center;font-size:20px;color:${r[3]}">${n}</b>`, `${jo(GL[g].name, '과', '와')}의 친분 <small style="color:${r[3]};white-space:nowrap">${r[1]}</small>`, `${r[2] ? `관리하는 마을의 물건이 ${Math.round(r[2] * 100)}% 싸요` : n < 0 ? '이만큼 악명이 쌓여 있어요. 부탁을 들어주면 풀려요' : '아직 깎아 주지 않아요'}${x && x[2] ? ` · ${x[0]}이 되면 ${x[1]} ${Math.round(x[2] * 100)}%` : ''}${bar(n, CFG.MAX, r[3])}`); };
    function askRow(g, here) {
      const a = askOf(g); if (!a) return ''; const n = have(a.k), ok = n >= a.q, h = hate(g), dn = did(g), T = h ? '미움을 먼저 풀어야 해요' : dn ? '들어준 부탁이에요. 다음 부탁을 기다려 주세요' : here ? `가진 것 ${F(n)}/${a.q}개` : `${vName(a.v)}의 행수에게 가져가세요 · 가진 것 ${F(n)}/${a.q}개`;
      return row(X.icon('m_' + a.k), `${here ? '' : `<b style="color:${GL[g].color}">${GL[g].name}</b> `}${nm(a.k)} ${a.q}개`, `${vName(a.v)}에 기준의 ${a.w}%뿐이에요 · 값 <b style="color:#FFD23F">${F(a.pay)} G</b> · 친분 +${CFG.ASK}<br><b style="color:${h ? '#FFB36B' : dn || ok ? '#7CF0A0' : '#9AE6FF'}">${T}</b>${here ? ` · ${left(endAt())} 남음` : ''}${a.hn ? ` · 도운 모험가 ${F(a.hn)}명` : ''}`, here && !dn && !h ? `<button type="button" class="rg-mini" data-gask="${g}" ${ok && !busy ? '' : 'disabled'}>건네기</button>` : '');
    }
    function html() {
      const V = G.map.M, L = asksAt(V.id), home = GL.findIndex(x => x.home === V.id), g = L.length ? L[0] : home; if (g < 0 || !on()) return X.head('상단 행수', '행수가 길을 떠났어요'); freshH(); const all = L.includes(home) || home < 0 ? L : [...L, home];
      return X.head(`${GL[g].name} 행수`, GL[g].desc) + all.map(i => `<h4>${GL[i].name}</h4><ul class="rg-list">${L.includes(i) ? askRow(i, true) : askRow(i, false)}${huntRow(i, true)}${fondRow(i)}</ul>`).join('') + (U.more ? U.more(g) : '') + `<p class="sub">부탁은 게임 하루(실제 6시간)마다 바뀌어요. 다른 마을에서 싸게 구해 와도 돼요. 부탁을 들어주면 그 마을에 물건이 채워지고 상단의 힘도 자라요.</p><p class="sub">길에서 만난 마차를 <b>호위</b>하면 친분 +${CFG.ESC}, 마차를 습격하면 친분 −${CFG.ROB}이에요.</p><div class="rg-tabs"><button type="button" class="rg-mini" data-world="g">모든 상단 보기</button></div>`;
    }
    /* ---------- 세상 소식 「상단」 위쪽 ---------- */
    function listHtml() {
      if (!on()) return ''; freshH(); const seen = new Set(S().visited || []), known = g => { const R = GU.ROAD[huntOf(g, today()).r]; return seen.has(R.a) + seen.has(R.b); }, HL = onH() ? GL.map(x => x.i).sort((a, b) => didH(a) - didH(b) || known(b) - known(a)) : [], L = GL.map(x => x.i).filter(g => askOf(g)).sort((a, b) => did(a) - did(b) || seen.has(askOf(b).v) - seen.has(askOf(a).v)), here = G.map && G.map.M.id;
      return `<h4>상단의 부탁 <small style="color:#9AE6FF">${left(endAt())} 뒤에 바뀌어요</small></h4><ul class="rg-list">${L.map(g => askRow(g, askOf(g).v === here)).join('')}</ul>${HL.length ? `<h4>마차가 다니는 길 지키기</h4><ul class="rg-list">${HL.map(g => huntRow(g, false)).join('')}</ul>` : ''}<h4>상단 ${GL.length}곳</h4>`;
    }
    const fondTxt = g => { if (!on()) return ''; const n = fond(g), r = rankOf(n); return `<br><b style="color:${r[3]}">친분 ${n} · ${r[1]}${r[2] ? ` · 물건 값 −${Math.round(r[2] * 100)}%` : ''}</b>`; };
    async function give(g) {
      const a = askOf(g); if (!a || busy || did(g) || have(a.k) < a.q || !G.map || G.map.M.id !== a.v) return; busy = true;
      try {
        const r = await U.call('rpg_ask_done', { p_g: g, p_d: a.d }, () => loc.ask(W().hate || {}, g)); if (!r || r.no) { X.say(NO[r && r.no] || '부탁을 전하지 못했어요', 3); if (r && r.no === 'done') (W().askd = W().askd || []).push(g); W().at = 0; }
        else { X.take('m_' + r.k, r.q); S().gold += r.pay; (W().askd = W().askd || []).push(g); a.hn++; up(g, r.fond); const n = G.npcs.find(x => x.key === 'gask'); if (n) n.def.nearSay = '고맙소. 덕분에 살았소!'; X.dirty(); window.GoRPGMarket.stale(); X.float(G.px, G.py - 80, `+${F(r.pay)} G`, '#FFE45C', true); X.say(`${nm(r.k)} ${r.q}개를 건넸어요 · ${jo(GL[g].name, '과', '와')}의 친분 ${r.fond}`, 4); }
      } catch (e) { X.say((e && e.message) || '부탁을 전하지 못했어요', 3); } busy = false; X.redraw(['gask', 'world']);
    }
    /* ---------- 마차 호위 ---------- */
    const why = q => (!on() ? '' : hate(q.g) ? NO.hate : q.esc ? '이미 다른 모험가가 호위한 마차예요' : (W().escn || 0) >= CFG.DAYE ? NO.day : q.at - Date.now() < 12e4 ? '곧 닿을 마차라 호위가 필요 없어요' : ''), can = q => on() && !why(q) && !run;
    const cartTxt = q => (on() ? `<p class="sub"><b style="color:${rankOf(fond(q.g))[3]}">친분 ${fond(q.g)} · ${rankOf(fond(q.g))[1]}</b> · 호위하면 마차를 노리는 요괴를 두 번 물리쳐요. 친분 +${CFG.ESC}, 품삯, 짐도 무사히 닿아요. 게임 하루에 ${CFG.DAYE}번까지(오늘 ${W().escn || 0}번).${why(q) ? `<br><b style="color:#FFB36B">${why(q)}</b>` : ''}</p>` : '');
    function wave() {
      const M = G.map.M, n = CFG.WAVES[run.wave++]; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + run.wave, m = X.mk(Object.assign({}, M.mon, { name: `마차를 노리는 ${M.mon.name}`, kind: 'aggro' }), M.rec); let x = run.n.x + Math.cos(a) * 210, y = run.n.y + Math.sin(a) * 130; if (X.solid(G.map, x, y)) { x = run.n.x + Math.cos(a) * 70; y = run.n.y + 20 + Math.sin(a) * 20; } if (X.solid(G.map, x, y)) { x = run.n.x; y = run.n.y + 24; } Object.assign(m, { gw: true, x, y, hx: run.n.x, hy: run.n.y + 20, noRespawn: true, aggro: true }); m.max = m.hp = Math.round(m.hp * 1.5); run.pay = m.gold; G.mons.push(m); }
      X.say(run.wave === 1 ? '마차를 노리는 요괴가 나타났어요. 짐이 다 떨어지기 전에 물리치세요!' : '요괴가 한 번 더 몰려와요!', 3.5);
    }
    function start() { const n = G.npcs.find(q => q.key === 'cart'); if (!n || !U.okField() || !can(n.cart)) return; run = { q: n.cart, n, map: G.map, wave: 0, t: CFG.TIME, load: CFG.LOAD, pay: 0 }; n.still = true; wave(); }
    function stop(t) { if (!run) return; run = null; G.mons.forEach(m => { if (m.gw && !m.dead) { m.dead = true; m.noRespawn = true; } }); if (t) X.say(t, 3.5); }
    async function finish() {
      const r0 = run, q = r0.q; run = null; q.esc = 1; let r; try { r = await U.call('rpg_escort_done', { p_id: q.id }, () => loc.escort(W().hate || {}, q.id)); } catch (e) { X.say((e && e.message) || '호위를 알리지 못했어요', 3); return; }
      if (!r || r.no) { X.say(NO[r && r.no] || '호위를 알리지 못했어요', 3); W().at = 0; return; } const pay = Math.max(50, Math.round((r0.pay || 0) * CFG.PRIZE)); W().escn = (W().escn || 0) + 1; const c = (W().car || []).find(x => x[0] === q.id); if (c) c[9] = 1; S().gold += pay; up(q.g, r.fond); X.dirty(); X.float(G.px, G.py - 80, `+${F(pay)} G`, '#FFE45C', true); r0.n.def.nearSay = '고맙소. 덕분에 짐이 무사하오!'; r0.n.near = false; X.say(`마차를 지켰어요 · 품삯 ${F(pay)} G · ${jo(GL[q.g].name, '과', '와')}의 친분 ${r.fond}`, 4.5);
    }
    function tick2(dt) {
      if (!run) return; if (G.map !== run.map || G.dead || !U.okField()) { stop(G.dead ? '쓰러져서 마차를 지키지 못했어요' : ''); return; } const L = G.mons.filter(m => m.gw && !m.dead); run.t -= dt;
      const nr = L.filter(m => Math.hypot(m.x - run.n.x, m.y - run.n.y) < CFG.NEAR).length; run.load -= nr * CFG.BITE * dt; if (run.load <= 0) { stop('짐이 모두 흩어졌어요. 마차가 서둘러 떠났어요'); G.npcs = G.npcs.filter(n => n.key !== 'cart'); return; } if (run.t <= 0) { stop('마차가 기다리지 못하고 떠났어요'); G.npcs = G.npcs.filter(n => n.key !== 'cart'); return; }
      if (!L.length) { if (run.wave < CFG.WAVES.length) wave(); else finish(); }
    }
    // 마차 위의 짐 막대 (game.js 가 NPC 를 그린 뒤 부름)
    function draw(c) { if (!run) return; const { x, y } = run.n, k = Math.max(0, run.load / CFG.LOAD); c.fillStyle = '#1D2340'; c.fillRect(x - 52, y - 150, 104, 12); c.fillStyle = k > 0.5 ? '#7CF0A0' : k > 0.25 ? '#FFD23F' : '#FF6B6B'; c.fillRect(x - 50, y - 148, 100 * k, 8); c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; const t = `짐 ${Math.ceil(run.load)} · ${Math.ceil(run.t)}초`; c.strokeText(t, x, y - 156); c.fillStyle = '#FFFFFF'; c.fillText(t, x, y - 156); }
    function click(d) { if (d.ghunt != null) { giveH(+d.ghunt); return true; } if (d.gask != null) { give(+d.gask); return true; } if ('escort' in d) { X.close(); start(); return true; } return false; }
    return { defs, html, listHtml, fondTxt, off, cartTxt, can, click, tick: tick2, draw, busy: () => !!run, asksAt, fond, up, hunted, enter: () => { loadH().catch(() => {}); }, open: () => (on() ? GL.filter(x => askOf(x.i) && !did(x.i) && !hate(x.i)).length + (onH() ? GL.filter(x => !didH(x.i) && !hate(x.i)).length : 0) : 0) };
  }
  window.GoRPGBond = { CFG, RANK, rankOf, ROADS, huntOf, tick, loc, engine };
})();
