/* =========================================================
 * skillcom RPG — 부직업 스킬을 배우는 곳 (선생님 2027-01-01 14:27 「스킬은 어디서 배우는게 좋을까」 → 14:38 「이대로해줘」)
 *  첫째 스킬(숙련도 0)은 이장에게 부직업을 받으면 바로 씀. 둘째(20) · 셋째(40)는 그 일을 하는 마을 사람에게 찾아가 배움 (값은 COST · 배우면 부직업을 바꿨다 돌아와도 남음)
 *  약방 = 의원 · 약방 상인 / 대장간 = 대장장이 · 보석 세공사 · 화약장 / 주막 = 요리사 / 잡화상(장터) = 어상
 *  채집꾼(모든 마을) = 사냥꾼 · 갖바치 · 목수 · 수레 장인 / 숨은 스승 = 독살 암살자 · 맹수 조련사 · 부적 도사 · 해적 (나라마다 마을 세 곳의 뒷골목과 도적 소굴, 어느 마을인지는 주막에서 소문으로)
 *  채집꾼과 숨은 스승은 그 부직업을 가진 사람에게만 보임
 *  subskill.js · folk.js 다음, alive.js · game.js 앞에 부를 것 (서버 SQL 없음 · 배운 것 = S.sj.ln)
 * ========================================================= */
