/* =========================================================
 * skillcom RPG — 마을에서 살아가는 사람들 (선생님 2026-12-29 「일반 NPC를 더 두자 … 각자 삶을 살아가는 NPC로 … 렉이랑 용량문제도」 「다양한 모습으로」)
 *  더해지는 수 CFG.N : 작은 마을 8 · 마을 10 · 큰 도시 20 · 수도 36
 *  사는 법    : 식구 두세 명이 한 집에 삶. 집을 나와 일터·우물·장터·마당을 길 따라 오가고, 저녁이면 집으로 들어감. 비가 오거나 밤이면 거리에 사람이 줄어듦
 *  사람은 마을과 번호로 셈하는 정해진 우연(life.js hash)이라 서버에 적지 않음. 언제 가도 같은 사람이 같은 집에 삶
 *  렉 막기    : ① 길은 목적지마다 한 번만 셈해 모두 함께 씀 ② 화면 밖은 1초에 5번만 움직이고 그리지 않음 ③ 그림은 작게 한 번 구워 두고 씀 ④ 화면이 느려지면 몇 명은 저절로 집에 들어감
 *  용량      : 사람 그림(img/v79/tf_*.webp)은 그 나라 마을에 들어갔을 때만 받음
 *  life.js 다음, villageui.js 의 engine 이 불러 씀
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, FO = window.GoRPGFolk, LF = window.GoRPGLife, MK = window.GoRPGMarket, hash = LF.hash, TS = 32;
  const CFG = { N: { small: 8, mid: 10, big: 20, cap: 36 }, NIGHT: 0.25, RAIN: 0.7, STORM: 0.45, HOME: 0.18, SLOW_MS: 42, SLOW_MIN: 0.4, FAR: 0.2, NAME: 120, CHAT: 7 };
  /* ---------- 하는 일: name 부르는 이름[조선, 일본, 명나라] · go 때마다 가는 곳(여러 번 적으면 자주 감) · act 1 = 일하는 몸짓 · say ---------- */
  const ROLE = {
    water: { name: ['물 긷는', '물 긷는', '물 긷는'], go: ['well', 'well', 'shop'], act: 0, say: ['이 물동이가 보기보다 무겁답니다.', '우물물은 이른 아침 것이 가장 맑아요.'] },
    gran: { name: ['할머니', '할머니', '할머니'], tail: 1, go: ['yard', 'yard', 'well', 'shop'], act: 0, say: ['무릎이 시린 걸 보니 비가 오려나.', '젊은이, 밥은 먹고 다니는가?', '내가 어릴 적에는 이 길이 다 풀밭이었지.'] },
    farm: { name: ['농부', '농부', '농부'], go: ['field', 'field', 'out', 'shop'], act: 1, say: ['논에 물꼬를 보고 오는 길이라오.', '올해는 새가 어찌나 많은지 허수아비를 셋이나 세웠소.', '해 지기 전에 한 이랑만 더 매야지.'] },
    kid: { name: ['꼬마', '꼬마', '꼬마'], go: ['yard', 'walk', 'walk', 'yard', 'well'], act: 0, spd: 58, say: ['나 잡아 봐라!', '모험가다! 나도 크면 모험가가 될 거야.', '아까 저쪽에서 고양이를 봤어요.', '엄마가 저녁 전에는 들어오랬어요.'] },
    book: { name: ['글 읽는', '글 읽는', '글 읽는'], go: ['school', 'yard', 'walk'], act: 0, say: ['하루라도 읽지 않으면 글이 도망간다오.', '걸으며 외우면 더 잘 외워지지.', '지난밤에는 등잔 기름이 모자랐소.'] },
    veg: { name: ['장 보는', '장 보는', '장 보는'], go: ['shop', 'shop', 'well', 'yard'], act: 0, say: ['오늘은 채소가 싱싱하네요.', '저녁에는 국을 끓일까 해요.', '값을 조금만 깎아 달라 했더니 덤을 주더라고요.'] },
    fish: { name: ['낚시꾼', '낚시꾼', '낚시꾼'], go: ['water', 'water', 'shop'], act: 0, say: ['쉿, 고기가 놀라겠소.', '어제 놓친 놈은 팔뚝만 했다오.', '물가에 앉아 있으면 시름이 없지.'] },
    old: { name: ['어르신', '어르신', '어르신'], tail: 1, go: ['yard', 'yard', 'walk', 'school'], act: 0, say: ['바쁠 것 없네. 천천히 걷게나.', '이 마을 일이라면 내게 물어보게.', '젊어서는 나도 고개를 여럿 넘었지.'] },
    wash: { name: ['빨래하는', '빨래하는', '빨래하는'], go: ['water', 'well', 'yard'], act: 1, say: ['볕이 좋으면 이불까지 널어야지요.', '빨래터에 가면 온 마을 소식을 다 들어요.'] },
    sell: { name: ['떡장수', '생선 장수', '만두 장수'], go: ['yard', 'shop', 'gate', 'walk'], act: 0, cry: [['따끈한 떡 사려!', '콩떡 있어요, 팥떡 있어요!'], ['오늘 아침에 잡은 생선이오!', '싱싱한 생선이오!'], ['김이 모락모락 나는 만두요!', '한 판 사면 한 개 더!']], say: ['오늘은 장사가 제법 되는구려.', '단골이 많아야 장사가 오래간다오.'] },
    craft: { name: ['도공', '목수', '목수'], go: ['forge', 'shop', 'out', 'yard'], act: 1, say: ['손으로 하는 일은 서두르면 꼭 탈이 난다오.', '주문이 밀려 쉴 틈이 없구려.', '좋은 물건은 십 년을 쓰지.'] },
    trade: { name: ['짐꾼', '차 장수', '비단 장수'], go: ['shop', 'gate', 'out', 'yard'], act: 0, say: ['옆 마을까지 다녀오는 길이오.', '짐이 가벼우면 주머니도 가볍다오.', '길에 요괴가 있다니 해 지기 전에 넘어야겠소.'] },
    cloth: { name: ['바느질하는', '옷감 파는', '수놓는'], go: ['shop', 'yard', 'well'], act: 0, say: ['이 옷감은 색이 참 곱지요?', '바늘귀가 안 보이면 손님도 줄어요.'] },
    trip: { name: ['나그네', '순례하는', '떠돌이 의원'], go: ['gate', 'walk', 'yard', 'out'], act: 0, say: ['이 마을은 인심이 좋구려.', '하룻밤 쉬어 갈 곳을 찾고 있소.', '길은 걷는 사람의 것이라오.'] },
    mom: { name: ['아기 업은', '아기 업은', '아기 업은'], go: ['yard', 'walk', 'well', 'shop'], act: 0, say: ['쉿, 이제 막 잠들었어요.', '업고 한 바퀴 돌아야 잠이 든답니다.'] },
    wood: { name: ['나무꾼', '나무꾼', '나무꾼'], go: ['out', 'shop', 'yard', 'gate'], act: 0, say: ['겨울이 오기 전에 장작을 넉넉히 해 둬야지.', '산에서 도깨비불을 보고 한달음에 내려왔소.'] },
    inn: { name: ['주막 하는', '찻집 하는', '객잔 하는'], go: ['shop', 'shop', 'yard', 'well'], act: 0, say: ['먼 길 오셨네요. 목 좀 축이고 가세요!', '손님이 많은 날은 발바닥에 불이 나요.'] },
    monk: { name: ['탁발 스님', '탁발 스님', '탁발 스님'], tail: 2, go: ['walk', 'walk', 'yard', 'gate'], act: 0, say: ['평안하십시오.', '급한 마음을 내려놓으면 길이 보입니다.'] },
    root: { name: ['밭일하는', '밭일하는', '밭일하는'], go: ['field', 'field', 'shop', 'well'], act: 1, say: ['무가 팔뚝만 하게 자랐어요.', '흙은 거짓말을 안 해요.'] },
    song: { name: ['풍물꾼', '비파 타는', '얼후 켜는'], go: ['yard', 'yard', 'shop', 'gate'], act: 1, cry: [['덩더쿵 덩더쿵!', '얼씨구 좋다!'], ['한 곡 듣고 가시오!'], ['한 곡 듣고 가시오!']], say: ['장이 서는 날에는 풍악이 빠질 수 없지요.', '박수 소리가 밥보다 좋다오.'] },
    cook: { name: ['국밥집', '국숫집', '국숫집'], go: ['shop', 'shop', 'well'], act: 1, say: ['국물은 밤새 고아야 제맛이지!', '한 그릇 먹으면 힘이 불끈 솟는다오.'] },
    clerk: { name: ['서리', '서기', '서리'], go: ['school', 'yard', 'gate', 'shop'], act: 0, say: ['장부가 한 줄이라도 틀리면 큰일이라오.', '이장님께 올릴 글이 산더미요.'] },
    herb: { name: ['약초 캐는', '약초 캐는', '약초 캐는'], go: ['out', 'shop', 'yard'], act: 0, old: 1, say: ['이 풀은 달여 먹으면 기침에 좋아.', '깊은 산에는 귀한 것이 많지. 무서운 것도 많고.'] },
    maid: { name: ['심부름하는', '심부름하는', '심부름하는'], go: ['shop', 'yard', 'walk', 'well'], act: 0, say: ['이 보따리를 옆집에 전해 드려야 해요.', '댕기를 새로 샀는데 어때요?'] }
  };
  /* ---------- 모습: [그림, 성별, 하는 일, 옷 색을 바꿀 곳[색상 시작, 끝, 진하기, 위에서부터]] ---------- */
  const ART = [[
    ['tf_kr0', 1, 'water', [205, 255, 0.25]], ['tf_kr1', 1, 'gran', [5, 26, 0.32, 0.62]], ['tf_kr2', 0, 'farm'], ['tf_kr3', 1, 'kid', [345, 12, 0.55, 0.45]], ['tf_kr4', 0, 'kid', [195, 230, 0.35, 0.45]], ['tf_kr5', 0, 'book'],
    ['tf_kr6', 1, 'veg', [200, 250, 0.18, 0.5]], ['tf_kr7', 0, 'fish'], ['tf_kr8', 0, 'old', [180, 220, 0.1, 0.4]], ['tf_kr9', 1, 'wash', [10, 34, 0.5, 0.66]], ['tf_kr10', 0, 'sell'], ['tf_kr11', 0, 'craft'],
    ['tf_kr12', 1, 'mom', [190, 225, 0.25, 0.4]], ['tf_kr13', 0, 'wood'], ['tf_kr14', 1, 'inn', [14, 32, 0.55, 0.35]], ['tf_kr15', 0, 'kid', [80, 130, 0.15, 0.4]], ['tf_kr16', 1, 'kid', [34, 52, 0.4, 0.55]], ['tf_kr17', 0, 'monk'],
    ['tf_kr18', 1, 'root', [45, 75, 0.25, 0.35]], ['tf_kr19', 0, 'song'], ['tf_kr20', 0, 'cook'], ['tf_kr21', 0, 'clerk', [200, 235, 0.3, 0.35]], ['tf_kr22', 1, 'herb'], ['tf_kr23', 1, 'maid', [150, 185, 0.3, 0.5]]
  ], [
    ['tf_jp0', 1, 'water', [200, 235, 0.3]], ['tf_jp1', 1, 'gran'], ['tf_jp2', 0, 'farm', [200, 240, 0.25]], ['tf_jp3', 1, 'kid', [12, 34, 0.6, 0.42]], ['tf_jp4', 0, 'kid', [80, 150, 0.2, 0.4]], ['tf_jp5', 0, 'trade'],
    ['tf_jp6', 0, 'sell', [195, 235, 0.3, 0.35]], ['tf_jp7', 0, 'craft', [80, 150, 0.15, 0.35]], ['tf_jp8', 0, 'old', [195, 240, 0.08, 0.4]], ['tf_jp9', 1, 'cloth', [0, 16, 0.5, 0.42]], ['tf_jp10', 0, 'trade', [180, 215, 0.35, 0.4]], ['tf_jp11', 0, 'trip'],
    ['tf_jp12', 1, 'mom', [195, 225, 0.25, 0.35]], ['tf_jp13', 0, 'wood'], ['tf_jp14', 1, 'inn', [12, 30, 0.55, 0.38]], ['tf_jp15', 0, 'kid', [85, 140, 0.2, 0.45]], ['tf_jp16', 1, 'kid', [36, 52, 0.45, 0.5]], ['tf_jp17', 0, 'monk'],
    ['tf_jp19', 0, 'song'], ['tf_jp20', 0, 'cook'], ['tf_jp21', 0, 'clerk', [205, 240, 0.25, 0.3]], ['tf_jp22', 1, 'herb'], ['tf_jp23', 1, 'maid', [165, 195, 0.25, 0.3]]
  ], [
    ['tf_cn0', 1, 'water', [130, 175, 0.25, 0.3]], ['tf_cn1', 1, 'gran', [205, 235, 0.3]], ['tf_cn2', 0, 'farm'], ['tf_cn3', 1, 'kid', [350, 14, 0.6, 0.5]], ['tf_cn4', 0, 'kid', [195, 225, 0.2, 0.4]], ['tf_cn5', 0, 'book', [195, 225, 0.3, 0.35]],
    ['tf_cn6', 0, 'sell'], ['tf_cn7', 0, 'craft', [58, 90, 0.2, 0.35]], ['tf_cn8', 0, 'old', [120, 175, 0.15, 0.35]], ['tf_cn9', 1, 'cloth', [2, 18, 0.55, 0.4]], ['tf_cn10', 0, 'trade', [175, 205, 0.35, 0.35]], ['tf_cn11', 0, 'trip'],
    ['tf_cn12', 1, 'mom', [195, 225, 0.2, 0.42]], ['tf_cn13', 0, 'wood'], ['tf_cn14', 1, 'inn', [12, 30, 0.6, 0.38]], ['tf_cn15', 0, 'kid', [90, 160, 0.2, 0.42]], ['tf_cn16', 1, 'kid', [36, 52, 0.4, 0.5]], ['tf_cn17', 0, 'monk'],
    ['tf_cn18', 1, 'root', [200, 235, 0.3, 0.35]], ['tf_cn19', 0, 'song', [165, 200, 0.3, 0.35]], ['tf_cn20', 0, 'cook'], ['tf_cn21', 0, 'clerk', [200, 230, 0.35, 0.38]], ['tf_cn22', 1, 'herb'], ['tf_cn23', 1, 'maid', [125, 170, 0.3, 0.45]]
  ]];
  // 옷 색: [색상, 진하기 곱, 밝기 곱]. 첫째는 그림 그대로
  const DYE = [null, [212, 0.9, 0.95], [355, 0.95, 0.95], [140, 0.6, 0.85], [32, 0.75, 0.85], [178, 0.7, 0.85], [48, 0.85, 1.12], [222, 0.45, 0.62], [15, 0.9, 1]];
  const PAIR = [['요즘 물건 값이 어떻습디까?', '어제보다는 조금 내렸다오.'], ['밤에 요괴 우는 소리 들었소?', '들었지. 문을 꼭 걸고 잤다오.'], ['아이가 벌써 저리 컸네!', '밥을 두 그릇씩 먹는답니다.'], ['저녁에 우리 집에 들르시오.', '좋지! 나물이라도 들고 가리다.'], ['이장님이 요즘 바쁘시더군.', '마을 일이 어디 하나둘이겠소.'], ['상단 마차가 언제 온답디까?', '길만 안전하면 곧 온다 했소.'], ['허리는 좀 어떠시오?', '약방 약을 먹고 한결 낫다오.'], ['저 사람은 처음 보는 얼굴인데.', '모험가라 하더이다. 요괴를 잡는다던데.']];
  const HUN = [['쌀독이 비어 걱정이라오.', '이웃 마을로 가야 하나 고민이오.'], ['요즘은 죽으로 끼니를 때운다오.'], [], ['올해는 창고가 그득하니 마음이 놓이는구려.']], WET = ['비가 오니 얼른 들어가야겠소.', '처마 밑에서 잠깐 비를 피할까.'], DUSK = ['해가 지네. 이제 집에 가야지.', '저녁 짓는 냄새가 나는구려.'], NITE = ['밤공기가 차구려.', '잠이 안 와서 잠깐 나왔다오.'];
  const sizeOf = V => (FO.CAPITAL[V.name] ? 'cap' : V.big ? 'big' : V.small ? 'small' : 'mid');

  /* ---------- 정해진 사람들 ---------- */
  function people(V, n) {
    const vn = VL.VN[V.id] || 0, nat = FO.natOf(V), A = ART[nat], out = [], h = (i, k) => hash(vn * 977 + i * 13 + 5, 600 + k); if (!A.length) return out;
    const s0 = Math.floor(h(0, 9) * A.length), used = {}, st = [7, 5, 11, 13].find(k => A.length % k && (k === 7 || A.length % 7 === 0)) || 1;   // 7칸씩 건너뛰며 고르면 모두 한 번씩 나온 뒤에야 같은 모습이 다시 나옴
    for (let i = 0; i < n; i++) {
      const [img, sex, role, dye] = A[(s0 + i * st) % A.length], L = LF.NM[nat][sex], R = ROLE[role]; let nm = L[Math.floor(h(i, 1) * L.length)]; for (let k = 1; used[nm] && k < L.length; k++) nm = L[(L.indexOf(nm) + 1) % L.length]; used[nm] = 1;
      const seen = out.filter(q => q.img === img).length, age = role === 'kid' ? 6 + Math.floor(h(i, 2) * 6) : role === 'gran' || role === 'old' || R.old ? 62 + Math.floor(h(i, 2) * 20) : 18 + Math.floor(h(i, 2) * 36);
      out.push({ i, img, sex, role, R, nat, age, name: R.tail === 2 ? R.name[nat] : R.tail ? `${nm} ${R.name[nat]}` : `${R.name[nat]} ${nm}`, trait: LF.TR[Math.floor(h(i, 3) * LF.TR.length)], dye: dye && seen ? 1 + (Math.floor(h(i, 4) * 3) + seen * 3) % (DYE.length - 1) : 0, zone: dye, size: 0.95 + h(i, 5) * 0.1, home: Math.floor(i / 2.5) });
    }
    return out;
  }

  /* ---------- 그림 굽기: 두 배 크기로 한 번. 같은 모습은 함께 씀 ---------- */
  let BAKE = new Map();
  function bake(P, p, now) {
    const im = P(p.img); if (!im) return null; const key = p.img + '|' + p.dye; let b = BAKE.get(key); if (b) return b; if (now === bake.t) return null; bake.t = now;   // 한 화면에 한 장씩만
    const h = Math.round(im.naturalHeight * 64 / 170), w = Math.round(im.naturalWidth * 64 / 170), cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, w * 2, h * 2);
    if (p.dye && p.zone) dyeOn(c, w * 2, h * 2, p.zone, DYE[p.dye]); b = { cv, w, h }; if (BAKE.size > 90) BAKE = new Map(); BAKE.set(key, b); return b;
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
      const add = (k, x, y, r) => { const c = near(x, y, r || 3), L = S.spots[k] = S.spots[k] || []; if (c >= 0 && !L.includes(c)) L.push(c); };
      (map.props || []).forEach(p => { const x = p.x + p.fw / 2, y = p.y + p.fh; if (p.house) { const c = near(x, y + 0.4, 2); if (c >= 0 && !S.homes.includes(c)) S.homes.push(c); } else if (/well|pool|pond/.test(p.n)) add('well', x, y + 0.6); else if (p.stall) add('shop', x, y + 0.8); else if (/pavil|temple|school/.test(p.n)) add('yard', x, y + 1); });
      (map.buildings || []).forEach(b => { if (!b.door) return; const x = b.door.x + 0.5; if (b.type === 'school') add('school', x - 3, b.door.y + 2.5); else add('shop', x + 2.5, b.door.y + 2.5); });
      G.npcs.forEach(n => { if (n.stall || n.shopNpc || n.gearNpc || n.key === 'station') add('shop', n.x / TS + 2, n.y / TS + 1.2); if (n.key === 'forge') add('forge', n.x / TS + 1.5, n.y / TS + 1); });
      (map.plazas || []).forEach(p => { add('yard', p.x - 2, p.y + 1); add('yard', p.x + 2, p.y - 1); }); if (map.fxAt) add('yard', map.fxAt[0] + 2, map.fxAt[1] + 1);
      (map.fields || []).forEach(f => { const a = Array.isArray(f) ? f : [f.x, f.y, f.w || f.fw, f.h || f.fh]; add('field', a[0] + (a[2] || 2) / 2, a[1] + (a[3] || 2) / 2, 4); });
      (map.gates || []).forEach(g => { const m = (g.a0 + g.a1 + 1) / 2, [x, y, ix, iy] = g.side === 'l' ? [1.5, m, 5, m] : g.side === 'r' ? [w - 1.5, m, w - 5, m] : g.side === 'u' ? [m, 1.5, m, 5] : [m, h - 1.5, m, h - 5]; add('out', x, y); add('gate', ix, iy); });
      const wet = [], road = []; for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const c = y * w + x; if (!ok[c]) continue; if (map.at(x, y) === 1) road.push(c); if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const t = map.at(x + a, y + b); return t === 3 || t === 4; })) wet.push(c); }
      const spread = (k, L, n, gap) => { const O = S.spots[k] = S.spots[k] || []; for (let i = 0, z = 0; O.length < n && i < 200 && L.length; i++) { z = Math.floor(hash(VL.VN[V.id] || 0, 7000 + i) * L.length); const c = L[z]; if (O.every(o => Math.abs(o % w - c % w) + Math.abs(Math.floor(o / w) - Math.floor(c / w)) > gap)) O.push(c); } };
      spread('water', wet, 3, 8); spread('walk', road.length ? road : q, w > 100 ? 10 : 6, w > 100 ? 18 : 10); if (S.homes.length < 2) { S.homes.push(...(S.spots.out || [])); } if (!S.homes.length) S.homes.push(q[0]); return S;
    }
    // 목적지까지 걸음 수 (큰길이 싸서 사람들이 길로 다님). 목적지마다 한 번만 셈함
    function field(S, map, c) {
      let F = S.f.get(c); if (F) return F; if (S.t === fr) return null; S.t = fr; F = new Uint16Array(S.w * S.h).fill(65535); const B = [[c]]; F[c] = 0; const w = S.w;
      for (let d = 0; d < B.length; d++) { const L = B[d]; if (!L) continue; for (const a of L) { if (F[a] !== d) continue; for (const b of [a + 1, a - 1, a + w, a - w]) { if (!S.ok[b]) continue; const e = d + (map.at(b % w, Math.floor(b / w)) === 1 ? 2 : 3); if (e < F[b]) { F[b] = e; (B[e] = B[e] || []).push(b); } } } } S.f.set(c, F); return F;
    }
    /* ---------- 마을에 들어올 때 ---------- */
    function enter(map, V) {
      if (on() && T && T.map === map && Date.now() - T.at < 9e5) { T.L.forEach(n => { n.say = null; if (n.st !== 'in') G.npcs.push(n); }); return; }   // 집 안에 들어갔다 나왔을 때는 하던 일을 이어서
      T = null; if (!on()) return; const L = people(V, window.GoRPGAlive ? window.GoRPGAlive.crowd(V, CFG.N[sizeOf(V)]) : CFG.N[sizeOf(V)]); if (!L.length) return; const S = survey(map, V); T = { map, V, S, L: [], at: Date.now(), cap: L.length, hun: 2 }; try { const s = MK.state(V).s; if (s && s.pop) T.hun = FO.moodOf(s); } catch (e) { /* 아직 장부가 없으면 보통 */ }
      const road = [...S.ok.keys()].filter(c => S.ok[c] && map.at(c % S.w, Math.floor(c / S.w)) === 1), still = G.npcs.slice();
      L.forEach(p => {
        const n = { key: 'tf' + p.i, life: true, p, def: { name: p.name, img: p.img, h: 64, color: '#BFF7D0', lines: p.R.say }, x: 0, y: 0, face: p.i % 2 ? -1 : 1, ph: p.i * 1.7, walk: 0, home: S.homes[p.home % S.homes.length], ox: hash(p.i, 41) * 14 - 7, oy: hash(p.i, 42) * 8 - 4, spd: (p.R.spd || (p.age > 60 ? 21 : 30)) * (0.9 + hash(p.i, 43) * 0.25), acc: 0, st: 'in', t: rnd(4, 40) };
        T.L.push(n); if (Math.random() < share(V)) { G.npcs.push(n); plan(n); const c = Math.random() < 0.5 || !road.length ? own(n, n.goal) : pick(road); put(n, c); if (c === n.cell) arrive(n); else if (still.some(o => Math.hypot(o.x - n.x, o.y - n.y) < 40)) put(n, own(n, n.goal)); }
      });
    }
    // 지금 거리에 나와 있을 몫: 밤·날씨
    function share(V) { const w = X.wxAt(V), d = LF.inDay(Date.now()); return Math.min(d >= 4 && d < 5.7 ? CFG.NIGHT : 1 - CFG.HOME, w === 'h' ? CFG.STORM : w === 'r' || w === 's' ? CFG.RAIN : 1); }
    const put = (n, c) => { n.at = c; n.x = (c % T.S.w + 0.5) * TS + n.ox; n.y = (Math.floor(c / T.S.w) + 0.75) * TS + n.oy; };
    /* ---------- 다음에 할 일 ---------- */
    function plan(n) {
      const S = T.S, d = LF.inDay(Date.now()), out = T.L.filter(o => o.st !== 'in').length, late = d >= 3.6 && d < 5.7; let k; n.st = 'go'; n.cell = -1;
      if (n.p.i >= T.cap || out > T.L.length * share(T.V) + 1 || Math.random() < (late ? 0.6 : 0.12)) k = 'home';
      else if (d >= 1.6 && d < 2.8 && Math.random() < 0.4) k = Math.random() < 0.6 ? 'shop' : 'yard'; else k = pick(n.p.R.go);   // 한낮에는 장터와 마당이 붐빔
      if (k !== 'home' && !(S.spots[k] || []).length) k = (S.spots.yard || []).length && Math.random() < 0.5 ? 'yard' : 'walk'; if (k !== 'home' && !(S.spots[k] || []).length) k = 'home';
      if (k === 'home') n.goal = n.home; else { const L = S.spots[k], w = S.w, D = c => Math.abs(c % w - n.x / TS) + Math.abs(Math.floor(c / w) - n.y / TS), o = L.filter(c => c !== n.goal); let c = pick(o.length ? o : L); const e = pick(L); if (n.x && D(e) < D(c) && e !== n.goal) c = e; n.goal = c; } n.k = k;   // 둘 가운데 가까운 곳
      if (k !== 'home' && k !== 'out') n.cell = own(n, n.goal);
    }
    function own(n, c) {   // 목적지 둘레에서 아무도 안 쓰는 칸
      const S = T.S, w = S.w, x = c % w, y = Math.floor(c / w), O = []; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { const b = (y + j) * w + x + i; if (S.ok[b] && x + i > 1 && x + i < w - 2 && clear(x, y, x + i, y + j) && !T.L.some(o => o !== n && o.st !== 'in' && (o.cell === b || o.cell === b + 1 || o.cell === b - 1)) && !G.npcs.some(o => !o.life && Math.abs(o.x - (x + i + 0.5) * TS) < 44 && Math.abs(o.y - (y + j + 0.75) * TS) < 26)) O.push(b); } return (n.cell = O.length ? pick(O) : c);
    }
    function clear(x, y, a, b) { const S = T.S, n = Math.max(Math.abs(a - x), Math.abs(b - y)) * 2; for (let i = 1; i <= n; i++) if (!S.ok[Math.round(y + (b - y) * i / n) * S.w + Math.round(x + (a - x) * i / n)]) return false; return true; }
    function arrive(n) {
      n.moving = false; if (n.k === 'home' || n.k === 'out') { n.st = 'in'; const d = LF.inDay(Date.now()); n.t = d >= 3.6 && d < 5.7 ? rnd(60, 200) : n.k === 'out' ? rnd(25, 70) : rnd(15, 50); if (n.say) n.say = null; const g = G.npcs.indexOf(n); if (g >= 0) G.npcs.splice(g, 1); return; }
      n.st = 'do'; n.t = n.p.role === 'kid' ? rnd(2, 7) : n.k === 'water' || n.k === 'field' || n.k === 'forge' ? rnd(16, 40) : n.k === 'walk' ? rnd(2, 6) : rnd(8, 24); n.work = !!n.p.R.act && (n.k === 'field' || n.k === 'forge' || n.k === 'water' || n.k === 'well');
    }
    function step(n, dt) {
      if (n.st === 'in') { if ((n.t -= dt) > 0) return; if (n.p.i >= T.cap || T.L.filter(o => o.st !== 'in').length >= T.L.length * share(T.V)) { n.t = rnd(10, 30); return; } put(n, n.k === 'out' ? n.goal : n.home); n.a = 0; G.npcs.push(n); n.goal = -1; plan(n); if (n.k === 'home') n.k = 'walk', n.goal = pick(T.S.spots.walk && T.S.spots.walk.length ? T.S.spots.walk : [n.home]), n.cell = own(n, n.goal); return; }
      if (n.st === 'do') { if ((n.t -= dt) <= 0 && !(chat && (chat.a === n || chat.b === n))) plan(n); return; }
      const S = T.S, w = S.w, F = field(S, T.map, n.goal); if (!F) return; let left = n.spd * dt; n.moving = true; n.walk += dt * n.spd / 30;
      while (left > 0) {
        if (n.nx == null) {   // 다음 칸
          const c = n.at, x = c % w, y = (c - x) / w; if (c === n.cell || (c === n.goal && n.cell < 0)) { arrive(n); return; } let b = -1;
          if (n.cell >= 0 && Math.max(Math.abs(n.cell % w - x), Math.abs(Math.floor(n.cell / w) - y)) <= 3 && clear(x, y, n.cell % w, Math.floor(n.cell / w))) b = n.cell; else { let bv = F[c]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const e = (y + j) * w + x + i; if (!S.ok[e] || (i && j && !(S.ok[y * w + x + i] && S.ok[(y + j) * w + x]))) continue; const v = F[e]; if (v < bv) { bv = v; b = e; } } } if (b < 0) { arrive(n); return; }
          n.nx = (b % w + 0.5) * TS + n.ox; n.ny = (Math.floor(b / w) + 0.75) * TS + n.oy; n.to = b;
        }
        const dx = n.nx - n.x, dy = n.ny - n.y, d = Math.hypot(dx, dy); if (d <= left) { n.x = n.nx; n.y = n.ny; n.at = n.to; n.nx = null; left -= d + 0.01; } else { n.x += dx / d * left; n.y += dy / d * left; if (Math.abs(dx) > 3) n.face = dx < 0 ? -1 : 1; left = 0; }
      }
    }
    /* ---------- 말: 한 번에 한 사람 (거리가 말풍선으로 덮이지 않게) ---------- */
    const words = n => { const d = LF.inDay(Date.now()), w = X.wxAt(T.V), L = n.p.R.say.concat(n.p.role === 'kid' ? [] : HUN[T.hun] || []); if (n.p.role !== 'kid') { if (w === 'r' || w === 'h') L.push(...WET); if (d >= 3.4 && d < 4.1) L.push(...DUSK); else if (d >= 4.1 && d < 5.7) L.push(...NITE); } return L; };
    function talkTick(dt) {
      const t = performance.now(), near = T.L.filter(n => n.st !== 'in' && Math.hypot(n.x - G.px, n.y - G.py) < 330);
      near.forEach(n => { n.def.lines = n.def.lines0 || (n.def.lines0 = words(n)); });
      if (chat) { chat.t -= dt; if (chat.t <= 0) { if (chat.n) { chat = null; sayAt = t + CFG.CHAT * 1000; } else { chat.n = 1; chat.t = 3.2; chat.b.say = chat.p[1]; chat.b.sayT = 3; } } return; } if (t < sayAt) return; sayAt = t + 900;
      const me = near.find(n => Math.hypot(n.x - G.px, n.y - G.py) < 70 && !(n.said > t)); if (me) { me.say = pick(me.def.lines0); me.sayT = 3; me.said = t + 30000; me.def.lines0 = null; sayAt = t + 3500; return; }
      const idle = near.filter(n => n.st === 'do' && n.p.role !== 'kid'); for (const a of idle) { const b = idle.find(o => o !== a && Math.abs(o.x - a.x) < 110 && Math.abs(o.y - a.y) < 50); if (b && Math.random() < 0.5) { a.face = b.x < a.x ? -1 : 1; b.face = -a.face; chat = { a, b, p: pick(PAIR), n: 0, t: 3.2 }; a.say = chat.p[0]; a.sayT = 3; return; } }
      const s = near.find(n => n.p.R.cry && n.st !== 'in' && !(n.cryAt > t)); if (s) { s.cryAt = t + 20000; s.say = pick(s.p.R.cry[s.p.nat]); s.sayT = 2.6; sayAt = t + 5000; }
    }
    function tick(dt) {
      if (!T || G.map !== T.map || G.room) { chat = null; return; } if (!on()) { G.npcs = G.npcs.filter(n => !n.life); T = chat = null; return; } const t = performance.now(); if (last && t - last > 4) { const g = Math.min(200, t - last); ema += (g - ema) * 0.03; } if (Math.abs(t - last) > 4) last = t; fr++;
      if (ema > CFG.SLOW_MS) { if ((slowT += dt) > 4) { slowT = 0; T.cap = Math.max(Math.ceil(T.L.length * CFG.SLOW_MIN), Math.floor(T.cap * 0.8)); } } else slowT = 0;   // 화면이 1초에 24장 아래로 떨어지면 몇 명은 집으로
      for (const n of T.L) {
        if (n.st === 'go' && Math.hypot(n.x - G.px, n.y - G.py) < 34) { n.moving = false; n.face = G.px < n.x ? -1 : 1; continue; }   // 바로 앞에 서면 멈춰 섬
        if (n.a != null && n.a < 1) n.a = Math.min(1, n.a + dt * 2); if (Math.abs(n.x - G.px) > 760 || Math.abs(n.y - G.py) > 520) { n.acc += dt; if (n.acc < CFG.FAR) continue; step(n, n.acc); n.acc = 0; } else step(n, dt + n.acc), n.acc = 0;
      }
      talkTick(dt); T.nm = null; let nd = CFG.NAME; for (const n of T.L) if (n.st !== 'in') { const d = Math.hypot(n.x - G.px, n.y - G.py); if (d < nd) { nd = d; T.nm = n; } }   // 이름은 가장 가까운 한 사람만 (글자가 겹치지 않게)
    }
    /* ---------- 그리기: 그림 한 장 + 다리 두 조각 ---------- */
    function draw(c, n, now) {
      const b = bake(X.img, n.p, now), k = n.p.size; c.save(); if (n.a != null && n.a < 1) c.globalAlpha = n.a; c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(n.x, n.y, 14 * k, 4.5, 0, 0, Math.PI * 2); c.fill(); if (!b) { c.restore(); return; }
      const w = b.w, h = b.h, s = n.moving ? Math.sin(n.walk * 8) : 0, u = 0.86, cv = b.cv, W2 = cv.width, H2 = cv.height, cut = Math.round(H2 * u), mid = W2 >> 1, bob = n.moving ? -Math.abs(s) * 1.6 : Math.sin(now / 620 + n.ph) * 0.5, lean = n.moving ? s * 0.035 : n.work && n.st === 'do' ? Math.max(0, Math.sin(now / 260 + n.ph)) * 0.16 : 0;
      c.translate(n.x, n.y + 2); c.scale(n.face < 0 ? -k : k, k); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'medium';
      c.drawImage(cv, 0, cut, mid, H2 - cut, -w / 2, -h * (1 - u) - Math.max(0, s) * 3, w / 2, h * (1 - u)); c.drawImage(cv, mid, cut, W2 - mid, H2 - cut, 0, -h * (1 - u) - Math.max(0, -s) * 3, w / 2, h * (1 - u));
      c.rotate(lean); c.drawImage(cv, 0, 0, W2, cut + 2, -w / 2, -h + bob, w, h * u + 1); c.restore();
      const y = n.y - h * k; if (T && T.nm === n) { c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340'; c.strokeText(n.p.name, n.x, y - 4); c.fillStyle = n.def.color; c.fillText(n.p.name, n.x, y - 4); }   
      if (n.say && n.sayT > 0) (G.sayQ || (G.sayQ = [])).push([n, y - 18]);
    }
    return { enter, tick, draw, on, T: () => T, ema: () => ema };
  }
  window.GoRPGTownsfolk = { CFG, ROLE, ART, DYE, people, sizeOf, dyeOn, engine };
})();
