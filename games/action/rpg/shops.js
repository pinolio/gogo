/* 큰 도시의 둘째·셋째 장터 (선생님 12/28 14:58 "수도 같이 큰곳은 약방, 대장간 등을 각각 2~3개씩 넣어줘")
 *  수도 = 장터 두 곳을 더해 가게마다 3곳, 큰 도시 = 한 곳을 더해 2곳. 중간·작은 마을은 그대로 (작은 마을은 대장간 없음)
 *  원래 가게에서 가장 먼 집을 골라 그 둘레의 집 네 채를 약방·대장간·잡화상·장비 상인으로 바꿈 → 길과 출구는 하나도 안 바뀜
 *  결과: 약방은 map.buildings 에 { more: 1 }, 나머지는 map.more = [{ k: 'forge', x, y, w, h (칸) }, { k: 'shop' | 'gear', x, y (픽셀) }] · 사람과 그림은 game.js
 *  부르는 곳: world.js natTown(새 도시·수도), bigTown(그림 마을) */
(() => {
  'use strict';
  const TS = 32, KIND = ['potion', 'shop', 'forge', 'gear'];
  function grow(map, D, SOLID) {
    if (window.GoRPGGov) window.GoRPGGov.place(map, D, SOLID);   // 관아와 군영 (gov.js) 을 먼저
    const M = map.M, cap = window.GoRPGCapital.has(M), n = cap ? 2 : M.big ? 1 : 0; map.more = []; if (!n) return map;
    const { w, h, at, set } = map, seen = new Uint8Array(w * h), q = [], open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !SOLID[at(x, y)];
    const go = (x, y) => { if (open(x, y) && !seen[y * w + x]) { seen[y * w + x] = 1; q.push([x, y]); } }, s = map.fxAt || [w >> 1, map.mid + 1]; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (map.paintV || at(Math.floor(s[0]) + i, Math.floor(s[1]) + j) === 1) go(Math.floor(s[0]) + i, Math.floor(s[1]) + j);
    while (q.length) { const [x, y] = q.pop(); go(x + 1, y); go(x - 1, y); go(x, y + 1); go(x, y - 1); }
    const can = (x, y) => seen[y * w + x] === 1, mid = p => [p.x + p.fw / 2, p.y + p.fh], dist = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.3);
    let L = map.props.filter(p => p.house && !p.label && (!cap || p.ap) && p.fw >= 5 && p.x > 4 && p.x + p.fw < w - 5 && [1, 2, 3, 4].every(i => can(p.x + i, p.y + p.fh)));   // 앞이 트여 걸어갈 수 있는 집만
    const main = map.buildings.filter(b => b.type === 'potion').map(b => [b.x + b.w / 2, b.y + b.h]); if (map.forge) main.push([map.forge.x + 1.5, map.forge.y + 2]); if (map.shopAt) main.push([map.shopAt[0] / TS, map.shopAt[1] / TS]);
    const free = p => { for (let y = p.y; y < p.y + p.fh; y++) for (let x = p.x; x < p.x + p.fw; x++) { set(x, y, 0); if (map.pk) map.pk[y * w + x] = map.nc ? 7 : 1; } map.props = map.props.filter(o => o !== p); L = L.filter(o => o !== p); };
    for (let k = 0; k < n && L.length >= 4; k++) {
      const a = L.map(p => [p, Math.min(...main.map(m => dist(m, mid(p))))]).sort((x, y) => y[1] - x[1])[0][0], near = L.slice().sort((x, y) => dist(mid(x), mid(a)) - dist(mid(y), mid(a))).slice(0, 4).sort((x, y) => x.y - y.y || x.x - y.x); main.push(mid(a));
      near.forEach((p, i) => { const type = KIND[i], yb = p.y + p.fh - 1, cx = p.x + (p.fw >> 1); free(p);
        if (type === 'potion') { const b = Object.assign({}, D.BUILDINGS.find(o => o.type === type), { x: p.x, y: p.y, w: p.fw, h: p.fh, more: 1 }); for (let y = b.y; y <= yb; y++) for (let x = b.x; x < b.x + b.w; x++) set(x, y, 6); b.door = { x: cx, y: yb }; set(cx, yb, 7); map.buildings.push(b); map.doors.push(b); }
        else if (type === 'forge') { const f = { k: type, x: p.x, y: yb - 1, w: 3, h: 2 }; for (let y = f.y; y <= yb; y++) for (let x = f.x; x < f.x + 3; x++) set(x, y, 9); map.more.push(f); }
        else map.more.push({ k: type, x: (p.x + p.fw / 2) * TS, y: (yb + 0.85) * TS }); });
    }
    return map;
  }
  /* 더 지은 대장간의 그림 자리 (약방은 원래 건물과 함께 그려짐) */
  const art = map => (map.more || []).filter(q => q.k === 'forge').forEach(f => { map.objs.push({ img: { width: 150, height: 150 }, x: f.x * TS - 22, y: (f.y + f.h) * TS - 146, sy: (f.y + f.h) * TS - 1, forge: f, more: 1 }); (map.glows = map.glows || []).push({ x: (f.x + 0.7) * TS, y: (f.y + 1.2) * TS, r: 80, col: '#FF8A3D' }); });
  window.GoRPGShops = { grow, art };
})();
