/* =========================================================
 * skillcom RPG — 채집물로 물약·장비 만들기 (선생님 2026-12-27 "채집물 제작은 계속하고 부직업은 나중에")
 *  market.js 다음에 부를 것 · 화면과 누르기는 game.js (약방 「만들기」 · 대장간 「장비 만들기」)
 *
 *  POT  : 물약 id → [[채집물, 개수], …] · 한 번에 POT_N 개가 나옴 · 그 마을 약방이 파는 종류만 만들 수 있음
 *  GEAR : 장비 단계(0~8)마다 { main 주재료, sub 둘째 재료, rare 귀한 재료 } · 종류마다 하나 더(SLOT)
 *         등급(일반·고급·희귀·영웅)마다 개수(NUM) · 희귀는 귀한 재료, 영웅은 요괴의 정수까지
 *  FEE  : 장비 상인 값에 곱하는 수공비. 옵션이 붙는 방식은 장비 상인과 똑같음 (전설은 만들 수 없음)
 *  ※ 값을 고칠 때: 물약 재료 값의 합은 산 값(POT_N 개)의 64% 보다 커야 함. 그보다 싸면 시장에서 재료를 사서 만든 물약을 되팔아 골드를 불릴 수 있음
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS;
  const POT_N = 3, FEE = 0.45;
  const POT = {
    hp1: [['mugwort', 2], ['jelly', 2]], hp3: [['herbs', 4], ['jelly', 4]], hp5: [['herbs', 5], ['vine', 6]], hp7: [['herbs', 8], ['lotus', 8]], hp9: [['tea', 8], ['herbs', 8]],
    mp1: [['petal', 2], ['bamboo', 1]], mp3: [['petal', 4], ['lotus', 6]], mp5: [['lotus', 6], ['dust', 4]], mp7: [['tea', 6], ['dust', 5]], mp9: [['tea', 9], ['dust', 6]]
  };
  const GEAR = [
    { main: 'hide', sub: 'bamboo', rare: 'silver', k: 0.3 },   // 가죽 (k = 개수에 곱함: 값싼 첫 장비는 재료도 조금)
    { main: 'copper', sub: 'wood', rare: 'silver', k: 0.5 },   // 청동
    { main: 'wood', sub: 'resin', rare: 'honey' },          // 이끼 나무
    { main: 'iron', sub: 'stone', rare: 'glass' },          // 철
    { main: 'iron', sub: 'powder', rare: 'jade' },          // 강철
    { main: 'ice', sub: 'silver', rare: 'snowflower' },     // 얼음 수정
    { main: 'crystal', sub: 'silver', rare: 'gold' },       // 자수정
    { main: 'feather', sub: 'copper', rare: 'jade' },       // 하늘 깃털
    { main: 'lava', sub: 'sulfur', rare: 'obsidian' }       // 불꽃 용
  ];
  const SLOT = { sw: 'fang', st: 'dust', hm: 'horn', ar: 'hide', bt: 'cotton', cp: 'cloth', bl: 'vine', nk: 'pearl', rg: 'coin' };
  const NUM = [{ main: 6, sub: 4, slot: 2 }, { main: 10, sub: 7, slot: 4 }, { main: 18, sub: 12, slot: 7, rare: 1 }, { main: 30, sub: 20, slot: 12, rare: 3, core: 2 }];
  const potion = id => POT[id] || null;
  // 장비 id (예: 'sw5' · 정예 'sw9r') + 등급 0~3 → 재료 목록. 정예(일본·중국)는 비단이 더 듦
  function gear(b, g) {
    const m = /^([a-z]{2})(\d+)(r?)$/.exec(b), T = m && GEAR[+m[2] - 1], N = NUM[g]; if (!T || !SLOT[m[1]] || !N || !ITEMS[b]) return null;
    const L = [[T.main, N.main], [T.sub, N.sub], [SLOT[m[1]], N.slot]];
    if (m[3]) L.push(['silk', N.slot]); if (N.rare) L.push([T.rare, N.rare]); if (N.core) L.push(['core', N.core]);
    const out = []; L.forEach(([k, n]) => { const e = out.find(x => x[0] === k); if (e) e[1] += n; else out.push([k, n]); });
    out.forEach(e => { e[1] = Math.max(1, Math.round(e[1] * (T.k || 1))); });   // 같은 재료가 두 번 나오면 한 줄로 (가죽 갑옷)
    return out;
  }
  // 가진 재료로 몇 번 만들 수 있나
  const times = (L, count) => Math.min(...L.map(([k, n]) => Math.floor(count('m_' + k) / n)));
  const need = (L, t) => L.map(([k, n]) => [k, n * t]);
  // 이 채집물이 쓰이는 곳 (채집물 설명 글)
  const usedIn = k => { const out = []; if (Object.values(POT).some(L => L.some(x => x[0] === k))) out.push('물약'); if (k === 'core' || k === 'silk' || Object.values(SLOT).includes(k) || GEAR.some(T => T.main === k || T.sub === k || T.rare === k)) out.push('장비'); return out; };
  window.GoRPGMat.LIST.forEach(([k]) => { const u = usedIn(k), it = ITEMS['m_' + k]; if (u.length) it.desc += ` · ${u.join('과 ')} 재료`; });
  window.GoRPGCraft = { POT_N, FEE, POT, GEAR, SLOT, NUM, potion, gear, times, need, usedIn };
})();
