/* =========================================================
 * skillcom RPG — 살아가는 마을의 화면: 일꾼 · 보부상 · 이장 댁 「마을 살림」 · 출입 금지 (선생님 2026-12-27)
 *  셈은 village.js · 재고는 market.js · craft.js 다음에 부를 것 · game.js 가 engine 을 만들어 씀 (vill)
 *  JOB : 채집물을 가져오는 일꾼. mats = 가져오는 것, img = 나라마다 쓰는 그림, name = [한반도, 일본, 명나라, 건주여진]
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, MK = window.GoRPGMarket, D = window.GoRPGData, KR = D.KOREA, ITEMS = D.ITEMS, CR = window.GoRPGCraft;
  const JOB = {
    약초꾼: { name: ['약초꾼', '약초 캐는 사람', '약초꾼', '약초 캐는 사람'], img: ['npc_vil3', 'npc_jp4', 'npc_cn4', 'npc_ju4'], color: '#9AF0B0', mats: ['mugwort', 'herbs', 'mush', 'petal'], lines: ['약초는 뿌리를 조금 남겨 두어야 내년에 또 난다네.', '약방에서 급하다기에 새벽부터 산에 다녀왔지.'] },
    심마니: { name: ['심마니', '산나물 캐는 사람', '산삼 캐는 사람', '인삼 캐는 사람'], img: ['npc_vil3', 'npc_jp4', 'npc_cn4', 'npc_ju4'], color: '#FFB0C0', mats: ['ginseng', 'honey', 'snowflower'], lines: ['산에 들 때는 마음부터 깨끗이 해야 한다네.', '산삼을 보면 심봤다 하고 세 번 외치지.'] },
    농부: { name: ['농부', '농부', '농부', '농부'], img: ['npc_vil2', 'npc_jp2', 'npc_cn4', 'npc_ju2'], color: '#FFE45C', mats: ['cotton', 'tea', 'silk'], lines: ['목화는 밤이슬이 마른 뒤에 따야 하얗다네.', '두레가 모이면 넓은 밭도 하루면 끝나지.'] },
    연못지기: { name: ['연밥 따는 사람', '연밥 따는 사람', '연밥 따는 사람', '연밥 따는 사람'], img: ['npc_vil1', 'npc_jp3', 'npc_cn3', 'npc_ju3'], color: '#9CFFD8', mats: ['lotus', 'jelly', 'vine'], lines: ['연잎은 아침 일찍 따야 싱싱하답니다.', '연못가에는 미끄러운 젤리가 많으니 조심하세요.'] },
    나무꾼: { name: ['나무꾼', '나무꾼', '나무꾼', '나무꾼'], img: ['npc_vil2', 'npc_jp2', 'npc_cn4', 'npc_ju4'], color: '#9AF0B0', mats: ['wood', 'resin', 'bamboo'], lines: ['한 그루를 베면 어린 나무를 한 그루 심는다네.', '송진은 불씨를 살릴 때 으뜸이지.'] },
    어부: { name: ['어부', '어부', '어부', '어부'], img: ['npc_vil4', 'npc_jp2', 'npc_cn4', 'npc_ju4'], color: '#8FE3FF', mats: ['scale', 'coral'], lines: ['물때를 알아야 그물이 묵직해지지.', '작은 고기는 놓아주어야 바다가 넉넉해.'] },
    잠녀: { name: ['잠녀', '아마', '진주 캐는 사람', '진주 캐는 사람'], img: ['npc_vil1', 'npc_jp3', 'npc_cn3', 'npc_ju3'], color: '#FFC0E8', mats: ['pearl', 'conch', 'seaweed'], lines: ['숨을 참고 들어가면 바다 밑이 훤히 보인답니다.', '욕심내지 않고 숨이 남을 때 올라와야 해요.'] },
    염한: { name: ['소금 굽는 염한', '소금 굽는 사람', '소금 굽는 사람', '소금 굽는 사람'], img: ['npc_vil4', 'npc_jp2', 'npc_cn2', 'npc_ju2'], color: '#FFFFFF', mats: ['salt'], lines: ['바닷물을 졸이고 또 졸여야 소금이 된다네.', '소금은 산골로 갈수록 귀한 대접을 받지.'] },
    광부: { name: ['광부', '광부', '광부', '광부'], img: ['npc_vil4', 'npc_jp2', 'npc_cn2', 'npc_ju2'], color: '#9AE6FF', mats: ['iron', 'stone', 'copper', 'silver', 'gold', 'crystal', 'ice', 'jade', 'sulfur', 'obsidian', 'lava', 'powder'], lines: ['곡괭이 소리가 맑으면 좋은 돌이 있다는 뜻이지.', '굴에는 꼭 둘이 함께 들어간다네.'] },
    사냥꾼: { name: ['사냥꾼', '사냥꾼', '사냥꾼', '숲의 사냥꾼'], img: ['npc_vil4', 'npc_jp2', 'npc_cn2', 'npc_ju2'], color: '#FF9F45', mats: ['hide', 'fang', 'fox', 'horn', 'bone'], lines: ['바람을 안고 다가가야 짐승이 모른다네.', '새끼 밴 짐승은 잡지 않는 것이 약속이야.'] },
    응사: { name: ['매를 부리는 응사', '매 부리는 사람', '매 부리는 사람', '해동청을 부리는 사람'], img: ['npc_vil4', 'npc_jp2', 'npc_cn2', 'npc_ju2'], color: '#FFE0A0', mats: ['feather', 'bat'], lines: ['매는 배가 조금 고파야 잘 난다네.', '시치미를 떼면 누구 매인지 알 수가 없지.'] },
    땅꾼: { name: ['땅꾼', '뱀 잡는 사람', '뱀 잡는 사람', '뱀 잡는 사람'], img: ['npc_vil3', 'npc_jp2', 'npc_cn4', 'npc_ju4'], color: '#D8FF8A', mats: ['sting', 'web', 'dust'], lines: ['풀숲을 막대로 툭툭 치며 걸어야 안전하지.', '독도 잘 쓰면 약이 된다네.'] },
    도공: { name: ['도공', '도공', '도공', '도공'], img: ['npc_vil4', 'npc_jp2', 'npc_cn2', 'npc_ju2'], color: '#FFF4D0', mats: ['celadon', 'glass', 'clay'], lines: ['가마 불은 사흘 밤낮을 지켜봐야 한다네.', '금이 간 그릇은 아까워도 깨고 다시 빚지.'] },
    베짜는이: { name: ['베 짜는 사람', '베 짜는 사람', '비단 짜는 사람', '베 짜는 사람'], img: ['npc_vil1', 'npc_jp3', 'npc_cn3', 'npc_ju3'], color: '#FFC0E8', mats: ['cloth', 'paper'], lines: ['실이 고르면 베도 고와진답니다.', '한 필을 짜려면 꼬박 며칠이 걸려요.'] },
    장꾼: { name: ['장꾼', '떠돌이 상인', '찻길 상인', '모피 상인'], img: ['jo_porter', 'npc_jp2', 'npc_cn2', 'npc_ju2'], color: '#FFE45C', mats: ['coin', 'soul', 'shell', 'foxbead', 'core'], lines: ['닷새마다 서는 장을 따라 걷는다오.', '싸게 사서 비싸게 파는 것이 장사지. 저울은 속이지 않는다오.'] }
  };
  const JOBOF = {}; Object.keys(JOB).forEach(j => JOB[j].mats.forEach(k => { JOBOF[k] = j; }));
  const GUARD = { name: ['포졸', '순찰 도는 무사', '순찰 도는 포쾌', '순찰 도는 우크신'], img: ['jo_militia', 'jo_militia', 'jo_militia', 'rs_ju0'], color: '#FFB0A0', lines: ['요즘 길목에 도적이 있으니 조심하시오.', '이장님이 걷은 세금으로 순찰을 늘렸소.'] };
  const PED = { name: ['보부상', '행상', '행상', '모피 행상'], img: ['jo_porter', 'npc_jp2', 'npc_cn2', 'npc_ju2'], color: '#FFE45C' };
  const natI = V => window.GoRPGFolk.natOf(V), nm = k => ITEMS['m_' + k].name, F = n => Math.round(n).toLocaleString('ko-KR');
  const defOf = (J, V, lines) => { const i = natI(V); return { name: J.name[i], img: J.img[i], h: J.img[i] === 'jo_porter' ? 58 : 64, color: J.color, lines: lines || J.lines }; };
  const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
  const left = t => { const m = Math.max(1, Math.ceil((t - Date.now()) / 6e4)); return m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
  const vName = id => (VL.BY[id] || {}).name || '이웃 마을';
  // 받침이 있으면 앞, 없으면 뒤 (을/를 · 이/가)
  const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };

  const ro = w => { const c = w.charCodeAt(w.length - 1), b = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; return w + (b && b !== 8 ? '으로' : '로'); };

  function engine(X) {
    const { G } = X, S = () => X.S(); let run = 0, stay = 0, busy = false, say0 = '';
    /* ---------- 마을 안: 일꾼 · 포졸 · 돌아온 보부상 ---------- */
    function folkDefs(V, st) {
      const reps = MK.reps(V), out = [], used = new Set([JOB[V.job] ? V.job : '']), lf = gu.lf, nt = lf.isNight(), max = nt ? 1 : V.big ? 4 : V.small ? 2 : 3;   // 밤에는 한 명만 남고 집으로
      const L = reps.concat(VL.BASIC.slice().sort((a, b) => MK.stock(V, b) / MK.need(V, b) - MK.stock(V, a) / MK.need(V, a)));
      for (const k of L) { const j = JOBOF[k]; if (!j || used.has(j) || out.length >= max) continue; used.add(j); const f = MK.stock(V, k) / MK.need(V, k); out.push(lf.dress(defOf(JOB[j], V, JOB[j].lines.concat(f > 1.25 ? [`올해는 ${jo(nm(k), '이', '가')} 풍년이라 잡화점에 가득 넘겼다오.`] : f < 0.75 ? [`요즘 ${jo(nm(k), '이', '가')} 통 안 나서 걱정이야.`] : [`${jo(nm(k), '은', '는')} 내가 잡화점에 대고 있지.`])), V, j)); }
      { const o = nt ? null : lf.elder(V); if (o) out.push(o); }
      if (nt) out.push(defOf(Object.assign({}, GUARD, lf.watch), V)); else if (st && st.s.g >= 1) out.push(defOf(GUARD, V)); const n = st && (st.news || []).find(q => q[1] === 'i');
      if (n && (!st.ped || st.ped.st !== 'g') && Date.now() - n[0] < 3 * 3600e3) out.push(defOf(PED, V, [`${vName(n[4])}에서 ${nm(n[2])} ${F(n[3])}개를 구해 왔소. 잡화점에 가 보시오.`, '모자란 물건이 있으면 어디든 다녀온다오.', '도적만 없으면 이 장사도 할 만하지.'])); return out;
    }
    function place(map, defs) {   // 가게 둘레의 걸어서 닿는 빈터에 서로 떨어져 서기
      const TS = X.TS, W = map.w, H = map.h, seen = new Uint8Array(W * H), free = (x, y) => x > 1 && y > 1 && x < W - 2 && y < H - 2 && !X.solid(map, (x + 0.5) * TS, (y + 0.5) * TS), q = [], s = map.startL || { x: G.px, y: G.py };
      [[s.x, s.y], [G.px, G.py]].forEach(([x, y]) => { const a = Math.floor(x / TS), b = Math.floor((y - 4) / TS); if (free(a, b) && !seen[b * W + a]) { seen[b * W + a] = 1; q.push([a, b]); } });
      for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = x + a, n = y + b; if (free(m, n) && !seen[n * W + m]) { seen[n * W + m] = 1; q.push([m, n]); } } }
      const shop = G.npcs.find(n => n.shopNpc) || s, all = G.npcs.slice(), doors = (map.doors || []).map(b => [(b.door.x + 0.5) * TS, (b.door.y + 1.4) * TS]);
      const hid = new Uint8Array(W * H); (map.objs || []).forEach(o => { if (!o.img || o.flat) return;   // 건물과 나무에 가리는 칸을 미리 표시 (칸마다 물건을 모두 찾던 것을 줄임, 고르는 칸은 같음)
        const x0 = Math.max(0, Math.floor((o.x - 24) / TS - 0.5) + 1), x1 = Math.min(W - 1, Math.ceil((o.x + o.img.width + 24) / TS - 0.5) - 1), y0 = Math.max(0, Math.floor((o.y - 6) / TS - 0.8) + 1), y1 = Math.min(H - 1, Math.ceil((o.y + o.img.height + 60) / TS - 0.8) - 1);
        for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) hid[b * W + a] = 1; });
      const gates = [map.startL, map.startR].filter(Boolean), cand = q.map(([x, y]) => ({ x: (x + 0.5) * TS, y: (y + 0.8) * TS })).filter(p => { const x = Math.floor(p.x / TS), y = Math.floor(p.y / TS); return [-1, 1].every(d => seen[y * W + x + d]) && !hid[y * W + x]; }).sort((a, b) => Math.hypot(a.x - shop.x, a.y - shop.y) - Math.hypot(b.x - shop.x, b.y - shop.y));
      // 사람이 한쪽에 몰리지 않게 (선생님 12/27): 큰 마을에서는 이미 선 사람들에게서 가장 먼 빈터(길 옆)를 고름
      const road = c => { const x = Math.floor(c.x / TS), y = Math.floor(c.y / TS); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (map.at(x + a, y + b) === 1) return true; return !!map.paintV; }, wide = !map.M.small && map.M.kind === 'village', pool = wide ? cand.filter((c, i) => i % 3 === 0 && road(c)) : [];
      const far = def => { let best = null, top = 160; for (const c of pool) { if ((def.fest || def.still) && soft(c)) continue; if (!doors.every(d => Math.hypot(d[0] - c.x, d[1] - c.y) > 90) || !gates.every(g => Math.hypot(g.x - c.x, g.y - c.y) > 130)) continue; let d = 460; for (const n of all) { const q = Math.hypot(n.x - c.x, n.y - c.y); if (q < d) d = q; } d -= Math.hypot(c.x - W * TS / 2, c.y - H * TS / 2) * 0.08; if (d > top) { top = d; best = c; } } return best; };
      const lone = () => { let best = null, top = 44; for (const c of cand) { if (!doors.every(d => Math.hypot(d[0] - c.x, d[1] - c.y) > 60) || !gates.every(g => Math.hypot(g.x - c.x, g.y - c.y) > 90)) continue; let d = 1e9; for (const n of all) d = Math.min(d, Math.hypot(n.x - c.x, n.y - c.y)); if (d > top) { top = d; best = c; } } return best; };   // 좁은 마을: 부직업 스킬을 가르치는 사람은 꼭 서도록 가장 덜 붐비는 칸에
      // 명절 놀이판과 깃발: 논밭과 나루터 위에는 놓지 않고, 놀이판은 그 놀이꾼 바로 옆에 (전에는 나루터 길목이나 논 한가운데에 놓이기도 했음)
      const soft = c => (map.pk && map.kv && map.pk[Math.floor((c.y - 4) / TS) * W + Math.floor(c.x / TS)] > 11) || (map.gates || []).some(g => g.zone && Math.hypot(g.zone.x - c.x, g.zone.y - c.y) < 300), dry = cand.filter(c => !soft(c)), side = def => { const m = def.still && def.fest && all.find(n => n.def && n.def.fest === def.fest && !n.still); if (!m) return null; let best = null, top = 400; for (const c of dry) { const d = Math.hypot(c.x - m.x, c.y - m.y); if (d > 84 && d < top && all.every(n => n === m || Math.hypot(n.x - c.x, n.y - c.y) > 84) && doors.every(q => Math.hypot(q[0] - c.x, q[1] - c.y) > 90)) { top = d; best = c; } } return best; };
      defs.forEach((def, i) => { const gap = 150 + (i % 2) * 40, p = side(def) || def.hid && cand.slice().reverse().find(c => all.every(n => Math.hypot(n.x - c.x, n.y - c.y) > 110) && doors.every(d => Math.hypot(d[0] - c.x, d[1] - c.y) > 90) && gates.every(g => Math.hypot(g.x - c.x, g.y - c.y) > 200)) || wide && far(def) || (def.fest || def.still ? dry : cand).find(c => all.every(n => Math.hypot(n.x - c.x, n.y - c.y) > (n.stall || n.chest ? gap : 110)) && doors.every(d => Math.hypot(d[0] - c.x, d[1] - c.y) > 90) && gates.every(g => Math.hypot(g.x - c.x, g.y - c.y) > 130) && Math.hypot(c.x - shop.x, c.y - shop.y) > 150 + i * 60) || def.key === 'sjt' && lone() || def.fest && dry.find(c => all.every(n => Math.hypot(n.x - c.x, n.y - c.y) > 72) && doors.every(d => Math.hypot(d[0] - c.x, d[1] - c.y) > 76)); if (!p) return; const n = { key: 'wk' + i, def, worker: true, x: p.x, y: p.y, hx: p.x, hy: p.y, face: i % 2 ? -1 : 1, ph: i * 1.7, wt: 1 + i * 0.7, vx: 0, vy: 0, walker: true, range: 34, spd: 20 }; if (def.still) Object.assign(n, { still: true, range: 0, spd: 0, face: 1 }); if (def.key) Object.assign(n, { key: def.key, smith: true, worker: false, walker: false }); all.push(n); G.npcs.push(n); });
    }
    /* ---------- 사냥터: 지나가는 보부상 ---------- */
    const okField = () => !!(G.map && !G.room && !G.duel && !G.dead && G.map.M.kind === 'field' && !G.map.M.boss && !G.map.M.ship && !X.sync());
    function meet(p) {
      if (!p || !okField() || G.npcs.some(n => n.key === 'ped') || G.mons.some(m => m.rd === 'ped' && !m.dead)) return; const at = X.roadSpot(200, 560); if (!at) return;
      const V = VL.BY[p.home], def = defOf(PED, V, ['먼 길을 가는 중이오. 비켜 주시오.']); def.name = `${V.name} ${def.name}`; def.nearSay = `${jo(nm(p.k), '을', '를')} 지고 ${ro(V.name)} 가는 길이오`;
      G.npcs.push({ key: 'ped', def, smith: true, ped: p, x: at.x, y: at.y, face: 1, ph: 1, h: 60 });
    }
    const row = (ic, a, b, c) => `<li class="rg-row">${ic}<span class="grow"><span class="nm">${a}</span><span class="ds">${b}</span></span>${c || ''}</li>`;
    const gu = window.GoRPGGuildUI.engine(X, { okField, row, tf: () => tf.crowd() }); const tf = window.GoRPGTownsfolk.engine(Object.assign(Object.create(X), { wxAt: V => gu.lf.wxAt(V), alarm: V => gu.rf.alarm(V), hurt: V => gu.rf.down(V), town: M => (M.geo || M.sid ? KR.near(M) : 0) || 'v' + ((M.region || 0) + 1) }));   // 마을에서 살아가는 사람들 (townsfolk.js)
    gu.dd.put = L => place(G.map, L);   // 창에서 시작한 공사와 잔치를 바로 세움 (deed.js)
      // 상단 마차 · 요괴 기세 · 주민과 나라 (guildui.js)
    function enter(M) {
      gu.enter(M); const id = ++run, map = G.map; stay = 0; if (M.kind === 'village') { MK.stale(); const go = () => { if (id !== run || G.map !== map || !G.npcs.length) return; if (!map.objs) { setTimeout(go, 300); return; } X.gearPlace(map); place(map, folkDefs(M, MK.state(M)).concat(gu.workDefs(M, MK.state(M)))); gu.al.settle(map, M); tf.enter(map, M); gu.rf.settle(map, M); gu.al.note(M); gu.md.enter(M, MK.state(M)); gu.ld.town(M); }; Promise.all([MK.load(M).catch(() => {}), window.GoRPGGuildUI.load()]).then(go); VL.peds().catch(() => {}); return; }
      if (M.kind === 'field') VL.peds().then(() => { if (id === run && G.map === map) meet(VL.pedAt(M.id)); }).catch(() => {});
    }
    function tick(dt) {
      tf.tick(dt); gu.tick(dt); if (!okField()) return; if ((stay += dt) > 60) { stay = 0; const map = G.map; VL.peds().then(() => { if (G.map === map) meet(VL.pedAt(map.M.id)); }).catch(() => {}); }
      const n = G.npcs.find(q => q.key === 'ped'); if (n && n.ped.at <= Date.now()) G.npcs = G.npcs.filter(q => q !== n);
      const m = G.mons.find(q => q.rd === 'ped' && !q.dead); if (m) gu.guarded(m); if (m && (m.t -= dt) <= 0) { m.dead = true; m.noRespawn = true; gu.dismiss(m); X.say('보부상이 짐을 지고 달아났어요', 3); }
    }
    function attack() {
      const n = G.npcs.find(q => q.key === 'ped'); if (!n || !okField()) return; G.npcs = G.npcs.filter(q => q !== n); const m = X.mk(Object.assign({}, G.map.M.mon, { name: n.def.name, kind: 'aggro' }), G.map.M.rec);
      Object.assign(m, { rd: 'ped', ped: n.ped, nd: { def: n.def, ph: 1 }, x: n.x, y: n.y, hx: n.x, hy: n.y, noRespawn: true, gold: 0, exp: 0, el: null, t: 100, aggro: true, spr: Object.assign({}, m.spr, { w: 52, h: 62, wait: false }) }); m.max = m.hp = Math.round(D.F.monHp(G.map.M.rec) * 6); m.atk = Math.round(m.atk * 1.2);
      G.mons.push(m); gu.guards(m, n.ped, natI(VL.BY[n.ped.home])); gu.guarded(m); X.say('보부상의 호위무사가 달려왔어요!', 3);
    }
    async function robbed(m) {
      const p = m.ped, V = VL.BY[p.home]; let r; try { r = await VL.rob(p.home); } catch (e) { X.say((e && e.message) || '짐을 빼앗지 못했어요', 3); return; }
      if (!r.k) { X.say('짐이 이미 비어 있어요', 3); return; }
      r.n = X.loot(r.n); const got = X.item('m_' + r.k, r.n); X.float(G.px, G.py - 80, got ? `${nm(r.k)} +${F(r.n)}` : '가방이 가득 찼어요', '#FFE45C', true); gu.al.addFond(p.home, -window.GoRPGStanding.CFG.ROB); X.dirty();
      if (r.ban) { G.title = { t: 0, text: `${V.name} 출입 금지`, sub: `보부상을 ${r.cnt}번 공격해 이장이 문을 막았어요` }; }
      X.say(r.ban ? `${V.name} 이장이 ${left(r.ban)} 동안 출입을 막았어요` : `${got ? `${nm(r.k)} ${F(r.n)}개를 빼앗았어요` : '가방이 가득 차서 짐을 챙기지 못했어요'} · ${V.name} 이장의 경고 ${r.cnt}/${VL.CFG.ROB_BAN}`, 4.5);
    }
    const kill = m => { if (m.rd !== 'ped') return gu.kill(m); if (!m.dead) { m.dead = true; m.hp = 0; m.noRespawn = true; X.Fx.burst(m.x, m.y - 30, 18, X.Fx.pal('earth')); gu.dismiss(m); robbed(m); } return true; };
    function drawMon(c, m, now) {
      if (m.rd !== 'ped') return gu.drawMon(c, m, now); m.nd.x = m.x; m.nd.y = m.y; m.nd.face = G.px > m.x ? 1 : -1; m.nd.moving = m.aggro; m.nd.walk = now / 1000; if (m.flash > 0) { c.save(); c.filter = 'brightness(1.8)'; } X.drawArmy(c, m.nd, now); if (m.flash > 0) c.restore();
      const y = m.y - 92, k = Math.max(0, m.hp / m.max); c.fillStyle = '#1D2340'; c.fillRect(m.x - 28, y, 56, 9); c.fillStyle = '#FF5A5A'; c.fillRect(m.x - 26, y + 2, 52 * k, 5); return true;
    }
    /* ---------- 창 ---------- */
    function pedHtml() {
      const n = G.npcs.find(q => q.key === 'ped'); if (!n) return X.head('보부상', '이미 떠났어요'); const p = n.ped, V = VL.BY[p.home], W = VL.W(), cnt = W.cnt[p.home] || 0;
      return X.head(n.def.name, `${vName(p.src)}에서 물건을 구해 ${ro(V.name)} 가는 길`) + `<ul class="rg-list">${row(X.icon('m_' + p.k), `${nm(p.k)} ×${F(p.n)}`, `${V.name}에 모자란 물건 · 보통 값 ${F(p.n * VL.PRICE[p.k])} G · 닿을 때까지 ${left(p.at)}`)}</ul>
        <p class="sub"><b style="color:#FFB36B">Lv.${gu.guardLv(0)} 호위무사</b>가 보부상을 지켜요. 쓰러뜨리고 보부상을 이기면 짐을 얻어요. 하지만 같은 마을의 보부상을 <b>${VL.CFG.ROB_BAN}번</b> 공격하면 그 마을 이장이 <b>${VL.CFG.BAN}시간 동안 출입을 막아요</b>.</p>
        <p class="sub"><b style="color:${cnt ? '#FFB36B' : '#7CF0A0'}">${V.name} 이장의 경고 ${cnt}/${VL.CFG.ROB_BAN}</b></p>
        <div class="rg-tabs" style="gap:10px;margin-top:12px"><button type="button" class="rg-mini warn" style="min-width:120px;padding:10px 16px;font-size:15px" data-pedhit>공격</button><button type="button" class="rg-mini ghost" style="min-width:120px;padding:10px 16px;font-size:15px" data-x>취소</button></div>`;
    }
    function banHtml(a) {
      const V = VL.BY[a.id], g = VL.fineOf(a.id), out = a.pass ? Object.values(VL.roads()[a.id] || {}).map(r => r[0]).filter(id => id && id !== S().map && !X.block(id)) : [];
      return X.head(`${V.name} 출입 금지`, `이 마을 보부상을 여러 번 공격해 이장이 문을 막았어요 · ${left(VL.W().ban[a.id] || 0)} 뒤에 풀려요`) + `<div class="rg-sellall"><span>벌금 <b>${F(g)} G</b>를 내면 바로 들어갈 수 있어요. 벌금은 마을 금고로 가요.</span><button type="button" class="rg-mini" data-banfine="${a.id}" ${S().gold >= g && !busy ? '' : 'disabled'}>${S().gold >= g ? '벌금 내기' : '골드 부족'}</button></div>` + (out.length ? `<p class="sub">마을에 들르지 않고 둘레 길로 지나갈 수도 있어요.</p><div class="rg-tabs" style="flex-wrap:wrap;gap:8px">${out.map(id => `<button type="button" class="rg-mini ghost" data-banpass="${a.id}|${id}">${VL.BY[id].name} 쪽으로</button>`).join('')}</div>` : '');
    }
    const NEWS = {
      i: q => [`보부상이 ${vName(q[4])}에서 ${nm(q[2])} ${F(q[3])}개를 구해 왔어요`, q[5] ? `이장이 세금 ${F(q[5])} G를 걷었어요` : ''], b: q => [`보부상이 도적을 만나 ${nm(q[2])} ${F(q[3])}개를 잃었어요`, ''], r: q => [`누군가 보부상을 습격해 ${nm(q[2])} ${F(q[3])}개를 빼앗았어요`, ''],
      u: q => [`이장이 ${jo(facN(q[2]), '을', '를')} ${q[3]}단계로 올렸어요`, ''], d: q => [`돌볼 돈이 모자라 ${jo(facN(q[2]), '이', '가')} ${q[3]}단계로 내려갔어요`, ''], x: q => [`벌금 ${F(q[2])} G를 받고 문을 다시 열었어요`, '']
    }, facN = f => (VL.FAC.find(x => x[0] === f) || [0, '시설'])[1];
    function chiefHtml(V) {
      const st = MK.state(V); if (!st) return '<ul class="rg-list"><li class="rg-row">마을 장부를 펴고 있어요…</li></ul>'; const s = st.s, C = VL.CFG;
      const ef = { w: l => `채집물 재고 +${Math.round(C.WORK * 100 * l)}%`, m: l => `보부상의 짐 +${Math.round(C.MARKET * 100 * l)}%`, g: l => `도적을 만날 확률 ${Math.round((C.BANDIT - C.GUARD * l) * 100)}%`, f: l => `강화 비용 −${Math.round(C.FORGE * 100 * l)}%` };
      const lack = VL.KEYS.map(k => [k, MK.stock(V, k) / MK.need(V, k)]).filter(x => x[1] < 0.8).sort((a, b) => a[1] - b[1]).slice(0, 4), p = st.ped;
      let h = `<div class="rg-sellall"><span>이 마을은 <b>${VL.mind(V, s)[1]}</b>이 돌봐요 · 금고 <b>${F(s.gold)} G</b> · 지금까지 걷은 세금 ${F(s.tax)} G</span></div>
        <p class="sub">이장은 장터와 보부상, 상단, 물건을 사고파는 모두에게서 세금을 걷어요. 그 돈으로 곡식을 사고, 요괴를 토벌하고, 시설을 올려요. 15~28%는 나라에 내요.</p>`;
      h += gu.mi.townHtml(V) + gu.rf.townHtml(V) + gu.townOrder(V, s) + gu.pp.reliefHtml(V, s) + gu.popHtml(V) + gu.lf.folkHtml(V, s) + window.GoRPGKin.html(V, window.GoRPGTownsfolk.people(V, window.GoRPGTownsfolk.CFG.N[window.GoRPGTownsfolk.sizeOf(V)]), gu.al.tw(), row) + `<h4>시설</h4><ul class="rg-list">${VL.facs(V).map(([f, n, d]) => row(`<b style="flex:none;width:44px;text-align:center;font-size:20px;color:#FFD23F">${s[f]}</b>`, `${n} ${s[f]}단계 <small style="color:#9AE6FF;white-space:nowrap">${ef[f](s[f])}</small>`, `${d} · ${s[f] < C.MAXLV ? `다음 단계 ${F(VL.cost(V, s[f]))} G` : '가장 높은 단계'}`)).join('')}</ul>`;
      h += `<h4>모자란 물건</h4><p class="sub">${lack.length ? lack.map(([k, r]) => `<b style="color:#FFB36B">${nm(k)}</b> ${Math.round(r * 100)}%`).join(' · ') + ' (기준과 견준 재고). 가져다 팔면 비싸게 사 줘요.' : '모자란 물건이 없어요. 물건 값이 안정됐어요.'}</p>`;
      h += `<h4>보부상</h4><p class="sub">${p && p.st === 'g' && p.at > Date.now() ? `${vName(p.u)}에서 <b>${nm(p.k)} ${F(p.n)}개</b>를 지고 오는 중 · ${left(p.at)} 뒤에 닿아요` : VL.near(V.id).length ? '마을에서 다음 길을 준비하고 있어요' : '작은 마을이라 보부상이 따로 없어요'}</p>`;
      const N = (st.news || []).filter(q => NEWS[q[1]]).slice(0, 8); return h + `<h4>마을 소식</h4><ul class="rg-list">${N.length ? N.map(q => { const [a, b] = NEWS[q[1]](q); return `<li class="rg-row"><span class="grow"><span class="nm">${a}</span><span class="ds">${ago(q[0])}${b ? ` · ${b}` : ''}</span></span></li>`; }).join('') : '<li class="rg-row">아직 소식이 없어요</li>'}</ul>`;
    }
    function click(d) {   // true = 여기서 처리함
      if ('pedhit' in d) { X.close(); attack(); return true; }
      if (d.banfine) { const id = d.banfine, g = VL.fineOf(id); if (busy || !g || S().gold < g) return true; busy = true; VL.fine(id).then(r => { const n = r.g || 0; S().gold = Math.max(0, S().gold - n); X.dirty(); X.close(); X.go(id); X.say(`벌금 ${F(n)} G를 내고 들어왔어요`, 3); }).catch(e => X.say((e && e.message) || '벌금을 내지 못했어요', 3)).then(() => { busy = false; }); return true; }
      if (d.banpass) { const [v, to] = d.banpass.split('|'); X.close(); X.go(to, { from: v }); return true; }
      return gu.click(d);
    }
    Object.assign(NEWS, gu.FN);
    /* ---------- 마을 재고로 정해지는 값 ---------- */
    const tierL = V => CR.GEAR[Math.min(8, KR.tier(V))], potL = ri => D.POTIONS.filter(p => p.open <= ri && CR.potion(p.id)).flatMap(p => CR.potion(p.id).map(x => x[0])), gearL = V => { const T = tierL(V); return [T.main, T.main, T.sub].concat(Object.values(CR.SLOT)); }, forgeL = V => { const T = tierL(V); return ['iron', 'stone', T.main, T.sub]; };
    // 장비 재료는 어느 마을에서나 조금씩 모자란 편이라 1.12 를 곱해 가운데 값이 보통 값이 되게 함
    const on = V => V.kind === 'village' && MK.ready(V), rate0 = (V, w) => (on(V) ? MK.byStock((w === 'gear' ? 1.12 : 1) * MK.plenty(V, w === 'potion' ? potL(Math.min(8, KR.tier(V))) : w === 'gear' ? gearL(V) : forgeL(V)), 0.8, 1.3) * (w === 'forge' ? 1 - VL.CFG.FORGE * MK.state(V).s.f : 1) : 1), rate = (V, w) => rate0(V, w) * (V.kind === 'village' ? gu.mul(V) : 1);
    const low = (V, L, m) => (on(V) ? L.filter((k, i) => L.indexOf(k) === i && MK.stock(V, k) / MK.need(V, k) < m) : []);
    const potOut = (V, id) => (/^(hp|mp)[1-3]$/.test(id) || !CR.potion(id) ? [] : gu.noShop(V) ? ['@'] : low(V, CR.potion(id).map(x => x[0]), 0.5));   // 작은 물약은 늘 팔고, 좋은 물약은 재료가 절반도 없으면 다 팔림
    const gearOut = (V, g) => (gu.noShop(V) ? ['@'] : g < 2 ? [] : low(V, [tierL(V).main, tierL(V).sub], g === 2 ? 0.6 : 0.8));   // 희귀는 60%, 영웅은 80% 넘게 재료가 있어야 만들어 둠
    function tag(V, w) {
      if (!on(V)) return '<p class="sub">마을 재고를 보고 있어요…</p>'; const r = rate0(V, w), p = Math.round((r - 1) * 100), N = { potion: ['포션 값', potL(Math.min(8, KR.tier(V)))], gear: ['장비 값', gearL(V)], forge: ['강화 비용', forgeL(V)] }[w], L = N[1].filter((k, i) => N[1].indexOf(k) === i).sort((a, b) => MK.stock(V, a) / MK.need(V, a) - MK.stock(V, b) / MK.need(V, b)), k = p > 0 ? L[0] : L[L.length - 1];
      return `<p class="sub"><b style="color:${p > 0 ? '#FFB36B' : '#7CF0A0'}">${N[0]}이 ${p ? `보통보다 ${Math.abs(p)}% ${p > 0 ? '비싸요' : '싸요'}` : '보통이에요'}</b> · ${p ? `재료인 ${jo(nm(k), '이', '가')} 잡화점에 ${p > 0 ? '모자라요' : '넉넉해요'}` : '재료가 알맞게 있어요'}${w === 'forge' && MK.state(V).s.f ? ` · 대장간 ${MK.state(V).s.f}단계 −${Math.round(VL.CFG.FORGE * 100 * MK.state(V).s.f)}%` : ''}</p>` + gu.why(V);
    }
    const need = V => { if (V.kind === 'village' && (!MK.ready(V) || MK.age() > 20000)) X.load(V); };
    // 막힌 마을이면 창을 띄우고 true. pass = 길로 걸어온 때 (둘레 길로 지나갈 수 있음)
    function gate(id, pass) { if (!VL.banned(id)) return false; X.open('ban', { id, pass: !!pass }); return true; }
    const town = id => { if (!VL.banned(id)) return id; const e = VL.near(id).find(q => S().visited.includes(q[0]) && !VL.banned(q[0])); return e ? e[0] : ['v1', 'v2', 'v3'].find(v => VL.BY[v] && !VL.banned(v)) || id; };
    return { gu, tf, deedHtml: V => gu.dd.html(V), rivalHtml: V => gu.rv.html('C', V.id), meHtml: gu.meHtml, al: gu.al, hunted: gu.hunted, cartHtml: gu.cartHtml, worldHtml: gu.worldHtml, castleHtml: gu.castleHtml, feastHtml: gu.feastHtml, askHtml: gu.askHtml, sectHtml: gu.sectHtml, bonus: gu.bonus, siegeHtml: gu.siegeHtml, relHtml: gu.relHtml, list: (L, now) => { gu.rf.list(L, now); gu.ld.list(L); }, drawCart: gu.drawCart, lf: gu.lf, noMat: V => V.kind === 'village' && gu.noMat(V), why: gu.why, enter, tick, kill, drawMon, attack, meet, pedHtml, banHtml, chiefHtml, click, rate, tag, need, gate, town, potOut, gearOut, folkDefs, jobOf: (k, V) => JOB[JOBOF[k]] && JOB[JOBOF[k]].name[natI(V)] };
  }
  window.GoRPGVillageUI = { JOB, JOBOF, engine, jo };
})();
