/* 중국 던전 (선생님 2026-12-28 "중국에 던전 더 만들자") — newdg.js 의 던전 틀 위에 세 가지 규칙을 더함. weapons.js 다음에 불러야 함(방천화극 = 창)
 *   cc 조조(낙양) : 장수를 이기면 붙잡힌 유비 · 관우 · 장비의 영혼이 풀려나 던전 안에서 함께 걷고 싸움 (저장 S.ccg 를 그대로 봄)
 *   xa 진시황릉(서안) : 병마용이 물결로 몰려옴 → 다 막아야 장수가 나오고, 문 앞 대군까지 막아야 진시황에게 감 (저장 S.ndW['xa_g0'] = 막은 물결 수)
 *   lb 여포(개봉) : 여포는 받는 피해 1% · 「도원결의의 포승줄」(S.lbRope 0~3 가닥, 조조를 이길 때마다 얻음)로 묶으면 100%
 *   hy 항우(서주) : 네 화톳불에 서면 초나라 노래가 울림(사면초가) → 켠 만큼 피해가 더 들어가고 넷 다 켜면 18초 동안 100%
 *   pj 팔진도(성도) : 여덟 문 가운데 생문 · 개문 · 휴문에 들어가면 14초 동안 100%, 다른 문은 체력 −20%
 *   파티: 몬스터와 물결은 방장 것 · 영혼은 각자 자기 것 · 봉인은 묶은 사람이 알려 줌('nds') */
