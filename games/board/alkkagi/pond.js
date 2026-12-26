/*
 * gogo?gogo! — 장기 알까기 3D 「달밤 연못」 (선생님 2026-12-26 「장기알까지도 3D로 해보자. 이팩트있게」)
 *  - 규칙·물리·컴퓨터·온라인은 game.js 그대로. 이 파일은 '보여 주는 일'만 함 (three.js r149 · scfight/vendor 것을 같이 씀)
 *  - 그림·3D 파일 없음: 연못·정자·장기판·장기알·물보라를 모두 코드로 만듦
 *  - 판 밖으로 나간 알은 연못에 풍덩 빠져 물보라가 튀고, 나무라서 다시 떠올라 물 위를 떠다님
 *
 *  GoAkPond.load() → Promise<THREE>
 *  GoAkPond.create({ THREE, w, h, px, onFrame, onSlow, onLost }) → {
 *    reset(ps) 알 처음부터 · pose(ps) 알 자리 옮기기 (판 좌표 420×500 그대로) · turn(편 | -1) 고를 수 있는 알 빛내기
 *    aim({ i, ang, pow } | null) 당기는 모습 · launch(i, 세기, 앞날) 쏘는 순간 · hit(a, b, x, y, 세기) 부딪힘
 *    ground(x, y) 화면 자리 → 판 좌표 · project(x, y, 높이) 판 좌표 → 화면 자리
 *    rate() 굴러가는 빠르기 배율 (느린 장면) · finale(이긴 편) → Promise
 *    side(0|1) · view(이름) · orbit(dx, dy) · fit(k) · idle(bool) · simple(간단히) · sfx · canvas · destroy() }
 */
