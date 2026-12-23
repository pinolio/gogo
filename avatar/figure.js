/* GoFig — 관절 뼈대로 그리는 새 아바타 (시안)
 *  뼈대(엉덩이·무릎·발목·어깨·팔꿈치·손·목·머리)를 3차원 자리로 두고, 보는 방향(yaw)에 맞춰 화면에 옮긴 뒤 부품을 그 위에 그림.
 *  → 부품 위치가 방향·동작마다 저절로 맞음 · 그림 파일 없이 어떤 크기에서도 매끈함
 *  좌표(점): s = 옆(앞에서 볼 때 화면 오른쪽 +) · h = 바닥에서 높이 · f = 앞쪽 */
(function (root) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, R = d => d * PI / 180, cl = (v, a, b) => v < a ? a : v > b ? b : v, lp = (a, b, t) => a + (b - a) * t;
  const sm = u => (u = cl(u, 0, 1), u * u * (3 - 2 * u));
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, mc = {};
  const mix = (a, b, t) => { const k = a + b + t; if (mc[k]) return mc[k]; const p = rgb(a), q = rgb(b); return (mc[k] = '#' + p.map((v, i) => Math.round(lp(v, q[i], t)).toString(16).padStart(2, '0')).join('')); };
  const dk = (c, t) => mix(c, '#1B1440', t), lt = (c, t) => mix(c, '#FFFFFF', t);

  /* ── 기준 뼈대 (선생님 1단계: 위치 먼저) ── */
  const B = { hipH: 37, hipS: 5.6, thigh: 16, shin: 15.5, ankle: 5.2, shoH: 61.6, shoS: 12.2, upper: 11.8, fore: 10.8, neckH: 69, headH: 90, OL: 1.15 };

  const HAIR = {
    h_short: { c: '#2B3350', e: 'short' }, h_short_brown: { c: '#8A5A36', e: 'short' }, h_bob: { c: '#5B3B33', e: 'bob' }, h_ponytail: { c: '#7A4A2C', e: 'tied', tail: 1 },
    h_spiky: { c: '#F2C14E', e: 'short', spikes: 1 }, h_curly: { c: '#6A4030', e: 'curly' }, h_bun: { c: '#7B4B34', e: 'tied', bun: 1 }, h_topknot: { c: '#33303F', e: 'tied', knot: 1 },
    h_twin: { c: '#F08DB5', e: 'tied', twin: 1 }, h_twotone: { c: '#2B3350', c2: '#48B9E8', e: 'short' }, h_mohawk: { c: '#4CC552', e: 'shave', mohawk: 1 }
  };
  const TOP = {
    t_basic: { c: '#F6F8FF', sl: 0.36 }, tl_hoodie: { c: '#8C55C8', sl: 0.86, hood: 1, pocket: 1, cuff: 1 }, tl_blazer: { c: '#2F3E78', sl: 0.88, lapel: '#F7F8FF', tie: '#D8344A', btn: '#F0C050', badge: 1 },
    tl_track: { c: '#27376B', sl: 0.88, zip: '#DCE6FF', stripe: '#FFFFFF', collar: 1, cuff: 1 }, tl_stripe: { c: '#F6F8FF', sl: 0.88, bands: '#3E6FE0' }, tl_padding: { c: '#E23A3A', sl: 0.88, puff: 1, zip: '#FFE3B0', collar: 1, fat: 1 },
    tl_doctor: { c: '#FAFCFF', sl: 0.88, lapel: '#8CCBF2', open: '#8CCBF2', steth: 1, long: 3 }, tl_chef: { c: '#FFFFFF', sl: 0.8, dbl: '#333A60', scarf: '#E03A3A', cuff: 1 },
    tl_hanbok: { c: '#A6E36A', sl: 0.86, vneck: '#FFFFFF', ribbon: '#E0344A', rain: 1, fat: 1 }, tl_robe: { c: '#25448A', sl: 0.9, cape: 1, trim: '#F0B840', fat: 1, long: 4 }, tl_armor: { c: '#B9C6DC', sl: 1, plate: 1 }
  };
  const BOT = {
    b_jeans: { c: '#3F6FB5', len: 1, cuff: '#C9DCF5' }, bl_school: { c: '#2B3656', len: 1 }, bl_track: { c: '#27376B', len: 1, stripe: '#FFFFFF' }, bl_shorts: { c: '#E6CC8E', len: 0.5 }, bl_cargo: { c: '#7A8240', len: 1, pocket: 1 },
    bl_schskirt: { c: '#2F4A78', skirt: 1, plaid: '#7FA8D8' }, bl_redskirt: { c: '#D8364A', skirt: 1, plaid: '#FFC2C2' }, bl_denim: { c: '#79B4EE', skirt: 0.6, seam: 1 }, bl_hanbokp: { c: '#BDE8FA', len: 0.92, cuff: '#3A5A9A', fat: 1 }
  };

  /* ── 그리기 도구 ── */
  function blob(c, pts, grow) { c.beginPath(); for (let i = 0; i < pts.length; i++) { const p = pts[i], r = Math.max(0.05, p.r + (grow || 0)); c.moveTo(p.x + r, p.y); c.arc(p.x, p.y, r, 0, TAU); } }
  function dense(pts) {   // 점 사이를 촘촘히 → 매끈한 관
    const o = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.45)); for (let j = 0; j < n; j++) { const t = j / n; o.push({ x: lp(a.x, b.x, t), y: lp(a.y, b.y, t), r: lp(a.r, b.r, t), t: lp(a.t || 0, b.t || 0, t) }); } }
    o.push(pts[pts.length - 1]); return o;
  }
  const shift = (pts, k) => pts.map(p => ({ x: p.x - p.r * k, y: p.y - p.r * k * 0.6, r: p.r * (1 - k), t: p.t }));
  function tube(c, pts, col, ol, noOut) { if (!pts.length) return; if (!noOut) { c.fillStyle = dk(col, 0.62); blob(c, pts, ol); c.fill(); } c.fillStyle = dk(col, 0.2); blob(c, pts); c.fill(); c.fillStyle = col; blob(c, shift(pts, 0.2)); c.fill(); }
  function seg(c, D, t0, t1, col, ol, grow) {   // 관의 t0~t1 토막 : 끝을 둥근 공이 아니라 옷단처럼 자름
    let Z = D.filter(z => z.t >= t0 && z.t <= t1); if (Z.length < 2) return Z; if (grow) Z = Z.map(z => ({ x: z.x, y: z.y, r: z.r + grow, t: z.t }));
    c.save(); const cut = (i, j) => { const a = Z[i], b = Z[j], q = Math.atan2(a.y - b.y, a.x - b.x); c.save(); c.translate(a.x, a.y); c.rotate(q); c.beginPath(); c.moveTo(ol, -60); c.quadraticCurveTo(ol + 0.9, 0, ol, 60); c.lineTo(-200, 60); c.lineTo(-200, -60); c.closePath(); c.restore(); c.clip(); };
    const n = Z.length, m = Math.min(4, n - 1); if (t1 < 0.999) cut(n - 1, n - 1 - m); if (t0 > 0.001) cut(0, m);
    c.fillStyle = dk(col, 0.62); blob(c, Z, ol); c.fill();
    const cut2 = (i, j) => { const a = Z[i], b = Z[j], q = Math.atan2(a.y - b.y, a.x - b.x); c.save(); c.translate(a.x, a.y); c.rotate(q); c.beginPath(); c.moveTo(0, -60); c.quadraticCurveTo(0.9, 0, 0, 60); c.lineTo(-200, 60); c.lineTo(-200, -60); c.closePath(); c.restore(); c.clip(); };
    if (t1 < 0.999) cut2(n - 1, n - 1 - m); if (t0 > 0.001) cut2(0, m);
    c.fillStyle = dk(col, 0.2); blob(c, Z); c.fill(); c.fillStyle = col; blob(c, shift(Z, 0.2)); c.fill(); c.restore(); return Z;
  }
  function curve(c, p, close) {   // 부드러운 닫힌/열린 선 (Catmull-Rom)
    const n = p.length, g = i => close ? p[(i + n) % n] : p[cl(i, 0, n - 1)]; c.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < (close ? n : n - 1); i++) { const a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2); c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); }
    if (close) c.closePath();
  }
  const line = (c, p, col, w) => { c.beginPath(); curve(c, p); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
  // 뼈 셋(어깨·팔꿈치·손)을 둥글게 이은 가운데 줄
  function limb(A, J, E, rs) {
    const o = [], q = (a, b, t) => [lp(a.x, b.x, t), lp(a.y, b.y, t)], k = 0.42, P1 = q(J, A, k), P2 = q(J, E, k), rad = t => { const u = t * (rs.length - 1), i = Math.min(rs.length - 2, Math.floor(u)); return lp(rs[i], rs[i + 1], sm(u - i)); };
    const add = (x, y, t) => o.push({ x, y, r: rad(t), t });
    for (let i = 0; i <= 4; i++) add(lp(A.x, P1[0], i / 4), lp(A.y, P1[1], i / 4), 0.5 * (1 - k) * i / 4);
    for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; add(u * u * P1[0] + 2 * u * t * J.x + t * t * P2[0], u * u * P1[1] + 2 * u * t * J.y + t * t * P2[1], 0.5 * (1 - k) + k * t); }
    for (let i = 1; i <= 4; i++) add(lp(P2[0], E.x, i / 4), lp(P2[1], E.y, i / 4), 0.5 * (1 + k) + 0.5 * (1 - k) * i / 4);
    return dense(o);
  }

  /* ── 동작 (라디안 아닌 도) : a 어깨 앞으로 · o 바깥으로 · e 팔꿈치 / h 엉덩이 앞으로 · k 무릎 굽힘 · t 발끝 들기 ──  팔·다리 순서 [s<0, s>0] */
  const REST = () => ({ lean: 0, up: 0, roll: 0, twist: 0, arms: [{ a: 2, o: 13, e: 12 }, { a: 2, o: 13, e: 12 }], legs: [{ h: 0, o: 3, k: 0, t: 0 }, { h: 0, o: 3, k: 0, t: 0 }], nod: 0, tilt: 0, lag: 0, blink: 0, gnd: 1 });
  const bump = (x, c, w) => { let d = Math.atan2(Math.sin(x - c), Math.cos(x - c)) / w; return Math.exp(-d * d); };
  function walk(ph, amp) {
    const p = REST(), A = amp == null ? 1 : amp;
    [0, 1].forEach(i => {
      const q = ph + i * PI, s = Math.sin(q), c = Math.cos(q), L = p.legs[i], M = p.arms[i];
      L.h = (25 * s + 5 * Math.max(0, c)) * A; L.k = (7 + 44 * Math.pow(Math.max(0, Math.cos(q + 0.35)), 1.5)) * A; L.o = lp(3, 1.4, A); L.t = (-30 * bump(q, -1.35, 0.75) + 13 * bump(q, 1.35, 0.6)) * A;
      M.a = 2 - 25 * Math.sin(q - 0.18) * A; M.e = 12 + (12 - 13 * Math.sin(q - 0.55)) * A; M.o = 13 - 3 * A;
    });
    p.lean = 3 * A; p.twist = 6 * Math.sin(ph) * A; p.roll = 1.4 * Math.cos(ph) * A; p.nod = 1.6 * Math.sin(2 * ph + 0.7) * A; p.lag = Math.sin(2 * ph - 0.6) * A; p.tilt = -1.1 * Math.cos(ph - 0.4) * A; return p;
  }
  function idle(t) { const p = REST(), b = Math.sin(t * 2.1); p.up = 0.45 * b; p.breath = b; p.arms.forEach(m => { m.o += 1.1 * b; m.e += 1.5 * b; }); p.nod = 0.7 * Math.sin(t * 2.1 - 0.7); p.lag = 0.35 * Math.sin(t * 2.1 - 1.2); const u = t % 3.7; p.blink = u < 0.16 ? Math.sin(u / 0.16 * PI) : 0; return p; }
  const ACT = {
    idle: () => Object.assign(REST(), { lean: 4, arms: [{ a: 18, o: 12, e: 84 }, { a: 34, o: 10, e: 74 }], legs: [{ h: -9, o: 4, k: 12, t: 0 }, { h: 17, o: 4, k: 20, t: 0 }] }),
    punch: () => Object.assign(REST(), { lean: 13, twist: 30, arms: [{ a: 88, o: 2, e: 2 }, { a: 28, o: 14, e: 112 }], legs: [{ h: -27, o: 4, k: 8, t: -16 }, { h: 31, o: 4, k: 34, t: 0 }], nod: -8, lag: -1.6 }),
    kick: () => Object.assign(REST(), { lean: -19, twist: 16, arms: [{ a: -30, o: 26, e: 34 }, { a: 42, o: 14, e: 92 }], legs: [{ h: 92, o: 3, k: 5, t: 10 }, { h: 2, o: 4, k: 12, t: 0 }], nod: 13, lag: 1.4 }),
    guard: () => Object.assign(REST(), { lean: -3, arms: [{ a: 60, o: 3, e: 96 }, { a: 72, o: 3, e: 88 }], legs: [{ h: -11, o: 5, k: 20, t: 0 }, { h: 23, o: 5, k: 34, t: 0 }], nod: 7 }),
    jump: () => Object.assign(REST(), { lean: 4, gnd: 0, arms: [{ a: 142, o: 16, e: 16 }, { a: 118, o: 18, e: 24 }], legs: [{ h: 42, o: 3, k: 76, t: -22 }, { h: -8, o: 3, k: 36, t: -30 }], nod: -8, lag: -2 }),
    spike: () => Object.assign(REST(), { lean: -9, twist: -18, gnd: 0, arms: [{ a: 196, o: 8, e: 58 }, { a: 98, o: 10, e: 12 }], legs: [{ h: -20, o: 3, k: 62, t: -28 }, { h: 10, o: 3, k: 44, t: -24 }], nod: -12, lag: 1.6 }),
    spikeHit: () => Object.assign(REST(), { lean: 17, twist: 24, gnd: 0, arms: [{ a: 100, o: 3, e: 4 }, { a: 10, o: 18, e: 44 }], legs: [{ h: 24, o: 3, k: 30, t: -20 }, { h: -6, o: 3, k: 42, t: -26 }], nod: 6, lag: -2 }),
    hit: () => Object.assign(REST(), { lean: -14, arms: [{ a: 34, o: 26, e: 26 }, { a: 20, o: 30, e: 34 }], legs: [{ h: 16, o: 5, k: 14, t: 6 }, { h: -14, o: 5, k: 16, t: 0 }], nod: 16, lag: 2 })
  };
  // v404 묶음 값(칼날 방향 bl 등)도 함께 이어 줌 — 예전에는 칼·지팡이 방향만 툭툭 끊겨 바뀌었음
  const mixV = (x, y, t) => typeof y === 'number' ? lp(typeof x === 'number' ? x : y, y, t) : Array.isArray(y) ? y.map((v, i) => mixV(x && x[i], v, t)) : y && typeof y === 'object' ? blend(x || {}, y, t) : y;
  function blend(a, b, t) { const o = {}; for (const k in b) o[k] = typeof b[k] === 'number' ? lp(a[k] == null ? 0 : a[k], b[k], t) : mixV(a[k], b[k], t); return o; }

  /* ── 뼈대 셈 ── */
  function solve(p) {
    const D = R(1), legs = p.legs.map((L, i) => {
      const sg = i ? 1 : -1, d = a => [sg * Math.sin(L.o * D), -Math.cos(a * D) * Math.cos(L.o * D), Math.sin(a * D)], H = [sg * B.hipS, 0, 0], u = d(L.h), v = d(L.h - L.k);
      const K = [H[0] + u[0] * B.thigh, u[1] * B.thigh, u[2] * B.thigh], N = [K[0] + v[0] * B.shin, K[1] + v[1] * B.shin, K[2] + v[2] * B.shin], ang = (L.h > 60 ? L.h - L.k - 8 : 0) + L.t;
      const T = [N[0] + sg * 1.6, N[1] - 2.2 + Math.sin(ang * D) * 6.4, N[2] + Math.cos(ang * D) * 6.4], Q = [N[0], N[1] - 1.7 - Math.sin(ang * D) * 1.8, N[2] - Math.cos(ang * D) * 1.8]; return { H, K, N, T, Q };
    });
    const low = Math.min(...legs.map(l => Math.min(l.T[1], l.Q[1]))) - 3.1, hip = p.gnd ? -low : lp(B.hipH, -low, p.gnd || 0) + 0, hh = hip + (p.up || 0) * 0;
    legs.forEach(l => ['H', 'K', 'N', 'T', 'Q'].forEach(k => { l[k][1] += hip; }));
    const le = p.lean * D, up = (s, h, f) => { const y = h - B.hipH; return [s, hh + y * Math.cos(le) - f * Math.sin(le), y * Math.sin(le) + f * Math.cos(le)]; };
    const tw = p.twist * D, br = (p.up || 0), arms = p.arms.map((M, i) => {
      const sg = i ? 1 : -1, S = up(sg * B.shoS * Math.cos(tw), B.shoH + br, -sg * B.shoS * Math.sin(tw)), d = (a, o) => [sg * Math.sin(o * D), -Math.cos(a * D) * Math.cos(o * D), Math.sin(a * D) * Math.cos(o * D)], a0 = M.a + p.lean, u = d(a0, M.o), v = d(a0 + M.e, M.o * 0.25 + Math.max(0, M.o - 30) * 2);
      const E = S.map((x, j) => x + u[j] * B.upper), W = E.map((x, j) => x + v[j] * B.fore); return { S, E, W };
    });
    if (p.hand) { const m = arms[p.hand.i || 0]; const t = p.hand.at, dx = t[2] - m.S[2], dy = t[1] - m.S[1], L = cl(Math.hypot(dx, dy), 3, B.upper + B.fore - 0.2), a = Math.atan2(dx, -dy), k = Math.acos(cl((B.upper ** 2 + L * L - B.fore ** 2) / (2 * B.upper * L), -1, 1)), a1 = a - k; m.E = [m.S[0], m.S[1] - Math.cos(a1) * B.upper, m.S[2] + Math.sin(a1) * B.upper]; m.W = [m.S[0], m.S[1] - Math.cos(a) * L, m.S[2] + Math.sin(a) * L]; }
    return { legs, arms, hip: [0, hh, 0], neck: up(0, B.neckH + br, 0), chest: up(0, B.shoH + br, 0), head: up(0, B.headH + br * 1.15, 1.2), up, tw };
  }

  /* ── 머리 모양 ── */
  const FACE_F = [[0, -19.4], [9.2, -17.6], [15.6, -11.4], [17.9, -2.4], [17.2, 5.4], [13.8, 12.4], [7.4, 17.4], [0, 19], [-7.4, 17.4], [-13.8, 12.4], [-17.2, 5.4], [-17.9, -2.4], [-15.6, -11.4], [-9.2, -17.6]];
  const FACE_S = [[0, -19.4], [9.6, -17.2], [15.6, -11], [16.6, -3], [18.1, 4.2], [15.8, 10.6], [12.4, 16], [6, 18.2], [-1.6, 15.8], [-8, 12], [-14.6, 7], [-18.4, -1], [-17, -11], [-9.6, -17.6]];
  function drawHead(c, look, J, p, yaw, OL, part) {
    const C = Math.cos(yaw), S = Math.sin(yaw), W = J.head, X = W[0] * C + W[2] * S, Y = -W[1] + (W[2] * C - W[0] * S) * 0.08, skin = look.skin, H = look.bald ? { c: (HAIR[look.hair] || HAIR.h_short).c, e: 'short' } : HAIR[look.hair] || HAIR.h_short, hc = H.c, out = dk(skin, 0.6), hout = dk(hc, 0.62);
    c.save(); c.translate(X, Y + 19); c.rotate(R(p.tilt * C + (p.nod * -0.6 - p.lean * -0.35) * S)); c.translate(0, -19 + p.nod * 0.08 * C);
    const lag = p.lag || 0, aS = Math.abs(S), sg = S < 0 ? -1 : 1;
    // 머리 껍데기: 방위 φ(앞=0) · 높이 v 에서의 반지름, 아래 끝 E(φ)
    const RX = H.e === 'shave' ? 18.6 : H.e === 'curly' ? 21.4 : 19.9, RT = H.e === 'shave' ? 20.2 : H.e === 'curly' ? 23.4 : 22.2;
    const nz = a => Math.atan2(Math.sin(a), Math.cos(a));
    const tips = (f, n, w) => { const u = (f / w * n); return Math.abs(u - Math.floor(u) - 0.5) * 2; };
    const E = f => {
      const a = Math.abs(nz(f)), fr = 1 - sm((a - 0.75) / 0.5), bk = sm((a - 1.35) / 0.55);
      if (H.e === 'bob') { const bang = 2.4 + 1.6 * tips(nz(f) + 0.2, 5, 2.1); return lp(lp(-14.5, bang + 1.2, fr), -15.5, bk); }
      if (H.e === 'tied') { const bang = 4.6 + 3.6 * Math.abs(Math.sin(nz(f) * 1.9 + 0.55)); return lp(lp(-3.5 - 4 * bump(a, 1.12, 0.17), H.knot ? 11 : H.bun ? 9.5 : bang, fr), -11.5, bk); }
      if (H.e === 'curly') { return lp(lp(-7, 5.2, fr), -13, bk) + 1.1 * Math.sin(f * 11); }
      if (H.e === 'shave') return lp(lp(-1, 9.5, fr), -8.5, bk);
      const x = nz(f), bang = 3 + 5 * Math.pow(tips(x + 0.62, 4, 2.6), 1.2) + 2.4 * sm((x + 0.2) / 0.9); const sd = -4.6 * bump(a, 1.08, 0.16) + 0.6; return lp(lp(sd, bang, fr), -10.6 + 2 * tips(f, 9, TAU), sm((a - 1.5) / 0.75));
    };
    const rad = v => { const q = v - 1; if (q >= 0) return RX * Math.sqrt(Math.max(0, 1 - (q / RT) * (q / RT))); return H.e === 'bob' ? RX * (1 + 0.05 * sm(-q / 14)) - (q < -13 ? (-q - 13) * 1.2 : 0) : RX * Math.sqrt(Math.max(0, 1 - Math.pow(-q / (H.e === 'short' ? 18.5 : 25), 2))); };
    const sway = v => lag * 0.9 * Math.pow(cl((4 - v) / 18, 0, 1), 2) * (aS > 0.3 ? -sg : 1);
    const pt = (al, v) => { const r = rad(v); return [r * Math.sin(al) + sway(v) - S * 0.9, -v + r * Math.cos(al) * 0.09]; };
    const shell = (near, g) => { const a0 = -PI / 2, P = [], k = near ? 0 : PI; const vL = E(a0 + 0 - yaw), vR = E(PI / 2 - yaw); for (let i = 0; i <= 10; i++) P.push(pt(-PI / 2, lp(vL, 1, i / 10))); for (let i = 1; i < 24; i++) { const t = PI * i / 24; P.push([-RX * Math.cos(t) - S * 0.9, -1 - RT * Math.sin(t)]); } for (let i = 0; i <= 10; i++) P.push(pt(PI / 2, lp(1, vR, i / 10))); for (let i = 1; i < 64; i++) { const al = near ? PI / 2 - PI * i / 64 : PI / 2 + PI * i / 64; P.push(pt(al, E(al - yaw))); } c.beginPath(); P.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); };
    const at = (s, v, f) => ({ x: s * C + f * S - S * 0.9, y: -v + (f * C - s * S) * 0.08, d: f * C - s * S });
    const extras = near => {   // 꼬리·뿔·똥머리 등 (머리에 붙은 3차원 자리)
      const tail = (s, v, f, ds, df, len, r0) => { const a = at(s, v, f); if ((a.d >= -2) !== near) return; const P = []; for (let i = 0; i <= 10; i++) { const u = i / 10, q = at(s + ds * Math.sin(u * 2.2), v + 4 * Math.sin(u * PI * 0.75) - len * u * u, f + df * Math.sin(u * 2.2)); P.push({ x: q.x + (aS > 0.3 ? -sg : 1) * lag * 2.6 * u * u, y: q.y, r: r0 * (0.55 + 1.15 * Math.sin(Math.min(1, u * 1.25 + 0.12) * PI * 0.62)) * (1 - 0.82 * Math.pow(u, 4)), t: u }); } const D = dense(P); tube(c, D, hc, OL); line(c, P.slice(1, 9).map(q => [q.x + q.r * 0.25, q.y]), dk(hc, 0.32), 0.7); line(c, P.slice(2, 6).map(q => [q.x - q.r * 0.45, q.y]), lt(hc, 0.4), 1.1); tube(c, [{ x: a.x, y: a.y - 0.6, r: r0 * 0.62 }], H.twin ? '#E0457F' : '#E8424F', OL * 0.8); };
      if (H.tail) tail(0, 14, -17, 0, -9, 27, 5.2);
      if (H.twin) { tail(-18.5, 9, -3, -8, -1, 25, 5); tail(18.5, 9, -3, 8, -1, 25, 5); }
      if (H.bun) { const a = at(0, 23, -5); if ((a.d >= -2.5) === near || near && aS > 0.9) { tube(c, [{ x: a.x, y: a.y, r: 8 }], hc, OL); line(c, [[a.x - 5, a.y + 1], [a.x, a.y - 3.5], [a.x + 5, a.y + 0.5]], dk(hc, 0.3), 0.8); line(c, [[a.x - 4, a.y - 3.5], [a.x - 1, a.y - 5.4]], lt(hc, 0.4), 1.2); } }
      if (H.knot && near) { const a = at(0, 24, -2); tube(c, [{ x: a.x, y: a.y, r: 4 }, { x: a.x, y: a.y - 4.5, r: 4.6 }], hc, OL); tube(c, dense([{ x: a.x - 3.2, y: a.y + 2.6, r: 1.5 }, { x: a.x + 3.2, y: a.y + 2.6, r: 1.5 }]), '#3D55A8', OL * 0.7); }
    };
    const fan = (n, f0) => { for (let i = 0; i < n; i++) f0(i); };
    if (part === 'back') { if (H.spikes) spikes(false); shell(false); c.fillStyle = dk(hc, 0.42); c.strokeStyle = hout; c.lineWidth = OL * 2; c.lineJoin = 'round'; c.stroke(); c.fill(); extras(false); c.restore(); return; }
    function spikes(near, no) { const L = []; [[0, 0], [0.9, 0.62], [2.05, 0.62], [3.14, 0.62], [-0.9, 0.62], [-2.05, 0.62], [0.45, 1.02], [1.5, 1.05], [2.55, 1.05], [-0.45, 1.02], [-1.5, 1.05], [-2.55, 1.05]].forEach(([f, t]) => { const v = 1 + RT * 0.86 * Math.cos(t), r = RX * 0.86 * Math.sin(t), a = at(r * Math.sin(f), v, r * Math.cos(f)), b = at(r * 1.62 * Math.sin(f), v + 11 * Math.cos(t * 0.8), r * 1.62 * Math.cos(f) - 2); L.push([a, b]); }); L.filter(q => q[0].d >= -3 === near).sort((m, n) => m[0].d - n[0].d).forEach(([a, b]) => tube(c, dense([{ x: a.x, y: a.y, r: 6.4 }, { x: lp(a.x, b.x, 0.55), y: lp(a.y, b.y, 0.55), r: 3.4 }, { x: b.x, y: b.y, r: 0.5 }]), hc, OL, no)); }
    // 귀
    const ear = s => { if (look.bald === 2) return; const a = at(s * 17.4, -3.4, -2.5); if (a.d < -9) return; const q = { x: a.x, y: a.y, r: 3.5 }; tube(c, [q, { x: a.x, y: a.y + 1.4, r: 3 }], skin, OL); c.fillStyle = dk(skin, 0.22); c.beginPath(); c.ellipse(a.x + 0.2, a.y + 0.6, 1.5, 2.1, 0, 0, TAU); c.fill(); };
    const eF = C > 0.25; [-1, 1].forEach(s => { if (at(s * 17.4, 0, -1).d < 4) ear(s); });
    // 얼굴
    if (look.bald === 2) { c.beginPath(); const q = 13.5, w = aS > 0.35 || C < 0 ? q : 30; if (C < 0) c.rect(-q, -40, q * 2, 80); else if (S >= 0) c.rect(-w, -40, 80, 80); else c.rect(w - 80, -40, 80, 80); c.clip(); }
    const F = FACE_F.map((q, i) => { const w = FACE_S[i]; const u = sm(aS); return S < 0 ? [lp(q[0], -FACE_S[(14 - i) % 14][0] * 1, 0) * (1 - u) + u * -FACE_S[(14 - i) % 14][0], lp(q[1], FACE_S[(14 - i) % 14][1], u)] : [lp(q[0], w[0], u), lp(q[1], w[1], u)]; });
    c.beginPath(); curve(c, F, true); c.strokeStyle = out; c.lineWidth = OL * 2; c.stroke(); c.fillStyle = skin; c.fill();
    c.save(); c.beginPath(); curve(c, F, true); c.clip(); c.fillStyle = dk(skin, 0.13); c.beginPath(); c.rect(-40, -40, 80, 80); c.save(); c.translate(-2.4, -2.6); c.ellipse(0 + S * 1.5, 0, 18.6, 20.2, 0, 0, TAU, true); c.restore(); c.fill('evenodd');
    if (C > -0.35) {
      const pl = (az, v, f) => { const al = az + yaw; return { x: 17.2 * Math.sin(al) * (1 - 0.1 * aS), y: -v, k: Math.cos(al) }; };
      [-0.46, 0.46].forEach(az => { const b = pl(az * 1.55, -6.6); if (b.k > 0.1) { c.fillStyle = 'rgba(255,110,110,.27)'; c.beginPath(); c.ellipse(b.x, b.y, 3.3 * b.k, 1.9, 0, 0, TAU); c.fill(); } });
      const girl = look.g === 'f', bl = 1 - (p.blink || 0);
      [-0.46, 0.46].forEach(az => {
        const e = pl(az, -2.5); if (e.k < 0.16) return; const w = 3.2 * Math.pow(e.k, 0.7), h = 4.5 * Math.max(0.09, bl), ink = '#2A2140', L = az + yaw < 0 ? -1 : 1;
        c.save(); c.translate(e.x, e.y); c.fillStyle = '#FFFFFF'; c.beginPath(); c.ellipse(0, 0.2, w * 1.12, h, 0, 0, TAU); c.fill();
        c.save(); c.clip(); const ix = 0.35 * S; c.fillStyle = dk(look.eye || '#6B4530', 0.35); c.beginPath(); c.ellipse(ix, 0.3, w * 0.88, 3.75, 0, 0, TAU); c.fill(); c.fillStyle = look.eye || '#6B4530'; c.beginPath(); c.ellipse(ix, 1.7, w * 0.72, 2.3, 0, 0, TAU); c.fill(); c.fillStyle = ink; c.beginPath(); c.ellipse(ix, 0, w * 0.45, 1.95, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ix - w * 0.3, -1.5, w * 0.32, 1.1, 0, 0, TAU); c.ellipse(ix + w * 0.32, 1.9, w * 0.17, 0.55, 0, 0, TAU); c.fill(); c.restore();
        c.strokeStyle = ink; c.lineCap = 'round'; c.lineWidth = girl ? 1.45 : 1.25; c.beginPath(); c.moveTo(-w * 1.12, -h * 0.4); c.bezierCurveTo(-w * 0.8, -h * 1.22, w * 0.8, -h * 1.22, w * 1.12, -h * 0.4); if (girl) { c.moveTo(L * w * 1.1, -h * 0.45); c.quadraticCurveTo(L * (w * 1.1 + 0.8), -h * 0.5, L * (w * 1.1 + 1.5 * e.k), -h * 0.8); } c.stroke();
        c.strokeStyle = dk(hc, 0.3); c.lineWidth = girl ? 0.85 : 1.2; c.beginPath(); c.moveTo(-w * 0.95, -7.2 + (L < 0 ? 0.7 : -0.1)); c.quadraticCurveTo(0, -8.9, w * 0.95, -7.2 + (L > 0 ? 0.7 : -0.1)); c.stroke(); c.restore();
      });
      const n = pl(0, -5.4), m = pl(0, -10); if (n.k > 0.12 && aS < 0.93) { c.strokeStyle = dk(skin, 0.38); c.lineWidth = 0.9; c.beginPath(); c.moveTo(n.x - 0.8, n.y + 0.2); c.quadraticCurveTo(n.x, n.y + 0.9, n.x + 0.8, n.y + 0.2); c.stroke(); }
      { const mk = Math.max(0.5, m.k), mx = m.x * 0.94 - (aS > 0.9 ? sg * 1.6 : 0); c.strokeStyle = '#9C3B44'; c.lineWidth = 1.05; c.beginPath(); c.moveTo(mx - 2.5 * mk, m.y - 0.3); c.quadraticCurveTo(mx, m.y + 1.9 * mk - 0.3, mx + 2.5 * mk, m.y - 0.3); if (C > -0.1) c.stroke(); }
    }
    c.restore();
    [-1, 1].forEach(s => { if (at(s * 17.4, 0, -1).d >= 4) ear(s); });
    // 앞머리·겉머리
    if (look.bald === 2) { c.beginPath(); c.ellipse(-S * 0.5 + (aS > 0.3 ? sg * 1.5 : 0), -2, 16.2, 18, 0, 0, TAU); c.clip(); }
    if (H.spikes) spikes(true);
    const tuft = no => { if (look.bald) return; if (H.e === 'short' && !H.spikes) [[-1.1, 0.34, 0.6], [2.5, 0.42, 0.2], [0.5, 0.12, 3.2]].forEach(([f, t, l]) => { const r = RX * 0.9 * Math.sin(t), a = at(r * Math.sin(f), RT * 0.9 * Math.cos(t), r * Math.cos(f)), b = at(r * 1.75 * Math.sin(f) + 2.2, RT * 0.98 + l, r * 1.75 * Math.cos(f) - 3.4); tube(c, dense([{ x: a.x, y: a.y + 1.5, r: 4.6 }, { x: lp(a.x, b.x, 0.45), y: lp(a.y, b.y, 0.7), r: 2.5 }, { x: b.x + lag * 0.4, y: b.y, r: 0.4 }]), hc, OL, no); }); }; tuft();
    shell(true); c.strokeStyle = hout; c.lineWidth = OL * 2; c.lineJoin = 'round'; c.stroke(); c.fillStyle = hc; c.fill(); if (H.spikes) spikes(true, true); tuft(true);
    c.save(); shell(true); c.clip();
    c.fillStyle = dk(hc, 0.22); c.beginPath(); c.rect(-50, -50, 100, 100); c.ellipse(-3.2, -4.6, RX * 1.0, RT * 1.02, 0, 0, TAU, true); c.fill('evenodd');
    if (H.c2) { c.fillStyle = H.c2; c.beginPath(); [[-0.25, 23], [0.95, 23], [1.25, -14], [0.1, -14]].forEach(([f, v], i) => { const al = cl(nz(f + yaw), -PI / 2, PI / 2); const q = [RX * Math.sin(al) * (v > 20 ? 0.55 : 1.05), -v]; i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.fill(); }
    if (H.e === 'curly') { c.lineWidth = 0.9; for (let i = 0; i < 46; i++) { const f = i * 2.399, t = Math.acos(1 - 1.35 * (i + 0.5) / 46), al = f + yaw; if (Math.cos(al) * Math.sin(t) < -0.05) continue; const x = RX * 0.95 * Math.sin(t) * Math.sin(al), y = -1 - RT * 0.95 * Math.cos(t); c.strokeStyle = i % 3 ? dk(hc, 0.3) : lt(hc, 0.3); c.beginPath(); c.arc(x, y, 2.3, i, i + 4.2); c.stroke(); } }
    else if (H.e !== 'shave') {
      for (let i = 0; i < 16; i++) { const f = i / 16 * TAU + 0.13, al = nz(f + yaw); if (Math.cos(al) < 0.12) continue; const v1 = E(f) + 1.5, L = []; for (let j = 0; j <= 6; j++) { const v = lp(H.e === 'tied' ? 17 : 19, v1, j / 6), r = rad(v); L.push([r * Math.sin(al) * 0.98 - S * 0.9 + sway(v), -v]); } line(c, L, dk(hc, 0.3), 0.65); }
      const G = [], G2 = []; for (let i = 0; i <= 16; i++) { const al = lp(-1.12, 0.62, i / 16), z = i % 2 ? 1 : 0, u = Math.sin(i / 16 * PI), v = 12.4 + 0.9 * u, r1 = rad(v + 1.7 * u), r2 = rad(v - (1.2 + 1.5 * z) * u); G.push([r1 * Math.sin(al) - S * 0.9, -(v + 1.7 * u)]); G2.unshift([r2 * Math.sin(al) - S * 0.9, -(v - (1.2 + 1.5 * z) * u)]); }
      c.globalAlpha = 0.85; c.fillStyle = lt(hc, 0.32); c.beginPath(); curve(c, G); G2.forEach(q => c.lineTo(q[0], q[1])); c.closePath(); c.fill(); c.globalAlpha = 1;
    }
    c.restore();
    if (H.knot) { const Q = []; for (let i = 0; i <= 20; i++) { const al = -PI / 2 + PI * i / 20; Q.push([RX * 1.0 * Math.sin(al) - S * 0.9, -10.2 + Math.cos(al) * 1.8]); } line(c, Q, dk('#3D55A8', 0.5), 6.2); line(c, Q, '#3D55A8', 4.2); }
    if (H.mohawk) { const L = []; for (let i = 0; i <= 9; i++) { const t = lp(1.0, -1.75, i / 9), a = at(0, 1 + 18 * Math.cos(t), 17 * Math.sin(t)), b = at(0, 1 + (31 - Math.abs(t) * 2.2) * Math.cos(t + -0.12), (30 - Math.abs(t) * 2) * Math.sin(t - 0.12)); L.push([a, b]); } L.sort((m, n) => (m[0].d - n[0].d)).forEach(([a, b]) => { if (a.d < -8 && a.y > -8 && C > 0) return; tube(c, dense([{ x: a.x, y: a.y, r: 4.2 }, { x: lp(a.x, b.x, 0.5), y: lp(a.y, b.y, 0.5), r: 3.2 }, { x: b.x + lag * 0.5, y: b.y, r: 0.7 }]), hc, OL); }); }
    extras(true);
    c.restore();
  }

  /* ── 갑옷 그림(앞·뒤) → 원통으로 감아 아무 방향 · 어깨 장식은 떼어 팔에 붙임 ── */
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function arMeta(im, o) {   // 그림에서 몸통 가운데·허리 폭·위아래 끝 재기
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, c = mk(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, W, H).data, on = (i, j) => d[(j * W + i) * 4 + 3] > 120;
    let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) if (on(i, j)) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    const cx = Math.round((x0 + x1) / 2) + (o.dx || 0); let hw = 1e9; for (let k = 0.55; k < 0.82; k += 0.03) { const j = Math.round(y0 + (y1 - y0) * k); let a = cx, b = cx; while (a > 0 && on(a, j)) a--; while (b < W - 1 && on(b, j)) b++; if (b - a > W * 0.16) hw = Math.min(hw, (b - a) / 2); }
    if (o.hw) hw = o.hw * W; if (hw > W) hw = (x1 - x0) * 0.3; return { im, W, H, x0, x1, y0: y0 + (y1 - y0) * (o.neck == null ? 0.07 : o.neck), y1, cx, hw };
  }
  /* ── 투구: 앞·옆·뒤 그림 3장을 둥근 머리에 감아 아무 방향으로 돌림 (뿔·깃처럼 머리 밖으로 나온 부분은 얇은 판으로 돌림) ── */
  const HX = 42, HT = 52, HB = 30, HP = 4.6, HN = 24;   // 머리 가운데 기준 그림 범위(칸) · 1칸 점 수 · 반 바퀴를 나눈 수
  function helmFlat(hm) {   // 그림마다 정해 둔 크기·자리(fit)대로 펴 놓기 [앞, 옆, 뒤]
    const cw = hm.im.naturalWidth / 3, ch = hm.im.naturalHeight, U = 6.05 * (hm.k || 1), w = Math.round(HX * 2 * HP), h = Math.round((HT + HB) * HP);
    return ['f', 's', 'b'].map((v, ci) => { const F0 = hm.fit || {}, F = F0['v' + v] || F0, W = cw / U * (F.s || 1), H2 = ch / U * 0.93 * (F.s || 1) * (F.sy || 1), cr = hm.n === 'wh' && v === 'b' ? 0.17 : 0, c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.scale(HP, HP); x.translate(HX, HT); x.imageSmoothingQuality = 'high';
      x.drawImage(hm.im, (ci + cr) * cw, 0, cw * (1 - cr), ch, -W / 2 + W * cr + (F.dx || 0) * 4 + (v === 's' ? -1 : 0), 23.5 - H2 + (F.dy || 0) * 3.2 + (v === 'b' && !hm.open ? 2.4 : 0), W * (1 - cr), H2);
      const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(h), Rr = new Float32Array(h); for (let j = 0; j < h; j++) { let a = -1, b = -1; for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 110) { if (a < 0) a = i; b = i; } L[j] = a; Rr[j] = b; } return { d, w, h, L, R: Rr }; });
  }
  function helmDome(q, rev) {   // 줄마다 머리 반지름·가운데
    const row = y => Math.round((y + HT) * HP), r = new Float32Array(q.h), cx = new Float32Array(q.h), mid = HX * HP; let l = 1e9, m = -1e9;
    if (rev) { for (let j = 0; j < q.h; j++) if (q.L[j] >= 0) { cx[j] = (q.L[j] + q.R[j]) / 2; r[j] = (q.R[j] - q.L[j]) / 2 + 0.5; } return { r, cx }; }
    const Ls = [], Rs = []; for (let y = -12; y <= -4; y++) { const j = row(y); if (q.L[j] >= 0) { Ls.push(q.L[j]); Rs.push(q.R[j]); } } Ls.sort((a, b) => b - a); Rs.sort((a, b) => a - b); l = Ls.length ? Ls[Ls.length >> 2] : mid - 18 * HP; m = Rs.length ? Rs[Rs.length >> 2] : mid + 18 * HP;
    l = Math.max(l, mid - 21.5 * HP); m = Math.min(m, mid + 21.5 * HP); const Cx = (l + m) / 2, R0 = (m - l) / 2, yb = row(-6); let yt = row(-22);
    for (let j = row(-25); j < yb; j++) { let n = 0; for (let i = Math.round(Cx - R0 * 0.45); i < Cx + R0 * 0.45; i++) if (q.d[(j * q.w + i) * 4 + 3] > 110) n++; if (n > R0 * 0.8) { yt = j; break; } }
    for (let j = 0; j < q.h; j++) { const u = (yb - j) / Math.max(1, yb - yt + 1); r[j] = j >= yb ? R0 : u < 1 ? R0 * Math.sqrt(1 - u * u) : 0; cx[j] = Cx; }
    // 이마 아래(볼 가리개·목 가리개)는 줄마다 실제 폭
    const r0 = r.slice(), c0 = cx.slice(), G = Math.round(2.2 * HP); let la = l, lb = m; for (let j = yb; j < q.h; j++) { if (q.L[j] >= 0 && q.R[j] - q.L[j] > R0) { la = cl(q.L[j], Cx - R0 * 1.42, Cx - R0 * 0.72); lb = cl(q.R[j], Cx + R0 * 0.72, Cx + R0 * 1.42); } r0[j] = (lb - la) / 2 + 0.5; c0[j] = (la + lb) / 2; }
    for (let j = yb - G; j < q.h; j++) { let a = 0, b = 0, n = 0; for (let z = -G; z <= G; z++) { const t = j + z; if (t < q.h) { a += t < yb ? r[t] : r0[t]; b += t < yb ? Cx : c0[t]; n++; } } const e = cl((j - yb + G) / (2 * G), 0, 1); r[j] = lp(r[j], a / n, e); cx[j] = lp(Cx, b / n, e); } return { r, cx, yb: yb + G };
  }
  function helmView(hm, yaw) {
    const flat = hm.n === 'gy', k = flat ? Math.round(yaw / PI * 2) * HN / 2 : Math.round(yaw / PI * HN), key = '_hv'; const I = hm.im, V = I[key] || (I[key] = {}); if (V[k]) return V[k];
    if (!I._hf) { const T = helmFlat(hm), rev = hm.n === 'jr'; I._hf = { T, D: T.map(q => helmDome(q, rev)), rev }; }
    if (k % (HN / 2) === 0) { const q = I._hf.T[k / (HN / 2)], c = mk(q.w, q.h), y = c.getContext('2d'), m = y.createImageData(q.w, q.h); m.data.set(q.d); y.putImageData(m, 0, 0); return (V[k] = c); }   // 바로 앞·옆·뒤는 원래 그림 그대로
    const { T, D } = I._hf, [tf, ts, tb] = T, [df, ds, db] = D, w = tf.w, h = tf.h, th = k / HN * PI, C = Math.cos(th), S = Math.sin(th), mid = HX * HP, cv = mk(w, h), x = cv.getContext('2d'), im = x.createImageData(w, h), o = im.data, st = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, dg = th * 180 / PI, px = [0, 0, 0, 0];
    const get = (t, u, j) => { const i = Math.floor(u), f = u - i; if (i < 0 || i >= w - 1) { px[3] = 0; return; } const a = (j * w + i) * 4, b = a + 4, d = t.d, wa = d[a + 3] * (1 - f), wb = d[b + 3] * f, A = wa + wb; px[3] = A; if (A > 0) for (let q = 0; q < 3; q++) px[q] = (d[a + q] * wa + d[b + q] * wb) / A; };
    const put = (a, al) => { const A = px[3] / 255 * al; if (A <= 0.003) return; const B0 = o[a + 3] / 255, N = A + B0 * (1 - A); for (let q = 0; q < 3; q++) o[a + q] = (px[q] * A + o[a + q] * B0 * (1 - A)) / N; o[a + 3] = N * 255; };
    const ff = Math.abs(C), side = 1 - st(36, 54, Math.abs(dg - 90)), t2 = dg <= 90 ? tf : tb, d2 = dg <= 90 ? df : db, nearSg = dg <= 90 ? -1 : 1, b1 = PI / 2 - th, b2 = PI * 1.5 - th - (hm.n === 'ui' && dg > 95 ? 0.6 : 0), far = dg > 24 && dg < 90, fw = 0.02 + 0.2 * Math.abs(Math.sin(2 * th));
    for (let j = 0; j < h; j++) { const r1 = dg <= 90 ? df.r[j] || db.r[j] : db.r[j] || df.r[j], r2 = ds.r[j], W = Math.sqrt((r1 * C) ** 2 + (r2 * S) ** 2), dl = Math.atan2(r2 * S, r1 * C), ox = I._hf.rev ? 0 : (d2.cx[j] - mid) * ff + (ds.cx[j] - mid) * S;
      for (let i = 0; i < w; i++) { const X = i + 0.5 - mid - ox, a = (j * w + i) * 4;
        if (!I._hf.rev) {   // 머리 밖으로 나온 부분
          if (ff > 0.15) { const u = X / ff; if (Math.abs(u) > d2.r[j] - 1.5) { const nr = u * nearSg > 0 && Math.abs(u) > 6 * HP, al = j > d2.yb ? 0 : (nr ? side < 0.5 : ff > 0.3) ? 1 : 0; if (al > 0) { get(t2, d2.cx[j] + u - 0.5, j); put(a, al); } } }
          if (side >= 0.5 && j <= ds.yb) { const u = X / S; if (Math.abs(u) > r2 - 1.5) { get(ts, ds.cx[j] + u - 0.5, j); put(a, 1); } } }
        if (W > 0.5 && Math.abs(X) <= W) { const q = dl - Math.asin(X / W);   // q = 앞(0)에서 가까운 옆(90도)·뒤(180도)로 돈 각
          const as = st(b1 - fw, b1 + fw, q) * (1 - st(b2 - fw, b2 + fw, q));
          if (as < 1) { if (q < b1 + 0.6 && q < PI / 2 && !(far && q < 0 && j > df.yb)) { get(tf, df.cx[j] - df.r[j] * Math.sin(q) - 0.5, j); put(a, 1); } else if (q > b2 - 0.6 && q > PI / 2) { get(tb, db.cx[j] + db.r[j] * Math.sin(q) - 0.5, j); put(a, 1); } }
          if (as > 0 && q > 0 && q < PI) { get(ts, ds.cx[j] + ds.r[j] * Math.cos(q) - 0.5, j); put(a, as); } } } }
    for (let a = 3; a < o.length; a += 4) if (o[a] < 70) o[a] = 0; x.putImageData(im, 0, 0);
    const sh = mk(w, h), y = sh.getContext('2d'), out = mk(w, h), z = out.getContext('2d'); y.drawImage(cv, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#1C1626'; y.fillRect(0, 0, w, h); const e = 0.6 * HP; for (let i = 0; i < 12; i++) z.drawImage(sh, Math.cos(i * PI / 6) * e, Math.sin(i * PI / 6) * e); z.drawImage(cv, 0, 0); return (V[k] = out);   // 돌린 모습에 어두운 윤곽선
  }
  const TS = 5, TH0 = 70;   // 1칸 = 5점
  function torsoTex(A, yaw) {
    const N = 40, q = ((Math.round(yaw / TAU * N) % N) + N) % N; A.tx = A.tx || {}; if (A.tx[q]) return A.tx[q]; const y = q / N * TAU, C = Math.cos(y), S = Math.sin(y), bot = A.bot, ht = (TH0 - bot) * TS, w = Math.sqrt(144 * C * C + 82 * S * S) * TS, c = mk(w * 2 + 8, ht), x = c.getContext('2d'), F = A.f, Bk = A.b || A.f, n = 44; x.imageSmoothingQuality = 'high';
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1, az = Math.asin(t) - y, front = Math.cos(az) >= 0, M = front ? F : Bk, u0 = Math.sin(az) * (front ? 1 : -1), u = front || A.b ? u0 : (u0 < 0 ? -1 : 1) * (0.6 + 0.38 * Math.abs(u0)), sw = Math.max(1.5, M.hw * 2 / n); x.drawImage(M.im, cl(M.cx + u * M.hw * 0.985 - sw / 2, 0, M.W - sw), M.y0, sw, M.y1 - M.y0, 4 + (t + 1) * w - w / n - 0.4, 0, w * 2 / n + 0.8, ht * (front ? 1 : A.b ? 1 : 1)); }
    x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(4, 0, 4 + w * 2, 0); g.addColorStop(0, 'rgba(12,8,40,.42)'); g.addColorStop(0.2, 'rgba(12,8,40,.06)'); g.addColorStop(0.36, 'rgba(255,255,255,.16)'); g.addColorStop(0.55, 'rgba(12,8,40,0)'); g.addColorStop(1, 'rgba(12,8,40,.55)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    return (A.tx[q] = c);
  }
  function pauld(A) {   // 어깨 장식 조각 [왼쪽 그림, 오른쪽 그림] + 어깨 관절 자리
    if (A.pa) return A.pa; const M = A.f, k = A.cut || 0.5, h = (M.y1 - M.y0) * k, jy = M.y0 + (TH0 - B.shoH) / (TH0 - A.bot) * (M.y1 - M.y0), y0 = Math.max(0, M.y0 - (M.y1 - M.y0) * 0.09);
    return (A.pa = [-1, 1].map(sg => { const inn = M.cx + sg * M.hw * (A.inn || 0.66), out = sg < 0 ? Math.max(0, M.x0 - 3) : Math.min(M.W, M.x1 + 3), a = Math.min(inn, out), w = Math.abs(out - inn), c = mk(w, h + M.y0 - y0), x = c.getContext('2d'); x.drawImage(M.im, a, y0, w, c.height, 0, 0, w, c.height);
      x.globalCompositeOperation = 'destination-in'; let g = x.createLinearGradient(sg < 0 ? w : 0, 0, sg < 0 ? w - M.hw * 0.3 : M.hw * 0.3, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, c.height); g = x.createLinearGradient(0, c.height * 0.86, 0, c.height); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, c.height);
      return { c, jx: M.cx + sg * M.hw * 1.0 - a, jy: jy - y0, mid: w / 2 }; }));
  }
  function glowOf(im, b, col) {   // 무기 빛 (한 번만 만듦)
    const p = 26, c = mk(b.w + p * 2, b.h + p * 2), x = c.getContext('2d'); x.filter = 'blur(9px)'; x.drawImage(im, b.ox, b.y, b.w, b.h, p, p, b.w, b.h); x.drawImage(im, b.ox, b.y, b.w, b.h, p, p, b.w, b.h); x.filter = 'none'; x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return { c, p };
  }
  const star = (c, x, y, r, a) => { c.save(); c.translate(x, y); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); for (let i = 0; i < 8; i++) { const q = i * PI / 4, R2 = i % 2 ? r * 0.13 : r; c.lineTo(Math.cos(q) * R2, Math.sin(q) * R2); } c.fill(); c.restore(); };

  /* ── 전체 그리기 : (0,0) = 두 발 가운데 바닥 ── */
  function draw(c, look0, pose, yaw, opt) {
    opt = opt || {}; const look = Object.assign({ skin: '#F9D3B0', hair: 'h_short', top: 't_basic', bottom: 'b_jeans', g: 'm' }, look0), p = pose || REST(), J = solve(p), C = Math.cos(yaw), S = Math.sin(yaw), OL = opt.ol || B.OL;
    const T = Object.assign({}, TOP[look.top] || TOP.t_basic, look.topX), Bt = Object.assign({}, BOT[look.bottom] || BOT.b_jeans, look.botX), gear = opt.gear || {}, skin = look.skin, P = v => ({ x: v[0] * C + v[2] * S, y: -v[1] + (v[2] * C - v[0] * S) * 0.08, d: v[2] * C - v[0] * S });
    c.save(); c.lineJoin = 'round';
    // 무기: 쥔 손(0 = 오른손)에서 날 방향(앞 기울기 p · 바깥 o)으로. 화면에 옮긴 각도로 그림을 돌림
    const wp = gear.wp, bl = p.bl || (wp && wp.staff ? { p: 8, o: 14 } : { p: 62, o: 34 }), bv = (() => { const q = R(bl.p), o = R(bl.o); return [-Math.sin(o), Math.cos(q) * Math.cos(o), Math.sin(q) * Math.cos(o)]; })();
    const weapon = () => { const g = P(J.arms[0].W), e = P(J.arms[0].E), dr = Math.atan2(g.y - e.y, g.x - e.x), x = g.x + Math.cos(dr) * 1.9, y = g.y + Math.sin(dr) * 1.9, d = P(bv), L = Math.hypot(d.x, d.y), k = Math.max(0.72, Math.min(1, L)), a = Math.atan2(d.x, -d.y), H = wp.len * k, W = wp.b.w * wp.len / wp.b.h; J.grip = [x, y]; J.tip = [x + Math.sin(a) * H * wp.gf, y - Math.cos(a) * H * wp.gf]; c.save(); c.translate(x, y); c.rotate(a); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; const tt = (opt.now || 0) / 1000; if (wp.glow) { const G2 = wp.gl || (wp.gl = glowOf(wp.im, wp.b, wp.glow)), f = W / wp.b.w, fy = H / wp.b.h; c.globalCompositeOperation = 'lighter'; c.globalAlpha = (wp.ga || 0.6) * (0.75 + 0.25 * Math.sin(tt * 3.2)); c.drawImage(G2.c, -W / 2 - G2.p * f, -H * wp.gf - G2.p * fy, G2.c.width * f, G2.c.height * fy); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } c.drawImage(wp.im, wp.b.ox, wp.b.y, wp.b.w, wp.b.h, -W / 2, -H * wp.gf, W, H); if (wp.glow) { const u = (tt * 0.55) % 1.6; if (u < 1) star(c, 0, -H * wp.gf + H * (wp.staff ? 0.16 : 0.72 - 0.64 * u), 5.5 * Math.sin(u * PI), 0.95); } c.restore(); };
    const wpFr = wp && wp.staff && P(J.arms[0].W).d > 1.5 && C > -0.3; let handF = null;   // 지팡이를 몸 앞에 듦: 몸·머리를 다 그린 뒤 지팡이, 그 위에 손
    const wpBack = wp && !wpFr && P(bv).d + P(J.arms[0].W).d * 0.05 < -0.12;
    const leg = i => {
      const L = J.legs[i], h = P(L.H), k = P(L.K), n = P(L.N), t = P(L.T), q = P(L.Q), fat = Bt.fat ? 1.2 : 0, D = limb(h, k, n, Bt.skirt || Bt.len < 0.6 ? [5.4, 4.6, 3.7, 3.4] : gear.bt ? [6.2, 5, 4, 3.6] : [6.3 + fat, 5.5 + fat, 4.7 + fat, 4.4 + fat * 0.4]);
      // 신발
      const sh = look.shoes || '#3A4068', sole = [{ x: q.x, y: q.y + 0.9, r: 2.9 }, { x: t.x, y: t.y + 0.7, r: 3 }];
      const shoe = () => { const sd = dense(sole); c.fillStyle = dk(sh, 0.6); blob(c, sd, OL); c.fill(); c.fillStyle = '#FFFFFF'; blob(c, sd); c.fill(); const u = dense([{ x: lp(n.x, q.x, 0.5), y: lp(n.y, q.y, 0.7) - 0.7, r: 3.5 }, { x: lp(q.x, t.x, 0.55), y: lp(q.y, t.y, 0.55) - 0.9, r: 3.1 }, { x: t.x, y: t.y - 0.8, r: 2.6 }]); tube(c, u, sh, 0, true); c.fillStyle = '#FFFFFF'; c.beginPath(); c.ellipse(lp(q.x, t.x, 0.98), t.y + 0.1, 1.9, 1.5, 0, 0, TAU); c.fill(); };
      const bare = Bt.skirt ? 0 : Bt.len < 0.6 ? Bt.len : 1;
      if (t.d < n.d - 1 && !gear.bt) shoe();
      if (bare < 1) { seg(c, D, 0, 0.94, skin, OL); seg(c, D, 0.74, 0.94, '#FFFFFF', OL * 0.7, 0.25); }
      if (!Bt.skirt) { const Z = seg(c, D, 0, bare < 1 ? bare : gear.bt ? 0.72 : 0.965, Bt.c, OL, bare < 1 ? 1.3 : 0.15); if (Bt.cuff) seg(c, D, 0.84, 0.965, Bt.cuff, OL * 0.7, 0.5); if (Bt.stripe) { const o = (i ? 1 : -1) * C + 0, side = Math.abs(S) > 0.8 ? 0 : o * 0.72; if (Math.abs(S) < 0.8 || (i ? -S : S) > 0) line(c, Z.filter((z, m) => m % 6 === 0).map(z => [z.x + z.r * side, z.y]), Bt.stripe, 1.3); } if (Bt.pocket) { const z = Z[Math.floor(Z.length * 0.52)], o = (i ? 1 : -1) * C * 0.7; if ((i ? -S : S) > -0.75) { c.fillStyle = dk(Bt.c, 0.5); c.beginPath(); c.roundRect(z.x + z.r * o - 3, z.y - 4, 6, 7.4, 1.4); c.fill(); c.fillStyle = lt(Bt.c, 0.1); c.beginPath(); c.roundRect(z.x + z.r * o - 2.3, z.y - 3.3, 4.6, 6, 1); c.fill(); } } }
      if (gear.bt) boot(i, k, n, t, q); else if (t.d >= n.d - 1) shoe();
    };
    // 장화: 방향에 맞는 그림(옆 = 한 짝 · 앞뒤 = 두 짝의 반쪽)을 정강이 기울기·발끝 각도에 맞춰
    const boot = (i, k, n, t, q) => {
      const v = Math.abs(S) > 0.6 ? 's' : C > 0 ? 'f' : 'b', Q = gear.bt[v] || gear.bt.s; if (!Q) return; const b = Q.b, half = v !== 's', w0 = half ? Math.ceil(b.w / 2) : b.w, right = half && (i ? 1 : -1) * C > 0, sx = b.ox + (right ? b.w - w0 : 0), hh = 23, ww = Math.min(w0 * hh / b.h, half ? 15 : 24) * (half ? 1.12 : 1);
      const sg = S < 0 ? -1 : 1, foot = Math.atan2(t.y - q.y, (t.x - q.x) * sg || 1e-6), sh = Math.atan2((n.x - k.x) * sg, n.y - k.y), a = half ? 0 : Math.abs(S) * (Math.cos(foot) > 0 ? foot * 0.55 - sh * 0.45 : -sh * 0.6);
      c.save(); c.translate(n.x, n.y); if (!half && sg < 0) c.scale(-1, 1); c.rotate(half ? -(n.x - k.x) / 40 : a); const low = Math.max(t.y, q.y) + 3.6 - n.y; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(Q.im, sx, b.y, w0, b.h, half ? -ww / 2 : -ww * 0.4, Math.min(low, 9.4) - hh, ww, hh); c.restore();
    };
    const arm = i => {
      const M = J.arms[i], a = P(M.S), e = P(M.E), w = P(M.W), fat = T.fat ? 0.9 : 0, D = limb(a, e, w, [4.1 + fat, 4.1 + fat, 3.6 + fat, 3.1 + fat]), dir = Math.atan2(w.y - e.y, w.x - e.x), hx = w.x + Math.cos(dir) * 1.7, hy = w.y + Math.sin(dir) * 1.7;
      const hand = () => { const g = T.plate || T.glove ? T.glove || '#8E9CB8' : skin; tube(c, dense([{ x: w.x, y: w.y, r: 3.2 }, { x: hx, y: hy, r: 3.9 }]), g, OL); c.strokeStyle = dk(g, 0.35); c.lineWidth = 0.7; c.beginPath(); c.arc(hx + 0.4, hy + 0.6, 2, 0.1, 1.9); c.stroke(); };
      const near = w.d >= e.d - 2; if (i === 0) handF = hand; if (i === 0 && wp && !wpBack && !wpFr) weapon(); if (!near) hand();
      if (T.sl < 0.6) tube(c, D, skin, OL);
      const Z = seg(c, D, 0, Math.min(T.sl, 0.97), T.c, OL, T.sl < 0.6 ? 0.9 : 0.2);
      const clipZ = f => { c.save(); blob(c, Z); c.clip(); f(); c.restore(); }, nrm = z => { const k = Math.min(D.length - 1, D.indexOf(z) + 1), b = D[k] === z ? D[k - 1] : D[k], q = Math.atan2(b.y - z.y, b.x - z.x) + PI / 2; return [Math.cos(q), Math.sin(q)]; }, band = (t, col, wd) => { const m = D.reduce((g, z) => Math.abs(z.t - t) < Math.abs(g.t - t) ? z : g), q = nrm(m); clipZ(() => { c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); c.moveTo(m.x - q[0] * 9, m.y - q[1] * 9); c.lineTo(m.x + q[0] * 9, m.y + q[1] * 9); c.stroke(); }); };
      if (T.bands) for (let t = 0.1; t < 0.9; t += 0.16) band(t, T.bands, 1.7);
      if (T.puff) for (let t = 0.22; t < 0.9; t += 0.2) band(t, dk(T.c, 0.4), 1);
      if (T.cuff) band(T.sl - 0.05, dk(T.c, 0.3), 2.6); if (T.rain) { band(0.62, '#E0344A', 1.8); band(0.69, '#FFD23F', 1.8); band(0.76, '#3E6FE0', 1.8); } if (T.trim) band(T.sl - 0.03, T.trim, 2.2);
      if (T.stripe) clipZ(() => { const o = (i ? 1 : -1) * C * 0.5; line(c, Z.filter((z, m) => m % 6 === 0).map(z => [z.x + z.r * o, z.y]), T.stripe, 1.5); });
      if (T.plate) { band(0.5, dk(T.c, 0.55), 2.4); band(0.86, dk(T.c, 0.5), 1.2); tube(c, [{ x: a.x, y: a.y + 0.6, r: 6.6 }], lt(T.c, 0.12), OL); c.strokeStyle = T.acc || dk(T.c, 0.35); c.lineWidth = 1.3; c.beginPath(); c.arc(a.x, a.y + 0.6, 5.2, 0.25, 2.7); c.stroke(); c.strokeStyle = lt(T.c, 0.6); c.lineWidth = 1; c.beginPath(); c.arc(a.x, a.y + 0.6, 4.4, 3.5, 4.5); c.stroke(); }
      if (T.metal) { clipZ(() => { const ln = (o, col, w) => line(c, Z.filter((z, m) => m % 5 === 0).map(z => [z.x + z.r * o, z.y + z.r * o * 0.3]), col, w); ln(0.62, dk(T.c, 0.45), 2.6); ln(-0.42, lt(T.c, 0.55), 1.5); }); band(0.5, dk(T.c, 0.6), 3.8); band(0.5, dk(T.acc, 0.12), 2.2); band(0.49, lt(T.acc, 0.35), 0.7); band(0.66, dk(T.c, 0.55), 0.9); band(0.78, dk(T.c, 0.55), 0.9); band(0.93, dk(T.c, 0.6), 3.4); band(0.93, dk(T.acc, 0.12), 1.8); }
      if (near) hand();
      if (AR && !AR.noPa) { const Q = pauld(AR)[i], M = AR.f, kx = 12 / M.hw * (AR.wk || 1.02) * (AR.ps || 1.06), ky = (TH0 - AR.bot) / (M.y1 - M.y0) * (AR.ps || 1.06), fl = C >= 0 ? 1 : -1, aS = Math.abs(S), rot = Math.atan2(e.x - a.x, e.y - a.y), base = Math.atan2(P([(i ? 1 : -1) * 0.22, 0, 0]).x, 1); c.save(); c.translate(a.x, a.y); c.rotate(-cl((rot - base) * 0.55, -1.15, 1.15)); c.scale(kx * fl * (1 - 0.12 * aS), ky); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(Q.c, -lp(Q.jx, Q.mid, aS * aS), -Q.jy); c.restore(); }
      if (!T.plate && !T.bands && !T.puff && !(AR && !AR.noPa)) join(a);
    };
    // 어깨와 몸통 사이 윤곽선을 지워 옷이 한 벌로 이어지게
    const join = a => { const n = P(J.up(0, 60.8, 0)), k = 0.42; c.save(); torsoPath(); c.clip(); c.fillStyle = T.c; blob(c, dense([{ x: a.x, y: a.y + 0.1, r: 4 }, { x: lp(a.x, n.x, k), y: lp(a.y, n.y, k) - 0.3, r: 3.7 }])); c.fill(); c.restore(); };
    // 몸통: 높이마다 앞뒤·옆 폭 → 방향에 맞춘 폭
    const wd = (a, b) => Math.sqrt(a * a * C * C + b * b * S * S), g = T.fat ? 1 : 0, br = (p.breath || 0) * 0.18, ext = T.long || 0;
    const ring = [[35.5 - ext, 10.8 + g + ext * 0.35, 8 + g + ext * 0.3], [44, 10.2 + g, 7.6 + g], [54, 11.2 + g + br, 8.4 + g + br], [59.5, 12 + g + br, 8.1 + g], [64.3, 11.6 + g * 0.7, 6.9], [67.2, 8.2, 5.4], [69, 5.6, 4.6]];
    const rp = (h, a, b, q) => { const v = J.up(0, h, 0), z = P(v), w = wd(a, b), t = R(p.lean) * S; return [z.x + q * w * Math.cos(t), z.y + q * w * Math.sin(t)]; };
    const torsoPath = () => { const A = [], Z = []; ring.forEach(r => { A.push(rp(r[0], r[1], r[2], 1)); Z.unshift(rp(r[0], r[1], r[2], -1)); }); c.beginPath(); const hem = P(J.up(0, ring[0][0] - 1, 0)); curve(c, A); const last = Z[0]; c.lineTo(last[0], last[1]); const n = Z.length; for (let i = 0; i < n - 1; i++) { const a = Z[Math.max(0, i - 1)], b = Z[i], d = Z[i + 1], e = Z[Math.min(n - 1, i + 2)]; c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); } c.quadraticCurveTo(hem.x, hem.y + 1.8, A[0][0], A[0][1]); c.closePath(); };
    const sf = (az, h) => { let i = 0; while (i < ring.length - 2 && ring[i + 1][0] < h) i++; const r = ring[i], q = ring[i + 1], t = cl((h - r[0]) / (q[0] - r[0]), 0, 1), a = lp(r[1], q[1], t), b = lp(r[2], q[2], t), tw = J.tw * cl((h - 40) / 25, 0, 1); const al = az - tw * 0, z = P(J.up(a * Math.sin(al), h, b * Math.cos(al))); return [z.x, z.y, z.d]; };
    const FR = C > -0.2, vis = az => Math.cos(az + yaw) > 0.05;
    const pelvis = () => { if (Bt.skirt) { const tp = P(J.up(0, 41, 0)), kk = J.legs.map(l => P(l.K)), hx = J.hip[1], lenH = Bt.skirt < 1 ? 18.5 : 17.5, b = P([0, hx - lenH + 4, 0]), sw = (p.lag || 0) * 0.8, wt = wd(9.6, 7.4), spread = Math.max(Math.abs(kk[0].x - kk[1].x) * 0.34, 0), wb = wd(Bt.skirt < 1 ? 13 : 16, Bt.skirt < 1 ? 10 : 13) + spread * 0.5, mx = b.x + (kk[0].x + kk[1].x) / 2 * 0.35 + sw, lift = Math.max(0, ...J.legs.map(l => l.K[1] - (hx - 12))) * 0.55;
        const pth = () => { c.beginPath(); c.moveTo(tp.x - wt, tp.y); c.bezierCurveTo(tp.x - wt - 1, tp.y + 8, mx - wb + 1, b.y - 6, mx - wb, b.y - (S < 0 ? lift : 0)); c.quadraticCurveTo(mx, b.y + 4.4, mx + wb, b.y - (S > 0 ? lift : 0)); c.bezierCurveTo(mx + wb - 1, b.y - 6, tp.x + wt + 1, tp.y + 8, tp.x + wt, tp.y); c.closePath(); };
        pth(); c.strokeStyle = dk(Bt.c, 0.62); c.lineWidth = OL * 2; c.stroke(); c.fillStyle = Bt.c; c.fill(); c.save(); pth(); c.clip(); if (!Bt.seam) for (let i = 0; i < 12; i++) { const al = nzz(i / 12 * TAU + yaw); if (Math.cos(al) < 0.02) continue; const u = Math.sin(al), u2 = Math.sin(al + 0.16); c.fillStyle = dk(Bt.c, 0.26); c.beginPath(); c.moveTo(tp.x + wt * u, tp.y); c.lineTo(mx + wb * u, b.y + 5); c.lineTo(mx + wb * u2, b.y + 5); c.fill(); } if (Bt.plaid) [0.5, 0.78].forEach(t => line(c, [[lp(tp.x - wt, mx - wb, t) - 2, lp(tp.y, b.y, t) - lift * t * (S < 0 ? 1 : 0)], [lp(tp.x, mx, t), lp(tp.y, b.y, t) + 2.6 * t], [lp(tp.x + wt, mx + wb, t) + 2, lp(tp.y, b.y, t) - lift * t * (S > 0 ? 1 : 0)]], Bt.plaid, 1)); if (Bt.seam) { line(c, [[tp.x + S * 4, tp.y], [mx + S * 6, b.y + 4]], dk(Bt.c, 0.3), 0.9); line(c, [[mx - wb, b.y - 2.4], [mx, b.y + 0.4], [mx + wb, b.y - 2.4]], lt(Bt.c, 0.5), 0.8); } c.fillStyle = dk(Bt.c, 0.18); c.globalAlpha = 0.5; c.fillRect(mx + wb * 0.45, tp.y, 30, 30); c.restore();
      } else { const a = P(J.up(0, 41, 0)), b = P([0, J.hip[1] - 1, 0]), w = wd(9, 6.6), D = []; for (let i = -4; i <= 4; i++) D.push({ x: lp(a.x, b.x, 0.3) + i / 4 * (w - 4.4), y: lp(a.y, b.y, 0.35), r: 5.2 }, { x: b.x + i / 4 * (w - 5), y: b.y, r: 5 }); c.fillStyle = Bt.c; blob(c, D); c.fill(); } };
    const nzz = a => Math.atan2(Math.sin(a), Math.cos(a));
    const torso = () => {
      const nb = P(J.neck), hd = P(J.head); tube(c, dense([{ x: nb.x, y: nb.y + 2, r: 4.6 }, { x: lp(nb.x, hd.x, 0.3), y: nb.y - 5, r: 4.4 }]), dk(skin, 0.12), OL);
      if (AR) { torsoPath(); c.strokeStyle = dk(T.c, 0.75); c.lineWidth = OL * 2; c.stroke(); c.fillStyle = dk(T.c, 0.45); c.fill(); const tx = torsoTex(AR, yaw), a = P(J.up(0, AR.bot, 0)), b = P(J.up(0, TH0, 0)), L = Math.hypot(b.x - a.x, b.y - a.y); c.save(); c.translate(a.x, a.y); c.rotate(Math.atan2(b.x - a.x, a.y - b.y)); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; const k2 = 1 / TS * (AR.wk || 1.02); c.drawImage(tx, -tx.width / 2 * k2, -L, tx.width * k2, L); if (AR.gem && C > 0) { const gy = -L * AR.gem[1], q = 0.35 + 0.25 * Math.sin((opt.now || 0) / 330), gx = 12 * S * -0, R3 = 9; c.globalCompositeOperation = 'lighter'; const g2 = c.createRadialGradient(11 * S, gy, 0, 11 * S, gy, R3); g2.addColorStop(0, AR.gem[0]); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = q * C; c.fillStyle = g2; c.beginPath(); c.arc(11 * S, gy, R3, 0, TAU); c.fill(); } c.restore(); return; }
      if (T.hood && C < 0.35) { /* 뒤에서는 아래에서 그림 */ }
      torsoPath(); c.strokeStyle = dk(T.c, 0.62); c.lineWidth = OL * 2; c.stroke(); c.fillStyle = T.c; c.fill();
      c.save(); torsoPath(); c.clip();
      const m = P(J.up(0, 52, 0)); c.fillStyle = dk(T.c, 0.2); c.beginPath(); c.rect(m.x - 60, m.y - 60, 120, 120); c.ellipse(m.x - 3.2, m.y - 1.5, wd(12.2 + g, 8.9 + g), 20, 0, 0, TAU, true); c.fill('evenodd');
      const hb = (h, col, w) => { const L = []; for (let i = 0; i <= 12; i++) { const al = -PI / 2 + PI * i / 12, z = sf(al - yaw, h); L.push([z[0], z[1]]); } line(c, L, col, w); };
      if (T.bands) for (let h = 37; h < 68; h += 4.6) hb(h, T.bands, 1.9);
      if (T.puff) for (let h = 39.5; h < 64; h += 6.2) { hb(h, dk(T.c, 0.42), 1.1); hb(h - 1.3, lt(T.c, 0.28), 0.8); }
      if (T.cuff && !T.dbl) hb(37, dk(T.c, 0.3), 2.8);
      const vl = (az, h0, h1, col, w) => { if (vis(az)) { const L = []; for (let i = 0; i <= 6; i++) { const z = sf(az, lp(h0, h1, i / 6)); L.push([z[0], z[1]]); } line(c, L, col, w); } }, poly = (q, col) => { if (!q.every(z => Math.cos(z[0] + yaw) > -0.25)) return; c.fillStyle = col; c.beginPath(); q.forEach((z, i) => { const v = sf(z[0], z[1]); i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1]); }); c.closePath(); c.fill(); }, dot = (az, h, r, col) => { if (vis(az)) { const z = sf(az, h); c.fillStyle = col; c.beginPath(); c.ellipse(z[0], z[1], r * Math.max(0.35, Math.cos(az + yaw)), r, 0, 0, TAU); c.fill(); } };
      if (T.open) poly([[-0.3, 68], [0.3, 68], [0.36, 30], [-0.36, 30]], T.open);
      if (T.lapel) { poly([[-0.62, 69], [0.62, 69], [0, 50]], T.lapel); if (T.tie) poly([[-0.1, 66], [0.1, 66], [0.16, 54], [0, 51], [-0.16, 54]], T.tie); vl(-0.35, 67, 53, dk(T.c, 0.35), 0.8); vl(0.35, 67, 53, dk(T.c, 0.35), 0.8); if (T.btn) { vl(0, 50, 34, dk(T.c, 0.4), 0.8); dot(0.08, 46, 1, T.btn); dot(0.08, 41, 1, T.btn); } if (T.badge) dot(0.6, 57, 1.7, '#F0C050'); }
      if (T.steth) { vl(-0.42, 67, 54, '#5A6A90', 1); vl(0.42, 67, 56, '#5A6A90', 1); dot(-0.42, 53, 1.7, '#7C8DB5'); }
      if (T.zip) vl(0, 68, 34, T.zip, 1.2); if (T.dbl) { [44, 50, 56].forEach(h => { dot(-0.32, h, 0.95, T.dbl); dot(0.32, h, 0.95, T.dbl); }); vl(0.55, 64, 35, dk(T.c, 0.25), 0.7); }
      if (T.vneck) { poly([[-0.75, 69], [-0.5, 69.5], [0.18, 54], [0.02, 54]], T.vneck); poly([[0.75, 69], [0.5, 69.5], [-0.1, 56], [0.1, 53.5]], lt(T.vneck, 0.1)); }
      if (T.ribbon) { poly([[0.05, 57], [0.25, 57], [0.2, 38], [0.02, 40]], T.ribbon); poly([[-0.12, 56], [0.5, 59], [0.55, 55.5]], lt(T.ribbon, 0.12)); }
      if (T.pocket && FR) { vl(-0.62, 38, 46, dk(T.c, 0.35), 0.9); vl(0.62, 38, 46, dk(T.c, 0.35), 0.9); const L = []; for (let i = 0; i <= 8; i++) { const az = lp(-0.62, 0.62, i / 8); if (vis(az)) { const z = sf(az, 46); L.push([z[0], z[1]]); } } if (L.length > 1) line(c, L, dk(T.c, 0.35), 0.9); }
      if (T.lam) { for (let h = 34; h < 63; h += 4.4) hb(h, dk(T.c, 0.42), 0.9); for (let i = 0; i < 14; i++) vl(i / 14 * TAU, 33, 62, dk(T.c, 0.36), 0.7); }
      if (T.plate) { const ac = T.acc || lt(T.c, 0.4), gm = T.gem || '#3E6FE0'; if (!T.lam) { [-1, 1].forEach(q => { const L = [[0.05, 51], [0.3, 49.4], [0.62, 50.4], [0.95, 54]].filter(z => vis(z[0] * q)).map(z => sf(z[0] * q, z[1])); if (L.length > 1) line(c, L, dk(T.c, 0.34), 1.1); }); vl(0, 49, 43, dk(T.c, 0.3), 0.9); vl(PI, 62, 44, dk(T.c, 0.3), 1); } hb(63.6, ac, 1.6); poly([[-0.24, 57], [0, 61], [0.24, 57], [0, 51.5]], ac); poly([[-0.15, 57], [0, 59.4], [0.15, 57], [0, 53.4]], gm); }
      if (T.belt) { hb(41, dk(T.belt, 0.45), 5); hb(41, T.belt, 3.4); if (T.acc) dot(0, 41, 2.1, T.acc); }
      if (T.hem) hb(34.8 - ext, T.hem, 2.2);
      c.restore();
      if (T.cape) { const A = []; for (let i = 0; i <= 14; i++) { const al = -PI / 2 + PI * i / 14, z = sf(al - yaw, 54.5); const o = P(J.up(0, 54.5, 0)); A.push([o.x + (z[0] - o.x) * 1.34, z[1] + 1.2 * Math.cos(al) + (p.lag || 0) * 0.3]); } const n1 = rp(68.6, 7.4, 5.4, 1), n0 = rp(68.6, 7.4, 5.4, -1); capeF = () => { const pt2 = () => { c.beginPath(); c.moveTo(n0[0], n0[1]); c.quadraticCurveTo(lp(n0[0], A[0][0], 0.8), n0[1] + 3, A[0][0], A[0][1]); A.forEach(z => c.lineTo(z[0], z[1])); const l = A[14]; c.quadraticCurveTo(lp(n1[0], l[0], 0.8), n1[1] + 3, n1[0], n1[1]); c.closePath(); }; pt2(); c.strokeStyle = dk(T.c, 0.62); c.lineWidth = OL * 2; c.stroke(); c.fillStyle = lt(T.c, 0.08); c.fill(); line(c, A, T.trim, 1.7); if (FR) { const z = sf(0, 66.5); if (vis(0)) { c.fillStyle = T.trim; c.beginPath(); c.arc(z[0], z[1], 1.9, 0, TAU); c.fill(); } } }; }
      if (T.collar || T.hood || T.scarf || T.cape) { const z = P(J.up(0, 68.2, 0)), w = wd(7.8, 6.4), col = T.scarf || (T.hood ? dk(T.c, 0.1) : T.c), hk = T.hood ? 3.2 : 2.2; const L = []; for (let i = 0; i <= 10; i++) { const al = PI * i / 10; L.push({ x: z.x - w * Math.cos(al), y: z.y - 1.5 + 2.6 * Math.sin(al) * (C > -0.2 ? 1 : 0.6), r: hk * (T.hood && C < 0 ? 1.25 : 1) }); } collarF = () => { tube(c, dense(L), col, OL * 0.8); if (T.hood && FR) [-0.2, 0.2].forEach(az => { if (vis(az)) { const a = sf(az, 65), b = sf(az, 57); line(c, [[a[0], a[1]], [a[0] + (p.lag || 0) * 0.3, lp(a[1], b[1], 0.5)], [b[0] + (p.lag || 0) * 0.6, b[1]]], '#F6F0FF', 1); } }); if (T.hood && C < -0.2) { const o = P(J.up(0, 62, -8)); c.save(); { const W2 = wd(9.6, 5.4), hp = () => { c.beginPath(); c.moveTo(o.x - W2, o.y - 7); c.bezierCurveTo(o.x - W2 - 1, o.y + 3, o.x - 3.4, o.y + 9.5, o.x, o.y + 9.5); c.bezierCurveTo(o.x + 3.4, o.y + 9.5, o.x + W2 + 1, o.y + 3, o.x + W2, o.y - 7); c.closePath(); }; hp(); c.strokeStyle = dk(T.c, 0.62); c.lineWidth = OL * 2; c.stroke(); c.fillStyle = T.c; c.fill(); line(c, [[o.x - W2 * 0.55, o.y - 4], [o.x, o.y + 4], [o.x + W2 * 0.55, o.y - 4]], dk(T.c, 0.35), 0.9); tube(c, dense(L), col, OL * 0.8); } c.restore(); } if (T.scarf && vis(0)) { const o = sf(0, 64.5); tube(c, dense([{ x: o[0] - 0.4, y: o[1], r: 1.7 }, { x: o[0] - 2.6, y: o[1] + 4.6, r: 1.5 }]), col, OL * 0.6); tube(c, dense([{ x: o[0] + 0.4, y: o[1], r: 1.7 }, { x: o[0] + 2.6, y: o[1] + 4, r: 1.5 }]), col, OL * 0.6); } }; }
    };
    const helm = () => { const hm = gear.hm, h = P(J.head), V = helmView(hm, Math.abs(Math.atan2(S, C))); c.save(); c.translate(h.x, h.y); c.rotate(R((p.lean + (p.nod || 0)) * S + (p.tilt || 0) * C) * 0.9); if (S < -0.02) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      if (C < -0.3 && !hm.open) { const nc = (look.topX && look.topX.c) || '#4A5064'; c.globalAlpha = cl((-C - 0.3) / 0.3, 0, 1); c.fillStyle = dk(nc, 0.62); c.beginPath(); c.ellipse(0, 13, 11, 10.5, 0, 0, TAU); c.fill(); c.strokeStyle = dk(nc, 0.35); c.lineWidth = 1; for (const q of [-7, -3.5, 0, 3.5, 7]) { c.beginPath(); c.moveTo(q, 6); c.lineTo(q * 0.95, 22); c.stroke(); } c.globalAlpha = 1; }
      c.drawImage(V, -HX, -HT, HX * 2, HT + HB); c.restore(); };
    const cloak = () => { const K = gear.cloak, lg = p.lag || 0, wk = (p.legs[0].h - p.legs[1].h) / 50, spd = cl(p.lean / 7, 0, 1.4), back = 6 + 9 * spd + 1.5 * Math.sin((opt.now || 0) / 420), rows = [[66.5, 10.5, 5.2], [58, 13.5, 8.4], [40, 15.5, 9.5 + back * 0.35], [22, 17.5, 10 + back * 0.8], [9 + 4 * spd, 19, 10.5 + back]], Lf = [], Rt = [], md = [];
      rows.forEach(([h, a, bk], i) => { const sw = (lg * 0.8 + wk * 2) * i * 0.35, l = P(J.up(-a + sw, h, -bk)), r2 = P(J.up(a + sw, h, -bk)), m = P(J.up(sw, h, -bk - 3)); const nx = Math.min(l.x, r2.x), xx = Math.max(l.x, r2.x), pad = Math.max(0, 5.5 + i * 0.7 - (xx - nx) / 2) ; Lf.push([Math.min(nx, m.x) - pad * 0.7, l.y]); Rt.push([Math.max(xx, m.x) + pad * 0.7, r2.y]); md.push([m.x, m.y]); });
      const pt = () => { c.beginPath(); curve(c, Lf); const n = Lf.length - 1, a = Lf[n], b = Rt[n], w = b[0] - a[0]; for (let i = 1; i <= 4; i++) { const x1 = a[0] + w * i / 4; c.quadraticCurveTo(x1 - w / 8, lp(a[1], b[1], i / 4) + 3, x1, lp(a[1], b[1], i / 4)); } const Q = Rt.slice().reverse(); for (let i = 0; i < Q.length - 1; i++) { const p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(Q.length - 1, i + 2)]; c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]); } c.closePath(); };
      pt(); c.strokeStyle = dk(K.c, 0.68); c.lineWidth = OL * 2; c.stroke(); const x0 = Lf[4][0], x1 = Rt[4][0], g = c.createLinearGradient(x0, 0, x1, 0), inside = C > 0; g.addColorStop(0, dk(K.c, inside ? 0.55 : 0.25)); g.addColorStop(0.3, inside ? dk(K.c, 0.4) : lt(K.c, 0.12)); g.addColorStop(0.62, dk(K.c, inside ? 0.5 : 0.08)); g.addColorStop(1, dk(K.c, 0.55)); c.fillStyle = g; c.fill();
      c.save(); pt(); c.clip(); [0.2, 0.42, 0.64, 0.84].forEach((u, i) => line(c, Lf.map((q, j) => [lp(q[0], Rt[j][0], lp(0.5, u, 0.35 + j * 0.16)), q[1]]).slice(1), i % 2 ? lt(K.c, inside ? 0.02 : 0.22) : dk(K.c, 0.5), i % 2 ? 1.2 : 1.5)); const hem = off => { const n = 4, a = Lf[n], b = Rt[n], w = b[0] - a[0]; c.beginPath(); c.moveTo(a[0], a[1] - off); for (let i = 1; i <= 4; i++) { const x2 = a[0] + w * i / 4; c.quadraticCurveTo(x2 - w / 8, lp(a[1], b[1], i / 4) + 3 - off, x2, lp(a[1], b[1], i / 4) - off); } c.stroke(); }; c.strokeStyle = K.t; c.lineWidth = 2.2; hem(1.6); c.lineWidth = 0.8; hem(4.6); c.restore(); };
    const AR = gear.ar;
    let capeF = null, collarF = null;
    // 뒤 → 앞 차례
    const legO = [0, 1].sort((a, b) => P(J.legs[a].H).d + P(J.legs[a].K).d * 0.3 - P(J.legs[b].H).d - P(J.legs[b].K).d * 0.3), ad = J.arms.map(m => P(m.E).d * 0.6 + P(m.W).d * 0.4 + P(m.S).d * 0.8), armBk = [0, 1].filter(i => ad[i] < -2.5), armFr = [0, 1].filter(i => ad[i] >= -2.5).sort((a, b) => ad[a] - ad[b]);
    const high = i => P(J.arms[i].W).y < P(J.neck).y - 1 || P(J.arms[i].E).y < P(J.neck).y;
    if (wpBack) weapon(); if (gear.cloak && C > -0.12) cloak(); if (!gear.hm || gear.hm.open) drawHead(c, gear.hm ? Object.assign({}, look, { bald: 1 }) : look, J, p, yaw, OL, 'back');
    armBk.forEach(arm); legO.forEach(leg); pelvis(); torso(); armFr.filter(i => !high(i)).forEach(arm); if (gear.cloak && C <= -0.12) cloak(); if (capeF) capeF(); if (collarF && C > -0.3) collarF();
    drawHead(c, gear.hm ? Object.assign({}, look, { bald: gear.hm.open ? 1 : 2 }) : look, J, p, yaw, OL, 'front'); if (gear.hm) helm(); if (collarF && C <= -0.3) collarF(); armFr.filter(high).forEach(arm); if (wpFr) { weapon(); handF(); }
    if (opt.bones) { const b = (q, col) => { c.strokeStyle = col; c.lineWidth = 1.1; c.beginPath(); q.map(P).forEach((z, i) => i ? c.lineTo(z.x, z.y) : c.moveTo(z.x, z.y)); c.stroke(); q.map(P).forEach(z => { c.fillStyle = '#fff'; c.beginPath(); c.arc(z.x, z.y, 1.7, 0, TAU); c.fill(); c.stroke(); }); }; J.legs.forEach((l, i) => b([J.hip, l.H, l.K, l.N, l.T], i ? '#E0344A' : '#1F6FE0')); J.arms.forEach((m, i) => b([J.chest, m.S, m.E, m.W], i ? '#E0344A' : '#1F6FE0')); b([J.hip, J.chest, J.neck, J.head], '#0A8F3C'); }
    c.restore(); return J;
  }
  root.GoFig = { helmView, arMeta, torsoTex, pauld, glowOf, star, TH0, TS, helmBox: [HX, HT, HB], draw, REST, walk, idle, ACT, blend, solve, HAIR, TOP, BOT, B };
})(typeof window !== 'undefined' ? window : globalThis);
