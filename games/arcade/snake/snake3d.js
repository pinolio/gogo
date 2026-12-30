/*
 * 스네이크 — 3D 화면 「하늘 정원」
 *  - 규칙·속도·점수는 game.js 그대로. 이 파일은 "보이는 것"만 3D 로 그려서 game.js 의 캔버스에 얹음
 *  - 자리: 판의 칸 (x, y) 20×20 → 3D (x - 9.5, 높이, y - 9.5). 한 칸 = 1
 *  - 그림 파일 없음: 땅·나무·꽃·뱀·과일을 모두 코드로 만듦. 3D 도구(three.js)는 Skillcom Fight 의 vendor 를 같이 씀
 *  - 느리면 저절로 가볍게(선명도·풀 → 그림자 끔), 그래도 느리거나 3D 가 안 되면 예전 2D 그림
 */
(function () {
  'use strict';
  const VEN = 'games/action/scfight/vendor/', N = 20, W = 400, H = 400, TAU = Math.PI * 2, HP = Math.PI / 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, ss = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k));
  // 난수는 따로 씀 (Math.random 을 쓰면 과일 자리 순서가 바뀜)
  const seeded = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R0 = seeded(20261226), rnd = (a, b) => a + R0() * (b - a);
  const S = { state: 'none', lv: 0 };
  let T, R, cv, scene, cam, sun, hemi, L1, L2, loadP = null, kitM, metalM, leafM, cloudM, grass, sea;
  const uT = { value: 0 }, uNight = { value: 0 }, uHead = { value: null };
  const cx = x => x - 9.5;
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); });

  /* ---------- 하루의 시간: 사과 5개마다 낮 → 노을 → 밤 → 새벽 ---------- */
  const DAY = [
    { sun: '#FFF0CF', si: 1.5, dir: [-0.55, 0.9, 0.42], up: '#D6ECFF', dn: '#86A050', hi: 0.36, ca: '#FFFFFF', cb: '#58A8EE', n: 0 },
    { sun: '#FFC592', si: 1.75, dir: [-0.9, 0.62, 0.2], up: '#FFCFC0', dn: '#8E6F80', hi: 0.5, ca: '#FFD9A8', cb: '#E4708C', n: 0.25 },
    { sun: '#9DB8FF', si: 0.5, dir: [0.42, 0.9, 0.4], up: '#6F86E0', dn: '#3A4680', hi: 0.4, ca: '#6E80D0', cb: '#131A48', n: 1 },
    { sun: '#FFCBD6', si: 1.5, dir: [0.85, 0.7, 0.3], up: '#E8D8FF', dn: '#8E90A8', hi: 0.48, ca: '#FFEAF2', cb: '#9C92E6', n: 0.2 }];
  /* ---------- 뱀 옷: 사과 10개마다 ---------- */
  const SKIN = [['#0BA864', '#07607A', '#FFCB2E'], ['#1E9BF5', '#1C3FD0', '#FFE27A'], ['#B96BFF', '#6A32DC', '#7DFFE0'], ['#FF6A5C', '#D6225E', '#FFE066'], ['#FFC93C', '#F08A12', '#FFFFFF']];

  /* ---------- 모양 묶기 ---------- */
  function Kit() { this.p = []; this.n = []; this.c = []; this.i = []; }
  Kit.prototype = {
    put(g, col, m, col2) {   // col2: 아래 → 위 색 바뀜
      const P = g.attributes.position, Q = g.attributes.normal, b = this.p.length / 3, v = new T.Vector3(), nm = new T.Matrix3(), a = lin(col), z = col2 ? lin(col2) : a; m = m || new T.Matrix4(); nm.getNormalMatrix(m); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = g.boundingBox.max.y - y0 || 1;
      for (let i = 0; i < P.count; i++) { const k = (P.getY(i) - y0) / yh; v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(lerp(a.r, z.r, k), lerp(a.g, z.g, k), lerp(a.b, z.b, k)); }
      if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(b + i);
      return this;
    },
    at(g, col, x, y, z, o, col2) { o = o || {}; const e = new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, o.or || 'YXZ'); return this.put(g, col, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(e), new T.Vector3(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1)), col2); },
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
  };
  function rbox(w, h, d, r, n) {   // 모서리가 둥근 상자
    const g = new T.BoxGeometry(w, h, d, n || 4, n || 4, n || 4), P = g.attributes.position, Q = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); c.set(clamp(v.x, r - w / 2, w / 2 - r), clamp(v.y, r - h / 2, h / 2 - r), clamp(v.z, r - d / 2, d / 2 - r)); v.sub(c); if (v.lengthSq() < 1e-9) v.fromBufferAttribute(Q, i); v.normalize(); Q.setXYZ(i, v.x, v.y, v.z); P.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); }
    return g;
  }
  const lathe = (pts, n) => { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n || 24); return g; };
  const ball = (r, a, b) => new T.SphereGeometry(r, a || 18, b || 12);
  function mesh(g, m, sh) { const o = new T.Mesh(g, m); o.castShadow = sh !== 0; o.receiveShadow = true; return o; }
  function inst(g, m, list, cast) {   // list: [x, y, z, ry, 크기, 색?]
    const o = new T.InstancedMesh(g, m, list.length), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), p = new T.Vector3(), s = new T.Vector3();
    list.forEach((l, i) => { M.compose(p.set(l[0], l[1], l[2]), q.setFromAxisAngle(up, l[3]), Array.isArray(l[4]) ? s.set(l[4][0], l[4][1], l[4][2]) : s.setScalar(l[4])); o.setMatrixAt(i, M); if (l[5]) o.setColorAt(i, typeof l[5] === 'string' ? lin(l[5]) : l[5]); });
    o.n0 = list.length; o.castShadow = !!cast; o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o;
  }
  const canvasTex = (w, h, fn, srgb) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; };
  // 바람에 흔들리는 재질
  const oneN = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;'); };   // 잎의 뒷면도 앞면처럼 밝게
  const sway = (m, amt, y0) => { m.onBeforeCompile = s => { oneN(s); s.uniforms.uT = uT; s.uniforms.uHead = uHead; s.vertexShader = 'uniform float uT; uniform vec3 uHead;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 iw = vec3(instanceMatrix[3]); float hh = max(0., position.y - ${(y0 || 0).toFixed(2)}); float wv = sin(uT * 1.7 + iw.x * .55 + iw.z * .35) + .5 * sin(uT * 3.1 + iw.z * 1.3);
      vec2 aw = iw.xz - uHead.xz; float nr = exp(-dot(aw, aw) * 1.6);
      transformed.x += (wv * ${amt.toFixed(3)}) * hh; transformed.xz += normalize(aw + 1e-4) * nr * hh * .9;
      #endif`); }; m.customProgramCacheKey = () => 'sw' + amt + '_' + (y0 || 0); return m; };

  /* ---------- 정원 ---------- */
  function lawnTex() {
    return canvasTex(1024, 1024, (g, w) => {
      const c = w / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g.fillStyle = (x + y) % 2 ? '#7CC63E' : '#4FA030'; g.fillRect(x * c, y * c, c + 1, c + 1); }
      for (let i = 0; i < 15000; i++) { const a = R0(); g.fillStyle = a < 0.5 ? 'rgba(40,110,30,.13)' : 'rgba(215,250,130,.13)'; g.fillRect(R0() * w, R0() * w, 1.5, rnd(3, 8)); }
    }, true);
  }
  const petalGeo = (n, len, wd, lift) => { const k = new Kit(); return { k, add(col, y, s, off) { for (let i = 0; i < n; i++) { const g = new T.SphereGeometry(1, 6, 3); k.at(g, col, Math.sin(i / n * TAU + (off || 0)) * len * s, y, Math.cos(i / n * TAU + (off || 0)) * len * s, { ry: i / n * TAU + (off || 0), rx: -lift, sx: wd * s, sy: 0.018, sz: len * s * 0.95 }); } return this; } }; };
  function blob(k, R1, x, y, z, a, b, n, leaf) {   // 잎 조각을 붙인 둥근 덩이
    const q = new T.Quaternion(), M = new T.Matrix4(), up = new T.Vector3(0, 0, 1), d = new T.Vector3(), p = new T.Vector3(), s = new T.Vector3(), g = new T.CircleGeometry(1, 5), c1 = lin(a), c2 = lin(b), c = new T.Color();
    k.at(ball(R1 * 0.9, 12, 9), a, x, y, z, {}, b);
    for (let i = 0; i < n; i++) {
      const u = 1 - (i + 0.5) / n * 1.75, f = i * 2.399963; const r = Math.sqrt(Math.max(0, 1 - u * u)); d.set(Math.cos(f) * r, u, Math.sin(f) * r); p.set(x, y, z).addScaledVector(d, R1 * rnd(0.9, 1.08));
      const e = d.clone().add(new T.Vector3(rnd(-0.6, 0.6), rnd(-0.2, 0.8), rnd(-0.6, 0.6))).normalize(); q.setFromUnitVectors(up, e); const sz = leaf * rnd(0.75, 1.3); M.compose(p, q, s.set(sz * 0.72, sz, 1)); c.copy(c1).lerp(c2, clamp(u * 0.5 + 0.5 + rnd(-0.22, 0.22), 0, 1));
      const bN = k.n.length; k.put(g, '#000000', M); for (let j = bN; j < k.n.length; j += 3) { k.n[j] = d.x; k.n[j + 1] = d.y; k.n[j + 2] = d.z; k.c[j] = c.r; k.c[j + 1] = c.g; k.c[j + 2] = c.b; }
    }
  }
  function garden() {
    // 잔디판
    const lawn = new T.Mesh(new T.PlaneGeometry(N, N), new T.MeshLambertMaterial({ map: lawnTex() })); lawn.rotation.x = -HP; lawn.receiveShadow = true; scene.add(lawn);
    // 섬 가장자리 땅 + 절벽
    const sq = (r, c, n) => { const s = new T.Shape(), q = r - c; s.moveTo(-q, -r); s.lineTo(q, -r); s.absarc(q, -q, c, -HP, 0); s.lineTo(r, q); s.absarc(q, q, c, 0, HP); s.lineTo(-q, r); s.absarc(-q, q, c, HP, Math.PI); s.lineTo(-r, -q); s.absarc(-q, -q, c, Math.PI, Math.PI * 1.5); return s; };
    const isl = new T.ExtrudeGeometry(sq(12.6, 3.2), { depth: 0.5, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.3, bevelSegments: 4, curveSegments: 10 }); isl.rotateX(HP);
    const land = mesh(isl, new T.MeshLambertMaterial({ color: lin('#4E9A32') }), 0); land.position.y = -0.36; scene.add(land);
    const rk = new T.CylinderGeometry(1, 0.42, 1, 40, 6), P = rk.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i)), r = Math.hypot(P.getX(i), P.getZ(i)), c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), k = r * Math.min(1 / c, 1.2) * (1 + (y < 0.45 ? 0.07 * Math.sin(a * 9 + y * 5) + 0.05 * Math.sin(a * 17) : 0)); P.setX(i, Math.cos(a) * k * 12.5); P.setZ(i, Math.sin(a) * k * 12.5); P.setY(i, y * 11); }
    rk.computeVertexNormals(); const rock = mesh(rk, new T.MeshLambertMaterial({ color: lin('#A98768') }), 0); rock.position.y = -6.4; scene.add(rock);

    // 풀잎
    const bl = new T.BufferGeometry(); bl.setAttribute('position', new T.Float32BufferAttribute([-0.028, 0, 0, 0.028, 0, 0, 0.02, 0.1, 0.012, -0.02, 0.1, 0.012, 0, 0.2, 0.045], 3)); bl.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); bl.setAttribute('color', new T.Float32BufferAttribute([0.5, 0.55, 0.5, 0.5, 0.55, 0.5, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 1.75, 1.7, 1.3], 3)); bl.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
    const gl = []; for (let i = 0; i < 15000; i++) { const x = rnd(-9.98, 9.98), z = rnd(-9.98, 9.98), o = (Math.floor(x + 10) + Math.floor(z + 10)) % 2, c = lin(o ? '#84CE44' : '#54A733'); c.multiplyScalar(rnd(0.86, 1.16)); gl.push([x, 0, z, rnd(0, TAU), rnd(0.55, 0.95), c]); }
    grass = inst(bl, sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 0.16), gl, 0);
    const g2 = []; for (let i = 0; i < 5200; i++) { const x = rnd(-12.7, 12.7), z = rnd(-12.7, 12.7); if (Math.max(Math.abs(x), Math.abs(z)) < 10.75 || Math.hypot(Math.max(0, Math.abs(x) - 9.4), Math.max(0, Math.abs(z) - 9.4)) > 3.4) continue; const c = lin(R0() < 0.5 ? '#5FAF38' : '#7CC448'); g2.push([x, -0.06, z, rnd(0, TAU), rnd(0.9, 1.9), c]); }
    S.g2 = inst(bl, grass.material, g2, 0);

    // 돌담 (앞쪽은 낮게: 맨 아랫줄이 가려지지 않게)
    const st = [], cs = ['#EADFCB', '#D9CCB4', '#F2EADA', '#CFC3AE']; const stone = rbox(1, 1, 1, 0.13, 4);
    for (let side = 0; side < 4; side++) { let u = -10.42; while (u < 10.3) { const w = Math.min(rnd(0.85, 1.5), 10.42 - u + 0.02), h = side === 0 ? rnd(0.3, 0.38) : rnd(0.46, 0.6), m = u + w / 2, off = 10.32; const p = side === 0 ? [m, off] : side === 1 ? [off, m] : side === 2 ? [m, -off] : [-off, m]; st.push([p[0], h / 2 - 0.05, p[1], side % 2 ? HP : 0, [w - 0.05, h, 0.52], cs[(R0() * 4) | 0]]); u += w; } }
    inst(stone, new T.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.34 }), st, 1);

    // 모서리 등불
    const lk = new Kit(); lk.at(rbox(1.15, 0.8, 1.15, 0.14), '#EADFCB', 0, 0.36, 0); lk.at(rbox(0.86, 0.22, 0.86, 0.08), '#C9BBA0', 0, 0.84, 0); lk.at(new T.CylinderGeometry(0.08, 0.12, 0.5, 10), '#5B4632', 0, 1.1, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => lk.at(new T.CylinderGeometry(0.035, 0.035, 0.56, 6), '#5B4632', a * 0.24, 1.6, b * 0.24)); lk.at(rbox(0.66, 0.08, 0.66, 0.03, 2), '#5B4632', 0, 1.33, 0); lk.at(new T.ConeGeometry(0.62, 0.42, 4), '#C8433F', 0, 2.06, 0, { ry: Math.PI / 4 }, '#F0705C'); lk.at(ball(0.09), '#FFD23F', 0, 2.32, 0);
    const cor = [[-10.45, -10.45], [10.45, -10.45], [-10.45, 10.45], [10.45, 10.45]]; S.lamps = cor.map(c => [c[0], 1.6, c[1]].map((v, i) => i === 1 && c[1] > 0 ? 1.1 : v)); inst(lk.geo(), kitM, cor.map(c => [c[0], 0, c[1], 0, c[1] > 0 ? 0.7 : 1]), 1);
    S.bulbM = new T.MeshBasicMaterial({ color: 0xffffff }); inst(ball(0.19), S.bulbM, S.lamps.map(l => [l[0], l[1], l[2], 0, l[2] > 0 ? 0.7 : 1]), 0);

    // 나무: 벚꽃 · 초록
    const tree = (a, b, c) => { const k = new Kit(); k.at(new T.CylinderGeometry(0.13, 0.26, 1.7, 9), '#7A5236', 0, 0.75, 0, {}, '#A87A52'); k.at(new T.CylinderGeometry(0.06, 0.11, 0.9, 7), '#94694A', 0.34, 1.6, 0, { rz: -0.8 }); k.at(new T.CylinderGeometry(0.06, 0.11, 0.9, 7), '#94694A', -0.32, 1.55, 0.1, { rz: 0.8 }); blob(k, 0.95, 0, 2.55, 0, a, b, 230, 0.2); blob(k, 0.72, 0.85, 2.1, 0.15, a, b, 140, 0.19); blob(k, 0.7, -0.8, 2.05, 0.25, a, b, 140, 0.19); blob(k, 0.62, 0.1, 2.0, 0.75, a, c || b, 120, 0.18); return k.geo(); };
    leafM = sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 0.022, 0.6);
    inst(tree('#F0508F', '#FFC2DD'), leafM, [[-11.75, -0.05, -11.2, 0.5, 1.22], [-8.1, -0.05, -11.95, 1.9, 0.86], [11.9, -0.05, -8.6, 2.6, 0.92], [5.7, -0.05, -11.95, 4.1, 0.96], [-12.1, -0.05, -7.4, 3.4, 0.9]], 1);
    inst(tree('#2F8F3C', '#9CDC56'), leafM, [[11.6, -0.05, -11.3, 0, 1.18], [8.6, -0.05, -12, 2.2, 0.82], [-4.9, -0.05, -12.1, 1, 0.92], [-12, -0.05, -3.5, 2, 0.72], [12.1, -0.05, -4.2, 5, 0.72]], 1);
    // 덤불 · 꽃 · 버섯
    const bk = new Kit(); blob(bk, 0.5, 0, 0.3, 0, '#3B8E3C', '#9ADB5C', 100, 0.14); blob(bk, 0.36, 0.42, 0.22, 0.1, '#3B8E3C', '#8ED251', 60, 0.13); const bs = []; const ring = (n, f) => { for (let i = 0; i < n; i++) { const s = (R0() * 4) | 0, u = rnd(-10.8, 10.8), o = rnd(11.05, 12.3), x = s === 0 ? u : s === 1 ? o : s === 2 ? u : -o, z = s === 0 ? o : s === 1 ? u : s === 2 ? -o : u; f(x, z, s); } };
    ring(34, (x, z, s) => bs.push([x, -0.06, z, rnd(0, TAU), s === 0 ? rnd(0.5, 0.8) : rnd(0.7, 1.2)])); inst(bk.geo(), leafM, bs, 1);
    const fk = petalGeo(5, 0.1, 0.075, 0.35); fk.add('#FFFFFF', 0.4, 1); fk.k.at(ball(0.055, 6, 4), '#FFAE00', 0, 0.43, 0); const fstem = new Kit(); fstem.at(new T.CylinderGeometry(0.014, 0.02, 0.4, 5), '#3E9A44', 0, 0.2, 0); const FC = ['#FF7EC4', '#FFE24D', '#FFFFFF', '#8FBBFF', '#FF9166', '#C79BFF', '#FF5F7E'];
    const fl = []; for (let c = 0; c < 52; c++) ring(1, (x, z) => { const col = FC[(R0() * 7) | 0]; for (let j = 0; j < 6; j++) fl.push([x + rnd(-0.45, 0.45), -0.06, z + rnd(-0.3, 0.3), rnd(0, TAU), rnd(0.8, 1.45), col]); }); S.flM = sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 0.12); inst(fk.k.geo(), S.flM, fl, 1); const fsg = fstem.geo(), fn = fsg.attributes.normal; for (let i = 0; i < fn.count; i++) fn.setXYZ(i, 0, 1, 0); inst(fsg, S.flM, fl.map(f => f.slice(0, 5)), 0);
    // 판 위의 작은 들꽃 (장식 · 부딪히지 않음)
    const df = petalGeo(5, 0.055, 0.045, 0.2); df.add('#FFFFFF', 0.17, 1); df.k.at(ball(0.035, 5, 3), '#FFAE00', 0, 0.185, 0); S.dfG = df.k.geo(); const dl = []; for (let i = 0; i < 90; i++) dl.push([rnd(-9.8, 9.8), 0, rnd(-9.8, 9.8), rnd(0, TAU), rnd(0.8, 1.2), FC[(R0() * 4) | 0]]); inst(S.dfG, S.flM, dl, 0);
    const mk = new Kit(); mk.at(new T.CylinderGeometry(0.09, 0.13, 0.36, 10), '#FFF3DC', 0, 0.16, 0); mk.at(new T.SphereGeometry(0.3, 18, 8, 0, TAU, 0, HP), '#E5383B', 0, 0.3, 0, { sy: 0.85 }, '#FF6B5E'); mk.at(new T.CircleGeometry(0.3, 18), '#FFE8CF', 0, 0.3, 0, { rx: HP }); [[0, 0.555, 0, 0.07], [0.17, 0.48, 0.05, 0.05], [-0.13, 0.49, 0.12, 0.055], [0.02, 0.47, -0.19, 0.05], [0.06, 0.44, 0.22, 0.045]].forEach(p => mk.at(ball(p[3], 8, 6), '#FFFFFF', p[0], p[1], p[2], { sy: 0.5 })); const ms = []; for (let c = 0; c < 9; c++) ring(1, (x, z) => { for (let j = 0; j < 3; j++) ms.push([x + rnd(-0.4, 0.4), -0.06, z + rnd(-0.3, 0.3), rnd(0, TAU), rnd(0.55, 1.15)]); }); inst(mk.geo(), kitM, ms, 1);
    // 멀리 떠 있는 작은 섬
    const ik = new Kit(); ik.at(new T.CylinderGeometry(1.5, 0.3, 2.2, 14), '#8E7058', 0, -1.2, 0, {}, '#C4A07C'); ik.at(new T.CylinderGeometry(1.62, 1.5, 0.35, 18), '#5FAF38', 0, 0, 0, {}, '#8ED251'); blob(ik, 0.62, 0.3, 1.25, 0, '#F0508F', '#FFC2DD', 90, 0.17); ik.at(new T.CylinderGeometry(0.09, 0.14, 0.9, 7), '#7A5236', 0.3, 0.5, 0); blob(ik, 0.34, -0.7, 0.4, 0.4, '#3B8E3C', '#9ADB5C', 50, 0.12);
    S.far = [[-15, -9, -26, 1.15], [17, -12, -24, 1.35], [2.5, -15, -33, 1.2]].map((p, i) => { const m = mesh(ik.geo(), leafM2(), 0); m.position.set(p[0], p[1], p[2]); m.scale.setScalar(p[3]); m.y0 = p[1]; m.rotation.y = i * 2; scene.add(m); return m; });

    // 구름 바다
    cloudM = new T.ShaderMaterial({ depthWrite: false, uniforms: { uT, a: { value: new T.Color() }, b: { value: new T.Color() }, uN: uNight }, vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 q; uniform float uT, uN; uniform vec3 a, b; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        float fb(vec2 p){ return n(p) * .5 + n(p * 2.03 + 3.1) * .27 + n(p * 4.1 + 1.7) * .14 + n(p * 8.3) * .07; }
        void main(){ vec2 p = q * .085 + vec2(uT * .035, uT * .012); vec2 w = vec2(fb(p * 2.1 + 5.), fb(p * 2.1 + 9.)) * .5; float f = fb(p * 1.5 + w), g = fb(p * 1.5 + w + vec2(-.14, .16)); float k = smoothstep(.40, .60, f), l = clamp(.90 + (f - g) * 1.5, .68, 1.05); vec3 c = mix(b, a * l, k);
          vec2 s = floor(q * 1.6), sf = fract(q * 1.6) - .5; float sr = h(s); c += vec3(.9, .95, 1.) * uN * (1. - k) * step(.93, sr) * smoothstep(.14, 0., length(sf)) * (.5 + .5 * sin(uT * 2. + sr * 90.)); gl_FragColor = vec4(c, 1.);
          #include <encodings_fragment>
        }` }); sea = new T.Mesh(new T.PlaneGeometry(180, 180), cloudM); sea.rotation.x = -HP; sea.position.set(0, -17, -10); sea.renderOrder = -5; scene.add(sea);
  }
  const leafM2 = () => S.lm2 || (S.lm2 = Object.assign(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { onBeforeCompile: oneN }));

  /* ---------- 빛·꽃잎 알갱이 ---------- */
  function atlas() {   // 0 둥근 빛 · 1 별 · 2 꽃잎 · 3 하트 · 4 고리 · 5 구름 · 6 반딧불 · 7 잎
    return canvasTex(512, 256, g => {
      const c = i => [64 + (i % 4) * 128, 64 + (i >> 2) * 128], rg = (i, st) => { const [x, y] = c(i), q = g.createRadialGradient(x, y, 0, x, y, 62); st.forEach(s => q.addColorStop(s[0], `rgba(255,255,255,${s[1]})`)); g.fillStyle = q; g.fillRect(x - 64, y - 64, 128, 128); };
      rg(0, [[0, 1], [0.25, 0.55], [0.6, 0.14], [1, 0]]); rg(5, [[0, 0.8], [0.4, 0.5], [1, 0]]); rg(6, [[0, 1], [0.12, 1], [0.2, 0.4], [0.55, 0.12], [1, 0]]); g.fillStyle = '#fff';
      { const [x, y] = c(1); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 11 : 58; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
      { const [x, y] = c(2); g.beginPath(); g.moveTo(x, y + 50); g.bezierCurveTo(x + 52, y + 12, x + 36, y - 44, x + 9, y - 48); g.lineTo(x, y - 34); g.lineTo(x - 9, y - 48); g.bezierCurveTo(x - 36, y - 44, x - 52, y + 12, x, y + 50); g.fill(); }
      { const [x, y] = c(3); g.beginPath(); g.moveTo(x, y + 46); g.bezierCurveTo(x - 80, y - 8, x - 36, y - 62, x, y - 24); g.bezierCurveTo(x + 36, y - 62, x + 80, y - 8, x, y + 46); g.fill(); }
      { const [x, y] = c(4); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, 50, 0, TAU); g.stroke(); }
      { const [x, y] = c(7); g.beginPath(); g.moveTo(x, y + 54); g.quadraticCurveTo(x + 46, y, x, y - 54); g.quadraticCurveTo(x - 46, y, x, y + 54); g.fill(); }
    });
  }
  function Pts(map, add, max) {
    const g = new T.BufferGeometry(), mk = (n, s) => { const a = new T.BufferAttribute(new Float32Array(max * s), s); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = mk('position', 3); this.c = mk('col', 4); this.q = mk('inf', 3); this.n = 0; this.max = max;
    this.u = { uM: { value: map }, uP: { value: 400 } };
    this.m = new T.Points(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, vertexShader: 'attribute vec4 col; attribute vec3 inf; varying vec4 c; varying vec2 k; uniform float uP; void main(){ c = col; k = inf.yz; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = inf.x * uP / -m.z; }',
      fragmentShader: 'varying vec4 c; varying vec2 k; uniform sampler2D uM; void main(){ vec2 p = gl_PointCoord - .5; float s = sin(k.y), o = cos(k.y); p = vec2(p.x * o - p.y * s, p.x * s + p.y * o); if (max(abs(p.x), abs(p.y)) > .49) discard; vec2 u = vec2((mod(k.x, 4.) + p.x + .5) / 4., 1. - (floor(k.x / 4.) + p.y + .5) / 2.); float a = texture2D(uM, u).a; gl_FragColor = vec4(c.rgb, a * c.a);\n#include <encodings_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  Pts.prototype.add = function (x, y, z, size, col, a, kind, rot) { if (this.n >= this.max || a <= 0.003) return; const i = this.n++; this.a.setXYZ(i, x, y, z); const c = typeof col === 'string' ? cOf(col) : col; this.c.setXYZW(i, c.r, c.g, c.b, a); this.q.setXYZ(i, size, kind || 0, rot || 0); };
  Pts.prototype.end = function () { this.a.needsUpdate = this.c.needsUpdate = this.q.needsUpdate = true; this.m.geometry.setDrawRange(0, this.n); this.n = 0; };
  const cc = {}, cOf = h => cc[h] || (cc[h] = lin(h));
  let pA, pN, PT = [], timers = [];
  const spark = o => { if (PT.length < 700) PT.push(Object.assign({ t: 0, d: 0.7, vx: 0, vy: 0, vz: 0, g: 0, s: 0.3, k: 0, r: 0, vr: 0, drag: 0, add: 1, c: '#FFFFFF' }, o)); };

  /* ---------- 뱀 ---------- */
  const SEG = 14; let bodyG, bodyM, head, maxR = 0, tailB;
  const scaleH = (u, v) => { const a = u * 12, b = v * 7; let m = 0; for (let j = -1; j < 2; j++) { const r = Math.floor(b) + j, o = (r & 1) * 0.5, cxx = Math.floor(a - o + 0.5) + o, dx = a - cxx, dy = b - r - 0.15; const d = Math.hypot(dx * 1.05, dy * 0.85); if (d < 0.78) m = Math.max(m, Math.sqrt(1 - Math.pow(d / 0.78, 2)) * (1 - dy * 0.35)); } return m; };
  function snakeMat() {
    const w = 336, hgt = new Float32Array(w * w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) hgt[y * w + x] = scaleH(x / w, y / w * (8 / 7));
    const at = (x, y) => hgt[((y + w) % w) * w + (x + w) % w];
    const mk = fn => canvasTex(w, w, g => { const d = g.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const o = fn(x, y), i = (y * w + x) * 4; d.data[i] = o[0]; d.data[i + 1] = o[1]; d.data[i + 2] = o[2]; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
    const nT = mk((x, y) => { const dx = (at(x - 1, y) - at(x + 1, y)) * 5, dy = (at(x, y + 1) - at(x, y - 1)) * 5, l = Math.hypot(dx, dy, 1); return [(dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; });
    const mT = mk((x, y) => { const u = x / w, v = y / w, d = Math.abs(u - 0.25) / 0.115 + Math.abs(v - 0.5) / 0.4, e = Math.abs(u - 0.25) / 0.06 + Math.abs(v - 0.5) / 0.21, sd = Math.min(Math.abs(u - 0.02), Math.abs(u - 0.48), Math.abs(u - 1.02)); return [d < 1 ? (e < 1 ? 90 : 255) : Math.max(0, 1 - sd / 0.022) * (Math.sin(v * TAU * 3) > -0.2 ? 255 : 0), at(x, y) * 255, d < 1.35 && d >= 1 ? 255 : 0]; });
    [nT, mT].forEach(t => { t.wrapS = t.wrapT = T.RepeatWrapping; });
    const m = new T.MeshPhysicalMaterial({ map: mT, normalMap: nT, normalScale: new T.Vector2(0.55, 0.55), roughness: 0.34, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.36 });
    m.u = { uA: { value: lin(SKIN[0][0]) }, uB: { value: lin(SKIN[0][1]) }, uC: { value: lin(SKIN[0][2]) }, uL: { value: 5 }, uDead: { value: 0 }, uFlash: { value: 0 }, uNight, uRain: { value: 0 }, uT };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, m.u); s.fragmentShader = 'uniform vec3 uA, uB, uC; uniform float uL, uDead, uFlash, uNight, uRain, uT; vec3 rb;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 q = texture2D(map, vUv); float al = clamp(vUv.y / uL, 0., 1.); vec3 ba = mix(uA, uB, smoothstep(0., 1., al)); vec3 hu = clamp(abs(fract(vUv.y * .09 - uT * .12 + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); ba = mix(ba, hu * hu * .85 + .06, uRain);
        ba *= .66 + .46 * q.g; ba = mix(ba, ba * .42, q.b * .8); ba = mix(ba, uC, q.r); ba = mix(ba, vec3(dot(ba, vec3(.3, .5, .2))) * .8, uDead * .75); diffuseColor.rgb = ba; rb = ba;`)
      .replace('#include <emissivemap_fragment>', 'float fr = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 2.5); totalEmissiveRadiance += (rb * (.10 + .55 * uNight) + uC * q.r * uNight * .55) * (1. - uDead) * (.35 + fr) + rb * uFlash * 1.2;'); };
    return m;
  }
  function growGeo(rings) {
    if (rings <= maxR) return; maxR = Math.max(rings, maxR * 2, 220); const g = new T.BufferGeometry(), n = maxR * (SEG + 1); ['position', 'normal'].forEach(k => { const a = new T.BufferAttribute(new Float32Array(n * 3), 3); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); }); const uv = new T.BufferAttribute(new Float32Array(n * 2), 2); uv.setUsage(T.DynamicDrawUsage); g.setAttribute('uv', uv);
    const ix = new Uint32Array((maxR - 1) * SEG * 6); let q = 0; for (let i = 0; i < maxR - 1; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + SEG + 1; ix[q++] = a; ix[q++] = a + 1; ix[q++] = b; ix[q++] = a + 1; ix[q++] = b + 1; ix[q++] = b; } g.setIndex(new T.BufferAttribute(ix, 1));
    if (!bodyG) { bodyG = new T.Mesh(g, bodyM); bodyG.castShadow = bodyG.receiveShadow = true; bodyG.frustumCulled = false; scene.add(bodyG); } else { bodyG.geometry.dispose(); bodyG.geometry = g; }
  }
  function makeHead() {
    const h = new T.Group(), warp = (g, up) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const f = Math.max(0, z); x *= 0.54 * (1 - 0.30 * f * f); y *= (up ? 0.42 : 0.3) * (1 - 0.30 * f); z *= z > 0 ? 0.72 : 0.56; if (up) { const bx = Math.abs(x) - 0.27; y += 0.07 * Math.exp(-(bx * bx + Math.pow(z - 0.1, 2)) * 22); } P.setXYZ(i, x, y, z); } g.computeVertexNormals(); return g; };
    // 이음매(구의 처음·끝 세로줄) 법선 맞추기
    const seam = (g, w, r) => { const Q = g.attributes.normal; for (let j = 0; j <= r; j++) { const a = j * (w + 1), b = a + w, x = Q.getX(a) + Q.getX(b), y = Q.getY(a) + Q.getY(b), z = Q.getZ(a) + Q.getZ(b), l = Math.hypot(x, y, z) || 1; Q.setXYZ(a, x / l, y / l, z / l); Q.setXYZ(b, x / l, y / l, z / l); } return g; };
    head = { g: h }; const hm = bodyM.clone(); hm.onBeforeCompile = null; hm.map = hm.normalMap = null; const M = head.m = new T.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.36 }); hm.dispose();
    const top = mesh(seam(warp(new T.SphereGeometry(1, 36, 18, 0, TAU, 0, Math.PI * 0.53), 1), 36, 18), M), jaw = head.jaw = new T.Group(), jm = mesh(seam(warp(new T.SphereGeometry(1, 36, 12, 0, TAU, Math.PI * 0.53, Math.PI * 0.47), 0), 36, 12), head.m2 = new T.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.4, envMapIntensity: 0.36 })); jm.position.z = 0.36; jaw.position.z = -0.36; jaw.add(jm);
    const inM = new T.MeshLambertMaterial({ color: lin('#7A1530'), side: T.DoubleSide }), in1 = mesh(new T.CircleGeometry(1, 24), inM, 0); in1.rotation.x = -HP; in1.scale.set(0.44, 0.6, 1); in1.position.set(0, -0.035, 0.04); const in2 = in1.clone(); in2.position.set(0, -0.05, 0.4); jaw.add(in2); h.add(top, jaw, in1);
    head.eyes = [-1, 1].map(s => { const e = new T.Group(); e.position.set(s * 0.285, 0.31, 0.1); const wM = head.wM || (head.wM = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1, envMapIntensity: 0.8 })); e.add(mesh(ball(0.2, 20, 16), wM)); e.p = new T.Group(); e.add(e.p); const ir = mesh(ball(0.158, 18, 14), head.iM || (head.iM = new T.MeshBasicMaterial({ color: lin('#18204A') })), 0); ir.position.z = 0.062; const hl = mesh(ball(0.045, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }), 0); hl.position.set(-0.06, 0.09, 0.17); const hl2 = mesh(ball(0.022, 6, 5), hl.material, 0); hl2.position.set(0.055, -0.035, 0.205); e.p.add(ir, hl, hl2); e.lid = mesh(new T.SphereGeometry(0.212, 18, 9, 0, TAU, 0, HP), M, 0); e.add(e.lid); h.add(e); return e; });
    const ck = mesh(ball(0.07, 10, 8), new T.MeshBasicMaterial({ color: lin('#FF8AB0'), transparent: true, opacity: 0.75 }), 0); ck.scale.set(1.1, 0.35, 0.8); ck.position.set(0.36, 0.13, 0.36); ck.rotation.z = -0.7; const c2 = ck.clone(); c2.position.x *= -1; c2.rotation.z *= -1; const nm = new T.MeshBasicMaterial({ color: lin('#0A4A38') }), n1 = mesh(ball(0.028, 8, 6), nm, 0); n1.position.set(0.09, 0.17, 0.62); const n2 = n1.clone(); n2.position.x *= -1; h.add(ck, c2, n1, n2);
    const tk = new Kit(); tk.at(rbox(0.07, 0.025, 0.5, 0.012, 2), '#FF3D62', 0, 0, 0.25); [-1, 1].forEach(s => tk.at(rbox(0.05, 0.022, 0.22, 0.01, 2), '#FF3D62', s * 0.05, 0.02, 0.57, { ry: s * 0.5, rx: -0.25 })); head.tg = mesh(tk.geo(), kitM); head.tg.position.set(0, -0.03, 0.5); h.add(head.tg);
    const ck2 = new Kit(); ck2.at(new T.CylinderGeometry(0.25, 0.23, 0.13, 20, 1, true), '#FFAE00', 0, 0.06, 0); ck2.at(new T.TorusGeometry(0.235, 0.028, 8, 22), '#FFDF6B', 0, 0, 0, { rx: HP }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ck2.at(new T.ConeGeometry(0.085, 0.24, 6), '#FFAE00', Math.sin(a) * 0.235, 0.2, Math.cos(a) * 0.235, { ry: a, rx: 0.12 }); ck2.at(ball(0.038, 8, 6), i % 2 ? '#FF3D62' : '#3BC8F5', Math.sin(a) * 0.255, 0.33, Math.cos(a) * 0.255); } head.crown = mesh(ck2.geo(), metalM); head.crown.material.side = T.DoubleSide; head.crown.position.set(0, 0.36, -0.22); head.crown.scale.setScalar(1.3); head.crown.rotation.x = -0.18; h.add(head.crown); scene.add(h);
    // 꼬리 방울
    const rk = new Kit(); [[0.15, 0], [0.13, 0.13], [0.105, 0.25], [0.075, 0.35]].forEach((p, i) => rk.at(ball(p[0], 12, 9), i % 2 ? '#FFE27A' : '#FFA800', 0, 0, -p[1], { sz: 0.72 })); tailB = mesh(rk.geo(), metalM); scene.add(tailB);
  }

  // 길: 칸을 이은 꺾은선 위의 자리 s (0 = 새 머리 칸, 1 = 바로 뒤 칸 …). 머리 근처는 그대로, 뒤는 둥글게
  let CX = [], CZ = [], cN = 0, dX = 1, dZ = 0, sH = 0, sE = 0, trav = 0;
  const px = s => { if (s <= 0) return CX[0] - dX * s; const i = Math.min(cN - 2, s | 0), f = Math.min(1, s - i); return CX[i] + (CX[i + 1] - CX[i]) * f; }, pz = s => { if (s <= 0) return CZ[0] - dZ * s; const i = Math.min(cN - 2, s | 0), f = Math.min(1, s - i); return CZ[i] + (CZ[i + 1] - CZ[i]) * f; };
  const K = [-1, -0.5, 0, 0.5, 1], o2 = [0, 0];
  function smooth(s) { const d = Math.max(0, Math.min(0.5, s - sH, sE - s)); let x = 0, z = 0; for (let i = 0; i < 5; i++) { x += px(s + K[i] * d); z += pz(s + K[i] * d); } o2[0] = x / 5; o2[1] = z / 5; return o2; }
  const bulges = [];
  function buildBody(dt) {
    const L = Math.max(0.6, sE - sH), per = cN > 150 ? 4 : cN > 70 ? 5 : 8, n = Math.max(8, Math.ceil(L * per) + 1); growGeo(n + 2); const g = bodyG.geometry, P = g.attributes.position.array, Q = g.attributes.normal.array, U = g.attributes.uv.array, tl = Math.min(L * 0.62, 4.2);
    let lx = 0, lz = 0, wx = 0, wz = 0; for (let i = 0; i < n; i++) {
      const s = sH + L * i / (n - 1), e = 0.12, a = smooth(Math.max(sH, s - e)), ax = a[0], az = a[1], b = smooth(Math.min(sE, s + e)); let tx = ax - b[0], tz = az - b[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const c = smooth(s), d = s - sH, back = sE - s;
      const wig = 0.085 * Math.sin((trav - s) * 1.55) * ss(d / 1.4) * (0.4 + 0.6 * ss(back / 1.2)); let r = 0.42 * lerp(0.86, 1, ss(d / 0.9)) * lerp(0.3, 1, Math.pow(clamp(back / tl, 0, 1), 0.75)); for (let j = 0; j < bulges.length; j++) { const q = d - bulges[j]; r += 0.15 * Math.exp(-q * q * 2.6); } r *= 1 + 0.025 * Math.sin(uT.value * 3 - d * 1.4);
      const x = c[0] - tz * wig, z = c[1] + tx * wig, y = r * 0.84; if (i === n - 1) { lx = x; lz = z; wx = tx; wz = tz; }
      for (let j = 0; j <= SEG; j++) { const an = j / SEG * TAU, co = Math.cos(an), si = Math.sin(an), k = i * (SEG + 1) + j; P[k * 3] = x - tz * co * r; P[k * 3 + 1] = y + si * r * 0.86; P[k * 3 + 2] = z + tx * co * r; Q[k * 3] = -tz * co; Q[k * 3 + 1] = si; Q[k * 3 + 2] = tx * co; U[k * 2] = j / SEG; U[k * 2 + 1] = d; }
    }
    ['position', 'normal', 'uv'].forEach(k => { g.attributes[k].needsUpdate = true; }); g.setDrawRange(0, (n - 1) * SEG * 6); bodyM.u.uL.value = Math.max(5, L);
    tailB.position.set(lx - wx * 0.06, 0.13, lz - wz * 0.06); tailB.rotation.set(0.12, Math.atan2(wx, wz) + Math.sin(uT.value * 17) * 0.16, 0, 'YXZ'); for (let i = bulges.length - 1; i >= 0; i--) { bulges[i] += dt * 8; if (bulges[i] > L) bulges.splice(i, 1); }
  }

  /* ---------- 과일 ---------- */
  const fr = {}, FCOL = { apple: ['#FF4650', '#FFB0A8'], straw: ['#FF3D62', '#FFE066'], grape: ['#A86BFF', '#E2C8FF'], gold: ['#FFD23F', '#FFFFFF'] };
  function fruits() {
    const goldM = S.goldM;
    const ap = lathe([[0, -0.36], [0.1, -0.41], [0.22, -0.4], [0.35, -0.26], [0.43, -0.03], [0.42, 0.16], [0.33, 0.31], [0.2, 0.36], [0.08, 0.3], [0, 0.23]], 30), leaf = (k, x, y, z, ry, s, c) => k.at(new T.SphereGeometry(1, 10, 6), c || '#3DBE4E', x, y, z, { ry, rx: -0.5, sx: 0.09 * s, sy: 0.02, sz: 0.2 * s });
    const f = (name, fn, fm, fn2) => { const g = new T.Group(), k = new Kit(); fn(k); g.add(mesh(k.geo(), fm)); if (fn2) { const q = new Kit(); fn2(q); g.add(mesh(q.geo(), kitM)); } g.visible = false; scene.add(g); fr[name] = g; };
    const gl = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.4 }); gl.emissive = lin('#FFFFFF'); gl.emissiveIntensity = 0; gl.onBeforeCompile = s => { s.uniforms.uNight = uNight; s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (.08 + .5 * uNight);'); }; S.frM = gl;
    const stem = k => { k.at(new T.CylinderGeometry(0.025, 0.035, 0.26, 7), '#7A4A2A', 0.02, 0.36, 0, { rz: -0.2 }); leaf(k, 0.13, 0.43, 0, HP, 1.1); };
    f('apple', k => k.at(ap, '#B80A20', 0, 0, 0, {}, '#F52A24'), gl, stem);
    f('gold', k => k.at(ap, '#F07A00', 0, 0, 0, {}, '#FFB400'), goldM, stem);
    f('straw', k => k.at(lathe([[0, -0.46], [0.08, -0.44], [0.2, -0.3], [0.33, -0.05], [0.38, 0.12], [0.33, 0.27], [0.18, 0.33], [0, 0.33]], 26), '#CC0A34', 0, 0, 0, {}, '#F5284A'), gl, k => { for (let i = 0; i < 40; i++) { const t = (i + 0.5) / 40, y = lerp(-0.36, 0.2, t), r = y < -0.05 ? lerp(0.15, 0.335, (y + 0.36) / 0.31) : lerp(0.335, 0.365, Math.min(1, (y + 0.05) / 0.17)), a = i * 2.4; k.at(ball(0.024, 6, 5), '#FFE27A', Math.sin(a) * r, y, Math.cos(a) * r, { sy: 1.4 }); } for (let i = 0; i < 6; i++) leaf(k, Math.sin(i / 6 * TAU) * 0.17, 0.35, Math.cos(i / 6 * TAU) * 0.17, i / 6 * TAU, 1); k.at(new T.CylinderGeometry(0.025, 0.03, 0.18, 6), '#3DBE4E', 0, 0.42, 0); });
    f('grape', k => { [[0.2, 6, 0.24], [0.02, 6, 0.27], [-0.16, 5, 0.2], [-0.32, 3, 0.1], [0.12, 1, 0]].forEach((l, j) => { for (let i = 0; i < l[1]; i++) { const a = i / l[1] * TAU + j * 0.5; k.at(ball(0.148, 14, 10), (i + j) % 3 ? '#8A3FF0' : '#A45CFF', Math.sin(a) * l[2], l[0], Math.cos(a) * l[2]); } }); k.at(ball(0.13, 12, 9), '#7A34DC', 0, -0.44, 0); }, gl, k => { k.at(new T.CylinderGeometry(0.025, 0.035, 0.24, 7), '#7A4A2A', 0, 0.38, 0); leaf(k, 0.14, 0.4, 0.02, HP, 1.3); leaf(k, -0.12, 0.38, 0.05, -HP * 0.8, 1.1); });
    S.halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color() }, uT }, vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform vec3 c; uniform float uT; void main(){ float r = length(q), a = atan(q.y, q.x); float g = smoothstep(1., 0., r) * .5, w = fract(uT * .55), rg = smoothstep(.07, 0., abs(r - w * .9)) * (1. - w); float s = smoothstep(.05, 0., abs(r - .62)) * step(.35, fract(a * 6. / 6.2832 + uT * .12)); gl_FragColor = vec4(c, clamp(g + rg * .8 + s * .55, 0., 1.)); }' })); S.halo.rotation.x = -HP; S.halo.scale.setScalar(2.5); S.halo.renderOrder = 3; scene.add(S.halo);
  }

  /* ---------- 나비 ---------- */
  const flies = [];
  function butterflies() {
    ['#FF9BD2', '#FFE24D', '#8FD0FF', '#FFFFFF'].forEach((c, i) => { const g = new T.Group(), wM = new T.MeshLambertMaterial({ color: lin(c), side: T.DoubleSide, emissive: lin(c), emissiveIntensity: 0.25 }), s = new T.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.08, 0.26, 0.36, 0.3, 0.3, 0.06); s.bezierCurveTo(0.3, -0.02, 0.12, -0.02, 0.1, -0.03); s.bezierCurveTo(0.26, -0.08, 0.2, -0.26, 0.09, -0.2); s.bezierCurveTo(0.03, -0.16, 0, -0.05, 0, 0); const sg = new T.ShapeGeometry(s, 5); sg.rotateX(HP); g.w = [1, -1].map(k => { const m = mesh(sg, wM, 1); m.receiveShadow = false; m.scale.x = k; g.add(m); return m; }); const b = mesh(rbox(0.035, 0.035, 0.3, 0.015, 2), new T.MeshLambertMaterial({ color: lin('#3A2A4A') }), 0); g.add(b); g.i = i; scene.add(g); flies.push(g); });
  }

  /* ---------- 카메라 ---------- */
  const camP = {}; let punch = 0, shakeT = 0, intro = 1, cT = 0;
  function fit(tilt, side) {   // 판 전체가 딱 들어가는 자리
    const key = tilt.toFixed(3); if (!camP[key]) {
      const c = new T.PerspectiveCamera(25, 1, 1, 200), v = new T.Vector3(); let d = 50, tz = -1; const st = Math.sin(tilt), ct = Math.cos(tilt);
      for (let i = 0; i < 40; i++) { c.position.set(0, ct * d, tz + st * d); c.lookAt(0, 0, tz); c.updateMatrixWorld(); v.set(10.72, 0.1, 10.72).project(c); d *= 1 + (Math.abs(v.x) / 0.985 - 1) * 0.8; tz += (-0.955 - v.y) * 6; }
      camP[key] = [d, tz];
    } return camP[key];
  }
  const TILT = 0.66;
  function aim(o, dt) {
    const live = o.state === 'playing' || o.state === 'paused'; intro = live ? Math.max(0, intro - dt / 0.75) : o.state === 'ready' ? 1 : Math.max(0, intro - dt); cT += dt;
    const k = ss(intro), t = TILT + k * 0.16, f = fit(+t.toFixed(3)), d = f[0] * (1 - 0.17 * k) * (1 - 0.012 * punch), hx = head.g.position.x, hz = head.g.position.z, sw = live ? 1 - k : 0; S.cxx = lerp(S.cxx || 0, hx * 0.05 * sw, Math.min(1, dt * 2.2)); const ang = k * Math.sin(cT * 0.28) * 0.2 + S.cxx * 0.03;
    const lk = o.state === 'over' ? ss((S.deadT - 0.15) / 0.9) : 0, tx = lk * hx * 0.22, tz = f[1] + lk * (hz - f[1]) * 0.2 + k * 0.8, dd = d * (1 - 0.13 * lk);
    cam.position.set(tx + Math.sin(ang) * Math.sin(t) * dd, Math.cos(t) * dd, tz + Math.cos(ang) * Math.sin(t) * dd); if (shakeT > 0) { const q = shakeT * shakeT * 1.1; cam.position.x += Math.sin(uT.value * 71) * q; cam.position.y += Math.sin(uT.value * 83) * q; } cam.lookAt(tx, 0, tz); cam.updateMatrixWorld();
    punch = Math.max(0, punch - dt * 4); shakeT = Math.max(0, shakeT - dt * 1.6);
  }

  /* ---------- 준비 ---------- */
  const LVK = 'gogogogo.snake3dlv', OFF = 'gogogogo.snake3d';
  const savedLv = () => { try { const [l, at] = (localStorage.getItem(LVK) || '').split(':').map(Number); return l > 0 && Date.now() - at < 3 * 864e5 ? Math.min(3, l) : 0; } catch (e) { return 0; } };
  const qa = () => window.__GOGO_QA || {}, saveLv = () => { try { if (!qa().snake3dSoft) localStorage.setItem(LVK, S.lv + ':' + Date.now()); } catch (e) { /* noop */ } };
  S.load = function () {
    if (loadP) return loadP; S.lv = savedLv(); try { if (localStorage.getItem(OFF) === 'off') S.off = true; } catch (e) { /* noop */ }
    if (S.lv > 2) { S.state = 'slow'; return Promise.resolve(); } S.state = 'load';
    loadP = (async () => {
      if (!window.THREE) await script(VEN + 'three.min.js?v=149'); T = window.THREE;
      cv = document.createElement('canvas'); const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl');
      const di = gl.getExtension('WEBGL_debug_renderer_info'), nm = di ? String(gl.getParameter(di.UNMASKED_RENDERER_WEBGL)) : ''; S.gpu = nm; if (/swiftshader|llvmpipe|software|basic render/i.test(nm) && !qa().snake3dSoft) throw new Error('soft ' + nm);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); S.state = 'fail'; });
      R = new T.WebGLRenderer({ canvas: cv, context: gl, antialias: true }); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.86; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(1);
      scene = new T.Scene(); cam = new T.PerspectiveCamera(25, 1, 4, 160); uHead.value = new T.Vector3(99, 0, 99);
      sun = new T.DirectionalLight(0xffffff, 2); sun.castShadow = true; const c = sun.shadow.camera; c.left = c.bottom = -15.5; c.right = c.top = 15.5; c.near = 5; c.far = 70; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035; hemi = new T.HemisphereLight(0xffffff, 0x888888, 0.6); scene.add(sun, sun.target, hemi); L1 = new T.PointLight(0xffffff, 0, 6, 1.4); L2 = new T.PointLight(lin('#FFC070'), 0, 5, 1.4); scene.add(L1, L2);
      // 반사용 하늘
      const es = new T.Scene(); es.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 v; void main(){ vec3 d = normalize(v); vec3 c = d.y > 0. ? mix(vec3(.75, .85, .95), vec3(.25, .5, .95), sqrt(d.y)) : mix(vec3(.45, .6, .3), vec3(.16, .28, .08), -d.y); c += vec3(5., 4.4, 3.4) * smoothstep(.93, .98, dot(d, normalize(vec3(-.55, .8, .42)))) + vec3(1.4) * smoothstep(.9, .95, dot(d, normalize(vec3(.7, .6, .1)))); gl_FragColor = vec4(c, 1.); }' }))); const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(es, 0.02).texture; pm.dispose();
      kitM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, envMapIntensity: 0.32 }); metalM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.7, envMapIntensity: 0.9 }); metalM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .3;'); }; S.goldM = metalM;
      garden(); await new Promise(r => setTimeout(r, 0)); bodyM = snakeMat(); growGeo(220); makeHead(); fruits(); butterflies();
      const at = atlas(); pN = new Pts(at, 0, 260); pA = new Pts(at, 1, 900);
      S.bloom = inst(S.dfG, S.flM, Array.from({ length: 60 }, () => [0, -9, 0, 0, 0.001, '#FFFFFF']), 0); S.bloom.instanceMatrix.setUsage(T.DynamicDrawUsage);
      apply(); S.reset(); Object.values(fr).forEach(f => { f.visible = true; }); S.state = 'ok'; if (!S.off || qa().snake3dSoft) S.frame({ dt: 0, state: 'ready', snake: [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }], dir: { x: 1, y: 0 }, p: 0, apples: 0, food: { x: 3, y: 3, kind: 'apple' }, scale: 1 });   // 미리 한 장 그려서 첫 판이 끊기지 않게
    })().catch(e => { S.state = 'fail'; S.err = String(e && e.stack || e); }); return loadP;
  };
  function apply() {
    S.pr = [2.6, 1.8, 1.2][S.lv] || 1; const sh = S.lv < 2; R.shadowMap.enabled = sh; sun.castShadow = sh; const sz = S.lv ? 1024 : 2048; if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    [grass, S.g2].forEach(m => { m.count = Math.round(m.n0 * [1, 0.55, 0.25][S.lv]); }); scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
  }
  S.slower = function () { S.lv++; saveLv(); if (S.lv > 2) { S.state = 'slow'; return; } apply(); };
  S.toggle = function () {   // V 키
    if (S.state === 'slow') { S.lv = 0; saveLv(); S.off = false; if (R) { S.state = 'ok'; apply(); } else { loadP = null; S.load(); } } else S.off = !S.off;
    try { localStorage.setItem(OFF, S.off ? 'off' : 'on'); } catch (e) { /* noop */ } return !S.off; };
  S.ready = () => S.state === 'ok' && !S.off;
  let day = 0, skin = 0, eaten = null, foodT = 0, foodId = null, crownT = -1, blinkT = 2, yaw = null, mouth = 0, bl = 0; const pops = [];
  S.reset = function () { PT = []; timers = []; bulges.length = 0; day = 0; skin = 0; eaten = null; foodT = 0; foodId = null; crownT = -1; yaw = null; trav = 0; S.deadT = -1; pops.length = 0; pops.b = []; S.last = null; S.goal = false; };

  /* ---------- 일어난 일 ---------- */
  S.eat = function (x, y, kind, apples, goal) { if (eaten) munch(); eaten = { x: cx(x), z: cx(y), kind, goal: apples === goal }; };
  function munch() {   // 입에 들어간 순간
    const e = eaten; eaten = null; const c = FCOL[e.kind] || FCOL.apple; bulges.push(0.3); punch = 1; S.gulp = 1; pops.push({ x: e.x, z: e.z, t: 0, gold: e.kind === 'gold' });
    for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), v = rnd(1.6, 4.4); spark({ x: e.x, y: 0.5, z: e.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(1.5, 4.6), g: 9, c: c[i % 2], s: rnd(0.22, 0.5), k: i % 3 ? 0 : 1, vr: 4, d: rnd(0.4, 0.8), drag: 1.5 }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; spark({ x: e.x, y: 0.6, z: e.z, vx: Math.cos(a) * 1.3, vz: Math.sin(a) * 1.3, vy: 2.1, c: i % 2 ? '#FF5A8A' : '#FFE066', s: 0.42, k: i % 2 ? 3 : 1, d: 0.95, drag: 1, add: 0 }); }
    spark({ x: e.x, y: 0.4, z: e.z, c: c[0], s: 0.5, gs: 7, k: 4, d: 0.45 }); spark({ x: e.x, y: 0.5, z: e.z, c: c[1], s: 3.6, k: 0, d: 0.28 });
    if (e.goal) { S.goal = true; crownT = 0; const F = ['#FF6B9D', '#FFE066', '#6FE3FF', '#B98BFF', '#7DFF9E']; for (let i = 0; i < 9; i++) timers.push([0.15 + i * 0.3, () => firework([-8, 7, 0, -4, 9, -10, 3, 6, -1][i], rnd(2, 5), -11.5 + rnd(-1, 1), F[i % 5])]); for (let i = 0; i < 50; i++) spark({ x: rnd(-11, 11), y: rnd(5, 9), z: rnd(-11, 8), vy: -rnd(1.2, 2.2), vx: rnd(-0.5, 0.5), c: F[i % 5], s: rnd(0.22, 0.36), k: 7, r: rnd(0, 6), vr: rnd(-5, 5), d: rnd(2.2, 3.6), add: 0 }); }
  }
  function firework(x, y, z, c) { spark({ x, y, z, s: 6, c, d: 0.35 }); for (let i = 0; i < 46; i++) { const u = rnd(-1, 1), a = rnd(0, TAU), r = Math.sqrt(1 - u * u), v = rnd(3.6, 4.6); spark({ x, y, z, vx: Math.cos(a) * r * v, vy: u * v, vz: Math.sin(a) * r * v, g: 1.6, c: i % 4 ? c : '#FFFFFF', s: rnd(0.3, 0.5), k: i % 3 ? 0 : 1, d: rnd(0.8, 1.3), drag: 1.6 }); } }
  S.bend = function (a, b) { if (S.last && S.last.x === a.x && S.last.y === a.y) S.last = { x: b.x, y: b.y }; };   // 방금 걸음의 방향만 고침 (새 걸음으로 세지 않음)
  S.dead = function () { S.deadT = 0; shakeT = 0.55; };

  /* ---------- 한 장 그리기 ----------
   * o = { dt, state, snake:[{x,y}], tail(방금 비운 칸), dir, p(다음 칸까지 0~1), apples, food, scale } */
  const va = () => S._v || (S._v = new T.Vector3());
  S.project = (x, y, z) => { const v = va().set(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  S.frame = function (o) {
    if (!S.ready() && !(S.state === 'ok' && o.dt === 0)) return null; const dt = Math.min(0.05, o.dt || 0);
    const px1 = Math.min(S.pr, Math.max(1, o.scale || 1)), key = Math.round(px1 * 100); if (S.sz !== key) { S.sz = key; R.setPixelRatio(px1); R.setSize(W, H, false); }
    uT.value += dt; const t = uT.value;
    for (let i = timers.length - 1; i >= 0; i--) if ((timers[i][0] -= dt) <= 0) timers.splice(i, 1)[0][1]();

    // 시간대
    const want = Math.floor(o.apples / 5); day = day < want ? Math.min(want, day + dt * 0.45) : want; const d0 = DAY[Math.floor(day) % 4], d1 = DAY[(Math.floor(day) + 1) % 4], k = ss(day % 1), mix = n => cOf(d0[n]).clone().lerp(cOf(d1[n]), k), num = n => lerp(d0[n], d1[n], k);
    const nt = uNight.value = num('n'); sun.color.copy(mix('sun')); sun.intensity = num('si'); sun.position.set(...[0, 1, 2].map(i => lerp(d0.dir[i], d1.dir[i], k) * 32)); hemi.color.copy(mix('up')); hemi.groundColor.copy(mix('dn')); hemi.intensity = num('hi'); cloudM.uniforms.a.value.copy(mix('ca')); cloudM.uniforms.b.value.copy(mix('cb')); S.bulbM.color.copy(cOf('#FFF0C0')).lerp(cOf('#FFC860'), nt).multiplyScalar(1 + nt);
    // 옷 색
    const wk = Math.floor(o.apples / 10); skin = skin < wk ? Math.min(wk, skin + dt * 1.1) : wk; const s0 = SKIN[Math.min(4, Math.floor(skin))], s1 = SKIN[Math.min(4, Math.floor(skin) + 1)], sk = ss(skin % 1), U = bodyM.u; ['uA', 'uB', 'uC'].forEach((n, i) => U[n].value.copy(cOf(s0[i])).lerp(cOf(s1[i]), sk)); U.uRain.value = clamp(skin - 4, 0, 1); U.uFlash.value = sk > 0 && skin % 1 ? Math.sin(sk * Math.PI) : 0;

    // 뱀이 지나는 길
    const sn = o.snake; cN = 0; for (let i = 0; i < sn.length; i++) { CX[i] = cx(sn[i].x); CZ[i] = cx(sn[i].y); } cN = sn.length; if (o.tail) { CX[cN] = cx(o.tail.x); CZ[cN] = cx(o.tail.y); cN++; }
    const over = o.state === 'over', p = over ? 1 : clamp(o.p || 0, 0, 1); if (cN > 1 && !over) { dX = Math.sign(CX[0] - CX[1]); dZ = Math.sign(CZ[0] - CZ[1]); } else if (over) { dX = o.dir.x; dZ = o.dir.y; }
    if (S.last && (S.last.x !== sn[0].x || S.last.y !== sn[0].y)) { S.base = (S.base || 0) + 1; if (o.tail && o.dt) { pops.b = pops.b || []; pops.b[(S.bi = ((S.bi || 0) + 1) % 60)] = { x: cx(o.tail.x) + rnd(-0.25, 0.25), z: cx(o.tail.y) + rnd(-0.25, 0.25), t: 0, r: rnd(0, TAU), c: (R0() * 5) | 0 }; if (S.bi % 2) spark({ x: cx(o.tail.x), y: 0.15, z: cx(o.tail.y), vy: 0.5, c: '#FFF4B0', s: 0.32, k: 1, vr: 2, d: 0.6 }); } } S.last = { x: sn[0].x, y: sn[0].y };
    if (over) { if (S.deadT < 0) S.deadT = 0; const q = S.deadT; S.deadT += dt; sH = q < 0.07 ? -0.34 * q / 0.07 : -0.34 * Math.exp(-(q - 0.07) * 9) * Math.cos((q - 0.07) * 16) + 0; if (q < 0.07 && S.deadT >= 0.07) { const hx = CX[0] + dX * 0.8, hz = CZ[0] + dZ * 0.8; for (let i = 0; i < 16; i++) { const a = rnd(0, TAU); spark({ x: hx, y: 0.5, z: hz, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vy: rnd(1, 4), g: 7, c: i % 2 ? '#FFE066' : '#FFFFFF', k: 1, s: 0.45, vr: 5, d: 0.7 }); } for (let i = 0; i < 9; i++) spark({ x: hx, y: 0.2, z: hz, vx: rnd(-1.6, 1.6), vz: rnd(-1.6, 1.6), vy: 0.8, c: '#F2E8D0', k: 5, s: 1.1, d: 0.7, add: 0 }); } } else { S.deadT = -1; sH = 1 - p; }
    sE = Math.max(sH + 0.6, o.tail ? sn.length - 1 + (over ? 0 : 1 - p) : sn.length - 1); trav = (S.base || 0) + 0; U.uDead.value = over ? ss((S.deadT - 0.1) * 2) : 0;
    if (eaten && (p > 0.42 || o.snake[0].x - 9.5 !== eaten.x || o.snake[0].y - 9.5 !== eaten.z)) munch();
    buildBody(dt);

    // 머리
    const hx = px(sH), hz = pz(sH), wy = Math.atan2(dX, dZ); if (yaw == null) yaw = wy; { let q = wy - yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); yaw += q * (o.dt === 0 && S.shot ? 1 : 1 - Math.exp(-dt * 26)); }
    S.gulp = Math.max(0, (S.gulp || 0) - dt * 4); const G = head.g, sq = 1 + 0.16 * Math.sin(S.gulp * Math.PI); G.position.set(hx, 0.4 + (over ? 0 : Math.sin(t * 9) * 0.012), hz); G.rotation.set(over ? 0.1 : -0.03, yaw + (over ? Math.sin(S.deadT * 9) * 0.22 * Math.exp(-S.deadT) : 0), over ? Math.sin(S.deadT * 7) * 0.12 : 0, 'YXZ'); G.scale.set(sq * 1.1, (2 - sq) * 1.1, sq * 1.1); uHead.value.set(hx, 0, hz);
    head.m.color.copy(U.uA.value).lerp(cOf('#8C8C96'), U.uDead.value * 0.4); if (U.uRain.value) head.m.color.lerp(va2(t), U.uRain.value); head.m2.color.copy(head.m.color).lerp(cOf('#FFF3C4'), 0.45); head.m.emissive.copy(head.m.color); head.m.emissiveIntensity = 0.05 + nt * 0.28 + U.uFlash.value;
    const F = eaten || (o.food && { x: cx(o.food.x), z: cx(o.food.y) }), fd = F ? Math.hypot(F.x - hx, F.z - hz) : 99; mouth = lerp(mouth, fd < 2.3 && !over ? 1 - fd / 2.6 : over ? 0.25 : 0, 1 - Math.exp(-dt * 18)); head.jaw.rotation.x = mouth * 0.62;
    blinkT -= dt; if (blinkT < 0) blinkT = 2 + R0() * 2.5; bl = blinkT < 0.13 ? 1 : 0; const lkA = F ? Math.atan2(F.x - hx, F.z - hz) - yaw : 0, lx = clamp(Math.sin(lkA), -1, 1);
    head.eyes.forEach((e, i) => { e.p.rotation.set(-0.62, lx * 0.42 + (i ? 0.16 : -0.16), 0, 'YXZ'); if (over) e.p.rotation.set(-0.7 + Math.sin(S.deadT * 8) * 0.4, Math.cos(S.deadT * 8) * 0.5, 0, 'YXZ'); e.lid.rotation.x = lerp(-2.25, 0.35, over ? 0.5 : bl); e.scale.setScalar(1.18 + mouth * 0.1); });
    const tp = (t * 0.85) % 1.6; head.tg.visible = !over && mouth < 0.25 && tp < 0.55; head.tg.scale.z = Math.max(0.01, Math.sin(clamp(tp / 0.55, 0, 1) * Math.PI)); head.tg.rotation.x = Math.sin(t * 34) * 0.12;
    head.crown.visible = S.goal; if (S.goal) { crownT += dt; const q = clamp(crownT / 0.55, 0, 1); head.crown.position.y = 0.36 + Math.pow(1 - q, 2) * 2.4; head.crown.rotation.y = (1 - q) * 9; if (R0() < dt * 7) spark({ x: hx + rnd(-0.3, 0.3), y: 1, z: hz + rnd(-0.3, 0.3), vy: 0.6, c: '#FFF0A0', k: 1, s: 0.3, vr: 3, d: 0.5 }); }
    if (over && S.deadT > 0.1) for (let i = 0; i < 5; i++) { const a = t * 4.2 + i / 5 * TAU; pN.add(hx + Math.cos(a) * 0.72, 1.15 + Math.sin(a * 2) * 0.06, hz + Math.sin(a) * 0.72, 0.52, i % 2 ? '#FFE066' : '#FFB53D', 1, 1, a); }

    // 과일
    Object.values(fr).forEach(f => { f.visible = false; }); const showF = (kind, x, z, sc, y) => { const f = fr[kind] || fr.apple; f.visible = true; f.position.set(x, y, z); f.rotation.set(0.22, t * 1.3, 0.1, 'XYZ'); f.scale.setScalar(sc); };
    if (o.food) { const id = o.food; if (foodId !== id) { foodId = id; foodT = 0; } foodT += dt; const q = clamp(foodT / 0.42, 0, 1), e = q >= 1 ? 1 : 1 + 2.7 * Math.pow(q - 1, 3) + 1.7 * Math.pow(q - 1, 2), x = cx(id.x), z = cx(id.y), kd = fr[id.kind] ? id.kind : 'apple', c = FCOL[kd]; if (!eaten || eaten.kind !== kd) showF(kd, x, z, 1.12 * Math.max(0.01, e), 0.66 + Math.sin(t * 2.6) * 0.07);
      S.halo.position.set(x, 0.12, z); S.halo.material.uniforms.c.value.copy(cOf(c[0])).multiplyScalar(0.9 + nt * 0.5); S.halo.scale.setScalar(2.5 * e); pA.add(x, 0.6, z, 2.4 + Math.sin(t * 3) * 0.2, c[0], 0.2 + nt * 0.25, 0); if (R0() < dt * (kd === 'gold' ? 12 : 4)) { const a = rnd(0, TAU); spark({ x: x + Math.cos(a) * 0.5, y: rnd(0.3, 1), z: z + Math.sin(a) * 0.5, vy: 0.7, c: c[1], k: 1, s: rnd(0.2, 0.4), vr: 2, d: 0.7 }); }
      L1.position.set(x, 1.1, z); L1.color.copy(cOf(c[0])); L1.intensity = nt * 1.5; S.halo.visible = true; } else S.halo.visible = false;
    if (eaten) showF(eaten.kind, eaten.x, eaten.z, 1.12 * (1 - 0.35 * clamp(p / 0.42, 0, 1)), 0.55); L2.position.set(hx, 1.6, hz); L2.intensity = nt * 1.1;

    // 지나간 자리에 피는 꽃
    if (S.bloom) { const M = S._m || (S._m = new T.Matrix4()), b = pops.b || []; for (let i = 0; i < 60; i++) { const f = b[i]; if (!f) { M.makeScale(0.0001, 0.0001, 0.0001); } else { f.t += dt; const s = 1.5 * ss(f.t / 0.3) * (1 - ss((f.t - 2.6) / 0.7)); M.makeRotationY(f.r).scale(va().setScalar(Math.max(0.0001, s))); M.setPosition(f.x, 0, f.z); if (f.n !== 1) { f.n = 1; S.bloom.setColorAt(i, cOf(['#FF9BD2', '#FFE24D', '#FFFFFF', '#A8C8FF', '#FFB08A'][f.c])); S.bloom.instanceColor.needsUpdate = true; } if (f.t > 3.4) b[i] = null; } S.bloom.setMatrixAt(i, M); } S.bloom.instanceMatrix.needsUpdate = true; }

    // 공기: 꽃잎 · 반딧불 · 구름 · 등불
    for (let i = 0; i < 26; i++) { const q = i * 7.31, z = ((q * 3.7 + t * (0.5 + (i % 5) * 0.12)) % 27) - 14, x = ((q * 5.1 + t * 0.9 + Math.sin(t * 0.7 + i) * 0.9) % 29) - 14.5, y = 1.3 + Math.sin(t * 0.9 + q) * 0.7 + (i % 4) * 0.45; pN.add(x, y, z, 0.26 + (i % 3) * 0.05, i % 3 ? '#FFC2DC' : '#FFE6F0', (1 - nt * 0.45) * 0.92 * clamp((14 - Math.abs(z)) / 2, 0, 1), 2, t * (0.8 + (i % 3) * 0.5) + q); }
    if (nt > 0.1) for (let i = 0; i < 34; i++) { const q = i * 3.77; pA.add(Math.sin(q * 1.3 + t * 0.16 + Math.sin(t * 0.4 + q)) * 12, 0.7 + Math.sin(t * 0.8 + q) * 0.5, Math.cos(q * 2.1 + t * 0.13) * 12, 0.62, '#E8FF7A', nt * (0.35 + 0.65 * Math.max(0, Math.sin(t * 1.9 + q * 5))), 6); }
    S.lamps.forEach((l, i) => { pA.add(l[0], l[1] + 1.2, l[2] + 0.9, 2.4, '#FFC860', 0.05 + nt * 0.75, 0); pA.add(l[0], l[1] + 1.8, l[2] + 1.4, 8.5, '#FF9A3D', nt * 0.6 * (1 + 0.05 * Math.sin(t * 6 + i)), 0); });
    for (let i = 0; i < 7; i++) { const x = ((i * 9.7 + t * 0.45) % 46) - 23; pN.add(x, -4.5 - (i % 3), i % 2 ? -17 - (i % 4) : 13.6, 8 + (i % 3) * 2, cloudM.uniforms.a.value, 0.42, 5, i); }
    S.far.forEach((m, i) => { m.position.y = m.y0 + Math.sin(t * 0.5 + i * 2) * 0.35; });
    flies.forEach((g, i) => { const q = t * 0.32 + i * 1.9, r = 9.5 + Math.sin(q * 1.7) * 2.4, x = Math.cos(q) * r, z = Math.sin(q * 1.21) * r - 1, y = 1.5 + Math.sin(t * 1.3 + i) * 0.4; g.rotation.y = Math.atan2(x - g.position.x, z - g.position.z); g.position.set(x, y, z); g.visible = nt < 0.8; const f = Math.sin(t * 15 + i) * 0.95; g.w[0].rotation.z = f; g.w[1].rotation.z = -f; });

    // 알갱이
    for (let i = PT.length - 1; i >= 0; i--) { const q = PT[i]; q.t += dt; if (q.t >= q.d) { PT.splice(i, 1); continue; } const e = 1 - q.drag * dt; q.vx *= e; q.vz *= e; q.vy = q.vy * e - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.g && q.y < 0.1) { q.y = 0.1; q.vy *= -0.4; } q.r += q.vr * dt; const u = q.t / q.d; (q.add ? pA : pN).add(q.x, q.y, q.z, (q.s + (q.gs || 0) * ss(u)) * (q.gs ? 1 : 1 - u * 0.35), q.c, 1 - u * u, q.k, q.r); }
    aim(o, dt); const pu = R.getPixelRatio() * H / (2 * Math.tan(cam.fov * Math.PI / 360)); pA.u.uP.value = pN.u.uP.value = pu; pA.end(); pN.end();
    R.shadowMap.autoUpdate = S.lv < 1 || !(S.fc = ((S.fc || 0) + 1) % 2); if (S.shot && S.shot.cam) S.shot.cam(cam); R.render(scene, cam);
    S.txt = []; for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.t += dt; if (q.t > 0.85) { pops.splice(i, 1); continue; } const s = S.project(q.x, 0.9 + ss(q.t / 0.6) * 1.3, q.z); S.txt.push([s[0], s[1], q.t / 0.85, q.gold]); }
    return cv;
  };
  const va2 = t => (S._c || (S._c = new T.Color())).setHSL((1 - (t * 0.12) % 1), 0.9, 0.4);
  S.dbg = () => ({ T, R, scene, cam, fr });
  window.GoSnake3D = S;
})();
