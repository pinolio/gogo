/*
 * gogo?gogo! — 3D 아바타 (GoAvatar3D) · 아바타 배구 · 아바타 테니스가 같이 씀
 *  - 사이트 아바타(avatar/pup 부품 그림)를 그대로 입체로: 옷은 앞·옆·뒤 그림의 실루엣으로 몸을 깎고 그 그림을 둘러 입힘
 *    → 상점에 옷이 새로 생겨도(같은 방식의 부품 그림이면) 여기는 고칠 것이 없음
 *  - 머리카락은 모양마다 가닥을 코드로 심음(HAIR 표) · 얼굴은 캔버스에 그려서 눈 깜빡임·표정이 바뀜(FACE) · 모자·안경·가방(ACC)
 *  - 뼈대 치수(B)와 자세 값(lean·twist·arms·legs…)은 pup.js·figure.js 와 같은 뜻. 단위 = 아바타 칸(키 약 98), 앞 = +z, 아바타의 오른손 = 0번(-x)
 */
(function (root) {
  'use strict';
  const PI = Math.PI, D = PI / 180, TAU = PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lp = (a, b, k) => a + (b - a) * k, ss = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k));
  const B = { hipH: 29, hipS: 5.7, thigh: 12, shin: 11.3, ankle: 5.7, shoH: 56.6, shoS: 10.6, upper: 11, fore: 10.6, chin: 62.2 };
  const BASE = () => root.GO_PUP_BASE || (root.GOGO_BASE || '') + 'avatar/pup/', VER = () => '?v=' + (root.GO_PUP_V || 1);
  let T = null, ramp = null, MAN = null, manP = null;
  const uPx = { value: 0 }, uRim = { value: null }, uRimK = { value: 0.35 };
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const mixC = (a, b, k) => lin(a).lerp(lin(b), k);
  const seeded = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---------- 재질: 만화 명암 + 가장자리 빛 · 바깥 선 ---------- */
  function init(three) {
    if (T) return; T = three; uRim.value = lin('#BFD8FF');
    const N = 32, d = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const k = i / (N - 1), v = 0.56 + 0.24 * ss((k - 0.36) / 0.14) + 0.2 * ss((k - 0.62) / 0.12); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(v * 255); d[i * 4 + 3] = 255; }
    ramp = new T.DataTexture(d, N, 1); ramp.minFilter = ramp.magFilter = T.LinearFilter; ramp.needsUpdate = true;
  }
  function toon(o) {
    const m = new T.MeshToonMaterial(Object.assign({ gradientMap: ramp }, o));
    m.onBeforeCompile = s => { s.uniforms.uRim = uRim; s.uniforms.uRimK = uRimK; s.fragmentShader = 'uniform vec3 uRim; uniform float uRimK;\n' + s.fragmentShader.replace('#include <output_fragment>', 'float rm = 1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.); outgoingLight += uRim * uRimK * smoothstep(.62, .95, rm) * (.35 + .65 * clamp(normal.y * .6 + .5, 0., 1.)) * (diffuseColor.rgb + .12);\n#include <output_fragment>'); };
    m.customProgramCacheKey = () => 'gotoon'; return m;
  }
  let inkM = null;
  function ink() {   // 뒤집은 껍질을 조금 부풀려 만드는 바깥 선 (멀어도 한 점쯤은 보이게)
    return inkM || (inkM = new T.ShaderMaterial({ side: T.BackSide, uniforms: { uPx, c: { value: lin('#2A2036') }, w: { value: 0.42 } },
      vertexShader: 'uniform float uPx, w; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); float s = length(modelMatrix[1].xyz); vec3 n = normalize(normalMatrix * normal); float d = -p.z; p.xyz += n * max(w * s, uPx * d); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.); \n#include <encodings_fragment>\n }' }));
  }
  function mesh(g, m, o) { o = o || {}; const a = new T.Mesh(g, m); a.castShadow = o.sh !== 0; a.receiveShadow = true; a.frustumCulled = false; if (o.ink !== 0) { const i = new T.Mesh(g, ink()); i.frustumCulled = false; a.add(i); a.ink = i; } return a; }

  /* ---------- 모양 묶기 ---------- */
  function Kit() { this.p = []; this.n = []; this.c = []; this.i = []; }
  Kit.prototype = {
    put(g, col, m, col2) { const P = g.attributes.position, Q = g.attributes.normal, b = this.p.length / 3, v = new T.Vector3(), nm = new T.Matrix3(), a = lin(col), z = col2 ? lin(col2) : a; m = m || new T.Matrix4(); nm.getNormalMatrix(m); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = g.boundingBox.max.y - y0 || 1, fl = m.determinant() < 0;
      for (let i = 0; i < P.count; i++) { const k = (P.getY(i) - y0) / yh; v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(lp(a.r, z.r, k), lp(a.g, z.g, k), lp(a.b, z.b, k)); }
      const I = g.index ? Array.from(g.index.array) : [...Array(P.count).keys()]; for (let i = 0; i < I.length; i += 3) this.i.push(b + I[i], b + I[i + (fl ? 2 : 1)], b + I[i + (fl ? 1 : 2)]); return this; },
    at(g, col, x, y, z, o, col2) { o = o || {}; const e = new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, o.or || 'YXZ'); return this.put(g, col, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(e), new T.Vector3(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1)), col2); },
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
  };
  const ball = (r, a, b) => new T.SphereGeometry(r, a || 16, b || 12), cyl = (a, b, h, n, open) => new T.CylinderGeometry(a, b, h, n || 16, 1, !!open), tor = (r, t, a, b, arc) => new T.TorusGeometry(r, t, b || 8, a || 24, arc || TAU);

  /* ---------- 부품 그림 받기 ---------- */
  const IM = {};
  const man = () => manP || (manP = root.GO_PUP_PARTS ? Promise.resolve(MAN = root.GO_PUP_PARTS) : fetch(BASE() + 'parts.json' + VER()).then(r => r.json()).then(d => (MAN = d)).catch(e => { manP = null; throw e; }));   // 못 받으면 다음에 다시 받음
  function part(n) {   // → { d 점 자료, w, h, m 자리표 }
    return IM[n] || (IM[n] = new Promise((ok, no) => { const im = new Image(); let re = 0, tm = 0; const go = () => { clearTimeout(tm); tm = setTimeout(fail, 9000); im.src = BASE() + n + '.webp' + (re ? '?r=' + re : VER()); }, fail = () => { if (re++ < 2) return go(); clearTimeout(tm); im.onload = im.onerror = null; delete IM[n]; no(new Error(n)); };   /* v517 답이 없는 그림은 9초 뒤 다시 받음 (모두 3번) */ im.onload = () => { clearTimeout(tm); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); ok({ d: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, m: MAN[n], n, cv: c }); }; im.onerror = fail; go(); }));
  }

  /* ---------- 앞·옆·뒤 그림 → 둥근 몸 ----------
   * view = { q: 부품, k: 칸 이름, cx: 가운데 x(그림판), kx: 1칸 = 몇 점, y: v(0 위 → 1 아래) → 그림판 y } */
  function rowOf(V, v) {   // 그 줄의 실루엣 [왼쪽, 오른쪽] (그림판 x) · 없으면 가까운 줄
    const c = V.q.m.c[V.k], Y = V.y(v); let r0 = clamp(Math.round((Y - c[5]) / 2), 0, c[3] - 1);
    for (let t = 0; t < 40; t++) for (const r of [r0 + t, r0 - t]) { if (r < 0 || r >= c[3]) continue; const o = (c[1] + r) * V.q.w + c[0]; let a = -1, b = -1; for (let i = 0; i < c[2]; i++) if (V.q.d[(o + i) * 4 + 3] > 140) { if (a < 0) a = i; b = i; } if (b - a > 6) return [a, b, r]; }
    return null;
  }
  function px(V, row, x, out) {   // 그림판 x 의 색 (실루엣 안쪽으로 당겨서 바깥 선은 피함)
    const c = V.q.m.c[V.k], e = Math.min(V.edge || 4, (row[1] - row[0]) * 0.2), i = clamp((x - c[4]) / 2, row[0] + e, row[1] - e), i0 = Math.floor(i), f = i - i0, o = ((c[1] + row[2]) * V.q.w + c[0] + i0) * 4, d = V.q.d, p = o + (i0 < row[1] ? 4 : 0);
    out[0] = d[o] * (1 - f) + d[p] * f; out[1] = d[o + 1] * (1 - f) + d[p + 1] * f; out[2] = d[o + 2] * (1 - f) + d[p + 2] * f;
  }
  const smooth = (a, n) => { for (let t = 0; t < n; t++) { const b = a.slice(); for (let i = 1; i < a.length - 1; i++) a[i] = (b[i - 1] + b[i] * 2 + b[i + 1]) / 4; } return a; };
  // F 앞 · S 옆(오른쪽 = 앞) · K 뒤. 돌려주는 값: 줄마다 반지름과 둘러 입힐 그림
  function wrap(F, S, K, rows, W, H, sm) {
    const w = [], x0 = [], zf = [], zb = []; for (let i = 0; i < rows; i++) { const v = i / (rows - 1), a = rowOf(F, v), s = S ? rowOf(S, v) : null, L = (F.q.m.c[F.k][4] + a[0] * 2 - F.cx) / F.kx, R = (F.q.m.c[F.k][4] + a[1] * 2 - F.cx) / F.kx; w.push((R - L) / 2 - 0.3); x0.push((L + R) / 2); if (s) { zb.push((S.q.m.c[S.k][4] + s[0] * 2 - S.cx) / S.kx + 0.3); zf.push((S.q.m.c[S.k][4] + s[1] * 2 - S.cx) / S.kx - 0.3); } else { zf.push(w[i]); zb.push(-w[i]); } }
    [w, x0, zf, zb].forEach(a => smooth(a, sm == null ? 2 : sm));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), I = g.createImageData(W, H), d = I.data, a = [0, 0, 0], b = [0, 0, 0];
    for (let j = 0; j < H; j++) { const v = (j + 0.5) / H, rf = rowOf(F, v), rs = S && rowOf(S, v), rk = K && rowOf(K, v), hf = i => (r => r[0] + r[1])(i), cF = F.q.m.c[F.k];
      const mid = (V, r) => V.q.m.c[V.k][4] + hf(r), hw = r => r[1] - r[0];
      for (let i = 0; i < W; i++) { const th = (i + 0.5) / W * TAU - PI, sn = Math.sin(th), cs = Math.cos(th), as = Math.abs(sn), o = (j * W + i) * 4;   // th 0 = 앞, + = +x
        const V = cs >= 0 || !K ? F : K, r = V === F ? rf : rk, sg = V === F ? 1 : -1; px(V, r, mid(V, r) + sg * sn * hw(r) * (S ? 1 : (cs < 0 ? 1 : 1)), a);
        const ks = S ? ss((as - 0.8) / 0.1) : 0; if (ks > 0) { px(S, rs, mid(S, rs) + cs * hw(rs), b); for (let q = 0; q < 3; q++) a[q] = lp(a[q], b[q], ks); }
        d[o] = a[0]; d[o + 1] = a[1]; d[o + 2] = a[2]; d[o + 3] = 255; } }
    g.putImageData(I, 0, 0); return { w, x0, zf, zb, rows, cv: c };
  }
  function tex(cv) { const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = T.RepeatWrapping; return t; }
  const avg = (V, y0, y1, u0, u1) => { const c = V.q.m.c[V.k], s = [0, 0, 0]; let n = 0; const o = [0, 0, 0]; for (let y = y0; y <= y1; y += 4) { const r = clamp(Math.round((y - c[5]) / 2), 0, c[3] - 1), q = (c[1] + r) * V.q.w + c[0]; let a = -1, b = -1; for (let i = 0; i < c[2]; i++) if (V.q.d[(q + i) * 4 + 3] > 200) { if (a < 0) a = i; b = i; } if (b - a < 8) continue; for (let u = u0 || 0.3; u <= (u1 || 0.7); u += 0.1) { px(V, [a, b, r], c[4] + (a + (b - a) * u) * 2, o); s[0] += o[0]; s[1] += o[1]; s[2] += o[2]; n++; } } return n ? '#' + s.map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('') : '#F2C9A0'; };
  // 줄마다의 반지름 → 통 모양 (th 0 = 앞)
  function drum(R, yOf, seg, o) {
    o = o || {}; const P = [], U = [], I = [], n = R.rows; for (let j = 0; j < n; j++) { const v = j / (n - 1), y = yOf(v), zc = (R.zf[j] + R.zb[j]) / 2, zr = (R.zf[j] - R.zb[j]) / 2, g = o.grow || 0; for (let i = 0; i <= seg; i++) { const th = i / seg * TAU - PI, s = Math.sin(th), c = Math.cos(th); P.push(R.x0[j] * 0 + (R.w[j] + g) * Math.sign(s) * Math.pow(Math.abs(s), o.sq || 0.86), y, zc + (zr + g) * Math.sign(c) * Math.pow(Math.abs(c), o.sq || 0.86)); U.push(i / seg, 1 - (v * 0.99 + 0.005)); } }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    if (o.cap !== 0) { const cap = (j, up) => { const b = P.length / 3, a = j * (seg + 1), zc = (R.zf[j] + R.zb[j]) / 2; P.push(0, yOf(j / (n - 1)) + (up ? 0.2 : -0.2), zc); U.push(0.5, up ? 0.995 : 0.005); for (let i = 0; i < seg; i++) up ? I.push(b, a + i, a + i + 1) : I.push(b, a + i + 1, a + i); }; cap(0, true); cap(n - 1, false); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    // 이음매(뒤쪽)의 법선을 맞춤
    const Q = g.attributes.normal; for (let j = 0; j < n; j++) { const a = j * (seg + 1), b = a + seg, x = Q.getX(a) + Q.getX(b), y = Q.getY(a) + Q.getY(b), z = Q.getZ(a) + Q.getZ(b), l = Math.hypot(x, y, z) || 1; Q.setXYZ(a, x / l, y / l, z / l); Q.setXYZ(b, x / l, y / l, z / l); } g.grid = [n, seg]; return g;
  }

  /* ---------- 팔다리: 뼈 두 개를 따라 휘는 관 (매 장면 자리만 고침) ---------- */
  const LR = 15, LS = 12;
  function limbMesh(R, map) {   // R = wrap 결과 (줄 = 관의 고리)
    const n = LR, g = new T.BufferGeometry(), P = new Float32Array((n * (LS + 1) + 2) * 3), U = [], I = []; for (let j = 0; j < n; j++) for (let i = 0; i <= LS; i++) U.push(i / LS, 1 - (j / (n - 1) * 0.985 + 0.008)); U.push(0.5, 0.99, 0.5, 0.01);
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < LS; i++) { const a = j * (LS + 1) + i, b = a + LS + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const c = n * (LS + 1); for (let i = 0; i < LS; i++) { I.push(c, i, i + 1); const a = (n - 1) * (LS + 1); I.push(c + 1, a + i + 1, a + i); }
    g.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(P.length), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = mesh(g, toon({ map })); m.R = R; return m;
  }
  const pathP = []; for (let i = 0; i < LR; i++) pathP.push([0, 0, 0]);
  // A 어깨 · J 팔꿈치 · E 손목 · 마디 값 kn = 그림에서 A·J·E 가 있는 자리(0~1) · mir = 좌우 뒤집기
  function bendLimb(m, A, J, E, kn, mir) {
    const R = m.R, P = m.geometry.attributes.position.array, Q = m.geometry.attributes.normal.array, [ka, kj, ke] = kn, la = Math.hypot(J[0] - A[0], J[1] - A[1], J[2] - A[2]) || 1, lb = Math.hypot(E[0] - J[0], E[1] - J[1], E[2] - J[2]) || 1, cc = 0.42;
    for (let i = 0; i < LR; i++) { const v = i / (LR - 1), q = pathP[i]; for (let d = 0; d < 3; d++) {
      const s1 = (v - ka) / (kj - ka), s2 = (v - kj) / (ke - kj); let r; if (s1 < 1 - cc) r = A[d] + (J[d] - A[d]) * s1; else if (s2 > cc) r = J[d] + (E[d] - J[d]) * s2; else { const t = s1 < 1 ? (s1 - 1 + cc) / cc * 0.5 : 0.5 + s2 / cc * 0.5, u = 1 - t, a = lp(J[d], A[d], cc), b = lp(J[d], E[d], cc); r = u * u * a + 2 * u * t * J[d] + t * t * b; } q[d] = r; } }
    let n = 0; for (let j = 0; j < LR; j++) { const a = pathP[Math.max(0, j - 1)], b = pathP[Math.min(LR - 1, j + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const h = Math.hypot(ty, tz); let ca = 1, sa = 0; if (h > 0.05) { ca = -ty / h; sa = tz / h; m.ca = ca; m.sa = sa; } else if (m.ca != null) { ca = m.ca; sa = m.sa; }   // 옆 방향 X · 앞 방향 F
      const Xx = h, Xy = ca * tx, Xz = -sa * tx, Fx = 0, Fy = sa, Fz = ca, w = R.w[j], zc = (R.zf[j] + R.zb[j]) / 2, zr = (R.zf[j] - R.zb[j]) / 2, c = pathP[j], j0 = Math.max(0, j - 1), j1 = Math.min(LR - 1, j + 1), sl = -(R.w[j1] - R.w[j0]) / (Math.hypot(pathP[j1][0] - pathP[j0][0], pathP[j1][1] - pathP[j0][1], pathP[j1][2] - pathP[j0][2]) || 1);
      for (let i = 0; i <= LS; i++) { const th = i / LS * TAU - PI, s = Math.sin(th) , k = Math.cos(th), x = w * s, z = zc + zr * k; P[n] = c[0] + Xx * x + Fx * z; P[n + 1] = c[1] + Xy * x + Fy * z; P[n + 2] = c[2] + Xz * x + Fz * z; const nx = s / w, nz = k / zr, nl = Math.hypot(nx, nz) || 1, ax = nx / nl, az = nz / nl; let X = Xx * ax + Fx * az + tx * sl, Y = Xy * ax + Fy * az + ty * sl, Z = Xz * ax + Fz * az + tz * sl; const z1 = Math.hypot(X, Y, Z) || 1; Q[n] = X / z1; Q[n + 1] = Y / z1; Q[n + 2] = Z / z1; n += 3; }
      if (j === 0 || j === LR - 1) { const o = (LR * (LS + 1) + (j ? 1 : 0)) * 3, sg = j ? 1 : -1; for (let d = 0; d < 3; d++) { P[o + d] = c[d] + [tx, ty, tz][d] * sg * 0.9 + [Fx, Fy, Fz][d] * zc; Q[o + d] = [tx, ty, tz][d] * sg; } if (j) { m.end = [Xx, Xy, Xz, Fx, Fy, Fz, tx, ty, tz]; } } }
    m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.normal.needsUpdate = true;
  }

  /* ---------- 머리 ---------- */
  // 턱에서 잰 높이마다 [반폭, 앞, 뒤] (민머리 그림에서 잰 값)
  const SK = [[-1.2, 0.6, 7.6, 1], [0, 4.2, 10, -3.5], [2, 7.2, 11.2, -7], [4, 9.4, 11.9, -9.8], [6, 11, 12.3, -12], [8, 12.1, 12.5, -13.6], [10, 12.8, 12.5, -14.8], [12, 13.4, 12.4, -15.6], [14, 13.9, 12.5, -16.2], [17, 14.4, 12.9, -16.7], [20, 14.7, 13.1, -16.8], [23, 14.6, 12.8, -16.3], [26, 13.9, 11.7, -15], [29, 12.2, 9.4, -12.3], [31.5, 9.3, 6.1, -8.6], [33.2, 5.4, 2.4, -5], [34, 0.3, -1.2, -1.8]];
  const skAt = h => { let i = 0; while (i < SK.length - 2 && h > SK[i + 1][0]) i++; const a = SK[i], b = SK[i + 1], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1); return [lp(a[1], b[1], k), lp(a[2], b[2], k), lp(a[3], b[3], k)]; };
  let headG = null, earG = null;
  function headGeo() {
    if (headG) return headG; const seg = 36, P = [], U = [], I = [], HS = []; for (let i = 0; i <= 30; i++) HS.push(lp(-1.2, 34, i / 30)); const W = HS.map(skAt); [0, 1, 2].forEach(c => { const a = smooth(W.map(r => r[c]), 1); a.forEach((v, i) => { W[i][c] = v; }); });
    HS.forEach((h, j) => { const [w, zf, zb] = W[j]; for (let i = 0; i <= seg; i++) { const th = i / seg * TAU - PI, s = Math.sin(th), c = Math.cos(th), x = w * Math.sign(s) * Math.pow(Math.abs(s), 0.94), q = c >= 0 ? zf : zb, z0 = 0; let z = z0 + (c >= 0 ? zf * Math.pow(c, 0.8) : zb * Math.pow(-c, 0.95)); if (h < 1) z += (1 - h) * 0; if (c > 0) { const nx = x / 1.5, ny = (h - 8.9) / 1.7; z += 1.5 * Math.exp(-nx * nx - ny * ny); } P.push(x, h, z); const fr = c > 0.02; U.push(fr ? clamp(x / 32 + 0.5, 0.02, 0.98) : 0.02, clamp(h / 36, 0.01, 0.99)); } });
    for (let j = 0; j < HS.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    headG = new T.BufferGeometry(); headG.setAttribute('position', new T.Float32BufferAttribute(P, 3)); headG.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); headG.setIndex(I); headG.computeVertexNormals(); headG.grid = [HS.length, seg]; return headG;
  }
  const SKIN = { m: '#F6DAB9', f: '#F8DFC6' }, SKD = { m: '#D79B7C', f: '#DFA68C' };
  /* 얼굴 (512×576, 1칸 = 16점, 아래 = 턱). ex = 표정: n 보통 · b 감은 눈 · j 웃는 눈 · o 기합 · s 속상함 · w 집중 */
  const FC = {};
  function faceTex(g, ex) {
    const key = g + ex; if (FC[key]) return FC[key]; const c = document.createElement('canvas'); c.width = 512; c.height = 576; const x = c.getContext('2d'), f = g === 'f', Y = h => 576 - h * 16, X = v => 256 + v * 16, iris = f ? ['#1D4F86', '#3F8CC4', '#9ADCF6'] : ['#0F4F5C', '#22909A', '#8DE6DC'], inkc = '#2A1D2A', br = f ? '#4A3530' : '#33262A';
    x.fillStyle = SKIN[g]; x.fillRect(0, 0, 512, 576); x.lineCap = x.lineJoin = 'round';
    [-1, 1].forEach(s => { const gr = x.createRadialGradient(X(s * 8.6), Y(8.2), 2, X(s * 8.6), Y(8.2), 46); gr.addColorStop(0, f || ex === 'j' ? 'rgba(248,130,120,.42)' : 'rgba(240,130,110,.24)'); gr.addColorStop(1, 'rgba(248,130,120,0)'); x.fillStyle = gr; x.fillRect(X(s * 8.6) - 50, Y(8.2) - 50, 100, 100); });
    [-1, 1].forEach(s => { x.save(); x.translate(X(s * 6.55), Y(13.6)); x.scale(s * 1.12, 1.14);   // 여기서부터 +x = 바깥쪽
      if (ex === 'b' || ex === 'j') { x.strokeStyle = inkc; x.lineWidth = 9; x.beginPath(); if (ex === 'j') { x.moveTo(-50, 22); x.quadraticCurveTo(2, -44, 56, 20); } else { x.moveTo(-50, 8); x.quadraticCurveTo(2, 40, 58, 4); } x.stroke(); if (ex === 'b') { x.lineWidth = 6; x.beginPath(); x.moveTo(50, 8); x.lineTo(64, 0); x.stroke(); } }
      else { const op = ex === 'w' ? 0.8 : ex === 's' ? 0.82 : ex === 'o' ? 1.06 : 1, H = 52 * op;
        const sh = () => { x.beginPath(); x.moveTo(-52, -4); x.quadraticCurveTo(-38, -H * 0.98, 6, -H); x.quadraticCurveTo(48, -H * 0.94, 62, -10); x.quadraticCurveTo(56, H * 0.7, 26, H * 0.95); x.quadraticCurveTo(-14, H * 1.02, -38, H * 0.6); x.quadraticCurveTo(-48, 24, -52, -4); x.closePath(); };
        sh(); x.fillStyle = '#FFFFFF'; x.fill(); x.save(); x.clip(); x.fillStyle = 'rgba(120,130,190,.34)'; x.fillRect(-80, -H, 160, 26);
        const g1 = x.createLinearGradient(0, -52, 0, 54); g1.addColorStop(0, iris[0]); g1.addColorStop(0.5, iris[1]); g1.addColorStop(1, iris[2]); x.fillStyle = g1; x.beginPath(); x.ellipse(2, 2, 36, 51, 0, 0, 7); x.fill(); x.strokeStyle = '#10283C'; x.lineWidth = 6; x.stroke(); x.fillStyle = '#0B1E30'; x.beginPath(); x.ellipse(2, 0, 15, 23, 0, 0, 7); x.fill();
        x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(2, 34, 22, 12, 0, 0, 7); x.fill(); x.fillStyle = '#FFFFFF'; x.beginPath(); x.ellipse(2 - s * 13, -20, 11, 14, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(2 + s * 13, 20, 5.5, 7, 0, 0, 7); x.fill(); x.restore();
        x.strokeStyle = inkc; x.lineWidth = f ? 14 : 13; x.beginPath(); x.moveTo(-52, -4); x.quadraticCurveTo(-38, -H * 0.98, 6, -H); x.quadraticCurveTo(48, -H * 0.94, 64, -8); x.stroke(); x.lineWidth = 8; x.beginPath(); x.moveTo(58, -18); x.lineTo(76, f ? -26 : -14); x.stroke(); if (f) { x.beginPath(); x.moveTo(52, -34); x.lineTo(68, -46); x.stroke(); }
        x.lineWidth = 4; x.strokeStyle = 'rgba(70,40,50,.7)'; x.beginPath(); x.moveTo(-26, H * 0.86); x.quadraticCurveTo(8, H * 1.1, 36, H * 0.8); x.stroke(); x.lineWidth = 3.5; x.strokeStyle = 'rgba(150,90,80,.6)'; x.beginPath(); x.moveTo(-34, -H * 0.98); x.quadraticCurveTo(4, -H * 1.42, 48, -H * 0.98); x.stroke(); }
      // 눈썹
      x.fillStyle = br; const q = { n: f ? [-86, -96, -84] : [-66, -92, -90], b: f ? [-84, -92, -80] : [-70, -90, -84], j: [-88, -104, -86], o: [-60, -90, -98], w: [-58, -84, -90], s: [-100, -92, -70] }[ex], bw = f ? 6.5 : 9; x.beginPath(); x.moveTo(-46, q[0] - bw * 0.7); x.quadraticCurveTo(0, q[1] - bw, 58, q[2]); x.quadraticCurveTo(0, q[1] + bw, -46, q[0] + bw * 0.7); x.closePath(); x.fill(); x.restore(); });
    x.fillStyle = 'rgba(190,110,90,.75)'; x.beginPath(); x.ellipse(256, Y(8.2), 5, 4, 0, 0, 7); x.fill();
    x.strokeStyle = '#8A4440'; x.lineWidth = 5.5; const my = Y(5); x.beginPath();
    if (ex === 'j') { x.moveTo(222, my - 12); x.quadraticCurveTo(256, my - 4, 290, my - 12); x.quadraticCurveTo(284, my + 28, 256, my + 29); x.quadraticCurveTo(228, my + 28, 222, my - 12); x.closePath(); x.fillStyle = '#A83A44'; x.fill(); x.stroke(); x.fillStyle = '#FF9A98'; x.beginPath(); x.ellipse(256, my + 19, 15, 8, 0, 0, 7); x.fill(); x.fillStyle = '#FFFFFF'; x.beginPath(); x.moveTo(228, my - 8); x.quadraticCurveTo(256, my - 1, 284, my - 8); x.lineTo(281, my - 1); x.quadraticCurveTo(256, my + 6, 231, my - 1); x.fill(); }
    else if (ex === 'o') { x.ellipse(256, my + 2, 17, 21, 0, 0, 7); x.fillStyle = '#A83A44'; x.fill(); x.stroke(); x.fillStyle = '#FF9A98'; x.beginPath(); x.ellipse(256, my + 14, 10, 6, 0, 0, 7); x.fill(); }
    else if (ex === 's') { x.moveTo(230, my + 10); x.quadraticCurveTo(243, my - 6, 256, my + 4); x.quadraticCurveTo(269, my + 12, 282, my); x.stroke(); }
    else if (f || ex === 'b') { x.moveTo(232, my - 2); x.quadraticCurveTo(256, my + 13, 280, my - 2); x.stroke(); } else { x.moveTo(234, my); x.quadraticCurveTo(258, my + 7, 281, my - 3); x.stroke(); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return (FC[key] = t);
  }

  /* ---------- 머리카락 ---------- */
  const HC = [0, 18.4, -1.9], HR = [15.6, 16.4, 16.4];   // 머리통 타원 (가운데 · 반지름)
  const sc = (f, t, off, dy) => { const s = Math.sin(t); return [HC[0] + (HR[0] + off) * s * Math.sin(f), HC[1] + (HR[1] + off) * Math.cos(t) + (dy || 0), HC[2] + (HR[2] + off) * s * Math.cos(f)]; };
  const cat = (P, k) => { const n = P.length - 1, x = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, g = j => P[clamp(j, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)); };
  // 가닥 하나: 점들을 지나는 납작한 원뿔. w 너비 · th 두께 · o.r 뿌리 너비 비율 · o.c 색
  function lock(k, P, w, th, col, o) {
    o = o || {}; const N = o.n || 9, M = o.m || 7, b0 = k.p.length / 3, c0 = lin(col), dk = lin(col).multiplyScalar(0.62), hi = lin(col).lerp(lin('#FFFFFF'), o.hi == null ? 0.42 : o.hi), C = new T.Color(), cen = o.cen || HC, r0 = o.r == null ? 0.72 : o.r, pk = o.pk || 0.35;
    for (let i = 0; i <= N; i++) { const v = i / N, p = cat(P, v), q = cat(P, Math.min(1, v + 0.03)), q0 = cat(P, Math.max(0, v - 0.03)); let tx = q[0] - q0[0], ty = q[1] - q0[1], tz = q[2] - q0[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let ox = p[0] - cen[0], oy = (p[1] - cen[1]) * (o.fy == null ? 0.7 : o.fy), oz = p[2] - cen[2]; const d = ox * tx + oy * ty + oz * tz; ox -= d * tx; oy -= d * ty; oz -= d * tz; const ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol; const sx = ty * oz - tz * oy, sy = tz * ox - tx * oz, sz = tx * oy - ty * ox;
      const u = v < pk ? lp(r0, 1, ss(v / pk)) : Math.pow(1 - (v - pk) / (1 - pk), o.e || 0.75), ww = Math.max(0.03, w * u), tt = Math.max(0.03, th * (0.35 + 0.65 * u) * (v > 0.96 ? 0.3 : 1)); let hl = 0; if (o.hl !== 0) { const h = p[1] - (o.hy || 27.2) - (o.j || 0); hl = Math.exp(-h * h / 1.5) * (oy > -0.2 ? 1 : 0); }
      for (let j = 0; j < M; j++) { const a = j / M * TAU, cs = Math.cos(a), sn = Math.sin(a), X = cs * ww, Z = sn * tt * (sn < 0 ? 0.5 : 1); k.p.push(p[0] + sx * X + ox * Z, p[1] + sy * X + oy * Z, p[2] + sz * X + oz * Z); const nx = cs / ww, nz = sn / tt, nl = Math.hypot(nx, nz) || 1; k.n.push((sx * nx + ox * nz) / nl, (sy * nx + oy * nz) / nl, (sz * nx + oz * nz) / nl);
        C.copy(c0).lerp(dk, clamp(0.55 * ss((v - 0.5) / 0.5) + (sn < -0.2 ? 0.5 : 0) + Math.abs(cs) * 0.16, 0, 0.85)); if (hl > 0.05 && sn > 0.1) C.lerp(hi, hl * (0.45 + 0.55 * sn)); if (o.tip) C.lerp(lin(o.tip), ss((v - 0.45) / 0.3)); k.c.push(C.r, C.g, C.b); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = b0 + i * M + j, b = b0 + i * M + (j + 1) % M, c = a + M, d = b + M; k.i.push(a, c, b, b, c, d); }
  }
  // 머리통을 덮는 껍질: lim(f) = 그 방향에서 덮는 각도(꼭대기에서)
  function cap(k, col, off, lim, o) {
    o = o || {}; const A = 40, N = 14, b = k.p.length / 3, c0 = typeof col === 'function' ? null : lin(col), hi0 = lin('#FFFFFF'), C = new T.Color(); for (let j = 0; j <= N; j++) for (let i = 0; i <= A; i++) { const f = i / A * TAU - PI, t = j / N * lim(f), p = sc(f, t, off * (j === N ? 0.2 : 1)); k.p.push(p[0], p[1], p[2]); const nx = (p[0] - HC[0]) / HR[0] ** 2, ny = (p[1] - HC[1]) / HR[1] ** 2, nz = (p[2] - HC[2]) / HR[2] ** 2, l = Math.hypot(nx, ny, nz) || 1; k.n.push(nx / l, ny / l, nz / l); C.copy(c0 || lin(col(f))); if (o.flat !== 1) { C.multiplyScalar(lp(1, 0.72, ss((j / N - 0.55) / 0.45)) * (0.93 + 0.07 * Math.sin(i * 2.4))); const h = p[1] - 27.6 - Math.sin(i * 1.7) * 0.6; C.lerp(hi0, 0.3 * Math.exp(-h * h / 1.3) * (0.5 + 0.5 * Math.sin(i * 2.9 + 1))); } k.c.push(C.r, C.g, C.b); }
    for (let j = 0; j < N; j++) for (let i = 0; i < A; i++) { const a = b + j * (A + 1) + i, c = a + A + 1; k.i.push(a, c, a + 1, c, c + 1, a + 1); }
  }
  // 이마는 열고, 귀 앞은 조금, 뒤는 목덜미까지
  const LIM = (front, side, back) => f => { const a = Math.abs(f); return a < 0.7 ? lp(front, front + 0.06, a / 0.7) : a < 1.35 ? lp(front + 0.06, side, ss((a - 0.7) / 0.65)) : lp(side, back, ss((a - 1.35) / 0.55)); };
  const H = {
    // 앞머리: n 가닥, 끝 높이 y, 갈래(part) 쪽으로 흐름
    bangs(k, col, R, o) { const n = o.n || 7, sp = o.sp || 1.05; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, f = u * sp + (R() - 0.5) * 0.06, dir = o.part == null ? u * (o.fan == null ? 0.25 : o.fan) : (f < o.part ? -1 : 1) * o.sw, y = o.y + (o.arc || 0) * u * u + (R() - 0.5) * (o.jit == null ? 2 : o.jit), t1 = Math.acos(clamp((y - HC[1]) / (HR[1] + 1.5), -1, 1)), rf = o.part == null ? f * 0.45 : lp(o.part, f, 0.4), c = o.col ? o.col(f) : col; lock(k, [sc(rf, 0.22, 1.2), sc(lp(rf, f, 0.6), 0.62, 2.1), sc(f, lp(0.62, t1, 0.6), 2.2), sc(f + dir, t1, o.off || 1.3)], (o.w || 4.2) * (0.9 + R() * 0.25), 1.15, c, { j: R() * 1.4 - 0.7, e: o.e || 0.7, pk: 0.5, r: 0.5 }); } },
    // 옆·뒤 가닥: f0→f1 을 n 개, 끝 높이 y0→y1, fl 끝이 바깥으로 뻗는 정도
    ring(k, col, R, o) { const n = o.n; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, f = lp(o.f0, o.f1, u) + (R() - 0.5) * 0.08, y = (typeof o.y === 'function' ? o.y(f) : o.y) + (R() - 0.5) * (o.jit || 2), t1 = Math.acos(clamp((y - HC[1]) / (HR[1] + 1), -0.98, 1)), c = o.col ? o.col(f) : col, p = sc(f, t1, 1.2), fl = (o.fl || 0) * (0.7 + R() * 0.6), a = Math.sin(f), b = Math.cos(f), q = [p[0] + a * fl, y - (o.dn || 0), p[2] + b * fl], t0 = o.t0 == null ? 0.35 : o.t0; lock(k, [sc(f * (o.rf || 1), t0, 1), sc(f, lp(t0, t1, 0.4), 2.1), sc(f, lp(t0, t1, 0.78), 2.2), q], (o.w || 5) * (0.9 + R() * 0.2), o.th || 1.3, c, { j: R() * 1.4 - 0.7, e: o.e || 0.7, pk: 0.45, r: 0.55 }); } },
    // 어깨까지 내려오는 긴 가닥
    hang(k, col, R, o) { const n = o.n; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, f = lp(o.f0, o.f1, u), a = Math.sin(f), b = Math.cos(f), y = o.y + (R() - 0.5) * (o.jit || 1.6), g = o.g || 1, wv = o.wave || 0, ph = R() * 6, P = [sc(f, 0.3, 1.2), sc(f, 0.95, 2.4), sc(f, 1.5, 2.3)], r = 2.3; for (let j = 1; j <= 4; j++) { const h = lp(14, y, j / 4), z = lp(1, g, j / 4); P.push([HC[0] + (HR[0] + r) * a * z + wv * Math.sin(j * 1.9 + ph) * b, h, HC[2] + (HR[2] + r) * b * z - wv * Math.sin(j * 1.9 + ph) * a + (b < -0.2 ? 1.6 * j / 4 : 0)]); } lock(k, P, (o.w || 5.2) * (0.92 + R() * 0.16), 1.35, col, { n: 14, j: R() * 1.2 - 0.6, e: o.e || 0.4, pk: 0.6, r: 0.5, fy: 0.25 }); } },
    // 묶은 머리 한 갈래 (원점 = 묶은 곳) → 따로 흔들림
    tail(col, R, o) { const k = new Kit(), n = o.n || 7, L = o.L, out = o.out || [0, 0, -1]; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = i === 0 ? 0 : 1, r = (o.w || 4) * 0.5 * q, dx = Math.cos(a) * r, dz = Math.sin(a) * r, l = L * (0.86 + R() * 0.2), wv = o.wave || 0; lock(k, [[0, 0.4, 0], [out[0] * o.r + dx, 0.8 + (o.up || 0), out[2] * o.r + dz], [out[0] * o.r * 1.35 + dx * 1.5 + wv, -l * 0.42, out[2] * o.r * 1.35 + dz * 1.5], [out[0] * o.r * 1.1 + dx * 0.9 - wv, -l * 0.78, out[2] * o.r * 1.1 + dz * 0.9], [out[0] * o.r * (o.tip || 1.1) + dx * 0.4 + wv, -l, out[2] * o.r * (o.tip || 1.1) + dz * 0.4]], (o.w || 4) * 0.72, (o.w || 4) * 0.5, col, { n: 12, cen: [out[0] * o.r * 0.9, -l * 0.4, out[2] * o.r * 0.9], fy: 0.05, hy: -L * 0.2, e: 0.55, pk: 0.5, r: 0.45, hi: 0.3 }); } if (o.tie) k.at(o.tieR ? tor(1.7, 0.9, 16, 8) : ball(1.7), o.tie, 0, 0.3, 0, o.tieR ? { rx: PI / 2 } : { sx: 1.25 }); if (o.bead) [-1, 1].forEach(s => k.at(ball(2), o.bead, out[2] ? s * 2 : 0.4 * s, 1.3, out[2] ? 0 : s * 2)); return k; }
  };
  const nape = f => (Math.abs(f) > 2.2 ? 2.5 : 5.5);
  const HAIR = {
    h_short: { c: { m: '#33416F', f: '#34333F' }, b(k, c, R, g) { cap(k, c, 1.5, LIM(1.05, 1.5, 2.45)); H.bangs(k, c, R, { n: 8, y: 17.5, arc: -2, sp: 1.15, w: 4, jit: 3.4 }); [-1, 1].forEach(s => H.ring(k, c, R, { n: 3, f0: s * 1.15, f1: s * 1.95, y: g === 'f' ? 5 : 8, fl: 4.2, w: 4.2 })); H.ring(k, c, R, { n: 8, f0: 1.9, f1: TAU - 1.9, y: 9, fl: 3.4, w: 5.4 }); H.ring(k, c, R, { n: 7, f0: 2.1, f1: TAU - 2.1, y: 2.6, fl: -0.6, w: 4.6, t0: 1.1 }); if (g === 'm') lock(k, [[0.4, 34, -1], [-1.6, 38.6, -2], [1.4, 42.5, -3], [5.6, 41.4, -3.4]], 1.7, 0.9, c, { e: 0.9 }); } },
    h_short_brown: { c: { m: '#7E573E', f: '#7E573E' }, b(k, c, R) { cap(k, c, 1.5, LIM(1.05, 1.5, 2.45)); H.bangs(k, c, R, { n: 8, y: 18.5, arc: -2, sp: 1.15, w: 3.9, jit: 3.6, fan: 0.35 }); [-1, 1].forEach(s => H.ring(k, c, R, { n: 3, f0: s * 1.15, f1: s * 1.95, y: 10, fl: 4.6, w: 4 })); H.ring(k, c, R, { n: 9, f0: 1.9, f1: TAU - 1.9, y: 10, fl: 3.8, w: 5 }); H.ring(k, c, R, { n: 7, f0: 2.1, f1: TAU - 2.1, y: 2.8, fl: -0.4, w: 4.6, t0: 1.1 }); [[-3.5, 3], [1.5, 4], [4.5, 2.4]].forEach(([x, h], i) => lock(k, [[x * 0.4, 34, -2], [x * 0.8, 36.8, -3], [x * 1.5, 36 + h, -6 + i]], 2, 1, c)); } },
    h_bob: { c: { m: '#54443C', f: '#54443C' }, b(k, c, R) { cap(k, c, 1.8, LIM(1, 1.6, 2.2)); H.bangs(k, c, R, { n: 9, y: 19, sp: 0.95, w: 3.6, jit: 1, fan: 0.05, e: 0.45 }); H.hang(k, c, R, { n: 15, f0: 1.05, f1: TAU - 1.05, y: -1.5, w: 5, g: 1.02, e: 0.5 }); } },
    h_side: { c: { m: '#363A52', f: '#363A52' }, b(k, c, R) { cap(k, c, 1.8, LIM(1.02, 1.5, 2.45)); H.bangs(k, c, R, { n: 8, y: 17, part: -0.42, sw: 0.34, sp: 1.15, w: 4.6, jit: 2.6 }); [-1, 1].forEach(s => H.ring(k, c, R, { n: 3, f0: s * 1.15, f1: s * 1.95, y: 8, fl: 0.8, w: 4.6 })); H.ring(k, c, R, { n: 9, f0: 1.85, f1: TAU - 1.85, y: 9, fl: 1, w: 5.4 }); H.ring(k, c, R, { n: 7, f0: 2.1, f1: TAU - 2.1, y: 1.5, fl: -0.5, w: 4.6, t0: 1.1 }); } },
    h_spiky: { c: { m: '#F4C63C', f: '#F4C63C' }, b(k, c, R) { cap(k, c, 1.5, LIM(1.05, 1.5, 2.45)); H.bangs(k, c, R, { n: 8, y: 18, arc: -1, sp: 1.1, w: 4, jit: 4, fan: 0.4 }); [-1, 1].forEach(s => H.ring(k, c, R, { n: 4, f0: s * 1.05, f1: s * 2, y: 12, fl: 6.5, w: 4.4, jit: 5 })); H.ring(k, c, R, { n: 9, f0: 1.8, f1: TAU - 1.8, y: 13, fl: 6, w: 5, jit: 6 }); H.ring(k, c, R, { n: 7, f0: 2, f1: TAU - 2, y: 4, fl: 2, w: 4.8, t0: 1 }); for (let i = 0; i < 11; i++) { const f = i / 11 * TAU + 0.3, t = 0.35 + (i % 3) * 0.28; const p = sc(f, t, 0.5), q = sc(f + 0.1, t * 0.95, 4), z = sc(f + 0.25, t * 1.08, 8 + (i % 2) * 2); lock(k, [p, q, [z[0], z[1] + 0.8, z[2] - 1.5]], 3.7, 1.7, c, { r: 1, pk: 0.2, e: 0.8 }); } } },
    h_curly: { c: { m: '#5A443A', f: '#5A443A' }, b(k, c, R) { cap(k, c, 1.5, LIM(1.02, 1.55, 2.4)); const pf = (f, t, r, o) => { const p = sc(f, t, o == null ? 1.8 : o), a = R(); k.at(ball(r, 10, 8), R() < 0.3 ? '#4C382F' : c, p[0], p[1], p[2], { sy: 0.92 }, a < 0.35 ? '#8A6A58' : '#6E5446'); for (let i = 0; i < 2; i++) { const q = sc(f + (R() - 0.5) * 0.25, t + (R() - 0.5) * 0.2, (o == null ? 1.8 : o) + r * 0.62); lock(k, [[q[0] - 1.6, q[1], q[2]], [q[0], q[1] + 1.5, q[2]], [q[0] + 1.7, q[1] - 0.2, q[2]]], 1, 0.7, c, { hl: 0, n: 6, m: 5 }); } }; for (let i = 0; i < 74; i++) { const u = (i + 0.5) / 74, t = Math.acos(1 - 1.62 * u), f = ((i * 2.39996) % TAU + PI) % TAU - PI; if (Math.abs(f) < 0.95 && t > 1.12) continue; if (Math.abs(f) < 1.5 && t > 1.55) continue; pf(f, t, 3.7 + R() * 1.1); } for (let i = 0; i < 9; i++) pf(-1.05 + i * 0.262, 1.02 + (i % 2) * 0.12, 3.1, 1.2); } },
    h_long: { c: { m: '#3F3F47', f: '#3F3F47' }, b(k, c, R) { cap(k, c, 1.8, LIM(1, 1.6, 2.3)); H.bangs(k, c, R, { n: 9, y: 18.6, sp: 0.92, w: 3.7, jit: 1.2, fan: 0.03, e: 0.4 }); H.hang(k, c, R, { n: 17, f0: 1, f1: TAU - 1, y: -13, w: 5, g: 1.06, e: 0.42 }); } },
    h_wave: { c: { m: '#B0835B', f: '#B0835B' }, b(k, c, R) { cap(k, c, 1.8, LIM(1, 1.6, 2.3)); H.bangs(k, c, R, { n: 8, y: 17.5, part: -0.25, sw: 0.32, sp: 1.05, w: 4.4, jit: 2 }); H.hang(k, c, R, { n: 15, f0: 1.02, f1: TAU - 1.02, y: -14, w: 5.4, g: 1.16, wave: 2, e: 0.5 }); } },
    h_wolf: { c: { m: '#C6BFB6', f: '#C6BFB6' }, b(k, c, R) { cap(k, c, 1.6, LIM(1.02, 1.55, 2.4)); H.bangs(k, c, R, { n: 8, y: 17, arc: -3, sp: 1.15, w: 3.9, jit: 3.4, fan: 0.35 }); [-1, 1].forEach(s => H.ring(k, c, R, { n: 3, f0: s * 1.1, f1: s * 1.9, y: 4, fl: 3.4, w: 4.4 })); H.ring(k, c, R, { n: 9, f0: 1.85, f1: TAU - 1.85, y: 10, fl: 3.4, w: 5.2 }); H.hang(k, c, R, { n: 9, f0: 1.75, f1: TAU - 1.75, y: -9, w: 4.4, g: 0.86, e: 0.8, jit: 5 }); } },
    h_twotone: { c: { m: '#3B3B47', f: '#3B3B47' }, b(k, c, R) { const co = f => (Math.sin(f) > 0.02 ? '#66B2E6' : c); cap(k, co, 1.5, LIM(1.05, 1.5, 2.45)); H.bangs(k, c, R, { n: 8, y: 18, arc: -2, sp: 1.15, w: 4, jit: 3.4, col: co }); [-1, 1].forEach(s => H.ring(k, c, R, { n: 3, f0: s * 1.15, f1: s * 1.95, y: 8, fl: 3.6, w: 4.2, col: co })); H.ring(k, c, R, { n: 10, f0: 1.9, f1: TAU - 1.9, y: 9, fl: 3.2, w: 5, col: co }); H.ring(k, c, R, { n: 8, f0: 2.1, f1: TAU - 2.1, y: 2.6, fl: -0.5, w: 4.4, t0: 1.1, col: co }); lock(k, [[-1, 34, -2], [-2.6, 38, -3], [-5.6, 39.6, -4]], 1.9, 1, c); lock(k, [[1, 34, -2], [2.6, 37.4, -3], [5.8, 38.6, -4]], 1.9, 1, '#66B2E6'); } },
    h_mohawk: { c: { m: '#5DBB48', f: '#5DBB48' }, b(k, c, R) { cap(k, '#B7C7A2', 0.35, LIM(0.98, 1.36, 2.3), { flat: 1 }); for (let i = 0; i < 12; i++) { const t = -0.98 + i * 0.29, f = t < 0 ? 0 : PI, a = Math.abs(t), p = sc(f, a, -0.6), q = sc(f, a + (t < 0 ? 0.03 : 0.1), 5), h = 9 + 2.6 * Math.sin(i * 0.36 + 0.6) - (i > 8 ? (i - 8) * 1.4 : 0), z = sc(f, a + (t < 0 ? -0.1 : 0.32), h); [-1, 0, 1].forEach(s => lock(k, [[p[0] + s * 2.2, p[1], p[2]], [q[0] + s * 1.9, q[1], q[2]], [z[0] + s * 1.6, z[1] - Math.abs(s) * 2.6, z[2]]], 2.6, 2.3, c, { r: 1, pk: 0.25, e: 0.75, cen: [s * -4, 18, -2], hy: 38, hi: 0.3 })); } } },
    h_ponytail: { c: { m: '#8E5E40', f: '#8E5E40' }, b(k, c, R) { cap(k, c, 1.5, LIM(1, 1.5, 2.35)); H.bangs(k, c, R, { n: 7, y: 17.5, part: 0.35, sw: 0.26, sp: 1, w: 4.2, jit: 2 }); [-1, 1].forEach(s => H.hang(k, c, R, { n: 1, f0: s * 1.12, f1: s * 1.2, y: -1, w: 2.4, g: 0.98, e: 0.7 })); }, tails(c, R) { return [{ at: [0, 32, -14], k: H.tail(c, R, { n: 8, L: 31, w: 5.6, r: 5, out: [0, 0, -1], up: 2, bead: '#E0484E' }) }]; } },
    h_bun: { c: { m: '#7E523B', f: '#7E523B' }, b(k, c, R) { cap(k, c, 1.5, LIM(1, 1.5, 2.35)); H.bangs(k, c, R, { n: 7, y: 17.5, part: 0.35, sw: 0.26, sp: 1, w: 4.2, jit: 2 }); [-1, 1].forEach(s => H.hang(k, c, R, { n: 1, f0: s * 1.12, f1: s * 1.2, y: -2, w: 2.2, g: 0.98, e: 0.7 })); knot(k, c, 0, 38.5, -6.5, 6.8, R); } },
    h_topknot: { c: { m: '#4E3E37', f: '#4E3E37' }, b(k, c, R) { cap(k, c, 1.2, LIM(1.02, 1.5, 2.4)); knot(k, c, 0, 38, -3.5, 4.8, R); k.at(cyl(0.45, 0.45, 15, 8), '#C8A878', 0, 37, -3.5, { rz: PI / 2 }); [-1, 1].forEach(s => k.at(ball(1), '#E8D8B0', s * 7.6, 37, -3.5)); band(k, '#333A5C', 23.6, 2.7, 2.1); k.at(ball(2.2), '#333A5C', 0, 22.6, -20.2, { sz: 0.8 }); }, tails() { return [-1, 1].map(s => { const k = new Kit(); lock(k, [[0, 0, 0], [s * 2.6, -4, -2], [s * 4, -10, -2.4], [s * 5, -16, -2]], 2.4, 0.5, '#333A5C', { hl: 0, e: 0.25, r: 0.5, cen: [0, -8, 8], fy: 0 }); return { at: [s * 0.8, 22.4, -20.4], k }; }); } },
    h_twin: { c: { m: '#EB90A8', f: '#EB90A8' }, b(k, c, R) { cap(k, c, 1.5, LIM(1, 1.5, 2.3)); H.bangs(k, c, R, { n: 9, y: 18.6, sp: 0.95, w: 3.7, jit: 1.6, fan: 0.08, e: 0.5 }); [-1, 1].forEach(s => H.hang(k, c, R, { n: 1, f0: s * 1.1, f1: s * 1.18, y: 0, w: 2.4, g: 0.98, e: 0.7 })); }, tails(c, R) { return [-1, 1].map(s => ({ at: [s * 14.6, 28.5, -4], k: H.tail(c, R, { n: 7, L: 40, w: 5.2, r: 5, out: [s, 0, 0], up: 1.4, bead: '#F0688C' }) })); } },
    h_lowtwin: { c: { m: '#A2937A', f: '#A2937A' }, b(k, c, R) { cap(k, c, 1.6, LIM(1, 1.55, 2.3)); H.bangs(k, c, R, { n: 7, y: 17, part: -0.35, sw: 0.32, sp: 1, w: 4.4, jit: 1.6 }); H.ring(k, c, R, { n: 10, f0: 1.05, f1: TAU - 1.05, y: 6, fl: -1.5, w: 5.4 }); }, tails(c, R) { return [-1, 1].map(s => ({ at: [s * 12.4, 5, -9], k: H.tail(c, R, { n: 6, L: 20, w: 4.6, r: 2.4, out: [s, 0, 0], tie: '#7FBDE8', tieR: 1 }) })); } },
    h_braid: { c: { m: '#935F41', f: '#935F41' }, b(k, c, R) { cap(k, c, 1.9, LIM(1, 1.6, 2.3)); H.bangs(k, c, R, { n: 8, y: 18, sp: 0.98, w: 4, jit: 1.6, fan: 0.1 }); [-1, 1].forEach(s => H.hang(k, c, R, { n: 2, f0: s * 1.05, f1: s * 1.35, y: -1, w: 3.4, g: 1, e: 0.6 })); H.ring(k, c, R, { n: 10, f0: 1.4, f1: TAU - 1.4, y: 5, fl: -2, w: 5.6 }); }, tails(c, R) { const k = new Kit(); for (let i = 0; i < 6; i++) { const r = 4 - i * 0.3, y = -i * 3.6 - 1; [-1, 1].forEach(s => k.at(ball(r, 12, 9), c, s * 1.7, y - (s > 0 ? 1.2 : 0), -0.4, { sx: 0.82, sy: 0.78, sz: 0.8, rz: s * 0.6 }, '#B07A58')); } k.at(tor(1.7, 0.9, 14, 7), '#F2D04A', 0, -21.4, 0, { rx: PI / 2 }); [-1, 1].forEach(s => k.at(ball(2.2, 10, 8), '#F2D04A', s * 2.8, -21.4, 0.2, { sx: 1.1, sy: 0.75, sz: 0.5, rz: s * 0.3 })); lock(k, [[0, -21, 0], [0.4, -24, -0.6], [0, -27.5, 0]], 2.2, 1.6, c, { hl: 0, cen: [0, -24, 5], n: 6 }); return [{ at: [0, 4.6, -13.5], k }]; } }
  };
  function knot(k, c, x, y, z, r, R) { k.at(ball(r * 0.9, 16, 12), c, x, y, z, {}, '#A07458'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, P = []; for (let j = 0; j <= 4; j++) { const t = a + j * 0.62, h = (j / 4 - 0.5) * 1.5; P.push([x + Math.cos(t) * r * Math.cos(h * 0.9), y + Math.sin(h) * r, z + Math.sin(t) * r * Math.cos(h * 0.9)]); } lock(k, P, r * 0.36, r * 0.2, c, { cen: [x, y, z], fy: 1, hy: y + r * 0.4, j: 0, e: 0.4, r: 0.4 }); } k.at(tor(r * 0.72, r * 0.2, 18, 7), c, x, y - r * 0.82, z + 0.2, { rx: PI / 2 }); }
  function band(k, col, y, h, off) { const N = 40, b = k.p.length / 3, c = lin(col), d = lin(col).multiplyScalar(0.7); for (let j = 0; j < 4; j++) for (let i = 0; i <= N; i++) { const f = i / N * TAU, yy = y + [-h, -h * 0.9, h * 0.9, h][j], t = Math.acos(clamp((yy - HC[1]) / HR[1], -1, 1)), p = sc(f, t, j === 0 || j === 3 ? 0 : off); p[1] = yy + Math.cos(f) * 1.2; k.p.push(...p); k.n.push(Math.sin(f), j === 0 ? -0.6 : j === 3 ? 0.6 : 0, Math.cos(f)); const q = j < 2 ? d : c; k.c.push(q.r, q.g, q.b); } for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const a = b + j * (N + 1) + i, e = a + N + 1; k.i.push(a, a + 1, e, a + 1, e + 1, e); } }

  /* ---------- 모자 · 안경 · 등 ---------- */
  const star = (r, d) => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + PI / 2, q = i % 2 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); };
  function dome(k, col, off, y0, o) { o = o || {}; const g = new T.SphereGeometry(1, 28, 12, 0, TAU, 0, PI / 2), y = y0 || 24; k.at(g, col, 0, y, HC[2], { sx: HR[0] + off, sy: (HC[1] + HR[1] + off) - y + (o.h || 0), sz: HR[2] + off, rx: o.rx || 0 }, o.c2); }
  const HAT = {
    ht2_cap(k) { dome(k, '#34416E', 2.9, 22, { c2: '#4A5C94', rx: -0.06 }); k.at(tor(18.4, 0.7, 36, 7), '#28335A', 0, 22, HC[2], { rx: PI / 2 }); const v = new T.SphereGeometry(1, 24, 8, 0, PI, 0, PI / 2); k.at(v, '#F2C53C', 0, 21.4, 11, { sx: 15.4, sy: 3, sz: 17, rx: 0.16 }, '#FFDC6A'); k.at(cyl(1, 1, 0.8, 24), '#D9A828', 0, 21.4, 11, { sx: 15.2, sz: 16.6, rx: 0.16 }); k.at(star(4, 1), '#FFFFFF', 0, 29.6, 14.6, { rx: -0.52 }); k.at(ball(1.2), '#F2C53C', 0, 38, HC[2]); },
    ht2_beanie(k) { dome(k, '#F3EDDD', 2.8, 24, { h: 1.6 }); [[27.5, 17.9], [30.2, 16.5]].forEach(([y, r], i) => k.at(tor(r, 1.5, 36, 8), i ? '#7FB0DC' : '#5F93C8', 0, y, HC[2], { rx: PI / 2, sz: 0.9 })); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; k.at(ball(1.9, 7, 6), i % 2 ? '#F7F2E6' : '#E6DEC8', Math.sin(a) * 18.4, 23.4, HC[2] + Math.cos(a) * 19, { sy: 1.9 }); } for (let i = 0; i < 26; i++) { const u = 1 - (i + 0.5) / 13, r = Math.sqrt(1 - u * u), a = i * 2.4; k.at(ball(2, 7, 6), i % 3 ? '#FFFFFF' : '#EFE8D8', Math.cos(a) * r * 3.6, 42 + u * 3.6, HC[2] + Math.sin(a) * r * 3.6); } },
    ht2_wizard(k) { const c = '#6B3FA8', d = '#4E2C86'; k.at(cyl(1, 1.02, 1.2, 40), c, 0, 26, HC[2], { sx: 28, sz: 28, rx: -0.05 }, '#7E52C0'); k.at(tor(27.6, 0.9, 44, 7), d, 0, 26, HC[2], { rx: PI / 2 - 0.05 }); const P = [[0, 26, -2, 17.4], [0, 34, -2.5, 13], [0, 42, -3.4, 8.6], [1.6, 49, -5, 5.2], [5.5, 53.5, -6.4, 3.2], [10, 53, -7, 1.6], [12.6, 50, -7, 0.3]]; for (let i = 0; i < P.length - 1; i++) { const a = new T.Vector3(...P[i]), b = new T.Vector3(...P[i + 1]), dr = b.clone().sub(a), g = cyl(P[i + 1][3], P[i][3], dr.length() * 1.06, 24, true); k.put(g, c, new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dr.normalize()), new T.Vector3(1, 1, 1)), '#7E52C0'); if (i) k.at(ball(P[i][3], 20, 10), c, P[i][0], P[i][1], P[i][2]); } k.at(tor(16.9, 1.5, 40, 8), '#F2C04A', 0, 28.4, -2.1, { rx: PI / 2, sz: 1.5 }); [[-0.5, 35, 12.6, 2.4], [0.55, 38.5, 10.8, 2], [-0.1, 44, 7.9, 1.6], [1.6, 35, 12.6, 2], [-1.9, 37, 11.4, 2], [3, 36, 12, 2.2]].forEach(([f, y, r, s]) => k.at(star(s, 0.8), '#FFD86A', Math.sin(f) * r, y, -2.6 + Math.cos(f) * r, { ry: f, rx: -0.45 })); },
    ht2_crown(k) { const g = '#F2BE3A', n = 5; k.at(cyl(12.6, 11.6, 5, 36, true), g, 0, 36.5, HC[2], {}, '#FFD968'); k.at(cyl(12, 11, 5, 36, true), '#C48A1E', 0, 36.5, HC[2], { sx: -1 }); [34, 39].forEach(y => k.at(tor(y > 36 ? 12.6 : 11.7, 0.7, 40, 7), '#FFDC72', 0, y, HC[2], { rx: PI / 2 })); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, big = i % 2 === 0, h = big ? 8 : 4.6; k.at(new T.ConeGeometry(3.3, h, 4), g, Math.sin(a) * 12.4, 39 + h / 2, HC[2] + Math.cos(a) * 12.4, { ry: a + PI / 4, sz: 0.5 }, '#FFE58A'); k.at(ball(1.2), big ? '#E8384A' : '#4E8CF0', Math.sin(a) * 12.4, 39.6 + h, HC[2] + Math.cos(a) * 12.4); k.at(ball(1.3), big ? '#E8384A' : '#4E8CF0', Math.sin(a) * 12.4, 36.5, HC[2] + Math.cos(a) * 12.4, { sy: 1.2 }); } },
    ht2_cat(k) { k.at(tor(17.8, 0.9, 30, 7, PI), '#2C2A36', 0, 18, HC[2], { sy: 1.03 }); [-1, 1].forEach(s => { const e = (c, r, h, z, w) => k.at(new T.ConeGeometry(r, h, 14), c, s * 10.6, 36.6 + h * 0.28, HC[2] + z, { rz: -s * 0.42, sz: w }); e('#34313F', 6.2, 12.6, 0, 0.55); e('#F2A2B4', 4.1, 9, 1.7, 0.45); }); k.at(ball(1.9), '#F2C04A', -17.4, 22, 2.6); k.at(ball(0.6), '#7A5210', -17.6, 21.2, 4.3); [-1, 1].forEach(s => k.at(ball(1.3), '#F2C04A', -17.4 + s * 1.7, 24.4, 2.4, { sy: 0.7, rz: s * 0.5 })); },
    ht2_phone(k) { k.at(tor(18.2, 1.2, 30, 8, PI), '#F4F7F6', 0, 15.6, HC[2], { sy: 1.13 }); k.at(tor(18.4, 1.35, 20, 8, PI * 0.5), '#8FD9BE', 0, 15.6, HC[2], { sy: 1.13, rz: PI / 4 }); [-1, 1].forEach(s => { k.at(cyl(5.4, 5.8, 3.6, 24), '#F4F7F6', s * 17.6, 13.4, -1.6, { rz: -s * PI / 2 }); k.at(cyl(3.9, 4.2, 1.2, 24), '#7FD3B4', s * 19.9, 13.4, -1.6, { rz: -s * PI / 2 }, '#A8EBD2'); k.at(tor(4.8, 1.4, 22, 8), '#7FD3B4', s * 15.9, 13.4, -1.6, { ry: PI / 2 }); }); }
  };
  const EAR = (k, g) => [-1, 1].forEach(s => { k.at(ball(3.4, 14, 10), SKIN[g], s * 14.2, 12, -1.6, { sx: 0.55, sy: 1.2, ry: -s * 0.35, rz: -s * 0.14 }); k.at(ball(2.2, 12, 8), SKD[g], s * 15.3, 12.1, -0.8, { sx: 0.45, sy: 1.15, ry: -s * 0.35, rz: -s * 0.14 }); });
  function faceAcc(id) {
    const k = new Kit(), gl = []; if (id === 'fc2_mask') { const g = new T.SphereGeometry(1, 24, 14, PI * 0.12, PI * 0.76, PI * 0.28, PI * 0.5); k.at(g, '#F6FAFF', 0, 5.4, 1.6, { sx: 13.2, sy: 8.4, sz: 13.4 }, '#FFFFFF'); [3.2, 6].forEach(y => k.at(tor(12.9, 0.22, 20, 5, PI * 0.5), '#A9C2E8', 0, y, 1.9, { rx: PI / 2, rz: PI * 0.25 })); [-1, 1].forEach(s => k.at(cyl(0.3, 0.3, 9, 6), '#F6FAFF', s * 13.3, 9, 3.4, { rx: 0.95 })); return { k, gl }; }
    const o = { fc2_round: ['#C89A3C', 4.6, 4.6, 0], fc2_horn: ['#2A2430', 5, 3.9, 1], fc2_sun: ['#1A1B26', 5.2, 4, 1] }[id]; if (!o) return null;
    [-1, 1].forEach(s => { const m = tor(1, 0.12, 28, 8); if (o[3]) { const P = m.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), q = Math.max(Math.abs(x), Math.abs(y)) / Math.hypot(x, y), r = Math.pow(1 / q, 0.55); P.setX(i, x * r); P.setY(i, y * r); } } k.at(m, o[0], s * 6.6, 13.5, 14.2, { sx: o[1], sy: o[2], sz: 4.6, ry: s * 0.2 }); gl.push([s * 6.6, 13.5, 14.1, o[1] * (o[3] ? 1.12 : 0.97), o[2] * (o[3] ? 1.12 : 0.97), s * 0.2]); k.at(cyl(0.45, 0.45, 15, 6), o[0], s * 13.2, 14.4, 6.4, { rx: PI / 2, ry: -s * 0.16 }); });
    k.at(tor(1.7, 0.42, 12, 6, PI), o[0], 0, 13.8, 14.7); return { k, gl, sun: id === 'fc2_sun' };
  }
  function backAcc(id) {
    const k = new Kit(), strap = (c, one) => { if (one) { k.at(tor(1, 0.09, 30, 6), c, 0, 18, 0, { sx: 10.4, sy: 14.5, sz: 9, rx: 0, rz: 0.72, ry: PI / 2 * 0 }); return; } [-1, 1].forEach(s => k.at(tor(1, 0.13, 22, 6), c, s * 6.6, 19.5, -0.6, { sx: 9.4, sy: 10.4, sz: 9, ry: PI / 2 })); };
    if (id === 'bk2_bag') { const rb = (w, h, d) => { const g = new T.SphereGeometry(1, 20, 14), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)].map(q => Math.sign(q) * Math.pow(Math.abs(q), 0.42)); P.setXYZ(i, v[0] * w, v[1] * h, v[2] * d); } g.computeVertexNormals(); return g; }; k.at(rb(8, 10, 4.4), '#94552F', 0, 17, -10.6, {}, '#B0693C'); k.at(rb(7.6, 4.2, 4.6), '#C04A34', 0, 23.4, -11.2); k.at(rb(5.8, 3.8, 2), '#C04A34', 0, 12, -15); k.at(star(1.5, 0.8), '#FFD23F', 2.6, 11.4, -17.6, { ry: PI }); [-1, 1].forEach(s => k.at(rb(1.8, 3.6, 3), '#A8452F', s * 9, 12, -10.6)); k.at(rb(1.6, 1.2, 0.9), '#F0D8A0', 0, 19.2, -15.6); k.at(tor(2.4, 0.6, 14, 6, PI), '#7A3E22', 0, 27, -10); strap('#7A3E22'); return { k }; }
    if (id === 'bk2_jet') { [-1, 1].forEach(s => { k.at(cyl(4, 4, 15, 20), '#D9DEE8', s * 5.2, 16, -11.4, {}, '#F4F7FC'); k.at(new T.SphereGeometry(4, 18, 8, 0, TAU, 0, PI / 2), '#F4F7FC', s * 5.2, 23.5, -11.4, { sy: 1.5 }); [11, 20.5].forEach(y => k.at(cyl(4.15, 4.15, 1.8, 20), '#D9573A', s * 5.2, y, -11.4)); k.at(cyl(2.4, 3.6, 3.6, 16), '#5A6072', s * 5.2, 6.8, -11.4); k.at(new T.ConeGeometry(3.4, 7, 3), '#D9573A', s * 10, 10.4, -11.4, { sz: 0.25, rz: s * 0.2 }); }); k.at(new T.BoxGeometry(5, 9, 4), '#9AA3B6', 0, 17, -11); k.at(cyl(1.5, 1.5, 1, 14), '#FFFFFF', 0, 19, -13.2, { rx: PI / 2 }); k.at(ball(0.8), '#E8384A', 0, 15, -13.2); strap('#C8442E'); return { k, jet: [[-5.2, 4, -11.4], [5.2, 4, -11.4]] }; }
    if (id === 'bk2_guitar') { const q = new Kit(), o = { sz: 0.42 }; q.at(cyl(7.4, 7.4, 4.4, 28), '#D08F42', 0, 0, 0, { rx: PI / 2 }, '#E0A85A'); q.at(cyl(5.8, 5.8, 4.4, 28), '#D08F42', 0, 9.4, 0, { rx: PI / 2 }, '#E0A85A'); q.at(cyl(4.6, 4.6, 4.3, 20), '#D08F42', 0, 5, 0, { rx: PI / 2 }); [-1, 1].forEach(s => q.at(cyl(2.2, 2.2, 0.4, 18), '#3A2418', 0, 6.4, s * 2.2, { rx: PI / 2 })); q.at(new T.BoxGeometry(2, 20, 1.4), '#5A3422', 0, 23, 0); q.at(new T.BoxGeometry(3.6, 6, 1.4), '#6E4028', 0, 35, 0); [-1, 1].forEach(s => { [33.4, 35, 36.6].forEach(y => q.at(ball(0.6, 8, 6), '#F4E8C8', s * 2.4, y, 0)); q.at(new T.BoxGeometry(5, 1, 0.8), '#3A2418', 0, -2.6, s * 2.3); }); const g = q.geo(); k.p.push(); const m = new T.Matrix4().compose(new T.Vector3(4, 11, -10.6), new T.Quaternion().setFromEuler(new T.Euler(0.04, PI, -0.5)), new T.Vector3(1, 1, 1)), P = g.attributes.position, Q = g.attributes.normal, C = g.attributes.color, b = k.p.length / 3, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); k.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(nm); k.n.push(v.x, v.y, v.z); k.c.push(C.getX(i), C.getY(i), C.getZ(i)); } for (let i = 0; i < g.index.count; i++) k.i.push(b + g.index.getX(i)); strap('#5A3A24', 1); return { k }; }
    const W = { bk2_angel: ['ac_angel', 82, 606, 0.1], bk2_fairy: ['ac_fairy', 608, 536, 0.102, 0.9], bk2_dragon: ['ac_dragon', 1042, 628, 0.098] }[id]; return W ? { wing: W } : null;
  }

  /* ---------- 손 · 신발 ---------- */
  function handGeo(col, grip) {   // 원점 = 손목, 아래(-y) = 손가락 쪽, +z = 손바닥 앞(엄지)
    const k = new Kit(), dk = col; if (grip) { k.at(ball(2.9, 14, 10), col, 0, -2.4, 0, { sx: 0.95, sy: 0.95, sz: 1.08 }); for (let i = 0; i < 4; i++) k.at(ball(1.1, 9, 7), dk, 1.7, -1.1 - i * 0.02 - 1.2, -2 + i * 1.3, { sx: 1.1, sy: 1.5 }); k.at(ball(1.05, 9, 7), dk, 0.9, -1.4, 2.6, { sy: 1.5, rx: 0.5 }); }
    else { k.at(ball(2.6, 14, 10), col, 0, -2.4, 0, { sx: 0.72, sy: 1.1, sz: 1.08 }); for (let i = 0; i < 4; i++) k.at(new T.CapsuleGeometry(0.78, 2.4, 3, 8), dk, 0, -5.9 + Math.abs(i - 1.5) * 0.45, -1.9 + i * 1.27, { rx: (1.5 - i) * -0.1 }); k.at(new T.CapsuleGeometry(0.85, 1.7, 3, 8), dk, 0, -3, 3, { rx: -0.75 }); } return k.geo();
  }
  function shoeGeo(col, sole, plain) {   // 원점 = 발목, 앞 = +z
    const k = new Kit(), g = new T.SphereGeometry(1, 20, 14), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < -0.35) y = -0.35; const up = z < 0 ? 1.15 : 1.15 - 0.45 * z; y = y > 0 ? y * up : y; P.setXYZ(i, x * (1 - 0.1 * Math.max(0, -z)), y, z); } g.computeVertexNormals();
    k.at(g, col, 0, -3, 2, { sx: 3.9, sy: 4.4, sz: 7.4 }, col); const s = new T.CylinderGeometry(1, 1, 1.5, 24); k.at(s, sole, 0, -5, 2, { sx: 4.05, sz: 7.6 }); if (!plain) { k.at(tor(3.95, 0.25, 26, 5), '#8FA6D8', 0, -4.4, 2, { rx: PI / 2, sy: 1.9 }); for (let i = 0; i < 3; i++) k.at(cyl(0.32, 0.32, 3.6 - i * 0.3, 6), '#C9D2E8', 0, 0.75 - i * 0.62, 3.2 + i * 1.35, { rz: PI / 2 }); } k.at(cyl(3, 3.2, 3, 18), col, 0, -0.4, -0.6); return k.geo();
  }

  /* ---------- 자세 ---------- */
  const REST = () => ({ lean: 0, up: 0, roll: 0, twist: 0, hy: 0, yaw: 0, arms: [{ a: 2, o: 13, e: 12 }, { a: 2, o: 13, e: 12 }], legs: [{ h: 0, o: 3, k: 0, t: 0 }, { h: 0, o: 3, k: 0, t: 0 }], nod: 0, look: 0, tilt: 0, lag: 0, gnd: 1 });
  const P_ = o => Object.assign(REST(), o);
  function blend(a, b, t, o) { o = o || {}; for (const k in b) { const v = b[k]; if (typeof v === 'number') o[k] = lp(a[k] == null ? v : a[k], v, t); else if (Array.isArray(v)) { const p = a[k] || v, q = o[k] && o[k] !== v ? o[k] : []; o[k] = q; for (let i = 0; i < v.length; i++) q[i] = blend(p[i], v[i], t, q[i] && q[i] !== v[i] && q[i] !== p[i] ? q[i] : {}); } } return o; }
  const seq = (Q, t) => { let i = 0; while (i < Q.length - 1 && Q[i + 1][0] <= t) i++; const a = Q[i], b = Q[i + 1]; return b ? blend(a[1], b[1], ss((t - a[0]) / (b[0] - a[0]))) : a[1]; };
  // 달리기: ph 걸음 위상, A 세기, side 옆걸음
  function run(ph, A) { const p = REST(); [0, 1].forEach(i => { const q = ph + i * PI, s = Math.sin(q), c = Math.cos(q), L = p.legs[i], M = p.arms[i]; L.h = (38 * s + 9) * A; L.k = (14 + 62 * Math.pow(Math.max(0, Math.cos(q + 0.4)), 1.4)) * A; L.t = (-22 * Math.max(0, -s) + 10 * Math.max(0, s)) * A; L.o = 2.5; M.a = 6 - 38 * Math.sin(q - 0.15) * A; M.e = 12 + 58 * A; M.o = 13; }); p.lean = 11 * A; p.twist = 11 * Math.sin(ph) * A; p.roll = 2 * c2(ph) * A; p.up = 1.2 * Math.abs(Math.cos(ph)) * A; p.lag = Math.sin(2 * ph) * A; return p; }
  const c2 = Math.cos;
  function shuffle(ph, A, dir) { const p = REST(), s = Math.sin(ph); p.legs[0] = { h: 12, o: 12 + dir * 13 * s * A, k: 26 + 14 * Math.max(0, c2(ph)), t: 0 }; p.legs[1] = { h: 12, o: 12 - dir * 13 * s * A * -1, k: 26 + 14 * Math.max(0, -c2(ph)), t: 0 }; p.lean = 9; p.roll = -dir * 4; return p; }

  const v0 = [0, 0, 0];
  function ik(S, W, l1, l2, pole) {   // 두 마디: 어깨 S → 손목 W. 돌려주는 값 [팔꿈치, 손목]
    let d = [W[0] - S[0], W[1] - S[1], W[2] - S[2]], L = Math.hypot(...d) || 1; const m = clamp(L, Math.abs(l1 - l2) + 0.6, (l1 + l2) * 1.06); d = d.map(v => v / L); const f = Math.max(1, m / (l1 + l2 - 0.05)), a = l1 * f, b = l2 * f, x = clamp((a * a + m * m - b * b) / (2 * m), -a, a), h = Math.sqrt(Math.max(0, a * a - x * x)); const q = pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2]; let n = [pole[0] - q * d[0], pole[1] - q * d[1], pole[2] - q * d[2]]; const nl = Math.hypot(...n) || 1; n = n.map(v => v / nl);
    return [[0, 1, 2].map(i => S[i] + d[i] * x + n[i] * h), [0, 1, 2].map(i => S[i] + d[i] * m)];
  }

  /* ---------- 한 사람 ---------- */
  function norm(av) { const AV = root.GoAvatar, n = AV.normalize(av || {}), g = n.g === 'f' ? 'f' : 'm', has = (...a) => a.find(k => MAN[k]); return { g, hair: HAIR[n.hair] ? n.hair : g === 'f' ? 'h_bob' : 'h_short', top: has(n.top, 't_basic'), bot: has(n.bottom, 'b_jeans'), hat: n.hat, face: n.face, back: n.back }; }
  const bundles = new Map();
  // 옷·머리 묶음은 같은 차림이면 다시 씀
  async function bundle(L) {
    const key = JSON.stringify(L); if (bundles.has(key)) return bundles.get(key); const pr = build(L); bundles.set(key, pr); pr.catch(() => bundles.delete(key)); return pr;
  }
  let line = Promise.resolve(); const rest = () => new Promise(z => setTimeout(z, 0));   // v520 한 번에 한 사람, 한 부분씩 만들고 쉬어서 화면이 멈추지 않게
  function build(L) { const pr = Promise.all([part(L.top), part(L.bot)]).then(q => { const r = line.then(() => build1(L, q)); line = r.catch(() => {}); return r; }); return pr; }
  async function build1(L, [t, b]) {
    const o = { L }, skirt = !!b.m.skirt;
    const TX = [360, 0, 1352, 0, 2360], tv = (vi) => ({ q: t, k: 't' + vi, cx: TX[vi], kx: 10.6, y: v => { const c = t.m.c.t0; return c[5] + 6 + v * (c[3] * 2 - 10); } });
    // 몸통 (원점 = 엉덩이 높이)
    const yT = v => { const c = t.m.c.t0, Y = c[5] + 6 + v * (c[3] * 2 - 10); return (B.shoH - B.hipH) + 3.2 - (Y - 160) / 11.9; }; const TR = wrap(tv(0), tv(2), tv(4), 26, 512, 256, 1); o.torso = drum(TR, yT, 32, { sq: 0.84 }); o.torsoT = tex(TR.cv); o.waist = [TR.w[25], TR.zf[25], TR.zb[25]];
    await rest(); // 긴 옷(로브·가운)의 아랫자락
    const LG = L.top === 'tl_robe' ? 15 : L.top === 'tl_doctor' ? 12 : 0; if (LG) { const c = t.m.c.t0, y0 = c[5] + c[3] * 0.9, y1 = c[5] + c[3] * 2 - 5, cv = vi => ({ q: t, k: 't' + vi, cx: TX[vi], kx: 10.6, y: v => lp(y0, y1, v) }), R = wrap(cv(0), cv(2), cv(4), 9, 384, 128, 1); for (let i = 0; i < 9; i++) { const k = i / 8, w = TR.w[24] * (1.02 + 0.42 * ss(k * 1.5)); R.w[i] = w; R.zf[i] = TR.zf[24] * (1.04 + 0.62 * ss(k * 1.6)) + 0.3; R.zb[i] = TR.zb[24] * (1.04 + 0.62 * ss(k * 1.6)) - 0.3; } o.coat = { R, L: LG, y: yT(0.93), map: tex(R.cv) }; }
    // 팔
    const AY = [893, 928, 1100, 1262], arm = { q: t, k: 'a', cx: 0, kx: 11.6, y: v => lp(894, 1270, v) }, AR = wrap(arm, null, null, LR, 192, 128, 1); for (let i = 0; i < LR; i++) { AR.w[i] = Math.min(AR.w[i] * 0.94, 5.2); AR.zf[i] = AR.w[i]; AR.zb[i] = -AR.w[i]; } [0.52, 0.86, 0.97].forEach((q, i) => { AR.w[i] *= q; AR.zf[i] *= q; AR.zb[i] *= q; }); o.arm = AR; o.armT = tex(AR.cv); const kv = y => (y - 894) / 376; o.armK = [kv(934), kv(1100), kv(1262)]; o.hand = L.top === 'tl_armor' ? '#A9AEB8' : SKIN[L.g];
    await rest(); // 다리
    const LYs = { f: 1354, s: 1822, b: 2360 }, lv = s => { const c = b.m.c['l' + s], cx = b.m.lcx[s]; return { q: b, k: 'l' + s, cx: 0, kx: 11.4, y: v => lp(c[5] + 4, c[5] + c[3] * 2 - 14, v) }; }, LG2 = wrap(lv('f'), lv('s'), lv('b'), LR, 256, 192, 1); for (let i = 0; i < LR; i++) { const zr = (LG2.zf[i] - LG2.zb[i]) / 2 * 0.96, sx = lv('s'), r = i / (LR - 1); LG2.w[i] *= 0.95; const off = r > 0.75 ? 0 : 0; LG2.zf[i] = zr + off; LG2.zb[i] = -zr + off; } o.leg = LG2; o.legT = tex(LG2.cv); { const c = b.m.c.lf, y0 = c[5] + 4, y1 = c[5] + c[3] * 2 - 14, k = y => (y - y0) / (y1 - y0), bare = skirt || L.bot === 'bl_shorts'; o.legK = [k(945), k(bare ? 1172 : 1140), k(1362)]; }
    await rest(); // 엉덩이 / 치마
    const PXs = [360, 0, 1356, 0, 2360]; if (skirt) { const cv = vi => { const c = b.m.c['k' + vi]; return { q: b, k: 'k' + vi, cx: PXs[vi], kx: 10.6, y: v => c[5] + 4 + v * (c[3] * 2 - 8) }; }, R = wrap(cv(0), cv(2), cv(4), 12, 512, 192, 1); o.skirt = { R, L: L.bot === 'bl_denim' ? 15.6 : 17.4, map: tex(R.cv), pleat: L.bot !== 'bl_denim' }; const H1 = { w: [], x0: [], zf: [], zb: [], rows: 6 }; for (let i = 0; i < 6; i++) { const q = Math.sin(i / 5 * PI * 0.5); H1.w.push(9.6 - 1 * q * i / 5); H1.x0.push(0); H1.zf.push(6 - q * i / 5); H1.zb.push(-6.4 + q * i / 5); } o.pel = drum(H1, v => lp(3, -4, v), 20); o.pelC = '#23263C'; }
    else { const pv = vi => { const c = b.m.c['p' + vi]; return { q: b, k: 'p' + vi, cx: PXs[vi], kx: vi === 2 ? 12.6 : 12.1, y: v => c[5] + 5 + v * (c[3] * 2 - 8) }; }, R = wrap(pv(0), pv(2), pv(4), 12, 384, 96, 1); for (let i = 7; i < 12; i++) { const q = (i - 6) / 5; R.w[i] = lp(R.w[i], R.w[6] * (1 - 0.42 * q * q), 1); R.zf[i] *= 1 - 0.3 * q * q; R.zb[i] *= 1 - 0.3 * q * q; } o.pel = drum(R, v => 4.6 - v * 9.4, 28); o.pelT = tex(R.cv); }
    await rest(); // 신발
    const sc0 = b.m.c.ss, shv = { q: b, k: 'ss', cx: 0, kx: 1 }, mid = sc0 ? avg(shv, sc0[5] + sc0[3] * 0.7, sc0[5] + sc0[3] * 1.2, 0.35, 0.6) : '#FFFFFF', dark = parseInt(mid.slice(1, 3), 16) < 130, plain = L.bot === 'bl_hanbokp'; o.shoe = shoeGeo(dark ? mid : plain ? '#F4F1EA' : '#F7F9FF', dark ? '#F4F6FF' : plain ? '#E4DCCB' : '#DDE4F6', plain);
    o.hands = [handGeo(o.hand, false), handGeo(o.hand, true)];
    await rest(); // 머리
    const HS = HAIR[L.hair], hk = new Kit(), R = seeded(77 + L.hair.length * 13), col = HS.c[L.g]; const hatCover = L.hat === 'ht2_cap' || L.hat === 'ht2_beanie' || L.hat === 'ht2_wizard'; if (HS.b) HS.b(hk, col, R, L.g); if (hatCover) for (let i = 0; i < hk.p.length; i += 3) { const y = hk.p[i + 1]; if (y > 24) { const x = hk.p[i], z = hk.p[i + 2] - HC[2], lim = 1.2, e = Math.hypot(x / (HR[0] + lim), (y - HC[1]) / (HR[1] + lim), z / (HR[2] + lim)); if (e > 1) { hk.p[i] = x / e; hk.p[i + 1] = HC[1] + (y - HC[1]) / e; hk.p[i + 2] = HC[2] + z / e; } } }   // 모자를 쓰면 솟은 머리를 눌러 줌
    EAR(hk, L.g); o.hair = hk.geo(); o.tails = HS.tails ? HS.tails(col, R).map(t => ({ at: t.at, g: t.k.geo() })) : [];
    if (HAT[L.hat]) { const k = new Kit(); HAT[L.hat](k); o.hat = k.geo(); } const fa = L.face && faceAcc(L.face); if (fa) { o.fa = fa.k.geo(); o.gl = fa.gl; o.sun = fa.sun; }
    const ba = L.back && backAcc(L.back); if (ba) { if (ba.k) { o.back = ba.k.geo(); o.jet = ba.jet; } else { const q = await part(ba.wing[0]); o.wing = { q, a: ba.wing, map: tex(q.cv) }; } }
    return o;
  }
  /* 만들기: 그림을 받는 동안에도 g(자리)는 바로 쓸 수 있음 */
  function make(av) {
    const A = { g: new T.Group(), ok: false, tails: [], P: REST(), ex: 'n', blink: 2 + Math.random() * 2, bl: 0, t: Math.random() * 9 }; A.g.visible = false;
    A.done = man().then(() => { const L = norm(av); A.L = L; return bundle(L); }).then(o => { if (A.dead) return; dress(A, o); A.ok = true; A.g.visible = !A.hide; pose(A, A.P, 0); }).catch(e => { A.err = String(e && e.stack || e); console.warn('[3D 아바타]', A.err); });
    return A;
  }
  const warm = av => man().then(() => bundle(norm(av))).catch(() => {});   // 미리 받아 두기
  function dress(A, o) {
    const V = toon({ vertexColors: true }), g = A.g, add = (m, p) => { (p || g).add(m); return m; }; A.o = o; A.vm = V;
    A.chest = add(new T.Group()); A.pelv = add(new T.Group()); A.head = add(new T.Group());
    add(mesh(o.torso, toon({ map: o.torsoT })), A.chest); if (o.pelT) add(mesh(o.pel, toon({ map: o.pelT })), A.pelv); else add(mesh(o.pel, toon({ color: lin(o.pelC) })), A.pelv);
    A.arms = [0, 1].map(() => add(limbMesh(o.arm, o.armT))); A.legs = [0, 1].map(() => add(limbMesh(o.leg, o.legT)));
    A.hands = [0, 1].map(i => { const h = new T.Group(); h.matrixAutoUpdate = false; h.open = add(mesh(o.hands[0], V), h); h.grip = add(mesh(o.hands[1], V), h); h.grip.visible = false; if (i) { h.open.scale.x = h.grip.scale.x = 1; } return add(h); });
    A.feet = [0, 1].map(() => { const f = add(new T.Group()); add(mesh(o.shoe, V), f); return f; });
    A.faceM = toon({ map: faceTex(o.L.g, 'n') }); add(mesh(headGeo(), A.faceM), A.head); add(mesh(o.hair, V), A.head);
    const neck = mesh(cyl(3.9, 4.6, 8, 16), toon({ color: lin(SKD[o.L.g]).lerp(lin(SKIN[o.L.g]), 0.45) }), { ink: 0 }); neck.position.set(0, 31.2, -1.4); A.chest.add(neck);
    A.tails = o.tails.map(t => { const q = new T.Group(); q.position.set(...t.at); add(mesh(t.g, V), q); A.head.add(q); return { g: q, x: 0, z: 0, vx: 0, vz: 0 }; });
    if (o.hat) add(mesh(o.hat, V), A.head); if (o.fa) { add(mesh(o.fa, V, { ink: 0 }), A.head); const gm = o.sun ? new T.MeshPhongMaterial({ color: lin('#1C2748'), specular: lin('#9FC4FF'), shininess: 90 }) : new T.MeshBasicMaterial({ color: lin('#DDF2FF'), transparent: true, opacity: 0.22, depthWrite: false }); o.gl.forEach(q => { const m = new T.Mesh(new T.SphereGeometry(1, 20, 8, 0, TAU, 0, PI / 2), gm); m.position.set(q[0], q[1], q[2] - 0.2); m.rotation.set(PI / 2, 0, 0); const h = new T.Group(); h.add(m); m.scale.set(q[3], 0.8, q[4]); A.head.add(h); }); }
    if (o.back) add(mesh(o.back, V), A.chest); if (o.wing) { const [n, ax, ay, k] = o.wing.a, c = o.wing.q.m.c[0] || o.wing.q.m.c['0'], w = c[2] * 2, h = c[3] * 2, pg = new T.PlaneGeometry(1, 1, 8, 1), P = pg.attributes.position, U = pg.attributes.uv; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, v = 0.5 - P.getY(i), X = (c[4] + u * w - ax * 2) * k / 2 * 1.05, Y = -(c[5] + v * h - ay * 2) * k / 2 * 1.05; P.setXYZ(i, X, Y, -Math.pow(Math.max(0, X) / 40, 2) * 9); U.setXY(i, (c[0] + u * c[2]) / o.wing.q.w, 1 - (c[1] + v * c[3]) / o.wing.q.h); } pg.computeVertexNormals(); const wm = new T.MeshLambertMaterial({ map: o.wing.map, side: T.DoubleSide, transparent: n === 'ac_fairy', opacity: n === 'ac_fairy' ? 0.92 : 1, alphaTest: 0.4, emissive: lin('#FFFFFF'), emissiveMap: o.wing.map, emissiveIntensity: n === 'ac_fairy' ? 0.5 : 0.18 }); A.wings = [-1, 1].map(s => { const q = new T.Group(), m = new T.Mesh(pg, wm); m.scale.x = s; m.castShadow = true; q.add(m); q.position.set(s * 2, 20, -7); q.s = s; A.chest.add(q); return q; }); }
    const cloth = (S, y) => { const g0 = drum(S.R, v => y - v * S.L, 36, { cap: 0, sq: 0.95 }), m = mesh(g0, toon({ map: S.map, side: T.DoubleSide })); m.p0 = g0.attributes.position.array.slice(); m.S = S; m.y = y; add(m, A.pelv); return m; };
    if (o.skirt) A.skirt = cloth(o.skirt, 5.2); if (o.coat) { A.coat = cloth(o.coat, o.coat.y); }
    A.all = []; g.traverse(q => { if (q.isMesh) A.all.push(q); });
  }
  const m4 = () => new T.Matrix4();
  let M1, E1, Q1, V1;
  /* 자세 넣기. p.ik = [{ i, at:[x,y,z] (아바타 칸), w 세기, pole }] · p.grip = [0/1, 0/1] */
  function pose(A, p, dt) {
    A.P = p; if (!A.ok) return; if (!M1) { M1 = m4(); E1 = new T.Euler(); Q1 = new T.Quaternion(); V1 = new T.Vector3(); }
    const le = p.lean * D * 0.8, tw = (p.twist || 0) * D, ro = (p.roll || 0) * D, br = (p.up || 0) * 0.7;
    // 다리 → 엉덩이 높이
    const legs = p.legs.map((L, i) => { const sg = i ? 1 : -1, d = a => { const o = L.o * D, c = Math.cos(o); return [sg * Math.sin(o), -Math.cos(a * D) * c, Math.sin(a * D) * c]; }, h = [sg * B.hipS, 0, 0], u = d(L.h), v = d(L.h - L.k), K = h.map((x, j) => x + u[j] * B.thigh), N = K.map((x, j) => x + v[j] * B.shin); return { H: h, K, N, t: L.t + (L.h > 60 ? (L.h - L.k) * 0.8 : 0), i }; });
    const low = Math.min(...legs.map(l => l.N[1] - 5 * Math.max(0, Math.sin(-l.t * D)))) - B.ankle, hip = lp(B.hipH, -low, p.gnd == null ? 1 : p.gnd) + (p.hy || 0); legs.forEach(l => { l.H[1] += hip; l.K[1] += hip; l.N[1] += hip; });
    A.hip = hip; A.pelv.position.set(0, hip, 0); A.pelv.rotation.set(le * 0.3, tw * 0.25, ro * 0.5); A.chest.position.set(0, hip, 0); A.chest.rotation.set(le, tw, ro, 'ZXY'); A.chest.scale.set(1, 1 + br * 0.012, 1 + br * 0.01); A.chest.updateMatrix(); const C = A.chest.matrix;
    // 머리
    V1.set(0, B.chin - B.hipH - 0.6 + br, -0.4).applyMatrix4(C); A.head.position.copy(V1); A.head.rotation.set((p.nod || 0) * D + le * 0.35, tw * 0.35 + (p.look || 0) * D, ro * 0.5 + (p.tilt || 0) * D, 'YXZ');
    // 팔
    const J = A.J = []; p.arms.forEach((m, i) => { const sg = i ? 1 : -1, S = V1.set(sg * B.shoS, B.shoH - B.hipH + br - 0.8, -0.6).applyMatrix4(C).toArray(), d = (a, o) => V1.set(sg * Math.sin(o * D), -Math.cos(a * D) * Math.cos(o * D), Math.sin(a * D) * Math.cos(o * D)).transformDirection(C).toArray(), u = d(m.a, m.o), v = d(m.a + m.e, m.o * 0.25 + Math.max(0, m.o - 30) * (m.x == null ? 0.9 : m.x)); let E = S.map((x, j) => x + u[j] * B.upper), W = E.map((x, j) => x + v[j] * B.fore);
      const k = p.ik && p.ik.find(q => q.i === i && q.w > 0.001); if (k) { const at = k.at.map((x, j) => lp(W[j], x, k.w)), r = ik(S, at, B.upper, B.fore, k.pole || [E[0] - (S[0] + W[0]) / 2 + sg * 0.3, E[1] - (S[1] + W[1]) / 2 - 0.4, E[2] - (S[2] + W[2]) / 2 - 0.3]); E = r[0]; W = r[1]; } J.push({ S, E, W }); bendLimb(A.arms[i], S, E, W, A.o.armK, i);
      // 손
      const h = A.hands[i], e = A.arms[i].end, grip = p.grip && p.grip[i]; h.grip.visible = !!grip; h.open.visible = !grip; const f = [e[3], e[4], e[5]], T0 = [e[6], e[7], e[8]], X0 = [e[0], e[1], e[2]]; h.matrix.set(X0[0], -T0[0], f[0], W[0], X0[1], -T0[1], f[1], W[1], X0[2], -T0[2], f[2], W[2], 0, 0, 0, 1); if (!i) { const q = h.matrix.elements; if (!h.flip) { h.flip = 1; [h.open, h.grip].forEach(z => { z.scale.x = -1; }); } } h.matrixWorldNeedsUpdate = true; });
    legs.forEach((l, i) => { bendLimb(A.legs[i], l.H, l.K, l.N, A.o.legK, i); const f = A.feet[i], air = clamp((l.N[1] - B.ankle) / 3, 0, 1), sh = Math.atan2(l.N[2] - l.K[2], -(l.N[1] - l.K[1])); f.position.set(...l.N); f.rotation.set(-l.t * D - sh * lp(0.12, 0.55, air) * 1, (i ? 1 : -1) * 0.16, 0, 'YXZ'); }); A.K = legs;
    // 치마·긴 옷자락: 무릎이 밀면 따라 부풂
    [A.skirt, A.coat].forEach(m => { if (!m) return; const P = m.geometry.attributes.position, a = P.array, b = m.p0, n = P.count, S = m.S, kn = legs.map(l => [l.K[0], l.K[1] - hip, l.K[2]]), lag = (p.lag || 0) * 0.5 + (A.sw || 0), ws = A.wz || 0; for (let i = 0; i < n; i++) { const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2], v = (m.y - y) / S.L; let X = x * (1 + 0.05 * v), Z = z * (1 + 0.12 * v); const an = Math.atan2(x, z); if (S.pleat) { const q = 1 + 0.045 * v * Math.sin(an * 16); X *= q; Z *= q; } for (const q of kn) { const s = Math.max(0, 1 - Math.abs(x - q[0] * 0.9) / 11), f = q[2] > 0 ? Math.max(0, Math.cos(an)) : Math.max(0, -Math.cos(an)); const push = (Math.abs(q[2]) * 1.3 + (m === A.coat ? 3 : 0) * Math.min(1, Math.abs(q[2]) / 5)) * Math.min(1, v * 1.35) * s * f; Z += Math.sign(q[2]) * push * 0.95; } X += ws * v * v * 3; Z += lag * v * v * 1.6; a[i * 3] = X; a[i * 3 + 1] = y + v * v * 2.2 * clamp((legs[0].K[1] + legs[1].K[1]) / 2 - hip + 11, 0, 8) * 0.25; a[i * 3 + 2] = Z; } P.needsUpdate = true; m.geometry.computeVertexNormals(); const N = m.geometry.attributes.normal, sg = 36, rw = S.R.rows; for (let j = 0; j < rw; j++) { const a0 = j * (sg + 1), b0 = a0 + sg, X = N.getX(a0) + N.getX(b0), Y = N.getY(a0) + N.getY(b0), Z = N.getZ(a0) + N.getZ(b0), l = Math.hypot(X, Y, Z) || 1; N.setXYZ(a0, X / l, Y / l, Z / l); N.setXYZ(b0, X / l, Y / l, Z / l); } });
    live(A, dt || 0);
  }
  // 눈 깜빡임 · 묶은 머리 · 날개
  function live(A, dt) {
    A.t += dt; A.blink -= dt; if (A.blink < 0) A.blink = 2 + Math.random() * 3; const ex = A.blink < 0.12 && A.ex !== 'j' ? 'b' : A.ex; if (A.exNow !== ex) { A.exNow = ex; A.faceM.map = faceTex(A.L.g, ex); }
    const w = A.g.matrixWorld.elements, hx = w[12], hy = w[13] + A.head.position.y * A.g.scale.y, hz = w[14], sc = A.g.scale.y || 1; if (dt > 0) { const L = A.lh || [hx, hy, hz], c = Math.cos(A.g.rotation.y), s = Math.sin(A.g.rotation.y), vx = clamp((hx - L[0]) / dt / sc, -400, 400), vy = clamp((hy - L[1]) / dt / sc, -400, 400), vz = clamp((hz - L[2]) / dt / sc, -400, 400), fx = vx * c - vz * s, fz = vx * s + vz * c; A.lh = [hx, hy, hz]; A.fv = lp(A.fv || 0, fz, 0.2); A.sv = lp(A.sv || 0, fx, 0.2); A.vy = lp(A.vy || 0, vy, 0.3); A.sw = clamp(-A.fv * 0.022, -3, 3); A.wz = clamp(-A.sv * 0.02, -2, 2);
      const h = Math.min(dt, 0.033); A.tails.forEach(t => { const tx = clamp(fz * 0.0052, -0.9, 0.9) - A.head.rotation.x * 0.8 - (t.g.position.z < -10 ? Math.abs(vy) * 0.002 : 0), tz = clamp(-fx * 0.0052, -0.9, 0.9) - A.head.rotation.z * 0.8 + Math.sign(t.g.position.x) * clamp(-vy * 0.0035, 0, 0.9); t.vx += ((tx - t.x) * 130 - t.vx * 11) * h; t.vz += ((tz - t.z) * 130 - t.vz * 11) * h; t.x = clamp(t.x + t.vx * h, -1.1, 1.3); t.z = clamp(t.z + t.vz * h, -1.3, 1.3); t.g.rotation.set(t.x + Math.sin(A.t * 1.7) * 0.03, 0, t.z); }); }
    if (A.wings) { const f = Math.sin(A.t * (3 + Math.min(12, Math.abs(A.vy || 0) * 0.06))) * (0.16 + Math.min(0.4, Math.abs(A.vy || 0) * 0.002)); A.wings.forEach(q => { q.rotation.set(0, q.s * (0.5 + f), 0); }); }
  }
  /* ---------- v520 가벼운 모양 (멀리서 작게 보이는 경기: 축구) ----------
   * 색칠 모양(머리카락·손·신발)은 cell 칸 안의 점을 하나로 합치고, 그림을 입힌 모양(몸통·얼굴)은 줄을 하나씩 건너뜀. 한 번 만든 것은 다시 씀 */
  const slims = new WeakMap();
  function slim(g, cell) {
    let m = slims.get(g); if (!m) slims.set(g, m = {}); const id = g.grid ? 'g' : cell; if (m[id]) return m[id]; const I = g.index ? g.index.array : null; if (!I) return (m[id] = g); const o = new T.BufferGeometry(), J = [];
    if (g.grid) {
      const [n, seg] = g.grid, w = seg + 1, flip = I[1] === 1; Object.keys(g.attributes).forEach(k => o.setAttribute(k, g.attributes[k]));
      for (let j = 0; j < n - 1; j += 2) { const j1 = Math.min(n - 1, j + 2); for (let i = 0; i < seg; i += 2) { const i1 = Math.min(seg, i + 2), a = j * w + i, a1 = j * w + i1, b = j1 * w + i, b1 = j1 * w + i1; if (flip) J.push(a, a1, b, b, a1, b1); else J.push(a, b, a1, b, b1, a1); } }
      for (let i = (n - 1) * seg * 6; i < I.length; i++) J.push(I[i]);   // 위아래 뚜껑
    } else {
      const P = g.attributes.position, Q = g.attributes.normal, C = g.attributes.color, at = new Map(), to = new Uint32Array(P.count), S = [], q = v => Math.round(v / cell);
      for (let i = 0; i < P.count; i++) { const k = [q(P.getX(i)), q(P.getY(i)), q(P.getZ(i)), C ? Math.round((C.getX(i) + C.getY(i) + C.getZ(i)) * 1.4) : ''].join(); let v = at.get(k); if (v == null) { at.set(k, v = S.length); S.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); } const s = S[v]; s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3] += Q.getX(i); s[4] += Q.getY(i); s[5] += Q.getZ(i); if (C) { s[6] += C.getX(i); s[7] += C.getY(i); s[8] += C.getZ(i); } s[9]++; to[i] = v; }
      const p = [], nn = [], c = []; S.forEach(s => { const l = Math.hypot(s[3], s[4], s[5]) || 1; p.push(s[0] / s[9], s[1] / s[9], s[2] / s[9]); nn.push(s[3] / l, s[4] / l, s[5] / l); c.push(s[6] / s[9], s[7] / s[9], s[8] / s[9]); });
      const seen = new Set(); for (let i = 0; i < I.length; i += 3) { const a = to[I[i]], b = to[I[i + 1]], d = to[I[i + 2]]; if (a === b || b === d || a === d) continue; const k = a < b && a < d ? a + ',' + b + ',' + d : b < a && b < d ? b + ',' + d + ',' + a : d + ',' + a + ',' + b; if (seen.has(k)) continue; seen.add(k); J.push(a, b, d); }
      o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); if (C) o.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    }
    o.setIndex(J); return (m[id] = o);
  }
  // 손목 자리와 방향 (칸 좌표) → 라켓 등
  const wrist = (A, i) => A.J && A.J[i];
  function dispose(A) { A.dead = true; if (A.g.parent) A.g.parent.remove(A.g); if (A.all) A.all.forEach(m => { if (m.material !== inkM && m.material && m.material.dispose) m.material.dispose(); }); if (A.arms) A.arms.concat(A.legs, [A.skirt, A.coat].filter(Boolean)).forEach(m => m.geometry.dispose()); }

  root.GoAvatar3D = { init, make, warm, pose, dispose, wrist, REST, P: P_, blend, seq, run, shuffle, ik, toon, ink, mesh, Kit, ball, cyl, tor, lin, uPx, uRim, uRimK, B, lp, clamp, ss, seeded, HAIR, HAT, bundles, slim, faceTex, mem: L => bundles.get(JSON.stringify(L)), norm };
})(window);
