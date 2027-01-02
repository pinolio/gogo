/* =========================================================
 * skillcom RPG — 세상 연대기: 달마다 한 장씩 쓰는 역사책 · 한 해는 시간 띠 (선생님 2026-12-30 「역사책 + 한 해는 시간 띠」)
 *  paper.js 다음, guildui.js 앞에서 부를 것 · 세상 소식 창의 「세상 연대기」와 세 수도의 사관이 엶
 *
 *  적는 일 : 큰일만 한 줄씩(침공 · 첫 균열 · 전쟁 · 동맹 · 민란 · 새 이장 · 어사 · 비무 대회 · 공사). 균열은 게임 하루에 11번쯤 열려 달마다 수만 셈
 *  달 번호 : mon = 0 이 첫해 1월 (한 달 = 게임 30일 = 실제 7일 반, 한 해 = 실제 90일)
 *  한 줄   : [때, 종류, 마을, 나라, 무게, 값들, 별명]
 *  서버 함수: rpg_annal_get · rpg_annal_year · rpg_annal_my = gogo-work 작업도구/rpg_annal_v14_run.sql (모으는 셈은 아래 collect 와 같음)
 *  종류를 더할 때: 서버의 rpg_annal_step 에 옮겨 적는 줄 + 아래 KIND 에 한 줄
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, FO = window.GoRPGFolk, KR = window.GoRPGData.KOREA, H = 3600e3, ML = 30 * 6 * H, T0 = FO.T0, IMG = 'games/action/rpg/img/v79/';
  const CFG = { KEEP: 24, SHOW: 7, RV: 60 };   // 체험 모드에 남기는 달 수 · 한 장에 적는 줄 수 · 균열로 줄어든 주민이 이만큼 넘으면 한 줄로
  const monOf = t => Math.floor((t - T0) / ML), dayOf = t => Math.floor((t - T0 - monOf(t) * ML) / (6 * H)) + 1;
  const Hub = () => window.GameHub, live = () => { const h = Hub(); return !!(h && h.mode === 'online' && h._sb && h.user); };
  let ok = true;
  async function call(fn, arg, back) {
    if (!live()) return back(); if (!ok) return null; const { data, error } = await Hub()._sb.rpc(fn, arg);
    if (error) { if (/schema cache|does not exist/i.test(error.message || '')) { ok = false; return null; } throw new Error(error.message || '연대기를 펴지 못했어요'); } return data;
  }
  /* ---------- 이 기기의 세상 (체험 모드): 서버의 rpg_annal_step 과 같은 셈 ---------- */
  const loc = {
    collect() {
      const { E, vil, save } = VL.local(), now = Date.now(), c = monOf(now), A = E.an || (E.an = { e: {}, m: {}, r: {} }), add = (uk, e) => { if (!A.e[uk]) A.e[uk] = e; }, nat = v => FO.natOf(VL.BY[v]);
      const dm = E.dm || {}, rf = E.rf || {}, R = rf.raid || [];
      (dm.inv || []).forEach(i => { if (i.ok != null) add('I' + i.id, [i.till, 'I', i.v, i.n, i.ok ? 70 : 90, [i.ok ? 1 : 0, (i.al || []).length, i.hn || 0, i.hunt || 0, i.need], i.hn ? '나' : null]); });
      R.forEach(r => { if (r.ok != null && !A.r[r.id]) A.r[r.id] = [monOf(r.till), r.k, r.v, r.ok ? 1 : 0, Math.round(r.dd || 0), r.till]; });
      if (!A.e.F) { const r = R.filter(x => x.k === 'r').sort((a, b) => a.id - b.id)[0]; if (r) add('F', [r.at, 'F', r.v, r.n, 55, [], null]); }
      (rf.news || []).forEach(q => { if (q[1] === 'w' || q[1] === 'p') add(q[1] + q[0], [q[0], q[1].toUpperCase(), null, null, q[1] === 'w' ? 95 : 80, q.slice(2), null]); });
      (dm.news || []).forEach(q => { if (q[1] === 'A' || q[1] === 'D' && q[3]) add('D' + q[0] + q[1] + q[2], [q[0], q[1] === 'A' ? 'A' : 'X', null, null, q[1] === 'A' ? 45 : 40, [q[2]], null]); });
      KR.VIL.forEach(V => (vil(V.id).news || []).forEach(q => { const k = { mu: 'U', mE: 'E', mm: 'M', ma: 'G' }[q[1]]; if (k) add(V.id + q[1] + q[0], [q[0], k, V.id, nat(V.id), { U: 75, E: 46, M: 30, G: q[3] ? 35 : 25 }[k], q.slice(2), null]); if (q[1] === 'zw' || q[1] === 'zl' || q[1] === 'zs' && q[2] === 2 && q[3] < 2) add(V.id + q[1] + q[0], [q[0], { zw: 'K', zl: 'L', zs: 'C' }[q[1]], V.id, nat(V.id), q[1] === 'zw' ? (q[2] > 0 ? 52 : 44) : q[1] === 'zl' ? 42 : 50, q.slice(2), q[1] === 'zw' && q[2] > 0 ? '나' : null]); }));
      (E.n || []).forEach((k, n) => (k.news || []).forEach(q => { if (q[1] === 'zD' || q[1] === 'zP') add('N' + n + q[1] + q[0] + q[2], [q[0], q[1] === 'zD' ? 'D' : 'Z', null, n, q[1] === 'zD' ? 65 : 72, q.slice(2), null]); }));
      const T = {}; (E.sc || []).forEach((s, i) => (s.news || []).forEach(q => { if (q[1] === 'W') (T[q[0]] = T[q[0]] || []).push([i, q[2]]); })); Object.keys(T).forEach(t => add('S' + t, [+t, 'S', null, null, 28, T[t], null]));
      (E.o || []).forEach(o => { if (['T', 'R', 'B'].includes(o.k) && o.ok && o.till <= now) add('B' + o.id, [o.till, 'B', o.a, o.n, o.k === 'T' ? 22 : 18, [o.k], null]); });
      for (let m = Math.max(0, c - 1); m <= c; m++) {
        const L = Object.values(A.r).filter(r => r[0] === m), g = L.filter(r => r[1] === 'r'), w = L.filter(r => r[1] === 'w'), V = {}; g.forEach(r => { if (r[3]) return; const o = V[r[2]] || (V[r[2]] = [r[2], 0, 0, 0]); o[1]++; o[2] += r[4]; o[3] = Math.max(o[3], r[5]); });
        const d = A.m[m] || (A.m[m] = {}); d.r = [g.length, g.filter(r => r[3]).length, g.reduce((a, r) => a + (r[3] ? 0 : r[4]), 0)]; d.b = [w.length, w.filter(r => r[3]).length]; d.rv = Object.values(V).sort((a, b) => b[2] - a[2]).slice(0, 5);
        if (m === c) { d.pop = FO.power(E, vil).map(p => Math.round(p.pop)); const Mo = window.GoRPGMood; if (Mo && Mo.of) d.bv = KR.VIL.map(v => [v.id, Math.round(Mo.of(E, v.id).m)]).sort((a, b) => b[1] - a[1])[0]; }
      }
      Object.keys(A.r).forEach(k => { if (A.r[k][0] < c - 1) delete A.r[k]; }); Object.keys(A.e).forEach(k => { if (monOf(A.e[k][0]) < c - CFG.KEEP) delete A.e[k]; }); Object.keys(A.m).forEach(k => { if (+k < c - CFG.KEEP) delete A.m[k]; });
      save(); return { E, A, c };
    },
    hero(E, a, b) { const L = (E.hero || []).filter(h => monOf(h[0]) >= a && monOf(h[0]) < b), n = k => L.filter(h => h[2] === k).length; return L.length ? [['나', n('I'), n('H'), n('A'), n('B'), n('M')]] : []; },
    get(m) { const { E, A, c } = loc.collect(); m = Math.max(0, Math.min(c, m == null ? c : m)); return { mon: m, cur: c, first: Math.min(...Object.keys(A.m).map(Number)), d: A.m[m] || {}, e: Object.values(A.e).filter(e => monOf(e[0]) === m).sort((x, y) => y[4] - x[4]).slice(0, 14), h: loc.hero(E, m, m + 1) }; },
    year(y) {
      const { E, A, c } = loc.collect(), a = y * 12, L = Object.values(A.e).filter(e => monOf(e[0]) >= a && monOf(e[0]) < a + 12), n = {}; L.forEach(e => { const k = e[1] === 'I' ? 'I' + e[5][0] : e[1]; n[k] = (n[k] || 0) + 1; });
      return { y, cur: c, m: Object.keys(A.m).map(Number).filter(m => m >= a && m < a + 12).sort((p, q) => p - q).map(m => [m, A.m[m]]), c: n, e: L.filter(e => e[4] >= 25), h: loc.hero(E, a, a + 12) };
    },
    my() { const { E } = loc.collect(), L = E.hero || [], n = k => L.filter(h => h[2] === k).length; return { n: [n('I'), n('H'), n('A'), n('B'), n('M')], l: L.slice(0, 60).map(h => [h[0], h[2], h[3], h[4], h[5]]), top: [] }; }
  };
  /* ---------- 받아 둔 장 (지난달은 바뀌지 않으므로 오래, 이달은 3분) ---------- */
  const PG = {}, wait = {};
  function page(key, fn, arg, back, then) {
    const o = PG[key]; if (o && Date.now() - o.t < (o.old ? 36e5 : 180e3)) return o;
    if (!wait[key]) { wait[key] = 1; Promise.resolve().then(() => call(fn, arg, back)).then(r => { PG[key] = Object.assign({}, r || {}, { t: Date.now(), none: !r || r.cur == null && !r.n }); }, () => { PG[key] = Object.assign({ none: true }, o || {}, { t: Date.now() - 150e3 }); }).then(() => { delete wait[key]; then(); }); }
    return o || null;
  }

  const CSS = `.an-bk{font-family:'Gowun Batang','Batang','AppleMyungjo',serif;color:#3B2212;display:grid;grid-template-columns:1fr 1fr;background:#5A2A1A;border:3px solid #C79A3C;border-radius:8px;padding:7px;box-shadow:0 6px 18px #0008}
.an-bk *{box-sizing:border-box}.an-pg{background:linear-gradient(90deg,#F7EACB,#F3E1B8);padding:9px 17px 10px;min-height:350px;min-width:0}
.an-pg:first-child{border-radius:5px 0 0 5px;box-shadow:inset -22px 0 24px -18px #8A5A2A99}.an-pg:last-child{border-radius:0 5px 5px 0;box-shadow:inset 22px 0 24px -18px #8A5A2A99}
.an-pg h5{margin:0;font:700 22px/1.3 'Gowun Batang','Batang',serif;color:#3B2212}.an-pg h5 small{font-size:15px;color:#7A4A12}.an-pg h5.s{font-size:18.5px;margin-top:0}.an-pg h5.s:not(:first-child){margin-top:9px}
.an-pg h6{margin:8px 0 2px;font:700 18px/1.35 'Gowun Batang','Batang',serif;color:#8E1F17}.an-pg p{margin:0;font-size:15px;line-height:1.6;color:#3B2212;word-break:keep-all}
.an-sc{height:134px;margin-top:7px;border:2px solid #8A5A2A;border-radius:4px;background:linear-gradient(#E9CF97 0 58%,#C9A263 58%);display:flex;justify-content:space-around;align-items:flex-end;padding:0 6px 9px;overflow:hidden}
.an-sc img{filter:sepia(.45) saturate(.95);max-width:42%;object-fit:contain;object-position:bottom}
.an-pg ul{list-style:none;margin:3px 0 0;padding:0}.an-pg li{display:grid;grid-template-columns:42px 38px 1fr;gap:8px;align-items:start;padding:4.5px 0;border-bottom:1px solid #C9A263;font-size:15px;line-height:1.45;word-break:keep-all}
.an-pg li>b{color:#7A4A12;white-space:nowrap;font-size:14.5px}.an-st{font:700 12.5px/21px 'Gowun Batang','Batang',serif;color:#FFF6DC;text-align:center;border-radius:4px;height:22px}
.an-sa{margin-top:8px;background:#EBCF93;border-left:4px solid #8E1F17;padding:5px 11px;font-size:14.5px;line-height:1.5;display:flex;gap:9px;align-items:center;word-break:keep-all}.an-sa img{height:52px;flex:none}.an-sa b,.an-wh b{color:#8E1F17}
.an-wh{display:flex;gap:10px;align-items:center;padding:4px 0;border-bottom:1px solid #C9A263;font-size:15px;line-height:1.42;word-break:keep-all}.an-wh img{height:46px;width:44px;object-fit:contain;flex:none}.an-wh b{font-size:16.5px}
.an-nu{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:9px}.an-nu div{background:#EBCF93;border-radius:5px;padding:6px 4px;text-align:center;font-size:13.5px}.an-nu b{display:block;font-size:20px;color:#8E1F17}
.an-bar{display:flex;gap:6px;justify-content:center;margin-top:9px;flex-wrap:wrap}.an-bar .on{background:#5BE08A}
.an-ln{overflow-x:auto;border:2px solid #C79A3C;border-radius:8px;background:#101B3C;margin-top:8px}.an-in{min-width:760px;padding:7px 12px 7px 70px}
.an-mo{display:grid;grid-template-columns:repeat(12,1fr);font-size:13.5px;line-height:22px;color:#FFF1C4;text-align:center;font-weight:700}.an-mo button{all:unset;cursor:pointer}.an-mo button:hover,.an-mo button:focus-visible{box-shadow:inset 0 0 0 2px #FFD23F}.an-mo .no{color:#C9D6FF;cursor:default}
.an-ro{position:relative;height:51px;border-top:1px solid #3E5AA0}.an-ro>b{position:absolute;left:-64px;width:58px;text-align:center;line-height:51px;font-size:15px}.an-ro>i{position:absolute;left:0;right:0;top:17px;height:4px;border-radius:2px;opacity:.55}
.an-ev{all:unset;cursor:pointer;position:absolute;top:5px;transform:translateX(-50%);text-align:center;white-space:nowrap}.an-ev b{display:block;margin:auto;width:42px;font-size:13px;line-height:24px;color:#FFFFFF;border:2px solid #FFFFFF;border-radius:14px}.an-ev small{display:block;font-size:12.5px;line-height:17px;color:#FFFFFF}
.an-ev[aria-pressed=true] b,.an-ev:focus-visible b{border-color:#FFD23F;box-shadow:0 0 0 3px #FFD23F88}
@media (max-width:640px){.an-bk{display:block;padding:5px}.an-pg{min-height:0;padding:10px 13px 12px}.an-pg:first-child{border-radius:5px 5px 0 0;box-shadow:none}.an-pg:last-child{border-radius:0 0 5px 5px;box-shadow:none}}`;

  /* ---------- 화면 ---------- */
  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { row, vName, jo, F }
    const { row, vName, jo, F } = U, NT = FO.NAT, nn = i => (NT[i] || NT[0])[1], esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), PAIR = window.GoRPGDemon.PAIR, pn = j => `${jo(nn(PAIR[j][0]), '과', '와')} ${nn(PAIR[j][1])}`, zone = z => { const n = (window.GoRPGLife.ZN || [])[z] || ''; return n || `${nn(Math.floor(z / 2))} 땅`; }, ps = j => PAIR[j].map(nn).join('·'), sect = i => (window.GoRPGSect.LIST[i] || {}).name || '문파';
    let mode = 'm', mon = null, yr = 0, pick = -1, grp = '', css = false;
    const YN = ['첫해', '둘째 해', '셋째 해', '넷째 해', '다섯째 해', '여섯째 해', '일곱째 해', '여덟째 해', '아홉째 해', '열째 해'], yn = y => YN[y] || `${y + 1}번째 해`, mn = m => `${yn(Math.floor(m / 12))} ${m % 12 + 1}월`, redo = () => X.redraw(['world']);
    const WORK = { T: ['성벽과 봉수대', '이', '가'], R: ['저수지', '이', '가'], B: ['다리', '이', '가'] }, wk = k => { const w = WORK[k] || ['공사']; return jo(w[0], '이', '가'); };
    /* 종류마다: 이름표 · 색 · 묶음 · 그림 · 한 줄 [제목, 자세한 글, 시간 띠에 적을 짧은 이름] */
    const SCN = { fire: [['dr_fire_house1.png', 104], ['dr_gate_broken.png', 118], ['dc_charred.png', 84]], win: [['jo_horse.png', 92], ['bld_hanyang.webp', 118], ['jo_spear.png', 88]], war: [['dr_flag.png', 100], ['dr_camp.png', 100], ['dr_cannon.png', 78]], ally: [['npc_vil1.png', 84], ['cn_pavil.webp', 112], ['npc_jp1.webp', 84]], mob: [['npc_vil2.png', 84], ['dr_sign_broken.png', 92], ['npc_vil3.png', 84]], dry: [['env_tG.png', 100], ['dc_drytree.png', 104], ['npc_vil2.png', 84]], sick: [['jo_doctor.png', 96], ['dc_jars.png', 72], ['npc_vil3.png', 84]], calm: [['dc_ginkgo.png', 100], ['bld_hanyang.webp', 112], ['jo_horse.png', 86]] };
    const KIND = {
      I: ['침공', '#A3211A', 'w', e => (e[5][0] ? 'win' : 'fire'), e => { const v = vName(e[2]), [w, al, hn, tn] = e[5]; return [w ? `${v}에서 요괴왕의 군세를 ${al ? '이웃 나라의 원군과 함께 ' : ''}막아 냄` : `${jo(v, '이', '가')} 요괴왕의 군세에 짓밟힘`, `요괴왕의 군세가 ${v}에 쳐들어왔다. ${w ? `군사들이 ${al ? '이웃 나라의 원군과 함께 ' : ''}맞서 싸워 막아 냈다.` : '군사들이 맞섰으나 막지 못해 시설이 무너지고 곡식을 빼앗겼다.'} ${hn ? `모험가 ${hn}명이 달려왔고, ${jo(esc(e[6] || '이름 없는 모험가'), '이', '가')} ${F(tn)}마리를 물리쳐 으뜸이었다.` : '싸우러 온 모험가는 없었다.'}`, v]; }],
      R: ['균열', '#6A2C91', 'w', () => 'fire', e => { const v = vName(e[2]), [n, dd] = e[5]; return [n > 1 ? `${jo(v, '이', '가')} 균열에 ${n}번 무너짐` : `${jo(v, '이', '가')} 균열에 무너짐`, `${v} 들판에 차원의 균열이 ${n > 1 ? '잇달아 ' : ''}열렸다. 군사들이 맞섰으나 막지 못해 주민 ${F(dd)}명이 줄었다.`, v]; }],
      F: ['균열', '#6A2C91', 'w', () => 'fire', e => [`${vName(e[2])} 들판에 첫 차원의 균열이 열림`, `${vName(e[2])} 들판의 하늘이 갈라지고 요괴가 쏟아져 나왔다. 세상에 차원의 균열이 열린 것은 이때가 처음이다.`, vName(e[2])]],
      W: ['전쟁', '#8A1010', 'w', () => 'war', e => [`${jo(nn(e[5][0]), '이', '가')} ${nn(e[5][1])}에 전쟁을 일으킴`, `${jo(nn(e[5][0]), '과', '와')} ${nn(e[5][1])}의 사이가 끝내 벌어져, ${jo(nn(e[5][0]), '이', '가')} 먼저 군사를 일으켰다. 국경 마을마다 진영이 섰다.`, `${nn(e[5][0])}·${nn(e[5][1])}`]],
      P: ['휴전', '#1F6B3A', 'w', () => 'ally', e => { const [a, b, w, g] = e[5]; return [w >= 0 ? `${jo(nn(w), '이', '가')} 전쟁에서 이기고 휴전함` : `${jo(nn(a), '과', '와')} ${nn(b)}가 비기고 휴전함`.replace('일본가', '일본이').replace('조선가', '조선이'), w >= 0 ? `${jo(nn(w), '이', '가')} 더 많은 싸움에서 이겼다. ${nn(w === a ? b : a)}에서 배상금 ${F(g || 0)} G를 받고 군사를 물렸다.` : '어느 쪽도 이기지 못한 채 군사를 물렸다.', '휴전']; }],
      A: ['동맹', '#1F6B3A', 'w', () => 'ally', e => [`${jo(pn(e[5][0]), '이', '가')} 손을 잡음`, `${jo(pn(e[5][0]), '이', '가')} 요괴왕에 맞서 동맹을 맺고, 서로 원군을 보내기로 했다.`, ps(e[5][0])]],
      X: ['헛소문', '#9A5B00', 'w', () => 'mob', e => [`요괴왕의 헛소문으로 ${pn(e[5][0])}의 동맹이 깨짐`, `요괴왕이 퍼뜨린 헛소문에 두 나라가 서로를 의심하여 ${pn(e[5][0])}의 동맹이 깨졌다.`, ps(e[5][0])]],
      O: ['점령', '#8A1010', 'w', () => 'fire', e => [`${nn(e[3])}의 ${jo(vName(e[2]), '이', '가')} ${nn(e[5][0])}에 점령됨`, `전쟁에서 진 ${jo(nn(e[3]), '이', '가')} 국경의 ${jo(vName(e[2]), '을', '를')} 서른 날 동안 내주었다. 백성은 낯선 깃발 아래에서 세금을 바쳤다.`, vName(e[2])]],
      V: ['되찾음', '#1F6B3A', 'w', () => 'win', e => [`${jo(vName(e[2]), '이', '가')} ${nn(e[3])}의 품으로 돌아옴`, `${nn(e[5][0])}의 군사가 물러가고 ${vName(e[2])}에 ${nn(e[3])}의 깃발이 다시 걸렸다. 그동안 빼앗긴 세금이 ${F(e[5][1] || 0)} G였다.`, vName(e[2])]],
      H: ['흥망', '#0E6C74', 'p', e => (e[5][0] ? 'calm' : 'dry'), e => { const v = vName(e[2]); return e[5][0] ? [`${jo(v, '이', '가')} 크게 번성함`, `살기 좋다는 소문이 퍼져 ${v}에 사람이 모여들었다.`, v] : [`${jo(v, '이', '가')} 쇠락함`, `살림이 기울어 ${v}에 빈집이 늘었다.`, v]; }],
      U: ['민란', '#7A2E00', 'p', () => 'mob', e => [`${vName(e[2])}에서 민란이 일어남`, `살기 어려워진 ${vName(e[2])}의 백성이 관아를 에워쌌다.`, vName(e[2])]],
      E: ['민심', '#1F6B3A', 'p', () => 'calm', e => { const v = vName(e[2]); return [[`${v}의 백성이 새 이장을 세우고 돌아감`, `어사가 ${v}의 민란을 가라앉힘`, `모험가의 곡식으로 ${v}의 민란이 가라앉음`][e[5][0]] || `${v}의 민란이 가라앉음`, `${v}의 백성이 모두 집으로 돌아가고 마을이 조용해졌다.`, v]; }],
      M: ['민심', '#9A5B00', 'p', () => 'mob', e => [`${vName(e[2])}의 백성이 새 이장을 뽑음`, `${vName(e[2])}의 백성이 살림을 못 돌본 이장을 내보내고 새 이장을 뽑았다.`, vName(e[2])]],
      G: ['어사', '#1D4F91', 'p', () => 'win', e => [`${vName(e[2])}에 ${['암행어사', '감찰관', '순안어사', '칸의 자르구치'][e[3]] || '암행어사'}가 다녀감`, e[5][1] ? `${nn(e[3])}의 ${jo(NT[e[3]][2], '이', '가')} 보낸 관리가 세금을 빼돌린 ${vName(e[2])} 이장을 내보냈다.` : `${nn(e[3])}의 ${jo(NT[e[3]][2], '이', '가')} 보낸 관리가 ${vName(e[2])} 백성의 억울한 일을 풀어 주었다.`, vName(e[2])]],
      K: ['소탕', '#1F6B3A', 'd', () => 'win', e => { const v = vName(e[2]), n = +e[5][0] || 0; return [`${v} 둘레의 도적 소굴을 소탕함`, `${v} 둘레에 자리 잡았던 도적 소굴이 무너졌다. ${n ? `모험가 ${n}명이 도왔${e[6] ? `고, ${esc(e[6])}의 공이 으뜸이었다.` : '다.'}` : '관군이 스스로 물리쳤다.'}`, v]; }],
      L: ['도적', '#7A2E00', 'd', () => 'fire', e => [`${jo(vName(e[2]), '이', '가')} 도적에게 털림`, `도적 떼가 ${vName(e[2])}에 들이닥쳐 마을 금고에서 ${F(e[5][0] || 0)} G를 빼앗아 갔다.`, vName(e[2])]],
      C: ['이주', '#0E6C74', 'd', () => 'dry', e => [`사람이 떠난 ${vName(e[2])}의 가게가 문을 닫음`, `주민이 많이 떠나 ${vName(e[2])}의 장비 상인과 대장간이 문을 닫았다.`, vName(e[2])]],
      D: ['가뭄', '#A34F00', 'd', () => 'dry', e => [`${zone(e[5][0])}에 가뭄이 듦`, `${zone(e[5][0])}에 오래도록 비가 오지 않아 논밭이 갈라졌다. 저수지가 있는 마을은 형편이 나았다.`, zone(e[5][0]).split(' ').pop()]],
      Z: ['역병', '#5F5600', 'd', () => 'sick', e => [`${zone(e[5][0])}에 역병이 돎`, `${zone(e[5][0])}의 마을 ${F(e[5][1] || 1)}곳에 역병이 돌았다. 의원들이 약초를 구하러 다녔다.`, zone(e[5][0]).split(' ').pop()]],
      S: ['비무', '#1D4F91', 'c', () => 'win', e => { const L = e[5].map(x => sect(x[0])); return [`비무 대회에서 ${jo(L.slice(0, 2).join(', '), '이', '가')} 이김`, `문파들이 모여 실력을 겨루었다. ${e[5].map(([w, l]) => `${jo(sect(w), '이', '가')} ${jo(sect(l), '을', '를')} 이겼다`).join('. ')}.`, '비무 대회']; }],
      B: ['공사', '#0E6C74', 'c', () => 'calm', e => [`왕명으로 ${vName(e[2])}에 ${wk(e[5][0])} 섬`.replace('저수지가 섬', '저수지가 생김').replace('다리가 섬', '다리가 놓임'), `왕명으로 시작한 공사가 끝났다. ${vName(e[2])}의 백성이 모두 나와 기뻐했다.`, vName(e[2])]]
    };
    const known = L => (L || []).filter(e => KIND[e[1]] && (!e[2] || VL.BY[e[2]])), txt = e => KIND[e[1]][4](e), st = e => `<span class="an-st" style="background:${KIND[e[1]][1]}">${KIND[e[1]][0]}</span>`;
    const rvs = d => ((d || {}).rv || []).filter(q => VL.BY[q[0]]).map(([v, n, dd, at]) => [at, 'R', v, FO.natOf(VL.BY[v]), Math.min(88, 58 + dd / 12), [n, dd], null]);
    const scene = k => `<div class="an-sc">${SCN[k].map(([f, h]) => `<img src="${IMG}${f}" style="height:${h}px" alt="" loading="lazy">`).join('')}</div>`, says = t => `<div class="an-sa"><img src="${IMG}gw_scholar.png" alt=""><span><b>사관의 말</b><br>${t}</span></div>`;
    const btn = (t, d, on, off) => `<button type="button" class="rg-mini${on ? ' on' : ''}" data-an="${d}" ${off ? 'disabled' : ''}>${t}</button>`, back = () => btn('세상 소식', 'back');
    const deed = q => [q[1] ? `승전 ${q[1]}번` : '', q[2] ? `토벌 ${q[2]}번` : '', q[3] ? `구휼 ${q[3]}번` : '', q[4] ? `도적 소탕 ${q[4]}번` : '', q[5] ? `약초 나눔 ${q[5]}번` : ''].filter(Boolean).join(' · '), FACE = ['gw_scholar.png', 'gw_aunt.png', 'jo_militia.png'], who = (im, a, b) => `<div class="an-wh"><img src="${IMG}${im}" alt=""><span><b>${a}</b><br>${b}</span></div>`;
    const waiting = '<p class="sub">책장을 넘기고 있어요…</p>', none = p => (!ok || p.none ? `<p class="sub">연대기를 아직 펼 수 없어요. 잠시 뒤에 다시 열어 주세요.</p><div class="an-bar">${back()}</div>` : '');

    function monthHtml() {
      const key = mon == null ? 'm' : 'm' + mon, p = page(key, 'rpg_annal_get', { p_m: mon }, () => loc.get(mon), redo); if (!p) return waiting; if (none(p)) return none(p);
      p.old = p.mon < p.cur; const m = p.mon, d = p.d || {}, L = known(p.e).concat(rvs(d).slice(0, 3).filter((e, i) => !i || e[5][1] >= CFG.RV)).sort((a, b) => b[4] - a[4] || a[0] - b[0]), top = L[0], R = L.slice(1, CFG.SHOW + 1).sort((a, b) => a[0] - b[0]), r = d.r || [0, 0, 0, 0], h = p.h || [], say = [];
      if (r[0]) say.push(`이달에 균열이 ${F(r[0])}번 열렸는데 ${F(r[1])}번을 막았다.`); if (h[0]) say.push(`${esc(h[0][0])}의 공이 이달의 으뜸이다.`); else if (top && top[1] === 'R') say.push(`${vName(top[2])}의 아픔이 크다.`); if (!say.length) say.push('이달은 큰일 없이 조용히 지나갔다.');
      const left = `<h5>${mn(m)} <small>${FO.SEASON[Math.floor(m % 12 / 3)]}${m === p.cur ? ' · 지금 쓰고 있어요' : ''}</small></h5>${scene(top ? KIND[top[1]][3](top) : 'calm')}${top ? `<h6>${txt(top)[0]}</h6><p>${dayOf(top[0])}일. ${txt(top)[1]}</p>` : '<h6>조용한 한 달</h6><p>아직 적을 만한 큰일이 없다.</p>'}${h.length ? `<h5 class="s" style="margin-top:10px">이달의 모험가</h5><p>${h.map(q => `<b>${esc(q[0])}</b> ${deed(q)}`).join('<br>')}</p>` : ''}`;
      const right = `<h5 class="s">이달에 있었던 일</h5>${R.length ? `<ul>${R.map(e => `<li><b>${dayOf(e[0])}일</b>${st(e)}<span>${txt(e)[0]}</span></li>`).join('')}</ul>` : '<p>더 적을 일이 없었다.</p>'}${says(say.join(' '))}`;
      return `<div class="an-bk"><div class="an-pg">${left}</div><div class="an-pg">${right}</div></div><div class="an-bar">${btn('‹ 앞 달', 'm:' + (m - 1), 0, m <= (p.first || 0))}${btn('뒷 달 ›', 'm:' + (m + 1), 0, m >= p.cur)}${btn('한 해 보기', 'y:' + Math.floor(m / 12))}${btn('올해의 인물', 'p:' + Math.floor(m / 12))}${btn('내 이름 찾기', 'my')}${back()}</div>`;
    }
    const yearOf = () => page('y' + yr, 'rpg_annal_year', { p_y: yr }, () => loc.year(yr), redo), all = p => known(p.e).concat((p.m || []).flatMap(([, d]) => rvs(d).filter(e => e[5][1] >= CFG.RV)));
    const GR = [['', '모두'], ['w', '전쟁과 침공'], ['p', '민심'], ['d', '도적과 재해'], ['c', '문파와 공사']], NC = ['#7CC4FF', '#FFB0A0', '#FFD23F', '#FFA766', '#B9F0C8'], SC = ['#1F5A38', '#7A4A00', '#7A2E1A', '#23498A'];
    function yearHtml() {
      const p = yearOf(); if (!p) return waiting; if (none(p)) return none(p); const y = p.y, a = y * 12, xs = e => (e[0] - T0) / ML - a, P = [[], [], [], [], []];
      p.old = Math.floor(p.cur / 12) > y; all(p).filter(e => !grp || KIND[e[1]][2] === grp).sort((q, w) => w[4] - q[4] || q[0] - w[0]).forEach(e => { const r = P[e[3] == null ? 4 : e[3]], x = Math.max(0.3, Math.min(11.7, xs(e))); const n = Math.max(46, txt(e)[2].length * 12.5) / 113; if (r.every(o => Math.abs(o.x - x) >= o.n + n + 0.06)) r.push({ x, e, n }); });   // 이름이 서로 겹치지 않을 때만 놓음 (한 달 = 약 56px)
      const L = P.flat(), sel = L.find(o => o.e[0] === pick) || L.slice().sort((q, w) => w.e[4] - q.e[4])[0];
      return `<div class="rg-tabs">${GR.map(([k, n]) => `<button type="button" data-an="g:${k}" aria-pressed="${grp === k}">${n}</button>`).join('')}</div><div class="an-ln"><div class="an-in"><div class="an-mo">${Array.from({ length: 12 }, (_, i) => (a + i > p.cur ? `<span class="no" style="background:${SC[Math.floor(i / 3)]}">${i + 1}월</span>` : `<button type="button" data-an="m:${a + i}" title="${i + 1}월 책장 펴기" style="background:${SC[Math.floor(i / 3)]}">${i + 1}월</button>`)).join('')}</div>${P.map((r, i) => `<div class="an-ro"><b style="color:${NC[i]}">${i < 4 ? nn(i) : '온 세상'}</b><i style="background:${NC[i]}"></i>${r.sort((q, w) => q.x - w.x).map(o => `<button type="button" class="an-ev" data-an="e:${o.e[0]}" aria-pressed="${o === sel}" style="left:${(o.x / 12 * 100).toFixed(2)}%"><b style="background:${KIND[o.e[1]][1]}">${KIND[o.e[1]][0]}</b><small>${txt(o.e)[2]}</small></button>`).join('')}</div>`).join('')}</div></div>`
        + `<ul class="rg-list" style="margin-top:8px">${sel ? row(`<b style="flex:none;width:64px;text-align:center;font-size:15px;color:#FFD23F">${monOf(sel.e[0]) % 12 + 1}월<br>${dayOf(sel.e[0])}일</b>`, txt(sel.e)[0], txt(sel.e)[1], `<button type="button" class="rg-mini" data-an="m:${monOf(sel.e[0])}">그달 펴기</button>`) : '<li class="rg-row">아직 적힌 일이 없어요</li>'}</ul><div class="an-bar">${btn('‹ 앞 해', 'y:' + (y - 1), 0, y <= 0)}${btn(yn(y), 'y:' + y, 1)}${btn('뒷 해 ›', 'y:' + (y + 1), 0, a + 12 > p.cur)}${btn('책으로 보기', 'm:' + Math.min(p.cur, a + 11))}${btn('올해의 인물', 'p:' + y)}${btn('내 이름 찾기', 'my')}${back()}</div>`;
    }
    // 그해의 이름: 보통 때보다 가장 두드러진 일로 정함
    function nameOf(c, r, n) {   // n = 지난 달 수 · 나누는 값 = 서버 복사본을 두 달 굴렸을 때의 한 달 평균
      const v = (x, q) => (x || 0) / Math.max(1, n) / q, L = [[v(c.W, 1.2), '전쟁의 해', '나라와 나라가 군사를 일으켜 맞선 해'], [v(c.U, 7), '민란의 해', '살기 어려운 백성이 일어선 해'], [v(c.I0, 4), '요괴왕의 해', '요괴왕의 군세가 마을을 휩쓴 해'], [v(c.I1, 1.5), '승전의 해', '쳐들어온 요괴왕의 군세를 거듭 물리친 해'], [v(c.A, 5), '동맹의 해', '나라들이 손을 잡고 요괴에 맞선 해'], [r[0] ? (r[0] - r[1]) / r[0] / 0.4 : 0, '균열의 해', '차원의 균열이 곳곳에서 열린 해']].sort((a, b) => b[0] - a[0]);
      return L[0][0] ? L[0] : [0, '고요한 해', '큰일 없이 지나간 해'];
    }
    function peopleHtml() {
      const p = yearOf(); if (!p) return waiting; if (none(p)) return none(p); const y = p.y, c = p.c || {}, M = p.m || [], r = NT.map((_, i) => M.reduce((a, [, d]) => a + ((d.r || [])[i] || 0), 0)), end = Math.floor(p.cur / 12) > y, last = (M[M.length - 1] || [0, {}])[1], N = nameOf(c, r, M.length), h = p.h || [], bv = last.bv && VL.BY[last.bv[0]] ? last.bv : null, num = (a, b) => `<div><b>${F(a)}번</b>${b}</div>`;
      const L = h.map((q, i) => who(FACE[i % 3], `${esc(q[0])} 님`, deed(q))).join('');
      const say = !h.length ? '이름을 남긴 모험가가 아직 없으니, 첫 이름을 기다린다.' : r[2] > 0 ? `균열로 백성 ${F(r[2])}명을 잃었다. 다음에는 더 많은 이가 달려와 주기를 바란다.` : `${esc(h[0][0])}의 공을 길이 전한다.`;
      return `<div class="an-bk"><div class="an-pg"><h5>${end ? `${jo(yn(y), '을', '를')} 덮으며` : `${yn(y)} <small>지금까지</small>`}</h5>${scene('calm')}<h6 style="text-align:center;font-size:22px">「${N[1]}」</h6><p style="text-align:center">${N[2]}${end ? '' : '<br>해가 끝나면 이름이 정해진다'}</p><div class="an-nu">${num(r[1], '막아 낸 균열')}${num(c.I1 || 0, '막아 낸 침공')}${c.W ? num(c.W, '일어난 전쟁') : num(c.U || 0, '일어난 민란')}</div></div>`
        + `<div class="an-pg"><h5 class="s">올해의 인물</h5>${L || '<p>아직 이름을 남긴 모험가가 없다. 침공을 막거나, 토벌령을 받들거나, 굶는 마을을 도우면 이곳에 이름이 적힌다.</p>'}${bv ? `<h5 class="s">가장 살기 좋은 마을</h5><p>${nn(FO.natOf(VL.BY[bv[0]]))} ${vName(bv[0])} · 민심 ${bv[1]}</p>` : ''}${last.pop ? `<h5 class="s">네 나라의 백성</h5><p>${last.pop.map((x, i) => `${nn(i)} ${F(x)}명`).join(', ')}</p>` : ''}${says(say)}</div></div><div class="an-bar">${btn('‹ 앞 해', 'p:' + (y - 1), 0, y <= 0)}${btn('뒷 해 ›', 'p:' + (y + 1), 0, y * 12 + 12 > p.cur)}${btn('책으로 보기', 'm:' + Math.min(p.cur, y * 12 + 11))}${btn('한 해 보기', 'y:' + y)}${btn('내 이름 찾기', 'my')}${back()}</div>`;
    }
    function myHtml() {
      const p = page('my', 'rpg_annal_my', {}, () => loc.my(), redo); if (!p) return waiting; if (none(p)) return none(p); const n = p.n || [0, 0, 0], L = (p.l || []).filter(q => VL.BY[q[2]]), K = { I: ['승전', '#A3211A', q => `${vName(q[2])}의 침공을 막으며 요괴 ${F(q[4])}마리를 물리침`], H: ['토벌', '#9A5B00', q => `토벌령을 받들어 ${vName(q[2])} 길의 요괴 ${F(q[4])}마리를 물리침`], A: ['구휼', '#1F6B3A', q => `${vName(q[2])}의 백성에게 먹을 것을 나눔`], B: ['소탕', '#7A2E00', q => `${vName(q[2])} 둘레의 도적 ${F(q[4])}명을 물리침`], M: ['약초', '#5F5600', q => `역병이 도는 ${vName(q[2])}에 약초를 나눔`] };
      const LI = L.filter(q => K[q[1]]).map(q => `<li><b style="white-space:normal">${mn(monOf(q[0])).replace(' ', '<br>')}</b><span class="an-st" style="background:${K[q[1]][1]}">${K[q[1]][0]}</span><span>${K[q[1]][2](q)}</span></li>`), half = Math.max(4, Math.ceil(LI.length / 2));
      const T = (p.top || []).length;
      return `<div class="an-bk"><div class="an-pg"><h5>연대기에 남은 내 이름</h5><div class="an-nu"><div><b>${F(n[0])}번</b>승전</div><div><b>${F(n[1])}번</b>토벌</div><div><b>${F(n[2])}번</b>구휼</div>${n[3] ? `<div><b>${F(n[3])}번</b>도적 소탕</div>` : ''}${n[4] ? `<div><b>${F(n[4])}번</b>약초 나눔</div>` : ''}</div>${T ? `<p style="margin-top:8px">요괴왕의 침공에서 으뜸으로 싸운 것이 <b>${T}번</b>이다.</p>` : ''}${LI.length ? `<ul style="margin-top:8px">${LI.slice(0, half).join('')}</ul>` : '<p style="margin-top:10px">아직 적힌 일이 없다. 요괴왕의 침공을 막거나, 왕의 토벌령을 받들거나, 굶는 마을에 먹을 것을 나누면 이름이 적힌다.</p>'}</div><div class="an-pg">${LI.length > half ? `<ul>${LI.slice(half).join('')}</ul>` : ''}${says(LI.length ? '작은 도움도 빠짐없이 적어 둔다.' : '붓을 들고 기다리겠다.')}</div></div><div class="an-bar">${btn('책으로 보기', 'm:')}${btn('한 해 보기', 'y:' + yr)}${back()}</div>`;
    }
    function html() {
      if (!css) { css = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap'; document.head.append(l); }
      return X.head('세상 연대기', '') + (mode === 'y' ? yearHtml() : mode === 'p' ? peopleHtml() : mode === 'my' ? myHtml() : monthHtml());
    }
    // 돌려주는 값: true = 여기서 처리함, 'back' = 세상 소식으로
    function click(d) {
      if (!d.an) return false; const [k, v] = d.an.split(':'); if (k === 'back') return 'back';
      if (k === 'm') { mode = 'm'; mon = v === '' ? null : +v; } else if (k === 'y' || k === 'p') { mode = k; if (yr !== +v) { yr = +v; pick = -1; } } else if (k === 'my') mode = 'my'; else if (k === 'e') pick = +v; else if (k === 'g') grp = v;
      redo(); return true;
    }
    const open = () => { mode = 'm'; mon = null; yr = Math.max(0, Math.floor(monOf(Date.now()) / 12)); pick = -1; grp = ''; };
    /* 세 수도의 사관 */
    const defs = V => { if (!FO.CAPITAL[V.name] || !ok) return []; const i = FO.natOf(V); return [{ key: 'annal', name: ['춘추관 사관', '역사를 적는 승려', '한림원 사관', '문서를 맡은 박시'][i], img: ['gw_scholar', 'npc_jp4', 'npc_cn4', 'npc_ju4'][i], h: 88, color: '#FFE9A8', nearSay: '세상의 일을 빠짐없이 적고 있소.' }]; };
    return { html, click, open, defs, KIND };
  }
  window.GoRPGAnnal = { CFG, engine, loc, monOf, dayOf, PG };
})();
