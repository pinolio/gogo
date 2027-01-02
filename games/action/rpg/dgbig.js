/* 던전 길 합치기 (2027-01-02 선생님 "던전도 가능하면 보스방, 장수맵 제외하고 합칠 수 있다면 합치자" · 카드 「가운데 방까지 합치기」)
 *  · 새 던전 15곳과 탄금대: 길 여섯 + 가운데 방 둘 → 정사각형 둘 (앞마당 = 입구·가운데 1·양옆 길 / 안마당 = 오르는 길·가운데 2·양옆 길)
 *  · 진주성: 길 다섯 + 촉석루 앞 마당 → 하나 · 광개토대왕: 길 열셋 → 여섯
 *  · 장수 방 · 보스 방 · 사당 · 회합은 그대로. 동래성·교토(방마다 다른 장치) · 이순신(길과 장수가 번갈아 이어짐) · 시간의 틈(길이 없음)은 합치지 않음
 *  · 한 변 = 원래 방 두 개의 가로(40 × 2 = 80칸). 몬스터는 넓이에 맞춰 늘리고, 원래 있던 방의 자리(z)에서 나옴
 *  · 없어진 방 번호는 D.DGAL 이 대표 방을 가리킴 (저장된 위치 · 가 본 곳). 서버 표는 바꾸지 않음
 *  wars.js 다음, world.js 앞에서 불러야 함 */
