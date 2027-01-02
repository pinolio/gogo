/*
 * gogo?gogo! — 아바타 배구 3D 화면 (GoVolley3D) · 규칙·점수·온라인 신호는 game.js 그대로, 여기는 보이는 것만
 *  - 자리 맞춤: 규칙의 화면 점(p.x, p.y) = 3D 의 X = x - 480, Y = 488 - y, 앞뒤 z = 0 평면. 경기 중에는 2D 와 똑같은 자리에 보임(판정 = 보이는 것)
 *  - game.js 가 매 장 frame(st, dt, 배율) 을 부름 → 그림판(canvas) · 이름표 자리는 map(x, y)
 *  - 아바타·동작 = avatar3d.js · 무대 도구 = sport3d.js
 */
(function (root) {
  'use strict';
  const S = () => root.GoSport3D, PI = Math.PI, TAU = PI * 2, D = PI / 180, GY = 488, CX = 480, NH = 168, SC = 0.98, CAM = 900;
  const V3 = { last: '' }; let T, K, X, G, N, B, AV = [], key = '', ref = null, pickA = null, prev = '', side0 = null, ld = null;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k, ss = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), ez = (r, dt) => 1 - Math.exp(-r * dt);
  V3.load = () => ld || (ld = S().load().then(() => { if (S().state === 'ok') build(); }).catch(e => { S().state = 'fail'; S().err = String(e && e.stack || e); console.warn('[3D 배구]', e); }));
  V3.ready = () => !!G && S().ready();

  /* ---------- 경기장 ---------- */
  function build() {
    T = S().T; X = root.GoAvatar3D; K = X.Kit; G = S().stage({ unit: 1 }); V3.G = G; const sc = G.sc, lin = S().lin; sc.background = lin('#0E1440'); sc.fog = new T.Fog(lin('#1B2160'), 1350, 2500);
    sc.add(new T.HemisphereLight('#DCE6FF', '#C98A5A', 0.5)); S().sun(G, '#FFF1DA', 0.86, [-260, 900, 620], [-620, 620, -260, 620], 100, 1900); G.sun.target.position.set(0, 40, -40); const rim = new T.DirectionalLight('#7FB4FF', 0.22); rim.position.set(300, 300, -600); sc.add(rim);
    // 바닥: 나무 마루 + 색칠한 코트 + 줄
    const FW = 2600, Z0 = 230, Z1 = -470, fd = Z0 - Z1, px = 2048 / FW * 1.5, tw = 3072, th = Math.round(fd * px);
    const ft = S().tex(tw, th, (c, w, h) => {
      const R = X.seeded(9), u = x => (x / FW + 0.5) * w, v = z => (Z0 - z) / fd, y = z => h - v(z) * h; c.fillStyle = '#2A6FD6'; c.fillRect(0, 0, w, h);
      const wood = (x0, z0, x1, z1, base) => { c.save(); c.beginPath(); c.rect(u(x0), y(z1), u(x1) - u(x0), y(z0) - y(z1)); c.clip(); c.fillStyle = base; c.fillRect(0, 0, w, h); for (let r = 0; r * 11 < h; r++) { let q = -R() * 200; while (q < w) { const L = 130 + R() * 160; c.fillStyle = `rgba(${R() < 0.5 ? '255,236,190' : '120,50,10'},${0.05 + R() * 0.12})`; c.fillRect(q, r * 11, L, 11); c.fillStyle = 'rgba(90,40,10,.22)'; c.fillRect(q, r * 11, 1.5, 11); q += L; } c.fillStyle = 'rgba(90,40,10,.16)'; c.fillRect(0, r * 11, w, 1); } c.restore(); };
      const g0 = c.createLinearGradient(0, 0, 0, h); g0.addColorStop(0, '#1C4DB4'); g0.addColorStop(1, '#2F7BE6'); c.fillStyle = g0; c.fillRect(0, 0, w, h);
      wood(-476, 100, 476, -140, '#F0A95A'); wood(-160, 100, 160, -140, '#F7BE74'); c.strokeStyle = '#FFFFFF'; c.lineWidth = 7; c.strokeRect(u(-476), y(-140), u(476) - u(-476), y(100) - y(-140)); [-160, 0, 160].forEach(x => { c.beginPath(); c.moveTo(u(x), y(100)); c.lineTo(u(x), y(-140)); c.stroke(); });
      c.font = '900 92px Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.92)'; c.save(); c.translate(u(0), y(-236)); c.scale(1.5, 1); c.fillText('GOGO VOLLEYBALL', 0, 0); c.restore(); [-1, 1].forEach(s => { c.save(); c.translate(u(s * 640), y(-60)); c.scale(1.4, 1); c.fillStyle = 'rgba(255,210,63,.95)'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, r = i % 2 ? 26 : 60; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.restore(); });
      [-300, 0, 300].forEach(x => { const q = c.createRadialGradient(0, 0, 10, 0, 0, 300); q.addColorStop(0, 'rgba(255,250,225,.3)'); q.addColorStop(1, 'rgba(255,250,225,0)'); c.save(); c.translate(u(x), y(-30)); c.scale(1.25, 0.62); c.fillStyle = q; c.fillRect(-300, -300, 600, 600); c.restore(); });
    });
    const fl = new T.Mesh(new T.PlaneGeometry(FW, fd), new T.MeshLambertMaterial({ map: ft, transparent: true })); fl.rotation.x = -PI / 2; fl.position.z = (Z0 + Z1) / 2; fl.receiveShadow = true; sc.add(fl); G.floor = fl; G.floorA = 0.84;
    // 계단 관중석 · 벽 · 트러스
    const VC = new T.MeshLambertMaterial({ vertexColors: true }), k = new K(), box = (w, h, d, c, x, y, z, o, c2) => k.at(new T.BoxGeometry(w, h, d), c, x, y, z, o, c2), ROW = 9, RZ = -492, L1 = [], L2 = [], R = X.seeded(4);
    for (let r = 0; r < ROW; r++) { const y = 44 + r * 31, z = RZ - r * 48; box(2700, y, 48, r % 2 ? '#2C3A94' : '#34459F', 0, y / 2, z); box(2700, 3, 5, '#FFD23F', 0, y + 1, z + 24); const w = 700 + r * 36; for (let i = -Math.floor(w / 41); i <= w / 41; i++) { if (i % 9 === 0 || R() < 0.07) continue; const x = i * 41 + (R() - 0.5) * 9; (x < 0 ? L1 : L2).push([x, y + 1, z + (R() - 0.5) * 6, -x * 0.0005, 54 + R() * 8]); } }
    box(2900, 900, 20, '#141B56', 0, 450, -960, null, '#26318A'); for (let i = -6; i <= 6; i++) box(16, 620, 14, '#2F3C9C', i * 210, 560, -944);
    [[-820, 0], [-600, 560]].forEach(([z, dy], j) => { const y = 640 - j * 34; [0, 34].forEach(q => k.at(X.cyl(4, 4, 2700, 8), '#DDE6FF', 0, y + q, z, { rz: PI / 2 })); for (let i = -30; i < 30; i++) k.at(X.cyl(2.4, 2.4, 56, 5), '#AFC0F2', i * 45 + 22, y + 17, z, { rz: i % 2 ? 0.93 : -0.93 }); });
    const lamps = []; for (let i = -5; i <= 5; i++) { box(40, 26, 30, '#27306E', i * 150, 588, -590, { rx: 0.5 }); lamps.push([i * 150, 574, -573]); }
    const st = X.mesh(k.geo(), VC, { ink: 0, sh: 0 }); st.receiveShadow = false; sc.add(st);
    const lm = new T.InstancedMesh(new T.CircleGeometry(17, 20), new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.1, 1.7), fog: false }), lamps.length), m4 = new T.Matrix4(), e4 = new T.Euler(0.55, 0, 0); lamps.forEach((l, i) => { m4.makeRotationFromEuler(e4).setPosition(...l); lm.setMatrixAt(i, m4); }); sc.add(lm); lm.frustumCulled = false;
    V3.fanA = S().crowd(G, L1, { seed: 7, tint: '#B4B8E6', low: 2, shirts: ['#FFD23F', '#FFB03A', '#FF7A4A', '#FFF3C4', '#FF5A6A', '#FFFFFF'] }); V3.fanB = S().crowd(G, L2, { seed: 11, tint: '#B4B8E6', low: 2, shirts: ['#4FA8FF', '#37D0D8', '#7FC4FF', '#B07BFF', '#5FD68A', '#FFFFFF'] }); V3.stA = S().sticks(G, L1, 5); V3.stB = S().sticks(G, L2, 5);
    // 흐르는 광고판 (LED)
    const ad = S().tex(2048, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); [['#FF4F8B', 0], ['#7A4BFF', 0.25], ['#2AA8FF', 0.5], ['#19C99A', 0.75], ['#FF4F8B', 1]].forEach(q => g.addColorStop(q[1], q[0])); c.fillStyle = g; c.fillRect(0, 0, w, h); c.font = '900 40px Pretendard, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#FFFFFF'; ['gogo?gogo!', '★ 스파이크! ★', 'GOGO VOLLEYBALL', '★ 화이팅! ★'].forEach((s, i) => c.fillText(s, (i + 0.5) * w / 4, h / 2 + 2)); }, { rep: [2.6, 1] }); V3.ad = ad;
    const am = new T.Mesh(new T.PlaneGeometry(2700, 42), new T.MeshBasicMaterial({ map: ad, color: new T.Color(1.1, 1.1, 1.1) })); am.position.set(0, 22, -466); sc.add(am);
    // 큰 화면 2개 (편마다 점수) · 빛기둥 · 깃발 줄
    V3.sb = [-1, 1].map(s => { const f = X.mesh(new T.BoxGeometry(372, 192, 16), new T.MeshLambertMaterial({ color: lin('#20295F') }), { sh: 0 }), b = S().board(352, 172, 704, 344, 1.15); f.position.set(s * 560, 482, -800); b.m.position.z = 9; f.add(b.m); sc.add(f); return b; });
    V3.beams = [-560, -190, 190, 560].map((x, i) => { const b = S().beam(G, x, 600, -560, x * 0.4, 0, -60, 12, 150, ['#FFE9A8', '#9FD0FF', '#FFC0E6', '#B7FFE0'][i], 0.2); b.x0 = x; return b; });
    const fk = new K(), FC = ['#FF5A7A', '#FFD23F', '#4FC8FF', '#7DFF9E', '#B98BFF']; for (let s = 0; s < 4; s++) for (let i = 0; i < 15; i++) { const u = i / 14, x = -900 + s * 450 + u * 450, y = 560 - Math.sin(u * PI) * 46; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-10, 0, 0, 10, 0, 0, 0, -26, 0, 10, 0, 0, -10, 0, 0, 0, -26, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 3, 4, 5]); fk.at(g, FC[(i + s) % 5], x, y, -500); } sc.add(X.mesh(fk.geo(), VC, { ink: 0, sh: 0 }));
    // 그물: 기둥 · 그물 천 · 흰 띠 · 안테나 · 심판대
    const n = new K(), ZF = 108, ZB = -138; [ZF, ZB].forEach(z => { n.at(X.cyl(4.2, 4.2, NH + 4, 16), '#E9EEFF', 0, NH / 2, z); n.at(X.cyl(8, 8, 104, 18), '#2F62E8', 0, 52, z, {}, '#4C8BFF'); n.at(X.tor(8, 1.4, 20, 6), '#FFD23F', 0, 102, z, { rx: PI / 2 }); n.at(X.tor(8, 1.4, 20, 6), '#FFD23F', 0, 6, z, { rx: PI / 2 }); n.at(X.ball(6, 14, 10), '#FFD23F', 0, NH + 4, z); });
    n.at(new T.BoxGeometry(5, 9, ZF - ZB), '#FFFFFF', 0, NH - 4, (ZF + ZB) / 2); n.at(new T.BoxGeometry(4, 5, ZF - ZB), '#FFFFFF', 0, 74, (ZF + ZB) / 2); [ZF - 14, ZB + 14].forEach(z => { for (let i = 0; i < 5; i++) n.at(X.cyl(1.7, 1.7, 13, 8), i % 2 ? '#FFFFFF' : '#FF4A5A', 0, NH + 6 + i * 13, z); });
    const UX = 66; [-26, 26].forEach(x => { n.at(X.cyl(2.6, 2.6, 96, 10), '#DDE6FF', UX + x, 47, -190, { rz: -x * 0.004 }); n.at(X.cyl(2.6, 2.6, 96, 10), '#DDE6FF', UX + x, 47, -232, { rz: -x * 0.004 }); }); [24, 50, 74].forEach(y => n.at(X.cyl(2, 2, 52, 8), '#DDE6FF', UX, y, -190, { rz: PI / 2 })); n.at(new T.BoxGeometry(68, 7, 58), '#FF5A6A', UX, 95, -210); const nm = X.mesh(n.geo(), X.toon({ vertexColors: true })); G.act.add(nm);
    const nt = S().tex(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#F4F8FF'; c.lineWidth = 2.4; for (let i = 0; i <= 16; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16, h); c.stroke(); } for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(0, i * 16); c.lineTo(w, i * 16); c.stroke(); } }); const ng = new T.PlaneGeometry(ZF - ZB, NH - 74, 16, 6); ng.rotateY(PI / 2); N = new T.Mesh(ng, new T.MeshBasicMaterial({ map: nt, transparent: true, side: T.DoubleSide, depthWrite: false })); N.position.set(0, (NH + 74) / 2, (ZF + ZB) / 2); N.p0 = ng.attributes.position.array.slice(); N.w = 9; G.act.add(N);
    // 공
    const bt = S().tex(1024, 512, (c, w, h) => { const P = ['#FFD02E', '#2F6BE8', '#FFFFFF']; c.fillStyle = P[1]; c.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { c.fillStyle = P[i % 3]; c.beginPath(); for (let j = 0; j <= 40; j++) { const y = j / 40 * h, x = (i / 6) * w + Math.sin(j / 40 * PI * 2) * 60; c.lineTo(x, y); } for (let j = 40; j >= 0; j--) { const y = j / 40 * h, x = ((i + 1) / 6) * w + Math.sin(j / 40 * PI * 2) * 60; c.lineTo(x, y); } c.fill(); if (i === 0 || i === 5) { c.fillStyle = P[i % 3]; c.save(); c.translate(i ? -w : w, 0); c.fill(); c.restore(); } } c.strokeStyle = 'rgba(20,30,90,.75)'; c.lineWidth = 5; for (let i = -1; i < 14; i++) { c.beginPath(); for (let j = 0; j <= 40; j++) c.lineTo((i / 12) * w + Math.sin(j / 40 * PI * 2) * 60, j / 40 * h); if (i % 2) { c.lineWidth = 2.5; c.strokeStyle = 'rgba(20,30,90,.35)'; } else { c.lineWidth = 6; c.strokeStyle = 'rgba(20,30,90,.8)'; } c.stroke(); } });
    B = new T.Group(); const bm = X.mesh(new T.SphereGeometry(21, 36, 24), X.toon({ map: bt })); B.add(bm); B.b = bm; B.s = 0; B.sq = 0; G.act.add(B); B.rb = S().ribbon(G, 16);
    B.sh = disc(23, '#101A50', 0.38); B.rg = ring(26, 30, '#FFE45C', 0.85); sc.add(B.sh, B.rg);
  }
  const disc = (r, c, a) => { const m = new T.Mesh(new T.CircleGeometry(r, 32), new T.MeshBasicMaterial({ color: S().lin(c), transparent: true, opacity: a, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = 0.8; m.renderOrder = 2; return m; };
  const ring = (a, b, c, o) => { const m = new T.Mesh(new T.RingGeometry(a, b, 44), new T.MeshBasicMaterial({ color: S().lin(c), transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -PI / 2; m.position.y = 1; m.renderOrder = 3; return m; };

  /* ---------- 자세 ---------- */
  let Q = null;
  function poses() {
    const P = X.P, a = (p, q) => [p, q || Object.assign({}, p)];
    return { idle: P({ lean: 3, arms: a({ a: 10, o: 13, e: 26 }), legs: a({ h: 5, o: 6, k: 9, t: 0 }) }),
      ready: P({ lean: 14, arms: [{ a: 40, o: 14, e: 66 }, { a: 46, o: 14, e: 62 }], legs: [{ h: 30, o: 9, k: 50, t: 0 }, { h: 20, o: 9, k: 44, t: 0 }], nod: -8 }),
      load: P({ lean: 24, arms: [{ a: -42, o: 14, e: 10 }, { a: -46, o: 14, e: 10 }], legs: a({ h: 52, o: 6, k: 84, t: 0 }), nod: -16 }),
      rise: P({ lean: 2, gnd: 0, arms: [{ a: 152, o: 12, e: 16 }, { a: 160, o: 10, e: 8 }], legs: [{ h: -4, o: 4, k: 28, t: -34 }, { h: 18, o: 4, k: 52, t: -30 }], nod: -12 }),
      wind: P({ lean: -14, twist: -30, gnd: 0, arms: [{ a: 168, o: 34, e: 92 }, { a: 134, o: 12, e: 6 }], legs: [{ h: -14, o: 5, k: 78, t: -30 }, { h: 4, o: 5, k: 62, t: -30 }], nod: -4 }),
      s1: P({ lean: 14, twist: 24, gnd: 0, arms: [{ a: 150, o: 5, e: 6 }, { a: 26, o: 14, e: 52 }], legs: [{ h: 4, o: 3, k: 52, t: -28 }, { h: 24, o: 3, k: 40, t: -24 }], nod: 2, lag: -2 }),
      s2: P({ lean: 24, twist: 36, gnd: 0, arms: [{ a: 34, o: -4, e: 16 }, { a: -20, o: 18, e: 34 }], legs: [{ h: 30, o: 4, k: 40, t: -18 }, { h: 26, o: 4, k: 34, t: -16 }], nod: 0, lag: -1 }),
      fall: P({ lean: 6, gnd: 0, arms: a({ a: 60, o: 46, e: 22 }), legs: [{ h: 26, o: 7, k: 36, t: -10 }, { h: 12, o: 7, k: 30, t: -14 }], nod: 0 }),
      set0: P({ lean: 4, arms: [{ a: 118, o: 14, e: 60 }, { a: 122, o: 14, e: 58 }], legs: [{ h: 28, o: 7, k: 50, t: 0 }, { h: 14, o: 7, k: 42, t: 0 }], nod: -26 }),
      set1: P({ lean: 0, arms: [{ a: 158, o: 9, e: 6 }, { a: 162, o: 9, e: 6 }], legs: [{ h: 4, o: 5, k: 4, t: -16 }, { h: -5, o: 5, k: 6, t: -18 }], nod: -28, lag: 1.4 }),
      dig: P({ lean: 22, arms: a({ a: 62, o: -12, e: 6 }), legs: [{ h: 56, o: 10, k: 82, t: 0 }, { h: 26, o: 10, k: 66, t: 0 }], nod: -20 }),
      win0: P({ lean: -4, arms: a({ a: 160, o: 26, e: 34 }), legs: a({ h: 22, o: 7, k: 38, t: 0 }), nod: -10 }),
      win1: P({ lean: -6, arms: a({ a: 172, o: 30, e: 6 }), legs: [{ h: 30, o: 8, k: 74, t: -20 }, { h: -8, o: 8, k: 58, t: -20 }], nod: -14, gnd: 0 }),
      sad: P({ lean: 24, arms: a({ a: 14, o: 6, e: 14 }), legs: a({ h: 16, o: 6, k: 28, t: 0 }), nod: 30 }),
      bound: P({ lean: 8, arms: a({ a: 8, o: 0, e: 40 }), legs: a({ h: 10, o: -1, k: 16, t: 0 }), nod: 12 }),
      whistle: P({ lean: 2, arms: [{ a: 4, o: 10, e: 14 }, { a: 100, o: 6, e: 110 }], legs: a({ h: 82, o: 5, k: 84, t: 0 }), gnd: 0 }), sit: P({ arms: a({ a: 34, o: 8, e: 46 }), legs: a({ h: 82, o: 5, k: 84, t: 0 }), gnd: 0 }) };
  }
  function seat(p) {   // 선수 한 명의 몸 + 덧붙는 효과
    const A = X.make(p.av), o = { A, id: p.i, av: p.av, x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 0, k: 1, kv: 0, ph: 0, yaw: p.side ? -62 : 62, cur: X.REST(), hit: 9, kind: '', sp: 0, land: 9, run: 0, dust: 0, lk: 0, nd: 0 }; G.act.add(A.g); A.g.traverse(q => { q.layers.enable(0); });
    o.fx = new T.Group(); G.act.add(o.fx); const chain = new K(); for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; chain.at(X.tor(3.6, 1.15, 12, 6), i % 2 ? '#FF5A5F' : '#FFB0A8', Math.cos(a) * 17, 12 + r * 15 + Math.sin(a * 2 + r) * 2, Math.sin(a) * 17, { ry: -a + PI / 2, rx: i % 2 ? PI / 2 : 0, sx: 1.35 }); }
    o.chain = X.mesh(chain.geo(), X.toon({ vertexColors: true })); o.chain.visible = false; o.fx.add(o.chain); const st = new K(); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, s = new T.Shape(); for (let j = 0; j < 10; j++) { const b = j * PI / 5 + PI / 2, r = j % 2 ? 2.6 : 6; s[j ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); } st.at(new T.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }), i % 2 ? '#FFE45C' : '#D3A6FF', Math.cos(a) * 24, 0, Math.sin(a) * 24, { ry: -a + PI / 2 }); }
    o.star = X.mesh(st.geo(), X.toon({ vertexColors: true })); o.star.visible = false; o.fx.add(o.star); o.aura = ring(30, 40, '#3DDC84', 0.8); o.aura.visible = false; G.sc.add(o.aura); o.me = ring(24, 28.5, '#FFE45C', 0.9); o.me.visible = false; G.sc.add(o.me); o.sh = disc(24, '#101A50', 0.3); G.sc.add(o.sh); return o;
  }
  function drop(o) { X.dispose(o.A); G.act.remove(o.fx); G.sc.remove(o.aura, o.me, o.sh); }
  // 아바타 그림을 아직 받는 중인가 · 못 받았으면 예전 2D 로 (보이지 않는 선수로 경기하지 않게)
  V3.loading = () => AV.some(o => !o.A.ok);
  const bad = () => { const o = AV.find(q => q.A.err); if (o) throw new Error('아바타: ' + o.A.err); };
  V3.reset = function () { AV.forEach(drop); AV = []; if (pickA) { drop(pickA); pickA = null; } key = ''; prev = ''; if (G) { G.PT.length = 0; G.cheerTo = 0.25; G.shake = 0; G.win = [0, 0, 960, 540]; } if (B) { B.rb.clear(); B.s = 0; B.last = null; } };

  /* ---------- 효과 ---------- */
  const wx = x => x - CX, wy = y => GY - y;
  function hoop(x, y, z, c, s, o) { S().spark(G, Object.assign({ x, y, z, c, k: 2, s: s * 0.3, gs: s, d: 0.42, a: 0.9 }, o)); }
  V3.puff = function (x, y, c) { if (!V3.ready()) return; const X0 = wx(x), Y0 = wy(y); if (c === '#FFD23F') { S().burst(G, X0, 8, 10, c, 26, 210, { up: 0.5 }); for (let i = 0; i < 12; i++) S().spark(G, { x: X0, y: 4, z: 6, vx: S().rnd(-170, 170), vy: S().rnd(10, 60), vz: S().rnd(-60, 60), c: '#F5DDB8', k: 3, s: 18, gs: 34, d: 0.7, a: 0.5, add: 0, drag: 3 }); G.shake = Math.max(G.shake, 5); return; }
    S().burst(G, X0, Y0, 14, c, 26, 230); hoop(X0, Y0, 16, c, 190); hoop(X0, Y0, 16, '#FFFFFF', 110); if (c === '#3BC8F5') for (let i = 0; i < 18; i++) S().spark(G, { x: X0 + S().rnd(-30, 30), y: S().rnd(0, 90), z: S().rnd(-10, 24), vy: S().rnd(160, 420), c, s: 15, k: 1, d: S().rnd(0.3, 0.6) }); };

  /* ---------- 선수 한 명 ---------- */
  function player(o, p, st, dt, t) {
    const now = st.now, play = st.phase === 'play', side = p.side, f = side ? -1 : 1, big = now < p.giantUntil;
    // 자리: 경기 중 = 규칙과 똑같이 · 다음 공을 기다릴 때는 제자리로 달려감
    if (st.phase === 'count' || st.phase === 'pick' || st.phase === 'waitpick') { const d = p.x - o.x, m = 560 * dt; o.x += Math.abs(d) < m ? d : Math.sign(d) * m; o.y = lp(o.y, p.y, ez(14, dt)); o.off = 0; } else { if (prev === 'count' && st.phase !== prev) o.off = o.x - p.x; o.off = (o.off || 0) * Math.exp(-dt * 18); o.x = p.x + o.off; o.y = p.y; }
    const vx = dt > 0 ? clamp((o.x - o.px) / dt, -900, 900) : o.vx, vy = dt > 0 ? (o.py - o.y) / dt : o.vy; o.px = o.x; o.py = o.y; o.vx = lp(o.vx, vx, ez(26, dt)); const air = p.y < GY - 2 && (p.air || p.y < GY - 6), was = o.air; o.air = air; o.vy = vy;
    const X0 = wx(o.x), Y0 = Math.max(0, wy(o.y)), z = st.n > 2 ? (p.i % 2 ? 1 : -1) * 13 : 0, A = o.A;
    o.kv += ((big ? 2 : 1) - o.k) * 260 * Math.min(dt, 0.033) - o.kv * 17 * Math.min(dt, 0.033); o.k = clamp(o.k + o.kv * Math.min(dt, 0.033), 0.7, 2.3); if (Math.abs(o.k - (big ? 2 : 1)) < 0.004 && Math.abs(o.kv) < 0.02) o.k = big ? 2 : 1; const s = SC * o.k;
    if (air && !was) for (let i = 0; i < 7; i++) S().spark(G, { x: X0 + S().rnd(-14, 14), y: 3, z: z + S().rnd(-8, 12), vx: S().rnd(-90, 90), vy: S().rnd(4, 30), c: '#F5DDB8', k: 3, s: 12, gs: 26, d: 0.5, a: 0.5, add: 0, drag: 3 });
    if (!air && was) { o.land = 0; if (big) { G.shake = Math.max(G.shake, 7); hoop(X0, 6, 20, '#8CFFB8', 260); } for (let i = 0; i < 8; i++) S().spark(G, { x: X0, y: 3, z: z + 4, vx: S().rnd(-140, 140), vy: S().rnd(4, 26), c: '#F5DDB8', k: 3, s: 13, gs: 24, d: 0.45, a: 0.5, add: 0, drag: 4 }); } o.land += dt;
    // 공과의 관계 (다음 동작을 미리 준비)
    const b = st.ball, bx = b ? B.x - X0 : 0, by = b ? B.y - Y0 : 999, mine = b && (side ? b.x > CX : b.x < CX), dist = Math.hypot(bx, by - 101 * o.k), sn = now < p.snareUntil, rv = now < p.reverseUntil; if (p.spike > o.sp + 0.02 && (st.phase === 'play' || st.phase === 'point')) { o.hit = 0; o.kind = air ? 'spike' : 'set'; const u = o.kind === 'spike'; S().burst(G, B.x, B.y - 12, 16, u ? '#FFB53D' : '#FFE99A', u ? 26 : 11, u ? 260 : 150); hoop(B.x, B.y - 10, 18, u ? '#FFD23F' : '#FFFFFF', u ? 120 : 70); if (u) { hoop(B.x, B.y - 10, 18, "#FF7A3D", 170, { d: 0.55 }); G.shake = Math.max(G.shake, 4.5); } B.sq = 1; } o.sp = p.spike; o.hit += dt;
    const sp = Math.abs(o.vx) / (SPEED), back = Math.sign(o.vx) !== f; o.run = lp(o.run, !air && Math.abs(o.vx) > 40 ? Math.min(1, sp) : 0, ez(16, dt)); o.ph += Math.abs(o.vx) * dt / (17 * o.k);
    let to, rate = 16, ex = 'n', ik = null, yaw = f * 62;
    const near = mine && play && by > 30 && dist < 105 * o.k && (B.vy < 120 || by < 130 * o.k);
    if (st.phase === 'over' || st.phase === 'point') {
      const w = st.win; if (w === side) { const q = (t * 1.9 + p.i * 0.31) % 1, h = Math.sin(q * PI); to = X.blend(Q.win0, Q.win1, ss(h * 1.4)); to.hy = air ? 0 : h * 26; ex = 'j'; yaw = f * 26; rate = 22; } else if (w >= 0) { to = Q.sad; ex = 's'; rate = 7; yaw = f * 40; } else to = Q.idle; if (air) { to = Q.fall; rate = 14; }
    } else if (sn) { to = X.blend(Q.bound, Q.bound, 0); to.roll = Math.sin(t * 46) * 4; to.twist = Math.sin(t * 38) * 7; ex = 's'; rate = 30; }
    else if (o.hit < 0.36 && o.kind === 'spike') { to = X.seq([[0, Q.s1], [0.07, Q.s1], [0.2, Q.s2], [0.36, Q.fall]], o.hit); rate = 60; ex = 'o'; }
    else if (o.hit < 0.32 && !air) { to = X.seq([[0, Q.set1], [0.14, Q.set1], [0.32, Q.ready]], o.hit); rate = 48; ex = 'o'; }
    else if (air) { to = near || (mine && dist < 150) ? Q.wind : vy > 60 ? Q.rise : Q.fall; rate = to === Q.wind ? 20 : 17; ex = to === Q.fall ? 'n' : 'o'; if (rv) ex = 's'; }
    else { const rd = play || st.phase === 'count' ? Q.ready : Q.idle; to = near ? (by < 74 * o.k ? Q.dig : Q.set0) : rd; ex = near || mine ? 'w' : 'n'; if (o.run > 0.04) { const r = X.run(o.ph, 0.55 + 0.45 * o.run); to = X.blend(to, r, near ? o.run * 0.6 : o.run); if (near) to.arms = X.blend({ a: r.arms }, { a: Q.set0.arms }, 0.8).a; } else if (to === rd) { to = X.blend(to, to, 0); to.hy = Math.sin(t * 7 + p.i * 2) * 1.1 - 0.5; to.up = Math.sin(t * 2.4 + p.i); } if (o.land < 0.2) { to = X.blend(to, Q.load, (1 - o.land / 0.2) * 0.7); rate = 34; } if (rv) { ex = 's'; to.roll = (to.roll || 0) + Math.sin(t * 7) * 9; } if (back && o.run > 0.3) yaw = -f * 48; }
    if (st.phase === 'pick' || st.phase === 'waitpick') { to = Q.idle; to = X.blend(to, to, 0); to.up = Math.sin(t * 2.4 + p.i) * 1.5; yaw = f * 34; ex = 'n'; }
    o.yaw += ((yaw - o.yaw) * ez(13, dt)); X.blend(o.cur, to, dt > 0 ? ez(rate, dt) : 0, o.cur); const c = o.cur, yr = o.yaw * D, cs = Math.cos(yr), sn2 = Math.sin(yr), loc = (x, y, zz) => [(x * cs - zz * sn2) / s, y / s, (x * sn2 + zz * cs) / s];
    // 눈길은 공을 따라감 · 손은 공에 맞춤
    if (b && st.phase !== 'over' && !(st.phase === 'point')) { const q = loc(bx, by, 0 - z), ly = q[1] - 74; o.lk = lp(o.lk, clamp(Math.atan2(q[0], Math.max(6, q[2])) / D, -62, 62), ez(12, dt)); o.nd = lp(o.nd, clamp(-Math.atan2(ly, Math.hypot(q[0], q[2]) + 12) / D, -40, 22), ez(12, dt)); } else { o.lk *= Math.exp(-dt * 8); o.nd = lp(o.nd, 0, ez(8, dt)); }
    const pose = Object.assign({}, c); pose.look = c.look + o.lk * 0.9; pose.nod = o.nd ? c.nod * 0.3 + o.nd * 0.8 : c.nod; const wantIk = play && b && !sn && ((!air && (near || o.hit < 0.1)) || (air && o.hit < 0.07)); o.ikw = lp(o.ikw || 0, wantIk ? 1 : 0, ez(wantIk ? 26 : 16, dt)); if (o.ikw > 0.02 && b) { const q = loc(bx, by, -z), r = 21 / s; ik = (o.kind === 'spike' && o.hit < 0.1 ? [0] : [0, 1]).map(i => ({ i, at: [q[0] + (i ? 1 : -1) * 7, q[1] - r * 0.86 - 3, q[2] + 2], w: o.ikw * ss((66 - Math.hypot(q[0], q[1] - r - 78, q[2])) / 34) })); pose.ik = ik; } o.pose = pose;
    A.ex = ex; A.g.position.set(X0, Y0, z); A.g.rotation.y = yr; A.g.scale.setScalar(s); if (A.ok) { A.g.updateMatrixWorld(); X.pose(A, pose, dt); }
    // 덧붙는 효과
    o.fx.position.set(X0, Y0, z); o.fx.scale.setScalar(s); o.chain.visible = sn; o.chain.rotation.y = t * 5; o.star.visible = rv; o.star.position.y = 104; o.star.rotation.y = t * 5.4; o.star.rotation.z = Math.sin(t * 4) * 0.14; if (rv && Math.random() < dt * 24) S().spark(G, { x: X0 + S().rnd(-26, 26), y: Y0 + 100 * s, z, vy: 40, c: '#C9A6FF', s: 12, k: 1, d: 0.5 }); if (sn && Math.random() < dt * 40) S().spark(G, { x: X0 + S().rnd(-24, 24), y: S().rnd(4, 50), z: 16, vy: 60, c: '#FF7A6E', s: 10, k: 0, d: 0.4 });
    o.aura.visible = o.k > 1.06; o.aura.position.set(X0, 1.4, z); o.aura.scale.setScalar(o.k * (1 + Math.sin(t * 9) * 0.06)); if (o.k > 1.4 && Math.random() < dt * 40) S().spark(G, { x: X0 + S().rnd(-60, 60), y: S().rnd(0, 40), z: S().rnd(-20, 30), vy: S().rnd(90, 220), c: '#6CFFA6', s: 11, k: 0, d: 0.6 });
    o.me.visible = !!p.mine; o.me.position.set(X0, 1.2, z); o.me.scale.setScalar(o.k * (1 + Math.sin(t * 5) * 0.05)); const h = clamp(1 - Y0 / 420, 0.4, 1); o.sh.position.set(X0, 0.7, z); o.sh.scale.set(o.k * h, 0.62 * o.k * h, 1); o.top = Y0 + (100 + (pose.hy || 0)) * s + (rv ? 14 : 0);
    o.dust -= dt; if (o.run > 0.8 && o.dust < 0) { o.dust = 0.13; S().spark(G, { x: X0 - Math.sign(o.vx) * 12, y: 3, z: z + 4, vx: -Math.sign(o.vx) * 40, vy: 14, c: '#F5DDB8', k: 3, s: 8, gs: 16, d: 0.4, a: 0.4, add: 0 }); }
  }
  const SPEED = 384;

  /* ---------- 공 ---------- */
  function ballStep(st, dt, t) {
    const b = st.ball, on = !!b && st.phase !== 'pick' && st.phase !== 'waitpick' && st.phase !== 'idle'; B.visible = B.sh.visible = B.rg.visible = on; if (!on) { B.rb.o.visible = false; B.s = 0; return; } B.rb.o.visible = true;
    let x = wx(b.x), y = wy(b.y); const fresh = prev !== 'count' && st.phase === 'count'; if (fresh || !B.last) { B.s = 0; B.rb.clear(); B.off = [0, 0]; B.last = [x, y]; B.free = null; B.vx = B.vy = 0; }
    if (st.phase === 'point' || st.phase === 'over') { if (!B.free) B.free = { x: B.x, y: Math.max(21, B.y), vx: clamp(B.vx * 0.55, -300, 300), vy: Math.min(420, Math.abs(B.vy) * 0.55 + 90) }; const f = B.free; if (dt > 0) { f.vy -= 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.y < 21) { f.y = 21; f.vy = Math.abs(f.vy) * 0.58; f.vx *= 0.8; if (f.vy > 90) B.sq = 0.7; else f.vy = 0; } if (Math.abs(f.x) > 456) { f.x = Math.sign(f.x) * 456; f.vx *= -0.6; } if (Math.abs(f.x) < 27 && f.y < NH) { f.x = 27 * (f.x < 0 ? -1 : 1); f.vx *= -0.4; } } x = f.x; y = f.y; B.off = [0, 0]; }
    else { B.free = null; const jx = x - B.last[0], jy = y - B.last[1]; B.last = [x, y]; if (dt > 0) { const ux = jx / dt, uy = jy / dt; if (st.phase === 'play' && prev === 'play') { if (Math.abs(jy) > 30 && Math.abs(jy) < 160 && jy > 0) B.off = [B.x - x, B.y - y]; const flip = Math.sign(ux) !== Math.sign(B.vx) && Math.abs(B.vx) > 60; if (flip && Math.abs(x) < 34 && y < NH + 24) { N.w = 0; N.d = Math.sign(B.vx); S().burst(G, x, y, 12, '#FFFFFF', 8, 120); B.sq = 0.6; } if (flip && Math.abs(x) > 440) { hoop(Math.sign(x) * 474, y, 6, '#8FD8FF', 130); S().burst(G, Math.sign(x) * 470, y, 6, '#8FD8FF', 10, 130); B.sq = 0.7; } } B.vx = clamp(ux, -900, 900); B.vy = clamp(uy, -1200, 1200); } }
    B.off[0] *= Math.exp(-dt * 26); B.off[1] *= Math.exp(-dt * 26); B.x = x + B.off[0]; B.y = y + B.off[1]; if (st.phase === 'count') { B.y += Math.sin(t * 5) * 4; if (Math.random() < dt * 16) S().spark(G, { x: B.x + S().rnd(-26, 26), y: B.y + S().rnd(-26, 26), z: 12, vy: 20, c: '#FFE45C', s: 12, k: 1, d: 0.5 }); }
    B.s = lp(B.s, 1, ez(11, dt)); B.sq = Math.max(0, B.sq - dt * 6.5); const q = Math.sin(B.sq * PI * 2.4) * 0.17 * B.sq, v = Math.hypot(B.vx, B.vy), a = Math.atan2(B.vy, B.vx), e = v > 260 && st.phase === 'play' ? Math.min(0.13, (v - 260) / 4200) : 0; B.position.set(B.x, B.y, 0); B.rotation.z = a; B.scale.set((1 + e - q) * B.s, (1 - e * 0.6 + q) * B.s, B.s); if (dt > 0) { B.r = (B.r || 0) - B.vx * dt / 24; B.r2 = (B.r2 || 0) + (120 + Math.abs(B.vy)) * dt / 90; } B.b.rotation.set(0.5, B.r2, 0); B.b.quaternion.premultiply(q4.setFromAxisAngle(zA, B.r - a));
    if (dt > 0) { if (st.phase === 'play') B.rb.push(B.x, B.y, -4, 17, clamp((v - 90) / 420, 0, 1), v > 560 ? '#FF7A2F' : '#FFC83D'); else B.rb.push(B.x, B.y, -4, 12, 0); }
    const h = clamp(1 - B.y / 560, 0.35, 1); B.sh.position.set(B.x, 0.9, 0); B.sh.scale.set(h, h * 0.62, 1); B.sh.material.opacity = 0.42 * h; B.rg.position.set(B.x, 1.1, 0); B.rg.scale.setScalar(1.25 - h * 0.35); B.rg.material.opacity = st.phase === 'play' ? 0.85 : 0;
  }
  let q4, zA;

  /* ---------- 한 장 ---------- */
  V3.map = (x, y) => S().map(G, wx(x), wy(y), 0);
  V3.top = i => { const o = AV[i]; return o ? S().map(G, wx(o.x), o.top || 100, 0) : { x: 0, y: 0, s: 1 }; };
  V3.frame = function (st, dt, scale) {
    if (!q4) { q4 = new T.Quaternion(); zA = new T.Vector3(0, 0, 1); Q = poses(); } const k = st.players.map(p => p.i + JSON.stringify(p.av)).join('|'); if (k !== key) { V3.reset(); key = k; AV = st.players.map(seat); }
    bad(); if (st.phase === 'paused') dt = 0; const t = S().begin(G, dt, scale), lv = S().lv; ballStep(st, dt, t);
    st.players.forEach((p, i) => player(AV[i], p, st, dt, t));
    // 스킬을 고르는 사람은 가운데 앞에
    const pk = st.phase === 'pick' && st.picker; if (pickA && (!pk || pickA.av !== pk.av)) { drop(pickA); pickA = null; } if (pk) { if (!pickA) { pickA = seat(pk); pickA.sh.visible = false; } const o = pickA, q = X.blend(Q.idle, Q.idle, 0); q.up = Math.sin(t * 2.6) * 2; q.arms = [{ a: 24, o: 20, e: 104 }, { a: 10, o: 14, e: 24 }]; q.tilt = Math.sin(t * 1.3) * 4; o.A.ex = 'j'; o.A.g.position.set(0, 0, 118); o.A.g.rotation.y = Math.sin(t * 0.8) * 0.4; o.A.g.scale.setScalar(SC); if (o.A.ok) { o.A.g.updateMatrixWorld(); X.pose(o.A, q, dt); } }
    // 심판
    if (!ref && st.umpire) { ref = X.make(st.umpire); G.act.add(ref.g); ref.g.position.set(66, 98 - 27 * 0.86, -208); ref.g.scale.setScalar(0.86); ref.c = X.REST(); } if (ref) { ref.g.visible = lv < 2; const q = X.blend(Q.sit, Q.sit, 0), w = st.win; if (st.phase === 'point' || st.phase === 'over') { if (w >= 0) q.arms[w ? 1 : 0] = { a: 90, o: 82, e: 4 }; } else if (st.phase === 'count') q.arms = Q.whistle.arms; X.blend(ref.c, q, ez(10, dt), ref.c); if (ref.ok && ref.g.visible) { const l = clamp((B.x || 0) * 0.1, -50, 50); X.pose(ref, Object.assign({}, ref.c, { look: l, nod: 4 }), dt); } }
    // 그물 출렁임
    N.w += dt; if (N.w < 1.4) { const P = N.geometry.attributes.position, a = P.array, b = N.p0, h = (NH - 74) / 2; for (let i = 0; i < P.count; i++) { const v = b[i * 3 + 1] / h, u = b[i * 3 + 2] / 123; a[i * 3] = (N.d || 1) * Math.sin(N.w * 19) * Math.exp(-N.w * 3.4) * 15 * (1 - v * v) * (1 - u * u); } P.needsUpdate = true; }
    // 관중·전광판·조명
    V3.ad.offset.x = (t * 0.05) % 1; const w = st.phase === 'point' || st.phase === 'over' ? st.win : -1; [V3.fanA, V3.stA].forEach(f => { f.c = lp(f.c || 0.25, w === 0 ? 1 : w === 1 ? 0.12 : 0.3, ez(4, dt)); f.u.uCheer.value = f.c; }); [V3.fanB, V3.stB].forEach(f => { f.c = lp(f.c || 0.25, w === 1 ? 1 : w === 0 ? 0.12 : 0.3, ez(4, dt)); f.u.uCheer.value = f.c; });
    V3.beams.forEach((b, i) => { b.visible = lv < 2; b.rotation.z = Math.sin(t * 0.55 + i * 1.7) * 0.13 - b.x0 * 0.0002; b.material.uniforms.a.value = 0.13 + (w >= 0 ? 0.12 * (0.5 + 0.5 * Math.sin(t * 14 + i * 2)) : 0.03 * Math.sin(t * 2 + i)); });
    V3.sb.forEach((b, i) => { const hot = w === i, bl = hot ? Math.floor(t * 5) % 2 : 0; b.paint([st.score[i], hot, bl, st.names[i]].join('|'), (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); (i ? ['#0E3FA8', '#2E8CFF'] : ['#C2410C', '#FFA51F']).forEach((q, j) => g.addColorStop(j, bl ? (i ? ['#2E8CFF', '#A8DCFF'] : ['#FFA51F', '#FFE98A'])[j] : q)); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.12)'; for (let q = -4; q < 12; q++) { c.beginPath(); c.moveTo(q * 90, H); c.lineTo(q * 90 + 40, H); c.lineTo(q * 90 + 190, 0); c.lineTo(q * 90 + 150, 0); c.fill(); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = '#141A4A'; c.fillStyle = '#FFFFFF'; const tx = (s, y, z) => { c.font = '900 ' + z + 'px Pretendard, sans-serif'; c.lineWidth = z * 0.16; c.strokeText(s, W / 2, y); c.fillText(s, W / 2, y); }; tx(String(st.names[i] || '').slice(0, 9), 58, 54); if (hot) tx('득점!', H * 0.62, 150); else tx(String(st.score[i]), H * 0.62, 190); }); });
    if (st.phase === 'over' && prev !== 'over' && w >= 0) for (let i = 0; i < 3; i++) S().confetti(G, (w ? 230 : -230), 380 + i * 90, -20, 300, 60, 130);
    if (st.phase === 'over' && w >= 0 && Math.random() < dt * 2.4) { const x = S().rnd(-430, 430), y = S().rnd(300, 440), c = ['#FF5A7A', '#FFD23F', '#4FC8FF', '#7DFF9E', '#C9A6FF'][Math.floor(Math.random() * 5)]; S().burst(G, x, y, -240, c, 34, 260, { life: 1.6 }); hoop(x, y, -240, c, 260); }
    // 카메라: 공을 살짝 따라가며 옆에서 봄 · 득점하면 다가감
    const tb = st.phase === 'play' || st.phase === 'count' ? clamp((B.x || 0) * 0.26, -120, 120) : clamp((B.x || 0) * 0.34, -150, 150); G.ex = lp(G.ex || 0, tb, ez(2.6, dt)); G.ey = 330; let z = 1, fx = 480, fy = 270; if (st.phase === 'point' && w >= 0) { z = 1.13; fx = 480 + (AVx(st, w) - 480) * 0.5; fy = 380; } else if (st.phase === 'over' && w >= 0) { z = 1.42; fx = AVx(st, w); fy = 372; } else if (st.phase === 'count' && st.count > 1.3) { z = 1 + 0.5 * ss((st.count - 1.3) / 1.7); fx = 480 + Math.sin(st.count * 1.7) * 200; fy = 400; }
    const v = G.zz || (G.zz = [1, 480, 270]), r = st.phase === 'play' ? 14 : 3.4; v[0] = lp(v[0], z, ez(r, dt)); v[1] = lp(v[1], fx, ez(r, dt)); v[2] = lp(v[2], fy, ez(r, dt)); if (st.phase === 'play' && v[0] < 1.004) v[0] = 1; S().zoom(G, v[1], v[2], v[0]);
    S().setCam(G, G.ex, G.ey, CAM, CAM, 480 + G.ex, GY - G.ey, 90, 3200); const cv = S().end(G, dt); prev = st.phase === 'paused' ? prev : st.phase; return cv;
  };
  const AVx = (st, w) => { const q = st.players.filter(p => p.side === w); return q.length ? q.reduce((a, p) => a + p.x, 0) / q.length : 480; };
  root.GoVolley3D = V3;
})(window);
