/* skillcom RPG — 조선·중국·일본 갑옷과 투구 (선생님 2026-12-27 20:27 "청나라, 조선, 일본 관련된 갑옷이랑 투구 등등을 더 만들자. 사람들이 다양하게 입을수 있게")
   12벌 × 투구·갑옷·신발 = 36개. 저마다 입은 모습(avatar/gear 의 hv_·ar·arb·bt·btf·btb + 이름)과 ★ 효과가 있음.
   얻는 곳: 조선 = 한반도 사냥터 · 중국 = 중국과 한반도 북쪽 · 일본 = 일본과 왜군·해적이 나오는 곳 · 마을 장비 상인(전설은 빼고)
   단계가 낮은 옷도 끝까지 입을 수 있게 Lv.81 단계의 '명장의 …' 를 함께 둠 (사냥터 권장 Lv.81부터 · 일본·중국 장비 상인) */
(() => {
  'use strict';
  const D = window.GoRPGData, UQ = window.GoRPGUniq, ITEMS = D.ITEMS;
  const NAT = { kr: '조선', cn: '중국', jp: '일본', ju: '건주여진' }, PART = { hm: 'helmet', ar: 'armor', bt: 'boots' };
  // [이름표(입은 모습), 나라, 단계, 정예, 빛깔, [투구 이름, 효과, 설명], [갑옷 …], [신발 …]]
  const SETS = [
    ['k1', 'kr', 0, 0, '#7FA8E8', ['포졸의 벙거지', [['exp', 8]], '고을을 지키던 포졸이 쓰던 모자. 붉은 술이 달려 있어요.'], ['포졸의 군복', [['farGuard', 8]], '흰 저고리 위에 남색 쾌자를 겹쳐 입은 군복.'], ['포졸의 검은 신', [['move', 8]], '밤새 고을을 돌아도 발이 편한 검은 신.']],
    ['j1', 'jp', 1, 0, '#8FA0C8', ['아시가루의 진가사', [['farGuard', 10]], '일본의 보병 아시가루가 쓰던 삿갓 모양 쇠모자.'], ['아시가루의 판갑', [['near', 10]], '옻칠한 쇠판 하나로 가슴을 가리는 가벼운 갑옷.'], ['아시가루의 짚신', [['killSpd', 18, { sec: 3 }]], '무명 각반에 쇠 조각을 덧댄 보병의 신.']],
    ['c1', 'cn', 2, 0, '#E08070', ['명나라 보졸의 철모', [['hpUp', 6]], '챙이 넓어 화살비를 막아 주던 명나라 군사의 쇠모자.'], ['명나라 보졸의 면갑', [['block', 8]], '솜을 두껍게 누비고 쇠 징을 박은 붉은 갑옷.'], ['명나라 보졸의 가죽신', [['moveHeal', 0.8]], '먼 길을 걸어 온 군사의 튼튼한 가죽신.']],
    ['k2', 'kr', 3, 1, '#C0C8D8', ['간주형 투구', [['critDmg', 12]], '정수리에 긴 기둥을 세운 조선 앞 시기의 투구.'], ['철 찰갑', [['lowGuard', 20]], '작은 쇠 비늘을 붉은 끈으로 하나하나 엮은 갑옷.'], ['찰갑 군화', [['near', 12]], '쇠 비늘을 덧대어 발등까지 지키는 군화.']],
    ['j2', 'jp', 4, 1, '#D8B860', ['초승달 투구', [['critDmg', 15]], '이마에 금빛 초승달을 세운 검은 투구.'], ['검은 구족 갑옷', [['counter', 18, { sec: 2 }]], '쇠판을 남색 끈으로 엮은 일본 무사의 갑옷.'], ['검은 구족 정강이받이', [['dashCd', 15]], '옻칠한 쇠로 정강이를 감싼 무사의 신.']],
    ['c2', 'cn', 5, 1, '#6F90F0', ['팔기군의 투구', [['far', 14]], '여덟 깃발 군대, 청나라 팔기군의 남색 투구.'], ['팔기군의 정갑', [['resAll', 8]], '비단 속에 쇠 조각을 대고 놋쇠 못을 줄지어 박은 갑옷.'], ['팔기군의 장화', [['basicSpd', 10]], '말을 타고 초원을 달리던 군사의 장화.']],
    ['k3', 'kr', 6, 1, '#F06A5A', ['붉은 두정 투구', [['bossGuard', 10]], '붉은 드림에 검은 털을 두른 조선 장수의 투구.'], ['붉은 두정갑', [['runGuard', 12]], '붉은 천 속에 쇠 조각을 대고 놋쇠 못을 박은 조선의 대표 갑옷.'], ['두정 군화', [['exec', 14]], '놋쇠 못이 반짝이는 조선 장수의 군화.']],
    ['j3', 'jp', 7, 1, '#FF7A5A', ['사슴뿔 투구', [['giant', 16]], '커다란 사슴뿔을 세워 멀리서도 눈에 띄는 붉은 투구.'], ['붉은 구족 갑옷', [['rage', 4, { max: 5 }]], '온통 붉게 칠해 용맹함을 뽐내던 갑옷.'], ['붉은 구족 정강이받이', [['dashCd', 20]], '붉은 옻칠을 한 정강이받이와 검은 신.']],
    ['c3', 'cn', 8, 1, '#E8E0B0', ['봉황 날개 투구', [['boss', 14]], '양옆에 금빛 봉황 날개를 단 명나라 장수의 투구.'], ['산문갑', [['thorn', 80], ['block', 6]], '뫼 산(山) 자 모양 쇠 조각을 맞물려 짠 갑옷.'], ['산문갑 군화', [['stillSh', 10, { sec: 2, cd: 8 }]], '사자 얼굴 장식을 단 명나라 장수의 군화.']],
    ['k4', 'kr', 9, 1, '#FFD23F', ['대장군의 용봉 투구', [['boss', 18]], '금빛 용과 봉황을 새긴 조선 대장군의 투구.'], ['황금 두정갑', [['lowGuard', 25], ['hpUp', 10]], '금빛 비늘과 붉은 비단으로 지은 조선 대장군의 갑옷.'], ['대장군의 군화', [['killCd', 0.8], ['spdUp', 5]], '백만 군사의 앞에 서던 대장군의 군화.']],
    ['c4', 'cn', 9, 1, '#FFC93A', ['황제의 대열 투구', [['goldUp', 15], ['exp', 10]], '청나라 황제가 군사를 둘러볼 때 쓰던 투구.'], ['황제의 대열갑', [['resAll', 10], ['manaSh', 15]], '노란 비단에 용을 수놓은 청나라 황제의 갑옷.'], ['황제의 비단 장화', [['castSpd', 20, { sec: 2 }], ['mpKill', 2]], '용이 구름을 타고 노는 노란 비단 장화.']],
    ['j4', 'jp', 9, 1, '#9FE0FF', ['금뿔 대갑옷 투구', [['critDmg', 25]], '금빛 두 뿔을 높이 세운 옛 무사 대장의 투구.'], ['오요로이 대갑옷', [['ward', 15]], '흰 끈과 하늘색 끈으로 엮은 가장 크고 화려한 일본 갑옷.'], ['대갑옷 정강이받이', [['move', 14], ['critDmg', 8]], '금 장식을 단 무사 대장의 정강이받이.']]
  ];
  const JU = new Set(['c2', 'c4']), fits = (it, n) => it.nat === n || (n === 'ju' && JU.has(it.worn));   // 건주여진 땅에서는 팔기군과 대열갑 두 벌이 나옴 (12/30)
  const ART = new Set(SETS.map(s => s[0])), BASE = [], ALL = [];
  const add = (id, sid, t, rare, name, fx, desc, col, w, nat, art) => {
    const B = ITEMS[sid + (t + 1) + (rare && t < 9 ? 'r' : '')], st = {};
    Object.keys(B.st).forEach(k => { st[k] = k === 'spd' ? B.st[k] : Math.round(B.st[k] * (t < 9 ? 1.08 : 1)); });   // 능력치는 고유 장비와 같은 셈
    ITEMS[id] = { id, slot: PART[sid], name, tier: t, rare: !!rare, legend: t === 9, req: B.req, st, price: Math.round(B.price * 1.5), uq: fx, desc, uqCol: col, worn: w, nat, art };
    ALL.push(id);
  };
  SETS.forEach(([w, nat, t, rare, col, ...P]) => ['hm', 'ar', 'bt'].forEach((sid, i) => {
    const [name, fx, desc] = P[i], id = 'n' + w + sid; add(id, sid, t, rare, name, fx, desc, col, w, nat, id); BASE.push(id);
    if (t < 8) add(id + 'r', sid, 8, 1, '명장의 ' + name, fx, desc + ' 이름난 장인이 다시 지어 훨씬 튼튼해요.', col, w, nat, id);
  }));
  D.UNIQ.push(...BASE);   // 장비 도감 (명장의 것은 같은 그림이라 도감에는 한 번만)

  /* 이 지도에서 나오는 나라: 일본·중국 지도는 그 나라 것만, 한반도는 조선 + 북쪽은 중국 + 왜군·해적이 나오는 곳은 일본 */
  const NORTH = 39, WAE = /왜군|해적|왜구|닌자/;
  // 던전 지도에는 나라 표시가 없으므로 따로 적음: 교토·나스·오에산 = 일본 / 진시황릉·조조·여포·항우·팔진도 = 중국 / 안시성 = 고구려와 당나라 / 왜군과 싸우는 진주성·동래성·이순신 던전 = 조선과 일본
  const DG = { bs: ['jp'], ns: ['jp'], oe: ['jp'], xa: ['cn'], cc: ['cn'], lb: ['cn'], hy: ['cn'], pj: ['cn'], as: ['kr', 'cn'], hg: ['kr', 'jp'], dm: ['kr', 'jp'], wn: ['kr', 'jp'], bj: ['kr', 'cn'], sr: ['kr', 'ju'], jj: ['kr', 'jp'], dr: ['kr', 'jp'], ys: ['kr', 'jp'] };
  const dgOf = M => M.nk || ['bs', 'jj', 'dr', 'ys', 'sx', 'cj', 'tg', 'hell'].find(k => M[k]) || '';
  function natsOf(M) {
    if (!M) return ['kr']; const dk = dgOf(M); if (dk) return DG[dk] || ['kr']; if (M.nat) return NAT[M.nat] ? [M.nat] : ['kr']; const L = ['kr'];
    if (M.geo && M.geo[1] >= NORTH) L.push('cn');
    if ([M.mon, M.mon2].some(m => m && WAE.test(m.name || '')) || (M.kind === 'village' && M.geo && M.geo[1] < 35.6 && M.geo[0] > 127.5)) L.push('jp');
    return L;
  }
  /* ---------- 일본·중국에서는 그 나라 물건만 (선생님 2026-12-30 "중국던전을 깨거나 중국지역에서 몬스터 잡는데 일본 풍 아이템이나오면 안되는것처럼 상식적으로 맞게") ----------
     1) 우리나라 이야기가 담긴 고유 장비(KRONLY)는 일본·중국에서 안 나옴
     2) 보통 장비는 저장에 na: 'jp' | 'cn' | 'ju' 를 적어 이름과 모습만 그 나라 것으로 바꿈 (능력치·값·확률은 그대로 · 예전에 얻은 장비도 그대로) */
  const KRONLY = new Set('uq02 uq03 uq04 uq05 uq06 uq08 uq10 uq14 uq16 uq18 uq19 uq20 uq21 uq22 uq23 uq24 uq25 uq28 uq30 uq31 uq33 uq34 uq40 uq42 uq44 uq48 uk02 uk03 uk04 uk05 uk09 uk17 um01 um03 um05 um14 us01 us02 us03 up01 up03 ue02 uc06'.split(' '));
  const onlyNat = M => { const N = natsOf(M); return N.length === 1 && N[0] !== 'kr' ? N[0] : ''; };
  D.UQ_OK = id => !onlyNat(here()) || !KRONLY.has(id);
  const NOUN = {
    jp: { sw: '일본도', st: '신관의 지팡이', bw: '와큐 활', sp: '야리 창', ax: '마사카리 도끼', dg: '탄토 단검', gn: '다네가시마 조총', bo: '로쿠샤쿠 봉', db: '다이쇼 쌍검', md: '나기나타 월도', pg: '치기리키 편곤', sr: '수리검 표창', fs: '뎃코 장갑', ks: '구사리가마 사슬낫', fn: '뎃센 부채', cp: '진바오리 망토', bl: '오비 벨트', nk: '마가타마 목걸이', rg: '벚꽃 반지', hm: '가부토 투구', ar: '구족 갑옷', bt: '무사의 정강이받이' },
    cn: { sw: '한나라 장검', st: '도사의 지팡이', bw: '만주 활', sp: '홍영창', ax: '선화 도끼', dg: '비수 단검', gn: '명나라 조총', bo: '소림 봉', db: '원앙 쌍검', md: '대륙 언월도', pg: '양절 편곤', sr: '비표 표창', fs: '철권 장갑', ks: '강호 사슬낫', fn: '비단 부채', cp: '피풍 망토', bl: '옥대 벨트', nk: '옥패 목걸이', rg: '비취 반지', hm: '투구', ar: '갑옷', bt: '장화' },
    ju: { sw: '환도', st: '사만의 북채 지팡이', bw: '물소뿔 활', sp: '기병 장창', ax: '사냥 도끼', dg: '사냥 단검', gn: '사냥 화승총', bo: '자작나무 봉', db: '우크신 쌍검', md: '기병 언월도', pg: '쇠도리깨 편곤', sr: '사냥 표창', fs: '쇠 장갑', ks: '갈고리 사슬낫', fn: '매 깃 부채', cp: '담비 털 망토', bl: '사슴 가죽 벨트', nk: '사슴뿔 목걸이', rg: '활깍지 반지', hm: '투구', ar: '면갑', bt: '가죽 장화' }
  };
  const PLAIN = /^([a-z]{2})\d+r?$/, sidOf = b => { const q = PLAIN.exec(b), it = ITEMS[b]; return q && it && it.slot && !it.uq && !it.set && !it.special && NOUN.jp[q[1]] ? q[1] : ''; };
  const naOk = (na, b) => (NOUN[na] && sidOf(b) ? na : '');
  const tag = (b, M) => { const na = naOk(onlyNat(M || here()), b); return na ? { b, na } : { b }; };   // 새 장비에 적을 것
  // 그 나라 이름과 모습 (투구·갑옷·신발은 나라 갑옷 그림, 나머지는 같은 단계 그림)
  function view(b, na) {
    const s = sidOf(b), it = ITEMS[b]; if (!naOk(na, b)) return null;
    const n = it.legend ? 4 : it.rare ? 3 : it.tier >= 4 ? 2 : 1, wear = PART[s], art = na === 'ju' ? (n > 3 ? 'c4' : 'c2') : na[0] + n;
    return { name: `${it.rare && !it.legend ? '정예 ' : ''}${D.TIER[it.tier].name} ${wear && na === 'cn' ? (n % 2 ? '명나라 ' : '청나라 ') : wear && na === 'ju' ? '팔기 ' : ''}${NOUN[na][s]}`, look: wear ? 'n' + art + s : '', worn: wear ? art : '' };
  }
  const RATE = { mob: 0.12, boss: 0.2, legend: 0.25 }, base0 = UQ.pickBase;
  let here = () => null;   // 지금 있는 지도 (game.js 가 넣어 줌)
  UQ.pickBase = (t, rare, boss, s, rnd) => {
    const r = rnd || Math.random;
    if (r() < (t >= 9 ? RATE.legend : boss ? RATE.boss : RATE.mob)) {
      const N = natsOf(here()), L = ALL.filter(id => { const it = ITEMS[id]; return N.some(n => fits(it, n)) && it.tier === t && (t >= 9 || it.rare === !!rare); });
      if (L.length) return L[Math.floor(r() * L.length)];
    }
    return base0(t, rare, boss, s, rnd);
  };
  /* 마을 장비 상인이 더 파는 것 (전설은 안 팜): 일본·중국 = 그 나라 명장의 것과 8단계 · 한반도 = 마을 단계에 맞는 나라별 가장 높은 한 벌 */
  function shop(V, tier) {
    const out = [], t = Math.min(8, tier);
    natsOf(V).forEach(n => {
      if (V.nat) { out.push(...ALL.filter(id => fits(ITEMS[id], n) && ITEMS[id].tier === 8)); return; }
      const S = SETS.filter(q => q[1] === n && q[2] <= t).sort((a, b) => b[2] - a[2])[0]; if (S) out.push(...['hm', 'ar', 'bt'].map(s => 'n' + S[0] + s));
    });
    return out;
  }
  const where = it => KRONLY.has(it.id) ? '한반도 사냥터와 던전' : it.legend ? { kr: '한반도 사냥터와 던전', cn: '중국 사냥터와 던전', jp: '일본 사냥터와 던전' }[it.nat] : { kr: '한반도 사냥터 · 마을 장비 상인', cn: '중국 사냥터와 던전 · 한반도 북쪽 사냥터 · 장비 상인', jp: '일본 사냥터와 던전 · 왜군·해적이 나오는 곳 · 장비 상인' }[it.nat];
  window.GoRPGNatGear = { KRONLY, onlyNat, tag, naOk, view, SETS, NAT, ART, BASE, ALL, natsOf, shop, where, setHere: f => { here = f; } };
})();
