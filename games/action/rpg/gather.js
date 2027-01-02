/* =========================================================
 * skillcom RPG — 채집: 약초 캐기 · 나무 베기 · 광석 캐기 · 사냥 · 낚시(2027-01-01) (선생님 2026-12-29 10:04, 10:05 네 가지로 결정)
 *  「각각의 채집은 숙련도 50까지, 10마다 더 좋은 물건 · 각 맵에 4~5개 · 1분 뒤에 다시 · 같은 자리에서 연속으로는 안 되게」
 *  craft.js · region.js 다음, game.js 앞에 부를 것
 *
 *  KIND : 채집 네 가지 { name, who 조선의 직업, item 여섯 단계(숙련도 0·10·20·30·40·50), r 닿는 거리, t 걸리는 시간(초), h 그림 키 }
 *  NEW  : 이번에 더한 채집물 17가지 [id, 이름, 값, 설명] → 마을 시장(재고)에는 넣지 않고 늘 정해진 값에 팖 (it.fix · 서버 표를 바꾸지 않으려고)
 *  SET  : 지역 특성마다 나오는 자리 5개 (앞에서부터 4~5개) · 약초는 들판·숲·강에서만, 광석은 산·동굴·화산·싸움터에서만 = region.js 규칙과 같음
 *  자리 : 캐면 비고 WAIT 초 뒤에 「다른 자리」에 다시 생김 (떨어진 거리 FAR) → 한자리에 서서 계속 캘 수 없음. 지도를 나갔다 와도 시간은 그대로 (저장 S.gcool)
 *  숙련도: 저장 S.gpf = { herb: 캔 횟수, … } (캐릭터마다 따로) · 한 번 캘 때 1 · SUM[n] = n 까지 캐야 하는 횟수
 *  다른 파일에서: GoRPGGather.nodes() 지금 지도의 자리 [{ x, y, k, tier, live }] · pic(k, tier) 자리 그림
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS, REG = window.GoRPGRegion, TS = 32;
  const NEW = [
    ['danggui', '당귀', 24, '약초꾼이 캔 향이 짙은 뿌리'], ['insam', '인삼', 45, '조선이 이웃 나라에 팔던 이름난 약재'], ['hasuo', '하수오', 82, '깊은 산에서 오래 묵은 덩이뿌리'],
    ['pine', '소나무 통나무', 12, '집과 배를 짓던 나무'], ['oak', '참나무 통나무', 22, '숯과 수레바퀴를 만들던 단단한 나무'], ['zelkova', '느티나무 통나무', 38, '무늬가 고와 장롱을 짜던 나무'], ['birch', '박달나무 통나무', 58, '방망이와 홍두깨를 깎던 아주 단단한 나무'], ['yew', '주목 통나무', 88, '속이 붉어 귀하게 쓰던 나무'], ['geumgang', '금강송', 150, '궁궐을 짓는 데 쓰려고 나라가 지키던 소나무'],
    ['ironore', '철광석', 25, '쇠부리 가마에 넣어 무쇠를 뽑는 돌'], ['amethyst', '자수정 원석', 60, '보랏빛이 도는 보석 원석'],
    ['rabbit', '토끼 가죽', 14, '겨울 토시를 만들던 가죽'], ['roe', '노루 가죽', 26, '신과 주머니를 만들던 가죽'], ['antler', '사슴뿔 (녹용)', 44, '임금님 약재로 쓰던 사슴의 뿔'], ['sable', '담비 털가죽', 66, '초피라고 부르며 아주 비싸게 치던 털가죽'], ['bile', '곰 쓸개 (웅담)', 95, '귀한 약으로 쓰던 곰의 쓸개'], ['tiger', '호랑이 가죽', 160, '착호갑사가 나라에 바치던 가죽'],
    ['dokcho', '독초', 20, '약초를 캐다 보면 섞여 나오는 투구꽃 뿌리. 독을 만들 때 써요'],
    ['fgoby', '망둥어', 14, '얕은 물 바닥에 사는 작은 물고기'], ['feunuh', '은어', 26, '맑은 물에서 수박 향이 나던 물고기'], ['fmullet', '숭어', 42, '바다와 강을 오가며 물 위로 뛰어오르는 물고기'], ['fbass', '농어', 64, '몸집이 크고 힘이 센 은빛 물고기'], ['feel', '뱀장어', 95, '기운을 돋우는 귀한 음식으로 치던 물고기'], ['fsturgeon', '철갑상어', 155, '큰 강과 바다에 살던, 비늘이 갑옷 같은 물고기']
  ];
  NEW.forEach(([k, name, sell, tx]) => { ITEMS['m_' + k] = { id: 'm_' + k, name, kind: 'mat', slot: null, stack: true, price: sell, sell, fix: true, tier: 0, matImg: k, desc: `${tx} · 채집으로 얻어요 · 잡화상에 언제나 1개 ${sell} G 에 팔 수 있어요` }; });

  const KIND = {
    herb: { name: '약초 캐기', who: '약초꾼', col: '#7CFF9A', do: '캐는 중', item: ['mugwort', 'herbs', 'danggui', 'insam', 'hasuo', 'ginseng'], r: 42, t: 1.8, h: [44, 46, 54, 48, 54, 50], pose: 's' },
    wood: { name: '나무 베기', who: '나무꾼', col: '#FFB36B', do: '베는 중', item: ['pine', 'oak', 'zelkova', 'birch', 'yew', 'geumgang'], r: 50, t: 2.6, h: [112, 112, 118, 116, 104, 134], pose: 'a' },
    ore: { name: '광석 캐기', who: '광부', col: '#7FD4FF', do: '캐는 중', item: ['copper', 'ironore', 'silver', 'amethyst', 'jade', 'gold'], r: 50, t: 2.6, h: [52, 52, 52, 54, 52, 52], pose: 'a' },
    hunt: { name: '사냥', who: '사냥꾼', col: '#FFA8D0', do: '겨누는 중', item: ['rabbit', 'roe', 'antler', 'sable', 'bile', 'tiger'], r: 150, t: 2, h: [32, 56, 74, 36, 60, 58], pose: 'bow', beast: ['산토끼', '노루', '사슴', '담비', '반달곰', '호랑이'] },
    fish: { name: '낚시', who: '어부', col: '#9DB4FF', do: '낚는 중', item: ['fgoby', 'feunuh', 'fmullet', 'fbass', 'feel', 'fsturgeon'], r: 66, t: 3, h: [20, 20, 22, 24, 24, 28], pose: 'throw' }
  };
  /* 낚시 (선생님 2027-01-01 「너가 추천한 대로 낚시 넣어주고」): 강과 늪 · 바다 사냥터의 물가에 2곳. 자리는 물 칸이고, 걸어서 닿는 물가(sx, sy)에 서서 낚음 */
  const WATER = ['wet', 'sea'], SEAF = [['conch', 0.1], ['seaweed', 0.1], ['pearl', 0.03]], POISON = 0.25;   // 바다에서는 소라·해초·진주가, 약초를 캘 때는 독초가 가끔 함께 나옴
  const KS = Object.keys(KIND), nmOf = k => ITEMS['m_' + k].name;
  const SET = {
    field: 'herb hunt herb wood herb', forest: 'wood herb hunt herb wood', wet: 'herb wood herb hunt herb', mount: 'ore hunt ore wood ore', cave: 'ore ore ore ore ore', volcano: 'ore ore ore ore ore', war: 'ore wood hunt ore wood',
    snow: 'hunt wood hunt wood hunt', sea: 'wood hunt wood hunt wood', sand: 'hunt wood hunt wood hunt', ruin: 'wood hunt wood hunt wood'
  };
  const WAIT = 60, FAR = 7 * TS, GAP = 5 * TS;   // 다시 생기는 시간(초) · 새 자리는 캔 자리에서 이만큼 떨어짐 · 자리끼리 거리
  const PMAX = 50, SUM = Array.from({ length: PMAX + 1 }, (_, n) => Math.round(2400 * (n / PMAX) ** 1.6));   // 10 = 183번 · 20 = 554번 · 50 = 2,400번
  const lvOf = c => { let n = 0; while (n < PMAX && (+c || 0) >= SUM[n + 1]) n++; return n; }, lv = (s, k) => lvOf((s.gpf || {})[k]), tierOf = n => Math.min(5, Math.floor(n / 10));
  const fix = o => { const r = {}; if (o && typeof o === 'object') KS.forEach(k => { const v = Math.floor(+o[k] || 0); if (v > 0) r[k] = Math.min(v, SUM[PMAX]); }); return r; };
  // 저장된 쉬는 시간: { 지도: [다시 생기는 때 ms, …] } 지난 것과 이상한 값은 지움
  const fixCool = (o, now) => { const r = {}; now = now || Date.now(); if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).slice(0, 400).forEach(m => { const L = (Array.isArray(o[m]) ? o[m] : []).map(v => Math.min(+v || 0, now + WAIT * 2000)).filter(v => v > now).slice(0, 48); if (L.length) { const s = D.sid(m); r[s] = (r[s] || []).concat(L).slice(0, 48); } }); return r; };
  // 지금 할 수 있는 단계 가운데 하나: 가장 좋은 것 30%, 그다음 30%, 나머지에서 고르게
  const roll = (top, rnd) => { const r = (rnd || Math.random)(); if (!top) return 0; if (r < 0.3) return top; if (r < 0.6 || top === 1) return top - 1; return Math.floor((r - 0.6) / 0.4 * (top - 1)); };
  const wx = M => { const L = window.GoRPGAlive, k = L && L.gatherK ? +L.gatherK(M) : 1; return isFinite(k) && k > 0 ? Math.min(2, k) : 1; };   // 날씨에 따른 몫 (alive.js 가 있으면)
  const count = (n, k, rnd) => 1 + ((rnd || Math.random)() < (0.2 + n * 0.008) * (k || 1) ? 1 : 0);   // 가끔 두 개 (숙련도 0 = 20%, 50 = 60%)
  const kindsOf = M => { if (M.parts) { const n = M.parts.length, L = M.parts.flatMap(kindsOf); return n > 1 ? L.concat(L) : L; } const L = SET[REG.traitOf(M)]; return !L || M.boss || M.ship || M.train || M.hell ? [] : L.split(' ').slice(0, 4 + (String(M.id).split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 2)).concat(WATER.includes(REG.traitOf(M)) ? ['fish', 'fish'] : []); };

  /* ---------- 그림 ---------- img/gather/<종류 첫 글자><단계>.webp · 도구 t_<종류>.webp (그 사냥터에 갔을 때 필요한 것만 받음) */
  const IM = {}, img = n => { let i = IM[n]; if (!i) { i = IM[n] = new Image(); i.decoding = 'async'; const R = window.GoRPGReal, o = `games/action/rpg/img/gather/${n}.webp?v=1`; if (R && R.has('g_' + n)) { i.onerror = () => { i.onerror = null; i.src = o; }; i.src = R.src('g_' + n); } else i.src = o; } return i.complete && i.naturalWidth ? i : null; };
  const pic = (k, t) => img(k[0] === 'h' ? (k === 'herb' ? 'h' : 'b') + t : k[0] + t);   // h 약초 · b 짐승 · w 나무 · o 광석

  const MT = {}, matPic = q => { const i = MT[q] || (MT[q] = Object.assign(new Image(), { src: `games/action/rpg/img/mat/${q}.webp?v=471` })); return i.complete && i.naturalWidth ? i : null; };
  let cur = null;
  /* X: G · S() · Fx · float · say · item(id, n) · room(id) 가방에 넣을 수 있나 · spots(map) · gatePos(map, g) · busy() · ding() · dirty() · stopWalk() */
  function engine(X) {
    const { G, Fx, float } = X, KEEP = new Map(), A = { map: null, L: [], c: null, go: null, fx: [], full: 0, said: 0 }, UI = window.GoRPGRoad.ui;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), nowMs = () => Date.now();
    function shore(map) {   // 지금 선 곳에서 걸어서 닿는 물가: [{ x, y 물 칸, sx, sy 서는 자리 }]
      if (map._shore) return map._shore; const W = map.w, H = map.h, seen = new Uint8Array(W * H), q = [], L = [], used = new Set(), a0 = Math.floor(G.px / TS), b0 = Math.floor((G.py - 4) / TS);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = a0 + a, y = b0 + b; if (x >= 0 && y >= 0 && x < W && y < H && !seen[y * W + x] && X.free(map, x, y)) { seen[y * W + x] = 1; q.push([x, y]); } }
      for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = x + a, n = y + b, k = n * W + m; if (m < 0 || n < 0 || m >= W || n >= H) continue; if (map.at(m, n) === 4) { if (!used.has(k) && x > 1 && y > 3 && x < W - 2 && y < H - 2) { used.add(k); L.push({ x: (m + 0.5) * TS, y: (n + 0.5) * TS, sx: (x + 0.5) * TS, sy: (y + 0.65) * TS }); } } else if (!seen[k] && X.free(map, m, n)) { seen[k] = 1; q.push([m, n]); } } }
      return (map._shore = L);
    }
    function place(map, n, from) {   // 빈 자리: 출구에서 5칸, 다른 자리에서 5칸, 방금 캔 자리에서 7칸 넘게
      const gs = (map.gates || []).map(g => X.gatePos(map, g)).concat(map.way || [], map.dgs || []).filter(q => q && isFinite(q.x) && isFinite(q.y)), all = n.k === 'fish' ? shore(map) : X.spots(map).filter(p => p.y > 4 * TS), others = A.L.filter(o => o !== n && o.x != null);
      const ok = (g, o, f) => all.filter(p => gs.every(q => dist(p, q) > g) && others.every(q => dist(p, q) > o) && (!from || dist(p, from) > f));
      let Z = ok(5 * TS, GAP, FAR); if (!Z.length) Z = ok(3 * TS, 2 * TS, FAR); if (!Z.length) Z = ok(0, TS, 3 * TS); if (!Z.length) return false;
      const p = Z[Math.floor(Math.random() * Z.length)]; n.x = p.x; n.y = p.y; n.sx = p.sx; n.sy = p.sy; n.f = Math.random() < 0.5 ? -1 : 1; { const top = tierOf(lv(X.S(), n.k)); n.tier = Math.random() < X.luck() / 100 ? top : roll(top); } n.at = 0; n.born = performance.now(); return true;
    }
    function open(map) {
      A.map = map; A.c = null; A.go = null; A.fx = []; const M = map.M, ks = G.room || G.duel ? [] : kindsOf(M); if (!ks.length) { A.L = []; return; }
      if (KEEP.has(M.id)) { A.L = KEEP.get(M.id); return; }
      const S = X.S(), cool = (S.gcool = fixCool(S.gcool))[M.id] || []; A.L = ks.map(k => ({ k })); KEEP.set(M.id, A.L);
      A.L.forEach((n, i) => { if (!place(map, n)) { n.off = 1; return; } if (cool[i]) { n.at = cool[i]; n.sec = 0; } });
    }
    const live = n => !n.off && !n.at && n.x != null, itemOf = n => 'm_' + KIND[n.k].item[n.tier], label = n => (n.k === 'hunt' ? KIND.hunt.beast[n.tier] : nmOf(KIND[n.k].item[n.tier]).replace(/ 통나무$/, ''));
    const at = n => (n.k === 'hunt' ? { x: n.x + Math.sin((performance.now() + n.x * 37) / 2600) * 12 * (A.c && A.c.n === n ? 0 : 1), y: n.y } : n);
    function near() { let b = null, bd = 1e9; A.L.forEach(n => { if (!live(n)) return; const d = Math.hypot(G.px - n.x, (G.py - n.y) * 1.15) / KIND[n.k].r; if (d < 1 && d < bd) { bd = d; b = n; } }); return b; }
    function take(n) {
      const S = X.S(), K = KIND[n.k], a = lv(S, n.k), q = count(a, wx(A.map.M)) + (Math.random() < X.more(n.k) ? 1 : 0), id = itemOf(n); if (!X.item(id, q)) return;
      const ex = n.k === 'herb' && Math.random() < POISON ? 'dokcho' : n.k === 'fish' && REG.traitOf(A.map.M) === 'sea' ? (SEAF.find(e => Math.random() < e[1]) || [])[0] : ''; if (ex && X.item('m_' + ex, 1)) setTimeout(() => float(n.old.x, n.old.y - 30, `${nmOf(ex)} +1`, '#C9A0FF'), 350);
      float(n.x, n.y - 54, `${ITEMS[id].name} +${q}`, '#FFE45C', true); Fx.burst(n.x, n.y - 22, 14, { herb: Fx.pal('wind'), wood: ['#D8A05A', '#8A5A2B', '#FFE0A0'], ore: ['#FFFFFF', '#FFD23F', '#9AC4E8'], hunt: ['#FFF6C2', '#FFD23F'], fish: ['#FFFFFF', '#9AE6FF', '#5BB8F0'] }[n.k], { min: 40, max: 150 }); X.ding();
      A.fx.push({ k: n.k, tier: n.tier, x: n.x, y: n.y, f: n.f, t: 0 }); { const LD = window.GoRPGLand, m = A.map.M.id; LD.digged(m); const k = LD.thin(m); n.at = nowMs() + WAIT * 1000 * (1 + k); if (k > 0.15 && A.dry !== m) { A.dry = m; X.say(`많이 캐서 메마른 곳이에요. 다시 생기는 데 ${Math.round(WAIT * (1 + k))}초 걸려요. 다른 사냥터는 더 빨라요`, 4); } } n.old = { x: n.x, y: n.y };
      const C = S.gcool = fixCool(S.gcool), m = A.map.M.id; C[m] = A.L.filter(o => o.at).map(o => o.at);
      S.gpf = S.gpf || {}; if (a < PMAX) { S.gpf[n.k] = Math.min(SUM[PMAX], (S.gpf[n.k] || 0) + 1); const b = lv(S, n.k);
        if (b > a) { float(G.px, G.py - 104, `${K.name} 숙련도 ${b}`, K.col, b % 5 === 0); if (b % 10 === 0) { Fx.levelUp(G.px, G.py); X.say(b >= PMAX ? `${K.name} 숙련도 ${b}! 이제 ${nmOf(K.item[5])}까지 얻을 수 있어요. 끝까지 익혔어요!` : `${K.name} 숙련도 ${b}! 이제 ${nmOf(K.item[tierOf(b)])}도 얻을 수 있어요`, 4.5); } } }
      X.got(n.k, n.tier); X.dirty();
    }
    const E = {
      A, open: () => open(G.map),
      tick(dt) {
        if (A.map !== G.map) open(G.map); A.fx = A.fx.filter(f => (f.t += dt) < 0.7); if (A.full > 0) A.full -= dt;
        if (!A.L.length) return; const t = nowMs();
        A.L.forEach(n => { if (n.at && !n.off) { if (n.at > t + WAIT * 2000) n.at = t + WAIT * 2000; if (n.at <= t && !place(A.map, n, n.old)) n.at = t + 5000; } });
        const n = near(), c = A.c; if (A.go && (A.go.at || !A.L.includes(A.go))) A.go = null;
        if (A.go && n === A.go && Math.hypot(G.px - n.x, G.py - n.y) < KIND[n.k].r * 0.85) { X.stopWalk(); A.go = null; }
        if (!n || G.dead || G.ptDown || G.dash || G.moving || G.atkCd > 0 || X.busy()) { A.c = null; return; }   // 걷거나 싸우면 멈춤
        if (!c || c.n !== n) {
          if (!X.room(itemOf(n))) { if (!(A.full > 0)) { A.full = 6; X.say('가방이 가득 차서 채집할 수 없어요 · 잡화상에 팔거나 창고에 맡겨 주세요', 3); } return; }
          A.c = { n, t: -0.25, T: KIND[n.k].t * (1 - 0.006 * lv(X.S(), n.k)) * X.quick(), hit: 0 }; return;   // 숙련도 50 이면 30% 빨라짐
        }
        c.t += dt; if (c.t < 0) return; G.face = n.x < G.px ? -1 : 1; G.view = 's'; const K = KIND[n.k];
        const one = n.k === 'hunt' || n.k === 'fish';   // 활과 낚싯대는 한 번만 움직임
        if ((c.hit -= dt) <= 0) { c.hit = one ? 9 : 0.55; G.poseK = K.pose; G.poseUntil = performance.now() + (n.k === 'hunt' ? c.T * 1000 : 340); G._aim = Math.atan2(n.x - G.px, n.y - G.py); if (!one) { n.shake = performance.now(); Fx.burst(n.x, n.y - (n.k === 'wood' ? 26 : 14), 5, n.k === 'ore' ? ['#FFF6C2', '#FFD23F'] : n.k === 'wood' ? ['#D8A05A', '#FFE0A0'] : ['#8A5A2B', '#7CFF9A'], { min: 30, max: 100, lmin: 0.2, lmax: 0.4 }); } }
        if (c.t >= c.T) { A.c = null; take(n); }
      },
      hit(x, y) {   // 마우스로 누른 자리
        return A.L.filter(live).find(n => { const p = at(n), h = KIND[n.k].h[n.tier]; return Math.abs(x - p.x) < Math.max(22, h * 0.4) && y < p.y + 12 && y > p.y - h - 6; }) || null;
      },
      list(L, now) {
        if (!A.L.length) return; const draw = (c, n, x, y, a, rot) => { if (n.k === 'fish') { water(c, n, x, y, a, now); return; } const im = pic(n.k, n.tier); if (!im) return; const h = KIND[n.k].h[n.tier], w = h * im.naturalWidth / im.naturalHeight; c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); if (n.k !== 'hunt') { c.fillStyle = 'rgba(20,30,20,.28)'; } else c.fillStyle = 'rgba(20,30,20,.3)'; c.beginPath(); c.ellipse(0, 0, Math.min(34, w * 0.36), 5, 0, 0, 7); c.fill(); if (n.k === 'hunt' && n.f < 0) c.scale(-1, 1); c.drawImage(im, -w / 2, -h + 3, w, h); c.restore(); };
        A.fx.forEach(f => L.push({ y: f.y, drp: c => { const k = f.t / 0.7; draw(c, f, f.x, f.y, 1 - k, f.k === 'wood' ? k * k * 1.3 * (f.f || 1) : f.k === 'hunt' ? k * 0.5 : 0); } }));
        A.L.forEach(n => {
          if (!live(n)) return; const p = at(n), K = KIND[n.k], c0 = A.c && A.c.n === n && A.c.t >= 0 ? A.c : null, d = Math.hypot(G.px - n.x, G.py - n.y), q = Math.min(1, (now - (n.born || 0)) / 500), h = K.h[n.tier];
          if (n.k === 'hunt' && !c0) n.f = Math.cos((performance.now() + n.x * 37) / 2600) > 0 ? 1 : -1;
          L.push({ y: p.y, drp: c => { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, p.x, p.y - Math.min(30, h * 0.4), 42, K.col, 0.2 + 0.08 * Math.sin(now / 380 + n.x)); c.restore(); const s = now - (n.shake || 0) < 160 ? Math.sin(now / 14) * 2 : 0; draw(c, n, p.x + s, p.y, q, 0); } });
          L.push({ y: 99990, drp: c => {
            const top = p.y - h - 12 - Math.abs(Math.sin(now / 420 + n.x)) * 3, im = img('t_' + n.k);
            if (c0) {
              const w = 62, k = Math.min(1, c0.t / c0.T), y = p.y - h - 14; c.fillStyle = '#1D2340'; c.fillRect(p.x - w / 2 - 2, y - 2, w + 4, 11); c.fillStyle = K.col; c.fillRect(p.x - w / 2, y, w * k, 7); UI.tag(c, `${label(n)} ${K.do}`, p.x, y - 7, '#FFF6C2', 13);
              if (im) { c.save(); c.translate(p.x - (n.k === 'hunt' ? 0 : G.face * 20), p.y - 30); if (n.k === 'fish') { /* 낚싯대는 아래에서 */ } else if (n.k === 'hunt') { c.globalAlpha = 0.9; c.lineWidth = 3; c.strokeStyle = '#FF5A5A'; c.beginPath(); c.arc(0, 30 - h * 0.5, 22 - 8 * k, 0, 7); c.stroke(); } else { c.scale(G.face, 1); c.rotate(-0.7 + 1.1 * Math.max(0, 1 - c0.hit / 0.55) ** 3); c.drawImage(im, -15, -15, 30, 30); } c.restore(); }
            } else {
              if (im) { c.globalAlpha = q; c.fillStyle = '#1D2340'; c.beginPath(); c.arc(p.x, top - 6, 16, 0, 7); c.fill(); c.fillStyle = K.col; c.beginPath(); c.arc(p.x, top - 6, 14, 0, 7); c.fill(); c.fillStyle = '#FFF6DC'; c.beginPath(); c.arc(p.x, top - 6, 11.5, 0, 7); c.fill(); c.drawImage(im, p.x - 11, top - 17, 22, 22); c.globalAlpha = 1; }
              if (d < 170) UI.tag(c, label(n), p.x, top - 24, K.col, 13);
            }
          } });
        });
        if (A.c && A.c.n.k === 'fish' && A.c.t >= 0) L.push({ y: 99989, drp: c => { if (A.c) line(c, A.c.n, A.c.t / A.c.T, now); } });
        const c0 = A.c; if (c0 && c0.n.k === 'hunt' && c0.t > c0.T - 0.16) L.push({ y: 99991, drp: c => { const k = Math.min(1, (c0.t - c0.T + 0.16) / 0.16), x = G.px + (c0.n.x - G.px) * k, y = G.py - 26 + (c0.n.y - 16 - G.py + 26) * k, a = Math.atan2(c0.n.y - 16 - G.py + 26, c0.n.x - G.px); c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = '#1D2340'; c.lineWidth = 4; c.beginPath(); c.moveTo(-16, 0); c.lineTo(8, 0); c.stroke(); c.strokeStyle = '#FFE9B0'; c.lineWidth = 2; c.stroke(); c.restore(); } });
      },
      mini(c, x0, y0, k) { A.L.forEach(n => { if (!live(n)) return; const x = x0 + n.x / TS * k, y = y0 + n.y / TS * k; c.fillStyle = '#0A0E24'; c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill(); c.fillStyle = KIND[n.k].col; c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }); },
      nodes: () => (A.map === G.map ? A.L.filter(n => n.x != null && !n.off).map(n => ({ x: n.x, y: n.y, k: n.k, tier: n.tier, sx: n.sx, sy: n.sy, live: live(n) })) : [])
    };
    function water(c, n, x, y, a, now) {   // 물 위의 동그란 물결과 물속을 도는 물고기 그림자 · 다 낚으면(born 없음) 물고기가 튀어 오름
      if (!n.k2 && n.t != null) { const im = matPic(KIND.fish.item[n.tier]), k = n.t / 0.7; if (im) { c.save(); c.globalAlpha *= a; c.translate(x, y - Math.sin(k * 3.1) * 46); c.rotate(-0.5 + k); c.drawImage(im, -19, -19, 38, 38); c.restore(); } return; }
      c.save(); c.globalAlpha *= a; for (let i = 0; i < 3; i++) { const k = ((now / 1700 + i / 3 + n.x) % 1); c.strokeStyle = `rgba(235,250,255,${0.75 * (1 - k)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 5 + k * 17, 3 + k * 9, 0, 0, 7); c.stroke(); }
      const q = now / 900 + n.x, fx = x + Math.cos(q) * 9, fy = y + 2 + Math.sin(q) * 5, L = 6 + n.tier * 0.9; c.translate(fx, fy); c.rotate(Math.atan2(Math.cos(q) * 5, -Math.sin(q) * 9)); c.fillStyle = 'rgba(16,38,70,.62)'; c.beginPath(); c.ellipse(0, 0, L, L * 0.4, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(-L * 0.8, 0); c.lineTo(-L * 1.6, -L * 0.45); c.lineTo(-L * 1.6, L * 0.45); c.closePath(); c.fill(); c.restore();
    }
    function line(c, n, k, now) {   // 낚싯대와 줄, 찌
      const f = n.x < G.px ? -1 : 1, hx = G.px + f * 10, hy = G.py - 24, tx = hx + f * 30, ty = hy - 30, bob = k > 0.8 ? Math.sin(now / 35) * 3 + 3 : Math.sin(now / 260) * 1.6, bx = n.x, by = n.y - 3 + bob; c.save(); c.lineCap = 'round';
      [['#1D2340', 5], ['#C99A4A', 2.6]].forEach(([s, w]) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(hx, hy); c.lineTo(tx, ty); c.stroke(); }); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + bx) / 2, Math.max(ty, by) - 4, bx, by - 8); c.stroke();
      const im = img('float'); if (im) c.drawImage(im, bx - 9, by - 13, 18, 18); c.restore();
    }
    cur = E; return E;
  }
  /* ---------- 「채집」 창 (선생님 2027-01-01 「잘 보이게 따로 창 만들기」 · 메뉴 「채집」, L 키) ---------- 부직업을 만들면 이 창에 더할 것 */
  const where = k => { if (k === 'fish') return `${WATER.map(t => REG.TR[t].name).join(', ')}의 물가 2곳`; const c = t => SET[t].split(' ').filter(x => x === k).length; return Object.keys(SET).filter(c).sort((a, b) => c(b) - c(a)).map(t => REG.TR[t].name).join(', '); };
  /* S 저장 · M 지금 지도 · icon(id) 그림 · have(id) 가방에 가진 수 */
  const html = (S, M, icon, have) => {
    const here = cur ? cur.nodes() : [], ks = [...new Set(M ? kindsOf(M) : [])], near = ks.length ? `지금 이곳에는 ${ks.map(k => { const L = here.filter(n => n.k === k), v = L.filter(n => n.live).length; return `<b style="color:${KIND[k].col}">${KIND[k].name}</b> ${v}곳${v < L.length ? ` (쉬는 곳 ${L.length - v})` : ''}`; }).join(', ')}이 있어요.` : '지금 이곳에는 채집할 자리가 없어요. 마을 밖 사냥터로 나가 보세요.';
    return `<p class="rg-gtn">${near}</p><div class="rg-gtg">${KS.map(k => {
      const K = KIND[k], c = Math.min(SUM[PMAX], (S.gpf || {})[k] || 0), n = lvOf(c), mx = n >= PMAX, t = tierOf(n), w = mx ? 100 : Math.floor((c - SUM[n]) / (SUM[n + 1] - SUM[n]) * 100);
      return `<section style="--c:${K.col}"><header><img src="games/action/rpg/img/gather/t_${k}.webp?v=1" alt=""><div><b>${K.name}</b><span>${mx ? '끝까지 익혔어요' : `다음 숙련도까지 ${SUM[n + 1] - c}번`}</span></div><strong>${n}<small> / ${PMAX}</small></strong></header><i class="bar"><u style="width:${w}%"></u></i>
      <p>${mx ? '여섯 가지를 모두 얻을 수 있어요' : `<b>${nmOf(K.item[t + 1])}</b>까지 ${(SUM[(t + 1) * 10] - c).toLocaleString()}번 남았어요`}</p>
      <ul>${K.item.map((q, i) => { const on = t >= i, h = have ? have('m_' + q) : 0; return `<li class="${on ? '' : 'no'}"><img src="${icon('m_' + q)}" alt=""><span>${nmOf(q).replace(/ 통나무$| \(.*\)$/, '')}</span><em>${on ? (h ? `${h}개 있음` : '얻을 수 있음') : `숙련도 ${i * 10}`}</em></li>`; }).join('')}</ul>
      <p class="ft">한 번에 ${(K.t * (1 - 0.006 * n)).toFixed(1)}초, 두 개 얻을 확률 ${Math.round(20 + n * 0.8)}%<br>나오는 곳: ${where(k)}</p></section>`;
    }).join('')}</div><p class="sub">사냥터에서 머리 위에 도구 그림이 뜬 자리 옆에 <b>가만히 서 있으면</b> 저절로 채집해요. 한 번에 숙련 점수 1, <b>숙련도 10마다 더 좋은 것</b>을 얻어요. 낚시는 물결이 이는 물가에 서면 돼요. 캔 자리는 1분 뒤 다른 곳에 새로 생겨요. 숙련도는 캐릭터마다 따로예요.</p>`;
  };
  const css = '.rg-gtn { margin: 4px 0 10px; padding: 8px 10px; border: 2px solid #34508C; border-radius: 7px; background: #141F3C; color: #FFF4D0; font-size: 14px; } .rg-gtg { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 9px; margin-bottom: 10px; }'
    + '.rg-gtg section { min-width: 0; padding: 9px 10px; border: 2px solid var(--c); border-radius: 8px; background: linear-gradient(180deg, #17234A, #0E1530); box-shadow: 0 0 0 2px #0A0E24; } .rg-gtg header { display: flex; align-items: center; gap: 8px; } .rg-gtg header img { width: 40px; height: 40px; flex: none; } .rg-gtg header div { flex: 1; min-width: 0; } .rg-gtg header b { display: block; font-size: 17px; color: var(--c); } .rg-gtg header span { font-size: 12px; color: #D6E4FF; } .rg-gtg strong { font-size: 28px; line-height: 1; color: #FFD23F; white-space: nowrap; } .rg-gtg small { font-size: 13px; color: #FFE9A0; }'
    + '.rg-gtg .bar { display: block; height: 10px; margin: 7px 0 5px; border-radius: 5px; background: #0A0E24; overflow: hidden; } .rg-gtg .bar u { display: block; height: 100%; background: var(--c); } .rg-gtg p { margin: 0; font-size: 13px; color: #FFF4D0; } .rg-gtg p b { color: #FFD23F; } .rg-gtg .ft { font-size: 12px; line-height: 1.5; color: #D6E4FF; }'
    + '.rg-gtg ul { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; margin: 7px 0; padding: 0; list-style: none; } .rg-gtg li { min-width: 0; padding: 5px 2px; text-align: center; border: 1px solid #FFD23F; border-radius: 6px; background: #22305E; } .rg-gtg li img { width: 32px; height: 32px; } .rg-gtg li span { display: block; font-size: 12.5px; color: #FFFFFF; } .rg-gtg li em { display: block; font-size: 11px; font-style: normal; color: #7DFFC4; } .rg-gtg li.no { border: 1px dashed #5A7AC8; background: #111A38; } .rg-gtg li.no img { opacity: .4; } .rg-gtg li.no em { color: #FFB36B; }';
  const help = () => [KS.map(k => { const K = KIND[k]; return [`<b style="color:${K.col}">${K.name}</b>`, K.item.map(nmOf).join(' → ')]; }), [
    '사냥터마다 <b>4~5곳</b>에 있어요. 머리 위에 도구 그림이 떠 있고, 작은 지도에는 색깔 점으로 보여요.', '메뉴의 <b>「채집」</b>(컴퓨터는 L 키)에서 숙련도와 다음에 얻을 것을 볼 수 있어요.', '옆에 <b>가만히 서 있으면</b> 저절로 채집해요. 걷거나 싸우면 멈춰요. 컴퓨터에서는 눌러서 다가갈 수도 있어요.',
    `캔 자리는 비고, <b>1분 뒤 다른 자리</b>에 새로 생겨요. 한자리에서 계속 캘 수는 없어요. 모두가 많이 캔 사냥터는 메말라서 길면 2분이 걸리고, 하루쯤 쉬면 되살아나요.`, '<b>낚시</b>는 강가와 바닷가 사냥터의 물가 2곳에서 해요. 물결이 이는 곳 옆에 서 있으면 돼요. 바다에서는 소라, 해초, 진주도 가끔 나와요. 약초를 캐면 <b>독초</b>가 가끔 섞여 나와요.', '숙련도 <b>0, 10, 20, 30, 40, 50</b>에서 하나씩 더 좋은 것을 얻어요. 오를수록 더 빨리 캐고, 두 개를 얻는 일도 많아져요.',
    '약초는 들판과 숲과 강가, 광석은 산과 동굴과 화산과 싸움터에 많아요. 숙련도는 캐릭터마다 따로예요.']];
  const placeTxt = M => { const L = [...new Set(kindsOf(M))]; return L.length ? ` · 채집 ${L.map(k => KIND[k].name.replace(/ .*$/, '')).join(', ')}` : ''; };
  window.GoRPGGather = { KIND, NEW, SET, WAIT, PMAX, SUM, lvOf, lv, tierOf, roll, count, kindsOf, fix, fixCool, engine, html, css, help, placeTxt, pic, nodes: () => (cur ? cur.nodes() : []) };
})();