(function () {
  'use strict';
  let threeP = null;
  const load = () => threeP || (threeP = window.THREE ? Promise.resolve(window.THREE) : new Promise((res, rej) => {
    const sc = document.createElement('script'); sc.src = 'games/action/scfight/vendor/three.min.js?v=149';
    sc.onload = () => (window.THREE ? res(window.THREE) : rej(new Error('three'))); sc.onerror = () => { threeP = null; rej(new Error('three')); };
    document.head.appendChild(sc);
  }));

  /* ================= 효과음 (파일 없이 바로 만드는 소리 · 켜기/끄기는 RPG·체스와 같은 자리) ================= */
  const SFX = (() => {
    const KEY = 'gogogogo.sfxMuted'; let ac = null, out = null, noise = null;
    const muted = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
    function on() {
      if (muted() || document.hidden) return 0;
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return 0;
        try {
          ac = new AC(); const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5;
          out = ac.createGain(); out.gain.value = 0.4; out.connect(cp); cp.connect(ac.destination);
          const n = ac.sampleRate; noise = ac.createBuffer(1, n, n); const a = noise.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
        } catch (e) { ac = null; return 0; }
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return ac.currentTime + 0.005;
    }
    const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(p, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
    function tone(t, type, f0, f1, a, d, p) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); env(g, t, a, p, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + 0.05); }
    function hiss(t, type, f0, f1, q, a, d, p) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d); env(g, t, a, p, d); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.9); s.stop(t + a + d + 0.05); }
    const P = {
      pick(t) { tone(t, 'triangle', 720, 980, 0.004, 0.09, 0.18); },
      pull(t, v) { tone(t, 'sawtooth', 120 + v * 260, 135 + v * 290, 0.005, 0.05, 0.05); },
      shoot(t, v) { tone(t, 'triangle', 520 + v * 200, 90, 0.003, 0.16, 0.5); hiss(t, 'bandpass', 700, 3200, 1.4, 0.03, 0.14 + v * 0.16, 0.4 + v * 0.7); if (v > 0.85) tone(t, 'sine', 90, 34, 0.004, 0.4, 0.8); },
      knock(t, v) { const k = 0.9 + Math.random() * 0.25; tone(t, 'sine', 1250 * k, 780 * k, 0.001, 0.05 + v * 0.03, 0.25 + v * 0.5); tone(t, 'triangle', 2300 * k, 1500 * k, 0.001, 0.03, 0.12 + v * 0.25); hiss(t, 'bandpass', 2600, 900, 1.6, 0.001, 0.035, 0.3 + v * 0.8); if (v > 0.6) tone(t, 'sine', 150, 45, 0.002, 0.24, v * 0.9); },
      fall(t) { tone(t, 'sine', 1150, 330, 0.02, 0.42, 0.16); },
      splash(t, v) { hiss(t, 'lowpass', 2600, 240, 0.8, 0.006, 0.5 + v * 0.2, 1.1); hiss(t + 0.09, 'bandpass', 1300, 3600, 1, 0.06, 0.42, 0.42); tone(t, 'sine', 210, 48, 0.004, 0.3, 0.8); for (let i = 0; i < 6; i++) { const u = t + 0.28 + Math.random() * 0.5, f = 700 + Math.random() * 1100; tone(u, 'sine', f, f * 1.7, 0.004, 0.05, 0.09); } },
      combo(t, n) { [523, 659, 784, 1047, 1319].slice(0, 2 + Math.min(3, n)).forEach((f, i) => { tone(t + i * 0.07, 'triangle', f, f, 0.008, 0.26, 0.26); tone(t + i * 0.07, 'square', f * 2, f * 2, 0.008, 0.1, 0.03); }); },
      oops(t) { tone(t, 'triangle', 420, 300, 0.01, 0.18, 0.24); tone(t + 0.16, 'triangle', 300, 170, 0.01, 0.34, 0.26); },
      gong(t) { [98, 147, 233, 311].forEach((f, i) => tone(t, i ? 'triangle' : 'sine', f, f * 0.985, 0.006, 1.5 - i * 0.25, 0.5 - i * 0.1)); hiss(t, 'bandpass', 900, 300, 1.2, 0.004, 0.5, 0.35); },
      boom(t) { tone(t, 'sine', 120, 38, 0.004, 0.4, 0.5); hiss(t, 'lowpass', 1600, 200, 0.7, 0.004, 0.5, 0.5); hiss(t + 0.16, 'highpass', 4200, 6800, 1, 0.05, 0.4, 0.12); },
      win(t) { [392, 523, 659, 784, 1047].forEach((f, i) => { tone(t + i * 0.12, 'triangle', f, f, 0.012, i === 4 ? 1 : 0.3, 0.3); tone(t + i * 0.12, 'sawtooth', f / 2, f / 2, 0.02, i === 4 ? 0.8 : 0.25, 0.05); }); }
    };
    return {
      play(k, v) { const t = on(); if (t) try { P[k](t, v == null ? 1 : v); } catch (e) { /* 소리는 없어도 됨 */ } }, muted,
      toggle() { const m = !muted(); try { localStorage.setItem(KEY, m ? '1' : '0'); } catch (e) { /* noop */ } return m; },
      close() { if (ac) { ac.close().catch(() => {}); ac = null; } }
    };
  })();

  /* ================= 도우미 ================= */
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = k => k * k * (3 - 2 * k);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // 판 좌표(420×500) ↔ 3D 자리: 50 = 1칸. 판 윗면 = 높이 0, 물 = WATER
  const U = 50, CX = 210, CY = 250, BW = 384 / U, BH = 464 / U, WATER = -1.55, STEP_SEC = 1 / 120;
  const wx = x => (x - CX) / U, wz = y => (y - CY) / U;
  const TYPES = ['K', 'C', 'P', 'H', 'E', 'A', 'S'], HAN = { K: ['楚', '漢'], C: ['車', '車'], P: ['包', '包'], H: ['馬', '馬'], E: ['象', '象'], A: ['士', '士'], S: ['卒', '兵'] };
  const TEAM = [
    { ink: '#0B6B3C', ring: '#17A45C', lac: '#0E7F48', lacD: '#0A5C35', glow: '#3DFFA2', fire: '#7DFFC4' },
    { ink: '#B3141F', ring: '#E8404A', lac: '#C22330', lacD: '#8C1420', glow: '#FF5E5E', fire: '#FF9A6B' }
  ];
  const VIEW = { far: [0, 0.94], top: [0, 1.42], low: [0, 0.6], side: [0.6, 0.82] };   // [돌린 각, 올려다본 각]

  function create(o) {
    const T = o.THREE, V3 = T.Vector3;
    const lin = h => new T.Color(h).convertSRGBToLinear();
    const cv = document.createElement('canvas');
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.setPixelRatio(1);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    const S = new T.Scene(); S.fog = new T.Fog(lin('#2A2460'), 24, 62);
    const camera = new T.PerspectiveCamera(36, o.w / o.h, 0.1, 160);
    const trash = [], keep = x => { trash.push(x); return x; };
    const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = keep(new T.CanvasTexture(c)); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
    const uT = { value: 0 };   // 흐르는 시간 (물·꽃잎·화살표가 함께 씀)

    /* ---------- 빛 ---------- */
    S.add(new T.HemisphereLight(lin('#A9B8FF'), lin('#4A3566'), 0.5));
    const key = new T.DirectionalLight(lin('#FFE3B8'), 1.45); key.position.set(-5, 11, 4); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -6.4, right: 6.4, top: 6.4, bottom: -6.4, near: 2, far: 24 }); S.add(key, key.target);
    const rim = new T.DirectionalLight(lin('#8FA8FF'), 0.45); rim.position.set(6, 6, -9); S.add(rim);
    const boom = new T.PointLight(lin('#FFD27A'), 0, 9, 2); S.add(boom);   // 부딪히는 순간 번쩍

    /* ---------- 여러 도형을 한 덩어리로 (색은 꼭짓점에) ---------- */
    const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
    class Kit {
      constructor() { this.p = []; this.n = []; this.c = []; }
      add(g, col, x, y, z, rx, ry, rz, sx, sy, sz) {
        if (sx == null) sx = 1; if (sy == null) sy = sx; if (sz == null) sz = sx;
        M4.compose(new V3(x || 0, y || 0, z || 0), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0, 'YXZ')), new V3(sx, sy, sz));
        const q = g.index ? g.toNonIndexed() : g; q.applyMatrix4(M4); const P = q.attributes.position.array, N = q.attributes.normal.array, C = lin(col);
        for (let i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); this.c.push(C.r, C.g, C.b); }
        q.dispose(); return this;
      }
      geo() { const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); return g; }
      mesh(mat, shadow) { const m = new T.Mesh(this.geo(), mat); m.receiveShadow = !!shadow; m.castShadow = !!shadow; return m; }
    }
    const G = {
      box: (x, y, z) => new T.BoxGeometry(x, y, z), cyl: (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 12), sph: (r, a, b) => new T.SphereGeometry(r, a || 14, b || 10),
      cone: (r, h, n) => new T.ConeGeometry(r, h, n || 8), ico: (r, d) => new T.IcosahedronGeometry(r, d || 0), tor: (r, t, a, b) => new T.TorusGeometry(r, t, a || 6, b || 20),
      lathe: (pts, n) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n || 16)
    };
    const matV = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 }));
    const matGlow = keep(new T.MeshBasicMaterial({ vertexColors: true, fog: true }));
    const matGold = keep(new T.MeshStandardMaterial({ color: lin('#F0B63C'), emissive: lin('#5A3300'), roughness: 0.32, metalness: 0.65 }));
    const softTex = canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 1, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
    const glowSprite = (col, s, op) => { const m = new T.Sprite(keep(new T.SpriteMaterial({ map: softTex, color: lin(col), blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: op == null ? 0.8 : op, fog: false }))); m.scale.set(s, s, 1); return m; };

    /* ---------- 하늘·달·산 ---------- */
    const land = new T.Group(); S.add(land);   // 배경 전체 (온라인 '한' 쪽에서 볼 때 반 바퀴 돌림)
    const sky = new T.Mesh(keep(new T.SphereGeometry(90, 32, 20)), keep(new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: uT },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform float t;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5);}
        void main(){float y=clamp(d.y,0.,1.);vec3 c=mix(vec3(.62,.24,.30),vec3(.20,.10,.36),smoothstep(0.,.22,y));c=mix(c,vec3(.035,.035,.16),smoothstep(.18,.75,y));
        vec3 g=floor(d*70.);float s=step(.9965,h(g))*smoothstep(.12,.4,y)*(.55+.45*sin(t*2.+h(g+3.)*40.));c+=s*vec3(.9,.92,1.);
        vec3 m=normalize(vec3(.42,.36,-.83));float k=dot(d,m);c+=vec3(1.,.93,.72)*smoothstep(.9962,.9968,k)*1.25;c+=vec3(.9,.66,.42)*pow(max(k,0.),60.)*.38;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        }` })));
    land.add(sky);
    const hills = new Kit();
    [[30, '#4A3A82', 5.2, 3], [40, '#6A4A92', 8.5, 8], [52, '#8A5A9A', 12, 14]].forEach(([r, col, h, sd]) => {
      const n = 72, pos = [], q = rng(sd), ph = [q() * 9, q() * 9, q() * 9]; const y = a => WATER + h * (0.34 + 0.3 * Math.sin(a * 5 + ph[0]) * Math.sin(a * 2 + ph[1]) + 0.2 * Math.abs(Math.sin(a * 9 + ph[2])));
      for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, p = [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]; p.forEach(([k, u]) => pos.push(Math.sin(k) * r, u ? y(k) : WATER - 1, Math.cos(k) * r)); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); hills.add(g, col);
    });
    const hillMat = keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })); land.add(hills.mesh(hillMat));

    /* ---------- 연못 물 (물결 + 물에 빠진 자리의 동그란 물결 10개) ---------- */
    const RIP = Array.from({ length: 10 }, () => new T.Vector4(0, 0, -99, 0)); let ripN = 0;
    const lampPos = Array.from({ length: 8 }, () => new V3(0, 0, 0));
    const waterMat = keep(new T.ShaderMaterial({
      uniforms: { t: uT, rip: { value: RIP }, lamp: { value: lampPos } },
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 w;uniform float t;uniform vec4 rip[10];uniform vec3 lamp[8];
        vec2 wave(vec2 p){vec2 g=vec2(0.);g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*1.7+t*.9);g+=vec2(-.5,.86)*cos(dot(p,vec2(-.5,.86))*2.6-t*1.1)*.8;g+=vec2(.95,-.3)*cos(dot(p,vec2(.95,-.3))*4.3+t*1.6)*.55;g+=vec2(.2,.98)*cos(dot(p,vec2(.2,.98))*7.1+t*2.1+sin(p.x*1.3))*.4;return g*.045;}
        void main(){vec2 p=w.xz;vec2 g=wave(p);float foam=0.;
        for(int i=0;i<10;i++){float a=t-rip[i].z;if(a>0.&&a<3.2){vec2 q=p-rip[i].xy;float d=length(q)+.001,f=d-a*2.3,e=exp(-f*f*2.6)*exp(-a*1.25)*rip[i].w;g+=q/d*cos(f*8.)*e*.42;foam+=smoothstep(.5,1.1,e*(.6+.4*cos(f*8.)))*.6;}}
        vec3 n=normalize(vec3(-g.x,1.,-g.y)),v=normalize(cameraPosition-w),r=reflect(-v,n);float fr=.06+.94*pow(1.-max(dot(n,v),0.),4.);
        vec3 deep=vec3(.008,.03,.10),shal=vec3(.012,.13,.21);float dist=length(p);vec3 c=mix(shal,deep,smoothstep(3.,15.,dist));c+=vec3(.02,.12,.13)*clamp((g.x+g.y)*3.,-.35,.8);
        vec3 sk=mix(vec3(.55,.24,.36),vec3(.10,.09,.30),smoothstep(0.,.5,r.y));c=mix(c,sk,clamp(fr*1.1+.05,0.,.9));
        vec3 m=normalize(vec3(.42,.36,-.83));c+=vec3(1.,.86,.6)*pow(max(dot(r,m),0.),240.)*1.6+vec3(1.,.8,.55)*pow(max(dot(r,normalize(vec3(-.35,.75,.3))),0.),420.)*.8;
        for(int i=0;i<8;i++){vec2 q=p-lamp[i].xy+g*3.;c+=vec3(1.,.36,.07)*lamp[i].z*(.13*exp(-dot(q,q)*.5)+.38*exp(-dot(q,q)*2.6));}
        vec2 b=max(abs(p)-vec2(${(BW / 2).toFixed(2)},${(BH / 2).toFixed(2)}),0.);c*=mix(.42,1.,smoothstep(0.,1.7,length(b)));
        c=mix(c,vec3(.85,.95,1.),clamp(foam,0.,.75));c=mix(c,vec3(.16,.09,.26),smoothstep(18.,46.,dist)*.85);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        }` }));
    const water = new T.Mesh(keep(new T.PlaneGeometry(120, 120)), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = WATER; S.add(water);
    const ripple = (x, z, a) => { RIP[ripN++ % 10].set(x, z, uT.value, a); };

    /* ---------- 둘레: 둑·정자·벚나무·석등·연잎·연꽃 ---------- */
    (() => {
      const r = rng(21), k = new Kit(), glow = new Kit(), pt = (a, d) => [Math.sin(a) * d, Math.cos(a) * d];
      k.add(new T.RingGeometry(15.5, 60, 48, 1), '#2E5A3E', 0, WATER + 0.34, 0, -Math.PI / 2);
      for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, [x, z] = pt(a + r() * 0.05, 15.5 + r() * 0.5), s = 0.6 + r() * 0.6; k.add(G.ico(s, 1), ['#7A6A9A', '#6A6496', '#8A74A0'][i % 3], x, WATER + 0.08, z, r() * 3, r() * 3, 0, 1.2, 0.6, 1); }
      // 정자 (연못 건너편)
      const px = -7.2, pz = -14.6, y0 = WATER + 0.3; k.add(G.box(5.4, 0.7, 5.4), '#8C7BB0', px, y0 + 0.2, pz).add(G.box(5, 0.24, 5), '#8A4A26', px, y0 + 0.68, pz);
      [-1, 1].forEach(a => [-1, 1].forEach(b => k.add(G.cyl(0.17, 0.19, 3, 10), '#C8322E', px + a * 2.05, y0 + 2.2, pz + b * 2.05)));
      [[0, 2.05, 4.3, 0.12], [0, -2.05, 4.3, 0.12], [2.05, 0, 0.12, 4.3], [-2.05, 0, 0.12, 4.3]].forEach(([x, z, a, b]) => { k.add(G.box(a, 0.42, b), '#1F8A64', px + x, y0 + 3.62, pz + z).add(G.box(a * 1.02 + 0.02, 0.1, b * 1.02 + 0.02), '#F2B63C', px + x, y0 + 3.4, pz + z).add(G.box(a, 0.12, b), '#C8322E', px + x, y0 + 1.25, pz + z); });
      k.add(G.lathe([[4.3, 0.12], [4.05, 0], [2.9, 0.42], [1.7, 1.05], [0.75, 1.95], [0.22, 2.7], [0, 2.75]], 4), '#33407E', px, y0 + 3.75, pz, 0, Math.PI / 4).add(G.lathe([[0, -0.05], [4.05, -0.02], [4.3, 0.12]], 4), '#1F8A64', px, y0 + 3.75, pz, 0, Math.PI / 4);
      for (let i = 0; i < 4; i++) k.add(G.box(0.16, 0.16, 4.9), '#4A5AA0', px + Math.sin(i * Math.PI / 2 + Math.PI / 4) * 2.05, y0 + 4.95, pz + Math.cos(i * Math.PI / 2 + Math.PI / 4) * 2.05, 0.68, i * Math.PI / 2 + Math.PI / 4);
      k.add(G.sph(0.26), '#F2B63C', px, y0 + 6.6, pz); glow.add(G.box(3.7, 1.9, 3.7), '#B8652A', px, y0 + 2.3, pz);
      // 벚나무
      const tree = (x, z, s) => { const y = WATER + 0.2; k.add(G.cyl(0.16 * s, 0.34 * s, 2.6 * s, 8), '#5A3440', x, y + 1.2 * s, z, 0.08, 0, 0.12).add(G.cyl(0.08 * s, 0.15 * s, 1.7 * s, 6), '#5A3440', x + 0.6 * s, y + 2.7 * s, z, 0, 0, -0.7).add(G.cyl(0.08 * s, 0.15 * s, 1.7 * s, 6), '#5A3440', x - 0.7 * s, y + 2.7 * s, z + 0.2, 0.2, 0, 0.8); for (let i = 0; i < 15; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 1.7 * s; k.add(G.ico((0.65 + r() * 0.5) * s, 1), ['#FF9CC8', '#FFB9DA', '#F57FB4', '#FFD3E8'][i % 4], x + Math.sin(a) * d, y + (3 + r() * 1.4) * s, z + Math.cos(a) * d, r() * 3, r() * 3, 0, 1, 0.8, 1); } };
      [[1.5, -17.5, 1.25], [9, -16, 1.45], [15.8, -8, 1.3], [-15.6, -7, 1.35], [17, 4, 1.3], [-17, 5, 1.5], [12, 14, 1.35], [-11, 15.5, 1.25], [3, 18, 1.4], [-15, -14, 1.5]].forEach(a => tree(a[0], a[1], a[2]));
      // 석등
      [[7, -13.6], [-13.4, 1.5], [13.8, 0], [6, 14.4], [-5, 14.8]].forEach(([x, z]) => { const y = WATER + 0.35; k.add(G.cyl(0.5, 0.6, 0.3, 8), '#8C7BB0', x, y + 0.1, z).add(G.cyl(0.16, 0.2, 1.1, 8), '#9A8ABE', x, y + 0.8, z).add(G.cyl(0.46, 0.3, 0.2, 8), '#8C7BB0', x, y + 1.4, z).add(G.cone(0.72, 0.5, 8), '#6A6AA6', x, y + 2.25, z).add(G.sph(0.12), '#F2B63C', x, y + 2.55, z); glow.add(G.cyl(0.3, 0.3, 0.55, 8), '#FFC25A', x, y + 1.76, z); const s = glowSprite('#FFB04A', 3.6, 0.55); s.position.set(x, y + 1.76, z); land.add(s); });
      // 연잎·연꽃
      const pad = s => { const g = new T.CircleGeometry(s, 18, 0.25, TAU - 0.5); g.rotateX(-Math.PI / 2); return g; };
      const lotus = (x, z, s, c) => { for (let q = 0; q < 2; q++) for (let i = 0; i < 7; i++) { const a = (i + q * 0.5) / 7 * TAU, t = q ? 0.5 : 0.95; k.add(G.sph(1, 6, 5), c[q], x + Math.sin(a) * s * (q ? 0.2 : 0.36), WATER + 0.12 + s * (q ? 0.32 : 0.2), z + Math.cos(a) * s * (q ? 0.2 : 0.36), t, a, 0, s * 0.17, s * 0.42, s * 0.06); } k.add(G.sph(s * 0.16, 8, 6), '#FFD23F', x, WATER + 0.12 + s * 0.24, z); };
      for (let i = 0; i < 44; i++) { const a = r() * TAU, d = 7 + r() * 8, [x, z] = pt(a, d); if (Math.abs(x) < 5.8 && Math.abs(z) < 6.6) continue; const s = 0.35 + r() * 0.5; k.add(pad(s), ['#2F9A5A', '#3DB46A', '#23804E'][i % 3], x, WATER + 0.03 + i * 0.0006, z, 0, r() * TAU); if (i % 4 === 0) lotus(x, z, 0.75 + r() * 0.3, i % 8 ? ['#FF8FC0', '#FFC4DF'] : ['#FFF0F6', '#FFD0E4']); }
      [[-5.6, 5.2, 0.62], [-6.1, 4.5, 0.42], [5.9, -4.6, 0.6], [5.5, -5.3, 0.4], [-5.4, -5.6, 0.5], [5.6, 5.5, 0.46]].forEach(([x, z, s], i) => { k.add(pad(s), i % 2 ? '#3DB46A' : '#2F9A5A', x, WATER + 0.034, z, 0, i); if (i % 2 === 0) lotus(x, z, 0.8, ['#FF8FC0', '#FFC4DF']); });
      land.add(k.mesh(matV)); land.add(glow.mesh(matGlow)); const pg = glowSprite('#FF9A3C', 11, 0.5); pg.position.set(px, y0 + 2.4, pz); land.add(pg);
    })();
    // 물에 띄운 연등 8개
    const lamps = (() => {
      const g = new Kit(), h = new Kit(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(G.sph(1, 7, 6), i % 2 ? '#FF6FA8' : '#FF9CC4', Math.sin(a) * 0.23, 0.13, Math.cos(a) * 0.23, 0.75, a, 0, 0.11, 0.24, 0.045); } h.add(G.cyl(0.13, 0.16, 0.3, 10), '#FFD98A', 0, 0.2, 0).add(G.sph(0.1), '#FFF6D8', 0, 0.36, 0);
      const ga = g.geo(), gb = h.geo(); return [[-5.7, -1.8], [5.5, 1.2], [-6.8, 2.6], [6.8, -2.2], [-3.4, -7.4], [3.2, -7.9], [-2.6, 7.2], [3.4, 6.9]].map(([x, z], i) => { const m = new T.Group(); m.add(new T.Mesh(ga, matV), new T.Mesh(gb, matGlow)); const s = glowSprite('#FF9A3A', 1.25, 0.6); s.position.y = 0.5; m.add(s); m.position.set(x, WATER, z); m.userData = { x, z, p: i * 1.7, s }; land.add(m); return m; });
    })();
    // 비단잉어
    const koi = (() => {
      const tex = ['#FF6A2A', '#FFD23F', '#FF4A4A'].map((c, j) => canvasTex(128, 64, g => { g.translate(4, 32); g.fillStyle = '#FFF4E2'; g.beginPath(); g.moveTo(118, 0); g.quadraticCurveTo(96, -20, 58, -15); g.quadraticCurveTo(38, -9, 26, -3); g.lineTo(2, -19); g.quadraticCurveTo(12, 0, 2, 19); g.lineTo(26, 3); g.quadraticCurveTo(38, 9, 58, 15); g.quadraticCurveTo(96, 20, 118, 0); g.fill(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = c; [[96, -3, 14], [66, 6, 15], [38, -4, 11], [10, 6 - j * 6, 9]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, TAU); g.fill(); }); }));
      const g = keep(new T.PlaneGeometry(1.3, 0.62)); g.rotateX(-Math.PI / 2);
      return [[-6, 0.5, 2.1, 1.4, 0.35, 0], [6, 0, 1.8, 2.6, -0.3, 1], [0, 7.3, 3.4, 1, 0.3, 2], [0, -8, 3.6, 1.4, -0.26, 0], [6.2, 5, 1.2, 1.6, 0.42, 2]].map(([x, z, a, b, w, j]) => { const m = new T.Mesh(g, keep(new T.MeshBasicMaterial({ map: tex[j], transparent: true, opacity: 0.62, depthWrite: false }))); m.userData = { x, z, a, b, w }; m.position.y = WATER + 0.02; land.add(m); return m; });
    })();

    /* ---------- 장기판 ---------- */
    const table = new T.Group(); S.add(table);
    (() => {
      const top = canvasTex(1024, 1238, (g, w, h) => {
        const k = w / 384, r = rng(5), gx = i => (22 + i * 42.5) * k, gy = j => (22 + j * 46.7) * k;
        const b = g.createLinearGradient(0, 0, w, h); b.addColorStop(0, '#EDB868'); b.addColorStop(0.5, '#E2A552'); b.addColorStop(1, '#D8964A'); g.fillStyle = b; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 150; i++) { const x0 = r() * w, a = 6 + r() * 16, f = 0.002 + r() * 0.003, p = r() * 9; g.strokeStyle = r() < 0.6 ? `rgba(122,66,20,${0.05 + r() * 0.13})` : `rgba(255,232,176,${0.06 + r() * 0.12})`; g.lineWidth = 0.8 + r() * 3.4; g.beginPath(); for (let y = 0; y <= h; y += 24) g.lineTo(x0 + Math.sin(y * f + p) * a + Math.sin(y * f * 3.1 + p) * a * 0.25, y); g.stroke(); }
        // 단청 무늬 띠
        const bw = 9 * k; g.fillStyle = '#7E1F22'; g.fillRect(0, 0, w, bw); g.fillRect(0, h - bw, w, bw); g.fillRect(0, 0, bw, h); g.fillRect(w - bw, 0, bw, h);
        const C = ['#1FA06A', '#F2C04A', '#2F6FD0', '#F2C04A', '#E8604A', '#F2C04A'], dia = (x, y, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - bw * 0.34); g.lineTo(x + bw * 0.5, y); g.lineTo(x, y + bw * 0.34); g.lineTo(x - bw * 0.5, y); g.fill(); g.fillStyle = '#FFF3D0'; g.beginPath(); g.arc(x, y, bw * 0.1, 0, TAU); g.fill(); };
        const nx = 32, ny = 39; for (let i = 0; i < nx; i++) { const x = (i + 0.5) * w / nx; dia(x, bw / 2, C[i % 6]); dia(x, h - bw / 2, C[i % 6]); } g.save(); for (let j = 1; j < ny - 1; j++) { const y = (j + 0.5) * h / ny; g.save(); g.translate(bw / 2, y); g.rotate(Math.PI / 2); dia(0, 0, C[j % 6]); g.restore(); g.save(); g.translate(w - bw / 2, y); g.rotate(Math.PI / 2); dia(0, 0, C[j % 6]); g.restore(); } g.restore();
        g.strokeStyle = '#F2C04A'; g.lineWidth = 2 * k * 0.6; g.strokeRect(bw + 3, bw + 3, w - bw * 2 - 6, h - bw * 2 - 6);
        // 줄 (밝은 줄을 살짝 비껴 그려 파인 느낌) · 궁
        const lines = (c, lw, d) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); for (let j = 0; j < 10; j++) { g.moveTo(gx(0), gy(j) + d); g.lineTo(gx(8), gy(j) + d); } for (let i = 0; i < 9; i++) { g.moveTo(gx(i) + d, gy(0)); g.lineTo(gx(i) + d, gy(9)); } [0, 7].forEach(j => { g.moveTo(gx(3) + d, gy(j) + d); g.lineTo(gx(5) + d, gy(j + 2) + d); g.moveTo(gx(5) + d, gy(j) + d); g.lineTo(gx(3) + d, gy(j + 2) + d); }); g.stroke(); };
        lines('rgba(255,238,190,.55)', 3, 3); lines('#5A2F10', 4, 0);
        g.strokeStyle = '#5A2F10'; g.lineWidth = 3.4; [[1, 2], [7, 2], [1, 7], [7, 7], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3], [0, 6], [2, 6], [4, 6], [6, 6], [8, 6]].forEach(([i, j]) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, c]) => { if ((i === 0 && a < 0) || (i === 8 && a > 0)) return; const x = gx(i) + a * 9, y = gy(j) + c * 9; g.beginPath(); g.moveTo(x + a * 13, y); g.lineTo(x, y); g.lineTo(x, y + c * 13); g.stroke(); }));
      });
      const side = canvasTex(1024, 96, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#A3322C'); q.addColorStop(1, '#641A20'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#F2C04A'; g.fillRect(0, 6, w, 5); g.fillRect(0, h - 11, w, 5); for (let i = 0; i < 16; i++) { const x = (i + 0.5) * 64; g.strokeStyle = '#F2C04A'; g.lineWidth = 4; g.beginPath(); g.arc(x, h / 2, 17, 0, TAU); g.moveTo(x - 17, h / 2); g.bezierCurveTo(x - 6, h / 2 - 18, x + 6, h / 2 + 18, x + 17, h / 2); g.stroke(); } });
      const mTop = keep(new T.MeshStandardMaterial({ map: top, roughness: 0.42, metalness: 0.02 })), mSide = keep(new T.MeshStandardMaterial({ map: side, roughness: 0.45 }));
      const slab = new T.Mesh(keep(G.box(BW, 0.62, BH)), [mSide, mSide, mTop, mSide, mSide, mSide]); slab.position.y = -0.31; slab.receiveShadow = true; slab.castShadow = true; table.add(slab);
      const gold = new Kit(), leg = new Kit();
      [-1, 1].forEach(a => [-1, 1].forEach(b => { const x = a * BW / 2, z = b * BH / 2; gold.add(G.box(0.62, 0.68, 0.05), '#FFFFFF', x - a * 0.29, -0.33, z + b * 0.012).add(G.box(0.05, 0.68, 0.62), '#FFFFFF', x + a * 0.012, -0.33, z - b * 0.29); leg.add(G.lathe([[0.2, -1.3], [0.42, -1.2], [0.3, -0.7], [0.5, -0.12], [0.5, 0]], 14), '#7E1F22', x - a * 0.75, -0.6, z - b * 0.75).add(G.tor(0.4, 0.05), '#F2C04A', x - a * 0.75, -0.95, z - b * 0.75, Math.PI / 2); }));
      const gm = new T.Mesh(gold.geo(), matGold); table.add(gm); table.add(leg.mesh(matV));
      const edge = new T.Mesh(keep(new T.RingGeometry(1, 1.02, 4, 1)), matGold); edge.visible = false; table.add(edge);
    })();

    /* ---------- 장기알 (여덟모 나무알 · 글자는 한 장의 그림에 모아 둠) ---------- */
    const CELL = 256, atlas = document.createElement('canvas'); atlas.width = atlas.height = CELL * 4;
    const oct = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; g.lineTo(x + Math.sin(a) * r, y + Math.cos(a) * r); } g.closePath(); };
    function paintAtlas() {
      const g = atlas.getContext('2d'); g.clearRect(0, 0, CELL * 4, CELL * 4);
      TYPES.forEach((t, i) => [0, 1].forEach(s => {
        const n = i * 2 + s, x = (n % 4 + 0.5) * CELL, y = ((n >> 2) + 0.5) * CELL, c = TEAM[s], r = rng(n + 3); g.save(); g.beginPath(); g.rect(x - CELL / 2, y - CELL / 2, CELL, CELL); g.clip();
        const q = g.createRadialGradient(x - 30, y - 40, 10, x, y, 150); q.addColorStop(0, '#FFF6DE'); q.addColorStop(0.7, '#F6DFB0'); q.addColorStop(1, '#E2BD80'); g.fillStyle = q; g.fillRect(x - 128, y - 128, 256, 256);
        for (let k = 0; k < 18; k++) { g.strokeStyle = `rgba(150,92,36,${0.06 + r() * 0.1})`; g.lineWidth = 1 + r() * 2.4; const x0 = x - 128 + r() * 256; g.beginPath(); g.moveTo(x0, y - 128); g.quadraticCurveTo(x0 + r() * 40 - 20, y, x0 + r() * 20 - 10, y + 128); g.stroke(); }
        g.lineJoin = 'round'; g.strokeStyle = c.ring; g.lineWidth = 11; oct(g, x, y, 106); g.stroke(); g.strokeStyle = '#E8A92C'; g.lineWidth = 4; oct(g, x, y, 93); g.stroke();
        g.font = '900 ' + (t === 'K' ? 142 : 138) + 'px "Noto Serif KR","Batang","AppleMyungjo",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const ch = HAN[t][s], m = g.measureText(ch), dy = m.actualBoundingBoxAscent ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : 6;
        g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(ch, x + 3, y + dy + 3.5); g.lineWidth = 5; g.strokeStyle = c.ink; g.strokeText(ch, x, y + dy); g.fillStyle = c.ink; g.fillText(ch, x, y + dy); g.restore();
      }));
      [0, 1].forEach(s => { const x = (2 + s) * CELL, y = 3 * CELL, c = TEAM[s], q = g.createLinearGradient(0, y, 0, y + 200); q.addColorStop(0, '#F4D9A4'); q.addColorStop(0.3, '#E4B878'); q.addColorStop(0.34, '#F2B63C'); q.addColorStop(0.42, c.lac); q.addColorStop(1, c.lacD); g.fillStyle = q; g.fillRect(x, y, CELL, 200); g.fillStyle = '#FFC648'; g.fillRect(x, y + 200, CELL, 56); });
    }
    paintAtlas(); const atlasTex = keep(new T.CanvasTexture(atlas)); atlasTex.encoding = T.sRGBEncoding; atlasTex.anisotropy = 8;
    const manMat = keep(new T.MeshStandardMaterial({ map: atlasTex, roughness: 0.38, metalness: 0.04 }));
    const manGeo = {};
    const thick = r => 0.16 + r * 0.42;   // 알 두께
    function geoOf(t, s, rr) {
      const id = t + s; if (manGeo[id]) return manGeo[id]; const r = rr / U * 1.04, h = thick(r), n = TYPES.indexOf(t) * 2 + s, u0 = n % 4, v0 = n >> 2, pos = [], uv = [], put = (g, f) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); const P = q.attributes.position.array; for (let i = 0; i < P.length; i += 9) { const fl = f(P, i); for (let k = 0; k < 9; k += 3) { pos.push(P[i + k], P[i + k + 1], P[i + k + 2]); uv.push(fl[k / 3][0], fl[k / 3][1]); } } q.dispose(); };
      const prof = [[0, 0], [r * 0.9, 0], [r * 0.985, h * 0.1], [r, h * 0.42], [r * 0.955, h * 0.76], [r * 0.87, h * 0.95], [r * 0.82, h], [0, h]], lg = new T.LatheGeometry(prof.map(p => new T.Vector2(p[0], p[1])), 8, Math.PI / 8);
      const cell = (cx, cy, x, y) => [(cx + clamp(x, 0.01, 0.99)) / 4, 1 - (cy + clamp(y, 0.01, 0.99)) / 4];
      put(lg, (P, i) => { const top = P[i + 1] > h * 0.99 && P[i + 4] > h * 0.99 && P[i + 7] > h * 0.99; return [0, 3, 6].map(k => { const x = P[i + k], y = P[i + k + 1], z = P[i + k + 2]; if (top) return cell(u0, v0, 0.5 + x / (r * 0.82) * 0.455, 0.5 + z / (r * 0.82) * 0.455); const a = Math.abs(Math.atan2(x, z)) / Math.PI; return cell(2 + s, 3, 0.1 + a * 0.8, (1 - y / h) * 0.77); }); });
      if (t === 'K') { const tg = new T.TorusGeometry(r * 0.99, 0.03, 6, 24); tg.rotateX(Math.PI / 2); tg.translate(0, h * 0.42, 0); put(tg, () => [[0, 0], [1, 0], [0, 1]].map(p => cell(2 + s, 3, 0.3 + p[0] * 0.4, 0.86 + p[1] * 0.08))); }
      const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return (manGeo[id] = g);
    }
    try { document.fonts.load('900 40px "Noto Serif KR"', '楚漢車包馬象士卒兵').then(() => { if (!dead) { paintAtlas(); atlasTex.needsUpdate = true; } }).catch(() => {}); } catch (e) { /* noop */ }

    const C = { side: 0, az: 0, el: 0.94, fit: 1, pos: new V3(), look: new V3(), fov: 36, idle: true, shake: 0, shot: null, cine: 0, hit: 0 };
    let men = [], simple = false, turnSide = -1, aimNow = null, slow = 1, slowT = 0, plan = null, fallN = [0, 0];
    const faceY = () => (C.side ? Math.PI : 0);
    function reset(ps) {
      men.forEach(m => S.remove(m.mesh)); fallN = [0, 0]; plan = null; slow = 1; C.shot = null; aimNow = null; bands.visible = arrow.visible = grip.visible = false;
      men = ps.map((p, i) => { const mesh = new T.Mesh(geoOf(p.t, p.s, p.r), manMat); mesh.castShadow = mesh.receiveShadow = true; mesh.rotation.y = faceY(); S.add(mesh); const m = { i, mesh, s: p.s, t: p.t, r: p.r / U, st: 'on', x: wx(p.x), z: wz(p.y), y: 0, vy: 0, spin: 0, tx: 0, tz: 0, wx: 0, wz: 0, v: 0, trail: null }; if (!p.alive || p.fall) floatNow(m); else mesh.position.set(m.x, 0, m.z); return m; });
      moved = 1;
    }
    // 3D 를 도중에 켰을 때 이미 떨어진 알 = 물 위에
    function floatNow(m) { const a = Math.atan2(m.x || rnd(-1, 1), m.z || rnd(-1, 1)), e = edgeOut(Math.sin(a), Math.cos(a)); m.st = 'swim'; m.bx = e.x + Math.sin(a) * rnd(0.8, 1.6); m.bz = e.z + Math.cos(a) * rnd(0.8, 1.6); m.ph = rnd(0, 9); m.up = 1; m.ry = rnd(0, TAU); m.tilt = rnd(-0.25, 0.25); }
    const edgeOut = (dx, dz) => { const k = Math.min(BW / 2 / Math.max(1e-6, Math.abs(dx)), BH / 2 / Math.max(1e-6, Math.abs(dz))); return { x: dx * k, z: dz * k }; };

    // 판 좌표를 알에 옮김. 판을 벗어난 알은 여기서부터 물에 빠지는 장면으로
    function pose(ps) {
      ps.forEach((p, i) => {
        const m = men[i]; if (!m) return; const on = p.alive && !p.fall;
        if (on) { const x = wx(p.x), z = wz(p.y); if (m.st !== 'on') { m.st = 'on'; m.y = m.vy = 0; m.tx = m.tz = 0; } if (Math.abs(x - m.x) + Math.abs(z - m.z) > 1e-4) moved = 1; m.x = x; m.z = z; m.v = Math.hypot(p.vx, p.vy); trailOf(m); } else if (m.st === 'on') tumble(m, p);
      });
    }
    function tumble(m, p) {
      let vx = p.vx, vz = p.vy; const x = wx(p.x), z = wz(p.y), ox = Math.abs(x) - BW / 2, oz = Math.abs(z) - BH / 2, n = ox > oz ? [Math.sign(x), 0] : [0, Math.sign(z)], sp = Math.hypot(vx, vz) || 1, k = clamp(sp * 0.62, 1.5, 5.2) / sp; vx *= k; vz *= k;
      const out = vx * n[0] + vz * n[1]; if (out < 1.7) { vx += n[0] * (1.7 - out); vz += n[1] * (1.7 - out); }
      m.st = 'air'; m.x = x; m.z = z; m.vx = vx; m.vz = vz; m.vy = 1.6 + sp * 0.16; m.wx = vz * rnd(1.6, 2.4); m.wz = -vx * rnd(1.6, 2.4); m.spin = rnd(-4, 4); fallN[m.s]++; if (m.trail) { m.trail.live = false; m.trail = null; }
      SFX.play('fall'); sparks(x, 0.1, z, 10, TEAM[m.s].glow, 2.4, 0.09); ring(x, 0.03, z, TEAM[m.s].glow, 1.5, 0.4);
      if (!simple) { const by = plan && m.s !== plan.s; if (by && (plan.big || m.t === 'K')) { slowFor(0.2, plan.shot ? 0.25 : 0.75); if (!plan.shot) { plan.shot = true; shotAt(x, z, n); } } else if (by) slowFor(0.5, 0.3); }
    }
    function dunk(m) {   // 풍덩
      const big = m.r > 0.33 ? 1.5 : 1; m.st = 'sink'; m.t0 = 0; SFX.play('splash', big > 1 ? 1 : 0.6); ripple(m.x, m.z, 1.2 * big); later(0.22, () => ripple(m.x, m.z, 0.8 * big)); later(0.5, () => ripple(m.x, m.z, 0.5));
      column(m.x, m.z, big); const n = simple ? 16 : 46 * big; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(0.6, 2.6) * big, u = rnd(3.2, 7.2) * Math.sqrt(big); drops.add(m.x, WATER + 0.05, m.z, Math.sin(a) * v, u, Math.cos(a) * v, rnd(0.5, 1.05), rnd(0.08, 0.2), WHITE[i % 3], 12); }
      const c = TEAM[m.s].glow; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; glow.add(m.x, WATER + 0.1, m.z, Math.sin(a) * 2.2, rnd(2, 4), Math.cos(a) * 2.2, rnd(0.4, 0.8), 0.16, lin(c), 8); }
      C.shake = Math.max(C.shake, 0.05 * big);
    }
    const WHITE = [lin('#FFFFFF'), lin('#BFE9FF'), lin('#8FD4F5')];

    /* ---------- 알갱이·고리·물기둥·꼬리 ---------- */
    class Pool {
      constructor(n, add) {
        this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.a = new Float32Array(n * 2); this.v = new Float32Array(n * 3); this.l = new Float32Array(n * 2); this.g = new Float32Array(n); this.live = 0;
        const g = this.geo = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('col', new T.BufferAttribute(this.c, 3)); g.setAttribute('sa', new T.BufferAttribute(this.a, 2));
        this.mat = keep(new T.ShaderMaterial({ uniforms: { k: { value: 500 }, map: { value: softTex } }, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, vertexShader: 'attribute vec3 col;attribute vec2 sa;varying vec4 c;uniform float k;void main(){vec4 m=modelViewMatrix*vec4(position,1.);c=vec4(col,sa.y);gl_PointSize=sa.x*k/-m.z;gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec4 c;uniform sampler2D map;void main(){float a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(c.rgb,${add ? 'a*c.a' : 'smoothstep(.2,.5,a)*c.a'});
          #include <encodings_fragment>
          }` }));
        this.mesh = new T.Points(g, this.mat); this.mesh.frustumCulled = false; S.add(this.mesh);
      }
      add(x, y, z, vx, vy, vz, life, size, col, grav) { const i = this.i++ % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([col.r, col.g, col.b], i * 3); this.l[i * 2] = this.l[i * 2 + 1] = life; this.a[i * 2] = size; this.a[i * 2 + 1] = 1; this.g[i] = grav || 0; this.live = 1; }
      step(dt) {
        if (!this.live) { this.mesh.visible = false; return; } this.mesh.visible = true; let any = 0;
        for (let i = 0; i < this.n; i++) { const t = this.l[i * 2]; if (t <= 0) { this.a[i * 2 + 1] = 0; continue; } any = 1; const j = i * 3; this.l[i * 2] = t - dt; this.v[j + 1] -= this.g[i] * dt; const d = Math.exp(-dt * 0.8); this.v[j] *= d; this.v[j + 2] *= d; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; if (this.p[j + 1] < WATER && this.v[j + 1] < 0) this.l[i * 2] = 0; this.a[i * 2 + 1] = clamp(t / this.l[i * 2 + 1] * 1.6, 0, 1); }
        this.live = any; const A = this.geo.attributes; A.position.needsUpdate = A.col.needsUpdate = A.sa.needsUpdate = true;
      }
    }
    const glow = new Pool(700, true), drops = new Pool(420, false);
    const few = () => (simple || Qv.lv > 1 ? 0.45 : 1);
    function sparks(x, y, z, n, col, v, s) { const c = lin(col), w = lin('#FFF3C4'); for (let i = 0; i < n * few(); i++) { const a = rnd(0, TAU), u = rnd(0.3, 1) * v; glow.add(x, y, z, Math.sin(a) * u, rnd(0.4, 1) * v * 0.75, Math.cos(a) * u, rnd(0.25, 0.6), rnd(0.6, 1.3) * s, i % 3 ? c : w, 9); } }
    const ringTex = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 30, 64, 64, 63); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.62, 'rgba(255,255,255,.18)'); q.addColorStop(0.86, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
    const flat = keep(new T.PlaneGeometry(2, 2)); flat.rotateX(-Math.PI / 2);
    const rings = Array.from({ length: 14 }, () => { const m = new T.Mesh(flat, keep(new T.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }))); m.visible = false; m.userData = { t: 9, d: 1, s: 1 }; S.add(m); return m; }); let ringN = 0;
    function ring(x, y, z, col, s, d) { const m = rings[ringN++ % rings.length]; m.position.set(x, y + (ringN % 7) * 0.002, z); m.material.color.copy(lin(col)); m.userData = { t: 0, d, s }; m.visible = true; }
    // 물기둥 (왕관 모양)
    const colGeo = keep(new T.CylinderGeometry(1, 0.55, 1, 20, 4, true)); { const P = colGeo.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0.4) P.setY(i, P.getY(i) + Math.sin(Math.atan2(P.getX(i), P.getZ(i)) * 7) * 0.14); colGeo.translate(0, 0.5, 0); }
    const cols = Array.from({ length: 6 }, () => { const m = new T.Mesh(colGeo, keep(new T.ShaderMaterial({ uniforms: { a: { value: 1 } }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying float h;varying float q;void main(){h=position.y;q=atan(position.x,position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;varying float q;uniform float a;void main(){float s=.55+.45*sin(q*13.+h*5.);gl_FragColor=vec4(mix(vec3(.35,.72,.95),vec3(1.),s*h),a*(.35+.5*s)*smoothstep(1.2,.35,h));}' }))); m.visible = false; m.userData = { t: 9, b: 1 }; S.add(m); return m; }); let colN = 0;
    function column(x, z, b) { const m = cols[colN++ % cols.length]; m.position.set(x, WATER, z); m.rotation.y = rnd(0, TAU); m.userData = { t: 0, b }; m.visible = true; }
    // 꼬리: 빠르게 구르는 알 뒤의 빛줄기
    const TN = 26, trails = Array.from({ length: 8 }, () => { const g = keep(new T.BufferGeometry()), p = new Float32Array(TN * 6), c = new Float32Array(TN * 6), idx = []; for (let i = 0; i < TN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.Mesh(g, keep(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }))); m.frustumCulled = false; m.visible = false; S.add(m); return { m, p, c, h: [], live: false, col: lin('#FFFFFF'), w: 0.2 }; });
    function trailOf(m) {
      if (m.v < 2.2 && !m.trail) return; if (!m.trail) { const t = trails.find(q => !q.live && !q.h.length); if (!t) return; t.live = true; t.w = m.r * 0.8; t.col.copy(lin(plan && plan.pow > 0.88 && plan.i === m.i ? '#FFB02E' : TEAM[m.s].glow)); t.fire = plan && plan.pow > 0.88 && plan.i === m.i; m.trail = t; }
      const t = m.trail; if (m.v < 1) { t.live = false; m.trail = null; return; } const L = t.h[0]; if (!L || Math.hypot(L[0] - m.x, L[1] - m.z) > 0.09) { t.h.unshift([m.x, m.z, m.v]); if (t.h.length > TN) t.h.pop(); if (t.fire && m.v > 3) glow.add(m.x + rnd(-0.12, 0.12), 0.12, m.z + rnd(-0.12, 0.12), rnd(-0.4, 0.4), rnd(0.5, 1.6), rnd(-0.4, 0.4), rnd(0.25, 0.5), rnd(0.14, 0.3), lin(Math.random() < 0.5 ? '#FF7A1E' : '#FFD23F'), -1); }
    }
    function stepTrails(dt) {
      trails.forEach(t => {
        if (!t.h.length) { t.m.visible = false; return; } t.age = (t.age || 0) + dt; if (t.age > 0.014) { t.age = 0; if (!t.live || t.h.length > 6) t.h.pop(); } const H = t.h, n = H.length; if (n < 2) { t.m.visible = false; return; } t.m.visible = true;
        for (let i = 0; i < TN; i++) { const a = H[Math.min(i, n - 1)], b = H[Math.min(i + 1, n - 1)], e = H[Math.max(0, Math.min(i, n - 1) - 1)], dx = e[0] - b[0], dz = e[1] - b[1], l = Math.hypot(dx, dz) || 1, k = 1 - Math.min(i, n - 1) / (n - 1), w = t.w * (0.25 + 0.75 * k), j = i * 6, s = k * k * 0.75; t.p.set([a[0] - dz / l * w, 0.045, a[1] + dx / l * w, a[0] + dz / l * w, 0.045, a[1] - dx / l * w], j); t.c.set([t.col.r * s, t.col.g * s, t.col.b * s, t.col.r * s, t.col.g * s, t.col.b * s], j); }
        t.m.geometry.attributes.position.needsUpdate = t.m.geometry.attributes.color.needsUpdate = true;
      });
    }
    // 벚꽃잎 (셰이더가 혼자 움직임)
    const petals = (() => {
      const n = 150, g = keep(new T.BufferGeometry()), p = new Float32Array(n * 3), s = new Float32Array(n), r = rng(9); for (let i = 0; i < n; i++) { p.set([(r() - 0.5) * 26, r() * 9, (r() - 0.5) * 26], i * 3); s[i] = r(); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1));
      const m = new T.Points(g, keep(new T.ShaderMaterial({ uniforms: { t: uT, k: { value: 500 } }, transparent: true, depthWrite: false, vertexShader: `attribute float s;uniform float t,k;varying float r;varying float q;void main(){vec3 p=position;p.y=mod(p.y-t*(.35+s*.4),9.)+${WATER.toFixed(2)};p.x+=sin(t*.7+s*30.)*.9+t*.25;p.x=mod(p.x+13.,26.)-13.;p.z+=cos(t*.5+s*17.)*.7;r=t*(1.+s*2.)+s*9.;q=s;vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=min((.09+s*.07)*k/-m.z,k*.022);gl_Position=projectionMatrix*m;}`, fragmentShader: 'varying float r;varying float q;void main(){vec2 p=gl_PointCoord*2.-1.;float c=cos(r),s=sin(r);p=mat2(c,-s,s,c)*p;p.y*=1.5+.9*sin(r*1.7);float d=length(p*vec2(1.+p.x*.35,1.));if(d>.9)discard;gl_FragColor=vec4(mix(vec3(1.,.62,.80),vec3(1.,.87,.94),q),.88);}' }))); m.frustumCulled = false; S.add(m); return m;
    })();

    /* ---------- 고를 수 있는 알 표시 · 당기기(고무줄·화살표) ---------- */
    const marks = new T.InstancedMesh(flat, keep(new T.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })), 16); marks.frustumCulled = false; marks.count = 0; S.add(marks);
    const arrowGeo = keep(new T.PlaneGeometry(1, 1, 1, 1)); arrowGeo.rotateX(-Math.PI / 2); arrowGeo.translate(0.5, 0, 0);
    const arrow = new T.Mesh(arrowGeo, keep(new T.ShaderMaterial({ uniforms: { t: uT, pow: { value: 0 }, len: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float t,pow,len;void main(){float x=u.x*len,y=abs(u.y-.5)*2.,hd=.55;float body=step(x,len-hd)*step(y,.42);float k=(len-x)/hd;float head=step(len-hd,x)*step(y,k);float a=max(body,head);if(a<.5)discard;
        float ch=fract(x*2.2-t*(1.5+pow*4.)-y*.35);vec3 c=mix(vec3(1.,.86,.22),vec3(1.,.22,.12),smoothstep(.45,1.,pow));c=mix(c,vec3(1.,.97,.8),step(.62,ch)*.7);float e=max(step(.33,y)*body,head*step(k-.22,y));c=mix(c,vec3(.12,.07,.22),e*.85);gl_FragColor=vec4(c,.93*smoothstep(0.,.25,x));}` }))); arrow.visible = false; arrow.renderOrder = 5; S.add(arrow);
    const bandGeo = keep(new T.CylinderGeometry(1, 1, 1, 8)); bandGeo.rotateZ(Math.PI / 2); const bandMat = keep(new T.MeshBasicMaterial({ color: 0xffffff, fog: false })), bands = new T.Group(); [0, 1].forEach(() => bands.add(new T.Mesh(bandGeo, bandMat))); bands.visible = false; S.add(bands);
    const grip = new T.Group(); { const b = new T.Mesh(keep(G.sph(0.13)), bandMat); grip.add(b, glowSprite('#FFFFFF', 1, 0.8)); } grip.visible = false; S.add(grip);
    let pullT = 0;
    function aim(a) {
      if (!a) { if (aimNow && men[aimNow.i]) { const m = men[aimNow.i]; m.ax = m.az = 0; } aimNow = null; arrow.visible = bands.visible = grip.visible = false; moved = 1; return; }
      if (!aimNow || aimNow.i !== a.i) { SFX.play('pick'); pullT = 0; } if (a.pow - pullT > 0.09 || pullT - a.pow > 0.09) { pullT = a.pow; SFX.play('pull', a.pow); } aimNow = a; moved = 1;
    }
    function stepAim() {
      if (!aimNow) return; const m = men[aimNow.i], pw = aimNow.pow, ang = aimNow.ang, dx = Math.cos(ang), dz = Math.sin(ang), c = lin('#FFD23F').lerp(lin('#FF3B22'), smooth(clamp((pw - 0.35) / 0.6, 0, 1))); if (!m) return;
      const jt = pw > 0.85 ? Math.sin(uT.value * 70) * 0.012 : 0; m.ax = -dx * pw * 0.16 - dz * jt; m.az = -dz * pw * 0.16 + dx * jt;
      const on = pw > 0.05; arrow.visible = bands.visible = grip.visible = on; if (!on) return; const L = (30 + pw * 110) / U, h = thick(m.r) + 0.04, x = m.x, z = m.z;
      arrow.position.set(x + dx * m.r * 0.6, h, z + dz * m.r * 0.6); arrow.rotation.y = -ang; arrow.scale.set(L, 1, 0.5 + pw * 0.24); arrow.material.uniforms.pow.value = pw; arrow.material.uniforms.len.value = L;
      const gx = x - dx * (m.r + pw * 2.4), gz = z - dz * (m.r + pw * 2.4); grip.position.set(gx, h, gz); grip.children[1].material.color.copy(c); grip.children[1].scale.setScalar(0.7 + pw * 0.9 + Math.sin(uT.value * 14) * 0.08); bandMat.color.copy(c);
      bands.children.forEach((b, k) => { const s = k ? 1 : -1, ex = x - dz * m.r * 0.95 * s, ez = z + dx * m.r * 0.95 * s, l = Math.hypot(ex - gx, ez - gz); b.position.set((ex + gx) / 2, h, (ez + gz) / 2); b.rotation.y = -Math.atan2(ez - gz, ex - gx); b.scale.set(l, 0.05 - pw * 0.022, 0.05 - pw * 0.022); });
      if (pw > 0.85 && Math.random() < 0.6) glow.add(x + rnd(-0.3, 0.3), 0.1, z + rnd(-0.3, 0.3), 0, rnd(0.8, 2), 0, 0.35, 0.16, lin('#FF8A2A'), 0);
    }

    /* ---------- 쏘기·부딪힘 (game.js 가 알려 줌) ---------- */
    // next = 미리 굴려 본 결과 { falls: [{ i, step, x, y }], over } → 큰 장면이면 카메라가 그 자리로 감
    function launch(i, pow, next) {
      const m = men[i]; if (!m) return; aim(null); slow = 1; slowT = 0; const foe = (next && next.falls || []).filter(f => men[f.i] && men[f.i].s !== m.s); plan = { i, pow, s: m.s, foe, big: !!(next && next.over) || foe.length >= 3, first: true, step: 0 };
      SFX.play('shoot', pow); ring(m.x, 0.04, m.z, pow > 0.85 ? '#FFB02E' : TEAM[m.s].glow, 0.6 + pow * 0.8, 0.4); sparks(m.x, 0.1, m.z, 8 + pow * 18, pow > 0.85 ? '#FF8A2A' : TEAM[m.s].glow, 2 + pow * 2.4, 0.12); if (pow > 0.85) C.shake = Math.max(C.shake, 0.06);
      turnSide = -1; moved = 1;
    }
    function shotAt(x, z, n) {   // 판 바깥 낮은 곳에서 떨어지는 알을 바라봄
      const tx = -n[1], tz = n[0]; C.shot = { pos: new V3(x + n[0] * 5.4 + tx * 2.6, 2.3, z + n[1] * 5.4 + tz * 2.6), look: new V3(x + n[0] * 0.7, -0.6, z + n[1] * 0.7), fov: 40, k: 5, t: 1.5 };
    }
    let hitT = 0, hitN = 0; const pops = [];
    function hit(a, b, x, y, pw) {   // pw 0~1
      const A = men[a], B = men[b]; if (!A || !B) return; const X = wx(x), Z = wz(y), now = uT.value; if (now - hitT > 0.1) { hitT = now; hitN = 0; } if (++hitN < 7) SFX.play('knock', pw);
      [A, B].forEach((m, k) => { m.vy = Math.max(m.vy, pw * 2.1); m.spin += rnd(-1, 1) * pw * 9; const d = k ? 1 : -1, l = Math.hypot(B.x - A.x, B.z - A.z) || 1; m.wx += (B.z - A.z) / l * d * pw * 5; m.wz -= (B.x - A.x) / l * d * pw * 5; });
      if (pw > 0.07) { sparks(X, 0.16, Z, 5 + pw * 34, pw > 0.5 ? '#FFB02E' : '#FFE27A', 1.6 + pw * 4, 0.07 + pw * 0.09); ring(X, 0.05, Z, pw > 0.5 ? '#FFC04A' : '#FFF0B0', 0.45 + pw * 1.25, 0.32); }
      if (pw > 0.22) { boom.position.set(X, 0.9, Z); boom.intensity = 1.5 + pw * 7; C.shake = Math.max(C.shake, pw * 0.15); pops.push({ x: X, z: Z, t: 0, pw, text: pw > 0.6 ? '쾅!' : pw > 0.38 ? '딱!' : '톡!', r: rnd(-0.22, 0.22) }); if (pops.length > 6) pops.shift(); }
      if (plan && plan.first) { plan.first = false; if (!simple && pw > 0.45) { C.hit = pw; slowFor(0.06, 0.07); later(0.07, () => slowFor(0.4, 0.14)); } }
    }
    const slowFor = (v, t) => { if (simple) return; slow = Math.min(slow, v); slowT = Math.max(slowT, t); };
    const todo = []; const later = (t, f) => todo.push([t, f]);

    /* ---------- 카메라 ---------- */
    const tmp = new V3(), tl = new V3(), homeP = new V3(), homeL = new V3(); let homeD = 14;
    const dirOf = (az, el, out) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    function refit() {   // 판의 네 모서리(+여백)가 화면에 꼭 차는 거리 찾기
      const az = C.az + faceY(), pr = new T.PerspectiveCamera(36, o.w / o.h, 0.1, 100), v = new V3(), d = dirOf(az, C.el, new V3()); let lo = 6, hi = 60, off = 0; const back = new V3(Math.sin(az), 0, Math.cos(az));
      const test = D => { for (let k = 0; k < 6; k++) { homeL.copy(back).multiplyScalar(off); pr.position.copy(d).multiplyScalar(D).add(homeL); pr.lookAt(homeL); pr.updateMatrixWorld(); let x = 0, y0 = 9, y1 = -9; [-1, 1].forEach(a => [-1, 1].forEach(b => { v.set(a * (BW / 2 + 0.1), 0.1, b * (BH / 2 + 0.1)).project(pr); x = Math.max(x, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); })); test.r = [x, y0, y1]; const mid = (y0 + y1) / 2 + 0.055; if (Math.abs(mid) < 0.004) break; off -= mid * D * 0.3 / Math.max(0.35, Math.sin(C.el)); } return test.r[0] < 0.95 * C.fit && test.r[2] - test.r[1] < 1.68; };
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (test(m)) hi = m; else lo = m; } test(hi); homeD = hi; homeP.copy(d).multiplyScalar(hi).add(homeL); moved = 1;
    }
    const snapCam = () => { C.pos.copy(homeP); C.look.copy(homeL); };
    function stepCam(dt) {
      let k = 5, fov = 36; const t = uT.value;
      if (C.shot) { C.shot.t -= dt; if (C.shot.t <= 0) C.shot = null; }
      if (C.shot) { tmp.copy(C.shot.pos); tl.copy(C.shot.look); k = C.shot.k; fov = C.shot.fov; if (C.shot.spin) { const a = C.shot.a = (C.shot.a || 0) + dt * C.shot.spin; dirOf(faceY() + a, C.shot.el, tmp).multiplyScalar(C.shot.d); tl.set(0, C.shot.up, 0); } }
      else if (C.idle) { const a = faceY() + Math.sin(t * 0.16) * 0.55; dirOf(a, 0.5 + Math.sin(t * 0.11) * 0.08, tmp).multiplyScalar(homeD * 0.98); tl.set(0, -0.3, 0).addScaledVector(homeL, 0.4); k = 2; }
      else {
        tmp.copy(homeP); tl.copy(homeL); let f = null; if (plan && !simple) { let v = 1.6; men.forEach(m => { if (m.st === 'on' && m.v > v) { v = m.v; f = m; } }); }
        if (f) { tl.x += (f.x - tl.x) * 0.3; tl.z += (f.z - tl.z) * 0.3; tmp.x += f.x * 0.22; tmp.z += f.z * 0.22; tmp.y *= 0.94; k = 3; } else if (aimNow && aimNow.pow > 0.1) { const q = aimNow.pow; tl.x += Math.cos(aimNow.ang) * q * 0.0; k = 4; }
      }
      const e = 1 - Math.exp(-k * dt); C.pos.lerp(tmp, e); C.look.lerp(tl, e); C.fov += (fov - C.fov) * e; C.cine += ((C.shot && !C.shot.spin ? 1 : 0) - C.cine) * (1 - Math.exp(-7 * dt)); C.hit *= Math.exp(-9 * dt); C.shake *= Math.exp(-6 * dt); if (C.shake < 0.002) C.shake = 0;
      camera.position.copy(C.pos); if (C.shake) camera.position.add(tmp.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(C.shake)); if (Math.abs(camera.fov - C.fov) > 0.01) { camera.fov = C.fov; camera.updateProjectionMatrix(); } camera.lookAt(C.look);
    }

    /* ---------- 알 하나하나의 움직임 (튀어 오름·돌기·기우뚱·물에 뜨기) ---------- */
    function stepMen(dt) {
      const f0 = faceY(), t = uT.value;
      men.forEach(m => {
        const M = m.mesh, p = M.position, h = thick(m.r);
        if (m.st === 'on') {
          if (m.y > 0 || m.vy > 0) { m.y += m.vy * dt; m.vy -= 16 * dt; if (m.y <= 0) { m.y = 0; m.vy = m.vy < -1 ? -m.vy * 0.3 : 0; } moved = 1; }
          m.ry = (m.ry || 0) + m.spin * dt; m.spin *= Math.exp(-3 * dt); if (m.v < 0.6 && Math.abs(m.spin) < 0.6) { m.ry = Math.atan2(Math.sin(m.ry), Math.cos(m.ry)); m.ry *= Math.exp(-5 * dt); m.spin = 0; }
          m.wx += (-m.tx * 160 - m.wx * 14) * dt; m.wz += (-m.tz * 160 - m.wz * 14) * dt; m.tx = clamp(m.tx + m.wx * dt, -0.35, 0.35); m.tz = clamp(m.tz + m.wz * dt, -0.35, 0.35); if (Math.abs(m.tx) + Math.abs(m.tz) + Math.abs(m.ry) > 0.003) moved = 1;
          p.set(m.x + (m.ax || 0), m.y + (Math.abs(m.tx) + Math.abs(m.tz)) * m.r * 0.6, m.z + (m.az || 0)); M.rotation.set(m.tx, f0 + m.ry, m.tz);
        } else if (m.st === 'air') {
          moved = 1; m.vy -= 13 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; M.position.set(m.x, m.y + h / 2, m.z); M.rotation.x += m.wx * dt * 0.8; M.rotation.z += m.wz * dt * 0.8; M.rotation.y += m.spin * dt; if (Math.random() < 0.5) glow.add(m.x, m.y, m.z, 0, 0, 0, 0.35, 0.2, lin(TEAM[m.s].glow), 0); if (m.y < WATER) dunk(m);
        } else if (m.st === 'sink') {
          m.t0 += dt; p.y = WATER - 0.2 - Math.sin(Math.min(1, m.t0 / 0.8) * Math.PI) * 0.8; if (m.t0 > 0.8) { m.st = 'swim'; m.bx = m.x; m.bz = m.z; const c = edgeOut(m.x, m.z), l = Math.hypot(m.x, m.z) || 1, need = Math.hypot(c.x, c.z) + 0.75 + m.r; if (l < need) { m.bx = m.x / l * need; m.bz = m.z / l * need; } m.up = 0; m.ph = rnd(0, 9); m.ry = f0 + rnd(-0.5, 0.5); m.tilt = rnd(-0.22, 0.22); M.rotation.set(0, m.ry, 0); ripple(m.x, m.z, 0.5); }
        } else {   // 물 위에 둥실
          m.up = Math.min(1, m.up + dt * 1.6); const e = smooth(m.up), a = t * 0.05 * (m.i % 2 ? 1 : -1); m.x += (m.bx + Math.sin(t * 0.4 + m.ph) * 0.14 - m.x) * Math.min(1, dt * 1.5); m.z += (m.bz + Math.cos(t * 0.33 + m.ph) * 0.14 - m.z) * Math.min(1, dt * 1.5);
          p.set(m.x, WATER - h * 0.42 - (1 - e) * 0.5 + Math.sin(t * 1.5 + m.ph) * 0.035, m.z); M.rotation.set(m.tilt + Math.sin(t * 1.1 + m.ph) * 0.09, m.ry + a, Math.cos(t * 0.9 + m.ph) * 0.09);
        }
      });
      let n = 0; const s0 = 1.36 + Math.sin(t * 3.4) * 0.09; if (turnSide >= 0) men.forEach(m => { if (m.st !== 'on' || m.s !== turnSide || n > 15) return; const s = m.r * s0 * (aimNow && aimNow.i === m.i ? 1.35 : 1); M4.makeScale(s, 1, s).setPosition(m.x, 0.02, m.z); marks.setMatrixAt(n++, M4); }); marks.count = n; if (n) { marks.instanceMatrix.needsUpdate = true; marks.material.color.copy(lin(TEAM[turnSide].glow)); marks.material.opacity = 0.7 + Math.sin(t * 3.4) * 0.25; }
    }

    /* ---------- 끝나는 장면: 이긴 알들이 춤추고 연못 위로 불꽃 ---------- */
    let endT = 0, fin = null;
    function finale(w) {
      return new Promise(res => {
        turnSide = -1; const col = w < 0 ? ['#FFD23F', '#7DFFC4', '#FF9CC8'] : w === 0 ? ['#1EF08A', '#FFB81E', '#3AC8FF'] : ['#FF3A3A', '#FFB81E', '#FF6AC0']; let wait = 0; men.forEach(m => { if (m.st === 'air') wait = 0.6; });
        later(wait, () => { SFX.play(w < 0 ? 'gong' : 'win'); C.shot = { spin: 0.13, el: 0.27, d: Math.max(13, homeD * 0.8), up: 2.3, a: C.az * 0.5 - 0.15, k: 2.6, fov: 46, t: 1e6, pos: new V3(), look: new V3() }; fin = { t: 0, w }; });
        for (let i = 0; i < (simple ? 4 : 9); i++) later(wait + 0.25 + i * 0.24, () => { const a = faceY() + Math.PI + (C.shot && C.shot.a || 0) + (i % 3 - 1) * 0.5 + rnd(-0.15, 0.15), d = rnd(7, 11), x = Math.sin(a) * d, z = Math.cos(a) * d, y = rnd(4.2, 7.2); SFX.play('boom'); const c = lin(col[i % 3]).multiplyScalar(0.62), n = Math.round(64 * few()); for (let k = 0; k < n; k++) { const u = rnd(-1, 1), q = rnd(0, TAU), r = Math.sqrt(1 - u * u), v = rnd(3.4, 4.2); glow.add(x, y, z, Math.sin(q) * r * v, u * v + 0.8, Math.cos(q) * r * v, rnd(0.8, 1.4), rnd(0.28, 0.5), k % 9 ? c : WHITE[0], 2.4); } });
        endT = wait + (simple ? 1.7 : 3); fin0 = res;
      });
    }
    let fin0 = null;
    function stepFin(dt) {
      if (fin) { fin.t += dt; men.forEach(m => { if (m.st === 'on' && (m.s === fin.w || fin.w < 0) && m.y <= 0) { const ph = (fin.t * 1.25 + (m.x + m.z) * 0.09) % 1; if (ph < dt * 1.5) { m.vy = 2.9; m.spin = 0; if (Math.random() < 0.4) sparks(m.x, 0.1, m.z, 6, TEAM[m.s].glow, 1.6, 0.08); } } }); }
      if (fin0) { endT -= dt; if (endT <= 0) { const f = fin0; fin0 = null; f(); } }
    }

    /* ---------- 화면 자리 ↔ 판 좌표 ---------- */
    const ray = new T.Raycaster(), v2 = new T.Vector2();
    function ground(x, y, h) { v2.set(x / o.w * 2 - 1, 1 - y / o.h * 2); camera.updateMatrixWorld(); ray.setFromCamera(v2, camera); const O = ray.ray.origin, D = ray.ray.direction, k = ((h == null ? 0.2 : h) - O.y) / Math.min(D.y, -0.06); return { x: (O.x + D.x * k) * U + CX, y: (O.z + D.z * k) * U + CY }; }
    const pv = new V3(); function toScreen(X, Y, Z) { pv.set(X, Y, Z).project(camera); return { x: (pv.x + 1) / 2 * o.w, y: (1 - pv.y) / 2 * o.h, ok: pv.z < 1 }; }

    /* ---------- 화면 크기·빠르기 ---------- */
    const Qv = { lv: 0, n: 0, acc: 0, warm: 0, bad: 0 };
    function size() { const w = Math.min(1400, Math.round((o.px || o.w) * [1, 0.8, 0.62, 0.48][Qv.lv])), h = Math.round(w * o.h / o.w); R.setSize(w, h, false); const k = h / 2 / Math.tan(18 * Math.PI / 180); glow.mat.uniforms.k.value = drops.mat.uniforms.k.value = petals.material.uniforms.k.value = k; moved = 1; }
    function quality(ms) {   // 2초마다 재서 느리면 한 단계씩 가볍게 (그래도 느리면 onSlow → 2D 로)
      if (window.__GOGO_QA && window.__GOGO_QA.wizFix) return; Qv.n++; Qv.acc += ms; if (Qv.acc < 2000) return; const fps = Qv.n * 1000 / Qv.acc; Qv.n = Qv.acc = 0; if (Qv.warm < 1) { Qv.warm++; return; }
      if (fps < 24 && Qv.lv < 3) { Qv.lv++; if (Qv.lv === 2) { key.shadow.mapSize.set(1024, 1024); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } } if (Qv.lv === 3) { key.castShadow = false; petals.visible = false; } size(); } else if (fps < 11 && Qv.lv === 3) { if (++Qv.bad === 3 && o.onSlow) o.onSlow(); } else Qv.bad = 0;
    }

    /* ---------- 그리기 ---------- */
    let moved = 1, raf = 0, last = 0, dead = false; R.shadowMap.autoUpdate = false;
    function frame(now) {
      const real = clamp((now - last) / 1000, 0, 0.1); if (last && real < 0.0155) return; if (last && now - last < 400) quality(now - last); if (dead) return; last = now;
      if (slowT > 0) { slowT -= real; if (slowT <= 0) slow = 1; } const dt = real * (slow < 1 ? Math.max(slow, 0.05) : 1); uT.value += real;
      if (o.onStep) o.onStep(dt);   // 규칙 쪽 물리 (느린 장면도 여기서 함께 느려짐)
      if (dead) return;
      for (let i = todo.length - 1; i >= 0; i--) if ((todo[i][0] -= real) <= 0) { const f = todo.splice(i, 1)[0][1]; f(); }
      stepFin(real); stepAim(); stepMen(dt); glow.step(dt); drops.step(dt); stepTrails(dt); stepCam(real); boom.intensity *= Math.exp(-11 * dt);
      rings.forEach(m => { if (!m.visible) return; const u = m.userData; u.t += dt; const k = u.t / u.d; if (k >= 1) { m.visible = false; return; } const s = u.s * (0.25 + 0.75 * (1 - Math.pow(1 - k, 3))); m.scale.set(s, 1, s); m.material.opacity = (1 - k) * 0.95; });
      cols.forEach(m => { if (!m.visible) return; const u = m.userData; u.t += dt; const k = u.t / 0.75; if (k >= 1) { m.visible = false; return; } const h = Math.sin(Math.min(1, k * 1.15) * Math.PI) * 1.75 * u.b, w = (0.28 + k * 0.62) * u.b; m.scale.set(w, Math.max(0.01, h), w); m.material.uniforms.a.value = 1 - k * k; });
      for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += real) > 0.7) pops.splice(i, 1);
      const t = uT.value; lamps.forEach((m, i) => { const u = m.userData, x = u.x + Math.sin(t * 0.13 + u.p) * 0.35, z = u.z + Math.cos(t * 0.11 + u.p) * 0.35; m.position.set(x, WATER + Math.sin(t * 1.2 + u.p) * 0.03, z); m.rotation.y = t * 0.08 + u.p; const f = 0.85 + Math.sin(t * 7 + u.p * 3) * 0.08 + Math.sin(t * 13 + u.p) * 0.05; u.s.material.opacity = f * 0.65; const s = C.side ? -1 : 1; lampPos[i].set(x * s, z * s, f); });
      koi.forEach(m => { const u = m.userData, a = t * u.w; m.position.x = u.x + Math.sin(a) * u.a; m.position.z = u.z + Math.cos(a) * u.b; const vx = Math.cos(a) * u.a * u.w, vz = -Math.sin(a) * u.b * u.w; m.rotation.y = -Math.atan2(vz, vx) + Math.sin(t * 5 + u.a) * 0.12; });
      if (moved) { R.shadowMap.needsUpdate = true; moved = 0; } R.render(S, camera); if (o.onFrame) o.onFrame();
    }
    const loop = now => { if (dead) return; raf = requestAnimationFrame(loop); frame(now); };
    const lost = e => { e.preventDefault(); if (!dead && o.onLost) o.onLost(); }; cv.addEventListener('webglcontextlost', lost);

    const API = {
      canvas: cv, sfx: SFX, reset, pose, aim, launch, hit, finale, ground, stepSec: STEP_SEC,
      settle() { plan = null; }, turn(s) { turnSide = s; },
      project: (x, y, h) => toScreen(wx(x), h || 0, wz(y)), pops: () => pops.map(p => Object.assign({ at: toScreen(p.x, 0.7 + p.t * 0.9, p.z) }, p)),
      cine: () => C.cine, flash: () => C.hit, busy: () => men.some(m => m.st === 'air'),
      side(s) { C.side = s; land.rotation.y = faceY(); men.forEach(m => { if (m.st === 'swim') m.ry += Math.PI; }); refit(); snapCam(); }, fit(k) { if (Math.abs(k - C.fit) > 0.001) { C.fit = k; refit(); } },
      view(k) { const v = VIEW[k] || VIEW.far; C.az = v[0]; C.el = v[1]; refit(); }, orbit(dx, dy) { C.az = clamp(C.az - dx * 0.007, -1.5, 1.5); C.el = clamp(C.el + dy * 0.006, 0.42, 1.5); refit(); },
      idle(v) { C.idle = v; }, simple(v) { simple = v; }, still() { fin = null; fin0 = null; C.shot = null; todo.length = 0; },
      stat: () => ({ calls: R.info.render.calls, tri: R.info.render.triangles, lv: Qv.lv }), debug: { C, camera, R, S, men: () => men, T },
      destroy() { dead = true; cancelAnimationFrame(raf); cv.removeEventListener('webglcontextlost', lost); todo.length = 0; trash.forEach(x => { try { x.dispose(); } catch (e) { /* noop */ } }); if (key.shadow.map) key.shadow.map.dispose(); marks.dispose(); R.dispose(); try { R.forceContextLoss(); } catch (e) { /* noop */ } SFX.close(); }
    };
    size(); refit(); snapCam(); raf = requestAnimationFrame(loop);
    return API;
  }
  window.GoAkPond = { load, create, sfx: SFX };
})();
