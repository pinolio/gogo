/*
 * gogo?gogo! — 아바타 축구 3D 화면 (GoSoccer3D) · 규칙은 rule.js, 여기는 보이는 것만
 *  - 단위 = m. 규칙의 (x, y, z) 를 그대로 씀. 카메라는 가까운 쪽(+z) 위에서 공을 따라감
 *  - game.js 가 매 장 frame(st, dt, 배율) 을 부름 → 그림판(canvas) · 글자 자리는 map(x, y, z)
 *  - 아바타·동작 = ../avatar3d.js · 무대 도구 = ../sport3d.js · 편 구별 = 아바타 옷 위에 입힌 조끼(bib)
 */
(function (root) {
  'use strict';
  const S = () => root.GoSport3D, PI = Math.PI, D = PI / 180, SC = 0.0204, W = 960, H = 540, FL = 930;
  let R, HX, HZ, GZ, GH, BR, PAX, PAZ, GAX, GAZ, SPOT, CR; const size = r => { R = r; ({ HX, HZ, GZ, GH, BR, PAX, PAZ, GAX, GAZ, SPOT, CR } = r); }; size(root.GoSoccerRule);
  let KT = null, ktKey = '';   // 두 팀의 옷 (game.js kits)
  const V3 = {}; let T, X, K, G, B, AV = [], key = '', ld = null, Q = null, v3, q4, ax, cam = null, nets = [], bibs = {}, dyes = {}, me = null, aim = null, lastSp = '';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k, ss = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), ez = (r, dt) => 1 - Math.exp(-r * dt);
  V3.load = () => ld || (ld = S().load().then(() => { if (S().state === 'ok' && !G) build(); if (!G) ld = null; }).catch(e => { ld = null; S().state = 'fail'; S().err = String(e && e.stack || e); console.warn('[3D 축구]', e); }));
  const sets = {}; function use(r) { V3.reset(); size(r); const q = sets[r.id]; if (q) { ({ G, B, nets, me, aim } = q); V3.G = G; } else build(); }   // 11대11 · 2대2 경기장을 따로 만들어 두고 바꿔 씀
  V3.warm = async list => { for (const v of list) { await X.warm(v); await new Promise(z => setTimeout(z, 30)); } };   // 시작 전에 선수 그림을 하나씩 미리 받아 둠
  // v520 시작 화면에 있는 동안 미리: 등 번호·유니폼·표정 그림을 기기에 올리고 색칠도 한 번 만들어 둠 (경기 시작·경기 중에 멈추지 않게)
  let prim = 0, keep = null; const nap = () => new Promise(z => setTimeout(z, 25));
  V3.prime = async function (r, kits, list, phone) {
    if (phone && S().lv === 0) { S().lv = 1; S().dirty = 1; }
    const my = ++prim, on = () => my === prim && !AV.length && V3.ready(); try {
      if (!on()) return; if (r !== R) use(r); wear(kits); const up = t => { if (t) S().R.initTexture(t); };
      for (const v of list) { await X.warm(v); await nap(); if (!on()) return; const o = await X.mem(X.norm(v)); if (o) [o.hair, o.shoe, ...o.hands].forEach(q => X.slim(q, CELL)); }
      const look = []; list.forEach(v => { const L = X.norm(v); if (!look.some(q => q.top === L.top && q.bot === L.bot && q.g === L.g)) look.push(L); });
      for (const L of look) { const o = await X.mem(L); for (const s of [0, 1]) for (const gk of [false, true]) { if (!on()) return; const k = kits[s]; [cloth(o, L.g, s, gk, k)].forEach(q => q.forEach(up)); await nap(); } for (const e of ['n', 'b', 'o', 's', 'j']) { if (!on()) return; up(X.faceTex(L.g, e)); await nap(); } }
      const P = r.create({ humans: [] }).p; for (const p of P) { if (!on()) return; up(bibTex(p.side, p.gk, String(p.no))); await nap(); }
      if (!on()) return; const o = seat(P[1], list[0]); AV = [o]; await o.A.done; if (my !== prim || AV[0] !== o) return; o.A.g.visible = true; tune(o); if (!G.k) { G.k = { F: FL }; } G.fans.forEach(f => { f.frustumCulled = false; }); S().begin(G, 0, V3.pr || 1); S().end(G, 0); if (!keep) { keep = o; AV = []; G.act.remove(o.A.g, o.sub); G.sc.remove(o.sh, o.rg); } V3.reset(); key = '';   // 한 사람은 치우기만 하고 남겨 두어 색칠이 지워지지 않게
    } catch (e) { console.warn('[3D 축구 준비]', e && e.message); if (AV.length === 1) V3.reset(); }
  };
  V3.ready = () => !!G && S().ready();
  V3.loading = () => AV.some(o => !o.A.ok);

  /* ---------- 경기장 ---------- */
  const flat = (g, c, o, y, ro) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: S().lin(c), transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -PI / 2; m.position.y = y; m.renderOrder = ro; return m; };
  const disc = (r, c, a) => flat(new T.CircleGeometry(r, 28), c, a, 0.015, 2), ring = (a, b, c, o) => flat(new T.RingGeometry(a, b, 40), c, o, 0.025, 3);
  function build() {
    T = S().T; X = root.GoAvatar3D; K = X.Kit; v3 = new T.Vector3(); q4 = new T.Quaternion(); ax = new T.Vector3(); Q = poses();
    G = S().stage({ unit: 0.02 }); V3.G = G; G.noMir = G.flat = true; const sc = G.sc, lin = S().lin; sc.background = lin('#7CC8FF'); sc.fog = new T.Fog(lin('#A8DCFF'), 70, 150);
    sc.add(new T.HemisphereLight('#EFF7FF', '#6FB56A', 0.52)); S().sun(G, '#FFF2D6', 0.86, [-9, 26, 12], [-26, 26, -20, 20], 2, 70); const rim = new T.DirectionalLight('#BFE4FF', 0.18); rim.position.set(6, 9, -30); sc.add(rim);
    // 잔디 + 줄
    const X0 = HX + 6, Z0 = HZ + 6, ft = S().tex(R.isSmall ? 1664 : 2944, R.isSmall ? 1152 : 2048, (c, w, h) => {
      const rn = X.seeded(5), k = w / (X0 * 2), u = x => (x + X0) * k, v = z => (z + Z0) * k; c.fillStyle = '#2E8B45'; c.fillRect(0, 0, w, h); c.fillStyle = '#4DB955'; c.fillRect(u(-HX), v(-HZ), HX * 2 * k, HZ * 2 * k);
      for (let i = 0; i < 16; i++) if (i % 2) { c.fillStyle = 'rgba(20,110,40,.24)'; c.fillRect(u(-HX + i * HX / 8), v(-HZ), HX / 8 * k, HZ * 2 * k); }
      for (let i = 0; i < (R.isSmall ? 16000 : 45000); i++) { c.fillStyle = rn() < 0.5 ? 'rgba(220,255,170,.09)' : 'rgba(8,60,20,.09)'; c.fillRect(rn() * w, rn() * h, 1.6, 4); }
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 0.15 * k; c.strokeRect(u(-HX), v(-HZ), HX * 2 * k, HZ * 2 * k); const ln = (a, b, d, e) => { c.beginPath(); c.moveTo(u(a), v(b)); c.lineTo(u(d), v(e)); c.stroke(); }; ln(0, -HZ, 0, HZ); c.beginPath(); c.arc(u(0), v(0), CR * k, 0, 7); c.stroke(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(u(0), v(0), 0.24 * k, 0, 7); c.fill();
      [-1, 1].forEach(s => { const bx = (d, w) => c.strokeRect(s < 0 ? u(-HX) : u(HX - d), v(-w), d * k, w * 2 * k); bx(PAX, PAZ); bx(GAX, GAZ); c.beginPath(); c.arc(u(s * (HX - SPOT)), v(0), 0.22 * k, 0, 7); c.fill(); const a = Math.acos((PAX - SPOT) / CR), m = s < 0 ? 0 : PI; c.beginPath(); c.arc(u(s * (HX - SPOT)), v(0), CR * k, m - a, m + a); c.stroke(); [-1, 1].forEach(t => { const q = s < 0 ? (t < 0 ? 0 : -PI / 2) : (t < 0 ? PI / 2 : PI); c.beginPath(); c.arc(u(s * HX), v(t * HZ), 1.2 * k, q, q + PI / 2); c.stroke(); }); });
    });
    const fl = new T.Mesh(new T.PlaneGeometry(X0 * 2, Z0 * 2), new T.MeshLambertMaterial({ map: ft })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; sc.add(fl);
    const out = new T.Mesh(new T.PlaneGeometry(220, 180), new T.MeshLambertMaterial({ color: lin('#2A7F40') })); out.rotation.x = -PI / 2; out.position.y = -0.03; sc.add(out);
    // 관중석 (먼 쪽 · 양 끝)
    const k = new K(), box = (w, h, d, c, x, y, z, o, c2) => k.at(new T.BoxGeometry(w, h, d), c, x, y, z, o, c2), rn = X.seeded(8), LA = [], LB = [], BZ = -HZ - 6, LX = HX * 2 + 22, NX = Math.floor(LX / 2 / 1.3);
    for (let r = 0; r < 9; r++) { const y = 1.4 + r * 0.9, z = BZ - r * 1.3; box(LX, y, 1.3, r % 2 ? '#3C62D0' : '#4877E4', 0, y / 2, z); box(LX, 0.08, 0.12, '#FFFFFF', 0, y + 0.03, z + 0.6); for (let i = -NX; i <= NX; i++) { if (i % 9 === 0 || rn() < 0.14) continue; const x = i * 1.28 + (rn() - 0.5) * 0.3; (x < 0 ? LA : LB).push([x, y, z, -x * 0.007, 1.5 + rn() * 0.2]); } }
    [-1, 1].forEach(s => { for (let r = 0; r < 6; r++) { const y = 1.4 + r * 0.9, x = s * (HX + 7 + r * 1.3), n = Math.round(HZ * 2 / 1.4) + 3, SL = HZ * 2 + 6; box(1.3, y, SL, r % 2 ? '#3C62D0' : '#4877E4', x, y / 2, -1); box(0.12, 0.08, SL, '#FFFFFF', x - s * 0.6, y + 0.03, -1); for (let i = 0; i < n; i++) { if (i % 9 === 0 || rn() < 0.18) continue; (s < 0 ? LA : LB).push([x, y, HZ - i * 1.4 + (rn() - 0.5) * 0.3, -s * PI / 2 * 0.88, 1.5 + rn() * 0.2]); } } });
    box(LX, 0.6, 7, '#F4F8FF', 0, 13.5, BZ - 11.5, { rx: 0.12 }, '#FFFFFF'); for (let i = -8; i <= 8; i++) k.at(X.cyl(0.15, 0.15, 5, 8), '#DCE8FF', i * 5.8, 11.2, BZ - 12);
    [-1, 1].forEach(s => { const x = s * (HX + 5); k.at(X.cyl(0.25, 0.4, 20, 10), '#DDE8FF', x, 10, BZ - 1); box(6, 3, 0.6, '#33407F', x, 20.4, BZ - 1, { rx: 0.25 }); for (let i = 0; i < 8; i++) k.at(X.ball(0.5, 10, 8), '#FFFDE8', x + (i % 4 - 1.5) * 1.4, 19.8 + Math.floor(i / 4) * 1.3, BZ - 0.62); });
    [-1, 1].forEach(s => [-1, 1].forEach(t => { k.at(X.cyl(0.04, 0.04, 1.6, 6), '#FFFFFF', s * HX, 0.8, t * HZ); box(0.5, 0.34, 0.03, '#FF5A5F', s * HX - s * 0.27, 1.42, t * HZ); }));   // 코너 깃발
    const st = X.mesh(k.geo(), new T.MeshLambertMaterial({ vertexColors: true }), { ink: 0, sh: 0 }); st.receiveShadow = false; sc.add(st);
    S().crowd(G, LA, { seed: 3, low: 1, tint: '#DDE2FF', shirts: ['#FFC531', '#FFE27A', '#FF9A3D', '#FFFFFF', '#FFC531'] }); S().crowd(G, LB, { seed: 13, low: 1, tint: '#DDE2FF', shirts: ['#3E9BFF', '#7FC4FF', '#37D0D8', '#FFFFFF', '#3E9BFF'] });
    // 광고판(벽): 먼 쪽 · 양 끝(골대 양옆) · 가까운 쪽은 낮게
    const ad = rep => S().tex(2048, 128, (c, w, h) => { const C = ['#1D3FA0', '#C2417A', '#0E8F72', '#D9601A']; ['gogo?gogo!', 'GOGO SOCCER', '★ 슛! 골인! ★', 'GOGO CUP'].forEach((q, i) => { c.fillStyle = C[i]; c.fillRect(i * w / 4, 0, w / 4, h); c.font = '900 64px Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = i % 2 ? '#FFE27A' : '#FFFFFF'; c.fillText(q, (i + 0.5) * w / 4, h / 2 + 4); }); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, 8); }, { rep: [rep, 1] });
    const wall = (len, rep, x, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(len, 0.95), new T.MeshLambertMaterial({ map: ad(rep) })); m.position.set(x, 0.475, z); m.rotation.y = ry; m.receiveShadow = true; sc.add(m); }; if (R.isSmall) { wall(HX * 2 + 0.3, 2.5, 0, -HZ - 0.12, 0); [-1, 1].forEach(s => [-1, 1].forEach(t => wall(HZ - GZ - 0.1, 0.6, s * (HX + 0.12), t * (HZ + GZ + 0.1) / 2, -s * PI / 2))); } else { wall(HX * 2 + 7.2, 5, 0, -HZ - 3.3, 0); [-1, 1].forEach(s => wall(HZ * 2 + 6.6, 3.5, s * (HX + 3.6), 0, -s * PI / 2)); }
    // 골대 + 그물
    const n = new K(); [-1, 1].forEach(s => { const x = s * HX, d = s * 1.6; [-GZ, GZ].forEach(z => { n.at(X.cyl(0.085, 0.085, GH + 0.08, 14), '#FFFFFF', x, GH / 2, z); n.at(X.cyl(0.04, 0.04, 1.6, 8), '#E6EEFF', x + d / 2, 0.05, z, { rz: PI / 2 }); n.at(X.cyl(0.04, 0.04, Math.hypot(1.6, GH), 8), '#E6EEFF', x + d / 2, GH / 2, z, { rz: Math.atan2(d, GH) }); }); n.at(X.cyl(0.085, 0.085, GZ * 2 + 0.17, 14), '#FFFFFF', x, GH, 0, { rx: PI / 2 }); n.at(X.cyl(0.04, 0.04, GZ * 2, 8), '#E6EEFF', x + d, 0.05, 0, { rx: PI / 2 }); });
    { const g = n.geo(); g.scale(1 / SC, 1 / SC, 1 / SC); const m = X.mesh(g, X.toon({ vertexColors: true })); m.scale.setScalar(SC); G.act.add(m); }
    const nt = S().tex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 7; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } }, { rep: [1, 1] });
    nets = [-1, 1].map(s => { const g = new T.BufferGeometry(), P = [], U = [], I = [], N = 14, M = 8, sl2 = Math.hypot(1.6, GH); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = j / M, z = lp(-GZ, GZ, i / N); P.push(s * (HX + 1.6 * a), GH * (1 - a), z); U.push(i / N * GZ * 2 / 0.9, a * sl2 / 0.9); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); } const b = P.length / 3; [-GZ, GZ].forEach((z, q) => { P.push(s * HX, GH, z, s * HX, 0, z, s * (HX + 1.6), 0, z); U.push(0, 0, 0, GH / 0.9, 1.6 / 0.9, GH / 0.9); I.push(b + q * 3, b + q * 3 + 1, b + q * 3 + 2); }); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: nt, transparent: true, side: T.DoubleSide, depthWrite: false, opacity: 0.8 })); m.p0 = P.slice(); m.w = 9; m.s = s; m.n = b; m.renderOrder = 4; m.frustumCulled = false; sc.add(m); return m; });
    // 공
    const bt = S().tex(512, 256, (c, w, h) => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); const p = (x, y, r, sx) => { c.fillStyle = '#1D2A5E'; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(x + Math.cos(i * 2 * PI / 5 - PI / 2) * r * sx, y + Math.sin(i * 2 * PI / 5 - PI / 2) * r); c.fill(); }; c.fillStyle = '#1D2A5E'; c.fillRect(0, 0, w, 20); c.fillRect(0, h - 20, w, 20); for (let i = 0; i < 5; i++) { p((i + 0.5) * w / 5, h * 0.36, 25, 1.1); p(i * w / 5, h * 0.66, 25, 1.1); if (!i) p(w, h * 0.66, 25, 1.1); } });
    B = new T.Group(); B.m = X.mesh(new T.SphereGeometry(BR / SC, 24, 16), X.toon({ map: bt })); B.m.scale.setScalar(SC); B.add(B.m); G.act.add(B); B.rb = S().ribbon(G, 18, true); B.sh = disc(0.26, '#0B3A1C', 0.5); sc.add(B.sh);
    me = new T.Group(); const ar = new T.Mesh(new T.ConeGeometry(0.17, 0.3, 4), new T.MeshBasicMaterial({ color: lin('#FFE45C') })); ar.rotation.x = PI; me.add(ar); sc.add(me);
    aim = new T.Group(); const s = new T.Shape(); [[-0.13, 0.75], [0.13, 0.75], [0.13, 1.5], [0.32, 1.5], [0, 2], [-0.32, 1.5], [-0.13, 1.5]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); const am = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: lin('#FFE45C'), transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide })); am.rotation.x = PI / 2; am.renderOrder = 3; aim.add(am); aim.position.y = 0.04; sc.add(aim); sets[R.id] = { G, B, nets, me, aim };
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
      head: P({ lean: 22, arms: a({ a: -20, o: 50, e: 30 }), legs: [{ h: 6, o: 6, k: 50, t: -20 }, { h: 20, o: 6, k: 60, t: -20 }], nod: 24, gnd: 0 }), over: P({ lean: -10, arms: a({ a: 168, o: 4, e: 44 }), legs: [{ h: 20, o: 6, k: 26, t: 0 }, { h: -10, o: 6, k: 16, t: 0 }], nod: -6 }), thrw: P({ lean: 24, arms: a({ a: 96, o: 6, e: 14 }), legs: [{ h: 26, o: 6, k: 26, t: 0 }, { h: -22, o: 6, k: 30, t: -14 }] }),
      win0: P({ lean: -4, arms: a({ a: 160, o: 26, e: 34 }), legs: a({ h: 22, o: 7, k: 38, t: 0 }), nod: -10 }), win1: P({ lean: -6, arms: a({ a: 172, o: 30, e: 6 }), legs: [{ h: 30, o: 8, k: 74, t: -20 }, { h: -8, o: 8, k: 58, t: -20 }], nod: -14, gnd: 0 }), sad: P({ lean: 24, arms: a({ a: 14, o: 6, e: 14 }), legs: a({ h: 16, o: 6, k: 28, t: 0 }), nod: 30 }) };
  }
  const isSkin = (r, g, b) => r > 170 && r - b > 45 && r > g && g > b && r - g < 95 && g - b < 80;
  // 소매·바지를 팀 색으로 물들임: 원래 그림의 밝고 어두움은 그대로 두고 색만 바꿈 (살색은 남김)
  function dye(id, tx, c, end) {
    if (dyes[id]) return dyes[id]; const s = tx.image, w = s.width, h = s.height, e = Math.round(h * end), q = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    return (dyes[id] = S().tex(w, h, g => { g.drawImage(s, 0, 0); const I = g.getImageData(0, 0, w, e), d = I.data; for (let i = 0; i < d.length; i += 4) { if (end < 1 ? false : isSkin(d[i], d[i + 1], d[i + 2])) continue; const l = clamp((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 215, 0.45, 1.05); for (let j = 0; j < 3; j++) d[i + j] = q[j] * l; } g.putImageData(I, 0, 0); }));
  }
  function wear(k) {   // 팀이 바뀌면 옷 그림을 새로 만들고 관중 옷 색도 바꿈
    const id = JSON.stringify(k); if (id === ktKey) KT = k; if (id !== ktKey) { V3.reset(); Object.keys(subs).forEach(n => { subs[n].dispose(); delete subs[n]; }); [bibs, dyes].forEach(o => Object.keys(o).forEach(n => { o[n].dispose(); delete o[n]; })); ktKey = id; KT = k; }
    if (G.kt === id) return; G.kt = id; (G.fans || []).slice(0, 2).forEach((m, s) => { const L = [k[s].c, k[s].c, k[s].c, k[s].m, '#FFFFFF'].map(S().lin), rn = X.seeded(21 + s), a = m.geometry.attributes.c1; for (let i = 0; i < a.count; i++) { const c = L[Math.floor(rn() * 5)]; a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; });
  }
  function bibTex(side, gk, no) {   // 조끼: 편 색 + 가슴·등 번호
    const id = side + (gk ? 'g' : '') + no; return bibs[id] || (bibs[id] = S().tex(512, 256, (c, w, h) => { const k = KT[side], a = gk ? k.g : k.c, m = gk ? '#FFFFFF' : k.m; c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = m; if (k.line && !gk) for (let i = 0; i < 10; i++) c.fillRect((i + 0.25) * w / 10, 0, w / 20, h); else [0.25, 0.75].forEach(u => c.fillRect(u * w - 13, 0, 26, h)); c.fillRect(0, h - 22, w, 10); c.font = '900 130px Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.strokeStyle = '#1D2340'; c.fillStyle = '#FFFFFF'; [0, 0.5, 1].forEach(u => { c.strokeText(no, u * w, h * 0.52); c.fillText(no, u * w, h * 0.52); }); }));
  }
  // v517 아바타 그림을 받는 동안(또는 못 받았을 때) 대신 서 있는 간단한 선수: 화면에 선수가 안 보이는 일이 없게
  const subs = {};
  function stand(p) {
    const id = p.side + (p.gk ? 'g' : ''), k = KT[p.side], top = p.gk ? k.g : k.c; if (!subs[id]) { const q = new K(), skin = '#FFD9B8', hair = '#3A2A20'; [-1, 1].forEach(s => { q.at(X.cyl(0.1, 0.09, 0.62, 10), skin, s * 0.13, 0.36, 0); q.at(X.ball(0.12, 10, 8), '#FFFFFF', s * 0.13, 0.09, 0.05); q.at(X.cyl(0.07, 0.06, 0.52, 8), top, s * 0.33, 1.0, 0, { rz: s * 0.35 }); q.at(X.ball(0.08, 8, 6), skin, s * 0.42, 0.74, 0); }); q.at(X.cyl(0.25, 0.27, 0.3, 14), k.s, 0, 0.72, 0); q.at(X.cyl(0.2, 0.26, 0.56, 14), top, 0, 1.08, 0); q.at(X.ball(0.3, 16, 12), skin, 0, 1.6, 0.03); q.at(X.ball(0.32, 16, 12), hair, 0, 1.68, -0.05); subs[id] = q.geo(); }
    const m = new T.Mesh(subs[id], stand.m || (stand.m = new T.MeshLambertMaterial({ vertexColors: true }))); m.castShadow = true; m.visible = false; G.act.add(m); return m;
  }
  // 유니폼 그림: 소매 · 바지 · 엉덩이
  function cloth(o, g, side, gk, k) { const id = side + (gk ? 'g' : ''), top = gk ? k.g : k.c; return [dye(id + 'a' + g, o.armT, top, 1), dye(id + 'l' + g, o.legT, k.s, o.legK[1] * 0.8), o.pelT ? dye(id + 'p' + g, o.pelT, k.s, 0.999) : null]; }
  const CELL = 2.2;
  // v520 선수는 화면에서 작게 보이므로 세모 수를 줄임 (느린 기기·휴대폰은 더 줄이고 팔다리의 바깥 선도 뺌)
  function tune(o) {
    const A = o.A, lv = S().lv; if (!A.ok || o.tl === lv) return; o.tl = lv; const own = new Set([...A.arms, ...A.legs]);
    A.all.forEach(q => { if (own.has(q) || !(q.ink || q.g0 || q === o.bib)) return; q.g0 = q.g0 || q.geometry; q.geometry = X.slim(q.g0, CELL); if (q.ink) q.ink.geometry = q.geometry; });
    const big = new Set([A.chest.children[0], ...A.head.children, ...(lv ? [] : [...A.legs, ...A.arms])]); A.all.forEach(q => { if (q.ink) q.ink.visible = big.has(q); });
  }
  function seat(p, av) {
    const A = X.make(av), o = { A, cur: X.REST(), ph: p.i, run: 0, sh: disc(0.42, '#0B3A1C', 0.34), rg: ring(0.46, 0.6, p.gk ? KT[p.side].g : KT[p.side].c, 0.85), dust: 0, dir: p.dir, tilt: 0, av, sub: stand(p), bad: 0 }; A.g.rotation.order = 'YXZ'; G.act.add(A.g); G.sc.add(o.sh, o.rg);
    // 22명이라 작은 부품은 그림자·바깥 선을 뺌
    A.done.then(() => { if (!A.ok || A.dead) return; const m = X.mesh(A.o.torso, X.toon({ map: bibTex(p.side, p.gk, String(p.no)) }), { ink: 0 }); m.scale.set(1.085, 0.99, 1.13); A.chest.add(m); A.all.push(m); o.bib = m; const sw = (l, t) => l.forEach(q => { q.material.map = t; q.material.needsUpdate = true; }), [ta, tl, tp] = cloth(A.o, A.L.g, p.side, p.gk, KT[p.side]); sw(A.arms, ta); sw(A.legs, tl); if (tp) sw(A.pelv.children.slice(0, 1), tp);
      const big = new Set([A.chest.children[0], ...A.legs, ...A.head.children, m]); A.all.forEach(q => { q.castShadow = big.has(q); }); tune(o); }); return o;
  }
  function drop(o) { X.dispose(o.A); G.sc.remove(o.sh, o.rg); G.act.remove(o.sub); }
  V3.reset = function () { AV.forEach(drop); AV = []; key = ''; cam = null; if (G) { G.PT.length = 0; G.cheerTo = 0.25; G.shake = 0; G.win = [0, 0, W, H]; } if (B) B.rb.clear(); };

  /* ---------- 효과 (규칙의 ev) ---------- */
  const puff = (x, z, n, u) => { for (let i = 0; i < n; i++) S().spark(G, { x: x + S().rnd(-0.2, 0.2), y: 0.08, z: z + S().rnd(-0.2, 0.2), vx: S().rnd(-u, u), vy: S().rnd(0.3, 1.8), vz: S().rnd(-u, u), g: 6, c: i % 3 ? '#8FE07A' : '#E8FFD0', k: i % 2 ? 4 : 3, s: i % 2 ? 0.1 : 0.3, gs: 0.3, d: S().rnd(0.3, 0.6), a: 0.8, add: 0 }); };
  const hoop = (x, y, z, c, s) => S().spark(G, { x, y, z, c, k: 2, s: s * 0.3, gs: s, d: 0.4, a: 0.9 });
  V3.fx = function (e) {
    if (!V3.ready()) return; const [k, x, z, a] = e, y = Math.max(0.25, B.position.y);
    if (k === 'kick') { hoop(x, y, z, a > 0.6 ? '#FFD23F' : '#FFFFFF', 0.7 + a * 1.4); puff(x, z, 3 + Math.round(a * 8), 1.6); if (a > 0.6) S().burst(G, x, y, z, '#FFB53D', 12, 3 * a); if (a > 0.85) G.shake = 5; }
    else if (k === 'goal') { const n = nets[a ? 0 : 1]; n.w = 0; n.y = B.position.y; n.z = B.position.z; G.shake = 9; S().burst(G, x, y, z, '#FFD23F', 40, 6, { up: 0.5 }); S().confetti(G, x * 0.8, 7, z, 9, 90, 3); }
    else if (k === 'save') { if (a) { hoop(x, y, z, '#FFFFFF', 2); S().burst(G, x, y, z, '#FFFFFF', 14, 3.4); G.shake = 4; } } else if (k === 'post') { S().burst(G, x, y, z, '#FFFFFF', 18, 4); G.shake = 6; } else if (k === 'tackle' || k === 'block') { puff(x, z, 14, 2.4); S().burst(G, x, 0.4, z, '#FFF0A8', 10, 2.6); } else if (k === 'steal') hoop(x, 0.4, z, '#7DFF9E', 1.6); else if (k === 'slide') puff(x, z, 8, 2);
  };

  /* ---------- 선수 ---------- */
  function player(o, p, st, dt, t) {
    const A = o.A, sp = Math.hypot(p.vx, p.vz), own = st.own === p.i, over = st.phase === 'goal' || st.phase === 'over'; let e = p.dir - o.dir; o.dir += Math.atan2(Math.sin(e), Math.cos(e)) * ez(20, dt); o.run = lp(o.run, sp > 0.5 ? Math.min(1, sp / 6) : 0, ez(14, dt)); o.ph += sp * dt * 2.75;
    let to = p.gk && !over ? Q.ready : Q.idle, rate = 16, ex = own ? 'w' : 'n', y = 0, tz = 0, tx = 0; const at = p.at;
    if (o.run > 0.04) { const r = X.run(o.ph, 0.55 + 0.45 * o.run); if (p.gk) { r.arms = Q.ready.arms; } to = X.blend(to, r, Math.min(1, o.run * 1.6)); } else { to = X.blend(to, to, 0); to.up = Math.sin(t * 2.4 + p.i) * 1.2; to.hy = p.gk ? Math.sin(t * 6 + p.i) * 0.8 : 0; }
    if (st.charge && st.charge.i === p.i) { const b = X.blend(Q.back, Q.back, 0); if (o.run > 0.3) b.legs = X.blend({ l: X.run(o.ph, 0.8).legs }, { l: Q.back.legs }, 0.25 + 0.5 * st.charge.k).l; to = b; ex = 'o'; }
    if (p.act === 'shot') { to = X.seq([[0, Q.hit], [0.14, Q.hit], [0.42, Q.thru]], at); rate = 46; ex = 'o'; } else if (p.act === 'flick' || p.act === 'pass') { to = X.seq([[0, Q.side], [0.13, Q.side], [0.36, Q.thru]], at); rate = 42; } else if (p.act === 'poke') { to = at < 0.22 ? Q.poke : to; rate = 34; ex = 'o'; } else if (p.act === 'throw') { to = Q.toss; rate = 30; if (!p.gk) to = Q.thrw; } else if (p.act === 'head') { to = Q.head; rate = 34; ex = 'o'; y = Math.sin(clamp(at / 0.36, 0, 1) * PI) * 0.45; } else if (own && st.sp === 'throw') to = Q.over; else if (p.gk && own) to = st.sp === 'gk' ? Q.idle : Q.hold;
    else if (p.act === 'slide') { to = at < 0.55 ? Q.slide : Q.up; rate = 26; ex = 'o'; } else if (p.act === 'fall') { to = at < 0.62 ? Q.fall : Q.up; rate = 20; ex = 's'; if (at < 0.62) { tx = 1.42 * ss(at / 0.2); y = 0.1 + Math.sin(clamp(at / 0.24, 0, 1) * PI) * 0.3; } } else if (p.act === 'stumble') { to = X.blend(to, Q.sad, 0.6); ex = 's'; }
    else if (p.act === 'dive') { to = Q.dive; rate = 28; ex = 'o'; const s = p.sz * (p.x > 0 ? 1 : -1) * -1, q = ss(at / 0.2) * (at > 0.8 ? 1 - ss((at - 0.8) / 0.25) : 1); tz = s * 1.4 * q; y = 0.22 * q + Math.sin(clamp(at / 0.5, 0, 1) * PI) * 0.75; if (at > 0.8) to = Q.up; }
    if (over && !p.act && st.win >= 0 && o.run < 0.3) { if (st.win === p.side) { const q = (t * 1.9 + p.i * 0.31) % 1, h = Math.sin(q * PI); to = X.blend(Q.win0, Q.win1, ss(h * 1.4)); to.hy = h * 26; ex = 'j'; rate = 22; } else { to = Q.sad; ex = 's'; rate = 7; } } else if (over && st.win === p.side) { to.arms = [{ a: 120, o: 60, e: 10 }, { a: 120, o: 60, e: 10 }]; ex = 'j'; }
    X.blend(o.cur, to, dt > 0 ? ez(rate, dt) : 0, o.cur); const c = Object.assign({}, o.cur); if (!over && !p.act) { const l = Math.atan2(st.ball.x - p.x, st.ball.z - p.z) - o.dir; o.lk = lp(o.lk || 0, clamp(Math.atan2(Math.sin(l), Math.cos(l)) / D, -58, 58), ez(9, dt)); c.look = o.lk; }
    A.ex = ex; A.g.position.set(p.x, y, p.z); A.g.rotation.set(tx, p.act === 'dive' ? (p.x > 0 ? -PI / 2 : PI / 2) : o.dir, tz); A.g.scale.setScalar(SC); if (A.ok) { A.g.updateMatrixWorld(); X.pose(A, c, dt); }
    o.sh.position.set(p.x, 0.015, p.z); o.sh.scale.setScalar(p.act === 'fall' || p.act === 'slide' || p.act === 'dive' ? 1.5 : 1); o.rg.position.set(p.x, 0.02, p.z); o.rg.visible = p.i === st.me || (p.i === st.to && p.side === st.side) || (p.i === st.own && !p.gk); o.rg.material.opacity = p.i === st.me ? 1 : 0.6; o.rg.scale.setScalar(p.i === st.me ? 1.18 + Math.sin(t * 6) * 0.06 : 1);
    o.dust -= dt; if (dt > 0 && o.dust < 0 && (sp > 5 || p.act === 'slide')) { o.dust = p.act === 'slide' ? 0.03 : 0.15; S().spark(G, { x: p.x - p.vx * 0.05, y: 0.08, z: p.z, vx: -p.vx * 0.1, vy: 0.6, c: '#D8F5B8', k: 3, s: 0.18, gs: 0.35, d: 0.4, a: 0.35, add: 0 }); }
  }

  /* ---------- 한 장 ---------- */
  V3.map = (x, y, z) => { v3.set(x, y, z).project(G.cam); return { x: (v3.x + 1) * W / 2, y: (1 - v3.y) * H / 2, back: v3.z > 1 }; };
  V3.top = i => { const o = AV[i]; return o ? V3.map(o.A.g.position.x, o.A.g.position.y + 2.12, o.A.g.position.z) : { x: 0, y: 0 }; };
  // v521 내 선수가 공에서 멀 때(2대2 · 수비) 화면 밖으로 나가거나 오른쪽 버튼 뒤에 가리지 않게 화면을 옆으로 옮김. 공은 늘 보이는 자리에 둠
  function see(m, b, zoom, cx, st, edge) {
    if (!m || m.off || st.phase === 'over') return cx; const pad = st.phone && !(st.close > 1.3), cz = cam ? cam.z : 0, per = z => (29.7 - 0.81 * (z - cz)) / (FL * zoom), u = per(m.z), v = per(b.z), dz = m.z - cz;   // per = 그 깊이에서 화면 한 점이 몇 m 인지
    const r = (pad && dz > -4 ? 135 : 400) * u, l = (pad && dz > 2 ? 225 : 400) * u, x = m.x > cx + r ? m.x - r : m.x < cx - l ? m.x + l : cx;
    return x === cx ? cx : clamp(clamp(x, b.x - (pad ? 150 : 400) * v, b.x + 400 * v), -HX + 10, edge + 4);
  }
  let avs = null, avn = 0, upq = [];
  V3.frame = function (st, dt, scale) {
    if (st.phone && S().lv === 0) { S().lv = 1; S().dirty = 1; }                   // 휴대폰은 처음부터 한 단계 가볍게
    if (st.rule && st.rule !== R) use(st.rule); if (KT !== st.kit || G.kt !== ktKey) wear(st.kit); const k = avs === st.av && avs.length === avn ? key : st.p.map((p, i) => i + JSON.stringify(st.av[i])).join('|'); avs = st.av; avn = avs.length; if (k !== key || !AV.length) { prim++; V3.reset(); key = k; AV = st.p.map((p, i) => seat(p, st.av[i])); upq = st.p.map(p => [p.side, p.gk, String(p.no)]); }
    if (upq.length) S().R.initTexture(bibTex(...upq.pop()));   // 아직 화면에 안 나온 선수의 등 번호도 한 장에 하나씩 미리 올림
    V3.pr = scale; AV.forEach(tune); AV.forEach((q, i) => { if (q.A.err && (q.bad += dt) > 4) { drop(q); AV[i] = seat(st.p[i], st.av[i]); } });   // 그림을 못 받은 선수는 4초마다 다시 받아 봄 (그동안 대신 선수가 뜀)
    if (cam && !Number.isFinite(cam.x + cam.z + cam.f)) cam = null; if ((V3.n || 0) % 120 === 60 && (S().R.info.programs || []).some(q => q.diagnostics && q.diagnostics.runnable === false)) { S().bad3 = 1; throw new Error('이 기기가 3D 색칠을 못 함'); }   // → 간단한 그림으로 바꿔 보여 줌
    if (st.paused) dt = 0; const t = S().begin(G, dt, scale), b = st.ball; V3.n = (V3.n || 0) + 1;
    st.p.forEach((p, i) => { const o = AV[i], q = G.k && cam ? V3.map(p.x, 1, p.z) : { x: 0, y: 0 }, see = !p.off && q.x > -90 && q.x < W + 90 && q.y > -60 && q.y < H + 130; o.A.g.visible = see && o.A.ok; o.sh.visible = see; o.sub.visible = see && !o.A.ok; if (o.sub.visible) { const v = Math.hypot(p.vx, p.vz); o.sub.position.set(p.x, Math.abs(Math.sin(t * 11 + i)) * Math.min(0.12, v * 0.03), p.z); o.sub.rotation.set(p.act === 'fall' ? 1.4 : p.act === 'slide' ? -1.1 : Math.min(0.2, v * 0.03), p.dir, p.act === 'dive' ? -1.3 * p.sz * (p.x > 0 ? 1 : -1) : 0, 'YXZ'); } if (!see) { o.rg.visible = false; o.dir = p.dir; o.skip = 0; o.live = 0; return; }   // 화면 밖 선수는 그리지 않음
      o.skip = (o.skip || 0) + dt; if (S().lv && o.live && i !== st.me && i !== st.own && Math.hypot(p.x - b.x, p.z - b.z) > 9 && (V3.n + i) % 2 && !p.act) { o.A.g.position.set(p.x, o.A.g.position.y, p.z); o.sh.position.set(p.x, 0.015, p.z); return; } player(o, p, st, o.skip, t); o.skip = 0; o.live = o.A.ok; });   // 느린 기기: 멀리 있는 선수의 동작은 한 장 걸러
    // 공
    const v = Math.hypot(b.vx, b.vz); B.position.set(b.x, b.y, b.z); if (dt > 0) { if (v > 0.05) { ax.set(b.vz, 0, -b.vx).normalize(); B.m.quaternion.premultiply(q4.setFromAxisAngle(ax, v * dt / BR * 0.7)); } const fast = st.own < 0 && v > 11; B.rb.push(b.x, b.y, b.z, 0.17, fast ? clamp((v - 9) / 12, 0, 0.9) : 0, v > 21 ? '#FF7A2F' : '#FFF3B0'); }
    B.sh.position.set(b.x, 0.03, b.z); const hs = clamp(1 - b.y / 7, 0.45, 1); B.sh.scale.setScalar(hs); G.cheerTo = st.phase === 'goal' || st.phase === 'over' ? 1 : Math.abs(b.x) > HX - 14 ? 0.55 : 0.25;
    const m = st.p[st.me]; me.visible = !!m && !m.off && st.phase !== 'over'; if (m) { me.position.set(m.x, 2.5 + Math.sin(t * 6) * 0.07, m.z); me.rotation.y = t * 3; } aim.visible = !!m && st.phase === 'play' && Math.hypot(st.ix, st.iz) > 0.2; if (aim.visible) { aim.position.set(m.x, 0.04, m.z); aim.rotation.y = Math.atan2(st.ix, st.iz); }
    nets.forEach(n => { if (n.w > 1.6) return; n.w += dt; const P = n.geometry.attributes.position, q = Math.exp(-n.w * 3) * Math.cos(n.w * 13) * 0.75; for (let i = 0; i < n.n; i++) { const d = Math.hypot(n.p0[i * 3 + 1] - (n.y || 1), n.p0[i * 3 + 2] - (n.z || 0)); P.setX(i, n.p0[i * 3] + n.s * q * Math.exp(-d * d * 0.7)); } P.needsUpdate = true; });
    // 카메라: 공을 따라감 · 골이 들어가면 다가감 · 세로 휴대폰은 더 가까이
    const goal = st.phase === 'goal' && st.focus != null ? st.p[st.focus] : null, over = st.phase === 'over', sg = b.x < 0 ? -1 : 1, pen = st.sp === 'pen', cor = st.sp === 'corner', ld2 = ez(1, clamp((Math.abs(b.x) - 9) / 16, 0, 1) * 3) * (st.phone ? 9 : 6) * sg, edge = st.phone && b.x > 0 ? HX - 6 : HX - 10,   // 골대가 가까워지면 골대 쪽을 더 보여 주고, 휴대폰에서는 오른쪽 버튼에 가리지 않게 더 당김
      zoom = (goal ? 1.6 : cor ? 0.76 : pen ? 1.1 : R.isSmall ? 1.12 : 0.9) * (st.close || 1), cx = goal ? goal.x : cor ? sg * (HX - 4) : pen ? sg * edge : see(m, b, zoom, clamp(b.x + ld2 + clamp(b.vx * 0.2, -4, 4), -HX + 10, edge), st, edge), cz = goal ? goal.z - 1 : cor ? b.z * 0.66 : pen ? 0.5 : clamp(b.z * 0.86, -HZ + 7, HZ - 5), cut = st.sp && !lastSp; lastSp = st.sp; if (!cam || cut || Math.abs(cam.x - cx) > 26) cam = { x: cx, z: cz, f: 1 }; const r = ez(goal || over ? 2.2 : 4.6, dt); cam.x = lp(cam.x, cx, r); cam.z = lp(cam.z, cz, r); cam.f = lp(cam.f, zoom, ez(2.6, dt));
    const C = G.cam, F = FL * cam.f, near = 1, sk = G.shake * 0.012, hx = W / 2 / F * near, hy = H / 2 / F * near; C.position.set(cam.x + Math.sin(t * 71) * sk, 17.5 + Math.cos(t * 83) * sk, cam.z + 24); C.up.set(0, 1, 0); C.lookAt(cam.x, goal ? 1 : 0.7, cam.z - 0.5); C.updateMatrix(); C.updateMatrixWorld(true); G.sun.position.set(cam.x - 9, 26, cam.z + 12); G.sun.target.position.set(cam.x, 0, cam.z - 2); C.projectionMatrix.makePerspective(-hx, hx, hy, -hy, near, 190); C.projectionMatrixInverse.copy(C.projectionMatrix).invert(); G.k = { F };
    return S().end(G, dt);
  };
  root.GoSoccer3D = V3;
})(window);
