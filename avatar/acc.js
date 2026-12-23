/* GoAcc — 새 아바타의 악세사리(모자·머리띠·안경)와 등 장식(날개·가방). pup.js 가 머리·몸을 그릴 때 부름.
 *  그림 = avatar/pup/ac_*.webp (parts.json 의 ac_*). 안경·마스크는 코드로 그림.
 *  머리 자리표: 원점 = 턱 끝, x 오른쪽, h 위쪽 (머리 그림 점). 방향 vi = 앞 0 · 앞대각 1 · 옆 2 · 뒤대각 3 · 뒤 4 (모두 오른쪽을 봄) */
(function (root) {
  'use strict';
  const PI = Math.PI, D = PI / 180;
  // 방향마다 [칸, 기준점 x, y (그림판), 놓을 자리 x, h, 크기, 기울기°, 뒤집기]
  const HAT = {
    ht2_cap: { im: 'ac_cap', clip: 325, v: [[0, 188, 274, 0, 212, 2.3, 0], [1, 468, 252, -14, 236, 2.35, 2], [2, 785, 240, -22, 248, 2.35, 4], [3, 1104, 254, 32, 232, 2.35, 0], [4, 1422, 256, 0, 215, 2.25, 0]] },
    ht2_beanie: { im: 'ac_beanie', clip: 330, v: [[0, 180, 505, 0, 268, 2.12, 0], [1, 502, 506, -10, 268, 2.12, 13], [2, 822, 518, -18, 256, 2.12, 21], [3, 1116, 548, 34, 236, 2.05, 8], [4, 1422, 560, 0, 222, 2.08, 0]] },
    ht2_wizard: { im: 'ac_wizard', clip: 300, v: [[0, 188, 800, 0, 270, 1.95, 2], [1, 502, 792, -8, 272, 1.95, 11], [2, 812, 782, -8, 274, 1.95, 9], [3, 1120, 794, 34, 262, 1.95, 2], [4, 1422, 794, 0, 258, 1.95, 0]] },
    ht2_crown: { im: 'ac_crown', v: [[0, 192, 203, 0, 340, 1.66, 0], [1, 502, 203, -8, 340, 1.66, 7], [0, 192, 203, -20, 342, 1.66, 3], [1, 502, 203, 36, 336, 1.66, 7], [0, 192, 203, 0, 325, 1.66, 0]] },
    ht2_cat: { im: 'ac_cat', v: [[0, 192, 378, 0, 440, 2.0, 0], [1, 502, 378, -8, 440, 2.0, 0], [2, 806, 385, -28, 432, 2.0, 0], [3, 1108, 378, 38, 436, 2.0, 0, 1], [4, 1418, 378, 0, 416, 2.0, 0]] },
    ht2_phone: { im: 'ac_phone', v: [[0, 193, 613, 0, 450, 1.75, 0], [1, 502, 613, -8, 450, 1.75, 0], [2, 806, 806, -58, 146, 1.62, -3], [3, 1110, 613, 38, 446, 1.75, 0], [0, 193, 613, 0, 430, 1.75, 0]],
      cup: [[[-206, 140, 0.42], [206, 140, 0.42]], [[-176, 142, 0.74], [162, 150, 0.3]], [], [[214, 144, 0.7], [-150, 150, 0.3]], [[-204, 136, 0.42], [204, 136, 0.42]]] }
  };
  const EYE = [[[-81, 137, 1], [80, 137, 1]], [[-38, 138, 1], [114, 138, 0.74]], [[80, 138, 0.62]]];
  const GLASS = { fc2_round: { r: 58, h: 58, w: 9, c: '#C89A3C', f: 'rgba(214,240,255,.24)', rd: 1 }, fc2_horn: { r: 62, h: 46, w: 13, c: '#2A2430', f: 'rgba(220,240,255,.18)' }, fc2_sun: { r: 64, h: 47, w: 9, c: '#15161F', f: 'sun' } };
  function lens(c, x, y, a, b, o) { c.beginPath(); if (o.rd) c.ellipse(x, y, a, b, 0, 0, 7); else { const t = y - b, u = y + b; c.moveTo(x - a, t + 12); c.quadraticCurveTo(x - a, t, x - a + 12, t); c.lineTo(x + a - 12, t); c.quadraticCurveTo(x + a, t, x + a, t + 12); c.bezierCurveTo(x + a * 0.98, u - 14, x + a * 0.7, u, x + a * 0.2, u); c.lineTo(x - a * 0.2, u); c.bezierCurveTo(x - a * 0.7, u, x - a * 0.98, u - 14, x - a, t + 12); } c.closePath(); }
  function face(c, id, vi) {
    if (vi > 2) return; c.lineJoin = c.lineCap = 'round';
    if (id === 'fc2_mask') {
      const P = [[-112, 96, 0, 104, 112, 96, 96, 34, 46, 0, -46, 0, -96, 34], [-92, 96, 66, 104, 142, 98, 134, 34, 88, 0, 6, -2, -60, 34], [10, 94, 118, 108, 162, 78, 150, 30, 112, 2, 62, 0, 22, 26]][vi];
      c.beginPath(); c.moveTo(P[0], -P[1]); c.quadraticCurveTo(P[2], -P[3], P[4], -P[5]); c.quadraticCurveTo(P[4] + (vi === 2 ? 4 : 0), -(P[5] + P[7]) / 2, P[6], -P[7]); c.quadraticCurveTo(P[8] + 14, -P[9] - 6, P[8], -P[9]); c.lineTo(P[10], -P[11]); c.quadraticCurveTo(P[12], -P[13] + 12, P[0], -P[1]); c.closePath();
      c.fillStyle = '#F7FBFF'; c.fill(); c.strokeStyle = '#3A4668'; c.lineWidth = 7; c.stroke(); c.save(); c.clip(); c.fillStyle = 'rgba(120,160,220,.22)'; c.fillRect(-200, -26, 400, 60); c.restore(); c.strokeStyle = '#9DB8E0'; c.lineWidth = 5; [66, 42].forEach(h => { c.beginPath(); c.moveTo(P[0] + (P[6] - P[0]) * 0.14, -h + 2); c.quadraticCurveTo(P[2], -h - 6, P[6] - (P[6] - P[0]) * 0.06, -h); c.stroke(); });
      c.strokeStyle = '#3A4668'; c.lineWidth = 5; const ear = [[[-112, 94, -152, 120], [112, 94, 152, 120]], [[-92, 94, -140, 118]], [[10, 92, -42, 122]]][vi]; ear.forEach(e => { c.beginPath(); c.moveTo(e[0], -e[1]); c.lineTo(e[2], -e[3]); c.stroke(); }); return;
    }
    const o = GLASS[id]; if (!o) return; const E = EYE[vi]; c.strokeStyle = o.c; c.lineWidth = o.w * 0.8;
    // 다리 · 콧대
    if (vi === 2) { c.beginPath(); c.moveTo(80 - o.r * 0.6, -146); c.lineTo(-34, -152); c.stroke(); } else { c.beginPath(); c.moveTo(E[0][0] + o.r * E[0][2] - 4, -142); c.quadraticCurveTo((E[0][0] + E[1][0]) / 2 + 4, -152, E[1][0] - o.r * E[1][2] + 4, -142); c.stroke(); c.beginPath(); c.moveTo(E[0][0] - o.r, -146); c.lineTo(vi ? -138 : -150, -150); c.stroke(); if (!vi) { c.beginPath(); c.moveTo(E[1][0] + o.r, -146); c.lineTo(150, -150); c.stroke(); } }
    c.lineWidth = o.w; E.forEach(e => { const x = e[0], y = -e[1], a = o.r * e[2]; lens(c, x, y, a, o.h, o); if (o.f === 'sun') { const g = c.createLinearGradient(0, y - o.h, 0, y + o.h); g.addColorStop(0, '#14182C'); g.addColorStop(1, '#3E5AA0'); c.fillStyle = g; } else c.fillStyle = o.f; c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,' + (o.f === 'sun' ? 0.3 : 0.42) + ')'; c.beginPath(); c.moveTo(x - a * 0.5, y - o.h); c.lineTo(x - a * 0.12, y - o.h); c.lineTo(x - a * 0.62, y + o.h); c.lineTo(x - a, y + o.h); c.fill(); c.restore(); lens(c, x, y, a, o.h, o); c.stroke(); });
  }
  const cellAt = (c, q, x, y, px, h, k, r, fl) => { c.save(); c.translate(px, -h); if (r) c.rotate(r * D); c.scale((fl ? -1 : 1) * k / 2, k / 2); c.drawImage(q.c, q.x - x * 2, q.y - y * 2, q.w, q.h); c.restore(); };
  // 모자 (머리 자리표). U = GoPup 의 item·cell
  function hat(c, id, vi, U) { const o = HAT[id]; if (!o) return; const e = U.item(o.im); if (!e) return; const v = o.v[vi], q = U.cell(e, v[0]); if (o.cup) { const p = U.cell(e, 4); o.cup[vi].forEach(u => { c.save(); c.translate(u[0], -u[1]); c.scale(u[2], 1); cellAt(c, p, 806, 806, 0, 0, 1.5, 0, 0); c.restore(); }); } cellAt(c, q, v[1], v[2], v[3], v[4], v[5], v[6], v[7]); }
  const hatClip = id => (HAT[id] || {}).clip || 0;
  /* ── 등 ── w = {c, X, J, C, S, vi, p, U, bodyF, fr(앞쪽 = 몸 위에 그림)} */
  const WING = { bk2_angel: { im: 'ac_angel', a: [82, 606], k: 0.1, h: 49 }, bk2_fairy: { im: 'ac_fairy', a: [608, 536], k: 0.102, h: 46, al: 0.9 }, bk2_dragon: { im: 'ac_dragon', a: [1042, 628], k: 0.098, h: 48 } };
  // 가방: 칸(뒤·뒤대각·옆) 기준점 = 가운데(옆은 등에 닿는 오른쪽 끝)
  const BAG = { bk2_bag: { im: 'ac_bag', k: 0.118, y: -14, st: '#7A3E22', b: [[504, 166], [806, 166], [1184, 166]] }, bk2_jet: { im: 'ac_jet', k: 0.125, y: -15, st: '#C8442E', b: [[504, 436], [808, 436], [1184, 436]] }, bk2_guitar: { im: 'ac_guitar', k: 0.165, y: -15, r: 24, one: 1, st: '#5A3A24', b: [[504, 740], [800, 740], [1164, 740]] } };
  function back(id, w) {
    const { c, X, J, C, S, vi, p, U, fr } = w, W = WING[id];
    if (W) { const e = U.item(W.im); if (!e) return; const q = U.cell(e, 0), fl = (p.breath || 0) * 5 - (p.lag || 0) * 5, sw = (34 - 20 * Math.abs(2 * C * S) + fl) * D;
      [-1, 1].forEach(sg => { const front = C < -0.3 || (Math.abs(C) <= 0.3 && sg < 0); if (front !== !!fr) return; const r = X(J.up(sg * 2.2, W.h, -6.5)), ux = sg * Math.cos(sw) * C - Math.sin(sw) * S, uy = (-Math.sin(sw) * C - sg * Math.cos(sw) * S) * 0.12; c.save(); if (W.al) c.globalAlpha = W.al; c.translate(r[0], r[1]); c.rotate(-J.le * S * 0.3 + (Math.abs(C) <= 0.3 ? sg * 0.12 : 0)); const x = Math.abs(ux) < 0.2 ? 0.2 * (ux < 0 ? -1 : 1) : ux; c.transform(x * W.k / 2, uy * W.k / 2, 0, W.k / 2, 0, 0); c.rotate(-fl * 0.8 * D); c.drawImage(q.c, q.x - W.a[0] * 2, q.y - W.a[1] * 2, q.w, q.h); c.restore(); }); return; }
    const B = BAG[id]; if (!B || (vi > 2) !== !!fr) return; const e = U.item(B.im); if (!e) return; const n = [0, 1, 2, 1, 0][vi], q = U.cell(e, n), a = B.b[n], at = [[0, 0], [-7, 0], [-6.5, 0], [-2.5, 0], [0, 0]][vi], k = B.k / 2;
    w.bodyF(() => { c.translate(at[0], B.y + (p.lag || 0) * 0.25); if (B.r) c.rotate((vi === 2 ? -8 : vi === 0 ? -B.r : B.r * (vi === 4 ? 1 : 0.35)) * D); c.scale((vi === 1 ? -1 : 1) * k, k); c.drawImage(q.c, q.x - a[0] * 2, q.y - a[1] * 2, q.w, q.h); });
  }
  // 앞에서 보이는 어깨끈
  function strap(id, w) {
    const B = BAG[id], { c, vi } = w; if (!B || vi > 1) return; const dx = vi ? 1.6 : 0, ln = (a, b, d, e, f, g) => { c.lineCap = 'butt'; [['#2A1A1E', 3.3], [B.st, 2.5]].forEach(([s, z]) => { c.strokeStyle = s; c.lineWidth = z; c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(d, e, f, g); c.stroke(); }); };
    w.bodyF(() => { if (B.one) { ln(-8.4 + dx, -28, -1, -17, 9 + dx * 0.4, -5); return; } ln(-7.6 + dx * 0.6, -28.6, -7.4 + dx * 0.4, -18, -10.2 + dx * 0.2, -8.5); ln(7.6 + dx * 0.5, -28.6, 7.6 + dx * 0.8, -18, 10 + dx * 0.4, -8.5); });
  }
  /* ── RPG 망토 (시즌 2 · 등 자리) ── K = { c: 바탕, t: 테두리 } · 앞을 보면 몸 뒤, 뒤를 보면 몸 위에 그림 */
  const mixC = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
  function cloak(w) {
    const { c, X, J, C, S, p, K, sho } = w, lg = p.lag || 0, L = p.legs || [{ h: 0 }, { h: 0 }], wk = (L[0].h - L[1].h) / 50, run = Math.max(0, Math.min(1.4, (p.lean || 0) / 7)), bk = 3.5 + 7 * run;
    const rows = [[sho + 0.5, 8.2, 4.4], [sho - 5, 11.6, 6.4], [sho * 0.62, 13.6, 7.4 + bk * 0.35], [sho * 0.36, 15.4, 8 + bk * 0.75], [9 + 3 * run, 17, 8.4 + bk]], A = [], Z = [];
    rows.forEach(([h, a, z], i) => { const sw = (lg * 0.6 + wk * 1.6) * i * 0.35, l = X(J.up(-a + sw, h, -z)), r = X(J.up(a + sw, h, -z)), m = X(J.up(sw, h, -z - 2.5)), n = Math.min(l[0], r[0]), x = Math.max(l[0], r[0]), pad = Math.max(0, 3.4 + i * 0.9 - (x - n) / 2); A.push([Math.min(n, m[0]) - pad * 0.7, l[1]]); Z.push([Math.max(x, m[0]) + pad * 0.7, r[1]]); });
    const cv = Q => { for (let i = 0; i < Q.length - 1; i++) { const a = Q[Math.max(0, i - 1)], b = Q[i], d = Q[i + 1], e = Q[Math.min(Q.length - 1, i + 2)]; c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); } };
    const N = 4, a = A[N], b = Z[N], W = b[0] - a[0], hem = o => { for (let i = 1; i <= 4; i++) { const x = a[0] + W * i / 4, y = a[1] + (b[1] - a[1]) * i / 4 - o; c.quadraticCurveTo(x - W / 8, y + 2.4, x, y); } };
    const path = () => { c.beginPath(); c.moveTo(A[0][0], A[0][1]); cv(A); hem(0); cv(Z.slice().reverse()); c.closePath(); };
    c.save(); c.lineJoin = c.lineCap = 'round'; path(); c.strokeStyle = mixC(K.c, -0.72); c.lineWidth = 1.7; c.stroke(); const inn = C > 0.05, g = c.createLinearGradient(a[0], 0, b[0], 0); g.addColorStop(0, mixC(K.c, inn ? -0.5 : -0.22)); g.addColorStop(0.32, mixC(K.c, inn ? -0.34 : 0.12)); g.addColorStop(0.65, mixC(K.c, inn ? -0.44 : -0.06)); g.addColorStop(1, mixC(K.c, -0.48)); c.fillStyle = g; c.fill(); path(); c.clip();
    [0.2, 0.42, 0.64, 0.84].forEach((u, i) => { c.beginPath(); A.forEach((q, j) => { if (!j) return; const k = 0.5 + (u - 0.5) * (0.35 + j * 0.16), x = q[0] + (Z[j][0] - q[0]) * k; j === 1 ? c.moveTo(x, q[1]) : c.lineTo(x, q[1]); }); c.strokeStyle = mixC(K.c, i % 2 ? (inn ? -0.2 : 0.2) : -0.5); c.lineWidth = i % 2 ? 0.9 : 1.1; c.stroke(); });
    c.strokeStyle = K.t; [[1.4, 1.8], [4, 0.7]].forEach(([o, l]) => { c.lineWidth = l; c.beginPath(); c.moveTo(a[0], a[1] - o); hem(o); c.stroke(); }); c.restore();
  }
  // 앞에서 보이는 목 여밈: 어깨를 두르는 깃 + 단추
  function clasp(w) { const { c, bodyF, K, vi } = w; if (vi > 1) return; bodyF(() => { const d = vi ? 1.4 : 0; c.lineCap = 'round'; [[mixC(K.c, -0.72), 4.4], [K.c, 3], [K.t, 0.8]].forEach(([s, l], i) => { c.strokeStyle = s; c.lineWidth = l; c.beginPath(); c.moveTo(-9.6 + d * 0.5, -27.4 + (i === 2 ? 1.3 : 0)); c.quadraticCurveTo(d, -20.6 + (i === 2 ? 1.2 : 0), 9.6 + d * 0.5, -27.4 + (i === 2 ? 1.3 : 0)); c.stroke(); }); c.fillStyle = K.t; c.strokeStyle = mixC(K.c, -0.72); c.lineWidth = 0.8; c.beginPath(); c.arc(d, -23.4, 2, 0, 7); c.fill(); c.stroke(); }); }
  // 작은 그림 칸에 모자·날개가 잘리지 않게 줄이는 비율 (full = 온몸 칸)
  const fit = (L, full, helm) => Math.min(!helm && HAT[L.hat] ? (/cat|phone/.test(L.hat) ? 0.96 : 0.92) : 1, full && WING[L.back] ? 0.83 : 1);
  root.GoAcc = { fit, hat, hatClip, face, back, strap, cloak, clasp, HAT, WING, BAG };
})(window);
