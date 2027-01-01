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
  const L0 = { g: 'r0m_ground', tint: 'rgba(44,72,20,.10)', trees: [['n_t_pine1', 112], ['n_t_zelkova', 112], ['n_t_pine2', 108], ['n_t_oak', 108]], nice: [['n_t_persimmon', 104], ['n_t_ginkgo', 102], ['n_t_zelkova', 104]], fl: ['#FFE45C', '#FF8AB0', '#FFFFFF'] };
  const LOOK = { 0: L0, 4: { g: 'r0m_ground', tint: 'rgba(110,92,40,.26)', trees: [['n_t_pine1', 112], ['n_t_pine2', 112], ['dc_cliffpine', 116]], nice: [['n_t_maple', 100], ['n_t_oak', 104], ['n_t_persimmon', 102]], fl: ['#FFB13D', '#FFFFFF', '#E8A0FF'], rock: true },
    5: { g: 'r5m_ground', tint: 'rgba(255,255,255,.12)', trees: [['n_t_snowpine', 104], ['n_t_snowpine', 116]], nice: [['dc_birch', 98], ['n_t_snowpine', 100]], fl: ['#CFE8FF', '#FFFFFF', '#9AD0F5'], snow: true },
    7: { g: 'r0m_ground', tint: 'rgba(120,170,60,.16)', trees: [['n_t_cherry', 116], ['n_t_pine1', 110], ['n_t_cherry', 114]], nice: [['n_t_cherry', 112], ['n_t_magnolia', 104], ['n_t_cherry', 112]], fl: ['#FFC2D8', '#FF9EC2', '#FFFFFF'] } };
  // 일본·중국 작은 마을 (asia.js LOOK 의 집·나무·등불을 씀): 벚꽃 고을 · 버드나무 고을
  const NAT = { jp: { g: 'r0m_ground', tint: 'rgba(96,140,60,.12)', trees: [['n_t_pine1', 112], ['n_t_cherry', 114], ['n_t_pine2', 110], ['n_t_maple', 102]], nice: [['n_t_cherry', 114], ['n_t_cherry', 114], ['n_t_maple', 102]], fl: ['#FFC2D8', '#FF9EC2', '#FFFFFF'], side: [['jp_pot', 40, 1], ['dc_hay', 66, 2], ['kr_basket', 60, 2]] },
    cn: { g: 'r0m_ground', tint: 'rgba(120,130,40,.14)', trees: [['n_t_willow', 114], ['n_t_pine2', 110], ['n_t_oak', 106]], nice: [['n_t_ginkgo', 102], ['n_t_magnolia', 106], ['n_t_willow', 112]], fl: ['#FFC23D', '#FF6A5A', '#FFFFFF'], side: [['cn_pot', 36, 1], ['dc_jars', 62, 2], ['dc_hay', 68, 2]] } };
  const lookOf = M => NAT[M.nat] || LOOK[M.region] || L0;
  const HUT = [['n_kr_h1', 178, 5, 3], ['n_kr_h2', 176, 5, 3], ['n_kr_h3', 176, 5, 3]], GIWA = [['n_kr_h4', 178, 5, 3], ['n_kr_h5', 210, 6, 3], ['n_kr_h6', 182, 5, 3]];
  const ORDER = { big: [3, 4, 0, 5, 3, 1, 4, 2], mid: [0, 3, 1, 5, 2, 4], small: [0, 1, 2, 3, 0, 2, 1] };
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  // 실제로 바다 옆이지만 뱃길 출구가 없는 고을: 그쪽에 바다와 고깃배만 보임
  const VIEW = { 속초: 'r', 삼척: 'r', 영덕: 'r', 울진: 'r', 원산: 'r', 강릉: 'r', 고흥: 'd', 안개나루: 'd', 소금나루: 'd', 얼음나루: 'u', 벳푸: 'r', 도모노우라: 'd', 고치: 'd' }, INLAND = new Set(['안개나루', '소금나루', '얼음나루']);   // INLAND = 강나루

  function make(M, R, T) {
    const D = T.D, K = M.big ? 'big' : M.small ? 'small' : 'mid', Z = SIZE[K], w = Z.w, h = Z.h, mid = Z.mid, hs = hash(M.name), rnd = T.seeded('kv2-' + M.id), pick = a => a[Math.floor(rnd() * a.length)];
    const t = new Uint8Array(w * h), pk = new Uint8Array(w * h), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; }, P = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) pk[y * w + x] = v; };
    const map = { id: M.id, M, R, w, h, t, pk, at, set, mid, kv: K, buildings: [], doors: [], spawns: [], props: [], army: [], trees: [], lamps: [], roads: [], plazas: [], lots: [], fields: [], fences: [], dgs: [], ext: true };
    const flip = hs % 2 === 1, LK = lookOf(M);
    /* ---------- 출구 ---------- */
    const links = M.links || [], gs = []; map.exitL = M.prev || null; map.exitR = M.next || null; const sasin = D.SASIN && D.SASIN.on && D.SASIN.gateMap === M.id, nk = D.ND_KEYS.find(k => D.ND[k].home === M.id), cave = sasin ? { k: 'dg_ruin', to: D.SASIN.entry, sx: true } : nk ? { k: 'dg_cave', to: D.ND[nk].entry } : null;   // 마을 위쪽의 던전 입구
    if (M.prev) gs.push({ side: 'l', to: M.prev, a0: mid - 1, a1: mid + 1, legacy: true, back: true }); if (M.next) gs.push({ side: 'r', to: M.next, a0: mid - 1, a1: mid + 1, legacy: true });
    const upX = Math.round(w * (flip ? 0.36 : 0.64)), dnX = Math.round(w * (flip ? 0.6 : 0.4));
    links.forEach(q => { if (q.side === 'l' || q.side === 'r') gs.push({ side: q.side, to: q.to, a0: mid - 1, a1: mid + 1, link: true, town: true }); else { const c = q.side === 'u' ? upX : dnX; gs.push({ side: q.side, to: q.to, a0: c - 1, a1: c + 1, link: true, town: true }); } });
    map.gates = gs; const has = s => gs.some(g => g.side === s), HB = window.GoRPGHarbor, sea = new Set(HB.sides(D, gs).map(g => g.side)); const vs = VIEW[M.name]; if (vs && !has(vs)) { map.view = { side: vs, to: null, view: true, river: INLAND.has(M.name) }; sea.add(vs); }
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
    if (cave) { const x0 = (w >> 1) - 3, y0 = 1, DG = T.DUNGEON[cave.k]; DG.t.forEach((r, j) => [...r].forEach((ch, i) => { set(x0 + i, y0 + j, ch === 'X' ? 10 : ch === 'D' ? 13 : ch === 'r' ? 12 : at(x0 + i, y0 + j)); })); map.dgs = [Object.assign({ x: x0, y: y0 }, cave)]; busy.push([x0 - 1, 0, x0 + 8, y0 + DG.t.length + 1]); const gx = x0 + 3; road([[gx, y0 + DG.t.length + 0.4], [gx + 0.6, (y0 + DG.t.length + mid) / 2], [gx, LY[0](gx)]], 2.4, 5); }
    // 광장: 창고 · 우물이나 정자 · 잡화상 · 이정표
    const sy = py + 1.1; map.storeAt = [(cx - pr[0] + 1.7) * TS, sy * TS]; map.shopAt = [(cx + pr[0] - 1.7) * TS, sy * TS]; map.fxAt = [cx, py];
    [[map.storeAt, 2.1], [map.shopAt, 2.1]].forEach(([q, r]) => busy.push([q[0] / TS - r, q[1] / TS - 3.4, q[0] / TS + r, q[1] / TS + 0.6]));
    if (K === 'small') prop('kr_well', cx - 1, Math.round(py) - 1, 2, 1, 96); else prop(K === 'big' ? 'kr_pavil2' : 'kr_pavil', cx - 2, Math.round(py) - 1, 4, 2, K === 'big' ? 166 : 160, { hh: 0.85 });
    { const wx = cx + (flip ? -1 : 1) * (pr[0] + 1.2), wy = LY[0](wx) + mw / 2 + 0.9; map.way = { x: wx * TS, y: wy * TS }; set(Math.floor(wx), Math.floor(wy - 0.2), 10); busy.push([wx - 3.1, wy - 5.4, wx + 3.1, wy + 0.4]); }
    const okSpot = (x0, yb, fw, fh, up) => area(x0, yb - fh + 1, x0 + fw - 1, yb) && !hits(x0 - 0.3, yb + 1 - up, x0 + fw + 0.3, yb + 1);
    // 길 i 를 바라보는 자리 찾기: 바라는 x 에서 가까운 곳부터
    const seat1 = (i, want, fw, fh, up, max = 14) => { for (let d = 0; d <= max; d++) for (const s of d ? [d, -d] : [0]) { const x0 = Math.round(want + s); if (x0 < 3 || x0 + fw > w - 3 || i && (x0 < ends[i - 1][0] - 1 || x0 + fw > ends[i - 1][1] + 2)) continue; const wd = i ? 2.5 : mw, yb = top(i, x0, x0 + fw, wd) - 2; if (okSpot(x0, yb, fw, fh, up)) return [x0, yb]; } return null; };
    const seat = (i, want, fw, fh, up, max) => { for (const k of [i, ...Z.rows.keys()]) { const s = seat1(k, want, fw, fh, up, k === i ? max : w); if (s) return s; } return null; };
    const FX = f => (flip ? 1 - f : f), link = (x, y, i) => { for (let yy = y; yy < y + 6 && at(x, yy) !== 1; yy++) if (FREE.has(at(x, yy))) { set(x, yy, 1); P(x, yy, 5); if (FREE.has(at(x + 1, yy))) { set(x + 1, yy, 1); P(x + 1, yy, 5); } } };
    const BW = { potion: 5, chief: 6, school: 6, train: 6 };
    const bld = (type, i, f) => { const b0 = D.BUILDINGS.find(b => b.type === type), bw = BW[type], s = seat(i, FX(f) * w - bw / 2, bw, 3, 5.2, 30); if (!s) return; const b = Object.assign({}, b0, { x: s[0], y: s[1] - 2, w: bw, h: 3 }); block(b.x, b.y, bw, 3, 6); b.door = { x: b.x + (bw >> 1), y: s[1] }; set(b.door.x, b.door.y, 7); map.buildings.push(b); map.doors.push(b); busy.push([b.x - 0.7, b.y - 2.2, b.x + bw + 0.7, b.y + 3]); link(b.door.x, s[1] + 1); yard(b.x - 1, b.y + 2, b.x + bw, s[1] + 2); };
    if (K === 'big') { bld('chief', 0, 0.3); bld('school', 0, 0.8); bld('potion', 0, 0.12); bld('train', 1, 0.82); } else if (K === 'mid') { bld('chief', 0, 0.26); bld('school', 0, 0.82); bld('potion', 1, 0.24); bld('train', 1, 0.84); } else { bld('chief', 0, 0.22); bld('potion', 0, 0.78); }
    if (!M.noForge) { const s = seat(1, FX(K === 'small' ? 0.76 : 0.66) * w - 1.5, 5, 2, 4.4, 30); map.forge = { x: s[0], y: s[1] - 1, w: 3, h: 2 }; block(s[0], s[1] - 1, 3, 2, 9); busy.push([s[0] - 0.8, s[1] - 3.6, s[0] + 5, s[1] + 1]); yard(s[0] - 1, s[1], s[0] + 5, s[1] + 2); }
    if (K === 'mid') { const s = seat(1, FX(0.44) * w - 3, 7, 2, 5.4, 30); if (s) { map.station = { x: s[0] + 1, y: s[1] - 1, w: 6, h: 2, nx: s[0] + 0.1 }; block(s[0] + 1, s[1] - 1, 6, 2, 11); busy.push([s[0] - 1, s[1] - 4.4, s[0] + 8, s[1] + 1]); yard(s[0] - 1, s[1], s[0] + 8, s[1] + 2); } }
    if (K === 'big') { const s = seat(1, FX(0.14) * w - 3, 7, 2, 5.4, 30); map.station = { x: s[0] + 1, y: s[1] - 1, w: 6, h: 2, nx: s[0] + 0.1 }; block(s[0] + 1, s[1] - 1, 6, 2, 11); busy.push([s[0] - 1, s[1] - 4.4, s[0] + 8, s[1] + 1]); yard(s[0] - 1, s[1], s[0] + 8, s[1] + 2); const hx = xa + (w - xa * 2) * FX(0.62); map.hellAt = [hx, LY[2](hx) - 0.2]; }
    if (D.GURI && M.id === D.GURI.home) { const g0 = D.GURI.stele, gx = Math.round(cx + (flip ? -1 : 1) * 13), gy = Math.floor(LY[0](gx) + mw / 2 + 3); block(gx, gy, 2, 1, 3); map.gStele = { tx: gx, ty: gy, x: (gx + 1) * TS, y: (gy + 1) * TS, text: g0.text, name: g0.name, img: g0.img }; busy.push([gx - 1, gy - 5, gx + 3, gy + 1.3]); yard(gx - 2, gy - 1, gx + 3, gy + 2); }
    // 하는 일이 있는 작은 마을: 일터 마당
    const JP = K === 'small' && T.JOB_PROPS[M.job]; if (JP) { const s = seat(1, FX(0.2) * w - 5, 10, 2, 3.4, 24) || seat(1, FX(0.2) * w - 5, 7, 2, 3, 30); if (s) { yard(s[0] - 1, s[1] - 2, s[0] + 10, s[1] + 2); JP.slice(0, 3).forEach(([a, pw], i) => { if (area(s[0] + i * 3.5 | 0, s[1], (s[0] + i * 3.5 | 0) + 1, s[1])) prop(a, s[0] + i * 3.5 | 0, s[1] - (i % 2), 2, 1, pw); }); map.jobAt = [s[0] + 5, s[1] + 1.9]; } }
    // 집: 길마다 왼쪽에서 오른쪽으로, 사이는 1~4칸씩 들쭉날쭉
    let hk = hs % 7; const AL = M.nat && window.GoRPGAsia.LOOK[M.nat], HP = AL ? AL.hut : [...HUT, ...GIWA], TH = { n_jp_h1: 0.9 }, rowsOf = [];
    for (let i = 0; i < n; i++) { const row = []; let x = (i ? ends[i - 1][0] : has('l') || sea.has('l') ? 3 : xa) + Math.floor(rnd() * 2) - 1; const xe = (i ? ends[i - 1][1] : has('r') || sea.has('r') ? w - 3 : xb) + 1;
      while (x < xe) { const H = HP[ORDER[K][hk % ORDER[K].length] % HP.length], fw = H[2], yb = x + fw < xe + 2 && x > 1 ? top(i, x, x + fw, i ? 2.5 : mw) - (rnd() < 0.3 ? 2 : 1) : -1;
        if (yb > 4 && okSpot(x, yb, fw, 3, H[1] / TS * (AL ? TH[H[0]] || 0.8 : 0.72))) { const skip = rnd(); if (skip < (K === 'small' ? 0.12 : 0.08) && row.length) { row.push(['garden', x, yb, fw]); x += fw + 1; continue; } prop(H[0], x, yb - 2, fw, 3, H[1], { house: true, hh: AL ? TH[H[0]] || 0.8 : 0.7 }); hk++; yard(x - 1, yb - 1, x + fw, yb + 2); row.push(['house', x, yb, fw]); x += fw + 1 + Math.floor(rnd() * (K === 'big' ? 3 : 4)); } else x++; }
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
    const small = LK.side || [['dc_jars', 62, 2], ['dc_hay', 70, 2], ['prop_jars', 60, 2], ['kr_basket', 60, 2]]; map.props.filter(p => p.house).forEach(p => { if (rnd() < 0.55) { const q = pick(small), s = rnd() < 0.5 ? p.x - q[2] : p.x + p.fw, y = p.y + p.fh - 1; if (area(s, y, s + q[2] - 1, y) && !hits(s + 0.1, y, s + q[2] - 0.1, y + 1)) prop(q[0], s, y, q[2], 1, q[1]); } });
    // 장승 · 등: 마을 들머리와 광장
    gs.forEach(g => { if (sea.has(g.side)) return; const c = (g.a0 + g.a1 + 1) / 2; const q = g.side === 'l' ? [3, Math.floor(LY[0](3) - mw / 2 - 1.2)] : g.side === 'r' ? [w - 4, Math.floor(LY[0](w - 4) - mw / 2 - 1.2)] : g.side === 'u' ? [upX + 2, 4] : [dnX + 2, h - 4]; if (area(q[0], q[1], q[0], q[1]) && !hits(q[0], q[1], q[0] + 1, q[1] + 1)) prop(AL ? AL.lamp[0] : 'dc_jangseung', q[0], q[1], 1, 1, AL ? AL.lamp[1] : 60); });
    [[-1, -0.62], [1, -0.62], [-0.55, 0.86], [0.55, 0.86]].forEach(([a, b]) => { const x = Math.floor(cx + a * (pr[0] - 1.4)), y = Math.floor(py + b * pr[1]); if (at(x, y) === 1 && !hits(x, y, x + 1, y + 1)) prop(AL ? AL.lamp[0] : 'dc_lantern', x, y, 1, 1, AL ? AL.lamp[1] * 0.9 : 42); });
    /* ---------- 나무: 집·담·길을 덮지 않는 자리에만 ---------- */
    const TALL = { n_t_snowpine: 1.5, n_t_pine2: 1.6, n_t_pine1: 1.15, n_t_ginkgo: 1.25, dc_birch: 1.2 }, canTree = (x, y, S, edge, im) => { const hw = S / TS * 0.42, up = S / TS * (TALL[im] || 0.95); if (!FREE.has(at(x, y)) || pk[y * w + x] > 1 || hits(x + 0.5 - hw, y + 1 - up, x + 0.5 + hw, y + 1.05)) return false; for (let j = 0; j <= Math.ceil(up); j++) for (let i = -1; i <= 1; i++) { const v = at(x + i, y - j); if ((v === 1 || v === 7) && j < Math.max(3, up - 0.5)) return false; const q = pk[(y - j) * w + x + i]; if (q === 12 || q === 13) return false; } for (let j = 0; j <= 1; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j) === 1) return false; return true; };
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
    // 길 사이 풀밭과 마을 아래쪽 (선생님 12/29 「오른쪽 위에만 나무가 있고 나머지는 건물만 있더라」): 나무에서 먼 곳부터 골고루. 집·문·표지판은 덮지 않고, 위쪽 길은 한 칸까지만 덮음
    { const R2 = T.seeded('kvt-' + M.id), all = LK.nice.concat(LK.trees), C = [], gx = 9, gy = 7; for (let y = 3; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (FREE.has(at(x, y)) && !pk[y * w + x]) C.push([x, y]);
      for (let i = C.length - 1; i > 0; i--) { const j = Math.floor(R2() * (i + 1)); [C[i], C[j]] = [C[j], C[i]]; }
      const clear = (x, y, S, im) => { const hw = S / TS * 0.38, up = S / TS * (TALL[im] || 1); if (!FREE.has(at(x, y)) || hits(x + 0.5 - hw, y + 1 - up, x + 0.5 + hw, y + 1.05) || map.jobAt && Math.hypot(map.jobAt[0] - x - 0.5, map.jobAt[1] - y - 1) < 2.2) return false; for (let j = 0; j <= Math.ceil(up); j++) for (let i = -1; i <= 1; i++) { const v = at(x + i, y - j), q = pk[(y - j) * w + x + i]; if (v === 7 || j && j < up - 1 && (v === 1 && i === 0 || q === 12 || q === 13)) return false; } return true; };
      for (const [k, gap, p] of [[0.92, 4.4, 1], [0.76, 3.3, 0.85], [0.62, 2.7, 0.5]]) for (const [x, y] of C) { if (R2() > p) continue; const own = all[hash(M.id + '/' + (x / gx | 0) + '/' + (y / gy | 0)) % all.length], im = R2() < 0.62 ? own : all[Math.floor(R2() * all.length)], S = im[1] * k * (0.9 + R2() * 0.2), fl = R2() < 0.5; if (map.trees.some(q => Math.hypot(q[0] - x, (q[1] - y) * 1.25) < gap) || !clear(x, y, S, im[0])) continue; set(x, y, 2); map.trees.push([x, y, im[0], S, fl]); } }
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
      for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (seen[y * W + x] && map.pk[y * W + x] === 1 && (x * 7 + y * 13) % 11 === 0) map.lots.push([x + 0.5, y + 0.6]);
      // 광개토대왕 이야기를 하는 여섯 사람: 비석 둘레에 넉넉히 떨어져 섬 (말풍선이 겹치지 않게) · 창고·대장간·길목 사람과도 떨어짐
      if (map.gStele) { const g = map.gStele, used = [map.storeAt, map.shopAt].map(q => [q[0] / TS, q[1] / TS]).concat(map.folkAt); if (map.forge) used.push([map.forge.x + 4, map.forge.y + 2.5]); if (map.station) used.push([map.station.nx, map.station.y + 2.5]);
        map.guriAt = [[-4, 0.5], [-1, 3], [0, 6.5], [6, 0.5], [-7, 4], [8, 5]].map(([dx, dy]) => { let best = null, bd = 1e9; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { if (!seen[y * W + x] || T.SOLID[A(x + 1, y)] || T.SOLID[A(x - 1, y)] || used.some(q => Math.abs(q[0] - x - 0.5) < 3.2 && Math.abs(q[1] - y - 0.6) < 2.2)) continue; const d = Math.hypot(x - g.tx - 1 - dx, y - g.ty - dy); if (d < bd) { bd = d; best = [x + 0.5, y + 0.6]; } } used.push(best); return best; }); } }
    return map;
  }

  /* ================= 땅 그리기 ================= */
  function paint(map, T) {
    const { w, h, at, pk, M } = map, W = w * TS, H = h * TS, [c, x] = (T.ground || T.mk)(W, H), rnd = T.seeded('kvp-' + map.id), P = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); }, LK = lookOf(M), need = [], HB = window.GoRPGHarbor;
    const VG = T.VG || window.GoRPGVGround, tx = (n, z) => VG.pat(x, T, n, need, z), SN = LK.snow, grass = tx(SN ? 'snow' : 'grass') || (SN ? '#E8F0F6' : '#7A9440');
    x.fillStyle = grass; x.fillRect(0, 0, W, H); P(0, 0, W, H, LK.tint); map.water = []; map.seaW = false; map.glows = []; map.objs = [];
    if (!T.dry) { const nz = T.noise2('kv-' + map.id), [nc, nx] = T.mk(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const n = nz(i * 2, y * 2, 5); nx.fillStyle = n < 0.5 ? `rgba(20,30,0,${((0.5 - n) * (SN ? 0.12 : 0.34)).toFixed(3)})` : `rgba(255,250,200,${((n - 0.5) * 0.24).toFixed(3)})`; nx.fillRect(i, y, 1, 1); } x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(nc, 0, 0, W, H); x.restore(); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (!pk[y * w + i] && at(i, y) !== 1 && rnd() < 0.2) VG.tuft(x, i * TS + rnd() * 30, y * TS + 8 + rnd() * 22, 6 + rnd() * 6, SN, rnd);
    /* 흙: 길, 마당, 집터를 한 덩어리로 */
    const RD = map.roads, homes = map.props.filter(p => p.house).map(p => ({ cx: (p.x + p.fw / 2) * TS, by: (p.y + p.fh) * TS, w: p.pw, dx: (p.x + p.fw / 2) * TS })).concat(map.buildings.map(b => ({ cx: (b.x + b.w / 2) * TS, by: (b.y + b.h) * TS, w: b.w * TS + 20, dx: (b.door.x + 0.5) * TS, main: 1 }))), wide = [map.station && { cx: (map.station.x + map.station.w / 2) * TS, by: (map.station.y + map.station.h) * TS, w: map.station.w * TS + 50 }, map.forge && { cx: (map.forge.x + map.forge.w / 2) * TS, by: (map.forge.y + map.forge.h) * TS, w: 150 }].filter(Boolean);
    homes.forEach(o => { let y = Math.floor(o.by / TS), i = Math.floor(o.dx / TS); while (y < h && at(i, y) !== 1 && y * TS < o.by + 170) y++; o.y1 = at(i, y) === 1 ? y * TS + 26 : o.by + 40; });   // 문 앞에서 길까지
    const line = (q, r, wd) => { q.lineWidth = wd; q.beginPath(); r.d.forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](a * TS, b * TS)); q.stroke(); }, oval = (q, o, d) => { q.beginPath(); q.ellipse(o.x * TS, o.y * TS, o.rx * TS + d, o.ry * TS + d, 0, 0, 7); q.fill(); };
    const yards = (q, gx) => { for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (pk[y * w + i] === 1) q.fillRect(i * TS - gx, y * TS - 2, TS + gx * 2, TS + 4); homes.concat(wide).forEach(o => { q.beginPath(); q.ellipse(o.cx, o.by - 6, o.w * 0.53 + gx, 30, 0, 0, 7); q.fill(); if (o.y1) q.fillRect(o.dx - 26, o.by - 4, 52, o.y1 - o.by); }); };
    const earth = q => { RD.forEach(r => line(q, r, r.w * TS + 2)); map.plazas.forEach(o => oval(q, o, 12)); yards(q, 2); }, M1 = VG.mask(T, W, H, earth, { blur: 22, rag: 0.62, soft: 0.13, hole: 9 }), M0 = VG.mask(T, W, H, earth, { blur: 26, rag: 0.62, soft: 0.3, grow: 0.16, hole: 9 });
    VG.fill(x, T, W, H, M0, SN ? '#7C86A0' : '#4E4A1C', 0.34); const dirt = tx('dirt') || '#C4A878', yd = SN ? dirt : tx('yard') || '#CDB280'; VG.fill(x, T, W, H, M1, dirt); if (SN) VG.fill(x, T, W, H, M1, 'rgba(214,226,244,.42)');
    VG.fill(x, T, W, H, VG.mask(T, W, H, q => yards(q, -4), { blur: 34, rag: 0.5, soft: 0.3 }), yd, SN ? 0.4 : 0.9);
    VG.fill(x, T, W, H, VG.mask(T, W, H, q => RD.forEach(r => line(q, r, r.w * TS * 0.46)), { blur: 34, rag: 0.4, soft: 0.42 }), SN ? 'rgba(236,244,255,.30)' : 'rgba(255,238,200,.20)');   // 밟혀서 밝아진 가운데
    /* 돌길과 광장: 가장자리 돌은 흙에 묻힘 */
    const stone = tx(M.nat === 'jp' ? 'cob' : M.nat === 'cn' || M.nat === 'ju' ? 'slab' : 'flag', 0.72) || '#BDB29C', pave = q => { RD.filter(r => r.k === 6).forEach(r => line(q, r, r.w * TS - 12)); map.plazas.forEach(o => oval(q, o, -2)); }, S1 = VG.mask(T, W, H, pave, { blur: 14, rag: 0.7, soft: 0.1 });
    VG.fill(x, T, W, H, S1, 'rgba(58,40,18,.5)', 1, 2); VG.fill(x, T, W, H, S1, stone); if (SN) VG.fill(x, T, W, H, S1, 'rgba(232,240,252,.3)');
    VG.trim(x, M1, rnd, SN); map.plazas.forEach(o => { for (let a = 0; a < 6.28; a += 0.2) if (rnd() < 0.5) VG.pebble(x, (o.x + Math.cos(a) * (o.rx + 0.15)) * TS, (o.y + Math.sin(a) * (o.ry + 0.15)) * TS, 2 + rnd() * 3, SN, rnd); });
    homes.forEach(o => { if (o.main || rnd() < 0.6) VG.steps(x, T, o.dx, o.by, Math.min(o.y1 - 14, o.by + 92), rnd, SN); });
    /* 논밭 */
    (map.fields || []).forEach(f => { const n = SN ? 'snowfield' : f.k === 13 ? 'paddy' : f.c === 1 ? 'pepper' : 'cabbage', t = T.img79('vg_' + n); if (!t) need.push('vg_' + n); VG.plot(x, T, f, t, rnd, SN); if (f.k === 13 && !SN) (T.paddy || window.GoRPGAlive.paddy)(x, f, TS); });
    // 꽃
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (at(i, y) === 5) for (let k = 0; k < 3; k++) { const a = i * TS + 3 + rnd() * 24, b = y * TS + 3 + rnd() * 20, col = LK.fl[Math.floor(rnd() * LK.fl.length)]; if (!SN) VG.tuft(x, a, b + 7, 6, SN, rnd); x.fillStyle = col; for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(a + Math.cos(q * 1.257) * 1.9, b + Math.sin(q * 1.257) * 1.6, 1.5, 0, 7); x.fill(); } x.fillStyle = '#FFE45C'; x.beginPath(); x.arc(a, b, 1.1, 0, 7); x.fill(); }
    HB.paint(map, x, T);
    // 그림자와 세우는 것들
    const shade = (a, b, ww, d) => { const g = x.createLinearGradient(0, b - 6, 0, b + d); g.addColorStop(0, 'rgba(20,14,30,.42)'); g.addColorStop(1, 'rgba(20,14,30,0)'); x.fillStyle = g; x.fillRect(a, b - 6, ww, d + 6); }, spot = (cx, by, rx, ry) => { x.fillStyle = 'rgba(20,24,16,.28)'; x.beginPath(); x.ellipse(cx, by, rx, ry, 0, 0, 7); x.fill(); };
    map.props.forEach(p0 => { const p = VG.prop(p0, SN), cx = (p.x + p.fw / 2) * TS, by = (p.y + p.fh) * TS + (p.house ? 0 : 1), hh = p.pw * (p.house ? (M.nat ? 1.05 : 0.76) : /_lamps?$|_jangs?$/.test(p.n) ? 2.7 : 1.5), n = p.house && !p.gov && LK.snow && p.n.startsWith('n_kr_') ? p.n + 's' : p.n; VG.ao(x, cx, by, p.pw * (p.house ? 1 : 0.86), p.house ? 1 : 0.6); map.objs.push({ p79: n, pw: p.pw, flip: p.flip, label: p.gov ? p.label : undefined, cx, by, img: { width: p.pw, height: hh }, x: cx - p.pw / 2, y: by - hh, sy: by - 3 }); if (/_lamps?$/.test(p.n)) map.glows.push({ x: cx, y: by - 30, r: 74, col: '#FFC46A' }); if (p.house) map.glows.push({ x: cx + 20, y: by - 40, r: 70, col: '#FFC46A' }); });
    map.buildings.forEach(b => { VG.ao(x, (b.x + b.w / 2) * TS, (b.y + b.h) * TS + 3, b.w * TS + 20); map.objs.push({ img: { width: b.w * TS + 34, height: 200 }, x: b.x * TS - 17, y: (b.y + b.h) * TS - 194, sy: (b.y + b.h) * TS - 1, b }); map.glows.push({ x: (b.door.x + 0.5) * TS, y: (b.y + b.h - 1) * TS, r: 80, col: '#FFD27A' }); });
    if (map.forge) { const f = map.forge; VG.ao(x, (f.x + f.w / 2) * TS, (f.y + f.h) * TS + 2, 140); map.objs.push({ img: { width: 150, height: 150 }, x: f.x * TS - 22, y: (f.y + f.h) * TS - 146, sy: (f.y + f.h) * TS - 1, forge: f }); map.glows.push({ x: (f.x + 0.7) * TS, y: (f.y + 1.2) * TS, r: 80, col: '#FF8A3D' }); }
    if (map.station) { const s = map.station; VG.ao(x, (s.x + s.w / 2) * TS, (s.y + s.h) * TS + 4, s.w * TS + 50); map.objs.push({ station: s, img: { width: s.w * TS + 66, height: 200 }, x: s.x * TS - 33, y: (s.y + s.h) * TS - 194, sy: (s.y + s.h) * TS - 1 }); }
    const wn = 'n_wall_' + (M.nat === 'ju' ? 'cn' : M.nat || (SN ? 'krs' : 'kr')), wi = T.img79(wn); if (!wi && map.fences.length) need.push(wn);
    if (wi) map.fences.forEach(f => { const q = wall(f.n, T, wi, wn); shade(f.x * TS, (f.y + 1) * TS - 2, f.n * TS, 9); map.objs.push({ img: q, x: f.x * TS, y: (f.y + 1) * TS - q.height, sy: (f.y + 1) * TS - 2, wall: true }); });
    map.trees.forEach(([tx, ty, n, S, fl]) => { const bx = tx * TS + 16, by = (ty + 1) * TS - 2; spot(bx + 3, by - 2, S * 0.28, 8); map.objs.push({ jj: 'deco', im: n, dw: S, flip: fl, noSh: true, img: { width: S, height: S * 1.2 }, x: bx - S / 2, y: by - S * 1.2, sy: by, bx, by }); });
    if (map.way) map.objs.push({ way: true, img: { width: 200, height: 176 }, x: map.way.x - 100, y: map.way.y - 170, sy: map.way.y });
    if (map.gStele) { const g = map.gStele, sp = T.steleSprite(); map.objs.push({ sign: true, stele: true, img: sp, x: g.x - sp.width / 2, y: g.y - sp.height + 6, sy: g.y }); }
    map.dgs.forEach(d => { const nn = 'n_' + d.k, DG = T.DUNGEON[d.k], di = T.img79(nn); if (di) { const hh = DG.n * di.naturalHeight / di.naturalWidth; x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(di, d.x * TS + (DG.w - DG.n) / 2 + (DG.dx || 0), d.y * TS + DG.h - hh, DG.n, hh); x.restore(); } else need.push(nn); });
    VG.free(); HB.objs(map);
    const glow = (cx, cy, rx, ry) => { x.save(); x.translate(cx, cy); x.scale(rx / ry, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, ry); g.addColorStop(0, 'rgba(255,250,215,.38)'); g.addColorStop(1, 'rgba(255,245,200,0)'); x.fillStyle = g; x.fillRect(-ry, -ry, ry * 2, ry * 2); x.restore(); };
    map.gates.forEach(g => { if (g.zone) return; const m = (g.a0 + g.a1 + 1) / 2 * TS; if (g.side === 'l') glow(0, m, 130, 90); else if (g.side === 'r') glow(W, m, 130, 90); else glow(m, g.side === 'u' ? 0 : H, 90, 110); });
    map.objs.sort((a, b) => a.sy - b.sy); map.mini = mini(map, T, LK);
    if (need.length && !map.texWait && !T.ground) { map.texWait = true; window.GoRPGVGround.whenReady(T, need, () => { map.texWait = false; map.ground = paint(map, T); window.GoRPGShops.art(map); map.gv = (map.gv | 0) + 1; }); }
    return c;
  }
  // 돌담: 담 그림(img/v79/n_wall_*)의 왼쪽 끝 + 가운데 + 오른쪽 끝을 이어 길이에 맞춤
  const wc = {};
  function wall(n, T, im, name) {
    const key = name + n; if (wc[key]) return wc[key]; const W = n * TS, H = 42, k = H / im.height, iw = im.width * k, [c, x] = T.mk(W, H), cut = (sx, w, dx) => x.drawImage(im, sx / k, 0, w / k, im.height, dx, 0, w, H); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    const e = Math.min(W / 2, iw * 0.36), mid = iw - e * 2; for (let a = e; a < W - e; a += mid) cut(e, Math.min(mid, W - e - a), a); cut(0, e, 0); cut(iw - e, e, W - e); return (wc[key] = c);
  }
  function mini(map, T, LK) { const { w, h, at, pk } = map, [c, x] = T.mk(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = at(i, y), k = pk[y * w + i]; x.fillStyle = v === 7 ? '#FFD27A' : v === 6 ? '#E0913A' : v === 9 ? '#FF8A3D' : v === 11 ? '#9AE6FF' : k === 9 ? '#3FA0D0' : k === 8 ? '#F0D898' : k === 10 ? '#C08A4E' : k === 13 ? '#7CC8A0' : k === 12 ? '#A87C48' : v === 1 ? '#E6D3A4' : v === 2 ? (LK.snow ? '#9FC0DC' : '#3E7A34') : v === 10 && !k ? (LK.snow ? '#C8D8EC' : '#6FA048') : v === 10 ? '#B88A50' : LK.snow ? '#EEF4FC' : '#86BE5A'; x.fillRect(i, y, 1, 1); } return c; }
  window.GoRPGKorVil = { make, paint, SIZE, LOOK };
})();
