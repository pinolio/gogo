/* =========================================================
 * skillcom RPG — 마을에 베풀기: 공사 돕기 · 공사 청하기 · 기부 · 마을 잔치 열기 (선생님 2027-01-01 「왕의 명령 더하기, 골드 쓰는 곳」)
 *  king.js 다음, guildui.js 앞에서 부를 것 · guildui.js 의 engine 이 여기 engine 을 불러 씀 (dd)
 *
 *  골드는 '꼭 내야 하는 돈'이 아니라 '내고 싶은 돈': 세기에는 영향이 없고, 마을이 자라고 이름이 남음
 *  공사 돕기   : 왕명 공사(T·R·B)에 채집물 MATN개 또는 품삯 PAY. 한 번에 CUT시간 빨라짐, 게임 하루 HELP번. 그날 첫 도움은 공로 +1
 *  공사 청하기 : 모험가가 비용을 대고 왕이 명을 내림 (명령의 x = 'p', top = 청한 사람). 왕이 하는 공사 세 곳 셈에는 들지 않음
 *  마을 잔치   : 명령 종류 'f' (왕의 나라 잔치는 'F'). HOSTH시간 동안 그 마을에 온 누구나 잔칫상을 받음
 *  서버 함수: rpg_deed_get · rpg_work_help · rpg_gift · rpg_build · rpg_host = gogo-work 작업도구/rpg_deed_v20_run.sql (숫자를 바꾸면 두 곳 다)
 *  서버에 함수가 아직 없으면 이 칸만 조용히 숨김
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, FO = window.GoRPGFolk, KG = window.GoRPGKing, BY = VL.BY, H = 3600e3;
  const CFG = { HELP: 3, CUT: 2, MATS: ['stone', 'wood', 'iron'], MATN: 30, PAY: 10000, GIFTN: 3, GIFT: [[10000, 150, 2, 2], [100000, 500, 5, 5], [1000000, 1500, 10, 10]], FULL: 120, BUILD: [200000, 500000, 1000000], BLONG: 8, BMAX: 5, HOST: 200000, HOSTH: 2, HMAX: 3, HMOOD: 3, OFF: 0.05, FH: 5, FG: [3, 8, 20], FF: 10, FB: 15 };
  const Hub = () => window.GameHub, live = () => { const h = Hub(); return !!(h && h.mode === 'online' && h._sb && h.user); }, today = () => FO.dayNo(Date.now());
  let ok = true, DD = { at: 0 }, wait = null;   // DD = { d 오늘 내가 한 일, t 많이 베푼 사람들 }
  async function call(fn, arg, back) {
    if (!live()) return back(); if (!ok) return null; const { data, error } = await Hub()._sb.rpc(fn, arg);
    if (error) { if (/schema cache|does not exist/i.test(error.message || '')) { ok = false; return null; } throw new Error(error.message || '서버가 대답하지 않아요'); } return data;
  }
  const isWork = o => !!KG.WORKS[o.k], alive = o => o.till > Date.now();
  /* ---------- 이 기기의 세상 (체험 모드) — 서버 함수와 같은 셈 ---------- */
  const loc = {
    me(E) { const d = E.deed || (E.deed = { tot: 0, wn: 0, gn: 0, bn: 0, fn: 0 }); if (d.d !== today()) Object.assign(d, { d: today(), hw: 0, g: 0, b: 0, f: 0, gm: 0, gv: [], rv: 0, rk: 0, rvd: today() }); return d; },
    get() { const { E } = VL.local(), d = loc.me(E); return { d: Object.assign({}, d), t: d.tot || d.wn ? [['나', d.tot, d.wn, d.gn, d.bn, d.fn]] : [] }; },
    merit(E, i) { E.merit = E.merit || {}; return (E.merit[i] = (E.merit[i] || 0) + 1); },
    news(s, a) { s.news.unshift([Date.now()].concat(a)); if (s.news.length > 12) s.news.length = 12; },
    order(E, o) { o.id = E.oid = (E.oid || 0) + 1; o.at = Date.now(); o.hn = 0; o.b = null; o.top = '나'; o.x = 'p'; (E.o = E.o || []).unshift(o); return o; },
    help(id, pay) {
      const { E, save } = VL.local(), d = loc.me(E), o = (E.o || []).find(q => q.id === id); if (!o || !isWork(o) || !alive(o)) return { no: 'gone' }; if (d.hw >= CFG.HELP) return { no: 'day' };
      const out = { n: o.n }; if (!d.hw) out.merit = loc.merit(E, o.n); d.hw++; d.wn++; if (pay) d.tot += CFG.PAY; E.help = E.help || {}; if (!E.help[id]) o.hn++; E.help[id] = (E.help[id] || 0) + 1; o.till = Math.max(Date.now(), o.till - CFG.CUT * H); save(); return Object.assign(out, { till: o.till, c: d.hw });
    },
    gift(v, t) {
      const { E, vil, save } = VL.local(), d = loc.me(E), s = vil(v), [g, a, f, m] = CFG.GIFT[t - 1], nat = FO.natOf(BY[v]), out = { nat }; if (d.g >= CFG.GIFTN) return { no: 'day' }; if (d.gv.includes(v)) return { no: 'same' };
      s.gold += a; s.food = Math.max(s.food, Math.min(s.food + f * s.pop / 100, CFG.FULL * s.pop / 100)); { const o = window.GoRPGMood.of(E, v); o.m = Math.min(100, o.m + m); } if (t >= 2 && !d.gm) { d.gm = 1; out.merit = loc.merit(E, nat); }
      d.g++; d.gn++; d.gv.push(v); d.tot += g; loc.news(s, ['gf', '나', t]); save(); return Object.assign(out, { c: d.g, gold: Math.round(s.gold), food: Math.round(s.food) });
    },
    build(v, k, l) {
      const { E, vil, save } = VL.local(), d = loc.me(E), s = vil(v), f = KG.WORKS[k][0], n = FO.natOf(BY[v]); if (d.b >= 1) return { no: 'day' }; if ((s[f] || 0) >= 3 || (s[f] || 0) + 1 !== l) return { no: 'lv' };
      if ((E.o || []).some(o => isWork(o) && alive(o) && o.a === v)) return { no: 'busy' }; if ((E.o || []).filter(o => isWork(o) && alive(o) && o.n === n && o.x === 'p').length >= CFG.BMAX) return { no: 'many' };
      const o = loc.order(E, { n, k, a: v, q: l, w: 0, till: Date.now() + CFG.BLONG * KG.GD }); d.b++; d.bn++; d.tot += CFG.BUILD[l - 1]; loc.news(s, ['bd', '나', k, l]); save(); return { id: o.id, till: o.till };
    },
    host(v) {
      const { E, vil, save } = VL.local(), d = loc.me(E), s = vil(v), n = FO.natOf(BY[v]), L = (E.o || []).filter(o => alive(o) && (o.k === 'f' || o.k === 'F')); if (d.f >= 1) return { no: 'day' }; if (s.hun >= 1) return { no: 'hun' }; if (L.some(o => o.a === v)) return { no: 'busy' }; if (L.filter(o => o.k === 'f' && o.n === n).length >= CFG.HMAX) return { no: 'many' };
      const o = loc.order(E, { n, k: 'f', a: v, q: 0, w: 0, till: Date.now() + CFG.HOSTH * H }); { const q = window.GoRPGMood.of(E, v); q.m = Math.min(100, q.m + CFG.HMOOD); } d.f++; d.fn++; d.tot += CFG.HOST; loc.news(s, ['hs', '나']); save(); return { id: o.id, till: o.till };
    }
  };
  function load(force) { if (!force && Date.now() - DD.at < 120e3) return Promise.resolve(DD); return (wait = wait || Promise.resolve().then(() => call('rpg_deed_get', {}, loc.get)).then(r => { DD = Object.assign({}, r || {}, { at: Date.now() }); wait = null; return DD; }, () => { DD.at = Date.now(); wait = null; return DD; })); }

  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { row, bar, nm, vName, jo, F, left, W, reload, fond }
    const { G } = X, S = () => X.S(), { row, bar, nm, vName, jo, F, left } = U, NT = i => FO.NAT[i] || FO.NAT[0], esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'); let busy = false;
    const IMG = { T: ['wk_T', 150, 'wk_Ts', 118], R: ['wk_R', 104, 'wk_Rs', 100], B: ['wk_B', 92, 'wk_Bs', 100] }, WN = k => (k === 'T' ? '봉수대' : KG.WORKS[k][1]);
    const workAt = v => (U.W().o || []).find(o => isWork(o) && o.a === v && alive(o)), feastAt = v => (U.W().o || []).find(o => (o.k === 'F' || o.k === 'f') && o.a === v && alive(o)), off = V => (V && V.kind === 'village' && feastAt(V.id) ? CFG.OFF : 0);
    const mine = () => DD.d || { hw: 0, g: 0, b: 0, f: 0, gv: [], tot: 0 }, cnt = k => X.count('m_' + k), big = (t, c, w) => `<b style="flex:none;width:${w || 64}px;text-align:center;font-size:15px;color:${c}">${t}</b>`;
    const btn = (d, t, no) => `<button type="button" class="rg-mini" style="padding:8px 12px" ${d} ${no || busy ? 'disabled' : ''}>${t}</button>`, fee = g => `${F(g)} G`;
    /* ---------- 마을에 서는 것: 다 지은 공사 · 공사장과 일꾼 · 잔치 ---------- */
    const doneDef = (k, l) => ({ name: `${WN(k)} ${l}단계`, img: IMG[k][0], h: IMG[k][1] + (l - 1) * 8, color: '#9CFFD8', still: true, lines: [`왕명으로 지은 ${KG.WORKS[k][1]}`, ...KG.WORKS[k][2].split(', ')] });
    function siteDefs(V, o) {
      const k = o.k, n = o.n, w = KG.WORKS[k][1], A = [['tf_kr26', 'tf_kr13'], ['tf_jp11', 'tf_jp13'], ['tf_cn11', 'tf_cn13'], ['npc_ju2', 'npc_ju4']][n], C = { name: `${WN(k)} 공사장`, img: IMG[k][2], h: IMG[k][3], color: '#FFD23F', key: 'work', still: true, site: 1, nearSay: `${jo(w, '을', '를')} 짓는 중 · ${left(o.till)} 남음` };
      return [C, { name: '공사 감독', img: 'npc_vil4', h: 64, color: '#FFD23F', key: 'work', site: 1, nearSay: '일손이 모자라오! 좀 도와주시겠소?' }].concat([['돌을 나르는 일꾼', ['영차, 영차!', '돌 하나도 반듯하게 놓아야 오래간다오.']], ['나무를 다듬는 일꾼', ['먹줄을 튕겨 곧게 잘라야지.', '이 비계만 걷으면 끝이 보인다네.']]].slice(0, V.small ? 1 : 2).map(([name, lines], i) => ({ name, img: A[i], h: 62, color: '#FFE0A0', site: 1, lines })));
    }
    function feastDefs(V, o) {
      const n = FO.natOf(V), who = o.k === 'f' ? `모험가 ${o.top || ''} 님이 연 마을 잔치` : '나라에서 베푼 잔치';
      return [{ name: '잔칫상', img: 'fe_table', h: 104, color: '#FFD23F', key: 'feast', still: true, nearSay: `${who}예요. 어서 드세요!` }, { name: '', img: 'n_kr_lamp', h: 74, color: '#FFD23F', still: true, lines: [''] }, { name: '잔치 풍물꾼', img: ['tf_kr19', 'tf_jp19', 'tf_cn19', 'npc_ju4'][n], h: 64, color: '#FFD23F', lines: ['얼쑤, 좋다!', '오늘 같은 날은 어깨가 절로 들썩이지!'] }, { name: '잔치 구경꾼', img: 'npc_vil1', h: 64, color: '#FFC0E8', lines: [who + '래요!', '잔칫날에는 가게 물건도 조금씩 깎아 준대요.', '밤하늘에 불꽃이 정말 고와요.'] }];
    }
    function defs(V, st) {
      const s = st && st.s, out = []; if (!s) return out; load(); Object.keys(KG.WORKS).forEach(k => { const l = s[KG.WORKS[k][0]]; if (l) out.push(doneDef(k, l)); });
      const o = workAt(V.id), f = feastAt(V.id); if (o) out.push(...siteDefs(V, o)); if (f) out.push(...feastDefs(V, f)); return out;
    }
    const api = { put: null }, stand = L => { if (api.put && G.map && G.map.M.kind === 'village') api.put(L); };
    /* ---------- 창: 공사 돕기 ---------- */
    function helpBox(o) {
      const m = mine(), end = m.hw >= CFG.HELP, w = KG.WORKS[o.k], all = CFG.BLONG * 6 * H, p = 1 - Math.max(0, o.till - Date.now()) / all;
      return `<ul class="rg-list">${row(big(`${Math.round(p * 100)}%`, '#FFD23F'), `${w[1]} ${o.q}단계 <small style="color:#7CF0A0;white-space:nowrap">${left(o.till)} 남음</small>`, `${w[2]}${o.x === 'p' ? ` · 모험가 ${esc(o.top)} 님이 청한 공사` : ''}${o.hn ? ` · 도운 모험가 ${o.hn}명` : ''}${bar(p, 1, '#FFD23F')}`)}</ul>
        <h4>일손 보태기 <small style="color:#9AE6FF">오늘 ${m.hw}/${CFG.HELP}번 · 한 번에 ${CFG.CUT}시간 빨라져요</small></h4><ul class="rg-list">${CFG.MATS.map(k => row(X.icon('m_' + k), `${nm(k)} ${CFG.MATN}개 나르기`, `가진 것 ${F(cnt(k))}개`, btn(`data-dhelp="${o.id}|${k}"`, '돕기', end || cnt(k) < CFG.MATN))).join('')}${row(big('품삯', '#FFE45C'), `일꾼들의 품삯 ${fee(CFG.PAY)} 대기`, '일꾼을 더 불러와요', btn(`data-dhelp="${o.id}|"`, '돕기', end || S().gold < CFG.PAY))}</ul>
        <p class="sub">그날 처음 도우면 ${NT(o.n)[1]}의 공로가 1 올라요. 도울 때마다 마을 친분 +${CFG.FH}.${end ? ' <b style="color:#FFB36B">오늘은 세 번 모두 도왔어요. 게임 하루(실제 6시간)가 지나면 또 도울 수 있어요.</b>' : ''}</p>`;
    }
    function workHtml(V) { const o = workAt(V.id); load(); return o ? X.head(`${V.name} 공사장`, `${NT(o.n)[1]}의 ${NT(o.n)[2]}이 내린 명으로 하는 공사예요`.replace('황제이', '황제가')) + helpBox(o) : X.head('공사장', '공사가 끝났어요') + '<p class="sub">다 지은 모습은 마을에 다시 들어오면 보여요.</p>'; }
    /* ---------- 이장 댁 「베풀기」 ---------- */
    function html(V) {
      load().then(d => { if (d !== html.seen) { html.seen = d; X.redraw(['chief']); } }); if (!ok) return '<p class="sub">지금은 준비하고 있어요.</p>'; const st = window.GoRPGMarket.state(V), s = st && st.s; if (!s || !DD.d) return '<p class="sub">마을 장부를 펴고 있어요…</p>';
      const m = mine(), g = S().gold, o = workAt(V.id), f = feastAt(V.id), same = (m.gv || []).includes(V.id), gn = m.g >= CFG.GIFTN;
      let h = `<div class="rg-sellall"><span>가진 골드 <b>${fee(g)}</b> · 지금까지 베푼 골드 <b>${fee(m.tot || 0)}</b></span></div><p class="sub">마을에 베푼 골드는 마을이 자라는 데 쓰여요. 캐릭터가 세지지는 않지만 백성이 기억해요.</p>`;
      if (o) h += `<h4>지금 하는 공사</h4>${helpBox(o)}`;
      h += `<h4>마을에 기부하기 <small style="color:#9AE6FF">오늘 ${m.g}/${CFG.GIFTN}번 · 한 마을에 하루 한 번</small></h4><ul class="rg-list">${CFG.GIFT.map(([c, a, d, md], i) => row(big(['정성', '큰 정성', '으뜸 정성'][i], ['#9AF0B0', '#FFE45C', '#FFB0D8'][i], 74), fee(c), `마을 금고 +${F(a)} G · 곡식 ${d}일치 · 민심 +${md} · 친분 +${CFG.FG[i]}${i ? ' · 그날 첫 번은 공로 +1' : ''}`, btn(`data-dgift="${i + 1}"`, '기부', gn || same || g < c))).join('')}</ul>${same ? '<p class="sub"><b style="color:#7CF0A0">오늘 이 마을에 이미 기부했어요. 고마워요!</b></p>' : gn ? '<p class="sub"><b style="color:#FFB36B">오늘은 세 마을에 모두 기부했어요.</b></p>' : ''}`;
      h += `<h4>공사 청하기 <small style="color:#9AE6FF">하루 한 번 · 실제 ${CFG.BLONG * 6}시간 걸려요</small></h4><p class="sub">비용을 대면 왕이 명을 내려 이 마을에 지어 줘요. 여럿이 도우면 더 빨리 끝나요.</p><ul class="rg-list">${Object.keys(KG.WORKS).map(k => { const [q, n, d] = KG.WORKS[k], l = s[q] || 0, c = CFG.BUILD[l]; return row(big(`${l}단계`, '#9CFFD8'), n, `${d}${l < 3 ? ` · ${l + 1}단계 ${fee(c)}` : ' · 가장 높은 단계예요'}`, l < 3 ? btn(`data-dbuild="${k}|${l + 1}"`, '청하기', o || m.b >= 1 || g < c) : ''); }).join('')}</ul>${o ? '<p class="sub">지금 하는 공사가 끝나면 또 청할 수 있어요.</p>' : ''}`;
      h += `<h4>마을 잔치 열기 <small style="color:#9AE6FF">하루 한 번 · 실제 ${CFG.HOSTH}시간</small></h4><ul class="rg-list">${row(big('잔치', '#FFD23F'), fee(CFG.HOST), `이 마을에 온 누구나 잔칫상(포션 10개)을 받아요 · 포션, 장비, 강화 ${Math.round(CFG.OFF * 100)}% 할인 · 민심 +${CFG.HMOOD}, 친분 +${CFG.FF}`, btn('data-dhost', f ? '여는 중' : '열기', f || m.f >= 1 || s.hun >= 1 || g < CFG.HOST))}</ul>${s.hun >= 1 ? '<p class="sub">굶주린 마을이라 잔치보다 곡식이 먼저예요.</p>' : ''}`;
      return h + listHtml();
    }
    const listHtml = () => { const T = DD.t || []; return ok && T.length ? `<h4>마을에 베푼 모험가</h4><ul class="rg-list">${T.map(([w, t, a, b, c, d], i) => row(`<b style="flex:none;width:44px;text-align:center;font-size:20px;color:#FFD23F">${i + 1}</b>`, `${esc(w)} 님 <small style="color:#FFE45C;white-space:nowrap">${fee(t)}</small>`, [b ? `기부 ${b}번` : '', c ? `공사 청함 ${c}번` : '', d ? `잔치 ${d}번` : '', a ? `공사 도움 ${a}번` : ''].filter(Boolean).join(' · '))).join('')}</ul>` : ''; };
    /* ---------- 누름 ---------- */
    const NO = { gone: '이미 끝난 공사예요', day: '오늘은 더 할 수 없어요. 게임 하루(실제 6시간)가 지나면 다시 할 수 있어요', same: '오늘 이 마을에는 이미 기부했어요', lv: '그사이 단계가 바뀌었어요. 다시 확인해 주세요', busy: '이 마을에서 이미 하고 있어요', many: '이 나라에서 한꺼번에 할 수 있는 만큼 다 하고 있어요', hun: '굶주린 마을이라 잔치보다 곡식이 먼저예요' }, PN = ['chief', 'work'];
    async function act(fn, arg, back, pay, after) {
      if (busy) return; const map = G.map; busy = true; X.redraw(PN); let r = null; try { r = await call(fn, arg, back); if (!r && !ok) X.say('지금은 준비하고 있어요', 3); } catch (e) { X.say((e && e.message) || '잠시 뒤에 다시 해 주세요', 3); }
      busy = false; if (!r) { X.redraw(PN); return; } if (r.no) { X.say(NO[r.no] || NO.day, 3.5); await load(true); X.redraw(PN); return; }
      pay(); const W = U.W(); if (r.merit) (W.merit = W.merit || {})[r.nat != null ? r.nat : r.n] = r.merit; X.dirty(); await Promise.all([load(true), U.reload()]); after(r, G.map === map); X.redraw(PN);
    }
    const cheer = (text, sub) => { G.title = { t: 0, text, sub }; X.Fx.levelUp(G.px, G.py); }, spend = g => () => { S().gold = Math.max(0, S().gold - g); };
    function click(d) {
      const V = G.map && G.map.M; if (!V || V.kind !== 'village') return false;
      if (d.dhelp) {
        const [id, k] = d.dhelp.split('|'), o = workAt(V.id); if (!o || o.id !== +id || (k ? cnt(k) < CFG.MATN : S().gold < CFG.PAY)) return true;
        act('rpg_work_help', { p_o: +id, p_g: !k }, () => loc.help(+id, !k), k ? () => X.take('m_' + k, CFG.MATN) : spend(CFG.PAY), (r, here) => { U.fond(V.id, CFG.FH); X.say(`${k ? `${nm(k)} ${CFG.MATN}개를 날랐어요` : `품삯 ${fee(CFG.PAY)}를 댔어요`} · 공사가 ${CFG.CUT}시간 빨라졌어요${r.merit ? ` · ${NT(r.n)[1]} 공로 ${r.merit}` : ''}`, 4); if (r.till <= Date.now() + 1000) { cheer(`${V.name}의 공사가 끝났어요`, `${KG.WORKS[o.k][1]} ${o.q}단계 · 곧 마을에 쓰이기 시작해요`); if (here) { G.npcs = G.npcs.filter(n => !n.def.site); stand([doneDef(o.k, o.q)]); } } }); return true;
      }
      if (d.dgift) { const t = +d.dgift, c = CFG.GIFT[t - 1][0]; if (S().gold < c) return true; act('rpg_gift', { p_v: V.id, p_t: t }, () => loc.gift(V.id, t), spend(c), r => { const st = window.GoRPGMarket.state(V); if (st && r.gold != null) { st.s.gold = r.gold; st.s.food = r.food; } U.fond(V.id, CFG.FG[t - 1]); cheer(`${V.name}에 ${fee(c)}를 기부했어요`, r.merit ? `${NT(r.nat)[1]}에 세운 공로 ${r.merit}번` : '백성이 고마워해요'); X.say(`이장: 이 은혜를 마을이 잊지 않겠소! · 마을 친분 +${CFG.FG[t - 1]}`, 4); }); return true; }
      if (d.dbuild) { const [k, l] = d.dbuild.split('|'), c = CFG.BUILD[+l - 1]; if (S().gold < c) return true; act('rpg_build', { p_v: V.id, p_k: k, p_l: +l }, () => loc.build(V.id, k, +l), spend(c), (r, here) => { U.fond(V.id, CFG.FB); cheer(`${jo(KG.WORKS[k][1], '을', '를')} 짓기 시작했어요`, `${V.name} · ${left(r.till)} 뒤에 끝나요`); const o = workAt(V.id); if (here && o) stand(siteDefs(V, o)); X.say(`왕이 ${V.name}의 공사를 허락했어요 · 마을 친분 +${CFG.FB}`, 4); }); return true; }
      if ('dhost' in d) { if (S().gold < CFG.HOST) return true; act('rpg_host', { p_v: V.id }, () => loc.host(V.id), spend(CFG.HOST), (r, here) => { U.fond(V.id, CFG.FF); cheer(`${V.name}에 잔치가 열렸어요`, `${CFG.HOSTH}시간 동안 누구나 잔칫상을 받아요`); const o = feastAt(V.id); if (here && o) stand(feastDefs(V, o)); X.say(`온 마을이 떠들썩해졌어요 · 마을 친분 +${CFG.FF}`, 4); }); return true; }
      return false;
    }
    const FN = { gf: q => [`모험가 ${esc(q[2])} 님이 마을에 ${fee(CFG.GIFT[q[3] - 1] ? CFG.GIFT[q[3] - 1][0] : 0)}를 기부했어요`, '마을 금고와 곡식 창고가 든든해졌어요'], bd: q => [`모험가 ${esc(q[2])} 님의 청으로 ${KG.WORKS[q[3]] ? KG.WORKS[q[3]][1] : '공사'} ${q[4]}단계 공사를 시작했어요`, ''], hs: q => [`모험가 ${esc(q[2])} 님이 마을 잔치를 열었어요`, '온 마을이 함께 먹고 즐겼어요'] };
    return Object.assign(api, { call, defs, html, workHtml, listHtml, click, off, workAt, feastAt, FN, esc, on: () => ok });
  }
  window.GoRPGDeed = { CFG, engine, load, loc, D: () => DD };
})();
