/* =========================================================
 * skillcom RPG — 스킬을 쓸 때의 화려한 몸동작 (선생님 2027-01-02 「오바하듯이 뛰어서 스킬 쓰거나 공중제비 돌며 공격」)
 *  combo.js 다음에 부를 것. 자세는 5콤보(MV)의 것을 빌리고, 몸 전체의 움직임(뛰기·돌기·공중제비)만 여기서 정함
 *  몸만 움직여 보임: 실제 자리·사거리·피해·스킬이 나가는 순간은 그대로
 *
 *  묶음  A 치자마자 솟구쳐 돌기 (누른 순간 나가는 스킬) · B 높이 뛰어 내려찍기 (하늘에서 떨어지는 스킬·늦게 맞는 스킬)
 *        C 떠올라 빛 모으기 (회복·보호막·주문) · D 돌진하며 구르기 · E 팽이처럼 계속 돌기 (오래 도는 스킬)
 *  V[묶음] = [이름, 뛰는 높이, 몸 돌기(바퀴), 공중제비(바퀴 · + 앞으로), 앞으로 나감, 몇 번째 평타 자세를 빌리나] ← 더 크게·작게는 이 표만 고침
 *  어느 동작인가 = 스킬 이름으로 정해져 늘 같음 (다른 사람 화면에서도 같음) · 여러 번 치는 스킬은 칠 때마다 다음 동작
 * ========================================================= */
