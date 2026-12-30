/* =========================================================
 * skillcom RPG — 스스로 살아가는 세상: 세상 소식 한 장 · 마을 게시판과 전령 · 명예 비석 · 구휼 (선생님 2026-12-28)
 *  「어제 세상 소식 한 장, 마을 게시판, 전령, 명예 비석」 「굶는 마을을 구휼 부탁으로」 「하루 한 번 스스로 점검」
 *  life.js 다음, guildui.js 앞에서 부를 것 · guildui.js 의 engine 이 여기 engine 을 불러 씀
 *
 *  신문  : 새벽 4시 5분에 서버가 지난 하루를 한 장으로 적음(rpg_paper_make). 하루에 한 번 마을에 들어올 때 저절로 펼쳐짐
 *  비석  : 침공 막기(40마리 이상, 앞선 다섯 명) · 토벌령 공로 · 구휼을 한 모험가의 별명을 새김
 *  구휼  : 곡식이 12일치보다 적은 마을에 먹을 채집물을 나눔. 게임 하루에 DAY 번. 처음 한 번은 그 나라의 공로
 *  서버 함수: rpg_paper_get · rpg_relief · rpg_health_get(관리자) = gogo-work 작업도구/rpg_news_v8_run.sql
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, VL = window.GoRPGVillage, FO = window.GoRPGFolk, GU = window.GoRPGGuild, H = 3600e3;
  const CFG = { FOOD: ['mugwort', 'mush', 'lotus', 'bamboo', 'seaweed', 'conch', 'honey'], MAX: 30, MIN: 5, DAY: 3, K: 6, LOW: 12, EASE: 1.5, PAY: 0.5, KEY: 'gogogogo.rpg.paper' };
  const Hub = () => window.GameHub, live = () => { const h = Hub(); return !!(h && h.mode === 'online' && h._sb && h.user); }, today = () => FO.dayNo(Date.now());
  let P = { at: 0 }, HL = { at: 0 }, ok = true, wait = null;   // P = { p 신문들, h 최근에 새긴 일, t 이름난 모험가, g 오늘 나눈 번 }
  async function call(fn, arg, back) {
    if (!live()) return back(); if (!ok) return null; const { data, error } = await Hub()._sb.rpc(fn, arg);
    if (error) { if (/schema cache|does not exist/i.test(error.message || '')) { ok = false; return null; } throw new Error(error.message || '세상 소식을 받지 못했어요'); } return data;
  }
  /* ---------- 이 기기의 세상 (체험 모드) ---------- */
  const loc = {
    make(E, vil) {
      const p = FO.power(E, vil), f = Date.now() - 24 * H, dm = E.dm;
      return { id: Math.floor(Date.now() / (24 * H)), at: Date.now(), inv: ((dm && dm.inv) || []).filter(x => x.ok != null && x.till > f).slice(0, 3).map(x => ({ v: x.v, n: x.n, ok: x.ok, al: (x.al || []).length, hn: x.hn || 0, top: x.hn ? '나' : '', topn: x.hunt || 0 })),
        ord: [0, 1, 2, 3].map(n => (E.o || []).find(o => o.n === n && o.at > f)).filter(Boolean).map(o => [o.n, o.k, o.a, o.b, o.x, o.hn || 0]), nat: p.map(a => [a.score, a.pop, a.hun, a.v]), was: null,
        g: E.g.map((g, i) => [i, g.cap]).sort((a, b) => b[1] - a[1]).slice(0, 3), hun: KR.VIL.map(v => v.id).filter(v => vil(v).hun >= 1).slice(0, 5), hot: GU.ROAD.map(r => [r.a, r.b, Math.round(E.hot[r.i])]).sort((a, b) => b[2] - a[2]).slice(0, 2), dm: dm ? [Math.round(dm.pw), dm.ally.some(x => x > today()) ? 1 : 0] : null, hero: (E.hero || []).filter(h => h[0] > f).slice(0, 6).map(h => h.slice(1)) };
    },
    get() { const { E, vil } = VL.local(); if (!E.n || !E.g) return null; const L = E.hero || [], c = k => L.filter(h => h[2] === k).length; return { p: [loc.make(E, vil)], h: L.slice(0, 12), t: L.length ? [['나', c('I'), c('H'), c('A'), c('B'), c('M')]] : [], g: E.give && E.give[0] === today() ? E.give[1] : 0 }; },
    give(v, k, n) {
      const { E, vil, save } = VL.local(), s = vil(v), g = E.give && E.give[0] === today() ? E.give[1] : 0; if (g >= CFG.DAY) return { no: 'day' }; if (s.hun < 1 && FO.days(s) >= CFG.LOW) return { no: 'full' };
      const nat = FO.natOf(VL.BY[v]); s.food += n * VL.PRICE[k] / CFG.K; s.hun = Math.max(0, s.hun - CFG.EASE); { const o = window.GoRPGMood.of(E, v); o.m = Math.min(100, o.m + 5); } E.give = [today(), g + 1]; s.news.unshift([Date.now(), 'e', k, n]); (E.hero = E.hero || []).unshift([Date.now(), '나', 'A', v, nat, n]); E.hero.length = Math.min(40, E.hero.length);
      let mer = null; if (!g) { E.merit = E.merit || {}; mer = E.merit[nat] = (E.merit[nat] || 0) + 1; } save(); return { food: Math.round(s.food), hun: s.hun, c: g + 1, g: Math.round(n * VL.PRICE[k] * CFG.PAY), merit: mer, nat };
    }
  };
  function load(force) { if (!force && Date.now() - P.at < 180e3) return Promise.resolve(P); return (wait = wait || call('rpg_paper_get', {}, () => loc.get()).then(r => { P = Object.assign({}, r || {}, { at: Date.now() }); wait = null; return P; }, e => { P.at = Date.now(); wait = null; return P; })); }

  /* ---------- 화면 ---------- */
  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { row, nm, vName, jo, F, dot, orderName, W }
    const { G } = X, S = () => X.S(), { row, nm, vName, jo, F } = U, GL = GU.LIST, NK = i => (FO.NAT[i] || FO.NAT[0]), esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'); let busy = false;
    const big = (t, c) => `<b style="flex:none;width:58px;text-align:center;font-size:15px;color:${c}">${t}</b>`, king = i => jo(`${NK(i)[1]}의 ${NK(i)[2]}`, '이', '가');
    const deed = (k, v, n) => (k === 'I' ? `요괴 ${F(n)}마리를 물리쳐 ${vName(v)}의 침공을 막음` : k === 'H' ? `토벌령을 받들어 ${vName(v)} 길의 요괴 ${F(n)}마리를 물리침` : k === 'B' ? `${vName(v)} 둘레의 도적 ${F(n)}명을 물리침` : k === 'M' ? `역병이 도는 ${vName(v)}에 약초 ${F(n)}개를 나눔` : `굶주린 ${vName(v)}에 먹을 것 ${F(n)}개를 나눔`), DC = { I: ['승전', '#FF9F45'], H: ['토벌', '#FFD23F'], A: ['구휼', '#7CF0A0'], B: ['소탕', '#FF9A8A'], M: ['의술', '#8FE3FF'] };
    // 신문 한 장을 줄로: [머리, 색, 제목, 설명]
    function lines(d) {
      const o = [];
      (d.inv || []).forEach(x => o.push([x.ok ? '승전' : '침공', x.ok ? '#7CF0A0' : '#FF6B6B', x.ok ? `${vName(x.v)}에서 요괴왕의 군세를 막아 냈어요` : `요괴왕의 군세가 ${jo(vName(x.v), '을', '를')} 짓밟았어요`, `${x.al ? `이웃 나라 ${x.al}곳이 원군을 보냈어요 · ` : ''}${x.hn ? `모험가 ${x.hn}명이 함께 싸웠고 ${esc(x.top || '이름 없는 모험가')} 님이 ${F(x.topn)}마리로 으뜸이에요` : '함께 싸운 모험가는 없었어요'}`]));
      if (d.dm) o.push(['요괴왕', '#C78BFF', d.dm[0] >= 80 ? '요괴왕의 힘이 하늘을 찌를 듯해요' : d.dm[0] >= 45 ? '요괴왕이 힘을 모으고 있어요' : '요괴왕이 숨을 고르고 있어요', `요괴왕의 힘 ${d.dm[0]}${d.dm[1] ? ' · 나라들이 손을 잡고 맞서고 있어요' : ''}`]);
      (d.ord || []).forEach(([n, k, a, b, x, hn]) => { const t = U.orderName(k); if (t) o.push(['어명', '#FFD23F', `${king(n)} 「${t}」 명을 내렸어요`, `${VL.BY[a] ? vName(a) : ''}${k === 'H' && VL.BY[b] ? ` ~ ${vName(b)}` : ''}${k === 'H' ? (hn ? ` · 모험가 ${hn}명이 따랐어요` : ' · 아직 따른 모험가가 없어요') : ''}`]); });
      if (d.nat) { const w = d.was, h = d.nat.reduce((a, x) => a + x[2], 0), v = d.nat.reduce((a, x) => a + x[3], 0); o.push(['백성', '#9AE6FF', d.nat.map((x, i) => `${NK(i)[1]} ${F(x[1])}명`).join(' · '), w && w.length === d.nat.length ? d.nat.map((x, i) => { const g = Math.round(x[1] - w[i][1]); return `${NK(i)[1]} ${g > 0 ? '+' : ''}${F(g)}`; }).join(' · ') + ' (하루 사이)' : '네 나라의 백성 수예요']);
        o.push(['곡식', h ? '#FFB36B' : '#7CF0A0', h ? `마을 ${v}곳 가운데 ${h}곳이 굶주리고 있어요` : '굶는 마을이 한 곳도 없어요', h ? `${(d.hun || []).map(vName).join(', ')} · 이장 댁 「마을 살림」에서 먹을 것을 나눌 수 있어요` : '올해 살림이 넉넉해요']); }
      if (d.g && d.g[0]) o.push(['상단', '#FFB0D8', `${jo((GL[d.g[0][0]] || {}).name || '상단', '이', '가')} 으뜸 상단이에요`, d.g.map(([i, c], r) => `${r + 1}위 ${(GL[i] || {}).name} ${F(c)} G`).join(' · ')]);
      if (d.hot && d.hot[0] && d.hot[0][2] >= 55) o.push(['조심', '#FF6B6B', `${jo(vName(d.hot[0][0]), '과', '와')} ${vName(d.hot[0][1])} 사이 길이 가장 위험해요`, `요괴 기세 ${d.hot[0][2]} · 이 길에서 사냥하면 기세가 내려가요`]);
      return o;
    }
    const heroRow = ([at, who, k, v, n0, n]) => row(big(DC[k][0], DC[k][1]), `${esc(who)} <small style="color:#9AE6FF;white-space:nowrap">${U.ago(at)}</small>`, deed(k, v, n));
    function paperHtml() {
      if (!P.at) { load().then(() => X.redraw(['world'])); return '<p class="sub">새벽에 찍은 소식지를 펴고 있어요…</p>'; } const d = (P.p || [])[0]; if (!d) return '<p class="sub">첫 소식지는 내일 새벽 4시에 나와요.</p>';
      const t = new Date(d.at), He = d.hero || []; return `<p class="sub"><b style="color:#FFD23F">${t.getMonth() + 1}월 ${t.getDate()}일 소식지</b> · 지난 하루 동안 세상에서 일어난 일이에요. 새벽마다 새로 나와요.</p>${He.length ? `<h4>세상을 도운 모험가</h4><ul class="rg-list">${He.slice(0, 4).map(([w, k, v, n0, n]) => row(big(DC[k][0], DC[k][1]), `${esc(w)} 님`, deed(k, v, n))).join('')}</ul>` : ''}<h4>어제 있었던 일</h4><ul class="rg-list">${lines(d).map(([a, c, b, e]) => row(big(a, c), b, e)).join('')}</ul>`;
    }
    function heroHtml() {
      if (!P.at) { load().then(() => X.redraw(['world'])); return '<p class="sub">비석의 글씨를 읽고 있어요…</p>'; } const T = P.t || [], L = P.h || [];
      return `<p class="sub">요괴왕의 침공을 막거나, 토벌령을 받들거나, 굶는 마을을 도운 모험가의 이름을 돌에 새겨요.</p><h4>이름난 모험가</h4><ul class="rg-list">${T.length ? T.map(([w, i, h, a, b, m], r) => row(`<b style="flex:none;width:44px;text-align:center;font-size:20px;color:#FFD23F">${r + 1}</b>`, `${esc(w)} 님`, [i ? `승전 ${i}번` : '', h ? `토벌 ${h}번` : '', a ? `구휼 ${a}번` : '', b ? `소탕 ${b}번` : '', m ? `의술 ${m}번` : ''].filter(Boolean).join(' · '))).join('') : '<li class="rg-row">아직 새겨진 이름이 없어요. 첫 이름의 주인공이 되어 보세요!</li>'}</ul>${L.length ? `<h4>최근에 새긴 일</h4><ul class="rg-list">${L.map(heroRow).join('')}</ul>` : ''}`;
    }
    /* ---------- 마을의 게시판 · 전령 · 비석 ---------- */
    function defs(V) {
      if (V.small) return []; load(); const i = FO.natOf(V), cap = FO.CAPITAL[V.name], d = (P.p || [])[0], L = d ? lines(d).filter(x => x[0] !== '백성').slice(0, 4).map(x => `${x[2]}!`) : [], out = [{ name: '마을 게시판', img: 'dr_sign', h: 72, color: '#FFD23F', key: 'board', still: true }];
      if (V.big) out.push({ name: '소식을 외치는 전령', img: ['jo_horse', 'npc_jp1', 'npc_cn1', 'npc_ju1'][i], h: i ? 66 : 92, color: '#9AE6FF', lines: L.length ? L : ['새 소식이오! 새벽마다 새 소식지가 나온다오!'], nearSay: L[0] || '새 소식이오!' });
      if (cap) out.push({ name: '명예 비석', img: 'gw_stele', h: 128, color: '#9CFFD8', key: 'stele', still: true }); return out;
    }
    // 하루에 한 번 저절로 펼침 (갓 시작한 사람과 싸움 중에는 하지 않음)
    function enter(M) {
      if (M.kind !== 'village' || S().lv < 5) return; const map = G.map; load().then(() => { const d = (P.p || [])[0]; if (!d || !live()) return; let seen = ''; try { seen = localStorage.getItem(CFG.KEY) || ''; } catch (e) { /* noop */ } if (seen === String(d.id) || Date.now() - d.at > 36 * H) return;
        setTimeout(() => { if (G.map !== map || G.dead || G.duel || X.pane()) return; try { localStorage.setItem(CFG.KEY, String(d.id)); } catch (e) { /* noop */ } X.open('world', { v: 'd' }); }, 2500); });
    }
    /* ---------- 구휼 (이장 댁) ---------- */
    const cnt = k => X.count('m_' + k);
    function reliefHtml(V, s) {
      if (!ok || s.food == null || !(s.hun >= 1 || FO.days(s) < CFG.LOW)) return ''; load(); const L = CFG.FOOD.filter(k => cnt(k) >= CFG.MIN), used = P.g || 0, end = used >= CFG.DAY;
      return `<h4 style="color:#FFB36B">먹을 것 나누기</h4><p class="sub">이 마을은 ${s.hun >= 1 ? '굶주리고 있어요' : '곡식이 얼마 남지 않았어요'}. 먹을 채집물을 나누면 백성이 기운을 차리고, 이름이 명예 비석에 새겨져요. 게임 하루에 ${CFG.DAY}번까지예요(오늘 ${used}번). 첫 번째는 나라의 공로가 돼요.</p><ul class="rg-list">${L.length ? L.map(k => { const n = Math.min(CFG.MAX, cnt(k)); return row(X.icon('m_' + k), `${nm(k)} ${n}개`, `백성이 ${Math.max(1, Math.round(n * VL.PRICE[k] / CFG.K / FO.eat(s)))}일 동안 먹어요 · 고마움의 표시 ${F(n * VL.PRICE[k] * CFG.PAY)} G`, `<button type="button" class="rg-mini" data-relief="${k}" ${end || busy ? 'disabled' : ''}>나누기</button>`); }).join('') : `<li class="rg-row"><span class="grow"><span class="nm">나눌 수 있는 것이 없어요</span><span class="ds">${CFG.FOOD.map(nm).join(', ')} 가운데 하나를 ${CFG.MIN}개 넘게 가져오면 나눌 수 있어요</span></span></li>`}</ul>`;
    }
    const NO = { day: '오늘은 이미 세 번 나누었어요. 게임 하루가 지나면 또 나눌 수 있어요', full: '이 마을은 이제 먹을 것이 넉넉해요', item: '나눌 수 없는 물건이에요' };
    async function give(k) {
      const V = G.map.M, n = Math.min(CFG.MAX, cnt(k)); if (busy || n < CFG.MIN) return; busy = true; let r = null;
      try { r = await call('rpg_relief', { p_v: V.id, p_k: k, p_n: n }, () => loc.give(V.id, k, n)); } catch (e) { X.say((e && e.message) || '먹을 것을 나누지 못했어요', 3); }
      busy = false; if (!r) { X.redraw(['chief']); return; } if (r.no) { X.say(NO[r.no] || NO.item, 3.5); if (r.no === 'day') P.g = CFG.DAY; X.redraw(['chief']); return; }
      X.take('m_' + k, n); S().gold += r.g; P.g = r.c; P.at = 1; const st = window.GoRPGMarket.state(V); if (st) { st.s.food = r.food; st.s.hun = r.hun; } const w = U.W(); if (r.merit) (w.merit = w.merit || {})[r.nat] = r.merit; X.dirty(); X.Fx.levelUp(G.px, G.py);
      G.title = { t: 0, text: `${V.name}의 백성을 도왔어요`, sub: r.merit ? `${NK(r.nat)[1]}에 세운 공로 ${r.merit}번 · 이름이 명예 비석에 새겨졌어요` : '이름이 명예 비석에 새겨졌어요' }; X.say(`${nm(k)} ${n}개를 나누고 고마움의 표시로 ${F(r.g)} G를 받았어요`, 4); X.redraw(['chief']);
    }
    /* ---------- 관리자: 세상 점검 ---------- */
    const admin = () => { const h = Hub(); return !!(live() && h.isAdmin && h.isAdmin()); };
    function healthHtml() {
      if (Date.now() - HL.at > 60e3) { HL.at = Date.now(); call('rpg_health_get', {}, () => null).then(r => { HL = Object.assign({ at: Date.now() }, r || {}); X.redraw(['world']); }).catch(() => {}); } const L = HL.h || [], A = HL.s || []; if (!L.length) return '<p class="sub">점검 기록을 모으고 있어요…</p>'; const m = L[0].m, day = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}시`; };
      return `<p class="sub">관리자에게만 보여요. 새벽 4시 5분마다 세상을 보관하고 스스로 점검해요.</p><h4>마지막 점검 <small style="color:${L[0].ok ? '#7CF0A0' : '#FF6B6B'}">${L[0].ok ? '문제 없음' : '살펴볼 것이 있어요'}</small></h4><ul class="rg-list">${L[0].bad.map(b => row(big('주의', '#FF6B6B'), esc(b), day(L[0].at))).join('')}${row(big('나라', '#FFD23F'), m.score.map((x, i) => `${NK(i)[1]} ${x}`).join(' · '), `주민은 보통 때의 ${m.pop}% · 굶는 마을 ${m.hun}/${m.v}곳 · 요괴 기세 평균 ${m.hot}`)}${row(big('돈', '#9AF0B0'), `마을 금고 평균 ${F(m.gold)} G`, `상단 자금 ${F(m.cap[0])} ~ ${F(m.cap[1])} G · 재고가 크게 치우친 물건 ${m.odd}가지 · 서버 저장 공간 ${Math.round(m.db / 1048576)}MB`)}</ul>
        <h4>지난 점검</h4><ul class="rg-list">${L.slice(1, 8).map(x => row(big(x.ok ? '좋음' : '주의', x.ok ? '#7CF0A0' : '#FF6B6B'), day(x.at), x.ok ? `굶는 마을 ${x.m.hun}곳 · 나라 ${x.m.score.join(' / ')}` : x.bad.map(esc).join(' · '))).join('') || '<li class="rg-row">아직 없어요</li>'}</ul><h4>보관한 세상 ${A.length}개</h4><p class="sub">${A.map(x => `${x.id}번 ${day(x.at)}`).join(' · ')}<br>되돌리려면 Claude에게 번호를 말씀해 주세요.</p>`;
    }
    const FN = { e: q => [`어느 모험가가 ${nm(q[2])} ${F(q[3])}개를 나누어 주었어요`, '굶주린 백성이 기운을 차렸어요'] };
    function click(d) { if (d.relief) { give(d.relief); return true; } return false; }
    return { html: paperHtml, heroHtml, healthHtml, admin, defs, enter, reliefHtml, click, FN };
  }
  window.GoRPGPaper = { CFG, engine, load, loc, P: () => P };
})();
