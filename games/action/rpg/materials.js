/* =========================================================
 * skillcom RPG — 채집물 (선생님 2026-12-27)
 *  몬스터가 자기 특성에 맞는 재료를 떨어뜨림 → 가방 한 칸에 몇 개든 겹쳐 쌓임 → 잡화상에서 팖
 *  이 채집물로 물약과 장비를 만듦 = craft.js (id 'm_…' 는 저장에 들어가므로 바꾸거나 지우지 말 것)
 *
 *  LIST  : [id, 이름, 파는 값(G · 12/27 선생님 '조금 낮추자' → 처음 값의 80%), 누가 떨어뜨리나]  · 그림 = img/mat/<id>.webp
 *  RULE  : [몬스터 이름 찾기, 흔한 채집물, 드문 채집물]  · 위에서부터 먼저 맞는 줄을 씀
 *           '*' = 이름 앞말(수정·눈·용암·모래…)에 맞는 것 (PRE), 없으면 뒤에 적은 것
 *  RATE  : 떨어지는 확률 (보통 몬스터 · 2027-01-01 골드를 줄이고 팔아서 벌게 0.4·0.12 → 0.6·0.2) · BOSS : 보스가 주는 개수
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS;
  const LIST = [
    ['jelly', '끈끈한 젤리', 6, '슬라임'], ['mush', '버섯 갓', 6, '버섯 몬스터'], ['petal', '향기로운 꽃잎', 8, '꽃 몬스터'], ['vine', '질긴 덩굴', 11, '덩굴 몬스터'],
    ['hide', '짐승 가죽', 13, '늑대와 산양 같은 짐승'], ['fang', '날카로운 송곳니', 24, '사나운 짐승과 박쥐'], ['bat', '박쥐 날개', 13, '박쥐'], ['feather', '윤기 나는 깃털', 29, '독수리와 텐구'],
    ['fox', '여우 털', 32, '구미호와 여우 요괴'], ['wood', '단단한 나무토막', 16, '장승과 나무 골렘'], ['horn', '도깨비 뿔', 27, '도깨비와 오니'], ['stone', '단단한 돌조각', 21, '골렘과 돌사자'],
    ['dust', '정령 가루', 22, '정령과 도깨비불'], ['bone', '오래된 뼈', 29, '해골과 미라'], ['sting', '독침', 30, '전갈과 거머리'], ['web', '거미줄', 27, '거미'],
    ['scale', '단단한 비늘', 48, '이무기와 용, 도마뱀'], ['crystal', '수정 조각', 45, '수정 몬스터'], ['ice', '녹지 않는 얼음', 38, '눈과 얼음 몬스터'], ['lava', '뜨거운 용암석', 45, '용암과 불 몬스터'],
    ['iron', '쇳조각', 8, '왜군과 해적'], ['powder', '화약 가루', 16, '조총을 든 왜군과 해적'], ['cloth', '질긴 천 조각', 11, '왜군과 해적'], ['pearl', '바다 진주', 32, '물귀신과 바다 몬스터'],
    ['soul', '원혼의 조각', 88, '저승의 망령과 원혼'], ['clay', '흙 인형 조각', 88, '깨어난 병마용'], ['paper', '부적 종이', 84, '강시와 우산 도깨비'], ['shell', '단단한 등딱지', 72, '갓파와 집게왕'],
    ['foxbead', '여우 구슬', 240, '구미호와 여우 요괴 (아주 드물게)'], ['core', '요괴의 정수', 160, '보스'],
    // 12/27 13:13 선생님 "채집물 종류 더 만들어주고": 그 지역에서만 나는 특산 24가지 (어디서 나는지 = region.js)
    ['mugwort', '쑥', 7, '들판'], ['herbs', '약초 다발', 12, '숲과 들판'], ['bamboo', '죽순', 11, '숲'], ['lotus', '연잎', 10, '강과 늪'], ['tea', '찻잎', 18, '차밭과 강가'], ['honey', '산꿀', 60, '들판 (드물게)'], ['ginseng', '산삼', 150, '숲 (드물게)'],
    ['copper', '구리 광석', 15, '바위산과 광산'], ['silver', '은 광석', 38, '광산과 싸움터'], ['gold', '금덩이', 150, '광산 (드물게)'], ['sulfur', '유황', 24, '화산'], ['obsidian', '흑요석', 80, '화산 (드물게)'], ['jade', '옥 원석', 90, '바위산 (드물게)'],
    ['coral', '산호 가지', 80, '바다 (드물게)'], ['conch', '소라 껍데기', 12, '바다'], ['salt', '소금', 10, '바다'], ['seaweed', '미역', 8, '바다'], ['snowflower', '눈꽃 결정', 80, '눈밭 (드물게)'],
    ['glass', '사막 유리', 70, '모래땅 (드물게)'], ['celadon', '청자 조각', 85, '옛터와 무덤 (드물게)'], ['coin', '옛 동전', 24, '옛터와 싸움터'], ['resin', '송진', 13, '숲과 눈밭'], ['cotton', '목화솜', 9, '들판'], ['silk', '비단실', 32, '일본과 중국의 고을']
  ];
  const RARE_P = { foxbead: 0.03 }, RATE = { main: 0.6, sub: 0.2 }, BOSS = { main: 3, sub: 2, core: 1 };
  LIST.forEach(([k, name, sell, who], i) => { ITEMS['m_' + k] = { id: 'm_' + k, name, kind: 'mat', slot: null, stack: true, price: sell, sell, tier: 0, matImg: k, desc: `${i < 30 ? who + '에게서 얻는' : who + '에서 나는'} 채집물 · 잡화상에 1개 ${sell} G 에 팔 수 있어요` }; });

  const PRE = [[/수정/, 'crystal'], [/눈|얼음|고드름|서리|빙하|설산/, 'ice'], [/바다|산호|파도|물|갯벌|안개/, 'pearl'], [/용암|불|마그마|화산|온천/, 'lava'], [/벚꽃|꽃/, 'petal'], [/모래|자갈|바위/, 'stone']];
  const RULE = [
    [/누리카베/, 'stone', 'wood'], [/네코마타|족제비|너구리|원숭이|궁기$|낙타/, 'hide', 'fang'], [/쓰치구모/, 'web', 'sting'], [/라이주/, 'fang', 'hide'], [/유키온나/, 'ice', 'cloth'], [/필방/, 'feather', 'lava'], [/상류$/, 'scale', 'sting'], [/도철|괴수 연/, 'horn', 'hide'], [/판다/, 'hide', 'bamboo'],   // 12/30 일본·중국만의 요괴와 동물
    [/병마용/, 'clay', 'iron'], [/강시/, 'paper', 'cloth'], [/우산/, 'paper', 'wood'], [/갓파|집게|현무/, 'shell', 'pearl'], [/텐구/, 'feather', 'horn'], [/돌사자/, 'stone', 'fang'],
    [/도깨비불/, 'dust', '*lava'], [/도깨비|오니/, 'horn', '*cloth'], [/여우|구미호/, 'fox', 'foxbead'],
    [/망령|원혼|옥졸|판관/, 'soul', 'cloth'], [/슬라임|온천/, 'jelly', '*vine'], [/버섯/, 'mush', 'petal'],
    [/장승|고목|뿌리|숲의 수호/, 'wood', 'vine'], [/골렘|거인|돌기둥|수정왕/, '*stone', 'stone'], [/정령|유령/, 'dust', '*petal'],
    [/꽃/, 'petal', 'vine'], [/덩굴/, 'vine', 'petal'], [/전갈|거머리|독사/, 'sting', '*stone'], [/거미/, 'web', 'sting'], [/박쥐/, 'bat', 'fang'],
    [/독수리|그리핀|까마귀|주작/, 'feather', 'fang'], [/이무기|도마뱀|청룡|새끼 용|자수정 용/, 'scale', '*fang'], [/늑대|들개|들쥐|산양|호랑이|백호/, 'hide', 'fang'],
    [/물귀신|고래/, 'pearl', 'cloth'], [/해골|미라|무덤/, 'bone', 'cloth'], [/조총|뎃포|총잡이/, 'iron', 'powder'], [/대왕$/, 'soul', 'cloth'], [/요괴|불가사리|어둑시니|그림자|검은/, 'horn', 'dust']
  ];
  const memo = {};
  // 몬스터 이름 → [흔한 것, 드문 것] (사람 모습의 왜군·해적·왜장은 쇳조각과 천)
  function of(name) {
    name = String(name || ''); if (memo[name]) return memo[name];
    const pre = d => { const p = PRE.find(q => q[0].test(name.replace(/반딧불|구름바다/, ''))); return p ? p[1] : d; }, fix = v => (v[0] === '*' ? pre(v.slice(1)) : v), r = RULE.find(q => q[0].test(name)) || [0, 'iron', 'cloth'];
    const a = fix(r[1]); let b = fix(r[2]); if (a === b) b = 'dust';
    return (memo[name] = ['m_' + a, 'm_' + b]);
  }
  /* 그 스테이지에서 그 몬스터가 주는 것 (선생님 12/27 13:08 '지역특성에 맞게'): 첫째 = 몬스터의 것, 둘째 = 그 지역 특산, 가끔 = 그 지역의 귀한 것 (region.js)
   *  물약 재료는 들판·숲·강에서만, 광물은 산·동굴·화산·싸움터에서만 나옴 → 맞지 않으면 그 지역 특산으로 바꿈. 던전과 저승은 몬스터의 것 그대로 */
  function at(name, M) {
    const [a, b] = of(name), R = window.GoRPGRegion, sp = R && M ? R.matsOf(M) : []; if (!sp.length) return [a, b];
    const c = R.catOf(a.slice(2)), A = c && c !== R.TR[R.traitOf(M)].cat ? 'm_' + sp[0] : a;
    return [A, 'm_' + (A === 'm_' + sp[0] ? sp[1] : sp[0])];
  }
  // 떨어뜨리기: roll(확률, id) 는 game.js 가 줌 (파티면 번갈아 나눔) · M = 지금 맵
  function drop(name, boss, roll, M, dl) {   // dl = 던전·저승에서 더 나오는 몫 (data.js F.dgLoot)
    if (dl) { const T = D.F.dgLoot.tre; for (let n = boss ? dl.bt : 1; n > 0; n--) roll(boss ? 1 : dl.tre, () => 'm_' + T[Math.floor(Math.random() * T.length)]); }
    const R = window.GoRPGRegion, rare = R && M && R.rareOf(M); if (rare) roll(boss ? 1 : 0.015, 'm_' + rare);
    const [a, b] = at(name, M), own = of(name)[1]; if (own === 'm_foxbead' && b !== own) roll(boss ? 1 : RARE_P.foxbead, own);   // 여우 구슬은 어디서나 드물게
    if (boss) { for (let i = 0; i < BOSS.main * (dl ? dl.bm : 1); i++) roll(1, a); for (let i = 0; i < (RARE_P[b.slice(2)] ? 1 : BOSS.sub * (dl ? dl.bm : 1)); i++) roll(1, b); for (let i = 0; i < BOSS.core; i++) roll(1, 'm_core'); return; }
    const mk = dl ? dl.mat : 1; roll(RATE.main * mk, a); roll(RARE_P[b.slice(2)] || RATE.sub * mk, b);
  }
  window.GoRPGMat = { LIST, RULE, RATE, BOSS, of, at, drop, is: id => !!(ITEMS[id] && ITEMS[id].kind === 'mat') };
})();
