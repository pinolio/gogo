/* 일본·중국의 도시와 마을 (선생님 12/27 00:24 "화려하고 세련되게, 큰 도시는 맵을 크게")
 *  · 한반도 마을을 넓히던 방식 대신, 바둑판 큰길을 먼저 놓고 길을 따라 정면 그림의 집을 줄지어 세움
 *  · 큰 도시는 mid 모양의 성 안을 내성으로 두르고 바깥에 동네를 더 지음 (outskirts · 선생님 12/30 12:45 「내성 바깥에 집들을 내성 안쪽보다 더 두는 형식」)
 *  · 크기 = SIZE (big 큰 도시 · mid 보통 도시 · small 작은 마을) · 땅·길·물·성벽은 코드로 그림, 집·나무·장식은 img/v79 그림
 *  · world.js getMap 이 GoRPGNatCity.make(M, 도구) 를 부름. 칸 번호는 world.js 와 같음 (0 풀 1 길 2 나무 4 물 6 건물 7 문 8 연못 9 대장간 10 막힘 11 역참)
 *  · 집·명소 그림의 칸·폭은 asia.js LOOK / MARK 에서 고침 */
(() => {
  'use strict';
  const TS = 32, FREE = new Set([0, 2, 5]);
  /* 길: [x0, y0, x1, y1, 종류] (칸, 끝 포함) · 종류 1 골목 2 큰길 3 광장 4 흰 돌길 · rows = 집 바닥 줄 아래 끝 y · cols = 집이 서는 구역 [x0, x1] */
  const SIZE = {
    big: { w: 108, h: 78, mid: 30, cx: 54,
      st: [[2, 29, 105, 32, 2], [2, 42, 105, 44, 1], [2, 54, 105, 56, 1], [2, 66, 105, 68, 1], [4, 17, 34, 19, 1], [73, 17, 103, 19, 1],
        [51, 33, 56, 77, 2], [19, 17, 21, 68, 1], [86, 17, 88, 68, 1], [35, 17, 37, 68, 1], [70, 17, 72, 68, 1], [40, 24, 67, 41, 3]],
      rows: [16, 28, 41, 53, 65], cols: [[4, 18], [22, 34], [38, 50], [57, 69], [73, 85], [89, 103]] },
    mid: { w: 72, h: 52, mid: 20, cx: 36,
      st: [[2, 19, 69, 22, 2], [2, 32, 69, 34, 1], [2, 44, 69, 46, 1], [34, 23, 37, 51, 2], [17, 19, 19, 46, 1], [52, 19, 54, 46, 1], [25, 16, 46, 31, 3]],
      rows: [18, 31, 43], cols: [[4, 16], [20, 33], [38, 51], [55, 67]] },
    small: { w: 54, h: 38, mid: 15, cx: 27,
      st: [[1, 15, 52, 16, 5], [6, 27, 47, 28, 5], [26, 17, 27, 37, 5], [13, 17, 14, 27, 5], [40, 17, 41, 27, 5], [22, 17, 31, 25, 5]],
      rows: [14, 26], cols: [[4, 12], [15, 21], [32, 39], [42, 50]] }
  };
  const sizeOf = M => (M.big ? 'big' : M.small ? 'small' : 'mid');
  // 바닷가 도시인데 뱃길 출구가 없는 곳: 그쪽에 바다(광동 광주·상해 = 강)와 고깃배만 보임
  const VIEW = { 나가사키: 'l', 나하: 'l', 후쿠오카: 'u', 하코다테: 'd', 산해관: 'd', 상해: 'r', 천주: 'd', '광동 광주': 'd' }, RIV = new Set(['상해', '광동 광주']);
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

  function make(M, R, T) {
    const LK = window.GoRPGAsia.LOOK[M.nat], WALL = !!(M.big && T.layWall && window.GO_RPG_WALL !== 0), K = WALL ? 'mid' : sizeOf(M), Z = SIZE[K], { w, h, mid, cx } = Z, rnd = T.seeded('nat-' + M.id), hs = hash(M.name), jp = M.nat === 'jp';
    const t = new Uint8Array(w * h), pk = new Uint8Array(w * h), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
    const map = { id: M.id, M, R, w, h, t, pk, at, set, mid, nc: K, buildings: [], doors: [], spawns: [], props: [], army: [], trees: [], lamps: [], roads: [], plazas: [], lots: [], ext: true, dgs: [] };
    const road = (x0, y0, x1, y1, k) => { for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) { set(x, y, 1); const o = pk[y * w + x]; if (o !== 4 && !(o === 2 && k === 1)) pk[y * w + x] = k; } };
    Z.st.forEach(s => road(...s));
    // 출구: 좌우 = 큰길, 위·아래 = 한 곳씩
    const gs = []; const G = (side, to, c, o) => gs.push(Object.assign({ side, to, a0: c - 3, a1: c + 2 }, o));
    map.exitL = M.prev || null; map.exitR = M.next || null;
    if (M.prev) gs.push({ side: 'l', to: M.prev, a0: mid - 1, a1: mid + 2, legacy: true, back: true });
    if (M.next) gs.push({ side: 'r', to: M.next, a0: mid - 1, a1: mid + 2, legacy: true });
    const lk = K === 'small' ? 1 : 2;
    (M.links || []).forEach(q => {
      if (q.side === 'u') { const c = K === 'big' ? 20 : K === 'mid' ? 18 : 27; G('u', q.to, c + 1, { a0: c - 1, a1: c + 1, link: true, town: true }); road(c - 1, 0, c + 1, mid, K === 'small' ? 5 : 1); }
      else if (q.side === 'd') { G('d', q.to, cx, { a0: cx - lk - 1, a1: cx + lk, link: true, town: true }); road(cx - lk, h - 4, cx + lk - 1, h - 1, K === 'small' ? 5 : 2); }
      else { const y = K === 'big' ? 43 : K === 'mid' ? 33 : 27; G(q.side, q.to, y, { a0: y - 1, a1: y + 1, link: true, town: true }); if (q.side === 'l') road(0, y - 1, 6, y + 1, K === 'small' ? 5 : 1); else road(w - 7, y - 1, w - 1, y + 1, K === 'small' ? 5 : 1); }
    });
    if (WALL) { road(17, 0, 19, 19, 1); road(0, mid - 1, 3, mid + 2, 2); road(w - 4, mid - 1, w - 1, mid + 2, 2); }   // 내성: 네 성문까지 큰길
    if (map.exitL) road(0, mid - 1, 3, mid + (K === 'small' ? 1 : 2), K === 'small' ? 5 : 2); if (map.exitR) road(w - 4, mid - 1, w - 1, mid + (K === 'small' ? 1 : 2), K === 'small' ? 5 : 2);
    { const s = VIEW[M.name]; if (s && !gs.some(g => g.side === s)) { const c = s === 'u' ? (K === 'big' ? 20 : 18) : cx, v = { side: s, to: null, view: true, river: RIV.has(M.name), a0: s === 'u' ? c - 1 : s === 'd' ? cx - lk - 1 : mid - 1, a1: s === 'u' ? c + 1 : s === 'd' ? cx + lk : mid + 2 }; map.view = v;
      if (s === 'u') road(c - 1, 0, c + 1, mid, 1); else if (s === 'd') road(cx - lk, h - 4, cx + lk - 1, h - 1, 2); else if (s === 'l') road(0, mid - 1, 3, mid + 2, 2); else road(w - 4, mid - 1, w - 1, mid + 2, 2); } }
    map.gates = gs; const open = (s, k) => gs.concat(map.view || []).some(g => g.side === s && k >= g.a0 && k <= g.a1);
    // 가장자리: 도시 = 성벽, 작은 마을 = 숲
    if (WALL) { /* 성벽은 outskirts 에서 */ } else if (K !== 'small') { for (let x = 0; x < w; x++) { for (let y = 0; y < 3; y++) if (!open('u', x)) { set(x, y, 10); pk[y * w + x] = 0; } for (const y of [h - 2, h - 1]) if (!open('d', x)) { set(x, y, 10); pk[y * w + x] = 0; } } for (let y = 0; y < h; y++) { for (const x of [0, 1]) if (!open('l', y)) { set(x, y, 10); pk[y * w + x] = 0; } for (const x of [w - 2, w - 1]) if (!open('r', y)) { set(x, y, 10); pk[y * w + x] = 0; } } }
    else { for (let x = 0; x < w; x++) { if (!open('u', x)) set(x, 0, 2); if (!open('d', x)) set(x, h - 1, 2); } for (let y = 0; y < h; y++) { if (!open('l', y)) set(0, y, 2); if (!open('r', y)) set(w - 1, y, 2); } }
    // 운하 (물의 도시) · 큰길과 만나는 곳은 다리
    const water = K !== 'small' && LK.water.includes(M.name), wy = K === 'big' ? [57, 59] : [35, 37];
    if (water) for (let y = wy[0]; y <= wy[1]; y++) for (let x = 2; x < w - 2; x++) { if (at(x, y) === 1) pk[y * w + x] = 6; else set(x, y, 4); }
    // 놓기: 바닥 가운데 아래 · 칸을 막고 그림을 세움
    const used = [];
    const area = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!FREE.has(at(x, y))) return false; return true; };
    const block = (x0, y0, fw, fh, v) => { for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) set(x, y, v || 10); };
    const prop = (n, x0, y0, fw, fh, pw, o) => { block(x0, y0, fw, fh); map.props.push(Object.assign({ n, x: x0, y: y0, fw, fh, pw }, o)); };
    const flip = hs % 2 === 1, FX = (x, ww) => (flip ? w - x - ww : x);   // 도시마다 왼쪽·오른쪽을 바꿔 지음
    // 명소 (큰길 위 한가운데)
    const L = T.mark(M);
    const bld = (type, x, yb) => { const b0 = T.D.BUILDINGS.find(b => b.type === type), b = Object.assign({}, b0, { x: FX(x, b0.w), y: yb - b0.h + 1 }); block(b.x, b.y, b.w, b.h, 6); b.door = { x: b.x + Math.floor(b.w / 2), y: b.y + b.h - 1 }; set(b.door.x, b.door.y, 7); map.buildings.push(b); map.doors.push(b); };
    if (K === 'big') {
      bld('chief', 23, 28); bld('potion', 4, 28); bld('school', 73, 28); bld('train', 13, 28);
      map.forge = { x: FX(38, 3), y: 52, w: 3, h: 2 }; block(map.forge.x, 52, 3, 2, 9);
      const sx = FX(58, 6); map.station = { x: sx, y: 52, w: 6, h: 2, nx: sx - 0.8 }; block(sx, 52, 6, 2, 11);
      map.hellAt = [FX(66, 0) + 0.5, 33.2];
    } else if (K === 'mid') {
      bld('chief', 5, 18); bld('potion', 5, 31); bld('school', 55, 18); bld('train', 60, 31);
      map.forge = { x: FX(55, 3), y: 30, w: 3, h: 2 }; block(map.forge.x, 30, 3, 2, 9);
      const sx = FX(44, 6); map.station = { x: sx, y: 30, w: 6, h: 2, nx: sx - 0.8 }; block(sx, 30, 6, 2, 11);
    } else {
      bld('chief', 4, 14); bld('potion', 15, 14);
      if (!M.noForge) { map.forge = { x: FX(43, 3), y: 25, w: 3, h: 2 }; block(map.forge.x, 25, 3, 2, 9); }
    }
    // 교토 던전 (data.js BS): 위쪽 구역 하나를 통째로 쓰는 검은 성 · 문 칸(13)은 큰길 바로 위
    if (M.id === T.D.BS.home) { const DG = T.DUNGEON.dg_kyoto, dw = DG.t[0].length, dh = DG.t.length, x0 = FX(89, dw), y0 = 17 - dh; DG.t.forEach((r, j) => [...r].forEach((ch, i) => set(x0 + i, y0 + j, ch === 'D' ? 13 : 10)));
      map.dgs = [{ k: 'dg_kyoto', x: x0, y: y0, to: T.D.BS.entry }]; map.props.push({ n: 'jp_castle2', x: x0, y: y0, fw: dw, fh: dh, pw: DG.w, label: T.D.BS.name, lm: true, glow: '#FF4A3A' }); used.push([x0, y0, x0 + dw - 1, 16]); map.bsAt = [[x0 + 3.5, 18], [x0 + dw - 1.5, 18]]; }
    const by = K === 'big' ? 23 : 15;   // 명소 바닥 줄
    const arch = (n, yb, pw, half) => { [-half - 1, half].forEach(d => set(cx + d, yb, 10)); map.props.push({ n, x: cx - half - 1, y: yb, fw: half * 2 + 2, fh: 1, pw, thru: true }); };   // 밑으로 지나가는 문
    if (L && K !== 'small') { const pw = (K === 'mid' && L.mid) || L.pw, fw = Math.round(pw / TS) - (L.in || 0) * 2, x0 = Math.round(cx - fw / 2);
      for (let y = by - L.fh; y < by; y++) for (let x = x0 - 1; x <= x0 + fw; x++) if (at(x, y) === 1) { set(x, y, 0); pk[y * w + x] = 0; } prop(L.n, x0, by - L.fh + 1, fw, L.fh, pw, { label: L.label, lm: true }); road(cx - 3, by + 1, cx + 2, mid - 2, 4);
      if (L.side && (K === 'big' || L.side[4] < 11)) { const q = L.side; [cx - q[4] - q[2], cx + q[4]].forEach(x => { const X = K === 'mid' ? x + (x < cx ? 1 : -1) : x; if (area(X, by - q[3] - 1, X + q[2] - 1, by - 2)) prop(q[0], X, by - q[3] - 1, q[2], q[3], q[1], { lm: true }); }); }
      if (L.front) arch(L.front[0], by + 2, L.front[1], 3); }
    if (L && L.sea && K === 'small' && !gs.some(g => g.side === 'u')) { for (let y = 3; y <= 11; y++) for (let x = 19; x <= 34; x++) if (Math.hypot((x - 26.5) / 8, (y - 7) / 4.6) < 1) set(x, y, 4); map.props.push({ n: L.n, x: 24, y: 8, fw: 6, fh: 1, pw: L.pw, label: L.label, lm: true, wet: true }); }
    if (LK.gate && K !== 'small' && !WALL && gs.concat(map.view || []).some(g => g.side === 'd')) arch(LK.gate.n, h - 5, K === 'big' ? 268 : 206, lk + 1);
    // 광장 한가운데 연못 · 창고 · 잡화상 · 이정표
    const fy = K === 'big' ? 35 : K === 'mid' ? 25 : 19;
    if (K !== 'small') { const q = LK.pond; prop(q[0], cx - q[2] / 2, fy, q[2], q[3], q[1], { flat: true }); map.fxAt = [cx, fy + 1]; }
    else { map.fx = null; prop('dc_well', FX(28, 2), 19, 2, 1, 84); }
    const sd = K === 'big' ? 10.5 : K === 'mid' ? 8 : 7, sy = K === 'big' ? 39.4 : K === 'mid' ? 29 : 20.6;
    map.storeAt = [(cx - sd) * TS, sy * TS]; map.shopAt = [(cx + sd) * TS, sy * TS]; map.way = { x: (cx + (K === 'big' ? 9 : K === 'mid' ? 8 : 0)) * TS, y: (K === 'big' ? 27.6 : K === 'mid' ? 24.4 : 25.6) * TS };
    set(Math.floor(map.way.x / TS), Math.floor((map.way.y - 6) / TS), 10);
    // 비워 둘 곳 (창고·잡화상·이정표 그림이 나무에 가리지 않게)
    const keep = [map.storeAt, map.shopAt].map(([x, y]) => [x / TS - 3.4, y / TS - 4.5, x / TS + 3.4, y / TS + 4]).concat([[map.way.x / TS - 4, map.way.y / TS - 6, map.way.x / TS + 4, map.way.y / TS + 3.2]]), kept = (x, y) => keep.some(q => x + 0.5 > q[0] && x + 0.5 < q[2] && y + 0.5 > q[1] && y + 0.5 < q[3]);
    if (K === 'small' && M.job) { const JP = T.JOB_PROPS[M.job]; if (JP) { const jx = FX(29, 11); for (let i = 0; i < Math.min(3, JP.length); i++) prop(JP[i][0], jx + i * 4, 12, 2, 1, JP[i][1]); map.jobAt = [jx + 5, 13.8]; used.push([jx - 1, 7, jx + 12, 14]); } }
    // 집: 구역마다 길을 보고 줄지어 섬 · 몇 구역은 정원
    const pool = (K === 'small' ? LK.hut : LK.house), nPark = K === 'big' ? 4 : K === 'mid' ? 1 : 0; let hk = hs % pool.length; const cells = [];
    Z.rows.forEach((yb, r) => Z.cols.forEach(([a, b], c) => cells.push([yb, a, b, r, c])));
    const parkable = cells.filter(([yb, a, b, r]) => r > (K === 'big' ? 1 : 0) && area(a, yb - 3, b, yb)); const parks = new Set(); for (let i = 0; i < nPark && parkable.length; i++) parks.add(parkable.splice(Math.floor(rnd() * parkable.length), 1)[0]);
    cells.forEach(cell => { const [yb, a, b, r0, c0] = cell; if (L && K !== 'small' && yb < mid && b > cx - 17 && a < cx + 17 && (K === 'big' || a > 16 && b < 56) && (K === 'big' ? r0 === 0 : true)) return; if (parks.has(cell)) return park(a, b, yb);
      let x = a; const tw = pool[0][2] + 1, room = b - a + 1; let run = []; const end = () => { if (run.length) { const n = Math.floor((run.length + 1) / tw), gap = Math.max(0, Math.floor((run.length - n * tw + 1) / Math.max(1, n + 1))); let q = run[0] + gap; for (let i = 0; i < n; i++) { const H = pool[hk++ % pool.length]; if (K === 'small' && rnd() < 0.18) { q += tw + gap; continue; } prop(H[0], q, yb - H[3] + 1, H[2], H[3], H[1], { house: true, ap: 1 }); q += tw + gap; } } run = []; };
      for (; x <= b; x++) { if (area(x, yb - 3, x, yb) && !used.some(u => x >= u[0] && x <= u[2] && yb >= u[1] && yb - 3 <= u[3])) run.push(x); else end(); } end(); });
    function park(a, b, yb) {   // 정원: 연못 + 꽃나무 + 등불
      const m = (a + b) / 2; if (LK.garden) { const q = LK.garden; prop(q[0], Math.round(m - q[2] / 2), yb - 3, q[2], q[3], q[1], { flat: true }); }
      [[a, yb - 4], [b, yb - 4], [a + 1, yb], [b - 1, yb], [Math.round(m), yb - 6]].forEach(([x, y], i) => tree(x, y, LK.bloom[i % LK.bloom.length], 1.15)); map.lots.push([m, yb + 0.6]);
    }
    function tree(x, y, im, k) { if (!FREE.has(at(x, y)) || kept(x, y) || used.some(u => x >= u[0] && x <= u[2] && y >= 11 && y <= u[3])) return false; set(x, y, 2); map.trees.push([x, y, im[0], im[1] * (k || 1) * (0.92 + rnd() * 0.16), rnd() < 0.5]); return true; }
    // 가로수와 등불: 길 바로 아래 줄에 번갈아
    if (K !== 'small') { Z.st.filter(s => s[2] - s[0] > 20 && s[4] < 3).forEach(([x0, , x1, y1], i) => { const y = y1 + 1; for (let x = x0 + 2, n = 0; x < x1; x += 4, n++) { if (!FREE.has(at(x, y)) || at(x, y - 1) !== 1) continue; if (n % 2) lamp(x, y); else tree(x, y, LK.tree[(i + hs) % LK.tree.length], 0.78); } });
      for (let y = Z.st[2][3] + 2; y < h - 4; y += 4) [cx - lk - (K === 'big' ? 2 : 1), cx + lk + (K === 'big' ? 1 : 0)].forEach(x => FREE.has(at(x, y)) && lamp(x, y)); }
    if (K !== 'small') { const A = Z.st[Z.st.length - 1]; [[A[0], A[1] + 1], [A[2], A[1] + 1], [A[0], A[3] - 1], [A[2], A[3] - 1], [cx - 6, fy - 1], [cx + 5, fy - 1], [cx - 6, fy + 4], [cx + 5, fy + 4]].forEach(([x, y]) => { if (at(x, y) === 1) lamp(x, y); }); }
    if (K !== 'small') { const s = LK.stall, A = Z.st[Z.st.length - 1], put = (x, y) => { if ([0, 1, 2].every(i => at(x + i, y) === 1 && !kept(x + i, y))) prop(s[0], x, y, s[2], s[3], s[1], { stall: 1 }); };
      (K === 'big' ? [[A[0] + 1, 25], [A[0] + 5, 25], [A[2] - 3, 25], [A[0] + 1, 40], [A[2] - 3, 40]] : [[A[0] + 1, 30], [A[2] - 3, 30]]).forEach(([x, y]) => put(x, y));
      const pot = (x, y) => { if ((at(x, y) === 0 || at(x, y) === 5 || at(x, y) === 1) && !kept(x, y)) { set(x, y, 10); map.props.push({ n: LK.pot[0], x, y, fw: 1, fh: 1, pw: LK.pot[1] }); } };
      map.props.filter(p => p.house).forEach((p, i) => { if (i % 2 === 0) pot(p.x + p.fw, p.y + p.fh - 1); }); [cx - 8, cx - 6, cx + 5, cx + 7].forEach(x => { if (at(x, by + 1) === 1) pot(x, by + 1); });
      for (let y = Z.st[2][3] + 4; y < h - 6; y += 4) [cx - lk - (K === 'big' ? 2 : 1), cx + lk + (K === 'big' ? 1 : 0)].forEach(x => FREE.has(at(x, y)) && pot(x, y)); }
    function lamp(x, y) { if (kept(x, y)) return; set(x, y, 10); map.lamps.push([x, y]); }
    if (L && K !== 'small') { const s = LK.guard, d = L.front ? 5 : 4; if (s) [cx - d - 1, cx + d].forEach((x, i) => { set(x, by + 2, 10); map.props.push({ n: s[0], x, y: by + 2, fw: 1, fh: 1, pw: s[1], flip: !!i }); }); }
    if (K !== 'small') cells.forEach(([yb, a, b]) => { const hs2 = [...map.props.filter(p => p.house), ...map.buildings, map.forge, map.station].filter(p => p && p.x >= a - 1 && p.x <= b && p.y <= yb && p.y > yb - 6); if (hs2.length) for (let y = yb - 3; y <= yb; y++) for (let x = a; x <= b; x++) if (!pk[y * w + x]) { pk[y * w + x] = 7; if (at(x, y) === 5) set(x, y, 0); } });
    // 빈 땅: 뒷마당 나무와 꽃
    for (let y = 4; y < h - 3; y++) for (let x = 2; x < w - 2; x++) { if (at(x, y) !== 0 || pk[y * w + x]) continue; let near = false; for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if ([1, 7, 4].includes(at(x + i, y + j)) || at(x + i, y + j) === 2) near = true; const r = rnd(); if (!near && r < (K === 'small' ? 0.07 : 0.11)) tree(x, y, LK.tree[Math.floor(rnd() * LK.tree.length)], K === 'small' ? 1.05 : 0.95); else if (r < 0.3) set(x, y, 5); }
    if (K === 'small') { const L2 = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === 2 && !map.trees.some(q => q[0] === x && q[1] === y)) L2.push([x, y]); L2.forEach(([x, y], i) => { if ((x + y) % 2 === 0) map.trees.push([x, y, ...LK.tree[(x * 7 + y * 3) % LK.tree.length], !!(i % 2)]); }); }
    // 새 던전 입구 (newdg.js): 길에 가까운 빈 풀밭에 동굴을 세우고 길까지 흙길을 냄
    const nk = T.D.ND_KEYS.find(k => T.D.ND[k].home === M.id);
    if (nk && !WALL) { const tall = map.props.filter(p => p.lm), DG = T.DUNGEON.dg_cave, dw = DG.t[0].length, dh = DG.t.length, free = (x, y) => x > 1 && y > 2 && x < w - 2 && y < h - 2 && (FREE.has(at(x, y)) || at(x, y) === 2) && at(x, y) !== 1 && !kept(x, y) && !used.some(u => x >= u[0] && x <= u[2] && y >= u[1] && y <= u[3]); let best = null;
      for (let y0 = 3; y0 < h - dh - 4; y0++) for (let x0 = 2; x0 < w - dw - 2; x0++) {
        let ok = true; for (let y = y0; y < y0 + dh + 1 && ok; y++) for (let x = x0; x < x0 + dw; x++) if (!free(x, y)) { ok = false; break; } if (!ok) continue;
        let n = 1; const row = y => [2, 3, 4].map(i => at(x0 + i, y)); while (n < 14 && !row(y0 + dh + n).every(v => v === 1) && [2, 3, 4].every(i => free(x0 + i, y0 + dh + n))) n++; if (!row(y0 + dh + n).every(v => v === 1)) continue;
        const d = Math.hypot(x0 + dw / 2 - cx, (y0 + dh - mid) * 1.4) + n * 2 + tall.reduce((v, p) => v + 9 * Math.max(0, Math.min(x0 + dw + 1, p.x + p.fw + 1) - Math.max(x0, p.x - 1)) * (y0 + dh + 1 > p.y - 13 && y0 < p.y + p.fh), 0); if (!best || d < best[0]) best = [d, x0, y0, n]; }
      if (best) { const [, x0, y0, n] = best, out = (x, y) => x < x0 - 1 || x > x0 + dw || y < y0 || y > y0 + dh + n; map.trees = map.trees.filter(q => out(q[0], q[1])); map.lamps = map.lamps.filter(q => out(q[0], q[1]));
        for (let y = y0; y < y0 + dh + n; y++) for (let x = x0; x < x0 + dw; x++) if (at(x, y) === 2) set(x, y, 0);
        for (let y = y0 + dh; y < y0 + dh + n; y++) for (let x = x0 + 2; x < x0 + 5; x++) { set(x, y, 1); pk[y * w + x] = 5; }
        DG.t.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') set(x0 + i, y0 + j, ch === 'D' ? 13 : 10); }));
        map.dgs.push({ k: 'dg_cave', x: x0, y: y0, to: T.D.ND[nk].entry }); map.props.push({ n: 'n_dg_cave', x: x0, y: y0, fw: dw, fh: dh, pw: DG.n, label: T.D.ND[nk].name, lm: true, glow: T.D.ND[nk].color }); } }
    // 다닐 수 없는 풀밭은 막음
    const seen = new Uint8Array(w * h), q = [[cx, mid]]; seen[mid * w + cx] = 1; while (q.length) { const [x, y] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h || seen[Y * w + X] || T.SOLID[at(X, Y)]) return; seen[Y * w + X] = 1; q.push([X, Y]); }); }
    for (let i = 0; i < w * h; i++) if (!seen[i] && !T.SOLID[t[i]]) t[i] = 10;
    map.startL = { x: 2.5 * TS, y: (mid + 1) * TS }; map.startR = { x: (w - 2.5) * TS, y: (mid + 1) * TS };
    // 사람 자리: [x, y, 누구] (room.js)
    map.folkAt = K === 'big' ? [[46, 31.6, 0], [62, 31.2, 1], [28, 31.6, 2], [80, 31.4, 3], [45, 43.6, 2], [64, 55.6, 0], [30, 55.4, 3], [78, 43.5, 1]] : K === 'mid' ? [[28, 21.6, 0], [48, 21.4, 1], [12, 33.6, 2], [60, 33.4, 3], [30, 45.4, 1]] : [[19, 16.6, 0], [34, 16.4, 1], [30, 28.4, 2]];
    // 뱃길로 이어지는 쪽 = 바다와 나루터 (harbor.js)
    const HB = window.GoRPGHarbor, sea = new Set(HB.sides(T.D, gs).map(g => g.side)), edgeOf = (x, y) => (x < 2 && sea.has('l') || x > w - 3 && sea.has('r') || y < 2 && sea.has('u') || y > h - 3 && sea.has('d'));
    if (K === 'small' && sea.size) { map.trees = map.trees.filter(q => !edgeOf(q[0], q[1])); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (edgeOf(x, y) && [2, 10].includes(at(x, y))) set(x, y, 0); }
    return WALL ? outskirts(map, T, LK, nk) : HB.grow(map, T.D);
  }

  /* 성 밖 마을 (선생님 12/30 07:35 "일본과 중국의 도시들도 같은방법으로"): 다 지은 도시 둘레에 땅을 더해 고리 길과 집을 두고, 도시 가장자리에 내성을 쌓음
   *  · 땅 한 장이 148×108칸 넓이를 넘으면 아이폰에서 그려지지 않아, 바다가 있는 쪽은 좁게 */
  const GATE = {   // 성문 이름 [서, 동, 북, 남]
    서안: ['안정문', '장락문', '안원문', '영녕문'], 남경: ['석성문', '조양문', '신책문', '취보문'], 상해: ['의봉문', '조종문', '안해문', '과룡문'], 성도: ['청원문', '영휘문', '대안문', '강교문'], 항주: ['용금문', '경춘문', '무림문', '봉산문'], 심양: ['회원문', '무근문', '복승문', '덕성문'], 산해관: ['영은문', '진동문', '위원문', '망양문'],
    낙양: ['여경문', '건춘문', '안희문', '장하문'], 소주: ['창문', '누문', '제문', '반문'], 제남: ['낙원문', '제천문', '회파문', '역산문'], 등주: ['영은문', '춘생문', '진해문', '조천문'], 천주: ['의성문', '인풍문', '조천문', '덕제문'],
    에도: ['한조문', '오테문', '히라카와문', '사쿠라다문'], 오사카: ['오테문', '아오야문', '교바시문', '사쿠라문'] };
  function outskirts(map, T, LK, nk) {
    const HB = window.GoRPGHarbor, D = T.D, M = map.M, jp = M.nat === 'jp', w0 = map.w, h0 = map.h, sea = new Set(HB.sides(D, map.gates).concat(map.view || []).map(g => g.side)), rnd = T.seeded('out-' + M.id), pin = { x: 0, y: 0 };
    const mg = { l: sea.has('l') ? 14 : 22, r: sea.has('r') ? 14 : 22, u: sea.has('u') ? 16 : 24, d: sea.has('d') ? 16 : 24 }, X = mg.l, Y = mg.u; HB.widen(map, mg); map.plazas.push(pin); map.nc = 'big';
    const { w, h, pk, at, set } = map, I = { x0: X, y0: Y - 4, x1: X + w0 - 1, y1: Y + h0 + 1 }, mid = map.mid, cx = X + 36, NX = X + 18;
    const road = (x0, y0, x1, y1, k) => { for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) { set(x, y, 1); if (!(pk[y * w + x] === 2 && k === 1)) pk[y * w + x] = k; } };
    // 1) 성벽 바로 바깥의 고리 길(L R U B) · 바깥 동네의 골목 · 성문에서 나오는 길 · 이웃 고을로 가는 길
    const L = I.x0 - 4, R = I.x1 + 4, U = I.y0 - 3, B = I.y1 + 2, NR = sea.has('u') ? [U - 2] : [U - 2, U - 10], SR = sea.has('d') ? [B + 8] : [B + 8, B + 16], top = sea.has('u') ? U : U - 9, bot = SR[SR.length - 1] + 1, SY = [];
    for (let y = mid - 2; y > 6; y -= 8) SY.push(y); for (let y = mid + 9; y < h - 3; y += 8) SY.push(y);
    road(L - 1, U - 1, R + 1, U + 1, 1); road(L - 1, B - 1, R + 1, B + 1, 1); road(L - 1, Math.min(top, ...SY) + 1, L + 1, Math.max(bot + 1, ...SY.map(y => y + 2)), 1); road(R - 1, Math.min(top, ...SY) + 1, R + 1, Math.max(bot + 1, ...SY.map(y => y + 2)), 1);
    NR.slice(1).concat(SR).forEach(y => road(L - 1, y + 1, R + 1, y + 2, 1)); SY.forEach(y => { if (y === mid - 2) return; road(2, y + 1, L, y + 2, 1); road(R, y + 1, w - 3, y + 2, 1); });
    road(2, mid - 1, I.x0 + 1, mid + 2, 2); road(I.x1 - 1, mid - 1, w - 3, mid + 2, 2); road(NX - 1, top + (sea.has('u') ? 0 : 1), NX + 1, Y + 2, 1); road(cx - 2, Y + h0 - 2, cx + 1, bot + 1, 2);
    const outs = map.gates.concat(map.view || []); outs.forEach(g => { const k = g.legacy || g.side === 'd' || g.view && g.side !== 'u' ? 2 : 1; if (g.side === 'l') road(0, g.a0, L, g.a1, k); else if (g.side === 'r') road(R, g.a0, w - 1, g.a1, k); else if (g.side === 'u') road(g.a0, 0, g.a1, U, k); else road(cx - 2, B, cx + 1, h - 1, k); });
    // 2) 새 던전 입구: 북쪽 고리 길가
    if (nk) { const DG = T.DUNGEON.dg_cave, dw = DG.t[0].length, dh = DG.t.length, x0 = cx + 8, y0 = U - 2 - dh; for (let y = y0 - 1; y < U - 1; y++) for (let x = x0 - 1; x <= x0 + dw; x++) { set(x, y, 0); pk[y * w + x] = 5; }
      DG.t.forEach((r, j) => [...r].forEach((ch, i) => set(x0 + i, y0 + j, ch === 'D' ? 13 : ch === '.' ? 1 : 10))); road(x0, U - 2, x0 + dw - 1, U - 2, 5); map.dgs.push({ k: 'dg_cave', x: x0, y: y0, to: D.ND[nk].entry }); map.props.push({ n: 'n_dg_cave', x: x0, y: y0, fw: dw, fh: dh, pw: DG.n, label: D.ND[nk].name, lm: true, glow: D.ND[nk].color }); }
    // 3) 성 밖의 동네: 길가 자리마다 집(절반) · 그 나라 건물(열에 둘) · 대숲과 돌이 있는 뜰(열에 셋)을 섞음 (선생님 12/30 13:06 "집들만 빼곡히 … 다 비슷해보여 … 나무랑 돌들도 넣어서 자연스럽게")
    const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, bag = src => { let b = [], last; return () => { if (!b.length) b = mix(src); let i = b.length - 1; const nm = q => (Array.isArray(q) ? q[0].replace(/b$/, '') : 0); while (i > 0 && last && nm(b[i]) && nm(b[i]) === nm(last)) i--; last = b.splice(i, 1)[0]; return last; }; };
    const kind = bag('hhhhhggGss'.split('')), nextH = bag(LK.house.concat(LK.hut)), nextS = bag(LK.spot.concat([['stall']])), yards = [], made = {};
    const home = (x, yb) => { for (let y = yb - 4; y <= yb; y++) for (let i = x; i < x + 6; i++) if (i < 0 || y < 0 || i >= w || ![0, 2, 5].includes(at(i, y))) return; for (let i = x; i < x + 6; i++) if (at(i, yb + 1) !== 1) return;
      const k = kind(); if (k === 'g' || k === 'G') { yards.push([x, yb, k === 'G']); return; }
      let H = k === 's' ? nextS() : nextH(); if (k === 's') { const m = made[H[0]] = (made[H[0]] || 0) + 1; if (m > (H[4] || 2)) H = nextH(); } const own = LK.spot.includes(H); map.lots.push([x + 3, yb + 1.6]);
      if (H[0] === 'stall') { const q = LK.stall; for (const X of [x, x + 3]) { for (let i = 0; i < 3; i++) set(X + i, yb, 10); map.props.push({ n: q[0], x: X, y: yb, fw: 3, fh: 1, pw: q[1] * 0.8, flip: X > x }); } for (let i = x - 1; i <= x + 6; i++) if (i >= 0 && i < w && !pk[yb * w + i]) pk[yb * w + i] = 7; return; }
      const x0 = x + (H[2] < 6 && rnd() < 0.5 ? 1 : 0), y0 = yb - H[3] + 1, flat = /pool/.test(H[0]);
      if (!flat) for (let y = yb - 1; y <= yb; y++) for (let i = x0 - 1; i <= x0 + H[2]; i++) if (i >= 0 && i < w && !pk[y * w + i]) pk[y * w + i] = 7;
      for (let y = y0; y <= yb; y++) for (let i = x0; i < x0 + H[2]; i++) set(i, y, 10); map.props.push(Object.assign({ n: H[0], x: x0, y: y0, fw: H[2], fh: H[3], pw: H[1] }, flat ? { flat: true } : own ? {} : { house: true, ap: 1 })); };
    NR.forEach(y => { for (let x = NX - 8; x > L + 1; x -= 7) home(x, y); for (let x = NX + 3; x + 5 < R - 1; x += 7) home(x, y); }); SR.forEach((y, i) => { const g = i ? 0 : 2; for (let x = cx - 9 - g; x > L + 1; x -= 7) home(x, y); for (let x = cx + 3 + g; x + 5 < R - 1; x += 7) home(x, y); });
    SY.forEach(y => { [L - 8, L - 15].forEach(x => x > 0 && home(x, y)); [R + 3, R + 10].forEach(x => x + 6 < w && home(x, y)); });
    { const q = LK.over, yb = B + 5; q[2].forEach(d => set(cx + d, yb, 10)); map.props.push({ n: q[0], x: cx - 4, y: yb, fw: 8, fh: 1, pw: q[1], thru: true }); }   // 남쪽 큰길의 붉은 문(일본)·패루(중국): 밑으로 지나감
    // 4) 성문과 성벽 앞을 비우고, 가로등과 나무를 심음
    const gateBox = [[I.x0 - 3, mid - 6, I.x0 + 4, mid + 8], [I.x1 - 4, mid - 6, I.x1 + 3, mid + 8], [NX - 7, I.y0 - 5, NX + 7, I.y0 + 10], [cx - 8, I.y1 - 10, cx + 7, I.y1 + 2]], bare = (x, y) => gateBox.some(q => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]) || x >= I.x0 - 2 && x <= I.x1 + 2 && y >= I.y0 - 2 && y <= I.y1 + 1 && (x < I.x0 + 4 || x > I.x1 - 4 || y < I.y0 + 7 || y > I.y1 - 6);
    const clr = q => { if (!bare(q[0], q[1])) return true; if (at(q[0], q[1]) !== 1) set(q[0], q[1], pk[q[1] * w + q[0]] ? 1 : 0); return false; }; map.trees = map.trees.filter(clr); map.lamps = map.lamps.filter(clr);
    map.props = map.props.filter(p => p.n !== LK.pot[0] || !bare(p.x, p.y) || (set(p.x, p.y, pk[p.y * w + p.x] ? 1 : 0), false));
    const lamp = (x, y) => { if (x > 1 && x < w - 2 && y > 2 && y < h - 2 && [0, 5].includes(at(x, y)) && !bare(x, y)) { set(x, y, 10); map.lamps.push([x, y]); } };
    [[I.x0 - 2, mid - 3], [I.x1 + 2, mid - 3]].forEach(([x, y]) => { set(x, y, 10); map.lamps.push([x, y]); }); SY.forEach((y, i) => { if (y === mid - 2) return; [L - 9, R + 9].forEach(x => lamp(x + i % 2 * 5 - 2, y + 3)); }); NR.slice(1).concat(SR).forEach(y => { for (let x = L + 6; x < R - 3; x += 11) lamp(x, y + 3); });
    const put = (x, y, q, k) => { set(x, y, 2); map.trees.push([x, y, q[0], q[1] * k * (0.92 + rnd() * 0.16), rnd() < 0.5]); }, out = (x, y) => x < I.x0 || x > I.x1 || y < I.y0 - 1 || y > I.y1, C = [], hide = (x, y) => map.props.some(p => p.lm && p.pw < 400 && x > p.x - 2 && x < p.x + p.fw + 1 && y > p.y && y < p.y + p.fh + 4);
    // 뜰: 대숲이나 큰 돌, 그 곁의 나무와 작은 물건. 빈 풀밭에는 돌을 드문드문
    const stone = (q, x, y) => { const f = q[2]; for (let i = 0; i < f; i++) if (x + i < 1 || x + i > w - 2 || y < 3 || y > h - 3 || ![0, 5].includes(at(x + i, y)) || bare(x + i, y)) return false; for (let i = 0; i < f; i++) set(x + i, y, 10); map.props.push({ n: q[0], x, y, fw: f, fh: 1, pw: q[1], flip: rnd() < 0.5 }); return true; }, near = (x, y) => map.trees.some(q => Math.hypot(q[0] - x, q[1] - y) < 2);
    const nextR = bag(LK.rock), nextD = bag(LK.deco), nextT = bag(LK.tree.concat(LK.bloom)), tr = (x, y, k) => { if ([0, 5].includes(at(x, y)) && !bare(x, y)) put(x, y, nextT(), k); };
    yards.forEach(([x, yb, bam]) => { const f = rnd() < 0.5, X = (i, n) => x + (f ? 6 - i - n : i); if (bam) { stone(['n_bamboo', 158, 4], X(0, 4), yb - 1); stone(nextD(), X(5, 1), yb); tr(X(5, 1), yb - 3, 0.62); } else { const q = nextR(); stone(q, X(1, q[2]), yb - 1); tr(X(0, 1), yb - 3, 0.72); tr(X(5, 1), yb - 2, 0.66); stone(nextD(), X(4, 2), yb); } });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (out(x, y) && [0, 5].includes(at(x, y))) { const edge = x === 0 && !sea.has('l') || x === w - 1 && !sea.has('r') || y === 0 && !sea.has('u') || y === h - 1 && !sea.has('d'); if (edge) { if ((x + y) % 2) set(x, y, 2); else put(x, y, LK.tree[(x * 7 + y * 3) % LK.tree.length], y === h - 1 ? 0.5 : 0.95); } else if (!pk[y * w + x]) C.push([x, y]); }
    for (let i = C.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [C[i], C[j]] = [C[j], C[i]]; }
    const all = LK.tree.concat(LK.bloom); for (const [k, gap] of [[0.8, 3.2], [0.6, 2.3]]) for (const [x, y] of C) { if (at(x, y) === 2 || bare(x, y) || hide(x, y) || sea.has('l') && x < 2 || sea.has('r') && x > w - 3 || sea.has('u') && y < 2 || sea.has('d') && y > h - 3) continue; let bad = map.trees.some(q => Math.hypot(q[0] - x, (q[1] - y) * 1.2) < gap); for (let j = -1; j <= 3 && !bad; j++) for (let i = -1; i <= 1; i++) { const v = at(x + i, y - j); if (v === 1 && j < 2 && j >= 0 || v === 10 || v === 13) bad = true; } if (!bad) put(x, y, all[Math.floor(rnd() * all.length)], k); }
    { let n = 0; const F = []; for (let y = 4; y < h - 3; y++) for (let x = 2; x < w - 4; x++) if ([0, 5].includes(at(x, y)) && !pk[y * w + x]) F.push([x, y]); for (const [x, y] of mix(F)) { if (n >= 26) break; if (near(x, y) || hide(x, y) || map.props.some(p => p.x < x + 4 && p.x + p.fw > x - 3 && p.y < y + 5 && p.y + p.fh > y - 2)) continue; if (stone([n % 4 ? 'n_rock' : 'n_boulder', n % 4 ? 38 + rnd() * 26 : 78, 2], x, y)) n++; } }
    C.forEach(([x, y]) => { if (at(x, y) === 0 && rnd() < 0.16) set(x, y, 5); });
    map.hellAt = [X + 63.5, mid + 2.4]; map.folkAt.push([L + 0.4, mid + 13, 2], [R + 0.4, mid - 9, 3], [cx + 9, B + 0.6, 0]);
    // 5) 바다 → 성벽 → 다닐 수 없는 풀밭 막기
    map.startL = { x: 2.5 * TS, y: (mid + 1) * TS }; map.startR = { x: (w - 2.5) * TS, y: (mid + 1) * TS }; HB.grow(map, D); map.plazas.pop(); const dx = pin.x, dy = pin.y, N = GATE[M.name] || (jp ? ['서문', '동문', '가라메문', '오테문'] : ['서문', '동문', '북문', '남문']);
    I.x0 += dx; I.x1 += dx; I.y0 += dy; I.y1 += dy; T.layWall(map, Object.assign(I, { nat: M.nat, names: { l: N[0], r: N[1], u: N[2], d: N[3] } }), [['l', mid + dy + 1], ['r', mid + dy + 1], ['u', NX + dx], ['d', cx + dx]]);
    for (let y = I.y0 - 1; y <= I.y1; y++) for (let x = I.x0; x <= I.x1; x++) if (map.at(x, y) === 10 && (y < I.y0 + 3 || y > I.y1 - 4 || x < I.x0 + 2 || x > I.x1 - 2)) map.pk[y * map.w + x] = 0;
    { const W = map.w, H = map.h, t = map.t, seen = new Uint8Array(W * H), q = [[cx + dx, map.mid]]; seen[map.mid * W + cx + dx] = 1; while (q.length) { const [x, y] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= W || b >= H || seen[b * W + a] || T.SOLID[t[b * W + a]]) return; seen[b * W + a] = 1; q.push([a, b]); }); } for (let i = 0; i < W * H; i++) if (!seen[i] && !T.SOLID[t[i]]) t[i] = 10; }
    return map;
  }

  /* ================= 땅 그리기 ================= */
  const pats = {};
  function pat(name, T) {   // 이어 붙는 무늬 128×128
    if (pats[name]) return pats[name]; const [c, x] = T.mk(128, 128), r = T.seeded('pat-' + name), P = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    if (name === 'plank') { for (let j = 0; j < 16; j++) { const col = T.shade('#A8683C', (r() - 0.5) * 0.2); P(0, j * 8, 128, 8, col); P(0, j * 8, 128, 1, T.shade(col, 0.25)); P(0, j * 8 + 7, 128, 1, '#5E3418'); } }
    if (name === 'water') { P(0, 0, 128, 128, '#3FA3B4'); for (let k = 0; k < 46; k++) { const X = r() * 128 | 0, Y = r() * 128 | 0, W = 8 + r() * 20 | 0; [0, 128, -128].forEach(o => { P(X + o, Y, W, 2, 'rgba(190,240,240,.35)'); P(X + o + 4, Y + 3, W, 1, 'rgba(10,70,100,.25)'); }); } }
    return (pats[name] = c);
  }
  function paint(map, T) {
    const { w, h, at, pk, M } = map, jp = M.nat === 'jp', N = M.nat, W = w * TS, H = h * TS, [c, x] = (T.ground || T.mk)(W, H), rnd = T.seeded('ncp-' + map.id), P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); };
    const LK = window.GoRPGAsia.LOOK[N || 'kr'], K = map.nc, img = T.img79, need = [];
    const VG = T.VG || window.GoRPGVGround, tx = (n, z) => VG.pat(x, T, n, need, z), grass = tx('grass') || '#7A9440', soft = K === 'small', wat = x.createPattern(pat('water', T), 'repeat');
    // 1) 풀밭
    x.fillStyle = grass; x.fillRect(0, 0, W, H); P(0, 0, W, H, jp ? 'rgba(40,90,40,.14)' : 'rgba(110,110,30,.12)');
    map.water = []; map.seaW = false; map.glows = []; map.objs = [];
    if (!T.dry) { const nz = T.noise2('nc-' + map.id), [nc, nx] = T.mk(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const n = nz(i * 2, y * 2, 5); nx.fillStyle = n < 0.5 ? `rgba(20,30,0,${((0.5 - n) * 0.32).toFixed(3)})` : `rgba(255,250,200,${((n - 0.5) * 0.22).toFixed(3)})`; nx.fillRect(i, y, 1, 1); } x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(nc, 0, 0, W, H); x.restore(); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (!pk[y * w + i] && at(i, y) !== 1 && rnd() < 0.22) VG.tuft(x, i * TS + rnd() * 30, y * TS + 8 + rnd() * 22, 6 + rnd() * 6, false, rnd);
    /* 2) 집터 흙 → 그 위에 돌길 (길·마당·집터가 한 덩어리로 이어짐) */
    const kind = f => q => { for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (f(pk[y * w + i], at(i, y), i, y)) { let n = 1; while (i + n < w && f(pk[y * w + i + n], at(i + n, y), i + n, y)) n++; q.fillRect(i * TS - 1, y * TS - 1, n * TS + 2, TS + 2); i += n - 1; } };
    const homes = map.props.filter(p => p.ap).map(p => [(p.x + p.fw / 2) * TS, (p.y + p.fh) * TS, p.pw]).concat(map.buildings.map(b => [(b.x + b.w / 2) * TS, (b.y + b.h) * TS, b.w * TS + 30]), [map.forge, map.station].filter(Boolean).map(b => [(b.x + b.w / 2) * TS, (b.y + b.h) * TS, b.w * TS + 50]));
    const lots = q => { kind(k => k === 7)(q); homes.forEach(([a, b, ww]) => { q.beginPath(); q.ellipse(a, b - 6, ww * 0.55, 32, 0, 0, 7); q.fill(); }); }, road = (k, v) => k > 0 && k < 6 || v === 7;
    const earth = q => { lots(q); kind(road)(q); }, M0 = VG.mask(T, W, H, earth, { blur: 24, rag: 0.6, soft: 0.3, grow: 0.14, hole: 5 }), M1 = VG.mask(T, W, H, earth, { blur: 20, rag: 0.6, soft: 0.13, hole: 5 });
    VG.fill(x, T, W, H, M0, '#4E4A1C', 0.34); VG.fill(x, T, W, H, M1, tx(soft ? 'dirt' : 'yard') || '#CDB280'); VG.trim(x, M1, rnd, false, soft ? 1 : 0.6);
    if (soft) VG.fill(x, T, W, H, VG.mask(T, W, H, lots, { blur: 34, rag: 0.5, soft: 0.3 }), tx('yard') || '#CDB280', 0.85);
    else { const lay = (f, tex, tint) => { const m = VG.mask(T, W, H, kind(f), { blur: 9, rag: 0.42, soft: 0.13, grow: 0.06 }); VG.fill(x, T, W, H, m, 'rgba(52,36,16,.55)', 1, 3); VG.fill(x, T, W, H, m, tex); if (tint) VG.fill(x, T, W, H, m, tint); };
      const lane = tx('dirt') || '#C4A878', main = tx('slab', 0.7) || '#C9BFA8', sq = jp ? tx('cob', 0.75) || '#BDB29C' : tx('slab', 0.95) || '#C9BFA8';
      lay(k => k === 1 || k === 5, lane, 'rgba(255,238,200,.10)'); lay(k => k === 2, main, 'rgba(196,140,70,.20)'); lay(k => k === 3, sq, 'rgba(226,176,104,.18)'); lay(k => k === 4, main, 'rgba(255,252,240,.34)'); }
    homes.forEach(([a, b, ww]) => { const y1 = Math.floor(b / TS); if (!soft && at(Math.floor(a / TS), y1) !== 1) VG.steps(x, T, a, b, b + 60, rnd, false); });
    // 꽃
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (at(i, y) === 5) for (let k = 0; k < 3; k++) { const a = i * TS + 3 + rnd() * 24, b = y * TS + 3 + rnd() * 20, col = LK.petal[Math.floor(rnd() * LK.petal.length)]; VG.tuft(x, a, b + 7, 6, false, rnd); x.fillStyle = col; for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(a + Math.cos(q * 1.257) * 1.9, b + Math.sin(q * 1.257) * 1.6, 1.5, 0, 7); x.fill(); } x.fillStyle = '#FFE45C'; x.beginPath(); x.arc(a, b, 1.1, 0, 7); x.fill(); }
    // 3) 물길: 물 → 석축 → 다리
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { if (pk[y * w + i] > 7 && pk[y * w + i] !== 14) continue; if (at(i, y) === 4) { P(i * TS, y * TS, TS, TS, wat); map.water.push([i, y]); } else if (pk[y * w + i] === 6 || pk[y * w + i] === 14) P(i * TS, y * TS, TS, TS, jp ? x.createPattern(pat('plank', T), 'repeat') : tx('slab') || '#C9BFA8'); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const X = i * TS, Y = y * TS, k = pk[y * w + i], v = at(i, y); if (k > 7) continue;
      if (v === 4) { if (at(i, y - 1) !== 4) { P(X, Y, TS, 5, '#D8CBAA'); P(X, Y + 5, TS, 11, '#8D7C5E'); for (let q = 0; q < 4; q++) P(X + q * 8 + (q % 2), Y + 6 + (q % 2) * 4, 6, 4, '#A5936F'); P(X, Y + 16, TS, 3, 'rgba(10,50,70,.45)'); } if (at(i, y + 1) !== 4) { P(X, Y + 26, TS, 6, '#D8CBAA'); P(X, Y + 25, TS, 1, 'rgba(255,255,255,.5)'); } if (at(i - 1, y) !== 4) P(X, Y, 5, TS, '#D8CBAA'); if (at(i + 1, y) !== 4) P(X + 27, Y, 5, TS, '#D8CBAA'); if (rnd() < 0.12) { P(X + 8, Y + 18, 9, 6, '#4F9A4A'); P(X + 10, Y + 18, 5, 2, '#7CC46A'); if (rnd() < 0.5) P(X + 11, Y + 15, 4, 4, '#F49AC0'); } } }
    // 다리 난간
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (pk[y * w + i] === 6) { const X = i * TS, Y = y * TS, a = jp ? '#C8382E' : '#F6F1E4', b = jp ? '#7E1E18' : '#B7A98A'; [[-1, X - 3], [1, X + 27]].forEach(([d, q]) => { if (pk[y * w + i + d] === 6) return; P(q, Y, 8, TS, b); P(q, Y, 6, TS, a); P(q - 1, Y + 4, 10, 8, a); P(q - 1, Y + 12, 10, 3, b); P(q + 1, Y + 1, 6, 3, jp ? '#E8C34A' : '#FFFFFF'); }); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (pk[y * w + i] === 14) [[-1, y * TS - 4], [1, y * TS + 25]].forEach(([d, q]) => { if (pk[(y + d) * w + i] === 14) return; P(i * TS, q, TS, 9, jp ? '#7E1E18' : '#B7A98A'); P(i * TS, q, TS, 6, jp ? '#C8382E' : '#F6F1E4'); P(i * TS + 12, q - 3, 8, 12, jp ? '#C8382E' : '#F6F1E4'); });   // 가로로 건너는 다리
    window.GoRPGHarbor.paint(map, x, T);
    // 4) 땅에 붙은 그림자
    map.props.forEach(p => { if (p.wet || p.flat || p.thru) return; VG.ao(x, (p.x + p.fw / 2) * TS, (p.y + p.fh) * TS + 1, p.pw * (p.ap || p.lm ? 1 : 0.86), p.ap || p.lm ? 1 : 0.6); }); homes.slice(map.props.filter(p => p.ap).length).forEach(([a, b, ww]) => VG.ao(x, a, b + 3, ww)); VG.free();
    // 5) 성벽
    if (K !== 'small') { const wa = map.wallArt || (jp ? 'n_wall_jp' : ''); if (wa && !img(wa)) need.push(wa); if (map.cityWall) T.wallImgs(map.cityWall).forEach(n => { if (!img(n)) need.push(n); }); if (!(map.cityWall && K === 'big')) walls(map, T, x); if (map.cityWall) T.cityWall(map, x, ''); (map.sideWalls || []).forEach(q => sideWall(x, T, map, q)); }
    // 6) 세우는 것들
    map.buildings.forEach(b => { if (b.noArt) return; map.objs.push({ img: { width: b.w * TS + 34, height: 220 }, x: b.x * TS - 17, y: (b.y + b.h) * TS - 214, sy: (b.y + b.h) * TS - 1, b }); map.glows.push({ x: (b.door.x + 0.5) * TS, y: (b.y + b.h - 1) * TS, r: 80, col: '#FFD27A' }); });
    if (map.forge) { const f = map.forge; map.objs.push({ img: { width: 150, height: 150 }, x: f.x * TS - 22, y: (f.y + f.h) * TS - 146, sy: (f.y + f.h) * TS - 1, forge: f }); map.glows.push({ x: (f.x + 0.7) * TS, y: (f.y + 1.2) * TS, r: 80, col: '#FF8A3D' }); }
    if (map.station) { const s = map.station; map.objs.push({ station: s, img: { width: s.w * TS + 66, height: 220 }, x: s.x * TS - 33, y: (s.y + s.h) * TS - 214, sy: (s.y + s.h) * TS - 1 }); }
    map.props.forEach(p0 => { const p = VG.prop(p0), cx = (p.x + p.fw / 2) * TS, by = (p.y + p.fh) * TS + 2, hh = p.pw * (p.house ? 1.12 : p.pw > 400 ? 0.8 : 2.2); map.objs.push({ p79: p.n, pw: p.pw, flip: p.flip, cx, by, img: { width: p.pw, height: hh }, x: cx - p.pw / 2, y: by - hh, sy: by - 3, label: p.label }); if (p.glow) [-0.32, 0, 0.32].forEach(k => map.glows.push({ x: cx + k * p.pw, y: by - 60, r: 130, col: p.glow })); if (p.house && !soft) map.glows.push({ x: cx, y: by - 40, r: 90, col: '#FFC46A' }); });
    map.trees.forEach(([tx, ty, im, S, fl]) => { const bx = tx * TS + 16, by = (ty + 1) * TS - 2; x.fillStyle = 'rgba(20,30,10,.26)'; x.beginPath(); x.ellipse(bx + 3, by - 2, S * 0.26, 7, 0, 0, 7); x.fill(); map.objs.push({ jj: 'deco', im, dw: S, flip: fl, noSh: true, img: { width: S, height: S * 1.2 }, x: bx - S / 2, y: by - S * 1.2, sy: by, bx, by }); });
    map.lamps.forEach(([lx, ty]) => { const q = VG.prop({ n: LK.lamp[0], pw: LK.lamp[1] }), L = [q.n, q.pw], cx = lx * TS + 16, by = (ty + 1) * TS - 2; VG.ao(x, cx, by + 1, 30, 0.5); map.objs.push({ p79: L[0], pw: L[1], cx, by, img: { width: L[1], height: 110 }, x: cx - L[1] / 2, y: by - 110, sy: by - 1 }); map.glows.push({ x: cx, y: by - 62, r: 74, col: '#FFB45A' }); });
    if (map.way) map.objs.push({ way: true, img: { width: 200, height: 176 }, x: map.way.x - 100, y: map.way.y - 170, sy: map.way.y });
    // 출구 빛
    const glow = (cx, cy, rx, ry) => { x.save(); x.translate(cx, cy); x.scale(rx / ry, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, ry); g.addColorStop(0, 'rgba(255,250,215,.38)'); g.addColorStop(1, 'rgba(255,245,200,0)'); x.fillStyle = g; x.fillRect(-ry, -ry, ry * 2, ry * 2); x.restore(); };
    window.GoRPGHarbor.objs(map); map.gates.forEach(g => { if (g.zone) return; const m = (g.a0 + g.a1 + 1) / 2 * TS; if (g.side === 'l') glow(0, m, 130, 90); else if (g.side === 'r') glow(W, m, 130, 90); else glow(m, g.side === 'u' ? 0 : H, 90, 110); });
    map.objs.sort((a, b) => a.sy - b.sy); map.mini = mini(map, T);
    if (need.length && !map.texWait && !T.ground) { map.texWait = true; window.GoRPGVGround.whenReady(T, need, () => { map.texWait = false; map.ground = paint(map, T); window.GoRPGShops.art(map); map.gv = (map.gv | 0) + 1; }); }
    return c;
  }
  function mini(map, T) { const { w, h, at, pk } = map, [c, x] = T.mk(w, h), jp = map.M.nat === 'jp'; for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = at(i, y), k = pk[y * w + i]; x.fillStyle = k === 8 ? '#F0D898' : k === 10 ? '#C08A4E' : v === 4 ? '#4FB4C8' : v === 7 ? '#FFD27A' : v === 6 ? '#E0913A' : v === 9 ? '#FF8A3D' : v === 11 ? '#9AE6FF' : v === 2 ? '#3E7A34' : k === 4 ? '#FFF6DC' : k ? '#E6D3A4' : v === 10 ? (jp ? '#5E78B0' : '#C2583E') : '#7DB455'; x.fillRect(i, y, 1, 1); } return c; }

  /* 성벽: 위 = 벽 앞면(땅 그림) · 양옆 = 위에서 본 벽 · 아래 = 사람 앞을 가리는 벽(objs) */
  function face(x, T, jp, X, Y, W, H) {
    const P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); };
    if (jp || T.wa) { const im = T.img79(T.wa || 'n_wall_jp'); P(X, Y, W, H, '#E9E2D2'); P(X, Y, W, 14, '#454C5C'); if (im) { const iw = im.width * H / im.height; x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; for (let a = 0; a < W; a += iw) { const q = Math.min(iw, W - a); x.drawImage(im, 0, 0, im.width * q / iw, im.height, X + a, Y, q, H); } x.restore(); } }
    else { P(X, Y, W, H, '#A8764E'); for (let b = 14, j = 0; b < H; b += 8, j++) { P(X, Y + b, W, 1, '#7A5030'); for (let a = X + (j % 2) * 10; a < X + W; a += 20) P(a, Y + b, 1, 8, '#7A5030'); P(X, Y + b + 1, W, 1, 'rgba(255,220,170,.22)'); } for (let a = X; a < X + W; a += 32) { P(a, Y, 21, 14, '#C08C60'); P(a, Y, 21, 3, '#E8BE8C'); P(a + 18, Y, 3, 14, '#8A5C38'); } P(X, Y + 13, W, 3, '#6A4226'); }
    P(X, Y + H - 4, W, 4, 'rgba(20,14,30,.35)');
  }
  // 궁궐 담 옆면 (위에서 본 모습) · capital.js
  function sideWall(x, T, map, [tx, y0, y1]) {
    const X = tx * TS + 6, Y = y0 * TS - 30, L = (y1 - y0 + 1) * TS + 30, P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); }, cn = map.M.nat !== 'jp', roof = cn ? ['#B8862C', '#8A5E1A', '#E8BC54'] : ['#3B4356', '#20283A', '#6A7690'];
    P(X - 3, Y, 26, L, 'rgba(30,18,10,.32)'); P(X, Y, 20, L, roof[0]); for (let b = 0; b < L; b += 9) { P(X, Y + b, 20, 1, roof[1]); P(X, Y + b + 1, 20, 1, roof[2]); } P(X + 8, Y, 4, L, roof[1]); P(X + 9, Y, 2, L, roof[2]);
  }
  function walls(map, T, x) {
    const I = map.inner || { x: 0, y: 0, w: map.w, h: map.h }, { w, h } = I, gates = map.gates.concat(map.view || []).map(g => { const o = g.side === 'u' || g.side === 'd' ? I.x : I.y; return { side: g.side, a0: (g.zone ? g.wa0 : g.a0) - o, a1: (g.zone ? g.wa1 : g.a1) - o }; }), jp = map.M.nat === 'jp', W = w * TS, H = h * TS, P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); };
    x.save(); x.translate(I.x * TS, I.y * TS); T = Object.assign({}, T, { wa: map.wallArt && map.M.nat !== 'cn' && map.M.nat !== 'ju' ? map.wallArt : '' });
    const runs = (s, n) => { const o = []; let a = 0; for (let k = 0; k <= n; k++) if (k === n || gates.some(g => g.side === s && k >= g.a0 && k <= g.a1)) { if (k > a) o.push([a, k - a]); a = k + 1; } return o; };
    runs('u', w).forEach(([a, n]) => { face(x, T, jp, a * TS, 0, n * TS, 3 * TS - 6); const g = x.createLinearGradient(0, 3 * TS - 6, 0, 3 * TS + 18); g.addColorStop(0, 'rgba(20,14,30,.4)'); g.addColorStop(1, 'rgba(20,14,30,0)'); x.fillStyle = g; x.fillRect(a * TS, 3 * TS - 6, n * TS, 24); });
    ['l', 'r'].forEach(s => runs(s, h).forEach(([a, n]) => { const X = s === 'l' ? 0 : W - 2 * TS, Y = a * TS + (a ? 0 : 0), L = n * TS; if (jp || T.wa) { P(X, Y, 64, L, '#454C5C'); for (let b = 0; b < L; b += 8) { P(X, Y + b, 64, 1, '#262B36'); P(X, Y + b + 1, 64, 2, '#6C7488'); } P(X + 29, Y, 6, L, '#262B36'); P(X + 30, Y, 3, L, '#8C95A8'); } else { P(X, Y, 64, L, '#C9A07A'); for (let b = 0; b < L; b += 16) { P(X + 12, Y + b, 40, 1, '#A07A52'); } for (let b = 0; b < L; b += 32) [X, X + 52].forEach(q => { P(q, Y + b, 12, 21, '#E0B486'); P(q, Y + b + 18, 12, 3, '#8A5C38'); P(q, Y + b + 21, 12, 11, '#A8764E'); }); }
      P(s === 'l' ? X + 60 : X, Y, 4, L, 'rgba(30,18,10,.4)'); if (a + n < h) face(x, T, jp, X, Y + L - 58, 64, 58); }));
    runs('d', w).forEach(([a, n]) => { const [c, q] = T.mk(n * TS, 84); face(q, T, jp, 0, 0, n * TS, 84); map.objs.push({ img: c, x: (a + I.x) * TS, y: H - 84 + I.y * TS, sy: H - 40 + I.y * TS, wall: true }); });
    x.restore();
  }
  window.GoRPGNatCity = { make, paint, SIZE, pat };
})();
