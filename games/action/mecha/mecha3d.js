/*
 * 메카 대전 — 3D 화면
 *  - 게임 규칙·판정·온라인은 game.js 그대로. 이 파일은 "보이는 것"만 3D 로 그려서 game.js 의 캔버스에 얹음
 *  - 자리: 경기장 (x, y) 1200×675 → 3D (x-600, 높이, y-337.5). 바위 5개와 벽의 자리·크기는 game.js 의 ROCKS · M 과 같아야 함
 *  - 전장 = m3/ nN.webp(가까운 땅) fN.webp(먼 땅) hN.png(높이) pN.json(나무·바위 자리). 만드는 도구 = gogo-work 작업도구/메카3D/bake.py
 *  - 로봇 = robots3d.js (코드로 만듦). 3D 도구(three.js)는 Skillcom Fight 의 vendor 를 같이 씀
 *  - v443 스킬 36개의 효과 = skills3d.js (여기서 불러 씀)
 *  - 느리면 저절로 가볍게(선명도·그림자 → 그림자 끔), 그래도 느리거나 3D 가 안 되면 예전 2D 그림
 */
(function () {
  'use strict';
  const DIR = 'games/action/mecha/m3/', VEN = 'games/action/scfight/vendor/', V = 443;
  const W = 960, H = 540, AW = 1200, AH = 675, WL = -13, TAU = Math.PI * 2, HP = Math.PI / 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, ss = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), rnd = (a, b) => a + Math.random() * (b - a);
  const TEAM = ['#FF6B70', '#5B8CFF'];
  const S = { state: 'none', lv: 0, theme: 1, names: [null, '초록 계곡', '붉은 협곡', '눈 덮인 산'] };
  let T, R, cv, scene, cam, sun, hemi, sky, lights = [], loadP = null, Bots, G = null, tD, tDn;
  const uT = { value: 0 }, worlds = {};
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); });
  const wx = x => x - AW / 2, wz = y => y - AH / 2;
  const ROCKS = [[375, 188, 38], [825, 488, 38], [600, 338, 30], [238, 512, 26], [962, 162, 26]];
  const seeded = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---------- 전장마다 빛·하늘·색 ---------- */
  const TH = [null,
    { sun: 0xFFF0D2, si: 2.5, dir: [-0.52, 0.72, 0.36], sky: ['#3F82CC', '#BFDDEE'], up: 0xCFE4FF, dn: 0x6E7A42, hi: 0.62, fog: 0xB9D6E4, rock: ['#8B877C', '#B9B4A4'], top: '#6E9440', topK: 0.62, dust: '#C9B38A', leaf: ['#5E9A35', '#8CBF4A'], water: '#2C7F86', grass: 3400, gh: 11, air: 'pollen' },
    { sun: 0xFFE0B4, si: 2.7, dir: [-0.58, 0.62, 0.38], sky: ['#4B86B8', '#F3D9B4'], up: 0xFFE8CC, dn: 0xA8683C, hi: 0.55, fog: 0xEBCDA6, rock: ['#A5583A', '#DB9A66'], top: '#E2AC74', topK: 0.5, dust: '#E0B078', leaf: ['#A79A52', '#C9B56A'], grass: 900, gh: 10, air: 'dust' },
    { sun: 0xFFF3E4, si: 2.15, dir: [-0.6, 0.6, 0.34], sky: ['#5E93CE', '#DCE9F6'], up: 0xD4E4FF, dn: 0x9DB2CC, hi: 0.62, fog: 0xD3E2F0, rock: ['#6E7788', '#A2ACBC'], top: '#F4F8FF', topK: 0.34, dust: '#F2F7FF', leaf: ['#FFFFFF', '#E6F0FF'], water: '#9CCBEA', ice: 1, grass: 420, gh: 9, air: 'snow' }];
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const tex = (n, srgb, rep) => new Promise((ok, no) => new T.TextureLoader().load(DIR + n + '?v=' + V, t => { if (srgb) t.encoding = T.sRGBEncoding; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; ok(t); }, undefined, no));
  function canvasTex(w, h, fn, srgb) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }

  /* ---------- 땅 ---------- */
  function readH(im) {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data, iw = im.width;
    const get = (y0, w, h) => { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y + y0) * iw + x) * 4; o[y * w + x] = (d[i] * 256 + d[i + 1]) / 65535 * 1100 - 100; } return o; };
    return { n: get(0, 385, 289), f: get(289, 131, 131) };
  }
  const gh = (x, z) => { const w = worlds[S.theme]; if (!w || !w.h) return 0; const u = clamp((x + 960) / 5, 0, 383.99), v = clamp((z + 820) / 5, 0, 287.99), i = u | 0, j = v | 0, a = u - i, b = v - j, n = w.h.n, k = j * 385 + i; return (n[k] * (1 - a) + n[k + 1] * a) * (1 - b) + (n[k + 385] * (1 - a) + n[k + 386] * a) * b; };
  function landGeo(h, w, d, x0, z0, st, sink) {
    const g = new T.BufferGeometry(), p = new Float32Array(w * d * 3), uv = new Float32Array(w * d * 2), ix = [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const k = j * w + i, x = x0 + i * st, z = z0 + j * st; p[k * 3] = x; p[k * 3 + 1] = h[k] - (sink && Math.abs(x) < 930 && z > -790 && z < 590 ? 16 : 0); p[k * 3 + 2] = z; uv[k * 2] = i / (w - 1); uv[k * 2 + 1] = 1 - j / (d - 1); if (i < w - 1 && j < d - 1) ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  function tiles(geo, w, d, n, mat, g, sh) {   // 땅을 네모 조각으로 나눠 보이는 조각만 그림 (꼭짓점은 같이 씀)
    const p = geo.attributes.position, tmpV = new T.Vector3(); for (let z0 = 0; z0 < d - 1; z0 += n) for (let x0 = 0; x0 < w - 1; x0 += n) {
      const x1 = Math.min(w - 1, x0 + n), z1 = Math.min(d - 1, z0 + n), ix = []; for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const a = z * w + x, b = a + 1, c = a + w, e = c + 1; ix.push(a, c, b, b, c, e); }
      const o = new T.BufferGeometry(); Object.keys(geo.attributes).forEach(k => o.setAttribute(k, geo.attributes[k])); o.setIndex(ix); const bx = new T.Box3(); for (let z = z0; z <= z1; z += 2) for (let x = x0; x <= x1; x += 2) bx.expandByPoint(tmpV.fromBufferAttribute(p, z * w + x)); o.boundingSphere = bx.getBoundingSphere(new T.Sphere()); o.boundingSphere.radius += 12; const m = new T.Mesh(o, mat); m.receiveShadow = !!sh; g.add(m);
    }
  }
  function landMat(map, k) {
    const m = new T.MeshLambertMaterial({map  });
    m.onBeforeCompile = s => {
      s.uniforms.uD = { value: tD }; s.uniforms.uN = { value: tDn }; s.vertexShader = 'varying vec2 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz;');
      s.fragmentShader = 'varying vec2 vQ; uniform sampler2D uD, uN;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float dA = texture2D(uD, vQ / 210.).r, dB = texture2D(uD, vQ.yx / 77. + .31).r; diffuseColor.rgb *= mix(1., (dA + dB) * 1.02, ${k.toFixed(2)});`)
        .replace('#include <normal_fragment_maps>', `vec2 q1 = texture2D(uN, vQ / 210.).xy * 2. - 1., q2 = texture2D(uN, vQ.yx / 77. + .31).yx * 2. - 1.; vec2 qq = (q1 + q2) * ${k.toFixed(2)}; normal = normalize(normal + (viewMatrix * vec4(qq.x, 0., -qq.y, 0.)).xyz);`);
    }; m.customProgramCacheKey = () => 'land' + k; return m;
  }

  /* ---------- 바위 ---------- */
  function boulder(seed, det, flat) {   // 공을 여러 평면으로 깎아 만든 자연스러운 바위 (반지름 1)
    const r = seeded(seed), g = new T.IcosahedronGeometry(1, det), p = g.attributes.position, pl = []; for (let i = 0; i < 15; i++) { const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z); pl.push([q * Math.cos(a), z, q * Math.sin(a), 0.72 + r() * 0.24]); }
    const mp = new Map(), idx = [], pos = []; const ph = [r() * 9, r() * 9, r() * 9];
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const key = Math.round(x * 5e3) + ',' + Math.round(y * 5e3) + ',' + Math.round(z * 5e3); let j = mp.get(key);
      if (j == null) { let k = 1.06; pl.forEach(q => { const d = x * q[0] + y * q[1] + z * q[2]; if (d > 0.05) k = Math.min(k, q[3] / d); }); k += (Math.sin(x * 7 + ph[0]) * Math.sin(y * 6 + ph[1]) * Math.sin(z * 7 + ph[2])) * 0.05 + Math.sin(x * 19 + y * 23 + ph[0]) * Math.sin(z * 21 + ph[1]) * 0.014; j = pos.length / 3; mp.set(key, j); pos.push(x * k, y * k * (flat || 0.9), z * k); }
      idx.push(j);
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
  }
  function rockMat(th) {   // 세 방향에서 무늬를 입히고 윗면에 이끼·모래·눈
    const m = new T.MeshLambertMaterial({ });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uD: { value: tD }, uA: { value: lin(th.rock[0]) }, uB: { value: lin(th.rock[1]) }, uC: { value: lin(th.top) }, uK: { value: th.topK } });
      s.vertexShader = 'varying vec3 vP, vNw;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wq = vec4(transformed, 1.); vec3 nq = objectNormal;
        #ifdef USE_INSTANCING
        wq = instanceMatrix * wq; nq = mat3(instanceMatrix) * nq;
        #endif
        vP = (modelMatrix * wq).xyz; vNw = normalize(mat3(modelMatrix) * nq);`);
      s.fragmentShader = 'varying vec3 vP, vNw; uniform sampler2D uD; uniform vec3 uA, uB, uC; uniform float uK; float tri(float f){ vec3 a = abs(vNw); a /= a.x + a.y + a.z; return texture2D(uD, vP.zy * f).r * a.x + texture2D(uD, vP.xz * f).r * a.y + texture2D(uD, vP.xy * f).r * a.z; }\n'
        + s.fragmentShader.replace('#include <map_fragment>', `float t1 = tri(.011), t2 = tri(.043); float rk = clamp((t1 * .6 + t2 * .6 - .6) * 2.4 + .5, 0., 1.); diffuseColor.rgb = mix(uA, uB, rk) * (.72 + .5 * t2);
          float up = smoothstep(uK, uK + .16, vNw.y + (t2 - .5) * .7 + (t1 - .5) * .5); diffuseColor.rgb = mix(diffuseColor.rgb, uC * (.7 + .6 * t2), up);`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + vec3(dFdx(t2), dFdy(t2), 0.) * -1.6);');
    }; m.customProgramCacheKey = () => 'rock'; return m;
  }

  /* ---------- 나무·풀 ---------- */
  function sway(m, amt, key) { m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float ph = instanceMatrix[3].x * .021 + instanceMatrix[3].z * .017; float a = (sin(uT * 1.5 + ph) + .5 * sin(uT * 3.7 + ph * 2.3 + position.x * .2)) * ${amt.toFixed(4)} * max(0., position.y); transformed.x += a; transformed.z += a * .5; }
      #endif`); if (key === 'g') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;'); }; m.customProgramCacheKey = () => 'sway' + key; return m; }   // 풀은 뒷면도 땅과 같은 밝기로
  function leafTex(kind) {
    return canvasTex(128, 128, g => {
      const r = seeded(kind === 'pine' ? 5 : 3); g.translate(64, 64);
      if (kind === 'pine') { g.translate(0, 60); g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const y = -i * 4.4, w = 46 * (1 - i / 29); [-1, 1].forEach(q => { for (let j = 0; j < 3; j++) { g.strokeStyle = ['#1F4A3A', '#2C6148', '#3C7756'][(r() * 3) | 0]; g.lineWidth = 4; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(q * w * 0.5, y - 4, q * w * (0.8 + r() * 0.25), y + 6 + r() * 8); g.stroke(); } }); } for (let i = 0; i < 24; i++) { const y = -i * 4.6, w = 40 * (1 - i / 27); g.fillStyle = 'rgba(244,249,255,.95)'; g.beginPath(); g.ellipse((r() - 0.5) * w * 1.3, y - 1, w * 0.42 + 3, 3.6, (r() - 0.5) * 0.5, 0, TAU); g.fill(); } return; }
      for (let i = 0; i < 95; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 50, x = Math.cos(a) * d, y = Math.sin(a) * d, v = 150 + r() * 105 | 0; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, 10, 5, 0, 0, TAU); g.fill(); g.restore(); }
    }, true);
  }
  function cards(list) {   // [가운데 x,y,z, 크기 w,h, 방향 법선, 돌림] → 한 덩어리. 빛은 둥근 나무처럼 받게 법선을 바깥으로
    const p = [], n = [], uv = [], c = []; const q = new T.Quaternion(), v = new T.Vector3(), Z = new T.Vector3(0, 0, 1);
    list.forEach(o => { if (o.q) q.copy(o.q); else q.setFromUnitVectors(Z, o.n).multiply(new T.Quaternion().setFromAxisAngle(Z, o.r || 0)); [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(k => { v.set(k[0] * o.w / 2, k[1] * o.h / 2 + (o.oy || 0), 0).applyQuaternion(q); p.push(o.x + v.x, o.y + v.y, o.z + v.z); n.push(o.N.x, o.N.y, o.N.z); uv.push(k[0] / 2 + 0.5, k[1] / 2 + 0.5); c.push(o.c, o.c, o.c); }); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
  }
  function crown(seed, n, blobs, size) {
    const r = seeded(seed), L = []; for (let i = 0; i < n; i++) { const b = blobs[i % blobs.length], z = r() * 2 - 0.75, a = r() * TAU, q = Math.sqrt(Math.max(0.02, 1 - clamp(z, -1, 1) ** 2)), N = new T.Vector3(q * Math.cos(a), clamp(z, -1, 1), q * Math.sin(a)), d = b[3] * (0.72 + r() * 0.3); const f = new T.Vector3(N.x + (r() - 0.5) * 1.1, N.y + (r() - 0.5) * 1.1 + 0.25, N.z + (r() - 0.5) * 1.1).normalize(); L.push({ x: b[0] + N.x * d, y: b[1] + N.y * d * 0.85, z: b[2] + N.z * d, w: size * (0.8 + r() * 0.5), h: size * (0.8 + r() * 0.5), n: f, r: r() * TAU, N: new T.Vector3(N.x, N.y * 0.8 + 0.45, N.z).normalize(), c: 0.62 + 0.38 * clamp((N.y + 1) / 1.7, 0, 1) }); }
    return cards(L);
  }
  function pineCrown(seed, tiers, h, r0) {
    const r = seeded(seed), L = []; for (let i = 0; i < tiers; i++) { const k = i / tiers, y = h * (0.16 + 0.8 * k), R0 = r0 * (1 - k * 0.86), m = Math.round(9 - 4 * k); for (let j = 0; j < m; j++) { const a = (j + r() * 0.5 + i * 0.4) / m * TAU, dr = 1.95 + r() * 0.12, q = new T.Quaternion().setFromEuler(new T.Euler(0, a, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(dr - Math.PI, 0, 0))); q.multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI - 0.25, 0, 0))); L.push({ x: 0, y, z: 0, w: R0 * 1.15, h: R0 * 1.25, oy: R0 * 0.6, q, N: new T.Vector3(Math.sin(a) * 0.7, 0.75, Math.cos(a) * 0.7).normalize(), c: 0.6 + 0.4 * k }); } }
    return cards(L);
  }
  function buildProps(w, th, P) {
    const g = w.g, kit = () => new Bots.Kit(), stdM = new T.MeshLambertMaterial({vertexColors: true  }), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), r = seeded(77), col = new T.Color();
    const rm = rockMat(th), put = (geo, mat, list, tint, shadow) => {   // 구역(칸)마다 따로 묶어 화면·그림자 밖 구역은 아예 안 그림 (노트북에서 가장 크게 빨라진 부분)
      if (!list.length) return null; const cell = new Map(), out = [], gb = geo.boundingSphere || (geo.computeBoundingSphere(), geo.boundingSphere); list.forEach(q => { const k = Math.floor(q.x / 260) + ',' + Math.floor(q.z / 260); (cell.get(k) || cell.set(k, []).get(k)).push(q); });
      cell.forEach(L => {
        const g1 = new T.BufferGeometry(); Object.keys(geo.attributes).forEach(k => g1.setAttribute(k, geo.attributes[k])); if (geo.index) g1.setIndex(geo.index); const bx = new T.Box3(), im = new T.InstancedMesh(g1, mat, L.length); let rs = 0;
        L.forEach((q, i) => { im.setMatrixAt(i, M.compose(new T.Vector3(q.x, q.y, q.z), Q.setFromEuler(E.set(q.rx || 0, q.a, q.rz || 0)), new T.Vector3(q.s * (q.kx || 1), q.s * (q.ky || 1), q.s))); if (tint) im.setColorAt(i, tint(q, i, col)); bx.expandByPoint(new T.Vector3(q.x, q.y, q.z)); rs = Math.max(rs, q.s * Math.max(1, q.kx || 1, q.ky || 1)); });
        const sp = g1.boundingSphere = bx.getBoundingSphere(new T.Sphere()); sp.radius += (gb.center.length() + gb.radius) * rs * 1.1 + 4; im.castShadow = shadow !== 0; im.receiveShadow = true; im.frustumCulled = true; im.n0 = L.length; g.add(im); out.push(im);
      }); return out; };
    const at = (k, o) => P.filter(q => q[0] === k).map(q => Object.assign({ x: q[1], z: q[2], s: q[3], a: q[4], y: hAt(w, q[1], q[2]) }, o && o(q)));
    // 부딪히는 바위 5개: 땅에 닿는 크기 = 판정 반지름
    w.rocks = ROCKS.map(([x, y, rr], i) => { const m = new T.Mesh(boulder(31 + i * 7, 16, 1.02), rm); m.scale.set(rr * 1.03, rr * (1.18 + (i % 3) * 0.16), rr * 1.03); m.rotation.y = i * 1.7; m.position.set(wx(x), hAt(w, wx(x), wz(y)) + rr * 0.32, wz(y)); m.castShadow = m.receiveShadow = true; g.add(m); return m; });
    const peb = []; ROCKS.forEach(([x, y, rr]) => { for (let i = 0; i < 9; i++) { const a = r() * TAU, d = rr * (1 + r() * 0.35), X = wx(x) + Math.cos(a) * d, Z = wz(y) + Math.sin(a) * d; peb.push({ x: X, z: Z, y: hAt(w, X, Z), s: 2.4 + r() * 5, a: r() * 6 }); } });
    for (let i = 0; i < 110; i++) { const X = rnd2(r, -590, 590), Z = rnd2(r, -325, 325); peb.push({ x: X, z: Z, y: hAt(w, X, Z) - 0.4, s: 0.9 + r() * r() * 3.2, a: r() * 6 }); }
    const b1 = boulder(5, 7, 0.8), b2 = boulder(12, 7, 1.25), b3 = boulder(9, 3, 0.7);
    put(b1, rm, at(1, q => ({ s: q[3] * 21, ky: 0.95 })).map(q => (q.y += q.s * 0.3, q))); put(b2, rm, at(2, q => ({ s: q[3] * 18 })).map(q => (q.y += q.s * 0.45, q)));
    put(b3, rm, peb.concat(at(4, q => ({ s: q[3] * 8 }))), null, 0);
    const lt = leafTex('leaf'), fol = (tx, key, amt) => sway(new T.MeshLambertMaterial({map: tx, vertexColors: true, alphaTest: 0.42, side: T.DoubleSide  }), amt, key), dep = tx => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tx, alphaTest: 0.42 });
    const LA = lin(th.leaf[0]), LB = lin(th.leaf[1]), tint = (q, i, c) => c.copy(LA).lerp(LB, r()); const f1 = fol(lt, 'l', 0.0016); w.trees = [];
    const tree = (geoT, geoL, mat, tx, list, ti) => { const a = put(geoT, stdM, list), b = put(geoL, mat, list, ti); if (b) { const dm = dep(tx); b.forEach(m => { m.customDepthMaterial = dm; }); w.trees.push(...a, ...b); } };
    const bush = crown(41, 26, [[0, 5, 0, 8], [6, 4, 3, 6], [-6, 4, -2, 6]], 9);
    if (S.th(w.n) === 1) {
      const t1 = kit(); t1.h([[0, -3, 0], [1.5, 14, 1], [-1, 30, 0], [0, 46, 1]], 5, 2, '#6B4E34', 's'); t1.h([[0, 26, 0], [8, 36, 3], [15, 46, 5]], 2, 0.8, '#6B4E34', 's'); t1.h([[0, 24, 0], [-8, 35, -4], [-13, 43, -6]], 2, 0.8, '#5C422C', 's');
      const t2 = kit(); t2.h([[0, -3, 0], [-1, 20, 1], [1, 44, 0], [0, 64, 0]], 3, 1.2, '#D8D2C0', 's');
      tree(t1.geo(), crown(11, 74, [[0, 58, 0, 19], [14, 48, 5, 13], [-13, 47, -6, 13], [2, 44, 13, 12], [0, 70, -3, 12]], 17), f1, lt, at(10), tint); tree(t2.geo(), crown(17, 52, [[0, 46, 0, 11], [0, 60, 0, 11], [2, 74, 0, 8], [-3, 36, 3, 8]], 14), f1, lt, at(11), (q, i, c) => c.copy(LB).lerp(LA, r() * 0.5));
      put(bush, f1, at(3), tint, 0);
    } else if (S.th(w.n) === 2) {
      const c1 = kit(), gc = '#5E8A4A', cg = (pts, a, b) => c1.h(pts, a, b, gc, 'p', { n: 10, seg: 10 }); cg([[0, -3, 0], [0, 20, 0], [0, 44, 0], [0, 51, 0]], 6, 4.4); c1.s(4.4, 0, 51, 0, gc, 'p'); cg([[0, 20, 0], [9, 21, 0], [13, 27, 0], [13, 40, 0]], 3.4, 3.1); c1.s(3.1, 13, 40, 0, gc, 'p'); cg([[0, 27, 0], [-8, 28, 1], [-11, 33, 1], [-11, 42, 1]], 3, 2.7); c1.s(2.7, -11, 42, 1, gc, 'p'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c1.c(0.4, 0.5, 48, Math.cos(a) * 5.2, 24, Math.sin(a) * 5.2, '#86AE66', 'p', { n: 4 }); }
      const d1 = kit(); d1.h([[0, -2, 0], [2, 12, 0], [-1, 26, 2], [3, 38, 1]], 3, 1, '#7A5C44', 's'); [[14, 12, 32, 4], [10, -13, 27, 2], [20, 11, 42, -8], [18, -8, 38, -9]].forEach(q => d1.h([[0, q[0], 1], [q[1] * 0.5, q[0] + 8, q[3] * 0.5], [q[1], q[2], q[3]]], 1.5, 0.3, '#8A6A50', 's'));
      put(c1.geo(), stdM, at(20)); put(d1.geo(), stdM, at(21)); put(bush, f1, at(3, q => ({ s: q[3] * 0.75 })), tint, 0);
    } else {
      const pt = leafTex('pine'), f2 = fol(pt, 'l', 0.0009), t1 = kit(); t1.h([[0, -4, 0], [0, 30, 0], [0, 84, 0]], 4, 0.8, '#57443A', 's'); const white = (q, i, c) => c.setScalar(0.82 + r() * 0.24);
      tree(t1.geo(), pineCrown(3, 10, 92, 34), f2, pt, at(30), white); const t2 = kit(); t2.h([[0, -4, 0], [0, 20, 0], [0, 52, 0]], 3, 0.6, '#57443A', 's'); tree(t2.geo(), pineCrown(8, 7, 58, 24), f2, pt, at(31), white); put(pineCrown(14, 3, 14, 15), f2, at(3), white, 0);
    }
    // 풀: 땅 색을 읽어 같은 빛깔로
    const c = document.createElement('canvas'); c.width = 480; c.height = 360; const cg2 = c.getContext('2d', { willReadFrequently: true }); cg2.drawImage(w.im, 0, 0, 480, 360); const px = cg2.getImageData(0, 0, 480, 360).data; w.px = px;
    const gp = [], gn = [], gc2 = []; const rr = seeded(8); for (let i = 0; i < 8; i++) { const a = rr() * TAU, d = rr() * 3.4, x = Math.cos(a) * d, z = Math.sin(a) * d, b = rr() * TAU, l = th.gh * (0.55 + rr() * 0.6), wd = 0.75, lx = (rr() - 0.5) * 6, lz = (rr() - 0.5) * 6, cx = Math.cos(b) * wd, cz = Math.sin(b) * wd; [[x - cx, 0, z - cz, 0.62], [x + cx, 0, z + cz, 0.62], [x + lx, l, z + lz, 1.28]].forEach(q => { gp.push(q[0], q[1], q[2]); gn.push(0, 1, 0); gc2.push(q[3], q[3], q[3]); }); }
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(gp, 3)); gg.setAttribute('normal', new T.Float32BufferAttribute(gn, 3)); gg.setAttribute('color', new T.Float32BufferAttribute(gc2, 3));
    const gl = []; for (let i = 0; i < 40000 && gl.length < th.grass; i++) { const X = rnd2(r, -900, 900), Z = rnd2(r, -640, 470), q = pixAt(px, X, Z), y = hAt(w, X, Z); if (y < WL + 5 || ROCKS.some(k => Math.hypot(X - wx(k[0]), Z - wz(k[1])) < k[2] * 1.02)) continue; const ins = Math.abs(X) < 590 && Math.abs(Z) < 326; if (w.n === 1 && q[1] < q[0] * 1.12) continue; if (ins && r() < 0.35) continue; gl.push({ x: X, z: Z, y: y - 0.5, s: (0.6 + r() * 0.75) * (ins ? 0.72 : 1.1), a: r() * 6, q }); }
    const gm = sway(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide  }), 0.02, 'g'); const dry = lin(w.n === 2 ? '#C9A860' : '#A89878');
    w.grass = put(gg, gm, gl, (q, i, o) => { if (w.n === 1) { o.setRGB(q.q[0] / 255, q.q[1] / 255, q.q[2] / 255).convertSRGBToLinear(); return o.multiplyScalar(1.25); } return o.copy(dry).multiplyScalar(0.7 + r() * 0.5); }, 0);
  }
  const rnd2 = (r, a, b) => a + r() * (b - a);
  const pixAt = (px, x, z) => { const i = (clamp((z + 820) / 4, 0, 359) | 0) * 480 + (clamp((x + 960) / 4, 0, 479) | 0); return [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]; };
  const hAt = (w, x, z) => { if (Math.abs(x) < 958 && z > -818 && z < 618) { const s = S.theme; S.theme = w.n; const v = gh(x, z); S.theme = s; return v; } const i = clamp(Math.round((x + 2600) / 40), 0, 130), j = clamp(Math.round((z + 2600) / 40), 0, 130); return w.h.f[j * 131 + i] - 3; };
  S.th = n => n;

  function waterMesh(w, th) {
    const d = new Uint8Array(385 * 289 * 4); for (let i = 0; i < 385 * 289; i++) { const j = 288 - ((i / 385) | 0), k = j * 385 + i % 385; d[i * 4] = clamp((WL - w.h.n[k]) * 14 + 40, 0, 255); d[i * 4 + 3] = 255; }
    const dt = new T.DataTexture(d, 385, 289, T.RGBAFormat); dt.minFilter = dt.magFilter = T.LinearFilter; dt.needsUpdate = true;
    const g = new T.PlaneGeometry(1920, 1440); g.rotateX(-HP); g.translate(0, WL, -100);
    const m = new T.MeshStandardMaterial({ color: lin(th.water), roughness: th.ice ? 0.22 : 0.09, metalness: 0.05, transparent: true, envMapIntensity: 1.1 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT, uN: { value: tDn }, uD: { value: tD }, uS: { value: dt } }); s.vertexShader = 'varying vec2 vQ, vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz; vS = uv;');
      s.fragmentShader = 'varying vec2 vQ, vS; uniform float uT; uniform sampler2D uN, uD, uS;\n' + s.fragmentShader.replace('#include <map_fragment>', th.ice ? 'float dp = (texture2D(uS, vS).r * 255. - 40.) / 14.; if (dp < -.3) discard; float ck = texture2D(uD, vQ / 260.).r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92,.97,1.), smoothstep(.5, .8, ck) * .7 + smoothstep(3., 0., dp) * .5); diffuseColor.a = .94;'
        : 'float dp = (texture2D(uS, vS).r * 255. - 40.) / 14.; if (dp < -.6) discard; float fm = texture2D(uD, vQ / 60. + vec2(uT * .05, 0.)).r + texture2D(uD, vQ / 41. - vec2(uT * .04, uT * .02)).r; float fo = smoothstep(1.05, 1.35, fm + smoothstep(3.4, 0., dp) * .75); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .45, smoothstep(2., 13., dp)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93), fo * smoothstep(7., 1., dp)); diffuseColor.a = smoothstep(-.4, 5., dp) * .5 + .4;')
        .replace('#include <normal_fragment_maps>', `vec2 w1 = texture2D(uN, vQ / 120. + vec2(uT * .03, uT * .012) * ${th.ice ? '0.' : '1.'}).xy * 2. - 1., w2 = texture2D(uN, vQ.yx / 83. - vec2(uT * .022, uT * .03) * ${th.ice ? '0.' : '1.'}).xy * 2. - 1.; normal = normalize(normal + (viewMatrix * vec4((w1 + w2).x, 0., (w1 + w2).y, 0.)).xyz * ${th.ice ? '.06' : '.32'});`); };
    m.customProgramCacheKey = () => 'water' + (th.ice ? 1 : 0); const o = new T.Mesh(g, m); o.receiveShadow = true; o.renderOrder = -2; return o;
  }
  function loadTheme(n) {
    if (worlds[n]) return worlds[n].p; const w = worlds[n] = { n, g: new T.Group() }; w.g.visible = false;
    w.p = Promise.all([tex('n' + n + '.webp', true), tex('f' + n + '.webp', true), new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = DIR + 'h' + n + '.png?v=' + V; }), fetch(DIR + 'p' + n + '.json?v=' + V).then(r => r.json())]).then(([a, b, h, P]) => {
      const th = TH[n]; w.h = readH(h); w.im = a.image; tiles(landGeo(w.h.n, 385, 289, -960, -820, 5), 385, 289, 48, landMat(a, 0.62), w.g, true); tiles(landGeo(w.h.f, 131, 131, -2600, -2600, 40, 1), 131, 131, 26, landMat(b, 0.3), w.g, false);
      buildProps(w, th, P); if (th.water) w.g.add(waterMesh(w, th)); scene.add(w.g); w.ok = true; if (S.lv) apply(); return w;
    }).catch(e => { delete worlds[n]; throw e; }); return w.p;
  }
  function useTheme(n) {
    if (S.cur === n || !worlds[n] || !worlds[n].ok) return; S.cur = S.theme = n; const th = TH[n]; Object.keys(worlds).forEach(k => { worlds[k].g.visible = +k === n; });
    sun.color.set(th.sun).convertSRGBToLinear(); sun.intensity = th.si; hemi.color.set(th.up).convertSRGBToLinear(); hemi.groundColor.set(th.dn).convertSRGBToLinear(); hemi.intensity = th.hi * 1.3; scene.fog.color.copy(lin(th.fog)); const u = sky.material.uniforms; u.uA.value.copy(lin(th.sky[0])); u.uB.value.copy(lin(th.sky[1])); u.uF.value.copy(lin(th.fog)); u.uS.value.set(...th.dir).normalize();
    if (!th.env) { const es = new T.Scene(), sk = new T.Mesh(sky.geometry, sky.material), pg = new T.PMREMGenerator(R); es.add(sk); const gr = new T.Mesh(new T.CircleGeometry(900, 24), new T.MeshBasicMaterial({ color: lin(th.dn).multiplyScalar(0.7) })); gr.rotation.x = -HP; gr.position.y = -30; es.add(gr); th.env = pg.fromScene(es, 0.02, 1, 4000).texture; pg.dispose(); } scene.environment = th.env; S.dust = th.dust;
  }

  /* ---------- 빛·연기·그림자 조각 묶음 (한 번에 그림) ---------- */
  const TL = { glow: 0, smoke: 1, star: 2, ring: 3, streak: 4, disc: 5, scorch: 6, arrow: 7, lock: 8, snow: 9, leaf: 10, plus: 11, fire: 12, bubble: 13, web: 14, chip: 15 };
  function atlas() {
    return canvasTex(1024, 1024, g => {
      const c = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 4) * 256, (i >> 2) * 256, 256, 256); g.clip(); g.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128); fn(g); g.restore(); }, rad = (st, R0) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, R0 || 124); st.forEach(s => q.addColorStop(s[0], `rgba(255,255,255,${s[1]})`)); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); }, r = seeded(4);
      c(0, () => rad([[0, 1], [0.12, 0.8], [0.35, 0.3], [0.7, 0.06], [1, 0]]));
      c(1, () => { for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 62; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); rad([[0, 0.26], [0.6, 0.13], [1, 0]], 34 + r() * 26); g.restore(); } });
      c(2, () => { rad([[0, 1], [0.1, 0.5], [0.3, 0.1], [0.5, 0]]); g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); const l = i % 2 ? 62 : 118; g.beginPath(); g.moveTo(-5, 0); g.lineTo(0, l); g.lineTo(5, 0); g.fill(); } });
      c(3, () => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 112, 0, TAU); g.stroke(); g.globalAlpha = 0.35; g.lineWidth = 20; g.beginPath(); g.arc(0, 0, 104, 0, TAU); g.stroke(); g.globalAlpha = 0.14; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 100, 0, TAU); g.fill(); });
      c(4, () => { const d = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = Math.abs(y / 127.5 - 1), u = x / 255, a = Math.pow(Math.max(0, 1 - v), 2) * Math.pow(u, 1.2) * (u > 0.94 ? (1 - u) / 0.06 : 1), i = (y * 256 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = a * 255; } g.putImageData(d, 0, 256); });
      c(5, () => rad([[0, 0.85], [0.55, 0.6], [0.85, 0.15], [1, 0]]));
      c(6, () => { rad([[0, 0.95], [0.35, 0.7], [0.7, 0.18], [1, 0]]); for (let i = 0; i < 30; i++) { g.rotate(r() * 2); g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-6, 20); g.lineTo(0, 70 + r() * 54); g.lineTo(6, 20); g.fill(); } });
      c(7, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(100, 0); g.lineTo(-40, -84); g.lineTo(-8, 0); g.lineTo(-40, 84); g.fill(); });
      c(8, () => { g.strokeStyle = '#fff'; g.lineWidth = 13; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, 104, i * HP + 0.28, i * HP + HP - 0.28); g.stroke(); g.save(); g.rotate(i * HP); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(84, 0); g.lineTo(122, -15); g.lineTo(122, 15); g.fill(); g.restore(); } });
      c(9, () => rad([[0, 1], [0.4, 0.8], [0.8, 0.1], [1, 0]], 90)); c(10, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 100, 42, 0, 0, TAU); g.fill(); });
      c(11, () => { g.fillStyle = '#fff'; g.fillRect(-28, -96, 56, 192); g.fillRect(-96, -28, 192, 56); }); c(12, () => { for (let i = 0; i < 16; i++) { const a = r() * TAU, d = r() * 48; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); rad([[0, 0.5], [0.45, 0.25], [1, 0]], 40 + r() * 30); g.restore(); } });
      c(13, () => { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 92, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-34, -36, 16, 0, TAU); g.fill(); });
      c(14, () => { g.strokeStyle = '#fff'; g.lineWidth = 6; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 118, Math.sin(a) * 118); g.stroke(); } [28, 54, 82, 108].forEach(d => { g.beginPath(); for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU, b = a - TAU / 20; if (i) g.quadraticCurveTo(Math.cos(b) * d * 0.84, Math.sin(b) * d * 0.84, Math.cos(a) * d, Math.sin(a) * d); else g.moveTo(d, 0); } g.stroke(); }); });
      c(15, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-70, -30); g.lineTo(10, -80); g.lineTo(80, 0); g.lineTo(20, 74); g.lineTo(-50, 50); g.fill(); });
    });
  }
  const LIT = () => ({ blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  class Batch {
    constructor(tx, grid, add, max, order, soft) {   // add = 빛(밝은 눈밭·모래에서도 색이 남게 바탕을 조금 눌러 줌) · soft = 칸 가장자리를 흐리게
      this.max = max; this.n = 0; const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      ['a0', 'a1', 'aC', 'aT'].forEach(k => { const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); this[k] = a; });
      const m = new T.ShaderMaterial({ uniforms: { tx: { value: tx }, uG: { value: grid } }, transparent: true, depthWrite: false, side: T.DoubleSide, ...(add ? LIT() : { blending: T.NormalBlending }),
        vertexShader: `attribute vec4 a0, a1, aC, aT; varying vec2 vU, vE; varying vec4 vC; uniform float uG;
          void main(){ vec2 p = position.xy; vC = aC; vE = p; vec4 mv; float c = cos(a1.w), s = sin(a1.w); vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
            if (aT.y < .5) { mv = viewMatrix * vec4(a0.xyz, 1.); mv.xy += q * a0.w; }
            else if (aT.y < 1.5) { vec4 A = viewMatrix * vec4(a0.xyz, 1.), B = viewMatrix * vec4(a1.xyz, 1.); vec2 d = B.xy / -B.z - A.xy / -A.z; float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.); mv = mix(A, B, p.x * .5 + .5); mv.xy += vec2(-d.y, d.x) * p.y * a0.w; }
            else { mv = viewMatrix * vec4(a0.xyz + vec3(q.x, 0., q.y) * a0.w, 1.); }
            gl_Position = projectionMatrix * mv; if (aT.z > 0.) { vec4 z2 = projectionMatrix * (mv + vec4(0., 0., aT.z, 0.)); gl_Position.z = z2.z / z2.w * gl_Position.w; }
            vec2 uv = p * vec2(.5, -.5) + .5; if (aT.y > 1.5) uv.y = 1. - uv.y; vec2 k = vec2(mod(aT.x, uG), floor(aT.x / uG + .001)); uv = (k + clamp(uv, .004, .996)) / uG; vU = vec2(uv.x, 1. - uv.y); }`,
        fragmentShader: `uniform sampler2D tx; varying vec2 vU, vE; varying vec4 vC; void main(){ vec4 t = texture2D(tx, vU); gl_FragColor = vec4(t.rgb * vC.rgb, t.a * vC.a); ${soft ? 'gl_FragColor.a *= smoothstep(1., .74, length(vE * vec2(1., 1.)));' : ''} if (gl_FragColor.a < .003) discard; ${add ? 'float a = min(gl_FragColor.a, 1.); gl_FragColor = vec4(gl_FragColor.rgb * gl_FragColor.a, a * .62);' : ''} }` });
      this.m = new T.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = order; scene.add(this.m);
    }
    // 모드 0 카메라를 봄 · 1 두 점을 잇는 줄 · 2 땅에 누움
    add(tile, mode, x, y, z, size, r, g, b, a, rot, x2, y2, z2, pull) { if (this.n >= this.max || a <= 0.004) return; const i = this.n++ * 4, A = this.a0.array, B = this.a1.array, C = this.aC.array, D = this.aT.array; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = size; B[i] = x2 || 0; B[i + 1] = y2 || 0; B[i + 2] = z2 || 0; B[i + 3] = rot || 0; C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = a; D[i] = tile; D[i + 1] = mode; D[i + 2] = pull || 0; }
    end() { this.g.instanceCount = this.n; ['a0', 'a1', 'aC', 'aT'].forEach(k => { this[k].needsUpdate = true; this[k].updateRange.count = this.n * 4; }); this.n = 0; }
  }
  let bA, bN, bD, bB; const cc = {}; const rgb = c => cc[c] || (cc[c] = (h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255])(/^#[0-9a-f]{6}$/i.test(c) ? c : '#FFFFFF'));
  const glow = (x, y, z, s, c, a, tile, rot) => { const q = rgb(c); bA.add(tile || 0, 0, x, y, z, s, q[0], q[1], q[2], a, rot); };
  const line = (x1, y1, z1, x2, y2, z2, w, c, a, tile) => { const q = rgb(c); bA.add(tile == null ? 4 : tile, 1, x1, y1, z1, w, q[0], q[1], q[2], a, 0, x2, y2, z2); };
  const flat = (tile, x, y, z, s, c, a, rot, add, pull) => { const q = rgb(c); (add ? bA : bD).add(tile, 2, x, y, z, s, q[0], q[1], q[2], a, rot, 0, 0, 0, pull == null ? 6 : pull); };

  /* ---------- 알갱이 ---------- */
  let PT = []; const spawn = o => { if (PT.length < 1100) { o.t = 0; o.vx = o.vx || 0; o.vy = o.vy || 0; o.vz = o.vz || 0; PT.push(o); } return o; };
  const dust = (x, y, z, n, sp, s, a) => { for (let i = 0; i < n; i++) { const q = rnd(0, TAU), v = rnd(0.3, 1) * sp; spawn({ x: x + Math.cos(q) * 4, y: y + 3, z: z + Math.sin(q) * 4, vx: Math.cos(q) * v, vy: rnd(8, 30), vz: Math.sin(q) * v, life: rnd(0.5, 1.1), s0: s * 0.4, s1: s * rnd(1, 1.7), c: S.dust, a: a || 0.42, tile: 1, dr: 2.4, rot: rnd(0, 6) }); } };
  const sparks = (x, y, z, n, c, sp, s) => { for (let i = 0; i < n; i++) { const q = rnd(0, TAU), v = rnd(0.35, 1) * sp; spawn({ x, y, z, vx: Math.cos(q) * v, vy: rnd(0.1, 1) * sp * 0.8, vz: Math.sin(q) * v, life: rnd(0.25, 0.7), s0: s || 1.6, s1: 0.3, c: i % 3 ? c : '#FFFFFF', a: 1, add: 1, line: 1, gr: 330, dr: 1.6, bo: 1 }); } };
  function stepParts(dt) {
    PT = PT.filter(p => {
      p.t += dt; const k = p.t / p.life; if (k >= 1) return false; if (k < 0) return true; const d = Math.exp(-dt * (p.dr || 0)); p.vx *= d; p.vz *= d; if (!p.gr) p.vy *= d; else p.vy -= p.gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.bo) { const g = gh(p.x, p.z) + 1; if (p.y < g) { p.y = g; p.vy = Math.abs(p.vy) * 0.35; p.vx *= 0.6; p.vz *= 0.6; } }
      const s = lerp(p.s0, p.s1, Math.sqrt(k)), a = p.a * (p.fi ? Math.min(1, k / p.fi) : 1) * (k > 0.4 ? 1 - (k - 0.4) / 0.6 : 1);
      if (p.fire) { const q = k < 0.3 ? [1, 0.93, 0.6] : k < 0.6 ? [1, 0.55, 0.14] : [0.85, 0.2, 0.05]; bA.add(12, 0, p.x, p.y, p.z, s, q[0], q[1], q[2], a, p.rot); return true; }
      const q = rgb(p.c); if (p.line) { const l = 0.035; bA.add(4, 1, p.x - p.vx * l, p.y - p.vy * l, p.z - p.vz * l, s, q[0], q[1], q[2], a, 0, p.x, p.y, p.z); } else (p.add ? bA : bN).add(p.tile || 0, 0, p.x, p.y, p.z, s, q[0], q[1], q[2], a, (p.rot || 0) + (p.vr || 0) * p.t); return true; });
  }

  /* ---------- 원판 효과 (칼바람·충격파·장판) ---------- */
  let discG, discs = [];
  const DISC_F = `varying vec2 vP; uniform float uK, uA, uArc, uT, uL; uniform vec3 uC; uniform sampler2D uD;
    void main(){ float r = length(vP), an = atan(vP.y, vP.x), a = 0.; vec3 c = uC; if (r > 1.) discard;
      if (uK < .5) { float w = mix(.3, .06, uL), R = mix(.25, .93, 1. - pow(1. - uL, 2.6)); float d = (r - R) / w; a = exp(-d * d * 5.) * (1. - uL); a += smoothstep(R, R - .5, r) * .16 * (1. - uL); c = mix(c, vec3(1.), a * .35); }
      else if (uK < 1.5) { float h = uArc * .5, s = mix(-h, h, min(1., uL * 2.3)), q = (s - an) / uArc; if (an < -h - .1 || q < 0.) discard; float rr = smoothstep(.42, .93, r) * smoothstep(1., .965, r); a = rr * pow(max(0., 1. - q * 1.15), 1.5) * (1. - smoothstep(.45, 1., uL)); c = mix(c, vec3(1.), smoothstep(.86, .97, r) * .7); a *= 1.6; }
      else if (uK < 2.5) { float q = fract((an + uL * 11.) / 6.2832 * 3.); float rr = smoothstep(.3, .92, r) * smoothstep(1., .95, r); a = rr * pow(q, 1.6) * (1. - smoothstep(.5, 1., uL)) * 1.5; c = mix(c, vec3(1.), smoothstep(.86, .97, r) * .55); }
      else if (uK < 3.5) { float n = texture2D(uD, vP * .7).r, n2 = texture2D(uD, vP * 1.9 + .2).r; float ck = smoothstep(.10, .0, abs(n - .5)); a = (.42 + n2 * .3) * smoothstep(1., .9, r + (n2 - .5) * .1) + ck * .35; a += smoothstep(.07, 0., abs(r - .95)) * .8; c = mix(c, vec3(.95, .99, 1.), n2 * .75 + ck * .4); }
      else if (uK < 4.5) { float g = smoothstep(.03, 0., abs(r - .96)) + smoothstep(.02, 0., abs(r - .8)) * .5 * step(.4, fract(an * 3.82 + uT * .3)); float pu = fract(uT * .55); g += smoothstep(.1, 0., abs(r - pu)) * (1. - pu) * .6; float cr = (step(abs(vP.x), .09) * step(abs(vP.y), .3) + step(abs(vP.y), .09) * step(abs(vP.x), .3)); a = g + .14 * (1. - r * .5) + min(cr, 1.) * (.45 + .2 * sin(uT * 4.)); c = mix(c, vec3(1.), min(cr, 1.) * .3); }
      else { float sw = an * 2. + 7. * pow(1. - r, 1.4) * 1.6 + uT * 5.; float n = texture2D(uD, vec2(sw / 12.566, r * .8 - uT * .25)).r; a = smoothstep(1., .25, r) * (.35 + .9 * smoothstep(.42, .7, n)); a += smoothstep(.06, 0., abs(r - .26)) * 1.; c = mix(c, vec3(1., .85, 1.), smoothstep(.45, .2, r) * .7); if (r < .2) { gl_FragColor = vec4(0., 0., .02, uA); return; } }
      a = clamp(a, 0., 1.) * uA; gl_FragColor = uK > 2.5 && uK < 3.5 || uK > 4.5 ? vec4(c, a) : vec4(c * a, a * .72); }`;
  function disc(kind, x, y, z, r, c, ang, arc, dur) {
    let o = discs.find(q => !q.on); if (!o) { if (discs.length > 26) return null; const m = new T.ShaderMaterial({ uniforms: { uK: { value: 0 }, uA: { value: 1 }, uArc: { value: 1 }, uT, uL: { value: 0 }, uC: { value: new T.Color() }, uD: { value: tD } }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; vec4 z2 = projectionMatrix * (mv + vec4(0., 0., 7., 0.)); gl_Position.z = z2.z / z2.w * gl_Position.w; }', fragmentShader: DISC_F }); o = new T.Mesh(discG, m); o.frustumCulled = false; scene.add(o); discs.push(o); }
    const u = o.material.uniforms, q = rgb(c); o.on = true; o.visible = true; u.uK.value = kind; u.uC.value.setRGB(q[0], q[1], q[2]); u.uArc.value = arc || 1; u.uL.value = 0; u.uA.value = 1; Object.assign(o.material, kind === 3 || kind === 5 ? { blending: T.NormalBlending } : LIT()); o.renderOrder = kind === 3 || kind === 5 ? 1 : 4; o.position.set(x, y, z); o.scale.set(r, r, r); o.rotation.set(0, -(ang || 0), 0); o.t = 0; o.dur = dur || 0; return o;
  }

  /* ---------- 폭발 ---------- */
  let LI = 0; const flashLight = (x, y, z, c, p, d) => { const l = lights[LI++ % lights.length]; const q = rgb(c); l.color.setRGB(q[0], q[1], q[2]); l.position.set(x, y, z); l.p = p; l.t = 0; l.d = d || 0.28; };
  const booms = [], scorch = [];
  function explode(x, z, r, c, big) {
    const y = gh(x, z); booms.push({ x, y: y + r * 0.45, z, s: r * 1.45, t: 0, d: 0.62, rot: rnd(-0.4, 0.4) }); if (big) for (let i = 0; i < 3; i++) booms.push({ x: x + rnd(-1, 1) * r * 0.5, y: y + rnd(0.3, 1) * r * 0.8, z: z + rnd(-1, 1) * r * 0.4, s: r * rnd(0.6, 0.9), t: -rnd(0.06, 0.3), d: 0.6, rot: rnd(0, 6) });
    disc(0, x, y + 6, z, r * 1.9, c, 0, 1, 0.5); flashLight(x, y + 40, z, '#FFB860', 5, 0.4); sparks(x, y + 14, z, 26, c, 260, 2.2); dust(x, y, z, 12, 90, r * 0.42, 0.5);
    for (let i = 0; i < 9; i++) spawn({ x: x + rnd(-1, 1) * r * 0.3, y: y + rnd(10, 30), z: z + rnd(-1, 1) * r * 0.3, vx: rnd(-26, 26), vy: rnd(24, 74), vz: rnd(-26, 26), life: rnd(0.9, 1.8), s0: r * 0.2, s1: r * rnd(0.4, 0.72), c: ['#4A4440', '#6A625A', '#38343A'][i % 3], a: 0.5, tile: 1, dr: 1.1, fi: 0.2, rot: rnd(0, 6), vr: rnd(-0.6, 0.6) });
    for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), v = rnd(60, 190); spawn({ x, y: y + 8, z, vx: Math.cos(a) * v, vy: rnd(90, 230), vz: Math.sin(a) * v, life: rnd(0.6, 1.1), s0: rnd(1.4, 3.4), s1: 1.2, c: i % 2 ? S.dust : '#5A4A3C', a: 1, tile: 15, gr: 480, bo: 1, vr: rnd(-12, 12) }); }
    scorch.push({ x, z, y: y + 0.5, s: r * 1.05, t: 0, rot: rnd(0, 6) }); if (scorch.length > 14) scorch.shift();
  }

  /* ---------- 로봇 재질 ---------- */
  function botMat() {
    const u = { uHit: { value: 0 }, uBurn: { value: 0 }, uBase: { value: 0 }, uDust: { value: new T.Color(0.6, 0.5, 0.35) }, uD: { value: tD } }, m = new T.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.95 }); m.u = u;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = 'attribute vec3 mt; varying vec3 vMt, vO, vOn; varying float vY;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMt = mt; vO = position; vOn = abs(normal); vY = (modelMatrix * vec4(position, 1.)).y;');
      s.fragmentShader = 'varying vec3 vMt, vO, vOn; varying float vY; uniform float uHit, uBurn, uBase; uniform vec3 uDust; uniform sampler2D uD; float wr;\n' + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 aw = vOn / (vOn.x + vOn.y + vOn.z); wr = texture2D(uD, vO.zy * .021).r * aw.x + texture2D(uD, vO.xz * .021).r * aw.y + texture2D(uD, vO.xy * .021).r * aw.z; float gl = min(vMt.z, 1.); diffuseColor.rgb *= mix(.80 + .4 * wr, .25, gl);
          float mud = smoothstep(17., 0., vY - uBase + (wr - .5) * 16.) * .55 * (1. - gl); diffuseColor.rgb = mix(diffuseColor.rgb, uDust, mud); diffuseColor.rgb *= 1. - uBurn * .85;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMt.y + (wr - .5) * .5 + mud, .06, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMt.x * (1. - mud);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vMt.z * (1. - uBurn);')
        .replace('#include <output_fragment>', 'float rk = pow(1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += vec3(.75, .85, 1.) * rk * .22 * (1. - uBurn); outgoingLight = mix(outgoingLight, vec3(1.6, 1.35, 1.1), uHit * .6);\n#include <output_fragment>');
    }; m.customProgramCacheKey = () => 'bot'; return m;
  }
  let cloakM; const mkCloak = c => new T.ShaderMaterial({ uniforms: { uC: { value: lin(c) }, uA: { value: 1 }, uT }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 n, v; varying float y; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); v = normalize(-m.xyz); n = normalize(normalMatrix * normal); y = (modelMatrix * vec4(position, 1.)).y; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n, v; varying float y; uniform vec3 uC; uniform float uA, uT; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.2); f += .12 + .16 * step(.86, fract(y * .06 - uT * .9)); gl_FragColor = vec4(uC * 1.5, f * uA); }' });
  const bots = {}; let shieldG;
  function botOf(slot, rid) {
    const key = slot + ':' + rid; if (bots[key]) return bots[key]; const mat = botMat(), J = Bots.build(rid, mat); J.mat = mat; J.cl = mkCloak(Bots.DEF[rid] ? '#B890FF' : '#FFFFFF'); J.root.visible = false; scene.add(J.root); return (bots[key] = J);
  }
  const setMat = (J, m) => { if (J.cur !== m) { J.cur = m; J.meshes.forEach(q => { q.material = m; q.castShadow = m === J.mat; }); } };
  const v3 = () => new T.Vector3(); let tmp, tmp2;
  const debris = [];
  function wreck(J, x, z) {   // 부서지며 부품이 튀어 나감
    J.root.updateMatrixWorld(true); J.mat.u.uBurn.value = 0.75; setMat(J, J.mat);
    J.meshes.forEach((m, i) => { const g = m.parent, o = new T.Mesh(m.geometry, J.mat); g.matrixWorld.decompose(o.position, o.quaternion, o.scale); o.castShadow = true; scene.add(o); const a = Math.atan2(o.position.z - z, o.position.x - x) + rnd(-0.7, 0.7), v = rnd(30, 150); debris.push({ o, vx: Math.cos(a) * v, vy: rnd(70, 230), vz: Math.sin(a) * v, rx: rnd(-7, 7), rz: rnd(-7, 7), t: 0, sm: i % 4 === 0 }); });
  }
  const clearDebris = () => { debris.forEach(d => scene.remove(d.o)); debris.length = 0; };

  /* ---------- 작은 물건 (탄·지뢰·포탑·얼음) ---------- */
  const pools = {}, geoC = {};
  function take(k, make) { const p = pools[k] || (pools[k] = { a: [], n: 0 }); let o = p.a[p.n]; if (!o) { o = make(); p.a.push(o); scene.add(o); } p.n++; o.visible = true; return o; }
  let kitM; const kitMesh = (k, fn) => { if (!geoC[k]) { const q = new Bots.Kit(); fn(q); geoC[k] = q.geo(); } const m = new T.Mesh(geoC[k], kitM); m.castShadow = true; m.frustumCulled = false; return m; };
  const mk = {
    missile: () => kitMesh('ms', k => { k.c(1.5, 1.5, 9, 0, 0, 0, '#EEF2FF', 'm', { rx: HP }); k.put(new T.ConeGeometry(1.5, 4, 12), '#FF6A2A', 'm', 0, 0, 6.5, { rx: HP }); [0, 1, 2, 3].forEach(i => k.b(0.4, 3.4, 3, Math.sin(i * HP) * 1.8, Math.cos(i * HP) * 1.8, -3.6, '#FF9A3D', 'm', { rz: -i * HP, bv: 0.05 })); }),
    icicle: () => kitMesh('ic', k => { k.put(new T.ConeGeometry(2, 11, 6), '#BFEFFF', 'i', 0, 0, 3, { rx: HP }); k.put(new T.ConeGeometry(2, 4, 6), '#8FD8FF', 'i', 0, 0, -4.4, { rx: -HP }); }),
    blade: () => kitMesh('bl', k => { for (let i = 0; i < 3; i++) k.pl([[0, 0], [9, -3], [19, 2], [23, 11], [14, 6], [4, 5]], 1.4, 0, 0, 0, i ? '#D9C2FF' : '#C77DFF', 'c', { rx: HP, rz: 0, ry: i * TAU / 3, or: 'YXZ', bv: 0.4 }); k.c(3.4, 3.4, 3, 0, 0, 0, '#FF3DF0', 'G'); }),
    mine: t => kitMesh('mn' + t, k => { k.c(8.6, 11, 4, 0, 2, 0, '#2B3150', 'd', { n: 18 }); k.c(6.4, 7.6, 2.4, 0, 5, 0, TEAM[t], 'm', { n: 18 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.b(3.4, 2.6, 5, Math.sin(a) * 10, 2, Math.cos(a) * 10, '#59627E', 'd', { ry: a }); } k.s(2.4, 0, 6.6, 0, '#FF5A5F', 'G', { n: 10 }); }),
    tb: t => kitMesh('tb' + t, k => { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.b(4, 4, 17, Math.sin(a) * 9, 4, Math.cos(a) * 9, '#59627E', 'd', { ry: a, rx: 0.3, or: 'YXZ' }); k.c(3, 3.6, 2, Math.sin(a) * 17, 1, Math.cos(a) * 17, '#2B3150', 'd'); } k.c(4, 5.6, 12, 0, 9, 0, '#7C8A3A', 'm'); k.t(6, 1.2, 0, 13, 0, TEAM[t], 'm', { rx: HP }); }),
    th: t => kitMesh('th' + t, k => { k.b(12, 9, 14, 0, 0, -1, '#7C8A3A', 'm', { tx: 0.8 }); k.b(13, 2, 9, 0, 4, -2, TEAM[t], 'm'); [-1, 1].forEach(s => { k.c(1.5, 1.7, 17, s * 3, 0, 13, '#8C95A0', 'c', { rx: HP }); k.c(2.3, 2.3, 3, s * 3, 0, 21, '#2B3024', 'd', { rx: HP }); }); k.b(4, 2.4, 1, 0, 2.6, 6.4, '#D8FF4A', 'G'); }),
    ice: () => { const g = new T.Group(); const m = kitMesh('ice', k => { const r = seeded(6); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.86, h = (0.16 + r() * 0.34) * (1.15 - d * 0.5), w = 0.03 + r() * 0.035; k.put(new T.CylinderGeometry(w * 0.3, w, h, 6), r() < 0.5 ? '#BFF0FF' : '#8FD8FF', 'i', Math.cos(a) * d, h * 0.42, Math.sin(a) * d, { rx: Math.sin(a) * d * 0.55, rz: -Math.cos(a) * d * 0.55 }); } }); g.add(m); return g; },
    orb: () => { const o = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.ShaderMaterial({ uniforms: { uT, uD: { value: tD } }, vertexShader: 'varying vec3 n, v; varying vec2 u; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); v = normalize(-m.xyz); n = normalize(normalMatrix * normal); u = uv; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n, v; varying vec2 u; uniform float uT; uniform sampler2D uD; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); float q = texture2D(uD, u * vec2(1., .5) + vec2(uT * .5, uT * .2)).r; gl_FragColor = vec4(mix(vec3(1., .30, .62), vec3(1., .92, .97), smoothstep(.45, .75, q)) + f * f * vec3(.6, .3, .6), 1.); }' })); return o; },
    shield: () => { const o = new T.Mesh(shieldG = shieldG || new T.IcosahedronGeometry(1, 3), new T.ShaderMaterial({ uniforms: { uT, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 n, v, p; void main(){ p = position; vec4 m = modelViewMatrix * vec4(position, 1.); v = normalize(-m.xyz); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n, v, p; uniform float uT, uA; float hx(vec2 q){ q *= 5.; vec2 r = vec2(1., 1.732), h = r * .5, a = mod(q, r) - h, b = mod(q - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; g = abs(g); return max(dot(g, normalize(vec2(1., 1.732))), g.x); } void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.); vec2 q = vec2(atan(p.z, p.x) * 1.6, p.y * 2.); float e = smoothstep(.42, .5, hx(q)); gl_FragColor = vec4(vec3(1., .8, .42), (f * .9 + e * .35 * (.6 + .4 * sin(uT * 5. + p.y * 6.)) + .05) * uA); }' })); o.renderOrder = 5; return o; }
  };

  /* ---------- 준비 ---------- */
  const LVK = 'gogogogo.mecha3dlv';
  const savedLv = () => { try { const [l, at] = (localStorage.getItem(LVK) || '').split(':').map(Number); return l > 0 && Date.now() - at < 3 * 864e5 ? Math.min(3, l) : 0; } catch (e) { return 0; } };
  const saveLv = () => { try { if ((window.__GOGO_QA || {}).mecha3dSoft) return; localStorage.setItem(LVK, S.lv + ':' + Date.now()); } catch (e) { /* noop */ } };
  S.load = function (n) {
    if (loadP) return loadP; S.lv = savedLv(); if (S.lv > 2) { S.state = 'slow'; return Promise.resolve(); } S.state = 'load';
    try { if (localStorage.getItem('gogogogo.mecha3d') === 'off') S.off = true; } catch (e) { /* noop */ }
    loadP = (async () => {
      if (!window.THREE) await script(VEN + 'three.min.js?v=149'); if (!window.GoMechaBots) await script('games/action/mecha/robots3d.js?v=' + V); if (!window.GoMechaSkill3D) await script('games/action/mecha/skills3d.js?v=' + V).catch(() => {}); T = window.THREE; Bots = window.GoMechaBots; Bots.init(T); tmp = v3(); tmp2 = v3();
      cv = document.createElement('canvas'); const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl');
      const di = gl.getExtension('WEBGL_debug_renderer_info'), nm = di ? String(gl.getParameter(di.UNMASKED_RENDERER_WEBGL)) : ''; S.gpu = nm; if (/swiftshader|llvmpipe|software|basic render/i.test(nm) && !(window.__GOGO_QA || {}).mecha3dSoft) throw new Error('soft ' + nm);
      R = new T.WebGLRenderer({ canvas: cv, context: gl, antialias: true }); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.92; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(1); R.info.autoReset = true;
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); S.state = 'fail'; });
      scene = new T.Scene(); scene.fog = new T.Fog(0xffffff, 1500, 4200); cam = new T.PerspectiveCamera(30, W / H, 12, 6000); sun = new T.DirectionalLight(0xffffff, 2); hemi = new T.HemisphereLight(0xffffff, 0x888888, 0.5); scene.add(sun, sun.target, hemi); sun.castShadow = true; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.9; for (let i = 0; i < 2; i++) { const l = new T.PointLight(0xffffff, 0, 260, 1.6); l.p = 0; l.t = 9; l.d = 1; lights.push(l); scene.add(l); }
      sky = new T.Mesh(new T.SphereGeometry(3000, 32, 18), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: true, uniforms: { uA: { value: new T.Color() }, uB: { value: new T.Color() }, uF: { value: new T.Color() }, uS: { value: new T.Vector3(0, 1, 0) }, uT }, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 v; uniform vec3 uA, uB, uF, uS; uniform float uT; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          void main(){ vec3 d = normalize(v); float y = max(d.y, 0.); vec3 c = mix(uB, uA, pow(y, .55)) * 1.15; float s = max(0., dot(d, uS)); c += vec3(1., .9, .7) * (pow(s, 8.) * .22 + pow(s, 700.) * 14.);
            if (d.y > .02) { vec2 p = d.xz / (d.y + .16) * 1.7 + uT * .006; float f = n(p) * .5 + n(p * 2.1) * .27 + n(p * 4.3) * .14 + n(p * 9.) * .07; float k = smoothstep(.46, .74, f) * smoothstep(.02, .2, d.y); c = mix(c, mix(vec3(.74, .80, .9), vec3(1.3, 1.27, 1.22), smoothstep(.5, .85, f + s * .1)), k * .9); }
            c = mix(uF, c, smoothstep(-.01, .13, d.y)); gl_FragColor = vec4(c, 1.); 
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }` })); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky);
      [tD, tDn] = await Promise.all([tex('d.webp', false, 1), tex('dn.webp', false, 1)]); tD.anisotropy = tDn.anisotropy = 8;
      const at = atlas(), bt = await new Promise((ok, no) => new T.TextureLoader().load('games/shooting/sky/m3/boom.webp?v=435', ok, undefined, no)); bD = new Batch(at, 4, false, 260, 0); bB = new Batch(bt, 5, false, 24, 3, 1); bN = new Batch(at, 4, false, 700, 3.5); bA = new Batch(at, 4, true, 1500, 4);
      discG = new T.PlaneGeometry(2, 2); discG.rotateX(-HP); kitM = botMat(); kitM.u.uBase.value = -999;
      await loadTheme(n || S.theme); useTheme(n || S.theme); apply(); S.state = 'ok';
    })().catch(e => { S.state = 'fail'; S.err = String(e && e.stack || e); }); return loadP;
  };
  function apply() {
    S.pr = [1.8, 1.25, 1][S.lv] || 1; const sh = S.lv < 2; R.shadowMap.enabled = sh; sun.castShadow = sh; const sz = S.lv ? 1024 : 2048; if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    Object.values(worlds).forEach(w => { if (!w.ok) return; (w.trees || []).forEach(t => { if (t) t.castShadow = S.lv < 1; }); (w.grass || []).forEach(m => { m.count = Math.round(m.n0 * [1, 0.5, 0.25][S.lv]); }); });
  }
  S.slower = function () { S.lv++; saveLv(); if (S.lv > 2) { S.state = 'slow'; return; } apply(); };
  S.toggle = function () {   // V 키
    if (S.state === 'slow') { S.lv = 0; saveLv(); S.off = false; if (R) { S.state = 'ok'; apply(); } else { loadP = null; S.load(); } } else S.off = !S.off;
    try { localStorage.setItem('gogogogo.mecha3d', S.off ? 'off' : 'on'); } catch (e) { /* noop */ } return !S.off; };
  S.ready = () => S.state === 'ok' && !S.off;
  S.setTheme = function (n) { S.want = n; if (S.state === 'ok') loadTheme(n).catch(() => {}); else if (S.state === 'none') S.theme = n; };
  S.reset = function () { seen = new WeakSet(); PT = []; booms.length = 0; scorch.length = 0; bolts.length = 0; clearDebris(); st = {}; cs = null; zs = new Map(); Object.values(bots).forEach(b => { b.root.visible = false; b.mat.u.uBurn.value = 0; }); discs.forEach(d => { d.on = d.visible = false; }); };

  /* ---------- 고르기 화면의 작은 사진 ---------- */
  const cardsP = {}; let ps = null;
  S.portrait = id => cardsP[id] || null;
  function makePortrait(id) {
    const w = 168, h = 200; if (!ps) { ps = new T.Scene(); ps.l = new T.DirectionalLight(0xfff0dc, 2.6); ps.l.position.set(-60, 120, 130); ps.add(ps.l, new T.HemisphereLight(0xcfe0ff, 0x50506a, 0.7)); ps.c = new T.PerspectiveCamera(24, w / h, 1, 900); }
    const J = botOf('pic', id), k = 1; scene.remove(J.root); J.root.visible = true; J.root.scale.setScalar(k); J.root.position.set(0, 0, 0); for (let i = 0; i < 30; i++) Bots.pose(J, { yaw: 0.45, vx: 0, vz: 0, chg: -1 }, 1 / 30, k); ps.add(J.root); ps.environment = scene.environment; J.mat.u.uBase.value = -99; const quad = id === 12; ps.c.position.set(0, quad ? 66 : 76, quad ? 262 : 268); ps.c.lookAt(quad ? 0 : 2, quad ? 32 : 53, 0); ps.background = lin(id <= 3 || (id >= 7 && id <= 9) ? '#22386E' : '#3B2560');
    const pr = R.getPixelRatio(); R.setPixelRatio(1); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.shadowMap.autoUpdate = false; R.render(ps, ps.c); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h); cardsP[id] = c; R.setScissorTest(false); R.setPixelRatio(pr); R.setViewport(0, 0, W, H); R.shadowMap.autoUpdate = true; ps.remove(J.root); J.meshes.forEach(m => m.geometry.dispose()); delete bots['pic:' + id];
  }

  /* ---------- 카메라 ---------- */
  let cs = null, seen = new WeakSet(), st = {}, zs = new Map(); const bolts = []; const PITCH = 0.9, TF = Math.tan(15 * Math.PI / 180);
  function playCam(o) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, full = false; const mt = o.myTeam; o.P.forEach(f => { if (!f.rb || f.dead) return; if (f.cloak > 0 && f.team !== mt) { full = true; return; } const x = wx(f.x), z = wz(f.y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    if (full || x0 > x1) { x0 = -540; x1 = 540; z0 = -290; z1 = 290; } const mg = 112; x0 = Math.max(-590, x0 - mg); x1 = Math.min(590, x1 + mg); z0 = Math.max(-330, z0 - mg * 0.9); z1 = Math.min(330, z1 + mg * 0.85);
    const hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, d = clamp(Math.max(hx / (TF * W / H) + hz * Math.cos(PITCH), (hz * Math.sin(PITCH) + 45) / TF * 0.93), 600, 1420), k = (d - 600) / 820;
    const cx = clamp((x0 + x1) / 2, -400 * (1 - k), 400 * (1 - k)), cz = clamp((z0 + z1) / 2, -190 * (1 - k) - 10, 150 * (1 - k) + 6); return { t: [cx, 18, cz], p: [cx, 18 + d * Math.sin(PITCH), cz + d * Math.cos(PITCH)] };
  }
  const mixC = (a, b, k) => ({ t: a.t.map((v, i) => lerp(v, b.t[i], k)), p: a.p.map((v, i) => lerp(v, b.p[i], k)) });
  const SPOT = [60, 178];
  function aimCam(o, dt) {
    let c; const me = o.P.find(f => f.mine) || o.P[0];
    if (o.pick) { const y = gh(SPOT[0], SPOT[1]), a = Math.sin(uT.value * 0.25) * 0.05; c = { t: [SPOT[0] - 58, y + 40, SPOT[1] - 6], p: [SPOT[0] - 62 + a * 200, y + 43, SPOT[1] + 212] }; cs = null; }
    else {
      const pc = playCam(o); if (!cs) cs = pc; else cs = mixC(cs, pc, 1 - Math.exp(-dt * (pc.p[1] > cs.p[1] ? 4.5 : 2.2))); c = cs;
      if (o.phase === 'intro' && me && me.rb) { const k = ss((1 - o.intro / 100 - 0.12) / 0.86), x = wx(me.x), z = wz(me.y), q = me.team ? 1 : -1, y = gh(x, z); cs = pc; c = mixC({ t: [x - q * 210, y + 52, z - 34], p: [x + q * 150, y + 66, z + 92] }, pc, k); }
      if (o.phase === 'ko' || o.phase === 'over') { const w = o.win; if (w) { S.wk = Math.min(1, (S.wk || 0) + dt * 0.85); const x = wx(w.x), z = wz(w.y), y = gh(x, z), a = 0.35 + uT.value * 0.0 + S.wk * 0.3; c = mixC(cs, { t: [x, y + 36, z], p: [x + Math.sin(a) * 235, y + 74, z + Math.cos(a) * 235] }, ss(S.wk)); } } else S.wk = 0;
    }
    const sh = o.shake > 0 ? Math.min(14, o.shake) * 0.55 : 0; cam.position.set(c.p[0] + rnd(-sh, sh), c.p[1] + rnd(-sh, sh), c.p[2]); cam.lookAt(c.t[0], c.t[1], c.t[2]); cam.updateMatrixWorld(); S.ct = c.t; S.cd = Math.hypot(c.p[0] - c.t[0], c.p[1] - c.t[1], c.p[2] - c.t[2]); cam.far = 6000; cam.updateProjectionMatrix();
  }
  // 경기장 (x, y) 의 높이 h 가 화면 어디인지 → [x, y, 크기 배율]
  S.project = (x, y, h) => { tmp.set(wx(x), gh(wx(x), wz(y)) + (h || 0), wz(y)); const d = tmp2.copy(tmp).applyMatrix4(cam.matrixWorldInverse).z; tmp.project(cam); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H, H / 2 / TF / -d, d < -10]; };
  S.top = f => (f.rid === 12 ? 62 : 104) * scaleOf(f.rb) + (f.leap ? leapH(f) : 0);
  const scaleOf = rb => rb.r * 3.3 / 100, leapH = f => { const q = st[f.i]; return q && q.lt >= 0 ? Math.sin(clamp(q.lt / 0.34, 0, 1) * Math.PI) * 78 : 0; };

  /* ---------- 게임이 알려 준 효과 → 3D ---------- */
  function event(e) {
    if (e.kind === 'txt' || e.kind === 'cut' || e.kind === 'skoff') return; const x = wx(e.x), z = wz(e.y), y = gh(x, z), c = e.color;
    if (e.kind === 'dot') { spawn({ x, y: y + 34, z, vx: e.vx * 34, vy: rnd(20, 150), vz: e.vy * 34, life: rnd(0.3, 0.65), s0: 2, s1: 0.4, c, a: 1, add: 1, line: 1, gr: 330, bo: 1, dr: 1.4 }); }
    else if (e.kind === 'arc') { if (e.arc >= 6) { disc(2, x, y + 30, z, e.r * 1.12, c, 0, 1, 0.42); disc(0, x, y + 5, z, e.r * 1.25, c, 0, 1, 0.4); dust(x, y, z, 9, 130, 15); } else { const d = disc(1, x, y + 36, z, e.r * 1.15, c, e.a, Math.max(1.5, e.arc * 1.25), 0.3); if (d) d.rotation.set(0.1, -e.a, 0.12); } }
    else if (e.kind === 'fan') { flashLight(x + Math.cos(e.a) * 40, y + 40, z + Math.sin(e.a) * 40, '#FF8A2A', 3, 0.25); for (let i = 0; i < 20; i++) { const a = e.a + rnd(-0.5, 0.5) * e.arc * 0.85, v = rnd(0.55, 1.05) * e.r / 0.36; spawn({ x: x + Math.cos(a) * 24, y: y + 38 + rnd(-3, 3), z: z + Math.sin(a) * 24, vx: Math.cos(a) * v, vy: rnd(-26, 20), vz: Math.sin(a) * v, life: rnd(0.26, 0.46), s0: 5, s1: rnd(16, 27), a: 0.75, fire: 1, rot: rnd(0, 6), dr: 1.2 }); } for (let i = 0; i < 4; i++) { const a = e.a + rnd(-0.4, 0.4) * e.arc; spawn({ x: x + Math.cos(a) * e.r * 0.7, y: y + 40, z: z + Math.sin(a) * e.r * 0.7, vx: Math.cos(a) * 40, vy: 34, vz: Math.sin(a) * 40, life: 0.9, s0: 8, s1: 24, c: '#3E3838', a: 0.3, tile: 1, fi: 0.3, dr: 1.5 }); } }
    else if (e.kind === 'ring') { disc(0, x, y + 5, z, e.r * 2.6, c, 0, 1, 0.42); dust(x, y, z, 6, 90, 14); }
    else if (e.kind === 'boom') explode(x, z, Math.max(34, e.r), c, e.life >= 30);
    else if (e.kind === 'flash') { const u = e.r / 26; spawn({ x, y: y + 37, z, life: 0.13, s0: e.r * 0.7, s1: e.r * 1.5, c, a: 1, add: 1, tile: 0 }); spawn({ x, y: y + 37, z, life: 0.11, s0: e.r * 0.9, s1: e.r * 1.3, c: '#FFFFFF', a: 0.9, add: 1, tile: 2, rot: rnd(0, 6) }); if (u > 0.6) sparks(x, y + 36, z, 5, c, 150, 1.5); if (lights.every(l => l.t > l.d)) flashLight(x, y + 44, z, c, 1.5, 0.12); }
    else if (e.kind === 'line') { const x2 = wx(e.x2), z2 = wz(e.y2); bolts.push({ k: 'line', x, z, y: y + 34, x2, z2, y2: gh(x2, z2) + 34, c, t: 0, d: 0.3 }); const n = Math.min(14, Math.hypot(x2 - x, z2 - z) / 14 | 0); for (let i = 0; i <= n; i++) dust(lerp(x, x2, i / n), gh(lerp(x, x2, i / n), lerp(z, z2, i / n)), lerp(z, z2, i / n), 1, 24, 13, 0.34); }
    else if (e.kind === 'bolt') { const x2 = wx(e.x2), z2 = wz(e.y2); bolts.push({ k: 'bolt', x, z, y: y + 42, x2, z2, y2: gh(x2, z2) + 36, c, t: 0, d: 0.26 }); sparks(x2, gh(x2, z2) + 36, z2, 10, c, 170, 1.6); flashLight(x2, y + 50, z2, c, 3, 0.2); }
  }
  function drawBolt(x1, y1, z1, x2, y2, z2, c, a, w, j) { const n = Math.max(3, Math.round(Math.hypot(x2 - x1, z2 - z1, y2 - y1) / 16)); let px = x1, py = y1, pz = z1; for (let i = 1; i <= n; i++) { const k = i / n, q = i < n ? j : 0, x = lerp(x1, x2, k) + rnd(-q, q), y = lerp(y1, y2, k) + rnd(-q, q), z = lerp(z1, z2, k) + rnd(-q, q); line(px, py, pz, x, y, z, w * 3.4, c, a * 0.5, 5); line(px, py, pz, x, y, z, w, '#FFFFFF', a, 5); px = x; py = y; pz = z; } }

  /* ---------- 스킬 효과 (skills3d.js) ---------- */
  let SK3 = null, P0 = [], my0 = 0, goldM = null;
  function initSkills() {
    if (SK3 || !window.GoMechaSkill3D) return; const ap = { x: 0, y: 0, z: 0 };
    SK3 = window.GoMechaSkill3D({ T, uT, LIT, noise: tD, glow, line, flat, disc, spawn, dust, sparks, explode, flashLight, bolt: drawBolt, take, kitMesh, gh, wx, wz, rgb, P: () => P0, myTeam: () => my0, top: S.top, dustColor: () => S.dust,
      at: i => { const f = P0[i]; if (!f || !f.rb) return null; const x = wx(f.x), z = wz(f.y); return { x, z, y: gh(x, z) }; }, scorch: (x, z, r) => { scorch.push({ x, z, y: gh(x, z) + 0.5, s: r, a: 0.5, t: 0, rot: rnd(0, 6) }); if (scorch.length > 14) scorch.shift(); }, gold: () => goldM || (goldM = Object.assign(new T.MeshStandardMaterial({ color: 0xffc860, roughness: 0.35, metalness: 0.6, emissive: 0x6a4a10 }))),
      shakeRing: (x, z, r) => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, X = x + Math.cos(a) * r * 0.9, Z = z + Math.sin(a) * r * 0.9; dust(X, gh(X, Z), Z, 1, 50, 26, 0.5); } } });
  }

  /* ---------- 탄 ---------- */
  const BK = { '#FF9A3D': 'missile', '#C77DFF': 'blade', '#8FD8FF': 'icicle', '#FF7EB6': 'orb', '#F2F2F2': 'web', '#FFB347': 'napalm', '#BFE6FF': 'rail', '#C792FF': 'stun' };
  function bullets(o, dt) {
    const t = uT.value; o.B.forEach((b, i) => {
      const x = wx(b.x + (b.dx || 0)), z = wz(b.y + (b.dy || 0)), y = gh(x, z) + 36, sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uz = b.vy / sp, k = BK[b.col], c = b.col, yaw = HP - Math.atan2(uz, ux); if (b.vk && SK3 && SK3.bullet(b, x, y, z, ux, uz, t, i)) return; flat(5, x, y - 33, z, b.r * 4.4, c, 0.4, 0, 1, 8);
      if (k === 'missile') { const m = take('missile', mk.missile); m.position.set(x, y, z); m.rotation.set(0, yaw, t * 6, 'YXZ'); m.scale.setScalar(b.r / 5); glow(x - ux * 9, y, z - uz * 9, 11 + Math.random() * 5, '#FF8A2A', 1); line(x - ux * 24, y, z - uz * 24, x - ux * 6, y, z - uz * 6, 4, '#FFD23F', 0.9); if (Math.random() < dt * 60) spawn({ x: x - ux * 12, y, z: z - uz * 12, vy: 10, life: 0.6, s0: 3, s1: 10, c: '#E8E4E0', a: 0.42, tile: 1, rot: rnd(0, 6) }); return; }
      if (k === 'blade') { const m = take('blade', mk.blade); m.position.set(x, y, z); m.rotation.set(0.12, t * 26, 0); m.scale.setScalar(b.r / 9); glow(x, y, z, b.r * 4.6, c, 0.5); line(x - ux * 34, y, z - uz * 34, x, y, z, b.r * 1.5, c, 0.6); return; }
      if (k === 'icicle') { const m = take('icicle', mk.icicle); m.position.set(x, y, z); m.rotation.set(0, yaw, t * 9, 'YXZ'); m.scale.setScalar(b.r / 3.2); line(x - ux * 34, y, z - uz * 34, x, y, z, b.r * 1.3, c, 0.75); glow(x, y, z, b.r * 3, c, 0.55); if (Math.random() < 0.3) spawn({ x, y, z, vx: rnd(-14, 14), vy: rnd(-20, 6), vz: rnd(-14, 14), life: 0.5, s0: 1.3, s1: 0.4, c: '#EAFBFF', a: 0.9, add: 1, tile: 9 }); return; }
      if (k === 'orb') { const m = take('orb', mk.orb); m.position.set(x, y + 2, z); m.scale.setScalar(b.r * (1 + Math.sin(t * 14) * 0.05)); m.rotation.y = t * 3; glow(x, y + 2, z, b.r * 3.1, c, 0.75); for (let q = 0; q < 2; q++) { const a = t * 7 + q * Math.PI; line(x + Math.cos(a - 0.7) * b.r * 1.7, y + 2 + Math.sin(a * 0.7) * 5, z + Math.sin(a - 0.7) * b.r * 1.7, x + Math.cos(a) * b.r * 1.7, y + 2 + Math.sin(a * 0.7) * 5, z + Math.sin(a) * b.r * 1.7, 2.6, '#FFE0F0', 0.9); } return; }
      if (k === 'web') { bN.add(14, 0, x, y, z, b.r * 2.4, 1, 1, 1, 0.95, t * 7 + i); glow(x, y, z, b.r * 2.6, '#CFE6FF', 0.4); line(x - ux * 42, y, z - uz * 42, x, y, z, 1.6, '#FFFFFF', 0.8); return; }
      if (k === 'napalm') { glow(x, y, z, b.r * 3.6, '#FF7A2F', 0.9); glow(x, y, z, b.r * 1.7, '#FFF0B0', 1); if (Math.random() < dt * 70) spawn({ x, y, z, vx: rnd(-12, 12), vy: rnd(4, 26), vz: rnd(-12, 12), life: 0.38, s0: b.r * 1.4, s1: b.r * 2.4, a: 0.7, fire: 1, rot: rnd(0, 6) }); return; }
      const tl = k === 'rail' ? 95 : 16 + sp * 3.2; line(x - ux * tl, y, z - uz * tl, x + ux * 5, y, z + uz * 5, b.r * 2.1, c, 1); line(x - ux * tl * 0.55, y, z - uz * tl * 0.55, x + ux * 4, y, z + uz * 4, b.r * 0.9, '#FFFFFF', 1); glow(x, y, z, b.r * 2.9, c, 0.85);
      if (k === 'rail') { for (let q = 0; q < 3; q++) glow(x - ux * (20 + q * 26), y, z - uz * (20 + q * 26), 11 - q * 2, '#7FC6FF', 0.6, 3); }
      if (k === 'stun') drawBolt(x - 8, y - 5, z, x + 8, y + 5, z, c, 0.9, 1.1, 6);
    });
  }

  /* ---------- 로봇 그리기 ---------- */
  function robots(o, dt) {
    const t = uT.value, used = new Set(), cd = lin(S.dust);
    o.P.forEach(f => {
      if (!f.rb) return; const J = botOf(f.i, f.rid), sc = scaleOf(f.rb), x = wx(f.x), z = wz(f.y); let q = st[f.i]; if (!q || q.rid !== f.rid) q = st[f.i] = { rid: f.rid, x, z, vx: 0, vz: 0, lt: -1, cd: f.cd.slice(), dead: f.dead, sh: 0, foot: 0, idle: 0, hf: 0 }; used.add(J); const y = gh(x, z);
      if (f.dead) { if (!q.dead) { q.dead = true; wreck(J, x, z); explode(x, z, 78, '#FF7A2F', true); } J.root.visible = false; if (Math.random() < dt * 7) spawn({ x: x + rnd(-12, 12), y: y + 8, z: z + rnd(-12, 12), vx: rnd(4, 16), vy: rnd(26, 52), life: rnd(1.4, 2.4), s0: 7, s1: rnd(24, 38), c: '#3A3638', a: 0.4, tile: 1, fi: 0.15, rot: rnd(0, 6), vr: 0.4 }); if (Math.random() < dt * 12) spawn({ x: x + rnd(-10, 10), y: y + 5, z: z + rnd(-10, 10), vy: rnd(20, 40), life: 0.5, s0: 7, s1: 3, a: 0.7, fire: 1, rot: rnd(0, 6) }); return; }
      const hidden = f.cloak > 0 && f.team !== o.myTeam;
      // 빠르기: 화면에서 실제로 움직인 만큼
      const dx = x - q.x, dz = z - q.z, jump = Math.hypot(dx, dz), kv = 1 - Math.exp(-dt * 13); if (jump > 60) { if (!hidden) for (let i = 0; i < 6; i++) spawn({ x: lerp(q.x, x, i / 6), y: y + 36, z: lerp(q.z, z, i / 6), life: 0.32 + i * 0.03, s0: 24, s1: 10, c: f.rb.color, a: 0.5, add: 1 }); } else if (dt > 0) { q.vx += (dx / dt / 60 - q.vx) * kv; q.vz += (dz / dt / 60 - q.vz) * kv; } q.x = x; q.z = z; const v = Math.hypot(q.vx, q.vz);
      if (f.leap && q.lt < 0) q.lt = 0; if (q.lt >= 0) { q.lt += dt; if (!f.leap) q.lt = -1; } const air = f.leap ? Math.sin(clamp(q.lt / 0.34, 0, 1) * Math.PI) : 0, hy = air * 78;
      // 무기를 쓴 순간: 다시 쓰기 시간이 늘어난 것으로 앎 (온라인 손님도 같음)
      for (let k = 0; k < f.rb.w.length; k++) { if (f.cd[k] > q.cd[k] + 5 && (o.phase === 'fight' || o.phase === 'ko')) { Bots.fire(J, k, f.rb.w[k].act); if (!hidden) muzzle(J, f, k); } q.cd[k] = f.cd[k]; }
      const ch = Math.max(f.chg[0], f.chg[1], f.chg[2]), c01 = ch < 0 ? -1 : clamp(ch / 60, 0, 1), hitNow = f.hitFlash > 5 && q.hf <= 5; q.hf = f.hitFlash;
      const yaw = HP - f.ang; Bots.pose(J, { yaw, vx: o.phase === 'intro' ? 0 : q.vx, vz: o.phase === 'intro' ? 0 : q.vz, air, stun: f.stun > 0, chg: c01, shield: f.shield > 0, hit: hitNow ? 1 : 0, win: o.win === f ? S.wk : 0 }, dt, sc);
      J.root.scale.setScalar(sc); J.root.position.set(x, y + hy, z); J.root.visible = !hidden || q.hid < 1; q.hid = hidden ? (q.hid || 0) + dt * 2.4 : 0; if (hidden && q.hid >= 1) { if (v > 2 && Math.random() < dt * 5) dust(x, y, z, 1, 10, 8, 0.2); return; }
      const u = J.mat.u; u.uHit.value = clamp((f.hitFlash - 2) / 6, 0, 1) * (o.phase === 'ko' || o.phase === 'over' ? Math.max(0, 1 - (S.wk || 0) * 6) : 1); u.uBase.value = y; u.uDust.value.copy(cd); u.uBurn.value = 0;
      if (f.cloak > 0) { setMat(J, J.cl); J.cl.uniforms.uA.value = hidden ? 1 - q.hid : 0.75; if (hidden) return; } else setMat(J, J.mat);
      J.root.updateMatrixWorld(true);
      // 등 추진기
      const jf = clamp((v - 3.4) / 3, 0, 1) + air * 1.4 + (J.def.hover ? 0.3 : 0.1); J.jet.forEach(p => { Bots.at(J, p, tmp); const g = J[p[0]]; tmp2.set(p[1], p[2] - 16, p[3] - 16).applyMatrix4(g.matrixWorld).sub(tmp).normalize(); const l = (7 + 27 * jf) * (0.85 + Math.random() * 0.3); line(tmp.x + tmp2.x * l, tmp.y + tmp2.y * l, tmp.z + tmp2.z * l, tmp.x, tmp.y, tmp.z, 3.4 + jf * 3, '#5BB8FF', 0.35 + jf * 0.6); line(tmp.x + tmp2.x * l * 0.6, tmp.y + tmp2.y * l * 0.6, tmp.z + tmp2.z * l * 0.6, tmp.x, tmp.y, tmp.z, 1.6 + jf * 1.4, '#F2FBFF', 0.3 + jf * 0.7); glow(tmp.x, tmp.y, tmp.z, 5 + jf * 8, '#6FCBFF', 0.25 + jf * 0.55); });
      // 발먼지
      if (!air && v > 1.2 && !J.def.hover) { const s2 = Math.floor(J.st.ph / Math.PI); if (s2 !== q.foot) { q.foot = s2; dust(x - q.vx * 2, y, z - q.vz * 2, 2, 22, 9 + f.rb.r * 0.12, 0.34); } } if (v > 4.6 && Math.random() < dt * 45) dust(x, y, z, 1, 34, 14, 0.4);
      if (S.lv > 1) flat(5, x, y + 1, z, f.rb.r * 1.5, '#000000', 0.5 - air * 0.3, 0, 0, 5);
      // 팀 고리 · 내 표시 · 조준 화살표
      const show = o.phase !== 'ko' && o.phase !== 'over'; if (show) { const rr = f.rb.r + 11; flat(3, x, y + 2, z, rr, TEAM[f.team], 0.95); if (f.mine) flat(8, x, y + 2, z, rr + 13, '#FFD23F', 0.75 + 0.25 * Math.sin(t * 7), t * 0.8); flat(7, x + Math.cos(f.ang) * (rr + 9), y + 3, z + Math.sin(f.ang) * (rr + 9), 9, f.mine ? '#FFD23F' : TEAM[f.team], 1, f.ang); }
      // 힘 모으기
      if (ch >= 0) { const lv = Math.min(2, Math.floor(ch / 30)), part = lv >= 2 ? 1 : (ch % 30) / 30, c = ['#FFFFFF', '#FFD23F', '#FF5A5F'][lv], n = 30, rr = f.rb.r + 18; for (let i = 0; i < n * part; i++) { const a = -HP + i / n * TAU; flat(0, x + Math.cos(a) * rr, y + 4, z + Math.sin(a) * rr, 5, c, 1, 0, 1); } const mz = J.mz[0]; Bots.at(J, mz, tmp); glow(tmp.x, tmp.y, tmp.z, 8 + 15 * c01 + Math.sin(t * 40) * 2, f.rb.w[f.chg.indexOf(ch)].col, 0.9); if (Math.random() < dt * 40) { const a = rnd(0, TAU), b = rnd(-1, 1), d = 34; spawn({ x: tmp.x + Math.cos(a) * d, y: tmp.y + b * 20, z: tmp.z + Math.sin(a) * d, vx: -Math.cos(a) * d * 3.4, vy: -b * 68, vz: -Math.sin(a) * d * 3.4, life: 0.28, s0: 1.8, s1: 0.8, c: f.rb.w[f.chg.indexOf(ch)].col, a: 1, add: 1, line: 1 }); } }
      // 상태: 불·독·마비·거미줄·방패
      if (f.burn > 0 && Math.random() < dt * 34) spawn({ x: x + rnd(-13, 13), y: y + rnd(10, 56), z: z + rnd(-9, 9), vy: rnd(24, 56), life: 0.45, s0: 9, s1: 4, a: 0.8, fire: 1, rot: rnd(0, 6) });
      if (f.poison > 0 && Math.random() < dt * 13) spawn({ x: x + rnd(-15, 15), y: y + rnd(14, 52), z: z + rnd(-10, 14), vy: rnd(18, 36), life: 0.8, s0: 1.6, s1: rnd(3, 5.4), c: '#7DFF8A', a: 0.95, add: 1, tile: 13 });
      if (f.stun > 0) { const a = rnd(0, TAU), h = rnd(10, 60); drawBolt(x + Math.cos(a) * 15, y + h, z + Math.sin(a) * 15, x + Math.cos(a + 1.6) * 17, y + h + rnd(-16, 16), z + Math.sin(a + 1.6) * 17, '#8FE6FF', 0.95, 1, 5); for (let i = 0; i < 3; i++) { const b = t * 5 + i * TAU / 3; glow(x + Math.cos(b) * 15, y + S.top(f) + 2, z + Math.sin(b) * 15, 7, '#FFE45C', 1, 2, t * 3); } }
      if (f.rootT > 0) { bD.add(14, 2, x, y + 3, z, f.rb.r + 22, 1, 1, 1, 0.95, 0.4, 0, 0, 0, 7); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; line(x + Math.cos(a) * (f.rb.r + 19), y + 2, z + Math.sin(a) * (f.rb.r + 19), x + Math.cos(a) * 7, y + 30 + (i % 2) * 10, z + Math.sin(a) * 7, 1.5, '#F4F8FF', 0.85, 5); } }
      q.sh += ((f.shield > 0 ? 1 : 0) - q.sh) * (1 - Math.exp(-dt * 10)); if (q.sh > 0.03) { const m = take('shield', mk.shield); m.position.set(x, y + 34, z); m.scale.setScalar((f.rb.r + 25) * (0.7 + 0.3 * q.sh)); m.rotation.y = t * 0.5; m.material.uniforms.uA.value = q.sh; }
      if (f.rid === 11 && Math.random() < 0.5) { Bots.at(J, J.spark[0], tmp); drawBolt(tmp.x - 4, tmp.y - 4, tmp.z, tmp.x + rnd(-10, 10), tmp.y + rnd(2, 13), tmp.z + rnd(-8, 8), '#B49BFF', 0.8, 0.7, 4); }
      if (f.rid === 7) { J.mz.forEach(p => { Bots.at(J, p, tmp); glow(tmp.x, tmp.y, tmp.z, 5 + Math.random() * 3, '#FF8A2A', 0.8); }); }
    });
    Object.values(bots).forEach(b => { if (!used.has(b) && b !== S.showJ) b.root.visible = false; });
  }
  function muzzle(J, f, k) {
    const w = f.rb.w[k]; if (w.kind !== 'shot' && w.kind !== 'cone') return; J.root.updateMatrixWorld(true); J.mz.forEach(p => { Bots.at(J, p, tmp); spawn({ x: tmp.x, y: tmp.y, z: tmp.z, life: 0.1, s0: 13, s1: 22, c: w.col, a: 1, add: 1, tile: 2, rot: rnd(0, 6) }); spawn({ x: tmp.x, y: tmp.y, z: tmp.z, life: 0.14, s0: 16, s1: 24, c: w.col, a: 0.9, add: 1 }); for (let i = 0; i < 2; i++) spawn({ x: tmp.x, y: tmp.y, z: tmp.z, vx: Math.cos(f.ang) * 34 + rnd(-8, 8), vy: rnd(8, 22), vz: Math.sin(f.ang) * 34 + rnd(-8, 8), life: 0.55, s0: 3, s1: 11, c: '#DAD6D0', a: 0.35, tile: 1, dr: 3, rot: rnd(0, 6) }); });
  }

  /* ---------- 장판·지뢰·포탑 ---------- */
  const ZD = { ice: 1, heal: 1, hole: 1 };
  function things(o, dt) {
    const t = uT.value, live = new Set();
    o.ZONES.forEach(zn => {
      if (SK3 && SK3.hasZone(zn.kind)) { const x = wx(zn.x), z = wz(zn.y); return SK3.zone(zn, x, gh(x, z), z, t); } if (!ZD[zn.kind]) return;
      const key = zn.kind + zn.team + Math.round(zn.x) + '_' + Math.round(zn.y); live.add(key); const x = wx(zn.x), z = wz(zn.y), y = gh(x, z); let q = zs.get(key); if (!q) { q = { a: 0, d: disc({ ice: 3, heal: 4, hole: 5 }[zn.kind], x, y + (zn.kind === 'hole' ? 12 : 3), z, zn.r, { ice: '#9ADCFF', heal: '#6DFFB8', hole: '#8A5BFF' }[zn.kind], 0, 1, 0) }; zs.set(key, q); if (zn.kind === 'ice') { dust(x, y, z, 10, 120, 22, 0.5); sparks(x, y + 10, z, 22, '#BFF0FF', 200, 1.8); } }
      q.a += dt; const gr = 1 - Math.pow(1 - clamp(q.a / 0.35, 0, 1), 3), fd = Math.min(1, zn.life / 30); if (q.d) { q.d.scale.setScalar(zn.r * gr); q.d.material.uniforms.uA.value = fd; }
      if (zn.kind === 'ice') { const m = take('ice', mk.ice); m.position.set(x, y - 2, z); m.scale.set(zn.r, zn.r * gr * fd * 0.8, zn.r); if (Math.random() < dt * 24) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * zn.r; spawn({ x: x + Math.cos(a) * d, y: y + 4, z: z + Math.sin(a) * d, vx: rnd(-6, 6), vy: rnd(8, 24), vz: rnd(-6, 6), life: 1.3, s0: 9, s1: 26, c: '#EAF8FF', a: 0.22, tile: 1, fi: 0.3, rot: rnd(0, 6) }); } }
      else if (zn.kind === 'heal') { if (Math.random() < dt * 16) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * zn.r * 0.9; spawn({ x: x + Math.cos(a) * d, y: y + 4, z: z + Math.sin(a) * d, vy: rnd(26, 50), life: 1.2, s0: 4.6, s1: 3, c: '#8CFFC8', a: 0.95 * fd, add: 1, tile: 11 }); } for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * 0.3; line(x + Math.cos(a) * zn.r * 0.96, y + 34 + Math.sin(t * 3 + i) * 7, z + Math.sin(a) * zn.r * 0.96, x + Math.cos(a) * zn.r * 0.96, y + 2, z + Math.sin(a) * zn.r * 0.96, 7, '#6DFFB8', 0.3 * fd * gr); } }
      else { for (let i = 0; i < 9; i++) { const ph = 1 - ((t * 0.9 + i / 9) % 1), a = i * 2.4 + ph * 5, d = zn.r * ph, a2 = a + 0.35, d2 = Math.min(zn.r, d + 20); line(x + Math.cos(a2) * d2, y + 14 + ph * 26, z + Math.sin(a2) * d2, x + Math.cos(a) * d, y + 14 + ph * 22, z + Math.sin(a) * d, 3, '#C8A8FF', (1 - ph * 0.6) * fd); } glow(x, y + 16, z, 62 * gr, '#7A4BFF', 0.5 * fd); if (Math.random() < dt * 20) { const a = rnd(0, TAU); spawn({ x: x + Math.cos(a) * zn.r, y: y + 6, z: z + Math.sin(a) * zn.r, vx: -Math.cos(a) * zn.r * 1.7, vy: 22, vz: -Math.sin(a) * zn.r * 1.7, life: 0.55, s0: 2.6, s1: 0.8, c: S.dust, a: 1, tile: 15, vr: 9 }); } }
    });
    zs.forEach((q, k) => { if (!live.has(k)) { if (q.d) q.d.on = q.d.visible = false; zs.delete(k); } });
    o.MINES.forEach(m => { const x = wx(m.x), z = wz(m.y), y = gh(x, z), q = take('mine' + m.team, () => mk.mine(m.team)); q.position.set(x, y, z); q.scale.setScalar(1.05); if (!(m.arm > 0) && t % 0.5 < 0.25) { glow(x, y + 8, z, 15, '#FF5A5F', 1); flat(3, x, y + 2, z, 26, '#FF5A5F', 0.55); } });
    o.TUR.forEach(u => { const x = wx(u.x), z = wz(u.y), y = gh(x, z), a = take('tb' + u.team, () => mk.tb(u.team)), b = take('th' + u.team, () => mk.th(u.team)); a.position.set(x, y, z); a.scale.setScalar(1.05); b.position.set(x, y + 20, z); b.rotation.y = HP - u.ang; b.scale.setScalar(1.05); flat(3, x, y + 2, z, 24, TEAM[u.team], 0.8); });
    // 부서진 부품
    debris.forEach(d => { const o2 = d.o; d.t += dt; if (d.rest) return; d.vy -= 460 * dt; o2.position.x += d.vx * dt; o2.position.y += d.vy * dt; o2.position.z += d.vz * dt; o2.rotation.x += d.rx * dt; o2.rotation.z += d.rz * dt; const g = gh(o2.position.x, o2.position.z) + 4; if (o2.position.y < g) { o2.position.y = g; if (Math.abs(d.vy) > 60) dust(o2.position.x, g, o2.position.z, 1, 20, 9); d.vy *= -0.32; d.vx *= 0.55; d.vz *= 0.55; d.rx *= 0.5; d.rz *= 0.5; if (Math.abs(d.vy) < 14) d.rest = 1; } if (d.sm && Math.random() < dt * 26) spawn({ x: o2.position.x, y: o2.position.y, z: o2.position.z, vy: 14, life: 0.8, s0: 4, s1: 13, c: '#4A4648', a: 0.4, tile: 1, rot: rnd(0, 6) }); });
  }
  function weather(dt) {   // 꽃가루·모래바람·눈
    const k = TH[S.theme].air, c = S.ct || [0, 0, 0], w = Math.min(620, (S.cd || 900) * 0.5), n = { pollen: 9, dust: 11, snow: 70 }[k] * (S.lv > 1 ? 0.4 : 1); if (Math.random() < n * dt || k === 'snow') for (let i = 0; i < Math.max(1, Math.round(n * dt)); i++) { const x = c[0] + rnd(-w, w), z = c[2] + rnd(-w * 0.8, w * 0.5); if (k === 'snow') spawn({ x, y: rnd(60, 230), z, vx: rnd(6, 26), vy: rnd(-46, -30), vz: rnd(-6, 12), life: 4.2, s0: rnd(1.2, 2.6), s1: 1.6, c: '#FFFFFF', a: 0.9, tile: 9, fi: 0.1 }); else if (k === 'dust') spawn({ x, y: gh(x, z) + rnd(4, 30), z, vx: rnd(40, 90), vy: rnd(0, 5), vz: rnd(-8, 8), life: 2.4, s0: 20, s1: rnd(50, 90), c: '#EBC795', a: 0.13, tile: 1, fi: 0.35, rot: rnd(0, 6) }); else spawn({ x, y: rnd(16, 110), z, vx: rnd(10, 30), vy: rnd(-9, 5), vz: rnd(-8, 8), life: 4, s0: rnd(1.4, 2.8), s1: 1.6, c: ['#FFFBE0', '#C8E08A', '#FFE9A0'][(Math.random() * 3) | 0], a: 0.85, tile: Math.random() < 0.5 ? 10 : 9, fi: 0.2, vr: rnd(-3, 3) }); }
  }

  /* ---------- 한 장 그리기 ----------
   * o: { dt, phase, pick(고르는 중이면 로봇 번호), P, B, MINES, ZONES, TUR, fx, intro, shake, myTeam, win(이긴 로봇), target, scale } → 캔버스 */
  S.frame = function (o) {
    if (!S.ready()) return null; const dt = Math.min(0.05, o.dt || 0); if (S.want && S.want !== S.cur) { if (worlds[S.want] && worlds[S.want].ok) useTheme(S.want); else if (!worlds[S.want]) loadTheme(S.want).catch(() => {}); } if (!S.cur) return null;
    const px = Math.min(S.pr, Math.max(1, o.scale || 1)), key = Math.round(px * 100); if (S.sz !== key) { S.sz = key; R.setPixelRatio(px); R.setSize(W, H, false); }
    if (o.pick) for (let i = 1; i <= 12; i++) if (!cardsP[i]) { makePortrait(i); break; }
    uT.value += dt; Object.values(pools).forEach(p => { p.n = 0; }); aimCam(o, dt);
    if (o.pick) {
      if (S.dk) { S.dk = 0; sun.intensity = TH[S.theme].si; hemi.intensity = TH[S.theme].hi * 1.3; R.toneMappingExposure = 0.92; }
      Object.values(bots).forEach(b => { b.root.visible = false; }); const J = botOf('show', o.pick), x = SPOT[0], z = SPOT[1], y = gh(x, z); if (S.showId !== o.pick) { S.showId = o.pick; S.shT = 0; J.st.act = null; dust(x, y, z, 8, 60, 13); } S.showJ = J; S.shT += dt; setMat(J, J.mat); J.mat.u.uBase.value = y; J.mat.u.uDust.value.copy(lin(S.dust)); J.mat.u.uHit.value = 0;
      if (S.shT > 1.6) { S.shT = 0; S.shN = ((S.shN || 0) + 1) % 6; const sw = S.shN > 2 && window.GoMechaSkills && window.GoMechaSkills.LIST[o.pick][S.shN - 3]; Bots.fire(J, S.shN % 3, sw && sw.act); } const sc = 0.72 * (o.pick === 12 ? 1.1 : 1), drop = Math.pow(Math.max(0, 1 - (S.shD = S.showP === o.pick ? S.shD + dt * 4 : 0)), 2); S.showP = o.pick; J.root.visible = true; J.root.scale.setScalar(sc); J.root.position.set(x, y + drop * 60, z); Bots.pose(J, { yaw: -0.42 + Math.sin(uT.value * 0.7) * 0.5, vx: 0, vz: 0, chg: -1, air: drop }, dt, sc); flat(3, x, y + 1.5, z, 40, TH[S.theme].ice ? '#4FB4EE' : '#FFD23F', 0.55);
      J.root.updateMatrixWorld(true); J.jet.forEach(p => { Bots.at(J, p, tmp); glow(tmp.x, tmp.y, tmp.z, 6 + drop * 10, '#6FCBFF', 0.4); });
    } else {
      S.showJ = null; P0 = o.P; my0 = o.myTeam; initSkills(); o.fx.forEach(e => { if (e.kind === 'sk') { if (SK3) try { SK3.draw(e); } catch (er) { if (!S.skErr) console.warn('[3D 스킬]', e.v, S.skErr = String(er && er.stack || er)); } return; } if (!seen.has(e)) { seen.add(e); event(e); } });
      // 필살기 동안 둘레를 어둡게 해서 빛이 돋보이게
      { const dk = SK3 ? SK3.dark(o.fx) : 0; S.dk = (S.dk || 0) + (dk - (S.dk || 0)) * (1 - Math.exp(-dt * 9)); const th = TH[S.theme], q = 1 - S.dk * 0.5; sun.intensity = th.si * q; hemi.intensity = th.hi * 1.3 * (1 - S.dk * 0.35); R.toneMappingExposure = 0.92 * (1 - S.dk * 0.16); }
      robots(o, dt); bullets(o, dt); things(o, dt);
      if (o.target && o.target.rb) { const x = wx(o.target.x), z = wz(o.target.y), y = gh(x, z); flat(8, x, y + 3, z, o.target.rb.r + 22, '#FFD23F', 1, -uT.value * 1.6); }
    }
    weather(dt); stepParts(dt);
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; const a = 1 - b.t / b.d; if (a <= 0) { bolts.splice(i, 1); continue; } if (b.k === 'bolt') { drawBolt(b.x, b.y, b.z, b.x2, b.y2, b.z2, b.c, a, 2.2, 11); drawBolt(b.x, b.y, b.z, b.x2, b.y2, b.z2, b.c, a * 0.6, 1, 17); glow(b.x2, b.y2, b.z2, 30 * a, b.c, a); } else { line(b.x, b.y, b.z, b.x2, b.y2, b.z2, 17 * a, b.c, a); line(b.x, b.y, b.z, b.x2, b.y2, b.z2, 6 * a, '#FFFFFF', a); } }
    for (let i = booms.length - 1; i >= 0; i--) { const b = booms[i]; b.t += dt; if (b.t < 0) continue; const k = b.t / b.d; if (k >= 1) { booms.splice(i, 1); continue; } bB.add(Math.min(24, (k * 25) | 0), 0, b.x, b.y + k * 14, b.z, b.s * (0.8 + 0.35 * k), 1.15, 1.1, 1.05, 1, b.rot, 0, 0, 0, 60); if (k < 0.3) glow(b.x, b.y, b.z, b.s * 1.7, '#FFC870', (1 - k / 0.3) * 0.75); }
    scorch.forEach(q => { q.t += dt; bD.add(6, 2, q.x, q.y + 1, q.z, q.s, 0.07, 0.05, 0.05, clamp((16 - q.t) / 4, 0, 1) * (q.a || 0.72), q.rot, 0, 0, 0, 9); });
    discs.forEach(d => { if (d.on && d.dur) { d.t += dt; const k = d.t / d.dur; if (k >= 1) d.on = d.visible = false; else d.material.uniforms.uL.value = k; } }); lights.forEach(l => { l.t += dt; l.intensity = l.t < l.d ? l.p * (1 - l.t / l.d) : 0; });
    for (const k in pools) { const p = pools[k]; for (let i = p.n; i < p.a.length; i++) p.a[i].visible = false; }
    // 해 그림자 상자를 보이는 곳에 맞춤
    if (S.lv < 2) { const th = TH[S.theme], c = o.pick ? [SPOT[0], 0, SPOT[1] - 60] : S.ct, e = o.pick ? 260 : clamp(S.cd * 0.52, 220, 700), q = sun.shadow.camera; tmp.set(...th.dir).normalize(); const sn = 2 * e / sun.shadow.mapSize.x, cx = Math.round(c[0] / sn) * sn, cz = Math.round(c[2] / sn) * sn; sun.target.position.set(cx, 0, cz); sun.position.set(cx + tmp.x * 1200, tmp.y * 1200, cz + tmp.z * 1200); if (Math.abs((q.right || 0) - e) > 6) { q.left = q.bottom = -e; q.right = q.top = e; q.near = 300; q.far = 2300; q.updateProjectionMatrix(); } } else { tmp.set(...TH[S.theme].dir); sun.position.copy(tmp).multiplyScalar(1000); sun.target.position.set(0, 0, 0); }
    sky.position.copy(cam.position); [bA, bN, bD, bB].forEach(b => b.end()); R.shadowMap.autoUpdate = false; if (S.lv < 2 && ((S.fn = (S.fn || 0) + 1) & 1 || o.pick || o.phase === 'intro')) R.shadowMap.needsUpdate = true; R.render(scene, cam); return cv;   // 그림자는 두 장에 한 번만 다시 그림
  };
  if ((window.__GOGO_QA || {}).mecha3dSoft) S.dbg = () => ({ scene, cam, sun, R, T, Bots, bots });
  S.info = () => R && { calls: R.info.render.calls, tris: R.info.render.triangles, parts: PT.length, lv: S.lv, gpu: S.gpu };
  window.GoMecha3D = S;
})();