(function () {
  'use strict';
  const SJ = window.GoRPGSubJob, SB = window.GoRPGSubSkill, FO = window.GoRPGFolk, VL = window.GoRPGVillage, KR = window.GoRPGData.KOREA;
  const PLACE = { herb0: 'potion', herb1: 'potion', ore0: 'forge', ore1: 'forge', ore2: 'forge', fish0: 'inn', fish1: 'shop', hunt0: 'folk', hunt1: 'folk', wood0: 'folk', wood1: 'folk', herb2: 'dark', hunt2: 'dark', wood2: 'dark', fish2: 'dark' }, DARK = Object.keys(PLACE).filter(k => PLACE[k] === 'dark');
  const WHERE = { potion: '마을 약방', forge: '마을 대장간', inn: '마을 주막', shop: '마을 잡화상', folk: '마을의 채집꾼', dark: '뒷골목의 숨은 스승' };
  const HOWTO = { potion: '마을 약방의 「부직업 스킬」에서 배워요.', forge: '마을 대장간의 「부직업 스킬」에서 배워요. 아주 작은 마을에는 대장간이 없어요.', inn: '마을 주막(찻집, 객잔, 젖차 집)의 「부직업 스킬」에서 배워요.', shop: '마을 잡화상의 「부직업 스킬」에서 배워요.', folk: '어느 마을에나 있는 솜씨 좋은 채집꾼에게 배워요.', dark: '나라마다 마을 세 곳의 뒷골목에 숨은 스승이 있어요. 어느 마을인지는 주막의 「뒷골목 소문」에서 들을 수 있어요. 도적 소굴에서도 만날 수 있어요.' };
  const COST = { 20: 5000, 40: 15000 }, costOf = d => COST[d.need] || 0, FM = n => Math.round(n).toLocaleString('ko-KR');   // 배우는 값 (선생님 2027-01-01 「알아서 적절히」): 다른 기본 스킬 값(Lv.50 3,780 G, Lv.100 15,030 G)과 같은 자
  const cur = S => (S.sj && S.sj.on && S.sj.on[0]) || '', placeOf = k => PLACE[k] || '', here = (S, p) => (placeOf(cur(S)) === p ? cur(S) : '');
  const mine = k => SB.LIST.filter(d => d.k === k), ready = (S, k) => mine(k).filter(d => SJ.lv(S, k) >= d.need && !SB.has(S, d.id));
  /* ---------- 숨은 스승이 있는 마을: 나라마다 낮은 · 중간 · 높은 고장에 하나씩, 직업끼리 겹치지 않게 (늘 같은 곳) ---------- */
  const SPOT = {}; let made = false;
  function spots(n, k) {
    if (!made) { made = true; const h = (V, j) => { const x = Math.sin((VL.VN[V.id] + 1) * 12.9898 + j * 78.233) * 43758.5453; return x - Math.floor(x); };
      FO.NAT.forEach((_, i) => { const L = KR.VIL.filter(V => FO.natOf(V) === i).sort((a, b) => KR.lv0(a) - KR.lv0(b) || VL.VN[a.id] - VL.VN[b.id]), used = new Set(), z = L.length / 3; DARK.forEach((q, j) => { SPOT[i + q] = [0, 1, 2].map(b => { const V = L.slice(Math.floor(b * z), Math.floor((b + 1) * z)).filter(v => !used.has(v.id)).sort((a, c) => h(a, j) - h(c, j))[0]; if (V) used.add(V.id); return V; }).filter(Boolean); }); }); }
    return SPOT[n + k] || [];
  }
  /* ---------- 마을에 서는 사람 ---------- */
  const FOLK = { hunt: [['솜씨 좋은 사냥꾼', ['tf_kr24', 'tf_jp24', 'tf_cn24', 'tf_cn24'], '짐승을 쫓는 일이라면 내게 배우시오.']], wood: [['솜씨 좋은 나무꾼', ['tf_kr13', 'tf_jp13', 'tf_cn13', 'tf_cn13'], '나무를 다루는 일이라면 내게 배우시오.']] };
  const SHADE = { herb2: ['독을 다루는 그림자', '쉿. 독침 쓰는 법이 궁금한가?'], hunt2: ['짐승을 부리는 그림자', '쉿. 짐승의 말을 듣고 싶은가?'], wood2: ['부적을 쓰는 그림자', '쉿. 도깨비를 부르고 싶은가?'], fish2: ['외눈의 늙은 해적', '쉿. 바다 사내의 기술이 궁금한가?'] }, SIMG = ['npc_vil4', 'sg_ninja', 'npc_cn2', 'rs_ju0'];
  const shade = (k, n) => ({ key: 'sjt', hid: 1, name: SHADE[k][0], img: SIMG[n], h: 66, color: '#C9A0FF', lines: [SHADE[k][1]], hello: [SHADE[k][1]], nearSay: SHADE[k][1] });
  function defs(S, V) {
    const k = cur(S), n = FO.natOf(V), p = placeOf(k); if (p === 'folk') { const f = FOLK[k.slice(0, -1)][0]; return [{ key: 'sjt', name: f[0], img: f[1][n], h: 66, color: '#7CF0A0', lines: [f[2]], hello: [f[2]], nearSay: f[2] }]; }
    return p === 'dark' && spots(n, k).some(v => v.id === V.id) ? [shade(k, n)] : [];
  }
  const den = (S, n) => (placeOf(cur(S)) === 'dark' ? shade(cur(S), n) : null);
  /* ---------- 창 ---------- */
  function html(S, p) {
    const k = here(S, p), j = k && SJ.jobOf(k); if (!j) return '<p class="sub">여기에서는 지금 부직업의 스킬을 배울 수 없어요.</p>'; const n = SJ.lv(S, k), col = SJ.PATH[j.p][1];
    return `<div class="rg-sj"><p class="sub"><b style="color:${col}">${j.J.n} 숙련도 ${n}</b> · 가진 골드 ${FM(S.gold)} G<br>한 번 배운 스킬은 부직업을 바꿨다가 돌아와도 남아 있어서 값을 다시 내지 않아요.</p><ul class="rg-list">${mine(k).map(d => { const has = SB.has(S, d.id), ok = n >= d.need; return `<li class="rg-row"><img src="${SB.url(d.id)}" alt="" style="width:46px;height:46px;border-radius:9px;border:2px solid ${d.col};flex:none"><span class="grow"><span class="nm">${d.name}</span><span class="ds">${d.desc}<br><b style="color:#9CE8FF">${SB.txt(d)}</b></span></span>${has ? '<span class="rg-mini on">배웠어요</span>' : `<button type="button" class="rg-mini" data-sjlearn="${d.id}" ${ok && S.gold >= costOf(d) ? '' : 'disabled'}>${ok ? `배우기<br>${FM(costOf(d))} G` : `숙련도<br>${d.need}부터`}</button>`}</li>`; }).join('')}</ul></div>`;
  }
  // 주막의 「뒷골목 소문」: 이 나라에서 숨은 스승이 있는 마을
  function rumor(S, V) { const k = here(S, 'dark'); if (!k) return ''; const L = spots(FO.natOf(V), k), me = L.some(v => v.id === V.id); return `<p class="sub">${me ? '<b style="color:#C9A0FF">바로 이 마을 뒷골목</b>에서 수상한 사람을 봤다는 사람이 있어요. 장터에서 먼 구석을 살펴보세요.' : '수상한 사람이 이런 마을의 뒷골목에 드나든다고 해요. 장터에서 먼 구석을 살펴보세요.'}</p><ul class="rg-list">${L.map(v => `<li class="rg-row"><span class="grow"><span class="nm" style="color:#C9A0FF">${v.name}</span><span class="ds">${SHADE[k][0]} · 둘레 사냥터 Lv.${KR.lv0(v)}부터</span></span>${v.id === V.id ? '<span class="rg-mini on">이 마을</span>' : ''}</li>`).join('')}</ul><p class="sub">도적 소굴이 생긴 사냥터에서도 만날 수 있어요.</p>`; }
  // 주막에 더하는 단추 · 가게 창에 더하는 단추
  const tab = (S, p) => (here(S, p) ? [['sj', `${ready(S, cur(S)).length ? '❗ ' : ''}부직업 스킬`]] : p === 'inn' && here(S, 'dark') ? [['sj', '뒷골목 소문']] : []), innHtml = (S, V) => (here(S, 'inn') ? html(S, 'inn') : rumor(S, V));
  const pane = S => html(S, here(S, 'folk') ? 'folk' : 'dark');
  // 배우기: 지금 열린 창이 그 부직업을 가르치는 곳일 때만
  function learn(S, id, at) { const d = SB.BY[id]; if (!d || d.mj || d.k !== cur(S) || SB.has(S, id) || SJ.lv(S, d.k) < d.need || S.gold < costOf(d)) return false; const p = placeOf(d.k); if (at !== (p === 'folk' || p === 'dark' ? 'sjt' : p)) return false; S.gold -= costOf(d); (S.sj.ln = S.sj.ln || []).push(id); return true; }
  window.GoRPGTeach = { COST, FM, PLACE, WHERE, HOWTO, placeOf, spots, defs, den, html, tab, innHtml, pane, ready, learn };
})();
