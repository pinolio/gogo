/*
 * gogo?gogo! — 3D 마법사 체스 (선생님 2026-12-25 「체스를 3D 마법사 체스로」)
 *  - 규칙·컴퓨터·온라인은 game.js 그대로. 이 파일은 '보여 주는 일'만 함 (three.js r149 · scfight/vendor 것을 같이 씀)
 *  - 그림·3D 파일 없음: 돌 기사 6종·체스판·대연회장을 모두 코드로 만듦
 *  - 둘 때는 멀리서(3인칭) · 잡을 때는 카메라가 가까이 들어가 말이 진짜 공격 → 상대 말은 돌 조각으로 부서짐 (피 없음)
 *
 *  GoWizChess.load() → Promise<THREE>
 *  GoWizChess.create({ THREE, w, h, px, onFrame, onSlow, onLost }) → {
 *    sync(b) 판 그대로 다시 놓기 · marks({ sel, targets, last, check }) 바닥 마법진
 *    move(m, before, after, onPlace) → Promise   (onPlace = 말이 칸에 닿는 순간)
 *    finale(진 색 | null) → Promise · pick(x, y) → 칸 번호 | -1
 *    side(0|1) · view(이름) · orbit(dx, dy) · idle(bool) 시작 전 천천히 돌기 · skip() 연출 빨리 넘기기
 *    canvas · cine(0~1 영화 막대) · destroy() }
 */
