/* =========================================================
 * skillcom RPG — 무기 종류 15가지 (선생님 2026-12-27 20:14~20:25)
 *  craft.js 다음, uniq.js 앞에 부를 것
 *
 *  TYPE  : 종류마다 이름 · 능력치 식 · 기본 공격 방식(b) · 쥐고 있으면 켜지는 힘(p) · 필요한 스탯(need) · 만들 때 드는 재료(mat)
 *          sw 검 · st 마법 지팡이는 예전 그대로이고(data.js) 나머지 13가지를 여기서 ITEMS 에 더함
 *  TOWN  : 그 무기와 관련된 고을 → 장비 상인·대장간이 팔고, 가까운 사냥터 몬스터가 떨어뜨림
 *  TAG   : 스킬마다 어울리는 무기 → 그 무기를 쥐고 쓰면 피해 +15%
 *  숙련도: 저장 S.wpf = { 종류: 점수 } (캐릭터마다 따로) · 0~MAX(아래). 50 까지는 스킬 숙련도 표(skillbook.js SUM)와 같고 그 위도 같은 식 · WINGS 숙련도에서 날개(wings.js)
 *  필요한 스탯은 장비를 「입을 때」만 봄 → 이미 입고 있는 무기는 그대로 쓸 수 있음
 *  ※ 새 종류는 두 글자 이름으로 더하고 그림을 img/ic4/<이름><단계>[r].webp · avatar/gear/<이름><0~18>.webp 로 넣을 것
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS, BOOK = window.GoRPGBook, KR = D.KOREA;
  /* b: k = arc 휘두르기 · stab 찌르기 · shot 쏘기 · cone 부채꼴 바람 / cd 다시 때리는 시간(초) · mul 공격력에 곱함 · r 닿는 거리
   *    dot 휘두르는 너비(작을수록 넓음) · hits 한 번에 때리는 횟수 · n 한 번에 던지는 개수 · stun 기절시킬 확률 · slow 느려지는 시간 · pose 몸 동작
   * p: magK 무기 공격력이 마력에 더해지는 몫 · cdCut 스킬 쿨타임 · dmgCut 받는 피해 · crit/critD 치명타 · spd 이동 속도 · mpRegen 마나 회복 · hpP 체력(%) */
  const TYPE = {
    sw: { name: '검', look: 'sword', b: { k: 'arc', cd: 0.42, mul: 1, r: 58, dot: 0.2, pose: 'a' }, p: D.STAT.sword, need: ['str', 'dex'], tip: '가까이에서 고르게 베요. 공격과 방어가 모두 든든해요.' },
    st: { name: '마법 지팡이', look: 'staff', b: { k: 'staff', cd: 0.42, mul: 1, r: 140, pose: 'a' }, p: {}, need: ['int', 'res'], tip: '빛 구슬을 쏘고 마력을 크게 올려요.' },
    bw: { name: '활', look: 'bow', atk: 1.6, b: { k: 'shot', cd: 0.52, mul: 1.12, r: 235, sp: 640, shot: 'arrow', pose: 'bow' }, p: { magK: 0.9, crit: 8 }, need: ['dex', 'str'], mat: 'feather', tip: '아주 멀리서 화살을 쏴요. 치명타가 잘 터져요.' },
    sp: { name: '창', look: 'spear', atk: 1.7, b: { k: 'stab', cd: 0.46, mul: 1.1, r: 88, dot: 0.78, pose: 's' }, p: { magK: 0.6, cdCut: 0.15, dmgCut: 0.08 }, need: ['str', 'dex'], mat: 'bamboo', tip: '길게 찔러 한 줄로 선 적을 함께 꿰뚫어요.' },
    ax: { name: '도끼', look: 'axe', atk: 2, b: { k: 'arc', cd: 0.64, mul: 1.5, r: 62, dot: 0.1, pose: 'a' }, p: { magK: 0.6, cdCut: 0.05, crit: 5, critD: 0.4 }, need: ['str', 'vit'], mat: 'resin', tip: '느리지만 한 방이 무거워요. 치명타 피해가 커요.' },
    dg: { name: '단검', look: 'dagger', atk: 1.35, b: { k: 'arc', cd: 0.28, mul: 0.76, r: 50, dot: 0.25, pose: 's' }, p: { magK: 0.7, cdCut: 0.12, crit: 14 }, need: ['dex', 'int'], mat: 'silver', tip: '짧지만 아주 빨라요. 치명타 확률이 가장 높아요.' },
    gn: { name: '총', look: 'gun', atk: 1.7, b: { k: 'shot', cd: 0.95, mul: 1.95, r: 265, sp: 980, pierce: true, shot: 'bullet', pose: 'gun' }, p: { magK: 0.7, crit: 6, critD: 0.5 }, need: ['dex', 'int'], mat: 'powder', tip: '가장 멀리 닿고 적을 꿰뚫어요. 다시 쏘는 데 시간이 걸려요.' },
    bo: { name: '봉', look: 'pole', atk: 1.5, b: { k: 'arc', cd: 0.44, mul: 1, r: 72, dot: -0.4, pose: 'a' }, p: { magK: 0.6, cdCut: 0.15, dmgCut: 0.18, hpP: 5 }, need: ['str', 'vit'], mat: 'wood', tip: '넓게 휘두르고 잘 막아요. 받는 피해가 가장 많이 줄어요.' },
    db: { name: '쌍검', look: 'twin', atk: 1.5, b: { k: 'arc', cd: 0.4, mul: 0.54, hits: 2, r: 56, dot: 0.1, pose: 'a' }, p: { magK: 0.65, cdCut: 0.14, crit: 5 }, need: ['dex', 'str'], mat: 'fang', tip: '한 번에 두 번 베요.' },
    md: { name: '월도', look: 'glaive', atk: 1.85, b: { k: 'arc', cd: 0.56, mul: 1.25, r: 80, dot: -0.15, pose: 'a' }, p: { magK: 0.6, cdCut: 0.1, dmgCut: 0.08 }, need: ['str', 'vit'], mat: 'iron', tip: '긴 자루에 달린 큰 칼로 앞을 넓게 쓸어요.' },
    pg: { name: '편곤', look: 'flail', atk: 1.75, b: { k: 'arc', cd: 0.6, mul: 1.32, r: 68, dot: 0.1, stun: 0.3, pose: 'a' }, p: { magK: 0.65, cdCut: 0.1, dmgCut: 0.1 }, need: ['str', 'res'], mat: 'horn', tip: '사슬에 달린 막대로 내려쳐요. 가끔 적이 기절해요.' },
    sr: { name: '표창', look: 'star', atk: 1.4, b: { k: 'shot', cd: 0.5, mul: 0.44, n: 3, spread: 0.13, r: 170, sp: 560, shot: 'star', pose: 'throw' }, p: { magK: 0.75, cdCut: 0.1, crit: 8, spd: 8 }, need: ['dex', 'str'], mat: 'copper', tip: '세 개를 한꺼번에 던져요. 걸음도 빨라져요.' },
    fs: { name: '전투 장갑', look: 'glove', atk: 1.3, b: { k: 'arc', cd: 0.24, mul: 0.66, r: 46, dot: 0.2, pose: 'punch' }, p: { magK: 0.7, cdCut: 0.18, hpP: 8 }, need: ['str', 'vit'], mat: 'hide', tip: '가장 빠르게 두드려요. 체력이 늘고 스킬도 자주 써요.' },
    ks: { name: '사슬낫', look: 'sickle', atk: 1.55, b: { k: 'arc', cd: 0.55, mul: 1.28, r: 104, dot: 0.35, slow: 1.2, pose: 'a' }, p: { magK: 0.7, cdCut: 0.12 }, need: ['dex', 'res'], mat: 'stone', tip: '사슬을 던져 조금 떨어진 적을 끌어 베고 느리게 해요.' },
    fn: { name: '부채', look: 'fan', atk: 0.8, mag: 1.3, b: { k: 'cone', cd: 0.5, mul: 1.22, r: 98, dot: 0.35, pose: 'c' }, p: { cdCut: 0.06, mpRegen: 30 }, need: ['int', 'res'], mat: 'silk', tip: '부채꼴로 바람을 일으켜요. 마나가 빨리 차요.' }
  };
  const SIDS = Object.keys(TYPE), LOOK = {}; SIDS.forEach(s => { LOOK[TYPE[s].look] = s; });

  /* ---------- 장비 만들기 (검·지팡이와 같은 단계 10개 × 보통/정예 · 착용 레벨은 검과 같음) ---------- */
  D.TIER.forEach((T, t) => (T.legend ? [0] : [0, 1]).forEach(rare => {
    const sw = ITEMS['sw' + (t + 1) + (rare ? 'r' : '')], up = T.legend ? 1.18 : 1, r = sw.req;
    SIDS.slice(2).forEach(s => {
      const Q = TYPE[s], id = s + (t + 1) + (rare ? 'r' : ''), st = { atk: Math.round(Math.round((Q.mag ? 2 : 4) + r * Q.atk) * up) }; if (Q.mag) st.mag = Math.round(Math.round(4 + r * Q.mag) * up);
      ITEMS[id] = { id, slot: 'weapon', name: `${rare ? '정예 ' : ''}${T.name} ${Q.name}`, tier: t, rare: !!rare || !!T.legend, legend: !!T.legend, req: r, st, price: sw.price, look: Q.look, wpt: s };
    });
  }));
  SIDS.slice(2).forEach(s => { window.GoRPGCraft.SLOT[s] = TYPE[s].mat; });
  const typeOf = it => { if (!it || it.slot !== 'weapon') return null; const B = ITEMS[it.base] || it; return it.wpt || B.wpt || LOOK[it.look || B.look] || 'sw'; };

  /* ---------- 관련된 고을 ---------- 이름은 D.MAPS 의 name 그대로 · 검과 마법 지팡이는 모든 고을에서 팔아요 */
  const TOWN = {
    '의주': 'sp', '묘향산': 'bo', '평양': 'bw fn', '개성': 'fs dg', '해주': 'sp', '강화': 'gn', '한양': 'db gn sr bw', '함흥': 'bw pg', '수원': 'md pg bw', '여주': 'ks', '철원': 'ax', '원주': 'ax',
    '충주': 'fs md', '옥천': 'bo', '상주': 'bw ks', '길주': 'pg sp', '전주': 'fn', '남원': 'fn db', '강릉': 'ax', '정읍': 'ks', '안동': 'dg', '나주': 'ks fn', '국내성': 'bw sp',
    '진주': 'db sp', '여수': 'md gn sr', '해남': 'bo', '회령': 'pg bw', '경주': 'fs', '통영': 'gn md fn', '밀양': 'bo', '창원': 'sr', '울산': 'dg ax', '동래': 'sp db sr', '제주': 'bw ks', '부산': 'gn bo pg fs',
    '이즈하라': 'gn', '나가사키': 'gn', '후쿠오카': 'pg', '구마모토': 'db', '가고시마': 'gn', '나하': 'fs bo', '히로시마': 'sp', '히메지': 'md', '오사카': 'gn sp', '교토': 'md fn bw', '나라': 'sp bo', '나고야': 'sr pg', '이세': 'sr ks', '가나자와': 'dg sr',
    '시즈오카': 'ks fn', '에도': 'db dg gn', '닛코': 'bo', '센다이': 'bw md', '하코다테': 'ax', '삿포로': 'ax bw',
    '봉황성': 'ax', '요양': 'md pg', '심양': 'bw pg', '허투알라': 'bw sp', '무순': 'ax', '여허': 'sp', '영고탑': 'bw ks', '산해관': 'sp', '북경': 'md dg sr fs', '열하': 'bw', '제남': 'ax', '등주': 'pg fs', '대동': 'bw sp', '개봉': 'sp bo', '낙양': 'bo fs', '서안': 'sp db', '남경': 'gn db', '소주': 'fn db', '항주': 'fn',
    '임해': 'pg gn sp', '휘주': 'ks dg', '천주': 'fs sr', '무한': 'ax ks fn', '형주': 'md', '장사': 'dg', '광동 광주': 'gn fs', '중경': 'ax ks', '성도': 'sr dg'
  };
  const WHY = {   // 왜 그 고을인가 (장비 상인 창에 한 줄)
    '의주': '나라의 북쪽 문을 지키던 창', '묘향산': '산사의 스님들이 쥐던 봉', '평양': '고구려의 활과 대동강 놀이판의 부채', '개성': '고려 무사의 맨손 무술 수박', '한양': '훈련도감 군사들의 무기', '수원': '화성 장용영 군사의 월도와 편곤, 활', '충주': '택견의 고장', '전주': '이름난 합죽선', '남원': '이름난 부채와 칼춤',
    '국내성': '고구려 벽화 속 활과 창', '허투알라': '말 위에서 쏘는 활과 긴 창', '여허': '기병의 긴 창', '영고탑': '숲의 사냥꾼이 쓰던 활', '심양': '팔기군의 활과 편곤', '진주': '진주 검무의 두 칼', '통영': '수군의 총통과 통영 부채', '울산': '병영 은장도와 쇠부리', '경주': '석굴암 금강역사의 주먹', '밀양': '사명대사와 승군의 봉', '제주': '말 위에서 쏘는 활', '강화': '바닷가 돈대를 지킨 총',
    '구마모토': '두 자루 칼의 검술', '가고시마': '다네가시마로 들어온 철포', '나하': '류큐의 맨손과 봉', '나라': '호조인의 창', '이세': '이가와 고카 닌자의 도구', '가나자와': '가가번 닌자의 도구', '낙양': '소림사와 가까운 고을', '개봉': '양씨 집안의 창', '형주': '관우의 월도', '성도': '사천 당가의 던지는 무기', '임해': '왜구를 막은 척계광 군대의 무기', '제남': '양산박 호걸의 도끼', '대동': '초원과 맞닿은 고을의 말 탄 활', '항주': '이름난 부채'
  };
  const byName = {}; D.MAPS.forEach(m => { if (m.kind === 'village') byName[m.name] = m; });
  const OF = {}; Object.keys(TOWN).forEach(n => { if (byName[n]) OF[byName[n].id] = TOWN[n].split(' '); });
  const townsOf = s => Object.keys(TOWN).filter(n => TOWN[n].split(' ').includes(s));
  // 고을 사이 길을 따라 가장 가까운 「무기 고을」 (무기가 없는 작은 마을 둘레 사냥터는 이웃 고을의 무기가 나옴 · 나라는 넘지 않음)
  const NEXT = {}; Object.values(KR.ROAD).forEach(r => { if (r.a && r.b) { (NEXT[r.a] = NEXT[r.a] || []).push(r.b); (NEXT[r.b] = NEXT[r.b] || []).push(r.a); } });
  const natOf = id => (D.MAPS.find(m => m.id === id) || {}).nat || 'kr', AROUND = {};
  function around(id) {
    if (AROUND[id]) return AROUND[id]; const seen = { [id]: 1 }; let L = [id];
    while (L.length) { const hit = L.filter(q => OF[q]); if (hit.length) return (AROUND[id] = [...new Set(hit.flatMap(q => OF[q]))]); L = L.flatMap(q => NEXT[q] || []).filter(q => !seen[q] && natOf(q) === natOf(id) && (seen[q] = 1)); }
    return (AROUND[id] = []);
  }
  // 이 지도에서 나오는 무기 종류 (고을 = 파는 것 · 사냥터 = 떨어지는 것 · 저승처럼 고을이 없는 곳은 모든 종류)
  // 던전은 들어가는 고을의 무기 (선생님 12/30 "그지역 관련 무기들이 나오게")
  const dgHome = M => { const Q = M.nk ? (D.ND || {})[M.nk] : M.bs ? D.BS : M.sx ? D.SASIN : M.ys ? D.YS : M.jj ? D.JJ : M.cj ? D.CJ : M.dr ? D.DR : null; return (Q && Q.home) || null; };
  const shop = V => (V && OF[V.id]) || [];
  const drops = M => { if (!M) return []; if (M.kind === 'village') return around(M.id); const t = !M.hell && (dgHome(M) || KR.near(M)); return t ? around(t) : SIDS.slice(2); };
  const LOCAL = 0.6;   // 떨어진 검·지팡이가 그 지역 무기로 바뀌는 비율
  function local(id, M, rnd) {
    const it = ITEMS[id]; rnd = rnd || Math.random; if (!it || !/^s[wt]\d+r?$/.test(id) || rnd() >= LOCAL) return id;
    const L = drops(M); return L.length ? L[Math.floor(rnd() * L.length)] + id.slice(2) : id;
  }

  /* ---------- 필요한 스탯 ---------- 좋은 무기일수록 많이 · 전설·세트·고유 무기는 둘째 스탯도 */
  function need(it) {
    if (!it || it.slot !== 'weapon') return []; const B = ITEMS[it.base] || it, req = it.req || B.req || 1; if (req < 8) return [];   // 처음 쓰는 무기는 조건 없음
    const [a, b] = TYPE[typeOf(it)].need, sp = !!(B.legend || B.uq || B.set || B.worn || B.kingSword), k = (sp || B.rare ? 0.6 : 0.5) * (1 + 0.05 * Math.max(0, (it.grade || 0)));
    const L = [[a, Math.round(req * k)]]; if (sp) L.push([b, Math.round(req * 0.25)]); return L;
  }
  const lack = (it, val) => need(it).filter(([k, n]) => val(k) < n);

  /* ---------- 숙련도 ---------- */
  /* 선생님 12/31: 최고 50 그대로, 숙련도 15·30·45·50 에 날개. MAX 를 바꾸면 날개 단계도 같은 비율로 바뀜 (100 이면 30·60·90·100, 세기는 PW 에서 멈춤) */
  const MAX = 50, PW = BOOK.PMAX, WSUM = Array.from({ length: MAX + 1 }, (_, n) => (n <= PW ? BOOK.SUM[n] : Math.round(BOOK.SUM[PW] * (n / PW) ** 1.6))), WINGS = [0.3, 0.6, 0.9, 1].map(k => Math.round(MAX * k));
  /* ---------- 물리 · 마법 ---------- 선생님 2027-01-01 · p 물리 · m 마법 · x 반반(무기가 다른 두 재료의 융합) */
  const kind = s => (s === 'st' || s === 'fn' ? 'm' : 'p'), kindF = (a, b) => (kind(a) === kind(b) ? kind(a) : 'x'), main = s => (TYPE[s] || TYPE.fs).need[0], KIND = { p: '물리', m: '마법', x: '물리·마법' };
  // 피해의 바탕 값. hitMon 이 쥔 무기의 「주는 피해 %」(T.dmg)를 곱하므로, 다른 종류의 피해면 그만큼 미리 맞춰 둠
  const base = (T, k) => { const h = kind(T.wt); if (!k || k === h) return h === 'm' ? T.mag : T.atk; const own = T.dmg - (h === 'm' ? T.sM : T.sP), P = T.atk * (100 + own + T.sP), M = T.mag * (100 + own + T.sM); return (k === 'p' ? P : k === 'm' ? M : (P + M) / 2) / (100 + T.dmg); };
  const lvOf = c => { let n = 0; while (n < MAX && (+c || 0) >= WSUM[n + 1]) n++; return n; }, stepOf = c => { const n = lvOf(c); return n >= MAX ? { n, have: 1, need: 1 } : { n, have: c - WSUM[n], need: WSUM[n + 1] - WSUM[n] }; };
  const wing = n => WINGS.filter(k => n >= k).length, eff = n => BOOK.eff(Math.min(n, PW));   // wing = 날개 단계 0~4
  const lv = (s, sid) => lvOf((s.wpf || {})[sid] || 0), RATE = { skill: 0.005, basic: 0.03 };   // 1마다 공격력·마력 +0.5% · 기본 공격 피해 +3% (20 을 넘으면 절반씩, BOOK.eff)
  const PT = 1;   // 적이 가까이 있을 때 때리거나 스킬을 쓰면 1.5초마다 1점 (숙련도 20 = 약 6,900점, 50 = 30,000점)
  const fix = (o, v2) => { const r = {};   // v2 = 새 표로 옮긴 저장
    if (o && typeof o === 'object') SIDS.forEach(s => { const v = Math.floor((v2 ? +o[s] : BOOK.bump(o[s])) || 0); if (v > 0) r[s] = Math.min(v, WSUM[MAX]); }); return r; };

  /* ---------- 스킬과 무기 ---------- */
  const TAG = {}; Object.entries({
    sw: 'bonguk jigen iai mudang hwasan cheongseong hyeongsan jongnam namgung geomgi', st: 'cursefog holylight judgement elemental shikigami taegeuk gongdong danggadok paljin', bw: 'pyeonjeon singijeon jumong gisa', sp: 'jangchang yangga hozoin ami wonang shadowspear thorspear',
    ax: 'cheoldo heukpung earthrage', dg: 'jangdo bunsin katon', gn: 'chongtong tanega hanabi', bo: 'bongdol sorimbong gaebang', db: 'jinjugm niten stormblade', md: 'woldo cheongryong paengga', pg: 'pyeongon muyeo', sr: 'kagasr shuriken makibishi dangga',
    fs: 'subak taekkyeon okite nahan maehwa chwigwon hyeongui baekhak dangrang jeomhyeol', ks: 'kusari suiton balhae', fn: 'hapjuk gale pansori jeokbyeok ganggang'
  }).forEach(([s, L]) => L.split(' ').forEach(id => { TAG[id] = s; }));
  const MATCH = 1.15, match = () => 1;   // 12/29 기본 스킬은 그 무기를 들어야만 쓰므로 덤(+15%)을 없앰. 나눈 표는 wpskill.js OLDW

  const pTxt = s => { const p = TYPE[s].p, P = v => Math.round(v * 100) + '%', L = []; if (p.magK) L.push(`무기 공격력의 ${P(p.magK)}가 마력에도 더해져요`); if (p.cdCut) L.push(`스킬 쿨타임 −${P(p.cdCut)}`); if (p.dmgCut) L.push(`받는 피해 −${P(p.dmgCut)}`); if (p.crit) L.push(`치명타 확률 +${p.crit}%`); if (p.critD) L.push(`치명타 피해 +${P(p.critD)}`); if (p.spd) L.push(`이동 속도 +${p.spd}%`); if (p.mpRegen) L.push(`마나 회복 +${p.mpRegen}%`); if (p.hpP) L.push(`최대 체력 +${p.hpP}%`); return L.join(' · '); };
  // 스킬에 나오는 큰 무기 그림 (선생님 2027-01-01 「큰 무기 그림 업데이트」 · 가방 아이콘은 그대로): 1 강철(1~4단계) · 2 푸른 강철(5~7단계) · 3 황금(8단계부터와 고유 장비) · 만드는 법 gogo-work 작업도구/큰무기그림.py
  const big = (w, it) => `games/action/rpg/img/wb/${w}${!it ? 1 : it.legend || it.uq || it.tier >= 7 ? 3 : it.tier >= 4 ? 2 : 1}.webp?v=1`;
  window.GoRPGWeapon = { big, main, kind, kindF, KIND, base, TYPE, SIDS, NEW: SIDS.slice(2), typeOf, TOWN, WHY, townsOf, shop, drops, local, LOCAL, need, lack, lv, stepOf, eff, wing, MAX, PW, WINGS, RATE, PT, fix, TAG, MATCH, match, pTxt, RESET: 50000 };
})();
