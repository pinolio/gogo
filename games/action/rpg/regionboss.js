/* 여러 지역의 보스 (선생님 12/27 "의주에서 부산까지 한 방향으로 보스가 나올 필요는 없어. 다른 지역의 스테이지에도 보스를 추가하자")
 *  지금 있던 큰길 보스 9마리(data.js)는 그대로 두고, 갈림길 스테이지를 보스 사냥터로 바꿈. korea.js 다음, sidepath.js 앞에서 불러야 함
 *  한 줄 = [스테이지 이름, 보스 이름, 바탕 보스 번호(ri) + 새 모습(skin), 원소, 기술, 그림 높이]
 *   · 모습 = 'rb{번호}{모습}_…' 그림과 'bi_rb{번호}{모습}.mp4' 등장 장면. 모습이 '' 이면 큰길 보스와 같은 그림
 *   · 레벨은 그 스테이지의 권장 레벨 + 2 (큰길 보스와 같은 셈). 졸개 = 원래 그 스테이지에 나오던 몬스터(m.minion)
 *   · 스테이지는 이름으로 찾으므로 이름을 바꾸면 여기도 바꿀 것. 보스를 빼려면 그 줄만 지우면 됨 */
(function () {
  'use strict';
  const D = window.GoRPGData, by = {}; D.MAPS.forEach(m => { if (m.kind === 'field' && m.geo) by[m.name] = m; });
  const LOOK = {   // 모습: 몸 색(죽을 때 조각) · d = 몸 뒤 빛
    '0b': ['#FF8A3D', '#B8481A', '#FFE0C0', '#FFB03A'], '0c': ['#C060F0', '#6A2A9A', '#F0D0FF', '#E08AFF'], '1b': ['#C8783A', '#6A3A1E', '#F0C088', '#FF9F45'], '1c': ['#5A70B0', '#2C3A66', '#C8D6FF', '#8FB4FF'],
    '2b': ['#D8506E', '#7A2038', '#FFC0D0', '#FF8AA8'], '2c': ['#C8B030', '#6A5A10', '#FFF0A0', '#FFE45C'], '3b': ['#5AC8E0', '#1E7A94', '#D0F6FF', '#7FE8FF'], '3c': ['#F04A5A', '#8A1A28', '#FFC0C6', '#FF6A5A'],
    '4b': ['#5A8AA0', '#2C3E70', '#B0E8FF', '#5AC8FF'], '4c': ['#8A6A98', '#4A2C6A', '#E0C0FF', '#B070FF'], '5b': ['#A890FF', '#5A44B0', '#EFE8FF', '#B8A0FF'], '5c': ['#FF8AC0', '#B04A80', '#FFE4F2', '#FFA8D8'],
    '6b': ['#E8C070', '#9A7430', '#FFF0C8', '#FFD98A'], '6c': ['#5AE0B0', '#1E8A64', '#D8FFF0', '#7FFFD0'], '7b': ['#C8A050', '#6A5020', '#FFE8B0', '#FFD23F'], '7c': ['#60B880', '#2A6A44', '#C8F8D8', '#8CFFB0'],
    '8b': ['#3A88C8', '#1A3E6A', '#A8DCFF', '#4AB0FF'], '8c': ['#30B880', '#14583C', '#A8FFD8', '#4AFFB0']
  };
  const LIST = [
    // 한반도 갈림길 18곳 (레벨 순서)
    ['용문대굴', '종유석 골렘', 6, 'b', 'earth', ['slam', 'fan', 'ring'], 140],
    ['신천 온천길', '온천 슬라임 대왕', 0, 'b', 'fire', ['slam', 'ring', 'bounce'], 145],
    ['서해 갯벌', '갯벌의 집게왕', 3, 'b', 'water', ['charge', 'fan', 'swamp'], 145],
    ['춘천 청평사', '소양강 이무기', 8, 'b', 'water', ['fan', 'ring', 'whirl'], 150],
    ['단발령', '단풍산 골렘', 1, 'b', 'fire', ['slam', 'boomer', 'blades', 'spin'], 155],
    ['단천 마천령', '푸른 불 바위 거인', 4, 'b', 'dark', ['slam', 'orb', 'mines', 'chain'], 160],
    ['개마고원', '밤서리 골렘', 5, 'b', 'water', ['slam', 'ice', 'split', 'fan'], 155],
    ['대천 바닷가', '산호 여왕 슬라임', 2, 'b', 'water', ['ring', 'homing', 'tentacle', 'fan'], 150],
    ['대가야 무덤길', '황금 무덤지기', 7, 'b', 'light', ['slam', 'blades', 'cross', 'laser'], 165],
    ['검룡소', '검룡소 이무기', 8, 'c', 'wind', ['fan', 'charge', 'spiral', 'whirl'], 160],
    ['무등산 돌기둥', '비취 돌기둥 왕', 6, 'c', 'earth', ['slam', 'cross', 'donut', 'fan'], 155],
    ['순천 왜교성', '붉은 독침 전갈', 3, 'c', 'fire', ['charge', 'poison', 'fan', 'chain'], 155],
    ['영암 월출산', '달빛 골렘', 1, 'c', 'light', ['slam', 'ring', 'laser', 'orb'], 160],
    ['팔공산 동화사', '팔공산 바람 거인', 7, 'c', 'wind', ['fan', 'windwall', 'boomer', 'leap'], 165],
    ['주남 갈대밭', '갈대밭 여왕 슬라임', 2, 'c', 'wind', ['ring', 'swamp', 'homing', 'tentacle'], 160],
    ['성인봉 숲', '안개 슬라임 왕', 0, 'c', 'dark', ['slam', 'leap', 'poison', 'ring'], 165],
    ['운총 골짜기', '노을빛 얼음 골렘', 5, 'c', 'light', ['slam', 'ice', 'laser', 'split'], 165],
    ['산방산', '산방산 용암 거인', 4, 'c', 'fire', ['slam', 'meteor', 'mines', 'chain'], 175],
    // 일본 5곳 · 중국 5곳 (권장 레벨 111~150)
    ['벳푸 지옥 온천', '지옥 온천 대왕', 0, 'b', 'fire', ['slam', 'leap', 'bounce', 'chain'], 170],
    ['사쿠라지마', '불산의 거인', 4, '', 'fire', ['slam', 'meteor', 'mines', 'chain'], 175],
    ['돗토리 모래언덕', '모래언덕 전갈왕', 3, '', 'earth', ['charge', 'fan', 'burrow', 'cross'], 165],
    ['요시노 벚꽃산', '벚꽃 서리 골렘', 5, 'c', 'wind', ['fan', 'spiral', 'ice', 'boomer'], 170],
    ['후지산 꼭대기', '후지산 밤서리 거인', 5, 'b', 'water', ['slam', 'ice', 'split', 'orb'], 180],
    ['경박호 폭포', '폭포의 푸른 이무기', 8, 'b', 'water', ['fan', 'whirl', 'spiral', 'charge'], 170],
    ['황산 구름바다', '구름바다 폭풍 거인', 7, '', 'thunder', ['fan', 'laser', 'windwall', 'cross'], 175],
    ['오르도스 모래벌', '사막의 붉은 전갈왕', 3, 'c', 'fire', ['charge', 'burrow', 'poison', 'chain'], 170],
    ['진시황 흙병사 무덤', '황금 무덤 대장군', 7, 'b', 'light', ['slam', 'blades', 'cross', 'laser'], 180],
    ['민산 눈봉우리', '눈봉우리 수정왕', 6, 'c', 'light', ['slam', 'laser', 'donut', 'ice'], 180]
  ];
  const BASE = {}; D.MAPS.forEach(m => { if (m.boss && m.mon && m.mon.ri != null && !m.kor && !m.sid) BASE[m.mon.ri] = m.mon; });
  const DONE = [];
  LIST.forEach(([place, name, ri, skin, el, skills, bh]) => {
    const m = by[place], b = BASE[ri]; if (!m || !b || m.boss) return;
    const L = LOOK[ri + skin], c = b.colors;
    m.minion = m.mon; m.boss = true;
    m.mon = { name, shape: b.shape, colors: L ? { a: L[0], b: L[1], c: L[2], d: L[3] } : { a: c.a, b: c.b, c: c.c, d: c.d }, kind: 'boss', ri, skin, k: 9, dot: false, el, skills, bh, region: true };
    DONE.push(m.id);
  });
  /* 일본·중국에도 조선의 보스 27마리 (선생님 12/30 "요괴 동물 66종 관련해서 보스도 일본이랑 중국에서도 나오게"). 위 LIST 의 다섯 곳씩에 이미 나오는 모습은 빼고 22곳씩
   *  보통 사냥터에 보스 한 마리가 더 나옴: m.boss 는 켜지 않고 m.bossMon·m.lair 를 둠. 균열·침공·도적 소굴·채집 자리는 서버의 사냥터 표와 짝이라 m.boss 로 바꾸면 어긋남
   *  한 줄 = [스테이지 이름, 바탕+모습, 새 이름(없으면 조선과 같은 이름)] · 조선 땅 이름이 붙은 보스만 그 고장 이름으로 바꿈 */
  const LAIR = [
    // 일본
    ['이마리 포구', '3b'], ['요시노가리 마을터', '7b'], ['아키요시 돌벌판', '6'], ['운젠 지옥 골짜기', '4b'], ['아소 풀밭', '0'], ['이시즈치산', '6c'], ['이야 덩굴다리', '0c'], ['아즈치 갈대밭', '2c'], ['비와 호수', '8b', '비와 호수 이무기'], ['이부키산', '7'], ['만좌모 벼랑', '2b'],
    ['미카타가하라', '3c'], ['오바스테 다랑논', '1c'], ['닛코 삼나무 길', '1b'], ['아사마 화산', '4c', '아사마 화산 용암 거인'], ['자오 화산 호수', '8'], ['가마이시 쇠산', '6b'], ['시라카미 숲', '1'], ['도와다 호수', '8c', '도와다 호수 이무기'], ['하야치네산', '7c', '하야치네산 바람 거인'], ['유후쓰 들판', '2'], ['시레토코', '5'],
    // 중국
    ['요하 갈대밭', '2'], ['사평 들길', '0'], ['왕청 숲', '1'], ['태산 돌계단', '4'], ['송화강 얼음길', '5b'], ['미산 갈대섬', '2c'], ['양천 탄골', '4c', '탄골 용암 거인'], ['태항산 벼랑', '1b'], ['수주 팔공산', '7c'], ['하포 갯벌', '3b'], ['섬주 땅속 집', '6b'],
    ['종남산', '1c'], ['사파두 모래언덕', '3'], ['신농 숲', '0c'], ['종화 온천', '0b'], ['맥적산 굴', '6'], ['황과수 폭포', '8'], ['무지개 언덕', '4b'], ['하늘 끝 바위', '2b'], ['아홉 마을 골짜기', '8c', '아홉 골짜기 이무기'], ['네 자매 봉우리', '5c'], ['옥룡 설산', '5']
  ];
  const BIG = {   // 큰길 보스 9마리의 기술과 키 (일본·중국은 Lv.100 이 넘어 기술을 넷씩)
    0: [['slam', 'leap', 'bounce', 'ring'], 165], 1: [['slam', 'boomer', 'blades', 'fan'], 165], 2: [['ring', 'swamp', 'homing', 'tentacle'], 165], 3: [['charge', 'fan', 'burrow', 'cross'], 165], 4: [['slam', 'orb', 'mines', 'chain'], 175],
    5: [['slam', 'ice', 'split', 'fan'], 175], 6: [['slam', 'laser', 'donut', 'cross'], 170], 7: [['fan', 'laser', 'windwall', 'leap'], 175], 8: [['fan', 'whirl', 'spiral', 'charge'], 175]
  };
  const LAIRS = [];
  LAIR.forEach(([place, look, name]) => {
    const m = by[place], b = BASE[+look[0]], skin = look.slice(1), src = skin && LIST.find(r => r[2] + r[3] === look); if (!m || !b || m.boss || m.bossMon) return;
    const L = LOOK[look], c = b.colors, [skills, bh] = src ? [src[5], src[6] + 15] : BIG[look];
    m.bossMon = { name: name || (src ? src[1] : b.name), shape: b.shape, colors: L ? { a: L[0], b: L[1], c: L[2], d: L[3] } : { a: c.a, b: c.b, c: c.c, d: c.d }, kind: 'boss', ri: +look[0], skin, k: 9, dot: false, el: src ? src[4] : b.el, skills, bh, region: true };
    m.bossLv = m.rec + 2; m.lair = true; LAIRS.push(m.id);
  });
  D.REGBOSS = { LIST, DONE, LAIR, LAIRS };
})();
