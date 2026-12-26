/*
 * 메카 대전 — 로봇 12종 3D 모델과 움직임 (그림·모델 파일 없이 코드로 만듦)
 *  - 키 100 을 기준으로 만들고 mecha3d.js 가 로봇 크기(r)에 맞게 줄임. 앞 = +Z, 위 = +Y, 로봇의 왼쪽 = +X
 *  - 관절마다 한 덩어리(색·금속 느낌·빛은 꼭짓점에 저장) → 로봇 하나에 그리기 약 15번
 *  - 모양을 고칠 때: 아래 DEF[번호]. b = 모서리 깎은 상자, c = 원기둥, s = 공, t = 고리, h = 휘어진 관(뿔·꼬리)
 *  - 움직임을 고칠 때: pose(). 무기 1·2·3 을 쓸 때 동작 = DEF 의 act
 */
(function () {
  'use strict';
  const TAU = Math.PI * 2, HP = Math.PI / 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, ss = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k));
  let T = null;
  // 재질: [금속, 거칠기, 스스로 내는 빛]
  const PT = { m: [0.42, 0.34, 0], d: [0.7, 0.42, 0], p: [0.05, 0.72, 0], c: [0.95, 0.2, 0], s: [0, 0.94, 0], g: [0, 0.5, 0.55], G: [0, 0.5, 1.1], i: [0.1, 0.08, 0.16] };

  /* ---------- 부품 모으기 ---------- */
  class Kit {
    constructor() { this.aP = []; this.aN = []; this.aC = []; this.aM = []; this.fx = 1; }
    put(g, col, mt, x, y, z, o) {
      o = o || {}; if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
      const m = new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, o.or || 'XYZ')), new T.Vector3(o.sx || 1, o.sy || 1, o.sz || 1));
      g.applyMatrix4(m); const P = g.attributes.position.array, N = g.attributes.normal.array, q = new T.Color(col).convertSRGBToLinear(), M = PT[mt || 'm'], f = this.fx, cnt = P.length / 3;
      const push = i => { this.aP.push(P[i * 3] * f, P[i * 3 + 1], P[i * 3 + 2]); this.aN.push(N[i * 3] * f, N[i * 3 + 1], N[i * 3 + 2]); this.aC.push(q.r, q.g, q.b); this.aM.push(M[0], M[1], M[2]); };
      for (let i = 0; i < cnt; i += 3) { push(i); if (f < 0) { push(i + 2); push(i + 1); } else { push(i + 1); push(i + 2); } }
      return this;
    }
    // 모서리 깎은 상자. o.tx·o.tz = 위쪽 너비 배율, o.sh = 위쪽을 앞으로 민 만큼, o.bv = 깎는 크기
    b(w, h, d, x, y, z, col, mt, o) {
      o = o || {}; const bv = Math.min(o.bv == null ? Math.min(w, h, d) * 0.18 : o.bv, w * 0.45, h * 0.45, d * 0.45), s = new T.Shape(), a = w / 2 - bv, c = h / 2 - bv, e = bv * 0.8;
      s.moveTo(-a + e, -c); s.lineTo(a - e, -c); s.lineTo(a, -c + e); s.lineTo(a, c - e); s.lineTo(a - e, c); s.lineTo(-a + e, c); s.lineTo(-a, c - e); s.lineTo(-a, -c + e); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.05, d - bv * 2), bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -(d - bv * 2) / 2);
      if (o.tx != null || o.tz != null || o.sh) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h + 0.5; p.setXYZ(i, p.getX(i) * lerp(1, o.tx == null ? 1 : o.tx, k), p.getY(i), p.getZ(i) * lerp(1, o.tz == null ? 1 : o.tz, k) + (o.sh || 0) * k); } g.computeVertexNormals(); }
      return this.put(g, col, mt, x, y, z, o);
    }
    c(r1, r2, h, x, y, z, col, mt, o) { return this.put(new T.CylinderGeometry(r1, r2, h, (o && o.n) || 14, 1, !!(o && o.open)), col, mt, x, y, z, o); }
    s(r, x, y, z, col, mt, o) { o = o || {}; if (o.t1 && o.t1 < 2.6) { const q = r * Math.sin(o.t1) * 0.97; this.put(new T.CylinderGeometry(q, q * 0.8, r * 0.1, 18), '#20243A', 'd', x, y + r * Math.cos(o.t1) * (o.sy || 1), z, { sx: o.sx, sz: o.sz }); } return this.put(new T.SphereGeometry(r, o.n || 16, o.n2 || 12, 0, TAU, o.t0 || 0, o.t1 || Math.PI), col, mt, x, y, z, o); }
    t(R, r, x, y, z, col, mt, o) { return this.put(new T.TorusGeometry(R, r, (o && o.n) || 7, (o && o.n2) || 26, (o && o.arc) || TAU), col, mt, x, y, z, o); }
    r(r, x, y, z, col, mt, o) { return this.put(new T.IcosahedronGeometry(r, 0), col, mt, x, y, z, o); }
    // 휘어진 관: 점들을 지나며 굵기 r0 → r1
    h(pts, r0, r1, col, mt, o) {
      o = o || {}; const cv = new T.CatmullRomCurve3(pts.map(q => new T.Vector3(q[0], q[1], q[2]))), n = o.seg || 14, R = o.n || 7, g = new T.TubeGeometry(cv, n, 1, R), p = g.attributes.position;
      for (let i = 0; i <= n; i++) { const c = cv.getPointAt(i / n), k = lerp(r0, r1, Math.pow(i / n, o.pw || 1)); for (let j = 0; j <= R; j++) { const q = i * (R + 1) + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * k, c.y + (p.getY(q) - c.y) * k, c.z + (p.getZ(q) - c.z) * k); } }
      g.computeVertexNormals(); return this.put(g, col, mt, 0, 0, 0, o);
    }
    // 납작한 판(날개·칼날·망토): 점들 [x, y] 을 두께 d 로
    pl(pts, d, x, y, z, col, mt, o) { const s = new T.Shape(); pts.forEach((q, i) => (i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1]))); const bv = (o && o.bv) || 0; const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bv > 0, bevelSize: bv, bevelThickness: bv, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -d / 2); return this.put(g, col, mt, x, y, z, o); }
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.aP, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.aN, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.aC, 3)); g.setAttribute('mt', new T.Float32BufferAttribute(this.aM, 3)); return g; }
  }

  /* ---------- 뼈대 ---------- */
  function rig(sp) {
    const J = {}, all = []; const mk = (n, par, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); g.k = new Kit(); if (par) par.add(g); J[n] = g; all.push(g); return g; };
    const th = sp.th || 20, sh = sp.sh || 20, ft = sp.ft || 7; J.sp = sp; J.L = { th, sh, ft };
    mk('root', null, 0, 0, 0); mk('hips', J.root, 0, th + sh + ft, 0); mk('torso', J.hips, 0, 4, 0); mk('head', J.torso, 0, sp.hy || 34, sp.hz || 1);
    [['L', 1], ['R', -1]].forEach(([n, s]) => {
      mk('sh' + n, J.torso, s * (sp.sx || 20), sp.sy || 26, 0); mk('pd' + n, J.torso, s * (sp.sx || 20), sp.sy || 26, 0); mk('el' + n, J['sh' + n], s * (sp.ex || 1.5), -(sp.ua || 15), 0);
      if (!sp.quad) { mk('th' + n, J.hips, s * (sp.hx || 8.5), -1, 0); mk('kn' + n, J['th' + n], 0, -th, 0); mk('ft' + n, J['kn' + n], 0, -sh, 0); }
      if (s < 0) ['sh', 'pd', 'el', 'th', 'kn', 'ft'].forEach(q => { if (J[q + n]) J[q + n].k.fx = -1; });   // 오른쪽은 왼쪽을 뒤집어 만듦
    });
    J.all = all; J.sub = (n, par, x, y, z) => mk(n, J[par], x, y, z); J.ex = []; return J;
  }
  const both = (J, n, fn) => ['L', 'R'].forEach(q => fn(J[n + q].k, q === 'L' ? 1 : -1));
  // 다리 한 벌 (왼쪽 기준, 오른쪽은 자동으로 뒤집힘)
  function legs(J, o) {
    const { th, sh, ft } = J.L, A = o.A, B = o.B, D = o.D, G = o.G, m = o.m || 'm', tw = o.tw || 10, sw = o.sw || 11, fw = o.fw || 12, fl = o.fl || 22, dm = o.dm || 'd';
    both(J, 'th', k => { k.c(tw * 0.42, tw * 0.42, tw * 1.05, 0, 0, 0, D, dm, { rz: HP }); k.b(tw, th * 0.82, tw * 1.12, 0.6, -th * 0.47, 0.4, A, m, { tx: 1.12, tz: 1.1 }); if (o.pl !== 0) k.b(tw * 0.3, th * 0.5, tw * 0.9, tw * 0.56, -th * 0.42, 0.2, B, m); k.b(tw * 0.6, 2, tw * 0.3, 0.4, -th * 0.3, tw * 0.55, D, dm); });
    both(J, 'kn', k => {
      k.c(sw * 0.4, sw * 0.4, sw * 0.98, 0, 0, 0, D, dm, { rz: HP }); k.b(sw * 0.72, sw * 0.8, sw * 0.42, 0, 0.6, sw * 0.44, B, m, { tx: 0.72, rx: -0.12 });
      k.b(sw, sh * 0.86, sw * 1.08, 0, -sh * 0.55, -0.4, A, m, { tx: 0.8, tz: 0.82 }); k.b(sw * 0.5, sh * 0.6, sw * 0.25, 0, -sh * 0.52, sw * 0.52, B, m, { tx: 0.8 }); k.b(sw * 0.56, sh * 0.42, sw * 0.4, 0, -sh * 0.42, -sw * 0.52, D, dm); if (G) k.b(sw * 0.3, sh * 0.2, 1.2, 0, -sh * 0.4, -sw * 0.74, G, 'G');
    });
    both(J, 'ft', k => { k.s(fw * 0.32, 0, 0, 0, D, dm, { n: 10, n2: 8 }); k.b(fw, ft * 0.72, fl, 0, -ft * 0.62, fl * 0.12, B, m, { tx: 0.8, tz: 0.72 }); k.b(fw * 0.74, ft * 0.6, fl * 0.42, 0, -ft * 0.34, fl * 0.2, A, m, { tz: 0.5, tx: 0.8 }); k.b(fw * 0.94, ft * 0.3, fl * 0.9, 0, -ft * 0.86, fl * 0.13, D, dm); });
  }
  function arms(J, o) {
    const ua = J.sp.ua || 15, A = o.A, B = o.B, D = o.D, m = o.m || 'm', w = o.w || 8.5, fa = o.fa || 14, fw = o.fw || 10.5, dm = o.dm || 'd';
    both(J, 'sh', k => { k.s(w * 0.62, 0, 0, 0, D, dm, { n: 12, n2: 8 }); k.b(w, ua * 0.78, w, 1.2, -ua * 0.52, 0, o.U || A, m, { tx: 1.06 }); });
    both(J, 'el', k => { k.c(w * 0.44, w * 0.44, w * 1.06, 0, 0, 0, D, dm, { rz: HP }); k.b(fw, fa * 0.86, fw, 0.4, -fa * 0.56, 0, A, m, { tx: 0.8, tz: 0.8 }); k.b(fw * 0.3, fa * 0.6, fw * 0.8, fw * 0.5, -fa * 0.55, 0, B, m); if (o.hand !== 0) { k.b(fw * 0.7, 6, fw * 0.78, 0.2, -fa - 2.4, 0, D, dm); k.b(fw * 0.62, 3, 3, 0, -fa - 4.4, fw * 0.3, D, dm); } });
  }
  const bolt = (k, x, y, z, c) => k.c(0.9, 0.9, 1, x, y, z, c, 'c', { rx: HP, n: 6 });
  const vents = (k, x, y, z, w, n, c, st, mt) => { for (let i = 0; i < n; i++) k.b(w, 0.9, 1.2, x, y - i * (st || 2), z, c, mt || 'd', { bv: 0.2 }); };

  /* ---------- 로봇 12종 ---------- */
  const DEF = {
    // 1 볼트: 흰색·노랑 속도형. 둥근 머리, 하늘색 눈창, 쌍권총, 등 추진기
    1: { sp: { th: 17, sh: 17, ft: 7, sx: 18, sy: 22, ua: 12, hy: 29, hx: 8 }, act: ['slashL', 'shootB', 'launch'], arm: { L: [-0.62, 0.12, -0.95], R: [-0.62, 0.12, -0.95] },
      make(J) {
        const W = '#EEF1FA', Y = '#FFC814', D = '#2B3354', C = '#3DEBFF', S = '#9FB0CC';
        legs(J, { A: W, B: Y, D, tw: 9.5, sw: 12, fw: 13, fl: 22, G: C }); arms(J, { A: W, B: Y, D, w: 7.5, fa: 12, fw: 10.5 });
        const h = J.hips.k; h.b(17, 8, 13, 0, 0, 0, D, 'd'); h.b(9, 8, 4, 0, -1, 6.5, Y); h.b(5, 7, 12, 9, -1, 0, W); h.b(5, 7, 12, -9, -1, 0, W);
        const t = J.torso.k; t.b(19, 9, 13, 0, 5, 0, D, 'd'); t.b(29, 17, 20, 0, 17, 0, W, 'm', { tx: 0.92, tz: 0.86, bv: 4 }); t.b(23, 8, 5, 0, 20, 9.4, Y, 'm', { tx: 1.1 }); t.b(10, 6, 3, 0, 13, 11, D, 'd'); t.b(6, 3, 2, 0, 13, 12.2, C, 'G'); [-1, 1].forEach(s => { t.b(5, 9, 15, s * 13.5, 20, 0, Y); vents(t, s * 7, 11, 10.6, 5, 2, D); });
        t.b(20, 17, 9, 0, 17, -13, Y, 'm', { tx: 0.85 }); [-1, 1].forEach(s => { t.c(4, 5, 13, s * 7, 13, -18.5, S, 'c', { rx: -0.35 }); t.c(3.2, 3.2, 1, s * 7, 6.4, -20.9, C, 'G', { rx: -0.35 }); t.pl([[0, 0], [15, 11], [16, 17], [2, 9]], 1.6, s * 8, 19, -14, Y, 'm', { sx: s, bv: 0.4 }); });
        both(J, 'pd', k => { k.b(14, 11, 16, 3, 1.5, 0, W, 'm', { tx: 0.8, tz: 0.8, bv: 3 }); k.b(5, 12, 10, 9.5, 1, 0, Y, 'm', { tz: 0.6 }); });
        both(J, 'el', k => { k.b(4.2, 15, 6, 0, -19, 1, S, 'c'); k.c(1.7, 1.7, 12, 0, -28, 2.2, D, 'd'); k.c(1.7, 1.7, 12, 0, -28, -1.4, D, 'd'); k.b(4.8, 4, 8, 0, -24, 0.6, C, 'g'); });
        const q = J.head.k; q.s(13.5, 0, 9.5, 0, W, 'm', { sy: 0.92, sz: 0.94, n: 24, n2: 16 }); q.b(22, 11, 10, 0, 8.5, 10, '#141A33', 'c', { bv: 3.6 }); q.b(5, 6.4, 1.6, 4.8, 9, 15, C, 'G', { bv: 1 }); q.b(5, 6.4, 1.6, -4.8, 9, 15, C, 'G', { bv: 1 }); q.b(5, 4, 23, 0, 21, -1, Y, 'm', { tx: 0.6, tz: 0.8 });
        [-1, 1].forEach(s => { q.c(5, 5, 4, s * 13.2, 9, -0.5, Y, 'm', { rz: HP }); q.c(2.6, 2.6, 5, s * 13.4, 9, -0.5, D, 'd', { rz: HP }); q.pl([[0, 0], [5, 0], [3.4, 17], [-3, 22]], 1.8, s * 14, 11, -1, Y, 'm', { ry: HP, bv: 0.4 }); });
        J.jet = [['torso', 7, 5, -21.5], ['torso', -7, 5, -21.5]]; J.mz = [['elL', 0, -35, 0.5], ['elR', 0, -35, 0.5]];
      } },
    // 2 타이탄: 회색·주황 중장갑. 큰 어깨, 해머, 왼팔 산탄포
    2: { sp: { th: 17, sh: 18, ft: 8, sx: 25, sy: 25, ua: 14, hy: 27, hx: 11 }, act: ['slam', 'shootL', 'plant'], arm: { L: [-0.6, 0.2, -0.97], R: [-0.35, 0.3, -1.0] },
      make(J) {
        const S = '#7F8AA0', O = '#FF7D14', D = '#2C3247', L = '#B8C2D4', E = '#FFD23F';
        legs(J, { A: S, B: O, D, tw: 13, sw: 16, fw: 17, fl: 27 }); arms(J, { A: S, B: O, D, U: S, w: 11, fa: 15, fw: 15 });
        const h = J.hips.k; h.b(24, 10, 17, 0, 0, 0, D, 'd'); h.b(12, 12, 6, 0, -2, 8, O, 'm', { tx: 1.3 }); [-1, 1].forEach(s => h.b(7, 11, 15, s * 13, -2, 0, S));
        const t = J.torso.k; t.b(28, 10, 19, 0, 5, 0, D, 'd'); t.b(43, 21, 28, 0, 19, 1, S, 'm', { tx: 0.95, tz: 0.8, bv: 4 }); t.b(18, 16, 7, 0, 18, 14, O, 'm', { tx: 1.25 }); t.b(8, 5, 2, 0, 20, 18, E, 'G'); [-1, 1].forEach(s => { t.b(11, 9, 5, s * 14.4, 21, 13.4, L); vents(t, s * 14.4, 14, 15, 8, 3, D); bolt(t, s * 10.6, 24, 16, L); bolt(t, s * 18.4, 24, 16, L); });
        t.b(32, 20, 12, 0, 19, -17, D, 'd'); t.b(20, 14, 5, 0, 18, -24, O); [-1, 1].forEach(s => { t.c(4.6, 5.4, 17, s * 11, 33, -16, L, 'c', { rx: -0.2 }); t.c(5.6, 5.6, 3, s * 11, 41, -17.8, O, 'm', { rx: -0.2 }); t.c(3.4, 3.4, 0.6, s * 11, 42.8, -18.2, '#FF8A2A', 'g', { rx: -0.2 }); });
        both(J, 'pd', k => { k.s(17.5, 4, 1, 0, S, 'm', { t1: 1.95, n: 20, sz: 1.08 }); k.t(17.6, 2.3, 4, 0.5, 0, O, 'm', { rx: HP, sy: 1.08 }); k.c(5.4, 5.4, 3, 16.5, 9.5, 0, O, 'm', { rz: -1.0 }); k.c(3, 3, 4, 17, 10, 0, L, 'c', { rz: -1.0 }); k.b(5, 3, 26, 3, 18, 0, O); });
        { const k = J.elL.k; [[-3.2, 3.2], [3.2, 3.2], [-3.2, -3.2], [3.2, -3.2]].forEach(q => k.c(2.5, 2.5, 13, q[0], -23, q[1], D, 'd')); k.b(15, 5, 15, 0, -18, 0, O); k.b(14, 3, 14, 0, -27, 0, L, 'c'); }
        const m = J.sub('ham', 'elR', 0, -17, 0); m.k.c(1.9, 1.9, 52, 0, 0, 12, L, 'c', { rx: HP }); [0, 6, 12].forEach(z => m.k.t(2.1, 0.7, 0, 0, z - 6, O, 'm')); m.k.b(17, 30, 17, 0, 0, 40, S, 'm', { bv: 3 }); m.k.b(19, 6, 19, 0, 13, 40, O); m.k.b(19, 6, 19, 0, -13, 40, O); m.k.b(18, 5, 6, 0, 0, 40, E, 'g');
        const q = J.head.k; q.b(14, 13, 15, 0, 5, 2, S, 'm', { tx: 0.8, tz: 0.8 }); q.b(4, 6, 16, 0, 11, 2, O); q.b(11, 3.2, 2, 0, 6.6, 9.6, '#10142A', 'd'); q.b(3.4, 1.8, 1.4, 2.8, 6.6, 10.4, E, 'G'); q.b(3.4, 1.8, 1.4, -2.8, 6.6, 10.4, E, 'G'); q.b(9, 5, 4, 0, 1.4, 8.4, L);
        J.jet = [['torso', 9, 8, -22], ['torso', -9, 8, -22]]; J.mz = [['elL', 0, -31, 0]];
      } },
    // 3 레이븐: 남색 저격형. 외눈, 긴 레일 캐논, 붉은 망토
    3: { sp: { th: 22, sh: 22, ft: 6, sx: 16.5, sy: 25, ua: 14, hy: 32, hx: 7.5 }, act: ['thrustL', 'shootR', 'shootR'], arm: { L: [-0.95, -0.52, -0.75], R: [-0.5, 0.1, -1.07] },
      make(J) {
        const N = '#3B4670', S = '#A9B4CE', D = '#1B2140', R = '#C4263A', E = '#FF3B4E', B = '#5E78C8';
        legs(J, { A: N, B: S, D, tw: 8, sw: 9, fw: 9, fl: 21 }); arms(J, { A: S, B: N, D, U: N, w: 6.5, fa: 14, fw: 7.5 });
        const h = J.hips.k; h.b(14, 7, 10, 0, 0, 0, D, 'd'); h.b(6, 9, 3, 0, -1.6, 5.5, S); [-1, 1].forEach(s => h.b(4, 12, 11, s * 8.6, -3, 0, N, 'm', { rz: s * 0.16, tx: 0.7 }));
        const t = J.torso.k; t.b(14, 11, 10, 0, 6, 0, D, 'd', { tx: 1.1 }); t.b(26, 15, 16, 0, 19, 0, N, 'm', { tx: 0.95, tz: 0.75, bv: 3 }); [-1, 1].forEach(s => { t.b(10, 9, 4, s * 6, 20, 7.6, S, 'm', { rz: s * -0.12 }); t.b(6, 1.4, 1, s * 6, 18, 9.8, B, 'g'); }); t.b(5, 7, 3, 0, 14.6, 8.4, R); t.b(18, 14, 7, 0, 19, -9, D, 'd');
        both(J, 'pd', k => { k.b(12, 9, 14, 3, 2.4, 0, N, 'm', { tx: 0.7, tz: 0.7 }); k.pl([[0, 0], [11, 4], [6, 13], [0, 8]], 9, 5, 1, 0, S, 'm', { bv: 0.7 }); });
        // 망토: 뒤에서 펄럭이는 두 쪽
        ['capeL', 'capeR'].forEach((n, i) => { const s = i ? -1 : 1, g = J.sub(n, 'torso', s * 5, 27, -9), k = g.k; k.fx = s; k.pl([[-4, 0], [11, -1], [21, -38], [23, -58], [15, -52], [9, -60], [3, -53], [-4, -57]], 0.9, 0, 0, 0, R, 'p'); k.pl([[-4, 0], [11, -1], [12.6, -5], [-4, -5]], 1.5, 0, 0, 0, N, 'm'); [2, 9].forEach(x => k.b(0.7, 44, 1.5, x + 1.5, -25, 0, '#7E1526', 'p', { rz: 0.16 * (x / 9) })); });
        const g = J.sub('gun', 'elR', 0.5, -16, 1.5), k = g.k; k.b(6, 26, 8.4, 0, -2, 0, D, 'd'); k.b(4.4, 16, 5.4, 0, 14, -1, N); k.b(7, 10, 3, 0, 1, 5, S, 'm'); k.b(2, 52, 4.4, -2.1, -36, 0, S, 'c'); k.b(2, 52, 4.4, 2.1, -36, 0, S, 'c'); k.b(1.6, 48, 1.8, 0, -35, 0, '#7FC6FF', 'G'); [-18, -34, -50].forEach(y => k.b(7.4, 3.2, 7, 0, y, 0, N)); k.c(2.4, 2.4, 14, 0, 1, 7.6, D, 'c'); k.c(2, 2, 0.6, 0, -6.2, 7.6, E, 'G');
        const q = J.head.k; q.b(11, 12, 13, 0, 6, 0, N, 'm', { tx: 0.76, tz: 0.8 }); q.b(9.5, 4, 3, 0, 6.6, 6, '#0C1024', 'd'); q.s(2, 0, 6.6, 7.4, E, 'G', { n: 10, n2: 8 }); q.b(6, 4.6, 4, 0, 1.4, 5, S); q.h([[2, 11, 4], [5, 17, 5], [4, 24, 2]], 1.5, 0.3, S, 'c'); q.h([[-2, 11, 4], [-5, 17, 5], [-4, 24, 2]], 1.5, 0.3, S, 'c'); [-1, 1].forEach(s => q.b(2.4, 9, 6, s * 6, 6, -1, S, 'm', { tz: 0.6 }));
        J.jet = [['torso', 6, 12, -13], ['torso', -6, 12, -13]]; J.mz = [['gun', 0, -63, 0]]; J.ex.push((t2, o) => { const w = o.wind, a = 0.16 + w * 0.75 + Math.sin(t2 * 3.1) * 0.05 * (1 + w * 2); J.capeL.rotation.set(a, 0, 0.05 + w * 0.1 + Math.sin(t2 * 2.3) * 0.03); J.capeR.rotation.set(a + Math.sin(t2 * 3.7) * 0.05, 0, -0.05 - w * 0.1 + Math.sin(t2 * 2.7) * 0.03); });
      } },
    // 4 스팅어: 보라 곤충형. 초록 겹눈, 집게발, 전갈 꼬리
    4: { sp: { th: 17, sh: 19, ft: 6, sx: 18, sy: 21, ua: 13, hy: 27, hz: 5, hx: 9 }, act: ['slashR', 'tail', 'thrustR'], arm: { L: [-0.75, 0.42, -0.95], R: [-0.75, 0.42, -0.95] }, lean: 0.16, crouch: 0.35,
      make(J) {
        const P = '#8E3FE0', Q = '#5B1FA8', D = '#24103F', G = '#5DFF6B', L = '#C08BFF';
        legs(J, { A: P, B: Q, D, tw: 9, sw: 10, fw: 11, fl: 19, G }); arms(J, { A: P, B: Q, D, w: 7, fa: 13, fw: 9.5, hand: 0 });
        both(J, 'ft', k => [-4, 0, 4].forEach(x => k.h([[x, -2, 10], [x * 1.4, -1.6, 17], [x * 1.6, -5.4, 21]], 2.1, 0.4, L, 'm')));
        const h = J.hips.k; h.s(9, 0, 0, -1, Q, 'm', { sy: 0.8 }); h.s(8, 0, 1, -8, P, 'm', { sz: 1.2, sy: 0.8 });
        const t = J.torso.k; [0, 1, 2].forEach(i => t.s(9 + i * 1.6, 0, 4 + i * 4, 0, i % 2 ? P : Q, 'm', { sy: 0.45, sz: 0.85 })); t.s(15.5, 0, 19, 1, P, 'm', { sy: 0.78, sz: 0.82, n: 20 }); [-1, 1].forEach(s => { t.s(7.6, s * 6.4, 19, 8, L, 'm', { sy: 0.9, sz: 0.65 }); t.b(2, 8, 2, s * 12.4, 14, 8, G, 'G', { rz: s * 0.3 }); }); t.s(9, 0, 20, -10, Q, 'm', { sy: 1.2 }); [24, 19, 14].forEach(y => t.b(8, 1.3, 2, 0, y, -18.6, G, 'g'));
        both(J, 'pd', k => { k.s(10.5, 3, 2, 0, P, 'm', { t1: 1.95, n: 18, sz: 1.05 }); k.h([[8, 8, 0], [15, 13, -1], [19, 21, -4]], 3, 0.3, L, 'm'); });
        both(J, 'el', k => { k.s(6, 0.4, -14, 0, Q, 'm', { n: 12 }); k.b(3, 8, 3, 5, -7, 0, G, 'g'); k.h([[2.4, -15, 3], [8, -23, 6], [6, -35, 5], [0.6, -41, 2]], 3.6, 0.4, P, 'm'); k.h([[-2.4, -15, -2], [-7, -23, -3], [-5, -32, -1], [-0.6, -37, 1]], 3, 0.4, L, 'm'); });
        // 꼬리: 마디 7개
        let par = 'torso', n = 7; for (let i = 0; i < n; i++) { const g = J.sub('t' + i, par, 0, i ? 9.4 : 12, i ? 0 : -14); const r = 5.6 - i * 0.42; g.k.s(r, 0, 4.6, 0, i % 2 ? Q : P, 'm', { sy: 1.05, n: 12 }); g.k.t(r * 0.86, 0.8, 0, 0.4, 0, G, 'g', { rx: HP, n2: 16, n: 5 }); par = 't' + i; }
        const st = J.sub('sting', 't6', 0, 9, 0); st.k.s(6.6, 0, 4, 0, Q, 'm', { sy: 1.15 }); st.k.h([[0, 7, 0], [0, 15, 2], [0, 21, 9], [0, 20, 17]], 3.4, 0.25, L, 'c'); st.k.s(2.4, 0, 5, 5.6, G, 'G', { n: 8 });
        const bend = [-1.05, 0.22, 0.42, 0.5, 0.48, 0.42, 0.38]; J.ex.push((t2, o) => { for (let i = 0; i < n; i++) J['t' + i].rotation.set(bend[i] - o.tail * (i < 2 ? -0.32 : 0.02) + Math.sin(t2 * 2 - i * 0.55) * 0.045, 0, Math.sin(t2 * 1.4 - i * 0.6) * 0.07); J.sting.rotation.x = 0.25 + o.tail * 0.5; });
        const q = J.head.k; q.s(11.5, 0, 6, 1, P, 'm', { sx: 1.05, sy: 0.95, n: 20 }); [-1, 1].forEach(s => { q.s(5.4, s * 6, 7, 7.4, G, 'G', { sx: 0.72, sy: 1.1, sz: 0.62, rz: s * -0.45, n: 14 }); q.h([[s * 3, -2, 8], [s * 5, -6, 12], [s * 1.6, -8, 15]], 1.8, 0.3, L, 'm'); q.h([[s * 4, 15, 2], [s * 7, 22, 6], [s * 10, 24, 12]], 0.9, 0.25, D, 'd'); }); q.b(3, 9, 15, 0, 15, -1, Q, 'm', { tx: 0.4 }); q.b(5, 3, 3, 0, -1.4, 10, D, 'd');
        J.jet = [['torso', 5, 10, -17], ['torso', -5, 10, -17]]; J.mz = [['sting', 0, 20, 17]];
      } },
    // 5 메두사: 청록·분홍 범위형. 촉수 머리카락, 긴 촉수 넷, 가슴의 빛
    5: { sp: { th: 19, sh: 19, ft: 6, sx: 16.5, sy: 23, ua: 13, hy: 30, hx: 8 }, act: ['spin', 'castR', 'castL'], arm: { L: [-0.35, 0.36, -0.7], R: [-0.35, 0.36, -0.7] },
      make(J) {
        const A = '#1FA091', B = '#F0688F', D = '#12403F', L = '#66E8D2', O = '#FFC34D';
        legs(J, { A: B, B: A, D, tw: 9.5, sw: 11.5, fw: 12, fl: 20 }); arms(J, { A, B, D, U: B, w: 7.4, fa: 13, fw: 10 });
        const h = J.hips.k; h.b(17, 9, 12, 0, 0, 0, B, 'm', { tx: 0.85 }); h.b(7, 10, 4, 0, -2, 6, A, 'm', { tx: 1.4 }); [-1, 1].forEach(s => h.b(5, 11, 12, s * 9.6, -2, 0, A, 'm', { rz: s * 0.2 }));
        const t = J.torso.k; t.b(15, 10, 11, 0, 6, 0, B, 'm', { tx: 1.15 }); t.s(16, 0, 19, 0, A, 'm', { sy: 0.72, sz: 0.76, n: 20 }); t.t(7, 1.8, 0, 18, 11.4, B, 'm'); t.s(5.6, 0, 18, 10.6, O, 'G', { sz: 0.5 }); [-1, 1].forEach(s => t.b(4, 12, 4, s * 12, 17, 8, L, 'm', { rz: s * -0.3 })); t.b(20, 15, 8, 0, 18, -11, D, 'd'); [[7, 23], [-7, 23], [7, 12], [-7, 12]].forEach(q => t.c(3.4, 4, 5, q[0], q[1], -15.4, B, 'm', { rx: HP }));
        both(J, 'pd', k => { k.s(9.6, 2.6, 1.6, 0, A, 'm', { t1: 2.0, n: 18 }); k.t(9.4, 1.3, 2.6, 0, 0, B, 'm', { rx: HP }); });
        // 촉수 넷 (마디 5개씩, 물결처럼 흔들림)
        const ten = []; [[1, 1], [-1, 1], [1, 0], [-1, 0]].forEach(([s, up], q) => { let par = 'torso'; const c = []; for (let i = 0; i < 6; i++) { const g = J.sub('v' + q + i, par, i ? 0 : s * 7, i ? 9 : up ? 23 : 12, i ? 0 : -17); const r = 3.7 - i * 0.42; g.k.c(r * 0.86, r, 10, 0, 4.6, 0, i % 2 ? A : L, 'm', { n: 10 }); g.k.s(r * 1.05, 0, 0, 0, A, 'm', { n: 10, n2: 8 }); if (i === 5) { g.k.s(3, 0, 10, 0, O, 'G', { n: 10 }); [0, 1, 2].forEach(j => { const a = j / 3 * TAU; g.k.h([[Math.cos(a) * 1.4, 10, Math.sin(a) * 1.4], [Math.cos(a) * 5, 14, Math.sin(a) * 5], [Math.cos(a) * 2.4, 19, Math.sin(a) * 2.4]], 1.3, 0.3, D, 'd'); }); } c.push(g); par = 'v' + q + i; } ten.push([c, s, up]); });
        J.ex.push((t2, o) => ten.forEach(([c, s, up], q) => c.forEach((g, i) => { const w = Math.sin(t2 * 2.4 - i * 0.75 + q * 1.6), k = o.spin; g.rotation.set(i ? 0.1 + w * 0.13 + o.cast * 0.22 : -0.75, 0, i ? s * ((up ? -0.02 : 0.03) + w * 0.12) * (1 - k) - s * 0.03 : s * (up ? -0.95 : -1.75) - s * k * 0.35); })));
        const q = J.head.k; q.s(9.6, 0, 6.5, 0, B, 'm', { sy: 1.05, n: 18 }); q.b(13, 9, 8, 0, 5.6, 5.4, A, 'm', { tx: 0.8 }); q.b(10, 4, 2, 0, 6.8, 9.4, '#0A2428', 'd'); [-1, 1].forEach(s => q.b(3.2, 2.4, 1.2, s * 2.7, 6.8, 10.4, L, 'G', { rz: s * -0.2 }));
        for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 3.3, x = Math.sin(a), y = Math.cos(a); q.h([[x * 6, 9 + y * 5, -1], [x * 13, 13 + y * 9, -3], [x * 19 + (i % 2 ? 2 : -2), 10 + y * 12, -6], [x * 20, 4 + y * 12, -4]], 2.9, 1, i % 2 ? B : A, 'm', { seg: 12 }); }
        J.jet = [['torso', 0, 8, -15]]; J.mz = [['elR', 0, -20, 0]];
      } },
    // 6 골렘: 바위 갑옷. 초록 빛 틈, 둥근 방패, 창
    6: { sp: { th: 17, sh: 18, ft: 8, sx: 23, sy: 24, ua: 14, hy: 26, hx: 10.5 }, act: ['thrustR', 'castL', 'shield'], arm: { L: [-0.7, 0.35, -0.95], R: [-0.45, 0.2, -1.1] },
      make(J) {
        const A = '#9A8052', B = '#B79C68', D = '#5A4830', G = '#9BFF3D', M = '#6F8A3A';
        legs(J, { A, B, D, m: 's', dm: 's', tw: 13, sw: 16, fw: 17, fl: 25 }); arms(J, { A, B, D, m: 's', dm: 's', w: 11, fa: 15, fw: 15 });
        const crack = (k, x, y, z, l, r, o) => k.b(l, 1.2, 1.4, x, y, z, G, 'G', Object.assign({ rz: r, bv: 0.3 }, o));
        both(J, 'kn', k => { crack(k, 1, -9, 8.6, 9, 1.1); crack(k, -1, -5, 8.8, 5, -0.5); }); both(J, 'th', k => crack(k, 1, -9, 7.6, 8, 0.8));
        const h = J.hips.k; h.b(24, 11, 17, 0, 0, 0, D, 's', { bv: 3 }); h.b(12, 11, 6, 0, -2, 8, B, 's', { tx: 1.3 });
        const t = J.torso.k; t.b(27, 11, 18, 0, 5, 0, D, 's', { bv: 3 }); t.b(42, 22, 27, 0, 19, 0, A, 's', { tx: 0.9, tz: 0.8, bv: 5 }); [-1, 1].forEach(s => t.b(17, 13, 7, s * 9.4, 20, 12, B, 's', { rz: s * 0.1, bv: 2.6 })); crack(t, 0, 19, 14.6, 17, HP); crack(t, 7, 14, 15.4, 11, 0.5); crack(t, -8, 16, 15.4, 9, -0.7); crack(t, 13, 24, 14.8, 8, -0.4); t.s(3.6, 0, 26, 12.6, G, 'G', { n: 8 }); t.b(30, 19, 9, 0, 19, -15, D, 's', { bv: 3 }); [[-8, 24], [8, 24], [-8, 13], [8, 13]].forEach(q => t.r(5, q[0], q[1], -20, B, 's')); t.b(18, 3, 12, -8, 31, -3, M, 'p', { rz: 0.05 });
        both(J, 'pd', k => { k.r(17, 5, 3, 0, A, 's', { sy: 0.82, rx: 0.4, ry: 0.3 }); k.r(10, 9, 11, -2, B, 's', { sy: 0.7 }); crack(k, 9, 3, 14, 12, 0.6, { ry: 0.4 }); k.b(12, 2.4, 11, 7, 15.6, -2, M, 'p', { rz: -0.15 }); });
        const sd = J.sub('shd', 'elL', 6, -12, 0), k = sd.k; k.c(23, 23, 4, 0, 0, 0, A, 's', { rz: HP, n: 22 }); k.t(22, 2.8, 0.6, 0, 0, B, 's', { ry: HP }); k.s(7, 2, 0, 0, B, 's', { sx: 0.7, n: 12 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; k.b(1.4, 14, 1.4, 2.4, Math.cos(a) * 13, Math.sin(a) * 13, G, 'G', { rx: a, bv: 0.3 }); }
        const sp = J.sub('spr', 'elR', 0, -17, 0); sp.k.c(1.8, 1.8, 74, 0, 0, 12, D, 's', { rx: HP }); sp.k.pl([[0, 0], [6.4, 8], [0, 28], [-6.4, 8]], 2, 0, 0, 48, '#CFE0C8', 'c', { rx: HP, bv: 0.6 }); sp.k.t(2.6, 1, 0, 0, 47, G, 'G'); 
        const q = J.head.k; q.b(15, 13, 15, 0, 5, 1, A, 's', { tx: 0.76, tz: 0.8, bv: 3 }); q.b(16, 4, 6, 0, 9, 7, B, 's'); [-1, 1].forEach(s => q.b(3.6, 2.2, 1.6, s * 3.3, 5.4, 8.8, G, 'G', { rz: s * -0.15 })); q.b(8, 3, 3, 0, 0.6, 8, D, 's');
        J.jet = [['torso', 8, 6, -21], ['torso', -8, 6, -21]]; J.mz = [['shd', 4, 0, 0]];
      } },
    // 7 블레이즈: 빨강·검정 화염형. 팔 화염포, 등 연료통과 로켓
    7: { sp: { th: 18, sh: 18, ft: 7, sx: 21.5, sy: 24, ua: 13, hy: 27, hx: 9.5 }, act: ['shootR', 'shootL', 'jump'], arm: { L: [-0.55, 0.22, -1.02], R: [-0.55, 0.16, -1.02] },
      make(J) {
        const R = '#D9291C', D = '#241A22', O = '#FF9320', S = '#8A8FA0', Y = '#FFD04A';
        legs(J, { A: R, B: D, D, tw: 11, sw: 13.5, fw: 14, fl: 24, G: O }); arms(J, { A: R, B: O, D, w: 9, fa: 14, fw: 12.5, hand: 0 });
        both(J, 'kn', k => { k.pl([[-4, -4], [-2.4, 3], [-1, 0], [0.4, 6], [2, 0.6], [3.4, 3.6], [4, -4]], 1, 0, -10.5, 7.6, O, 'g'); });
        const h = J.hips.k; h.b(20, 9, 15, 0, 0, 0, D, 'd'); h.b(9, 11, 5, 0, -2, 7, R, 'm', { tx: 1.3 }); [-1, 1].forEach(s => h.b(6, 10, 13, s * 11, -1, 0, R));
        const t = J.torso.k; t.b(23, 10, 15, 0, 5, 0, D, 'd'); t.b(36, 20, 23, 0, 18, 0, R, 'm', { tx: 0.92, tz: 0.8, bv: 3.6 }); [-1, 1].forEach(s => { t.b(12, 9, 4, s * 9.6, 20.4, 10.8, D, 'd', { rz: s * -0.1 }); vents(t, s * 9.6, 23, 13, 8.6, 3, O, 2.6, 'G'); }); t.b(6, 14, 4, 0, 16, 12, Y); t.c(2.2, 2.2, 1.4, 0, 18, 14.4, O, 'G', { rx: HP });
        t.b(26, 18, 9, 0, 18, -14, D, 'd'); [-1, 1].forEach(s => { t.c(6, 6, 22, s * 9, 19, -20, S, 'c'); t.s(6, s * 9, 30, -20, R, 'm', { t1: HP }); t.t(6.1, 1, s * 9, 22, -20, O, 'm', { rx: HP }); t.t(6.1, 1, s * 9, 14, -20, O, 'm', { rx: HP }); t.c(4, 6.4, 6, s * 9, 5.4, -20, D, 'd'); t.c(4, 4, 0.7, s * 9, 2.2, -20, O, 'G'); t.c(4.8, 4.8, 18, s * 17, 38, -9, S, 'c', { rx: 1.05 }); t.c(5.6, 5.6, 4, s * 17, 42, -1.4, R, 'm', { rx: 1.05 }); t.c(3.6, 3.6, 0.6, s * 17, 43.2, 0.8, O, 'G', { rx: 1.05 }); });
        both(J, 'pd', k => { k.b(19, 13, 21, 4, 3, 0, R, 'm', { tx: 0.72, tz: 0.76, bv: 4 }); k.pl([[-7, -5], [-5, 2], [-3, -1], [0, 6], [2.4, 0], [5, 3.6], [7, -5]], 1.2, 13, 1.6, 0, O, 'g', { ry: HP, rz: 0.28, or: 'YXZ' }); k.b(20, 2.6, 22, 4, -3.4, 0, D, 'd'); });
        both(J, 'el', k => { k.c(6.4, 7.4, 9, 0, -17, 0, D, 'd'); k.c(4, 5, 17, 0, -28, 0, S, 'c'); k.c(5.6, 4.6, 6, 0, -37, 0, D, 'd'); k.c(3.6, 3.6, 0.8, 0, -40.2, 0, O, 'G'); k.t(5, 1, 0, -24, 0, O, 'm', { rx: HP }); k.h([[5, -10, -3], [10, -18, -4], [4.4, -28, -2]], 1.2, 1.2, D, 'p'); });
        const q = J.head.k; q.b(13, 12, 14, 0, 5.4, 1, R, 'm', { tx: 0.78, tz: 0.8 }); q.b(3.4, 5, 15, 0, 12, 0.6, O); q.b(10.6, 3, 2, 0, 6.4, 8, D, 'd'); q.b(9, 1.7, 1.2, 0, 6.4, 9, Y, 'G'); q.b(8, 5, 4, 0, 1.6, 7, D, 'd'); vents(q, 0, 2.6, 9.2, 5, 2, S);
        J.jet = [['torso', 9, 1, -20], ['torso', -9, 1, -20]]; J.mz = [['elR', 0, -42, 0], ['elL', 0, -42, 0]];
      } },
    // 8 프로스트: 흰색·하늘색 빙결형. 어깨 얼음 수정, 오른팔 회전 냉각포
    8: { sp: { th: 18, sh: 18, ft: 7, sx: 19.5, sy: 22, ua: 13, hy: 28, hx: 9.5 }, act: ['slashL', 'shootR', 'castL'], arm: { L: [-0.5, 0.26, -0.9], R: [-0.55, 0.14, -1.02] },
      make(J) {
        const W = '#EAF4FF', B = '#4FB4EE', D = '#27406E', I = '#B4ECFF', S = '#A9BBD6', E = '#8FF0FF';
        legs(J, { A: W, B, D, tw: 10.5, sw: 14, fw: 15, fl: 23, G: E }); arms(J, { A: W, B, D, w: 8, fa: 13, fw: 12 });
        const h = J.hips.k; h.b(19, 9, 14, 0, 0, 0, D, 'd'); h.b(9, 10, 4, 0, -2, 7, B, 'm', { tx: 1.3 }); [-1, 1].forEach(s => h.b(6, 9, 13, s * 10.6, -1, 0, W));
        const t = J.torso.k; t.b(20, 9, 14, 0, 5, 0, D, 'd'); t.s(18.5, 0, 17, 0, W, 'm', { sy: 0.74, sz: 0.76, n: 24, n2: 16 }); t.b(16, 9, 5, 0, 17, 11.4, S, 'c', { bv: 2 }); t.b(12, 4, 2, 0, 17, 14, E, 'G'); [-1, 1].forEach(s => t.b(4, 13, 6, s * 13.6, 16, 7.4, B, 'm', { rz: s * -0.24 })); t.b(20, 17, 9, 0, 18, -12, B); t.b(12, 12, 3, 0, 18, -17, D, 'd'); t.b(8, 8, 2, 0, 18, -18.6, E, 'G');
        const cry = (k, x, y, z, l, r, rx, rz) => { k.put(new T.CylinderGeometry(r, r * 0.8, l * 0.62, 6), I, 'i', x, y, z, { rx, rz }); const q = new T.Vector3(0, l * 0.46, 0).applyEuler(new T.Euler(rx, 0, rz)); k.put(new T.ConeGeometry(r, l * 0.32, 6), '#F2FCFF', 'i', x + q.x, y + q.y, z + q.z, { rx, rz }); };
        both(J, 'pd', k => { k.s(11.5, 3, 1, 0, W, 'm', { t1: 1.95, n: 20 }); k.t(11.4, 1.4, 3, 0, 0, B, 'm', { rx: HP }); cry(k, 7, 15, 0, 27, 4, 0, -0.42); cry(k, 13, 9, 4, 20, 3.2, 0.35, -0.95); cry(k, 1, 14, -5, 19, 3, -0.4, -0.1); cry(k, 12, 9, -6, 16, 2.8, -0.45, -0.85); });
        { const k = J.elL.k; k.fx = 1; k.pl([[-2.6, 0], [2.6, 0], [4, -14], [0, -32], [-4, -14]], 1.8, 1, -15, 7, I, 'i', { bv: 0.7 }); }
        { const k = J.elR.k; k.c(9, 8, 14, 0, -17, 0, W, 'm', { n: 20 }); k.t(9, 1.6, 0, -23, 0, B, 'm', { rx: HP }); k.b(5, 10, 5, 9, -17, 0, B); const g = J.sub('gat', 'elR', 0, -24, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.k.c(1.8, 1.8, 17, Math.cos(a) * 5, -8, Math.sin(a) * 5, S, 'c', { n: 10 }); g.k.c(1.1, 1.1, 0.5, Math.cos(a) * 5, -16.7, Math.sin(a) * 5, D, 'd', { n: 8 }); } g.k.c(7.4, 7.4, 2, 0, -11, 0, D, 'd'); g.k.c(1.6, 1.6, 16, 0, -8, 0, E, 'G'); }
        const q = J.head.k; q.s(13, 0, 8.6, 0, W, 'm', { sy: 0.94, sz: 0.92, n: 24, n2: 16 }); q.b(20, 10, 9, 0, 8, 9.8, '#131C3C', 'c', { bv: 3.4 }); [-1, 1].forEach(s => { q.b(4.6, 5, 1.4, s * 4.4, 8.4, 14.3, E, 'G', { bv: 1 }); q.c(4.4, 4.4, 3.6, s * 12.8, 8, -0.4, B, 'm', { rz: HP }); }); q.b(4, 3, 17, 0, 20, -1, B, 'm', { tx: 0.6, tz: 0.7 });
        J.jet = [['torso', 0, 8, -18]]; J.mz = [['gat', 0, -19, 0]]; J.ex.push((t2, o) => { J.gat.rotation.y = o.gun; });
      } },
    // 9 엔젤: 민트 지원형. 빛 고리, 날개, 십자 지팡이
    9: { sp: { th: 20, sh: 20, ft: 6, sx: 16, sy: 23, ua: 13, hy: 30, hx: 7.6 }, act: ['thrustR', 'shootR', 'lift'], arm: { L: [-0.2, 0.3, -0.5], R: [-0.6, 0.14, -0.95] }, hover: 7,
      make(J) {
        const W = '#EFFBF5', M = '#5FD3A0', D = '#24483F', E = '#6BFFE0', S = '#A8C8C0', G = '#6DFF9A';
        legs(J, { A: W, B: M, D, tw: 8.4, sw: 10, fw: 10, fl: 20, G: E }); arms(J, { A: W, B: M, D, w: 6.8, fa: 13, fw: 8.6 });
        const h = J.hips.k; h.b(14, 8, 11, 0, 0, 0, D, 'd'); h.b(7, 10, 4, 0, -2, 5.4, M, 'm', { tx: 1.4 }); [-1, 1].forEach(s => h.b(4.4, 12, 11, s * 8.8, -2.6, 0, W, 'm', { rz: s * 0.2, tx: 0.7 }));
        const t = J.torso.k; t.b(14, 10, 10, 0, 6, 0, D, 'd', { tx: 1.15 }); t.s(15, 0, 18.6, 0, W, 'm', { sy: 0.74, sz: 0.72, n: 22, n2: 14 }); t.b(4, 11, 3, 0, 18.6, 10.8, G, 'G'); t.b(11, 4, 3, 0, 18.6, 10.8, G, 'G'); [-1, 1].forEach(s => t.b(4, 12, 6, s * 11, 18, 6, M, 'm', { rz: s * -0.26 })); t.b(15, 14, 7, 0, 18.6, -10, M); [-1, 1].forEach(s => { t.c(3.2, 3.8, 6, s * 4.6, 12, -14.6, S, 'c', { rx: 0.5 }); });
        ['wgL', 'wgR'].forEach((n, i) => { const s = i ? -1 : 1, g = J.sub(n, 'torso', s * 6, 24, -13), k = g.k; k.fx = s; for (let j = 0; j < 5; j++) { const a = 0.95 - j * 0.36, l = 41 - j * 5.4; k.pl([[0, -2.4], [l * 0.55, -3.4], [l, 0], [l * 0.55, 3], [0, 2.4]], 1.1, 2, 0, -j * 0.8, W, 'm', { rz: a, bv: 0.3 }); k.pl([[l * 0.42, -1.5], [l * 0.95, 0], [l * 0.42, 1.4]], 1.9, 2, 0, -j * 0.8, E, 'G', { rz: a }); } k.s(5, 2, 0, 0, M, 'm', { n: 12 }); });
        both(J, 'pd', k => { k.s(8.8, 2.4, 1.6, 0, W, 'm', { t1: 2.0, n: 18 }); k.t(8.7, 1.2, 2.4, 0, 0, M, 'm', { rx: HP }); });
        const st = J.sub('stf', 'elR', 0, -16, 0), k = st.k; k.c(1.5, 1.5, 58, 0, -4, 0, S, 'c'); k.t(8, 1.5, 0, -38, 0, W, 'm'); k.b(4, 14, 3, 0, -38, 0, G, 'G'); k.b(14, 4, 3, 0, -38, 0, G, 'G'); k.b(5, 4, 5, 0, -28, 0, M);
        const q = J.head.k; q.s(11.6, 0, 8, 0, W, 'm', { sy: 0.96, sz: 0.92, n: 22, n2: 16 }); q.b(18, 10, 8, 0, 7.4, 8.8, '#15332E', 'c', { bv: 3.2 }); [-1, 1].forEach(s => { q.b(2.6, 4.8, 1.2, s * 3.8, 8.4, 12.9, E, 'G', { bv: 0.8 }); q.c(4, 4, 3, s * 11.4, 8, 0, M, 'm', { rz: HP }); q.pl([[0, 0], [7, 9], [9, 16], [1, 8]], 1.4, s * 11, 9, -1, M, 'm', { sx: s, bv: 0.3 }); }); q.b(5, 1.1, 1.2, 0, 4.4, 12.9, E, 'G', { bv: 0.3 });
        const hl = J.sub('halo', 'head', 0, 26, 0); hl.k.t(10.5, 1.3, 0, 0, 0, E, 'G', { rx: HP, n2: 34 });
        J.jet = [['torso', 4.6, 9, -17], ['torso', -4.6, 9, -17]]; J.mz = [['stf', 0, -47, 0]]; J.ex.push((t2, o) => { const f = Math.sin(t2 * 3) * 0.1 + o.wind * 0.35; J.wgL.rotation.set(0, 0.42 + f, 0.06 + f * 0.4); J.wgR.rotation.set(0, -0.42 - f, -0.06 - f * 0.4); J.halo.position.y = 26 + Math.sin(t2 * 2.2) * 1.2; J.halo.rotation.set(0.12, t2, 0); });
      } },
    // 10 팬텀: 보라·검정 암살자. 매끈한 투구, 휘어진 두 칼
    10: { sp: { th: 21, sh: 21, ft: 6, sx: 16.5, sy: 24, ua: 13, hy: 31, hx: 7.6 }, act: ['slashB', 'throwL', 'lift'], arm: { L: [-0.45, 0.4, -0.8], R: [-0.45, 0.4, -0.8] }, lean: 0.14, crouch: 0.28,
      make(J) {
        const P = '#7A55D0', K = '#221F38', D = '#12101F', L = '#A98BF5', E = '#FF3DF0', S = '#D6DAEA';
        legs(J, { A: P, B: K, D, tw: 8.6, sw: 9.6, fw: 9.6, fl: 21 }); arms(J, { A: P, B: K, D, U: K, w: 6.8, fa: 13, fw: 8.4 });
        const h = J.hips.k; h.b(14, 8, 10, 0, 0, 0, K, 'd'); h.b(6, 9, 3, 0, -2, 5.4, L, 'm', { tx: 1.3 }); [-1, 1].forEach(s => h.b(4, 13, 10, s * 8.6, -3, 0, P, 'm', { rz: s * 0.2, tx: 0.7 }));
        const t = J.torso.k; t.b(14, 11, 10, 0, 6, 0, K, 'd', { tx: 1.2 }); t.b(27, 15, 16, 0, 19, 0, K, 'm', { tx: 0.95, tz: 0.76, bv: 3 }); [-1, 1].forEach(s => { t.b(10, 9, 4, s * 6.4, 20.4, 7.4, P, 'm', { rz: s * 0.14 }); t.b(1.2, 10, 1, s * 3, 13, 8.4, E, 'G', { rz: s * 0.5 }); }); t.b(17, 14, 7, 0, 19, -8.6, P); vents(t, 0, 23, -12.6, 8, 4, E, 2.6, 'g');
        both(J, 'pd', k => { k.b(15, 10, 15, 3.6, 2.6, 0, P, 'm', { tx: 0.62, tz: 0.72, bv: 2.6 }); k.pl([[0, 0], [13, 3], [18, 14], [4, 7]], 3, 4, 3, 0, L, 'm', { bv: 0.5 }); });
        ['blL', 'blR'].forEach((n, i) => { const g = J.sub(n, i ? 'elR' : 'elL', 0, -15.6, 0); g.k.b(3, 4, 11, 0, 0, 0, K, 'd'); g.k.pl([[-3, 0], [3, 0], [6.4, 12], [5, 26], [-3, 40], [1, 24], [0.4, 12]], 1.2, 0, 0, 5, S, 'c', { rx: -HP + Math.PI, ry: 0, bv: 0.4 }); g.k.pl([[2.6, 3], [6.8, 13], [5.6, 26], [-2.6, 39], [3.6, 25], [4.6, 13]], 1.9, 0, 0, 5, E, 'g', { rx: -HP + Math.PI }); });
        const q = J.head.k; q.b(11.4, 12, 14, 0, 6, 0, K, 'm', { tx: 0.8, tz: 0.8, bv: 3 }); q.b(4.6, 6, 19, 0, 12.6, -2, P, 'm', { tx: 0.5, tz: 0.76, bv: 1.4 }); q.b(10.4, 2.4, 3, 0, 6.8, 6.6, E, 'G', { bv: 0.7 }); q.b(7, 5, 4, 0, 1.6, 5.6, P, 'm', { tx: 1.2 }); [-1, 1].forEach(s => q.b(2, 8, 9, s * 6, 5.6, -1, L, 'm', { tz: 0.6 }));
        J.jet = [['torso', 5, 12, -13], ['torso', -5, 12, -13]]; J.mz = [['blL', 0, 0, 24]];
      } },
    // 11 볼텍스: 남보라 중력형. 뿔 투구, 가슴의 도는 원자 고리, 번개 손
    11: { sp: { th: 18, sh: 18, ft: 8, sx: 22.5, sy: 24, ua: 14, hy: 28, hx: 10 }, act: ['punchR', 'castL', 'lift'], arm: { L: [-0.75, 0.26, -0.75], R: [-0.4, 0.3, -0.9] },
      make(J) {
        const A = '#4A45B8', B = '#8D7BF2', D = '#1D1A48', E = '#D07BFF', Y = '#E8B83A', C = '#9AD0FF';
        legs(J, { A, B, D, tw: 12, sw: 14, fw: 15, fl: 24 }); arms(J, { A, B, D, w: 9.4, fa: 15, fw: 14 });
        const h = J.hips.k; h.b(21, 9, 15, 0, 0, 0, D, 'd'); h.b(10, 11, 5, 0, -2, 7, B, 'm', { tx: 1.3 }); h.b(22, 2.4, 16, 0, 3.6, 0, Y); [-1, 1].forEach(s => h.b(6, 11, 13, s * 11.4, -2, 0, A));
        const t = J.torso.k; t.b(23, 10, 15, 0, 5, 0, D, 'd'); t.b(38, 21, 24, 0, 18.6, 0, A, 'm', { tx: 0.94, tz: 0.78, bv: 4 }); t.c(9.6, 9.6, 3, 0, 18.6, 11.4, '#0D0A28', 'd', { rx: HP, n: 24 }); t.t(9.8, 1.4, 0, 18.6, 12.6, Y, 'm', { n2: 30 }); [-1, 1].forEach(s => t.b(7, 13, 4, s * 14.6, 19, 10.6, B)); t.b(26, 18, 10, 0, 18, -14.4, D, 'd'); [-1, 1].forEach(s => { t.c(4.6, 5.4, 15, s * 7.6, 17, -20, B); t.c(3.8, 3.8, 0.7, s * 7.6, 9, -20, E, 'G'); });
        ['at0', 'at1', 'at2'].forEach((n, i) => { const g = J.sub(n, 'torso', 0, 18.6, 14.4); g.k.t(7.4, 0.55, 0, 0, 0, E, 'G', { sy: 0.42, n: 5 }); g.k.s(1.3, 7.4, 0, 0, C, 'G', { n: 8 }); g.rotation.z = i * Math.PI / 3; }); J.torso.k.s(2.4, 0, 18.6, 14, '#FFFFFF', 'G', { n: 10 });
        both(J, 'pd', k => { k.s(15.5, 4, 1, 0, A, 'm', { t1: 1.95, n: 20, sz: 1.06 }); k.t(15.6, 2, 4, 0.4, 0, B, 'm', { rx: HP, sy: 1.06 }); k.h([[8, 13, 0], [14, 20, 0], [15, 29, 0]], 3, 0.3, Y, 'c'); });
        both(J, 'el', k => { k.t(8.4, 1.5, 0, -11, 0, Y, 'm', { rx: HP }); k.t(8, 1.1, 0, -6.4, 0, E, 'G', { rx: HP }); k.b(12, 8, 12, 0, -18.6, 0, B, 'm', { bv: 2 }); [-1, 0, 1].forEach(x => k.b(3.2, 6, 4, x * 3.9, -24, 1, D, 'd')); });
        const q = J.head.k; q.b(13, 13, 14, 0, 5.6, 1, A, 'm', { tx: 0.78, tz: 0.8, bv: 2.6 }); [-1, 1].forEach(s => { q.h([[s * 5, 9, 1], [s * 12, 12, 2], [s * 14, 20, 4], [s * 10, 27, 6]], 3, 0.4, Y, 'c'); q.b(3.8, 1.8, 1.4, s * 3, 6.6, 8.2, E, 'G', { rz: s * 0.24 }); }); q.b(3, 12, 3, 0, 6, 8, B, 'm', { tx: 0.7 }); q.b(8, 4, 3, 0, 0.8, 6.8, B);
        J.jet = [['torso', 7.6, 7, -20], ['torso', -7.6, 7, -20]]; J.mz = [['elL', 0, -29, 0]]; J.spark = [['elL', 0, -28, 0]]; J.ex.push((t2, o) => { for (let i = 0; i < 3; i++) J['at' + i].rotation.set(Math.sin(t2 * 1.1 + i) * 0.5, Math.cos(t2 * 0.9 + i) * 0.5, i * Math.PI / 3 + t2 * 1.6 * (i % 2 ? -1 : 1)); });
      } },
    // 12 스파이더: 국방색·노랑 설치형. 네 다리 몸통, 위쪽 쌍열포, 오른팔 포
    12: { sp: { quad: 1, th: 17, sh: 17, ft: 0, sx: 19, sy: 17, ua: 7, hy: 27, hx: 10 }, act: ['stab', 'shootR', 'plant'], arm: { L: [-0.5, 0.2, -1.05], R: [-0.5, 0.2, -1.05] },
      make(J) {
        const A = '#7C8A3A', B = '#F2B71E', D = '#2B3024', L = '#A7B558', E = '#D8FF4A', S = '#8C95A0';
        const h = J.hips.k; h.c(14, 11, 9, 0, 0, 0, D, 'd', { n: 18 }); h.c(16, 16, 4, 0, 4, 0, B, 'm', { n: 18 }); h.c(12, 9, 4, 0, -5, 0, A, 'm', { n: 18 });
        const t = J.torso.k; t.s(20, 0, 14, 0, A, 'm', { sy: 0.82, sz: 0.92, n: 24, n2: 16 }); t.b(30, 5, 30, 0, 3, 0, D, 'd', { bv: 2 }); t.t(17.4, 1.5, 0, 14, 0, B, 'm', { ry: HP }); [[-5.4, 17, 4.4], [5.4, 17, 4.4], [0, 9.5, 3]].forEach(q => { t.c(q[2] + 1.4, q[2] + 1.8, 3, q[0], q[1], 16.4 + (q[1] < 12 ? 1 : 0), D, 'd', { rx: HP + 0.1 }); t.s(q[2], q[0], q[1], 17.4 + (q[1] < 12 ? 1 : 0), E, 'G', { sz: 0.5, n: 12 }); }); for (let i = -2; i <= 2; i++) t.b(3, 7, 2, i * 5.6, 4, 15.4, i % 2 ? D : B, i % 2 ? 'd' : 'm', { rz: 0.5 }); t.b(18, 15, 9, 0, 14, -18, D, 'd'); [-1, 1].forEach(s => t.c(3, 3, 12, s * 5, 19, -22, S, 'c')); t.b(12, 4, 2, 0, 11, -23, B);
        J.head.position.set(0, 30, 0); const q = J.head.k; q.c(7, 8.4, 4, 0, 1, 0, D, 'd'); q.b(15, 9, 17, 0, 6.6, -1, A, 'm', { tx: 0.8, tz: 0.84 }); [-1, 1].forEach(s => { q.c(1.8, 1.8, 22, s * 3.4, 7, 17, S, 'c', { rx: HP }); q.c(2.7, 2.7, 4, s * 3.4, 7, 27, D, 'd', { rx: HP }); }); q.b(4, 3, 6, 0, 12, -2, B); q.b(3.6, 2, 1, 0, 8, 7.8, E, 'G');
        both(J, 'pd', k => { k.s(6.4, 0, 0, 0, D, 'd', { n: 12 }); k.b(8, 8, 9, 1.4, -3, 0, B); });
        { const k = J.elR.k; k.b(9, 15, 10, 0, -7, 0, A); k.b(10, 3, 11, 0, -10, 0, B); k.c(3.4, 4, 13, 0, -20, 0, D, 'd'); k.c(4.4, 4.4, 4, 0, -27, 0, S, 'c'); k.c(3, 3, 0.6, 0, -29.2, 0, '#FFFFFF', 'g'); }
        { const k = J.elL.k; k.b(9, 14, 10, 0, -6.6, 0, A); k.b(10, 3, 11, 0, -10, 0, B); k.pl([[-3.6, 0], [3.6, 0], [0, -25]], 3.4, 0, -13, 0, S, 'c', { bv: 0.8 }); }
        // 네 다리: 마디 셋
        J.q = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z], i) => { const a = J.sub('qa' + i, 'hips', x * 10, 1, z * 9), b = J.sub('qb' + i, 'qa' + i, 0, 0, 5), c = J.sub('qc' + i, 'qb' + i, 0, 0, 25); a.k.s(5.4, 0, 0, 2, D, 'd', { n: 12 }); a.k.c(5.6, 5.6, 7, 0, 0, 5, B, 'm', { rz: HP }); b.k.b(8, 8, 23, 0, 0, 12.5, A, 'm', { bv: 1.8 }); b.k.b(5, 3, 15, 0, 5, 12, B); b.k.c(1.2, 1.2, 18, 3, -4.6, 12, S, 'c', { rx: HP }); c.k.c(5.8, 5.8, 8.6, 0, 0, 0, B, 'm', { rz: HP }); c.k.c(2.6, 2.6, 9.4, 0, 0, 0, D, 'd', { rz: HP }); c.k.b(8.6, 30, 9.4, 0, -17, 1, A, 'm', { tx: 0.86, tz: 0.8 }); for (let j = 0; j < 4; j++) c.k.b(9.2, 2.2, 10, 0, -22 - j * 3, 1.2, j % 2 ? D : B, 'm', { bv: 0.3 }); c.k.b(11, 5, 13, 0, -34, 1.4, D, 'd', { tx: 0.8, tz: 0.7 }); return { a, b, c, yaw: Math.atan2(x * 1.15, z), ph: i === 0 || i === 3 ? 0 : 0.5 }; });
        J.jet = [['torso', 5, 12, -23], ['torso', -5, 12, -23]]; J.mz = [['elR', 0, -31, 0]];
      } }
  };

  /* ---------- 만들기 ---------- */
  function build(id, mat) {
    const d = DEF[id], J = rig(d.sp); d.make(J); J.def = d; J.meshes = [];
    J.all.forEach(g => { if (!g.k.aP.length) return; const m = new T.Mesh(g.k.geo(), mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); g.k = null; J.meshes.push(m); });
    J.st = { ph: Math.random() * 6, act: null, u: 0, lx: 0, tail: 0, spin: 0, cast: 0, gun: 0, wind: 0, leg: null, sx: 0, sz: 0, hit: 0, lean: 0, roll: 0, boost: 0, t: Math.random() * 9 }; return J;
  }
  const at = (J, q, out) => { const g = J[q[0]]; g.updateWorldMatrix(true, false); return out.set(q[1], q[2], q[3]).applyMatrix4(g.matrixWorld); };

  /* ---------- 움직임 ----------
   * s: { yaw 조준, vx·vz 움직임(1/60초마다 점), air 떠 있는 높이 0~1, stun, chg 힘 모으기 0~1(-1 없음), shield, dead } */
  const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  function fire(J, k, act) { J.st.act = act || J.def.act[k]; J.st.u = 0; }   // act = 스킬 동작 이름 (skills.js 표)
  function pose(J, s, dt, scale) {
    const o = J.st, d = J.def, sp = J.sp, L = J.L, v = Math.hypot(s.vx, s.vz), k8 = 1 - Math.exp(-dt * 8), k14 = 1 - Math.exp(-dt * 14); o.t += dt; const t = o.t;
    // 다리는 가는 쪽, 윗몸은 상대 쪽. 뒤로 갈 때는 다리를 돌리지 않고 뒷걸음
    let mv = v > 0.35 ? Math.atan2(s.vx, s.vz) : null, dir = 1; if (o.leg == null) o.leg = s.yaw;
    if (mv != null) { const rel = wrap(mv - s.yaw); if (Math.abs(rel) > 1.85) { mv += Math.PI; dir = -1; } o.leg += wrap(mv - o.leg) * k8; } else o.leg += wrap(s.yaw - o.leg) * k8 * 0.4;
    const tw = clamp(wrap(s.yaw - o.leg), -1.5, 1.5); o.leg = s.yaw - tw; J.root.rotation.y = o.leg;
    const run = clamp(v / 2.6, 0, 1), dash = clamp((v - 4.6) / 3, 0, 1); o.boost += (dash - o.boost) * k14; o.ph += dir * v * 60 * dt / (scale * 74) * TAU * (1 - o.boost * 0.7); o.wind += (clamp(v / 6, 0, 1) - o.wind) * k8;
    // 기울기: 빨라질 때 앞으로, 옆으로 갈 때 옆으로
    const fx = s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw), sx = s.vx * Math.cos(s.yaw) - s.vz * Math.sin(s.yaw); o.lean += (clamp(fx * 0.045, -0.2, 0.42) - o.lean) * k8; o.roll += (clamp(-sx * 0.035, -0.26, 0.26) - o.roll) * k8;
    const B = o.boost, air = s.air || 0, st = s.stun ? 1 : 0, cr = (d.crouch || 0.16) + (s.chg >= 0 ? 0.12 : 0) + (s.crouch || 0); let base = 0;
    if (!sp.quad) {
      const A = 0.62 * run * (1 - B), low = [];
      ['L', 'R'].forEach((n, i) => {
        const p = o.ph + i * Math.PI, sn = Math.sin(p), cs = Math.cos(p); let a = -A * sn - cr * 0.9, kn = cr * 1.9 + Math.max(0, cs) * 1.05 * run * (1 - B);
        a = lerp(a, i ? 0.35 : -0.75, B); kn = lerp(kn, i ? 0.75 : 0.95, B); if (d.hover) { a = lerp(a, 0.12 + i * 0.1 + run * 0.3 * dir, 0.75); kn = lerp(kn, 0.25 + i * 0.12 + run * 0.3, 0.75); }
        a = lerp(a, i ? 0.25 : -0.9, air); kn = lerp(kn, i ? 0.8 : 1.5, air);
        J['th' + n].rotation.set(a, 0, (i ? -1 : 1) * (0.07 + 0.05 * B)); J['kn' + n].rotation.x = kn; const ftA = -(a + kn) + (air > 0.1 || d.hover ? 0.5 : Math.max(0, cs) * 0.35 * run); J['ft' + n].rotation.x = clamp(ftA, -1.1, 0.8);
        low.push(L.th * Math.cos(a) + L.sh * Math.cos(a + kn));
      });
      base = Math.max(low[0], low[1]) + L.ft + 1; if (d.hover) base += d.hover + Math.sin(t * 2.6) * 1.6;
    } else {
      base = 25 - cr * 14 + Math.sin(t * 2) * 0.5 + Math.abs(Math.sin(o.ph * 1.0)) * 1.4 * run;
      J.q.forEach(q => { const p = o.ph * 0.9 + q.ph * TAU, sw = Math.sin(p) * run * (1 - B), up = Math.max(0, Math.cos(p)) * run * (1 - B) + air * 0.8, rise = 0.62 - up * -0.45 - B * 0.22; q.a.rotation.set(0, q.yaw + sw * -0.42 * Math.sign(Math.cos(q.yaw)) * Math.sign(Math.sin(q.yaw)), 0, 'YXZ'); q.b.rotation.x = -rise; const drop = base + 1 + 25 * Math.sin(rise) - up * 9; q.c.rotation.x = rise - Math.acos(clamp(drop / 36.5, 0.3, 1)) * 0.35 - air * 0.3; });
    }
    const bob = run * (1 - B) * Math.abs(Math.sin(o.ph)) * 1.2; J.hips.position.y = base + bob; J.hips.rotation.set(0, 0, sp.quad ? 0 : Math.sin(o.ph) * 0.05 * run);
    if (s.hit > 0) o.hit = 1; o.hit *= Math.exp(-dt * 9);
    // 윗몸
    let tx = (d.lean || 0.04) + o.lean + B * 0.28 - o.hit * 0.3 + air * 0.1, ty = tw, tz = o.roll + Math.sin(o.ph) * 0.03 * run, br = Math.sin(t * 2.1) * 0.018;
    const arm = { L: d.arm.L.slice(), R: d.arm.R.slice() }; ['L', 'R'].forEach((n, i) => { arm[n][0] += Math.sin(o.ph + (i ? 0 : Math.PI)) * 0.12 * run * (1 - B) + br * 2; arm[n][1] += br + B * 0.12; });
    // 무기 동작
    o.tail *= Math.exp(-dt * 7); o.cast *= Math.exp(-dt * 5); let spin = 0, ypos = 0;
    if (o.act) {
      const DUR = { slam: 0.5, spin: 0.55, lift: 0.7, shield: 0.6, plant: 0.55, jump: 0.5, launch: 0.6, raise: 1.15, channel: 1.9, whirl: 1.7 }[o.act.replace(/[LRB]$/, '')] || 0.36; o.u += dt / DUR; const u = o.u;
      if (u >= 1) o.act = null; else {
        const side = o.act.slice(-1), an = o.act.replace(/[LRB]$/, ''), S = side === 'L' ? ['L'] : side === 'R' ? ['R'] : ['L', 'R'], hitK = ss(u / 0.28), out = 1 - ss((u - 0.55) / 0.45), w = Math.min(1, u * 9) * out, rec = Math.exp(-u * 7) * out, sg = side === 'R' ? 1 : -1, set = (n, a, k) => { for (let i = 0; i < 3; i++) arm[n][i] = lerp(arm[n][i], a[i], k); };
        if (an === 'slash') { S.forEach(n => set(n, [lerp(-2.3, -0.7, hitK), lerp(1.1, -0.55, hitK), lerp(-0.9, -0.15, hitK)], w)); ty += (S.length > 1 ? Math.sin(hitK * 3) * 0.3 : lerp(-0.75, 0.65, hitK) * sg) * w; tx += 0.16 * w; }
        else if (an === 'thrust' || an === 'punch' || an === 'stab') { const n = an === 'stab' ? 'L' : S[0], g = n === 'R' ? 1 : -1; set(n, [lerp(-0.3, -1.48, hitK), 0.02, lerp(-1.9, -0.06, hitK)], w); ty += lerp(-0.5, 0.6, hitK) * g * w; tx += 0.24 * w; }
        else if (an === 'slam') { S.forEach(n => set(n, [lerp(-3.0, -0.75, hitK), n === 'L' ? -0.25 : 0.1, lerp(-0.7, -0.35, hitK)], w)); tx += lerp(-0.3, 0.5, hitK) * w; }
        else if (an === 'shoot' || an === 'launch') { S.forEach(n => { arm[n][0] = arm[n][0] - rec * 0.42; arm[n][2] = arm[n][2] - rec * 0.1; }); tx -= rec * 0.2; ty += (S.length > 1 ? 0 : rec * 0.22 * -sg); o.gun += dt * 26 * out; if (an === 'launch') tx += 0.35 * w; }
        else if (an === 'cast' || an === 'throw') { S.forEach(n => set(n, an === 'throw' ? [lerp(-2.6, -1.1, hitK), 0.25, lerp(-1.2, -0.1, hitK)] : [-1.5, 0.08, -0.08], w)); ty += 0.34 * -sg * -1 * w; o.cast = Math.max(o.cast, w); }
        else if (an === 'spin') { spin = ss(u * 1.25) * TAU; o.spin = w; set('L', [-0.3, 1.4, -0.2], w); set('R', [-0.3, 1.4, -0.2], w); }
        else if (an === 'whirl') { spin = u * TAU * 5; o.spin = w; set('L', [-1.5, 1.2, -0.05], w); set('R', [-1.5, 1.2, -0.05], w); tx += 0.1 * w; ypos -= 4 * w; }
        else if (an === 'raise') { const q = ss(u / 0.22), dn = ss((u - 0.42) / 0.14); set('L', [lerp(-0.4, -2.9, q), 0.5, -0.25], w * (1 - dn * 0.4)); set('R', [lerp(lerp(-0.4, -2.95, q), -1.35, dn), 0.3, -0.12], w); tx += lerp(-0.24 * q, 0.22, dn) * w; o.cast = Math.max(o.cast, w); }
        else if (an === 'channel') { set('L', [-1.45, -0.28, -0.12], w); set('R', [-1.45, -0.28, -0.12], w); tx += (0.16 + Math.sin(t * 46) * 0.012) * w; ypos -= 3 * w; o.cast = Math.max(o.cast, w); }
        else if (an === 'lift') { set('L', [-2.3, 0.55, -0.4], w); set('R', [-2.3, 0.55, -0.4], w); tx -= 0.16 * w; o.cast = Math.max(o.cast, w); }
        else if (an === 'shield') { set('L', [-1.35, -0.42, -0.35], w); }
        else if (an === 'plant') { tx += 0.45 * w; ypos -= 9 * w; }
        else if (an === 'tail') { o.tail = 1; tx += 0.18 * w; }
        else if (an === 'jump') { set('L', [0.7, 0.5, -0.3], w); set('R', [0.7, 0.5, -0.3], w); }
      }
    }
    if (o.spin) o.spin = o.act && o.act === 'spin' ? o.spin : o.spin * Math.exp(-dt * 8);
    if (s.shield) { arm.L = [-1.32, -0.45, -0.4]; tx += 0.12; ypos -= 3; }
    if (s.chg >= 0) { const q = s.chg, j = Math.sin(t * 60) * 0.014 * q; tx += j - 0.07 * q; arm.L[0] -= 0.12 * q; arm.R[0] -= 0.12 * q; o.gun += dt * 30 * q; }
    if (st) { tx += 0.28 + Math.sin(t * 37) * 0.035; tz += Math.sin(t * 41) * 0.05; arm.L = [0.12, 0.2, -0.25]; arm.R = [0.12, 0.2, -0.25]; ypos -= 3; }
    if (s.win) { const q = ss(s.win); ['L', 'R'].forEach((n, i) => { const g = i ? [-2.75, 0.3, -0.25] : [-0.3, 0.6, -1.3]; for (let j = 0; j < 3; j++) arm[n][j] = lerp(arm[n][j], g[j], q); }); tx -= 0.12 * q; }
    J.hips.position.y += ypos; J.torso.rotation.set(tx, ty + spin, tz, 'YXZ'); J.head.rotation.set(-tx * 0.7, clamp(-spin * 0, -1, 1) + Math.sin(t * 0.9) * 0.05, -tz * 0.6);
    ['L', 'R'].forEach((n, i) => { const g = i ? -1 : 1, a = arm[n]; J['sh' + n].rotation.set(a[0] - tx * 0.75, 0, g * a[1], 'XYZ'); J['el' + n].rotation.set(a[2], 0, 0); const pr = clamp(a[0] + 0.5, -1.6, 0.8); J['pd' + n].rotation.set(pr * 0.3, 0, g * Math.max(0, a[1]) * 0.3); });
    if (J.ham) J.ham.rotation.x = o.act === 'slam' ? 0.9 : 0.12; if (J.spr) J.spr.rotation.x = HP - 0.02; 
    J.ex.forEach(f => f(t, o)); return base;
  }

  window.GoMechaBots = { init(THREE) { T = THREE; }, Kit, build, pose, fire, at, DEF };
})();
