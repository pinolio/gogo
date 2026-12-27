/* skillcom RPG — 조선·중국·일본 갑옷과 투구 (선생님 2026-12-27 20:27 "청나라, 조선, 일본 관련된 갑옷이랑 투구 등등을 더 만들자. 사람들이 다양하게 입을수 있게")
   12벌 × 투구·갑옷·신발 = 36개. 저마다 입은 모습(avatar/gear 의 hv_·ar·arb·bt·btf·btb + 이름)과 ★ 효과가 있음.
   얻는 곳: 조선 = 한반도 사냥터 · 중국 = 중국과 한반도 북쪽 · 일본 = 일본과 왜군·해적이 나오는 곳 · 마을 장비 상인(전설은 빼고)
   단계가 낮은 옷도 끝까지 입을 수 있게 Lv.81 단계의 '명장의 …' 를 함께 둠 (사냥터 권장 Lv.81부터 · 일본·중국 장비 상인) */
(() => {
  'use strict';
  const D = window.GoRPGData, UQ = window.GoRPGUniq, ITEMS = D.ITEMS;
  const NAT = { kr: '조선', cn: '중국', jp: '일본' }, PART = { hm: 'helmet', ar: 'armor', bt: 'boots' };
  // [이름표(입은 모습), 나라, 단계, 정예, 빛깔, [투구 이름, 효과, 설명], [갑옷 …], [신발 …]]
  const SETS = [
    ['k1', 'kr', 0, 0, '#7FA8E8', ['포졸의 벙거지', [['exp', 8]], '고을을 지키던 포졸이 쓰던 모자. 붉은 술이 달려 있어요.'], ['포졸의 군복', [['farGuard', 8]], '흰 저고리 위에 남색 쾌자를 겹쳐 입은 군복.'], ['포졸의 검은 신', [['move', 8]], '밤새 고을을 돌아도 발이 편한 검은 신.']],
    ['j1', 'jp', 1, 0, '#8FA0C8', ['아시가루의 진가사', [['farGuard', 10]], '일본의 보병 아시가루가 쓰던 삿갓 모양 쇠모자.'], ['아시가루의 판갑', [['near', 10]], '옻칠한 쇠판 하나로 가슴을 가리는 가벼운 갑옷.'], ['아시가루의 짚신', [['killSpd', 18, { sec: 3 }]], '무명 각반에 쇠 조각을 덧댄 보병의 신.']],
    ['c1', 'cn', 2, 0, '#E08070', ['명나라 보졸의 철모', [['hpUp', 6]], '챙이 넓어 화살비를 막아 주던 명나라 군사의 쇠모자.'], ['명나라 보졸의 면갑', [['block', 8]], '솜을 두껍게 누비고 쇠 징을 박은 붉은 갑옷.'], ['명나라 보졸의 가죽신', [['moveHeal', 0.8]], '먼 길을 걸어 온 군사의 튼튼한 가죽신.']],
    ['k2', 'kr', 3, 1, '#C0C8D8', ['간주형 투구', [['critDmg', 12]], '정수리에 긴 기둥을 세운 조선 앞 시기의 투구.'], ['철 찰갑', [['lowGuard', 20]], '작은 쇠 비늘을 붉은 끈으로 하나하나 엮은 갑옷.'], ['찰갑 군화', [['near', 12]], '쇠 비늘을 덧대어 발등까지 지키는 군화.']],
    ['j2', 'jp', 4, 1, '#D8B860', ['초승달 투구', [['critDmg', 15]], '이마에 금빛 초승달을 세운 검은 투구.'], ['검은 구족 갑옷', [['counter', 18, { sec: 2 }]], '쇠판을 남색 끈으로 엮은 일본 무사의 갑옷.'], ['검은 구족 정강이받이', [['dashCd', 15]], '옻칠한 쇠로 정강이를 감싼 무사의 신.']],
    ['c2', 'cn', 5, 1, '#6F90F0', ['팔기군의 투구', [['far', 14]], '여덟 깃발 군대, 청나라 팔기군의 남색 투구.'], ['팔기군의 정갑', [['resAll', 8]], '비단 속에 쇠 조각을 대고 놋쇠 못을 줄지어 박은 갑옷.'], ['팔기군의 장화', [['basicSpd', 10]], '말을 타고 초원을 달리던 군사의 장화.']],
    ['k3', 'kr', 6, 1, '#F06A5A', ['붉은 두정 투구', [['bossGuard', 10]], '붉은 드림에 검은 털을 두른 조선 장수의 투구.'], ['붉은 두정갑', [['runGuard', 12]], '붉은 천 속에 쇠 조각을 대고 놋쇠 못을 박은 조선의 대표 갑옷.'], ['두정 군화', [['exec', 14]], '놋쇠 못이 반짝이는 조선 장수의 군화.']],
    ['j3', 'jp', 7, 1, '#FF7A5A', ['사슴뿔 투구', [['giant', 16]], '커다란 사슴뿔을 세워 멀리서도 눈에 띄는 붉은 투구.'], ['붉은 구족 갑옷', [['rage', 4, { max: 5 }]], '온통 붉게 칠해 용맹함을 뽐내던 갑옷.'], ['붉은 구족 정강이받이', [['dashCd', 20]], '붉은 옻칠을 한 정강이받이와 검은 신.']],
    ['c3', 'cn', 8, 1, '#E8E0B0', ['봉황 날개 투구', [['boss', 14]], '양옆에 금빛 봉황 날개를 단 명나라 장수의 투구.'], ['산문갑', [['thorn', 80], ['block', 6]], '뫼 산(山) 자 모양 쇠 조각을 맞물려 짠 갑옷.'], ['산문갑 군화', [['stillSh', 10, { sec: 2, cd: 8 }]], '사자 얼굴 장식을 단 명나라 장수의 군화.']],
    ['k4', 'kr', 9, 1, '#FFD23F', ['대장군의 용봉 투구', [['boss', 18]], '금빛 용과 봉황을 새긴 조선 대장군의 투구.'], ['황금 두정갑', [['lowGuard', 25], ['hpUp', 10]], '금빛 비늘과 붉은 비단으로 지은 조선 대장군의 갑옷.'], ['대장군의 군화', [['killCd', 0.8], ['spdUp', 5]], '백만 군사의 앞에 서던 대장군의 군화.']],
    ['c4', 'cn', 9, 1, '#FFC93A', ['황제의 대열 투구', [['goldUp', 15], ['exp', 10]], '청나라 황제가 군사를 둘러볼 때 쓰던 투구.'], ['황제의 대열갑', [['resAll', 10], ['manaSh', 15]], '노란 비단에 용을 수놓은 청나라 황제의 갑옷.'], ['황제의 비단 장화', [['castSpd', 20, { sec: 2 }], ['mpKill', 2]], '용이 구름을 타고 노는 노란 비단 장화.']],
    ['j4', 'jp', 9, 1, '#9FE0FF', ['금뿔 대갑옷 투구', [['critDmg', 25]], '금빛 두 뿔을 높이 세운 옛 무사 대장의 투구.'], ['오요로이 대갑옷', [['ward', 15]], '흰 끈과 하늘색 끈으로 엮은 가장 크고 화려한 일본 갑옷.'], ['대갑옷 정강이받이', [['move', 14], ['critDmg', 8]], '금 장식을 단 무사 대장의 정강이받이.']]
  ];
  const ART = new Set(SETS.map(s => s[0])), BASE = [], ALL = [];
  const add = (id, sid, t, rare, name, fx, desc, col, w, nat, art) => {
    const B = ITEMS[sid + (t + 1) + (rare && t < 9 ? 'r' : '')], st = {};
    Object.keys(B.st).forEach(k => { st[k] = k === 'spd' ? B.st[k] : Math.round(B.st[k] * (t < 9 ? 1.08 : 1)); });   // 능력치는 고유 장비와 같은 셈
    ITEMS[id] = { id, slot: PART[sid], name, tier: t, rare: !!rare, legend: t === 9, req: B.req, st, price: Math.round(B.price * 1.5), uq: fx, desc, uqCol: col, worn: w, nat, art };
    ALL.push(id);
  };
  SETS.forEach(([w, nat, t, rare, col, ...P]) => ['hm', 'ar', 'bt'].forEach((sid, i) => {
    const [name, fx, desc] = P[i], id = 'n' + w + sid; add(id, sid, t, rare, name, fx, desc, col, w, nat, id); BASE.push(id);
    if (t < 8) add(id + 'r', sid, 8, 1, '명장의 ' + name, fx, desc + ' 이름난 장인이 다시 지어 훨씬 튼튼해요.', col, w, nat, id);
  }));
  D.UNIQ.push(...BASE);   // 장비 도감 (명장의 것은 같은 그림이라 도감에는 한 번만)

  /* 이 지도에서 나오는 나라: 일본·중국 지도는 그 나라 것만, 한반도는 조선 + 북쪽은 중국 + 왜군·해적이 나오는 곳은 일본 */
  const NORTH = 39, WAE = /왜군|해적|왜구|닌자/;
  function natsOf(M) {
    if (!M) return ['kr']; if (M.nat) return NAT[M.nat] ? [M.nat] : ['kr']; const L = ['kr'];
    if (M.geo && M.geo[1] >= NORTH) L.push('cn');
    if ([M.mon, M.mon2].some(m => m && WAE.test(m.name || '')) || (M.kind === 'village' && M.geo && M.geo[1] < 35.6 && M.geo[0] > 127.5)) L.push('jp');
    return L;
  }
  const RATE = { mob: 0.12, boss: 0.2, legend: 0.25 }, base0 = UQ.pickBase;
  let here = () => null;   // 지금 있는 지도 (game.js 가 넣어 줌)
  UQ.pickBase = (t, rare, boss, s, rnd) => {
    const r = rnd || Math.random;
    if (r() < (t >= 9 ? RATE.legend : boss ? RATE.boss : RATE.mob)) {
      const N = natsOf(here()), L = ALL.filter(id => { const it = ITEMS[id]; return N.includes(it.nat) && it.tier === t && (t >= 9 || it.rare === !!rare); });
      if (L.length) return L[Math.floor(r() * L.length)];
    }
    return base0(t, rare, boss, s, rnd);
  };
  /* 마을 장비 상인이 더 파는 것 (전설은 안 팜): 일본·중국 = 그 나라 명장의 것과 8단계 · 한반도 = 마을 단계에 맞는 나라별 가장 높은 한 벌 */
  function shop(V, tier) {
    const out = [], t = Math.min(8, tier);
    natsOf(V).forEach(n => {
      if (V.nat) { out.push(...ALL.filter(id => ITEMS[id].nat === n && ITEMS[id].tier === 8)); return; }
      const S = SETS.filter(q => q[1] === n && q[2] <= t).sort((a, b) => b[2] - a[2])[0]; if (S) out.push(...['hm', 'ar', 'bt'].map(s => 'n' + S[0] + s));
    });
    return out;
  }
  const where = it => it.legend ? { kr: '한반도 사냥터와 던전', cn: '중국 사냥터', jp: '일본 사냥터' }[it.nat] : { kr: '한반도 사냥터 · 마을 장비 상인', cn: '중국과 한반도 북쪽 사냥터 · 장비 상인', jp: '일본과 왜군·해적이 나오는 사냥터 · 장비 상인' }[it.nat];
  window.GoRPGNatGear = { SETS, NAT, ART, BASE, ALL, natsOf, shop, where, setHere: f => { here = f; } };
})();
