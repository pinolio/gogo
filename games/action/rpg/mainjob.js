/* =========================================================
 * skillcom RPG — 주직업 30가지와 전직 스킬 90개 (선생님 2027-01-01 12:56)
 *  「주직업은 무기당 2개씩 전직 선택 · 무기 숙련도 50(최고)이면 전직 · 직업 숙련도는 부직업처럼 누르면 2개 · 숙련도에 따라 전직 스킬 · 이장에게서 변경」
 *  「전직한 직업의 숙련도가 50이 되면 스승에게서 스킬을 배우자」 → skillbook.js lessonNeed 가 best() 를 봄
 *  subskill.js · weapons.js 다음, game.js 앞에 부를 것 (서버 SQL 없음 · 저장 S.mj 는 캐릭터마다 따로)
 *
 *  JOB   : 무기마다 [첫째, 둘째] { n 이름, d 한 줄, s 숙련도에 비례해 커지는 힘(숙련도 50일 때 값), top 숙련도 50의 힘, k 전직 스킬 셋 }
 *          s·top 의 이름: dmg 주는 피해 % · crit 치명타 확률 · critD 치명타 피해 % · atk 공격력 % · mag 마력 % · hp 최대 체력 % · pdef 물리 방어 % · spd 이동 속도 · mpr 마나 회복 · cut 받는 피해 −% · cd 스킬을 다시 쓰는 시간 −%
 *          힘과 스킬은 그 직업의 무기를 들고 있을 때만 (맨손 = 전투 장갑)
 *  스킬  : id = 'mj.<무기><0·1><0~2>' (예 'mj.sw00') · 한 줄 = [이름, 색, 원소(그림만), 다시 쓰는 시간, 마나 %, 움직임, 값, 설명]
 *          위력은 적지 않고 계산함: 합 = RATE[번호] × 다시 쓰는 시간 × 값.k → 때리는 횟수로 나눔. 움직임 = 아래 MV
 *          나머지(칸에 넣기, 마나, 대전에서 못 씀, 융합 재료 안 됨, 다른 사람에게 보이기)는 subskill.js 의 부직업 스킬과 같은 길을 씀
 *  숙련도: 0~50 · SUM[n] = 10000×(n/50)^1.6 · 그 무기를 들고 적 쓰러뜨리기 +1, 전직 스킬로 쓰러뜨리면 +1 더, 보스 +20 (내 레벨 −15 이상)
 *  ※ 스킬과 직업의 차례는 저장에 들어가므로 바꾸거나 지우지 말 것
 * ========================================================= */
