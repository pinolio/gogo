/* =========================================================
 * skillcom RPG — 살아가는 세상의 화면: 상단 마차 · 요괴 기세 · 주민과 식량 · 나라 살림 (선생님 2026-12-27)
 *  셈은 guild.js · folk.js · villageui.js 의 engine 이 여기 engine 을 불러 씀 (game.js 는 vill 만 앎)
 *  서버 함수: rpg_world_get · rpg_cart_rob · rpg_guild_fine · rpg_hunt_done (작업도구/rpg_guild_v2_한번에.sql)
 *  서버에 함수가 아직 없으면 세상 소식·마차·기세 화면만 조용히 숨김
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, MK = window.GoRPGMarket, GU = window.GoRPGGuild, FO = window.GoRPGFolk, D = window.GoRPGData, KR = D.KOREA, ITEMS = D.ITEMS, C = GU.CFG;
  const F = n => Math.round(n).toLocaleString('ko-KR'), nm = k => ITEMS['m_' + k].name, vName = id => (VL.BY[id] || {}).name || '이웃 마을', GL = GU.LIST;
  const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };
  const ro = w => { const c = w.charCodeAt(w.length - 1), b = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; return w + (b && b !== 8 ? '으로' : '로'); };
  const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
  const left = t => { const m = Math.max(1, Math.ceil((t - Date.now()) / 6e4)); return m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
  const HOT = [[30, '평온', '#7CF0A0'], [60, '술렁임', '#FFD23F'], [85, '위험', '#FF9F45'], [999, '습격', '#FF6B6B']], hotOf = h => HOT.find(x => h < x[0]);
  /* ---------- 서버 또는 이 기기의 세상 ---------- */
  const Hub = () => window.GameHub, live = () => { const h = Hub(); return !!(h && h.mode === 'online' && h._sb && h.user); };
  let ok = true, W = { at: 0 }, wait = null;   // W = { hot 길의 기세, car 달리는 마차, g 상단, n 나라, hate 나의 미움 }
  async function call(fn, arg, back) {
    if (!live()) return back(); if (!ok) return null; const { data, error } = await Hub()._sb.rpc(fn, arg);
    if (error) { if (/schema cache|does not exist/i.test(error.message || '')) { ok = false; return null; } throw new Error(error.message || '세상 소식을 받지 못했어요'); } return data || null;
  }
  const loc = {
    hate(E) { const h = E.hate || (E.hate = {}), o = {}; Object.keys(h).forEach(g => { if (Date.now() - h[g][1] < C.HKEEP * 3600e3) o[g] = h[g][0]; }); return o; },
    get() {
      const { E, vil } = VL.local(), now = Date.now(); if (!E.g || !E.n) return null; const P = FO.power(E, vil);
      return { hot: E.hot.map(Math.round), car: E.g.flatMap((g, i) => g.car.map((c, j) => [i * 100 + j, i, c.src, c.to, c.k, c.n, c.dep, c.arr, c.hit === c.dep ? 1 : 0]).filter(c => c[4] && c[7] > now)), g: E.g.map((g, i) => ({ cap: Math.round(g.cap), lv: g.lv, news: g.news, cars: g.car.length, own: KR.VIL.filter(v => GU.ownOf(E.inf[v.id]) === i).map(v => v.id) })), n: E.n.map((k, i) => Object.assign({}, k, P[i], { gold: Math.round(k.gold), pop: Math.round(P[i].pop) })), hate: loc.hate(E) };
    },
    rob(id) { const { E, save } = VL.local(), g = Math.floor(id / 100), c = E.g[g] && E.g[g].car[id % 100], now = Date.now(); if (!c || !c.k || c.st !== 'g' || c.arr <= now || c.hit === c.dep) return { no: 'gone' }; const n = Math.ceil(c.n * C.LOOT), cnt = (loc.hate(E)[g] || 0) + 1; c.n -= n; c.hit = c.dep; E.hate[g] = [cnt, now]; E.g[g].news.unshift([now, 'r', c.k, n]); save(); return { k: c.k, n, g, cnt }; },
    fine(g) { const { E, save } = VL.local(), n = loc.hate(E)[g]; if (!n) return { g: 0 }; delete E.hate[g]; E.g[g].cap += C.FINE * n; E.g[g].news.unshift([Date.now(), 'x', C.FINE * n]); save(); return { g: C.FINE * n }; },
    hunt(r, n, b) { const { E, save } = VL.local(); if (!E.hot) return null; E.hot[r] = Math.max(0, E.hot[r] - C.KILL * n - (b ? C.BOSS : 0)); save(); return { hot: Math.round(E.hot[r]) }; }
  };
  function load(force) {
    if (!force && Date.now() - W.at < 90e3) return Promise.resolve(W); if (wait) return wait;
    return (wait = Promise.resolve().then(() => call('rpg_world_get', {}, loc.get)).then(r => { W = Object.assign(r && r.g ? r : {}, { at: Date.now() }); return W; }, () => { W.at = Date.now() - 60e3; return W; }).finally(() => { wait = null; }));
  }
  const hotAt = id => (W.hot && GU.RS[id] != null ? W.hot[GU.RS[id]] : null);
  // 마을을 관리하는 상단과 나의 미움
  const owner = V => { const s = MK.state(V); return s && s.s.inf ? GU.ownOf(s.s.inf) : W.g ? W.g.findIndex(g => g.own.includes(V.id)) : -1; }, hateAt = V => { const o = owner(V); return o >= 0 && W.hate ? W.hate[o] || 0 : 0; };
  const mul = V => { const n = hateAt(V); return n >= 2 ? C.HATE2 : n ? C.HATE1 : 1; };
  MK.setHate(mul);
  // 이 스테이지를 지금 지나는 마차
  function cartAt(mapId) { const now = Date.now(); for (const q of W.car || []) { const [, , src, to, , , dep, arr, hit] = q; if (hit || arr <= now) continue; const S = VL.stages(src, to), i = S.indexOf(mapId); if (i < 0) continue; const x = (now - dep) / (arr - dep) * S.length; if (x > i - 0.6 && x < i + 1.6) return q; } return null; }

  function engine(X, U) {   // U = villageui.js 가 넘겨주는 것 { okField, row }
    const { G } = X, S = () => X.S(); let run = 0, stay = 0, busy = false, view = '', hunt = { r: -1, n: 0, b: false, t: 0 };
    const row = U.row, bar = (v, max, col) => `<span style="display:block;height:8px;border-radius:4px;background:#1D2340;margin-top:4px;overflow:hidden"><span style="display:block;height:8px;width:${Math.max(3, Math.min(100, Math.round(v / max * 100)))}%;background:${col}"></span></span>`, dot = g => `<b style="flex:none;width:30px;height:30px;border-radius:50%;background:${GL[g].color};color:#1D2340;display:inline-flex;align-items:center;justify-content:center;font-size:15px">${GL[g].name[0]}</b>`;
    const natImg = V => ['kr_wagon', 'jp_wagon', 'cn_wagon'][FO.natOf(V)], gone = () => { G.npcs = G.npcs.filter(n => n.key !== 'cart'); };
    /* ---------- 사냥터: 지나가는 마차 · 요괴 두목 ---------- */
    function meet(q) {
      if (!q || !U.okField() || G.npcs.some(n => n.key === 'cart') || G.mons.some(m => m.rd === 'cart' && !m.dead)) return; let at = null; for (let i = 0; i < 6 && !at; i++) { const p = X.roadSpot(240, 700); if (!p) return; if (!G.npcs.some(n => Math.hypot(n.x - p.x, n.y - p.y) < 170)) at = p; } if (!at) return;
      const [id, g, src, to, k, n, , arr] = q; G.npcs.push({ key: 'cart', def: { name: `${GL[g].name} 마차`, img: natImg(VL.BY[GL[g].home]), h: 104, color: GL[g].color, lines: ['바쁜 길이오. 길을 비켜 주시오.'] }, smith: true, still: true, cart: { id, g, src, to, k, n, at: arr }, x: at.x, y: at.y, face: 1, ph: 1, h: 104 });
    }
    function lord(M) {   // 기세가 높은 길에는 요괴 두목이 나타남. 잡으면 기세가 크게 내려감
      const h = hotAt(M.id); if (h == null || h < 70 || !U.okField() || G.mons.some(m => m.hb)) return; const p = X.roadSpot(420, 1000) || X.roadSpot(200, 700); if (!p) return;
      const m = X.mk(Object.assign({}, M.mon, { name: `요괴 두목 ${M.mon.name}`, h: Math.round((M.mon.h || 64) * 1.5), kind: 'aggro' }), M.rec); Object.assign(m, { hb: true, x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, exp: m.exp * 8, gold: m.gold * 8, atk: Math.round(m.atk * 1.4), r: 22 }); m.max = m.hp = m.hp * 12; G.mons.push(m); X.say(`요괴 기세가 ${h}예요. 길목에 요괴 두목이 자리를 잡았어요!`, 4);
    }
    function enter(M) {
      const id = ++run, map = G.map; stay = 0; flush(); if (M.kind !== 'field') { if (M.kind === 'village') load().catch(() => {}); return; }
      load().then(() => { if (id !== run || G.map !== map) return; meet(cartAt(M.id)); lord(M); });
    }
    function tick(dt) {
      if ((hunt.t += dt) > 45) flush(); if (!U.okField()) return; if ((stay += dt) > 60) { stay = 0; const map = G.map; load().then(() => { if (G.map === map) meet(cartAt(map.M.id)); }); }
      const n = G.npcs.find(q => q.key === 'cart'); if (n && n.cart.at <= Date.now()) gone();
      const m = G.mons.find(q => q.rd === 'cart' && !q.dead); if (m && (m.t -= dt) <= 0) { m.dead = true; m.noRespawn = true; G.mons.forEach(q => { if (q.rd === 'cguard') { q.dead = true; q.noRespawn = true; } }); X.say('마차가 멀리 달아났어요', 3); }
    }
    function attack() {
      const n = G.npcs.find(q => q.key === 'cart'); if (!n || !U.okField()) return; gone(); const M = G.map.M, base = D.F.monHp(M.rec), put = (def, o, k) => { const m = X.mk(Object.assign({}, M.mon, { name: def.name, kind: 'aggro' }), M.rec); Object.assign(m, { nd: { def, ph: 1, still: !!o.still }, hx: o.x, hy: o.y, noRespawn: true, gold: 0, exp: 0, el: null, aggro: true }, o); m.max = m.hp = Math.round(base * k); G.mons.push(m); return m; };
      const m = put(n.def, { rd: 'cart', cart: n.cart, still: true, x: n.x, y: n.y, t: 90, r: 34, spd: 26 }, 10); m.spr = Object.assign({}, m.spr, { w: 150, h: 104, wait: false });
      [[-90, 26], [96, 30]].forEach(([dx, dy]) => { const g = put({ name: '호위 무사', img: 'jo_militia', h: 64, color: '#FFB0A0' }, { rd: 'cguard', x: n.x + dx, y: n.y + dy }, 4); if (X.solid(G.map, g.x, g.y)) { g.x = n.x; g.y = n.y + 20; } g.atk = Math.round(g.atk * 1.4); g.spr = Object.assign({}, g.spr, { w: 52, h: 62, wait: false }); });
      X.say(`${GL[n.cart.g].name}의 호위 무사들이 마차를 지켜요!`, 3);
    }
    async function robbed(m) {
      const q = m.cart; let r; try { r = await call('rpg_cart_rob', { p_id: q.id }, () => loc.rob(q.id)); } catch (e) { X.say((e && e.message) || '짐을 빼앗지 못했어요', 3); return; }
      if (!r || !r.k) { X.say('다른 사람이 먼저 짐을 빼앗아 갔어요', 3); W.at = 0; return; }
      const got = X.item('m_' + r.k, r.n), c = r.cnt; (W.hate = W.hate || {})[r.g] = c; W.car = (W.car || []).filter(x => x[0] !== q.id); X.float(G.px, G.py - 80, got ? `${nm(r.k)} +${F(r.n)}` : '가방이 가득 찼어요', '#FFE45C', true); X.dirty(); const N = GL[r.g].name;
      if (c === 1 || c === C.NOMAT || c === C.NOSHOP) G.title = { t: 0, text: `${N}의 미움 ${c}`, sub: c >= C.NOSHOP ? '이 상단이 관리하는 마을의 가게가 모두 거절해요' : c >= C.NOMAT ? '이 상단이 관리하는 마을에서 채집물을 살 수 없어요' : '이 상단이 관리하는 마을의 물건이 비싸져요' };
      X.say(`${got ? `${nm(r.k)} ${F(r.n)}개를 빼앗았어요` : '가방이 가득 차서 짐을 챙기지 못했어요'} · ${N}의 미움 ${c}`, 4.5);
    }
    const kill = m => { if (m.rd !== 'cart' && m.rd !== 'cguard') return false; if (!m.dead) { m.dead = true; m.hp = 0; m.noRespawn = true; X.Fx.burst(m.x, m.y - 30, 18, X.Fx.pal('earth')); if (m.rd === 'cart') { G.mons.forEach(q => { if (q.rd === 'cguard') { q.dead = true; q.noRespawn = true; } }); robbed(m); } } return true; };
    function drawMon(c, m, now) {
      if (m.rd !== 'cart' && m.rd !== 'cguard') return false; Object.assign(m.nd, { x: m.x, y: m.y, face: m.rd === 'cart' ? (G.px > m.x ? -1 : 1) : G.px > m.x ? 1 : -1, moving: m.aggro, walk: now / 1000, walker: true }); c.save(); if (m.flash > 0) c.filter = 'brightness(1.8)'; X.drawArmy(c, m.nd, now); c.restore();
      const y = m.y - (m.rd === 'cart' ? 132 : 92), w = m.rd === 'cart' ? 90 : 56, k = Math.max(0, m.hp / m.max); c.fillStyle = '#1D2340'; c.fillRect(m.x - w / 2, y, w, 9); c.fillStyle = '#FF5A5A'; c.fillRect(m.x - w / 2 + 2, y + 2, (w - 4) * k, 5); return true;
    }
    /* ---------- 사냥이 기세를 낮춤 (모아서 알림) ---------- */
    function flush() { const h = hunt; hunt = { r: h.r, n: 0, b: false, t: 0 }; if (h.r < 0 || !h.n && !h.b || !W.hot) return; call('rpg_hunt_done', { p_r: h.r, p_n: h.n, p_boss: h.b }, () => loc.hunt(h.r, h.n, h.b)).then(r => { if (r && r.hot != null) W.hot[h.r] = r.hot; }).catch(() => {}); }
    function hunted(m) { if (!G.map || m.rd || m.isClone) return; const r = GU.RS[G.map.M.id]; if (r == null) return; if (hunt.r !== r) { flush(); hunt.r = r; } hunt.n++; if (m.hb) { hunt.b = true; X.say('요괴 두목을 물리쳐 길이 한결 조용해졌어요', 3.5); } if (m.hb || hunt.n >= 25) flush(); }
    /* ---------- 창: 마차 ---------- */
    const hateTxt = n => (n >= C.NOSHOP ? '관리하는 마을의 가게가 모두 거절해요' : n >= C.NOMAT ? '관리하는 마을에서 채집물을 살 수 없고 다른 물건은 20% 비싸요' : n === 2 ? '관리하는 마을의 물건이 20% 비싸요' : n ? '관리하는 마을의 물건이 10% 비싸요' : '사이가 나쁘지 않아요');
    function cartHtml() {
      const n = G.npcs.find(q => q.key === 'cart'); if (!n) return X.head('상단 마차', '이미 떠났어요'); const q = n.cart, L = GL[q.g], h = (W.hate || {})[q.g] || 0, own = W.g ? W.g[q.g].own : [];
      return X.head(`${L.name} 마차`, `${vName(q.src)}에서 ${vName(q.to)}까지 가는 길 · ${L.desc}`) + `<ul class="rg-list">${row(X.icon('m_' + q.k), `${nm(q.k)} ×${F(q.n)}`, `이기면 절반인 ${F(Math.ceil(q.n * C.LOOT))}개를 얻어요 · 닿을 때까지 ${left(q.at)}`)}</ul>
        <p class="sub">호위 무사 두 명이 마차를 지켜요. 마차를 공격하면 <b>${L.name}</b>의 미움을 사요. 이 상단은 마을 ${own.length}곳${own.length ? `(${own.slice(0, 5).map(vName).join(', ')}${own.length > 5 ? ' 등' : ''})` : ''}을 관리해요.</p>
        <p class="sub">1번 10%, 2번 20% 비싸짐 · ${C.NOMAT}번 채집물을 살 수 없음 · ${C.NOSHOP}번 가게가 모두 거절 · 72시간 동안 공격하지 않으면 풀려요.</p>
        <p class="sub"><b style="color:${h ? '#FFB36B' : '#7CF0A0'}">지금 미움 ${h}</b> · ${hateTxt(h)}</p>
        <div class="rg-tabs" style="gap:10px;margin-top:12px"><button type="button" class="rg-mini warn" style="min-width:120px;padding:10px 16px;font-size:15px" data-carthit>공격</button><button type="button" class="rg-mini ghost" style="min-width:120px;padding:10px 16px;font-size:15px" data-x>취소</button></div>`;
    }
    /* ---------- 창: 주민과 식량 (이장 댁) ---------- */
    function popHtml(V) {
      const st = MK.state(V), s = st && st.s; if (!s || !s.pop) return ''; const m = FO.moodOf(s), M = FO.MOOD[m], d = Math.floor(FO.days(s)), now = Date.now(), cr = FO.crop(V, s, FO.dayNo(now), st.h || 0), sum = cr[0] + cr[1] + cr[2], e = FO.eat(s), o = owner(V), k = FO.cal(now), p = Math.round((s.pop / FO.BASE[V.id] - 1) * 100);
      let h = `<h4>주민과 식량 <small style="color:#9AE6FF">${k.y}년 ${k.m}월 ${k.d}일 · ${FO.SEASON[k.s]}</small></h4><ul class="rg-list">` + row(`<b style="flex:none;width:76px;text-align:center;font-size:19px;color:#FFD23F">${F(s.pop)}명</b>`, `주민 수 <small style="color:${p < 0 ? '#FFB36B' : '#7CF0A0'};white-space:nowrap">처음 자리 잡은 때보다 ${p < 0 ? '−' : '+'}${Math.abs(p)}%</small>`, FO.jobs(V, s).map(([n, x]) => `${n} ${F(x)}`).join(' · '))
        + row(`<b style="flex:none;width:76px;text-align:center;font-size:19px;color:${M[2]}">${d}일치</b>`, `남은 곡식 <small style="color:${M[2]};white-space:nowrap">${M[0]}</small>`, `${M[1]} · 하루에 ${F(e)}섬을 먹고 ${F(sum)}섬이 나요`)
        + row(`<b style="flex:none;width:76px;text-align:center;font-size:15px;color:#9AE6FF">오늘 난 것</b>`, ['농사', '고기잡이', '사냥'].map((n, i) => `${n} ${Math.round(cr[i] / Math.max(0.01, sum) * 100)}%`).join(' · '), '농사는 가을, 고기잡이는 여름, 사냥은 겨울에 많이 나요') + '</ul>';
      h += `<p class="sub">곡식이 바닥나면 주민이 이웃 마을로 이사해요. 이장은 세금으로 곡식을 사 오고, 그래도 굶으면 ${FO.NAT[FO.natOf(V)][2]}이 나라 곡식을 보내요.</p>`.replace('황제이', '황제가');
      if (o >= 0) { const n = (W.hate || {})[o] || 0; h += `<ul class="rg-list">${row(dot(o), `${jo(GL[o].name, '이', '가')} 관리하는 마을`, `${GL[o].desc}${n ? ` · <b style="color:#FFB36B">미움 ${n}: ${hateTxt(n)}</b>` : ''}`)}</ul>`; }
      const hh = st.h || 0, H = hotOf(hh); return h + (st.h != null ? `<p class="sub">마을 둘레 길의 요괴 기세 <b style="color:${H[2]}">${Math.round(hh)} · ${H[1]}</b></p>` : '') + '<div class="rg-tabs"><button type="button" class="rg-mini" data-world="n">나라 살림 보기</button><button type="button" class="rg-mini" data-world="g">상단 열 곳 보기</button><button type="button" class="rg-mini" data-world="r">위험한 길 보기</button></div>';
    }
    /* ---------- 창: 세상 소식 (상단 · 나라 · 길) ---------- */
    const GN = { b: q => `도적과 요괴를 만나 ${nm(q[2])} ${F(q[3])}개를 잃었어요`, r: q => `누군가 마차를 습격해 ${nm(q[2])} ${F(q[3])}개를 빼앗았어요`, l: () => '큰 장사에서 손해를 보았어요', w: () => '큰 장사로 이득을 보았어요', u: q => `마차를 ${q[2]}대로 늘렸어요`, d: q => `마차를 ${q[2]}대로 줄였어요`, U: q => `규모가 ${q[2]}단계로 커졌어요`, D: q => `규모가 ${q[2]}단계로 작아졌어요`, x: q => `배상금 ${F(q[2])} G를 받고 화를 풀었어요` };
    const NN = { k: q => `${vName(q[2])}의 굶는 백성에게 ${vName(q[4])}의 곡식 ${F(q[3])}섬을 보냈어요`, a: q => `${jo(vName(q[2]), '과', '와')} ${vName(q[3])} 사이 길에 토벌대를 보냈어요`, w: q => `${vName(q[2])}의 ${(VL.FAC.find(f => f[0] === q[3]) || [0, '시설'])[1]} 공사를 도와 ${q[4]}단계가 되었어요` };
    const FN = { y: q => [`요괴 무리가 마을을 덮쳐 ${facN(q[2])}에 피해를 입었어요`, `${facN(q[2])} ${q[3]}단계`], h: q => [`이장이 ${ro(vName(q[2]))} 가는 길의 요괴를 토벌했어요`, `토벌 비용 ${F(q[3])} G`], c: q => [`${GL[q[4]].name} 마차가 ${nm(q[2])} ${F(q[3])}개를 싣고 왔어요`, ''], q: q => [`곡식이 모자라 ${vName(q[3])}에서 ${F(q[2])}섬을 사 왔어요`, ''], H: () => ['곡식이 바닥나 이웃 마을로 이사하는 사람이 있어요', ''], k: q => [`나라에서 곡식 ${F(q[2])}섬을 보내 주었어요`, `${vName(q[3])}의 곡식`], A: q => [`${vName(q[2])} 쪽 길에 나라의 토벌대가 왔어요`, ''], K: q => [`나라의 도움으로 ${jo(facN(q[2]), '을', '를')} ${q[3]}단계로 올렸어요`, ''] }, facN = f => (VL.FAC.find(x => x[0] === f) || [0, '시설'])[1];
    const news = L => (L.length ? L.map(([t, a]) => `<li class="rg-row"><span class="grow"><span class="nm">${a}</span><span class="ds">${ago(t)}</span></span></li>`).join('') : '<li class="rg-row">아직 소식이 없어요</li>');
    function ask() { if (Date.now() - W.at > 60e3 && !busy) { busy = true; load(true).then(() => { busy = false; X.redraw(['world', 'castle', 'chief']); }); } }
    function nationHtml(who) {
      ask(); if (!W.n) return ok ? '<p class="sub">나라 장부를 펴고 있어요…</p>' : ''; const N = W.n, tot = N.reduce((a, x) => a + x.pop, 0), top = Math.max(...N.map(x => x.score)), low = Math.min(...N.map(x => x.score)), L = who >= 0 ? [who, ...[0, 1, 2].filter(i => i !== who)] : [0, 1, 2];
      return L.map(i => { const x = N[i], [, name, king] = FO.NAT[i], m = FO.moodOf({ hun: 0, food: x.days, pop: 100 }); return `<div class="rg-region"><b>${name} <small style="color:#9AE6FF">${name}의 ${king}</small></b><ul class="rg-list">`
        + row(`<b style="flex:none;width:84px;text-align:center;font-size:18px;color:#FFD23F">${F(x.pop)}명</b>`, `나라 백성 <small style="color:#9AE6FF;white-space:nowrap">세 나라의 ${Math.round(x.pop / tot * 100)}%</small>`, `마을 ${x.v}곳 · 굶는 마을 <b style="color:${x.hun ? '#FF9A8A' : '#7CF0A0'}">${x.hun}곳</b> · 곡식 평균 ${Math.round(x.days)}일치 (${FO.MOOD[m][0]})`)
        + row(`<b style="flex:none;width:84px;text-align:center;font-size:18px;color:#FFD23F">${F(x.gold)} G</b>`, '나라 금고', `마을 세금의 20%로 채워요 · 구휼 ${F(x.aid)}번 · 토벌대 ${F(x.army)}번 · 공사 ${F(x.work || 0)}번`)
        + row(`<b style="flex:none;width:84px;text-align:center;font-size:18px;color:${hotOf(x.hot)[2]}">${Math.round(x.hot)}</b>`, `길의 요괴 기세 <small style="color:${hotOf(x.hot)[2]}">${hotOf(x.hot)[1]}</small>`, `마을 시설 평균 ${(+x.lv).toFixed(1)}단계<br>나라의 힘 ${Math.round(x.score)}${bar(x.score, top * 1.1, '#7CF0A0')}`) + `</ul>${who === i || who < 0 ? `<ul class="rg-list">${news((x.news || []).filter(q => NN[q[1]]).slice(0, who >= 0 ? 5 : 3).map(q => [q[0], NN[q[1]](q)]))}</ul>` : ''}</div>`; }).join('')
        + `<p class="sub">가장 센 나라와 약한 나라의 힘 차이는 ${Math.round((top / low - 1) * 100)}%예요. 차이가 10%를 넘으면 약한 나라는 토벌과 구휼 비용이 싸지고 센 나라는 비싸져요. 세 나라는 서로 땅을 빼앗지 않아요.</p>`;
    }
    function guildHtml() {
      ask(); if (!W.g) return ok ? '<p class="sub">상단 소식을 모으고 있어요…</p>' : ''; const O = W.g.map((g, i) => i).sort((a, b) => W.g[b].cap - W.g[a].cap), N = W.g.flatMap((g, i) => (g.news || []).filter(q => GN[q[1]]).map(q => [q[0], `<b style="color:${GL[i].color}">${GL[i].name}</b> ${GN[q[1]](q)}`])).sort((a, b) => b[0] - a[0]).slice(0, 8);
      return `<p class="sub">상단은 넉넉한 마을에서 물건을 사서 모자란 마을에 팔아요. 많이 거래한 마을을 관리하고, 서로 마을을 빼앗으며 커 나가요. 지금 달리는 마차는 ${W.car.length}대예요.</p><ul class="rg-list">` + O.map((i, r) => { const g = W.g[i], h = (W.hate || {})[i] || 0, fee = C.FINE * h; return row(dot(i), `${r + 1}위 ${GL[i].name} <small style="color:#9AE6FF;white-space:nowrap">규모 ${g.lv}단계</small>`, `본거지 ${GL[i].homeName} · 자금 ${F(g.cap)} G · 마차 ${g.cars}대 · 마을 ${g.own.length}곳<br>${GL[i].desc}${h ? `<br><b style="color:#FFB36B">미움 ${h}: ${hateTxt(h)}</b>` : ''}`, h ? `<button type="button" class="rg-mini" data-gfine="${i}" ${S().gold >= fee && !busy ? '' : 'disabled'}>배상금<br>${F(fee)} G</button>` : ''); }).join('') + `</ul><h4>상단 소식</h4><ul class="rg-list">${news(N)}</ul>`;
    }
    function roadHtml() {
      ask(); if (!W.hot) return ok ? '<p class="sub">길 소식을 모으고 있어요…</p>' : ''; const vis = new Set(S().visited || []), L = GU.ROAD.filter(r => vis.has(r.a) || vis.has(r.b)).sort((a, b) => W.hot[b.i] - W.hot[a.i]).slice(0, 12);
      return `<p class="sub">요괴 기세는 가만히 두면 올라요. 60이 넘으면 보부상과 마차가 자주 털리고, 90이 넘으면 요괴 무리가 마을을 덮쳐 시설이 무너져요. <b>그 길에서 사냥하면 기세가 내려가고</b>, 70이 넘는 길에는 요괴 두목이 나타나요.</p><p class="sub">${HOT.map((h, i) => `<b style="color:${h[2]}">${['0~29', '30~59', '60~84', '85~100'][i]} ${h[1]}</b>`).join(' · ')}</p><h4>가 본 곳 둘레의 위험한 길</h4><ul class="rg-list">` + L.map(r => { const h = W.hot[r.i], H = hotOf(h); return row(`<b style="flex:none;width:44px;text-align:center;font-size:20px;color:${H[2]}">${h}</b>`, `${vName(r.a)} ~ ${vName(r.b)} <small style="color:${H[2]}">${H[1]}</small>`, `${r.S.filter(s => vis.has(s)).map(s => VL.BY[s].name).slice(0, 4).join(', ') || '아직 가 보지 않은 길'}${bar(h, 100, H[2])}`); }).join('') + '</ul>';
    }
    function worldHtml(a) { if (a && a.v) { view = a.v; a.v = ''; } view = view || 'n'; const T = [['n', '나라 살림'], ['g', '상단'], ['r', '위험한 길']], k = FO.cal(Date.now()); return X.head('세상 소식', `${k.y}년 ${k.m}월 ${k.d}일 ${FO.SEASON[k.s]} · 실제 6시간이 하루예요`) + `<div class="rg-tabs">${T.map(([i, n]) => `<button type="button" data-wtab="${i}" aria-pressed="${view === i}">${n}</button>`).join('')}</div>` + (view === 'g' ? guildHtml() : view === 'r' ? roadHtml() : nationHtml(G.map ? FO.natOf(G.map.M) : 0)); }
    // 성: 수도에서는 왕, 다른 성에서는 장군이 나라 사정을 알려 줌
    function castleHtml(M) { const i = FO.natOf(M), cap = FO.CAPITAL[M.name], who = cap ? `${FO.NAT[i][1]}의 ${FO.NAT[i][2]}` : '성을 지키는 장군', h = nationHtml(i); return h ? `<h4>${jo(who, '이', '가')} 들려주는 나라 사정</h4>` + h : ''; }
    function click(d) {
      if ('carthit' in d) { X.close(); attack(); return true; }
      if (d.world) { X.open('world', { v: d.world }); return true; }
      if (d.wtab) { view = d.wtab; X.redraw(['world']); return true; }
      if (d.gfine) { const g = +d.gfine, n = (W.hate || {})[g] || 0, fee = C.FINE * n; if (busy || !n || S().gold < fee) return true; busy = true; call('rpg_guild_fine', { p_g: g }, () => loc.fine(g)).then(r => { const x = (r && r.g) || 0; S().gold = Math.max(0, S().gold - x); delete W.hate[g]; X.dirty(); X.say(`${GL[g].name}에 배상금 ${F(x)} G를 냈어요`, 3); }).catch(e => X.say((e && e.message) || '배상금을 내지 못했어요', 3)).then(() => { busy = false; X.redraw(['world']); }); return true; }
      return false;
    }
    const why = V => { const n = hateAt(V), o = owner(V); return n ? `<p class="sub"><b style="color:#FFB36B">${GL[o].name}의 미움 ${n}</b> · ${hateTxt(n)} · 이장 댁 「마을 살림」의 상단 목록에서 배상금을 내면 풀려요</p>` : ''; };
    return { enter, tick, kill, drawMon, attack, meet, lord, hunted, flush, cartHtml, popHtml, worldHtml, castleHtml, click, mul, why, FN, noMat: V => hateAt(V) >= C.NOMAT, noShop: V => hateAt(V) >= C.NOSHOP, guildOf: V => (GL[owner(V)] || {}).name };
  }
  window.GoRPGGuildUI = { engine, load, W: () => W, hotAt, hotOf, HOT, cartAt };
})();
