/* =========================================================
 * skillcom RPG — 마을 사람의 기억과 사이 (선생님 2027-01-02 「추천대로」)
 *  life.js 다음, townsfolk.js 앞에서 부를 것
 *
 *  사이 : 한집에 사는 식구 · 벗 · 다툰 사이 · 화해한 사이. 마을과 번호와 달력으로 셈하는 정해진 우연이라 서버에 적지 않음 (누가 가도 같은 사이). 게임 예순 날(실제 보름)마다 바뀜
 *         다툰 두 사람은 다음 철에는 꼭 화해함
 *  기억 : 모험가가 한 일을 마을마다 여섯 가지까지 S.tw.mm 에 적음 [종류 h 도움 · b 큰 도움 · x 습격, 겪은 사람 번호, 게임 날]. 작은 도움은 30일, 습격은 60일, 큰 도움은 360일 뒤에 잊음
 *         도움받은 사람과 식구 · 벗은 반기고, 그 사람과 다툰 이는 쌀쌀맞음. 습격한 사람에게는 인사를 하지 않음
 *         반기는 사람은 게임 하루에 마을마다 한 번 작은 선물을 줌
 * ========================================================= */
(function () {
  'use strict';
  const LF = window.GoRPGLife, FO = window.GoRPGFolk, VL = window.GoRPGVillage, hash = LF.hash;
  const CFG = { TERM: 60, KEEP: { h: 30, x: 60, b: 360 }, MAX: 6, TOWN: 60, BIG: 10, FOE: 0.34, PAL: 0.72 };
  const WHY = ['빌려 간 쌀을 안 갚아서', '우물 물을 먼저 길으려다', '닭이 남의 밭을 헤집어서', '장터 자리를 두고', '술자리에서 한 말 때문에', '담장을 한 뼘 넘겨 쌓아서', '혼담이 깨져서', '빌려준 낫을 부러뜨려서'];
  const last = a => a.charCodeAt(a.length - 1), bat = a => { const c = last(a) - 0xAC00; return c >= 0 && c < 11172 && c % 28 > 0; }, jo = (a, b, c) => a + (bat(a) ? b : c), nm = p => { const w = p.name.split(' '); return /^(할머니|어르신)$/.test(w[w.length - 1]) ? w.slice(-2).join(' ') : w[w.length - 1]; };
  const day = () => FO.dayNo(Date.now()), adult = p => p.role !== 'kid', monk = p => p.role === 'monk' || /스님|승려|도사|신부/.test(p.name);
  /* ---------- 사이 ---------- */
  function kinOf(a, b) {   // b 는 a 에게 누구인가
    const g = b.age - a.age; if (!adult(a) && !adult(b)) return b.sex ? '누이' : '형제'; if (Math.abs(g) < 15 && a.sex !== b.sex && adult(a) && adult(b)) return b.sex ? '아내' : '남편'; if (g >= 15) return g >= 40 ? (b.sex ? '할머니' : '할아버지') : b.sex ? '어머니' : '아버지'; if (g <= -15) return g <= -40 ? (b.sex ? '손녀' : '손자') : b.sex ? '딸' : '아들'; return b.sex ? '자매' : '형제';
  }
  function pairs(V, L, e) {   // 한 철의 짝: 어른을 섞어 둘씩. 같은 집이면 짝이 아님
    const vn = VL.VN[V.id] || 0, A = L.filter(adult).map(p => [hash(vn * 131 + p.i * 7 + e * 977, 5200), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]), out = [];
    for (let i = 0; i + 1 < A.length; i += 2) { const a = A[i], b = A[i + 1]; if (a.home === b.home) continue; const h = hash(vn * 17 + a.i * 31 + e * 53, 5300); out.push({ a, b, k: h < CFG.FOE ? 'foe' : h > CFG.PAL ? 'pal' : '', why: WHY[Math.floor(hash(vn + a.i + e * 11, 5400) * WHY.length)] }); } return out;
  }
  const memo = new Map();
  function of(V, L) {   // L = townsfolk.js people()
    const vn = VL.VN[V.id] || 0, e = Math.floor((day() + vn * 7) / CFG.TERM), key = V.id + '|' + e + '|' + L.length; if (memo.has(key)) return memo.get(key); const T = L.map(() => ({ kin: [], pal: [], foe: [], mend: [] }));
    L.forEach(a => L.forEach(b => { if (a !== b && a.home === b.home && !monk(a) && !monk(b)) T[a.i].kin.push([b.i, kinOf(a, b)]); }));
    pairs(V, L, e - 1).forEach(q => { if (q.k === 'foe') { T[q.a.i].mend.push([q.b.i, q.why]); T[q.b.i].mend.push([q.a.i, q.why]); } });
    pairs(V, L, e).forEach(q => { if (!q.k || T[q.a.i].mend.some(m => m[0] === q.b.i)) return; T[q.a.i][q.k].push([q.b.i, q.why]); T[q.b.i][q.k].push([q.a.i, q.why]); });
    const R = { T, L, by: L, left: CFG.TERM - (day() + vn * 7) % CFG.TERM }; if (memo.size > 24) memo.clear(); memo.set(key, R); return R;
  }
  /* ---------- 기억 ---------- */
  const box = tw => (tw.mm && typeof tw.mm === 'object' && !Array.isArray(tw.mm) ? tw.mm : (tw.mm = {})), live = q => Array.isArray(q) && CFG.KEEP[q[0]] && day() - q[2] < CFG.KEEP[q[0]];
  function remember(tw, v, n, who) {   // alive.js 의 addFond 가 부름. n = 친분이 바뀐 만큼
    if (!tw || !VL.BY[v] || !n || n < 0 && n > -5) return; const B = box(tw), L = (B[v] || []).filter(live), k = n < 0 ? 'x' : n >= CFG.BIG ? 'b' : 'h', d = day(), i = who != null ? who : Math.floor(hash((VL.VN[v] || 0) * 3 + d, 5500 + L.length) * 8);
    if (L[0] && L[0][0] === k && L[0][2] === d) return;   // 같은 날 같은 일은 한 번만
    L.unshift([k, i, d]); B[v] = L.slice(0, CFG.MAX); const all = Object.keys(B); if (all.length > CFG.TOWN) all.sort((a, b) => (B[a][0] || [0, 0, 0])[2] - (B[b][0] || [0, 0, 0])[2]).slice(0, all.length - CFG.TOWN).forEach(x => delete B[x]);
  }
  const mems = (tw, v) => ((tw && tw.mm && tw.mm[v]) || []).filter(live);
  function feel(R, M, p) {   // 이 사람이 모험가를 어떻게 여기나: [마음, 말할 까닭]
    const T = R.T[p.i], A = R.L.filter(adult); if (!M.length || !T) return null; const pick = q => A[q[1] % A.length];
    const X1 = M.find(q => q[0] === 'x'), good = M.filter(q => q[0] !== 'x'); if (X1 && !(good[0] && good[0][0] === 'b' && good[0][2] >= X1[2]) && (pick(X1).i === p.i || p.i % 5 < 3)) return ['x', pick(X1).i === p.i ? 'self' : 'hear', pick(X1)];
    for (const q of good) { const o = pick(q); if (o.i === p.i) return [q[0], 'self', o]; const k = T.kin.find(x => x[0] === o.i); if (k) return [q[0], k[1], o]; if (T.pal.some(x => x[0] === o.i)) return [q[0], 'pal', o]; if (T.foe.some(x => x[0] === o.i)) return ['c', 'foe', o]; } return good.some(q => q[0] === 'b') && p.i % 4 ? ['b', 'hear', pick(good.find(q => q[0] === 'b'))] : null;
  }
  const kid = p => !adult(p);
  function lines(R, M, p) {   // 말풍선에 더할 말 [모험가에 대한 말], [이웃에 대한 말]
    const T = R.T[p.i], f = feel(R, M, p), me = [], us = [], N = i => nm(R.L[i]); if (!T) return [me, us];
    if (f) { const n = nm(f[2]); if (f[0] === 'x') me.push(...(kid(p) ? ['엄마가 저 사람하고 말하지 말랬어요.'] : f[1] === 'self' ? ['당신이 한 짓을 내가 잊을 줄 아시오?', '보부상 짐을 턴 사람 아니오? 가까이 오지 마시오.'] : ['쉿, 짐을 턴 그 모험가라네.', `${jo(n, '이', '가')} 저 사람 때문에 크게 놀랐다오.`]));
      else if (f[0] === 'c') me.push(`${n} 편을 드셨다지요? 흥, 나는 모르는 일이오.`, `${n}에게는 잘해 주고 나는 본체만체하는구려.`);
      else if (f[1] === 'self') me.push(...(f[0] === 'b' ? ['큰 은혜를 입었소. 해가 바뀌어도 잊지 않겠소.', '아이고, 우리 은인이 오셨네!'] : ['지난번에 도와준 일, 잊지 않았소.', '또 왔구려! 덕분에 한시름 놓았다오.']));
      else if (f[1] === 'pal') me.push(`내 벗 ${jo(n, '을', '를')} 도와주었다지요? 나도 고맙소.`, `${n}에게서 이야기 많이 들었소.`); else if (f[1] === 'hear') me.push(...(kid(p) ? ['요괴를 물리친 사람이다! 진짜 세요?'] : [['우리 마을을 구해 준 그 모험가로군!', '자네 이야기로 장터가 떠들썩하네.'], ['요괴를 물리쳤다는 이가 당신이오?', '소문보다 훨씬 듬직하구려.'], ['우리 집에서 밥이라도 한 끼 하고 가시오.', '당신 덕에 밤에 발을 뻗고 잔다오.']][p.i % 3])); else me.push(kid(p) ? `우리 ${f[1]} 도와준 사람이다!` : `우리 ${f[1]} ${jo(n, '을', '를')} 도와주셨다지요? 고맙습니다.`); }
    T.foe.slice(0, 1).forEach(q => us.push(`${N(q[0])} 이야기는 꺼내지도 마시오. ${q[1]} 틀어졌다오.`)); T.mend.slice(0, 1).forEach(q => us.push(`${jo(N(q[0]), '과', '와')} 드디어 화해했다오. ${q[1]} 다투었던 것이 부끄럽소.`)); T.pal.slice(0, 1).forEach(q => us.push(`${jo(N(q[0]), '은', '는')} 둘도 없는 내 벗이라오.`)); T.kin.slice(0, 1).forEach(q => us.push(kid(p) ? `우리 ${q[1]} 이름은 ${N(q[0])}예요.`.replace(/([가-힣])예요/, (m, c) => (bat(c) ? c + '이에요' : m)) : `우리 ${q[1]} ${N(q[0])} 못 보셨소?`)); return [me, us];
  }
  const TALK = { foe: [['흥, 누가 먼저 사과해야 하는지 아시오?', '그건 내가 할 말이오!'], ['내 눈앞에서 비키시오.', '길이 당신 것이오?']], mend: [['그때는 내가 지나쳤소.', '나도 미안했소. 잊읍시다.'], ['이제 다시 얼굴 보고 지냅시다.', '그럽시다. 앓던 이가 빠진 것 같소.']], pal: [['자네 아니면 누가 내 마음을 알겠나.', '허허, 우리 사이에 무슨 말을.'], ['내일 같이 장에 가세.', '좋지! 새벽에 부르러 가겠네.']], kin: [['저녁은 일찍 먹읍시다.', '알았소. 해 지기 전에 들어가리다.'], ['오늘은 무리하지 마시오.', '걱정 마시오. 금방 끝나오.']] };
  function pair(R, a, b) { const T = R.T[a.i]; if (!T) return null; for (const k of ['foe', 'mend', 'pal', 'kin']) if (T[k].some(q => q[0] === b.i)) return TALK[k][Math.floor(Math.random() * TALK[k].length)]; return null; }
  /* ---------- 이장 댁 「마을 사람들」 아래 ---------- */
  function html(V, L, tw, row) {
    if (!L.length) return ''; const R = of(V, L), M = mems(tw, V.id), done = new Set(), O = [], tag = (t, c) => `<b style="flex:none;width:52px;text-align:center;font-size:15px;color:${c}">${t}</b>`, D = { foe: ['다툼', '#FF9A8A', q => `${q[1]} 틀어졌어요`], mend: ['화해', '#8FE3FF', q => `${q[1]} 다투었다가 풀었어요`], pal: ['벗', '#7CF0A0', () => '둘도 없는 사이예요'] };
    for (const k of ['foe', 'mend', 'pal']) { let c = 0; L.forEach(p => R.T[p.i][k].forEach(q => { const id = Math.min(p.i, q[0]) + k + Math.max(p.i, q[0]); if (done.has(id) || c >= 2) return; done.add(id); c++; O.push(row(tag(D[k][0], D[k][1]), `${jo(p.name, '과', '와')} ${L[q[0]].name}`, D[k][2](q))); })); }
    const A = L.filter(adult), me = M.slice(0, 3).map(q => { const p = A[q[1] % A.length], n = CFG.KEEP[q[0]] - (day() - q[2]); return row(tag(q[0] === 'x' ? '원망' : q[0] === 'b' ? '은인' : '고마움', q[0] === 'x' ? '#FF9A8A' : '#FFD23F'), `${jo(p.name, '이', '가')} 나를 기억해요`, `${q[0] === 'x' ? '보부상을 습격한 일로 마을이 수군거려요' : q[0] === 'b' ? '큰 도움을 주어 온 마을이 알아요' : '도와준 일을 식구와 벗에게도 이야기했어요'} · 게임 날짜로 ${n}일 더 기억해요`); });
    return (O.length || me.length) ? `<h4>서로의 사이</h4><ul class="rg-list">${me.join('')}${O.join('')}</ul><p class="sub">사람들의 사이는 게임 날짜로 ${R.left}일 뒤에 바뀌어요. 한 사람을 도우면 그 식구와 벗도 반기고, 다툰 이는 쌀쌀맞게 굴어요.</p>` : '';
  }
  window.GoRPGKin = { CFG, WHY, of, remember, mems, feel, lines, pair, html, nm };
})();
