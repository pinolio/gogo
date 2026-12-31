/* 네 나라의 수도: 한양 · 교토 · 북경 · 심양 (심양은 12/30 건주여진과 함께) (선생님 12/28 13:14 「이 배치로 짓기」, 13:15 "한양 및 각 나라 수도는 면적은 크게")
 *  · 148×108칸. 땅 그림 한 장이 1637만 픽셀이라 이보다 크면 아이폰에서 그려지지 않음
 *  · 뼈대는 셋이 같음: 위 가운데 궁궐 → 남쪽으로 곧은 큰길(관아 거리) → 가로 큰길(시장) → 물길 → 남쪽 성문, 양옆은 집이 늘어선 동네
 *  · 나라마다 다른 것은 CAP 에서 고침 (전각·성문·관아 이름·집 그림·물길) · 새 그림을 받으면 그림 이름만 바꾸면 됨
 *  · world.js natTown 이 GoRPGCapital.make(M, R, 도구) 를 부르고, 땅은 natcity.js paint 가 그림. 칸 번호도 natcity.js 와 같음 */
(() => {
  'use strict';
  const TS = 32, W = 148, H = 108, CX = 74, MID = 82, FREE = new Set([0, 2, 5]);
  const PAL = { x0: 46, x1: 101, y0: 9, y1: 51 };   // 궁궐 담 (칸)
  const COLS = [[4, 21], [26, 42], [105, 121], [126, 143]], ROWS = [16, 24, 32, 40, 48, 56, 64, 72];   // 동네 구역 · 집 바닥 줄
  /* hall 큰 전각 · back 뒤쪽 전각 · sides 양옆 건물 [그림, 폭, 왼쪽 가운데, 바닥 줄] · gate 궁궐 문 · off 관아 [왼쪽 이름, 오른쪽 이름] · tower 종루 자리 · south 남쪽 성문 · ew 동서 성문
   *  river 'stream' = 가로 물길, 'east' = 동쪽을 지나는 강 */
  const JA = window.GO_RPG_JUART !== 0;   // 건주여진 건물 그림을 씀
  const CAP = {
    한양: { nat: 'kr', palace: ['영추문', '건춘문', '광화문', ['n_kr_gwang', 560]], hall: ['n_kr_geun', 700, 20, 8, '근정전'], back: ['n_kr_h5', 270, 8, 3, '강녕전'], sides: [['n_kr_h4', 200, 63, 16], ['n_kr_h4', 200, 52, 35], ['n_kr_h6', 200, 52, 44]], pondHouse: ['n_kr_gyeong', 300, '경회루'], wall: 'n_wall_kr',
      gate: ['n_kr_gwang', 560, '광화문'], off: [['예조', '의정부'], ['병조', '이조'], ['형조', '한성부'], ['공조', '호조']], offArt: ['n_kr_b_chief', 'n_kr_h5', 'n_kr_h4', 'n_kr_b_chief'], tower: ['n_kr_jongnu', 300, '종루'], south: ['n_kr_sungnye', 580, '숭례문'], ew: ['n_kr_seongmun', 300, '돈의문', '흥인지문'],
      market: '시전 행랑', areas: ['서촌', '북촌'], river: 'stream', mountain: true },
    교토: { nat: 'jp', palace: ['기슈몬', '겐슌몬', '겐레이몬', ['n_jp_castlegate', 457, [65, 120, 1]]], hall: ['n_jp_gosho', 700, 20, 8, '교토 고쇼'], back: ['n_jp_b_school', 270, 8, 3], sides: [['n_jp_h6', 206, 63, 16], ['n_jp_h4b', 184, 52, 35], ['n_jp_h6b', 206, 52, 44]], pondHouse: null, wall: 'n_wall_jp',
      gate: null, off: [['', ''], ['', ''], ['', ''], ['', '']], offArt: ['n_jp_b_chief', 'n_jp_h6', 'n_jp_h4', 'n_jp_h6b'], tower: ['n_jp_tower5', 250, '오층탑'], south: ['n_jp_mon', 580, '교토 남문'], ew: null, market: '비단 상점가', areas: ['니시진', '기온'], river: 'east' },
    북경: { nat: 'cn', palace: ['서화문', '동화문', '오문', ['n_cn_citygate', 520, [37, 80]]], hall: ['n_cn_palace', 740, 22, 9, '태화전'], back: ['n_cn_b_school', 280, 8, 3, '건청궁'], sides: [['n_cn_h6', 212, 63, 16], ['n_cn_h4', 200, 52, 35], ['n_cn_h6b', 212, 52, 44]], pondHouse: ['n_cn_pavil', 210], wall: 'n_wall_cn',
      gate: ['n_cn_citygate', 520, '오문'], off: [['이부', '예부'], ['호부', '병부'], ['공부', '형부'], ['', '']], offArt: ['n_cn_b_chief', 'n_cn_h6', 'n_cn_h4', 'n_cn_h6b'], tower: ['n_cn_tower7', 190, '종루'], south: ['n_cn_citygate', 540, '정양문'], ew: ['n_cn_citygate', 260, '서쪽 성문', '동쪽 성문'],
      market: '큰 시장', areas: ['서성', '동성'], river: 'stream' },
    심양: { nat: 'ju', palace: ['서쪽 궁문', '동쪽 궁문', '대청문', ['n_cn_citygate', 520, [37, 80]]], hall: [JA ? 'n_ju_palace' : 'n_cn_palace', JA ? 560 : 700, JA ? 16 : 20, 8, '대정전'], back: ['n_cn_tower7', 170, 5, 3, '봉황루'], sides: (h => [[h, 200, 63, 16], [h, 200, 52, 35], [h, 200, 52, 44]])(JA ? 'n_ju_h3' : 'n_cn_h6'), pondHouse: ['n_cn_pavil', 200, '연못 정자'], wall: 'n_wall_cn',
      gate: ['n_cn_citygate', 520, '대청문'], off: [['정황기 관아', '양황기 관아'], ['정백기 관아', '양백기 관아'], ['정홍기 관아', '양홍기 관아'], ['정람기 관아', '양람기 관아']], offArt: JA ? ['n_ju_h3', 'n_ju_h1', 'n_ju_h3', 'n_ju_h1'] : ['n_cn_b_chief', 'n_cn_h6', 'n_cn_h4', 'n_cn_h6b'], tower: ['n_cn_drum', 200, '종루'], south: ['n_cn_citygate', 540, '덕성문'], ew: ['n_cn_citygate', 260, '서쪽 성문', '동쪽 성문'],
      market: '사평가 시장', areas: ['서쪽 동네', '동쪽 동네'], river: 'stream', mountain: true }
  };

  function make(M, R, T) {
    const D = T.D, C = CAP[M.name], N = C.nat, LK = window.GoRPGAsia.LOOK[N], w = W, h = H, cx = CX, mid = MID, rnd = T.seeded('cap-' + M.id), kr = N === 'kr', east = C.river === 'east';
    const t = new Uint8Array(w * h), pk = new Uint8Array(w * h), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; }, P = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) pk[y * w + x] = v; };
    const map = { id: M.id, M, R, w, h, t, pk, at, set, mid, nc: 'cap', wallArt: C.wall, buildings: [], doors: [], spawns: [], props: [], army: [], trees: [], lamps: [], roads: [], plazas: [], lots: [], ext: true, dgs: [], sideWalls: [] };
    if (kr) map.kv = 'cap';
    const area = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!FREE.has(at(x, y))) return false; return true; };
    const block = (x0, y0, fw, fh, v) => { for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) set(x, y, v || 10); };
    const yard = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (FREE.has(at(x, y)) && !pk[y * w + x]) P(x, y, 7); };
    const road = (x0, y0, x1, y1, k) => { for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) { const o = pk[y * w + x]; set(x, y, 1); if (!(o > 1 && k === 1)) P(x, y, k); } };
    const tops = [];   // 키 큰 그림이 덮는 네모 (나무와 등불이 앞을 가리지 않게)
    const prop = (n, x0, y0, fw, fh, pw, o) => { block(x0, y0, fw, fh); map.props.push(Object.assign({ n, x: x0, y: y0, fw, fh, pw }, o)); const m = x0 + fw / 2, q = pw / TS / 2; tops.push([m - q, y0 + fh - pw / TS * ((o && o.hh) || 0.66), m + q, y0 + fh]); };
    const stand = (n, pw, mx, yb, fw, fh, o) => prop(n, Math.round(mx - fw / 2), yb - fh + 1, fw, fh, pw, o);   // 가운데와 바닥 줄로 놓기
    /* ---------- 길 ---------- */
    road(2, 80, w - 3, 85, 2); road(cx - 6, PAL.y1 + 1, cx + 5, h - 1, 2);                                     // 가로 큰길 · 남북 큰길
    [[23, 25], [43, 44], [103, 104], ...(east ? [] : [[122, 124]])].forEach(([a, b]) => road(a, kr ? 9 : 4, b, 103, 1));   // 세로 골목
    ROWS.forEach(yb => { road(2, yb + 1, 44, yb + 2, 1); road(103, yb + 1, w - 3, yb + 2, 1); }); road(2, 102, w - 3, 103, 1); if (east) road(2, 94, w - 3, 95, 1);
    [57, 64, 71].forEach(yb => road(47, yb + 1, 100, yb + 2, 1)); road(45, 53, 102, 54, 1);
    road(60, 28, 87, PAL.y1 - 1, 3); road(cx - 3, 28, cx + 2, PAL.y1 + 1, 4); road(48, 37, 60, 38, 1); road(87, 37, 99, 38, 1); road(48, 25, 63, 26, 1); road(84, 25, 99, 26, 1); road(cx - 2, 17, cx + 1, 19, 1);   // 조정 마당 · 어도 · 전각 사이 길
    /* ---------- 출구 ---------- */
    const gs = []; map.exitL = M.prev || null; map.exitR = M.next || null;
    if (M.prev) gs.push({ side: 'l', to: M.prev, a0: mid - 1, a1: mid + 2, legacy: true, back: true }); if (M.next) gs.push({ side: 'r', to: M.next, a0: mid - 1, a1: mid + 2, legacy: true });
    (M.links || []).forEach(q => { if (q.side === 'u') { gs.push({ side: 'u', to: q.to, a0: 23, a1: 25, link: true, town: true }); road(23, 0, 25, 12, 1); } else gs.push({ side: 'd', to: q.to, a0: cx - 3, a1: cx + 2, link: true, town: true }); });
    if (map.exitL) road(0, mid - 1, 3, mid + 2, 2); if (map.exitR) road(w - 4, mid - 1, w - 1, mid + 2, 2);
    map.gates = gs; const open = (s, k) => gs.some(g => g.side === s && k >= g.a0 && k <= g.a1);
    for (let x = 0; x < w; x++) { for (let y = 0; y < 3; y++) if (!open('u', x)) { set(x, y, 10); P(x, y, 0); } for (const y of [h - 2, h - 1]) if (!open('d', x)) { set(x, y, 10); P(x, y, 0); } }
    for (let y = 0; y < h; y++) { if (!open('l', y)) { set(0, y, 10); set(1, y, 10); P(0, y, 0); P(1, y, 0); } if (!open('r', y)) { set(w - 1, y, 10); set(w - 2, y, 10); P(w - 1, y, 0); P(w - 2, y, 0); } }
    /* ---------- 물길과 다리 (6 세로로 건넘 · 14 가로로 건넘) ---------- */
    if (east) { for (let y = 3; y < h - 2; y++) for (let x = 121; x <= 125; x++) { if (at(x, y) === 1) P(x, y, 14); else set(x, y, 4); } } else for (let y = 92; y <= 95; y++) for (let x = 2; x < w - 2; x++) { if (at(x, y) === 1) P(x, y, 6); else set(x, y, 4); }
    /* ---------- 궁궐 ---------- */
    const { x0: px0, x1: px1, y0: py0, y1: py1 } = PAL, seg = (a, b, y) => { const n = Math.max(1, Math.round((b - a + 1) / 4)), L = (b - a + 1) / n; for (let i = 0; i < n; i++) map.props.push({ n: C.wall, x: a + L * i, y, fw: L, fh: 1, pw: L * TS + 3, wall: true, hh: 0.5 }); for (let x = a; x <= b; x++) set(x, y, 10); tops.push([a, y - 1.2, b + 1, y + 1]); };
    const CW = T.layWall && window.GO_RPG_WALL !== 0, PW = C.palace;   // 한양: 궁궐 담을 돌로 쌓은 내성으로 (선생님 12/29 23:42 · 문 이름은 경복궁의 세 문. 뒤는 산이라 북문은 두지 않음)
    if (CW) { T.layWall(map, { x0: px0, y0: py0 - 1, x1: px1, y1: py1, nat: N === 'ju' ? 'jc' : N, names: { l: PW[0], r: PW[1], d: PW[2] }, art: { d: PW[3] } }, [['l', 38], ['r', 38], ['d', cx]]); road(44, 36, 49, 39, 1); road(98, 36, 103, 39, 1); tops.push([44.6, 4.6, 103.4, 11], [44.6, 46.6, 103.4, 52.4], [45.4, 5, 48.6, 52], [99.4, 5, 102.6, 52], [43.4, 33, 50, 46], [98, 33, 104.6, 46]); }
    const gw = C.gate ? 7 : 4; if (!CW) { seg(px0, px1, py0); seg(px0, cx - gw - 1, py1); seg(cx + gw, px1, py1);
    [px0, px1].forEach(x => { [[py0 + 1, 36], [39, py1 - 1]].forEach(([a, b]) => { for (let y = a; y <= b; y++) set(x, y, 10); map.sideWalls.push([x, a, b]); }); }); } road(45, 37, 47, 38, 1); road(100, 37, 102, 38, 1);   // 옆문
    if (C.gate && !CW) { [[cx - 7, 4], [cx + 3, 4]].forEach(([x, n]) => block(x, py1, n, 1)); map.props.push({ n: C.gate[0], x: cx - 7, y: py1, fw: 14, fh: 1, pw: C.gate[1], thru: true, label: C.gate[2], lm: true }); tops.push([cx - 7.5, py1 - 8, cx + 7.5, py1 + 1]); }
    { const q = C.hall; for (let y = 28 - q[3]; y < 28; y++) for (let x = cx - q[2] / 2; x < cx + q[2] / 2; x++) P(x, y, 0); stand(q[0], q[1], cx, 27, q[2], q[3], { label: q[4], lm: true, hh: 0.58 }); }
    { const q = C.back; stand(q[0], q[1], cx, 16, q[2], q[3], { label: q[4], lm: true }); }
    C.sides.forEach(([n, pw, x, yb]) => [x + (CW && x < 60 ? 2 : 0), 2 * cx - x - (CW && x < 60 ? 2 : 0)].forEach(m => stand(n, pw, m, yb, 6, 3, { house: true })));
    if (kr) { const g = map.props.find(p => p.n === C.hall[0]), b = Object.assign({}, D.CASTLE, { type: 'castle', name: '한양 도성', x: g.x, y: g.y, w: g.fw, h: g.fh, noArt: true }); block(b.x, b.y, b.w, b.h, 6); b.door = { x: cx, y: 27 }; set(cx, 27, 7); map.buildings.push(b); map.doors.push(b); }   // 근정전 = 도성 (안으로 들어감)
    for (let y = 14; y <= 23; y++) for (let x = 49; x <= 58; x++) if (at(x, y) !== 1) { set(x, y, 4); P(x, y, 0); }   // 못
    if (C.pondHouse) { map.props.push({ n: C.pondHouse[0], x: 51, y: 19, fw: 6, fh: 1, pw: C.pondHouse[1], label: C.pondHouse[2], lm: true, wet: true }); tops.push([50, 13, 58, 20]); }
    /* ---------- 가게와 시설 ---------- */
    const bld = (type, x, yb) => { const b0 = D.BUILDINGS.find(b => b.type === type), b = Object.assign({}, b0, { x, y: yb - b0.h + 1 }); block(b.x, b.y, b.w, b.h, 6); b.door = { x: b.x + Math.floor(b.w / 2), y: yb }; set(b.door.x, yb, 7); map.buildings.push(b); map.doors.push(b); tops.push([b.x - 1, yb - 5.5, b.x + b.w + 1, yb + 1]); yard(b.x - 1, yb - 3, b.x + b.w, yb); };
    bld('school', 88, 24); bld('potion', 107, 72); bld('train', 128, 72); bld('chief', 83, 71);
    map.forge = { x: 14, y: 71, w: 3, h: 2 }; block(14, 71, 3, 2, 9); tops.push([12, 67, 19, 73]); yard(12, 69, 18, 72); map.station = { x: 30, y: 71, w: 6, h: 2, nx: 29.2 }; block(30, 71, 6, 2, 11); tops.push([28, 66, 38, 73]); yard(28, 69, 38, 72); map.hellAt = [97.5, 81.2];
    map.storeAt = [57 * TS, 88.4 * TS]; map.shopAt = [92 * TS, 87 * TS]; map.way = { x: 82.5 * TS, y: 90 * TS }; set(82, 89, 10); map.fxAt = [cx, mid];
    const keep = [[53, 84, 61, 91.5], [87, 82, 98, 91.8], [79, 85, 86, 91]], kept = (x, y) => keep.some(q => x + 0.5 > q[0] && x + 0.5 < q[2] && y + 0.5 > q[1] && y + 0.5 < q[3]);
    // 교토 던전: 서쪽 동네 맨 위를 통째로 쓰는 검은 성
    let dgBox = null; if (M.id === D.BS.home) { const DG = T.DUNGEON.dg_kyoto, dw = DG.t[0].length, dh = DG.t.length, x0 = 6, y0 = 25 - dh; for (let y = y0; y < 25; y++) for (let x = 2; x < 23; x++) { set(x, y, 0); P(x, y, 7); } DG.t.forEach((r, j) => [...r].forEach((ch, i) => set(x0 + i, y0 + j, ch === 'D' ? 13 : 10)));
      map.dgs = [{ k: 'dg_kyoto', x: x0, y: y0, to: D.BS.entry }]; map.props.push({ n: 'jp_castle2', x: x0, y: y0, fw: dw, fh: dh, pw: DG.w, label: D.BS.name, lm: true, glow: '#FF4A3A' }); dgBox = [2, 8, 22, 24]; tops.push([4, 13, 22, 25]); map.bsAt = [[x0 + 3.5, 26], [x0 + dw - 1.5, 26]]; }
    const inDg = (x, y) => dgBox && x >= dgBox[0] && x <= dgBox[2] && y >= dgBox[1] && y <= dgBox[3];
    /* ---------- 관아 거리 · 종루 · 시장 ---------- */
    [57, 64, 71, 78].forEach((yb, i) => [60, 87].forEach((m, k) => { if (k && yb === 71) return; stand(C.offArt[i], 214, m, yb, 7, 3, { label: C.off[i][k] || undefined, lm: true, flip: !!k }); yard(m - 4, yb - 2, m + 3, yb); }));
    { const q = C.tower, big = q[0] === 'n_jp_tower5'; stand(q[0], q[1], 96, 78, kr ? 7 : 5, 3, { label: q[2], lm: true, hh: big ? 2 : q[0] === 'n_cn_tower7' ? 2.3 : 0.75 }); yard(91, 74, 100, 78); }
    const HO = LK.house, HU = LK.hut; let hk = 0; const home = (H, x, yb, o) => { prop(H[0], x, yb - 2, 5, 3, H[1], Object.assign({ house: true, ap: 1, hh: 0.7 }, o)); yard(x - 1, yb - 3, x + 5, yb); };
    const taken = (x0, yb, fw) => !area(x0, yb - 2, x0 + fw - 1, yb) || inDg(x0, yb) || tops.some(b => x0 + 0.5 < b[2] && x0 + fw - 0.5 > b[0] && yb - 2 < b[3] && yb + 1 > b[1]);
    const line = (a, b, yb, pool, skip) => { for (let x = a; x + 4 <= b; x += 6) { if (rnd() < skip || taken(x, yb, 5)) { if (!inDg(x, yb)) map.lots.push([x + 3, yb + 0.6]); continue; } home(pool[hk++ % pool.length], x, yb); } };
    line(4, 44, 78, HO, 0); line(104, 143, 78, HO, 0); [24, 121].forEach(x => { const p = map.props.filter(q => q.ap && q.y === 76).sort((a, b) => Math.abs(a.x + 3 - x) - Math.abs(b.x + 3 - x))[0]; if (p) { p.label = C.market; p.lm = true; } });
    ROWS.forEach((yb, r) => COLS.forEach(([a, b]) => line(east && a === 126 ? 127 : a, b, yb, r > 5 ? HU : HO, 0.08))); if (east) line(4, 66, 93, HU, 0.1), line(82, 118, 93, HU, 0.1), line(127, 143, 93, HU, 0); line(4, 66, 101, HU, 0.1); line(82, 143, 101, HU, 0.1);
    C.areas.forEach((n, i) => { const m = i ? 113 : 34, p = map.props.filter(q => q.ap && q.y === 30).sort((a, b) => Math.abs(a.x + 3 - m) - Math.abs(b.x + 3 - m))[0]; if (p) { p.label = n; p.lm = true; } });
    { const s = LK.stall, S = s.length > 1 ? s : [s[0], 128, 3, 1]; for (let x = 7; x < w - 8; x += 7) if (Math.abs(x + 1 - cx) > 9 && area(x, 88, x + 2, 88) && ![0, 1, 2].some(i => kept(x + i, 88))) { prop(S[0], x, 88, 3, 1, S[1], { stall: 1 }); yard(x - 1, 86, x + 3, 90); } }
    /* ---------- 성문 ---------- */
    { const q = C.south, half = q[0] === 'n_jp_torii' ? 3 : 4; [[cx - 8, 8 - half], [cx + half, 8 - half]].forEach(([x, n]) => block(x, h - 4, n, 1)); map.props.push({ n: q[0], x: cx - 8, y: h - (kr || q[0] === 'n_jp_mon' ? 2 : 4), fw: 16, fh: 1, pw: q[1], thru: true, label: q[2], lm: true }); tops.push([cx - 8.5, h - 13, cx + 8.5, h]); }
    if (C.ew) [[4.5, 2], [w - 4.5, 3]].forEach(([m, k]) => { const x = Math.round(m) - 4; for (let i = 0; i < 9; i++) for (let y = 77; y < 80; y++) if (at(x + i, y) !== 10) set(x + i, y, 10); map.props = map.props.filter(p => !(p.ap && p.y === 76 && p.x < x + 9 && p.x + p.fw > x)); map.props.push({ n: C.ew[0], x, y: 79, fw: 9, fh: 1, pw: C.ew[1], label: C.ew[k], lm: true }); tops.push([m - 4.5, 73, m + 4.5, 80]); });
    /* ---------- 나무 · 등불 · 살림 ---------- */
    const covered = (x, y, up) => tops.some(b => x + 1.4 > b[0] && x - 0.4 < b[2] && y + 1 > b[1] && y + 1 - up < b[3]);
    const tree = (x, y, im, k) => { if (!FREE.has(at(x, y)) || kept(x, y) || inDg(x, y) || covered(x, y, 2.6)) return false; for (let j = 0; j <= 2; j++) if (at(x, y - j) === 7 || at(x, y - j) === 13) return false; set(x, y, 2); map.trees.push([x, y, im[0], im[1] * (k || 1) * (0.92 + rnd() * 0.16), rnd() < 0.5]); return true; };
    const lamp = (x, y) => { if (kept(x, y) || covered(x, y, 1) || ![0, 1, 2, 5].includes(at(x, y))) return; set(x, y, 10); map.lamps.push([x, y]); }, pick = a => a[Math.floor(rnd() * a.length)];
    for (let x = 9; x < w - 8; x += 9) if (Math.abs(x - cx) > 8) lamp(x, 86); for (let y = 55; y < 79; y += 6) { lamp(cx - 7, y); lamp(cx + 6, y); } [[60, 30], [87, 30], [60, CW ? 45 : 48], [87, CW ? 45 : 48], [cx - 9, 53], [cx + 8, 53]].forEach(q => lamp(...q));
    if (LK.guard) [cx - 9, cx + 8].forEach((x, i) => { if (at(x, 55) !== 10) { set(x, 55, 10); map.props.push({ n: LK.guard[0], x, y: 55, fw: 1, fh: 1, pw: LK.guard[1], flip: !!i }); } });
    if (C.mountain) for (let y = 3; y < 9; y++) for (let x = 2; x < w - 2; x++) if (at(x, y) === 0 && (x + y * 2) % 3 === 0 && !(CW && y > 4 && x > 43 && x < 104)) tree(x, y, y < 7 ? ['n_t_pine' + (1 + (x & 1)), 122] : pick([['n_t_zelkova', 112], ['n_t_oak', 110], ['n_t_pine1', 114]]), 1);
    [[47, 28], [47, 32], [48, 41], [48, 48], [56, 30], [56, 48], [100, 28], [99, 32], [99, 41], [99, 48], [91, 30], [91, 48], [48, 12], [60, 21], [99, 13], [86, 13]].map(([x, y]) => (CW ? [Math.max(51, Math.min(96, x)), y < 15 ? 0 : Math.min(45, y)] : [x, y])).filter(q => q[1]).forEach(([x, y], i) => tree(x, y, LK.bloom[i % LK.bloom.length], 1.05));
    for (let y = 53; y < 80; y += 5) [48, 52, 100].forEach((x, i) => tree(x + (y % 2), y + 2, pick(LK.tree), 1));
    if (!east) for (let x = 4; x < w - 4; x += 8) tree(x + (x % 3), 91, kr || N === 'cn' || N === 'ju' ? ['n_t_willow', 114] : pick(LK.tree), 1); else for (let y = 6; y < h - 6; y += 5) [119, 127].forEach(x => tree(x, y, ['n_t_cherry', 118], 1));
    const side = LK.side || [[LK.pot[0], LK.pot[1], 1]]; map.props.filter(p => p.ap).forEach((p, i) => { if (rnd() < 0.5) { const q = side[i % side.length], y = p.y + p.fh - 1, x = p.x + p.fw; if (area(x, y, x + q[2] - 1, y) && !kept(x, y) && !inDg(x, y)) { block(x, y, q[2], 1); map.props.push({ n: q[0], x, y, fw: q[2], fh: 1, pw: q[1] }); } } });
    for (let i = 0; i < 900; i++) { const x = 3 + Math.floor(rnd() * (w - 6)), y = 4 + Math.floor(rnd() * (h - 9)); if (!east && y > 95 && y < 99 || x > px0 && x < px1 && y > py0 && y < py1 || map.trees.some(q => Math.abs(q[0] - x) < 3 && Math.abs(q[1] - y) < 3)) continue; tree(x, y, pick(LK.tree.concat(LK.bloom)), 0.92); }
    // 집 줄 사이 풀밭에 작은 나무 더 (12/29 · 다른 마을과 같은 뜻). 궁궐 안과 흙길은 그대로
    { const R2 = T.seeded('capt-' + M.id), all = LK.tree.concat(LK.bloom), C2 = []; for (let y = 4; y < h - 4; y++) for (let x = 2; x < w - 2; x++) if (FREE.has(at(x, y)) && !pk[y * w + x] && !(x > px0 && x < px1 && y > py0 && y < py1)) C2.push([x, y]);
      for (let i = C2.length - 1; i > 0; i--) { const j = Math.floor(R2() * (i + 1)); [C2[i], C2[j]] = [C2[j], C2[i]]; }
      for (const [k, gap, up] of [[0.8, 3.6, 2.2], [0.64, 2.8, 1.7]]) for (const [x, y] of C2) { const im = all[Math.floor(R2() * all.length)], K = k * (0.92 + R2() * 0.16), fl = R2() < 0.5; if (!FREE.has(at(x, y)) || kept(x, y) || y > 13 && inDg(x, y) || covered(x, y, up) || [0, 1, 2].some(j => at(x, y - j) === 7 || at(x, y - j) === 13) || at(x, y - 1) === 1 || map.trees.some(q => Math.hypot(q[0] - x, (q[1] - y) * 1.2) < gap)) continue; set(x, y, 2); map.trees.push([x, y, im[0], im[1] * K, fl]); } }
    for (let y = 4; y < h - 3; y++) for (let x = 2; x < w - 2; x++) if (at(x, y) === 0 && !pk[y * w + x] && rnd() < 0.14) set(x, y, 5);
    for (let y = py0 + 1; y < py1; y++) for (let x = px0 + 1; x < px1; x++) if (!pk[y * w + x] && at(x, y) !== 4) { P(x, y, 7); if (at(x, y) === 5) set(x, y, 0); }   // 궁궐 안은 고운 흙마당
    /* ---------- 사람 자리 · 못 가는 칸 막기 ---------- */
    map.folkAt = [[66, 82.6, 0], [83, 81.6, 1], [34, 82.5, 2], [112, 81.5, 3], [70, 60.6, 2], [77, 70.6, 0], [24, 42.6, 3], [104, 42.5, 1], [64, 40.6, 2], [30, 102.6, 0], [118, 102.5, 3]];
    if (kr) map.army = [{ k: 'spear', x: cx - 5, y: 53.4, range: 40 }, { k: 'spear', x: cx + 5, y: 53.4, range: 40 }, { k: 'bow', x: cx - 5, y: 100, range: 50 }, { k: 'militia', x: cx + 5, y: 100, range: 50 }, { k: 'horse', x: cx, y: 66, range: 230, spd: 60 }];
    const seen = new Uint8Array(w * h), q = [[cx, mid]]; seen[mid * w + cx] = 1; while (q.length) { const [x, y] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h || seen[Y * w + X] || T.SOLID[at(X, Y)]) return; seen[Y * w + X] = 1; q.push([X, Y]); }); }
    for (let i = 0; i < w * h; i++) if (!seen[i] && !T.SOLID[t[i]]) t[i] = 10;
    map.startL = { x: 2.5 * TS, y: (mid + 1) * TS }; map.startR = { x: (w - 2.5) * TS, y: (mid + 1) * TS };
    return map;
  }
  window.GoRPGCapital = { make, CAP, has: M => !!(M && M.kind === 'village' && CAP[M.name]) };
})();
