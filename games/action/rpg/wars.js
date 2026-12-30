/* =========================================================
 * skillcom RPG — 시간의 전쟁 (선생님 2026-12-30 「임진왜란 틀에서 벗어나 이 시기 전, 후의 전쟁을 다 넣자」)
 *  시간의 요괴가 시간선을 부수어 임진왜란 앞뒤의 싸움터가 조각으로 흩어졌다는 이야기. 계획·역사 출처 = Claude Doc 「Skillcom RPG 「시간의 전쟁」 계획」
 *  ① 전쟁 15가지 = WAR (「전쟁의 기억」 책이 이 표를 그대로 보여 줌) · 던전 5 + 싸움터 10
 *  ② 황산대첩 던전(남원) = newdg.js 틀. 보스 방의 횃불 셋(torch)은 cndg.js 의 사면초가와 같은 규칙
 *  ③ 싸움터 = 원래 있는 사냥터에 「조각난 시간」이 열림 → 물결 셋 + 적장 (BF 에 한 줄 더하면 새 싸움터가 생김)
 *  적은 모두 요괴왕이 옛 기억으로 빚은 「그림자 군사」. 이겨도 역사는 바뀌지 않고, 잊힌 사람들의 기억을 되찾음
 *  저장 = S.war { 싸움터: [이긴 횟수, 마지막으로 큰 상을 받은 날] } · 던전은 원래 기록(S.hgAt)을 봄
 *  weapons.js · cndg.js 다음, world.js 앞에서 부를 것
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, add = D.ndAdd, sheet = D.ndSheet;
  const pic = (img79, name, h, kind, c, el) => ({ name, img79, h, dot: true, shape: kind === 'shoot' ? 'gunner' : 'ashigaru', colors: { a: c, b: '#1D2340', c: '#F0C8A0', d: '#FFD23F' }, kind, el: el || null, human: true });

  /* ───── ① 전쟁 15가지 (해 순서) ─────  id · 해 · 이름 · 누가 · 왜 · 어떻게 끝났나 · 곳 · at(여는 곳 id) · dg(던전 키) · on(열림) */
  const WAR = [
    { id: 'bg', y: '663년', n: '백강 전투', who: '백제 부흥군과 왜 / 신라와 당나라', why: '백제가 무너진 뒤, 부흥군이 왜의 배와 군사를 불러 나라를 되찾으려 했어요.', end: '백강 어귀의 네 번 싸움에서 왜의 배가 불타고, 백제 부흥 운동은 힘을 잃었어요.', p: '부여' },
    { id: 'wn', y: '1274년과 1281년', n: '원나라의 일본 원정', who: '원나라와 고려 / 일본', why: '원나라가 일본을 굴복시키려고 고려에 배와 군사를 내게 했어요.', end: '두 번 모두 거센 바람과 일본의 저항에 막혀 물러났어요. 배를 짓고 끌려간 고려 백성의 고생이 컸어요.', p: '후쿠오카', big: 1 },
    { id: 'hg', y: '1380년', n: '황산대첩', who: '고려 / 왜구', why: '배를 잃은 왜구가 내륙으로 들어와 남원 운봉까지 마을을 휩쓸었어요.', end: '이성계가 이두란과 함께 젊은 적장 아지발도를 활로 쓰러뜨리고 크게 이겼어요.', p: '남원', at: 'v5', dg: 'hg', big: 1, on: 1 },
    { id: 'dm', y: '1419년', n: '대마도 정벌', who: '조선 / 대마도의 왜구', why: '왜구가 충청도와 황해도 바닷가를 노략질하자 상왕 태종이 군사를 보냈어요.', end: '이종무가 이끈 조선군이 대마도에 올랐다가 돌아왔고, 그 뒤 대마도주가 화해를 청했어요.', p: '이즈하라', big: 1 },
    { id: 'sp', y: '1510년', n: '삼포왜란', who: '조선 / 삼포에 살던 왜인과 대마도', why: '부산포, 제포, 염포에 살던 왜인이 단속에 불만을 품고 대마도의 도움을 받아 일어났어요.', end: '조선군이 곧 가라앉혔고, 1512년 임신약조로 오가는 배와 쌀을 크게 줄였어요.', p: '거제' },
    { id: 'em', y: '1555년', n: '을묘왜변', who: '조선 / 왜구', why: '왜구의 배 수십 척이 전라도 달량포로 쳐들어와 여러 고을을 빼앗았어요.', end: '영암에서 조선군이 이겨 왜구가 물러났고, 이 일로 비변사가 늘 여는 관청이 되었어요.', p: '영암 월출산' },
    { id: 'cg', y: '1561년', n: '척계광의 태주 싸움', who: '명나라 / 왜구', why: '왜구가 중국 절강 바닷가를 휩쓸자 척계광이 농부와 광부를 뽑아 새 군대를 길렀어요.', end: '열두 사람이 한 몸처럼 움직이는 원앙진으로 태주에서 거듭 이겼어요. 이 전법은 임진왜란 때 조선에도 전해졌어요.', p: '영파' },
    { id: 'nd', y: '1583년과 1587년', n: '니탕개의 난과 녹둔도 싸움', who: '조선 / 두만강 건너 여진', why: '1583년에 니탕개가 이끈 여진이 6진을 쳤고, 1587년 가을에는 여진이 두만강 어귀 녹둔도의 추수를 노렸어요.', end: '녹둔도에서는 조산보 만호 이순신과 경흥 부사 이경록이 쫓아가 붙잡힌 백성을 되찾았어요. 그래도 피해가 커서 이순신은 벼슬 없이 싸우는 백의종군을 하게 되었어요.', p: '두만강 상류', at: 'f64', on: 1 },
    { id: 'rk', y: '1609년', n: '사쓰마의 류큐 침공', who: '류큐 왕국 / 일본 사쓰마', why: '남쪽 바다의 무역을 손에 넣으려는 사쓰마가 오키나와의 류큐 왕국으로 배를 보냈어요.', end: '류큐의 쇼네이 왕이 붙잡혀 갔다가 돌아왔고, 류큐는 왕국을 지키면서도 사쓰마의 지배를 받게 되었어요.', p: '나하' },
    { id: 'sr', y: '1619년', n: '사르후 전투', who: '명나라와 조선 / 후금', why: '누르하치의 후금이 명나라에 맞서자 명나라가 조선에도 군사를 청했어요.', end: '네 길로 나뉜 명나라 군대가 차례로 무너졌어요. 조선의 김응하는 버드나무 아래에서 끝까지 싸우다 쓰러졌고, 강홍립은 남은 군사와 함께 항복했어요.', p: '건주여진 땅', big: 1 },
    { id: 'jm', y: '1627년', n: '정묘호란', who: '조선 / 후금', why: '명나라와 가까운 조선을 묶어 두려고 후금이 압록강을 건넜어요.', end: '안주성의 남이흥이 끝까지 지키다 목숨을 잃었고, 두 나라는 형제의 맹약을 맺었어요.', p: '안주' },
    { id: 'bj', y: '1636년과 1637년', n: '병자호란', who: '조선 / 청나라', why: '나라 이름을 바꾼 청나라가 임금과 신하의 사이를 요구했고 조선이 받아들이지 않았어요.', end: '인조가 남한산성에서 사십여 일을 버티다 항복했어요. 많은 백성이 청나라로 끌려갔어요.', p: '한양과 남한산성', big: 1 },
    { id: 'sh', y: '1644년', n: '산해관 싸움', who: '이자성의 군대 / 오삼계와 청나라', why: '이자성이 북경을 차지해 명나라가 무너지자, 산해관을 지키던 오삼계가 청나라에 손을 내밀었어요.', end: '이자성이 크게 지고, 청나라가 산해관을 지나 북경으로 들어갔어요.', p: '산해관' },
    { id: 'ns', y: '1654년과 1658년', n: '나선정벌', who: '조선과 청나라 / 러시아', why: '흑룡강으로 내려온 러시아 사람들과 청나라가 부딪치자 청나라가 조선의 조총수를 청했어요.', end: '변급과 신유가 이끈 조선 조총수들이 두 번 모두 이기고 돌아왔어요.', p: '송화강' },
    { id: 'cj', y: '1894년', n: '청일전쟁', who: '청나라 / 일본', why: '동학 농민군이 일어났을 때 조선에 들어온 두 나라 군대가 조선을 두고 맞붙었어요.', end: '성환과 평양 같은 조선 땅에서 싸움이 벌어져 백성의 피해가 컸고, 일본이 이겨 조선에 더 깊이 끼어들었어요.', p: '천안과 아산' }
  ];

  /* ───── ② 황산대첩 던전 (남원 운봉) ─────
   *  고려사·태조실록: 왜구가 황산 북서쪽 정산 봉우리에 진을 치고, 온몸을 갑옷으로 감싼 열대여섯 살 장수 아지발도가 앞장섬.
   *  이성계가 투구 꼭지를 맞혀 떨어뜨리자 이두란이 쏘아 쓰러뜨림 · 냇물이 엿새 이레 동안 붉었다는 피바위 이야기 → 횃불을 밝혀 투구를 벗기는 규칙, 붉은 바위 냇가 */
  D.ND_IMG.push('fo_wokou', 'fo_jurchen_bow', 'fo_jurchen_hunt', 'fo_jurchen_lance'); ['hg_yi', 'hg_sun', 'hg_mani'].forEach(s => { for (let i = 1; i <= 6; i++) D.ND_IMG.push(s + '_' + i); });
  const WG = [{ f: 'k423', as: pic('fo_wokou', '그림자 왜구', 74, 'aggro', '#3A5A8A', 'water') }, { f: 'k342', as: pic('wae_bow', '그림자 왜구 궁수', 72, 'shoot', '#7A5A3A', 'wind') }, { f: 'k347', as: pic('wae_spear', '그림자 왜구 창병', 76, 'aggro', '#6A3A3A', 'dark') }];
  const el = [20, 16, 14.6, 7.2];
  add({
    k: 'hg', name: '황산대첩 던전', home: '남원', region: 4, icon: '🌕', color: '#FFE08A', img: 'hg_boss_1', bx: 0.55, lv: { mob: [250, 285], gen: 450, boss: 700 },
    key: { name: '고려의 북', gate: '황산 목책', open: '북소리에 황산 목책이 열렸다! 북쪽 골짜기로', col: '#FFE08A' },
    txt: { hub: ['서쪽 칼잡이 대장 · 동쪽 긴 창 대장', '서쪽 궁수 대장 · 동쪽 철퇴 장사'], bossSub: '횃불 셋을 밝히면 이성계가 투구를 맞혀요',
      win: '아지발도의 그림자가 달빛 속으로 흩어졌다!', done: '운봉 들판에 달빛이 돌아왔어요. 대장 넷을 다시 이기고 고려의 북을 모으면 또 도전할 수 있어요', first: '황산대첩의 기억을 처음으로 되찾았어요!' },
    rooms: { in: '운봉 고갯길', h1: '불탄 마을 갈림길', r0: '빼앗긴 들길', g0: '달구지가 남은 들판', r1: '왜구가 지나간 숲길', g1: '왜구의 진영', r2: '인월 가는 길', h2: '황산 목책 앞', r3: '람천 냇길', g2: '붉은 바위 냇가', r4: '정산봉 오르막', g3: '정산봉 산등성이', boss: '황산 골짜기' },
    path: {
      in: { lv: 250, mob: [WG[0], WG[1], WG[2]], tree: 9, rock: 4, pond: 0 }, r0: { lv: 262, mob: [WG[0], WG[2], WG[1]], tree: 4, rock: 4, pond: 2 }, r1: { lv: 262, mob: [WG[1], WG[0], WG[2]], tree: 13, rock: 3, pond: 1 },
      r2: { lv: 272, mob: [WG[2], WG[0], WG[1]], tree: 7, rock: 5, pond: 1 }, r3: { lv: 285, mob: [WG[0], WG[1], WG[2]], tree: 6, rock: 4, pond: 7 }, r4: { lv: 285, mob: [WG[2], WG[1], WG[0]], tree: 5, rock: 11, pond: 0 }
    },
    art: { g0: { img: 'arena_hg_g0', mood: 'dust', el }, g1: { img: 'arena_hg_g1', el }, g2: { img: 'arena_hg_g2', el: [19.4, 15.8, 12.8, 6.2], blk: [[20, 20, 26, 22]] }, g3: { img: 'arena_hg_g3', el: [20, 16.6, 14, 6.8] }, boss: { img: 'arena_hg_boss', el: [20, 15.8, 14, 6.6] } },
    gens: [
      Object.assign(sheet('hg_g0', 290), { name: '왜구 칼잡이 대장', el: 'fire', light: '#FF9A5A', baseCol: '#FF9A5A', colors: { a: '#7A3A2A', b: '#2E1A14', c: '#F0C8A0', d: '#FF9A5A' }, say: '"이 들판의 쌀은 모두 우리 것이다!" 그림자 대장이 휘어진 긴 칼을 두 손으로 쥐었다!',
        skills: ['charge3', 'slam', 'blades', 'spin', 'leap', 'fan', 'cross', 'summon', 'ring', 'boomer'], skName: { charge3: '세 번 달려들기', slam: '내려 베기', blades: '칼바람', spin: '칼 돌리기', leap: '뛰어 베기', fan: '부채 칼날', cross: '십자 베기', summon: '졸개 부르기', ring: '불붙은 들판', boomer: '칼 던지기' },
        cjRule: { only: ['water', 'wind'], cut: 0.2, txt: '물·바람 스킬만 통해요' } }),
      Object.assign(sheet('hg_g1', 300), { name: '왜구 긴 창 대장', el: 'dark', light: '#9AA8FF', baseCol: '#9AA8FF', colors: { a: '#2A3458', b: '#141A30', c: '#F0C8A0', d: '#9AA8FF' }, say: '"우리 진영까지 들어오다니!" 초승달 투구를 쓴 대장이 긴 창을 겨누었다!',
        skills: ['charge', 'laser', 'windwall', 'shadowleap', 'sweep', 'spiral', 'cage', 'fan', 'tele', 'donut'], skName: { charge: '창 돌격', laser: '꿰뚫는 창끝', windwall: '창 울타리', shadowleap: '등 뒤 찌르기', sweep: '긴 창 휩쓸기', spiral: '그림자 회오리', cage: '천막 울타리', fan: '창끝 부채', tele: '그림자 숨기', donut: '모닥불 고리' },
        cjRule: { only: ['light', 'thunder'], cut: 0.2, txt: '빛·번개 스킬만 통해요' } }),
      Object.assign(sheet('hg_g2', 295), { name: '왜구 궁수 대장', el: 'wind', light: '#9AF0C8', baseCol: '#9AF0C8', colors: { a: '#B0562A', b: '#22283E', c: '#F0C8A0', d: '#9AF0C8' }, say: '"물소리에 발소리가 묻힐 줄 알았느냐!" 붉은 바위 뒤에서 큰 활이 휘었다!',
        skills: ['barrage', 'homing', 'fan', 'laser', 'tele', 'mines', 'volley', 'cross', 'spiral', 'mist'], skName: { barrage: '화살 비', homing: '따라오는 화살', fan: '다섯 화살', laser: '꿰뚫는 화살', tele: '물안개 속으로', mines: '냇가의 덫', volley: '잇달아 쏘기', cross: '십자 화살', spiral: '회오리 화살', mist: '냇가 물안개' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('hg_g3', 310), { name: '왜구 철퇴 장사', el: 'earth', light: '#C8B0FF', baseCol: '#C8B0FF', colors: { a: '#2E3A66', b: '#161C34', c: '#F0C8A0', d: '#C8B0FF' }, say: '"이 산등성이는 한 걸음도 못 내준다!" 흰 두건을 두른 장사가 쇠못 박힌 철퇴를 들어 올렸다!',
        skills: ['slam', 'quake', 'chargeslam', 'meteor', 'boomer', 'leap', 'donut', 'roar', 'spin', 'chain'], skName: { slam: '철퇴 찍기', quake: '산등성이 흔들기', chargeslam: '두 손 내려치기', meteor: '바위 굴리기', boomer: '철퇴 던지기', leap: '뛰어 찍기', donut: '돌 파편 고리', roar: '산울림 고함', spin: '철퇴 돌리기', chain: '이어 찍기' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('hg_boss', 345), { name: '그림자 장수 아지발도', spot: 'torch', el: 'light', light: '#D8C8FF', baseCol: '#D8C8FF', colors: { a: '#D8DCE8', b: '#5A1E28', c: '#F6F0FF', d: '#C89BFF' },
      say: '열대여섯 살의 젊은 장수가 온몸을 은빛 갑옷으로 감싼 채 창을 들었다. "내 갑옷에는 화살 꽂을 틈이 없다!" 이성계가 활을 고쳐 쥔다. "횃불을 밝혀 다오!"',
      skills: ['charge3', 'charge', 'sweep', 'blades', 'leap', 'spin', 'laser', 'shadowleap', 'chargeslam', 'summon', 'meteor', 'cross', 'fan', 'quake', 'boomer', 'ring'],
      skName: { charge3: '흰 말의 돌격', charge: '창 돌격', sweep: '긴 창 휩쓸기', blades: '은빛 창바람', leap: '골짜기 뛰어넘기', spin: '창 돌리기', laser: '달빛 창끝', shadowleap: '그림자 찌르기', chargeslam: '온 힘으로 내려찍기', summon: '왜구 부르기', meteor: '불화살 쏟기', cross: '십자 창', fan: '창끝 부채', quake: '골짜기 울리기', boomer: '창 던지기', ring: '은빛 고리' },
      phase2: { at: 0.6, skills: ['charge3', 'sweep', 'leap', 'laser', 'chargeslam', 'shadowleap', 'blades', 'meteor', 'spin', 'summon', 'cross', 'quake'], say: '아지발도의 창이 달빛처럼 빨라진다! 돌격과 휩쓸기가 잦아져요' }, spdK: 1.65 }),
    set: { id: 'hw', name: '황산의 보름달', color: '#FFE08A',
      fx: [{ n: 2, key: 'setSpd', v: 6, txt: '이동 속도 +6%' }, { n: 3, key: 'setGust', v: 18, txt: '백발백중 — 공격이 맞으면 18% 확률로 달빛 화살 하나 더 (공격력·마력 중 큰 쪽의 50%, 바람 속성)' }, { n: 5, key: 'setLowDmg', v: 12, txt: '체력 50% 아래일 때 주는 피해 +12%' }, { n: 7, key: 'setTail', v: 15, txt: '승리의 북소리 — 몬스터를 잡으면 5초 동안 주는 피해 +15% · 이동 속도 +15%' }] },
    setDesc: '은빛 비늘에 금빛 보름달을 새긴 고려 장수의 장비 (전설 세트). 아지발도의 그림자를 이기면 30% · 대장 넷을 이기면 5% 확률로 하나.', worn: 'js',
    sp: { id: 'bwYi', base: 'bw10', name: '이성계의 큰 활', desc: '투구 꼭지를 맞혀 떨어뜨렸다는 큰 활. 아지발도의 그림자를 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'atkP'], fix: { critD: 25 } },
    titles: [{ id: 'hg', name: '황산의 명궁', color: '#FFE08A', how: '황산대첩 던전에서 아지발도의 그림자를 이기면' }, { id: 'hg1', name: '최초의 황산 명궁', color: '#FFF3CC', how: '이번 시즌에 가장 먼저 아지발도의 그림자를 이기면' }]
  });

  /* ───── ③ 싸움터 ─────  st = 사냥터 · ally = 함께 싸우는 사람 · foe = 물결에 나오는 군사 · wave = 물결마다 마릿수 · folk = 구할 백성 */
  const ALLY = {
    yi: { nm: '이성계', sheet: 'hg_yi', h: 108, col: '#FFE08A', iv: 1.5, k: 1.1, els: ['light'], hi: '왜구가 운봉까지 들어왔소. 이 활로 길을 열 테니 함께 갑시다.', go: '하늘이 도우신다! 맞아라!' },
    sun: { nm: '이순신', sheet: 'hg_sun', h: 100, col: '#8FD0FF', iv: 1.5, k: 1.1, els: ['wind'], hi: '조산보 만호 이순신이오. 붙잡힌 백성을 두고 물러설 수는 없소.', go: '백성을 놓아라!' }
  };
  const BF = {
    nd: { st: 'f64', name: '녹둔도의 가을', sub: '1587년 두만강 어귀', col: '#8FD0FF', ally: 'sun', nat: 'kr', wave: [8, 11, 14], folk: ['npc_vil1', 'npc_vil2', 'npc_vil3'], save: '붙잡힌 백성',
      foe: [pic('fo_jurchen_hunt', '그림자 올적합 사냥꾼', 68, 'aggro', '#8A5A34', 'earth'), pic('fo_jurchen_bow', '그림자 여진 궁기병', 78, 'shoot', '#3E7C80', 'wind'), pic('fo_jurchen_lance', '그림자 여진 창기병', 80, 'aggro', '#8C98A6', 'dark')],
      tell: ['추수하던 날 아침, 안개 속에서 여진의 기병이 울타리를 에워쌌어요.', '군사 대부분이 들에 나가 있어 목책 안에는 몇 사람뿐이에요. 젊은 이순신이 활을 들고 문 앞에 섰어요.', '요괴왕은 이 아침을 끝없이 되풀이시키고 있어요. 그림자 군사를 물리치고 붙잡힌 백성을 되찾아 주세요.'],
      lines: ['첫 번째 백성이 풀려났어요! 그림자 기병이 다시 몰려와요', '두 번째 백성도 풀려났어요! 이제 창기병까지 달려와요', '백성을 모두 되찾았어요! 그런데 그들의 우두머리가 돌아섰어요'],
      boss: Object.assign(sheet('hg_mani', 175), { name: '그림자 추장 마니응개', el: 'earth', light: '#BFE8FF', baseCol: '#BFE8FF', shape: 'golem', kind: 'boss', noKnock: true, aura: true, spdK: 1.1, nb: 3, immune: null, colors: { a: '#5A4634', b: '#2A2018', c: '#F0C8A0', d: '#BFE8FF' },
        skills: ['slam', 'charge', 'fan', 'spin', 'summon', 'ring'], skName: { slam: '큰 칼 내려치기', charge: '눈보라 돌격', fan: '칼바람', spin: '칼 돌리기', summon: '사냥꾼 부르기', ring: '서리 고리' } }), bossSay: '"울타리를 넘어라!" 털옷을 입은 추장의 그림자가 큰 칼을 어깨에 메고 나타났다!',
      win: '되풀이되던 아침이 비로소 저물었어요. 이순신: "고맙소. 이 일을 잊지 않겠소."' }
  };
  Object.values(BF).forEach(b => b.foe.forEach(f => { f.ri = 7; f.k = 0; }));
  const AT = {}; Object.keys(BF).forEach(k => { AT[BF[k].st] = k; });
  const CFG = { HP: 1.4, BHP: 9, BATK: 1.25, GOLD: 45, EXP: 45, MAXN: 9 };
  const day = () => Math.floor((Date.now() + 9 * 3600e3) / 864e5);   // 한국 날짜
  const fix = s => { const w = s.war && typeof s.war === 'object' && !Array.isArray(s.war) ? s.war : {}; s.war = {}; Object.keys(BF).forEach(k => { const q = Array.isArray(w[k]) ? w[k] : null; if (q) s.war[k] = [Math.max(0, Math.floor(+q[0]) || 0), Math.max(0, Math.floor(+q[1]) || 0)]; }); };

  const CSS = `.wr-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0}.wr-c{all:unset;box-sizing:border-box;cursor:pointer;background:#F3E1B8;color:#3B2212;border:3px solid #C79A3C;border-radius:8px;padding:8px 10px;min-height:84px;display:flex;flex-direction:column;gap:2px;word-break:keep-all}
.wr-c b{font-size:16px;line-height:1.3}.wr-c small{font-size:13px;color:#7A2E00;font-weight:700}.wr-c i{font-style:normal;font-size:12.5px;margin-top:auto}.wr-c.no{background:#23306A;color:#DCE4FF;border-style:dashed}.wr-c.no small{color:#FFD23F}.wr-c.ok{box-shadow:inset 0 0 0 2px #1F6B3A}.wr-c.ok i{color:#1F6B3A;font-weight:700}
.wr-c:hover,.wr-c:focus-visible,.wr-c[aria-pressed=true]{outline:3px solid #FFD23F;outline-offset:1px}.wr-p{background:#F7EACB;color:#3B2212;border:3px solid #C79A3C;border-radius:8px;padding:12px 16px;margin:8px 0;word-break:keep-all}.wr-p h5{margin:0 0 4px;font-size:20px}.wr-p h5 small{font-size:14px;color:#7A2E00}.wr-p p{margin:5px 0;font-size:15px;line-height:1.6}.wr-p p b{color:#8E1F17}
.wr-t{display:flex;gap:12px;align-items:flex-end;background:#101B3C;border:2px solid #C79A3C;border-radius:8px;padding:10px 12px;color:#FFF1C4}.wr-t img{height:112px;flex:none}.wr-t p{margin:4px 0;font-size:15px;line-height:1.6;word-break:keep-all}`;

  /* ═════════════ 게임 안에서 도는 부분 ═════════════ */
  function engine(X) {
    const { G, TS, Fx } = X, F = n => Math.round(n).toLocaleString(), base = () => Math.max(X.ST().atk, X.ST().mag), IMG = 'games/action/rpg/img/v79/';
    let mapWas = null, al = null, shots = [], P = null, B = null, css = false, sel = '', opened = 0;
    const M = () => (G.map && !G.room ? G.map.M : null), live = () => G.mons.filter(m => !m.dead && !m.hidden && !m.pvp && !m.ysInv && !m.jd), title = (text, sub) => { G.title = { t: 0, text, sub }; };
    const wins = w => (w.dg ? X.S()[w.dg + 'At'] ? X.S()[w.dg + 'Win'] || 1 : 0 : ((X.S().war || {})[w.id] || [0])[0]), style = () => { if (css) return; css = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };
    const label = (c, t, x, y, col, px) => { c.save(); c.font = `${px || 14}px "Jua", "Malgun Gothic", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); c.restore(); };

    /* ---- 함께 싸우는 사람 (활) ---- */
    const mkAlly = (k, x, y) => ({ d: ALLY[k], x, y, f: 1, k: 1.2, big: 8, at: 0, pose: 0, w: 0, m: null, tk: 0 });
    function shoot(q, m, k, big) {
      q.f = m.x > q.x ? 1 : -1; q.at = big ? 0.9 : 0.55; q.pose = big ? 2 : 1; const map = G.map;
      setTimeout(() => { if (G.map !== map || m.dead) return; shots.push({ x: q.x + q.f * 26, y: q.y - q.d.h * 0.6, m, k, big, t: 0, col: q.d.col, els: q.d.els }); }, big ? 420 : 240);
    }
    function allyTick(dt) {
      const q = al; if (!q || G.dead) return; q.k -= dt; q.big -= dt; if (q.at > 0) q.at -= dt; if (q.tk > 0) q.tk -= dt;
      const L = live().filter(m => X.mDist(m, G.px, G.py - 20) < 430); if (!q.m || q.m.dead || !L.includes(q.m)) q.m = L.sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || X.mDist(a, q.x, q.y) - X.mDist(b, q.x, q.y))[0] || null;
      const m = q.m, f0 = G.face || 1; let tx, ty; if (Math.hypot(q.x - G.px, q.y - G.py) > 620) { q.x = G.px - f0 * 40; q.y = G.py; q.m = null; return; }
      if (m) { const s = q.x < m.x ? -1 : 1; tx = m.x + s * 190; ty = m.y + 8; if (Math.abs(q.x - m.x) > 120 && Math.abs(q.x - m.x) < 260 && Math.abs(q.y - ty) < 60) { tx = q.x; ty = q.y; } } else { tx = G.px - f0 * 62; ty = G.py + 14; }
      const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy); if (d > 8 && q.at <= 0) { const v = Math.min(d, (d > 260 ? 420 : 230) * dt), nx = q.x + dx / d * v, ny = q.y + dy / d * v; if (X.stand(nx, ny) || !X.stand(q.x, q.y)) { q.x = nx; q.y = ny; } else if (X.stand(nx, q.y)) q.x = nx; else if (X.stand(q.x, ny)) q.y = ny; if (Math.abs(dx) > 4) q.f = dx > 0 ? 1 : -1; q.w += dt; } else { q.w = 0; if (!m) q.f = f0; }
      if (m && q.k <= 0 && X.mDist(m, q.x, q.y - 30) < 320) { if (q.big <= 0) { q.big = 11; q.k = 1.8; X.float(q.x, q.y - q.d.h - 14, q.d.go, q.d.col, true); shoot(q, m, 3.2, true); } else { q.k = q.d.iv; shoot(q, m, q.d.k); } }
    }
    function shotTick(dt) {
      shots = shots.filter(s => { if (s.m.dead || !G.mons.includes(s.m)) return false; const ty = s.m.y - s.m.spr.h * 0.55, dx = s.m.x - s.x, dy = ty - s.y, d = Math.hypot(dx, dy), v = (s.big ? 1050 : 820) * dt; s.a = Math.atan2(dy, dx); s.t += dt;
        if (d <= v + 14 || s.t > 1.2) { if (s.big) { Fx.nova(s.m.x, ty, 90, s.els); G.shake = Math.max(G.shake, 6); } X.hitMon(s.m, base() * s.k, s.els, { uq: true, soul: true, noStun: true }); return false; } s.x += dx / d * v; s.y += dy / d * v; return true; });
    }
    function drawAlly(c, q, now) {
      const n = q.at > 0 ? (q.pose === 2 ? (q.at > 0.45 ? 5 : 4) : q.at > 0.3 ? 3 : 4) : q.w ? (Math.floor(q.w * 6) % 2 ? 2 : 1) : 1, im = X.img(q.d.sheet + '_' + n) || X.img(q.d.sheet + '_1'), h = q.d.h, y = q.y - (q.w ? Math.abs(Math.sin(q.w * 9)) * 3 : 0);
      c.save(); c.globalAlpha = 0.3; c.fillStyle = '#1D2340'; c.beginPath(); c.ellipse(q.x, q.y, 22, 7, 0, 0, 6.3); c.fill(); c.globalAlpha = 1; c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, q.x, y - h * 0.45, h * 0.55, q.d.col, 0.22); c.globalCompositeOperation = 'source-over';
      if (im && im.naturalHeight) { const w = h * im.naturalWidth / im.naturalHeight; c.translate(q.x, y); if (q.f < 0) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.drawImage(im, -w / 2, -h, w, h); } c.restore(); label(c, q.d.nm, q.x, y - h - 8, q.d.col, 14);
    }

    /* ---- 싸움터 ---- */
    function open1(m) {   // 사냥터에 들어왔을 때: 「조각난 시간」이 열림
      const k = AT[m.id]; if (!k || G.duel) return; const b = BF[k], p = X.roadSpot(230, 560) || X.roadSpot(120, 900); if (!p) return; P = { k, b, x: p.x, y: p.y, met: false, t: 0, map: G.map };
      setTimeout(() => { if (P && P.map === G.map && !B && !G.dead && !X.pane()) X.say(`이 사냥터에 조각난 시간 「${b.name}」이 열려 있어요. 푸른 빛기둥에 다가가 보세요`, 5); }, 2600);
    }
    function start(k) {
      const m = M(), b = BF[k]; if (B || !m || m.id !== b.st || !P) return; if (X.sync()) { X.say('싸움터는 혼자 들어가요. 파티를 풀고 다시 말을 걸어 주세요', 4); return; }
      B = { k, b, map: G.map, old: G.mons.filter(q => !q.rd), i: 0, st: 'wait', t: 2.6, left: 0, sp: 0, lv: Math.max(m.rec, Math.min(D.MAX_LV, X.S().lv)), free: 0, at: performance.now() }; G.mons = G.mons.filter(q => q.rd); G.shots = []; al = mkAlly(b.ally, G.px - 50, G.py + 10); al.tk = 6;
      title(b.name, b.sub); G.flash = 0.4; G.shake = 8; Fx.nova(P.x, P.y - 30, 200, ['light', 'wind']); X.say(`${ALLY[b.ally].nm}: "${ALLY[b.ally].hi}"`, 5);
    }
    function spot(r0, r1) { for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = G.px + Math.cos(a) * r, y = G.py + Math.sin(a) * r * 0.7; if (X.stand(x, y)) return { x, y }; } return { x: P.x, y: P.y + 20 }; }
    function put(def, boss) {
      const p = boss ? spot(150, 260) : spot(190, 380), m = X.mk(def, boss ? B.lv + 3 : B.lv, boss); Object.assign(m, { x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, aggro: true, war: B.k }); m.max = m.hp = Math.round(m.hp * (boss ? CFG.BHP / 5 : CFG.HP)); if (boss) m.atk = Math.round(m.atk * CFG.BATK); G.mons.push(m); Fx.burst(p.x, p.y - 30, 14, Fx.pal('dark')); return m;
    }
    const mine = () => G.mons.filter(m => m.war && !m.dead).length;
    function stop(why) { if (!B) return; const b = B; B = null; al = null; shots = []; if (G.map === b.map) { G.mons = G.mons.filter(m => !m.war || m.dead && m.boss).concat(b.old); if (P) P.met = true; } if (why) X.say(why, 5); }
    function battle(dt) {
      if (!B) return; if (B.map !== G.map || G.room) { B = null; al = null; shots = []; return; } if (G.dead) { stop(''); return; }
      G.mons.forEach(m => { if (m.war && !m.dead) m.aggro = true; }); const b = B.b, n = mine();
      if (B.st === 'wait') { if ((B.t -= dt) > 0) return; if (B.i < b.wave.length) { B.st = 'on'; B.left = b.wave[B.i]; B.sp = 0; title(`${B.i + 1}번째 물결 (${B.i + 1}/${b.wave.length})`, `그림자 군사 ${B.left}명이 몰려온다!`); G.shake = 6; } else { B.st = 'boss'; const m = put(b.boss, true); title(`${m.name} (Lv.${m.lvl})`, '마지막 싸움이에요'); G.shake = 12; X.say(b.bossSay, 5); } return; }
      if (B.st === 'on') { if (B.left > 0) { if ((B.sp -= dt) <= 0 && n < CFG.MAXN) { B.sp = 1; for (let j = Math.min(3, B.left); j > 0; j--) { B.left--; put(b.foe[Math.min(b.foe.length - 1, Math.floor(Math.random() * (B.i + 1.4)))]); } } return; } if (n) return; B.i++; B.free = Math.min(b.folk.length, B.free + 1); B.fT = performance.now(); B.st = 'wait'; B.t = 3; Fx.levelUp(P.x + 60, P.y); X.say(b.lines[B.i - 1], 3.5); return; }
      if (B.st === 'boss' && !G.mons.some(m => m.war && m.boss && !m.dead)) win();
    }
    function win() {
      const S = X.S(), b = B.b, w = S.war || (S.war = {}), q = w[B.k] || (w[B.k] = [0, 0]), first = !q[0], d = day(), big = q[1] !== d, k = B.k, lv = B.lv; q[0]++; let txt = '오늘 큰 상은 이미 받았어요. 내일 다시 받을 수 있어요';
      if (big) { q[1] = d; const g = Math.round(D.F.monGold(lv) * CFG.GOLD), e = Math.round(D.F.monExp(lv) * CFG.EXP); S.gold += g; X.exp(e); const nm = X.gear(b.nat); txt = `골드 ${F(g)} · 경험치 ${F(e)}${nm ? ` · ${nm}` : ''}`; }
      stop(''); if (P) P.met = true; title(`「${b.name}」을 지켜 냈다!`, txt); G.flash = 0.6; G.shake = 12; Fx.levelUp(G.px, G.py); X.save(); setTimeout(() => X.say(b.win, 6), 2600); if (first) setTimeout(() => { sel = k; X.say('「전쟁의 기억」 책에 새 장이 열렸어요. 세상 소식에서 볼 수 있어요', 6); }, 9200);
    }

    /* ---- 창 ---- */
    function html(a) {   // 빛기둥 앞의 창
      style(); const b = BF[a && a.k] || BF.nd, k = (a && a.k) || 'nd', q = (X.S().war || {})[k] || [0, 0], A = ALLY[b.ally];
      return X.head(`조각난 시간 · ${b.name}`, `${b.sub} · 물결 ${b.wave.length}번과 적장 · 이긴 횟수 <b style="color:#FFD23F">${q[0]}번</b>`) + `<div class="wr-t"><img src="${IMG}${A.sheet}_1.webp" alt="${A.nm}"><div>${b.tell.map(t => `<p>${t}</p>`).join('')}</div></div><p class="sub" style="margin:8px 0">${A.nm}이 함께 싸워요. 큰 상(골드, 경험치, 장비 하나)은 하루에 한 번이에요. 싸움터는 혼자 들어가요.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="rg-mini" data-war="go:${k}" style="font-size:17px;padding:10px 18px">싸움터로 들어가기</button><button type="button" class="rg-mini ghost" data-war="no">다음에 하기</button></div>`;
    }
    function book() {   // 전쟁의 기억
      style(); const n = WAR.filter(wins).length, w = WAR.find(q => q.id === sel);
      return `<p class="sub" style="margin:8px 0">시간의 요괴가 흩어 놓은 전쟁의 조각이에요. 되찾은 기억 <b style="color:#FFD23F">${n}/${WAR.length}</b></p>` + (w ? page(w) : '') + `<div class="wr-l">${WAR.map(q => { const ok = wins(q); return `<button type="button" class="wr-c${q.on ? ok ? ' ok' : '' : ' no'}" data-war="b:${q.id}" aria-pressed="${sel === q.id}"><small>${q.y}</small><b>${q.n}</b><i>${ok ? `✔ 되찾음 · ${ok}번` : q.on ? `${q.big ? '던전' : '싸움터'} · ${q.p}` : '아직 닫혀 있어요'}</i></button>`; }).join('')}</div>`;
    }
    const page = w => `<div class="wr-p"><h5>${w.n} <small>${w.y}</small></h5><p><b>누가</b> ${w.who}</p><p><b>왜</b> ${w.why}</p><p><b>어떻게 끝났나</b> ${wins(w) || !w.on ? w.end : '이 기억을 되찾으면 읽을 수 있어요.'}</p><p><b>${w.big ? '던전' : '싸움터'}</b> ${w.p}${w.on ? '' : ' · 준비하고 있어요'}</p></div>`;
    function click(d) {
      if (d.war == null) return false; const [a, k] = String(d.war).split(':'); if (a === 'b') { sel = sel === k ? '' : k; X.redraw(['world']); } else if (a === 'no') X.close(); else if (a === 'go' && BF[k]) { X.close(); start(k); } return true;
    }

    return {
      html, book, click, stop, on: () => !!B, P: () => P, B: () => B, ally: () => al, start,
      tick(dt) {
        const m = M(); if (G.map !== mapWas) { mapWas = G.map; al = null; shots = []; P = null; B = null; opened = 0; if (m && m.nk === 'hg') { al = mkAlly('yi', G.px - 50, G.py); if (m.nd === 'path' && m.id === 'hg_in') setTimeout(() => { if (al && G.map && G.map.M.id === 'hg_in') X.say(`이성계: "${ALLY.yi.hi}"`, 5); }, 2600); } else if (m && m.kind === 'field') open1(m); }
        if (!m) return; allyTick(dt); shotTick(dt); battle(dt);
        if (m.nk === 'hg' && m.nd === 'boss') { const s = X.spots(), o = s && s.kind === 'torch' ? s.open : 0; if (o > 0 && !(opened > 0) && al) { const t = G.mons.find(q => q.def.spot && !q.dead && !q.isClone); if (t) { al.big = 11; al.k = 2; X.float(al.x, al.y - al.d.h - 14, '투구 꼭지를 맞혔다!', al.d.col, true); shoot(al, t, 5, true); } } opened = o; }
        if (P && !B && P.map === G.map) { P.t += dt; const d = Math.hypot(G.px - P.x, G.py - P.y); if (d > 110) P.met = false; else if (d < 48 && !P.met && !G.dead && !G.paused && !X.pane() && !G.duel) { P.met = true; X.open('war', { k: P.k }); } }
      },
      list(L, now) {
        const m = M(); if (!m) return; if (al) L.push({ y: al.y, drp: c => drawAlly(c, al, now) }); if (!P || P.map !== G.map) return; const p = P, b = p.b;
        L.push({ y: p.y - 4, drp: c => { const t = now / 1000, a = B ? 0.35 : 0.8; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(0, p.y - 190, 0, p.y); g.addColorStop(0, 'rgba(120,190,255,0)'); g.addColorStop(1, `rgba(140,205,255,${a})`); c.fillStyle = g; c.beginPath(); c.moveTo(p.x - 20, p.y - 190); c.lineTo(p.x + 20, p.y - 190); c.lineTo(p.x + 32, p.y); c.lineTo(p.x - 32, p.y); c.fill(); Fx.drawGlow(c, p.x, p.y - 40, 80, b.col, 0.4 + 0.12 * Math.sin(t * 3)); c.globalCompositeOperation = 'source-over';
          for (let i = 0; i < 6; i++) { const k = (t * 0.35 + i / 6) % 1, x = p.x + Math.sin(i * 2.4 + t) * 26, y = p.y - k * 150; c.save(); c.globalAlpha = 1 - k; c.translate(x, y); c.rotate(t + i); c.fillStyle = i % 2 ? '#DDF2FF' : b.col; c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 2); c.lineTo(-3, 7); c.fill(); c.restore(); }
          c.restore(); label(c, `조각난 시간 · ${b.name}`, p.x, p.y - 200, '#CFEAFF', 15); } });
        if (B) b.folk.forEach((im, i) => { const freed = i < B.free, k = freed && i === B.free - 1 ? Math.min(1, (performance.now() - B.fT) / 2600) : freed ? 1 : 0; if (k >= 1) return; const x = p.x + 54 + i * 34 + k * 170, y = p.y + 16 + (i % 2) * 14; L.push({ y, drp: c => { const g = X.img(im); if (!g || !g.naturalHeight) return; const h = 62, w = h * g.naturalWidth / g.naturalHeight; c.save(); c.globalAlpha = 1 - k * 0.8; c.drawImage(g, x - w / 2, y - h - (k ? Math.abs(Math.sin(now / 90)) * 5 : 0), w, h); if (!freed) { c.strokeStyle = '#6A4420'; c.lineWidth = 6; [0.42, 0.54].forEach(q => { c.beginPath(); c.ellipse(x, y - h * q, w * 0.36, 5, 0, 0, 6.3); c.stroke(); }); c.strokeStyle = '#F0C870'; c.lineWidth = 3; [0.42, 0.54].forEach(q => { c.beginPath(); c.ellipse(x, y - h * q, w * 0.36, 5, 0, 0, 6.3); c.stroke(); }); } c.restore(); } }); });
      },
      draw(c, now, view) {
        shots.forEach(s => { c.save(); c.translate(s.x, s.y); c.rotate(s.a || 0); const L = s.big ? 46 : 30; c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, 0, 0, s.big ? 44 : 20, s.col, s.big ? 0.7 : 0.4); c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#1D2340'; c.lineWidth = 5; c.beginPath(); c.moveTo(-L, 0); c.lineTo(6, 0); c.stroke(); c.strokeStyle = s.big ? '#FFF3B0' : '#F0D8A0'; c.lineWidth = 3; c.beginPath(); c.moveTo(-L, 0); c.lineTo(6, 0); c.stroke(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(14, 0); c.lineTo(2, -5); c.lineTo(2, 5); c.fill(); c.restore(); });
        if (B && B.map === G.map && !(G.title && G.title.t < 2.2)) { const x = view.x + view.w / 2, y = view.y + 84, t = B.st === 'boss' ? '적장을 물리쳐요' : B.st === 'on' ? `물결 ${B.i + 1}/${B.b.wave.length} · 남은 그림자 군사 ${mine() + B.left}` : B.i < B.b.wave.length ? `곧 ${B.i + 1}번째 물결이 와요` : '적장이 다가와요'; c.save(); c.fillStyle = 'rgba(29,35,64,.86)'; c.strokeStyle = '#8FD0FF'; c.lineWidth = 2; c.beginPath(); c.rect(x - 140, y - 17, 280, 34); c.fill(); c.stroke(); c.restore(); label(c, t, x, y + 1, '#FFE9A0', 17); }
      }
    };
  }
  window.GoRPGWars = { WAR, BF, ALLY, CFG, AT, fix, engine };
})();
