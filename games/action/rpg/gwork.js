/* 마을 땅을 화면과 따로 그리기 (2027-01-01 선생님 "타격감, 큰마을입장, 맵 빛과그늘 다해줘")
 *  · 전에는 큰 마을에 들어가면 땅 그림(한양 = 1637만 픽셀)을 다 그릴 때까지 화면이 멈추고, 무늬 그림을 다 받으면 처음부터 한 번 더 그렸음
 *  · 지금은 ① 건물·나무 자리만 바로 셈(dry: 아무것도 칠하지 않음) ② 그동안은 칸 색을 부드럽게 늘린 땅을 보여 줌(soft) ③ 무늬를 다 받으면 일꾼(groundworker.js)이 딱 한 번 그림
 *    ④ 다 그린 땅은 띠로 나누어 한 장면에 하나씩 받아 옮김 → 화면이 멈추지 않음
 *  · 그리는 코드는 예전 그대로(natcity.js·korvil.js 의 paint) 라서 모습은 같음. 일꾼을 못 쓰는 브라우저이거나 일꾼이 실패하면 예전 방법으로 그림
 *  · 그리는 중에는 map.ground 가 null → draw() 가 soft() 를 그림 */
(() => {
  'use strict';
  const TS = 32, V = ((document.currentScript || {}).src || '').split('?')[1] || '', noop = () => {};
  const X0 = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : k === 'createPattern' ? () => null : noop), set: () => true });   // 아무것도 칠하지 않는 붓
  let W = null, bad = !(window.Worker && window.OffscreenCanvas && window.createImageBitmap), cur = null, seq = 0; const Q = [], sent = new Set();
  const dry = (map, T, paint) => {   // 물건 자리만 셈 · 땅에 쓰는 그림 이름을 모아 돌려줌
    const names = new Set(['vg_flag']), VG = window.GoRPGVGround, img79 = (n, cb) => { names.add(n); return T.img79(n, cb); };
    const DV = { prop: VG.prop, mask: () => ({}), fill: noop, free: noop, trim: noop, ao: noop, steps: noop, plot: noop, tuft: noop, pebble: noop, pat: (x, t, n) => { names.add('vg_' + n); return '#000000'; } };
    paint(map, Object.assign({}, T, { dry: true, img79, ground: () => [null, X0], VG: DV, paddy: noop, cityWall: m => { T.wallImgs(m.cityWall).forEach(n => names.add(n)); T.cityWall(m, X0, ''); } }));
    window.GoRPGShops.art(map); return [...names];
  };
  /* 일꾼에게 보낼 수 있는 것만 (함수·그림·캔버스는 뺌) */
  const SKIP = { objs: 1, ground: 1, mini: 1, glows: 1, water: 1, _mr: 1, soft: 1 };
  function plain(v, d, seen) {
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v; if (ArrayBuffer.isView(v)) return v; if (seen.has(v)) return seen.get(v); if (d > 7) return undefined;
    if (Array.isArray(v)) { const a = []; seen.set(v, a); v.forEach(q => a.push(plain(q, d + 1, seen))); return a; }
    if (v.nodeType || v instanceof ImageBitmap) return undefined; const o = {}; seen.set(v, o); Object.keys(v).forEach(k => { if (d === 0 && SKIP[k]) return; const q = plain(v[k], d + 1, seen); if (q !== undefined) o[k] = q; }); return o;
  }
  function fail(why) { bad = true; console.warn('땅 그리기 일꾼을 쓰지 못해 예전 방법으로 그림:', why); if (W) { W.terminate(); W = null; } const L = Q.splice(0); if (cur) L.unshift(cur); clearTimeout(cur && cur.tm); cur = null; L.forEach(sync); }
  function sync(j) { j.map.gjob = 0; if (j.under) { lay(j, (() => { const q = j.map.q || 1, [c, x] = j.T.mk(Math.round(j.map.w * TS * q), Math.round(j.map.h * TS * q)); x.scale(q, q); j.base(x); return c; })(), 0); done(j); return; } j.map.ground = j.paint(j.map, j.T); window.GoRPGShops.art(j.map); j.map.gv = (j.map.gv | 0) + 1; }
  const lay = (j, im, y) => { if (!j.under) { j.x.drawImage(im, 0, y); return; } const x = j.x; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-over'; x.drawImage(im, 0, y); x.restore(); };   // under = 이미 그린 것의 밑에 깔기
  const done = j => { const m = j.map; m.gjob = 0; if (j.under) { if (j.kind === 'rl') m.gfade = performance.now(); else m.mini = m.ground; } else { m.ground = j.c; m.gfade = performance.now(); } m.gv = (m.gv | 0) + 1; };
  function worker() {
    if (W || bad) return W; try { W = new Worker('games/action/rpg/groundworker.js?' + V); } catch (e) { bad = true; return null; }
    W.onerror = e => { e.preventDefault && e.preventDefault(); fail(e.message); };
    W.onmessage = ({ data: d }) => {
      if (d.err) { fail(d.err); return; } const j = cur; if (!j || d.id !== j.id) { if (d.bm) d.bm.close(); W.postMessage({ k: 'next', id: d.id, stop: 1 }); return; }
      requestAnimationFrame(() => { if (cur !== j || !W) { d.bm.close(); return; } lay(j, d.bm, d.y); d.bm.close(); if (!d.last) { W.postMessage({ k: 'next', id: d.id }); return; }
        clearTimeout(j.tm); cur = null; if (j.map.gjob === j.id) done(j); next(); });
    };
    return W;
  }
  function next() {
    if (cur || !Q.length || bad) return; const j = cur = Q.pop(); j.tm = setTimeout(() => { if (cur === j) fail('25초 넘게 걸림'); }, 25000);
    try {
      const im = {}; j.names.forEach(n => { const e = !sent.has(n) && j.T.img79(n); if (e) { im[n] = e.currentSrc || e.src; sent.add(n); } });   // 그림 주소만 보냄: 받아서 푸는 것도 일꾼이 (이미 받은 그림이라 저장본에서 바로 나옴)
      if (!worker()) { fail('만들지 못함'); return; } if (!j.under) [j.c, j.x] = j.T.mk(j.map.w * TS, j.map.h * TS);
      const F = window.GoRPGFolk, m = j.under || plain(j.map, 0, new Map()), L = window.GoRPGAsia.LOOK; W.postMessage({ k: 'paint', dg: j.T.DUNGEON, id: j.id, kind: j.kind || (j.under ? 'rt' : j.map.gkor ? 'kor' : 'nat'), map: m, im, look: j.kind === 'rl' ? {} : { kr: plain(L.kr, 1, new Map()), [m.M.nat]: plain(L[m.M.nat], 1, new Map()) }, season: window.GoRPGAlive.season(F.dayNo(Date.now())) });
    } catch (e) { if (cur === j) fail(e.message); }
  }
  function start(map, T, paint) {
    if (bad || !worker()) { map.ground = paint(map, T); window.GoRPGShops.art(map); return; }
    window.GoRPGGround.T0 = T; map.ground = null; map.gkor = paint === window.GoRPGKorVil.paint; const names = dry(map, T, paint), miss = names.filter(n => !T.img79(n)), j = { id: ++seq, map, T, paint, names }; map.gjob = j.id;
    const go = () => { if (map.gjob !== j.id) return; if (bad) { sync(j); return; } push(j); };
    if (!miss.length) { go(); return; }
    window.GoRPGVGround.whenReady(T, miss, () => { dry(map, T, paint); map.gv = (map.gv | 0) + 1; go(); });   // 담장처럼 그림이 와야 만들 수 있는 물건이 있어 한 번 더 셈 (칠하지 않아 짧음)
  }
  /* 옛 큰 고을 여덟 곳 (world.js paintGround): 밑바탕만 맡기고, 다 되면 이미 그려 둔 것(x)의 밑에 깖 */
  function under(map, x, names, T, base) {
    if (!worker()) { base(x); return; } const m = plain(map, 0, new Map()); m.t = map.t.slice(); const j = { id: ++seq, map, x, T, names: names.concat(map.cityWall ? T.wallImgs(map.cityWall) : []), under: m, base }; map.gjob = j.id; push(j);
  }
  /* 합친 사냥터 (bigmap.js): 땅 무늬와 길만 일꾼에게. 물 · 나무 그림자 · 꽃은 먼저 그려 두고 그 밑에 깖 · Z = 구역마다 쓰는 무늬 */
  function field(map, x, names, T, base, Z) {
    if (!worker()) { base(x); return; } const m = { id: map.id, w: map.w, h: map.h, t: map.t.slice(), q: map.q || 1, roads: plain(map.roads, 1, new Map()), plazas: plain(map.plazas || [], 1, new Map()), zt: map.zt || null, M: {}, Z: Z.map(z => ({ region: z.region, n: z.n, ids: z.ids })) }, j = { id: ++seq, map, x, T, names, under: m, kind: 'rl', base }; map.gjob = j.id; push(j);
  }
  /* 밀려난 일(빠르게 여러 마을을 지나감)은 그 마을에 다시 오면 이어서 */
  function push(j) { Q.push(j); while (Q.length > 2) { const o = Q.shift(); if (o.under && o.kind !== 'rl') { sync(o); continue; } o.map.gjob = 0; o.map.late = o; if (o.under) o.map.gsoft = 1; } next(); }
  const again = map => { const j = map.late; if (j && (!map.ground || j.kind === 'rl') && !map.gjob) { map.late = null; map.gsoft = 0; map.gjob = j.id = ++seq; if (bad) sync(j); else { Q.push(j); next(); } } };
  /* 그리는 동안 보이는 땅: 칸마다 색 하나를 부드럽게 늘림 */
  function soft(c, map, cx, cy, VW, VH) {
    if (!map.soft && map.sz && map.mini) map.soft = map.mini;   // 합친 사냥터는 작은 지도를 늘려 보여 줌
    if (!map.soft) { const { w, h, pk } = map, b = document.createElement('canvas'); b.width = w; b.height = h; const x = b.getContext('2d'), LK = window.GoRPGKorVil.LOOK[map.M.region], sn = !map.M.nat && LK && LK.snow; for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = map.at(i, y), k = pk ? pk[y * w + i] : 0; x.fillStyle = v === 4 ? '#4A9DB0' : v === 1 || v === 7 || k > 0 && k < 6 ? (sn ? '#CFCBC4' : '#C4AE84') : k === 7 || k === 8 ? '#C9B283' : sn ? '#E2EAF2' : '#7C8B47'; x.fillRect(i, y, 1, 1); } map.soft = b; }
    const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(map.soft, 0, 0, map.w, map.h, -cx, -cy, map.w * TS, map.h * TS); c.imageSmoothingEnabled = sm;
  }
  window.GoRPGGround = { start, under, field, soft, again, busy: () => !!cur || Q.length > 0, off: () => { bad = true; }, get bad() { return bad; } };
})();
