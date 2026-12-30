/* =========================================================
 * skillcom RPG — 살아가는 세상 7단계: 문파와 세력 12곳 (선생님 2026-12-28 「문파와 새마을, 수도 새 단장해줘」 · 기획서 13장)
 *  paper.js 다음, guildui.js 앞에서 부를 것 · guildui.js 의 engine 이 여기 engine 을 불러 씀
 *
 *  하루  : 게임 하루(실제 6시간)에 한 번 벌이를 받고, 길 지키기 · 제자 받기 · 도장 넓히기 가운데 하나를 고름
 *  본업  : 세력마다 다름. s 둘레 길의 요괴를 살핌 · m 이웃 마을에 약재를 댐 · t 본거지 금고를 채움 · i 도적을 미리 찾아 마을의 걱정을 덜어 줌 · c 그 나라에서 가장 위험한 길을 엶
 *  비무  : 게임 열흘에 한 번, 같은 나라에서 힘이 비슷한 두 세력이 겨룸. 이긴 쪽은 열흘 동안 길을 더 잘 지킴
 *  친분  : 0~100, 계정에 붙음. 게임 하루에 세력마다 부탁 하나. 가장 친한 세력의 가르침으로 숙련도가 조금 빨리 오름. 마차나 보부상을 습격하면 떨어짐
 *  싸우는 상대는 늘 요괴. 역사로 확인되는 것과 이야기를 나누어 적음. 특정 작품의 이름·인물은 쓰지 않음
 *  ※ CFG 숫자·LIST 의 차례·hash 를 고치면 gogo-work 작업도구/rpg_sect_v10_body.sql 도 같이 고칠 것
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, GU = window.GoRPGGuild, FO = window.GoRPGFolk, LF = window.GoRPGLife, D = window.GoRPGData, VS = D.KOREA.VIL, H = LF.hash;
  const CFG = {
    GOLD: 600, MEN: 30, INC: 200, PER: 6, EAT: 4, HALL: 30, CAPB: 20, CAPL: 20, BUILD: 1500, MAXLV: 5, JOIN: 5, JOINB: 150, OUT: 3, CUT: 0.1, CUTMAX: 12, HOLD: 1.3, ROADS: 8, NGO: 4, SOFT: 38, HARD: 50,
    WS: 1.5, WM: 0.06, WT: 60, WC: 8, DUEL: 10, ASK: 8, KILL: 40, AHOT: 8, VALUE: 500, PAY: 1.3, PRIZE: 12, MAX: 100, CART: 5, ESC: 15, PED: 10
  };
  const RANK = [[0, '처음 온 손님', 0, '#9AE6FF'], [20, '벗', 3, '#7CF0A0'], [50, '한식구', 6, '#FFD23F'], [80, '으뜸 은인', 10, '#FF9FD6']], rankOf = n => RANK.filter(r => (n || 0) >= r[0]).pop();
  const homeOf = n => VS.find(v => v.name === n).id;
  // [이름, 본거지, 본업, 성격(g 길 먼저 · p 제자 먼저 · h 도장 먼저), 색, 맞이하는 사람, 그림, 하는 일, 역사, 이야기]
  const LIST = [
    ['소림사', '등봉', 's', 'g', '#FFD27A', '소림사 스님', 'jo_monk', '낙양과 개봉으로 가는 길을 지켜요', '16세기 중반 왜구와의 싸움에 소림사의 승병이 나섰고, 1610년대에는 소림 봉술을 적은 책이 나왔어요', '천하에서 으뜸가는 문파이고 신비한 내공이 전해진다고 해요'],
    ['무당파', '무당산', 'm', 'h', '#BFE8FF', '무당파 도사', 'sg_mudang', '산에서 캔 약초를 이웃 마을에 대요', '명나라 영락제 때 무당산에 큰 도교 궁궐을 지었어요', '장삼봉이라는 도사가 부드러운 권법을 만들었다고 해요'],
    ['화산파', '화음', 's', 'p', '#FF9AC8', '화산파 검객', 'sg_hwasan', '서안과 낙양 사이의 험한 길을 지켜요', '화산은 예부터 이름난 도교의 산이에요', '칼끝에 매화를 피우는 검법이 전해진다고 해요'],
    ['아미파', '아미산', 'm', 'p', '#A8F0E0', '아미파 스승', 'sg_ami', '성도 둘레 마을에 약초와 차를 대요', '아미산은 이름난 불교의 산이고, 명나라 말에는 무예를 익힌 스님들로도 알려졌어요', '구름처럼 가벼운 창법이 전해진다고 해요'],
    ['곤륜파', '서녕', 't', 'h', '#C8A0FF', '곤륜파 도사', 'sg_gong', '비단길 상인에게 말을 대고 고을 살림을 도와요', '서녕은 말과 차를 바꾸던 장터로 이름난 고을이에요', '신선이 사는 산에서 검을 닦는다고 해요'],
    ['개방', '개봉', 'i', 'p', '#D8FF8A', '개방의 소식꾼', 'npc_cn4', '소식을 모아 도적을 미리 알려 줘요', '확인된 실제 모임이 아니에요', '가난한 사람들이 서로 도우며 천하의 소식을 모은다고 해요'],
    ['진원표국', '평요', 'c', 'g', '#FFB36B', '진원표국 표사', 'npc_cn2', '짐을 지키며 명나라에서 가장 위험한 길을 열어요', '상인의 짐을 지키던 가게는 청나라 때 기록이 많아요. 게임에서는 그 모습을 빌려 왔어요', '진원표국은 게임에서 지은 이름이에요'],
    ['이가', '이가 우에노', 'i', 'g', '#A88AFF', '이가의 닌자', 'sg_ninja', '숨어서 살피다가 도적을 미리 찾아내요', '이가 사람들은 1579년의 침입을 막아 냈지만 1581년에 큰 군사에게 졌어요', '물 위를 걷고 몸을 여럿으로 나눈다고 해요'],
    ['고카', '고카', 'm', 'g', '#8AD0FF', '고카의 약장수', 'npc_jp1', '약을 지어 교토 둘레 마을에 대요', '쉰세 집안이 모여 의논하며 고을을 다스렸다고 전해요. 약을 잘 짓기로도 이름났어요', '이가와 원수였다고들 하지만 실제로는 가까운 이웃이었어요'],
    ['사카이 상인회', '사카이', 't', 'h', '#FF9F45', '사카이 상인', 'npc_jp2', '바닷길 장사로 고을 금고를 채워요', '사카이는 상인들이 스스로 의논해 다스린 항구 도시였어요', '바다 건너 못 구하는 물건이 없다고 해요'],
    ['의승군', '묘향산', 's', 'g', '#FFE0A0', '의승군 스님', 'jo_monk', '평안도로 가는 길을 지켜요', '1592년 휴정이 전국의 스님들에게 일어나자고 알렸고, 유정과 처영도 군사를 이끌었어요', '도술로 비바람을 부른다는 옛이야기가 전해요'],
    ['착호갑사', '한양', 'c', 'g', '#FF6B6B', '착호갑사 군관', 'npc_guard', '조선에서 가장 위험한 길을 열어요', '호랑이를 잡으려고 조선에서 따로 뽑은 군사예요', '호랑이뿐 아니라 요괴도 잡는다는 것은 게임의 이야기예요'],
    ['바투루', '허투알라', 's', 'p', '#FFA766', '바투루 용사', 'rs_ju0', '허투알라와 무순으로 가는 길을 지켜요', '바투루는 용감한 사람을 뜻하는 만주말로, 싸움에서 공을 세운 사람에게 주던 이름이에요', '맨손으로 호랑이를 잡았다는 용사의 이야기가 전해요']   // 12/30 건주여진 · 새 세력은 맨 끝에만
  ].map(([name, home, kind, mind, color, who, img, job, hist, tale], i) => ({ i, name, home: homeOf(home), homeName: home, kind, mind, color, who, img, job, hist, tale, nat: FO.natOf(VL.BY[homeOf(home)]) }));
  // 지키는 길(본거지에서 가까운 차례) · 이웃 마을 셋
  LIST.forEach(s => { const o = [], seen = new Set([s.home]); let L = [s.home]; while (L.length && o.length < CFG.ROADS) { const N = []; L.forEach(v => (GU.ADJ[v] || []).forEach(r => { if (!o.includes(r) && o.length < CFG.ROADS) o.push(r); const R = GU.ROAD[r], w = R.a === v ? R.b : R.a; if (!seen.has(w)) { seen.add(w); N.push(w); } })); L = N; } s.R = o; s.near = VL.near(s.home).slice(0, 3).map(x => x[0]); });
  const HERB = ['mugwort', 'herbs'], cap = lv => CFG.CAPB + CFG.CAPL * lv, pow = s => s.men * (0.6 + 0.1 * s.lv);
  const DO = { g: '길 지키기', p: '새 제자 받기', h: '도장 넓히기', w: '본업에 힘쓰기' };
  /* ---------- 오늘의 부탁: 날짜와 세력 번호만으로 정해져 서버에 적지 않음 ---------- */
  function askOf(i, d) {
    const S = LIST[i]; if (H(d, 900 + i) < 0.6) return { d, t: 'k', r: S.R[Math.floor(H(d, 920 + i) * S.R.length)], q: CFG.KILL };
    const k = VL.BASIC[Math.floor(H(d, 940 + i) * VL.BASIC.length)], P = VL.PRICE[k], q = Math.min(40, Math.max(10, Math.round(CFG.VALUE / P))); return { d, t: 'm', k, q, pay: Math.round(q * P * CFG.PAY) };
  }
  /* ---------- 하루가 바뀔 때 (folk.js 에서 부름) ---------- */
  function day(E, W, t, d) {
    if (!E.sc) E.sc = []; while (E.sc.length < LIST.length) E.sc.push({ gold: CFG.GOLD, men: CFG.MEN, lv: 1, fame: 0, hold: 0, act: 'w', news: [] });
    const nw = (i, a) => { const n = E.sc[i].news; n.unshift([t, ...a]); if (n.length > 8) n.length = 8; }, cool = (r, x) => { E.hot[r] = Math.max(0, E.hot[r] - x); };
    if (d % CFG.DUEL === 0) FO.NAT.map((_, i) => i).forEach(n => {   // 비무 대회
      const L = LIST.filter(s => s.nat === n).map(s => s.i).sort((a, b) => pow(E.sc[b]) - pow(E.sc[a]) || a - b); for (let k = L.length > 2 ? Math.floor(d / CFG.DUEL) % 2 : 0; k + 1 < L.length; k += 2) {
        const a = L[k], b = L[k + 1], pa = pow(E.sc[a]), w = H(d, 800 + a) < pa / (pa + pow(E.sc[b])) ? a : b, l = w === a ? b : a; E.sc[w].fame++; E.sc[w].hold = d + CFG.DUEL; E.sc[l].hold = 0; nw(w, ['W', l]); nw(l, ['L', w]); if (E.stat) E.stat.duel = (E.stat.duel || 0) + 1; }
    });
    LIST.forEach((S, i) => {
      const s = E.sc[i], th = S.R.reduce((a, r) => a + E.hot[r], 0) / S.R.length, hv = W.vil(S.home); s.gold += (CFG.INC + s.men * CFG.PER * (1 - th / 150)) * (0.8 + 0.4 * H(d, 700 + i)) - s.men * CFG.EAT - s.lv * CFG.HALL;
      if (S.kind === 's') S.R.forEach(r => cool(r, CFG.WS)); else if (S.kind === 'm') [S.home, ...S.near].forEach(v => HERB.forEach(k => W.oAdd(v, k, Math.round(window.GoRPGMarket.need(VL.BY[v], k) * CFG.WM * (1 + 0.2 * s.lv)), t)));
      else if (S.kind === 't') hv.gold += CFG.WT * s.lv; else if (S.kind === 'i') [S.home, ...S.near].forEach(v => { const q = W.vil(v); q.hurt = Math.max(0, q.hurt - 1); });
      else { let b = -1; GU.ROAD.forEach(r => { if (FO.natOf(VL.BY[r.a]) === S.nat && (b < 0 || E.hot[r.i] > E.hot[b])) b = r.i; }); if (b >= 0) cool(b, CFG.WC); }
      if (s.gold < 0) { s.gold = 0; s.men = Math.max(10, Math.floor(s.men * 0.9)); }
      const go = th >= (S.mind === 'g' ? CFG.SOFT : CFG.HARD) && s.gold >= s.men * CFG.OUT, jn = CFG.JOINB + s.men * CFG.JOIN, canP = s.men < cap(s.lv) && s.gold >= jn, canH = s.lv < CFG.MAXLV && s.gold >= CFG.BUILD * s.lv; s.act = go ? 'g' : canH && (S.mind === 'h' || !canP) ? 'h' : canP && !(S.mind === 'h' && s.men > cap(s.lv) * 0.6) ? 'p' : 'w';
      if (s.act === 'g') { s.gold -= s.men * CFG.OUT; const x = Math.min(CFG.CUTMAX, s.men * CFG.CUT) * (s.hold > d ? CFG.HOLD : 1), L = S.R.slice().sort((a, b) => E.hot[b] - E.hot[a] || a - b).slice(0, CFG.NGO); L.forEach(r => cool(r, x)); nw(i, ['g', L[0]]); }
      else if (s.act === 'p') { const n = Math.min(cap(s.lv) - s.men, 4 + s.lv); s.gold -= jn; s.men += n; nw(i, ['p', n]); } else if (s.act === 'h') { s.gold -= CFG.BUILD * s.lv; s.lv++; nw(i, ['h', s.lv]); }
      if (E.stat) E.stat['sect_' + s.act] = (E.stat['sect_' + s.act] || 0) + 1;
    });
  }
  /* ---------- 서버 또는 이 기기의 세상 ---------- */
  const Hub = () => window.GameHub, live = () => { const h = Hub(); return !!(h && h.mode === 'online' && h._sb && h.user); }, today = () => FO.dayNo(Date.now());
  let Q = { at: 0 }, ok = true, wait = null;   // Q = { s 세력들, f 친분, ad 오늘 들어준 세력 }
  async function call(fn, arg, back) {
    if (!live()) return back(); if (!ok) return null; const { data, error } = await Hub()._sb.rpc(fn, arg);
    if (error) { if (/schema cache|does not exist/i.test(error.message || '')) { ok = false; return null; } throw new Error(error.message || '세력의 소식을 받지 못했어요'); } return data;
  }
  const loc = {
    get() { const { E } = VL.local(); if (!E.sc) return null; const b = E.sf || {}; return { s: E.sc.map(s => Object.assign({}, s, { gold: Math.round(s.gold) })), f: Object.fromEntries(Object.entries(b).map(([i, x]) => [i, x[0]])), ad: Object.entries(b).filter(([, x]) => x[1] === today()).map(([i]) => +i) }; },
    done(i, d) {
      const { E, save } = VL.local(), a = askOf(i, d), b = E.sf || (E.sf = {}), x = b[i] || (b[i] = [0, null]); if (!E.sc || d !== today()) return { no: 'old' }; if (x[1] === d) return { no: 'done' };
      x[0] = Math.min(CFG.MAX, x[0] + CFG.ASK); x[1] = d; const s = E.sc[i]; s.gold += 100; s.men = Math.min(cap(s.lv), s.men + 1); if (a.t === 'k') E.hot[a.r] = Math.max(0, E.hot[a.r] - CFG.AHOT); save(); if (a.t === 'm') window.GoRPGMarket.give(LIST[i].home, a.k, a.q); return { fond: x[0] };
    },
    rob(E, nat, v) { Object.keys(E.sf || {}).forEach(i => { const S = LIST[i], n = v ? (v === S.home || S.near.includes(v) ? CFG.PED : 0) : S.name === '진원표국' ? CFG.ESC : S.nat === nat ? CFG.CART : 0; E.sf[i][0] = Math.max(0, E.sf[i][0] - n); }); Q.at = 0; }
  };
  function load(force) { if (!force && Date.now() - Q.at < 180e3) return Promise.resolve(Q); return (wait = wait || Promise.resolve().then(() => call('rpg_sect_get', {}, loc.get)).then(r => { Q = Object.assign({}, r || {}, { at: Date.now() }); wait = null; return Q; }, () => { Q.at = Date.now() - 120e3; wait = null; return Q; })); }

  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { row, bar, nm, vName, jo, F, ago, left }
    const { G } = X, S = () => X.S(), { row, bar, nm, vName, jo, F, ago, left } = U; let busy = false, pend = {};
    const on = () => !!Q.s, fond = i => (Q.f || {})[i] || 0, did = i => (Q.ad || []).includes(i), best = () => Math.max(0, ...Object.values(Q.f || {})), bonus = () => 1 + rankOf(best())[2] / 100, endAt = () => FO.T0 + (today() + 1) * FO.HD * 3600e3;
    // 잡은 수는 저장(계정)에 하루치만 적어 둠
    const box = () => { const s = S(), d = today(); if (!s.sect || s.sect.d !== d) s.sect = { d, k: {} }; return s.sect.k; }, got = i => box()[i] || 0, road = r => { const R = GU.ROAD[r]; return `${vName(R.a)} ~ ${vName(R.b)}`; }, have = k => X.count('m_' + k);
    const dot = i => `<b style="flex:none;width:34px;height:34px;border-radius:50%;background:${LIST[i].color};color:#1D2340;display:inline-flex;align-items:center;justify-content:center;font-size:16px">${LIST[i].name[0]}</b>`;
    const NW = { g: q => `${road(q[2])} 길로 나가 요괴를 물리쳤어요`, p: q => `새 제자 ${q[2]}명을 받았어요`, h: q => `도장을 ${q[2]}단계로 넓혔어요`, W: q => `비무 대회에서 ${jo(LIST[q[2]].name, '을', '를')} 이겼어요`, L: q => `비무 대회에서 ${LIST[q[2]].name}에게 졌어요` };
    const ACT = { g: '요괴를 막으러 길에 나가 있어요', p: '새 제자를 가르치고 있어요', h: '도장을 새로 짓고 있어요', w: '맡은 일을 부지런히 하고 있어요' };
    const fondRow = i => { const n = fond(i), r = rankOf(n), x = RANK[RANK.indexOf(r) + 1]; return row(`<b style="flex:none;width:52px;text-align:center;font-size:20px;color:${r[3]}">${n}</b>`, `${jo(LIST[i].name, '과', '와')}의 친분 <small style="color:${r[3]};white-space:nowrap">${r[1]}</small>`, `${r[2] ? `가르침 덕분에 스킬 숙련도가 ${r[2]}% 빨리 올라요` : '아직 가르침을 받지 않았어요'}${x ? ` · ${x[0]}이 되면 ${x[1]}, 숙련도 +${x[2]}%` : ''}${bar(n, CFG.MAX, r[3])}`); };
    function askRow(i, here) {
      const a = askOf(i, today()), L = LIST[i], dn = did(i), tail = `친분 +${CFG.ASK}${here ? ` · ${left(endAt())} 남음` : ''}`;
      if (a.t === 'k') { const n = Math.min(a.q, got(i)); return row(dot(i), `${here ? '' : `<b style="color:${L.color}">${L.name}</b> `}요괴 ${a.q}마리 물리치기`, `${road(a.r)} 사이 길 · 상금 · ${tail}<br><b style="color:${dn ? '#7CF0A0' : '#FFD23F'}">${dn ? '들어준 부탁이에요' : `물리친 요괴 ${n}/${a.q}`}</b>${dn ? '' : bar(n, a.q, '#FFD23F')}`, !dn && n >= a.q ? `<button type="button" class="rg-mini" data-sectdo="${i}" ${busy ? 'disabled' : ''}>상금<br>받기</button>` : ''); }
      const n = have(a.k), full = n >= a.q; return row(X.icon('m_' + a.k), `${here ? '' : `<b style="color:${L.color}">${L.name}</b> `}${nm(a.k)} ${a.q}개 가져오기`, `값 <b style="color:#FFD23F">${F(a.pay)} G</b> · ${tail}<br><b style="color:${dn || full ? '#7CF0A0' : '#9AE6FF'}">${dn ? '들어준 부탁이에요' : `${here ? '' : `${L.homeName}${ro(L.homeName.slice(-1))} 가져가세요 · `}가진 것 ${F(n)}/${a.q}개`}</b>`, here && !dn ? `<button type="button" class="rg-mini" data-sectdo="${i}" ${full && !busy ? '' : 'disabled'}>건네기</button>` : '');
    }
    const ro = c => { const b = (c.charCodeAt(0) - 0xAC00) % 28; return b && b !== 8 ? '으로' : '로'; };
    const stat = i => { const s = Q.s[i], L = LIST[i]; return row(dot(i), `${L.name} <small style="color:#9AE6FF;white-space:nowrap">${L.homeName} · 도장 ${s.lv}단계</small>`, `제자 ${F(s.men)}명 · 금고 ${F(s.gold)} G · 비무 ${s.fame}승${s.hold > today() ? ' · <b style="color:#FFD23F">지난 비무의 승자</b>' : ''}<br>${L.job}<br><b style="color:${{ g: '#FF9F45', p: '#7CF0A0', h: '#8FE3FF', w: '#FFE0A0' }[s.act]}">${ACT[s.act]}</b>`); };
    const newsOf = (i, n) => (Q.s[i].news || []).filter(q => NW[q[1]]).slice(0, n).map(q => [q[0], i, NW[q[1]](q)]), newsHtml = L => (L.length ? L.map(([t, i, a]) => `<li class="rg-row"><span class="grow"><span class="nm"><b style="color:${LIST[i].color}">${LIST[i].name}</b> ${a}</span><span class="ds">${ago(t)}</span></span></li>`).join('') : '<li class="rg-row">아직 소식이 없어요</li>');
    const fresh = () => { if (Date.now() - Q.at > 60e3) load(true).then(() => X.redraw(['world', 'sect'])); };
    /* ---------- 본거지에서 맞이하는 사람 ---------- */
    const at = id => LIST.findIndex(s => s.home === id);
    function defs(V) { const i = at(V.id); if (i < 0) return []; load(); const L = LIST[i]; return [{ key: 'sect', name: L.who, img: L.img, h: 66, color: L.color, lines: ['잘 오셨소.'], nearSay: `${L.name}에 잘 오셨소` }]; }
    function html() {
      const i = G.map ? at(G.map.M.id) : -1; if (i < 0) return X.head('세력', '맞이하는 사람이 자리를 비웠어요'); const L = LIST[i]; fresh(); if (!on()) return X.head(L.name, L.job) + `<p class="sub">${ok ? '소식을 듣고 있어요…' : '아직 문을 열지 않았어요'}</p>`;
      return X.head(L.name, L.job) + `<h4>오늘의 부탁</h4><ul class="rg-list">${askRow(i, true)}${fondRow(i)}</ul><h4>지금 모습</h4><ul class="rg-list">${stat(i)}</ul><h4>${L.name}의 소식</h4><ul class="rg-list">${newsHtml(newsOf(i, 4))}</ul><h4>알아 두기</h4><p class="sub"><b style="color:#7CF0A0">역사</b> ${L.hist}.</p><p class="sub"><b style="color:#FFB0D8">이야기</b> ${L.tale}.</p>`;
    }
    /* ---------- 세상 소식 「문파와 세력」 ---------- */
    function listHtml() {
      fresh(); if (!on()) return ok ? '<p class="sub">세력의 소식을 모으고 있어요…</p>' : ''; const O = LIST.map(s => s.i).sort((a, b) => pow(Q.s[b]) - pow(Q.s[a])), seen = new Set(S().visited || []), near = O.filter(i => !did(i)).sort((a, b) => seen.has(LIST[b].home) - seen.has(LIST[a].home)).slice(0, 5), d = today(), nx = (Math.floor(d / CFG.DUEL) + 1) * CFG.DUEL - d, b = O.slice().sort((x, y) => fond(y) - fond(x))[0];
      return `<p class="sub">문파와 닌자 마을, 의승군과 착호갑사가 스스로 벌고 제자를 키우며 요괴를 막아요. 다음 비무 대회까지 게임 날짜로 ${nx}일 남았어요.</p>${fond(b) ? `<ul class="rg-list">${fondRow(b)}</ul>` : ''}<h4>오늘의 부탁 <small style="color:#9AE6FF">${left(endAt())} 뒤에 바뀌어요</small></h4><ul class="rg-list">${near.map(i => askRow(i, false)).join('') || '<li class="rg-row">오늘의 부탁을 모두 들어주었어요</li>'}</ul>`
        + FO.NAT.map((_, n) => `<h4>${FO.NAT[n][1]}</h4><ul class="rg-list">${O.filter(i => LIST[i].nat === n).map(stat).join('')}</ul>`).join('') + `<h4>요즘 소식</h4><ul class="rg-list">${newsHtml(O.flatMap(i => newsOf(i, 3)).sort((x, y) => y[0] - x[0]).slice(0, 8))}</ul><p class="sub">상단 마차나 보부상을 습격하면 세력과의 친분이 떨어져요. 여러 세력과 친해도 가장 높은 친분 하나만 숙련도에 도움이 돼요.</p>`;
    }
    /* ---------- 부탁 ---------- */
    function hunted(r, gold) { if (!on()) return; LIST.forEach((L, i) => { if (did(i)) return; const a = askOf(i, today()); if (a.t !== 'k' || a.r !== r) return; const b = box(), n = b[i] = (b[i] || 0) + 1; if (gold) pend[i] = pend[i] ? pend[i] * 0.9 + gold * 0.1 : gold; if (n === a.q) { X.dirty(); give(i); } }); }
    const NO = { old: '새 부탁이 올라왔어요. 다시 살펴보세요', done: '이 부탁은 이미 들어주었어요' };
    async function give(i) {
      const d = today(), a = askOf(i, d), L = LIST[i]; if (busy || did(i) || !on() || (a.t === 'k' ? got(i) < a.q : have(a.k) < a.q || !G.map || G.map.M.id !== L.home)) return; busy = true;
      try {
        const r = await call('rpg_sect_done', { p_i: i, p_d: d }, () => loc.done(i, d)); if (!r || r.no) { X.say(NO[r && r.no] || '부탁을 전하지 못했어요', 3); if (r && r.no === 'done') (Q.ad = Q.ad || []).push(i); Q.at = 0; }
        else {
          const o = rankOf(fond(i)), pay = a.t === 'k' ? Math.max(100, Math.round((pend[i] || S().lv * 4) * CFG.PRIZE)) : a.pay; if (a.t === 'm') { X.take('m_' + a.k, a.q); window.GoRPGMarket.stale(); } S().gold += pay; (Q.ad = Q.ad || []).push(i); (Q.f = Q.f || {})[i] = r.fond; const n = rankOf(r.fond); X.dirty(); X.float(G.px, G.py - 80, `+${F(pay)} G`, '#FFE45C', true); X.say(`${L.name}의 부탁을 들어주었어요 · 친분 ${r.fond}`, 4);
          if (n[0] > o[0]) G.title = { t: 0, text: `${L.name}의 ${n[1]}`, sub: `가르침 덕분에 스킬 숙련도가 ${n[2]}% 빨리 올라요` };
        }
      } catch (e) { X.say((e && e.message) || '부탁을 전하지 못했어요', 3); } busy = false; X.redraw(['sect', 'world']);
    }
    function click(d) { if (d.sectdo != null) { give(+d.sectdo); return true; } return false; }
    return { defs, html, listHtml, hunted, click, bonus, on, enter: () => { load().catch(() => {}); } };
  }
  window.GoRPGSect = { CFG, LIST, RANK, rankOf, askOf, day, loc, load, engine, pow, DO, W: () => Q };
})();
