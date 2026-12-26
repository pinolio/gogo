/*
 * 6.25. 하늘 — 3D 화면 (v435)
 *  - 게임 규칙·판정은 game.js 그대로. 이 파일은 "보이는 것"만 3D 로 그려서 game.js 의 캔버스에 얹음
 *  - 카메라는 비스듬히 내려다보지만(렌즈를 옆으로 민 방식), 비행기가 나는 높이(z=0)에서는 화면 좌표와 1:1 로 맞음 → 총알 판정과 그림이 어긋나지 않음
 *  - 지도 = m3/tN.webp(색) · hN.png(높이) · pN.json(나무·집 자리). 만드는 도구 = gogo-work 작업도구/하늘3D/bake.py
 *  - 느리면 저절로 가볍게(선명도 → 그림자 → 소품), 그래도 느리거나 3D 가 안 되면 예전 2D 그림
 */
(function () {
  'use strict';
  const DIR = 'games/shooting/sky/m3/', VEN = 'games/action/scfight/vendor/', V = 435;
  const W = 480, H = 640, D = 820, EY = -430, G = 190, L = 1400, WX = 760, KG = (D + G) / D, HMIN = -40, HMAX = 170;
  const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
  const S = { state: 'none', lv: 0 };
  let T = null, R = null, cv = null, scene, cam, sun, amb, rim, land = null, loadP = null, env, gltf, texs = {};
  const uT = { value: 0 }, uFl = { value: 0 }, uCut = { value: 1e6 };
  /* v464 배 보스가 나올 때 땅의 끝: 이 선(세로 자리)보다 위쪽 땅은 바다 밑으로 내려감. 아래 두 식(JS·셰이더)은 꼭 같아야 함 */
  const wob = x => 26 * Math.sin(x * 0.021 + 1) + 13 * Math.sin(x * 0.057), sink = (x, wy) => { const k = clamp((wy + wob(x) - uCut.value) / 110, 0, 1); return k * k * (3 - 2 * k); };
  const SINK = 'uniform float uCut; float sinkK(float x, float wy) { return smoothstep(0., 110., wy + 26. * sin(x * .021 + 1.) + 13. * sin(x * .057) - uCut); }\n';
  const models = {}, stages = {}, pools = {}, script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); });

  /* ---------- 스테이지마다 빛·물·날씨 ---------- */
  const TH = [null,
    { sun: 0xFFF1D8, amb: 0xBFD8FF, sea: ['#0B4F8A', '#2FA7C9'], cloud: [0xffffff, 0.62, 9], fx: 'wind' },
    { sun: 0xFFF3D2, amb: 0xC8ECFF, sea: ['#0E78A8', '#4FE0D2'], cloud: [0xffffff, 0.5, 6], fx: 'wind' },
    { sun: 0xFFEBCB, amb: 0xC4DCFF, sea: ['#0C5C96', '#3CC0CC'], cloud: [0xffffff, 0.42, 5], fx: 'wind' },
    { sun: 0xFFE2AE, amb: 0xE2C8B8, cloud: [0xffe9cc, 0.3, 5], fx: 'dust' },
    { sun: 0xFFF2C8, amb: 0xB8E0C8, sea: ['#1F7C78', '#5CC7B0'], cloud: [0xf2fff4, 0.36, 6], fx: 'wind' },
    { sun: 0xFFF0DC, amb: 0xC2D6FF, cloud: [0xffffff, 0.45, 7], fx: 'snow' },
    { sun: 0xFFC8A0, amb: 0xA88CA8, cloud: [0x5a4048, 0.55, 8], fx: 'ember', hot: 1 },
    { sun: 0xA8BEFF, amb: 0x7488D0, sea: ['#071F4E', '#2A5FA8'], cloud: [0x7f90c8, 0.4, 8], fx: 'star', night: 1 },
    { sun: 0xB8BCFF, amb: 0x8088C8, cloud: [0x585e90, 0.6, 10], fx: 'rain', bolt: 1 },
    { sun: 0xE2C2AE, amb: 0xBCC2F0, cloud: [0xffeef6, 0.42, 8], fx: 'petal' }];
  /* ---------- 모델: 파일 · 크기(가장 긴 쪽, 점) · 프로펠러 자리(모델 좌표) ---------- */
  const MD = {
    p0: { f: 'p_player', s: 66, prop: [[-0.92, 0.02, 0, 0.36]] }, p1: { f: 'p_player', s: 66, swap: 'blue', prop: [[-0.92, 0.02, 0, 0.36]] },
    small: { f: 'e_small', s: 51, prop: [[-0.9, 0, 0, 0.4]] }, red: { f: 'e_small', s: 51, swap: 'red', prop: [[-0.9, 0, 0, 0.4]] },
    dive: { f: 'e_dive', s: 52, jet: [[0.86, 0, 0]] }, bomber: { f: 'e_bomber', s: 80, prop: [[-0.5, 0, 0.37, 0.27], [-0.5, 0, -0.37, 0.27]] },
    big: { f: 'e_big', s: 112, jet: [[0.1, -0.05, 0.42], [0.1, -0.05, -0.42]] },
    b1: { f: 'b1_eagle', s: 200, prop: [[-0.5, -0.07, 0.5, 0.26], [-0.5, -0.07, -0.5, 0.26]] },
    b2: { f: 'b2_twinhawk', s: 222, prop: [[-0.14, -0.08, 0.65, 0.27], [-0.14, -0.08, -0.65, 0.27]], jet: [[0.8, 0, 0.13], [0.8, 0, -0.13]] },
    b3: { f: 'b3_gunboat', s: 262, sea: 30 }, b4: { f: 'b4_scorpion', s: 214, land: 1 },
    b5: { f: 'b5_seaplane', s: 288, prop: [[-0.22, -0.1, 0.3, 0.2], [-0.22, -0.1, -0.3, 0.2], [-0.22, -0.1, 0.62, 0.2], [-0.22, -0.1, -0.62, 0.2]] },
    b6: { f: 'b6_snowfort', s: 236, land: 1 }, b7: { f: 'b7_lavaspider', s: 236, legs: 1 }, b8: { f: 'b8_shadowship', s: 310, sea: 33 },
    b9: { f: 'b9_airship', s: 268, side: 1 }, b10: { f: 'b10_skyfort', s: 236 }
  };
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const tex = (n, srgb) => texs[n] || (texs[n] = new Promise((ok, no) => new T.TextureLoader().load(DIR + n + '?v=' + V, t => { if (srgb) t.encoding = T.sRGBEncoding; ok(t); }, undefined, no)));
  const getM = f => models[f] || (models[f] = new Promise((ok, no) => gltf.load(DIR + f + '.glb?v=' + V, g => {
    let m = null; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && !m) m = o; });
    const geo = m.geometry.clone(); ['position', 'normal', 'uv'].forEach(k => { const a = geo.attributes[k]; if (a && !(a.array instanceof Float32Array)) { const n = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) n[i * a.itemSize + j] = a['get' + 'XYZW'[j]](i); geo.setAttribute(k, new T.BufferAttribute(n, a.itemSize)); } });
    geo.applyMatrix4(m.matrixWorld); if (!geo.attributes.normal) geo.computeVertexNormals(); geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new T.Vector3()); geo.translate(-c.x, -c.y, -c.z); geo.computeBoundingBox();
    // 모델은 머리가 -X · 위가 +Y → 머리 -Y(화면 아래) · 위 +Z(카메라 쪽) 로
    geo.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0)));
    geo.computeBoundingSphere(); geo.computeBoundingBox(); const map = m.material.map; if (map) { map.encoding = T.sRGBEncoding; map.anisotropy = 4; }
    ok(models[f].v = { geo, map });
  }, undefined, e => { delete models[f]; no(e); })));
  const P3 = (x, y, z) => new T.Vector3(z, x, y);   // 모델 좌표 → 바꾼 좌표

  const SWAP = { blue: 'diffuseColor.rgb = diffuseColor.bgr * vec3(1.0,1.15,1.05);', red: 'float lm = dot(diffuseColor.rgb, vec3(.5,.45,.05)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(min(1.,lm*5.2), lm*1.25, lm*.35), .92);' };
  function mat(map, swap, o, legs) {
    const m = new T.MeshStandardMaterial(Object.assign({ map, metalness: 0.42, roughness: 0.42, envMapIntensity: 0.8, color: new T.Color(0.86, 0.86, 0.86) }, o || {}));
    m.onBeforeCompile = s => {   // 가장자리 빛(윤곽이 도드라지게) + 색 바꾸기
      if (legs) { s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat lr = smoothstep(.3, .95, length(transformed.xy)), la = floor(atan(transformed.y, transformed.x) * 1.6); transformed.z += lr * .20 * sin(uT * 4.5 + la * 2.3); transformed.xy += lr * .07 * cos(uT * 4.5 + la * 2.3) * vec2(-transformed.y, transformed.x);'); }   // 다리가 따로따로 움직임
      if (swap) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + SWAP[swap]);
      s.fragmentShader = s.fragmentShader.replace('#include <output_fragment>', 'float rimK = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 3.0); outgoingLight += vec3(.55,.72,1.) * rimK * .42;\n#include <output_fragment>');
    }; m.customProgramCacheKey = () => 'sk' + (swap || '') + (legs ? 'L' : ''); return m;
  }
  function canvasTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  const shared = {};
  function common() {
    shared.glow = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    shared.disc = canvasTex(128, 128, g => { g.translate(64, 64); const r = g.createRadialGradient(0, 0, 4, 0, 0, 62); r.addColorStop(0, 'rgba(220,230,245,.5)'); r.addColorStop(0.8, 'rgba(210,224,245,.20)'); r.addColorStop(0.94, 'rgba(255,220,120,.5)'); r.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fill(); for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); const q = g.createLinearGradient(-13, 0, 13, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(-14, -60); g.lineTo(14, -60); g.fill(); } });
    shared.discM = new T.MeshBasicMaterial({ map: shared.disc, transparent: true, depthWrite: false, side: T.DoubleSide });
    shared.discG = new T.PlaneGeometry(2, 2); shared.discG.rotateX(Math.PI / 2);   // 법선 = Y (앞뒤 방향)
    const fa = new T.PlaneGeometry(2, 1); fa.translate(0, 0.5, 0); shared.flameG = fa;   // 불꽃: 카메라를 보는 물방울 모양, +Y 로 길어짐
    const flame = (a, b, c) => new T.MeshBasicMaterial({ map: canvasTex(64, 128, (q, w, h) => { const d = q.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 1 - y / (h - 1), u = Math.abs(x / (w - 1) * 2 - 1), wd = 0.95 * Math.pow(1 - v, 0.7) * Math.min(1, 0.55 + v * 3), e = clamp(1 - u / Math.max(wd, 0.001), 0, 1), hot = clamp(e * 1.7 - v * 1.15, 0, 1), mid = clamp(e * 2 - v * 0.5, 0, 1), n = (y * w + x) * 4; for (let i = 0; i < 3; i++) d.data[n + i] = lerp(lerp(c[i], b[i], mid), a[i], hot); d.data[n + 3] = 255 * clamp(e * 2.4, 0, 1) * clamp((1 - v) * 1.6, 0, 1); } q.putImageData(d, 0, 0); }), transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false });   // 밝은 바다 위에서도 보이게 더하기 섞기를 쓰지 않음
    shared.flameM = flame([255, 252, 220], [255, 176, 40], [255, 70, 16]); shared.flameB = flame([245, 253, 255], [96, 200, 255], [50, 100, 255]);
    shared.steel = new T.MeshStandardMaterial({ color: lin(0x8E9BB0), metalness: 0.7, roughness: 0.32 }); shared.dark = new T.MeshStandardMaterial({ color: lin(0x2A3148), metalness: 0.65, roughness: 0.4 }); shared.gold = new T.MeshStandardMaterial({ color: lin(0xFFC23A), metalness: 0.8, roughness: 0.28 });
    shared.white = new T.MeshBasicMaterial({ color: 0xffffff });
  }
  const mesh = (g, m, sh) => { const o = new T.Mesh(g, m); o.castShadow = sh !== 0; o.receiveShadow = sh === 2; return o; };
  const box = (w, h, d, m, x, y, z, p) => { const o = mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x || 0, y || 0, z || 0); if (p) p.add(o); return o; };
  const cyl = (a, b, h, m, x, y, z, p, n) => { const o = mesh(new T.CylinderGeometry(a, b, h, n || 12), m); o.position.set(x || 0, y || 0, z || 0); if (p) p.add(o); return o; };
  const glow = (c, s, p, x, y, z) => { const o = new T.Sprite(new T.SpriteMaterial({ map: shared.glow, color: c, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); o.scale.set(s, s, 1); o.position.set(x || 0, y || 0, z || 0); if (p) p.add(o); return o; };

  /* ---------- 비행기·보스 하나 만들기 (못 받았으면 null) ---------- */
  function build(key) {
    const d = MD[key], m = models[d.f] && models[d.f].v; if (!m) return null;
    d.mat = d.mat || mat(m.map, d.swap, null, d.legs); d.hot = d.hot || new T.MeshBasicMaterial({ map: m.map, color: new T.Color(3.2, 3.0, 2.7) });
    const o = new T.Group(), body = new T.Group(), b = m.geo.boundingBox, k = d.s / Math.max(b.max.x - b.min.x, b.max.y - b.min.y), sk = new T.Group(); sk.scale.setScalar(k); body.add(sk); o.add(body);
    const ms = mesh(m.geo, d.mat, 1); sk.add(ms); o.u = { key, d, k, body, ms, props: [], flames: [] };
    (d.prop || []).forEach(([x, y, z, r]) => { const q = new T.Mesh(shared.discG, shared.discM); q.scale.setScalar(r); q.position.copy(P3(x, y, z)); sk.add(q); o.u.props.push(q); });
    (d.jet || []).forEach(([x, y, z]) => { const q = new T.Mesh(shared.flameG, shared.flameM); q.position.copy(P3(x, y, z)); q.scale.set(0.055, 0.4, 0.055); sk.add(q); o.u.flames.push(q); });
    if (/^p\d/.test(key)) { [0].forEach(z => { const q = new T.Mesh(shared.flameG, key === 'p1' ? shared.flameB : shared.flameM); q.position.copy(P3(0.97, 0.0, z * 0.55)); q.scale.set(0.11, 0.6, 0.11); const gl2 = glow(key === 'p1' ? 0x6fd0ff : 0xffa850, 0.42, sk); gl2.position.copy(P3(0.93, 0.05, z)); sk.add(q); o.u.flames.push(q); }); }
    return o;
  }
  function topAt(o, x, y) {   // 보스 몸통 윗면 높이 (포탑을 얹을 자리)
    o.updateMatrixWorld(true); const rc = new T.Raycaster(new T.Vector3(x, y, 600), new T.Vector3(0, 0, -1)), h = rc.intersectObject(o.u.ms, false)[0]; return h ? h.point.z : null;
  }
  function turret(sc, hot) {   // 각진 회전 포탑 + 두 줄 포신 (h 의 아이 1~4 = 포신·포구: 쏠 때 뒤로 밀림)
    const G2 = shared.gun = shared.gun || { a: new T.MeshStandardMaterial({ color: lin(0x46506A), metalness: 0.2, roughness: 0.65, envMapIntensity: 0.5, flatShading: true }), b: new T.MeshStandardMaterial({ color: lin(0x232A3C), metalness: 0.2, roughness: 0.6, envMapIntensity: 0.5, flatShading: true }), y: new T.MeshStandardMaterial({ color: lin(0xE0A020), metalness: 0.2, roughness: 0.5, envMapIntensity: 0.6 }) };
    const g = new T.Group(); cyl(10.5, 11.5, 3, G2.b, 0, 0, 0, g, 20).rotation.x = Math.PI / 2; const ring = mesh(new T.TorusGeometry(10, 0.9, 6, 28), G2.y, 0); ring.position.z = 1.6; g.add(ring); const h = new T.Group(); g.add(h); g.u = h;
    rbox(15, 14, 7, G2.a, 0, 1.5, 5, h, 1.8); [-3.6, 3.6].forEach(x => { cyl(1.5, 1.9, 20, G2.b, x, -13, 5, h, 10); cyl(2.4, 2.4, 3.4, G2.y, x, -22, 5, h, 10); });
    rbox(6, 6, 3, G2.b, 0, 3, 9.4, h, 0.9); const eye = mesh(new T.CircleGeometry(1.7, 14), new T.MeshBasicMaterial({ color: hot || 0xff5a2a }), 0); eye.position.set(0, 3, 11.1); h.add(eye); [-6.4, 6.4].forEach(x => rbox(2.6, 9, 4, G2.b, x, 2, 7.4, h, 0.6)); g.scale.setScalar(sc); return g;
  }
  function buildBoss(n, def) {
    const o = build('b' + n); if (!o) return null; const u = o.u; u.guns = [];
    if (u.d.side) { u.body.children[0].rotation.z = -Math.PI / 2; }
    if (n === 10) {   // 하늘 요새: 도는 고리 두 겹 + 빛나는 심장
      const mk = (r, w, c, k) => { const g = new T.Group(), a = mesh(new T.TorusGeometry(r, w, 8, 56), shared.dark), b2 = mesh(new T.TorusGeometry(r, w * 0.45, 6, 56), new T.MeshBasicMaterial({ color: c }), 0); b2.position.z = w * 0.9; g.add(a, b2); for (let i = 0; i < k; i++) { const an = i / k * TAU, q = new T.Group(); q.position.set(Math.cos(an) * r, Math.sin(an) * r, 0); q.rotation.z = an; box(20, 14, 11, shared.steel, 0, 0, 0, q); box(7, 17, 5, shared.gold, 5, 0, 6, q); cyl(2, 2.6, 16, shared.dark, 13, 0, 2, q, 8).rotation.z = Math.PI / 2; g.add(q); } u.body.add(g); return g; };
      u.r1 = mk(128, 5, 0xff5a3a, 10); u.r1.scale.y = 0.8; u.r2 = mk(92, 3.4, 0xffc23a, 6); u.r2.scale.y = 0.85; u.r2.position.z = -14; u.core = glow(0xff6a3a, 90, u.body, 0, 6, 40);
    }
    if (n === 7) { u.core = glow(0xff5a1a, 110, u.body, 0, 0, 42); }
    if (n === 9) { u.core = glow(0x9a7bff, 200, u.body, 0, 0, -20); }
    if (n === 8) { [-90, -40, 10, 60, 108].forEach(y => glow(0xa05aff, 34, u.body, 0, -y, 24)); }
    u.bow = null; o.updateMatrixWorld(true);
    def.guns.forEach(([x, y]) => { let z = topAt(o, x, -y); const t = turret(n >= 6 ? 1.15 : 0.95, n === 8 || n === 9 ? 0xb070ff : 0xff7a3a); if (z == null) { const p = cyl(9, 11, 8, shared.steel, x, -y, 0, u.body, 10); p.rotation.x = Math.PI / 2; z = 4; } t.position.set(x, -y, z + 1); u.body.add(t); u.guns.push(t); });
    return o;
  }

  /* ---------- 로봇 (변신) ---------- */
  function rbox(w, h, d, m, x, y, z, p, b) {   // 모서리를 깎은 상자
    b = b == null ? Math.min(w, h, d) * 0.2 : b; const s = new T.Shape(), a = w / 2 - b, c = h / 2 - b, e = b * 0.9; s.moveTo(-a + e, -c); s.lineTo(a - e, -c); s.lineTo(a, -c + e); s.lineTo(a, c - e); s.lineTo(a - e, c); s.lineTo(-a + e, c); s.lineTo(-a, c - e); s.lineTo(-a, -c + e);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.1, d - b * 2), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1 }); g.translate(0, 0, -(d - b * 2) / 2); const o = mesh(g, m); o.position.set(x || 0, y || 0, z || 0); if (p) p.add(o); return o;
  }
  function buildRobot(slot) {
    const M = (c, me, ro) => new T.MeshStandardMaterial({ color: lin(c), metalness: me, roughness: ro, envMapIntensity: 0.75 }), A = M(slot ? 0x2458C8 : 0xBE2420, 0.55, 0.3), A2 = M(slot ? 0x16357E : 0x7A1414, 0.55, 0.35), Wt = M(0x98A4BE, 0.35, 0.45), K = M(0x232A40, 0.6, 0.4), Y = shared.gold, eye = new T.MeshBasicMaterial({ color: slot ? 0x9ff0ff : 0xfff07a });
    const o = new T.Group(), r = new T.Group(); o.add(r); const u = o.u = { r, parts: [] }, J = (x, y, z, p) => { const g = new T.Group(); g.position.set(x, y, z); (p || r).add(g); u.parts.push(g); return g; };
    const chest = J(0, 6, 0); rbox(20, 12, 11, A, 0, 1, 0, chest, 2.4); [-1, 1].forEach(s => { rbox(8.4, 8, 4, A2, s * 5, 2.4, 5, chest, 1.2); for (let i = 0; i < 3; i++) box(5.2, 0.7, 0.8, Y, s * 5, 0.6 + i * 1.8, 7.2, chest); }); rbox(5, 9, 5, K, 0, 0.5, 5.6, chest, 1.2); const core = cyl(2.1, 2.1, 1.2, eye, 0, 0.5, 8.4, chest, 14); core.rotation.x = Math.PI / 2; glow(slot ? 0x2f8fd0 : 0xd08018, 9, chest, 0, 0.5, 10); rbox(11, 6, 8, K, 0, -7.5, 0, chest, 1.5); rbox(13, 5, 9, A2, 0, -12.5, 0, chest, 1.6); rbox(5, 6.5, 3, A, 0, -13.5, 4.6, chest, 1);
    const head = J(0, 16, 1.5); rbox(6.6, 7, 7.4, Wt, 0, 0, 0, head, 1.7); box(5.4, 1.5, 1, eye, 0, 0.6, 3.8, head); rbox(3, 2.4, 2, A, 0, -2.6, 3.4, head, 0.6); [-1, 1].forEach(s => { const q = rbox(1.3, 8, 1.3, Y, s * 3, 5.4, 2.4, head, 0.3); q.rotation.z = -s * 0.62; rbox(1.8, 4, 4, A2, s * 3.7, 0, 0, head, 0.5); }); rbox(2, 4.4, 6, A, 0, 4, -0.4, head, 0.6);
    const wingS = new T.Shape(); wingS.moveTo(0, -4); wingS.lineTo(0, 5); wingS.lineTo(24, 13); wingS.lineTo(29, 11); wingS.lineTo(22, 3); const wingG = new T.ExtrudeGeometry(wingS, { depth: 1.1, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.4, bevelSegments: 1 });
    const back = J(0, 7, -7); rbox(14, 12, 6, K, 0, 0, 0, back, 1.4); [-1, 1].forEach(s => { const g = new T.Group(); g.position.set(s * 5, 0, -1); g.rotation.set(0, s * 0.32, s * 0.12); g.scale.x = s; back.add(g); g.add(mesh(wingG, A)); const g2 = new T.Group(); g2.position.set(s * 5, -5, -1.4); g2.rotation.set(0, s * 0.3, -s * 0.52); g2.scale.set(s * 0.72, 0.7, 1); back.add(g2); g2.add(mesh(wingG, Wt)); cyl(2.6, 3.6, 9, shared.steel, s * 4.6, -7, -1.5, back); });
    u.fl = [-4.6, 4.6].map(x => { const q = new T.Mesh(shared.flameG, slot ? shared.flameB : shared.flameM); q.rotation.z = Math.PI; q.position.set(x, -11, -1.5); q.scale.set(3.4, 20, 3.4); back.add(q); return q; });
    u.arm = [-1, 1].map(s => { const a = J(s * 13, 10, 0); rbox(9, 9.4, 10.5, A, s * 1.8, 0.6, 0, a, 2.3); rbox(4, 2, 11.4, Y, s * 2.4, -2.6, 0, a, 0.5); cyl(2.1, 2.1, 7, K, s * 2, -6.5, 0, a, 10); const f = new T.Group(); f.position.set(s * 2, -11, 0); a.add(f); rbox(6.6, 8.6, 7, Wt, 0, 0, 0, f, 1.7); rbox(7, 2.6, 7.6, A2, 0, 2.8, 0, f, 0.8); const gun = new T.Group(); gun.position.set(s * 1.6, 0, 4.6); f.add(gun); rbox(4.6, 12, 5, K, 0, 4, 0, gun, 1); cyl(1.5, 1.7, 17, shared.steel, 0, 17, 0, gun, 12); cyl(2.4, 2.4, 3.4, Y, 0, 25, 0, gun, 12); glow(slot ? 0x6fd8ff : 0xffa040, 9, gun, 0, 27, 0); return a; });
    u.leg = [-1, 1].map(s => { const a = J(s * 5, -14, 0); rbox(6, 9.5, 7, Wt, 0, -4, 0, a, 1.5); rbox(2.2, 7, 7.6, A2, s * 2.7, -4, 0, a, 0.6); const k = new T.Group(); k.position.set(0, -9.6, 0); a.add(k); rbox(7.6, 12.5, 8.4, A, 0, -5.4, 0.4, k, 2); rbox(4, 4.4, 3, Y, 0, -0.4, 4.4, k, 0.9); rbox(3, 7, 2, Wt, 0, -6.4, 4.8, k, 0.6); rbox(7.4, 4, 11.5, K, 0, -12.6, 1.6, k, 1.2); a.k = k; return a; });
    u.ring = new T.Mesh(new T.TorusGeometry(26, 1.6, 8, 40), new T.MeshBasicMaterial({ color: slot ? 0x7fd8ff : 0xffd23f, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); o.add(u.ring); o.scale.setScalar(0.96); return o;
  }

  /* ---------- 아이템: 빙글 도는 메달 ---------- */
  function buildItem(k) {
    const c = { P: ['#FF5A4A', '#8E1410', 'P'], B: ['#3DDC84', '#0E6A3A', 'B'], star: ['#FFD23F', '#A8640A', '★'] }[k], o = new T.Group(), g = new T.Group(); o.add(g);
    const face = canvasTex(128, 128, q => { const r = q.createRadialGradient(46, 40, 6, 64, 64, 66); r.addColorStop(0, '#ffffff'); r.addColorStop(0.3, c[0]); r.addColorStop(1, c[1]); q.fillStyle = r; q.fillRect(0, 0, 128, 128); q.strokeStyle = 'rgba(255,255,255,.7)'; q.lineWidth = 5; q.beginPath(); q.arc(64, 64, 52, 0, TAU); q.stroke(); q.font = '900 82px Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 12; q.strokeStyle = '#141833'; q.strokeText(c[2], 64, 69); q.fillStyle = '#fff'; q.fillText(c[2], 64, 69); });
    const f = new T.MeshStandardMaterial({ map: face, metalness: 0.25, roughness: 0.3, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.35 }), m = mesh(new T.CylinderGeometry(15, 15, 5, 28), [shared.gold, f, f]); m.rotation.set(Math.PI / 2, Math.PI / 2, 0); g.add(m); const t = mesh(new T.TorusGeometry(15.5, 2.2, 8, 30), shared.gold); g.add(t); glow(c[0], 62, o, 0, 0, -6); o.u = { g }; return o;
  }
  function buildGold() {   // v447 금덩어리: 울퉁불퉁한 금 조각 (적을 잡으면 떨어짐)
    if (!shared.nugG) { const g = new T.IcosahedronGeometry(8.4, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + 0.17 * Math.sin(x * 0.9 + 1) * Math.cos(y * 0.8) + 0.12 * Math.sin(z * 1.1 + y * 0.5); a.setXYZ(i, x * k * 1.2, y * k * 0.92, z * k * 0.9); } g.computeVertexNormals(); shared.nugG = g; shared.nugM = new T.MeshStandardMaterial({ color: lin(0xFFD428), metalness: 0.72, roughness: 0.24, emissive: lin(0xB88400), emissiveIntensity: 0.5, flatShading: true }); }
    const o = new T.Group(), g = new T.Group(); o.add(g); g.add(mesh(shared.nugG, shared.nugM)); glow(0xffb020, 30, o, 0, 0, -5); o.u = { g }; return o;
  }
  /* ---------- 땅 위 적: 전차 · 함정 · 공중 포대 ---------- */
  function buildGround(kind) {
    const o = new T.Group(), b = new T.Group(); o.add(b); const A = new T.MeshStandardMaterial({ color: lin(kind === 'boat' ? 0x5F7290 : 0x8A8748), metalness: 0.4, roughness: 0.5 }), B2 = new T.MeshStandardMaterial({ color: lin(kind === 'boat' ? 0x3E4C66 : 0x5E6136), metalness: 0.35, roughness: 0.55 }), tw = new T.Group();
    if (kind === 'boat') {
      const s = new T.Shape(); s.moveTo(0, -34); s.quadraticCurveTo(13, -14, 12, 8); s.lineTo(9, 29); s.lineTo(-9, 29); s.lineTo(-12, 8); s.quadraticCurveTo(-13, -14, 0, -34); const h = mesh(new T.ExtrudeGeometry(s, { depth: 9, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 2 }), A); h.position.z = -3; b.add(h);
      const s2 = mesh(new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }), B2); s2.scale.set(0.84, 0.86, 1); s2.position.z = 7.4; b.add(s2); box(12, 15, 9, new T.MeshStandardMaterial({ color: lin(0xAEBBD0), roughness: 0.5 }), 0, 9, 13, b); box(10.5, 2, 3.4, new T.MeshStandardMaterial({ color: lin(0x2B6FB0), metalness: 0.9, roughness: 0.15 }), 0, 0.8, 14.5, b); cyl(0.7, 0.9, 20, shared.steel, 0, 12, 26, b, 6).rotation.x = Math.PI / 2; box(8, 1.2, 1.2, shared.steel, 0, 12, 32, b); cyl(3, 3.4, 9, shared.dark, 0, 19, 13, b, 10).rotation.x = Math.PI / 2; tw.position.set(0, -13, 10); glow(0xff5a3a, 12, b, 0, 12, 37);
    } else {
      if (kind === 'tower') { cyl(17, 21, 24, new T.MeshStandardMaterial({ color: lin(0x9AA3B4), roughness: 0.8 }), 0, 0, 0, b, 8).rotation.x = Math.PI / 2; cyl(20, 20, 4, B2, 0, 0, 13, b, 8).rotation.x = Math.PI / 2; tw.position.z = 17; }
      else if (kind === 'float') { cyl(22, 13, 12, shared.dark, 0, 0, 0, b, 10).rotation.x = Math.PI / 2; const t = mesh(new T.TorusGeometry(21, 1.6, 6, 30), new T.MeshBasicMaterial({ color: 0x7fd8ff }), 0); t.position.z = 5; b.add(t); glow(0x6fd0ff, 70, b, 0, 0, -12); tw.position.z = 8; }
      else { [-1, 1].forEach(s => { box(9, 42, 10, shared.dark, s * 13, 0, 5, b); for (let i = 0; i < 9; i++) box(9.6, 1.8, 11, shared.steel, s * 13, -18 + i * 4.5, 5, b); }); box(21, 38, 9, A, 0, 0, 8, b); box(18, 9, 3, B2, 0, 12, 13, b); tw.position.z = 13; }
    }
    cyl(9, 10.5, 7, A, 0, 0, 3, tw, 8).rotation.x = Math.PI / 2; cyl(4, 4.5, 3, B2, 2, 2, 8, tw, 10).rotation.x = Math.PI / 2; cyl(1.6, 2, 25, shared.dark, 0, -19, 3.5, tw, 8); cyl(2.6, 2.6, 4, shared.gold, 0, -31, 3.5, tw, 8); b.add(tw); o.u = { b, tw }; return o;
  }

  /* ---------- 나무·집 같은 소품 (한 덩어리로 그려서 가벼움) ---------- */
  function merge(list) {   // [geometry, 색, 행렬]
    const p = [], n = [], c = [], q = new T.Color(); list.forEach(([g, col, m]) => { g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m); g.computeVertexNormals(); const P = g.attributes.position.array, N = g.attributes.normal.array; q.copy(lin(col)); for (let i = 0; i < P.length; i++) { p.push(P[i]); n.push(N[i]); } for (let i = 0; i < P.length / 3; i++) c.push(q.r, q.g, q.b); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
  }
  const M4 = (x, y, z, rx, ry, rz, sx, sy, sz) => new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
  const geos = {};
  function propGeo(k) {
    if (geos[k]) return geos[k];
    const UP = Math.PI / 2, bx = (w, d, h, c, x, y, z, rz) => [new T.BoxGeometry(w, d, h), c, M4(x, y, z + h / 2, 0, 0, rz)], cn = (r, h, c, z, n, x, y) => [new T.ConeGeometry(r, h, n || 7), c, M4(x, y, z + h / 2, UP)], cy = (a, b, h, c, z, n, x, y) => [new T.CylinderGeometry(a, b, h, n || 7), c, M4(x, y, z + h / 2, UP)], bl = (r, c, x, y, z, s, dt) => [new T.IcosahedronGeometry(r, dt == null ? 1 : dt), c, M4(x, y, z, 0.3, 0.7, 0.2, 1, 1, s || 0.85)];
    const roof = (w, d, h, z, c, x, y) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); return [g, c, new T.Matrix4().makeTranslation(x || 0, (y || 0) + d / 2, z).multiply(new T.Matrix4().makeRotationX(UP))]; };
    const win = (w, d, h, z0, c) => { const o = []; for (let z = z0; z < h - 3; z += 6) o.push(bx(w + 0.5, d + 0.5, 2.4, c, 0, 0, z)); return o; };
    const L_ = {
      tree: () => [cy(0.9, 1.3, 6, 0x6B4A2E, 0, 5), bl(5.4, 0x3F8A35, 0, 0, 9), bl(4.3, 0x57A542, -2.2, 1.6, 12, 0.85, 0), bl(3.6, 0x2F7030, 2.8, -1.6, 8, 0.85, 0)],
      tree2: () => [cy(0.8, 1.2, 6, 0x6B4A2E, 0, 5), bl(4.8, 0x5C9A34, 0, 0, 9.5, 1.2), bl(3.5, 0x7DB846, -1, 1, 13.5, 0.85, 0)],
      palm: () => { const o = [cy(0.6, 1, 15, 0x9A7448, 0, 5)]; for (let i = 0; i < 7; i++) { const g = new T.ConeGeometry(1.7, 11, 4); g.scale(1, 1, 0.3); g.translate(0, 5.5, 0); g.rotateX(-0.45); g.rotateZ(i / 7 * TAU); o.push([g, i % 2 ? 0x3E9A40 : 0x5DB84C, M4(0, 0, 15.5)]); } return o; },
      pine: () => [cy(0.8, 1.1, 5, 0x5A4030, 0, 5), cn(5.6, 9, 0x2C5E4A, 3), cn(4.4, 8, 0x37705A, 8), cn(3, 7, 0xE8F2FF, 13)],
      bush: () => [bl(3.2, 0x5A9440, 0, 0, 2), bl(2.4, 0x78AE4C, 2.5, 1, 1.6)], rock: () => [[new T.DodecahedronGeometry(5, 0), 0x8E877C, M4(0, 0, 2, 0.4, 0.3, 0, 1.1, 0.8, 0.9)], [new T.DodecahedronGeometry(3, 0), 0xA39A8C, M4(4.4, 2, 1)]],
      rockd: () => [[new T.DodecahedronGeometry(5, 0), 0xB87A48, M4(0, 0, 3, 0.4, 0.3, 0, 1.1, 0.9, 1.3)], [new T.DodecahedronGeometry(3, 0), 0xD39A62, M4(5, 1, 1)]], rocks: () => [[new T.DodecahedronGeometry(5, 0), 0x707B8E, M4(0, 0, 3, 0.4, 0.3, 0, 1.1, 0.9, 1.2)], [new T.DodecahedronGeometry(4.2, 0), 0xF4F8FF, M4(-0.4, 0.4, 5.6, 0, 0, 0, 1, 0.9, 0.7)]],
      rockv: () => [[new T.DodecahedronGeometry(5, 0), 0x3A2C2E, M4(0, 0, 3, 0.4, 0.3, 0, 1.1, 0.9, 1.4)], [new T.DodecahedronGeometry(3.4, 0), 0x54403E, M4(4, -2, 2)]], spike: () => [cn(6, 34, 0x2E2428, 0, 6), cn(4, 22, 0x453638, 0, 5, 6, 3), cn(3, 15, 0x6A2A18, 0, 5, -5, 2)],
      dead: () => [cy(0.7, 1.3, 13, 0x2A2022, 0, 5), [new T.CylinderGeometry(0.3, 0.6, 9, 4), 0x2A2022, M4(3, 0, 13, 1.2, 0, -0.9)], [new T.CylinderGeometry(0.3, 0.6, 8, 4), 0x2A2022, M4(-3, 1, 11, 1.2, 0, 0.9)]],
      cactus: () => [cy(1.8, 2, 14, 0x4F8E46, 0, 8), cy(1.2, 1.2, 6, 0x5FA052, 6, 7, 5, 0), bx(5, 2, 2, 0x4F8E46, 2.6, 0, 6), cy(1.2, 1.2, 5, 0x5FA052, 4, 7, -4.6, 0), bx(5, 2, 2, 0x4F8E46, -2.4, 0, 4)],
      house: () => [bx(17, 20, 9, 0xF1E3CC, 0, 0, 0), roof(21, 23, 8, 9, 0xD2573F), bx(3, 3, 6, 0x9A6A50, 5, 5, 11), bx(17.4, 4, 3, 0x7FB4DA, 0, -4, 3.5), bx(17.4, 4, 3, 0x7FB4DA, 0, 5, 3.5), bx(4, 20.4, 6, 0x7A4A34, 0, 0, 0)],
      cabin: () => [bx(17, 20, 8, 0x8A5A3C, 0, 0, 0), roof(22, 24, 11, 8, 0xF6FAFF), bx(3, 3, 9, 0x6A6E7A, 5, 5, 10), bx(17.4, 4, 3.4, 0xFFD27A, 0, -4, 3), bx(5, 20.4, 6, 0xFFD27A, 0, 0, 1)],
      bld: () => [bx(36, 22, 30, 0xE3D8C6, 0, 0, 0), ...win(36, 22, 30, 5, 0x5C9CCB), bx(33, 19, 1, 0xB4AA9C, 0, 0, 30), bx(8, 7, 5, 0xCFC6B8, -9, 3, 30), cy(3, 3, 6, 0x9FB4C8, 30, 8, 10, 0)],
      tower: () => [bx(34, 34, 12, 0xC9D2DF, 0, 0, 0), bx(25, 25, 62, 0x9CC0DC, 0, 0, 12), ...win(25, 25, 74, 16, 0x2E6EA6), bx(18, 18, 8, 0xE8EEF6, 0, 0, 74), cy(0.6, 0.9, 20, 0xE05A4A, 82, 5)],
      cont: () => [bx(16, 7, 7, 0xffffff, 0, 0, 0)], sail: () => [bx(4, 13, 2.4, 0xF6F2E8, 0, 0, 0), [new T.ConeGeometry(4.5, 15, 3), 0xffffff, M4(0, 1, 9, UP, 0, 0, 0.35, 1, 1)], cy(0.3, 0.3, 17, 0x8A6A4A, 1, 4)],
      boat: () => [bx(7, 19, 4, 0xD9604A, 0, 0, -1), [new T.ConeGeometry(4.9, 8, 4), 0xD9604A, M4(0, -13, 1, UP * 2, UP / 2, 0, 1, 1, 0.55)], bx(5, 7, 5, 0xF6F6F6, 0, 3, 3), bx(5.4, 2, 2, 0x3A78B0, 0, 0.6, 5)],
      cargo: () => { const o = [bx(24, 92, 9, 0x8E3B34, 0, 0, -3), [new T.ConeGeometry(17, 18, 4), 0x8E3B34, M4(0, -54, 1.5, UP * 2, UP / 2, 0, 1, 1, 0.375)], bx(20, 14, 19, 0xF2F2EA, 0, 36, 6), bx(20.6, 4, 3, 0x3A78B0, 0, 28.6, 19), cy(3, 3.4, 10, 0xE0A23A, 24, 8, 0, 40)]; [0xD8604A, 0x3F86C8, 0xE8B23A, 0x4FA868, 0xE8E2D2, 0xD8604A, 0x3F86C8, 0x4FA868].forEach((c, i) => o.push(bx(9, 13, i % 3 ? 7 : 13, c, i % 2 ? 5 : -5, -36 + (i >> 1) * 15, 6))); return o; },
      crane: () => [bx(4, 4, 46, 0xE8A02E, -9, -10, 0), bx(4, 4, 46, 0xE8A02E, -9, 10, 0), bx(4, 4, 46, 0xE8A02E, 9, -10, 0), bx(4, 4, 46, 0xE8A02E, 9, 10, 0), bx(76, 5, 5, 0xF2B23A, 12, 0, 46), bx(24, 25, 4, 0xD8902A, 0, 0, 42), bx(10, 9, 9, 0xF6F6F6, -14, 0, 50), bx(1, 1, 24, 0x3A4258, 38, 0, 22)],
      light: () => [cy(5, 7.5, 12, 0xF6F6F6, 0, 12), cy(4.4, 5, 11, 0xE0483E, 12, 12), cy(3.8, 4.4, 11, 0xF6F6F6, 23, 12), cy(5.6, 5.6, 2, 0x2A3148, 34, 12), cy(3, 3, 6, 0xFFF0A0, 36, 10), cn(4.6, 5, 0xE0483E, 42, 12), bx(13, 10, 7, 0xF1E3CC, 11, 4, 0), roof(15, 12, 5, 7, 0xD2573F, 11, 4)],
      ruin: () => { const o = [bx(60, 40, 4, 0xCBA06A, 0, 0, 0), bx(48, 30, 4, 0xD9B27C, 0, 0, 4)]; [[-20, -11, 26], [-7, -11, 26], [7, -11, 15], [20, -11, 26], [-20, 11, 19], [-7, 11, 26], [7, 11, 26], [20, 11, 9]].forEach(([x, y, h]) => { o.push(cy(2.4, 2.8, h, 0xE6C48E, 8, 9, x, y)); }); o.push(bx(20, 6, 4, 0xE6C48E, -13, -11, 34), bx(20, 6, 4, 0xE6C48E, 0, 11, 34)); return o; },
      temple: () => { const o = []; for (let i = 0; i < 5; i++) o.push(bx(66 - i * 12, 66 - i * 12, 11, i % 2 ? 0x8F9A78 : 0xA3A98A, 0, 0, i * 11)); o.push(bx(13, 40, 5, 0xB8BA9C, 0, -22, 22), bx(13, 14, 11, 0x7F8A6A, 0, 0, 55), bx(17, 18, 3, 0x9FA584, 0, 0, 66), bl(6, 0x4A8A3A, 20, 18, 24), bl(5, 0x4A8A3A, -26, -14, 13)); return o; },
      fisle: () => { const g = new T.ConeGeometry(44, 70, 9, 3), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = 1 + 0.22 * Math.sin(i * 12.9); a.setXYZ(i, a.getX(i) * k, a.getY(i), a.getZ(i) * k); } return [[g, 0x8C7A8E, M4(0, 0, -35, -UP)], [new T.CylinderGeometry(45, 42, 7, 9), 0x7FC06A, M4(0, 0, 1, UP)], bx(24, 24, 14, 0xF6EEE4, -4, 2, 4), roof(30, 28, 13, 18, 0xE0607A, -4, 2), cy(6, 7, 34, 0xF6EEE4, 4, 10, 16, 8), cn(9, 14, 0x5A78E0, 38, 10, 16, 8), bl(8, 0x57A542, -24, -12, 11), bl(7, 0x6DBB55, 18, -20, 10), bl(6, 0x3F8A35, -20, 20, 9)]; },
      bolt: () => [bl(1, 0x7C82A8, 0, 0, -40)]
    };
    return (geos[k] = merge(L_[k]()));
  }
  const CC = [0xD8604A, 0x3F86C8, 0xE8B23A, 0x4FA868, 0xE8E2D2];

  /* ---------- 스테이지 땅 ---------- */
    function landMat(map, kind, th, hm, noise) {
    const m = new T.MeshLambertMaterial({ map, color: new T.Color(0.47, 0.47, 0.47), transparent: kind === 'sea' });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uT, uFl, uCut, uN: { value: noise }, uH: { value: hm }, uA: { value: lin(th.sea ? th.sea[0] : 0) }, uB: { value: lin(th.sea ? th.sea[1] : 0) } });
      s.vertexShader = 'varying vec2 vQ; varying float vS;\n' + SINK + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xy; vS = (modelMatrix * vec4(position, 1.)).y;' + (kind === 'sea' ? '' : ' transformed.z = mix(transformed.z, -40., sinkK(position.x, vS));'));
      s.fragmentShader = 'varying vec2 vQ; varying float vS;\n' + SINK + 'uniform float uT, uFl; uniform sampler2D uN, uH; uniform vec3 uA, uB; vec3 glowC;\n' + s.fragmentShader;
      if (kind === 'sea') s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
        vec2 p = vec2(vQ.x / 350., vQ.y / 350.); float h = texture2D(uH, vec2(vQ.x / 760. + .5, vQ.y / 1400.)).r * 210. - 40.; h = mix(h, -40., sinkK(vQ.x, vS));
        float a = texture2D(uN, p * 1. + vec2(.013, .021) * uT).r, b = texture2D(uN, p * 2. - vec2(.02, .011) * uT).g, c = texture2D(uN, p * 4. + vec2(-.03, .035) * uT).r, d = texture2D(uN, p * 4. + vec2(.031, -.02) * uT + .37).g;
        vec2 e1 = vec2(.006, 0.), qa = p * 2. + vec2(.03, .04) * uT, qb = p * 4. - vec2(.045, .02) * uT; vec2 gr = vec2(texture2D(uN, qa + e1.xy).g - texture2D(uN, qa - e1.xy).g, texture2D(uN, qa + e1.yx).g - texture2D(uN, qa - e1.yx).g) + .7 * vec2(texture2D(uN, qb + e1.xy).r - texture2D(uN, qb - e1.xy).r, texture2D(uN, qb + e1.yx).r - texture2D(uN, qb - e1.yx).r);
        vec3 nn = normalize(vec3(-gr * 5.5, 1.)); float web = 1. - abs(c - d) * 3.2, web2 = 1. - abs(a - b) * 5.; float dep = clamp(-h / 28., 0., 1.);
        vec3 w = mix(uB, uA, smoothstep(.05, .9, dep)); w *= .80 + .5 * (a * .6 + b * .4) + (nn.x * -.62 + nn.y * .5) * .95; w += (uB * .5 + .04) * smoothstep(.5, 1., web) * .16;
        float crest = smoothstep(.93, 1., web2) * smoothstep(.52, .66, b); float band = sin(h * .95 + uT * 1.7 + a * 9.); float sh = smoothstep(-10., -2., h) * smoothstep(.25, .8, band + c - .5) + smoothstep(-3., -.5, h);
        float foam = clamp(crest * .55 + sh * .85, 0., 1.); diffuseColor.rgb *= mix(w, ${th.night ? 'vec3(.30, .42, .72)' : 'vec3(.93, .98, 1.)'}, foam) * 1.02; glowC = vec3(1., .96, .86) * (pow(max(0., dot(nn, normalize(vec3(-.40, .34, .85)))), 90.) * .55 * smoothstep(.40, .68, a) + pow(max(0., web), 10.) * smoothstep(.58, .74, a) * .10); diffuseColor.a = mix(mix(.34, .84, dep), 1., foam);`);
      else s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nglowC = vec3(0.);' + (th.sea ? ' float sk = sinkK(vQ.x, vS), gh = texture2D(uH, vec2(vQ.x / 760. + .5, vQ.y / 1400.)).r * 210. - 40.; diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuse * vec3(.78, .68, .46), diffuse * uA, smoothstep(.2, .7, sk)), max(smoothstep(0., .12, sk) * step(-2., gh), smoothstep(.2, .7, sk)));' : '') + (th.hot ? `
        vec3 tx = texture2D(map, vUv).rgb; float hot = smoothstep(.28, .7, tx.r) * smoothstep(.16, .03, tx.b); vec2 p = vQ / 175.; float f = texture2D(uN, p + vec2(0., .05) * uT).r, f2 = texture2D(uN, p * 2. - vec2(0., .035) * uT).g; glowC = tx * hot * (.35 + 1.6 * smoothstep(.35, .75, f * .6 + f2 * .4)) * (.9 + .15 * sin(uT * 2.2));` : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <output_fragment>', 'outgoingLight += glowC;' + (th.bolt ? 'float bb = texture2D(uN, vQ / 700. + floor(uFl * 7.) * .137).r; outgoingLight += vec3(.62,.66,1.) * uFl * smoothstep(.5, .72, bb) * 1.3;' : '') + '\n#include <output_fragment>');
    };
    m.customProgramCacheKey = () => 'ld' + kind + (th.sea ? 'w' : '') + (th.night ? 'n' : '') + (th.hot ? 'h' : '') + (th.bolt ? 'b' : ''); return m;
  }
  function loadStage(n) {
    return stages[n] || (stages[n] = Promise.all([tex('t' + n + '.webp', true), tex('h' + n + '.png'), tex('noise.webp'), fetch(DIR + 'p' + n + '.json?v=' + V).then(r => r.json())]).then(([map, hm, noise, props]) => {
      const th = TH[n], g = new T.Group(), im = hm.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0); const px = q.getImageData(0, 0, c.width, c.height).data, iw = c.width, ih = c.height;
      const hAt = (x, y) => { const u = clamp((x / WX + 0.5) * iw - 0.5, 0, iw - 1.001), v = (1 - (((y % L) + L) % L) / L) * ih - 0.5, a = Math.floor(u), b = Math.floor(v), fu = u - a, fv = v - b, P = (i, j) => px[((((j % ih) + ih) % ih) * iw + i) * 4]; return lerp(lerp(P(a, b), P(a + 1, b), fu), lerp(P(a, b + 1), P(a + 1, b + 1), fu), fv) / 255 * (HMAX - HMIN) + HMIN; };
      map.anisotropy = 4; noise.wrapS = noise.wrapT = T.RepeatWrapping; hm.wrapT = T.RepeatWrapping;
      const nx = 110, ny = 230, geo = new T.PlaneGeometry(WX, L, nx, ny), A = geo.attributes.position, N = geo.attributes.normal; geo.translate(0, L / 2, 0); const sd = sun.position.clone().normalize();
      for (let i = 0; i < A.count; i++) { A.setZ(i, hAt(A.getX(i), A.getY(i))); N.setXYZ(i, sd.x, sd.y, sd.z); }   // 빛은 그림에 구워 두었음 → 그림자만 새로 받음
      const lm = landMat(map, 'land', th, hm, noise); [0, L].forEach(y => { const m = new T.Mesh(geo, lm); m.position.y = y; m.receiveShadow = true; m.frustumCulled = false; g.add(m); });
      if (th.sea) { const sg = new T.PlaneGeometry(WX, L * 2, 1, 1); sg.translate(0, L, 0); const N2 = sg.attributes.normal; for (let i = 0; i < 4; i++) N2.setXYZ(i, sd.x, sd.y, sd.z); const m = new T.Mesh(sg, landMat(noise, 'sea', th, hm, noise)); m.receiveShadow = true; m.renderOrder = -1; m.frustumCulled = false; g.add(m); }
      const by = {}; props.forEach(p => { if (p[0] !== 'bolt') (by[p[0]] = by[p[0]] || []).push(p); }); const inst = [], mm = new T.Matrix4(), Q = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), col = new T.Color(), pm = new T.MeshLambertMaterial({ vertexColors: true });
      if (th.night) pm.color.set(0x8f9fdc);
      Object.keys(by).forEach(k => {   // 나무가 많은 곳은 세로로 잘라 두고, 화면에 보이는 띠만 그림 (정글이 특히 무거웠음)
        const a = by[k], all = [], BAND = a.length > 60 ? 175 : 1e9; a.forEach((p, i) => [0, 1].forEach(j => all.push([p, i, p[2] + j * L])));
        const bands = {}; all.forEach(q => { const b = Math.floor((q[2] + 2 * L) / BAND); (bands[b] = bands[b] || []).push(q); });
        Object.values(bands).forEach(list => {
          const im2 = new T.InstancedMesh(propGeo(k), pm, list.length); let y0 = 1e9, y1 = -1e9;
          list.forEach(([p, i, y], n2) => { const s = p[5] * (/^(tree|tree2|palm|pine)$/.test(k) ? 1.12 : 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y); mm.compose(new T.Vector3(p[1], y, p[3] - 0.6), Q.setFromAxisAngle(Z, p[4]), new T.Vector3(s, s, k === 'bld' || k === 'tower' ? s * (0.8 + (i % 5) * 0.16) : s)); im2.setMatrixAt(n2, mm); if (k === 'cont') col.copy(lin(CC[i % 5])); else { const v = 0.84 + ((i * 7919) % 100) / 300; col.setRGB(v * (1 + ((i * 31) % 10) / 60), v, v * 0.96); } im2.setColorAt(n2, col); });
          im2.castShadow = props.length < 1500 || k === 'tree'; im2.frustumCulled = false; g.add(im2); inst.push({ m: im2, y0, y1, list });
        });
        if (k === 'light') a.forEach(p => [0, L].forEach(y => { const s = glow(0xffe9a0, th.night ? 95 : 34, g, p[1], p[2] + y, p[3] + 39 * p[5]); s.u = 'lamp'; if (th.night) { const bm = new T.Mesh(new T.ConeGeometry(17, 170, 14, 1, true), new T.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); bm.geometry.translate(0, -85, 0); bm.position.copy(s.position); bm.u = 'beam'; g.add(bm); } }));
        if (th.night && (k === 'house' || k === 'boat' || k === 'cargo')) a.forEach(p => [0, L].forEach(y => glow(0xffc46a, 30, g, p[1], p[2] + y, p[3] + 12))); });
      const spin = g.children.filter(o => o.u);
      return (stages[n].v = { n, g, th, hAt, inst, spin });
    }).catch(e => { delete stages[n]; throw e; }));
  }

  function cutProps(land, gy) {   // v464 땅의 끝 위쪽에 있는 건물·나무·배·불빛은 감춤 (선이 바뀌거나 지도가 한 바퀴 돌 때만 다시 셈)
    const key = uCut.value > 9e5 ? 1e6 : uCut.value - gy; if (Math.abs((land.cutKey == null ? 1e6 : land.cutKey) - key) < 3) return; land.cutKey = key;
    const gone = (x, y) => key < 9e5 && y + gy + wob(x) > uCut.value - 26, M = new T.Matrix4(), Z0 = new T.Matrix4().makeScale(0, 0, 0);
    land.inst.forEach(q => { q.keep = q.keep || q.m.instanceMatrix.array.slice(); q.list.forEach(([p, , y], i) => { q.m.setMatrixAt(i, gone(p[1], y) ? Z0 : M.fromArray(q.keep, i * 16)); }); q.m.instanceMatrix.needsUpdate = true; });
    land.g.children.forEach(o => { if (o.isSprite || o.u === 'beam') o.visible = !gone(o.position.x, o.position.y); });
  }

  /* ---------- 구름 · 날씨 ---------- */
  let clouds = [], wx = {}, wxOn = null;
  function buildClouds(t) {
    for (let i = 0; i < 12; i++) { const g = new T.PlaneGeometry(1, 0.75), k = i % 6, u = g.attributes.uv; for (let j = 0; j < 4; j++) u.setXY(j, ((k % 2) + u.getX(j)) / 2, 1 - ((k >> 1) + 1 - u.getY(j)) / 3); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.renderOrder = 3; m.u = { s: 0.5 + ((i * 37) % 10) / 13, x: ((i * 173) % 640) - 320, y: (i * 263) % 1300, z: -120 + ((i * 53) % 80) }; m.frustumCulled = false; scene.add(m); clouds.push(m); }
  }
  function buildWeather(k) {
    const C = { rain: [420, 34, 1500, -260, 0xaebfff, 0.42, 1], snow: [300, 0, 210, 40, 0xffffff, 0.9, 5], ember: [170, 0, 90, 30, 0xff8a3a, 1, 5, 1], petal: [120, 0, 170, 50, 0xffc0dc, 0.95, 5], star: [70, 0, 150, 0, 0x9fc0ff, 0.6, 4, 1], dust: [150, 26, 620, 200, 0xffe4b0, 0.24, 1], wind: [34, 74, 900, 0, 0xffffff, 0.2, 1] }[k], n = C[0], g = new T.BufferGeometry(), p = [], e = [];
    const line = C[1] > 0; for (let i = 0; i < n; i++) { const s = [Math.random(), Math.random(), Math.random()]; for (let j = 0; j < (line ? 2 : 1); j++) { p.push(...s); e.push(j); } } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aE', new T.Float32BufferAttribute(e, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: C[7] || line ? T.AdditiveBlending : T.NormalBlending, uniforms: { uT, uP: { value: 1 }, uC: { value: new T.Color(C[4]) } }, vertexShader: `attribute float aE; uniform float uT, uP; varying float vA; void main(){ vec3 s = position; float z = mix(-150., 130., s.z); float sp = ${C[2].toFixed(1)} * (.7 + .6 * s.z); float y = mod(s.y * 900. - uT * sp, 900.) - 440.; float x = mod(s.x * 760. + uT * ${C[3].toFixed(1)} ${line ? '' : '+ sin(uT * (.8 + s.z) + s.y * 40.) * 22.'}, 760.) - 380.; vA = ${k === 'ember' || k === 'star' ? '.45 + .55 * sin(uT * 5. + s.x * 60.)' : '1. - aE'}; vec4 q = modelViewMatrix * vec4(x + aE * ${(line ? -C[3] / C[2] * C[1] : 0).toFixed(2)}, y + aE * ${C[1].toFixed(1)} * (.6 + s.z), z, 1.); gl_Position = projectionMatrix * q; gl_PointSize = uP * ${C[6].toFixed(1)} * (.5 + s.x); }`, fragmentShader: `uniform vec3 uC; varying float vA; void main(){ ${line ? '' : 'float d = length(gl_PointCoord - .5); if (d > .5) discard;'} gl_FragColor = vec4(uC, ${C[5].toFixed(2)} * clamp(vA, 0., 1.) ${line ? '' : '* smoothstep(.5, .15, d)'}); }` });
    const o = line ? new T.LineSegments(g, m) : new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; scene.add(o); return o;
  }

  /* ---------- 처음 준비 ---------- */
  const LVK = 'gogogogo.sky3dlv';   // 이 컴퓨터에 맞는 단계를 3일 동안 기억 (매번 느린 화면으로 시작하지 않게)
  const savedLv = () => { try { const [l, at] = (localStorage.getItem(LVK) || '').split(':').map(Number); return l > 0 && Date.now() - at < 3 * 864e5 ? Math.min(3, l) : 0; } catch (e) { return 0; } };
  const saveLv = () => { try { if ((window.__GOGO_QA || {}).sky3dSoft) return; localStorage.setItem(LVK, S.lv + ':' + Date.now()); } catch (e) { /* noop */ } };
  S.load = function (first) {   // first = 처음 나올 맵 번호 (v447 맵 순서가 판마다 달라서)
    if (loadP) return loadP; S.lv = savedLv(); if (S.lv > 2) { S.state = 'slow'; return Promise.resolve(); } S.state = 'load';
    try { if (localStorage.getItem('gogogogo.sky3d') === 'off') S.off = true; } catch (e) { /* noop */ }
    const n1 = first >= 1 && first <= 10 ? first : 1;
    loadP = (async () => {
      const soft = (window.__GOGO_QA || {}).sky3dSoft, t = document.createElement('canvas'), gl = t.getContext('webgl2', { failIfMajorPerformanceCaveat: !soft }) || t.getContext('webgl', { failIfMajorPerformanceCaveat: !soft });
      if (!gl) throw new Error('3D 안 됨'); const di = gl.getExtension('WEBGL_debug_renderer_info'), nm = String(gl.getParameter(di ? di.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); if (!soft && /swiftshader|llvmpipe|softpipe|basic render/i.test(nm)) throw new Error('그래픽 장치 없음'); const lc = gl.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext();
      if (!window.THREE) await script(VEN + 'three.min.js?v=149'); if (!window.THREE.GLTFLoader) await script(VEN + 'three-gltf.min.js?v=46'); T = window.THREE;
      gltf = new T.GLTFLoader(); gltf.setMeshoptDecoder(T.MeshoptDecoder); cv = document.createElement('canvas');
      R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance' }); R.outputEncoding = T.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(1);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); S.state = 'fail'; });
      scene = new T.Scene(); scene.background = new T.Color(0x16305a); cam = new T.PerspectiveCamera(); cam.position.set(0, EY, D); cam.updateMatrixWorld(); const n = 60, f = 1500; cam.projectionMatrix.makePerspective(-W / 2 * n / D, W / 2 * n / D, (H / 2 - EY) * n / D, (-H / 2 - EY) * n / D, n, f); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.near = n; cam.far = f;
      amb = new T.AmbientLight(0xffffff, 0.55); sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-190, 150, 520); sun.castShadow = true; const c = sun.shadow.camera; c.left = -420; c.right = 420; c.top = 520; c.bottom = -520; c.near = 60; c.far = 1100; sun.shadow.bias = -0.0012; sun.shadow.normalBias = 1.2; rim = new T.DirectionalLight(0x9fc4ff, 0.7); rim.position.set(200, 400, 90); sun.target.position.set(0, 60, -100); scene.add(amb, sun, sun.target, rim);
      common();
      const es = new T.Scene(), sg = new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 v; void main(){ float h = v.z; vec3 c = mix(vec3(.16,.22,.34), vec3(.30,.50,.86), smoothstep(-.4, .5, h)); c = mix(c, vec3(1.25,1.25,1.3), smoothstep(.12, 0., abs(h - .32))); c += vec3(2.4,2.1,1.7) * pow(max(0., dot(v, normalize(vec3(-.36,.28,.88)))), 26.); gl_FragColor = vec4(c, 1.); }' })); es.add(sg); const pg = new T.PMREMGenerator(R); env = pg.fromScene(es, 0.03).texture; scene.environment = env; pg.dispose();
      const [ct] = await Promise.all([tex('cloud.webp', true), loadStage(n1), ...['p_player', 'e_small', 'e_dive', 'e_bomber', 'e_big', MD['b' + n1].f].map(getM)]); buildClouds(ct); apply(); S.state = 'ok';
    })().catch(e => { S.state = 'fail'; S.err = String(e && e.message || e); }); return loadP;
  };
  function apply() {   // 가볍게 하는 단계 0~2
    const L0 = [[2, 1536], [1.35, 1024], [1, 0]][Math.min(2, S.lv)]; S.pr = L0[0]; const on = L0[1] > 0; if (R.shadowMap.enabled !== on || sun.shadow.mapSize.x !== L0[1]) { R.shadowMap.enabled = on; sun.castShadow = on; if (on) { sun.shadow.mapSize.set(L0[1], L0[1]); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); }
    S.sz = 0;
  }
  S.slower = function () { S.lv++; saveLv(); if (S.lv > 2) { S.state = 'slow'; return; } apply(); };
  S.toggle = function () {   // V 키. 느려서 꺼진 뒤에 누르면 처음 화질로 다시 켬
    if (S.state === 'slow') { S.lv = 0; saveLv(); S.off = false; if (R) { S.state = 'ok'; apply(); } else S.load(); } else S.off = !S.off;
    try { localStorage.setItem('gogogogo.sky3d', S.off ? 'off' : 'on'); } catch (e) { /* noop */ } return !S.off; };
  S.ready = () => S.state === 'ok' && !S.off;
  S.preload = function (n) { if (S.state !== 'ok' || n < 1 || n > 10) return; loadStage(n).catch(() => {}); getM(MD['b' + n].f).catch(() => {}); };
  S.stageReady = n => !!(stages[n] && stages[n].v);
  S.project = (x, y, z) => { const X = x - W / 2, Y = H / 2 - y, k = D / (D - z); return [W / 2 + X * k, H / 2 - (EY + (Y - EY) * k)]; };   // 3D 자리 → 화면 자리
  S.G = G;
  const place = (o, x, y, z) => { const k = (D - z) / D; o.position.set((x - W / 2) * k, EY + (H / 2 - y - EY) * k, z); };   // 화면 (x,y) 에 보이도록 높이 z 에 놓기

  /* ---------- 물건 돌려쓰기 ---------- */
  function take(key, mk) { const p = pools[key] = pools[key] || { a: [], n: 0 }; if (p.n < p.a.length) { const o = p.a[p.n++]; o.visible = true; return o; } const o = mk(); if (!o) return null; p.a.push(o); p.n++; scene.add(o); return o; }
  const spinProps = (o, t, i) => { o.u.props.forEach((q, j) => { q.rotation.y = t * 23 + i + j; }); o.u.flames.forEach((q, j) => { q.scale.y = (o.u.key[0] === 'p' ? 0.7 : 0.42) * (0.75 + 0.35 * Math.sin(t * 51 + j * 2 + i)); }); };

  /* ---------- 한 장면 그리기 ---------- */
  let bossO = null, bossN = 0, flT = 0;
  S.frame = function (o) {   // o: stage t scroll sea(땅이 끝나는 scroll, 없으면 null) E P boss def IT wrecks die(0~1) aim size
    const n = clamp(o.stage, 1, 10), t = o.t, st = stages[n] && stages[n].v;
    const px = Math.min(S.pr, o.scale || 1), key = Math.round(px * 100); if (S.sz !== key) { S.sz = key; R.setPixelRatio(px); R.setSize(W, H, false); }
    if (st && land !== st) { if (land) scene.remove(land.g); land = st; scene.add(st.g); const h = st.th; sun.color.set(h.sun); amb.color.set(h.amb); rim.color.set(h.hot ? 0xff7a40 : 0x9fc4ff); scene.environmentIntensity = 1; clouds.forEach((c, i) => { c.material.color.set(h.cloud[0]).multiplyScalar(h.night || h.hot || h.bolt ? 1 : 1.35); c.material.opacity = h.cloud[1]; c.on = i < h.cloud[2]; }); if (wxOn) wxOn.visible = false; wxOn = wx[h.fx] || (wx[h.fx] = buildWeather(h.fx)); wxOn.visible = true; if (wxOn.material.uniforms.uP) wxOn.material.uniforms.uP.value = px; }
    if (!land) return false; uT.value = t % 3600; for (const k in pools) pools[k].n = 0;
    const off = (o.scroll * KG) % L, gy = -340 - off; land.g.position.set(0, gy, -G); uCut.value = o.sea == null ? 1e6 : EY + (H / 2 + 20 - EY) * KG - (o.scroll - o.sea) * KG; cutProps(land, gy); land.inst.forEach(q => { q.m.visible = q.y1 + gy > -420 && q.y0 + gy < 640; });
    land.spin.forEach((s, i) => { if (s.u === 'beam') s.rotation.z = t * 0.7 + i; });
    if (land.th.bolt) { flT -= o.dt || 0.016; if (flT < -2.2 - ((t * 7) % 3)) flT = 0.42; uFl.value = flT > 0 ? Math.max(0, Math.sin(flT * 30) * 0.4 + 0.6) * (flT / 0.42) : 0; sun.intensity = 1.6 + uFl.value * 1.5; } else { uFl.value = 0; sun.intensity = 1.6; }
    clouds.forEach((c, i) => { c.visible = !!c.on && !(S.lv >= 2 && i > 4); if (!c.visible) return; const s = c.u.s * 320, z = c.u.z; c.scale.set(s, s, 1); c.position.set(c.u.x + Math.sin(t * 0.1 + i) * 14, 640 - ((c.u.y + o.scroll * (1.5 + (z + 120) / 130)) % 1300), z); });
    const hAt = (x, y, z) => { const k = (D - z) / D; const X = (x - W / 2) * k, Y = EY + (H / 2 - y - EY) * k; return lerp(land.hAt(X, Y - gy), HMIN, sink(X, Y)); };
    // 땅 위 적
    o.E.forEach(e => {
      if (e.type !== 'ground') return; let h = hAt(e.x, e.y, -G), z, k; if (n >= 9) { k = 'float'; z = -G + 78 + Math.sin(t * 2 + e.id) * 3; } else if (land.th.sea && h < 0) { k = 'boat'; z = -G - 1 + Math.sin(t * 2 + e.id) * 1.2; } else if (n === 3 && e.x < 178) { k = 'tower'; z = -G + 38; } else { h = Math.max(h, 1); h = Math.max(hAt(e.x, e.y, -G + h), 1); k = 'tank'; z = -G + h + 1; }
      const q = take('g_' + k, () => buildGround(k)); if (!q) return; const a = (e.aim || 0), s = (D - z) / D * 1.06; q.scale.setScalar(s); place(q, e.x, e.y, z); const u = q.u; u.b.rotation.z = k === 'boat' ? Math.sin(t * 1.3 + e.id) * 0.12 : k === 'tank' ? Math.sin(e.id * 7) * 0.5 : 0; u.b.rotation.y = k === 'boat' ? Math.sin(t * 1.9 + e.id) * 0.09 : 0; u.tw.rotation.z = -a - u.b.rotation.z; q.visible = !(e.flash > 0 && Math.floor(t * 40) % 2);
    });
    // 날아다니는 적
    o.E.forEach(e => {
      if (e.type === 'ground') return; const k = e.type === 'sweep' ? (e.red ? 'red' : 'small') : e.type === 'dive' || e.type === 'bomber' || e.type === 'big' ? e.type : 'small', q = take(k, () => build(k)); if (!q) return;
      const vx = e.vx_ == null ? e.vx || 0 : e.vx_, vy = e.vy_ == null ? e.vy || 0 : e.vy_, sp = Math.hypot(vx, vy), big = k === 'big' || k === 'bomber'; let yaw = sp > 25 && !big ? clamp(Math.atan2(vy, vx) - Math.PI / 2, -1.35, 1.35) : 0; e.yw = lerp(e.yw || 0, yaw, 0.12); e.bk = lerp(e.bk || 0, clamp(vx / (big ? 60 : 130), -1, 1), 0.1);
      let roll = -e.bk * (big ? 0.35 : 0.85), pit = 0; if (e.type === 'sweep') roll += Math.sin(t * 2.6 + e.id * 0.9) * 0.35; if (e.type === 'vee' || e.type === 'line') roll += Math.sin(t * 2 + e.id) * 0.16;
      if (e.type === 'dive') { e.dv = lerp(e.dv || 0, sp > 135 && e.t !== undefined ? (e.t > 2 ? 1 : 0) : 0, 0.08); if (e.t > 1.2 && e.t < 2) { roll += ease(clamp((e.t - 1.2) / 0.8, 0, 1)) * TAU; } pit = -0.45 * e.dv; }   // 급강하 직전 한 바퀴 휙
      let z = 0; if (e.type === 'big' && e.t < 2.4) z = -120 * (1 - ease(clamp(e.t / 2.4, 0, 1))); q.u.body.rotation.set(pit + (big ? Math.sin(t * 1.4 + e.id) * 0.05 : 0), roll, 0, 'ZXY'); q.rotation.z = -e.yw; place(q, e.x, e.y, z); q.u.ms.material = e.flash > 0 ? q.u.d.hot : q.u.d.mat; spinProps(q, t, e.id);
    });
    // 떨어지는 잔해
    (o.wrecks || []).forEach((f, i) => { const k = f.wreck, q = take(k, () => build(k)); if (!q) return; const a = 1 - f.life / f.max, z = -(G - 30) * a * a; q.position.set(f.x - W / 2, H / 2 - f.y, z); q.rotation.z = -f.rot * 0.5; q.u.body.rotation.set(-0.7 * a, f.rot * 1.3, 0, 'ZXY'); q.u.ms.material = q.u.d.mat; spinProps(q, t * 0.3, i); });
    // 보스
    if (o.boss && o.def) {
      if (bossN !== n && MD['b' + n]) { const nb = buildBoss(n, o.def); if (nb) { if (bossO) scene.remove(bossO); bossO = nb; bossN = n; scene.add(bossO); } else S.preload(n); }
      if (bossO && bossN === n) {
        const b = o.boss, u = bossO.u, d = u.d, inn = clamp((b.t || 0) / 2.6, 0, 1), die = o.die || 0, vx = b.lx == null ? 0 : clamp((b.x - b.lx) / Math.max(0.008, o.dt || 0.016), -160, 160); b.lx = b.x; b.vs = lerp(b.vs || 0, vx, 0.06); bossO.visible = true;
        let z = 0, s = 1, sh = die ? 3.5 : 0; if (d.sea) z = -G + d.sea + Math.sin(t * 1.4) * 1.5; else if (d.land) { let h = 0; for (let i = -2; i < 3; i++) h = Math.max(h, hAt(b.x + i * 34, b.y, -G), hAt(b.x + i * 34, b.y + 60, -G), hAt(b.x + i * 34, b.y - 60, -G)); b.gz = lerp(b.gz == null ? h : b.gz, h, 0.05); z = -G + Math.min(60, b.gz) + 26; } else z = -150 * (1 - ease(inn)) + Math.sin(t * 1.1) * 5;
        z -= die * die * (d.sea ? 34 : d.land ? 6 : 120); s = (d.sea || d.land ? (D - z) / D : 1) * (1 - die * (d.land ? 0 : 0.12)); bossO.scale.setScalar(s);
        place(bossO, b.x + (Math.random() - 0.5) * sh, b.y + (Math.random() - 0.5) * sh, z);
        const low = b.max && b.hp < b.max * 0.5 ? 1 : 0; let rx = Math.sin(t * 0.9) * 0.05, ry = -b.vs / 160 * (d.sea ? 0.12 : d.land ? 0 : 0.5), rz = b.vs / 160 * (d.sea || d.land ? 0.16 : 0.1);
        if (d.sea) { ry += Math.sin(t * 1.2) * 0.05; rx = Math.sin(t * 0.8) * 0.02; } if (d.land) { rx = Math.sin(t * 17) * 0.006; ry += Math.sin(t * 3.1) * 0.012; } if (n === 9) { rx = Math.sin(t * 0.8) * 0.14; ry += Math.sin(t * 0.6) * 0.08; } if (n === 7) { u.ms.parent.rotation.z = Math.sin(t * (low ? 1.6 : 0.8)) * 0.22; rx = Math.sin(t * 1.3) * 0.1; ry += Math.cos(t * 1.3) * 0.1; }
        if (!d.sea && !d.land && !d.side && n < 7) ry += (1 - ease(inn)) * 1.1;   // 들어올 때 크게 기울며 나타남
        rx += die * (d.sea ? 0.2 : -0.35); ry += die * die * (d.sea ? 0.7 : d.land ? 0.1 : 0.9); u.body.rotation.set(rx, ry, rz, 'ZXY');
        if (u.r1) { u.r1.rotation.z = t * (low ? 1 : 0.45); u.r2.rotation.z = -t * (low ? 1.5 : 0.7); u.ms.parent.rotation.z = Math.sin(t * 0.4) * 0.25; } if (u.core) { const q = (n === 9 ? 230 : 95) * (0.85 + 0.2 * Math.sin(t * (low ? 13 : 5))); u.core.scale.set(q, q, 1); }
        u.ms.material = b.flash > 0 ? d.hot : d.mat; spinProps(bossO, t, 0); u.guns.forEach((g, i) => { g.u.rotation.z = -(o.aim - Math.PI / 2) - rz; g.u.position.z = 0; const k = b.kick > 0 ? 1 : 0; [1, 3].forEach(q => { g.u.children[q].position.y = -13 + k * 4; g.u.children[q + 1].position.y = -22 + k * 4; }); });
      }
    } else if (bossO) bossO.visible = false;
    // 비행기 · 로봇
    o.P.forEach(p => {
      if (!p.alive) return; const bk = p.bank || 0, tf = p.fm === 1 ? 1 - clamp(p.ft / 0.5, 0, 1) : p.fm === 3 ? clamp(p.ft / 0.5, 0, 1) : p.fm === 2 ? 1 : 0, k = ease(clamp(tf, 0, 1)), hide = p.inv > 0 && Math.floor(t * 12) % 2;
      const vy = p.ly3 == null ? 0 : p.y - p.ly3; p.ly3 = p.y; p.pit = lerp(p.pit || 0, clamp(vy * 0.06, -0.3, 0.3), 0.14);
      if (k < 1) { const q = take('p' + p.slot, () => build('p' + p.slot)); if (q) { q.rotation.z = Math.PI; q.scale.setScalar(1 - k * 0.75); place(q, p.x, p.y, 4 + k * 26); q.u.body.rotation.set(p.pit + Math.sin(t * 2.3 + p.slot) * 0.03, -bk * 1.0 + k * TAU + Math.sin(t * 1.7) * 0.03, 0, 'ZXY'); spinProps(q, t, p.slot); q.u.flames.forEach(f => { f.scale.y *= 1 + clamp(-vy, 0, 4) * 0.22; }); q.visible = !hide; } }
      if (k > 0) { const q = take('rb' + p.slot, () => buildRobot(p.slot)), u = q.u; place(q, p.x, p.y, 14); u.r.rotation.set(0.5 - p.pit * 1.6, bk * 0.5 + (1 - k) * TAU * 0.75, -bk * 0.24, 'ZXY'); u.parts.forEach((g, i) => g.scale.setScalar(Math.max(0.01, ease(clamp(k * 1.7 - (i % 4) * 0.18, 0, 1))))); const fire = p.firing ? Math.abs(Math.sin(t * 34)) : 0; u.arm.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(-0.12 - fire * 0.07, 0, s * (0.16 + 0.06 * Math.sin(t * 3 + i)) - bk * 0.15); }); u.leg.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(0.3 + Math.sin(t * 3.2 + i * 1.4) * 0.13 + p.pit, 0, s * 0.14 - bk * 0.4); a.k.rotation.x = 0.5 + Math.sin(t * 3.2 + i * 1.4 + 0.6) * 0.16; }); u.fl.forEach((f, i) => { f.scale.y = 17 + 7 * Math.sin(t * 47 + i * 2); }); u.ring.visible = k < 1; u.ring.scale.setScalar(0.4 + k * 1.7); u.ring.rotation.set(1.1, t * 6, 0); u.ring.material.opacity = 1 - k; q.visible = !hide; }
    });
    // 아이템
    o.IT.forEach(it => { if (it.k === 'gold') { const q = take('gold', buildGold); q.u.g.rotation.set(t * 2.6 + it.id, t * 3.7 + it.id * 1.7, 0); place(q, it.x, it.y, 5); return; } const q = take('it' + it.k, () => buildItem(it.k)); q.u.g.rotation.set(-0.25, Math.sin(t * 3.4 + it.id) * 0.85, 0); place(q, it.x, it.y + Math.sin(t * 6 + it.id) * 2, 6); });
    for (const k in pools) { const p = pools[k]; for (let i = p.n; i < p.a.length; i++) p.a[i].visible = false; }
    R.render(scene, cam); return cv;
  };
  window.GoSky3D = S;
})();
