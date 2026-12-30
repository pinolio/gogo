/* =========================================================
 * skillcom RPG — 나라별 사람 적 (선생님 2026-12-30 「임진왜란 무렵 + 병자호란 싸움터」)
 *  조사 = Claude Doc 「조선·명청·일본의 적대 세력 조사」 · region.js 와 regionboss.js 뒤에 부를 것
 *  스테이지의 몬스터(mon·mon2·mon3)는 그대로 두고 m.foe = [적, 적] 만 더함 → game.js 가 네 마리 가운데 한 마리를 foe 로 바꿔 냄 (보스 자리는 그대로)
 *  청군은 1636년 병자호란 싸움터(남한산성·김화)에만. 아이누와 농민 봉기(시마바라)는 적으로 쓰지 않음. 이름에 '야만인' 은 쓰지 않음
 *  다른 곳(싸움터·던전)에서 쓸 때: GoRPGFoe.F.monggol 처럼 꺼내 씀 · 그림 = img/v79/fo_*.webp (모두 오른쪽을 봄)
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, NAME = {}; D.MAPS.forEach(m => { if (m.kind === 'field' && m.geo && !m.sid) (NAME[m.name] = NAME[m.name] || []).push(m); });
  const mon = (img, name, kind, el, h, a, b) => ({ name, img79: 'fo_' + img, h, shape: kind === 'shoot' ? 'gunner' : 'ashigaru', colors: { a, b, c: '#F0C8A0', d: '#FFD23F' }, kind, ri: 7, k: 0, dot: true, el, human: true });
  const F = {
    beonho: mon('jurchen_bow', '여진 궁기병', 'shoot', 'wind', 78, '#3E7C80', '#24494C'), oljeok: mon('jurchen_hunt', '올적합 사냥꾼', 'aggro', 'earth', 68, '#8A5A34', '#54351E'),
    holla: mon('jurchen_bow', '홀라온 궁기병', 'shoot', 'wind', 78, '#3E7C80', '#24494C'), hollas: mon('jurchen_lance', '홀라온 창기병', 'aggro', 'dark', 80, '#8C98A6', '#4A525C'), geonju: mon('jurchen_lance', '건주여진 창기병', 'aggro', 'dark', 80, '#8C98A6', '#4A525C'), geonjub: mon('jurchen_bow', '건주여진 궁기병', 'shoot', 'wind', 78, '#3E7C80', '#24494C'),
    qing: mon('qing_horse', '청군 기병', 'aggro', 'light', 82, '#E8B83A', '#8A6A1E'), qingb: mon('qing_bow', '청군 궁수', 'shoot', 'wind', 70, '#3A5AA8', '#22365E'), monggol: mon('mongol', '몽골 기병', 'aggro', 'wind', 79, '#C87A3A', '#7A4620'),
    yeongha: mon('rebel_nx', '영하 반란군', 'aggro', 'fire', 65, '#B0463A', '#6A2A22'), paju: mon('rebel_bz', '파주 반란군', 'shoot', 'earth', 65, '#3A4468', '#22283E'), nokrim: mon('bandit_cn', '녹림 도적', 'aggro', 'earth', 67, '#8A6A40', '#544024'), waegu: mon('wokou', '바닷가 왜구', 'aggro', 'water', 67, '#3A5A8A', '#22344E'),
    ronin: mon('ronin', '떠돌이 로닌', 'aggro', 'dark', 70, '#3A5E60', '#223A3C'), ikki: mon('ikki', '잇키 농민군', 'aggro', 'earth', 67, '#D8B25A', '#8A6E34'), negoro: mon('monk_gun', '네고로 승병', 'shoot', 'fire', 68, '#3A3A46', '#22222A'), saika: mon('saika', '사이카 조총수', 'shoot', 'fire', 69, '#A03A34', '#5E221E'), iga: mon('iga', '이가 시노비', 'aggro', 'dark', 65, '#34405E', '#1E2638'), kunohe: mon('kunohe', '구노헤 병사', 'aggro', 'ice', 68, '#C8662E', '#2A2A32')
  };
  const PUT = [
    // 조선 북쪽: 두만강 가의 6진과 압록강 가 (1583~1605년 여진과 부딪친 곳)
    ['beonho oljeok', '부령 들판,무산 고원,무산령,차유령,수성 들판'], ['oljeok holla', '두만강 상류,무산 쇠 골짜기,백두 자작나무 숲'], ['geonju geonjub', '압록강 물길,자성 골짜기,얼음 벌판,후창 고개,압록강 뗏목 나루,강계 고개'],
    // 중국 동북쪽: 여진의 땅
    ['beonho oljeok', '두만강 건넛길,용정 해란강,도문 강나루,왕청 숲,동모산,목단강 숲'], ['holla hollas', '아성 옛터,송화강 얼음길,서리꽃 강가,부여 옛 벌판,사평 들길'], ['geonju geonjub', '신성 옛터,혼하 싸움터,범하 들길,해룡 숲길,백암성'],
    // 만리장성 바깥과 영하 (보바이의 난 1592)
    ['monggol', '고북구 장성,거용관,선화부,양고 장성,장북 풀밭,목란 사냥터,유림 장성'], ['yeongha monggol', '고원 들판,황하 돌숲,사파두 모래언덕,정변 장성,공동산'],
    // 파주 (양응룡의 난 ~1600)
    ['paju', '준의 고개,기강,오강 벼랑,귀양 산길'], ['waegu', '우두 바닷가,도저성,척계광 바닷가 성,하포 갯벌,낙양교,안평 긴 다리,월항,고랑섬,동산섬 바람돌,송강 들길'],
    ['nokrim', '미산 갈대섬,몽산,기산 골짜기,태항산 벼랑,무향 산길,심수 옛 성채,중조산,망탕산,차아산,동백산,하간 들길,형대 들길,매관 고개,용호산'],
    // 일본
    ['ronin', '세키가하라,야마자키 언덕,오가키성,무사시노 들판,가와고에,조선인 가도,스즈카 고개,효고 나루,기쿠치 산성,시로야마 언덕,쓰야마,다케다 구름성,아이즈성,우스이 고개,아즈미 들판'],
    ['ikki', '하쿠산 고개,구즈류강,쇼카와 골짜기,고카야마 골짜기,구리카라 고개,도진보 벼랑,에치젠 바닷가,에치젠 오노성'], ['negoro saika', '기시와다 들길,이즈미 바닷가,가와치 고갯길'], ['saika', '시라하마 바닷가,구마노 옛길'],
    ['iga', '이가 고개,아카메 폭포,시가라키 가마골,하세 참배길,야규 마을'], ['ikki', '도요마 고을,이치노세키 골짜기'], ['kunohe', '하야치네산,하나마키 온천,기타카미 강가,가마이시 쇠산,도와다 호수,핫코다 눈산,다자와 호수']
  ];
  PUT.forEach(([k, names]) => names.split(',').forEach(n => (NAME[n] || []).forEach(m => { if (!m.boss) m.foe = k.split(' ').map(q => F[q]); })));
  // 병자호란 싸움터: 1636~1637년이라 왜군 대신 청군이 나옴
  ['남한산성', '김화 싸움터'].forEach(n => (NAME[n] || []).forEach(m => { m.mon = F.qing; m.mon2 = F.qingb; m.mix = 2; m.foe = [F.monggol]; }));
  // i 번째 몬스터 자리에 나올 사람 적 (없으면 null). 네 자리마다 하나라 mon·mon2·mon3 이 고르게 줄어듦
  const at = (M, i) => (M.foe && i % 4 === 3 ? M.foe[(i >> 2) % M.foe.length] : null);
  window.GoRPGFoe = { F, PUT, at };
})();
