/*
 * gogo?gogo! — 3D 장기 「살아 움직이는 초한지」 (선생님 2026-12-26 「장기도 체스처럼 3D로」)
 *  - 규칙·컴퓨터·온라인은 game.js 그대로. 이 파일은 '보여 주는 일'만 함 (three.js r149 · scfight/vendor 것을 같이 씀)
 *  - 3D 마법사 체스(games/board/chess/wiz.js)와 같은 틀: 도형 도구·알갱이·부서짐·카메라는 그 파일에서 가져옴
 *  - 그림·3D 파일 없음: 옥 장수(초)·붉은 흙 장수(한) 7종과 장기판·성 안 싸움터를 모두 코드로 만듦
 *  - 둘 때는 멀리서(3인칭) · 잡을 때는 카메라가 가까이 들어가 말이 진짜 공격 → 상대 말은 조각으로 부서짐 (피 없음)
 *
 *  판 = game.js 의 b[y][x] = { t: 'K C P H E A S', s: 0 초 | 1 한 } · 수 = [x, y, nx, ny] · 자리 번호 = y * 9 + x
 *  GoJanggi3D.load() → Promise<THREE>
 *  GoJanggi3D.create({ THREE, w, h, px, onFrame, onSlow, onLost }) → {
 *    sync(b) · reset(b) 판 그대로 다시 놓기 · marks({ sel, targets, last, check }) 바닥 표시 (자리 번호)
 *    move(m, before, after, onPlace) → Promise   (onPlace = 말이 자리에 닿는 순간)
 *    finale(진 편 0|1) → Promise · pick(x, y) → { man, floor } 자리 번호 | -1
 *    side(0|1) · view(이름) · orbit(dx, dy) · idle(bool) · skip() · letters('hanja'|'ko')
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
          ac = new AC(); const cp = ac.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; out = ac.createGain(); out.gain.value = 0.34; out.connect(cp); cp.connect(ac.destination);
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
      cannon(t) { tone(t, 'sine', 130, 24, 0.004, 1.0, 2.0); hiss(t, 'lowpass', 3200, 90, 0.7, 0.003, 0.7, 1.9); hiss(t, 'lowpass', 500, 60, 0.8, 0.01, 1.2, 2.2, true); },
      fuse(t, d) { hiss(t, 'highpass', 4200, 7000, 1, 0.05, d || 0.5, 0.28); for (let i = 0; i < 9; i++) hiss(t + i * (d || 0.5) / 9, 'bandpass', 2600 + Math.random() * 2600, 2000, 6, 0.002, 0.03, 0.4); },
      fly(t, d) { tone(t, 'sine', 900, 260, 0.05, d || 0.6, 0.12); hiss(t, 'bandpass', 1500, 420, 2, 0.05, d || 0.6, 0.4); },
      trumpet(t) { [[0, 1], [0.03, 1.5], [0.015, 2.01]].forEach(([d, k], i) => { tone(t + d, 'sawtooth', 300 * k, 560 * k, 0.12, 0.2, 0.1 - i * 0.025); tone(t + 0.28 + d, 'sawtooth', 590 * k, 380 * k, 0.05, 0.55, 0.12 - i * 0.03); }); hiss(t, 'bandpass', 900, 1600, 1.5, 0.1, 0.7, 0.3); },
      gallop(t, d) { d = d || 0.6; for (let u = 0; u < d; u += 0.21) [0, 0.055, 0.11].forEach((q, i) => { tone(t + u + q, 'sine', 170 - i * 20, 60, 0.003, 0.06, 0.5); hiss(t + u + q, 'lowpass', 900, 200, 1, 0.003, 0.05, 0.5, true); }); },
      roll(t, d) { d = d || 0.6; hiss(t, 'lowpass', 190, 150, 1, 0.06, d, 1.7, true); for (let i = 0; i < d * 14; i++) hiss(t + i / 14 + Math.random() * 0.03, 'bandpass', 700 + Math.random() * 600, 400, 4, 0.003, 0.03, 0.4); },
      stomp(t) { tone(t, 'sine', 80, 26, 0.004, 0.4, 1.3); hiss(t, 'lowpass', 380, 80, 0.8, 0.004, 0.3, 1.3, true); },
      gong(t) { [98, 147.5, 203, 262, 331, 419].forEach((f, i) => tone(t, i % 2 ? 'triangle' : 'sine', f * 1.015, f, 0.006, 2.4 - i * 0.28, 0.42 - i * 0.055)); hiss(t, 'bandpass', 2400, 700, 0.9, 0.004, 0.7, 0.3); },
      drum(t) { [0, 0.24, 0.36, 0.48].forEach((u, i) => { tone(t + u, 'sine', 115, 46, 0.004, 0.3, i % 3 ? 0.8 : 1.3); hiss(t + u, 'lowpass', 600, 140, 0.8, 0.003, 0.1, 0.7); }); },
      wind(t, d) { d = d || 0.9; hiss(t, 'bandpass', 260, 1500, 2.2, d * 0.6, d * 0.4, 0.9); hiss(t + 0.1, 'bandpass', 700, 3000, 3, d * 0.5, d * 0.4, 0.35); [784, 988, 1175].forEach((f, i) => tone(t + i * 0.12, 'sine', f, f * 1.2, 0.05, 0.4, 0.07)); },
      grind(t, d) { d = d || 0.7; hiss(t, 'lowpass', 260, 190, 1.2, 0.08, d, 1.5, true); hiss(t, 'bandpass', 900, 620, 2.2, 0.1, d * 0.9, 0.2); for (let i = 0; i < d * 9; i++) hiss(t + 0.05 + i / 9 + Math.random() * 0.05, 'bandpass', 420 + Math.random() * 500, 260, 3, 0.004, 0.05, 0.5); },
      thud(t) { tone(t, 'sine', 95, 38, 0.004, 0.26, 0.9); hiss(t, 'lowpass', 420, 120, 0.8, 0.004, 0.16, 0.7, true); },
      leap(t) { hiss(t, 'bandpass', 320, 1300, 1.4, 0.08, 0.3, 0.6); },
      whoosh(t) { hiss(t, 'bandpass', 500, 2600, 1.8, 0.09, 0.16, 1.1); },
      draw(t) { hiss(t, 'highpass', 3000, 6800, 2, 0.05, 0.3, 0.2); tone(t + 0.05, 'triangle', 2100, 2500, 0.03, 0.4, 0.07); },
      clang(t) { [1240, 1870, 2690, 3510].forEach((f, i) => tone(t, i % 2 ? 'square' : 'triangle', f, f * 0.985, 0.002, 0.42 - i * 0.07, 0.13 - i * 0.025)); },
      smash(t) { tone(t, 'sine', 120, 26, 0.004, 0.75, 1.5); hiss(t, 'lowpass', 2600, 160, 0.7, 0.003, 0.6, 1.5); hiss(t, 'lowpass', 700, 90, 0.8, 0.01, 0.9, 1.8, true); for (let i = 0; i < 16; i++) { const u = t + 0.1 + Math.pow(Math.random(), 0.7) * 1.1; hiss(u, 'bandpass', 500 + Math.random() * 1900, 300, 5, 0.002, 0.05 + Math.random() * 0.05, 0.7 * (1 - (u - t) / 1.6)); } },
      charge(t) { tone(t, 'sawtooth', 110, 520, 0.4, 0.12, 0.08); tone(t, 'sine', 220, 1050, 0.42, 0.12, 0.22); tone(t + 0.1, 'sine', 331, 1580, 0.34, 0.12, 0.12); },
      zap(t) { hiss(t, 'highpass', 1800, 600, 0.8, 0.002, 0.3, 0.8); tone(t, 'sawtooth', 900, 70, 0.003, 0.34, 0.25); tone(t, 'square', 1500, 160, 0.002, 0.2, 0.1); },
      spell(t) { [523, 659, 784, 988, 1175, 1568].forEach((f, i) => { tone(t + i * 0.085, 'sine', f, f * 1.01, 0.02, 0.5, 0.13); tone(t + i * 0.085, 'triangle', f * 2, f * 2.02, 0.01, 0.25, 0.04); }); tone(t, 'sawtooth', 82, 330, 0.7, 0.2, 0.09); hiss(t, 'bandpass', 700, 5200, 2.5, 0.6, 0.25, 0.22); },
      dart(t) { hiss(t, 'bandpass', 3600, 900, 2, 0.01, 0.24, 0.42); tone(t, 'sine', 1900, 520, 0.006, 0.22, 0.13); },
      burst(t) { hiss(t, 'highpass', 2200, 900, 0.8, 0.002, 0.16, 0.42); tone(t, 'triangle', 1320, 640, 0.003, 0.2, 0.15); },
      holy(t) { tone(t, 'sine', 70, 30, 0.01, 1.1, 1.1); hiss(t, 'bandpass', 5200, 500, 1.2, 0.02, 0.7, 0.7); [392, 587, 784, 1175].forEach((f, i) => tone(t + 0.02 * i, 'triangle', f, f * 0.995, 0.01, 1.2, 0.12)); },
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
  const COLS = 9, ROWS = 10, X = i => i % COLS, Y = i => Math.floor(i / COLS), PX = i => X(i) - 4, PZ = i => Y(i) - 4.5;
  // 판 → 자리마다 '편 + 종류' (w = 초 · b = 한 : 체스 틀과 같은 이름)
  const flat = b => { const o = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const p = b[y][x]; o.push(p ? (p.s ? 'b' : 'w') + p.t : null); } return o; };

  function create(o) {
    const T = o.THREE, V3 = T.Vector3;
    const lin = h => new T.Color(h).convertSRGBToLinear();
    const cv = document.createElement('canvas');
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(1);
    const S = new T.Scene(); S.background = lin('#3A2C74'); S.fog = new T.Fog(lin('#C98468'), 20, 62);
    const camera = new T.PerspectiveCamera(38, o.w / o.h, 0.1, 80);
    const API0 = {}, trash = [];   // 끝날 때 비울 것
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
    const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(); let METAL = {};
    class Kit {
      constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.mt = []; this.k = 1.15; }
      add(g, col, x, y, z, rx, ry, rz, sx, sy, sz) {
        if (sx == null) sx = 1; if (sy == null) sy = sx; if (sz == null) sz = sx;
        M4.compose(new V3(x || 0, y || 0, z || 0), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0, 'YXZ')), new V3(sx, sy, sz));
        const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(M4); if (M4.determinant() < 0) { const a = q.attributes.position.array, b = q.attributes.normal.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { let t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; t = b[i + 3 + k]; b[i + 3 + k] = b[i + 6 + k]; b[i + 6 + k] = t; } }
        const P = q.attributes.position.array, N = q.attributes.normal.array, C = lin(col), K = this.k, mt = METAL[col] || 0;
        for (let i = 0; i < P.length; i += 9) {
          const nx = Math.abs(N[i] + N[i + 3] + N[i + 6]), ny = Math.abs(N[i + 1] + N[i + 4] + N[i + 7]), nz = Math.abs(N[i + 2] + N[i + 5] + N[i + 8]), ax = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2;
          for (let k = 0; k < 9; k += 3) {
            const a = P[i + k], b = P[i + k + 1], c = P[i + k + 2], m = N[i + k + 1]; this.p.push(a, b, c); this.n.push(N[i + k], m, N[i + k + 2]);
            this.uv.push((ax === 0 ? c : a) * K, (ax === 1 ? c : b) * K); const s = m < -0.3 ? 0.62 : 1; this.c.push(C.r * s, C.g * s, C.b * s); this.mt.push(mt);
          }
        }
        q.dispose(); return this;
      }
      geo(ao) {
        const g = keep(new T.BufferGeometry()); if (ao) for (let i = 0; i < this.p.length; i += 3) { const s = mix(ao[2], 1, clamp((this.p[i + 1] - ao[0]) / (ao[1] - ao[0]), 0, 1)); this.c[i] *= s; this.c[i + 1] *= s; this.c[i + 2] *= s; }
        g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setAttribute('mt', new T.Float32BufferAttribute(this.mt, 1)); return g;
      }
    }
    let DET = 1; const seg = (n, lo) => Math.max(lo, Math.round(n * DET));   // 촘촘함: 작고 많은 폰은 덜 촘촘하게 (빠르기)
    const G = {
      box(x, y, z, r) {   // r 을 주면 모서리를 둥글게
        if (!r) return new T.BoxGeometry(x, y, z); const g = new T.BoxGeometry(1, 1, 1, 4, 4, 4), P = g.attributes.position, N = g.attributes.normal, H = [x / 2, y / 2, z / 2], v = [0, 0, 0], q = [0, 0, 0]; r = Math.min(r, H[0], H[1], H[2]);
        for (let i = 0; i < P.count; i++) { let l = 0; [P.getX(i), P.getY(i), P.getZ(i)].forEach((u, a) => { const s = Math.sign(u), k = Math.round(Math.abs(u) * 4), h = H[a]; q[a] = s * (h - r); if (k < 1) q[a] = 0; const e = k === 2 ? h : k === 1 ? h - r : 0; v[a] = s * e - q[a]; }); l = Math.hypot(v[0], v[1], v[2]) || 1; N.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); P.setXYZ(i, q[0] + v[0] / l * r, q[1] + v[1] / l * r, q[2] + v[2] / l * r); }
        return g;
      }, cyl: (a, b, h, n, open) => new T.CylinderGeometry(a, b, h, n || 14, 1, !!open), cone: (r, h, n) => new T.ConeGeometry(r, h, n || 10),
      sph: (r, a, b) => new T.SphereGeometry(r, seg(a || 16, 6), seg(b || 12, 4)), ico: (r, d) => new T.IcosahedronGeometry(r, d || 0), tor: (r, t, a, n) => new T.TorusGeometry(r, t, seg(8, 5), seg(n || 22, 10), a || TAU),
      lathe: (pts, n) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n || 28),
      turn(pts, n) { const c = new T.SplineCurve(pts.map(p => new T.Vector2(p[0], p[1]))), q = c.getPoints((pts.length - 1) * (DET < 0.9 ? 2 : 3)); q.forEach(p => { p.x = Math.max(0, p.x); }); return new T.LatheGeometry(q, seg(n || 28, 12)); },
      wire: (pts, r, n, close, m) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])), !!close), seg(n || 20, 6), r, seg(m || 6, 4), !!close),
      // 굵기가 바뀌는 둥근 관: [x, y, z, 굵기] 를 부드럽게 이음 (flat = 옆 너비, thin = 앞뒤 두께, 끝은 둥글게 막음)
      sweep(pts, q) {
        const c = new T.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])), false, 'centripetal'), n = seg(q.n || 12, 3), m = seg(q.m || 10, 5), L = pts.length - 1, fw = q.flat || 1, fd = q.thin || 1, ref = q.side === 'z' ? new V3(0, 0, 1) : new V3(1, 0, 0), pos = [], idx = [], u = new V3(), w = new V3(), P = new V3(), t = new V3(); let rows = 0;
        const cr = (a, b, d, e, k) => 0.5 * (2 * b + (d - a) * k + (2 * a - 5 * b + 4 * d - e) * k * k + (3 * b - a - 3 * d + e) * k * k * k), rad = k => { const f = k * L, i = Math.min(L - 1, Math.floor(f)), g = j => pts[clamp(j, 0, L)][3]; return Math.max(0.0008, cr(g(i - 1), g(i), g(i + 1), g(i + 2), f - i)); };
        const ringAt = (k, off, sc) => { c.getPoint(k, P); c.getTangent(k, t); u.copy(ref).addScaledVector(t, -ref.dot(t)); if (u.lengthSq() < 1e-4) u.set(0, 1, 0).addScaledVector(t, -t.y); u.normalize(); w.crossVectors(t, u); const r = rad(k); P.addScaledVector(t, off * r); for (let j = 0; j < m; j++) { const a = j / m * TAU, x = Math.cos(a) * r * sc * fw, z = Math.sin(a) * r * sc * fd; pos.push(P.x + u.x * x + w.x * z, P.y + u.y * x + w.y * z, P.z + u.z * x + w.z * z); } rows++; };
        const cap = !q.noCap, e = Math.min(fw, fd); if (cap) { ringAt(0, -0.92 * e, 0.05); ringAt(0, -0.7 * e, 0.7); } for (let i = 0; i <= n; i++) ringAt(i / n, 0, 1); if (cap) { ringAt(1, 0.7 * e, 0.7); ringAt(1, 0.92 * e, 0.05); }
        for (let i = 0; i < rows - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, d = a + m, f = b + m; idx.push(a, b, d, b, f, d); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      },
      flag(w, h) { const g = new T.PlaneGeometry(w, h, 10, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) / w + 0.5, v = P.getY(i) / h; P.setXYZ(i, u * w, v * h * (1 - u * 0.35) - h / 2 - u * 0.03, Math.sin(u * 7) * 0.022 * u); } g.computeVertexNormals(); return g; },
      tube: (pts, r, n) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2]))), n || 14, r, 8),
      // 주름진 옷자락: 위(y1, r1) → 아래(y0, r0)
      robe(y0, r0, y1, r1, folds, dep, sz, a0, a1, flare) {
        const nU = seg(60, 30), nV = seg(12, 6), pos = [], idx = []; a0 = a0 || 0; a1 = a1 == null ? TAU : a1;
        for (let j = 0; j <= nV; j++) for (let i = 0; i <= nU; i++) { const v = j / nV, a = a0 + (a1 - a0) * i / nU, w = Math.pow(v, flare || 1.5), f = Math.cos(a * folds) * 0.6 + Math.cos(a * folds * 0.5 + 1.3) * 0.4, r = mix(r1, r0, w) * (1 + f * dep * (0.25 + v)); pos.push(Math.sin(a) * r, mix(y1, y0, v), Math.cos(a) * r * (sz || 1)); }
        for (let j = 0; j < nV; j++) for (let i = 0; i < nU; i++) { const a = j * (nU + 1) + i, b = a + nU + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      },
      plate(pts, d, bev, hole) { const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); if (pts.smooth) s.splineThru(pts.slice(1).concat([pts[0]]).map(p => new T.Vector2(p[0], p[1]))); else pts.slice(1).forEach(p => s.lineTo(p[0], p[1])); void hole; const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 12 }); g.translate(0, 0, -d / 2); return g; }
    };

    /* ---------- 장수 7종 (앞 = +z · 한 칸 = 1) · 초 = 옥, 한 = 붉은 흙 · 금세공 + 빛나는 보석 ----------
     * 모두 팔각 장기알 위에 서 있음. aR·aL 은 따로 움직이는 부품: 사람은 두 팔 · 차와 포는 바퀴 · 상은 코와 깃발 */
    const ARMY = {   // w = 초(먼저 · 아래) · b = 한(위)
      w: { s: '#D6EEDD', s2: '#9FD0B6', d: '#2F5F4C', m: '#F2B63C', cl: '#128A55', cl2: '#0A4C33', bl: '#F4F8FF', g: '#2FFFC0', glow: '#7BFFD2', hair: '#1E2F2A', wood: '#7A4A24', beard: '#F4F1E4' },
      b: { s: '#E9A27C', s2: '#C06A45', d: '#4C1D16', m: '#FFC24A', cl: '#D21F2E', cl2: '#6E0C1A', bl: '#FFF3E0', g: '#FF4A24', glow: '#FFB04A', hair: '#2A1210', wood: '#5A2A18', beard: '#2B1512' }
    };
    const BRONZE = '#C9913F'; METAL[BRONZE] = 0.95;
    ['w', 'b'].forEach(c => { METAL[ARMY[c].m] = 1; METAL[ARMY[c].bl] = 0.8; METAL[ARMY[c].g] = 2; });   // 1 = 금속 · 2 = 스스로 빛나는 보석
    const bead = (k, col, y, r, n, s, sz) => { const g = G.sph(s, 6, 5); for (let i = 0; i < n; i++) { const a = i / n * TAU; k.add(g, col, Math.sin(a) * r, y, Math.cos(a) * r * (sz || 1)); } return k; };
    const gem = (k, A, x, y, z, s, ry) => k.add(G.sph(s, 10, 8), A.g, x, y, z, 0, ry || 0, 0, 1, 1.15, 0.7).add(G.tor(s * 1.12, s * 0.3, TAU, 14), A.m, x, y, z, 0, ry || 0, 0, 1, 1.15, 1);
    const scroll = (k, col, x, y, z, s, rx, ry, rz, mir, t) => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU * 1.25, r = s * (0.16 + 0.84 * Math.pow(1 - i / 14, 1.3)); p.push([Math.cos(a) * r * (mir ? -1 : 1), Math.sin(a) * r, 0]); } return k.add(G.wire(p, t || s * 0.13, 26, false, 5), col, x, y, z, rx, ry, rz); };
    const hem = (k, col, y, r, folds, dep, sz, t, z) => { const p = []; for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, f = Math.cos(a * folds) * 0.6 + Math.cos(a * folds * 0.5 + 1.3) * 0.4, q = r * (1 + f * dep * 1.25) * 1.006; p.push([Math.sin(a) * q, y, Math.cos(a) * q * (sz || 1)]); } return k.add(G.wire(p, t || 0.013, 108, true, 6), col, 0, 0, z || 0); };
    function sword(k, A, x, y, z, len, w, rx, rz) {   // 손잡이가 (x,y,z) · 칼날은 위로 (둥근 잎 모양 날)
      const q = new Kit(), h = 0.1 + len; q.add(G.sweep([[0, 0.09, 0, w * 0.8], [0, 0.1 + len * 0.16, 0, w * 0.72], [0, 0.1 + len * 0.62, 0, w * 1.12], [0, 0.1 + len * 0.88, 0, w * 0.8], [0, h + w * 2.2, 0, 0.002]], { n: 14, m: 10, flat: 1, thin: 0.3 }), A.bl).add(G.sweep([[0, 0.1, 0, w * 0.26], [0, 0.1 + len * 0.7, 0, w * 0.12]], { n: 4, m: 6, flat: 1, thin: 1.5 }), A.m);
      q.add(G.sweep([[-w * 3.2, 0.125, 0, 0.012], [-w * 2.2, 0.088, 0, 0.018], [0, 0.082, 0, 0.026], [w * 2.2, 0.088, 0, 0.018], [w * 3.2, 0.125, 0, 0.012]], { n: 14, m: 8 }), A.m).add(G.sph(0.021, 8, 6), A.m, w * 3.2, 0.13, 0).add(G.sph(0.021, 8, 6), A.m, -w * 3.2, 0.13, 0).add(G.sph(0.022, 8, 6), A.g, 0, 0.09, 0.018).add(G.sph(0.022, 8, 6), A.g, 0, 0.09, -0.018);
      q.add(G.sweep([[0, -0.07, 0, 0.017], [0, 0.0, 0, 0.021], [0, 0.075, 0, 0.017]], { n: 5, m: 8 }), A.cl2).add(G.sph(0.03, 10, 8), A.m, 0, -0.085, 0).add(G.sph(0.018, 8, 6), A.g, 0, -0.108, 0);
      merge(k, q, x, y, z, rx, rz);
    }
    function merge(k, q, x, y, z, rx, rz, s, ry) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.applyMatrix4(M4.compose(new V3(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0, 'YXZ')), new V3(s || 1, s || 1, s || 1))); const a = g.attributes.position.array, b = g.attributes.normal.array; g.normalizeNormals(); for (let i = 0; i < a.length; i++) { k.p.push(a[i]); k.n.push(b[i]); k.c.push(q.c[i]); } for (const u of q.uv) k.uv.push(u); for (const u of q.mt) k.mt.push(u); }
    const arm = (k, A, s, hx, hy, hz, thick, soft) => {   // 어깨(0,0,0) → 팔꿈치 → 손(hx,hy,hz)
      const ex = s * 0.06 + hx * 0.35, ey = hy * 0.6 - 0.045, ez = hz * 0.16 - 0.03, t = thick || 0.045, fx = mix(ex, hx, 0.5), fy = mix(ey, hy, 0.5), fz = mix(ez, hz, 0.5);
      k.add(G.sweep([[0, 0, 0, t * 1.1], [ex * 0.6, ey * 0.55, ez * 0.7, t * 1.12], [ex, ey, ez, t * 0.92], [fx, fy, fz, t * 1.02], [hx, hy, hz, t * 0.74]], { n: 16, m: 10 }), soft ? A.cl : A.s);
      if (!soft) k.add(G.sweep([[mix(ex, hx, 0.24), mix(ey, hy, 0.24), mix(ez, hz, 0.24), t * 1.42], [fx, fy, fz, t * 1.24], [mix(ex, hx, 0.84), mix(ey, hy, 0.84), mix(ez, hz, 0.84), t * 1.0]], { n: 7, m: 12 }), A.m);
      k.add(G.sph(t * 0.95, 12, 9), A.s2, hx, hy, hz, 0, 0, 0, 0.95, 0.9, 1.15).add(G.sweep([[hx, hy + t * 0.3, hz + t * 0.5, t * 0.36], [hx - s * t * 0.7, hy + t * 0.55, hz + t * 0.75, t * 0.3]], { n: 4, m: 6 }), A.s2);
      if (soft) return;
      k.add(G.sph(t * 1.95, 18, 12), A.s, s * 0.012, 0.018, 0, 0, 0, s * -0.4, 1.05, 0.86, 1.12).add(G.sph(t * 1.5, 14, 10), A.s2, s * 0.024, -0.03, 0, 0, 0, s * -0.4, 1.0, 0.95, 1.12).add(G.tor(t * 1.86, t * 0.2, TAU, 22), A.m, s * 0.02, 0.0, 0, Math.PI / 2, s * 0.4, 0, 1.05, 1.12, 1); gem(k, A, s * (t * 1.5 + 0.012), 0.03, t * 0.9, t * 0.42, s * 0.9);
    };
    const eyes = (k, y, z, dx, r) => k.add(G.sph(r || 0.016, 8, 6), '#FFFFFF', dx, y, z, 0, 0, 0, 1.25, 0.8, 0.8).add(G.sph(r || 0.016, 8, 6), '#FFFFFF', -dx, y, z, 0, 0, 0, 1.25, 0.8, 0.8);
    const torso = (k, A, y0, y1, w, chest) => { const H = y1 - y0; k.add(G.turn([[w * 0.74, y0], [w * 0.7, y0 + H * 0.16], [w * 0.86, y0 + H * 0.46], [w * (chest || 1), y0 + H * 0.74], [w * 0.8, y0 + H * 0.95], [w * 0.42, y1 + 0.02], [w * 0.36, y1 + 0.07]], 26), A.s, 0, 0, 0, 0, 0, 0, 1.12, 1, 0.8);
      k.add(G.tor(w * 0.4, w * 0.085, TAU, 20), A.m, 0, y1 + 0.03, 0, Math.PI / 2, 0, 0, 1.12, 0.85, 1); [-1, 1].forEach(s => scroll(k, A.m, s * w * 0.42, y0 + H * 0.64, w * 0.76, w * 0.25, -0.1, s * 0.42, 0, s < 0)); return gem(k, A, 0, y0 + H * 0.72, w * 0.83, w * 0.14); };
    const cape = (k, A, y1, y0, r1, r0, fur) => { const a = [Math.PI * 0.56, Math.PI * 1.44]; k.add(G.robe(y0, r0, y1, r1, 9, 0.1, 0.95, a[0], a[1], 1.2), A.cl, 0, 0, -0.012).add(G.robe(y0, r0 * 0.965, y1, r1 * 0.95, 9, 0.1, 0.95, a[1], a[0], 1.2), A.cl2, 0, 0, -0.01);
      const p = []; for (let i = 0; i <= 30; i++) { const q = mix(a[0], a[1], i / 30), f = Math.cos(q * 9) * 0.6 + Math.cos(q * 4.5 + 1.3) * 0.4, r = r0 * (1 + f * 0.125); p.push([Math.sin(q) * r, y0, Math.cos(q) * r * 0.95]); } k.add(G.wire(p, fur ? 0.026 : 0.012, 48, false, 7), fur ? '#F6F1E4' : A.m, 0, 0, -0.012);
      a.forEach(q => { const e = []; for (let i = 0; i <= 8; i++) { const v = i / 8, w = Math.pow(v, 1.2), f = Math.cos(q * 9) * 0.6 + Math.cos(q * 4.5 + 1.3) * 0.4, r = mix(r1, r0, w) * (1 + f * 0.1 * (0.25 + v)); e.push([Math.sin(q) * r, mix(y1, y0, v), Math.cos(q) * r * 0.95]); } k.add(G.wire(e, fur ? 0.02 : 0.011, 16, false, 6), fur ? '#F6F1E4' : A.m, 0, 0, -0.012); }); return k; };
    // 팔각 장기알 받침 (나무 · 편 색 띠 · 금테)
    const oct = pts => { const g = G.lathe(pts, 8); g.rotateY(Math.PI / 8); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
    const tile = (k, A, r) => k.add(oct([[r * 0.98, 0], [r * 1.05, 0.03], [r * 1.05, 0.09], [r * 0.96, 0.138], [r * 0.86, 0.155], [0, 0.155]]), '#EBC88C').add(oct([[r * 1.052, 0.04], [r * 1.068, 0.047], [r * 1.068, 0.075], [r * 1.052, 0.082]]), A.cl).add(oct([[r * 0.88, 0.15], [r * 0.885, 0.165], [r * 0.85, 0.167], [r * 0.835, 0.155]]), A.m);
    // 비늘 갑옷 치마 (겹겹이)
    const lames = (k, A, y0, y1, r0, r1, n, sz, z) => { for (let i = 0; i < n; i++) { const a = i / n, b = Math.min(1, (i + 1.2) / n), yB = mix(y1, y0, b), rB = mix(r1, r0, b) + 0.008; k.add(G.robe(yB, rB, mix(y1, y0, a), mix(r1, r0, a), 16, 0.045, sz, 0, TAU, 1), i % 2 ? A.s2 : A.s, 0, 0, z || 0); if (i === n - 1) hem(k, A.m, yB, rB, 16, 0.045, sz, 0.009, z); } return k; };
    const face = (k, A, y, r) => k.add(G.sph(r, 20, 14), A.s, 0, y, 0, 0, 0, 0, 0.95, 1.08, 0.98).add(G.sweep([[0, y + r * 0.3, r * 0.9, r * 0.08], [0, y - r * 0.02, r * 1.14, r * 0.15], [0, y - r * 0.12, r * 0.98, r * 0.1]], { n: 5, m: 6 }), A.s).add(G.sweep([[-r * 0.28, y - r * 0.42, r * 0.86, r * 0.03], [0, y - r * 0.4, r * 0.95, r * 0.06], [r * 0.28, y - r * 0.42, r * 0.86, r * 0.03]], { n: 4, m: 5, side: 'z' }), A.d);
    const brow = (k, A, y, r, c) => [-1, 1].forEach(s => k.add(G.sweep([[s * r * 0.14, y + r * 0.26, r * 0.95, r * 0.07], [s * r * 0.42, y + r * 0.4, r * 0.87, r * 0.09], [s * r * 0.74, y + r * 0.34, r * 0.62, r * 0.02]], { n: 5, m: 5 }), c || A.hair));
    const beard = (k, c, y, z, s) => { [[0, 0.24, 0.036], [0.036, 0.2, 0.03], [-0.036, 0.2, 0.03], [0.066, 0.13, 0.022], [-0.066, 0.13, 0.022]].forEach(([x, l, r]) => k.add(G.sweep([[x * s, y, z - Math.abs(x) * 0.5 * s, r * 0.75 * s], [x * 1.06 * s, y - l * 0.4 * s, z + (0.04 - Math.abs(x) * 0.4) * s, r * s], [x * 0.8 * s, y - l * 0.8 * s, z + 0.05 * s, r * 0.72 * s], [x * 0.45 * s, y - l * 1.12 * s, z + 0.075 * s, 0.002]], { n: 9, m: 7 }), c)); [-1, 1].forEach(q => k.add(G.sweep([[0, y + 0.012 * s, z + 0.03 * s, 0.01 * s], [q * 0.036 * s, y + 0.002 * s, z + 0.03 * s, 0.013 * s], [q * 0.068 * s, y - 0.045 * s, z + 0.016 * s, 0.002]], { n: 6, m: 6 }), c)); };
    // 투구 (y = 챙 높이): 한 = 뾰족 투구와 붉은 술 · 초 = 넓은 챙 전립과 깃
    const helm = (k, A, y, r) => {
      if (A === ARMY.b) {
        k.add(G.turn([[r * 1.34, y - r * 0.1], [r * 1.3, y], [r * 1.24, y + r * 0.5], [r * 0.95, y + r * 1.05], [r * 0.45, y + r * 1.42], [r * 0.16, y + r * 1.62], [0, y + r * 1.66]], 24), A.s2).add(G.tor(r * 1.33, r * 0.13, TAU, 26), A.m, 0, y, 0, Math.PI / 2).add(G.sweep([[0, y + r * 1.55, 0, r * 0.16], [0, y + r * 1.9, 0, r * 0.1], [0, y + r * 2.45, 0, 0.002]], { n: 5, m: 7 }), A.m).add(G.sweep([[0, y + r * 1.45, r * 0.42, r * 0.06], [0, y + r * 0.8, r * 1.14, r * 0.12], [0, y + r * 0.05, r * 1.34, r * 0.14], [0, y - r * 0.3, r * 1.28, r * 0.03]], { n: 8, m: 6 }), A.m);
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, x = Math.sin(a), z = Math.cos(a); k.add(G.sweep([[0, y + r * 1.95, 0, r * 0.1], [x * r * 0.5, y + r * 1.98, z * r * 0.5, r * 0.17], [x * r * 0.82, y + r * 1.5, z * r * 0.82, r * 0.14], [x * r * 0.9, y + r * 1.08, z * r * 0.9, 0.002]], { n: 7, m: 6 }), i % 2 ? A.cl : A.cl2); }
      } else {
        k.add(G.turn([[r * 2.05, y - r * 0.16], [r * 2.08, y - r * 0.08], [r * 1.7, y + r * 0.1], [r * 1.18, y + r * 0.24], [r * 1.12, y + r * 0.7], [r * 0.9, y + r * 1.12], [r * 0.45, y + r * 1.36], [0, y + r * 1.4]], 28), A.cl2).add(G.tor(r * 2.06, r * 0.09, TAU, 30), A.m, 0, y - r * 0.12, 0, Math.PI / 2).add(G.tor(r * 1.17, r * 0.12, TAU, 24), A.m, 0, y + r * 0.34, 0, Math.PI / 2).add(G.sph(r * 0.2, 9, 7), A.m, 0, y + r * 1.48, 0); gem(k, A, 0, y + r * 0.62, r * 1.14, r * 0.2);
        [[-0.5, 0.2], [0.1, 0]].forEach(([x, q], i) => k.add(G.sweep([[0, y + r * 1.42, 0, r * 0.08], [x * r * 0.5, y + r * 1.95, -r * 0.7, r * 0.2], [x * r, y + r * 1.8, -r * 1.7, r * 0.24], [x * r * 1.4, y + r * (0.95 + q), -r * 2.3, 0.003]], { n: 10, m: 7, flat: 1, thin: 0.45 }), i ? A.m : A.cl));
      }
      // 목 가리개
      k.add(G.robe(y - r * 1.35, r * 1.62, y - r * 0.05, r * 1.18, 9, 0.05, 0.95, Math.PI * 0.4, Math.PI * 1.6, 1.1), A.cl).add(G.robe(y - r * 1.33, r * 1.55, y - r * 0.05, r * 1.14, 9, 0.05, 0.95, Math.PI * 1.6, Math.PI * 0.4, 1.1), A.cl2); return k;
    };
    const tassel = (k, A, y, s) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.add(G.sweep([[0, y, 0, 0.01 * s], [Math.sin(a) * 0.024 * s, y - 0.025 * s, Math.cos(a) * 0.024 * s, 0.013 * s], [Math.sin(a) * 0.028 * s, y - 0.085 * s, Math.cos(a) * 0.028 * s, 0.002]], { n: 4, m: 5 }), A.cl); } return k; };
    const spear = (A, d, u) => { const q = new Kit(); q.add(G.sweep([[0, -d, 0, 0.013], [0, 0, 0, 0.015], [0, u, 0, 0.012]], { n: 5, m: 8 }), A.wood).add(G.sweep([[0, u - 0.02, 0, 0.012], [0, u + 0.04, 0, 0.032], [0, u + 0.1, 0, 0.024], [0, u + 0.2, 0, 0.002]], { n: 9, m: 8, flat: 1, thin: 0.4 }), A.bl).add(G.sph(0.021, 8, 6), A.m, 0, u - 0.015, 0).add(G.sph(0.018, 8, 6), A.m, 0, -d, 0); return tassel(q, A, u - 0.03, 1); };
    const glaive = (A, d, u, s) => {   // 월도: 초승달 같은 큰 날 (날 = +z)
      const q = new Kit(); q.add(G.sweep([[0, -d, 0, 0.014], [0, 0, 0, 0.017], [0, u, 0, 0.014]], { n: 5, m: 8 }), A.wood).add(G.sweep([[0, u - 0.01, 0, 0.016 * s], [0, u + 0.06 * s, 0.018 * s, 0.045 * s], [0, u + 0.18 * s, 0.032 * s, 0.056 * s], [0, u + 0.3 * s, 0.006 * s, 0.04 * s], [0, u + 0.4 * s, -0.055 * s, 0.002]], { n: 14, m: 9, flat: 1, thin: 0.18, side: 'z' }), A.bl).add(G.sweep([[0, u + 0.1 * s, -0.02 * s, 0.014 * s], [0, u + 0.13 * s, -0.07 * s, 0.013 * s], [0, u + 0.19 * s, -0.08 * s, 0.002]], { n: 5, m: 6 }), A.m).add(G.sph(0.028, 9, 7), A.m, 0, u - 0.005, 0).add(G.sph(0.022, 8, 6), A.m, 0, -d, 0).add(G.sph(0.014, 7, 5), A.g, 0, u - 0.005, 0.025); return tassel(q, A, u - 0.03, 1.2);
    };
    // 병사 한 사람 (졸·병, 그리고 차·포·상에 함께 탄 군사) — 무기와 팔은 따로
    const trooper = (k, A, gl, legs) => {
      if (legs) [-1, 1].forEach(s => k.add(G.sweep([[s * 0.07, 0.4, 0, 0.056], [s * 0.078, 0.3, s * 0.03 + 0.008, 0.056], [s * 0.08, 0.215, s * 0.03, 0.04]], { n: 7, m: 10 }), A.cl2).add(G.sweep([[s * 0.08, 0.25, s * 0.03, 0.043], [s * 0.08, 0.19, s * 0.03 - 0.012, 0.039], [s * 0.084, 0.186, s * 0.03 + 0.05, 0.036], [s * 0.088, 0.186, s * 0.03 + 0.105, 0.016]], { n: 8, m: 8 }), A.d));
      lames(k, A, 0.28, 0.5, 0.195, 0.125, 3, 0.86); torso(k, A, 0.44, 0.7, 0.148); k.add(G.tor(0.124, 0.022, TAU, 24), A.m, 0, 0.485, 0, Math.PI / 2, 0, 0, 1.05, 0.86, 1).add(G.tor(0.085, 0.034, TAU, 18), A.cl, 0, 0.722, 0.004, Math.PI / 2, 0, 0, 1.1, 1, 1);
      face(k, A, 0.795, 0.078); brow(k, A, 0.79, 0.078); helm(k, A, 0.845, 0.078); if (gl) eyes(gl, 0.797, 0.069, 0.029, 0.0115); return k;
    };
    // 갑옷 입힌 말 (체스 나이트의 말 · 뿔 없음). lite = 전차를 끄는 작은 말
    const horse = (body, A, gl, zf, lite) => {
        body.add(G.sweep([[0, 0.5, -0.36, 0.05], [0, 0.53, -0.29, 0.135], [0, 0.52, -0.14, 0.158], [0, 0.51, 0.02, 0.16], [0, 0.53, 0.13, 0.165], [0, 0.52, 0.22, 0.09]], { n: 18, m: 18, flat: 0.92 }), A.s)
          .add(G.sweep([[0, 0.54, 0.09, 0.155], [0, 0.68, 0.15, 0.14], [0, 0.82, 0.175, 0.112], [0, 0.94, 0.19, 0.088], [0, 1.02, 0.215, 0.05]], { n: 16, m: 18, flat: 0.68 }), A.s)
          .add(G.sweep([[0, 1.0, 0.17, 0.052], [0, 0.975, 0.235, 0.078], [0, 0.9, 0.31, 0.068], [0, 0.82, 0.37, 0.047], [0, 0.762, 0.405, 0.046], [0, 0.735, 0.415, 0.026]], { n: 18, m: 16, flat: 0.74 }), A.s);
        [-1, 1].forEach(s => { body.add(G.sweep([[s * 0.036, 1.01, 0.175, 0.024], [s * 0.048, 1.075, 0.17, 0.021], [s * 0.05, 1.125, 0.185, 0.002]], { n: 7, m: 8, flat: 0.8 }), A.s).add(G.sph(0.058, 14, 10), A.s, s * 0.032, 0.905, 0.25, 0.6, 0, 0, 0.55, 1.1, 1.05).add(G.sph(0.009, 7, 5), A.d, s * 0.03, 0.772, 0.435)
          .add(G.wire([[s * 0.058, 0.95, 0.2], [s * 0.062, 0.87, 0.25], [s * 0.054, 0.8, 0.325], [s * 0.044, 0.785, 0.385]], 0.009, 12, false, 6), A.m).add(G.wire([[s * 0.046, 0.785, 0.375], [s * 0.12, 0.76, 0.22], [s * 0.13, 0.79, 0.08], [s * 0.09, 0.82, -0.04]], 0.008, 14, false, 6), A.m); gem(body, A, s * 0.05, 0.79, 0.38, 0.012, s * 1.4); gem(body, A, s * 0.108, 0.62, 0.2, 0.022, s * 0.9); });
        body.add(G.sweep([[0, 1.075, 0.235, 0.024], [0, 1.02, 0.292, 0.046], [0, 0.94, 0.352, 0.041], [0, 0.86, 0.398, 0.027], [0, 0.81, 0.424, 0.005]], { n: 12, m: 10, flat: 1.05, thin: 0.55 }), A.m); gem(body, A, 0, 1.015, 0.335, 0.016);
        for (let i = 0; i < 9; i++) { const t = i / 8, y = mix(1.05, 0.7, t), z = mix(0.17, 0.02, Math.pow(t, 0.9)), s = i % 2 ? 1 : -1; body.add(G.sweep([[0, y, z, 0.024], [s * 0.022, y + 0.035, z - 0.05, 0.031], [s * 0.05, y - 0.005, z - 0.095, 0.026], [s * 0.058, y - 0.07, z - 0.09, 0.016], [s * 0.05, y - 0.105, z - 0.06, 0.002]], { n: 10, m: 7, flat: 0.8 }), i % 3 === 1 ? A.cl2 : A.cl); }
        const foot = (x, y, z, rx) => body.add(G.turn([[0.034, 0.06], [0.038, 0.045], [0.05, 0.008], [0.048, 0], [0, 0]], 14), A.d, x, y, z, rx || 0).add(G.tor(0.037, 0.008, TAU, 14), A.m, x, y + 0.056 * Math.cos(rx || 0), z + 0.056 * Math.sin(rx || 0), Math.PI / 2 + (rx || 0));
        [[0.09, 0.12], [0.092, -0.3], [-0.092, -0.3]].forEach(([x, z]) => { const h = z < 0 ? -0.035 : 0.012; body.add(G.sweep([[x, 0.48, z + 0.02, 0.075], [x, 0.38, z + h * 0.4, 0.05], [x, 0.3, z + h, 0.036], [x, 0.22, z, 0.029], [x, 0.18, z, 0.032]], { n: 12, m: 10 }), A.s); foot(x, 0.155, z); });
        body.add(G.sweep([[-0.09, 0.46, 0.1, 0.078], [-0.094, 0.475, 0.2, 0.052], [-0.094, 0.43, 0.262, 0.038], [-0.094, 0.33, 0.25, 0.029], [-0.094, 0.27, 0.205, 0.031]], { n: 14, m: 10 }), A.s); foot(-0.094, 0.235, 0.18, 0.55);
        body.add(G.robe(0.3, 0.215, 0.62, 0.15, 12, 0.07, 1.62), A.cl, 0, 0, zf - 0.03); hem(body, A.m, 0.3, 0.215, 12, 0.07, 1.62, 0.013, zf - 0.03); body.add(G.tor(0.17, 0.012, TAU, 36), A.m, 0, 0.555, zf - 0.03, Math.PI / 2, 0, 0, 1, 1.62, 1); [-1, 1].forEach(s => { [-0.17, 0.08].forEach((z, i) => scroll(body, A.m, s * 0.198, 0.44, z, 0.045, 0, s * Math.PI / 2, 0, i ^ (s < 0), 0.007)); gem(body, A, s * 0.2, 0.455, -0.05, 0.024, s * Math.PI / 2); });
        [-1, 1].forEach(s => gl.add(G.sph(0.0155, 8, 6), '#FFFFFF', s * 0.054, 0.945, 0.27, 0, 0, 0, 0.6, 0.9, 1.3)); void lite;
    };
    const wheel = (A, s, r) => {   // 수레바퀴 (축 = x)
      const q = new Kit(), H = Math.PI / 2; q.add(G.tor(r * 0.9, r * 0.1, TAU, 30), A.wood, 0, 0, 0, 0, H).add(G.tor(r * 0.985, r * 0.045, TAU, 30), A.m, 0, 0, 0, 0, H, 0, 1, 1, 1.6); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; q.add(G.sweep([[0, Math.sin(a) * r * 0.15, Math.cos(a) * r * 0.15, r * 0.065], [0, Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.5, r * 0.085], [0, Math.sin(a) * r * 0.86, Math.cos(a) * r * 0.86, r * 0.055]], { n: 4, m: 6 }), A.cl).add(G.sph(r * 0.05, 6, 5), A.m, s * r * 0.08, Math.sin(a + 0.39) * r * 0.9, Math.cos(a + 0.39) * r * 0.9); }
      return q.add(G.sph(r * 0.24, 14, 10), A.m, 0, 0, 0, 0, 0, 0, 0.9, 1, 1).add(G.sweep([[s * r * 0.15, 0, 0, r * 0.14], [s * r * 0.42, 0, 0, r * 0.09], [s * r * 0.72, 0, 0, 0.002]], { n: 5, m: 8, side: 'z' }), A.bl);
    };
    // 비단 일산 (햇빛 가리개)
    const parasol = (k, A, x, y, z, r, h) => { k.add(G.robe(y, r, y + h, 0.015, 8, 0.035, 1, 0, TAU, 0.62), A.cl, x, 0, z).add(G.robe(y - 0.045, r * 1.02, y + 0.004, r, 16, 0.05, 1, 0, TAU, 1), A.m, x, 0, z).add(G.sph(0.026, 10, 8), A.m, x, y + h + 0.012, z).add(G.sweep([[x, y + h, z, 0.012], [x, y + h + 0.09, z, 0.002]], { n: 3, m: 6 }), A.m); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; k.add(G.sph(0.014, 7, 5), A.g, x + Math.sin(a) * r * 1.02, y - 0.055, z + Math.cos(a) * r * 1.02); } return k; };
    const put = (k, q, x, y, z, s, ry) => merge(k, q, x, y, z, 0, 0, s, ry);
    const kits = () => [new Kit(), new Kit(), new Kit(), new Kit(), new Kit()];

    const MODEL = {
      S(A) {   // 졸·병: 창과 방패를 든 군사
        const [base, body, aR, aL, gl] = kits(); tile(base, A, 0.33); trooper(body, A, gl, true);
        arm(aR, A, -1, -0.05, -0.16, 0.13, 0.037); merge(aR, spear(A, 0.42, 0.5), -0.05, -0.15, 0.145, 0.04, 0.05);
        arm(aL, A, 1, 0.0, -0.13, 0.13, 0.037); const q = new Kit();
        if (A === ARMY.w) { q.add(G.sph(0.168, 26, 12), A.cl, 0, 0, 0, 0, 0, 0, 1, 1, 0.3).add(G.tor(0.163, 0.018, TAU, 30), A.m, 0, 0, 0.008).add(G.tor(0.085, 0.008, TAU, 22), A.m, 0, 0, 0.043); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; scroll(q, A.m, Math.sin(a) * 0.118, Math.cos(a) * 0.118, 0.04, 0.028, 0, 0, -a, i % 2, 0.005); } gem(q, A, 0, 0, 0.052, 0.034); }
        else { q.add(G.box(0.25, 0.37, 0.045, 0.02), A.cl).add(G.wire([[-0.115, -0.17, 0.02], [0.115, -0.17, 0.02], [0.122, 0, 0.02], [0.115, 0.17, 0.02], [-0.115, 0.17, 0.02], [-0.122, 0, 0.02]], 0.012, 44, true, 6), A.m).add(G.sph(0.075, 18, 12), A.m, 0, 0.02, 0.018, 0, 0, 0, 1, 1, 0.45); [-1, 1].forEach(s => { scroll(q, A.m, s * 0.055, 0.115, 0.026, 0.034, 0, 0, 0, s < 0, 0.006); scroll(q, A.m, s * 0.055, -0.09, 0.026, 0.034, 0, 0, Math.PI, s > 0, 0.006); }); gem(q, A, 0, 0.02, 0.055, 0.026); }
        merge(aL, q, -0.01, -0.12, 0.19, -0.1);
        return { h: 1.02, r: 0.33, piv: [0, 0.42, 0], R: [-0.168, 0.655, 0], L: [0.168, 0.655, 0], base, body, aR, aL, gl };
      },
      H(A) {   // 마: 월도를 든 기마 장수
        const [base, body, aR, aL, gl] = kits(), zf = -0.05, rz = zf - 0.09; tile(base, A, 0.39); horse(body, A, gl, zf);
        const up = new Kit(); lames(up, A, 0.55, 0.78, 0.175, 0.118, 3, 0.92); torso(up, A, 0.7, 0.93, 0.135); up.add(G.tor(0.115, 0.018, TAU, 22), A.m, 0, 0.745, 0, Math.PI / 2, 0, 0, 1.06, 0.86, 1); face(up, A, 1.02, 0.074); brow(up, A, 1.015, 0.074); beard(up, A.beard, 0.985, 0.062, 0.62); helm(up, A, 1.068, 0.074); up.add(G.robe(0.5, 0.21, 0.93, 0.1, 7, 0.1, 0.9, Math.PI * 0.62, Math.PI * 1.38, 1), A.cl, 0, 0, -0.02).add(G.robe(0.5, 0.204, 0.93, 0.096, 7, 0.1, 0.9, Math.PI * 1.38, Math.PI * 0.62, 1), A.cl2, 0, 0, -0.02);
        [-1, 1].forEach(s => up.add(G.sweep([[s * 0.08, 0.7, 0, 0.056], [s * 0.17, 0.63, 0.08, 0.052], [s * 0.19, 0.52, 0.075, 0.042]], { n: 9, m: 10 }), A.cl2).add(G.sweep([[s * 0.19, 0.53, 0.076, 0.046], [s * 0.187, 0.425, 0.05, 0.036], [s * 0.19, 0.412, 0.1, 0.034], [s * 0.192, 0.41, 0.16, 0.014]], { n: 8, m: 8 }), A.d)); merge(body, up, 0, 0, rz);
        eyes(gl, 1.024, rz + 0.066, 0.028, 0.011);
        arm(aR, A, -1, -0.07, -0.13, 0.1, 0.036); merge(aR, glaive(A, 0.42, 0.42, 1), -0.08, -0.12, 0.115, 0.3, 0.16);
        arm(aL, A, 1, 0.0, -0.17, 0.12, 0.036); aL.add(G.sweep([[0, -0.17, 0.13, 0.008], [-0.06, -0.14, 0.26, 0.007], [-0.1, -0.09, 0.4, 0.007]], { n: 8, m: 5 }), A.m);
        return { h: 1.32, r: 0.38, R: [-0.15, 0.895, rz], L: [0.15, 0.895, rz], piv: [0, 0.17, -0.26], base, body, aR, aL, gl };
      },
      E(A) {   // 상: 누각을 얹은 싸움 코끼리 (aR = 코 · aL = 깃발)
        const [base, body, aR, aL, gl] = kits(); tile(base, A, 0.41); const IV = '#FFF6DC';
        body.add(G.sweep([[0, 0.52, -0.36, 0.05], [0, 0.55, -0.29, 0.165], [0, 0.57, -0.12, 0.215], [0, 0.565, 0.05, 0.2], [0, 0.62, 0.17, 0.13], [0, 0.68, 0.24, 0.09]], { n: 20, m: 20, flat: 0.92 }), A.s2).add(G.sph(0.138, 22, 16), A.s2, 0, 0.73, 0.25, 0, 0, 0, 0.94, 1.08, 0.98); [-1, 1].forEach(s => { body.add(G.sph(0.075, 14, 10), A.s2, s * 0.045, 0.825, 0.265)
          .add(G.sweep([[s * 0.1, 0.8, 0.2, 0.05], [s * 0.2, 0.78, 0.15, 0.1], [s * 0.26, 0.7, 0.13, 0.115], [s * 0.225, 0.58, 0.15, 0.07], [s * 0.17, 0.52, 0.17, 0.008]], { n: 14, m: 12, flat: 1, thin: 0.14 }), A.s2).add(G.sweep([[s * 0.14, 0.775, 0.187, 0.03], [s * 0.21, 0.755, 0.17, 0.07], [s * 0.245, 0.69, 0.152, 0.078], [s * 0.21, 0.6, 0.167, 0.03]], { n: 9, m: 10, flat: 1, thin: 0.12 }), A.cl).add(G.sph(0.018, 8, 6), A.m, s * 0.215, 0.545, 0.165)
          .add(G.sweep([[s * 0.07, 0.655, 0.32, 0.03], [s * 0.1, 0.575, 0.4, 0.027], [s * 0.1, 0.55, 0.49, 0.021], [s * 0.07, 0.6, 0.575, 0.003]], { n: 13, m: 10 }), IV).add(G.tor(0.031, 0.01, TAU, 14), A.m, s * 0.09, 0.6, 0.375, 0.9, s * 0.3).add(G.tor(0.026, 0.007, TAU, 14), A.m, s * 0.101, 0.556, 0.455, 0.25);
          [0.14, -0.24].forEach(z => { body.add(G.sweep([[s * 0.115, 0.48, z, 0.092], [s * 0.125, 0.34, z + 0.01, 0.073], [s * 0.127, 0.23, z, 0.066], [s * 0.127, 0.172, z + 0.004, 0.077]], { n: 10, m: 14 }), A.s2).add(G.tor(0.07, 0.014, TAU, 18), A.m, s * 0.127, 0.255, z, Math.PI / 2); for (let i = -1; i <= 1; i++) body.add(G.sph(0.018, 7, 5), IV, s * 0.127 + i * 0.036, 0.178, z + 0.066 - Math.abs(i) * 0.012, 0, 0, 0, 1, 1.1, 0.6); }); });
        body.add(G.sweep([[0, 0.9, 0.23, 0.05], [0, 0.875, 0.33, 0.066], [0, 0.78, 0.385, 0.05], [0, 0.7, 0.392, 0.012]], { n: 10, m: 12, flat: 1, thin: 0.3 }), A.m); gem(body, A, 0, 0.83, 0.383, 0.026); body.add(G.sweep([[0, 0.55, -0.38, 0.016], [0.02, 0.42, -0.41, 0.012], [0.03, 0.32, -0.39, 0.02]], { n: 7, m: 6 }), A.d);
        body.add(G.robe(0.4, 0.262, 0.8, 0.12, 12, 0.05, 0.98, 0, TAU, 0.62), A.cl, 0, 0, -0.1); hem(body, A.m, 0.4, 0.262, 12, 0.05, 0.98, 0.014, -0.1); [-1, 1].forEach(s => { [-0.18, 0.0].forEach((z, i) => scroll(body, A.m, s * 0.256, 0.55, z, 0.05, 0, s * Math.PI / 2, 0, i ^ (s < 0), 0.008)); gem(body, A, s * 0.262, 0.6, -0.1, 0.028, s * Math.PI / 2); });
        body.add(G.box(0.34, 0.05, 0.32, 0.02), A.m, 0, 0.815, -0.1).add(G.box(0.3, 0.1, 0.028, 0.012), A.wood, 0, 0.88, 0.035).add(G.box(0.3, 0.1, 0.028, 0.012), A.wood, 0, 0.88, -0.235); [-1, 1].forEach(s => { body.add(G.box(0.028, 0.1, 0.27, 0.012), A.wood, s * 0.146, 0.88, -0.1).add(G.sweep([[s * 0.15, 0.935, 0.04, 0.012], [s * 0.15, 0.935, -0.24, 0.012]], { n: 2, m: 6 }), A.m); [0.035, -0.235].forEach(z => body.add(G.cyl(0.013, 0.013, 0.34, 8), A.m, s * 0.146, 1.0, z)); });
        // 네모 누각 지붕 (처마 끝이 들린 기와)
        { const p = [], ix = [], n = 8, L = [[0.27, 0], [0.21, 0.022], [0.14, 0.062], [0.075, 0.12], [0.03, 0.18]]; L.forEach(([r, y], j) => { for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU + Math.PI / 4, q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), c = Math.pow(Math.abs(Math.sin(2 * a)), 5); p.push(Math.sin(a) / q * r, y + (j === 0 ? c * 0.05 : j === 1 ? c * 0.016 : 0), Math.cos(a) / q * r); } }); for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < n * 4; i++) { const a = j * n * 4 + i, b = j * n * 4 + (i + 1) % (n * 4), d = a + n * 4, f = b + n * 4; ix.push(a, b, d, b, f, d); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); body.add(g, A.cl, 0, 1.15, -0.1); const e = []; for (let i = 0; i < 32; i++) e.push([p[i * 3], p[i * 3 + 1] + 1.15, p[i * 3 + 2] - 0.1]); body.add(G.wire(e, 0.012, 64, true, 6), A.m); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, x = Math.sin(a) * 1.414, z = Math.cos(a) * 1.414; body.add(G.wire([[x * 0.27, 1.205, z * 0.27 - 0.1], [x * 0.19, 1.185, z * 0.19 - 0.1], [x * 0.09, 1.262, z * 0.09 - 0.1], [x * 0.03, 1.335, z * 0.03 - 0.1]], 0.011, 14, false, 6), A.m).add(G.sph(0.015, 7, 5), A.g, x * 0.272, 1.18, z * 0.272 - 0.1); } body.add(G.sph(0.032, 10, 8), A.m, 0, 1.345, -0.1).add(G.sph(0.02, 8, 6), A.g, 0, 1.385, -0.1); }
        { const q = new Kit(); trooper(q, A, null, false); put(body, q, 0, 0.56, -0.1, 0.6); }
        // 코
        aR.add(G.sweep([[0, 0.05, -0.04, 0.072], [0, -0.04, 0.045, 0.062], [0, -0.17, 0.075, 0.05], [0, -0.3, 0.06, 0.04], [0, -0.39, 0.075, 0.032], [0, -0.41, 0.13, 0.025], [0, -0.375, 0.165, 0.017]], { n: 20, m: 13 }), A.s2); [[-0.1, 0.064, 0.058], [-0.21, 0.073, 0.048]].forEach(([y, z, r]) => aR.add(G.tor(r, 0.01, TAU, 18), A.m, 0, y, z, Math.PI / 2 + 0.1));
        aL.add(G.sweep([[0, -0.1, 0, 0.012], [0, 0.55, 0, 0.009]], { n: 3, m: 6 }), A.wood).add(G.sweep([[0, 0.53, 0, 0.011], [0, 0.58, 0, 0.022], [0, 0.66, 0, 0.002]], { n: 5, m: 7, flat: 1, thin: 0.5 }), A.m).add(G.flag(0.28, 0.2), A.cl, 0, 0.5, 0, 0, Math.PI / 2 + 0.5).add(G.flag(0.29, 0.03), A.m, 0, 0.41, 0, 0, Math.PI / 2 + 0.5);
        eyes(gl, 0.74, 0.345, 0.092, 0.015);
        return { h: 1.4, r: 0.41, R: [0, 0.7, 0.37], L: [0.13, 0.95, -0.25], piv: [0, 0.17, -0.2], base, body, aR, aL, gl };
      },
      C(A) {   // 차: 말 두 마리가 끄는 전차 (aR·aL = 바퀴)
        const [base, body, aR, aL, gl] = kits(), cz = -0.2; tile(base, A, 0.42);
        { const h = new Kit(), e = new Kit(); horse(h, A, e, -0.05, true); [-1, 1].forEach(s => { put(body, h, s * 0.105, 0.155 * 0.44, 0.2, 0.56); put(gl, e, s * 0.105, 0.155 * 0.44, 0.2, 0.56); }); }
        body.add(G.box(0.36, 0.04, 0.3, 0.016), A.wood, 0, 0.375, cz).add(G.sweep([[-0.2, 0.335, cz, 0.018], [0.2, 0.335, cz, 0.018]], { n: 2, m: 7, side: 'z' }), A.wood);
        body.add(G.sweep([[0, 0.36, cz + 0.1, 0.014], [0, 0.4, 0.05, 0.014], [0, 0.46, 0.27, 0.012]], { n: 7, m: 6 }), A.m).add(G.sweep([[-0.16, 0.45, 0.25, 0.01], [0, 0.475, 0.25, 0.014], [0.16, 0.45, 0.25, 0.01]], { n: 6, m: 6, side: 'z' }), A.m);
        // 앞 가리개와 옆 난간
        { const q = new Kit(); q.add(G.box(0.36, 0.22, 0.035, 0.016), A.cl).add(G.wire([[-0.17, -0.1, 0.017], [0.17, -0.1, 0.017], [0.176, 0.05, 0.017], [0.13, 0.115, 0.017], [0, 0.13, 0.017], [-0.13, 0.115, 0.017], [-0.176, 0.05, 0.017]], 0.012, 46, true, 6), A.m).add(G.sph(0.055, 14, 10), A.m, 0, 0.01, 0.014, 0, 0, 0, 1, 1, 0.5); gem(q, A, 0, 0.01, 0.042, 0.022); [-1, 1].forEach(s => scroll(q, A.m, s * 0.1, 0.02, 0.022, 0.042, 0, 0, 0, s < 0, 0.007)); merge(body, q, 0, 0.5, cz + 0.145, 0.12); }
        [-1, 1].forEach(s => { body.add(G.box(0.03, 0.15, 0.26, 0.013), A.cl, s * 0.17, 0.465, cz - 0.01).add(G.sweep([[s * 0.17, 0.6, cz + 0.13, 0.013], [s * 0.172, 0.55, cz, 0.013], [s * 0.17, 0.52, cz - 0.14, 0.013]], { n: 6, m: 6 }), A.m); gem(body, A, s * 0.187, 0.46, cz, 0.02, s * Math.PI / 2); });
        body.add(G.sweep([[0.0, 0.38, cz - 0.12, 0.012], [0.0, 1.17, cz - 0.12, 0.009]], { n: 3, m: 7 }), A.m); parasol(body, A, 0, 1.12, cz - 0.1, 0.27, 0.13);
        { const q = new Kit(), e = new Kit(); trooper(q, A, e, false); arm(q, A, -1, 0, 0, 0, 0.001); put(body, q, 0, 0.16, cz + 0.0, 0.8); put(gl, e, 0, 0.16, cz + 0.0, 0.8); [-1, 1].forEach(s => { const r = new Kit(); arm(r, A, s, s < 0 ? -0.07 : -0.02, -0.12, 0.13, 0.037); put(body, r, s * 0.134, 0.16 + 0.655 * 0.8, cz, 0.8); }); merge(body, glaive(A, 0.3, 0.42, 0.9), -0.2, 0.6, cz + 0.11, 0.12, 0.14); body.add(G.sweep([[0.12, 0.59, cz + 0.11, 0.007], [0.09, 0.56, 0.1, 0.006], [0.1, 0.55, 0.32, 0.006]], { n: 7, m: 5 }), A.d); }
        merge(aR, wheel(A, -1, 0.185), 0, 0, 0); merge(aL, wheel(A, 1, 0.185), 0, 0, 0);
        return { h: 1.32, r: 0.42, R: [-0.215, 0.345, cz], L: [0.215, 0.345, cz], wheel: 0.185, piv: [0, 0.3, cz], base, body, aR, aL, gl };
      },
      P(A) {   // 포: 용머리 대포와 포수 (aR·aL = 바퀴)
        const [base, body, aR, aL, gl] = kits(); tile(base, A, 0.42); const el = 0.42, by = 0.47, bz = 0.0;
        [-1, 1].forEach(s => { body.add(G.sweep([[s * 0.115, 0.46, 0.14, 0.05], [s * 0.115, 0.47, 0.0, 0.066], [s * 0.115, 0.36, -0.16, 0.052], [s * 0.1, 0.22, -0.32, 0.036]], { n: 14, m: 10, flat: 0.5 }), A.cl).add(G.sweep([[s * 0.142, 0.47, 0.15, 0.009], [s * 0.147, 0.495, 0.0, 0.009], [s * 0.143, 0.38, -0.16, 0.009], [s * 0.12, 0.24, -0.31, 0.009]], { n: 12, m: 5 }), A.m); gem(body, A, s * 0.15, 0.44, 0.02, 0.024, s * Math.PI / 2); });
        body.add(G.sweep([[-0.2, 0.33, -0.02, 0.02], [0.2, 0.33, -0.02, 0.02]], { n: 2, m: 8, side: 'z' }), A.wood).add(G.box(0.2, 0.035, 0.09, 0.014), A.wood, 0, 0.29, -0.2);
        const q = new Kit(); q.add(G.turn([[0, -0.29], [0.03, -0.28], [0.036, -0.255], [0.02, -0.235], [0.07, -0.22], [0.108, -0.18], [0.118, -0.1], [0.108, 0.02], [0.094, 0.14], [0.088, 0.24], [0.1, 0.29], [0.112, 0.32], [0.1, 0.35], [0.066, 0.352], [0.062, 0.25], [0, 0.24]], 28), BRONZE); [[-0.2, 0.103, 0.014], [-0.06, 0.12, 0.013], [0.06, 0.106, 0.012], [0.2, 0.094, 0.012]].forEach(([y, r, t]) => q.add(G.tor(r, t, TAU, 28), A.m, 0, y, 0, Math.PI / 2)); bead(q, A.g, -0.13, 0.12, 10, 0.012); q.add(G.sph(0.06, 12, 8), '#1A0A06', 0, 0.3, 0, 0, 0, 0, 1, 0.4, 1);
        // 용머리: 위턱·아래턱·뿔·갈기 (포 축 = y, 위쪽 = -z)
        q.add(G.sweep([[0, 0.2, -0.085, 0.05], [0, 0.32, -0.125, 0.066], [0, 0.42, -0.115, 0.05], [0, 0.48, -0.125, 0.032], [0, 0.505, -0.14, 0.006]], { n: 14, m: 12, flat: 1.25, thin: 0.7 }), A.cl).add(G.sweep([[0, 0.26, 0.085, 0.04], [0, 0.36, 0.105, 0.045], [0, 0.44, 0.085, 0.026], [0, 0.47, 0.065, 0.004]], { n: 10, m: 10, flat: 1.2, thin: 0.6 }), A.cl);
        [-1, 1].forEach(s => { q.add(G.sph(0.026, 10, 8), A.m, s * 0.055, 0.33, -0.165).add(G.sweep([[s * 0.045, 0.27, -0.16, 0.02], [s * 0.075, 0.17, -0.22, 0.017], [s * 0.095, 0.08, -0.21, 0.012], [s * 0.1, 0.0, -0.245, 0.002]], { n: 10, m: 7 }), A.bl).add(G.sweep([[s * 0.03, 0.47, -0.13, 0.008], [s * 0.1, 0.5, -0.13, 0.007], [s * 0.15, 0.44, -0.08, 0.006], [s * 0.17, 0.47, -0.02, 0.001]], { n: 10, m: 5 }), A.m); for (let i = 0; i < 3; i++) q.add(G.sweep([[s * 0.09, 0.3 - i * 0.03, -0.06 + i * 0.06, 0.026], [s * 0.135, 0.24 - i * 0.03, -0.07 + i * 0.065, 0.026], [s * 0.15, 0.13 - i * 0.03, -0.05 + i * 0.07, 0.002]], { n: 7, m: 7, flat: 1, thin: 0.5 }), i % 2 ? A.cl2 : A.m).add(G.sweep([[s * (0.028 + i * 0.017), 0.46 - i * 0.04, -0.09, 0.011], [s * (0.028 + i * 0.017), 0.462 - i * 0.04, -0.045, 0.001]], { n: 2, m: 5 }), A.bl); });
        merge(body, q, 0, by, bz, Math.PI / 2 - el); const E0 = new Kit(); [-1, 1].forEach(s => E0.add(G.sph(0.018, 8, 6), '#FFFFFF', s * 0.062, 0.342, -0.178)); merge(gl, E0, 0, by, bz, Math.PI / 2 - el);
        { const f = new Kit(), e = new Kit(); trooper(f, A, e, true); put(body, f, 0, 0.045, -0.31, 0.72); put(gl, e, 0, 0.045, -0.31, 0.72); [-1, 1].forEach(s => { const r = new Kit(); arm(r, A, s, s < 0 ? -0.05 : 0.03, -0.08, 0.15, 0.037); if (s < 0) r.add(G.sweep([[-0.05, -0.14, 0.16, 0.012], [-0.05, 0.08, 0.17, 0.014]], { n: 3, m: 6 }), A.wood).add(G.sph(0.03, 10, 8), A.g, -0.05, 0.1, 0.17); put(body, r, s * 0.121, 0.045 + 0.655 * 0.72, -0.31, 0.72); }); }
        merge(aR, wheel(A, -1, 0.175), 0, 0, 0); merge(aL, wheel(A, 1, 0.175), 0, 0, 0);
        return { h: 0.98, r: 0.42, R: [-0.215, 0.335, -0.02], L: [0.215, 0.335, -0.02], wheel: 0.175, piv: [0, 0.17, -0.2], orb: [0, by + Math.sin(el) * 0.42, bz + Math.cos(el) * 0.42], fuse: [0, by - Math.sin(el) * 0.2 + 0.1, bz - Math.cos(el) * 0.2], base, body, aR, aL, gl };
      },
      A(A) {   // 사: 깃털 부채를 든 책사
        const [base, body, aR, aL, gl] = kits(); tile(base, A, 0.35);
        base.add(G.robe(0.155, 0.27, 0.74, 0.1, 11, 0.085, 0.94, 0, TAU, 1.35), A.bl === '#F4F8FF' ? '#F2F7EE' : '#F6E3CF'); hem(base, A.m, 0.165, 0.268, 11, 0.085, 0.94, 0.015);
        body.add(G.robe(0.27, 0.262, 0.96, 0.085, 9, 0.08, 0.92, Math.PI * 0.09, Math.PI * 1.91, 1.3), A.cl); { const a = [Math.PI * 0.09, Math.PI * 1.91]; a.forEach(q => { const e = []; for (let i = 0; i <= 10; i++) { const v = i / 10, w = Math.pow(v, 1.3), f = Math.cos(q * 9) * 0.6 + Math.cos(q * 4.5 + 1.3) * 0.4, r = mix(0.085, 0.262, w) * (1 + f * 0.08 * (0.25 + v)) + 0.003; e.push([Math.sin(q) * r, mix(0.96, 0.27, v), Math.cos(q) * r * 0.92]); } body.add(G.wire(e, 0.014, 20, false, 6), A.m); }); }
        body.add(G.tor(0.128, 0.022, TAU, 26), A.m, 0, 0.7, 0, Math.PI / 2, 0, 0, 1.06, 0.98, 1).add(G.sweep([[0, 0.7, 0.13, 0.03], [0, 0.55, 0.168, 0.034], [0, 0.4, 0.21, 0.036]], { n: 8, m: 9, flat: 1, thin: 0.25 }), A.cl2); gem(body, A, 0, 0.7, 0.138, 0.028); [0.56, 0.45].forEach((y, i) => [-1, 1].forEach(s => scroll(body, A.m, s * 0.02, y, 0.182 + i * 0.026, 0.018, -0.25, 0, 0, s < 0, 0.004)));
        body.add(G.robe(0.8, 0.19, 0.985, 0.075, 8, 0.05, 0.86, 0, TAU, 0.8), A.cl2); hem(body, A.m, 0.8, 0.19, 8, 0.05, 0.86, 0.011);
        face(body, A, 1.055, 0.084); brow(body, A, 1.052, 0.084, A.beard); beard(body, A.beard, 1.018, 0.072, 1); body.add(G.sph(0.088, 18, 12), A.hair, 0, 1.075, -0.018, 0, 0, 0, 0.98, 1.0, 0.95);
        // 관 (주름 잡힌 높은 모자와 늘어진 끈)
        body.add(G.sweep([[0, 1.115, 0.0, 0.094], [0, 1.2, -0.006, 0.1], [0, 1.29, -0.02, 0.112], [0, 1.325, -0.028, 0.1]], { n: 10, m: 18, flat: 1, thin: 0.82 }), A.cl2).add(G.tor(0.096, 0.016, TAU, 26), A.m, 0, 1.125, 0, Math.PI / 2, 0, 0, 1, 0.86, 1); [-0.06, -0.02, 0.02, 0.06].forEach(x => body.add(G.sweep([[x, 1.14, 0.075 - Math.abs(x) * 0.35, 0.01], [x * 1.1, 1.24, 0.078 - Math.abs(x) * 0.35, 0.013], [x * 1.2, 1.33, 0.052 - Math.abs(x) * 0.35, 0.009]], { n: 6, m: 5 }), A.m)); gem(body, A, 0, 1.14, 0.094, 0.022); [-1, 1].forEach(s => body.add(G.sweep([[s * 0.05, 1.2, -0.08, 0.016], [s * 0.08, 1.1, -0.13, 0.022], [s * 0.07, 0.95, -0.17, 0.024], [s * 0.1, 0.8, -0.215, 0.02]], { n: 9, m: 7, flat: 1, thin: 0.3 }), A.cl));
        eyes(gl, 1.062, 0.0735, 0.031, 0.0125);
        const bell = s => G.sweep([[0, 0, 0, 0.05], [s * 0.045, -0.09, 0.03, 0.058], [s * 0.052, -0.14, 0.09, 0.066], [s * 0.05, -0.155, 0.145, 0.084]], { n: 12, m: 14, noCap: 1 }), cuff = (k, s) => k.add(bell(s), A.cl).add(G.tor(0.082, 0.013, TAU, 22), A.m, s * 0.05, -0.155, 0.146, 0.25).add(G.sph(0.062, 14, 10), A.cl, s * 0.012, 0.012, 0, 0, 0, s * -0.4, 1.1, 0.7, 1.1);
        cuff(aR, -1).add(G.sph(0.034, 12, 9), A.s, -0.058, -0.15, 0.175); { const f = new Kit(); f.add(G.sweep([[0, -0.1, 0, 0.012], [0, 0.03, 0, 0.014], [0, 0.09, 0, 0.018]], { n: 5, m: 7 }), A.wood).add(G.sph(0.03, 10, 8), A.m, 0, 0.09, 0, 0, 0, 0, 1.3, 1, 0.6).add(G.sph(0.016, 8, 6), A.g, 0, 0.09, 0.02); for (let i = 0; i < 11; i++) { const a = (i - 5) / 5 * 1.18, l = 0.32 - Math.abs(i - 5) * 0.013, sx = Math.sin(a), cy = Math.cos(a), z = (i % 2) * 0.008; f.add(G.sweep([[sx * 0.03, 0.09 + cy * 0.03, z, 0.012], [sx * l * 0.5, 0.09 + cy * l * 0.5, z, 0.031], [sx * l * 0.85, 0.09 + cy * l * 0.85, z, 0.034], [sx * l, 0.09 + cy * l, z, 0.006]], { n: 7, m: 7, flat: 1, thin: 0.2 }), '#FFFDF2').add(G.sph(0.02, 7, 5), i % 2 ? A.cl : A.m, sx * l * 0.86, 0.09 + cy * l * 0.86, z + 0.005, 0, 0, -a, 0.75, 1.3, 0.5); } merge(aR, f, -0.06, -0.12, 0.185, 0.1, 0.12); }
        cuff(aL, 1).add(G.sph(0.034, 12, 9), A.s, 0.045, -0.145, 0.175); { const f = new Kit(); f.add(G.cyl(0.03, 0.03, 0.2, 14), '#F4DDA8').add(G.sph(0.034, 10, 8), A.m, 0, 0.1, 0, 0, 0, 0, 1, 0.6, 1).add(G.sph(0.034, 10, 8), A.m, 0, -0.1, 0, 0, 0, 0, 1, 0.6, 1).add(G.tor(0.032, 0.008, TAU, 14), A.cl, 0, 0, 0, Math.PI / 2); merge(aL, f, 0.02, -0.12, 0.2, 0.3, 1.2); }
        return { h: 1.36, r: 0.33, piv: [0, 0.66, 0], R: [-0.115, 0.87, 0], L: [0.115, 0.87, 0], orb: [-0.1, 0.25, 0.22], base, body, aR, aL, gl };
      },
      K(A) {   // 궁: 초 = 꿩 깃 투구의 패왕 · 한 = 구슬 면류관의 황제
        const [base, body, aR, aL, gl] = kits(), CH = A === ARMY.w; tile(base, A, 0.44); const FUR = '#FBF6E8';
        base.add(G.robe(0.155, 0.28, 0.78, 0.135, 10, 0.075, 0.88, 0, TAU, 1.2), CH ? A.s : A.cl2); hem(base, A.m, 0.165, 0.279, 10, 0.075, 0.88, 0.016); base.add(G.sweep([[0, 0.76, 0.125, 0.06], [0, 0.55, 0.178, 0.068], [0, 0.35, 0.235, 0.075], [0, 0.22, 0.272, 0.07]], { n: 10, m: 12, flat: 1, thin: 0.22 }), A.cl); [0.32, 0.45, 0.58].forEach((y, i) => { const z = 0.262 - i * 0.034; [-1, 1].forEach(s => scroll(base, A.m, s * 0.034, y, z, 0.03, -0.22, 0, 0, s < 0, 0.006)); }); gem(base, A, 0, 0.255, 0.282, 0.022); cape(base, A, 1.0, 0.16, 0.19, 0.36, true);
        [0.32, 0.5, 0.68].forEach((y, i) => { const z = -[0.314, 0.27, 0.234][i]; [-1, 1].forEach(s => { scroll(base, A.m, s * 0.06, y, z - 0.012, 0.055 - i * 0.005, 0.2, 0, 0, s < 0, 0.009); scroll(base, A.m, s * 0.05, y - 0.075, z - 0.028, 0.032, 0.2, 0, Math.PI, s > 0, 0.006); }); gem(base, A, 0, y - 0.03, z - 0.02, 0.026, Math.PI); });
        lames(body, A, 0.5, 0.79, 0.215, 0.15, 4, 0.86); torso(body, A, 0.68, 1.06, 0.195, 1.04); body.add(G.tor(0.152, 0.028, TAU, 30), A.m, 0, 0.765, 0, Math.PI / 2, 0, 0, 1.08, 0.84, 1).add(G.sph(0.05, 14, 10), A.m, 0, 0.765, 0.128, 0, 0, 0, 1.1, 1, 0.5); gem(body, A, 0, 0.765, 0.152, 0.032);
        body.add(G.robe(0.975, 0.262, 1.13, 0.09, 12, 0.05, 0.88, 0, TAU, 0.62), FUR); { const p = []; for (let i = 0; i <= 16; i++) { const a = -1.15 + i / 16 * 2.3; p.push([Math.sin(a) * 0.2, 1.03 - Math.cos(a) * 0.09, 0.09 + Math.cos(a) * 0.1]); } body.add(G.wire(p, 0.013, 26, false, 6), A.m); gem(body, A, 0, 0.93, 0.2, 0.03); }
        face(body, A, 1.215, 0.096); brow(body, A, 1.212, 0.096, A.beard === '#F4F1E4' ? A.hair : A.beard); beard(body, CH ? A.hair : A.beard, 1.175, 0.084, 1.08); body.add(G.sph(0.1, 18, 12), A.hair, 0, 1.235, -0.022, 0, 0, 0, 0.98, 1, 0.95);
        if (CH) {   // 뿔 장식 투구 + 길게 휘어진 꿩 깃 둘
          body.add(G.turn([[0.128, 1.262], [0.13, 1.29], [0.12, 1.36], [0.085, 1.42], [0.04, 1.46], [0, 1.47]], 28), A.m).add(G.tor(0.13, 0.019, TAU, 30), A.cl, 0, 1.275, 0, Math.PI / 2).add(G.sweep([[0, 1.45, 0, 0.026], [0, 1.52, 0, 0.034], [0, 1.6, 0, 0.002]], { n: 6, m: 8 }), A.m); gem(body, A, 0, 1.335, 0.124, 0.034); gem(body, A, 0, 1.52, 0.03, 0.016); body.add(G.robe(1.09, 0.17, 1.275, 0.122, 9, 0.05, 0.95, Math.PI * 0.4, Math.PI * 1.6, 1.1), A.s2, 0, 0, -0.005);
          [-1, 1].forEach(s => { body.add(G.sweep([[s * 0.03, 1.36, 0.115, 0.02], [s * 0.1, 1.4, 0.125, 0.021], [s * 0.15, 1.48, 0.12, 0.015], [s * 0.145, 1.58, 0.11, 0.002]], { n: 11, m: 8 }), A.m).add(G.sweep([[s * 0.06, 1.42, -0.03, 0.012], [s * 0.13, 1.62, -0.08, 0.02], [s * 0.22, 1.78, -0.2, 0.022], [s * 0.31, 1.8, -0.36, 0.019], [s * 0.38, 1.7, -0.5, 0.003]], { n: 18, m: 7, flat: 1, thin: 0.5 }), A.cl); for (let i = 0; i < 5; i++) { const u = 0.2 + i * 0.17, x = mix(0.1, 0.36, u), y = 1.42 + Math.sin(u * 2.3) * 0.39, z = -0.03 - Math.pow(u, 1.6) * 0.46; body.add(G.sph(0.022, 8, 6), i % 2 ? A.bl : A.m, s * x, y, z, 0, 0, 0, 0.9, 0.6, 1); } });
        } else {   // 면류관: 앞뒤로 구슬 줄이 늘어진 네모 판
          body.add(G.turn([[0.108, 1.27], [0.11, 1.3], [0.106, 1.39], [0.1, 1.4], [0, 1.4]], 28), A.cl2).add(G.tor(0.11, 0.018, TAU, 30), A.m, 0, 1.285, 0, Math.PI / 2).add(G.tor(0.106, 0.012, TAU, 28), A.m, 0, 1.37, 0, Math.PI / 2); gem(body, A, 0, 1.33, 0.108, 0.026); { const q = new Kit(); q.add(G.box(0.235, 0.026, 0.42, 0.011), A.d).add(G.wire([[-0.115, 0, -0.205], [0.115, 0, -0.205], [0.119, 0, 0], [0.115, 0, 0.205], [-0.115, 0, 0.205], [-0.119, 0, 0]], 0.013, 46, true, 6), A.m).add(G.sph(0.026, 9, 7), A.m, 0, 0.02, 0); [-1, 1].forEach(z => { for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) q.add(G.sph(0.0095, 6, 5), j % 2 ? A.bl : A.g, (i - 3) * 0.034, -0.022 - j * 0.024, z * 0.205); }); merge(body, q, 0, 1.42, 0.01, 0.07); }
          body.add(G.sweep([[-0.17, 1.33, 0, 0.012], [0, 1.335, 0, 0.012], [0.17, 1.33, 0, 0.012]], { n: 4, m: 6, side: 'z' }), A.m); [-1, 1].forEach(s => { body.add(G.sph(0.02, 8, 6), A.g, s * 0.178, 1.33, 0).add(G.sweep([[s * 0.17, 1.32, 0.0, 0.006], [s * 0.15, 1.18, 0.04, 0.006], [s * 0.12, 1.02, 0.12, 0.006]], { n: 7, m: 5 }), A.cl); });
        }
        eyes(gl, 1.224, 0.084, 0.036, 0.0142);
        arm(aR, A, -1, 0.0, -0.22, 0.2, 0.05); sword(aR, A, 0.0, -0.21, 0.215, 0.6, 0.044, 0.2, 0.26);
        arm(aL, A, 1, 0.02, -0.25, 0.13, 0.05); { const q = new Kit(); q.add(G.box(0.1, 0.06, 0.1, 0.012), A.g).add(G.box(0.115, 0.022, 0.115, 0.008), A.m, 0, 0.04, 0).add(G.sweep([[0, 0.05, -0.035, 0.02], [0, 0.085, -0.01, 0.024], [0, 0.075, 0.03, 0.02], [0, 0.1, 0.045, 0.004]], { n: 9, m: 8 }), A.m); merge(aL, q, 0.02, -0.18, 0.17, 0); }   // 옥새
        return { h: CH ? 1.62 : 1.5, r: 0.42, piv: [0, 0.74, 0], R: [-0.215, 1.0, 0], L: [0.215, 1.0, 0], base, body, aR, aL, gl };
      }
    };
    const TYPES = 'KCPHEAS', CAP = { K: 1, C: 2, P: 2, H: 2, E: 2, A: 2, S: 5 };
    const stoneM = {
      w: keep(new T.MeshStandardMaterial({ vertexColors: true, map: TEX.map, normalMap: TEX.nor, normalScale: new T.Vector2(0.55, 0.55), roughness: 0.52, metalness: 0.04, side: T.DoubleSide })),
      b: keep(new T.MeshStandardMaterial({ vertexColors: true, map: TEX.map, normalMap: TEX.nor, normalScale: new T.Vector2(0.55, 0.55), roughness: 0.44, metalness: 0.1, side: T.DoubleSide }))
    };
    // 금속(금·은)은 번쩍이고 보석은 스스로 빛남
    [stoneM.w, stoneM.b].forEach(m => { m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mt;varying float vMt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMt=mt;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMt;').replace('#include <map_fragment>', '#include <map_fragment>\nif(vMt>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92),.8);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.27,min(vMt,1.));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.72,vMt>1.5?0.:min(vMt,1.));').replace('#include <normal_fragment_maps>', 'vec3 nG=normal;\n#include <normal_fragment_maps>\nif(vMt>0.)normal=normalize(mix(normal,nG,.8));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(vMt>1.5?.95:vMt*.1);');
    }; });
    const glowM = { w: keep(new T.MeshBasicMaterial({ color: lin(ARMY.w.glow).multiplyScalar(1.7), toneMapped: false })), b: keep(new T.MeshBasicMaterial({ color: lin(ARMY.b.glow).multiplyScalar(1.9), toneMapped: false })) };
    const KIND = {};   // 'wS' → { h, r, 부품별 InstancedMesh }
    for (const c of ['w', 'b']) for (const t of TYPES) {
      DET = { S: 0.46, C: 0.36, E: 0.58, H: 0.62 }[t] || 0.5; const lo = MODEL[t](ARMY[c]); DET = 1; let hi = null; const K = KIND[c + t] = { lo: {}, h: lo.h, r: lo.r, R: lo.R, L: lo.L, wheel: lo.wheel || 0, piv: lo.piv, orb: lo.orb, fuse: lo.fuse, im: {} };
      const bake = d => { const o2 = {}; for (const part of ['base', 'body', 'aR', 'aL', 'gl']) o2[part] = d[part].geo(part === 'base' ? [0, 0.5, 0.6] : part === 'body' ? [0.15, d.h * 0.7, 0.7] : null); return o2; };
      K.lo = bake(lo); Object.defineProperty(K, 'geo', { get() { if (!hi) { DET = 1; hi = bake(MODEL[t](ARMY[c])); } return hi; } });   // 촘촘한 모양은 처음 싸울 때 만듦 (여는 시간 줄이기)
      for (const part in K.lo) { const im = new T.InstancedMesh(K.lo[part], part === 'gl' ? glowM[c] : stoneM[c], CAP[t]); im.frustumCulled = false; im.count = 0; if (part !== 'gl') { im.castShadow = true; im.receiveShadow = true; } S.add(im); K.im[part] = im; }
    }
    // 멀리서 볼 때는 가벼운 모양, 싸우는 둘만 촘촘한 모양
    const lod = (...hi) => { for (const k in KIND) { const K = KIND[k], g = hi.includes(k) ? K.geo : K.lo; for (const q in K.im) K.im[q].geometry = g[q]; } };

    /* ---------- 말 하나 (뼈대: 뿌리 → 몸통 → 움직이는 부품 둘) ---------- */
    let men = [];
    function man(p, sq) {
      const c = p[0], t = p[1], K = KIND[p], root = new T.Object3D(), body = new T.Object3D(), inner = new T.Object3D(), aR = new T.Object3D(), aL = new T.Object3D();
      root.add(body); body.position.fromArray(K.piv); body.add(inner); inner.position.set(-K.piv[0], -K.piv[1], -K.piv[2]); inner.add(aR); aR.position.fromArray(K.R); inner.add(aL); aL.position.fromArray(K.L);
      const m = { c, t, K, sq, root, body, inner, aR, aL, face: c === 'w' ? Math.PI : 0, dead: false, hide: false };
      root.rotation.y = m.face; if (sq >= 0) root.position.set(PX(sq), 0, PZ(sq)); men.push(m); return m;
    }
    const at = sq => men.find(m => !m.dead && m.sq === sq);
    const ZERO = new T.Matrix4().makeScale(0, 0, 0);
    function flush() {
      const n = {}; for (const k in KIND) n[k] = 0;
      for (const m of men) {
        const k = m.c + m.t, i = n[k]; if (i >= CAP[m.t]) continue; n[k]++; m.root.updateMatrixWorld(true);
        const I = m.K.im, z = m.hide; I.base.setMatrixAt(i, z ? ZERO : m.root.matrixWorld); I.body.setMatrixAt(i, z ? ZERO : m.inner.matrixWorld); I.gl.setMatrixAt(i, z || m.dead ? ZERO : m.inner.matrixWorld);
        I.aR.setMatrixAt(i, z ? ZERO : m.aR.matrixWorld); I.aL.setMatrixAt(i, z ? ZERO : m.aL.matrixWorld); label(m, k, i);
      }
      for (const k in KIND) { for (const q in KIND[k].im) { const im = KIND[k].im[q]; im.count = n[k]; im.instanceMatrix.needsUpdate = true; } const l = LAB[k].im; l.count = n[k]; l.instanceMatrix.needsUpdate = true; }
    }
    // 잡힌 말은 판 옆에 부서진 작은 상으로 쌓임 (무엇을 잡았는지 보임)
    const grave = { w: 0, b: 0 };
    function bury(m) {
      const i = grave[m.c]++, side = m.c === 'w' ? -1 : 1, col = i % 8, row = i >> 3, r = rng(i * 77 + (m.c === 'w' ? 1 : 2));
      m.dead = true; m.hide = false; m.sq = -1; m.root.position.set(side * (5.42 + row * 0.62), -0.25, (m.c === 'w' ? 1 : -1) * (4.1 - col * 0.92)); m.root.scale.setScalar(0.56);
      m.root.rotation.set((r() - 0.5) * 0.5, m.face + side * -0.9 + (r() - 0.5) * 0.7, side * -(0.16 + r() * 0.28)); m.aR.position.fromArray(m.K.R); const people = 'KAS'.includes(m.t); m.aR.rotation.set(people ? 0.7 + r() : 0, 0, 0); m.aL.rotation.set(people ? 0.4 : 0, 0, people ? 0.3 : 0); m.body.rotation.set(0.12, 0, 0);
    }

    /* ---------- 장기판 (짙은 나무에 금줄 · 궁성 대각선) ---------- */
    (() => {
      const fr = new Kit(); fr.k = 0.5; const BX = 4.62, BZ = 5.12, W = 0.42, U = 120, CW = Math.round(BX * 2 * U), CH = Math.round(BZ * 2 * U);
      const tex = draw2(CW, CH, (g, w, h) => {
        const r = rng(17); g.fillStyle = '#6B3A1E'; g.fillRect(0, 0, w, h);
        for (let k = 0; k < 6; k++) { const x0 = k * w / 6; g.fillStyle = ['rgba(150,86,40,.32)', 'rgba(40,16,6,.2)', 'rgba(170,96,44,.24)'][k % 3]; g.fillRect(x0, 0, w / 6, h); }
        for (let i = 0; i < 420; i++) { let x = r() * w; const a = 0.05 + r() * 0.13; g.strokeStyle = r() < 0.55 ? `rgba(30,10,3,${a})` : `rgba(230,150,80,${a * 0.8})`; g.lineWidth = 0.7 + r() * 2.2; g.beginPath(); const p = r() * 6, q = 3 + r() * 9; for (let y = 0; y <= h; y += 40) { const xx = x + Math.sin(y / 260 + p) * q; g[y ? 'lineTo' : 'moveTo'](xx, y); } g.stroke(); }
        const px = x => w / 2 + x * U, py = y => h / 2 + y * U, line = (a, b, c, d) => { [['rgba(24,8,2,.75)', 9], ['#F3C765', 4.6], ['rgba(255,244,200,.75)', 1.3]].forEach(([s, l]) => { g.strokeStyle = s; g.lineWidth = l; g.beginPath(); g.moveTo(px(a), py(b)); g.lineTo(px(c), py(d)); g.stroke(); }); };
        [[-1], [1]].forEach(([s]) => { const y = s < 0 ? -4.5 : 2.5, q = g.createRadialGradient(px(0), py(y + 1), 10, px(0), py(y + 1), U * 1.7); q.addColorStop(0, s < 0 ? 'rgba(210,40,40,.5)' : 'rgba(20,150,90,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(px(-1), py(y), U * 2, U * 2); });
        g.lineCap = 'round'; for (let y = 0; y < 10; y++) line(-4, y - 4.5, 4, y - 4.5); for (let x = 0; x < 9; x++) line(x - 4, -4.5, x - 4, 4.5); [-4.5, 2.5].forEach(y => { line(-1, y, 1, y + 2); line(1, y, -1, y + 2); });
        [[1, 2], [7, 2], [1, 7], [7, 7], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3], [0, 6], [2, 6], [4, 6], [6, 6], [8, 6]].forEach(([x, y]) => { g.fillStyle = '#FFE39A'; g.beginPath(); g.arc(px(x - 4), py(y - 4.5), 7, 0, TAU); g.fill(); });
        g.strokeStyle = '#E8B94E'; g.lineWidth = 5; g.strokeRect(20, 20, w - 40, h - 40); g.lineWidth = 2; g.strokeRect(31, 31, w - 62, h - 62);
      });
      const top = new T.Mesh(keep(new T.PlaneGeometry(BX * 2, BZ * 2)), keep(new T.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.05 }))); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; S.add(top); top.material.envMapIntensity = 0.5;
      const col = '#4A2212'; [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([x, z]) => fr.add(G.box(x ? W : 2 * (BX + W), 0.3, x ? 2 * (BZ + W) : W, 0.05), col, x * (BX + W / 2), -0.1, z * (BZ + W / 2)).add(G.box(x ? 0.04 : 2 * BX + 0.08, 0.034, x ? 2 * BZ + 0.08 : 0.04), '#E8B040', x * (BX + 0.03), 0.052, z * (BZ + 0.03)));
      for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1; fr.add(G.box(0.62, 0.16, 0.62, 0.06), '#E8B040', sx * (BX + W / 2), 0.0, sz * (BZ + W / 2)).add(G.sph(0.17, 16, 12), sz > 0 ? '#1BA468' : '#D8303A', sx * (BX + W / 2), 0.15, sz * (BZ + W / 2)).add(G.tor(0.16, 0.03, TAU, 24), '#F2C55A', sx * (BX + W / 2), 0.1, sz * (BZ + W / 2), Math.PI / 2); }
      fr.add(G.box(2 * (BX + W) + 2.7, 0.3, 2 * (BZ + W) + 0.6), '#B9A98C', 0, -0.4, 0).add(G.box(2 * (BX + W) + 3.5, 0.3, 2 * (BZ + W) + 1.4), '#9C8B72', 0, -0.66, 0);
      const m = new T.Mesh(fr.geo(), keep(new T.MeshStandardMaterial({ vertexColors: true, map: TEX.map, normalMap: TEX.nor, normalScale: new T.Vector2(0.3, 0.3), roughness: 0.55, metalness: 0.08 }))); m.receiveShadow = true; S.add(m);
    })();

    /* ---------- 싸움터: 노을 하늘·먹빛 산·성문·깃발·북·풍등 ---------- */
    const flames = [], uT = { value: 0 }, flags = [];
    (() => {
      // 하늘과 산 (안 보이는 곳은 한 번만 그림)
      const sky = draw2(2048, 1024, (g, w, h) => {
        const q = g.createLinearGradient(0, 0, 0, h); [[0, '#141A4A'], [0.3, '#3A2C74'], [0.52, '#A2487E'], [0.66, '#F0805A'], [0.76, '#FFC27A'], [1, '#FFD9A0']].forEach(a => q.addColorStop(a[0], a[1])); g.fillStyle = q; g.fillRect(0, 0, w, h); const r = rng(41);
        for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,250,230,${0.3 + r() * 0.7})`; const s = r() < 0.12 ? 3 : 1.6; g.fillRect(r() * w, r() * h * 0.42, s, s); }
        const sx = w * 0.62, sy = h * 0.66, sg = g.createRadialGradient(sx, sy, 10, sx, sy, 330); sg.addColorStop(0, 'rgba(255,250,220,1)'); sg.addColorStop(0.16, 'rgba(255,226,150,.95)'); sg.addColorStop(0.2, 'rgba(255,180,110,.5)'); sg.addColorStop(1, 'rgba(255,120,80,0)'); g.fillStyle = sg; g.fillRect(sx - 340, sy - 340, 680, 680);
        for (let i = 0; i < 46; i++) { const x = r() * w, y = h * (0.34 + r() * 0.32), L = 120 + r() * 340, H = 5 + r() * 15; for (const dx of [-w, 0, w]) { const c = g.createRadialGradient(0, 0, 0, 0, 0, 1); c.addColorStop(0, r() < 0.5 ? 'rgba(255,190,150,.5)' : 'rgba(120,60,120,.4)'); c.addColorStop(1, 'rgba(255,170,140,0)'); g.save(); g.translate(x + dx, y); g.scale(L, H); g.fillStyle = c; g.fillRect(-1, -1, 2, 2); g.restore(); } }
        [[0.7, 0.13, '#8A4C80', 3, 0.5], [0.755, 0.12, '#5B3870', 7, 0.55], [0.82, 0.1, '#362654', 13, 0.6]].forEach(([b, a, c, f, s], k) => { const ph = [r() * 6, r() * 6, r() * 6, r() * 6]; g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) { const t = x / w * TAU; const y = Math.abs(Math.sin(t * f / 2 + ph[0])) * 0.55 + Math.abs(Math.sin(t * (f + 2) / 2 * 1 + ph[1])) * s * 0.6 + Math.sin(t * f * 5 + ph[2]) * 0.06 + Math.sin(t * f * 11 + ph[3]) * 0.03; g.lineTo(x, h * (b - a * (y - 0.35))); } g.lineTo(w, h); g.fill(); const m = g.createLinearGradient(0, h * (b - 0.02), 0, h * (b + 0.09)); m.addColorStop(0, 'rgba(255,190,150,0)'); m.addColorStop(1, `rgba(255,190,150,${0.5 - k * 0.1})`); g.fillStyle = m; g.fillRect(0, h * (b - 0.02), w, h); });
      }); sky.wrapS = T.RepeatWrapping;
      { const g = keep(new T.CylinderGeometry(44, 44, 44, 48, 1, true)), m = new T.Mesh(g, keep(new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false, toneMapped: false, color: lin('#D8D0E0') }))); m.position.y = 11; S.add(m); }
      const st = new Kit(), r = rng(99); st.k = 0.28; const FY = -0.82;
      for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) { if (Math.abs(x) < 3 && Math.abs(z) < 3) continue; const v = 0.86 + r() * 0.24, c = new T.Color((x + z) & 1 ? '#A58F78' : '#95806E').multiplyScalar(v); st.add(G.box(1.95, 0.2, 1.95), '#' + c.getHexString(), x * 2, FY - 0.1 - r() * 0.04, z * 2); }
      // 기와지붕: 처마가 들린 네모 지붕
      const roof = (w, d, h, x, y, z, ry, rid) => { const N = 24, p = [], ix = [], lv = [[1, 0], [0.86, 0.1], [0.68, 0.27], [0.5, 0.5], [0.36, 0.76], [0.26, 1]]; lv.forEach(([s, t], j) => { for (let i = 0; i < N * 4; i++) { const e = Math.floor(i / N), u = (i % N) / N * 2 - 1, c = Math.pow(Math.abs(u), 4) * (j === 0 ? 0.24 : j === 1 ? 0.09 : 0.02) * h, W2 = w * mix(rid, 1, (s - 0.26) / 0.74) / 2, D2 = d * Math.max(0, (s - 0.26) / 0.74) / 2 + 0.05, q = [[u, 1], [1, -u], [-u, -1], [-1, u]][e]; p.push(q[0] * W2, t * h + c, q[1] * D2); } }); for (let j = 0; j < lv.length - 1; j++) for (let i = 0; i < N * 4; i++) { const a = j * N * 4 + i, b = j * N * 4 + (i + 1) % (N * 4), f = a + N * 4, e = b + N * 4; ix.push(a, b, f, b, e, f); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); st.add(g, '#23505A', x, y, z, 0, ry);
        const c = Math.cos(ry), s = Math.sin(ry), at2 = (a, b) => [x + a * c + b * s, z - a * s + b * c]; const e = []; for (let i = 0; i < N * 4; i += 3) { const q = at2(p[i * 3], p[i * 3 + 2]); e.push([q[0], y + p[i * 3 + 1], q[1]]); } st.add(G.wire(e, 0.09, 72, true, 5), '#2E8C6A'); const A1 = at2(-w * rid / 2 - 0.1, 0), B1 = at2(w * rid / 2 + 0.1, 0); st.add(G.sweep([[A1[0], y + h + 0.32, A1[1], 0.1], [mix(A1[0], B1[0], 0.1), y + h + 0.1, mix(A1[1], B1[1], 0.1), 0.14], [mix(A1[0], B1[0], 0.9), y + h + 0.1, mix(A1[1], B1[1], 0.9), 0.14], [B1[0], y + h + 0.32, B1[1], 0.1]], { n: 14, m: 8, side: 'z' }), '#E8D9B0'); };
      // 남북 성문 (양쪽 모두 성문이라 어느 편에서 봐도 뒤가 비지 않음)
      [-1, 1].forEach(s => { const z = s * 17, ry = s > 0 ? Math.PI : 0, CL = s > 0 ? '#178A5A' : '#C8283A'; [-1, 1].forEach(q => st.add(G.box(5.2, 4.2, 3), '#8D7B69', q * 4.3, FY + 2.1, z)); st.add(G.box(3.6, 1.2, 3), '#8D7B69', 0, FY + 3.6, z).add(G.box(3.4, 3.1, 0.3), '#6A1F1A', 0, FY + 1.5, z + s * 0.4); for (let i = 0; i < 24; i++) st.add(G.sph(0.1, 8, 6), '#F2C55A', (i % 6 - 2.5) * 0.52, FY + 0.6 + (i / 6 | 0) * 0.6, z + s * 0.22);
        st.add(G.tor(1.75, 0.16, Math.PI, 24), '#D8C6A4', 0, FY + 2.95, z - s * 1.5, 0, 0, 0, 1, 0.3, 1); st.add(G.box(14.4, 0.3, 3.5), '#D8C6A4', 0, FY + 4.3, z); for (let i = -4; i <= 4; i++) for (const dz of [-1.1, 1.1]) st.add(G.cyl(0.17, 0.19, 2.2, 10), '#B8302A', i * 1.4, FY + 5.5, z + dz); for (let i = -4; i < 4; i++) st.add(G.box(1.1, 1.3, 0.1), '#E9C98A', (i + 0.5) * 1.4, FY + 5.3, z - s * 0.8).add(G.box(0.08, 1.3, 0.14), '#7A2A1C', (i + 0.5) * 1.4, FY + 5.3, z - s * 0.8).add(G.box(1.1, 0.08, 0.14), '#7A2A1C', (i + 0.5) * 1.4, FY + 5.3, z - s * 0.8); st.add(G.box(12.4, 0.45, 2.8), '#1E7A5C', 0, FY + 6.75, z).add(G.box(12.6, 0.14, 2.9), '#E8A83A', 0, FY + 6.98, z); roof(15.6, 5.4, 2.1, 0, FY + 7.05, z, 0, 0.62); st.add(G.box(9, 0.9, 2), '#A82E28', 0, FY + 9.2, z); roof(11.4, 4.2, 1.9, 0, FY + 9.6, z, 0, 0.6); void ry; void CL; });
      // 성벽
      [-1, 1].forEach(s => { st.add(G.box(1.4, 3.2, 36), '#8D7B69', s * 17, FY + 1.6, 0).add(G.box(1.7, 0.22, 36), '#D8C6A4', s * 17, FY + 3.25, 0); for (let i = -11; i <= 11; i++) st.add(G.box(0.7, 0.7, 1.05), '#9C8A76', s * 16.6, FY + 3.7, i * 1.55); [-1, 1].forEach(q => { st.add(G.box(9.6, 3.2, 1.4), '#8D7B69', s * 12, FY + 1.6, q * 17); for (let i = 0; i < 6; i++) st.add(G.box(1.05, 0.7, 0.7), '#9C8A76', s * (8.2 + i * 1.55), FY + 3.55, q * 16.6); }); [-6.5, 6.5].forEach(z => { st.add(G.box(3, 0.8, 3), '#A82E28', s * 17, FY + 4.0, z); for (const a of [-1, 1]) for (const b of [-1, 1]) st.add(G.cyl(0.13, 0.14, 1.5, 8), '#B8302A', s * 17 + a * 1.1, FY + 5, z + b * 1.1); roof(4.6, 4.6, 1.6, s * 17, FY + 5.7, z, Math.PI / 2, 0.24); }); });
      // 화로 넷 · 큰북 넷 · 창 걸이
      [[-7.2, -6.4], [7.2, -6.4], [-7.2, 6.4], [7.2, 6.4]].forEach(([x, z]) => { st.add(G.lathe([[0.42, 0], [0.42, 0.1], [0.14, 0.22], [0.11, 0.95], [0.2, 1.05], [0.5, 1.3], [0.55, 1.42], [0.47, 1.42], [0.3, 1.3], [0, 1.27]], 12), '#B9813A', x, FY, z); for (let i = 0; i < 5; i++) flames.push([x + Math.sin(i * 1.26) * 0.2 * (i > 0), FY + 1.35, z + Math.cos(i * 1.26) * 0.2 * (i > 0), i ? 0.75 : 1.15, i * 1.7 + x]); });
      [[-9.4, -3.4], [9.4, -3.4], [-9.4, 3.4], [9.4, 3.4]].forEach(([x, z]) => { const s = x < 0 ? 1 : -1, y = FY + 1.45; st.add(G.sph(0.95, 26, 18), z > 0 ? '#178A5A' : '#C8283A', x, y, z, 0, 0, 0, 0.72, 1, 1).add(G.cyl(0.8, 0.8, 0.06, 28), '#F6E8C8', x + s * 0.55, y, z, 0, 0, Math.PI / 2).add(G.tor(0.8, 0.07, TAU, 32), '#E8B040', x + s * 0.55, y, z, 0, Math.PI / 2); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; st.add(G.sph(0.05, 6, 5), '#E8B040', x + s * 0.5, y + Math.sin(a) * 0.86, z + Math.cos(a) * 0.86); } for (let i = 0; i < 3; i++) st.add(G.sweep([[x + s * 0.59, y, z, 0.04], [x + s * 0.59, y + Math.sin(i * 2.09 + 0.5) * 0.24, z + Math.cos(i * 2.09 + 0.5) * 0.24, 0.13], [x + s * 0.59, y + Math.sin(i * 2.09 + 1.3) * 0.46, z + Math.cos(i * 2.09 + 1.3) * 0.46, 0.05]], { n: 6, m: 8, flat: 1, thin: 0.1, side: 'z' }), ['#D8303A', '#2F5FD0', '#F2B63C'][i]); [-1, 1].forEach(q => st.add(G.sweep([[x, FY, z + q * 1.0, 0.09], [x, FY + 0.7, z + q * 0.7, 0.09], [x, FY + 0.75, z + q * 0.2, 0.09]], { n: 6, m: 8 }), '#6A2A1C')); });
      const h = new T.Mesh(st.geo(), keep(new T.MeshStandardMaterial({ vertexColors: true, map: TEX.map, normalMap: TEX.nor, roughness: 0.8, metalness: 0.03 }))); h.receiveShadow = true; S.add(h);
      // 깃발: 초 = 초록(楚) · 한 = 빨강(漢), 바람에 나부낌
      const FL = [['楚', '#0F8A55', '#0A5A3A'], ['漢', '#CF2230', '#8A0F20']]; FL.forEach(([ch, c1, c2], k) => {
        const tx = draw2(256, 384, () => {}), im = tx.image, paint = () => { const g = im.getContext('2d'), q = g.createLinearGradient(0, 0, 256, 384); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(0, 0, 256, 384); g.strokeStyle = '#F5C95C'; g.lineWidth = 14; g.strokeRect(14, 14, 228, 356); g.lineWidth = 4; g.strokeRect(30, 30, 196, 324); g.fillStyle = '#FFF1C4'; g.beginPath(); g.arc(128, 190, 84, 0, TAU); g.fill(); g.strokeStyle = '#F5C95C'; g.lineWidth = 7; g.stroke(); g.fillStyle = c2; g.font = '900 118px "Noto Serif KR", "Batang", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 128, 196); tx.needsUpdate = true; }; paint(); flags.push(paint);
        const mt = keep(new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: uT, m: { value: tx } }, vertexShader: 'varying vec2 v;varying float s;uniform float t;void main(){v=uv;vec4 w=instanceMatrix*vec4(position,1.);float p=t*3.2+w.x*1.7+w.z*1.3,k=uv.x;float a=sin(k*5.5-p)*k*.26+sin(k*9.-p*1.7+uv.y*2.)*k*.07;s=cos(k*5.5-p)*k;vec3 q=position;q.z+=a;q.y-=k*k*.12;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(q,1.);}', fragmentShader: 'uniform sampler2D m;varying vec2 v;varying float s;void main(){vec3 c=texture2D(m,gl_FrontFacing?v:vec2(1.-v.x,v.y)).rgb*(.62+.3*s);gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}' }));
        const g = keep(new T.PlaneGeometry(1.25, 1.9, 14, 4)); g.translate(0.625, 0, 0); const sg = k ? -1 : 1, L = []; for (let i = 0; i < 5; i++) [-1, 1].forEach(s => L.push([s * (3.3 + i * 1.75), sg * (11.6 + (i % 2) * 0.7)])); [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) L.push([s * 12.4, sg * (1.5 + i * 3.1)]); });
        const im2 = new T.InstancedMesh(g, mt, L.length), pk = new Kit(), M = new T.Matrix4(); im2.frustumCulled = false; L.forEach(([x, z], i) => { M.makeRotationY(Math.abs(x) > 12 ? Math.PI / 2 : k ? 0 : Math.PI).setPosition(x, 3.25, z); im2.setMatrixAt(i, M); pk.add(G.cyl(0.05, 0.06, 5.2, 8), '#7A2A1C', x, FY + 2.6, z).add(G.sweep([[x, FY + 5.15, z, 0.05], [x, FY + 5.35, z, 0.11], [x, FY + 5.75, z, 0.004]], { n: 6, m: 8 }), '#F2C55A').add(G.box(0.4, 0.22, 0.4), '#8D7B69', x, FY + 0.1, z); }); S.add(im2); const pm = new T.Mesh(pk.geo(), h.material); S.add(pm);
      });
      // 하늘에 뜬 풍등 (판 위는 비워 둠)
      const cd = new Kit(); cd.add(G.turn([[0.1, -0.2], [0.17, -0.08], [0.2, 0.08], [0.15, 0.21], [0, 0.25]], 9), '#FFB45A').add(G.tor(0.105, 0.014, TAU, 10), '#7A2A10', 0, -0.2, 0, Math.PI / 2); const N = 46, lm = new T.InstancedMesh(cd.geo([-0.2, 0.3, 1.0]), keep(new T.MeshBasicMaterial({ vertexColors: true, color: lin('#FFE2B0').multiplyScalar(1.5), toneMapped: false, fog: false })), N), M = new T.Matrix4(), P = []; lm.frustumCulled = false; for (let i = 0; i < N; i++) { let x, z; do { x = (r() - 0.5) * 50; z = (r() - 0.5) * 50; } while (Math.hypot(x, z) < 11.5); P.push([x, r() * 13, z, 0.8 + r() * 0.9, r() * 6]); } S.add(lm); API0.lant = t => { P.forEach(([x, y, z, s, p], i) => { const h = 2.5 + (y + t * 0.16) % 13; M.makeScale(s, s, s).setPosition(x + Math.sin(t * 0.3 + p) * 0.5, h, z + Math.cos(t * 0.24 + p) * 0.4); lm.setMatrixAt(i, M); }); lm.instanceMatrix.needsUpdate = true; }; API0.lant(0);
    })();
    const flameM = keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: uT },
      vertexShader: 'attribute vec4 a;attribute float ph;varying vec2 v;varying float p;uniform float t;void main(){v=uv;p=ph;vec4 c=viewMatrix*vec4(a.xyz,1.);c.xy+=vec2(position.x*.62+(uv.y*uv.y)*sin(t*5.+ph)*.12,position.y+.42)*a.w*(1.+.1*sin(t*9.+ph*3.));gl_Position=projectionMatrix*c;}',
      fragmentShader: 'varying vec2 v;varying float p;uniform float t;void main(){vec2 q=vec2((v.x-.5)*2.,v.y);float w=.62*pow(1.-q.y,.7)*smoothstep(0.,.22,q.y+.05)+.02;w*=1.+.18*sin(t*11.+p+q.y*9.);float d=1.-smoothstep(0.,w,abs(q.x));float core=1.-smoothstep(0.,w*.55,abs(q.x));vec3 c=mix(vec3(1.,.28,.04),vec3(1.,.72,.25),core)*d+vec3(.9,.85,.6)*core*(1.-q.y)*.8;float halo=max(0.,1.-length((v-vec2(.5,.35))*2.));c+=vec3(1.,.45,.12)*halo*halo*.35;gl_FragColor=vec4(c*1.25,1.);}' }));
    (() => { const g = keep(new T.InstancedBufferGeometry()), b = new T.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(flames.flatMap(f => f.slice(0, 4))), 4)); g.setAttribute('ph', new T.InstancedBufferAttribute(new Float32Array(flames.map(f => f[4])), 1)); g.instanceCount = flames.length; const m = new T.Mesh(g, flameM); m.frustumCulled = false; m.renderOrder = 5; S.add(m); })();

    /* ---------- 빛 ---------- */
    S.add(new T.HemisphereLight(lin('#BFC4FF'), lin('#8A5A48'), 0.78));
    const key = new T.DirectionalLight(lin('#FFE3B8'), 2.1); key.position.set(-5, 10.5, 4.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -7.2, right: 7.2, top: 7.2, bottom: -7.2, near: 1, far: 26 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3; S.add(key);
    const rim = new T.DirectionalLight(lin('#FF9A6A'), 1.25); rim.position.set(6, 5, -8); S.add(rim);
    const fire = [[-7, 1.6, -6.2], [7, 1.6, -6.2], [-7, 1.6, 6.2], [7, 1.6, 6.2]].map(p => { const l = new T.PointLight(lin('#FF8A3A'), 2.4, 11, 1.6); l.position.fromArray(p); S.add(l); return l; });
    const boom = new T.PointLight(lin('#FFFFFF'), 0, 7, 1.6); S.add(boom);
    (() => {   // 돌에 비치는 은은한 반사 (작은 방을 한 번 찍어 씀)
      const e = new T.Scene(), add = (c, x, y, z, s) => { const m = new T.Mesh(new T.SphereGeometry(s, 10, 8), new T.MeshBasicMaterial({ color: lin(c) })); m.position.set(x, y, z); e.add(m); }; e.background = lin('#5A4A6E'); add('#FFFFFF', -5, 8, 4, 2.4); add('#FF9A4A', -8, 0, -7, 2.2); add('#FF9A4A', 8, 0, 7, 2.2); add('#7FA8FF', 7, 5, -8, 3); add('#6A4A3A', 0, -9, 0, 5);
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
    mkM('go', ring('#7CFFB0', '#00FF88', 'dot')); mkM('cap', ring('#FF6A55', '#FF2A00', 'cap')); mkM('sel', ring('#8FD8FF', '#2AA0FF', 'ring')); mkM('last', ring('#FFC24A', '#FF8A00', 'ring'), 0.8); mkM('chk', ring('#FF5A5A', '#FF0000', 'cap'));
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


    /* ---------- 이름표: 말 앞에 선 팔각 장기알 (늘 보는 사람 쪽을 봄 · 한자/한글) ---------- */
    const NAMES = { hanja: { K: ['楚', '漢'], C: ['車', '車'], P: ['包', '包'], H: ['馬', '馬'], E: ['象', '象'], A: ['士', '士'], S: ['卒', '兵'] }, ko: { K: ['초', '한'], C: ['차', '차'], P: ['포', '포'], H: ['마', '마'], E: ['상', '상'], A: ['사', '사'], S: ['졸', '병'] } };
    let script = 'hanja'; const LAB = {}, labG = keep(new T.PlaneGeometry(1, 1));
    for (const k in KIND) { const tx = draw2(160, 160, () => {}), im = new T.InstancedMesh(labG, keep(new T.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.35, fog: false, toneMapped: false })), CAP[k[1]]); im.frustumCulled = false; im.count = 0; im.renderOrder = 3; S.add(im); LAB[k] = { im, tx, s: k[1] === 'K' ? 0.66 : k[1] === 'S' ? 0.5 : 0.58 }; }
    function paintLabels() {
      for (const k in LAB) {
        const g = LAB[k].tx.image.getContext('2d'), b = k[0] === 'b', c1 = b ? '#C81E2A' : '#0C7A48', c2 = b ? '#8E1019' : '#07512F', o8 = r => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; g[i ? 'lineTo' : 'moveTo'](80 + Math.cos(a) * r, 80 + Math.sin(a) * r); } g.closePath(); };
        g.clearRect(0, 0, 160, 160); o8(79); g.fillStyle = '#3A1A08'; g.fill(); o8(75); g.fillStyle = c1; g.fill(); o8(66); const q = g.createLinearGradient(0, 14, 0, 146); q.addColorStop(0, '#FFF6DC'); q.addColorStop(1, '#F0CE8E'); g.fillStyle = q; g.fill();
        const s = NAMES[script][k[1]][b ? 1 : 0]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = script === 'ko' ? '700 108px "Jua", "Noto Sans KR", "Malgun Gothic", sans-serif' : '900 104px "Noto Serif KR", "Batang", "AppleMyungjo", serif'; g.lineJoin = 'round'; g.strokeStyle = c2; g.lineWidth = 4; g.strokeText(s, 80, 84); g.fillStyle = c2; g.fillText(s, 80, 84); LAB[k].tx.needsUpdate = true;
      }
    }
    paintLabels(); try { Promise.all([document.fonts.load('900 60px "Noto Serif KR"', '楚漢車包馬象士卒兵'), document.fonts.load('60px "Jua"', '초한차포마상사졸병')]).then(() => { if (!dead) { paintLabels(); flags.forEach(f => f()); } }).catch(() => {}); } catch (e) { /* 글꼴은 없어도 됨 */ }
    const letters = v => { script = v === 'ko' ? 'ko' : 'hanja'; paintLabels(); };
    const LD = t => (t === 'P' || t === 'H' ? 0.58 : t === 'S' ? 0.42 : 0.48);   // 뒤에 선 사람·말 엉덩이에 이름표가 가리지 않게
    const lM = new T.Matrix4(), lP = new V3(), lS = new V3();
    function label(m, k, i) {   // 말 발치에서 보는 사람 쪽으로 조금 나와 섬 · 싸움 장면에서는 사라짐
      const L = LAB[k], s = m.dead || m.hide ? 0 : L.s * clamp(1 - C.cine * 1.6, 0, 1) * (C.idle ? 0 : 1); if (s < 0.01) { L.im.setMatrixAt(i, ZERO); return; }
      const p = m.root.position, dx = camera.position.x - C.look.x, dz = camera.position.z - C.look.z, l = Math.hypot(dx, dz) || 1; const o = LD(k[1]); lP.set(p.x + dx / l * o, p.y + 0.21, p.z + dz / l * o); L.im.setMatrixAt(i, lM.compose(lP, camera.quaternion, lS.set(s, s, s)));
    }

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
    const dust = parts(420, false), spark = parts(1300, true), rnd = (a, b) => a + Math.random() * (b - a);
    const DUST = { w: lin('#A8CDB6'), b: lin('#C98A66'), f: lin('#BFA083') }, SP2 = { w: lin('#FFE08A'), b: lin('#FFD04A') }, SP = { fire: lin('#FFB347'), gold: lin('#FFE08A'), white: lin('#FFFFFF'), w: lin('#5CFFB8'), b: lin('#FF5A3A') };
    const puff = (x, y, z, n, col, pw, sz) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rnd(0.2, 1) * pw; dust.emit(x + Math.sin(a) * 0.15, y + rnd(0, 0.15), z + Math.cos(a) * 0.15, Math.sin(a) * v, rnd(0.1, 0.7) * pw * 0.6, Math.cos(a) * v, sz * rnd(0.7, 1.3), rnd(0.7, 1.5), col, { a: 0.42, grow: 2.2, drag: 2.6 }); } };
    const sparks = (x, y, z, n, col, pw, sz) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = rnd(-0.3, 1), v = rnd(0.4, 1) * pw; spark.emit(x, y, z, Math.sin(a) * v, e * v, Math.cos(a) * v, (sz || 0.07) * rnd(0.6, 1.4), rnd(0.25, 0.8), col, { grav: 4, drag: 0.8 }); } };
    // 떠다니는 먼지 빛
    const motes = (() => { const n = 130, g = keep(new T.BufferGeometry()), p = [], r = rng(3); for (let i = 0; i < n; i++) p.push((r() - 0.5) * 16, r() * 5, (r() - 0.5) * 16); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const m = new T.Points(g, keep(new T.PointsMaterial({ map: softTex, size: 0.06, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: lin('#FFD9A0'), opacity: 0.55 }))); S.add(m); return m; })();
    // 충격 고리 · 마법 빛줄기 · 칼 자국
    const waveM = keep(new T.MeshBasicMaterial({ map: ring('#FFF3C8', '#FFB347', 'ring'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 })), wave = new T.Mesh(plane, waveM); wave.visible = false; wave.position.y = 0.04; wave.renderOrder = 4; S.add(wave);
    const crackM = keep(new T.MeshBasicMaterial({ map: draw2(256, 256, g => { const r = rng(12); g.translate(128, 128); g.lineCap = 'round'; for (let i = 0; i < 11; i++) { let a = i / 11 * TAU + r() * 0.4, x = 0, y = 0, L = 60 + r() * 62, w = 7; for (let d = 0; d < L; d += 12) { const a2 = a + (r() - 0.5) * 1.1, nx = x + Math.cos(a2) * 13, ny = y + Math.sin(a2) * 13; g.strokeStyle = 'rgba(4,4,12,.92)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); if (r() < 0.35) { g.lineWidth = w * 0.5; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(a2 + 0.9) * 22, ny + Math.sin(a2 + 0.9) * 22); g.stroke(); } x = nx; y = ny; w = Math.max(1.4, w - 0.8); } } }), transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3 })), crack = new T.Mesh(plane, crackM); crack.visible = false; crack.renderOrder = 2; S.add(crack);
    function crackAt(x, z, s) { const g = gen; crack.visible = true; crack.position.set(x, 0.016, z); crack.rotation.y = Math.random() * 6; crack.scale.setScalar(s); crackM.opacity = 1; tween(4, (k, r) => { if (g === gen) crackM.opacity = Math.min(1, (1 - r) * 3); }, EZ.lin).then(() => { crack.visible = false; }); }
    const slashT = draw2(256, 256, g => { for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,255,255,${i / 40 * 0.16})`; g.lineWidth = 46 - i; g.beginPath(); g.arc(128, 128, 92 + i * 0.35, -0.2 + i * 0.018, 2.5 - i * 0.012); g.stroke(); } });
    const slashM = keep(new T.MeshBasicMaterial({ map: slashT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, side: T.DoubleSide, toneMapped: false })), slash = new T.Mesh(keep(new T.PlaneGeometry(1, 1)), slashM); slash.visible = false; slash.renderOrder = 6; S.add(slash);

    /* ---------- 산산이 부서지기: 석상 겉면을 조각으로 나눠 튀김 ---------- */
    const fragC = {}, bits = [];
    function frags(m) {
      const key = m.c + m.t; if (fragC[key]) return fragC[key]; const K = m.K, src = [], r = rng(key.charCodeAt(1));
      const push = (g, ox, oy, oz) => { if (!g) return; const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array, u = g.attributes.uv.array, mt = g.attributes.mt.array; for (let i = 0; i < p.length / 9; i++) src.push([p, n, c, u, i, ox, oy, oz, mt]); };
      push(K.geo.base, 0, 0, 0); push(K.geo.body, 0, 0, 0); if (K.R) { push(K.geo.aR, K.R[0], K.R[1], K.R[2]); push(K.geo.aL, K.L[0], K.L[1], K.L[2]); }
      const N = m.t === 'S' ? 20 : 30, seeds = []; for (let i = 0; i < N; i++) { const s = src[r() * src.length | 0], j = s[4] * 9; seeds.push([s[0][j] + s[5], s[0][j + 1] + s[6], s[0][j + 2] + s[7]]); }
      const B = seeds.map(() => ({ p: [], n: [], c: [], u: [], m: [] }));
      for (const [p, n, c, u, i, ox, oy, oz, mt] of src) { const j = i * 9, x = (p[j] + p[j + 3] + p[j + 6]) / 3 + ox, y = (p[j + 1] + p[j + 4] + p[j + 7]) / 3 + oy, z = (p[j + 2] + p[j + 5] + p[j + 8]) / 3 + oz; let b = 0, bd = 9; seeds.forEach((s, k) => { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2; if (d < bd) { bd = d; b = k; } }); const q = B[b]; for (let k = 0; k < 9; k += 3) { q.p.push(p[j + k] + ox, p[j + k + 1] + oy, p[j + k + 2] + oz); } for (let k = 0; k < 9; k++) { q.n.push(n[j + k]); q.c.push(c[j + k]); } for (let k = 0; k < 6; k++) q.u.push(u[i * 6 + k]); for (let k = 0; k < 3; k++) q.m.push(mt[i * 3 + k]); }
      return (fragC[key] = B.filter(q => q.p.length > 26).map(q => {
        const n = q.p.length / 3, ce = [0, 0, 0]; let rad = 0; for (let i = 0; i < q.p.length; i++) ce[i % 3] += q.p[i] / n; for (let i = 0; i < n; i++) { q.p[i * 3] -= ce[0]; q.p[i * 3 + 1] -= ce[1]; q.p[i * 3 + 2] -= ce[2]; rad += Math.hypot(q.p[i * 3], q.p[i * 3 + 1], q.p[i * 3 + 2]) / n; }
        // 속이 빈 껍데기로 보이지 않게 가운데에 돌덩이 하나
        const k = new Kit(); k.add(G.ico(rad * 0.8, 0), m.c === 'w' ? '#A9D3BB' : '#B0603C', 0, 0, 0, r() * 3, r() * 3, 0, 1, 0.55 + r() * 0.4, 0.8); k.p.forEach(v => q.p.push(v)); k.n.forEach(v => q.n.push(v)); k.c.forEach(v => q.c.push(v)); k.uv.forEach(v => q.u.push(v)); k.mt.forEach(v => q.m.push(v));
        const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); g.setAttribute('mt', new T.Float32BufferAttribute(q.m, 1)); return { g, ce: new V3(ce[0], ce[1], ce[2]), rad };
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
        const fl = Math.abs(p.x) < 5.04 && Math.abs(p.z) < 5.54 ? b.r * 0.6 : -0.2; if (p.y < fl && b.v.y < 0) { p.y = fl; b.v.y *= -0.32; b.v.x *= 0.62; b.v.z *= 0.62; b.w.multiplyScalar(0.55); if (b.v.y < 0.25) { b.v.y = 0; b.w.multiplyScalar(0.2); } }
        if (b.t > b.d) { const k = (b.t - b.d) / 0.5; if (k >= 1) { S.remove(b.me); bits.splice(i, 1); } else { p.y -= k * 0.05; b.me.scale.multiplyScalar(1 - k * 0.25); } } }
    }

    /* ---------- 시간표 (연출) ---------- */
    let gen = 0, speed = 1, slow = 1, fast = false; const tw = [];
    const tween = (d, fn, ez) => new Promise(res => { tw.push({ t: 0, d: Math.max(d, 0.0001), fn, ez: ez || EZ.io, res, g: gen }); });
    const wait = d => tween(d, () => {});
    function stepTw(dt) { for (let i = 0; i < tw.length; i++) { const q = tw[i]; if (q.done) continue; q.t += dt; const k = Math.min(1, q.t / q.d); q.fn(q.ez(k), k); if (k >= 1) { q.done = true; q.res(); } } for (let i = tw.length - 1; i >= 0; i--) if (tw[i].done) tw.splice(i, 1); }

    /* ---------- 카메라 ---------- */
    const C = { pos: new V3(0, 9, 9), look: new V3(), fov: 38, az: 0, el: 0.9, k: 5, shot: null, shake: 0, hit: 0, cine: 0, idle: false, side: 0, dist: 11, fit: 1, lz: 0.2 };
    const VIEW = { far: [0, 0.94], top: [0, 1.5], low: [0, 0.5], side: [0.6, 0.76] };
    const homeAz = () => (C.side ? Math.PI : 0) + C.az;
    const tmpC = new T.PerspectiveCamera(38, o.w / o.h, 0.1, 80), tv = new V3();
    function homePos(d, out) { const a = homeAz(), e = C.el; return out.set(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d); }
    function refit() {   // 판 전체와 맨 뒤 말 머리까지 화면에 딱 들어오는 거리
      let lo = 6, hi = 30; const chk = d => { homePos(d, tmpC.position); const a = homeAz(); tmpC.lookAt(Math.sin(a) * C.lz, 0, Math.cos(a) * C.lz); tmpC.updateMatrixWorld(); tmpC.matrixWorldInverse.copy(tmpC.matrixWorld).invert(); for (const x of [-4.72, 4.72]) for (const z of [-5.2, 5.2]) for (const y of [-0.05, 1.3]) { tv.set(x * (y > 1 ? 0.92 : 1), y, z * (y > 1 ? 0.9 : 1)).project(tmpC); if (Math.abs(tv.x) > 0.965 * C.fit || tv.y > 0.965 || tv.y < -0.975) return false; } return true; };
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (chk(m)) hi = m; else lo = m; } C.dist = hi;
    }
    const goal = { pos: new V3(), look: new V3(), fov: 38 };
    function stepCam(dt, now) {
      if (C.shot) { goal.pos.copy(C.shot.pos); goal.look.copy(C.shot.look); goal.fov = C.shot.fov || 40; if (C.shot.track) goal.look.add(C.shot.track()); }
      else if (C.idle) { const a = homeAz() + now * 0.00009; goal.pos.set(Math.sin(a) * 9.8, 3.9 + Math.sin(now * 0.0002) * 0.8, Math.cos(a) * 9.8); goal.look.set(0, 0.7, 0); goal.fov = 42; }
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
    const wheels = (m, d) => { if (m.K.wheel) { m.aR.rotation.x += d / m.K.wheel; m.aL.rotation.x += d / m.K.wheel; } };
    const trail = (p, n, s) => { for (let i = 0; i < n; i++) dust.emit(p.x + rnd(-0.25, 0.25), 0.05, p.z + rnd(-0.25, 0.25), rnd(-0.4, 0.4), rnd(0.1, 0.5), rnd(-0.4, 0.4), rnd(0.25, 0.5) * s, rnd(0.6, 1.2), DUST.f, { a: 0.34, grow: 1.9, drag: 2 }); };
    function slideTo(m, x, z, d, ez) {   // 말 종류마다 다른 걸음: 전차는 구르고, 코끼리는 쿵쿵, 나머지는 장기알째 미끄러짐
      const p = m.root.position, x0 = p.x, z0 = p.z, L = Math.hypot(x - x0, z - z0), wh = m.K.wheel, big = m.t === 'E'; let acc = 0, lx = x0, lz = z0, st = 0;
      if (wh) { SFX.play('roll', d); if (m.t === 'C') SFX.play('gallop', d * 0.95); } else if (!big) SFX.play('grind', d * 0.9);
      return tween(d, (k, r) => {
        p.x = mix(x0, x, k); p.z = mix(z0, z, k); const v = Math.hypot(p.x - lx, p.z - lz); lx = p.x; lz = p.z; acc += v; wheels(m, v);
        if (big) { const n = Math.max(2, Math.round(L * 1.5)), u = r * n; p.y = Math.abs(Math.sin(u * Math.PI)) * 0.1; m.body.rotation.z = Math.sin(u * Math.PI) * 0.07; m.aR.rotation.x = Math.sin(u * Math.PI) * 0.25; if (Math.floor(u) > st) { st = Math.floor(u); SFX.play('stomp'); C.shake = Math.max(C.shake, 0.05); trail(p, 8, 1.2); } }
        else if (m.t === 'C') { p.y = Math.abs(Math.sin(r * L * 7)) * 0.035; m.body.rotation.x = Math.sin(r * L * 7) * 0.035; }
        else m.body.rotation.x = Math.sin(r * Math.PI) * 0.07 * Math.min(1, L);
        while (acc > 0.16) { acc -= 0.16; trail(p, wh ? 2 : 1, wh ? 1.3 : 1); }
      }, ez).then(() => { p.y = 0; if (big || m.t === 'C') { m.body.rotation.set(0, 0, 0); } });
    }
    function leapTo(m, x, z, d, H) { const p = m.root.position, x0 = p.x, z0 = p.z; SFX.play('leap'); if (m.t === 'H') SFX.play('gallop', 0.2); puff(x0, 0.05, z0, 7, DUST.f, 1, 0.35); return tween(d, (k, r) => { p.x = mix(x0, x, k); p.z = mix(z0, z, k); p.y = Math.pow(Math.sin(r * Math.PI), 0.75) * H; m.body.rotation.x = -Math.cos(r * Math.PI) * (m.t === 'H' ? 0.4 : 0.22); if (m.K.wheel) wheels(m, 0.04); }, EZ.lin).then(() => { p.y = 0; m.body.rotation.x = 0; SFX.play('thud'); C.shake = Math.max(C.shake, 0.05); puff(x, 0.05, z, 12, DUST.f, 1.4, 0.4); }); }
    const pose = (m, d, P, ez) => { const a = { R: m.aR.rotation.clone(), L: m.aL.rotation.clone(), B: m.body.rotation.clone() }; return tween(d, k => { for (const q of ['R', 'L', 'B']) if (P[q]) { const n = q === 'R' ? m.aR : q === 'L' ? m.aL : m.body, s = a[q], g = P[q]; n.rotation.set(mix(s.x, g[0], k), mix(s.y, g[1] || 0, k), mix(s.z, g[2] || 0, k)); } }, ez); };
    const ZP = { R: [0, 0, 0], L: [0, 0, 0], B: [0, 0, 0] };
    function flash(x, y, z, col, I) { boom.position.set(x, y, z); boom.color.copy(col); boom.intensity = I; tween(0.55, k => { boom.intensity = I * (1 - k); }, EZ.out); }
    function shock(x, z, s) { wave.visible = true; wave.position.set(x, 0.04, z); tween(0.55, k => { wave.scale.setScalar(0.4 + s * k); waveM.opacity = 1 - k; }, EZ.out).then(() => { wave.visible = false; }); }
    function cut(p, ry, rz, s, col) { slash.visible = true; slash.position.copy(p); slash.rotation.set(0, ry, rz, 'YXZ'); slashM.color.copy(col); tween(0.24, k => { slashM.opacity = 1 - k; slash.scale.setScalar(s * (0.8 + k * 0.5)); }, EZ.out).then(() => { slash.visible = false; }); }
    async function impact(V, dir, pw, up) { const p = V.root.position; SFX.play('smash'); flash(p.x - dir.x * 0.3, 0.9, p.z - dir.z * 0.3, SP.fire, 16); shock(p.x, p.z, 2.6); crackAt(p.x, p.z, 1.9); shatter(V, dir, pw, up); C.shake = 0.26; C.hit = 1; slow = 0.16; await wait(0.11); slow = 0.45; await wait(0.12); slow = 1; }

    /* ---------- 비숍 대마법: 마법진 · 번개 · 빛기둥 · 빛 껍질 ---------- */
    const runeT = draw2(512, 512, g => {
      g.translate(256, 256); g.strokeStyle = g.fillStyle = '#FFFFFF'; g.shadowColor = '#FFFFFF'; g.shadowBlur = 12; const C1 = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }; C1(236, 7); C1(222, 2.5); C1(176, 4); C1(92, 4); C1(82, 2);
      for (let k = 0; k < 2; k++) { g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 3; i++) { const a = i / 3 * TAU + k * Math.PI; g[i ? 'lineTo' : 'moveTo'](Math.sin(a) * 175, Math.cos(a) * 175); } g.stroke(); } g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * 3 / 8 * TAU; g[i ? 'lineTo' : 'moveTo'](Math.sin(a) * 90, Math.cos(a) * 90); } g.stroke();
      const r = rng(21); for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * TAU); g.translate(0, -199); g.lineWidth = 3.4; g.beginPath(); let x = (r() - 0.5) * 16, y = -13; g.moveTo(x, y); for (let j = 0; j < 4; j++) { x = (r() - 0.5) * 20; y += 7; g.lineTo(x, y); } g.stroke(); if (r() < 0.5) { g.beginPath(); g.arc((r() - 0.5) * 12, 0, 4, 0, TAU); g.stroke(); } g.restore(); }   // 뜻 없는 무늬 글자
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.arc(Math.sin(a) * 134, Math.cos(a) * 134, 15, 0, TAU); g.lineWidth = 3; g.stroke(); g.beginPath(); g.arc(Math.sin(a) * 134, Math.cos(a) * 134, 5, 0, TAU); g.fill(); } g.shadowBlur = 0; g.globalAlpha = 0.13; g.beginPath(); g.arc(0, 0, 234, 0, TAU); g.fill();
    });
    const runes = [0, 1, 2, 3].map(() => { const m = new T.Mesh(plane, keep(new T.MeshBasicMaterial({ map: runeT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, side: T.DoubleSide, toneMapped: false }))); m.visible = false; m.renderOrder = 5; m.rotation.order = 'YXZ'; S.add(m); m.userData = { id: 0 }; return m; });
    function rune(i, x, y, z, ry, up, size, col, spin, d) { const m = runes[i], u = m.userData; u.id++; u.spin = spin; u.up = up; u.s = size; const id = u.id; m.visible = true; m.position.set(x, y, z); m.rotation.set(up ? Math.PI / 2 : 0, ry, 0); m.material.color.copy(col).multiplyScalar(1.5); tween(d, k => { if (u.id !== id) return; m.scale.setScalar(size * Math.max(0.02, k)); }, EZ.back); tween(d * 0.6, k => { if (u.id === id) m.material.opacity = k * (up ? 0.95 : 0.6); }); }
    function runeOff(i, d, grow) { const m = runes[i], u = m.userData, id = ++u.id, s0 = u.s || 1; tween(d, k => { if (u.id !== id) return; m.material.opacity = (1 - k) * (u.up ? 0.95 : 0.6); m.scale.setScalar(s0 * (1 + ((grow || 1.25) - 1) * k)); }, EZ.out).then(() => { if (u.id === id) m.visible = false; }); }
    const ARCN = 15, arcs = Array.from({ length: 12 }, () => { const g = keep(new T.BufferGeometry()), idx = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(ARCN * 6), 3)); for (let i = 0; i < ARCN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); const m = new T.Mesh(g, keep(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false }))); m.visible = false; m.frustumCulled = false; m.renderOrder = 7; S.add(m); return m; }); let arcI = 0;
    function arc(a, b, w, col, d) {   // 꺾이며 떨리는 번개 한 줄기 (굵은 빛 + 하얀 속)
      const A1 = a.clone(), B1 = b.clone(), dir = B1.clone().sub(A1), L = dir.length(), P = new V3(), sd = new V3(), v = new V3(), pts = [];
      [[w * 1.9, col, 0.5], [w * 0.5, SP.white, 1]].forEach(([ww, c, op]) => { const m = arcs[arcI++ % arcs.length], id = m.userData.id = (m.userData.id || 0) + 1, pa = m.geometry.attributes.position; m.visible = true; m.material.color.copy(c).multiplyScalar(1.7); let next = 0; tween(d, (k, r) => {
        if (m.userData.id !== id) return; if (r >= next && op < 1 || !pts.length) { next = r + 0.22; for (let i = 0; i < ARCN; i++) { const f = i / (ARCN - 1), j = Math.sin(f * Math.PI) * L * 0.085; pts[i] = [f, rnd(-j, j), rnd(-j, j), rnd(-j, j)]; } }
        v.copy(camera.position).sub(A1).cross(dir).normalize(); for (let i = 0; i < ARCN; i++) { const q = pts[i]; P.copy(A1).addScaledVector(dir, q[0]); P.x += q[1]; P.y = Math.max(0.03, P.y + q[2]); P.z += q[3]; const z = ww * (1 - Math.abs(q[0] - 0.4) * 0.7); sd.copy(v).multiplyScalar(z / 2); pa.setXYZ(i * 2, P.x + sd.x, P.y + sd.y, P.z + sd.z); pa.setXYZ(i * 2 + 1, P.x - sd.x, P.y - sd.y, P.z - sd.z); } pa.needsUpdate = true; m.material.opacity = op * (1 - r * r); }, EZ.lin).then(() => { if (m.userData.id === id) m.visible = false; }); });
    }
    const pilM = keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: uT, a: { value: 0 }, c: { value: new T.Color() }, c2: { value: new T.Color() } }, vertexShader: 'varying vec2 v;varying vec3 n,e;void main(){v=uv;vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec2 v;varying vec3 n,e;uniform float t,a;uniform vec3 c,c2;void main(){float f=abs(dot(normalize(n),normalize(e)));float s=.55+.45*sin(v.x*44.+sin(v.y*9.-t*14.)*1.6)*sin(v.x*18.-t*5.);float k=pow(f,1.6)*(.45+.55*s)*smoothstep(1.,.35,v.y)*a;vec3 q=mix(c2,c,f)*k*.2+vec3(1.)*pow(f,9.)*k*.05;gl_FragColor=vec4(pow(q,vec3(.4545)),1.);}' }));
    const pillar = new T.Group(); [0.6, 0.3].forEach(r => { const g = keep(new T.CylinderGeometry(r, r * 1.12, 7, 36, 1, true)); g.translate(0, 3.5, 0); const m = new T.Mesh(g, pilM); m.renderOrder = 6; pillar.add(m); }); pillar.visible = false; S.add(pillar);
    const shM = keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { a: { value: 0 }, c: { value: new T.Color() } }, vertexShader: 'varying vec3 n,e;void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,e;uniform float a;uniform vec3 c;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.6);gl_FragColor=vec4(pow(c*f*a*1.4,vec3(.8)),1.);}' })), shell = new T.Mesh(keep(new T.SphereGeometry(0.6, 32, 20)), shM); shell.visible = false; shell.renderOrder = 6; S.add(shell);
    // 포탄 · 부적 (책사의 바람 술법)
    const ball = new T.Mesh(keep(new T.SphereGeometry(0.085, 18, 12)), keep(new T.MeshStandardMaterial({ color: lin('#3A2018'), roughness: 0.4, metalness: 0.7, emissive: lin('#FF6A1E'), emissiveIntensity: 0.8 }))); ball.visible = false; ball.castShadow = true; S.add(ball);
    const talT = draw2(96, 192, (g, w, h) => { g.fillStyle = '#FFE27A'; g.fillRect(0, 0, w, h); g.strokeStyle = '#D0202A'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); const r = rng(8); g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(22 + r() * 18, 30 + i * 24); g.quadraticCurveTo(48, 20 + i * 24 + r() * 22, 72 - r() * 14, 32 + i * 24); g.stroke(); } g.beginPath(); g.moveTo(48, 24); g.lineTo(48, 168); g.stroke(); });   // 뜻 없는 무늬
    const tals = (() => { const g = keep(new T.PlaneGeometry(0.13, 0.26)), m = keep(new T.MeshBasicMaterial({ map: talT, side: T.DoubleSide, toneMapped: false })); return Array.from({ length: 14 }, () => { const q = new T.Mesh(g, m); q.visible = false; S.add(q); return q; }); })();
    const world = (m, node, a) => { m.root.updateMatrixWorld(true); return new V3().fromArray(a).applyMatrix4(node.matrixWorld); };

    /* 말마다 다른 공격. A = 공격 · V = 맞는 말 · dir = 방향 · 끝나면 V 는 부서져 있음 */
    const ATK = {
      async S(A, V, d, ry) {   // 졸·병: 창을 겨누고 힘껏 찌름
        const p = A.root.position, x = p.x, z = p.z, rz = A.K.R[2]; SFX.play('draw'); await pose(A, 0.3, { R: [1.42, 0, 0.06], L: [-0.4, 0, 0.2], B: [-0.12, 0.5, 0] }, EZ.out); await wait(0.1); SFX.play('whoosh');
        tween(0.12, k => { p.x = x + d.x * 0.2 * k; p.z = z + d.z * 0.2 * k; A.aR.position.z = rz + 0.24 * k; }, EZ.in); cut(new V3(V.root.position.x - d.x * 0.35, 0.62, V.root.position.z - d.z * 0.35), ry, 1.5, 0.9, SP.gold); await pose(A, 0.12, { R: [1.5, 0, 0], B: [0.2, -0.3, 0] }, EZ.in); SFX.play('clang'); sparks(V.root.position.x - d.x * 0.25, 0.62, V.root.position.z - d.z * 0.25, 26, SP.gold, 4);
        await impact(V, d, 3.0, 0.9); tween(0.25, k => { A.aR.position.z = rz + 0.24 * (1 - k); });
      },
      async H(A, V, d, ry) {   // 마: 앞발을 들고 울부짖은 뒤 월도로 내려치며 짓밟음
        SFX.play('neigh'); await pose(A, 0.42, { B: [-0.74, 0, 0], R: [-2.2, 0, -0.35] }, EZ.out); await wait(0.16); const p = A.root.position, x = p.x, z = p.z, v = V.root.position; SFX.play('whoosh'); tween(0.17, k => { p.x = x + d.x * 0.3 * k; p.z = z + d.z * 0.3 * k; }, EZ.in); cut(new V3(v.x - d.x * 0.3, 0.95, v.z - d.z * 0.3), ry + Math.PI / 2, 0.9, 2.0, SP[A.c]);
        await pose(A, 0.17, { B: [0.26, 0, 0], R: [1.0, 0, 0.1] }, EZ.in); SFX.play('clang'); SFX.play('stomp'); await impact(V, d, 4.6, 0.8);
      },
      async E(A, V, d) {   // 상: 코를 들어 울고 → 들이받아 상아로 하늘 높이 던져 올림 → 떨어져 산산조각
        const p = A.root.position, x = p.x, z = p.z, v = V.root.position, vx = v.x, vz = v.z, g = gen; SFX.play('trumpet'); await pose(A, 0.45, { R: [-2.3, 0, 0], B: [-0.3, 0, 0], L: [-0.2, 0, 0] }, EZ.out); for (let i = 0; i < 3; i++) { A.body.rotation.z = i % 2 ? 0.05 : -0.05; SFX.play('stomp'); C.shake = Math.max(C.shake, 0.07); trail(p, 8, 1.3); await wait(0.12); if (g !== gen) return; }
        SFX.play('gallop', 0.2); tween(0.2, k => { p.x = x + d.x * 0.42 * k; p.z = z + d.z * 0.42 * k; }, EZ.in); await pose(A, 0.2, { B: [0.24, 0, 0], R: [0.4, 0, 0] }, EZ.in); if (g !== gen) return; SFX.play('clang'); SFX.play('stomp'); C.shake = 0.18; flash(vx, 0.6, vz, SP.gold, 10); sparks(vx - d.x * 0.25, 0.5, vz - d.z * 0.25, 40, SP.gold, 4.5); shock(vx, vz, 2);
        pose(A, 0.16, { B: [-0.42, 0, 0], R: [-2.5, 0, 0] }, EZ.out); SFX.play('whoosh'); SFX.play('leap'); const lk = C.shot && (C.shot.look = C.shot.look.clone()), ly = lk ? lk.y : 0, H = 2.5; const a0 = V.root.rotation.y;
        await tween(1.0, (k, r) => { const h = 4 * r * (1 - r); v.y = h * H; v.x = vx + d.x * 0.35 * r; v.z = vz + d.z * 0.35 * r; V.body.rotation.x = -r * 7.5; V.root.rotation.y = a0 + r * 2; if (lk) lk.y = ly + h * 1.15; spark.emit(v.x + rnd(-0.2, 0.2), v.y + rnd(0.2, 0.9), v.z + rnd(-0.2, 0.2), 0, -0.4, 0, 0.09, 0.4, SP.gold); }, EZ.lin); if (g !== gen) return;
        v.y = 0; if (lk) lk.y = ly; V.body.rotation.x = 0; SFX.play('stomp'); await impact(V, new V3(0, 0, 0), 1.0, 1.6);
      },
      async C(A, V, d) {   // 차: 말발굽 소리와 함께 전속력으로 들이받아 뚫고 지나감
        const p = A.root.position, x = p.x, z = p.z, v = V.root.position, g = gen, L = Math.max(0.2, Math.hypot(v.x - x, v.z - z) - 0.5); SFX.play('neigh'); await pose(A, 0.32, { B: [-0.3, 0, 0] }, EZ.out); if (g !== gen) return; SFX.play('gallop', 0.5); SFX.play('roll', 0.5); pose(A, 0.2, { B: [0.05, 0, 0] }, EZ.in); let l = 0;
        await tween(0.34, k => { const n = L * k; wheels(A, (n - l) * 2.2); l = n; p.x = x + d.x * n; p.z = z + d.z * n; p.y = Math.abs(Math.sin(k * 12)) * 0.04; trail(p, 2, 1.5); for (const s of [-1, 1]) spark.emit(p.x + d.z * 0.22 * s - d.x * 0.2, 0.04, p.z - d.x * 0.22 * s - d.z * 0.2, -d.x * 2 + rnd(-0.5, 0.5), rnd(0.4, 1.6), -d.z * 2 + rnd(-0.5, 0.5), 0.07, 0.35, SP.fire, { grav: 4 }); }, EZ.in); if (g !== gen) return; p.y = 0;
        SFX.play('clang'); SFX.play('stomp'); sparks(v.x - d.x * 0.2, 0.55, v.z - d.z * 0.2, 60, SP.gold, 6); const x2 = p.x, z2 = p.z, vx = v.x, vz = v.z; tween(0.5, k => { const n = 0.5 * k; wheels(A, 0.03); p.x = mix(x2, vx, k); p.z = mix(z2, vz, k); void n; }, EZ.out); await impact(V, d, 6.0, 1.5);
      },
      async P(A, V, d) {   // 포: 심지에 불 → 용의 입에서 포탄 → 하늘을 넘어 터짐
        const g = gen, p = A.root.position, v = V.root.position, L = Math.hypot(v.x - p.x, v.z - p.z), sh = !API.short; pose(A, 0.3, { B: [0.05, 0, 0] }); SFX.play('fuse', 0.55); const f = world(A, A.inner, A.K.fuse);
        await tween(sh ? 0.6 : 0.3, () => { for (let i = 0; i < 3; i++) spark.emit(f.x, f.y, f.z, rnd(-0.8, 0.8), rnd(0.4, 1.8), rnd(-0.8, 0.8), 0.06, rnd(0.15, 0.4), i ? SP.fire : SP.white, { grav: 4 }); boom.position.copy(f); boom.color.copy(SP.fire); boom.intensity = 3 + Math.random() * 4; }, EZ.lin); if (g !== gen) return;
        const M0 = world(A, A.inner, A.K.orb), x = p.x, z = p.z; SFX.play('cannon'); flash(M0.x, M0.y, M0.z, SP.fire, 26); C.shake = 0.22; C.hit = 0.6;
        for (let i = 0; i < 60; i++) { const s = rnd(1, 7); spark.emit(M0.x, M0.y, M0.z, d.x * s + rnd(-0.9, 0.9), rnd(0, 2.6), d.z * s + rnd(-0.9, 0.9), rnd(0.08, 0.2), rnd(0.15, 0.5), i % 3 ? SP.fire : SP.gold, { drag: 3 }); } for (let i = 0; i < 26; i++) { const s = rnd(0.4, 3.2); dust.emit(M0.x, M0.y, M0.z, d.x * s + rnd(-0.4, 0.4), rnd(0.1, 1), d.z * s + rnd(-0.4, 0.4), rnd(0.35, 0.8), rnd(0.8, 1.8), SP.white, { a: 0.4, grow: 2.4, drag: 2.4 }); }
        tween(0.1, k => { p.x = x - d.x * 0.2 * k; p.z = z - d.z * 0.2 * k; wheels(A, -0.02); A.body.rotation.x = -0.16 * k; }, EZ.out).then(() => tween(0.5, k => { p.x = x - d.x * 0.2 * (1 - k); p.z = z - d.z * 0.2 * (1 - k); A.body.rotation.x = -0.16 * (1 - k); }));
        const E1 = new V3(v.x, V.K.h * 0.5, v.z), H = 0.9 + L * 0.16, D = clamp(0.42 + L * 0.07, 0.5, 1.0); ball.visible = true; SFX.play('fly', D); let cutTo = false; const lk = C.shot && (C.shot.look = C.shot.look.clone());
        await tween(D, (k, r) => {
          ball.position.lerpVectors(M0, E1, r); ball.position.y += 4 * r * (1 - r) * H; const q = ball.position; for (let i = 0; i < 4; i++) spark.emit(q.x + rnd(-0.05, 0.05), q.y + rnd(-0.05, 0.05), q.z + rnd(-0.05, 0.05), rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(0.1, 0.22), rnd(0.2, 0.5), i ? SP.fire : SP.gold); dust.emit(q.x, q.y, q.z, 0, 0.1, 0, 0.2, 0.8, SP.white, { a: 0.3, grow: 1.5 });
          if (lk && !cutTo) lk.lerp(q, 0.25); if (sh && !cutTo && r > 0.42) { cutTo = true; showAll(); const m2 = new V3(v.x, 0.62, v.z), c = bestShot(m2, d, V, V, 2.7, 1.35); C.shot = { pos: c, look: m2, fov: 46, k: 11 }; hideBlockers(c, m2, V, V); }
        }, EZ.lin); ball.visible = false; if (g !== gen) return;
        SFX.play('cannon'); for (let i = 0; i < 80; i++) { const a = Math.random() * TAU, s = rnd(1, 6), e = rnd(0, 1); spark.emit(v.x, 0.5, v.z, Math.sin(a) * s, e * 5, Math.cos(a) * s, rnd(0.12, 0.34), rnd(0.2, 0.7), i % 3 ? SP.fire : SP.gold, { drag: 2.4 }); } shell.visible = true; shell.position.set(v.x, 0.5, v.z); shM.uniforms.c.value.copy(SP.fire); tween(0.45, k => { shell.scale.setScalar(0.3 + 2.4 * k); shM.uniforms.a.value = 1 - k; }, EZ.out).then(() => { if (g === gen) shell.visible = false; });
        await impact(V, d, 3.4, 2.6);
      },
      async A(A, V, d, ry) {   // 사: 부채를 펼쳐 부적 회오리 → 번개 → 빛기둥
        const g = gen, col = SP[A.c], c2 = SP2[A.c], q = API.short ? 0.5 : 1, few = Qv.lv > 1 ? 0.5 : 1, ap = A.root.position, v = V.root.position; void ry;
        SFX.play('spell'); const go = pose(A, 0.45 * q, { R: [-1.5, 0, -0.5], L: [-0.8, 0, 0.5], B: [-0.12, 0.25, 0] }, EZ.out); rune(0, ap.x, 0.03, ap.z, 0, 0, 2.2, col, 1.5, 0.5 * q); rune(2, v.x, 0.035, v.z, 0, 0, 2.1, c2, 2.6, 0.5 * q);
        await tween(0.6 * q, k => { const t = world(A, A.aR, A.K.orb); for (let i = 0; i < 3 * few; i++) { const a = Math.random() * TAU, r = 0.7 * (1.15 - k); spark.emit(t.x + Math.sin(a) * r, t.y + rnd(-r, r), t.z + Math.cos(a) * r, -Math.sin(a) * r * 3.4, 0, -Math.cos(a) * r * 3.4, 0.08, 0.28, i ? col : c2); } }, EZ.io); await go; if (g !== gen) return;
        SFX.play('whoosh'); SFX.play('wind', 1.3 * q); await pose(A, 0.14, { R: [0.5, 0, 0.35], B: [0.16, -0.3, 0] }, EZ.in); if (g !== gen) return; const t0 = world(A, A.aR, A.K.orb); tals.forEach(t => { t.visible = true; t.position.copy(t0); });
        const lk = C.shot && !API.short ? (C.shot.look = C.shot.look.clone()) : null, ly = lk ? lk.y : 0, r0 = V.root.rotation.y; let zt = 0.35; pose(A, 0.5 * q, { R: [-0.9, 0, -0.4], L: [-1.6, 0, 0.3], B: [-0.08, 0, 0] });
        await tween(1.25 * q, (k, r) => {
          const up = clamp((r - 0.2) / 0.8, 0, 1); v.y = 0.6 * EZ.io(up); V.root.rotation.y = r0 + up * up * 9; V.body.rotation.set(Math.sin(r * 30) * 0.08, 0, Math.cos(r * 26) * 0.09); if (lk) lk.y = ly + 0.3 * up;
          tals.forEach((t, i) => { const a = r * 13 + i / 14 * TAU, R1 = 0.62 + 0.12 * Math.sin(i * 2.1), y = 0.2 + ((i * 0.37 + r * 0.8) % 1) * 1.5, u = clamp(r * 4 - i * 0.05, 0, 1); lP.set(v.x + Math.sin(a) * R1, y, v.z + Math.cos(a) * R1); t.position.lerpVectors(t0, lP, u); t.rotation.set(Math.sin(a * 2) * 0.4, a, 0.3); });
          for (let i = 0; i < 5 * few; i++) { const a = r * 20 + i * TAU / 5, y = (r * 2.2 + i * 0.21) % 1.8, R2 = 0.22 + y * 0.34; spark.emit(v.x + Math.sin(a) * R2, y, v.z + Math.cos(a) * R2, Math.cos(a) * 1.6, 0.9, -Math.sin(a) * 1.6, 0.1, 0.38, i % 2 ? c2 : col); }
          if (r > zt) { zt += 0.16; const h = new V3(v.x + rnd(-0.1, 0.1), v.y + rnd(0.3, V.K.h * 0.9), v.z + rnd(-0.1, 0.1)); for (let j = 0; j < 2; j++) arc(tals[Math.random() * 14 | 0].position, h, 0.045, j ? c2 : col, 0.2); SFX.play('zap'); flash(h.x, h.y, h.z, col, 11); C.shake = Math.max(C.shake, 0.05); }
        }, EZ.lin); if (g !== gen) return;
        SFX.play('holy'); pose(A, 0.1, { R: [0.7, 0, 0.2], L: [-0.3, 0, 0.3], B: [0.2, 0, 0] }, EZ.in); pillar.visible = true; pillar.position.set(v.x, 0, v.z); pilM.uniforms.c.value.copy(col); pilM.uniforms.c2.value.copy(c2); await tween(0.09, k => { pillar.scale.set(0.25 + k * 0.75, 1, 0.25 + k * 0.75); pilM.uniforms.a.value = k * 0.62; }, EZ.in); if (g !== gen) return;
        tween(0.75, k => { pilM.uniforms.a.value = 0.62 * (1 - k); const w = 1 + k * 0.35; pillar.scale.set(w, 1, w); }).then(() => { if (g === gen) pillar.visible = false; }); tals.forEach((t, i) => { const s = t.position.clone(), a = i / 14 * TAU; tween(0.5, k => { t.position.set(s.x + Math.sin(a) * 1.6 * k, s.y * (1 - k * 0.6), s.z + Math.cos(a) * 1.6 * k); t.rotation.z = k * 6; }, EZ.out).then(() => { if (g === gen) t.visible = false; }); });
        sparks(v.x, 0.7, v.z, 80 * few, col, 6, 0.09); sparks(v.x, 0.9, v.z, 60 * few, c2, 5, 0.08); [0, 2].forEach(i => runeOff(i, 0.55, 1.7)); await impact(V, d, 3.0, 2.0); v.y = 0;
      },
      async K(A, V, d, ry) {   // 궁: 큰 칼을 머리 위로 들어 땅까지 가름
        const v = V.root.position; SFX.play('draw'); SFX.play('charge'); await pose(A, 0.5, { R: [-2.75, 0, 0.1], L: [-0.5, 0, 0.35], B: [-0.26, 0, 0] }, EZ.out); const t = world(A, A.aR, [0, 0.5, 0.35]); sparks(t.x, t.y, t.z, 26, SP.gold, 1.8, 0.1); flash(t.x, t.y, t.z, SP.gold, 10); await wait(0.16); SFX.play('whoosh'); cut(new V3(v.x - d.x * 0.36, 0.95, v.z - d.z * 0.36), ry + Math.PI / 2, 0.9, 2.3, SP.gold); await pose(A, 0.12, { R: [0.7, 0, 0.05], B: [0.4, 0, 0] }, EZ.in); SFX.play('clang');
        for (let i = 0; i < 44; i++) { const u = i / 44, s = rnd(-0.12, 0.12); spark.emit(v.x + d.x * (u * 1.6 - 0.4) + d.z * s, 0.05, v.z + d.z * (u * 1.6 - 0.4) - d.x * s, 0, rnd(1.5, 4.5) * (1 - u * 0.6), 0, rnd(0.1, 0.2), rnd(0.25, 0.6), i % 2 ? SP.gold : SP[A.c], { drag: 2 }); } shock(v.x, v.z, 4); await impact(V, d, 3.8, 0.9);
      }
    };

    const REACH = { S: 0.86, H: 0.92, E: 1.16, C: 1.5, A: 1.15, K: 0.92 };
    async function fight(A, V, short) {
      lod(A.c + A.t, V.c + V.t); frags(V); const g = gen, p = A.root.position, vp = V.root.position, dir = new V3(vp.x - p.x, 0, vp.z - p.z), L = dir.length(); dir.normalize(); const ry = Math.atan2(dir.x, dir.z), turn = short ? 0.16 : 0.34;
      if (A.t === 'P') {   // 포는 제자리에서 쏨
        if (!short) { const m0 = new V3(p.x + dir.x * 0.3, 0.55, p.z + dir.z * 0.3), c = bestShot(m0, dir, A, A, 2.0, 0.95); C.shot = { pos: c, look: m0, fov: 46, k: 6 }; hideBlockers(c, m0, A, V); } SFX.play('grind', 0.25); await Promise.all([rotTo(A, ry, turn), rotTo(V, ry + Math.PI, turn)]); if (g !== gen) return; if (!short) await wait(0.15); if (g !== gen) return; await ATK.P(A, V, dir, ry); if (g !== gen) return; if (!short) await wait(0.35); return;
      }
      const reach = Math.min(REACH[A.t], Math.max(L, 0.86)), sx = vp.x - dir.x * reach, sz = vp.z - dir.z * reach, big = Math.max(A.K.h, V.K.h) * (A.t === 'E' ? 1.12 : 1), mid = new V3((sx + vp.x) / 2, big * 0.5, (sz + vp.z) / 2), far = L > reach + 0.25;
      if (!short) { const back = new V3(p.x - dir.x * 1.95 + dir.z * 0.6, Math.max(1.75, A.K.h + 0.6), p.z - dir.z * 1.95 - dir.x * 0.6); C.shot = { pos: back, look: vp.clone().setY(0.55), fov: 46, k: 5.5 }; hideBlockers(back, p.clone().setY(0.7), A, V); }
      SFX.play('grind', 0.25); await Promise.all([rotTo(A, ry, turn), rotTo(V, ry + Math.PI, turn)]); if (g !== gen) return;
      if (far) { const d = clamp(L * 0.13, 0.28, 0.8); if (!short) { const s = C.shot, p0 = s.pos.clone(), mv = new V3(sx - p.x, 0, sz - p.z); tween(d, k => { s.pos.copy(p0).addScaledVector(mv, k * 0.75); }); } await (A.t === 'H' ? leapTo(A, sx, sz, d + 0.12, 0.75) : slideTo(A, sx, sz, d)); if (g !== gen) return; }
      else if (L < reach - 0.02) { await slideTo(A, sx, sz, 0.16); if (g !== gen) return; }
      if (!short) { showAll(); const c = bestShot(mid, dir, A, V, 1.3 + big * 1.08 + ({ A: 0.5, E: 0.75, C: 0.75 }[A.t] || 0), 0.85 + big * 0.18); C.shot = { pos: c, look: mid, fov: 44, k: 9 }; [mid, vp.clone().setY(0.7), new V3(sx, 0.7, sz)].forEach(q => hideBlockers(c, q, A, V)); const s = C.shot, p1 = c.clone(); tween(A.t === 'A' || A.t === 'E' ? 3.6 : 2.4, k => { s.pos.lerpVectors(p1, mid, k * 0.16).setY(p1.y - k * 0.12); }, EZ.lin); await wait(0.14); if (g !== gen) return; }
      await ATK[A.t](A, V, dir, ry); if (g !== gen) return; if (!short) await wait(0.42);
    }

    /* 수 한 번: 잡으면 싸움 → 그 자리로 · 아니면 걸어감 (마는 뛰고, 포는 다른 말을 넘어 날아감) */
    let queue = Promise.resolve();
    async function doMove(m, before, after, onPlace) {
      const g = gen, fr = m[1] * COLS + m[0], to = m[3] * COLS + m[2], A = at(fr); if (!A) { onPlace && onPlace(); sync(after); return; }
      fast = false; lod(); const tx = PX(to), tz = PZ(to), V = before[m[3]][m[2]] ? at(to) : null;
      if (V) { await fight(A, V, API.short); if (g !== gen) return; bury(V); }
      const p = A.root.position, L = Math.hypot(tx - p.x, tz - p.z), ang = Math.atan2(tx - p.x, tz - p.z), hop = A.t === 'P' || A.t === 'H';
      if (V) pose(A, 0.35, ZP); else { await rotTo(A, L < 0.1 ? A.root.rotation.y : 'CPHE'.includes(A.t) ? ang : A.face + clamp(((ang - A.face + Math.PI * 3) % TAU) - Math.PI, -0.35, 0.35), 'CPHE'.includes(A.t) ? 0.2 : 0.1); if (g !== gen) return; }
      const d = V && !(A.t === 'P') ? 0.32 : clamp(0.3 + L * 0.085, 0.36, 0.95); if (hop && L > 0.7) { if (A.t === 'H' && !V) { await pose(A, 0.12, { B: [-0.3, 0, 0] }); if (g !== gen) return; } if (V) { showAll(); if (C.shot) { const m2 = new V3(tx, 0.7, tz); C.shot = { pos: C.shot.pos, look: m2, fov: 50, k: 5 }; } } await leapTo(A, tx, tz, d + 0.16, A.t === 'P' ? 1.9 : 1.6); } else await slideTo(A, tx, tz, d); if (g !== gen) return;
      if (!hop) { SFX.play('thud'); puff(tx, 0.04, tz, 6, DUST.f, 0.8, 0.3); }
      showAll(); C.shot = null; A.sq = to; rotTo(A, A.face, 0.3); if (!V) pose(A, 0.2, ZP);
      lod(); onPlace && onPlace(); await wait(0.12); if (g !== gen) return; sync(after);
    }
    function sync(b0) {   // 판과 말이 어긋났으면 바로잡음 (같으면 아무 일 없음)
      const b = flat(b0), live = men.filter(m => !m.dead); let bad = live.length !== b.filter(Boolean).length; for (const m of live) if (b[m.sq] !== m.c + m.t) bad = true;
      if (bad) { reset(b0); return; } for (const m of live) { m.root.position.set(PX(m.sq), 0, PZ(m.sq)); m.root.scale.setScalar(1); m.aR.position.fromArray(m.K.R); m.hide = false; } ghost = [];
    }
    function reset(b0) {
      gen++; tw.length = 0; slow = 1; lod(); fast = false; C.shot = null; C.shake = 0; boom.intensity = 0; [slash, wave, crack, pillar, shell, ball].concat(runes, arcs, tals).forEach(x => { x.visible = false; }); bits.forEach(x => S.remove(x.me)); bits.length = 0; dust.clear(); spark.clear(); men = []; grave.w = grave.b = 0; ghost = []; queue = Promise.resolve(); moved = 1;
      const n = {}; flat(b0).forEach((p, i) => { if (p) { man(p, i); n[p] = (n[p] || 0) + 1; } });
      for (const c of 'wb') for (const t of 'CPHEAS') { let miss = CAP[t] - (n[c + t] || 0); while (miss-- > 0) bury(man(c + t, -1)); }   // 없는 말 = 이미 잡힌 말
    }
    async function finale(s) {   // 외통수: 진 궁이 칼을 떨구고 무너짐 · 이긴 편은 무기를 들어 올림
      const lose = s ? 'b' : 'w'; lod('wK', 'bK'); const g = gen, K = men.find(m => !m.dead && m.t === 'K' && m.c === lose); if (!K) { await wait(0.3); return; } frags(K);
      const p = K.root.position, home = new V3(); homePos(1, home); const f = Math.hypot(home.x, home.z) || 1, c = new V3(p.x + home.x / f * 2.5 + 0.7, 1.75, p.z + home.z / f * 2.5); C.shot = { pos: c, look: new V3(p.x, 0.85, p.z), fov: 42, k: 4.5 }; hideBlockers(c, new V3(p.x, 0.85, p.z), K, K); SFX.play('gong');
      await rotTo(K, Math.atan2(home.x, home.z), 0.55); if (g !== gen) return; pose(K, 0.5, { B: [0.42, 0, 0], L: [0.5, 0, 0.2] }); await pose(K, 0.5, { R: [1.1, 0, -0.5] }, EZ.in); if (g !== gen) return; SFX.play('clang'); await wait(0.25); if (g !== gen) return;
      SFX.play('smash'); flash(p.x, 1, p.z, SP[lose], 18); shock(p.x, p.z, 4.5); shatter(K, new V3(0, 0, 0), 0.5, 2.6); C.shake = 0.26; slow = 0.3; await wait(0.2); slow = 1; if (g !== gen) return;
      SFX.play('win'); SFX.play('drum'); showAll(); C.shot = { pos: homePos(9.4, new V3()).setY(3.6), look: new V3(0, 0.8, 0), fov: 46, k: 2.2 }; const W = men.filter(m => !m.dead && m.c !== lose); W.forEach((m, i) => { setTimeout(() => { if (g === gen) pose(m, 0.4, { R: [-2.4, 0, 0], B: [-0.12, 0, 0] }, EZ.back); }, i * 25); }); for (let i = 0; i < 6; i++) { sparks(rnd(-3.5, 3.5), rnd(2, 3.6), rnd(-3.5, 3.5), 36, i % 2 ? SP.gold : SP[lose === 'w' ? 'b' : 'w'], 3.6, 0.13); await wait(0.24); if (g !== gen) return; }
    }

    /* ---------- 고르기: 말(원통) 먼저, 없으면 바닥 자리 ---------- */
    const ray = new T.Raycaster(), v2 = new T.Vector2();
    function pick(x, y) {
      v2.set(x / o.w * 2 - 1, 1 - y / o.h * 2); camera.updateMatrixWorld(); ray.setFromCamera(v2, camera); const O = ray.ray.origin, D = ray.ray.direction; let best = -1, bt = 1e9;
      const dx = O.x - C.look.x, dz = O.z - C.look.z, l = Math.hypot(dx, dz) || 1;
      for (const m of men) {
        if (m.dead || m.hide) continue; const p = m.root.position;
        // 이름표도 누를 수 있음
        const s = LAB[m.c + m.t].s * 0.46, nx = camera.matrixWorld.elements, N = [nx[8], nx[9], nx[10]], lo = LD(m.t), px = p.x + dx / l * lo, py = 0.21, pz = p.z + dz / l * lo, dn = D.x * N[0] + D.y * N[1] + D.z * N[2], tt = ((px - O.x) * N[0] + (py - O.y) * N[1] + (pz - O.z) * N[2]) / dn; if (tt > 0 && tt < bt && Math.hypot(O.x + D.x * tt - px, O.y + D.y * tt - py, O.z + D.z * tt - pz) < s) { bt = tt; best = m.sq; }
        const r = m.K.r * 0.8, ox = O.x - p.x, oz = O.z - p.z, a = D.x * D.x + D.z * D.z, b = ox * D.x + oz * D.z, c = ox * ox + oz * oz - r * r, q = b * b - a * c; if (q < 0 || a < 1e-9) continue; const t0 = (-b - Math.sqrt(q)) / a, t1 = (-b + Math.sqrt(q)) / a, ya = O.y + D.y * t0, yb = O.y + D.y * t1, H = m.K.h * 0.9; if (Math.max(ya, yb) < 0 || Math.min(ya, yb) > H) continue; const t = ya > H ? (H - O.y) / D.y : t0; if (t > 0 && t < bt) { bt = t; best = m.sq; }
      }
      const t = -O.y / D.y, gx = Math.round(O.x + D.x * t + 4), gz = Math.round(O.z + D.z * t + 4.5), floor = t > 0 && gx >= 0 && gx < COLS && gz >= 0 && gz < ROWS ? gz * COLS + gx : -1;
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
    R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; let moved = 1, shN = 0, raf = 0, last = 0, dead = false, clockT = 0;
    function frame(now, force) {
      const real = clamp((now - last) / 1000, 0, 0.1); if (!force && real < 0.0155 && last) return; if (last && now - last < 400) quality(now - last); last = now;
      const dt = real * (fast ? 4 : 1) * speed, sdt = dt * (fast ? 1 : slow); clockT += real; uT.value = clockT;
      stepTw(sdt); stepBits(sdt); dust.step(sdt); spark.step(sdt); stepCam(dt, now);
      if (motes.visible && Qv.lv < 2) API0.lant(clockT); fire.forEach((l, i) => { l.intensity = 2.3 + Math.sin(clockT * 9 + i * 2) * 0.25 + Math.sin(clockT * 23 + i) * 0.15; }); motes.position.y = Math.sin(clockT * 0.25) * 0.3; motes.rotation.y = clockT * 0.01;
      for (const q in MK) MK[q].pool.forEach(m => { if (m.visible && m.userData.spin) m.rotation.y = clockT * (q === 'cap' || q === 'chk' ? -0.9 : 0.6); }); runes.forEach(m => { const u = m.userData; if (!m.visible) return; if (u.up) { m.rotation.x = Math.PI / 2; m.rotation.z = 0; m.rotateY(clockT * u.spin); } else m.rotation.y = clockT * u.spin; }); MK.cap.m.opacity = MK.chk.m.opacity = 0.78 + Math.sin(clockT * 6) * 0.22;
      if (chkSq >= 0 && !tw.length) { const k = at(chkSq); if (k) k.body.rotation.z = Math.sin(clockT * 34) * 0.012; }
      flush(); if (moved || tw.length || bits.length || ++shN > 30) { shN = 0; R.shadowMap.needsUpdate = true; } moved = tw.length || bits.length; R.render(S, camera); o.onFrame && o.onFrame();
    }
    const loop = now => { if (dead) return; raf = requestAnimationFrame(loop); frame(now); };
    const lost = e => { e.preventDefault(); if (!dead && o.onLost) o.onLost(); }; cv.addEventListener('webglcontextlost', lost);
    const API = {
      canvas: cv, short: false, letters, sfx: SFX, sync, reset, marks, pick, finale, frame,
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
  window.GoJanggi3D = { load, create, sfx: SFX };
})();