(function () {
  'use strict';
  const ME = (document.currentScript && document.currentScript.src) || '';
  let threeP = null;
  const load = () => threeP || (threeP = window.THREE ? Promise.resolve(window.THREE) : new Promise((res, rej) => {
    const sc = document.createElement('script'); sc.src = 'games/action/scfight/vendor/three.min.js?v=149';
    sc.onload = () => (window.THREE ? res(window.THREE) : rej(new Error('three'))); sc.onerror = () => { threeP = null; rej(new Error('three')); };
    document.head.appendChild(sc);
  }));

  /* ================= 효과음 (파일 없이 바로 만드는 소리 · 켜기/끄기는 RPG·Fight 와 같은 자리) ================= */
  const SFX = (() => {
    const KEY = 'gogogogo.sfxMuted'; let ac = null, out = null, noise = null, brown = null;
    const muted = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
    function on() {
      if (muted() || document.hidden) return 0;
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return 0;
        try {
          ac = new AC(); const cp = ac.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; out = ac.createGain(); out.gain.value = 0.42; out.connect(cp); cp.connect(ac.destination);
          const n = ac.sampleRate; noise = ac.createBuffer(1, n, n); brown = ac.createBuffer(1, n * 2, n); const a = noise.getChannelData(0), b = brown.getChannelData(0); let r = 0;
          for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1; for (let i = 0; i < n * 2; i++) { r = r * 0.965 + (Math.random() * 2 - 1) * 0.28; b[i] = r; }
        } catch (e) { ac = null; return 0; }
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return ac.currentTime + 0.005;
    }
    const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(p, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
    function tone(t, type, f0, f1, a, d, p) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); env(g, t, a, p, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + 0.05); }
    function hiss(t, type, f0, f1, q, a, d, p, br) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = br ? brown : noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d); env(g, t, a, p, d); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.8); s.stop(t + a + d + 0.05); }
    const P = {
      grind(t, d) { d = d || 0.7; hiss(t, 'lowpass', 260, 190, 1.2, 0.08, d, 1.5, true); hiss(t, 'bandpass', 900, 620, 2.2, 0.1, d * 0.9, 0.2); for (let i = 0; i < d * 9; i++) hiss(t + 0.05 + i / 9 + Math.random() * 0.05, 'bandpass', 420 + Math.random() * 500, 260, 3, 0.004, 0.05, 0.5); },
      thud(t) { tone(t, 'sine', 95, 38, 0.004, 0.26, 0.9); hiss(t, 'lowpass', 420, 120, 0.8, 0.004, 0.16, 0.7, true); },
      leap(t) { hiss(t, 'bandpass', 320, 1300, 1.4, 0.08, 0.3, 0.6); },
      whoosh(t) { hiss(t, 'bandpass', 500, 2600, 1.8, 0.09, 0.16, 1.1); },
      draw(t) { hiss(t, 'highpass', 3000, 6800, 2, 0.05, 0.3, 0.2); tone(t + 0.05, 'triangle', 2100, 2500, 0.03, 0.4, 0.07); },
      clang(t) { [1240, 1870, 2690, 3510].forEach((f, i) => tone(t, i % 2 ? 'square' : 'triangle', f, f * 0.985, 0.002, 0.42 - i * 0.07, 0.13 - i * 0.025)); },
      smash(t) { tone(t, 'sine', 120, 26, 0.004, 0.75, 1.5); hiss(t, 'lowpass', 2600, 160, 0.7, 0.003, 0.6, 1.5); hiss(t, 'lowpass', 700, 90, 0.8, 0.01, 0.9, 1.8, true); for (let i = 0; i < 16; i++) { const u = t + 0.1 + Math.pow(Math.random(), 0.7) * 1.1; hiss(u, 'bandpass', 500 + Math.random() * 1900, 300, 5, 0.002, 0.05 + Math.random() * 0.05, 0.7 * (1 - (u - t) / 1.6)); } },
      charge(t) { tone(t, 'sawtooth', 110, 520, 0.4, 0.12, 0.08); tone(t, 'sine', 220, 1050, 0.42, 0.12, 0.22); tone(t + 0.1, 'sine', 331, 1580, 0.34, 0.12, 0.12); },
      zap(t) { hiss(t, 'highpass', 1800, 600, 0.8, 0.002, 0.3, 0.8); tone(t, 'sawtooth', 900, 70, 0.003, 0.34, 0.25); tone(t, 'square', 1500, 160, 0.002, 0.2, 0.1); },
      neigh(t) { tone(t, 'sawtooth', 760, 1080, 0.05, 0.1, 0.06); tone(t + 0.13, 'sawtooth', 1050, 420, 0.03, 0.4, 0.07); hiss(t + 0.1, 'bandpass', 1500, 700, 3, 0.05, 0.35, 0.2); },
      check(t) { tone(t, 'sine', 196, 194, 0.01, 1.3, 0.6); tone(t, 'sine', 392.5, 391, 0.01, 0.9, 0.24); tone(t, 'triangle', 588, 586, 0.01, 0.6, 0.1); },
      select(t) { tone(t, 'sine', 620, 930, 0.01, 0.14, 0.16); tone(t + 0.05, 'sine', 1240, 1300, 0.01, 0.18, 0.07); },
      grow(t) { [392, 523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.09, 'triangle', f, f, 0.02, 0.4, 0.2)); },
      win(t) { [262, 330, 392, 523].forEach((f, i) => { tone(t + i * 0.13, 'triangle', f, f, 0.02, i === 3 ? 1.2 : 0.35, 0.3); tone(t + i * 0.13, 'sawtooth', f / 2, f / 2, 0.03, i === 3 ? 1 : 0.3, 0.06); }); }
    };
    return {
      play(k, v) { const t = on(); if (t) try { P[k](t, v); } catch (e) { /* 소리는 없어도 됨 */ } }, muted,
      toggle() { const m = !muted(); try { localStorage.setItem(KEY, m ? '1' : '0'); } catch (e) { /* noop */ } return m; },
      close() { if (ac) { ac.close().catch(() => {}); ac = null; } }
    };
  })();

  /* ================= 도우미 ================= */
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const EZ = { lin: k => k, io: k => k * k * (3 - 2 * k), out: k => 1 - Math.pow(1 - k, 3), in: k => k * k * k, back: k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2) };
  const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const X = i => i & 7, Y = i => i >> 3, isW = p => p === p.toUpperCase();
  const PX = i => X(i) - 3.5, PZ = i => Y(i) - 3.5;

  function create(o) {
    const T = o.THREE, V3 = T.Vector3;
    const lin = h => new T.Color(h).convertSRGBToLinear();
    const cv = document.createElement('canvas');
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(1);
    const S = new T.Scene(); S.background = lin('#070914'); S.fog = new T.Fog(lin('#0B0E22'), 13, 40);
    const camera = new T.PerspectiveCamera(38, o.w / o.h, 0.1, 80);
    const trash = [];   // 끝날 때 비울 것
    const keep = x => { trash.push(x); return x; };

    /* ---------- 돌 무늬 (한 번 그려 모두 함께 씀) ---------- */
    const TEX = (() => {
      const N = 256, h = new Float32Array(N * N), r = rng(7), G = [];
      const lat = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < n * n; i++) a[i] = r(); return (x, y) => { const fx = x * n, fy = y * n, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, w) => a[((w % n + n) % n) * n + ((p % n + n) % n)]; return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); }; };
      [4, 8, 16, 32, 64, 128].forEach((n, k) => G.push([lat(n), Math.pow(0.56, k)]));
      const f = (x, y) => { let s = 0, w = 0; G.forEach(([g, a]) => { s += g(x, y) * a; w += a; }); return s / w; };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, b = f(u, v), w = G[1][0](u, v) * 0.5 + b; const vein = Math.pow(1 - Math.abs(Math.sin((w * 2.1 + G[4][0](u, v) * 0.16) * Math.PI)), 5) * G[1][0](u + 0.31, v); h[y * N + x] = 0.42 + (b - 0.5) * 0.42 + (G[5][0](u, v) - 0.5) * 0.045 - vein * 0.13; }
      const mk = fn => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = fn(x, y), i = (y * N + x) * 4; im.data[i] = q[0]; im.data[i + 1] = q[1]; im.data[i + 2] = q[2]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); const t = keep(new T.CanvasTexture(c)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
      const at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
      const map = mk((x, y) => { const v = clamp(214 + (at(x, y) - 0.42) * 380, 110, 255); return [v, v, v]; }); map.encoding = T.sRGBEncoding;
      const nor = mk((x, y) => { const dx = (at(x - 1, y) - at(x + 1, y)) * 3.4, dy = (at(x, y - 1) - at(x, y + 1)) * 2.6, l = Math.hypot(dx, dy, 1); return [(dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; });
      return { map, nor };
    })();
    const draw2 = (w, h, fn, srgb) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = keep(new T.CanvasTexture(c)); if (srgb !== false) t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
    const softTex = draw2(64, 64, g => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });

    /* ---------- 모양 만들기: 여러 도형을 한 덩어리로 (자리·결·색을 꼭짓점에 구움) ---------- */
    const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
    class Kit {
      constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.k = 1.15; }
      add(g, col, x, y, z, rx, ry, rz, sx, sy, sz) {
        if (sx == null) sx = 1; if (sy == null) sy = sx; if (sz == null) sz = sx;
        M4.compose(new V3(x || 0, y || 0, z || 0), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0, 'YXZ')), new V3(sx, sy, sz));
        const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(M4); if (M4.determinant() < 0) { const a = q.attributes.position.array, b = q.attributes.normal.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { let t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; t = b[i + 3 + k]; b[i + 3 + k] = b[i + 6 + k]; b[i + 6 + k] = t; } }
        const P = q.attributes.position.array, N = q.attributes.normal.array, C = lin(col), K = this.k;
        for (let i = 0; i < P.length; i += 9) {
          const nx = Math.abs(N[i] + N[i + 3] + N[i + 6]), ny = Math.abs(N[i + 1] + N[i + 4] + N[i + 7]), nz = Math.abs(N[i + 2] + N[i + 5] + N[i + 8]), ax = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2;
          for (let k = 0; k < 9; k += 3) {
            const a = P[i + k], b = P[i + k + 1], c = P[i + k + 2], m = N[i + k + 1]; this.p.push(a, b, c); this.n.push(N[i + k], m, N[i + k + 2]);
            this.uv.push((ax === 0 ? c : a) * K, (ax === 1 ? c : b) * K); const s = m < -0.3 ? 0.62 : 1; this.c.push(C.r * s, C.g * s, C.b * s);
          }
        }
        q.dispose(); return this;
      }
      geo(ao) {
        const g = keep(new T.BufferGeometry()); if (ao) for (let i = 0; i < this.p.length; i += 3) { const s = mix(ao[2], 1, clamp((this.p[i + 1] - ao[0]) / (ao[1] - ao[0]), 0, 1)); this.c[i] *= s; this.c[i + 1] *= s; this.c[i + 2] *= s; }
        g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); return g;
      }
    }
    const G = {
      box: (x, y, z) => new T.BoxGeometry(x, y, z), cyl: (a, b, h, n, open) => new T.CylinderGeometry(a, b, h, n || 14, 1, !!open), cone: (r, h, n) => new T.ConeGeometry(r, h, n || 10),
      sph: (r, a, b) => new T.SphereGeometry(r, a || 16, b || 12), ico: (r, d) => new T.IcosahedronGeometry(r, d || 0), tor: (r, t, a, n) => new T.TorusGeometry(r, t, 8, n || 22, a || TAU),
      lathe: (pts, n) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n || 28),
      tube: (pts, r, n) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2]))), n || 14, r, 8),
      // 주름진 옷자락: 위(y1, r1) → 아래(y0, r0)
      robe(y0, r0, y1, r1, folds, dep, sz, a0, a1, flare) {
        const nU = 60, nV = 12, pos = [], idx = []; a0 = a0 || 0; a1 = a1 == null ? TAU : a1;
        for (let j = 0; j <= nV; j++) for (let i = 0; i <= nU; i++) { const v = j / nV, a = a0 + (a1 - a0) * i / nU, w = Math.pow(v, flare || 1.5), f = Math.cos(a * folds) * 0.6 + Math.cos(a * folds * 0.5 + 1.3) * 0.4, r = mix(r1, r0, w) * (1 + f * dep * (0.25 + v)); pos.push(Math.sin(a) * r, mix(y1, y0, v), Math.cos(a) * r * (sz || 1)); }
        for (let j = 0; j < nV; j++) for (let i = 0; i < nU; i++) { const a = j * (nU + 1) + i, b = a + nU + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      },
      plate(pts, d, bev, hole) { const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); if (pts.smooth) s.splineThru(pts.slice(1).concat([pts[0]]).map(p => new T.Vector2(p[0], p[1]))); else pts.slice(1).forEach(p => s.lineTo(p[0], p[1])); void hole; const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 12 }); g.translate(0, 0, -d / 2); return g; }
    };

    /* ---------- 돌 기사 6종 (앞 = +z · 한 칸 = 1) ---------- */
    const ARMY = {
      w: { s: '#F0EADC', s2: '#D6CDB9', d: '#9C8F78', m: '#E0A93A', cl: '#C23B34', bl: '#F6F1E4', glow: '#6FE0FF' },
      b: { s: '#5C6691', s2: '#454E78', d: '#2A2F50', m: '#B9C4E6', cl: '#6A2FA6', bl: '#8C99C8', glow: '#FF4A2E' }
    };
    const kite = (w, h) => Object.assign([[0, h * 0.52], [w * 0.5, h * 0.42], [w * 0.5, 0.02], [w * 0.3, -h * 0.28], [0, -h * 0.5], [-w * 0.3, -h * 0.28], [-w * 0.5, 0.02], [-w * 0.5, h * 0.42]], { smooth: false });
    function sword(k, A, x, y, z, len, w, rx, rz) {   // 손잡이가 (x,y,z) · 칼날은 위로
      const q = new Kit(); q.add(G.cyl(w, w * 0.85, len, 4), A.bl, 0, 0.1 + len / 2, 0, 0, Math.PI / 4 * 0, 0, 1, 1, 0.32).add(G.cone(w * 1.0, w * 3.2, 4), A.bl, 0, 0.1 + len + w * 1.6, 0, 0, 0, 0, 1, 1, 0.32).add(G.box(w * 5.4, 0.03, 0.045), A.m, 0, 0.09, 0).add(G.sph(0.026, 8, 6), A.m, w * 2.7, 0.09, 0).add(G.sph(0.026, 8, 6), A.m, -w * 2.7, 0.09, 0).add(G.cyl(0.018, 0.018, 0.15, 8), A.d, 0, 0.01, 0).add(G.sph(0.032, 10, 8), A.m, 0, -0.075, 0);
      merge(k, q, x, y, z, rx, rz);
    }
    function merge(k, q, x, y, z, rx, rz) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.applyMatrix4(M4.compose(new V3(x, y, z), Q.setFromEuler(E.set(rx || 0, 0, rz || 0)), new V3(1, 1, 1))); const a = g.attributes.position.array, b = g.attributes.normal.array; for (let i = 0; i < a.length; i++) { k.p.push(a[i]); k.n.push(b[i]); k.c.push(q.c[i]); } for (const u of q.uv) k.uv.push(u); }
    const plinth = (k, A, r) => k.add(G.lathe([[r, 0], [r, 0.045], [r * 0.95, 0.06], [r * 0.95, 0.105], [r * 0.99, 0.12], [r * 0.97, 0.14], [r * 0.84, 0.155], [0, 0.155]], 32), A.s2, 0, 0, 0).add(G.tor(r * 0.955, 0.011, TAU, 32), A.m, 0, 0.083, 0, Math.PI / 2);
    const arm = (k, A, s, hx, hy, hz, thick) => {   // 어깨(0,0,0) → 팔꿈치 → 손(hx,hy,hz)
      const ex = s * 0.055 + hx * 0.35, ey = hy * 0.62 - 0.05, ez = hz * 0.2 - 0.03, t = thick || 0.045;
      k.add(G.tube([[0, 0, 0], [ex, ey, ez], [hx, hy, hz]], t, 10), A.s).add(G.sph(t * 1.28, 10, 8), A.s2, ex, ey, ez).add(G.sph(t * 1.2, 10, 8), A.s2, hx, hy, hz).add(G.cyl(t * 1.32, t * 1.1, 0.08, 10), A.m, (ex + hx) / 2, (ey + hy) / 2, (ez + hz) / 2, Math.atan2(hz - ez, hy - ey), 0, 0);
      k.add(G.sph(t * 1.9, 14, 8), A.s2, s * 0.012, 0.022, 0, 0, 0, s * -0.35, 1.05, 0.82, 1.1).add(G.tor(t * 1.75, 0.011, TAU, 16), A.m, s * 0.014, -0.004, 0, Math.PI / 2, 0, 0);
    };
    const eyes = (k, y, z, dx, r) => k.add(G.sph(r || 0.016, 8, 6), '#FFFFFF', dx, y, z).add(G.sph(r || 0.016, 8, 6), '#FFFFFF', -dx, y, z);
    const torso = (k, A, y0, y1, w, chest) => k.add(G.lathe([[w * 0.72, y0], [w * 0.7, y0 + (y1 - y0) * 0.18], [w * 0.86, y0 + (y1 - y0) * 0.5], [w * (chest || 1), y0 + (y1 - y0) * 0.78], [w * 0.8, y1 - 0.02], [w * 0.42, y1 + 0.025], [w * 0.36, y1 + 0.07]], 22), A.s, 0, 0, 0, 0, 0, 0, 1.12, 1, 0.78);
    const cape = (k, A, y1, y0, r1, r0) => k.add(G.robe(y0, r0, y1, r1, 9, 0.1, 0.95, Math.PI * 0.56, Math.PI * 1.44, 1.2), A.cl, 0, 0, -0.012).add(G.robe(y0, r0 * 0.965, y1, r1 * 0.95, 9, 0.1, 0.95, Math.PI * 1.44, Math.PI * 0.56, 1.2), A.d, 0, 0, -0.01);

    const MODEL = {
      p(A) {   // 폰: 둥근 투구·방패·짧은 칼을 든 병사
        const base = new Kit(), body = new Kit(), aR = new Kit(), aL = new Kit(), gl = new Kit();
        plinth(base, A, 0.31);
        [-1, 1].forEach(s => base.add(G.cyl(0.05, 0.042, 0.24, 10), A.s, s * 0.075, 0.27, s * 0.03).add(G.sph(0.055, 10, 8), A.s2, s * 0.075, 0.3, s * 0.03 + 0.012).add(G.box(0.085, 0.05, 0.16), A.s2, s * 0.08, 0.18, s * 0.03 + 0.03));
        body.add(G.robe(0.3, 0.17, 0.47, 0.112, 12, 0.09, 0.82), A.cl); torso(body, A, 0.44, 0.7, 0.15); body.add(G.tor(0.112, 0.018, TAU, 20), A.m, 0, 0.47, 0, Math.PI / 2, 0, 0, 1.05, 0.85, 1);
        body.add(G.sph(0.088, 16, 12), A.s2, 0, 0.8, 0).add(G.lathe([[0.112, 0.755], [0.116, 0.8], [0.106, 0.86], [0.066, 0.912], [0.02, 0.93], [0, 0.965]], 20), A.s, 0, 0, 0).add(G.tor(0.114, 0.013, TAU, 22), A.m, 0, 0.815, 0, Math.PI / 2).add(G.box(0.022, 0.1, 0.03), A.m, 0, 0.785, 0.108).add(G.tor(0.105, 0.021, Math.PI * 0.92, 16), A.cl, 0, 0.845, -0.012, 0, Math.PI / 2, 0.12, 1, 1, 0.6).add(G.box(0.16, 0.022, 0.02), '#0B0D18', 0, 0.79, 0.1);
        eyes(gl, 0.792, 0.107, 0.042, 0.015);
        arm(aR, A, -1, -0.05, -0.16, 0.13, 0.038); sword(aR, A, -0.05, -0.15, 0.14, 0.27, 0.03, 0.35, 0.12);
        arm(aL, A, 1, 0.0, -0.13, 0.13, 0.038); aL.add(G.cyl(0.165, 0.175, 0.035, 26), A.s2, -0.015, -0.13, 0.185, Math.PI / 2 - 0.1).add(G.tor(0.165, 0.016, TAU, 28), A.m, -0.015, -0.13, 0.2, -0.1).add(G.sph(0.05, 14, 8), A.m, -0.015, -0.13, 0.2, 0, 0, 0, 1, 1, 0.7); for (let i = 0; i < 8; i++) aL.add(G.box(0.016, 0.11, 0.012), A.cl, -0.015 + Math.sin(i / 8 * TAU) * 0.1, -0.13 + Math.cos(i / 8 * TAU) * 0.1, 0.205, 0, 0, -i / 8 * TAU);
        return { h: 0.98, r: 0.31, piv: [0, 0.42, 0], R: [-0.168, 0.655, 0], L: [0.168, 0.655, 0], base, body, aR, aL, gl };
      },
      r(A) {   // 룩: 움직이는 성탑
        const base = new Kit(), body = new Kit(), gl = new Kit(); plinth(base, A, 0.38);
        body.add(G.lathe([[0.335, 0.155], [0.335, 0.22], [0.29, 0.27], [0.255, 0.42], [0.242, 0.82], [0.25, 0.86], [0.33, 0.96], [0.335, 1.0], [0.335, 1.06], [0.25, 1.06], [0.25, 1.02], [0, 1.02]], 24), A.s);
        for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; body.add(G.box(0.155, 0.13, 0.085), A.s2, Math.sin(a) * 0.294, 1.12, Math.cos(a) * 0.294, 0, a).add(G.box(0.165, 0.022, 0.1), A.m, Math.sin(a) * 0.294, 1.19, Math.cos(a) * 0.294, 0, a); const b = i / 8 * TAU; body.add(G.box(0.05, 0.1, 0.07), A.d, Math.sin(b) * 0.278, 0.915, Math.cos(b) * 0.278, -0.35, b); }
        for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; body.add(G.box(0.1, 0.42, 0.13), A.s2, Math.sin(a) * 0.268, 0.36, Math.cos(a) * 0.268, 0.1, a).add(G.cone(0.062, 0.14, 4), A.s2, Math.sin(a) * 0.255, 0.63, Math.cos(a) * 0.255, 0, a + Math.PI / 4); }
        for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) { if ((i * 7 + j * 5) % 4 === 0) continue; const a = (i + (j % 2) * 0.5) / 9 * TAU, r = mix(0.262, 0.243, j / 6); body.add(G.box(0.135, 0.066, 0.02), (i + j) % 3 ? A.s : A.s2, Math.sin(a) * r, 0.44 + j * 0.073, Math.cos(a) * r, 0, a); }
        [[0, 0.72], [Math.PI / 2, 0.6], [Math.PI, 0.72], [-Math.PI / 2, 0.6]].forEach(([a, y]) => gl.add(G.box(0.032, 0.13, 0.02), '#FFFFFF', Math.sin(a) * 0.262, y, Math.cos(a) * 0.262, 0, a));
        body.add(G.box(0.15, 0.2, 0.05), A.d, 0, 0.32, 0.268, -0.12).add(G.cyl(0.075, 0.075, 0.05, 16), A.d, 0, 0.42, 0.258, Math.PI / 2 - 0.12).add(G.tor(0.082, 0.014, Math.PI, 14), A.m, 0, 0.42, 0.282, -0.12);
        body.add(G.cyl(0.012, 0.012, 0.3, 6), A.d, 0, 1.17, 0).add(G.plate([[0, 0], [0.2, -0.05], [0, -0.11]], 0.012, 0), A.cl, 0.01, 1.31, 0);
        return { h: 1.25, r: 0.36, base, body, gl };
      },
      n(A) {   // 나이트: 갑옷 말을 탄 기사 (창)
        const base = new Kit(), body = new Kit(), aR = new Kit(), aL = new Kit(), gl = new Kit(); plinth(base, A, 0.38);
        const zf = -0.05; const Z = (g) => { g.rotateY(-Math.PI / 2); return g; };   // 옆모습(앞=+x) → 앞=+z
        const neck = Object.assign([[-0.13, 0.62], [-0.05, 0.8], [0.03, 0.95], [0.1, 1.03], [0.18, 0.99], [0.28, 0.87], [0.335, 0.78], [0.32, 0.715], [0.25, 0.715], [0.185, 0.765], [0.15, 0.74], [0.17, 0.62], [0.19, 0.48], [0.02, 0.42]], { smooth: true });
        body.add(Z(G.plate(neck, 0.07, 0.035)), A.s, 0, 0, zf + 0.08).add(G.sph(0.2, 18, 12), A.s, 0, 0.5, zf - 0.02, 0, 0, 0, 0.82, 0.86, 1.55);
        [[-0.04, 1.08], [0.04, 1.08]].forEach(([x, y]) => body.add(G.cone(0.03, 0.12, 6), A.s, x * 1.1, y, zf + 0.185, -0.1, 0, -x * 4, 1, 1, 0.6));
        for (let i = 0; i < 9; i++) { const t = i / 8; body.add(G.box(0.034, 0.085, 0.07), A.cl, 0, mix(1.045, 0.68, t), zf + 0.08 + mix(0.075, -0.125, Math.pow(t, 0.8)), mix(0.5, 1.0, t)); }
        [-1, 1].forEach(q => body.add(G.sph(0.062, 12, 10), A.s, q * 0.042, 0.845, zf + 0.265, 0.6, 0, 0, 0.55, 1.05, 1.15).add(G.sph(0.013, 8, 6), A.d, q * 0.062, 0.79, zf + 0.395).add(G.box(0.012, 0.012, 0.1), A.d, q * 0.066, 0.745, zf + 0.355, 0.42).add(G.box(0.02, 0.028, 0.13), A.s2, q * 0.062, 0.945, zf + 0.215, 0.75).add(G.box(0.012, 0.26, 0.018), A.m, q * 0.071, 0.855, zf + 0.225, 0.2).add(G.box(0.012, 0.018, 0.2), A.m, q * 0.071, 0.8, zf + 0.29, 0.5).add(G.tube([[q * 0.07, 0.76, zf + 0.3], [q * 0.13, 0.74, zf + 0.14], [q * 0.1, 0.8, zf + 0.02]], 0.009, 10), A.m)); body.add(G.box(0.15, 0.016, 0.016), A.m, 0, 0.8, zf + 0.42, 0.5);
        body.add(Z(G.plate([[0.09, 1.05], [0.2, 1.0], [0.315, 0.845], [0.29, 0.825], [0.17, 0.95], [0.09, 0.99]], 0.1, 0.012)), A.m, 0, 0, zf + 0.085).add(G.cone(0.022, 0.17, 8), A.m, 0, 1.075, zf + 0.29, 0.95);
        [[0.095, 0.17, 0.3, 0], [-0.095, 0.17, 0.0, 1], [0.095, -0.27, 0, 0], [-0.095, -0.27, 0, 0]].forEach(([x, z, , up]) => {
          if (up) body.add(G.tube([[x, 0.46, z - 0.02], [x, 0.47, z + 0.12], [x, 0.41, z + 0.19], [x, 0.31, z + 0.17], [x, 0.24, z + 0.11]], 0.043, 14), A.s).add(G.sph(0.056, 10, 8), A.s2, x, 0.435, z + 0.175).add(G.cyl(0.04, 0.056, 0.07, 10), A.d, x, 0.225, z + 0.1, 0.5);
          else body.add(G.cyl(0.062, 0.04, 0.18, 10), A.s, x, 0.39, z + zf).add(G.sph(0.045, 8, 6), A.s2, x, 0.3, z + zf).add(G.cyl(0.036, 0.034, 0.13, 10), A.s, x, 0.24, z + zf).add(G.cyl(0.036, 0.055, 0.05, 10), A.d, x, 0.18, z + zf);
        });
        body.add(G.robe(0.3, 0.215, 0.6, 0.15, 14, 0.06, 1.62), A.cl, 0, 0, zf - 0.03).add(G.tor(0.166, 0.012, TAU, 30), A.m, 0, 0.575, zf - 0.03, Math.PI / 2, 0, 0, 1, 1.62, 1);
        body.add(G.tube([[0, 0.58, zf - 0.31], [0, 0.56, zf - 0.4], [0, 0.4, zf - 0.42], [0, 0.26, zf - 0.38]], 0.04, 12), A.cl).add(G.box(0.2, 0.05, 0.22), A.d, 0, 0.665, zf - 0.09).add(G.box(0.17, 0.12, 0.035), A.d, 0, 0.72, zf - 0.2);
        // 탄 사람
        const rz = zf - 0.09, up = new Kit(); torso(up, A, 0.68, 0.92, 0.132); up.add(G.sph(0.074, 12, 10), A.s2, 0, 1.02, 0).add(G.lathe([[0.084, 0.955], [0.094, 1.0], [0.09, 1.07], [0.06, 1.115], [0, 1.14]], 18), A.s).add(G.cone(0.075, 0.1, 4), A.s2, 0, 1.02, 0.062, Math.PI / 2, 0, 0, 1, 1, 0.75).add(G.box(0.13, 0.014, 0.05), '#0B0D18', 0, 1.043, 0.07).add(G.tube([[0, 1.12, 0.03], [0, 1.23, -0.01], [0, 1.2, -0.11], [0, 1.07, -0.17]], 0.032, 12), A.cl);
        [-1, 1].forEach(s => up.add(G.tube([[s * 0.08, 0.7, 0], [s * 0.175, 0.62, 0.08], [s * 0.18, 0.44, 0.06]], 0.042, 10), A.s).add(G.box(0.06, 0.045, 0.13), A.s2, s * 0.18, 0.415, 0.09)); merge(body, up, 0, 0, rz);
        eyes(gl, 1.044, rz + 0.095, 0.03, 0.012); gl.add(G.sph(0.017, 8, 6), '#FFFFFF', 0.074, 0.925, zf + 0.21).add(G.sph(0.017, 8, 6), '#FFFFFF', -0.074, 0.925, zf + 0.21);
        arm(aR, A, -1, -0.07, -0.13, 0.1, 0.035); aR.add(G.cyl(0.014, 0.022, 0.95, 10), A.s2, -0.08, 0.05, 0.14, 0.28).add(G.cone(0.034, 0.15, 4), A.bl, -0.08, 0.578, 0.292, 0.28).add(G.cone(0.05, 0.09, 12), A.m, -0.08, -0.06, 0.108, 0.28).add(G.plate([[0, 0], [0.17, -0.045], [0, -0.1]], 0.01, 0), A.cl, -0.078, 0.47, 0.262, 0, Math.PI / 2 + 0.5);
        arm(aL, A, 1, 0.05, -0.12, 0.08, 0.035); aL.add(G.plate(kite(0.2, 0.28), 0.016, 0.01), A.s2, 0.085, -0.12, 0.09, 0, 1.15).add(G.box(0.022, 0.2, 0.012), A.m, 0.101, -0.115, 0.097, 0, 1.15).add(G.box(0.13, 0.022, 0.012), A.m, 0.101, -0.08, 0.097, 0, 1.15);
        return { h: 1.25, r: 0.37, R: [-0.145, 0.885, rz], L: [0.145, 0.885, rz], piv: [0, 0.17, -0.26], base, body, aR, aL, gl };
      },
      b(A) {   // 비숍: 높은 관과 지팡이의 마법 주교
        const base = new Kit(), body = new Kit(), aR = new Kit(), aL = new Kit(), gl = new Kit(); plinth(base, A, 0.33);
        base.add(G.robe(0.15, 0.27, 0.72, 0.1, 13, 0.085, 0.92, 0, TAU, 1.3), A.s);
        body.add(G.robe(0.5, 0.21, 0.96, 0.085, 11, 0.07, 0.9, 0, TAU, 1.2), A.cl).add(G.tor(0.196, 0.012, TAU, 28), A.m, 0, 0.52, 0, Math.PI / 2, 0, 0, 1, 0.9, 1);
        [-1, 1].forEach(s => body.add(G.box(0.05, 0.46, 0.016), A.m, s * 0.048, 0.69, 0.137, -0.24).add(G.box(0.036, 0.036, 0.022), A.cl, s * 0.048, 0.52, 0.188, -0.24));
        body.add(G.cyl(0.05, 0.075, 0.09, 14), A.s, 0, 0.97, 0).add(G.sph(0.084, 18, 14), A.s, 0, 1.055, 0, 0, 0, 0, 0.92, 1.12, 1).add(G.cone(0.02, 0.05, 6), A.s, 0, 1.05, 0.088, Math.PI / 2 - 0.4).add(G.cone(0.066, 0.17, 10), A.s2, 0, 0.955, 0.052, Math.PI - 0.22, 0, 0, 1, 1, 0.6).add(G.box(0.12, 0.018, 0.03), A.s2, 0, 1.092, 0.074);
        body.add(G.plate(Object.assign([[-0.09, 0], [-0.118, 0.12], [-0.075, 0.24], [0, 0.345], [0.075, 0.24], [0.118, 0.12], [0.09, 0]], { smooth: false }), 0.085, 0.022), A.s, 0, 1.12, 0).add(G.box(0.026, 0.24, 0.02), A.m, 0, 1.25, 0.068).add(G.box(0.13, 0.026, 0.02), A.m, 0, 1.27, 0.068).add(G.tor(0.1, 0.02, TAU, 22), A.m, 0, 1.125, 0, Math.PI / 2, 0, 0, 1.05, 0.72, 1).add(G.sph(0.022, 8, 6), A.m, 0, 1.49, 0);
        eyes(gl, 1.068, 0.078, 0.032, 0.013);
        const bell = s => G.tube([[0, 0, 0], [s * 0.05, -0.1, 0.04], [s * 0.05, -0.15, 0.13]], 0.058, 10);
        aR.add(bell(-1), A.s).add(G.sph(0.036, 10, 8), A.s2, -0.055, -0.15, 0.165).add(G.cyl(0.017, 0.017, 1.24, 10), A.m, -0.06, -0.15, 0.175).add(G.tor(0.075, 0.017, Math.PI * 1.55, 20), A.m, -0.06, 0.53, 0.175, 0, 0, -0.9); gl.staff = [-0.06, 0.53, 0.175];
        aL.add(bell(1), A.s).add(G.sph(0.036, 10, 8), A.s2, 0.04, -0.145, 0.165).add(G.box(0.13, 0.17, 0.045), A.cl, 0.0, -0.1, 0.19, -0.5, -0.15).add(G.box(0.1, 0.14, 0.05), A.m, 0.0, -0.1, 0.19, -0.5, -0.15);
        return { h: 1.5, r: 0.31, piv: [0, 0.66, 0], R: [-0.115, 0.87, 0], L: [0.115, 0.87, 0], base, body, aR, aL, gl, orb: [-0.06, 0.53, 0.175] };
      },
      q(A) {   // 퀸: 뾰족한 왕관·긴 드레스·쌍검
        const base = new Kit(), body = new Kit(), aR = new Kit(), aL = new Kit(), gl = new Kit(); plinth(base, A, 0.37);
        base.add(G.robe(0.15, 0.32, 0.8, 0.085, 17, 0.1, 0.95, 0, TAU, 2.1), A.s).add(G.robe(0.17, 0.338, 0.8, 0.095, 9, 0.05, 0.96, -0.5, 0.5, 2.1), A.cl).add(G.robe(0.17, 0.338, 0.8, 0.095, 9, 0.05, 0.96, Math.PI - 0.24, Math.PI + 0.24, 2.1), A.m);
        body.add(G.lathe([[0.088, 0.76], [0.082, 0.84], [0.11, 0.95], [0.135, 1.03], [0.115, 1.09], [0.05, 1.125], [0.04, 1.2]], 22), A.s, 0, 0, 0, 0, 0, 0, 1.12, 1, 0.82).add(G.tor(0.096, 0.017, TAU, 22), A.m, 0, 0.8, 0, Math.PI / 2, 0, 0, 1.08, 0.84, 1).add(G.plate([[0, 0.12], [0.06, 0.02], [0, -0.13], [-0.06, 0.02]], 0.01, 0.008), A.m, 0, 0.93, 0.105, 0.22);
        body.add(G.sph(0.082, 18, 14), A.s, 0, 1.245, 0.005, 0, 0, 0, 0.9, 1.14, 0.96).add(G.sph(0.1, 16, 12), A.d, 0, 1.262, -0.028, 0, 0, 0, 1, 1.05, 0.9).add(G.robe(0.86, 0.15, 1.27, 0.09, 13, 0.08, 0.8, Math.PI * 0.62, Math.PI * 1.38, 1), A.d, 0, 0, -0.012).add(G.robe(0.86, 0.143, 1.27, 0.085, 13, 0.08, 0.8, Math.PI * 1.38, Math.PI * 0.62, 1), A.d, 0, 0, -0.012).add(G.cone(0.014, 0.036, 6), A.s, 0, 1.24, 0.086, Math.PI / 2 - 0.5);
        [-1, 1].forEach(s => body.add(G.box(0.045, 0.01, 0.016), A.d, s * 0.032, 1.288, 0.077, 0, 0, s * 0.16));
        body.add(G.robe(1.31, 0.092, 1.37, 0.115, 8, 0, 0.95), A.m).add(G.tor(0.093, 0.013, TAU, 22), A.m, 0, 1.315, 0, Math.PI / 2); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, h = i === 0 ? 0.2 : 0.14; body.add(G.cone(0.021, h, 5), A.m, Math.sin(a) * 0.115, 1.36 + h / 2, Math.cos(a) * 0.112, Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.16).add(G.sph(0.016, 8, 6), A.bl, Math.sin(a) * (0.115 + h * 0.16), 1.365 + h, Math.cos(a) * (0.112 + h * 0.16)); }
        body.add(G.robe(1.04, 0.2, 1.2, 0.08, 15, 0.12, 0.7, Math.PI * 0.55, Math.PI * 1.45, 0.8), A.cl, 0, 0.03, -0.01).add(G.robe(1.04, 0.194, 1.2, 0.076, 15, 0.12, 0.7, Math.PI * 1.45, Math.PI * 0.55, 0.8), A.m, 0, 0.03, -0.01);
        eyes(gl, 1.262, 0.077, 0.031, 0.013);
        arm(aR, A, -1, -0.12, -0.24, 0.12, 0.032); sword(aR, A, -0.12, -0.24, 0.12, 0.46, 0.028, 0.3, 0.3);
        arm(aL, A, 1, 0.12, -0.24, 0.12, 0.032); sword(aL, A, 0.12, -0.24, 0.12, 0.46, 0.028, 0.3, -0.3);
        return { h: 1.55, r: 0.35, piv: [0, 0.8, 0], R: [-0.15, 1.045, 0], L: [0.15, 1.045, 0], base, body, aR, aL, gl };
      },
      k(A) {   // 킹: 수염·십자 왕관·큰 칼
        const base = new Kit(), body = new Kit(), aR = new Kit(), aL = new Kit(), gl = new Kit(); plinth(base, A, 0.39);
        base.add(G.robe(0.15, 0.265, 0.76, 0.135, 12, 0.07, 0.86, 0, TAU, 1.2), A.s).add(G.robe(0.17, 0.1, 0.74, 0.07, 6, 0.04, 0.4), A.cl, 0, 0, 0.16, -0.12); cape(base, A, 1.0, 0.16, 0.2, 0.34);
        torso(body, A, 0.68, 1.06, 0.195, 1.04); body.add(G.tor(0.15, 0.024, TAU, 24), A.m, 0, 0.75, 0, Math.PI / 2, 0, 0, 1.08, 0.82, 1).add(G.box(0.07, 0.07, 0.03), A.m, 0, 0.75, 0.135, 0, 0, Math.PI / 4);
        body.add(G.plate([[0, 0.12], [0.1, 0.07], [0.075, -0.06], [0, -0.13], [-0.075, -0.06], [-0.1, 0.07]], 0.02, 0.012), A.s2, 0, 0.93, 0.145, 0.05).add(G.box(0.024, 0.17, 0.02), A.m, 0, 0.93, 0.17).add(G.box(0.11, 0.024, 0.02), A.m, 0, 0.955, 0.17);
        body.add(G.robe(1.0, 0.26, 1.12, 0.09, 16, 0.08, 0.72, 0, TAU, 0.8), A.bl).add(G.sph(0.096, 18, 14), A.s, 0, 1.215, 0, 0, 0, 0, 0.94, 1.14, 1).add(G.cone(0.021, 0.055, 6), A.s, 0, 1.215, 0.1, Math.PI / 2 - 0.4).add(G.cone(0.092, 0.27, 12), A.s2, 0, 1.075, 0.062, Math.PI - 0.16, 0, 0, 1, 1, 0.6).add(G.robe(1.06, 0.12, 1.27, 0.1, 12, 0.06, 0.95, Math.PI * 0.5, Math.PI * 1.5, 1), A.s2, 0, 0, -0.008);
        [-1, 1].forEach(s => body.add(G.box(0.055, 0.02, 0.026), A.s2, s * 0.038, 1.262, 0.088, 0, 0, s * -0.12).add(G.sph(0.03, 8, 6), A.s2, s * 0.035, 1.17, 0.092, 0, 0, s * -0.5, 1.5, 0.6, 0.6));
        body.add(G.cyl(0.128, 0.108, 0.09, 24, true), A.m, 0, 1.33, 0).add(G.cyl(0.108, 0.124, 0.088, 24, true), A.d, 0, 1.33, 0, Math.PI, 0, 0, 0.97, 1, 0.97).add(G.tor(0.11, 0.016, TAU, 24), A.m, 0, 1.29, 0, Math.PI / 2).add(G.sph(0.112, 16, 10), A.cl, 0, 1.35, 0, 0, 0, 0, 1, 0.75, 1); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; body.add(G.box(0.042, 0.075, 0.018), A.m, Math.sin(a) * 0.128, 1.4, Math.cos(a) * 0.128, 0, a).add(G.sph(0.02, 8, 6), A.m, Math.sin(a) * 0.128, 1.445, Math.cos(a) * 0.128).add(G.sph(0.015, 8, 6), A.cl, Math.sin(a) * 0.124, 1.325, Math.cos(a) * 0.124); }
        body.add(G.box(0.034, 0.2, 0.03), A.m, 0, 1.54, 0).add(G.box(0.125, 0.034, 0.03), A.m, 0, 1.565, 0).add(G.sph(0.034, 10, 8), A.m, 0, 1.44, 0);
        eyes(gl, 1.232, 0.09, 0.037, 0.014);
        arm(aR, A, -1, 0.0, -0.22, 0.2, 0.05); sword(aR, A, 0.0, -0.21, 0.215, 0.58, 0.042, 0.2, 0.26);
        arm(aL, A, 1, 0.02, -0.25, 0.13, 0.05); aL.add(G.sph(0.062, 14, 10), A.m, 0.02, -0.19, 0.17).add(G.tor(0.063, 0.01, TAU, 18), A.bl, 0.02, -0.19, 0.17, Math.PI / 2).add(G.box(0.014, 0.055, 0.014), A.m, 0.02, -0.105, 0.17).add(G.box(0.04, 0.014, 0.014), A.m, 0.02, -0.105, 0.17);
        return { h: 1.68, r: 0.37, piv: [0, 0.74, 0], R: [-0.215, 1.0, 0], L: [0.215, 1.0, 0], base, body, aR, aL, gl };
      }
    };
    const CAP = { p: 8, r: 10, n: 10, b: 10, q: 9, k: 1 };
    const stoneM = {
      w: keep(new T.MeshStandardMaterial({ vertexColors: true, map: TEX.map, normalMap: TEX.nor, normalScale: new T.Vector2(0.55, 0.55), roughness: 0.52, metalness: 0.04, side: T.DoubleSide })),
      b: keep(new T.MeshStandardMaterial({ vertexColors: true, map: TEX.map, normalMap: TEX.nor, normalScale: new T.Vector2(0.55, 0.55), roughness: 0.44, metalness: 0.1, side: T.DoubleSide }))
    };
    const glowM = { w: keep(new T.MeshBasicMaterial({ color: lin(ARMY.w.glow).multiplyScalar(1.7), toneMapped: false })), b: keep(new T.MeshBasicMaterial({ color: lin(ARMY.b.glow).multiplyScalar(1.9), toneMapped: false })) };
    const KIND = {};   // 'wp' → { h, r, 부품별 InstancedMesh }
    for (const c of ['w', 'b']) for (const t of 'prnbqk') {
      const d = MODEL[t](ARMY[c]), K = KIND[c + t] = { h: d.h, r: d.r, R: d.R, L: d.L, piv: d.piv || [0, 0.17, 0], orb: d.orb, im: {}, geo: {} };
      for (const part of ['base', 'body', 'aR', 'aL', 'gl']) {
        if (!d[part]) continue; const g = d[part].geo(part === 'base' ? [0, 0.5, 0.5] : part === 'body' ? [0.2, d.h * 0.75, 0.68] : null); K.geo[part] = g;
        const im = new T.InstancedMesh(g, part === 'gl' ? glowM[c] : stoneM[c], CAP[t]); im.frustumCulled = false; im.count = 0; if (part !== 'gl') { im.castShadow = true; im.receiveShadow = true; } S.add(im); K.im[part] = im;
      }
    }

    /* ---------- 말 하나 (뼈대: 뿌리 → 몸통 → 두 팔) ---------- */
    let men = [];
    function man(p, sq) {
      const c = isW(p) ? 'w' : 'b', t = p.toLowerCase(), K = KIND[c + t], root = new T.Object3D(), body = new T.Object3D(), inner = new T.Object3D(), aR = new T.Object3D(), aL = new T.Object3D();
      root.add(body); body.position.fromArray(K.piv); body.add(inner); inner.position.set(-K.piv[0], -K.piv[1], -K.piv[2]); if (K.R) { inner.add(aR); aR.position.fromArray(K.R); inner.add(aL); aL.position.fromArray(K.L); }
      const m = { c, t, K, sq, root, body, inner, aR, aL, face: c === 'w' ? Math.PI : 0, dead: false, hide: false, sh: 0, ph: Math.random() * 9 };
      root.rotation.y = m.face; if (sq >= 0) root.position.set(PX(sq), 0, PZ(sq)); men.push(m); return m;
    }
    const at = sq => men.find(m => !m.dead && m.sq === sq);
    const ZERO = new T.Matrix4().makeScale(0, 0, 0), JIT = new T.Matrix4();
    function flush() {
      const n = {}; for (const k in KIND) n[k] = 0;
      for (const m of men) {
        const k = m.c + m.t, i = n[k]; if (i >= CAP[m.t]) continue; n[k]++; m.root.updateMatrixWorld(true);
        const I = m.K.im, z = m.hide; I.base.setMatrixAt(i, z ? ZERO : m.root.matrixWorld); I.body.setMatrixAt(i, z ? ZERO : m.inner.matrixWorld); I.gl.setMatrixAt(i, z || m.dead ? ZERO : m.inner.matrixWorld);
        if (I.aR) { I.aR.setMatrixAt(i, z ? ZERO : m.aR.matrixWorld); I.aL.setMatrixAt(i, z ? ZERO : m.aL.matrixWorld); }
      }
      for (const k in KIND) for (const q in KIND[k].im) { const im = KIND[k].im[q]; im.count = n[k]; im.instanceMatrix.needsUpdate = true; }
    }
    void JIT;
    // 잡힌 말은 판 옆에 부서진 작은 석상으로 쌓임 (몇 개 잡았는지 보임)
    const grave = { w: 0, b: 0 };
    function bury(m) {
      const i = grave[m.c]++, side = m.c === 'w' ? -1 : 1, col = i % 8, row = i >> 3, r = rng(i * 77 + (m.c === 'w' ? 1 : 2));
      m.dead = true; m.hide = false; m.sq = -1; m.root.position.set(side * (5.02 + row * 0.62), -0.13, (m.c === 'w' ? 1 : -1) * (3.4 - col * 0.84)); m.root.scale.setScalar(0.56);
      m.root.rotation.set((r() - 0.5) * 0.5, m.face + side * -0.9 + (r() - 0.5) * 0.7, side * -(0.16 + r() * 0.28)); m.aR.rotation.set(0.7 + r(), 0, 0); m.aL.rotation.set(0.4, 0, 0.3); m.body.rotation.set(0.12, 0, 0);
    }

    /* ---------- 체스판 ---------- */
    (() => {
      const lt = new Kit(), dk = new Kit(), fr = new Kit(), r = rng(31); lt.k = dk.k = 0.55; fr.k = 0.5;
      const tile = G.lathe([[0.705, -0.2], [0.705, -0.018], [0.68, 0], [0, 0]], 4); tile.rotateY(Math.PI / 4);
      const flat = tile.toNonIndexed(); flat.computeVertexNormals();
      for (let i = 0; i < 64; i++) { const d = (X(i) + Y(i)) % 2, k = d ? dk : lt, v = 0.86 + r() * 0.26, c = new T.Color(d ? '#2C3354' : '#C4B08A').multiplyScalar(v); k.add(flat, '#' + c.getHexString(), PX(i), -0.004 + (r() - 0.5) * 0.008, PZ(i), 0, 0, 0, 0.985, 1, 0.985); }
      const mk = (k, ro, me) => { const m = new T.Mesh(k.geo(), keep(new T.MeshStandardMaterial({ vertexColors: true, map: TEX.map, normalMap: TEX.nor, normalScale: new T.Vector2(0.35, 0.35), roughness: ro, metalness: me }))); m.receiveShadow = true; S.add(m); return m; };
      mk(lt, 0.42, 0.02); mk(dk, 0.3, 0.12);
      const B = 4.02, W = 0.56, col = '#4C4A5E';
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([x, z]) => fr.add(G.box(x ? W : 2 * (B + W), 0.24, x ? 2 * (B + W) : W), col, x * (B + W / 2), -0.1, z * (B + W / 2)).add(G.box(x ? 0.035 : 2 * B + 0.07, 0.03, x ? 2 * B + 0.07 : 0.035), '#E0A93A', x * (B + 0.03), 0.024, z * (B + 0.03)).add(G.box(x ? 0.03 : 2 * (B + W) - 0.08, 0.026, x ? 2 * (B + W) - 0.08 : 0.03), '#E0A93A', x * (B + W - 0.06), 0.022, z * (B + W - 0.06)));
      fr.add(G.box(2 * (B + W) + 2.9, 0.3, 2 * (B + W) + 0.7), '#3A3B52', 0, -0.35, 0).add(G.box(2 * (B + W) + 3.7, 0.3, 2 * (B + W) + 1.5), '#30314A', 0, -0.62, 0);
      for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1; fr.add(G.cyl(0.33, 0.36, 0.1, 8), '#5D5A72', sx * (B + W / 2), 0.05, sz * (B + W / 2)).add(G.sph(0.13, 14, 10), '#E0A93A', sx * (B + W / 2), 0.17, sz * (B + W / 2)); }
      mk(fr, 0.6, 0.06);
      // 좌표 글자 (금색 · 네 변 모두 그쪽에서 똑바로 보임)
      const lab = draw2(1024, 512, g => { g.clearRect(0, 0, 1024, 512); g.fillStyle = '#FFD977'; g.font = '700 92px Georgia, "Noto Serif KR", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 16; i++) g.fillText(i < 8 ? 'ABCDEFGH'[i] : String(i - 7), (i % 8) * 128 + 64, (i >> 3) * 128 + 66); });
      const pos = [], uv = [], put = (ch, x, z, a) => { const s = 0.2, u = (ch % 8) / 8, v = 1 - (ch >> 3) / 4, q = [[-s, -s, 0, 0], [-s, s, 0, 1], [s, s, 1, 1], [-s, -s, 0, 0], [s, s, 1, 1], [s, -s, 1, 0]], co = Math.cos(a), si = Math.sin(a); q.forEach(([px, pz, a1, b1]) => { pos.push(x + px * co + pz * si, 0.024, z - px * si + pz * co); uv.push(u + a1 / 8, v - b1 / 4); }); };
      for (let i = 0; i < 8; i++) { put(i, i - 3.5, 4.3, 0); put(i, i - 3.5, -4.3, Math.PI); put(8 + 7 - i, -4.3, i - 3.5, 0); put(8 + 7 - i, 4.3, i - 3.5, Math.PI); }
      const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); S.add(new T.Mesh(g, keep(new T.MeshBasicMaterial({ map: lab, transparent: true, depthWrite: false }))));
    })();

    /* ---------- 대연회장: 바닥·기둥·창·화로·떠 있는 촛불 ---------- */
    const flames = [];
    (() => {
      const st = new Kit(), r = rng(99); st.k = 0.28; const FY = -0.78;
      for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) { if (Math.abs(x) < 2.4 && Math.abs(z) < 2.2) continue; const v = 0.8 + r() * 0.4, c = new T.Color((x + z) & 1 ? '#34365A' : '#282B4A').multiplyScalar(v); st.add(G.box(1.96, 0.2, 1.96), '#' + c.getHexString(), x * 2, FY - 0.1 - r() * 0.03, z * 2); }
      const col = (x, z, H) => {   // 묶음 기둥
        st.add(G.cyl(0.95, 1.1, 0.5, 8), '#4B4A6B', x, FY + 0.25, z).add(G.cyl(0.62, 0.62, H, 12), '#454668', x, FY + H / 2, z); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; st.add(G.cyl(0.15, 0.15, H, 8), '#5A5A80', x + Math.sin(a) * 0.66, FY + H / 2, z + Math.cos(a) * 0.66); }
        st.add(G.cyl(1.15, 0.72, 0.7, 8), '#5A5A80', x, FY + H, z);
      };
      const P = 11.2; [-1, 1].forEach(s => { [-9.3, -3.1, 3.1, 9.3].forEach(z => col(s * P, z, 9)); [-6.2, 0, 6.2].forEach(x => col(x, s * 13.2, 9)); });
      const arch = (w, h, y) => { const p = [[-w, 0], [-w, h]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 3; p.push([w - 2 * w * Math.cos(a), h + 2 * w * Math.sin(a)]); } for (let i = 7; i >= 0; i--) { const a = i / 8 * Math.PI / 3; p.push([-w + 2 * w * Math.cos(a), h + 2 * w * Math.sin(a)]); } p.push([w, 0]); void y; return p; };
      // 벽과 뾰족 창 (달빛)
      const gl = draw2(256, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#BFE0FF'); q.addColorStop(0.5, '#5C8BE8'); q.addColorStop(1, '#24357F'); g.fillStyle = q; g.fillRect(0, 0, w, h); const pal = ['#FFD66B', '#FF7A6B', '#7BE0C8', '#B58CFF', '#8CC8FF']; const rr = rng(5); for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) if (rr() < 0.5) { g.globalAlpha = 0.3 + rr() * 0.35; g.fillStyle = pal[rr() * 5 | 0]; g.beginPath(); const cx = x * 43 + 21, cy = y * 32 + 16; g.moveTo(cx, cy - 16); g.lineTo(cx + 21, cy); g.lineTo(cx, cy + 16); g.lineTo(cx - 21, cy); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#0A0E24'; g.lineWidth = 5; for (let i = -16; i < 24; i++) { g.beginPath(); g.moveTo(i * 43, 0); g.lineTo(i * 43 + 344, 256 * 2); g.stroke(); g.beginPath(); g.moveTo(i * 43, 0); g.lineTo(i * 43 - 344, 256 * 2); g.stroke(); } g.lineWidth = 12; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); });
      const wm = keep(new T.MeshBasicMaterial({ map: gl, fog: false, color: lin('#A9B8E8') }));
      const win = (x, z, ry) => { const s = new T.Shape(arch(0.95, 3.2).map(p => new T.Vector2(p[0], p[1]))), g = keep(new T.ShapeGeometry(s)), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 1.9 + 0.5, u.getY(i) / 4.9); const m = new T.Mesh(g, wm); m.position.set(x, 1.7, z); m.rotation.y = ry; S.add(m); const f = G.plate(arch(1.15, 3.2), 0.3, 0.05); st.add(f, '#6A6A92', x - Math.sin(ry) * 0.24, 1.55, z - Math.cos(ry) * 0.24, 0, ry); };
      [[0, -16.6, 40, 0], [0, 16.6, 40, Math.PI], [-15.2, 0, 34, Math.PI / 2], [15.2, 0, 34, -Math.PI / 2]].forEach(([x, z, w, ry]) => { st.add(G.box(w, 14, 0.5), '#2B2D4E', x, FY + 7, z, 0, ry).add(G.box(w, 0.7, 0.9), '#454668', x, FY + 0.35, z, 0, ry); });
      [-9.2, -3.1, 3.1, 9.2].forEach(x => { win(x, -16.1, 0); win(x, 16.1, Math.PI); }); [-6.2, 0, 6.2].forEach(z => { win(-14.7, z, Math.PI / 2); win(14.7, z, -Math.PI / 2); });
      // 부서진 돌 더미 (지난 대결의 흔적)
      for (let i = 0; i < 70; i++) { const a = r() * TAU, d = 7.4 + r() * 3.2, s = 0.08 + r() * r() * 0.42; st.add(G.ico(s, 0), r() < 0.5 ? '#8A8199' : '#3C3F63', Math.sin(a) * d, FY + s * 0.4, Math.cos(a) * d, r() * 3, r() * 3, 0, 1, 0.7 + r() * 0.5, 1); }
      // 화로 넷
      [[-6.6, -5.6], [6.6, -5.6], [-6.6, 5.6], [6.6, 5.6]].forEach(([x, z]) => { st.add(G.lathe([[0.42, 0], [0.42, 0.1], [0.14, 0.22], [0.11, 0.95], [0.2, 1.05], [0.5, 1.3], [0.55, 1.42], [0.47, 1.42], [0.3, 1.3], [0, 1.27]], 10), '#8A6A3A', x, FY, z); for (let i = 0; i < 5; i++) flames.push([x + Math.sin(i * 1.26) * 0.2 * (i > 0), FY + 1.35, z + Math.cos(i * 1.26) * 0.2 * (i > 0), i ? 0.75 : 1.15, i * 1.7 + x]); });
      const h = new T.Mesh(st.geo(), keep(new T.MeshStandardMaterial({ vertexColors: true, map: TEX.map, normalMap: TEX.nor, roughness: 0.78, metalness: 0.05 }))); h.receiveShadow = true; S.add(h);
      // 떠 있는 촛불 (판 위 하늘은 비워 둠 → 말이 안 가려짐)
      const cd = new Kit(); cd.add(G.cyl(0.05, 0.055, 0.36, 8), '#FFF1CC', 0, 0, 0).add(G.cyl(0.02, 0.05, 0.03, 8), '#FFD98A', 0, 0.19, 0); const N = 64, im = new T.InstancedMesh(cd.geo(), keep(new T.MeshBasicMaterial({ vertexColors: true, color: lin('#FFD9A0') })), N), M = new T.Matrix4(); im.frustumCulled = false;
      for (let i = 0; i < N; i++) { let x, z; do { x = (r() - 0.5) * 26; z = (r() - 0.5) * 28; } while (Math.abs(x) < 6 && Math.abs(z) < 11.5); const y = 2.6 + r() * 3.6, s = 0.8 + r() * 0.6; M.makeScale(s, s, s).setPosition(x, y, z); im.setMatrixAt(i, M); flames.push([x, y + 0.2 * s, z, 0.26 * s, i * 2.3]); }
      S.add(im);
    })();
    const uT = { value: 0 };
    const flameM = keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: uT },
      vertexShader: 'attribute vec4 a;attribute float ph;varying vec2 v;varying float p;uniform float t;void main(){v=uv;p=ph;vec4 c=viewMatrix*vec4(a.xyz,1.);c.xy+=vec2(position.x*.62+(uv.y*uv.y)*sin(t*5.+ph)*.12,position.y+.42)*a.w*(1.+.1*sin(t*9.+ph*3.));gl_Position=projectionMatrix*c;}',
      fragmentShader: 'varying vec2 v;varying float p;uniform float t;void main(){vec2 q=vec2((v.x-.5)*2.,v.y);float w=.62*pow(1.-q.y,.7)*smoothstep(0.,.22,q.y+.05)+.02;w*=1.+.18*sin(t*11.+p+q.y*9.);float d=1.-smoothstep(0.,w,abs(q.x));float core=1.-smoothstep(0.,w*.55,abs(q.x));vec3 c=mix(vec3(1.,.28,.04),vec3(1.,.72,.25),core)*d+vec3(.9,.85,.6)*core*(1.-q.y)*.8;float halo=max(0.,1.-length((v-vec2(.5,.35))*2.));c+=vec3(1.,.45,.12)*halo*halo*.35;gl_FragColor=vec4(c*1.25,1.);}' }));
    (() => { const g = keep(new T.InstancedBufferGeometry()), b = new T.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(flames.flatMap(f => f.slice(0, 4))), 4)); g.setAttribute('ph', new T.InstancedBufferAttribute(new Float32Array(flames.map(f => f[4])), 1)); g.instanceCount = flames.length; const m = new T.Mesh(g, flameM); m.frustumCulled = false; m.renderOrder = 5; S.add(m); })();

    /* ---------- 빛 ---------- */
    S.add(new T.HemisphereLight(lin('#A9B9F5'), lin('#4A3A34'), 0.62));
    const key = new T.DirectionalLight(lin('#FFE3B8'), 2.1); key.position.set(-5, 10.5, 4.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -6.6, right: 6.6, top: 6.6, bottom: -6.6, near: 1, far: 26 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3; S.add(key);
    const rim = new T.DirectionalLight(lin('#7FA8FF'), 1.35); rim.position.set(6, 5, -8); S.add(rim);
    const fire = [[-6.4, 1.6, -5.2], [6.4, 1.6, -5.2], [-6.4, 1.6, 5.2], [6.4, 1.6, 5.2]].map(p => { const l = new T.PointLight(lin('#FF8A3A'), 2.4, 11, 1.6); l.position.fromArray(p); S.add(l); return l; });
    const boom = new T.PointLight(lin('#FFFFFF'), 0, 7, 1.6); S.add(boom);
    (() => {   // 돌에 비치는 은은한 반사 (작은 방을 한 번 찍어 씀)
      const e = new T.Scene(), add = (c, x, y, z, s) => { const m = new T.Mesh(new T.SphereGeometry(s, 10, 8), new T.MeshBasicMaterial({ color: lin(c) })); m.position.set(x, y, z); e.add(m); }; e.background = lin('#171B36'); add('#FFFFFF', -5, 8, 4, 2.4); add('#FF9A4A', -8, 0, -7, 2.2); add('#FF9A4A', 8, 0, 7, 2.2); add('#7FA8FF', 7, 5, -8, 3); add('#30355E', 0, -9, 0, 5);
      const pm = new T.PMREMGenerator(R), rt = pm.fromScene(e, 0.03); S.environment = rt.texture; trash.push(rt); pm.dispose(); [stoneM.w, stoneM.b].forEach((m, i) => { m.envMapIntensity = i ? 0.85 : 0.4; });
    })();

    /* ---------- 바닥 마법진 ---------- */
    const ring = (c1, c2, kind) => draw2(256, 256, g => {
      g.translate(128, 128); g.strokeStyle = c1; g.fillStyle = c1; g.shadowColor = c2; g.shadowBlur = 14;
      if (kind === 'sq') { g.lineWidth = 9; g.globalAlpha = 0.95; g.strokeRect(-112, -112, 224, 224); g.globalAlpha = 0.26; g.shadowBlur = 0; g.fillRect(-108, -108, 216, 216); return; }
      g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 108, 0, TAU); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 90, 0, TAU); g.stroke();
      if (kind === 'cap') { g.lineWidth = 9; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(74, 0); g.lineTo(122, 0); g.stroke(); } g.globalAlpha = 0.3; g.beginPath(); g.arc(0, 0, 90, 0, TAU); g.fill(); return; }
      g.lineWidth = 4; for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = i / 3 * TAU + k * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](Math.sin(a) * 88, Math.cos(a) * 88); } g.stroke(); }
      if (kind === 'dot') { g.globalAlpha = 0.85; g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill(); } g.globalAlpha = 0.2; g.beginPath(); g.arc(0, 0, 88, 0, TAU); g.fill();
    });
    const MK = {}; const mkM = (k, tex, op) => { MK[k] = { m: keep(new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: op || 1, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })), pool: [] }; };
    mkM('go', ring('#7CFFB0', '#00FF88', 'dot')); mkM('cap', ring('#FF6A55', '#FF2A00', 'cap')); mkM('sel', ring('#8FD8FF', '#2AA0FF', 'ring')); mkM('last', ring('#FFC24A', '#FF8A00', 'sq'), 0.7); mkM('chk', ring('#FF5A5A', '#FF0000', 'cap'));
    const plane = keep(new T.PlaneGeometry(1, 1)); plane.rotateX(-Math.PI / 2);
    let markK = '';
    function marks(u) {
      const k = JSON.stringify([u.sel, (u.targets || []).map(m => m.to + (m.cap ? 'x' : '')), u.last && [u.last.from, u.last.to], u.check]); if (k === markK) return; markK = k;
      const use = {}; const put = (kind, i, s) => { const P = MK[kind], n = use[kind] = (use[kind] || 0) + 1; let m = P.pool[n - 1]; if (!m) { m = new T.Mesh(plane, P.m); m.renderOrder = 2; P.pool.push(m); S.add(m); } m.visible = true; m.position.set(PX(i), kind === 'last' ? 0.012 : 0.02, PZ(i)); m.scale.setScalar(s); m.userData.spin = kind !== 'last'; };
      for (const q in MK) MK[q].pool.forEach(m => { m.visible = false; });
      if (u.last) { put('last', u.last.from, 0.96); put('last', u.last.to, 0.96); } if (u.check >= 0) put('chk', u.check, 1.12); if (u.sel >= 0) put('sel', u.sel, 1.06);
      const seen = {}; (u.targets || []).forEach(m => { if (seen[m.to]) return; seen[m.to] = 1; put(m.cap ? 'cap' : 'go', m.to, m.cap ? 1.12 : 0.72); }); chkSq = u.check;
    }
    let chkSq = -1;

    /* ---------- 알갱이 (먼지·불꽃) ---------- */
    function parts(N, add) {
      const g = keep(new T.BufferGeometry()), p = new Float32Array(N * 3), c = new Float32Array(N * 4), s = new Float32Array(N), L = []; let head = 0, live = 0;
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('c', new T.BufferAttribute(c, 4)); g.setAttribute('s', new T.BufferAttribute(s, 1));
      const m = new T.Points(g, keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { m: { value: softTex }, k: { value: 600 } }, vertexShader: 'attribute vec4 c;attribute float s;varying vec4 v;uniform float k;void main(){v=c;vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=min(256.,s*k/max(.9,-q.z));gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform sampler2D m;varying vec4 v;void main(){float a=texture2D(m,gl_PointCoord).a*v.a;if(a<.004)discard;gl_FragColor=vec4(pow(v.rgb,vec3(.4545)),a);}' }))); m.frustumCulled = false; m.renderOrder = add ? 7 : 6; m.visible = false; S.add(m);
      for (let i = 0; i < N; i++) L.push({ t: 1, d: 1 });
      return {
        mat: m.material,
        emit(x, y, z, vx, vy, vz, size, life, col, o2) { const q = L[head]; head = (head + 1) % N; Object.assign(q, { x, y, z, vx, vy, vz, size, d: life, t: 0, r: col.r, g: col.g, b: col.b, a: o2 && o2.a || 1, grow: o2 && o2.grow || 0, grav: o2 && o2.grav || 0, drag: o2 && o2.drag || 0 }); live = 1; },
        step(dt) { if (!live) return; live = 0; for (let i = 0; i < N; i++) { const q = L[i]; if (q.t >= q.d) { s[i] = 0; continue; } live = 1; q.t += dt; const f = Math.exp(-q.drag * dt); q.vx *= f; q.vy = q.vy * f - q.grav * dt; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.02 && q.grav) { q.y = 0.02; q.vy *= -0.4; } const k = clamp(q.t / q.d, 0, 1); p[i * 3] = q.x; p[i * 3 + 1] = q.y; p[i * 3 + 2] = q.z; c[i * 4] = q.r; c[i * 4 + 1] = q.g; c[i * 4 + 2] = q.b; c[i * 4 + 3] = q.a * (add ? 1 - k * k : Math.min(1, k * 8) * (1 - k)); s[i] = q.size * (1 + q.grow * k); } m.visible = !!live; g.attributes.position.needsUpdate = g.attributes.c.needsUpdate = g.attributes.s.needsUpdate = true; },
        clear() { L.forEach(q => { q.t = q.d; }); live = 1; }
      };
    }
    const dust = parts(420, false), spark = parts(420, true), rnd = (a, b) => a + Math.random() * (b - a);
    const DUST = { w: lin('#CDBf9F'), b: lin('#6E76A0'), f: lin('#A79C8E') }, SP = { fire: lin('#FFB347'), gold: lin('#FFE08A'), w: lin('#7FE3FF'), b: lin('#FF5A3A') };
    const puff = (x, y, z, n, col, pw, sz) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rnd(0.2, 1) * pw; dust.emit(x + Math.sin(a) * 0.15, y + rnd(0, 0.15), z + Math.cos(a) * 0.15, Math.sin(a) * v, rnd(0.1, 0.7) * pw * 0.6, Math.cos(a) * v, sz * rnd(0.7, 1.3), rnd(0.7, 1.5), col, { a: 0.42, grow: 2.2, drag: 2.6 }); } };
    const sparks = (x, y, z, n, col, pw, sz) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = rnd(-0.3, 1), v = rnd(0.4, 1) * pw; spark.emit(x, y, z, Math.sin(a) * v, e * v, Math.cos(a) * v, (sz || 0.07) * rnd(0.6, 1.4), rnd(0.25, 0.8), col, { grav: 4, drag: 0.8 }); } };
    // 떠다니는 먼지 빛
    const motes = (() => { const n = 130, g = keep(new T.BufferGeometry()), p = [], r = rng(3); for (let i = 0; i < n; i++) p.push((r() - 0.5) * 16, r() * 5, (r() - 0.5) * 16); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const m = new T.Points(g, keep(new T.PointsMaterial({ map: softTex, size: 0.06, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: lin('#FFD9A0'), opacity: 0.55 }))); S.add(m); return m; })();
    // 충격 고리 · 마법 빛줄기 · 칼 자국
    const waveM = keep(new T.MeshBasicMaterial({ map: ring('#FFF3C8', '#FFB347', 'ring'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 })), wave = new T.Mesh(plane, waveM); wave.visible = false; wave.position.y = 0.04; wave.renderOrder = 4; S.add(wave);
    const beamG = keep(new T.CylinderGeometry(0.5, 0.5, 1, 10, 1, true)); beamG.rotateX(Math.PI / 2); beamG.translate(0, 0, 0.5);
    const beamM = keep(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, side: T.DoubleSide, toneMapped: false })), beam = new T.Mesh(beamG, beamM); beam.visible = false; beam.renderOrder = 6; S.add(beam);
    const crackM = keep(new T.MeshBasicMaterial({ map: draw2(256, 256, g => { const r = rng(12); g.translate(128, 128); g.lineCap = 'round'; for (let i = 0; i < 11; i++) { let a = i / 11 * TAU + r() * 0.4, x = 0, y = 0, L = 60 + r() * 62, w = 7; for (let d = 0; d < L; d += 12) { const a2 = a + (r() - 0.5) * 1.1, nx = x + Math.cos(a2) * 13, ny = y + Math.sin(a2) * 13; g.strokeStyle = 'rgba(4,4,12,.92)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); if (r() < 0.35) { g.lineWidth = w * 0.5; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(a2 + 0.9) * 22, ny + Math.sin(a2 + 0.9) * 22); g.stroke(); } x = nx; y = ny; w = Math.max(1.4, w - 0.8); } } }), transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3 })), crack = new T.Mesh(plane, crackM); crack.visible = false; crack.renderOrder = 2; S.add(crack);
    function crackAt(x, z, s) { const g = gen; crack.visible = true; crack.position.set(x, 0.016, z); crack.rotation.y = Math.random() * 6; crack.scale.setScalar(s); crackM.opacity = 1; tween(4, (k, r) => { if (g === gen) crackM.opacity = Math.min(1, (1 - r) * 3); }, EZ.lin).then(() => { crack.visible = false; }); }
    const slashT = draw2(256, 256, g => { for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,255,255,${i / 40 * 0.16})`; g.lineWidth = 46 - i; g.beginPath(); g.arc(128, 128, 92 + i * 0.35, -0.2 + i * 0.018, 2.5 - i * 0.012); g.stroke(); } });
    const slashM = keep(new T.MeshBasicMaterial({ map: slashT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, side: T.DoubleSide, toneMapped: false })), slash = new T.Mesh(keep(new T.PlaneGeometry(1, 1)), slashM); slash.visible = false; slash.renderOrder = 6; S.add(slash);

    /* ---------- 산산이 부서지기: 석상 겉면을 조각으로 나눠 튀김 ---------- */
    const fragC = {}, bits = [];
    function frags(m) {
      const key = m.c + m.t; if (fragC[key]) return fragC[key]; const K = m.K, src = [], r = rng(key.charCodeAt(1));
      const push = (g, ox, oy, oz) => { if (!g) return; const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array, u = g.attributes.uv.array; for (let i = 0; i < p.length / 9; i++) src.push([p, n, c, u, i, ox, oy, oz]); };
      push(K.geo.base, 0, 0, 0); push(K.geo.body, 0, 0, 0); if (K.R) { push(K.geo.aR, K.R[0], K.R[1], K.R[2]); push(K.geo.aL, K.L[0], K.L[1], K.L[2]); }
      const N = m.t === 'p' ? 20 : 30, seeds = []; for (let i = 0; i < N; i++) { const s = src[r() * src.length | 0], j = s[4] * 9; seeds.push([s[0][j] + s[5], s[0][j + 1] + s[6], s[0][j + 2] + s[7]]); }
      const B = seeds.map(() => ({ p: [], n: [], c: [], u: [] }));
      for (const [p, n, c, u, i, ox, oy, oz] of src) { const j = i * 9, x = (p[j] + p[j + 3] + p[j + 6]) / 3 + ox, y = (p[j + 1] + p[j + 4] + p[j + 7]) / 3 + oy, z = (p[j + 2] + p[j + 5] + p[j + 8]) / 3 + oz; let b = 0, bd = 9; seeds.forEach((s, k) => { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2; if (d < bd) { bd = d; b = k; } }); const q = B[b]; for (let k = 0; k < 9; k += 3) { q.p.push(p[j + k] + ox, p[j + k + 1] + oy, p[j + k + 2] + oz); } for (let k = 0; k < 9; k++) { q.n.push(n[j + k]); q.c.push(c[j + k]); } for (let k = 0; k < 6; k++) q.u.push(u[i * 6 + k]); }
      return (fragC[key] = B.filter(q => q.p.length > 26).map(q => {
        const n = q.p.length / 3, ce = [0, 0, 0]; let rad = 0; for (let i = 0; i < q.p.length; i++) ce[i % 3] += q.p[i] / n; for (let i = 0; i < n; i++) { q.p[i * 3] -= ce[0]; q.p[i * 3 + 1] -= ce[1]; q.p[i * 3 + 2] -= ce[2]; rad += Math.hypot(q.p[i * 3], q.p[i * 3 + 1], q.p[i * 3 + 2]) / n; }
        // 속이 빈 껍데기로 보이지 않게 가운데에 돌덩이 하나
        const k = new Kit(); k.add(G.ico(rad * 0.8, 0), m.c === 'w' ? '#C9BEA6' : '#565E88', 0, 0, 0, r() * 3, r() * 3, 0, 1, 0.55 + r() * 0.4, 0.8); k.p.forEach(v => q.p.push(v)); k.n.forEach(v => q.n.push(v)); k.c.forEach(v => q.c.push(v)); k.uv.forEach(v => q.u.push(v));
        const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); return { g, ce: new V3(ce[0], ce[1], ce[2]), rad };
      }));
    }
    const rockG = keep(G.ico(1, 0));
    const rockK = {}; ['w', 'b'].forEach(c => { const k = new Kit(); k.add(G.ico(1, 0), ARMY[c].s2); rockK[c] = k.geo(); }); void rockG;
    function shatter(m, dir, pw, up) {
      const c = m.root.position, a = m.root.rotation.y, hd = m.K.h; m.hide = true; const F = frags(m);
      F.forEach(f => { const me = new T.Mesh(f.g, stoneM[m.c]); me.castShadow = true; const q = f.ce.clone().applyAxisAngle(new V3(0, 1, 0), a); me.position.copy(c).add(q); me.rotation.y = a; const s = rnd(0.55, 1.25) * (0.5 + f.ce.y / hd); S.add(me); bits.push({ me, v: new V3(q.x * 5 + dir.x * pw * s + rnd(-0.8, 0.8), rnd(0.6, 2.2) + up * s, q.z * 5 + dir.z * pw * s + rnd(-0.8, 0.8)), w: new V3(rnd(-9, 9), rnd(-6, 6), rnd(-9, 9)), r: f.rad * 0.6, t: 0, d: rnd(1.9, 2.9) }); });
      for (let i = 0; i < 22; i++) { const me = new T.Mesh(rockK[m.c], stoneM[m.c]), s = rnd(0.015, 0.055); me.scale.set(s, s * rnd(0.6, 1.2), s); me.position.set(c.x + rnd(-0.2, 0.2), rnd(0.2, hd), c.z + rnd(-0.2, 0.2)); S.add(me); bits.push({ me, v: new V3(rnd(-2, 2) + dir.x * pw * 1.2, rnd(1, 4), rnd(-2, 2) + dir.z * pw * 1.2), w: new V3(rnd(-12, 12), 0, rnd(-12, 12)), r: s, t: 0, d: rnd(1.4, 2.4) }); }
      puff(c.x, 0.15, c.z, 26, DUST[m.c], 2.3, 0.75); puff(c.x, hd * 0.6, c.z, 16, DUST[m.c], 1.5, 0.6); sparks(c.x, hd * 0.55, c.z, 70, SP.fire, 5.5, 0.04);
    }
    function stepBits(dt) {
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], p = b.me.position; b.t += dt; b.v.y -= 9.5 * dt; p.addScaledVector(b.v, dt); b.me.rotation.x += b.w.x * dt; b.me.rotation.y += b.w.y * dt; b.me.rotation.z += b.w.z * dt;
        const fl = Math.abs(p.x) < 4.58 && Math.abs(p.z) < 4.58 ? b.r * 0.6 : -0.2; if (p.y < fl && b.v.y < 0) { p.y = fl; b.v.y *= -0.32; b.v.x *= 0.62; b.v.z *= 0.62; b.w.multiplyScalar(0.55); if (b.v.y < 0.25) { b.v.y = 0; b.w.multiplyScalar(0.2); } }
        if (b.t > b.d) { const k = (b.t - b.d) / 0.5; if (k >= 1) { S.remove(b.me); bits.splice(i, 1); } else { p.y -= k * 0.05; b.me.scale.multiplyScalar(1 - k * 0.25); } } }
    }

    /* ---------- 시간표 (연출) ---------- */
    let gen = 0, speed = 1, slow = 1, fast = false; const tw = [];
    const tween = (d, fn, ez) => new Promise(res => { tw.push({ t: 0, d: Math.max(d, 0.0001), fn, ez: ez || EZ.io, res, g: gen }); });
    const wait = d => tween(d, () => {});
    function stepTw(dt) { for (let i = 0; i < tw.length; i++) { const q = tw[i]; if (q.done) continue; q.t += dt; const k = Math.min(1, q.t / q.d); q.fn(q.ez(k), k); if (k >= 1) { q.done = true; q.res(); } } for (let i = tw.length - 1; i >= 0; i--) if (tw[i].done) tw.splice(i, 1); }

    /* ---------- 카메라 ---------- */
    const C = { pos: new V3(0, 9, 9), look: new V3(), fov: 38, az: 0, el: 0.9, k: 5, shot: null, shake: 0, hit: 0, cine: 0, idle: false, side: 0, dist: 11, fit: 1, lz: 0.2 };
    const VIEW = { far: [0, 0.88], top: [0, 1.5], low: [0, 0.5], side: [0.62, 0.72] };
    const homeAz = () => (C.side ? Math.PI : 0) + C.az;
    const tmpC = new T.PerspectiveCamera(38, o.w / o.h, 0.1, 80), tv = new V3();
    function homePos(d, out) { const a = homeAz(), e = C.el; return out.set(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d); }
    function refit() {   // 판 전체와 맨 뒤 말 머리까지 화면에 딱 들어오는 거리
      let lo = 6, hi = 30; const chk = d => { homePos(d, tmpC.position); const a = homeAz(); tmpC.lookAt(Math.sin(a) * C.lz, 0, Math.cos(a) * C.lz); tmpC.updateMatrixWorld(); tmpC.matrixWorldInverse.copy(tmpC.matrixWorld).invert(); for (const x of [-4.62, 4.62]) for (const z of [-4.62, 4.62]) for (const y of [-0.1, 1.25]) { tv.set(x * (y > 1 ? 0.84 : 1), y, z * (y > 1 ? 0.84 : 1)).project(tmpC); if (Math.abs(tv.x) > 0.965 * C.fit || tv.y > 0.965 || tv.y < -0.975) return false; } return true; };
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (chk(m)) hi = m; else lo = m; } C.dist = hi;
    }
    const goal = { pos: new V3(), look: new V3(), fov: 38 };
    function stepCam(dt, now) {
      if (C.shot) { goal.pos.copy(C.shot.pos); goal.look.copy(C.shot.look); goal.fov = C.shot.fov || 40; if (C.shot.track) goal.look.add(C.shot.track()); }
      else if (C.idle) { const a = homeAz() + now * 0.00009; goal.pos.set(Math.sin(a) * 9.2, 4.6 + Math.sin(now * 0.0002) * 0.8, Math.cos(a) * 9.2); goal.look.set(0, 0.2, 0); goal.fov = 42; }
      else { homePos(C.dist, goal.pos); const a = homeAz(); goal.look.set(Math.sin(a) * C.lz, 0, Math.cos(a) * C.lz); goal.fov = 38; }
      const k = 1 - Math.exp(-(C.shot ? C.shot.k || 7 : C.k) * dt); C.pos.lerp(goal.pos, k); C.look.lerp(goal.look, k); C.fov += (goal.fov - C.fov) * k;
      C.shake *= Math.exp(-5.5 * dt); C.hit *= Math.exp(-9 * dt); camera.position.copy(C.pos); if (C.shake > 0.002) { camera.position.x += Math.sin(now * 0.071) * C.shake; camera.position.y += Math.sin(now * 0.093 + 1) * C.shake; camera.position.z += Math.sin(now * 0.083 + 2) * C.shake; }
      camera.lookAt(C.look); if (Math.abs(camera.fov - C.fov) > 0.01) { camera.fov = C.fov; camera.updateProjectionMatrix(); }
      C.cine += ((C.shot ? 1 : 0) - C.cine) * (1 - Math.exp(-7 * dt));
    }
    const snapCam = () => { const s = C.shot; C.shot = null; const d = C.k; C.k = 1e6; stepCam(1, 0); C.k = d; C.shot = s; C.cine = 0; };
    // 싸움 장면을 가장 덜 가리는 자리 고르기 (사이에 선 말이 적은 쪽)
    function bestShot(mid, dir, A, B, dist, h) {
      const base = Math.atan2(dir.x, dir.z), home = new V3(); homePos(1, home); let best = null;
      for (const s of [-1, 1]) for (const off of [0.95, 1.25, 1.6, 1.95]) for (const up of [h, h + 0.55]) { const a = base + s * off, p = new V3(mid.x + Math.sin(a) * dist, up, mid.z + Math.cos(a) * dist); let sc = Math.abs(off - 1.25) * 0.5 + (up > h ? 0.8 : 0) - (Math.sin(a) * home.x + Math.cos(a) * home.z) * 0.9; for (const m of men) { if (m.dead || m === A || m === B) continue; if (blocks(p, mid, m)) sc += 1.2; } if (!best || sc < best.sc) best = { sc, p }; }
      return best.p;
    }
    function blocks(p, mid, m) { const q = m.root.position, dx = mid.x - p.x, dz = mid.z - p.z, L2 = dx * dx + dz * dz, t = ((q.x - p.x) * dx + (q.z - p.z) * dz) / L2; if (t < -0.25 || t > 0.86) return false; const cx = p.x + dx * t - q.x, cz = p.z + dz * t - q.z; return Math.hypot(cx, cz) < 0.62 && mix(p.y, mid.y, t) < m.K.h + 0.35; }
    let ghost = [];
    const hideBlockers = (p, mid, A, B) => { for (const m of men) if (!m.dead && m !== A && m !== B && !m.hide && blocks(p, mid, m)) { m.hide = true; ghost.push(m); } };
    const showAll = () => { ghost.forEach(m => { m.hide = false; }); ghost = []; };

    /* ---------- 움직임 ---------- */
    const rotTo = (m, a, d) => { const a0 = m.root.rotation.y; let da = (a - a0) % TAU; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; return tween(d, k => { m.root.rotation.y = a0 + da * k; }); };
    function slideTo(m, x, z, d, ez) { const p = m.root.position, x0 = p.x, z0 = p.z, L = Math.hypot(x - x0, z - z0); let acc = 0, lx = x0, lz = z0; SFX.play('grind', d * 0.9); return tween(d, (k, r) => { p.x = mix(x0, x, k); p.z = mix(z0, z, k); m.body.rotation.x = Math.sin(r * Math.PI) * 0.07 * Math.min(1, L); acc += Math.hypot(p.x - lx, p.z - lz); lx = p.x; lz = p.z; while (acc > 0.16) { acc -= 0.16; dust.emit(p.x + rnd(-0.2, 0.2), 0.05, p.z + rnd(-0.2, 0.2), rnd(-0.3, 0.3), rnd(0.1, 0.35), rnd(-0.3, 0.3), rnd(0.25, 0.45), rnd(0.6, 1.1), DUST.f, { a: 0.3, grow: 1.8, drag: 2 }); } }, ez); }
    function leapTo(m, x, z, d, H) { const p = m.root.position, x0 = p.x, z0 = p.z; SFX.play('leap'); return tween(d, (k, r) => { p.x = mix(x0, x, k); p.z = mix(z0, z, k); p.y = Math.sin(r * Math.PI) * H; m.body.rotation.x = -Math.cos(r * Math.PI) * 0.4; }, EZ.lin).then(() => { p.y = 0; m.body.rotation.x = 0; SFX.play('thud'); C.shake = Math.max(C.shake, 0.05); puff(x, 0.05, z, 12, DUST.f, 1.4, 0.4); }); }
    const pose = (m, d, P, ez) => { const a = { R: m.aR.rotation.clone(), L: m.aL.rotation.clone(), B: m.body.rotation.clone() }; return tween(d, k => { for (const q of ['R', 'L', 'B']) if (P[q]) { const n = q === 'R' ? m.aR : q === 'L' ? m.aL : m.body, s = a[q], g = P[q]; n.rotation.set(mix(s.x, g[0], k), mix(s.y, g[1] || 0, k), mix(s.z, g[2] || 0, k)); } }, ez); };
    const ZP = { R: [0, 0, 0], L: [0, 0, 0], B: [0, 0, 0] };
    function flash(x, y, z, col, I) { boom.position.set(x, y, z); boom.color.copy(col); boom.intensity = I; tween(0.55, k => { boom.intensity = I * (1 - k); }, EZ.out); }
    function shock(x, z, s) { wave.visible = true; wave.position.set(x, 0.04, z); tween(0.55, k => { wave.scale.setScalar(0.4 + s * k); waveM.opacity = 1 - k; }, EZ.out).then(() => { wave.visible = false; }); }
    function cut(p, ry, rz, s, col) { slash.visible = true; slash.position.copy(p); slash.rotation.set(0, ry, rz, 'YXZ'); slashM.color.copy(col); tween(0.24, k => { slashM.opacity = 1 - k; slash.scale.setScalar(s * (0.8 + k * 0.5)); }, EZ.out).then(() => { slash.visible = false; }); }
    async function impact(V, dir, pw, up) { const p = V.root.position; SFX.play('smash'); flash(p.x - dir.x * 0.3, 0.9, p.z - dir.z * 0.3, SP.fire, 16); shock(p.x, p.z, 2.6); crackAt(p.x, p.z, 1.9); shatter(V, dir, pw, up); C.shake = 0.26; C.hit = 1; slow = 0.16; await wait(0.11); slow = 0.45; await wait(0.12); slow = 1; }

    /* 말마다 다른 공격. A = 공격 · V = 맞는 말 · dir = 방향 · 끝나면 V 는 부서져 있음 */
    const ATK = {
      async p(A, V, d, ry) { SFX.play('draw'); await pose(A, 0.3, { R: [-2.5, 0, -0.35], L: [-0.35, 0, 0], B: [-0.2, 0.35, 0] }, EZ.out); SFX.play('whoosh'); cut(new V3(V.root.position.x - d.x * 0.34, 0.72, V.root.position.z - d.z * 0.34), ry, 0.7, 1.3, SP.gold); await pose(A, 0.13, { R: [0.35, 0, 0.35], B: [0.34, -0.35, 0] }, EZ.in); SFX.play('clang'); await impact(V, d, 2.6, 1.0); },
      async n(A, V, d) {   // 앞발을 들고 울부짖은 뒤 내리찍음
        SFX.play('neigh'); await pose(A, 0.42, { B: [-0.78, 0, 0], R: [-0.5, 0, -0.2] }, EZ.out); await wait(0.14); const p = A.root.position, x = p.x, z = p.z; SFX.play('whoosh'); tween(0.17, k => { p.x = x + d.x * 0.3 * k; p.z = z + d.z * 0.3 * k; }, EZ.in); await pose(A, 0.17, { B: [0.26, 0, 0], R: [1.15, 0, 0] }, EZ.in); SFX.play('clang'); await impact(V, d, 4.6, 0.7); },
      async b(A, V, d) {   // 지팡이에 마법을 모아 쏨
        const col = SP[A.c], tip = new V3(); SFX.play('charge'); const go = pose(A, 0.5, { R: [-0.55, 0, 0.12], B: [-0.1, 0, 0] }, EZ.out);
        await tween(0.55, k => { A.root.updateMatrixWorld(true); tip.fromArray(A.K.orb).applyMatrix4(A.aR.matrixWorld); for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, r = 0.42 * (1.1 - k), e = rnd(-1, 1); spark.emit(tip.x + Math.sin(a) * r, tip.y + e * r, tip.z + Math.cos(a) * r, -Math.sin(a) * r * 4, -e * r * 4, -Math.cos(a) * r * 4, 0.09, 0.24, col); } spark.emit(tip.x, tip.y, tip.z, 0, 0, 0, 0.25 + k * 0.55, 0.06, col); boom.position.copy(tip); boom.color.copy(col); boom.intensity = k * 6; }, EZ.in); await go;
        await pose(A, 0.1, { R: [0.5, 0, 0], B: [0.12, 0, 0] }, EZ.in); A.root.updateMatrixWorld(true); tip.fromArray(A.K.orb).applyMatrix4(A.aR.matrixWorld); const e = V.root.position.clone(); e.y = V.K.h * 0.6;
        SFX.play('zap'); beam.visible = true; beam.position.copy(tip); beam.lookAt(e); beamM.color.copy(col).multiplyScalar(2.2); const L = tip.distanceTo(e); for (let i = 0; i < 26; i++) { const k = i / 26; spark.emit(mix(tip.x, e.x, k), mix(tip.y, e.y, k), mix(tip.z, e.z, k), rnd(-0.7, 0.7), rnd(-0.7, 0.7), rnd(-0.7, 0.7), 0.13, rnd(0.2, 0.5), col); }
        tween(0.3, k => { beamM.opacity = 1 - k; beam.scale.set(0.2 * (1 - k * 0.7), 0.2 * (1 - k * 0.7), L); }, EZ.out).then(() => { beam.visible = false; }); sparks(e.x, e.y, e.z, 40, col, 4, 0.11); await impact(V, d, 3.4, 1.6);
      },
      async r(A, V, d) {   // 하늘로 솟았다가 위에서 내리찍음
        const p = A.root.position, x = p.x, z = p.z; SFX.play('grind', 0.4); let q = 0; await tween(0.28, (k, r) => { p.x = x + Math.sin(r * 60) * 0.02; q = r; }); void q; SFX.play('leap'); puff(x, 0.05, z, 14, DUST.f, 1.6, 0.45);
        await tween(0.42, k => { p.y = 1.55 * k; p.x = mix(x, V.root.position.x - d.x * 0.12, k); p.z = mix(z, V.root.position.z - d.z * 0.12, k); A.body.rotation.y = k * Math.PI * 2; }, EZ.out); A.body.rotation.y = 0; await wait(0.1); SFX.play('whoosh');
        await tween(0.13, k => { p.y = mix(1.55, V.K.h * 0.55, k); }, EZ.in); const im = impact(V, d, 1.2, 0.4); C.shake = 0.34; await tween(0.05, k => { p.y = V.K.h * 0.55 * (1 - k); }, EZ.in); SFX.play('thud'); shock(p.x, p.z, 4); await im;
      },
      async q(A, V, d, ry) {   // 쌍검을 펼치고 회전 베기 두 번
        SFX.play('draw'); await pose(A, 0.3, { R: [-1.3, 0, -1.15], L: [-1.3, 0, 1.15], B: [-0.1, 0, 0] }, EZ.out); const a = A.root.rotation.y, p = A.root.position, x = p.x, z = p.z, vp = V.root.position; SFX.play('whoosh');
        tween(0.36, k => { A.root.rotation.y = a + TAU * k; p.x = x + d.x * 0.22 * k; p.z = z + d.z * 0.22 * k; }, EZ.io); await wait(0.13); cut(new V3(vp.x - d.x * 0.3, 0.95, vp.z - d.z * 0.3), ry, 0.35, 1.7, SP[A.c]); SFX.play('clang'); sparks(vp.x - d.x * 0.25, 0.95, vp.z - d.z * 0.25, 22, SP.gold, 4); V.body.rotation.set(0.12, 0, 0.16); C.shake = 0.08; await wait(0.17); SFX.play('whoosh'); cut(new V3(vp.x - d.x * 0.3, 0.8, vp.z - d.z * 0.3), ry, 2.6, 1.9, SP[A.c]); await pose(A, 0.12, { R: [0.5, 0, 0.7], L: [0.5, 0, -0.7], B: [0.26, 0, 0] }, EZ.in); A.root.rotation.y = a; SFX.play('clang'); await impact(V, d, 3.8, 1.3);
      },
      async k(A, V, d, ry) {   // 큰 칼을 머리 위로 들어 내려찍음
        SFX.play('draw'); await pose(A, 0.46, { R: [-2.75, 0, 0.1], L: [-0.5, 0, 0.35], B: [-0.26, 0, 0] }, EZ.out); await wait(0.12); SFX.play('whoosh'); cut(new V3(V.root.position.x - d.x * 0.36, 0.95, V.root.position.z - d.z * 0.36), ry + Math.PI / 2, 0.9, 2.1, SP.gold); await pose(A, 0.12, { R: [0.7, 0, 0.05], B: [0.4, 0, 0] }, EZ.in); SFX.play('clang'); await impact(V, d, 3.6, 0.8);
      }
    };

    async function fight(A, V, tx, tz, short) {
      const g = gen, p = A.root.position, vp = V.root.position, dir = new V3(vp.x - p.x, 0, vp.z - p.z), L = dir.length(); dir.normalize(); const ry = Math.atan2(dir.x, dir.z), reach = A.t === 'b' ? 1.25 : A.t === 'r' ? 1.0 : A.t === 'n' ? 0.86 : A.t === 'k' ? 0.86 : 0.8;
      const sx = vp.x - dir.x * reach, sz = vp.z - dir.z * reach, big = A.t === 'r' ? 2.35 : Math.max(A.K.h, V.K.h), mid = new V3((sx + vp.x) / 2, big * 0.5, (sz + vp.z) / 2), far = L > reach + 0.25;
      if (!short) { const back = new V3(p.x - dir.x * 1.9 + dir.z * 0.55, Math.max(1.7, A.K.h + 0.55), p.z - dir.z * 1.9 - dir.x * 0.55); C.shot = { pos: back, look: vp.clone().setY(0.55), fov: 46, k: 5.5 }; hideBlockers(back, p.clone().setY(0.7), A, V); }
      SFX.play('grind', 0.25); await Promise.all([rotTo(A, ry, short ? 0.16 : 0.34), rotTo(V, ry + Math.PI, short ? 0.16 : 0.34)]); if (g !== gen) return;
      if (far) { const d = clamp(L * 0.13, 0.28, 0.75); if (!short) { const s = C.shot, p0 = s.pos.clone(), mvv = new V3(sx - p.x, 0, sz - p.z); tween(d, k => { s.pos.copy(p0).addScaledVector(mvv, k * 0.75); }); } await (A.t === 'n' ? leapTo(A, sx, sz, d + 0.12, 0.55) : slideTo(A, sx, sz, d)); if (g !== gen) return; }
      else if (L < reach - 0.02) { await slideTo(A, sx, sz, 0.16); if (g !== gen) return; }
      if (!short) { showAll(); const c = bestShot(mid, dir, A, V, 1.25 + big * 1.08, 0.85 + big * 0.18); C.shot = { pos: c, look: mid, fov: 44, k: 9 }; hideBlockers(c, mid, A, V); const s = C.shot, p1 = c.clone(); tween(2.4, k => { s.pos.lerpVectors(p1, mid, k * 0.16).setY(p1.y - k * 0.12); }, EZ.lin); await wait(0.14); if (g !== gen) return; }
      await ATK[A.t](A, V, dir, ry); if (g !== gen) return;
      if (!short) { await wait(0.42); if (g !== gen) return; }
      void tx; void tz;
    }

    /* 수 한 번: 잡으면 싸움 → 그 칸으로 · 아니면 돌 끄는 소리와 함께 미끄러짐 (나이트는 뛰어넘음) */
    let queue = Promise.resolve();
    async function doMove(m, before, after, onPlace) {
      const g = gen, A = at(m.from); if (!A) { onPlace && onPlace(); sync(after); return; }
      fast = false; const tx = PX(m.to), tz = PZ(m.to), vs = before[m.to] ? m.to : m.flag === 'ep' ? m.to + (A.c === 'w' ? 8 : -8) : -1, V = vs >= 0 ? at(vs) : null;
      if (V) { await fight(A, V, tx, tz, API.short); if (g !== gen) return; bury(V); }
      const L = Math.hypot(tx - A.root.position.x, tz - A.root.position.z), ang = Math.atan2(tx - A.root.position.x, tz - A.root.position.z);
      if (V) pose(A, 0.35, ZP); else { tween(0.12, () => {}); await rotTo(A, A.t === 'n' || L < 0.1 ? A.root.rotation.y : A.face + clamp(((ang - A.face + Math.PI * 3) % TAU) - Math.PI, -0.35, 0.35), 0.1); if (g !== gen) return; }
      const d = V ? 0.32 : clamp(0.3 + L * 0.085, 0.36, 0.9); if (A.t === 'n' && !V) { const rk = pose(A, 0.12, { B: [-0.3, 0, 0] }); await rk; if (g !== gen) return; await leapTo(A, tx, tz, d + 0.12, 1.55); } else await slideTo(A, tx, tz, d); if (g !== gen) return;
      if (!V && A.t !== 'n') { SFX.play('thud'); puff(tx, 0.04, tz, 6, DUST.f, 0.8, 0.3); }
      showAll(); C.shot = null; A.sq = m.to; if (m.flag === 'castle') { const r = Y(m.to), k = X(m.to) === 6, K = at(r * 8 + (k ? 7 : 0)), to = r * 8 + (k ? 5 : 3); if (K) { K.sq = to; onPlace && onPlace(); onPlace = null; await leapTo(K, PX(to), PZ(to), 0.6, 1.3); if (g !== gen) return; } }
      if (m.promo) { C.shot = { pos: new V3(tx + 1.2, 1.7, tz + (A.c === 'w' ? 2.6 : -2.6)), look: new V3(tx, 0.7, tz), fov: 42, k: 6 }; SFX.play('grow'); const col = SP[A.c]; await tween(0.6, k => { A.root.scale.setScalar(1 - k * 0.92); A.root.rotation.y = A.face + k * TAU * 1.5; for (let i = 0; i < 3; i++) { const a = Math.random() * TAU; spark.emit(tx + Math.sin(a) * 0.4, rnd(0, 0.3), tz + Math.cos(a) * 0.4, 0, rnd(1, 2.6), 0, 0.12, 0.6, col); } }, EZ.in); if (g !== gen) return; men.splice(men.indexOf(A), 1); const N = man(after[m.to], m.to); flash(tx, 1, tz, col, 14); shock(tx, tz, 2.4); sparks(tx, 0.7, tz, 40, col, 4, 0.1); await tween(0.5, k => { N.root.scale.setScalar(Math.max(0.05, k)); }, EZ.back); if (g !== gen) return; await wait(0.35); if (g !== gen) return; C.shot = null; }
      else rotTo(A, A.face, 0.3);
      onPlace && onPlace(); await wait(0.12); if (g !== gen) return; sync(after);
    }
    function sync(b) {   // 판과 석상이 어긋났으면 바로잡음 (같으면 아무 일 없음)
      const live = men.filter(m => !m.dead); let bad = live.length !== b.filter(Boolean).length; for (const m of live) { const p = b[m.sq]; if (!p || p.toLowerCase() !== m.t || (isW(p) ? 'w' : 'b') !== m.c) bad = true; }
      if (bad) { reset(b); return; } for (const m of live) { m.root.position.set(PX(m.sq), 0, PZ(m.sq)); m.root.scale.setScalar(1); m.hide = false; } ghost = [];
    }
    function reset(b) {
      gen++; tw.length = 0; slow = 1; fast = false; C.shot = null; C.shake = 0; boom.intensity = 0; [beam, slash, wave, crack].forEach(x => { x.visible = false; }); bits.forEach(x => S.remove(x.me)); bits.length = 0; dust.clear(); spark.clear(); men = []; grave.w = grave.b = 0; ghost = []; queue = Promise.resolve();
      b.forEach((p, i) => { if (p) man(p, i); });
      // 없는 말 = 이미 잡힌 말 (중간부터 다시 놓을 때)
      const full = { p: 8, r: 2, n: 2, b: 2, q: 1, k: 1 }; for (const c of ['w', 'b']) { let extra = 0; const n = {}; men.forEach(m => { if (m.c === c && !m.dead) n[m.t] = (n[m.t] || 0) + 1; }); 'qrbn'.split('').forEach(t => { extra += Math.max(0, (n[t] || 0) - full[t]); }); for (const t of 'qrbnp') { let miss = full[t] - (n[t] || 0) - (t === 'p' ? extra : 0); while (miss-- > 0) bury(man(c === 'w' ? t.toUpperCase() : t, -1)); } }
    }
    async function finale(lose) {   // 체크메이트: 진 왕이 칼을 떨구고 무너짐 · 이긴 편은 무기를 들어 올림
      const g = gen, K = men.find(m => !m.dead && m.t === 'k' && m.c === lose); if (!K) { await wait(0.3); return; }
      const p = K.root.position, home = new V3(); homePos(1, home); const f = Math.hypot(home.x, home.z) || 1, c = new V3(p.x + home.x / f * 2.5 + 0.7, 1.75, p.z + home.z / f * 2.5); C.shot = { pos: c, look: new V3(p.x, 0.85, p.z), fov: 42, k: 4.5 }; hideBlockers(c, new V3(p.x, 0.85, p.z), K, K); SFX.play('check');
      await rotTo(K, Math.atan2(home.x, home.z), 0.55); if (g !== gen) return; pose(K, 0.5, { B: [0.42, 0, 0], L: [0.5, 0, 0.2] }); await pose(K, 0.5, { R: [1.1, 0, -0.5] }, EZ.in); if (g !== gen) return; SFX.play('clang'); await wait(0.25); if (g !== gen) return;
      SFX.play('smash'); flash(p.x, 1, p.z, SP[lose], 18); shock(p.x, p.z, 4.5); shatter(K, new V3(0, 0, 0), 0.5, 2.6); C.shake = 0.26; slow = 0.3; await wait(0.2); slow = 1; if (g !== gen) return;
      SFX.play('win'); showAll(); C.shot = { pos: homePos(8.4, new V3()).setY(4.4), look: new V3(0, 0.4, 0), fov: 44, k: 2.2 }; const W = men.filter(m => !m.dead && m.c !== lose); W.forEach((m, i) => { setTimeout(() => { if (g === gen) pose(m, 0.4, { R: [-2.6, 0, 0], B: [-0.12, 0, 0] }, EZ.back); }, i * 25); }); for (let i = 0; i < 5; i++) { sparks(rnd(-3, 3), rnd(2, 3.4), rnd(-3, 3), 34, i % 2 ? SP.gold : SP[lose === 'w' ? 'b' : 'w'], 3.4, 0.12); await wait(0.24); if (g !== gen) return; }
    }

    /* ---------- 고르기: 석상(원통) 먼저, 없으면 바닥 칸 ---------- */
    const ray = new T.Raycaster(), v2 = new T.Vector2();
    function pick(x, y) {
      v2.set(x / o.w * 2 - 1, 1 - y / o.h * 2); camera.updateMatrixWorld(); ray.setFromCamera(v2, camera); const O = ray.ray.origin, D = ray.ray.direction; let best = -1, bt = 1e9;
      for (const m of men) { if (m.dead || m.hide) continue; const p = m.root.position, r = m.K.r * 0.8, ox = O.x - p.x, oz = O.z - p.z, a = D.x * D.x + D.z * D.z, b = ox * D.x + oz * D.z, c = ox * ox + oz * oz - r * r, q = b * b - a * c; if (q < 0 || a < 1e-9) continue; const t0 = (-b - Math.sqrt(q)) / a, t1 = (-b + Math.sqrt(q)) / a, ya = O.y + D.y * t0, yb = O.y + D.y * t1, H = m.K.h * 0.92; if (Math.max(ya, yb) < 0 || Math.min(ya, yb) > H) continue; const t = ya > H ? (H - O.y) / D.y : t0; if (t > 0 && t < bt) { bt = t; best = m.sq; } }
      const t = -O.y / D.y, gx = Math.floor(O.x + D.x * t + 4), gz = Math.floor(O.z + D.z * t + 4), floor = t > 0 && gx >= 0 && gx < 8 && gz >= 0 && gz < 8 ? gz * 8 + gx : -1;
      return { man: best, floor };
    }

    /* ---------- 화면 크기·빠르기 ---------- */
    const Qv = { lv: 0, px: 1, t: 0, n: 0, acc: 0 };
    function size() { const w = Math.min(1400, Math.round((o.px || o.w) * [1, 0.8, 0.62, 0.48][Qv.lv])), h = Math.round(w * o.h / o.w); R.setSize(w, h, false); [dust, spark].forEach(q => { q.mat.uniforms.k.value = h / 2 / Math.tan(38 * Math.PI / 360); }); }
    function quality(ms) {   // 2초마다 재서 느리면 한 단계씩 가볍게 (그래도 느리면 onSlow → 2D 권함)
      if (window.__GOGO_QA && window.__GOGO_QA.wizFix) return; Qv.n++; Qv.acc += ms; if (Qv.acc < 2000) return; const fps = Qv.n * 1000 / Qv.acc; Qv.n = Qv.acc = 0; if (Qv.warm < 1) { Qv.warm++; return; }
      if (fps < 24 && Qv.lv < 3) { Qv.lv++; if (Qv.lv === 2) { key.shadow.mapSize.set(1024, 1024); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } } if (Qv.lv === 3) { key.castShadow = false; motes.visible = false; } size(); } else if (fps < 11 && Qv.lv === 3) { Qv.bad = (Qv.bad || 0) + 1; if (Qv.bad === 3 && o.onSlow) o.onSlow(); } else Qv.bad = 0;
    }
    Qv.warm = 0; size();

    /* ---------- 그리기 ---------- */
    let raf = 0, last = 0, dead = false, clockT = 0;
    function frame(now, force) {
      const real = clamp((now - last) / 1000, 0, 0.1); if (!force && real < 0.0155 && last) return; if (last && now - last < 400) quality(now - last); last = now;
      const dt = real * (fast ? 4 : 1) * speed, sdt = dt * (fast ? 1 : slow); clockT += real; uT.value = clockT;
      stepTw(sdt); stepBits(sdt); dust.step(sdt); spark.step(sdt); stepCam(dt, now);
      fire.forEach((l, i) => { l.intensity = 2.3 + Math.sin(clockT * 9 + i * 2) * 0.25 + Math.sin(clockT * 23 + i) * 0.15; }); motes.position.y = Math.sin(clockT * 0.25) * 0.3; motes.rotation.y = clockT * 0.01;
      for (const q in MK) MK[q].pool.forEach(m => { if (m.visible && m.userData.spin) m.rotation.y = clockT * (q === 'cap' || q === 'chk' ? -0.9 : 0.6); }); MK.cap.m.opacity = MK.chk.m.opacity = 0.78 + Math.sin(clockT * 6) * 0.22;
      if (chkSq >= 0 && !tw.length) { const k = at(chkSq); if (k) k.body.rotation.z = Math.sin(clockT * 34) * 0.012; }
      flush(); R.render(S, camera); o.onFrame && o.onFrame();
    }
    const loop = now => { if (dead) return; raf = requestAnimationFrame(loop); frame(now); };
    const lost = e => { e.preventDefault(); if (!dead && o.onLost) o.onLost(); }; cv.addEventListener('webglcontextlost', lost);
    const API = {
      canvas: cv, short: false, sfx: SFX, sync, reset, marks, pick, finale, frame,
      cine: () => C.cine, hit: () => C.hit, busy: () => !!C.shot,
      move(m, before, after, onPlace) { const g = gen; return (queue = queue.then(() => (g === gen ? doMove(m, before, after, onPlace) : null))); },
      side(s) { C.side = s; refit(); snapCam(); }, fit(k) { if (Math.abs(k - C.fit) > 0.001) { C.fit = k; refit(); } },
      view(k) { const v = VIEW[k] || VIEW.far; C.az = v[0]; C.el = v[1]; refit(); }, orbit(dx, dy) { C.az = clamp(C.az - dx * 0.007, -1.5, 1.5); C.el = clamp(C.el + dy * 0.006, 0.32, 1.52); refit(); },
      idle(v) { C.idle = v; }, skip() { if (C.shot) fast = true; }, resize(px) { if (px && Math.abs(px - o.px) > 40) { o.px = px; size(); } },
      stat: () => ({ calls: R.info.render.calls, tri: R.info.render.triangles, lv: Qv.lv, men: men.length, bits: bits.length }),
      debug: { C, camera, R, S, men: () => men, at },
      destroy() { dead = true; gen++; cancelAnimationFrame(raf); cv.removeEventListener('webglcontextlost', lost); trash.forEach(x => { try { x.dispose(); } catch (e) { /* noop */ } }); for (const k in KIND) for (const q in KIND[k].im) KIND[k].im[q].dispose(); if (key.shadow.map) key.shadow.map.dispose(); R.dispose(); try { R.forceContextLoss(); } catch (e) { /* noop */ } SFX.close(); }
    };
    refit(); snapCam(); raf = requestAnimationFrame(loop);
    return API;
  }
  void ME;
  window.GoWizChess = { load, create, sfx: SFX };
})();
