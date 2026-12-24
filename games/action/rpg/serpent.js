/* 뱀 몸 뼈대 (이무기): 그림 한 장을 넘기는 대신, 등뼈 곡선을 따라 비늘 그림을 이어 붙여 매 프레임 새로 그림
 *  - 좌표 = 원본 그림 픽셀(기본 자세 폭 약 1000) · x 오른쪽 · y 화면 앞쪽 · z 위 · 몸 길이는 늘 같음(목을 뻗으면 똬리가 풀려 나감)
 *  - 그림 4장 (img/v79): sp_body(비늘, 도는 각도 13줄) · sp_mane(갈기) · sp_fin(등지느러미) · sp_head(머리 8장 × 보통·붉은 뿔)
 *  - 쓰는 법: const s = GoSerpent.make(img79); s.step(now, { k: 자세, ... }); s.draw(c, 배율, 밝기 더하기 0~1) */
window.GoSerpent = (() => {
  const SC = 0.55 /* 그림 파일 배율 */, RS = 0.43 /* 몸을 그려 두는 칸 배율 = 게임 화면 크기 */, LEN = 2950, DS = 14, CY = 0.6, CZ = 0.8, OW = 820, OH = 560, OX = 395, OY = 415, N = 24;
  const sin = Math.sin, cos = Math.cos, hyp = Math.hypot, mix = (a, b, k) => a + (b - a) * k, cl = (x, a, b) => x < a ? a : x > b ? b : x, ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
  const IDLE = [[200, 40, 599], [110, 40, 602], [10, 40, 552], [-55, 40, 410], [-58, 60, 262], [-42, 90, 146], [40, 112, 82], [180, 125, 80], [320, 70, 80], [375, -50, 80], [290, -170, 78], [120, -215, 76],
    [-80, -250, 74], [-270, -300, 70], [-410, -210, 66], [-430, -90, 62], [-310, 0, 58], [-170, -30, 54], [-150, -120, 64], [-210, -170, 130], [-290, -160, 225], [-315, -150, 325], [-260, -150, 415], [-180, -150, 480]];
  const over = (base, from, pts) => base.map((p, i) => i >= from && pts[i - from] ? pts[i - from] : p);
  const neck = pts => over(IDLE, 0, pts);
  const helix = IDLE.map((p, i) => { if (i < 6) return [[230, 40, 790], [135, 35, 795], [30, 30, 762], [-70, 30, 690], [-140, 60, 605], [-165, 115, 540]][i]; const u = (i - 6) / 17, a = 2.15 - u * Math.PI * 4.1; return [cos(a) * (215 - 40 * u), sin(a) * (190 - 40 * u), 490 - 410 * u]; });
  const POSE = {
    idle: { p: IDLE, a: 0, j: 2.6 },
    back: { p: neck([[40, 20, 655], [-60, 10, 680], [-150, 10, 600], [-150, 10, 440], [-75, 40, 275], [-45, 85, 150]]), a: -0.22, j: 1.2 },
    bite: { p: neck([[455, 140, 330], [345, 125, 385], [205, 100, 410], [65, 80, 355], [-22, 70, 245], [-42, 90, 145]]), a: 0.16, j: 7 },
    spit: { p: neck([[330, 90, 500], [235, 80, 525], [115, 65, 510], [5, 50, 420], [-50, 60, 275], [-45, 90, 148]]), a: 0.1, j: 7 },
    rear: { p: neck([[150, 30, 815], [65, 30, 800], [-12, 30, 715], [-38, 30, 550], [-50, 50, 350], [-42, 88, 165]]).map((q, i) => i < 6 ? q : i < 18 ? [q[0] * 0.9, q[1] * 0.92, q[2]] : [q[0], q[1], q[2] * 1.12]), a: -0.42, j: 7 },
    wind: { p: over(neck([[120, 30, 560], [25, 30, 585], [-70, 30, 540], [-115, 35, 410], [-75, 55, 262], [-45, 88, 146]]), 12, [[-110, -262, 74], [-300, -330, 76], [-470, -330, 84], [-620, -262, 100], [-725, -150, 125], [-775, -20, 160], [-770, 100, 195], [-720, 200, 220], [-640, 270, 235], [-550, 310, 245], [-460, 330, 250], [-370, 340, 250]]), a: 0.02, j: 1 },
    whip: { p: over(neck([[150, 20, 650], [55, 20, 665], [-45, 20, 605], [-90, 25, 450], [-70, 50, 275], [-45, 88, 148]]), 12, [[-70, -225, 72], [-215, -190, 72], [-310, -70, 68], [-310, 80, 62], [-220, 210, 58], [-70, 295, 55], [100, 335, 52], [270, 335, 50], [430, 290, 48], [560, 200, 46], [650, 80, 46], [690, -50, 50]]), a: 0.06, j: 6 },
    wrap: { p: over(neck([[170, 30, 620], [78, 30, 635], [-22, 30, 578], [-78, 32, 430], [-65, 55, 268], [-43, 89, 147]]), 12, [[-70, -222, 72], [-205, -180, 72], [-290, -65, 68], [-285, 75, 62], [-190, 195, 58], [-40, 268, 55], [130, 295, 52], [300, 275, 50], [450, 200, 48], [545, 80, 50], [570, -60, 60], [530, -180, 80]]), a: 0.05, j: 4 },
    rise: { p: helix, a: -0.35, j: 6 },
    down: { p: over(neck([[440, 205, 74], [330, 215, 76], [205, 222, 92], [75, 190, 150], [-20, 130, 215], [-48, 92, 150]]), 18, [[-190, -60, 48], [-290, 60, 44], [-420, 120, 42], [-560, 110, 40], [-680, 60, 40], [-780, 0, 40]]), a: 0.16, j: 4.4 }
  };
  /* 동작 = [초, 자세, 용수철 세기 배율] 을 차례로 · 마지막 자세는 k 가 바뀔 때까지 */
  const ACT = {
    idle: [[0, 'idle', 0.62]],
    atk: [[0, 'idle', 1], [0.2, 'back', 1.1], [0.32, 'bite', 1.7], [0.62, 'bite', 1.2], [1.0, 'idle', 0.7]],
    spit: [[0, 'idle', 1], [0.2, 'back', 1.1], [0.34, 'spit', 1.6], [1.15, 'spit', 1], [1.6, 'idle', 0.7]],
    cast: [[0, 'idle', 1], [0.26, 'rear', 1.1], [0.9, 'rear', 0.9], [1.45, 'idle', 0.65]],
    hold: [[0, 'idle', 1], [0.35, 'rear', 1]],
    sweep: [[0, 'idle', 1], [0.2, 'wind', 1.5], [0.27, 'wind', 1.6], [0.45, 'whip', 1.9], [0.62, 'wrap', 1.4], [0.85, 'wrap', 0.9], [1.5, 'idle', 0.6]],
    rise: [[0, 'rear', 1], [0.5, 'rise', 0.7]],
    down: [[0, 'down', 1.15]]
  };
  const DOR = i => i < 1 ? [0, -0.35, 1] : i < 2 ? [-0.1, -0.4, 1] : i < 3 ? [-0.6, -0.65, 0.5] : i < 5 ? [-0.62, -0.85, 0] : i < 6 ? [-0.4, -0.9, 0.25] : i < 7 ? [-0.05, -0.6, 0.75] : i < 18 ? [0, 0, 1] : [-0.5, 0.1, 0.8];
  const DORS = Array.from({ length: N }, (_, i) => DOR(i));
  const tint = (im, col, a) => { const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, k.width, k.height); return k; };
  let ART = null;
  function art(img) {
    if (ART) return ART; const L = ['sp_body', 'sp_mane', 'sp_fin', 'sp_head'].map(n => img(n)); if (!L.every(i => i && i.naturalWidth)) return null;
    const [b, mn, fn, hd] = L; return (ART = { body: [b, tint(b, '#05030C', 0.36)], mane: [mn, tint(mn, '#05030C', 0.3)], fin: [fn, tint(fn, '#05030C', 0.36)], hd });
  }
  function make(img) {
    const P = IDLE.map(p => p.slice()), V = IDLE.map(() => [0, 0, 0]), Q = IDLE.map(p => p.slice());
    const H = { a: 0, va: 0, j: 2.6, sink: 0 }, S = { t: 0, last: 0, k: 'idle', at: 0, ph: 0, sp: [], trail: [], flow: 0, heat: 0 };
    const cv = document.createElement('canvas'); cv.width = OW; cv.height = OH; const x = cv.getContext('2d');
    let SL = [], mouth = null, puff = null;
    const prj = (p) => [p[0], p[1] * CY - p[2] * CZ];
    function sim(dt, o) {
      const t = S.t, A = ACT[S.k] || ACT.idle, el = t - S.at; let i = 0; while (i < A.length - 1 && el >= A[i + 1][0]) i++;
      const a = A[i], b = A[i + 1], u = b ? ss((el - a[0]) / (b[0] - a[0])) : 0, pa = POSE[a[1]], pb = b ? POSE[b[1]] : pa, stiff = b ? mix(a[2], b[2], u) : a[2];
      const calm = S.k === 'idle' ? 1 : S.k === 'down' ? 0.35 : 0.55, mv = o.mv || 0, rage = o.half ? 1.25 : 1, shake = S.k === 'cast' && el > 0.25 && el < 0.95 || S.k === 'hold' ? 1 : S.k === 'spit' && el > 0.3 && el < 1.15 ? 0.7 : 0;
      for (let n = 0; n < N; n++) {
        const q = Q[n], g = pa.p[n], h = pb.p[n], nk = n < 6 ? 1 - n / 6 : 0, tl = n > 17 ? (n - 17) / 6 : 0;
        q[0] = mix(g[0], h[0], u) + calm * (nk * 34 * sin(t * 1.25 * rage - n * 0.5) + (1 - nk) * 11 * sin(t * 1.7 * rage - n * 0.75) + tl * 62 * sin(t * 2.3 * rage - n * 0.5));
        q[1] = mix(g[1], h[1], u) + calm * (12 * sin(t * 1.4 * rage - n * 0.7 + 1) * (1 - nk) + tl * 34 * sin(t * 1.9 - n * 0.5 + 2));
        q[2] = mix(g[2], h[2], u) + calm * (nk * 26 * sin(t * 1.9 * rage - n * 0.55 + 0.6) + tl * 22 * sin(t * 2.6 - n * 0.6));
        if (mv > 0.05 && n > 4) { q[1] += mv * 34 * sin(S.ph * 1.6 - n * 0.95); q[0] += mv * 16 * cos(S.ph * 1.6 - n * 0.95); }
        if (shake && n < 4) { q[0] += shake * (1 - n / 4) * 9 * sin(t * 61 + n); q[2] += shake * (1 - n / 4) * 7 * sin(t * 53 + n * 2); }
        if (o.look && n < 3 && (S.k === 'idle')) q[2] -= o.look * 46 * (1 - n / 3);
        const w = mix(19, 11.5, n / N) * stiff * rage, z = 2 * (n < 6 ? 0.62 : 0.74) * w, p = P[n], v = V[n];
        for (let d = 0; d < 3; d++) { v[d] += ((q[d] - p[d]) * w * w - v[d] * z) * dt; p[d] += v[d] * dt; }
      }
      const ha = mix(pa.a, pb.a, u) + calm * 0.07 * sin(t * 1.9 * rage - 0.9) + (o.look || 0) * 0.16 * (S.k === 'idle' ? 1 : 0.4) + shake * 0.035 * sin(t * 70) + cl(-V[0][2] * 0.00022, -0.2, 0.2);
      H.va += ((ha - H.a) * 420 - H.va * 27) * dt; H.a += H.va * dt;
      const jj = mix(pa.j, pb.j, u) + (S.k === 'idle' ? 1.3 * sin(t * 1.9 * rage + 0.5) : 0) + (shake ? 0.6 * sin(t * 45) : 0); H.j += (jj - H.j) * (1 - Math.exp(-dt * 26));
      const sk = o.sink || 0; H.sink += (sk - H.sink) * (1 - Math.exp(-dt * 60));
    }
    function build() {   // 등뼈 곡선 → 같은 간격 마디
      const pts = [], T = 9; for (let n = 0; n < N - 1; n++) { const a = P[Math.max(0, n - 1)], b = P[n], c = P[n + 1], d = P[Math.min(N - 1, n + 2)], e = DORS[n], f = DORS[n + 1];
        for (let k = 0; k < T; k++) { const u = k / T, u2 = u * u, u3 = u2 * u, w0 = -0.5 * u3 + u2 - 0.5 * u, w1 = 1.5 * u3 - 2.5 * u2 + 1, w2 = -1.5 * u3 + 2 * u2 + 0.5 * u, w3 = 0.5 * u3 - 0.5 * u2;
          pts.push([w0 * a[0] + w1 * b[0] + w2 * c[0] + w3 * d[0], w0 * a[1] + w1 * b[1] + w2 * c[1] + w3 * d[1], w0 * a[2] + w1 * b[2] + w2 * c[2] + w3 * d[2], mix(e[0], f[0], u), mix(e[1], f[1], u), mix(e[2], f[2], u)]); } }
      SL = []; let s = 0, nx = 0; const t = S.t;
      for (let i = 0; i < pts.length - 1 && nx < LEN; i++) { const a = pts[i], b = pts[i + 1], l = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-6;
        while (nx <= s + l && nx < LEN) { const u = (nx - s) / l, q = nx / LEN, tp = q < 0.5 ? 1 : Math.pow(1 - (q - 0.5) / 0.5, 0.72);
          const nk = q < 0.24 ? mix(0.92, 1, q / 0.24) : 1, r = Math.max(3, 80 * tp * nk * (1 + 0.04 * sin(nx * 0.011 - t * 3.1)));
          let X = mix(a[0], b[0], u), Y = mix(a[1], b[1], u), Z = Math.max(r * 0.92, mix(a[2], b[2], u) - (1 - tp) * 0);
          SL.push({ s: nx, r, X, Y, Z, tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l, tz: (b[2] - a[2]) / l, dx: mix(a[3], b[3], u), dy: mix(a[4], b[4], u), dz: mix(a[5], b[5], u) }); nx += DS; }
        s += l; }
      const M = SL.length; let lx = 1, ly = 0;
      for (let i = 0; i < M; i++) { const q = SL[i], sk = H.sink; if (sk > 0.001) { const dl = cl(sk * 1.9 - (1 - i / M) * 0.9, 0, 1); q.Z -= dl * (q.Z + q.r * 1.1); q.wet = 1; }   // 잠수: 꼬리·똬리부터 가라앉고 머리가 마지막
        q.x = q.X; q.y = q.Y * CY - q.Z * CZ; q.d = q.Y * 0.8 + q.Z * 0.6; }
      for (let i = 0; i < M; i++) { const q = SL[i], a = SL[Math.max(0, i - 1)], b = SL[Math.min(M - 1, i + 1)]; let ux = b.x - a.x, uy = b.y - a.y; const l = hyp(ux, uy), full = (b.s - a.s) || 1; q.f = l / full; const ox = lx, oy = ly;
        if (l > 1) { ux /= l; uy /= l; const k = cl(q.f * 3, 0.12, 1); lx = mix(lx, ux, k); ly = mix(ly, uy, k); const m = hyp(lx, ly) || 1; lx /= m; ly /= m; } q.ux = lx; q.uy = ly; q.b = i ? Math.min(1, Math.abs(Math.atan2(ox * ly - oy * lx, ox * lx + oy * ly))) : 0;
        let d = q.dx * q.tx + q.dy * q.ty + q.dz * q.tz, dx = q.dx - d * q.tx, dy = q.dy - d * q.ty, dz = q.dz - d * q.tz; const m = hyp(dx, dy, dz) || 1; dx /= m; dy /= m; dz /= m;
        q.c = dy * 0.8 + dz * 0.6; q.p = dx * ly - (dy * CY - dz * CZ) * lx; }
    }
    const vis = q => q.Z > -q.r * 0.75;
    function slice(c, A, q, TL) {
      const back = q.d < -70 ? 1 : 0, row = cl(Math.round(Math.acos(cl(q.c, -1, 1)) * 180 / Math.PI / 15), 0, 12), ps = q.p < 0 ? -1 : 1, k = q.r / 80;
      const len = Math.max(DS * q.f, 3) + 8 + Math.min(q.b * 2.1, 0.8) * q.r, sw = Math.min(26, (DS + 8 + q.b * q.r * 1.2) * SC), sx = ((q.s * SC) % TL + TL) % TL;
      const wet = H.sink > 0.001; if (wet) { c.setTransform(RS, 0, 0, RS, OX, OY); c.save(); c.beginPath(); c.rect(q.x - 400, q.Y * CY - 1500, 800, 1500 + q.r * 0.25); c.clip(); }
      c.setTransform(q.ux * RS, q.uy * RS, -q.uy * RS, q.ux * RS, OX + q.x * RS, OY + q.y * RS); if (ps < 0) c.scale(1, -1);
      const fin = () => { const h0 = Math.abs(q.p); if (h0 < 0.12 || q.s < 30) return; const mn = q.s < 420, im = (mn ? A.mane : A.fin)[back], W = im.width, x0 = mn ? q.s * SC * 0.92 : (q.s * SC) % W, fh = mn ? 104 : 68 * Math.max(0.35, k), lf = len + Math.min(q.b, 0.5) * fh * 1.1; if (x0 + 6 > W) return;
        c.drawImage(im, x0, 0, Math.min(DS * SC + 2, W - x0), im.height - 5, -lf / 2, -q.r * h0 - fh * h0 + (mn ? 26 : 9) * h0, lf, fh * h0); };
      if (q.c <= 0.02 || q.s < 420) fin();
      const im = back ? A.body[1] : A.body[0]; let w1 = Math.min(sw, TL - sx); c.drawImage(im, sx, row * 96, w1, 94, -len / 2, -q.r * 1.07, len * w1 / sw + 0.5, q.r * 2.14); if (w1 < sw) c.drawImage(im, 0, row * 96, sw - w1, 94, -len / 2 + len * w1 / sw, -q.r * 1.07, len * (1 - w1 / sw), q.r * 2.14);
      if (q.c > 0.02 && q.s >= 420) fin();
      if (wet) c.restore();
    }
    function bolt(c, a, b, w, col) { const n = Math.max(3, Math.round(hyp(b[0] - a[0], b[1] - a[1]) / 22)), pts = [a]; for (let i = 1; i < n; i++) { const u = i / n; pts.push([mix(a[0], b[0], u) + (Math.random() - 0.5) * 34, mix(a[1], b[1], u) + (Math.random() - 0.5) * 34]); } pts.push(b);
      c.lineJoin = 'miter'; [[w * 3.2, col, 0.45], [w, '#F6EEFF', 1]].forEach(([lw, k, al]) => { c.globalAlpha = al; c.strokeStyle = k; c.lineWidth = lw; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }); c.globalAlpha = 1; }
    function step(now, o) {
      now /= 1000; let dt = now - S.last; S.last = now; if (!(dt >= 0) || dt > 0.25) dt = 0.016; o = o || {}; S.adt = (S.adt || 0.016) * 0.95 + dt * 0.05;
      if (o.k !== S.k0 || (o.n != null && o.n !== S.n0)) { if (o.k && o.k !== 'idle') { S.k = o.k; S.at = S.t; } else if (S.k === 'down' || S.k === 'rise' || S.k === 'hold') { S.k = 'idle'; S.at = S.t; } S.k0 = o.k; S.n0 = o.n; }
      const A = ACT[S.k]; if (S.k !== 'idle' && S.k !== 'down' && S.k !== 'rise' && S.k !== 'hold' && S.t - S.at > A[A.length - 1][0]) { S.k = 'idle'; S.at = S.t; }
      if (o.hit) { V[0][0] -= 900; V[0][2] += 420; V[1][0] -= 760; V[2][0] -= 460; V[3][0] -= 200; H.va -= 7; H.j = 6; }
      S.ph += dt * (o.mv || 0) * 3.4; const n = Math.max(1, Math.ceil(dt / 0.008)); for (let i = 0; i < n; i++) { S.t += dt / n; sim(dt / n, o); }
      S.heat += (((o.half ? 0.07 + 0.05 * sin(S.t * 3) : 0) + (S.k === 'cast' || S.k === 'hold' ? 0.06 : 0)) - S.heat) * (1 - Math.exp(-dt * 6)); S.o = o; build();
      /* 튀는 물방울·연기 */
      if (!mouth) return;
      const add = p => { if (S.sp.length < 90) S.sp.push(p); }, el = S.t - S.at;
      if (S.k === 'sweep' && el > 0.26 && el < 0.7) { for (let i = 0; i < 4; i++) { const q = SL[Math.floor(SL.length * (0.68 + Math.random() * 0.31))]; if (q) add({ x: q.x, y: q.y + q.r * 0.5, vx: 260 * Math.random() + 60, vy: -120 - Math.random() * 300, g: 900, l: 0.5, t: 0, r: 5 + Math.random() * 9, c: Math.random() < 0.3 ? '#8FA6B8' : '#120C1E' }); } S.trail.push({ t: S.t, a: SL.filter((q, i) => i > SL.length * 0.66 && i % 5 === 0).map(q => [q.x, q.y, q.r]) }); }
      S.trail = S.trail.filter(q => S.t - q.t < 0.2);
      if (Math.random() < dt * (S.k === 'idle' ? 22 : 34)) add({ x: mouth[0] + 60, y: mouth[1] - 10, vx: 40 + Math.random() * 40, vy: -40 - Math.random() * 50, g: -30, l: 1.1, t: 0, r: 14 + Math.random() * 14, sm: 1 });
      if (S.k === 'spit' && el > 0.32 && el < 1.15 || S.k === 'atk' && el > 0.3 && el < 0.5) for (let i = 0; i < 3; i++) add({ x: mouth[0] + 30, y: mouth[1] + Math.random() * 20 - 10, vx: 520 + Math.random() * 380, vy: -110 + Math.random() * 260, g: 420, l: 0.5, t: 0, r: 6 + Math.random() * 11, c: Math.random() < 0.25 ? '#7F7F9E' : '#140C22' });
      if (Math.random() < dt * 5) add({ x: mouth[0] - 10 + Math.random() * 40, y: mouth[1] + 78, vx: 0, vy: 20, g: 700, l: 0.6, t: 0, r: 4 + Math.random() * 3, c: '#1B3038' });
      S.sp = S.sp.filter(p => { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t < p.l; });
    }
    function paint() {
      const A = art(img); if (!A) return false; if (!puff) { puff = document.createElement('canvas'); puff.width = puff.height = 32; const z = puff.getContext('2d'), g = z.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, 'rgba(98,44,158,.95)'); g.addColorStop(0.5, 'rgba(58,22,104,.6)'); g.addColorStop(1, 'rgba(40,14,80,0)'); z.fillStyle = g; z.fillRect(0, 0, 32, 32); }
      const c = x, TL = Math.floor(A.body[0].width), o = S.o || {}, sk = H.sink;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(S.bx || 0, S.by || 0, S.bw || OW, S.bh || OH); c.globalAlpha = 1;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const inc = (X, Y, m) => { if (X - m < x0) x0 = X - m; if (X + m > x1) x1 = X + m; if (Y - m < y0) y0 = Y - m; if (Y + m > y1) y1 = Y + m; };   // 실제로 그린 칸만 지우고 옮김 (렉 줄이기)
      SL.forEach((q, i) => { if (i % 4 === 0) { inc(q.x, q.y, q.r + (q.s < 420 ? 130 : 60)); inc(q.X, q.Y * CY, q.r); } }); if (SL[0]) inc(SL[0].x + 90, SL[0].y, 290); S.sp.forEach(q => inc(q.x, q.y, 40)); if (sk > 0.01) { inc(-600, -260, 0); inc(540, 190, 0); }
      S.bx = Math.floor(cl(OX + x0 * RS, 0, OW)); S.by = Math.floor(cl(OY + y0 * RS, 0, OH)); S.bw = Math.ceil(cl(OX + x1 * RS, 0, OW)) - S.bx; S.bh = Math.ceil(cl(OY + y1 * RS, 0, OH)) - S.by; c.globalCompositeOperation = 'source-over'; const base = () => c.setTransform(RS, 0, 0, RS, OX, OY); base();
      // 땅 그림자 (몸 마디마다)
      c.fillStyle = 'rgba(4,2,12,' + (0.42 * (1 - sk)) + ')'; c.beginPath(); SL.forEach((q, i) => { if (i % 3) return; const h = cl(1 - (q.Z - q.r) / 900, 0.3, 1), r = q.r * 1.12 * h; c.moveTo(q.X + r + 8, q.Y * CY + 6); c.ellipse(q.X + 8, q.Y * CY + 6, r, r * 0.55, 0, 0, 7); }); c.fill('nonzero');
      if (sk > 0.01) { const g = Math.min(1, sk * 3); for (let i = 0; i < 5; i++) { c.globalAlpha = g * (i ? 1 : 0.9); c.strokeStyle = i % 2 ? '#B48AFF' : '#5A34A8'; c.lineWidth = i ? 5 : 0; const r = (1 - i * 0.19) * (1 + 0.02 * sin(S.t * 6 + i)); c.beginPath(); c.ellipse(-30, -40, 560 * r * g, 215 * r * g, 0, 0, 7); if (!i) { c.fillStyle = '#0B0618'; c.fill(); } else c.stroke(); } c.globalAlpha = 1; }
      const L = SL.filter(vis).sort((a, b) => a.d - b.d); for (const q of L) slice(c, A, q, TL); base();
      if (S.heat > 0.02) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = S.heat; c.fillStyle = '#FF2A1A'; c.fillRect(-OX / RS, -OY / RS, OW / RS, OH / RS); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      if (sk > 0.02 && sk < 0.98) L.forEach((q, i) => { if (i % 4 || q.Z > q.r) return; c.fillStyle = i % 8 ? '#CDB8FF' : '#6A48B0'; c.beginPath(); c.ellipse(q.X + 8 * sin(S.t * 30 + i), q.Y * CY + 3, q.r * 0.9, 9, 0, 0, 7); c.fill(); });
      // 꼬리 휩쓸기 검은 물결
      if (S.trail.length > 1) { for (let i = 1; i < S.trail.length; i++) { const a = S.trail[i - 1], b = S.trail[i], k = 1 - (S.t - b.t) / 0.2, n = Math.min(a.a.length, b.a.length); for (let j = 1; j < n; j++) { const p = a.a[j], q = b.a[j]; c.globalAlpha = 0.5 * k * j / n; c.strokeStyle = j % 3 === 1 ? '#9FB4C8' : '#0E0818'; c.lineWidth = j % 3 === 1 ? 4 : 24; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } } c.globalAlpha = 1; }
      // 머리
      const h = SL[0], fr = cl(Math.round(H.j), 0, 7), W = 209, HH = 231, hs = 1 + (o.half ? 0.04 : 0);
      const sinkH = sk > 0.62 ? (sk - 0.62) / 0.38 : 0;
      if (h && sinkH < 0.95) { c.save(); if (sinkH > 0) { c.beginPath(); c.rect(-900, -1200, 1900, 1200 + h.Y * CY - 20 + 30 * sinkH); c.clip(); }
        c.translate(h.x, h.y); c.rotate(H.a); c.scale(hs, hs); c.drawImage(A.hd, fr * W, o.half ? HH : 0, W, HH, -100, -168, W / SC, HH / SC); c.restore(); }
      const ca = cos(H.a), sa = sin(H.a), mx = 183, my = 82 + (fr > 4 ? 6 : 0); mouth = [h.x + mx * ca - my * sa, h.y + mx * sa + my * ca];
      for (const p of S.sp) { const u = p.t / p.l; c.globalAlpha = p.sm ? 0.55 * Math.min(1, u * 5) * (1 - u) : 1 - u * u; c.fillStyle = p.c; const r = p.sm ? p.r * (1 + u * 1.6) : p.r * (1 - u * 0.4); if (p.sm) c.drawImage(puff, p.x + 14 * sin(p.t * 5 + p.r) - r, p.y - r, r * 2, r * 2); else c.fillRect(p.x - r / 2, p.y - r / 2, r, r); } c.globalAlpha = 1;
      // 빛: 여의주 · 몸 번개
      if (sk < 0.6) { c.globalCompositeOperation = 'lighter'; const pw = S.k === 'cast' || S.k === 'hold' || S.k === 'rise' ? 1 : S.k === 'spit' ? 0.6 : 0.25, R = 70 + 95 * pw + 10 * sin(S.t * 9), g = c.createRadialGradient(mouth[0], mouth[1], 4, mouth[0], mouth[1], R); g.addColorStop(0, `rgba(210,170,255,${0.3 + 0.45 * pw})`); g.addColorStop(1, 'rgba(90,40,200,0)'); c.fillStyle = g; c.fillRect(mouth[0] - R, mouth[1] - R, R * 2, R * 2);
        const nb = pw > 0.9 ? 3 : 1, tick = Math.floor(S.t * 14); if (tick !== S.tick) { S.tick = tick; S.bz = []; for (let i = 0; i < nb; i++) if (Math.random() < (pw > 0.9 ? 0.95 : 0.4)) { const i0 = 10 + Math.floor(Math.random() * SL.length * 0.7); S.bz.push([i0, i0 + 6 + Math.floor(Math.random() * 14), Math.random()]); } }
        (S.bz || []).forEach(([i, j]) => { const a = SL[i], b = SL[Math.min(j, SL.length - 1)]; if (a && b && a.d > -90) bolt(c, [a.x - a.uy * a.r * 0.4, a.y - a.r * 0.4], [b.x, b.y + b.r * 0.4], 4, o.half ? '#FF4A5A' : '#8A4AFF'); }); c.globalCompositeOperation = 'source-over'; }
      return true;
    }
    function draw(c, k, lit) {   // 느린 컴퓨터(1초 45장 아래)는 몸을 두 장면에 한 번만 새로 그림
      if (S.adt > 0.022 && S.skip) S.skip = 0; else { if (!paint()) return false; S.skip = 1; }
      const s = k / RS, put = () => c.drawImage(cv, S.bx, S.by, S.bw, S.bh, (S.bx - OX) * s, (S.by - OY) * s, S.bw * s, S.bh * s); put(); if (lit) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= lit; put(); c.restore(); } return true; }
    return { step, draw, state: S, mouth: () => mouth };
  }
  return { make, ready: img => !!art(img), POSE, ACT };
})();
