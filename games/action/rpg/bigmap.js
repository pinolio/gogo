/* 사냥터 합치기 (2027-01-02 선생님 "맵 2~3개씩 알아서 합치자 · 가로 총길이 이상의 정사각형 · 몬스터 비율은 지금처럼")
 *  · 마을 사이 길에 나란히 있던 사냥터를 2~3개씩 묶어 정사각형 맵 하나로 만듦. 한 변 = 50칸 × 묶은 수 (하나뿐인 길은 50×50)
 *  · 원래 사냥터 하나하나의 기록(몬스터 · 레벨 · 전리품 · 보스)은 그대로 m.parts 와 D.PART 에 남김 → 맵 안에서 길을 따라 차례로 나옴 (world.js zoneMap)
 *  · 대표 번호(묶음에서 보스가 아닌 첫 사냥터) 하나만 지도에 남고 나머지 번호는 D.sid 로 대표를 가리킴
 *    → 저장된 위치 · 가 본 곳 · 부탁 · 서버가 보내는 사냥터 번호(균열 · 도적 소굴)가 모두 이어짐. 서버 표는 바꾸지 않음
 *  · 배 위(ship)는 갑판 그림이라 합치지 않음
 *  sidepath.js 다음, guild.js 앞에서 불러야 함 */
(() => {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, MAPS = D.MAPS, BY = {}, ALIAS = {}, PART = {}, U = 50, BASE = 50 * 34; MAPS.forEach(m => { BY[m.id] = m; });
  const sid = id => ALIAS[id] || id, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SOLO = new Set(['k22', 'k107', 'k109']);   // 바로 앞 맵과 한 묶음이 되면 길가 부탁 두 개가 겹치는 곳: 여기서 새 묶음을 시작
  const cut = n => { const o = []; while (n > 0) { const k = n === 4 ? 2 : Math.min(3, n); o.push(k); n -= k; } return o; };   // 4 = 2+2 · 5 = 3+2 · 6 = 3+3 · 7 = 3+2+2
  const raw = m => Object.freeze(Object.assign({}, m));   // 합치기 전 기록
  /** ids = 길을 따라 이어진 사냥터 2~3개(또는 하나) → 대표 맵 하나 */
  function join(ids) {
    const L = ids.map(id => BY[id]), n = L.length, a = L[0], z = L[n - 1], sz = U * n, H = L.find(m => !m.boss) || a, P = L.map(raw), nm = L.map(m => m.name);
    const len = s => (s === 'l' || s === 'r' ? 34 : U), pos = (s, p) => clamp(Math.round(p / len(s) * sz), 10, sz - 11), F = { i: a.flow.i, ip: pos(a.flow.i, a.flow.ip), o: z.flow.o, op: z.flow.o ? pos(z.flow.o, z.flow.op) : null };
    if (F.i === F.o && Math.abs(F.ip - F.op) < sz * 0.5) { const up = F.ip <= F.op; F.ip = Math.round(sz * (up ? 0.22 : 0.78)); F.op = Math.round(sz * (up ? 0.78 : 0.22)); }   // 들어온 쪽으로 다시 나가는 길은 양 끝으로 벌림
    const S = []; L.forEach((m, k) => (m.sides || []).forEach(q => S.push(Object.assign({}, q, { z: k }))));
    const taken = [[F.i, F.ip], [F.o, F.op]]; S.forEach(q => { let b = null, bs = -1; const w = pos(q.side, q.p); for (let p = 12; p <= sz - 13; p++) { const gap = Math.min(99, ...taken.filter(t => t[0] === q.side).map(t => Math.abs(t[1] - p))), s = Math.min(gap, 14) * 10 - Math.abs(p - w); if (s > bs || b == null) { bs = s; b = p; } } q.p = b; taken.push([q.side, b]); });
    const prev = a.prev, next = z.next, Q = H === a ? {} : { sideEnd: a.sideEnd }; L.forEach(m => { if (m !== H) ALIAS[m.id] = H.id; }); P.forEach(p => { PART[p.id] = p; });
    const last = k => { const m = L.slice().reverse().find(q => q[k] != null); return m ? m[k] : undefined; };
    Object.assign(H, Q, { parts: P, sz, prev, next, flow: F, sides: S.length ? S : null, name: n === 1 ? a.name : n === 2 ? nm.join(' · ') : `${nm[0]} ~ ${nm[2]}`, names: nm, lvs: [Math.min(...L.map(m => m.rec)), Math.max(...L.map(m => m.rec))], geo: a.geo ? [0, 1].map(i => L.reduce((s, m) => s + m.geo[i], 0) / n) : a.geo });
    H.rec = Math.round((H.lvs[0] + H.lvs[1]) / 2); H.lairs = P.filter(p => p.boss || p.lair).length; if (n > 1) { H.tale = P.map(p => p.tale).filter(Boolean).slice(0, 2).join(' · '); const qk = last('qk'), sd = last('sideEnd'), st = last('sideTown'), ed = [].concat(...P.map(p => p.edge || [])); if (qk) H.qk = qk; if (sd) H.sideEnd = sd; if (st) H.sideTown = st; if (ed.length) H.edge = ed.filter((e, i) => ed.findIndex(q => q + '' === e + '') === i); }
    return H.id;
  }
  /* 배가 낀 길은 배를 경계로 나눔 */
  const split = st => { const o = []; let run = []; const end = () => { let i = 0; cut(run.length).forEach(k => { o.push(join(run.slice(i, i + k))); i += k; }); run = []; }; st.forEach(id => { if (BY[id].ship) { end(); o.push(id); } else { if (SOLO.has(id)) end(); run.push(id); } }); end(); return o; };
  const before = MAPS.filter(m => m.kind === 'field' && !m.hell).length;
  KR.ROAD.forEach(r => { r.st0 = r.st; r.st = split(r.st); });
  window.GoRPGSide.ROUTES.forEach(R => { if (R.ids) R.ids = split(R.ids); });
  /* 앞뒤 길의 번호를 대표 번호로 */
  MAPS.forEach(m => { if (m.prev) m.prev = sid(m.prev); if (m.next) m.next = sid(m.next); (m.links || []).forEach(q => { q.to = sid(q.to); }); (m.sides || []).forEach(q => { q.to = sid(q.to); }); });
  for (let i = MAPS.length - 1; i >= 0; i--) if (ALIAS[MAPS[i].id]) MAPS.splice(i, 1);
  /* 다른 파일이 먼저 만들어 둔 표: 없어진 번호로 찾아도 합친 맵이 나오게 */
  const heal = T => { Object.keys(ALIAS).forEach(id => { T[id] = T[ALIAS[id]] || BY[ALIAS[id]]; }); return T; }; heal(BY); if (window.GoRPGVillage) heal(window.GoRPGVillage.BY);
  const near0 = KR.near; KR.near = m => { const s = /^s(\d+)_/.exec(m.id); return near0(s ? Object.assign({}, m, { id: sid('f' + s[1]) }) : m); };
  Object.assign(D, { ALIAS, PART, sid, heal, stage: id => PART[id] || BY[id], STAGES: () => MAPS.flatMap(m => m.parts || [m]) });
  /* 화면에 적는 글: 스테이지 번호 「12~14」 · 권장 레벨 「12~15」 */
  const span = (a, b) => (a === b ? `${a}` : `${a}~${b}`);
  D.noTxt = m => { const L = (m.parts || [m]).map(p => p.no).sort((a, b) => a - b); return L.every((n, i) => !i || n === L[i - 1] + 1) ? span(L[0], L[L.length - 1]) : L.join('·'); };
  D.lvTxt = m => (m.lvs ? span(m.lvs[0], m.lvs[1]) : `${m.rec}`);
  D.bossOf = m => (m.parts || [m]).filter(p => p.boss || p.lair).map(p => (p.lair ? p.bossMon : p.mon).name);
  /** 이 사냥터에 나올 몬스터 수: 예전 맵(50×34칸에 36마리)과 같은 비율 */
  D.crowd = (M, n) => Math.round(n * M.sz * M.sz / M.parts.length / BASE);
  window.GoRPGBig = { before, after: MAPS.filter(m => m.kind === 'field' && !m.hell).length, join, cut, heal };
})();
