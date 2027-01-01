/* 항구 (선생님 12/27 13:17 "바다가 마을의 오른쪽에 있다면 오른쪽에 바다가 보이게 하고 배를 둬서, 그 배를 타면 바닷가 스테이지로")
 *  · 배 위 스테이지로 이어지는 출구가 있는 쪽에 모래톱·바다(강·호수)·나루터·배를 만듦
 *  · map.sea = [{ side 쪽, e 마을이 끝나는 칸, n 바다 너비(칸), c0 물가까지 칸, kind 'sea'|'river', g 출구, c 나루터 가운데 칸 }]
 *  · 출구 g.zone = 배 타는 동그라미 { x, y, rx, ry } (밟으면 넘어감) · g.pos = 배에서 내려 서는 자리 → world.js gateAt / gatePos 가 먼저 봄
 *  · 배 위 스테이지(world.js shipMap)의 동그라미도 같은 zone · pos 를 쓰고, 그리는 것은 draw() 하나
 *  · 땅 종류 pk: 8 모래 · 9 물 · 10 널다리 */
(() => {
  'use strict';
  const TS = 32, V = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }, N = { l: 17, r: 17, u: 14, d: 13 };
  const RIVER = new Set(['k302', 'k217', 'k395', 'k398', 'k399', 'k408', 'k409', 'k416', 'k329', 'k358', 'k389', 'k385', 'k381', 'k405']);   // 강·운하·호수를 지나는 뱃길 (갈대밭 물가)
  const isShip = (D, to) => { const m = D.MAPS.find(q => q.id === to); return !!(m && m.ship); };
  const wave = (s, k) => Math.sin(k * 0.31 + s * 1.7) * 0.9 + Math.sin(k * 0.83 + s * 3.1) * 0.45 + Math.sin(k * 2.1 + s) * 0.15;
  // 마을 땅에서 물 쪽으로 얼마나 나갔는지 (0 = 물가, + = 물속) · 칸 좌표
  const out = (q, x, y) => (q.side === 'l' ? q.e - x : q.side === 'r' ? x - q.e : q.side === 'u' ? q.e - y : y - q.e);
  const deep = (map, x, y) => { let m = -99; map.sea.forEach(q => { const k = q.side === 'l' || q.side === 'r' ? y : x, near = Math.max(0, 1 - Math.abs(k - q.c) / 5); m = Math.max(m, out(q, x, y) - q.c0 - wave(q.s, k) * (1 - near)); }); return m; };
  const inBand = (map, x, y) => map.sea.some(q => out(q, x, y) > 0);

  /* 넓히기 전에: 이 마을에서 물이 있어야 하는 쪽 */
  const sides = (D, gates) => gates.filter(g => isShip(D, g.to));

  /* 다 지은 마을(칸·물건·사람 자리)을 물이 있는 쪽으로 넓히고 옮김 (natcity.js · korvil.js 가 그림을 그리기 전에 부름) */
  function grow(map, D) {
    const gs = sides(D, map.gates); if (map.view) gs.push(map.view); if (!gs.length) return map;
    const has = s => gs.some(g => g.side === s), w0 = map.w, h0 = map.h, m = {}; for (const s in N) m[s] = has(s) ? N[s] : 0;
    widen(map, m); dock(map, D, gs, { l: m.l, r: m.l + w0, u: m.u, d: m.u + h0 }); return map;
  }
  /* 네 쪽에 땅을 m = { l, r, u, d } 칸씩 더하고 모든 자리를 옮김 (natcity.js 의 성 밖 마을도 씀) */
  function widen(map, m) {
    const ox = m.l, oy = m.u, w0 = map.w, h0 = map.h, w = w0 + ox + m.r, h = h0 + oy + m.d;
    const t0 = map.t, p0 = map.pk, t = new Uint8Array(w * h), pk = new Uint8Array(w * h);
    for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) { t[(y + oy) * w + x + ox] = t0[y * w0 + x]; if (p0) pk[(y + oy) * w + x + ox] = p0[y * w0 + x]; }
    Object.assign(map, { t, pk, w, h, mid: map.mid + oy, ox, oy, inner: { x: ox, y: oy, w: w0, h: h0 } });
    map.at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]); map.set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
    const mv = o => { if (o) { o.x += ox; o.y += oy; } }, mp = (o, k = 1) => { if (o) { o[0] += ox * k; o[1] += oy * k; } }, px = o => { if (o) { o.x += ox * TS; o.y += oy * TS; } };
    map.buildings.forEach(b => { mv(b); mv(b.door); }); [map.forge, map.station].forEach(b => { mv(b); if (b && b.nx != null) b.nx += ox; }); (map.props || []).forEach(mv); (map.dgs || []).forEach(mv); (map.plazas || []).forEach(mv); (map.fields || []).forEach(mv); (map.fences || []).forEach(mv);
    [map.trees, map.lamps, map.lots, map.folkAt].forEach(L => (L || []).forEach(q => mp(q))); mp(map.jobAt); mp(map.hellAt); mp(map.fxAt); mp(map.storeAt, TS); mp(map.shopAt, TS); px(map.way); px(map.startL); px(map.startR); (map.army || []).forEach(mv); (map.roads || []).forEach(r => { r.d = r.d.map(([x, y]) => [x + ox, y + oy]); r.pts = r.d; });
    if (map.gStele) { const g = map.gStele; g.tx += ox; g.ty += oy; px(g); }
    map.gates.concat(map.view || []).forEach(g => { const v = g.side === 'u' || g.side === 'd' ? ox : oy; g.a0 += v; g.a1 += v; });
    return map;
  }

  /* 물가·나루터·배를 놓음 · edge = 쪽마다 마을이 끝나는 칸 */
  function dock(map, D, gs, edge, o = {}) {
    const { w, h, at, set, pk } = map, P = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) pk[y * w + x] = v; };
    map.sea = gs.map((g, i) => ({ side: g.side, e: edge[g.side], n: N[g.side], c0: o.c0 || (g.side === 'u' || g.side === 'd' ? 3.6 : 4.2), kind: RIVER.has(g.to) || g.river ? 'river' : 'sea', g, c: (g.a0 + g.a1 + 1) / 2, s: (map.id.charCodeAt(1) || 1) + i * 5 }));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!inBand(map, x + 0.5, y + 0.5)) continue; const d = deep(map, x + 0.5, y + 0.5); set(x, y, d > 0 ? 4 : 0); P(x, y, d > 0 ? 9 : 8); }
    map.boats = []; map.dockProps = []; const nat = map.M.nat || 'kr', free = (x, y) => at(x, y) === 0 && pk[y * w + x] === 8;
    map.sea.forEach((q, qi) => {
      const [vx, vy] = V[q.side], g = q.g, len = Math.round(q.c0 + (o.len || (vy ? 4.4 : 6.4))), c = q.c, a = Math.round(c - 1.5), side = vx !== 0; q.len = len;
      // 널다리: 물가 조금 앞부터 물 위까지 · 너비 3칸
      for (let k = 0; k < len; k++) for (let j = 0; j < 3; j++) { const x = side ? (vx > 0 ? q.e + k : q.e - 1 - k) : a + j, y = side ? a + j : (vy > 0 ? q.e + k : q.e - 1 - k); set(x, y, 1); P(x, y, k >= q.c0 - 1.6 ? 10 : 11); }
      const tip = side ? q.e + vx * len : q.e + vy * len, cc = a + 1.5;   // 다리 끝 (칸 경계)
      const at0 = b => (side ? { x: (tip - vx * b) * TS, y: cc * TS } : { x: cc * TS, y: (tip - vy * b) * TS });
      const z = at0(1.25), p = at0(4.1); g.zone = { x: z.x, y: z.y + 2, rx: 34, ry: side ? 34 : 26 }; g.pos = { x: p.x, y: p.y + 6 }; g.boat = q.kind; g.wa0 = g.a0; g.wa1 = g.a1; g.a0 = Math.floor(cc - 1.5); g.a1 = Math.ceil(cc + 0.5);
      if (!g.view) { if (g.side === 'l') map.startL = Object.assign({}, g.pos); else if (g.side === 'r') map.startR = Object.assign({}, g.pos); }
      // 배: 옆쪽 바다 = 다리 위쪽 물에 · 위쪽 바다 = 다리 끝에 · 아래쪽 바다 = 다리 끝 옆에
      const far = q.kind === 'sea' && len, B = q.kind === 'river' ? ['kr_boat3', 214] : nat === 'jp' ? ['jp_boat', 288] : nat === 'cn' || nat === 'ju' ? ['cn_boat', 312] : map.M.big || ['울릉도', '서귀포', '추자도', '거제'].includes(map.M.name) ? ['kr_boat2', 344] : ['kr_boat1', 284];
      const flip = q.side === 'l' || (!side && qi % 2 === 1);
      let bx = side ? (tip - vx * 0.2) * TS + vx * B[1] * 0.12 : q.side === 'u' && q.kind === 'sea' ? cc * TS : (a + 3) * TS + B[1] / 2 - 10;
      const by = side ? a * TS + 10 : q.side === 'u' ? (q.kind === 'sea' ? tip * TS + 12 : (tip + 2.4) * TS) : (tip - 0.6) * TS;
      bx = Math.max(B[1] / 2 + 2, Math.min(w * TS - B[1] / 2 - 2, bx));
      map.boats.push({ n: B[0], x: bx, y: by, w: B[1], flip, sy: side ? a * TS + 6 : q.side === 'u' && q.kind === 'sea' ? tip * TS - 4 : by });
      if (far && !o.noFar) { const fx = side ? tip + vx * (q.n - len) * 0.62 : c + (c > w / 2 ? -13 : 13), fy = side ? c + (c > h / 2 ? -9 : 10) : q.side === 'u' ? 5.6 : h - 2; if (fx > 3 && fx < w - 3 && fy > 5 && fy < h - 1 && deep(map, fx, fy) > 3) map.boats.push({ n: nat === 'kr' ? 'kr_boat0' : nat === 'jp' ? 'jp_boat' : 'cn_boat', x: fx * TS, y: fy * TS, w: nat === 'kr' ? 148 : 176, flip: !flip, sy: fy * TS }); }
      // 나루터 말뚝 · 모래밭의 그물·생선·바구니
      [[len - 0.15, -0.32], [len - 0.15, 3.32], [q.c0 + 0.6, -0.32], [q.c0 + 0.6, 3.32]].forEach(([k, j]) => { const x = side ? q.e + vx * k : a + j, y = side ? a + j : q.e + vy * k; map.dockProps.push(['kr_post', x * TS, y * TS + 12, 22]); });
      const things = q.kind === 'river' ? [['dc_reed', 74, 2], ['kr_basket', 60, 2], ['dc_reed', 70, 2], ['kr_gear', 84, 2]] : [['kr_net', 124, 3], ['kr_fish', 112, 3], ['kr_basket', 72, 2], ['kr_gear', 88, 2], ['kr_jars', 88, 2], ['kr_net', 118, 3], ['kr_basket', 66, 2]];
      let n = 0; for (const dk of [-7, 6, -4, 10, -11, 14, -15, 18]) { if (n >= things.length) break; const T = things[n], K = Math.round(c + dk); let x0 = side ? (vx > 0 ? q.e + 1 : q.e - 1 - T[2]) : K, y0 = side ? K : (vy > 0 ? q.e + 1 : q.e - 2); if (o.c0) continue; let ok = true; for (let i = -1; i <= T[2]; i++) if (!free(x0 + i, y0) && !(i < 0 || i >= T[2])) ok = false; if (!ok) continue; for (let i = 0; i < T[2]; i++) set(x0 + i, y0, 10); map.dockProps.push([T[0], (x0 + T[2] / 2) * TS, (y0 + 1) * TS, T[1]]); n++; }
    });
  }

  /* 바닷물 그림: 2px 점으로 모래 → 젖은 모래 → 물거품 → 얕은 물 → 깊은 물 */
  const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  const COL = { sea: { sand: [236, 212, 154], wet: [203, 171, 112], foam: [246, 252, 250], a: [104, 208, 206], b: [46, 148, 190], c: [26, 104, 164] }, river: { sand: [170, 158, 96], wet: [126, 118, 72], foam: [196, 226, 206], a: [104, 176, 158], b: [58, 134, 140], c: [38, 104, 122] } };
  function paint(map, x, T) {
    if (!map.sea || !map.sea.length) return; if (!map.water || !map.water.length) map.seaW = false; const { w, h, pk, at } = map, nz = T.noise2('sea-' + map.id);
    // 물가가 지나는 네모 자리만
    if (!T.dry) map.sea.forEach((q, i) => {
      const x0 = q.side === 'r' ? Math.floor(q.e) : 0, x1 = q.side === 'l' ? Math.ceil(q.e) : w, y0 = q.side === 'd' ? Math.floor(q.e) : 0, y1 = q.side === 'u' ? Math.ceil(q.e) : h;
      const ww = (x1 - x0) * 16, hh = (y1 - y0) * 16, [c, k] = T.mk(ww, hh), I = k.createImageData(ww, hh), d = I.data, S = COL[q.kind];
      for (let j = 0; j < hh; j++) for (let a = 0; a < ww; a++) {
        const X = x0 + a / 16, Y = y0 + j / 16, o = out(q, X, Y); const n = nz(a >> 1, j >> 1, 9), n2 = nz((a >> 1) + 300, j + 90, 4), s = deep(map, X, Y) + (n - 0.5) * 0.5; let col, al = 255;
        if (s < -0.55) { col = mix(S.sand, [S.sand[0] - 26, S.sand[1] - 28, S.sand[2] - 30], n2 < 0.42 ? 0.55 : n * 0.4); if (o < 1.1 && n2 * 0.9 + 0.05 > o) al = 0; } else if (s < -0.1) col = S.wet; else if (s < 0.12) col = S.foam;
        else { col = s < 1.6 ? mix(S.a, S.b, Math.max(0, (s - 0.12) / 1.5)) : mix(S.b, S.c, Math.min(1, (s - 1.6) / 6)); const r = Math.sin(s * 5.2 + n * 5 + (q.side === 'l' || q.side === 'r' ? Y : X) * 0.35); if (s < 3 && s > 0.6 && r > 0.93) col = mix(col, S.foam, 0.6); else if (n2 > 0.66) col = mix(col, [190, 236, 240], 0.22); else if (n2 < 0.32) col = mix(col, [8, 54, 104], 0.16); }
        const p = (j * ww + a) * 4; d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = al;
      }
      k.putImageData(I, 0, 0); x.save(); x.imageSmoothingEnabled = false; x.drawImage(c, x0 * TS, y0 * TS, ww * 2, hh * 2); x.restore();
    });
    // 바위·조개·불가사리
    const rnd = T.seeded('shore-' + map.id), P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), ww, hh); };
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = pk[y * w + i], X = i * TS, Y = y * TS, r = rnd(); if (v === 9) { if (!map.seaW) map.water.push([i, y]); const s = deep(map, i + 0.5, y + 0.5); if (r < 0.035 && s < 4 && s > 0.6) { const a = X + 4, b = Y + 8; P(a - 3, b + 14, 30, 4, 'rgba(240,252,252,.7)'); P(a, b + 2, 24, 14, '#4A5A66'); P(a + 3, b - 3, 16, 8, '#5E7280'); P(a + 4, b - 3, 10, 3, '#8FA6B2'); P(a + 2, b + 12, 22, 4, '#2E3C48'); } } else if (v === 8 && at(i, y) === 0 && r < 0.12) { const a = X + 6 + rnd() * 14, b = Y + 8 + rnd() * 14, kd = Math.floor(rnd() * 3); if (map.sea.some(q => q.kind === 'river')) { P(a, b, 2, 7, '#5E8A34'); P(a + 3, b - 3, 2, 10, '#7BA544'); P(a + 6, b + 1, 2, 6, '#5E8A34'); } else if (!kd) { P(a, b, 6, 4, '#F6E6D0'); P(a + 1, b, 2, 3, '#E8A890'); } else if (kd === 1) { P(a + 2, b, 2, 8, '#E8743A'); P(a - 1, b + 2, 8, 2, '#E8743A'); P(a, b + 5, 2, 2, '#E8743A'); P(a + 4, b + 5, 2, 2, '#E8743A'); } else { P(a, b, 4, 3, '#B9A27A'); P(a + 6, b + 4, 3, 2, '#A89068'); } } }
    map.seaW = true;
    // 나루터
    const WD = ['#C1905A', '#B98650', '#C99A64', '#B27F4A']; map.sea.forEach(q => { const side = q.side === 'l' || q.side === 'r', a = Math.round(q.c - 1.5), lo = Math.min(q.e, q.e + V[q.side][side ? 0 : 1] * q.len), hi = lo + q.len;
      for (let k = lo; k < hi; k++) for (let j = a; j < a + 3; j++) { const X = side ? k : j, Y = side ? j : k, A = X * TS, B = Y * TS; if (pk[Y * w + X] !== 10) { if (pk[Y * w + X] === 11) { x.fillStyle = 'rgba(120,84,44,.5)'; for (let u = 0; u < 9; u++) P(A + rnd() * 28, B + rnd() * 28, 4, 3, u % 2 ? 'rgba(140,100,56,.55)' : 'rgba(255,240,200,.35)'); } continue; }
        for (let u = 0; u < 4; u++) { const col = WD[Math.floor(rnd() * 4)]; if (side) { P(A + u * 8, B, 8, TS, col); P(A + u * 8 + 7, B, 1, TS, 'rgba(60,32,12,.65)'); P(A + u * 8, B, 1, TS, 'rgba(255,232,190,.3)'); } else { P(A, B + u * 8, TS, 8, col); P(A, B + u * 8 + 7, TS, 1, 'rgba(60,32,12,.65)'); P(A, B + u * 8, TS, 1, 'rgba(255,232,190,.3)'); } }
        if (side) { if (j === a) P(A, B - 1, TS, 4, '#8A5628'); if (j === a + 2) { P(A, B + 28, TS, 5, '#8A5628'); P(A, B + 33, TS, 9, '#4A2C16'); P(A, B + 42, TS, 8, 'rgba(6,30,66,.4)'); if (k % 2) P(A + 12, B + 34, 7, 18, '#5E3A1C'); } } else { if (j === a) P(A - 1, B, 5, TS, '#8A5628'); if (j === a + 2) { P(A + 28, B, 5, TS, '#8A5628'); P(A + 33, B, 7, TS, 'rgba(6,30,66,.35)'); } if (k === hi - 1 && q.side === 'd') { P(A, B + 30, TS, 10, '#4A2C16'); P(A, B + 40, TS, 7, 'rgba(6,30,66,.4)'); } } } });
  }
  function objs(map) {
    (map.boats || []).forEach(b => map.objs.push({ hb: true, pic: 'n_' + b.n, sea: true, flip: b.flip, dw: b.w, img: { width: b.w, height: 290 }, x: b.x - b.w / 2, y: b.y - 290, sy: b.sy, by: b.y }));
    (map.dockProps || []).forEach(([n0, cx, by, pw0]) => { const { n, pw } = window.GoRPGVGround.prop({ n: n0, pw: pw0 }); map.objs.push({ hb: true, p79: n, pw, cx, by, img: { width: pw, height: pw * 1.4 }, x: cx - pw / 2, y: by - pw * 1.4, sy: by - 2 }); });
  }
  /* 배 타는 동그라미 (마을 나루터 · 배 위 스테이지 갑판): 밟으면 다음 스테이지 */
  function draw(c, map, now) {
    (map.gates || []).forEach(g => { const z = g.zone; if (!z) return; const p = 0.5 + 0.5 * Math.sin(now / 380), R = 30, K = z.flat ? 0.62 : 0.66, [vx, vy] = V[g.side];
      c.save(); c.translate(z.x, z.y); c.fillStyle = 'rgba(255,214,63,' + (0.16 + p * 0.14).toFixed(3) + ')'; c.beginPath(); c.ellipse(0, 0, R + 8 + p * 5, (R + 8 + p * 5) * K, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(29,35,64,.78)'; c.beginPath(); c.ellipse(0, 0, R, R * K, 0, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#1D2340'; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#FFD23F'; c.stroke();
      c.lineWidth = 2; c.strokeStyle = '#8FE3FF'; c.setLineDash([9, 7]); c.lineDashOffset = -now / 60; c.beginPath(); c.ellipse(0, 0, R - 7, (R - 7) * K, 0, 0, 7); c.stroke(); c.setLineDash([]);
      const s = Math.sin(now / 260) * 2.5; c.translate(vx * s, vy * s * K); c.rotate(Math.atan2(vy, vx)); c.fillStyle = '#FFE45C'; c.beginPath(); c.moveTo(12, 0); c.lineTo(0, -10); c.lineTo(0, -4); c.lineTo(-11, -4); c.lineTo(-11, 4); c.lineTo(0, 4); c.lineTo(0, 10); c.closePath(); c.fill(); c.restore(); });
  }
  const zoneAt = (map, px, py) => { const g = (map.gates || []).find(q => q.zone && ((px - q.zone.x) / q.zone.rx) ** 2 + ((py - q.zone.y) / q.zone.ry) ** 2 < 1); return g || null; };
  window.GoRPGHarbor = { widen, grow, dock, paint, objs, draw, zoneAt, sides, deep, RIVER };
})();
