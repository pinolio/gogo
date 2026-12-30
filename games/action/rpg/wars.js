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
    { id: 'bg', y: '663년', n: '백강 전투', who: '백제 부흥군과 왜 / 신라와 당나라', why: '백제가 무너진 뒤, 부흥군이 왜의 배와 군사를 불러 나라를 되찾으려 했어요.', end: '백강 어귀의 네 번 싸움에서 왜의 배가 불타고, 백제 부흥 운동은 힘을 잃었어요.', p: '부여 낙화암', on: 1 },
    { id: 'wn', y: '1274년과 1281년', n: '원나라의 일본 원정', who: '원나라와 고려 / 일본', why: '원나라가 일본을 굴복시키려고 고려에 배와 군사를 내게 했어요.', end: '두 번 모두 거센 바람과 일본의 저항에 막혀 물러났어요. 배를 짓고 끌려간 고려 백성의 고생이 컸어요.', p: '후쿠오카', at: 'w88', dg: 'wn', big: 1, on: 1 },
    { id: 'hg', y: '1380년', n: '황산대첩', who: '고려 / 왜구', why: '배를 잃은 왜구가 내륙으로 들어와 남원 운봉까지 마을을 휩쓸었어요.', end: '이성계가 이두란과 함께 젊은 적장 아지발도를 활로 쓰러뜨리고 크게 이겼어요.', p: '남원', at: 'v5', dg: 'hg', big: 1, on: 1 },
    { id: 'dm', y: '1419년', n: '대마도 정벌', who: '조선 / 대마도의 왜구', why: '왜구가 충청도와 황해도 바닷가를 노략질하자 상왕 태종이 군사를 보냈어요.', end: '이종무가 이끈 조선군이 대마도에 올랐다가 돌아왔고, 그 뒤 대마도주가 화해를 청했어요.', p: '이즈하라', at: 'w83', dg: 'dm', big: 1, on: 1 },
    { id: 'sp', y: '1510년', n: '삼포왜란', who: '조선 / 삼포에 살던 왜인과 대마도', why: '부산포, 제포, 염포에 살던 왜인이 단속에 불만을 품고 대마도의 도움을 받아 일어났어요.', end: '조선군이 곧 가라앉혔고, 1512년 임신약조로 오가는 배와 쌀을 크게 줄였어요.', p: '웅포 바다', on: 1 },
    { id: 'em', y: '1555년', n: '을묘왜변', who: '조선 / 왜구', why: '왜구의 배 수십 척이 전라도 달량포로 쳐들어와 여러 고을을 빼앗았어요.', end: '영암에서 조선군이 이겨 왜구가 물러났고, 이 일로 비변사가 늘 여는 관청이 되었어요.', p: '영암 월출산', on: 1 },
    { id: 'cg', y: '1561년', n: '척계광의 태주 싸움', who: '명나라 / 왜구', why: '왜구가 중국 절강 바닷가를 휩쓸자 척계광이 농부와 광부를 뽑아 새 군대를 길렀어요.', end: '열두 사람이 한 몸처럼 움직이는 원앙진으로 태주에서 거듭 이겼어요. 이 전법은 임진왜란 때 조선에도 전해졌어요.', p: '도저성', on: 1 },
    { id: 'nd', y: '1583년과 1587년', n: '니탕개의 난과 녹둔도 싸움', who: '조선 / 두만강 건너 여진', why: '1583년에 니탕개가 이끈 여진이 6진을 쳤고, 1587년 가을에는 여진이 두만강 어귀 녹둔도의 추수를 노렸어요.', end: '녹둔도에서는 조산보 만호 이순신과 경흥 부사 이경록이 쫓아가 붙잡힌 백성을 되찾았어요. 그래도 피해가 커서 이순신은 벼슬 없이 싸우는 백의종군을 하게 되었어요.', p: '두만강 상류', at: 'f64', on: 1 },
    { id: 'rk', y: '1609년', n: '사쓰마의 류큐 침공', who: '류큐 왕국 / 일본 사쓰마', why: '남쪽 바다의 무역을 손에 넣으려는 사쓰마가 오키나와의 류큐 왕국으로 배를 보냈어요.', end: '류큐의 쇼네이 왕이 붙잡혀 갔다가 돌아왔고, 류큐는 왕국을 지키면서도 사쓰마의 지배를 받게 되었어요.', p: '류큐 뱃길', on: 1 },
    { id: 'sr', y: '1619년', n: '사르후 전투', who: '명나라와 조선 / 후금', why: '누르하치의 후금이 명나라에 맞서자 명나라가 조선에도 군사를 청했어요.', end: '네 길로 나뉜 명나라 군대가 차례로 무너졌어요. 조선의 김응하는 버드나무 아래에서 끝까지 싸우다 쓰러졌고, 강홍립은 남은 군사와 함께 항복했어요.', p: '허투알라', at: 'w296', dg: 'sr', big: 1, on: 1 },
    { id: 'jm', y: '1627년', n: '정묘호란', who: '조선 / 후금', why: '명나라와 가까운 조선을 묶어 두려고 후금이 압록강을 건넜어요.', end: '안주성의 남이흥이 끝까지 지키다 목숨을 잃었고, 두 나라는 형제의 맹약을 맺었어요.', p: '청천강 살수', on: 1 },
    { id: 'bj', y: '1636년과 1637년', n: '병자호란', who: '조선 / 청나라', why: '나라 이름을 바꾼 청나라가 임금과 신하의 사이를 요구했고 조선이 받아들이지 않았어요.', end: '인조가 남한산성에서 사십여 일을 버티다 항복했어요. 많은 백성이 청나라로 끌려갔어요.', p: '수원', at: 'w11', dg: 'bj', big: 1, on: 1 },
    { id: 'sh', y: '1644년', n: '산해관 싸움', who: '이자성의 군대 / 오삼계와 청나라', why: '이자성이 북경을 차지해 명나라가 무너지자, 산해관을 지키던 오삼계가 청나라에 손을 내밀었어요.', end: '이자성이 크게 지고, 청나라가 산해관을 지나 북경으로 들어갔어요.', p: '맹강녀 사당', on: 1 },
    { id: 'ns', y: '1654년과 1658년', n: '나선정벌', who: '조선과 청나라 / 러시아', why: '흑룡강으로 내려온 러시아 사람들과 청나라가 부딪치자 청나라가 조선의 조총수를 청했어요.', end: '변급과 신유가 이끈 조선 조총수들이 두 번 모두 이기고 돌아왔어요.', p: '송화강 얼음길', on: 1 },
    { id: 'cj', y: '1894년', n: '청일전쟁', who: '청나라 / 일본', why: '동학 농민군이 일어났을 때 조선에 들어온 두 나라 군대가 조선을 두고 맞붙었어요.', end: '성환과 평양 같은 조선 땅에서 싸움이 벌어져 백성의 피해가 컸고, 일본이 이겨 조선에 더 깊이 끼어들었어요.', p: '천안 삼거리', on: 1 }
  ];

  /* ───── ② 황산대첩 던전 (남원 운봉) ─────
   *  고려사·태조실록: 왜구가 황산 북서쪽 정산 봉우리에 진을 치고, 온몸을 갑옷으로 감싼 열대여섯 살 장수 아지발도가 앞장섬.
   *  이성계가 투구 꼭지를 맞혀 떨어뜨리자 이두란이 쏘아 쓰러뜨림 · 냇물이 엿새 이레 동안 붉었다는 피바위 이야기 → 횃불을 밝혀 투구를 벗기는 규칙, 붉은 바위 냇가 */
  D.ND_IMG.push('ic_sw_jm', 'ic_ax_go', 'ic_gn_gk', 'ic_bw_kh', 'fo_qing_bow', 'fo_qing_horse', 'fo_rebel_nx', 'fo_ru_gun', 'fo_ru_axe', 'fo_mongol', 'fo_ronin', 'fo_qing94', 'fo_jp94', 'fo_wokou', 'fo_jurchen_bow', 'fo_jurchen_hunt', 'fo_jurchen_lance'); ['hg_yi', 'hg_sun', 'hg_mani', 'wr_cg', 'wr_cgb', 'wr_sp', 'wr_spb', 'wr_em', 'wr_emb', 'dm_yi', 'wn_do', 'wr_bg', 'wr_bgb', 'wr_rk', 'wr_rkb', 'wr_cj', 'wr_cjb', 'sr_ha', 'bj_si', 'wr_jm', 'wr_jmb', 'wr_sh', 'wr_shb', 'wr_ns', 'wr_nsb'].forEach(s => { for (let i = 1; i <= 6; i++) D.ND_IMG.push(s + '_' + i); });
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
    setDesc: '은빛 비늘에 금빛 보름달을 새긴 고려 장수의 장비 (전설 세트). 아지발도의 그림자를 이기면 30% · 대장 넷을 이기면 5% 확률로 하나.', worn: 'hw',
    sp: { id: 'bwYi', base: 'bw10', name: '이성계의 큰 활', desc: '투구 꼭지를 맞혀 떨어뜨렸다는 큰 활. 아지발도의 그림자를 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'atkP'], fix: { critD: 25 } },
    titles: [{ id: 'hg', name: '황산의 명궁', color: '#FFE08A', how: '황산대첩 던전에서 아지발도의 그림자를 이기면' }, { id: 'hg1', name: '최초의 황산 명궁', color: '#FFF3CC', how: '이번 시즌에 가장 먼저 아지발도의 그림자를 이기면' }]
  });

  /* ───── ②-2 대마도 정벌 던전 (이즈하라) ─────
   *  세종실록 1419년: 이종무가 배 227척으로 거제를 떠나 대마도 두지포에 닿음. 해적의 배 129척을 빼앗아 20척만 남기고 태우고, 훈내곶에 목책을 세워 섬을 막고, 붙잡혀 있던 사람들을 데려옴.
   *  → 신호 깃발 셋을 올리면 바다의 함대가 불화살을 쏘는 규칙, 두지포와 훈내곶 이름 */
  const DW = [{ f: 'k423', as: pic('fo_wokou', '그림자 해적', 74, 'aggro', '#3A5A8A', 'water') }, { f: 'k342', as: pic('wae_bow', '그림자 해적 궁수', 72, 'shoot', '#7A5A3A', 'wind') }, { f: 'k347', as: pic('wae_spear', '그림자 섬 창병', 76, 'aggro', '#6A3A3A', 'earth') }];
  add({
    k: 'dm', name: '대마도 정벌 던전', home: '이즈하라', region: 0, icon: '🌊', color: '#7FC8FF', img: 'dm_boss_1', bx: 0.55, lv: { mob: [290, 320], gen: 480, boss: 760 },
    key: { name: '함대의 돛', gate: '해적왕의 바닷가 성문', open: '돛 네 폭이 모여 함대가 성문 앞바다에 닿았다! 북쪽 성으로', col: '#7FC8FF' },
    txt: { hub: ['서쪽 갈고리창 갑판장 · 동쪽 두건 궁수', '서쪽 그물 싸움꾼 · 동쪽 목책 대장'], bossSub: '신호 깃발 셋을 올리면 조선 함대가 불화살을 쏴요',
      win: '해적왕의 그림자가 파도 속으로 흩어졌다!', done: '붙잡혀 있던 백성들이 배를 타고 고향으로 돌아가요. 대장 넷을 다시 이기고 함대의 돛을 모으면 또 도전할 수 있어요', first: '대마도 정벌의 기억을 처음으로 되찾았어요!' },
    rooms: { in: '두지포 바닷가', h1: '닻이 버려진 갈림길', r0: '갯바위 길', g0: '해적의 나루', r1: '삼나무 산길', g1: '안개 낀 망루 숲', r2: '섬 가운데 고갯길', h2: '바닷가 성문 앞', r3: '소금 바람 길', g2: '그물 마을 바닷가', r4: '훈내곶 비탈', g3: '훈내곶 목책', boss: '해적왕의 바닷가 성' },
    path: {
      in: { lv: 290, mob: [DW[0], DW[1], DW[2]], tree: 5, rock: 7, pond: 5 }, r0: { lv: 300, mob: [DW[0], DW[2], DW[1]], tree: 3, rock: 9, pond: 5 }, r1: { lv: 300, mob: [DW[1], DW[0], DW[2]], tree: 14, rock: 3, pond: 1 },
      r2: { lv: 308, mob: [DW[2], DW[0], DW[1]], tree: 9, rock: 6, pond: 1 }, r3: { lv: 320, mob: [DW[0], DW[1], DW[2]], tree: 4, rock: 6, pond: 6 }, r4: { lv: 320, mob: [DW[2], DW[1], DW[0]], tree: 6, rock: 11, pond: 0 }
    },
    art: { g0: { img: 'arena_dm_g0', el: [20, 16, 14.4, 7] }, g1: { img: 'arena_dm_g1', el: [20, 16, 13.2, 6.4] }, g2: { img: 'arena_dm_g2', mood: 'dust', el: [20.4, 15.4, 13.4, 6.8] }, g3: { img: 'arena_dm_g3', el: [20, 15.8, 14.4, 7.4] }, boss: { img: 'arena_dm_boss', el: [20, 16, 14.2, 7] } },
    gens: [
      Object.assign(sheet('dm_g0', 300), { name: '갈고리창 갑판장', el: 'water', light: '#7FD8FF', baseCol: '#7FD8FF', colors: { a: '#5A4030', b: '#24303E', c: '#F0C8A0', d: '#7FD8FF' }, say: '"내 배에는 손끝 하나 못 댄다!" 줄무늬 두건을 쓴 갑판장이 긴 갈고리창을 휘둘렀다!',
        skills: ['charge', 'sweep', 'boomer', 'laser', 'spin', 'fan', 'ring', 'summon', 'leap', 'cross'], skName: { charge: '갈고리 돌격', sweep: '긴 창 휩쓸기', boomer: '갈고리 던지기', laser: '꿰뚫는 창끝', spin: '창 돌리기', fan: '물보라 부채', ring: '파도 고리', summon: '뱃사람 부르기', leap: '돛대에서 뛰어내리기', cross: '십자 갈고리' },
        cjRule: { only: ['thunder', 'wind'], cut: 0.2, txt: '번개·바람 스킬만 통해요' } }),
      Object.assign(sheet('dm_g1', 300), { name: '두건 궁수', el: 'dark', light: '#C8A0FF', baseCol: '#C8A0FF', colors: { a: '#4A3A66', b: '#1E1830', c: '#F0C8A0', d: '#C8A0FF' }, say: '삼나무 사이에서 활시위 소리가 들렸다. "안개 속에서는 내가 주인이다."',
        skills: ['volley', 'homing', 'tele', 'barrage', 'fan', 'mist', 'laser', 'mines', 'spiral', 'cross'], skName: { volley: '잇달아 쏘기', homing: '따라오는 화살', tele: '안개 속으로', barrage: '화살 비', fan: '다섯 화살', mist: '숲의 안개', laser: '꿰뚫는 화살', mines: '산길의 덫', spiral: '회오리 화살', cross: '십자 화살' },
        cjRule: { only: ['light', 'fire'], cut: 0.2, txt: '빛·불 스킬만 통해요' } }),
      Object.assign(sheet('dm_g2', 295), { name: '그물 싸움꾼', el: 'earth', light: '#FFD07A', baseCol: '#FFD07A', colors: { a: '#B08A3A', b: '#2A2A34', c: '#F0C8A0', d: '#FFD07A' }, say: '"큰 고기가 제 발로 들어왔구나!" 삿갓을 쓴 싸움꾼이 추 달린 그물을 빙빙 돌렸다!',
        skills: ['cage', 'spin', 'slam', 'mines', 'donut', 'charge', 'quake', 'fan', 'boomer', 'chain'], skName: { cage: '그물 던지기', spin: '그물 돌리기', slam: '추 내려치기', mines: '모래 속 그물', donut: '그물 고리', charge: '짧은 칼 돌진', quake: '모래밭 흔들기', fan: '조개껍데기 뿌리기', boomer: '추 던지기', chain: '이어 치기' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('dm_g3', 315), { name: '목책 대장', el: 'fire', light: '#FF9A7A', baseCol: '#FF9A7A', colors: { a: '#7A2A2E', b: '#24141A', c: '#F0C8A0', d: '#FF9A7A' }, say: '"이 목책을 넘은 자는 아직 없다!" 물결 투구를 쓴 대장이 사람 키보다 긴 칼을 뽑았다!',
        skills: ['slam', 'charge3', 'blades', 'chargeslam', 'shadowleap', 'sweep', 'roar', 'meteor', 'cross', 'ring'], skName: { slam: '긴 칼 내려치기', charge3: '세 번 베기', blades: '붉은 칼바람', chargeslam: '온 힘으로 내려치기', shadowleap: '그림자 베기', sweep: '크게 휘두르기', roar: '우렁찬 고함', meteor: '목책 위 돌 굴리기', cross: '십자 베기', ring: '불꽃 고리' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('dm_boss', 350), { name: '그림자 해적왕', spot: 'flag', el: 'water', light: '#8FB8FF', baseCol: '#8FB8FF', colors: { a: '#2A3E66', b: '#141C34', c: '#F0C8A0', d: '#8FB8FF' },
      say: '사슴뿔 투구를 쓴 해적왕이 파도를 두른 큰 칼을 들었다. "바다는 모두 내 것이다!" 이종무가 앞바다를 가리킨다. "깃발을 올리면 함대가 쏠 것이오!"',
      skills: ['blades', 'charge3', 'sweep', 'chargeslam', 'ring', 'laser', 'summon', 'leap', 'cross', 'donut', 'spin', 'shadowleap', 'meteor', 'spiral', 'quake', 'fan'],
      skName: { blades: '파도 칼바람', charge3: '밀려오는 파도', sweep: '큰 칼 휩쓸기', chargeslam: '해일 내려치기', ring: '물결 고리', laser: '바다를 가르는 칼', summon: '해적 부르기', leap: '갑판 뛰어넘기', cross: '십자 물보라', donut: '소용돌이', spin: '칼 돌리기', shadowleap: '물그림자 베기', meteor: '불타는 돛대', spiral: '회오리 물살', quake: '성벽 울리기', fan: '물보라 부채' },
      phase2: { at: 0.6, skills: ['chargeslam', 'charge3', 'donut', 'blades', 'sweep', 'laser', 'spiral', 'meteor', 'shadowleap', 'summon', 'ring', 'cross'], say: '폭풍이 몰려온다! 해적왕의 칼끝에서 더 큰 파도가 일어나요' }, spdK: 1.65 }),
    set: { id: 'dw', name: '대마도의 물결', color: '#7FC8FF',
      fx: [{ n: 2, key: 'setSpd', v: 6, txt: '이동 속도 +6%' }, { n: 3, key: 'setGust', v: 18, txt: '함대의 불화살 — 공격이 맞으면 18% 확률로 화살 하나 더 (공격력·마력 중 큰 쪽의 50%, 바람 속성)' }, { n: 5, key: 'setLowDmg', v: 12, txt: '체력 50% 아래일 때 주는 피해 +12%' }, { n: 7, key: 'setTail', v: 15, txt: '순풍 — 몬스터를 잡으면 5초 동안 주는 피해 +15% · 이동 속도 +15%' }] },
    setDesc: '금빛 비늘에 은빛 물결을 두른 조선 수군 장수의 장비 (전설 세트). 해적왕의 그림자를 이기면 30% · 대장 넷을 이기면 5% 확률로 하나.', worn: 'dw',
    sp: { id: 'swJm', base: 'sw10', name: '이종무의 환도', icon79: 'ic_sw_jm', desc: '함대를 이끌고 바다를 건넌 장수의 칼. 해적왕의 그림자를 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'atkP'], fix: { atkP: 12 } },
    titles: [{ id: 'dm', name: '대마도의 제독', color: '#7FC8FF', how: '대마도 정벌 던전에서 해적왕의 그림자를 이기면' }, { id: 'dm1', name: '최초의 대마도 제독', color: '#DDF2FF', how: '이번 시즌에 가장 먼저 해적왕의 그림자를 이기면' }]
  });

  /* ───── ②-3 원나라의 일본 원정 던전 (후쿠오카, 옛 하카타) ─────
   *  1274년과 1281년. 원나라가 고려에 배를 짓게 하고 군사와 뱃사람을 끌고 감. 하카타만에는 1276년부터 돌담을 쌓음. 두 번째 원정군은 1281년 여름 큰바람에 배를 많이 잃음.
   *  → 적은 원정군의 그림자, 보스는 큰바람이 뭉친 용(사람이 아님). 끌려온 고려 뱃사람이 돌아갈 길을 등불 셋으로 밝히는 규칙. 고려 사람은 적으로 나오지 않음 */
  const YW = [{ f: 'k342', as: pic('fo_mongol', '그림자 초원 기병', 82, 'aggro', '#C87A3A', 'wind') }, { f: 'k347', as: pic('cc_s1', '그림자 원정군 궁수', 76, 'shoot', '#3A5A8A', 'fire') }, { f: 'k423', as: pic('cc_s0', '그림자 원정군 창병', 78, 'aggro', '#3A5A8A', 'dark') }];
  add({
    k: 'wn', name: '원나라의 일본 원정 던전', home: '후쿠오카', region: 0, icon: '🌀', color: '#B8A8FF', img: 'wn_boss_1', bx: 0.55, lv: { mob: [330, 360], gen: 510, boss: 820 },
    key: { name: '고려 배의 못', gate: '부서진 배들의 다리', open: '나무못 넷으로 배를 이었다! 북쪽 폭풍 속으로', col: '#B8A8FF' },
    txt: { hub: ['서쪽 초원 궁수 대장 · 동쪽 화약 대장', '서쪽 북 치는 대장 · 동쪽 큰 방패 대장'], bossSub: '등불 셋을 밝히면 고려 뱃사람들이 용을 붙잡아요',
      win: '폭풍의 용이 흩어지고 바다가 잔잔해졌다!', done: '끌려왔던 뱃사람들이 고향으로 노를 저어 가요. 대장 넷을 다시 이기고 고려 배의 못을 모으면 또 도전할 수 있어요', first: '원나라의 일본 원정의 기억을 처음으로 되찾았어요!' },
    rooms: { in: '하카타 바닷가', h1: '돌담 앞 갈림길', r0: '모래 언덕 길', g0: '돌담 아래 모래밭', r1: '그을린 솔숲 길', g1: '연기 나는 솔숲', r2: '바닷가 옛길', h2: '부서진 뱃머리 앞', r3: '신사로 가는 길', g2: '북소리의 뜰', r4: '이어 묶은 뱃길', g3: '이어 묶은 큰 배', boss: '폭풍 속의 갑판' },
    path: {
      in: { lv: 330, mob: [YW[0], YW[1], YW[2]], tree: 6, rock: 5, pond: 5 }, r0: { lv: 340, mob: [YW[0], YW[2], YW[1]], tree: 3, rock: 8, pond: 4 }, r1: { lv: 340, mob: [YW[1], YW[0], YW[2]], tree: 13, rock: 3, pond: 1 },
      r2: { lv: 348, mob: [YW[2], YW[0], YW[1]], tree: 7, rock: 6, pond: 3 }, r3: { lv: 360, mob: [YW[0], YW[1], YW[2]], tree: 9, rock: 5, pond: 2 }, r4: { lv: 360, mob: [YW[2], YW[1], YW[0]], tree: 2, rock: 8, pond: 8 }
    },
    art: { g0: { img: 'arena_wn_g0', el: [20.1, 15.7, 14.4, 7.6] }, g1: { img: 'arena_wn_g1', mood: 'dust', el: [20.5, 15.4, 13.8, 7.7] }, g2: { img: 'arena_wn_g2', el: [19.8, 17, 14.2, 7.6] }, g3: { img: 'arena_wn_g3', el: [20.1, 16, 13.2, 6.9] }, boss: { img: 'arena_wn_boss', el: [20.1, 16.8, 13.8, 6.4] } },
    gens: [
      Object.assign(sheet('wn_g0', 295), { name: '초원 궁수 대장', el: 'wind', light: '#8FC8FF', baseCol: '#8FC8FF', colors: { a: '#2E4A8A', b: '#1E2438', c: '#F0C8A0', d: '#8FC8FF' }, say: '"바다를 건너도 초원의 활은 빗나가지 않는다!" 털모자를 쓴 대장이 짧은 활을 당겼다!',
        skills: ['volley', 'homing', 'fan', 'barrage', 'tele', 'laser', 'spiral', 'cross', 'charge', 'mines'], skName: { volley: '잇달아 쏘기', homing: '따라오는 화살', fan: '다섯 화살', barrage: '화살 비', tele: '바람처럼 물러서기', laser: '꿰뚫는 화살', spiral: '회오리 화살', cross: '십자 화살', charge: '짧은 돌격', mines: '모래 속 덫' },
        cjRule: { only: ['fire', 'water'], cut: 0.2, txt: '불·물 스킬만 통해요' } }),
      Object.assign(sheet('wn_g1', 295), { name: '화약 대장', el: 'fire', light: '#FFB04A', baseCol: '#FFB04A', colors: { a: '#8A6A2A', b: '#2A2018', c: '#F0C8A0', d: '#FFB04A' }, say: '"이 소리를 들으면 말도 사람도 주저앉지!" 대장이 심지에 불이 붙은 쇠공을 치켜들었다!',
        skills: ['mines', 'meteor', 'ring', 'boomer', 'donut', 'fan', 'quake', 'barrage', 'mist', 'cross'], skName: { mines: '땅에 묻은 쇠공', meteor: '쇠공 쏟기', ring: '불꽃 고리', boomer: '쇠공 굴리기', donut: '터지는 고리', fan: '쇳조각 부채', quake: '큰 폭발', barrage: '불똥 비', mist: '화약 연기', cross: '십자 폭발' },
        cjRule: { only: ['water', 'wind'], cut: 0.2, txt: '물·바람 스킬만 통해요' } }),
      Object.assign(sheet('wn_g2', 300), { name: '북 치는 대장', el: 'thunder', light: '#FF9AA8', baseCol: '#FF9AA8', colors: { a: '#8A2A34', b: '#2A141C', c: '#F0C8A0', d: '#FF9AA8' }, say: '둥, 둥, 둥. "북소리가 멎을 때까지 물러설 수 없다!" 큰북을 멘 대장이 북채를 들었다!',
        skills: ['roar', 'ring', 'summon', 'quake', 'donut', 'windwall', 'spiral', 'slam', 'fan', 'cage'], skName: { roar: '우렁찬 북소리', ring: '울림 고리', summon: '군사 부르는 북', quake: '땅을 울리는 북', donut: '메아리 고리', windwall: '소리의 벽', spiral: '휘몰이 장단', slam: '북채 내려치기', fan: '울림 부채', cage: '북소리 울타리' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('wn_g3', 320), { name: '큰 방패 대장', el: 'dark', light: '#C8A8FF', baseCol: '#C8A8FF', colors: { a: '#34343E', b: '#18181E', c: '#F0C8A0', d: '#C8A8FF' }, say: '"이 배에서 내릴 수 있는 자는 없다!" 쇠 비늘 옷의 대장이 둥근 방패로 뱃길을 막아섰다!',
        skills: ['charge', 'sweep', 'chargeslam', 'laser', 'leap', 'slam', 'boomer', 'donut', 'spin', 'chain'], skName: { charge: '방패 밀치기', sweep: '긴 창 휩쓸기', chargeslam: '온 힘으로 내려찍기', laser: '꿰뚫는 창끝', leap: '돛대에서 뛰어내리기', slam: '방패 찍기', boomer: '방패 던지기', donut: '갑판 울리기', spin: '창 돌리기', chain: '이어 찌르기' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('wn_boss', 360), { name: '폭풍의 용', spot: 'lamp', el: 'thunder', light: '#B8A8FF', baseCol: '#B8A8FF', human: false, colors: { a: '#2A3A7A', b: '#141A3C', c: '#F0F4FF', d: '#FFD23F' },
      say: '부서진 돛대를 몸에 감은 용이 먹구름 속에서 고개를 내밀었다. 뱃사람들의 울음이 바람에 섞여 들려온다. 도목수가 외친다. "등불을 밝혀 주게! 배들이 돌아올 길을 찾을 걸세!"',
      skills: ['spiral', 'laser', 'meteor', 'charge3', 'ring', 'donut', 'sweep', 'barrage', 'leap', 'cross', 'quake', 'summon', 'fan', 'shadowleap', 'chargeslam', 'homing'],
      skName: { spiral: '회오리바람', laser: '번개 숨결', meteor: '떨어지는 돛대', charge3: '몰아치는 파도', ring: '천둥 고리', donut: '태풍의 눈', sweep: '꼬리 휩쓸기', barrage: '벼락 비', leap: '구름 타고 덮치기', cross: '십자 번개', quake: '갑판 뒤흔들기', summon: '원정군의 그림자', fan: '비바람 부채', shadowleap: '먹구름 속 습격', chargeslam: '해일 내려치기', homing: '쫓아오는 번개' },
      phase2: { at: 0.6, skills: ['spiral', 'meteor', 'donut', 'laser', 'charge3', 'barrage', 'homing', 'sweep', 'cross', 'summon', 'ring', 'chargeslam'], say: '바람이 두 배로 거세진다! 벼락과 돛대가 쉬지 않고 떨어져요' }, spdK: 1.65 }),
    set: { id: 'yw', name: '잠든 폭풍', color: '#B8A8FF',
      fx: [{ n: 2, key: 'setCdCut', v: 6, txt: '스킬 재사용 시간 −6%' }, { n: 3, key: 'setSage', v: 40, txt: '모이는 번개 — 10초마다 다음 스킬 하나의 피해 +40% (평타 제외)' }, { n: 5, key: 'setShield', v: 12, txt: '태풍의 눈 — 30초마다 5초 동안 보호막 (최대 체력의 12%)' }, { n: 7, key: 'setLowDmg', v: 12, txt: '체력 50% 아래일 때 주는 피해 +12%' }] },
    setDesc: '흰 비늘과 보랏빛 비단에 금빛 구름과 번개를 새긴 바다 지킴이의 장비 (전설 세트). 폭풍의 용을 이기면 30% · 대장 넷을 이기면 5% 확률로 하나.', worn: 'yw',
    sp: { id: 'axGo', base: 'ax10', name: '고려 도목수의 큰 도끼', icon79: 'ic_ax_go', desc: '배를 짓던 도목수의 큰 도끼. 돌아갈 배를 짓겠다는 다짐이 새겨져 있다. 폭풍의 용을 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'atkP'], fix: { hpP: 12 } },
    titles: [{ id: 'wn', name: '폭풍을 잠재운 자', color: '#B8A8FF', how: '원나라의 일본 원정 던전에서 폭풍의 용을 이기면' }, { id: 'wn1', name: '최초로 폭풍을 잠재운 자', color: '#EDE6FF', how: '이번 시즌에 가장 먼저 폭풍의 용을 이기면' }]
  });

  /* ───── ②-4 병자호란 던전 (수원에서 남한산성으로) ─────
   *  1636년 12월 청군이 언 강을 건너 내려오고 인조는 남한산성에 들어감. 군사들이 동상에 걸릴 만큼 추웠고, 수원 광교산에서는 전라 병사 김준룡의 군사가 이겨 청 태종의 사위 양고리가 죽음 (민족문화대백과 E0010555).
   *  → 모닥불 셋을 지펴 성안 군사의 언 손을 녹이는 규칙. 진 전쟁이므로 이기는 까닭은 성안 백성을 지키는 것 · 조선 군사는 적으로 나오지 않음 */
  const QW = [{ f: 'k342', as: pic('fo_qing_horse', '그림자 청군 기병', 84, 'aggro', '#C89A3A', 'wind') }, { f: 'k347', as: pic('fo_qing_bow', '그림자 청군 궁수', 74, 'shoot', '#2E5AA0', 'dark') }, { f: 'k423', as: pic('fo_jurchen_lance', '그림자 청군 창기병', 84, 'aggro', '#5A5A64', 'earth') }];
  add({
    k: 'bj', name: '병자호란 던전', home: '수원', region: 5, icon: '❄️', color: '#CFEFFF', img: 'bj_boss_1', bx: 0.55, lv: { mob: [370, 400], gen: 540, boss: 880 },
    key: { name: '성문의 빗장', gate: '남한산성 남문', open: '빗장 넷을 모아 성문을 열었다! 북쪽 성문 앞으로', col: '#CFEFFF' },
    txt: { hub: ['서쪽 눈보라 선봉장 · 동쪽 달밤의 정찰 대장', '서쪽 사다리 부대장 · 동쪽 홍이포 대장'], bossSub: '모닥불 셋을 지피면 성안 군사들이 함께 쏴요',
      win: '눈보라가 그치고 성문 위로 해가 떠올랐다!', done: '성안의 백성들이 따뜻한 밥을 지어요. 대장 넷을 다시 이기고 성문의 빗장을 모으면 또 도전할 수 있어요', first: '병자호란의 기억을 처음으로 되찾았어요!' },
    rooms: { in: '광교산 눈길', h1: '얼어붙은 갈림길', r0: '나루로 가는 길', g0: '얼어붙은 나루', r1: '눈 쌓인 솔숲', g1: '숲속의 야영지', r2: '남한산 오르막', h2: '남한산성 남문 앞', r3: '성벽 안길', g2: '성벽 위 마당', r4: '맞은편 봉우리 길', g3: '홍이포 언덕', boss: '눈 내리는 성문 앞' },
    path: {
      in: { lv: 370, mob: [QW[0], QW[1], QW[2]], tree: 10, rock: 5, pond: 1 }, r0: { lv: 380, mob: [QW[0], QW[2], QW[1]], tree: 4, rock: 5, pond: 7 }, r1: { lv: 380, mob: [QW[1], QW[0], QW[2]], tree: 14, rock: 3, pond: 0 },
      r2: { lv: 390, mob: [QW[2], QW[0], QW[1]], tree: 8, rock: 8, pond: 0 }, r3: { lv: 400, mob: [QW[0], QW[1], QW[2]], tree: 6, rock: 8, pond: 1 }, r4: { lv: 400, mob: [QW[2], QW[1], QW[0]], tree: 7, rock: 9, pond: 0 }
    },
    art: { g0: { img: 'arena_bj_g0', mood: 'snow', el: [20.8, 15.8, 14, 6.9] }, g1: { img: 'arena_bj_g1', mood: 'snow', el: [20, 16, 15, 7.6] }, g2: { img: 'arena_bj_g2', el: [20, 16.4, 14.6, 7.3] }, g3: { img: 'arena_bj_g3', mood: 'snow', el: [20, 16.4, 14, 7] }, boss: { img: 'arena_bj_boss', mood: 'snow', el: [20, 16.6, 15, 7.2] } },
    gens: [
      Object.assign(sheet('bj_g0', 300), { name: '눈보라 선봉장', el: 'wind', light: '#BFE8FF', baseCol: '#BFE8FF', colors: { a: '#E8E0D0', b: '#5A2A2E', c: '#F0C8A0', d: '#BFE8FF' }, say: '"강이 얼었으니 길이 열렸다!" 흰 갑옷의 선봉장이 언 강을 건너 긴 창을 겨누었다!',
        skills: ['charge3', 'laser', 'sweep', 'fan', 'leap', 'cross', 'spin', 'summon', 'ring', 'blades'], skName: { charge3: '얼음판 돌격', laser: '꿰뚫는 창끝', sweep: '긴 창 휩쓸기', fan: '눈보라 부채', leap: '뛰어 찌르기', cross: '십자 찌르기', spin: '창 돌리기', summon: '기병 부르기', ring: '얼음 고리', blades: '창바람' },
        cjRule: { only: ['fire', 'earth'], cut: 0.2, txt: '불·땅 스킬만 통해요' } }),
      Object.assign(sheet('bj_g1', 295), { name: '달밤의 정찰 대장', el: 'dark', light: '#C8A8FF', baseCol: '#C8A8FF', colors: { a: '#2A3458', b: '#141830', c: '#F0C8A0', d: '#C8A8FF' }, say: '"불을 피우다니, 여기 있다고 알려 주는구나." 검은 털옷의 대장이 숲에서 활을 겨누었다!',
        skills: ['volley', 'tele', 'homing', 'barrage', 'laser', 'mines', 'fan', 'spiral', 'mist', 'cross'], skName: { volley: '잇달아 쏘기', tele: '눈숲에 숨기', homing: '따라오는 화살', barrage: '화살 비', laser: '꿰뚫는 화살', mines: '눈 속의 덫', fan: '다섯 화살', spiral: '회오리 화살', mist: '달밤 안개', cross: '십자 화살' },
        cjRule: { only: ['light', 'thunder'], cut: 0.2, txt: '빛·번개 스킬만 통해요' } }),
      Object.assign(sheet('bj_g2', 310), { name: '사다리 부대장', el: 'earth', light: '#FFD08A', baseCol: '#FFD08A', colors: { a: '#8A2A2E', b: '#2A1418', c: '#F0C8A0', d: '#FFD08A' }, say: '"이 성벽을 오늘 밤 안에 넘는다!" 붉은 갑옷의 부대장이 커다란 나무망치를 메고 성벽에 올라섰다!',
        skills: ['slam', 'quake', 'chargeslam', 'leap', 'donut', 'spin', 'boomer', 'charge', 'roar', 'chain'], skName: { slam: '망치 내려치기', quake: '성벽 울리기', chargeslam: '온 힘으로 내려치기', leap: '사다리에서 뛰어내리기', donut: '돌조각 고리', spin: '망치 돌리기', boomer: '망치 던지기', charge: '어깨로 밀기', roar: '우렁찬 고함', chain: '이어 치기' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('bj_g3', 300), { name: '홍이포 대장', el: 'fire', light: '#FFB06A', baseCol: '#FFB06A', colors: { a: '#2E4066', b: '#161C30', c: '#F0C8A0', d: '#FFB06A' }, say: '"성벽이 아무리 단단해도 이 소리는 막지 못한다!" 대장이 불붙은 막대를 대포 심지에 갖다 댔다!',
        skills: ['meteor', 'laser', 'quake', 'mines', 'donut', 'fan', 'barrage', 'ring', 'cross', 'boomer'], skName: { meteor: '포탄 쏟기', laser: '대포 한 발', quake: '땅 울리는 포성', mines: '땅에 묻은 화약', donut: '화약 연기 고리', fan: '불똥 부채', barrage: '불똥 비', ring: '불꽃 고리', cross: '십자 폭발', boomer: '꽂을대 던지기' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('bj_boss', 350), { name: '홍타이지의 그림자', spot: 'ember', el: 'water', light: '#BFE8FF', baseCol: '#BFE8FF', colors: { a: '#C89A3A', b: '#1A2A4A', c: '#F0C8A0', d: '#BFE8FF' },
      say: '금빛 갑옷에 흰 털 망토를 두른 그림자가 눈보라를 몰고 왔다. "성문을 열어라. 겨울은 나의 편이다." 이시백이 외친다. "모닥불을 지펴 주시오! 군사들의 손이 얼었소!"',
      skills: ['sweep', 'charge3', 'laser', 'ice', 'blades', 'leap', 'summon', 'meteor', 'donut', 'chargeslam', 'barrage', 'spiral', 'cross', 'shadowleap', 'ring', 'quake'],
      skName: { sweep: '금빛 칼 휩쓸기', charge3: '눈보라 돌격', laser: '큰 활 한 발', ice: '얼음판 깔기', blades: '얼음 칼바람', leap: '성문 앞 뛰어들기', summon: '기병 부르기', meteor: '홍이포 쏟기', donut: '눈보라의 눈', chargeslam: '온 힘으로 내려 베기', barrage: '화살 비', spiral: '회오리 눈보라', cross: '십자 베기', shadowleap: '눈보라 속 습격', ring: '서리 고리', quake: '성벽 울리기' },
      phase2: { at: 0.6, skills: ['charge3', 'meteor', 'sweep', 'laser', 'spiral', 'blades', 'barrage', 'chargeslam', 'ice', 'shadowleap', 'donut', 'summon'], say: '눈보라가 더 거세진다! 포성과 화살이 쉬지 않고 쏟아져요' }, spdK: 1.65 }),
    set: { id: 'nh', name: '남한산성의 눈꽃', color: '#CFEFFF',
      fx: [{ n: 2, key: 'setCdCut', v: 6, txt: '스킬 재사용 시간 −6%' }, { n: 3, key: 'setSage', v: 40, txt: '언 손을 녹이는 불 — 10초마다 다음 스킬 하나의 피해 +40% (평타 제외)' }, { n: 5, key: 'setShield', v: 12, txt: '굳게 닫은 성문 — 30초마다 5초 동안 보호막 (최대 체력의 12%)' }, { n: 7, key: 'setLowDmg', v: 12, txt: '체력 50% 아래일 때 주는 피해 +12%' }] },
    setDesc: '남색 두정갑에 은빛 눈꽃을 새긴 산성 장수의 장비 (전설 세트). 홍타이지의 그림자를 이기면 30% · 대장 넷을 이기면 5% 확률로 하나.', worn: 'nh',
    sp: { id: 'gnGk', base: 'gn10', name: '광교산의 조총', icon79: 'ic_gn_gk', desc: '눈 덮인 광교산에서 산성을 구하러 온 군사들의 조총. 홍타이지의 그림자를 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'atkP'], fix: { critD: 25 } },
    titles: [{ id: 'bj', name: '남한산성을 지킨 자', color: '#CFEFFF', how: '병자호란 던전에서 홍타이지의 그림자를 이기면' }, { id: 'bj1', name: '최초로 남한산성을 지킨 자', color: '#EEFAFF', how: '이번 시즌에 가장 먼저 홍타이지의 그림자를 이기면' }]
  });

  /* ───── ②-5 사르후 던전 (허투알라) ─────
   *  1619년 3월. 명나라 군대가 네 길로 나뉘어 차례로 무너지고, 조선군은 부차에서 싸움. 김응하는 3천 군사로 맞서다 전사, 명나라가 요동백에 봉하고 조선이 영의정을 내림 (민족문화대백과 E0010157).
   *  → 모래바람은 시간의 요괴가 일으킨 것(지어낸 이야기). 바람막이 깃발 셋을 세우면 조총 연기가 걷히고 김응하의 군사가 함께 쏨. 조선·명나라 군사는 적으로 나오지 않음 */
  const JW = [{ f: 'k342', as: pic('fo_jurchen_lance', '그림자 후금 창기병', 84, 'aggro', '#5A5A64', 'earth') }, { f: 'k347', as: pic('fo_jurchen_bow', '그림자 후금 궁기병', 80, 'shoot', '#3E7C80', 'wind') }, { f: 'k423', as: pic('fo_qing_horse', '그림자 팔기 기병', 84, 'aggro', '#C89A3A', 'fire') }];
  add({
    k: 'sr', name: '사르후 던전', home: '허투알라', region: 4, icon: '🌾', color: '#FFD87A', img: 'sr_boss_1', bx: 0.55, lv: { mob: [410, 440], gen: 570, boss: 940 },
    key: { name: '네 길의 군령기', gate: '부차 들판', open: '흩어진 네 길의 군령기를 모았다! 북쪽 부차 들판으로', col: '#FFD87A' },
    txt: { hub: ['서쪽 노란 깃발 칼잡이 · 동쪽 흰 깃발 궁수', '서쪽 붉은 깃발 방패 · 동쪽 푸른 깃발 창'], bossSub: '바람막이 깃발 셋을 세우면 조선군이 함께 쏴요',
      win: '모래바람이 멎고 버드나무 잎이 흔들린다!', done: '흩어졌던 군사들이 서로를 찾아 고향으로 걸어가요. 대장 넷을 다시 이기고 군령기를 모으면 또 도전할 수 있어요', first: '사르후 전투의 기억을 처음으로 되찾았어요!' },
    rooms: { in: '사르후 산길', h1: '네 갈래 길', r0: '녹다 만 강가', g0: '눈 녹는 들판', r1: '참호 사이 길', g1: '상간하다의 진영', r2: '연기 오르는 고개', h2: '부차 들판 어귀', r3: '안개 낀 숲길', g2: '숲속의 방패 진영', r4: '돌 많은 비탈', g3: '산성의 앞마당', boss: '부차의 버드나무 들판' },
    path: {
      in: { lv: 410, mob: [JW[0], JW[1], JW[2]], tree: 9, rock: 5, pond: 1 }, r0: { lv: 420, mob: [JW[0], JW[2], JW[1]], tree: 4, rock: 5, pond: 6 }, r1: { lv: 420, mob: [JW[1], JW[0], JW[2]], tree: 3, rock: 8, pond: 0 },
      r2: { lv: 430, mob: [JW[2], JW[0], JW[1]], tree: 7, rock: 7, pond: 1 }, r3: { lv: 440, mob: [JW[0], JW[1], JW[2]], tree: 14, rock: 3, pond: 1 }, r4: { lv: 440, mob: [JW[2], JW[1], JW[0]], tree: 5, rock: 11, pond: 0 }
    },
    art: { g0: { img: 'arena_sr_g0', el: [20.4, 15.6, 15, 8] }, g1: { img: 'arena_sr_g1', mood: 'dust', el: [20, 14.6, 14, 7.6] }, g2: { img: 'arena_sr_g2', el: [20, 16.2, 14.2, 7.4] }, g3: { img: 'arena_sr_g3', el: [20, 15.8, 14.4, 7.2] }, boss: { img: 'arena_sr_boss', mood: 'dust', el: [20, 16.6, 14.6, 6.9] } },
    gens: [
      Object.assign(sheet('sr_g0', 300), { name: '정황기 칼잡이 대장', el: 'earth', light: '#FFD87A', baseCol: '#FFD87A', colors: { a: '#C89A3A', b: '#2A2018', c: '#F0C8A0', d: '#FFD87A' }, say: '"네 길로 나뉘어 왔다고? 우리는 한 길로만 간다!" 노란 갑옷의 대장이 휘어진 칼을 들었다!',
        skills: ['charge3', 'blades', 'slam', 'spin', 'fan', 'leap', 'cross', 'summon', 'ring', 'chain'], skName: { charge3: '세 번 달려들기', blades: '칼바람', slam: '내려 베기', spin: '칼 돌리기', fan: '흙먼지 부채', leap: '뛰어 베기', cross: '십자 베기', summon: '팔기군 부르기', ring: '흙먼지 고리', chain: '이어 베기' },
        cjRule: { only: ['water', 'wind'], cut: 0.2, txt: '물·바람 스킬만 통해요' } }),
      Object.assign(sheet('sr_g1', 295), { name: '정백기 궁수 대장', el: 'wind', light: '#CFEFFF', baseCol: '#CFEFFF', colors: { a: '#D8D0C0', b: '#3A3030', c: '#F0C8A0', d: '#CFEFFF' }, say: '"참호 속에 숨어도 화살은 하늘에서 떨어진다!" 흰 갑옷의 대장이 큰 활을 당겼다!',
        skills: ['barrage', 'volley', 'laser', 'fan', 'homing', 'cross', 'spiral', 'tele', 'mines', 'charge'], skName: { barrage: '화살 비', volley: '잇달아 쏘기', laser: '꿰뚫는 화살', fan: '다섯 화살', homing: '따라오는 화살', cross: '십자 화살', spiral: '회오리 화살', tele: '모래바람 속으로', mines: '참호 속 덫', charge: '짧은 돌격' },
        cjRule: { only: ['fire', 'thunder'], cut: 0.2, txt: '불·번개 스킬만 통해요' } }),
      Object.assign(sheet('sr_g2', 310), { name: '정홍기 방패 대장', el: 'fire', light: '#FF9A7A', baseCol: '#FF9A7A', colors: { a: '#7A2A2E', b: '#24141A', c: '#F0C8A0', d: '#FF9A7A' }, say: '"나무 방패를 앞세워라!" 붉은 갑옷의 대장이 두꺼운 방패를 세우고 도끼를 들었다!',
        skills: ['charge', 'slam', 'windwall', 'quake', 'spin', 'boomer', 'donut', 'roar', 'chargeslam', 'sweep'], skName: { charge: '방패 밀기', slam: '도끼 내려찍기', windwall: '방패 울타리', quake: '숲 울리기', spin: '도끼 돌리기', boomer: '도끼 던지기', donut: '모닥불 고리', roar: '우렁찬 고함', chargeslam: '온 힘으로 내려찍기', sweep: '크게 휘두르기' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('sr_g3', 305), { name: '정람기 창 대장', el: 'dark', light: '#C8A8FF', baseCol: '#C8A8FF', colors: { a: '#2E3A66', b: '#161C34', c: '#F0C8A0', d: '#C8A8FF' }, say: '"성문까지 온 것은 칭찬해 주마." 푸른 갑옷의 대장이 갈고리 달린 창을 돌렸다!',
        skills: ['sweep', 'laser', 'shadowleap', 'charge', 'cage', 'spin', 'cross', 'fan', 'summon', 'spiral'], skName: { sweep: '갈고리 휩쓸기', laser: '꿰뚫는 창끝', shadowleap: '그림자 찌르기', charge: '창 돌격', cage: '창 울타리', spin: '창 돌리기', cross: '십자 찌르기', fan: '창끝 부채', summon: '창병 부르기', spiral: '그림자 회오리' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('sr_boss', 350), { name: '누르하치의 그림자', spot: 'wind', el: 'earth', light: '#FFD87A', baseCol: '#FFD87A', colors: { a: '#B88A2A', b: '#2A1E3A', c: '#F0C8A0', d: '#FFD87A' },
      say: '용 무늬 갑옷의 늙은 임금의 그림자가 긴 칼을 땅에 짚었다. "네 길로 오면 네 번 이기면 될 뿐." 버드나무 아래에서 김응하가 활을 든다. "바람만 막아 주시오. 우리 군사는 아직 쏠 수 있소!"',
      skills: ['charge3', 'sweep', 'slam', 'spiral', 'blades', 'summon', 'laser', 'donut', 'leap', 'chargeslam', 'quake', 'barrage', 'cross', 'shadowleap', 'fan', 'ring'],
      skName: { charge3: '철기병의 돌격', sweep: '긴 칼 휩쓸기', slam: '내려 베기', spiral: '모래 회오리', blades: '흙먼지 칼바람', summon: '팔기군 부르기', laser: '땅을 가르는 칼', donut: '모래바람의 눈', leap: '들판 뛰어넘기', chargeslam: '온 힘으로 내려 베기', quake: '말발굽 소리', barrage: '화살 비', cross: '십자 베기', shadowleap: '먼지 속 습격', fan: '모래 부채', ring: '흙먼지 고리' },
      phase2: { at: 0.6, skills: ['charge3', 'spiral', 'sweep', 'chargeslam', 'summon', 'laser', 'donut', 'shadowleap', 'barrage', 'blades', 'quake', 'slam'], say: '땅이 울린다! 철기병의 돌격과 모래 회오리가 잦아져요' }, spdK: 1.65 }),
    set: { id: 'br', name: '버드나무 아래의 맹세', color: '#FFD87A',
      fx: [{ n: 2, key: 'setSpd', v: 6, txt: '이동 속도 +6%' }, { n: 3, key: 'setGust', v: 18, txt: '끝까지 쏘는 활 — 공격이 맞으면 18% 확률로 화살 하나 더 (공격력·마력 중 큰 쪽의 50%, 바람 속성)' }, { n: 5, key: 'setLowDmg', v: 12, txt: '체력 50% 아래일 때 주는 피해 +12%' }, { n: 7, key: 'setTail', v: 15, txt: '물러서지 않는 마음 — 몬스터를 잡으면 5초 동안 주는 피해 +15% · 이동 속도 +15%' }] },
    setDesc: '붉은 두정갑에 은빛 버들잎을 새긴 조선 장수의 장비 (전설 세트). 누르하치의 그림자를 이기면 30% · 대장 넷을 이기면 5% 확률로 하나.', worn: 'br',
    sp: { id: 'bwKh', base: 'bw10', name: '김응하의 활', icon79: 'ic_bw_kh', desc: '버드나무 아래에서 끝까지 시위를 당겼다는 장수의 활. 누르하치의 그림자를 이기면 10% 확률로.', good: ['dmg', 'critD', 'crit', 'hpP', 'atkP'], fix: { atkP: 12 } },
    titles: [{ id: 'sr', name: '버드나무의 장군', color: '#FFD87A', how: '사르후 던전에서 누르하치의 그림자를 이기면' }, { id: 'sr1', name: '최초의 버드나무 장군', color: '#FFF3CC', how: '이번 시즌에 가장 먼저 누르하치의 그림자를 이기면' }]
  });

  /* ───── ③ 싸움터 ─────  st = 사냥터 · ally = 함께 싸우는 사람 · foe = 물결에 나오는 군사 · wave = 물결마다 마릿수 · folk = 구할 백성 */
  const ALLY = {
    yi: { nm: '이성계', sheet: 'hg_yi', h: 108, col: '#FFE08A', iv: 1.5, k: 1.1, els: ['light'], hi: '왜구가 운봉까지 들어왔소. 이 활로 길을 열 테니 함께 갑시다.', go: '하늘이 도우신다! 맞아라!' },
    sun: { nm: '이순신', sheet: 'hg_sun', h: 100, col: '#8FD0FF', iv: 1.5, k: 1.1, els: ['wind'], hi: '조산보 만호 이순신이오. 붙잡힌 백성을 두고 물러설 수는 없소.', go: '백성을 놓아라!' },
    mu: { nm: '이종무', sheet: 'dm_yi', h: 108, col: '#8FD0FF', iv: 1.5, k: 1.1, els: ['light'], hi: '배 이백스물일곱 척이 바다를 건넜소. 붙잡힌 백성을 찾아 함께 돌아갑시다.', go: '함대여, 쏘아라!' },
    hw: { nm: '황형', sheet: 'wr_sp', h: 104, col: '#FFB08A', iv: 1.6, k: 1.2, els: ['fire'], hi: '제포가 불타고 있소. 이 황형과 함께 포구를 되찾읍시다.', go: '포구에서 물러가라!' },
    yd: { nm: '양달사', sheet: 'wr_em', h: 100, col: '#BFE8FF', iv: 1.3, k: 1.0, els: ['wind'], hi: '상중이라 흰옷을 입었으나, 고을이 무너지는 것을 보고만 있을 수는 없소.', go: '의병들이여, 나를 따르시오!' },
    ck: { nm: '척계광', sheet: 'wr_cg', h: 106, col: '#FFD87A', iv: 1.5, k: 1.1, els: ['light'], hi: '우리는 열두 사람이 한 몸이오. 내 곁에서 떨어지지 마시오.', go: '원앙진, 앞으로!' },
    do: { nm: '고려 도목수', sheet: 'wn_do', h: 106, col: '#FFD98A', iv: 1.6, k: 1.2, els: ['light'], hi: '변산에서 배를 짓다가 여기까지 끌려왔네. 뱃사람들을 데리고 집으로 돌아가고 싶네.', go: '밧줄을 던져라!' },
    js: { nm: '지수신', sheet: 'wr_bg', h: 106, col: '#D8B8FF', iv: 1.5, k: 1.1, els: ['light'], hi: '임존성을 지키는 지수신이오. 강가로 피란하는 사람들부터 지켜 주시오.', go: '한 사람도 내줄 수 없다!' },
    jn: { nm: '자나 웨카타', sheet: 'wr_rk', h: 104, col: '#FFB8C8', iv: 1.5, k: 1.1, els: ['wind'], hi: '류큐의 자나 웨카타라 하오. 나하의 포구에 쇠사슬을 걸어 두었소. 함께 막아 주시오.', go: '포구를 닫아라!' },
    em: { nm: '마을 어머니', sheet: 'wr_cj', h: 98, col: '#FFE9A0', iv: 1.3, k: 1.0, els: ['light'], hi: '남의 나라 군대끼리 왜 우리 마을에서 싸운단 말이오. 아이들부터 피하게 도와주시오.', go: '아이들에게서 떨어져라!' },
    kh: { nm: '김응하', sheet: 'sr_ha', h: 108, col: '#FFE08A', iv: 1.5, k: 1.1, els: ['light'], hi: '선천에서 온 김응하요. 네 길의 군사가 흩어졌소. 한 사람이라도 더 고향으로 돌려보냅시다.', go: '물러서지 마라! 쏘아라!' },
    si: { nm: '이시백', sheet: 'bj_si', h: 106, col: '#CFEFFF', iv: 1.5, k: 1.1, els: ['fire'], hi: '산성을 지키는 이시백이오. 성안의 백성이 추위와 배고픔에 떨고 있소. 길을 열어 주시오.', go: '모두 함께 쏘아라!' },
    nm: { nm: '남이흥', sheet: 'wr_jm', h: 106, col: '#FFD87A', iv: 1.5, k: 1.1, els: ['fire'], hi: '안주성의 남이흥이오. 백성들이 강을 건널 때까지만 버팁시다.', go: '성벽의 활이여, 쏘아라!' },
    dr: { nm: '피란길의 의원', sheet: 'wr_sh', h: 98, col: '#FFE9A0', iv: 1.4, k: 1.0, els: ['light'], hi: '누가 이기든 다치는 사람은 똑같아요. 피란하는 사람들을 함께 옮겨 주세요.', go: '다친 사람에게서 떨어져요!' },
    sy: { nm: '신유', sheet: 'wr_ns', h: 106, col: '#FFC88A', iv: 1.7, k: 1.3, els: ['fire'], hi: '조총수 이백 명을 이끌고 온 신유요. 먼 강까지 왔으니 한 사람도 빠짐없이 집으로 돌아갑시다.', go: '조총 대열, 한꺼번에 쏴라!' }
  };
  const BF = {
    nd: { st: 'f64', name: '녹둔도의 가을', sub: '1587년 두만강 어귀', col: '#8FD0FF', ally: 'sun', nat: 'kr', wave: [8, 11, 14], folk: ['npc_vil1', 'npc_vil2', 'npc_vil3'], save: '붙잡힌 백성',
      foe: [pic('fo_jurchen_hunt', '그림자 올적합 사냥꾼', 68, 'aggro', '#8A5A34', 'earth'), pic('fo_jurchen_bow', '그림자 여진 궁기병', 78, 'shoot', '#3E7C80', 'wind'), pic('fo_jurchen_lance', '그림자 여진 창기병', 80, 'aggro', '#8C98A6', 'dark')],
      tell: ['추수하던 날 아침, 안개 속에서 여진의 기병이 울타리를 에워쌌어요.', '군사 대부분이 들에 나가 있어 목책 안에는 몇 사람뿐이에요. 젊은 이순신이 활을 들고 문 앞에 섰어요.', '요괴왕은 이 아침을 끝없이 되풀이시키고 있어요. 그림자 군사를 물리치고 붙잡힌 백성을 되찾아 주세요.'],
      rule: '', lines: ['첫 번째 백성이 풀려났어요! 그림자 기병이 다시 몰려와요', '두 번째 백성도 풀려났어요! 이제 창기병까지 달려와요', '백성을 모두 되찾았어요! 그런데 그들의 우두머리가 돌아섰어요'],
      boss: Object.assign(sheet('hg_mani', 175), { name: '그림자 추장 마니응개', el: 'earth', light: '#BFE8FF', baseCol: '#BFE8FF', shape: 'golem', kind: 'boss', noKnock: true, aura: true, spdK: 1.1, nb: 3, immune: null, colors: { a: '#5A4634', b: '#2A2018', c: '#F0C8A0', d: '#BFE8FF' },
        skills: ['slam', 'charge', 'fan', 'spin', 'summon', 'ring'], skName: { slam: '큰 칼 내려치기', charge: '눈보라 돌격', fan: '칼바람', spin: '칼 돌리기', summon: '사냥꾼 부르기', ring: '서리 고리' } }), bossSay: '"울타리를 넘어라!" 털옷을 입은 추장의 그림자가 큰 칼을 어깨에 메고 나타났다!',
      win: '되풀이되던 아침이 비로소 저물었어요. 이순신: "고맙소. 이 일을 잊지 않겠소."' },
    sp: { st: 'k154', name: '불타는 제포', sub: '1510년 웅포 앞바다', col: '#FFB08A', ally: 'hw', nat: 'kr', wave: [7, 9, 11, 13], folk: ['npc_vil3', 'npc_vil1', 'npc_vil2', 'npc_vil1'], save: '붙잡힌 백성',
      foe: [WG[0].as, WG[2].as, WG[1].as, pic('wae_samurai', '그림자 섬 무사', 82, 'aggro', '#8A4A2A', 'fire')],
      tell: ['4월의 새벽, 부산포와 제포에 불길이 올랐어요. 대마도에서 온 배까지 포구를 메웠어요.', '성문이 열리고 백성들이 붙잡혔어요. 황형이 군사를 모아 배를 타고 앞바다로 달려왔어요.', '요괴왕은 이 불길을 꺼지지 않게 붙잡아 두고 있어요. 물결 네 번을 막고 포구를 되찾아 주세요.'], rule: '물결이 네 번 몰려와요.',
      lines: ['백성 한 명이 풀려났어요! 창병이 갑판으로 올라와요', '두 번째 백성도 풀려났어요! 건너편 배에서 화살이 날아와요', '세 번째 백성도 풀려났어요! 섬 무사들까지 건너왔어요', '백성을 모두 되찾았어요! 그런데 가장 큰 배에서 대장이 건너와요'],
      boss: Object.assign(sheet('wr_spb', 185), { name: '그림자 섬 대장', el: 'fire', light: '#FFB08A', baseCol: '#FFB08A', shape: 'golem', kind: 'boss', noKnock: true, aura: true, spdK: 1.1, nb: 3, immune: null, colors: { a: '#8A4A2A', b: '#2A1810', c: '#F0C8A0', d: '#FFB08A' },
        skills: ['sweep', 'charge', 'spin', 'slam', 'summon', 'fan'], skName: { sweep: '언월도 휩쓸기', charge: '불길 돌격', spin: '언월도 돌리기', slam: '내려 베기', summon: '섬 군사 부르기', fan: '불씨 부채' } }), bossSay: '"포구는 이제 우리 것이다!" 금빛 부채 투구를 쓴 대장의 그림자가 언월도를 들고 갑판으로 뛰어올랐다!',
      win: '포구의 불길이 꺼지고 아침 바다가 보여요. 황형: "백성들이 집으로 돌아가는구려. 고맙소."' },
    em: { st: 'k59', name: '월출산의 흰옷 의병', sub: '1555년 영암', col: '#BFE8FF', ally: 'yd', nat: 'kr', wave: [9, 11, 13], folk: ['npc_vil2', 'npc_vil3', 'npc_vil1'], save: '붙잡힌 백성', heal: 0.3,
      foe: [WG[0].as, WG[1].as, pic('wae_ronin', '그림자 떠돌이 칼잡이', 78, 'aggro', '#5A4A6A', 'dark'), WG[2].as],
      tell: ['왜구의 배가 달량포를 휩쓸고 영암까지 올라왔어요. 고을 여러 곳이 이미 무너졌어요.', '어머니의 상을 치르던 양달사가 흰옷을 입은 채 의병을 모아 월출산 아래에 섰다고 전해요.', '요괴왕이 이 싸움을 끝나지 않게 붙잡고 있어요. 의병과 함께 영암을 지켜 주세요.'], rule: '물결을 막을 때마다 의병들이 물을 나눠 주어 체력과 마나가 30% 차요.',
      lines: ['의병들이 물을 나눠 주었어요! 화살 부대가 다가와요', '의병들이 또 힘을 북돋아 주어요! 떠돌이 칼잡이들이 몰려와요', '백성을 모두 되찾았어요! 땅이 울리며 거대한 닻이 보여요'],
      boss: Object.assign(sheet('wr_emb', 190), { name: '그림자 닻 두목', el: 'earth', light: '#D8C08A', baseCol: '#D8C08A', shape: 'golem', kind: 'boss', noKnock: true, aura: true, spdK: 1.05, nb: 3, immune: null, colors: { a: '#3A3A44', b: '#1A1A24', c: '#F0C8A0', d: '#D8C08A' },
        skills: ['slam', 'boomer', 'quake', 'spin', 'summon', 'donut'], skName: { slam: '닻 내려찍기', boomer: '닻 던지기', quake: '땅 울리기', spin: '닻 돌리기', summon: '뱃사람 부르기', donut: '사슬 고리' } }), bossSay: '"배를 묶던 닻으로 성문을 부숴 주마!" 도롱이를 걸친 거대한 두목의 그림자가 쇠닻을 어깨에 메었다!',
      win: '월출산에 달이 떠올라요. 양달사: "나는 다시 어머니 곁으로 돌아가겠소. 고을을 부탁하오."' },
    cg: { st: 'k375', name: '도저성의 원앙진', sub: '1561년 태주', col: '#FFD87A', ally: 'ck', nat: 'cn', wave: [10, 12, 14], folk: ['npc_cn2', 'npc_cn3', 'npc_cn4'], save: '붙잡힌 백성', near: 1.25,
      foe: [WG[0].as, pic('wae_ronin', '그림자 떠돌이 칼잡이', 78, 'aggro', '#5A4A6A', 'dark'), WG[1].as, WG[2].as],
      tell: ['왜구가 절강 바닷가 마을을 휩쓸고 도저성을 에워쌌어요.', '척계광은 농부와 광부를 뽑아 새 군대를 길렀어요. 긴 대나무 창과 방패, 짧은 칼이 한 몸처럼 움직이는 원앙진이에요.', '요괴왕이 그 진을 흩어 놓으려 해요. 척계광 곁에서 함께 싸워 진을 지켜 주세요.'], rule: '척계광 가까이에서 싸우면 원앙진이 되어 주는 피해가 25% 늘어요.',
      lines: ['백성 한 명이 풀려났어요! 떠돌이 칼잡이들이 몰려와요', '두 번째 백성도 풀려났어요! 활과 창이 함께 와요', '백성을 모두 되찾았어요! 두 칼을 든 두목이 성벽을 뛰어넘어요'],
      boss: Object.assign(sheet('wr_cgb', 180), { name: '그림자 쌍칼 두목', el: 'wind', light: '#8FE8E0', baseCol: '#8FE8E0', shape: 'golem', kind: 'boss', noKnock: true, aura: true, spdK: 1.25, nb: 3, immune: null, colors: { a: '#2E5A60', b: '#1A2430', c: '#F0C8A0', d: '#8FE8E0' },
        skills: ['charge', 'blades', 'spin', 'cross', 'summon', 'fan'], skName: { charge: '쌍칼 돌진', blades: '쌍칼 바람', spin: '쌍칼 돌리기', cross: '십자 베기', summon: '칼잡이 부르기', fan: '칼날 부채' } }), bossSay: '"진이라고? 두 칼이면 충분하다!" 쪽빛 겉옷을 걸친 두목의 그림자가 칼 두 자루를 뽑았다!',
      win: '성벽 위에 깃발이 다시 섰어요. 척계광: "한 사람의 힘이 아니라 함께한 힘이오."' },
    bg: { st: 'k50', name: '백강의 피란길', sub: '663년 부여 강가', col: '#D8B8FF', ally: 'js', nat: 'kr', wave: [9, 11, 13], folk: ['npc_vil2', 'npc_vil1', 'npc_vil3'], save: '피란하는 백성', fall: { every: 3.2, name: '불붙은 돛', el: 'fire' },
      foe: [pic('lb_s0', '그림자 당나라 창병', 78, 'aggro', '#A0342E', 'fire'), pic('lb_s1', '그림자 당나라 궁수', 76, 'shoot', '#A0342E', 'wind'), pic('lb_s2', '그림자 당나라 방패병', 82, 'aggro', '#A0342E', 'earth')],
      tell: ['백제가 무너진 지 세 해, 백강 어귀에서 배 수백 척이 불타고 있어요.', '끝까지 임존성을 지킨 백제 장수 지수신이 강가로 피란하는 사람들 앞에 섰어요.', '요괴왕은 이 불길을 꺼지지 않게 붙잡아 두고 있어요. 그림자 군사를 막고 사람들을 강 건너로 보내 주세요.'], rule: '붉은 동그라미에 불붙은 돛이 떨어져요. 피하면서 그림자 군사를 그 안으로 끌어들이면 크게 다쳐요.',
      lines: ['첫 번째 배가 강을 건넜어요! 화살 부대가 다가와요', '두 번째 배도 떠났어요! 방패를 든 군사가 몰려와요', '피란하던 사람들이 모두 강을 건넜어요! 금빛 갑옷의 대장이 배에서 내려요'],
      boss: Object.assign(sheet('wr_bgb', 185), { name: '그림자 함대 대장', el: 'fire', light: '#FFD07A', baseCol: '#FFD07A', shape: 'golem', kind: 'boss', noKnock: true, aura: true, spdK: 1.1, nb: 3, immune: null, colors: { a: '#C89A3A', b: '#24181A', c: '#F0C8A0', d: '#FFD07A' },
        skills: ['sweep', 'charge', 'meteor', 'spin', 'summon', 'ring'], skName: { sweep: '언월도 휩쓸기', charge: '뱃머리 돌격', meteor: '불화살 쏟기', spin: '언월도 돌리기', summon: '수군 부르기', ring: '불꽃 고리' } }), bossSay: '"배도 강도 모두 불태워라!" 금빛 갑옷을 입은 대장의 그림자가 언월도를 끌며 다가왔다!',
      win: '강 위의 불길이 잦아들었어요. 지수신: "나라는 저물어도 사람들은 살아가야 하오. 고맙소."' },
    rk: { st: 'k199', name: '나하 포구의 쇠사슬', sub: '1609년 류큐 왕국', col: '#FFB8C8', ally: 'jn', nat: 'jp', wave: [9, 12, 14], folk: ['npc_jp1', 'npc_jp3', 'npc_jp2'], save: '류큐 사람', slow: 0.6,
      foe: [pic('fo_ronin', '그림자 사쓰마 칼잡이', 76, 'aggro', '#3A5E60', 'dark'), pic('wae_gun', '그림자 사쓰마 조총수', 74, 'shoot', '#3A3A4A', 'fire'), pic('wae_samurai', '그림자 사쓰마 무사', 82, 'aggro', '#8A4A2A', 'earth')],
      tell: ['따뜻한 남쪽 바다에 배 백여 척이 나타났어요. 류큐는 이웃 나라들과 장사하며 지내던 왕국이었어요.', '류큐의 벼슬아치 자나 웨카타가 나하의 포구에 섰어요. 포구 어귀에 쇠사슬이 걸려 있다는 소문이 사쓰마 배까지 퍼졌다고 해요.', '요괴왕은 이 포구의 시간을 멈춰 두었어요. 그림자 군사를 막고 류큐 사람들을 지켜 주세요.'], rule: '포구의 쇠사슬에 걸려 그림자 군사의 걸음이 느려요. 대신 조총 소리를 조심하세요.',
      lines: ['류큐 사람 한 명이 풀려났어요! 조총수들이 내려와요', '두 번째 사람도 풀려났어요! 갑옷 입은 무사까지 건너와요', '모두 되찾았어요! 반달 투구를 쓴 대장이 쇠사슬을 끊었어요'],
      boss: Object.assign(sheet('wr_rkb', 185), { name: '그림자 사쓰마 대장', el: 'fire', light: '#FFD98A', baseCol: '#FFD98A', shape: 'golem', kind: 'boss', noKnock: true, aura: true, spdK: 1.15, nb: 3, immune: null, colors: { a: '#2A3450', b: '#141A28', c: '#F0C8A0', d: '#FFD98A' },
        skills: ['laser', 'charge', 'fan', 'cross', 'summon', 'blades'], skName: { laser: '조총 한 발', charge: '칼 뽑아 돌진', fan: '잇달아 쏘기', cross: '십자 베기', summon: '조총수 부르기', blades: '칼바람' } }), bossSay: '"남쪽 바다의 길은 이제 우리 것이다!" 반달 투구의 대장이 조총과 칼을 함께 들었다!',
      win: '포구에 산신 소리가 다시 들려요. 자나 웨카타: "작은 나라에도 지키고 싶은 노래가 있소. 기억해 주시오."' },
    cj: { st: 'k49', name: '천안 삼거리의 마을 사람들', sub: '1894년 여름', col: '#FFE9A0', ally: 'em', nat: 'kr', wave: [10, 12, 14], folk: ['npc_vil3', 'npc_vil2', 'npc_vil1'], save: '마을 사람', fall: { every: 2.8, name: '떨어지는 포탄', el: 'earth' },
      foe: [pic('fo_qing94', '그림자 청나라 군사', 76, 'shoot', '#2A3A6A', 'water'), pic('fo_jp94', '그림자 일본 군사', 76, 'shoot', '#1E1E28', 'fire')],
      tell: ['1894년 여름, 청나라와 일본의 군대가 조선 땅에 들어와 성환과 아산에서 맞붙었어요.', '포탄이 떨어지는 들판 한가운데에는 싸움과 아무 상관 없는 마을 사람들이 있었어요.', '이 싸움에서는 어느 편도 들지 않아요. 두 군대의 그림자를 물러가게 하고 마을 사람들을 구해 주세요.'], rule: '붉은 동그라미에 포탄이 떨어져요. 어느 편의 포탄인지는 아무도 몰라요. 얼른 피하세요.',
      lines: ['아이를 업은 마을 사람이 피했어요! 총소리가 가까워져요', '마을 사람이 또 피했어요! 두 군대가 양쪽에서 몰려와요', '마을 사람들이 모두 피했어요! 버려진 대포가 저절로 움직이기 시작했어요'],
      boss: Object.assign(sheet('wr_cjb', 190), { name: '전쟁을 먹는 쇠대포', el: 'dark', light: '#D8A8FF', baseCol: '#D8A8FF', shape: 'golem', kind: 'boss', human: false, noKnock: true, aura: true, spdK: 0.95, nb: 3, immune: null, colors: { a: '#34343E', b: '#18181E', c: '#8A5A34', d: '#D8A8FF' },
        skills: ['laser', 'meteor', 'charge', 'quake', 'donut', 'ring'], skName: { laser: '포 쏘기', meteor: '포탄 쏟기', charge: '굴러와 들이받기', quake: '땅 울리는 포성', donut: '화약 연기 고리', ring: '쇳조각 고리' } }), bossSay: '두 군대가 버린 대포에 요괴왕의 검은 숨이 깃들었다! 포구 안에서 보랏빛 눈이 번쩍인다!',
      win: '포성이 멎고 매미 소리가 들려요. 마을 어머니: "살아남은 사람들이 또 씨를 뿌리겠지요. 고맙습니다."' },
    jm: { st: 'k4', name: '안주성의 새벽', sub: '1627년 청천강', col: '#FFD87A', ally: 'nm', nat: 'kr', wave: [9, 11, 13], folk: ['npc_vil1', 'npc_vil3', 'npc_vil2'], save: '강을 건너는 백성', fall: { every: 3, name: '성벽의 화살 비', el: 'light', good: true },
      foe: [pic('fo_jurchen_lance', '그림자 후금 창기병', 84, 'aggro', '#5A5A64', 'earth'), pic('fo_jurchen_bow', '그림자 후금 궁기병', 80, 'shoot', '#3E7C80', 'wind'), pic('fo_qing_horse', '그림자 팔기 기병', 84, 'aggro', '#C89A3A', 'dark')],
      tell: ['1627년 정월, 후금의 군사 수만 명이 압록강을 건너 안주성 앞까지 내려왔어요.', '평안도 병마절도사 남이흥과 목사 김준이 적은 군사로 성문을 지켰어요. 백성들은 얼어붙은 청천강을 건너 남쪽으로 피하고 있어요.', '요괴왕은 이 새벽을 끝나지 않게 붙잡아 두고 있어요. 백성들이 모두 강을 건널 때까지 함께 버텨 주세요.'], rule: '푸른 동그라미에 성벽의 화살이 쏟아져요. 나는 다치지 않으니 그림자 군사를 그 안으로 끌어들이세요.',
      lines: ['첫 번째 사람들이 강을 건넜어요! 활을 든 기병이 달려와요', '두 번째 사람들도 건넜어요! 금빛 갑옷의 기병까지 몰려와요', '백성들이 모두 강을 건넜어요! 푸른 갑옷의 대장이 성문 앞에 섰어요'],
      boss: Object.assign(sheet('wr_jmb', 185), { name: '그림자 후금 대장', el: 'water', light: '#9AD0FF', baseCol: '#9AD0FF', shape: 'golem', kind: 'boss', noKnock: true, aura: true, spdK: 1.15, nb: 3, immune: null, colors: { a: '#2E4A8A', b: '#141C34', c: '#F0C8A0', d: '#9AD0FF' },
        skills: ['sweep', 'charge', 'slam', 'spin', 'summon', 'ring'], skName: { sweep: '언월도 휩쓸기', charge: '얼음 돌격', slam: '내려 베기', spin: '언월도 돌리기', summon: '기병 부르기', ring: '서리 고리' } }), bossSay: '"성문 하나 여는 데 하루면 충분하다!" 푸른 갑옷의 대장이 언월도를 끌며 다가왔다!',
      win: '강 건너에서 아침밥 짓는 연기가 올라요. 남이흥: "모두 건넜구려. 나는 이 성에 남겠소. 이름 없이 싸운 군사들을 기억해 주시오."' },
    sh: { st: 'k322', name: '산해관의 모래바람', sub: '1644년 봄', col: '#FFE9A0', ally: 'dr', nat: 'cn', wave: [10, 12, 14], folk: ['npc_cn2', 'npc_cn4', 'npc_cn3'], save: '피란하는 사람', fall: { every: 2.8, name: '모래 회오리', el: 'wind' },
      foe: [pic('fo_rebel_nx', '그림자 이자성군', 76, 'aggro', '#A0342E', 'fire'), pic('fo_qing_bow', '그림자 청군 궁수', 74, 'shoot', '#2E5AA0', 'dark'), pic('fo_qing_horse', '그림자 청군 기병', 84, 'aggro', '#C89A3A', 'wind')],
      tell: ['1644년 봄, 이자성의 군대와 오삼계의 군대가 산해관 앞에서 맞붙고, 청나라 기병도 싸움에 끼어들었어요. 그날 거센 모래바람이 불었다고 전해요.', '맹강녀 사당 앞 들판에는 세 군대 사이에 갇힌 피란민들이 있어요.', '이 싸움에서는 어느 편도 들지 않아요. 군대의 그림자를 물러가게 하고 피란민을 관문 밖으로 보내 주세요.'], rule: '붉은 동그라미에서 모래 회오리가 솟아요. 피하면서 그림자 군사를 그 안으로 끌어들이세요.',
      lines: ['피란민의 수레 한 대가 지나갔어요! 화살이 날아와요', '두 번째 수레도 지나갔어요! 기병이 모래를 일으키며 달려와요', '피란민이 모두 지나갔어요! 그런데 모래바람이 한곳으로 뭉쳐요'],
      boss: Object.assign(sheet('wr_shb', 195), { name: '전쟁이 낳은 모래 늑대', el: 'wind', light: '#FFD98A', baseCol: '#FFD98A', shape: 'golem', kind: 'boss', human: false, noKnock: true, aura: true, spdK: 1.15, nb: 3, immune: null, colors: { a: '#B88A3A', b: '#3A2A4A', c: '#F0C8A0', d: '#FFD98A' },
        skills: ['spiral', 'charge', 'slam', 'meteor', 'donut', 'quake'], skName: { spiral: '모래 회오리', charge: '모래 돌진', slam: '발톱 내려치기', meteor: '부서진 방패 쏟기', donut: '모래바람의 눈', quake: '들판 울리기' } }), bossSay: '모래바람이 부서진 방패와 찢어진 깃발을 감아올려 커다란 늑대가 되었다! 보랏빛 눈이 번쩍인다!',
      win: '바람이 멎고 바다가 보여요. 피란길의 의원: "깃발은 바뀌어도 사람들은 살아가야 하니까요. 고맙습니다."' },
    ns: { st: 'k443', name: '먼 강의 조총 소리', sub: '1658년 송화강 어귀', col: '#FFC88A', ally: 'sy', nat: 'ju', wave: [10, 12, 15], folk: ['npc_vil2', 'npc_vil1', 'npc_vil3'], save: '길을 잃은 조선 군사', near: 1.25, nearNm: '조총 대열',
      foe: [pic('fo_ru_axe', '그림자 러시아 도끼병', 78, 'aggro', '#8A2A2E', 'earth'), pic('fo_ru_gun', '그림자 러시아 총잡이', 78, 'shoot', '#2E4A8A', 'fire')],
      tell: ['1658년, 청나라의 부탁을 받은 조선이 조총수 이백 명을 북쪽 먼 강으로 보냈어요. 이끄는 사람은 신유였어요.', '흑룡강에서 내려온 러시아 배들이 강에 늘어서 있어요. 낯선 땅에서 조선 군사들은 추위와 배고픔과도 싸웠어요.', '요괴왕은 이들이 집으로 돌아가는 길을 얼려 버렸어요. 길을 잃은 군사들을 찾아 함께 돌아가요.'], rule: '신유 가까이에서 싸우면 조총 대열이 되어 주는 피해가 25% 늘어요.',
      lines: ['길을 잃은 군사 한 명을 찾았어요! 배에서 총소리가 들려요', '두 번째 군사도 찾았어요! 더 많은 배가 강가에 닿아요', '군사를 모두 찾았어요! 그런데 언 강이 갈라지며 거대한 것이 일어나요'],
      boss: Object.assign(sheet('wr_nsb', 195), { name: '돌아갈 길을 막는 얼음 거인', el: 'water', light: '#A8DCFF', baseCol: '#A8DCFF', shape: 'golem', kind: 'boss', human: false, noKnock: true, aura: true, spdK: 1.0, nb: 3, immune: null, colors: { a: '#4A88C8', b: '#1A2A4A', c: '#F0C8A0', d: '#A8DCFF' },
        skills: ['slam', 'boomer', 'ice', 'quake', 'donut', 'summon'], skName: { slam: '얼음 닻 내려찍기', boomer: '얼음 닻 던지기', ice: '강물 얼리기', quake: '얼음 깨기', donut: '서리 고리', summon: '그림자 부르기' } }), bossSay: '언 강이 쩍 갈라지며 부서진 배를 어깨에 두른 얼음 거인이 일어섰다! "아무도 돌아가지 못한다…"',
      win: '강의 얼음이 녹아 남쪽으로 흘러요. 신유: "백마흔한 날 만에 집으로 가는구려. 함께 걸어 주어 고맙소."' }
  };
  Object.values(BF).forEach(b => b.foe.forEach(f => { f.ri = 7; f.k = 0; }));
  const DGA = { hg: 'yi', dm: 'mu', wn: 'do', bj: 'si', sr: 'kh' }, OPEN = { torch: '투구 꼭지를 맞혔다!', flag: '함대여, 쏘아라!', lamp: '밧줄을 던져라!', ember: '모두 함께 쏘아라!', wind: '지금이다, 쏘아라!' };   // 던전에서 함께 걷는 사람
  const AT = {}; Object.keys(BF).forEach(k => { AT[BF[k].st] = k; });
  const CFG = { HP: 1.4, BHP: 9, BATK: 1.25, GOLD: 45, EXP: 45, MAXN: 9 }, FALL = { R: 88, ME: 1.1, MON: 3 };
  const day = () => Math.floor((Date.now() + 9 * 3600e3) / 864e5);   // 한국 날짜
  const fix = s => { const w = s.war && typeof s.war === 'object' && !Array.isArray(s.war) ? s.war : {}; s.war = {}; Object.keys(BF).forEach(k => { const q = Array.isArray(w[k]) ? w[k] : null; if (q) s.war[k] = [Math.max(0, Math.floor(+q[0]) || 0), Math.max(0, Math.floor(+q[1]) || 0)]; }); };

  const CSS = `.wr-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0}.wr-c{all:unset;box-sizing:border-box;cursor:pointer;background:#F3E1B8;color:#3B2212;border:3px solid #C79A3C;border-radius:8px;padding:8px 10px;min-height:84px;display:flex;flex-direction:column;gap:2px;word-break:keep-all}
.wr-c b{font-size:16px;line-height:1.3}.wr-c small{font-size:13px;color:#7A2E00;font-weight:700}.wr-c i{font-style:normal;font-size:12.5px;margin-top:auto}.wr-c.no{background:#23306A;color:#DCE4FF;border-style:dashed}.wr-c.no small{color:#FFD23F}.wr-c.ok{box-shadow:inset 0 0 0 2px #1F6B3A}.wr-c.ok i{color:#1F6B3A;font-weight:700}
.wr-c:hover,.wr-c:focus-visible,.wr-c[aria-pressed=true]{outline:3px solid #FFD23F;outline-offset:1px}.wr-p{background:#F7EACB;color:#3B2212;border:3px solid #C79A3C;border-radius:8px;padding:12px 16px;margin:8px 0;word-break:keep-all}.wr-p h5{margin:0 0 4px;font-size:20px}.wr-p h5 small{font-size:14px;color:#7A2E00}.wr-p p{margin:5px 0;font-size:15px;line-height:1.6}.wr-p p b{color:#8E1F17}
.wr-t{display:flex;gap:12px;align-items:flex-end;background:#101B3C;border:2px solid #C79A3C;border-radius:8px;padding:10px 12px;color:#FFF1C4}.wr-t img{height:112px;flex:none}.wr-t p{margin:4px 0;font-size:15px;line-height:1.6;word-break:keep-all}`;

  // 전쟁 15개를 모두 되찾았는지 (칭호 「시간의 전쟁을 끝낸 자」 = game.js titleHave)
  const all = s => WAR.every(w => (w.dg ? s[w.dg + 'At'] : ((s.war || {})[w.id] || [0])[0]));
  D.TITLES.push({ id: 'warAll', name: '시간의 전쟁을 끝낸 자', color: '#8FD0FF', how: '전쟁의 기억 책에서 전쟁 15개를 모두 되찾으면' });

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
    function rain(m) { const map = G.map; for (let i = 0; i < 12; i++) setTimeout(() => { if (G.map !== map) return; const x = m.x + (Math.random() - 0.5) * 420, y = m.y + (Math.random() - 0.6) * 200; Fx.nova(x, y, 60, ['fire', 'light']); if (i % 4 === 0) G.shake = Math.max(G.shake, 7); }, 200 + i * 130); }   // 함대의 불화살 (보기만)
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
    const near = (a, b) => { for (let i = 0; i < 80; i++) { const t = Math.random() * 6.283, r = a + Math.random() * (b - a), x = G.px + Math.cos(t) * r, y = G.py + Math.sin(t) * r * 0.75; if ([[0, 0], [-40, 0], [40, 0], [0, 40], [0, -40]].every(q => X.stand(x + q[0], y + q[1]))) return { x, y }; } return null; };   // 길이 없는 맵
    function open1(m) {   // 사냥터에 들어왔을 때: 「조각난 시간」이 열림
      const k = AT[m.id]; if (!k || G.duel) return; const b = BF[k], p = X.roadSpot(230, 560) || X.roadSpot(120, 900) || near(200, 520); if (!p) return; P = { k, b, x: p.x, y: p.y, met: false, t: 0, map: G.map };
      setTimeout(() => { if (P && P.map === G.map && !B && !G.dead && !X.pane()) X.say(`이 사냥터에 조각난 시간 「${b.name}」이 열려 있어요. 푸른 빛기둥에 다가가 보세요`, 5); }, 2600);
    }
    function start(k) {
      const m = M(), b = BF[k]; if (B || !m || m.id !== b.st || !P) return; if (X.sync()) { X.say('싸움터는 혼자 들어가요. 파티를 풀고 다시 말을 걸어 주세요', 4); return; }
      B = { k, b, map: G.map, old: G.mons.filter(q => !q.rd), i: 0, st: 'wait', t: 2.6, left: 0, sp: 0, lv: Math.max(m.rec, Math.min(D.MAX_LV, X.S().lv)), free: 0, fx: [], at: performance.now() }; G.mons = G.mons.filter(q => q.rd); G.shots = []; al = mkAlly(b.ally, G.px - 50, G.py + 10); al.tk = 6;
      title(b.name, b.sub); G.flash = 0.4; G.shake = 8; Fx.nova(P.x, P.y - 30, 200, ['light', 'wind']); X.say(`${ALLY[b.ally].nm}: "${ALLY[b.ally].hi}"`, 5);
    }
    function spot(r0, r1) { for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = G.px + Math.cos(a) * r, y = G.py + Math.sin(a) * r * 0.7; if (X.stand(x, y)) return { x, y }; } return { x: P.x, y: P.y + 20 }; }
    function put(def, boss) {
      const p = boss ? spot(150, 260) : spot(190, 380), m = X.mk(def, boss ? B.lv + 3 : B.lv, boss); Object.assign(m, { x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, aggro: true, war: B.k }); m.max = m.hp = Math.round(m.hp * (boss ? CFG.BHP / 5 : CFG.HP)); if (boss) m.atk = Math.round(m.atk * CFG.BATK); else if (B.b.slow) m.spd *= B.b.slow; G.mons.push(m); Fx.burst(p.x, p.y - 30, 14, Fx.pal('dark')); return m;
    }
    // 하늘에서 떨어지는 것 (불붙은 돛 · 포탄): 붉은 동그라미가 1.4초 보인 뒤 터짐. 안에 있으면 그림자 군사도 나도 다침
    function fallTick(dt) {
      const f = B.b.fall; if (!f) return; if (B.st === 'on' || B.st === 'boss') { if ((B.fk = (B.fk == null ? 2 : B.fk) - dt) <= 0) { B.fk = f.every; const L = G.mons.filter(m => m.war && !m.dead), m = Math.random() < (f.good ? 0.8 : 0.5) && L.length ? L[Math.floor(Math.random() * L.length)] : null, q = m || { x: G.px, y: G.py }; B.fx.push({ x: q.x + (Math.random() - 0.5) * 60, y: q.y + (Math.random() - 0.5) * 40, t: 1.4 }); } }
      B.fx = B.fx.filter(q => { if ((q.t -= dt) > 0) return true; const IN = (x, y) => Math.hypot(x - q.x, (y - q.y) / 0.62) < FALL.R, L = G.mons.filter(m => m.war && !m.dead); Fx.nova(q.x, q.y - 14, 120, [f.el, f.good || f.el === 'wind' ? 'earth' : 'fire']); Fx.burst(q.x, q.y - 20, 18, Fx.pal(f.good || f.el === 'wind' ? f.el : 'fire')); G.shake = Math.max(G.shake, 7);
        const top = L.find(m => m.boss) || L[0], hit = L.filter(m => IN(m.x, m.y)); if (top && !f.good && IN(G.px, G.py)) X.hurt(top.atk * FALL.ME, top.lvl, f.el, top); hit.forEach(m => X.hitMon(m, base() * FALL.MON, [f.el], { uq: true, soul: true, noStun: true })); return false; });
    }
    const mine = () => G.mons.filter(m => m.war && !m.dead).length;
    function stop(why) { if (!B) return; const b = B; B = null; al = null; shots = []; if (G.map === b.map) { G.mons = G.mons.filter(m => !m.war || m.dead && m.boss).concat(b.old); if (P) P.met = true; } if (why) X.say(why, 5); }
    function battle(dt) {
      if (!B) return; if (B.map !== G.map || G.room) { B = null; al = null; shots = []; return; } if (G.dead) { stop(''); return; } fallTick(dt); if (!B) return;
      G.mons.forEach(m => { if (m.war && !m.dead) m.aggro = true; }); const b = B.b, n = mine();
      if (B.st === 'wait') { if ((B.t -= dt) > 0) return; if (B.i < b.wave.length) { B.st = 'on'; B.left = b.wave[B.i]; B.sp = 0; title(`${B.i + 1}번째 물결 (${B.i + 1}/${b.wave.length})`, `그림자 군사 ${B.left}명이 몰려온다!`); G.shake = 6; } else { B.st = 'boss'; const m = put(b.boss, true); title(`${m.name} (Lv.${m.lvl})`, '마지막 싸움이에요'); G.shake = 12; X.say(b.bossSay, 5); } return; }
      if (B.st === 'on') { if (B.left > 0) { if ((B.sp -= dt) <= 0 && n < CFG.MAXN) { B.sp = 1; for (let j = Math.min(3, B.left); j > 0; j--) { B.left--; put(b.foe[Math.min(b.foe.length - 1, Math.floor(Math.random() * (B.i + 1.4)))]); } } return; } if (n) return; B.i++; B.free = Math.min(b.folk.length, B.free + 1); B.fT = performance.now(); B.st = 'wait'; B.t = 3; if (b.heal) { const S = X.S(), T = X.ST(); S.hp = Math.min(T.hp, S.hp + Math.round(T.hp * b.heal)); S.mp = Math.min(T.mp, S.mp + Math.round(T.mp * b.heal)); X.float(G.px, G.py - 80, `+${Math.round(b.heal * 100)}%`, '#7CFFB2', true); } Fx.levelUp(P.x + 60, P.y); X.say(b.lines[B.i - 1], 3.5); return; }
      if (B.st === 'boss' && !G.mons.some(m => m.war && m.boss && !m.dead)) win();
    }
    function win() {
      const S = X.S(), b = B.b, w = S.war || (S.war = {}), q = w[B.k] || (w[B.k] = [0, 0]), first = !q[0], d = day(), big = q[1] !== d, k = B.k, lv = B.lv; q[0]++; let txt = '오늘 큰 상은 이미 받았어요. 내일 다시 받을 수 있어요';
      if (big) { q[1] = d; const g = Math.round(D.F.monGold(lv) * CFG.GOLD), e = Math.round(D.F.monExp(lv) * CFG.EXP); S.gold += g; X.exp(e); const nm = X.gear(b.nat); txt = `골드 ${F(g)} · 경험치 ${F(e)}${nm ? ` · ${nm}` : ''}`; }
      stop(''); if (P) P.met = true; title(`「${b.name}」${jo(b.name) === '이' ? '을' : '를'} 지켜 냈다!`, txt); G.flash = 0.6; G.shake = 12; Fx.levelUp(G.px, G.py); X.save(); setTimeout(() => X.say(b.win, 6), 2600); if (first) setTimeout(() => { sel = k; X.say(all(S) ? '전쟁 15개의 기억을 모두 되찾았어요! 칭호 「시간의 전쟁을 끝낸 자」를 얻었어요' : '「전쟁의 기억」 책에 새 장이 열렸어요. 세상 소식에서 볼 수 있어요', 6); }, 9200);
    }

    /* ---- 창 ---- */
    const jo = n => ((n.charCodeAt(n.length - 1) - 0xAC00) % 28 ? '이' : '가');
    function html(a) {   // 빛기둥 앞의 창
      style(); const b = BF[a && a.k] || BF.nd, k = (a && a.k) || 'nd', q = (X.S().war || {})[k] || [0, 0], A = ALLY[b.ally];
      return X.head(`조각난 시간 · ${b.name}`, `${b.sub} · 물결 ${b.wave.length}번과 적장 · 이긴 횟수 <b style="color:#FFD23F">${q[0]}번</b>`) + `<div class="wr-t"><img src="${IMG}${A.sheet}_1.webp" alt="${A.nm}"><div>${b.tell.map(t => `<p>${t}</p>`).join('')}</div></div><p class="sub" style="margin:8px 0">${b.rule ? `<b style="color:#FFD23F">${b.rule}</b><br>` : ''}${A.nm}${jo(A.nm)} 함께 싸워요. 큰 상(골드, 경험치, 장비 하나)은 하루에 한 번이에요. 싸움터는 혼자 들어가요.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="rg-mini" data-war="go:${k}" style="font-size:17px;padding:10px 18px">싸움터로 들어가기</button><button type="button" class="rg-mini ghost" data-war="no">다음에 하기</button></div>`;
    }
    function book() {   // 전쟁의 기억
      style(); const n = WAR.filter(wins).length, w = WAR.find(q => q.id === sel);
      return `<p class="sub" style="margin:8px 0">시간의 요괴가 흩어 놓은 전쟁의 조각이에요. 되찾은 기억 <b style="color:#FFD23F">${n}/${WAR.length}</b>${n >= WAR.length ? ' · 칭호 <b style="color:#8FD0FF">시간의 전쟁을 끝낸 자</b>를 얻었어요!' : ' · 모두 되찾으면 칭호 「시간의 전쟁을 끝낸 자」를 얻어요'}</p>` + (w ? page(w) : '') + `<div class="wr-l">${WAR.map(q => { const ok = wins(q); return `<button type="button" class="wr-c${q.on ? ok ? ' ok' : '' : ' no'}" data-war="b:${q.id}" aria-pressed="${sel === q.id}"><small>${q.y}</small><b>${q.n}</b><i>${ok ? `✔ 되찾음 · ${ok}번` : q.on ? `${q.big ? '던전' : '싸움터'} · ${q.p}` : '아직 닫혀 있어요'}</i></button>`; }).join('')}</div>`;
    }
    const page = w => `<div class="wr-p"><h5>${w.n} <small>${w.y}</small></h5><p><b>누가</b> ${w.who}</p><p><b>왜</b> ${w.why}</p><p><b>어떻게 끝났나</b> ${wins(w) || !w.on ? w.end : '이 기억을 되찾으면 읽을 수 있어요.'}</p><p><b>${w.big ? '던전' : '싸움터'}</b> ${w.p}${w.on ? '' : ' · 준비하고 있어요'}</p></div>`;
    function click(d) {
      if (d.war == null) return false; const [a, k] = String(d.war).split(':'); if (a === 'b') { sel = sel === k ? '' : k; X.redraw(['world']); } else if (a === 'no') X.close(); else if (a === 'go' && BF[k]) { X.close(); start(k); } return true;
    }

    return {
      mul: () => (B && al && B.b.near && Math.hypot(al.x - G.px, al.y - G.py) < 190 ? B.b.near : 1),   // 원앙진 (hitMon 에서 곱함)
      html, book, click, stop, on: () => !!B, P: () => P, B: () => B, ally: () => al, start,
      tick(dt) {
        const m = M(); if (G.map !== mapWas) { mapWas = G.map; al = null; shots = []; P = null; B = null; opened = 0; const g = m && DGA[m.nk]; if (g) { al = mkAlly(g, G.px - 50, G.py); if (m.id === m.nk + '_in') setTimeout(() => { if (al && G.map && G.map.M === m) X.say(`${ALLY[g].nm}: "${ALLY[g].hi}"`, 5); }, 2600); } else if (m && m.kind === 'field') open1(m); }
        if (!m) return; allyTick(dt); shotTick(dt); battle(dt);
        if (DGA[m.nk] && m.nd === 'boss') { const s = X.spots(), o = s ? s.open : 0; if (o > 0 && !(opened > 0) && al) { const t = G.mons.find(q => q.def.spot && !q.dead && !q.isClone); if (t) { al.big = 11; al.k = 2; X.float(al.x, al.y - al.d.h - 14, OPEN[s.kind], al.d.col, true); shoot(al, t, 5, true); if (s.kind === 'flag' || s.kind === 'ember' || s.kind === 'wind') rain(t); } } opened = o; }
        if (P && !B && P.map === G.map) { P.t += dt; const d = Math.hypot(G.px - P.x, G.py - P.y); if (d > 110) P.met = false; else if (d < 48 && !P.met && !G.dead && !G.paused && !X.pane() && !G.duel) { P.met = true; X.open('war', { k: P.k }); } }
      },
      list(L, now) {
        const m = M(); if (!m) return; if (al) L.push({ y: al.y, drp: c => drawAlly(c, al, now) }); if (!P || P.map !== G.map) return; const p = P, b = p.b;
        L.push({ y: p.y - 4, drp: c => { const t = now / 1000, a = B ? 0.35 : 0.8; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(0, p.y - 190, 0, p.y); g.addColorStop(0, 'rgba(120,190,255,0)'); g.addColorStop(1, `rgba(140,205,255,${a})`); c.fillStyle = g; c.beginPath(); c.moveTo(p.x - 20, p.y - 190); c.lineTo(p.x + 20, p.y - 190); c.lineTo(p.x + 32, p.y); c.lineTo(p.x - 32, p.y); c.fill(); Fx.drawGlow(c, p.x, p.y - 40, 80, b.col, 0.4 + 0.12 * Math.sin(t * 3)); c.globalCompositeOperation = 'source-over';
          for (let i = 0; i < 6; i++) { const k = (t * 0.35 + i / 6) % 1, x = p.x + Math.sin(i * 2.4 + t) * 26, y = p.y - k * 150; c.save(); c.globalAlpha = 1 - k; c.translate(x, y); c.rotate(t + i); c.fillStyle = i % 2 ? '#DDF2FF' : b.col; c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 2); c.lineTo(-3, 7); c.fill(); c.restore(); }
          c.restore(); label(c, `조각난 시간 · ${b.name}`, p.x, p.y - 200, '#CFEAFF', 15); } });
        if (B && B.fx.length) L.push({ y: -1e9, drp: c => B && B.fx.forEach(q => { const k = 1 - q.t / 1.4; c.save(); c.globalAlpha = 0.35; c.fillStyle = B.b.fall.good ? '#3A9AFF' : '#FF4A2E'; c.beginPath(); c.ellipse(q.x, q.y, FALL.R * k, FALL.R * 0.62 * k, 0, 0, 6.3); c.fill(); c.globalAlpha = 1; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.beginPath(); c.ellipse(q.x, q.y, FALL.R, FALL.R * 0.62, 0, 0, 6.3); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#FFD23F'; c.stroke(); c.restore(); }) });
        if (B) b.folk.forEach((im, i) => { const freed = i < B.free, k = freed && i === B.free - 1 ? Math.min(1, (performance.now() - B.fT) / 2600) : freed ? 1 : 0; if (k >= 1) return; const x = p.x + 54 + i * 34 + k * 170, y = p.y + 16 + (i % 2) * 14; L.push({ y, drp: c => { const g = X.img(im); if (!g || !g.naturalHeight) return; const h = 62, w = h * g.naturalWidth / g.naturalHeight; c.save(); c.globalAlpha = 1 - k * 0.8; c.drawImage(g, x - w / 2, y - h - (k ? Math.abs(Math.sin(now / 90)) * 5 : 0), w, h); if (!freed) { c.strokeStyle = '#6A4420'; c.lineWidth = 6; [0.42, 0.54].forEach(q => { c.beginPath(); c.ellipse(x, y - h * q, w * 0.36, 5, 0, 0, 6.3); c.stroke(); }); c.strokeStyle = '#F0C870'; c.lineWidth = 3; [0.42, 0.54].forEach(q => { c.beginPath(); c.ellipse(x, y - h * q, w * 0.36, 5, 0, 0, 6.3); c.stroke(); }); } c.restore(); } }); });
      },
      draw(c, now, view) {
        shots.forEach(s => { c.save(); c.translate(s.x, s.y); c.rotate(s.a || 0); const L = s.big ? 46 : 30; c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, 0, 0, s.big ? 44 : 20, s.col, s.big ? 0.7 : 0.4); c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#1D2340'; c.lineWidth = 5; c.beginPath(); c.moveTo(-L, 0); c.lineTo(6, 0); c.stroke(); c.strokeStyle = s.big ? '#FFF3B0' : '#F0D8A0'; c.lineWidth = 3; c.beginPath(); c.moveTo(-L, 0); c.lineTo(6, 0); c.stroke(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(14, 0); c.lineTo(2, -5); c.lineTo(2, 5); c.fill(); c.restore(); });
        if (B && B.map === G.map) B.fx.forEach(q => { if (q.t > 0.5) return; const y = q.y - 20 - q.t * 1100, F1 = B.b.fall.el === 'fire'; if (B.b.fall.good) { c.save(); for (let i = 0; i < 7; i++) { const x = q.x + (i - 3) * 22, Y = y - (i * 53 % 90); c.strokeStyle = '#1D2340'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, Y - 44); c.lineTo(x, Y); c.stroke(); c.strokeStyle = '#FFE9A0'; c.lineWidth = 3; c.stroke(); } c.restore(); return; } if (B.b.fall.el === 'wind') { const k = 1 - q.t / 0.5; c.save(); c.lineWidth = 7; for (let i = 0; i < 6; i++) { const w = (16 + i * 11) * k, Y = q.y - i * 26 * k; c.strokeStyle = i % 2 ? '#FFE0A0' : '#C8862E'; c.beginPath(); c.ellipse(q.x + Math.sin(now / 60 + i) * 7, Y, w, w * 0.32, 0, 0, 5.2); c.stroke(); } c.restore(); return; } c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, q.x, y, 54, '#FF8A3A', 0.7); c.globalCompositeOperation = 'source-over'; c.translate(q.x, y); c.rotate(F1 ? q.t * 6 : 0); c.fillStyle = '#1D2340'; if (F1) { c.fillRect(-7, -40, 14, 80); c.fillRect(-30, -30, 60, 44); c.fillStyle = '#E8B05A'; c.fillRect(-26, -26, 52, 36); c.fillStyle = '#FF6A2A'; c.fillRect(-26, 0, 52, 10); } else { c.beginPath(); c.ellipse(0, 0, 13, 19, 0, 0, 6.3); c.fill(); c.fillStyle = '#FFB04A'; c.beginPath(); c.ellipse(-3, -5, 4, 7, 0, 0, 6.3); c.fill(); } c.restore(); });
        if (B && B.map === G.map && B.b.near && al) { const on = Math.hypot(al.x - G.px, al.y - G.py) < 190; c.save(); c.globalAlpha = on ? 0.8 : 0.4; c.strokeStyle = on ? '#FFD23F' : '#8FD0FF'; c.lineWidth = 4; c.setLineDash([14, 9]); c.beginPath(); c.ellipse(al.x, al.y, 190, 110, 0, 0, 6.3); c.stroke(); c.restore(); if (on) label(c, `${B.b.nearNm || '원앙진'} +25%`, al.x, al.y + 24, '#FFD23F', 14); }
        if (B && B.map === G.map && !(G.title && G.title.t < 2.2)) { const x = view.x + view.w / 2, y = view.y + 84, t = B.st === 'boss' ? '적장을 물리쳐요' : B.st === 'on' ? `물결 ${B.i + 1}/${B.b.wave.length} · 남은 그림자 군사 ${mine() + B.left}` : B.i < B.b.wave.length ? `곧 ${B.i + 1}번째 물결이 와요` : '적장이 다가와요'; c.save(); c.fillStyle = 'rgba(29,35,64,.86)'; c.strokeStyle = '#8FD0FF'; c.lineWidth = 2; c.beginPath(); c.rect(x - 140, y - 17, 280, 34); c.fill(); c.stroke(); c.restore(); label(c, t, x, y + 1, '#FFE9A0', 17); }
      }
    };
  }
  window.GoRPGWars = { all, WAR, BF, ALLY, CFG, AT, fix, engine };
})();
