/*
 * skillcom RPG (RPG) — 게임 데이터 (지도 · 몬스터 · 장비 · 포션 · 마법)
 *  ※ 숫자를 고치면 바로 게임에 반영됩니다. 밸런스 조정은 이 파일에서 합니다.
 *
 *  세계 구조 (총 99칸: 마을 9 + 사냥터 90)
 *    마을1 → 사냥터 1~10 → 마을2 → 사냥터 11~20 → … → 마을9(부산 · 부산진성 도원수) → 사냥터 81~90
 *    · 마을 1~8 은 10레벨씩: 사냥터 권장 레벨 1씩 (마을1 = Lv.1~10, 마을2 = Lv.11~20 … 마을8 = Lv.71~80)
 *    · 마을 9 는 80 → 100: 사냥터 권장 레벨 2씩 (Lv.82 … Lv.100)
 *    · 만렙 100
 *    · 마을마다: 약방(포션) · 도술 서원(마법 사기·융합) · 이장 댁(귀환 장소 · 마을/사냥터 이동)
 *    · v47 임진왜란 분위기: 마을·사냥터 이름을 조선풍으로, 몬스터에 왜군·조선 요괴(도트)를 섞음, 건물은 Skillcom 원본 Meshy 3D(관아·문루·정자)를 찍은 그림
 *    · 마지막 마을(9)에는 성 · 퀘스트는 마을마다 이장 댁 「부탁」 (quest.js)
 *
 *  ※ 마법(SKILLS · FUSION)은 skillcom(마법 융합 RPG)의 마법을 받기 전 '임시' 목록입니다.
 *     skillcom 폴더를 연결하면 이 표만 바꿔 끼우면 됩니다. (game.js 는 kind 종류만 알면 됨)
 */
(function () {
  'use strict';
  const MAX_LV = 100;
  const EARLY_EXP = { toLv: 30, from: 4 };   // v330 선생님 12/14: 환생 0번 Lv.1 400% → Lv.30 100% (그 뒤 지금처럼)

  /* ---------------- 지역 (마을 9개) ----------------
   *  lv: [이 지역 사냥터 권장 레벨 시작, 끝] — 마을 1~8 은 10레벨씩(사냥터마다 +1), 마을 9 는 80→100(사냥터마다 +2)
   *  ground: 땅 색 2가지, block·block2: 장애물 종류, deco: 꽃·풀 색 */
  const REGIONS = [
    { name: '의주', short: '의주', ground: ['#7CC66A', '#6DB85C'], path: '#D8C08A', block: 'tree', block2: 'rock', deco: ['#FFE45C', '#FF8AB0', '#FFFFFF'], water: '#4FA8E8', sky: '#BFE6FB',
      fields: ['보리밭 들판', '토끼 언덕', '민들레 둑길', '개울 빨래터', '버섯 솔숲', '숯막 터', '이끼 굴 어귀', '장승 고개', '돌다리 밑', '큰 슬라임 둥지'] },
    { name: '평양', short: '평양', castle: { img: 'bld_pyongyang', name: '평양성', A: [335, 534], B: [482, 597], u: [-126, 67], iw: 940, ih: 700, lord: '평양성 수문장', hello: ['대동문을 지키는 수문장이오. 평양은 옛 고구려의 도읍이었소.', '광개토대왕의 비석과 던전을 찾으시오? 더 북쪽, 국내성으로 가시오.', '1593년 정월에 되찾은 성이오. 그런데 시간이 조각나 성 밖은 아직 그날의 싸움터라오.'], info: '고구려의 옛 도읍이에요. 임진왜란 때 왜군에게 빼앗겼다가 1593년 1월 조선과 명나라 연합군이 되찾았어요. 대동문은 평양성 동쪽의 큰 문이에요.' }, ground: ['#4E9E58', '#438F4D'], path: '#B99A66', block: 'pine', block2: 'rock', deco: ['#B8F28A', '#FFD23F', '#9AE6FF'], water: '#3A8FD0', sky: '#A9DCC0',
      fields: ['대숲 입구', '덩굴 오솔길', '반딧불 연못', '부엉이 고목', '여우 골짜기', '사냥꾼 움막', '쓰러진 고목', '왜군 척후 진지', '서낭당 터', '숲의 수호자'] },
    { name: '한양', short: '한양', castle: { img: 'bld_hanyang', name: '한양 도성', A: [330, 542], B: [487, 588], u: [-126, 67], iw: 940, ih: 695, lord: '도성 수문장', hello: ['여기는 조선의 도읍 한양이오. 숭례문을 지나면 도성 안이오.', '스무 날 만에 빼앗긴 도성을 이듬해 4월에야 되찾았소. 그런데 시간이 조각나 성 밖은 다시 2월의 싸움터가 되었소.'], info: '조선의 수도예요. 숭례문(남대문)은 도성의 남쪽 큰 문이에요. 임진왜란 때 왜군이 부산에 올라온 지 약 20일 만에 한양을 빼앗겼고, 이듬해인 1593년 4월에 되찾았어요.' }, ground: ['#5E7A4A', '#55703F'], path: '#8A7A55', block: 'deadtree', block2: 'mossrock', deco: ['#C8E08A', '#9AD8C0', '#E8D8FF'], water: '#4A7A6A', sky: '#B8C8B0',
      fields: ['젖은 갈대밭', '개구리 연못', '썩은 나무다리', '도깨비불 늪', '안개 낀 수렁', '무당집 터', '거머리 웅덩이', '뿌리 동굴', '버려진 나루터', '늪의 여왕 둥지'] },
    { name: '충주', short: '충주', ground: ['#E8C878', '#DDB866'], path: '#C9A05A', block: 'cactus', block2: 'sandrock', deco: ['#B5842F', '#F5E2A8', '#7FB24A'], water: '#3BB0C9', sky: '#FBE6B8',
      fields: ['남한강 모래톱', '강바위 길', '하얀 모래밭', '해골 협곡', '왜군 나루터', '무너진 봉수대', '전갈 굴', '바람 깎인 바위', '왜군 강변 진지', '모래 왕의 무덤'] },
    { name: '남원', short: '남원', castle: { img: 'bld_namwon', name: '남원성', D: [248, 633], iw: 940, ih: 698, lord: '남원성 부사', hello: ['남원성에 온 것을 환영하오. 광한루에는 들러 보았소?', '정유년에 이 성에서 군사와 백성이 끝까지 싸웠소.'], info: '정유재란(1597) 때 조선·명나라 군사와 백성들이 끝까지 싸운 성이에요. 그 넋이 만인의총에 잠들어 있어요. 마을의 광한루와 오작교는 춘향전의 무대예요.' }, ground: ['#A8957A', '#9C8A70'], path: '#C8B48E', block: 'pine', block2: 'rock', deco: ['#E8E0C8', '#8AB86A', '#FFD23F'], water: '#5A9AD0', sky: '#D8D0C0',
      fields: ['자갈 고갯길', '광부의 길', '낙석 지대', '독수리 절벽', '버려진 광산', '산성 남문', '동굴 거미 굴', '바위 정령 터', '용암 틈새', '바위산의 왕'] },
    { name: '진주', short: '진주', castle: { img: 'bld_jinju', name: '진주성', D: [248, 633], iw: 940, ih: 700, lord: '진주성 장수', hello: ['첫 싸움은 이겼으나 이듬해 성이 무너졌소. 그래도 우리 마음은 무너지지 않았소.', '요괴왕이 시간을 엉켜 놓아, 마을은 첫 싸움 날에, 성 안은 무너진 날에 묶여 있다 하오.', '남강 절벽 위 누각이 촉석루요. 경치가 참 좋지요.'], info: '1592년 김시민 장군이 약 3,800명의 군사로 2만이 넘는 왜군을 막아 낸 진주대첩의 성이에요(임진왜란 3대첩). 이듬해 6월 두 번째 싸움에서는 군사와 백성이 끝까지 싸우다 성이 무너졌어요. 요괴왕이 시간을 조각내는 바람에 이 땅은 한겨울에 멈춰 있답니다. 남강 절벽 위의 큰 누각이 촉석루예요.' }, ground: ['#E8F2FB', '#D6E6F5'], path: '#B9CCE0', block: 'snowpine', block2: 'ice', deco: ['#FFFFFF', '#9FD8F5', '#C8B8FF'], water: '#6FC3F0', sky: '#D8ECFF',
      fields: ['눈 덮인 길', '얼어붙은 강', '고드름 동굴', '설인 발자국', '눈보라 고개', '얼음 성벽 터', '왜군 겨울 진지', '빙하 틈', '오로라 언덕', '얼음 여왕의 홀'] },
    { name: '통영', short: '통영', castle: { img: 'bld_tongyeong', name: '통제영', D: [349, 610], iw: 940, ih: 702, lord: '통제영 군관', hello: ['삼도수군통제영에 온 것을 환영하오. 거북선은 보았소?', '바다는 우리 수군이 지키겠소!'], info: '전쟁이 끝난 뒤 1604년 이곳에 삼도수군통제영이 세워졌어요. 가운데 큰 건물이 세병관이에요. 가까운 한산도 앞바다에서 이순신 장군이 한산도대첩(1592)을 거뒀어요.' }, ground: ['#4A3E6A', '#423760'], path: '#6E6090', block: 'crystal', block2: 'rock', deco: ['#C8A8FF', '#7FE0F0', '#FF9AE0'], water: '#5A4AB0', sky: '#2A2440',
      fields: ['반짝이는 굴 입구', '보라 수정길', '메아리 동굴', '지하 호수', '여우 굴', '수정 광맥', '왜군 첩자 은신처', '그림자 통로', '수정 심장부', '수정 골렘의 방'] },
    { name: '동래', short: '동래', ground: ['#9EE0A8', '#90D49A'], path: '#F0E6D0', block: 'blossom', block2: 'cloudrock', deco: ['#FFFFFF', '#FFB3D1', '#FFE45C'], water: '#8AD0FF', sky: '#CFEFFF',
      fields: ['구름 계단', '벚꽃 절터', '무지개 다리', '바람의 법당', '떠다니는 정원', '천둥 구름길', '깃털 둥지', '별빛 전망대', '왜장 본진', '폭풍 거인'] },
    { name: '부산', short: '부산', castle: { img: 'bld_busan', name: '부산진성', quest: true, D: [367, 620], iw: 940, ih: 700, info: '1592년 4월 왜군이 처음 쳐들어와 임진왜란이 시작된 곳이에요. 첨사 정발 장군이 끝까지 싸웠어요.' }, ground: ['#5A4A4A', '#4E3F3F'], path: '#8A6A5A', block: 'lavarock', block2: 'deadtree', deco: ['#FF6A3D', '#FFB13D', '#8A2B2B'], water: '#FF5A2A', sky: '#3A2430',
      fields: ['재 날리는 길', '불타는 강가', '화산 어귀', '검은 바위 숲', '마그마 동굴', '불타는 왜성 외벽', '용의 둥지', '어둠의 제단', '왜성 정문', '흑룡의 왕좌'] }
  ];
  // 사냥터 권장 레벨: 지역 ri 의 k번째(0~9) 사냥터
  const recOf = (ri, k) => (ri < 8 ? ri * 10 + k + 1 : 80 + (k + 1) * 2);
  const LV_RANGE = REGIONS.map((R, ri) => [recOf(ri, 0), recOf(ri, 9)]);   // [[1,10], [11,20] … [71,80], [82,100]]

  /* v149 옛 도트 몬스터 모양(SHAPES 12×12)은 지움 — 몬스터 정의의 shape 이름은 움직임(RIG)·크기 구분에만 씀 */

  // 지역별 몬스터 10종: [이름, 모양, 몸색, 진한색, 밝은색, 무늬색, 성질]
  //  성질: 'calm' = 먼저 공격하지 않음, 'aggro' = 가까이 가면 달려옴, 'shoot' = 멀리서 쏨
  const MON = [
    [['초록 슬라임', 'slime', '#6BD86B', '#3E9E45', '#C8F7B8', '#FFFFFF', 'calm'], ['아기 토끼버섯', 'mushroom', '#FF8A8A', '#C94F4F', '#FFF1E0', '#FFFFFF', 'calm'], ['노랑 꽃잎몬', 'plant', '#FFD23F', '#C99A1A', '#FFF3A8', '#FF7EB6', 'calm'], ['왜군 척후병', 'ashigaru', '#8A3A2A', '#4A2A20', '#F0C8A0', '#5A5A62', 'aggro'], ['보라 독버섯', 'mushroom', '#A66BFF', '#6F3FC0', '#F0E6FF', '#FFE45C', 'aggro'], ['들쥐 무리', 'beast', '#B08A6A', '#7A5A42', '#E8D2BC', '#FFB3C7', 'aggro'], ['동굴 박쥐', 'bat', '#6A6A8A', '#44445E', '#B8B8D8', '#FF5A5F', 'aggro'], ['장승 요괴', 'jangseung', '#B08A5A', '#6A4A2A', '#D8B080', '#2A2A2A', 'calm'], ['다리 밑 도깨비', 'imp', '#6BA86B', '#3E6B3E', '#B8E0B8', '#FFD23F', 'aggro'], ['거대 슬라임 왕', 'slime', '#3ED87A', '#1E8A48', '#B8F7D0', '#FFD23F', 'boss']],
    [['숲 늑대', 'beast', '#8A8A9A', '#5A5A6A', '#D0D0DC', '#FFFFFF', 'aggro'], ['덩굴 식물', 'plant', '#5AC85A', '#2E8A3A', '#B8F0A8', '#FF5A5F', 'shoot'], ['반딧불 정령', 'ghost', '#E8FF8A', '#A8C040', '#FFFFE0', '#5AE88A', 'shoot'], ['부엉이 박쥐', 'bat', '#8A6A4A', '#5A4230', '#D8C0A0', '#FFD23F', 'aggro'], ['구미호', 'gumiho', '#F0E8E0', '#B8A8A0', '#FFFFFF', '#FF8A3D', 'aggro'], ['왜군 조총병', 'gunner', '#8A3A2A', '#4A2A20', '#F0C8A0', '#5A5A62', 'shoot'], ['고목 골렘', 'golem', '#8A6A42', '#5A4228', '#C8A878', '#5AC85A', 'aggro'], ['왜군 창병', 'ashigaru', '#8A3A2A', '#4A2A20', '#F0C8A0', '#5A5A62', 'aggro'], ['바람 정령', 'imp', '#9AE6FF', '#5AA8D0', '#E0F8FF', '#FFFFFF', 'shoot'], ['숲의 수호 골렘', 'golem', '#4E9E58', '#2E6A36', '#9AD8A0', '#FFD23F', 'boss']],
    [['늪 슬라임', 'slime', '#7A9A5A', '#4E6A36', '#C8E0A8', '#FFFFFF', 'aggro'], ['왜군 척후대', 'ashigaru', '#3A4260', '#22283E', '#F0C8A0', '#4A4A52', 'aggro'], ['늪 덩굴', 'plant', '#6A8A3A', '#3E5A1E', '#B8D08A', '#FF7EB6', 'shoot'], ['도깨비불', 'ghost', '#9AFFD8', '#4AC8A0', '#E8FFF8', '#3E6BFF', 'shoot'], ['진흙 들개', 'beast', '#7A6A4A', '#4E4230', '#C8B898', '#9AD8C0', 'aggro'], ['잿빛 여우 요괴', 'gumiho', '#9A9AA8', '#5E5E6E', '#E0E0E8', '#9AFFD8', 'aggro'], ['거머리 벌레', 'scorpion', '#4A5A3A', '#2A361E', '#8AA070', '#FF5A5F', 'aggro'], ['뿌리 골렘', 'golem', '#6A5A3A', '#423820', '#A89870', '#5AC85A', 'aggro'], ['왜군 조총병', 'gunner', '#3A4260', '#22283E', '#F0C8A0', '#4A4A52', 'shoot'], ['늪의 여왕 슬라임', 'slime', '#4ED8A0', '#1E8A60', '#C8FFE8', '#C8A8FF', 'boss']],
    [['모래 슬라임', 'slime', '#E8B860', '#B08030', '#FFF0C8', '#FFFFFF', 'aggro'], ['왜군 도강병', 'ashigaru', '#8A3A2A', '#4A2A20', '#F0C8A0', '#5A5A62', 'aggro'], ['강가 장승', 'jangseung', '#A07850', '#5A3E22', '#D0A878', '#2A2A2A', 'shoot'], ['협곡 해골', 'skeleton', '#F0E8D0', '#B0A080', '#FFFFFF', '#D2343A', 'aggro'], ['모래 늑대', 'beast', '#D8A860', '#A07838', '#F5DCA8', '#5A3A20', 'aggro'], ['왜군 조총수', 'gunner', '#8A3A2A', '#4A2A20', '#F0C8A0', '#5A5A62', 'shoot'], ['사막 전갈', 'scorpion', '#C86A3A', '#8A4220', '#F0A878', '#FFD23F', 'aggro'], ['모래 도깨비', 'imp', '#D89A5A', '#A06A32', '#F5D0A0', '#3BC8F5', 'shoot'], ['미라 해골', 'skeleton', '#E0D8B8', '#A89870', '#FFFFF0', '#7E4DE0', 'aggro'], ['모래 왕 전갈', 'scorpion', '#FFD23F', '#B08A1A', '#FFF3A8', '#D2343A', 'boss']],
    [['자갈 슬라임', 'slime', '#A8A098', '#706860', '#E0D8D0', '#FFFFFF', 'aggro'], ['광부 도깨비', 'imp', '#C89A6A', '#8A6A42', '#F0D0A8', '#FFD23F', 'shoot'], ['산성 장승', 'jangseung', '#8A7A6A', '#5A4E42', '#C8B8A8', '#2A2A2A', 'calm'], ['절벽 독수리', 'bat', '#8A6A4A', '#5A4230', '#E8D8C0', '#FFD23F', 'aggro'], ['산양', 'beast', '#E8E0D0', '#A8A090', '#FFFFFF', '#8A6A4A', 'aggro'], ['왜군 조총대', 'gunner', '#3A4260', '#22283E', '#F0C8A0', '#4A4A52', 'shoot'], ['동굴 거미', 'scorpion', '#5A4A3A', '#36281E', '#9A8A78', '#FF5A5F', 'aggro'], ['왜군 돌격대', 'ashigaru', '#3A4260', '#22283E', '#F0C8A0', '#4A4A52', 'aggro'], ['용암 도마뱀', 'dragon', '#C8602A', '#8A3A18', '#F0A070', '#FFD23F', 'aggro'], ['바위산 거인', 'golem', '#7A7068', '#4A4440', '#B8B0A8', '#FF6A3D', 'boss']],
    [['눈 슬라임', 'slime', '#E8F4FF', '#A8C8E8', '#FFFFFF', '#5AB8F5', 'aggro'], ['얼음 박쥐', 'bat', '#8AC8F0', '#4A88C0', '#D8F0FF', '#FFFFFF', 'aggro'], ['고드름 정령', 'ghost', '#B8E8FF', '#6AA8D8', '#FFFFFF', '#3E6BFF', 'shoot'], ['설산 구미호', 'gumiho', '#F4F8FF', '#A8C0E0', '#FFFFFF', '#5AB8F5', 'aggro'], ['눈보라 도깨비', 'imp', '#C8D8F0', '#8898C0', '#F0F4FF', '#3BC8F5', 'shoot'], ['얼음 골렘', 'golem', '#8AD0F0', '#4A90C0', '#D8F4FF', '#FFFFFF', 'aggro'], ['왜군 조총병', 'gunner', '#5A6A8A', '#344058', '#F0C8A0', '#4A4A52', 'shoot'], ['빙하 전갈', 'scorpion', '#6AB0E0', '#3A70A8', '#C8E8FF', '#FFFFFF', 'aggro'], ['왜장 무사', 'samurai', '#6A6A80', '#3A3A4E', '#F0C8A0', '#D2343A', 'aggro'], ['얼음 여왕 골렘', 'golem', '#C8F0FF', '#6AA8D8', '#FFFFFF', '#7E4DE0', 'boss']],
    [['수정 슬라임', 'slime', '#C8A8FF', '#8A6AD0', '#F0E8FF', '#FFFFFF', 'aggro'], ['빛 버섯', 'mushroom', '#7FE0F0', '#3EA0B8', '#E0FAFF', '#FF9AE0', 'calm'], ['메아리 박쥐', 'bat', '#6A5AA0', '#40367A', '#B0A8E0', '#7FE0F0', 'aggro'], ['보라 구미호', 'gumiho', '#C8A8FF', '#7A5AC0', '#F0E8FF', '#FF9AE0', 'aggro'], ['수정 늑대', 'beast', '#A8B8F0', '#6878C0', '#E8F0FF', '#C8A8FF', 'aggro'], ['왜군 첩자', 'ashigaru', '#2A2A36', '#16161E', '#F0C8A0', '#5A5A62', 'aggro'], ['그림자 도깨비', 'imp', '#3A3060', '#201A3E', '#7A70A8', '#FF9AE0', 'shoot'], ['왜장 무사', 'samurai', '#4A3A6A', '#2A2040', '#F0C8A0', '#FFD23F', 'aggro'], ['자수정 용', 'dragon', '#9A6AE0', '#5E3AA0', '#D8C0FF', '#7FE0F0', 'aggro'], ['수정 골렘 왕', 'golem', '#B8A0FF', '#7058C8', '#F0E8FF', '#7FE0F0', 'boss']],
    [['구름 슬라임', 'slime', '#F3F6FF', '#B8C4E0', '#FFFFFF', '#8AD0FF', 'calm'], ['벚꽃 정령', 'plant', '#FFB3D1', '#D07098', '#FFE8F2', '#FFFFFF', 'shoot'], ['무지개 박쥐', 'bat', '#8AD0FF', '#4A90C8', '#E0F4FF', '#FFE45C', 'aggro'], ['왜군 조총대장', 'gunner', '#7A2A2A', '#4A1A1A', '#F0C8A0', '#FFD23F', 'shoot'], ['하늘 구미호', 'gumiho', '#FFD8A8', '#D0A070', '#FFF4E0', '#FF7EB6', 'aggro'], ['천둥 도깨비', 'imp', '#FFE45C', '#C8A82A', '#FFF8C0', '#4C7DFF', 'shoot'], ['깃털 그리핀', 'dragon', '#E8D0A0', '#A8905A', '#FFF4D8', '#FFFFFF', 'aggro'], ['별빛 유령', 'ghost', '#D8E0FF', '#9098D0', '#FFFFFF', '#FFE45C', 'shoot'], ['왜장 대장', 'samurai', '#8A2B2B', '#4A1414', '#F0C8A0', '#FFD23F', 'aggro'], ['폭풍 거인', 'golem', '#7A8AB0', '#465478', '#C0CCE8', '#FFE45C', 'boss']],
    [['왜군 정예병', 'ashigaru', '#2A2A36', '#16161E', '#F0C8A0', '#D2343A', 'aggro'], ['용암 박쥐', 'bat', '#8A2B2B', '#5A1A1A', '#E06A5A', '#FFB13D', 'aggro'], ['불꽃 정령', 'ghost', '#FFB13D', '#E0661E', '#FFF0C0', '#FF3D2A', 'shoot'], ['왜군 조총 정예', 'gunner', '#2A2A36', '#16161E', '#F0C8A0', '#D2343A', 'shoot'], ['마그마 골렘', 'golem', '#6A3A2A', '#3A1E14', '#E0661E', '#FFD23F', 'aggro'], ['불타는 해골', 'skeleton', '#E8D8C8', '#A08878', '#FFFFFF', '#FF5A2A', 'shoot'], ['새끼 용', 'dragon', '#D2343A', '#8A1E22', '#FF8A80', '#FFD23F', 'aggro'], ['어둠 도깨비', 'imp', '#5A3A7A', '#36204E', '#A880D0', '#FF3D2A', 'shoot'], ['왜성 수문장', 'samurai', '#1E1E26', '#0E0E14', '#F0C8A0', '#D2343A', 'aggro'], ['흑룡 이무기', 'dragon', '#3A1E4A', '#1E0E28', '#8A5AB0', '#FF3D2A', 'boss']]
  ];

  /* ---------------- 지도 목록 ---------------- */
  // id: 'v1'~'v9' (마을), 'f1'~'f90' (사냥터)
  const DOT_ONLY = ['ashigaru', 'gunner', 'samurai', 'gumiho', 'jangseung'];   // v47 새 몬스터: Meshy 그림 없이 도트로
  const MAPS = [];
  REGIONS.forEach((R, ri) => {
    MAPS.push({ id: 'v' + (ri + 1), kind: 'village', region: ri, name: R.name, rec: 0 });
    for (let k = 0; k < 10; k++) {
      const n = ri * 10 + k + 1, m = MON[ri][k];
      MAPS.push({ id: 'f' + n, kind: 'field', region: ri, no: n, name: R.fields[k], rec: recOf(ri, k), boss: m[6] === 'boss',
        mon: { name: m[0], shape: m[1], colors: { a: m[2], b: m[3], c: m[4], d: m[5] }, kind: m[6], ri, k, dot: DOT_ONLY.includes(m[1]) } });   // ri·k = Meshy 그림 칸 (img/mon_r{ri}.png 의 k번째, 보스는 img/boss_r{ri}.png)
    }
  });
  MAPS.forEach((m, i) => { m.prev = i > 0 ? MAPS[i - 1].id : null; m.next = i < MAPS.length - 1 ? MAPS[i + 1].id : null; });
  /* 사냥터 길 방향 (선생님 12/24: 늘 왼쪽 가운데 → 오른쪽 가운데라 형식적 → 때로는 위, 때로는 아래로 · 길은 꼭 이어지게)
   *  지역마다 9글자 = 1→2, 2→3 … 9→10번째 사냥터로 나가는 쪽 (r 오른쪽 · u 위 · d 아래). 위 다음 바로 아래(또는 반대)는 되돌아가는 꼴이라 쓰지 않음
   *  마을과 이어지는 첫 사냥터는 왼쪽에서 들어오고, 마지막 사냥터는 오른쪽으로 나감 (마을 위·아래는 던전길)
   *  m.flow = { i: 들어온 쪽, ip: 그 가장자리에서 길 가운데 칸, o: 나가는 쪽, op } — 앞 맵의 op = 다음 맵의 ip 라서 길이 그대로 이어짐 */
  const FLOW = ['rurrdrdru', 'ddrururrd', 'urdrrdruu', 'rdruurrdr', 'uurdrddrr', 'drururdrd', 'rrurddrur', 'ururdrrdr', 'drruurdru'], FMID = 18;
  REGIONS.forEach((R, ri) => { let side = 'l', p = FMID; for (let k = 0; k < 10; k++) { const n = ri * 10 + k + 1, m = MAPS.find(q => q.id === 'f' + n), o = k < 9 ? FLOW[ri][k] : 'r', z = (n * 7 + ri * 5) % 11 / 10;
    const op = k === 9 ? FMID : o === 'r' ? 9 + Math.round(z * 16) : 11 + Math.round(z * 28); m.flow = { i: side, ip: p, o: m.next ? o : null, op }; side = { r: 'l', u: 'd', d: 'u' }[o]; p = op; } });
  /* v80 임진왜란: 왜군 몬스터 = Meshy 그림 (img/v79/wae_*.png). 이름 → 그림 · 성질(shoot = 활·조총은 멀리서)
   *  '왜' 가 들어간 사냥터(왜군 진지·왜군 나루터·왜성…)에는 다른 왜군이 섞여 나옴 (mon2, 12마리 중 4마리) */
  const WAE_IMG = { '왜군 척후병': 'wae_bow', '왜군 조총병': 'wae_gun', '왜군 창병': 'wae_spear', '왜군 척후대': 'wae_ronin', '왜군 도강병': 'wae_flag', '왜군 조총수': 'wae_gun',
    '왜군 조총대': 'wae_drum', '왜군 돌격대': 'wae_monk', '왜장 무사': 'wae_samurai', '왜군 첩자': 'wae_ninja', '왜군 조총대장': 'wae_captain', '왜장 대장': 'wae_cavalry',
    '왜군 정예병': 'wae_samurai', '왜군 조총 정예': 'wae_gun', '왜성 수문장': 'wae_general' };
  const WAE_MIX = [['왜군 궁수', 'wae_bow', 'shoot'], ['왜군 창병', 'wae_spear', 'aggro'], ['왜군 조총병', 'wae_gun', 'shoot'], ['낭인 무사', 'wae_ronin', 'aggro'], ['왜군 첩자', 'wae_ninja', 'aggro'],
    ['왜군 깃발병', 'wae_flag', 'aggro'], ['왜군 북잡이', 'wae_drum', 'aggro'], ['왜군 승병', 'wae_monk', 'aggro'], ['왜장 무사', 'wae_samurai', 'aggro'], ['왜군 조총대장', 'wae_captain', 'shoot'], ['왜군 기마무사', 'wae_cavalry', 'aggro']];
  /* v146 선생님 그림: 도트로만 그리던 장승 3종 · 구미호 5종 → 그림 (img/v79/dot_*.png, 선생님 그림에서 잘라 배경 지움 · 모두 오른쪽을 봄) */
  /* v341 선생님 12/15 "전체 던전 및 일반 몬스터들 전체 다하자": 일반 몬스터 = Gemini 영상(한 영상에 8마리, 4×2 칸)에서 뽑은 동작 띠 그림
   *  그림 이름: [동작 띠 그림(img/v79), 한 장 너비, 높이, 서 있기 장수, 공격 장수, 발 y, 몸 가운데 x, 서 있을 때 몸 높이]  (game.js drawMon 의 vmDraw · 도구 gogo-work 작업도구/모션/gridcut.py) */
  /* v354 던전 보스 영상 장면: 서 있기 그림 이름(frames.idle): [접두어, 서 있기, 공격, 마법 장수, 줄인 배율(없으면 1)] · 그림 {접두어}_vidl1~ · _vatk1~ · _vcast1~ (game.js dbvF) */
  const DBV = {
    lb_g1_1: ['lb_g1', 9, 12, 13, 0.62, 8],   // 고순
    pj_g2_1: ['pj_g2', 9, 12, 13, 0.62, 8],   // 마초
    pj_g3_1: ['pj_g3', 9, 12, 13, 0.62, 8],   // 위연
    pj_g1_1: ['pj_g1', 9, 12, 13, 0.62, 8],   // 황충
    pj_g0_1: ['pj_g0', 9, 12, 13, 0.62, 8],   // 조운
    hy_g3_1: ['hy_g3', 9, 12, 13, 0.62, 8],   // 범증
    hy_g0_1: ['hy_g0', 9, 12, 13, 0.62, 8],   // 용저
    hy_g2_1: ['hy_g2', 9, 12, 13, 0.62, 8],   // 계포
    hy_g1_1: ['hy_g1', 9, 12, 13, 0.62, 8],   // 종리매
    lb_g2_1: ['lb_g2', 9, 12, 13, 0.62, 8],   // 진궁
    lb_g0_1: ['lb_g0', 9, 12, 13, 0.62, 8],   // 화웅
    cc_g3_1: ['cc_g3', 9, 12, 13, 0.62, 8],   // 허저
    cc_g2_1: ['cc_g2', 9, 12, 13, 0.62, 8],   // 장합
    cc_g1_1: ['cc_g1', 9, 12, 13, 0.62, 8],   // 장료
    cc_g0_1: ['cc_g0', 9, 12, 13, 0.62, 8],   // 하후돈
    cc_a1_1: ['cc_a1', 9, 12, 13, 0.62, 8],   // 관우
    hy_boss_1: ['hy_boss', 9, 12, 13, 0.62, 8],   // 항우
    lb_g3_1: ['lb_g3', 9, 12, 13, 0.62, 8],   // 적토마
    pj_boss_1: ['pj_boss', 9, 12, 13, 0.62, 8],   // 와룡
    cc_a2_1: ['cc_a2', 9, 12, 13, 0.62, 8],   // 장비
    cc_a0_1: ['cc_a0', 9, 12, 13, 0.62, 8],   // 유비
    lb_boss_1: ['lb_boss', 9, 12, 13, 0.62, 8],   // 여포
    cc_boss_1: ['cc_boss', 9, 12, 13, 0.62, 8],   // 조조 (12/28 영상)
    sx_yo_idle: ['sx_yo', 10, 11, 12, 0.5],   // 검은 요괴 (v411)
    imugi: ['imugi', 11, 9, 15, 0.5],   // 충주 용소의 이무기 (12/20)
    bs_boss_idle1: ['bsboss', 10, 11, 14, 0.5],   // 부산 도요토미 히데요시의 원혼 (12/20)
    bs_tiger_idle1: ['bstg', 9, 9, 11, 0.5],   // 부산 호랑이 요괴 (12/20)
    bs_g3_idle1: ['bsg3', 9, 12, 13, 0.5],   // 부산 이시다 미쓰나리 (12/20)
    bs_g1_idle1: ['bsg1', 10, 11, 15, 0.5],   // 부산 나베시마 나오시게 (12/20)
    bs_g2_idle1: ['bsg2', 9, 10, 15, 0.5],   // 부산 모리 데루모토 (12/20)
    bs_g0_idle1: ['bsg0', 9, 10, 13, 0.5],   // 부산 가토 기요마사 (12/20)
    dr_g3_idle1: ['drg3', 9, 13, 12, 0.5],   // 동래 소 요시토시 (12/19)
    dr_g2_idle1: ['drg2', 9, 10, 14, 0.5],   // 동래 오무라 요시아키 (12/19)
    dr_g1_idle1: ['drg1', 9, 10, 11, 0.5],   // 동래 아리마 하루노부 (12/19)
    dr_g0_idle1: ['drg0', 9, 12, 12, 0.5],   // 동래 마쓰라 시게노부 (12/19)
    dr_boss_idle1: ['drboss', 11, 10, 15, 0.5],   // 동래 고니시 유키나가 (12/19)
    hell1_guard: ['hg1', 9, 12, 12, 0.5],   // 우두 옥졸
    hell2_judge: ['hj2', 9, 12, 12, 0.5],   // 화탕 판관
    hell10_judge: ['hj10', 9, 12, 14, 0.5],   // 흑암 판관
    hell10_guard: ['hg10', 9, 12, 13, 0.5],   // 그림자 옥졸
    hell9_judge: ['hj9', 9, 12, 14, 0.5],   // 풍도 판관
    hell9_guard: ['hg9', 9, 12, 13, 0.5],   // 바람주머니 옥졸
    hell8_judge: ['hj8', 9, 12, 13, 0.5],   // 철상 판관
    hell8_guard: ['hg8', 9, 13, 13, 0.5],   // 쇠갑옷 옥졸
    hell7_judge: ['hj7', 9, 12, 13, 0.5],   // 거해 판관
    hell7_guard: ['hg7', 9, 12, 13, 0.5],   // 톱 옥졸
    hell6_judge: ['hj6', 9, 12, 12, 0.5],   // 독사 판관
    hell6_guard: ['hg6', 9, 12, 13, 0.5],   // 뱀팔 옥졸
    hell5_judge: ['hj5', 9, 10, 12, 0.5],   // 발설 판관
    hell5_guard: ['hg5', 9, 9, 13, 0.5],   // 천둥 옥졸
    hell4_judge: ['hj4', 9, 12, 13, 0.5],   // 검수 판관
    hell4_guard: ['hg4', 8, 10, 13, 0.5],   // 까마귀 옥졸
    hell3_judge: ['hj3', 10, 12, 13, 0.5],   // 한빙 판관
    hell3_guard: ['hg3', 9, 11, 13, 0.5],   // 얼음 옥졸
    hell1_judge: ['hj1', 10, 9, 13, 0.5],   // 도산 판관
    hell2_guard: ['hg2', 9, 10, 12, 0.5],   // 마두 옥졸
    hell8_stand: ['hk8', 10, 8, 13, 0.5],   // 평등대왕
    hell10_stand: ['hk10', 10, 11, 13, 0.5],   // 오도전륜대왕
    hell9_stand: ['hk9', 10, 10, 13, 0.5],   // 도시대왕
    hell7_stand: ['hk7', 11, 10, 11, 0.5],   // 태산대왕
    hell6_stand: ['hk6', 9, 12, 11, 0.5],   // 변성대왕
    hell5_stand: ['hk5', 9, 10, 11, 0.5],   // 염라대왕
    hell4_stand: ['hk4', 11, 10, 11, 0.5],   // 오관대왕
    hell3_stand: ['hk3', 10, 12, 11, 0.5],   // 송제대왕
    hell2_stand: ['hk2', 9, 9, 12, 0.5],   // 초강대왕
    hell1_stand: ['hk1', 9, 12, 14, 0.5],   // 진광대왕
    tg_b8_idle: ['tg_b8', 9, 8, 12, 0.5],   // 시간을 삼킨 요괴왕
    tg_b7_idle: ['tg_b7', 10, 12, 11, 0.5],   // 천 개의 눈 요괴
    tg_b6_idle: ['tg_b6', 10, 11, 12, 0.5],   // 그림자 무리의 왕
    tg_b5_idle: ['tg_b5', 10, 10, 12, 0.5],   // 소리를 삼키는 요괴
    tg_b4_idle: ['tg_b4', 10, 11, 12, 0.5],   // 어둠을 마시는 그림자 요괴
    tg_b3_idle: ['tg_b3', 10, 11, 12, 0.5],   // 시간 먹는 철갑 고래 요괴
    tg_b2_idle: ['tg_b2', 10, 10, 9, 0.5],   // 시간을 부수는 거인 요괴
    tg_b1_idle: ['tg_b1', 10, 10, 12, 0.5],   // 되살아나는 망령 요괴
    cj_g2: ['cj_g2', 10, 9, 12, 0.5],   // 불가사리
    cj_g3: ['cj_g3', 10, 11, 12, 0.5],   // 어둑시니
    cj_g1: ['cj_g1', 10, 11, 11, 0.5],   // 도깨비 장군
    cj_g0: ['cj_g0', 11, 11, 12, 0.5],   // 구미호
    jj_g2: ['jj_g2', 15, 10, 11, 0.5],   // 고바야카와 다카카게
    jj_g1: ['jj_g1', 15, 11, 17, 0.5],   // 깃카와 히로이에
    jj_g0: ['jj_g0', 15, 10, 15, 0.5],   // 구로다 나가마사
    jj_boss: ['jj_boss', 15, 10, 11, 0.5],   // 우키타 히데이에
    ys_g9: ['ys_g9', 15, 10, 13, 0.5],   // 시마즈 요시히로
    ys_g8: ['ys_g8', 15, 11, 15, 0.5],   // 데라자와 히로타카
    ys_g7: ['ys_g7', 15, 10, 16, 0.5],   // 다치바나 무네시게
    ys_g6: ['ys_g6', 15, 9, 16, 0.5],   // 간 미치나가
    ys_g5: ['ys_g5', 15, 9, 15, 0.5],   // 구루시마 미치후사
    ys_g4: ['ys_g4', 15, 9, 14, 0.5],   // 가토 요시아키
    ys_g3: ['ys_g3', 15, 9, 15, 0.5],   // 구키 요시타카
    ys_g2: ['ys_g2', 15, 9, 15, 0.5],   // 구루시마 미치유키
    ys_boss: ['ys_boss', 15, 10, 14, 0.5],   // 와키자카 야스하루
    ys_g1: ['ys_g1', 15, 9, 13, 0.5],   // 도도 다카토라
    sx_king_idle: ['sx_king', 15, 9, 16, 0.6],   // 광개토대왕
    sx_hm: ['sx_hm', 15, 8, 9, 0.45],   // 현무
    sx_jj: ['sx_jj', 15, 7, 8, 0.5],   // 주작
    sx_cr: ['sx_cr', 14, 8, 9, 0.5],   // 청룡
    sx_bh: ['sx_bh', 14, 8, 8, 0.45],   // 백호
  };
  const RBV = {   /* v343 지역 보스 영상 장면 수: 지역번호: [서 있기, 공격, 마법] */
    0: [13, 8, 9],
    1: [14, 9, 11],
    2: [15, 9, 9],
    3: [15, 9, 11],
    4: [15, 9, 11],
    5: [15, 9, 10],
    6: [15, 9, 7],
    7: [14, 9, 9],
    8: [14, 9, 11],
  };
  /* v462·v463 3D 로 새로 그린 지역 보스 움직임 (그림 rb{지역번호}_3{자세}{장}.webp · 도구 gogo-work 작업도구/RPG3D순간/움직임/)
   *  px = 그림 속 몸 키(픽셀) · st = 반 걸음 거리(몸 키의 배수) · ic = 내리치기 시작부터 닿을 때까지(초) · 자세: [장수, 발밑 x, 발밑 y]
   *  idle 서기 · walk 걷기 · up 공격 앞동작 · atk 내리치기 · cin→cast(되풀이)→cout 마법 · hit 맞음 */
  const RB3 = {
    0: { px: 215, st: 0.42, ic: 0.235, idle: [16, 121.6, 218.4], walk: [12, 149.6, 288.4], up: [5, 161.6, 208.4], atk: [12, 175.6, 323.4], cin: [5, 193.6, 235.4], cast: [10, 163.6, 252.4], cout: [4, 194.6, 233.4], hit: [6, 129.6, 220.4] },
    1: { px: 215, st: 0.27, ic: 0.115, idle: [16, 85.0, 217.6], walk: [12, 120.0, 210.6], up: [6, 137.0, 284.6], atk: [11, 137.0, 267.6], cin: [5, 162.0, 222.6], cast: [8, 144.0, 227.6], cout: [4, 158.0, 215.6], hit: [5, 87.0, 218.6] },
    2: { px: 215, st: 0.17, ic: 0.115, idle: [16, 127.0, 210.1], walk: [12, 145.0, 214.1], up: [5, 138.0, 279.1], atk: [11, 138.0, 277.1], cin: [5, 190.0, 250.1], cast: [10, 162.0, 257.1], cout: [4, 192.0, 238.1], hit: [6, 128.0, 208.1] },
    3: { px: 215, st: 0.16, ic: 0.115, idle: [16, 109.2, 230.0], walk: [12, 120.2, 232.0], up: [5, 125.2, 276.0], atk: [11, 125.2, 251.0], cin: [5, 173.2, 272.0], cast: [8, 149.2, 276.0], cout: [4, 175.2, 262.0], hit: [5, 142.2, 244.0] },
    4: { px: 215, st: 0.255, ic: 0.115, idle: [16, 100.8, 212.0], walk: [12, 125.8, 207.0], up: [6, 149.8, 284.0], atk: [11, 152.8, 278.0], cin: [6, 131.8, 392.0], cast: [9, 137.8, 395.0], cout: [4, 103.8, 381.0], hit: [5, 98.8, 212.0] },
    5: { px: 215, st: 0.27, ic: 0.115, idle: [16, 72.2, 212.0], walk: [12, 93.2, 204.0], up: [5, 121.2, 235.0], atk: [11, 114.2, 228.0], cin: [5, 158.2, 228.0], cast: [8, 141.2, 235.0], cout: [4, 160.2, 216.0], hit: [5, 79.2, 211.0] },
    6: { px: 215, st: 0.25, ic: 0.115, idle: [16, 139.0, 211.0], walk: [12, 142.0, 202.0], up: [5, 138.0, 249.0], atk: [11, 138.0, 228.0], cin: [5, 160.0, 219.0], cast: [8, 142.0, 219.0], cout: [4, 157.0, 218.0], hit: [5, 140.0, 227.0] },
    7: { px: 230, st: 0.27, ic: 0.115, idle: [16, 121.0, 238.0], walk: [12, 152.0, 231.0], up: [5, 174.0, 376.0], atk: [10, 174.0, 370.0], cin: [5, 153.0, 285.0], cast: [8, 169.0, 396.0], cout: [4, 147.0, 291.0], hit: [5, 96.0, 235.0] },
    8: { px: 215, st: 0.3, ic: 0.115, idle: [16, 159.2, 213.0], walk: [12, 154.2, 215.0], up: [5, 165.2, 230.0], atk: [10, 165.2, 230.0], cin: [5, 207.2, 238.0], cast: [8, 141.2, 214.0], cout: [4, 141.2, 203.0], hit: [5, 146.2, 203.0] },
  };
  const VMON = {   /* 열쇠 = 그림 이름 (img79 · img · 'mon_r지역_칸') */
    'mon_r0_0': ['vm_r0_0', 180, 123, 18, 12, 121, 74, 92], 'mon_r0_1': ['vm_r0_1', 107, 106, 18, 12, 104, 41, 100], 'mon_r0_2': ['vm_r0_2', 138, 107, 18, 12, 105, 59, 100],
    'mon_r0_4': ['vm_r0_3', 95, 105, 18, 12, 104, 41, 100], 'mon_r0_5': ['vm_r0_4', 169, 99, 18, 12, 97, 73, 94], 'mon_r0_6': ['vm_r0_5', 205, 138, 18, 12, 136, 101, 86],
    'mon_r0_8': ['vm_r0_6', 120, 107, 18, 12, 105, 40, 100], 'dot_jang8': ['vm_r0_7', 175, 139, 18, 12, 136, 95, 128],
    /* g01 */ 'mon_r1_0': ['vm_mon_r1_0', 179, 101, 18, 12, 98, 73, 94], 'mon_r1_1': ['vm_mon_r1_1', 157, 103, 18, 12, 102, 78, 100], 'mon_r1_2': ['vm_mon_r1_2', 126, 112, 18, 12, 109, 46, 100], 'mon_r1_3': ['vm_mon_r1_3', 192, 118, 18, 12, 108, 106, 86], 'dot_fox15': ['vm_dot_fox15', 197, 151, 18, 12, 149, 89, 142], 'mon_r1_6': ['vm_mon_r1_6', 160, 114, 18, 12, 110, 80, 100], 'mon_r1_8': ['vm_mon_r1_8', 138, 106, 18, 12, 105, 48, 100], 'mon_r2_0': ['vm_mon_r2_0', 147, 103, 18, 12, 102, 62, 92],
    /* g05 */ 'mon_r5_4': ['vm_mon_r5_4', 138, 114, 18, 12, 110, 58, 100], 'mon_r5_5': ['vm_mon_r5_5', 152, 108, 18, 12, 107, 72, 100], 'mon_r5_7': ['vm_mon_r5_7', 160, 118, 18, 12, 117, 80, 100], 'mon_r6_0': ['vm_mon_r6_0', 154, 148, 18, 12, 123, 75, 92], 'mon_r6_1': ['vm_mon_r6_1', 143, 107, 18, 12, 106, 63, 100], 'mon_r6_2': ['vm_mon_r6_2', 197, 118, 18, 12, 115, 103, 86], 'dot_fox64': ['vm_dot_fox64', 205, 151, 18, 12, 146, 98, 140], 'mon_r6_4': ['vm_mon_r6_4', 213, 132, 18, 12, 125, 107, 94],
    /* g02 */ 'mon_r2_2': ['vm_mon_r2_2', 143, 110, 18, 12, 109, 64, 100], 'mon_r2_3': ['vm_mon_r2_3', 160, 103, 18, 12, 109, 80, 100], 'mon_r2_4': ['vm_mon_r2_4', 175, 98, 18, 12, 97, 69, 94], 'dot_fox26': ['vm_dot_fox26', 199, 153, 18, 12, 148, 93, 144], 'mon_r2_6': ['vm_mon_r2_6', 182, 102, 18, 12, 100, 82, 113], 'mon_r2_7': ['vm_mon_r2_7', 158, 120, 18, 12, 108, 78, 100], 'mon_r3_0': ['vm_mon_r3_0', 183, 174, 18, 12, 167, 85, 92], 'dot_jang33': ['vm_dot_jang33', 204, 179, 18, 12, 178, 106, 142],
    /* g06 */ 'mon_r6_6': ['vm_mon_r6_6', 127, 107, 18, 12, 106, 47, 100], 'mon_r6_8': ['vm_mon_r6_8', 158, 109, 18, 12, 108, 78, 100], 'mon_r7_0': ['vm_mon_r7_0', 201, 129, 18, 12, 127, 107, 92], 'mon_r7_1': ['vm_mon_r7_1', 158, 116, 18, 12, 108, 78, 100], 'mon_r7_2': ['vm_mon_r7_2', 171, 107, 18, 12, 114, 66, 86], 'dot_fox75': ['vm_dot_fox75', 213, 159, 18, 12, 151, 107, 144], 'mon_r7_5': ['vm_mon_r7_5', 126, 110, 18, 12, 107, 46, 100], 'mon_r7_6': ['vm_mon_r7_6', 159, 126, 18, 12, 125, 80, 120],
    /* g03 */ 'mon_r3_3': ['vm_mon_r3_3', 148, 116, 18, 12, 115, 68, 100], 'mon_r3_4': ['vm_mon_r3_4', 173, 99, 18, 12, 98, 71, 94], 'mon_r3_6': ['vm_mon_r3_6', 142, 109, 18, 12, 108, 62, 100], 'mon_r3_7': ['vm_mon_r3_7', 160, 106, 18, 12, 104, 80, 100], 'mon_r3_8': ['vm_mon_r3_8', 149, 120, 18, 12, 118, 79, 78], 'mon_r4_0': ['vm_mon_r4_0', 203, 131, 18, 12, 128, 96, 92], 'mon_r4_1': ['vm_mon_r4_1', 126, 107, 18, 12, 106, 46, 100], 'dot_jang43': ['vm_dot_jang43', 203, 152, 18, 12, 151, 107, 144],
    /* g07 */ 'mon_r7_7': ['vm_mon_r7_7', 128, 108, 18, 12, 106, 49, 100], 'mon_r8_1': ['vm_mon_r8_1', 212, 114, 18, 12, 110, 106, 86], 'mon_r8_2': ['vm_mon_r8_2', 157, 107, 18, 12, 105, 78, 100], 'mon_r8_4': ['vm_mon_r8_4', 150, 107, 18, 12, 106, 80, 100], 'mon_r8_5': ['vm_mon_r8_5', 123, 106, 18, 12, 106, 61, 76], 'mon_r8_6': ['vm_mon_r8_6', 142, 108, 18, 12, 107, 60, 100], 'mon_r8_7': ['vm_mon_r8_7', 123, 102, 18, 12, 101, 41, 100], 'wae_bow': ['vm_wae_bow', 299, 228, 18, 12, 226, 156, 224],
    /* g04 */ 'mon_r4_3': ['vm_mon_r4_3', 159, 156, 18, 12, 155, 77, 84], 'mon_r4_4': ['vm_mon_r4_4', 212, 98, 18, 12, 97, 106, 94], 'mon_r4_6': ['vm_mon_r4_6', 150, 115, 18, 12, 113, 75, 100], 'mon_r4_8': ['vm_mon_r4_8', 143, 109, 18, 12, 108, 63, 100], 'mon_r5_0': ['vm_mon_r5_0', 150, 147, 18, 12, 114, 56, 92], 'mon_r5_1': ['vm_mon_r5_1', 181, 120, 18, 12, 118, 106, 86], 'mon_r5_2': ['vm_mon_r5_2', 160, 112, 18, 12, 109, 80, 100], 'dot_fox54': ['vm_dot_fox54', 209, 149, 18, 12, 147, 106, 144],
    /* g08 */ 'wae_gun': ['vm_wae_gun', 440, 272, 18, 12, 268, 132, 224], 'wae_spear': ['vm_wae_spear', 514, 260, 18, 12, 256, 275, 224], 'wae_ronin': ['vm_wae_ronin', 320, 234, 18, 12, 232, 160, 224], 'wae_flag': ['vm_wae_flag', 293, 242, 18, 12, 240, 144, 224], 'wae_drum': ['vm_wae_drum', 298, 234, 18, 12, 226, 140, 224], 'wae_monk': ['vm_wae_monk', 588, 374, 18, 12, 332, 268, 224], 'wae_samurai': ['vm_wae_samurai', 320, 274, 18, 12, 258, 160, 224], 'wae_ninja': ['vm_wae_ninja', 566, 266, 18, 12, 260, 246, 224],
    /* g09 */ 'wae_captain': ['vm_wae_captain', 291, 244, 18, 12, 243, 137, 224], 'wae_cavalry': ['vm_wae_cavalry', 300, 231, 18, 12, 227, 169, 224], 'wae_general': ['vm_wae_general', 301, 281, 18, 12, 278, 139, 224], 'hell1_mob': ['vm_hell1_mob', 326, 242, 18, 12, 240, 163, 224], 'hell1_mob2': ['vm_hell1_mob2', 329, 253, 18, 12, 251, 164, 224], 'hell2_mob': ['vm_hell2_mob', 232, 234, 18, 12, 232, 73, 224], 'hell2_mob2': ['vm_hell2_mob2', 320, 250, 18, 12, 248, 158, 224], 'hell3_mob': ['vm_hell3_mob', 284, 258, 18, 12, 256, 131, 224],
    /* g10 */ 'hell3_mob2': ['vm_hell3_mob2', 321, 247, 18, 12, 245, 161, 224], 'hell4_mob': ['vm_hell4_mob', 290, 235, 18, 12, 232, 130, 224], 'hell4_mob2': ['vm_hell4_mob2', 544, 334, 18, 12, 318, 226, 224], 'hell5_mob': ['vm_hell5_mob', 634, 658, 18, 12, 648, 319, 224], 'hell5_mob2': ['vm_hell5_mob2', 596, 620, 18, 12, 608, 276, 224], 'hell6_mob': ['vm_hell6_mob', 323, 324, 18, 12, 322, 161, 224], 'hell6_mob2': ['vm_hell6_mob2', 280, 238, 18, 12, 232, 133, 224], 'hell7_mob': ['vm_hell7_mob', 306, 238, 18, 12, 234, 145, 224],
    /* g11 */ 'hell7_mob2': ['vm_hell7_mob2', 281, 237, 18, 12, 228, 123, 224], 'hell8_mob': ['vm_hell8_mob', 320, 239, 18, 12, 230, 160, 224], 'hell8_mob2': ['vm_hell8_mob2', 436, 259, 18, 12, 253, 204, 224], 'hell9_mob': ['vm_hell9_mob', 287, 233, 18, 12, 231, 138, 224], 'hell9_mob2': ['vm_hell9_mob2', 319, 240, 18, 12, 226, 160, 224], 'hell10_mob': ['vm_hell10_mob', 361, 298, 18, 12, 231, 182, 224], 'hell10_mob2': ['vm_hell10_mob2', 208, 242, 18, 12, 240, 106, 224],
  };
  /* v427 몬스터 모션 점검: 시트에 섞인 옆 칸 조각(뒤에서 날아오는 불덩이 등)·반투명 별 표시를 지운 새 시트(_c)와, 공격 때 보여 줄 장면 번호 (섞인 장면은 건너뜀) */
  const VMON_FIX = {   /* 열쇠: [새 시트가 있으면 1, 공격 장면 번호(시트 전체에서 0부터) 또는 0 = 그대로] */
    mon_r6_4: [1, [18, 19, 19, 24, 24, 25, 26, 27, 28, 29]], mon_r1_3: [1, [18, 19, 21, 22, 22, 27, 28, 29]], mon_r5_1: [1, [18, 19, 20, 20, 25, 26, 27, 28, 29]],
    mon_r8_1: [1, [18, 19, 20, 20, 22, 22, 28, 29]], mon_r8_4: [1, [18, 19, 20, 21, 22, 23, 29, 29, 29, 18]], mon_r7_0: [1, [16, 17, 28, 28, 28, 29, 29]],
    dot_jang43: [1, [17, 19, 20, 22, 23, 24, 26, 27, 28, 29]], hell8_mob: [1, [16, 17, 20, 20, 21, 22, 23, 24, 25, 26]], hell10_mob: [1, 0],
    wae_ninja: [1, [18, 19, 20, 21, 22, 23, 25, 26, 27, 28, 29]], wae_bow: [1, [18, 19, 20, 21, 22, 23, 24, 28, 29]],
    dot_fox75: [0, [17, 16, 25, 25, 26, 26, 27, 28, 29]], mon_r2_3: [0, [18, 19, 20, 21, 22, 22, 24, 25, 26, 27, 28, 29]], hell2_mob2: [0, [18, 19, 19, 20, 20, 21, 21, 22, 22]],
    wae_spear: [0, [18, 19, 20, 24, 25, 26, 27, 28, 29]], hell10_mob2: [0, [18, 19, 20, 21, 22, 22, 25, 26, 27, 28, 29]]
  };
  Object.keys(VMON_FIX).forEach(k => { const V = VMON[k], F = VMON_FIX[k]; if (!V) return; if (F[0]) V[0] += '_c'; if (F[1]) V[8] = F[1]; });
  /* v427 왼쪽을 보고 그려진 보스 (다른 그림은 모두 오른쪽) — 그대로 두면 플레이어를 등지고 반대쪽을 때림 */
  const ARTL = { hell3_stand: 1, tg_b3_idle: 1, tg_b5_idle: 1, jj_g0: 1, ys_g8: 1, ys_g2: 1, bs_boss_idle1: 1 };
  const DOT_IMG = { '장승 요괴': ['dot_jang8', 60], '강가 장승': ['dot_jang33', 60], '산성 장승': ['dot_jang43', 60],
    '구미호': ['dot_fox15', 58], '잿빛 여우 요괴': ['dot_fox26', 58], '설산 구미호': ['dot_fox54', 58], '보라 구미호': ['dot_fox64', 58], '하늘 구미호': ['dot_fox75', 58] };
  MAPS.forEach(m => { const d = m.kind === 'field' && !m.hell && m.mon && DOT_IMG[m.mon.name]; if (d) { m.mon.img79 = d[0]; m.mon.h = d[1]; } });
  MAPS.forEach(m => {
    if (m.kind !== 'field' || m.hell || !m.mon) return;
    if (WAE_IMG[m.mon.name]) { m.mon.img79 = WAE_IMG[m.mon.name]; if (m.mon.img79 === 'wae_cavalry') m.mon.h = 72; }
    // v83 선생님: 왜군이 잘 안 보임 → 보스 사냥터 말고는 모든 사냥터에 왜군이 섞여 나옴 (지역마다 그 지역다운 왜군 · '왜' 사냥터는 더 많이)
    if (!m.boss) {
      const RP = [['wae_bow', 'wae_spear', 'wae_ronin'], ['wae_spear', 'wae_gun', 'wae_bow'], ['wae_ronin', 'wae_gun', 'wae_flag'], ['wae_flag', 'wae_gun', 'wae_ninja'], ['wae_drum', 'wae_monk', 'wae_gun'],
        ['wae_samurai', 'wae_gun', 'wae_monk'], ['wae_ninja', 'wae_samurai', 'wae_captain'], ['wae_captain', 'wae_cavalry', 'wae_samurai'], ['wae_samurai', 'wae_cavalry', 'wae_gun']][m.region];
      const pick = RP.filter(n => n !== m.mon.img79), im = pick[m.no % pick.length], w = WAE_MIX.find(x => x[1] === im);
      m.mix = /왜/.test(m.name) ? 3 : 4;   // 12마리 중 3마리마다 1 (= 4마리) · 4마리마다 1 (= 3마리)
      m.mon2 = { name: w[0], img79: w[1], h: w[1] === 'wae_cavalry' ? 72 : 64, shape: w[2] === 'shoot' ? 'gunner' : 'ashigaru', colors: { a: '#3A4260', b: '#22283E', c: '#F0C8A0', d: '#D2343A' }, kind: w[2], ri: m.region, k: 0, dot: true };
    }
  });

  /* ---------------- v69 저승 던전 (임진왜란 뒤 저승 이야기) ----------------
   *  Lv.100 이 되면 마지막 마을(부산) 큰길에 '저승차사 강림' 이 나타나 저승문을 열어 줌
   *  관문 10개 × 단계 5개 (g-1 ~ g-5). 지금은 1관문(도산지옥 · 진광대왕)만 — 2관문부터는 gates 에 더하면 됨
   *  단계 s 의 몬스터 레벨 = 100 + (관문-1)×5 + s (플레이어 만렙은 100 그대로 → 레벨 차이만큼 주는 피해가 줄어 어려워짐)
   *   s=1·2 : 몬스터 kills 마리 잡으면 통과
   *   s=3   : kills 마리 → 옥졸(같은 레벨 보스) 등장 → 잡으면 통과
   *   s=4   : kills 마리 → 판관(같은 레벨 보스) 등장 → 잡으면 통과
   *   s=5   : 작은 몬스터 없이 관문 대왕만 (단계 레벨 + 5 = 1관문 110)
   *  랭킹 점수: 지옥을 하나라도 깨면 1000 + 깬 단계 번호(1-1 = 1 … 1-5 = 5, 2-1 = 6 …) → 랭킹에 '지옥 1-3' 처럼 보임 (settings.js scoreText) */
  const HELL = {
    kills: 50, bossPlus: 5, midPlus: 3, maxMonLv: 160, bossCdMin: 3,   /* v251 선생님 11/30 23:08: 5분 → 3분 · v250: 관문 보스(옥졸·판관·대왕)는 잡고 나면 3분 뒤에 다시 나옴 (지도를 나갔다 와도 그대로 · S.hellCd) */
    /* 속성: 관문마다 지옥 컨셉에 맞는 원소. 같은 원소 마법은 피해 ×0.7, 약점 원소 마법은 ×1.3. 몬스터의 탄·보스 기술도 이 원소
     *  계획: 1 도산(칼산)=땅 · 2 화탕(끓는 물)=불 · 3 한빙(얼음)=물 · 4 검수(칼나무)=바람 · 5 발설(혀)=번개 · 6 독사=땅 · 7 거해(톱)=번개 · 8 철상(쇠 침상)=불 · 9 풍도(바람)=바람 · 10 흑암(어둠)=빛의 반대(약점 빛) */
    weak: { fire: 'water', water: 'thunder', thunder: 'earth', earth: 'wind', wind: 'fire', light: 'thunder', dark: 'light' },   // v79 10관문 흑암 = 어둠(약점 빛)
    resist: 0.7, weakMul: 1.3,
    /* 보스 기술 (game.js bossSkill): slam 내려찍기 · charge 돌진 · blades 칼비(땅에서 칼날이 솟음) · ring 사방 탄 · fan 부채꼴 탄 · summon 망령 부르기
     *  체력이 절반 아래면 '분노': 기술을 더 자주, 더 많이 씀 */   // midPlus = 옥졸·판관 레벨 = 단계 레벨 + 3 (1-3 옥졸 106 · 1-4 판관 107)
    npc: { name: '저승차사 강림', img: 'npc_hell', h: 70, color: '#B8A8FF', av: { skin: 's3', hair: 'h_spiky', top: 't_suit', bottom: 'b_armor', shoes: 'sh_black', back: 'bk_cape' },
      hello: ['칠 년 치 혼이 하루에 몰려왔네. 저승도 전쟁터일세.', '산 몸으로 저승에 들어갈 수 있는 이는 자네뿐이야.', '열 관문의 대왕들이 자네를 시험할 걸세. 각오는 됐는가?'],
      lines: ['…저승문이 흔들리고 있어.', '명부를 되찾아야 하네.', '레벨 100이 되면 다시 오게.'] },
    story: [
      '시간이 뒤섞이자 임진년부터 칠 년 동안 죽은 혼이 하루에 저승으로 몰려왔습니다. 그 바람에 저승 열 관문이 모두 어지러워졌습니다.',
      '그 틈에 <b>시간을 삼킨 요괴왕</b>의 꾐에 넘어간 왜장의 원혼이 저승 관청에 숨어들어, 사람마다 선악과 삶의 시간을 적은 <b>명부</b>를 훔쳐 갔습니다. 명부가 없으니 판결은 뒤죽박죽이고, 억울한 백성의 혼은 저승길을 떠돌고 있습니다.',
      '흑룡 이무기를 물리친 당신에게 저승차사 강림이 찾아와 부탁합니다. "산 몸으로 열 관문을 지나 대왕들의 시험을 이기고, 명부를 되찾아 저승의 질서를 바로잡아 주게."',
      '관문마다 다섯 단계가 있습니다. 앞의 단계에서는 떠도는 망령을, 셋째 단계에서는 관문의 옥졸을, 넷째 단계에서는 판관을, 마지막 다섯째 단계에서는 관문의 대왕을 만나게 됩니다.'
    ],
    gates: [
      { no: 1, king: '진광대왕', hell: '도산지옥', short: '칼산', day: '첫 7일', el: 'earth',
        about: '죽은 지 첫 7일에 지나는 관문. 생명을 함부로 한 죄를 묻고, 죄 지은 혼은 칼날이 박힌 산을 맨발로 오릅니다. 지금은 전쟁에서 칼에 쓰러진 혼들이 칼산을 메우고 있습니다.',
        stageName: ['칼산 기슭', '칼날 비탈', '옥졸의 길목', '판관의 심문대', '진광대왕 전'],
        mob: { name: '칼산 망령', img: 'hell1_mob', art: 'h_wraith', shape: 'ghost', colors: { a: '#B8C8E8', b: '#5A6A90', c: '#F0F4FF', d: '#FF5A5F' }, kind: 'aggro' },
        mob2: { name: '칼 든 원혼', img: 'hell1_mob2', art: 'h_soldier', shape: 'skeleton', colors: { a: '#D8D0C0', b: '#7A6A5A', c: '#FFF4E0', d: '#FF3A3A' }, kind: 'shoot' },
        guard: { name: '우두 옥졸', img: 'npc_guard', h: 68, img: 'hell1_guard', art: 'h_ox', shape: 'beast', colors: { a: '#7A3A2A', b: '#4A2018', c: '#E8C8A0', d: '#FFD23F' }, kind: 'boss', say: '소머리 옥졸이 쇠몽둥이를 들고 길을 막습니다!', skills: ['charge', 'slam'] },
        judge: { name: '도산 판관', img: 'hell1_judge', art: 'h_judge', shape: 'imp', colors: { a: '#3A3A7A', b: '#20204A', c: '#F0D8B0', d: '#FFD23F' }, kind: 'boss', say: '명부를 잃은 판관이 당신의 죄를 묻습니다!', skills: ['fan', 'ring', 'summon'] },
        boss: { name: '진광대왕', img: 'hell1_king', bh: 170, aura: true, baseCol: '#C83A3A', frames: { idle: 'hell1_stand', atk1: 'hell1_stand', atk2: 'hell1_stand', cast: 'hell1_stand', hit: 'hell1_stand', walk: ['hell1_walk1', 'hell1_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  art: 'h_king1', shape: 'golem', colors: { a: '#C83A3A', b: '#7A1A1A', c: '#FFD23F', d: '#FFF4C0' }, kind: 'boss', say: '첫째 관문의 대왕이 시험을 시작합니다!', skills: ['blades', 'ring', 'charge', 'summon', 'slam', 'bomb'] } },
      { no: 2, king: '초강대왕', hell: '화탕지옥', short: '화탕', day: '둘째 7일', el: 'fire',
        about: '둘째 7일에 지나는 관문. 남의 것을 빼앗은 죄를 묻고, 펄펄 끓는 가마솥이 줄지어 있습니다. 전쟁 중 마을을 불태운 혼들이 여기서 떠돌고 있습니다.',
        stageName: ['가마솥 거리', '끓는 물 다리', '마두 옥졸의 문', '화탕 판관의 뜰', '초강대왕 전'],
        mob: { name: '가마솥 불망령', img: 'hell2_mob', shape: 'ghost', colors: { a: '#FF8A3D', b: '#C83A1A', c: '#FFE0A0', d: '#FFD23F' }, kind: 'aggro' },
        mob2: { name: '불타는 원혼', img: 'hell2_mob2', shape: 'skeleton', colors: { a: '#FF6A3D', b: '#8A2B1A', c: '#FFD8A0', d: '#FFD23F' }, kind: 'shoot' },
        guard: { name: '마두 옥졸', img: 'hell2_guard', shape: 'beast', colors: { a: '#3A2A2A', b: '#1A1010', c: '#E8C8A0', d: '#FF6A3D' }, kind: 'boss', say: '말머리 옥졸이 삼지창을 겨눕니다!', skills: ['charge', 'fan', 'slam'] },
        judge: { name: '화탕 판관', img: 'hell2_judge', shape: 'imp', colors: { a: '#A82A2A', b: '#5A1414', c: '#F0D8B0', d: '#FFD23F' }, kind: 'boss', say: '화탕 판관이 부채로 불길을 일으킵니다!', skills: ['fan', 'ring', 'summon'] },
        boss: { name: '초강대왕', img: 'hell2_king', bh: 170, aura: true, baseCol: '#FF8A3D', frames: { idle: 'hell2_stand', atk1: 'hell2_stand', atk2: 'hell2_stand', cast: 'hell2_stand', hit: 'hell2_stand', walk: ['hell2_walk1', 'hell2_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#FF8A3D', b: '#A83A1A', c: '#FFD23F', d: '#FFF4C0' }, kind: 'boss', say: '둘째 관문의 대왕이 불길 속에서 일어납니다!', skills: ['ring', 'fan', 'charge', 'summon', 'slam', 'laser'] } },
      { no: 3, king: '송제대왕', hell: '한빙지옥', short: '한빙', day: '셋째 7일', el: 'water',
        about: '셋째 7일에 지나는 관문. 은혜를 저버린 죄를 묻고, 모든 것이 얼어붙은 얼음 벌판이 펼쳐집니다. 겨울 전투에서 얼어 죽은 혼들이 이곳을 헤맵니다.',
        stageName: ['얼음 벌판', '서리 골짜기', '얼음 옥졸의 굴', '한빙 판관의 얼음 대청', '송제대왕 전'],
        mob: { name: '서리 망령', img: 'hell3_mob', shape: 'ghost', colors: { a: '#BDE8FF', b: '#5AA8E0', c: '#FFFFFF', d: '#3BA8F5' }, kind: 'aggro' },
        mob2: { name: '얼어붙은 원혼', img: 'hell3_mob2', shape: 'skeleton', colors: { a: '#D8F0FF', b: '#5A8AB0', c: '#FFFFFF', d: '#3BA8F5' }, kind: 'shoot' },
        guard: { name: '얼음 옥졸', img: 'hell3_guard', shape: 'golem', colors: { a: '#7FC8F0', b: '#3A6A9A', c: '#E8F8FF', d: '#FFFFFF' }, kind: 'boss', say: '얼음 도깨비 옥졸이 고드름 몽둥이를 듭니다!', skills: ['slam', 'blades', 'charge'] },
        judge: { name: '한빙 판관', img: 'hell3_judge', shape: 'imp', colors: { a: '#5A9AD0', b: '#2A4A7A', c: '#F0E8D8', d: '#BDE8FF' }, kind: 'boss', say: '얼어붙은 명부를 든 판관이 노려봅니다!', skills: ['ring', 'fan', 'summon'] },
        boss: { name: '송제대왕', img: 'hell3_king', bh: 170, aura: true, baseCol: '#BDE8FF', frames: { idle: 'hell3_stand', atk1: 'hell3_stand', atk2: 'hell3_stand', cast: 'hell3_stand', hit: 'hell3_stand', walk: ['hell3_walk1', 'hell3_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#BDE8FF', b: '#5A8AC0', c: '#FFFFFF', d: '#3BA8F5' }, kind: 'boss', say: '셋째 관문의 대왕이 얼음 홀을 듭니다!', skills: ['blades', 'ring', 'fan', 'summon', 'slam', 'gaze'] } },
      { no: 4, king: '오관대왕', hell: '검수지옥', short: '검수', day: '넷째 7일', el: 'wind',
        about: '넷째 7일에 지나는 관문. 거짓 맹세를 한 죄를 묻고, 잎이 칼날인 나무 숲에 바람이 불 때마다 칼잎이 쏟아집니다.',
        stageName: ['칼잎 숲 어귀', '바람 부는 칼나무 길', '까마귀 옥졸의 둥지', '검수 판관의 정자', '오관대왕 전'],
        mob: { name: '칼나무 정령', img: 'hell4_mob', shape: 'plant', colors: { a: '#5AC88A', b: '#2E7A4A', c: '#E0F0E8', d: '#C8D0E0' }, kind: 'shoot' },
        mob2: { name: '회오리 망령', img: 'hell4_mob2', shape: 'ghost', colors: { a: '#B8F0D8', b: '#5AA88A', c: '#FFFFFF', d: '#7FE0C4' }, kind: 'aggro' },
        guard: { name: '까마귀 옥졸', img: 'hell4_guard', shape: 'bat', colors: { a: '#2A2A3A', b: '#14141E', c: '#E8E0D0', d: '#FFD23F' }, kind: 'boss', say: '까마귀머리 옥졸이 낫을 휘두릅니다!', skills: ['charge', 'blades', 'fan'] },
        judge: { name: '검수 판관', img: 'hell4_judge', shape: 'imp', colors: { a: '#3A9A6A', b: '#1A5A3A', c: '#F0D8B0', d: '#FFD23F' }, kind: 'boss', say: '깃털 붓을 든 판관이 바람을 일으킵니다!', skills: ['fan', 'ring', 'summon'] },
        boss: { name: '오관대왕', img: 'hell4_king', bh: 170, aura: true, baseCol: '#5AC88A', frames: { idle: 'hell4_stand', atk1: 'hell4_stand', atk2: 'hell4_stand', cast: 'hell4_stand', hit: 'hell4_stand', walk: ['hell4_walk1', 'hell4_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#5AC88A', b: '#2A7A4A', c: '#FFD23F', d: '#FFF4C0' }, kind: 'boss', say: '넷째 관문의 대왕이 칼잎 폭풍을 부릅니다!', skills: ['blades', 'fan', 'charge', 'summon', 'ring', 'windwall'] } },
      { no: 5, king: '염라대왕', hell: '발설지옥', short: '발설', day: '다섯째 7일', el: 'thunder',
        about: '다섯째 7일에 지나는 관문. 거짓말과 헐뜯은 죄를 묻습니다. 염라대왕의 업경대(거울)에는 살아서 한 일이 모두 비칩니다.',
        stageName: ['번개 구름길', '사슬 다리', '천둥 옥졸의 북', '발설 판관의 대청', '염라대왕 전'],
        mob: { name: '번개 망령', img: 'hell5_mob', shape: 'ghost', colors: { a: '#C8A8FF', b: '#6A4AC0', c: '#FFFFFF', d: '#FFE45C' }, kind: 'shoot' },
        mob2: { name: '거짓말쟁이 원혼', img: 'hell5_mob2', shape: 'imp', colors: { a: '#A86AE0', b: '#5A2A8A', c: '#FFE0F0', d: '#FFD23F' }, kind: 'aggro' },
        guard: { name: '천둥 옥졸', img: 'hell5_guard', shape: 'golem', colors: { a: '#6A5AD0', b: '#2A2A7A', c: '#E8E0FF', d: '#FFE45C' }, kind: 'boss', say: '북을 둘러멘 천둥 옥졸이 번개 망치를 듭니다!', skills: ['slam', 'ring', 'charge'] },
        judge: { name: '발설 판관', img: 'hell5_judge', shape: 'imp', colors: { a: '#7A3AB0', b: '#3A1A5A', c: '#F0D8B0', d: '#FFE45C' }, kind: 'boss', say: '번개 붓을 든 판관이 거짓을 밝힙니다!', skills: ['fan', 'ring', 'summon'] },
        boss: { name: '염라대왕', img: 'hell5_king', bh: 170, aura: true, baseCol: '#C8A8FF', frames: { idle: 'hell5_stand', atk1: 'hell5_stand', atk2: 'hell5_stand', cast: 'hell5_stand', hit: 'hell5_stand', walk: ['hell5_walk1', 'hell5_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#2A2A3A', b: '#14141E', c: '#FFD23F', d: '#C8A8FF' }, kind: 'boss', say: '업경대 앞의 염라대왕이 당신을 내려다봅니다!', skills: ['ring', 'blades', 'fan', 'charge', 'summon', 'slam', 'gaze', 'barrage'] } },
      { no: 6, king: '변성대왕', hell: '독사지옥', short: '독사', day: '여섯째 7일', el: 'earth',
        about: '여섯째 7일에 지나는 관문. 남을 해친 죄를 묻고, 독사가 우글거리는 늪 바위 길이 이어집니다.',
        stageName: ['독 이끼 길', '뱀 굴 입구', '뱀팔 옥졸의 굴', '독사 판관의 바위', '변성대왕 전'],
        mob: { name: '독사 망령', img: 'hell6_mob', shape: 'ghost', colors: { a: '#8AE08A', b: '#3A8A3A', c: '#E8FFE8', d: '#C8FF5A' }, kind: 'aggro' },
        mob2: { name: '뱀꼬리 원혼', img: 'hell6_mob2', shape: 'scorpion', colors: { a: '#6AB86A', b: '#2A5A2A', c: '#F0D8B0', d: '#C8FF5A' }, kind: 'shoot' },
        guard: { name: '뱀팔 옥졸', img: 'hell6_guard', shape: 'beast', colors: { a: '#4A8A4A', b: '#1A4A1A', c: '#E8E0C0', d: '#FFD23F' }, kind: 'boss', say: '팔에 뱀을 감은 옥졸이 갈고리를 휘두릅니다!', skills: ['charge', 'blades', 'slam'] },
        judge: { name: '독사 판관', img: 'hell6_judge', shape: 'imp', colors: { a: '#6A7A2A', b: '#3A4A14', c: '#F0D8B0', d: '#C8FF5A' }, kind: 'boss', say: '어깨에 뱀을 올린 판관이 명부를 펼칩니다!', skills: ['fan', 'summon', 'ring'] },
        boss: { name: '변성대왕', img: 'hell6_king', bh: 170, aura: true, baseCol: '#3A7A3A', frames: { idle: 'hell6_stand', atk1: 'hell6_stand', atk2: 'hell6_stand', cast: 'hell6_stand', hit: 'hell6_stand', walk: ['hell6_walk1', 'hell6_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#3A7A3A', b: '#1A3A1A', c: '#FFD23F', d: '#C8FF5A' }, kind: 'boss', say: '여섯째 관문의 대왕 뒤로 거대한 뱀이 똬리를 틉니다!', skills: ['summon', 'blades', 'charge', 'fan', 'slam', 'mines'] } },
      { no: 7, king: '태산대왕', hell: '거해지옥', short: '거해', day: '일곱째 7일', el: 'thunder',
        about: '일곱째 7일에 지나는 관문. 나라와 백성을 배신한 죄를 묻습니다. 거대한 톱니바퀴가 번개를 튀기며 돌아갑니다.',
        stageName: ['톱니 회랑', '불꽃 튀는 공방', '톱 옥졸의 작업장', '거해 판관의 도장실', '태산대왕 전'],
        mob: { name: '톱날 망령', img: 'hell7_mob', shape: 'ghost', colors: { a: '#D8D8E8', b: '#7A7A9A', c: '#FFFFFF', d: '#FFE45C' }, kind: 'shoot' },
        mob2: { name: '태엽 원혼', img: 'hell7_mob2', shape: 'golem', colors: { a: '#B08A5A', b: '#6A4A2A', c: '#F0D8B0', d: '#FFE45C' }, kind: 'aggro' },
        guard: { name: '톱 옥졸', img: 'hell7_guard', shape: 'beast', colors: { a: '#8A6A4A', b: '#4A3A2A', c: '#E8C8A0', d: '#FFE45C' }, kind: 'boss', say: '큰 톱을 멘 옥졸이 불꽃을 튀깁니다!', skills: ['charge', 'slam', 'ring'] },
        judge: { name: '거해 판관', img: 'hell7_judge', shape: 'imp', colors: { a: '#C8A030', b: '#7A5A14', c: '#F0D8B0', d: '#FFE45C' }, kind: 'boss', say: '톱니 도장을 든 판관이 판결을 내립니다!', skills: ['fan', 'ring', 'summon'] },
        boss: { name: '태산대왕', img: 'hell7_king', bh: 170, aura: true, baseCol: '#C8A030', frames: { idle: 'hell7_stand', atk1: 'hell7_stand', atk2: 'hell7_stand', cast: 'hell7_stand', hit: 'hell7_stand', walk: ['hell7_walk1', 'hell7_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#C8A030', b: '#7A5A14', c: '#FFE45C', d: '#FFF4C0' }, kind: 'boss', say: '일곱째 관문의 대왕 뒤에서 번개 톱니바퀴가 돕니다!', skills: ['ring', 'charge', 'blades', 'summon', 'slam', 'fan', 'laser', 'bomb'] } },
      { no: 8, king: '평등대왕', hell: '철상지옥', short: '철상', day: '여덟째 100일', el: 'fire',
        about: '죽은 지 100일에 지나는 관문. 생명을 업신여긴 죄를 묻고, 벌겋게 달군 쇠 침상과 쇠사슬이 가득합니다.',
        stageName: ['쇠사슬 복도', '달군 쇠 바닥', '쇠갑옷 옥졸의 대장간', '철상 판관의 저울', '평등대왕 전'],
        mob: { name: '쇠사슬 망령', img: 'hell8_mob', shape: 'ghost', colors: { a: '#FF8A5A', b: '#8A2A1A', c: '#FFD8C0', d: '#FFD23F' }, kind: 'aggro' },
        mob2: { name: '달군 쇠 원혼', img: 'hell8_mob2', shape: 'golem', colors: { a: '#C83A2A', b: '#5A1A14', c: '#FFB08A', d: '#FFD23F' }, kind: 'shoot' },
        guard: { name: '쇠갑옷 옥졸', img: 'hell8_guard', shape: 'golem', colors: { a: '#5A5A6A', b: '#2A2A3A', c: '#FF8A3D', d: '#FFD23F' }, kind: 'boss', say: '달군 쇠갑옷 옥졸이 철퇴를 돌립니다!', skills: ['slam', 'charge', 'ring'] },
        judge: { name: '철상 판관', img: 'hell8_judge', shape: 'imp', colors: { a: '#8A1A1A', b: '#4A0A0A', c: '#F0D8B0', d: '#FF8A3D' }, kind: 'boss', say: '쇠 명부를 든 판관이 쇠 도장을 찍습니다!', skills: ['fan', 'summon', 'ring'] },
        boss: { name: '평등대왕', img: 'hell8_king', bh: 170, aura: true, baseCol: '#FF6A3A', frames: { idle: 'hell8_stand', atk1: 'hell8_stand', atk2: 'hell8_stand', cast: 'hell8_stand', hit: 'hell8_stand', walk: ['hell8_walk1', 'hell8_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#7A7A8A', b: '#C83A2A', c: '#FFD23F', d: '#FFF4C0' }, kind: 'boss', say: '여덟째 관문의 대왕이 정의의 저울을 기울입니다!', skills: ['blades', 'ring', 'slam', 'charge', 'summon', 'fan', 'hook'] } },
      { no: 9, king: '도시대왕', hell: '풍도지옥', short: '풍도', day: '아홉째 1년', el: 'wind',
        about: '죽은 지 1년에 지나는 관문. 남을 속인 죄를 묻고, 끝없는 회오리바람이 혼을 이리저리 날려 보냅니다.',
        stageName: ['모래바람 들판', '회오리 언덕', '바람주머니 옥졸', '풍도 판관의 누각', '도시대왕 전'],
        mob: { name: '회오리 망령', img: 'hell9_mob', shape: 'ghost', colors: { a: '#C8E0D8', b: '#6A9A8A', c: '#FFFFFF', d: '#7FE0C4' }, kind: 'shoot' },
        mob2: { name: '날리는 원혼', img: 'hell9_mob2', shape: 'skeleton', colors: { a: '#B8C8D8', b: '#5A6A7A', c: '#FFFFFF', d: '#7FE0C4' }, kind: 'aggro' },
        guard: { name: '바람주머니 옥졸', img: 'hell9_guard', shape: 'golem', colors: { a: '#8AB8B0', b: '#3A6A64', c: '#E8F0E8', d: '#FFD23F' }, kind: 'boss', say: '바람주머니를 멘 거인 옥졸이 볼을 부풀립니다!', skills: ['fan', 'charge', 'ring'] },
        judge: { name: '풍도 판관', img: 'hell9_judge', shape: 'imp', colors: { a: '#5AB0E0', b: '#2A5A7A', c: '#F0D8B0', d: '#7FE0C4' }, kind: 'boss', say: '소매가 펄럭이는 판관이 명부를 날립니다!', skills: ['fan', 'ring', 'summon'] },
        boss: { name: '도시대왕', img: 'hell9_king', bh: 170, aura: true, baseCol: '#3AA8A0', frames: { idle: 'hell9_stand', atk1: 'hell9_stand', atk2: 'hell9_stand', cast: 'hell9_stand', hit: 'hell9_stand', walk: ['hell9_walk1', 'hell9_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#3AA8A0', b: '#1A5A54', c: '#E8F0F0', d: '#FFD23F' }, kind: 'boss', say: '아홉째 관문의 대왕이 큰 부채로 회오리를 부릅니다!', skills: ['fan', 'ring', 'charge', 'blades', 'summon', 'slam', 'whirl'] } },
      { no: 10, king: '오도전륜대왕', hell: '흑암지옥', short: '흑암', day: '마지막 3년', el: 'dark',
        about: '죽은 지 3년에 지나는 마지막 관문. 다음 생이 정해지는 곳입니다. 명부를 훔친 왜장의 원혼이 어둠 속에 숨어 있습니다. 대왕을 이기면 명부를 되찾습니다!',
        stageName: ['어둠의 문', '그림자 미로', '그림자 옥졸의 등불', '흑암 판관의 마지막 심판', '오도전륜대왕 전'],
        mob: { name: '그림자 망령', img: 'hell10_mob', shape: 'ghost', colors: { a: '#5A4A7A', b: '#1A1430', c: '#C8A8FF', d: '#B08AFF' }, kind: 'aggro' },
        mob2: { name: '명부 도둑 왜장 원혼', img: 'hell10_mob2', shape: 'samurai', colors: { a: '#2A2A36', b: '#16161E', c: '#C8A8FF', d: '#B08AFF' }, kind: 'shoot' },
        guard: { name: '그림자 옥졸', img: 'hell10_guard', shape: 'golem', colors: { a: '#3A2A5A', b: '#14102A', c: '#C8A8FF', d: '#FFD23F' }, kind: 'boss', say: '등불을 든 그림자 옥졸이 낫을 듭니다!', skills: ['summon', 'charge', 'blades'] },
        judge: { name: '흑암 판관', img: 'hell10_judge', shape: 'imp', colors: { a: '#1A1430', b: '#0A0818', c: '#F0D8B0', d: '#B08AFF' }, kind: 'boss', say: '빛나는 명부를 든 판관이 마지막 심판을 시작합니다!', skills: ['ring', 'fan', 'summon'] },
        boss: { name: '오도전륜대왕', img: 'hell10_king', bh: 170, aura: true, baseCol: '#B08AFF', frames: { idle: 'hell10_stand', atk1: 'hell10_stand', atk2: 'hell10_stand', cast: 'hell10_stand', hit: 'hell10_stand', walk: ['hell10_walk1', 'hell10_walk2'] }, /* v231 Gemini 서서 걷는 그림 */  shape: 'golem', colors: { a: '#3A2A5A', b: '#B08AFF', c: '#FFD23F', d: '#FFF4C0' }, kind: 'boss', say: '마지막 대왕 뒤에서 윤회의 바퀴가 돌기 시작합니다!', skills: ['ring', 'blades', 'fan', 'charge', 'summon', 'slam', 'realm', 'barrage'] } }
    ]
  };
  HELL.gates.forEach(g => { ['mob', 'mob2', 'guard', 'judge', 'boss'].forEach(k => { if (g[k]) g[k].el = g.el; }); });
  HELL.gates.forEach(g => ['guard', 'judge', 'boss'].forEach(k => { if (g[k]) g[k].rig = 'biped'; }));   // v83 옥졸·판관·대왕 Meshy 그림은 사람 모양 → 두 발로 걷기   // 관문 몬스터 = 관문 속성
  HELL.gates.forEach(g => ['guard', 'judge'].forEach(k => { const d = g[k], f = `hell${g.no}_${k}`; if (d && DBV[f]) { d.aura = true; d.frames = { idle: f, atk1: f, atk2: f, cast: f, hit: f }; } }));   // v384 옥졸·판관도 동작 그림(DBV)이 있으면 대왕처럼 서기·공격·마법 동작
  /* v130 저승 웹툰: 관문마다 옥졸 · 판관 · 대왕이 차례로 나와 '여기는 어디, 나는 누구'를 소개 (game.js showToon)
   *  [옥졸, 판관, 대왕] — 관문에 처음 들어갈 때 4컷 웹툰 · 3단계 옥졸 · 4단계 판관 · 5단계 대왕이 나올 때 그 한 컷 */
  const HELL_INTRO = [
    ['여기는 칼날이 빼곡히 박힌 산, 도산지옥이다! 나는 이 칼산 길목을 지키는 우두 옥졸. 맨발로 오를 각오는 됐느냐?',
     '나는 도산 판관. 생명을 함부로 한 죄를 명부에 적는 자다. 그런데 왜장이 명부를 훔쳐 가 텅 비었구나… 네 죄부터 다시 적어 주마!',
     '나는 첫 7일의 문을 다스리는 진광대왕이다. 전쟁에서 칼에 쓰러진 혼들이 이 산을 메웠다. 살아 있는 자여, 네 칼이 얼마나 곧은지 보자!'],
    ['히히힝! 펄펄 끓는 가마솥이 줄지어 선 화탕지옥이다. 나는 삼지창으로 솥을 젓는 마두 옥졸! 너도 솥에 한번 들어가 보겠느냐?',
     '나는 화탕 판관. 남의 것을 빼앗은 죄를 이 부채 불길로 묻는다. 마을을 불태운 자들의 이름이 아직 다 지워지지 않았다.',
     '둘째 7일의 문, 화탕지옥의 주인 초강대왕이다. 불길보다 뜨거운 마음이 있느냐? 없다면 이 솥에서 녹아 버리리라!'],
    ['으드득… 여기는 모든 것이 얼어붙은 한빙지옥이다. 나는 고드름 몽둥이를 든 얼음 옥졸! 발이 얼기 전에 돌아가라!',
     '나는 한빙 판관. 은혜를 저버린 죄를 묻는다. 겨울 싸움에서 얼어 죽은 혼들이 아직 여기서 떨고 있지… 너는 누구의 은혜를 입고 왔느냐?',
     '셋째 7일의 문을 지키는 송제대왕이다. 이 얼음 홀로 차갑게 묻겠다. 너의 마음은 얼음보다 단단하냐?'],
    ['까악! 잎사귀가 모두 칼날인 숲, 검수지옥에 들어왔구나. 나는 낫을 든 까마귀 옥졸이다. 바람이 불면 칼잎이 쏟아지니 조심해라!',
     '나는 검수 판관. 거짓 맹세를 한 죄를 깃털 붓으로 적는다. 한 번 한 약속은 칼보다 무겁다는 걸 알고 있느냐?',
     '넷째 7일의 문, 오관대왕이다. 맹세를 어긴 혼은 칼잎 폭풍을 피할 수 없다. 너의 약속이 진짜인지 바람이 알려 주리라!'],
    ['둥! 둥! 여기는 거짓말한 혀를 벌하는 발설지옥이다. 나는 천둥북을 멘 천둥 옥졸! 거짓말쟁이는 번개 망치를 맞을 테다!',
     '나는 발설 판관. 번개 붓으로 거짓과 참을 가른다. 남을 헐뜯은 말 한마디도 이 붓을 피해 가지 못한다.',
     '나는 다섯째 7일의 문을 다스리는 염라대왕이다. 이 업경대에는 네가 살아서 한 일이 모두 비친다. 자, 거울 앞에 서 보거라!'],
    ['쉬이익… 독사가 우글거리는 늪, 독사지옥이다. 나는 팔에 뱀을 감은 뱀팔 옥졸. 내 갈고리와 뱀, 둘 다 피할 수 있겠느냐?',
     '나는 독사 판관. 남을 해친 죄를 묻는다. 내 어깨의 뱀은 거짓말을 하면 바로 알아채고 문다네.',
     '여섯째 7일의 문, 변성대왕이다. 내 뒤의 큰 뱀이 똬리를 풀기 전에 네 힘을 보여라!'],
    ['끼기긱! 거대한 톱니가 번개를 튀기며 도는 거해지옥이다. 나는 큰 톱을 멘 톱 옥졸! 톱니 사이에 끼지 않게 조심해라!',
     '나는 거해 판관. 나라와 백성을 배신한 죄를 이 톱니 도장으로 찍는다. 왜군 편에 선 자들의 이름이 여기 가득하지.',
     '일곱째 7일의 문을 다스리는 태산대왕이다. 번개 톱니바퀴가 멈추지 않는 한 배신자는 쉬지 못한다. 너는 끝까지 백성 편에 섰느냐?'],
    ['철컹! 벌겋게 달군 쇠 침상이 가득한 철상지옥이다. 나는 달군 쇠갑옷 옥졸! 내 철퇴는 식는 법이 없지!',
     '나는 철상 판관. 생명을 업신여긴 죄를 쇠 명부에 새기고 쇠 도장을 찍는다. 한 번 찍힌 도장은 절대 지워지지 않는다.',
     '죽은 지 100일, 여덟째 문의 평등대왕이다. 이 저울은 왕도 백성도 똑같이 단다. 네 마음의 무게를 달아 보자!'],
    ['후우우웅! 끝없는 회오리가 부는 풍도지옥이다. 나는 바람주머니를 멘 거인 옥졸. 볼 한 번 부풀리면 넌 저 멀리 날아간다!',
     '나는 풍도 판관. 남을 속인 죄를 묻는다. 속인 말은 바람처럼 흩어져도 이 명부는 하나도 놓치지 않지.',
     '죽은 지 1년, 아홉째 문의 도시대왕이다. 내 큰 부채가 회오리를 부르면 거짓은 모두 날아가 버린다. 버틸 수 있겠느냐?'],
    ['…쉿. 빛 한 점 없는 흑암지옥이다. 나는 등불을 든 그림자 옥졸. 이 등불이 꺼지면 너도 어둠이 된다.',
     '나는 흑암 판관, 마지막 심판을 맡은 자다. 명부를 훔친 왜장의 원혼이 이 어둠 어딘가에 숨어 있다. 그 원혼을 쫓는 너는 누구냐?',
     '나는 마지막 3년의 문, 다음 생을 정하는 오도전륜대왕이다. 윤회의 바퀴가 돈다. 나를 이기면 명부를 돌려주마. 마지막 시험이다!']
  ];
  HELL.gates.forEach((g, i) => { const t = HELL_INTRO[i] || []; g.guard.intro = t[0]; g.judge.intro = t[1]; g.boss.intro = t[2]; });
  HELL.gates.forEach(g => { for (let s = 1; s <= 5; s++) MAPS.push({ id: `h${g.no}-${s}`, kind: 'field', hell: true, gate: g.no, stage: s, region: 8, no: 0, prev: null, next: null,
    name: `${g.hell} ${g.no}-${s} · ${g.stageName[s - 1]}`, rec: 100 + (g.no - 1) * 5 + s + (s === 5 ? HELL.bossPlus : 0), boss: false, mon: g.mob }); });

  /* ---------------- 성장 공식 ---------------- */
  const F = {
    need: lv => Math.round(30 * Math.pow(lv, 1.8)),                    // 다음 레벨까지 필요한 경험치
    hp: lv => 80 + lv * 22, mp: lv => 40 + lv * 9,
    atk: lv => Math.round(6 + lv * 2.6), mag: lv => Math.round(6 + lv * 2.6), def: lv => Math.round(lv * 1.2),
    // 몬스터 (레벨 m)
    // v72 몬스터 더 세게 (학생 의견 '너무 쉬움' · 선생님 결정): 체력 ×1.7 · 공격 ×1.5
    monHp: m => Math.round((30 + m * 12 + m * m * 0.12) * 1.7), monAtk: m => Math.round((4 + m * 2.6) * 1.5), monDef: m => Math.round(m * 1.0),
    monExp: m => Math.max(3, Math.round(F.need(m) / (22 + m * 0.4))), monGold: m => Math.round(3 + m * 1.4),
    monGoldK: 0.5,   // 몬스터가 떨어뜨리는 골드에만 곱함 (선생님 12/27 13:04 '50% 줄여줘') · 부탁·이야기 보상은 monGold 그대로
    boss: { hp: 39, atk: 2.86, exp: 15, gold: 10 }   // v423 선생님 12/24 16:41: 모든 보스 체력·공격 1.3배 (30 → 39 · 2.2 → 2.86) — 앞 설명:   // v72 보스 아주 많이 세게: 체력 12 → 30배 · 공격 1.6 → 2.2배 (일반 몬스터 기준, 일반도 위에서 1.7·1.5배 올라 실제로는 체력 약 4배 · 공격 약 2배)
  };
  /* v44 스탯 4가지 → v60 5가지 (레벨 업마다 포인트 2개 → 원하는 곳에 · 스탯마다 최대 50)
   *  힘 = 피해(기본 공격·마법 모두) · 민첩 = 이동 속도 · 지혜 = 마나 회복 · 체력 = 최대 체력
   *  v60 저항 = 1포인트마다 물리 방어 +0.5% · 속성 방어(불·물·바람·땅·번개·빛·어둠 모두) +0.5% */
  const STAT = {
    keys: ['str', 'dex', 'int', 'vit', 'res'],
    str: { name: '힘', color: '#FF8A8E', desc: '주는 피해 +2% (기본 공격·스킬 모두)', dmg: 2 },
    dex: { name: '민첩', color: '#9AF0B0', desc: '이동 속도 +0.7%', spd: 0.7 },   // v131 1% → 0.7% (환생으로 최대치가 늘어 너무 빨라지지 않게)
    int: { name: '지혜', color: '#C8A8FF', desc: '마나 회복 +4%', mpRegen: 4 },
    vit: { name: '체력', color: '#FFB86B', desc: '최대 체력 +2% (기본 체력 기준)', hpPct: 2 },
    res: { name: '저항', color: '#7FE0F0', desc: '물리 방어 +0.5% · 속성 방어 +0.5% (불·물·바람·땅·번개·빛·어둠)', pdef: 0.5, edef: 0.5 },
    max: Infinity, spdMax: 100, baseCrit: 8,   // v149 스탯 최대치 없앰 (선생님) · 이동 속도 효과만 최대 +100%
    critDmg: 1.6, atkCd: 0.42,
    sword: { magK: 0.6, cdCut: 0.2, dmgCut: 0.15 },   // v237 선생님 11/29: 검을 끼면 = 검 공격력 60% 가 마법에도 · 마법 쿨타임 −20% · 받는 피해 −15%
    defCap: 75   // 물리·속성 방어 % 최대 (저항 + 장비 옵션 합)
  };

  /* ---------------- 장비 ----------------
   *  부위: weapon(무기) · helmet(투구) · armor(갑옷) · boots(신발) · ring(장신구)
   *  단계 9개 (마을 지역마다 하나) × 보통/정예 → 그 지역 사냥터에서 떨어짐
   *  착용 레벨: 보통 = 지역 첫 레벨, 정예 = 지역 중간 (마을1 1·6 … 마을8 71·76, 마을9 81·91)
   *  모양: 아바타 위에 겹쳐 그림 (game.js 의 drawGear). color = 단계 색 */
  const TIER = [   // 마을(지역) 하나에 단계 하나
    { name: '가죽', color: '#B07A45', dark: '#7A5230', gem: '#FFE45C' },
    { name: '청동', color: '#C8874A', dark: '#8A5528', gem: '#3DDC84' },
    { name: '이끼 나무', color: '#7FA05A', dark: '#4E6A36', gem: '#FF7EB6' },
    { name: '철', color: '#9AA3C7', dark: '#626B94', gem: '#3BC8F5' },
    { name: '강철', color: '#7A8296', dark: '#4A5064', gem: '#FF9A3D' },
    { name: '얼음 수정', color: '#8ADCF5', dark: '#3E8EC0', gem: '#FFFFFF' },
    { name: '자수정', color: '#A880F0', dark: '#6440B0', gem: '#7FE0F0' },
    { name: '하늘 깃털', color: '#F3F6FF', dark: '#9AA8D0', gem: '#FFE45C' },
    { name: '불꽃 용', color: '#E2483C', dark: '#8A1E22', gem: '#FFD23F' },
    { name: '전설의', color: '#FFC83D', dark: '#B07A10', gem: '#FFFFFF', legend: true }   // v60 Lv.100 · 마지막 보스(사냥터 90)와 마지막 사냥터에서만
  ];
  const OPEN_1204 = Date.parse('2026-12-04T13:00:00+09:00');   // v238 진주성 던전 공개 · 환생 20회 (한국 시간)
  /* 시즌 2 선생님 12/24: 장비 칸 9개 — 반지 2개(서로 다른 종류만)·망토·허리띠·목걸이. 저장 S.eq 의 열쇠 = EQ_KEYS (ring2 = 두 번째 반지 칸) */
  const SLOT_NAME = { weapon: '무기', helmet: '투구', armor: '갑옷', boots: '신발', ring: '반지', ring2: '반지', cape: '망토', belt: '벨트', neck: '목걸이' };
  const EQ_KEYS = ['helmet', 'cape', 'armor', 'belt', 'boots', 'weapon', 'neck', 'ring', 'ring2'], slotOf = k => (k === 'ring2' ? 'ring' : k);
  const ITEMS = {};
  /* v60 착용 레벨을 부위마다 다르게 (같은 단계라도 무기가 가장 먼저, 갑옷이 가장 늦게)
   *  부위 순서(+레벨): 검 0 · 신발 +1 · 투구 +2 · 지팡이 +2 · 반지 +3 · 갑옷 +4
   *  마을 1~8 단계: 보통 = 지역 첫 레벨 + 순서 (1~5 … 71~75), 정예 = 지역 중간 + 순서 (6~10 … 76~80)
   *  마을 9 단계(불꽃 용): 보통 81~89, 정예 90~98 (2씩) · 전설 단계: 모두 Lv.100 */
  const REQ_OFF = { sw: 0, bt: 1, hm: 2, st: 2, rg: 3, ar: 4, bl: 1, nk: 3, cp: 4 };
  const reqOf = (t, rare, sid) => { const o = REQ_OFF[sid]; return t >= 9 ? 100 : t < 8 ? t * 10 + (rare ? 6 : 1) + o : (rare ? 90 : 81) + o * 2; };
  const GEAR_BASE = [];   // 떨어뜨릴 수 있는 기본 장비 id (단계 t, 정예 여부로 고름)
  TIER.forEach((T, t) => {
    (T.legend ? [0] : [0, 1]).forEach(rare => {
      const q = rare ? '정예 ' : '', id = (s) => `${s}${t + 1}${rare ? 'r' : ''}`, boost = T.legend ? 1.18 : 1;
      const add = (slot, sid, name, stf, extra) => { const req = reqOf(t, rare, sid), st = stf(req); Object.keys(st).forEach(k => { if (k !== 'spd') st[k] = Math.round(st[k] * boost); });
        ITEMS[id(sid)] = Object.assign({ id: id(sid), slot, name: q + T.name + ' ' + name, tier: t, rare: !!rare || !!T.legend, legend: !!T.legend, req, st, price: Math.round((20 + req * req * 0.9) * (T.legend ? 3 : 1)) }, extra || {}); GEAR_BASE.push(id(sid)); };
      add('weapon', 'sw', '검', r => ({ atk: Math.round(4 + r * 1.6) }), { look: 'sword' });
      add('weapon', 'st', '지팡이', r => ({ atk: Math.round(2 + r * 0.7), mag: Math.round(4 + r * 1.5) }), { look: 'staff' });
      add('helmet', 'hm', '투구', r => ({ def: Math.round(1 + r * 0.5), hp: Math.round(r * 3) }));
      add('armor', 'ar', '갑옷', r => ({ def: Math.round(2 + r * 0.9), hp: Math.round(r * 5) }));
      add('boots', 'bt', '신발', r => ({ def: Math.round(1 + r * 0.4), spd: 3 + Math.round(t * 0.75) }));
      add('ring', 'rg', '반지', r => ({ mp: Math.round(10 + r * 2), mag: Math.round(r * 0.5) }));
      add('cape', 'cp', '망토', r => ({ def: Math.round(1 + r * 0.3), hp: Math.round(3 + r * 2) }));   // 시즌 2 새 부위 셋 (무기·갑옷보다 작게)
      add('belt', 'bl', '벨트', r => ({ atk: Math.round(1 + r * 0.25), hp: Math.round(3 + r * 2.5) }));
      add('neck', 'nk', '목걸이', r => ({ atk: Math.round(1 + r * 0.25), mag: Math.round(1 + r * 0.35), mp: Math.round(5 + r) }));
    });
  });
  // v150 숨은 던전 '사신의 땅' 특별 장비 (설계서 6·7장) — 일반 장비처럼 하나하나 옵션이 붙음 (드랍 목록 GEAR_BASE 에는 안 넣음)
  //  왕을 죽인 검: Lv.80 · 공격 120 (선생님 11/15) · 환생한 사람만 39번 사냥터에서 (일반 3% · 보스 30%) · 광개토대왕에게 평타·마법 ×2 (끼지 않으면 0)
  //  광개토대왕의 반지: Lv.100 · 전설 반지(rg10)의 1.2배 · 옵션 4개 = ① 모든 속성 방어 15% 고정 ② 좋은 옵션 1개 최대치 ③④ 무작위(마이너스 가능) · 거래 안 됨(팔기만)
  ITEMS.swKing = { id: 'swKing', slot: 'weapon', name: '먼지 묻은 검', nameKing: '성스러운 검', tier: 8, rare: false, legend: false, req: 80, st: { atk: 120 }, price: Math.round(20 + 80 * 80 * 0.9), look: 'sword', kingSword: true,
    desc: '먼지가 두껍게 앉은 낡은 검. 광개토대왕 던전에서만 나와요. 검은 기운 앞에 서면 진짜 모습을 드러낸다고 해요.', descKing: '먼지를 벗고 깨어난 성스러운 검. 대왕을 묶은 검은 기운을 벨 수 있는 단 하나의 검이에요.' };   // v411 선생님 12/23: 왕을 죽인 검 → 먼지 묻은 검 (보스 방 안에서만 '성스러운 검')
  ITEMS.rgKing = { id: 'rgKing', slot: 'ring', name: '광개토대왕의 반지', tier: 9, rare: true, legend: true, req: 100, st: { mp: Math.round(ITEMS.rg10.st.mp * 1.2), mag: Math.round(ITEMS.rg10.st.mag * 1.2) }, price: ITEMS.rg10.price /* v182 선생님 11/23: 팔 때 전설과 같은 값 */,
    noTrade: true, icon79: 'ic_rg_king', desc: '사방신을 거느린 대왕의 반지. 잡을 때마다 하나씩.', goodOpts: ['dmg', 'atkP', 'magP', 'critD', 'crit'], fixOpt: { e_all: 15 } };   // v187 fixOpt = 고정 옵션 (보통 최대치 8 을 넘어도 그대로)
  /* v224 진주성의 무한 갑옷 (선생님 11/27): 우키타 히데이에를 이기면 · 전설 갑옷(ar10)의 1.2배 · 옵션 4개 = ① 불사(체력 1 → 2초 무적 · 쿨 5분 · v235 3→2초) 고정 ② 좋은 옵션 1개 최대치 ③④ 무작위 · 거래 안 됨 */
  ITEMS.arJJ = { id: 'arJJ', slot: 'armor', name: '진주성의 무한 갑옷', tier: 9, rare: true, legend: true, req: 100, st: { def: Math.round(ITEMS.ar10.st.def * 1.2), hp: Math.round(ITEMS.ar10.st.hp * 1.2) }, price: ITEMS.ar10.price,
    noTrade: true, icon79: 'ic_ar_jj', desc: '진주성을 지킨 넋들의 갑옷. 우키타 히데이에를 이기면 10% 확률로.', goodOpts: ['dmg', 'atkP', 'magP', 'critD', 'crit', 'hpP'], fixOpt: { undy: 3 } };
  /* v173 이순신 장군의 신발 (선생님 11/20): 와키자카 야스하루를 이기면 · 전설 신발(bt10)의 1.2배 · 옵션 4개 = ① 이동 속도 고정(spd, 선생님이 정함) ② 좋은 옵션 1개 최대치 ③④ 무작위 · 거래 안 됨 */
  ITEMS.btYi = { id: 'btYi', slot: 'boots', name: '이순신 장군의 신발', tier: 9, rare: true, legend: true, req: 100, st: { def: Math.round(ITEMS.bt10.st.def * 1.2), spd: Math.round(ITEMS.bt10.st.spd * 1.2) }, price: ITEMS.bt10.price /* v182 선생님 11/23: 팔 때 전설과 같은 값 */,
    noTrade: true, icon79: 'ic_bt_yi', desc: '바다를 지킨 장군의 신발. 와키자카를 이길 때마다 하나씩.', spdOpt: 10, goodOpts: ['dmg', 'atkP', 'magP', 'critD', 'crit'], fixOpt: { spdP: 10 } };
  /* v252 선생님 11/30: 전설을 '전설(기본)·전설(특별)·전설(세트)' 로 나눔
   *  특별 = 던전 최종 보스 10% · 1.2배 + 강한 고정 옵션 · 세트로 안 셈 / 세트 = 던전 최종 보스 30%(부위 무작위) · 전설(기본)과 같은 능력치
   *  세트 옵션 ①②③ = 같은 세트를 2·3·5개 끼면 켜짐(꺼지면 흐린 남색 · 켜지면 녹색) · ④ = 무작위 옵션 1개, 언제나 플러스(v260 선생님 12/1 · 예전 마이너스) · 거래 안 됨 */
  /* v261 선생님 12/1: 전륜대왕의 면류관 (전설 특별 투구) — 저승 10-5 오도전륜대왕 10% · 전설 투구(hm10)의 1.2배 · ① 마력 +12% 고정(선생님: 18은 너무 높아 → 추천 12) ② 좋은 옵션 1개 최대치(마력 빼고) ③④ 무작위 · 거래 안 됨 */
  ITEMS.hmJR = { id: 'hmJR', slot: 'helmet', name: '전륜대왕의 면류관', tier: 9, rare: true, legend: true, req: 100, st: { def: Math.round(ITEMS.hm10.st.def * 1.2), hp: Math.round(ITEMS.hm10.st.hp * 1.2) }, price: ITEMS.hm10.price,
    noTrade: true, icon79: 'ic_hm_jr', worn: 'jr', desc: '저승의 마지막 심판관이 쓰던 면류관. 오도전륜대왕을 이기면 10% 확률로.', goodOpts: ['dmg', 'atkP', 'critD', 'crit', 'mpP'], fixOpt: { magP: 12 } };
  /* v272 선생님 12/1·12/2: 충주 「탄금대 용소」 이무기 전설(특별) 무기 둘 — 이무기 10%(둘 중 하나) · 전설 무기(sw10·st10)의 1.2배 · 거래 안 됨
   *  여의주 지팡이: ① 마력 +12% 고정 ② 특수 = 마법을 쓸 때 10% 확률로 마나가 줄지 않음(대전 5%) ③ 좋은 옵션 1개 최대치 ④ 무작위
   *  비늘 검: ① 공격력 +12% 고정 ② 특수 = 맞힐 때 10% 확률로 독 3초(보스에도 · 맞힌 피해의 10%씩 0.5초마다) ③ 좋은 옵션 1개 최대치 ④ 무작위 */
  ITEMS.stIm = { id: 'stIm', slot: 'weapon', name: '이무기의 여의주 지팡이', tier: 9, rare: true, legend: true, req: 100, st: Object.assign({}, ...Object.entries(ITEMS.st10.st).map(([k, v]) => ({ [k]: Math.round(v * 1.2) }))), price: ITEMS.st10.price, look: 'staff',
    noTrade: true, icon79: 'ic_st_im', worn: 'im', imStaff: 10, desc: '승천하지 못한 이무기가 물고 있던 여의주의 지팡이. 스킬을 쓸 때 10% 확률로 마나가 줄지 않아요. 이무기를 이기면 10% 확률로(검·지팡이 중 하나).', goodOpts: ['dmg', 'critD', 'crit', 'mpP', 'hpP'], fixOpt: { magP: 12 } };
  ITEMS.swIm = { id: 'swIm', slot: 'weapon', name: '이무기 비늘 검', tier: 9, rare: true, legend: true, req: 100, st: Object.assign({}, ...Object.entries(ITEMS.sw10.st).map(([k, v]) => ({ [k]: Math.round(v * 1.2) }))), price: ITEMS.sw10.price, look: 'sword',
    noTrade: true, icon79: 'ic_sw_im', worn: 'im', imSword: 10, desc: '검은 이무기 비늘로 벼린 검. 맞힐 때 10% 확률로 독(3초)이 퍼져요. 이무기를 이기면 10% 확률로(검·지팡이 중 하나).', goodOpts: ['dmg', 'critD', 'crit', 'hpP', 'magP'], fixOpt: { atkP: 12 } };
  /* v302 선생님 12/5: 송상현의 붉은 조복 (두 번째 특별 갑옷) — 고니시 유키나가 10% · 전설 갑옷(ar10)의 1.2배 · 거래 안 됨
   *  ① 특수 고정 「약봉지 꿰뚫기」 = 독에 안 걸림 + 독·약봉지 구름을 밟으면 오히려 체력 회복(0.5초마다 최대 체력의 2%) ② 좋은 옵션 1개 최대치 ③④ 무작위 */
  ITEMS.arSH = { id: 'arSH', slot: 'armor', name: '송상현의 붉은 조복', tier: 9, rare: true, legend: true, req: 100, st: { def: Math.round(ITEMS.ar10.st.def * 1.2), hp: Math.round(ITEMS.ar10.st.hp * 1.2) }, price: ITEMS.ar10.price,
    noTrade: true, icon79: 'ic_leg_ar2', desc: '동래부사 송상현이 갑옷 위에 입었던 붉은 조복. 고니시 유키나가를 이기면 10% 확률로.', goodOpts: ['dmg', 'atkP', 'magP', 'critD', 'crit', 'hpP'], fixOpt: { psnHeal: 2 } };
  ITEMS.arSH.special = true; ITEMS.arSH.worn = 'sh';   // v307 입은 모습 = 붉은 비단 조복 (avatar.js rpgh)   // v304 id arDR→arSH (세트 「동래성 수성」 갑옷 arDR 과 겹쳐 덮어쓰던 것 고침)
  /* v310 선생님 12/11 「지금 그대로」: 왕인의 천자문 책갑 (두 번째 특별 장신구) — 히데요시 10% · 전설 반지(rg10)의 1.2배 · 거래 안 됨
   *  ① 특수 고정 「글자 방패」 = 마법을 쓸 때 10% 확률로 글자 방패(다음 피해 1번 막음 · 대전 5%) ② 좋은 옵션 1개 최대치 ③④ 무작위 */
  ITEMS.rgWI = { id: 'rgWI', slot: 'ring', name: '왕인의 천자문 책갑', tier: 9, rare: true, legend: true, req: 100, st: Object.assign({}, ...Object.entries(ITEMS.rg10.st).map(([k, v]) => ({ [k]: Math.round(v * 1.2) }))), price: ITEMS.rg10.price,
    noTrade: true, special: true, icon79: 'ic_leg_rg2', desc: '백제의 학자 왕인이 바다 건너 가져갔다는 천자문을 담은 책갑. 도요토미 히데요시의 원혼을 이기면 10% 확률로.', goodOpts: ['dmg', 'magP', 'atkP', 'critD', 'crit', 'mpP'], fixOpt: { glyph: 10 } };
  ITEMS.rgKing.special = ITEMS.arJJ.special = ITEMS.btYi.special = ITEMS.hmJR.special = ITEMS.stIm.special = ITEMS.swIm.special = true;
  const LEG_KIND = { base: { name: '전설(기본)', color: '#FFD23F' }, sp: { name: '전설(특별)', color: '#FF8A3D' }, set: { name: '전설(세트)', color: '#3DE0D0' } };
  const SETS = {
    cr: { id: 'cr', name: '청룡 수호', color: '#3DE0D0', boss: '광개토대왕 던전 · 검은 요괴', drop: 0.30, spDrop: 0.10,
      fx: [{ n: 2, key: 'setDr', v: 8, txt: '받는 피해 −8%' }, { n: 3, key: 'setRefl', v: 10, txt: '받은 피해의 10%를 공격한 몬스터에게 되돌림' }, { n: 5, key: 'setShield', v: 15, txt: '30초마다 5초 동안 보호막 (최대 체력의 15%)' }, { n: 7, key: 'setDr', v: 7, txt: '받는 피해가 7% 더 줄어듦' }],
      pvpHalf: true },   // 계급 대전·결투에서는 ①③ 절반 · ②(되돌림)는 몬스터만
    /* v255 선생님 12/1: 이순신 장군님 던전 세트 「바람 사냥꾼」 = 청룡(방어)과 반대로 공격·속도 (A안)
     *  ① 2개 이동 속도 +8% (대전 절반) ② 3개 돌풍: 공격이 맞으면 20% 확률로 바람 칼날 한 번 더 = 공격력·마력 중 큰 쪽 50% · 바람 속성 (대전 10%)
     *  ③ 5개 순풍: 몬스터를 잡으면 5초 동안 주는 피해 +15% · 이동 속도 +15% (대전엔 몬스터가 없어 안 켜짐) · ④ 무작위 옵션(v260 언제나 플러스) */
    wh: { id: 'wh', name: '바람 사냥꾼', color: '#9EDCFF', boss: '와키자카 야스하루', drop: 0.30, spDrop: 0.10, gustK: 0.5, tailSec: 5,
      fx: [{ n: 2, key: 'setSpd', v: 8, txt: '이동 속도 +8%' }, { n: 3, key: 'setGust', v: 20, txt: '돌풍 — 공격이 맞으면 20% 확률로 바람 칼날 한 번 더 (공격력·마력 중 큰 쪽의 50%, 바람 속성)' }, { n: 5, key: 'setTail', v: 15, txt: '순풍 — 몬스터를 잡으면 5초 동안 주는 피해 +15% · 이동 속도 +15%' }, { n: 7, key: 'setGust', v: 15, txt: '돌풍이 불 확률 +15%' }],
      pvpHalf: true },
    /* v261 선생님 12/1: 저승 세트 「현자」 = 마법·마나 (저승 10-5 오도전륜대왕 30%)
     *  ① 2개 마나 회복 +30 (mpRegen) ② 3개 마법 재사용 시간 −10% (검 −20% 와 곱함) ③ 5개 10초마다 다음 마법 하나 피해 +50% (평타 빼고 · 대전 +25%) */
    sg: { id: 'sg', name: '현자', color: '#C79BFF', boss: '오도전륜대왕', drop: 0.30, spDrop: 0.10, sageSec: 10,
      fx: [{ n: 2, key: 'setMpReg', v: 30, txt: '마나 회복 +30%' }, { n: 3, key: 'setCdCut', v: 10, txt: '스킬 재사용 시간 −10%' }, { n: 5, key: 'setSage', v: 50, txt: '10초마다 다음 스킬 하나의 피해 +50% (평타 제외)' }, { n: 7, key: 'setCdCut', v: 8, txt: '스킬 재사용 시간 −8% 더' }],
      pvpHalf: true },
    /* v262 선생님 12/1: 진주성 세트 「촉석루 의병」 = 역전형 (우키타 히데이에 30% · 무한 갑옷은 100% → 10%)
     *  ① 2개 체력 50% 아래일 때 주는 피해 +10 (대전 +5) ② 3개 몬스터를 잡으면 체력 5% 회복 ③ 5개 체력 30% 아래가 되면 5초 동안 받는 피해 −30% · 주는 피해 +20% (60초마다 · 대전 절반) */
    ui: { id: 'ui', name: '촉석루 의병', color: '#FF7A6B', boss: '우키타 히데이에', drop: 0.30, spDrop: 0.10, rallySec: 5, rallyCd: 60, rallyDr: 30,
      fx: [{ n: 2, key: 'setLowDmg', v: 10, txt: '체력 50% 아래일 때 주는 피해 +10%' }, { n: 3, key: 'setKillHeal', v: 5, txt: '몬스터를 잡으면 체력 5% 회복' }, { n: 5, key: 'setRally', v: 20, txt: '체력이 30% 아래가 되면 5초 동안 받는 피해 −30% · 주는 피해 +20% (60초마다)' }, { n: 7, key: 'setLowDmg', v: 12, txt: '체력 50% 아래일 때 주는 피해 +12% 더' }],
      pvpHalf: true },
    /* v272 선생님 12/1 A안: 충주 세트 「열두 줄 가야금」 = 음표 쌓기 (이무기 30% · 요괴 장군 넷 5%)
     *  ① 2개 마법을 맞힐 때마다 음표 1개(최대 12 · 0.4초에 하나 · 5초 동안 못 맞히면 1초마다 하나씩 사라짐) · 음표마다 주는 피해 +1% (대전 절반)
     *  ② 3개 음표 6개 이상이면 받는 피해 −10% (대전 절반) ③ 5개 음표 12개 → 「탄금!」 둘레 적 2초 기절 + 큰 피해(공격력·마력 중 큰 쪽 ×3) · 음표 0 (몬스터만) */
    gy: { id: 'gy', name: '열두 줄 가야금', color: '#5AB8FF', boss: '이무기', drop: 0.30, spDrop: 0.10, genDrop: 0.05, noteMax: 12, noteGap: 0.4, noteKeep: 5, noteDr: 10, noteDrAt: 6, tanK: 3, tanR: 230, tanStun: 2,
      fx: [{ n: 2, key: 'setNote', v: 1, txt: '스킬을 맞힐 때마다 음표 1개(최대 12) · 음표마다 주는 피해 +1%' }, { n: 3, key: 'setNoteDr', v: 10, txt: '음표 6개 이상이면 받는 피해 −10%' }, { n: 5, key: 'setTan', v: 1, txt: '음표 12개가 모이면 「탄금!」 — 둘레 적 2초 기절 + 큰 피해 · 음표 0으로' }, { n: 7, key: 'setNote', v: 0.5, txt: '음표마다 주는 피해 +0.5% 더' }],
      pvpHalf: true },
    /* v302 선생님 12/5: 동래 세트 「동래성 수성(守城)」 = 버티기·반격 (고니시 30% · 장수 넷 5%)
     *  ① 2개 맞을 때 10% 확률로 기왓장 (둘레 적 1초 기절) ② 3개 2초 이상 제자리면 받는 피해 −12% (대전 절반)
     *  ③ 5개 「전사이가도난」 반격: 5초 동안 받은 피해의 50% 를 모아 기왓장 비로 되돌림 (20초마다 · 몬스터만) · ④ 무작위 옵션(언제나 플러스) */
    dr: { id: 'dr', name: '동래성 수성', color: '#E8504A', boss: '고니시 유키나가', drop: 0.30, spDrop: 0.10, genDrop: 0.05, tileR: 120, standSec: 2, ctrSec: 5, ctrCd: 20, ctrR: 320,
      fx: [{ n: 2, key: 'setTile', v: 10, txt: '맞을 때 10% 확률로 기왓장 — 둘레 적 1초 기절' }, { n: 3, key: 'setStand', v: 12, txt: '2초 이상 제자리에 서 있으면 받는 피해 −12%' }, { n: 5, key: 'setCtr', v: 50, txt: '「전사이가도난」 반격 — 5초 동안 받은 피해의 50%를 모아 기왓장 비로 되돌림 (20초마다)' }, { n: 7, key: 'setCtr', v: 40, txt: '되돌리는 피해 +40%' }],
      pvpHalf: true },
    /* v310 선생님 12/11 「지금 그대로」: 부산 세트 「흑의장군」 = 회피형 (히데요시 30% · 장수 넷 5%) — 정발 장군의 검은 갑옷
     *  ① 2개 공격을 6% 확률로 피함 (대전 3%) ② 3개 피한 뒤 다음 공격 하나 피해 +25% (대전 절반)
     *  ③ 5개 「첫 싸움의 기억」 체력 30% 아래가 되면 3초 동안 모든 공격을 피함 (60초마다 · 대전엔 1.5초) · ④ 무작위 옵션(언제나 플러스) */
    bk: { id: 'bk', name: '흑의장군', color: '#E8C547', boss: '도요토미 히데요시', drop: 0.30, spDrop: 0.10, genDrop: 0.05, memSec: 3, memCd: 60, memAt: 0.3,
      fx: [{ n: 2, key: 'setEva', v: 6, txt: '공격을 6% 확률로 피함' }, { n: 3, key: 'setEvaAtk', v: 25, txt: '피한 뒤 다음 공격 하나의 피해 +25%' }, { n: 5, key: 'setMem', v: 3, txt: '「첫 싸움의 기억」 — 체력 30% 아래가 되면 3초 동안 모든 공격을 피함 (60초마다)' }, { n: 7, key: 'setEva', v: 5, txt: '공격을 피할 확률 +5%' }],
      pvpHalf: true }
  };
  [['sw', 'weapon', '검', { look: 'sword' }], ['st', 'weapon', '지팡이', { look: 'staff' }], ['hm', 'helmet', '투구'], ['ar', 'armor', '갑옷'], ['bt', 'boots', '신발'], ['rg', 'ring', '반지']].forEach(([k, slot, nm, ex]) => {
    const B = ITEMS[k + '10'];
    ITEMS[k + 'CR'] = Object.assign({ id: k + 'CR', slot, name: '청룡 수호 ' + nm, tier: 9, rare: true, legend: true, set: 'cr', req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true,
      icon79: 'set_cr_' + k, desc: '청룡이 지키는 푸른 비늘 장비 (전설 세트). 광개토대왕을 구하면 30% 확률로 하나.' }, k !== 'rg' ? { worn: 'cr' } : {}, ex || {});
  });
  [['sw', 'weapon', '검', { look: 'sword' }], ['st', 'weapon', '지팡이', { look: 'staff' }], ['hm', 'helmet', '투구'], ['ar', 'armor', '갑옷'], ['bt', 'boots', '신발'], ['rg', 'ring', '반지']].forEach(([k, slot, nm, ex]) => {   // v255 바람 사냥꾼 6부위
    const B = ITEMS[k + '10'];
    ITEMS[k + 'WH'] = Object.assign({ id: k + 'WH', slot, name: '바람 사냥꾼 ' + nm, tier: 9, rare: true, legend: true, set: 'wh', req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true,
      icon79: 'set_wh_' + k, desc: '바다 바람을 부리는 흰 은빛 장비 (전설 세트). 와키자카 야스하루를 이기면 30% 확률로 하나.' }, k !== 'rg' ? { worn: 'wh' } : {}, ex || {});
  });
  [['sw', 'weapon', '검', { look: 'sword' }], ['st', 'weapon', '지팡이', { look: 'staff' }], ['hm', 'helmet', '투구'], ['ar', 'armor', '갑옷'], ['bt', 'boots', '신발'], ['rg', 'ring', '반지']].forEach(([k, slot, nm, ex]) => {   // v261 현자 6부위
    const B = ITEMS[k + '10'];
    ITEMS[k + 'SG'] = Object.assign({ id: k + 'SG', slot, name: '현자 ' + nm, tier: 9, rare: true, legend: true, set: 'sg', req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true,
      icon79: 'set_sg_' + k, desc: '저승의 이치를 깨친 현자의 보라 비단 장비 (전설 세트). 오도전륜대왕을 이기면 30% 확률로 하나.' }, k !== 'rg' ? { worn: 'sg' } : {}, ex || {});
  });
  [['sw', 'weapon', '검', { look: 'sword' }], ['st', 'weapon', '지팡이', { look: 'staff' }], ['hm', 'helmet', '투구'], ['ar', 'armor', '갑옷'], ['bt', 'boots', '신발'], ['rg', 'ring', '반지']].forEach(([k, slot, nm, ex]) => {   // v262 촉석루 의병 6부위
    const B = ITEMS[k + '10'];
    ITEMS[k + 'UI'] = Object.assign({ id: k + 'UI', slot, name: '촉석루 의병 ' + nm, tier: 9, rare: true, legend: true, set: 'ui', req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true,
      icon79: 'set_ui_' + k, desc: '진주성을 끝까지 지킨 의병들의 흰 무명 장비 (전설 세트). 우키타 히데이에를 이기면 30% 확률로 하나.' }, k !== 'rg' ? { worn: 'ui' } : {}, ex || {});
  });
  [['sw', 'weapon', '검', { look: 'sword' }], ['st', 'weapon', '지팡이', { look: 'staff' }], ['hm', 'helmet', '갓'], ['ar', 'armor', '도포'], ['bt', 'boots', '신발'], ['rg', 'ring', '반지']].forEach(([k, slot, nm, ex]) => {   // v272 열두 줄 가야금 6부위
    const B = ITEMS[k + '10'];
    ITEMS[k + 'GY'] = Object.assign({ id: k + 'GY', slot, name: '열두 줄 가야금 ' + nm, tier: 9, rare: true, legend: true, set: 'gy', req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true,
      icon79: 'set_gy_' + k, desc: '우륵의 가야금 줄을 엮은 흰 비단·쪽빛 장비 (전설 세트). 이무기를 이기면 30% · 요괴 장군을 이기면 5% 확률로 하나.' }, k !== 'rg' ? { worn: 'gy' } : {}, ex || {});
  });
  const DR_WORN = ['sw', 'st', 'hm', 'ar', 'bt'];   // v307 입은 모습 그림이 있는 부위 (갑옷 = 코드 색 rpgd · 투구·무기·신발은 Gemini 그림이 들어오면 더함)
  [['sw', 'weapon', '환도', { look: 'sword' }], ['st', 'weapon', '지휘봉', { look: 'staff' }], ['hm', 'helmet', '투구'], ['ar', 'armor', '갑옷'], ['bt', 'boots', '목화'], ['rg', 'ring', '가락지']].forEach(([k, slot, nm, ex]) => {   // v302 동래성 수성 6부위 (몸에 입은 그림은 다음에 · 지금은 전설 기본 그림)
    const B = ITEMS[k + '10'];
    ITEMS[k + 'DR'] = Object.assign({ id: k + 'DR', slot, name: '동래성 수성 ' + nm, tier: 9, rare: true, legend: true, set: 'dr', req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true,
      icon79: 'set_dr_' + k, desc: '동래성을 지킨 군사와 백성의 붉은 조복·기와 남색 장비 (전설 세트). 고니시 유키나가를 이기면 30% · 왜장 넷을 이기면 5% 확률로 하나.' }, k !== 'rg' && DR_WORN.includes(k) ? { worn: 'dr' } : B.worn ? { worn: B.worn } : {}, ex || {});
  });

  [['sw', 'weapon', '장검', { look: 'sword' }], ['st', 'weapon', '지휘봉', { look: 'staff' }], ['hm', 'helmet', '투구'], ['ar', 'armor', '갑옷'], ['bt', 'boots', '목화'], ['rg', 'ring', '가락지']].forEach(([k, slot, nm, ex]) => {   // v310 흑의장군 6부위 · v317 입은 모습
    const B = ITEMS[k + '10'];
    ITEMS[k + 'BK'] = Object.assign({ id: k + 'BK', slot, name: '흑의장군 ' + nm, tier: 9, rare: true, legend: true, set: 'bk', req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true,
      icon79: 'set_bk_' + k, desc: '부산진성을 끝까지 지킨 정발 장군의 검은 옷과 금빛 테 장비 (전설 세트). 도요토미 히데요시를 이기면 30% · 교토 던전의 장수 넷을 이기면 5% 확률로 하나.' }, k !== 'rg' ? { worn: 'bk' } : {}, ex || {});   // v317 입은 모습 (투구 hw/hmbk · 무기·목화 v79/bk3_* · 갑옷 avatar.js rpgk)
  });

  /* 시즌 2 선생님 12/24: 세트마다 망토·허리띠·목걸이를 더함 (모두 9부위 · 무기는 둘 중 하나라 최대 8개) · 7개를 끼면 네 번째 효과 (SETS fx n: 7) */
  Object.values(SETS).forEach(SS => {
    [['cp', 'cape', '망토'], ['bl', 'belt', '벨트'], ['nk', 'neck', '목걸이']].forEach(([k, slot, nm]) => {
      const B = ITEMS[k + '10'], id = k + SS.id.toUpperCase();
      ITEMS[id] = { id, slot, name: SS.name + ' ' + nm, tier: 9, rare: true, legend: true, set: SS.id, req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true, desc: ITEMS['rg' + SS.id.toUpperCase()].desc };
    });
  });

  /* ---------------- v60 장비 옵션 (떨어질 때 무작위로 붙음) ----------------
   *  max = 가장 높은 단계(전설)에서 나올 수 있는 최댓값(%). 낮은 단계일수록 작게: max × (0.25 + 0.75 × 단계/9) × (0.2~1)
   *  v84 옵션 폭 약 3배 · 두 번째 옵션부터 35% 확률로 마이너스 옵션(값 0.5~1배) — 예) 공격력 +12% · 물리 방어 −6%
   *  옵션 개수 → 등급: 1 일반 · 2 고급 · 3 희귀 · 4 영웅 · 전설 단계 = 전설 (4개) */
  const OPTS = {
    pdef: { name: '물리 방어', max: 12 },
    e_fire: { name: '불 속성 방어', max: 20, el: 'fire' },
    e_water: { name: '물 속성 방어', max: 20, el: 'water' },
    e_wind: { name: '바람 속성 방어', max: 20, el: 'wind' },
    e_earth: { name: '땅 속성 방어', max: 20, el: 'earth' },
    e_thunder: { name: '전기(번개) 속성 방어', max: 20, el: 'thunder' },
    e_light: { name: '빛 속성 방어', max: 20, el: 'light' },
    e_dark: { name: '어둠 속성 방어', max: 20, el: 'dark' },   // v87
    e_all: { name: '모든 속성 방어', max: 8 },
    atkP: { name: '공격력', max: 18 },
    magP: { name: '마력', max: 18 },
    dmg: { name: '주는 피해', max: 15 },
    hpP: { name: '최대 체력', max: 24 },
    mpP: { name: '최대 마나', max: 24 },
    spdP: { name: '이동 속도', max: 8 },
    crit: { name: '치명타 확률', max: 8 },
    critD: { name: '치명타 피해', max: 30 },
    mpReg: { name: '마나 회복', max: 30 },
    goldP: { name: '골드 획득', max: 30 },
    expP: { name: '경험치 획득', max: 18 },
    glyph: { name: '글자 방패', max: 10, special: true, txt: v => `스킬을 쓸 때 ${v}% 확률로 글자 방패 — 다음 피해 1번을 막음 (대전 절반)` },   // v310 왕인의 천자문 책갑 고정 옵션
    psnHeal: { name: '약봉지 꿰뚫기', max: 2, special: true, txt: v => `독에 안 걸림 · 독 구름을 밟으면 0.5초마다 체력 ${v}% 회복` },   // v302 송상현의 붉은 조복 고정 옵션
    undy: { name: '불사', max: 2, special: true, txt: v => `체력이 1이 되면 ${Math.min(2, v)}초 동안 무적 (쿨타임 5분 · 즉사기는 못 막음)` }   // v224 진주성의 무한 갑옷 고정 옵션 (무작위로는 안 붙음)
  };
  const GRADE = [
    { name: '일반', color: '#FFFFFF' }, { name: '고급', color: '#9AF0B0' }, { name: '희귀', color: '#7FC8FF' },
    { name: '영웅', color: '#D8A8FF' }, { name: '전설', color: '#FFD23F' }
  ];
  /* 강화 (마을 대장장이): +0 → +20 · 12/28 선생님: 성공 아니면 실패만 있고 장비는 그대로 (부서지거나 내려가지 않음)
   *  rate[n] = +n → +n+1 성공 확률(%) · fx[n] = 그 단계에서 실패할 때마다 쌓이는 실패 경험치(%) → 100% 가 되면 다음 번은 무조건 성공 · 성공하면 0 부터
   *  gold[n] = 한 번 두드리는 골드 (마을 시세가 곱해짐) · per = 1강마다 기본 능력치 +10% (옵션은 그대로) · quick = 여기까지는 그림 없이 한 번에 두드림
   *  펫 강화는 따로 (PET.rate) */
  const ENH = { max: 20, per: 0.1, quick: 10,
    rate: [100, 95, 90, 82, 75, 67, 60, 52, 45, 38, 30, 25, 20, 16, 13, 10, 8, 6, 5, 4],
    fx: [100, 50, 50, 40, 34, 30, 25, 22, 20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4],
    gold: [200, 400, 800, 1500, 3000, 5000, 9000, 15000, 25000, 40000, 70000, 120000, 200000, 320000, 500000, 800000, 1250000, 2000000, 3000000, 5000000],
    cost: n => ENH.gold[n] || 0,
    /* 강화 전승 (12/28 선생님): 같은 자리 장비끼리 · 장비 급 = 레벨 장비 0 → 환생 10 장비 1 → 환생 20 장비 2 · 한 급 위로 갈 때마다 −2 */
    down: 2, passFee: 0.5, rank: it => ((it.rebReq || 0) >= 20 ? 2 : (it.rebReq || 0) >= 10 ? 1 : 0), pass: (a, b) => Math.max(0, (a.en || 0) - ENH.down * Math.max(0, ENH.rank(b) - ENH.rank(a))) };
  /* v72 가방 늘리기 (약방에서 팖): 기본 40칸 → 8칸씩 최대 5번(80칸). 값 = 5,000 × 2^(산 횟수) → 5천 · 1만 · 2만 · 4만 · 8만 G */
  const BAG = { base: 40, step: 8, max: 5, cost: n => 5000 * Math.pow(2, n) };
  /* v68 상점에 파는 값 (약방 '팔기')
   *  장비 = (base + 착용 레벨 × perLv) × 등급 배수 + 강화에 쓴 골드 × enh
   *    예) Lv.50 일반 160 G · 희귀 352 G · Lv.100 전설 1,550 G · +5 강화는 강화비 3,100 G 중 930 G 만 돌려받음
   *    → 몬스터 한 마리 골드(Lv.50 약 73 G)의 2~5배 정도. 강화해서 팔면 늘 손해라 '강화로 돈 벌기'가 안 됨
   *  장비가 아닌 물건(포션·주문서) = 산 값 × other */
  const SELL = { base: 10, perLv: 3, grade: [1, 1.5, 2.2, 3.2, 5], enh: 0.3, other: 0.4 };
  // v60 지역마다 몬스터 속성 (원거리 탄 · 보스 내려찍기가 이 속성 → 속성 방어로 줄어듦. 몸통 박치기는 물리)
  const RG_EL = ['wind', 'earth', 'water', 'fire', 'earth', 'water', 'light', 'thunder', 'fire'];
  /* v87 일반 사냥터 몬스터에도 속성 (상성: 약점 ×1.3 · 같은 속성 ×0.7 — 저승과 같은 표 HELL.weak)
   *  그 지역 몬스터·보스 = 지역 속성(RG_EL) · 왜군 = 종류마다 속성 (아래 WAE_EL) */
  const WAE_EL = { wae_bow: 'wind', wae_spear: 'earth', wae_gun: 'fire', wae_ronin: 'water', wae_ninja: 'dark', wae_flag: 'wind', wae_drum: 'thunder', wae_monk: 'light',
    wae_samurai: 'thunder', wae_captain: 'earth', wae_cavalry: 'wind', wae_general: 'dark' };
  MAPS.forEach(m => {
    if (m.kind !== 'field' || m.hell) return;
    [m.mon, m.mon2].forEach(d => { if (d && !d.el) d.el = (d.img79 && WAE_EL[d.img79]) || RG_EL[m.region]; });
  });

  /* ---------------- 소모품 (포션 가게) ---------------- */
  /* 선생님 2026-12-27: 체력·마나 포션을 9종류씩에서 5종류씩으로 (남긴 것 = 1·3·5·7·9번째, 이름·회복량·값 그대로)
   *  · open = 파는 마을 등급(0부터) · 없앤 포션(hp2·4·6·8, mp 도)은 한 단계 좋은 것으로 바뀜 (to — 가방·창고·떨어지는 물건 모두) */
  const POTIONS = [];
  // 단계 t: 그 지역 중간 레벨 최대 체력의 약 35% · 최대 마나의 약 40% 회복
  const HPN = ['빨간', '주황', '진홍', '장미', '루비', '핏빛', '보랏빛', '천사의', '불사조'], MPN = ['파란', '하늘', '청록', '남색', '사파이어', '별빛', '은하', '구름의', '마나의'];
  for (let t = 0; t < 9; t++) {
    const mid = t < 8 ? t * 10 + 5 : 90, hp = Math.round((80 + mid * 22) * 0.35 / 10) * 10, mp = Math.round((40 + mid * 9) * 0.4 / 10) * 10, price = Math.round(hp / 6);
    const two = [{ id: 'hp' + (t + 1), name: HPN[t] + ' 포션', kind: 'hp', amount: hp, price, tier: t, desc: `체력 ${hp} 회복` },
      { id: 'mp' + (t + 1), name: MPN[t] + ' 포션', kind: 'mp', amount: mp, price: Math.round(price * 1.2), tier: t, desc: `마나 ${mp} 회복` }];
    if (t % 2) two.forEach(p => { ITEMS[p.id] = Object.assign({ slot: null, stack: true, to: p.kind + (t + 2) }, p); });
    else two.forEach(p => POTIONS.push(Object.assign({ open: Math.max(0, t - 1) }, p)));
  }
  POTIONS.push({ id: 'scroll', name: '귀환 주문서', kind: 'scroll', price: 15, tier: 0, open: 0, desc: '마지막으로 들른 마을의 이장 댁 앞으로 돌아가요' });
  POTIONS.forEach(p => { ITEMS[p.id] = Object.assign({ slot: null, stack: true }, p); });
  /* v223 선생님 11/27: 우주에서 떨어진 원석 — 대장간에서 500만 G · 장비 강화 1번 두드릴 때 성공 확률 ×1.5 (최대 100%) · 1회용(성공·실패 모두 쓰임)
   *  목표 단계마다 필요한 개수: +1~+5 = 1개 · +6~+10 = 2개 · +11~+15 = 3개 · +16~+20 = 4개 · 펫 강화에는 안 씀 · 거래 됨
   *  가방에 있으면 쓰러질 때 장비처럼 하나하나 증발할 수 있음(vanish) · 창고는 안전 */
  const METEOR = { id: 'meteor', price: 1000000,   // v310 선생님 12/11: 500만 → 100만 G
    k: 1.5, need: n => (n <= 5 ? 1 : n <= 10 ? 2 : n <= 15 ? 3 : 4) };
  // v223 잡화상 물건 (선생님 11/27): 마을 이동 주문서 · 폭죽
  ITEMS.warp = { id: 'warp', name: '마을 이동 주문서', kind: 'warp', slot: null, stack: true, price: 30000, tier: 0, desc: '가 본 마을 중 한 곳을 골라 바로 이동해요 (1회용)' };
  ITEMS.firework = { id: 'firework', name: '폭죽', kind: 'firework', slot: null, stack: true, price: 1000, tier: 0, desc: '하늘에 알록달록 불꽃을 터뜨려요 (꾸미기 · 1회용)' };
  ITEMS.meteor = { id: 'meteor', name: '우주에서 떨어진 원석', kind: 'meteor', slot: null, stack: true, vanish: true, price: METEOR.price, tier: 0, icon79: 'ic_meteor',
    desc: '대장간 강화 성공 확률 1.5배 (한 번 두드릴 때 +1~5: 1개 · +6~10: 2개 · +11~15: 3개 · +16~20: 4개 · 성공해도 실패해도 쓰여요)' };

  /* ---------------- 마법 (임시 · skillcom 연결 후 교체) ----------------
   *  kind (game.js 가 아는 종류)
   *    bolt   : 앞으로 날아가는 탄 (가장 가까운 몬스터를 자동 조준) — count 발, pierce = 관통
   *    nova   : 내 주변 원 (radius)
   *    beam   : 앞쪽 일직선 (len · w)
   *    rain   : 몬스터 근처 여러 곳에 떨어짐 (count · radius)
   *    pool   : 바닥에 남아 계속 피해 (radius · dur)
   *    dash   : 앞으로 돌진하며 부딪힌 몬스터 피해 · 잠깐 무적
   *    heal   : 체력 회복 (pow = 최대 체력 비율)
   *    shield : 받는 피해 감소 (pow = 감소 비율 · dur 초)
   *  효과 (fx): burn(불: 계속 피해) · slow(물: 느려짐) · stun(번개: 잠깐 멈춤) · push(바람: 밀어냄) · heavy(땅: 큰 피해) · holy(빛: 회복 조금) */
  const ELEM = {
    fire: { name: '불', color: '#FF6A3D', light: '#FFD23F', fx: 'burn' },
    water: { name: '물', color: '#3BA8F5', light: '#BDE8FF', fx: 'slow' },
    wind: { name: '바람', color: '#7FE0C4', light: '#E0FFF4', fx: 'push' },
    earth: { name: '땅', color: '#B0804A', light: '#E8C88A', fx: 'heavy' },
    thunder: { name: '번개', color: '#FFE45C', light: '#FFFFFF', fx: 'stun' },
    light: { name: '빛', color: '#FFF3B0', light: '#FFFFFF', fx: 'holy' },
    dark: { name: '어둠', color: '#B08AFF', light: '#E8DCFF', fx: 'curse' }   // v87 어둠 마법 추가 · 저주 = 받는 피해 +20% (4초)
  };
  // [id, 이름, 원소, 배우는 레벨, kind, 위력, 마나, 재사용(초), 추가 값]
  const SK = [
    // (배우는 레벨에 따라 마을이 정해짐: Lv1~10 마을1 … Lv71~80 마을8, Lv81~100 마을9)
    ['magicarrow', '마법 화살', 'light', 1, 'bolt', 1.25, 3, 0.8, {}],   // v41 처음부터 가진 기본 마법
    ['fireball', '파이어볼', 'fire', 3, 'bolt', 1.6, 6, 1.2, {}],
    ['watershot', '물방울 탄', 'water', 6, 'bolt', 1.5, 6, 1.0, { count: 2 }],   // v334 1.3→1.5 (장착 17%)
    ['heal1', '회복의 물', 'water', 10, 'heal', 0.25, 14, 8, {}],
    ['stonewall', '돌 방패', 'earth', 14, 'shield', 0.35, 12, 14, { dur: 6 }],
    ['windblade', '바람 칼날', 'wind', 18, 'bolt', 2.3, 9, 1.3, { pierce: true }],   // v334 1.8→2.3 · 1.5→1.3초 (장착 11%)
    ['firering', '불꽃 고리', 'fire', 22, 'nova', 2.2, 14, 4, { radius: 110 }],
    ['thunderarrow', '번개 화살', 'thunder', 26, 'bolt', 3.0, 12, 1.2, { speed: 1.6, pierce: true }],   // v334 2.4→3.0 · 1.4→1.2초 · 꿰뚫기 (장착 7%)
    ['earthsplit', '대지 가르기', 'earth', 30, 'beam', 2.8, 16, 4, { len: 260, w: 40 }],
    ['tornado', '회오리', 'wind', 34, 'nova', 2.4, 16, 5, { radius: 130 }],
    ['lightspear', '빛의 창', 'light', 38, 'beam', 3.0, 18, 3.5, { len: 320, w: 26 }],
    ['firerain', '화염 비', 'fire', 44, 'rain', 2.6, 24, 6, { count: 6, radius: 60 }],
    ['tidal', '해일', 'water', 48, 'beam', 3.2, 22, 5, { len: 300, w: 70 }],
    ['chainbolt', '연쇄 번개', 'thunder', 52, 'bolt', 3.2, 20, 2.0, { count: 3, pierce: true }],   // v334 2.6→3.2 · 2.5→2.0초 (장착 0%)
    ['gale', '질풍 돌진', 'wind', 56, 'dash', 3.0, 18, 5, { len: 220 }],
    ['holylight', '성스러운 빛', 'light', 60, 'heal', 0.5, 30, 14, {}],
    ['thunderfall', '낙뢰', 'thunder', 64, 'rain', 3.2, 30, 6, { count: 5, radius: 70 }],
    ['quake', '지진', 'earth', 68, 'nova', 3.6, 30, 7, { radius: 170 }],
    ['stormblade', '폭풍 칼날', 'wind', 72, 'bolt', 2.4, 26, 2.5, { count: 5, pierce: true }],
    ['barrier', '빛의 결계', 'light', 76, 'shield', 0.55, 30, 20, { dur: 8 }],
    ['waterfall', '대폭포', 'water', 80, 'rain', 3.4, 34, 7, { count: 7, radius: 70 }],
    ['sunburst', '태양 폭발', 'fire', 84, 'nova', 4.4, 40, 8, { radius: 200 }],
    ['thorspear', '천둥의 창', 'thunder', 88, 'beam', 4.8, 40, 6, { len: 400, w: 50 }],
    ['earthrage', '대지의 분노', 'earth', 92, 'rain', 4.2, 44, 8, { count: 9, radius: 80 }],
    ['judgement', '심판의 빛', 'light', 96, 'rain', 4.8, 50, 9, { count: 8, radius: 90 }],
    ['elemental', '원소 해방', 'light', 100, 'nova', 6.0, 70, 15, { radius: 260 }],
    // v87 어둠 마법 4개 (저주: 맞은 적이 4초 동안 받는 피해 +20%)
    ['darkorb', '어둠 구슬', 'dark', 12, 'bolt', 1.6, 8, 1.2, {}],
    ['cursefog', '저주의 안개', 'dark', 42, 'nova', 2.3, 18, 5, { radius: 120 }],
    ['shadowspear', '그림자 창', 'dark', 70, 'beam', 3.4, 28, 4.5, { len: 330, w: 34 }],
    ['abyss', '심연의 비', 'dark', 90, 'rain', 4.4, 46, 8, { count: 8, radius: 80 }]
  ];
  /* v334 마법 균형 (선생님 12/14 "많이 쓰는 스킬은 약간 낮추고 안 쓰는 스킬은 좋게")
   *  12/14 조사: 최근 3주 Lv20 이상 20명 장착 → '여러 곳에 떨어짐(rain)' 이 압도적 (뇌우·무덤 가시·심판의 빛 …)
   *  rain 은 떨어지는 줄기가 모두 가까운 몬스터를 노려 보스 하나에 count 번 다 맞음 → 주변 폭발·일직선·장판·돌진은 거의 안 씀(0~10%).
   *  기본·융합 마법 모두 game.js skill() 에서 kind 별로 곱함 (데이터 숫자는 그대로 두고 여기서만 조절)
   *    pow  : 위력 배수 · cd : 재사용 배수 · rad : 범위(radius) 배수 · len/w : 일직선 길이·폭 배수
   *    waves: 주변 폭발이 0.3초 간격으로 몇 번 터지는지 · hits: 일직선이 0.25초 간격으로 몇 번 맞는지
   *    cdMin: 재사용 최소 초 · poolTick: 장판 1틱(0.5초) 피해 = 위력 × 이 값 (예전 0.35) · poolDur: 장판 시간 + 초 */
  const SKBAL = {
    rain: { pow: 0.85, cdMin: 5 },   // cdMin: 재사용 최소 초 (번개 화살+바람 칼날 뇌우가 2초마다 9줄기 → 보스에 초당 16배였음)
    nova: { pow: 1.25, cd: 0.85, rad: 1.15, waves: 3 },
    beam: { pow: 1.2, cd: 0.85, len: 1.1, w: 1.3, hits: 3 },
    pool: { poolTick: 0.55, poolDur: 1 },
    dash: { pow: 3.0, cd: 0.7 }
  };
  const FUCD = { pool: 5, nova: 4, beam: 3.5 };   // 융합 스킬의 재사용 최소 초 (12/28 선생님: 재사용이 짧은 한 발 스킬이 여러 번 맞는 융합이 되어 가운데 조합의 7배였음)
  const SKILLS = {};
  SK.forEach(([id, name, el, lv, kind, pow, mp, cd, ex]) => {
    SKILLS[id] = Object.assign({ id, name, el, lv, kind, pow, mp, cd, village: Math.min(8, Math.floor((lv - 1) / 10)), price: Math.round(30 + lv * lv * 1.5) }, ex);
  });

  /* 융합: 서로 다른 원소 마법 2개 → 새 마법 (마법 학교에서)
   *  원소 짝마다 결과 모양(kind)과 이름이 정해져 있고, 위력은 재료 두 마법으로 계산 (game.js fuse())
   *  [원소1, 원소2, 이름, kind, 추가 값] */
  const FUSION = [
    ['fire', 'water', '증기 폭발', 'nova', { radius: 140 }],
    ['fire', 'wind', '화염 폭풍', 'rain', { count: 7, radius: 70 }],
    ['fire', 'earth', '용암 늪', 'pool', { radius: 90, dur: 4 }],
    ['fire', 'thunder', '플라즈마 탄', 'bolt', { count: 3, pierce: true, speed: 1.4 }],
    ['fire', 'light', '태양 광선', 'beam', { len: 380, w: 44 }],
    ['water', 'wind', '눈보라', 'nova', { radius: 170 }],
    ['water', 'earth', '진흙 늪', 'pool', { radius: 110, dur: 5 }],
    ['water', 'thunder', '감전 파도', 'beam', { len: 320, w: 80 }],
    ['water', 'light', '치유의 비', 'heal', {}],
    ['wind', 'earth', '모래 폭풍', 'rain', { count: 8, radius: 65 }],
    ['wind', 'thunder', '뇌우', 'rain', { count: 9, radius: 60 }],
    ['wind', 'light', '빛의 깃털', 'bolt', { count: 5, pierce: true }],
    ['earth', 'thunder', '자력 폭발', 'nova', { radius: 150 }],
    ['earth', 'light', '수호의 바위', 'shield', { dur: 10 }],
    ['thunder', 'light', '섬광 돌진', 'dash', { len: 280 }],
    // v87 어둠 융합 6개
    ['fire', 'dark', '지옥불', 'pool', { radius: 100, dur: 4 }],
    ['water', 'dark', '검은 소용돌이', 'nova', { radius: 150 }],
    ['wind', 'dark', '그림자 칼바람', 'bolt', { count: 4, pierce: true }],
    ['earth', 'dark', '무덤 가시', 'rain', { count: 8, radius: 65 }],
    ['thunder', 'dark', '검은 번개', 'beam', { len: 340, w: 46 }],
    ['light', 'dark', '혼돈의 일격', 'nova', { radius: 180 }],
    // 같은 원소끼리 7개 (선생님 12/27 17:34: 숙련도를 끝까지 올린 스킬끼리는 모두 융합)
    ['fire', 'fire', '거대한 불기둥', 'pool', { radius: 115, dur: 5 }],
    ['water', 'water', '큰 해일', 'beam', { len: 360, w: 90 }],
    ['wind', 'wind', '하늘 칼바람', 'bolt', { count: 6, pierce: true, speed: 1.2 }],
    ['earth', 'earth', '산울림', 'nova', { radius: 175 }],
    ['thunder', 'thunder', '벼락 소나기', 'rain', { count: 9, radius: 62 }],
    ['light', 'light', '눈부신 빛기둥', 'beam', { len: 400, w: 50 }],
    ['dark', 'dark', '깊은 그림자', 'rain', { count: 8, radius: 68 }]
  ];
  const fusionOf = (e1, e2) => FUSION.find(f => (f[0] === e1 && f[1] === e2) || (f[0] === e2 && f[1] === e1)) || null;

  /* ---------------- 마을 건물 ----------------
   *  type: potion(포션 가게) · school(마법 학교) · chief(이장 집) · castle(성, 마지막 마을)
   *  x, y, w, h = 칸 (마을 지도 36 × 22) · door = 문 칸 (건물 아래 가운데) */
  const BUILDINGS = [
    { type: 'potion', name: '약방', x: 4, y: 5, w: 7, h: 4, roof: '#D2343A' },   // v144 선생님 그림으로 바꾸며 크게 (예전 x5 y4 6×4)
    { type: 'school', name: '도술 서원', x: 22, y: 5, w: 11, h: 4, roof: '#7E4DE0' },   // v144 (예전 x25 y4 7×4)
    { type: 'chief', name: '이장 댁', x: 4, y: 15, w: 9, h: 4, roof: '#3E9E58' },   // v144 (예전 x6 y13 6×4)
    { type: 'train', name: '훈련장', x: 13, y: 6, w: 5, h: 3, roof: '#C8402A' }   // v144 훈련장 (허수아비 10초 딜량) · v150 그림 bld_train.png = Gemini (한옥 훈련장)
  ];
  const CASTLE = { type: 'castle', name: '부산진성', quest: true, x: 23, y: 14, w: 10, h: 6, roof: '#5A5A70' };   // v144 새 성 그림 · 커진 서원과 안 겹치게 2칸 아래로 (예전 y12)

  /* ---------------- 사람(NPC) · v41 ----------------
   *  av = 사이트 아바타 옷 그대로 (avatar/avatar.js 의 아이템 id) → 플레이어와 같은 그림체
   *  hello = 창을 열 때 하는 말 (아무거나 하나) · lines = 근처에 가면 머리 위 말풍선 */
  const NPCS = {
    potion: { name: '약방 아씨 미나', img: 'npc_potion', h: 62, names: ['약방 아씨 미나', '약방 아씨 소연', '약방 아씨 연화', '약방 아씨 해랑', '약방 아씨 단비', '약방 아씨 설아', '약방 아씨 보라', '약방 아씨 은비', '약방 아씨 초롱'], color: '#FF9AA0', av: { skin: 's2', hair: 'h_bun', face: 'f_glasses', top: 't_doctor', bottom: 'b_skirt', shoes: 'sh_red' },
      hello: ['어서 와요! 오늘 끓인 물약이 아주 잘 됐어요.', '사냥 가기 전에 물약은 넉넉히! 쓰러지면 손해예요.', '안 쓰는 물건은 여기서 팔아도 돼요. 값은 좀 깎이지만요.'] },
    school: { name: '서원 도사 루멘', img: 'npc_school', h: 66, names: ['서원 도사 루멘', '서원 도사 청암', '서원 도사 운곡', '서원 도사 해암', '서원 도사 석봉', '서원 도사 설봉', '서원 도사 현무', '서원 도사 운학', '서원 도사 백운'], color: '#D8B8FF', av: { skin: 's1', hair: 'h_long', hat: 'hat_wizard', face: 'f_beard', top: 't_robe', bottom: 'b_ninja', shoes: 'sh_black' },
      hello: ['스킬은 원소의 대화란다. 두 원소를 섞으면 새 스킬이 태어나지.', '마을마다 가르치는 스킬이 다르단다. 멀리 다녀 보거라.', '많이 써 봐야 손에 익는단다. 숙련도가 20이 되면 스스로 깨우치게 되지.', '융합은 내가 가르치는 것이 아니란다. 어디에 있든 네 안에서 깨우치는 것이지.'] },
    chief: { name: '이장님', img: 'npc_chief', h: 66, names: ['의주 이장님', '평양 이장님', '한양 이장님', '충주 이장님', '남원 이장님', '진주 이장님', '통영 이장님', '동래 이장님', '부산 이장님'], color: '#9AF0B0', av: { skin: 's3', hair: 'h_topknot', hat: 'hat_gat', face: 'f_mustache', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black' },
      hello: ['어서 오게! 여기가 자네의 귀환 장소일세.', '먼 길을 떠난다면 큰 도시의 역참에서 말을 타게나.', '무리하지 말게. 쓰러지면 이 집 앞에서 다시 깨어날 걸세.'] },
    castle: { name: '도원수', img: 'npc_castle', h: 70, color: '#FFE45C', av: { skin: 's1', hair: 'h_curly', hat: 'hat_emperor', face: 'f_beard', top: 't_suit', bottom: 'b_armor', shoes: 'sh_gold', back: 'bk_cape' },
      hello: ['잘 왔소. 왜성 깊은 곳에서 흑룡 이무기가 깨어나고 있소…', '왜군과 요괴가 한데 엉켜 몰려오고 있소. 힘을 길러 두시오.'] },
    guard: { name: '성 파수꾼', color: '#C9D0F0', img: 'npc_guard', h: 66,   // v130 그림 파수꾼 (투구·창·방패) · 그림을 못 받으면 아래 아바타
      av: { skin: 's4', hair: 'h_short', hat: 'hat_darkhelm', top: 't_armor', bottom: 'b_armor', shoes: 'sh_black' },
      lines: ['예를 갖추시오.', '성은 안전하오.', '왜성 쪽 용암 지대는 조심하시오!'] }
  };
  // 마을을 돌아다니는 사람 (마을마다 2명씩 번갈아)
  const VILLAGERS = [
    { name: '꼬마 콩이', img: 'npc_vil1', h: 54, names: ['꼬마 콩이', '꼬마 팥이', '꼬마 보리', '꼬마 조약돌', '꼬마 별이', '꼬마 눈송이', '꼬마 다람', '꼬마 꽃님', '꼬마 봄이'], av: { skin: 's2', hair: 'h_twin', top: 't_pe', bottom: 'b_shorts', shoes: 'sh_red' }, lines: ['분수 물 진짜 시원해!', '오른쪽 끝으로 가면 사냥터래!', '나도 커서 마법사 될 거야!'] },
    { name: '나무꾼 아저씨', img: 'npc_vil2', h: 66, names: ['나무꾼 아저씨', '나무꾼 덕배', '나무꾼 칠복', '나무꾼 만석', '나무꾼 억쇠', '나무꾼 두쇠', '나무꾼 삼돌', '나무꾼 봉구', '나무꾼 갑돌'], av: { skin: 's3', hair: 'h_short_brown', hat: 'hat_straw', face: 'f_mustache', top: 't_overall', bottom: 'b_jeans', shoes: 'sh_boots' }, lines: ['숲에 슬라임이 많아졌어.', '약방 물약은 정말 잘 들어.', '이장님 댁에 들르면 멀리 갈 수 있다네.'] },
    { name: '여행자 하늘', img: 'npc_vil3', h: 64, names: ['여행자 하늘', '여행자 바다', '여행자 노을', '여행자 새벽', '여행자 들꽃', '여행자 솔바람', '여행자 이슬', '여행자 달님', '여행자 해님'], av: { skin: 's1', hair: 'h_ponytail', hat: 'hat_elfhood', top: 't_elf', bottom: 'b_cargo', shoes: 'sh_hightop', back: 'bk_bag2' }, lines: ['왜군이 사냥터마다 숨어 있대!', '보스는 꼭 장비를 떨어뜨린대!', '도술 서원에서 융합을 배워 봐.'] },
    { name: '떠돌이 장인 철수', img: 'npc_vil4', h: 64, names: ['떠돌이 장인 철수', '떠돌이 장인 만복', '떠돌이 장인 석구', '떠돌이 장인 태복', '떠돌이 장인 용팔', '떠돌이 장인 순돌', '떠돌이 장인 판돌', '떠돌이 장인 춘삼', '떠돌이 장인 덕구'], av: { skin: 's4', hair: 'h_spiky', face: 'f_goggles', top: 't_vest', bottom: 'b_cargo', shoes: 'sh_black' }, lines: ['정예 장비는 반짝반짝 빛나지.', '레벨이 모자라면 장비를 못 입어.', '마을 대장간에서 장비를 강화해 봐!'] }
  ];
  /* v80 조선군 진영 사람들 (마을마다 · Meshy 그림 img/v79/jo_*.png · 말 걸면 lines 중 하나) */
  const ARMY = {
    spear: { name: '조선 창병', img: 'jo_spear', color: '#9AE6FF', lines: ['왜군이 또 몰려온다는 소식이오!', '창끝을 잘 갈아 두었소.', '이 마을은 우리가 지키겠소!'] },
    bow: { name: '조선 궁수', img: 'jo_bow', color: '#9AE6FF', lines: ['편전 한 발이면 백 보 밖도 맞히지!', '조총보다 활이 빠르다오.', '사냥터 왜군을 조심하시오.'] },
    militia: { name: '의병', img: 'jo_militia', color: '#9AF0B0', lines: ['나라가 어려우니 농사짓던 손으로 칼을 들었소.', '우리 고을은 우리가 지킨다!', '의병장께서 곧 오신다오.'] },
    porter: { name: '군량 짐꾼', img: 'jo_porter', color: '#FFD27A', lines: ['군량미 나르는 중이오, 비켜 주시오!', '수레가 무거워 허리가 휘겠소.', '쌀 한 톨도 귀한 때라오.'] },
    monk: { name: '승병', img: 'jo_monk', color: '#FFD27A', lines: ['산사의 스님들도 나라를 위해 일어섰소.', '나무아미타불… 그래도 싸움은 싸움이오.', '몸과 마음을 함께 단련하시오.'] },
    horse: { name: '기마 순찰병', img: 'jo_horse', color: '#9AE6FF', h: 76, lines: ['순찰 중이오! 이상 없소!', '말이 지쳤으니 잠깐 쉬어 가겠소.', '왜군 척후가 보이면 알려 주시오.'] },
    general: { name: '조선 장수', img: 'jo_general', color: '#FFE45C', h: 70, lines: ['마지막 왜성만 무너뜨리면 된다!', '그대의 활약은 진영에도 소문이 났소.', '모두 자리를 지켜라!'] },
    doctor: { name: '군의관', img: 'jo_doctor', color: '#FF9AA0', lines: ['다친 병사가 너무 많소… 약초가 모자라오.', '물약은 약방 아씨에게서 사 가시오.', '조금만 참게, 곧 나을 걸세.'] },
    hurt1: { name: '다친 병사', img: 'jo_hurt1', color: '#FF8A8E', h: 46, lines: ['으윽… 왜군 조총에 맞았소…', '물… 물 한 모금만…', '조금만 쉬면 다시 싸울 수 있소…'] },
    hurt2: { name: '다친 병사', img: 'jo_hurt2', color: '#FF8A8E', h: 52, lines: ['다리를 다쳐 걸을 수가 없소…', '동료들은 아직 사냥터에…', '꼭 왜군을 몰아내 주시오!'] }
  };
  // v85 역참 (마을마다 하나) — 다른 마을로 한 번에 이동
  //  레벨 제한 = 가는 마을의 시작 레벨(LV_RANGE[도착][0]) 이상 · 이용료 = 거리(마을 칸 수) × 도착 마을 번호(1~9) × feeUnit G
  //  예) 의주(1) → 평양(2) = 1 × 2 × 20 = 40G · 의주 → 부산(9) = 8 × 9 × 20 = 1,440G · 부산 → 의주 = 8 × 1 × 20 = 160G   (v169 마을 이름: 의주·평양·한양·충주·남원·진주·통영·동래·부산)
  const STATION = { name: '역참지기 바람이', img: 'npc_station', h: 64, names: ['역참지기 바람이', '역참지기 구름이', '역참지기 번개', '역참지기 질풍이', '역참지기 산들이', '역참지기 눈보라', '역참지기 돌개', '역참지기 하늬', '역참지기 회오리'], color: '#9AE6FF', feeUnit: 20, sxFee: 3000, av: { skin: 's2', hair: 'h_short', top: 't_vest', bottom: 'b_cargo', shoes: 'sh_black' },
    hello: ['어디로 모실까요? 말이 바람처럼 달립니다!', '먼 마을일수록 말을 여러 번 갈아타야 해서 값이 올라요.', '그 마을 시작 레벨이 안 되면 위험해서 못 모셔요.', '한 번에 휙! 걸어가는 것보다 훨씬 빠르지요.'],
    lines: ['히히힝~', '말 먹이를 줘야겠군.', '역참 이용하세요!'] };
  const stationFee = (from, to) => Math.abs(to - from) * (to + 1) * STATION.feeUnit;   // from·to = 마을 번호 0~8
  // v60 마을 대장간 (마을마다 한 명 · 서 있음 · 가까이 가면 강화 창)
  const SMITH = { name: '대장장이 무쇠', img: 'npc_smith', h: 64, names: ['대장장이 무쇠', '대장장이 쇠돌', '대장장이 돌쇠', '대장장이 강쇠', '대장장이 단철', '대장장이 쇠북', '대장장이 불꽃', '대장장이 망치', '대장장이 화덕'], color: '#FFB86B', av: { skin: 's4', hair: 'h_spiky', face: 'f_goggles', top: 't_vest', bottom: 'b_cargo', shoes: 'sh_black' },
    hello: ['불이 잘 달궈졌네! 뭘 두드려 볼까?', '강화는 운이야. 실패하면 장비가 산산조각 나니 각오하게!', '+20 까지 가면 전설이 되는 거지. 허허!', '높이 올라갈수록 망치가 무거워진다네. 골드도 두 배씩!', '목표 단계를 고르면 한 번에 두드려 주지!'],
    lines: ['땅! 땅! 땅!', '강화하러 왔나?', '불꽃이 좋구먼!'] };

  // v110 NPC 그림(img/v79/npc_*.png) · 같은 그림을 쓰는 마을마다 이름만 다르게 (names[마을 번호 0~8])
  const npcDef = (def, r) => {
    if (def === NPCS.castle && REGIONS[r] && REGIONS[r].castle && REGIONS[r].castle.lord) { const C = REGIONS[r].castle; return Object.assign({}, def, { name: C.lord, hello: C.hello || def.hello }); }   // v169 성마다 다른 성지기 (부산진성은 도원수)
    return def && def.names && def.names[r] && def.names[r] !== def.name ? Object.assign({}, def, { name: def.names[r] }) : def;
  };

  /* ---------------- v149 펫 (선생님 11/15 결정 · 설계서 claude/v149-설계서_숨은던전·사방신·펫.md 8장) ----------------
   *  이장 댁 이장이 판매 · 한 번 뽑기 PET.price G · 확률 = 등급 rate(%) · 잠긴 등급(영웅 = 사방신 넷 · 전설 = 광개토대왕)의 확률은 열린 등급에 비율대로 나눔
   *  스탯 = 가진 펫 모두의 (등급 stat × (1 + 강화 × 0.1)) 를 힘·민첩·지혜·체력·저항 다섯 가지에 모두 더함 · 데리고 다니는 펫(보이기만)은 1마리
   *  강화: 같은 펫 1마리를 재료로 +1 (골드 안 씀) · 최대 +10 · 성공 확률 = 장비 강화와 같음 · 실패하면 keep 확률로 그대로, 나머지는 한 단계 내려감 (부서지지 않음)
   *  mon = 몬스터 이름 (그 몬스터 그림을 작게) · img = 따로 그림(img/v79/<img>.png, 선생님 그림이 오면 넣음) */
  const PET_GRADE = [
    { k: 'n', name: '일반', color: '#FFFFFF', stat: 1, rate: 40 },
    { k: 'a', name: '고급', color: '#9AF0B0', stat: 5, rate: 30 },
    { k: 'r', name: '희귀', color: '#7FC8FF', stat: 10, rate: 20 },
    { k: 'h', name: '영웅', color: '#D8A8FF', stat: 20, rate: 8, lock: 'hero', lockTxt: '사방신 넷을 모두 이기면 열려요' },
    { k: 'l', name: '전설', color: '#FFD23F', stat: 40, rate: 2, lock: 'legend', lockTxt: '광개토대왕을 구하면 열려요' }
  ];
  const PETS = [];
  [['초록 슬라임', '아기 토끼버섯', '노랑 꽃잎몬', '보라 독버섯', '동굴 박쥐', '반딧불 정령', '도깨비불', '모래 슬라임', '눈 슬라임', '빛 버섯'],
   ['숲 늑대', '구미호', '고목 골렘', '모래 늑대', '사막 전갈', '산양', '용암 도마뱀', '얼음 박쥐', '얼음 골렘', '수정 늑대'],
   ['설산 구미호', '빙하 전갈', '보라 구미호', '자수정 용', '하늘 구미호', '깃털 그리핀', '불꽃 정령', '새끼 용', '가마솥 불망령', '번개 망령']]
    .forEach((list, g) => list.forEach((mon, i) => PETS.push({ id: PET_GRADE[g].k + (i + 1), g, name: mon, mon })));
  // 영웅·전설: 선생님 그림이 오기 전까지 비슷한 몬스터 그림을 임시로 (img 가 생기면 그 그림)
  [['h1', 3, '청룡', '자수정 용', 'pet_blue', 'sx_cr'], ['h2', 3, '주작', '불꽃 정령', 'pet_red', 'sx_jj'], ['h3', 3, '백호', '수정 늑대', 'pet_white', 'sx_bh'], ['h4', 3, '현무', '빙하 전갈', 'pet_black', 'sx_hm'],
   ['l1', 4, '광개토대왕', '왜성 수문장', 'pet_king', 'sx_king_idle']].forEach(([id, g, name, mon, img, art]) => PETS.push({ id, g, name, mon, img, art }));
  // v182 선생님 11/23: 이순신 장군님 던전 펫 — 등급 능력치는 광개토대왕 때와 같음(영웅 +20 · 전설 +40) · 펫마다 따로 잠김(plock)
  //  거북선(영웅) · 이순신(전설) 모두 = 던전을 처음 깨면(와키자카) — 선생님 11/23 11:31 → 그 뒤 이장 댁 뽑기에 나옴 (던전이 리셋돼도 계속 열림)
  PETS.push({ id: 'h5', g: 3, name: '거북선', mon: '자수정 용', img: 'pet_turtle', art: 'ys_turtle', ph: 46, plock: 'ysT', lockTxt: '이순신 장군님 던전의 「왜장들의 회합」을 한 번이라도 이기면' },   // v214 선생님 11/26: 거북선은 회합만 깨도 · v182 선생님 11/23: 두 펫 모두 던전을 깬 사람만
    { id: 'l2', g: 4, name: '이순신', mon: '왜성 수문장', img: 'pet_yi', art: 'ys_yi', ph: 80, plock: 'ysY', lockTxt: '이순신 장군님 던전을 공략하면(와키자카를 이기면)' });
  /* v328 선생님 12/14: 요괴 펫 30종 (skillcom RPG 전체 요괴 · 시안 gogo-work 요괴펫_시안_v1.md) — 일반 8 · 고급 7 · 희귀 6(저승 망령) · 영웅 6 · 전설 3 + 보상 「옥빛 시계 요정」
   *  일반~희귀 = 처음부터 뽑기 · 영웅·전설 = 그 보스를 이기면(plock · game.js plockOk) · 특수 능력 = game.js PET_SP kind */
  [['장승 요괴', '다리 밑 도깨비', '강가 장승', '산성 장승', '모래 도깨비', '광부 도깨비', '눈보라 도깨비', '고드름 정령'],
   ['잿빛 여우 요괴', '그림자 도깨비', '천둥 도깨비', '어둠 도깨비', '별빛 유령', '벚꽃 정령', '바람 정령'],
   ['서리 망령', '독사 망령', '톱날 망령', '쇠사슬 망령', '회오리 망령', '그림자 망령']]
    .forEach((list, g) => list.forEach((mon, i) => PETS.push({ id: PET_GRADE[g].k + (i + 11), g, name: mon, mon, yk: 1 })));
  [['h6', 3, '도깨비 장군', 'cj_g1', 'cj1', '충주 탄금대의 도깨비 장군을 이기면'], ['h7', 3, '불가사리', 'cj_g2', 'cj2', '충주 탄금대의 불가사리를 이기면'], ['h8', 3, '어둑시니', 'cj_g3', 'cj3', '충주 탄금대의 어둑시니를 이기면'],
   ['h9', 3, '되살아나는 망령 요괴', 'tg_b1_idle', 'tg1', '시간의 틈 1번 맵 보스를 이기면'], ['h10', 3, '시간을 부수는 거인 요괴', 'tg_b2_idle', 'tg2', '시간의 틈 2번 맵 보스를 이기면'], ['h11', 3, '시간 먹는 철갑 고래 요괴', 'tg_b3_idle', 'tg3', '시간의 틈 3번 맵 보스를 이기면'],
   ['l3', 4, '용소의 이무기', 'imugi', 'cjB', '탄금대 용소의 이무기를 이기면'], ['l4', 4, '천 개의 눈 요괴', 'tg_b7_idle', 'tgK', '시간을 삼킨 요괴왕을 이기면'], ['l5', 4, '시간을 삼킨 요괴왕', 'tg_b8_idle', 'tgK3', '시간을 삼킨 요괴왕을 3번 이기면'],
   ['l6', 4, '옥빛 시계 요정', 'pet_fairy', 'gift', '요괴왕을 처음 이기면 1마리 받아요 (뽑기에는 안 나옴)']]
    .forEach(([id, g, name, art, plock, lockTxt]) => PETS.push({ id, g, name, mon: name, art, ph: g === 4 ? 78 : 62, plock, lockTxt, yk: 1 }));   // art = 선생님 그림(있으면 몬스터 그림 대신)
  const PET = { price: 10000, max: 10, per: 0.1, rate: [95, 90, 85, 80, 70, 60, 50, 40, 35, 30],   // v310 펫 강화 확률은 옛 표 그대로 (장비 표만 3단계 밂)
    keep: i => (i < 4 ? 1 : i < 7 ? 0.7 : 0.5), maxOwn: Infinity, soul: 20, scale: 0.46 };   // v312 선생님 12/11: 펫 한도 없앰(예전 300) · soul = 영혼석 몇 개면 선택 상자 1개

  /* ---------------- v150 숨은 던전 '사신의 땅' (설계서 claude/v149-설계서_숨은던전·사방신·펫.md 1~5장) ----------------
   *  18번 사냥터(왜군 척후 진지) 위쪽 숨은 입구 → 환생 1번 이상만 · 혼자 하는 지도(다른 사람 안 보임) · 25칸 중 새 지도 20장
   *  지도는 world.js 특별 지역(custom)으로 등록 (exits 로 위·아래·왼쪽·오른쪽 연결) · 바닥 = img/v79/sx*_ground·path·water.jpg
   *  보스: 사방신 Lv.250 (자기 속성 피해 0) · 사방신 모두(넷이 한꺼번에) · 광개토대왕 Lv.400 (모든 피해 0, 왕을 죽인 검 → ×2)
   *  img = 보스 그림 (선생님 그림이 오면 img/v79/sx_*.png 로 바꿈 · 지금은 저승 대왕 그림을 임시로) */
  const SASIN = (() => {
    const W2 = 40, H2 = 28, OPP2 = { u: 'd', d: 'u', l: 'r', r: 'l' };
    // 엑셀 배치 (행 0 = 맨 위) · id · 이름 · 종류
    const cells = [
      ['sx_king', 3, 0, '광개토대왕의 전당', 'king'], ['sx_all', 3, 1, '사신의 회합', 'all'], ['sx_npc', 3, 2, '광개토대왕 던전 어귀', 'npc'],
      ['sx_cr', 0, 3, '청룡의 숲', 'cr'], ['sx_p1', 1, 3, '동쪽 신목길', 'path'], ['sx_p2', 2, 3, '푸른 비늘 고개', 'path'], ['sx_x1', 3, 3, '사신의 갈림길', 'path'], ['sx_p3', 4, 3, '붉은 깃 언덕', 'path'], ['sx_p4', 5, 3, '불새의 재 들판', 'path'], ['sx_jj', 6, 3, '주작의 화원', 'jj'],
      ['sx_v1', 3, 4, '네 바람의 길', 'path'],
      ['sx_bh', 0, 5, '백호의 바위산', 'bh'], ['sx_p5', 1, 5, '흰 발톱 골짜기', 'path'], ['sx_p6', 2, 5, '서쪽 쇠바위길', 'path'], ['sx_x2', 3, 5, '아래 갈림길', 'path'], ['sx_p7', 4, 5, '검은 물가', 'path'], ['sx_p8', 5, 5, '거북 등 늪', 'path'], ['sx_hm', 6, 5, '현무의 깊은 못', 'hm'],
      ['sx_v2', 3, 6, '잊힌 비석 길', 'path'], ['sx_v3', 3, 7, '숨은 동굴 안', 'path']
    ];
    const at = {}; cells.forEach(c => { at[c[1] + ',' + c[2]] = c[0]; });
    // 바닥 재질 · 지역(나무·바위 모양) — 길은 자수정 동굴(용굴), 사방신 방은 신의 색
    const LOOK = { path: ['sx', 6], npc: ['sx', 6], all: ['sxa', 6], king: ['sxk', 8], cr: ['sxb', 1], jj: ['sxr', 8], bh: ['sxw', 5], hm: ['sxd', 2] };
    /* v151 선생님 11/15: 길 13칸 = 칸마다 다른 바닥·숲·바위·연못 + 몬스터 3종(19마리) · 난이도 Lv.150(입구) → 190(사방신 방 바로 앞)
     *  사방신 방 바로 앞 칸은 그 신의 땅: 청룡 앞 = 푸른 숲(천둥) · 주작 앞 = 불 맵(용암) · 백호 앞 = 흙빛 바위산 · 현무 앞 = 물 많은 늪
     *  tex = 바닥 그림(없으면 지역 region 의 바닥) · region = 나무·바위 모양 · tree/rock = 무더기 수 · pond = 연못 수 */
    const GOD_ART = ['cr', 'jj', 'bh', 'hm'];   // v151 사방신 방 그림 지도(img/v79/arena_sx_cr·jj·bh·hm.png, Gemini)가 들어온 방 — 그림을 넣으면 'cr' 등을 적음
    const PATH = {
      sx_v3: { tex: 'sx', region: 6, lv: 150, mob: ['f61', 'f62', 'f63'], tree: 3, rock: 12, pond: 1 },   // 숨은 동굴 안 — 자수정 동굴
      sx_v2: { region: 4, lv: 155, mob: ['f41', 'f44', 'f47'], tree: 5, rock: 12, pond: 1 },               // 잊힌 비석 길 — 바위 고개
      sx_x2: { region: 1, lv: 160, mob: ['f11', 'f17', 'f19'], tree: 16, rock: 4, pond: 2 },               // 아래 갈림길 — 깊은 숲
      sx_v1: { region: 7, lv: 165, mob: ['f71', 'f72', 'f77'], tree: 9, rock: 3, pond: 4 },                // 네 바람의 길 — 구름 들판 · 연못
      sx_x1: { region: 0, lv: 170, mob: ['f65', 'f67', 'f78'], tree: 10, rock: 5, pond: 3 },               // 사신의 갈림길 — 들판
      sx_p2: { region: 1, lv: 178, mob: ['f12', 'f13', 'f14'], tree: 16, rock: 3, pond: 2 },               // 푸른 비늘 고개 — 숲
      sx_p1: { tex: 'sxb', region: 1, lv: 190, mob: ['f76', 'f87', 'f19'], tree: 14, rock: 4, pond: 3 },   // 동쪽 신목길 — 청룡 앞 (푸른 숲 · 천둥 도깨비 · 새끼 용)
      sx_p3: { region: 3, lv: 178, mob: ['f34', 'f35', 'f37'], tree: 6, rock: 8, pond: 1 },                // 붉은 깃 언덕 — 메마른 협곡
      sx_p4: { region: 8, lv: 190, mob: ['f82', 'f83', 'f85'], tree: 6, rock: 8, pond: 7 },                // 불새의 재 들판 — 주작 앞 (불 맵 · 용암 웅덩이)
      sx_p6: { region: 4, lv: 178, mob: ['f42', 'f45', 'f49'], tree: 5, rock: 13, pond: 1 },               // 서쪽 쇠바위길 — 바위산
      sx_p5: { tex: 'sxw', region: 4, lv: 190, mob: ['f65', 'f11', 'f28'], tree: 4, rock: 16, pond: 1 },   // 흰 발톱 골짜기 — 백호 앞 (흙빛 바위 · 늑대)
      sx_p7: { region: 2, lv: 178, mob: ['f21', 'f23', 'f27'], tree: 9, rock: 4, pond: 4 },                // 검은 물가 — 갈대늪
      sx_p8: { tex: 'sxd', region: 2, lv: 190, mob: ['f24', 'f52', 'f58'], tree: 6, rock: 3, pond: 9 }     // 거북 등 늪 — 현무 앞 (물 많은 늪 · 빙하 전갈)
    };
    /* v157 선생님 11/17: 그림 지도(사방신·회합·전당)의 그림 속 장애물(기둥·의자·석상·등롱·화로·나무·물·용암·바위)은 못 지나가게
     *  [왼쪽 칸, 위 칸, 오른쪽 칸, 아래 칸] (칸 = 32px · 그림 1280×896 = 40×28칸) · 막는 칸 = 2(그림 지도에선 그리지 않음) · 출구 길은 나중에 다시 뚫음 */
    const ART_BLOCK = {
      king: [[0, 0, 39, 7], [0, 8, 4, 14], [35, 8, 39, 14], [11, 10, 12, 12], [13, 8, 16, 12], [23, 8, 27, 12], [0, 16, 2, 21], [37, 16, 39, 21], [5, 20, 6, 25], [33, 20, 34, 25], [11, 22, 14, 27], [25, 22, 28, 27], [0, 25, 39, 27]],
      cr: [[0, 0, 39, 5], [16, 6, 23, 9], [0, 0, 4, 27], [4, 7, 5, 10], [4, 15, 5, 19], [34, 7, 35, 10], [36, 0, 39, 10], [36, 18, 39, 27], [4, 21, 8, 25], [13, 22, 14, 25], [25, 22, 26, 25], [34, 21, 35, 25], [0, 25, 39, 27]],
      jj: [[0, 0, 39, 5], [15, 6, 24, 9], [4, 6, 6, 9], [34, 7, 35, 10], [33, 10, 36, 18], [37, 0, 39, 27], [34, 16, 39, 27], [0, 0, 2, 9], [0, 19, 3, 27], [5, 21, 9, 25], [30, 23, 39, 27], [0, 25, 39, 27]],
      bh: [[0, 0, 39, 5], [17, 6, 22, 8], [4, 7, 5, 9], [34, 7, 35, 10], [4, 15, 5, 18], [0, 0, 3, 27], [5, 11, 7, 15], [4, 19, 9, 27], [36, 0, 39, 10], [36, 18, 39, 27], [29, 22, 39, 27], [8, 24, 10, 27], [0, 25, 39, 27]],
      hm: [[0, 0, 39, 5], [17, 6, 23, 9], [4, 7, 5, 9], [5, 6, 9, 8], [34, 7, 35, 10], [4, 15, 5, 18], [0, 0, 3, 9], [0, 19, 3, 27], [34, 10, 39, 27], [36, 0, 39, 9], [4, 20, 9, 25], [29, 21, 35, 25], [0, 25, 39, 27]],
      all: [[0, 0, 39, 4], [10, 0, 11, 6], [28, 0, 29, 6], [13, 4, 14, 6], [11, 6, 12, 8], [14, 6, 15, 7], [26, 4, 27, 6], [24, 5, 25, 7], [27, 6, 28, 7], [0, 2, 9, 9], [30, 2, 39, 10], [0, 15, 9, 24], [32, 15, 39, 24], [13, 22, 17, 27], [22, 22, 27, 27], [28, 23, 29, 25], [0, 25, 39, 27]]
    };
    function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function grid(id, ex, kind) {
      const r = seeded('sx-' + id), t = new Array(W2 * H2).fill(0), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; }, get = (x, y) => t[y * W2 + x];
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 2 || y < 2 || x >= W2 - 2 || y >= H2 - 2) set(x, y, r() < 0.5 ? 2 : 3);   // 테두리 두 칸
      (ART_BLOCK[kind] || []).forEach(([x0, y0, x1, y1]) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, 2); });   // v157 그림 속 장애물
      const cx = W2 >> 1, cy = H2 >> 1, boss = kind !== 'path';
      // 출구 자리 비우기 + 가운데까지 길 (world.js gateSpan 과 같은 자리: 위·아래 = 가운데 열 c-3~c+2 · 왼쪽·오른쪽 = 가운데 행)
      Object.keys(ex).forEach(sd => {
        if (sd === 'u' || sd === 'd') { for (let x = cx - 3; x <= cx + 2; x++) for (let k = 0; k < 3; k++) set(x, sd === 'u' ? k : H2 - 1 - k, 0); for (let y = Math.min(sd === 'u' ? 0 : cy, cy); y <= (sd === 'u' ? cy : H2 - 1); y++) for (let x = cx - 1; x <= cx; x++) set(x, y, 1); }
        else { for (let y = cy - 3; y <= cy + 2; y++) for (let k = 0; k < 3; k++) set(sd === 'l' ? k : W2 - 1 - k, y, 0); for (let x = (sd === 'l' ? 0 : cx); x <= (sd === 'l' ? cx : W2 - 1); x++) for (let y = cy - 1; y <= cy; y++) set(x, y, 1); }
      });
      if (kind === 'all' || kind === 'king' || GOD_ART.includes(kind)) return t;   // v151 사방신 방도 그림 지도가 들어오면 (GOD_ART) 테두리·출구만   // v150 선생님 Gemini 지도 그림을 쓰는 방 — 테두리·출구만 (기둥·바위는 그림에 있음)
      if (boss) {   // 보스 방: 가운데 넓은 마당 (돌기둥 네 개)
        for (let y = cy - 7; y <= cy + 6; y++) for (let x = cx - 11; x <= cx + 10; x++) if (get(x, y) !== 1) set(x, y, 0);
        [[-9, -5], [8, -5], [-9, 4], [8, 4]].forEach(([dx, dy]) => set(cx + dx, cy + dy, 3));
      }
      // 바위·나무 무더기 · 물웅덩이 (길과 출구 앞은 비움)
      const near = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (get(clampI(x + a), clampJ(y + b)) === 1) return true; return false; };
      const clampI = v => Math.max(0, Math.min(W2 - 1, v)), clampJ = v => Math.max(0, Math.min(H2 - 1, v));
      const P = PATH[id], nClu = boss ? 6 : P.tree + P.rock;
      for (let k = 0; k < nClu; k++) {
        const x0 = 4 + Math.floor(r() * (W2 - 8)), y0 = 4 + Math.floor(r() * (H2 - 8)), n = 2 + Math.floor(r() * 5), v = boss ? (r() < 0.5 ? 2 : 3) : (k < P.tree ? 2 : 3);
        if (boss && Math.abs(x0 - cx) < 13 && Math.abs(y0 - cy) < 9) continue;
        for (let i = 0; i < n; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !near(x, y, 2)) set(x, y, v); }
      }
      if (!boss) for (let k = 0; k < P.pond; k++) { const x0 = 7 + r() * (W2 - 14), y0 = 6 + r() * (H2 - 12), big = k % 2 === 0, rx = (big ? 3.2 : 2.2) + r() * 1.2, ry = (big ? 2.2 : 1.5) + r() * 0.8; for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) if (get(x, y) === 0 && !near(x, y, 2) && ((x + 0.5 - x0) / rx) ** 2 + ((y + 0.5 - y0) / ry) ** 2 <= 1) set(x, y, 4); }   // v152 연못 = 둥근 타원 (world.js softPool 이 부드럽게 그림)
      for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 0 && r() < 0.05) set(x, y, 5);   // 꽃(작은 빛 풀)
      return t;
    }
    const rows = cells.map(([id, cx, cy, name, kind]) => {
      const ex = {}; [['u', 0, -1], ['d', 0, 1], ['l', -1, 0], ['r', 1, 0]].forEach(([sd, dx, dy]) => { const to = at[(cx + dx) + ',' + (cy + dy)]; if (to) ex[sd] = to; });
      if (id === 'sx_v3') ex.d = 'v2';   // 맨 아래 → 평양 마을 (v188 선생님 11/23: 18번 사냥터 → 평양 12시 방향 입구로 옮김 · noBack)
      const P = PATH[id], mons = P ? { list: P.mob.map((f, i) => Array.isArray(f) ? { f: f[0], name: f[1], lv: P.lv, n: [8, 6, 5][i] } : { f, lv: P.lv, n: [8, 6, 5][i] }) } : {};
      const [tex, region] = P ? [P.tex || null, P.region] : LOOK[kind];
      return { id, name, pos: [cx, cy], kind, data: { w: W2, h: H2, region, t: grid(id, ex, kind), exits: ex, mons, pub: true, noBack: id === 'sx_v3', sx: kind, tex, art: kind === 'all' ? 'arena_sx_all' : kind === 'king' ? 'arena_sx_king' : GOD_ART.includes(kind) ? 'arena_sx_' + kind : null, rec: P ? P.lv : kind === 'king' ? 400 : kind === 'npc' ? 150 : 250, solo: true } };
    });
    const B = (name, img, el, imm, light, colors, say, skills) => ({ name, img, h: 150, el, immune: imm, light, shape: 'golem', colors, kind: 'boss', say, skills });
    const SXF = k => ({ idle: 'sx_' + k, atk1: 'sx_' + k + '_atk', atk2: 'sx_' + k + '_atk', cast: 'sx_' + k + '_cast', hit: 'sx_' + k + '_hit', melee: 'sx_' + k + '_melee', cast2: 'sx_' + k + '_cast2' });   // v150 사방신 자세 그림 (Gemini · 공격·마법·맞음) · v192 기본 공격(melee)·큰 마법(cast2) 더함
    const boss = {
      cr: Object.assign(B('청룡', 'sx_cr', 'thunder', 'thunder', '#FFE45C', { a: '#2FBF8F', b: '#1A6A5A', c: '#9AE6FF', d: '#5AD8FF' }, '동쪽을 지키는 푸른 용이 눈을 떴다! (번개 힘은 통하지 않는다)', ['charge', 'ring', 'fan', 'slam', 'laser']),
        { bh: 380, float: true, base: 'sx_cr_pool', baseCol: '#5AD8FF', frames: SXF('cr') }),   // v150 선생님 그림 (11/15) · 2배 크기 · 둥실둥실 떠다님 + 발밑 소용돌이 물
      jj: Object.assign(B('주작', 'sx_jj', 'fire', 'fire', '#FF4A3A', { a: '#FF4A3A', b: '#8A1E22', c: '#FFD23F', d: '#FFFFFF' }, '남쪽을 지키는 붉은 새가 날개를 폈다! (불의 힘은 통하지 않는다)', ['fan', 'ring', 'charge', 'blades', 'mines']),
        { bh: 380, float: true, baseCol: '#FF9A3D', frames: SXF('jj') }),   // v150 선생님 그림 · 날갯짓하며 떠 있음 + 발밑 불꽃 물결
      bh: Object.assign(B('백호', 'sx_bh', 'earth', 'earth', '#B07A45', { a: '#F0E8D8', b: '#7A6A5A', c: '#B07A45', d: '#FFFFFF' }, '서쪽을 지키는 흰 범이 으르렁거린다! (땅의 힘은 통하지 않는다)', ['charge', 'slam', 'blades', 'ring', 'blink']),
        { bh: 380, aura: true, baseCol: '#BDE8FF', frames: Object.assign(SXF('bh'), { walk: ['sx_bh_walk1', 'sx_bh_walk2'] }) }),   // v150 선생님 그림 · 땅을 딛고 섬 + 발밑 바람·번개 기운
      hm: Object.assign(B('현무', 'sx_hm', 'water', 'water', '#3C78F0', { a: '#3A4A7A', b: '#1D2340', c: '#3C78F0', d: '#9AE6FF' }, '북쪽을 지키는 검은 거북이 깨어났다! (물의 힘은 통하지 않는다)', ['slam', 'ring', 'fan', 'blades', 'windwall']),
        { bh: 380, aura: true, baseCol: '#3C78F0', frames: Object.assign(SXF('hm'), { walk: ['sx_hm_walk1', 'sx_hm_walk2'] }) }),   // v150 선생님 그림 · 땅을 딛고 섬 + 발밑 물결
      king: Object.assign(B('조종당하는 광개토대왕', 'sx_king_idle', 'light', 'all', '#FFD23F', { a: '#FFD23F', b: '#8A5A10', c: '#FFFFFF', d: '#FF4A3A' }, '검은 구름이 대왕을 조종하고 있다! 보통 무기는 통하지 않는다…', ['blades', 'ring', 'charge', 'slam', 'fan']), { noFx: true, freeTo: 'yo',   // v411 선생님 12/23: 왕이 적인 것이 이상함 → 머리 위 검은 구름에 조종당함 · 쓰러뜨리면 풀려나고 구름에서 검은 요괴(yo)가 나옴 (game.js kingFreed)
        // v150 선생님 Gemini 그림 7장 (11/15) · 사방신과 같은 380px · 땅을 딛고 섬 · 칼(blades·charge·slam)=들기→내려치기 · 마법(ring·fan)=손 뻗기 · 걸을 때 두 장 번갈아 · 맞으면 잠깐 움찔
        bh: 380, aura: true, baseCol: '#FF4A3A', ax: 234 / 417, skCd: [0.9, 1.3], slamR: 195, slamCd: 0.7, bladeR: 70, bladeSpread: 1.4,   // v171 선생님 11/20: 범위 기술 쿨타임 더 짧게(1.5~2.2 → 0.9~1.3초 · 내려찍기 뒤 1.2 → 0.7초) · 범위 1.5배(내려찍기 130 → 195 · 칼비 46 → 70, 퍼지는 폭 1.4배)
        castAt: [0.39, 0.66], castCol: '#FF4A8A',
        frames: { idle: 'sx_king_idle', walk: ['sx_king_walk1', 'sx_king_walk2'], atk1: 'sx_king_atk1', atk2: 'sx_king_atk2', cast: 'sx_king_cast', hit: 'sx_king_hit', melee: 'sx_king_melee', cast2: 'sx_king_cast2' } }),
      /* v411 검은 요괴 — 대왕을 조종하던 구름 속 요괴. 던전의 진짜 마지막 보스(보상·단계 깸·기록은 여기서) · 체력 = 대왕의 hpK 배 · 성스러운 검만 통함 · 그림 sx_yo_* */
      yo: Object.assign(B('검은 요괴', 'sx_yo_idle', 'dark', 'all', '#FF3D5A', { a: '#1A1026', b: '#0A0614', c: '#FF3D5A', d: '#B03CFF' }, '고구려의 시간을 요괴왕께 바칠 참이었는데! 왕의 몸이 없어도 너쯤은 내가 직접 삼켜 주마!', ['fan', 'slam', 'ring', 'blades', 'mines']), { noFx: true, bh: 340, float: true, baseCol: '#8A2CC8', hpK: 0.5, doomAt: [0.4],
        skCd: [0.9, 1.3], slamR: 180, slamCd: 0.7, bladeR: 66, bladeSpread: 1.4,
        frames: { idle: 'sx_yo_idle', atk1: 'sx_yo_atk', atk2: 'sx_yo_atk', cast: 'sx_yo_cast', hit: 'sx_yo_hit' } })
    };   // v149 선생님 11/15: 넉백(움찔·밀어내기)은 안 걸림 · 상태 이상(불·느려짐·기절·저주)은 왕을 죽인 검을 끼면 걸림
    ['cr', 'jj', 'bh', 'hm'].forEach(k => { boss[k].fxQ = 0.25; });
    ['cr', 'jj', 'bh', 'hm', 'king', 'yo'].forEach(k => { boss[k].noKnock = true; boss[k].hard = true; });   // v157 선생님 11/17: 사방신·광개토대왕 넉백(움찔·밀려남) 없음 · 더 어렵게(hard = 공격 빨리 · 마법 자주·많이 · 쿨타임 짧게, game.js bossSkill)   // v152 선생님 11/16: 사방신은 넉백·상태 이상이 1/4 만 걸림 (광개토대왕 noFx = 안 걸림 · 왕을 죽인 검을 끼면 1/4)
    const lv = { path: 150, god: 250, king: 400 };
    const rock = '광개토대왕 던전은 한 번 환생한 사람만 들어갈 수 있어요.';   // v188 입구 바위는 없앰 (평양에 광개토대왕비가 있음) → 막힐 때 알림 글로만 씀
    const npc = { name: '광개토대왕 던전 지킴이', img: 'sx_npc', h: 70, color: '#9AE6FF', nearSay: '대왕을 구할 준비가 된 자만 들어와라',   // v162 선생님 11/17: 가까이 오면 머리 위 말풍선 av: { skin: 's2', hair: 'h_long', top: 't_hanbok', bottom: 'b_hanbok', shoes: 'sh_black', back: 'bk_cape' },
      lines: ['여기는 광개토대왕 던전, 네 신이 지키는 땅이다. 동쪽 청룡, 남쪽 주작, 서쪽 백호, 북쪽 현무가 저마다 자기 땅을 지키고 있지.',
        '청룡에게는 번개가, 주작에게는 불이, 현무에게는 물이, 백호에게는 땅의 힘이 통하지 않는다. 다른 힘으로 맞서라.',
        '네 신을 모두 이기면 위쪽 문에 네 개의 불이 켜지고, 네 신이 한꺼번에 기다리는 방이 열린다.',
        '그 너머에는 광개토대왕께서 계신다. 그런데 얼마 전부터 머리 위에 검은 구름이 떠 있고, 대왕께서 전혀 다른 분이 되셨다. 누군가 조종하는 게 틀림없어…',
        '보통 무기는 대왕께 통하지 않는다. 이 던전 어딘가에 먼지 묻은 검 한 자루가 떨어져 있다더군. 몬스터나 네 신이 갖고 있을지도 모르지. 그 검을 차고 들어가라.'] };
    // on: false = 아직 숨김 (선생님 그림이 오면 true 로 · v150). 꺼져 있으면 지도 20장·18번 입구·39번 검 떨어짐이 모두 없음
    return { on: true, rows, boss, lv, rock, npc, gateMap: 'v2', entry: 'sx_v3', rockImg: 'sx_rock' /* v151 입구 바위 그림(img/v79/sx_rock.png)이 들어오면 'sx_rock' */, home: 'v2', swordSx: true,   /* v411 선생님 12/23: 먼지 묻은 검 = 광개토대왕 던전 안 몬스터·사방신 (예전 18번 사냥터) */   /* v188 선생님 11/23: 입구 = 평양(마을 2) 12시 방향 · 왕을 죽인 검 = 18번 사냥터 (예전 39번) */ swordRate: { mob: 0.03, boss: 0.3 },
      gods: ['cr', 'jj', 'bh', 'hm'], godName: { cr: '청룡', jj: '주작', bh: '백호', hm: '현무' }, fire: { cr: '#FFE45C', jj: '#FF4A3A', bh: '#B07A45', hm: '#3C78F0' } };
  })();
  /* v172 이순신 장군님 던전 (선생님 11/20 엑셀 지도) — 통영(마을 7) 남쪽 출구 → 아래로 내려가는 던전
   *  왜장 9명을 하나씩 이기면 벽화 조각 9개(S.ysp · 계속 남음) → 어귀 지킴이에게서 3×3 밀기 퍼즐(열 때마다 섞임)로 이순신·거북선 벽화 완성(S.ysMural)
   *  → 왜장들의 회합(9명 한꺼번에) 열림 → 이기면(S.ysAll) 와키자카 야스하루의 본진 열림 → 이기면 벽화·회합만 처음으로 (조각은 그대로)
   *  on 이어도 pub:false = 관리자만 보임 (선생님이 해 보고 균형이 맞으면 pub:true 로 열기) */
  const YS = (() => {
    const W2 = 40, H2 = 28;
    // 왜장 9명: [열쇠, 이름, 열, 행, 속성, 색, 한마디]
    // v191 선생님 11/23: 왜장 아홉을 3대 대첩 순서로 (고리 길 시계 방향 = 한산 ①②③ → 명량 ④⑤⑥ → 노량 ⑦⑧⑨). 열쇠(g1~g9) = 그림 파일 이름이라 그대로 둠
    //   새 이름 3명은 남는 그림을 씀: 간 미치나가 ← g6(옛 구로다) · 소 요시토시 ← g8(옛 고니시) · 다치바나 무네시게 ← g7(옛 가토 기요마사). 기술·원소 무시는 그림(열쇠)을 따라감 (ORD)
    // 왜장 9명: [열쇠, 이름, 열, 행(안 씀 · 자리는 RING), 속성, 색, 한마디]
    const GEN = [
      ['g3', '구키 요시타카', 0, 0, 'fire', '#FF4A3A', '안골포에서 물러난 구키 요시타카가 대포를 겨눈다!'],
      ['g4', '가토 요시아키', 0, 0, 'earth', '#B07A45', '안골포에서 물러설 수 없다! 가토 요시아키가 창을 고쳐 잡았다!'],
      ['g2', '구루시마 미치유키', 0, 0, 'wind', '#9AF0B0', '조선 바다에서 쓰러진 원한을 갚겠다! 바다의 사나이 구루시마 미치유키가 나타났다!'],
      ['g5', '구루시마 미치후사', 0, 0, 'wind', '#9AE6FF', '형 미치유키의 원수를 갚으러 왔다! 구루시마 미치후사가 달려든다!'],
      ['g1', '도도 다카토라', 0, 0, 'water', '#3C78F0', '수군 대장 도도 다카토라가 명량의 물길을 막는다!'],
      ['g6', '간 미치나가', 0, 0, 'dark', '#8A5AD8', '명량의 물살 속에서 간 미치나가가 검은 배를 몰고 온다!'],
      ['g8', '데라자와 히로타카', 0, 0, 'light', '#FFD23F', '순천성에 갇힌 고니시를 구하러 왔다! 데라자와 히로타카가 앞을 가로막는다!'],   // v304 선생님 12/8: 소 요시토시 → 데라자와 히로타카 (노량 해전 구원군 · 소 요시토시는 동래 동문 장수로)
      ['g7', '다치바나 무네시게', 0, 0, 'thunder', '#FFE45C', '노량 바다에 벼락이 친다! 다치바나 무네시게가 칼을 뽑았다!'],
      ['g9', '시마즈 요시히로', 0, 0, 'fire', '#FF9A3D', '귀신 같은 시마즈 요시히로가 관음포 앞바다에서 칼을 뽑았다!']
    ];
    const ORD = [2, 3, 1, 4, 0, 5, 7, 6, 8];   // 새 차례 i 의 장수가 쓰던 옛 차례 (그림 g1~g9 → 옛 SK·IMM 자리)
    // 엑셀 배치 (열, 행) · 0행 = 통영(지도에만 표시)
    // v190 선생님 11/23: '지도가 너무 복잡하다' → 한 바퀴 고리 길. 어귀에서 시계 방향으로 한산(장수 1~3) → 명량(4~6) → 노량(7~9) → 다시 어귀.
    //   가운데 줄 = 어귀 아래로 벽화의 방(ys_v5) → 왜장들의 회합 → 와키자카 본진. 칸은 붙어 있어도 LINKS 로 이은 곳만 길이 남 (고리 안쪽과 섞이지 않게)
    //   열 0~4 · 행 0 = 통영(지도에만) · 1 = 바닷길 · 2~7 = 고리 (위 줄 2 · 아래 줄 7 · 왼쪽 열 0 · 오른쪽 열 4)
    const RING = [[3, 2, 'g', 0], [4, 2, 'ys_r1', '견내량 물목'], [4, 3, 'g', 1], [4, 4, 'ys_r2', '학익진 바다'], [4, 5, 'g', 2], [4, 6, 'ys_r3', '거북 등 바위길'], [4, 7, 'g', 3],
      [3, 7, 'ys_r4', '울돌목 소용돌이'], [2, 7, 'g', 4], [1, 7, 'ys_r5', '명량 물살길'], [0, 7, 'g', 5], [0, 6, 'ys_r6', '노량 물가'], [0, 5, 'g', 6], [0, 4, 'ys_r7', '관음포 바닷길'], [0, 3, 'g', 7],
      [0, 2, 'ys_r8', '왜장의 길목'], [1, 2, 'g', 8]];
    const cells = [['ys_in', 2, 1, '통영 남쪽 바닷길', 'path'], ['ys_npc', 2, 2, '이순신 장군님 던전 어귀', 'npc'],
      ['ys_v5', 2, 3, '벽화의 바다 신전', 'path'], ['ys_all', 2, 4, '왜장들의 회합', 'all'], ['ys_boss', 2, 5, '와키자카 야스하루의 본진', 'boss']]
      .concat(RING.map(([x, y, id, nm]) => id === 'g' ? ['ys_' + GEN[nm][0], x, y, GEN[nm][1] + '의 진', 'gen', nm] : [id, x, y, nm, 'path']));
    const ringIds = cells.filter(c => RING.some(r => r[0] === c[1] && r[1] === c[2])).map(c => c[0]);
    const order = RING.map(([x, y]) => cells.find(c => c[1] === x && c[2] === y)[0]);
    const LINKS = [['ys_in', 'ys_npc'], ['ys_npc', order[0]], ['ys_npc', order[order.length - 1]], ['ys_npc', 'ys_v5'], ['ys_v5', 'ys_all'], ['ys_all', 'ys_boss']];
    for (let i = 0; i < order.length - 1; i++) LINKS.push([order[i], order[i + 1]]);
    const at = {}; cells.forEach(c => { at[c[1] + ',' + c[2]] = c[0]; }); const linked = (a, b) => LINKS.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    // 길 칸: 레벨 (입구 230 → 회합 앞 290) · 왜군 몬스터 3종 · 지역(나무·바위 모양) · 무더기 · 연못(바다 웅덩이)
    const PATH = {   // v190 고리 길 (시계 방향으로 레벨이 오름 · 반대로 돌아도 됨)
      ys_in: { region: 6, lv: 230, mob: ['f66', 'f68', 'f74'], tree: 4, rock: 8, pond: 3 },
      ys_r1: { region: 6, lv: 240, mob: ['f74', 'f79', 'f68'], tree: 4, rock: 5, pond: 6 }, ys_r2: { region: 3, sea: 2, lv: 248, mob: ['f81', 'f79', 'f74'], tree: 0, rock: 8, pond: 6 },
      ys_r3: { region: 3, sea: 1, lv: 256, mob: ['f81', 'f84', 'f79'], tree: 0, rock: 14, pond: 4 }, ys_r4: { region: 3, sea: 2, lv: 264, mob: ['f84', 'f89', 'f81'], tree: 0, rock: 6, pond: 10 },
      ys_r5: { region: 3, sea: 2, lv: 272, mob: ['f89', 'f84', 'f81'], tree: 0, rock: 10, pond: 5 }, ys_r6: { region: 3, sea: 2, lv: 278, mob: ['f89', 'f81', 'f84'], tree: 0, rock: 6, pond: 7 },
      ys_r7: { region: 3, sea: 1, lv: 284, mob: ['f89', 'f84', 'f81'], tree: 0, rock: 10, pond: 5 }, ys_r8: { region: 3, sea: 1, lv: 290, mob: ['f89', 'f84', 'f81'], tree: 0, rock: 10, pond: 4 },
      ys_v5: { region: 3, sea: 1, lv: 290, mob: ['f89', 'f84', 'f81'], tree: 0, rock: 10, pond: 4 }   /* v319 선생님 12/12: 이름은 바다인데 용암 그림 → 모래 갯바위 해변(region 3) + 바다 가장자리(sea = 덮을 쪽 수) */
    };
    function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function grid(id, ex, kind) {
      const r = seeded('ys-' + id), t = new Array(W2 * H2).fill(0), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; }, get = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= H2 ? 2 : t[y * W2 + x]);
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 2 || y < 2 || x >= W2 - 2 || y >= H2 - 2) set(x, y, r() < 0.5 ? 2 : 3);
      const cx = W2 >> 1, cy = H2 >> 1, room = kind !== 'path';
      Object.keys(ex).forEach(sd => {
        if (sd === 'u' || sd === 'd') { for (let x = cx - 3; x <= cx + 2; x++) for (let k = 0; k < 3; k++) set(x, sd === 'u' ? k : H2 - 1 - k, 0); for (let y = (sd === 'u' ? 0 : cy); y <= (sd === 'u' ? cy : H2 - 1); y++) for (let x = cx - 1; x <= cx; x++) set(x, y, 1); }
        else { for (let y = cy - 3; y <= cy + 2; y++) for (let k = 0; k < 3; k++) set(sd === 'l' ? k : W2 - 1 - k, y, 0); for (let x = (sd === 'l' ? 0 : cx); x <= (sd === 'l' ? cx : W2 - 1); x++) for (let y = cy - 1; y <= cy; y++) set(x, y, 1); }
      });
      if (room) {   // 장수·회합·본진·어귀: 가운데 넓은 마당 + 돌기둥(본진은 여섯)
        const rx = kind === 'all' || kind === 'boss' ? 15 : 11, ry = kind === 'all' || kind === 'boss' ? 10 : 7;
        for (let y = cy - ry; y <= cy + ry - 1; y++) for (let x = cx - rx; x <= cx + rx - 1; x++) if (get(x, y) !== 1) set(x, y, 0);
        (kind === 'boss' ? [[-13, -8], [12, -8], [-13, 0], [12, 0], [-13, 8], [12, 8]] : kind === 'all' ? [[-13, -8], [12, -8], [-13, 8], [12, 8]] : [[-9, -5], [8, -5], [-9, 4], [8, 4]]).forEach(([dx, dy]) => set(cx + dx, cy + dy, 3));
      }
      const near = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (get(x + a, y + b) === 1) return true; return false; };
      const P = PATH[id], nClu = room ? 5 : P.tree + P.rock;
      for (let k = 0; k < nClu; k++) {
        const x0 = 4 + Math.floor(r() * (W2 - 8)), y0 = 4 + Math.floor(r() * (H2 - 8)), n = 2 + Math.floor(r() * 5), v = room ? (r() < 0.5 ? 2 : 3) : (k < P.tree ? 2 : 3);
        if (room && Math.abs(x0 - cx) < 17 && Math.abs(y0 - cy) < 11) continue;
        for (let i = 0; i < n; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !near(x, y, 2)) set(x, y, v); }
      }
      if (!room) for (let k = 0; k < P.pond; k++) { const x0 = 7 + r() * (W2 - 14), y0 = 6 + r() * (H2 - 12), big = k % 2 === 0, rx = (big ? 3.2 : 2.2) + r() * 1.2, ry = (big ? 2.2 : 1.5) + r() * 0.8; for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) if (get(x, y) === 0 && !near(x, y, 2) && ((x + 0.5 - x0) / rx) ** 2 + ((y + 0.5 - y0) / ry) ** 2 <= 1) set(x, y, 4); }
      if (!room && P.sea) {   // v319 바다 가장자리: 나갈 길이 없는 쪽부터 물결치는 바다 (길·출구는 그대로)
        const sides = ['u', 'd', 'l', 'r'].filter(sd => !ex[sd]).sort(() => r() - 0.5).slice(0, P.sea);
        sides.forEach(sd => { const ph = r() * 6, dep = 4 + Math.floor(r() * 2);
          for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
            const along = sd === 'u' || sd === 'd' ? x : y, d0 = sd === 'u' ? y : sd === 'd' ? H2 - 1 - y : sd === 'l' ? x : W2 - 1 - x;
            const lim = dep + Math.round(1.6 * Math.sin(along * 0.35 + ph) + 0.8 * Math.sin(along * 0.9 + ph * 2));
            if (d0 < lim && get(x, y) !== 1) set(x, y, 4);
          } });
        for (let i = 0; i < t.length; i++) if (t[i] === 2) t[i] = 3;   // 해변엔 선인장(나무 칸) 대신 갯바위
      }
      for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 0 && r() < 0.04) set(x, y, 5);
      return t;
    }
    const LOOK = { npc: 6, gen: 7, all: 8, boss: 8 };
    const rows = cells.map(([id, cx, cy, name, kind, gi]) => {
      const ex = {}; [['u', 0, -1], ['d', 0, 1], ['l', -1, 0], ['r', 1, 0]].forEach(([sd, dx, dy]) => { const to = at[(cx + dx) + ',' + (cy + dy)]; if (to && linked(id, to)) ex[sd] = to; });   // v190 LINKS 로 이은 칸만
      if (id === 'ys_in') ex.u = 'v7';   // 맨 위 → 통영 (통영 쪽 길은 world.js 가 따로 뚫음)
      const P = PATH[id], mons = P ? { list: P.mob.map((f, i) => Array.isArray(f) ? { f: f[0], name: f[1], lv: P.lv, n: [8, 6, 5][i] } : { f, lv: P.lv, n: [8, 6, 5][i] }) } : {};
      return { id, name, pos: [cx, cy], kind, data: { w: W2, h: H2, region: P ? P.region : LOOK[kind], t: grid(id, ex, kind), exits: ex, mons, pub: true /* v182 선생님 11/23 11:33 공개 */, noBack: id === 'ys_in', ys: kind, yi: gi == null ? -1 : gi, rec: P ? P.lv : kind === 'boss' ? 500 : kind === 'all' ? 400 : kind === 'gen' ? 300 + gi * 12 : 230 } };
    });
    const B = (name, img, el, light, colors, say, skills, more) => Object.assign({ name, img, h: 150, el, immune: el, light, shape: 'golem', colors, kind: 'boss', say, skills, noKnock: true, hard: true, bh: 300, aura: true, baseCol: light,
      frames: { idle: img, atk1: img + '_atk', atk2: img + '_atk', cast: img + '_cast', hit: img + '_hit', walk: [img + '_walk1', img + '_walk2'] } }, more || {});   // v173 걷기 두 장 (선생님 11/20)
    // v173 대표 기술 (선생님 11/21 · 롤 아이디어): 앞 2개 = 기본(체력 70%까지) · 뒤 = 대표 기술(70% 아래부터)
    const SK = [['fan', 'slam', 'mines', 'whirl'], ['ring', 'fan', 'windwall', 'laser'], ['fan', 'ring', 'laser', 'barrage', 'bomb'], ['slam', 'charge', 'hook', 'mines'], ['fan', 'charge', 'clones', 'blink'], ['blades', 'ring', 'realm', 'gaze'], ['charge', 'slam', 'hook', 'laser'], ['ring', 'fan', 'blink', 'bomb'], ['charge', 'slam', 'charge3', 'barrage']];
    // v177 선생님 11/23: 장수마다 특성에 맞는 원소 피해 2가지 무시(그 원소가 들어간 융합 마법도 무시) · 이동 1.5배 · 공격 속도 1.5배
    const IMM = [['water', 'wind'],    // (옛 차례 · v191 부터는 ORD 로 새 차례에 맞춤) g1 도도 다카토라 — 수군 대장: 바닷물·바닷바람에 익숙
      ['wind', 'water'],               // 구루시마 미치유키 — 바다의 사나이(해적 수군)
      ['fire', 'earth'],               // 구키 요시타카 — 철갑선: 불과 돌덩이를 막는 쇠 갑판
      ['earth', 'thunder'],            // 가토 요시아키 — 땅에 박은 큰 방패와 창
      ['wind', 'thunder'],             // 구루시마 미치후사 — 바람처럼 빠른 돌진
      ['dark', 'water'],               // 구로다 나가마사 — 검은 투구, 어둠 속 매복
      ['thunder', 'earth'],            // 가토 기요마사 — 긴 창(호랑이 사냥꾼), 벼락도 버팀
      ['light', 'wind'],               // 고니시 유키나가 — 빛의 선봉장
      ['fire', 'dark']];               // 시마즈 요시히로 — 귀신 같은 조총 부대, 불과 어둠
    const gens = GEN.map((g, i) => B(g[1], 'ys_' + g[0], g[4], g[5], { a: g[5], b: '#1D2340', c: '#FFFFFF', d: '#FF4A3A' }, g[6], SK[ORD[i]], { gi: i, undying: i === 8, immune: IMM[ORD[i]], spdK: 1.5, aspd: 1.5 }));   // v191 ORD = 그림(열쇠)마다 쓰던 기술·원소 무시   // v173 시마즈 = 죽지 않는 분노
    const boss = B('와키자카 야스하루', 'ys_boss', 'dark', '#FF4A8A', { a: '#2A1F48', b: '#8A1E22', c: '#FFD23F', d: '#FF4A3A' }, '한산도에서 크게 졌던 수군 장수 와키자카 야스하루가 칼을 뽑았다! 그날의 원한을 갚겠다고 한다…',
      ['blades', 'fan', 'ring', 'slam', 'hook', 'laser', 'whirl', 'bomb', 'clones'], { immune: null, frames: { idle: 'ys_boss', atk1: 'ys_boss_atk1', atk2: 'ys_boss_atk2', cast: 'ys_boss_cast', hit: 'ys_boss_hit', walk: ['ys_boss_walk1', 'ys_boss_walk2'] }, bh: 380, skCd: [0.8, 1.1], slamR: 210, slamCd: 0.6, bladeR: 76, bladeSpread: 1.5, ysBoss: true, spdK: 2, aspd: 1.5, noCC: true });   // v177 와키자카: 모든 상태 이상(불탐·느림·밀침·기절·저주) 무시 · 공격 속도 1.5배   // v177 선생님 11/23: 와키자카 이동 속도 2배 (137 → 274 · 광폭화 때 다시 ×2)   // 광개토대왕(0.9~1.3초 · 195 · 70)보다 조금 더 어렵게
    // v174 선생님 11/22: 어귀 지킴이는 이야기만 · 벽화 퍼즐은 회합 바로 앞 '왜장의 길목'(ys_v5)의 빈 벽화 틀에서
    const npc = { name: '통제영 군관 송희립', img: 'ys_npc', h: 70, color: '#9AE6FF', nearSay: '벽화를… 장군님 벽화를 도둑맞았소!',
      av: { skin: 's2', hair: 'h_topknot', hat: 'hat_gat', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black', back: 'bk_cape' },
      lines: ['큰일 났소! 한산도 통제영에 모셔 두었던 <b>이순신 장군님 벽화</b>를 지난밤 왜군이 훔쳐 갔소.',
        '벽화 속 장군님의 기운이 두려웠던 와키자카 야스하루가 벽화를 <b>아홉 조각</b>으로 쪼갰다 하오. 그러자 <b>요괴왕</b>이 장군님께 졌던 왜장 아홉의 원혼을 불러내 한 조각씩 지키게 했다지. 장군님을 기억하는 마음까지 지우려는 게요.',
        '왜장들은 이 바닷길 곳곳에 진을 치고 있소. 하나를 이길 때마다 조각을 하나씩 되찾을 수 있을 것이오. 되찾은 조각은 그대가 계속 지니게 되오.',
        '조각 아홉을 모두 모으면 남쪽 끝 <b>왜장의 길목</b>으로 가시오. 왜군이 그림만 떼어 내고 버린 <b>빈 벽화 틀</b>이 그곳에 있소. 거기서 조각을 맞춰 주시오.',
        '왜장들은 저마다 통하지 않는 원소가 둘씩 있다 하오. 그 원소가 섞인 융합 스킬도 통하지 않으니, 스킬을 잘 골라 가시오.',
        '벽화 없이 와키자카에게 덤비는 것은 말리고 싶소. 그놈은 궁지에 몰리면 왜선을 불러 바다째 불바다로 만든다 하오…'] };
    const frame = { name: '빈 벽화 틀', color: '#FFD23F', hello: ['벽화가 걸려 있던 틀이다.'], lines: ['벽화가 떼어진 자리에 못 자국만 남아 있다…'] };   // v180 hello 없으면 말 걸 때 멈췄음
    return { on: true, rows, gens, boss, npc, frame, muralAt: 'ys_v5', only: ['파워복복'], home: 'v7', entry: 'ys_in', top: [2, 0], mural: 'ys_mural', n: GEN.length, genName: GEN.map(g => g[1]), lv: { all: 400, boss: 500 } };
  })();
  /* v224 진주성 던전 (선생님 11/27 엑셀 지도) — 진주(마을 6) 12시 방향 입구 → 위로 올라가는 십자 던전
   *  가운데 '촉석루 앞 마당'(보스방 입구) · 북(김시민) · 서(황진) · 동(논개) 세 갈래 = 빈 길 → 왜장 → 사당
   *  왜장을 이기면 사당이 열림 → 사당의 영혼과 이야기(웹툰)하면 마당의 등불이 켜짐 (논개 3시 빨강 · 김시민 12시 초록 · 황진 9시 파랑)
   *  등불 셋이 켜지면 마당 한가운데 블랙홀 → 보스 방(우키타 히데이에) · 이기면 '진주성의 무한 갑옷' + 던전 처음으로
   *  pub:false + only = 관리자 '파워복복'만 (나중에 공개) */
  const JJ = (() => {
    const W2 = 40, H2 = 28;
    // 갈래 3개: [사당 열쇠, 위인, 사당 이름, 등불 색, 등불 방향, 왜장]
    const ARM = [
      { k: 'kim', hero: '김시민', shrine: '김시민 장군 사당 · 창렬사1', col: '#3DDC84', colName: '초록', dir: 'u', clock: '12시' },
      { k: 'hwang', hero: '황진', shrine: '황진 장군 사당 · 창렬사2', col: '#3C9BFF', colName: '파랑', dir: 'l', clock: '9시' },
      { k: 'non', hero: '논개', shrine: '의암 주논개 사당 · 의기사', col: '#FF4A4A', colName: '빨강', dir: 'r', clock: '3시' }
    ];
    // 왜장 3명 (2차 진주성 공격에 실제로 온 장수 · 이순신 던전과 겹치지 않게)
    const GEN = [
      ['jj_g0', '구로다 나가마사', 'dark', '#8A5AD8', '김시민 장군이 떠난 뒤 진주성에 온 구로다 나가마사가 장군의 넋을 가두었다!', ['charge', 'harpoon', 'stealth', 'chain', 'dark'], ['dark', 'earth']],
      ['jj_g1', '깃카와 히로이에', 'water', '#3C9BFF', '깃카와 히로이에가 황진 장군의 넋 앞을 가로막는다!', ['spiral', 'boomer', 'swamp', 'ice', 'cage'], ['water', 'wind']],
      ['jj_g2', '고바야카와 다카카게', 'fire', '#FF8A3D', '이치 고개에서 황진 장군에게 군사가 막혔던 노장이 의암 길을 막아섰다!', ['sweep', 'spin', 'meteor', 'poison', 'shieldup'], ['fire', 'light']]
    ];
    // 엑셀 배치 (열, 행) · 행 6 = 진주(지도에만)
    const cells = [
      ['jj_in', 3, 5, '진주성 북쪽 성벽길', 'path'], ['jj_r1', 3, 4, '남강 물가 길', 'path'], ['jj_hub', 3, 3, '촉석루 앞 마당', 'hub'],
      ['jj_r2', 3, 2, '북장대 오르막', 'path'], ['jj_g0', 3, 1, '구로다 나가마사의 진', 'gen', 0], ['jj_s0', 3, 0, ARM[0].shrine, 'shrine', 0],
      ['jj_r3', 2, 3, '서장대 성벽길', 'path'], ['jj_g1', 1, 3, '깃카와 히로이에의 진', 'gen', 1], ['jj_s1', 0, 3, ARM[1].shrine, 'shrine', 1],
      ['jj_r4', 4, 3, '의암 가는 길', 'path'], ['jj_g2', 5, 3, '고바야카와 다카카게의 진', 'gen', 2], ['jj_s2', 6, 3, ARM[2].shrine, 'shrine', 2],
      ['jj_boss', 5, 0, '촉석루 본진 · 블랙홀 너머', 'boss']];
    const LINKS = [['jj_in', 'jj_r1'], ['jj_r1', 'jj_hub'], ['jj_hub', 'jj_r2'], ['jj_r2', 'jj_g0'], ['jj_g0', 'jj_s0'], ['jj_hub', 'jj_r3'], ['jj_r3', 'jj_g1'], ['jj_g1', 'jj_s1'], ['jj_hub', 'jj_r4'], ['jj_r4', 'jj_g2'], ['jj_g2', 'jj_s2']];
    const at = {}; cells.forEach(c => { at[c[1] + ',' + c[2]] = c[0]; }); const linked = (a, b) => LINKS.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    const PATH = {   // 길 칸: 레벨 200 이상 · 왜군 몬스터
      jj_in: { region: 5, lv: 210, mob: ['f74', 'f68', 'f79'], tree: 5, rock: 8, pond: 2 }, jj_r1: { region: 5, lv: 222, mob: ['f79', 'f74', 'f81'], tree: 3, rock: 6, pond: 5 },
      jj_r2: { region: 5, lv: 236, mob: ['f81', 'f79', 'f84'], tree: 6, rock: 10, pond: 1 }, jj_r3: { region: 5, lv: 236, mob: ['f81', 'f84', 'f79'], tree: 4, rock: 12, pond: 2 },
      jj_r4: { region: 5, lv: 236, mob: ['f84', 'f81', 'f89'], tree: 3, rock: 6, pond: 6 }
    };
    function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    // 그림 소품 자리 (칸 · 가운데 기준 dx,dy) — 10 = 막힌 칸(소품 그림은 game.js 가 그림)
    const HUB_LAMP = { u: [2, -7], l: [-9, -2], r: [8, -2] };   // 등불 (12시 · 9시 · 3시) — 길(가운데 두 칸) 바로 옆
    const BOSS_ROCK = [[-8, -5], [8, -5], [-8, 5], [8, 5]];     // 바위 방패 4개 (안 부서짐)
    function grid(id, ex, kind) {
      const r = seeded('jj-' + id), t = new Array(W2 * H2).fill(0), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; }, get = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= H2 ? 2 : t[y * W2 + x]);
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 2 || y < 2 || x >= W2 - 2 || y >= H2 - 2) set(x, y, r() < 0.5 ? 2 : 3);
      const cx = W2 >> 1, cy = H2 >> 1, room = kind !== 'path';
      Object.keys(ex).forEach(sd => {
        if (sd === 'u' || sd === 'd') { for (let x = cx - 3; x <= cx + 2; x++) for (let k = 0; k < 3; k++) set(x, sd === 'u' ? k : H2 - 1 - k, 0); for (let y = (sd === 'u' ? 0 : cy); y <= (sd === 'u' ? cy : H2 - 1); y++) for (let x = cx - 1; x <= cx; x++) set(x, y, 1); }
        else { for (let y = cy - 3; y <= cy + 2; y++) for (let k = 0; k < 3; k++) set(sd === 'l' ? k : W2 - 1 - k, y, 0); for (let x = (sd === 'l' ? 0 : cx); x <= (sd === 'l' ? cx : W2 - 1); x++) for (let y = cy - 1; y <= cy; y++) set(x, y, 1); }
      });
      if (room) {
        const big = kind === 'boss' || kind === 'hub', rx = big ? 15 : 11, ry = big ? 10 : 8;
        for (let y = cy - ry; y <= cy + ry - 1; y++) for (let x = cx - rx; x <= cx + rx - 1; x++) if (get(x, y) !== 1) set(x, y, 0);
        if (kind === 'boss') { for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 1) set(x, y, 0); BOSS_ROCK.forEach(([dx, dy]) => { for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) set(cx + dx - 1 + a, cy + dy - 1 + b, 10); }); }
        if (kind === 'hub') Object.keys(HUB_LAMP).forEach(sd => { const [dx, dy] = HUB_LAMP[sd]; set(cx + dx, cy + dy, 10); });
        if (kind === 'shrine') for (let y = 7; y <= 11; y++) for (let x = cx - 7; x <= cx + 6; x++) set(x, y, 10);   // v224 사당 더 크게   // 사당 건물 자리 (위쪽 가운데)
        if (kind === 'gen') [[-9, -5], [8, -5], [-9, 4], [8, 4]].forEach(([dx, dy]) => set(cx + dx, cy + dy, 3));
      }
      const near = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (get(x + a, y + b) === 1) return true; return false; };
      const P = PATH[id], gi = (cells.find(c => c[0] === id) || [])[5];
      const big = kind === 'boss' || kind === 'hub', prx = big ? 15 : 11, pry = big ? 10 : 8;
      // v224 꾸미기: 김시민 사당 = 소나무 숲(빽빽) · 논개 사당 = 벚꽃 숲 · 황진 사당 = 민들레 꽃밭(나무 적게) · 그 밖 방 = 가장자리 숲
      const nClu = kind === 'shrine' ? (gi === 1 ? 7 : 26) : kind === 'boss' ? 8 : room ? 14 : P.tree + P.rock + 4;
      for (let k = 0; k < nClu; k++) {
        const x0 = 3 + Math.floor(r() * (W2 - 6)), y0 = 3 + Math.floor(r() * (H2 - 6)), n = 3 + Math.floor(r() * 6), v = room ? (r() < 0.85 ? 2 : 3) : (k < P.tree + 4 ? 2 : 3);
        if (room && Math.abs(x0 - cx) < prx - 1 && Math.abs(y0 - cy) < pry - 1) continue;
        for (let i = 0; i < n; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !near(x, y, 2)) set(x, y, v); }
      }
      const nPond = room ? (kind === 'boss' ? 0 : kind === 'shrine' ? 3 : 2) : P.pond;
      for (let k = 0; k < nPond; k++) { let x0 = 7 + r() * (W2 - 14), y0 = 6 + r() * (H2 - 12); if (room) for (let q = 0; q < 40 && Math.abs(x0 - cx) < prx + 2 && Math.abs(y0 - cy) < pry + 2; q++) { x0 = 5 + r() * (W2 - 10); y0 = 5 + r() * (H2 - 10); } const rx = 2.2 + r() * 1.6, ry = 1.5 + r() * 1; for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) if (get(x, y) === 0 && ((x - x0) / rx) ** 2 + ((y - y0) / ry) ** 2 <= 1 && !near(x, y, 1)) set(x, y, 4); }
      for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 0 && r() < 0.04) set(x, y, 5);
      return t;
    }
    const LOOK = { hub: 5, gen: 5, shrine: 5, boss: 5 };
    const rows = cells.map(([id, cx, cy, name, kind, gi]) => {
      const ex = {}; [['u', 0, -1], ['d', 0, 1], ['l', -1, 0], ['r', 1, 0]].forEach(([sd, dx, dy]) => { const to = at[(cx + dx) + ',' + (cy + dy)]; if (to && linked(id, to)) ex[sd] = to; });
      if (id === 'jj_in') ex.d = 'v6';   // 맨 아래 → 진주 (진주 쪽 위 출구는 world.js 가 뚫음)
      const P = PATH[id], mons = P ? { list: P.mob.map((f, i) => Array.isArray(f) ? { f: f[0], name: f[1], lv: P.lv, n: [8, 6, 5][i] } : { f, lv: P.lv, n: [8, 6, 5][i] }) } : {};
      return { id, name, pos: [cx, cy], kind, data: { w: W2, h: H2, region: 0, /* v224 푸른 풀밭 */ t: grid(id, ex, kind), exits: ex, mons, pub: Date.now() >= OPEN_1204 /* v238 12/4 13:00 공개 (그 전 관리자만) */, noBack: id === 'jj_in', jj: kind, ji: gi == null ? -1 : gi,
        rec: P ? P.lv : kind === 'boss' ? 600 : kind === 'gen' ? 400 : 230 } };   // v224 선생님 11/28: 왜장 Lv.400 (보스 Lv.600)
    });
    const B = (name, img, el, light, colors, say, skills, more) => Object.assign({ name, img, h: 150, el, immune: el, light, shape: 'golem', colors, kind: 'boss', say, skills, noKnock: true, hard: true, bh: 300, aura: true, baseCol: light,
      frames: { idle: img, atk1: img + '_atk', atk2: img + '_atk', cast: img + '_cast', hit: img + '_hit', walk: [img + '_walk1', img + '_walk2'] } }, more || {});
    const JJH = { shot: 2, fan: 2, range: 1.5, dmg: 1.5 };   // v224 선생님 11/28 16:30: 이순신 던전보다 어렵게 — 기술 1.5배 자주(aspd 1.5→2.25) · 투사체 2배 · 부채꼴 2배 · 범위 1.5배 · 피해 1.5배
    const JJCD = 1.3;   // v302 선생님 12/8: 진주성 난이도 낮춤 — 왜장 셋·우키타의 마법(기술) 쿨타임 1.3배 (덜 자주 씀 · 기술 종류·패턴·피해·즉사기는 그대로 · game.js bossSkill 의 cdK)
    const GSKN = [
      { charge: '흑룡 돌격', harpoon: '쇠사슬 갈고리', stealth: '어둠 숨기', chain: '연쇄 폭발', dark: '검은 투구의 어둠' },
      { spiral: '소용돌이 물살', boomer: '돌아오는 물칼', swamp: '남강 늪', ice: '얼음 바닥', cage: '물의 감옥' },
      { sweep: '노장의 큰칼', spin: '불꽃 회오리', meteor: '불화살 비', poison: '불길 장판', shieldup: '노장의 방패' }];
    const gens = GEN.map((g, i) => B(g[1], g[0], g[2], g[3], { a: g[3], b: '#1D2340', c: '#FFFFFF', d: '#FF4A3A' }, g[4], g[5], { jjGen: i, immune: g[6], noFusion: true, spdK: 1.5, aspd: 2.25, jjHard: JJH, cdK: JJCD, skName: GSKN[i], undying: i === 2, undyT: 4 }));   // v224 선생님 11/28 16:25: 왜장 스킬 추천안 · 고바야카와는 체력 1 → 4초 무적
    // 보스: 기술 8개 = ① 총대장의 군기(체력 1 → 5초 무적, undying) ②~⑥ 아래 skills ⑦⑧ 즉사(체력 단계 · game.js jjDoom)
    const boss = B('우키타 히데이에', 'jj_boss', 'dark', '#B07AFF', { a: '#5A2A8A', b: '#1D2340', c: '#FFD23F', d: '#3CE8D8' }, '왜군 총대장 우키타 히데이에의 원령이 촉석루를 차지했다! 진주성을 다시 불태우겠다고 한다…',
      ['volley', 'meteor', 'phalanx', 'sweep', 'shadow'], { immune: null, frames: { idle: 'jj_boss', atk1: 'jj_boss_atk1', atk2: 'jj_boss_atk2', cast: 'jj_boss_cast', hit: 'jj_boss_hit', walk: ['jj_boss_walk1', 'jj_boss_walk2'] },
        bh: 380, skCd: [0.9, 1.3], jjBoss: true, noFusion: true, jjHard: JJH, atkFix: 7150, /* v423 보스 1.3배: 5,500 → 7,150 */ /* v338 선생님 12/14 23:15: 우키타 공격력 5,500 (예전 7,742 = 기본 5,161 × 1.5) */ cdK: JJCD, spdK: 2, aspd: 2.25, noCC: true, undying: true, undyT: 5, passAll: true,
        skName: { volley: '철포대 일제 사격', meteor: '대포 포격', phalanx: '창병 돌격', sweep: '비젠의 명검', shadow: '원군의 그림자' } });
    // 즉사 ① 진주성 총공격(바위 뒤) 50·30·10% · ② 세 깃발 군령(같은 색 링) 60·40·20% · 시전 4초(보스 무적)
    const DOOM = [{ at: 0.6, k: 'ring' }, { at: 0.5, k: 'wall' }, { at: 0.4, k: 'ring' }, { at: 0.3, k: 'wall' }, { at: 0.2, k: 'ring' }, { at: 0.1, k: 'wall' }];
    const RINGS = [{ k: 'r', col: '#FF4A4A', ch: '적', hero: '논개' }, { k: 'g', col: '#3DDC84', ch: '녹', hero: '김시민' }, { k: 'b', col: '#3C9BFF', ch: '청', hero: '황진' }];
    const npc = { name: '진주성 의병', color: '#9AE6FF' };
    return { on: true, rows, gens, boss, ARM, GEN, DOOM, RINGS, HUB_LAMP, BOSS_ROCK, castTime: 4, only: ['파워복복'], openAt: OPEN_1204, minReb: 5 /* v224 선생님 11/28 15:56: 환생 5번 이상만 입장 (최대 레벨 100 · 환생 10번) */, home: 'v6', entry: 'jj_in', hub: 'jj_hub', bossMap: 'jj_boss', top: [3, 6], lv: { boss: 600 }, npc };
  })();
  /* ── v269 선생님 12/1: 충주 「탄금대 용소」 던전 (요괴 던전 · 구슬 5) ──
   *  충주(v4) 위쪽 → 탄금대 숲길 → 열두대 바위 ①(우륵) ─ 서 구미호 · 동 도깨비 장군 → 열두대 바위 ② ─ 서 어둑시니 · 동 불가사리 → 용소(이무기 · 다음 버전)
   *  요괴 장군 Lv.500 · 이무기 Lv.800 · 입장 = 환생 10번 이상 · 공개 전에는 관리자('파워복복')만 · 장군마다 받는 피해 규칙(cjRule) · 기술 10개 */
  const CJ = (() => {
    const W2 = 40, H2 = 28;
    // [아이디, 이름, 속성, 색, 등장 대사, 기술 10, 기술 이름, 받는 피해 규칙, 방 이름]
    const GEN = [
      ['cj_g0', '구미호', 'fire', '#7FD8FF', '천 년 묵은 구미호가 꼬리 아홉 개를 펼쳤다! 우륵의 가야금 줄 세 개를 물고 있다…',
        ['orbit', 'homing', 'boomer', 'charm', 'split', 'foxdash', 'shadowleap', 'tailchain', 'tele', 'drain'],
        { orbit: '여우불 고리', homing: '여우불 셋', boomer: '여우 구슬 던지기', charm: '홀림', split: '아홉 꼬리 분신', foxdash: '혼령 질주', shadowleap: '그림자 도약', tailchain: '꼬리 사슬', tele: '순간이동 할퀴기', drain: '정기 흡수' },
        { only: ['dark', 'fire'], cut: 0.2, txt: '어둠·불 스킬만 통해요' }, '달빛 여우 고개'],
      ['cj_g1', '도깨비 장군', 'earth', '#FF5A4A', '"씨름 한 판 하자!" 외뿔 도깨비 장군이 방망이를 휘두른다!',
        ['chargeslam', 'bash', 'goblinshield', 'roar', 'charge', 'donut', 'harpoon', 'healer', 'homing', 'leap'],
        { chargeslam: '방망이 모아 내려치기', bash: '금 나와라 뚝딱!', goblinshield: '도깨비 방패', roar: '도깨비 고함', charge: '멈출 수 없는 돌진', donut: '방망이 회전', harpoon: '씨름 메치기', healer: '졸개 나와라 뚝딱!', homing: '도깨비불', leap: '씨름판 뛰어들기' },
        { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' }, '도깨비 씨름판'],
      ['cj_g2', '불가사리', 'earth', '#C9A878', '쇠를 먹는 괴물 불가사리가 무기고의 칼과 창을 씹어 삼키고 있다!',
        ['tongue', 'volley', 'burrow', 'ironeat', 'headbutt', 'shieldup', 'quake', 'meteor', 'chain', 'spin'],
        { tongue: '쇠혀 채찍', volley: '쇠바늘 뿜기', burrow: '땅굴 여행', ironeat: '쇠 삼키기', headbutt: '가시 공 굴러가기', shieldup: '가시 갑옷', quake: '땅 울리기', meteor: '쇠무더기 떨어뜨리기', chain: '쇳조각 연쇄 폭발', spin: '쇠꼬리 휘두르기' },
        { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' }, '무너진 충주 무기고'],
      ['cj_g3', '어둑시니', 'dark', '#9A7AFF', '그믐 동굴의 어둠이 일어선다… 쳐다볼수록 커지는 요괴, 어둑시니!',
        ['tentacle', 'dark', 'cage', 'grave', 'mist', 'mother', 'fearhand', 'crows', 'shadow', 'deathmark'],
        { tentacle: '그림자 손', dark: '칠흑', cage: '어둠의 고리', grave: '그림자 무덤', mist: '슬픈 안개', mother: '어둠 어멈', fearhand: '공포의 손길', crows: '까마귀 떼', shadow: '그림자 분신', deathmark: '시선 표시' },
        { only: ['fire', 'light'], cut: 0.2, txt: '불·빛 스킬만 통해요' }, '그믐 동굴']
    ];
    // 엑셀 배치 (열, 행)
    const cells = [
      ['cj_in', 3, 5, '탄금대 숲길', 'path'], ['cj_h1', 3, 4, '열두대 바위 · 우륵의 가야금', 'hub', 0],
      ['cj_r0', 2, 4, '여우 고개 오르막', 'path'], ['cj_g0', 1, 4, GEN[0][8], 'gen', 0],
      ['cj_r1', 4, 4, '씨름판 가는 길', 'path'], ['cj_g1', 5, 4, GEN[1][8], 'gen', 1],
      ['cj_r2', 3, 3, '남한강 나루 · 징검다리', 'path'], ['cj_h2', 3, 2, '열두대 절벽 위', 'hub', 1],
      ['cj_r3', 2, 2, '그믐 동굴 어귀', 'path'], ['cj_g3', 1, 2, GEN[3][8], 'gen', 3],
      ['cj_r4', 4, 2, '무기고 가는 길', 'path'], ['cj_g2', 5, 2, GEN[2][8], 'gen', 2],
      ['cj_boss', 3, 1, '탄금대 용소', 'boss']];
    const LINKS = [['cj_in', 'cj_h1'], ['cj_h1', 'cj_r0'], ['cj_r0', 'cj_g0'], ['cj_h1', 'cj_r1'], ['cj_r1', 'cj_g1'], ['cj_h1', 'cj_r2'], ['cj_r2', 'cj_h2'],
      ['cj_h2', 'cj_r3'], ['cj_r3', 'cj_g3'], ['cj_h2', 'cj_r4'], ['cj_r4', 'cj_g2'], ['cj_h2', 'cj_boss']];
    const at = {}; cells.forEach(c => { at[c[1] + ',' + c[2]] = c[0]; }); const linked = (a, b) => LINKS.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    const PATH = {   // 길 칸: Lv.300~350 · 한양 늪 몬스터(도깨비불·안개 등)
      cj_in: { lv: 300, mob: ['f24', 'f23', 'f25'], tree: 6, rock: 5, pond: 3 }, cj_r0: { lv: 320, mob: ['f25', 'f26', 'f24'], tree: 7, rock: 4, pond: 2 },
      cj_r1: { lv: 320, mob: ['f26', 'f27', 'f25'], tree: 4, rock: 7, pond: 2 }, cj_r2: { lv: 335, mob: ['f27', 'f28', 'f26'], tree: 3, rock: 5, pond: 7 },
      cj_r3: { lv: 350, mob: ['f28', 'f29', 'f27'], tree: 6, rock: 8, pond: 1 }, cj_r4: { lv: 350, mob: ['f29', ['f30', '늪 여왕의 새끼 슬라임'], 'f28'] /* v325 선생님 12/13: 사냥터 보스(늪의 여왕 슬라임)와 이름 구별 */, tree: 3, rock: 9, pond: 2 }
    };
    /* v300 선생님 12/7 "맵이 다 비슷한데 특색있게": 요괴 장군 방 4곳 + 용소 = Gemini 바닥 그림 (img/v79/arena_cj_*.png 1280×896 = 40×28칸)
     *  mood = game.js drawCjMood 분위기 (snow 얼어붙은 겨울 · fire 불 · dark 칠흑 · dust 무기고 · seal 검은 용소) · blk = 그림 속 막힌 곳 [x0, y0, x1, y1] (칸) */
    const CJ_ART = {
      cj_g0: { img: 'arena_cj_g0', mood: 'snow', blk: [[5, 18, 6, 21], [33, 18, 34, 21]] },   // 구미호: 얼어붙은 호수 · 여우 석상
      cj_g1: { img: 'arena_cj_g1', mood: 'fire' },   // 도깨비: 불타는 씨름판
      cj_g3: { img: 'arena_cj_g3', mood: 'dark' },   // 어둑시니: 칠흑 동굴
      cj_g2: { img: 'arena_cj_g2', mood: 'dust', blk: [[5, 4, 7, 8], [32, 4, 34, 7], [5, 19, 7, 23], [33, 21, 34, 23]] },   // 불가사리: 무너진 무기고 (네 귀퉁이 건물)
      cj_boss: { img: 'arena_cj_boss', mood: 'seal', blk: [[7, 4, 8, 5], [31, 4, 33, 5], [7, 20, 8, 23], [31, 20, 33, 23]] }   // 이무기: 검은 소용돌이 + 봉인석 여덟
    };
    function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function grid(id, ex, kind) {
      const r = seeded('cj-' + id), t = new Array(W2 * H2).fill(0), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; }, get = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= H2 ? 2 : t[y * W2 + x]);
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 2 || y < 2 || x >= W2 - 2 || y >= H2 - 2) set(x, y, r() < 0.5 ? 2 : 3);
      const cx = W2 >> 1, cy = H2 >> 1, room = kind !== 'path', art = CJ_ART[id];
      if (art) {   // v300 선생님 12/7: 그림 방 = 방 안(가로 5~34 · 세로 4~23)만 걷고 바깥 그림(나무·불·건물)은 막음 + 그림 속 장애물
        for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 5 || x > 34 || y < 4 || y > 23) set(x, y, 2);
      }
      Object.keys(ex).forEach(sd => {
        if (sd === 'u' || sd === 'd') { for (let x = cx - 3; x <= cx + 2; x++) for (let k = 0; k < 3; k++) set(x, sd === 'u' ? k : H2 - 1 - k, 0); for (let y = (sd === 'u' ? 0 : cy); y <= (sd === 'u' ? cy : H2 - 1); y++) for (let x = cx - 1; x <= cx; x++) set(x, y, 1); }
        else { for (let y = cy - 3; y <= cy + 2; y++) for (let k = 0; k < 3; k++) set(sd === 'l' ? k : W2 - 1 - k, y, 0); for (let x = (sd === 'l' ? 0 : cx); x <= (sd === 'l' ? cx : W2 - 1); x++) for (let y = cy - 1; y <= cy; y++) set(x, y, 1); }
      });
      const big = kind === 'boss' || kind === 'hub' || kind === 'gen', rx = big ? 15 : 11, ry = big ? 10 : 8;
      if (room) for (let y = cy - ry; y <= cy + ry - 1; y++) for (let x = cx - rx; x <= cx + rx - 1; x++) if (get(x, y) !== 1) set(x, y, 0);
      if (art) { (art.blk || []).forEach(([x0, y0, x1, y1]) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (get(x, y) !== 1) set(x, y, 2); }); return t; }   // 그림 속 장애물(석상·건물·봉인석) · 그림 방은 나무·바위·웅덩이·꽃을 뿌리지 않음 (그림에 다 있음)
      const near = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (get(x + a, y + b) === 1) return true; return false; };
      const P = PATH[id] || { tree: 4, rock: 4, pond: 1 }, nClu = room ? 14 : P.tree + P.rock + 4;
      for (let k = 0; k < nClu; k++) {
        const x0 = 3 + Math.floor(r() * (W2 - 6)), y0 = 3 + Math.floor(r() * (H2 - 6)), n = 3 + Math.floor(r() * 6), v = room ? (r() < 0.7 ? 2 : 3) : (k < P.tree + 4 ? 2 : 3);
        if (room && Math.abs(x0 - cx) < rx - 1 && Math.abs(y0 - cy) < ry - 1) continue;
        for (let i = 0; i < n; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !near(x, y, 2)) set(x, y, v); }
      }
      const nPond = room ? (kind === 'hub' ? 2 : 0) : P.pond;   // 남한강 물웅덩이
      for (let k = 0; k < nPond; k++) { const x0 = 5 + Math.floor(r() * (W2 - 10)), y0 = 5 + Math.floor(r() * (H2 - 10)); if (room && Math.abs(x0 - cx) < rx + 1 && Math.abs(y0 - cy) < ry + 1) continue; const rr = 1 + Math.floor(r() * 2); for (let b = -rr; b <= rr; b++) for (let a = -rr - 1; a <= rr + 1; a++) if (get(x0 + a, y0 + b) === 0 && !near(x0 + a, y0 + b, 1)) set(x0 + a, y0 + b, 4); }
      for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 0 && r() < 0.05) set(x, y, 5);
      return t;
    }
    const rows = cells.map(([id, cx, cy, name, kind, gi]) => {
      const ex = {}; [['u', 0, -1], ['d', 0, 1], ['l', -1, 0], ['r', 1, 0]].forEach(([sd, dx, dy]) => { const to = at[(cx + dx) + ',' + (cy + dy)]; if (to && linked(id, to)) ex[sd] = to; });
      if (id === 'cj_in') ex.d = 'v4';   // 맨 아래 → 충주
      const P = PATH[id], mons = P ? { list: P.mob.map((f, i) => Array.isArray(f) ? { f: f[0], name: f[1], lv: P.lv, n: [8, 6, 5][i] } : { f, lv: P.lv, n: [8, 6, 5][i] }) } : {};
      return { id, name, pos: [cx, cy], kind, data: { w: W2, h: H2, region: 2, t: grid(id, ex, kind), exits: ex, mons, pub: true /* v297 선생님 12/7 17:04 "던전 오픈하자" */, noBack: id === 'cj_in', cj: kind, ci: gi, art: CJ_ART[id] ? CJ_ART[id].img : null, cjMood: CJ_ART[id] ? CJ_ART[id].mood : null,
        rec: P ? P.lv : kind === 'boss' ? 800 : kind === 'gen' ? 500 : 300 } };
    });
    // 요괴 장군 (보스 틀 = 진주성 왜장과 같은 모양 · 그림 img/v79/cj_g0~3[_atk·_cast·_hit·_walk1·_walk2].png)
    const gens = GEN.map((g, i) => ({ name: g[1], img: g[0], h: 150, el: g[2], immune: null, light: g[3], shape: 'golem', colors: { a: g[3], b: '#1D2340', c: '#FFFFFF', d: '#FF4A3A' }, kind: 'boss', say: g[4], skills: g[5], skName: g[6],
      noKnock: true, hard: true, bh: 300, aura: true, baseCol: g[3], cjGen: i, cjKey: g[0], cjRule: g[7], spdK: i === 0 ? 1.8 : 1.4, aspd: 2, nb: 3, skCd: [1.1, 1.8],
      undying: i === 1, undyT: 6 /* 도깨비: 죽어도 한 판 더 */,
      frames: { idle: g[0], atk1: g[0] + '_atk', atk2: g[0] + '_atk', cast: g[0] + '_cast', hit: g[0] + '_hit', walk: (i === 2 ? [1, 2] : [1, 2, 3, 4]).map(n => g[0] + '_walk' + n) } }));   // v269 걷기 4장 (Gemini · 불가사리는 2장 + 기본 사이사이)
    /* v295 선생님 12/6: 보스 「용소의 이무기」 (A안 = Gemini v3 통그림 6동작 · img/v79/imugi[_atk·_cast·_hit·_sweep·_half].png)
     *  Lv.800 · 빛 마법만 통함(빛이 섞인 융합 마법 포함) · 받는 피해 −50% · 비늘: 머리 쪽(정면)에서 때리면 −30% (이무기는 천천히 돌아섬 → 꼬리 쪽을 노리기)
     *  60% 반룡(半龍) 변신: 뿔이 붉어지고 빨라짐(×1.3) · 석화의 응시·대해일·흑룡의 숨결을 더 자주
     *  즉사기(시전 4초 · 보스 무적): 50·20% 남한강 대홍수 → 열두대 바위(돌 발판 4곳) 위로 · 30% 승천의 번개 → 빛나는 가야금 줄 위로 (버티면 이무기가 떨어져 5초 기절 · 받는 피해 ×2)
     *  체력 1 → 여의주의 힘 5초 무적 (undying) · 몸 움직임 = v385 Gemini 영상 장면(서기·공격·마법 DBV) · 옛 hit·half·dive·rise 그림만 휘기(warp) */
    const ISK = ['wpillar', 'cage', 'sweep', 'burrow', 'poison', 'meteor', 'gaze', 'venom', 'fangs', 'tsunami', 'bubble', 'fishes', 'orbit', 'breath', 'harpoon', 'riverquake'];
    const ISKN = { wpillar: '물기둥', cage: '휘감기', sweep: '꼬리 휩쓸기', burrow: '잠수!', poison: '독안개', meteor: '번개 부르기', gaze: '석화의 응시', venom: '맹독 폭발', fangs: '독니 연타', tsunami: '대해일', bubble: '물방울 감옥', fishes: '검은 물고기 떼', orbit: '여의주 궤도', breath: '흑룡의 숨결', harpoon: '꼬리 갈고리', riverquake: '강바닥 지진' };
    const boss = { name: '용소의 이무기', img: 'imugi', h: 150, el: 'water', immune: null, light: '#B08AFF', shape: 'golem', colors: { a: '#2A2A3A', b: '#1D2340', c: '#C8A8FF', d: '#B08AFF' }, kind: 'boss',
      say: '시간을 잇던 가야금 줄이 끊기자 용소의 검은 물이 끓어오른다… 용이 되지 못한 천 년의 이무기가 여의주를 물고 일어선다!', skills: ISK, skName: ISKN,
      noKnock: true, hard: true, bh: 300, aura: true, baseCol: '#B08AFF', cjBoss: true, cjKey: 'cj_boss', cjRule: { only: ['light'], cut: 0.5, txt: '빛 스킬만 통해요' },
      spdK: 1.4, aspd: 2.25, nb: 6, skCd: [0.9, 1.5], noCC: true, undying: true, undyT: 5,
      frames: { idle: 'imugi', atk1: 'imugi_atk', atk2: 'imugi_atk', cast: 'imugi_cast', cast2: 'imugi_cast', hit: 'imugi_hit', melee: 'imugi_sweep', sweep: 'imugi_sweep', half: 'imugi_half', dive: 'imugi_dive', rise: 'imugi_rise' },
      // v295 v3.1 휘기 (첫 계정 sim3): 그림마다 [머리, 목 뿌리, 꼬리 끝] 자리 (그림 안 비율)
      warp: { imugi: [[0.783, 0.262], [0.497, 0.592], [0.165, 0.547]], imugi_atk: [[0.763, 0.244], [0.435, 0.592], [0.04, 0.547]], imugi_cast: [[0.786, 0.273], [0.449, 0.596], [0.078, 0.458]],
        imugi_hit: [[0.624, 0.225], [0.392, 0.574], [0.113, 0.592]], imugi_sweep: [[0.836, 0.232], [0.47, 0.612], [0.055, 0.469]], imugi_half: [[0.655, 0.195], [0.484, 0.635], [0.298, 0.816]] } };
    const DOOM = [{ at: 0.5, k: 'flood' }, { at: 0.3, k: 'ascend' }, { at: 0.2, k: 'flood' }];
    const ROCK12 = [[-9, -5], [9, -5], [-9, 5], [9, 5]];   // 열두대 바위 (돌 발판 · 방 가운데 기준 칸)
    return { on: true, rows, gens, GEN, boss, DOOM, ROCK12, castTime: 4, halfAt: 0.6, only: ['파워복복'], openAt: 0 /* v297 12/7 공개 */, minReb: 10, home: 'v4', entry: 'cj_in', hub: 'cj_h1', hub2: 'cj_h2', bossMap: 'cj_boss', name: '탄금대 용소', lv: { gen: 500, boss: 800 } };
  })();
  /* ─────────────────────────────────────────────────────────────────────────────
   * v301 선생님 12/7~12/8: 동래성 던전 「동래성 — 길은 빌려줄 수 없다」 (구슬 6 · 관리자 '파워복복'만 · openAt Infinity)
   *  시안 = gogo-work 동래던전_시안_v3.md · 지도 13칸(3장) · 들어가는 곳 = 동래 마을(v8) 위쪽 → 성 밖 들판
   *  환생 15번 이상 · 길 Lv.600~640 · 장수 넷 Lv.650 (위치형 약점) · 고니시 유키나가 Lv.950 (1차 = 기본 기술 · 3단계·목판·되감기는 다음 버전)
   *  성문 지키기: 문 방 = 성문 체력 12,000 · 왜군 물결 3번(10·14·18) · 사다리병은 성문 ×2 · 남쪽 장터 지붕 기왓장 도움 → 다 막으면 장수가 성문을 부수고 들어옴
   *  그림 = img/v79/dr_* (Gemini 동작 그림 · 캐릭터마다 28~39장 · game.js kingFrame 의 F.anim 으로 여러 장 움직임)
   * ───────────────────────────────────────────────────────────────────────────── */
  const DR = (() => {
    const W2 = 40, H2 = 28;
    const MV = (k, a) => a.map(n => 'dr_' + k + '_' + n);
    const seq = (p, n) => Array.from({ length: n }, (_, i) => p + (i + 1));
    // 그림 묶음: idle = 1장(크기 기준) · anim = 자세마다 여러 장 · walk = 8장
    const FR = (k, ex) => Object.assign({ idle: 'dr_' + k + '_idle1', atk1: 'dr_' + k + '_shot2', atk2: 'dr_' + k + '_bash3', cast: 'dr_' + k + '_cast3', hit: 'dr_' + k + '_hit1', down: 'dr_' + k + '_down2',
      walk: MV(k, seq('walk', 8)),
      anim: { idle: MV(k, ['idle1', 'idle2', 'idle3', 'idle4', 'idle3', 'idle2']), atk1: MV(k, seq('shot', 4)), atk2: MV(k, seq('bash', 4)), cast: MV(k, seq('cast', 4)), cast2: MV(k, seq('cast', 4)), melee: MV(k, seq('bash', 4)), hit: MV(k, seq('hit', 2)), down: MV(k, seq('down', 2)), shot: MV(k, seq('shot', 4)), bash: MV(k, seq('bash', 4)) } }, ex || {});
    /* v336 선생님 12/14 "모션 부드럽게 · 다른 것들도": Gemini 영상에서 뽑은 장면 10장씩 (vshot 쏘기·때리기 vbash·vcast 명령) — VG 에 있는 장수만 */
    const VG = { g0: 1, g1: 1, g2: 1, g3: 1 };
    const VFR = (k, F) => { if (!VG[k]) return F; const v = n => MV(k, seq(n, 10)); Object.assign(F.anim, { atk1: v('vshot'), atk2: v('vbash'), cast: v('vcast'), cast2: v('vcast'), shot: v('vshot'), bash: v('vbash') }); if (k !== 'g2') F.anim.melee = v('vbash'); F.hold = { atk1: 600, atk2: 520, cast: 760, cast2: 760 }; return F; };
    // [아이디, 이름, 속성, 색, 등장 대사, 기술 10, 기술 이름, 막는 법(위치형), 방 이름, 성문 밖 방향, 기술 → 동작]
    const GEN = [
      ['dr_g0', '마쓰라 시게노부', 'fire', '#FF6A3D', '"조총 부대, 앞으로!" 남문을 부수고 마쓰라 시게노부가 조총병을 이끌고 들어온다!',
        ['volley', 'snipe', 'drsum', 'bounce', 'meteor', 'deathmark', 'homing', 'leap', 'mist', 'turret'],
        { volley: '삼단 일제 사격', snipe: '저격 조준', drsum: '조총병 부르기', bounce: '튕기는 탄', meteor: '불화살 비', deathmark: '서양 대포', homing: '불붙은 탄환', leap: '뒤로 뛰며 쏘기', mist: '화승 연기', turret: '덫 화약' },
        { pos: 'guns', cut: 0.5, txt: '곁에 조총병이 셋 이상이면 받는 피해 −50% · 조총병 먼저!' }, '남문 · 마쓰라 시게노부', 'd',
        { volley: 'shot', snipe: 'shot', bounce: 'shot', homing: 'shot', drsum: 'cast', meteor: 'cast', deathmark: 'cast', mist: 'cast', turret: 'cast', leap: 'bash' }],
      ['dr_g1', '아리마 하루노부', 'earth', '#E0B04A', '서양 갑옷에 큰 방패! 아리마 하루노부가 서문을 부수고 들어온다… "앞에서는 나를 뚫을 수 없다!"',
        ['bash', 'guard', 'snipe', 'headbutt', 'quake', 'leap', 'phalanx', 'shieldup', 'boomer', 'charge'],
        { bash: '방패 밀치기', guard: '방패 막기', snipe: '창 던지기', headbutt: '남만 투구 박치기', quake: '땅 가르기', leap: '하늘에서 내려찍기', phalanx: '방패 벽 밀기', shieldup: '일식 갑옷', boomer: '방패 던지기', charge: '방패 돌진' },
        { pos: 'front', cut: 0.7, txt: '앞쪽 피해 −70% · 등 뒤·옆에서 때려요' }, '서문 · 아리마 하루노부', 'l',
        { bash: 'bash', guard: 'shield', snipe: 'shot', headbutt: 'bash', quake: 'cast', leap: 'bash', phalanx: 'shield', shieldup: 'shield', boomer: 'shot', charge: 'bash' }],
      ['dr_g2', '오무라 요시아키', 'wind', '#5AD88A', '말발굽 소리가 북문을 울린다! 오무라 요시아키가 창 울타리를 세운다!',
        ['charge3', 'cage', 'spin', 'fan', 'roar', 'phalanx', 'leap', 'sweep', 'harpoon', 'homing'],
        { charge3: '기마 돌격 3번', cage: '창 울타리 가두기', spin: '창 휘두르기', fan: '바람 가르기', roar: '군마 울음', phalanx: '유령 기마대', leap: '깃발 꽂고 뛰어들기', sweep: '세 번 찌르기', harpoon: '창 갈고리', homing: '바람 화살' },
        { pos: 'fence', cut: 0.6, txt: '창 울타리 안에서는 받는 피해 −60% · 울타리를 부수거나 돌진을 벽에 부딪치게!' }, '북문 · 오무라 요시아키', 'u',
        { charge3: 'rush', cage: 'cast', spin: 'bash', fan: 'shot', roar: 'cast', phalanx: 'rush', leap: 'rush', sweep: 'bash', harpoon: 'shot', homing: 'shot' }],
      ['dr_g3', '소 요시토시', 'water', '#5AB8F5', '연막 속에서 웃음소리가 들린다… 대마도 도주이자 고니시의 사위, 소 요시토시! "동래 길은 내가 잘 알지."',
        ['mist', 'harpoon', 'burrow', 'split', 'scare', 'tele', 'tsunami', 'deathmark', 'stealth', 'homing'],
        { mist: '연막탄', harpoon: '갈고리 밧줄', burrow: '물속 숨기', split: '분신 둘', scare: '상자 덫', tele: '등 뒤 찌르기', tsunami: '바닷물 휩쓸기', deathmark: '표식 처형', stealth: '그림자 걸음', homing: '물수리검' },
        { pos: 'smoke', cut: 0.5, txt: '연막 속에서는 받는 피해 −50% · 연막이 걷힐 때(1.5초) 피해 ×2!' }, '동문 · 소 요시토시', 'r',
        { mist: 'smoke', harpoon: 'shot', burrow: 'smoke', split: 'smoke', scare: 'cast', tele: 'bash', tsunami: 'cast', deathmark: 'cast', stealth: 'smoke', homing: 'shot' }]
    ];
    const cells = [
      ['dr_in', 3, 5, '성 밖 들판 · 왜군 진영', 'path'], ['dr_br', 3, 4, '해자 다리', 'path'], ['dr_wg', 3, 3, '수구문 · 성 안 물길', 'path'],
      ['dr_r3', 3, 2, '동쪽 골목', 'path'], ['dr_hub', 2, 2, '동래부 동헌 · 송상현의 넋', 'hub'], ['dr_r1', 1, 2, '서쪽 골목', 'path'], ['dr_r2', 2, 1, '북장대 오르막', 'path'],
      ['dr_mk', 2, 3, '남쪽 장터 · 백성 지붕', 'path'],
      ['dr_g0', 2, 4, GEN[0][8], 'gate', 0], ['dr_g1', 0, 2, GEN[1][8], 'gate', 1], ['dr_g2', 2, 0, GEN[2][8], 'gate', 2], ['dr_g3', 4, 2, GEN[3][8], 'gate', 3],
      ['dr_boss', 2, 5, '남문 밖 목판 · 고니시 유키나가', 'boss']];
    const LINKS = [['dr_in', 'dr_br'], ['dr_br', 'dr_wg'], ['dr_wg', 'dr_r3'], ['dr_r3', 'dr_hub'], ['dr_r3', 'dr_g3'], ['dr_hub', 'dr_r1'], ['dr_r1', 'dr_g1'], ['dr_hub', 'dr_r2'], ['dr_r2', 'dr_g2'],
      ['dr_hub', 'dr_mk'], ['dr_mk', 'dr_g0'], ['dr_g0', 'dr_boss']];
    const at = {}; cells.forEach(c => { at[c[1] + ',' + c[2]] = c[0]; }); const linked = (a, b) => LINKS.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    // 길 칸 몬스터 = 왜군 사냥터 몬스터 (f36 조총수 · f18 창병 · f32 상륙병 · f22 척후대(물) · f66 첩자 · f59/f81 왜장 무사 · f74 조총대장(땅) · f79 기마 대장(바람) · f84 조총 정예 · f89 수문장)
    const PATH = {
      dr_in: { lv: 600, mob: ['f36', 'f18', 'f84'], tree: 5, rock: 6, pond: 1 }, dr_br: { lv: 610, mob: ['f32', 'f18', 'f59'], tree: 3, rock: 5, pond: 6 },
      dr_wg: { lv: 620, mob: ['f22', 'f66', 'f36'], tree: 2, rock: 6, pond: 8 }, dr_r3: { lv: 630, mob: ['f59', 'f81', 'f66'], tree: 4, rock: 8, pond: 0 },
      dr_r1: { lv: 630, mob: ['f74', 'f81', 'f89'], tree: 4, rock: 8, pond: 0 }, dr_r2: { lv: 640, mob: ['f79', 'f32', 'f81'], tree: 7, rock: 5, pond: 0 },
      dr_mk: { lv: 620, mob: ['f84', 'f57', 'f74'], tree: 2, rock: 4, pond: 0 }
    };
    // 성문 지키기 (문 방): 성벽 줄 = 성 밖 쪽(side)에서 몇 칸 · 성문 = 그 줄 가운데 6칸 틈
    const WALL = { d: 17, u: 10, l: 12, r: 27 };
    const GATE = { hp: 12000, waves: [10, 14, 18], ladderK: 2, tileSec: 20, mob: ['f36', 'f18', 'f32'], lv: 600 };
    const ROOFS = [[9, 8], [30, 8], [10, 20]];   // 남쪽 장터 백성 지붕 3곳 (칸) — 밟으면 기왓장을 챙김
    function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function grid(id, ex, kind, gi) {
      const r = seeded('dr-' + id), t = new Array(W2 * H2).fill(0), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; }, get = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= H2 ? 2 : t[y * W2 + x]);
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 2 || y < 2 || x >= W2 - 2 || y >= H2 - 2) set(x, y, r() < 0.5 ? 2 : 3);
      const cx = W2 >> 1, cy = H2 >> 1, room = kind !== 'path';
      Object.keys(ex).forEach(sd => {
        if (sd === 'u' || sd === 'd') { for (let x = cx - 3; x <= cx + 2; x++) for (let k = 0; k < 3; k++) set(x, sd === 'u' ? k : H2 - 1 - k, 0); for (let y = (sd === 'u' ? 0 : cy); y <= (sd === 'u' ? cy : H2 - 1); y++) for (let x = cx - 1; x <= cx; x++) set(x, y, 1); }
        else { for (let y = cy - 3; y <= cy + 2; y++) for (let k = 0; k < 3; k++) set(sd === 'l' ? k : W2 - 1 - k, y, 0); for (let x = (sd === 'l' ? 0 : cx); x <= (sd === 'l' ? cx : W2 - 1); x++) for (let y = cy - 1; y <= cy; y++) set(x, y, 1); }
      });
      if (room) for (let y = 3; y < H2 - 3; y++) for (let x = 3; x < W2 - 3; x++) if (get(x, y) !== 1) set(x, y, 0);   // 문 방·동헌·목판 = 넓은 마당
      if (kind === 'gate') {   // 성벽 (10 = 막힌 칸 · 그림은 game.js drawDrGround 가 성벽·성문 그림으로)
        const sd = GEN[gi][9], L = WALL[sd];
        if (sd === 'u' || sd === 'd') { for (let x = 2; x < W2 - 2; x++) if (x < cx - 3 || x > cx + 2) set(x, L, 10); }
        else { for (let y = 2; y < H2 - 2; y++) if (y < cy - 3 || y > cy + 2) set(L, y, 10); }
        return t;
      }
      if (room) return t;
      const near = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (get(x + a, y + b) === 1) return true; return false; };
      const P = PATH[id] || { tree: 4, rock: 4, pond: 1 }, nClu = P.tree + P.rock + 4;
      const free = (x, y) => !(id === 'dr_mk' && ROOFS.some(([a, b]) => Math.abs(a - x) < 4 && Math.abs(b - y) < 3));
      for (let k = 0; k < nClu; k++) {
        const x0 = 3 + Math.floor(r() * (W2 - 6)), y0 = 3 + Math.floor(r() * (H2 - 6)), n = 3 + Math.floor(r() * 6), v = k < P.tree + 4 ? 2 : 3;
        for (let i = 0; i < n; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !near(x, y, 2) && free(x, y)) set(x, y, v); }
      }
      for (let k = 0; k < P.pond; k++) { const x0 = 5 + Math.floor(r() * (W2 - 10)), y0 = 5 + Math.floor(r() * (H2 - 10)), rr = 1 + Math.floor(r() * 2); for (let b = -rr; b <= rr; b++) for (let a = -rr - 1; a <= rr + 1; a++) if (get(x0 + a, y0 + b) === 0 && !near(x0 + a, y0 + b, 1)) set(x0 + a, y0 + b, 4); }
      for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 0 && r() < 0.04) set(x, y, 5);
      return t;
    }
    const rows = cells.map(([id, cx, cy, name, kind, gi]) => {
      const ex = {}; [['u', 0, -1], ['d', 0, 1], ['l', -1, 0], ['r', 1, 0]].forEach(([sd, dx, dy]) => { const to = at[(cx + dx) + ',' + (cy + dy)]; if (to && linked(id, to)) ex[sd] = to; });
      if (id === 'dr_in') ex.d = 'v8';   // 맨 아래 → 동래 마을
      const P = PATH[id], mons = P ? { list: P.mob.map((f, i) => Array.isArray(f) ? { f: f[0], name: f[1], lv: P.lv, n: [8, 6, 5][i] } : { f, lv: P.lv, n: [8, 6, 5][i] }) } : {};
      return { id, name, pos: [cx, cy], kind, data: { w: W2, h: H2, region: 7, t: grid(id, ex, kind, gi), exits: ex, mons, pub: true /* v308 선생님 12/11 11:16 "동래성도 바로 오픈하자" */, noBack: id === 'dr_in', dr: kind, di: gi,
        rec: P ? P.lv : kind === 'boss' ? 950 : kind === 'gate' ? 650 : 600 } };
    });
    // 왜장 넷 (보스 틀 = 충주 요괴 장군과 같음 · 그림은 Gemini 동작 그림 여러 장)
    const gens = GEN.map((g, i) => ({ name: g[1], img: g[0] + '_idle1', h: 150, el: g[2], immune: null, light: g[3], shape: 'golem', colors: { a: g[3], b: '#1D2340', c: '#FFFFFF', d: g[3] }, kind: 'boss', say: g[4], skills: g[5], skName: g[6],
      noKnock: true, hard: true, bh: 300, aura: true, baseCol: g[3], drGen: i, drKey: g[0], drRule: g[7], drPose: g[10], spdK: i === 2 ? 1.6 : 1.3, aspd: 2, nb: 3, skCd: [1.1, 1.8],
      frames: VFR(g[0].slice(3), FR(g[0].slice(3), i === 1 ? { anim: Object.assign(FR('g1').anim, { shield: MV('g1', seq('shield', 4)) }) } : i === 2 ? { anim: Object.assign(FR('g2').anim, { rush: MV('g2', seq('rush', 4)), melee: MV('g2', seq('rush', 4)) }), melee: 'dr_g2_rush2' } : i === 3 ? { anim: Object.assign(FR('g3').anim, { smoke: MV('g3', seq('smoke', 4)) }) } : {})) }));
    // 고니시 유키나가 (1차: 기본 기술 12개 · 받는 피해 늘 −30%) — 목판·되감기·즉사기·고르기 창은 다음 버전
    const BSK = ['poison', 'charge3', 'volley', 'sweep', 'drsum'];   // = PH[0] (1단계)
    const BSKN = { sweep: '반달 베기', volley: '조총 삼단 사격', charge3: '선봉 돌격 3연속', poison: '약봉지 던지기', drsum: '1군 부르기', meteor: '가도입명 깃발 (화살 비)', deathmark: '서양 대포', mist: '약재 연기', split: '평양성의 기억', clones: '평양성의 기억', donut: '약봉지 터뜨리기 (독 고리)', spin: '칼바람', harpoon: '사슬 조총', rewind: '되감기' };
    /* v302 고니시 3단계 (시안 v3 6장): 1 약봉지(100~60%) → 2 목판 넷(60~30% · 목판 곁에서는 받는 피해 −80%) → 3 되감기(30~0% · 한 번)
     *  즉사기 「대포 집중 포격」 20% (4초 · 기왓장 지붕 밑 3곳만 안전) · 최후의 돌격 10% (빨라짐) */
    const PH = [['poison', 'charge3', 'volley', 'sweep', 'drsum'],
      ['meteor', 'mist', 'deathmark', 'donut', 'poison', 'volley', 'sweep', 'drsum'],
      ['clones', 'charge3', 'spin', 'harpoon', 'volley', 'poison', 'meteor', 'donut']];
    const SHELTER = [[-8, -3], [8, -3], [0, 6]];   // 목판 방 기왓장 지붕 (방 가운데 기준 칸)
    const boss = { name: '고니시 유키나가', img: 'dr_boss_idle1', h: 150, el: 'dark', immune: null, light: '#B36BFF', shape: 'golem', colors: { a: '#5A2A6A', b: '#1D2340', c: '#FFFFFF', d: '#B36BFF' }, kind: 'boss',
      say: '"싸우려면 싸우고, 싸우지 않으려면 길을 빌려라!" 남문 밖 목판 앞에 고니시 유키나가가 칼을 뽑는다!', skills: BSK, skName: BSKN,
      noKnock: true, hard: true, bh: 300, aura: true, baseCol: '#B36BFF', drBoss: true, drKey: 'dr_boss', drRule: { pos: 'all', cut: 0.3, txt: '받는 피해 늘 −30%' },
      spdK: 1.3, aspd: 2.2, nb: 4, skCd: [0.9, 1.5], noCC: true,
      drPose: { sweep: 'slash', volley: 'shot', charge3: 'rush', poison: 'bag', drsum: 'cmd', meteor: 'cmd', deathmark: 'cmd', mist: 'bag', split: 'rewind', clones: 'rewind', donut: 'bag', spin: 'slash', harpoon: 'shot', rewind: 'rewind' },
      frames: { idle: 'dr_boss_idle1', atk1: 'dr_boss_slash1', atk2: 'dr_boss_slash3', cast: 'dr_boss_cmd3', hit: 'dr_boss_hit1', melee: 'dr_boss_rush2', down: 'dr_boss_down2', walk: MV('boss', seq('walk', 8)),
        anim: { idle: MV('boss', ['idle1', 'idle2', 'idle3', 'idle4', 'idle3', 'idle2']), atk1: MV('boss', seq('vup', 7)), atk2: MV('boss', seq('vsw', 10)), cast: MV('boss', seq('vcmd', 10)), cast2: MV('boss', seq('vbag', 10)), melee: MV('boss', seq('rush', 4)), hit: MV('boss', seq('hit', 2)), down: MV('boss', seq('down', 2)),
          slash: MV('boss', ['vup3', 'vup5', 'vup7', 'vsw1', 'vsw2', 'vsw3', 'vsw4', 'vsw5', 'vsw7', 'vsw9']), shot: MV('boss', seq('shot', 4)), rush: MV('boss', seq('rush', 4)), bag: MV('boss', seq('vbag', 10)), cmd: MV('boss', seq('vcmd', 10)), rewind: MV('boss', seq('rewind', 4)) },
        hold: { atk1: 560, atk2: 520, cast: 760, cast2: 760 } } };   // v335~336 선생님 12/14 모션 부드럽게: 칼 들기 7장·베기 10장·명령 10장·주머니 10장 = Gemini 영상에서 뽑은 장면 (hold = 그 자세를 보여 주는 시간 ms)
    // 넋 (돕는 분 · 싸우지 않음): 송상현 = 동헌 · 조영규 = 남쪽 장터 · 노개방 = 수구문
    const SOULS = {
      dr_hub: { name: '송상현의 넋', role: '동래부사', col: '#FF5A5F', anim: MV('soul0', ['float1', 'float2', 'float3', 'float4', 'write1', 'write2', 'write3', 'write4']), say: '이 성은 이미 한 번 무너졌네. 허나 요괴왕이 4월 15일을 묶어 두어 백성들이 쉬지 못하고 있지. 네 마음으로 문을 지켜 주게.' },
      dr_mk: { name: '조영규의 넋', role: '양산군수', col: '#FFD23F', anim: MV('soul1', ['idle1', 'bow1', 'bow2', 'bow1', 'idle1', 'sword1']), say: '지붕 위 백성들이 기왓장을 모아 두었소. 지붕을 밟아 기왓장을 챙겨 성문으로 가시오!' },
      dr_wg: { name: '노개방의 넋', role: '동래 교수', col: '#9AE6FF', anim: MV('soul2', ['idle1', 'up1', 'glow1', 'up1', 'idle1', 'bow1']), say: '이 물길로 성 안에 들어갈 수 있다네. 네 문을 모두 지켜야 남문 밖 목판이 열리오.' }
    };
    return { on: true, rows, gens, GEN, boss, SOULS, WALL, GATE, ROOFS, PH, SHELTER, doomT: 4, doomAt: 0.2, only: ['파워복복'], openAt: 0 /* v308 12/11 공개 */, minReb: 15, home: 'v8', entry: 'dr_in', hub: 'dr_hub', mk: 'dr_mk', bossMap: 'dr_boss', name: '동래성', lv: { gen: 650, boss: 950 } };
  })();
  /* ─────────────────────────────────────────────────────────────────────────────
   * v309 선생님 12/11 "부산 던전 시작하자": 「교토 던전」 (예전 「부산왜성 잠입」 · 선생님 12/27 교토로 옮김) 1차 (구슬 7 · 관리자 '파워복복'만 · openAt Infinity)
   *  12/11 선생님: 「반격의 탑」(구슬 반격·반격 게이지)은 최종 보스(시간을 삼킨 요괴왕) 던전에 아껴 둠 → 부산 = ⭐ 잠입 (보초 시야 피하기 · 보급 창고·명령 게시판 불태우기 · 들키면 경보 · 뒤에서 치면 기습)
   *  시안 = gogo-work 부산던전_시안_v2.md · 올라가는 탑(왜성 4층 + 천수각) · 들어가는 곳 = 부산 마을(v9) 부산진성 도원수
   *  환생 20번 + 구슬 6개 · 길 Lv.700 · 장수 넷 Lv.800 (방 안 물건을 먼저 푸는 풀이형) · 도요토미 히데요시의 원혼 Lv.1,100 (3단계)
   *  그림 = img/v79/bs_* (Gemini 동작 그림 216장 · 256색으로 줄임 · game.js kingFrame 의 F.anim) · bs_order = 코드로 그린 명령서
   * ───────────────────────────────────────────────────────────────────────────── */
  const BS = (() => {
    const W2 = 40, H2 = 28;
    const MV = (k, a) => a.map(n => 'bs_' + k + '_' + n);
    const seq = (p, n) => Array.from({ length: n }, (_, i) => p + (i + 1));
    const IDLE = k => MV(k, ['idle1', 'idle2', 'idle3', 'idle4', 'idle3', 'idle2']);
    // [아이디, 이름, 속성, 색, 등장 대사, 기술 10, 기술 이름, 풀이, 방 이름, 기술 → 동작, 동작 [atk1, atk2, cast, melee, 그 밖의 자세]]
    const GEN = [
      ['bs_g0', '가토 기요마사', 'earth', '#E0A04A', '긴 십자창이 번쩍인다! 1층 우리 문이 열리고 가토 기요마사와 호랑이 요괴가 뛰쳐나온다!',
        ['snipe', 'leap', 'spin', 'roar', 'quake', 'stealth', 'charge', 'sweep', 'phalanx', 'harpoon'],
        { snipe: '십자창 찌르기', leap: '성벽 오르기', spin: '창 휘두르기', roar: '호랑이 포효', quake: '땅 울리기', stealth: '덤불 매복', charge: '사냥 표식 돌진', sweep: '세 번 찌르기', phalanx: '함경도 진군', harpoon: '창 갈고리' },
        { pos: 'tiger', cut: 0.7, txt: '호랑이가 깨어 있으면 받는 피해 −70% · 호랑이를 먼저 재워요 (호랑이 체력을 다 깎으면 12초 잠)' }, '1층 · 호랑이 우리',
        { snipe: 'thrust', leap: 'leap', spin: 'sweep', roar: 'quake', quake: 'quake', stealth: 'leap', charge: 'thrust', sweep: 'sweep', phalanx: 'quake', harpoon: 'thrust' },
        ['thrust', 'sweep', 'quake', 'leap', ['thrust', 'sweep', 'leap', 'quake']]],
      ['bs_g1', '나베시마 나오시게', 'fire', '#FF6A3D', '가마 속 불길이 치솟는다! 2층 가마 앞에서 나베시마 나오시게가 도자기를 집어 든다!',
        ['meteor', 'bounce', 'fan', 'ring', 'mist', 'bomb', 'volley', 'mines', 'homing', 'chain'],
        { meteor: '가마 불길', bounce: '도자기 폭탄', fan: '부채꼴 불', ring: '불 고리', mist: '가마 연기', bomb: '시간 폭탄', volley: '깨진 조각 비', mines: '불씨 뿌리기', homing: '불붙은 찻잔', chain: '불길 번지기' },
        { pos: 'kiln', cut: 0.3, txt: '가마 불이 켜진 만큼 받는 피해가 줄어요 (3개 = −90%) · 가마를 먼저 부숴요 (물 스킬이면 3배)' }, '2층 · 가마',
        { meteor: 'pillar', bounce: 'bomb', fan: 'ring', ring: 'ring', mist: 'summon', bomb: 'bomb', volley: 'bomb', mines: 'summon', homing: 'bomb', chain: 'pillar' },
        ['bomb', 'pillar', 'ring', 'bomb', ['bomb', 'pillar', 'ring', 'summon']]],
      ['bs_g2', '모리 데루모토', 'wind', '#5AD88A', '깃발 네 개가 바람에 펄럭인다! 3층 깃발 마당에서 모리 데루모토가 3만 군사를 부른다!',
        ['volley', 'phalanx', 'turret', 'bash', 'whirl', 'fan', 'charge3', 'windwall', 'homing', 'cage'],
        { volley: '바람 화살', phalanx: '병사 벽', turret: '대포 포대', bash: '돌풍', whirl: '바람 회오리', fan: '병사 찌르기', charge3: '큰 군대 행진', windwall: '진지 쌓기', homing: '깃발 화살', cage: '군대 에워싸기' },
        { pos: 'flag', cut: 0.85, txt: '깃발이 하나라도 서 있으면 받는 피해 −85% · 깃발마다 졸개가 나와요 · 깃발 넷을 모두 꺾어요' }, '3층 · 깃발 마당',
        { volley: 'gust', phalanx: 'cmd', turret: 'cmd', bash: 'gust', whirl: 'whirl', fan: 'gust', charge3: 'flag', windwall: 'cmd', homing: 'gust', cage: 'flag' },
        ['gust', 'whirl', 'cmd', 'flag', ['cmd', 'flag', 'gust', 'whirl']]],
      ['bs_g3', '이시다 미쓰나리', 'dark', '#B36BFF', '두루마리가 방 안을 날아다닌다… 4층 명령실에서 이시다 미쓰나리가 붓을 든다. "모든 명령은 내 손을 거친다."',
        ['tele', 'chain', 'ring', 'split', 'poison', 'cage', 'homing', 'deathmark', 'scare', 'spiral'],
        { tele: '공간 이동', chain: '어둠 사슬', ring: '장부 넘기기', split: '분신', poison: '먹물 웅덩이', cage: '봉인 글자', homing: '운명의 카드', deathmark: '처형 명령서', scare: '보급 끊기', spiral: '두루마리 소용돌이' },
        { pos: 'order', cut: 0.6, txt: '평소 받는 피해 −60% · 날아다니는 명령서를 찢으면 이시다가 2초 기절하고 피해 ×1.5!' }, '4층 · 명령실',
        { tele: 'tele', chain: 'seal', ring: 'scroll', split: 'tele', poison: 'brush', cage: 'seal', homing: 'scroll', deathmark: 'brush', scare: 'seal', spiral: 'scroll' },
        ['scroll', 'brush', 'seal', 'tele', ['scroll', 'brush', 'seal', 'tele']]]
    ];
    const cells = [
      ['bs_in', 2, 7, '가모강 나루 · 숨어드는 곳', 'path'], ['bs_hub', 2, 6, '가모강 둑 · 정발의 넋', 'hub'],
      ['bs_dd', 1, 6, '가모강 들판 · 윤흥신의 넋', 'path'], ['bs_wi', 3, 6, '옛 글방 터 · 왕인 박사의 넋', 'path'], ['bs_wall', 2, 5, '교토 성 대문 · 돌성벽 비탈', 'path'],
      ['bs_g0', 2, 4, GEN[0][8], 'floor', 0], ['bs_g1', 2, 3, GEN[1][8], 'floor', 1], ['bs_g2', 2, 2, GEN[2][8], 'floor', 2], ['bs_g3', 2, 1, GEN[3][8], 'floor', 3],
      ['bs_boss', 2, 0, '천수각 꼭대기 · 도요토미 히데요시', 'boss']];
    const LINKS = [['bs_in', 'bs_hub'], ['bs_hub', 'bs_dd'], ['bs_hub', 'bs_wi'], ['bs_hub', 'bs_wall'], ['bs_wall', 'bs_g0'], ['bs_g0', 'bs_g1'], ['bs_g1', 'bs_g2'], ['bs_g2', 'bs_g3'], ['bs_g3', 'bs_boss']];
    const at = {}; cells.forEach(c => { at[c[1] + ',' + c[2]] = c[0]; }); const linked = (a, b) => LINKS.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    // 길 몬스터 (f32 상륙병 · f36 조총수 · f84 조총 정예 · f59 왜장 무사 · f81 정예병 · f89 수문장 · f22 척후대 · f18 창병 · f66 첩자 · f57 조총병)
    const PATH = {
      bs_in: { lv: 700, mob: ['f32', 'f36', 'f84'], tree: 2, rock: 6, pond: 9 }, bs_wall: { lv: 720, mob: ['f59', 'f81', 'f89'], tree: 3, rock: 12, pond: 0 },
      bs_dd: { lv: 710, mob: ['f22', 'f18', 'f32'], tree: 3, rock: 5, pond: 7 }, bs_wi: { lv: 705, mob: ['f66', 'f57', 'f32'], tree: 4, rock: 4, pond: 8 }
    };
    // 숨은 칸 부탁: 다대포 = 왜군 25명 물리치기 → 이 던전에서 공격 +10% · 옛 뱃길 = 천자문 글자 8개 줍기 → 「천자문 붓」(이시다 명령서 약하게)
    const DD = { need: 25, atk: 0.1 };
    // 잠입 (층마다): 보초 = 정해진 길을 오감 · 시야 부채꼴(반지름 r · 반각 a) 안에 있으면 의심이 참 → 꽉 차면 경보 (증원 · 장수가 깸)
    //  불태울 것 2개(보급 창고 · 명령 게시판) = 하나마다 장수 체력 −15% · 들키지 않고 장수에게 가면 기습(3초 어지러움 · 피해 ×2) · 뒤에서 보초를 치면 ×4
    //  들키지 않고 지난 층마다 히데요시 체력 −10%
    const SNEAK = { r: 280, a: 0.55, guards: [3, 4, 5, 6], lv: 790, alarm: 15, reinf: 5, burnCut: 0.15, quietCut: 0.1, wake: 5,
      route: [[[11, 19], [28, 19]], [[29, 13], [10, 13]], [[6, 16], [16, 16], [16, 20]], [[33, 17], [24, 17], [24, 13]], [[6, 11], [16, 11]], [[33, 15], [23, 15]]],   // v309 점검: 가운데 길을 가로지르는 보초를 앞에 (1층부터 그냥 똑바로 걸어가면 들킴)
      cover: [[8, 9], [30, 9], [12, 15], [26, 15], [8, 20], [30, 20], [20, 19]], burn: [['supply', -13, 3], ['board', 13, 3]] };
    const LETTERS = [['天', 7, 6], ['地', 32, 6], ['玄', 6, 20], ['黃', 33, 21], ['宇', 13, 11], ['宙', 27, 11], ['洪', 12, 23], ['荒', 28, 23]];
    function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function grid(id, ex, kind) {
      const r = seeded('bs-' + id), t = new Array(W2 * H2).fill(0), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; }, get = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= H2 ? 2 : t[y * W2 + x]);
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 2 || y < 2 || x >= W2 - 2 || y >= H2 - 2) set(x, y, kind === 'path' || kind === 'hub' ? (r() < 0.5 ? 2 : 3) : 3);
      const cx = W2 >> 1, cy = H2 >> 1, room = kind !== 'path';
      Object.keys(ex).forEach(sd => {
        if (sd === 'u' || sd === 'd') { for (let x = cx - 3; x <= cx + 2; x++) for (let k = 0; k < 3; k++) set(x, sd === 'u' ? k : H2 - 1 - k, 0); for (let y = (sd === 'u' ? 0 : cy); y <= (sd === 'u' ? cy : H2 - 1); y++) for (let x = cx - 1; x <= cx; x++) set(x, y, 1); }
        else { for (let y = cy - 3; y <= cy + 2; y++) for (let k = 0; k < 3; k++) set(sd === 'l' ? k : W2 - 1 - k, y, 0); for (let x = (sd === 'l' ? 0 : cx); x <= (sd === 'l' ? cx : W2 - 1); x++) for (let y = cy - 1; y <= cy; y++) set(x, y, 1); }
      });
      if (room) { for (let y = 3; y < H2 - 3; y++) for (let x = 3; x < W2 - 3; x++) if (get(x, y) !== 1) set(x, y, 0);
        if (kind !== 'hub') for (let y = 3; y < H2 - 3; y++) [3, W2 - 4].forEach(x => { if (y % 4 === 1) set(x, y, 3); });   // 층 = 돌기둥 줄
        if (kind === 'floor') SNEAK.cover.forEach(([x, y]) => { for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) if (get(x + a, y + b) !== 1) set(x + a, y + b, 3); });   // 잠입: 숨을 돌무더기
        return t; }
      const near = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (get(x + a, y + b) === 1) return true; return false; };
      const P = PATH[id], nClu = P.tree + P.rock + 4;
      const free = (x, y) => !(id === 'bs_wi' && LETTERS.some(([, a, b]) => Math.abs(a - x) < 2 && Math.abs(b - y) < 2)) && !((id === 'bs_dd' || id === 'bs_wi') && Math.abs(x - 25) < 4 && Math.abs(y - 13) < 5);   // 글자 자리 · 넋 자리 비움
      for (let k = 0; k < nClu; k++) {
        const x0 = 3 + Math.floor(r() * (W2 - 6)), y0 = 3 + Math.floor(r() * (H2 - 6)), n = 3 + Math.floor(r() * 6), v = k < P.tree + 4 ? 2 : 3;
        for (let i = 0; i < n; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !near(x, y, 2) && free(x, y)) set(x, y, v); }
      }
      for (let k = 0; k < P.pond; k++) { const x0 = 5 + Math.floor(r() * (W2 - 10)), y0 = 5 + Math.floor(r() * (H2 - 10)), rr = 1 + Math.floor(r() * 2); for (let b = -rr; b <= rr; b++) for (let a = -rr - 1; a <= rr + 1; a++) if (get(x0 + a, y0 + b) === 0 && !near(x0 + a, y0 + b, 1) && free(x0 + a, y0 + b)) set(x0 + a, y0 + b, 4); }
      for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 0 && r() < 0.04 && free(x, y)) set(x, y, 5);
      return t;
    }
    const rows = cells.map(([id, cx, cy, name, kind, gi]) => {
      const ex = {}; [['u', 0, -1], ['d', 0, 1], ['l', -1, 0], ['r', 1, 0]].forEach(([sd, dx, dy]) => { const to = at[(cx + dx) + ',' + (cy + dy)]; if (to && linked(id, to)) ex[sd] = to; });
      if (id === 'bs_in') ex.d = 'v9';   // 맨 아래 → 마을 (korea.js 가 교토로 바꿈)
      const P = PATH[id], mons = P ? { list: P.mob.map((f, i) => Array.isArray(f) ? { f: f[0], name: f[1], lv: P.lv, n: [8, 6, 5][i] } : { f, lv: P.lv, n: [8, 6, 5][i] }) } : {};
      return { id, name, pos: [cx, cy], kind, data: { w: W2, h: H2, region: 8, t: grid(id, ex, kind), exits: ex, mons, pub: true /* v319 선생님 12/12 공개 */, noBack: id === 'bs_in', bs: kind, bi: gi,
        rec: P ? P.lv : kind === 'boss' ? 1100 : kind === 'floor' ? 800 : 700 } };
    });
    const VB = { g0: ['thrust', 'sweep', 'quake'], g1: ['bomb', 'pillar', 'ring'], g2: ['gust', 'whirl', 'cmd'], g3: ['scroll', 'brush', 'seal'] };   /* v339 Gemini 영상 장면 10장씩 (이름 앞에 v) */
    const FR = (g) => { const k = g[0].slice(3), [a1, a2, cs, ml, ex] = g[10], P = n => (VB[k] || []).includes(n) ? MV(k, seq('v' + n, 10)) : MV(k, seq(n, 4)), an = { idle: IDLE(k), atk1: P(a1), atk2: P(a2), cast: P(cs), cast2: P(cs), melee: P(ml), hit: MV(k, seq('hit', 2)), down: MV(k, seq('down', 2)) };
      ex.forEach(p => { an[p] = P(p); });
      return { idle: 'bs_' + k + '_idle1', atk1: 'bs_' + k + '_' + a1 + '2', atk2: 'bs_' + k + '_' + a2 + '3', cast: 'bs_' + k + '_' + cs + '3', hit: 'bs_' + k + '_hit1', melee: 'bs_' + k + '_' + ml + '2', down: 'bs_' + k + '_down2', walk: MV(k, seq('walk', 8)), anim: an, hold: VB[k] ? { atk1: 600, atk2: 600, melee: 600, cast: 720, cast2: 720 } : undefined }; };
    const gens = GEN.map((g, i) => ({ name: g[1], img: g[0] + '_idle1', h: 150, el: g[2], immune: null, light: g[3], shape: 'golem', colors: { a: g[3], b: '#1D2340', c: '#FFFFFF', d: g[3] }, kind: 'boss', say: g[4], skills: g[5], skName: g[6],
      noKnock: true, hard: true, bh: 300, aura: true, baseCol: g[3], bsK: true, bsGen: i, bsRule: g[7], drPose: g[9], spdK: 1.3, aspd: 2, nb: 3, skCd: [1.1, 1.8], frames: FR(g) }));
    // 가토의 호랑이 요괴 (따로 다니며 공격 · 쓰러지지 않고 잠듦)
    const tiger = { name: '호랑이 요괴', img: 'bs_tiger_idle1', h: 104, el: 'earth', immune: null, light: '#FF9A3D', shape: 'golem', colors: { a: '#FF9A3D', b: '#1D2340', c: '#FFFFFF', d: '#FF9A3D' }, kind: 'boss',
      skills: ['charge', 'leap', 'roar', 'charge3'], skName: { charge: '호랑이 덮치기', leap: '뛰어올라 할퀴기', roar: '어흥!', charge3: '사냥 몰이' }, noKnock: true, bh: 200, aura: true, baseCol: '#FF9A3D', bsK: true, bsTiger: true,
      drPose: { charge: 'pounce', leap: 'pounce', roar: 'roar', charge3: 'run' }, spdK: 1.9, aspd: 1.6, nb: 2, skCd: [1.4, 2.4],
      frames: { idle: 'bs_tiger_idle1', atk1: 'bs_tiger_pounce2', atk2: 'bs_tiger_pounce3', cast: 'bs_tiger_roar1', hit: 'bs_tiger_hit1', melee: 'bs_tiger_pounce3', down: 'bs_tiger_sleep1', walk: MV('tiger', seq('walk', 8)),
        anim: { idle: MV('tiger', ['idle1', 'idle2']), atk1: MV('tiger', seq('pounce', 4)), atk2: MV('tiger', seq('pounce', 4)), cast: MV('tiger', seq('roar', 2)), cast2: MV('tiger', seq('roar', 2)), melee: MV('tiger', seq('pounce', 4)),
          hit: MV('tiger', seq('hit', 2)), down: MV('tiger', seq('sleep', 2)), sleep: MV('tiger', seq('sleep', 2)), pounce: MV('tiger', seq('pounce', 4)), roar: MV('tiger', seq('roar', 2)), run: MV('tiger', seq('run', 4)) } } };
    // 도요토미 히데요시의 원혼 (3단계 · 받는 피해 늘 −30% · 들키지 않고 지난 층마다 체력 −10%)
    const PH = [['fan', 'volley', 'meteor', 'ice', 'homing', 'phalanx'], ['clones', 'gaze', 'web', 'tentacle', 'barrage', 'orbit'], ['laser', 'charge3', 'donut', 'spiral', 'clones', 'barrage']];
    const BSKN = { fan: '피의 일섬', volley: '검붉은 불화살', meteor: '불타는 기왓장 비', ice: '저주의 결계', homing: '원혼 불꽃', phalanx: '다이묘 호출', clones: '쓰러진 왜장들의 그림자', gaze: '악귀의 눈', web: '검은 연기 그물', tentacle: '원혼 손',
      barrage: '원혼 포격', orbit: '검붉은 불꽃 회전', laser: '악귀 가면 광선', charge3: '되풀이되는 그날', donut: '검붉은 원혼 폭주', spiral: '천 개의 칼날' };   // v317 선생님 12/11: 금빛·표주박(신격화) 빼고 악귀 가면 검붉은 갑옷으로
    const boss = { name: '도요토미 히데요시의 원혼', img: 'bs_boss_idle1', h: 172, el: 'dark', immune: null, light: '#FF3A2A', shape: 'golem', colors: { a: '#B0202A', b: '#1D1018', c: '#FFFFFF', d: '#FF3A2A' }, kind: 'boss',
      say: '천수각 꼭대기, 악귀 가면 속 붉은 눈이 번뜩인다… "쥐새끼처럼 여기까지 숨어들었느냐? 이 천수각에서는 숨을 곳이 없다!"', skills: PH[0], skName: BSKN,
      noKnock: true, hard: true, bh: 300, aura: true, baseCol: '#FF3A2A', bsK: true, bsBoss: true, bsRule: { pos: 'all', cut: 0.3, txt: '받는 피해 늘 −30%' },
      spdK: 1.2, aspd: 2.2, nb: 4, skCd: [0.9, 1.5], noCC: true,
      drPose: { fan: 'fan', volley: 'gourd', meteor: 'coin', ice: 'stop', homing: 'fan', phalanx: 'phase', clones: 'clone', gaze: 'stop', web: 'stop', tentacle: 'phase', barrage: 'gourd', orbit: 'gourd', laser: 'stop', charge3: 'fan', donut: 'phase', spiral: 'coin' },
      frames: { idle: 'bs_boss_idle1', atk1: 'bs_boss_fan2', atk2: 'bs_boss_fan3', cast: 'bs_boss_gourd3', hit: 'bs_boss_hit1', melee: 'bs_boss_fan3', down: 'bs_boss_die2', walk: MV('boss', seq('float', 8)),
        hold: { atk1: 620, atk2: 620, melee: 620, cast: 760, cast2: 820 },   /* v339 Gemini 영상 장면 10장씩 (칼 베기 vfan · 불꽃 던지기 vgourd · 불길 폭발 vcoin) */
        anim: { idle: MV('boss', ['idle1', 'idle2', 'idle3', 'idle4', 'idle3', 'idle2']), atk1: MV('boss', seq('vfan', 10)), atk2: MV('boss', seq('vfan', 10)), cast: MV('boss', seq('vgourd', 10)), cast2: MV('boss', seq('vcoin', 10)), melee: MV('boss', seq('vfan', 10)),
          hit: MV('boss', seq('hit', 2)), down: MV('boss', seq('die', 2)), fan: MV('boss', seq('vfan', 10)), gourd: MV('boss', seq('vgourd', 10)), coin: MV('boss', seq('vcoin', 10)), stop: MV('boss', seq('stop', 4)), phase: MV('boss', seq('phase', 4)), clone: MV('boss', seq('clone', 4)) } } };
    // 넋 (돕는 분 · 싸우지 않음): 정발 = 부산진성 터 · 윤흥신 = 다대포 · 왕인 = 옛 뱃길
    const SOULS = {
      bs_hub: { name: '정발의 넋', role: '부산진 첨사', col: '#9AE6FF', anim: MV('soul0', ['float1', 'float2', 'float3', 'float4', 'bow1', 'bow2', 'bow3', 'bow4']), say: '나는 부산진성에서 쓰러진 정발이오. 전쟁을 명령한 자를 쫓아 바다를 건너왔소. 정면으로는 저 성을 넘을 수 없으니, 보초의 눈(노란 부채꼴)을 피해 몰래 올라가, 층마다 보급 창고와 명령 게시판을 불태우시오!' },
      bs_dd: { name: '윤흥신의 넋', role: '다대포 첨사', col: '#5AB8F5', anim: MV('soul1', ['float1', 'float2', 'float3', 'float4', 'wave1', 'wave2', 'wave3', 'wave4']), say: `나는 다대포를 지키던 윤흥신이라오. 다대포는 첫날 왜군을 물리쳤다오. 이 들판의 왜군 ${DD.need}명을 물리쳐 주면 그 기세를 나눠 주겠소.` },
      bs_wi: { name: '왕인 박사의 넋', role: '백제 학자', col: '#FFE45C', anim: MV('soul2', ['float1', 'float2', 'float3', 'float4', 'book1', 'book2', 'book3', 'book4']), say: '일본 옛 책에도 내가 글을 전했다 적혀 있거늘, 그 이웃이 칼을 들다니… 글방 터에 흩어진 천자문 글자 여덟 자를 모아 오면 붓을 빌려주겠네.' }
    };
    return { on: true, rows, gens, GEN, tiger, boss, PH, SOULS, DD, SNEAK, LETTERS, only: ['파워복복'], openAt: 0 /* v319 선생님 12/12 10:58 "부산성 바로 공개" */, minReb: 20, needOrbs: 6, minEn: { 1: 5, 2: 9, 3: 12 } /* 12/11 선생님: 히데요시는 무기 +12강 이상만 피해 · 12/28 선생님: 단계마다 다르게 */, hitCap: 0.6 /* v325 선생님 12/13: 천수각에서 한 번에 받는 피해 ≤ 최대 체력 60% (두 방에 쓰러짐) */, home: 'v9', entry: 'bs_in', hub: 'bs_hub', bossMap: 'bs_boss', name: '교토 던전', lv: { path: 700, gen: 800, boss: 1100 } };
  })();
  /* v321 선생님 12/12: 최종 던전 「시간의 틈」 — 시간을 삼킨 요괴왕 (gogo-work 최종던전_시안_v1.md · 1차 = 입구 화이트홀 · 9칸 틀 · 장영실 · 관리자만)
   *  입구: 구슬 7개로 흑암지옥 10-5 오도전륜대왕을 이기면 맵 가운데 화이트홀 → tg0 (장영실) → tg1~tg7 (구슬 맵 · 맵 보스는 2차) → tg8 (요괴왕 · 3차)
   *  쓰러지면 tg0 장영실 앞에서 다시 */
  const TG = (() => {
    const W2 = 40, H2 = 28;
    // [아이디, 이름, 구슬 번호, 길 몬스터, 레벨, 이야기 한 줄]
    const CELLS = [
      ['tg0', '시간의 틈 · 멈춘 물시계 마당', 0, null, 1150, '멈춘 자격루 옆에 장영실이 기다리고 있어요'],
      ['tg1', '시간의 틈 · 거꾸로 도는 윤회의 강', 1, ['f78', 'f67', 'f86'], 1150, '보라 구슬이 떨려요 · 몇 번이고 되살아나는 망령 요괴가 이 강을 지켜요'],
      ['tg2', '시간의 틈 · 무너진 고구려 성벽', 2, [['f50', '시간의 바위 거인'], 'f43', 'f39'] /* v325 선생님 12/13: 사냥터 보스와 이름이 겹치지 않게 */, 1175, '황금 구슬이 떨려요 · 사방에서 즉사기를 모으는 거인 요괴가 있어요'],
      ['tg3', '시간의 틈 · 얼어붙은 바다', 3, ['f52', 'f53', 'f58'], 1200, '바다 구슬이 떨려요 · 무적 껍데기를 두른 철갑 고래 요괴가 있어요'],
      ['tg4', '시간의 틈 · 꺼진 등불의 성', 4, ['f88', 'f24', 'f63'], 1225, '불꽃 구슬이 떨려요 · 어둠을 마시는 그림자가 숨어 있어요'],
      ['tg5', '시간의 틈 · 물이 거꾸로 흐르는 호수', 5, ['f21', 'f23', 'f15'], 1250, '청록 구슬이 떨려요 · 소리를 삼키는 요괴가 스킬을 막아요'],
      ['tg6', '시간의 틈 · 끝없이 무너지는 성', 6, ['f76', ['f80', '시간의 폭풍 거인'], 'f26'] /* v325 */, 1275, '주홍 구슬이 떨려요 · 그림자 요괴 무리가 우두머리를 감싸고 있어요'],
      ['tg7', '시간의 틈 · 되풀이되는 그날의 부두', 7, ['f33', 'f87', 'f9'], 1300, '은빛 구슬이 떨려요 · 천 개의 눈 요괴가 모든 것을 지켜보고 있어요'],
      ['tg8', '시간의 틈 · 요괴왕의 블랙홀', 0, null, 1500, '일곱 구슬이 함께 울려요 · 시간을 삼킨 요괴왕이 기다려요']];
    // 맵 보스 (12/12 선생님: 장수·왜군 없이 모두 요괴) — [이름, 장치, 구슬로 푸는 법] · 자리 = 맵 위쪽 가운데 (2차에 넣음)
    const BOSSES = [null,
      ['되살아나는 망령 요괴', '쓰러져도 3초 뒤 다시 일어남', '보라 구슬 「명부 봉인」'], ['시간을 부수는 거인 요괴', '동서남북 한쪽에서 즉사기', '황금 구슬 「사방신 방패」'],
      ['시간 먹는 철갑 고래 요괴', '무적 껍데기', '바다 구슬 「거북선 돌격」'], ['어둠을 마시는 그림자 요괴', '캄캄한 맵 · 빛 안에서만 맞음', '불꽃 구슬 「세 등불」'],
      ['소리를 삼키는 요괴', '스킬 못 쓰게 함(침묵)', '청록 구슬 「가야금 소리」'], ['그림자 무리의 왕', '그림자 요괴 20마리가 감싸면 무적', '주홍 구슬 「기왓장 비」'],
      ['천 개의 눈 요괴', '보이는 동안 내 공격이 되돌려짐', '은빛 구슬 「그림자 숨기」'], ['시간을 삼킨 요괴왕', '3단계 · 블랙홀 · 즉사기 「시간 삼키기」', '일곱 구슬 모두 + 일곱 구슬 합체']];
    /* v324 2차: 맵 보스 7 (선생님 12/12 21:52 능력 추천 확정 · 그림 = Gemini 동작 시트 img/v79/tg_b{n}_{idle|atk|cast|hit|die|rage}.png)
     *  [속성, 색, 레벨, 체력(히데요시 배수), 떠다님, 기술 6, 기술 이름, 분노 기술, 한마디] · 장치·구슬 풀이 = game.js tgDmg·tgBossTick·tgOrbUse */
    const GD = [null,
      ['dark', '#B36BFF', 1200, 0.5, true, ['tentacle', 'homing', 'ring', 'drain', 'grave', 'fan'], { tentacle: '명부의 손', homing: '넋불', ring: '윤회 고리', drain: '넋 빨기', grave: '무덤 솟기', fan: '찢긴 명부', rewind: '거꾸로 도는 바퀴' }, 'rewind', '찢긴 명부를 두른 망령이 웃는다… "나는 몇 번이고 되살아난다!"'],
      ['earth', '#FFD23F', 1225, 0.55, false, ['slam', 'quake', 'chargeslam', 'meteor', 'phalanx', 'bash'], { slam: '성벽 내려찍기', quake: '땅 울림', chargeslam: '돌진 내려찍기', meteor: '성돌 비', phalanx: '사방신 문양 탄', bash: '주먹 휘두르기' }, 'doom', '무너진 성벽이 일어선다! 거인 요괴가 사방에서 힘을 모은다'],
      ['water', '#5AB8F5', 1250, 0.6, true, ['tsunami', 'bubble', 'fishes', 'ice', 'headbutt', 'breath'], { tsunami: '얼음 해일', bubble: '거품 감옥', fishes: '물고기 떼', ice: '얼음 결계', headbutt: '머리 박치기', breath: '차가운 숨', riverquake: '바다 뒤집기' }, 'riverquake', '얼어붙은 바다를 깨고 철갑 고래가 솟아오른다! 껍데기가 모든 공격을 막는다'],
      ['fire', '#FF7A3A', 1275, 0.65, true, ['shadowleap', 'stealth', 'dark', 'crows', 'fearhand', 'mist'], { shadowleap: '그림자 도약', stealth: '어둠 숨기', dark: '어둠 구슬', crows: '까마귀 떼', fearhand: '공포의 손', mist: '검은 연기', meteor: '불씨 비' }, 'lamp', '등불이 하나씩 꺼진다… 어둠을 마시는 그림자가 다가온다'],
      ['wind', '#3DDCC0', 1300, 0.7, true, ['wpillar', 'tongue', 'tailchain', 'spiral', 'orbit', 'hush'], { hush: '침묵의 숨', wpillar: '거꾸로 물기둥', tongue: '혀 휘감기', tailchain: '꼬리 사슬', spiral: '음파 소용돌이', orbit: '물방울 돌기', tsunami: '소리 없는 해일' }, 'tsunami', '물이 거꾸로 흐르고 모든 소리가 사라진다… 소리를 삼키는 요괴다!'],
      ['thunder', '#FF6A3D', 1325, 0.75, true, ['goblinshield', 'crows', 'cage', 'chain', 'phalanx', 'fan'], { goblinshield: '무리 방패', crows: '까마귀 떼', cage: '에워싸기', chain: '진홍 번개 사슬', phalanx: '무리 돌격', fan: '그림자 홀', boomer: '기왓장 폭풍' }, 'boomer', '무너지는 성 위로 그림자 왕관이 떠오른다! 졸개 무리가 왕을 감싼다'],
      ['light', '#DDE6F5', 1350, 0.8, true, ['deathmark', 'laser', 'tele', 'split', 'web', 'rewind'], { deathmark: '눈의 표식', laser: '눈빛 광선', tele: '순간이동', split: '분신', web: '시선 그물', rewind: '되감기', charm: '홀리는 눈' }, 'charm', '천 개의 눈이 동시에 뜬다… 보이는 동안의 공격은 모두 되돌려진다!']];
    const gens = GD.map((g, i) => !g ? null : { name: BOSSES[i][0], img: 'tg_b' + i + '_idle', h: 150, el: g[0], immune: null, light: g[1], shape: 'golem', colors: { a: g[1], b: '#1D2340', c: '#FFFFFF', d: g[1] }, kind: 'boss', say: g[8], skills: g[5], skName: g[6], rageSk: g[7],
      noKnock: true, hard: true, noCC: true, bh: 300, float: g[4], aura: !g[4], baseCol: g[1], tgBoss: i, hpK: g[3], spdK: 1.2, aspd: 1.7, nb: 3, skCd: [1.2, 2.0],
      frames: { idle: 'tg_b' + i + '_idle', atk1: 'tg_b' + i + '_atk', atk2: 'tg_b' + i + '_atk', melee: 'tg_b' + i + '_atk', cast: 'tg_b' + i + '_cast', cast2: 'tg_b' + i + '_cast', hit: 'tg_b' + i + '_hit', down: 'tg_b' + i + '_die', rage: 'tg_b' + i + '_rage' } });
    const GLV = GD.map(g => g ? g[2] : 0);
    function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    // 칸: 0 땅 · 1 길 · 2 나무 · 3 바위 · 4 물 · 5 꽃
    function grid(id, ex, room) {
      const r = seeded('tg-' + id), t = new Array(W2 * H2).fill(0), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; }, get = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= H2 ? 3 : t[y * W2 + x]);
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 2 || y < 2 || x >= W2 - 2 || y >= H2 - 2) set(x, y, r() < 0.5 ? 2 : 3);
      const cx = W2 >> 1, cy = H2 >> 1;
      Object.keys(ex).forEach(sd => { for (let x = cx - 3; x <= cx + 2; x++) for (let k = 0; k < 3; k++) set(x, sd === 'u' ? k : H2 - 1 - k, 0); for (let y = (sd === 'u' ? 0 : cy); y <= (sd === 'u' ? cy : H2 - 1); y++) for (let x = cx - 1; x <= cx; x++) set(x, y, 1); });
      if (room) return t;   // 장영실 마당 · 보스 방 = 넓게 비움
      const near = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (get(x + a, y + b) === 1) return true; return false; };
      for (let k = 0; k < 14; k++) { const x0 = 3 + Math.floor(r() * (W2 - 6)), y0 = 3 + Math.floor(r() * (H2 - 6)), n = 3 + Math.floor(r() * 5), v = k < 7 ? 2 : 3;
        for (let i = 0; i < n; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !near(x, y, 2) && Math.abs(x - cx) > 3) set(x, y, v); } }
      for (let k = 0; k < 6; k++) { const x0 = 5 + Math.floor(r() * (W2 - 10)), y0 = 5 + Math.floor(r() * (H2 - 10)), rr = 1 + Math.floor(r() * 2); for (let b = -rr; b <= rr; b++) for (let a = -rr - 1; a <= rr + 1; a++) if (get(x0 + a, y0 + b) === 0 && !near(x0 + a, y0 + b, 1)) set(x0 + a, y0 + b, 4); }
      for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 0 && r() < 0.04) set(x, y, 5);
      return t;
    }
    const rows = CELLS.map(([id, name, orb, mob, lv], i) => {
      const ex = {}; if (i < CELLS.length - 1) ex.u = CELLS[i + 1][0]; ex.d = i ? CELLS[i - 1][0] : 'v3';   // 위 = 다음 칸 · 아래 = 앞 칸 (tg0 아래 = 한양으로 나감 · 선생님 12/27 자격루가 있던 한양으로)
      const kind = i === 0 ? 'npc' : i === CELLS.length - 1 ? 'boss' : 'orb';
      return { id, name, pos: [0, CELLS.length - 1 - i], kind, data: { w: W2, h: H2, region: 8, t: grid(id, ex, kind !== 'orb'), exits: ex, mons: mob ? { list: mob.map((f, k) => Array.isArray(f) ? { f: f[0], name: f[1], lv, n: [9, 7, 6][k] } : { f, lv, n: [9, 7, 6][k] }) } : {},
        pub: true /* v329 선생님 12/14 11:40 "모든 던전 다 오픈 · 플레이하면서 하나씩 수정" (예전 false = 관리자만) */, noBack: i === 0, tg: kind, ti: i, orb, rec: lv } };
    });
    // 장영실 (첫 칸 · 이야기) — 그림이 없으면 아바타로 그림 · {nick} = 학생 닉네임
    const NPC = { name: '장영실', role: '시간을 재던 사람', col: '#9AE6FF', img: 'jang_yeongsil' /* v333 Gemini 장영실 그림(관복·사모·앙부일구 · 120×200) · 예전 임시 = gw_scholar 선비 */, av: { skin: 's2', hair: 'h_topknot', hat: 'hat_gat', face: 'f_mustache', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black' },
      story: [
        '자네가 {nick}인가. 일곱 구슬이 함께 우는 소리를 듣고 기다리고 있었네. 나는 세종 임금 아래에서 하늘과 시간을 재던 장영실일세.',
        '여기는 <b>시간의 틈</b>. 시간이 흐르지 않는 곳이지. 저 떠다니는 조각들이 보이나? 모두 요괴왕이 삼킨 시대들일세. 나도 오래전 자격루와 함께 이곳에 삼켜졌다네.',
        '자네가 박물관에서 겪은 지진, 그건 <b>시간을 삼킨 요괴왕</b>이 자네 시대를 통째로 삼키려 한 것이었네. 그때 일곱 매듭에서 떨어져 나온 마지막 조각, 옥빛 구슬이 자네를 하얀 빛으로 감싸 이 나라의 과거로 피신시킨 게야.',
        '요괴왕은 이 땅의 시간을 묶던 <b>일곱 매듭</b>을 끊었네. 그래서 마을마다 서로 다른 날에 멈춰 있었던 걸세. 자네가 의주에서 부산까지 싸우며 모은 일곱 구슬이 바로 그 매듭이야. 매듭이 모두 모였으니 이제 요괴왕에게 닿을 수 있어.',
        '위로 이어진 일곱 조각마다 요괴왕의 부하가 지키고 있네. <b>조각마다 맞는 구슬</b>이 있으니, 그 구슬의 힘으로 이기게. 마지막 방에서는 일곱 구슬을 모두 써야 하네.',
        '요괴왕을 쓰러뜨리면 멈춘 시간이 풀리고, 자네는 무너지던 그 순간의 박물관으로 돌아갈 걸세. 이번엔 아무도 다치지 않게. …자, 가게!'],
      lines: ['위로 올라가면 첫 번째 조각, 거꾸로 도는 윤회의 강일세.', '쓰러지면 내가 여기로 다시 데려오겠네. 겁내지 말게.', '구슬마다 힘이 다르네. 조각의 이름을 잘 보게.'] };
    /* v327 3차: 시간을 삼킨 요괴왕 (선생님 12/13 22:43 "추천대로") — 시안 4장·9장
     *  3단계: 1 일곱 시대의 그림자(100~70% · 7보스 그림자 2마리씩 · 다 물리쳐야 70% 아래로) · 2 멈춘 시간(70~30% · 시간 정지·사방 즉사기·감시의 눈 → 셋 다 풀어야 30% 아래로)
     *        3 시간 삼키기(30~0% · 블랙홀 끌어당김 · 즉사기 「시간 삼키기」 = 반격 게이지 가득 + 황금 구슬만 버팀 · 일곱 구슬을 한 번씩 쓰면 「일곱 구슬 합체」 → 10% 아래로)
     *  구슬 7칸 (쿨타임 40초) · 반격 게이지(아슬아슬하게 피하면 참 · 가득 차면 황금 구슬로 8초 반격 = 탄이 거꾸로) · 받는 피해 −30% · 한 번 피해 ≤ 최대 체력 10% (즉사기는 빼고) */
    const KPH = [['orbit', 'spiral', 'meteor', 'homing', 'donut'], ['cage', 'chain', 'laser', 'spiral', 'meteor'], ['tsunami', 'barrage', 'rewind', 'homing', 'chain']];
    const KF = n => 'tg_b8_' + n;
    const KING = { name: '시간을 삼킨 요괴왕', img: KF('idle'), h: 190, el: 'dark', immune: null, light: '#B36BFF', shape: 'golem', colors: { a: '#B36BFF', b: '#1D2340', c: '#FFFFFF', d: '#B36BFF' }, kind: 'boss',
      say: '…일곱 매듭을 들고 왔구나. 네 시대도, 이 땅의 시간도 모두 삼켜 주마!', skills: KPH[0], nb: 5, noKnock: true, hard: true, noCC: true, bh: 360, float: true, aura: false, baseCol: '#B36BFF', tgBoss: 8, spdK: 1.0, aspd: 1.6, skCd: [1.2, 2.0],
      skName: { orbit: '블랙홀 탄', spiral: '시간 모래 소용돌이', meteor: '별똥 비', homing: '넋 추적', donut: '사슬 고리', cage: '에워싸기', chain: '일곱 색 사슬', laser: '시간 광선', rewind: '되감기', tsunami: '시간 해일', barrage: '모래시계 폭발' },
      frames: { idle: KF('idle'), atk1: KF('atk'), atk2: KF('atk'), melee: KF('atk'), cast: KF('cast'), cast2: KF('cast'), hit: KF('hit'), down: KF('die'), rage: KF('rage') } };
    const K = { def: KING, PH: KPH, hpK: 2 /* 히데요시 체력 × 2 */, cut: 0.3, gate: [0.7, 0.3, 0.1], orbCd: 40, shHpK: 0.3 /* 그림자 = 맵 보스 체력 × 0.3 */, shQ: [[1, 2], [3, 4], [5, 6], [7]], hitCap: 0.1 /* 한 번 피해 ≤ 최대 체력 10% (즉사기 빼고) */,
      stop: { first: 5, every: 21, t: 6 }, doom: { first: 13, every: 42, t: 5 }, eye: { first: 22, every: 26, t: 8 }, sw: { first: 25, every: 45, t: 5 } /* 황금 구슬 쿨타임 40초보다 길게 */, counterT: 8, fuseCut: 0.25, elRot: 8,
      orbName: ['', '명부 봉인', '사방신 방패', '거북선 돌격', '세 등불', '가야금 소리', '기왓장 비', '그림자 숨기'] };
    /* v328 선생님 12/12·12/13 보상 ① 구슬 각성 — 요괴왕을 처음 이기면(S.tgAt) 일곱 구슬 기술을 사냥터·던전에서도 씀 (마을·건물 안·시간의 틈·대전 제외) · 구슬마다 쿨 60초 (S.awCd 에 끝 시각 → 맵 옮기기·다시 접속해도 이어짐)
     *  pow = 마법 공격력(ST.mag) × pow · r = 범위(px) · 보스에게 기절은 1초만 · 명부 봉인 즉시 처치는 보스 아닌 몬스터만 */
    const AW = { cd: 60, seal: { r: 260, cut: 0.3, pow: 6 }, shield: { t: 6, cut: 0.5 }, ship: { r: 300, pow: 15 }, lamp: { t: 10, heal: 0.03, dmg: 0.3 }, song: { heal: 0.25, mp: 0.25 }, tile: { r: 320, pow: 4, stun: 3, bossStun: 1 }, hide: { t: 4, dmg: 0.5 },
      desc: ['', '주변 몬스터 중 체력 30% 이하는 바로 봉인(보스 빼고) · 나머지는 어둠 피해', '6초 동안 받는 피해 −50%', '주변 넓게 물·불 큰 피해', '10초 동안 주는 피해 +30% · 체력 초당 3% 회복', '침묵·기절·저주를 풀고 체력·마나 25% 회복', '주변 몬스터 3초 기절(보스 1초) + 땅 피해', '4초 동안 받는 피해 0 · 주는 피해 +50%'] };
    return { AW, on: true, rows, CELLS, BOSSES, gens, GLV, NPC, K, orbCd: 20, eliteP: 0.1, only: ['파워복복'], openAt: 0 /* v329 선생님 12/14 11:40 모두 공개 (예전 2100년 = 관리자만) */, needOrbs: 7, entry: 'tg0', bossMap: 'tg8', gate: 'h10-5', home: 'v3', name: '시간의 틈', lv: { path: 1150, gen: 1200, boss: 1500 } };
  })();
  // v131 환생: 저승 10-5(오도전륜대왕)를 깨면 할 수 있음 · Lv.1 로 돌아가고 환생마다 스탯 포인트 +20 · 장비·가방·골드는 그대로 · 마법은 기본 마법만 · 스탯마다 최대치 +10 · 최대 10번 · 10-5를 깰 때마다 한 번
  /* v238 선생님 11/29: 12월 4일(금) 오후 1시 = 진주성 던전 모두에게 공개 + 환생 최대 10 → 20회 (그 전에는 10회 · 관리자 '파워복복'만 진주성)
   *  cap = 저장 값 최대(시계가 틀린 기기에서도 환생 횟수가 깎이지 않게 20 고정) · max = 지금 환생할 수 있는 최대 */
  /* v358 선생님 12/15: 던전 3단계 (Lv1·Lv2·Lv3) — 수치 = gogo-work 작업도구/던전3단계/던전_3단계_수치확정안_20261215.md
   *  들어갈 때 단계 고르기 · 입장 환생 1·10·20 (저승 관문은 0·10·20, 저승 Lv1 = 예전 숫자 그대로) · 던전 순서 없음
   *  레벨: 몬스터 mob · 장수/요괴 gen · 보스 boss 범위 안에서 → 같은 던전 안은 지금 순서대로 · 보스는 지금 세기 순서(bx 0 광개토 → 1 부산)
   *  스킬 = 가진 기술의 sk 비율(앞에서부터) · 보스 즉사기는 늘 (없는 보스는 '죽음의 표식' doomAt) · 경험치·골드 rw 배 (지금 레벨 기준) · 전설 장비(기본·특별·세트) Lv1 = 지금 그대로(100레벨 · 100레벨 아이템 +20%) · Lv2·3 = 성능 +40·+80%p (gear · 기본·세트 100→140→180% · 특별 120→160→200%, 선생님 12/15 22:58) · 착용 환생 wear (선생님 12/15 22:56)
   *  dg = 던전마다 '지금' 레벨 범위 (단계 레벨로 바꿀 때 기준) */
  /* v441 레벨 목표 보상: 그 레벨 정예 장비 1개 + 펫 선택 상자(box = PET_GRADE 순서) + 골드 */
  const MILE = [{ lv: 30, gold: 5000, box: 0 }, { lv: 50, gold: 10000, box: 1 }, { lv: 70, gold: 20000, box: 2 }];
  const DGT = {
    t: { 1: { mob: [150, 200], gen: [200, 300], boss: [400, 500], sk: 0.6, rw: 1, gear: 0, reb: 1, wear: 1, gap: 40 },   // v441 gap = 내가 맞을 때 레벨 차이를 여기까지만 셈 (예전엔 보스에게 한 번 맞으면 쓰러져 아무도 못 깼음)
           // 선생님 12/15 23:24: Lv1 전설도 환생 1회 착용 · 12/28: gap 60 → 40, 2·3단계에도 넣음 (한 번 맞으면 체력의 4~6배가 닳던 것)
         2: { mob: [300, 400], gen: [400, 500], boss: [600, 700], sk: 0.8, rw: 3, gear: 0.4, reb: 10, wear: 10, gap: 100 },
         3: { mob: [600, 700], gen: [700, 800], boss: [900, 1000], sk: 1.0, rw: 9, gear: 0.8, reb: 20, wear: 20, gap: 110 } },
    hellReb: [0, 10, 20],
    dg: { sx: { name: '광개토대왕 던전', mob: [150, 190], gen: [250, 250], boss: 400, bx: 0, img: 'sx_king_idle', bossName: '조종당하는 광개토대왕' },
          ys: { name: '이순신 장군님 던전', mob: [230, 290], gen: [300, 396], boss: 500, bx: 0.2, img: 'ys_boss', bossName: '와키자카 야스하루' },
          jj: { name: '진주성 던전', mob: [210, 236], gen: [400, 400], boss: 600, bx: 0.4, img: 'jj_boss', bossName: '우키타 히데이에' },
          cj: { name: '탄금대 용소', mob: [300, 350], gen: [500, 500], boss: 800, bx: 0.6, img: 'imugi', bossName: '용소의 이무기' },
          dr: { name: '동래성 던전', mob: [600, 640], gen: [650, 650], boss: 950, bx: 0.8, img: 'dr_boss_idle1', bossName: '고니시 유키나가' },
          bs: { name: '교토 던전', mob: [700, 720], gen: [800, 800], boss: 1100, bx: 1, img: 'bs_boss_idle1', bossName: '도요토미 히데요시의 원혼' },
          hell: { name: '저승 10-5 오도전륜대왕', img: 'hell10_king', bossName: '오도전륜대왕' } },
    guard: { name: '던전 지킴이', img: 'sx_npc', h: 70, color: '#FFD23F', nearSay: '말을 걸면 던전 단계를 고를 수 있어요', lines: ['단계를 골라 들어가거라.'], hello: ['어느 단계로 들어가겠느냐? 앞 단계를 공략해야 다음 단계가 열린다.'] },
    doomAt: [0.5, 0.2], doomT: 4, doomR: 95   // 죽음의 표식: 체력 50%·20% · 4초 시전(보스 무적) · 빛 동그라미(반지름) 안에 있으면 삶
  };
  const REBIRTH = { cap: 20, get max() { return Date.now() >= OPEN_1204 ? 20 : 10; }, bonus: 20, statUp: 10, openAt: OPEN_1204, cdCut: 0.5, cdCap: 20 };   /* v305 선생님 12/10: 환생 1번마다 마법 쿨타임 −0.5% (지금 20번 = −10% · 환생이 늘어나도 환생 몫은 최대 −20%) · 검·세트 감소와 곱함 */   // v131 환생마다 스탯 최대치 +10 (50 → 60 → … → 150)

  /* 국내성 (예전 평양에서 옮김 · 선생님 12/27) — 광개토대왕 이야기를 하는 마을 사람 6명 + 광개토대왕비 · 자리는 korvil.js 가 정함
   *  그림: 선생님이 주시면 img/v79/gw_kid1·gw_kid2·gw_kid3·gw_grandpa·gw_aunt·gw_scholar·gw_stele.png 로 넣으면 저절로 바뀜
   *  (그림이 없으면 사람 = av 아바타, 비석 = 코드로 그린 돌비석) · at = [칸 x, 칸 y] · range = 좌우로 걷는 폭(px, 0 = 가만히)
   *  할아버지 말(18살·39살) = 숨은 던전 단서 (18번 사냥터 입구 · 39번 사냥터 왕을 죽인 검) */
  const GURI = {
    region: 1,
    stele: { tx: 11, ty: 12, img: 'gw_stele', name: '광개토대왕비', text: '국강상광개토경평안호태왕… 18세에 왕위에 올라 영락이라 부르니, 그 은혜가 하늘에 닿고 위엄이 사해에 떨쳤다. (진짜 비석은 지금도 옛 국내성 자리인 중국 지안에 서 있어요. 높이가 6.4m쯤 돼요.)' },
    folk: [
      { name: '꼬마 돌쇠', img: 'gw_kid1', h: 50, at: [3.5, 12.6], range: 40, color: '#9AE6FF', av: { skin: 's2', hair: 'h_short', top: 't_pe', bottom: 'b_shorts', shoes: 'sh_red' },
        lines: ['할아버지가 그러는데, 옛날옛날에 땅을 엄청 넓힌 임금님이 있었대!'] },
      { name: '꼬마 연이', img: 'gw_kid2', h: 50, at: [6.5, 12.8], range: 40, color: '#FFB0C8', av: { skin: 's2', hair: 'h_twin', top: 't_hanbok', bottom: 'b_hanbok', shoes: 'sh_red' },
        lines: ['광개토대왕은 말 타고 활도 엄청 잘 쐈대. 나도 크면 그렇게 될 거야!'] },
      { name: '꼬마 범이', img: 'gw_kid3', h: 50, at: [9.6, 13.4], range: 0, color: '#9AF0B0', av: { skin: 's3', hair: 'h_spiky', top: 't_vest', bottom: 'b_shorts', shoes: 'sh_black' },
        lines: ['저 큰 비석 봤어? 글씨가 빼곡해서 하나도 못 읽겠어…'] },
      { name: '이야기꾼 할아버지', img: 'gw_grandpa', h: 62, at: [13.6, 12.7], range: 0, color: '#FFE45C', av: { skin: 's3', hair: 'h_topknot', hat: 'hat_gat', face: 'f_mustache', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black' },
        lines: ['광개토대왕께서는 18살에 임금이 되셨단다. 대왕의 던전은 바로 여기, 고구려의 옛 서울 국내성에 있지. 마을 위쪽 돌문을 찾아보게.'] },   // v188 선생님 11/23: 39살 이야기 뺌
      { name: '빨래터 아주머니', img: 'gw_aunt', h: 62, at: [15.6, 12.9], range: 30, color: '#FF9AA0', av: { skin: 's2', hair: 'h_bun', top: 't_hanbok', bottom: 'b_hanbok', shoes: 'sh_black' },
        lines: ['압록강에서 빨래하고 오는 길이면 늘 저 비석을 올려다봐요. 어른 키의 네 배나 된답니다!'] },
      { name: '글 읽는 선비', img: 'gw_scholar', h: 64, at: [20.2, 12.6], range: 30, color: '#D8B8FF', av: { skin: 's1', hair: 'h_topknot', hat: 'hat_gat', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black' },
        lines: ['대왕께서 돌아가신 뒤 아드님 장수왕께서 그 업적을 비석에 새기셨다네.'] }
    ]
  };
  /* v174 통영(이순신 던전 마을) — 이순신 장군 이야기를 하는 마을 사람 4명 (선생님 11/22) · at = [칸 x, 칸 y] (넓은 마을 칸 그대로) · 그림은 av 아바타 */
  const YSFOLK = {
    village: 'v7',
    folk: [
      { name: '늙은 수군 김 노인', h: 62, at: [16.5, 27.0], range: 0, color: '#9AE6FF', av: { skin: 's3', hair: 'h_topknot', hat: 'hat_gat', face: 'f_mustache', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black' },
        lines: ['나는 젊을 적 장군님 판옥선에서 노를 저었지. 한산도 앞바다에서 학익진을 펼쳐 왜선을 크게 무찔렀다네!', '장군님은 "신에게는 아직 열두 척의 배가 남아 있사옵니다" 하시고, 명량 울돌목에서 한 척을 더해 열세 척으로 수많은 왜선을 막아 내셨지.', '장군님은 싸움이 없는 날에도 일기를 쓰셨다네. 그게 바로 난중일기야.'] },
      { name: '꼬마 순돌', h: 50, at: [31.5, 27.8], range: 40, color: '#9AF0B0', av: { skin: 's2', hair: 'h_spiky', top: 't_vest', bottom: 'b_shorts', shoes: 'sh_red' },
        lines: ['거북선 등에는 뾰족한 쇠못이 잔뜩 박혀 있어서 왜군이 올라타지 못했대!', '거북선 머리에서는 연기가 뿜어져 나와서 적이 앞을 못 봤대. 나도 거북선 타 보고 싶다!', '이순신 장군님은 한 번도 지지 않으셨대. 진짜야!'] },
      { name: '주막 아주머니', h: 62, at: [35.5, 29.2], range: 30, color: '#FF9AA0', av: { skin: 's2', hair: 'h_bun', top: 't_hanbok', bottom: 'b_hanbok', shoes: 'sh_black' },
        lines: ['노량 바다에서 장군님은 "싸움이 급하니 나의 죽음을 알리지 마라" 하셨대요…', '장군님 덕분에 이 통영 바다가 지켜졌지요. 국밥 한 그릇 드시고 가요.'] },
      { name: '떠돌이 화공', h: 64, at: [19.5, 28.6], range: 20, color: '#FFE45C', av: { skin: 's1', hair: 'h_topknot', hat: 'hat_gat', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black' },
        lines: ['옛날 한산도 통제영에는 이순신 장군님과 거북선을 그린 커다란 벽화가 있었지. 내 스승님께서 평생을 바쳐 그리신 그림이라오.', '그 벽화 앞에 서면 장군님이 금방이라도 걸어 나오실 것 같았지. 왜군들은 그 그림만 봐도 벌벌 떨었다네.', '그런데 얼마 전 왜군이 그 벽화를 몰래 떼어 남쪽 바다로 가져갔다는 소문이 돌더군… 누가 꼭 되찾아 주면 좋으련만.'] }
    ]
  };
  /* v304 동래 마을(v8) — 동래성 던전 힌트 할머니 (광개토대왕 던전 할아버지처럼 말로만 · 도움말에는 안 씀) · at = [칸 x, 칸 y] (넓은 마을 칸 그대로) */
  const DRFOLK = {
    village: 'v8',
    folk: [
      { name: '동래 할머니', h: 58, at: [21.5, 5.6], range: 20, color: '#FF9AA0', av: { skin: 's3', hair: 'h_bun', top: 't_hanbok', bottom: 'b_hanbok', shoes: 'sh_black' },
        lines: ['밤마다 성 쪽에서 북소리가 들려… 4월 열닷새, 그날이 끝나지 않은 게야.', '우리 부사 나리는 붉은 조복을 입고 끝까지 성을 지키셨다지…', '성 위쪽 길은 함부로 가지 마시게. 왜군 깃발이 아직도 펄럭인다네.'] }
    ]
  };
  /* v317 교토 — 교토 던전 힌트 (뱃사공 · 선비) · 자리는 natcity.js 의 bsAt (선생님 12/27 부산에서 교토로) */
  const BSFOLK = {
    village: 'v9',   // korea.js 가 교토로 바꿈
    folk: [
      { name: '가모강 뱃사공', img: 'npc_vil2', h: 64, at: [0, 0], range: 14, color: '#5AD1FF', av: { skin: 's3', hair: 'h_topknot', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black' },
        lines: ['밤에 강에 나가면 성 망루에서 등불이 빙글빙글 돌아… 그 노란 불빛에 비치면 금세 들킨다네.', '보초들은 늘 같은 길만 오가더군. 지나가는 걸 지켜보다가 등 뒤로 살금살금 가면 돼.', '들키면 그 층 왜군을 다 쓰러뜨려야 위로 올라갈 수 있다더군. 쓰러지면 나루부터 다시 시작이고!'] },
      { name: '조선에서 온 선비', img: 'gw_scholar', h: 64, at: [0, 0], range: 10, color: '#FFE45C', av: { skin: 's2', hair: 'h_topknot', hat: 'hat_gat', face: 'f_mustache', top: 't_hanbok_m', bottom: 'b_hanbok_m', shoes: 'sh_black' },
        lines: ['히데요시는 조선에 온 적이 없단다. 일본에 앉아 전쟁을 명령했지. 그 욕심이 원혼이 되어 저 성에 남았구나.', '왕인 박사가 천자문을 전했다는 이야기가 일본 옛 책에 전해 온단다. 성 옆 옛 글방 터에 그 글자 여덟 자가 흩어졌다는구나. 다 모으면 붓이 되어 명령서를 꺾는다지.', '층마다 보급 창고와 명령 게시판을 불태우면 왜장의 힘이 줄어든다. 싸우기 전에 꼭 태우거라.', '꼭대기의 원혼은 1단계 +5강, 2단계 +9강, 3단계 +12강 이상 무기가 아니면 털끝 하나 다치지 않는다. 대장간부터 들르거라.'] }
    ]
  };
  /* v176 타이틀 (선생님 11/22) — 스탯 창 환생 칸 아래에서 고르면 게임 중 이름 위에 보임 (다른 사람 화면에도)
   *  reb10 = 환생 10번을 모두 마침 · king1 = 서버 기록상 가장 먼저 광개토대왕을 이긴 한 사람 (메인 카드 '광개토대왕 최초 토벌자'와 같은 기록) */
  const TITLES = [
    { id: 'reb10', name: '환생 10회를 마친 자', color: '#9AF0B0', how: '환생 10번을 모두 마치면' },
    { id: 'reb20', name: '환생 20회를 마친 자', color: '#5CF0E0', how: '환생 20번을 모두 마치면' },   /* v241 선생님 11/30 (reb10 은 그대로) */
    { id: 'king', name: '광개토대왕을 구한 자', color: '#FF9A3D', how: '광개토대왕을 구하면 (검은 요괴를 이기면)' },
    { id: 'king1', name: '최초로 광개토대왕을 구한 자', color: '#FFD23F', how: '이번 시즌에 가장 먼저 광개토대왕을 구하면' },
    { id: 'ys', name: '이순신과 함께한 자', color: '#9AE6FF', how: '이순신 장군님 던전에서 와키자카를 이기면' },
    { id: 'ys1', name: '처음으로 이순신과 함께한 자', color: '#FF9AE0', how: '이번 시즌에 가장 먼저 이순신 장군님 던전을 깨면' },
    { id: 'jj', name: '진주성 던전을 토벌한 자', color: '#FF6B6B', how: '진주성 던전에서 우키타 히데이에를 이기면' },   /* v232 선생님 11/29 */
    { id: 'jj1', name: '최초로 진주성 던전을 토벌한 자', color: '#C9A0FF', how: '이번 시즌에 가장 먼저 진주성 던전을 깨면' },
    { id: 'bs', name: '일곱 구슬의 주인', color: '#E8C547', how: '교토 던전에서 도요토미 히데요시를 이기면 (단계는 상관없어요)' },   /* v310 선생님 12/8 ⑥ */
    { id: 'tg', name: '시간을 되돌린 자', color: '#7DFFC4', how: '시간의 틈에서 시간을 삼킨 요괴왕을 이기면' },   /* v328 선생님 12/12 최종 던전 보상 */
    { id: 'pal', name: '팔도의 은인', color: '#FFC76B', how: '마을 이야기 9개를 모두 끝내면 (이장 댁 「부탁」)' },   /* 시즌 2 (12/24 선생님) */
    { id: 'tg1', name: '최초로 시간을 되돌린 자', color: '#FFB3F0', how: '이번 시즌에 가장 먼저 시간을 삼킨 요괴왕을 이기면' },
    { id: 'hl1', name: '최초로 명부를 되찾은 자', color: '#C9B0FF', how: '이번 시즌에 가장 먼저 저승 10-5 오도전륜대왕을 이기면' },   /* 시즌 2 (12/23 선생님): 던전마다 최초 · 파티로 함께 깨면 두 사람 모두 */
    { id: 'cj1', name: '최초로 용소의 이무기를 잠재운 자', color: '#7DE0FF', how: '이번 시즌에 가장 먼저 탄금대 용소의 이무기를 이기면' },
    { id: 'dr1', name: '최초로 동래성을 되찾은 자', color: '#FF8A7A', how: '이번 시즌에 가장 먼저 동래성 던전의 고니시 유키나가를 이기면' },
    { id: 'bs1', name: '최초로 일곱 번째 구슬을 얻은 자', color: '#FFE08A', how: '이번 시즌에 가장 먼저 교토 던전의 도요토미 히데요시를 이기면' }
  ];
  /* v245 선생님 11/30 계급 대전 (포트리스 계급처럼) — 점수(포인트)는 서버 표 rpg_rank (supabase/rpg_rank_v245.sql)
   *  해골 0 · 동별 100 · 은별 250 · 금별 450 · 동메달 700 · 은메달 1000 · 금메달 1400 · 은왕관 = 금메달 중 2·3위 · 금왕관 = 1위
   *  한 판: 이길 가능성 E = 1/(1+10^((상대-나)/400)) → 이기면 +40×(1-E) · 지면 −40×(상대가 이길 가능성) (서버가 계산) · 레벨 100 이상만 점수 */
  const RANK = {
    tiers: [
      { name: '해골', min: 0, col: '#E8ECF8' }, { name: '동별', min: 100, col: '#E0995A' }, { name: '은별', min: 250, col: '#CFE2FF' }, { name: '금별', min: 450, col: '#FFD23F' },
      { name: '동메달', min: 700, col: '#E0995A' }, { name: '은메달', min: 1000, col: '#CFE2FF' }, { name: '금메달', min: 1400, col: '#FFD23F' },
      { name: '은왕관', min: 1400, col: '#BFE4FF', crown: true }, { name: '금왕관', min: 1400, col: '#FFD23F', crown: true }
    ],
    crownMin: 1400, minLv: 100, perDay: 5, introSec: 5, pollSec: 1.5,
    of(pts, pos) { pts = +pts || 0; if (pts >= this.crownMin && pos === 1) return 8; if (pts >= this.crownMin && (pos === 2 || pos === 3)) return 7; let t = 0; for (let i = 0; i < 7; i++) if (pts >= this.tiers[i].min) t = i; return t; },
    next(pts) { pts = +pts || 0; for (let i = 1; i < 7; i++) if (pts < this.tiers[i].min) return this.tiers[i]; return null; },
    img: i => 'rank' + Math.max(0, Math.min(8, i | 0))
  };
  /* v248 선생님 11/30: 이야기 영상 (메뉴 '영상' 탭에서 다시 보기) — 한 번 본 영상(S.vid[id])만 열림 · always = 처음부터 열림
   *  영상: games/action/rpg/vid/ · Gemini 동영상(애니메이션) · 스토리 계획 = PC 스토리_계획_v1.md */
  const MOVIES = [
    { id: 'title', name: '일곱 구슬의 밤하늘', sub: '게임 시작 화면', src: 'title_loop.mp4', thumb: 'title_thumb.jpg', always: true, loop: true },
    { id: 'prologue', name: '프롤로그 · 국립중앙박물관', sub: '박물관에서 지진 → 1592년 6월, 의주', src: 'prologue.mp4', v: 432, thumb: 'prologue_thumb.jpg' },
    /* v267 선생님 12/1: 웹툰 → 애니메이션 ① 진주성 우키타 등장 (15초 · Gemini 동영상 2편 이음 · 대사·공략은 자막) · 던전·지옥도 영상은 들어갈 때마다 재생 */
    { id: 'jj_ukita', name: '진주성 · 우키타 히데이에 등장', sub: '촉석루 본진 · 세 넋이 나타나다', src: 'jj_ukita.mp4', thumb: 'jj_ukita_thumb.jpg',
      subs: [
        { a: 0.4, b: 3.9, text: '세 등불이 모두 켜지자, 촉석루 앞 마당의 땅이 갈라지며 <b>보랏빛 소용돌이</b>가 열렸다…' },
        { a: 4.2, b: 8.9, who: '우키타 히데이에', role: '왜군 총대장의 원령', col: '#B07AFF', text: '나는 조선을 침략한 총대장 우키타 히데이에다! 이 성이 무너진 날은 영원히 되풀이된다. 세 넋의 불 따위로 나를 막을 수 있을 것 같으냐!' },
        { a: 9.2, b: 12.1, who: '황진 장군의 넋', role: '파란 불', col: '#5AB8FF', text: '체력이 <b>60·40·20%</b>가 되면 놈의 머리 위에 색 링이 뜰 것이오. <b>같은 색 링</b> 안으로 피하시오!' },
        { a: 12.1, b: 14.9, who: '김시민 장군의 넋', role: '초록 불', col: '#5AD88A', text: '<b>50·30·10%</b>에는 성 전체를 휩쓰는 총공격이 오오. 놈과 나 사이에 <b>바위</b>가 오도록 숨으시오!' }
      ] },
    /* v268 ② 진주성 승리 (14.5초 · 우키타가 재가 되어 사라짐 → 새벽 남강 · 세 넋이 인사하고 빛이 되어 올라감 → 새벽 촉석루와 등불 셋 · 어둡게 끝남) */
    { id: 'jj_win', name: '진주성 · 진주성을 되찾다', sub: '우키타를 이긴 뒤 · 세 넋의 인사', src: 'jj_win.mp4', thumb: 'jj_win_thumb.jpg',
      subs: [
        { a: 0.3, b: 3.7, text: '우키타의 원령이 무너지자, 진주성을 덮던 <b>보랏빛 소용돌이</b>가 걷혔다…' },
        { a: 3.9, b: 6.6, who: '김시민 장군의 넋', role: '초록 불', col: '#5AD88A', text: '고맙소. 이제야 진주성에 평화가 찾아왔구려.' },
        { a: 6.7, b: 9.4, who: '황진 장군의 넋', role: '파란 불', col: '#5AB8FF', text: '그대의 용기를 이 성벽이 오래 기억할 것이오.' },
        { a: 9.5, b: 13.4, who: '의암 주논개의 넋', role: '빨간 불', col: '#FF7A6B', text: '남강이 다시 맑게 흐르는구려. 이 성을 지킨 <b>우리의 마음</b>을 오래 기억해 주시오.' }
      ] },
    /* v282 선생님 12/4: 진주성 사당 ① 김시민 (창렬사1) 웹툰 → 애니메이션 (15초 · Gemini 동영상 2편 이음 · 처음 한 번만) */
    { id: 'jj_shrine0', name: '진주성 · 김시민 장군 사당', sub: '창렬사1 · 초록 불을 받다', src: 'jj_shrine0.mp4', thumb: 'jj_shrine0_thumb.jpg',
      subs: [
        { a: 0.3, b: 2.6, text: '왜장이 쓰러지자 사당 문이 열리고, <b>초록빛 넋</b>이 조용히 모습을 드러냈다…' },
        { a: 2.7, b: 5.4, who: '김시민 장군의 넋', role: '진주목사 · 초록 불', col: '#5AD88A', text: '나는 진주목사 김시민이오. 1592년 10월, 왜군 2만 명이 이 성을 에워쌌지. 성안의 군사는 겨우 <b>3,800명</b>이었소.' },
        { a: 5.5, b: 8.0, text: '엿새 밤낮, 성벽 위의 군사와 백성이 돌을 던지고 끓는 물을 부으며 버텼다.' },
        { a: 8.1, b: 11.0, text: '마침내 왜군이 물러갔다. 한산도대첩·행주대첩과 함께 <b>임진왜란 3대첩</b>, 진주대첩이다.' },
        { a: 11.1, b: 14.8, who: '김시민 장군의 넋', role: '진주목사 · 초록 불', col: '#5AD88A', text: '그대가 이 성을 다시 지켜 주겠는가? 내 <b>초록 불</b>을 가져가시오.' }
      ] },
    /* v333 진주성 사당 ② 황진 (창렬사2) 웹툰 → 애니메이션 (15초 · Gemini 동영상 2편 이음 · 처음 한 번만) */
    { id: 'jj_shrine1', name: '진주성 · 황진 장군 사당', sub: '창렬사2 · 파란 불을 받다', src: 'jj_shrine1.mp4', thumb: 'jj_shrine1_thumb.jpg',
      subs: [
        { a: 0.3, b: 2.8, text: '사당 안에 <b>푸른 불빛</b>이 일렁이더니, 활을 든 장수의 넋이 나타났다…' },
        { a: 2.9, b: 6.4, who: '황진 장군의 넋', role: '충청병사 · 파란 불', col: '#5AB8FF', text: '나는 황진이오. 1592년 <b>이치 고개</b>에서 왜군을 막아 곡창 호남을 지켜 냈지.' },
        { a: 6.6, b: 10.0, text: '1593년 6월, 왜군 9만 명이 다시 진주성을 덮쳤다. 황진은 성이 무너지기 <b>하루 전까지</b> 성벽 위에서 싸웠다.' },
        { a: 10.2, b: 14.8, who: '황진 장군의 넋', role: '충청병사 · 파란 불', col: '#5AB8FF', text: '…끝내 적의 총탄에 쓰러졌으나 후회는 없소. 이 <b>파란 불</b>로 촉석루의 원령을 몰아내 주시오.' }
      ] },
    /* v333 진주성 사당 ③ 논개 (의기사) 웹툰 → 애니메이션 (15초 · Gemini 동영상 2편 이음 · 처음 한 번만) */
    { id: 'jj_shrine2', name: '진주성 · 의암 주논개 사당', sub: '의기사 · 빨간 불을 받다', src: 'jj_shrine2.mp4', thumb: 'jj_shrine2_thumb.jpg',
      subs: [
        { a: 0.3, b: 2.8, text: '남강 물소리 사이로, <b>붉은 가락지</b>를 낀 넋이 고요히 다가왔다…' },
        { a: 2.9, b: 6.4, who: '의암 주논개의 넋', role: '남강 의암의 넋 · 빨간 불', col: '#FF7A6B', text: '나는 논개라 하오. 1593년 6월, 진주성이 무너지던 날을 지금도 기억하오.' },
        { a: 6.6, b: 10.0, text: '논개는 왜장을 끌어안고 남강으로 몸을 던졌다고 전해진다. 사람들은 그 바위를 <b>의암(義巖)</b>이라 불렀다.' },
        { a: 10.2, b: 14.8, who: '의암 주논개의 넋', role: '남강 의암의 넋 · 빨간 불', col: '#FF7A6B', text: '진주를 위해 싸워 준 그대에게 내 <b>붉은 불</b>을 맡기겠소.' }
      ] },
    /* v295 선생님 12/7: 탄금대 용소 이무기 등장 (15초 · Gemini 동영상 20초에서 0~6.5초 + 11~20초 이음) · 용소에 들어갈 때마다 재생 */
    { id: 'cj_imugi', name: '탄금대 용소 · 이무기 등장', sub: '열두 줄이 울리고 · 검은 물이 솟다', src: 'cj_imugi.mp4', thumb: 'cj_imugi_thumb.jpg',
      subs: [
        { a: 0.4, b: 5.8, text: '열두 줄 가야금 소리가 그치자, 탄금대 아래 <b>용소</b>의 검은 물이 소용돌이치기 시작했다…' },
        { a: 6.2, b: 10.4, who: '용소의 이무기', role: '용이 되지 못한 뱀', col: '#B08AFF', text: '여의주는 내 것이다! 하늘로 오르는 나를 막는 자는 모두 <b>검은 물</b>에 가라앉으리라!' },
        { a: 10.6, b: 14.9, who: '우륵의 넋', role: '탄금대에서 가야금을 타던 장인', col: '#FFE45C', text: '이무기에게는 <b>빛 스킬</b>만 통하오. <b>꼬리 쪽</b>을 노리고, 물이 차오르면 <b>바위</b> 위로, 하늘로 오르면 <b>빛나는 줄</b>을 밟으시오!' }
      ] },
    /* v305 동래성 고니시 등장 (15초 · Gemini 동영상 2편 이음) · 남문 밖 목판 방에 처음 들어갈 때 · 다시 보기는 '영상' 메뉴 */
    { id: 'dr_konishi', name: '동래성 · 고니시 유키나가와 목판', sub: '싸우고 싶으면 싸우고, 아니면 길을 빌려라', src: 'dr_konishi.mp4', thumb: 'dr_konishi_thumb.jpg',
      subs: [
        { a: 0.3, b: 3.4, text: '1592년 4월 15일 새벽, 동래성 남문 밖에 고니시가 세운 <b>나무 목판</b>이 서 있었다…' },
        { a: 3.5, b: 6.9, who: '고니시 유키나가', role: '왜군 1군 대장', col: '#B07AFF', text: '싸우고 싶으면 싸우고, 싸우지 않으려면 <b>길을 빌려라</b>! 이 하루는 영원히 되풀이될 것이다!' },
        { a: 7.0, b: 10.4, who: '송상현의 넋', role: '동래부사', col: '#FF7A6B', text: '죽기는 쉬우나 길을 빌려주기는 어렵다! 고니시 곁의 <b>목판 넷</b>을 부수어야 칼이 들어가오.' },
        { a: 10.5, b: 14.9, who: '송상현의 넋', role: '동래부사', col: '#FF7A6B', text: '하늘이 붉어지면 <b>대포 집중 포격</b>이오! 초록 고리가 뜬 <b>기왓장 지붕 밑</b>으로 숨으시오!' }
      ] },
    /* v305 동래성 승리 (고니시를 이긴 뒤 · 처음 한 번) */
    { id: 'dr_win', name: '동래성 · 끝나지 않던 하루가 끝나다', sub: '고니시를 이긴 뒤 · 송상현의 인사', src: 'dr_win.mp4', thumb: 'dr_win_thumb.jpg',
      subs: [
        { a: 0.3, b: 3.6, text: '고니시의 원령이 흩어지자, 남문 밖 <b>목판</b>이 가운데로 갈라졌다…' },
        { a: 3.8, b: 7.0, text: '보랏빛 소용돌이가 걷히고, 동래성 위로 <b>아침 해</b>가 떠올랐다. 되풀이되던 그날이 드디어 끝났다.' },
        { a: 7.2, b: 10.0, who: '송상현의 넋', role: '동래부사', col: '#FF7A6B', text: '이 성을 지킨 이들을 <b>오래 기억</b>해 주시오.' }
      ] },
    /* v314 부산왜성 히데요시 등장 (10초 · Gemini) · 천수각에 처음 들어갈 때 · v315 잠입판으로 바꿈 */
    { id: 'bs_intro', name: '교토 던전 · 천수각에 숨어들다', sub: '폭풍우 속 지붕을 건너 · 붉은 눈의 원혼과 마주치다', src: 'bs_sneak.mp4', thumb: 'bs_sneak_thumb.jpg',   // v315 선생님 12/11: 잠입 장면으로 바꿈 · 보스를 신격화하지 않음
      subs: [
        { a: 0.3, b: 3.3, text: '폭풍우 치는 밤의 교토. 번개가 칠 때마다 숨을 죽이고, <b>보초</b>의 등 뒤 지붕을 건넜다…' },
        { a: 3.4, b: 5.4, text: '맨 꼭대기 <b>천수각</b>. 문틈으로 붉은 빛이 새어 나온다.' },
        { a: 5.5, b: 7.6, who: '도요토미 히데요시의 원혼', role: '전쟁을 명령한 자', col: '#FF5A4A', text: '쥐새끼처럼 숨어들었구나… 조선 땅은 영원히 내 것이다!' },
        { a: 7.7, b: 10.0, who: '정발의 넋', role: '부산진 첨사', col: '#9AE6FF', text: '헛된 욕심이 만든 원혼이오! 무기를 <b>높게 강화</b>해야 저 갑옷을 벨 수 있소!' }
      ] },
    /* v314 부산왜성 승리 (히데요시를 이긴 뒤 · 처음 한 번) */
    { id: 'bs_win', name: '교토 던전 · 일곱 번째 은빛 구슬', sub: '히데요시를 이긴 뒤 · 바다 건너 부산포에 아침이 오다', src: 'bs_win.mp4', thumb: 'bs_win_thumb.jpg',   // v322 선생님 12/12: 같은 화풍 승리 영상 10초 (악귀 장수가 검은 연기로 흩어짐 → 새벽 · 판옥선·거북선)
      subs: [
        { a: 0.2, b: 3.0, text: '검붉은 갑옷이 금 가더니, 왜장은 <b>검은 연기</b>가 되어 흩어졌다…' },
        { a: 3.1, b: 5.5, text: '교토를 덮던 먹구름이 걷히고, 불타던 성에 고요가 찾아왔다.' },
        { a: 5.6, b: 7.7, text: '바다 건너 부산포에도 아침 해가 뜨고, <b>판옥선과 거북선</b>이 돌아왔다. 끝나지 않던 그날이 드디어 끝났다.' },
        { a: 7.8, b: 10.0, who: '정발의 넋', role: '부산진 첨사', col: '#9AE6FF', text: '고맙소! 3단계를 혼자 이기면 일곱 번째 <b>은빛 구슬</b>을 그대에게 맡기겠소.' }
      ] },
    /* v325 선생님 12/12 23:16 「마지막 최종 보스까지 잡으면 영상 · 다시 현실로 돌아가는 영상 멋지게」 — 시간을 삼킨 요괴왕을 이긴 뒤 (처음 · 다시 이겨도 나옴)
     *  ① 일곱 구슬이 하나로 → 요괴왕이 부서져 블랙홀로 빨려 감 → 자격루가 다시 돎 ② 빛의 터널 → 국립중앙박물관 (프롤로그와 같은 곳 · 옥빛 구슬은 유리장 안) · 끝나면 부산진성 앞 */
    /* v333 요괴왕 등장 (10초 · Gemini 그림 1장 → Gemini 동영상 · ✦ 표시 지움) · 블랙홀(tg8)에 처음 들어갈 때 한 번 */
    { id: 'tg_king', name: '시간의 틈 · 시간을 삼킨 요괴왕', sub: '요괴왕의 블랙홀 · 마지막 싸움', src: 'tg_king.mp4', thumb: 'tg_king_thumb.jpg',
      subs: [
        { a: 0.2, b: 2.8, text: '블랙홀 한가운데, 모래시계와 톱니바퀴가 허공에 <b>멈춘 채</b> 떠 있었다…' },
        { a: 3.0, b: 5.6, who: '시간을 삼킨 요괴왕', role: '최종 보스', col: '#B36BFF', text: '일곱 구슬을 모아 왔느냐, 작은 인간이여. 그 시간마저 내가 <b>삼켜 주마!</b>' },
        { a: 5.8, b: 7.9, who: '장영실', role: '시간을 재던 사람', col: '#9AE6FF', text: '{nick}, 놈이 시간을 삼키려 하면 <b>반격 게이지</b>로 버티게! 일곱 구슬을 하나로 모으게!' },
        { a: 8.0, b: 9.9, text: '<b>시간을 삼킨 요괴왕</b>과의 마지막 싸움이 시작된다!' }
      ] },
    { id: 'tg_end', name: '시간의 틈 · 다시 흐르는 시간', sub: '요괴왕을 이긴 뒤 · 현실로 돌아가다', src: 'tg_end.mp4', thumb: 'tg_end_thumb.jpg',
      subs: [
        { a: 0.2, b: 2.4, text: '일곱 구슬이 요괴왕을 에워싸고 돌기 시작했다…' },
        { a: 2.5, b: 4.4, text: '일곱 빛이 하나가 되는 순간, <b>하얀 빛</b>이 시간의 틈을 가득 채웠다!' },
        { a: 4.5, b: 6.9, who: '시간을 삼킨 요괴왕', role: '최종 보스', col: '#B36BFF', text: '이럴 수가… 삼킨 시간들이… 빠져나간다…!' },
        { a: 7.0, b: 9.3, who: '장영실', role: '시간을 재던 사람', col: '#9AE6FF', text: '들리는가, {nick}! 멈춘 자격루가 다시 시간을 알리고 있네!' },
        { a: 9.5, b: 12.8, who: '장영실', role: '시간을 재던 사람', col: '#9AE6FF', text: '고맙네. 이제 자네가 있던 시대로 돌아가게. 이 땅의 시간은 우리가 지키겠네…' },
        { a: 13.0, b: 16.2, text: '눈을 뜨니 <b>국립중앙박물관</b>. 유리장 속 <b>옥빛 구슬</b>이 한 번 반짝였다.' },
        { a: 16.3, b: 19.3, text: '역사는 바뀌지 않았다. 하지만 나는 그날을 지킨 <b>이름들</b>을 기억한다.' }
      ] },
    { id: 'ys_mural', name: '이순신 던전 · 벽화의 장군님', sub: '벽화를 다 맞춘 뒤 · 이순신의 축복', src: 'ys_mural.mp4', thumb: 'ys_mural_thumb.jpg',   // v270 선생님 12/1: 벽화 웹툰 → 애니메이션
      subs: [
        { a: 0.3, b: 3.0, text: '마지막 조각이 맞춰지자, 벽화가 <b>금빛</b>으로 빛나기 시작했다…' },
        { a: 3.2, b: 6.8, who: '이순신', role: '삼도수군통제사', col: '#FFD23F', text: '죽고자 하는 자는 살 것이고, 살고자 하는 자는 죽을 것이다.' },
        { a: 7.0, b: 10.0, who: '이순신', role: '삼도수군통제사', col: '#FFD23F', text: '용감한 그대여, 그대를 위해 <b>나도 함께 하겠다.</b>' },
        { a: 10.2, b: 12.6, who: '{nick}', col: '#9AE6FF', text: '장군님…! 함께 싸우겠습니다!' },
        { a: 12.8, b: 14.8, text: '✨ <b>이순신의 축복</b>을 받았다! (이 던전 안에서만)' }
      ] },
  ];
  /* 베타 시즌 2 (12/23 선생님) — 직업·전직. 1차는 못 바꿈 · 2·3차는 같은 클래스 안에서만 · 퀘스트 기록(jq)은 캐릭터마다 따로
   *  only = 그 클래스만 쓰는 마법 (적지 않은 8개는 공통) · 융합 칸 = 1 + 전직한 횟수 */
  const JOBS = {
    cls: { 기사: { npc: 'jobk', color: '#FF8A5C', next: ['검사', '창술사'] }, 법사: { npc: 'jobm', color: '#8AB4FF', next: ['원소술사', '소환술사'] } },
    sub: { 검사: { cls: '기사', masters: ['김유신', '계백'] }, 창술사: { cls: '기사', masters: ['광개토대왕', '을지문덕'] }, 원소술사: { cls: '법사', masters: ['최무선', '장영실'] }, 소환술사: { cls: '법사', masters: ['사명대사', '곽재우'] } },
    grade: ['입문생'],   // 제자 등급 — 3차 전직하면 입문생 (선생님 12/25 13:19). 위 등급은 나중에 뒤에 더함
    who: {   // 스승 소개 (한국민족문화대백과사전 기준 · 출처는 gogo-work 베타시즌2_준비안 7장)
      김유신: '신라의 장군. 산골짜기에서 기도하자 보검에 빛이 내렸다는 이야기가 전해요.', 계백: '백제의 장군. 황산벌에서 5천 결사대로 김유신이 이끈 신라군 5만과 싸워 네 번을 이겼어요. 그날의 맞수가 이제 나란히 검을 가르쳐요.',
      광개토대왕: '고구려의 왕. 보병과 기병 5만 명을 보내 신라를 구했어요. 검은 요괴에게서 풀려난 뒤 스승이 되어 주어요.', 을지문덕: '고구려의 장군. 612년 살수에서 수나라 30만 별동대를 크게 이겼어요.',
      최무선: '고려의 발명가. 화약을 만들어 진포에서 왜선 500여 척을 물리쳤어요.', 장영실: '조선의 과학자. 스스로 시간을 알리는 물시계 자격루를 만들었어요. 몸은 시간의 틈에 갇혀 있어 목소리로 가르쳐 주어요.',
      사명대사: '조선의 승병장. 임진왜란 때 승병 800여 명을 모아 싸웠어요.', 곽재우: '조선의 의병장. 붉은 옷을 입고 의병을 이끌어 정암진에서 크게 이겼어요.' },
    img: { 기사: 'knight1', 법사: 'mage1', 검사: 'sword2', 창술사: 'spear2', 원소술사: 'elem2', 소환술사: 'summ2', 김유신: 'sword3', 광개토대왕: 'spear3', 최무선: 'elem3', 사명대사: 'summ3', 계백: 'sword3b', 을지문덕: 'spear3b', 장영실: 'elem3b', 곽재우: 'summ3b' },   // 전직 모습 그림 img/job/*.webp (gogo-work 작업도구/전직시안/comp.js)
    dgs: ['sx', 'ys', 'jj', 'cj', 'dr', 'bs', 'hell'],   // 단계가 있는 일곱 던전 (시간의 틈 제외)
    lv: 100, reb2: 10, reb3: 20, swap: 100000,           // 바꾸기: 첫 번째 무료 · 다음부터 골드
    only: {"windblade": "기사", "firering": "기사", "thunderarrow": "기사", "earthsplit": "기사", "lightspear": "기사", "gale": "기사", "quake": "기사", "shadowspear": "기사", "stormblade": "기사", "thorspear": "기사", "earthrage": "기사", "tornado": "법사", "cursefog": "법사", "firerain": "법사", "tidal": "법사", "chainbolt": "법사", "thunderfall": "법사", "waterfall": "법사", "sunburst": "법사", "abyss": "법사", "judgement": "법사", "elemental": "법사"}
  };
  const SEASON = { no: 2, name: '베타 시즌 2' };   // 저장의 season 이 이보다 작으면 불러올 때 한 번 초기화 (game.js seasonReset)
  /* v399 마법 번호 → 실제 숫자 (예전 game.js skill() 을 그대로 옮김 · RPG 와 Skillcom Fight 가 같이 씀) */
  const ROMAN = ['', ' Ⅱ', ' Ⅲ', ' Ⅳ', ' Ⅴ'];
  // v334 kind 별 균형 (SKBAL) — 기본·융합 모두 여기서 한 번만
  function bal(sk) {
    const B = SKBAL[sk.kind]; if (!B) return sk;
    if (B.pow) sk.pow = Math.round(sk.pow * B.pow * 10) / 10;
    if (B.cd) sk.cd = Math.round(sk.cd * B.cd * 10) / 10;
    if (B.cdMin) sk.cd = Math.max(B.cdMin, sk.cd);
    if (B.rad && sk.radius) sk.radius = Math.round(sk.radius * B.rad);
    if (B.len) sk.len = Math.round((sk.len || 300) * B.len);
    if (B.w) sk.w = Math.round((sk.w || 30) * B.w);
    if (B.waves) sk.waves = B.waves;
    if (B.hits) sk.hits = B.hits;
    if (B.poolTick) sk.poolTick = B.poolTick;
    if (B.poolDur) sk.dur = (sk.dur || 4) + B.poolDur;
    return sk;
  }
  const fuBase = id => SKILLS[id] || (String(id).startsWith('js.') && window.GoRPGJobSkill ? window.GoRPGJobSkill.base(id) : null);   // 융합 재료 하나의 원소와 세기
  function skillOf(id) {
    if (!id || typeof id !== 'string') return null;   // v397 저장에 이상한 값이 있어도 열리게
    if (SKILLS[id]) return bal(Object.assign({ els: [SKILLS[id].el] }, SKILLS[id]));
    if (id.startsWith('js.')) { const J = window.GoRPGJobSkill; return J ? J.view(id) : null; }   // 스승의 스킬 (기본 스킬 칸 1~4)
    if (!id.startsWith('fu:')) return null;
    const J = window.GoRPGJobSkill, q = id.slice(3).split('+'), sp = J && q.length === 2 ? J.fuse(q[0], q[1]) : null; if (sp) return sp;   // 스승의 스킬 가운데 어울리는 짝 = 특별 융합 (jobfuse.js)
    const [a, b] = q, A = fuBase(a), B = fuBase(b); if (!A || !B) return null;
    const rec = fusionOf(A.el, B.el); if (!rec) return null;
    const lv = Math.max(A.lv, B.lv), ap = X => (X.kind === 'heal' || X.kind === 'shield' ? 1.5 + X.lv / 40 : X.pow);
    const kind = rec[3];
    const pow = kind === 'heal' ? Math.min(0.85, 0.35 + lv / 250) : kind === 'shield' ? Math.min(0.7, 0.4 + lv / 400) : Math.round((ap(A) + ap(B)) * 0.85 * 10) / 10;
    const sk = bal(Object.assign({ id, name: rec[2] + ROMAN[Math.min(4, Math.floor((lv - 1) / 20))], el: A.el, els: A.el === B.el ? [A.el] : [A.el, B.el], lv, kind, pow, mp: Math.round((A.mp + B.mp) * 0.75), cd: Math.max(2, Math.max(A.cd, B.cd)), fusion: [a, b], dur: 6 }, rec[4]));
    if (FUCD[kind]) sk.cd = Math.max(FUCD[kind], sk.cd);
    return sk;
  }
  /* 선생님 12/26: 시즌 1 레벨을 이어 줌 — 시즌 1 에서 한 번이라도 환생했으면 Lv.100 (환생은 0) · 아니면 시즌 1 레벨 그대로 */
  const s1Lv = c => (+(c && c.reb) > 0 ? MAX_LV : Math.min(MAX_LV, Math.max(1, Math.floor(+(c && c.lv) || 1))));
  window.GoRPGData = { s1Lv, MILE, ARTL, EQ_KEYS, slotOf, JOBS, SEASON, skillOf, fuBase, DGT, DBV, RBV, RB3, VMON, SKBAL, EARLY_EXP, SETS, LEG_KIND, MOVIES, RANK, METEOR, GURI, YSFOLK, DRFOLK, BSFOLK, TITLES, SASIN, YS, JJ, CJ, DR, BS, TG, PET_GRADE, PETS, PET, npcDef, REBIRTH, WAE_EL, STATION, stationFee, MAX_LV, REGIONS, recOf, LV_RANGE, MAPS, F, STAT, TIER, SLOT_NAME, ITEMS, POTIONS, ELEM, SKILLS, FUSION, fusionOf, BUILDINGS, CASTLE, NPCS, VILLAGERS, ARMY, GEAR_BASE, OPTS, GRADE, ENH, BAG, SELL, RG_EL, SMITH, reqOf, HELL };
})();
