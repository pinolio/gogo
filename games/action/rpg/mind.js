/* =========================================================
 * skillcom RPG — AI 가 다스리는 왕 · 이장 · 요괴왕과, 오래 남는 전쟁과 흥망 (선생님 2027-01-02 「왕,이장,요괴왕을 진짜 ai로 변경해보자」 「유료는 하지마」 「추천대로」)
 *  rift.js · life.js 다음, guildui.js 앞에서 부를 것
 *
 *  AI   : 게임 하루(실제 6시간)마다 서버 함수(Edge Function world-ai)가 세상의 숫자를 무료 AI 에게 보내고 답을 받음. 사람의 글과 별명은 보내지 않음
 *         왕 넷 = 명령 셋까지 · 외교 · 교지 글 / 요괴왕 = 계략 · 노릴 곳 · 으름장 / 이장 = 하루에 열두 마을씩 돌아가며 할 일
 *         고를 수 있는 것 안에서만 고르고(서버 rpg_ai_put 이 거름), 답이 없으면 king.js · demon.js 의 규칙이 그대로 다스림
 *  받는 것: W.ai = { on, p: { k0~k3, d, 마을번호 } } · W.ft = { r 마을 번성 단계, o 점령 [마을, 본디 나라, 점령한 나라, 시작 날, 끝나는 날, 거둔 돈], s 비석 [마을, 종류, 때, 값들] }
 *  이 기기의 세상(체험 모드)에는 AI 와 점령이 없음
 *  ※ 서버 글 = gogo-work 작업도구/rpg_mind_v21_body.sql · 작업도구/world-ai/index.ts
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, FO = window.GoRPGFolk, IMG = 'games/action/rpg/img/v79/', nn = i => (FO.NAT[i] || FO.NAT[0])[1];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const SIGN = [['향약 펴기', '#D8FF8A', '민심이 가장 낮은 마을의 백성을 달래요'], ['자유 시장 열기', '#FFD0F0', '가장 가난한 마을에 장터 밑천을 보내요'], ['둔전 일구기', '#FFE9A8', '곡식이 가장 적은 마을에 군량을 풀어요'], ['마시 열기', '#9AE6FF', '사이가 나쁜 나라와 말 시장을 열어요']];
  const RANK = [['쇠락', '#FF9A8A', '사람이 떠나고 있어요'], ['보통', '#FFD23F', '살림이 고만고만해요'], ['번성', '#7CF0A0', '사람이 모여들고 있어요'], ['크게 번성', '#8FE3FF', '소문을 듣고 먼 곳에서도 찾아와요']];
  const FACE = ['gw_scholar.png', 'npc_jp4.webp', 'npc_cn4.webp', 'npc_ju4.webp'], FAC = { w: '일터', m: '시장', g: '치안', f: '대장간' };
  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { W, row, vName, jo, ro, F, ago, left }
    const { row, vName, jo, ro, F } = U, W = () => U.W(), P = k => (((W() || {}).ai || {}).p || {})[k] || null, ft = () => (W() || {}).ft || {}, today = () => FO.dayNo(Date.now()), on = () => !!((W() || {}).ai || {}).on;
    const occ = v => (ft().o || []).find(o => o[0] === v) || null, rank = v => { const r = (ft().r || {})[v]; return r == null ? 1 : r; }, big = (t, c) => `<b style="flex:none;width:76px;text-align:center;font-size:17px;color:${c}">${t}</b>`;
    const quote = t => `<span style="color:#FFF4D0">「${esc(t)}」</span>`, badge = () => (on() ? ' <small style="color:#7CF0A0;white-space:nowrap">AI가 직접 생각해요</small>' : ''), king = i => `${nn(i)}의 ${FO.NAT[i][2]}`;
    /* ---------- 왕의 생각 ---------- */
    function kingHtml(i) {
      const a = P('k' + i); if (!a || !a.think) return ''; const d = Object.entries(a.dip || {})[0];
      return `<ul class="rg-list"><li class="rg-row" style="border-left:5px solid #FFD23F"><span class="grow"><span class="nm">${king(i)}의 생각${badge()}</span><span class="ds">${quote(a.think)}</span>${a.goal ? `<span class="ds"><b style="color:#FFD23F">품은 뜻</b> ${esc(a.goal)}</span>` : ''}${d ? `<span class="ds"><b style="color:#8FE3FF">외교</b> ${jo(nn(+d[0]), '과', '와')} ${d[1] === 'warm' ? '가까이 지내려고 사신과 선물을 보내요' : '거리를 두고 국경을 단단히 해요'}</span>` : ''}</span></li></ul>`;
    }
    function demonHtml() { const a = P('d'); if (!a || !(a.think || a.say)) return ''; return `<ul class="rg-list"><li class="rg-row" style="border-left:5px solid #C78BFF"><span class="grow"><span class="nm">요괴왕의 속셈${badge()}</span><span class="ds">${quote(a.think || a.say)}</span></span></li></ul>`; }
    /* ---------- 이장의 결정 ---------- */
    const ACT = { build: a => `마을 돈으로 ${jo(FAC[a.f] || '시설', '을', '를')} ${a.q || ''}단계로 올렸어요`, patrol: () => '마을 사람을 모아 둘레 길의 요괴를 쫓았어요', grain: a => `이웃 마을에서 곡식 ${F(a.q || 0)}섬을 사 왔어요`, feast: () => '작은 잔치를 열어 마을 사람들을 달랬어요', save: () => '오늘은 돈을 아끼고 지켜보기로 했어요' };
    /* ---------- 이장 댁: 결정 · 번성 · 점령 · 비석 ---------- */
    const STONE = { V: a => ['승전비', `${jo(nn(a[0]), '과', '와')} 싸운 전쟁에서 이긴 것을 새겼어요`], M: a => ['위령비', `${nn(a[0])}의 군사에게 마을을 내준 날, 쓰러진 사람들을 기려요`], I: a => ['호국비', `요괴왕의 군세 ${F(a[0])}마리를 막아 낸 것을 새겼어요${a[1] ? ` · 함께한 모험가 ${a[1]}명` : ''}`] };
    const stones = v => (ft().s || []).filter(s => s[0] === v && STONE[s[1]]);
    function townHtml(V) {
      const a = P(V.id), o = occ(V.id), r = RANK[rank(V.id)], st = stones(V.id), d = today(); let h = '';
      if (o) h += `<ul class="rg-list">${row(big('점령', '#FF9A8A'), `${nn(o[2])}의 깃발이 걸려 있어요`, `전쟁에서 진 ${nn(o[1])}의 국경 마을이에요 · 게임 날짜로 ${Math.max(0, o[4] - d)}일 뒤에 돌려받아요 · 지금까지 ${F(o[5])} G를 빼앗겼어요`)}</ul>`;
      if (a && ACT[a.act]) h += `<ul class="rg-list"><li class="rg-row" style="border-left:5px solid #7CF0A0"><span class="grow"><span class="nm">이장의 결정${badge()}</span>${a.say ? `<span class="ds">${quote(a.say)}</span>` : ''}<span class="ds">${ACT[a.act](a)} · ${d - a.d ? `게임 날짜로 ${d - a.d}일 전` : '오늘'}</span></span></li></ul>`;
      if (W().ft) h += `<ul class="rg-list">${row(big(r[0], r[1]), '마을의 흥망', `${r[2]} · 민심, 곡식, 시설이 좋으면 천천히 번성해요`)}${st.slice(0, 3).map(s => { const t = STONE[s[1]](s[3]); return row(big(t[0], '#FFE9A8'), t[1], U.ago(s[2])); }).join('')}</ul>`;
      return h;
    }
    /* ---------- 나라 살림: 빼앗긴 마을과 빼앗은 마을 · 번성한 마을 ---------- */
    function natHtml(i) {
      const O = (ft().o || []).filter(o => o[1] === i || o[2] === i), R = Object.entries(ft().r || {}).filter(([v]) => VL.BY[v] && FO.natOf(VL.BY[v]) === i), up = R.filter(q => q[1] >= 2).sort((a, b) => b[1] - a[1]), dn = R.filter(q => q[1] === 0), list = L => L.slice(0, 4).map(q => vName(q[0])).join(', ') + (L.length > 4 ? ` 등 ${L.length}곳` : ''); if (!O.length && !R.length) return '';
      return O.map(o => row(big(o[1] === i ? '빼앗김' : '점령', o[1] === i ? '#FF9A8A' : '#7CF0A0'), `${nn(o[1])} ${vName(o[0])}`, `${jo(nn(o[2]), '이', '가')} 전쟁에서 이겨 다스려요 · 게임 날짜로 ${Math.max(0, o[4] - today())}일 뒤에 돌아와요`)).join('') + (up.length || dn.length ? row(big('흥망', '#FFD23F'), up.length ? `번성하는 마을 <small style="color:#7CF0A0">${list(up)}</small>` : '아직 번성한 마을이 없어요', dn.length ? `쇠락하는 마을 ${list(dn)}` : '쇠락하는 마을은 없어요') : '');
    }
    /* ---------- 마을에 선 것: 점령한 나라의 군사 · 비석 ---------- */
    const MAN = [['npc_guard', '조선 군사'], ['npc_jp2', '일본 군사'], ['jo_militia', '명나라 군사'], ['rs_ju0', '건주여진 군사']];
    function defs(V) {
      const o = occ(V.id), out = []; if (o) { const [img, nm] = MAN[o[2]]; out.push({ name: nm, img, h: 68, color: '#FF9A8A', nearSay: `이 마을은 지금 ${nn(o[2])}의 것이다.`, lines: [`전쟁에서 이겨 이곳을 맡았다. ${Math.max(0, o[4] - today())}일 뒤면 돌아간다.`, '세금만 잘 내면 해치지 않는다.'] }, { name: '빼앗긴 마을의 어른', img: ['npc_vil3', 'npc_jp2', 'npc_cn4', 'npc_ju4'][o[1]], h: 64, color: '#FFE0A0', nearSay: `우리 ${nn(o[1])} 깃발이 다시 걸릴 날이 오겠지…`, lines: ['싸움은 나라가 하고, 고생은 백성이 한다네.'] }); }
      const s = stones(V.id)[0]; if (s) { const t = STONE[s[1]](s[3]); out.push({ name: t[0], img: 'gw_stele', h: 92, still: true, color: '#FFE9A8', nearSay: `${t[0]}: ${t[1]}`, lines: [t[1]] }); } return out;
    }
    let seen = ''; function enter(V) { const o = occ(V.id); if (o && seen !== V.id + o[3]) { seen = V.id + o[3]; G0().title = { t: 0, text: `${nn(o[2])}에 점령된 ${V.name}`, sub: `게임 날짜로 ${Math.max(0, o[4] - today())}일 뒤에 ${ro(nn(o[1]))} 돌아와요` }; } } const G0 = () => X.G;
    const FN = { am: q => [`이장이 정했어요: ${(ACT[q[2]] || (() => '마을 일을 살폈어요'))({ f: q[3], q: q[4] })}`, ''], oc: q => [`전쟁에서 져 ${nn(q[2])}에 점령되었어요`, '게임 날짜로 서른 날 뒤에 돌아와요'], ob: q => [`${nn(q[2])}의 군사가 물러가고 마을이 돌아왔어요`, '온 마을이 기뻐해요'], fr: q => [`마을이 ${q[2] > q[3] ? '살아나' : '기울어'} ${jo(RANK[q[2]][0], '이', '가')} 되었어요`, RANK[q[2]][2]] };
    const NN = { oc: q => `${jo(nn(q[3]), '과', '와')} 싸운 전쟁에서 져 ${jo(vName(q[2]), '을', '를')} 빼앗겼어요`, ow: q => `${nn(q[3])}의 ${jo(vName(q[2]), '을', '를')} 점령했어요`, ob: q => `${jo(vName(q[2]), '을', '를')} ${nn(q[3])}에게서 돌려받았어요` };
    return { kingHtml, demonHtml, townHtml, natHtml, defs, enter, FN, NN, P, occ, rank, on };
  }
  window.GoRPGMind = { SIGN, RANK, FACE, IMG, esc, engine };
})();
