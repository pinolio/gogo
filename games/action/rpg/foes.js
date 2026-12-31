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
    ronin: mon('ronin', '떠돌이 로닌', 'aggro', 'dark', 70, '#3A5E60', '#223A3C'), ikki: mon('ikki', '잇키 농민군', 'aggro', 'earth', 67, '#D8B25A', '#8A6E34'), negoro: mon('monk_gun', '네고로 승병', 'shoot', 'fire', 68, '#3A3A46', '#22222A'), saika: mon('saika', '사이카 조총수', 'shoot', 'fire', 69, '#A03A34', '#5E221E'), iga: mon('iga', '이가 시노비', 'aggro', 'dark', 65, '#34405E', '#1E2638'), kunohe: mon('kunohe', '구노헤 병사', 'aggro', 'water', 68, '#C8662E', '#2A2A32')
  };
  const PUT = [
    // 조선 북쪽: 두만강 가의 6진과 압록강 가 (1583~1605년 여진과 부딪친 곳)
    ['beonho oljeok', '부령 들판,무산 고원,무산령,차유령,수성 들판'], ['oljeok holla', '두만강 상류,무산 쇠 골짜기,백두 자작나무 숲'],
    // 건주여진 땅: 아직 하나로 뭉치지 않은 여진 무리와 서쪽에서 온 몽골 기병 (건주여진 군사는 아래 국경에서만)
    ['beonho oljeok', '두만강 건넛길,용정 해란강,도문 강나루,왕청 숲,동모산,목단강 숲'], ['holla hollas', '아성 옛터,송화강 얼음길,서리꽃 강가,부여 옛 벌판,사평 들길'], ['monggol', '신성 옛터,혼하 싸움터,범하 들길,중고 들길,진북관,이통 일곱 화산'],
    ['holla hollas', '해룡 숲길,광순관,사슴 숲,용강 화산 숲,진주 캐는 강,용담산성'], ['oljeok holla', '해랑강 들길,장광재 고개,부차 들판,휘발강 물굽이'],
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
  /* ---------- 국경의 군사 (선생님 12/30 22:09 「각나라의 관계에 따라 요괴, 동물을 제외하고 적대 세력 몬스터들도」) ----------
   * 전쟁 중 = 셋에 하나 · 사이가 나쁨(점수 38 아래) = 아홉에 하나 · 보통, 친한 사이, 동맹 = 나오지 않음. 요괴와 동물은 그대로 나옴
   * 이름은 gov.js 의 군영 병사와 같게. [이 땅의 나라, 쳐들어온 나라, 사냥터] · 이 땅과 상대 나라의 관계 점수(demon.js rel)를 봄 */
  const sol = (img, name, kind, el, h, a, b) => Object.assign(mon('', name, kind, el, h, a, b), { img79: img });
  const ARMY = [[sol('rs_kr0', '창 든 조선 살수', 'aggro', 'light', 72, '#3A6AA8', '#22406A'), sol('rs_kr1', '활 든 조선 사수', 'shoot', 'wind', 72, '#3A6AA8', '#22406A')], [sol('rs_jp0', '왜군 야리 아시가루', 'aggro', 'fire', 72, '#8A3A34', '#4A2420'), sol('rs_jp1', '왜군 사무라이', 'aggro', 'dark', 74, '#6A2A2A', '#2A2230')],
    [sol('rs_cn0', '명군 장창수', 'aggro', 'light', 74, '#B0463A', '#6A2A22'), sol('rs_cn1', '명군 등패수', 'aggro', 'earth', 72, '#B0463A', '#6A2A22')], [sol('rs_ju0', '건주여진 창 든 우크신', 'aggro', 'dark', 74, '#34508A', '#1E2E54'), sol('rs_ju1', '건주여진 활 든 우크신', 'shoot', 'wind', 72, '#E8E4D8', '#8A8676'), F.geonju, F.geonjub]];
  const EDGE = [
    [0, 3, '부령 들판,무산 고원,무산령,차유령,무산 쇠 골짜기,두만강 상류,백두 자작나무 숲,압록강 물길,자성 골짜기,얼음 벌판,후창 고개,압록강 뗏목 나루,강계 고개,보리밭 들판,백마산성,민들레 둑길,방현 고개'], [3, 0, '압록강 나룻배,구련성 빈터,책문,두만강 건넛길,용정 해란강,도문 강나루,비류수 강가,관전 여섯 보루'],
    [2, 3, '거류하 나루,요하 갈대밭,의무려산,대릉하 다리,영원성,맹강녀 사당,여아하 들길,탑산 바닷가'], [3, 2, '청석령 고개,천산 봉우리,백암성,득리사 산성,태자하 강가,혼하 싸움터,신성 옛터,범하 들길,혼하 버들강가,사르후 들판,중고 들길'],
    [0, 1, '메아리 동굴,기장 장안사,부산 앞바다,웅포 바다,옥포 바다,칠천량 바다,거제 해금강'], [1, 0, '쓰시마 뱃길,와니우라 포구,쓰시마 산길,쓰시마 물목,가쓰모토 포구,요부코 앞바다,진영 터 언덕,겐카이 바다'],
    [0, 2, '선천 검산성,연평 뱃길,추자도 뱃길'], [2, 0, '선사포,가도 앞바다,서해 큰바다'], [2, 1, '우두 바닷가,도저성,척계광 바닷가 성,하포 갯벌,월항,고랑섬,송강 들길'], [1, 2, '고토 먼바다,이키쓰키 바다,사세보 섬바다,오무라만,이마리 포구']
  ];
  EDGE.forEach(([own, foe, names]) => names.split(',').forEach(n => (NAME[n] || []).forEach(m => { if (!m.boss) (m.edge = m.edge || []).push([own, foe]); })));
  let world = null; const link = f => { world = f; };   // guildui.js 가 세상 소식(서버 또는 이 기기)을 넘겨줌
  // 이 땅에 지금 쳐들어와 있는 군사: [나라, 전쟁 중이면 3 · 사이가 나쁘면 9] 또는 null
  function army(M) {
    if (!M || !M.edge) return null; const DM = window.GoRPGDemon, W = world && world(), rel = W && W.dm && W.dm.rel || DM && DM.REL0, war = W && W.rf && W.rf.war; if (!rel) return null; let best = null;
    M.edge.forEach(([own, foe]) => { const j = DM.pairOf(own, foe), ally = W && W.dm && W.dm.ally[j] > window.GoRPGFolk.dayNo(Date.now()), k = war && war.j === j ? 3 : !ally && rel[j] < DM.CFG.COLD ? 9 : 0; if (k && (!best || k < best[1])) best = [foe, k]; }); return best;
  }
  let am = null, aMap = null;
  // i 번째 몬스터 자리에 나올 사람 적 (없으면 null). 네 자리마다 하나라 mon·mon2·mon3 이 고르게 줄어듦
  const at = (M, i) => { if (i === 0 || aMap !== M) { aMap = M; am = army(M); } if (am && i % am[1] === 1) { const A = ARMY[am[0]]; return A[(i / am[1] | 0) % A.length]; } return M.foe && i % 4 === 3 ? M.foe[(i >> 2) % M.foe.length] : null; };
  window.GoRPGFoe = { F, PUT, at, ARMY, EDGE, army, link };
})();
