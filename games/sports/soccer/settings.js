/*
 * 아바타 축구 (11:11 · 2:2) — 게임 설정. 휴대폰에서 조이스틱 + 버튼 4개로 하는 축구
 * ※ 경기 시간·난이도는 이 파일의 숫자만 고치면 됩니다. 규칙 = rule.js · 화면과 조작 = game.js · 3D 그림 = soccer3d.js
 */
GoSettings.register({
  id: 'soccer',
  name: '아바타 축구',
  category: 'sports',
  folder: 'games/sports/soccer',
  hidden: true, maint: true,          // 12/28 선생님 '일단 테스트게임에 넣어줘': 관리자 '테스트 게임' 메뉴에만 나옴 (내보내려면 이 줄과 아래 testOnly 를 지우고 points 를 정하기)
  testOnly: true,                     // 전적·포인트를 저장하지 않음 (js/app.js finishBoard)
  order: 22,
  tag: 'NEW',
  board: true, noLocal: true,         // 대결 화면 사용 (컴퓨터와 / 온라인) · 한 기기 둘이서는 없음
  players: [4, 3], teamLabels: { 4: '11대11', 3: '2대2' }, startLabel: true,   // 단추 번호일 뿐: 4 = 11대11, 3 = 2대2 (2 는 다른 게임의 1:1 이라 안 씀). 온라인은 둘 다 4명까지, 한 편에 2명
  online: true, netRoom: true,        // 온라인: 2~4명, 나머지 선수는 방장 기기의 컴퓨터
  w: 960, ar: 960 / 540,
  sides: '우리 편 · 상대 편',
  vsText: '골키퍼는 저절로 움직여요',
  halfSec: 90,                        // 전반·후반 시간(초) — 12/28 선생님: 총 3분 (전반 1분 30초 + 후반 1분 30초). 비기면 승부차기
  aiLabel: '컴퓨터와',
  blurb: '11대11 진짜 축구와 2대2 미니 축구! 조이스틱으로 달리고 슛 · 패스 · 짧은 슛, 선수 교체 버튼으로 다른 선수를 움직여요.',
  keys: [
    ['조이스틱 (W A S D · 방향키)', '달리기 · 찰 방향'],
    ['슛 (J)', '짧게 = 빠른 슛, 길게 = 강슛(게이지). 꽉 채우면 골대를 넘기 쉬움 · 수비 때는 태클(뒤에서 하면 파울)'],
    ['패스 (K)', '짧게 = 바닥 패스, 길게 = 멀리 띄우는 롱패스 · 수비 때는 우리 편과 같이 압박'],
    ['짧은 슛 (L)', '짧게 = 빠르고 정확한 슛, 길게 = 골키퍼를 넘기는 칩슛 · 수비 때는 공 뺏기'],
    ['선수 교체 (I · 스페이스)', '누를 때마다 공에서 가까운 차례로 다른 선수로 바뀜 · 화면의 우리 편 선수를 직접 눌러도 됨']
  ],
  hero: { eyebrow: 'NEW · 스포츠', title: '내 아바타로', em: '11대11 · 2대2 축구!', desc: '조이스틱으로 달리고 슛, 패스, 선수 교체!', cta: '축구하러 가기' },
  points: { win: 0, lose: 0 },
  levelScore: { easy: 100, normal: 200, hard: 300 },
  noteText() { return '테스트 게임이라 포인트와 전적은 남지 않아요'; },
  cardRules() { return `<dt>경기</dt><dd>전반 1분 30초 + 후반 1분 30초 · 비기면 승부차기</dd><dt>인원</dt><dd>11대11 또는 2대2 (골키퍼는 저절로) · 2대2는 벽이 있는 작은 경기장</dd><dt>온라인</dt><dd>방 코드로 2~4명 · 나머지는 컴퓨터</dd><dt>포인트</dt><dd>테스트 게임이라 없음</dd>`; },
  goalText() { return this.halfSec / 30 + '분 동안 더 많이 넣으면 승리'; },
  bgm: { file: '../volley/bgm/bgm.mp3', volume: 0.25 }   // 아바타 배구 음악을 같이 씀
});
