/* =========================================================
 * skillcom RPG — 지역 특성 · 특산 채집물 · 상점 시세 (선생님 2026-12-27 13:08)
 *  「각지역별 특성에 맞게 나오는 몬스터, 지역특성에 맞는 채집물」 · 「물약과 관련있는지역은 포션가격이 10프로 낮게, 관련없는것만 나오는곳은 10프로 비싸게 · 광물도 마찬가지로 장비 가격에」
 *  korea.js 다음, regionboss.js 앞에서 부를 것 (보스의 졸개가 여기서 정한 몬스터가 됨)
 *
 *  TR   : 지역 특성 11가지 { name 이름, cat 'herb' 물약 재료 · 'ore' 광물 · '' 둘 다 아님, mat 특산 채집물, rare 드물게(1.5%, 보스는 꼭) 나는 귀한 것, mon 나오는 몬스터 이름, jp·cn·ju 그 나라 요괴 번호 }
 *  RULE : 스테이지 이름으로 특성 정하기 (위에서부터 먼저 맞는 줄) · SET : 이름으로 못 정하는 곳을 직접 적음
 *  시세 : 마을 둘레 스테이지에서 물약 재료가 나오거나 마을 사람이 약초를 캐면 포션 −10%, 둘 다 아니면 +10% · 광물과 장비도 같은 방식 (rate)
 *  나중에 부직업(채집사·광부·장사꾼…)은 traitOf · local · rate 를 그대로 쓰면 됨
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, ASIA = window.GoRPGAsia, BY = {}; D.MAPS.forEach(m => { BY[m.id] = m; });
  const CUT = 0.1;   // 시세가 오르내리는 폭
  const HERB = ['jelly', 'mush', 'petal', 'vine', 'dust', 'mugwort', 'herbs', 'bamboo', 'lotus', 'tea', 'honey', 'ginseng'], ORE = ['stone', 'crystal', 'lava', 'iron', 'powder', 'copper', 'silver', 'gold', 'sulfur', 'obsidian', 'jade'];
  const catOf = k => (HERB.includes(k) ? 'herb' : ORE.includes(k) ? 'ore' : '');
  const TR = {
    field: { name: '들판', cat: 'herb', mat: ['petal', 'mugwort', 'herbs', 'cotton', 'jelly'], rare: 'honey', mon: ['초록 슬라임', '노랑 꽃잎몬', '들쥐 무리', '아기 토끼버섯'], jp: [3], cn: [3], ju: [2, 1] },
    forest: { name: '숲', cat: 'herb', mat: ['mush', 'herbs', 'bamboo', 'vine', 'resin'], rare: 'ginseng', mon: ['보라 독버섯', '덩굴 식물', '숲 늑대', '부엉이 박쥐', '구미호', '고목 골렘', '반딧불 정령', '바람 정령'], jp: [1, 3], cn: [3], ju: [2, 1] },
    wet: { name: '강과 늪', cat: 'herb', mat: ['lotus', 'tea', 'jelly', 'vine'], rare: 'tea', mon: ['늪 슬라임', '늪 덩굴', '도깨비불', '거머리 벌레', '진흙 들개', '강가 장승'], jp: [0], cn: [3, 0], ju: [2, 1] },
    mount: { name: '바위산', cat: 'ore', mat: ['stone', 'copper', 'iron'], rare: 'jade', mon: ['산양', '절벽 독수리', '산성 장승', '자갈 슬라임', '광부 도깨비'], jp: [1, 2], cn: [2], ju: [0, 3] },
    cave: { name: '동굴과 광산', cat: 'ore', mat: ['crystal', 'copper', 'silver', 'iron'], rare: 'gold', mon: ['수정 슬라임', '메아리 박쥐', '동굴 거미', '수정 늑대', '광부 도깨비'], jp: [2], cn: [2], ju: [0] },
    volcano: { name: '화산', cat: 'ore', mat: ['lava', 'sulfur'], rare: 'obsidian', mon: ['용암 도마뱀', '용암 박쥐', '불꽃 정령', '불타는 해골'], jp: [2], cn: [2], ju: [0] },
    war: { name: '성과 싸움터', cat: 'ore', mat: ['iron', 'powder', 'coin'], rare: 'silver', mon: ['왜군 야리 아시가루', '왜군 뎃포 아시가루', '왜군 모노미', '왜군 돌격대', '왜군 뎃포구미'], alt: ['협곡 해골', '산성 장승', '불타는 해골'], jp: [2], cn: [1, 0], ju: [0, 3] },
    snow: { name: '눈밭', cat: '', mat: ['ice', 'resin', 'hide'], rare: 'snowflower', mon: ['눈 슬라임', '얼음 박쥐', '고드름 정령', '설산 구미호', '눈보라 도깨비'], jp: [1], cn: [3], ju: [3, 0] },
    sea: { name: '바다', cat: '', mat: ['conch', 'salt', 'seaweed', 'pearl'], rare: 'coral', mon: ['모래 도깨비', '모래 슬라임', '파도 도깨비', '물귀신', '바다 박쥐'], jp: [0], cn: [0, 3], ju: [3] },
    sand: { name: '모래땅', cat: '', mat: ['bone', 'sting', 'coin'], rare: 'glass', mon: ['모래 슬라임', '사막 전갈', '모래 늑대', '미라 해골'], jp: [3], cn: [1], ju: [3, 1] },
    ruin: { name: '옛터와 무덤', cat: '', mat: ['coin', 'bone', 'cloth'], rare: 'celadon', mon: ['협곡 해골', '미라 해골', '그림자 도깨비', '별빛 유령', '잿빛 여우 요괴'], jp: [3], cn: [1, 0], ju: [0, 1] }
  };
  const SET = {
    // 한반도
    '숯막 터': 'forest', '보현사 숲길': 'forest', '큰 슬라임 둥지': 'field', '영변 약산': 'forest', '백마산성': 'war', '장승 고개': 'forest', '여우 골짜기': 'forest', '숲의 수호자': 'forest', '거차령': 'mount', '강동 고갯길': 'forest', '반딧불 연못': 'forest',
    '늪의 여왕 둥지': 'wet', '거머리 웅덩이': 'wet', '함흥만 모래톱': 'sea', '문천 바닷길': 'sea', '남한강 모래톱': 'sand', '하얀 모래밭': 'sand', '고모산성 토끼비리': 'mount', '바람 깎인 바위': 'sand', '무너진 봉수대': 'sand', '모래 왕의 무덤': 'sand', '통천 총석정': 'sea',
    '구례 화엄사': 'forest', '산성 남문': 'war', '바위산의 왕': 'mount', '압록강 물길': 'snow', '의성 빙계 얼음골': 'snow', '부령 들판': 'snow', '무산 고원': 'snow', '무산령': 'snow', '자성 골짜기': 'snow', '환도산성': 'snow', '바닷가 쌍굴': 'cave', '메아리 동굴': 'cave', '두만강 상류': 'cave', '토함산 석굴암': 'cave', '후창 고개': 'cave',
    '왜군 첩자 은신처': 'war', '반구천 바위그림': 'ruin', '문무대왕릉': 'sea', '기장 장안사': 'forest', '삼수갑산': 'mount', '백두 자작나무 숲': 'forest', '떠다니는 정원': 'field', '혜산 나루': 'wet', '삼지연': 'wet', '폭풍 거인': 'mount', '재 날리는 길': 'volcano', '만장굴': 'volcano', '천지 오르는 길': 'volcano', '검은 바위 숲': 'volcano', '백록담 가는 길': 'volcano', '어둠의 제단': 'volcano', '흑룡의 왕좌': 'volcano',
    '청천강 살수': 'war', '이원 진흥왕비': 'ruin', '양덕 온천': 'volcano', '신천 온천길': 'volcano', '외금강 온정리': 'mount', '설악산 울산바위': 'mount', '낙산사 바닷가': 'sea', '성인봉 숲': 'forest', '평해 월송정': 'forest', '호미곶': 'sea', '마니산 참성단': 'mount', '남한산성': 'war', '독산성 세마대': 'war', '직산 소사벌': 'war', '황산벌': 'war', '웅치 고개': 'war', '이치 고개': 'war',
    '김제 벽골제': 'wet', '황토현 언덕': 'war', '강진 고려청자 가마': 'cave', '울돌목': 'sea', '완도 청해진': 'sea', '고금도 통제영': 'sea', '고흥 발포': 'sea', '순천 왜교성': 'war', '의령 정암진': 'war', '오름 들판': 'field', '황초령 신라비': 'mount', '무산 쇠 골짜기': 'cave', '재령 나무리벌': 'field', '구월산 삼성사': 'forest', '천안 삼거리': 'field',
    '여주 신륵사': 'wet', '치악산 꿩바위': 'mount', '오대산 월정사': 'forest', '태백산 천제단': 'mount', '검룡소': 'wet', '봉화 청량산': 'mount', '아산 현충사': 'field', '마이산 돌탑': 'mount', '모래재': 'mount', '무등산 돌기둥': 'mount', '화순 운주사': 'forest', '석주관': 'war', '지리산 천왕봉': 'mount', '거창 수승대': 'wet', '밀양 작원관': 'war', '군위 돌방 부처': 'cave', '무안 갯벌': 'sea', '서해 갯벌': 'sea', '독도': 'sea', '산방산': 'volcano', '김화 싸움터': 'war', '한산 모시밭': 'field', '진도 용장성': 'war', '연천 전곡리': 'ruin', '노을빛': 'snow', '양주 해유령': 'war', '부여 낙화암': 'wet', '영암 월출산': 'mount', '대가야 무덤길': 'ruin', '영덕 바닷길': 'sea', '삼척 죽서루': 'wet', '포충사': 'field', '영월 청령포': 'wet',
    '보성 차밭': 'field', '금성 고갯길': 'mount', '고성 해금강': 'sea', '수성 들판': 'field', '비류강 숲길': 'forest', '정평 들길': 'field', '강계 고개': 'mount', '섬진강 나루': 'wet', '보은 삼년산성': 'war',
    // 일본
    '오타강 모래섬': 'wet', '기즈강 들길': 'field',
    '쓰시마 산길': 'forest', '진영 터 언덕': 'war', '무지개 솔숲': 'forest', '하사미 가마골': 'cave', '하카타만 돌담': 'war', '미즈키 물성': 'war', '벳푸 지옥 온천': 'volcano', '사쿠라지마': 'volcano', '요시노 벚꽃산': 'forest', '세키가하라': 'war', '야마자키 언덕': 'war', '후지산 숲': 'forest', '후지산 꼭대기': 'snow', '후지산 붉은 비탈': 'volcano', '비젠 가마골': 'cave', '아코 소금밭': 'sea', '도베 가마골': 'cave', '은 나르는 길': 'cave', '산베산': 'volcano', '하나마키 온천': 'snow', '도야 화산 호수': 'volcano', '시레토코': 'snow', '사타곶': 'sea', '만좌모 벼랑': 'sea', '도진보 벼랑': 'sea', '소야곶': 'sea', '우치우라만': 'sea', '오무라만': 'sea', '아와지섬': 'field', '가모강 둑길': 'field', '나스 고원': 'volcano', '이와쿠니 무지개다리': 'wet', '구시로 습지': 'wet', '이즈모': 'field', '요시노가리 마을터': 'ruin', '천 개의 붉은 문': 'forest', '구주 고원': 'mount', '다카야마 옛 거리': 'field', '사루강': 'wet', '우치코 고을': 'field', '온도 물목': 'sea',
    // 중국
    '대릉하 다리': 'wet', '황하 여울': 'wet', '송강 들길': 'field', '두만강 건넛길': 'field', '용정 해란강': 'field', '태호 바위길': 'wet', '구화산': 'forest', '화산 벼랑길': 'mount', '자금산': 'forest', '청성산': 'forest', '추성 맹자 고을': 'field', '기강': 'field',
    '호구 폭포': 'wet', '여산 폭포': 'forest', '경박호 폭포': 'volcano', '오르도스 모래벌': 'sand', '황토 언덕': 'sand', '고원 들판': 'sand', '유림 장성': 'sand', '천산 봉우리': 'mount', '운강 돌부처': 'cave', '용문 돌부처': 'cave', '대족 돌새김': 'cave', '매달린 절': 'mount', '거용관': 'war', '고북구 장성': 'war', '함곡관': 'war', '호로관': 'war', '검문관': 'war', '연산관': 'war', '화용도': 'war', '적벽': 'war', '채석기': 'war', '백제성': 'war', '혼하 싸움터': 'war', '진시황 흙병사 무덤': 'ruin', '창주 쇠사자': 'cave', '선사포': 'sea', '석도 앞바다': 'sea', '낙산 큰 부처': 'wet', '낙양교': 'sea', '하포 갯벌': 'sea', '우두 바닷가': 'sea', '내주 바닷길': 'sea', '동정호': 'wet', '황산 구름바다': 'mount', '서호 뇌봉탑': 'wet', '민산 눈봉우리': 'snow', '영주 바위숲': 'mount', '영덕 돌숲': 'mount', '오대 문수산': 'snow', '이강 뱃길': 'wet', '부춘강': 'wet', '장강 삼협': 'wet', '황주 적벽': 'wet', '숙천 들길': 'field', '요하 갈대밭': 'wet', '종화 온천': 'volcano', '아홉 번 건넌 강': 'wet', '조경 칠성암': 'mount', '준의 고개': 'mount', '공동산': 'mount', '곤유산': 'mount', '임치 옛터': 'ruin', '대문구 옛 마을': 'ruin', '태자하 강가': 'wet', '악양루': 'wet', '맹강녀 사당': 'ruin', '오장원': 'war', '한중': 'field', '신성 옛터': 'ruin', '아성 옛터': 'ruin', '남양 들판': 'field'
  };
  // 그 고을에서 이름난 특산 [자주, 다음] (물약 재료·광물 여부는 그 지역 특성과 맞아야 함)
  const SPEC = { '보성 차밭': ['tea', 'petal'], '우지 차밭': ['tea', 'petal'], '담양 대숲': ['bamboo', 'herbs'], '대숲 입구': ['bamboo', 'mush'], '판다 대숲': ['bamboo', 'herbs'], '한산 모시밭': ['cotton', 'mugwort'], '마니산 참성단': ['copper', 'stone'], '벽란도 나루': ['herbs', 'lotus'], '구월산 삼성사': ['herbs', 'mush'], '영변 약산': ['herbs', 'mugwort'],
    '강진 고려청자 가마': ['celadon', 'copper'], '무산 쇠 골짜기': ['iron', 'copper'], '단천 마천령': ['silver', 'stone'], '아코 소금밭': ['salt', 'conch'], '은 나르는 길': ['silver', 'copper'], '무안 갯벌': ['salt', 'conch'], '완도 청해진': ['seaweed', 'conch'], '노량 바다': ['seaweed', 'pearl'], '주장 물마을': ['silk', 'tea'], '소흥 물마을': ['silk', 'lotus'], '태호 바위길': ['silk', 'tea'], '송강 들길': ['cotton', 'silk'], '둥근 흙집 마을': ['tea', 'herbs'], '신안강': ['tea', 'lotus'] };
  const RULE = [
    [/눈보라|눈산|눈벌|눈골|얼음|빙|설인/, 'snow'], [/용암|화산|불타는/, 'volcano'], [/굴$|동굴|수정|광산/, 'cave'], [/무덤|고인돌|고분|릉$|옛터|도성 터|신라비|미륵사지/, 'ruin'],
    [/왜군|왜장|왜성|산성|읍성|토성|싸움|선진리|명량|성$|성 |장성|포위/, 'war'], [/앞바다|바다|바닷|뱃길|해금강|물목|포구|섬|갯벌|화진포|소용돌이|초$/, 'sea'], [/모래/, 'sand'],
    [/늪|갈대|나루|강|호수|호$|못|연못|물길|물마을|운하|주산지|폭포|회룡포|소양/, 'wet'], [/숲|솔|대숲|덩굴|사$|절$|서원|단풍|초당|삼나무|신궁|자락|참배길|계곡|골짜기/, 'forest'], [/령$|고개|재$|바위|봉|산|조령|벼랑|고갯길|비탈|돌/, 'mount']
  ];
  const LOOK = ['field', 'forest', 'wet', 'sand', 'mount', 'snow', 'cave', 'mount', 'volcano'], h = s => { let v = 7; for (const c of s) v = (v * 31 + c.charCodeAt(0)) >>> 0; return v; };
  if (ASIA && ASIA.LAND) { Object.assign(SET, ASIA.LAND); Object.assign(SPEC, ASIA.SPEC); }   // 새 마을 길 (asia2.js)
  const guess = m => { if (m.ship && !SET[m.name]) return /운하|요도강|이강|부춘강|삼협|적벽|미산|영거|압록강|남호|동정/.test(m.name) ? 'wet' : 'sea'; if (SET[m.name]) return SET[m.name]; if (m.region === 5) return 'snow'; const r = RULE.find(q => q[0].test(m.name)); return r ? r[1] : LOOK[m.region] || 'field'; };
  /* ---------- 스테이지마다 특성과 몬스터 ---------- */
  const DEF = {}; D.MAPS.forEach(m => { if (m.kind === 'field' && !m.boss) [m.mon, m.mon2].forEach(d => { if (d && d.name && !DEF[d.name]) DEF[d.name] = d; }); });
  const wae = d => !!d && /왜/.test(d.name), STAGE = D.MAPS.filter(m => m.kind === 'field' && m.geo && !m.sid);
  STAGE.forEach(m => { m.tr = guess(m); });
  const nextTo = V => [V.prev, V.next, ...(V.links || []).map(l => l.to)].map(id => BY[id]).filter(m => m && m.kind === 'field');
  STAGE.forEach(m => {
    if (m.boss) return; const T = TR[m.tr], n = h(m.id + m.name), pool = (m.nat && T.alt ? T.alt : T.mon).map(k => DEF[k]).filter(Boolean), at = i => pool[i % pool.length];
    if (!m.kor) { if (wae(m.mon2) && !['war', 'field', 'sea', 'sand'].includes(m.tr)) { m.mon2 = at(n) === m.mon ? at(n + 1) : at(n); m.mix = 3; } return; }   // 큰길의 첫 90곳: 몬스터는 그대로(던전·펫이 함께 씀), 섞여 나오는 왜군만 땅에 맞게
    if (m.ship) return;   // 배 위 = 해적과 바다 요괴
    if (m.nat) { const Y = ASIA.MON[m.nat], y = T[m.nat]; m.mon = Y[y[n % y.length]]; if (m.nat === 'ju') m.dgm = ASIA.MON.cn[T.cn[n % T.cn.length]]; return; }   // 조선과 같은 요괴·동물 두 종류는 아래에서 고르게 나눔
    m.mon = at(n); if (m.tr === 'war') { if (!wae(m.mon2) || m.mon2 === m.mon) m.mon2 = at(n + 1); m.mix = 2; return; }
    if (!['field', 'sea', 'sand'].includes(m.tr) || !wae(m.mon2)) { m.mon2 = at(n + 1 + (n >> 4) % Math.max(1, pool.length - 1)); m.mix = 2; }
  });
  /* 일본·중국의 요괴와 동물 (선생님 12/30 "중국에도 66종이, 일본에도 66종이 나오게. 요괴와 동물은 어디든 있으니까" · "정말 특별한 것 빼고는 다")
   *  MORE = 두 나라에서만 그 땅에 더하는 몬스터. 스테이지마다 그 나라 요괴 하나 + 그 땅에 맞는 두 종류(mon2·mon3)를, 나라마다 지금까지 가장 적게 나온 것부터 넣어 고르게 나눔
   *  건주여진(ju)이 된 곳을 빌려 쓰던 새 던전은 m.dgm(예전 몬스터)을 씀 (world.js fieldMon)
   *  장승 세 종류는 우리나라 마을에만 있던 것이라 두 나라에서는 뺌 (ONLYKR) */
  const DGUSE = new Set(['k162', 'k163', 'k164', 'k218', 'k219', 'k225', 'k226', 'k247', 'k249', 'k250', 'k251', 'k252', 'k284', 'k291', 'k305', 'k306', 'k307', 'k308', 'k309', 'k310', 'k311', 'k313', 'k342', 'k343', 'k346', 'k347', 'k423']);   // newdg.js · cndg.js 의 mob
  const ONLYKR = /장승/, MORE = {
    field: ['구름 슬라임', '벚꽃 정령', '무지개 박쥐', '숲 늑대', '반딧불 정령'], forest: ['하늘 구미호', '벚꽃 정령', '동굴 박쥐', '깃털 그리핀'], wet: ['다리 밑 도깨비', '뿌리 골렘', '물귀신', '반딧불 정령'],
    mount: ['천둥 도깨비', '깃털 그리핀', '모래 늑대', '무지개 박쥐', '구름 슬라임', '바람 정령', '용암 도마뱀'], cave: ['빛 버섯', '보라 구미호', '자수정 용', '동굴 박쥐', '그림자 도깨비', '용암 박쥐', '마그마 골렘'], volcano: ['마그마 골렘', '새끼 용', '어둠 도깨비'],
    war: ['협곡 해골', '불타는 해골', '어둠 도깨비', '그림자 도깨비', '별빛 유령', '천둥 도깨비', '미라 해골', '새끼 용', '진흙 들개', '불꽃 정령'], snow: ['얼음 골렘', '빙하 전갈', '별빛 유령'], sea: ['사막 전갈', '거머리 벌레', '모래 늑대'], sand: ['협곡 해골', '모래 도깨비', '동굴 거미', '불꽃 정령', '용암 도마뱀'], ruin: ['도깨비불', '보라 구미호', '메아리 박쥐']
  };
  ['jp', 'cn', 'ju'].forEach(nat => {
    const L = STAGE.filter(m => m.nat === nat && !m.ship && !m.boss).sort((a, b) => h(a.id + a.name) - h(b.id + b.name)), cnt = {};
    const pool = {}; Object.keys(TR).forEach(k => { pool[k] = [...new Set((k === 'war' ? [] : TR[k].mon).concat(MORE[k] || []))].filter(q => DEF[q] && !ONLYKR.test(q)); });
    const rare = {}; L.forEach(m => pool[m.tr].forEach(q => { rare[q] = (rare[q] || 0) + 1; }));   // 나올 수 있는 땅이 적은 것부터
    const put = (m, not) => { const P = pool[m.tr].filter(q => !not.includes(q)), q = P.reduce((a, b) => ((cnt[b] || 0) - (cnt[a] || 0) || rare[b] - rare[a]) < 0 ? b : a); cnt[q] = (cnt[q] || 0) + 1; return q; };
    // 그 나라에만 나오는 요괴와 동물 (asia.js WILD): 열 곳 가운데 일곱 곳쯤에서 그 나라 요괴 자리에 나옴. 새 던전이 몬스터를 빌려 쓰는 곳(DGUSE)은 그대로
    const wn = {}; L.forEach((m, i) => { const W = i % 10 < 7 && (nat === 'ju' || !DGUSE.has(m.id)) ? ASIA.WILD[nat].filter(q => q.land.includes(m.tr) && !nextTo(m).some(z => z.mon === q)) : []; if (!W.length) return; m.mon = W.reduce((a, b) => ((wn[b.name] || 0) < (wn[a.name] || 0) ? b : a)); wn[m.mon.name] = (wn[m.mon.name] || 0) + 1; });
    ['mon2', 'mon3'].forEach(key => L.forEach(m => { const by = nextTo(m).flatMap(q => [q.mon2, q.mon3]).filter(Boolean).map(d => d.name), own = m.mon2 && key === 'mon3' ? [m.mon2.name] : []; let no = own.concat(by); if (pool[m.tr].every(q => no.includes(q))) no = own; m[key] = DEF[put(m, no)]; m.mix = 3; }));
  });
  /* ---------- 쓰는 곳 ---------- */
  const SIDE = { 광부: 'cave', 대장장이: 'cave', 어부: 'sea', 약초꾼: 'forest', 나무꾼: 'forest', 사냥꾼: 'forest', 농부: 'field', 목동: 'field' };
  // 스테이지의 특성 (샛길은 부모 스테이지와 같고, 숨은 마을로 가는 샛길은 그 마을이 하는 일에 맞춤) · 던전·저승은 없음
  const traitOf = M => { if (!M || M.kind !== 'field') return ''; if (M.tr) return M.tr; if (!M.sid) return ''; const V = KR.VIL.find(v => v.sideOf && M.sid.startsWith(v.sideOf + '-')); return (V && SIDE[V.job]) || (BY['f' + String(M.sid).split('-')[0]] || {}).tr || ''; };
  const matsOf = M => { const T = TR[traitOf(M)]; if (!T) return []; if (SPEC[M.name]) return SPEC[M.name]; const L = M.nat && T.cat === 'herb' ? T.mat.concat('silk') : T.mat, n = h(M.id) % L.length, a = L[n], b = L[(n + 1) % L.length]; return T.cat && catOf(a) !== T.cat ? [b, a] : [a, b]; };   // 첫째는 늘 그 지역의 갈래 (물약 재료 또는 광물)
  const rareOf = M => (TR[traitOf(M)] || {}).rare || '';
  // 마을 둘레: 그 마을과 바로 이어진 스테이지와 그 마을이 가장 가까운 스테이지
  const LOC = {};
  const local = V => { if (LOC[V.id]) return LOC[V.id]; const S = new Set(nextTo(V)); D.MAPS.forEach(m => { if (m.kind === 'field' && traitOf(m) && KR.near(m) === V.id) S.add(m); }); return (LOC[V.id] = [...S]); };
  // 그 마을 사람이 직접 캐거나 만드는 것 (약초꾼·농부 = 물약 재료 · 광부·대장장이 = 광물)
  const JOB = { 약초꾼: 'herb', 농부: 'herb', 광부: 'ore', 대장장이: 'ore' }, RT = {};
  // 시세: kind 'potion' 포션 · 'gear' 장비 → 0.9 (재료가 나는 곳) 또는 1.1 (나지 않는 곳)
  const rate = (V, kind) => { if (!V || V.kind !== 'village') return 1; const R = RT[V.id] || (RT[V.id] = (() => { const L = local(V), has = c => JOB[V.job] === c || L.some(m => TR[traitOf(m)].cat === c); return { potion: has('herb') ? 1 - CUT : 1 + CUT, gear: has('ore') ? 1 - CUT : 1 + CUT }; })()); return R[kind] || 1; };
  window.GoRPGRegion = { TR, CUT, HERB, ORE, catOf, traitOf, matsOf, rareOf, local, rate };
})();
