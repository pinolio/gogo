/*
 * gogo?gogo! — 스포츠 3D 무대 도구 (GoSport3D) · 아바타 배구(volley3d.js) · 아바타 테니스(tennis3d.js)가 같이 씀
 *  - 3D 도구(three.js)는 Skillcom Fight 의 vendor 를 같이 씀 · 그림판(렌더러)은 하나만 만들어 두 게임이 돌려 씀
 *  - 카메라는 "화면 좌표 식"으로 정함(cam): 규칙이 쓰는 자리와 화면 자리가 어긋나지 않음 → 판정과 보이는 것이 같음
 *  - 관중(crowd) · 알갱이(spark) · 빛기둥(beam) · 전광판(board) · 느리면 가볍게(slower) · V 키(toggle)
 */
(function (root) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, VEN = 'games/action/scfight/vendor/', V = '?v=520', W = 960, H = 540;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k, ss = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k));
  const S = { state: 'none', lv: 0, tiny: 0, keep: false, W, H };   // keep = 평면(2D)으로 바꾸지 않는 게임(축구) · tiny = 가장 가벼운 단계에서도 느리면 더 작게 그림
  let T, R, cv, loadP = null; const OFF = 'gogogogo.sport3d', LV = 'gogogogo.sport3dlv';
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); });
  try { S.off = localStorage.getItem(OFF) === 'off'; const l = JSON.parse(localStorage.getItem(LV) || 'null'); if (l && Date.now() - l.t < 3 * 864e5) S.lv = l.v; } catch (e) { /* noop */ }
  const saveLv = () => { try { localStorage.setItem(LV, JSON.stringify({ v: S.lv, t: Date.now() })); } catch (e) { /* noop */ } };
  const uT = { value: 0 };

  S.load = function () {
    if (loadP) return loadP; if (S.lv > 2 && S.keep) S.lv = 2; if (S.lv > 2) { S.state = 'slow'; return (loadP = Promise.resolve()); } S.state = 'load';
    return (loadP = (async () => {
      if (!root.THREE) await script(VEN + 'three.min.js'); if (!root.GoAvatar3D) await script('games/sports/avatar3d.js' + V); T = S.T = root.THREE;
      rig(); root.GoAvatar3D.init(T); S.state = 'ok';
    })().catch(e => { loadP = null; fail(e); }));
  };
  const fail = e => { S.state = 'fail'; S.err = String(e && e.stack || e); console.warn('[3D]', S.err); };
  // 그림판(렌더러) 만들기 · 다른 앱에 다녀오면 휴대폰이 그림판을 거두어 갈 수 있음 → 돌려받으면 이어서, 못 받으면 새로 만듦
  function rig() {
    cv = document.createElement('canvas'); const my = cv, gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }) || cv.getContext('webgl', { antialias: true, alpha: false }); if (!gl) throw new Error('no webgl');
    R = S.R = new T.WebGLRenderer({ canvas: cv, context: gl, antialias: true }); R.outputEncoding = T.sRGBEncoding; R.shadowMap.type = T.PCFSoftShadowMap; R.autoClear = false; R.info.autoReset = false;
    S.dirty = 1; my.addEventListener('webglcontextlost', e => { e.preventDefault(); if (my === cv) { S.state = 'lost'; S.lostAt = performance.now(); } }); my.addEventListener('webglcontextrestored', () => { if (my === cv && S.state === 'lost') { S.state = 'ok'; S.dirty = 1; } });
  }
  // 입체 화면을 다시 켬 (축구가 부름): 느려서 꺼졌거나 · 그림판을 빼앗겼거나 · 오류로 멈췄을 때
  S.wake = function () {
    if (S.dead || S.state === 'ok' || S.state === 'load' || (S.state === 'lost' && performance.now() - S.lostAt < 1500)) return; if (S.lv > 2) S.lv = 2;
    if (!R) { loadP = null; S.state = 'none'; return; }
    try { if (S.state === 'lost' || R.getContext().isContextLost()) { const old = R; rig(); old.dispose(); } S.state = 'ok'; S.dirty = 1; } catch (e) { fail(e); }
  };
  S.ready = () => S.state === 'ok' && (!S.off || S.keep);
  S.toggle = function () { if (S.state === 'slow') { S.lv = 0; saveLv(); S.off = false; loadP = null; if (R) { S.state = 'ok'; S.dirty = 1; } else S.load(); } else S.off = !S.off; try { localStorage.setItem(OFF, S.off ? 'off' : 'on'); } catch (e) { /* noop */ } return !S.off; };
  S.slower = function () { if (S.keep && S.lv >= 2) { if (S.tiny < 2) { S.tiny++; S.dirty = 1; } return; } S.lv++; saveLv(); S.dirty = 1; if (S.lv > 2) S.state = 'slow'; };

  /* ---------- 장면 ---------- */
  const lin = c => new T.Color(c).convertSRGBToLinear(); S.lin = lin; const CC = {}; S.col = c => (typeof c === 'string' ? CC[c] || (CC[c] = lin(c)) : c);
  S.tex = (w, h, fn, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; if (o && o.rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); } return t; };
  S.stage = function (o) {   // o = { unit: 사람 한 칸 크기, sun:[...] }
    const G = { sc: new T.Scene(), act: new T.Group(), cam: new T.PerspectiveCamera(), PT: [], unit: o.unit || 1, view: null, win: [0, 0, W, H], shake: 0 }; G.sc.add(G.act); G.cam.matrixAutoUpdate = false;
    G.pA = points(true); G.pN = points(false); G.sc.add(G.pN.m, G.pA.m); return G;
  };
  /* 화면식: 화면 x = px + F·(X - ex)/깊이, y = py - F·(Y - ey)/깊이 · 카메라는 늘 -z 를 봄 · win = 보여 줄 화면 칸(확대) */
  S.setCam = function (G, ex, ey, ez, F, px, py, near, far) {
    let [x0, y0, x1, y1] = G.win; if (G.shake > 0) { const q = G.shake * (S.lv ? 0.6 : 1); x0 += Math.sin(uT.value * 71) * q; x1 += Math.sin(uT.value * 71) * q; y0 += Math.cos(uT.value * 83) * q; y1 += Math.cos(uT.value * 83) * q; }
    const c = G.cam, n = near; c.position.set(ex, ey, ez); c.rotation.set(0, 0, 0); c.updateMatrix(); c.updateMatrixWorld(true); c.projectionMatrix.makePerspective((x0 - px) / F * n, (x1 - px) / F * n, (py - y0) / F * n, (py - y1) / F * n, n, far); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); G.k = { ex, ey, ez, F, px, py, near, far };
  };
  S.map = function (G, X, Y, Z) { const k = G.k, d = Math.max(k.near, k.ez - Z), x = k.px + k.F * (X - k.ex) / d, y = k.py - k.F * (Y - k.ey) / d, w = G.win, z = W / (w[2] - w[0]); return { x: (x - w[0]) * z, y: (y - w[1]) * z, s: k.F / d * z }; };
  // 화면 확대 창: (x, y) 를 가운데로 z 배 (경기장 밖은 안 보이게 당김)
  S.zoom = (G, x, y, z) => { const w = W / z, h = H / z, x0 = clamp(x - w / 2, 0, W - w), y0 = clamp(y - h / 2, 0, H - h); G.win = [x0, y0, x0 + w, y0 + h]; };

  /* ---------- 알갱이 ---------- */
  const NP = 900;
  function points(add) {
    const g = new T.BufferGeometry(), P = new Float32Array(NP * 3), C = new Float32Array(NP * 4), D = new Float32Array(NP * 3); [['position', P, 3], ['c', C, 4], ['d', D, 3]].forEach(([n, a, k]) => g.setAttribute(n, new T.BufferAttribute(a, k).setUsage(T.DynamicDrawUsage)));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { uP: { value: 1 }, uA: { value: add ? 1 : 1.9 } }, vertexShader: 'attribute vec4 c; attribute vec3 d; uniform float uP; varying vec4 vC; varying vec2 vD; void main(){ vC = c; vD = d.yz; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(700., d.x * uP / -p.z); }',
      fragmentShader: `uniform float uA; varying vec4 vC; varying vec2 vD; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float cs = cos(vD.y), sn = sin(vD.y); q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y); float r = length(q), a; vec3 col = vC.rgb;
        if (vD.x < .5) { a = pow(max(0., 1. - r), 1.7) * uA; a = min(1., a); col = mix(col, vec3(1., .97, .8), pow(max(0., 1. - r * 1.7), 2.) * .8); }
        else if (vD.x < 1.5) { float s = max(0., 1. - abs(q.x) * abs(q.y) * 34. - r * .9); a = s; col = mix(col, vec3(1.), max(0., 1. - r * 2.5)); }
        else if (vD.x < 2.5) { a = smoothstep(.62, .84, r) * smoothstep(1., .9, r); }
        else if (vD.x < 3.5) { a = smoothstep(1., .1, r) * .55; }
        else if (vD.x < 4.5) { a = step(abs(q.x), .62) * step(abs(q.y), .36); }
        else { a = smoothstep(1., .86, r); col = mix(col, vec3(1.), .5 * smoothstep(.5, 1., r)); a *= .25 + .75 * smoothstep(.55, 1., r); }
        if (a * vC.a < .004) discard; gl_FragColor = vec4(col, a * vC.a);
        #include <encodings_fragment>
      }` });
    const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = add ? 9 : 8; let n = 0; const Q = { m: o, u: m.uniforms, add(x, y, z, s, c, a, k, r) { if (n >= NP) return; c = S.col(c); const i = n++; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; C[i * 4] = c.r; C[i * 4 + 1] = c.g; C[i * 4 + 2] = c.b; C[i * 4 + 3] = a; D[i * 3] = s; D[i * 3 + 1] = k || 0; D[i * 3 + 2] = r || 0; }, end() { g.setDrawRange(0, n); ['position', 'c', 'd'].forEach(k => { g.attributes[k].needsUpdate = true; }); n = 0; } }; return Q;
  }
  S.spark = (G, o) => { if (G.PT.length > 620) G.PT.shift(); G.PT.push(Object.assign({ t: 0, d: 0.6, vx: 0, vy: 0, vz: 0, g: 0, s: 1, gs: 0, k: 0, r: 0, vr: 0, a: 1, drag: 0, add: 1, floor: 0 }, o)); };
  const rnd = (a, b) => a + Math.random() * (b - a); S.rnd = rnd;
  // 터지는 불꽃 · 색종이
  S.burst = (G, x, y, z, c, n, u, o) => { o = o || {}; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), b = rnd(-1, 1), r = Math.sqrt(1 - b * b), v = rnd(0.4, 1) * u; S.spark(G, Object.assign({ x, y, z, vx: Math.cos(a) * r * v, vy: b * v + (o.up || 0) * u, vz: Math.sin(a) * r * v, c: i % 4 ? c : '#FFFFFF', s: u * rnd(0.05, 0.12) * (o.size || 1), k: i % 3 ? 0 : 1, d: rnd(0.3, 0.7) * (o.life || 1), drag: 2.4, g: u * (o.g == null ? 1.4 : o.g), vr: rnd(-5, 5) }, o.more)); } };
  S.confetti = (G, x, y, z, w, n, u) => { const F = ['#FF5A7A', '#FFD23F', '#4FC8FF', '#7DFF9E', '#B98BFF', '#FF9A3D']; for (let i = 0; i < n; i++) S.spark(G, { x: x + rnd(-w, w), y: y + rnd(0, u * 1.4), z: z + rnd(-w * 0.35, w * 0.35), vy: -rnd(0.35, 0.8) * u, vx: rnd(-0.3, 0.3) * u, c: F[i % 6], k: 4, s: u * rnd(0.07, 0.12), r: rnd(0, 6), vr: rnd(-7, 7), d: rnd(2, 3.4), add: 0 }); };
  function tickPoints(G, dt) { for (let i = G.PT.length - 1; i >= 0; i--) { const q = G.PT[i]; q.t += dt; if (q.t >= q.d) { G.PT.splice(i, 1); continue; } if (q.t < 0) continue; const e = Math.max(0, 1 - q.drag * dt); q.vx *= e; q.vz *= e; q.vy = q.vy * e - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.floor && q.y < q.floor) { q.y = q.floor; q.vy *= -0.35; } q.r += q.vr * dt; const u = q.t / q.d; (q.add ? G.pA : G.pN).add(q.x, q.y, q.z, (q.s + q.gs * ss(u)) * (q.gs ? 1 : 1 - u * 0.4), q.c, q.a * (1 - u * u), q.k, q.r); } }

  /* ---------- 관중: 한 사람 = 몸·머리·머리카락·팔 (한 번에 그림) ---------- */
  function fanGeo() {
    const A = root.GoAvatar3D, k = new A.Kit(); const b = (g, c, ...a) => k.at(g, c, ...a);   // 색 = 자리표: 빨강 옷 · 초록 살 · 파랑 머리카락
    b(new T.CylinderGeometry(0.16, 0.24, 0.62, 7, 1), '#FF0000', 0, 0.31, 0); b(new T.SphereGeometry(0.2, 8, 5), '#FF0000', 0, 0.6, 0, { sy: 0.7 }); b(new T.SphereGeometry(0.235, 9, 7), '#00FF00', 0, 0.9, 0.02); b(new T.SphereGeometry(0.265, 9, 6, 0, TAU, 0, PI * 0.56), '#0000FF', 0, 0.93, -0.03, { rx: -0.3 }); [-1, 1].forEach(s => { b(new T.CylinderGeometry(0.05, 0.065, 0.42, 5), '#FF0000', s * 0.29, 0.72, 0.05, { rz: -s * 0.5 }); b(new T.SphereGeometry(0.075, 5, 4), '#00FF00', s * 0.4, 0.94, 0.05); });
    [-1, 1].forEach(s => b(new T.SphereGeometry(0.034, 5, 4), '#000000', s * 0.085, 0.9, 0.235, { sy: 1.5 })); const g = k.geo(); g.attributes.color.name = 'c'; g.setAttribute('part', g.attributes.color); g.deleteAttribute('color'); return g;
  }
  // v520 가벼운 관중: 멀리서 작게 보이는 만큼 세모 수를 약 1/3 로 (눈·손은 뺌)
  function fanLow(eye) {   // eye = 관중이 가까이 보이는 배구·테니스: 얼굴을 둥글게, 눈도 그림
    const k = new root.GoAvatar3D.Kit(), b = (g, c, ...a) => k.at(g, c, ...a); b(new T.CylinderGeometry(0.17, 0.24, 0.74, 5, 1, true), '#FF0000', 0, 0.37, 0); b(new T.SphereGeometry(0.235, eye ? 8 : 6, eye ? 6 : 4), '#00FF00', 0, 0.9, 0.02); b(new T.SphereGeometry(0.265, eye ? 8 : 6, eye ? 4 : 3, 0, TAU, 0, PI * 0.56), '#0000FF', 0, 0.93, -0.03, { rx: -0.3 }); [-1, 1].forEach(s => b(new T.CylinderGeometry(0.05, 0.07, 0.5, 3, 1, true), '#FF0000', s * 0.3, 0.74, 0.05, { rz: -s * 0.5 }));
    if (eye) [-1, 1].forEach(s => { b(new T.SphereGeometry(0.036, 4, 2), '#000000', s * 0.085, 0.9, 0.235, { sy: 1.5 }); b(new T.SphereGeometry(0.075, 4, 3), '#00FF00', s * 0.41, 0.96, 0.05); });
    const g = k.geo(); g.setAttribute('part', g.attributes.color); g.deleteAttribute('color'); return g;
  }
  let fanG = null; const SH = ['#FF5A6A', '#FFC83D', '#4FA8FF', '#5FD68A', '#B07BFF', '#FF8F4A', '#FFFFFF', '#37D0D8', '#FF8AC0', '#3E4C9A'], HR = ['#2A2230', '#4A3226', '#6A4630', '#1E2438', '#8A5A34', '#C89A4A'], SKN = ['#F6D6B4', '#F2C9A0', '#FBE0C8'];
  // list: [x, y, z, 돌림, 크기]
  S.crowd = function (G, list, o) {
    o = o || {}; fanG = fanG || fanGeo(); const g = o.low ? fanLow(o.low === 2) : fanG.clone(), n = list.length, a = (k) => new T.InstancedBufferAttribute(new Float32Array(n * k), k), c1 = a(3), c2 = a(3), c3 = a(3), ph = a(1), u = { uCheer: { value: 0.25 }, uT }; const rn = root.GoAvatar3D.seeded(o.seed || 5), m = new T.MeshLambertMaterial({ color: lin(o.tint || '#FFFFFF') });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'attribute vec3 part, c1, c2, c3; attribute float ph; uniform float uT, uCheer; varying vec3 vK;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vK = c1 * part.r + c2 * part.g + c3 * part.b; float w = uT * (5.2 + ph * 1.4) + ph * 40.; float up = max(0., sin(w)); transformed.y += up * uCheer * .34; transformed.x += sin(w * .5) * .05 * (.4 + uCheer) * position.y; if (abs(position.x) > .24 && position.y > .5) transformed.y += (.06 + .34 * uCheer) * (.4 + up);`);
      s.fragmentShader = 'varying vec3 vK;\n' + s.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vK, opacity );'); }; m.customProgramCacheKey = () => 'fan';
    const M = new T.InstancedMesh(g, m, n), t = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), p = new T.Vector3(), z = new T.Vector3(); const idx = list.map((l, i) => [l, rn()]).sort((x, y) => x[1] - y[1]).map(x => x[0]);   // 가볍게 할 때 골고루 줄도록 섞음
    idx.forEach((l, i) => { t.compose(p.set(l[0], l[1], l[2]), q.setFromAxisAngle(up, l[3]), z.setScalar(l[4])); M.setMatrixAt(i, t); const s = lin(o.shirts ? o.shirts[Math.floor(rn() * o.shirts.length)] : SH[Math.floor(rn() * SH.length)]), k = lin(SKN[Math.floor(rn() * 3)]), h = lin(HR[Math.floor(rn() * 6)]); c1.setXYZ(i, s.r, s.g, s.b); c2.setXYZ(i, k.r, k.g, k.b); c3.setXYZ(i, h.r, h.g, h.b); ph.setX(i, rn()); });
    g.setAttribute('c1', c1); g.setAttribute('c2', c2); g.setAttribute('c3', c3); g.setAttribute('ph', ph); M.frustumCulled = false; G.sc.add(M); M.n0 = n; M.u = u; M.idx = idx; (G.fans = G.fans || []).push(M); return M;
  };
  // 응원봉: 관중 손 위에서 흔들림
  S.sticks = function (G, idx, every) {
    const L = idx.filter((l, i) => i % every === 0), g = new T.CapsuleGeometry(0.045, 0.34, 2, 5); g.translate(0, 0.2, 0); const n = L.length, ph = new T.InstancedBufferAttribute(new Float32Array(n), 1), u = { uT, uCheer: { value: 0.3 } }, m = new T.MeshBasicMaterial({ color: '#FFFFFF' }); m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'attribute float ph; uniform float uT, uCheer;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float an = sin(uT * 4.2 + instanceMatrix[3].x * .004 + ph * .9) * (.45 + uCheer * .4); transformed.xy = mat2(cos(an), sin(an), -sin(an), cos(an)) * transformed.xy; transformed.y += .3 * uCheer * max(0., sin(uT * 5.2 + ph * 40.));'); }; m.customProgramCacheKey = () => 'stick';
    const M = new T.InstancedMesh(g, m, n), t = new T.Matrix4(), C = ['#FF5AB0', '#5AF0FF', '#FFE45A', '#8AFF7A', '#B08AFF', '#FF8A4A']; L.forEach((l, i) => { t.makeScale(l[4], l[4], l[4]); const s = i % 2 ? 1 : -1, c = Math.cos(l[3]), k = Math.sin(l[3]); t.setPosition(l[0] + (s * 0.42 * c + 0.1 * k) * l[4], l[1] + 0.98 * l[4], l[2] + (-s * 0.42 * k + 0.1 * c) * l[4]); M.setMatrixAt(i, t); M.setColorAt(i, lin(C[(i * 7) % 6]).multiplyScalar(1.5)); ph.setX(i, (i * 0.37) % 1); }); g.setAttribute('ph', ph); M.frustumCulled = false; M.n0 = n; M.u = u; G.sc.add(M); G.fans.push(M); return M;
  };
  // 빛기둥 (위 → 아래로 퍼짐)
  S.beam = function (G, x, y, z, tx, ty, tz, r0, r1, c, a) {
    const p = new T.Vector3(x, y, z), q = new T.Vector3(tx, ty, tz), d = q.clone().sub(p), L = d.length(), g = new T.CylinderGeometry(r0, r1, L, 24, 1, true); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: lin(c) }, a: { value: a } }, vertexShader: 'varying vec3 vN, vP; varying float vY; void main(){ vY = uv.y; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; uniform float a; varying vec3 vN, vP; varying float vY; void main(){ float f = abs(dot(normalize(vN), normalize(vP))); gl_FragColor = vec4(c, a * pow(f, 2.2) * pow(vY, 1.6)); }' });
    const o = new T.Mesh(g, m); o.position.copy(p).add(q).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize()); o.renderOrder = 7; G.sc.add(o); return o;
  };
  // 전광판: 다시 그릴 수 있는 그림판
  S.board = function (w, h, cw, ch, k) { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, color: new T.Color(k || 1, k || 1, k || 1) })); let last = ''; return { m, t, paint(key, fn) { if (key === last) return; last = key; fn(x, cw, ch); t.needsUpdate = true; } }; };
  // 공 뒤의 빛 꼬리 (카메라를 보는 띠)
  S.ribbon = function (G, n, plain) {
    const g = new T.BufferGeometry(), P = new Float32Array(n * 6), A = new Float32Array(n * 2), I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('a', new T.BufferAttribute(A, 1).setUsage(T.DynamicDrawUsage)); g.setIndex(I);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: plain ? T.NormalBlending : T.AdditiveBlending, uniforms: { c: { value: lin('#FFB040') }, k: { value: 1 } }, vertexShader: 'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float k; varying float vA; void main(){ gl_FragColor = vec4(mix(c, vec3(1.), vA * vA * .5), vA * vA * .75 * k); }' }), o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; G.sc.add(o); const L = [];
    return { o, u: m.uniforms, clear() { L.length = 0; }, push(x, y, z, r, k, c) { if (c) m.uniforms.c.value.copy(S.col(c)); m.uniforms.k.value = k; L.unshift([x, y, z]); if (L.length > n) L.pop(); for (let i = 0; i < n; i++) { const p = L[Math.min(i, L.length - 1)], q = L[Math.min(i + 1, L.length - 1)], b = L[Math.max(0, Math.min(i, L.length - 1) - 1)], dx = b[0] - q[0], dy = b[1] - q[1], l = Math.hypot(dx, dy) || 1, w = r * (1 - i / n), nx = -dy / l * w, ny = dx / l * w; P.set([p[0] + nx, p[1] + ny, p[2], p[0] - nx, p[1] - ny, p[2]], i * 6); A[i * 2] = A[i * 2 + 1] = i < L.length ? 1 - i / n : 0; } g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; } };
  };
  S.sun = function (G, c, k, pos, box, near, far) { const s = new T.DirectionalLight(c, k); s.position.set(...pos); s.castShadow = true; Object.assign(s.shadow.camera, { left: box[0], right: box[1], bottom: box[2], top: box[3], near, far }); s.shadow.bias = -0.0008; s.shadow.normalBias = G.unit * 1.2; s.shadow.radius = 3; G.sc.add(s, s.target); G.sun = s; return s; };

  /* ---------- 한 장 ---------- */
  S.begin = function (G, dt, scale) {
    uT.value += dt; G.t = uT.value; const pr = S.keep && S.tiny ? [1, 0.75, 0.55][S.tiny] : Math.min([2.2, 1.5, 1][S.lv] || 1, Math.max(1, scale || 1)), key = Math.round(pr * 100) + (S.dirty ? 'd' : ''); if (S.sz !== key || S.dirty || S.cur !== G) { S.sz = Math.round(pr * 100) + ''; R.setPixelRatio(pr); R.setSize(W, H, false); S.cur = G; S.dirty = 0; const sh = S.lv < (G.flat ? 1 : 2), re = S.shOn !== sh || S.sg !== G; S.shOn = sh; S.sg = G; R.shadowMap.enabled = sh; if (G.sun) { G.sun.castShadow = sh; const z = S.lv ? 1024 : 2048; if (G.sun.shadow.mapSize.x !== z) { G.sun.shadow.mapSize.set(z, z); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } } } (G.fans || []).forEach(f => { f.count = Math.round(f.n0 * [1, 0.62, 0.34][S.lv] * (S.keep && S.tiny ? 0.5 : 1)); }); if (re) G.sc.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } G.pr = pr; G.shake = Math.max(0, G.shake - dt * 22); G.cheer = lp(G.cheer || 0.25, G.cheerTo == null ? 0.25 : G.cheerTo, 1 - Math.exp(-dt * 3)); (G.fans || []).forEach(f => { f.u.uCheer.value = G.cheer; }); return uT.value;
  };
  S.end = function (G, dt) {
    tickPoints(G, dt); const z = W / (G.win[2] - G.win[0]); G.pA.u.uP.value = G.pN.u.uP.value = G.k.F * z * G.pr; G.pA.end(); G.pN.end(); root.GoAvatar3D.uPx.value = 0.8 / (G.k.F * z * G.pr); R.info.reset(); R.clear();
    if (G.floor && S.lv === 0 && !G.noMir) {   // 반들반들한 바닥에 비친 모습: 사람·공만 뒤집어 먼저 그림
      const sh = R.shadowMap.enabled, hid = G.sc.children.filter(o => o.visible && o !== G.act && !o.isLight); hid.forEach(o => { o.visible = false; }); const noR = []; G.act.traverse(o => { if (o.noMir && o.visible) { o.visible = false; noR.push(o); } }); R.shadowMap.enabled = false; R.shadowMap.autoUpdate = false; G.act.scale.y = -1; G.act.updateMatrixWorld(true); R.render(G.sc, G.cam); G.act.scale.y = 1; G.act.updateMatrix(); G.act.matrixWorld.copy(G.act.matrix); R.shadowMap.autoUpdate = true; R.shadowMap.enabled = sh; hid.forEach(o => { o.visible = true; }); noR.forEach(o => { o.visible = true; }); R.clearDepth(); }
    if (G.floor) G.floor.material.opacity = S.lv === 0 && !G.noMir ? G.floorA : 1;
    R.render(G.sc, G.cam); return cv;
  };
  S.uT = uT; root.GoSport3D = S;
})(window);
