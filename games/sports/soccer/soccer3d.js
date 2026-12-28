/*
 * gogo?gogo! — 아바타 축구 3D 화면 (GoSoccer3D) · 규칙은 rule.js, 여기는 보이는 것만
 *  - 단위 = m. 규칙의 (x, y, z) 를 그대로 씀. 카메라는 가까운 쪽(+z) 위에서 공을 따라감
 *  - game.js 가 매 장 frame(st, dt, 배율) 을 부름 → 그림판(canvas) · 글자 자리는 map(x, y, z)
 *  - 아바타·동작 = ../avatar3d.js · 무대 도구 = ../sport3d.js · 편 구별 = 아바타 옷 위에 입힌 조끼(bib)
 */
(function (root) {
  'use strict';
  const S = () => root.GoSport3D, R = root.GoSoccerRule, PI = Math.PI, D = PI / 180, SC = 0.0204, W = 960, H = 540, FL = 930;
  const { HX, HZ, GZ, GH, BR } = R, COL = ['#FFC531', '#3E9BFF', '#FF7A3D', '#9A6BFF'];   // 편 0 · 편 1 · 골키퍼 0 · 골키퍼 1
  const V3 = { COL }; let T, X, K, G, B, AV = [], key = '', ld = null, Q = null, v3, q4, ax, cam = null, nets = [], bibs = {}, me = null, aim = null;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k, ss = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), ez = (r, dt) => 1 - Math.exp(-r * dt);
  V3.load = () => ld || (ld = S().load().then(() => { if (S().state === 'ok') build(); }).catch(e => { S().state = 'fail'; S().err = String(e && e.stack || e); console.warn('[3D 축구]', e); }));
  V3.ready = () => !!G && S().ready();
  V3.loading = () => AV.some(o => !o.A.ok);

  /* ---------- 경기장 ---------- */
  const flat = (g, c, o, y, ro) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: S().lin(c), transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -PI / 2; m.position.y = y; m.renderOrder = ro; return m; };
  const disc = (r, c, a) => flat(new T.CircleGeometry(r, 28), c, a, 0.015, 2), ring = (a, b, c, o) => flat(new T.RingGeometry(a, b, 40), c, o, 0.025, 3);
  function build() {
    T = S().T; X = root.GoAvatar3D; K = X.Kit; v3 = new T.Vector3(); q4 = new T.Quaternion(); ax = new T.Vector3(); Q = poses();
    G = S().stage({ unit: 0.02 }); V3.G = G; G.noMir = true; const sc = G.sc, lin = S().lin; sc.background = lin('#7CC8FF'); sc.fog = new T.Fog(lin('#A8DCFF'), 48, 110);
    sc.add(new T.HemisphereLight('#EFF7FF', '#6FB56A', 0.52)); S().sun(G, '#FFF2D6', 0.86, [-9, 26, 12], [-25, 25, -17, 17], 2, 60); const rim = new T.DirectionalLight('#BFE4FF', 0.18); rim.position.set(6, 9, -30); sc.add(rim);
    // 잔디 + 줄
    const X0 = 25, Z0 = 17, ft = S().tex(2048, 1392, (c, w, h) => {
      const rn = X.seeded(5), k = w / (X0 * 2), u = x => (x + X0) * k, v = z => (z + Z0) * k; c.fillStyle = '#2E8B45'; c.fillRect(0, 0, w, h); c.fillStyle = '#4DB955'; c.fillRect(u(-HX), v(-HZ), HX * 2 * k, HZ * 2 * k);
      for (let i = 0; i < 10; i++) if (i % 2) { c.fillStyle = 'rgba(20,110,40,.24)'; c.fillRect(u(-HX + i * 4), v(-HZ), 4 * k, HZ * 2 * k); }
      for (let i = 0; i < 30000; i++) { c.fillStyle = rn() < 0.5 ? 'rgba(220,255,170,.09)' : 'rgba(8,60,20,.09)'; c.fillRect(rn() * w, rn() * h, 1.6, 4); }
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 0.12 * k; c.strokeRect(u(-HX) + 3, v(-HZ) + 3, HX * 2 * k - 6, HZ * 2 * k - 6); const ln = (a, b, d, e) => { c.beginPath(); c.moveTo(u(a), v(b)); c.lineTo(u(d), v(e)); c.stroke(); }; ln(0, -HZ, 0, HZ); c.beginPath(); c.arc(u(0), v(0), 3 * k, 0, 7); c.stroke(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(u(0), v(0), 0.18 * k, 0, 7); c.fill();
      [-1, 1].forEach(s => { c.strokeRect(s < 0 ? u(-HX) : u(HX - 6), v(-5), 6 * k, 10 * k); c.beginPath(); c.arc(u(s * (HX - 6)), v(0), 2.4 * k, s < 0 ? -PI / 2 : PI / 2, s < 0 ? PI / 2 : PI * 1.5); c.stroke(); c.save(); c.globalAlpha = 0.16; c.fillStyle = COL[s < 0 ? 0 : 1]; c.fillRect(s < 0 ? u(-HX) : u(HX - 6), v(-5), 6 * k, 10 * k); c.restore(); });
    });
    const fl = new T.Mesh(new T.PlaneGeometry(X0 * 2, Z0 * 2), new T.MeshLambertMaterial({ map: ft })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; sc.add(fl);
    const out = new T.Mesh(new T.PlaneGeometry(140, 120), new T.MeshLambertMaterial({ color: lin('#2A7F40') })); out.rotation.x = -PI / 2; out.position.y = -0.03; sc.add(out);
    // 관중석 (먼 쪽 · 양 끝)
    const k = new K(), box = (w, h, d, c, x, y, z, o, c2) => k.at(new T.BoxGeometry(w, h, d), c, x, y, z, o, c2), rn = X.seeded(8), LA = [], LB = [], BZ = -HZ - 3.2;
    for (let r = 0; r < 9; r++) { const y = 1.3 + r * 0.74, z = BZ - r * 1.05; box(58, y, 1.05, r % 2 ? '#3C62D0' : '#4877E4', 0, y / 2, z); box(58, 0.07, 0.1, '#FFFFFF', 0, y + 0.03, z + 0.5); for (let i = -28; i <= 28; i++) { if (i % 9 === 0 || rn() < 0.1) continue; const x = i * 0.98 + (rn() - 0.5) * 0.2; (x < 0 ? LA : LB).push([x, y, z, -x * 0.012, 1.24 + rn() * 0.16]); } }
    [-1, 1].forEach(s => { for (let r = 0; r < 6; r++) { const y = 1.3 + r * 0.74, x = s * (HX + 4.6 + r * 1.05); box(1.05, y, 30, r % 2 ? '#3C62D0' : '#4877E4', x, y / 2, -1); box(0.1, 0.07, 30, '#FFFFFF', x - s * 0.5, y + 0.03, -1); for (let i = 0; i < 28; i++) { if (i % 8 === 0 || rn() < 0.12) continue; (s < 0 ? LA : LB).push([x, y, 12.5 - i * 1 + (rn() - 0.5) * 0.2, -s * PI / 2 * 0.88, 1.24 + rn() * 0.16]); } } });
    box(60, 0.5, 4.6, '#F4F8FF', 0, 11, BZ - 9, { rx: 0.12 }, '#FFFFFF'); for (let i = -6; i <= 6; i++) k.at(X.cyl(0.12, 0.12, 4, 8), '#DCE8FF', i * 4.6, 9.2, BZ - 9.6);
    [-1, 1].forEach(s => { k.at(X.cyl(0.2, 0.3, 15, 10), '#DDE8FF', s * 25, 7.5, BZ - 1); box(4.2, 2.2, 0.5, '#33407F', s * 25, 15.4, BZ - 1, { rx: 0.25 }); for (let i = 0; i < 8; i++) k.at(X.ball(0.36, 10, 8), '#FFFDE8', s * 25 + (i % 4 - 1.5) * 0.98, 14.95 + Math.floor(i / 4) * 0.95, BZ - 0.72); });
    const st = X.mesh(k.geo(), new T.MeshLambertMaterial({ vertexColors: true }), { ink: 0, sh: 0 }); st.receiveShadow = false; sc.add(st);
    S().crowd(G, LA, { seed: 3, tint: '#DDE2FF', shirts: ['#FFC531', '#FFE27A', '#FF9A3D', '#FFFFFF', '#FFC531'] }); S().crowd(G, LB, { seed: 13, tint: '#DDE2FF', shirts: ['#3E9BFF', '#7FC4FF', '#37D0D8', '#FFFFFF', '#3E9BFF'] });
    // 광고판(벽): 먼 쪽 · 양 끝(골대 양옆) · 가까운 쪽은 낮게
    const ad = rep => S().tex(2048, 128, (c, w, h) => { const C = ['#1D3FA0', '#C2417A', '#0E8F72', '#D9601A']; ['gogo?gogo!', 'GOGO SOCCER', '★ 슛! 골인! ★', '2 : 2 CUP'].forEach((q, i) => { c.fillStyle = C[i]; c.fillRect(i * w / 4, 0, w / 4, h); c.font = '900 64px Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = i % 2 ? '#FFE27A' : '#FFFFFF'; c.fillText(q, (i + 0.5) * w / 4, h / 2 + 4); }); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, 8); }, { rep: [rep, 1] });
    const wall = (len, rep, x, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(len, 0.95), new T.MeshLambertMaterial({ map: ad(rep) })); m.position.set(x, 0.475, z); m.rotation.y = ry; m.receiveShadow = true; sc.add(m); }; wall(HX * 2, 2.5, 0, -HZ - 0.05, 0); const sl = HZ - GZ; [-1, 1].forEach(s => [-1, 1].forEach(t => wall(sl, 0.5, s * (HX + 0.05), t * (GZ + sl / 2), -s * PI / 2)));
    // 골대 + 그물
    const n = new K(); [-1, 1].forEach(s => { const x = s * HX, d = s * 1.3; [-GZ, GZ].forEach(z => { n.at(X.cyl(0.085, 0.085, GH + 0.08, 14), '#FFFFFF', x, GH / 2, z); n.at(X.cyl(0.04, 0.04, 1.3, 8), '#E6EEFF', x + d / 2, 0.05, z, { rz: PI / 2 }); n.at(X.cyl(0.04, 0.04, Math.hypot(1.3, GH), 8), '#E6EEFF', x + d / 2, GH / 2, z, { rz: Math.atan2(d, GH) }); }); n.at(X.cyl(0.085, 0.085, GZ * 2 + 0.17, 14), '#FFFFFF', x, GH, 0, { rx: PI / 2 }); n.at(X.cyl(0.04, 0.04, GZ * 2, 8), '#E6EEFF', x + d, 0.05, 0, { rx: PI / 2 }); });
    { const g = n.geo(); g.scale(1 / SC, 1 / SC, 1 / SC); const m = X.mesh(g, X.toon({ vertexColors: true })); m.scale.setScalar(SC); G.act.add(m); }
    const nt = S().tex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 7; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } }, { rep: [1, 1] });
    nets = [-1, 1].map(s => { const g = new T.BufferGeometry(), P = [], U = [], I = [], N = 14, M = 8, sl2 = Math.hypot(1.3, GH); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = j / M, z = lp(-GZ, GZ, i / N); P.push(s * (HX + 1.3 * a), GH * (1 - a), z); U.push(i / N * GZ * 2 / 0.9, a * sl2 / 0.9); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); } const b = P.length / 3; [-GZ, GZ].forEach((z, q) => { P.push(s * HX, GH, z, s * HX, 0, z, s * (HX + 1.3), 0, z); U.push(0, 0, 0, GH / 0.9, 1.3 / 0.9, GH / 0.9); I.push(b + q * 3, b + q * 3 + 1, b + q * 3 + 2); }); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: nt, transparent: true, side: T.DoubleSide, depthWrite: false, opacity: 0.8 })); m.p0 = P.slice(); m.w = 9; m.s = s; m.n = b; m.renderOrder = 4; m.frustumCulled = false; sc.add(m); return m; });
    // 공
    const bt = S().tex(512, 256, (c, w, h) => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); const p = (x, y, r, sx) => { c.fillStyle = '#1D2A5E'; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(x + Math.cos(i * 2 * PI / 5 - PI / 2) * r * sx, y + Math.sin(i * 2 * PI / 5 - PI / 2) * r); c.fill(); }; c.fillStyle = '#1D2A5E'; c.fillRect(0, 0, w, 20); c.fillRect(0, h - 20, w, 20); for (let i = 0; i < 5; i++) { p((i + 0.5) * w / 5, h * 0.36, 25, 1.1); p(i * w / 5, h * 0.66, 25, 1.1); if (!i) p(w, h * 0.66, 25, 1.1); } });
    B = new T.Group(); B.m = X.mesh(new T.SphereGeometry(BR / SC, 24, 16), X.toon({ map: bt })); B.m.scale.setScalar(SC); B.add(B.m); G.act.add(B); B.rb = S().ribbon(G, 18, true); B.sh = disc(0.26, '#0B3A1C', 0.5); sc.add(B.sh);
    me = new T.Group(); const ar = new T.Mesh(new T.ConeGeometry(0.17, 0.3, 4), new T.MeshBasicMaterial({ color: lin('#FFE45C') })); ar.rotation.x = PI; me.add(ar); sc.add(me);
    aim = new T.Group(); const s = new T.Shape(); [[-0.13, 0.75], [0.13, 0.75], [0.13, 1.5], [0.32, 1.5], [0, 2], [-0.32, 1.5], [-0.13, 1.5]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); const am = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: lin('#FFE45C'), transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide })); am.rotation.x = PI / 2; am.renderOrder = 3; aim.add(am); aim.position.y = 0.04; sc.add(aim);
  }

  /* ---------- 자세 ---------- */
  function poses() {
    const P = X.P, a = p => [p, Object.assign({}, p)];
    return { idle: P({ lean: 5, arms: a({ a: 12, o: 16, e: 34 }), legs: a({ h: 10, o: 7, k: 18, t: 0 }) }), ready: P({ lean: 15, arms: a({ a: 26, o: 30, e: 56 }), legs: a({ h: 30, o: 13, k: 52, t: 0 }), nod: -8 }),
      back: P({ lean: 6, twist: 18, arms: [{ a: 34, o: 34, e: 30 }, { a: -40, o: 30, e: 24 }], legs: [{ h: -44, o: 6, k: 82, t: -24 }, { h: 14, o: 4, k: 24, t: 0 }], nod: 6 }),
      hit: P({ lean: -8, twist: -22, arms: [{ a: -44, o: 30, e: 20 }, { a: 52, o: 36, e: 26 }], legs: [{ h: 78, o: 0, k: 14, t: -26 }, { h: -6, o: 4, k: 12, t: 0 }], nod: 6 }),
      thru: P({ lean: 10, twist: -14, arms: [{ a: -18, o: 24, e: 26 }, { a: 30, o: 28, e: 30 }], legs: [{ h: 42, o: 2, k: 34, t: 0 }, { h: -14, o: 4, k: 24, t: -8 }] }),
      side: P({ lean: 4, twist: 8, arms: a({ a: 8, o: 34, e: 30 }), legs: [{ h: 42, o: 14, k: 18, t: 10 }, { h: 0, o: 4, k: 16, t: 0 }], nod: 8 }),
      poke: P({ lean: 14, arms: a({ a: 10, o: 40, e: 26 }), legs: [{ h: 62, o: 4, k: 16, t: 6 }, { h: 8, o: 6, k: 52, t: 0 }], nod: 0 }),
      slide: P({ lean: -52, arms: [{ a: -50, o: 34, e: 10 }, { a: 30, o: 44, e: 30 }], legs: [{ h: 86, o: 3, k: 4, t: 16 }, { h: 74, o: 12, k: 84, t: 0 }], nod: 34 }),
      fall: P({ lean: 10, gnd: 0, arms: a({ a: 150, o: 30, e: 20 }), legs: [{ h: 24, o: 8, k: 40, t: 0 }, { h: 4, o: 8, k: 20, t: 0 }] }), up: P({ lean: 40, arms: a({ a: 40, o: 20, e: 20 }), legs: a({ h: 66, o: 10, k: 100, t: 0 }) }),
      dive: P({ lean: 0, gnd: 0, arms: a({ a: 172, o: 6, e: 6 }), legs: [{ h: 4, o: 6, k: 34, t: -26 }, { h: 26, o: 6, k: 60, t: -20 }] }), hold: P({ lean: 4, arms: a({ a: 46, o: -6, e: 62 }), legs: a({ h: 12, o: 8, k: 22, t: 0 }) }), toss: P({ lean: 18, twist: 20, arms: [{ a: 112, o: 8, e: 10 }, { a: -10, o: 20, e: 30 }], legs: [{ h: -16, o: 4, k: 24, t: -10 }, { h: 30, o: 4, k: 24, t: 0 }] }),
      win0: P({ lean: -4, arms: a({ a: 160, o: 26, e: 34 }), legs: a({ h: 22, o: 7, k: 38, t: 0 }), nod: -10 }), win1: P({ lean: -6, arms: a({ a: 172, o: 30, e: 6 }), legs: [{ h: 30, o: 8, k: 74, t: -20 }, { h: -8, o: 8, k: 58, t: -20 }], nod: -14, gnd: 0 }), sad: P({ lean: 24, arms: a({ a: 14, o: 6, e: 14 }), legs: a({ h: 16, o: 6, k: 28, t: 0 }), nod: 30 }) };
  }
  function bibTex(side, gk, no) {   // 조끼: 편 색 + 가슴·등 번호
    const id = side + (gk ? 'g' : '') + no; return bibs[id] || (bibs[id] = S().tex(512, 256, (c, w, h) => { const a = COL[side + (gk ? 2 : 0)]; c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = '#FFFFFF'; [0.25, 0.75].forEach(u => c.fillRect(u * w - 13, 0, 26, h)); c.fillRect(0, h - 22, w, 10); c.font = '900 130px Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.strokeStyle = '#1D2340'; c.fillStyle = '#FFFFFF'; [0, 0.5, 1].forEach(u => { c.strokeText(no, u * w, h * 0.52); c.fillText(no, u * w, h * 0.52); }); }));
  }
  function seat(p, av) {
    const A = X.make(av), o = { A, cur: X.REST(), ph: p.i, run: 0, sh: disc(0.42, '#0B3A1C', 0.34), rg: ring(0.46, 0.6, COL[p.side + (p.gk ? 2 : 0)], 0.85), dust: 0, dir: p.dir, tilt: 0 }; A.g.rotation.order = 'YXZ'; G.act.add(A.g); G.sc.add(o.sh, o.rg);
    A.done.then(() => { if (!A.ok || A.dead) return; const m = X.mesh(A.o.torso, X.toon({ map: bibTex(p.side, p.gk, p.gk ? '1' : String(p.i % 2 ? 7 : 10)) }), { ink: 0 }); m.scale.set(1.085, 0.99, 1.13); A.chest.add(m); A.all.push(m); }); return o;
  }
  function drop(o) { X.dispose(o.A); G.sc.remove(o.sh, o.rg); }
  V3.reset = function () { AV.forEach(drop); AV = []; key = ''; cam = null; if (G) { G.PT.length = 0; G.cheerTo = 0.25; G.shake = 0; G.win = [0, 0, W, H]; } if (B) B.rb.clear(); };

  /* ---------- 효과 (규칙의 ev) ---------- */
  const puff = (x, z, n, u) => { for (let i = 0; i < n; i++) S().spark(G, { x: x + S().rnd(-0.2, 0.2), y: 0.08, z: z + S().rnd(-0.2, 0.2), vx: S().rnd(-u, u), vy: S().rnd(0.3, 1.8), vz: S().rnd(-u, u), g: 6, c: i % 3 ? '#8FE07A' : '#E8FFD0', k: i % 2 ? 4 : 3, s: i % 2 ? 0.1 : 0.3, gs: 0.3, d: S().rnd(0.3, 0.6), a: 0.8, add: 0 }); };
  const hoop = (x, y, z, c, s) => S().spark(G, { x, y, z, c, k: 2, s: s * 0.3, gs: s, d: 0.4, a: 0.9 });
  V3.fx = function (e) {
    if (!V3.ready()) return; const [k, x, z, a] = e, y = Math.max(0.25, B.position.y);
    if (k === 'kick') { hoop(x, y, z, a > 0.6 ? '#FFD23F' : '#FFFFFF', 0.7 + a * 1.4); puff(x, z, 3 + Math.round(a * 8), 1.6); if (a > 0.6) S().burst(G, x, y, z, '#FFB53D', 12, 3 * a); if (a > 0.85) G.shake = 5; }
    else if (k === 'goal') { const n = nets[a ? 0 : 1]; n.w = 0; n.y = B.position.y; n.z = B.position.z; G.shake = 9; S().burst(G, x, y, z, '#FFD23F', 40, 6, { up: 0.5 }); S().confetti(G, x * 0.7, 6, -2, 7, 90, 3); }
    else if (k === 'save') { if (a) { hoop(x, y, z, '#FFFFFF', 2); S().burst(G, x, y, z, '#FFFFFF', 14, 3.4); G.shake = 4; } } else if (k === 'post') { S().burst(G, x, y, z, '#FFFFFF', 18, 4); G.shake = 6; } else if (k === 'tackle' || k === 'block') { puff(x, z, 14, 2.4); S().burst(G, x, 0.4, z, '#FFF0A8', 10, 2.6); } else if (k === 'steal') hoop(x, 0.4, z, '#7DFF9E', 1.6); else if (k === 'slide') puff(x, z, 8, 2);
  };

  /* ---------- 선수 ---------- */
  function player(o, p, st, dt, t) {
    const A = o.A, sp = Math.hypot(p.vx, p.vz), own = st.own === p.i, over = st.phase === 'goal' || st.phase === 'over'; let e = p.dir - o.dir; o.dir += Math.atan2(Math.sin(e), Math.cos(e)) * ez(20, dt); o.run = lp(o.run, sp > 0.5 ? Math.min(1, sp / 6) : 0, ez(14, dt)); o.ph += sp * dt * 2.75;
    let to = p.gk && !over ? Q.ready : Q.idle, rate = 16, ex = own ? 'w' : 'n', y = 0, tz = 0, tx = 0; const at = p.at;
    if (o.run > 0.04) { const r = X.run(o.ph, 0.55 + 0.45 * o.run); if (p.gk) { r.arms = Q.ready.arms; } to = X.blend(to, r, Math.min(1, o.run * 1.6)); } else { to = X.blend(to, to, 0); to.up = Math.sin(t * 2.4 + p.i) * 1.2; to.hy = p.gk ? Math.sin(t * 6 + p.i) * 0.8 : 0; }
    if (st.charge && st.charge.i === p.i) { const b = X.blend(Q.back, Q.back, 0); if (o.run > 0.3) b.legs = X.blend({ l: X.run(o.ph, 0.8).legs }, { l: Q.back.legs }, 0.25 + 0.5 * st.charge.k).l; to = b; ex = 'o'; }
    if (p.act === 'shot') { to = X.seq([[0, Q.hit], [0.14, Q.hit], [0.42, Q.thru]], at); rate = 46; ex = 'o'; } else if (p.act === 'flick' || p.act === 'pass') { to = X.seq([[0, Q.side], [0.13, Q.side], [0.36, Q.thru]], at); rate = 42; } else if (p.act === 'poke') { to = at < 0.22 ? Q.poke : to; rate = 34; ex = 'o'; } else if (p.act === 'throw') { to = Q.toss; rate = 30; } else if (p.gk && own) to = Q.hold;
    else if (p.act === 'slide') { to = at < 0.55 ? Q.slide : Q.up; rate = 26; ex = 'o'; } else if (p.act === 'fall') { to = at < 0.62 ? Q.fall : Q.up; rate = 20; ex = 's'; if (at < 0.62) { tx = 1.42 * ss(at / 0.2); y = 0.1 + Math.sin(clamp(at / 0.24, 0, 1) * PI) * 0.3; } } else if (p.act === 'stumble') { to = X.blend(to, Q.sad, 0.6); ex = 's'; }
    else if (p.act === 'dive') { to = Q.dive; rate = 28; ex = 'o'; const s = p.sz * Math.sign(Math.cos(0)) * (p.side ? 1 : -1) * -1, q = ss(at / 0.2) * (at > 0.8 ? 1 - ss((at - 0.8) / 0.25) : 1); tz = s * 1.4 * q; y = 0.22 * q + Math.sin(clamp(at / 0.5, 0, 1) * PI) * 0.75; if (at > 0.8) to = Q.up; }
    if (over && !p.act && st.win >= 0 && o.run < 0.3) { if (st.win === p.side) { const q = (t * 1.9 + p.i * 0.31) % 1, h = Math.sin(q * PI); to = X.blend(Q.win0, Q.win1, ss(h * 1.4)); to.hy = h * 26; ex = 'j'; rate = 22; } else { to = Q.sad; ex = 's'; rate = 7; } } else if (over && st.win === p.side) { to.arms = [{ a: 120, o: 60, e: 10 }, { a: 120, o: 60, e: 10 }]; ex = 'j'; }
    X.blend(o.cur, to, dt > 0 ? ez(rate, dt) : 0, o.cur); const c = Object.assign({}, o.cur); if (!over && !p.act) { const l = Math.atan2(st.ball.x - p.x, st.ball.z - p.z) - o.dir; o.lk = lp(o.lk || 0, clamp(Math.atan2(Math.sin(l), Math.cos(l)) / D, -58, 58), ez(9, dt)); c.look = o.lk; }
    A.ex = ex; A.g.position.set(p.x, y, p.z); A.g.rotation.set(tx, p.act === 'dive' ? (p.side ? -PI / 2 : PI / 2) : o.dir, tz); A.g.scale.setScalar(SC); if (A.ok) { A.g.updateMatrixWorld(); X.pose(A, c, dt); }
    o.sh.position.set(p.x, 0.015, p.z); o.sh.scale.setScalar(p.act === 'fall' || p.act === 'slide' || p.act === 'dive' ? 1.5 : 1); o.rg.position.set(p.x, 0.02, p.z); o.rg.material.opacity = p.i === st.me ? 1 : 0.55; o.rg.scale.setScalar(p.i === st.me ? 1.18 + Math.sin(t * 6) * 0.06 : 1);
    o.dust -= dt; if (dt > 0 && o.dust < 0 && (sp > 5 || p.act === 'slide')) { o.dust = p.act === 'slide' ? 0.03 : 0.15; S().spark(G, { x: p.x - p.vx * 0.05, y: 0.08, z: p.z, vx: -p.vx * 0.1, vy: 0.6, c: '#D8F5B8', k: 3, s: 0.18, gs: 0.35, d: 0.4, a: 0.35, add: 0 }); }
  }

  /* ---------- 한 장 ---------- */
  V3.map = (x, y, z) => { v3.set(x, y, z).project(G.cam); return { x: (v3.x + 1) * W / 2, y: (1 - v3.y) * H / 2, back: v3.z > 1 }; };
  V3.top = i => { const o = AV[i]; return o ? V3.map(o.A.g.position.x, o.A.g.position.y + 2.12, o.A.g.position.z) : { x: 0, y: 0 }; };
  V3.frame = function (st, dt, scale) {
    if (st.phone && S().lv === 0) { S().lv = 1; S().dirty = 1; }                   // 휴대폰은 처음부터 한 단계 가볍게
    const k = st.p.map((p, i) => i + JSON.stringify(st.av[i])).join('|'); if (k !== key) { V3.reset(); key = k; AV = st.p.map((p, i) => seat(p, st.av[i])); } const bad = AV.find(q => q.A.err); if (bad) throw new Error('아바타: ' + bad.A.err);
    if (st.paused) dt = 0; const t = S().begin(G, dt, scale), b = st.ball; st.p.forEach((p, i) => player(AV[i], p, st, dt, t));
    // 공
    const v = Math.hypot(b.vx, b.vz); B.position.set(b.x, b.y, b.z); if (dt > 0) { if (v > 0.05) { ax.set(b.vz, 0, -b.vx).normalize(); B.m.quaternion.premultiply(q4.setFromAxisAngle(ax, v * dt / BR * 0.7)); } const fast = st.own < 0 && v > 11; B.rb.push(b.x, b.y, b.z, 0.17, fast ? clamp((v - 9) / 12, 0, 0.9) : 0, v > 21 ? '#FF7A2F' : '#FFF3B0'); }
    B.sh.position.set(b.x, 0.03, b.z); const hs = clamp(1 - b.y / 7, 0.45, 1); B.sh.scale.setScalar(hs); G.cheerTo = st.phase === 'goal' || st.phase === 'over' ? 1 : Math.abs(b.x) > 11 ? 0.55 : 0.25;
    const m = st.p[st.me]; me.visible = !!m && st.phase !== 'over'; if (m) { me.position.set(m.x, 2.5 + Math.sin(t * 6) * 0.07, m.z); me.rotation.y = t * 3; } aim.visible = !!m && st.phase === 'play' && Math.hypot(st.ix, st.iz) > 0.2; if (aim.visible) { aim.position.set(m.x, 0.04, m.z); aim.rotation.y = Math.atan2(st.ix, st.iz); }
    nets.forEach(n => { if (n.w > 1.6) return; n.w += dt; const P = n.geometry.attributes.position, q = Math.exp(-n.w * 3) * Math.cos(n.w * 13) * 0.75; for (let i = 0; i < n.n; i++) { const d = Math.hypot(n.p0[i * 3 + 1] - (n.y || 1), n.p0[i * 3 + 2] - (n.z || 0)); P.setX(i, n.p0[i * 3] + n.s * q * Math.exp(-d * d * 0.7)); } P.needsUpdate = true; });
    // 카메라: 공을 따라감 · 골이 들어가면 다가감 · 세로 휴대폰은 더 가까이
    const goal = st.phase === 'goal' && st.focus != null ? st.p[st.focus] : null, over = st.phase === 'over', zoom = (goal ? 1.5 : 1) * (st.close || 1), cx = goal ? goal.x : clamp(b.x + clamp(b.vx * 0.16, -1.8, 1.8), -11.5, 11.5), cz = goal ? goal.z - 1 : b.z * 0.42; if (!cam) cam = { x: cx, z: cz, f: 1 }; const r = ez(goal || over ? 2.2 : 4.6, dt); cam.x = lp(cam.x, cx, r); cam.z = lp(cam.z, cz, r); cam.f = lp(cam.f, zoom, ez(2.6, dt));
    const C = G.cam, F = FL * cam.f, near = 1, sk = G.shake * 0.012, hx = W / 2 / F * near, hy = H / 2 / F * near; C.position.set(cam.x + Math.sin(t * 71) * sk, 12.2 + Math.cos(t * 83) * sk, cam.z + 18.6); C.up.set(0, 1, 0); C.lookAt(cam.x, goal ? 1 : 0.7, cam.z - 0.5); C.updateMatrix(); C.updateMatrixWorld(true); C.projectionMatrix.makePerspective(-hx, hx, hy, -hy, near, 130); C.projectionMatrixInverse.copy(C.projectionMatrix).invert(); G.k = { F };
    return S().end(G, dt);
  };
  root.GoSoccer3D = V3;
})(window);
