/* 시즌 2 「고유 장비」 108개 (12/23 60개 + 12/24 48개) (선생님 12/23: 공용·직업 전용 아이템을 다양한 성능으로 · 착용 레벨은 지금 장비와 같은 규칙)
 *  목록 = LIST 한 줄에 하나 · 효과 = fx [[열쇠, 숫자, 덧붙임]] · 설명 글은 FX 표가 저절로 만듦 (숫자만 고치면 글도 바뀜)
 *  여섯째 값(예전 직업)은 이제 쓰지 않음 — 선생님 12/27 17:32: 직업 조건을 없애고 누구나 입음
 *  효과는 몬스터에게만. 능력치 바꾸기(always)만 대전에도 들어감
 *  효과로 생긴 추가 피해는 { uq: true } 로 때려서 다른 효과를 다시 부르지 않음 (끝없이 되풀이되지 않게) */
(function () {
  'use strict';
  const WP_K = w => window.GoRPGWeapon.kind(w);
  const D = window.GoRPGData, ITEMS = D.ITEMS;
  const EL = { fire: '불', water: '물', wind: '바람', earth: '땅', thunder: '번개', light: '빛', dark: '어둠' };
  const pc = v => Math.round(v * 100);

  /* ---------------- 효과 설명 (v = 숫자, o = 덧붙임) ---------------- */
  const FX = {
    // 능력치 바꾸기 (대전에도)
    hp2atk: v => `최대 체력의 ${v}%만큼 공격력이 올라가요`,
    mp2mag: v => `최대 마나의 ${v}%만큼 마력이 올라가요 (물리 무기를 들면 공격력)`,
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
    fuse: v => `융합 스킬 피해 +${v}%`,
    pet: v => `펫과 함께 있으면 주는 피해 +${v}%`,
    crowd: v => `둘레 적 1마리마다 주는 피해 +${v}% (5마리까지)`,
    combo: (v, o) => `맞힐 때마다 주는 피해 +${v}% (${o.max}번까지 쌓이고 3초 동안 못 맞히면 사라져요)`,
    alt: (v, o) => `다른 속성 스킬을 이어서 쓸 때마다 주는 피해 +${v}% (${o.max}번까지, 같은 속성을 쓰면 처음부터)`,
    spent: (v, o) => `마나를 ${o.mp} 쓸 때마다 다음 공격 스킬 피해 +${v}%`,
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
    killCd: v => `적을 잡으면 모든 스킬 재사용 시간이 ${v}초 줄어요`,
    killSpd: (v, o) => `적을 잡으면 ${o.sec}초 동안 이동 속도 +${v}%`,
    killWisp: (v, o) => `적을 잡으면 혼불 ${o.n}개가 다른 적을 쫓아가요 (${v}% 피해)`,
    luck: v => `적을 잡으면 ${v}% 확률로 골드를 3배로 얻어요`,
    // 마법을 쓸 때
    mpCut: v => `스킬에 드는 마나 −${v}%`,
    extra: v => `쏘는 마법의 탄이 ${v}개 늘어요`,
    wide: v => `퍼지는 스킬과 장판의 넓이 +${v}%`,
    reset: v => `스킬을 쓸 때 ${v}% 확률로 바로 다시 쓸 수 있어요`,
    castOrb: (v, o) => `공격 스킬을 쓰면 적을 쫓는 구슬 ${o.n}개가 함께 나가요 (${v}% 피해)`,
    castHeal: v => `스킬을 쓸 때마다 체력을 ${v}% 회복해요`,
    castSh: (v, o) => `스킬을 쓰면 최대 체력 ${v}%의 보호막이 생겨요 (${o.cd}초마다)`,
    dashBoom: v => `돌진 스킬이 끝나는 곳에서 폭발해 ${v}% 피해를 줘요`,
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
    // 두 번째 묶음
    exp: v => `경험치를 ${v}% 더 얻어요`,
    killHeal: v => `적을 잡으면 체력을 ${v}% 회복해요`,
    moveHeal: v => `움직이는 동안 1초마다 체력을 ${v}% 회복해요`,
    dice: v => `10초마다 주사위를 굴려 나온 눈 1마다 주는 피해 +${v}%`,
    twin: (v, o) => `맞힐 때 ${o.p}% 확률로 한 번 더 때려요 (${v}% 피해)`,
    fate: (v, o) => `주는 피해가 때릴 때마다 −${o.lo}%에서 +${v}% 사이로 바뀌어요`,
    delay: v => `받는 피해의 ${v}%를 4초 동안 나누어 받아요 (나누어 받는 피해로는 쓰러지지 않아요)`,
    alone: v => `곁에 다른 적이 없는 적에게 주는 피해 +${v}%`,
    sway: v => `4초마다 번갈아 주는 피해 +${v}%, 이동 속도 +${v}%`,
    stepOrb: (v, o) => `싸움터에서 걸어 다니면 적을 쫓는 불빛 ${o.n}개가 나가요 (${v}% 피해)`,
    rage: (v, o) => `맞을 때마다 6초 동안 주는 피해 +${v}% (${o.max}번까지 쌓여요)`,
    poison: (v, o) => `맞은 적은 4초 동안 1초마다 ${v}% 독 피해를 받아요 (${o.n}겹까지)`,
    potSh: v => `체력 물약을 마시면 최대 체력 ${v}%의 보호막이 생겨요 (5초마다)`,
    trail: v => `지나간 자리에 불길이 남아 1초마다 ${v}% 피해를 줘요`,
    skyfall: (v, o) => `맞힐 때 ${o.p}% 확률로 별이 떨어져 둘레에 ${v}% 피해를 줘요`,
    cull: v => `체력이 ${v}% 아래로 떨어진 적은 바로 쓰러져요 (보스는 빼고)`,
    undying: (v, o) => `쓰러질 공격을 한 번 버티고 체력을 ${v}%까지 채워요 (${o.cd}초마다)`,
    giant: v => `체력이 70% 넘게 남은 적에게 주는 피해 +${v}%`,
    streak: (v, o) => `${o.sec}초 안에 적 ${o.n}마리를 잡으면 ${o.sec}초 동안 주는 피해 +${v}%`,
    burnPop: v => `불타는 적을 맞히면 불길이 터져 둘레에 ${v}% 피해를 줘요 (1초마다)`,
    knock: v => `맞힐 때 ${v}% 확률로 적을 멀리 밀쳐내요 (보스는 빼고)`,
    awe: v => `가까이 있는 적이 나에게 주는 피해 −${v}%`,
    hurtCd: v => `맞을 때마다 모든 스킬 재사용 시간이 ${v}초 줄어요`,
    pull: (v, o) => `${o.sec}초마다 둘레 적을 끌어당기며 ${v}% 피해를 줘요 (보스는 안 끌려와요)`,
    killSh: (v, o) => `적을 잡을 때마다 최대 체력 ${v}%의 보호막이 쌓여요 (${o.max}%까지)`,
    weaveB: (v, o) => `스킬을 쓰면 다음 기본 공격 ${o.n}번의 피해 +${v}%`,
    weaveM: v => `기본 공격을 맞히면 다음 공격 스킬 피해 +${v}%`,
    stillSh: (v, o) => `${o.sec}초 동안 가만히 서 있으면 최대 체력 ${v}%의 보호막이 생겨요 (${o.cd}초마다)`,
    castNova: v => `공격 스킬을 쓸 때마다 둘레에 물결이 퍼져 ${v}% 피해를 줘요`,
    echoCast: v => `스킬을 쓸 때 ${v}% 확률로 준비된 다른 기본 스킬이 함께 나가요`,
    refund: (v, o) => `공격 스킬 하나로 적 ${o.n}마리 넘게 맞히면 쓴 마나의 ${v}%를 돌려받아요`,
    mpPow: v => `남은 마나 10%마다 주는 피해 +${v}%`,
    sheath: (v, o) => `${o.sec}초 동안 공격하지 않으면 다음 공격 피해 +${v}%`,
    counter: (v, o) => `맞은 뒤 ${o.sec}초 동안 주는 피해 +${v}%`,
    shadow: v => `기본 공격을 하면 그림자가 뒤따라 한 번 더 베어요 (${v}% 피해)`,
    critStack: v => `치명타가 안 나올 때마다 치명타 확률 +${v}% (40%까지, 치명타가 나오면 처음부터)`,
    pen: v => `적의 방어를 ${v}% 무시해요`,
    dashPow: (v, o) => `돌진 스킬을 쓰면 ${o.sec}초 동안 주는 피해 +${v}%`,
    dashCd: v => `돌진 스킬 재사용 시간 −${v}%`,
    runGuard: v => `움직이는 동안 받는 피해 −${v}%`,
    wet: v => `물 스킬에 맞은 적은 5초 동안 불과 번개 스킬 피해를 ${v}% 더 받아요`,
    fuCd: v => `융합 스킬을 쓰면 기본 스킬 재사용 시간이 ${v}초 줄어요`,
    fuEcho: v => `융합 스킬을 쓰면 잠시 뒤 가까운 적에게 같은 기운이 한 번 더 터져요 (${v}% 피해)`,
    killPool: v => `적을 잡은 자리에 3초 동안 용암이 끓어 1초마다 ${v}% 피해를 줘요`,
    turret: (v, o) => `스킬을 ${o.n}번 쓸 때마다 봉수대가 ${o.sec}초 동안 서서 불꽃을 쏴요 (${v}% 피해)`,
    souls: (v, o) => `적의 넋을 ${o.n}개 모으면 다음 공격 스킬 피해 +${v}%`,
    tag: (v, o) => `맞힐 때 ${o.p}% 확률로 부적이 붙어 1.5초 뒤 터져요 (둘레까지 ${v}% 피해)`,
    ward: v => `${v}초마다 공격 한 번을 완전히 막아 줘요`,
    // 망토·허리띠·목걸이 (12/24)
    farGuard: v => `멀리 있는 적에게 받는 피해 −${v}%`,
    hurtSpd: (v, o) => `맞으면 ${o.sec}초 동안 이동 속도 +${v}%`,
    spdUp: v => `이동 속도 +${v}%`,
    goldUp: v => `골드와 채집물을 ${v}% 더 얻어요`,
    potUp: v => `체력 물약이 ${v}% 더 많이 회복돼요`,
    bossGuard: v => `보스에게 받는 피해 −${v}%`,
    hpUp: v => `최대 체력 +${v}%`,
    mpKill: v => `적을 잡으면 마나를 ${v}% 회복해요`,
    resAll: v => `모든 속성 방어 +${v}%`,
    lowGuard: v => `체력이 35% 아래면 받는 피해 −${v}%`,
    slowHit: v => `맞힐 때 ${v}% 확률로 적이 느려져요`,
    critDmg: v => `치명타 피해 +${v}%`,
    castSpd: (v, o) => `스킬을 쓰면 ${o.sec}초 동안 이동 속도 +${v}%`,
    mpFull: v => `마나가 80% 이상이면 주는 피해 +${v}%`,
    spell: v => `스킬 피해 +${v}%`,
    basicSpd: v => `기본 공격이 ${v}% 빨라져요`,
    dashSh: (v, o) => `돌진 스킬을 쓰면 최대 체력 ${v}%의 보호막이 생겨요 (${o.cd}초마다)`,
    fuMp: v => `융합 스킬에 드는 마나 −${v}%`,
    // 직업·스승의 힘 (패시브) 에서만 쓰는 것
    guard: v => `받는 피해 −${v}%`,
    petGuard: v => `펫과 함께 있으면 받는 피해 −${v}%`,
    mpReg: v => `마나 회복 +${v}%`,
    cdCut: v => `스킬 재사용 시간 −${v}%`,
    critUp: v => `치명타 확률 +${v}%`,
    same: (v, o) => `같은 적을 계속 때리면 피해가 ${v}%씩, 최대 +${v * o.top}%`,
    line: v => `일직선 스킬과 돌진 스킬 피해 +${v}%`,
    ring: v => `서로 다른 속성 스킬을 세 번 이어 쓰면 다음 공격 스킬 피해 +${v}%`,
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
    ['uc05', 'rg', 9, 1, '혼불 반지', '소환술사', [['killWisp', 90, { n: 3 }]], '쓰러진 적의 기운이 혼불이 되어 날아가요.', '#50FFD0'],
    // ---------------- 12/24 두 번째 묶음 48개 (먼저 만든 60개와 효과가 겹치지 않음) ----------------
    // 공용
    ['uq25', 'hm', 0, 0, '까치 깃 모자', '', [['exp', 8]], '좋은 소식을 물어 오는 까치의 깃을 꽂은 모자.', '#7FC8FF'],
    ['uq26', 'ar', 0, 1, '누비 솜옷', '', [['killHeal', 3]], '한 땀 한 땀 누벼 겨울에도 따뜻한 옷.', '#FFB08A'],
    ['uq27', 'bt', 1, 0, '징검다리 장화', '', [['moveHeal', 0.8]], '냇물을 건널 때마다 기운이 나는 장화.', '#60D8C0'],
    ['uq28', 'rg', 1, 1, '주령구 반지', '', [['dice', 4]], '신라 사람들이 놀이에 쓰던 주사위 주령구를 얹은 반지.', '#FFB060'],
    ['uq29', 'sw', 2, 0, '메밀꽃 검', '', [['twin', 60, { p: 12 }]], '흔들리는 메밀꽃처럼 칼끝이 두 번 스쳐요.', '#F8F0FF'],
    ['uq30', 'hm', 2, 1, '양반탈 투구', '', [['fate', 55, { lo: 30 }]], '웃는 얼굴 뒤를 알 수 없는 탈춤의 투구.', '#FFC890'],
    ['uq31', 'ar', 3, 0, '옹기 갑옷', '', [['delay', 30]], '충격을 천천히 흘려보내는 둥근 옹기 갑옷.', '#D88850'],
    ['uq32', 'rg', 4, 0, '외톨이 늑대 반지', '', [['alone', 16]], '무리에서 떨어진 적을 노리는 늑대의 반지.', '#90A8E0'],
    ['uq33', 'bt', 4, 1, '그네 꽃신', '', [['sway', 18]], '단옷날 그네처럼 힘과 빠르기가 오가는 꽃신.', '#FF80C0'],
    ['uq34', 'st', 5, 0, '청사초롱 지팡이', '', [['stepOrb', 90, { d: 260, n: 2 }]], '걸음마다 불빛이 앞길을 밝히는 지팡이.', '#FF6A7A'],
    ['uq35', 'hm', 6, 0, '멧돼지 투구', '', [['rage', 4, { max: 5 }]], '건드릴수록 사나워지는 멧돼지의 투구.', '#C87850'],
    ['uq36', 'rg', 7, 0, '독버섯 반지', '', [['poison', 12, { n: 3 }]], '예쁘지만 만지면 안 되는 버섯이 돋은 반지.', '#C070FF'],
    ['uq37', 'ar', 8, 0, '약초꾼의 조끼', '', [['potSh', 15]], '주머니마다 약초가 가득한 조끼.', '#A8E070'],
    ['uq38', 'bt', 8, 0, '숯가마 장화', '', [['trail', 60]], '지나간 자리마다 숯불이 이글거려요.', '#FF6020'],
    ['uq39', 'rg', 9, 1, '북두칠성 반지', '', [['skyfall', 240, { p: 12 }]], '일곱 별 가운데 하나가 적의 머리 위로 떨어져요.', '#80A0FF'],
    ['uq40', 'sw', 9, 1, '칠지도', '', [['cull', 12]], '일곱 갈래 가지가 뻗은 백제의 신비한 칼.', '#FFD890'],
    ['uq41', 'ar', 9, 1, '봉황 갑옷', '', [['undying', 40, { cd: 120 }]], '재 속에서 다시 날아오르는 봉황의 갑옷.', '#FF8040'],
    ['uq42', 'hm', 9, 1, '천하장사 투구', '', [['giant', 22]], '아직 쌩쌩한 적일수록 더 세게 밀어붙여요.', '#FFC030'],
    ['uq43', 'bt', 9, 1, '백전노장의 장화', '', [['streak', 20, { n: 8, sec: 10 }]], '백 번의 싸움을 함께 걸어온 장화.', '#E06060'],
    ['uq44', 'st', 9, 1, '백두 화산 지팡이', '', [['burnPop', 130]], '끓어오르는 백두산의 불기운을 담은 지팡이.', '#FF5030'],
    // 기사
    ['uk09', 'hm', 1, 1, '씨름판 머리띠 투구', '기사', [['knock', 15]], '모래판에서 누구든 밀어내던 장사의 투구.', '#FF8A60'],
    ['uk10', 'rg', 3, 1, '전장의 북 반지', '기사', [['awe', 10]], '북소리에 적의 손이 떨려요.', '#FF5A50'],
    ['uk11', 'bt', 5, 1, '강철 군화', '기사', [['hurtCd', 0.6]], '맞을수록 다음 기술이 빨라지는 군화.', '#90C0E8'],
    ['uk12', 'sw', 6, 1, '자석 철검', '기사', [['pull', 80, { sec: 7 }]], '쇠붙이도 적도 모두 끌어당기는 검.', '#8080FF'],
    ['uk13', 'ar', 7, 1, '전리품 갑옷', '기사', [['killSh', 3, { max: 20 }]], '이긴 싸움의 조각을 덧대어 만든 갑옷.', '#E8A840'],
    ['uk14', 'sw', 9, 1, '천둥북 대검', '기사', [['weaveB', 60, { n: 3 }]], '마법의 울림이 칼날에 남아 다음 칼질을 키워요.', '#FFE050'],
    // 법사
    ['um09', 'rg', 1, 1, '먹물 반지', '법사', [['weaveM', 20]], '톡 찍어 두면 다음 글씨가 진해지는 먹물 반지.', '#7080D0'],
    ['um10', 'ar', 3, 1, '명상 도포', '법사', [['stillSh', 10, { sec: 2, cd: 8 }]], '숨을 고르면 고요한 기운이 몸을 감싸요.', '#90E0D0'],
    ['um11', 'bt', 5, 1, '물수제비 신', '법사', [['castNova', 60]], '마법을 쓸 때마다 발밑에서 물결이 퍼져요.', '#50C8FF'],
    ['um12', 'st', 6, 1, '거울 호수 지팡이', '법사', [['echoCast', 15]], '호수에 비친 내가 다른 마법을 함께 외워요.', '#A0C0FF'],
    ['um13', 'hm', 7, 1, '지혜의 샘 관', '법사', [['refund', 40, { n: 4 }]], '많이 맞힐수록 맑은 물이 다시 차오르는 관.', '#70F0E0'],
    ['um14', 'st', 9, 1, '대장경 지팡이', '법사', [['mpPow', 2]], '팔만 장의 나무판에 새긴 지혜가 담긴 지팡이.', '#E0B070'],
    // 검사
    ['us06', 'sw', 9, 1, '발도검', '검사', [['sheath', 120, { sec: 2 }]], '칼집에서 숨을 고른 첫 칼이 가장 무서워요.', '#A0E8FF'],
    ['us07', 'hm', 9, 1, '반격의 투구', '검사', [['counter', 30, { sec: 2 }]], '한 대 맞으면 두 배로 갚아 주는 투구.', '#FF6A50'],
    ['us08', 'ar', 9, 1, '그림자 무사복', '검사', [['shadow', 60]], '그림자가 한 박자 늦게 같은 칼질을 해요.', '#9A80FF'],
    ['us09', 'rg', 9, 1, '매의 눈 반지', '검사', [['critStack', 4]], '빗나갈수록 다음 급소가 또렷해지는 반지.', '#FFD060'],
    // 창술사
    ['up06', 'sw', 9, 1, '용아창검', '창술사', [['pen', 60]], '용의 이빨로 벼려 단단한 비늘도 뚫어요.', '#70E8C8'],
    ['up07', 'hm', 9, 1, '선봉장의 투구', '창술사', [['dashPow', 22, { sec: 4 }]], '맨 앞에서 길을 여는 장수의 투구.', '#FF7050'],
    ['up08', 'bt', 9, 1, '제비 장화', '창술사', [['dashCd', 25]], '제비처럼 쉬지 않고 다시 날아올라요.', '#6090FF'],
    ['up09', 'ar', 9, 1, '질주하는 철갑', '창술사', [['runGuard', 18]], '달리는 동안에는 화살도 비껴가는 갑옷.', '#A0B8D8'],
    // 원소술사
    ['ue06', 'st', 9, 1, '소나기 지팡이', '원소술사', [['wet', 25]], '흠뻑 젖은 적에게는 불도 번개도 더 매서워요.', '#60B0FF'],
    ['ue07', 'rg', 9, 1, '용광로 반지', '원소술사', [['fuCd', 1.2]], '섞는 순간 다른 불씨까지 달아오르는 반지.', '#FF9040'],
    ['ue08', 'hm', 9, 1, '쌍둥이 별 관', '원소술사', [['fuEcho', 120]], '별 하나가 지면 다른 별이 뒤따라 터져요.', '#C0A0FF'],
    ['ue09', 'ar', 9, 1, '용암 도포', '원소술사', [['killPool', 45]], '쓰러진 자리마다 용암이 끓어오르는 도포.', '#FF5A28'],
    // 소환술사
    ['uc06', 'st', 9, 1, '봉수대 지팡이', '소환술사', [['turret', 55, { n: 4, sec: 8 }]], '봉수대를 불러내 불꽃을 쏘게 하는 지팡이.', '#FFA050'],
    ['uc07', 'hm', 9, 1, '혼령 방울관', '소환술사', [['souls', 100, { n: 8 }]], '떠도는 넋이 방울 속에 하나씩 모여요.', '#80FFE0'],
    ['uc08', 'rg', 9, 1, '붉은 부적 반지', '소환술사', [['tag', 140, { p: 20 }]], '적의 등에 몰래 부적을 붙이는 반지.', '#FF4A5A'],
    ['uc09', 'ar', 9, 1, '수호령 도포', '소환술사', [['ward', 15]], '보이지 않는 수호령이 한 번씩 대신 막아 줘요.', '#B0F0FF'],
    // ---------------- 12/24 망토(cp)·허리띠(bl)·목걸이(nk) 23개 ----------------
    // 공용
    ['uq45', 'cp', 2, 0, '도롱이 망토', '', [['farGuard', 12]], '짚을 엮어 비도 화살도 흘려보내는 망토.', '#D8B860'],
    ['uq46', 'cp', 5, 1, '눈토끼 망토', '', [['hurtSpd', 25, { sec: 3 }]], '놀라면 깡충 달아나는 눈토끼 털 망토.', '#D8F0FF'],
    ['uq47', 'cp', 9, 1, '구름 용포 망토', '', [['spdUp', 12]], '구름 속을 나는 용이 수놓인 가벼운 망토.', '#80B8FF'],
    ['uq48', 'bl', 1, 0, '복주머니 허리띠', '', [['goldUp', 20]], '복이 데굴데굴 굴러 들어오는 주머니 허리띠.', '#FF7088'],
    ['uq49', 'bl', 4, 1, '약초 주머니 허리띠', '', [['potUp', 40]], '물약에 약초를 한 줌 더 넣어 주는 허리띠.', '#90E070'],
    ['uq50', 'bl', 9, 1, '대장장이의 허리띠', '', [['bossGuard', 15]], '아무리 큰 망치질에도 끄떡없는 두꺼운 허리띠.', '#FF9040'],
    ['uq51', 'nk', 3, 0, '곡옥 목걸이', '', [['hpUp', 10]], '초승달처럼 굽은 푸른 옥을 꿴 목걸이.', '#50E0A0'],
    ['uq52', 'nk', 6, 1, '서리 이슬 목걸이', '', [['mpKill', 4]], '싸움이 끝날 때마다 찬 이슬이 맺히는 목걸이.', '#80D8FF'],
    ['uq53', 'nk', 9, 1, '칠보 목걸이', '', [['resAll', 12]], '일곱 가지 보석이 일곱 가지 기운을 막아 줘요.', '#FF90E0'],
    // 1차
    ['uk15', 'cp', 4, 1, '맹호 망토', '기사', [['lowGuard', 20]], '다칠수록 사나워지는 호랑이의 가죽 망토.', '#FFA040'],
    ['uk16', 'bl', 7, 1, '철퇴 사슬 허리띠', '기사', [['slowHit', 25]], '맞은 적의 발에 사슬이 감겨요.', '#B0C0E0'],
    ['uk17', 'nk', 9, 1, '장수의 호패', '기사', [['critDmg', 25]], '이름난 장수가 목에 걸던 나무 패.', '#E8A860'],
    ['um15', 'cp', 4, 1, '별빛 망토', '법사', [['castSpd', 15, { sec: 2 }]], '주문을 욀 때마다 별이 등을 밀어 주는 망토.', '#A090FF'],
    ['um16', 'bl', 7, 1, '두루마리 허리띠', '법사', [['mpFull', 15]], '가득 찬 마나로 주문을 또렷하게 읽는 허리띠.', '#F0D8A0'],
    ['um17', 'nk', 9, 1, '여의 구슬 목걸이', '법사', [['spell', 14]], '마법의 뜻을 알아듣는 신비한 구슬.', '#70E0FF'],
    // 2차
    ['us10', 'bl', 9, 1, '검집 허리띠', '검사', [['basicSpd', 15]], '칼을 뽑는 손이 한 박자 빨라지는 허리띠.', '#80C0FF'],
    ['us11', 'nk', 9, 1, '붉은 검술 목걸이', '검사', [['exec', 12], ['critDmg', 12]], '마지막 한 칼을 놓치지 않는 검사의 목걸이.', '#FF5060'],
    ['up10', 'cp', 9, 1, '기병대장의 망토', '창술사', [['dashSh', 12, { cd: 6 }]], '달려 나가면 바람이 방패가 되는 붉은 망토.', '#FF6050'],
    ['up11', 'bl', 9, 1, '등자 허리띠', '창술사', [['line', 10], ['dashCd', 10]], '말 위에서도 흔들리지 않게 잡아 주는 허리띠.', '#D8A860'],
    ['ue10', 'nk', 9, 1, '무지개 목걸이', '원소술사', [['weak', 10]], '적이 싫어하는 색이 먼저 빛나는 목걸이.', '#FFB0FF'],
    ['ue11', 'cp', 9, 1, '화약 장인의 망토', '원소술사', [['fuMp', 30]], '주머니마다 섞어 둔 재료가 들어 있는 망토.', '#FF9050'],
    ['uc10', 'cp', 9, 1, '혼령 망토', '소환술사', [['petGuard', 10]], '함께하는 친구가 등을 지켜 주는 망토.', '#80FFE0'],
    ['uc11', 'nk', 9, 1, '방울 목걸이', '소환술사', [['pet', 12]], '방울을 울리면 펫이 더 힘차게 싸워요.', '#FFE070']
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
  const SID = { sw: ['weapon', 'sword'], st: ['weapon', 'staff'], hm: ['helmet'], ar: ['armor'], bt: ['boots'], rg: ['ring'], cp: ['cape'], bl: ['belt'], nk: ['neck'] };
  LIST.forEach(([id, s, t, rare, name, , fx, desc, col]) => {
    const B = ITEMS[s + (t + 1) + (rare && t < 9 ? 'r' : '')], [slot, look] = SID[s], st = {};
    Object.keys(B.st).forEach(k => { st[k] = k === 'spd' ? B.st[k] : Math.round(B.st[k] * (t < 9 ? 1.08 : 1)); });   // 능력치는 같은 단계와 비슷하게 · 차이는 고유 효과로
    ITEMS[id] = Object.assign({ id, slot, name, tier: t, rare: !!rare, legend: t === 9, req: B.req, st, price: Math.round(B.price * 1.5), uq: fx, desc, uqCol: col }, look ? { look } : {});
  });
  const fxTxt = it => (it.uq || []).map(([k, v, o]) => FX[k](v, o || {}));

  /* 떨어질 장비 고르기: 같은 단계 장비 가운데 일부가 고유 장비 (누구나 · 같은 확률) */
  const RATE = { mob: 0.12, boss: 0.25, legend: 0.45 };
  function pickBase(t, rare, boss, s, rnd) {
    rnd = rnd || Math.random;
    if (rnd() < (t >= 9 ? RATE.legend : boss ? RATE.boss : RATE.mob)) {
      const L = []; LIST.forEach(r => { const it = ITEMS[r[0]]; if (D.UQ_OK && !D.UQ_OK(r[0])) return; if (it.tier === t && (t >= 9 || it.rare === !!rare)) L.push(it.id); });
      if (L.length) return L[Math.floor(rnd() * L.length)];
    }
    const ids = D.GEAR_BASE.filter(id => { const it = ITEMS[id]; return it.tier === t && (t >= 9 || it.rare === !!rare); });
    return ids.length ? ids[Math.floor(rnd() * ids.length)] : null;
  }

  /* 입은 장비의 고유 효과 모으기 → { 열쇠: { v, ...덧붙임 } } */
  function collect(s) {
    const U = {}, add = ([k, v, o]) => { if (U[k]) U[k].v += v; else U[k] = Object.assign({}, o, { v }); };
    Object.values(s.eq || {}).forEach(id => { const it = ITEMS[id]; if (it && it.uq) it.uq.forEach(add); });
    [s.job, s.job2, s.job3].forEach(j => (PASS[j] || []).forEach(p => p[1].forEach(add)));
    return Object.keys(U).length ? U : null;
  }
  function applyStat(st) {   // 능력치 바꾸기 (stats() 끝에서)
    const U = st.uq; if (!U) return;
    const a = (U.hp2atk ? st.hp * U.hp2atk.v / 100 : 0) + (U.def2atk ? st.def * U.def2atk.v / 100 : 0);
    if (a) st.atk = Math.round(st.atk + a);
    if (U.critUp) st.crit += U.critUp.v; if (U.mpReg) st.mpRegen += U.mpReg.v; if (U.cdCut) st.setCdCut += U.cdCut.v;
    if (U.hpUp) st.hp = Math.round(st.hp * (1 + U.hpUp.v / 100)); if (U.spdUp) st.spd = Math.min(D.STAT.spdMax || 100, Math.round((st.spd + U.spdUp.v) * 10) / 10); if (U.goldUp) st.goldP = (st.goldP || 0) + U.goldUp.v;
    if (U.critDmg) st.critD = Math.round((st.critD + U.critDmg.v / 100) * 100) / 100; if (U.basicSpd) st.atkCd /= 1 + U.basicSpd.v / 100; if (U.resAll) Object.keys(st.edefs).forEach(e => { st.edefs[e] = Math.min(D.STAT.defCap, Math.round((st.edefs[e] + U.resAll.v) * 10) / 10); });
    if (U.exp) st.expP = (st.expP || 0) + U.exp.v;
    if (U.mp2mag) { const k = WP_K(st.wt) === 'm' ? 'mag' : 'atk'; st[k] = Math.round(st[k] + st.mp * U.mp2mag.v / 100); }   // 물리 무기를 들면 공격력
  }

  /* ---------------- 싸움 효과 ---------------- */
  // X = game.js 가 넘기는 것: G(게임 상태) · S() · ST() · hitMon · mDist · float · Fx · W
  function engine(X) {
    const { G, hitMon, mDist, float, Fx } = X;
    let undAt = -1e9;   // 봉황 갑옷 (벗었다 입어도 이어짐)
    let R = {};   // 지금 쌓인 것 (맵을 옮겨도 이어짐)
    const inDuel = () => !!(G.duel && G.duel.st !== 'end');
    const U = () => { const st = X.ST(); return st && st.uq && !inDuel() ? st.uq : null; };
    const pow = v => window.GoRPGWeapon.base(X.ST()) * v / 100;
    const live = () => G.mons.filter(m => !m.dead && !m.pvp && !m.hidden);
    const later = (f, ms) => { const mp = G.map; setTimeout(() => { if (G.map === mp && !G.dead && !inDuel()) f(); }, ms || 0); };   // 맞은 적의 처리가 끝난 뒤에 때림
    const boom = (x, y, r, v, el, skip) => { Fx.nova(x, y, r, [el]); live().forEach(m => { if (m !== skip && mDist(m, x, y) < r) hitMon(m, pow(v), [el], { uq: true, noStun: true }); }); };
    const orb = (x, y, v, el, ang) => {   // 적을 쫓는 구슬
      G.shots.push({ x, y, vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260, life: 2, dmg: pow(v), els: [el], hit: new Set(), r: 8, mine: true, uq: true, color: '#FFFFFF', color2: '#FFFFFF',
        upd: (s, dt) => { let b = null, bd = 380; live().forEach(m => { const d = mDist(m, s.x, s.y); if (d < bd) { bd = d; b = m; } }); if (!b) return;
          const ta = Math.atan2(b.y - b.spr.h / 2 - s.y, b.x - s.x), ca = Math.atan2(s.vy, s.vx); let da = ta - ca; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const na = ca + Math.max(-7 * dt, Math.min(7 * dt, da)), sp = 340; s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; } });
    };
    const heal = (v, show) => { const S = X.S(), ST = X.ST(); if (G.dead || S.hp <= 0 || S.hp >= ST.hp) return; v = Math.max(1, Math.round(v * (ST.healK || 1))); S.hp = Math.min(ST.hp, S.hp + v); if (show) G.texts.push({ x: G.px, y: G.py - 70, text: '+' + v, color: '#7DFFC4', t: 0 }); };
    const near = r => live().filter(m => mDist(m, G.px, G.py - 24) < r);
    const free = m => !m.boss && !m.def.noCC && !m.def.noFx && !m.def.noKnock;   // 밀치기·끌어당기기가 되는 적
    const shield = (v, cap) => { const mx = X.ST().hp; R.sh = Math.min(Math.max(R.sh || 0, mx * cap / 100), (R.sh || 0) + mx * v / 100); R.shMax = Math.max(R.sh, 1); };
    const cdDown = (ids, v) => ids.forEach(k => { if (G.cds[k] > 0) G.cds[k] = Math.max(0, G.cds[k] - v); });
    const zone = z => { const L = R.zones || (R.zones = []); L.push(Object.assign({ t: 0, tick: 0, map: G.map }, z)); if (L.length > 40) L.shift(); };
    const slow = (m, t) => { if (!m.def.noCC && !m.def.noFx) m.slow = Math.max(m.slow || 0, m.boss ? t / 2 : t); };

    return {
      reset: () => { R = {}; },
      state: () => R,
      // 주는 피해 +% (hitMon 의 더하기 칸)
      pct(m, els, opt) {
        const u = U(); if (!u || opt.uq || opt.refl) return m.uqVul > 0 && u && u.vuln ? u.vuln.v : 0;
        const S = X.S(), ST = X.ST(), hp = S.hp / ST.hp, d = mDist(m, G.px, G.py - 24), bas = !(els && els.length) && !opt.js; let p = 0;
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
        if (u.dice) p += (R.dice || 0) * u.dice.v;
        if (u.fate) p += Math.random() * (u.fate.v + u.fate.lo) - u.fate.lo;
        if (u.alone && !live().some(q => q !== m && Math.hypot(q.x - m.x, q.y - m.y) < 130)) p += u.alone.v;
        if (u.sway && R.sw === 0) p += u.sway.v;
        if (u.rage) p += (R.rage || 0) * u.rage.v;
        if (u.giant && m.hp > m.max * 0.7) p += u.giant.v;
        if (u.streak && R.strT > 0) p += u.streak.v;
        if (u.weaveB && bas && R.wbOn) p += u.weaveB.v;
        if (u.mpPow) p += Math.floor(S.mp / ST.mp * 10 + 1e-6) * u.mpPow.v;
        if (u.sheath && (R.idle >= u.sheath.sec || R.shtT > 0)) { if (!(R.shtT > 0)) { R.shtT = 0.12; float(G.px, G.py - 96, '발도!', '#A0E8FF'); } p += u.sheath.v; }   // 같은 순간에 맞은 적은 모두
        if (u.counter && R.ctT > 0) p += u.counter.v;
        if (u.spell && !bas) p += u.spell.v; if (u.mpFull && S.mp >= ST.mp * 0.8) p += u.mpFull.v;
        if (u.dashPow && R.dpT > 0) p += u.dashPow.v;
        if (u.wet && m.uqWet > performance.now() && els && (els.includes('fire') || els.includes('thunder'))) p += u.wet.v;
        return p;
      },
      weak: () => { const u = U(); return u && u.weak ? 1 + u.weak.v / 100 : 1; },
      crit: () => { const u = U(); return u && u.critStack ? R.crS || 0 : 0; },   // 더해지는 치명타 확률
      pen: () => { const u = U(); return u && u.pen ? 1 - Math.min(100, u.pen.v) / 100 : 1; },   // 남는 적의 방어
      potion() { const u = U(); if (u && u.potSh && !(R.poT > 0)) { R.poT = 5; shield(u.potSh.v, u.potSh.v); } },
      potK: () => { const u = U(); return u && u.potUp ? 1 + u.potUp.v / 100 : 1; },   // 체력 물약 회복 배수
      mustCrit: m => { const u = U(); return !!(u && u.first && m.hp >= m.max * 0.9); },
      // 맞힌 뒤
      hit(m, dmg, crit, els, opt) {
        const u = U(); if (!u || opt.uq || opt.refl) return;
        const S = X.S(), ST = X.ST(), x = m.x, y = m.y - m.spr.h / 2;
        if (u.combo) { R.combo = Math.min(u.combo.max, (R.combo || 0) + 1); R.comboT = 3; }
        if (u.same) { if (R.same === m) R.sameN = (R.sameN || 0) + 1; else { R.same = m; R.sameN = 1; } }
        if (u.leech) heal(Math.min(ST.hp * 0.02, dmg * u.leech.v / 100));
        if (u.manaHit) S.mp = Math.min(ST.mp, S.mp + u.manaHit.v);
        if (u.vuln) m.uqVul = 4; if (u.slowHit && Math.random() < u.slowHit.v / 100) slow(m, 2.5);
        const spell = !!(els && els.length); R.idle = 0;
        if (u.critStack) R.crS = crit ? 0 : Math.min(40, (R.crS || 0) + u.critStack.v);
        if (u.weaveM && !spell) R.wm = true;
        if (u.wet && spell && els.includes('water')) m.uqWet = performance.now() + 5000;
        if (u.refund && spell && R.rf && R.rf.t > 0) { R.rf.s.add(m); if (R.rf.s.size >= u.refund.n) { const g = Math.round(R.rf.mp * u.refund.v / 100); R.rf = null; if (g > 0) { S.mp = Math.min(ST.mp, S.mp + g); G.texts.push({ x: G.px, y: G.py - 84, text: '마나 +' + g, color: '#8FD0FF', t: 0 }); } } }
        if (u.poison) { const q = m.uqPs || (m.uqPs = { n: 0, k: 0 }); q.n = Math.min(u.poison.n, q.n + 1); q.t = 4; }
        if (u.twin && Math.random() < u.twin.p / 100) later(() => { if (!m.dead) hitMon(m, pow(u.twin.v), els || [], { uq: true, noStun: true }); }, 130);
        if (u.knock && free(m) && Math.random() < u.knock.v / 100) { const a = Math.atan2(m.y - G.py, m.x - G.px); X.moveMon(m, Math.cos(a) * 80, Math.sin(a) * 80); m.stun = Math.max(m.stun || 0, 0.4); }
        if (u.burnPop && m.burn && !(R.bpT > 0)) { R.bpT = 1; later(() => boom(x, y, 100, u.burnPop.v, 'fire'), 80); }
        if (u.skyfall && Math.random() < u.skyfall.p / 100 && !(R.sfT > 0)) { R.sfT = 0.4; Fx.fall(x, y, 80, ['light'], 0); later(() => boom(x, y, 80, u.skyfall.v, 'light'), 320); }
        if (u.tag && !m.uqTag && Math.random() < u.tag.p / 100) { m.uqTag = true; zone({ k: 'tag', m, life: 1.5 }); later(() => { m.uqTag = false; boom(m.x, m.y - m.spr.h / 2, 90, u.tag.v, 'fire'); }, 1500); }
        if (u.cull && !m.boss && !m.dummy && m.hp > 0 && m.hp < m.max * u.cull.v / 100) later(() => { if (!m.dead && m.hp > 0) { float(m.x, m.y - m.spr.h - 24, '마무리!', '#FFD890'); hitMon(m, m.hp * 3 + (m.mdef || 0), [], { uq: true }); } });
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
        if (u.killHeal) heal(X.ST().hp * u.killHeal.v / 100, true);
        if (u.mpKill) { const S = X.S(), mx = X.ST().mp; S.mp = Math.min(mx, S.mp + Math.round(mx * u.mpKill.v / 100)); }
        if (u.killSh) shield(u.killSh.v, u.killSh.max);
        if (u.streak) { const n = performance.now(), L = R.str = (R.str || []).filter(t => n - t < u.streak.sec * 1000); L.push(n); if (L.length >= u.streak.n) { L.length = 0; R.strT = u.streak.sec; float(G.px, G.py - 96, '연속 승리!', '#FFB0A0'); } }
        if (u.souls) R.soul = Math.min(u.souls.n, (R.soul || 0) + 1);
        if (u.killPool) zone({ k: 'pool', x: m.x, y: m.y - 6, r: 58, life: 3, v: u.killPool.v });
        if (u.killWisp) later(() => { for (let i = 0; i < u.killWisp.n; i++) orb(x, y, u.killWisp.v, 'dark', i * 2.1 + 0.4); }, 60);
        if (u.luck && gold > 0 && Math.random() < u.luck.v / 100) { more = gold * 2; float(x, y - 60, '도깨비 금덩이!', '#FFD23F'); }
        return more;
      },
      // 마법: 드는 마나 · 바뀐 숫자 · 피해 배수 · 쓴 뒤
      mp: sk => { const u = U(); return u ? Math.round(sk.mp * (1 - (u.mpCut ? u.mpCut.v : 0) / 100) * (1 - (u.fuMp && sk.fusion ? u.fuMp.v : 0) / 100)) : sk.mp; },
      skill(sk) {
        const u = U(); if (!u) return sk; let q = sk;
        if (u.extra && sk.kind === 'bolt') q = Object.assign({}, q, { count: (sk.count || 1) + u.extra.v });
        if (u.wide && ['nova', 'pool', 'rain'].includes(sk.kind)) q = Object.assign({}, q, { radius: Math.round((sk.radius || (sk.kind === 'nova' ? 120 : sk.kind === 'rain' ? 60 : 90)) * (1 + u.wide.v / 100)) });
        return q;
      },
      castMul(sk) {
        const u = U(); if (!u || sk.kind === 'heal' || sk.kind === 'shield') return 1; let k = 1;
        if (u.spent && R.spentOn) { R.spentOn = false; k += u.spent.v / 100; float(G.px, G.py - 96, '용의 눈!', '#FF7A60'); }
        if (u.weaveM && R.wm) { R.wm = false; k *= 1 + u.weaveM.v / 100; }
        if (u.souls && R.soul >= u.souls.n) { R.soul = 0; k *= 1 + u.souls.v / 100; float(G.px, G.py - 104, '넋의 힘!', '#80FFE0'); }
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
        if (u.weaveB) R.wb = u.weaveB.n; if (u.castSpd) R.csT = u.castSpd.sec;
        if (u.dashSh && sk.kind === 'dash' && !(R.dsC > 0)) { R.dsC = u.dashSh.cd; shield(u.dashSh.v, u.dashSh.v); }
        if (u.refund && atk) R.rf = { mp: used, s: new Set(), t: 1.5 };
        if (u.castNova && atk) later(() => boom(G.px, G.py - 24, 110, u.castNova.v, 'water'), 100);
        if (u.dashPow && sk.kind === 'dash') R.dpT = u.dashPow.sec;
        if (u.dashCd && sk.kind === 'dash') G.cds[id] *= 1 - u.dashCd.v / 100;
        if (sk.fusion && u.fuCd) cdDown(X.S().slots.concat(X.S().fslots[3]).filter(Boolean), u.fuCd.v);
        if (sk.fusion && u.fuEcho && atk) later(() => { let b = null, bd = 420; live().forEach(m => { const d = mDist(m, G.px, G.py - 24); if (d < bd) { bd = d; b = m; } }); if (b) boom(b.x, b.y - b.spr.h / 2, 110, u.fuEcho.v, sk.els[sk.els.length - 1]); }, 900);
        if (u.turret && (R.tuN = (R.tuN || 0) + 1) >= u.turret.n) { R.tuN = 0; zone({ k: 'tur', x: G.px + 26, y: G.py, life: u.turret.sec, v: u.turret.v }); }
        if (u.echoCast && !R.echo && Math.random() < u.echoCast.v / 100) {   // 준비된 다른 기본 마법 (마나·재사용 시간은 그대로 씀)
          const S = X.S(), L = [0, 1, 2, 3, 4].filter(i => { const q = S.slots[i], s2 = q && q !== id && X.skill(q); return s2 && s2.kind !== 'heal' && s2.kind !== 'shield' && s2.kind !== 'dash' && !(G.cds[q] > 0) && S.mp >= s2.mp; });
          if (L.length) later(() => { R.echo = true; try { X.cast(L[Math.floor(Math.random() * L.length)]); } finally { R.echo = false; } float(G.px, G.py - 104, '거울 마법!', '#C8DCFF'); }, 260);
        }
        if (u.dashBoom && sk.kind === 'dash') later(() => boom(G.px, G.py - 22, 130, u.dashBoom.v, 'wind'), 320);
      },
      reach: () => { const u = U(); return u && u.reach ? 1 + u.reach.v / 100 : 1; },
      basic(dx, dy) {   // 기본 공격을 휘두른 뒤
        const u = U(); if (!u) return;
        if (u.weaveB) { R.wbOn = R.wb > 0; if (R.wb > 0) R.wb--; }
        if (u.shadow) later(() => boom(G.px + dx * 46, G.py - 24 + dy * 46, 62, u.shadow.v, 'dark'), 330);
        if (!u.wave) return; R.swing = (R.swing || 0) + 1; if (R.swing < u.wave.n) return; R.swing = 0;
        G.shots.push({ x: G.px, y: G.py - 24, vx: dx * 460, vy: dy * 460, life: 0.7, dmg: pow(u.wave.v), els: ['wind'], pierce: true, hit: new Set(), r: 16, mine: true, uq: true, color: '#FFFFFF', color2: '#FFFFFF' });
      },
      // 받는 피해: 배수 → 막기·마나·보호막 → 맞은 뒤
      take: src => { const u = U(); return !u || (src && src.pvp) ? 1 : (u.glass ? 1 + u.glass.take / 100 : 1) * (1 - (u.guard ? u.guard.v : 0) / 100) * (1 - (u.petGuard && X.S().petOn ? u.petGuard.v : 0) / 100) * (1 - (u.runGuard && !(R.still > 0.15) ? u.runGuard.v : 0) / 100) * (1 - (u.awe && nearSrc(src) ? u.awe.v : 0) / 100) * (1 - (u.farGuard && farSrc(src) ? u.farGuard.v : 0) / 100) * (1 - (u.bossGuard && bossSrc(src) ? u.bossGuard.v : 0) / 100) * (1 - (u.lowGuard && X.S().hp < X.ST().hp * 0.35 ? u.lowGuard.v : 0) / 100); },
      absorb(dmg, src) {
        const u = U(); if (!u || (src && src.pvp) || dmg <= 0) return dmg; const S = X.S();
        if (u.block && Math.random() < u.block.v / 100) { G.texts.push({ x: G.px, y: G.py - 84, text: '막기!', color: '#7FF5E6', t: 0 }); return 0; }
        if (u.ward && !(R.wdT > 0)) { R.wdT = u.ward.v; G.texts.push({ x: G.px, y: G.py - 84, text: '수호령!', color: '#B0F0FF', t: 0 }); Fx.nova(G.px, G.py - 30, 46, ['light']); return 0; }
        if (u.manaSh) { const a = Math.min(S.mp, Math.round(dmg * u.manaSh.v / 100)); S.mp -= a; dmg -= a; }
        if (R.sh > 0) { const a = Math.min(R.sh, dmg); R.sh -= a; dmg -= a; }
        if (u.delay) { const a = dmg * u.delay.v / 100; R.debt = (R.debt || 0) + a; R.debtT = 4; dmg -= a; }
        if (u.undying && dmg >= S.hp && performance.now() - undAt > u.undying.cd * 1000) { undAt = performance.now(); R.debt = 0; S.hp = Math.max(S.hp, Math.round(X.ST().hp * u.undying.v / 100)); G.inv = 1; float(G.px, G.py - 100, '봉황의 부활!', '#FFB060'); Fx.levelUp(G.px, G.py); return 0; }
        return Math.max(0, Math.round(dmg));
      },
      hurt(dmg, src) {
        const u = U(); if (!u || (src && src.pvp)) return; const m = src && (src.src || src);
        if (u.thorn && m && m.def && !m.dead && m.hp > 0) later(() => { if (!m.dead && G.mons.includes(m)) hitMon(m, dmg * u.thorn.v / 100, [], { uq: true }); });
        if (u.rage) { R.rage = Math.min(u.rage.max, (R.rage || 0) + 1); R.rgT = 6; }
        if (u.counter) R.ctT = u.counter.sec; if (u.hurtSpd) R.hsT = u.hurtSpd.sec;
        if (u.hurtCd) cdDown(Object.keys(G.cds), u.hurtCd.v);
        if (u.hurtNova && Math.random() < u.hurtNova.p / 100) later(() => { boom(G.px, G.py - 24, 130, u.hurtNova.v, 'water'); live().forEach(q => { if (mDist(q, G.px, G.py - 24) < 130) slow(q, 2.5); }); });
      },
      speed: () => { const u = U(); return u ? (u.killSpd && R.spdT > 0 ? u.killSpd.v : 0) + (u.sway && R.sw === 1 ? u.sway.v : 0) + (u.hurtSpd && R.hsT > 0 ? u.hurtSpd.v : 0) + (u.castSpd && R.csT > 0 ? u.castSpd.v : 0) : 0; },
      tick(dt) {
        const u = U(); if (!u) { if (R.on) R = {}; return; } R.on = true;
        const S = X.S(), ST = X.ST(), mv = R.x == null ? 0 : Math.hypot(G.px - R.x, G.py - R.y); R.x = G.px; R.y = G.py;
        R.still = mv < 0.5 ? (R.still || 0) + dt : 0;
        ['blastT', 'spdT', 'shCd', 'kdT', 'backT', 'poT', 'bpT', 'sfT', 'strT', 'ctT', 'dpT', 'wdT', 'stC', 'hsT', 'csT', 'dsC'].forEach(k => { if (R[k] > 0) R[k] -= dt; });
        if (R.comboT > 0 && (R.comboT -= dt) <= 0) R.combo = 0;
        if (R.altT > 0 && (R.altT -= dt) <= 0) { R.alt = 0; R.altE = ''; }
        if (R.boomN > 0 && (R.boomR = (R.boomR || 0) + dt) > 1) { R.boomR = 0; R.boomN = 0; }
        if (u.charge) { if (mv < 60) R.run = Math.min(420, (R.run || 0) + mv); if (R.runT > 0 && (R.runT -= dt) <= 0) { R.runT = 0; R.run = 0; } }
        if (R.shtT > 0 && (R.shtT -= dt) <= 0) { R.shtT = 0; R.idle = 0; }
        R.idle = (R.idle || 0) + dt; if (R.rf) R.rf.t -= dt;
        if (R.rgT > 0 && (R.rgT -= dt) <= 0) R.rage = 0;
        if (u.sway) R.sw = Math.floor(performance.now() / 4000) % 2;
        if (u.dice && (R.diT = (R.diT == null ? 10 : R.diT + dt)) >= 10) { R.diT = 0; R.dice = 1 + Math.floor(Math.random() * 6); if (live().length) float(G.px, G.py - 96, `주사위 ${R.dice}!`, '#FFD890'); }
        if (R.debt > 0) { const a = Math.min(R.debt, R.debt * dt / Math.max(dt, R.debtT)); R.debt -= a; R.debtT -= dt; if (S.hp > 1 && !G.dead) S.hp = Math.max(1, S.hp - a); if (R.debt < 0.5) R.debt = 0; }
        if (u.vuln) G.mons.forEach(m => { if (m.uqVul > 0) m.uqVul -= dt; });
        if (u.back) { let n = 1e9; live().forEach(m => { n = Math.min(n, mDist(m, G.px, G.py - 24)); }); if (n < 320 && R.near < 320 && mv > 0 && mv < 60) { R.away = n > R.near ? (R.away || 0) + mv : 0; if (R.away > 60) { R.away = 0; R.backT = u.back.sec; } } R.near = n; }   // 60 넘게 물러남
        if (G.dead || G.ptDown) return;
        if (u.rest && R.still > 1 && (R.restT = (R.restT || 0) + dt) >= 1) { R.restT = 0; heal(ST.hp * u.rest.v / 100, true); }
        if (u.moveHeal && mv > 0.5 && (R.mhT = (R.mhT || 0) + dt) >= 1) { R.mhT = 0; heal(ST.hp * u.moveHeal.v / 100, true); }
        if (u.stillSh && R.still >= u.stillSh.sec && !(R.stC > 0) && !(R.sh > 0)) { R.stC = u.stillSh.cd; shield(u.stillSh.v, u.stillSh.v); }
        const field = G.map && (G.map.M.kind === 'field' || G.map.M.train) && !G.room; if (!field) return;
        if (u.pulse && (R.pulT = (R.pulT || 0) + dt) >= u.pulse.sec) { if (live().some(m => mDist(m, G.px, G.py - 24) < 150)) { R.pulT = 0; boom(G.px, G.py - 24, 150, u.pulse.v, u.pulse.el); } else R.pulT = u.pulse.sec; }
        if (u.pull && (R.puT = (R.puT || 0) + dt) >= u.pull.sec) { const L = near(230); if (L.length) { R.puT = 0; L.forEach(m => { if (free(m)) { const d = mDist(m, G.px, G.py - 24), k = Math.max(0, d - 46) / (d || 1); X.moveMon(m, (G.px - m.x) * k, (G.py - m.y) * k); } }); boom(G.px, G.py - 24, 230, u.pull.v, 'earth'); } else R.puT = u.pull.sec; }
        if (u.stepOrb && mv < 60 && (R.stD = (R.stD || 0) + mv) >= u.stepOrb.d) { if (near(360).length) { R.stD = 0; for (let i = 0; i < u.stepOrb.n; i++) orb(G.px, G.py - 34, u.stepOrb.v, 'fire', -Math.PI / 2 + (i - 0.5) * 1.8); } else R.stD = u.stepOrb.d; }
        if (u.trail && mv < 60 && (R.trD = (R.trD || 0) + mv) >= 34) { R.trD = 0; zone({ k: 'fire', x: G.px, y: G.py - 4, r: 34, life: 3, v: u.trail.v }); }
        if (u.poison) live().forEach(m => { const q = m.uqPs; if (!q || !(q.t > 0)) return; q.t -= dt; if ((q.k += dt) >= 1) { q.k = 0; hitMon(m, pow(u.poison.v * q.n), [], { uq: true, noStun: true }); } if (q.t <= 0) m.uqPs = null; });
        if (R.zones) R.zones = R.zones.filter(z => {
          if (z.map !== G.map || (z.t += dt) >= z.life) return false;
          if (z.k === 'tur') { if ((z.tick += dt) >= 1.1) { let b = null, bd = 380; live().forEach(m => { const d = mDist(m, z.x, z.y - 40); if (d < bd) { bd = d; b = m; } }); if (b) { z.tick = 0; orb(z.x, z.y - 54, z.v, 'fire', Math.atan2(b.y - b.spr.h / 2 - z.y + 54, b.x - z.x)); } } }
          else if (z.k !== 'tag' && (z.tick += dt) >= 0.25) { z.tick = 0; const now = performance.now(), key = 'uq_' + z.k; live().forEach(m => { if (Math.hypot(m.x - z.x, (m.y - z.y) * 1.4) < z.r + 10 && !(m[key] > now)) { m[key] = now + 990; hitMon(m, pow(z.v), ['fire'], { uq: true, noStun: true }); } }); }   // 겹쳐도 1초에 한 번만
          return true;
        });
        if (u.aura && (R.auT = (R.auT || 0) + dt) >= 1) { R.auT = 0; live().forEach(m => { if (mDist(m, G.px, G.py - 24) < 120) { slow(m, 1.2); hitMon(m, pow(u.aura.v), ['water'], { uq: true }); } }); }
        if (u.orbit) { R.ang = (R.ang || 0) + dt * 3; if ((R.orT = (R.orT || 0) + dt) >= 0.12) { R.orT = 0; const now = performance.now(); live().forEach(m => { if (now - (m.uqOrb || 0) < 700) return; for (let i = 0; i < u.orbit.n; i++) { const p = orbAt(u, i); if (mDist(m, p.x, p.y) < 16) { m.uqOrb = now; hitMon(m, pow(u.orbit.v), ['light'], { uq: true, noStun: true }); break; } } }); } }
        if (u.spirit && (R.spT = (R.spT || 0) + dt) >= 1.6) { if (live().some(m => mDist(m, G.px, G.py - 24) < 340)) { R.spT = 0; for (let i = 0; i < u.spirit.n; i++) { const p = sprAt(i, performance.now()); let b = null, bd = 1e9; live().forEach(m => { const d = mDist(m, p.x, p.y); if (d < bd) { bd = d; b = m; } }); if (b) orb(p.x, p.y, u.spirit.v, 'light', Math.atan2(b.y - b.spr.h / 2 - p.y, b.x - p.x)); } } }
      },
      floor(c, now) {   // 바닥에 남는 것 (사람·몬스터 아래)
        (R.zones || []).forEach(z => {
          if (z.map !== G.map || (z.k !== 'fire' && z.k !== 'pool')) return; const a = Math.min(1, (z.life - z.t) * 1.6, z.t * 6), w = 1 + 0.08 * Math.sin(now / 130 + z.x);
          c.save(); c.globalAlpha = a * 0.75; const g = c.createRadialGradient(z.x, z.y, 2, z.x, z.y, z.r * w); g.addColorStop(0, '#FFF0A0'); g.addColorStop(0.4, '#FF8A30'); g.addColorStop(1, 'rgba(255,60,20,0)'); c.translate(0, z.y * 0.4); c.scale(1, 0.6); c.fillStyle = g; c.beginPath(); c.arc(z.x, z.y, z.r * w, 0, 7); c.fill(); c.restore();
        });
      },
      draw(c, now) {
        const u = U(); if (!u || G.dead || G.room) return;
        if (u.orbit) for (let i = 0; i < u.orbit.n; i++) { const p = orbAt(u, i); star(c, p.x, p.y, 9, now / 300 + i); }
        if (u.spirit) for (let i = 0; i < u.spirit.n; i++) { const p = sprAt(i, now); tiger(c, p.x, p.y, p.x < G.px ? 1 : -1); }
        (R.zones || []).forEach(z => { if (z.map !== G.map) return; if (z.k === 'tur') tower(c, z.x, z.y, now, Math.min(1, z.t * 4, (z.life - z.t) * 3)); else if (z.k === 'tag' && !z.m.dead) charm(c, z.m.x, z.m.y - z.m.spr.h * 0.6, now); });
        if (u.souls && R.soul) for (let i = 0; i < R.soul; i++) { const q = now / 900 + i * Math.PI * 2 / u.souls.n, X0 = G.px + Math.cos(q) * 34, Y0 = G.py - 34 + Math.sin(q) * 14; c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, X0, Y0, 11, '#80FFE0', 0.9); c.restore(); }
        if (R.sh > 0) { c.save(); c.globalAlpha = 0.35 + 0.3 * R.sh / R.shMax; c.strokeStyle = '#8FE8FF'; c.lineWidth = 3; c.beginPath(); c.ellipse(G.px, G.py - 28, 30, 40, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
      }
    };
    function farSrc(src) { const m = src && (src.src || src); return !!(m && m.def && m.spr && mDist(m, G.px, G.py - 24) >= 170); }
    function bossSrc(src) { const m = src && (src.src || src); return !!(m && m.boss); }
    function nearSrc(src) { const m = src && (src.src || src); return !!(m && m.def && m.spr && mDist(m, G.px, G.py - 24) < 170); }
    function tower(c, x, y, now, a) {   // 봉수대
      c.save(); c.globalAlpha = a; c.translate(x, y); c.lineWidth = 2; c.strokeStyle = '#1D2340';
      [[-17, 0, 34, 17, '#B98A5A'], [-14, -17, 28, 17, '#D0A26C'], [-11, -34, 22, 17, '#E4BC84']].forEach(([X0, Y0, w, h, f]) => { c.fillStyle = f; c.fillRect(X0, Y0 - h, w, h); c.strokeRect(X0, Y0 - h, w, h); });
      c.fillStyle = '#5A3010'; c.fillRect(-4, -14, 8, 14); c.restore();
      c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y - 58, 24 + 4 * Math.sin(now / 90), '#FF8A30', 0.9); Fx.drawGlow(c, x, y - 56, 11, '#FFF0A0', 1); c.restore();
    }
    function charm(c, x, y, now) {   // 붙은 부적
      c.save(); c.translate(x, y); c.rotate(0.12 * Math.sin(now / 90)); c.fillStyle = '#FFE050'; c.strokeStyle = '#1D2340'; c.lineWidth = 1.5; c.fillRect(-6, -10, 12, 20); c.strokeRect(-6, -10, 12, 20);
      c.strokeStyle = '#E03040'; c.lineWidth = 2; c.beginPath(); c.moveTo(-3, -6); c.lineTo(3, -6); c.moveTo(0, -6); c.lineTo(0, 6); c.moveTo(-3, 0); c.lineTo(3, 0); c.stroke(); c.restore();
    }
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
  window.GoRPGUniq = { LIST, PASS, passTxt, FX, RATE, fxTxt, pickBase, collect, applyStat, engine };
})();