(() => {
  'use strict';
  const D = window.GoRPGData, AL = D.DGAL = {}, N = 80, ROOM = 40 * 28, BY = {}; (D.MAPS || []).forEach(m => { BY[m.id] = m; });
  function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /* 칸 번호: 0 풀밭 · 2 나무 · 3 바위 · 4 물 · 5 꽃 · 10 못 지나감. 길(1)은 world.js jjRoads 가 굽은 흙길로 놓음 */
  function grid(id, ex, src, hub) {
    const r = seeded('dgbig-' + id), t = new Array(N * N).fill(0), c = N >> 1, get = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 2 : t[y * N + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) t[y * N + x] = v; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const e = Math.min(x, y, N - 1 - x, N - 1 - y); if (e < 2 || e === 2 && r() < 0.45) set(x, y, r() < 0.5 ? 2 : 3); }
    Object.keys(ex).forEach(sd => { for (let k = 0; k < 9; k++) for (let j = k < 2 ? -3 : -6; j < (k < 2 ? 3 : 6); j++) sd === 'u' ? set(c + j, k, 0) : sd === 'd' ? set(c + j, N - 1 - k, 0) : sd === 'l' ? set(k, c + j, 0) : set(N - 1 - k, c + j, 0); });
    // 비울 곳: 가운데 마당 · 출구에서 가운데로 가는 길
    const keep = (x, y, m) => Math.hypot(x - c, y - c) < (hub ? 10 : 6) + m || (ex.u || ex.d) && Math.abs(x - c) < 5 + m && (y < c ? ex.u : ex.d) || (ex.l || ex.r) && Math.abs(y - c) < 4 + m && (x < c ? ex.l : ex.r);
    const cnt = v => src.reduce((a, q) => { let n = 0; q.data.t.forEach((k, i) => { const x = i % q.data.w, y = (i / q.data.w) | 0; if (k === v && x > 2 && y > 2 && x < q.data.w - 3 && y < q.data.h - 3) n++; }); return a + n; }, 0) / (src.length * ROOM) * N * N;   // 원래 방들과 같은 빽빽함
    [2, 3].forEach(v => { let left = Math.min(cnt(v), 520); for (let g = 0; g < 900 && left > 0; g++) { const x0 = 4 + Math.floor(r() * (N - 8)), y0 = 4 + Math.floor(r() * (N - 8)), m = 3 + Math.floor(r() * 6); if (keep(x0, y0, 1)) continue; for (let i = 0; i < m; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !keep(x, y, 0)) { set(x, y, v); left--; } } } });
    { let left = Math.min(cnt(4), 420); for (let g = 0; g < 200 && left > 12; g++) { const x0 = 9 + r() * (N - 18), y0 = 9 + r() * (N - 18), rx = 2.6 + r() * 2.6, ry = rx * 0.68; if (keep(x0, y0, rx + 1.5)) continue; for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) if (((x + 0.5 - x0) / rx) ** 2 + ((y + 0.5 - y0) / ry) ** 2 <= 1) { if (get(x, y) !== 4) left--; set(x, y, 4); } } }
    for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) if (get(x, y) === 0 && r() < 0.05) set(x, y, 5);
    return t;
  }
  /** Q = 던전 · L = [{ keep: 남길 방, ids: { 방 번호: 합친 맵 안의 자리 [0~1, 0~1] } }] · pos = 던전 지도에서 새 자리 */
  function merge(Q, L, pos) {
    const R = {}; Q.rows.forEach(r => { R[r.id] = r; }); L.forEach(g => Object.keys(g.ids).forEach(id => { if (id !== g.keep) AL[id] = g.keep; })); const sid = id => AL[id] || id;
    const made = L.map(g => {
      const ids = Object.keys(g.ids), src = ids.map(id => R[id]), K = R[g.keep], ex = {}, list = [], hub = K.kind === 'hub', zones = [];
      src.forEach(q => Object.entries(q.data.exits || {}).forEach(([s, to]) => { if (sid(to) === g.keep) return; if (ex[s] && ex[s] !== sid(to)) throw new Error('출구 겹침 ' + q.id); ex[s] = sid(to); }));
      const way = src.filter(q => (q.data.mons.list || []).length), k = N * N / (src.length * ROOM);
      way.forEach(q => { zones.push(g.ids[q.id]); q.data.mons.list.forEach(e => list.push(Object.assign({}, e, { n: Math.round(e.n * k), z: zones.length - 1 }))); });
      const t = grid(g.keep, ex, way, hub); if (Q === D.JJ) Object.values(Q.HUB_LAMP).forEach(([dx, dy]) => { t[((N >> 1) + dy) * N + (N >> 1) + dx] = 10; });
      const look = R[g.look || g.keep].data, rec = Math.max(...way.map(q => q.data.rec));
      return Object.assign({}, K, { name: g.name || K.name, data: Object.assign({}, K.data, { w: N, h: N, t, exits: ex, big: src.length, zones, mons: { list }, region: look.region, tex: look.tex, noBack: src.some(q => q.data.noBack), rec: hub ? K.data.rec : rec }) });
    });
    const rows = Q.rows.filter(r => !AL[r.id]).map(r => made.find(q => q.id === r.id) || r);
    rows.forEach(r => { Object.keys(r.data.exits || {}).forEach(s => { r.data.exits[s] = sid(r.data.exits[s]); }); if (pos && pos[r.id]) r.pos = pos[r.id]; });
    Q.rows.length = 0; Q.rows.push(...rows); Q.entry = sid(Q.entry);
  }
  const front = [[0.5, 0.8], [0.2, 0.45], [0.8, 0.45]];   // 아래 · 왼쪽 · 오른쪽
  const two = (Q, k, g) => { const i = n => k + '_' + n; merge(Q, [{ keep: i('h1'), ids: { [i('h1')]: 0, [i('in')]: front[0], [i('r0')]: front[1], [i('r1')]: front[2] } }, { keep: i('h2'), ids: { [i('h2')]: 0, [i('r2')]: front[0], [i('r3')]: front[1], [i('r4')]: front[2] } }],
    { [i('boss')]: [1, 0], [i(g[2])]: [0, 1], [i('h2')]: [1, 1], [i(g[3])]: [2, 1], [i(g[0])]: [0, 2], [i('h1')]: [1, 2], [i(g[1])]: [2, 2] }); };
  D.ND_KEYS.forEach(k => two(D.ND[k], k, ['g0', 'g1', 'g2', 'g3']));
  if (D.CJ) two(D.CJ, 'cj', ['g0', 'g1', 'g3', 'g2']);
  if (D.JJ) merge(D.JJ, [{ keep: 'jj_hub', ids: { jj_hub: 0, jj_in: [0.3, 0.85], jj_r1: [0.7, 0.8], jj_r2: [0.5, 0.18], jj_r3: [0.18, 0.45], jj_r4: [0.82, 0.45] } }],
    { jj_s0: [2, 0], jj_g0: [2, 1], jj_s1: [0, 2], jj_g1: [1, 2], jj_hub: [2, 2], jj_g2: [3, 2], jj_s2: [4, 2], jj_boss: [4, 0] });
  if (D.SASIN) { const lr = [[0.25, 0.5], [0.75, 0.5]], s = (a, b, keep) => ({ keep, ids: { [a]: lr[0], [b]: lr[1] }, name: null });
    const nm = {}; D.SASIN.rows.forEach(r => { nm[r.id] = r.name; }); const G = [s('sx_p1', 'sx_p2', 'sx_p1'), s('sx_p3', 'sx_p4', 'sx_p4'), s('sx_p5', 'sx_p6', 'sx_p5'), s('sx_p7', 'sx_p8', 'sx_p8'), { keep: 'sx_x1', ids: { sx_x1: [0.5, 0.25], sx_v1: [0.5, 0.75] } }, { keep: 'sx_x2', ids: { sx_x2: [0.5, 0.2], sx_v2: [0.25, 0.7], sx_v3: [0.75, 0.75] } }];
    G.forEach(g => { g.name = nm[g.keep]; }); merge(D.SASIN, G, { sx_king: [2, 0], sx_all: [2, 1], sx_npc: [2, 2], sx_cr: [0, 3], sx_p1: [1, 3], sx_x1: [2, 3], sx_p4: [3, 3], sx_jj: [4, 3], sx_bh: [0, 4], sx_p5: [1, 4], sx_x2: [2, 4], sx_p8: [3, 4], sx_hm: [4, 4] }); }
  window.GoRPGDgBig = { AL, merge };
})();
