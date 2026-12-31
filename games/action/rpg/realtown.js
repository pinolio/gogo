/* gogo?gogo! RPG 큰 고을 여덟 곳(의주·평양·충주·남원·진주·통영·동래·부산)의 성안을 새 그림으로 (2026-12-31 선생님 "창고랑 약방 마법배우는데곳, 성, 역참, 잡화점 등등 건물들도 해줘")
 *  - 예전에는 성안이 그림 한 장(img/v79/vilvN_ground)이라 건물이 옛 화풍으로 남아 있었음 → 땅은 새 잔디·흙 무늬로 그리고, 건물·나무·소품은 새 그림(img/real)을 하나씩 세움
 *  - 문·대장간·역참·창고·잡화점·사람 자리는 world.js PAINTV 의 값을 그대로 씀. 건물이 막는 칸만 새 그림 크기에 맞춤 (문은 제자리)
 *  - prep() = 칸(50×32, 옮기기 전) · props() = 소품을 옮긴 자리에 넣기 · ground() = 땅 그리기 (world.js applyPaintV · ringTown 뒤 · paintGround 에서 부름)
 *  - 예전 모습으로 돌아가려면 ON 을 비움 */
window.GoRPGRealTown = (() => {
  const TS = 32, G0 = 'rgba(44,72,20,.10)';
  const PINE = ['n_t_pine1', 112], PIN2 = ['n_t_pine2', 110], OAK = ['n_t_oak', 110], ZEL = ['n_t_zelkova', 112], GIN = ['n_t_ginkgo', 104], MAP = ['n_t_maple', 104], CHE = ['n_t_cherry', 116], MAG = ['n_t_magnolia', 104], WIL = ['n_t_willow', 114], PER = ['n_t_persimmon', 104], SNO = ['n_t_snowpine', 110], BAM = ['n_bamboo', 84];
  /* r 길 [[점…], 너비] · c 돌 깐 둥근 마당 [x, y, 반지름] · h 민가 [그림, x, y] · castle 성 그림 · t 나무 */
  const T0 = {
    v1: { tint: 'rgba(150,110,30,.20)', t: [MAP, GIN, MAP, PER, GIN], fl: ['#FFC23D', '#FF9A5A', '#FFFFFF'], c: [[25, 20.2, 3]], h: [['n_kr_h1', 29, 26]],
      r: [[[[-1, 13], [10, 12.7], [20, 12.6], [30, 12.3], [40, 12.2], [51, 12.8]], 2.7], [[[15.6, 12.6], [16, 18], [15.9, 24], [14.4, 26.4], [9.6, 26]], 1.9], [[[14.5, 26.4], [18, 27.4], [22.4, 28.4]], 1.8], [[[16.6, 26.6], [19.4, 24.6], [22.6, 22.4]], 1.7], [[[25, 12.6], [25, 17.4]], 1.9], [[[37, 12.4], [37.6, 19], [38.6, 22.4], [39.6, 27], [40.4, 32]], 2.2], [[[38.4, 22], [42.4, 21.4], [45, 20]], 1.6], [[[18.6, -1], [18.4, 3], [14.8, 5.4], [14.3, 8], [14.4, 12.6]], 1.9], [[[44.6, 4.4], [44.8, 12.4]], 1.7]] },
    v2: { tint: 'rgba(96,92,50,.20)', t: [BAM, BAM, PINE, ZEL, BAM], fl: ['#FFFFFF', '#FFE45C', '#E8A0FF'], castle: 'n_kr_gwang', h: [],
      r: [[[[-1, 12.4], [12, 12.5], [25, 12.3], [38, 12.5], [51, 12.4]], 2.7], [[[9.7, 12.5], [9.9, 17], [9.4, 20.4], [6.6, 20.4]], 1.8], [[[9.6, 20.2], [10.6, 23.6], [12.4, 25.8], [16.2, 27.8]], 1.8], [[[25.6, 4], [25.8, 8], [26.3, 12.4]], 1.7], [[[26.4, 12.4], [26.6, 20], [26.5, 28], [26.3, 32]], 2.3], [[[30.3, 12.4], [30.4, 20], [30.3, 27.4]], 1.8], [[[26.5, 28], [31, 27.8], [38.4, 27.5]], 1.9], [[[22, 18.4], [24.4, 19.6], [26.5, 20.4]], 1.5]] },
    v4: { tint: 'rgba(170,140,70,.22)', t: [WIL, PINE, WIL, OAK, PIN2], fl: ['#FFE45C', '#FFFFFF', '#FFB13D'], h: [['n_kr_h2', 29, 18]],
      r: [[[[-1, 15.5], [5, 14.8], [8.4, 13], [14, 12.2], [20, 12.2], [24.4, 13], [26.4, 15.6], [32, 16.4], [40, 16], [51, 15.3]], 2.6], [[[35.4, 13], [35.5, 16.2]], 2], [[[25.8, 15.6], [25.4, 20.6], [28.6, 21.4], [31.6, 22.6], [32.2, 26], [32.4, 32]], 2.1], [[[11.6, 21.4], [16, 22.6], [20, 23], [25.4, 21.4]], 1.8], [[[11.4, 12.6], [11.4, 10]], 1.7]] },
    v5: { tint: 'rgba(96,92,60,.20)', t: [PINE, PIN2, PINE, CHE, OAK], fl: ['#FFB13D', '#FFFFFF', '#E8A0FF'], castle: 'jj_gate', h: [['n_kr_h1', 1.6, 23], ['n_kr_h2', 3, 27]],
      r: [[[[-1, 12.5], [12, 12.4], [25, 12.6], [38, 12.4], [51, 12.5]], 2.7], [[[9.7, 21], [10.2, 24], [12.4, 25.6], [18, 25.9], [26.4, 25.9]], 1.9], [[[26.5, 12.5], [26.6, 20], [26.5, 32]], 2.3], [[[30.6, 12.5], [30.6, 24], [32.2, 27], [37.4, 27.4]], 1.9]] },
    v6: { tint: 'rgba(255,255,255,.10)', snow: 1, t: [SNO, SNO, ['dc_birch', 98]], fl: [], castle: 'n_kr_seongmun', c: [[25.2, 4.6, 2.6]], h: [],
      r: [[[[-1, 14], [12, 14], [25, 13.8], [38, 14], [51, 13.9]], 2.6], [[[8.5, 25.6], [11, 26.6], [14.4, 25.6], [16.4, 22.6], [20, 21.4], [27.4, 21]], 1.8], [[[27.6, 14], [27.7, 22], [26.6, 28.4], [22.4, 30], [21, 32.6]], 2.1], [[[30.6, 14], [30.6, 24.6], [33.4, 27.6], [40.4, 27.8]], 1.9], [[[25.2, -1], [25.2, 14]], 2]] },
    v7: { tint: 'rgba(80,90,70,.20)', t: [PINE, PIN2, PINE, WIL], fl: ['#CFE8FF', '#FFFFFF', '#FFE45C'], castle: 'n_kr_palace', h: [], boat: [[13, 12.9, 0], [18.6, 23.6, 1], [18.4, 28.4, 0]],
      r: [[[[-1, 12.9], [12, 12.8], [25, 13], [38, 12.8], [51, 12.9]], 2.6], [[[7.6, 12.9], [8, 14.8], [12.4, 15.6], [15.4, 18.6], [18.4, 21.8], [24, 22.4], [26.8, 20.6]], 1.9], [[[26.9, 13], [26.9, 22], [25, 32]], 2.2], [[[31, 13], [31, 23.6], [33.6, 26.8], [40, 27.2], [46.4, 27.3]], 1.9], [[[46.2, 13], [45.9, 20], [44.4, 26]], 1.6], [[[9.4, 25.4], [13, 26.6], [25.6, 26.6]], 1.9]] },
    v8: { tint: 'rgba(140,140,70,.16)', t: [CHE, CHE, PINE, MAG, CHE], fl: ['#FFC2D8', '#FF9EC2', '#FFFFFF'], c: [[22, 22.4, 3.3]], h: [],
      r: [[[[-1, 15.1], [12, 15.2], [25, 15.6], [38, 15.8], [51, 16]], 2.6], [[[22, 15.6], [22, 19]], 2], [[[41, 15.8], [41.2, 24], [40.8, 32]], 2.3], [[[9.5, 27], [13, 28.2], [19, 28], [22, 26]], 1.8]] },
    v9: { tint: 'rgba(120,90,30,.18)', t: [MAP, OAK, ZEL, PINE], fl: ['#FFC23D', '#FFFFFF', '#FF9A5A'], castle: 'n_kr_seongmun', h: [['n_kr_h1', 1.8, 20], ['n_kr_h2', 2.6, 24.4]],
      r: [[[[11.5, 9], [14, 11.4], [20, 12.2], [24.8, 12.8], [26.6, 15.2], [26.7, 21], [25.4, 25.6], [21, 27.2]], 2.1], [[[26.6, 15.6], [36, 15.8], [51, 15.5]], 2.6], [[[9.4, 19], [14, 17.7], [26.6, 17.5]], 1.8], [[[39.4, 28], [39.2, 32]], 2.2], [[[28, 12.4], [27.4, 15.6]], 2]] }
  };
  const ON = new Set(['v1', 'v2', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9']);
  const SIZE = { potion: [7, 5], train: [6, 4], school: [10, 8], chief: [9, 6], castle: [12, 8] };   // 새 그림이 막는 칸 [너비, 높이]
  const on = id => ON.has(id) && window.GO_RPG_OLDTOWN !== 1;
  const curve = pts => { const o = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 1.4)); for (let k = 0; k < n; k++) { const t = k / n, f = q => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t * t + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t * t * t); o.push([f(0), f(1)]); } } o.push(pts[pts.length - 1]); return o; };
  const spr = (n, snow) => (snow && /^n_(kr_(h\d|b_\w+|shed|stall|jars|lamp|fence|rack|jang|basket|seongmun)|hay|log|rock|awning)$/.test(n) ? n + 's' : n);

  /** 칸 다시 잡기: 그림에 맞춘 담·숲 칸은 비우고, 건물 칸은 새 그림 크기로 (문은 제자리) */
  function prep(map, P, seeded) {
    const C = T0[map.id], { w, h, at, set } = map, F = [], N = [], free = v => v === 0 || v === 5;
    const rds = C.r.map(([p, wd]) => ({ d: curve(p), w: wd })), road = (x, y, m) => rds.some(r => r.d.some(q => Math.hypot(q[0] - x, q[1] - y) < r.w / 2 + m)) || (C.c || []).some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] + m);
    const st = map.station, f = map.forge; if (st) { st.y += st.h - 3; st.h = 3; } if (f && f.h > 3) { f.y += f.h - 3; f.h = 3; }
    map.buildings.forEach(b => { const s = SIZE[b.type]; if (!s || !(P.b && P.b[b.type])) return; b.w = s[0]; b.h = s[1]; b.x = Math.max(1, Math.min(w - s[0] - 1, b.door.x - (s[0] >> 1))); b.y = Math.max(1, b.door.y - s[1] + 1); b.img = b.type === 'castle' ? spr(C.castle || 'n_kr_seongmun', C.snow) : spr('n_kr_b_' + b.type, C.snow); });
    // 문 앞에서 길까지
    const doors = map.buildings.concat(st ? [{ door: { x: st.x + (st.w >> 1), y: st.y + st.h - 1 } }] : [], f ? [{ door: { x: f.x + (f.w >> 1), y: f.y + f.h - 1 } }] : []).map(b => { const x = b.door.x + 0.5, y = b.door.y + 1; let e = y; while (e < y + 6 && !road(x, e, 0)) e += 0.5; return { x, y, e: e < y + 6 ? e + 0.3 : y + 1.4 }; });
    doors.forEach(d => rds.push({ d: curve([[d.x, d.y - 0.3], [d.x, d.e]]), w: 1.5 }));
    const keep = [P.store, P.shop].concat(Object.values(P.npc || {})).filter(Boolean).map(q => [q[0] / TS, q[1] / TS]).concat(st ? [[st.nx, st.y + st.h + 0.6], [st.nx, st.y + st.h - 1]] : [], f ? [[f.x + f.w + 0.6, f.y + f.h], [f.x - 0.6, f.y + f.h]] : [], map.gStele ? [[map.gStele.tx + 1, map.gStele.ty], [map.gStele.tx + 1, map.gStele.ty + 2.4]] : [], map.way ? [[map.way.x / TS, map.way.y / TS], [map.way.x / TS, map.way.y / TS - 2]] : [], [[map.startL.x / TS, map.startL.y / TS], [map.startR.x / TS, map.startR.y / TS]]);
    const clear = (x0, y0, fw, fh, m) => { for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) if (x < 1 || y < 1 || x > w - 2 || y > h - 2 || !free(at(x, y)) || road(x + 0.5, y + 0.5, 0.6)) return false; return !keep.some(q => q[0] > x0 - m && q[0] < x0 + fw + m && q[1] > y0 - m && q[1] < y0 + fh + m); };
    const put = (n, x, y, fw, fh, pw, o) => { x = Math.round(x); y = Math.round(y); if (!clear(x, y, fw, fh, o && o.house ? 1.4 : 1.7)) return false; for (let j = y; j < y + fh; j++) for (let i = x; i < x + fw; i++) set(i, j, 10); F.push(Object.assign({ n: spr(n, C.snow), x, y, fw, fh, pw }, o || {})); return true; };
    return { C, rds, keep, F, N, road, put, spr, seeded };
  }
  /** 건물 칸이 정해진 뒤 소품과 나무 */
  function fillIn(map, R) {
    const { C, put, road, F, keep } = R, { w, h, at, set } = map, rnd = R.seeded('rtown-' + map.id), st = map.station, f = map.forge, B = {}; map.buildings.forEach(b => (B[b.type] = B[b.type] || b));
    C.h.forEach(([n, x, y]) => put(n, x, y, 5, 2, 174, { house: true }));
    (C.boat || []).forEach(([x, y, i]) => put(i ? 'n_kr_boat3' : 'n_kr_boat0', x, y, 3, 1, i ? 118 : 104));
    const by = b => b.y + b.h - 1;
    if (B.potion) { put('n_kr_jars', B.potion.x - 3, by(B.potion), 2, 1, 80); put('n_kr_basket', B.potion.x + B.potion.w + 1, by(B.potion), 2, 1, 62); }
    if (B.train) { put('n_kr_rack', B.train.x - 2, by(B.train), 1, 1, 58); put('n_kr_rack', B.train.x + B.train.w + 1, by(B.train), 1, 1, 58); }
    if (B.school) [-3, 3].forEach(d => put('n_kr_lamp', B.school.door.x + d, by(B.school) + 1, 1, 1, 44));
    if (B.chief) { put('n_kr_jars', B.chief.x + B.chief.w + 1, by(B.chief), 2, 1, 84); put('n_kr_lamp', B.chief.x - 1, by(B.chief) + 1, 1, 1, 44); }
    if (B.castle) [-3, 3].forEach(d => put('n_kr_lamp', B.castle.door.x + d, by(B.castle) + 1, 1, 1, 44));
    if (f) { put('n_log', f.x - 3, f.y + f.h - 1, 2, 1, 76); put('n_rock', f.x + f.w + 3, f.y + f.h - 2, 1, 1, 48); }
    if (st) { put('n_hay', st.x - 3, st.y + st.h - 1, 2, 1, 76); put('n_cart', st.x + st.w + 3, st.y + st.h - 1, 2, 1, 96); }
    // 나무: 멀리 떨어진 곳부터. 건물·길·사람을 가리지 않는 자리만
    const cut = (map.artCut || []), Q = [], TR = []; for (let y = 3; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if ((at(x, y) === 0 || at(x, y) === 5) && !cut.some(q => x >= q[0] - 0.6 && x < q[0] + q[2] - 0.4 && y >= q[1] - 0.6 && y < q[1] + q[3] - 0.4)) Q.push([x, y]);
    for (let i = Q.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [Q[i], Q[j]] = [Q[j], Q[i]]; }
    for (const [gap, p] of [[4.4, 1], [3.2, 0.8], [2.5, 0.4]]) for (const [x, y] of Q) {
      if (rnd() > p || at(x, y) === 10 || TR.some(q => Math.hypot(q[0] - x, (q[1] - y) * 1.2) < gap)) continue; let bad = road(x + 0.5, y + 0.5, 1.1) || road(x + 0.5, y - 1, 0.7) || road(x + 0.5, y - 2.4, 0.1);
      for (let j = 0; j <= 4 && !bad; j++) for (let i = -2; i <= 2; i++) if ([6, 7, 8, 9, 11, 10].includes(at(x + i, y - j))) { bad = true; break; } for (let i = -1; i <= 1 && !bad; i++) if ([6, 7, 9, 11].includes(at(x + i, y + 1))) bad = true;
      if (bad || keep.some(q => Math.abs(q[0] - x - 0.5) < 2.2 && q[1] > y - 4 && q[1] < y + 2.4)) continue;
      const t = C.t[Math.floor(rnd() * C.t.length)], pw = Math.round(t[1] * (0.88 + rnd() * 0.26)); set(x, y, 10); TR.push([x, y]); F.push({ n: t[0], x, y, fw: 1, fh: 1, pw, tree: 1, flip: rnd() < 0.5 });
    }
    Q.forEach(([x, y]) => { if (at(x, y) === 0 && rnd() < 0.1 && !road(x + 0.5, y + 0.5, 0.6)) set(x, y, 5); });
    map.rt = { C, rds: R.rds, F };
  }
  /** 가운데로 옮긴 뒤: 소품과 길을 같은 만큼 옮김 */
  function move(map) {
    const q = map.rt, a = map.artAt || { x: 0, y: 0 }; if (!q || q.done) return; q.done = 1; q.ox = a.x; q.oy = a.y;
    q.F.forEach(p => map.props.push(Object.assign({}, p, { x: p.x + a.x, y: p.y + a.y, rt: 1 }))); q.roads = q.rds.map(r => ({ w: r.w, d: r.d.map(([x, y]) => [x + a.x, y + a.y]) })); q.stones = (q.C.c || []).map(([x, y, r]) => ({ x: x + a.x, y: y + a.y, r }));
  }
  const need = map => { const s = map.rt.C.snow; return ['vg_' + (s ? 'snow' : 'grass'), 'vg_dirt', 'vg_yard', 'vg_flag']; };
  /** 땅: korvil.js 와 같은 잔디·흙 무늬 */
  function ground(map, x, T) {
    const { w, h, at, rt } = map, W = w * TS, H = h * TS, VG = window.GoRPGVGround, C = rt.C, SN = !!C.snow, rnd = T.seeded('rtg-' + map.id), miss = [], tx = (n, z) => VG.pat(x, T, n, miss, z);
    x.fillStyle = tx(SN ? 'snow' : 'grass') || (SN ? '#E8F0F6' : '#7A9440'); x.fillRect(0, 0, W, H); x.fillStyle = C.tint || G0; x.fillRect(0, 0, W, H);
    { const nz = T.noise2('rt-' + map.id), [nc, nx] = T.mk(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const n = nz(i * 2, y * 2, 5); nx.fillStyle = n < 0.5 ? `rgba(20,30,0,${((0.5 - n) * (SN ? 0.12 : 0.4)).toFixed(3)})` : `rgba(255,250,200,${((n - 0.5) * 0.24).toFixed(3)})`; nx.fillRect(i, y, 1, 1); } x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(nc, 0, 0, W, H); x.restore(); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (at(i, y) !== 1 && at(i, y) !== 4 && rnd() < 0.24) VG.tuft(x, i * TS + rnd() * 30, y * TS + 8 + rnd() * 22, 6 + rnd() * 6, SN, rnd);
    const RD = (map.roads || []).concat(rt.roads), PZ = map.plazas || [], line = (q, r, wd) => { q.lineWidth = wd; q.beginPath(); r.d.forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](a * TS, b * TS)); q.stroke(); }, disc = (q, o, d) => { q.beginPath(); q.ellipse(o.x * TS, o.y * TS, o.r * TS + d, o.r * TS * 0.86 + d, 0, 0, 7); q.fill(); };
    const home = map.props.filter(p => p.house).map(p => [(p.x + p.fw / 2) * TS, (p.y + p.fh) * TS, p.pw]).concat(map.buildings.map(b => [(b.x + b.w / 2) * TS, (b.y + b.h) * TS, b.w * TS + (b.type === 'castle' ? 150 : 20)]), map.station ? [[(map.station.x + map.station.w / 2) * TS, (map.station.y + map.station.h) * TS, map.station.w * TS + 50]] : [], map.forge ? [[(map.forge.x + map.forge.w / 2) * TS, (map.forge.y + map.forge.h) * TS, map.forge.w * TS + 30]] : []);
    const yards = (q, g) => home.forEach(([a, b, u]) => { q.beginPath(); q.ellipse(a, b - 4, u * 0.55 + g, 34, 0, 0, 7); q.fill(); });
    const earth = q => { RD.forEach(r => line(q, r, r.w * TS + 2)); PZ.forEach(o => disc(q, o, 8)); rt.stones.forEach(o => disc(q, o, 16)); yards(q, 2); }, M1 = VG.mask(T, W, H, earth, { blur: 22, rag: 0.62, soft: 0.13, hole: 7 }), M0 = VG.mask(T, W, H, earth, { blur: 26, rag: 0.62, soft: 0.3, grow: 0.16, hole: 7 });
    VG.fill(x, T, W, H, M0, SN ? '#7C86A0' : '#4E4A1C', 0.34); const dirt = tx('dirt') || '#C4A878', yd = SN ? dirt : tx('yard') || '#CDB280'; VG.fill(x, T, W, H, M1, dirt); if (SN) VG.fill(x, T, W, H, M1, 'rgba(214,226,244,.42)');
    VG.fill(x, T, W, H, VG.mask(T, W, H, q => yards(q, -4), { blur: 34, rag: 0.5, soft: 0.3 }), yd, SN ? 0.4 : 0.9);
    VG.fill(x, T, W, H, VG.mask(T, W, H, q => RD.forEach(r => line(q, r, r.w * TS * 0.46)), { blur: 34, rag: 0.4, soft: 0.42 }), SN ? 'rgba(236,244,255,.30)' : 'rgba(255,238,200,.20)');
    if (rt.stones.length) { const S = VG.mask(T, W, H, q => rt.stones.forEach(o => disc(q, o, -2)), { blur: 14, rag: 0.7, soft: 0.1 }); VG.fill(x, T, W, H, S, 'rgba(58,40,18,.5)', 1, 2); VG.fill(x, T, W, H, S, tx('flag', 0.72) || '#BDB29C'); if (SN) VG.fill(x, T, W, H, S, 'rgba(232,240,252,.3)'); }
    VG.trim(x, M1, rnd, SN);
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (at(i, y) === 5 && C.fl.length && rnd() < 0.6) for (let k = 0; k < 2; k++) { const a = i * TS + 3 + rnd() * 24, b = y * TS + 3 + rnd() * 20; VG.tuft(x, a, b + 7, 6, SN, rnd); x.fillStyle = C.fl[Math.floor(rnd() * C.fl.length)]; for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(a + Math.cos(q * 1.257) * 1.9, b + Math.sin(q * 1.257) * 1.6, 1.5, 0, 7); x.fill(); } x.fillStyle = '#FFE45C'; x.beginPath(); x.arc(a, b, 1.1, 0, 7); x.fill(); }
    home.forEach(([a, b, u]) => VG.ao(x, a, b + 2, u)); VG.free();
  }
  return { on, prep, fillIn, move, need, ground };
})();
