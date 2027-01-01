/* =========================================================
 * skillcom RPG — 부직업 기본 스킬 45개 (선생님 2027-01-01 12:09)
 *  「부직업 관련 기본스킬 만들어줘 · 기본 스킬 4칸에 무기든 부직업 스킬이든 골라서 착용 · 융합 칸 4개는 융합 스킬만 · 아직은 무기 스킬과 부직업 스킬의 융합은 넣지 말자」
 *  subjob.js 다음, game.js 앞에 부를 것 (서버 SQL 없음)
 *
 *  스킬 id = 'sb.<부직업><0~2>' (예 'sb.herb00' = 의원 첫째) · 첫째는 부직업을 받으면 바로 · 둘째(숙련도 20)와 셋째(40)는 마을 사람에게 배움 (subteach.js · S.sj.ln) · 그 부직업인 동안만 쓸 수 있음
 *  스킬의 숙련도 = 그 부직업의 숙련도 (따로 저장하지 않음) · 세기 = 공격력과 마력 가운데 높은 쪽 × 위력 × 숙련도 배수
 *  SK 한 줄 = [이름, 색, 다시 쓰는 시간, 마나 %, 위력 글, 설명, 자동 스킬 규칙, 하는 일(C)]
 *   C = { g 다른 사람이 쓴 것(그림만), me() 쓴 사람 자리, x y 쓴 자리(발), dx dy 방향, t 겨눈 적, tx ty 겨눈 자리, k 숙련도 배수, id }
 *  위력 기준: 1초에 3배쯤 (기본 스킬·스승의 스킬과 같은 자) · 묶거나 기절시키는 것은 조금 낮게
 *  원소가 없는 공격이라 무기 스킬과 섞이지 않고, 융합 재료가 되지 않음
 *  대전(선생님 2027-01-01 「모든 스킬 쓸 수 있게」): 상대는 스킬을 한 번 쓸 때 한 번만 맞고 세기는 pvOf, 묶기·느려짐·밀기·독은 사람에게 안 걸림, 켜 두는 효과와 보호막은 절반 (subjob.js)
 * ========================================================= */
