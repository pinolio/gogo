/*
 * 6.25. 하늘 (예전 이름: 하늘 편대) — 게임 설정 (오락실 세로 비행기 슈팅처럼: 위에서 내려오는 적을 쏘고, 스테이지 끝마다 보스)
 *  - 혼자 · 한 기기 둘이서(협동) · 온라인 친구와 둘이서(협동), 최대 2명
 *  - 스테이지 10개, 스테이지마다 보스. 스테이지가 올라갈수록 적 총알이 빨라짐
 * ※ 밸런스(총알 빠르기·목숨·포인트)는 이 파일의 숫자만 고치면 됩니다.
 */
GoSettings.register({
  id: 'sky',
  name: '6.25. 하늘',                  // v47: '하늘 편대' → '6.25. 하늘' (선생님 요청, id 'sky' 는 그대로라 기록·랭킹 이어짐)
  category: 'shooting',
  folder: 'games/shooting/sky',
  order: 15,
  tag: 'NEW',
  board: true,                         // 대결 화면 사용 (혼자 / 한 기기 둘이서 / 온라인)
  online: true, netRoom: true,         // 온라인: 다른 기기 친구와 둘이서 협동 (방장 기기가 적·총알을 계산)
  scoreRank: true,                     // 랭킹 = 내 최고 점수 (이긴 난이도가 아님)
  w: 480, ar: 480 / 640,               // 세로 화면
  aiLabel: '혼자', onlineBtn: '다른 기기 친구와 협동', resignLabel: '그만하기',
  // v74 선생님: 난이도 쉬움·보통·어려움 없애고 '어려움' 하나만, 난이도 표시 없이 [시작 ▶] 으로 바로 (둘이서·온라인도 어려움)
  aiLevels: ['hard'], levelNames: { hard: '혼자 하기' }, onlyLevel: 'hard', startLabel: true,   // startLabel: 시작 버튼을 난이도 이름 없이 '시작 ▶'
  rankSub: '최고 점수 TOP 10',
  sides: '혼자 또는 둘이서 협동',
  vsText: '스테이지 10개 · 보스 10마리',

  stages: 10,                          // 스테이지 수
  waveSec: 40,                         // 보스가 나오기 전까지 시간(초) — 스테이지마다 +2초
  bulletBase: 182,                     // 1스테이지 적 총알 빠르기 (화면 점/초) — v46: 140 → 182 (모든 스테이지 1.3배)
  bulletCount: 1.5,                    // 적 총알 수 배율 — v46: 1.5배 (2발마다 짝 총알 1발 추가)
  bulletStep: 0.12,                    // 스테이지마다 총알 빠르기 +12% (10스테이지 = 약 2.1배)
  levelBullet: { easy: 0.85, normal: 1, hard: 1.15 },   // 난이도별 총알 빠르기 배율
  lives: { easy: 5, normal: 3, hard: 3 },             // 목숨
  bombs: 2,                            // 목숨마다 폭탄 수
  points: { win: 10, lose: 0, stage: 1 },   // 스테이지를 깰 때마다 +1P (10스테이지 모두 = +10P), 혼자·온라인만
  levelScore: { easy: 0, normal: 0, hard: 0 },

  // v438 선생님 12/25 "이번 이벤트는 6.25 하늘 · 2월 4일까지 · 선물 상자" → 첫 화면 이벤트 칸 (내릴 때 = event: false)
  event: true, eventFrom: '2026-12-25', eventRankFrom: true,
  eventEnd: '2027-02-04',              // 마지막 날. 순위는 이날 밤 12시까지 낸 기록만 셈
  eventPrize: '선물 상자',
  eventBig: 'img/hero/sky_ev.jpg',     // 그림 = 9스테이지 실제 3D 게임 화면
  eventDesc: '비행기와 보스 10마리가 3D로 새로 태어났어요. 적을 쏘고 보스를 무찔러 <b>가장 높은 점수</b>에 도전해 보세요!',

  blurb: '오락실 비행기 슈팅! 적기를 쏘고 보스를 무찔러요. 스테이지 10개 · 친구와 협동!',
  keys: [['방향키 또는 W A S D', '비행기 이동'], ['Z (누르고 있기)', '총 쏘기 — 비행기: 일직선 총알 + P 를 먹을수록 옆 미사일 / 로봇: 부채꼴 총알'], ['X · 스페이스', '폭탄 (화면의 총알을 모두 지움)'], ['C', '변신! 로봇 10초 → 비행기로 돌아온 뒤 2분 쉬기'], ['P · Esc', '일시정지'], ['V', '3D 화면 켜기 · 끄기 (끄면 예전 2D 화면, 컴퓨터가 느리면 저절로 가벼워짐)'], ['한 기기 둘이서', '1P = W A S D · F 총 · G 폭탄 · H 변신 / 2P = 방향키 · / 총 · . 폭탄 · , 변신'], ['휴대폰', '화면을 끌어서 이동 · 총은 저절로 · 오른쪽 아래 폭탄·변신 버튼']],
  tfSec: 10,                           // v147 로봇으로 있는 시간(초)
  tfCool: 120,                         // v147 비행기로 돌아온 뒤 다시 변신할 수 있을 때까지(초)
  noteText(mode) { return mode === 'local' ? '둘이서 협동 · 포인트 없이 기록만 남아요' : '스테이지를 깰 때마다 +' + this.points.stage + 'P · 랭킹은 내 최고 점수' + (mode === 'online' ? ' · 둘이서 협동' : ''); },
  cardRules() {
    return '<dt>목표</dt><dd>스테이지 ' + this.stages + '개 · 스테이지 끝마다 보스</dd>'
      + '<dt>포인트</dt><dd>스테이지를 깰 때마다 <b class="plus">+' + this.points.stage + 'P</b> (혼자·온라인)</dd>'
      + '<dt>랭킹 점수</dt><dd>한 판에 낸 내 점수 (적을 맞힌 사람이 점수를 받아요)</dd>'
      + '<dt>둘이서</dt><dd>한 기기 또는 온라인으로 협동 · 둘 다 목숨이 다 떨어지면 끝</dd>';
  },

  hero: { eyebrow: 'NEW · 슈팅', title: '6.25. 하늘,', em: '출격!', desc: '스테이지 10개, 보스 10마리. 갈수록 빨라지는 총알을 피하며 친구와 함께 날아요.', cta: '출격하기' },
  goalText() { return '스테이지 ' + this.stages + '개를 모두 깨면 승리'; },
  bgm: { file: 'bgm/bgm.mp3', volume: 0.4 }   // v59: Suno 「Wings over the Peninsula」
});
