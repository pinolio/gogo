/* 일본·중국의 도시와 마을 (선생님 12/27 00:24 "화려하고 세련되게, 큰 도시는 맵을 크게")
 *  · 한반도 마을을 넓히던 방식 대신, 바둑판 큰길을 먼저 놓고 길을 따라 정면 그림의 집을 줄지어 세움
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
    const LK = window.GoRPGAsia.LOOK[M.nat], K = sizeOf(M), Z = SIZE[K], { w, h, mid, cx } = Z, rnd = T.seeded('nat-' + M.id), hs = hash(M.name), jp = M.nat === 'jp';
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
    if (map.exitL) road(0, mid - 1, 3, mid + (K === 'small' ? 1 : 2), K === 'small' ? 5 : 2); if (map.exitR) road(w - 4, mid - 1, w - 1, mid + (K === 'small' ? 1 : 2), K === 'small' ? 5 : 2);
    { const s = VIEW[M.name]; if (s && !gs.some(g => g.side === s)) { const c = s === 'u' ? (K === 'big' ? 20 : 18) : cx, v = { side: s, to: null, view: true, river: RIV.has(M.name), a0: s === 'u' ? c - 1 : s === 'd' ? cx - lk - 1 : mid - 1, a1: s === 'u' ? c + 1 : s === 'd' ? cx + lk : mid + 2 }; map.view = v;
      if (s === 'u') road(c - 1, 0, c + 1, mid, 1); else if (s === 'd') road(cx - lk, h - 4, cx + lk - 1, h - 1, 2); else if (s === 'l') road(0, mid - 1, 3, mid + 2, 2); else road(w - 4, mid - 1, w - 1, mid + 2, 2); } }
    map.gates = gs; const open = (s, k) => gs.concat(map.view || []).some(g => g.side === s && k >= g.a0 && k <= g.a1);
    // 가장자리: 도시 = 성벽, 작은 마을 = 숲
    if (K !== 'small') { for (let x = 0; x < w; x++) { for (let y = 0; y < 3; y++) if (!open('u', x)) { set(x, y, 10); pk[y * w + x] = 0; } for (const y of [h - 2, h - 1]) if (!open('d', x)) { set(x, y, 10); pk[y * w + x] = 0; } } for (let y = 0; y < h; y++) { for (const x of [0, 1]) if (!open('l', y)) { set(x, y, 10); pk[y * w + x] = 0; } for (const x of [w - 2, w - 1]) if (!open('r', y)) { set(x, y, 10); pk[y * w + x] = 0; } } }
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
    if (LK.gate && K !== 'small' && gs.concat(map.view || []).some(g => g.side === 'd')) arch(LK.gate.n, h - 5, K === 'big' ? 268 : 206, lk + 1);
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
    if (nk) { const tall = map.props.filter(p => p.lm), DG = T.DUNGEON.dg_cave, dw = DG.t[0].length, dh = DG.t.length, free = (x, y) => x > 1 && y > 2 && x < w - 2 && y < h - 2 && (FREE.has(at(x, y)) || at(x, y) === 2) && at(x, y) !== 1 && !kept(x, y) && !used.some(u => x >= u[0] && x <= u[2] && y >= u[1] && y <= u[3]); let best = null;
      for (let y0 = 3; y0 < h - dh - 4; y0++) for (let x0 = 2; x0 < w - dw - 2; x0++) {
        let ok = true; for (let y = y0; y < y0 + dh + 1 && ok; y++) for (let x = x0; x < x0 + dw; x++) if (!free(x, y)) { ok = false; break; } if (!ok) continue;
        let n = 1; const row = y => [2, 3, 4].map(i => at(x0 + i, y)); while (n < 14 && !row(y0 + dh + n).every(v => v === 1) && [2, 3, 4].every(i => free(x0 + i, y0 + dh + n))) n++; if (!row(y0 + dh + n).every(v => v === 1)) continue;
        const d = Math.hypot(x0 + dw / 2 - cx, (y0 + dh - mid) * 1.4) + n * 2 + tall.reduce((v, p) => v + 9 * Math.max(0, Math.min(x0 + dw + 1, p.x + p.fw + 1) - Math.max(x0, p.x - 1)) * (y0 + dh + 1 > p.y - 13 && y0 < p.y + p.fh), 0); if (!best || d < best[0]) best = [d, x0, y0, n]; }
      if (best) { const [, x0, y0, n] = best, out = (x, y) => x < x0 - 1 || x > x0 + dw || y < y0 || y > y0 + dh + n; map.trees = map.trees.filter(q => out(q[0], q[1])); map.lamps = map.lamps.filter(q => out(q[0], q[1]));
        for (let y = y0; y < y0 + dh + n; y++) for (let x = x0; x < x0 + dw; x++) if (at(x, y) === 2) set(x, y, 0);
        for (let y = y0 + dh; y < y0 + dh + n; y++) for (let x = x0 + 2; x < x0 + 5; x++) { set(x, y, 1); pk[y * w + x] = 5; }
        DG.t.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') set(x0 + i, y0 + j, ch === 'D' ? 13 : 10); }));
        map.dgs.push({ k: 'dg_cave', x: x0, y: y0, to: T.D.ND[nk].entry }); map.props.push({ n: 'dg_cave', x: x0, y: y0, fw: dw, fh: dh, pw: DG.w, label: T.D.ND[nk].name, lm: true, glow: T.D.ND[nk].color }); } }
    // 다닐 수 없는 풀밭은 막음
    const seen = new Uint8Array(w * h), q = [[cx, mid]]; seen[mid * w + cx] = 1; while (q.length) { const [x, y] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h || seen[Y * w + X] || T.SOLID[at(X, Y)]) return; seen[Y * w + X] = 1; q.push([X, Y]); }); }
    for (let i = 0; i < w * h; i++) if (!seen[i] && !T.SOLID[t[i]]) t[i] = 10;
    map.startL = { x: 2.5 * TS, y: (mid + 1) * TS }; map.startR = { x: (w - 2.5) * TS, y: (mid + 1) * TS };
    // 사람 자리: [x, y, 누구] (room.js)
    map.folkAt = K === 'big' ? [[46, 31.6, 0], [62, 31.2, 1], [28, 31.6, 2], [80, 31.4, 3], [45, 43.6, 2], [64, 55.6, 0], [30, 55.4, 3], [78, 43.5, 1]] : K === 'mid' ? [[28, 21.6, 0], [48, 21.4, 1], [12, 33.6, 2], [60, 33.4, 3], [30, 45.4, 1]] : [[19, 16.6, 0], [34, 16.4, 1], [30, 28.4, 2]];
    // 뱃길로 이어지는 쪽 = 바다와 나루터 (harbor.js)
    const HB = window.GoRPGHarbor, sea = new Set(HB.sides(T.D, gs).map(g => g.side)), edgeOf = (x, y) => (x < 2 && sea.has('l') || x > w - 3 && sea.has('r') || y < 2 && sea.has('u') || y > h - 3 && sea.has('d'));
    if (K === 'small' && sea.size) { map.trees = map.trees.filter(q => !edgeOf(q[0], q[1])); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (edgeOf(x, y) && [2, 10].includes(at(x, y))) set(x, y, 0); }
    return HB.grow(map, T.D);
  }

  /* ================= 땅 그리기 ================= */
  const pats = {};
  function pat(name, T) {   // 이어 붙는 무늬 128×128
    if (pats[name]) return pats[name]; const [c, x] = T.mk(128, 128), r = T.seeded('pat-' + name), P = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    const slab = (sw, sh, base, seam, v) => { P(0, 0, 128, 128, seam); for (let j = 0; j < 128 / sh; j++) for (let i = -1; i < 128 / sw + 1; i++) { const X = i * sw + (j % 2 ? sw / 2 : 0), col = T.shade(base, (T.seeded(name + j + '_' + ((i + 128 / sw) % (128 / sw)))() - 0.5) * v); P(X + 1, j * sh + 1, sw - 2, sh - 2, col); P(X + 1, j * sh + 1, sw - 2, 1.5, T.shade(col, 0.22)); P(X + 1, j * sh + 1, 1.5, sh - 2, T.shade(col, 0.12)); P(X + 1, j * sh + sh - 2.5, sw - 2, 1.5, T.shade(col, -0.16)); } for (let k = 0; k < 130; k++) P(r() * 126 | 0, r() * 126 | 0, 2, 1, r() < 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(80,50,20,.14)'); };
    if (name === 'cn1') slab(32, 16, '#C9B48C', '#8F7A56', 0.2);
    if (name === 'cn2') slab(64, 32, '#D8C6A0', '#A08A62', 0.12);
    if (name === 'cn3') { P(0, 0, 128, 128, '#A8906A'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const d = (i + j) % 2, col = T.shade(d ? '#E2D3B0' : '#C99F78', (r() - 0.5) * 0.08); P(i * 32 + 1, j * 32 + 1, 30, 30, col); P(i * 32 + 1, j * 32 + 1, 30, 2, T.shade(col, 0.2)); P(i * 32 + 1, j * 32 + 29, 30, 2, T.shade(col, -0.14)); P(i * 32 + 12, j * 32 + 12, 8, 8, T.shade(col, d ? -0.1 : 0.12)); } }
    if (name === 'cn4' || name === 'jp4') slab(64, 32, name === 'cn4' ? '#F2EBDC' : '#D9D2C0', name === 'cn4' ? '#C4B798' : '#A39A82', 0.05);
    if (name === 'jp1' || name === 'dirt') { const b = name === 'jp1' ? '#D8C49A' : '#C9A673'; P(0, 0, 128, 128, b); for (let k = 0; k < 900; k++) { const q = r(); P(r() * 127 | 0, r() * 127 | 0, q < 0.2 ? 3 : 2, 2, T.shade(b, (r() - 0.55) * 0.34)); } }
    if (name === 'jp2') { P(0, 0, 128, 128, '#A8946C'); for (let j = 0; j < 8; j++) { let X = 0; const ws = j % 2 ? [22, 30, 20, 32, 24] : [30, 22, 28, 20, 28]; ws.forEach(q => { const col = T.shade('#D2C2A0', (r() - 0.5) * 0.18); x.fillStyle = col; x.beginPath(); x.roundRect(X + 1, j * 16 + 1, q - 2, 14, 4); x.fill(); P(X + 4, j * 16 + 2, q - 8, 2, T.shade(col, 0.2)); P(X + 4, j * 16 + 13, q - 8, 1, T.shade(col, -0.2)); X += q; }); } }
    if (name === 'jp3') { P(0, 0, 128, 128, '#E6DABB'); for (let j = 0; j < 128; j += 8) { P(0, j, 128, 2, '#D3C49C'); P(0, j + 2, 128, 1, '#F3EBD3'); } for (let k = 0; k < 200; k++) P(r() * 126 | 0, r() * 126 | 0, 2, 1, 'rgba(150,120,70,.25)'); }
    if (name === 'yardc') slab(32, 32, '#B9A880', '#94835E', 0.1);
    if (name === 'yardj') { P(0, 0, 128, 128, '#C4B48E'); for (let k = 0; k < 700; k++) P(r() * 127 | 0, r() * 127 | 0, 3, 2, T.shade('#C4B48E', (r() - 0.55) * 0.3)); }
    if (name === 'plank') { for (let j = 0; j < 16; j++) { const col = T.shade('#A8683C', (r() - 0.5) * 0.2); P(0, j * 8, 128, 8, col); P(0, j * 8, 128, 1, T.shade(col, 0.25)); P(0, j * 8 + 7, 128, 1, '#5E3418'); } }
    if (name === 'water') { P(0, 0, 128, 128, '#3FA3B4'); for (let k = 0; k < 46; k++) { const X = r() * 128 | 0, Y = r() * 128 | 0, W = 8 + r() * 20 | 0; [0, 128, -128].forEach(o => { P(X + o, Y, W, 2, 'rgba(190,240,240,.35)'); P(X + o + 4, Y + 3, W, 1, 'rgba(10,70,100,.25)'); }); } }
    return (pats[name] = c);
  }
  function paint(map, T) {
    const { w, h, at, pk, M } = map, jp = M.nat === 'jp', N = M.nat, W = w * TS, H = h * TS, [c, x] = T.mk(W, H), rnd = T.seeded('ncp-' + map.id), P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); };
    const LK = window.GoRPGAsia.LOOK[N], K = map.nc, img = T.img79, need = [];
    const grass = img('r0m_ground'); if (!grass) need.push('r0m_ground');
    const mkp = n => x.createPattern(pat(n, T), 'repeat'), PT = { 1: mkp(N + '1'), 2: mkp(N + '2'), 3: mkp(N + '3'), 4: mkp(N + '4'), 5: mkp('dirt'), 6: mkp(jp ? 'plank' : 'cn4'), 7: mkp(jp ? 'yardj' : 'yardc') }, wat = mkp('water');
    // 1) 풀밭
    x.fillStyle = grass ? x.createPattern(grass, 'repeat') : '#6FA548'; x.fillRect(0, 0, W, H); P(0, 0, W, H, jp ? 'rgba(20,60,30,.20)' : 'rgba(50,62,14,.16)');
    // 2) 길·광장·물 (칸마다)
    map.water = []; map.glows = []; map.objs = [];
    const isR = (a, b) => a < 0 || b < 0 || a >= w || b >= h || at(a, b) === 1 || at(a, b) === 7 || pk[b * w + a] > 0 && pk[b * w + a] !== 7;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const X = i * TS, Y = y * TS, v = at(i, y), k = pk[y * w + i];
      if (k > 7) continue; if (v === 4) { P(X, Y, TS, TS, wat); map.water.push([i, y]); continue; }
      if (k) P(X, Y, TS, TS, PT[k]); else if (v === 5 || v === 0) for (let q = 0; q < 2; q++) if (rnd() < 0.5) { const a = X + rnd() * 28, b = Y + rnd() * 26; P(a, b, 2, 4, 'rgba(30,80,20,.45)'); P(a + 2, b + 1, 2, 3, 'rgba(190,230,120,.4)'); } }
    // 집 앞 돌 마당 + 집 그림자
    const apron = (a, b, ww, hh) => { P(a, b, ww, hh, PT[K === 'small' ? 5 : 1]); P(a, b, ww, hh, 'rgba(255,250,230,.14)'); P(a, b + hh - 3, ww, 3, 'rgba(70,45,20,.35)'); P(a, b, ww, 2, 'rgba(255,255,255,.35)'); };
    map.props.filter(p => p.ap).forEach(p => apron(p.x * TS - 8, (p.y + p.fh - 1) * TS, p.fw * TS + 16, TS)); map.buildings.forEach(b => apron(b.x * TS - 10, (b.y + b.h - 1) * TS, b.w * TS + 20, TS)); [map.forge, map.station].forEach(b => b && apron(b.x * TS - 16, (b.y + b.h - 1) * TS, b.w * TS + 32, TS));
    // 3) 길 테두리 돌 · 물가 석축
    const cur = jp ? '#B7AB8E' : '#E3D5B5', soft = K === 'small';
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const X = i * TS, Y = y * TS, k = pk[y * w + i], v = at(i, y); if (k > 7) continue;
      if (k && k < 6) { const e = [!isR(i, y - 1), !isR(i + 1, y), !isR(i, y + 1), !isR(i - 1, y)];
        if (soft) { x.fillStyle = grass ? x.createPattern(grass, 'repeat') : '#6FA548'; e.forEach((on, s) => { if (on) for (let q = 0; q < 32; q += 4) { const d = 2 + Math.floor(rnd() * 4) * 2; if (s === 0) x.fillRect(X + q, Y, 4, d); if (s === 1) x.fillRect(X + 32 - d, Y + q, d, 4); if (s === 2) x.fillRect(X + q, Y + 32 - d, 4, d); if (s === 3) x.fillRect(X, Y + q, d, 4); } }); }
        else { if (e[0]) { P(X, Y, TS, 5, cur); P(X, Y + 5, TS, 2, 'rgba(60,40,20,.35)'); } if (e[2]) { P(X, Y + 26, TS, 6, cur); P(X, Y + 32, TS, 3, 'rgba(30,30,10,.38)'); } if (e[3]) { P(X, Y, 5, TS, cur); P(X + 5, Y, 1, TS, 'rgba(60,40,20,.35)'); } if (e[1]) { P(X + 27, Y, 5, TS, cur); P(X + 32, Y, 3, TS, 'rgba(30,30,10,.28)'); } } }
      if (v === 4) { if (at(i, y - 1) !== 4) { P(X, Y, TS, 5, '#D8CBAA'); P(X, Y + 5, TS, 11, '#8D7C5E'); for (let q = 0; q < 4; q++) P(X + q * 8 + (q % 2), Y + 6 + (q % 2) * 4, 6, 4, '#A5936F'); P(X, Y + 16, TS, 3, 'rgba(10,50,70,.45)'); } if (at(i, y + 1) !== 4) { P(X, Y + 26, TS, 6, '#D8CBAA'); P(X, Y + 25, TS, 1, 'rgba(255,255,255,.5)'); } if (at(i - 1, y) !== 4) P(X, Y, 5, TS, '#D8CBAA'); if (at(i + 1, y) !== 4) P(X + 27, Y, 5, TS, '#D8CBAA'); if (rnd() < 0.12) { P(X + 8, Y + 18, 9, 6, '#4F9A4A'); P(X + 10, Y + 18, 5, 2, '#7CC46A'); if (rnd() < 0.5) P(X + 11, Y + 15, 4, 4, '#F49AC0'); } } }
    // 다리 난간
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (pk[y * w + i] === 6) { const X = i * TS, Y = y * TS, a = jp ? '#C8382E' : '#F6F1E4', b = jp ? '#7E1E18' : '#B7A98A'; [[-1, X - 3], [1, X + 27]].forEach(([d, q]) => { if (pk[y * w + i + d] === 6) return; P(q, Y, 8, TS, b); P(q, Y, 6, TS, a); P(q - 1, Y + 4, 10, 8, a); P(q - 1, Y + 12, 10, 3, b); P(q + 1, Y + 1, 6, 3, jp ? '#E8C34A' : '#FFFFFF'); }); }
    // 4) 큰 얼룩으로 단조로움 깨기
    { const nz = T.noise2('nc-' + map.id), [nc, nx] = T.mk(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const n = nz(i * 2, y * 2, 5); nx.fillStyle = n < 0.5 ? `rgba(40,20,0,${((0.5 - n) * 0.26).toFixed(3)})` : `rgba(255,250,225,${((n - 0.5) * 0.22).toFixed(3)})`; nx.fillRect(i, y, 1, 1); } x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(nc, 0, 0, W, H); }
    // 꽃
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (at(i, y) === 5) for (let k = 0; k < 3; k++) { const a = i * TS + 3 + rnd() * 24, b = y * TS + 3 + rnd() * 22, col = LK.petal[Math.floor(rnd() * LK.petal.length)]; P(a + 2, b + 5, 2, 5, '#3E7A2E'); P(a, b + 2, 6, 2, col); P(a + 2, b, 2, 6, col); P(a + 2, b + 2, 2, 2, '#FFE45C'); }
    window.GoRPGHarbor.paint(map, x, T);
    // 그림자 (오른쪽 아래)
    const shade = (a, b, ww, d) => { const g = x.createLinearGradient(0, b - 6, 0, b + d); g.addColorStop(0, 'rgba(20,14,30,.42)'); g.addColorStop(1, 'rgba(20,14,30,0)'); x.fillStyle = g; x.fillRect(a, b - 6, ww, d + 6); };
    map.props.filter(p => (p.ap || p.lm) && !p.wet).forEach(p => shade(p.x * TS - 4, (p.y + p.fh) * TS, p.fw * TS + 12, 16)); map.buildings.forEach(b => shade(b.x * TS - 6, (b.y + b.h) * TS, b.w * TS + 16, 16));
    // 5) 성벽
    if (K !== 'small') walls(map, T, x);
    // 6) 세우는 것들
    map.buildings.forEach(b => { map.objs.push({ img: { width: b.w * TS + 34, height: 220 }, x: b.x * TS - 17, y: (b.y + b.h) * TS - 214, sy: (b.y + b.h) * TS - 1, b }); map.glows.push({ x: (b.door.x + 0.5) * TS, y: (b.y + b.h - 1) * TS, r: 80, col: '#FFD27A' }); });
    if (map.forge) { const f = map.forge; map.objs.push({ img: { width: 150, height: 150 }, x: f.x * TS - 22, y: (f.y + f.h) * TS - 146, sy: (f.y + f.h) * TS - 1, forge: f }); map.glows.push({ x: (f.x + 0.7) * TS, y: (f.y + 1.2) * TS, r: 80, col: '#FF8A3D' }); }
    if (map.station) { const s = map.station; map.objs.push({ station: s, img: { width: s.w * TS + 66, height: 220 }, x: s.x * TS - 33, y: (s.y + s.h) * TS - 214, sy: (s.y + s.h) * TS - 1 }); }
    map.props.forEach(p => { const cx = (p.x + p.fw / 2) * TS, by = (p.y + p.fh) * TS + 2, hh = p.pw * (p.house ? 1.12 : p.pw > 400 ? 0.8 : 2.2); map.objs.push({ p79: p.n, pw: p.pw, flip: p.flip, cx, by, img: { width: p.pw, height: hh }, x: cx - p.pw / 2, y: by - hh, sy: by - 3, label: p.label }); if (p.glow) [-0.32, 0, 0.32].forEach(k => map.glows.push({ x: cx + k * p.pw, y: by - 60, r: 130, col: p.glow })); if (p.house && !soft) map.glows.push({ x: cx, y: by - 40, r: 90, col: '#FFC46A' }); });
    map.trees.forEach(([tx, ty, im, S, fl]) => { const bx = tx * TS + 16, by = (ty + 1) * TS - 2; x.fillStyle = 'rgba(20,30,10,.26)'; x.beginPath(); x.ellipse(bx + 3, by - 2, S * 0.26, 7, 0, 0, 7); x.fill(); map.objs.push({ jj: 'deco', im, dw: S, flip: fl, noSh: true, img: { width: S, height: S * 1.2 }, x: bx - S / 2, y: by - S * 1.2, sy: by, bx, by }); });
    map.lamps.forEach(([tx, ty]) => { const L = LK.lamp, cx = tx * TS + 16, by = (ty + 1) * TS - 2; x.fillStyle = 'rgba(20,14,30,.3)'; x.beginPath(); x.ellipse(cx, by - 2, 13, 5, 0, 0, 7); x.fill(); map.objs.push({ p79: L[0], pw: L[1], cx, by, img: { width: L[1], height: 110 }, x: cx - L[1] / 2, y: by - 110, sy: by - 1 }); map.glows.push({ x: cx, y: by - 62, r: 74, col: '#FFB45A' }); });
    if (map.way) map.objs.push({ way: true, img: { width: 200, height: 176 }, x: map.way.x - 100, y: map.way.y - 170, sy: map.way.y });
    // 출구 빛
    const glow = (cx, cy, rx, ry) => { x.save(); x.translate(cx, cy); x.scale(rx / ry, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, ry); g.addColorStop(0, 'rgba(255,250,215,.38)'); g.addColorStop(1, 'rgba(255,245,200,0)'); x.fillStyle = g; x.fillRect(-ry, -ry, ry * 2, ry * 2); x.restore(); };
    window.GoRPGHarbor.objs(map); map.gates.forEach(g => { if (g.zone) return; const m = (g.a0 + g.a1 + 1) / 2 * TS; if (g.side === 'l') glow(0, m, 130, 90); else if (g.side === 'r') glow(W, m, 130, 90); else glow(m, g.side === 'u' ? 0 : H, 90, 110); });
    map.objs.sort((a, b) => a.sy - b.sy); map.mini = mini(map, T);
    if (need.length && !map.texWait) { map.texWait = true; need.forEach(n => img(n, () => { map.texWait = false; map.ground = paint(map, T); map.gv = (map.gv | 0) + 1; })); }
    return c;
  }
  function mini(map, T) { const { w, h, at, pk } = map, [c, x] = T.mk(w, h), jp = map.M.nat === 'jp'; for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = at(i, y), k = pk[y * w + i]; x.fillStyle = k === 8 ? '#F0D898' : k === 10 ? '#C08A4E' : v === 4 ? '#4FB4C8' : v === 7 ? '#FFD27A' : v === 6 ? '#E0913A' : v === 9 ? '#FF8A3D' : v === 11 ? '#9AE6FF' : v === 2 ? '#3E7A34' : k === 4 ? '#FFF6DC' : k ? '#E6D3A4' : v === 10 ? (jp ? '#5E78B0' : '#C2583E') : '#7DB455'; x.fillRect(i, y, 1, 1); } return c; }

  /* 성벽: 위 = 벽 앞면(땅 그림) · 양옆 = 위에서 본 벽 · 아래 = 사람 앞을 가리는 벽(objs) */
  function face(x, T, jp, X, Y, W, H) {
    const P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); };
    if (jp) { const s = Math.round(H * 0.42); P(X, Y, W, H, '#F4EFE2'); for (let a = X; a < X + W; a += 8) { P(a, Y, 7, 12, '#46597E'); P(a + 1, Y, 2, 12, '#7A90B8'); } P(X, Y + 12, W, 3, '#2C3A58'); P(X, Y + 15, W, 4, 'rgba(60,50,80,.28)'); for (let a = X + 20; a < X + W - 10; a += 48) P(a, Y + H - s - 16, 8, 8, '#3C4660');
      for (let b = 0, j = 0; b < s; b += 12, j++) for (let a = X - (j % 2) * 11; a < X + W; a += 22) { const q = Math.max(X, a), e = Math.min(X + W, a + 21), col = ['#A89A80', '#988A70', '#B8AA8E'][(a * 7 + j * 3 >>> 2) % 3]; if (e > q) { P(q, Y + H - s + b, e - q, 11, col); P(q, Y + H - s + b, e - q, 2, '#CFC2A6'); } } }
    else { P(X, Y, W, H, '#A8764E'); for (let b = 14, j = 0; b < H; b += 8, j++) { P(X, Y + b, W, 1, '#7A5030'); for (let a = X + (j % 2) * 10; a < X + W; a += 20) P(a, Y + b, 1, 8, '#7A5030'); P(X, Y + b + 1, W, 1, 'rgba(255,220,170,.22)'); } for (let a = X; a < X + W; a += 32) { P(a, Y, 21, 14, '#C08C60'); P(a, Y, 21, 3, '#E8BE8C'); P(a + 18, Y, 3, 14, '#8A5C38'); } P(X, Y + 13, W, 3, '#6A4226'); }
    P(X, Y + H - 4, W, 4, 'rgba(20,14,30,.35)');
  }
  function walls(map, T, x) {
    const I = map.inner || { x: 0, y: 0, w: map.w, h: map.h }, { w, h } = I, gates = map.gates.concat(map.view || []).map(g => { const o = g.side === 'u' || g.side === 'd' ? I.x : I.y; return { side: g.side, a0: (g.zone ? g.wa0 : g.a0) - o, a1: (g.zone ? g.wa1 : g.a1) - o }; }), jp = map.M.nat === 'jp', W = w * TS, H = h * TS, P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); };
    x.save(); x.translate(I.x * TS, I.y * TS);
    const runs = (s, n) => { const o = []; let a = 0; for (let k = 0; k <= n; k++) if (k === n || gates.some(g => g.side === s && k >= g.a0 && k <= g.a1)) { if (k > a) o.push([a, k - a]); a = k + 1; } return o; };
    runs('u', w).forEach(([a, n]) => { face(x, T, jp, a * TS, 0, n * TS, 3 * TS - 6); const g = x.createLinearGradient(0, 3 * TS - 6, 0, 3 * TS + 18); g.addColorStop(0, 'rgba(20,14,30,.4)'); g.addColorStop(1, 'rgba(20,14,30,0)'); x.fillStyle = g; x.fillRect(a * TS, 3 * TS - 6, n * TS, 24); });
    ['l', 'r'].forEach(s => runs(s, h).forEach(([a, n]) => { const X = s === 'l' ? 0 : W - 2 * TS, Y = a * TS + (a ? 0 : 0), L = n * TS; if (jp) { P(X, Y, 64, L, '#46597E'); for (let b = 0; b < L; b += 8) { P(X, Y + b, 64, 1, '#2C3A58'); P(X, Y + b + 1, 64, 2, '#7A90B8'); } P(X + 29, Y, 6, L, '#2C3A58'); P(X + 30, Y, 3, L, '#9AB0D4'); } else { P(X, Y, 64, L, '#C9A07A'); for (let b = 0; b < L; b += 16) { P(X + 12, Y + b, 40, 1, '#A07A52'); } for (let b = 0; b < L; b += 32) [X, X + 52].forEach(q => { P(q, Y + b, 12, 21, '#E0B486'); P(q, Y + b + 18, 12, 3, '#8A5C38'); P(q, Y + b + 21, 12, 11, '#A8764E'); }); }
      P(s === 'l' ? X + 60 : X, Y, 4, L, 'rgba(30,18,10,.4)'); if (a + n < h) face(x, T, jp, X, Y + L - 58, 64, 58); }));
    runs('d', w).forEach(([a, n]) => { const [c, q] = T.mk(n * TS, 84); face(q, T, jp, 0, 0, n * TS, 84); map.objs.push({ img: c, x: (a + I.x) * TS, y: H - 84 + I.y * TS, sy: H - 40 + I.y * TS, wall: true }); });
    x.restore();
  }
  window.GoRPGNatCity = { make, paint, SIZE, pat };
})();