(function () {
  'use strict';
  const D = window.GoRPGData, add = D.ndAdd, sheet = D.ndSheet, ITEMS = D.ITEMS;

  /* ───── 조조 던전 (낙양) ─────
   *  삼국지: 하후돈은 박망파에서 유비와, 장료는 관우와 벗, 장합은 와구관에서 장비와 맞섰음 → 그 장수가 그 영혼을 붙잡고 있음. 동작대 = 210년 조조가 업성에 세운 누각 */
  const SOUL = [
    { nm: '유비', sheet: 'cc_a0', h: 104, col: '#7DFFB0', iv: 1.5, far: 0, free: '고맙소! 백성을 위하는 마음으로 함께 싸우겠소.', go: '모두 힘을 냅시다!' },
    { nm: '관우', sheet: 'cc_a1', h: 118, col: '#9AE66A', iv: 1.9, far: 0, free: '이 은혜, 청룡언월도로 갚겠소!', go: '청룡언월도를 받아라!' },
    { nm: '장비', sheet: 'cc_a2', h: 114, col: '#FFB45C', iv: 1.6, far: 0, free: '으하하! 답답해 죽는 줄 알았네! 가자!', go: '연인 장비가 여기 있다!' }
  ];
  D.CNDG = { SOUL, WAVE: { xa: { g0: [10, 14], g1: [10, 14], g2: [12, 16], g3: [12, 16], h2: [18, 22, 26, 28, 32] } }, ROPE: 3, CUT: 0.01, BREAK: [0.66, 0.33],
    SONG: { cut: [0.1, 0.3, 0.5, 0.75, 1], sec: 18, hold: 0.7 }, TORCH: { cut: [0.1, 0.3, 0.6, 1], sec: 18, hold: 0.7 },
    TRI: { torch: { nm: '횃불', part: '골짜기가 밝아진다!', open: ['투구가 벗겨졌다!', '이성계의 화살이 투구 꼭지를 맞혔다!'], shut: ['아지발도가 투구를 고쳐 썼다', '횃불이 꺼졌다! 셋을 다시 밝혀요'], imm: ['온몸을 덮은 갑옷!', '횃불을 밝혀요'] },
      flag: { nm: '신호 깃발', part: '바다 위 함대가 깃발을 보았다!', open: ['불화살이 쏟아진다!', '조선 함대의 불화살이 해적왕의 방패를 부쉈다!'], shut: ['해적왕이 새 방패를 들었다', '깃발이 내려갔다! 셋을 다시 올려요'], imm: ['파도의 방패!', '신호 깃발을 올려요'] },
      lamp: { nm: '등불', part: '흩어진 배들이 불빛을 보고 돌아온다!', open: ['용이 갑판으로 끌려 내려왔다!', '고려 뱃사람들이 밧줄을 던져 용을 붙잡았다!'], shut: ['용이 밧줄을 끊고 날아올랐다', '등불이 꺼졌다! 셋을 다시 밝혀요'], imm: ['폭풍이 몸을 감쌌다!', '등불을 밝혀요'] },
      ember: { nm: '모닥불', part: '얼었던 군사들의 손이 녹는다!', open: ['눈보라 갑옷이 녹았다!', '성안의 군사들이 한꺼번에 활을 쏘았다!'], shut: ['눈보라가 다시 몸을 감쌌다', '모닥불이 꺼졌다! 셋을 다시 지펴요'], imm: ['눈보라 갑옷!', '모닥불을 지펴요'] },
      wind: { nm: '바람막이 깃발', part: '모래바람이 조금 잦아든다!', open: ['모래바람이 멎었다!', '김응하의 군사들이 한꺼번에 쏘았다!'], shut: ['모래바람이 다시 일어났다', '깃발이 쓰러졌다! 셋을 다시 세워요'], imm: ['모래바람이 가린다!', '바람막이 깃발을 세워요'] } }, GATE: { cut: 0.1, sec: 14, hold: 0.8, hurt: 0.2, names: ['생문', '개문', '휴문', '상문', '두문', '경문', '사문', '놀람의 문'], good: 3 } };
  D.ND_IMG.push('xa_s0', 'xa_s1', 'xa_s2', 'vm_xa_s0', 'vm_xa_s1', 'vm_xa_s2', 'ic_sw_yt'); SOUL.forEach(s => { for (let i = 1; i <= 6; i++) D.ND_IMG.push(s.sheet + '_' + i); });
  /* 동작 영상 장면(data.js DBV, 여섯째 값 = 걷기 장수)이 있는 중국 던전 장수·보스·영혼 → webp */
  Object.keys(D.DBV).forEach(k => { const V = D.DBV[k]; if (/^(cc|xa|lb|hy|pj)_/.test(k)) [['idl', V[1]], ['walk', V[5] || 0], ['atk', V[2]], ['cast', V[3]]].forEach(e => { for (let i = 1; i <= e[1]; i++) D.ND_IMG.push(V[0] + '_v' + e[0] + i); }); });
  const clay = (img79, name, kind, h) => ({ name, img79, h, shape: 'ashigaru', colors: { a: '#B08A62', b: '#6E5238', c: '#D8B890', d: '#5A4030' }, kind, ri: 7, k: 0, dot: true, el: 'earth' });
  const CLAY = [clay('xa_s0', '병마용 보병', 'aggro', 72), clay('xa_s1', '병마용 궁노수', 'shoot', 72), clay('xa_s2', '병마용 백장', 'aggro', 104)];

  // 길에 나오는 병사 = 원래 있는 몬스터(f)의 움직임에 이름과 그림만 바꿈
  const trooper = (f, img79, name, h, c) => { D.ND_IMG.push(img79, 'vm_' + img79); return { f, as: { name, img79, h, dot: true, shape: 'ashigaru', colors: { a: c, b: '#1D2340', c: '#FFE6B0', d: c } } }; };
  const WEI = [trooper('k423', 'cc_s0', '위나라 극사', 76, '#3A5AAA'), trooper('k342', 'cc_s1', '위나라 궁노수', 74, '#3A5AAA'), trooper('k347', 'cc_s2', '호표기', 88, '#3A5AAA')];
  const LU = [trooper('k423', 'lb_s0', '여포군 극사', 76, '#B03040'), trooper('k342', 'lb_s1', '여포군 궁노수', 74, '#B03040'), trooper('k347', 'lb_s2', '함진영 용사', 80, '#B03040')];

  add({
    k: 'cc', name: '조조 던전', home: '낙양', region: 0, icon: '🐉', color: '#7FB0FF', img: 'cc_boss_1', bx: 1, lv: { mob: [700, 720], gen: 800, boss: 1100 },
    key: { name: '넋 등불', gate: '동작대 문', open: '동작대 문이 열렸다! 북쪽 조조에게로', col: '#7FB0FF' },
    txt: { hub: ['서쪽 하후돈(유비의 영혼) · 동쪽 장료(관우의 영혼)', '서쪽 장합(장비의 영혼) · 동쪽 허저(도원의 복숭아꽃)'], bossSub: '세 형제와 함께 싸워요',
      win: '조조의 영혼이 편히 잠들었다!', done: '세 형제의 영혼이 웃으며 손을 흔들었어요. 장수 넷을 다시 이기면 또 만날 수 있어요', first: '조조의 영혼을 처음으로 이겼어요!' },
    rooms: { in: '위나라 진영 어귀', h1: '깃발이 늘어선 갈림길', r0: '불탄 박망파 들길', g0: '하후돈의 군막', r1: '강가 물안개 길', g1: '장료의 요새', r2: '창고가 늘어선 길', h2: '동작대 문 앞', r3: '와구관 산길', g2: '장합의 와구관', r4: '친위대 숲길', g3: '허저의 훈련장', boss: '동작대' },
    path: {
      in: { lv: 700, mob: [WEI[0], WEI[1], WEI[2]], tree: 6, rock: 5, pond: 0 }, r0: { lv: 705, mob: [WEI[1], WEI[0], WEI[2]], tree: 3, rock: 8, pond: 0 }, r1: { lv: 705, mob: [WEI[0], WEI[2], WEI[1]], tree: 6, rock: 3, pond: 5 },
      r2: { lv: 710, mob: [WEI[2], WEI[0], WEI[1]], tree: 4, rock: 6, pond: 1 }, r3: { lv: 720, mob: [WEI[0], WEI[1], WEI[2]], tree: 4, rock: 10, pond: 0 }, r4: { lv: 720, mob: [WEI[2], WEI[1], WEI[0]], tree: 12, rock: 3, pond: 1 }
    },
    art: { g0: { img: 'arena_cc_g0', mood: 'dust', el: [20, 15.6, 14, 7.6] }, g1: { img: 'arena_cc_g1', el: [20, 15.6, 14, 7.6] }, g2: { img: 'arena_cc_g2', mood: 'dust', el: [20, 15.6, 14, 7.6] }, g3: { img: 'arena_cc_g3', el: [20, 15.6, 14, 7.6] }, boss: { img: 'arena_cc_boss', el: [20, 16, 14, 7.4] } },
    gens: [
      Object.assign(sheet('cc_g0', 285), { name: '하후돈의 원혼', el: 'fire', light: '#FF7A5A', baseCol: '#FF7A5A', colors: { a: '#3A4A8A', b: '#1D2340', c: '#FFE6B0', d: '#FF7A5A' }, say: '"유비의 영혼은 내가 지킨다!" 한쪽 눈을 가린 장수가 큰 칼을 뽑았다!',
        skills: ['charge3', 'slam', 'fan', 'spin', 'leap', 'cross', 'summon', 'blades', 'chargeslam', 'ring'], skName: { charge3: '세 번 돌격', slam: '큰 칼 내려치기', fan: '칼바람', spin: '칼 돌리기', leap: '뛰어 베기', cross: '십자 베기', summon: '위나라 병사 부르기', blades: '불꽃 검기', chargeslam: '온 힘으로 내려치기', ring: '불꽃 고리' },
        cjRule: { only: ['water', 'wind'], cut: 0.2, txt: '물·바람 스킬만 통해요' } }),
      Object.assign(sheet('cc_g1', 285), { name: '장료의 원혼', el: 'wind', light: '#8FE0FF', baseCol: '#8FE0FF', colors: { a: '#2A5A9A', b: '#16264A', c: '#FFFFFF', d: '#8FE0FF' }, say: '"관우와는 벗이나, 지금은 길을 비켜 줄 수 없다!" 장료가 달낫 창을 겨누었다!',
        skills: ['charge', 'blades', 'charge3', 'windwall', 'shadowleap', 'fan', 'spiral', 'cross', 'tele', 'boomer'], skName: { charge: '바람 돌격', blades: '바람 칼날', charge3: '세 번 찌르기', windwall: '바람 벽', shadowleap: '등 뒤 찌르기', fan: '창끝 부채', spiral: '회오리', cross: '십자 창', tele: '안개 속으로', boomer: '창 던지기' },
        cjRule: { only: ['thunder', 'earth'], cut: 0.2, txt: '번개·땅 스킬만 통해요' } }),
      Object.assign(sheet('cc_g2', 285), { name: '장합의 원혼', el: 'earth', light: '#FFD07A', baseCol: '#FFD07A', colors: { a: '#7A5A2E', b: '#33251A', c: '#FFF0C0', d: '#FFB04A' }, say: '"장비를 다시 놓칠 수는 없지." 관문 위에서 바위가 굴러떨어진다!',
        skills: ['meteor', 'quake', 'mines', 'charge', 'barrage', 'slam', 'burrow', 'fan', 'donut', 'cage'], skName: { meteor: '바위 굴리기', quake: '관문 흔들기', mines: '함정 구덩이', charge: '창 돌격', barrage: '화살 쏟기', slam: '창대 내려치기', burrow: '샛길로 숨기', fan: '돌 파편', donut: '포위 고리', cage: '나무 울타리' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('cc_g3', 300), { name: '허저의 원혼', el: 'thunder', light: '#FFE45C', baseCol: '#FFE45C', colors: { a: '#8A4A2A', b: '#3A1E14', c: '#FFE6B0', d: '#FFE45C' }, say: '"주공께 가려면 나부터 넘어라!" 호랑이 같은 힘의 호위대장이 쇠망치를 들었다!',
        skills: ['slam', 'chargeslam', 'quake', 'leap', 'roar', 'spin', 'boomer', 'donut', 'charge', 'chain'], skName: { slam: '쇠망치', chargeslam: '두 손 내려치기', quake: '땅 울리기', leap: '뛰어 찍기', roar: '호랑이 고함', spin: '망치 돌리기', boomer: '망치 던지기', donut: '천둥 고리', charge: '몸통 돌진', chain: '이어지는 벼락' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('cc_boss', 325), { name: '조조의 영혼', jojo: true, doomAt: [0.35, 0.15], el: 'dark', light: '#7FB0FF', baseCol: '#7FB0FF', colors: { a: '#2A3A7A', b: '#141A3E', c: '#FFE6B0', d: '#7FB0FF' },
      say: '"유비, 관우, 장비… 또 너희로구나. 천하는 아직 나의 것이다!" 조조의 영혼이 의천검을 뽑았다!',
      skills: ['blades', 'summon', 'split', 'laser', 'charge3', 'barrage', 'realm', 'homing', 'cross', 'shadowleap', 'meteor', 'fan', 'gaze', 'spiral', 'quake', 'ring'],
      skName: { blades: '의천검 검기', summon: '위나라 대군', split: '가짜 무덤 일흔둘', laser: '푸른 빛줄기', charge3: '세 번 베기', barrage: '화살 비', realm: '천하의 진', homing: '따라오는 혼불', cross: '십자 검기', shadowleap: '의심의 칼', meteor: '불타는 돛대', fan: '검기 부채', gaze: '간웅의 눈빛', spiral: '적벽의 불바람', quake: '동작대 흔들기', ring: '푸른 용 고리' },
      phase2: { at: 0.6, skills: ['realm', 'barrage', 'laser', 'split', 'meteor', 'charge3', 'homing', 'spiral', 'shadowleap', 'summon', 'blades', 'cross'], say: '"내가 천하를 버릴지언정…!" 조조의 야망이 푸른 용으로 타오른다! 화살 비와 진이 잦아져요' },
      cjRule: { only: ['light', 'fire'], cut: 0.5, txt: '빛·불 스킬만 통해요' }, spdK: 1.6 }),
    set: { id: 'wy', name: '위왕의 야망', color: '#7FB0FF',
      fx: [{ n: 2, key: 'setCdCut', v: 6, txt: '스킬 재사용 시간 −6%' }, { n: 3, key: 'setSage', v: 40, txt: '간웅의 계략 — 10초마다 다음 스킬 하나의 피해 +40% (평타 제외)' }, { n: 5, key: 'setShield', v: 12, txt: '30초마다 5초 동안 보호막 (최대 체력의 12%)' }, { n: 7, key: 'setSage', v: 25, txt: '간웅의 계략 피해 +25% 더' }] },
    setDesc: '남색 비단에 푸른 용을 수놓은 위나라 왕의 장비 (전설 세트). 조조의 영혼을 이기면 30% · 장수 넷을 이기면 5% 확률로 하나.', worn: 'wy',
    sp: { id: 'swYt', base: 'sw10', name: '의천검', icon79: 'ic_sw_yt', desc: '하늘에 기댄다는 이름을 가진 조조의 보검. 조조의 영혼을 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'magP'], fix: { atkP: 12 } },
    titles: [{ id: 'cc', name: '도원의 넷째', color: '#7FB0FF', how: '조조 던전에서 조조의 영혼을 이기면' }, { id: 'cc1', name: '최초의 도원 넷째', color: '#CFE2FF', how: '이번 시즌에 가장 먼저 조조의 영혼을 이기면' }]
  });

  /* ───── 여포 던전 (개봉 · 호로관 옆) ─────
   *  삼국지연의: 호로관에서 유비·관우·장비 셋이 함께 여포와 싸움 · 198년 하비성에서 조조가 여포를 밧줄로 묶음 → 그래서 봉인 물건이 포승줄 */
  add({
    k: 'lb', name: '여포 던전', home: '개봉', region: 4, icon: '🏇', color: '#FF5A6A', img: 'lb_boss_1', bx: 1, lv: { mob: [700, 720], gen: 800, boss: 1100 },
    key: { name: '관문 깃발', gate: '호로관 문', open: '호로관 문이 열렸다! 북쪽 여포에게로', col: '#FF5A6A' },
    txt: { hub: ['서쪽 화웅 · 동쪽 고순', '서쪽 진궁 · 동쪽 적토마'], bossSub: '방어 99%! 포승줄로 묶어야 피해가 제대로 들어가요',
      win: '무신 여포가 무릎을 꿇었다!', done: '호로관에 바람이 잦아들었어요. 넷을 다시 이기고 깃발을 모으면 또 도전할 수 있어요', first: '여포를 처음으로 이겼어요!' },
    rooms: { in: '호로관 앞 벌판', h1: '부러진 창이 꽂힌 갈림길', r0: '사수관 가는 길', g0: '화웅의 사수관', r1: '함진영 행군길', g1: '고순의 함진영', r2: '붉은 깃발 비탈', h2: '호로관 문 앞', r3: '물에 잠긴 하비성 길', g2: '진궁의 하비성', r4: '붉은 갈기 초원', g3: '적토마의 초원', boss: '호로관 결투장' },
    path: {
      in: { lv: 700, mob: [LU[0], LU[1], LU[2]], tree: 3, rock: 8, pond: 0 }, r0: { lv: 705, mob: [LU[1], LU[0], LU[2]], tree: 2, rock: 10, pond: 0 }, r1: { lv: 705, mob: [LU[0], LU[2], LU[1]], tree: 4, rock: 7, pond: 0 },
      r2: { lv: 710, mob: [LU[2], LU[0], LU[1]], tree: 3, rock: 10, pond: 0 }, r3: { lv: 720, mob: [LU[0], LU[1], LU[2]], tree: 3, rock: 4, pond: 8 }, r4: { lv: 720, mob: [LU[2], LU[1], LU[0]], tree: 8, rock: 3, pond: 2 }
    },
    art: { g0: { img: 'arena_lb_g0', mood: 'dust', el: [20, 15.6, 14, 7.6] }, g1: { img: 'arena_lb_g1', el: [20, 15.6, 14, 7.6] }, g2: { img: 'arena_lb_g2', el: [20, 15.6, 14, 7.6] }, g3: { img: 'arena_lb_g3', el: [20, 15.6, 14, 7.6] }, boss: { img: 'arena_lb_boss', mood: 'fire', el: [20, 16, 14, 7.4] } },
    gens: [
      Object.assign(sheet('lb_g0', 295), { name: '화웅의 원혼', el: 'fire', light: '#FF8A4A', baseCol: '#FF8A4A', colors: { a: '#8A2A2A', b: '#3A1414', c: '#FFE6B0', d: '#FF8A4A' }, say: '"술이 식기 전에 끝내 주마!" 커다란 덩치의 화웅이 큰 칼을 어깨에 멨다!',
        skills: ['chargeslam', 'slam', 'spin', 'charge', 'breath', 'quake', 'leap', 'fan', 'ring', 'roar'], skName: { chargeslam: '큰 칼 내려치기', slam: '땅 찍기', spin: '큰 칼 돌리기', charge: '붉은 돌진', breath: '불길 뿜기', quake: '사수관 흔들기', leap: '뛰어 찍기', fan: '불꽃 부채', ring: '불꽃 고리', roar: '고함' },
        cjRule: { only: ['water', 'light'], cut: 0.2, txt: '물·빛 스킬만 통해요' } }),
      Object.assign(sheet('lb_g1', 290), { name: '고순의 원혼', el: 'earth', light: '#E8C060', baseCol: '#E8C060', colors: { a: '#5A4A3A', b: '#2A2218', c: '#FFF0C8', d: '#E8C060' }, say: '"함진영, 앞으로!" 진을 무너뜨린다는 칠백 용사의 대장이 방패를 세웠다!',
        skills: ['shieldup', 'charge', 'summon', 'slam', 'cage', 'charge3', 'fan', 'donut', 'quake', 'cross'], skName: { shieldup: '방패 세우기', charge: '방패 돌격', summon: '함진영 부르기', slam: '방패 치기', cage: '방패 울타리', charge3: '세 번 돌격', fan: '창 부채', donut: '방패 고리', quake: '발 구르기', cross: '십자 창' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('lb_g2', 275), { name: '진궁의 원혼', el: 'dark', light: '#C08CFF', baseCol: '#C08CFF', colors: { a: '#4A3A7A', b: '#1E1838', c: '#FFFFFF', d: '#C08CFF' }, say: '"내 계책을 들었더라면…" 하비성의 물속에서 책사가 부채를 펼쳤다!',
        skills: ['tsunami', 'homing', 'cage', 'laser', 'swamp', 'mist', 'tele', 'orbit', 'spiral', 'wpillar'], skName: { tsunami: '하비성 물길', homing: '따라오는 글자', cage: '계책의 감옥', laser: '먹빛 광선', swamp: '물 함정', mist: '물안개', tele: '물속으로 숨기', orbit: '두루마리 고리', spiral: '먹물 회오리', wpillar: '물기둥' },
        cjRule: { only: ['thunder', 'light'], cut: 0.2, txt: '번개·빛 스킬만 통해요' } }),
      Object.assign(sheet('lb_g3', 280), { name: '적토마', el: 'wind', light: '#FF6A4A', baseCol: '#FF6A4A', colors: { a: '#B8241E', b: '#4A1010', c: '#FFE0A0', d: '#FF6A4A' }, say: '히히힝! 하루에 천 리를 달린다는 붉은 말이 불꽃 갈기를 휘날린다!',
        skills: ['charge3', 'charge', 'leap', 'foxdash', 'quake', 'ring', 'boomer', 'windwall', 'roar', 'spiral'], skName: { charge3: '천 리 달리기', charge: '들이받기', leap: '뛰어넘기', foxdash: '붉은 번개', quake: '말발굽 울림', ring: '불꽃 갈기', boomer: '되돌아 달리기', windwall: '흙먼지 바람', roar: '큰 울음', spiral: '회오리 발굽' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('lb_boss', 345), { name: '무신 여포', yeopo: true, el: 'fire', light: '#FF4A5A', baseCol: '#FF4A5A', colors: { a: '#A01A2A', b: '#2A0C14', c: '#FFE0A0', d: '#FF4A5A' },
      say: '"나를 막을 자가 누구냐!" 꿩 깃 두 개가 솟은 관을 쓴 여포가 방천화극을 휘둘렀다. 땅이 갈라진다!',
      skills: ['charge3', 'sweep', 'chargeslam', 'blades', 'leap', 'quake', 'spin', 'laser', 'charge', 'meteor', 'shadowleap', 'cross', 'roar', 'boomer', 'donut', 'ring'],
      skName: { charge3: '적토마 돌격', sweep: '방천화극 휩쓸기', chargeslam: '무신의 일격', blades: '화극의 바람', leap: '하늘에서 내리꽂기', quake: '땅 가르기', spin: '화극 돌리기', laser: '원문사극', charge: '들이치기', meteor: '붉은 별 떨구기', shadowleap: '등 뒤 찌르기', cross: '십자 화극', roar: '무신의 고함', boomer: '화극 던지기', donut: '붉은 고리', ring: '투기 폭발' },
      phase2: { at: 0.8, skills: ['chargeslam', 'charge3', 'sweep', 'leap', 'meteor', 'spin', 'laser', 'quake', 'shadowleap', 'blades', 'roar', 'cross'], say: '여포의 투기가 폭발한다! 돌격과 휩쓸기가 잦아져요' }, spdK: 1.75 }),
    set: { id: 'bf', name: '비장 여포', color: '#FF5A6A',
      fx: [{ n: 2, key: 'setSpd', v: 6, txt: '이동 속도 +6%' }, { n: 3, key: 'setTail', v: 15, txt: '적토마 — 몬스터를 잡으면 5초 동안 주는 피해 +15% · 이동 속도 +15%' }, { n: 5, key: 'setLowDmg', v: 15, txt: '체력 50% 아래일 때 주는 피해 +15%' }, { n: 7, key: 'setGust', v: 20, txt: '화극의 바람 — 공격이 맞으면 20% 확률로 칼날 한 번 더 (공격력·마력 중 큰 쪽의 50%, 바람 속성)' }] },
    setDesc: '붉은 비단과 검은 쇠, 긴 꿩 깃으로 꾸민 무신의 장비 (전설 세트). 여포를 이기면 30% · 지키는 넷을 이기면 5% 확률로 하나.', worn: 'bf',
    sp: { id: 'spBc', base: 'sp10', name: '방천화극', desc: '초승달 날이 달린 여포의 창. 무신 여포를 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'magP'], fix: { atkP: 14 } },
    titles: [{ id: 'lb', name: '무신을 묶은 자', color: '#FF5A6A', how: '여포 던전에서 무신 여포를 이기면' }, { id: 'lb1', name: '최초로 무신을 묶은 자', color: '#FFC8CE', how: '이번 시즌에 가장 먼저 무신 여포를 이기면' }]
  });

  /* ───── 항우 던전 (서주 · 해하) ─────
   *  사기 항우본기: 기원전 202년 해하에서 한나라 군대가 사방에서 초나라 노래를 불러 초나라 군사의 마음을 꺾음(사면초가) → 네 노래 화톳불을 켜야 패왕의 기세가 꺾임 */
  const CHU = [trooper('k423', 'hy_s0', '초나라 극사', 76, '#7A4AB0'), trooper('k342', 'hy_s1', '초나라 궁노수', 74, '#7A4AB0'), trooper('k347', 'hy_s2', '강동의 자제', 80, '#7A4AB0')];
  add({
    k: 'hy', name: '항우 던전', home: '서주', region: 3, icon: '🔥', color: '#C79BFF', img: 'hy_boss_1', bx: 1, lv: { mob: [700, 720], gen: 800, boss: 1100 },
    key: { name: '노래 두루마리', gate: '해하 진영 문', open: '해하 진영 문이 열렸다! 북쪽 항우에게로', col: '#C79BFF' },
    txt: { hub: ['서쪽 용저 · 동쪽 종리매', '서쪽 계포 · 동쪽 범증'], bossSub: '네 곳의 화톳불에 서서 초나라 노래를 울려요',
      win: '서초패왕 항우가 창을 내려놓았다!', done: '노랫소리가 강물을 따라 흘러가요. 넷을 다시 이기고 두루마리를 모으면 또 도전할 수 있어요', first: '항우를 처음으로 이겼어요!' },
    rooms: { in: '해하 들판', h1: '무너진 초나라 진영', r0: '유수 강가 길', g0: '용저의 강둑', r1: '형양 언덕길', g1: '종리매의 활터', r2: '홍구 물길', h2: '해하 진영 문 앞', r3: '갈대 늪길', g2: '계포의 막사', r4: '팽성 가는 길', g3: '범증의 서재', boss: '사면초가의 진영' },
    path: {
      in: { lv: 700, mob: CHU, tree: 4, rock: 7, pond: 0 }, r0: { lv: 705, mob: [CHU[0], CHU[2], CHU[1]], tree: 3, rock: 4, pond: 7 }, r1: { lv: 705, mob: [CHU[1], CHU[0], CHU[2]], tree: 4, rock: 9, pond: 0 },
      r2: { lv: 710, mob: [CHU[2], CHU[1], CHU[0]], tree: 4, rock: 4, pond: 6 }, r3: { lv: 720, mob: [CHU[0], CHU[1], CHU[2]], tree: 9, rock: 2, pond: 5 }, r4: { lv: 720, mob: [CHU[2], CHU[0], CHU[1]], tree: 5, rock: 8, pond: 0 }
    },
    art: { g0: { img: 'arena_hy_g0', el: [20, 15.6, 14, 7.6] }, g1: { img: 'arena_hy_g1', mood: 'dust', el: [20, 15.6, 14, 7.6] }, g2: { img: 'arena_hy_g2', el: [20, 15.6, 14, 7.6] }, g3: { img: 'arena_hy_g3', el: [20, 15.6, 14, 7.6] }, boss: { img: 'arena_hy_boss', mood: 'fire', el: [20, 16, 14, 7.4] } },
    gens: [
      Object.assign(sheet('hy_g0', 295), { name: '용저의 원혼', el: 'water', light: '#6AC8FF', baseCol: '#6AC8FF', colors: { a: '#2A5A9A', b: '#14264A', c: '#FFE6B0', d: '#6AC8FF' }, say: '"강물이 얕다고 얕보았다가 이 꼴이 되었지!" 물에 젖은 용저가 큰 칼을 들었다!',
        skills: ['tsunami', 'slam', 'charge', 'wpillar', 'spin', 'swamp', 'chargeslam', 'fan', 'leap', 'ring'], skName: { tsunami: '유수의 큰 물', slam: '큰 칼 내려치기', charge: '강 건너기', wpillar: '물기둥', spin: '물보라 돌리기', swamp: '젖은 모래', chargeslam: '두 손 내려치기', fan: '물 칼날', leap: '뛰어 베기', ring: '물결 고리' },
        cjRule: { only: ['thunder', 'wind'], cut: 0.2, txt: '번개·바람 스킬만 통해요' } }),
      Object.assign(sheet('hy_g1', 285), { name: '종리매의 원혼', el: 'wind', light: '#9AF0B0', baseCol: '#9AF0B0', colors: { a: '#2E7A4E', b: '#16382A', c: '#FFFFFF', d: '#9AF0B0' }, say: '"내 화살은 유방의 가슴도 맞혔다!" 활의 명수가 시위를 당겼다!',
        skills: ['barrage', 'homing', 'tele', 'fan', 'laser', 'mines', 'spiral', 'shadowleap', 'cross', 'windwall'], skName: { barrage: '화살 비', homing: '따라오는 화살', tele: '자리 옮기기', fan: '다섯 화살', laser: '꿰뚫는 화살', mines: '화살 덫', spiral: '회오리 화살', shadowleap: '등 뒤 쏘기', cross: '십자 화살', windwall: '바람 벽' },
        cjRule: { only: ['fire', 'earth'], cut: 0.2, txt: '불·땅 스킬만 통해요' } }),
      Object.assign(sheet('hy_g2', 290), { name: '계포의 원혼', el: 'earth', light: '#FFC86A', baseCol: '#FFC86A', colors: { a: '#8A5A2A', b: '#38240F', c: '#FFF0C8', d: '#FFC86A' }, say: '"나는 한 번 한 약속은 꼭 지킨다. 여기를 지키기로 했다!" 계포가 두 도끼를 맞부딪쳤다!',
        skills: ['quake', 'slam', 'boomer', 'charge3', 'cage', 'donut', 'leap', 'spin', 'meteor', 'roar'], skName: { quake: '땅 울리기', slam: '도끼 찍기', boomer: '도끼 던지기', charge3: '세 번 돌격', cage: '약속의 울타리', donut: '바위 고리', leap: '뛰어 찍기', spin: '쌍도끼 돌리기', meteor: '바위 떨구기', roar: '고함' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('hy_g3', 275), { name: '범증의 원혼', el: 'dark', light: '#D09CFF', baseCol: '#D09CFF', colors: { a: '#5A3A8A', b: '#221438', c: '#FFFFFF', d: '#D09CFF' }, say: '"홍문의 잔치에서 유방을 놓치지만 않았어도!" 늙은 책사가 깨진 옥을 집어 던졌다!',
        skills: ['homing', 'orbit', 'laser', 'summon', 'cage', 'tele', 'gaze', 'spiral', 'realm', 'cross'], skName: { homing: '깨진 옥 조각', orbit: '옥 고리', laser: '보랏빛 광선', summon: '칼춤 추는 무사', cage: '홍문의 덫', tele: '병풍 뒤로', gaze: '세 번의 눈짓', spiral: '먹물 회오리', realm: '계책의 진', cross: '십자 부적' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('hy_boss', 345), { name: '서초패왕 항우', spot: 'song', el: 'fire', light: '#D79BFF', baseCol: '#C79BFF', colors: { a: '#5A2A8A', b: '#1E1030', c: '#FFE0A0', d: '#C79BFF' },
      say: '"힘은 산을 뽑고 기운은 세상을 덮는데… 하늘이 나를 버리는가!" 항우가 두 겹 눈동자를 번뜩이며 창을 쳐들었다!',
      skills: ['chargeslam', 'charge3', 'roar', 'quake', 'sweep', 'leap', 'meteor', 'spin', 'blades', 'laser', 'charge', 'summon', 'cross', 'donut', 'boomer', 'ring'],
      skName: { chargeslam: '산을 뽑는 힘', charge3: '오추마 돌격', roar: '패왕의 고함', quake: '세상을 덮는 기운', sweep: '창 휩쓸기', leap: '뛰어 내리꽂기', meteor: '솥 던지기', spin: '창 돌리기', blades: '창끝 바람', laser: '붉은 눈빛', charge: '포위 뚫기', summon: '강동의 자제들', cross: '십자 창', donut: '배수의 고리', boomer: '창 던지기', ring: '기세 폭발' },
      phase2: { at: 0.7, skills: ['charge3', 'chargeslam', 'leap', 'meteor', 'quake', 'sweep', 'roar', 'spin', 'laser', 'summon', 'charge', 'blades'], say: '"스물여덟 기병이면 충분하다!" 항우의 돌격이 잦아져요' }, spdK: 1.7 }),
    set: { id: 'cw', name: '서초패왕', color: '#C79BFF',
      fx: [{ n: 2, key: 'setLowDmg', v: 8, txt: '체력 50% 아래일 때 주는 피해 +8%' }, { n: 3, key: 'setKillHeal', v: 5, txt: '몬스터를 잡으면 체력 5% 회복' }, { n: 5, key: 'setTail', v: 18, txt: '오추마 — 몬스터를 잡으면 5초 동안 주는 피해 +18% · 이동 속도 +18%' }, { n: 7, key: 'setLowDmg', v: 15, txt: '체력 50% 아래일 때 주는 피해 +15% 더' }] },
    setDesc: '보라 비단과 검은 쇠에 금빛 불꽃을 새긴 패왕의 장비 (전설 세트). 항우를 이기면 30% · 지키는 넷을 이기면 5% 확률로 하나.', worn: 'cw',
    sp: { id: 'mdXy', base: 'md10', name: '패왕의 월도', desc: '산을 뽑는 힘을 가진 항우의 월도. 서초패왕 항우를 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'magP'], fix: { atkP: 14 } },
    titles: [{ id: 'hy', name: '사면초가', color: '#C79BFF', how: '항우 던전에서 서초패왕 항우를 이기면' }, { id: 'hy1', name: '최초의 사면초가', color: '#EBDCFF', how: '이번 시즌에 가장 먼저 항우를 이기면' }]
  });

  /* ───── 제갈량 던전 (성도 · 팔진도) ─────
   *  삼국지: 제갈량이 팔진도를 만듦 · 돌무더기로 쌓은 진. 여덟 문(휴·생·상·두·경·사·경·개) 가운데 개문·휴문·생문이 좋은 문 (기문둔갑) */
  const STONE = [trooper('k423', 'pj_s0', '팔진도 돌 극사', 78, '#4AB8A0'), trooper('k342', 'pj_s1', '팔진도 돌 궁노수', 78, '#4AB8A0'), trooper('k347', 'pj_s2', '움직이는 돌탑', 90, '#4AB8A0')];
  add({
    k: 'pj', name: '팔진도 던전', home: '성도', region: 1, icon: '☯', color: '#7AE0C8', img: 'pj_boss_1', bx: 1, lv: { mob: [700, 720], gen: 800, boss: 1100 },
    key: { name: '팔괘 조각', gate: '팔진도 문', open: '팔진도 문이 열렸다! 북쪽 제갈량에게로', col: '#7AE0C8' },
    txt: { hub: ['서쪽 조운 · 동쪽 황충', '서쪽 마초 · 동쪽 위연'], bossSub: '생문 · 개문 · 휴문을 찾아 진을 깨요',
      win: '제갈량이 부채를 접고 웃었다!', done: '"훌륭하오. 그대라면 천하를 맡겨도 되겠소." 넷을 다시 이기고 팔괘 조각을 모으면 또 도전할 수 있어요', first: '팔진도를 처음으로 풀었어요!' },
    rooms: { in: '안개 낀 대숲', h1: '돌무더기 갈림길', r0: '장판파 다리길', g0: '조운의 장판파', r1: '정군산 오르막', g1: '황충의 정군산', r2: '돌이 움직이는 길', h2: '팔진도 문 앞', r3: '서량 바람길', g2: '마초의 말터', r4: '자오곡 샛길', g3: '위연의 산채', boss: '팔진도 한가운데' },
    path: {
      in: { lv: 700, mob: STONE, tree: 12, rock: 3, pond: 1 }, r0: { lv: 705, mob: [STONE[1], STONE[0], STONE[2]], tree: 6, rock: 3, pond: 6 }, r1: { lv: 705, mob: [STONE[0], STONE[2], STONE[1]], tree: 7, rock: 8, pond: 0 },
      r2: { lv: 710, mob: [STONE[2], STONE[0], STONE[1]], tree: 4, rock: 11, pond: 0 }, r3: { lv: 720, mob: [STONE[0], STONE[1], STONE[2]], tree: 5, rock: 7, pond: 1 }, r4: { lv: 720, mob: [STONE[2], STONE[1], STONE[0]], tree: 13, rock: 4, pond: 0 }
    },
    art: { g0: { img: 'arena_pj_g0', el: [20, 15.6, 14, 7.6] }, g1: { img: 'arena_pj_g1', el: [20, 15.6, 14, 7.6] }, g2: { img: 'arena_pj_g2', mood: 'dust', el: [20, 15.6, 14, 7.6] }, g3: { img: 'arena_pj_g3', el: [20, 15.6, 14, 7.6] }, boss: { img: 'arena_pj_boss', el: [20, 16, 14, 7.4] } },
    gens: [
      Object.assign(sheet('pj_g0', 285), { name: '조운의 영혼', el: 'light', light: '#CFE8FF', baseCol: '#CFE8FF', colors: { a: '#FFFFFF', b: '#2A4A7A', c: '#FFE6B0', d: '#CFE8FF' }, say: '"백만 대군 속도 지나온 몸, 가볍게 보지 마시오!" 흰 갑옷의 조운이 은빛 창을 돌렸다!',
        skills: ['charge3', 'blades', 'shadowleap', 'spin', 'fan', 'charge', 'cross', 'laser', 'leap', 'ring'], skName: { charge3: '백만 대군 뚫기', blades: '은빛 창바람', shadowleap: '번개 찌르기', spin: '창 돌리기', fan: '창끝 부채', charge: '흰 말 돌격', cross: '십자 창', laser: '청홍검 빛', leap: '구덩이 뛰어넘기', ring: '빛 고리' },
        cjRule: { only: ['dark', 'fire'], cut: 0.2, txt: '어둠·불 스킬만 통해요' } }),
      Object.assign(sheet('pj_g1', 280), { name: '황충의 영혼', el: 'fire', light: '#FFB45C', baseCol: '#FFB45C', colors: { a: '#B8782A', b: '#4A2A10', c: '#FFFFFF', d: '#FFB45C' }, say: '"늙었다고 얕보지 마라! 내 활은 아직 쇠도 뚫는다!" 흰 수염의 황충이 활을 당겼다!',
        skills: ['barrage', 'homing', 'laser', 'fan', 'chargeslam', 'mines', 'meteor', 'cross', 'tele', 'slam'], skName: { barrage: '불화살 비', homing: '백발백중', laser: '쇠를 뚫는 화살', fan: '다섯 화살', chargeslam: '정군산 내려치기', mines: '화살 덫', meteor: '불덩이 떨구기', cross: '십자 화살', tele: '자리 옮기기', slam: '큰 칼 찍기' },
        cjRule: { only: ['water', 'earth'], cut: 0.2, txt: '물·땅 스킬만 통해요' } }),
      Object.assign(sheet('pj_g2', 290), { name: '마초의 영혼', el: 'wind', light: '#9AE6FF', baseCol: '#9AE6FF', colors: { a: '#D8E8FF', b: '#24406A', c: '#FFD23F', d: '#9AE6FF' }, say: '"서량의 바람을 맛보아라!" 사자 투구를 쓴 마초가 긴 창을 겨누었다!',
        skills: ['charge', 'charge3', 'windwall', 'boomer', 'spiral', 'leap', 'sweep', 'donut', 'roar', 'fan'], skName: { charge: '서량 돌격', charge3: '세 번 돌격', windwall: '모래바람 벽', boomer: '창 던지기', spiral: '회오리바람', leap: '뛰어 찌르기', sweep: '창 휩쓸기', donut: '말발굽 고리', roar: '사자 고함', fan: '바람 부채' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('pj_g3', 290), { name: '위연의 영혼', el: 'dark', light: '#E07AA0', baseCol: '#E07AA0', colors: { a: '#8A2A4A', b: '#30101E', c: '#FFE6B0', d: '#E07AA0' }, say: '"누가 감히 나를 막겠느냐!" 붉은 얼굴의 위연이 큰 칼을 휘둘렀다!',
        skills: ['slam', 'spin', 'chargeslam', 'summon', 'quake', 'charge', 'blades', 'roar', 'donut', 'shadowleap'], skName: { slam: '큰 칼 찍기', spin: '큰 칼 돌리기', chargeslam: '자오곡 기습', summon: '산채 병사', quake: '땅 울리기', charge: '들이치기', blades: '어둠 칼날', roar: '세 번 고함', donut: '어둠 고리', shadowleap: '등 뒤 베기' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('pj_boss', 310), { name: '제갈량의 영혼', spot: 'gate', el: 'wind', light: '#9AF0DC', baseCol: '#7AE0C8', colors: { a: '#E8F8F0', b: '#1E4A48', c: '#FFD23F', d: '#7AE0C8' },
      say: '"어서 오시오. 그대가 이 팔진도를 풀 수 있는지 시험해 보겠소." 제갈량이 흰 깃 부채를 천천히 펼쳤다!',
      skills: ['homing', 'windwall', 'meteor', 'realm', 'laser', 'spiral', 'cage', 'tele', 'summon', 'barrage', 'orbit', 'mist', 'cross', 'fan', 'split', 'ring'],
      skName: { homing: '따라오는 부적', windwall: '동남풍', meteor: '별 떨구기', realm: '팔괘의 진', laser: '깃 부채의 빛', spiral: '바람 회오리', cage: '돌 감옥', tele: '축지법', summon: '나무 소와 말', barrage: '빌린 화살 십만', orbit: '일곱 별 등', mist: '강 안개', cross: '십자 부적', fan: '부채 바람', split: '빈 성의 계책', ring: '팔괘 고리' },
      phase2: { at: 0.6, skills: ['realm', 'meteor', 'barrage', 'homing', 'laser', 'split', 'cage', 'spiral', 'orbit', 'windwall', 'tele', 'cross'], say: '"제법이오. 그렇다면 이것은 어떻소?" 별이 떨어지고 화살이 쏟아져요' }, spdK: 1.4 }),
    set: { id: 'wl', name: '와룡 선생', color: '#7AE0C8',
      fx: [{ n: 2, key: 'setCdCut', v: 7, txt: '스킬 재사용 시간 −7%' }, { n: 3, key: 'setEva', v: 6, txt: '공격을 6% 확률로 피함' }, { n: 5, key: 'setSage', v: 50, txt: '와룡의 지혜 — 10초마다 다음 스킬 하나의 피해 +50% (평타 제외)' }, { n: 7, key: 'setCdCut', v: 7, txt: '스킬 재사용 시간 −7% 더' }] },
    setDesc: '흰 학의 깃과 옥빛 비단, 팔괘를 수놓은 와룡 선생의 장비 (전설 세트). 제갈량의 영혼을 이기면 30% · 장수 넷을 이기면 5% 확률로 하나.', worn: 'wl',
    sp: { id: 'fnWl', base: 'fn10', name: '백우선', desc: '제갈량이 늘 손에 들었던 흰 깃 부채. 제갈량의 영혼을 이기면 10% 확률로.', good: ['dmg', 'magP', 'critD', 'crit', 'hpP'], fix: { magP: 14 } },
    titles: [{ id: 'pj', name: '와룡의 벗', color: '#7AE0C8', how: '팔진도 던전에서 제갈량의 영혼을 이기면' }, { id: 'pj1', name: '최초의 와룡의 벗', color: '#D6FFF4', how: '이번 시즌에 가장 먼저 제갈량의 영혼을 이기면' }]
  });

  /* ═════════════ 게임 안에서 도는 부분 ═════════════
   *  X = { G, S(), ST(), TS, Fx, hitMon, makeMon, mDist, stand, say, float, img, solidMove, tier(), sync(), send(m), room(), dirty(), god() } */
  function engine(X) {
    const { G, TS, Fx } = X, C = D.CNDG, TAU = Math.PI * 2, base = () => window.GoRPGWeapon.base(X.ST());
    let souls = [], oath = 12, W = null, mapWas = null, shown = null;
    const M = () => (G.map && !G.room ? G.map.M : null), live = () => G.mons.filter(m => !m.dead && !m.hidden && !m.pvp && !m.ysInv && !m.jd);
    const title = (text, sub) => { G.title = { t: 0, text, sub }; };
    const ring = (c, x, y, r, col, w, a) => { c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, r, r * 0.55, 0, 0, TAU); c.stroke(); c.restore(); };
    const label = (c, t, x, y, col, px) => { c.save(); c.font = `${px || 14}px "Jua", "Malgun Gothic", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); c.restore(); };

    /* ---- 세 형제의 영혼 ---- */
    const has = i => !!(X.S().ccg || [])[i];
    const mkSoul = (i, x, y) => ({ i, d: SOUL[i], x, y, f: 1, k: 1 + i * 0.4, k2: 6 + i * 2, at: 0, pose: 0, w: 0, m: null });
    function soulIn() { souls = []; oath = 12; const m = M(); if (!m || m.nk !== 'cc') return; [0, 1, 2].forEach(i => { if (has(i)) souls.push(mkSoul(i, G.px - 40 + i * 40, G.py - 10)); }); }
    function hit(q, m, k, els, o) { X.hitMon(m, base() * k, els || [], Object.assign({ uq: true, soul: true, noStun: true }, o)); }
    const area = (q, x, y, r, k, o) => live().forEach(m => { if (X.mDist(m, x, y) < r) { hit(q, m, k, [], o); if (!m.boss && !m.dead) m.stun = Math.max(m.stun || 0, 0.6); } });
    function act(q, m) {
      const S = X.S(), T = X.ST(), mx = m.x, my = m.y - m.spr.h / 2; q.at = 0.45; q.pose = 1;
      if (q.i === 0) { [0, 130].forEach((t, j) => setTimeout(() => { if (m.dead || G.map !== q.map) return; Fx.slash(m.x - q.f * 12, m.y - m.spr.h / 2, q.f, j ? -0.4 : 0.4, false, true); hit(q, m, 0.7); }, t)); }   // 쌍고검
      else if (q.i === 1) { Fx.slash(mx - q.f * 20, my, q.f, 0.2, true, true); Fx.nova(q.x + q.f * 46, q.y - 24, 90, ['wind']); area(q, q.x + q.f * 46, q.y - 24, 110, 1.7); G.shake = Math.max(G.shake, 3); }   // 청룡언월도
      else { Fx.beam(q.x + q.f * 10, q.y - 40, q.f, Math.max(-0.7, Math.min(0.7, (my - q.y + 40) / 160)), 190, 22, ['thunder']); live().forEach(o => { if ((o.x - q.x) * q.f > -10 && Math.abs(o.y - q.y) < 60 && Math.abs(o.x - q.x) < 210) hit(q, o, 1.3); }); }   // 장팔사모
      if (q.k2 <= 0) { q.pose = 2; q.at = 0.8;
        if (q.i === 0 && S.hp < T.hp * 0.9) { q.k2 = 9; S.hp = Math.min(T.hp, S.hp + T.hp * 0.1); X.float(G.px, G.py - 96, '유비의 인덕! 체력 +10%', q.d.col); Fx.burst(G.px, G.py - 30, 16, Fx.pal('light')); }
        else if (q.i === 1) { q.k2 = 11; X.float(q.x, q.y - q.d.h - 16, q.d.go, q.d.col, true); Fx.nova(mx, my, 150, ['wind', 'light']); area(q, mx, my, 160, 3); G.shake = Math.max(G.shake, 8); }
        else if (q.i === 2) { q.k2 = 12; X.float(q.x, q.y - q.d.h - 16, q.d.go, q.d.col, true); Fx.nova(q.x, q.y - 20, 210, ['thunder', 'fire']); live().forEach(o => { if (X.mDist(o, q.x, q.y - 20) < 230) { hit(q, o, 1.6); if (!o.def.noCC) o.stun = Math.max(o.stun || 0, 1.5); } }); G.shake = Math.max(G.shake, 9); } }
    }
    function soulTick(dt) {
      if (!souls.length || G.dead) return; const L = live().filter(m => X.mDist(m, G.px, G.py - 20) < 460), f0 = G.face || 1;
      souls.forEach((q, n) => {
        q.map = G.map; q.k -= dt; q.k2 -= dt; if (q.at > 0) q.at -= dt;
        if (!q.m || q.m.dead || !L.includes(q.m)) q.m = L.slice().sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || X.mDist(a, q.x, q.y) - X.mDist(b, q.x, q.y))[n % Math.max(1, Math.min(L.length, 3))] || L[0] || null;
        const m = q.m, side = m ? (n === 1 ? 1 : n === 2 ? -1 : q.x < m.x ? -1 : 1) : 0, gap = m ? (q.i === 2 ? 96 : 40 + m.r) : 0;
        const tx = m ? m.x + side * gap : G.px - f0 * (58 + (n % 2) * 34), ty = m ? m.y + (n - 1) * 16 + 4 : G.py + (n - 1) * 26, dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy);
        if (Math.hypot(q.x - G.px, q.y - G.py) > 620) { q.x = G.px - f0 * 40; q.y = G.py; q.m = null; return; }
        if (d > 6 && q.at <= 0.1) { const v = Math.min(d, (d > 260 ? 460 : 250) * dt); q.x += dx / d * v; q.y += dy / d * v; if (Math.abs(dx) > 4) q.f = dx > 0 ? 1 : -1; q.w += dt; } else { q.w = 0; if (!m) q.f = f0; }
        if (m && d < 26) { q.f = m.x > q.x ? 1 : -1; if (q.k <= 0) { q.k = q.d.iv; act(q, m); } }
      });
      if (souls.length === 3 && has(3) && L.some(m => m.boss) && (oath -= dt) <= 0) doOath(L.find(m => m.boss));
    }
    const crack = (m, far) => { m.ccSh = 0; m.tieAt = performance.now(); if (!far) X.send({ t: 'nds', r: X.room(), n: 9 }); title('푸른 용이 부서졌다!', '세 형제가 길을 열었다! 지금이에요'); G.flash = 0.4; Fx.nova(m.x, m.y - m.spr.h / 2, 220, ['light', 'fire']); };
    function doOath(m) {   // 도원결의: 셋이 함께 (허저에게서 되찾은 복숭아꽃이 있어야)
      oath = 22; title('도원결의!', '세 형제가 한날한시에 달려든다'); G.shake = Math.max(G.shake, 12); G.flash = 0.35;
      souls.forEach((q, i) => { q.at = 1; q.pose = 2; q.x = m.x + (i - 1) * 90; q.y = m.y + (i === 1 ? 46 : 10); q.f = i === 2 ? -1 : 1; });
      [0, 1, 2, 3].forEach(j => setTimeout(() => { if (m.dead || !G.mons.includes(m)) return; const c = [['light', 'light'], ['wind', 'light'], ['thunder', 'fire'], ['fire', 'light']][j]; if (j === 3 && m.ccSh) crack(m);   // 무적 동작과 겹쳐도 방패는 꼭 깨짐
        Fx.nova(m.x, m.y - m.spr.h / 2, 120 + j * 40, c); hit({}, m, j === 3 ? 6 : 2.5, [], { oath: true }); G.shake = Math.max(G.shake, 8); }, 250 + j * 220));
    }
    function soulFree(i) {
      if (i === 3) { X.say('도원의 복숭아꽃이 다시 피었다! 이제 보스와 싸울 때 세 형제가 「도원결의」를 써요', 5); return; }
      const c = cage(), q = mkSoul(i, c.x, c.y); souls.push(q); souls.sort((a, b) => a.i - b.i); Fx.nova(c.x, c.y - 30, 130, ['light', 'light']); setTimeout(() => X.say(`${q.d.nm}: "${q.d.free}"`, 5), 1200);
    }
    const cage = () => ({ x: G.map.w * TS / 2, y: 10.4 * TS });
    /* 영혼의 동작 영상 장면: 서 있기는 되풀이, 걷기는 걸음에, 공격은 남은 시간에 맞춤 */
    function soulClip(q, now) {
      const V = D.DBV[q.d.sheet + '_1'], b = V && X.img(q.d.sheet + '_1'); if (!b || !b.naturalHeight) return null;
      if (q.at > (q.pa || 0)) q.a0 = q.at; q.pa = q.at;
      const at = q.at > 0, k = at ? (q.pose === 2 ? 'cast' : 'atk') : q.w && V[5] ? 'walk' : 'idl', N = { cast: V[3], atk: V[2], walk: V[5], idl: V[1] }[k];
      const i = at ? Math.min(N - 1, Math.floor((1 - q.at / q.a0) * N)) : Math.floor(k === 'walk' ? q.w * N * 1.3 : now / 210 + q.i * 3) % N, im = X.img(V[0] + '_v' + k + (i + 1));
      return im && im.naturalHeight ? { im, s: 1 / b.naturalHeight / V[4] } : null;
    }
    function drawSoul(c, q, now, a) {
      const V = soulClip(q, now), n = q.at > 0 ? (q.pose === 2 ? 5 : q.at > 0.3 ? 3 : 4) : q.w ? (Math.floor(q.w * 6) % 2 ? 2 : 1) : 1, im = X.img(q.d.sheet + '_' + n) || X.img(q.d.sheet + '_1'), h = q.d.h, y = q.y - 5 - 3 * Math.sin(now / 320 + q.i * 2);
      c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, q.x, y - h * 0.4, h * 0.62, q.d.col, 0.32); c.globalCompositeOperation = 'source-over';
      if (V) { const w = V.im.naturalWidth * V.s * h, vh = V.im.naturalHeight * V.s * h; c.translate(q.x, y); if (q.f < 0) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.drawImage(V.im, -w / 2, -vh, w, vh); }
      else if (im) { const w = h * im.naturalWidth / im.naturalHeight; c.translate(q.x, y); if (q.f < 0) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.drawImage(im, -w / 2, -h, w, h); }
      c.restore(); label(c, q.d.nm, q.x, y - h - 6, q.d.col, 14);
    }

    /* ---- 병마용 물결 ---- */
    const part = m => m.nd === 'gen' ? 'g' + m.ni : m.nd === 'hub' && m.ni === 1 ? 'h2' : '';
    const plan = m => (C.WAVE[m.nk] || {})[part(m)];
    const beat = (k, p) => Math.floor(+((X.S().ndW || {})[k + '_' + p]) || 0);
    const cleared = (k, p) => { const L = (C.WAVE[k] || {})[p]; return !L || beat(k, p) >= L.length; };
    const guest = () => X.sync() === 'guest';
    function army(m, then) {   // 들어올 때: 막을 물결이 남았으면 시작 (true)
      const L = plan(m), p = part(m); if (!L || cleared(m.nk, p)) return false;
      W = { k: m.nk, p, L, i: beat(m.nk, p), st: 'wait', t: 2.4, left: 0, spT: 0, then, map: G.map, rec: p === 'h2' ? 720 : 710 };
      title(p === 'h2' ? '병마용 대군이 깨어난다!' : '흙병사들이 깨어난다!', p === 'h2' ? `문 앞을 지키는 대군 ${L.length}물결을 막아야 진시황에게 갈 수 있어요` : `물결 ${L.length}번을 막으면 장수가 나와요`); G.shake = 8;
      return true;
    }
    function spot() {
      const w = G.map.w * TS, h = G.map.h * TS, cx = w / 2, cy = h / 2;
      for (let t = 0; t < 12; t++) { const a = W.p === 'h2' ? [0, Math.PI, Math.PI / 2][Math.floor(Math.random() * 3)] : Math.random() * TAU; for (let r = 17; r > 5; r--) { const x = cx + Math.cos(a) * r * TS, y = cy + Math.sin(a) * r * TS * 0.62; if (Math.hypot(x - G.px, y - G.py) > 170 && X.stand(x, y)) return [x, y]; } }
      return [cx, cy + 3 * TS];
    }
    function batch(n) {
      const [x, y] = spot(); Fx.nova(x, y - 16, 80, ['earth', 'earth']);
      for (let i = 0; i < n; i++) {
        const last = W.i === W.L.length - 1 && W.left <= (W.p === 'h2' ? 3 : 1), d = last ? CLAY[2] : CLAY[Math.random() < 0.3 ? 1 : 0], m = X.makeMon(d, W.rec); let tx = x, ty = y;
        for (let j = 0; j < 8; j++) { const X1 = x + (Math.random() - 0.5) * 130, Y1 = y + (Math.random() - 0.5) * 90; if (X.stand(X1, Y1)) { tx = X1; ty = Y1; break; } }
        m.x = m.hx = tx; m.y = m.hy = ty; m.noRespawn = true; m.aggro = true; m.army = true; m.spd *= 1.25; if (last) { m.max = m.hp = m.max * 5; m.r = 20; } G.mons.push(m); W.left--;
      }
    }
    const doneNow = () => { const m = M(); return m && m.nk && plan(m) && cleared(m.nk, part(m)); };
    const alive = () => G.mons.filter(m => m.army && !m.dead).length;
    function armyTick(dt) {
      if (!W) return; if (W.map !== G.map || G.room) { W = null; return; } if (guest()) return;   // 파티원: 방장 것만 봄
      G.mons.forEach(m => { if (m.army && !m.dead) m.aggro = true; });
      if (W.st === 'wait') { if ((W.t -= dt) > 0) return; G.mons = G.mons.filter(m => !m.dead); W.st = 'on'; W.left = W.L[W.i]; W.spT = 0; title(`${W.i + 1}번째 물결 (${W.i + 1}/${W.L.length})`, `흙병사 ${W.left}명이 몰려온다!${W.i === W.L.length - 1 ? ' 백부장을 조심하세요' : ''}`); G.shake = 6; return; }
      const n = alive(); if (W.left > 0) { if ((W.spT -= dt) <= 0 && n < 22) { W.spT = 1.1; batch(Math.min(W.left, 6)); } return; }
      if (n) return;
      W.i++; const S = X.S(); S.ndW = S.ndW || {}; S.ndW[W.k + '_' + W.p] = W.i; X.dirty();
      if (W.i < W.L.length) { W.st = 'wait'; W.t = 2.2; X.say(`${W.i}번째 물결을 막았어요! 땅이 다시 흔들린다…`, 2.2); return; }
      const f = W.then; W = null; G.mons = G.mons.filter(m => !m.dead); G.flash = 0.3; if (f) f();
    }

    let stat = [];   // 진시황릉 길에 줄지어 선 병마용 (장식 · 길 십자와 가장자리는 비움)
    function statues() {
      stat = []; const m = M(); if (!m || m.nk !== 'xa' || m.nd === 'gen' || m.nd === 'boss') return; const w = G.map.w, h = G.map.h;
      for (let y = 4; y < h - 2; y += w > 60 ? 7 : 3) for (let x = 4; x < w - 3; x += w > 60 ? 4 : 2) { if (Math.abs(x - w / 2) < 4 || Math.abs(y - h / 2) < 3) continue; const X1 = (x + 0.5) * TS, Y1 = (y + 0.8) * TS; if ([[-24, 0], [24, 0], [0, -20], [0, 14]].every(([a, b]) => X.stand(X1 + a, Y1 + b))) stat.push({ x: X1, y: Y1, i: (x * 7 + y * 3) % 5 === 0 ? 1 : 0, f: x < w / 2 ? 1 : -1 }); }
    }
    function drawStat(c, q) { const im = X.img('xa_s' + q.i); if (!im) return; const h = 74, w = h * im.naturalWidth / im.naturalHeight; c.save(); c.fillStyle = 'rgba(29,20,12,.35)'; c.beginPath(); c.ellipse(q.x, q.y - 2, w * 0.36, 8, 0, 0, TAU); c.fill(); c.translate(q.x, q.y); if (q.f < 0) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.drawImage(im, -w / 2, -h, w, h); c.restore(); }

    /* ---- 여포 봉인 ---- */
    const rope = () => Math.min(C.ROPE, Math.floor(+X.S().lbRope || 0)), canTie = () => rope() >= C.ROPE;
    const bossOf = () => G.mons.find(m => (m.def.yeopo || m.def.jojo) && !m.dead && !m.isClone);
    const yeopo = () => G.mons.find(m => m.def.yeopo && !m.dead && !m.isClone);
    function tie(m, far) { m.seal = 1; m.sealP = 0; m.tieAt = performance.now(); title('무신의 힘을 봉인했다!', '포승줄이 여포를 묶었다! 지금은 피해가 100% 들어가요'); G.flash = 0.35; G.shake = 10; Fx.nova(m.x, m.y - m.spr.h / 2, 170, ['light', 'light']); if (!far) X.send({ t: 'nds', r: X.room(), n: m.sealN || 0 }); }
    const loose = m => { m.sealLock = 2.5; m.sealP = 0; title('여포가 포승줄을 풀어냈다!', '다시 방어 99%! 가까이 붙어서 한 번 더 묶어요'); G.shake = 14; Fx.nova(m.x, m.y - 40, 220, ['fire', 'fire']); };
    function sealTick(dt) {
      const m = yeopo(); if (!m) return; m.sealN = m.sealN || 0; if (m.sealLock > 0) m.sealLock -= dt;
      if (m.seal) { m.inv2 = 0; if (m.cast && m.cast.k === 'leap' && !m.cast.done) m.cast = null; if (!m.cast) m.hidden = false; }   // 묶인 동안에는 도약도 무적도 통하지 않음 (피해 100%)
      const lim = C.BREAK[m.sealN]; if (m.seal && lim && !guest() && m.hp <= m.max * lim + 1) { m.seal = 0; m.sealN++; loose(m); return; }
      if (m.seal || !canTie() || G.dead) return;
      if (!(m.sealLock > 0) && X.mDist(m, G.px, G.py - 20) < 150) { m.sealP = (m.sealP || 0) + dt; if (m.sealP >= 1.2) tie(m); } else m.sealP = Math.max(0, (m.sealP || 0) - dt * 0.5);
    }

    // 여포: 묶여 있어도 정해진 체력(66% · 33%) 아래로는 한 번에 못 내려감 → 풀려남
    const stopAt = (m, v) => { const lim = C.BREAK[m.sealN || 0]; return lim && m.hp - v < m.max * lim ? Math.max(0, m.hp - m.max * lim) : v; };
    function wall(m, v) {   // 조조: 반피에서 멈추고 푸른 용이 감쌈 (방장 · 혼자일 때)
      if (m.ccUsed || m.hp - v > m.max * 0.5) return v; if (guest()) return Math.max(0, m.hp - m.max * 0.5);
      m.ccUsed = 1; m.ccSh = 1; oath = Math.min(oath, 4); title('천하의 야망', '푸른 용이 조조를 감쌌다! 세 형제의 「도원결의」로 깨뜨려요'); G.shake = 10; return Math.max(0, m.hp - m.max * 0.5);
    }
    const dot = (m, v) => (m.isClone ? v : m.def.spot ? Math.round(v * cutK()) : m.def.yeopo ? (m.seal ? Math.round(stopAt(m, v)) : Math.round(v * C.CUT)) : m.def.jojo ? (m.ccSh ? Math.round(v * 0.1) : Math.round(wall(m, v))) : v);   // 화상 · 독
    const net = (m, v) => (m.isClone ? v : m.def.yeopo ? (m.seal ? stopAt(m, v) : v) : m.def.jojo && !m.ccSh ? wall(m, v) : v);   // 파티원이 준 피해 (줄이는 것은 그쪽에서 이미 함)

    /* ---- 방 바닥의 자리 밟기: 항우의 화톳불 넷 · 팔진도의 문 여덟 ---- */
    let P = null; const SONGS = ['동쪽 노래', '남쪽 노래', '서쪽 노래', '북쪽 노래'], FIRE = () => P.kind !== 'gate', CF = () => (P.kind === 'song' ? C.SONG : TOR() ? C.TORCH : C.GATE), TOR = () => !!C.TRI[P.kind], TX = () => C.TRI[P.kind];   // TRI = 자리 셋을 켜는 규칙 (횃불 · 신호 깃발, wars.js)
    const spotBoss = () => G.mons.find(m => m.def.spot && !m.dead && !m.isClone);
    const shuffle = () => { const a = [0, 1, 2, 3, 4, 5, 6, 7]; for (let i = 7; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function spotIn() { P = null; const m = M(), N = m && m.nd === 'boss' && D.ND[m.nk].boss.spot; if (!N) return; const T3 = !!C.TRI[N], n = N === 'song' ? 4 : T3 ? 3 : 8, el = D.ND[m.nk].art ? D.ND[m.nk].art.boss.el : [20, 16, 14, 7.4];
      P = { kind: N, map: G.map, on: Array(n).fill(0), open: 0, hold: 0, at: -1, ids: N === 'gate' ? shuffle() : T3 ? [0, 1, 2] : [0, 1, 2, 3], L: Array.from({ length: n }, (_, i) => { const a = (i + 0.5) * TAU / n; return { x: (el[0] + Math.cos(a) * el[2] * 0.74) * TS, y: (el[1] + Math.sin(a) * el[3] * 0.72) * TS }; }) }; }
    const good = i => P.ids[i] < C.GATE.good, cutK = () => (!P ? 1 : P.open > 0 ? 1 : FIRE() ? CF().cut[P.on.filter(Boolean).length] : C.GATE.cut);
    function press(i) {   // 방장(혼자)만 부름
      if (!P || P.open > 0 || P.on[i] || !(i >= 0 && i < P.L.length)) return; P.on[i] = 1;
      if (FIRE() ? P.on.every(Boolean) : good(i)) P.open = CF().sec; show(i);
    }
    function show(i) { const q = P.L[i]; Fx.nova(q.x, q.y - 20, 90, FIRE() ? ['fire', 'light'] : good(i) ? ['light', 'light'] : ['dark', 'dark']); G.shake = Math.max(G.shake, 5);
      if (TOR()) { const n = P.on.filter(Boolean).length; P.open > 0 ? title(TX().open[0], `${TX().open[1]} ${C.TORCH.sec}초 동안 피해가 100% 들어가요`) : title(`${TX().nm} ${n}/3`, `${TX().part} 지금 피해 ${Math.round(cutK() * 100)}%`); }
      else if (P.kind === 'song') { const n = P.on.filter(Boolean).length; P.open > 0 ? title('사면초가!', `사방에서 초나라 노래가 울린다! ${C.SONG.sec}초 동안 피해가 100% 들어가요`) : title(`초나라 노래 ${n}/4`, `항우의 기세가 꺾인다! 지금 피해 ${Math.round(cutK() * 100)}%`); }
      else if (good(i)) title(`${C.GATE.names[P.ids[i]]}! 팔진도가 열렸다`, `${C.GATE.sec}초 동안 피해가 100% 들어가요`); else title(`${C.GATE.names[P.ids[i]]}… 나쁜 문이다`, '생문, 개문, 휴문을 찾아요'); }
    function shut() { P.open = 0; P.on.fill(0); if (P.kind === 'gate') P.ids = shuffle(); if (TOR()) { title(TX().shut[0], TX().shut[1]); return; } title(P.kind === 'song' ? '노랫소리가 잦아들었다' : '팔진도가 다시 움직인다', P.kind === 'song' ? '항우의 기세가 되살아났다! 화톳불을 다시 켜요' : '문의 자리가 바뀌었다! 좋은 문을 다시 찾아요'); }
    function spotTick(dt) {
      if (!P || P.map !== G.map || !spotBoss()) return; const here = P.L.findIndex(q => Math.hypot(q.x - G.px, (q.y - G.py) / 0.7) < 52);
      if (P.open > 0) { P.skip = here; P.at = -1; P.hold = 0; P.open -= dt; if (P.open <= 0) { if (guest()) P.open = 0; else shut(); } return; }
      if (G.dead) return; if (here !== P.skip) P.skip = -1;   // 닫힐 때 서 있던 자리는 한 번 나갔다 와야 밟힘
      const C1 = CF(), i = here >= 0 && here !== P.skip && !P.on[here] ? here : -1;
      if (i !== P.at) { P.at = i; P.hold = 0; } if (i < 0 || (P.hold += dt) < C1.hold) return; P.hold = 0; P.at = -1;
      if (P.kind === 'gate' && !good(i)) { const S = X.S(), n = Math.round(X.ST().hp * C.GATE.hurt); S.hp = Math.max(1, S.hp - n); X.float(G.px, G.py - 80, '−' + n, '#FF8AA0', true); G.flash = 0.3; }
      if (guest()) { X.send({ t: 'nds', r: X.room(), n: 20 + i }); P.at = -2; } else press(i);
    }
    function spotNet(a) {   // 파티원: 방장 것 그대로
      if (!P) return; const on = P.on.slice(), was = P.open; if (Array.isArray(a[2]) && a[2].length === P.ids.length) P.ids = a[2].map(v => Math.max(0, Math.min(7, Math.floor(+v) || 0)));
      P.on = P.on.map((_, i) => (+a[0] >> i & 1)); P.open = Math.max(0, +a[1] || 0) / 10; const i = P.on.findIndex((v, j) => v && !on[j]);
      if (i >= 0) show(i); else if (was > 0 && !P.open) title(TOR() ? TX().shut[0] : P.kind === 'song' ? '노랫소리가 잦아들었다' : '팔진도가 다시 움직인다', '자리를 다시 밟아요');
    }
    function drawSpots(c, now) {
      if (!P || P.map !== G.map || !spotBoss()) return; const C1 = CF();
      P.L.forEach((q, i) => { const on = P.on[i], lit = P.open > 0, bad = P.kind === 'gate' && on && !good(i), col = bad ? '#FF7A90' : on || lit ? '#7CFFB2' : '#FFD23F';
        ring(c, q.x, q.y, 50, '#1D2340', 8, 0.5); ring(c, q.x, q.y, 50, col, 4, 0.75 + 0.2 * Math.sin(now / 220 + i));
        if (P.at === i && P.hold > 0) { c.save(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 6; c.beginPath(); c.ellipse(q.x, q.y, 50, 27, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, P.hold / C1.hold)); c.stroke(); c.restore(); }
        if (P.kind === 'song' && (on || lit)) [0, 1, 2].forEach(j => { const t = (now / 1400 + j / 3 + i * 0.2) % 1; c.save(); c.globalAlpha = 1 - t; label(c, j % 2 ? '♪' : '♬', q.x + 16 * Math.sin(t * 6 + j * 2), q.y - 74 - t * 60, '#FFE9A0', 22); c.restore(); });
        label(c, TOR() ? TX().nm : P.kind === 'song' ? SONGS[i] : C.GATE.names[P.ids[i]], q.x, q.y + 38, col, 16); });
    }
    function spotObjs(L, now) { if (!P || P.map !== G.map || !spotBoss()) return; P.L.forEach((q, i) => L.push({ y: q.y - 6, drp: c => (P.kind === 'flag' || P.kind === 'wind' ? drawFlag(c, q, now, P.on[i] || P.open > 0, i) : P.kind === 'lamp' ? drawLamp(c, q, now, P.on[i] || P.open > 0, i) : FIRE() ? drawFire(c, q, now, P.on[i] || P.open > 0, i) : drawGate(c, q, now, P.on[i], good(i))) })); }
    function drawFire(c, q, now, on, i) { c.save(); c.fillStyle = '#1D2340'; c.fillRect(q.x - 24, q.y - 26, 48, 8); c.fillStyle = '#8A4A22'; [[-20, 12], [-6, 16], [8, 12]].forEach(([x, w]) => c.fillRect(q.x + x, q.y - 24, w, 20)); c.fillStyle = '#FFB04A'; c.fillRect(q.x - 22, q.y - 26, 44, 4);
      if (on) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, q.x, q.y - 44, 60, '#FF9A3D', 0.55); [['#FF6A2A', 20, 46], ['#FFB03D', 14, 34], ['#FFF0A0', 7, 20]].forEach(([k, w, h]) => { const f = 1 + 0.14 * Math.sin(now / 80 + i * 2 + w); c.fillStyle = k; c.beginPath(); c.moveTo(q.x - w, q.y - 26); c.quadraticCurveTo(q.x - w, q.y - 26 - h * 0.6, q.x + 4 * Math.sin(now / 130 + i), q.y - 26 - h * f); c.quadraticCurveTo(q.x + w, q.y - 26 - h * 0.6, q.x + w, q.y - 26); c.fill(); }); } c.restore(); }
    function drawFlag(c, q, now, on, i) {   // 신호 깃발 (대마도 정벌)
      const y = on ? q.y - 112 : q.y - 52, w = (k, x) => Math.sin(now / 160 + k * 1.3 + i) * x; c.save(); c.fillStyle = '#1D2340'; c.fillRect(q.x - 5, q.y - 122, 10, 122); c.fillStyle = '#B07A3E'; c.fillRect(q.x - 3, q.y - 120, 6, 118); c.fillStyle = '#FFD23F'; c.beginPath(); c.arc(q.x, q.y - 124, 6, 0, TAU); c.fill();
      if (on) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, q.x + 30, y + 16, 62, '#FFB04A', 0.4); c.globalCompositeOperation = 'source-over'; }
      c.beginPath(); c.moveTo(q.x + 3, y); c.quadraticCurveTo(q.x + 26, y - 6 + w(0, 5), q.x + 56, y + 4 + w(1, 7)); c.lineTo(q.x + 50, y + 18 + w(2, 5)); c.lineTo(q.x + 56, y + 34 + w(1, 7)); c.quadraticCurveTo(q.x + 26, y + 26 + w(0, 5), q.x + 3, y + 34); c.closePath(); c.fillStyle = on ? '#E8402E' : '#8E3A52'; c.fill(); c.strokeStyle = '#1D2340'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#FFE08A'; c.beginPath(); c.arc(q.x + 26, y + 16 + w(0, 3), 7, 0, TAU); c.fill(); c.restore(); }
    function drawLamp(c, q, now, on, i) {   // 뱃길을 밝히는 등불 (원나라의 일본 원정)
      const sw = Math.sin(now / 420 + i * 2) * 5, x = q.x + 22 + sw, y = q.y - 84; c.save(); c.fillStyle = '#1D2340'; c.fillRect(q.x - 6, q.y - 118, 12, 118); c.fillRect(q.x - 6, q.y - 118, 36, 9); c.fillStyle = '#A8703A'; c.fillRect(q.x - 3, q.y - 115, 6, 112); c.fillRect(q.x - 3, q.y - 115, 30, 4); c.strokeStyle = '#1D2340'; c.lineWidth = 3; c.beginPath(); c.moveTo(q.x + 24, q.y - 110); c.lineTo(x, y - 14); c.stroke();
      if (on) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y + 4, 92 + 6 * Math.sin(now / 140 + i), '#FFD07A', 0.6); c.globalCompositeOperation = 'source-over'; }
      c.fillStyle = '#1D2340'; c.fillRect(x - 15, y - 16, 30, 40); c.fillStyle = on ? '#FFE9A0' : '#5A3E78'; c.fillRect(x - 11, y - 10, 22, 28); c.fillStyle = on ? '#FF9A3D' : '#7A5AA0'; c.fillRect(x - 4, y - 2, 8, 14); c.fillStyle = '#C8402E'; c.fillRect(x - 15, y - 16, 30, 6); c.fillRect(x - 15, y + 18, 30, 6); c.restore(); }
    function drawGate(c, q, now, on, ok) { const col = on ? (ok ? '#7CFFB2' : '#FF7A90') : '#9AF0DC', B = (x, y, w, h, k) => { c.fillStyle = '#12302E'; c.fillRect(q.x + x - 2, q.y + y - 2, w + 4, h + 4); c.fillStyle = k; c.fillRect(q.x + x, q.y + y, w, h); };
      c.save(); c.globalAlpha = 0.28 + 0.12 * Math.sin(now / 300); c.fillStyle = col; c.fillRect(q.x - 24, q.y - 74, 48, 74); c.globalAlpha = 1; B(-36, -78, 13, 78, '#3E8E82'); B(23, -78, 13, 78, '#3E8E82'); B(-44, -92, 88, 14, '#55B0A0'); B(-34, -78, 4, 74, '#7AD0C0'); B(25, -78, 4, 74, '#7AD0C0'); c.restore(); }

    /* ---- hitMon 에서: 받는 피해 바꾸기 ---- */
    function dmg(m, v, opt) {
      if (m.def.yeopo && !m.isClone) {
        if (!m.seal) { X.imm(m, canTie() ? '방어 99%! 가까이 붙어서 묶어요' : `방어 99%! 포승줄이 필요해요 (${rope()}/${C.ROPE})`, '#FFD23F'); return v * C.CUT; }
        return stopAt(m, v); }
      if (m.def.jojo && !m.isClone) {
        if (m.ccSh) { X.imm(m, '푸른 용의 방패! −90%', '#7FB0FF'); return v * 0.1; } return wall(m, v); }
      if (m.def.spot && !m.isClone) { const k = cutK(); if (k < 0.5) X.imm(m, C.TRI[m.def.spot] ? `${C.TRI[m.def.spot].imm[0]} 피해 ${Math.round(k * 100)}% · ${C.TRI[m.def.spot].imm[1]}` : m.def.spot === 'song' ? `패왕의 기세! 피해 ${Math.round(k * 100)}% · 화톳불에 서요` : '팔진도가 지킨다! 피해 10% · 좋은 문을 찾아요', '#FFD23F'); return v * k; }
      return v;
    }

    return {
      dmg, dot, net, cleared, rope, army, soulFree, alive, souls: () => souls, wave: () => W, tie,
      block: k => (cleared(k, 'h2') ? '' : '문 앞의 병마용 대군을 모두 막아야 황릉 문이 열려요'),
      win(k) {   // 보스를 이김 → 이긴 화면에 붙일 말
        const S = X.S(); if (S.ndW) Object.keys(S.ndW).forEach(q => { if (q.startsWith(k + '_')) delete S.ndW[q]; });
        if (k === 'cc') { souls = []; const a = rope(); if (a >= C.ROPE) return ''; S.lbRope = Math.min(C.ROPE, a + Math.max(1, X.tier())); return S.lbRope >= C.ROPE ? '「도원결의의 포승줄」 완성! 개봉의 여포를 묶을 수 있어요' : `포승줄 가닥을 얻었다 (${S.lbRope}/${C.ROPE})`; } return ''; },
      reset(k) { const S = X.S(); if (S.ndW) Object.keys(S.ndW).forEach(q => { if (q.startsWith(k + '_')) delete S.ndW[q]; }); if (k === 'cc') souls = []; },
      note: k => (k !== 'lb' && k !== 'cc' ? '' : `<p style="margin:0 0 8px;padding:7px 10px;border:2px solid ${canTie() ? '#5FE08A' : '#FFD23F'};border-radius:10px;background:#1A2148;color:#FFF6D8">🪢 <b style="color:#FFD23F">도원결의의 포승줄</b> ${canTie() ? '<b style="color:#7CFFB2">가지고 있어요</b>' : `<b>${rope()}/${C.ROPE} 가닥</b>`} · ${k === 'lb' ? (canTie() ? '여포에게 가까이 붙으면 저절로 묶어요. 묶인 동안 피해가 100% 들어가요' : '여포는 방어가 99%라 포승줄이 꼭 있어야 해요. 낙양의 조조 던전에서 얻어요') : '조조를 이길 때마다 Lv1은 1가닥, Lv2는 2가닥, Lv3은 3가닥을 얻어요. 개봉의 여포를 묶는 데 써요'}</p>`),
      msg(m) { if (m.t !== 'nds' || m.r !== X.room()) return; if (+m.n >= 20) { if (!guest()) press(+m.n - 20); return; } if (+m.n === 9) { const j = G.mons.find(q => q.def.jojo && !q.dead && !q.isClone); if (j && j.ccSh) crack(j, true); return; } const b = yeopo(); if (b && !b.seal && (b.sealN || 0) === (+m.n || 0)) tie(b, true); },
      spots: () => P, press,
      state() { if (P && P.map === G.map && spotBoss()) return { np: [P.on.reduce((a, v, i) => a | (v ? 1 << i : 0), 0), Math.round(P.open * 10), P.ids] }; const b = bossOf(); return b ? { nb: [b.seal ? 1 : 0, b.sealN || 0, b.ccSh ? 1 : 0, b.ccUsed ? 1 : 0] } : W && W.map === G.map ? { nw: [W.i, W.L.length, W.left, W.st === 'on' ? 1 : 0] } : doneNow() ? { nw: [plan(M()).length, 0, 0, 2] } : 0; },
      stateIn(x) { if (x && Array.isArray(x.np)) spotNet(x.np); shown = Array.isArray(x && x.nw) ? { a: x.nw, at: performance.now() } : null; const m = M(); if (shown && m && plan(m)) { const i = Math.min(plan(m).length, Math.floor(+x.nw[0]) || 0), S = X.S(); if (i > beat(m.nk, part(m))) { S.ndW = S.ndW || {}; S.ndW[m.nk + '_' + part(m)] = i; X.dirty(); } if (W) { W.i = i; if (i >= W.L.length) { const f = W.then; W = null; if (m.nd === 'hub' && f) f(); } } }   // 파티원도 막은 물결을 함께 적음
        const a = x && x.nb, b = Array.isArray(a) && bossOf(); if (!b || performance.now() - (b.tieAt || 0) < 1500) return;   // 방금 내가 묶은(깬) 것은 방장에게 닿을 때까지 그대로
        if (b.def.yeopo) { if (b.seal && !a[0]) loose(b); else if (!b.seal && a[0]) tie(b, true); b.sealN = +a[1] || 0; b.seal = a[0] ? 1 : 0; }
        else { if (!b.ccSh && a[2]) { oath = Math.min(oath, 4); title('천하의 야망', '푸른 용이 조조를 감쌌다! 세 형제의 「도원결의」로 깨뜨려요'); } b.ccSh = a[2] ? 1 : 0; b.ccUsed = a[3] ? 1 : 0; } },
      tick(dt) { const m = M(); if (G.map !== mapWas) { mapWas = G.map; shown = null; soulIn(); statues(); spotIn(); if (W && W.map !== G.map) W = null; } if (!m || !m.nk) return; if (m.nk === 'cc') soulTick(dt); armyTick(dt); if (m.nk === 'lb') sealTick(dt); if (P) spotTick(dt); },
      list(L, now) { const m = M(); if (!m || !m.nk) return; stat.forEach(q => { if (Math.abs(q.x - G.px) < 900 && Math.abs(q.y - G.py) < 620) L.push({ y: q.y, drp: c => drawStat(c, q) }); }); spotObjs(L, now); if (m.nk !== 'cc') return; souls.forEach(q => L.push({ y: q.y, drp: c => drawSoul(c, q, now, 0.92) }));
        if (m.nd === 'gen' && m.ni < 3 && !has(m.ni)) { const p = cage(), q = { i: m.ni, d: SOUL[m.ni], x: p.x, y: p.y, f: 1, at: 0, w: 0 }; L.push({ y: p.y, drp: c => { drawSoul(c, q, now, 0.55); c.save(); c.strokeStyle = '#7FB0FF'; c.lineWidth = 4; c.globalAlpha = 0.85; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(p.x + i * 15, p.y - q.d.h - 12); c.lineTo(p.x + i * 15, p.y + 6); c.stroke(); } c.strokeRect(p.x - 50, p.y - q.d.h - 14, 100, q.d.h + 22); c.restore(); } }); } },
      draw(c, now, view) {   // 화면 위 알림 막대 · 봉인 밧줄 · 푸른 용 방패
        const m = M(); if (!m || !m.nk) return; drawSpots(c, now);
        const st = guest() ? shown && now - shown.at < 3000 && shown.a : W && [W.i, W.L.length, W.left, W.st === 'on' ? 1 : 0];
        if (st && st[3] !== 2 && !(G.title && G.title.t < 2.2)) { const n = alive() + st[2], x = view.x + view.w / 2, y = view.y + 84; c.save(); c.fillStyle = 'rgba(29,35,64,.86)'; c.strokeStyle = '#FFD23F'; c.lineWidth = 2; c.beginPath(); c.rect(x - 140, y - 17, 280, 34); c.fill(); c.stroke(); c.restore(); label(c, st[3] ? `병마용 물결 ${st[0] + 1}/${st[1]} · 남은 병사 ${n}` : `곧 ${st[0] + 1}번째 물결이 와요`, x, y + 1, '#FFE9A0', 17); }
        G.mons.forEach(b => { if (b.dead || b.isClone) return; const h = b.spr.h;
          if (b.def.jojo && b.ccSh) { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, b.x, b.y - h / 2, h * 0.62, '#4A8CFF', 0.4 + 0.1 * Math.sin(now / 160)); c.restore(); [0, 1, 2].forEach(i => ring(c, b.x, b.y - h * (0.25 + i * 0.25), h * 0.42 + 8 * Math.sin(now / 200 + i * 2), '#9CC8FF', 5, 0.85)); }
          if (!b.def.yeopo) return;
          if (b.seal) { [0.28, 0.42, 0.56].forEach((k, i) => { ring(c, b.x, b.y - h * k, h * 0.27 + 2 * Math.sin(now / 240 + i), '#6A4420', 9, 0.95); ring(c, b.x, b.y - h * k, h * 0.27 + 2 * Math.sin(now / 240 + i), '#F0C870', 5, 1); }); label(c, '봉인! 피해 100%', b.x, b.y - h - 20, '#7CFFB2', 16); }
          else { label(c, '방어 99%', b.x, b.y - h - 20, '#FF9AA6', 16); if (canTie()) { ring(c, b.x, b.y, 150, '#FFD23F', 3, 0.35 + 0.2 * Math.sin(now / 200)); if (b.sealP > 0) { const p = Math.min(1, b.sealP / 1.2); c.save(); c.strokeStyle = '#FFD23F'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(b.x, b.y - h / 2, h * 0.4, -Math.PI / 2, -Math.PI / 2 + TAU * p); c.stroke(); c.beginPath(); c.lineWidth = 4; c.strokeStyle = '#E0B060'; c.moveTo(G.px, G.py - 30); c.quadraticCurveTo((G.px + b.x) / 2, Math.min(G.py, b.y) - 90, b.x, b.y - h / 2); c.stroke(); c.restore(); } } }
        });
      }
    };
  }
  window.GoRPGChinaDG = { engine };
})();