(function () {
  'use strict';
  const SJ = window.GoRPGSubJob, D = window.GoRPGData, NEED = [0, 20, 40], EL = { herb: 'wind', hunt: 'earth', ore: 'fire', wood: 'earth', fish: 'water' }, P2 = Math.PI * 2;
  let H = null;   // 엔진이 켜지면 스킬이 쓰는 도구
  const r0 = (a, b) => a + Math.random() * (b - a);
  const SK = {
    /* 의원 */
    herb0: [
      ['기혈 침술', '#7CF0A0', 14, 5, '', '혈을 짚어 체력 22%를 바로 회복해요. 마을에서도 쓸 수 있어요', { heal: 1 }, C => { if (!C.g) H.cure(C, 0.22, 0); H.needles(C); }, 1],
      ['쑥뜸 연기', '#B8F08A', 14, 5, '0.5초마다 위력 3배', '5초 동안 쑥 연기가 나를 따라다녀요. 나는 1초마다 체력 3%를 회복하고 둘레의 적은 다쳐요', { r: 110, own: 1 }, C => H.aura(C, { T: 5, every: 0.5, r: 120, pow: 3, cure: 0.015, cols: ['rgba(190,230,120,', 'rgba(110,170,70,'] })],
      ['은침 날리기', '#DCEBFF', 6, 4, '위력 5배씩 다섯 개', '은침 다섯 개를 부채꼴로 던져요. 맞은 적은 1초 동안 굳어요', { r: 250, aim: 1 }, C => H.fan(C, 5, 0.17, { im: 'needle', w: 46, v: 720, len: 320, r: 20, pow: 5, pierce: 1, on: m => H.sj.bind(m, 1), tail: '#DCEBFF' })]],
    /* 약방 상인 */
    herb1: [
      ['약봉지 던지기', '#FFE27A', 5, 4, '위력 15배', '매운 약가루 봉지를 던져요. 터진 자리의 적이 3초 동안 느려져요', { r: 300 }, C => H.lob(C, { im: 'packet', w: 46, r: 95, pow: 15, cols: ['#FFF0A0', '#FFC840', '#E8902A', '#FFFFFF'], on: m => H.sj.slow(m, 3) })],
      ['기운 나는 보약', '#FFD23F', 30, 6, '', '15초 동안 주는 피해 +12%, 이동 속도 +10%', { r: 300, own: 1 }, C => H.buff(C, 15, '기운이 나요!'), 1],
      ['약장 쏟기', '#E0A868', 12, 7, '위력 7배씩 여섯 번', '커다란 약장 여섯 개가 적 둘레에 쏟아져요', { r: 330 }, C => H.rain(C, 6, 0.14, 78, { im: ['chest', 'packet'], w: 76, r: 82, pow: 7 })]],
    /* 독살 암살자 */
    herb2: [
      ['독침 세 발', '#C08CFF', 5, 4, '위력 4.2배씩 세 번', '독침을 빠르게 세 번 쏘아요. 맞은 적은 3초 동안 독에 걸려요', { r: 300, aim: 1 }, C => { for (let i = 0; i < 3; i++) H.wait(C, i * 0.11, () => H.fly(C, { im: 'dart', w: 50, v: 860, len: 380, r: 20, pow: 4.2, pierce: 1, off: (i - 1) * 9, on: m => H.venom(C, m, 0.35), tail: '#B06CFF' })); }],
      ['그림자 찌르기', '#8CFF7A', 7, 5, '위력 17배', '그림자처럼 파고들며 지나간 적을 모두 찔러요. 센 독이 묻어요', { r: 190, aim: 1, move: 1, len: 220 }, C => H.rush(C, 220, { pow: 17, col: '#8CFF7A', els: 'dark', on: m => H.venom(C, m, 0.7) })],
      ['독구름', '#7DFF6A', 12, 7, '0.6초마다 위력 2.1배', '적이 있는 곳에 6초 동안 독구름이 피어요. 안에 있는 적은 느려지고 독에 걸려요', { r: 320 }, C => H.zone(C, { T: 6, every: 0.6, r: 115, pow: 2.1, cols: ['rgba(120,230,90,', 'rgba(60,140,60,'], on: m => { H.sj.slow(m, 1); H.venom(C, m, 0.25); } })]],
    /* 사냥꾼 */
    hunt0: [
      ['사냥감 표시', '#FF7A5A', 16, 4, '위력 10배', '적 하나를 사냥감으로 정해요. 8초 동안 그 적이 나에게 받는 피해가 20% 늘어요', { r: 380 }, C => { if (!C.t) return C.g ? H.pop(C.tx, C.ty, 40, '#FF7A5A') : H.no('가까이에 적이 없어요'); H.hit(C, C.t, 10); C.t._sbM = performance.now() + 8000; H.mark(C.t); }],
      ['그물 던지기', '#E8D8A8', 10, 5, '위력 20배', '큰 그물을 던져 안에 든 적을 2초 동안 묶어요 (보스는 잠깐만 묶여요)', { r: 300 }, C => H.net(C, 115, 20, 2)],
      ['사냥창 던지기', '#FFD98A', 6, 4, '위력 21배', '사냥창을 힘껏 던져 일직선에 있는 적을 모두 꿰뚫어요', { r: 290, aim: 1 }, C => { H.pose(C, 's', 320); H.fly(C, { im: 'spear', w: 130, v: 900, len: 350, r: 30, pow: 21, pierce: 1, tail: '#FFE9A0', shake: 4 }); }]],
    /* 갖바치 */
    hunt1: [
      ['가죽 채찍', '#E0A060', 5, 4, '위력 6.5배씩 세 번', '긴 가죽 채찍을 세 번 휘둘러 앞쪽의 적을 때려요', { r: 130, aim: 1 }, C => { for (let i = 0; i < 3; i++) H.wait(C, i * 0.16, () => H.whip(C, i, 155, 6.5)); }],
      ['가죽 갑옷 두르기', '#FFB85A', 28, 5, '', '12초 동안 받는 피해 −18%', { r: 240, own: 1 }, C => { H.buff(C, 12, '단단해졌어요!', { cut: 0.18 }); H.over(C, 'armor', 74); }, 1],
      ['무두질 망치', '#FFCF70', 8, 5, '위력 24배', '큰 나무망치로 땅을 내리쳐요. 둘레의 적이 1초 동안 기절해요', { r: 115 }, C => H.slam(C, { im: 'mallet', h: 120, r: 130, pow: 24, stun: 1, col: '#FFD98A' })]],
    /* 맹수 조련사 */
    hunt2: [
      ['늑대 떼', '#A8C8FF', 6, 4, '위력 6배씩 세 번', '늑대 세 마리가 달려나가 적을 물어요', { r: 330 }, C => H.pack(C, '숲 늑대', 3, 50, 6)],
      ['매 내려치기', '#FFD9A0', 7, 4, '위력 22배', '하늘에서 매가 내리꽂혀 적 하나와 그 둘레를 할퀴어요', { r: 380 }, C => H.dive(C, 22)],
      ['호랑이의 포효', '#FFA63D', 10, 6, '위력 29배', '큰 호랑이가 나타나 울부짖어요. 둘레의 적이 1초 동안 굳고 3초 동안 느려져요', { r: 170 }, C => H.roar(C, 190, 29)]],
    /* 대장장이 */
    ore0: [
      ['망치 내리치기', '#FFB050', 6, 4, '위력 18배', '쇠망치로 땅을 내리쳐 불똥을 튀겨요. 둘레의 적이 0.8초 동안 기절해요', { r: 100 }, C => H.slam(C, { im: 'hammer', h: 112, r: 115, pow: 18, stun: 0.8, col: '#FF9A3D', hot: 1 })],
      ['달군 쇠 휘두르기', '#FF7A3D', 6, 4, '위력 9.5배씩 두 번', '벌겋게 달군 쇠를 두 번 크게 휘둘러요', { r: 115, aim: 1 }, C => { for (let i = 0; i < 2; i++) H.wait(C, i * 0.2, () => H.blade(C, i, 130, 9.5)); }],
      ['모루 떨어뜨리기', '#FFC27A', 10, 6, '위력 29배', '아주 무거운 모루가 적의 머리 위로 떨어져요. 1초 동안 기절해요', { r: 350 }, C => H.drop(C, { im: 'anvil', w: 128, x: C.tx, y: C.ty, r: 105, pow: 29, big: 1, on: m => H.sj.bind(m, 1) })]],
    /* 보석 세공사 */
    ore1: [
      ['보석 조각', '#FF6AA8', 5, 4, '위력 4.5배씩 여섯 개', '날카로운 보석 조각 여섯 개를 부채꼴로 쏘아요', { r: 240, aim: 1 }, C => H.fan(C, 6, 0.16, { im: ['ruby', 'sapph'], w: 26, v: 640, len: 300, r: 22, pow: 4.5, pierce: 1, spin: 9, tail: '#FF9AD8' })],
      ['수정 방패', '#7FD0FF', 24, 6, '', '수정이 12초 동안 나를 감싸 최대 체력의 18%만큼 피해를 대신 막아요', { r: 240, own: 1 }, C => { if (!C.g) H.sj.guard(H.ST().hp * 0.18 * H.soft(C), 12, C.id); H.crystal(C); }, 1],
      ['무지개 빛줄기', '#FFE45C', 9, 7, '위력 4.5배씩 여섯 번', '보석에 빛을 모아 곧게 쏘아요. 일직선의 적이 여섯 번 맞아요', { r: 310, aim: 1 }, C => H.beam(C, 350, 6, 4.5)]],
    /* 화약장 */
    ore2: [
      ['폭탄 던지기', '#FFA040', 5, 4, '위력 15배', '심지에 불을 붙인 폭탄을 던져요', { r: 320 }, C => H.lob(C, { im: 'bomb', w: 44, r: 105, pow: 15, fire: 1, spin: 6 })],
      ['화차 일제 사격', '#FFC46A', 12, 7, '위력 4.1배씩 열 번', '불화살 열 발이 하늘에서 쏟아져요', { r: 350 }, C => H.rain(C, 10, 0.08, 84, { im: ['rocket'], w: 92, r: 66, pow: 4.1, fire: 1, arrow: 1 })],
      ['화약통 터뜨리기', '#FF6A3D', 12, 7, '위력 32배', '화약통을 굴려 보내 크게 터뜨려요', { r: 300 }, C => H.lob(C, { im: 'keg', w: 62, r: 170, pow: 32, fire: 1, big: 1, T: 0.6, low: 1 })]],
    /* 목수 */
    wood0: [
      ['목재 굴리기', '#D8A05A', 6, 4, '위력 18배', '굵은 통나무를 앞으로 굴려 적을 밀어내요', { r: 290, aim: 1 }, C => H.fly(C, { im: 'log', w: 120, v: 430, len: 360, r: 46, pow: 18, pierce: 1, push: 46, roll: 1, low: 1, tail: '#C89858' })],
      ['나무 울타리', '#F0C070', 20, 5, '위력 10배', '울타리를 세워 둘레의 적을 밀어내고, 10초 동안 최대 체력의 12%만큼 피해를 대신 막아요', { r: 110, own: 1 }, C => { if (!C.g) H.sj.guard(H.ST().hp * 0.12 * H.soft(C), 10, C.id); H.fence(C, 120, 10); }],
      ['대들보 내리치기', '#FFD08A', 9, 6, '위력 29배', '커다란 대들보가 앞쪽으로 길게 쓰러져요. 1초 동안 기절해요', { r: 210, aim: 1 }, C => H.beamFall(C, 250, 29)]],
    /* 수레 장인 */
    wood1: [
      ['수레 돌진', '#E8B878', 7, 5, '위력 19배', '소가 끄는 수레와 함께 앞으로 돌진해요. 부딪힌 적은 0.8초 동안 기절해요', { r: 250, aim: 1, move: 1, len: 280 }, C => H.rush(C, 280, { pow: 19, col: '#FFD98A', els: 'earth', cart: 1, on: m => H.sj.bind(m, 0.8) })],
      ['바퀴 날리기', '#D8C090', 5, 4, '위력 8배씩 두 번', '수레바퀴를 던져요. 갔다가 돌아오며 한 번 더 때려요', { r: 270, aim: 1 }, C => H.fly(C, { im: 'wheel', w: 66, v: 560, len: 290, r: 36, pow: 8, pierce: 1, back: 1, spin: 13, tail: '#F0D8A8' })],
      ['짐 쏟기', '#C8A070', 12, 7, '위력 6.5배씩 일곱 번', '수레에 실은 상자와 자루가 적 위로 쏟아져요', { r: 330 }, C => H.rain(C, 7, 0.12, 80, { im: ['crate', 'sack'], w: 62, r: 78, pow: 6.5 })]],
    /* 부적 도사 */
    wood2: [
      ['불 부적', '#FF8A4A', 5, 4, '위력 5배씩 세 장', '불타는 부적 세 장이 적을 쫓아가요', { r: 360 }, C => { for (let i = 0; i < 3; i++) H.wait(C, i * 0.1, () => H.fly(C, { im: 'talis', w: 20, v: 430, len: 620, r: 24, pow: 5, home: 1, turn: (i - 1) * 0.8, tail: '#FF9A4A', fire: 1, n: i })); }],
      ['결박진', '#C48CFF', 14, 7, '0.5초마다 위력 4.4배', '부적 여덟 장이 바닥에 진을 쳐요. 4초 동안 안에 있는 적이 느려지고 처음 1.5초는 묶여요', { r: 320 }, C => H.circle(C, 130, 4.4)],
      ['도깨비 방망이', '#6AA8FF', 10, 6, '위력 28배', '큰 도깨비가 나타나 방망이로 내리쳐요. 1초 동안 기절해요', { r: 340 }, C => H.ogre(C, 125, 28)]],
    /* 요리사 */
    fish0: [
      ['끓는 국물 끼얹기', '#FF6A4A', 5, 4, '위력 16배', '펄펄 끓는 국물을 앞쪽에 끼얹어요. 맞은 적은 2초 동안 느려져요', { r: 130, aim: 1 }, C => H.splash(C, 155, 16)],
      ['수라상', '#FFD86A', 30, 6, '', '체력 18%와 마나 12%를 회복하고 12초 동안 공격력과 마력 +8%. 마을에서도 쓸 수 있어요', { heal: 1 }, C => { if (!C.g) H.cure(C, 0.18, 0.12); H.buff(C, 12, '든든해요!'); }, 1],
      ['식칼 돌리기', '#E8F0FF', 7, 5, '위력 5배씩 다섯 번', '식칼 네 자루가 내 둘레를 빙빙 돌며 적을 베어요. 움직이면서 쓸 수 있어요', { r: 105 }, C => H.orbit(C, { im: 'knife', w: 70, n: 4, R: 86, r: 118, pow: 5, hits: 5, T: 1.5 })]],
    /* 어상 */
    fish1: [
      ['생선 던지기', '#9AD8FF', 5, 4, '위력 16배', '크고 싱싱한 생선을 던져요. 맞은 적은 0.6초 동안 어리둥절해요', { r: 310, aim: 1 }, C => H.fly(C, { im: 'fish', w: 84, v: 620, len: 360, r: 32, pow: 16, spin: 10, splash: 60, on: m => H.sj.bind(m, 0.6), tail: '#9AD8FF' })],
      ['흥정의 기술', '#FFE45C', 40, 5, '', '20초 동안 골드와 채집물 획득 +15%, 치명타 확률 +6%', { r: 300, own: 1 }, C => { H.buff(C, 20, '흥정 성공!'); H.coins(C); }, 1],
      ['엽전 세례', '#FFD23F', 11, 6, '위력 4.4배씩 열 번', '묵직한 엽전이 소나기처럼 쏟아져요', { r: 340 }, C => H.rain(C, 10, 0.07, 84, { im: ['coin'], w: 44, r: 66, pow: 4.4, spin: 9 })]],
    /* 해적 */
    fish2: [
      ['해적 갈고리', '#A8D8E8', 7, 4, '위력 17배', '갈고리를 던져 걸린 적을 내 앞으로 끌어와요 (보스는 끌려오지 않아요)', { r: 290, aim: 1 }, C => H.hook(C, 320, 17)],
      ['배 대포', '#FFB05A', 11, 7, '위력 11배씩 세 번', '대포를 꺼내 앞쪽으로 세 발을 차례로 쏘아요', { r: 300, aim: 1 }, C => H.cannon(C, 11)],
      ['해적 돌격', '#6AD8FF', 9, 6, '위력 24배', '물보라를 일으키며 돌격해요. 한 명이라도 맞히면 체력 5%를 회복해요', { r: 220, aim: 1, move: 1, len: 250 }, C => { let f = 0; H.rush(C, 250, { pow: 24, col: '#8FE8FF', els: 'water', any: 1, on: () => { if (!f) { f = 1; H.cure(C, 0.05, 0); } } }); }]]
  };
  const BY = {}, LIST = [];
  Object.keys(SK).forEach(k => SK[k].forEach((r, i) => { const id = 'sb.' + k + i, j = SJ.jobOf(k); BY[id] = { id, k, i, name: r[0], col: r[1], cd: r[2], mpP: r[3], tx: r[4], desc: r[5], R: r[6], f: r[7], safe: !!r[8], need: NEED[i], job: j.J.n }; LIST.push(BY[id]); }));
  const EXT = {};   // 주직업의 전직 스킬(mainjob.js 'mj.…')과 스승의 비기(master60.js 'gm.…')를 reg 로 더함 · BY[id].x = 어느 것인지 · BY[id].gm = 스승의 비기 (R 칸에만) — 칸·마나·다시 쓰기·자동·다른 사람에게 보이기를 함께 씀
  const is = id => /^(sb|mj|gm)\./.test(String(id)), isM = id => /^gm\./.test(String(id));
  const VEL = d => (d.mj ? { ice: 'water', blood: 'fire' }[d.el] || d.el : EL[d.k.slice(0, -1)]);
  const view = (() => { const C = {}; return id => { const d = BY[id]; if (!d) return null; return C[id] || (C[id] = { id, sbk: true, name: d.name, desc: d.desc, col: d.col, el: VEL(d), els: [VEL(d)], lv: 1 + d.need, kind: 'job', pow: 0, mp: 0, mpP: d.mpP, cd: d.cd }); }; })();
  const lvOf = (S, id) => (!BY[id] ? 0 : BY[id].x ? EXT[BY[id].x].lvOf(S, id) : SJ.lv(S, BY[id].k)), has = (S, id) => { const d = BY[id]; if (d && d.x) return EXT[d.x].has(S, id); return !!(d && S.sj && Array.isArray(S.sj.on) && S.sj.on.includes(d.k) && SJ.lv(S, d.k) >= d.need && (!d.need || (S.sj.ln || []).includes(d.id))); }, all = S => LIST.filter(d => has(S, d.id));
  const step = (S, id) => { if (BY[id] && BY[id].x) return EXT[BY[id].x].step(S, id); const c = Math.min(SJ.SUM[SJ.PMAX], ((S.sj || {}).pf || {})[(BY[id] || {}).k] || 0), n = SJ.lvOf(c); return n >= SJ.PMAX ? { n, have: 1, need: 1 } : { n, have: c - SJ.SUM[n], need: SJ.SUM[n + 1] - SJ.SUM[n] }; };
  const txt = d => [d.tx, `${d.cd}초마다`, `마나 ${d.mpP}%`].filter(Boolean).join(' · ');
  const url = id => `games/action/rpg/img/${String(id).slice(0, 2)}/${String(id).slice(3)}.webp?v=2`;
  const IM = {}, img = n => { const i = IM[n] || (IM[n] = Object.assign(new Image(), { src: is(n) ? url(n) : `games/action/rpg/img/sb/o_${n}.webp?v=1` })); return i.complete && i.naturalWidth ? i : null; };
  const icon = (() => { const C = {}; return (sk, z) => { const k = sk.id + z; if (C[k]) return C[k]; const im = img(sk.id), c = document.createElement('canvas'); c.width = c.height = z; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#1A2148'; x.fillRect(0, 0, z, z); if (im) { x.drawImage(im, 0, 0, z, z); C[k] = c; } return c; }; })();
  // 지금 쓸 수 없는 부직업 스킬을 칸에서 뺌 (부직업을 바꿨을 때)
  const clean = S => { const q = a => (Array.isArray(a) ? a.map(id => (id && is(id) && !has(S, id) ? null : id)) : a); S.slots = q(S.slots); if (S.alt) S.alt.s = q(S.alt.s); Object.values(S.wsl || {}).forEach(w => { if (w) { w.s = q(w.s); w.a = q(w.a); } }); };
  SJ.DMG['sb.herb11'] = 12;
  Object.assign(SJ.EFF, { 'sb.herb11': s => { s.spd += 10; }, 'sb.fish01': s => { s.atk *= 1.08; s.mag *= 1.08; }, 'sb.fish11': s => { s.goldP = (s.goldP || 0) + 15; s.crit += 6; } });

  /* 대전에서 상대에게 주는 세기 (한 번 쓸 때 한 번만 맞음 · 무기 스킬 wpskill.js 의 pvp 와 같은 자: 다시 쓰는 시간 × 1~1.2, 많아야 13) · 곁들이는 공격이라 약한 것은 그만큼 낮게 */
  const KN = { 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
  const totOf = d => { const t = d.tx || '', v = /위력 ([\d.]+)배/.exec(t); if (!v) return 0; const e = /^([\d.]+)초마다/.exec(t), c = /씩 ([가-힣\d]+)/.exec(t), T = /(\d+)초 동안/.exec(d.desc); return +v[1] * (e ? Math.floor((T ? +T[1] : 4) / +e[1]) : c ? KN[c[1]] || parseInt(c[1], 10) || 1 : 1); };
  const pvOf = (d, S) => { if (d.pv) return d.pv(S); const t = d.mj ? (d.pw ? d.q.k || 1 : 0) : totOf(d) / (3 * d.cd); return Math.round(Math.min(13, d.cd * [1, 1.1, 1.2][Math.min(2, Math.floor((d.need || 0) / 20))]) * Math.max(0.2, Math.min(1, t)) * 10) / 10; };

  /* X: G · S() · ST() · sj(부직업 엔진) · hitMon · mDist · mPt · mBeam · moveMon · aim · nearest · Fx · float · say · cdK · town() 공격 스킬을 못 쓰는 곳인지 · spr(몬스터 그림) · sfx(종류) · net(id) · restat · dirty */
  function engine(X) {
    const { G, Fx, float } = X, O = [], W = []; let map = null, chk = 0;
    const base = () => window.GoRPGWeapon.base(X.ST()), duel = () => !!(G.duel && G.duel.st === 'fight'), live = () => G.mons.filter(m => !m.dead && (!m.pvp || duel()) && !m.hidden), fx = (x, y, n, P, o) => Fx.burst(x, y, n, P, o), lim = m => !m.pvp && !m.boss && !m.def.noCC && !m.def.noFx && !m.def.noKnock;
    const hit = (C, m, v) => { if (C.g || m.dead) return false; if (m.pvp) { if (C.cast.n || !(X.hitMon(m, base() * C.cast.pv * C.k, [], { js: true }) > 0)) return false; C.cast.n = 1; return true; } const h = m.hp, d = X.hitMon(m, base() * v * C.k, [], Object.assign({ js: true, noStun: true }, C.mj ? { mj: 1 } : { sb: 1 })); return d > 0 || m.hp < h || !!m.dummy; };   // 막히거나 통하지 않았으면 false → 독이나 묶기도 걸리지 않음
    const venom = (C, m, v) => X.sj.poison(m, base() * v * C.k * (1 + (X.ST().dmg || 0) / 100));   // 독도 힘만큼 세짐
    const area = (C, x, y, r, v, on) => { if (C.g) return; live().forEach(m => { if (X.mDist(m, x, y - 14) < r) { if (hit(C, m, v) && on && !m.dead) on(m); } }); };
    const add = o => { o.t = 0; O.push(o); return o; }, shake = (C, n) => { if (!C.g) G.shake = Math.max(G.shake || 0, n); };
    const put = (c, n, x, y, w, o) => { const im = img(n); if (!im) return; o = o || {}; const h = w * im.height / im.width; c.save(); c.globalAlpha = o.a == null ? 1 : Math.max(0, Math.min(1, o.a)); c.translate(x, y); if (o.rot) c.rotate(o.rot); if (o.fx || o.fy) c.scale(o.fx ? -1 : 1, o.fy ? -1 : 1); c.drawImage(im, -w * (o.ax == null ? 0.5 : o.ax), -h * (o.ay == null ? 0.5 : o.ay), w, h); c.restore(); };
    const shade = (c, x, y, w, a) => { c.save(); c.fillStyle = `rgba(10,16,36,${a == null ? 0.3 : a})`; c.beginPath(); c.ellipse(x, y, w, w * 0.34, 0, 0, P2); c.fill(); c.restore(); };
    const glow = (c, x, y, r, col, a) => { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.max(0, a); const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, P2); c.fill(); c.restore(); };
    const fire = ['#FFFFFF', '#FFE27A', '#FF9A3D', '#E8502A'], dust = ['#E8D0A0', '#C8A870', '#A88450', '#FFF0C8'];
    const boom = (C, x, y, r, big) => { Fx.nova(x, y - 16, r, ['fire', 'earth']); fx(x, y - 20, big ? 46 : 26, fire, { min: 80, max: big ? 330 : 230 }); Fx.shock(x, y - 10, y, big ? 1.1 : 0.7, '#FFB050'); shake(C, big ? 11 : 6); };
    const thud = (C, x, y, r, col, big) => { Fx.shock(x, y - 10, y, big ? 1 : 0.65, col || '#FFE0A0'); fx(x, y - 6, big ? 30 : 14, dust, { min: 50, max: big ? 240 : 170, up: -60, g: 260, flat: 0.5 }); shake(C, big ? 9 : 4); };
    const pose = (C, k, ms) => { if (C.g) return; G.poseK = k; G.poseUntil = performance.now() + (ms || 320); G.mot = null; G._aim = Math.atan2(C.dx, C.dy); if (Math.abs(C.dx) > 0.2) G.face = C.dx < 0 ? -1 : 1; };
    const cone = (C, r, v, on) => { if (C.g) return; const p = C.me(), oy = p.y - 24; live().forEach(m => { const q = X.mPt(m, p.x, oy), a = q.x - p.x, b = q.y - oy, d = Math.hypot(a, b); if (d < r + q.rad && (d < 30 + q.rad || (a * C.dx + b * C.dy) / (d || 1) > 0.2)) { if (hit(C, m, v) && on && !m.dead) on(m); } }); };
    H = {
      sj: X.sj, venom, base, hit, pose, ST: X.ST, soft: C => 1 + (C.k - 1) / 2, no: t => { X.say(t, 1.6); return false; }, pop: (x, y, r, col) => Fx.shock(x, y - 20, y, r / 80, col),
      wait: (C, t, f) => { if (t <= 0) f(); else W.push({ t, f }); },
      cure(C, hp, mp) { const s = X.S(), T = X.ST(); if (G.dead || s.hp <= 0) return; const h = Math.round(T.hp * hp * H.soft(C) * (T.healK || 1)); s.hp = Math.min(T.hp, s.hp + h); if (mp) s.mp = Math.min(T.mp, s.mp + T.mp * mp * H.soft(C)); float(G.px, G.py - 72, '+' + h.toLocaleString('ko-KR'), '#3DDC84'); Fx.heal(G.px, G.py - 28, hp > 0.1); },
      buff(C, t, say, o) { const p = C.me(); Fx.nova(p.x, p.y - 24, 70, ['light']); fx(p.x, p.y - 26, 22, [C.col, '#FFFFFF', C.col], { up: -70, max: 130 }); if (C.g) return; X.sj.put(C.id, t, 1, C.id, o); float(p.x, p.y - 92, say, C.col); },
      over(C, n, w) { add({ T: 0.9, drp: (c, o) => { const p = C.me(), k = o.t / 0.9; put(c, n, p.x, p.y - 30 - k * 10, w * (1.3 - 0.3 * Math.min(1, k * 4)), { a: 1.4 - k * 1.5 }); }, y: () => C.me().y + 2 }); },
      needles(C) { add({ T: 0.9, y: () => C.me().y + 3, drp: (c, o) => { const p = C.me(), k = Math.min(1, o.t / 0.3), a = o.t > 0.6 ? (0.9 - o.t) / 0.3 : 1; for (let i = 0; i < 6; i++) { const q = -Math.PI / 2 + (i - 2.5) * 0.42, d = 92 - 54 * k; put(c, 'needle', p.x + Math.cos(q) * d, p.y - 26 + Math.sin(q) * d, 40, { rot: q + Math.PI, a }); glow(c, p.x + Math.cos(q) * (d - 18), p.y - 26 + Math.sin(q) * (d - 18), 9, '#9CFFB8', a * k); } } }); },
      /* 나를 따라다니는 연기 · 땅에 깔린 구름 */
      aura(C, q) { H.zone(C, Object.assign({ follow: 1 }, q)); },
      zone(C, q) {
        const S0 = Array.from({ length: 10 }, (_, i) => [r0(0.15, 0.75), i * 0.63, r0(0.5, 1.1)]); add({ T: q.T, k: 0.05, y: () => (q.follow ? C.me().y : C.ty) - 20, upd: (o, dt) => { const p = q.follow ? C.me() : { x: C.tx, y: C.ty }; if ((o.k -= dt) <= 0) { o.k += q.every; area(C, p.x, p.y, q.r, q.pow, q.on); if (q.cure && !C.g && !G.dead) { const s = X.S(), T = X.ST(); if (s.hp > 0) s.hp = Math.min(T.hp, s.hp + T.hp * q.cure); } } },
          drp: (c, o) => { const p = q.follow ? C.me() : { x: C.tx, y: C.ty }, a = Math.min(1, o.t * 3, (q.T - o.t) * 1.6); c.save(); S0.forEach(([d, b, v], i) => { const w = o.t * v + b, x = p.x + Math.cos(w * 1.1) * q.r * d, y = p.y - 12 + Math.sin(w * 0.9) * q.r * d * 0.55, R = q.r * (0.42 + 0.08 * Math.sin(o.t * 2 + i)), g = c.createRadialGradient(x, y, 2, x, y, R); g.addColorStop(0, q.cols[0] + 0.34 * a + ')'); g.addColorStop(1, q.cols[1] + '0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, P2); c.fill(); }); c.restore(); } });
      },
      /* 날아가는 것 */
      fan(C, n, gap, q) { H.pose(C, 'a', 300); for (let i = 0; i < n; i++) H.fly(C, Object.assign({}, q, { im: Array.isArray(q.im) ? q.im[i % q.im.length] : q.im, turn: (i - (n - 1) / 2) * gap })); },
      fly(C, q) {
        if (!q.n) H.pose(C, 'a', 260); const p = C.me(), a = Math.atan2(C.dy, C.dx) + (q.turn || 0), dy0 = q.low ? 10 : 24, o = add({ T: 4, x: p.x + Math.cos(a) * 14 - Math.sin(a) * (q.off || 0), yy: p.y - dy0 + Math.sin(a) * 14 + Math.cos(a) * (q.off || 0), a, d: 0, hs: new Set(), dir: 1, r: 0, tr: [], y: o => o.yy + 20,
          upd: (o, dt) => {
            if (q.home) { if (!o.m || o.m.dead) o.m = live().sort((u, v) => X.mDist(u, o.x, o.yy) - X.mDist(v, o.x, o.yy))[C.g ? 0 : q.n || 0] || live()[0]; if (o.m && o.d > 50) { let da = Math.atan2(o.m.y - o.m.spr.h / 2 - o.yy, o.m.x - o.x) - o.a; while (da > Math.PI) da -= P2; while (da < -Math.PI) da += P2; o.a += Math.max(-9 * dt, Math.min(9 * dt, da)); } }
            if (o.dir < 0) { const e = C.me(); o.a = Math.atan2(e.y - 24 - o.yy, e.x - o.x); if (Math.hypot(e.x - o.x, e.y - 24 - o.yy) < 26) return false; }
            const s = q.v * dt; o.x += Math.cos(o.a) * s; o.yy += Math.sin(o.a) * s; o.d += s; o.r += (q.spin || 0) * dt; o.tr.push([o.x, o.yy]); if (o.tr.length > 9) o.tr.shift();
            if (!C.g) for (const m of live()) { if (o.hs.has(m) || X.mDist(m, o.x, o.yy) > q.r) continue; o.hs.add(m); if (q.splash) { area(C, m.x, m.y, q.splash, q.pow, q.on); fx(m.x, m.y - 24, 20, ['#FFFFFF', '#BFE8FF', '#5AB8FF'], { g: 260, up: -60 }); return false; } if (hit(C, m, q.pow) && !m.dead && q.on) q.on(m); if (!m.dead && q.push && lim(m)) X.moveMon(m, Math.cos(o.a) * q.push, Math.sin(o.a) * q.push); if (q.shake) shake(C, q.shake); if (q.fire) fx(m.x, m.y - 24, 12, fire, { max: 160 }); if (q.fxh) q.fxh(m); if (!q.pierce) return false; }
            if (q.roll && Math.random() < dt * 30) fx(o.x, o.yy + 12, 2, dust, { max: 70, up: -30 });
            if (o.dir > 0 && o.d > q.len) { if (q.back) { o.dir = -1; o.hs.clear(); return true; } return false; }
          },
          drp: (c, o) => {
            if (q.dr) { shade(c, o.x, o.yy + dy0, q.w * 0.25, 0.2); q.dr(c, o); return; } const L = Math.cos(o.a) < 0; if (q.tail && o.tr.length > 1) { c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (let i = 1; i < o.tr.length; i++) { c.globalAlpha = i / o.tr.length * 0.5; c.strokeStyle = q.tail; c.lineWidth = Math.min(16, q.w * 0.22) * i / o.tr.length; c.beginPath(); c.moveTo(...o.tr[i - 1]); c.lineTo(...o.tr[i]); c.stroke(); } c.restore(); }
            shade(c, o.x, o.yy + dy0, q.w * 0.3, 0.22); if (q.fire) glow(c, o.x, o.yy, 30, '#FF9A3D', 0.8);
            if (q.roll) put(c, q.im, o.x, o.yy - Math.abs(Math.sin(o.d / 22)) * 5, q.w, { rot: Math.sin(o.d / 30) * 0.06, fx: L }); else put(c, q.im, o.x, o.yy, q.w, { rot: q.spin ? o.r * (L ? -1 : 1) : q.home ? o.a + Math.PI / 2 : o.a, fy: !q.spin && !q.home && L });
          } }); return o;
      },
      // 던져서 떨어진 자리에서 터짐
      lob(C, q) {
        H.pose(C, 'a', 300); const p = C.me(), x0 = p.x, y0 = p.y, T = q.T || 0.38; add({ T: T + 0.01, y: o => y0 + (C.ty - y0) * o.t / T + 10, end: () => { area(C, C.tx, C.ty, q.r, q.pow, q.on); if (q.fire) boom(C, C.tx, C.ty, q.r, q.big); else { Fx.nova(C.tx, C.ty - 16, q.r, ['light']); fx(C.tx, C.ty - 18, 34, q.cols, { min: 40, max: 210 }); shake(C, 4); } },
          drp: (c, o) => { const k = Math.min(1, o.t / T), x = x0 + (C.tx - x0) * k, g = y0 + (C.ty - y0) * k, h = q.low ? 18 + Math.abs(Math.sin(k * 9)) * 8 : 24 + Math.sin(k * Math.PI) * 90; shade(c, x, g, 18, 0.25); put(c, q.im, x, g - h, q.w, { rot: k * (q.spin || 5) * (C.dx < 0 ? -1 : 1) * (q.low ? 1.6 : 1) }); if (q.fire) glow(c, x + 8, g - h - 18, 16, '#FFC850', 0.9); } });
      },
      // 하늘에서 떨어지는 것
      drop(C, q) {
        const T = 0.34; add({ T: T + (q.keep || 0.45), y: o => q.y + 4, upd: o => { if (!o.hit && o.t >= T) { o.hit = 1; area(C, q.x, q.y, q.r, q.pow, q.on); if (q.fire) { fx(q.x, q.y - 12, 16, fire, { max: 200 }); Fx.shock(q.x, q.y - 10, q.y, 0.6, '#FFB050'); shake(C, 4); } else thud(C, q.x, q.y, q.r, q.col, q.big); } },
          drp: (c, o) => { const k = Math.min(1, o.t / T), e = k * k, a = o.t > T ? 1 - (o.t - T) / (q.keep || 0.45) : 1; shade(c, q.x, q.y, q.w * (0.2 + 0.25 * e), 0.15 + 0.25 * e); if (q.arrow) { const s = C.dx < 0 ? -1 : 1; put(c, q.im, q.x - s * (1 - e) * 130, q.y - 8 - (1 - e) * 300, q.w, { rot: s > 0 ? 1.1 : Math.PI - 1.1, a, ax: 0.9 }); } else put(c, q.im, q.x, q.y + 6 - (1 - e) * 290, q.w, { ay: 1, a, rot: q.spin ? (1 - k) * q.spin : (1 - k) * (q.tilt || 0) }); } });
      },
      rain(C, n, gap, spread, q) { H.pose(C, 'c', 420); for (let i = 0; i < n; i++) H.wait(C, i * gap, () => { const t = C.t && !C.t.dead ? C.t : null, x = t ? t.x : C.tx, y = t ? t.y : C.ty, a = i * 2.4, d = i ? spread * Math.sqrt(i / n) * 0.7 : 0; H.drop(C, Object.assign({}, q, { im: q.im[i % q.im.length], x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, tilt: r0(-1, 1), keep: 0.3 })); }); },
      // 그물
      net(C, r, pow, t) {
        H.pose(C, 'a', 300); const p = C.me(), x0 = p.x, y0 = p.y, T = 0.3; add({ T: T + t, y: () => C.ty + 40, upd: o => { if (!o.hit && o.t >= T) { o.hit = 1; area(C, C.tx, C.ty, r, pow, m => X.sj.bind(m, t)); thud(C, C.tx, C.ty, r, '#FFE9B0'); } },
          drp: (c, o) => { const k = Math.min(1, o.t / T), x = x0 + (C.tx - x0) * k, y = y0 + (C.ty - y0) * k - Math.sin(k * Math.PI) * 60 - (1 - k) * 20, R = r * (0.25 + 0.75 * k), a = Math.min(1, (T + t - o.t) * 2); c.save(); c.translate(x, y); c.scale(1, 0.62); c.globalAlpha = a; for (const [w, col] of [[5, '#1D2340'], [2.4, '#E8D8A8']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, R, 0, P2); const g = R / 4.5; for (let v = -R * 1.35; v <= R * 1.35; v += g) { const n = Math.sqrt(Math.max(0, 2 * R * R - v * v)) / 2, m = v / 2; if (Math.abs(v) >= R * 1.41) continue; c.moveTo(m - n, m + n); c.lineTo(m + n, m - n); c.moveTo(m - n, -m - n); c.lineTo(m + n, -m + n); } c.stroke(); } c.fillStyle = '#B8C0D8'; for (let i = 0; i < 10; i++) { const q = i / 10 * P2; c.beginPath(); c.arc(Math.cos(q) * R, Math.sin(q) * R, 5, 0, P2); c.fill(); } c.restore(); } });
      },
      mark(m) { Fx.shock(m.x, m.y - m.spr.h / 2, null, 0.6, '#FF7A5A'); add({ T: 8, y: () => m.y + 2, upd: () => !m.dead, drp: (c, o) => { const y = m.y - m.spr.h - 26 + Math.sin(o.t * 4) * 3, s = 13 + Math.max(0, 0.3 - o.t) * 120; c.save(); c.translate(m.x, y); c.rotate(o.t * 0.8); for (const [w, col] of [[6, '#1D2340'], [3, '#FF6A4A']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, s, 0, P2); for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; c.moveTo(Math.cos(q) * s * 0.55, Math.sin(q) * s * 0.55); c.lineTo(Math.cos(q) * s * 1.4, Math.sin(q) * s * 1.4); } c.stroke(); } c.fillStyle = '#FFE27A'; c.beginPath(); c.arc(0, 0, 3.4, 0, P2); c.fill(); c.restore(); } }); },
      // 채찍: 물결치며 뻗는 가죽 끈
      whip(C, i, r, pow) {
        H.pose(C, 'a', 220); cone(C, r, pow); shake(C, 3); const s = i % 2 ? -1 : 1, a = Math.atan2(C.dy, C.dx); add({ T: 0.3, y: () => C.me().y + 20, drp: (c, o) => { const p = C.me(), k = o.t / 0.3, L = r * Math.min(1, k * 2.2), q = a + s * (1.1 - 2.2 * Math.min(1, k * 1.5)), P = []; for (let n = 0; n <= 14; n++) { const u = n / 14, b = q - s * u * (1 - k) * 1.1; P.push([p.x + Math.cos(b) * L * u, p.y - 26 + Math.sin(b) * L * u * 0.85 + Math.sin(u * 9 - k * 14) * 7 * u]); } c.save(); c.globalAlpha = 1 - k * k; c.lineCap = c.lineJoin = 'round'; for (const [w, col] of [[9, '#2A1810'], [5, '#A8642E'], [1.8, '#FFD9A0']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); P.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } const e = P[14]; c.restore(); glow(c, e[0], e[1], 26, '#FFE9A0', 1 - k); } });
      },
      blade(C, i, r, pow) { H.pose(C, 'a', 260); cone(C, r, pow); shake(C, 4); const p0 = C.me(), a = Math.atan2(C.dy, C.dx), s = i ? -1 : 1; Fx.slashX(p0.x, p0.y - 24, C.dx, C.dy, { hot: 1, w: 210, fl: i }); fx(p0.x + C.dx * 60, p0.y - 24 + C.dy * 60, 18, fire, { max: 240, g: 200 }); add({ T: 0.26, y: () => C.me().y + 22, drp: (c, o) => { const p = C.me(), k = Math.min(1, o.t / 0.2), q = a + s * (-1.3 + 2.6 * k); put(c, 'blade', p.x, p.y - 26, 122, { rot: q, ax: -0.08, a: (0.26 - o.t) * 9 }); glow(c, p.x + Math.cos(q) * 90, p.y - 26 + Math.sin(q) * 90, 34, '#FF8A3D', 1 - k * 0.6); } }); },
      // 망치로 땅 내리치기
      slam(C, q) {
        H.pose(C, 'a', 460); const T = 0.24, s = C.dx < 0 ? -1 : 1; add({ T: T + 0.35, y: () => C.me().y + 18, upd: o => { if (!o.hit && o.t >= T) { o.hit = 1; const p = C.me(), x = p.x + s * 34, y = p.y + 4; area(C, p.x, p.y, q.r, q.pow, m => X.sj.bind(m, q.stun)); Fx.nova(x, y - 10, q.r, [q.hot ? 'fire' : 'earth']); thud(C, x, y, q.r, q.col, 1); if (q.hot) fx(x, y - 8, 26, fire, { min: 90, max: 300, g: 320, up: -120 }); } },
          drp: (c, o) => { const p = C.me(), k = Math.min(1, o.t / T), e = k * k, im = img(q.im), w = im ? q.h * im.width / im.height : 40; put(c, q.im, p.x + s * 4, p.y - 14, w, { rot: s * (-1.9 + 3.3 * e), ay: 1, a: o.t > T ? 1 - (o.t - T) / 0.35 : 1, fx: s < 0 }); } });
      },
      // 짐승 떼
      pack(C, nm, n, h, pow) {
        const p0 = C.me(), L = C.g ? [] : live().filter(m => X.mDist(m, p0.x, p0.y - 20) < 400).sort((a, b) => X.mDist(a, p0.x, p0.y - 20) - X.mDist(b, p0.x, p0.y - 20)); for (let i = 0; i < n; i++) { const m = L[i % Math.max(1, Math.min(3, L.length))], a = Math.atan2(C.dy, C.dx) + (i - 1) * 0.3; add({ T: 1.4, x: p0.x - C.dx * 40 - C.dy * (i - 1) * 42, yy: p0.y - C.dy * 40 + C.dx * (i - 1) * 42, f: C.dx < 0 ? -1 : 1, y: o => o.yy, w: i * 0.09,
          upd: (o, dt) => { if ((o.w -= dt) > 0) return; const gx = m ? m.x : p0.x + Math.cos(a) * 320, gy = m ? m.y : p0.y + Math.sin(a) * 320, d = Math.hypot(gx - o.x, gy - o.yy); if (o.done) { o.x += o.f * 300 * dt; return; } if (d < 34) { o.done = 1; o.t = Math.max(o.t, 1.0); if (m && !m.dead) { hit(C, m, pow); fx(m.x, m.y - m.spr.h / 2, 12, ['#FFFFFF', '#BFD8FF', '#FF7A7A'], { max: 190 }); } return; } const v = Math.min(d, 560 * dt); o.x += (gx - o.x) / d * v; o.yy += (gy - o.yy) / d * v; if (Math.abs(gx - o.x) > 4) o.f = gx < o.x ? -1 : 1; },
          drp: (c, o) => beast(c, nm, o.x, o.yy, h, o.f, Math.min(1, o.t * 6, (1.4 - o.t) * 4), Math.abs(Math.sin(o.t * 16 + i)) * 7) }); } fx(p0.x, p0.y - 10, 16, dust, { max: 120 });
      },
      dive(C, pow) { const s = C.dx < 0 ? -1 : 1, T = 0.36; add({ T: T + 0.4, y: () => C.ty + 30, upd: o => { const t = C.t && !C.t.dead ? C.t : null; if (t && !o.hit) { C.tx = t.x; C.ty = t.y; } if (!o.hit && o.t >= T) { o.hit = 1; area(C, C.tx, C.ty, 62, pow); Fx.slashX(C.tx, C.ty - 30, s, 0.5, { col: '#FFE9B0', w: 170 }); Fx.slashX(C.tx, C.ty - 22, -s, 0.5, { col: '#FFD08A', w: 150, fl: 1 }); fx(C.tx, C.ty - 30, 16, ['#8A5A2B', '#D8B080', '#FFF0D0'], { max: 200, g: 120 }); shake(C, 5); } }, drp: (c, o) => { const k = o.t / T; if (k < 1) { const e = k * k; shade(c, C.tx, C.ty, 14 + 16 * e, 0.3 * e); put(c, 'hawk', C.tx - s * (1 - e) * 200, C.ty - 40 - (1 - e) * 280, 104, { fx: s < 0, rot: s * 0.5 * (1 - e) }); } else { const u = (o.t - T) / 0.4; put(c, 'hawk', C.tx + s * u * 190, C.ty - 40 - u * 190, 104, { fx: s < 0, rot: -s * 0.5, a: 1 - u }); } } }); },
      roar(C, r, pow) { H.pose(C, 'c', 420); const s = C.dx < 0 ? -1 : 1, p0 = C.me(); add({ T: 1, y: () => p0.y - 4, upd: o => { if (!o.hit && o.t > 0.2) { o.hit = 1; area(C, p0.x, p0.y, r, pow, m => { X.sj.bind(m, 1); X.sj.slow(m, 3); }); shake(C, 9); } if (o.t > 0.2 && o.t < 0.6 && (o.n || 0) < (o.t - 0.1) * 8) { o.n = (o.n || 0) + 1; ring(p0.x, p0.y - 30, r, '#FFC86A'); } }, drp: (c, o) => beast(c, '북쪽 숲 호랑이', p0.x - s * 8, p0.y + 2, 112 + Math.min(1, o.t * 6) * 18, s, Math.min(1, o.t * 6, (1 - o.t) * 3) * 0.94, 0) }); },
      // 모은 빛을 여섯 번
      beam(C, len, n, pow) {
        H.pose(C, 'c', 900); const a = Math.atan2(C.dy, C.dx), HUE = ['#FF5A6A', '#FFA63D', '#FFE45C', '#5FE08A', '#5AB8FF', '#B07CFF']; for (let i = 0; i < n; i++) H.wait(C, 0.1 + i * 0.14, () => { const p = C.me(); if (!C.g) live().forEach(m => { if (X.mBeam(m, p.x, p.y - 24, C.dx, C.dy, len, 40)) hit(C, m, pow); }); shake(C, 3); });
        add({ T: 1.05, y: () => C.me().y + 26, drp: (c, o) => { const p = C.me(), k = Math.min(1, o.t * 8), z = Math.min(1, (1.05 - o.t) * 6); c.save(); c.translate(p.x + C.dx * 26, p.y - 26 + C.dy * 26); c.rotate(a); c.globalCompositeOperation = 'lighter'; HUE.forEach((col, i) => { c.globalAlpha = 0.62 * z; c.fillStyle = col; const y0 = (i - 2.5) * 8, w = 5 + Math.sin(o.t * 30 + i) * 1.6; c.beginPath(); c.moveTo(0, -1); c.lineTo(len * k, y0 - w); c.lineTo(len * k, y0 + w); c.lineTo(0, 1); c.fill(); }); c.globalAlpha = 0.9 * z; c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(0, -3); c.lineTo(len * k, -5); c.lineTo(len * k, 5); c.lineTo(0, 3); c.fill(); c.restore(); put(c, 'sapph', p.x + C.dx * 24, p.y - 26 + C.dy * 24, 34 + Math.sin(o.t * 20) * 3, { rot: o.t * 2, a: z }); glow(c, p.x + C.dx * 24, p.y - 26 + C.dy * 24, 36, '#FFFFFF', z * 0.8); glow(c, p.x + C.dx * len * k, p.y - 26 + C.dy * len * k, 40, '#FFE9A0', z * 0.7); } });
      },
      crystal(C) { const p0 = C.me(); fx(p0.x, p0.y - 26, 22, ['#FFFFFF', '#BFE8FF', '#5AB8FF'], { max: 150 }); add({ T: C.g ? 1.5 : 12, y: () => C.me().y + 6, upd: o => C.g || (X.sj.shield() && X.sj.shield().id === C.id) || false, drp: (c, o) => { const p = C.me(); for (let i = 0; i < 5; i++) { const q = o.t * 1.5 + i * P2 / 5, x = p.x + Math.cos(q) * 40, y = p.y - 24 + Math.sin(q) * 13; glow(c, x, y, 16, '#7FD0FF', 0.5); put(c, 'sapph', x, y, 17, { a: 0.92 }); } } }); },
      /* 나무 */
      fence(C, r, pow) { const p0 = C.me(), x0 = p0.x, y0 = p0.y; area(C, x0, y0, r, pow, m => { if (lim(m)) { const d = Math.hypot(m.x - x0, m.y - y0) || 1; X.moveMon(m, (m.x - x0) / d * 60, (m.y - y0) / d * 60); } }); thud(C, x0, y0, r, '#F0C070', 1); for (let i = 0; i < 6; i++) { const q = i * P2 / 6 + 0.5, x = x0 + Math.cos(q) * 84, y = y0 + Math.sin(q) * 52 + 10; add({ T: 2.2, y: () => y, drp: (c, o) => { const k = Math.min(1, o.t * 7), e = k < 1 ? k : 1; c.save(); c.beginPath(); c.rect(x - 50, y - 90, 100, 92); c.clip(); put(c, 'fence', x, y + 64 * (1 - e), 58, { ay: 1, a: (2.2 - o.t) * 2 }); c.restore(); } }); } },
      beamFall(C, len, pow) {
        H.pose(C, 'a', 460); const p0 = C.me(), a = Math.atan2(C.dy, C.dx), x0 = p0.x + C.dx * 20, y0 = p0.y + C.dy * 20, T = 0.34; add({ T: T + 0.45, y: () => y0 + Math.max(0, C.dy * len) + 14, upd: o => { if (!o.hit && o.t >= T) { o.hit = 1; if (!C.g) live().forEach(m => { if (X.mBeam(m, x0, y0 - 14, C.dx, C.dy, len, 74)) { if (hit(C, m, pow) && !m.dead) X.sj.bind(m, 1); } }); [0.3, 0.65, 1].forEach(u => thud(C, x0 + C.dx * len * u, y0 + C.dy * len * u, 60, '#FFD08A', u === 1)); } },
          drp: (c, o) => { const k = Math.min(1, o.t / T), e = k * k, up = Math.PI / 2 * (1 - e), L = Math.cos(up) * len, h = Math.sin(up) * len * 0.9, x1 = x0 + C.dx * L, y1 = y0 + C.dy * L - h, d = Math.hypot(x1 - x0, y1 - y0), w = 40, al = o.t > T ? 1 - (o.t - T) / 0.45 : 1; c.save(); c.globalAlpha = al; c.translate(x0, y0 - 8); c.rotate(Math.atan2(y1 - y0, x1 - x0)); const g = c.createLinearGradient(0, -w / 2, 0, w / 2); g.addColorStop(0, '#E8BC80'); g.addColorStop(0.45, '#C08A4A'); g.addColorStop(1, '#6A431E'); c.fillStyle = '#2A1810'; c.fillRect(-3, -w / 2 - 3, d + 6, w + 6); c.fillStyle = g; c.fillRect(0, -w / 2, d, w); c.strokeStyle = 'rgba(90,54,22,.55)'; c.lineWidth = 1.5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, -w / 2 + 5 + i * 6); c.bezierCurveTo(d * 0.3, -w / 2 + 2 + i * 6, d * 0.6, -w / 2 + 9 + i * 6, d, -w / 2 + 5 + i * 6); c.stroke(); } c.fillStyle = '#3A2A20'; [0.06, 0.92].forEach(u => c.fillRect(d * u, -w / 2 - 2, 9, w + 4)); c.restore(); } });
      },
      // 돌진 (그림만일 때는 지나간 자국만)
      rush(C, len, q) {
        const p0 = C.me(); Fx.dash(p0.x, p0.y - 22, C.dx, C.dy, len); fx(p0.x, p0.y - 12, 18, q.els === 'water' ? ['#FFFFFF', '#BFE8FF', '#5AB8FF'] : q.els === 'dark' ? ['#8CFF7A', '#3E9E58', '#C9FFB0'] : dust, { max: 180 });
        if (C.g) return; H.pose(C, 's', 420); G.dash = { dx: C.dx, dy: C.dy, left: len, sb: 1, hit: new Set(), dmg: base() * q.pow * C.k, els: [], color: q.col, opt: Object.assign({ js: true, noStun: true }, C.mj ? { mj: 1 } : { sb: 1 }), pvpK: C.cast.pv / q.pow, one: C.cast, on: q.on && (m => { if (q.any || !m.dead) q.on(m); }) }; G.inv = Math.max(G.inv || 0, 0.4); shake(C, 4);
        if (q.cart) add({ T: 0.55, y: () => G.py + 3, drp: (c, o) => { put(c, 'ox', G.px + C.dx * 20, G.py + 4, 138, { ay: 1, fx: C.dx < 0, a: (0.55 - o.t) * 5 }); } });
      },
      /* 부적 */
      circle(C, r, pow) {
        H.pose(C, 'c', 420); if (!C.g) X.sj.near(C.tx, C.ty, r).forEach(m => X.sj.bind(m, 1.5)); add({ T: 4, k: 0.1, y: () => C.ty - 50, upd: (o, dt) => { if ((o.k -= dt) <= 0) { o.k += 0.5; area(C, C.tx, C.ty, r, pow, m => X.sj.slow(m, 1)); } },
          drp: (c, o) => { const a = Math.min(1, o.t * 4, (4 - o.t) * 2), k = Math.min(1, o.t * 4), R = r * k; c.save(); c.translate(C.tx, C.ty); c.scale(1, 0.6); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.9; c.strokeStyle = '#B07CFF'; c.lineWidth = 3; [1, 0.72].forEach(u => { c.beginPath(); c.arc(0, 0, R * u, 0, P2); c.stroke(); }); c.strokeStyle = '#E0C8FF'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 8; i++) { const q = i * 3 * P2 / 8 + o.t * 0.5; c[i ? 'lineTo' : 'moveTo'](Math.cos(q) * R, Math.sin(q) * R); } c.stroke(); c.restore(); glow(c, C.tx, C.ty, R, '#5A2AA8', a * 0.4); for (let i = 0; i < 8; i++) { const q = i * P2 / 8 + o.t * 0.5; put(c, 'talis', C.tx + Math.cos(q) * R, C.ty + Math.sin(q) * R * 0.6 - 14 - Math.sin(o.t * 4 + i) * 4, 17, { a }); } } });
      },
      ogre(C, r, pow) { H.pose(C, 'c', 420); const s = C.dx < 0 ? -1 : 1, x = C.tx - s * 62, y = C.ty + 2, T = 0.42; fx(x, y - 50, 26, ['#FFFFFF', '#8FC8FF', '#3A7AFF'], { max: 170 }); add({ T: 1.05, y: () => y + 4, upd: o => { if (!o.hit && o.t >= T) { o.hit = 1; area(C, C.tx, C.ty, r, pow, m => X.sj.bind(m, 1)); Fx.nova(C.tx, C.ty - 14, r, ['dark', 'water']); thud(C, C.tx, C.ty, r, '#8FC8FF', 1); } }, drp: (c, o) => { const k = Math.min(1, o.t / T), a = Math.min(1, o.t * 7, (1.05 - o.t) * 4), lean = k < 0.6 ? -0.28 * k / 0.6 : -0.28 + 0.62 * Math.min(1, (k - 0.6) / 0.4); glow(c, x, y - 60, 90, '#3A7AFF', a * 0.5); c.save(); c.translate(x, y); c.rotate(s * lean); beast(c, '다리 밑 도깨비', 0, 0, 150, s, a, 0, 1); put(c, 'mallet', s * 34, -66, 44, { ay: 0.95, fx: s < 0, a, rot: s * (k < 0.6 ? -0.5 - k * 0.7 : -0.92 + 2.5 * Math.min(1, (k - 0.6) / 0.4)) }); c.restore(); } }); },
      /* 물고기 */
      splash(C, r, pow) { H.pose(C, 'a', 300); cone(C, r, pow, m => X.sj.slow(m, 2)); shake(C, 4); const p0 = C.me(), a = Math.atan2(C.dy, C.dx), B = Array.from({ length: 34 }, () => [r0(-0.75, 0.75), r0(0.3, 1), r0(3, 9), r0(-1, 1)]); fx(p0.x + C.dx * 50, p0.y - 24 + C.dy * 50, 26, ['#FFD9A0', '#FF7A4A', '#E83A2A', '#FFFFFF'], { angle: a, spread: 0.8, min: 120, max: 360, g: 300 }); add({ T: 0.55, y: () => p0.y + 24, drp: (c, o) => { const k = o.t / 0.55, e = 1 - (1 - k) ** 3; c.save(); c.globalAlpha = 1 - k * k; B.forEach(([q, d, w, z]) => { const x = p0.x + Math.cos(a + q) * r * d * e, y = p0.y - 24 + Math.sin(a + q) * r * d * e - Math.sin(k * Math.PI) * 22; const g = c.createRadialGradient(x - w * 0.3, y - w * 0.3, 1, x, y, w); g.addColorStop(0, '#FFD08A'); g.addColorStop(0.45, '#F0562A'); g.addColorStop(1, 'rgba(170,24,12,.85)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, w * (1.3 + (1 - k) * 1.2), w * 0.7, a + q + z * 0.3, 0, P2); c.fill(); }); c.restore(); const s = C.dx < 0; put(c, 'soup', p0.x + C.dx * 30, p0.y - 34 + C.dy * 20, 62, { fx: !s, rot: (s ? -1 : 1) * (-0.5 + k * 1.1), a: 1.5 - k * 1.6 }); for (let i = 0; i < 4; i++) glow(c, p0.x + Math.cos(a + i * 0.4 - 0.6) * r * 0.6 * e, p0.y - 40 - k * 40 + Math.sin(a + i * 0.4 - 0.6) * r * 0.6 * e, 34, '#8A7A6A', (1 - k) * 0.5); } }); },
      orbit(C, q) { add({ T: q.T, n: 0, y: () => C.me().y + 12, upd: o => { const p = C.me(); if (o.n < q.hits && o.t >= o.n * q.T / q.hits) { o.n++; area(C, p.x, p.y, q.r, q.pow); } }, drp: (c, o) => { const p = C.me(), R = q.R * Math.min(1, o.t * 6, (q.T - o.t) * 6); for (let i = 0; i < q.n; i++) { const w = o.t * 11 + i * P2 / q.n, x = p.x + Math.cos(w) * R, y = p.y - 22 + Math.sin(w) * R * 0.62; c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#DCEBFF'; c.lineCap = 'round'; for (let j = 0; j < 5; j++) { c.globalAlpha = 0.34 - j * 0.06; c.lineWidth = 9 - j * 1.4; c.beginPath(); c.ellipse(p.x, p.y - 22, R, R * 0.62, 0, w - 0.18 * (j + 1), w - 0.18 * j); c.stroke(); } c.restore(); put(c, q.im, x, y, q.w, { rot: Math.atan2(Math.cos(w) * 0.62, -Math.sin(w)) }); } } }); },
      coins(C) { add({ T: 1.1, y: () => C.me().y + 4, drp: (c, o) => { const p = C.me(); for (let i = 0; i < 8; i++) { const w = i * P2 / 8 + o.t * 3, k = Math.min(1, o.t * 2.4); put(c, 'coin', p.x + Math.cos(w) * 46 * k, p.y - 30 - o.t * 46 + Math.sin(w) * 15, 20 * Math.max(0.2, Math.abs(Math.cos(o.t * 8 + i))), { a: (1.1 - o.t) * 2.4 }); } } }); },
      hook(C, len, pow) {
        H.pose(C, 's', 420); const p0 = C.me(), a = Math.atan2(C.dy, C.dx); let t = null; if (!C.g) { const L = live().filter(m => X.mBeam(m, p0.x, p0.y - 24, C.dx, C.dy, len, 46)).sort((u, v) => X.mDist(u, p0.x, p0.y) - X.mDist(v, p0.x, p0.y)); t = L[0] || null; } const R = t ? Math.max(40, X.mDist(t, p0.x, p0.y - 24) + 10) : len, T = 0.2; add({ T: T + 0.3, y: () => Math.max(p0.y, p0.y + C.dy * R) + 8,
          upd: (o, dt) => { if (!o.hit && o.t >= T) { o.hit = 1; if (t && !t.dead) { area(C, t.x, t.y, 56, pow, m => X.sj.bind(m, 0.8)); fx(t.x, t.y - 24, 14, ['#FFFFFF', '#FFE27A', '#B8C8E0'], { max: 200 }); shake(C, 5); } } if (o.hit && t && !t.dead && lim(t)) { const p = C.me(), d = Math.hypot(t.x - p.x, t.y - p.y); if (d > 52) { const v = Math.min(d - 50, 1000 * dt); X.moveMon(t, (p.x - t.x) / d * v, (p.y - t.y) / d * v); } } },
          drp: (c, o) => { const p = C.me(), k = o.t < T ? o.t / T : 1 - (o.t - T) / 0.3, x1 = p.x + C.dx * R * k, y1 = p.y - 24 + C.dy * R * k, d = Math.max(1, R * k); c.save(); for (const [w, col] of [[6, '#1D2340'], [3.4, '#B8C8E0']]) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash([7, 4]); c.beginPath(); c.moveTo(p.x, p.y - 24); c.quadraticCurveTo((p.x + x1) / 2, (p.y - 24 + y1) / 2 + Math.min(18, d * 0.08), x1, y1); c.stroke(); } c.restore(); put(c, 'hook', x1, y1, 54, { rot: a, fy: C.dx < 0 }); } });
      },
      cannon(C, pow) { H.pose(C, 'c', 600); const p0 = C.me(), s = C.dx < 0 ? -1 : 1, x = p0.x + s * 40, y = p0.y + 8; for (let i = 0; i < 3; i++) H.wait(C, 0.15 + i * 0.24, () => { const t = C.t && !C.t.dead ? C.t : null, tx = t ? t.x : p0.x + C.dx * 220, ty = t ? t.y : p0.y + C.dy * 220, C2 = Object.assign({}, C, { tx: tx + (i - 1) * 26, ty: ty + (i % 2 ? 14 : -6), me: () => ({ x: x + s * 40, y: y - 14 }) }); fx(x + s * 62, y - 40, 20, ['#FFFFFF', '#FFE27A', '#FF9A3D', '#B8A898'], { angle: s > 0 ? 0 : Math.PI, spread: 0.5, min: 80, max: 300 }); shake(C, 4); H.lob(C2, { im: 'bomb', w: 28, r: 92, pow, fire: 1, T: 0.26 }); }); add({ T: 1.15, y: () => y, drp: (c, o) => { const k = [0.15, 0.39, 0.63].reduce((u, v) => Math.max(u, o.t >= v ? 1 - (o.t - v) * 7 : 0), 0); shade(c, x, y, 46, 0.3); put(c, 'cannon', x - s * 10 * Math.max(0, k), y + 4, 122, { ay: 1, fx: s < 0, a: Math.min(1, o.t * 9, (1.15 - o.t) * 5) }); } }); }
    };
    /* 전직 스킬(mainjob.js)이 함께 쓰는 도구 */
    const WI = {}, wsrc = (w, g) => (!g && X.wim && X.wim(w)) || window.GoRPGWeapon.big(w);
    Object.assign(H, { O, add, area, live, fx, shake, glow, shade, lim, cone,
      line(C, x, y, len, w, pow, on) { if (C.g) return; live().forEach(m => { if (X.mBeam(m, x, y, C.dx, C.dy, len, w)) { hit(C, m, pow); if (on && !m.dead) on(m); } }); },
      trickle(v) { const s = X.S(), T = X.ST(); if (!G.dead && s.hp > 0) s.hp = Math.min(T.hp, s.hp + T.hp * v); },
      // 무기 그림: 날 끝이 r 쪽을 봄
      wp(c, w, x, y, h, r, a, g) { const u = wsrc(w, g), i = WI[u] || (WI[u] = Object.assign(new Image(), { src: u })); if (!i.complete || !i.naturalWidth) return; c.save(); c.globalAlpha = Math.max(0, Math.min(1, a == null ? 1 : a)); c.translate(x, y); c.rotate(r + (w === 'fn' ? Math.PI / 2 : w === 'fs' ? Math.PI * 0.35 : Math.PI / 4)); c.imageSmoothingQuality = 'high'; c.drawImage(i, -h / 2, -h / 2, h, h); c.restore(); } });
    function beast(c, nm, x, y, h, f, a, hop, raw) { const s = X.spr(nm), im = s && s.img; if (!im) return; const w = (s.w || im.width) * h / (s.h || im.height); c.save(); c.globalAlpha *= Math.max(0, Math.min(1, a)); if (!raw) { c.fillStyle = 'rgba(10,16,36,.3)'; c.beginPath(); c.ellipse(x, y, w * 0.34, 6, 0, 0, P2); c.fill(); } c.translate(x, y - (hop || 0)); c.scale(f * (s.flip ? -1 : 1), 1); c.drawImage(im, -w / 2, -h + 3, w, h); c.restore(); }
    function ring(x, y, r, col) { add({ T: 0.55, y: () => y + 60, drp: (c, o) => { const k = o.t / 0.55; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - k) * 0.9; c.strokeStyle = col; c.lineWidth = 9 * (1 - k) + 2; c.beginPath(); c.ellipse(x, y, r * k + 20, (r * k + 20) * 0.72, 0, 0, P2); c.stroke(); c.restore(); } }); }

    const why = d => {   // 지금 쓸 수 있는지 (아니면 false)
      if (G.dead || G.ptDown || X.S().hp <= 0 || (G.pst && G.pst.stun > 0)) return false; if (G.pst && (G.pst.silence > 0 || G.pst.fear > 0 || G.pst.charm > 0)) { X.say(G.pst.silence > 0 ? '침묵! 지금은 스킬을 쓸 수 없어요' : '공포에 질려 스킬을 쓸 수 없어요!', 1.2); return false; }
      if (G.duel && G.duel.st !== 'fight') return false; if (d.w && ((X.ST() && X.ST().wt) || 'fs') !== d.w) { X.say(`${window.GoRPGWeapon.TYPE[d.w].name}을(를) 들어야 쓸 수 있어요`, 1.6); return false; } if (!d.safe && X.town()) { X.say('마을에서는 공격 스킬을 쓸 수 없어요', 1.6); return false; } if (d.R.move && G.pst && G.pst.root > 0) { X.say('발이 묶여서 쓸 수 없어요', 1.4); return false; } return true;
    };
    const ctx = (d, x, y, dx, dy, t, g) => ({ id: d.id, mj: d.mj, gm: d.gm, col: d.col, g, x, y, dx, dy, t, k: 1, cast: { n: 0, pv: g ? 0 : pvOf(d, X.S()) }, tx: t ? t.x : x + dx * 170, ty: t ? t.y : y + dy * 170 });
    const E = {
      O, H, X, tool: { beast, sj: X.sj },
      use(id) {
        const d = BY[id], S = X.S(); if (!d || !has(S, id) || (G.cds[id] || 0) > 0 || !why(d)) return false; const mp = Math.round(X.ST().mp * d.mpP / 100); if (S.mp < mp) { X.say('마나가 부족해요 (X: 마나 포션)', 1.6); return false; }
        const [dx, dy] = X.aim(420), t = live().length ? X.nearest(420) : null, C = ctx(d, G.px, G.py, dx, dy, t && (!t.pvp || duel()) && !t.hidden ? t : null, false); C.k = X.mul(lvOf(S, id)); C.me = () => ({ x: G.px, y: G.py });
        if (d.f(C) === false) return false; S.mp -= mp; G.cds[id] = d.cd * X.cdK(); X.sfx(d); X.net(id, dx, dy); return true;
      },
      peer(id, m, p) { const d = BY[id]; if (!d || O.length > 60) return; const l = Math.hypot(+m.dx || 1, +m.dy || 0) || 1, C = ctx(d, +m.x || p.x, (+m.y || p.y - 22) + 22, (+m.dx || (m.dy ? 0 : 1)) / l, (+m.dy || 0) / l, null, true); C.me = () => ({ x: p.x, y: p.y }); d.f(C); },   // 다른 사람이 쓴 것: 그림만
      on: id => X.sj.buffs().some(b => b.id === id) || !!(X.sj.shield() && X.sj.shield().id === id),
      tick(dt) {
        if (map !== G.map) { map = G.map; O.length = W.length = 0; } if (G.dead || (G.duel && G.duel.st !== 'fight')) W.length = 0;
        for (let i = W.length - 1; i >= 0; i--) if ((W[i].t -= dt) <= 0) { const w = W.splice(i, 1)[0]; w.f(); }
        for (let i = 0; i < O.length; i++) { const o = O[i]; o.t += dt; const a = o.upd ? o.upd(o, dt) : 1; if (a === false || o.t >= o.T) { O.splice(O.indexOf(o), 1); i--; if (o.end) o.end(); } }
        if ((chk -= dt) <= 0) { chk = 0.5; learn(); }
      },
      list(Q) { O.forEach(o => Q.push({ y: o.y(o), drp: c => o.drp(c, o) })); },
      learn, html
    };
    // 새로 쓸 수 있게 된 스킬: 빈 기본 스킬 칸에 넣고 알림 (S.sj.sk = 알린 데까지)
    function learn() {
      const S = X.S(), TC = window.GoRPGTeach; if (!S || !S.sj) return; const L = all(S), rd = S.sj.on.length ? TC.ready(S, S.sj.on[0]) : [], sig = S.sj.on.join() + ':' + L.length + ':' + rd.length; if (S.sj.sk === sig) return; const old = String(S.sj.sk || '').split(':'), nw = old[0] === S.sj.on.join() ? L.slice(+old[1] || 0) : L; S.sj.sk = sig; clean(S); X.dirty(); if (!nw.length) { if (rd.length > (old[0] === S.sj.on.join() ? +old[2] || 0 : 0)) X.say(`${rd[rd.length - 1].job} 스킬 「${rd[rd.length - 1].name}」을(를) 배울 수 있어요! ${TC.WHERE[TC.placeOf(rd[0].k)]}에게 가 보세요`.replace(/(약방|대장간|주막|잡화상)에게/, '$1에'), 4.5); return; }
      const put = nw.map(d => { if (S.slots.includes(d.id)) return 0; const i = S.slots.indexOf(null); if (i >= 0) S.slots[i] = d.id; return i >= 0 ? i + 1 : 0; }), d = nw[nw.length - 1]; X.say(nw.length > 1 ? `${d.job} 스킬 ${nw.length}가지를 익혔어요! 스킬 창에서 기본 스킬 칸에 골라 넣어요` : `${d.job} 스킬 「${d.name}」을(를) 익혔어요! ${put[0] ? `${put[0]}번 칸에 넣었어요` : '스킬 창에서 기본 스킬 칸에 넣어요'}`, 4.5);
    }
    // 「채집」 창 부직업 칸에 보이는 스킬 세 가지
    function html(k) { const S = X.S(), n = SJ.lv(S, k), TC = window.GoRPGTeach; return `<h4>${SJ.jobOf(k).J.n} 스킬 <small>기본 스킬 칸 1~5에 넣어 써요</small></h4><p class="sub">첫 스킬은 바로 쓰고, 나머지 두 가지는 숙련도 20(${TC.FM(TC.COST[20])} G)과 40(${TC.FM(TC.COST[40])} G)에 배우러 가요. ${TC.HOWTO[TC.placeOf(k)]}</p><ul class="rg-list">${LIST.filter(d => d.k === k).map(d => { const ok = n >= d.need, i = S.slots.indexOf(d.id); return `<li class="rg-row"><img src="${url(d.id)}" alt="" style="width:46px;height:46px;border-radius:9px;border:2px solid ${d.col};flex:none"><span class="grow"><span class="nm">${d.name}${i >= 0 ? ` <small style="color:#FFD23F">${i + 1}번 칸</small>` : ''}</span><span class="ds">${d.desc}<br><b style="color:#9CE8FF">${txt(d)}</b></span></span>${has(S, d.id) ? '<button type="button" class="rg-mini" data-rg2="skill">스킬 창</button>' : ok ? `<span class="rg-mini on">배울 수<br>있어요</span>` : `<button type="button" class="rg-mini" disabled>숙련도<br>${d.need}부터</button>`}</li>`; }).join('')}</ul>`; }
    window.GoRPGSubSkill.tool = E.tool;   // 시즌 융합(seasonfuse2*.js)이 함께 쓰는 동물 그림과 보호막·힘 켜기
    return E;
  }
  const reg = M => { const k = M.key || 'mj'; EXT[k] = M; M.rows.forEach(d => { d.x = k; BY[d.id] = d; }); }, wpOf = id => (BY[id] && BY[id].w) || '';   // wpOf = 이 무기를 들어야 쓰는 스킬 (전직 스킬)
  window.GoRPGSubSkill = { SK, BY, LIST, NEED, is, isM, reg, wpOf, view, has, all: S => all(S).concat(...Object.values(EXT).map(M => M.all(S))), lvOf, step, txt, url, img, icon, clean, rule: id => (BY[id] || { R: { no: 1 } }).R, engine };
})();
