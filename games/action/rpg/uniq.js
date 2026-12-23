/* 시즌 2 「고유 장비」 60개 (선생님 12/23: 공용·직업 전용 아이템을 다양한 성능으로 · 착용 레벨은 지금 장비와 같은 규칙)
 *  목록 = LIST 한 줄에 하나 · 효과 = fx [[열쇠, 숫자, 덧붙임]] · 설명 글은 FX 표가 저절로 만듦 (숫자만 고치면 글도 바뀜)
 *  job: 없음 = 공용 / 기사·법사 = 1차 / 검사·창술사·원소술사·소환술사 = 2차 (3차 뒤에도 그대로)
 *  효과는 몬스터에게만. 능력치 바꾸기(always)만 대전에도 들어감
 *  효과로 생긴 추가 피해는 { uq: true } 로 때려서 다른 효과를 다시 부르지 않음 (끝없이 되풀이되지 않게) */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS;
  const EL = { fire: '불', water: '물', wind: '바람', earth: '땅', thunder: '번개', light: '빛', dark: '어둠' };
  const pc = v => Math.round(v * 100);

  /* ---------------- 효과 설명 (v = 숫자, o = 덧붙임) ---------------- */
  const FX = {
    // 능력치 바꾸기 (대전에도)
    hp2atk: v => `최대 체력의 ${v}%만큼 공격력이 올라가요`,
    mp2mag: v => `최대 마나의 ${v}%만큼 마력이 올라가요`,
    def2atk: v => `방어의 ${v}%만큼 공격력이 올라가요`,
    // 주는 피해
    glass: (v, o) => `주는 피해 +${v}%, 대신 받는 피해도 +${o.take}%`,
    spd2dmg: v => `이동 속도 1%마다 주는 피해 +${v}%`,
    full: v => `내 체력이 80% 이상이면 주는 피해 +${v}%`,
    low: v => `잃은 체력 10%마다 주는 피해 +${v}%`,
    exec: v => `체력이 30% 아래인 적에게 주는 피해 +${v}%`,
    boss: v => `보스에게 주는 피해 +${v}%`,
    far: v => `멀리 있는 적에게 주는 피해 +${v}%`,
    near: v => `가까이 있는 적에게 주는 피해 +${v}%`,
    stand: v => `1초 넘게 제자리에 서 있으면 주는 피해 +${v}%`,
    move: v => `움직이는 동안 주는 피해 +${v}%`,
    cc: v => `불타거나 느려지거나 기절한 적에게 주는 피해 +${v}%`,
    basic: v => `기본 공격 피해 +${v}%`,
    fuse: v => `융합 마법 피해 +${v}%`,
    pet: v => `펫과 함께 있으면 주는 피해 +${v}%`,
    crowd: v => `둘레 적 1마리마다 주는 피해 +${v}% (5마리까지)`,
    combo: (v, o) => `맞힐 때마다 주는 피해 +${v}% (${o.max}번까지 쌓이고 3초 동안 못 맞히면 사라져요)`,
    alt: (v, o) => `다른 속성 마법을 이어서 쓸 때마다 주는 피해 +${v}% (${o.max}번까지, 같은 속성을 쓰면 처음부터)`,
    spent: (v, o) => `마나를 ${o.mp} 쓸 때마다 다음 공격 마법 피해 +${v}%`,
    charge: (v, o) => `달린 만큼 힘이 모여 다음 공격 피해가 최대 +${v}%`,
    first: () => '체력이 90% 이상인 적은 반드시 치명타로 맞혀요',
    // 맞힐 때
    chain: (v, o) => `맞힐 때 ${v}% 확률로 번개가 둘레 적 ${o.n}마리에게 튀어요`,
    blast: v => `치명타가 나면 폭발해서 둘레 적에게 ${v}% 피해를 줘요`,
    leech: v => `준 피해의 ${v}%만큼 체력을 회복해요 (한 번에 최대 체력 2%까지)`,
    manaHit: v => `맞힐 때마다 마나를 ${v} 회복해요`,
    freeze: v => `맞힐 때 ${v}% 확률로 적을 얼려요 (보스는 느려지기만 해요)`,
    mark: (v, o) => `같은 적을 ${o.n}번 맞히면 표식이 터져 ${v}% 피해를 줘요`,
    vuln: v => `맞은 적은 4초 동안 받는 피해가 ${v}% 늘어요`,
    wave: (v, o) => `기본 공격 ${o.n}번마다 뚫고 나가는 검기를 날려요 (${v}% 피해)`,
    reach: v => `기본 공격이 ${v}% 더 멀리 닿아요`,
    // 잡았을 때
    killBoom: v => `적을 잡으면 폭발해서 둘레에 ${v}% 피해를 줘요`,
    killCd: v => `적을 잡으면 모든 마법 재사용 시간이 ${v}초 줄어요`,
    killSpd: (v, o) => `적을 잡으면 ${o.sec}초 동안 이동 속도 +${v}%`,
    killWisp: (v, o) => `적을 잡으면 혼불 ${o.n}개가 다른 적을 쫓아가요 (${v}% 피해)`,
    luck: v => `적을 잡으면 ${v}% 확률로 골드를 3배로 얻어요`,
    // 마법을 쓸 때
    mpCut: v => `마법에 드는 마나 −${v}%`,
    extra: v => `쏘는 마법의 탄이 ${v}개 늘어요`,
    wide: v => `퍼지는 마법과 장판의 넓이 +${v}%`,
    reset: v => `마법을 쓸 때 ${v}% 확률로 바로 다시 쓸 수 있어요`,
    castOrb: (v, o) => `공격 마법을 쓰면 적을 쫓는 구슬 ${o.n}개가 함께 나가요 (${v}% 피해)`,
    castHeal: v => `마법을 쓸 때마다 체력을 ${v}% 회복해요`,
    castSh: (v, o) => `마법을 쓰면 최대 체력 ${v}%의 보호막이 생겨요 (${o.cd}초마다)`,
    dashBoom: v => `돌진 마법이 끝나는 곳에서 폭발해 ${v}% 피해를 줘요`,
    // 맞을 때
    thorn: v => `맞으면 공격한 적에게 받은 피해의 ${v}%를 되돌려요`,
    hurtNova: (v, o) => `맞을 때 ${o.p}% 확률로 얼음이 터져 둘레 적에게 ${v}% 피해를 주고 느리게 해요`,
    manaSh: v => `받는 피해의 ${v}%를 마나로 대신 막아요`,
    block: v => `${v}% 확률로 공격을 완전히 막아요`,
    // 시간마다
    orbit: (v, o) => `별 ${o.n}개가 몸을 돌며 닿는 적에게 ${v}% 피해를 줘요`,
    pulse: (v, o) => `${o.sec}초마다 저절로 ${EL[o.el]} 기운이 터져 둘레에 ${v}% 피해를 줘요`,
    spirit: (v, o) => `${o.name} 넋 ${o.n}마리가 따라다니며 적을 쏴요 (${v}% 피해)`,
    aura: v => `둘레 적이 느려지고 1초마다 ${v}% 피해를 받아요`,
    // 직업·스승의 힘 (패시브) 에서만 쓰는 것
    guard: v => `받는 피해 −${v}%`,
    petGuard: v => `펫과 함께 있으면 받는 피해 −${v}%`,
    mpReg: v => `마나 회복 +${v}%`,
    cdCut: v => `마법 재사용 시간 −${v}%`,
    critUp: v => `치명타 확률 +${v}%`,
    same: (v, o) => `같은 적을 계속 때리면 피해가 ${v}%씩, 최대 +${v * o.top}%`,
    line: v => `일직선 마법과 돌진 마법 피해 +${v}%`,
    ring: v => `서로 다른 속성 마법을 세 번 이어 쓰면 다음 공격 마법 피해 +${v}%`,
    weak: v => `약점 속성으로 맞히면 피해가 ${v}% 더 커져요`,
    half: v => `체력이 50% 이상이면 주는 피해 +${v}%`,
    under: v => `체력이 50% 아래면 주는 피해 +${v}%`,
    killDmg: (v, o) => `적을 잡으면 ${o.sec}초 동안 주는 피해 +${v}%`,
    back: (v, o) => `적에게서 물러나면 ${o.sec}초 동안 주는 피해 +${v}%`,
    rest: v => `제자리에 서 있으면 1초마다 체력을 ${v}% 회복해요`
  };

  /* ---------------- 목록: [id, 부위, 단계(0~9), 정예, 이름, 직업, 효과, 설명, 빛 색] ---------------- */
  const LIST = [
    // 공용 · 지역마다 2개
    ['uq01', 'rg', 0, 0, '도토리 부적', '', [['rest', 1.5]], '다람쥐가 겨우내 아껴 둔 도토리를 엮은 부적.', '#B8E060'],
    ['uq02', 'bt', 0, 1, '바람개비 짚신', '', [['killSpd', 20, { sec: 3 }]], '달릴수록 바람개비가 신나게 도는 짚신.', '#7FE8C0'],
    ['uq03', 'hm', 1, 0, '청동 방울 투구', '', [['pulse', 80, { sec: 5, el: 'light' }]], '고조선 제사장의 방울 소리가 울리는 투구.', '#FFD870'],
    ['uq04', 'sw', 1, 1, '비파형 동검', '', [['wave', 90, { n: 3 }]], '악기 비파를 닮은 청동기 시대의 검.', '#6FE0B0'],
    ['uq05', 'ar', 2, 0, '장승 껍질 갑옷', '', [['thorn', 40]], '마을 어귀를 지키던 장승의 나무껍질 갑옷.', '#A0E050'],
    ['uq06', 'rg', 2, 1, '솟대 반지', '', [['far', 14]], '먼 하늘을 바라보는 솟대의 새가 앉은 반지.', '#FF9AC8'],
    ['uq07', 'hm', 3, 0, '보름달 투구', '', [['full', 14]], '가득 찬 보름달처럼 기운이 넘칠 때 빛나는 투구.', '#FFF0A0'],
    ['uq08', 'bt', 3, 1, '나그네의 미투리', '', [['move', 12]], '팔도를 걸어 다닌 나그네의 튼튼한 신.', '#80C8FF'],
    ['uq09', 'ar', 4, 0, '거북 등딱지 갑옷', '', [['block', 12]], '거북 등처럼 단단하게 굽은 갑옷.', '#50E0A0'],
    ['uq10', 'st', 4, 1, '별자리 지팡이', '', [['orbit', 45, { n: 3 }]], '첨성대에서 별을 헤아리던 학자의 지팡이.', '#8FB8FF'],
    ['uq11', 'rg', 5, 0, '고드름 반지', '', [['freeze', 10]], '한여름에도 녹지 않는 고드름을 깎은 반지.', '#A0F0FF'],
    ['uq12', 'hm', 5, 1, '얼음꽃 관', '', [['hurtNova', 150, { p: 20 }]], '손대면 얼음꽃이 피어나는 관.', '#60C0FF'],
    ['uq13', 'bt', 6, 0, '서릿발 나막신', '', [['aura', 25]], '걸음마다 서리가 내려앉는 나막신.', '#C0A0FF'],
    ['uq14', 'rg', 6, 1, '도깨비 주머니 반지', '', [['luck', 15]], '두드리면 금이 나온다는 도깨비의 반지.', '#FFD040'],
    ['uq15', 'ar', 7, 0, '학의 깃옷', '', [['manaSh', 25]], '흰 학의 깃털로 지은 가벼운 옷.', '#C8F0FF'],
    ['uq16', 'hm', 7, 1, '삼족오 깃관', '', [['killCd', 0.7]], '해 속에 산다는 세 발 까마귀의 깃을 꽂은 관.', '#FF7A40'],
    ['uq17', 'rg', 8, 0, '불씨 반지', '', [['killBoom', 110]], '꺼지지 않는 아궁이 불씨를 담은 반지.', '#FF8A30'],
    ['uq18', 'bt', 8, 1, '축지 신발', '', [['spd2dmg', 0.4]], '땅을 접어 달린다는 축지법의 신발.', '#FF5A8A'],
    // 공용 · Lv.100
    ['uq19', 'rg', 9, 1, '단군의 청동 거울', '', [['boss', 18]], '잔무늬 거울에 비친 빛이 큰 적의 약점을 드러내요.', '#FFE070'],
    ['uq20', 'sw', 9, 1, '달빛 은장도', '', [['first', 1], ['exec', 20]], '달빛을 머금은 은빛 칼. 시작과 끝을 노려요.', '#C8D8FF'],
    ['uq21', 'st', 9, 1, '혼천의 지팡이', '', [['castOrb', 45, { n: 2 }]], '하늘의 움직임을 재던 혼천의가 도는 지팡이.', '#70D8FF'],
    ['uq22', 'ar', 9, 1, '가야 철갑', '', [['glass', 28, { take: 18 }]], '지키기보다 먼저 부수는 용사의 철갑.', '#FF5040'],
    ['uq23', 'hm', 9, 1, '신라 금관', '', [['combo', 1.5, { max: 14 }]], '나뭇가지와 사슴뿔을 닮은 눈부신 금관.', '#FFD040'],
    ['uq24', 'bt', 9, 1, '천마의 신발', '', [['move', 12], ['killSpd', 25, { sec: 4 }]], '구름 위를 달리는 천마의 힘이 깃든 신발.', '#B0F0FF'],
    // 기사 (1차)
    ['uk01', 'sw', 0, 1, '수련 무사의 목검', '기사', [['basic', 30]], '하루 천 번 휘두른 손때 묻은 목검.', '#FFC070'],
    ['uk02', 'ar', 1, 1, '화랑의 수련복', '기사', [['near', 14]], '물러서지 않는다는 다짐을 새긴 수련복.', '#FF9AB0'],
    ['uk03', 'sw', 2, 1, '산도깨비 방망이 검', '기사', [['leech', 3]], '때릴수록 힘이 솟는 울퉁불퉁한 검.', '#B0F060'],
    ['uk04', 'hm', 3, 1, '개마무사 투구', '기사', [['def2atk', 50]], '말까지 갑옷을 입힌 고구려 기병의 투구.', '#E0B060'],
    ['uk05', 'rg', 4, 1, '씨름꾼의 샅바 고리', '기사', [['mark', 250, { n: 5 }]], '다섯 번 흔들면 누구든 넘어뜨리는 고리.', '#FF6060'],
    ['uk06', 'sw', 5, 1, '서리 언월도', '기사', [['basic', 18], ['freeze', 15]], '반달 모양 날에 서리가 맺힌 큰 칼.', '#80E8FF'],
    ['uk07', 'ar', 6, 1, '가시 수정 갑옷', '기사', [['thorn', 80], ['block', 6]], '때린 쪽이 더 아픈 자수정 가시 갑옷.', '#D070FF'],
    ['uk08', 'bt', 8, 1, '돌격대장의 군화', '기사', [['dashBoom', 200]], '앞장서 달리는 대장의 불붙은 군화.', '#FF7030'],
    // 법사 (1차)
    ['um01', 'st', 0, 1, '서당 붓 지팡이', '법사', [['manaHit', 2]], '글자를 쓰면 마나가 고이는 큰 붓.', '#90A0FF'],
    ['um02', 'hm', 1, 1, '주문 두건', '법사', [['mpCut', 15]], '주문을 짧게 외우는 법이 적힌 두건.', '#FFB0E0'],
    ['um03', 'st', 2, 1, '백년 산삼 지팡이', '법사', [['castHeal', 1.5]], '백 년 묵은 산삼 뿌리가 감긴 지팡이.', '#FF9070'],
    ['um04', 'rg', 3, 1, '옹달샘 반지', '법사', [['mp2mag', 5]], '마르지 않는 옹달샘 물방울을 담은 반지.', '#60C8FF'],
    ['um05', 'ar', 4, 1, '선비의 도포', '법사', [['castSh', 8, { cd: 8 }]], '마법을 욀 때 옷자락이 몸을 감싸 주는 도포.', '#B0D8FF'],
    ['um06', 'st', 5, 1, '눈꽃 부채 지팡이', '법사', [['extra', 1], ['freeze', 6]], '한 번 부치면 눈꽃이 갈라져 날아가요.', '#D0F8FF'],
    ['um07', 'rg', 6, 1, '메아리 반지', '법사', [['reset', 8]], '외운 주문이 메아리로 한 번 더 돌아오는 반지.', '#C080FF'],
    ['um08', 'hm', 8, 1, '용눈 관', '법사', [['spent', 60, { mp: 200 }]], '마나를 삼킬수록 붉게 빛나는 용의 눈.', '#FF4A40'],
    // 검사 (2차 · Lv.100)
    ['us01', 'sw', 9, 1, '쌍룡검', '검사', [['wave', 160, { n: 3 }], ['basic', 25]], '두 마리 용이 새겨진 장수의 검. 세 번째 칼질이 날아가요.', '#40D8FF'],
    ['us02', 'hm', 9, 1, '화랑의 깃투구', '검사', [['combo', 2, { max: 12 }]], '끊이지 않는 칼춤을 위한 투구.', '#FF80B0'],
    ['us03', 'ar', 9, 1, '황산벌 갑옷', '검사', [['low', 5], ['leech', 2]], '물러설 곳 없는 싸움일수록 강해지는 갑옷.', '#FF5050'],
    ['us04', 'bt', 9, 1, '번개 걸음 신', '검사', [['killCd', 1], ['reset', 6]], '벤 자리에 이미 없는 빠른 발.', '#FFF060'],
    ['us05', 'rg', 9, 1, '일섬의 반지', '검사', [['blast', 90]], '치명타가 번쩍이는 순간 주위까지 베어요.', '#E0F0FF'],
    // 창술사
    ['up01', 'sw', 9, 1, '개마 철창검', '창술사', [['reach', 70], ['vuln', 12]], '창날처럼 길게 뻗어 갑옷 틈을 뚫는 무기.', '#90B0FF'],
    ['up02', 'hm', 9, 1, '철기대장의 투구', '창술사', [['charge', 80]], '달려온 힘을 한 번에 꽂는 기병대장의 투구.', '#FFB040'],
    ['up03', 'ar', 9, 1, '살수의 갑옷', '창술사', [['crowd', 5], ['hurtNova', 180, { p: 15 }]], '적이 몰려올수록 거센 강물이 되는 갑옷.', '#40A0FF'],
    ['up04', 'bt', 9, 1, '회오리 장화', '창술사', [['dashBoom', 320], ['killSpd', 20, { sec: 4 }]], '돌진이 끝나는 곳에 회오리가 솟아요.', '#70FFC0'],
    ['up05', 'rg', 9, 1, '관통의 반지', '창술사', [['mark', 350, { n: 4 }]], '같은 곳을 네 번 찌르면 무엇이든 뚫려요.', '#FF7050'],
    // 원소술사
    ['ue01', 'st', 9, 1, '오행 지팡이', '원소술사', [['alt', 6, { max: 5 }]], '물, 불, 나무, 쇠, 흙의 기운이 차례로 도는 지팡이.', '#FF90FF'],
    ['ue02', 'hm', 9, 1, '화통도감 모자', '원소술사', [['fuse', 22]], '섞을수록 강해지는 화약 비법이 적힌 모자.', '#FFA030'],
    ['ue03', 'ar', 9, 1, '불꽃놀이 도포', '원소술사', [['killBoom', 160]], '적이 쓰러질 때마다 밤하늘 불꽃이 터지는 도포.', '#FF60A0'],
    ['ue04', 'bt', 9, 1, '물결 비단신', '원소술사', [['wide', 20]], '마법이 물결처럼 더 넓게 번지는 비단신.', '#50D0FF'],
    ['ue05', 'rg', 9, 1, '천둥 고리', '원소술사', [['chain', 20, { n: 3, k: 70 }], ['cc', 10]], '번개가 적에서 적으로 건너뛰는 고리.', '#FFF040'],
    // 소환술사
    ['uc01', 'st', 9, 1, '백호 방울 지팡이', '소환술사', [['spirit', 60, { n: 2, name: '백호' }]], '방울을 흔들면 흰 호랑이의 넋이 따라와요.', '#F0F4FF'],
    ['uc02', 'hm', 9, 1, '승병의 삿갓투구', '소환술사', [['pet', 18]], '함께 싸우는 이가 있을 때 더 굳센 투구.', '#FFC860'],
    ['uc03', 'ar', 9, 1, '부적 도포', '소환술사', [['orbit', 80, { n: 4 }], ['castSh', 8, { cd: 10 }]], '부적이 몸을 돌며 주인을 지키는 도포.', '#FFE050'],
    ['uc04', 'bt', 9, 1, '구름 짚신', '소환술사', [['pulse', 160, { sec: 4, el: 'thunder' }]], '발밑의 비구름이 저절로 번개를 떨어뜨려요.', '#A0A8FF'],
    ['uc05', 'rg', 9, 1, '혼불 반지', '소환술사', [['killWisp', 90, { n: 3 }]], '쓰러진 적의 기운이 혼불이 되어 날아가요.', '#50FFD0']
  ];
  /* ---------------- 직업·스승마다 늘 켜져 있는 힘 (패시브): 1차 + 2차 + 스승이 모두 더해짐 ---------------- */
  const PASS = {
    기사: [['강철 몸', [['guard', 5]]], ['무기 숙련', [['basic', 30]]]],
    법사: [['마력 순환', [['mpReg', 20]]], ['집중', [['cdCut', 5]]]],
    검사: [['연격', [['same', 1, { top: 10 }]]], ['칼날 감각', [['critUp', 5]]]],
    창술사: [['긴 창', [['reach', 40]]], ['꿰뚫는 힘', [['line', 10]]]],
    원소술사: [['원소 고리', [['ring', 30]]], ['약점 간파', [['weak', 8]]]],
    소환술사: [['동료의 보호', [['petGuard', 5]]], ['깊은 인연', [['pet', 6]]]],
    김유신: [['화랑의 기개', [['half', 8]]]], 계백: [['결사의 각오', [['under', 12]]]],
    광개토대왕: [['정복자', [['killDmg', 8, { sec: 5 }], ['killSpd', 8, { sec: 5 }]]]], 을지문덕: [['유인', [['back', 10, { sec: 3 }]]]],
    최무선: [['화약의 대가', [['fuse', 8]]]], 장영실: [['시간의 장인', [['cdCut', 6]]]],
    사명대사: [['의승의 뜻', [['pet', 8]]]], 곽재우: [['홍의장군', [['petGuard', 8]]]]
  };
  const passTxt = j => (PASS[j] || []).map(([n, fx]) => ({ n, t: fx.map(([k, v, o]) => FX[k](v, o || {})).join(' · ') }));
  const SID = { sw: ['weapon', 'sword'], st: ['weapon', 'staff'], hm: ['helmet'], ar: ['armor'], bt: ['boots'], rg: ['ring'] };
  LIST.forEach(([id, s, t, rare, name, job, fx, desc, col]) => {
    const B = ITEMS[s + (t + 1) + (rare && t < 9 ? 'r' : '')], [slot, look] = SID[s], st = {};
    Object.keys(B.st).forEach(k => { st[k] = k === 'spd' ? B.st[k] : Math.round(B.st[k] * (t < 9 ? 1.08 : 1)); });   // 능력치는 같은 단계와 비슷하게 · 차이는 고유 효과로
    ITEMS[id] = Object.assign({ id, slot, name, tier: t, rare: !!rare, legend: t === 9, req: B.req, st, price: Math.round(B.price * 1.5), uq: fx, job: job || '', desc, uqCol: col }, look ? { look } : {});
  });
  const jobOk = (it, s) => !it || !it.job || s.job === it.job || s.job2 === it.job;
  const fxTxt = it => (it.uq || []).map(([k, v, o]) => FX[k](v, o || {}));

  /* 떨어질 장비 고르기: 같은 단계 장비 가운데 일부가 고유 장비 (내 직업 전용은 두 배로 잘 나옴 · 다른 직업 것은 안 나옴) */
  const RATE = { mob: 0.12, boss: 0.25, legend: 0.45 };
  function pickBase(t, rare, boss, s, rnd) {
    rnd = rnd || Math.random;
    if (rnd() < (t >= 9 ? RATE.legend : boss ? RATE.boss : RATE.mob)) {
      const L = []; LIST.forEach(r => { const it = ITEMS[r[0]]; if (it.tier === t && (t >= 9 || it.rare === !!rare) && jobOk(it, s)) { L.push(it.id); if (it.job) L.push(it.id); } });
      if (L.length) return L[Math.floor(rnd() * L.length)];
    }
    const ids = D.GEAR_BASE.filter(id => { const it = ITEMS[id]; return it.tier === t && (t >= 9 || it.rare === !!rare); });
    return ids.length ? ids[Math.floor(rnd() * ids.length)] : null;
  }

  /* 입은 장비의 고유 효과 모으기 → { 열쇠: { v, ...덧붙임 } } */
  function collect(s) {
    const U = {}, add = ([k, v, o]) => { if (U[k]) U[k].v += v; else U[k] = Object.assign({}, o, { v }); };
    Object.values(s.eq || {}).forEach(id => { const it = ITEMS[id]; if (it && it.uq && jobOk(it, s)) it.uq.forEach(add); });
    [s.job, s.job2, s.job3].forEach(j => (PASS[j] || []).forEach(p => p[1].forEach(add)));
    return Object.keys(U).length ? U : null;
  }
  function applyStat(st) {   // 능력치 바꾸기 (stats() 끝에서)
    const U = st.uq; if (!U) return;
    const a = (U.hp2atk ? st.hp * U.hp2atk.v / 100 : 0) + (U.def2atk ? st.def * U.def2atk.v / 100 : 0);
    if (a) st.atk = Math.round(st.atk + a);
    if (U.critUp) st.crit += U.critUp.v; if (U.mpReg) st.mpRegen += U.mpReg.v; if (U.cdCut) st.setCdCut += U.cdCut.v;
    if (U.mp2mag) st.mag = Math.round(st.mag + st.mp * U.mp2mag.v / 100);
  }

  /* ---------------- 싸움 효과 ---------------- */
  // X = game.js 가 넘기는 것: G(게임 상태) · S() · ST() · hitMon · mDist · float · Fx · W
  function engine(X) {
    const { G, hitMon, mDist, float, Fx } = X;
    let R = {};   // 지금 쌓인 것 (맵을 옮겨도 이어짐)
    const inDuel = () => !!(G.duel && G.duel.st !== 'end');
    const U = () => { const st = X.ST(); return st && st.uq && !inDuel() ? st.uq : null; };
    const pow = v => Math.max(X.ST().atk, X.ST().mag) * v / 100;
    const live = () => G.mons.filter(m => !m.dead && !m.pvp && !m.hidden);
    const later = (f, ms) => { const mp = G.map; setTimeout(() => { if (G.map === mp && !G.dead && !inDuel()) f(); }, ms || 0); };   // 맞은 적의 처리가 끝난 뒤에 때림
    const boom = (x, y, r, v, el, skip) => { Fx.nova(x, y, r, [el]); live().forEach(m => { if (m !== skip && mDist(m, x, y) < r) hitMon(m, pow(v), [el], { uq: true, noStun: true }); }); };
    const orb = (x, y, v, el, ang) => {   // 적을 쫓는 구슬
      G.shots.push({ x, y, vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260, life: 2, dmg: pow(v), els: [el], hit: new Set(), r: 8, mine: true, uq: true, color: '#FFFFFF', color2: '#FFFFFF',
        upd: (s, dt) => { let b = null, bd = 380; live().forEach(m => { const d = mDist(m, s.x, s.y); if (d < bd) { bd = d; b = m; } }); if (!b) return;
          const ta = Math.atan2(b.y - b.spr.h / 2 - s.y, b.x - s.x), ca = Math.atan2(s.vy, s.vx); let da = ta - ca; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const na = ca + Math.max(-7 * dt, Math.min(7 * dt, da)), sp = 340; s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; } });
    };
    const heal = (v, show) => { const S = X.S(), ST = X.ST(); if (G.dead || S.hp <= 0 || S.hp >= ST.hp) return; v = Math.max(1, Math.round(v)); S.hp = Math.min(ST.hp, S.hp + v); if (show) G.texts.push({ x: G.px, y: G.py - 70, text: '+' + v, color: '#7DFFC4', t: 0 }); };
    const slow = (m, t) => { if (!m.def.noCC && !m.def.noFx) m.slow = Math.max(m.slow || 0, m.boss ? t / 2 : t); };

    return {
      reset: () => { R = {}; },
      state: () => R,
      // 주는 피해 +% (hitMon 의 더하기 칸)
      pct(m, els, opt) {
        const u = U(); if (!u || opt.uq || opt.refl) return m.uqVul > 0 && u && u.vuln ? u.vuln.v : 0;
        const S = X.S(), ST = X.ST(), hp = S.hp / ST.hp, d = mDist(m, G.px, G.py - 24), bas = !(els && els.length); let p = 0;
        if (u.glass) p += u.glass.v;
        if (u.spd2dmg) p += (ST.spd || 0) * u.spd2dmg.v;
        if (u.full && hp >= 0.8) p += u.full.v;
        if (u.low) p += Math.floor((1 - hp) * 10 + 1e-6) * u.low.v;
        if (u.exec && m.hp < m.max * 0.3) p += u.exec.v;
        if (u.boss && m.boss) p += u.boss.v;
        if (u.far && d > 170) p += u.far.v;
        if (u.near && d < 110) p += u.near.v;
        if (u.stand && R.still >= 1) p += u.stand.v;
        if (u.move && !(R.still > 0.15)) p += u.move.v;
        if (u.cc && (m.burn || m.slow > 0 || m.stun > 0)) p += u.cc.v;
        if (u.basic && bas) p += u.basic.v;
        if (u.fuse && els && els.fu) p += u.fuse.v;
        if (u.pet && S.petOn) p += u.pet.v;
        if (u.crowd) p += Math.min(5, live().filter(q => mDist(q, G.px, G.py - 24) < 200).length) * u.crowd.v;
        if (u.combo) p += (R.combo || 0) * u.combo.v;
        if (u.alt) p += (R.alt || 0) * u.alt.v;
        if (u.charge && R.run > 0) { if (!R.runT) R.runT = 0.12; p += Math.min(1, R.run / 420) * u.charge.v; }   // 같은 순간에 맞은 적은 모두 강하게
        if (u.vuln && m.uqVul > 0) p += u.vuln.v;
        if (u.same && R.same === m) p += Math.min(u.same.top, R.sameN || 0) * u.same.v;
        if (u.half && hp >= 0.5) p += u.half.v;
        if (u.under && hp < 0.5) p += u.under.v;
        if (u.killDmg && R.kdT > 0) p += u.killDmg.v;
        if (u.back && R.backT > 0) p += u.back.v;
        return p;
      },
      weak: () => { const u = U(); return u && u.weak ? 1 + u.weak.v / 100 : 1; },
      mustCrit: m => { const u = U(); return !!(u && u.first && m.hp >= m.max * 0.9); },
      // 맞힌 뒤
      hit(m, dmg, crit, els, opt) {
        const u = U(); if (!u || opt.uq || opt.refl) return;
        const S = X.S(), ST = X.ST(), x = m.x, y = m.y - m.spr.h / 2;
        if (u.combo) { R.combo = Math.min(u.combo.max, (R.combo || 0) + 1); R.comboT = 3; }
        if (u.same) { if (R.same === m) R.sameN = (R.sameN || 0) + 1; else { R.same = m; R.sameN = 1; } }
        if (u.leech) heal(Math.min(ST.hp * 0.02, dmg * u.leech.v / 100));
        if (u.manaHit) S.mp = Math.min(ST.mp, S.mp + u.manaHit.v);
        if (u.vuln) m.uqVul = 4;
        if (u.freeze && Math.random() < u.freeze.v / 100) { slow(m, 2.5); if (!m.boss && !m.def.noCC && !m.def.noFx) m.stun = Math.max(m.stun || 0, 1); Fx.burst(x, y, 12, Fx.pal('water')); }
        if (u.chain && Math.random() < u.chain.v / 100) later(() => { let n = 0; live().filter(q => q !== m && Math.hypot(q.x - x, q.y - m.y) < 220).slice(0, u.chain.n).forEach(q => { n++; const a = Math.atan2(q.y - q.spr.h / 2 - y, q.x - x); Fx.beam(x, y, Math.cos(a), Math.sin(a), Math.hypot(q.x - x, q.y - q.spr.h / 2 - y), 10, ['thunder']); hitMon(q, pow(u.chain.k), ['thunder'], { uq: true, noStun: true }); }); });
        if (u.blast && crit && !(R.blastT > 0)) { R.blastT = 0.25; later(() => boom(x, y, 100, u.blast.v, 'light', m), 60); }
        if (u.mark) { m.uqMk = (m.uqMk || 0) + 1; if (m.uqMk >= u.mark.n) { m.uqMk = 0; later(() => { if (m.dead) return; float(x, y - 40, '표식 폭발!', '#FFB040'); Fx.nova(x, y, 60, ['fire']); hitMon(m, pow(u.mark.v), [], { uq: true }); }, 60); } }
      },
      // 잡은 뒤 (gold = 이번에 얻은 골드 → 더 줄 골드를 돌려줌)
      kill(m, gold) {
        const u = U(); if (!u || m.dummy) return 0; const x = m.x, y = m.y - m.spr.h / 2; let more = 0;
        if (u.killBoom && !m.uqBoomed) { m.uqBoomed = true; if (!(R.boomN > 5)) { R.boomN = (R.boomN || 0) + 1; later(() => boom(x, y, 115, u.killBoom.v, 'fire', m), 90); } }   // 한꺼번에 여섯 번까지
        if (u.killCd) Object.keys(G.cds).forEach(k => { if (G.cds[k] > 0) G.cds[k] = Math.max(0, G.cds[k] - u.killCd.v); });
        if (u.killSpd) R.spdT = u.killSpd.sec; if (u.killDmg) R.kdT = u.killDmg.sec;
        if (u.killWisp) later(() => { for (let i = 0; i < u.killWisp.n; i++) orb(x, y, u.killWisp.v, 'dark', i * 2.1 + 0.4); }, 60);
        if (u.luck && gold > 0 && Math.random() < u.luck.v / 100) { more = gold * 2; float(x, y - 60, '도깨비 금덩이!', '#FFD23F'); }
        return more;
      },
      // 마법: 드는 마나 · 바뀐 숫자 · 피해 배수 · 쓴 뒤
      mp: sk => { const u = U(); return u && u.mpCut ? Math.round(sk.mp * (1 - u.mpCut.v / 100)) : sk.mp; },
      skill(sk) {
        const u = U(); if (!u) return sk; let q = sk;
        if (u.extra && sk.kind === 'bolt') q = Object.assign({}, q, { count: (sk.count || 1) + u.extra.v });
        if (u.wide && ['nova', 'pool', 'rain'].includes(sk.kind)) q = Object.assign({}, q, { radius: Math.round((sk.radius || (sk.kind === 'nova' ? 120 : sk.kind === 'rain' ? 60 : 90)) * (1 + u.wide.v / 100)) });
        return q;
      },
      castMul(sk) {
        const u = U(); if (!u || sk.kind === 'heal' || sk.kind === 'shield') return 1; let k = 1;
        if (u.spent && R.spentOn) { R.spentOn = false; k += u.spent.v / 100; float(G.px, G.py - 96, '용의 눈!', '#FF7A60'); }
        if (u.line && (sk.kind === 'beam' || sk.kind === 'dash')) k *= 1 + u.line.v / 100;
        if (u.ring && R.ringOn) { R.ringOn = false; k *= 1 + u.ring.v / 100; float(G.px, G.py - 104, '원소 고리!', '#FFC0F0'); }
        return k;
      },
      cast(sk, id, used) {
        const u = U(); if (!u) return; const ST = X.ST(), atk = sk.kind !== 'heal' && sk.kind !== 'shield';
        if (u.alt && atk) { const e = sk.els.join(); R.alt = R.altE && R.altE !== e ? Math.min(u.alt.max, (R.alt || 0) + 1) : 0; R.altE = e; R.altT = 8; }
        if (u.ring && atk) { const e = sk.els.join(), L = R.ring || (R.ring = []); if (L.includes(e)) L.length = 0; L.push(e); if (L.length >= 3) { L.length = 0; R.ringOn = true; } }
        if (u.spent) { R.spent = (R.spent || 0) + used; if (R.spent >= u.spent.mp) { R.spent %= u.spent.mp; R.spentOn = true; } }
        if (u.reset && Math.random() < u.reset.v / 100) { G.cds[id] = Math.min(G.cds[id], 0.3); float(G.px, G.py - 88, '메아리!', '#D8A0FF'); }
        if (u.castHeal) heal(ST.hp * u.castHeal.v / 100, true);
        if (u.castSh && !(R.shCd > 0)) { R.shCd = u.castSh.cd; R.sh = Math.round(ST.hp * u.castSh.v / 100); R.shMax = R.sh; }
        if (u.castOrb && atk) later(() => { for (let i = 0; i < u.castOrb.n; i++) orb(G.px, G.py - 40, u.castOrb.v, 'light', -Math.PI / 2 + (i - (u.castOrb.n - 1) / 2) * 1.6); }, 120);
        if (u.dashBoom && sk.kind === 'dash') later(() => boom(G.px, G.py - 22, 130, u.dashBoom.v, 'wind'), 320);
      },
      reach: () => { const u = U(); return u && u.reach ? 1 + u.reach.v / 100 : 1; },
      basic(dx, dy) {   // 기본 공격을 휘두른 뒤
        const u = U(); if (!u || !u.wave) return; R.swing = (R.swing || 0) + 1; if (R.swing < u.wave.n) return; R.swing = 0;
        G.shots.push({ x: G.px, y: G.py - 24, vx: dx * 460, vy: dy * 460, life: 0.7, dmg: pow(u.wave.v), els: ['wind'], pierce: true, hit: new Set(), r: 16, mine: true, uq: true, color: '#FFFFFF', color2: '#FFFFFF' });
      },
      // 받는 피해: 배수 → 막기·마나·보호막 → 맞은 뒤
      take: src => { const u = U(); return !u || (src && src.pvp) ? 1 : (u.glass ? 1 + u.glass.take / 100 : 1) * (1 - (u.guard ? u.guard.v : 0) / 100) * (1 - (u.petGuard && X.S().petOn ? u.petGuard.v : 0) / 100); },
      absorb(dmg, src) {
        const u = U(); if (!u || (src && src.pvp) || dmg <= 0) return dmg; const S = X.S();
        if (u.block && Math.random() < u.block.v / 100) { G.texts.push({ x: G.px, y: G.py - 84, text: '막기!', color: '#7FF5E6', t: 0 }); return 0; }
        if (u.manaSh) { const a = Math.min(S.mp, Math.round(dmg * u.manaSh.v / 100)); S.mp -= a; dmg -= a; }
        if (R.sh > 0) { const a = Math.min(R.sh, dmg); R.sh -= a; dmg -= a; }
        return Math.max(0, Math.round(dmg));
      },
      hurt(dmg, src) {
        const u = U(); if (!u || (src && src.pvp)) return; const m = src && (src.src || src);
        if (u.thorn && m && m.def && !m.dead && m.hp > 0) later(() => { if (!m.dead && G.mons.includes(m)) hitMon(m, dmg * u.thorn.v / 100, [], { uq: true }); });
        if (u.hurtNova && Math.random() < u.hurtNova.p / 100) later(() => { boom(G.px, G.py - 24, 130, u.hurtNova.v, 'water'); live().forEach(q => { if (mDist(q, G.px, G.py - 24) < 130) slow(q, 2.5); }); });
      },
      speed: () => { const u = U(); return u && u.killSpd && R.spdT > 0 ? u.killSpd.v : 0; },
      tick(dt) {
        const u = U(); if (!u) { if (R.on) R = {}; return; } R.on = true;
        const S = X.S(), ST = X.ST(), mv = R.x == null ? 0 : Math.hypot(G.px - R.x, G.py - R.y); R.x = G.px; R.y = G.py;
        R.still = mv < 0.5 ? (R.still || 0) + dt : 0;
        ['blastT', 'spdT', 'shCd', 'kdT', 'backT'].forEach(k => { if (R[k] > 0) R[k] -= dt; });
        if (R.comboT > 0 && (R.comboT -= dt) <= 0) R.combo = 0;
        if (R.altT > 0 && (R.altT -= dt) <= 0) { R.alt = 0; R.altE = ''; }
        if (R.boomN > 0 && (R.boomR = (R.boomR || 0) + dt) > 1) { R.boomR = 0; R.boomN = 0; }
        if (u.charge) { if (mv < 60) R.run = Math.min(420, (R.run || 0) + mv); if (R.runT > 0 && (R.runT -= dt) <= 0) { R.runT = 0; R.run = 0; } }
        if (u.vuln) G.mons.forEach(m => { if (m.uqVul > 0) m.uqVul -= dt; });
        if (u.back) { let n = 1e9; live().forEach(m => { n = Math.min(n, mDist(m, G.px, G.py - 24)); }); if (n < 320 && R.near < 320 && mv > 0 && mv < 60) { R.away = n > R.near ? (R.away || 0) + mv : 0; if (R.away > 60) { R.away = 0; R.backT = u.back.sec; } } R.near = n; }   // 60 넘게 물러남
        if (G.dead || G.ptDown) return;
        if (u.rest && R.still > 1 && (R.restT = (R.restT || 0) + dt) >= 1) { R.restT = 0; heal(ST.hp * u.rest.v / 100, true); }
        const field = G.map && (G.map.M.kind === 'field' || G.map.M.train) && !G.room; if (!field) return;
        if (u.pulse && (R.pulT = (R.pulT || 0) + dt) >= u.pulse.sec) { if (live().some(m => mDist(m, G.px, G.py - 24) < 150)) { R.pulT = 0; boom(G.px, G.py - 24, 150, u.pulse.v, u.pulse.el); } else R.pulT = u.pulse.sec; }
        if (u.aura && (R.auT = (R.auT || 0) + dt) >= 1) { R.auT = 0; live().forEach(m => { if (mDist(m, G.px, G.py - 24) < 120) { slow(m, 1.2); hitMon(m, pow(u.aura.v), ['water'], { uq: true }); } }); }
        if (u.orbit) { R.ang = (R.ang || 0) + dt * 3; if ((R.orT = (R.orT || 0) + dt) >= 0.12) { R.orT = 0; const now = performance.now(); live().forEach(m => { if (now - (m.uqOrb || 0) < 700) return; for (let i = 0; i < u.orbit.n; i++) { const p = orbAt(u, i); if (mDist(m, p.x, p.y) < 16) { m.uqOrb = now; hitMon(m, pow(u.orbit.v), ['light'], { uq: true, noStun: true }); break; } } }); } }
        if (u.spirit && (R.spT = (R.spT || 0) + dt) >= 1.6) { if (live().some(m => mDist(m, G.px, G.py - 24) < 340)) { R.spT = 0; for (let i = 0; i < u.spirit.n; i++) { const p = sprAt(i, performance.now()); let b = null, bd = 1e9; live().forEach(m => { const d = mDist(m, p.x, p.y); if (d < bd) { bd = d; b = m; } }); if (b) orb(p.x, p.y, u.spirit.v, 'light', Math.atan2(b.y - b.spr.h / 2 - p.y, b.x - p.x)); } } }
      },
      draw(c, now) {
        const u = U(); if (!u || G.dead || G.room) return;
        if (u.orbit) for (let i = 0; i < u.orbit.n; i++) { const p = orbAt(u, i); star(c, p.x, p.y, 9, now / 300 + i); }
        if (u.spirit) for (let i = 0; i < u.spirit.n; i++) { const p = sprAt(i, now); tiger(c, p.x, p.y, p.x < G.px ? 1 : -1); }
        if (R.sh > 0) { c.save(); c.globalAlpha = 0.35 + 0.3 * R.sh / R.shMax; c.strokeStyle = '#8FE8FF'; c.lineWidth = 3; c.beginPath(); c.ellipse(G.px, G.py - 28, 30, 40, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
      }
    };
    function orbAt(u, i) { const a = (R.ang || 0) + i * Math.PI * 2 / u.orbit.n; return { x: G.px + Math.cos(a) * 74, y: G.py - 26 + Math.sin(a) * 50 }; }
    function sprAt(i, now) { const s = i % 2 ? 1 : -1; return { x: G.px + s * (46 + 6 * Math.sin(now / 700 + i)), y: G.py - 46 + 7 * Math.sin(now / 420 + i * 2) }; }
    function star(c, x, y, r, a) {
      c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y, r * 2.6, '#FFD86A', 0.7); c.restore();
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#FFF6C2'; c.strokeStyle = '#C07A10'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.45 : r, t = i * Math.PI / 5; c[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q); } c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    function tiger(c, x, y, f) {   // 작은 백호 넋 (얼굴)
      c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y, 26, '#9AD8FF', 0.6); c.restore();
      c.save(); c.translate(x, y); c.scale(f, 1); c.globalAlpha = 0.94; c.lineWidth = 1.5; c.strokeStyle = '#1D2340';
      c.fillStyle = '#F4F8FF'; c.beginPath(); c.moveTo(-3, 6); c.quadraticCurveTo(-20, 6, -24, 14); c.quadraticCurveTo(-14, 16, 0, 10); c.fill();
      [-7, 7].forEach(q => { c.beginPath(); c.arc(q, -8, 4.5, 0, 7); c.fill(); c.stroke(); });
      c.beginPath(); c.ellipse(0, 0, 12, 10.5, 0, 0, 7); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(0, -10); c.lineTo(0, -5); c.moveTo(-4, -9); c.lineTo(-3, -5); c.moveTo(4, -9); c.lineTo(3, -5); c.moveTo(-12, 1); c.lineTo(-8, 1); c.moveTo(12, 1); c.lineTo(8, 1); c.stroke();
      c.fillStyle = '#2A8AF0'; c.beginPath(); c.arc(-4.5, -1, 2, 0, 7); c.arc(4.5, -1, 2, 0, 7); c.fill(); c.fillStyle = '#FF8AA0'; c.beginPath(); c.arc(0, 3.5, 1.7, 0, 7); c.fill(); c.restore();
    }
  }

  D.LEG_KIND.uq = { name: '고유', color: '#FF86E0' };
  D.UNIQ = LIST.map(r => r[0]);
  window.GoRPGUniq = { LIST, PASS, passTxt, FX, RATE, jobOk, fxTxt, pickBase, collect, applyStat, engine };
})();
