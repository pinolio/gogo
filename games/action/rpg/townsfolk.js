/* =========================================================
 * skillcom RPG — 마을에서 살아가는 사람들 (선생님 2026-12-29 「일반 NPC를 더 두자 … 각자 삶을 살아가는 NPC로 … 렉이랑 용량문제도」 「다양한 모습으로」)
 *  더해지는 수 CFG.N : 작은 마을 8 · 마을 10 · 큰 도시 20 · 수도 36
 *  어른은 모두 일이 있음 (v531): 장사 · 농사 · 채집 · 사냥 · 고기잡이 · 광산 · 만들기 · 마을 일. 사냥터에는 가까운 마을 채집꾼이 나와 채집 자리를 오감 (gather.js 가 있을 때)
 *  사는 법    : 식구 두세 명이 한 집에 삶. 집을 나와 일터·우물·장터·마당을 길 따라 오가고, 저녁이면 집으로 들어감. 비가 오거나 밤이면 거리에 사람이 줄어듦
 *  사람은 마을과 번호로 셈하는 정해진 우연(life.js hash)이라 서버에 적지 않음. 언제 가도 같은 사람이 같은 집에 삶
 *  렉 막기    : ① 길은 목적지마다 한 번만 셈해 모두 함께 씀 ② 화면 밖은 1초에 5번만 움직이고 그리지 않음 ③ 그림은 작게 한 번 구워 두고 씀 ④ 화면이 느려지면 몇 명은 저절로 집에 들어감
 *  용량      : 사람 그림(img/v79/tf_*.webp)은 그 나라 마을에 들어갔을 때만 받음
 *  life.js 다음, villageui.js 의 engine 이 불러 씀
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, FO = window.GoRPGFolk, LF = window.GoRPGLife, KN = window.GoRPGKin, MK = window.GoRPGMarket, hash = LF.hash, TS = 32, FA = window.GoRPGFolkAct;
  const CFG = { N: { small: 8, mid: 10, big: 20, cap: 36 }, NIGHT: 0.25, RAIN: 0.7, STORM: 0.45, HOME: 0.18, SLOW_MS: 42, SLOW_MIN: 0.4, FAR: 0.2, NAME: 120, CHAT: 7 };
  /* ---------- 하는 일 (선생님 2026-12-29 「어른은 각자 일을 하게 해줘. 장사를 하든 농업을 하든 채집을 하든 사냥을 하든」) ----------
   *  어른은 모두 job 이 있음. name 부르는 이름[조선, 일본, 명나라] · suf 이름 뒤 · mat 좌판 그림 번호 · haul 거두어 나르는 것 · go(마을 일만) 도는 곳 · say · doing 일하면서 하는 말 */
  const JOBS = { trade: '장사', farm: '농사', gather: '채집', hunt: '사냥', fish: '고기잡이', mine: '광산 일', make: '물건 만들기', serve: '마을 일' };
  const ROLE = {
    kid: { name: ['꼬마', '꼬마', '꼬마'], go: ['yard', 'walk', 'walk', 'yard', 'well'], spd: 58, say: ['나 잡아 봐라!', '모험가다! 나도 크면 모험가가 될 거야.', '아까 저쪽에서 고양이를 봤어요.', '엄마가 저녁 전에는 들어오랬어요.', '아버지는 일하러 가셨어요.'] },
    // 장사
    veg: { job: 'trade', mat: 0, name: ['채소 파는', '채소 파는', '채소 파는'], say: ['아침에 뽑은 채소라 아삭아삭해요.', '한 단 사시면 한 줌 더 드려요.'], cry: ['싱싱한 채소 들여가세요!', '무 사려, 배추 사려!'] },
    gran: { job: 'trade', mat: 0, name: ['나물 파는', '나물 파는', '나물 파는'], suf: ' 할머니', say: ['내가 직접 다듬은 나물이라네.', '젊은이, 밥은 먹고 다니는가?', '앉아서 파는 일이라도 해야 하루가 짧지.'], cry: ['나물 좀 들여가시구려.'] },
    sell: { job: 'trade', mat: [6, 1, 6], name: ['떡 파는', '생선 파는', '만두 파는'], say: ['오늘은 장사가 제법 되는구려.', '단골이 많아야 장사가 오래간다오.'], cryN: [['따끈한 떡 사려!', '콩떡 있어요, 팥떡 있어요!'], ['오늘 아침에 잡은 생선이오!', '싱싱한 생선이오!'], ['김이 모락모락 나는 만두요!', '한 판 사면 한 개 더!']] },
    trade: { job: 'trade', mat: [5, 5, 2], name: ['약초 파는', '차 파는', '비단 파는'], say: ['옆 마을에서 떼어 온 물건이라오.', '짐이 가벼우면 주머니도 가볍다오.', '길에 요괴가 있다니 물건 떼러 가기가 겁나오.'], cry: ['구경은 공짜요, 보고 가시오!', '좋은 물건 들어왔소!'] },
    cloth: { job: 'trade', mat: 2, name: ['옷감 파는', '옷감 파는', '옷감 파는'], say: ['이 옷감은 색이 참 곱지요?', '바늘땀이 고와야 옷이 오래가요.'], cry: ['고운 옷감 보고 가세요!'] },
    trip: { job: 'trade', mat: 5, name: ['약 파는', '약 파는', '떠돌이 의원'], say: ['어디 불편한 데는 없으시오?', '이 뿌리를 달여 마시면 기침이 가라앉는다오.'], cry: ['배 아픈 데, 허리 아픈 데 듣는 약이오!'] },
    shoe: { job: 'trade', mat: 4, name: ['짚신 삼는', '짚신 삼는', '짚신 삼는'], suf: ' 어르신', say: ['하루에 세 켤레는 거뜬히 삼는다네.', '먼 길 가려거든 신부터 살펴야지.'], cry: ['발 편한 짚신이라네!'] },
    old: { job: 'trade', mat: [4, 3, 3], name: ['바구니 엮는', '그릇 파는', '그릇 파는'], suf: ' 어르신', say: ['바쁠 것 없네. 천천히 구경하게.', '늙어도 손은 놀리면 안 되지.', '이 마을 일이라면 내게 물어보게.'], cry: ['튼튼한 것으로 골라 가게나.'] },
    cook: { job: 'trade', mat: 6, name: ['국밥 파는', '국수 파는', '국수 파는'], say: ['국물은 밤새 고아야 제맛이지!', '한 그릇 먹으면 힘이 불끈 솟는다오.'], cry: ['뜨끈한 국물이오!', '한 그릇 들고 가시오!'] },
    inn: { job: 'trade', name: ['주막 하는', '찻집 하는', '객잔 하는'], say: ['먼 길 오셨네요. 목 좀 축이고 가세요!', '손님이 많은 날은 발바닥에 불이 나요.'], cry: ['쉬었다 가세요!'] },
    // 농사
    farm: { job: 'farm', haul: 'g8', name: ['농부', '농부', '농부'], say: ['논에 물꼬를 보고 오는 길이라오.', '올해는 새가 어찌나 많은지 허수아비를 셋이나 세웠소.'], doing: ['해 지기 전에 한 이랑만 더 매야지.', '허리 한번 펴고 다시 해야겠소.'] },
    root: { job: 'farm', haul: 'g9', name: ['밭일하는', '밭일하는', '밭일하는'], say: ['무가 팔뚝만 하게 자랐어요.', '흙은 거짓말을 안 해요.'], doing: ['잡초는 돌아서면 또 나요.', '이쪽 이랑은 다 익었네.'] },
    // 채집
    herb: { job: 'gather', haul: 'm:herbs', name: ['약초 캐는', '약초 캐는', '약초 캐는'], suf: ' 할머니', old: 1, say: ['이 풀은 달여 먹으면 기침에 좋아.', '깊은 산에는 귀한 것이 많지. 무서운 것도 많고.'], doing: ['여기 있구나. 뿌리는 조금 남겨 두고.'] },
    pick: { job: 'gather', haul: ['m:mugwort', 'm:bamboo', 'm:tea'], name: ['나물 캐는', '죽순 캐는', '찻잎 따는'], say: ['아침 이슬이 마르기 전이 제일 연해요.', '바구니가 차면 장터에 내다 팔 거예요.'], doing: ['여린 것만 골라 따야지.', '이쪽에 많이 났네!'] },
    wood: { job: 'gather', haul: 'g11', name: ['나무꾼', '나무꾼', '나무꾼'], say: ['겨울이 오기 전에 장작을 넉넉히 해 둬야지.', '산에서 도깨비불을 보고 한달음에 내려왔소.'], doing: ['마른 가지만 줍는 것이라오.'] },
    // 사냥 · 고기잡이 · 광산
    hunter: { job: 'hunt', haul: ['m:feather', 'm:feather', 'm:hide'], name: ['사냥꾼', '사냥꾼', '사냥꾼'], say: ['바람을 안고 다가가야 짐승이 모른다오.', '새끼 밴 짐승은 잡지 않는 것이 약속이오.', '오늘은 산에서 요괴 발자국을 봤소.'], doing: ['활줄을 손봐 두어야 내일 또 나가지.'] },
    fish: { job: 'fish', haul: 'g10', name: ['어부', '어부', '어부'], say: ['어제 놓친 놈은 팔뚝만 했다오.', '물때를 알아야 그물이 묵직해지지.'], doing: ['쉿, 고기가 놀라겠소.', '입질이 온다!'] },
    miner: { job: 'mine', haul: 'm:iron', name: ['광부', '광부', '광부'], say: ['곡괭이 소리가 맑으면 좋은 돌이 있다는 뜻이지.', '굴에는 꼭 둘이 함께 들어간다오.'], doing: ['쓸 만한 돌만 골라 대장간에 넘긴다오.'] },
    // 물건 만들기
    craft: { job: 'make', at: 'forge', haul: ['g3', 'g11', 'g11'], name: ['도공', '목수', '목수'], say: ['손으로 하는 일은 서두르면 꼭 탈이 난다오.', '좋은 물건은 십 년을 쓰지.'], doing: ['주문이 밀려 쉴 틈이 없구려.', '한 번 더 다듬어야겠소.'] },
    mom: { job: 'make', at: 'front', haul: 'm:cloth', name: ['길쌈하는', '길쌈하는', '길쌈하는'], say: ['쉿, 이제 막 잠들었어요.', '베 한 필을 짜려면 꼬박 며칠이 걸려요.'], doing: ['실이 고르면 베도 고와진답니다.'] },
    // 마을 일
    water: { job: 'serve', name: ['물 나르는', '물 나르는', '물 나르는'], go: ['well', 'shop', 'well', 'front'], say: ['이 물동이가 보기보다 무겁답니다.', '집집마다 물을 대 주고 삯을 받아요.'] },
    wash: { job: 'serve', name: ['빨래 맡은', '빨래 맡은', '빨래 맡은'], go: ['water', 'front', 'well', 'front'], act: 1, say: ['볕이 좋으면 이불까지 널어야지요.', '빨래터에 가면 온 마을 소식을 다 들어요.'] },
    maid: { job: 'serve', name: ['심부름하는', '심부름하는', '심부름하는'], go: ['shop', 'front', 'shop', 'yard'], say: ['이 보따리를 옆집에 전해 드려야 해요.', '심부름값을 모아 새 옷을 살 거예요.'] },
    book: { job: 'serve', name: ['글 가르치는', '글 가르치는', '글 가르치는'], go: ['school', 'school', 'yard'], say: ['하루라도 읽지 않으면 글이 도망간다오.', '오늘은 아이들에게 천자문을 가르쳤소.'] },
    clerk: { job: 'serve', name: ['서리', '서기', '서리'], go: ['school', 'gate', 'shop', 'yard'], say: ['장부가 한 줄이라도 틀리면 큰일이라오.', '오늘 장터에 들어온 물건을 적는 중이오.'] },
    monk: { job: 'serve', only: 1, name: ['탁발 스님', '탁발 스님', '탁발 스님'], go: ['front', 'walk', 'front', 'gate'], say: ['평안하십시오.', '급한 마음을 내려놓으면 길이 보입니다.'] },
    song: { job: 'serve', name: ['풍물 치는', '비파 타는', '얼후 켜는'], go: ['yard', 'yard', 'shop'], act: 1, say: ['장이 서는 날에는 풍악이 빠질 수 없지요.', '박수 소리가 밥보다 좋다오.'], cryN: [['덩더쿵 덩더쿵!', '얼씨구 좋다!'], ['한 곡 듣고 가시오!'], ['한 곡 듣고 가시오!']] }
  };
  // 일마다 하루의 차례 [곳, 하는 짓, 짧게(초), 길게(초), 끝나면 1 = 거둔 것을 듦]. 밭이나 물가가 없는 마을은 성문 밖으로 다녀옴
  const RUN = {
    farm: [['field', 'hoe', 40, 80, 1], ['shop', 'drop', 5, 9]], gather: [['green', 'pick', 22, 40], ['green', 'pick', 22, 40, 1], ['shop', 'drop', 5, 9]],
    hunt: [['out', 'away', 35, 80, 1], ['shop', 'drop', 5, 9], ['yard', 'mend', 14, 26]], fish: [['water', 'fish', 40, 80, 1], ['shop', 'drop', 5, 9]],
    mine: [['out', 'away', 35, 80, 1], ['forge', 'drop', 12, 24]], trade: [['stall', 'sell', 90, 200]]
  };
  const NEED = ['trade', 'farm', 'gather', 'hunt'];   // 어느 마을에나 있는 일
  /* ---------- 모습: [그림, 성별, 하는 일, 옷 색을 바꿀 곳[색상 시작, 끝, 진하기, 위에서부터]] ---------- */
  const ART = [[
    ['tf_kr0', 1, 'water', [205, 255, 0.25]], ['tf_kr1', 1, 'gran', [5, 26, 0.32, 0.62]], ['tf_kr2', 0, 'farm'], ['tf_kr3', 1, 'kid', [345, 12, 0.55, 0.45]], ['tf_kr4', 0, 'kid', [195, 230, 0.35, 0.45]], ['tf_kr5', 0, 'book'],
    ['tf_kr6', 1, 'veg', [200, 250, 0.18, 0.5]], ['tf_kr7', 0, 'fish'], ['tf_kr8', 0, 'old', [180, 220, 0.1, 0.4]], ['tf_kr9', 1, 'wash', [10, 34, 0.5, 0.66]], ['tf_kr10', 0, 'sell'], ['tf_kr11', 0, 'craft'],
    ['tf_kr12', 1, 'mom', [190, 225, 0.25, 0.4]], ['tf_kr13', 0, 'wood'], ['tf_kr14', 1, 'inn', [14, 32, 0.55, 0.35]], ['tf_kr15', 0, 'kid', [80, 130, 0.15, 0.4]], ['tf_kr16', 1, 'kid', [34, 52, 0.4, 0.55]], ['tf_kr17', 0, 'monk'],
    ['tf_kr18', 1, 'root', [45, 75, 0.25, 0.35]], ['tf_kr19', 0, 'song'], ['tf_kr20', 0, 'cook'], ['tf_kr21', 0, 'clerk', [200, 235, 0.3, 0.35]], ['tf_kr22', 1, 'herb'], ['tf_kr23', 1, 'maid', [150, 185, 0.3, 0.5]],
    ['tf_kr24', 0, 'hunter'], ['tf_kr25', 1, 'pick', [48, 85, 0.3, 0.35]], ['tf_kr26', 0, 'miner'], ['tf_kr27', 0, 'shoe']
  ], [
    ['tf_jp0', 1, 'water', [200, 235, 0.3]], ['tf_jp1', 1, 'gran'], ['tf_jp2', 0, 'farm', [200, 240, 0.25]], ['tf_jp3', 1, 'kid', [12, 34, 0.6, 0.42]], ['tf_jp4', 0, 'kid', [80, 150, 0.2, 0.4]], ['tf_jp5', 0, 'trade'],
    ['tf_jp6', 0, 'sell', [195, 235, 0.3, 0.35]], ['tf_jp7', 0, 'craft', [80, 150, 0.15, 0.35]], ['tf_jp8', 0, 'old', [195, 240, 0.08, 0.4]], ['tf_jp9', 1, 'cloth', [0, 16, 0.5, 0.42]], ['tf_jp10', 0, 'trade', [180, 215, 0.35, 0.4]], ['tf_jp11', 0, 'trip'],
    ['tf_jp12', 1, 'mom', [195, 225, 0.25, 0.35]], ['tf_jp13', 0, 'wood'], ['tf_jp14', 1, 'inn', [12, 30, 0.55, 0.38]], ['tf_jp15', 0, 'kid', [85, 140, 0.2, 0.45]], ['tf_jp16', 1, 'kid', [36, 52, 0.45, 0.5]], ['tf_jp17', 0, 'monk'],
    ['tf_jp19', 0, 'song'], ['tf_jp20', 0, 'cook'], ['tf_jp21', 0, 'clerk', [205, 240, 0.25, 0.3]], ['tf_jp22', 1, 'herb'], ['tf_jp23', 1, 'maid', [165, 195, 0.25, 0.3]],
    ['tf_jp24', 0, 'hunter'], ['tf_jp25', 0, 'fish', [205, 235, 0.3, 0.3]], ['tf_jp26', 0, 'miner'], ['tf_jp27', 1, 'pick', [85, 140, 0.25, 0.35]]
  ], [
    ['tf_cn0', 1, 'water', [130, 175, 0.25, 0.3]], ['tf_cn1', 1, 'gran', [205, 235, 0.3]], ['tf_cn2', 0, 'farm'], ['tf_cn3', 1, 'kid', [350, 14, 0.6, 0.5]], ['tf_cn4', 0, 'kid', [195, 225, 0.2, 0.4]], ['tf_cn5', 0, 'book', [195, 225, 0.3, 0.35]],
    ['tf_cn6', 0, 'sell'], ['tf_cn7', 0, 'craft', [58, 90, 0.2, 0.35]], ['tf_cn8', 0, 'old', [120, 175, 0.15, 0.35]], ['tf_cn9', 1, 'cloth', [2, 18, 0.55, 0.4]], ['tf_cn10', 0, 'trade', [175, 205, 0.35, 0.35]], ['tf_cn11', 0, 'trip'],
    ['tf_cn12', 1, 'mom', [195, 225, 0.2, 0.42]], ['tf_cn13', 0, 'wood'], ['tf_cn14', 1, 'inn', [12, 30, 0.6, 0.38]], ['tf_cn15', 0, 'kid', [90, 160, 0.2, 0.42]], ['tf_cn16', 1, 'kid', [36, 52, 0.4, 0.5]], ['tf_cn17', 0, 'monk'],
    ['tf_cn18', 1, 'root', [200, 235, 0.3, 0.35]], ['tf_cn19', 0, 'song', [165, 200, 0.3, 0.35]], ['tf_cn20', 0, 'cook'], ['tf_cn21', 0, 'clerk', [200, 230, 0.35, 0.38]], ['tf_cn22', 1, 'herb'], ['tf_cn23', 1, 'maid', [125, 170, 0.3, 0.45]],
    ['tf_cn24', 0, 'hunter'], ['tf_cn25', 0, 'fish'], ['tf_cn26', 1, 'pick', [80, 130, 0.2, 0.35]], ['tf_cn27', 0, 'miner']
  ]];
  ART[3] = ART[2].filter(a => a[2] !== 'monk');   // 건주여진 (12/30): 걷는 사람 그림은 요동의 이웃인 명나라 사람 그림을 함께 씀
  // 건주여진에서 달리 부르는 일 [이름, 좌판, 나르는 것, 외치는 말] · 없으면 명나라 것과 같음
  const JU = { trade: { name: '모피 파는', cry: ['담비 가죽이오! 겨울이 따뜻해지오!', '인삼 보고 가시오!'] }, trip: { name: '떠돌이 의원' }, cook: { name: '양고기 국 파는' }, inn: { name: '젖차 집 하는' }, pick: { name: '버섯 따는', haul: 'm:mush' }, clerk: { name: '글 맡은 박시' }, song: { name: '호금 켜는' }, sell: { name: '떡 파는', cry: ['수수떡이오! 꿀 찍어 드시오!', '따끈한 떡이 왔소!'] } };
  const at3 = (role, k, x, nat) => (nat === 3 && JU[role] && JU[role][k] != null ? JU[role][k] : Array.isArray(x) ? x[Math.min(nat, 2)] : x);
  // 옷 색: [색상, 진하기 곱, 밝기 곱]. 첫째는 그림 그대로
  const DYE = [null, [212, 0.9, 0.95], [355, 0.95, 0.95], [140, 0.6, 0.85], [32, 0.75, 0.85], [178, 0.7, 0.85], [48, 0.85, 1.12], [222, 0.45, 0.62], [15, 0.9, 1]];
  const PAIR = [['요즘 물건 값이 어떻습디까?', '어제보다는 조금 내렸다오.'], ['밤에 요괴 우는 소리 들었소?', '들었지. 문을 꼭 걸고 잤다오.'], ['아이가 벌써 저리 컸네!', '밥을 두 그릇씩 먹는답니다.'], ['저녁에 우리 집에 들르시오.', '좋지! 나물이라도 들고 가리다.'], ['이장님이 요즘 바쁘시더군.', '마을 일이 어디 하나둘이겠소.'], ['상단 마차가 언제 온답디까?', '길만 안전하면 곧 온다 했소.'], ['허리는 좀 어떠시오?', '약방 약을 먹고 한결 낫다오.'], ['저 사람은 처음 보는 얼굴인데.', '모험가라 하더이다. 요괴를 잡는다던데.']];
  // 손님과 장수 (1/1): [손님, 장수]
  const BUY = [['이것은 얼마요?', '싸게 드리리다. 만져 보고 고르시오.'], ['어제 산 것이 참 좋더이다.', '아이고, 고맙소! 덤을 얹어 드리리다.'], ['조금만 깎아 주시오.', '허허, 남는 것이 없소만 단골이니 그리합시다.'], ['제일 좋은 것으로 하나 주시오.', '눈이 밝으시구려. 이것이 으뜸이오.'], ['오늘 들어온 물건이오?', '그럼요, 오늘 아침에 들여온 것이라오.']], KBUY = [['아저씨, 저도 하나 주세요!', '옛다, 조심해서 들고 가거라.'], ['엄마 심부름 왔어요!', '기특하구나. 하나 더 넣어 주마.']];
  const TAG = ['잡았다! 이제 네가 술래야!', '나 잡아 봐라!', '아이고, 숨차!', '이번에는 내가 이길 거야!'], HI = ['평안하시오!', '어서 오시오!', '좋은 날이구려.', '또 뵙는구려!'], CU = { 0: 'g9', 1: 'g10', 2: 'm:cloth', 3: 'g3', 4: 'g11', 5: 'm:herbs', 6: 'm:mush' };
  const HUN = [['쌀독이 비어 걱정이라오.', '이웃 마을로 가야 하나 고민이오.'], ['요즘은 죽으로 끼니를 때운다오.'], [], ['올해는 창고가 그득하니 마음이 놓이는구려.']], WET = ['비가 오니 얼른 들어가야겠소.', '처마 밑에서 잠깐 비를 피할까.'], DUSK = ['해가 지네. 이제 집에 가야지.', '저녁 짓는 냄새가 나는구려.'], NITE = ['밤공기가 차구려.', '잠이 안 와서 잠깐 나왔다오.'];
  const sizeOf = V => (FO.CAPITAL[V.name] ? 'cap' : V.big ? 'big' : V.small ? 'small' : 'mid');

  /* ---------- 정해진 사람들 ---------- */
  function people(V, n) {
    const vn = VL.VN[V.id] || 0, nat = FO.natOf(V), A = ART[nat], out = [], h = (i, k) => hash(vn * 977 + i * 13 + 5, 600 + k), len = A.length; if (!len) return out;
    const s0 = Math.floor(h(0, 9) * len), used = {}, cnt = {}, st = [7, 5, 11, 13].find(k => len % k) || 1, ord = Array.from({ length: len }, (_, i) => A[(s0 + i * st) % len]), jobOf = a => ROLE[a[2]].job;   // 건너뛰며 고르면 모두 한 번씩 나온 뒤에야 같은 모습이 다시 나옴
    // 먼저 장사 · 농사 · 채집 · 사냥을 한 사람씩, 물고기가 많은 고을은 어부도. 아이는 다섯에 하나쯤
    const F = FO.FOOD[V.id] || [1, 0, 0], need = NEED.concat(F[1] > 0.25 ? ['fish'] : []), pick = need.map(j => ord.find(a => jobOf(a) === j)).filter(Boolean), rest = ord.filter(a => !pick.includes(a)), L0 = pick.concat(rest), L = []; let kids = 0;
    for (let i = 0; L.length < n && i < n * 4; i++) { const a = i < len ? L0[i] : ord[i % len]; if (!ROLE[a[2]].job) { if (kids >= Math.max(1, Math.round(n * 0.2))) continue; kids++; } L.push(a); }
    L.forEach(([img, sex, role, dye], i) => {
      const NL = LF.NM[nat][sex], R = ROLE[role]; let nm = NL[Math.floor(h(i, 1) * NL.length)]; for (let k = 1; used[nm] && k < NL.length; k++) nm = NL[(NL.indexOf(nm) + 1) % NL.length]; used[nm] = 1;
      const seen = cnt[img] = (cnt[img] || 0) + 1, age = !R.job ? 6 + Math.floor(h(i, 2) * 6) : R.suf || R.old ? 62 + Math.floor(h(i, 2) * 20) : 18 + Math.floor(h(i, 2) * 36);
      out.push({ i, img, sex, role, R, nat, age, job: R.job || '', mat: at3(role, 'mat', R.mat, nat), haul: at3(role, 'haul', R.haul, nat), cry: nat === 3 && JU[role] && JU[role].cry || (R.cryN ? R.cryN[Math.min(nat, 2)] : R.cry), name: R.only ? at3(role, 'name', R.name, nat) : `${at3(role, 'name', R.name, nat)} ${nm}${R.suf || ''}`, trait: LF.TR[Math.floor(h(i, 3) * LF.TR.length)], dye: dye && seen > 1 ? 1 + (Math.floor(h(i, 4) * 3) + (seen - 1) * 3) % (DYE.length - 1) : 0, zone: dye, size: 0.95 + h(i, 5) * 0.1, home: Math.floor(i / 2.5) });
    });
    return out;
  }

  /* ---------- 그림 굽기: 두 배 크기로 한 번. 같은 모습은 함께 씀 ---------- */
  let BAKE = new Map();
  function bake(P, p, now) {
    const im = P(p.img); if (!im) return null; const key = p.img + '|' + p.dye; let b = BAKE.get(key); if (b) return b; if (now === bake.t) return null; bake.t = now;   // 한 화면에 한 장씩만
    const h = Math.round(im.naturalHeight * 64 / 170), w = Math.round(im.naturalWidth * 64 / 170), cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, w * 2, h * 2);
    if (p.dye && p.zone) dyeOn(c, w * 2, h * 2, p.zone, DYE[p.dye]); b = { cv, w, h }; if (BAKE.size > 150) BAKE = new Map(); BAKE.set(key, b); return b;
  }
  /* ---------- 걷는 그림 (선생님 12/29 「사진 하나가 옆으로 이동하는 느낌」, 12/31 「이미지 하나가 흘러가는 느낌이야. 진짜 걷는 모습으로」)
   *  img/real/tk_*.webp = 가로 24칸 [옆 8 · 뒤 8 · 앞 8]. 두 걸음(왼발, 오른발)이 여덟 장면. 옆 그림은 모두 오른쪽을 봄
   *  발이 땅에서 미끄러지지 않게 걸어간 거리로 장면을 고름: LEN = 두 걸음에 나아가는 거리(점, 어른 키 64)
   *  만드는 법 = gogo-work 작업도구/걷는모습_v581 (다리를 떼어 엉덩이 · 무릎 · 발목으로 움직임) */
  const TWH = 136, FOOT = 150, OLDW = new Set(['npc_vil1', 'npc_vil2', 'npc_vil3', 'npc_vil4', 'npc_jp1', 'npc_jp2', 'npc_jp3', 'npc_jp4', 'npc_cn1', 'npc_cn2', 'npc_cn3', 'npc_cn4', 'npc_ju2', 'npc_guard', 'jo_bow', 'jo_militia', 'jo_monk', 'jo_spear', 'jo_doctor', 'jo_porter', 'sg_ninja']);
  const LEN = {}; 'cn0:40 cn1:28 cn10:40 cn11:39 cn12:41 cn13:42 cn14:42 cn15:36 cn16:33 cn17:39 cn18:39 cn19:41 cn2:39 cn20:40 cn21:39 cn22:35 cn23:37 cn24:41 cn25:41 cn26:38 cn27:42 cn3:32 cn4:30 cn5:35 cn6:39 cn7:37 cn8:41 cn9:35 jo_bow:44 jo_doctor:45 jo_militia:44 jo_monk:45 jo_porter:42 jo_spear:45 jp0:36 jp1:28 jp10:44 jp11:41 jp12:36 jp13:42 jp14:36 jp15:30 jp16:36 jp17:42 jp19:43 jp2:35 jp20:50 jp21:44 jp22:38 jp23:39 jp24:43 jp25:39 jp26:39 jp27:37 jp3:31 jp4:34 jp5:42 jp6:41 jp7:41 jp8:44 jp9:42 kr0:39 kr1:28 kr10:36 kr11:38 kr12:43 kr13:41 kr14:43 kr15:41 kr16:34 kr17:40 kr18:41 kr19:40 kr2:37 kr20:37 kr21:33 kr22:27 kr23:38 kr24:40 kr25:39 kr26:39 kr27:38 kr3:34 kr4:30 kr5:40 kr6:40 kr7:38 kr8:37 kr9:34 npc_cn1:37 npc_cn2:42 npc_cn3:36 npc_cn4:37 npc_guard:38 npc_jp1:43 npc_jp2:41 npc_jp3:34 npc_jp4:37 npc_ju2:44 npc_vil1:43 npc_vil2:44 npc_vil3:45 npc_vil4:44 sg_ninja:50'.split(' ').forEach(t => { const [n, v] = t.split(':'); LEN[n] = +v; });
  const walkName = n => (/^tf_/.test(n) ? 'tk_' + n.slice(3) : OLDW.has(n) ? 'tk_' + n : null), DIR = { s: 0, u: 8, d: 16 };
  const walkCell = (img, dir, dist) => (DIR[dir] || 0) + (Math.floor(dist / (LEN[walkName(img).slice(3)] || 38) * 8) & 7);
  const WB = new Map();   // 옷 색을 바꾼 걷는 그림: 보는 쪽마다 따로 굽고, 오래 안 쓴 것부터 버림 (휴대폰 메모리)
  function walkArt(P, p, dir, now) {   // [그림, 첫 칸 자리, 칸 폭]
    const im = P(walkName(p.img)); if (!im) return null; const w = im.naturalWidth / 24, at = DIR[dir]; if (!p.dye || !p.zone) return [im, 0, w];
    const key = p.img + '|' + p.dye + dir; let b = WB.get(key); if (b) { WB.delete(key); WB.set(key, b); return b; } if (now === bake.t) return null; bake.t = now;
    const cv = document.createElement('canvas'), h = im.naturalHeight; cv.width = w * 8; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, at * w, 0, w * 8, h, 0, 0, w * 8, h);
    dyeOn(c, w * 8, h, p.zone, DYE[p.dye]); b = [cv, at, w]; if (WB.size >= 48) WB.delete(WB.keys().next().value); WB.set(key, b); return b;
  }
  function drawWalk(c, art, img, dir, dist, face, x, y, z) {   // 발끝이 (x, y) · z = 그림 한 점의 크기
    const [im, at, w] = art, h = im.naturalHeight || im.height, i = walkCell(img, dir, dist) - at; c.save(); c.translate(x, y); if (dir === 's' && face < 0) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'medium'; c.drawImage(im, i * w, 0, w, h, -w * z / 2, -FOOT * z, w * z, h * z); c.restore();
  }
  // 움직인 자리로 걸은 거리와 보는 쪽을 셈함 (병사 · 포졸 · 보부상처럼 여기서 움직이지 않는 사람)
  function gait(n) {
    let g = n.gait; const dx = g ? n.x - g.x : 0, dy = g ? n.y - g.y : 0, m = Math.abs(dx) + Math.abs(dy); if (!g || m > 80) g = n.gait = { x: n.x, y: n.y, d: 0, vx: 0, vy: 0, dir: 's' }; else if (m > 0.01) {
      g.x = n.x; g.y = n.y; g.d += Math.hypot(dx, dy); g.vx = g.vx * 0.85 + dx * 0.15; g.vy = g.vy * 0.85 + dy * 0.15; const a = Math.abs(g.vx), b = Math.abs(g.vy) * 0.55; if (g.dir === 's' ? a < b * 0.85 : a > b * 1.15) g.dir = g.dir === 's' ? (g.vy < 0 ? 'u' : 'd') : 's'; else if (g.dir !== 's') g.dir = g.vy < 0 ? 'u' : 'd';
    } return g;
  }
  function dyeOn(c, w, h, Z, D) {   // 옷 자리(색상 Z[0]~Z[1], 진하기 Z[2] 넘는 곳, 키의 Z[3] 아래)만 다른 색으로
    let I; try { I = c.getImageData(0, 0, w, h); } catch (e) { return; } const d = I.data, y0 = Math.floor((Z[3] || 0) * h) * w * 4;
    for (let i = y0; i < d.length; i += 4) {
      if (!d[i + 3]) continue; const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), q = mx - mn, s = mx ? q / mx : 0; if (s < Z[2] || mx < 30 || !q) continue;
      const hu = ((mx === r ? (g - b) / q : mx === g ? 2 + (b - r) / q : 4 + (r - g) / q) * 60 + 360) % 360; if (Z[0] <= Z[1] ? hu < Z[0] || hu > Z[1] : hu < Z[0] && hu > Z[1]) continue;
      const S = Math.min(1, s * D[1]), v = Math.min(255, mx * D[2]), H = D[0] / 60, k = n => { const t = (n + H) % 6; return v * (1 - S * Math.max(0, Math.min(1, t, 4 - t))); }; d[i] = k(5); d[i + 1] = k(3); d[i + 2] = k(1);
    }
    c.putImageData(I, 0, 0);
  }

  function engine(X) {   // X = villageui.js 가 받은 것 + { wxAt, img }
    const { G } = X; let T = null, chat = null, sayAt = 0, last = 0, fr = 0, ema = 16, slowT = 0;
    const on = () => X.set().folk !== false, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
    /* ---------- 마을 살피기: 걸어서 닿는 칸 · 집 · 가는 곳 ---------- */
    function survey(map, V) {
      const w = map.w, h = map.h, ok = new Uint8Array(w * h), q = [], s = map.startL || { x: G.px, y: G.py }, free = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && !X.solid(map, (x + 0.5) * TS, (y + 0.5) * TS);
      const seed = (px, py) => { const x = Math.floor(px / TS), y = Math.floor((py - 4) / TS); if (free(x, y) && !ok[y * w + x]) { ok[y * w + x] = 1; q.push(y * w + x); } }; seed(s.x, s.y); if (!q.length) seed(G.px, G.py);
      for (let i = 0; i < q.length; i++) { const a = q[i], x = a % w, y = (a - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = (y + dy) * w + x + dx; if (!ok[b] && free(x + dx, y + dy)) { ok[b] = 1; q.push(b); } } }
      const S = { w, h, ok, spots: {}, homes: [], f: new Map() }, near = (x, y, r) => { let best = -1, bd = 1e9; for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i > 0 && j > 0 && i < w && j < h && ok[j * w + i]) { const d = (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2; if (d < bd) { bd = d; best = j * w + i; } } return best; };
      S.near = near; const add = (k, x, y, r) => { const c = near(x, y, r || 3), L = S.spots[k] = S.spots[k] || []; if (c >= 0 && !L.includes(c)) L.push(c); };
      (map.props || []).forEach(p => { const x = p.x + p.fw / 2, y = p.y + p.fh; if (p.house) { const c = near(x, y + 0.4, 2); if (c >= 0 && !S.homes.includes(c)) S.homes.push(c); } else if (/well|pool|pond/.test(p.n)) add('well', x, y + 0.6); else if (p.stall) add('shop', x, y + 0.8); else if (/pavil|temple|school/.test(p.n)) add('yard', x, y + 1); });
      (map.buildings || []).forEach(b => { if (!b.door) return; const x = b.door.x + 0.5; if (b.type === 'school') add('school', x - 3, b.door.y + 2.5); else add('shop', x + 2.5, b.door.y + 2.5); });
      G.npcs.forEach(n => { if (n.stall || n.shopNpc || n.gearNpc || n.key === 'station') add('shop', n.x / TS + 2, n.y / TS + 1.2); if (n.key === 'forge') add('forge', n.x / TS + 1.5, n.y / TS + 1); });
      (map.plazas || []).forEach(p => { add('yard', p.x - 2, p.y + 1); add('yard', p.x + 2, p.y - 1); }); if (map.fxAt) add('yard', map.fxAt[0] + 2, map.fxAt[1] + 1);
      (map.fields || []).forEach(f => { const a = Array.isArray(f) ? f : [f.x, f.y, f.w || f.fw, f.h || f.fh]; add('field', a[0] + (a[2] || 2) / 2, a[1] + (a[3] || 2) / 2, 4); });
      (map.gates || []).forEach(g => { const m = (g.a0 + g.a1 + 1) / 2, [x, y, ix, iy] = g.side === 'l' ? [1.5, m, 5, m] : g.side === 'r' ? [w - 1.5, m, w - 5, m] : g.side === 'u' ? [m, 1.5, m, 5] : [m, h - 1.5, m, h - 5]; add('out', x, y); add('gate', ix, iy); });
      const wet = [], road = []; for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const c = y * w + x; if (!ok[c]) continue; if (map.at(x, y) === 1) road.push(c); if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const t = map.at(x + a, y + b); return t === 4; })) wet.push(c);   // 물 칸은 4 (3 은 바위라 어부가 바위 앞에 서 있던 것을 1/1 고침)
        }
      const spread = (k, L, n, gap) => { const O = S.spots[k] = S.spots[k] || []; for (let i = 0, z = 0; O.length < n && i < 200 && L.length; i++) { z = Math.floor(hash(VL.VN[V.id] || 0, 7000 + i) * L.length); const c = L[z]; if (O.every(o => Math.abs(o % w - c % w) + Math.abs(Math.floor(o / w) - Math.floor(c / w)) > gap)) O.push(c); } };
      spread('water', wet, 5, 6); { const g = []; for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) { const c = y * w + x; if (ok[c] && map.at(x, y) !== 1 && [1, -1, w, -w].every(d => ok[c + d]) && !(S.spots.yard || []).some(o => Math.abs(o % w - x) + Math.abs(Math.floor(o / w) - y) < 5)) g.push(c); } spread('green', g, w > 100 ? 12 : 6, w > 100 ? 12 : 7); } spread('walk', road.length ? road : q, w > 100 ? 10 : 6, w > 100 ? 18 : 10); if (S.homes.length < 2) { S.homes.push(...(S.spots.out || [])); } if (!S.homes.length) S.homes.push(q[0]); S.spots.front = S.homes.slice(0, 40); return S;
    }
    // 목적지까지 걸음 수 (큰길이 싸서 사람들이 길로 다님). 목적지마다 한 번만 셈함
    function field(S, map, c) {
      let F = S.f.get(c); if (F) return F; if (S.t === fr) return null; S.t = fr; F = new Uint16Array(S.w * S.h).fill(65535); const B = [[c]]; F[c] = 0; const w = S.w;
      for (let d = 0; d < B.length; d++) { const L = B[d]; if (!L) continue; for (const a of L) { if (F[a] !== d) continue; for (const b of [a + 1, a - 1, a + w, a - w]) { if (!S.ok[b]) continue; const e = d + (map.at(b % w, Math.floor(b / w)) === 1 ? 2 : 3); if (e < F[b]) { F[b] = e; (B[e] = B[e] || []).push(b); } } } } S.f.set(c, F); return F;
    }
    /* ---------- 마을에 들어올 때 ---------- */
    function enter(map, V) {
      if (on() && T && T.map === map && Date.now() - T.at < 9e5) { T.L.forEach(n => { n.say = null; if (n.st !== 'in') G.npcs.push(n); }); return; }   // 집 안에 들어갔다 나왔을 때는 하던 일을 이어서
      T = null; if (!on()) return; const L = people(V, window.GoRPGAlive ? window.GoRPGAlive.crowd(V, CFG.N[sizeOf(V)]) : CFG.N[sizeOf(V)]); if (!L.length) return; const S = survey(map, V); T = { map, V, S, L: [], at: Date.now(), cap: Math.ceil(L.length * (1 - (X.hurt ? X.hurt(V) : 0))), hun: 2, kin: KN.of(V, L) }; memo(); try { const s = MK.state(V).s; if (s && s.pop) T.hun = FO.moodOf(s); } catch (e) { /* 아직 장부가 없으면 보통 */ }
      const road = [...S.ok.keys()].filter(c => S.ok[c] && map.at(c % S.w, Math.floor(c / S.w)) === 1), still = G.npcs.slice();
      L.forEach(p => {
        const n = make(p, S); T.L.push(n); if (p.i < T.cap && Math.random() < share(V, 1)) {   // 하던 일의 중간에서 시작
          G.npcs.push(n); if (p.job === 'trade') n.stall = stallFor(n); plan(n); if (n.k === 'out' || n.k === 'home') plan(n, 1); const c = p.job === 'trade' || Math.random() < 0.55 || !road.length ? (n.cell >= 0 ? n.cell : own(n, n.goal)) : pick(road); put(n, c); if (c === n.cell) { arrive(n); n.t *= Math.random(); } else if (still.some(o => Math.hypot(o.x - n.x, o.y - n.y) < 40)) put(n, own(n, n.goal));
        }
      });
    }
    /* ---------- 사냥터의 채집꾼 (선생님 12/29 「기존 NPC들 중 채집하는 사람도 있게 해줘」) ----------
     *  가까운 마을의 약초꾼 · 나무꾼 · 광부 · 사냥꾼이 채집 자리(gather.js 의 nodes)를 오가며 캠. 자리는 줄지 않음 = 모험가 몫 그대로. 밤에는 마을로 돌아감 */
    const WILD = { herb: ['herb', 'pick'], wood: ['wood'], ore: ['miner'], hunt: ['hunter'] }, WPOP = { herb: 'm:herbs', wood: 'g11', ore: 'm:iron', hunt: 'm:hide' }; let wMap = null, wN = 0, wT = 0;
    function wild(dt) {
      const map = G.map; if (map !== wMap) { wMap = map; wN = 0; wT = 0; } if (wN > 12 || !map || !map.M || map.M.kind !== 'field' || G.room || !on() || !window.GoRPGGather || (wT += dt) < 1) return; wT = 0; wN++;
      const d = LF.inDay(Date.now()), N = (window.GoRPGGather.nodes() || []).filter(o => WILD[o.k]); if (!N.length) return; wN = 99; if (d >= 4 && d < 5.7) return;
      const V = VL.BY[X.town ? X.town(map.M) : '']; if (!V) return; const S = survey(map, V), pool = people(V, CFG.N.cap), ks = [...new Set(N.map(o => o.k))], L = []; S.nodes = []; N.forEach(o => { const c = S.near(o.x / TS, o.y / TS, 3); if (c >= 0) S.nodes.push({ c, k: o.k, x: o.x, o }); }); if (!S.nodes.length) return;
      T = { map, V, S, L: [], at: Date.now(), cap: 9, hun: 2, wild: 1 }; try { const s = MK.state(V).s; if (s && s.pop) T.hun = FO.moodOf(s); } catch (e) { /* 보통 */ }
      for (const k of ks) { const p = pool.find(p => WILD[k].includes(p.role) && !L.includes(p)); if (p && S.nodes.some(o => o.k === k) && L.length < 3) { L.push(p); const n = make(p, S, p.i); n.wild = k; n.def.color = '#FFE45C'; T.L.push(n); G.npcs.push(n); plan(n); put(n, n.cell); arrive(n); n.t *= Math.random(); } }
    }
    function make(p, S) { return { key: 'tf' + p.i, life: true, p, def: { name: p.name, img: p.img, h: 64, color: '#BFF7D0', lines: p.R.say }, x: 0, y: 0, face: p.i % 2 ? -1 : 1, ph: p.i * 1.7, walk: 0, home: S.homes[p.home % S.homes.length], ox: hash(p.i, 41) * 14 - 7, oy: hash(p.i, 42) * 8 - 4, spd: (p.R.spd || (p.age > 60 ? 21 : 30)) * (0.9 + hash(p.i, 43) * 0.25), acc: 0, st: 'in', t: rnd(4, 40), s: Math.floor(Math.random() * 9) }; }
    // 지금 거리에 나와 있을 몫: 밤·날씨
    function share(V, first) { if (!first && X.alarm && X.alarm(V)) return 0.1; const w = X.wxAt(V), d = LF.inDay(Date.now()); return Math.min(d >= 4 && d < 5.7 ? CFG.NIGHT : 1 - CFG.HOME, w === 'h' ? CFG.STORM : w === 'r' || w === 's' ? CFG.RAIN : 1); }
    const put = (n, c) => { n.at = c; n.x = (c % T.S.w + 0.5) * TS + n.ox; n.y = (Math.floor(c / T.S.w) + 0.75) * TS + n.oy; };
    /* ---------- 다음에 할 일 ---------- */
    function plan(n, force) {
      const S = T.S, d = LF.inDay(Date.now()), out = T.L.filter(o => o.st !== 'in').length, late = d >= 3.6 && d < 5.7, p = n.p; let k, w = null; n.st = 'go'; n.cell = -1; n.do = null; n.pl = n.up = n.wet = null; if (n.buy) { if (n.buy.cust === n) n.buy.cust = null; n.buy = null; }
      if (n.wild) { const L = S.nodes.filter(o => o.k === n.wild), D = o => Math.hypot(o.x - n.x, o.o.y - n.y), live = L.filter(o => o.o.live !== false && o.o !== n.node), A = live.length ? live : L.filter(o => o.o !== n.node).length ? L.filter(o => o.o !== n.node) : L; let o = pick(A); const e = pick(A); if (n.x && D(e) < D(o)) o = e; n.node = o.o; n.k = 'node'; n.do = ['node', 'pick', 16, 30, 0]; n.goal = o.c; n.cell = own(n, o.c); return; }
      if (!force && !n.haul && (p.i >= T.cap || out > T.L.length * share(T.V) + 1 || Math.random() < (late ? 0.6 : 0.05))) k = 'home';
      else if (!T.wild && p.job !== 'trade' && !n.haul && Math.random() < (p.job ? (p.job === 'serve' ? 0.4 : 0.22) : 0.15) && shopTo(n)) return;
      else if (!p.job && kidTo(n)) return;
      else if (!p.job || p.job === 'serve') k = pick(p.R.go);
      else if (!force && !n.haul && d >= 1.8 && d < 2.4 && p.job !== 'trade' && Math.random() < 0.25) k = 'yard';   // 새참
      else {
        const R = p.job === 'make' ? [[p.R.at, 'make', 45, 90, 1], ['shop', 'drop', 5, 9]] : RUN[p.job]; w = R[n.s++ % R.length]; if (force && w[0] === 'out') { n.haul = p.haul; w = R[n.s++ % R.length]; }
        k = w[0]; if ((k === 'field' || k === 'water' || k === 'green') && !(S.spots[k] || []).length) { k = 'out'; w = [k, 'away', 35, 70, w[4]]; } if (k === 'forge' && !(S.spots.forge || []).length) k = 'shop'; if (k === 'stall' && !(n.stall >= 0)) k = 'shop';
      }
      if (k !== 'home' && k !== 'stall' && !(S.spots[k] || []).length) k = (S.spots.yard || []).length && Math.random() < 0.5 ? 'yard' : 'walk'; if (k !== 'home' && k !== 'stall' && !(S.spots[k] || []).length) k = 'home'; n.do = k === 'home' ? null : w; n.k = k;
      if (k === 'home') n.goal = n.home; else if (k === 'stall') { n.goal = n.cell = n.stall; return; }
      else { const L = S.spots[k], w1 = S.w, D = c => Math.abs(c % w1 - n.x / TS) + Math.abs(Math.floor(c / w1) - n.y / TS), o = L.filter(c => c !== n.goal); let c = pick(o.length ? o : L); const e = pick(L); if (n.x && D(e) < D(c) && e !== n.goal) c = e; n.goal = c; }   // 둘 가운데 가까운 곳
      if (k !== 'home' && k !== 'out') n.cell = own(n, n.goal);
    }
    /* ---------- 장 보기와 술래잡기 (1/1 「마을 npc좀 더 움직임 넣어줘」) ---------- */
    function shopTo(n) {   // 장사하는 사람 좌판 앞으로 (좌판마다 한 명)
      const S = T.S, w = S.w, L = T.L.filter(o => o.st === 'do' && o.work === 'sell' && !o.cust && o.t > 14 && o.stall >= 0 && (!n.x || Math.hypot(o.x - n.x, o.y - n.y) < 1500)); if (!L.length) return false;
      const o = pick(L), c = o.stall, x = c % w, y = Math.floor(c / w), B = (hash(n.p.i, 79) < 0.5 ? [2, -2, w + 2, w - 2, w * 2] : [-2, 2, w - 2, w + 2, w * 2]).map(d => c + d).filter(b => S.ok[b] && clear(x, y, b % w, Math.floor(b / w)) && !T.L.some(q => q !== n && q.st !== 'in' && (q.cell === b || q.at === b && q.st === 'do'))); if (!B.length) return false;
      const b = B[0]; n.k = 'buy'; n.do = ['buy', 'buy', 7, 12, 0]; n.goal = n.cell = b; n.buy = o; n.up = Math.floor(b / w) - y >= 2; o.cust = n; n.paid = 0; return true;
    }
    const kids = () => T.L.filter(o => !o.p.job && o.st !== 'in' && o.st !== 'down');
    function room(c) { const S = T.S, w = S.w, x = c % w, y = Math.floor(c / w); for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) if (!S.ok[c + j * w + i] || x < 4 || y < 4) return false; const X0 = (x + 0.5) * TS, Y0 = (y + 0.6) * TS; if ((T.map.objs || []).some(o => o.img && !o.flat && o.x < X0 + 78 && o.x + o.img.width > X0 - 78 && o.y < Y0 + 26 && o.y + o.img.height > Y0 - 26)) return false; return !G.npcs.some(o => !o.life && Math.abs(o.x - (x + 0.5) * TS) < 90 && Math.abs(o.y - (y + 0.75) * TS) < 96) && !T.L.some(o => o.stall >= 0 && Math.abs(o.stall % w - x) < 5 && Math.abs(Math.floor(o.stall / w) - y) < 4); }
    function roomy(c) { const S = T.S, w = S.w, x = c % w, y = Math.floor(c / w); for (let r = 0; r < 7; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = x + i, b = y + j; if (a > 3 && b > 3 && a < w - 4 && b < S.h - 4 && S.ok[b * w + a] && room(b * w + a) && clear(x, y, a, b)) return b * w + a; } return -1; }   // 뛰어놀 만큼 트인 가까운 칸
    function kidTo(n) { const o = kids().find(o => o !== n && o.pl && o.pl.t > 6 && o.pl.n.length < 4); if (!o || Math.random() < 0.2) return false; n.k = 'tag'; n.goal = n.cell = o.pl.c; n.do = null; return true; }
    function tagIn(n) {   // 마당에 닿은 아이: 놀고 있는 동무가 있으면 끼고, 자리가 넓으면 시작하며 다른 아이를 부름
      const o = kids().find(o => o !== n && o.pl && o.pl.c === n.goal), c = o ? o.pl.c : n.k === 'tag' ? -1 : roomy(n.at); if (c < 0) return false;
      const P = o ? o.pl : { c, x: (c % T.S.w + 0.5) * TS, y: (Math.floor(c / T.S.w) + 0.6) * TS, t: rnd(18, 34), g: Math.random() * 6, d: 1, sw: rnd(4, 7), n: [], own: n }; P.n.push(n); n.pl = P; n.st = 'do'; n.work = 'tag'; n.t = 99; n.cell = c;
      if (!o) { const q = kids().filter(q => q !== n && !q.pl && q.k !== 'home' && q.k !== 'out' && Math.hypot(q.x - n.x, q.y - n.y) < 900).slice(0, 2); q.forEach(q => { q.st = 'go'; q.k = 'tag'; q.goal = q.cell = c; q.do = null; q.nx = null; q.g = null; }); } return true;
    }
    function tagRun(n, dt) {   // 둥글게 쫓고 쫓김. 가끔 술래가 바뀌며 반대로 돎
      const P = n.pl, i = P.n.indexOf(n); if (P.own === n || !P.n.includes(P.own)) { P.own = n; P.g += dt * P.d * 1.9; if ((P.sw -= dt) <= 0) { P.sw = rnd(4, 7); P.d = -P.d; P.hop = 0.5; if (P.n.length > 1 && Math.hypot(n.x - G.px, n.y - G.py) < 330) { n.say = pick(TAG); n.sayT = 1.8; } } if (P.hop > 0) P.hop -= dt; if ((P.t -= dt) <= 0) { P.n.slice().forEach(q => { q.pl = null; plan(q); q.nx = (P.c % T.S.w + 0.5) * TS + q.ox; q.ny = (Math.floor(P.c / T.S.w) + 0.75) * TS + q.oy; q.to = q.at = P.c; }); P.n = []; return; } }
      if (P.hop > 0) { n.moving = false; return; }
      const g = P.g - P.d * i * (P.n.length > 2 ? 1.5 : 1.15), wob = 1 + Math.sin(P.g * 2.3 + i) * 0.12, tx = P.x + Math.cos(g) * 54 * wob, ty = P.y + Math.sin(g) * 25 * wob, dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy); if (d < 0.5) return; const m = Math.min(d, 112 * dt); n.x += dx / d * m; n.y += dy / d * m; n.walk += m / 30; n.moving = true; if (Math.abs(dx) > Math.abs(dy) * 0.4) { n.dir = 's'; n.face = dx < 0 ? -1 : 1; } else n.dir = dy < 0 ? 'u' : 'd';
    }
    // 좌판 자리: 장터와 마당 둘레에서 다른 좌판·가게 사람과 떨어진 칸. 마을에 있는 동안 그대로
    function stallFor(n) {
      const objs = (T.map.objs || []).filter(o => o.img && !o.flat);
      const S = T.S, w = S.w, B = (S.spots.shop || []).concat(S.spots.yard || [], S.spots.walk || []); if (!B.length) return -1; const s0 = Math.floor(hash(n.p.i, 77) * B.length);
      for (let t = 0; t < B.length; t++) { const c = B[(s0 + t) % B.length], x = c % w, y = Math.floor(c / w), O = []; for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) { const b = (y + j) * w + x + i; if (x + i < 3 || x + i > w - 4 || y + j < 3 || y + j > S.h - 4 || ![0, 1, -1, w, w + 1, w - 1].every(d => S.ok[b + d]) || !clear(x, y, x + i, y + j)) continue; const X0 = (x + i + 0.5) * TS, Y0 = (y + j + 0.75) * TS; if (objs.some(o => o.x < X0 + 32 && o.x + o.img.width > X0 - 32 && o.y < Y0 + 36 && o.y + o.img.height > Y0 - 56) || T.L.some(o => o !== n && o.stall >= 0 && Math.abs(o.stall % w - x - i) < 4 && Math.abs(Math.floor(o.stall / w) - y - j) < 3) || G.npcs.some(o => !o.life && Math.abs(o.x - X0) < 90 && Math.abs(o.y - Y0) < 60) || (T.map.buildings || []).some(q => q.door && Math.abs(q.door.x - x - i) < 3 && y + j - q.door.y >= -1 && y + j - q.door.y < 4)) continue; O.push(b); } if (O.length) return O[Math.floor(hash(n.p.i, 78) * O.length)]; }
      return -1;
    }
    function own(n, c) {   // 목적지 둘레에서 아무도 안 쓰는 칸
      const S = T.S, w = S.w, x = c % w, y = Math.floor(c / w), O = []; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { const b = (y + j) * w + x + i; if (S.ok[b] && !(n.wild && (Math.abs(i) > 2 || Math.abs(j) > 1 || (!i && !j))) && x + i > 1 && x + i < w - 2 && clear(x, y, x + i, y + j) && !T.L.some(o => o !== n && o.st !== 'in' && (o.cell === b || o.cell === b + 1 || o.cell === b - 1)) && !G.npcs.some(o => !o.life && Math.abs(o.x - (x + i + 0.5) * TS) < 44 && Math.abs(o.y - (y + j + 0.75) * TS) < 26)) O.push(b); } return (n.cell = O.length ? pick(O) : c);
    }
    function clear(x, y, a, b) { const S = T.S, n = Math.max(Math.abs(a - x), Math.abs(b - y)) * 2; for (let i = 1; i <= n; i++) if (!S.ok[Math.round(y + (b - y) * i / n) * S.w + Math.round(x + (a - x) * i / n)]) return false; return true; }
    function arrive(n) {
      const w = n.do; n.moving = false; if (!n.p.job && (n.k === 'yard' || n.k === 'walk' || n.k === 'tag') && !T.scare && tagIn(n)) return; if (n.k === 'buy' && !(n.buy && n.buy.st === 'do' && n.buy.work === 'sell')) { plan(n); return; } if (n.k === 'home' || n.k === 'out') { n.st = 'in'; const d = LF.inDay(Date.now()); n.t = n.k === 'out' ? (w ? rnd(w[2], w[3]) : rnd(25, 70)) : d >= 3.6 && d < 5.7 ? rnd(60, 200) : rnd(15, 50); if (n.k === 'out' && w && w[4]) n.haul = n.p.haul; if (n.say) n.say = null; const g = G.npcs.indexOf(n); if (g >= 0) G.npcs.splice(g, 1); return; }
      n.st = 'do'; n.t = w ? rnd(w[2], w[3]) : !n.p.job ? rnd(2, 7) : n.k === 'walk' ? rnd(4, 9) : n.k === 'school' ? rnd(30, 60) : rnd(10, 26); n.work = w ? w[1] : n.p.role === 'wash' ? (n.k === 'water' || n.k === 'well' ? 'wash' : '') : n.p.role === 'song' ? 'play' : n.p.role === 'book' || n.p.role === 'clerk' ? 'read' : ''; n.at0 = performance.now() / 1000 + n.ph * 3.1; if (n.work === 'buy' && !n.up) n.face = n.buy.x < n.x ? -1 : 1; if (n.work === 'fish') wetAt(n); n.pt = rnd(3, 7); if (n.work === 'drop' && n.haul) { n.pop = { k: n.haul, t: 0, up: 0 }; n.haul = null; } if (n.work === 'sell') n.face = n.p.i % 2 ? -1 : 1; if (n.wild) n.face = n.node.x < n.x ? -1 : 1;
    }
    // 낚시꾼: 가까운 물을 보고 찌를 던짐
    function wetAt(n) { const x = Math.floor(n.x / TS), y = Math.floor((n.y - 4) / TS); let B = null, bd = 99; for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) { const t = T.map.at(x + i, y + j); if (t !== 4) continue; const d = Math.abs(Math.abs(i) - 2) + Math.abs(j) * 1.2; if (d < bd) { bd = d; B = [i, j]; } } if (!B) return; n.wet = [(x + B[0] + 0.5) * TS, (y + B[1] + 0.6) * TS]; if (B[0]) n.face = B[0] < 0 ? -1 : 1; }
    function step(n, dt) {
      if (n.pl && n.st === 'do') { tagRun(n, dt); return; } if (n.pop && (n.pop.t += dt) > 1.6) n.pop = null; if (n.st === 'down') { if ((n.t -= dt) <= 0) { n.st = 'in'; n.gone = 1; n.t = 9e9; const g = G.npcs.indexOf(n); if (g >= 0) G.npcs.splice(g, 1); } return; } if (n.st === 'in') { if (n.gone || T.wild || (n.t -= dt) > 0) return; if (n.p.i >= T.cap || T.L.filter(o => o.st !== 'in').length >= T.L.length * share(T.V)) { n.t = rnd(10, 30); return; } put(n, n.k === 'out' ? n.goal : n.home); n.a = 0; G.npcs.push(n); if (n.p.job === 'trade' && n.stall == null) n.stall = stallFor(n); n.goal = -1; plan(n); if (n.k === 'home') n.k = 'walk', n.goal = pick(T.S.spots.walk && T.S.spots.walk.length ? T.S.spots.walk : [n.home]), n.cell = own(n, n.goal); return; }
      if (n.st === 'do') { if (n.p.haul && (n.work === 'hoe' || n.work === 'pick' || n.work === 'fish' || n.work === 'make') && (n.pt -= dt) <= 0) { n.pt = rnd(7, 12); n.pop = { k: n.wild ? WPOP[n.wild] : n.p.haul, t: 0, up: 1 }; } if ((n.t -= dt) <= 0 && !(chat && (chat.a === n || chat.b === n))) { if (n.do && n.do[4]) n.haul = n.p.haul; if (n.work === 'buy') { const o = n.buy; n.pop = { k: CU[o.p.mat] || 'm:herbs', t: 0, up: 1 }; hail(o, 'bow', n.up ? o.face : n.x < o.x ? -1 : 1, 1.4); } plan(n); } return; }
      const S = T.S, w = S.w, F = field(S, T.map, n.goal); if (!F) return; const ox = n.x, oy = n.y; let left = n.spd * (T.scare ? 2.1 : 1) * dt; n.moving = true; n.walk += left / 30;
      while (left > 0) {
        if (n.nx == null) {   // 다음 칸
          const c = n.at, x = c % w, y = (c - x) / w; if (c === n.cell || (c === n.goal && n.cell < 0)) { arrive(n); return; } let b = -1;
          if (n.cell >= 0 && Math.max(Math.abs(n.cell % w - x), Math.abs(Math.floor(n.cell / w) - y)) <= 3 && clear(x, y, n.cell % w, Math.floor(n.cell / w))) b = n.cell; else { let bv = F[c]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const e = (y + j) * w + x + i; if (!S.ok[e] || (i && j && !(S.ok[y * w + x + i] && S.ok[(y + j) * w + x]))) continue; const v = F[e]; if (v < bv) { bv = v; b = e; } } } if (b < 0) { arrive(n); return; }
          n.nx = (b % w + 0.5) * TS + n.ox; n.ny = (Math.floor(b / w) + 0.75) * TS + n.oy; n.to = b;
        }
        const dx = n.nx - n.x, dy = n.ny - n.y, d = Math.hypot(dx, dy); if (d <= left) { n.x = n.nx; n.y = n.ny; n.at = n.to; n.nx = null; left -= d + 0.01; } else { n.x += dx / d * left; n.y += dy / d * left; if (Math.abs(dx) > 3) n.face = dx < 0 ? -1 : 1; left = 0; }
      }
      const mx = Math.abs(n.x - ox), my = n.y - oy, dir = mx > Math.abs(my) * 0.55 ? 's' : my < 0 ? 'u' : 'd'; if (!n.dir || dir === n.dir) { n.dir = dir; n.turn = 0; } else if ((n.turn = (n.turn || 0) + dt) > 0.15) { n.dir = dir; n.turn = 0; }   // 옆 · 위 · 아래: 길이 살짝 꺾일 때 깜빡이지 않게 0.15초 뒤에 바꿈
    }
    /* ---------- 말: 한 번에 한 사람 (거리가 말풍선으로 덮이지 않게) ---------- */
    const memo = () => { if (!T || !T.kin) return; const tw = X.S && X.S().tw, M = KN.mems(tw, T.V.id); T.mm = M; T.feel = new Map(); if (M.length) T.kin.L.forEach(p => { const f = KN.feel(T.kin, M, p); if (f) T.feel.set(p.i, f[0]); }); }, mood = n => (T.feel && T.feel.get(n.p.i)) || '';   // 모험가를 기억하는 마음 (kin.js)
    const words = n => { if (T.kin) { const [me, us] = KN.lines(T.kin, T.mm || [], n.p); if (me.length && Math.random() < 0.75) return me; if (us.length && Math.random() < 0.3) return us; } const d = LF.inDay(Date.now()), w = X.wxAt(T.V), L = n.p.R.say.concat(n.p.R.doing && n.st === 'do' && n.work && n.work !== 'drop' ? n.p.R.doing.concat(n.p.R.doing) : [], n.p.role === 'kid' ? [] : HUN[T.hun] || []); if (n.p.role !== 'kid') { if (w === 'r' || w === 'h') L.push(...WET); if (d >= 3.4 && d < 4.1) L.push(...DUSK); else if (d >= 4.1 && d < 5.7) L.push(...NITE); } return L; };
    const hail = (n, k, f, d) => { n.g = { k, e: 0, d: d || 1.5, f: f || n.face }; n.hi = T.ck; };   // 인사 몸짓
    function greet(near) {   // 모험가를 보면 인사, 길에서 마주친 이웃끼리도 인사
      const s = T.ck; if (s < (T.hiAt || 0) || T.scare) return; const free = n => !n.g && !n.pl && n.st !== 'down' && (!n.hi || s - n.hi > 40) && !(chat && (chat.a === n || chat.b === n)) && !['hoe', 'pick', 'fish', 'buy', 'wash'].includes(n.st === 'do' ? n.work : '') && !n.cust;
      const a = near.find(n => free(n) && Math.hypot(n.x - G.px, n.y - G.py) < 100); if (a) { const f = mood(a), to = G.px < a.x ? -1 : 1; if (f === 'x' || f === 'c') { a.face = -to; a.hi = s; } else { hail(a, a.p.job ? 'bow' : 'hop', to); if (f) present(a); } T.hiAt = s + 1.2; return; }
      const W = near.filter(n => n.st === 'go' && n.p.job && free(n)); for (const a of W) { const b = W.find(o => o !== a && Math.abs(o.x - a.x) < 58 && Math.abs(o.y - a.y) < 20 && Math.abs(o.x - a.x) > 20 && (o.x < a.x ? a.face < 0 && o.face > 0 : a.face > 0 && o.face < 0)); if (!b) continue; const f = b.x < a.x ? -1 : 1; hail(a, 'bow', f); hail(b, 'bow', -f); if (!a.say || !(a.sayT > 0)) { a.say = pick(HI); a.sayT = 1.8; } T.hiAt = s + 3; return; }
    }
    function present(n) { if (!n.p.job || !X.item || !X.daily || !X.daily('kg', T.V.id)) return; const t = Math.min(8, Math.floor(X.S().lv / 10)) + 1; if (!X.item('hp' + t, 2)) return; n.say = '별것 아니지만 받아 주시오.'; n.sayT = 3; n.said = performance.now() + 30000; X.float(G.px, G.py - 80, '체력 포션 +2', '#7CF0A0', true); X.say(`${jo2(n.p.name)} 지난 도움을 기억하고 작은 선물을 주었어요`, 4); X.dirty(); }   // 게임 하루에 마을마다 한 번
    const jo2 = a => { const c = a.charCodeAt(a.length - 1) - 0xAC00; return a + (c >= 0 && c % 28 ? '이' : '가'); };
    function talkTick(dt) {
      const t = performance.now(), near = T.L.filter(n => n.st !== 'in' && Math.hypot(n.x - G.px, n.y - G.py) < 330);
      greet(near); near.forEach(n => { n.def.lines = n.def.lines0 || (n.def.lines0 = words(n)); });
      if (chat) { chat.t -= dt; if (chat.t <= 0) { if (chat.n) { chat = null; sayAt = t + CFG.CHAT * 1000; } else { chat.n = 1; chat.t = 3.2; chat.b.say = chat.p[1]; chat.b.sayT = 3; } } return; } if (t < sayAt) return; sayAt = t + 900;
      const me = near.find(n => Math.hypot(n.x - G.px, n.y - G.py) < 70 && !(n.said > t)); if (me) { me.say = pick(me.def.lines0); me.sayT = 3; me.said = t + 30000; me.def.lines0 = null; sayAt = t + 3500; return; }
      { const a = near.find(n => n.st === 'do' && n.work === 'buy' && !n.paid && n.buy && n.buy.st === 'do'); if (a) { a.paid = 1; a.t = Math.max(a.t, 7); chat = { a, b: a.buy, p: pick(a.p.job ? BUY : KBUY), n: 0, t: 3.2, up: a.up ? a : null }; if (!a.up) { a.face = a.buy.x < a.x ? -1 : 1; a.buy.face = -a.face; } a.say = chat.p[0]; a.sayT = 3; return; } }
      const idle = near.filter(n => n.st === 'do' && n.p.role !== 'kid' && !n.cust && n.work !== 'buy' && n.work !== 'fish'); for (const a of idle) { const b = idle.find(o => o !== a && Math.abs(o.x - a.x) < 110 && Math.abs(o.y - a.y) < 50); if (b && Math.random() < 0.5) { a.face = b.x < a.x ? -1 : 1; b.face = -a.face; chat = { a, b, p: T.kin && KN.pair(T.kin, a.p, b.p) || pick(PAIR), n: 0, t: 3.2 }; a.t = Math.max(a.t, 7); b.t = Math.max(b.t, 7); a.say = chat.p[0]; a.sayT = 3; return; } }
      const s = near.find(n => n.p.cry && (n.p.mat == null || n.work === 'sell') && n.st !== 'in' && !(n.cryAt > t)); if (s) { s.cryAt = t + 20000; s.say = pick(s.p.cry); s.sayT = 2.6; sayAt = t + 5000; }
    }
    // 적이 쳐들어오면 모두 집으로 뛰어감 (riftui.js). 쓰러진 사람은 화면에서 사라지고, 마을 인구가 줄어듦 (rift.js hurt)
    const FLEE = ['어서 집으로 피하시오!', '저기 몰려온다!', '아이들부터 들여보내!', '문을 꼭 걸어 잠가!'];
    function flee() { let k = 0; chat = null; T.L.forEach(n => { if (n.st === 'in' || n.st === 'down') return; n.st = 'go'; n.do = null; n.work = ''; n.haul = null; n.g = n.pl = n.buy = n.cust = null; n.k = 'home'; n.goal = n.home; n.cell = -1; n.nx = null; if (k++ < 6 && Math.hypot(n.x - G.px, n.y - G.py) < 420) { n.say = pick(FLEE); n.sayT = 3; } }); }
    const crowd = () => (T && !T.wild && T.map === G.map ? { size: () => T.L.length, out: () => T.L.filter(n => n.st !== 'in' && n.st !== 'down'), fall: n => { n.st = 'down'; n.t = 16; n.say = null; n.moving = false; }, calm: () => { T.scare = false; } } : null);
    function tick(dt) {
      wild(dt); if (!T || G.map !== T.map || G.room) { chat = null; return; } if (!on()) { G.npcs = G.npcs.filter(n => !n.life); T = chat = null; return; } const t = performance.now(); if (last && t - last > 4) { const g = Math.min(200, t - last); ema += (g - ema) * 0.03; } if (Math.abs(t - last) > 4) last = t; fr++; T.ck = (T.ck || 1) + dt;
      if (ema > CFG.SLOW_MS) { if ((slowT += dt) > 4) { slowT = 0; T.cap = Math.max(Math.ceil(T.L.length * CFG.SLOW_MIN), Math.floor(T.cap * 0.8)); } } else slowT = 0;   // 화면이 1초에 24장 아래로 떨어지면 몇 명은 집으로
      { const z = !T.wild && !!X.alarm && X.alarm(T.V); if (z !== !!T.scare) { T.scare = z; if (z) flee(); } }
      for (const n of T.L) {
        if (n.g && (n.g.e += dt) > n.g.d) n.g = null; if (n.g && n.st === 'go') { n.moving = false; continue; }
        if (n.st === 'go' && !T.scare && Math.hypot(n.x - G.px, n.y - G.py) < 34) { n.moving = false; n.face = G.px < n.x ? -1 : 1; continue; }   // 바로 앞에 서면 멈춰 섬
        if (n.a != null && n.a < 1) n.a = Math.min(1, n.a + dt * 2); if (Math.abs(n.x - G.px) > 760 || Math.abs(n.y - G.py) > 520) { n.acc += dt; if (n.acc < CFG.FAR) continue; step(n, n.acc); n.acc = 0; } else step(n, dt + n.acc), n.acc = 0;
      }
      talkTick(dt); T.nm = null; let nd = CFG.NAME; for (const n of T.L) if (n.st !== 'in') { const d = Math.hypot(n.x - G.px, n.y - G.py); if (d < nd) { nd = d; T.nm = n; } }   // 이름은 가장 가까운 한 사람만 (글자가 겹치지 않게)
    }
    // 나르는 물건: 'g8' = img/v79/tg_8 · 'm:herbs' = 채집물 그림
    const MI = {}; function icon(c, k, x, y, sz) { let im; if (k[0] === 'g') im = X.img('tg_' + k.slice(1)); else { im = MI[k]; if (!im) { im = MI[k] = new Image(); im.src = 'games/action/rpg/img/mat/' + k.slice(2) + '.webp?v=471'; } if (!im.complete || !im.naturalWidth) return; } if (!im) return; const r = sz / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r; c.drawImage(im, x - w / 2, y - h / 2, w, h); }
    /* ---------- 그리기: 그림 한 장 + 다리 두 조각 ---------- */
    function draw(c, n, now) {
      if (n.st === 'down') { const im = X.img('rs_hurt'); c.save(); c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(n.x, n.y, 20, 5, 0, 0, 7); c.fill(); if (n.t < 1) c.globalAlpha = Math.max(0, n.t); if (im) { const h = 46, w = h * im.naturalWidth / im.naturalHeight; c.drawImage(im, n.x - w / 2, n.y - h + 4, w, h); } c.restore(); return; }
      const b = bake(X.img, n.p, now), k = n.p.size; c.save(); if (n.a != null && n.a < 1) c.globalAlpha = n.a; c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(n.x, n.y, 14 * k, 4.5, 0, 0, Math.PI * 2); c.fill(); if (!b) { c.restore(); return; }
      const h = b.h, act = n.st === 'do' ? n.work : '', wk = n.moving && !n.g ? walkArt(X.img, n.p, n.dir || 's', now) : null, bob = n.moving ? -Math.abs(Math.sin(n.walk * 30 / 16 * Math.PI)) * 2 : 0; let A = null;
      if (wk) { drawWalk(c, wk, n.p.img, n.dir || 's', n.walk * 30 / k, n.face, n.x, n.y + 2, 64 / TWH * k); n.P = null; c.restore(); } else {   // 서 있거나 일할 때: 몸짓 (folkact.js). 옆모습을 아직 못 받았으면 앞모습으로
        A = FA.act(n, now, chat); const tip = FA.figure(c, n, n.p.img, n.x, n.y + 2, 64 / TWH * k, d => walkArt(X.img, n.p, d, now), { cv: b.cv, k: k / 2, u: 0.94 }, A, now, n.p.img + '|' + n.p.dye); c.restore(); if (act === 'fish' && tip) FA.line(c, n, tip, now, A.yank || 0);
      }
      if (n.haul && !act) icon(c, n.haul, n.x - n.face * 11 * k, n.y - h * k * 0.5 + bob, 21);   // 거둔 것을 메고 감
      if (act === 'sell' && n.p.mat != null) { const m = X.img('tg_' + n.p.mat); if (m) { const mw = 58, mh = mw * m.naturalHeight / m.naturalWidth; c.drawImage(m, n.x - mw / 2, n.y + 33 - mh, mw, mh); } }   // 앞에 편 좌판
      if (A && A.hit > 0) { const q = A.hit, x0 = n.x + n.face * (FA.TOOL[n.p.img] ? 42 : 26) * k; c.fillStyle = `rgba(150,104,58,${1 - q})`; for (let i = 0; i < 5; i++) { const e = (i - 2) * 0.7; c.fillRect(x0 + e * q * 12, n.y - Math.sin(q * 3.1) * (7 + (i * 5) % 6), 2.6, 2.6); } }   // 흙·부스러기
      if (n.pop) { const t = n.pop.t / 1.6, a = Math.min(1, (1 - t) * 2.5); c.save(); c.globalAlpha = Math.max(0, a); icon(c, n.pop.k, n.x + (n.pop.up ? n.face * 14 : 0), n.pop.up ? n.y - 18 - t * 34 : n.y - 34 + t * 26, 24); c.restore(); }
      const y = n.y - h * k; if (T && T.nm === n) { c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340'; c.strokeText(n.p.name, n.x, y - 4); c.fillStyle = n.def.color; c.fillText(n.p.name, n.x, y - 4); }   
      if (n.say && n.sayT > 0) (G.sayQ || (G.sayQ = [])).push([n, y - 18]);
    }
    return { crowd, enter, tick, draw, on, T: () => T, ema: () => ema };
  }
  window.GoRPGTownsfolk = { CFG, ROLE, ART, DYE, people, sizeOf, dyeOn, walkName, walkCell, walkArt, drawWalk, gait, LEN, TWH, engine };
})();
