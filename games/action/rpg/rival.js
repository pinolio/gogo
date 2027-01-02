/* =========================================================
 * skillcom RPG — 나라끼리 견제하는 부탁: 왕의 밀명 · 이장의 국경 부탁 · 상단의 경쟁 부탁 (선생님 2027-01-01 「왕, 이장, 상단 퀘스트에서 서로 다른 나라를 견제하는 퀘스트들을 많이」)
 *  deed.js 다음, guildui.js 앞에서 부를 것 · 들판에서 하는 일은 quest.js 의 걸음(step)을 그대로 씀
 *
 *  밀명 K : 성(왕·장군) 어디서나 그 나라의 같은 밀명 N.K개. 국경 사냥터에서 함
 *  이장 C : 마을마다 N.C개. 가까운 사냥터에서 함      상단 G : 상단 행수마다 N.G개. 본거지나 부탁 온 마을에서 받음
 *  무엇을 내는지는 게임 날짜와 번호만으로 정해짐(모두에게 같음). 상대 나라 = 사이가 나쁜 쪽일수록 자주. 동맹인 나라와 일본·건주여진 사이는 내지 않음
 *  끝내면 : 두 나라 사이 점수 −REL (한 짝에 게임 하루 CAP번까지, LOW 아래로는 안 내림), 밀명은 그날 처음에 공로 +1, 이장은 민심 +MOOD 와 마을 친분, 상단은 친분 +FOND
 *  우리나라(조선) 군사는 적으로 내지 않음: 조선이 상대일 때 막아서는 적은 돈 받고 나선 떠돌이 무리
 *  서버 함수: rpg_rival_done · rpg_deed_get 의 rv = gogo-work 작업도구/rpg_deed_v20_run.sql (숫자를 바꾸면 두 곳 다)
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, FO = window.GoRPGFolk, GU = window.GoRPGGuild, DM = window.GoRPGDemon, RF = window.GoRPGRift, FE = window.GoRPGFoe, D = window.GoRPGData, BY = VL.BY, GL = GU.LIST;
  const CFG = { DAY: 6, N: { K: 3, C: 2, G: 2 }, REL: 0.7, CAP: 6, LOW: 22, MOOD: 2, FOND: 5, GCAP: 60, GOLD: 40, VF: 4, GOLDN: 60, EXPN: 60, POT: 3, BOSS: 9 };
  const hash = (a, b) => { let h = Math.imul(a + 0x9E37, 0x85EBCA6B) ^ Math.imul(b + 0x51ED, 0xC2B2AE35); h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 13), 0x297A2D39); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, today = () => FO.dayNo(Date.now());
  const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };
  const NN = i => FO.NAT[i][1], KING = i => FO.NAT[i][2], UN = ['조선', '왜군', '명군', '건주여진 군사'], HEAD = ['', '왜군 사무라이다이쇼', '명군 총병', '건주여진 구사 에젠'];
  // 조선이 상대일 때 나오는 무리: 부탁하는 나라의 떠돌이 적
  const HIRED = [null, ['떠돌이 칼잡이', [FE.F.ronin]], ['녹림 무리', [FE.F.nokrim]], ['떠돌이 사냥꾼 무리', [FE.F.oljeok]]];
  const foes = c => (c.f === 0 ? HIRED[c.n][1] : FE.ARMY[c.f].slice(0, 2)), sName = c => (c.f === 0 ? HIRED[c.n][0] : UN[c.f]), hName = c => (c.f === 0 ? `${HIRED[c.n][0]} 우두머리` : HEAD[c.f]);
  /* ---------- 일감 ---------- c = { n 부탁한 나라, f 상대 나라, F 상대 이름, S 적 무리 이름, V 마을, G2 상대 상단 }
   * [이름, 부탁하는 말, 걸음(step), 끝났을 때, 더하기(밤·떨어지는 것·말)] */
  const FIRE = 'q_fire', KIND = {
    K: [
      ['국경 진지 치기', c => `${jo(c.S, '이', '가')} 국경에 몰래 진을 쳤다. 자리를 잡기 전에 몰아내라.`, c => [['wave', [5, 6], `${c.S} 몰아내기`], ['wave', [1], `${hName(c)} 물리치기`, 1]], '국경의 진지를 무너뜨렸어요'],
      ['적진 살피기', c => `${c.F}의 움직임이 수상하다. 언덕 세 곳에 숨어 군사의 수를 세어 오너라.`, () => [['hold', 3, 'q_banner', '숨어서 적진 살피기', '', 4]], '적진의 형편을 모두 살폈어요'],
      ['밀서 전하기', c => `${jo(c.F, '을', '를')} 견제할 밀서다. ${jo(c.S, '이', '가')} 길을 노리고 있으니 젖지도 찢기지도 않게 전하라.`, c => [['run', 1, 'q_letter', '밀서 전하기', 'q_soldier', 110]], '밀서가 무사히 닿았어요', { hit: '밀서가 위험해요!', drop: '밀서를 빼앗겼어요. 다시 전해 볼까요?' }],
      ['국경 봉화 올리기', c => `${jo(c.F, '이', '가')} 밤을 틈타 넘보고 있다. 봉화를 차례로 올려 온 국경을 깨워라.`, () => [['get', 6, 'q_torch0', '국경 봉화 올리기', 'lit', 100]], '국경의 봉화가 모두 타올랐어요', { night: 1 }],
      ['첩자 잡기', c => `${c.F}의 첩자가 우리 진영의 그림을 그려 달아났다. 놓치지 마라.`, c => [['catch', 3, 'v:sg_ninja', '달아나는 첩자 잡기'], ['get', 1, 'q_scroll', '떨어뜨린 진영 그림 줍기']], '첩자를 모두 잡고 그림을 되찾았어요'],
      ['적의 군량 불태우기', c => `${c.F} 군량이 이 들에 쌓여 있다. 불을 놓아 싸울 뜻을 꺾어라.`, c => [['get', 4, 'q_torch0', '군량 더미에 불 놓기', 'lit', 90], ['wave', [6], `달려온 ${c.S} 막기`]], '군량이 모두 타 버렸어요', { night: 1 }],
      ['적 깃발 뽑기', c => `${jo(c.F, '이', '가')} 우리 땅에 제 깃발을 꽂아 두었다. 모두 뽑아 오고 우리 깃발을 세워라.`, () => [['get', 5, 'q_banner', '적의 깃발 뽑기'], ['order', 4, 'q_blue', '우리 깃발 차례로 세우기', 'set', 80]], '국경에 우리 깃발이 다시 휘날려요'],
      ['붙잡힌 군사 구하기', c => `정찰 나간 군사 셋이 ${c.F} 땅 가까이에서 붙잡혔다. 찾아서 모닥불까지 데려오라.`, c => [['wave', [5], `지키는 ${c.S} 물리치기`], ['find', 3, 'q_soldier', '붙잡힌 군사 구하기', FIRE]], '군사들이 모두 돌아왔어요', { found: '살았습니다!' }],
      ['국경 돌담 쌓기', c => `${c.F} 기병이 달려들 길목이다. 돌을 날라 담을 쌓아라.`, () => [['carry', 5, 'q_rock', '길목에 돌담 쌓기', 'q_wall']], '길목이 단단히 막혔어요'],
      ['사신 길 지키기', c => `${c.F}에 우리 뜻을 전할 사신이 지난다. 길목을 막은 무리를 치우고 사신을 맞이하라.`, c => [['wave', [4, 5], '길목을 막은 무리 물리치기'], ['go', 1, `v:${['rs_ekr', 'rs_ejp', 'rs_ecn', 'rs_eju'][c.n]}`, '사신에게 길이 열렸다고 알리기']], '사신이 무사히 길을 떠났어요'],
      ['적의 화살 빼돌리기', c => `${jo(c.F, '이', '가')} 화살과 창을 실은 상자를 숨겨 두었다. 들키기 전에 가져오라.`, c => [['get', 5, 'q_box', '숨겨 둔 무기 상자 찾기', '', 90], ['wave', [5], `뒤쫓아 온 ${c.S} 막기`]], '무기 상자를 모두 가져왔어요'],
      ['막사에 헛소문 퍼뜨리기', c => `우리 군사가 만 명이라고 믿게 하라. 언덕마다 북과 깃발을 두고 오래 머물러라.`, () => [['order', 5, 'q_flag', '언덕마다 깃발 세우기', 'set', 90], ['hold', 2, 'q_banner', '북을 치며 머무르기', '', 5]], '적이 놀라 한참 뒤로 물러났어요']
    ],
    C: [
      ['마을에 숨은 첩자 찾기', c => `요즘 낯선 사람이 ${c.V}의 우물과 창고를 기웃거립니다. ${c.F}에서 보낸 첩자 같으니 잡아 주세요.`, () => [['catch', 3, 'v:sg_ninja', '낯선 첩자 잡기']], '첩자를 모두 잡았어요'],
      ['목책 세우기', c => `${c.F} 군사가 온다는 소문에 다들 잠을 못 이룹니다. 목책 세울 나무를 날라 주세요.`, () => [['carry', 5, 'q_wood', '목책 세울 나무 나르기', 'q_wall']], '목책이 든든하게 섰어요'],
      ['국경을 넘은 도적', c => `${c.F} 쪽에서 넘어온 무리가 길목에서 짐을 빼앗고 있습니다.`, c => [['wave', [4, 5], `국경을 넘은 무리 물리치기`]], '길목이 다시 조용해졌어요'],
      ['피란민 데려오기', c => `${jo(c.F, '과', '와')}의 다툼에 놀라 산으로 숨은 이웃이 있습니다. 모닥불까지 데려와 주세요.`, () => [['find', 3, 'v:npc_vil2', '숨은 이웃 찾기', FIRE]], '이웃들이 모두 돌아왔어요', { found: '고맙습니다!' }],
      ['빼앗긴 곡식 되찾기', c => `${c.S}에게 빼앗긴 곡식 자루가 들판에 흩어져 있습니다. 비가 오기 전에 모아 주세요.`, () => [['get', 7, 'q_bundle', '흩어진 곡식 자루 모으기', '', 100]], '곡식 자루를 모두 되찾았어요'],
      ['파수막 지키기', c => `파수꾼이 몸져누웠습니다. ${c.F} 쪽 길을 볼 수 있는 파수막 세 곳을 잠깐씩 지켜 주세요.`, () => [['hold', 3, 'q_torch1', '파수막 지키기', '', 4]], '파수막을 무사히 지켰어요'],
      ['거짓 방문 떼어 내기', c => `${c.F}에서 우리 왕을 욕하는 방문을 붙이고 갔습니다. 아이들이 보기 전에 떼어 주세요.`, () => [['get', 6, 'q_scroll', '거짓 방문 떼어 내기']], '거짓 방문이 모두 사라졌어요'],
      ['이웃 마을에 알리기', c => `${jo(c.S, '이', '가')} 가까이 왔다는 소식을 이웃 마을 파발에게 빨리 전해 주세요.`, () => [['run', 1, 'q_letter', '급한 소식 전하기', 'q_soldier', 100]], '이웃 마을이 채비를 마쳤어요', { hit: '편지가 위험해요!', drop: '편지를 떨어뜨렸어요. 다시 전해 볼까요?' }],
      ['무너진 경계석 세우기', c => `누가 ${jo(c.F, '과', '와')}의 경계석을 우리 쪽으로 옮겨 놓았습니다. 제자리에 차례로 세워 주세요.`, () => [['order', 5, 'q_stone', '경계석 제자리에 세우기', 'set', 90]], '경계석이 모두 제자리에 섰어요'],
      ['밤길에 횃불 밝히기', c => `밤마다 ${jo(c.S, '이', '가')} 숲을 지나는 소리가 들립니다. 길가에 횃불을 밝혀 주세요.`, () => [['get', 7, 'q_torch0', '길가에 횃불 밝히기', 'lit', 100]], '밤길이 환해졌어요', { night: 1 }]
    ],
    G: [
      ['견본 먼저 전하기', c => `${c.G2}보다 하루라도 먼저 견본을 보여야 거래를 따냅니다. 짐꾼에게 빨리 전해 주시오.`, () => [['run', 1, 'q_box', '견본 상자 전하기', 'v:jo_porter', 90]], '거래를 먼저 따냈어요', { hit: '상자가 위험해요!', drop: '상자를 떨어뜨렸어요. 다시 전해 볼까요?' }],
      ['밀수꾼 잡기', c => `${c.F}에서 세금도 안 내고 물건을 들여오는 밀수꾼이 있소. 잡아 주면 섭섭지 않게 하리다.`, () => [['catch', 3, 'v:jo_porter', '달아나는 밀수꾼 잡기'], ['get', 3, 'q_bundle', '버리고 간 짐 거두기']], '밀수꾼과 짐을 모두 거두었어요'],
      ['비밀 장부 찾기', c => `${jo(c.G2, '이', '가')} 우리 값을 몰래 적어 간 장부가 이 들에 흩어졌소. 모아 오시오.`, () => [['get', 5, 'q_book', '흩어진 장부 모으기', '', 90]], '장부를 모두 찾았어요'],
      ['가짜 물건 걷어 내기', c => `${c.F}에서 온 가짜 물건에 우리 상단 도장이 찍혀 있소. 장터에 닿기 전에 모두 걷어 주시오.`, () => [['get', 6, 'q_box', '가짜 물건 걷어 내기']], '가짜 물건을 모두 걷었어요'],
      ['길목을 막은 무리', c => `${jo(c.G2, '이', '가')} 무리를 보내 우리 마차 길을 막았소. 길을 열어 주시오.`, c => [['wave', [4, 5], '마차 길을 막은 무리 물리치기']], '마차 길이 다시 열렸어요', { hired: 1 }],
      ['급한 짐 먼저 싣기', c => `${c.G2} 마차가 떠나기 전에 우리 짐을 먼저 실어야 하오.`, () => [['carry', 5, 'q_bundle', '마차에 짐 싣기', 'v:prop_cart']], '우리 마차가 먼저 떠났어요', { got: '짐을 들었어요!' }],
      ['흩어진 짐꾼 모으기', c => `${c.F} 군사를 보고 놀란 짐꾼 셋이 달아났소. 모닥불까지 데려와 주시오.`, () => [['find', 3, 'v:jo_porter', '달아난 짐꾼 찾기', FIRE]], '짐꾼들이 모두 돌아왔어요', { found: '휴, 살았다!' }],
      ['상단 깃발 세우기', c => `${jo(c.G2, '이', '가')} 이 길을 제 길이라 우기고 있소. 우리 깃발을 차례로 세워 주시오.`, () => [['order', 5, 'q_flag', '상단 깃발 차례로 세우기', 'set', 80]], '길마다 우리 깃발이 섰어요']
    ]
  };
  /* ---------- 어디서 · 누구를 상대로 ---------- */
  const okF = M => !!(M && M.kind === 'field' && !M.boss && !M.ship && !M.sid && M.mon), BORDER = {};   // 'n|f' → 국경 사냥터
  D.MAPS.forEach(M => { if (okF(M) && M.edge) M.edge.forEach(([n, f]) => (BORDER[n + '|' + f] = BORDER[n + '|' + f] || []).push(M.id)); });
  const NEAR = {}, nearF = v => { if (NEAR[v]) return NEAR[v]; const o = [], seen = new Set([v]); let L = [v]; for (let h = 0; h < 4 && o.length < 6; h++) { const N = []; L.forEach(a => (GU.ADJ[a] || []).forEach(r => { const R = GU.ROAD[r], b = R.a === a ? R.b : R.a; (R.a === a ? R.S : R.S.slice().reverse()).forEach(s => { if (okF(BY[s]) && !o.includes(s)) o.push(s); }); if (!seen.has(b)) { seen.add(b); N.push(b); } })); L = N; } return (NEAR[v] = o.slice(0, 6)); };
  const townOf = {}; { GU.ROAD.forEach(r => r.S.forEach((s, i) => { townOf[s] = townOf[s] || (i < r.S.length / 2 ? r.a : r.b); })); }
  // 상대 나라: 사이가 나쁠수록, 전쟁 중이면 더. 국경 마을은 맞닿은 나라가 먼저
  function rivals(W, n, v) {
    const M = W.dm, war = W.rf && W.rf.war, d = today(); return [0, 1, 2, 3].filter(f => { const j = DM.pairOf(n, f); return f !== n && j !== DM.NOWAR && !(M && M.ally[j] > d) && (BORDER[n + '|' + f] || []).length; })
      .map(f => { const j = DM.pairOf(n, f); return [f, (M ? Math.round(M.rel[j] / 10) * 10 : 45) - (war && war.j === j ? 40 : 0) - (v && RF.EDGE[j][v] != null ? 25 : 0)]; });
  }
  function offers(W, k, src, S) {   // [{ id, k, src, i 일감 번호, n, f, map, V, g }]
    const v = k === 'C' ? src : k === 'G' ? GL[+src].home : null, n = k === 'K' ? +src : FO.natOf(BY[v]), d = today(), z = k === 'K' ? 7000 + n : k === 'G' ? 7100 + +src : 7200 + (VL.VN[src] || 0), R = rivals(W, n, v), L = KIND[k], used = new Set(), out = []; if (!R.length) return out;
    for (let q = 0; q < CFG.N[k]; q++) {
      let i = Math.floor(hash(d, z + q * 977) * L.length); while (used.has(i)) i = (i + 1) % L.length; used.add(i); const f = R.map(([f, s], j) => [f, s + hash(d + 31, z + q * 53 + j) * 45]).sort((a, b) => a[1] - b[1])[0][0];
      let M = k === 'K' ? BORDER[n + '|' + f] : nearF(v); if (!M.length) M = BORDER[n + '|' + f]; const vis = new Set(S.visited || []), near = M.slice().sort((a, b) => fit(a) - fit(b)), Z = near.slice(0, 3); function fit(m) { const r = BY[m].rec || 1; return (vis.has(m) ? 0 : 60) + (r > S.lv + 12 ? 100 + r : k === 'K' ? Math.abs(S.lv - r) * 0.2 : 0); }
      const o = { id: `${d}|${k}|${src}|${q}`, k, src, i, n, f, map: Z[Math.floor(hash(d, z + q * 19 + 5) * Z.length)], g: k === 'G' ? +src : null, V: v ? BY[v].name : '' }; if (k !== 'K') o.v = v; const T = GL.map((x, a) => a).filter(a => FO.natOf(BY[GL[a].home]) === f); o.g2 = T.length ? T[Math.floor(hash(d, z + q * 71) * T.length)] : -1; out.push(o);
    }
    return out;
  }
  const ctx = o => { const c = { n: o.n, f: o.f, F: NN(o.f), V: o.V, G2: o.g2 >= 0 ? GL[o.g2].name : `${NN(o.f)} 상인` }; c.S = sName(c); return c; };
  const task = o => { const K = KIND[o.k][o.i], c = ctx(o); return { name: K[0], ask: K[1](c), step: K[2](c), end: K[3], x: K[4] || {}, c }; };
  const stepTxt = s => (s[0] === 'wave' ? s[2] : `${s[3]}${s[1] > 1 ? ` (${s[1]}${{ carry: '번', find: '명', catch: '명', hold: '곳' }[s[0]] || '개'})` : ''}`);
  /* ---------- 이 기기의 세상 (체험 모드) ---------- */
  const loc = {
    done(k, src, f) {
      const { E, vil, save } = VL.local(), d = window.GoRPGDeed.loc.me(E), n = k === 'K' ? +src : FO.natOf(BY[k === 'G' ? GL[+src].home : src]), j = DM.pairOf(n, f), out = { n }; if (d.rvd !== d.d) { d.rvd = d.d; d.rv = 0; d.rk = 0; } if (d.rv >= CFG.DAY) return { no: 'day' };
      d.rv++; d.rn = (d.rn || 0) + 1; const R = E.rival && E.rival.d === d.d ? E.rival : (E.rival = { d: d.d, c: {} }), hit = (R.c[j] = (R.c[j] || 0) + 1) <= CFG.CAP;
      if (E.dm && hit) { const a = E.dm.rel[j]; out.rel = E.dm.rel[j] = Math.max(Math.min(a, CFG.LOW), a - CFG.REL); } if (k === 'K') { if (!d.rk) { d.rk = 1; out.merit = window.GoRPGDeed.loc.merit(E, n); } if (E.n && hit) { const g = Math.min(CFG.GOLD, E.n[f].gold); E.n[f].gold -= g; E.n[n].gold += g; } }
      else if (k === 'C') { const q = window.GoRPGMood.of(E, src); q.m = Math.min(100, q.m + CFG.MOOD); const s = vil(src); s.news.unshift([Date.now(), 'rv', '나', f]); if (s.news.length > 12) s.news.length = 12; }
      else { const b = (E.bond = E.bond || {})[src] || (E.bond[src] = { n: 0, ad: null, ed: null, en: 0 }); b.n = out.fond = Math.min(100, b.n + CFG.FOND); if (E.g) E.g[+src].cap += CFG.GCAP; }
      out.c = d.rv; save(); return out;
    }
  };

  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { W, row, vName, F, left, tw, townFond, guildFond, okField }
    const { G } = X, S = () => X.S(), { row, vName, F } = U; let quest = null, wait = 1.5, busy = false, retry = 0, tellMap = null;
    const st = () => { const t = U.tw(), r = t.rv && typeof t.rv === 'object' ? t.rv : (t.rv = {}); if (r.d !== today()) { r.d = today(); r.dn = []; } if (!Array.isArray(r.dn)) r.dn = []; if (r.on && !(KIND[r.on.k] && KIND[r.on.k][r.on.i] && BY[r.on.map])) r.on = null; return r; };
    const used = () => (window.GoRPGDeed.D().d || {}).rv || 0, on = () => window.GoRPGDeed.D().d && window.GoRPGDeed.D().d.rv != null && !!U.W().dm;
    const rec = o => BY[o.map].rec || 1, gold = o => Math.max(150, Math.round(D.F.monGold(rec(o)) * CFG.GOLDN)), at = o => { const t = townOf[D.sid(o.map)]; return `「${BY[o.map].name}」 (권장 Lv.${D.lvTxt(BY[o.map])}${t ? `, ${vName(t)} 가까이` : ''})`; };
    const gain = o => (o.k === 'K' ? '그날 처음이면 공로 +1' : o.k === 'C' ? `민심 +${CFG.MOOD}, 마을 친분 +${CFG.VF}` : `상단 친분 +${CFG.FOND}`), COL = ['#7CF0A0', '#FF9FD6', '#FFD23F', '#FFA766'];
    const btn = (d, t, no, c) => `<button type="button" class="rg-mini ${c || ''}" style="padding:8px 12px" ${d} ${no ? 'disabled' : ''}>${t}</button>`;
    function line(o, b, cur) {
      const T = task(o), dn = st().dn.includes(o.id); return `<li class="rg-row" style="border-left:5px solid ${COL[o.f]}"><span class="grow"><span class="nm">${dn ? '✔ ' : ''}${T.name} <small style="color:${COL[o.f]};white-space:nowrap">${NN(o.f)} 견제</small></span><span class="ds" style="color:#FFF4D0">「${T.ask}」</span><span class="ds"><b style="color:#FFE98A">할 일</b> ${T.step.map(stepTxt).join(' → ')}<br><b style="color:#9AE6FF">곳</b> ${at(o)}<br><b style="color:#FFD23F">상</b> ${F(gold(o))} G, 경험치, ${gain(o)}</span>${dn && !cur ? '<span class="ds"><b style="color:#7CF0A0">해냈어요. 다음 부탁을 기다려 주세요</b></span>' : ''}</span>${dn && !cur ? '' : b}</li>`;
    }
    const curHtml = () => { const o = st().on; return o ? `<h4>지금 맡은 일</h4><ul class="rg-list">${line(o, o.fin ? btn('data-rvfin', '다시<br>알리기', busy) : btn('data-rvdrop', '그만<br>두기', false, 'ghost'), true)}</ul><p class="sub">${o.fin ? '일은 끝냈는데 소식을 전하지 못했어요. 다시 알리기를 눌러 주세요.' : '적힌 사냥터에 가면 바로 시작돼요. 혼자 있을 때 할 수 있어요.'}</p>` : ''; };
    const HD = { K: ['왕의 밀명', n => `${NN(n)}의 ${jo(KING(n), '이', '가')} 다른 나라를 견제하려고 은밀히 내린 명이에요.`], C: ['이웃 나라가 걱정이에요', () => '이장이 이웃 나라의 움직임을 걱정하고 있어요.'], G: ['경쟁 상단 견제하기', () => '행수가 다른 나라 상단을 앞지르고 싶어 해요.'] };
    function html(k, src) {
      window.GoRPGDeed.load().then(d => { if (d !== html.seen) { html.seen = d; X.redraw(['castle', 'chief', 'gask']); } }); if (!on()) return ''; const L = offers(U.W(), k, String(src), S()), r = st(), u = used(), full = u >= CFG.DAY, o0 = r.on; if (!L.length) return curHtml();
      return `${curHtml()}<h4>${HD[k][0]} <small style="color:#9AE6FF">오늘 ${u}/${CFG.DAY}번 · ${U.left(FO.T0 + (today() + 1) * FO.HD * 3600e3)} 뒤에 바뀌어요</small></h4><p class="sub">${HD[k][1](L[0].n)} 해낼 때마다 두 나라 사이가 조금 멀어져요. 사이가 많이 나빠지면 무역이 끊기고 전쟁이 날 수 있어요.</p><ul class="rg-list">${L.filter(o => !o0 || o0.id !== o.id).map(o => line(o, btn(`data-rvtake="${o.id}"`, '맡기', !!o0 || full))).join('')}</ul>${full ? '<p class="sub"><b style="color:#FFB36B">오늘 할 수 있는 만큼 다 했어요. 게임 하루(실제 6시간)가 지나면 또 맡을 수 있어요.</b></p>' : o0 ? '<p class="sub"><b style="color:#FFB36B">한 번에 하나씩 맡을 수 있어요.</b></p>' : ''}`;
    }
    /* ---------- 들판에서 하기 ---------- */
    function run(o) {
      const T = task(o), c = T.c, hired = T.x.hired && c.f !== 0, L = foes(c); quest.run(Object.assign({}, T.x, {
        name: T.name, end: T.end, npc: [HD[o.k][0]], step: T.step, bossK: CFG.BOSS, foe: b => (hired ? BY[o.map].foe && BY[o.map].foe[0] ? Object.assign({}, BY[o.map].foe[0]) : Object.assign({}, L[0]) : b ? Object.assign({}, L[L.length - 1], { name: hName(c), h: 92 }) : L[Math.floor(Math.random() * L.length)]), bossName: hName(c),
        done: () => { o.fin = 1; X.dirty(); report(); }
      })); G.title = { t: 0, text: T.name, sub: `${HD[o.k][0]} · ${NN(o.f)} 견제` };
    }
    async function report() {
      const r0 = st(), o = r0.on; if (!o || !o.fin || busy) return; busy = true; let r = null; try { r = await U.call('rpg_rival_done', { p_k: o.k, p_s: String(o.src), p_f: o.f }, () => loc.done(o.k, String(o.src), o.f)); } catch (e) { r = null; }
      busy = false; if (!r) { retry = 30; X.say('해낸 소식을 아직 전하지 못했어요. 잠시 뒤에 다시 알릴게요', 4); return; } const q = st(); if (!q.on || q.on.id !== o.id) return; q.on = null; q.dn = q.dn.concat(o.id).slice(-60); const W = U.W(), T = task(o), g = gold(o), t = Math.min(8, Math.floor(S().lv / 10)) + 1, D0 = window.GoRPGDeed.D();
      S().gold += g; X.exp(Math.round(D.F.monExp(rec(o)) * CFG.EXPN)); X.item('hp' + t, CFG.POT); X.item('mp' + t, CFG.POT); if (D0.d) D0.d.rv = r.no ? CFG.DAY : r.c; let more = '';
      if (!r.no) { if (r.rel != null && W.dm) W.dm.rel[DM.pairOf(o.n, o.f)] = r.rel; if (r.merit) { (W.merit = W.merit || {})[r.n] = r.merit; more = ` · ${NN(r.n)} 공로 ${r.merit}`; } if (o.k === 'C') { U.townFond(o.src, CFG.VF); more = ` · ${o.V} 친분 +${CFG.VF}`; } if (r.fond != null) { U.guildFond(+o.src, r.fond); more = ` · ${GL[+o.src].name} 친분 ${r.fond}`; } }
      G.title = { t: 0, text: T.end, sub: `${T.name} · ${jo(NN(o.n), '과', '와')} ${NN(o.f)} 사이가 조금 멀어졌어요` }; X.Fx.levelUp(G.px, G.py); X.float(G.px, G.py - 80, `+${F(g)} G`, '#FFE45C', true); X.say(`상금 ${F(g)} G${more}`, 5); X.dirty();
    }
    function tick(dt) {
      const r = quest && G.map && !G.room && !G.duel ? st() : null, o = r && r.on; if (!o) return; if (o.fin) { if ((retry -= dt) <= 0) { retry = 30; report(); } return; }
      const M = G.map.M; if (M.id !== D.sid(o.map) || M.hell || !U.okField()) { wait = 1.5; tellMap = null; return; } if (X.sync()) { if (tellMap !== G.map) { tellMap = G.map; X.say('맡은 일은 혼자 있을 때 할 수 있어요', 4); } return; } if (G.dead || quest.busy() || (wait -= dt) > 0) return; wait = 2.5; run(o);
    }
    function click(d) {
      if (d.rvtake) { const r = st(), [, k, src] = d.rvtake.split('|'), o = offers(U.W(), k, src, S()).find(x => x.id === d.rvtake); if (r.on) return true; if (!o || r.dn.includes(o.id) || used() >= CFG.DAY) { X.redraw(['castle', 'chief', 'gask']); return true; } r.on = o; wait = 1; X.dirty(); X.say(`「${task(o).name}」을 맡았어요. ${at(o)}에 가 주세요`, 5); X.redraw(['castle', 'chief', 'gask', 'world']); return true; }
      if ('rvdrop' in d) { const r = st(); if (r.on && !r.on.fin) { r.on = null; if (quest && quest.stop) quest.stop(); X.dirty(); X.say('맡은 일을 내려놓았어요', 3); } X.redraw(['castle', 'chief', 'gask', 'world']); return true; }
      if ('rvfin' in d) { report().then(() => X.redraw(['castle', 'chief', 'gask', 'world'])); return true; } return false;
    }
    const FN = { rv: q => [`모험가 ${U.esc(q[2])} 님이 ${NN(q[3]) || '이웃 나라'}의 움직임을 막아 주었어요`, '마을 사람들이 한시름 놓았어요'] };
    return { html, curHtml, tick, click, FN, link: q => { quest = q; }, on, cur: () => st().on };
  }
  window.GoRPGRival = { CFG, KIND, offers, task, stepTxt, loc, engine, BORDER };
})();
