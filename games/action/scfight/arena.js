/* Skillcom Fight 전장 꾸미기 (2026-12-25 선생님 "주변시설 이미지만들자. 전장을 꾸며줘")
 *  GoSFArena.decorate(o) — game.js 의 buildArena() 가 둥근 마당을 만든 뒤 부름. 마당 밖의 건물·나무·깃발·불·연기를 코드로 만듦 (받는 그림 없음 · Meshy 크레딧 0)
 *   · 꾸밈은 보기만 하는 것: 부딪힘(blocks)·마당 크기·마법 판정은 그대로
 *   · 빠르기: 움직이지 않는 것은 재질마다 한 덩어리로 합침, 깃발·불·연기·바다는 그래픽 카드가 시간(uTime) 하나로 움직임
 *   · 새 시설을 더할 때: 아래 '시설 부품'의 함수를 theme_* 안에서 K.at(x, y, z, 각도, () => ...) 로 놓으면 됨 (단위 m, 마당 반지름 16) */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  // 늘 같은 자리에 놓이도록 씨앗이 정해진 난수
  function rng(seed) { let s = seed >>> 0; return (a, b) => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; const v = ((t ^ (t >>> 14)) >>> 0) / 4294967296; return a == null ? v : a + (b - a) * v; }; }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ---------- 그림 (모두 코드로 그림) ---------- */
  function tex(THREE, w, h, fn, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }
  const g3 = v => { v = Math.max(0, Math.min(255, v | 0)); return `rgb(${v},${v},${v})`; };
  // 밝고 어두운 무늬만 그리고 색은 꼭짓점 색으로 곱함 → 같은 무늬를 여러 색으로 씀
  const PAT = {
    plain: null,
    stone: [256, 2, (x) => { const r = rng(5); x.fillStyle = g3(92); x.fillRect(0, 0, 256, 256); for (let j = 0; j < 6; j++) { const h = 256 / 6; let p = j % 2 ? -26 : 0; while (p < 256) { const w = 34 + r() * 34, v = 178 + r() * 70; x.fillStyle = g3(v); x.fillRect(p + 1.5, j * h + 1.5, w - 3, h - 3); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(p + 1.5, j * h + 1.5, w - 3, 3); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(p + 1.5, j * h + h - 6, w - 3, 4); for (let k = 0; k < 4; k++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.1)'; x.fillRect(p + 4 + r() * (w - 12), j * h + 5 + r() * (h - 14), 3 + r() * 6, 2 + r() * 4); } p += w; } } }],
    tile: [128, 1.2, (x) => { for (let i = 0; i < 4; i++) { const g = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0); [[0, 70], [0.12, 165], [0.3, 250], [0.48, 175], [0.62, 78], [0.8, 112], [1, 70]].forEach(q => g.addColorStop(q[0], g3(q[1]))); x.fillStyle = g; x.fillRect(i * 32, 0, 32, 128); } x.fillStyle = 'rgba(0,0,0,.34)'; for (let j = 0; j < 4; j++) x.fillRect(0, j * 32 + 28, 128, 4); x.fillStyle = 'rgba(255,255,255,.16)'; for (let j = 0; j < 4; j++) x.fillRect(0, j * 32, 128, 3); }],
    wood: [128, 1.6, (x) => { const r = rng(9); for (let i = 0; i < 6; i++) { const w = 128 / 6; x.fillStyle = g3(190 + r() * 60); x.fillRect(i * w, 0, w, 128); for (let k = 0; k < 7; k++) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(i * w + 2 + r() * (w - 5), 0, 1, 128); } x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(i * w, 0, 1.6, 128); } }],
    door: [128, 1.7, (x) => { x.fillStyle = g3(250); x.fillRect(0, 0, 128, 128); x.fillStyle = '#5B3A22'; for (let i = 0; i <= 8; i++) x.fillRect(i * 16 - 1.5, 0, 3, 128); [10, 22, 34, 60, 72, 84, 110, 122].forEach(y => x.fillRect(0, y, 128, 3)); x.fillRect(0, 0, 6, 128); x.fillRect(122, 0, 6, 128); x.fillRect(61, 0, 6, 128); }],
    straw: [128, 1.6, (x) => { const r = rng(3); x.fillStyle = g3(205); x.fillRect(0, 0, 128, 128); for (let i = 0; i < 420; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.2)'; x.fillRect(r() * 128, r() * 128, 1.5, 10 + r() * 24); } }],
    dirt: [256, 9, (x) => { const r = rng(7); x.fillStyle = g3(200); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { const s = 1 + r() * r() * 16; x.fillStyle = r() < 0.55 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.08)'; x.beginPath(); x.ellipse(r() * 256, r() * 256, s, s * 0.6, 0, 0, TAU); x.fill(); } for (let i = 0; i < 160; i++) { x.fillStyle = g3(130 + r() * 110); x.fillRect(r() * 256, r() * 256, 2.5, 2); } }],
    sail: [256, 0, (x) => { const r = rng(4); x.fillStyle = '#E6CFA0'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(90,60,20,.09)' : 'rgba(255,245,210,.12)'; x.fillRect(r() * 256, r() * 256, 12, 1.4); } for (let j = 0; j < 9; j++) { x.fillStyle = 'rgba(70,42,16,.75)'; x.fillRect(0, j * 30 + 6, 256, 4); x.fillStyle = 'rgba(255,240,200,.35)'; x.fillRect(0, j * 30 + 10, 256, 2); } for (let i = 1; i < 6; i++) { x.fillStyle = 'rgba(90,60,20,.25)'; x.fillRect(i * 43, 0, 2, 256); } }]
  };
  // 깃발·현판·방패판 그림 한 장 (4×3칸). 깃발 = 뒤가 비치는 끝단
  const CELL = { su: 0, blue: 1, red: 2, dragon: 3, tiger: 4, bird: 5, turtle: 6, tae: 7, shieldA: 8, shieldB: 9, sign1: 10, sign2: 11 };
  function atlas(THREE) {
    return tex(THREE, 1024, 768, (x) => {
      const flag = (i, bg, edge, ch, col) => {
        const X = (i % 4) * 256, Y = Math.floor(i / 4) * 256; x.save(); x.beginPath(); x.rect(X + 2, Y + 2, 252, 252); x.clip();
        // 불꽃 모양 끝단
        x.fillStyle = edge; x.beginPath(); x.moveTo(X, Y + 14); for (let k = 0; k < 8; k++) x.quadraticCurveTo(X + 16 + k * 28, Y - 6, X + 28 + k * 28, Y + 14); for (let k = 0; k < 8; k++) x.quadraticCurveTo(X + 262, Y + 28 + k * 28, X + 236, Y + 42 + k * 27); for (let k = 7; k >= 0; k--) x.quadraticCurveTo(X + 16 + k * 28, Y + 262, X + k * 28, Y + 240); x.closePath(); x.fill();
        x.fillStyle = bg; x.fillRect(X, Y + 26, 212, 204); x.strokeStyle = '#F5D36A'; x.lineWidth = 4; x.strokeRect(X - 6, Y + 32, 210, 192);
        x.font = '900 150px "Noto Serif KR","Noto Serif CJK KR","Batang","Gungsuh",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(ch, X + 102, Y + 134); x.restore();
      };
      flag(0, '#F2C230', '#C9302A', '帥', '#1D1B18'); flag(1, '#2456B8', '#F2C230', '令', '#FFF3CF'); flag(2, '#C4271F', '#F2C230', '令', '#FFF3CF'); flag(3, '#1E7F8C', '#C9302A', '龍', '#FFE9A0');
      flag(4, '#F3EBD6', '#2456B8', '虎', '#2A2320'); flag(5, '#B81F2E', '#F39A2B', '鳳', '#FFE9A0'); flag(6, '#22263F', '#C9302A', '武', '#FFE9A0');
      // 태극 깃발
      { const X = 768, Y = 256; x.fillStyle = '#F7F1E0'; x.fillRect(X, Y + 16, 236, 224); x.lineWidth = 8; x.strokeStyle = '#C4271F'; x.strokeRect(X + 4, Y + 20, 228, 216); taegeuk(x, X + 118, Y + 128, 72); }
      // 방패판 두 가지 (둥근 무늬 · 귀면)
      [[8, '#A92C22', '#F2C230'], [9, '#1F6B5C', '#F0C040']].forEach(([i, a, b]) => {
        const X = (i % 4) * 256, Y = 512; x.fillStyle = '#4A2E1B'; x.fillRect(X, Y, 256, 256); x.fillStyle = a; x.fillRect(X + 12, Y + 12, 232, 232); x.strokeStyle = b; x.lineWidth = 8; x.strokeRect(X + 26, Y + 26, 204, 204);
        if (i === 8) taegeuk(x, X + 128, Y + 128, 70);
        else { x.fillStyle = b; x.beginPath(); x.arc(X + 128, Y + 126, 76, 0, TAU); x.fill(); x.fillStyle = '#1D1B18'; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(X + 128 + s * 14, Y + 116); x.lineTo(X + 128 + s * 62, Y + 86); x.lineTo(X + 128 + s * 56, Y + 124); x.fill(); }); x.fillStyle = '#FFF'; [-1, 1].forEach(s => { x.beginPath(); x.arc(X + 128 + s * 40, Y + 110, 8, 0, TAU); x.fill(); }); x.fillStyle = '#7A1712'; x.fillRect(X + 82, Y + 146, 92, 34); x.fillStyle = '#FFF'; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(X + 84 + k * 15, Y + 146); x.lineTo(X + 98 + k * 15, Y + 146); x.lineTo(X + 91 + k * 15, Y + 164); x.fill(); } }
      });
      // 현판 (검은 바탕 금 글씨)
      [[10, '將臺'], [11, '東軒']].forEach(([i, ch]) => { const X = (i % 4) * 256, Y = 512; x.fillStyle = '#A92C22'; x.fillRect(X, Y + 60, 256, 136); x.fillStyle = '#F0C040'; x.fillRect(X + 9, Y + 69, 238, 118); x.fillStyle = '#17181F'; x.fillRect(X + 15, Y + 75, 226, 106); x.font = '900 92px "Noto Serif KR","Noto Serif CJK KR","Batang",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#F5D36A'; x.fillText(ch, X + 128, Y + 130); });
    });
  }
  function taegeuk(x, cx, cy, r) {
    x.save(); x.translate(cx, cy); x.rotate(-0.5); x.fillStyle = '#C8302A'; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.fillStyle = '#1F4FA8'; x.beginPath(); x.arc(0, 0, r, 0, Math.PI); x.fill();
    x.beginPath(); x.arc(r / 2, 0, r / 2, 0, TAU); x.fill(); x.fillStyle = '#C8302A'; x.beginPath(); x.arc(-r / 2, 0, r / 2, 0, TAU); x.fill(); x.restore();
  }

  /* ---------- 부품 모으기: 모양을 재질별 한 덩어리로 ---------- */
  function Kit(THREE, scene) {
    const bins = {}, stack = [new THREE.Matrix4()], tmpM = new THREE.Matrix4(), col = new THREE.Color(), cache = {};
    const flags = { p: [], n: [], uv: [], w: [], i: [] }, quads = { fire: [], smoke: [] };
    const V = new THREE.Vector3(), N = new THREE.Vector3(), nm = new THREE.Matrix3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1);
    const top = () => stack[stack.length - 1];
    const mat4 = (x, y, z, ry, rx, rz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0, 'YXZ')).clone(), S1);
    const bin = k => bins[k] || (bins[k] = { p: [], n: [], c: [], u: [] });
    // 모양 하나 더하기. uv 는 실제 크기(m)로 다시 매겨 무늬 크기가 늘 같음
    function put(g, pat, c, x, y, z, ry, rx, rz, o) {
      const b = bin(pat), M = tmpM.copy(top()).multiply(mat4(x, y, z, ry, rx, rz)); nm.getNormalMatrix(M); col.set(c);
      const P = g.attributes.position, G = g.attributes.normal, ix = g.index, n = ix ? ix.count : P.count, sc = PAT[pat] ? PAT[pat][1] : 1, keep = o && o.uv, r = col.r, gg = col.g, bb = col.b;
      for (let i = 0; i < n; i++) {
        const k = ix ? ix.getX(i) : i; V.fromBufferAttribute(P, k); N.fromBufferAttribute(G, k); const ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z);
        if (keep) b.u.push(g.attributes.uv.getX(k), g.attributes.uv.getY(k)); else if (g.userData.round && ay < 0.9) b.u.push(g.attributes.uv.getX(k) * g.userData.round / sc, V.y / sc); else if (ay > ax && ay > az) b.u.push(V.x / sc, V.z / sc); else if (ax > az) b.u.push(V.z / sc, V.y / sc); else b.u.push(V.x / sc, V.y / sc);
        V.applyMatrix4(M); N.applyMatrix3(nm).normalize(); const sh = (o && o.flat) ? 1 : 0.86 + 0.14 * N.y; b.p.push(V.x, V.y, V.z); b.n.push(N.x, N.y, N.z); b.c.push(r * sh, gg * sh, bb * sh);
      }
    }
    const geo = (k, f) => cache[k] || (cache[k] = f());
    const K = {
      THREE, scene, flags, quads, put,
      at(x, y, z, deg, fn) { stack.push(top().clone().multiply(mat4(x, y, z, (deg || 0) * Math.PI / 180))); fn(); stack.pop(); },
      world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(top()); },
      box(w, h, d, pat, c, x, y, z, ry, rx, rz) { put(geo('b' + [w, h, d], () => new THREE.BoxGeometry(w, h, d)), pat, c, x, y, z, ry, rx, rz); },
      cyl(rt, rb, h, pat, c, x, y, z, seg, rx, rz) { put(geo('c' + [rt, rb, h, seg], () => { const g = new THREE.CylinderGeometry(rt, rb, h, seg || 10); g.userData.round = TAU * Math.max(rt, rb); return g; }), pat, c, x, y, z, 0, rx, rz); },
      // 울퉁불퉁한 덩어리 (나뭇잎·바위·초가지붕)
      blob(sx, sy, sz, pat, c, x, y, z, seed, det, rough) { const q = rng(seed * 97 + 11), g = new THREE.IcosahedronGeometry(1, det == null ? 1 : det), P = g.attributes.position, mv = {}; for (let i = 0; i < P.count; i++) { const k = P.getX(i).toFixed(2) + P.getY(i).toFixed(2) + P.getZ(i).toFixed(2), m = mv[k] || (mv[k] = 1 + (q() - 0.5) * (rough == null ? 0.35 : rough)); P.setXYZ(i, P.getX(i) * sx * m, P.getY(i) * sy * m, P.getZ(i) * sz * m); } g.computeVertexNormals(); put(g, pat, c, x, y, z); g.dispose(); },
      // 격자 곡면: f(i, j) → [x, y, z, u, v]
      grid(nu, nv, pat, c, f, flip) { const g = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(q[0], q[1], q[2]); u.push(q[3] || 0, q[4] || 0); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b2 = a + 1, d = a + nu + 1, e = d + 1; if (flip) ix.push(a, b2, d, b2, e, d); else ix.push(a, d, b2, b2, d, e); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); put(g, pat, c, 0, 0, 0, 0, 0, 0, { uv: 1 }); g.dispose(); },
      // 그림판 한 칸 (현판·방패판)
      sign(cell, w, h, x, y, z, ry) { const g = new THREE.PlaneGeometry(w, h), U = g.attributes.uv, X = cell % 4, Y = Math.floor(cell / 4), cut = cell >= 10 ? 0.26 : 0.01; for (let i = 0; i < 4; i++) U.setXY(i, (X + 0.01 + U.getX(i) * 0.98) / 4, 1 - (Y + cut + (1 - U.getY(i)) * (1 - 2 * cut)) / 3); put(g, 'sign', 0xFFFFFF, x, y, z, ry, 0, 0, { uv: 1, flat: 1 }); g.dispose(); },
      // 펄럭이는 깃발: 깃대 끝 (x, y, z) 에서 +x 쪽으로
      cloth(cell, w, h, x, y, z, ry) { const nx = 7, ny = 3, base = flags.p.length / 3, X = cell % 4, Y = Math.floor(cell / 4), ph = (x * 1.7 + z * 2.3 + y) % 6.28, M = tmpM.copy(top()).multiply(mat4(x, y, z, ry)).clone(); nm.getNormalMatrix(M); N.set(0, 0, 1).applyMatrix3(nm).normalize(); const nn = N.clone(); V.set(w / 2, 0, 0).applyMatrix4(M); const back = V.x * nn.x + V.z * nn.z > 0;   // 마당 쪽에서 글자가 바로 읽히도록 뒤집음
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { V.set(i / nx * w, -j / ny * h, 0).applyMatrix4(M); flags.p.push(V.x, V.y, V.z); flags.n.push(nn.x, nn.y, nn.z); flags.uv.push((X + 0.01 + (back ? 1 - i / nx : i / nx) * 0.98) / 4, 1 - (Y + 0.01 + j / ny * 0.98) / 3); flags.w.push(i / nx * Math.min(w, 2.4) * 0.16, ph); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, d = a + nx + 1; flags.i.push(a, d, a + 1, a + 1, d, d + 1); } },
      // 불·빛·연기 (늘 화면을 보는 판). kind 0 불꽃 · 1 둥근 빛 · 2 바닥 빛 · 3 불티
      fire(x, y, z, s, kind) { const p = K.world(x, y, z); quads.fire.push([p.x, p.y, p.z, s, s * (kind ? 1 : 1.5), kind || 0]); },
      flame(x, y, z, s) { K.fire(x, y, z, s, 0); K.fire(x, y + s * 0.5, z, s * 3.2, 1); for (let i = 0; i < 3; i++) K.fire(x, y + s * 0.4, z, 0.05 + s * 0.03, 3); },
      smoke(x, y, z, w, h) { const p = K.world(x, y, z); quads.smoke.push([p.x, p.y, p.z, w, h, 0]); }
    };
    K.flush = (uT) => {
      const texs = {};
      Object.keys(bins).forEach(k => {
        const b = bins[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
        const map = k === 'sign' ? (texs.sign = atlas(THREE)) : PAT[k] ? tex(THREE, PAT[k][0], PAT[k][0], PAT[k][2], k !== 'sail') : null;
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map, side: k === 'sail' ? THREE.DoubleSide : THREE.FrontSide })); m.name = 'decor_' + k; m.matrixAutoUpdate = false; m.receiveShadow = k !== 'sign'; scene.add(m);
      });
      if (flags.i.length) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(flags.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(flags.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(flags.uv, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(flags.w, 2)); g.setIndex(flags.i);
        const mt = new THREE.MeshLambertMaterial({ map: texs.sign || atlas(THREE), side: THREE.DoubleSide, alphaTest: 0.5, emissive: 0x332211 });
        mt.onBeforeCompile = s => { s.uniforms.uTime = uT; s.vertexShader = 'uniform float uTime; attribute vec2 aW;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; float fw = sin(uTime * 3.4 + aW.y - aW.x * 11.0) + 0.45 * sin(uTime * 5.9 + aW.y * 2.0 - aW.x * 17.0 + position.y * 1.4); transformed += normal * fw * aW.x; transformed.y -= aW.x * (0.35 + 0.2 * sin(uTime * 1.3 + aW.y));'); };
        const m = new THREE.Mesh(g, mt); m.name = 'decor_flags'; m.frustumCulled = false; scene.add(m);
      }
      ['smoke', 'fire'].forEach(k => {
        const L = quads[k]; if (!L.length) return; const p = [], a = [], b = [], ix = [];
        L.forEach((q, i) => { const sd = (i * 0.6180339) % 1; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(c => { p.push(q[0], q[1], q[2]); a.push(c[0], c[1], q[3], q[4]); b.push(q[5], sd); }); const o = i * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); });
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(b, 2)); g.setIndex(ix);
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: uT }, vertexShader: VS, fragmentShader: k === 'fire' ? FS_FIRE : FS_SMOKE, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: k === 'fire' ? THREE.AdditiveBlending : THREE.NormalBlending }));
        m.name = 'decor_' + k; m.frustumCulled = false; m.renderOrder = k === 'fire' ? 2 : 1; scene.add(m);
      });
      Object.values(cache).forEach(g => g.dispose());
    };
    return K;
  }
  const NOISE = 'float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }\n';
  const VS = 'uniform float uTime; attribute vec4 aQ; attribute vec2 aK; varying vec2 vU; varying vec2 vK;\nvoid main(){ vU = vec2(aQ.x, aQ.y); vK = aK; vec3 p = position; vec3 rt = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-5, 0., 0.)); float k = aK.x;\n'
    + ' if (k < 0.5) { p += rt * aQ.x * aQ.z * 0.5 + vec3(0., aQ.y * aQ.w, 0.); }\n else if (k < 1.5) { vec4 v = viewMatrix * vec4(p, 1.0); float f = 0.94 + 0.06 * sin(uTime * 9.0 + aK.y * 40.0); v.xy += vec2(aQ.x, aQ.y * 2.0 - 1.0) * aQ.z * 0.5 * f; gl_Position = projectionMatrix * v; return; }\n else if (k < 2.5) { p += vec3(aQ.x * aQ.z * 0.5, 0.0, (aQ.y * 2.0 - 1.0) * aQ.z * 0.5); }\n'
    + ' else { float t = fract(uTime * (0.22 + aK.y * 0.2) + aK.y * 7.0); p += vec3(sin(t * 5.0 + aK.y * 30.0) * (0.15 + t * 0.7), t * 3.2, cos(t * 4.0 + aK.y * 50.0) * (0.15 + t * 0.6)); vK.y = t; vec4 v = viewMatrix * vec4(p, 1.0); v.xy += vec2(aQ.x, aQ.y * 2.0 - 1.0) * aQ.z; gl_Position = projectionMatrix * v; return; }\n gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }';
  const FS_FIRE = 'uniform float uTime; varying vec2 vU; varying vec2 vK;\n' + NOISE + 'void main(){ if (vK.x < 0.5) { float y = vU.y; float n = ns(vec2(vU.x * 2.2 + vK.y * 30.0, y * 2.6 - uTime * 2.6)) * 0.65 + ns(vec2(vU.x * 5.0, y * 6.0 - uTime * 4.4 + vK.y * 9.0)) * 0.35; float w = (1.0 - y) * smoothstep(0.0, 0.16, y + 0.05); float d = abs(vU.x + (n - 0.5) * y * 1.1); float a = smoothstep(0.0, 0.32, w * 0.85 + (n - 0.5) * 0.55 - d * 0.9); if (a < 0.02) discard; vec3 c = mix(vec3(0.95, 0.22, 0.03), vec3(1.0, 0.68, 0.16), smoothstep(0.15, 0.6, a)); c = mix(c, vec3(1.0, 0.95, 0.66), smoothstep(0.75, 1.0, a) * (1.0 - y)); gl_FragColor = vec4(c, a); }\n'
    + ' else if (vK.x < 2.5) { vec2 q = vec2(vU.x, vU.y * 2.0 - 1.0); float r = max(0.0, 1.0 - length(q)); gl_FragColor = vec4(1.0, 0.5, 0.16, r * r * (vK.x < 1.5 ? 0.42 : 0.38)); }\n else { vec2 q = vec2(vU.x, vU.y * 2.0 - 1.0); float r = max(0.0, 1.0 - length(q)); gl_FragColor = vec4(1.0, 0.62, 0.2, smoothstep(0.0, 0.5, r) * (1.0 - vK.y)); } }';
  const FS_SMOKE = 'uniform float uTime; varying vec2 vU; varying vec2 vK;\n' + NOISE + 'void main(){ float y = vU.y; float t = uTime * 0.12 + vK.y * 20.0; float x = vU.x - 0.5 * y * y - (ns(vec2(vK.y * 9.0, y * 3.0 - t)) - 0.5) * 0.7 * y; float n = ns(vec2(x * 3.0 + vK.y * 17.0, y * 7.0 - t * 5.0)) * 0.55 + ns(vec2(x * 7.0, y * 15.0 - t * 9.0)) * 0.45; float w = 0.10 + y * 0.42; float a = smoothstep(w * 1.15, w * 0.45, abs(x) + (n - 0.5) * w * 0.9) * (1.0 - smoothstep(0.5, 1.0, y + (n - 0.5) * 0.3)) * smoothstep(0.0, 0.04, y) * smoothstep(1.0, 0.85, abs(vU.x)); vec3 c = mix(vec3(0.50, 0.17, 0.05), vec3(0.085, 0.055, 0.06), smoothstep(0.0, 0.22, y)); gl_FragColor = vec4(c + (n - 0.4) * 0.12, a * 0.86); }';

  /* ---------- 시설 부품 ---------- */
  const C = { stone: 0xA79F92, stoneD: 0x7F786D, stoneL: 0xC9C1B0, red: 0xA8321F, green: 0x2F7D68, wood: 0x7A5232, woodD: 0x4E3420, woodL: 0xA97B4C, tile: 0x59616E, plaster: 0xE6D6B4, paper: 0xF5E3B8, iron: 0x33363F, straw: 0xCFA652, gold: 0xE3B23C, blue: 0x2B5BB0 };
  function parts(K) {
    const { box, cyl, blob, grid, at, cloth, flame, fire, smoke, sign } = K, F = {};
    // 기와지붕 (팔작): 처마 끝이 들린 곡선, 용마루 · 내림마루 · 단청 처마 밑
    F.roof = (w, d, h, y, o) => {
      o = o || {}; const c = o.c || C.tile, v0 = 0.42, rw = w / 2 - d / 2 * (1 - v0) * 1.05, lift = o.lift == null ? 0.09 * d : o.lift, ex = v => v < v0 ? rw : rw + (w / 2 - rw) * (v - v0) / (1 - v0);
      const Y = (v, u) => y + h * Math.pow(1 - v, 1.4) + lift * Math.pow(Math.abs(u), 4) * v * v, sl = Math.hypot(d / 2, h), hi = o.hi === false ? 6 : 10;
      [1, -1].forEach(s => {
        grid(hi, 5, 'tile', c, (i, j) => { const u = (i * 2 - 1) * s; return [u * ex(j), Y(j, u), s * j * d / 2, u * ex(j) / 1.2, -j * sl / 1.2]; });
        grid(6, 3, 'tile', c, (i, j) => { const v = v0 + j * (1 - v0), u = (1 - i * 2) * s; return [s * ex(v), Y(v, u), u * v * d / 2, u * v * d / 2 / 1.2, -v * sl / 1.2]; });
        // 처마 밑 (단청 초록)
        grid(hi, 1, 'plain', C.green, (i, j) => { const v = 0.6 + j * 0.4, u = (i * 2 - 1) * s; return [u * ex(v), Y(v, u) - 0.2 + j * 0.06, s * v * d / 2]; }, true);
        grid(6, 1, 'plain', C.green, (i, j) => { const v = 0.6 + j * 0.4, u = (1 - i * 2) * s; return [s * ex(v), Y(v, u) - 0.2 + j * 0.06, u * v * d / 2]; }, true);
        // 처마 끝 띠
        grid(hi, 1, 'plain', 0xD9A441, (i, j) => { const u = (i * 2 - 1) * s; return [u * w / 2, Y(1, u) - j * 0.14, s * d / 2]; }); grid(6, 1, 'plain', 0xD9A441, (i, j) => { const u = (1 - i * 2) * s; return [s * w / 2, Y(1, u) - j * 0.14, u * d / 2]; });
        // 박공 (옆 삼각)
        const yb = Y(v0, 0); grid(1, 1, 'plain', C.red, (i, j) => { const z = (1 - i * 2) * s * v0 * d / 2 * (j ? 1 : 0.02); return [s * (rw - 0.05), j ? yb : y + h, z]; });
        // 내림마루
        [1, -1].forEach(q => { for (let k = 0; k < 4; k++) { const a = v0 + (1 - v0) * k / 4, b = v0 + (1 - v0) * (k + 1) / 4, A = [s * ex(a), Y(a, 1), q * a * d / 2], B = [s * ex(b), Y(b, 1), q * b * d / 2], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), yaw = Math.atan2(-(B[2] - A[2]), B[0] - A[0]), pt = Math.asin((B[1] - A[1]) / L); box(L + 0.05, 0.22, 0.24, 'plain', 0x434A56, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 0.08, (A[2] + B[2]) / 2, yaw, 0, pt); } });
        box(0.3, 0.62, 0.34, 'plain', 0x434A56, s * rw, y + h + 0.3, 0);
      });
      box(rw * 2, 0.34, 0.3, 'plain', 0xDCD3C0, 0, y + h + 0.1, 0); box(rw * 2 + 0.1, 0.13, 0.4, 'plain', 0x434A56, 0, y + h + 0.32, 0);
    };
    // 기와집·동헌·누각: 돌단 + 기둥 + 벽(열린 칸은 o.open) + 단청 띠 + 지붕
    F.hall = (w, d, o) => {
      o = o || {}; const bh = o.base == null ? 0.7 : o.base, ch = o.h || 3, n = o.bays || Math.max(2, Math.round(w / 2.8)), m = Math.max(1, Math.round(d / 3)), y0 = bh, cx = i => -w / 2 + w * i / n, cz = j => -d / 2 + d * j / m;
      box(w + 1.8, bh, d + 1.8, 'stone', C.stoneL, 0, bh / 2, 0); if (o.steps !== false) for (let k = 0; k < 3; k++) box(3.2, bh * (3 - k) / 4, 0.4, 'stone', C.stoneL, 0, bh * (3 - k) / 8, d / 2 + 1.1 + k * 0.4);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (i === 0 || i === n || j === 0 || j === m) { cyl(0.17, 0.2, ch, 'plain', C.red, cx(i), y0 + ch / 2, cz(j), 8); box(0.55, 0.16, 0.55, 'plain', C.stoneD, cx(i), y0 + 0.08, cz(j)); }
      [1, -1].forEach(s => { box(w + 0.4, 0.34, 0.3, 'plain', C.green, 0, y0 + ch - 0.1, s * d / 2); box(0.3, 0.34, d + 0.4, 'plain', C.green, s * w / 2, y0 + ch - 0.1, 0); box(w + 0.5, 0.12, 0.36, 'plain', C.red, 0, y0 + ch + 0.12, s * d / 2); for (let i = 0; i < n * 2; i++) box(0.3, 0.2, 0.34, 'plain', i % 2 ? C.gold : C.blue, -w / 2 + (i + 0.5) * w / n / 2, y0 + ch - 0.1, s * d / 2); });
      if (!o.open) { box(w - 0.2, ch - 0.3, d - 0.2, 'plain', C.plaster, 0, y0 + (ch - 0.3) / 2, 0); [1, -1].forEach(s => { for (let i = 0; i < n; i++) { const x = (cx(i) + cx(i + 1)) / 2, W = w / n - 0.5; K.put(new K.THREE.PlaneGeometry(W, ch * 0.72), 'door', o.lit ? 0xFFD98A : 0xD9BE8C, x, y0 + ch * 0.4, s * (d / 2 - 0.06), s > 0 ? 0 : Math.PI); box(W + 0.16, 0.1, 0.08, 'plain', C.woodD, x, y0 + ch * 0.78, s * (d / 2 - 0.04)); } }); }
      else { box(w, 0.16, d, 'wood', C.woodL, 0, y0 + 0.08, 0); if (o.rail) [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, 90], [-w / 2, 0, d, 90]].forEach(q => at(q[0], y0, q[1], q[3], () => { box(q[2], 0.09, 0.1, 'plain', C.red, 0, 0.9, 0); box(q[2], 0.07, 0.08, 'plain', C.green, 0, 0.55, 0); for (let i = 1; i < q[2] * 1.4; i++) box(0.07, 0.9, 0.07, 'plain', C.red, -q[2] / 2 + i / 1.4, 0.45, 0); })); }
      F.roof(w + (o.eave || 3), d + (o.eave || 3), o.rh || (d * 0.34 + 0.7), y0 + ch + 0.25, o);
      if (o.sign) sign(o.sign, 2.8, 1.35, 0, y0 + ch + 0.05, d / 2 + 0.36);
    };
    // 초가집
    F.choga = (w, d, seed, far) => { box(w, 2.5, d, 'plain', 0xC9A877, 0, 1.25, 0); box(w + 0.8, 0.25, d + 0.8, 'plain', C.stoneD, 0, 0.12, 0); if (!far) { [-1, 1].forEach(s => box(0.14, 2, 0.14, 'plain', C.woodD, s * w * 0.18, 1, d / 2 + 0.03)); } K.put(new K.THREE.PlaneGeometry(w * 0.3, 1.4), 'door', 0xFFD98A, 0, 0.95, d / 2 + 0.05); grid(8, 3, 'straw', C.straw, (i, j) => { const a = -i * TAU, k = Math.sin(j * Math.PI / 2); return [Math.cos(a) * w * 0.7 * Math.pow(Math.abs(Math.cos(a)), -0.35) * k, 2.35 + 1.75 * Math.cos(j * Math.PI / 2) - j * 0.15, Math.sin(a) * d * 0.78 * Math.pow(Math.abs(Math.sin(a)) + 0.02, -0.35) * k, i * 14, j * 2]; }); box(w * 0.7, 0.28, 0.34, 'straw', 0xA9813C, 0, 4.0, 0); };
    // 담장 (돌 + 기와 덮개) x축으로 길이 L
    F.damjang = (L, h) => { box(L, h, 0.7, 'stone', 0xC2B49A, 0, h / 2, 0); [1, -1].forEach(s => grid(1, 1, 'tile', C.tile, (i, j) => [(i - 0.5) * L * s, h + 0.42 - j * 0.42, s * j * 0.75, i * L / 1.2, j * 0.7])); box(L, 0.16, 0.24, 'plain', 0x434A56, 0, h + 0.46, 0); };
    // 소나무
    F.pine = (s, seed, far) => { const q = rng(seed * 31 + 7), bend = q(-0.5, 0.5); let x = 0, z = 0, y = 0; for (let k = 0; k < (far ? 1 : 4); k++) { const L = (far ? 4.6 : 1.3) * s, r0 = (0.28 - k * 0.045) * s; cyl(r0 * 0.8, r0, L * 1.08, 'plain', 0x8A4B2C, x + bend * 0.25 * s, y + L / 2, z, 6, 0, -bend * 0.4); x += bend * 0.52 * s; y += L; } const n = far ? 3 : 7; for (let i = 0; i < n; i++) { const a = q(0, TAU), r = i ? q(0.8, 1.7) * s : 0, yy = y + (i ? q(-1.7, 0.3) : 0.35) * s, k = i ? q(0.75, 1.1) : 1.15; blob(1.35 * s * k, 0.52 * s * k, 1.35 * s * k, 'plain', [0x3F6B3A, 0x4E7D40, 0x355C38][i % 3], x + Math.cos(a) * r, yy, z + Math.sin(a) * r, seed + i, far ? 0 : 1, 0.4); if (!far && i) box(r * 1.05, 0.12 * s, 0.12 * s, 'plain', 0x7A4228, x + Math.cos(a) * r / 2, yy - 0.12 * s, z + Math.sin(a) * r / 2, -a); } };
    F.rock = (s, seed, c) => blob(s, s * 0.65, s * 0.85, 'plain', c || C.stoneD, 0, s * 0.3, 0, seed, 1, 0.5);
    // 화로 (세 발 무쇠 화로에 장작불)
    F.brazier = (s) => { for (let k = 0; k < 3; k++) { const a = k * TAU / 3; cyl(0.045 * s, 0.045 * s, 1.25 * s, 'plain', C.iron, Math.cos(a) * 0.3 * s, 0.6 * s, Math.sin(a) * 0.3 * s, 5, Math.sin(a) * 0.2, -Math.cos(a) * 0.2); } cyl(0.5 * s, 0.3 * s, 0.34 * s, 'plain', C.iron, 0, 1.15 * s, 0, 10); cyl(0.44 * s, 0.44 * s, 0.04, 'plain', 0xFF7A2A, 0, 1.33 * s, 0, 10); flame(0, 1.28 * s, 0, 0.95 * s); fire(0, 0.04, 0, 5.5 * s, 2); };
    // 깃대 + 깃발
    F.banner = (cell, h, w, fh, deg) => { cyl(0.05, 0.075, h, 'plain', C.woodD, 0, h / 2, 0, 6); cyl(0, 0.13, 0.42, 'plain', C.gold, 0, h + 0.2, 0, 6); blob(0.17, 0.2, 0.17, 'plain', 0xC4271F, 0, h - 0.08, 0, 3, 0, 0); cloth(cell, w, fh, 0.05, h - 0.3, 0, (deg || 0) * Math.PI / 180); };
    // 큰 북 (대고)
    F.drum = (s) => { [-1, 1].forEach(q => { box(0.16 * s, 2.6 * s, 0.16 * s, 'plain', C.red, q * 1.15 * s, 1.3 * s, 0); box(0.2 * s, 0.16 * s, 1.5 * s, 'plain', C.red, q * 1.15 * s, 0.1 * s, 0); }); box(2.7 * s, 0.18 * s, 0.22 * s, 'plain', C.green, 0, 2.6 * s, 0); cyl(0.86 * s, 0.86 * s, 1.1 * s, 'wood', 0xB5432A, 0, 1.35 * s, 0, 20, Math.PI / 2); [-1, 1].forEach(q => { cyl(0.8 * s, 0.8 * s, 0.03, 'plain', 0xF1DFB8, 0, 1.35 * s, q * 0.56 * s, 20, Math.PI / 2); cyl(0.9 * s, 0.9 * s, 0.1 * s, 'plain', C.gold, 0, 1.35 * s, q * 0.5 * s, 20, Math.PI / 2); cyl(0.26 * s, 0.26 * s, 0.05, 'plain', 0xC4271F, 0, 1.35 * s, q * 0.565 * s, 14, Math.PI / 2); }); };
    F.balls = () => { [[0, 0], [0.34, 0], [0.17, 0.3], [-0.17, 0.3], [-0.34, 0], [0, -0.3]].forEach((q, i) => blob(0.17, 0.17, 0.17, 'plain', 0x3F434E, q[0], 0.17, q[1], i, 1, 0)); [[0.1, 0.1], [-0.17, 0.08]].forEach((q, i) => blob(0.17, 0.17, 0.17, 'plain', 0x4A4F5C, q[0], 0.45, q[1], i, 1, 0)); };
    F.barrel = () => { cyl(0.3, 0.3, 0.45, 'wood', C.wood, 0, 0.62, 0, 10); cyl(0.36, 0.3, 0.42, 'wood', C.wood, 0, 0.21, 0, 10); cyl(0.34, 0.34, 0.06, 'plain', C.iron, 0, 0.2, 0, 10); cyl(0.33, 0.33, 0.06, 'plain', C.iron, 0, 0.68, 0, 10); };
    F.crate = (s) => { box(s, s, s, 'wood', C.woodL, 0, s / 2, 0); [-1, 1].forEach(q => { box(s * 1.05, 0.08, s * 1.05, 'plain', C.woodD, 0, s / 2 + q * s * 0.45, 0); }); };
    F.jar = (s, i) => { blob(0.42 * s, 0.5 * s, 0.42 * s, 'plain', i % 3 ? 0x7A3F28 : 0x5A3426, 0, 0.45 * s, 0, 2, 2, 0); cyl(0.3 * s, 0.33 * s, 0.1 * s, 'plain', 0x9A5736, 0, 0.93 * s, 0, 12); blob(0.3 * s, 0.1 * s, 0.3 * s, 'plain', 0x6A3824, 0, 1 * s, 0, 2, 1, 0); };
    // 석등
    F.lantern = () => { box(1, 0.3, 1, 'plain', C.stoneL, 0, 0.15, 0); cyl(0.2, 0.26, 1.3, 'plain', C.stoneL, 0, 0.9, 0, 8); cyl(0.5, 0.36, 0.22, 'plain', C.stoneL, 0, 1.62, 0, 8); box(0.44, 0.5, 0.44, 'plain', 0xFFC766, 0, 1.96, 0); [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(q => box(0.12, 0.52, 0.12, 'plain', C.stoneL, q[0] * 0.24, 1.96, q[1] * 0.24)); cyl(0.12, 0.72, 0.34, 'plain', C.stoneL, 0, 2.38, 0, 8); blob(0.14, 0.2, 0.14, 'plain', C.stoneL, 0, 2.66, 0, 1, 1, 0); fire(0, 1.96, 0, 2.6, 1); };
    // 군막 (천막)
    F.tent = (w, d, c) => { const h = 3.1, e = 1.25; [1, -1].forEach(s => { grid(4, 3, 'plain', c, (i, j) => [(i - 0.5) * w * s, h - (h - e) * j - 0.28 * Math.sin(j * Math.PI), s * j * d / 2]); box(w, e, 0.05, 'plain', 0xE9DBB8, 0, e / 2, s * d / 2 - 0.02 * s); box(w + 0.06, 0.16, 0.1, 'plain', C.gold, 0, e, s * d / 2); K.put(tri(d, h, e), 'plain', 0xE9DBB8, s * w / 2, 0, 0, s * Math.PI / 2); }); box(0.95, 1.9, 0.06, 'plain', 0x4A2E22, 0, 0.95, d / 2 + 0.03); blob(0.22, 0.3, 0.22, 'plain', C.gold, w / 2, h + 0.1, 0, 1, 1, 0); blob(0.22, 0.3, 0.22, 'plain', C.gold, -w / 2, h + 0.1, 0, 1, 1, 0); };
    const tri = (d, h, e) => { const g = new K.THREE.BufferGeometry(); g.setAttribute('position', new K.THREE.Float32BufferAttribute([-d / 2, 0, 0, d / 2, 0, 0, d / 2, e, 0, -d / 2, 0, 0, d / 2, e, 0, -d / 2, e, 0, -d / 2, e, 0, d / 2, e, 0, 0, h, 0], 3)); g.computeVertexNormals(); return g; };
    // 망루 (나무 다리 위 지붕)
    F.watch = (h) => { [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(q => cyl(0.14, 0.2, h + 2, 'plain', C.wood, q[0] * 1.5, (h + 2) / 2, q[1] * 1.5, 6)); for (let y = 1.6; y < h; y += 2.4) [0, 90, 180, 270].forEach(a => at(0, y, 0, a, () => { box(3.2, 0.12, 0.12, 'plain', C.woodD, 0, 0, 1.5); box(3.9, 0.1, 0.08, 'plain', C.woodD, 0, 1.1, 1.52, 0, 0, 0.62); })); box(4, 0.2, 4, 'wood', C.woodL, 0, h, 0); [0, 90, 180, 270].forEach(a => at(0, h, 0, a, () => box(4, 0.85, 0.1, 'wood', C.wood, 0, 0.5, 1.95))); F.roof(5.2, 5.2, 1.7, h + 2.1, { hi: false }); fire(0, h + 1.7, 0, 3, 1); };
    // 뾰족 말뚝 방책 (거마)
    F.spikes = (n) => { box(n * 0.8, 0.14, 0.14, 'plain', C.woodD, 0, 0.62, 0); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.8; [1, -1].forEach(s => { cyl(0.02, 0.07, 1.9, 'plain', C.woodL, x + s * 0.12, 0.66, 0, 5, s * 0.8); }); } };
    // 봉수대 굴뚝
    F.beacon = (on) => { cyl(1.1, 1.6, 3, 'stone', C.stone, 0, 1.5, 0, 12); cyl(1.2, 1.2, 0.3, 'plain', C.stoneD, 0, 3, 0, 12); if (on) { flame(0, 2.95, 0, 2.2); smoke(0, 4, 0, 9, 34); } };
    return F;
  }

  /* ---------- 땅·산 ---------- */
  function terrain(K, H, r0, r1, colF, rings, seg) {
    const T = K.THREE, p = [], c = [], u = [], ix = [], q = new T.Color(); rings = rings || 16; seg = seg || 72;
    for (let j = 0; j <= rings; j++) { const r = r0 + (r1 - r0) * Math.pow(j / rings, 1.35); for (let i = 0; i <= seg; i++) { const a = (i % seg) / seg * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, y = H(x, z); p.push(x, y, z); u.push(x / 9, z / 9); q.set(colF(x, y, z, r)); c.push(q.r, q.g, q.b); } }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, d = a + seg + 1; ix.push(a, b, d, b, d + 1, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, map: tex(T, 256, 256, PAT.dirt[2], true) })); m.name = 'decor_land'; K.scene.add(m); return m;
  }
  const wave = (a, s) => Math.sin(a * 3 + s) * 0.5 + Math.sin(a * 7 + s * 2.3) * 0.3 + Math.sin(a * 13 + s * 4.1) * 0.2;

  /* ---------- 🧱 성벽 위 ---------- */
  function theme_wall(K, F, o) {
    const { at, box, cyl, fire, smoke } = K, R = o.R, r = rng(20);
    const H = (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(z, x); return -7 + smooth(30, 95, d) * (11 + wave(a, 1.2) * 5) + smooth(100, 150, d) * (12 + wave(a, 4) * 11) + smooth(26, 40, d) * Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.7; };
    terrain(K, H, 19, 175, (x, y, z, d) => d > 100 ? 0x4A3B2C : (Math.sin(x * 0.13 + 2) * Math.cos(z * 0.11) > 0.25 ? 0x7C7A3E : 0x8A6B43), 18, 80);
    // 성 아래 마을: 산비탈 초가집·기와집·논
    let n = 0; for (let k = 0; k < 150 && n < 30; k++) { const a = r(0, TAU), d = r(46, 88), x = Math.cos(a) * d, z = Math.sin(a) * d; const e = Math.abs(((a * 180 / Math.PI + 360) % 360) - 0), wl = Math.min(e, 360 - e, Math.abs(e - 180)); if (wl < 11) continue; n++; const y = H(x, z) - 0.3, yaw = Math.atan2(-x, -z) * 180 / Math.PI + r(-30, 30), hot = n % 9 === 4; at(x, y + 0.6, z, yaw, () => { box(8.5, 2, 6, 'stone', C.stoneD, 0, -1, 0); if (n % 5 === 0) { F.hall(8, 4.4, { base: 0.5, h: 2.6, steps: false, hi: false, lit: 1 }); } else F.choga(r(5, 7), r(3.6, 4.6), n, true); if (hot) { K.flame(0, 2.4, 0, 3.2); smoke(0, 3.5, 0, 14, 46); } }); }
    for (let k = 0; k < 54; k++) { const a = r(0, TAU), d = r(38, 104), x = Math.cos(a) * d, z = Math.sin(a) * d; at(x, H(x, z) - 0.2, z, r(0, 360), () => F.pine(r(1, 1.7), k, true)); }
    // 산을 타고 이어지는 성벽 (동·서) + 망루
    [0, 1].forEach(sd => {
      let px = (sd ? -1 : 1) * (R + 1.5), pz = 0, py = 0, dir = sd ? Math.PI : 0; const L = 6;
      for (let i = 0; i < 14; i++) {
        dir += (sd ? 1 : -1) * Math.sin(i * 0.55) * 0.16 ; const nx = px + Math.cos(dir) * L, nz = pz + Math.sin(dir) * L, ny = Math.max(-2 + (i < 2 ? 2 : 0), H(nx, nz) + 5), top = i === 0 ? 0 : ny, my = (py + top) / 2, yaw = -dir * 180 / Math.PI, sl = Math.atan2(top - py, L);
        at((px + nx) / 2, 0, (pz + nz) / 2, yaw, () => { box(L * 1.06, 13, 3.4, 'stone', C.stone, 0, my - 6.5, 0, 0, 0, sl); [1, -1].forEach(s => { for (let k = 0; k < 3; k++) { const u = (k - 1) * L / 3; box(L / 3 - 0.35, 1, 0.5, 'stone', C.stoneL, u, my + 0.5 + Math.tan(sl) * u, s * 1.5, 0, 0, sl); box(L / 3 - 0.2, 0.14, 0.66, 'plain', 0x434A56, u, my + 1.06 + Math.tan(sl) * u, s * 1.5, 0, 0, sl); } }); });
        if (i % 4 === 2) at(nx, top, nz, yaw, () => { box(5.4, 12, 5.4, 'stone', C.stoneL, 0, -5.6, 0); at(0, 0.4, 0, 0, () => F.hall(4, 4, { base: 0.2, h: 2.4, open: true, rail: true, steps: false, eave: 2.2, hi: false })); fire(0, 2.2, 0, 4, 1); at(2.9, 0, 0, 0, () => F.banner(i % 8 === 2 ? CELL.red : CELL.blue, 6.5, 1.9, 1.5, sd ? 60 : -60)); });
        else if (i % 2 === 1) at(nx, top, nz, 0, () => F.banner(i % 3 ? CELL.su : CELL.dragon, 4.6, 1.6, 1.3, 30));
        px = nx; pz = nz; py = top;
      }
    });
    // 뒤쪽(남) 장대 將臺: 장수가 지휘하던 큰 누각
    at(0, 0, R + 12, 180, () => { box(17, 14, 12.5, 'stone', C.stone, 0, -5.4, 0); box(17.6, 0.35, 13.1, 'plain', C.stoneL, 0, 1.7, 0); at(0, 1.8, 0, 0, () => F.hall(12, 7, { base: 0.4, h: 3.6, open: true, rail: true, sign: CELL.sign1, eave: 3.6, rh: 3.2, steps: false })); [-1, 1].forEach(s => { at(s * 7.6, 1.8, 5.2, 0, () => F.banner(s > 0 ? CELL.su : CELL.dragon, 8.5, 2.6, 2.4, s > 0 ? -20 : -160)); at(s * 5.2, 1.8, 5.4, 0, () => F.brazier(1.1)); }); at(0, 2.3, 1.2, 0, () => F.drum(1.15)); for (let k = 0; k < 6; k++) box(5, 0.3, 0.5, 'stone', C.stoneL, 0, 1.7 - k * 0.3, 6.6 + k * 0.45); });
    // 북서 봉수대 다섯 굴뚝 (불 둘)
    at(-(R + 13), 0, -(R + 9), 35, () => { box(18, 14, 5, 'stone', C.stoneD, 0, -7, 0); for (let i = 0; i < 5; i++) at((i - 2) * 3.5, 0, 0, 0, () => F.beacon(i === 1 || i === 3)); });
    // 성벽 위 둘레: 화로 · 깃발 · 포탄 · 방책
    const pr = R + 1.1, ring = (deg, rad, fn) => { const a = deg * Math.PI / 180; at(Math.cos(a) * rad, 0, Math.sin(a) * rad, -deg - 90, fn); };
    [-58, -122, 22, 158, 62, 118].forEach(d => ring(d, pr + 0.2, () => F.brazier(0.85)));
    [[-20, 'red'], [-48, 'blue'], [-132, 'blue'], [-160, 'red'], [12, 'su'], [40, 'bird'], [74, 'tiger'], [106, 'dragon'], [140, 'turtle'], [168, 'su'], [-72, 'su'], [-108, 'su']].forEach(([d, c], i) => ring(d, R + 2.6, () => F.banner(CELL[c], 6 + (i % 3) * 0.5, 2.1, 1.7, i % 2 ? 24 : 156)));
    [-34, -146, 32, 148, 0, 180, 52, 128].forEach(d => { ring(d + 7, pr, () => F.balls()); });
    [-10, 170, 82, 98].forEach((d, i) => ring(d, pr + 0.3, () => { F.barrel(); at(0.7, 0, 0.1, 20, () => F.crate(0.6)); }));
    // 성가퀴 뒤판 (성가퀴 돌 틈으로 하늘이 비치던 것을 막음)
    K.grid(60, 1, 'stone', C.stoneD, (i, j) => { const a = -Math.PI / 2 + 0.44 + i * (TAU - 0.88), q = R + 2.02; return [Math.cos(a) * q, 0.86 - j * 0.9, Math.sin(a) * q, a * q / 2, j / 2]; }, true);
    // 아래 땅의 방책
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + 0.1, x = Math.cos(a) * 42, z = Math.sin(a) * 42; at(x, H(x, z), z, -a * 180 / Math.PI + 90, () => F.spikes(7)); }
    o.props('gwana_cannon', [-34, -146, 32, 148, 0, 180, 52, 128].map(d => { const a = d * Math.PI / 180; return [Math.cos(a) * (pr - 0.1), 0, Math.sin(a) * (pr - 0.1), -d + 0, 2.3]; }), 0);
    o.props('gwana_arms', [-84, -96, 88, 92].slice(2).map(d => { const a = d * Math.PI / 180; return [Math.cos(a) * pr + (d === 88 ? 3 : -3), 0, Math.sin(a) * pr - 0.3, 180, 1.7]; }), 0);
  }

  /* ---------- 🚢 판옥선 갑판 ---------- */
  function theme_ship(K, F, o) {
    const { at, box, cyl, grid, sign, fire, smoke, THREE } = K, R = o.R, hw = R + 1.6, hl = R + 5, r = rng(8);
    // 바다: 물결 무늬가 흐름
    const wt = tex(THREE, 256, 256, (x) => { const q = rng(2); x.fillStyle = '#8FA3B0'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 150; i++) { const X = q() * 256, Y = q() * 256, w = 14 + q() * 40; [0, -256].forEach(dx => [0, -256].forEach(dy => { x.strokeStyle = i % 3 ? 'rgba(20,45,70,.34)' : 'rgba(255,214,170,.55)'; x.lineWidth = i % 3 ? 4 : 1.8; x.beginPath(); x.moveTo(X + dx, Y + dy); x.quadraticCurveTo(X + dx + w / 2, Y + dy - 7, X + dx + w, Y + dy); x.stroke(); })); } }, true); wt.repeat.set(46, 46);
    if (o.sea) { o.sea.material.map = wt; o.sea.material.color.set(0x4F86A0); o.sea.material.needsUpdate = true; o.tick.push(t => { wt.offset.set(t * 0.012, t * 0.02); o.sea.position.y = -1.7 + Math.sin(t * 0.7) * 0.05; }); }
    // 뱃머리 · 고물: 갑판을 앞뒤로 더 이어 배 모양으로
    [1, -1].forEach(s => { const L = 11, W = z => hw * (1 - Math.pow(z, 2.2) * 0.55); at(0, 0, s * hl, s > 0 ? 0 : 180, () => { grid(6, 5, 'wood', 0x9A6A42, (i, j) => { const x = (i * 2 - 1) * W(j); return [x, -0.14 + j * j * 0.9, j * L, x / 1.6, j * L / 1.6]; }); [1, -1].forEach(q => { grid(5, 1, 'wood', 0x6B452A, (i, j) => { const z = i; return [q * W(z), (j ? -3 : 0.95) + (j ? 0 : z * z * 0.9), z * L, z * L / 1.6, j * 3 / 1.6]; }, q > 0); grid(5, 1, 'wood', 0x7E5434, (i, j) => { const z = i; return [q * (W(z) - 0.05), (j ? -0.2 : 0.95) + z * z * 0.9, z * L, z * L / 1.6, j / 1.6]; }, q < 0); }); grid(4, 1, 'wood', 0x6B452A, (i, j) => [(i * 2 - 1) * W(1), j ? -3 : 1.9, L, i * 9, j * 3], true); }); });
    // 큰 돛대 둘 · 돛 · 밧줄
    const mast = (z, h, w, sh, face) => at(0, 0, z, 0, () => {
      cyl(0.26, 0.42, h, 'plain', 0x6B4226, 0, h / 2, 0, 10); cyl(0.6, 0.7, 0.8, 'plain', C.iron, 0, 0.4, 0, 10); box(w + 0.6, 0.24, 0.24, 'plain', C.woodD, 0, h - 1, 0.35 * face); box(w + 0.6, 0.24, 0.24, 'plain', C.woodD, 0, h - 1 - sh, 0.35 * face);
      grid(8, 8, 'sail', 0xFFFFFF, (i, j) => [(i - 0.5) * w, h - 1 - j * sh, (0.35 + Math.sin(i * Math.PI) * Math.sin(j * Math.PI) * 1.2) * face, i, 1 - j]);
      sign(CELL.shieldA, 3.4, 3.4, 0, h - 1 - sh * 0.45, 2 * face, face > 0 ? 0 : Math.PI);
      [-1, 1].forEach(s => { const X = s * (hw - 1), dx = X, len = Math.hypot(dx, h - 1.4); for (let k = 0; k < 3; k++) { const zz = (k - 1) * 3.2; cyl(0.035, 0.035, Math.hypot(len, zz), 'plain', 0xC9A66B, X / 2, (h - 1) / 2, zz / 2, 4, zz / len, s * Math.atan2(Math.abs(dx), h - 1.4)); } });
      at(0, h, 0, 0, () => F.banner(face > 0 ? CELL.su : CELL.dragon, 2.6, 2.8, 1.9, 20));
    });
    mast(hl - 0.4, 17, 13, 9.5, -1); mast(-(hl + 6.5), 21, 16, 12, 1);
    // 방패판 줄 (양옆)
    for (let i = 0; i < 16; i++) { const z = -hl + (i + 0.5) * hl * 2 / 16; [-1, 1].forEach(s => { box(0.14, 1.5, hl * 2 / 16, 'wood', C.wood, s * (hw + 0.12), 0.55, z); sign(i % 2 ? CELL.shieldA : CELL.shieldB, 1.15, 1.15, s * (hw + 0.04), 0.64, z, -s * Math.PI / 2); }); }
    // 갑판 위: 화로 · 등롱대 · 북 · 짐
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => {
      at(a * (hw - 1.6), 0, b * (hl - 5.6), 0, () => F.brazier(0.85));
      at(a * (hw - 0.7), 0, b * (hl - 0.7), 0, () => F.banner([CELL.red, CELL.blue, CELL.turtle, CELL.bird][i], 7.5, 2.5, 2.1, a > 0 ? 200 : -20));
      at(a * (hw - 0.5), 0, b * 11, 0, () => F.banner(i % 2 ? CELL.blue : CELL.red, 5, 1.7, 1.4, b > 0 ? 80 : 100));
      at(a * (hw - 3.4), 0, b * (hl - 1.6), r(0, 90), () => { F.barrel(); at(0.8, 0, 0.1, 0, () => F.barrel()); at(0.4, 0, 0.8, 15, () => F.crate(0.8)); at(-0.9, 0, 0.3, 40, () => F.crate(0.65)); });
      at(a * (hw - 5.6), 0, b * (hl - 1.2), 0, () => { for (let k = 0; k < 3; k++) cyl(0.5 - k * 0.05, 0.5 - k * 0.05, 0.12, 'plain', k % 2 ? 0xB8935A : 0xD0AC70, 0, 0.06 + k * 0.12, 0, 14); });
    });
    [-1, 1].forEach(s => at(s * 7.4, 0, -(hl - 1.6), s * -14, () => F.drum(1.1)));
    const cz = [-14.5, -9.5, 9.5, 14.5]; cz.forEach(z => [-1, 1].forEach(s => at(s * (hw - 1.9), 0, z + 1.3, 0, () => F.balls())));
    o.props('gwana_cannon', [].concat(...cz.map(z => [[hw - 1.25, 0, z, 0, 2.4], [-(hw - 1.25), 0, z, 180, 2.4]])), 0);
    o.props('gwana_arms', [[-10.4, 0, -(hl - 1.3), 0, 1.8], [10.4, 0, -(hl - 1.3), 0, 1.8], [-9, 0, hl - 1.4, 180, 1.8], [9, 0, hl - 1.4, 180, 1.8]], 0);
    // 우리 함대 (멀리) · 불타는 적선
    o.props('ship_panok', [[-46, -3.2, 16, 70, 24], [48, -3.2, 26, -75, 24], [8, -3.2, 70, 95, 24]], 0);
    o.props('ship_turtle', [[-34, -2.7, 44, 60, 16]], 0);
    [[-72, -30, 24], [66, 52, -40], [-20, -88, 80]].forEach(([x, z, yaw], i) => at(x, -2.4, z, yaw, () => { box(13, 2.4, 4.4, 'wood', 0x3A261A, 0, 1, 0); box(4.4, 3, 3.6, 'wood', 0x4A3020, -2.6, 3.4, 0); cyl(0.2, 0.3, 11, 'plain', 0x2E1D13, 1.6, 6, 0, 6, 0, 0.12); K.flame(-2.4, 4.4, 0, 4.4); K.flame(3, 2, 0, 3.4); smoke(-1, 5, 0, 20, 62); }));
    // 바위섬과 소나무 · 먼 산
    [[-62, 58, 11], [84, 4, 15], [-92, -8, 17], [40, 92, 14], [58, -78, 12], [-58, -88, 16]].forEach(([x, z, s], i) => at(x, -2.6, z, i * 50, () => { K.blob(s, s * 0.75, s * 0.8, 'plain', 0x6E6457, 0, 0, 0, i + 3, 2, 0.34); K.blob(s * 0.72, s * 0.5, s * 0.6, 'plain', 0x5A6A42, 0, s * 0.42, 0, i + 9, 2, 0.3); for (let k = 0; k < 5; k++) at(Math.cos(k * 1.3) * s * 0.42, s * 0.72, Math.sin(k * 1.3) * s * 0.34, 0, () => F.pine(s * 0.12, k + i, true)); }));
    terrain(K, (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(z, x); return -6 + smooth(140, 185, d) * Math.max(0, 20 + wave(a * 1, 2) * 26); }, 128, 215, () => 0x3E3438, 8, 90);
    fire(0, 2.4, -(R + 3.4), 5, 1);
  }

  /* ---------- 🏛 관아 앞마당 ---------- */
  function theme_gwana(K, F, o) {
    const { at, box, cyl, fire, smoke } = K, R = o.R, g = -0.3, r = rng(33), X = 36, Z0 = -40, Z1 = 32;
    const H = (x, z) => { const d = Math.hypot(x, z * 0.98), a = Math.atan2(z, x); return -0.32 + smooth(58, 120, d) * (17 + wave(a, 3) * 11) + smooth(120, 170, d) * 9; };
    terrain(K, H, 14, 180, (x, y, z, d) => d > 100 ? 0x453A26 : d > 52 ? 0x5F5A32 : 0x9A7B55, 16, 72);
    // 동헌 (가운데 큰 집) + 월대
    at(0, g, -33, 0, () => { box(26, 0.8, 13, 'stone', C.stoneL, 0, 0.4, 2); for (let k = 0; k < 3; k++) box(7, 0.8 - k * 0.24, 0.5, 'stone', C.stoneL, 0, 0.4 - k * 0.12, 8.7 + k * 0.5); at(0, 0.8, 0, 0, () => F.hall(19, 7.5, { base: 0.8, h: 4, bays: 7, sign: CELL.sign2, eave: 4.4, rh: 4, lit: 1 })); [-1, 1].forEach(s => { at(s * 10.8, 0.8, 7, 0, () => F.brazier(1.15)); at(s * 8, 0.8, 7.2, 0, () => F.lantern()); }); });
    // 어도 (홍살문에서 동헌까지 돌길)
    box(4.4, 0.08, 14, 'stone', C.stoneL, 0, g + 0.05, -20.5);
    // 담장 + 삼문
    [[-X, 0], [X, 0]].forEach(([x]) => at(x, g, (Z0 + Z1) / 2, 90, () => F.damjang(Z1 - Z0, 2.7))); at(0, g, Z0, 0, () => F.damjang(X * 2, 2.7)); [-1, 1].forEach(s => at(s * (X + 8) / 2, g, Z1, 0, () => F.damjang(X - 8, 2.7)));
    at(0, g, Z1, 180, () => { F.hall(6, 4, { base: 0.4, h: 4.4, bays: 1, eave: 2.6, lit: 0, steps: true }); [-1, 1].forEach(s => at(s * 5.4, 0, 0, 0, () => F.hall(4.6, 3.6, { base: 0.4, h: 3, bays: 1, eave: 2, steps: false }))); [-1, 1].forEach(s => { box(2.6, 3.4, 0.1, 'wood', 0x9A3A26, s * 1.32, 2.2, 2.12); fire(s * 3.4, 3.4, 2.6, 2.6, 1); box(0.36, 0.5, 0.36, 'plain', s > 0 ? 0xE0402F : 0x3F78D8, s * 3.4, 3.4, 2.6); }); });
    // 동쪽: 북 누각 · 서쪽: 군막과 훈련장
    at(29, g, 3, -90, () => { box(8.4, 2.6, 7, 'stone', C.stone, 0, 1.3, 0); at(0, 2.6, 0, 0, () => { F.hall(6.4, 5, { base: 0.2, h: 3.2, open: true, rail: true, eave: 3, steps: false }); at(0, 0.3, 0, 0, () => F.drum(1.05)); }); for (let k = 0; k < 7; k++) box(2.2, 0.36, 0.42, 'stone', C.stoneL, 0, 2.4 - k * 0.36, 3.6 + k * 0.42); fire(0, 5, 0, 6, 1); });
    [[-27, -5, 62, 0xB8402E], [-29, 4, 92, 0x2B5BB0], [-26.5, 12.5, 118, 0xC98F2E]].forEach(([x, z, a, c]) => at(x, g, z, a, () => F.tent(5.6, 4.6, c)));
    at(-22.6, g, 0, 0, () => { for (let k = 0; k < 5; k++) cyl(0.09, 0.09, 1.1, 'plain', C.woodD, Math.cos(k * 1.26) * 0.25, 0.25, Math.sin(k * 1.26) * 0.25, 5, Math.sin(k * 1.26) * 0.9, -Math.cos(k * 1.26) * 0.9); K.flame(0, 0.2, 0, 1.3); fire(0, 0.05, 0, 8, 2); });
    // 과녁 셋
    for (let k = 0; k < 3; k++) at(-20 + k * 3, g, 25, 180 + (k - 1) * -8, () => { [-0.7, 0.7].forEach(x => cyl(0.06, 0.08, 2.4, 'plain', C.wood, x, 1.2, 0, 6)); cyl(0.85, 0.85, 0.16, 'straw', C.straw, 0, 1.6, 0.06, 18, Math.PI / 2); [[0.7, 0xF3EBD6], [0.48, 0x2456B8], [0.26, 0xC4271F]].forEach(([q, c], i) => cyl(q, q, 0.02, 'plain', c, 0, 1.6, 0.16 + i * 0.015, 18, Math.PI / 2)); });
    // 장독대 · 우물 · 볏짚
    at(20.5, g, 22, -30, () => { box(6, 0.4, 3.6, 'stone', C.stoneL, 0, 0.2, 0); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) at(-2.3 + i * 1.15, 0.4, -1.1 + j * 1.1, 0, () => F.jar(0.75 + ((i * 3 + j * 5) % 4) * 0.12 + (2 - j) * 0.15, i + j)); });
    at(24, g, 14.5, 0, () => { cyl(1, 1.1, 0.95, 'stone', C.stoneL, 0, 0.47, 0, 10); cyl(0.78, 0.78, 0.02, 'plain', 0x16304A, 0, 0.96, 0, 10); [-1, 1].forEach(s => box(0.14, 2.6, 0.14, 'plain', C.woodD, s * 1.1, 1.3, 0)); F.roof(3.2, 2.4, 0.9, 2.6, { hi: false }); });
    [[-11, 25.5], [-8.6, 26.4]].forEach(([x, z], i) => at(x, g, z, 0, () => K.blob(1.3, 1.5, 1.3, 'straw', C.straw, 0, 0.9, 0, i + 4, 2, 0.14)));
    // 마당 둘레: 깃발 두 줄 · 석등 · 화로
    const FL = ['dragon', 'blue', 'tiger', 'su', 'turtle', 'red', 'bird', 'su']; FL.forEach((c, i) => { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2); at(s * 5.2, g, -20.6 - k * 1.9 + 1, 0, () => F.banner(CELL[c], 6.4, 2, 1.7, s > 0 ? 18 : 162)); });
    for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), a = (-26 + k * 17) * Math.PI / 180; at(s * Math.cos(a) * (R + 2.6), g, Math.sin(a) * (R + 2.6), 0, () => F.banner([CELL.red, CELL.blue, CELL.su, CELL.bird, CELL.turtle][k], 5.4, 1.8, 1.5, s > 0 ? 160 : 20)); }
    [[-14, -13], [14, -13], [-14, 13], [14, 13]].forEach(([x, z]) => at(x, g, z, 0, () => F.brazier(1)));
    [[-9, 18.4], [9, 18.4], [-9.5, -17.6], [9.5, -17.6]].forEach(([x, z]) => at(x, g, z, 0, () => F.lantern()));
    [[-19.4, -7], [19.4, -7], [19.6, 8.4]].forEach(([x, z], i) => at(x, g, z, i * 40, () => { F.balls(); at(0.9, 0, 0.6, 10, () => F.barrel()); at(-0.8, 0, 0.7, 30, () => F.crate(0.75)); }));
    // 소나무 · 바위 (담 안팎)
    [[-31, -30, 2], [31, -30, 2.1], [-17.5, -30, 1.5], [18, -31, 1.5], [32, 24, 1.9], [-32, 24, 1.9], [31, -10, 1.6], [-32, -14, 1.5], [15, 28, 1.5]].forEach(([x, z, s], i) => { at(x, g, z, i * 70, () => F.pine(s, i + 40)); at(x + 1.6, g, z + 0.8, i * 50, () => F.rock(0.7 + (i % 3) * 0.3, i)); });
    for (let k = 0; k < 52; k++) { const a = r(0, TAU), d = r(54, 112), x = Math.cos(a) * d, z = Math.sin(a) * d; at(x, H(x, z) - 0.3, z, r(0, 360), () => F.pine(r(1.3, 2.4), k, true)); }
    // 담 너머 마을 지붕 · 불난 곳
    [[-50, -14, 70, 1], [-48, 16, 110, 0], [50, -20, -60, 0], [52, 10, -95, 1], [22, 48, 190, 0], [-20, 47, 170, 0], [-34, -54, 20, 0], [36, -56, -20, 0]].forEach(([x, z, a, f], i) => at(x, H(x, z), z, a, () => { F.hall(11, 6, { base: 0.6, h: 3.4, steps: false, hi: false, lit: 1 }); if (f) { K.flame(1, 5, 0, 4.4); smoke(0, 6, 0, 18, 56); } }));
    // 뒤쪽 방책 말뚝
    [-22, 22].forEach(x => at(x * 0.72, g, 21.5, x > 0 ? 24 : -24, () => F.spikes(6)));
  }

  /* ---------- 부르는 곳 ---------- */
  window.GoSFArena = {
    CELL,
    // o: { THREE, scene, theme, R, props(name, [[x,y,z,각도,크기]], 축), sea, pillars } → tick(초)
    decorate(o) {
      const { THREE, scene } = o, uT = { value: 0 }, K = Kit(THREE, scene), F = parts(K); o.tick = [];
      ({ wall: theme_wall, ship: theme_ship, gwana: theme_gwana })[o.theme](K, F, o);
      // 마당 가운데 삼태극 · 기둥 단청과 등불 빛
      const em = tex(THREE, 512, 512, (x) => { x.translate(256, 256); ['#D23A2C', '#2A5FC0', '#E9B52E'].forEach((c, i) => { x.save(); x.rotate(i * TAU / 3); x.fillStyle = c; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(60, -150, 210, -140, 240, 0); x.arc(0, 0, 240, 0, TAU / 3); const e = TAU / 3, px = Math.cos(e), py = Math.sin(e), rot = (a, b) => [a * px - b * py, a * py + b * px], p1 = rot(210, -140), p2 = rot(60, -150); x.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], 0, 0); x.fill(); x.restore(); }); });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(3.05, 48), new THREE.MeshLambertMaterial({ map: em, transparent: true, opacity: 0.34, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.012; disc.receiveShadow = true; disc.name = 'decor_mid'; scene.add(disc);
      (o.pillars || []).forEach(([x, z]) => { K.at(x, 0, z, 0, () => { [[0.62, 0.62, C.green], [0.9, 0.12, C.gold], [2.95, 0.12, C.gold], [3.15, 0.3, C.green], [3.38, 0.14, C.blue]].forEach(q => K.cyl(0.58, 0.6, q[1] * (q[0] === 0.62 ? 0.3 : 1), 'plain', q[2], 0, q[0], 0, 12)); K.box(0.9, 0.07, 0.07, 'plain', C.woodD, 0.5, 3.48, 0); K.fire(0.62, 3.2, 0, 2.4, 1); }); });
      K.flush(uT);
      const run = t => { uT.value = t % 3600; o.tick.forEach(f => f(t)); };
      run.light = () => scene.traverse(m => { if (/^decor_(smoke|flags|fire|far)$/.test(m.name)) m.visible = false; });   // 아주 느린 컴퓨터: 움직이는 꾸밈과 먼 배는 끔
      return run;
    }
  };
})();