(function () {
  'use strict';
  const WP = window.GoRPGWeapon, SB = window.GoRPGSubSkill, SJ = window.GoRPGSubJob, BOOK = window.GoRPGBook, P2 = Math.PI * 2;
  const CFG = { FEE: 100000, NEED: WP.MAX, KILL: 1, SKILL: 1, BOSS: 20, GAP: 15 }, PMAX = 50, SUM = Array.from({ length: PMAX + 1 }, (_, n) => Math.round(10000 * (n / PMAX) ** 1.6)), NEED = [0, 20, 40], RATE = [3.6, 4.2, 4.8];
  const COL = ['#FFB45A', '#8FD8FF'];   // 첫째 · 둘째 직업의 색
  const JOB = {
    sw: [
      { n: '검성', d: '칼 한 자루에 모든 것을 걸고 끝없이 몰아쳐요', s: { dmg: 6, crit: 5 }, top: { critD: 15 }, k: [
        ['초승달 검기', '#FFE9A0', 'light', 5, 4, 'volley', { n: 1, v: 560, len: 400, r: 46, dr: 'moon', w: 190 }, '칼끝에서 커다란 초승달 검기가 날아가 길 위의 적을 모두 베어요'],
        ['눈 깜짝할 여섯 칼', '#FFF6D0', 'light', 8, 5, 'sweep', { n: 6, gap: 0.1, r: 140 }, '앞의 적을 눈 깜짝할 사이에 여섯 번 베어요'],
        ['만 자루의 검', '#FFD23F', 'light', 12, 8, 'fall', { n: 9, gap: 0.1, spread: 95, r: 82, im: 'w', w: 110, k: 1.1 }, '하늘에 뜬 검 아홉 자루가 적에게 쏟아져 내려요']] },
      { n: '수호검사', d: '동료와 마을 앞을 지키는 굳센 검사예요', s: { cut: 6, hp: 6 }, top: { cut: 4, hp: 4 }, k: [
        ['지키겠다는 맹세', '#9AD8FF', 'light', 26, 5, 'buff', { T: 10, cut: 0.2, guard: 0.12, say: '물러서지 않아요!', im: 'aura' }, '10초 동안 받는 피해 −20%, 최대 체력의 12%만큼 피해를 대신 막아요'],
        ['내리꽂는 큰 검', '#BFE8FF', 'light', 9, 6, 'burst', { r: 125, im: 'w', w: 230, stun: 1, big: 1 }, '커다란 검이 적의 머리 위로 내리꽂혀요. 1초 동안 기절해요'],
        ['빛의 터', '#FFE9A0', 'light', 14, 8, 'field', { T: 6, every: 0.5, r: 150, me: 1, cure: 0.02, slow: 1 }, '내 둘레에 6초 동안 빛의 터가 생겨요. 나는 1초마다 체력 4%를 회복하고 적은 느려지고 다쳐요']] }],
    st: [
      { n: '대마도사', d: '불과 별을 부려 한꺼번에 쓸어 버려요', s: { mag: 8, critD: 10 }, top: { dmg: 6 }, k: [
        ['큰 별 떨구기', '#FF9A4A', 'fire', 6, 5, 'burst', { r: 130, im: 's_fire', w: 230, drop: 1, big: 1 }, '불타는 큰 별이 적의 머리 위로 떨어져 터져요'],
        ['마력 쏟아내기', '#B48CFF', 'dark', 9, 7, 'ray', { len: 390, w: 44, n: 7 }, '모은 마력을 한 줄기로 쏟아내요. 일직선의 적이 일곱 번 맞아요'],
        ['별의 마지막 밤', '#FFD0F0', 'light', 13, 9, 'fall', { n: 10, gap: 0.09, spread: 110, r: 88, im: 's_light', w: 130, els: ['fire', 'light', 'dark'], k: 1.15 }, '세 가지 빛깔의 별 열 개가 밤하늘에서 쏟아져요']] },
      { n: '현자', d: '마나의 흐름을 읽어 돌보고 늦추어요', s: { mpr: 40, cd: 6 }, top: { cd: 5 }, k: [
        ['마르지 않는 샘', '#8FF0C0', 'water', 18, 5, 'heal', { hp: 0.25 }, '맑은 샘물로 체력 25%를 바로 회복해요. 마을에서도 쓸 수 있어요'],
        ['깨우침의 빛', '#FFF0B0', 'light', 9, 6, 'burst', { me: 1, r: 170, im: 'aura', w: 120, slow: 2.5 }, '내 둘레로 밝은 빛이 퍼져요. 맞은 적은 2.5초 동안 느려져요'],
        ['멈춰 가는 시간', '#9AA8FF', 'dark', 14, 8, 'field', { T: 6, every: 0.5, r: 140, slow: 1.5, pull: 60 }, '적이 있는 곳의 시간을 6초 동안 늦춰요. 안에 있는 적은 느려지고 가운데로 끌려가요']] }],
    bw: [
      { n: '신궁', d: '백 걸음 밖의 버들잎도 맞히는 활의 달인이에요', s: { crit: 7, critD: 12 }, top: { dmg: 6 }, k: [
        ['바위 꿰뚫는 화살', '#FFE27A', 'thunder', 5, 4, 'volley', { n: 1, v: 1150, len: 460, r: 26, dr: 'arrow', w: 130 }, '아주 빠른 화살 한 대가 일직선의 적을 모두 꿰뚫어요'],
        ['불새 화살', '#FF8A4A', 'fire', 9, 6, 'volley', { n: 1, v: 480, len: 440, r: 60, dr: 'bird', w: 230, boom: 110 }, '화살이 커다란 불새가 되어 날아가며 길 위의 적을 태워요'],
        ['하늘 가득 화살', '#DCEBFF', 'light', 12, 8, 'fall', { n: 14, gap: 0.06, spread: 100, r: 72, im: 'arrow', w: 120, k: 1.25 }, '화살 열네 대가 소나기처럼 쏟아져요']] },
      { n: '바람 사수', d: '바람을 타고 달리며 쉬지 않고 쏘아요', s: { spd: 10, dmg: 4 }, top: { crit: 7 }, k: [
        ['쫓아가는 바람 화살', '#9CF0D0', 'wind', 5, 4, 'volley', { n: 4, gap: 0.08, turn: 0.35, v: 480, len: 640, r: 24, dr: 'arrow', w: 92, home: 1 }, '바람을 탄 화살 네 대가 적을 쫓아가요'],
        ['질풍 걸음', '#B8FFE0', 'wind', 26, 5, 'buff', { T: 12, f: s => { s.spd += 20; s.crit += 8; }, say: '바람보다 빨라요!', im: 's_wind' }, '12초 동안 이동 속도 +20%, 치명타 확률 +8%'],
        ['회오리 과녁', '#8FE8C8', 'wind', 13, 8, 'field', { T: 5, every: 0.4, r: 135, pull: 130, slow: 1 }, '회오리가 5초 동안 적을 한가운데로 빨아들이며 때려요']] }],
    sp: [
      { n: '창기대장', d: '맨 앞에서 창을 겨누고 돌격하는 기병 대장이에요', s: { dmg: 7, spd: 6 }, top: { crit: 7 }, k: [
        ['맨 앞의 돌격', '#FFD27A', 'light', 7, 5, 'rush', { len: 270, end: 105, stun: 0.6 }, '창을 겨누고 내달려요. 멈춘 자리가 크게 터지고 적은 0.6초 동안 기절해요'],
        ['소나기 창끝', '#BFE8FF', 'water', 8, 5, 'thrust', { n: 7, gap: 0.09, len: 215, w: 42 }, '창끝이 소나기처럼 일곱 번 쏟아져요'],
        ['솟구치는 물기둥', '#5AC8FF', 'water', 12, 7, 'erupt', { n: 6, step: 58, r: 84, k: 1.0, stun: 0.5 }, '창으로 땅을 찌르면 물기둥 여섯 개가 앞으로 나아가며 솟아올라요']] },
      { n: '철벽 창수', d: '빽빽한 창의 벽으로 한 걸음도 내주지 않아요', s: { cut: 6, pdef: 3 }, top: { hp: 8 }, k: [
        ['창의 벽', '#E0E8FF', 'earth', 9, 5, 'burst', { me: 1, r: 135, im: 'w', w: 120, ring: 8, push: 60, guard: 0.1 }, '둘레에 창을 세워 적을 밀어내고, 10초 동안 최대 체력의 10%만큼 피해를 대신 막아요'],
        ['쓸어 내는 긴 창', '#FFE0A0', 'wind', 8, 5, 'sweep', { n: 2, gap: 0.22, r: 185 }, '긴 창을 좌우로 크게 휘둘러 앞을 쓸어 내요'],
        ['깃발 아래 뭉치기', '#FF8A6A', 'fire', 14, 8, 'field', { T: 7, every: 0.5, r: 150, me: 1, im: 'w', cut: 0.15 }, '창 깃발을 꽂아요. 7초 동안 둘레의 적이 불길에 다치고 나는 받는 피해가 15% 줄어요']] }],
    ax: [
      { n: '광전사', d: '몸을 돌보지 않고 도끼를 휘둘러요', s: { dmg: 9 }, top: { crit: 7 }, k: [
        ['붉은 함성', '#FF6A5A', 'blood', 26, 5, 'buff', { T: 12, f: s => { s.dmg += 15; }, say: '으라차차!', hit: 120, im: 's_fire', k: 0.2 }, '12초 동안 주는 피해 +15%. 외치는 순간 둘레의 적이 다쳐요'],
        ['멈추지 않는 도끼', '#FF9A5A', 'fire', 8, 5, 'spin', { T: 1.6, n: 6, r: 125 }, '도끼를 들고 여섯 바퀴를 돌아요. 도는 동안에도 걸을 수 있어요'],
        ['땅을 찢는 한 방', '#FF4A3A', 'blood', 12, 8, 'burst', { r: 160, im: 'w', w: 240, big: 1, stun: 0.8 }, '온 힘을 모아 내리찍어요. 넓게 터지고 적은 0.8초 동안 기절해요']] },
      { n: '파쇄장', d: '바위도 성문도 부수는 무거운 일꾼 장수예요', s: { critD: 16, hp: 4 }, top: { cut: 5 }, k: [
        ['바위 가르기', '#E8B870', 'earth', 7, 5, 'erupt', { n: 5, step: 50, r: 78, k: 1 }, '도끼로 땅을 찍으면 뾰족한 바위가 앞으로 줄지어 솟아요'],
        ['되돌아오는 큰 도끼', '#FFC88A', 'earth', 8, 5, 'volley', { n: 1, v: 560, len: 320, r: 48, dr: 'w', w: 130, back: 1 }, '커다란 도끼가 빙글빙글 날아갔다가 돌아오며 한 번 더 때려요'],
        ['산 떨구기', '#D8A060', 'earth', 13, 8, 'burst', { r: 165, im: 'p_rock', w: 330, drop: 1, big: 1, stun: 1 }, '산만 한 바위가 적의 머리 위로 떨어져요. 1초 동안 기절해요']] }],
    dg: [
      { n: '그림자 자객', d: '그림자에서 나타나 급소만 노려요', s: { crit: 8, critD: 8 }, top: { critD: 15 }, k: [
        ['등 뒤의 칼끝', '#B08CFF', 'dark', 6, 4, 'rush', { len: 230, end: 75 }, '그림자가 되어 적을 뚫고 지나가며 베어요. 멈춘 자리에서 한 번 더 베어요'],
        ['그림자 여섯 칼', '#C8A0FF', 'dark', 8, 6, 'strikes', { n: 6, gap: 0.11, r: 300 }, '그림자가 가까운 적들을 옮겨 다니며 여섯 번 찔러요'],
        ['달 없는 밤', '#8A5AE0', 'dark', 13, 8, 'field', { T: 4, every: 0.33, r: 135, slow: 1.5, slash: 1 }, '적이 있는 곳이 4초 동안 캄캄해지고 어둠 속에서 칼날이 쏟아져요']] },
      { n: '바람칼 도적', d: '날렵하게 치고 빠지는 재주꾼이에요', s: { spd: 12, dmg: 4 }, top: { crit: 7 }, k: [
        ['단검 부채', '#DCEBFF', 'wind', 5, 4, 'volley', { n: 7, turn: 0.13, v: 700, len: 300, r: 22, dr: 'w', w: 46, k: 1.5 }, '단검 일곱 자루를 부채꼴로 던져요'],
        ['칼바람 맴돌기', '#A8F0D8', 'wind', 8, 5, 'spin', { T: 1.3, n: 7, r: 110 }, '바람처럼 맴돌며 둘레의 적을 일곱 번 베어요'],
        ['연막 속으로', '#C8D8FF', 'wind', 24, 6, 'buff', { T: 8, cut: 0.3, f: s => { s.spd += 15; s.crit += 10; }, hit: 150, say: '안 보이죠?', im: 'p_smoke', k: 0.35 }, '연막을 터뜨려 둘레의 적을 다치게 해요. 8초 동안 받는 피해 −30%, 이동 속도 +15%, 치명타 확률 +10%']] }],
    gn: [
      { n: '명포수', d: '숨을 멈추고 단 한 발로 끝내요', s: { critD: 18, crit: 4 }, top: { dmg: 6 }, k: [
        ['숨 멈춘 한 발', '#FFE27A', 'thunder', 6, 4, 'volley', { n: 1, v: 1500, len: 520, r: 24, dr: 's_bullet', w: 190 }, '숨을 멈추고 쏜 총알이 아주 멀리까지 꿰뚫고 날아가요'],
        ['이어 쏘기', '#FFC46A', 'fire', 8, 5, 'volley', { n: 6, gap: 0.1, v: 1100, len: 400, r: 24, dr: 's_bullet', w: 110 }, '한곳을 겨누고 여섯 발을 이어서 쏘아요'],
        ['천 걸음 저격', '#FFF0C0', 'light', 12, 8, 'ray', { len: 460, w: 34, n: 1 }, '멀리 있는 적까지 한 줄기 빛으로 꿰뚫어요']] },
      { n: '포격대장', d: '큰 포를 앞세워 땅을 뒤흔들어요', s: { dmg: 7, cd: 3 }, top: { dmg: 5 }, k: [
        ['불꽃 산탄', '#FFB050', 'fire', 5, 4, 'volley', { n: 9, turn: 0.1, v: 820, len: 250, r: 20, dr: 's_bullet', w: 70, k: 1.5 }, '아홉 발의 산탄을 한꺼번에 퍼부어요'],
        ['큰 포탄', '#FF9A3D', 'fire', 8, 6, 'lob', { r: 135 }, '커다란 포탄을 던져 넓게 터뜨려요'],
        ['하늘을 덮는 포격', '#FF6A3D', 'fire', 13, 8, 'fall', { n: 8, gap: 0.13, spread: 105, r: 98, im: 's_fire', w: 130, k: 1.1, shake: 5 }, '포탄 여덟 발이 잇따라 떨어져 땅을 뒤흔들어요']] }],
    bo: [
      { n: '봉술 사범', d: '봉 하나로 천 가지 수를 펼치는 사범이에요', s: { dmg: 6, cd: 5 }, top: { crit: 7 }, k: [
        ['도는 봉', '#FFE0A0', 'earth', 7, 4, 'spin', { T: 1.4, n: 6, r: 120 }, '봉을 풍차처럼 돌리며 둘레의 적을 여섯 번 때려요'],
        ['길어지는 봉', '#FFD27A', 'light', 8, 5, 'thrust', { n: 3, gap: 0.2, len: 330, w: 48 }, '봉이 쭉 길어져 먼 적까지 세 번 찔러요'],
        ['하늘 기둥 내리기', '#FFC23D', 'earth', 12, 8, 'burst', { r: 145, im: 'w', w: 300, big: 1, stun: 1 }, '기둥처럼 커진 봉이 하늘에서 떨어져요. 1초 동안 기절해요']] },
      { n: '무승', d: '몸과 마음을 닦아 쉽게 쓰러지지 않아요', s: { hp: 10, cut: 4 }, top: { cut: 5 }, k: [
        ['쇠보다 단단한 몸', '#FFE27A', 'light', 28, 5, 'buff', { T: 10, cut: 0.25, cure: 0.1, say: '흔들리지 않아요!', im: 'aura' }, '체력 10%를 회복하고 10초 동안 받는 피해 −25%'],
        ['산사의 종소리', '#E8C88A', 'light', 10, 6, 'burst', { me: 1, r: 175, im: 'bell', w: 150, stun: 1 }, '큰 종이 울려 퍼져요. 둘레의 적이 1초 동안 기절해요'],
        ['백여덟 번의 손', '#FFD98A', 'light', 12, 8, 'volley', { n: 9, gap: 0.08, turn: 0.07, v: 760, len: 330, r: 34, dr: 'fist', w: 110, k: 1.1 }, '빛나는 주먹 아홉 개가 잇따라 날아가요']] }],
    db: [
      { n: '검무가', d: '두 칼로 춤추듯 꽃잎을 흩날려요', s: { crit: 7, spd: 6 }, top: { crit: 6 }, k: [
        ['꽃잎 칼춤', '#FFB0D0', 'light', 7, 4, 'spin', { T: 1.4, n: 7, r: 115, bit: 'p_petal' }, '꽃잎과 함께 춤추며 둘레의 적을 일곱 번 베어요'],
        ['쌍나비 날리기', '#D8A0FF', 'wind', 7, 5, 'volley', { n: 2, turn: 0.3, v: 480, len: 300, r: 34, dr: 'p_fly', w: 100, back: 1, k: 1.15 }, '나비 두 마리가 날아갔다가 돌아오며 적을 베어요'],
        ['꽃비 내리는 무대', '#FF9AC8', 'light', 13, 8, 'field', { T: 5, every: 0.35, r: 150, me: 1, slash: 1, bit: 'p_petal' }, '5초 동안 내 둘레에 꽃비가 내리며 칼날이 적을 베어요']] },
      { n: '폭풍 쌍검객', d: '번개처럼 두 번, 폭풍처럼 다시 베어요', s: { dmg: 8 }, top: { critD: 15 }, k: [
        ['두 칼 가위 베기', '#9AE0FF', 'thunder', 5, 4, 'sweep', { n: 2, gap: 0.12, r: 145, cross: 1 }, '두 칼을 엇갈려 크게 베어요'],
        ['번개 다섯 걸음', '#FFE45C', 'thunder', 8, 6, 'strikes', { n: 5, gap: 0.13, r: 310, zap: 1 }, '번개가 되어 가까운 적들을 다섯 번 베어요'],
        ['폭풍의 한가운데', '#8FC8FF', 'wind', 13, 8, 'field', { T: 5, every: 0.35, r: 155, follow: 1, pull: 70, slash: 1 }, '5초 동안 폭풍이 나를 따라다니며 적을 끌어와 베어요']] }],
    md: [
      { n: '월도 대장군', d: '큰 칼 한 번에 전장의 길이 열려요', s: { dmg: 7, hp: 4 }, top: { critD: 15 }, k: [
        ['전장 쓸어 내기', '#FFD27A', 'earth', 7, 5, 'sweep', { n: 1, r: 165, full: 1, w: 1.3 }, '월도를 크게 한 바퀴 휘둘러 둘레의 적을 모두 베어요'],
        ['대장군의 호령', '#FFC23D', 'light', 26, 5, 'buff', { T: 14, f: s => { s.dmg += 12; s.spd += 8; }, hit: 150, say: '나를 따르라!', im: 'aura', k: 0.25 }, '14초 동안 주는 피해 +12%, 이동 속도 +8%. 호령 소리에 둘레의 적이 다쳐요'],
        ['물결 타는 용', '#5AC8FF', 'water', 12, 8, 'erupt', { n: 7, step: 56, r: 92, im: 'wave', k: 1 }, '용의 기운이 큰 물결이 되어 앞을 휩쓸어요']] },
      { n: '달빛 무사', d: '달이 뜬 밤에 조용히 칼을 드는 무사예요', s: { crit: 6, mpr: 25 }, top: { crit: 7 }, k: [
        ['반달 날리기', '#A8D0FF', 'ice', 6, 4, 'volley', { n: 3, turn: 0.28, v: 520, len: 330, r: 38, dr: 'moon', w: 140, k: 1.6 }, '달빛 반달 세 개를 부챗살처럼 날려요'],
        ['달그림자 밟기', '#C0B0FF', 'dark', 8, 6, 'strikes', { n: 5, gap: 0.14, r: 300 }, '달그림자를 밟고 적들 사이를 오가며 다섯 번 베어요'],
        ['보름달 떨구기', '#FFF0B0', 'ice', 13, 8, 'burst', { r: 160, im: 'aura', w: 300, drop: 1, big: 1, slow: 3 }, '커다란 보름달이 떨어져 터져요. 맞은 적은 3초 동안 느려져요']] }],
    pg: [
      { n: '타격대장', d: '무거운 편곤으로 한 대씩 확실하게 때려요', s: { dmg: 6, critD: 10 }, top: { dmg: 5 }, k: [
        ['세 번 후려치기', '#FFC88A', 'earth', 6, 4, 'sweep', { n: 3, gap: 0.17, r: 145, blunt: 1 }, '편곤을 세 번 세게 후려쳐요'],
        ['땅울림 치기', '#E8B060', 'earth', 9, 6, 'burst', { me: 1, r: 155, im: 'w', w: 130, stun: 1 }, '땅을 내리쳐 크게 울려요. 둘레의 적이 1초 동안 기절해요'],
        ['철퇴 폭풍', '#FF9A5A', 'fire', 12, 8, 'spin', { T: 2.2, n: 9, r: 140 }, '사슬을 길게 풀어 아홉 번 휘돌려요']] },
      { n: '뇌격 무사', d: '편곤 끝에 벼락을 실어 내리쳐요', s: { crit: 6, cd: 4 }, top: { crit: 6 }, k: [
        ['벼락 네 줄기', '#FFE45C', 'thunder', 6, 5, 'fall', { n: 4, gap: 0.14, spread: 50, r: 78, im: 'zap', k: 1.05 }, '벼락 네 줄기가 적에게 내리꽂혀요'],
        ['튀는 번개 사슬', '#B8D0FF', 'thunder', 8, 6, 'strikes', { n: 6, gap: 0.08, r: 320, zap: 1, chain: 1 }, '번개가 적에게서 적에게로 여섯 번 튀어요'],
        ['벼락 우리', '#FFD23F', 'thunder', 13, 8, 'field', { T: 4, every: 0.35, r: 135, bind: 1, zap: 1 }, '벼락으로 된 우리에 적을 가둬요. 처음 1초는 꼼짝 못 하고 4초 동안 감전돼요']] }],
    sr: [
      { n: '그림자 닌자', d: '연기처럼 사라졌다가 표창과 함께 나타나요', s: { crit: 7, spd: 6 }, top: { critD: 15 }, k: [
        ['쉴 새 없는 표창', '#C8D0FF', 'dark', 5, 4, 'volley', { n: 7, gap: 0.06, turn: 0.04, v: 760, len: 340, r: 24, dr: 'w', w: 52, k: 1.05 }, '표창 일곱 개를 쉴 새 없이 던져요'],
        ['연기 바꿔치기', '#B0A0E0', 'dark', 20, 5, 'buff', { T: 6, cut: 0.35, f: s => { s.crit += 12; }, hit: 140, say: '여기예요!', im: 'p_smoke', k: 0.5 }, '몸 대신 연기를 터뜨려 둘레의 적을 다치게 해요. 6초 동안 받는 피해 −35%, 치명타 확률 +12%'],
        ['집채만 한 표창', '#9A7AE8', 'dark', 12, 8, 'volley', { n: 1, v: 430, len: 340, r: 72, dr: 'w', w: 230, back: 1 }, '집채만 한 표창이 날아갔다가 돌아오며 길 위의 적을 두 번 갈라요']] },
      { n: '비도 명인', d: '손을 떠난 칼날이 모두 과녁에 꽂혀요', s: { dmg: 7, crit: 3 }, top: { dmg: 6 }, k: [
        ['돌아오는 세 칼날', '#DCEBFF', 'ice', 6, 4, 'volley', { n: 3, turn: 0.2, v: 560, len: 280, r: 30, dr: 'w', w: 64, back: 1, k: 1.3 }, '칼날 세 개가 날아갔다가 손으로 돌아와요'],
        ['맴도는 비도', '#C0E8FF', 'ice', 8, 5, 'spin', { T: 2, n: 8, r: 105, sats: 4 }, '칼날 네 개가 내 둘레를 맴돌며 여덟 번 베어요. 움직이면서 쓸 수 있어요'],
        ['쇠비', '#B8C8E0', 'light', 12, 8, 'fall', { n: 13, gap: 0.07, spread: 100, r: 74, im: 'w', w: 54, spin: 1, k: 1.25 }, '칼날 열세 개가 비처럼 쏟아져요']] }],
    fs: [
      { n: '권왕', d: '두 주먹만으로 맨 위에 오른 사람이에요', s: { dmg: 8 }, top: { crit: 7 }, k: [
        ['여덟 번 몰아치기', '#FFB45A', 'fire', 6, 4, 'thrust', { n: 8, gap: 0.07, len: 130, w: 52, fist: 1 }, '두 주먹으로 여덟 번 몰아쳐요'],
        ['솟구치는 주먹', '#FF8A4A', 'fire', 8, 5, 'rush', { len: 150, end: 120, stun: 0.8 }, '파고들며 주먹을 올려쳐요. 둘레의 적이 0.8초 동안 기절해요'],
        ['왕의 한 주먹', '#FFD23F', 'thunder', 12, 8, 'volley', { n: 1, v: 620, len: 400, r: 74, dr: 'fist', w: 300, push: 40 }, '커다란 주먹이 앞으로 날아가며 적을 밀어내요']] },
      { n: '기공사', d: '숨을 고르고 몸 안의 기를 모아 터뜨려요', s: { cd: 6, hp: 5 }, top: { mpr: 30, hp: 4 }, k: [
        ['기 모으기', '#8FF0D8', 'light', 18, 2, 'heal', { hp: 0.16, mp: 0.16 }, '숨을 골라 체력 16%와 마나 16%를 회복해요. 마을에서도 쓸 수 있어요'],
        ['뻗어 나가는 기', '#6AD8FF', 'ice', 8, 6, 'ray', { len: 340, w: 46, n: 5 }, '두 손에 모은 기를 곧게 뻗어 다섯 번 때려요'],
        ['터져 나오는 기', '#A0F0FF', 'ice', 12, 8, 'burst', { me: 1, r: 185, im: 'bubble', w: 170, push: 50, big: 1 }, '몸 안의 기를 한꺼번에 터뜨려 둘레의 적을 밀어내요']] }],
    ks: [
      { n: '저승 사신', d: '저승의 명부를 든 것처럼 차갑게 거두어요', s: { critD: 12, crit: 4 }, top: { dmg: 6 }, k: [
        ['혼 베기', '#A070FF', 'dark', 6, 4, 'sweep', { n: 2, gap: 0.18, r: 170 }, '낫을 크게 두 번 휘둘러요. 사슬이 길어 멀리까지 닿아요'],
        ['저승의 손짓', '#8A5AE0', 'dark', 10, 6, 'field', { T: 4, every: 0.4, r: 135, pull: 150, slow: 1 }, '저승의 문이 4초 동안 열려 적을 한가운데로 끌어당겨요'],
        ['거두는 낫', '#C090FF', 'dark', 12, 8, 'volley', { n: 1, v: 440, len: 330, r: 70, dr: 'w', w: 220, back: 1 }, '거대한 낫이 날아갔다가 돌아오며 길 위의 모든 것을 거두어요']] },
      { n: '사슬 사냥꾼', d: '사슬로 붙잡아 절대 놓치지 않아요', s: { dmg: 6, cut: 3 }, top: { cut: 5 }, k: [
        ['사슬 낚아채기', '#C8D8E8', 'earth', 6, 4, 'hook', { len: 330 }, '사슬을 던져 걸린 적을 내 앞으로 끌어와요 (보스는 끌려오지 않아요)'],
        ['휘도는 긴 사슬', '#D8C8A0', 'wind', 8, 5, 'spin', { T: 1.5, n: 6, r: 150, chain: 1 }, '사슬을 길게 풀어 둘레를 여섯 번 휩쓸어요'],
        ['사슬 감옥', '#B0B8D0', 'earth', 13, 8, 'field', { T: 4.5, every: 0.45, r: 140, bind: 1.5, chain: 1 }, '땅에서 사슬이 솟아 적을 가둬요. 처음 1.5초는 꼼짝 못 하고 4.5초 동안 조여요']] }],
    fn: [
      { n: '풍백의 제자', d: '바람의 신에게 배운 대로 태풍을 부려요', s: { mag: 8, spd: 5 }, top: { dmg: 6 }, k: [
        ['바람 칼날 다섯', '#A8F0D0', 'wind', 5, 4, 'volley', { n: 5, turn: 0.16, v: 600, len: 320, r: 30, dr: 's_wind', w: 120, k: 1.5 }, '부채질 한 번에 바람 칼날 다섯 개가 퍼져 나가요'],
        ['걸어가는 회오리', '#8FE8C8', 'wind', 9, 6, 'erupt', { n: 7, step: 48, r: 88, im: 'vortex', k: 1 }, '회오리가 앞으로 걸어가며 길 위의 적을 일곱 번 휩쓸어요'],
        ['태풍의 눈', '#7AD8E8', 'wind', 13, 8, 'field', { T: 6, every: 0.4, r: 165, pull: 110, slow: 1 }, '적이 있는 곳에 6초 동안 태풍이 불어 모두 빨아들여요']] },
      { n: '선무가', d: '부채를 펴고 춤추며 기운을 북돋아요', s: { mpr: 35, hp: 5 }, top: { cut: 5 }, k: [
        ['산들바람 어루만지기', '#B8FFD8', 'wind', 17, 5, 'heal', { hp: 0.23, bit: 'p_leaf' }, '산들바람이 상처를 어루만져 체력 23%를 회복해요. 마을에서도 쓸 수 있어요'],
        ['학이 춤추는 자리', '#FFFFFF', 'wind', 9, 6, 'spin', { T: 1.8, n: 7, r: 140, bit: 'p_feather' }, '흰 학처럼 춤추며 깃털 바람으로 일곱 번 때려요'],
        ['신바람 한마당', '#FFD27A', 'light', 28, 7, 'buff', { T: 16, f: s => { s.atk *= 1.1; s.mag *= 1.1; s.mpRegen += 40; }, hit: 170, say: '얼씨구 좋다!', im: 'heal', k: 0.35 }, '16초 동안 공격력과 마력 +10%, 마나 회복 +40%. 흥에 겨운 바람에 둘레의 적이 다쳐요']] }]
  };
  /* ---------- 숫자와 글 ---------- */
  const SN = { dmg: v => `주는 피해 +${v}%`, crit: v => `치명타 확률 +${v}%`, critD: v => `치명타 피해 +${v}%`, atk: v => `공격력 +${v}%`, mag: v => `마력 +${v}%`, hp: v => `최대 체력 +${v}%`, pdef: v => `물리 방어 +${v}%`, spd: v => `이동 속도 +${v}%`, mpr: v => `마나 회복 +${v}%`, cut: v => `받는 피해 −${v}%`, cd: v => `스킬을 다시 쓰는 시간 −${v}%` };
  const r1 = v => Math.round(v * 10) / 10, words = (o, x) => Object.keys(o).map(k => SN[k](r1(o[k] * (x == null ? 1 : x)))), WS = WP.SIDS, F = n => Math.round(n).toLocaleString('ko-KR');
  const jobOf = k => { k = String(k); const w = k.slice(0, 2), p = +k[2]; return k.length === 3 && JOB[w] && JOB[w][p] ? { k, w, p, J: JOB[w][p] } : null; };
  const lvOf = c => { let n = 0; while (n < PMAX && (+c || 0) >= SUM[n + 1]) n++; return n; }, lv = (S, k) => lvOf(((S.mj || {}).pf || {})[k]), best = S => Math.max(0, ...Object.keys((S.mj || {}).pf || {}).map(k => lv(S, k)));
  const fix = o => { const r = { on: '', pf: {}, sk: '' }; if (!o || typeof o !== 'object' || Array.isArray(o)) return r; if (jobOf(o.on)) r.on = o.on; WS.forEach(w => [0, 1].forEach(p => { const v = Math.floor(+((o.pf || {})[w + p]) || 0); if (v > 0) r.pf[w + p] = Math.min(v, SUM[PMAX]); })); if (typeof o.sk === 'string') r.sk = o.sk.slice(0, 20); return r; };
  const held = (S, st) => { const j = jobOf((S.mj || {}).on); return j && ((st && st.wt) || 'fs') === j.w ? j : null; };
  function stat(S, s) {   // 직업의 힘 (그 무기를 들었을 때만)
    s.mjCut = s.mjCd = 0; const j = held(S, s); if (!j) return; const n = lv(S, j.k), x = n / PMAX, v = k => (j.J.s[k] || 0) * x + (n >= PMAX ? j.J.top[k] || 0 : 0), D = window.GoRPGData.STAT;
    s.dmg = r1(((1 + s.dmg / 100) * (1 + v('dmg') / 100) - 1) * 100); s.crit = r1(s.crit + v('crit')); s.critD = Math.round((s.critD + v('critD') / 100) * 100) / 100; s.spd = Math.min(D.spdMax || 100, r1(s.spd + v('spd'))); s.mpRegen = r1(s.mpRegen + v('mpr')); s.pdef = Math.min(D.defCap, r1(s.pdef + v('pdef')));
    s.atk = Math.round(s.atk * (1 + v('atk') / 100)); s.mag = Math.round(s.mag * (1 + v('mag') / 100)); s.hp = Math.round(s.hp * (1 + v('hp') / 100)); s.mjCut = v('cut') / 100; s.mjCd = v('cd') / 100;
  }

  /* ---------- 스킬 표 ---------- */
  const HITS = { volley: q => q.n * (q.back ? 2 : 1), sweep: q => q.n, thrust: q => q.n, fall: q => q.n, spin: q => q.n, strikes: q => q.n, ray: q => q.n, erupt: q => q.n, rush: () => 2, field: q => Math.floor((q.T - 0.1) / q.every) + 1 };
  const RULE = { volley: q => ({ r: Math.min(330, q.len * 0.85), aim: 1 }), sweep: q => (q.full ? { r: q.r * 0.85 } : { r: q.r * 0.85, aim: 1 }), thrust: q => ({ r: q.len * 0.85, aim: 1 }), fall: () => ({ r: 340 }), spin: q => ({ r: q.r * 0.85 }), strikes: q => ({ r: q.r * 0.9 }), ray: q => ({ r: q.len * 0.85, aim: 1 }), erupt: q => ({ r: q.n * q.step * 0.8, aim: 1 }), rush: q => ({ r: q.len * 0.85, aim: 1, move: 1, len: q.len }), field: q => ({ r: q.me || q.follow ? q.r * 0.8 : 330 }), burst: q => ({ r: q.me ? q.r * 0.8 : 330 }), lob: () => ({ r: 320 }), hook: q => ({ r: q.len * 0.85, aim: 1 }), buff: q => ({ r: q.hit ? q.hit * 0.9 : 300, own: 1 }), heal: () => ({ heal: 1 }) };
  const SPAN = { erupt: 0.58 };   // 줄지어 솟는 것은 한 적이 몇 번만 맞음 → 그만큼 한 번의 위력을 올림
  const ROWS = [];
  WS.forEach(w => JOB[w].forEach((J, p) => J.k.forEach((r, i) => {
    const [name, col, el, cd, mpP, mv, q, desc] = r, n = (HITS[mv] || (() => 1))(q), quiet = mv === 'heal' || (mv === 'buff' && !q.hit), tot = quiet ? 0 : RATE[i] * cd * (q.k || 1), pw = tot ? r1(tot / Math.max(1, n * (SPAN[mv] || 1))) : 0;
    const tx = !tot ? '' : mv === 'field' ? `${q.every}초마다 위력 ${pw}배` : n > 1 ? `위력 ${pw}배씩 ${({ 2: '두 ', 3: '세 ', 4: '네 ' })[n] || n}번` : `위력 ${pw}배`;
    if (q.f) SJ.EFF[`mj.${w}${p}${i}`] = q.f;
    ROWS.push({ id: `mj.${w}${p}${i}`, mj: 1, w, k: w + p, i, name, col, el, cd, mpP, mv, q, pw, tx, desc, R: RULE[mv](q), need: NEED[i], safe: mv === 'heal', job: J.n, f: C => { C.w = w; C.el = el; C.pw = pw; C.q = q; return MV[mv](C, q); } });
  })));
  const has = (S, id) => { const d = SB.BY[id]; return !!(d && S.mj && S.mj.on === d.k && lv(S, d.k) >= d.need); }, all = S => ROWS.filter(d => has(S, d.id));
  const step = (S, k) => { const c = Math.min(SUM[PMAX], ((S.mj || {}).pf || {})[k] || 0), n = lvOf(c); return n >= PMAX ? { n, have: 1, need: 1 } : { n, have: c - SUM[n], need: SUM[n + 1] - SUM[n] }; };
  SB.reg({ rows: ROWS, has, all, lvOf: (S, id) => lv(S, SB.BY[id].k), step: (S, id) => step(S, SB.BY[id].k) });

  /* ---------- 움직임 ---------- 그림은 fxreal.js 의 진짜 같은 효과와 손에 든 무기 그림 · H 는 subskill.js 의 도구 */
  let H = null, X = null; const FR = () => { const r = window.GoRPGFxReal; return r && r.ok() ? r : null; }, rnd = (a, b) => a + Math.random() * (b - a);
  const TINT = { light: null, fire: null, thunder: null, water: null, earth: null, wind: null, dark: null, ice: null, blood: null }, PAL = { light: ['#FFFFFF', '#FFF0B0', '#FFD23F'], fire: ['#FFF0A0', '#FF9A3D', '#E8502A'], thunder: ['#FFFFFF', '#FFE45C', '#8FB8FF'], water: ['#FFFFFF', '#BFE8FF', '#5AB8FF'], earth: ['#FFE0A0', '#C8A070', '#8A6A48'], wind: ['#FFFFFF', '#C8FFE8', '#7AE0B8'], dark: ['#E0C8FF', '#A070FF', '#5A2AA8'], ice: ['#FFFFFF', '#D8F4FF', '#8FD0FF'], blood: ['#FFC0B0', '#FF5A4A', '#A81A1A'] };
  const pal = el => PAL[el] || PAL.light, K1 = 1 / 0.64;   // K1: 효과 그림은 안에서 0.64배로 줄어듦 (skillsize.js)
  const imp = (x, y, r, el, a) => H.add({ T: 0.5, y: () => y + 30, drp: (c, o) => { const R = FR(); if (R) R.boom(c, el, x, y - 8, r, o.t / 0.5, a); else H.glow(c, x, y - 12, r, pal(el)[1], 0.8 - o.t * 1.6); } });
  const nick = (m, el, r) => { const x = m.x, y = m.y - m.spr.h * 0.45; if (H.O.length < 70) imp(x, y, r || 34, el, 0.9); };
  const cutFx = (x, y, w, rot, col, flipY, k) => H.add({ T: k || 0.3, y: () => y + 60, drp: (c, o) => { const R = FR(), u = o.t / (k || 0.3); if (!R || !R.flip(c, 'slash', x, y, w * K1, u, { rot, fy: flipY, col })) { c.save(); c.globalAlpha = 1 - u; c.strokeStyle = col; c.lineWidth = 7 * (1 - u) + 1; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, w * 0.36, rot - 1, rot + 1); c.stroke(); c.restore(); } } });
  const wpn = (c, C, x, y, h, rot, a) => H.wp(c, C.w, x, y, h, rot, a, C.g);
  const fxOn = C => (C.q.stun || C.q.slow || C.q.push ? m => { const q = C.q; if (q.stun) X.sj.bind(m, q.stun); if (q.slow) X.sj.slow(m, q.slow); if (q.push && H.lim(m)) { const p = C.me(), d = Math.hypot(m.x - p.x, m.y - p.y) || 1; X.moveMon(m, (m.x - p.x) / d * q.push, (m.y - p.y) / d * q.push); } } : null);
  const A = C => Math.atan2(C.dy, C.dx), side = C => (C.dx < 0 ? -1 : 1);
  const thing = (c, im, C, x, y, w, rot, a, z) => {   // 낱장 그림 하나 (무기 w · 벼락 zap · fxreal 의 그림 이름)
    if (im === 'w') return wpn(c, C, x, y, w, rot, a); const R = FR(); if (!R) return H.glow(c, x, y, w * 0.4, C.col, a == null ? 0.8 : a * 0.8); R.spr(c, im, x, y, w * K1, Object.assign({ rot, a }, z));
  };
  const MV = {
    volley(C, q) {
      H.pose(C, C.w === 'bw' ? 'bow' : C.w === 'gn' ? 'gun' : 'a', 300 + (q.gap || 0) * q.n * 1000); const on = fxOn(C), one = i => { const p = C.me(), a = A(C);
        if (C.w === 'gn') imp(p.x + C.dx * 40, p.y - 16 + C.dy * 40, 24, 'fire', 0.9);
        H.fly(C, { n: q.home ? i : 1, home: q.home, w: q.w, v: q.v, len: q.len, r: q.r, pow: C.pw, pierce: !q.home, back: q.back, turn: (i - (q.n - 1) / 2) * (q.turn || 0), spin: q.dr === 'w' ? 15 : 0, push: q.push, on, fxh: m => nick(m, C.el, q.r > 50 ? 60 : 34),
          dr: (c, o) => { const s = Math.min(1, o.d / 60 + 0.35), R = FR(), L = Math.cos(o.a) < 0; H.glow(c, o.x, o.yy, q.w * 0.45, C.col, 0.45); if (q.dr === 'w') { wpn(c, C, o.x, o.yy, q.w * s, o.r * (L ? -1 : 1), 1); if (R && q.w > 90) R.flip(c, 'slash', o.x, o.yy, q.w * 1.25 * K1, (o.t * 3.4) % 0.72, { rot: o.r * (L ? -1 : 1), col: C.col, a: 0.75 }); return; }
            if (!R) return; if (q.dr === 'moon') R.spr(c, 's_wind', o.x, o.yy, q.w * s * K1, { rot: o.a, fy: L, ax: 0.7, col: C.col }); else if (q.dr === 'arrow') { R.spr(c, 's_' + (C.el === 'thunder' ? 'light' : C.el), o.x, o.yy, q.w * 1.15 * K1, { rot: o.a, fy: L, ax: 0.8, a: 0.75 }); R.spr(c, 'arrow', o.x, o.yy, q.w * K1, { rot: o.a, fy: L, ax: 0.8 }); } else if (q.dr === 'p_fly') R.spr(c, 'p_fly', o.x, o.yy, q.w * (0.55 + 0.45 * Math.abs(Math.sin(o.t * 12))) * K1, { h: q.w * 0.74 * K1, col: C.col, rot: Math.sin(o.t * 6) * 0.3 }); else if (q.dr === 'bird') { if (!L) R.spr(c, 'bird', o.x, o.yy, q.w * s * K1, { rot: o.a + 0.1, ax: 0.62, sy: 0.85 + 0.15 * Math.sin(o.t * 22) }); else R.spr(c, 'bird', o.x, o.yy, q.w * s * K1, { rot: o.a + Math.PI - 0.1, fx: 1, ax: 0.62, sy: 0.85 + 0.15 * Math.sin(o.t * 22) }); } else R.spr(c, q.dr, o.x, o.yy, q.w * s * K1, { rot: o.a, fy: L, ax: 0.75, col: q.dr === 'fist' && C.el !== 'ice' ? C.col : null }); } });
      };
      for (let i = 0; i < q.n; i++) if (q.gap) H.wait(C, i * q.gap, () => one(i)); else one(i); H.shake(C, q.r > 50 ? 5 : 2);
    },
    sweep(C, q) {
      H.pose(C, 'a', 220 + q.n * (q.gap || 0) * 1000); const on = fxOn(C), a0 = A(C); for (let i = 0; i < q.n; i++) H.wait(C, i * (q.gap || 0), () => {
        const p = C.me(), s = i % 2 ? -1 : 1, rot = a0 + (q.cross ? s * 0.5 : rnd(-0.25, 0.25)), T = q.full ? 0.34 : 0.2; if (q.full) { H.area(C, p.x, p.y, q.r, C.pw, on); [0, 1, 2].forEach(n => H.wait(C, n * 0.07, () => { const b = a0 + n * P2 / 3, e = C.me(); cutFx(e.x + Math.cos(b) * q.r * 0.42, e.y - 22 + Math.sin(b) * q.r * 0.3, q.r * 1.25, b, C.col, false, 0.36); })); } else { H.cone(C, q.r, C.pw, on); cutFx(p.x + Math.cos(rot) * q.r * 0.46, p.y - 24 + Math.sin(rot) * q.r * 0.46, q.r * 1.3, rot, C.col, s < 0); }
        const fx = p.x + C.dx * q.r * 0.6, fy = p.y - 22 + C.dy * q.r * 0.6; if (q.blunt) imp(fx, fy + 10, 52, 'earth'); else H.fx(fx, fy, 8, pal(C.el), { max: 190, min: 40 }); H.shake(C, q.n > 3 ? 2 : 5);
        H.add({ T: T + 0.08, y: () => C.me().y + 22, drp: (c, o) => { const e = C.me(), k = Math.min(1, o.t / T), w = q.full ? a0 + k * P2 : a0 + s * (-1.25 + 2.5 * k), h = Math.min(120, q.r * 0.75); wpn(c, C, e.x + Math.cos(w) * h * 0.62, e.y - 24 + Math.sin(w) * h * 0.5, h, w, (T + 0.08 - o.t) * 12); } });
      });
    },
    thrust(C, q) {
      H.pose(C, q.fist ? 'punch' : 's', 200 + q.n * q.gap * 1000); const a = A(C); for (let i = 0; i < q.n; i++) H.wait(C, i * q.gap, () => {
        const p = C.me(), off = q.n > 4 ? ((i * 5) % 7 - 3) * 6 : 0, x0 = p.x - C.dy * off, y0 = p.y - 24 + C.dx * off; H.line(C, x0, y0, q.len, q.w, C.pw); H.shake(C, q.n > 4 ? 2 : 5); const T = 0.2;
        H.add({ T, y: () => p.y + 24, drp: (c, o) => { const k = o.t / T, e = Math.sin(Math.min(1, k * 1.5) * Math.PI / 2), R = FR(), L = C.dx < 0, tx = x0 + C.dx * q.len * e, ty = y0 + C.dy * q.len * e, al = 1 - k * k; if (R) R.spr(c, q.fist ? 'fist' : C.el === 'light' ? 's_light' : 's_' + C.el, tx, ty, (q.fist ? 100 : q.len * 0.85 * e + 30) * K1, { h: (q.fist ? 70 : q.w * 1.5) * K1, rot: a, fy: L, ax: 0.88, a: al * 0.95, col: q.fist ? C.col : null }); const h = q.fist ? 46 : Math.min(260, q.len * 0.85); if (!q.fist) wpn(c, C, tx - C.dx * h * 0.42, ty - C.dy * h * 0.42, h, a, al * 1.4); } });
        H.fx(x0 + C.dx * q.len * 0.9, y0 + C.dy * q.len * 0.9, 5, pal(C.el), { max: 160 });
      });
    },
    fall(C, q) {
      H.pose(C, 'c', 420); for (let i = 0; i < q.n; i++) H.wait(C, i * q.gap, () => {
        const t = C.t && !C.t.dead ? C.t : null, a = i * 2.4, d = i ? q.spread * Math.sqrt(i / q.n) * 0.66 : 0, x = (t ? t.x : C.tx) + Math.cos(a) * d, y = (t ? t.y : C.ty) + Math.sin(a) * d * 0.7, T = q.im === 'zap' ? 0.1 : 0.3, el = q.els ? q.els[i % q.els.length] : C.el, sl = side(C) * 0.35;
        H.add({ T: T + 0.28, y: () => y + 6, upd: o => { if (!o.hit && o.t >= T) { o.hit = 1; H.area(C, x, y, q.r, C.pw, fxOn(C)); imp(x, y, q.r * 0.72, el); H.shake(C, q.shake || 3); } }, drp: (c, o) => { const k = Math.min(1, o.t / T), e = k * k, al = o.t > T ? 1 - (o.t - T) / 0.28 : 1, R = FR(); H.shade(c, x, y, 12 + q.r * 0.25 * e, 0.3 * e); if (q.im === 'zap') { if (R && o.t >= T * 0.5) R.zap(c, x + 20, y - 300, x, y, al, null, 90); return; } const px = x - sl * (1 - e) * 300, py = y - 14 - (1 - e) * 300, rot = q.spin ? o.t * 24 : Math.PI / 2 - sl * 0.9; if (o.t <= T || q.im === 'w' || q.im === 'arrow') thing(c, q.im, C, px, py - (q.im === 'w' ? q.w * 0.25 : 0), q.w, rot, al, q.im === 'w' ? null : { ax: 0.85, col: q.els && el !== 'light' ? pal(el)[1] : null }); } });
      });
    },
    field(C, q) {
      H.pose(C, 'c', 420); const p0 = C.me(), at = () => (q.follow ? C.me() : q.me ? p0 : { x: C.tx, y: C.ty }), G0 = { light: 'aura', fire: 'ground', water: 'pool', ice: 'frostpad', dark: 'vortex', wind: 'vortex', earth: 'ring', thunder: 'aura' }[C.el], flat = ['vortex', 'aura'].includes(G0); if (q.cut && !C.g) X.sj.put(C.id, q.T, 1, C.id, { cut: q.cut });
      if (q.bind && !C.g) X.sj.near(C.tx, C.ty, q.r).forEach(m => X.sj.bind(m, q.bind));
      H.add({ T: q.T, k: 0.1, y: () => at().y - q.r * 0.55, upd: (o, dt) => {
        const p = at(); if (q.pull && !C.g) H.live().forEach(m => { const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy); if (d < q.r * 1.25 && d > 26 && H.lim(m)) X.moveMon(m, dx / d * q.pull * dt, dy / d * q.pull * dt); });
        if ((o.k -= dt) > 0) return; o.k += q.every; H.area(C, p.x, p.y, q.r, C.pw, q.slow ? m => X.sj.slow(m, q.slow) : null); if (q.cure && !C.g) H.trickle(q.cure);
        const a = rnd(0, P2), d = rnd(0.1, 0.75) * q.r, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * 0.62; if (q.slash) { cutFx(x, y - 22, q.r * 0.8, rnd(0, P2), C.col, Math.random() < 0.5); cutFx(p.x - Math.cos(a) * d, p.y - 22 - Math.sin(a) * d * 0.62, q.r * 0.7, rnd(0, P2), C.col); } else if (q.zap) { imp(x, y, 46, 'thunder'); H.add({ T: 0.16, y: () => y + 2, drp: (c, z) => { const R = FR(); if (R) R.zap(c, x + 14, y - 220, x, y, 1 - z.t / 0.2, null, 70); } }); } else if (!q.pull) imp(x, y, 46, C.el, 0.9);
      }, drp: (c, o) => {
        const p = at(), a = Math.min(1, o.t * 4, (q.T - o.t) * 2.2), R = FR(), g = Math.min(1, o.t * 4 + 0.3); if (!R) { H.glow(c, p.x, p.y, q.r, C.col, a * 0.5); return; } const w = q.r * 2.1 * g * K1;
        H.glow(c, p.x, p.y, q.r, C.col, a * 0.22); R.ring(c, p.x, p.y, q.r * g, q.r * 0.62 * g, C.col, a * 0.8); if (flat) R.spr(c, G0, p.x, p.y, w * 0.95, { sy: 0.62, rot: o.t * (q.pull ? 4.6 : 0.8), a: a * (C.el === 'light' ? 0.55 : 0.9), col: C.el === 'dark' ? null : C.col }); else R.spr(c, G0, p.x, p.y, w * 0.95, { h: w * 0.58, a: a * 0.9, col: C.el === 'earth' ? C.col : null });
        if (q.pull && C.el === 'wind') for (let i = 0; i < 4; i++) { const h = i * 24, z = 0.34 + i * 0.16; R.spr(c, 'vortex', p.x + Math.sin(o.t * 5 + i) * 6, p.y - 14 - h, w * z * 0.9, { sy: 0.4, rot: o.t * (9 - i), a: a * 0.75, col: C.col }); }
        if (q.chain) for (let i = 0; i < 6; i++) { const b = i * P2 / 6 + 0.3, x = p.x + Math.cos(b) * q.r * 0.85, y = p.y + Math.sin(b) * q.r * 0.53; R.chain(c, x, y, p.x + Math.cos(b + 2.1) * q.r * 0.7, p.y - 46 * g + Math.sin(b + 2.1) * q.r * 0.3, a, Math.sin(o.t * 7 + i) * 6); }
        if (q.im === 'w') wpn(c, C, p.x, p.y - 54, 130, -Math.PI / 2, a); if (q.bit) for (let i = 0; i < 12; i++) { const u = (o.t * 0.55 + i * 0.083) % 1, b = i * 2.4 + o.t; R.spr(c, q.bit, p.x + Math.cos(b) * q.r * (0.2 + (i % 5) * 0.17), p.y - 120 + u * 130 + Math.sin(b) * 20, 20 * K1, { rot: o.t * 3 + i, a: a * Math.min(1, (1 - u) * 4, u * 5) }); }
      } });
    },
    erupt(C, q) {
      H.pose(C, 'a', 460); const p = C.me(), on = fxOn(C), R0 = { earth: 'rockspike', ice: 'icespike', water: 'splash', fire: 'pillar' }[C.el]; H.shake(C, 5); for (let i = 0; i < q.n; i++) H.wait(C, 0.08 + i * 0.09, () => {
        const x = p.x + C.dx * (44 + i * q.step), y = p.y + C.dy * (44 + i * q.step), im = q.im || R0, sz = q.r * (1.5 + i * 0.07); H.area(C, x, y, q.r, C.pw, on); if (im === 'splash') imp(x, y - 10, q.r * 0.8, 'water'); H.fx(x, y - 8, 7, pal(C.el), { min: 50, max: 190, up: -90, g: 260 }); H.shake(C, 3);
        if (im !== 'splash') H.add({ T: 0.62, y: () => y + 8, drp: (c, o) => { const R = FR(); if (!R) return; const k = Math.min(1, o.t * 9), a = Math.min(1, (0.62 - o.t) * 4); if (im === 'vortex') for (let j = 0; j < 4; j++) R.spr(c, 'vortex', x + Math.sin(o.t * 14 + j) * 5, y - 8 - j * 24, sz * (0.55 + j * 0.2) * K1, { sy: 0.42, rot: o.t * 16, a: a * 0.85, col: C.col }); else R.spr(c, im, x, y + 14, sz * K1, { h: sz * (im === 'wave' ? 0.85 : 0.75) * k * K1, ay: 1, a, fx: im === 'wave' && C.dx < 0 }); } });
      });
    },
    rush(C, q) {
      const p0 = C.me(), on = fxOn(C); H.rush(C, q.len, { pow: C.pw, col: C.col, els: C.el === 'dark' ? 'dark' : C.el === 'water' ? 'water' : 'earth', on: m => { nick(m, C.el, 40); if (on) on(m); } }); for (let i = 0; i < 3; i++) cutFx(p0.x + C.dx * q.len * (0.25 + i * 0.28), p0.y - 24 + C.dy * q.len * (0.25 + i * 0.28), 110, A(C) + (i - 1) * 0.5, C.col, i % 2 > 0, 0.36);
      H.add({ T: 0.34, y: () => C.me().y + 20, drp: (c, o) => { const e = C.me(); wpn(c, C, e.x + C.dx * 46, e.y - 24 + C.dy * 46, 100, A(C), (0.34 - o.t) * 8); } }); H.wait(C, 0.36, () => { const e = C.g ? { x: p0.x + C.dx * q.len, y: p0.y + C.dy * q.len } : C.me(); H.area(C, e.x, e.y, q.end, C.pw, on); imp(e.x, e.y - 8, q.end * 0.9, C.el); H.shake(C, 6); });
    },
    strikes(C, q) {
      const p0 = C.me(), L = C.g ? [] : H.live().filter(m => X.mDist(m, p0.x, p0.y - 22) < q.r).sort((a, b) => X.mDist(a, p0.x, p0.y - 22) - X.mDist(b, p0.x, p0.y - 22)).slice(0, 4); if (!C.g && !L.length) return H.no('가까이에 적이 없어요'); H.pose(C, 'a', q.n * q.gap * 1000 + 200); let px = p0.x, py = p0.y - 24; if (!C.g) X.G.inv = Math.max(X.G.inv || 0, q.chain ? 0 : 0.5);
      for (let i = 0; i < q.n; i++) H.wait(C, i * q.gap, () => { let m = null; for (let j = 0; j < L.length && !m; j++) { const z = L[(i + j) % L.length]; if (!z.dead) m = z; } if (!C.g && !m) return; const x = m ? m.x : C.tx + Math.cos(i * 2.2) * 50, y = m ? m.y - m.spr.h * 0.45 : C.ty - 24 + Math.sin(i * 2.2) * 30, x0 = px, y0 = py, rot = rnd(0, P2); px = x; py = y; if (m) H.hit(C, m, C.pw);
        cutFx(x, y, 130, rot, C.col, i % 2 > 0); if (q.zap) imp(x, y, 44, 'thunder'); H.shake(C, 3); H.add({ T: 0.26, y: () => y + 60, drp: (c, o) => { const a = 1 - o.t / 0.26, R = FR(); if (q.zap && R) R.zap(c, x0, y0, x, y, a, null, 60); else if (Math.hypot(x - x0, y - y0) > 8) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.7; const g = c.createLinearGradient(x0, y0, x, y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, C.col); c.strokeStyle = g; c.lineWidth = 16 * a; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke(); c.restore(); } if (!q.chain) wpn(c, C, x + Math.cos(rot) * (20 - o.t * 90), y + Math.sin(rot) * (20 - o.t * 90), 76, rot, a * 1.6); } });
      });
    },
    ray(C, q) {
      const T = q.n > 1 ? q.n * 0.12 + 0.12 : 0.42; H.pose(C, C.w === 'gn' ? 'gun' : 'c', T * 1000); const a = A(C); for (let i = 0; i < q.n; i++) H.wait(C, 0.08 + i * 0.12, () => { const p = C.me(); H.line(C, p.x, p.y - 24, q.len, q.w, C.pw, m => nick(m, C.el)); H.shake(C, q.n > 1 ? 3 : 8); });
      H.add({ T, y: () => C.me().y + 26, drp: (c, o) => { const p = C.me(), k = Math.min(1, o.t * 10), z = Math.min(1, (T - o.t) * 7), R = FR(), x = p.x + C.dx * 26, y = p.y - 25 + C.dy * 26, L = q.len * k, h = q.w * (1.5 + 0.2 * Math.sin(o.t * 50)); H.glow(c, x, y, 46, C.col, z); if (R) { const n = { dark: 's_dark', ice: 's_blue', light: 's_light' }[C.el] || 's_light'; R.spr(c, n, x + C.dx * L, y + C.dy * L, L * 1.1 * K1, { h: h * 1.5 * K1, rot: a, fy: C.dx < 0, ax: 0.94, a: z }); } c.save(); c.translate(x, y); c.rotate(a); c.globalCompositeOperation = 'lighter'; [[C.col, 0.5, 1], [C.col, 0.75, 0.55], ['#FFFFFF', 0.95, 0.22]].forEach(([col, al, w]) => { c.globalAlpha = al * z; const g = c.createLinearGradient(0, -h * w / 2, 0, h * w / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -h * w * 0.2); c.lineTo(L * 0.16, -h * w / 2); c.lineTo(L, -h * w / 2); c.lineTo(L, h * w / 2); c.lineTo(L * 0.16, h * w / 2); c.lineTo(0, h * w * 0.2); c.fill(); }); c.restore(); } });
    },
    burst(C, q) {
      H.pose(C, 'c', 460); const p = C.me(), x = q.me ? p.x : C.tx, y = q.me ? p.y : C.ty, T = q.me ? 0.24 : 0.34, on = fxOn(C); if (q.guard && !C.g) X.sj.guard(X.ST().hp * q.guard * H.soft(C), 10, C.id);
      H.add({ T: T + 0.5, y: () => y + 6, upd: o => { if (!o.hit && o.t >= T) { o.hit = 1; H.area(C, x, y, q.r, C.pw, on); imp(x, y - 6, q.r * 0.95, C.el); X.Fx.shock(x, y - 10, y, q.big ? 1.2 : 0.8, C.col); H.fx(x, y - 12, q.big ? 34 : 20, pal(C.el), { min: 80, max: q.big ? 320 : 220, up: -60, g: 220 }); H.shake(C, q.big ? 10 : 6); } },
        drp: (c, o) => { const k = Math.min(1, o.t / T), e = k * k, al = o.t > T ? 1 - (o.t - T) / 0.5 : 1, R = FR(); if (R) R.ring(c, x, y, q.r * (o.t > T ? 1 : 0.4 + 0.6 * k), q.r * 0.62 * (o.t > T ? 1 : 0.4 + 0.6 * k), C.col, al * 0.8);
          if (q.ring) { for (let i = 0; i < q.ring; i++) { const b = i * P2 / q.ring; wpn(c, C, x + Math.cos(b) * 64 * k, y - 34 + Math.sin(b) * 38 * k, q.w, -Math.PI / 2 + Math.cos(b) * 0.35, al * k); } return; }
          if (q.me) { const big = o.t > T ? 1 + (o.t - T) * 1.6 : 0.5 + 0.5 * k; if (q.im === 'w') wpn(c, C, x + side(C) * 34, y - 60 + 40 * e, q.w, -Math.PI / 2 + side(C) * (0.2 + 1.5 * e), al); else thing(c, q.im, C, x, y - (q.im === 'bell' ? 96 : 26), q.w * big, q.im === 'bell' ? Math.sin(o.t * 22) * 0.14 : 0, al * 0.95, { col: q.im === 'bell' || q.im === 'bubble' ? null : C.col }); return; }
          H.shade(c, x, y, 16 + q.r * 0.4 * e, 0.35 * e); if (q.drop) { if (o.t <= T) { const sl = side(C) * 0.3; thing(c, q.im, C, x - sl * (1 - e) * 300, y - 20 - (1 - e) * 320, q.w * (0.7 + 0.3 * e), q.im === 's_fire' ? Math.PI / 2 - sl * 0.8 : o.t * 5, 1, q.im === 's_fire' ? { ax: 0.8 } : { col: q.im === 'aura' ? C.col : null }); if (q.im === 'aura') H.glow(c, x - sl * (1 - e) * 300, y - 20 - (1 - e) * 320, q.w * 0.5, C.col, 0.9); } } else { H.glow(c, x, y - 60, q.w * 0.4, C.col, al * 0.5); wpn(c, C, x, y - q.w * 0.4 - (1 - e) * 260, q.w, Math.PI / 2, al); } } });
    },
    spin(C, q) {
      H.pose(C, 'a', q.T * 1000); const n = q.sats || 1, h = q.sats ? 56 : Math.min(130, q.r * 0.95); H.add({ T: q.T, n: 0, y: () => C.me().y + 12, upd: o => { const p = C.me(); if (o.n < q.n && o.t >= o.n * q.T / q.n) { o.n++; H.area(C, p.x, p.y, q.r, C.pw, null); H.shake(C, 2); const b = o.t * q.n / q.T * P2; if (!q.sats) cutFx(p.x + Math.cos(b) * q.r * 0.4, p.y - 22 + Math.sin(b) * q.r * 0.26, q.r * 1.25, b, C.col, false, 0.32); } },
        drp: (c, o) => { const p = C.me(), a = Math.min(1, o.t * 9, (q.T - o.t) * 7), R = FR(), w = o.t * P2 * (q.sats ? 2 : q.n / q.T * 0.9); if (R) { R.ring(c, p.x, p.y - 12, q.r, q.r * 0.6, C.col, a * 0.55); if (C.el === 'wind' || C.el === 'fire') R.spr(c, 'vortex', p.x, p.y - 8, q.r * 1.9 * K1, { sy: 0.58, rot: w, a: a * 0.5, col: C.col }); }
          for (let i = 0; i < n; i++) { const b = w + i * P2 / n, d = q.sats ? q.r * 0.8 : h * 0.55 + (q.chain ? q.r * 0.3 : 8), x = p.x + Math.cos(b) * d, y = p.y - 24 + Math.sin(b) * d * 0.62; if (q.chain && R) R.chain(c, p.x, p.y - 24, x, y, a, 4); wpn(c, C, x, y, h, q.sats ? o.t * 20 : Math.atan2(Math.sin(b) * 0.62, Math.cos(b)), a); }
          if (q.bit && R) for (let i = 0; i < 10; i++) { const b = w * 0.7 + i * P2 / 10, d = q.r * (0.55 + 0.35 * Math.sin(i * 2 + o.t * 3)); R.spr(c, q.bit, p.x + Math.cos(b) * d, p.y - 30 + Math.sin(b) * d * 0.62 - (i % 3) * 14, (q.bit === 'p_feather' ? 30 : 20) * K1, { rot: b * 2, a }); } } });
    },
    lob(C, q) { H.lob(C, { im: 'bomb', w: 62, r: q.r, pow: C.pw, fire: 1, big: 1, spin: 6, T: 0.44 }); H.wait(C, 0.44, () => imp(C.tx, C.ty - 6, q.r, 'fire')); },
    hook(C, q) { H.hook(C, q.len, C.pw); const p = C.me(); cutFx(p.x + C.dx * 60, p.y - 24 + C.dy * 60, 120, A(C), C.col); },
    buff(C, q) {
      H.buff(C, q.T, q.say, q.cut ? { cut: q.cut } : null); const p = C.me(); if (!C.g) { if (q.guard) X.sj.guard(X.ST().hp * q.guard * H.soft(C), q.T, C.id); if (q.cure) H.cure(C, q.cure, 0); if (q.hit) H.area(C, p.x, p.y, q.hit, C.pw, null); } if (q.hit) { imp(p.x, p.y - 6, q.hit * 0.85, C.el, 0.9); H.shake(C, 5); }
      H.add({ T: 1, y: () => C.me().y + 6, drp: (c, o) => { const e = C.me(), a = Math.min(1, o.t * 6, (1 - o.t) * 2.4), R = FR(); if (!R) return; if (q.im === 'p_smoke') { for (let i = 0; i < 7; i++) { const b = i * P2 / 7; R.spr(c, 'p_smoke', e.x + Math.cos(b) * (20 + o.t * 70), e.y - 20 + Math.sin(b) * (12 + o.t * 40), 100 * K1, { a: a * 0.85, rot: b + o.t, col: C.el === 'dark' ? '#8A70C0' : null }); } return; } if (q.im === 'aura' || q.im === 'heal') R.spr(c, q.im, e.x, e.y - 26, (90 + o.t * 46) * K1, { a, col: C.col }); else for (let i = 0; i < 3; i++) { const b = o.t * 9 + i * P2 / 3; R.spr(c, q.im, e.x + Math.cos(b) * 40, e.y - 24 + Math.sin(b) * 22 - o.t * 24, 86 * K1, { rot: b + Math.PI / 2, a, col: C.col }); } wpn(c, C, e.x, e.y - 84 - o.t * 14, 66, -Math.PI / 2, a); } });
    },
    heal(C, q) { if (!C.g) H.cure(C, q.hp, q.mp || 0); H.add({ T: 1, y: () => C.me().y + 6, drp: (c, o) => { const e = C.me(), a = Math.min(1, o.t * 6, (1 - o.t) * 2), R = FR(); if (!R) return; R.spr(c, 'heal', e.x, e.y - 26, (96 + o.t * 40) * K1, { a, col: C.col }); R.spr(c, 'beam', e.x, e.y + 8, 110 * K1, { ay: 1, a: a * 0.6, col: C.col }); for (let i = 0; i < 8; i++) { const b = i * P2 / 8 + o.t * 2.4; R.spr(c, q.bit || (C.el === 'water' ? 'p_drop' : 'p_spark'), e.x + Math.cos(b) * 42, e.y - 12 - o.t * 60 + Math.sin(b) * 14, 18 * K1, { a, rot: b }); } } }); }
  };

  /* ---------- 엔진 ---------- X0: G · S() · ST() · sb(부직업 스킬 엔진) · float · say · restat · dirty · town() · wicon(무기, 단계) · redraw */
  function engine(X0) {
    const { G, Fx, float } = X0, S = () => X0.S(), mj = () => S().mj || (S().mj = fix(null)); X = X0.sb.X; H = X0.sb.H; let ask = null, chk = 0;
    const cur = () => jobOf(mj().on), wl = w => WP.lv(S(), w), url = id => SB.url(id);
    function gain(n) {
      const j = held(S(), X0.ST()); if (!j) return; const k = j.k, a = lv(S(), k); if (a >= PMAX) return; mj().pf[k] = Math.min(SUM[PMAX], (mj().pf[k] || 0) + n); X0.dirty(); const b = lv(S(), k); if (b === a) return; X0.restat(); float(G.px, G.py - 132, `${j.J.n} 숙련도 ${b}`, COL[j.p], b % 5 === 0);
      if (b >= PMAX) { Fx.levelUp(G.px, G.py); G.title = { t: 0, text: `${j.J.n}의 길을 끝까지 익혔어요`, sub: '이제 스승을 찾아가 가르침을 받을 수 있어요' }; X0.dirty(true); }
    }
    function choose(k) {
      const j = jobOf(k), V = X0.town(); if (!j || V.kind !== 'village' || mj().on === k || wl(j.w) < CFG.NEED) return; if (S().gold < CFG.FEE) { X0.say('골드가 모자라요', 2); return; } S().gold -= CFG.FEE; mj().on = k; if (window.GoRPGMasters) window.GoRPGMasters.sync(S()); X0.restat(); learn(); Fx.levelUp(G.px, G.py); G.flash = Math.max(G.flash || 0, 0.3);
      G.title = { t: 0, text: `전직! 「${j.J.n}」`, sub: `${WP.TYPE[j.w].name} · ${j.J.d}` }; X0.say(`${j.J.n}이(가) 됐어요. ${WP.TYPE[j.w].name}을(를) 들고 싸우면 직업 숙련도가 올라요`, 4.5); X0.dirty(true);
    }
    // 새로 쓸 수 있게 된 전직 스킬: 그 무기의 빈 칸에 넣고 알림 (S.mj.sk = 알린 데까지)
    function learn() {
      const s = S(); if (!s || !s.mj) return; const L = all(s), sig = s.mj.on + ':' + L.length; if (s.mj.sk === sig) return; const old = String(s.mj.sk || '').split(':'), nw = old[0] === s.mj.on ? L.slice(+old[1] || 0) : L; s.mj.sk = sig; SB.clean(s); X0.dirty(); if (!nw.length) return; const j = cur(), on = !!held(s, X0.ST()), wS = on ? s : null, W = !on && s.wsl && s.wsl[j.w];
      const A = wS ? s.slots : W && Array.isArray(W.s) ? W.s : null, put = nw.map(d => { if (!A || A.includes(d.id)) return 0; const i = A.findIndex(v => !v); if (i >= 0) A[i] = d.id; return i + 1; }), d = nw[nw.length - 1];
      X0.say(nw.length > 1 ? `${j.J.n}의 전직 스킬 ${nw.length}가지를 익혔어요! 스킬 창에서 기본 스킬 칸에 골라 넣어요` : `전직 스킬 「${d.name}」을(를) 익혔어요! ${put[0] ? `${put[0]}번 칸에 넣었어요` : '스킬 창에서 기본 스킬 칸에 넣어요'}`, 4.5);
    }
    /* ---------- 창 ---------- */
    const bar = k => { const q = step(S(), k); return { n: q.n, w: q.n >= PMAX ? 100 : Math.floor(q.have / q.need * 100), nx: q.n >= PMAX ? '끝까지 익혔어요' : `다음까지 ${F(Math.ceil(q.need - q.have))}점` }; }, pic = (w, s) => `<img src="${X0.wicon(w, 6)}" alt="" style="width:${s}px;height:${s}px;flex:none">`;
    const two = (w, tail) => `<div class="p3">${[0, 1].map(p => { const k = w + p, J = JOB[w][p], b = bar(k), me = mj().on === k; return `<div style="--c:${COL[p]}" class="${me ? 'on' : ''}"><img src="${url('mj.' + k + 2)}" alt="" style="width:44px;height:44px;border-radius:8px;flex:none"><div><em>${WP.TYPE[w].name} 전직</em><b>${J.n}${me ? ' <span style="font-size:12px;color:#FFD23F">지금</span>' : ''}</b><u><i style="width:${b.w}%"></i></u><small>${tail ? J.d : b.nx}</small></div><strong>${b.n}</strong></div>`; }).join('')}</div>`;
    // 스탯 창: 무기 숙련도에서 누른 무기의 두 직업
    function statHtml() {
      const w = JOB[G.mjW] ? G.mjW : '', j = cur(), n = w && wl(w); return `<div class="rg-sj"><p class="sub">지금 주직업(무기): ${j ? `<b style="color:${COL[j.p]}">${j.J.n} ${lv(S(), j.k)}</b> (${WP.TYPE[j.w].name})` : '<b>없음</b>'} · 위에서 무기를 누르면 그 무기의 두 직업과 숙련도가 나와요.</p>${w ? `<h4>${WP.TYPE[w].name} 직업 <small>${n >= CFG.NEED ? '마을 이장 댁 「주직업(무기)」에서 전직할 수 있어요' : `무기 숙련도 ${CFG.NEED}이 되면 전직해요 (지금 ${n})`}</small></h4>${two(w)}` : ''}</div>`;
    }
    const skills = k => `<ul class="rg-list">${ROWS.filter(d => d.k === k).map(d => { const ok = has(S(), d.id); return `<li class="rg-row"><img src="${url(d.id)}" alt="" style="width:46px;height:46px;border-radius:9px;border:2px solid ${d.col};flex:none"><span class="grow"><span class="nm">${d.name}</span><span class="ds">${d.desc}<br><b style="color:#9CE8FF">${SB.txt(d)}</b></span></span><span class="rg-mini${ok ? ' on' : ' ghost'}" style="cursor:default">${ok ? '익힘' : `숙련도 ${d.need}`}</span></li>`; }).join('')}</ul>`;
    const force = (J, n) => `<ul>${words(J.s, Math.max(0, n) / PMAX).map(t => `<li>${t}</li>`).join('')}<li class="${n >= PMAX ? '' : 'no'}">숙련도 50: ${words(J.top).join(', ')}</li></ul>`;
    // 스킬 창 「전직」
    function jobHtml() {
      const j = cur(); let h = '<div class="rg-sj">'; if (j) { const b = bar(j.k), on = !!held(S(), X0.ST()); h += `<section class="sjm" style="--c:${COL[j.p]}"><header>${pic(j.w, 52)}<div><em>${WP.TYPE[j.w].name} 전직</em><b>${j.J.n}</b><u><i style="width:${b.w}%"></i></u><small>${b.nx}</small></div><strong>${b.n}<small>/50</small></strong></header>${force(j.J, b.n)}</section>${on ? '' : `<p class="sub"><b style="color:#FFB36B">${WP.TYPE[j.w].name}을(를) 들어야</b> 직업의 힘과 전직 스킬을 쓸 수 있고 숙련도도 올라요.</p>`}<h4>전직 스킬 <small>「내 스킬」에서 기본 스킬 칸 1~5에 넣어 써요</small></h4>${skills(j.k)}<h4>숙련도 올리는 방법</h4><ol><li>${WP.TYPE[j.w].name}을(를) 들고 적 쓰러뜨리기 +${CFG.KILL}점, 보스 +${CFG.BOSS}점 (내 레벨보다 ${CFG.GAP} 넘게 낮은 적은 빼고)</li><li>전직 스킬로 쓰러뜨리면 +${CFG.SKILL}점 더</li><li>숙련도 50이 되면 스승에게서 스킬을 배울 수 있어요</li></ol>`; } else h += `<p class="rg-gtn">아직 주직업이 없어요. 무기 숙련도가 <b style="color:#FFD23F">${CFG.NEED}</b>이 되면 마을 <b>이장 댁 「주직업(무기)」</b>에서 그 무기의 두 직업 가운데 하나로 전직해요.</p>`;
      return h + `<h4>무기마다 두 직업</h4>${WS.map(w => `<p class="sub" style="margin:8px 0 0"><b style="color:#FFD23F">${WP.TYPE[w].name}</b> 숙련도 ${wl(w)}/${CFG.NEED}</p>${two(w, 1)}`).join('')}</div>`;
    }
    function chiefHtml() {   // 이장 댁 「주직업(무기)」
      const j = cur(), now = (X0.ST() && X0.ST().wt) || 'fs', L = WS.slice().sort((a, b) => (b === now) - (a === now) || (wl(b) >= CFG.NEED) - (wl(a) >= CFG.NEED) || wl(b) - wl(a));
      return `<div class="rg-sj"><div class="rg-sellall"><span>${j ? `지금 주직업(무기)은 <b style="color:${COL[j.p]}">${j.J.n}</b>이에요` : '아직 주직업이 없어요'} · 전직 비용 <b>${F(CFG.FEE)} G</b> · 가진 골드 ${F(S().gold)} G</span></div><p class="sub">무기 숙련도가 ${CFG.NEED}이 되면 그 무기의 두 직업 가운데 하나를 고를 수 있어요. 주직업은 하나만 가져요. 바꿀 때마다 같은 비용을 내고, 전에 익힌 직업 숙련도는 그대로 남아요.</p>${L.map(w => { const n = wl(w), ok = n >= CFG.NEED; return `<h4>${WP.TYPE[w].name} <small>숙련도 ${n}/${CFG.NEED}${ok ? '' : ` · ${CFG.NEED}이 되면 열려요`}${w === now ? ' · 지금 든 무기' : ''}</small></h4><ul class="rg-list">${[0, 1].map(p => { const k = w + p, J = JOB[w][p], me = mj().on === k, q = ask === k; return `<li class="rg-row" style="flex-wrap:wrap;border-color:${me ? COL[p] : ''}"><img src="${url('mj.' + k + 2)}" alt="" style="width:46px;height:46px;border-radius:9px;flex:none"><span class="grow"><span class="nm" style="color:${COL[p]}">${J.n} <small>숙련도 ${lv(S(), k)}</small></span><span class="ds">${J.d}<br>전직 스킬: ${J.k.map(r => r[0]).join(', ')}</span>${q ? `<span class="ds" style="color:#FFE9A0">${words(J.s).join(', ')} (숙련도 50일 때)<br>숙련도 50에서 더: ${words(J.top).join(', ')}</span>` : ''}</span>${me ? '<span class="rg-mini on">지금 주직업</span>' : !ok ? `<button type="button" class="rg-mini ghost" data-mjask="${k}">${q ? '접기' : '살펴보기'}</button>` : q ? `<button type="button" class="rg-mini warn" data-mjgo="${k}" ${S().gold >= CFG.FEE ? '' : 'disabled'}>${S().gold >= CFG.FEE ? `전직하기<br>${F(CFG.FEE)} G` : '골드 부족'}</button><button type="button" class="rg-mini ghost" data-mjask="${k}">취소</button>` : `<button type="button" class="rg-mini" data-mjask="${k}">고르기</button>`}${q ? `<div style="flex:1 0 100%">${skills(k)}</div>` : ''}</li>`; }).join('')}</ul>`; }).join('')}</div>`;
    }
    return {
      gain, learn, cur, statHtml, jobHtml, chiefHtml, take: src => (src && src.pvp ? 1 : 1 - (X0.ST().mjCut || 0)),
      click(d) { if (d.mjask) { ask = ask === d.mjask ? null : d.mjask; return true; } if (d.mjgo) { ask = null; choose(d.mjgo); return true; } if (d.mjw) { G.mjW = G.mjW === d.mjw ? '' : d.mjw; return true; } return false; },
      kill(m) { if (!held(S(), X0.ST()) || m.lvl < S().lv - CFG.GAP) return; gain((m.boss || (m.def || {}).kind === 'boss' ? CFG.BOSS : CFG.KILL) + (performance.now() - (m._mk || -1e9) < 4000 ? CFG.SKILL : 0)); m._mk = 0; },
      tick(dt) { if ((chk -= dt) <= 0) { chk = 0.5; learn(); } }
    };
  }
  const help = () => [WS.map(w => [`<b style="color:#FFD23F">${WP.TYPE[w].name}</b>`, JOB[w].map((J, p) => `<b style="color:${COL[p]}">${J.n}</b> ${J.d}`).join('<br>')]), [`무기 숙련도가 <b>${CFG.NEED}</b>이 되면 마을 <b>이장 댁 「주직업(무기)」</b>에서 그 무기의 두 직업 가운데 하나로 전직해요. 비용은 <b>100,000 G</b>이고, 언제든 같은 값으로 바꿀 수 있어요.`, '직업마다 숙련도가 따로 있고, 바꿔도 사라지지 않아요. 그 무기를 들고 적을 쓰러뜨리면 올라요.', '직업마다 <b>전직 스킬 3가지</b>가 있어요. 직업 숙련도 <b>0, 20, 40</b>에서 저절로 익히고 기본 스킬 칸 1~5에 넣어 써요. 그 무기를 들었을 때만 쓸 수 있고, 숙련도 50이 되면 시즌마다 정해진 무기 스킬과 융합할 수 있어요.', '직업 숙련도가 <b>50</b>이 되면 위인 <b>스승</b>을 찾아가 스승의 스킬을 배울 수 있어요.']];
  window.GoRPGMainJob = { SK: { MV, HITS, RULE, SPAN, H: () => H, X: () => X }, CFG, JOB, ROWS, SUM, PMAX, COL, jobOf, lvOf, lv, best, fix, held, stat, has, all, engine, help };
})();
