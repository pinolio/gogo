/* =========================================================
 * skillcom RPG — 살아가는 세상의 화면: 상단 마차 · 요괴 기세 · 주민과 식량 · 나라 살림 (선생님 2026-12-27)
 *  셈은 guild.js · folk.js · villageui.js 의 engine 이 여기 engine 을 불러 씀 (game.js 는 vill 만 앎)
 *  서버 함수: rpg_world_get · rpg_cart_rob · rpg_guild_fine · rpg_hunt_done (작업도구/rpg_guild_v2_한번에.sql · 왕의 명령은 rpg_king_v3_한번에.sql)
 *  서버에 함수가 아직 없으면 세상 소식·마차·기세 화면만 조용히 숨김
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, MK = window.GoRPGMarket, GU = window.GoRPGGuild, FO = window.GoRPGFolk, KG = window.GoRPGKing, BD = window.GoRPGBond, DM = window.GoRPGDemon, LF = window.GoRPGLife, D = window.GoRPGData, KR = D.KOREA, ITEMS = D.ITEMS, C = GU.CFG;
  const F = n => Math.round(n).toLocaleString('ko-KR'), nm = k => ITEMS['m_' + k].name, vName = id => (VL.BY[id] || {}).name || '이웃 마을', GL = GU.LIST;
  const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };
  const ro = w => { const c = w.charCodeAt(w.length - 1), b = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; return w + (b && b !== 8 ? '으로' : '로'); };
  const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
  const left = t => { const m = Math.max(1, Math.ceil((t - Date.now()) / 6e4)); return m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
  const HOT = [[30, '평온', '#7CF0A0'], [60, '술렁임', '#FFD23F'], [85, '위험', '#FF9F45'], [999, '습격', '#FF6B6B']], hotOf = h => HOT.find(x => h < x[0]);
  /* ---------- 서버 또는 이 기기의 세상 ---------- */
  const Hub = () => window.GameHub, live = () => { const h = Hub(); return !!(h && h.mode === 'online' && h._sb && h.user); };
  const onRoad = (L, r) => { const R = GU.ROAD[r]; return R && (L || []).find(o => o.k === 'H' && o.till > Date.now() && o.a === R.a && o.b === R.b); };
  let ok = true, W = { at: 0 }, wait = null;   // W = { hot 길의 기세, car 달리는 마차, g 상단, n 나라, hate 나의 미움 }
  async function call(fn, arg, back) {
    if (!live()) return back(); if (!ok) return null; const { data, error } = await Hub()._sb.rpc(fn, arg);
    if (error) { if (/schema cache|does not exist/i.test(error.message || '')) { ok = false; return null; } throw new Error(error.message || '세상 소식을 받지 못했어요'); } return data || null;
  }
  const loc = {
    hate(E) { const h = E.hate || (E.hate = {}), o = {}; Object.keys(h).forEach(g => { if (Date.now() - h[g][1] < C.HKEEP * 3600e3) o[g] = h[g][0]; }); return o; },
    get() {
      const { E, vil } = VL.local(), now = Date.now(); if (!E.g || !E.n) return null; const P = FO.power(E, vil);
      return { hot: E.hot.map(Math.round), car: E.g.flatMap((g, i) => g.car.map((c, j) => [i * 100 + j, i, c.src, c.to, c.k, c.n, c.dep, c.arr, c.hit === c.dep ? 1 : 0, c.esc === c.dep ? 1 : 0]).filter(c => c[4] && c[7] > now)), g: E.g.map((g, i) => ({ cap: Math.round(g.cap), lv: g.lv, news: g.news, cars: g.car.length, own: KR.VIL.filter(v => GU.ownOf(E.inf[v.id]) === i).map(v => v.id) })), o: E.o || [], help: E.help || {}, merit: E.merit || {}, n: E.n.map((k, i) => Object.assign({}, k, P[i], { gold: Math.round(k.gold), pop: Math.round(P[i].pop) })), hate: loc.hate(E), ask: E.g.map(g => g.ask), fond: BD.loc.fond(E), askd: BD.loc.done(E), escn: BD.loc.esc(E), dm: DM.loc.get(E), rf: window.GoRPGRift.loc.get(E), mo: window.GoRPGMood.loc.get(E, vil), ld: window.GoRPGLand.loc.get(E) };
    },
    rob(id) { const { E, save } = VL.local(), g = Math.floor(id / 100), c = E.g[g] && E.g[g].car[id % 100], now = Date.now(); if (!c || !c.k || c.st !== 'g' || c.arr <= now || c.hit === c.dep) return { no: 'gone' }; const n = Math.ceil(c.n * C.LOOT), cnt = (loc.hate(E)[g] || 0) + 1; c.n -= n; c.hit = c.dep; E.hate[g] = [cnt, now]; E.g[g].news.unshift([now, 'r', c.k, n]); const fond = BD.loc.rob(E, g); window.GoRPGSect.loc.rob(E, FO.natOf(VL.BY[GL[g].home])); save(); return { k: c.k, n, g, cnt, fond }; },
    fine(g) { const { E, save } = VL.local(), n = loc.hate(E)[g]; if (!n) return { g: 0 }; delete E.hate[g]; E.g[g].cap += C.FINE * n; E.g[g].news.unshift([Date.now(), 'x', C.FINE * n]); save(); return { g: C.FINE * n }; },
    hunt(r, n, b) {
      const { E, save } = VL.local(); if (!E.hot) return null; const o = onRoad(E.o, r), was = o ? (E.help = E.help || {})[o.id] || 0 : 0, out = {}; E.hot[r] = Math.max(0, E.hot[r] - C.KILL * n * (o ? KG.CFG.KILL2 : 1) - (b ? C.BOSS : 0));
      if (o && n) { out.o = o.id; out.n = E.help[o.id] = was + n; o.hn = 1; o.top = '나'; if (was < KG.CFG.PRIZE && out.n >= KG.CFG.PRIZE) { E.merit = E.merit || {}; out.merit = E.merit[o.n] = (E.merit[o.n] || 0) + 1; (E.hero = E.hero || []).unshift([Date.now(), '나', 'H', o.a, o.n, out.n]); } } const i = DM.loc.hunt(E, VL.local(), r, n, b); if (i) out.i = i; save(); return Object.assign(out, { hot: Math.round(E.hot[r]) });
    }
  };
  /* 서버는 합치기 전 사냥터 번호를 보냄 → 합친 맵의 대표 번호로 바꿔 둠 (bigmap.js) */
  function merged(w) { const D = window.GoRPGData, L = w.ld; ((w.rf || {}).raid || []).forEach(x => { x.st = D.sid(x.st); }); if (L) { (L.b || []).forEach(x => { x.st = D.sid(x.st); }); if (L.dig) { const o = {}; Object.keys(L.dig).forEach(k => { const s = D.sid(k); o[s] = (o[s] || 0) + L.dig[k]; }); L.dig = o; } } return w; }
  function load(force) {
    if (!force && Date.now() - W.at < 90e3) return Promise.resolve(W); if (wait) return wait;
    return (wait = Promise.resolve().then(() => call('rpg_world_get', {}, loc.get)).then(r => { W = Object.assign(r && r.g ? merged(r) : {}, { at: Date.now() }); return W; }, () => { W.at = Date.now() - 60e3; return W; }).finally(() => { wait = null; }));
  }
  // 왕의 명령: 이 길의 토벌령 · 이 마을에서 하고 있는 일
  const hotAt = id => (W.hot && GU.RS[id] != null ? W.hot[GU.RS[id]] : null);
  // 마을을 관리하는 상단과 나의 미움
  const owner = V => { const s = MK.state(V); return s && s.s.inf ? GU.ownOf(s.s.inf) : W.g ? W.g.findIndex(g => g.own.includes(V.id)) : -1; }, hateAt = V => { const o = owner(V); return o >= 0 && W.hate ? W.hate[o] || 0 : 0; };
  let penal = () => 1;   // 악명이 높으면 어디서나 비쌈 (standing.js)
  const mul = V => { const n = hateAt(V); return penal() * (n >= 2 ? C.HATE2 : n ? C.HATE1 : 1 - (W.ask && owner(V) >= 0 ? BD.rankOf((W.fond || {})[owner(V)])[2] : 0)); };   // 미움이면 비싸고 친하면 쌈
  MK.setHate(mul);
  // 이 스테이지를 지금 지나는 마차
  function cartAt(mapId) { const now = Date.now(); for (const q of W.car || []) { const [, , src, to, , , dep, arr, hit] = q; if (hit || arr <= now) continue; const S = VL.stages(src, to), i = S.indexOf(mapId); if (i < 0) continue; const x = (now - dep) / (arr - dep) * S.length; if (x > i - 0.6 && x < i + 1.6) return q; } return null; }

  function engine(X, U) {   // U = villageui.js 가 넘겨주는 것 { okField, row }
    const { G } = X, S = () => X.S(); let run = 0, stay = 0, busy = false, view = '', hunt = { r: -1, n: 0, b: false, t: 0, g: 0 }, pop = 0;
    const row = U.row, bar = (v, max, col) => `<span style="display:block;height:8px;border-radius:4px;background:#1D2340;margin-top:4px;overflow:hidden"><span style="display:block;height:8px;width:${Math.max(3, Math.min(100, Math.round(v / max * 100)))}%;background:${col}"></span></span>`, dot = g => `<b style="flex:none;width:30px;height:30px;border-radius:50%;background:${GL[g].color};color:#1D2340;display:inline-flex;align-items:center;justify-content:center;font-size:15px">${GL[g].name[0]}</b>`;
    const OTN = { H: '토벌령', P: '포졸 보내기', T: '봉수대와 성벽 쌓기', R: '저수지 파기', B: '다리 놓기', W: '시설 돕기', M: '재료 보내기', X: '세금 덜어 주기', G: '상단 호위', F: '나라 잔치', C: '새 이장 보내기', S: '나라의 큰 뜻' };
    const pp = window.GoRPGPaper.engine(X, { row, nm, vName, jo, F, ago, W: () => W, orderName: k => (OTN[k] || '') });   // 소식지 · 게시판과 전령 · 명예 비석 · 구휼 (paper.js)
    const an = window.GoRPGAnnal.engine(X, { row, vName, jo, F });   // 세상 연대기 (annal.js)
    const sc = window.GoRPGSect.engine(X, { row, bar, nm, vName, jo, F, ago, left });   // 문파와 세력 (sect.js)
    const lf = LF.engine(X, { row, vName, jo });   // 날씨와 밤낮 · 사람의 일생 (life.js)
    const al = window.GoRPGAlive.engine(X, { row, nm, vName, F, bar, okField: U.okField, wx: V => lf.wxAt(V), fest: V => fs.calHtml(V), festNote: V => fs.note(V) });   // 장날 · 소문과 사건 · 잔치 · 물가 · 작은 부탁 (alive.js)
    const fs = window.GoRPGFest.engine(X, { row, F, vName, al });   // 명절 행사와 놀이 (fest.js)
    const dd = window.GoRPGDeed.engine(X, { row, bar, nm, vName, jo, F, left, W: () => W, reload: () => load(true), fond: (v, n) => al.addFond(v, n) });   // 공사 돕기 · 기부 · 공사 청하기 · 마을 잔치 (deed.js)
    al.PANE.work = al.PANE.fest = 1; { const p0 = al.pane; al.pane = (k, a) => (k === 'fest' ? fs.pane(a) : k === 'work' ? dd.workHtml(G.map.M) : p0(k, a)); }
    const sd = window.GoRPGStanding.engine(X, { W: () => W, FO, VL, okField: U.okField, town: (v, n) => al.addFond(v, n), quiet: M => M.kind === 'village' && rf.alarm(M) }); penal = sd.price;   // 평판과 신분 · 악명과 포졸 (standing.js)
    const bd = BD.engine(X, { W: () => W, call, okField: U.okField, row, dot, bar, left, nm, vName, jo, F, more: g => rv.html('G', g) });   // 상단 부탁 · 친분도 · 마차 호위 (bond.js)
    if (window.GoRPGFoe) GoRPGFoe.link(() => W);   // 국경의 군사 (foes.js)
    const dn = DM.engine(X, { W: () => W, call, okField: U.okField, row, bar, left, vName, jo, F, news: L => news(L), local: f => { const { E, save } = VL.local(), r = f(E); save(); return r; } });   // 요괴왕 · 침공 (demon.js)
    const rf = window.GoRPGRiftUI.engine(X, { W: () => W, call, okField: U.okField, row, bar, left, ago, vName, jo, ro, F, news: L => news(L), tf: () => U.tf() });   // 균열 · 나라 전쟁 · 재건 · 나라 사이 관계도 (riftui.js)
    const md = window.GoRPGMood.engine(X, { W: () => W, call, load, row, bar, vName, jo, F });   // 식량과 민심 (mood.js)
    const ld = window.GoRPGLand.engine(X, { W: () => W, call, load, okField: U.okField, row, bar, left, vName, jo, ro, F, fond: (v, n) => al.addFond(v, n) });   // 치안과 도적 · 이주 · 재해 (land.js)
    const mi = window.GoRPGMind.engine(X, { W: () => W, row, vName, jo, ro, F, ago, left });   // AI 왕·이장·요괴왕의 생각 · 점령 · 흥망 (mind.js)
    const rv = window.GoRPGRival.engine(X, { W: () => W, call: dd.call, esc: dd.esc, okField: U.okField, row, vName, F, left, tw: () => al.tw(), townFond: (v, n) => al.addFond(v, n), guildFond: (g, n) => { (W.fond = W.fond || {})[g] = n; } });   // 나라끼리 견제하는 부탁 (rival.js)
    const natImg = V => ['kr_wagon', 'jp_wagon', 'cn_wagon', 'cn_wagon'][FO.natOf(V)], gone = () => { G.npcs = G.npcs.filter(n => n.key !== 'cart'); };
    /* ---------- 사냥터: 지나가는 마차 · 요괴 두목 ---------- */
    function meet(q) {
      if (!q || !U.okField() || G.npcs.some(n => n.key === 'cart') || G.mons.some(m => m.rd === 'cart' && !m.dead)) return; let at = null; for (let i = 0; i < 6 && !at; i++) { const p = X.roadSpot(240, 700); if (!p) return; if (!G.npcs.some(n => Math.hypot(n.x - p.x, n.y - p.y) < 170)) at = p; } if (!at) return;
      const [id, g, src, to, k, n, , arr, , esc] = q; G.npcs.push({ key: 'cart', def: { name: `${GL[g].name} 마차`, img: natImg(VL.BY[GL[g].home]), h: 80, color: GL[g].color, lines: ['바쁜 길이오. 길을 비켜 주시오.'] }, smith: true, still: true, cart: { id, g, src, to, k, n, at: arr, esc }, x: at.x, y: at.y, face: 1, ph: 1, h: 104 });
    }
    function lord(M) {   // 기세가 높은 길에는 요괴 두목이 나타남. 잡으면 기세가 크게 내려감
      const h = hotAt(M.id); if (h == null || h < 70 || dn.here() || !U.okField() || G.mons.some(m => m.hb)) return; const p = X.roadSpot(420, 1000) || X.roadSpot(200, 700); if (!p) return;
      const m = X.mk(Object.assign({}, M.mon, { name: `요괴 두목 ${M.mon.name}`, h: Math.round((M.mon.h || 64) * 1.5), kind: 'aggro' }), M.rec); Object.assign(m, { hb: true, x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, exp: m.exp * 8, gold: m.gold * 8, atk: Math.round(m.atk * 1.4), r: 22 }); m.max = m.hp = m.hp * 12; G.mons.push(m); X.say(`요괴 기세가 ${h}예요. 길목에 요괴 두목이 자리를 잡았어요!`, 4);
    }
    // 토벌령이 내린 길: 나라에서 보낸 두 사람이 길목에 서 있음
    const TIMG = [['npc_guard', 'jo_monk'], ['sg_ninja', 'sg_ninja'], ['jo_monk', 'jo_militia'], ['rs_ju0', 'rs_ju1']], roadO = M => onRoad(W.o, GU.RS[M.id]);
    function troop(M) {
      const o = roadO(M); if (!o || !U.okField() || G.npcs.some(n => n.key === 'troop')) return; const i = o.n, n0 = (W.help || {})[o.id] || 0, P = KG.CFG.PRIZE; X.say(`${FO.NAT[i][1]}의 ${FO.NAT[i][2]}이 이 길에 토벌령을 내렸어요. ${n0 >= P ? '이미 공로를 세웠어요' : `요괴 ${P - n0}마리를 잡으면 공로와 상금을 받아요`}`.replace('황제이', '황제가'), 5);
      KG.TROOP[i].forEach((nm, j) => { const p = X.roadSpot(j ? 200 : 110, j ? 520 : 360); if (!p) return; G.npcs.push({ key: 'troop', def: { name: nm, img: TIMG[i][j], h: 66, color: '#FFD23F', lines: ['왕명을 받들어 이 길을 지키고 있소.', `이 길에서 요괴 ${P}마리를 잡으면 나라에서 상을 내리오.`, `${vName(o.a)}에서 ${vName(o.b)}까지 요괴가 부쩍 늘었소.`] }, worker: true, x: p.x, y: p.y, hx: p.x, hy: p.y, face: j ? -1 : 1, ph: j * 2, wt: 1, vx: 0, vy: 0, walker: true, range: 30, spd: 22 }); });
    }
    const feastAt = M => dd.feastAt(M.id);
    /* 마을 안: 다 지은 공사 · 공사 감독 · 잔칫상 (villageui.js 가 자리를 잡아 줌) */
    function workDefs(V, st) {
      const s = st && st.s, out = ld.defs(V).concat(mi.defs(V), dn.defs(V), rf.defs(V), bd.defs(V), sc.defs(V), pp.defs(V), an.defs(V), al.defs(V), md.defs(V, st), sd.defs(V), window.GoRPGTeach.defs(S(), V)); return s ? out.concat(dd.defs(V, st), fs.defs(V)) : out;
    }
    const fgot = id => (al.tw().ff || []).includes(id) || S().feast === id;   // 받은 잔칫상 (잔치가 여럿이어도 한 번씩만)
    function feastHtml() {
      const o = feastAt(G.map.M); if (!o) return X.head('나라 잔치', '잔치가 끝났어요'); const i = o.n, got = fgot(o.id), who = o.k === 'f' ? `모험가 ${dd.esc(o.top)} 님이 온 마을에 베푸는 잔치` : `${FO.NAT[i][1]}의 ${jo(FO.NAT[i][2], '이', '가')} 요괴를 잘 막은 백성에게 베푸는 잔치`, t = Math.min(8, Math.floor(S().lv / 10)) + 1;
      return X.head(o.k === 'f' ? '마을 잔치' : '나라 잔치', `${who} · ${left(o.till)} 남음 · 가게 물건도 5% 깎아 줘요`) + `<ul class="rg-list">${row(X.icon('hp' + t), '잔칫상의 체력 포션 5개', '누구나 잔치마다 한 번')}${row(X.icon('mp' + t), '잔칫상의 마나 포션 5개', '누구나 잔치마다 한 번')}</ul><div class="rg-tabs" style="margin-top:12px"><button type="button" class="rg-mini" style="min-width:140px;padding:10px 16px;font-size:15px" data-feast="${t}" ${got ? 'disabled' : ''}>${got ? '이미 받았어요' : '잔칫상 받기'}</button></div>`;
    }
    function enter(M) {
      const id = ++run, map = G.map; stay = 0; flush(); al.enter(M); bd.enter(); if (M.kind !== 'field') { if (M.kind === 'village') load().then(() => { ld.enter(M); mi.enter(M); }).catch(() => {}); pp.enter(M); return; } sc.enter();
      load().then(() => { if (id !== run || G.map !== map) return; meet(cartAt(M.id)); lord(M); troop(M); dn.enter(M); rf.field(M); ld.enter(M); });
    }
    function tick(dt) {
      rv.tick(dt); sd.tick(dt); bd.tick(dt); dn.tick(dt); al.tick(dt); rf.tick(dt); ld.tick(dt);
      if (G.map && !G.room && G.map.M.kind === 'village' && (pop -= dt) <= 0) { pop = 1.1; if (feastAt(G.map.M)) X.Fx.burst(G.px + (Math.random() - 0.5) * 560, G.py - 90 - Math.random() * 170, 20, X.Fx.pal(['fire', 'water', 'light', 'earth'][Math.floor(Math.random() * 4)]), { min: 60, max: 200, lmin: 0.5, lmax: 1, shape: 'glow', g: 60 }); }
      if ((hunt.t += dt) > 45) flush(); if (!U.okField()) return; if ((stay += dt) > 60) { stay = 0; const map = G.map; load().then(() => { if (G.map === map) meet(cartAt(map.M.id)); }); }
      const n = G.npcs.find(q => q.key === 'cart'); if (n && n.cart.at <= Date.now()) gone();
      const m = G.mons.find(q => q.rd === 'cart' && !q.dead); if (m) guarded(m); if (m && (m.t -= dt) <= 0) { m.dead = true; m.noRespawn = true; dismiss(m); X.say('마차가 멀리 달아났어요', 3); }
    }
    /* ---------- 호위무사: 짐을 습격하면 나타나 막아섬. 모두 쓰러뜨려야 짐을 칠 수 있음 (선생님 12/28 '레벨 높게') ---------- */
    const GD = { ADD: 40, OVER: 20, MIN: 80, MAX: 300, HP: 24, ATK: 2.2, SPD: 125, IMG: [['npc_guard', 'jo_spear'], ['sg_ninja', 'sg_ninja'], ['sg_hwasan', 'jo_monk'], ['rs_ju0', 'rs_ju1']], NM: [['호위무사', '창잡이 호위무사'], ['요진보', '시노비 호위'], ['표국의 표사', '무승 표사'], ['상단의 우크신', '활 든 우크신']] };
    const guardLv = lv => Math.min(GD.MAX, Math.max(GD.MIN, G.map.M.rec + GD.ADD, S().lv + GD.OVER) + (lv || 0) * 5 + sd.guardLv()), guardN = q => (q.g == null ? 1 : W.g && W.g[q.g] && W.g[q.g].lv >= 4 ? 3 : 2) + sd.guardN();
    const mob = (def, o, lv) => { const M = G.map.M, m = X.mk(Object.assign({}, M.mon, { name: def.name, kind: 'aggro' }), M.rec); Object.assign(m, { nd: { def, ph: 1, still: !!o.still }, hx: o.x, hy: o.y, noRespawn: true, gold: 0, exp: 0, el: null, aggro: true }, o); if (lv) { m.lvl = lv; m.max = m.hp = Math.round(D.F.monHp(lv) * GD.HP); m.atk = Math.round(D.F.monAtk(lv) * GD.ATK); m.mdef = D.F.monDef(lv); m.spd = GD.SPD; } G.mons.push(m); return m; };
    function guards(own, q, ni, lv) {   // own = 지키는 보부상이나 마차 (몬스터)
      const n = guardN(q), L = guardLv(lv); own.gd = Array.from({ length: n }, (_, i) => { const k = i % 2, g = mob({ name: `Lv.${L} ${GD.NM[ni][k]}`, img: GD.IMG[ni][k], h: 72, color: '#FFB0A0' }, { rd: 'cguard', x: own.x + [-90, 96, 0, 4][i], y: own.y + [26, 30, 62, -40][i] }, L); if (X.solid(G.map, g.x, g.y)) { g.x = own.x; g.y = own.y + 20; } g.spr = Object.assign({}, g.spr, { w: 58, h: 70, wait: false }); X.Fx.burst(g.x, g.y - 30, 16, X.Fx.pal('light')); return g; });
      own.guardSay = '호위무사가 막아섰다!'; G.title = { t: 0, text: `Lv.${L} 호위무사 ${n}명!`, sub: '호위무사를 모두 쓰러뜨려야 짐을 빼앗을 수 있어요' };
    }
    const guarded = m => { if (!m || !m.gd) return false; const on = m.gd.some(g => !g.dead); if (on) m.inv2 = 0.3; else { m.gd = null; m.inv2 = 0; m.t = Math.max(m.t, 45); X.say('호위무사를 모두 물리쳤어요. 이제 짐을 노릴 수 있어요', 3); } return on; }, dismiss = m => { ((m && m.gd) || []).forEach(q => { q.dead = true; q.noRespawn = true; }); };
    function attack() {
      const n = G.npcs.find(q => q.key === 'cart'); if (!n || !U.okField() || bd.busy()) return; gone();
      const m = mob(n.def, { rd: 'cart', cart: n.cart, still: true, x: n.x, y: n.y, t: 120, r: 34, spd: 26 }); m.max = m.hp = Math.round(D.F.monHp(G.map.M.rec) * 10); m.spr = Object.assign({}, m.spr, { w: 150, h: 104, wait: false });
      guards(m, n.cart, FO.natOf(VL.BY[GL[n.cart.g].home]), W.g && W.g[n.cart.g] ? W.g[n.cart.g].lv : 1); guarded(m); X.say(`${GL[n.cart.g].name}의 호위무사들이 마차를 지켜요!`, 3);
    }
    async function robbed(m) {
      const q = m.cart; let r; try { r = await call('rpg_cart_rob', { p_id: q.id }, () => loc.rob(q.id)); } catch (e) { X.say((e && e.message) || '짐을 빼앗지 못했어요', 3); return; }
      if (!r || !r.k) { X.say('다른 사람이 먼저 짐을 빼앗아 갔어요', 3); W.at = 0; return; }
      r.n = X.loot(r.n); const got = X.item('m_' + r.k, r.n), c = r.cnt; (W.hate = W.hate || {})[r.g] = c; if (r.fond != null) (W.fond = W.fond || {})[r.g] = r.fond; W.car = (W.car || []).filter(x => x[0] !== q.id); X.float(G.px, G.py - 80, got ? `${nm(r.k)} +${F(r.n)}` : '가방이 가득 찼어요', '#FFE45C', true); X.dirty(); const N = GL[r.g].name;
      if (c === 1 || c === C.NOMAT || c === C.NOSHOP) G.title = { t: 0, text: `${N}의 미움 ${c}`, sub: c >= C.NOSHOP ? '이 상단이 관리하는 마을의 가게가 모두 거절해요' : c >= C.NOMAT ? '이 상단이 관리하는 마을에서 채집물을 살 수 없어요' : '이 상단이 관리하는 마을의 물건이 비싸져요' };
      X.say(`${got ? `${nm(r.k)} ${F(r.n)}개를 빼앗았어요` : '가방이 가득 차서 짐을 챙기지 못했어요'} · ${N}의 미움 ${c}`, 4.5);
    }
    const kill = m => { if (m.rd === 'cop') return sd.kill(m); if (m.rd !== 'cart' && m.rd !== 'cguard') return false; if (!m.dead) { m.dead = true; m.hp = 0; m.noRespawn = true; X.Fx.burst(m.x, m.y - 30, 18, X.Fx.pal('earth')); if (m.rd === 'cart') { dismiss(m); robbed(m); } } return true; };
    function drawMon(c, m, now) {
      if (m.rd === 'ev') return al.drawMon(c, m, now); if (m.rd === 'rs') return rf.drawMon(c, m, now);
      if (m.rd !== 'cart' && m.rd !== 'cguard' && m.rd !== 'cop') return false; Object.assign(m.nd, { x: m.x, y: m.y, face: m.rd === 'cart' ? (G.px > m.x ? -1 : 1) : G.px > m.x ? 1 : -1, moving: m.aggro, walk: now / 1000, walker: true }); c.save(); if (m.flash > 0) c.filter = 'brightness(1.8)'; X.drawArmy(c, m.nd, now); c.restore();
      const y = m.y - (m.rd === 'cart' ? 132 : 92), w = m.rd === 'cart' ? 90 : 56, k = Math.max(0, m.hp / m.max); c.fillStyle = '#1D2340'; c.fillRect(m.x - w / 2, y, w, 9); c.fillStyle = '#FF5A5A'; c.fillRect(m.x - w / 2 + 2, y + 2, (w - 4) * k, 5); return true;
    }
    /* ---------- 사냥이 기세를 낮춤 (모아서 알림) ---------- */
    function flush() { const h = hunt; hunt = { r: h.r, n: 0, b: false, t: 0, g: h.g }; if (h.r < 0 || !h.n && !h.b || !W.hot) return; call('rpg_hunt_done', { p_r: h.r, p_n: h.n, p_boss: h.b }, () => loc.hunt(h.r, h.n, h.b)).then(r => { if (!r) return; if (r.hot != null) W.hot[h.r] = r.hot; if (r.o) (W.help = W.help || {})[r.o] = r.n; if (r.merit) prize(h.r, r.merit, h.g); if (r.i) dn.result(r.i, h.g); }).catch(() => {}); }
    function prize(r, n, g) {   // 토벌령 상금: 그 길에서 60마리가 떨어뜨리는 골드만큼
      const o = onRoad(W.o, r), i = o ? o.n : 0, x = Math.max(100, Math.round(g * KG.CFG.PRIZE)); (W.merit = W.merit || {})[i] = n; S().gold += x; X.dirty(); G.title = { t: 0, text: '토벌령의 공로를 세웠어요', sub: `${FO.NAT[i][1]}에 세운 공로 ${n}번 · ${meritOf(n)[1]}` }; X.say(`나라에서 상금 ${F(x)} G를 내렸어요`, 4.5);
    }
    function hunted(m) { if (!G.map || m.isClone || rf.AR.skip(m) || ld.hunted(m)) return; const z = rf.hunted(m); if (z === -1 || m.rd) return; const r = z != null ? z : GU.RS[G.map.M.id]; if (r == null) return; const MF = window.GoRPGData.F, pg = m.gold * MF.payK / MF.monGoldK; if (hunt.r !== r) { flush(); hunt.r = r; } hunt.n++; sc.hunted(r, m.hb ? 0 : pg); bd.hunted(r, m.hb ? 0 : pg); if (!m.hb && pg) hunt.g = hunt.g ? hunt.g * 0.9 + pg * 0.1 : pg; if (m.hb) { hunt.b = true; X.say(m.inv ? '요괴왕의 선봉장을 물리쳤어요!' : '요괴 두목을 물리쳐 길이 한결 조용해졌어요', 3.5); } if (m.hb || hunt.n >= (dn.here() ? 8 : 25)) flush(); }
    /* ---------- 창: 마차 ---------- */
    const hateTxt = n => (n >= C.NOSHOP ? '관리하는 마을의 가게가 모두 거절해요' : n >= C.NOMAT ? '관리하는 마을에서 채집물을 살 수 없고 다른 물건은 20% 비싸요' : n === 2 ? '관리하는 마을의 물건이 20% 비싸요' : n ? '관리하는 마을의 물건이 10% 비싸요' : '사이가 나쁘지 않아요');
    function cartHtml() {
      const n = G.npcs.find(q => q.key === 'cart'); if (!n) return X.head('상단 마차', '이미 떠났어요'); const q = n.cart, L = GL[q.g], h = (W.hate || {})[q.g] || 0, own = W.g ? W.g[q.g].own : [];
      return X.head(`${L.name} 마차`, `${vName(q.src)}에서 ${vName(q.to)}까지 가는 길 · ${L.desc}`) + `<ul class="rg-list">${row(X.icon('m_' + q.k), `${nm(q.k)} ×${F(q.n)}`, `이기면 절반인 ${F(Math.ceil(q.n * C.LOOT))}개를 얻어요 · 닿을 때까지 ${left(q.at)}`)}</ul>
        <p class="sub"><b style="color:#FFB36B">Lv.${guardLv(W.g && W.g[q.g] ? W.g[q.g].lv : 1)} 호위무사 ${guardN(q)}명</b>이 마차를 지켜요. 모두 쓰러뜨려야 짐을 빼앗을 수 있어요. 마차를 공격하면 <b>${L.name}</b>의 미움을 사요. 이 상단은 마을 ${own.length}곳${own.length ? `(${own.slice(0, 5).map(vName).join(', ')}${own.length > 5 ? ' 등' : ''})` : ''}을 관리해요.</p>
        <p class="sub">1번 10%, 2번 20% 비싸짐 · ${C.NOMAT}번 채집물을 살 수 없음 · ${C.NOSHOP}번 가게가 모두 거절 · 72시간 동안 공격하지 않으면 풀려요.</p>
        <p class="sub"><b style="color:${h ? '#FFB36B' : '#7CF0A0'}">지금 미움 ${h}</b> · ${hateTxt(h)}</p>${bd.cartTxt(q)}
        <div class="rg-tabs" style="gap:10px;margin-top:12px"><button type="button" class="rg-mini warn" style="min-width:120px;padding:10px 16px;font-size:15px" data-carthit ${bd.busy() ? 'disabled' : ''}>공격</button>${W.ask ? `<button type="button" class="rg-mini" style="min-width:120px;padding:10px 16px;font-size:15px" data-escort ${bd.can(q) ? '' : 'disabled'}>호위</button>` : ''}<button type="button" class="rg-mini ghost" style="min-width:120px;padding:10px 16px;font-size:15px" data-x>취소</button></div>`;
    }
    /* ---------- 창: 주민과 식량 (이장 댁) ---------- */
    function popHtml(V) {
      const st = MK.state(V), s = st && st.s; if (!s || !s.pop) return ''; const m = FO.moodOf(s), M = FO.MOOD[m], d = Math.floor(FO.days(s)), now = Date.now(), cr = FO.crop(V, s, FO.dayNo(now), st.h || 0), sum = cr[0] + cr[1] + cr[2], e = FO.eat(s), o = owner(V), k = FO.cal(now), p = Math.round((s.pop / FO.BASE[V.id] - 1) * 100);
      let h = `<h4>주민과 식량 <small style="color:#9AE6FF">${k.y}년 ${k.m}월 ${k.d}일 · ${FO.SEASON[k.s]}</small></h4><ul class="rg-list">` + row(`<b style="flex:none;width:76px;text-align:center;font-size:19px;color:#FFD23F">${F(s.pop)}명</b>`, `주민 수 <small style="color:${p < 0 ? '#FFB36B' : '#7CF0A0'};white-space:nowrap">처음 자리 잡은 때보다 ${p < 0 ? '−' : '+'}${Math.abs(p)}%</small>`, FO.jobs(V, s).map(([n, x]) => `${n} ${F(x)}`).join(' · '))
        + row(`<b style="flex:none;width:76px;text-align:center;font-size:19px;color:${M[2]}">${d}일치</b>`, `남은 곡식 <small style="color:${M[2]};white-space:nowrap">${M[0]}</small>`, `${M[1]} · 하루에 ${F(e)}섬을 먹고 ${F(sum)}섬이 나요`)
        + row(`<b style="flex:none;width:76px;text-align:center;font-size:15px;color:#9AE6FF">오늘 난 것</b>`, ['농사', '고기잡이', '사냥'].map((n, i) => `${n} ${Math.round(cr[i] / Math.max(0.01, sum) * 100)}%`).join(' · '), '농사는 가을, 고기잡이는 여름, 사냥은 겨울에 많이 나요') + '</ul>';
      h += `<p class="sub">곡식이 바닥나면 주민이 이웃 마을로 이사해요. 이장은 세금으로 곡식을 사 오고, 그래도 굶으면 ${FO.NAT[FO.natOf(V)][2]}이 나라 곡식을 보내요.</p>`.replace('황제이', '황제가');
      if (o >= 0) { const n = (W.hate || {})[o] || 0; h += `<ul class="rg-list">${row(dot(o), `${jo(GL[o].name, '이', '가')} 관리하는 마을`, `${GL[o].desc}${n ? ` · <b style="color:#FFB36B">미움 ${n}: ${hateTxt(n)}</b>` : ''}`)}</ul>`; }
      const hh = st.h || 0, H = hotOf(hh); h += md.townHtml(V, st) + ld.townHtml(V, st); return h + (st.h != null ? `<p class="sub">마을 둘레 길의 요괴 기세 <b style="color:${H[2]}">${Math.round(hh)} · ${H[1]}</b></p>` : '') + '<div class="rg-tabs"><button type="button" class="rg-mini" data-world="n">나라 살림 보기</button>' + (W.mo ? '<button type="button" class="rg-mini" data-world="q">민심과 곡식 보기</button>' : '') + (W.ld ? '<button type="button" class="rg-mini" data-world="z">치안과 재해 보기</button>' : '') + '<button type="button" class="rg-mini" data-world="g">모든 상단 보기</button><button type="button" class="rg-mini" data-world="r">위험한 길 보기</button></div>';
    }
    /* ---------- 창: 세상 소식 (상단 · 나라 · 길) ---------- */
    const GN = { b: q => `도적과 요괴를 만나 ${nm(q[2])} ${F(q[3])}개를 잃었어요`, r: q => `누군가 마차를 습격해 ${nm(q[2])} ${F(q[3])}개를 빼앗았어요`, l: () => '큰 장사에서 손해를 보았어요', w: () => '큰 장사로 이득을 보았어요', u: q => `마차를 ${q[2]}대로 늘렸어요`, d: q => `마차를 ${q[2]}대로 줄였어요`, U: q => `규모가 ${q[2]}단계로 커졌어요`, D: q => `규모가 ${q[2]}단계로 작아졌어요`, x: q => `배상금 ${F(q[2])} G를 받고 화를 풀었어요` };
    const NN = { k: q => `${vName(q[2])}의 굶는 백성에게 ${vName(q[4])}의 곡식 ${F(q[3])}섬을 보냈어요`, a: q => `${jo(vName(q[2]), '과', '와')} ${vName(q[3])} 사이 길에 토벌대를 보냈어요`, w: q => `${vName(q[2])}의 ${(VL.FAC.find(f => f[0] === q[3]) || [0, '시설'])[1]} 공사를 도와 ${q[4]}단계가 되었어요`, ...md.NN, ...ld.NN, ...mi.NN };
    const FN = { ...dd.FN, ...rv.FN, ...rf.FN, ...md.FN, ...ld.FN, ...mi.FN, e: pp.FN.e, p: q => lf.FN(q), J: q => [`요괴왕의 군세가 쳐들어왔어요. ${F(q[2])}마리를 물리쳐야 해요`, '세상 소식의 요괴왕에서 볼 수 있어요'], j: q => (q[2] ? ['요괴왕의 침공을 막아 냈어요', '둘레 길의 요괴 기세가 크게 내려갔어요'] : ['요괴왕의 침공을 막지 못했어요', '시설이 무너지고 금고와 곡식을 빼앗겼어요']), Q: q => [`모험가가 ${GL[q[4]].name}의 부탁으로 ${nm(q[2])} ${F(q[3])}개를 가져왔어요`, ''], y: q => [`요괴 무리가 마을을 덮쳐 ${facN(q[2])}에 피해를 입었어요`, q[4] === 0 ? '무너진 시설은 없어요' : `${facN(q[2])} ${q[3]}단계`], O: q => [`왕명이 내려왔어요: ${OT[q[2]] ? OT[q[2]]({ k: q[2], a: 'v1', b: 'v1', x: q[3] || '0', q: q[4], n: 0 })[0] : '명령'}`, ''], E: q => [`${jo((KG.WORKS[q[2]] || [0, '공사'])[1], '이', '가')} 다 지어져 ${q[3]}단계가 되었어요`, '왕명으로 한 공사'], h: q => [`이장이 ${ro(vName(q[2]))} 가는 길의 요괴를 토벌했어요`, `토벌 비용 ${F(q[3])} G`], c: q => [`${GL[q[4]].name} 마차가 ${nm(q[2])} ${F(q[3])}개를 싣고 왔어요`, ''], q: q => [`곡식이 모자라 ${vName(q[3])}에서 ${F(q[2])}섬을 사 왔어요`, ''], H: () => ['곡식이 바닥나 이웃 마을로 이사하는 사람이 있어요', ''], k: q => [`나라에서 곡식 ${F(q[2])}섬을 보내 주었어요`, `${vName(q[3])}의 곡식`], A: q => [`${vName(q[2])} 쪽 길에 나라의 토벌대가 왔어요`, ''], K: q => [`나라의 도움으로 ${jo(facN(q[2]), '을', '를')} ${q[3]}단계로 올렸어요`, ''] }, facN = f => (VL.FAC.find(x => x[0] === f) || [0, '시설'])[1];
    /* ---------- 왕의 명령 ---------- */
    const PO = o => ['포졸', '도신', '포쾌', '우크신'][FO.natOf(VL.BY[o.a] || {})];   // 고을을 지키는 사람을 나라마다 부르는 이름
    const MERIT = [[1, '의병'], [5, '선봉'], [15, '부장'], [40, '나라의 기둥']], meritOf = n => MERIT.filter(m => n >= m[0]).pop() || [0, '아직 공로가 없어요'], TX = { w: '일터', m: '시장', g: '치안', f: '대장간' }, MD = { w: '부지런한', m: '장사를 좋아하는', g: '엄격한', f: '대장장이 출신' };
    const OT = {   // [이름, 색, 교지, 효과]
      H: o => ['토벌령', '#FF9F45', `${jo(vName(o.a), '과', '와')} ${vName(o.b)} 사이 길의 요괴 기세가 ${o.w}이다. ${jo(KG.TROOP[o.n][(GU.RID[o.a + '|' + o.b] || 0) % 2], '은', '는')} 나아가 길을 지켜라.`, '게임 날짜로 사흘 동안 기세가 45 내려가요. 이 길에서 사냥하면 두 배로 내려가요'],
      P: o => [`${PO(o)} 보내기`, '#FFB0A0', `${vName(o.a)} 둘레가 어수선하다. 비용의 절반을 나라가 댈 터이니 ${jo(PO(o), '을', '를')} 늘려라.`, `치안 ${o.q}단계`],
      T: o => ['봉수대와 성벽 쌓기', '#9CFFD8', `${vName(o.a)}에 봉수대와 성벽을 쌓아 요괴의 습격에 대비하라.`, `${o.q}단계 · 습격 피해 ${Math.round((1 - KG.CFG.SAFE[o.q]) * 100)}% 줄어듦`],
      R: o => ['저수지 파기', '#8FE3FF', `${vName(o.a)}에 남은 곡식이 ${o.w}일치다. 저수지를 파서 가뭄을 막아라.`, `${o.q}단계 · 농사 +${o.q * 5}%`],
      B: o => ['다리 놓기', '#FFE45C', `${vName(o.a)}에 사는 백성이 ${F(o.w)}명이다. 다리를 놓아 장꾼이 편히 오가게 하라.`, `${o.q}단계 · 장터 세금 +${o.q * 5}%`],
      W: o => ['시설 돕기', '#C78BFF', `${vName(o.a)}의 살림이 뒤처졌다. 나라 금고를 열어 ${jo(TX[o.x] || '시설', '을', '를')} 고쳐라.`, `${TX[o.x] || '시설'} ${o.q}단계`],
      M: o => ['재료 보내기', '#9AF0B0', `${vName(o.a)}에 ${jo(nm(o.x), '이', '가')} 기준의 ${o.w}%뿐이다. 넉넉한 ${vName(o.b)}에서 ${F(o.q)}개를 보내라.`, `${nm(o.x)} ${F(o.q)}개`],
      X: o => ['세금 덜어 주기', '#FFC0E8', `${vName(o.a)} 백성이 요괴와 도적에게 시달렸다. 이레 동안 나라에 바칠 세금을 받지 마라.`, '게임 날짜로 이레 동안 나라 세금 없음'],
      G: o => ['상단 호위', '#5FD0FF', `${GL[+o.x].name}의 마차를 군사들이 호위하라.`, '게임 날짜로 사흘 동안 도적을 만날 확률 절반'],
      F: o => ['나라 잔치', '#FFD23F', `온 나라의 요괴 기세가 ${o.w}까지 내려갔다. ${vName(o.a)}에서 잔치를 열어 백성과 함께 즐기리라.`, '게임 날짜로 이틀 동안 누구나 잔칫상을 받고 그 마을의 가게가 5% 싸져요'],
      f: o => ['마을 잔치', '#FFD23F', `모험가 ${dd.esc(o.top)}의 넉넉한 마음을 기려 ${vName(o.a)}의 잔치를 허락하노라.`, `${window.GoRPGDeed.CFG.HOSTH}시간 동안 누구나 잔칫상을 받고 그 마을의 가게가 5% 싸져요`],
      S: o => { const g = window.GoRPGMind.SIGN[o.n], t = [`${vName(o.a)}의 민심이 ${o.w}까지 내려갔다. 향약을 펴 서로 돕게 하라.`, `${vName(o.a)}의 금고가 비었다. 누구나 세금 없이 장사하게 하여 장터를 살려라.`, `${vName(o.a)}의 곡식이 ${o.w}일치다. 군사가 일군 둔전의 곡식을 풀어라.`, `${FO.NAT[o.q === 4 ? 0 : 2][1]}과의 사이가 ${o.w}이다. 말 시장을 열어 마음을 풀어라.`.replace('명나라과', '명나라와')]; return [g[0], g[1], t[o.n], ['민심 +' + o.q, `마을 금고 +${F(o.q)} G`, `곡식 +${F(o.q)}섬`, '두 나라 사이 +6'][o.n]]; },
      C: o => ['새 이장 보내기', '#D8FF8A', `${vName(o.a)}의 살림이 오래 어렵다. ${MD[o.x]} 이장을 새로 보내라.`, `${MD[o.x]} 이장`]
    };
    function orderRow(o) {
      const [n, col, txt0, ef] = OT[o.k](o), wk = KG.WORKS[o.k], txt = wk && o.x === 'p' ? `모험가 ${dd.esc(o.top)}의 청을 받아들여 ${vName(o.a)}에 ${jo(wk[1], '을', '를')} 지어라.` : txt0, now = Date.now(), run = o.till > now, my = (W.help || {})[o.id] || 0, P = KG.CFG.PRIZE;
      return `<li class="rg-row" style="border-left:5px solid ${col}"><span class="grow"><span class="nm"><b style="color:${col}">${n}</b> <small style="color:${run ? '#7CF0A0' : '#9AE6FF'};white-space:nowrap">${run ? `${left(o.till)} 남음` : ago(Math.max(o.at, o.till))}</small></span>${o.s ? `<span class="ds" style="color:#FFF4D0">「${window.GoRPGMind.esc(o.s)}」</span><span class="ds">${txt}</span>` : `<span class="ds" style="color:#FFF4D0">「${txt}」</span>`}<span class="ds">${ef}${o.k === 'H' && o.hn ? ` · 함께한 모험가 ${o.hn}명${o.top ? ` · 으뜸 ${String(o.top).replace(/[<>&"]/g, '')}` : ''}` : ''}${wk && o.hn ? ` · 도운 모험가 ${o.hn}명` : ''}${wk && run && dd.on() ? ' · 마을의 공사 감독에게 가면 도울 수 있어요' : ''}</span>${o.k === 'H' && run ? `<span class="ds"><b style="color:${my >= P ? '#7CF0A0' : '#FFD23F'}">${my >= P ? '공로를 세웠어요' : `내가 잡은 요괴 ${my}/${P}`}</b>${my ? bar(my, P, my >= P ? '#7CF0A0' : '#FFD23F') : ''}</span>` : ''}</span></li>`;
    }
    function orderHtml(i, max) {
      ask(); if (!W.n) return ok ? '<p class="sub">왕의 교지를 펴고 있어요…</p>' : ''; if (!W.o) return ''; const L = W.o.filter(o => o.n === i && OT[o.k]), now = Date.now(), A = L.filter(o => o.till > now), B = L.filter(o => o.till <= now), K = W.n[i], m = (W.merit || {})[i] || 0, sp = K.sp || [], z = sp.reduce((a, x) => a + x, 0);
      let h = `<p class="sub">${FO.NAT[i][1]}의 ${FO.NAT[i][2]}은 ${KG.MINDSET[i]}. 게임 하루(실제 6시간)마다 나라 형편을 보고 명령을 세 가지까지 내려요. 같은 명령은 하루에 한 번이에요.</p>`.replace('황제은', '황제는') + mi.kingHtml(i);
      h += `<ul class="rg-list">${row(`<b style="flex:none;width:76px;text-align:center;font-size:18px;color:#FFD23F">${m}번</b>`, `내가 세운 공로 <small style="color:#9AE6FF">${meritOf(m)[1]}</small>`, `토벌령이 내린 길에서 요괴 ${KG.CFG.PRIZE}마리를 잡으면 상금과 공로를 받아요`)}</ul>`;
      if (z > 0) { const c = ['#FF9F45', '#7CF0A0', '#8FE3FF', '#FFD23F'], N = ['요괴 방어', '백성 돕기', '공사', '수도와 잔치'], q = sp.map(x => Math.round(x / z * 100)); h += `<p class="sub" style="margin-bottom:4px">지금까지 나랏돈을 쓴 곳</p><div style="display:flex;height:16px;border-radius:8px;overflow:hidden;background:#1D2340">${q.map((x, j) => `<span style="width:${x}%;background:${c[j]}"></span>`).join('')}</div><p class="sub" style="margin-top:4px">${q.map((x, j) => `<b style="color:${c[j]};white-space:nowrap">${N[j]} ${x}%</b>`).join(' · ')}</p>`; }
      return h + `<h4>지금 하고 있는 일</h4><ul class="rg-list">${A.length ? A.slice(0, max || 20).map(orderRow).join('') : '<li class="rg-row">지금은 내려진 명령이 없어요</li>'}</ul>` + (B.length ? `<h4>지난 명령</h4><ul class="rg-list">${B.slice(0, 6).map(orderRow).join('')}</ul>` : '');
    }
    // 이장 댁: 이 마을에 내려온 명령과 공사
    function townOrder(V, s) {
      const L = (W.o || []).filter(o => (o.a === V.id || o.b === V.id) && OT[o.k] && o.till > Date.now()), D1 = Object.values(KG.WORKS).filter(([f]) => s[f]); ask(); if (!L.length && !D1.length) return '';
      return `<h4>왕명으로 하는 일</h4><ul class="rg-list">${D1.map(([f, n, d]) => row(`<b style="flex:none;width:44px;text-align:center;font-size:20px;color:#9CFFD8">${s[f]}</b>`, `${n} ${s[f]}단계`, d)).join('')}${L.map(orderRow).join('')}</ul>`;
    }
    const news = L => (L.length ? L.map(([t, a]) => `<li class="rg-row"><span class="grow"><span class="nm">${a}</span><span class="ds">${ago(t)}</span></span></li>`).join('') : '<li class="rg-row">아직 소식이 없어요</li>');
    function ask() { if (Date.now() - W.at > 60e3 && !busy) { busy = true; load(true).then(() => { busy = false; X.redraw(['world', 'castle', 'chief', 'feast', 'gask', 'siege', 'envoy', 'stat']); }); } }
    function nationHtml(who) {
      ask(); if (!W.n) return ok ? '<p class="sub">나라 장부를 펴고 있어요…</p>' : ''; const N = W.n, tot = N.reduce((a, x) => a + x.pop, 0), top = Math.max(...N.map(x => x.score)), low = Math.min(...N.map(x => x.score)), L = who >= 0 ? [who, ...N.map((_, i) => i).filter(i => i !== who)] : N.map((_, i) => i);
      return L.map(i => { const x = N[i], [, name, king] = FO.NAT[i], m = FO.moodOf({ hun: 0, food: x.days, pop: 100 }); return `<div class="rg-region"><b>${name} <small style="color:#9AE6FF">${name}의 ${king}</small></b><ul class="rg-list">`
        + row(`<b style="flex:none;width:84px;text-align:center;font-size:18px;color:#FFD23F">${F(x.pop)}명</b>`, `나라 백성 <small style="color:#9AE6FF;white-space:nowrap">네 나라의 ${Math.round(x.pop / tot * 100)}%</small>`, `마을 ${x.v}곳 · 굶는 마을 <b style="color:${x.hun ? '#FF9A8A' : '#7CF0A0'}">${x.hun}곳</b> · 곡식 평균 ${Math.round(x.days)}일치 (${FO.MOOD[m][0]})`)
        + row(`<b style="flex:none;width:84px;text-align:center;font-size:18px;color:#FFD23F">${F(x.gold)} G</b>`, '나라 금고', `마을 세금의 ${Math.round(((W.mo || { tr: [] }).tr[i] || 0.2) * 100)}%로 채워요${x.wk != null ? ` · 공사 몫 ${F(x.wk)} G · 잔치 몫 ${F(x.fe || 0)} G` : ''}<br>구휼 ${F(x.aid)}번 · 토벌대 ${F(x.army)}번 · 공사 ${F(x.work || 0)}번`)
        + row(`<b style="flex:none;width:84px;text-align:center;font-size:18px;color:${hotOf(x.hot)[2]}">${Math.round(x.hot)}</b>`, `길의 요괴 기세 <small style="color:${hotOf(x.hot)[2]}">${hotOf(x.hot)[1]}</small>`, `마을 시설 평균 ${(+x.lv).toFixed(1)}단계<br>나라의 힘 ${Math.round(x.score)}${bar(x.score, top * 1.1, '#7CF0A0')}`) + mi.natHtml(i) + `</ul>${who === i || who < 0 ? `<ul class="rg-list">${news((x.news || []).filter(q => NN[q[1]]).slice(0, who >= 0 ? 5 : 3).map(q => [q[0], NN[q[1]](q)]))}</ul>` : ''}</div>`; }).join('')
        + `<p class="sub">가장 센 나라와 약한 나라의 힘 차이는 ${Math.round((top / low - 1) * 100)}%예요. 차이가 10%를 넘으면 약한 나라는 토벌과 구휼 비용이 싸지고 센 나라는 비싸져요. 전쟁에서 지면 국경 마을 한 곳을 게임 날짜로 서른 날 동안 내주었다가 돌려받아요.</p>`;
    }
    function guildHtml() {
      ask(); if (!W.g) return ok ? '<p class="sub">상단 소식을 모으고 있어요…</p>' : ''; const O = W.g.map((g, i) => i).sort((a, b) => W.g[b].cap - W.g[a].cap), N = W.g.flatMap((g, i) => (g.news || []).filter(q => GN[q[1]]).map(q => [q[0], `<b style="color:${GL[i].color}">${GL[i].name}</b> ${GN[q[1]](q)}`])).sort((a, b) => b[0] - a[0]).slice(0, 8);
      return `<p class="sub">상단은 넉넉한 마을에서 물건을 사서 모자란 마을에 팔아요. 많이 거래한 마을을 관리하고, 서로 마을을 빼앗으며 커 나가요. 지금 달리는 마차는 ${W.car.length}대예요.</p>${bd.listHtml()}<ul class="rg-list">` + O.map((i, r) => { const g = W.g[i], h = (W.hate || {})[i] || 0, fee = C.FINE * h; return row(dot(i), `${r + 1}위 ${GL[i].name} <small style="color:#9AE6FF;white-space:nowrap">규모 ${g.lv}단계</small>`, `본거지 ${GL[i].homeName} · 자금 ${F(g.cap)} G · 마차 ${g.cars}대 · 마을 ${g.own.length}곳<br>${GL[i].desc}${h ? `<br><b style="color:#FFB36B">미움 ${h}: ${hateTxt(h)}</b>` : bd.fondTxt(i)}`, h ? `<button type="button" class="rg-mini" data-gfine="${i}" ${S().gold >= fee && !busy ? '' : 'disabled'}>배상금<br>${F(fee)} G</button>` : ''); }).join('') + `</ul><h4>상단 소식</h4><ul class="rg-list">${news(N)}</ul>`;
    }
    function roadHtml() {
      ask(); if (!W.hot) return ok ? '<p class="sub">길 소식을 모으고 있어요…</p>' : ''; const vis = new Set(S().visited || []), L = GU.ROAD.filter(r => vis.has(r.a) || vis.has(r.b)).sort((a, b) => W.hot[b.i] - W.hot[a.i]).slice(0, 12);
      return `<p class="sub">요괴 기세는 가만히 두면 올라요. 60이 넘으면 보부상과 마차가 자주 털리고, 90이 넘으면 요괴 무리가 마을을 덮쳐 시설이 무너져요. <b>그 길에서 사냥하면 기세가 내려가고</b>, 70이 넘는 길에는 요괴 두목이 나타나요.</p><p class="sub">${HOT.map((h, i) => `<b style="color:${h[2]}">${['0~29', '30~59', '60~84', '85~100'][i]} ${h[1]}</b>`).join(' · ')}</p><h4>가 본 곳 둘레의 위험한 길</h4><ul class="rg-list">` + L.map(r => { const h = W.hot[r.i], H = hotOf(h); return row(`<b style="flex:none;width:44px;text-align:center;font-size:20px;color:${H[2]}">${h}</b>`, `${vName(r.a)} ~ ${vName(r.b)} <small style="color:${H[2]}">${H[1]}</small>`, `${r.S.filter(s => vis.has(s)).map(s => VL.BY[s].name).slice(0, 4).join(', ') || '아직 가 보지 않은 길'}${bar(h, 100, H[2])}`); }).join('') + '</ul>';
    }
    function worldHtml(a) { if (a && a.v) { view = a.v; a.v = ''; if (view === 'a') an.open(); } view = view || 'd'; if (view === 'a') return an.html(); const T = [['d', '어제 소식'], ['a', '세상 연대기'], ['k', '전쟁의 기억'], ['n', '나라 살림'], ...(W.o ? [['o', '왕의 명령']] : []), ...(W.mo ? [['q', '민심과 곡식']] : []), ...(W.ld ? [['z', '치안과 재해']] : []), ['g', '상단'], ['m', '문파와 세력'], ...(W.rf ? [['f', '균열과 전쟁']] : []), ...(W.dm ? [['y', '요괴왕']] : []), ['r', '위험한 길'], ['w', '날씨'], ['h', '명예 비석'], ...(pp.admin() ? [['c', '점검']] : [])], k = FO.cal(Date.now()); return X.head('세상 소식', `${k.y}년 ${k.m}월 ${k.d}일 ${FO.SEASON[k.s]} · 실제 6시간이 하루예요`) + `<div class="rg-tabs">${T.map(([i, n]) => `<button type="button" data-wtab="${i}" aria-pressed="${view === i}">${n}</button>`).join('')}</div>` + (view === 'o' ? rv.curHtml() + orderHtml(G.map ? FO.natOf(G.map.M) : 0) : view === 'q' && W.mo ? (ask(), md.html(G.map ? FO.natOf(G.map.M) : 0)) : view === 'z' && W.ld ? (ask(), ld.html(G.map ? FO.natOf(G.map.M) : 0)) : view === 'g' ? guildHtml() : view === 'm' ? sc.listHtml() : view === 'f' && W.rf ? (ask(), rf.html()) : view === 'y' && W.dm ? (ask(), mi.demonHtml() + dn.html()) : view === 'r' ? roadHtml() : view === 'w' ? lf.html() : view === 'k' ? X.warBook() : view === 'd' ? pp.html() : view === 'h' ? pp.heroHtml() + heroMore() : view === 'c' && pp.admin() ? pp.healthHtml() : nationHtml(G.map ? FO.natOf(G.map.M) : 0)); }
    /* ---------- 스탯 창: 내 캐릭터와 나라 · 상단 · 문파 · 마을의 사이 ---------- */
    const heroMore = () => { window.GoRPGDeed.load(); return dd.listHtml(); };
    let relo = '';   // 펼친 묶음 (한 번에 하나)
    function meHtml() {
      ask(); if (!W.n || !W.g) return ok ? '<section class="rg-rel"><p>관계 소식을 모으고 있어요…</p></section>' : '';
      const it = (ic, n, t, v, c, k, tip) => `<li title="${tip}"><span class="ic" style="background:${ic[1]}">${ic[0]}</span><span class="n">${n}</span><b style="color:${c}">${t}</b><em>${v}</em><i><u style="width:${Math.max(0, Math.min(100, Math.round(k * 100)))}%;background:${c}"></u></i></li>`;
      const NC = ['#8FE3FF', '#FF9FD6', '#FFD23F', '#FFA766'], nat = W.o ? [0, 1, 2, 3].map(i => { const n = (W.merit || {})[i] || 0, m = meritOf(n), x = MERIT.find(q => q[0] > n), nm0 = FO.NAT[i][1]; return it([nm0[0], NC[i]], nm0, n < 0 ? '죄인' : n ? m[1] : '첫 만남', `공로 ${n}`, n < 0 ? '#FF9A8A' : n ? '#7CF0A0' : '#9AE6FF', n < 0 ? -n / 100 : x ? n / x[0] : 1, `${nm0}에 세운 공로 ${n}번${x ? ` · ${x[0]}번이면 ${x[1]}` : ''}`); }).join('') : '';
      const gd = W.ask ? GL.map(L => L.i).sort((a, b) => bd.fond(b) - bd.fond(a) || a - b).map(i => { const n = bd.fond(i), h = (W.hate || {})[i] || 0, r = BD.rankOf(n); return it([GL[i].name[0], GL[i].color], GL[i].name, h ? `미움 ${h}` : r[1], n, h ? '#FF9A8A' : r[3], Math.abs(n) / BD.CFG.MAX, h ? `${GL[i].name}: ${hateTxt(h)}` : `${jo(GL[i].name, '과', '와')}의 친분 ${n}${r[2] ? ` · 관리하는 마을의 물건 ${Math.round(r[2] * 100)}% 할인` : ''}`); }).join('') : '';
      const top = (o, f) => Object.entries(o || {}).filter(q => q[1]).sort((a, b) => (a[1] < 0 ? a[1] - 999 : -a[1]) - (b[1] < 0 ? b[1] - 999 : -b[1])).slice(0, 12).map(f).join(''), SC = window.GoRPGSect, AL = window.GoRPGAlive;
      const st = top(SC.W().f, ([i, n]) => { const L = SC.LIST[i], r = SC.rankOf(n); return it([L.name[0], L.color], L.name, r[1], n, r[3], n / 100, `${L.name}: ${r[1]}`); }), vg = top((S().tw || {}).f, ([v, n]) => { const r = AL.rankOf(n), z0 = BD.rankOf(n); return it([vName(v)[0], '#7CF0A0'], vName(v), n < 0 ? z0[1] : r[1], n, n < 0 ? z0[3] : r[3], Math.abs(n) / 100, `${vName(v)} 사람들: ${r[1]}`); }), q = bd.open();
      const M3 = [0, 1, 2, 3].map(i => (W.merit || {})[i] || 0), bg = GL.map(L => L.i).sort((a, b) => bd.fond(b) - bd.fond(a) || a - b)[0], hn = Object.values(W.hate || {}).filter(n => n > 0).length, first = (o, name) => { const e = Object.entries(o || {}).filter(q => q[1] > 0).sort((a, b) => b[1] - a[1])[0]; return e ? `${name(e[0])} ${e[1]}` : '아직 없어요'; };
      const SD = window.GoRPGStanding, z = sd.now(true), PN = [['나라', 400, '#8FE3FF'], ['상단', 300, '#FFD23F'], ['마을', 300, '#7CF0A0']];
      const ND = { s: q => `종합 평판 ${q[1]}/${q[2]}`, n: q => `나라 공로 ${q[1]}/${q[2]}`, g: q => `상단 「${BD.rankOf(q[3])[1]}」 ${q[1]}/${q[2]}곳`, v: q => `마을 「${AL.rankOf(q[3])[1]}」 ${q[1]}/${q[2]}곳` };
      const stand = `<div class="sd"><div class="bar">${PN.map((q, i) => `<u style="width:${z.p[i] / 10}%;background:${q[2]}"></u>`).join('')}</div><p>${PN.map((q, i) => `<b style="color:${q[2]}">${q[0]} ${z.p[i]}</b>/${q[1]}`).join(' · ')}</p>${z.wanted ? '' : `<p>${sd.off() ? `포션, 장비, 강화 <b style="color:#7CF0A0">${Math.round(sd.off() * 100)}% 할인</b>` : '신분이 오르면 포션, 장비, 강화가 많게는 5% 싸져요'}</p>`}${z.next ? `<p>다음 신분 <b style="color:#FFD23F">${z.next.name}</b>까지: ${z.next.need.map(q => `<b style="color:#FFE45C">${ND[q[0]](q)}</b>`).join(' · ')}</p>` : '<p><b style="color:#FF9FD6">가장 높은 신분이에요</b></p>'}<ol>${SD.STEP.map((q, i) => `<li${i === z.k ? ' class="on"' : ''} style="color:${i <= z.k ? q[4] : '#DDE2F5'}">${q[5][z.nat]}<small>${q[0]}</small></li>`).join('')}</ol><label><input type="checkbox" data-sdoff ${S().sdOff ? 'checked' : ''}> 이름 앞 신분 숨기기</label>${sd.evilHtml()}</div>`;
      const L = [['z', '신분', `<b style="color:${z.wanted ? '#FF9A8A' : z.color}">${z.wanted ? z.rob : z.name}</b> · ${z.evil ? `<b style="color:#FF9A8A">악명 ${z.evil}</b>` : `종합 평판 ${z.sc}`}`, stand], nat && ['n', '나라와의 관계', `공로 ${M3[0] + M3[1] + M3[2]}`, `<ul>${nat}</ul><p>토벌령, 침공 막기, 구휼, 곡식 나르기로 공로가 올라요</p><button type="button" class="rg-mini" data-world="o">왕의 명령 보기</button>`],
        gd && ['g', '상단과의 관계', `${bd.fond(bg) ? `${GL[bg].name} ${bd.fond(bg)}` : '아직 없어요'}${hn ? ` · <b style="color:#FF9A8A">미움 ${hn}곳</b>` : ''}`, `<ul>${gd}</ul><p>부탁을 들어주거나 마차를 호위하면 친분이 올라요</p><button type="button" class="rg-mini" data-world="g">상단 부탁 ${q ? `${q}개 ` : ''}보기</button>`],
        ['v', '마을과의 관계', first((S().tw || {}).f, vName), `${vg ? `<ul>${vg}</ul>` : ''}<p>주막에서 들은 소문을 해결하거나 마을 사람의 작은 부탁을 들어주면 친분이 올라요</p>`],
        ['s', '문파와의 관계', first(SC.W().f, i => SC.LIST[i].name), `${st ? `<ul>${st}</ul>` : ''}<p>문파의 부탁을 들어주면 친분이 올라요</p><button type="button" class="rg-mini" data-world="m">문파와 세력 보기</button>`]].filter(Boolean);
      return `<section class="rg-rel">${L.map(([k, n, sum, body]) => `<div><button type="button" class="hd" data-relo="${k}" aria-expanded="${relo === k}"><b>${n}</b><span>${sum}</span><i>${relo === k ? '▲' : '▼'}</i></button>${relo === k ? `<div class="bd">${body}</div>` : ''}</div>`).join('')}</section>`;
    }
    // 성: 수도에서는 왕, 다른 성에서는 장군이 나라 사정을 알려 줌
    function castleHtml(M) { const i = FO.natOf(M), cap = FO.CAPITAL[M.name], who = cap ? `${FO.NAT[i][1]}의 ${FO.NAT[i][2]}` : ['성을 지키는 병마절도사', '성을 지키는 조다이', '성을 지키는 총병', '성을 지키는 구사 에젠'][i], h = nationHtml(i); return h ? rv.html('K', i) + (W.o ? `<h4>${cap ? `${who}의 교지` : `${FO.NAT[i][1]} ${FO.NAT[i][2]}의 교지`}</h4>` + orderHtml(i, 6) : '') + `<h4>${jo(who, '이', '가')} 들려주는 나라 사정</h4>` + h : ''; }
    function click(d) {
      if (rv.click(d) || dd.click(d) || fs.click(d) || sd.click(d) || md.click(d) || ld.click(d) || al.click(d) || bd.click(d) || dn.click(d) || pp.click(d) || sc.click(d)) return true;
      if (d.relo) { relo = relo === d.relo ? '' : d.relo; X.redraw(['stat']); return true; }
      if ('carthit' in d) { X.close(); attack(); return true; }
      if (d.feast) { const o = G.map && feastAt(G.map.M); if (!o || fgot(o.id)) return true; const a = X.item('hp' + d.feast, 5), b = X.item('mp' + d.feast, 5); if (!a && !b) { X.say('가방이 가득 찼어요', 3); return true; } S().feast = o.id; al.tw().ff = [o.id].concat(al.tw().ff || []).slice(0, 40); X.dirty(); X.say('잔칫상에서 포션을 받았어요', 3); X.redraw(['feast']); return true; }
      if (d.world) { X.open('world', { v: d.world }); return true; }
      if (d.an) { if (an.click(d) === 'back') { view = 'd'; X.redraw(['world']); } return true; }
      if (d.wtab) { view = d.wtab; if (view === 'a') an.open(); X.redraw(['world']); return true; }
      if (d.gfine) { const g = +d.gfine, n = (W.hate || {})[g] || 0, fee = C.FINE * n; if (busy || !n || S().gold < fee) return true; busy = true; call('rpg_guild_fine', { p_g: g }, () => loc.fine(g)).then(r => { const x = (r && r.g) || 0; S().gold = Math.max(0, S().gold - x); delete W.hate[g]; X.dirty(); X.say(`${GL[g].name}에 배상금 ${F(x)} G를 냈어요`, 3); }).catch(e => X.say((e && e.message) || '배상금을 내지 못했어요', 3)).then(() => { busy = false; X.redraw(['world']); }); return true; }
      return false;
    }
    const why = V => { const n = hateAt(V), o = owner(V); return n ? `<p class="sub"><b style="color:#FFB36B">${GL[o].name}의 미움 ${n}</b> · ${hateTxt(n)} · 이장 댁 「마을 살림」의 상단 목록에서 배상금을 내면 풀려요</p>` : o >= 0 && W.ask && bd.off(o) ? `<p class="sub"><b style="color:#7CF0A0">${GL[o].name}의 ${BD.rankOf(bd.fond(o))[1]}</b> · 이 마을의 물건을 ${Math.round(bd.off(o) * 100)}% 싸게 사요</p>` : ''; }, whyA = V => why(V) + (V.kind === 'village' ? al.why(V) + sd.why() + (dd.off(V) ? '<p class="sub"><b style="color:#FFD23F">잔칫날</b> · 포션, 장비, 강화를 5% 싸게 해요</p>' : '') : '');
    const kingWord = n => { const o = (W.o || []).find(q => q.n === n); return o ? OTN[o.k] || '' : ''; };   // 그 나라 왕이 가장 최근에 내린 명령 이름 (first.js)
    return { mi, kingWord, rv, dd, fs, md, ld, meHtml, enter, tick, kill, drawMon, attack, guards, guarded, dismiss, guardLv, meet, lord, hunted, flush, cartHtml, feastHtml, askHtml: bd.html, sectHtml: sc.html, bonus: sc.bonus, siegeHtml: dn.siegeHtml, drawCart: (c, cx, cy, w) => { bd.draw(c); dn.draw(c, cx, cy, w); rf.draw(c, cx, cy, w); sd.draw(c, cx, cy, w); }, rf, relHtml: () => { ask(); return rf.relHtml(); }, dn, lf, pp, workDefs, townOrder, popHtml, worldHtml, castleHtml, click, sd, mul: V => mul(V) * (1 - al.off(V)) * (1 - sd.off()) * (1 - dd.off(V)), why: whyA, al, FN, noMat: V => hateAt(V) >= C.NOMAT, noShop: V => hateAt(V) >= C.NOSHOP, guildOf: V => (GL[owner(V)] || {}).name };
  }
  window.GoRPGGuildUI = { engine, load, W: () => W, hotAt, hotOf, HOT, cartAt, onRoad };
})();
