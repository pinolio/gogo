/* 한반도 마을 다시 짓기 (선생님 12/27 13:20 "마을이 마을답게, 건물과 길도 자연스럽게")
 *  · 옛 마을 9곳(그림 한 장으로 된 v1~v9)을 뺀 모든 한반도 마을을 여기서 지음 (world.js getMap → GoRPGKorVil.make → 항구면 GoRPGHarbor.grow → paint)
 *  · 굽은 큰길과 골목을 먼저 놓고(끊긴 길 없음), 길을 바라보는 정면 한옥·초가를 줄지어 세우고, 사이를 돌담·장독·텃밭·나무로 채움 · 마을 이름마다 길 모양·집 차례·광장 자리가 다름
 *  · 나무는 집·돌담·길을 덮지 않는 자리에만 심음 (canTree)
 *  · 칸 번호는 world.js 와 같음 · 땅 종류 pk: 1 마당 5 흙길 6 큰길 7 광장 12 밭 13 논 (8~11 = harbor.js)
 *  · 집 그림 = img/v79/kr_h1~6 (1~3 초가, 4~6 기와), 가게 = kr_b_* */
(() => {
  'use strict';
  const TS = 32, FREE = new Set([0, 5]);
  const SIZE = { big: { w: 86, h: 60, mid: 16, rows: [0, 11, 22, 33] }, mid: { w: 62, h: 44, mid: 15, rows: [0, 11, 21] }, small: { w: 57, h: 43, mid: 14, rows: [0, 11, 21] } };
  // 땅 모습: g 땅 무늬 · tint 덧칠 · trees 숲 · nice 마을 안 나무 · fl 꽃잎 (0 들 1 숲 2 산골 3 강가 4 돌산 5 눈 6 바다 7 꽃 8 섬)
  const L0 = { g: 'r0m_ground', tint: 'rgba(44,72,20,.10)', trees: [['jj_pine1', 112], ['dc_zelkova', 112], ['jj_pine2', 108], ['dc_oak', 108]], nice: [['dc_persimmon', 104], ['dc_ginkgo', 102], ['dc_zelkova', 104]], fl: ['#FFE45C', '#FF8AB0', '#FFFFFF'] };
  const LOOK = { 0: L0, 4: { g: 'r0m_ground', tint: 'rgba(110,92,40,.26)', trees: [['jj_pine1', 112], ['jj_pine2', 112], ['dc_cliffpine', 116]], nice: [['jj_maple', 100], ['dc_oak', 104], ['dc_persimmon', 102]], fl: ['#FFB13D', '#FFFFFF', '#E8A0FF'], rock: true },
    5: { g: 'r5m_ground', tint: 'rgba(255,255,255,.12)', trees: [['dc_snowpine', 104], ['dc_snowpine', 116]], nice: [['dc_birch', 98], ['dc_snowpine', 100]], fl: ['#CFE8FF', '#FFFFFF', '#9AD0F5'], snow: true },
    7: { g: 'r0m_ground', tint: 'rgba(120,170,60,.16)', trees: [['jj_cherry1', 116], ['jj_pine1', 110], ['jj_cherry2', 114]], nice: [['jj_cherry1', 112], ['dc_magnolia', 104], ['jj_cherry2', 112]], fl: ['#FFC2D8', '#FF9EC2', '#FFFFFF'] } };
  const lookOf = M => LOOK[M.region] || L0;
  const HUT = [['kr_h1', 172, 5, 3], ['kr_h2', 160, 5, 3], ['kr_h3', 176, 5, 3]], GIWA = [['kr_h4', 168, 5, 3], ['kr_h5', 206, 6, 3], ['kr_h6', 166, 5, 3]];
  const ORDER = { big: [3, 4, 0, 5, 3, 1, 4, 2], mid: [0, 3, 1, 5, 2, 4], small: [0, 1, 2, 3, 0, 2, 1] };
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  // 실제로 바다 옆이지만 뱃길 출구가 없는 고을: 그쪽에 바다와 고깃배만 보임
  const VIEW = { 속초: 'r', 삼척: 'r', 영덕: 'r', 울진: 'r', 원산: 'r', 강릉: 'r', 고흥: 'd', 제주: 'u' };

  function make(M, R, T) {
    const D = T.D, K = M.big ? 'big' : M.small ? 'small' : 'mid', Z = SIZE[K], w = Z.w, h = Z.h, mid = Z.mid, hs = hash(M.name), rnd = T.seeded('kv2-' + M.id), pick = a => a[Math.floor(rnd() * a.length)];
    const t = new Uint8Array(w * h), pk = new Uint8Array(w * h), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; }, P = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) pk[y * w + x] = v; };
    const map = { id: M.id, M, R, w, h, t, pk, at, set, mid, kv: K, buildings: [], doors: [], spawns: [], props: [], army: [], trees: [], lamps: [], roads: [], plazas: [], lots: [], fields: [], fences: [], dgs: [], ext: true };
    const flip = hs % 2 === 1, LK = lookOf(M);
    /* ---------- 출구 ---------- */
    const links = M.links || [], gs = []; map.exitL = M.prev || null; map.exitR = M.next || null; const sasin = D.SASIN && D.SASIN.on && D.SASIN.gateMap === M.id;
    if (M.prev) gs.push({ side: 'l', to: M.prev, a0: mid - 1, a1: mid + 1, legacy: true, back: true }); if (M.next) gs.push({ side: 'r', to: M.next, a0: mid - 1, a1: mid + 1, legacy: true });
    const upX = Math.round(w * (flip ? 0.36 : 0.64)), dnX = Math.round(w * (flip ? 0.6 : 0.4));
    links.forEach(q => { if (q.side === 'l' || q.side === 'r') gs.push({ side: q.side, to: q.to, a0: mid - 1, a1: mid + 1, link: true, town: true }); else { const c = q.side === 'u' ? upX : dnX; gs.push({ side: q.side, to: q.to, a0: c - 1, a1: c + 1, link: true, town: true }); } });
    map.gates = gs; const has = s => gs.some(g => g.side === s), HB = window.GoRPGHarbor, sea = new Set(HB.sides(D, gs).map(g => g.side)); const vs = VIEW[M.name]; if (vs && !has(vs)) { map.view = { side: vs, to: null, view: true }; sea.add(vs); }
    /* ---------- 길: 굽은 큰길 + 아래 골목들 + 잇는 샛길 ---------- */
    const ph = rnd() * 6, amp = K === 'small' ? 1.1 : 1.25, tilt = (rnd() - 0.5) * 2.4, xa = 6 + Math.floor(rnd() * 2), xb = w - 7 - Math.floor(rnd() * 2);
    const ease = x => Math.min(1, Math.min(x, w - x) / 9), base = i => mid + 0.5 + Z.rows[i];
    const LY = Z.rows.map((r, i) => x => base(i) + (i ? 1 : ease(x)) * (amp * Math.sin(x * (0.13 + i * 0.017) + ph + i * 2.1) + tilt * (i ? 1 : 0.6) * (x - w / 2) / w));
    const road = (pts, wd, k) => { const d = T.dense(pts); map.roads.push({ pts, d, w: wd, k, main: k === 6 }); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + 0.5, Y = y + 0.5, r2 = (wd / 2) ** 2; for (let q = 0; q < d.length; q++) if ((d[q][0] - X) ** 2 + (d[q][1] - Y) ** 2 <= r2) { set(x, y, 1); if (pk[y * w + x] !== 6) P(x, y, k); break; } } };
    const run = (i, x0, x1, wd, k) => { const p = []; for (let x = x0; x < x1; x += 3) p.push([x, LY[i](x)]); p.push([x1, LY[i](x1)]); road(p, wd, k); };
    const join = (i, x, x2 = x, wd = 2.4) => { const y0 = LY[i](x), y1 = LY[i + 1](x2), s = (rnd() - 0.5) * 2.4, m = f => x + (x2 - x) * f; road([[x, y0], [m(0.3) + s, y0 + (y1 - y0) * 0.36], [m(0.7) - s * 0.7, y0 + (y1 - y0) * 0.7], [x2, y1]], wd, 5); };
    const n = Z.rows.length, mw = K === 'big' ? 3.6 : 3.1; run(0, has('l') || sea.has('l') ? -1 : xa, has('r') || sea.has('r') ? w + 1 : xb, mw, K === 'small' ? 5 : 6);
    const ends = [], bend = (hs >> 3) % 4; for (let i = 1; i < n; i++) { const pull = i === n - 1 ? w * (0.1 + rnd() * 0.12) : i === 2 ? w * 0.08 : 1, a = xa + Math.floor((bend === 1 || bend === 3) ? pull : (i % 2) * 3), b = xb - Math.floor((bend === 2 || bend === 3) ? pull : ((i + 1) % 2) * 3); ends.push([a, b]); run(i, a, b, 2.5, 5); }
    // 양 끝은 둥글게 이어 고리가 되게 · 가운데 샛길 1~2개
    for (let i = 0; i < n - 1; i++) { const [a, b] = ends[i], [pa, pb] = i ? ends[i - 1] : [has('l') || sea.has('l') ? a : xa, has('r') || sea.has('r') ? b : xb]; join(i, pa, a); join(i, pb, b); if (K === 'big') { join(i, Math.round(w * (i % 2 ? 0.34 : 0.27) + rnd() * 3)); if (i % 2) join(i, Math.round(w * 0.7 + rnd() * 3)); } }
    const cx = Math.round(w * (K === 'small' ? 0.5 : flip ? 0.53 : 0.47)), pr = K === 'big' ? [8.2, 3.9] : K === 'mid' ? [7, 3.5] : [6.2, 3.1], py = LY[0](cx) + pr[1] + 0.6;
    const oval = (x, y, a, b, k) => { map.plazas.push({ x, y, r: b, rx: a, ry: b }); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (((i + 0.5 - x) / a) ** 2 + ((j + 0.5 - y) / b) ** 2 <= 1) { set(i, j, 1); P(i, j, k); } };
    oval(cx, py, pr[0], pr[1], 7); road([[cx, py], [cx + (flip ? 1 : -1), py + pr[1] + 1], [cx, LY[1](cx)]], 2.6, 5);
    gs.forEach(g => { if (g.side === 'u') road([[upX, -1], [upX, 2], [upX + 0.9, mid * 0.45], [upX, LY[0](upX)]], 2.6, 5); if (g.side === 'd') road([[dnX, LY[n - 1](dnX)], [dnX - 0.8, LY[n - 1](dnX) + 2.5], [dnX, h - 2], [dnX, h + 1]], 2.6, 5); for (let k = g.a0; k <= g.a1; k++) for (let d = 0; d < 2; d++) { const x = g.side === 'l' ? d : g.side === 'r' ? w - 1 - d : k, y = g.side === 'u' ? d : g.side === 'd' ? h - 1 - d : k; set(x, y, 1); if (!pk[y * w + x]) P(x, y, 5); } });
    const cxv = map.view && { c0: map.view.side === 'u' ? upX : map.view.side === 'd' ? dnX : mid }; if (map.view) { map.view.a0 = cxv.c0 - 1; map.view.a1 = cxv.c0 + 1; if (map.view.side === 'u') road([[upX, -1], [upX + 0.7, 5], [upX, LY[0](upX)]], 2.5, 5); if (map.view.side === 'd') road([[dnX, LY[n - 1](dnX)], [dnX, h + 1]], 2.5, 5); }
    /* ---------- 놓기 ---------- */
    const busy = [];   // 그림이 덮는 네모 [x0, y0, x1, y1] · 나무가 이 앞을 가리면 안 됨
    const area = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x < 1 || y < 1 || x > w - 2 || y > h - 2 || !FREE.has(at(x, y))) return false; return true; };
    const hits = (x0, y0, x1, y1) => busy.some(b => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]);
    const block = (x0, y0, fw, fh, v) => { for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) set(x, y, v || 10); };
    const prop = (nm, x0, y0, fw, fh, pw, o) => { block(x0, y0, fw, fh); map.props.push(Object.assign({ n: nm, x: x0, y: y0, fw, fh, pw }, o)); const m = x0 + fw / 2, hw = pw / TS / 2; busy.push([m - hw, y0 + fh - pw / TS * ((o && o.hh) || 0.75), m + hw, y0 + fh]); };
    const top = (i, x0, x1, wd) => { let y = 1e9; for (let x = x0; x <= x1; x += 0.5) y = Math.min(y, LY[i](x)); return Math.floor(y - wd / 2 - 0.15); };   // 그 길 위쪽 가장자리 칸
    const yard = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (FREE.has(at(x, y)) && !pk[y * w + x]) P(x, y, 1); };
    if (sasin) { const x0 = (w >> 1) - 3, y0 = 1, DG = T.DUNGEON.dg_ruin; DG.t.forEach((r, j) => [...r].forEach((ch, i) => { set(x0 + i, y0 + j, ch === 'X' ? 10 : ch === 'D' ? 13 : ch === 'r' ? 12 : at(x0 + i, y0 + j)); })); map.dgs = [{ k: 'dg_ruin', x: x0, y: y0, to: D.SASIN.entry, sx: true }]; busy.push([x0 - 1, 0, x0 + 8, y0 + DG.t.length + 1]); const gx = x0 + 3; road([[gx, y0 + DG.t.length + 0.4], [gx + 0.6, (y0 + DG.t.length + mid) / 2], [gx, LY[0](gx)]], 2.4, 5); }
    // 광장: 창고 · 우물이나 정자 · 잡화상 · 이정표
    const sy = py + 1.1; map.storeAt = [(cx - pr[0] + 1.7) * TS, sy * TS]; map.shopAt = [(cx + pr[0] - 1.7) * TS, sy * TS]; map.fxAt = [cx, py];
    [[map.storeAt, 2.1], [map.shopAt, 2.1]].forEach(([q, r]) => busy.push([q[0] / TS - r, q[1] / TS - 3.4, q[0] / TS + r, q[1] / TS + 0.6]));
    if (K === 'small') prop('dc_well', cx - 1, Math.round(py) - 1, 2, 1, 86); else prop('kr_pavil', cx - 2, Math.round(py) - 1, 4, 2, 158, { hh: 0.85 });
    { const wx = cx + (flip ? -1 : 1) * (pr[0] + 1.2), wy = LY[0](wx) + mw / 2 + 0.9; map.way = { x: wx * TS, y: wy * TS }; set(Math.floor(wx), Math.floor(wy - 0.2), 10); busy.push([wx - 3.1, wy - 5.4, wx + 3.1, wy + 0.4]); }
    const okSpot = (x0, yb, fw, fh, up) => area(x0, yb - fh + 1, x0 + fw - 1, yb) && !hits(x0 - 0.3, yb + 1 - up, x0 + fw + 0.3, yb + 1);
    // 길 i 를 바라보는 자리 찾기: 바라는 x 에서 가까운 곳부터
    const seat1 = (i, want, fw, fh, up, max = 14) => { for (let d = 0; d <= max; d++) for (const s of d ? [d, -d] : [0]) { const x0 = Math.round(want + s); if (x0 < 3 || x0 + fw > w - 3 || i && (x0 < ends[i - 1][0] - 1 || x0 + fw > ends[i - 1][1] + 2)) continue; const wd = i ? 2.5 : mw, yb = top(i, x0, x0 + fw, wd) - 2; if (okSpot(x0, yb, fw, fh, up)) return [x0, yb]; } return null; };
    const seat = (i, want, fw, fh, up, max) => { for (const k of [i, ...Z.rows.keys()]) { const s = seat1(k, want, fw, fh, up, k === i ? max : w); if (s) return s; } return null; };
    const FX = f => (flip ? 1 - f : f), link = (x, y, i) => { for (let yy = y; yy < y + 6 && at(x, yy) !== 1; yy++) if (FREE.has(at(x, yy))) { set(x, yy, 1); P(x, yy, 5); if (FREE.has(at(x + 1, yy))) { set(x + 1, yy, 1); P(x + 1, yy, 5); } } };
    const BW = { potion: 5, chief: 6, school: 6, train: 6 };
    const bld = (type, i, f) => { const b0 = D.BUILDINGS.find(b => b.type === type), bw = BW[type], s = seat(i, FX(f) * w - bw / 2, bw, 3, 5.2, 30); if (!s) return; const b = Object.assign({}, b0, { x: s[0], y: s[1] - 2, w: bw, h: 3 }); block(b.x, b.y, bw, 3, 6); b.door = { x: b.x + (bw >> 1), y: s[1] }; set(b.door.x, b.door.y, 7); map.buildings.push(b); map.doors.push(b); busy.push([b.x - 0.7, b.y - 2.2, b.x + bw + 0.7, b.y + 3]); link(b.door.x, s[1] + 1); yard(b.x - 1, b.y + 2, b.x + bw, s[1] + 2); };
    if (K === 'big') { bld('chief', 0, 0.3); bld('school', 0, 0.8); bld('potion', 0, 0.12); bld('train', 1, 0.82); } else if (K === 'mid') { bld('chief', 0, 0.26); bld('school', 0, 0.82); bld('potion', 1, 0.24); bld('train', 1, 0.84); } else { bld('chief', 0, 0.22); bld('potion', 0, 0.78); }
    { const s = seat(1, FX(K === 'small' ? 0.76 : 0.66) * w - 1.5, 5, 2, 4.4, 30); map.forge = { x: s[0], y: s[1] - 1, w: 3, h: 2 }; block(s[0], s[1] - 1, 3, 2, 9); busy.push([s[0] - 0.8, s[1] - 3.6, s[0] + 5, s[1] + 1]); yard(s[0] - 1, s[1], s[0] + 5, s[1] + 2); }
    if (K === 'big') { const s = seat(1, FX(0.14) * w - 3, 7, 2, 5.4, 30); map.station = { x: s[0] + 1, y: s[1] - 1, w: 6, h: 2, nx: s[0] + 0.1 }; block(s[0] + 1, s[1] - 1, 6, 2, 11); busy.push([s[0] - 1, s[1] - 4.4, s[0] + 8, s[1] + 1]); yard(s[0] - 1, s[1], s[0] + 8, s[1] + 2); const hx = xa + (w - xa * 2) * FX(0.62); map.hellAt = [hx, LY[2](hx) - 0.2]; }
    if (D.GURI && M.id === D.GURI.home) { const g0 = D.GURI.stele, gx = Math.round(cx + (flip ? -1 : 1) * 13), gy = Math.floor(LY[0](gx) + mw / 2 + 3); block(gx, gy, 2, 1, 3); map.gStele = { tx: gx, ty: gy, x: (gx + 1) * TS, y: (gy + 1) * TS, text: g0.text.replace(/ \(진짜.*$/, ''), name: g0.name, img: g0.img }; busy.push([gx - 1, gy - 5, gx + 3, gy + 1.3]); yard(gx - 2, gy - 1, gx + 3, gy + 2); map.guriAt = [gx + 1, gy + 2.4]; }
    // 하는 일이 있는 작은 마을: 일터 마당
    const JP = K === 'small' && T.JOB_PROPS[M.job]; if (JP) { const s = seat(1, FX(0.2) * w - 5, 10, 2, 3.4, 24) || seat(1, FX(0.2) * w - 5, 7, 2, 3, 30); if (s) { yard(s[0] - 1, s[1] - 2, s[0] + 10, s[1] + 2); JP.slice(0, 3).forEach(([a, pw], i) => { if (area(s[0] + i * 3.5 | 0, s[1], (s[0] + i * 3.5 | 0) + 1, s[1])) prop(a, s[0] + i * 3.5 | 0, s[1] - (i % 2), 2, 1, pw); }); map.jobAt = [s[0] + 5, s[1] + 1.9]; } }
    // 집: 길마다 왼쪽에서 오른쪽으로, 사이는 1~4칸씩 들쭉날쭉
    let hk = hs % 7; const HP = [...HUT, ...GIWA], rowsOf = [];
    for (let i = 0; i < n; i++) { const row = []; let x = (i ? ends[i - 1][0] : has('l') || sea.has('l') ? 3 : xa) + Math.floor(rnd() * 2) - 1; const xe = (i ? ends[i - 1][1] : has('r') || sea.has('r') ? w - 3 : xb) + 1;
      while (x < xe) { const H = HP[ORDER[K][hk % ORDER[K].length]], fw = H[2], yb = x + fw < xe + 2 && x > 1 ? top(i, x, x + fw, i ? 2.5 : mw) - (rnd() < 0.3 ? 2 : 1) : -1;
        if (yb > 4 && okSpot(x, yb, fw, 3, H[1] / TS * 0.72)) { const skip = rnd(); if (skip < (K === 'small' ? 0.12 : 0.08) && row.length) { row.push(['garden', x, yb, fw]); x += fw + 1; continue; } prop(H[0], x, yb - 2, fw, 3, H[1], { house: true, hh: 0.7 }); hk++; yard(x - 1, yb - 1, x + fw, yb + 2); row.push(['house', x, yb, fw]); x += fw + 1 + Math.floor(rnd() * (K === 'big' ? 3 : 4)); } else x++; }
      rowsOf.push(row); }
    // 아랫줄 밑(마을 끝): 길 아래쪽 집은 등을 보일 수 없으니 논밭
    const field = (x0, y0, fw, fh, k) => { if (!area(x0, y0, x0 + fw - 1, y0 + fh - 1) || hits(x0, y0, x0 + fw, y0 + fh)) return false; for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) { P(x, y, k); set(x, y, 0); } map.fields.push({ x: x0, y: y0, w: fw, h: fh, k, c: Math.floor(rnd() * 3) }); return true; };
    const taken = (x0, y0, fw, fh) => { for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) if (x < 2 || y < 2 || x > w - 3 || y > h - 5 || pk[y * w + x] || !FREE.has(at(x, y))) return true; return false; };
    rowsOf.forEach(r => r.forEach(q => { if (q[0] === 'garden' && !taken(q[1], q[2] - 2, q[3], 3)) field(q[1], q[2] - 2, q[3], 3, 12); }));
    for (const [fw, fh, lim] of [[9, 4, K === 'big' ? 6 : 3], [7, 4, K === 'big' ? 6 : 4], [6, 3, K === 'big' ? 7 : 4], [4, 3, 4]]) { let got = 0; const S = []; for (let y = mid; y < h - fh - 3; y++) for (let x = 3; x < w - fw - 3; x++) S.push([x, y]); for (let i = S.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [S[i], S[j]] = [S[j], S[i]]; } for (const [x, y] of S) { if (got >= (LK.snow ? lim / 2 : lim)) break; if (taken(x - 1, y - 1, fw + 2, fh + 2)) continue; if (field(x, y, fw, fh, fh > 3 && y > h * 0.55 && !LK.snow ? 13 : 12)) got++; } }
    // 돌담: 이웃한 두 집 사이(1~4칸)를 이어 골목처럼 · 집 뒤쪽
    const fence = (x0, y, len) => { if (len < 1 || hits(x0 + 0.4, y - 0.2, x0 + len - 0.4, y + 1)) return; for (let x = x0; x < x0 + len; x++) if (!FREE.has(at(x, y))) return; for (let x = x0; x < x0 + len; x++) set(x, y, 10); map.fences.push({ x: x0, y, n: len }); busy.push([x0, y - 0.3, x0 + len, y + 1]); };
    rowsOf.forEach(r => { for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], x0 = a[1] + a[3], len = b[1] - x0; if (a[0] !== 'house' || b[0] !== 'house' || len > 4 || Math.abs(a[2] - b[2]) > 2) continue; if (rnd() < 0.85) fence(x0, Math.min(a[2], b[2]) - 1, len); } });
    // 집 옆 살림: 장독·짚더미·평상
    const small = [['dc_jars', 62, 2], ['dc_hay', 70, 2], ['prop_jars', 60, 2], ['kr_basket', 40, 1]]; map.props.filter(p => p.house).forEach(p => { if (rnd() < 0.55) { const q = pick(small), s = rnd() < 0.5 ? p.x - q[2] : p.x + p.fw, y = p.y + p.fh - 1; if (area(s, y, s + q[2] - 1, y) && !hits(s + 0.1, y, s + q[2] - 0.1, y + 1)) prop(q[0], s, y, q[2], 1, q[1]); } });
    // 장승 · 등: 마을 들머리와 광장
    gs.forEach(g => { if (sea.has(g.side)) return; const c = (g.a0 + g.a1 + 1) / 2; const q = g.side === 'l' ? [3, Math.floor(LY[0](3) - mw / 2 - 1.2)] : g.side === 'r' ? [w - 4, Math.floor(LY[0](w - 4) - mw / 2 - 1.2)] : g.side === 'u' ? [upX + 2, 4] : [dnX + 2, h - 4]; if (area(q[0], q[1], q[0], q[1]) && !hits(q[0], q[1], q[0] + 1, q[1] + 1)) prop('dc_jangseung', q[0], q[1], 1, 1, 60); });
    [[-1, -0.62], [1, -0.62], [-0.55, 0.86], [0.55, 0.86]].forEach(([a, b]) => { const x = Math.floor(cx + a * (pr[0] - 1.4)), y = Math.floor(py + b * pr[1]); if (at(x, y) === 1 && !hits(x, y, x + 1, y + 1)) prop('dc_lantern', x, y, 1, 1, 42); });
    /* ---------- 나무: 집·담·길을 덮지 않는 자리에만 ---------- */
    const TALL = { dc_snowpine: 1.75, dc_birch: 1.2 }, canTree = (x, y, S, edge, im) => { const hw = S / TS * 0.42, up = S / TS * (TALL[im] || 0.95); if (!FREE.has(at(x, y)) || pk[y * w + x] > 1 || hits(x + 0.5 - hw, y + 1 - up, x + 0.5 + hw, y + 1.05)) return false; for (let j = 0; j <= Math.ceil(up); j++) for (let i = -1; i <= 1; i++) { const v = at(x + i, y - j); if ((v === 1 || v === 7) && j < Math.max(3, up - 0.5)) return false; const q = pk[(y - j) * w + x + i]; if (q === 12 || q === 13) return false; } for (let j = 0; j <= 1; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j) === 1) return false; return true; };
    const tree = (x, y, im, k, edge) => { const S = im[1] * (k || 1) * (0.92 + rnd() * 0.18); if (!canTree(x, y, S, edge, im[0])) return false; set(x, y, 2); map.trees.push([x, y, im[0], S, rnd() < 0.5]); return true; };
    // 당산나무 (마을마다 큰 나무 하나): 광장 가까이
    { const big = pick(LK.nice); let ok = false; for (let r = 4; r < 16 && !ok; r++) for (let a = 0; a < 14 && !ok; a++) { const x = Math.round(cx + Math.cos(a * 0.45 + ph) * r * 1.6), y = Math.round(py + Math.sin(a * 0.45 + ph) * r); if (x > 4 && x < w - 5 && y > mid && y < h - 5) ok = tree(x, y, big, 1.55); } }
    // 테두리 숲: 바다 쪽은 비움
    const edge = []; for (let x = 0; x < w; x++) { if (!sea.has('u')) edge.push([x, 1], [x, 2]); if (!sea.has('d')) edge.push([x, h - 1], [x, h - 2]); } for (let y = 1; y < h; y++) { if (!sea.has('l')) edge.push([0, y], [1, y]); if (!sea.has('r')) edge.push([w - 1, y], [w - 2, y]); }
    edge.forEach(([x, y], i) => { if (((x * 5 + y * 3 + (x >> 1)) % 4 !== 0) || rnd() < 0.18) return; tree(x, y, LK.trees[(x * 7 + y * 5) % LK.trees.length], 1, true); });
    // 마을 뒷산: 위쪽 빈터는 숲이 깊음
    if (!sea.has('u')) for (let y = 3; y < mid - 6; y++) for (let x = 2; x < w - 2; x++) if (rnd() < 0.34 - y * 0.02 && !map.trees.some(q => Math.abs(q[0] - x) < 1.7 && Math.abs(q[1] - y) < 1.4)) tree(x, y, LK.trees[(x * 7 + y * 5) % LK.trees.length], 1, true);
    // 마당과 빈 땅의 나무 · 꽃
    for (let i = 0; i < w * h / 14; i++) { const x = 2 + Math.floor(rnd() * (w - 4)), y = 3 + Math.floor(rnd() * (h - 5)); if (map.trees.some(q => Math.abs(q[0] - x) < 2.4 && Math.abs(q[1] - y) < 2)) continue; tree(x, y, pick(LK.nice.concat(LK.trees)), 0.95); }
    if (LK.rock) for (let i = 0; i < 14; i++) { const x = 2 + Math.floor(rnd() * (w - 5)), y = 3 + Math.floor(rnd() * (h - 6)); if (area(x - 1, y - 1, x + 2, y) && !hits(x, y - 1, x + 2, y + 1) && !pk[y * w + x]) prop('dc_boulders', x, y, 2, 1, 70); }
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (at(x, y) === 0 && !pk[y * w + x] && rnd() < 0.1) set(x, y, 5);
    // 가장자리 막기
    for (let x = 0; x < w; x++) for (const [y, s] of [[0, 'u'], [h - 1, 'd']]) if (!sea.has(s) && FREE.has(at(x, y))) set(x, y, 10); for (let y = 0; y < h; y++) for (const [x, s] of [[0, 'l'], [w - 1, 'r']]) if (!sea.has(s) && FREE.has(at(x, y))) set(x, y, 10);
    if (map.fences) map.lots = [];
    // 사람 자리: 길 위
    const on = (i, f) => { const x = xa + 2 + (xb - xa - 4) * f; return [x, LY[i](x) + 0.5]; }; map.folkAt = [[...on(0, 0.3), 0], [...on(0, 0.72), 1], [...on(1, 0.34), 2]]; if (K !== 'small') map.folkAt.push([...on(2, 0.6), 3]); if (K === 'big') map.folkAt.push([...on(3, 0.42), 4], [...on(1, 0.8), 1], [...on(3, 0.75), 2]);
    if (K !== 'small') { const a = on(0, 0.08), b = on(0, 0.93); map.army = [{ k: 'spear', x: a[0], y: a[1] - 0.1, range: 70 }, { k: hs % 2 ? 'bow' : 'militia', x: b[0], y: b[1], range: 70 }]; const c = on(1, 0.55); if (K === 'big') map.army.push({ k: 'horse', x: c[0], y: c[1], range: 230, spd: 60 }, { k: ['porter', 'monk'][hs % 2], x: on(2, 0.25)[0], y: on(2, 0.25)[1], range: 90 }); }
    map.startL = { x: 2.5 * TS, y: (LY[0](2.5) + 0.4) * TS }; map.startR = { x: (w - 2.5) * TS, y: (LY[0](w - 2.5) + 0.4) * TS }; if (!has('l') && !sea.has('l')) map.startL = { x: (cx - 1) * TS, y: (LY[0](cx) + 0.4) * TS }; if (!has('r') && !sea.has('r')) map.startR = Object.assign({}, map.startL);
    HB.grow(map, D);
    // 못 가는 빈칸은 막음
    { const { w: W, h: H, at: A, set: S, t: tt } = map, seen = new Uint8Array(W * H), q = [[Math.floor(map.fxAt[0]), Math.floor(map.fxAt[1] + pr[1] - 1)]]; seen[q[0][1] * W + q[0][0]] = 1; while (q.length) { const [x, y] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H || seen[Y * W + X] || T.SOLID[A(X, Y)]) return; seen[Y * W + X] = 1; q.push([X, Y]); }); } for (let i = 0; i < W * H; i++) if (!seen[i] && !T.SOLID[tt[i]]) tt[i] = 10;
      for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (seen[y * W + x] && map.pk[y * W + x] === 1 && (x * 7 + y * 13) % 11 === 0) map.lots.push([x + 0.5, y + 0.6]); }
    return map;
  }

  /* ================= 땅 그리기 ================= */
  function paint(map, T) {
    const { w, h, at, pk, M } = map, W = w * TS, H = h * TS, [c, x] = T.mk(W, H), rnd = T.seeded('kvp-' + map.id), P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); }, LK = lookOf(M), need = [], HB = window.GoRPGHarbor;
    const im = T.img79(LK.g); if (!im) need.push(LK.g); const pat = window.GoRPGNatCity.pat, mkp = n => x.createPattern(pat(n, T), 'repeat'), grass = im ? x.createPattern(im, 'repeat') : LK.snow ? '#E8F0F6' : '#6FA548', dirt = mkp('dirt'), cob = mkp('jp2'), wat = mkp('water');
    x.fillStyle = grass; x.fillRect(0, 0, W, H); P(0, 0, W, H, LK.tint); map.water = []; map.glows = []; map.objs = [];
    { const nz = T.noise2('kv-' + map.id), [nc, nx] = T.mk(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const n = nz(i * 2, y * 2, 5); nx.fillStyle = n < 0.5 ? `rgba(20,30,0,${((0.5 - n) * (LK.snow ? 0.14 : 0.36)).toFixed(3)})` : `rgba(255,250,200,${((n - 0.5) * 0.24).toFixed(3)})`; nx.fillRect(i, y, 1, 1); } x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(nc, 0, 0, W, H); x.restore(); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (!pk[y * w + i] && at(i, y) !== 1) for (let q = 0; q < 2; q++) if (rnd() < 0.42) { const a = i * TS + rnd() * 28 | 0, b = y * TS + rnd() * 26 | 0; P(a, b, 2, 5, LK.snow ? 'rgba(120,150,190,.4)' : 'rgba(30,80,20,.45)'); P(a + 2, b + 1, 2, 4, LK.snow ? 'rgba(255,255,255,.8)' : 'rgba(190,230,120,.42)'); }
    // 마당: 집 앞뒤의 다져진 흙 (둥근 얼룩을 이어 부드럽게)
    { const [m, mx] = T.mk(W >> 2, H >> 2); mx.fillStyle = '#000'; for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (pk[y * w + i] === 1) { mx.beginPath(); mx.ellipse(i * 8 + 4 + rnd() * 2 - 1, y * 8 + 4, 6.4 + rnd() * 1.6, 5.6 + rnd() * 1.4, 0, 0, 7); mx.fill(); } map.props.filter(p => p.house).concat(map.buildings.map(b => ({ x: b.x, y: b.y, fw: b.w, fh: b.h }))).forEach(p => { mx.beginPath(); mx.ellipse((p.x + p.fw / 2) * 8, (p.y + p.fh) * 8 - 2, (p.fw / 2 + 0.7) * 8, 13, 0, 0, 7); mx.fill(); });
      const [q, qx] = T.mk(W, H); qx.imageSmoothingEnabled = true; qx.drawImage(m, 0, 0, W, H); qx.globalCompositeOperation = 'source-in'; qx.fillStyle = qx.createPattern(pat('dirt', T), 'repeat'); qx.fillRect(0, 0, W, H); x.globalAlpha = LK.snow ? 0.5 : 0.82; x.drawImage(q, 0, 0); x.globalAlpha = 1; }
    // 논밭
    (map.fields || []).forEach(f => { const X = f.x * TS, Y = f.y * TS, ww = f.w * TS, hh = f.h * TS; if (f.k === 13) { P(X - 4, Y - 4, ww + 8, hh + 8, '#8A6A3C'); P(X - 4, Y - 4, ww + 8, 3, '#B8945A'); x.fillStyle = wat; x.fillRect(X + 4, Y + 4, ww - 8, hh - 8); P(X + 4, Y + 4, ww - 8, hh - 8, 'rgba(70,120,50,.35)'); P(X + 4, Y + 4, ww - 8, 4, 'rgba(30,40,20,.45)'); for (let b = Y + 14; b < Y + hh - 8; b += 14) for (let a = X + 12 + (((b - Y) / 14) % 2) * 4; a < X + ww - 10; a += 11) { P(a, b - 6, 2, 9, '#5E9A34'); P(a - 3, b - 4, 2, 7, '#79B744'); P(a + 3, b - 5, 2, 8, '#8CC653'); } }
      else if (LK.snow) { P(X, Y, ww, hh, '#A9B8D2'); P(X, Y, ww, 3, '#FFFFFF'); for (let b = Y + 5; b < Y + hh - 8; b += 16) { P(X + 4, b, ww - 8, 9, '#F4F8FF'); P(X + 4, b + 9, ww - 8, 3, '#8296BC'); for (let a = X + 10; a < X + ww - 12; a += 18) if (rnd() < 0.6) { P(a, b - 2, 2, 7, '#9A7A4A'); P(a + 3, b, 2, 5, '#C2A468'); } } }
      else { P(X, Y, ww, hh, '#7E5732'); P(X, Y, ww, 2, '#9A7044'); P(X, Y + hh - 3, ww, 3, 'rgba(40,20,6,.45)'); const C = [['#4E9A3A', '#8CCB5A', '#E8503A'], ['#3E8A4A', '#A8E070', '#F4F0E0'], ['#6AA83A', '#C4E070', '#FFC23D']][f.c]; for (let b = Y + 5; b < Y + hh - 10; b += 16) { P(X + 4, b + 9, ww - 8, 4, 'rgba(50,26,8,.5)'); P(X + 4, b + 2, ww - 8, 7, '#94683C'); for (let a = X + 8; a < X + ww - 12; a += 14) { const o = rnd() * 3 | 0; P(a, b - 1 + (o & 1), 9, 6, C[0]); P(a + 1, b - 3 + (o & 1), 6, 4, C[1]); if (rnd() < 0.34) P(a + 3, b + 1, 4, 4, C[2]); } } } });
    // 길: 굽은 선을 붓으로 (어두운 테 → 흙 → 밟힌 가운데) + 가장자리 풀·돌
    const line = (r, wd, col, a = 1) => { x.save(); x.globalAlpha = a; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = wd; x.strokeStyle = col; x.beginPath(); r.d.forEach(([a1, b1], i) => x[i ? 'lineTo' : 'moveTo'](a1 * TS, b1 * TS)); x.stroke(); x.restore(); }, ov = (q, d, col, a = 1) => { x.save(); x.globalAlpha = a; x.fillStyle = col; x.beginPath(); x.ellipse(q.x * TS, q.y * TS, q.rx * TS + d, q.ry * TS + d, 0, 0, 7); x.fill(); x.restore(); };
    const RD = map.roads.slice().sort((a, b) => (a.k === 6) - (b.k === 6)), edgeC = LK.snow ? 'rgba(110,120,150,.55)' : 'rgba(74,48,20,.55)', dc = LK.snow ? 'rgba(226,236,250,.45)' : 'rgba(255,236,190,.16)';
    RD.forEach(r => line(r, r.w * TS + 14, grass)); RD.forEach(r => line(r, r.w * TS + 7, edgeC)); map.plazas.forEach(q => ov(q, 6, edgeC));
    RD.forEach(r => line(r, r.w * TS, r.k === 6 ? cob : dirt)); map.plazas.forEach(q => ov(q, 0, cob)); RD.filter(r => r.k === 6).forEach(r => line(r, r.w * TS - 8, cob)); const all = (k, col) => { x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2.5 * TS * k; x.strokeStyle = col; x.beginPath(); RD.forEach(r => r.d.forEach(([a1, b1], i) => x[i ? 'lineTo' : 'moveTo'](a1 * TS, b1 * TS))); x.stroke(); x.restore(); }; all(0.5, dc); if (LK.snow) all(1, 'rgba(236,244,255,.34)'); map.plazas.forEach(q => { ov(q, -26, dc); x.save(); x.lineWidth = 4; x.strokeStyle = LK.snow ? '#C3CCE0' : '#D9C194'; x.beginPath(); x.ellipse(q.x * TS, q.y * TS, q.rx * TS - 5, q.ry * TS - 5, 0, 0, 7); x.stroke(); x.restore(); });
    RD.forEach(r => r.d.forEach(([a, b], i) => { if (i % 2) return; const n = r.d[Math.min(r.d.length - 1, i + 1)], dx = n[0] - a, dy = n[1] - b, L = Math.hypot(dx, dy) || 1; [-1, 1].forEach(s => { if (rnd() < 0.5) return; const o = r.w / 2 + rnd() * 0.18 - 0.05, X = (a - dy / L * o * s) * TS, Y = (b + dx / L * o * s) * TS, tx = Math.floor((a - dy / L * (o + 0.35) * s)), ty = Math.floor((b + dx / L * (o + 0.35) * s)); if (at(tx, ty) === 1) return; if (rnd() < 0.3) { P(X - 3 | 0, Y - 2 | 0, 7, 5, LK.snow ? '#9FB2CC' : '#A8936C'); P(X - 3 | 0, Y - 2 | 0, 6, 2, LK.snow ? '#E6EEFA' : '#D2BE94'); } else { P(X | 0, Y - 5 | 0, 2, 7, LK.snow ? '#D8E6F6' : '#4F8A30'); P(X + 3 | 0, Y - 3 | 0, 2, 5, LK.snow ? '#FFFFFF' : '#86BE4A'); P(X - 3 | 0, Y - 3 | 0, 2, 5, LK.snow ? '#B8CCE6' : '#3E7426'); } }); }));
    // 꽃
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (at(i, y) === 5) for (let k = 0; k < 3; k++) { const a = i * TS + 3 + rnd() * 24 | 0, b = y * TS + 3 + rnd() * 20 | 0, col = LK.fl[Math.floor(rnd() * LK.fl.length)]; if (!LK.snow) P(a + 2, b + 5, 2, 5, '#3E7A2E'); P(a, b + 2, 6, 2, col); P(a + 2, b, 2, 6, col); P(a + 2, b + 2, 2, 2, '#FFE45C'); }
    HB.paint(map, x, T);
    // 그림자와 세우는 것들
    const shade = (a, b, ww, d) => { const g = x.createLinearGradient(0, b - 6, 0, b + d); g.addColorStop(0, 'rgba(20,14,30,.42)'); g.addColorStop(1, 'rgba(20,14,30,0)'); x.fillStyle = g; x.fillRect(a, b - 6, ww, d + 6); }, spot = (cx, by, rx, ry) => { x.fillStyle = 'rgba(20,24,16,.28)'; x.beginPath(); x.ellipse(cx, by, rx, ry, 0, 0, 7); x.fill(); };
    map.props.forEach(p => { const cx = (p.x + p.fw / 2) * TS, by = (p.y + p.fh) * TS + (p.house ? 0 : 1), hh = p.pw * (p.house ? 0.76 : 1.5), n = p.house && LK.snow ? p.n + 's' : p.n; if (p.house) shade(cx - p.pw * 0.44, by, p.pw * 0.9, 15); else spot(cx, by - 4, p.pw * 0.4, 8); map.objs.push({ p79: n, pw: p.pw, flip: p.flip, cx, by, img: { width: p.pw, height: hh }, x: cx - p.pw / 2, y: by - hh, sy: by - 3 }); if (p.n === 'dc_lantern') map.glows.push({ x: cx, y: by - 30, r: 74, col: '#FFC46A' }); if (p.house) map.glows.push({ x: cx + 20, y: by - 40, r: 70, col: '#FFC46A' }); });
    map.buildings.forEach(b => { shade(b.x * TS - 6, (b.y + b.h) * TS, b.w * TS + 12, 16); map.objs.push({ img: { width: b.w * TS + 34, height: 200 }, x: b.x * TS - 17, y: (b.y + b.h) * TS - 194, sy: (b.y + b.h) * TS - 1, b }); map.glows.push({ x: (b.door.x + 0.5) * TS, y: (b.y + b.h - 1) * TS, r: 80, col: '#FFD27A' }); });
    { const f = map.forge; spot((f.x + f.w / 2) * TS, (f.y + f.h) * TS, 66, 9); map.objs.push({ img: { width: 150, height: 150 }, x: f.x * TS - 22, y: (f.y + f.h) * TS - 146, sy: (f.y + f.h) * TS - 1, forge: f }); map.glows.push({ x: (f.x + 0.7) * TS, y: (f.y + 1.2) * TS, r: 80, col: '#FF8A3D' }); }
    if (map.station) { const s = map.station; shade(s.x * TS - 10, (s.y + s.h) * TS, s.w * TS + 20, 16); map.objs.push({ station: s, img: { width: s.w * TS + 66, height: 200 }, x: s.x * TS - 33, y: (s.y + s.h) * TS - 194, sy: (s.y + s.h) * TS - 1 }); }
    map.fences.forEach(f => { const q = wall(f.n, T, LK.snow, map.id + f.x); shade(f.x * TS, (f.y + 1) * TS - 2, f.n * TS, 9); map.objs.push({ img: q, x: f.x * TS, y: (f.y + 1) * TS - 32, sy: (f.y + 1) * TS - 2, wall: true }); });
    map.trees.forEach(([tx, ty, n, S, fl]) => { const bx = tx * TS + 16, by = (ty + 1) * TS - 2; spot(bx + 3, by - 2, S * 0.28, 8); map.objs.push({ jj: 'deco', im: n, dw: S, flip: fl, noSh: true, img: { width: S, height: S * 1.2 }, x: bx - S / 2, y: by - S * 1.2, sy: by, bx, by }); });
    if (map.way) map.objs.push({ way: true, img: { width: 200, height: 176 }, x: map.way.x - 100, y: map.way.y - 170, sy: map.way.y });
    if (map.gStele) { const g = map.gStele, sp = T.steleSprite(); map.objs.push({ sign: true, stele: true, img: sp, x: g.x - sp.width / 2, y: g.y - sp.height + 6, sy: g.y }); }
    map.dgs.forEach(d => { const di = T.img79(d.k); if (di) { x.save(); x.imageSmoothingEnabled = true; x.drawImage(di, d.x * TS, d.y * TS); x.restore(); } else need.push(d.k); });
    HB.objs(map);
    const glow = (cx, cy, rx, ry) => { x.save(); x.translate(cx, cy); x.scale(rx / ry, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, ry); g.addColorStop(0, 'rgba(255,250,215,.38)'); g.addColorStop(1, 'rgba(255,245,200,0)'); x.fillStyle = g; x.fillRect(-ry, -ry, ry * 2, ry * 2); x.restore(); };
    map.gates.forEach(g => { if (g.zone) return; const m = (g.a0 + g.a1 + 1) / 2 * TS; if (g.side === 'l') glow(0, m, 130, 90); else if (g.side === 'r') glow(W, m, 130, 90); else glow(m, g.side === 'u' ? 0 : H, 90, 110); });
    map.objs.sort((a, b) => a.sy - b.sy); map.mini = mini(map, T, LK);
    if (need.length && !map.texWait) { map.texWait = true; need.forEach(n => T.img79(n, () => { map.texWait = false; map.ground = paint(map, T); map.gv = (map.gv | 0) + 1; })); }
    return c;
  }
  // 돌담: 막돌을 쌓고 위에 기와(눈 고을은 눈)를 얹음
  const wc = {};
  function wall(n, T, snow, key) {
    const k = n + (snow ? 's' : '') + (hash(key) % 3); if (wc[k]) return wc[k]; const [c, x] = T.mk(n * TS, 32), r = T.seeded('wall' + k), P = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); }, W = n * TS;
    P(0, 6, W, 26, '#4E3E2C'); for (let j = 0; j < 3; j++) for (let a = -(j % 2) * 7; a < W;) { const q = 10 + Math.floor(r() * 9), col = ['#A8987A', '#94846A', '#B8A88A', '#8C7E68'][Math.floor(r() * 4)], X = Math.max(1, a + 1), E = Math.min(W - 1, a + q); if (E > X) { P(X, 11 + j * 7, E - X, 6, col); P(X, 11 + j * 7, E - X, 2, T.shade(col, 0.24)); } a += q + 1; }
    P(0, 0, W, 11, '#241A14'); for (let a = 0; a < W; a += 8) { P(a + 1, 1, 6, 8, snow ? '#E8F0FA' : '#5A6270'); P(a + 1, 1, 2, 8, snow ? '#FFFFFF' : '#858E9E'); P(a + 1, 8, 6, 2, '#363C48'); } P(0, 0, W, 2, snow ? '#FFFFFF' : '#9AA2B0'); return (wc[k] = c);
  }
  function mini(map, T, LK) { const { w, h, at, pk } = map, [c, x] = T.mk(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = at(i, y), k = pk[y * w + i]; x.fillStyle = v === 7 ? '#FFD27A' : v === 6 ? '#E0913A' : v === 9 ? '#FF8A3D' : v === 11 ? '#9AE6FF' : k === 9 ? '#3FA0D0' : k === 8 ? '#F0D898' : k === 10 ? '#C08A4E' : k === 13 ? '#7CC8A0' : k === 12 ? '#A87C48' : v === 1 ? '#E6D3A4' : v === 2 ? (LK.snow ? '#9FC0DC' : '#3E7A34') : v === 10 && !k ? (LK.snow ? '#C8D8EC' : '#6FA048') : v === 10 ? '#B88A50' : LK.snow ? '#EEF4FC' : '#86BE5A'; x.fillRect(i, y, 1, 1); } return c; }
  window.GoRPGKorVil = { make, paint, SIZE, LOOK };
})();
