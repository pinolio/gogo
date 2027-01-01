/* =========================================================
 * skillcom RPG — 부직업 15가지 (선생님 2027-01-01 11:33)
 *  「각 채집 숙련도 50이면 부직업 선택 가능 · 부직업별 숙련도도 따로 · 언제든 이장한테 가서 변경 · 직업 라이센스 5만 골드 · 스탯에서 채집을 누르면 세 길의 숙련도」
 *  「사냥 착한 길은 다른 무기들에게도 좋은 효과가 있는 것으로」 → 사냥꾼은 무기 갈래마다 다른 힘
 *  gather.js · craft.js · weapons.js 다음, game.js 앞에 부를 것 (서버 SQL 없음 · 저장 S.sj 는 캐릭터마다 따로)
 *
 *  JOB  : 채집 종류마다 [착한 길, 중간 길, 어둠의 길] { n 이름, d 한 줄, up(x) 늘 켜진 힘 글, top 숙련도 50의 힘 }   x = 숙련도 ÷ 50
 *  ITEM : 만드는 물건 30가지 [id, 이름, 재료, 필요한 숙련도, 갈래, 설명] · 한 번에 N개 · 누구나 쓸 수 있고, 그 부직업을 가진 사람이 쓰면 숙련도만큼 세짐 (최대 1.6배)
 *  숙련도 : 0~50, SUM[n] = 3000×(n/50)^1.6
 *    ① 짝이 되는 채집 1번 +1  ② 물건 만들기 = 재료 수 × 2 · × 4 (재료 세 개면 +6 · +12, 어느 직업이든 재료 하나의 값이 같음 · 장비를 만드는 직업은 장비 만들기 +10~40)
 *    ③ 길의 일: 착한 길 = 이장에게 물건을 나누어 마을 돕기, 중간 길 = 이장에게 납품하고 골드 받기 (하루 세 마을, 한 번 +40 · +60)
 *       어둠의 길 = 만든 물건으로 적 쓰러뜨리기 +1 (하루 120마리), 보부상·상단 습격 성공 +30
 *  ※ 값을 고칠 때: 물건 파는 값은 「살 수 없는 채집물」 값만 더한 것 → 시장에서 재료를 사서 골드를 불릴 수 없음
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS, GA = window.GoRPGGather, KD = GA.KIND, KS = ['herb', 'hunt', 'ore', 'wood', 'fish'];
  const CFG = { FEE: 100000, NEED: 50, MAX: 1, N: 2, PTS: [2, 4], WORK: [40, 60], WORKN: 5, DAY: 3, KILLS: 120, RAID: 30, FOND: 3, DARK: 10, CAUGHT: 0.05 };   // MAX 한 번에 켤 수 있는 부직업 수 (5 로 바꾸면 채집마다 하나씩)
  const PATH = [['착한 길', '#7CF0A0'], ['중간 길', '#FFD23F'], ['어둠의 길', '#C9A0FF']], PMAX = 50, SUM = Array.from({ length: PMAX + 1 }, (_, n) => Math.round(3000 * (n / PMAX) ** 1.6));
  const p0 = v => Math.round(v * 10) / 10;
  const JOB = {
    herb: [
      { n: '의원', d: '탕약을 달여 사람을 살려요', up: x => [`체력 포션 회복 +${p0(30 * x)}%`], top: '쓰러질 때 체력 30%로 다시 일어나요 (10분에 한 번)' },
      { n: '약방 상인', d: '몸에 좋은 보약을 지어 팔아요', up: x => [`포션 값 −${p0(15 * x)}%`, `보약과 음식이 ${p0(50 * x)}% 더 오래가요`], top: '보약과 음식을 두 가지까지 함께 먹을 수 있어요' },
      { n: '독살 암살자', d: '무기에 독을 바르고 독 연기를 던져요', up: x => [`독 피해 +${p0(50 * x)}%`], top: '독에 걸린 적에게 치명타 확률 +10%' }],
    hunt: [
      { n: '사냥꾼', d: '무기를 가리지 않고 사냥감을 쫓아요', up: x => [`몬스터에게 주는 피해 +${p0(8 * x)}% (모든 무기)`, `가까이 싸우는 무기: 받는 피해 −${p0(6 * x)}%`, `활·총·표창: 치명타 확률 +${p0(6 * x)}%`, `마법 지팡이·부채: 마나 회복 +${p0(30 * x)}%`], top: '적을 쓰러뜨릴 때마다 체력과 마나 3% 회복' },
      { n: '갖바치', d: '가죽으로 갑옷과 신발을 지어요', smith: ['ar', 'bt', 'cp', 'bl'], sm: '갑옷·신발·망토·허리띠', up: x => [`물리 방어 +${p0(4 * x)}%`], top: '한 등급 높은 장비가 나올 확률 +15%' },
      { n: '맹수 조련사', d: '늑대와 호랑이를 불러 함께 싸워요', up: x => [`부른 짐승의 피해 +${p0(50 * x)}%`], top: '짐승을 두 마리씩 불러요' }],
    ore: [
      { n: '대장장이', d: '쇠를 두드려 무기를 만들어요', smith: ['sw', 'dg', 'gn', 'db', 'md', 'sr', 'ax', 'ks', 'pg', 'fs', 'hm'], sm: '쇠 무기·투구', up: x => [`강화 비용 −${p0(15 * x)}%`], top: '한 등급 높은 장비가 나올 확률 +15%' },
      { n: '보석 세공사', d: '원석을 깎아 장신구를 만들어요', smith: ['nk', 'rg'], sm: '목걸이·반지', up: x => [`치명타 피해 +${p0(15 * x)}%`], top: '한 등급 높은 장비가 나올 확률 +15%' },
      { n: '화약장', d: '터지는 통과 묻는 화약을 써요', up: x => [`폭발 피해 +${p0(50 * x)}%`], top: '폭발이 1.3배 넓어져요' }],
    wood: [
      { n: '목수', d: '나무를 깎아 무기와 방패를 만들어요', smith: ['st', 'bw', 'sp', 'bo', 'fn'], sm: '지팡이·활·창·봉·부채', up: x => [`받는 피해 −${p0(4 * x)}%`], top: '한 등급 높은 장비가 나올 확률 +15%' },
      { n: '수레 장인', d: '수레를 만들어 짐을 많이 날라요', up: x => [`이동 속도 +${p0(8 * x)}%`, `채집으로만 얻는 것을 ${p0(20 * x)}% 비싸게 팔아요`], top: '모든 채집에서 하나 더 얻을 확률 +10%' },
      { n: '부적 도사', d: '저주를 걸고 도깨비를 불러요', up: x => [`부른 도깨비의 피해 +${p0(50 * x)}%`, `저주가 ${p0(50 * x)}% 더 오래가요`], top: '저주에 걸린 적에게 주는 피해 +10%' }],
    fish: [
      { n: '요리사', d: '물고기로 힘이 나는 음식을 만들어요', up: x => [`싸우지 않을 때 1초마다 체력 ${p0(0.5 * x)}% 회복`, `보약과 음식이 ${p0(50 * x)}% 더 오래가요`], top: '최대 체력 +5%' },
      { n: '어상', d: '물고기를 좋은 값에 사고팔아요', up: x => [`물고기를 ${p0(30 * x)}% 비싸게 팔아요`, `골드와 채집물 획득 +${p0(10 * x)}%`], top: '낚시에서 하나 더 얻을 확률 +15%' },
      { n: '해적', d: '그물과 깃발을 들고 상단을 습격해요', up: x => [`호위무사와 포졸에게 주는 피해 +${p0(20 * x)}%`, `습격해서 얻는 짐 +${p0(30 * x)}%`], top: '습격해서 얻는 짐 +20%, 깃발의 체력 흡수 두 배' }]
  };
  // k: heal 바로 회복 · eat 먹는 것(5분) · tool 지니는 것(10분) · 나머지는 싸움에 쓰는 것 · good 팔거나 납품하는 것
  const ITEM = {
    herb: [
      [['tang', '십전탕', { herbs: 2, danggui: 2 }, 'heal', '체력 35%와 마나 20%를 바로 회복해요. 20초마다 쓸 수 있어요'], ['uhwang', '우황청심환', { insam: 2, hasuo: 1 }, 'heal', '나쁜 상태를 모두 풀고 30초 동안 받는 피해를 10% 줄여요. 40초마다 쓸 수 있어요']],
      [['boyak', '기운 보약', { danggui: 2, insam: 1 }, 'eat', '5분 동안 공격력과 마력 +6%'], ['nalhwan', '날쌘 환', { insam: 1, hasuo: 1 }, 'eat', '5분 동안 이동 속도 +12%, 치명타 확률 +4%']],
      [['dokbyeong', '무기 독', { dokcho: 3 }, 'tool2', '60초 동안 모든 공격에 독이 묻어요. 3초 동안 맞힌 피해의 20%를 더 줘요'], ['dokyeon', '독 연기 병', { dokcho: 4, hasuo: 1 }, 'throw', '독 연기가 6초 동안 퍼져 안에 있는 적을 느리게 하고 피해를 줘요. 12초마다 던질 수 있어요']]],
    hunt: [
      [['olmu', '올무 덫', { rabbit: 2, roe: 1 }, 'trap', '발밑에 놓아요. 밟은 적이 다치고 2초 동안 묶여요. 8초마다 놓을 수 있어요'], ['yukpo', '사냥꾼의 육포', { roe: 2, antler: 1 }, 'eat', '5분 동안 1초마다 체력 0.6% 회복, 방어력 +5%']],
      [['deotot', '가죽 덧옷', { rabbit: 2, roe: 2 }, 'tool', '10분 동안 물리 방어 +5%'], ['gajuksin', '튼튼한 가죽신', { roe: 2, sable: 1 }, 'tool', '10분 동안 이동 속도 +10%, 방어력 +5%']],
      [['mikki', '늑대 미끼', { rabbit: 3, roe: 1 }, 'call', '늑대가 와서 60초 동안 함께 싸워요'], ['bummikki', '호랑이 미끼', { antler: 2, bile: 1 }, 'call', '호랑이가 와서 60초 동안 함께 싸워요']]],
    ore: [
      [['sutdol', '숫돌', { ironore: 3 }, 'tool', '10분 동안 주는 피해 +5%'], ['soepan', '쇠 덧판', { ironore: 4, silver: 1 }, 'tool', '10분 동안 방어력 +10%, 받는 피해 −3%']],
      [['norigae', '행운의 노리개', { amethyst: 1, copper: 2 }, 'tool', '10분 동안 골드와 채집물 획득 +15%'], ['guseul', '빛나는 구슬', { amethyst: 2, jade: 1 }, 'tool', '10분 동안 모든 속성 방어 +6%, 마나 회복 +20%']],
      [['jilryeo', '질려포통', { ironore: 2, copper: 1 }, 'throw', '던지면 터져서 둘레의 적이 크게 다쳐요. 6초마다 던질 수 있어요'], ['maehwa', '묻는 화약', { ironore: 4, silver: 1 }, 'trap', '땅에 묻어요. 밟으면 아주 크게 터져요. 12초마다 묻을 수 있어요']]],
    wood: [
      [['bangpae', '나무 방패', { oak: 2, zelkova: 1 }, 'shield', '60초 동안 최대 체력의 15%만큼 피해를 대신 막아요. 40초마다 쓸 수 있어요'], ['sonjabi', '다듬은 손잡이', { birch: 2, yew: 1 }, 'tool', '10분 동안 치명타 확률 +4%, 치명타 피해 +10%']],
      [['sure', '나무 수레', { pine: 3, oak: 2 }, 'tool', '10분 동안 채집에서 하나 더 얻을 확률 +20%'], ['bagu', '짐바구니', { zelkova: 2, birch: 1 }, 'tool', '10분 동안 채집이 25% 빨라지고 이동 속도 +5%']],
      [['jeoju', '저주 부적', { pine: 2, birch: 1 }, 'throw', '둘레의 적이 5초 동안 저주에 걸려 피해를 20% 더 받고 느려져요. 15초마다 쓸 수 있어요'], ['dokbu', '도깨비 부적', { yew: 1, birch: 1 }, 'call', '도깨비가 나타나 60초 동안 함께 싸워요']]],
    fish: [
      [['gui', '생선구이', { fgoby: 2, feunuh: 1 }, 'eat', '5분 동안 최대 체력 +6%'], ['yongbong', '용봉탕', { fmullet: 2, feel: 1 }, 'eat', '5분 동안 최대 체력과 마나 +6%, 공격력과 마력 +4%']],
      [['jeolim', '소금 절임 생선', { fgoby: 3, feunuh: 2 }, 'good', '장터에 팔거나 이장 댁에 납품해요'], ['jinsang', '진상품 상자', { feel: 1, fsturgeon: 1 }, 'good', '귀한 물고기를 담은 상자예요. 잡화상에 팔거나 이장 댁에 납품해요']],
      [['geumul', '갈고리 그물', { fgoby: 2, fmullet: 1 }, 'throw', '물고기를 주고 어부에게서 얻은 그물이에요. 둘레의 적이 2초 동안 묶이고 다쳐요. 15초마다 던질 수 있어요'], ['gitbal', '해적 깃발', { fbass: 2, feel: 1 }, 'tool2', '60초 동안 주는 피해 +8%, 준 피해의 1%만큼 체력 회복']]]
  };
  const BY = {}, USE = '쓰면 ';   // 물건 id → { kind 채집, p 길, i 0·1, r 재료, k 갈래 }
  KS.forEach(g => ITEM[g].forEach((L, p) => L.forEach(([id, name, rec, k, tx], i) => {
    const r = Object.entries(rec), v = r.reduce((a, [q, n]) => a + (ITEMS['m_' + q].fix ? ITEMS['m_' + q].sell * n : 0), 0), sell = Math.max(5, Math.round(v / CFG.N * (k === 'good' ? 1.25 : 1)));
    BY['sj_' + id] = { id: 'sj_' + id, g, p, i, r, k }; ITEMS['sj_' + id] = { id: 'sj_' + id, name, kind: k === 'good' ? 'sjg' : 'sjob', slot: null, stack: true, price: sell, sell, tier: 0, matImg: 'sj_' + id, desc: `${tx} · ${JOB[g][p].n}이(가) 만드는 물건` };
  })));
  const key = (g, p) => g + p, jobOf = k => { const g = KS.find(q => String(k).startsWith(q)), p = g ? +String(k).slice(g.length) : -1; return g && JOB[g][p] && key(g, p) === k ? { g, p, k, J: JOB[g][p] } : null; };
  const lvOf = c => { let n = 0; while (n < PMAX && (+c || 0) >= SUM[n + 1]) n++; return n; }, lv = (S, k) => lvOf(((S.sj || {}).pf || {})[k]);
  const fix = o => {
    const r = { on: [], pf: {}, d: [0, [], 0], rv: 0, sk: '', ln: [] }; if (!o || typeof o !== 'object' || Array.isArray(o)) return r;
    (Array.isArray(o.on) ? o.on : []).forEach(k => { const j = jobOf(k); if (j && r.on.length < CFG.MAX && !r.on.some(q => jobOf(q).g === j.g)) r.on.push(k); });
    KS.forEach(g => [0, 1, 2].forEach(p => { const v = Math.floor(+((o.pf || {})[key(g, p)]) || 0); if (v > 0) r.pf[key(g, p)] = Math.min(v, SUM[PMAX]); }));
    if (Array.isArray(o.d)) r.d = [Math.floor(+o.d[0] || 0), (Array.isArray(o.d[1]) ? o.d[1] : []).filter(v => typeof v === 'string').slice(0, 9), Math.max(0, Math.floor(+o.d[2] || 0))]; r.rv = Math.min(Date.now(), +o.rv || 0); if (typeof o.sk === 'string') r.sk = o.sk.slice(0, 40);
    KS.forEach(g => [0, 1, 2].forEach(p => [1, 2].forEach(i => { const k = key(g, p), id = 'sb.' + k + i; if (Array.isArray(o.ln) ? o.ln.includes(id) : lvOf(r.pf[k]) >= i * 20) r.ln.push(id); }))); return r;   // ln = 마을 사람에게 배운 스킬 (subteach.js). 전에 저절로 익힌 것은 그대로 배운 것으로
  };
  const on = (S, k) => !!(S.sj && S.sj.on.includes(k)), X0 = (S, k) => (on(S, k) ? lv(S, k) / PMAX : 0), top = (S, k) => on(S, k) && lv(S, k) >= PMAX;
  const SHOT = ['bw', 'gn', 'sr'], MAGIC = ['st', 'fn'];
  const EFF = {   // 지니는 동안의 힘 (q = 세기 1~1.6)
    sj_boyak: (s, q) => { s.atk *= 1 + 0.06 * q; s.mag *= 1 + 0.06 * q; }, sj_nalhwan: (s, q) => { s.spd += 12 * q; s.crit += 4 * q; }, sj_yukpo: (s, q) => { s.def *= 1 + 0.05 * q; },
    sj_deotot: (s, q) => { s.pdef += 5 * q; }, sj_gajuksin: (s, q) => { s.spd += 10 * q; s.def *= 1 + 0.05 * q; }, sj_soepan: (s, q) => { s.def *= 1 + 0.1 * q; },
    sj_norigae: (s, q) => { s.goldP = (s.goldP || 0) + 15 * q; }, sj_guseul: (s, q) => { Object.keys(s.edefs).forEach(e => { s.edefs[e] += 6 * q; }); s.mpRegen += 20 * q; }, sj_sonjabi: (s, q) => { s.crit += 4 * q; s.critD += 0.1 * q; }, sj_bagu: (s, q) => { s.spd += 5 * q; },
    sj_gui: (s, q) => { s.hp *= 1 + 0.06 * q; }, sj_yongbong: (s, q) => { s.hp *= 1 + 0.06 * q; s.mp *= 1 + 0.06 * q; s.atk *= 1 + 0.04 * q; s.mag *= 1 + 0.04 * q; }
  };
  const DMG = { sj_sutdol: 5, sj_gitbal: 8 };   // 켜진 동안 주는 피해 +% : 힘을 많이 찍은 사람에게도 글에 적힌 만큼 세지도록 힘과 더하지 않고 따로 곱함 (sj.mul)
  const isSk = id => /^(sb|mj|gm)\./.test(id);   // 스킬로 켠 것 (물건이 아님) → 대전에서는 절반 세기로 통함
  function half(s, f, q) { const a = Object.assign({}, s), e = Object.assign({}, s.edefs); f(s, q); Object.keys(s).forEach(k => { if (typeof s[k] === 'number' && s[k] !== a[k]) s[k] = ((+a[k] || 0) + s[k]) / 2; }); Object.keys(s.edefs).forEach(k => { s.edefs[k] = ((+e[k] || 0) + s.edefs[k]) / 2; }); }
  let B = [], off = false, dl = false;   // dl = 대전 중
  //   // B = 지금 켜진 것 [{ id, t 남은 초, T, q 세기 }]
  function stat(S, s) {
    const x = k => X0(S, k), h = x('hunt0'); if (h) { if (MAGIC.includes(s.wt)) s.mpRegen += 30 * h; else if (SHOT.includes(s.wt)) s.crit += 6 * h; }
    s.pdef += 4 * x('hunt1'); s.critD += 0.15 * x('ore1'); s.spd += 8 * x('wood1'); s.goldP = (s.goldP || 0) + 10 * x('fish1'); if (top(S, 'fish0')) s.hp *= 1.05; if (!off) B.forEach(b => { if (EFF[b.id]) EFF[b.id](s, b.q); }); else if (dl) B.forEach(b => { if (isSk(b.id) && EFF[b.id]) half(s, EFF[b.id], b.q); });
    const cap = D.STAT.defCap, r1 = v => Math.round(v * 10) / 10, ov = (v, c) => Math.max(0, v - c); s.sjo = [ov(s.spd, D.STAT.spdMax || 100), ov(s.pdef, cap) + Math.min(...Object.values(s.edefs).map(v => ov(v, cap)))];   // 이미 최대라서 넘친 이동 속도와 방어 → 절반은 주는 피해와 받는 피해로 (sj.mul · sj.take)
    s.pdef = Math.min(cap, r1(s.pdef)); Object.keys(s.edefs).forEach(e => { s.edefs[e] = Math.min(cap, r1(s.edefs[e])); }); s.spd = Math.min(D.STAT.spdMax || 100, r1(s.spd)); s.crit = r1(s.crit); s.dmg = r1(s.dmg); s.mpRegen = r1(s.mpRegen); s.goldP = r1(s.goldP); s.critD = Math.round(s.critD * 100) / 100; ['atk', 'mag', 'def', 'hp', 'mp'].forEach(k => { s[k] = Math.max(1, Math.round(s[k])); });
  }

  /* X: G · S() · ST() · Fx · float · say · item · take · count · restat · dirty(now) · hitMon · mDist · nearest(r) · aim(r) · spr(이름) 몬스터 그림 · icon(id) · fond(마을, n) · town() 지금 마을 · redraw */
  function engine(X) {
    const { G, Fx, float } = X, S = () => X.S(), sj = () => S().sj || (S().sj = fix(null)), L = { zone: [], trap: [], pet: [], boom: [] }, CD = {}; let calm = true, ch = -1, map = null, regen = 0, ask = null, shield = null, curAt = 0;
    const F = n => Math.round(n).toLocaleString('ko-KR'), x = k => X0(S(), k), has = k => on(S(), k), pow = it => 1 + 0.6 * x(key(it.g, it.p)), base = () => window.GoRPGWeapon.base(X.ST()), quiet = () => !!(G.duel || (G.map && G.map.M.train)), today = () => Math.floor((Date.now() + 324e5) / 864e5);
    const day = () => { const s = sj(); if (s.d[0] !== today()) s.d = [today(), [], 0]; return s.d; }, buff = id => B.find(b => b.id === id), boss = m => m.boss || m.def.kind === 'boss';
    function gain(k, n) {
      if (!has(k) || !(n > 0)) return; const s = sj(), a = lv(S(), k); if (a >= PMAX) return; s.pf[k] = Math.min(SUM[PMAX], (s.pf[k] || 0) + Math.round(n)); const b = lv(S(), k), j = jobOf(k);
      if (b > a) { float(G.px, G.py - 118, `${j.J.n} 숙련도 ${b}`, PATH[j.p][1], b % 5 === 0); X.restat(); if (a < 25 && b >= 25) { Fx.levelUp(G.px, G.py); X.say(`${j.J.n} 숙련도 25! 「${ITEM[j.g][j.p][1][1]}」을(를) 만들 수 있어요`, 4); } if (b >= PMAX) { Fx.levelUp(G.px, G.py); G.title = { t: 0, text: `${j.J.n}의 길을 끝까지 익혔어요`, sub: j.J.top }; } }
    }
    /* ---------- 싸움에 쓰는 것 ---------- */
    const HIT = { psn: 1, uq: 1, sj: 1, noStun: 1 }, mark = m => { m._sj = performance.now(); }, near = (a, b, r) => G.mons.filter(m => !m.dead && !m.pvp && !m.hidden && X.mDist(m, a, b - 14) < r);
    const bind = (m, t) => { if (m.pvp || m.def.noCC || m.def.noFx || m.def.fxQ === 0) return; m.stun = Math.max(m.stun || 0, boss(m) ? t * 0.2 : t); }, slow = (m, t) => { if (!m.pvp && !m.def.noCC && !m.def.noFx) m.slow = Math.max(m.slow || 0, boss(m) ? t * 0.4 : t); };
    const strike = (m, d) => { mark(m); return X.hitMon(m, d, [], HIT); };
    const poison = (m, d) => { if (m.pvp || m.def.noCC || m.dummy) return; const v = d * (1 + 0.5 * x('herb2')); mark(m); if (!m.psn || m.psn.dps < v || m.psn.t < 1) m.psn = { t: 3, dps: Math.max(v, m.psn ? m.psn.dps : 0), tick: m.psn ? m.psn.tick : 0.5 }; };   // 0.5초마다 dps
    const aimAt = r => { const m = X.nearest(r); if (m) return { x: m.x, y: m.y }; const [a, b] = X.aim(r); return { x: G.px + a * 130, y: G.py + b * 130 }; };
    function boomAt(a, b, r, d, big) { if (top(S(), 'ore2')) r *= 1.3; d *= 1 + 0.5 * x('ore2'); near(a, b, r).forEach(m => strike(m, d)); Fx.nova(a, b - 16, r, ['fire', 'earth']); Fx.burst(a, b - 20, big ? 46 : 30, Fx.pal('fire'), { min: 80, max: big ? 320 : 240 }); Fx.shock(a, b - 10, b, big ? 1.1 : 0.8, '#FFB050'); G.shake = Math.max(G.shake || 0, big ? 11 : 7); L.boom.push({ x: a, y: b, r, t: 0 }); }
    const CDT = { sj_tang: 20, sj_uhwang: 40, sj_dokyeon: 12, sj_olmu: 8, sj_jilryeo: 6, sj_maehwa: 12, sj_bangpae: 40, sj_jeoju: 15, sj_geumul: 15, sj_mikki: 10, sj_bummikki: 10, sj_dokbu: 10 };
    const left = id => Math.max(0, Math.ceil(((CD[id] || 0) - Date.now()) / 1000));
    function use(id) {   // 가방의 「쓰기」와 B 칸 (true = 썼음)
      const it = BY[id], st = X.ST(), n = ITEMS[id] && ITEMS[id].name; if (!it) return false; const no = t => { X.say(t, 2.4); return false; };
      if (it.k === 'good') return no(`${n}은(는) 잡화상에 팔거나 이장 댁에 납품하는 물건이에요`); if (G.dead) return false; if (G.duel) return no('대전 중에는 쓸 수 없어요'); if (G.map && G.map.M.train) return no('훈련장에서는 쓸 수 없어요');
      const fight = ['throw', 'trap', 'call'].includes(it.k); if (fight && G.map.M.kind !== 'field') return no('사냥터에서 쓸 수 있어요'); if (left(id)) return no(`${n}은(는) ${left(id)}초 뒤에 다시 쓸 수 있어요`);
      if (id === 'sj_tang' && S().hp >= st.hp && S().mp >= st.mp) return no('체력과 마나가 가득 찼어요'); if (!X.take(id, 1)) return false; const q = pow(it); if (CDT[id]) CD[id] = Date.now() + CDT[id] * 1000;
      if (id === 'sj_tang') { const h = Math.round(st.hp * Math.min(0.6, 0.35 * q)); S().hp = Math.min(st.hp, S().hp + h); S().mp = Math.min(st.mp, S().mp + Math.round(st.mp * 0.2 * q)); float(G.px, G.py - 70, '+' + F(h), '#3DDC84'); Fx.heal(G.px, G.py - 28, false); gain('herb0', 2); }
      else if (id === 'sj_uhwang') { G.pst = null; put(id, 30, q, 'aid'); Fx.heal(G.px, G.py - 28, false); gain('herb0', 2); }
      else if (it.k === 'eat') put(id, 300 * (1 + 0.5 * Math.max(x('herb1'), x('fish0'))), q, 'eat');
      else if (it.k === 'tool') put(id, 600, q, 'tool'); else if (it.k === 'tool2') put(id, 60, q, 'war');
      else if (id === 'sj_bangpae') { const v = Math.round(st.hp * 0.15 * q); shield = { hp: v, max: v, t: 60 }; Fx.nova(G.px, G.py - 24, 70, ['earth', 'light']); }
      else if (id === 'sj_dokyeon') { const a = aimAt(300); L.zone.push({ x: a.x, y: a.y, r: 92, t: 6, k: 0.1, d: base() * 0.55 * q }); Fx.burst(a.x, a.y - 14, 30, ['#7DFF6A', '#3E9E58', '#C9FFB0'], { min: 30, max: 120 }); }
      else if (id === 'sj_jilryeo') { const a = aimAt(300); boomAt(a.x, a.y, 92, base() * 2.5 * q); }
      else if (id === 'sj_geumul') { const a = aimAt(280); near(a.x, a.y, 130).forEach(m => { strike(m, base() * 1.5 * q); if (!m.dead) bind(m, 2); }); L.boom.push({ x: a.x, y: a.y, r: 130, t: 0, net: 1 }); }
      else if (id === 'sj_jeoju') { const T = 5 * (1 + 0.5 * x('wood2')); near(G.px, G.py, 250).forEach(m => { mark(m); m._sjc = performance.now() + T * 1000; if (!m.def.noCC && !m.def.noFx) m.curse = Math.max(m.curse || 0, boss(m) ? T * 0.6 : T); slow(m, 3); m.aggro = true; }); Fx.nova(G.px, G.py - 24, 250, ['dark', 'dark']); }
      else if (it.k === 'trap') { L.trap.push({ id, x: G.px, y: G.py, t: 60, arm: 0.6, q }); while (L.trap.length > 3) L.trap.shift(); }
      else if (it.k === 'call') { const nm = { sj_mikki: '숲 늑대', sj_bummikki: '북쪽 숲 호랑이', sj_dokbu: '다리 밑 도깨비' }[id], c = id === 'sj_dokbu' ? 'wood2' : 'hunt2', w = { sj_mikki: [0.42, 1, 46], sj_bummikki: [0.7, 1.2, 62], sj_dokbu: [0.42, 1.1, 58] }[id], k = c === 'hunt2' && top(S(), 'hunt2') ? 2 : 1; L.pet = []; for (let i = 0; i < k; i++) { L.pet.push({ id, nm, c, x: G.px + (i ? 40 : -40), y: G.py + 6, t: 60, cd: 0.5, d: w[0] * q * (k > 1 ? 0.65 : 1), at: w[1], h: w[2], f: 1, ph: i * 2 }); } Fx.burst(G.px, G.py - 20, 24, Fx.pal(c === 'wood2' ? 'dark' : 'earth')); }
      X.say(`${n}을(를) 썼어요`, 1.8); X.dirty(); return true;
    }
    function put(id, T, q, slot, o) { const two = slot === 'eat' && top(S(), 'herb1'); B = B.filter(b => b.id !== id); const same = B.filter(b => b.slot === slot); if (same.length >= (two ? 2 : 1)) B.splice(B.indexOf(same[0]), 1); B.push(Object.assign({ id, t: T, T, q, slot }, o)); X.restat(); Fx.burst(G.px, G.py - 28, 18, Fx.pal('light')); }
    /* ---------- 때리고 맞을 때 (game.js 가 부름) ---------- */
    const raider = m => ['cguard', 'ped', 'cart', 'cop'].includes(m.rd);
    const H = {
      // 주는 피해에 곱하는 값 (힘의 +%와 더하지 않고 곱함 → 스탯을 어떻게 찍었든 같은 만큼 세짐)
      mul: m => { let v = (1 + 0.08 * x('hunt0')) * (1 + (X.ST().sjo || [0])[0] / 200); if (raider(m)) v *= 1 + 0.2 * x('fish2'); if (top(S(), 'wood2') && m.curse > 0) v *= 1.1; if (m._sbM > performance.now()) v *= 1.2; if (!off) B.forEach(b => { if (DMG[b.id]) v *= 1 + DMG[b.id] * b.q / 100; }); return v; },
      duel: m => { let v = m._sbM > performance.now() ? 1.1 : 1; B.forEach(b => { if (isSk(b.id) && DMG[b.id]) v *= 1 + DMG[b.id] * b.q / 200; }); return v; },   // 대전에서 주는 피해: 스킬로 켠 것만 절반
      crit: m => (top(S(), 'herb2') && m.psn ? 10 : 0),
      hit(m, d, opt) { if (opt && opt.sb) m._sk = performance.now(); if (opt && opt.mj) m._mk = performance.now(); if (m.dummy || (opt && opt.sj) || quiet()) return; const b = buff('sj_dokbyeong'), g = buff('sj_gitbal'); if (b && !(opt && opt.psn)) poison(m, d * 0.035 * b.q); if (g && S().hp > 0 && !G.dead) { S().hp = Math.min(X.ST().hp, S().hp + Math.min(X.ST().hp * 0.02, d * 0.01 * g.q * (top(S(), 'fish2') ? 2 : 1))); if (g) mark(m); } },   // 0.5초마다 3.5%씩 여섯 번 = 20%쯤
      take(src) { if (src && src.pvp) { let v = 1; B.forEach(b => { if (b.cut && isSk(b.id)) v *= 1 - b.cut / 2; }); return v; } let k = (1 - 0.04 * x('wood0')) * (1 - (X.ST().sjo || [0, 0])[1] / 200); const w = X.ST().wt; if (!SHOT.includes(w) && !MAGIC.includes(w)) k *= 1 - 0.06 * x('hunt0'); if (!quiet()) { const u = buff('sj_uhwang'), p = buff('sj_soepan'); if (u) k *= 1 - 0.1 * u.q; if (p) k *= 1 - 0.03 * p.q; B.forEach(b => { if (b.cut) k *= 1 - b.cut; }); } return k; },
      absorb(d, src) { const pv = src && src.pvp; if (!shield || (pv && !isSk(shield.id))) return d; const a = Math.min(shield.hp, Math.round(pv ? d / 2 : d)); shield.hp -= a; float(G.px, G.py - 84, '방패 −' + F(a), '#FFD9A0'); if (shield.hp <= 0) { shield = null; Fx.burst(G.px, G.py - 24, 16, ['#8A5A2B', '#D8A05A']); } return Math.max(0, Math.round(d - a)); },
      revive() { if (!top(S(), 'herb0') || G.dead || G.duel || S().hp > 0 || Date.now() - (sj().rv || 0) < 600e3) return false; sj().rv = Date.now(); S().hp = Math.round(X.ST().hp * 0.3); G.inv = 1.5; G.texts.push({ x: G.px, y: G.py - 86, text: '기사회생!', color: '#7CF0A0', t: 0, big: true }); Fx.nova(G.px, G.py - 24, 120, ['light', 'wind']); X.dirty(); return true; },
      kill(m) {
        if (top(S(), 'hunt0') && !G.dead && S().hp > 0) { S().hp = Math.min(X.ST().hp, S().hp + X.ST().hp * 0.03); S().mp = Math.min(X.ST().mp, S().mp + X.ST().mp * 0.03); }
        const nw = performance.now(), on0 = sj().on[0], k = nw - (m._sk || -1e9) < 8000 ? on0 : nw - (m._sj || -1e9) < 8000 && sj().on.find(q => jobOf(q).p === 2); m._sk = m._sj = m._sbM = m._sjc = 0; m.psn = null;   /* 같은 자리에 다시 나온 적에게 표시나 독이 남지 않게 */ if (!k || m.lvl < S().lv - 15) return; const d = day(); if (d[2] < CFG.KILLS) { d[2]++; gain(k, 1); if (d[2] === CFG.KILLS) X.say('오늘 적을 쓰러뜨려 올릴 수 있는 부직업 숙련도를 모두 채웠어요', 3); }
      },
      loot(n) { const k = x('fish2'), r = Math.round(n * (1 + 0.3 * k + (top(S(), 'fish2') ? 0.2 : 0))), d = sj().on.find(q => jobOf(q).p === 2); if (d) gain(d, CFG.RAID); return r; }
    };
    /* ---------- 시간 ---------- */
    function tick(dt) {
      if (ch !== S().ch) { ch = S().ch; if (B.length || shield) { B = []; shield = null; X.restat(); } L.pet = []; L.trap = []; L.zone = []; }
      if (map !== G.map) { map = G.map; L.trap = []; L.zone = []; L.boom = []; L.pet.forEach((p, i) => { p.x = G.px - 30 - i * 30; p.y = G.py; }); if (!map || map.M.kind !== 'field' || quiet()) L.pet = []; }
      if (off !== quiet() || dl !== !!G.duel) { off = quiet(); if (dl !== !!G.duel) { dl = !!G.duel; B = B.filter(b => !isSk(b.id)); shield = null; } X.restat(); }   // 대전은 켜 둔 스킬 없이 시작하고, 끝나면 대전에서 켠 것도 지움
      if (B.length) { const n = B.length; B.forEach(b => { b.t -= dt; }); B = B.filter(b => { if (b.t > 0) return true; X.say(`${(ITEMS[b.id] || D.skillOf(b.id)).name}의 힘이 다했어요`, 2); return false; }); if (B.length !== n) X.restat(); }
      if (shield && (shield.t -= dt) <= 0) shield = null; L.boom = L.boom.filter(b => (b.t += dt) < 0.5);
      if (!G.dead && S().hp > 0 && !quiet()) { const y = buff('sj_yukpo'), r = (y ? 0.006 * y.q : 0) + (G.lastHit > 5 ? 0.005 * x('fish0') : 0); if (r) S().hp = Math.min(X.ST().hp, S().hp + X.ST().hp * r * dt); }
      L.zone = L.zone.filter(z => { z.t -= dt; if ((z.k -= dt) <= 0) { z.k = 0.6; near(z.x, z.y, z.r).forEach(m => { if (strike(m, z.d * (1 + 0.5 * x('herb2'))) && !m.dead) { slow(m, 1); poison(m, z.d * 0.15 * (1 + (X.ST().dmg || 0) / 100)); } }); } return z.t > 0; });
      L.trap = L.trap.filter(t => { t.t -= dt; if (t.arm > 0) { t.arm -= dt; return true; } const w = near(t.x, t.y, 34); if (!w.length) return t.t > 0; if (t.id === 'sj_maehwa') boomAt(t.x, t.y, 120, base() * 4.5 * t.q, true); else { near(t.x, t.y, 60).forEach(m => { strike(m, base() * 3 * t.q); if (!m.dead) bind(m, 2); }); Fx.burst(t.x, t.y - 10, 20, ['#D8A05A', '#FFE0A0']); } return false; });
      L.pet = L.pet.filter((p, i) => {
        p.t -= dt; p.cd -= dt; let g = null, bd = 330; G.mons.forEach(m => { if (m.dead || m.hidden || m.pvp || m.dummy || (!m.aggro && m.def.kind !== 'aggro' && !boss(m))) return; const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd && Math.hypot(m.x - G.px, m.y - G.py) < 380) { bd = d; g = m; } });
        const r = g ? Math.max(30, (g.r || 16) + 22) : 46, tx = g ? g.x : G.px - (G.face || 1) * (44 + i * 34), ty = g ? g.y : G.py + 4, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); p.go = d > (g ? r : 14); if (d > 620) { p.x = G.px; p.y = G.py; } else if (p.go) { const v = Math.min(d, (g ? 230 : 190) * dt); p.x += dx / d * v; p.y += dy / d * v; } if (Math.abs(dx) > 4) p.f = dx < 0 ? -1 : 1;
        if (g && d <= r + 8 && p.cd <= 0) { p.cd = p.at; p.hit = 0.25; strike(g, base() * p.d * (1 + 0.5 * x(p.c))); Fx.burst(g.x, g.y - 24, 8, Fx.pal(p.c === 'wood2' ? 'dark' : 'earth')); } if (p.hit > 0) p.hit -= dt; if (p.t <= 0) Fx.burst(p.x, p.y - 20, 16, Fx.pal('light')); return p.t > 0;
      });
    }
    /* ---------- 그리기 ---------- */
    const IC = {}, ic = id => { const i = IC[id] || (IC[id] = Object.assign(new Image(), { src: X.icon(id) })); return i.complete && i.naturalWidth ? i : null; };
    function list(Q, now) {
      L.zone.forEach(z => Q.push({ y: z.y - 20, drp: c => { c.save(); const a = Math.min(1, z.t) * 0.9; for (let i = 0; i < 9; i++) { const q = now / 1400 + i * 0.7, r = z.r * (0.15 + 0.6 * ((i * 0.37) % 1)), px = z.x + Math.cos(q + i) * r, py = z.y + Math.sin(q * 0.8 + i) * r * 0.55 - 8, g = c.createRadialGradient(px, py, 2, px, py, z.r * 0.5); g.addColorStop(0, `rgba(120,230,90,${0.34 * a})`); g.addColorStop(1, 'rgba(60,140,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(px, py, z.r * 0.5, 0, 7); c.fill(); } c.restore(); } }));
      L.trap.forEach(t => Q.push({ y: t.y - 30, drp: c => { const im = ic(t.id); c.save(); c.globalAlpha = t.arm > 0 ? 0.6 : 0.95; c.strokeStyle = t.id === 'sj_maehwa' ? '#FFB050' : '#FFE27A'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.ellipse(t.x, t.y, 32, 18, 0, 0, 7); c.stroke(); if (im) c.drawImage(im, t.x - 17, t.y - 22, 34, 34); c.restore(); } }));
      L.boom.forEach(b => b.net && Q.push({ y: b.y + 60, drp: c => { const k = b.t / 0.5, im = ic('sj_geumul'); if (!im) return; c.save(); c.globalAlpha = 1 - k * 0.8; const s = b.r * (0.8 + k * 0.8); c.drawImage(im, b.x - s / 2, b.y - s / 2 - 20, s, s * 0.8); c.restore(); } }));
      L.pet.forEach(p => Q.push({ y: p.y, drp: c => { const s = X.spr(p.nm), im = s && s.img; if (!im) return; const w = (s.w || im.width) * p.h / (s.h || im.height), b = p.go ? Math.abs(Math.sin(now / 90 + p.ph)) * 4 : Math.sin(now / 400 + p.ph), j = p.hit > 0 ? 10 : 0; c.save(); c.fillStyle = 'rgba(10,20,40,.3)'; c.beginPath(); c.ellipse(p.x, p.y, w * 0.34, 5, 0, 0, 7); c.fill(); c.translate(p.x + p.f * j, p.y - b); c.scale(p.f * (s.flip ? -1 : 1), 1); if (p.t < 3) c.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(now / 120)); c.drawImage(im, -w / 2, -p.h + 3, w, p.h); c.restore(); c.fillStyle = '#1D2340'; c.fillRect(p.x - 17, p.y + 6, 34, 5); c.fillStyle = '#7CF0A0'; c.fillRect(p.x - 16, p.y + 7, 32 * p.t / 60, 3); } }));
    }
    function hud(c, x0, y0) {   // 켜진 것: 그림과 남은 시간
      const A = B.map(b => [b.id, b.t, b.t / b.T]); if (shield) A.push([shield.id || 'sj_bangpae', shield.t, shield.hp / shield.max]); A.forEach(([id, t, k], i) => { const x1 = x0 + i * 38, im = ic(id); c.save(); c.fillStyle = '#0A0E24'; c.fillRect(x1 - 1, y0 - 1, 36, 48); c.fillStyle = '#22305E'; c.fillRect(x1 + 1, y0 + 1, 32, 32); if (im) c.drawImage(im, x1 + 2, y0 + 2, 30, 30); c.fillStyle = '#7CF0A0'; c.fillRect(x1 + 1, y0 + 33, 32 * Math.max(0, Math.min(1, k)), 3); c.font = '12px "Jua","Malgun Gothic",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFF6C2'; c.fillText(t >= 60 ? Math.ceil(t / 60) + '분' : Math.ceil(t) + '초', x1 + 17, y0 + 41); c.restore(); });
    }
    /* ---------- 만들기 ---------- */
    const times = r => Math.min(...r.map(([q, n]) => Math.floor(X.count('m_' + q) / n)));
    const ptOf = it => it.r.reduce((a, [, n]) => a + n, 0) * CFG.PTS[it.i], ptTx = j => ITEM[j.g][j.p].map(q => `「${q[1]}」 +${ptOf(BY['sj_' + q[0]])}점`).join(', ');
    function make(id, t) {
      const it = BY[id], k = it && key(it.g, it.p); if (!it || !has(k) || lv(S(), k) < it.i * 25 || !(t >= 1 && t <= 20) || times(it.r) < t) return; if (G.trade) { X.say('거래 중에는 만들 수 없어요', 2); return; }
      if (!X.count(id) && !X.room()) { X.say('가방이 가득 찼어요. 한 칸을 비워 주세요', 2.5); return; } it.r.forEach(([q, n]) => X.take('m_' + q, n * t)); X.item(id, CFG.N * t); gain(k, ptOf(it) * t); let c = 0;
      if (it.p === 2) for (let i = 0; i < t; i++) if (Math.random() < CFG.CAUGHT) c++; if (c) X.fond(S().home, -c); X.say(c ? `${ITEMS[id].name} ${CFG.N * t}개를 만들다가 마을 사람에게 들켰어요 · 마을 친분 −${c}` : `${ITEMS[id].name} ${CFG.N * t}개를 만들었어요`, c ? 3.5 : 2); X.dirty(true);
    }
    const SL = b => (/^([a-z]{2})\d/.exec(b) || [])[1], smithOf = b => sj().on.find(k => { const j = jobOf(k); return j.J.smith && j.J.smith.includes(SL(b)); });
    const smith = { fee: b => { const k = smithOf(b); return k ? 1 - 0.3 * x(k) : 1; }, up: (b, g) => { const k = smithOf(b); return k && g < 3 ? 0.15 * x(k) + (top(S(), k) ? 0.15 : 0) : 0; }, made: (b, g) => { const k = smithOf(b); if (k) gain(k, 10 * (g + 1)); }, note: () => { const k = sj().on.find(q => jobOf(q).J.smith); if (!k) return ''; const j = jobOf(k); return `<p class="sub"><b style="color:${PATH[j.p][1]}">${j.J.n} 숙련도 ${lv(S(), k)}</b> · ${j.J.sm}은(는) 수공비 −${p0(30 * x(k))}%, 한 등급 높게 나올 확률 ${p0(15 * x(k) + (top(S(), k) ? 15 : 0))}%</p>`; } };
    /* ---------- 이장의 일: 마을 돕기 · 납품 ---------- */
    const pay = it => Math.round(ITEMS[it.id].sell * CFG.WORKN * (it.k === 'good' ? 5.6 : 4.8));
    function work(id) {
      const it = BY[id], V = X.town(), d = day(); if (!it || it.p === 2 || !has(key(it.g, it.p)) || V.kind !== 'village' || d[1].includes(V.id) || d[1].length >= CFG.DAY || X.count(id) < CFG.WORKN) return; X.take(id, CFG.WORKN); d[1].push(V.id); X.fond(V.id, CFG.FOND); const g = it.p === 1 ? pay(it) : 0; S().gold += g; gain(key(it.g, it.p), CFG.WORK[it.i]); Fx.levelUp(G.px, G.py);
      X.say(g ? `${V.name}에 납품하고 ${F(g)} G를 받았어요 · 마을 친분 +${CFG.FOND}` : `${V.name} 사람들에게 ${ITEMS[id].name}을(를) 나누었어요 · 마을 친분 +${CFG.FOND}`, 3.5); X.dirty(true);
    }
    function choose(k) {
      const j = jobOf(k), V = X.town(); if (!j || V.kind !== 'village' || has(k) || GA.lv(S(), j.g) < CFG.NEED) return; if (S().gold < CFG.FEE) { X.say('골드가 모자라요', 2); return; } S().gold -= CFG.FEE; const s = sj(); s.on = s.on.filter(q => jobOf(q).g !== j.g); while (s.on.length >= CFG.MAX) s.on.shift(); s.on.push(k); L.pet = []; X.restat(); if (j.p === 2) X.fond(V.id, -CFG.DARK);
      Fx.levelUp(G.px, G.py); G.title = { t: 0, text: `부직업 「${j.J.n}」`, sub: `${KD[j.g].name} · ${PATH[j.p][0]}` }; X.say(j.p === 2 ? `이장이 못마땅해해요 · 마을 친분 −${CFG.DARK}` : `이장이 ${j.J.n} 면허를 내주었어요. 메뉴의 「채집」에서 물건을 만들어 보세요`, 4.5); X.dirty(true);
    }
    function click(d) {
      if (d.sjask) { ask = ask === d.sjask ? null : d.sjask; return true; } if (d.sjgo) { ask = null; choose(d.sjgo); return true; } if (d.sjmake) { const [id, n] = d.sjmake.split(':'); make(id, +n); return true; } if (d.sjwork) { work(d.sjwork); return true; } if (d.sjg) { G.sjG = G.sjG === d.sjg ? '' : d.sjg; return true; } return false;
    }
    /* ---------- 창 ---------- */
    const img = (id, s) => `<img src="${X.icon(id)}" alt="" style="width:${s}px;height:${s}px;flex:none">`, first = (g, p) => 'sj_' + ITEM[g][p][0][0];
    const barOf = k => { const c = Math.min(SUM[PMAX], sj().pf[k] || 0), n = lvOf(c); return { n, c, w: n >= PMAX ? 100 : Math.floor((c - SUM[n]) / (SUM[n + 1] - SUM[n]) * 100), nx: n >= PMAX ? '끝까지 익혔어요' : `다음까지 ${F(SUM[n + 1] - c)}점` }; };
    // 스탯 창: 채집 다섯 가지 → 누르면 세 길의 숙련도
    function statHtml() {
      const g = G.sjG || '', a = sj().on[0] && jobOf(sj().on[0]); return `<div class="rg-sj"><h4>부직업(채집) ${sj().on.length ? sj().on.map(k => { const j = jobOf(k); return `<small style="color:${PATH[j.p][1]}">${j.J.n} ${lv(S(), k)}</small>`; }).join(' ') : '<small>부직업 없음</small>'}</h4><p class="sub">채집을 누르면 세 갈래 부직업의 숙련도가 나와요.</p><div class="g5">${KS.map(q => `<button type="button" data-sjg="${q}" aria-pressed="${g === q}" style="--c:${KD[q].col}"><img src="games/action/rpg/img/gather/t_${q}.webp?v=1" alt=""><b>${KD[q].name.replace(/ .*$/, '')}</b><span>${GA.lv(S(), q)}<small>/50</small></span></button>`).join('')}</div>${g ? `<div class="p3">${[0, 1, 2].map(p => { const k = key(g, p), b = barOf(k), J = JOB[g][p]; return `<div style="--c:${PATH[p][1]}" class="${has(k) ? 'on' : ''}">${img(first(g, p), 40)}<div><em>${PATH[p][0]}</em><b>${J.n}${has(k) ? ' <i>지금</i>' : ''}</b><u><i style="width:${b.w}%"></i></u><small>${b.nx}</small></div><strong>${b.n}</strong></div>`; }).join('')}</div>` : ''}<p class="sub" style="margin-top:8px"><button type="button" class="btn sm" data-rg2="gather">채집 창 열기</button></p></div>`;
    }
    const HOW = j => [`${KD[j.g].name} 한 번에 +1점`, j.J.smith ? `물건 만들기: ${ptTx(j)} · 대장간에서 ${j.J.sm} 만들기 +10~40점` : `물건 만들기: ${ptTx(j)}${j.k === 'herb0' ? ' · 내가 지은 탕약 쓰기 +2점' : ''}`, j.p === 0 ? `이장 댁에서 마을 돕기 +${CFG.WORK[0]}점, +${CFG.WORK[1]}점 (하루 세 마을)` : j.p === 1 ? `이장 댁에 납품하기 +${CFG.WORK[0]}점, +${CFG.WORK[1]}점 (하루 세 마을, 골드도 받아요)` : `만든 물건으로 적 쓰러뜨리기 +1점 (오늘 ${day()[2]}/${CFG.KILLS}) · 보부상이나 상단 습격 +${CFG.RAID}점`, `부직업 스킬로 적 쓰러뜨리기 +1점${j.p === 2 ? ' (위의 120마리에 함께 세요)' : ` (오늘 ${day()[2]}/${CFG.KILLS})`}`];
    const force = j => j.J.up(Math.max(0, lv(S(), j.k) / PMAX)).concat(j.J.smith ? [`${j.J.sm} 만들 때 수공비 −${p0(30 * lv(S(), j.k) / PMAX)}%, 한 등급 높게 나올 확률 +${p0(15 * lv(S(), j.k) / PMAX)}%`] : []);
    function workHtml() {   // 「채집」 창의 부직업 칸
      if (!sj().on.length) { const ok = KS.filter(g => GA.lv(S(), g) >= CFG.NEED); return `<div class="rg-sj"><p class="rg-gtn">${ok.length ? `<b style="color:#7CF0A0">${ok.map(g => KD[g].name).join(', ')}</b> 숙련도가 50이에요. 마을 이장 댁의 「부직업(채집)」에서 길을 고를 수 있어요.` : '아직 부직업이 없어요. 채집 숙련도가 50이 되면 마을 이장 댁에서 고를 수 있어요.'}</p>${KS.map(g => `<h4 style="color:${KD[g].col}">${KD[g].name} <small>숙련도 ${GA.lv(S(), g)}/50</small></h4><div class="p3">${[0, 1, 2].map(p => { const J = JOB[g][p], b = barOf(key(g, p)); return `<div style="--c:${PATH[p][1]}">${img(first(g, p), 40)}<div><em>${PATH[p][0]}</em><b>${J.n}</b><small>${J.d}</small></div><strong>${b.n}</strong></div>`; }).join('')}</div>`).join('')}</div>`; }
      return `<div class="rg-sj">${sj().on.map(k => { const j = jobOf(k), b = barOf(k); return `<section class="sjm" style="--c:${PATH[j.p][1]}"><header>${img(first(j.g, j.p), 52)}<div><em>${KD[j.g].name} · ${PATH[j.p][0]}</em><b>${j.J.n}</b><u><i style="width:${b.w}%"></i></u><small>${b.nx}</small></div><strong>${b.n}<small>/50</small></strong></header><ul>${force(j).map(t => `<li>${t}</li>`).join('')}<li class="${b.n >= PMAX ? '' : 'no'}">숙련도 50: ${j.J.top}</li></ul></section>${X.skills(k)}
        <h4>물건 만들기</h4><ul class="rg-list">${ITEM[j.g][j.p].map((q, i) => { const id = 'sj_' + q[0], it = BY[id], t = times(it.r), lk = b.n < i * 25, m = Math.min(20, t); return `<li class="rg-row">${img(id, 44)}<span class="grow"><span class="nm">${q[1]} ×${CFG.N} <small style="color:#9AE6FF;white-space:nowrap">가진 수 ${X.count(id)}</small></span><span class="ds">${q[4]}</span><span class="ds rg-mats">${it.r.map(([w, n]) => `<span class="${X.count('m_' + w) >= n ? 'ok' : 'no'}"><img src="${X.icon('m_' + w)}" alt="">${ITEMS['m_' + w].name} <b>${X.count('m_' + w)}/${n}</b></span>`).join('')}</span></span>${lk ? `<button type="button" class="rg-mini" disabled>숙련도<br>25부터</button>` : `<button type="button" class="rg-mini" data-sjmake="${id}:1" ${t ? '' : 'disabled'}>${t ? '만들기' : '재료 부족'}</button>${m > 1 ? `<button type="button" class="rg-mini ghost" data-sjmake="${id}:${m}">${m}번</button>` : ''}`}</li>`; }).join('')}</ul>
        <h4>숙련도 올리는 방법</h4><ol>${HOW(j).map(t => `<li>${t}</li>`).join('')}</ol>${j.p === 2 ? `<p class="sub">어둠의 물건을 만들다가 가끔 마을 사람에게 들키면 친분이 1 줄어요.</p>` : ''}`; }).join('')}<p class="sub">만든 물건은 가방에서 「쓰기」를 누르거나 B 칸에 넣어 써요. 누구나 쓸 수 있지만, 그 부직업을 가진 사람이 쓰면 숙련도만큼 더 세요. 다른 부직업으로 바꿔도 숙련도는 남아요.</p></div>`;
    }
    function chiefHtml() {   // 이장 댁 「부직업(채집)」
      const V = X.town(), d = day(), cur = sj().on.map(jobOf), done = d[1].includes(V.id), full = d[1].length >= CFG.DAY;
      let h = `<div class="rg-sj"><div class="rg-sellall"><span>${cur.length ? `지금 부직업(채집)은 <b style="color:${PATH[cur[0].p][1]}">${cur.map(j => j.J.n).join(', ')}</b>이에요` : '아직 부직업이 없어요'} · 면허값 <b>${F(CFG.FEE)} G</b> · 가진 골드 ${F(S().gold)} G</span></div><p class="sub">채집 숙련도가 50이 되면 그 채집의 세 갈래 가운데 하나를 고를 수 있어요. ${CFG.MAX > 1 ? '채집마다 하나씩 고를 수 있어요.' : '부직업은 하나만 가질 수 있어요.'} 바꿀 때마다 면허값을 내고, 전에 익힌 숙련도는 그대로 남아요.</p>`;
      cur.filter(j => j.p < 2).forEach(j => { h += `<h4>${j.p ? '장터에 납품하기' : '마을 돕기'} <small>오늘 ${d[1].length}/${CFG.DAY}곳</small></h4><ul class="rg-list">${ITEM[j.g][j.p].map((q, i) => { const id = 'sj_' + q[0], c = X.count(id); return `<li class="rg-row">${img(id, 40)}<span class="grow"><span class="nm">${q[1]} ${CFG.WORKN}개 <small style="color:#9AE6FF">가진 수 ${c}</small></span><span class="ds">숙련도 +${CFG.WORK[i]}점, 마을 친분 +${CFG.FOND}${j.p ? `, ${F(pay(BY[id]))} G` : ''}</span></span><button type="button" class="rg-mini" data-sjwork="${id}" ${!done && !full && c >= CFG.WORKN ? '' : 'disabled'}>${done ? '오늘 함' : full ? '내일 다시' : c < CFG.WORKN ? '모자람' : j.p ? '납품하기' : '나누어 주기'}</button></li>`; }).join('')}</ul>`; });
      return h + KS.map(g => { const n = GA.lv(S(), g), ok = n >= CFG.NEED; return `<h4 style="color:${KD[g].col}">${KD[g].name} <small>숙련도 ${n}/50${ok ? '' : ' · 50이 되면 열려요'}</small></h4><ul class="rg-list">${[0, 1, 2].map(p => { const k = key(g, p), j = jobOf(k), b = barOf(k), me = has(k), q = ask === k; return `<li class="rg-row" style="border-color:${me ? PATH[p][1] : ''}">${img(first(g, p), 44)}<span class="grow"><span class="nm" style="color:${PATH[p][1]}">${j.J.n} <small>${PATH[p][0]} · 숙련도 ${b.n}</small></span><span class="ds">${j.J.d}. 만드는 것: ${ITEM[g][p].map(w => w[1]).join(', ')}${j.J.smith ? ` · ${j.J.sm}` : ''}</span>${q ? `<span class="ds" style="color:#FFE9A0">${j.J.up(1).join(' · ')} (숙련도 50일 때)<br>숙련도 50: ${j.J.top}${p === 2 ? `<br>이 마을 친분이 ${CFG.DARK} 줄어요` : ''}</span>` : ''}</span>${me ? '<span class="rg-mini on">지금 부직업</span>' : !ok ? `<button type="button" class="rg-mini ghost" data-sjask="${k}">${q ? '접기' : '살펴보기'}</button>` : q ? `<button type="button" class="rg-mini warn" data-sjgo="${k}" ${S().gold >= CFG.FEE ? '' : 'disabled'}>${S().gold >= CFG.FEE ? `면허 받기<br>${F(CFG.FEE)} G` : '골드 부족'}</button><button type="button" class="rg-mini ghost" data-sjask="${k}">취소</button>` : `<button type="button" class="rg-mini" data-sjask="${k}">고르기</button>`}</li>`; }).join('')}</ul>`; }).join('') + '</div>';
    }
    const E = Object.assign(H, { bind, slow, poison, near, put, guard(v, t, id) { if (shield && shield.hp > v) { shield.t = Math.max(shield.t, t); return; } shield = { hp: Math.round(v), max: Math.round(v), t, id }; }, L, tick, list, hud, use, click, gain, smith, statHtml, workHtml, chiefHtml, left,
      got: (g, t) => { const k = sj().on.find(q => jobOf(q).g === g); if (k) gain(k, 1); }, more: g => (top(S(), 'wood1') ? 0.1 : 0) + (g === 'fish' && top(S(), 'fish1') ? 0.15 : 0) + (buff('sj_sure') ? 0.2 * buff('sj_sure').q : 0), quick: () => (buff('sj_bagu') ? 1 - Math.min(0.4, 0.25 * buff('sj_bagu').q) : 1),
      potHeal: () => 1 + 0.3 * x('herb0'), potCost: () => 1 - 0.15 * x('herb1'), forge: () => 1 - 0.15 * x('ore0'), pure: f => { const o = off; off = true; try { return f(); } finally { off = o; } }, buffs: () => B, shield: () => shield, wipe: () => { B = []; shield = null; Object.keys(CD).forEach(k => delete CD[k]); } });
    window.GoRPGMarket.setFix(k => 1 + 0.2 * x('wood1') + (/^f(goby|eunuh|mullet|bass|eel|sturgeon)$/.test(k) ? 0.3 * x('fish1') : 0)); return E;
  }
  const css = '.rg-sj h4 { margin: 12px 0 5px; font-size: 16px; color: #FFD23F; } .rg-sj h4 small { font-size: 13px; color: #D6E4FF; margin-left: 4px; } .rg-sj ol { margin: 4px 0 8px; padding-left: 22px; color: #FFF4D0; font-size: 14px; line-height: 1.6; } .rg-sj .g5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; } .rg-sj .g5 button { min-width: 0; padding: 6px 2px; border: 2px solid var(--c); border-radius: 8px; background: #17234A; color: #FFFFFF; cursor: pointer; font: inherit; } .rg-sj .g5 button[aria-pressed="true"] { background: var(--c); color: #1D2340; } .rg-sj .g5 img { width: 30px; height: 30px; display: block; margin: 0 auto 2px; } .rg-sj .g5 b { display: block; font-size: 14px; } .rg-sj .g5 span { font-size: 17px; } .rg-sj .g5 span small { font-size: 11px; }'
    + '.rg-sj .p3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 7px; margin-top: 7px; } .rg-sj .p3 > div { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 7px 9px; border: 2px solid var(--c); border-radius: 8px; background: #101A3A; } .rg-sj .p3 > div.on { background: #22305E; box-shadow: 0 0 0 2px #FFFFFF; } .rg-sj .p3 > div > div { flex: 1; min-width: 0; } .rg-sj em { font-style: normal; font-size: 12px; color: var(--c); display: block; } .rg-sj .p3 b { font-size: 15px; color: #FFFFFF; display: block; } .rg-sj .p3 b i { font-style: normal; font-size: 11px; color: #1D2340; background: var(--c); border-radius: 4px; padding: 1px 5px; } .rg-sj .p3 small { font-size: 12px; color: #D6E4FF; } .rg-sj strong { font-size: 26px; color: var(--c); line-height: 1; } .rg-sj strong small { font-size: 13px; }'
    + '.rg-sj u { display: block; height: 8px; margin: 4px 0 2px; border-radius: 4px; background: #050817; overflow: hidden; text-decoration: none; } .rg-sj u i { display: block; height: 100%; background: var(--c); } .rg-sj .sjm { border: 2px solid var(--c); border-radius: 9px; padding: 9px 11px; background: linear-gradient(180deg, #1B2956, #0E1530); } .rg-sj .sjm header { display: flex; align-items: center; gap: 10px; } .rg-sj .sjm header div { flex: 1; min-width: 0; } .rg-sj .sjm header b { font-size: 20px; color: #FFFFFF; } .rg-sj .sjm header div small { font-size: 12px; color: #D6E4FF; } .rg-sj .sjm ul { margin: 7px 0 0; padding-left: 20px; color: #7DFFC4; font-size: 14px; line-height: 1.55; } .rg-sj .sjm li.no { color: #FFB36B; }';
  const help = () => [KS.map(g => [`<b style="color:${KD[g].col}">${KD[g].name}</b>`, JOB[g].map((J, p) => `<b style="color:${PATH[p][1]}">${J.n}</b>`).join(', ')]), ['채집 숙련도가 <b>50</b>이 되면 마을 <b>이장 댁 「부직업(채집)」</b>에서 착한 길, 중간 길, 어둠의 길 가운데 하나를 골라요. 면허값은 <b>100,000 G</b>이고, 언제든 같은 값으로 바꿀 수 있어요.', '부직업마다 숙련도가 따로 있고, 바꿔도 사라지지 않아요. 숙련도는 그 채집을 하거나, 물건을 만들거나, 그 길의 일을 하면 올라요.', '착한 길은 이장 댁에서 마을을 돕고, 중간 길은 납품하고, 어둠의 길은 만든 물건으로 싸우거나 습격하면 많이 올라요.', '이동 속도(100%)나 방어(75%)가 이미 최대인 캐릭터는, 부직업으로 넘친 만큼의 <b>절반</b>이 주는 피해 증가와 받는 피해 감소로 바뀌어요.', '물건은 메뉴의 <b>「채집」 → 「부직업(채집)」</b>에서 만들고, 가방이나 B 칸에서 써요.', '부직업마다 <b>기본 스킬 3가지</b>가 있어요. 첫 스킬은 부직업을 받으면 바로 쓰고, 숙련도 <b>20</b>(5,000 G)과 <b>40</b>(15,000 G)의 스킬은 마을에서 배워요. 의원과 약방 상인은 <b>약방</b>, 대장장이와 보석 세공사와 화약장은 <b>대장간</b>, 요리사는 <b>주막</b>, 어상은 <b>잡화상</b>, 사냥꾼과 갖바치와 목수와 수레 장인은 마을의 <b>채집꾼</b>, 어둠의 길은 <b>뒷골목의 숨은 스승</b>이 가르쳐요. 숨은 스승이 있는 마을은 주막에서 들을 수 있어요. 어느 무기를 들어도 기본 스킬 칸 1~5에 넣어 쓸 수 있어요. 스킬의 숙련도는 부직업 숙련도와 같아요. 숙련도 50이 되면 시즌마다 정해진 짝과 융합할 수 있어요. 대전에서도 쓸 수 있어요.']];
  window.GoRPGSubJob = { EFF, DMG, CFG, JOB, ITEM, BY, KS, PATH, SUM, PMAX, lvOf, lv, fix, stat, jobOf, engine, css, help };
})();