(function () {
  'use strict';
  const CB = window.GoRPGCombo; if (!CB) return;
  const V = {
    A: [['치고 뒤로 공중제비', 150, 0, -1, -30, 0], ['두 바퀴 돌며 솟구치기', 165, 2, 0, 12, 1], ['옆으로 바람개비 돌기', 120, 1, 1, 30, 2], ['뒤로 두 바퀴 공중제비', 215, 0, -2, -24, 3], ['회오리 세 바퀴', 130, 3, 0, 18, 4], ['앞으로 공중제비 넘기', 170, 0, 1, 34, 2]],
    B: [['공중제비 내려찍기', 190, 0, 1, 26, 4], ['높이 솟아 돌며 내려찍기', 240, 2, 0, 16, 4], ['두 바퀴 공중제비 내려찍기', 235, 0, 2, 26, 0], ['비틀어 돌며 내려찍기', 200, 1, 1, 22, 0]],
    C: [['떠올라 한 바퀴', 95, 1, 0, 0, 1], ['솟구쳐 두 바퀴', 135, 2, 0, 0, 1], ['뒤로 돌아 떠오르기', 150, 0, -1, 0, 1]],
    D: [['구르며 돌진', 60, 0, 1, 0, 0], ['나사처럼 돌진', 80, 2, 0, 0, 3], ['두 바퀴 구르며 돌진', 84, 0, 2, 0, 0]]
  };
  const TIME = { A: 0.56, B: 0.64, C: 0.62, D: 0.42 }, FREE = { A: 0.8, B: 0.72, C: 0.72, D: 0.8, E: 1 };   // 한 동작의 시간(초) · 다음 타격 동작으로 넘어갈 수 있는 때
  const TH = { sw: 3, sp: 0, dg: 0, bo: 2, db: 3, fs: 1 };   // 찌르는 스킬이 빌리는 평타 자세
  const PAY = 0.42, DEBT = 1.6;
  const leg = (h, k, t, h2, k2, t2) => [{ h, o: 6, k, t }, { h: h2, o: 6, k: k2, t: t2 }];
  const cp = (p, o) => Object.assign({}, p, { arms: p.arms.map(a => Object.assign({}, a)), legs: p.legs.map(a => Object.assign({}, a)), bl: Object.assign({}, p.bl) }, o);
  // 평타 한 동작에서 준비·맞는 순간·끝 자세 셋을 꺼냄
  const three = (w, i) => { const m = (CB.MV[w] || CB.MV.sw)[i], h = m.h[0], k = m.k; let j = k.findIndex(q => q[0] >= h - 0.001); if (j < 0) j = k.length - 1; return [k[Math.max(0, j - 1)][1], k[j][1], k[k.length - 1][1]].map(p => cp(p)); };
  const tuck = p => cp(p, { lean: 26, nod: 10, gnd: 0.1, legs: leg(96, 124, -24, 78, 112, -30) });
  const land = p => cp(p, { lean: Math.max(12, p.lean), gnd: 1, legs: leg(-20, 58, -6, 50, 72, 0) });
  const star = (p, c) => cp(p, { lean: -6, nod: -10, gnd: 0.1, arms: [{ a: c ? 150 : 120, o: 34, e: 8 }, { a: c ? 150 : 110, o: 44, e: 8 }], legs: leg(-14, 34, -34, 30, 62, -30) });

  function build(w, id) {   // id = 묶음 + 번호 + (t 찌르기) · E 는 도는 바퀴 수
    const g = id[0], n = parseInt(id.slice(1), 10), th = id.endsWith('t') && TH[w] != null;
    if (g === 'E') { const [, , e] = three(w, 4), a = cp(three(w, 2)[1], { gnd: 0.2 }); return { n: '팽이 돌기', h: [0.06], k: [[0.06, a], [0.5, cp(a, { lean: 8 })], [0.94, land(e)]], jy: 46, sp: n, fp: 0, mv: 0, fl: 1, jw: [0.02, 0.96], sw: [0, 0.96], spE: 0.96, gh: 1, tr: 1 }; }
    const [nm, jy, sp, fp, mv, src] = V[g][n], [p, h, e] = three(w, th ? TH[w] : src), o = { n: nm, jy, sp, fp, mv, tr: 1, gh: 1 };
    if (g === 'A') return Object.assign(o, { h: [0.16], ap: 1, jw: [0.06, 0.8], rw: [0.2, 0.76], sw: [0.1, 0.76], spE: 0.76, k: [[0.05, p], [0.16, h], fp ? [0.34, tuck(h)] : [0.34, cp(e, { gnd: 0.1 })], fp ? [0.6, tuck(e)] : [0.6, star(e)], [0.82, land(e)], [0.94, e]] });
    if (g === 'B') return Object.assign(o, { h: [0.56], jw: [0.05, 0.56], rw: [0.1, 0.5], sw: [0.06, 0.5], spE: 0.5, slam: 1, k: [[0.06, land(p)], [0.2, fp ? tuck(p) : star(p, 1)], [0.4, fp ? tuck(p) : cp(p, { gnd: 0.1 })], [0.48, cp(p, { gnd: 0.1, legs: leg(38, 78, -20, -8, 46, -28) })], [0.56, land(h)], [0.9, land(e)]] });
    if (g === 'C') return Object.assign(o, { h: [0.4], tr: 0, fl: 1, jw: [0.04, 0.9], rw: [0.1, 0.56], sw: [0.06, 0.7], spE: 0.7, k: [[0.08, land(p)], [0.3, fp ? tuck(p) : star(p, 1)], [0.44, star(h, 1)], [0.72, star(h, 1)], [0.92, land(e)]] });
    return Object.assign(o, { h: [0.5], ap: 1, jw: [0.02, 0.92], rw: [0.04, 0.9], sw: [0.02, 0.9], spE: 0.9, k: [[0.1, cp(h, { lean: 24, gnd: 0.1 })], [0.3, fp ? tuck(h) : cp(h, { lean: 24, gnd: 0.1 })], [0.66, fp ? tuck(h) : cp(h, { lean: 24, gnd: 0.1 })], [0.92, land(e)]] });
  }
  const mk = (w, id) => { const W = 'k' + w, L = CB.MV[W] || (CB.MV[W] = {}); if (!L[id]) L[id] = build(w, id); return [W, id, L[id]]; };
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };
  // 스킬 하나에서 몇 번째 타격(n) · 자세 종류(pk) · 그 자세를 버티는 시간(초) → 동작
  function pick(k, pk, D) {
    const H = k.h + k.n * 5, heal = k.kind === 'heal' || k.kind === 'shield', num = g => g + H % V[g].length;
    if (k.dash || k.kind === 'dash') return num('D');
    if (pk !== 'c' && D >= 1.4 && !heal) return 'E' + Math.max(2, Math.round(D / 0.36));
    if (heal || (pk === 'c' && (!k.kind || (D >= 0.7 && !/rain|pool|nova/.test(k.kind))))) return num('C');
    const late = k.kind === 'rain' || k.kind === 'pool' || D >= 0.45;
    return num(late ? 'B' : 'A') + (pk === 's' ? 't' : '');
  }
  const pos = o => [o.px == null ? o.x : o.px, o.py == null ? o.y : o.py];
  function go(o, now, D) {
    const k = o.skm; k.dash = k.isDash ? k.isDash() : false; const id = pick(k, o._pk, D), g = id[0], [W, s, m] = mk(k.w, id), T = g === 'E' ? D : Math.max(TIME[g] * 0.9, Math.min(TIME[g] * 1.2, D || 0));
    k.n++; o.smo = { W, s, m, g, t0: now, T: T * 1000, cj: o._jz || 0, free: FREE[g], q: 0, lz: 0 };
    if (flat(o) || flat(o) == null) return; const a = o._aim == null ? 0 : o._aim, [x, y] = pos(o); CB.start(W, s, x, y - 24, Math.sin(a), Math.cos(a), T, k.col);
  }
  const flat = o => (o.skm && o.skm.flat ? o.skm.flat() : false);   // true = 스킬이 이미 몸을 띄움 (높이를 더하지 않음) · null = 말을 탐 (동작 없음)
  // 스킬이 새 자세를 시작할 때마다 (game.js actPose 가 부름)
  function beat(o, now) {
    const k = o.skm; if (!k || now > k.end || flat(o) == null) return; const D = (o._pu - now) / 1000; if (D < 0.12) return;
    const q = o.smo; if (q && now - q.t0 < q.T * q.free) { if (q.g !== 'E') q.q = D; return; } go(o, now, D);
  }
  function act(o, now) {
    const q = o.smo; if (!q) return null; const f = flat(o); if (f == null) { o.smo = null; return null; } const t = now - q.t0, u = t / q.T;
    if (q.m.slam && !q.lz && u >= q.m.h[0]) { q.lz = 1; if (!f) { const a = o._aim || 0, [x, y] = pos(o); CB.quake(x + Math.sin(a) * 16, y + Math.cos(a) * 10, (o.skm && o.skm.col) || '#FFE9A8', 1.25); if (o.skm && o.skm.boom) o.skm.boom(); } }
    if (q.q && u >= q.free && o.skm) { const D = q.q; go(o, now, D); return act(o, now); }
    if (u < 1) return { k: 'x', w: q.W, s: q.s, u: Math.max(0, u), r: 0, cj: q.cj, flat: f }; const r = (t - q.T) / (CB.RET * 1000); if (r < 1) return { k: 'x', w: q.W, s: q.s, u: 1, r, flat: f }; o.smo = null; return null;
  }
  // 스킬을 쓴 사람에게 이름표를 붙임 · w = 든 무기 종류(맨손 fs) · 다른 스킬을 이어 쓰면 하던 동작을 끊고 바로 새 동작
  const mark = (o, id, sk, w, col, more) => { if (o.smo) { o.smo.free = 0; o.smo.q = 0; } o.skm = Object.assign({ id, h: hash(id), kind: sk.kind, w: CB.MV[w] ? w : 'sw', col, n: 0, end: performance.now() + 3600 }, more); };
  // 평타는 스킬 동작이 끝난 뒤에 이어 침. 기다린 만큼은 갚음: 다음 평타들이 그만큼 빨라져 초당 피해는 그대로
  const hold = (o, now) => { const q = o.smo; if (!q || q.g === 'E') return; const w = (q.T * q.free - (now - q.t0)) / 1000, a = Math.max(0, w - Math.max(0, o.atkCd)); if (!(a > 0)) return; o.atkCd = Math.max(0, o.atkCd) + a; o.skOwe = Math.min(DEBT, (o.skOwe || 0) + a); };
  const pay = (o, T) => { const p = Math.min(o.skOwe || 0, T * PAY); if (p > 0) o.skOwe -= p; return T - p; };
  window.GoRPGSkillMove = { V, TIME, build, mk, pick, mark, beat, act, hold, pay, hash };
})();
