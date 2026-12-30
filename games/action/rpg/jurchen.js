/* 네 번째 나라 건주여진 (선생님 2026-12-30 22:07 「명나라, 건주여진(청), 조선, 일본 이렇게 구성하자. 나라 1개 더 추가 하는거지」, 22:10 "너가 추천한것 다 해줘")
 *  asia2.js 다음, korea.js 앞에 불러야 함. 나라 이름표 = 'ju', 나라 번호 = 3 (조선 0, 일본 1, 명나라 2 는 그대로)
 *  · 요하 동쪽 마을 10곳의 나라를 건주여진으로 바꿈 (HAVE) · 산해관, 광녕, 금주, 비사성은 명나라 그대로
 *  · 새 마을 10곳과 새 길은 목록 맨 뒤에만 더함 → 먼저 있던 마을·스테이지의 아이디는 그대로 (줄을 더할 때도 맨 끝에만)
 *  · 요괴: 동북 지방 민속의 다섯 신령(여우·족제비·고슴도치·뱀·쥐) 이야기와 인삼 아이, 머리 많은 괴물 망구스 이야기에서 가져옴 · 그림 = img/v79/ju_*.webp */
(function () {
  'use strict';
  const A = window.GoRPGAsia; if (!A) return;
  const HAVE = ['봉황성', '안시성', '요양', '심양', '철령', '중경현덕부', '상경성', '하얼빈', '길림', '용원부'];
  const T = `
무순|123.95|41.88|말과 인삼을 바꾸는 장이 서던 관문 고을|0|106|상인
허투알라|124.86|41.7|누르하치가 1616년 나라를 세운 언덕 위의 성|4|109
졸본|125.37|41.27|주몽이 고구려를 세웠다고 전하는 산성 아래 마을|4|106|약초꾼
개원|124.04|42.54|여진 사람들과 장을 열던 북쪽 고을|0|107
하다|125.0|42.6|강가 언덕에 성을 쌓은 하다 사람들의 고을|1|109|목동
여허|124.5|43.2|두 성이 마주 보는 여허 사람들의 고을|0|110
호이파|126.22|42.66|강이 세 면을 감싼 산성 마을|1|111|사냥꾼
울라|126.45|44.08|진주를 캐고 배를 짓는 송화강 가의 고을|3|112|어부
영고탑|129.4|44.57|북쪽 숲을 지키는 큰 고을|5|114
수암|123.28|40.28|푸른 옥이 나는 산골|4|104|광부`;
  const R = `
마시장길|철령|무순|혼하 버들강가,123.86,42.08,3,버드나무가 늘어선 강가
허투알라길|무순|허투알라|사르후 들판,124.12,41.86,0,1619년 큰 싸움이 벌어진 들;소자하 골짜기,124.5,41.76,3,누르하치가 어린 날을 보냈다는 강
졸본길|허투알라|졸본|부차 들판,125.12,41.5,0,1619년 강홍립의 조선 군사가 싸운 들
졸본길|졸본|봉황성|비류수 강가,125.25,41.02,3,주몽이 건넜다고 전하는 강;관전 여섯 보루,124.75,40.72,4,명나라가 산골에 쌓은 여섯 보루
호이파길|허투알라|호이파|영액 고개,125.2,42.05,4,허투알라에서 북쪽으로 넘어가는 고개;용강 화산 숲,126.2,42.25,8,검은 돌 위에 숲이 우거진 화산
호이파길|호이파|길림|휘발강 물굽이,126.5,43.15,3,송화강으로 흘러드는 강
여허길|철령|개원|중고 들길,123.98,42.42,0,북쪽 관문으로 가는 역참 길
여허길|개원|여허|진북관,124.22,42.82,0,여허 사람들이 말을 끌고 드나들던 관문
여허길|여허|울라|이통 일곱 화산,125.3,43.35,8,들 가운데 솟은 일곱 화산;진주 캐는 강,126.1,43.85,3,맑은 물에서 진주조개를 캐던 강
여허길|울라|길림|용담산성,126.62,43.95,4,고구려 사람들이 쌓은 산성
하다길|개원|하다|광순관,124.5,42.5,0,하다 사람들이 장을 보러 드나들던 관문
하다길|하다|호이파|사슴 숲,125.6,42.72,1,사슴이 떼 지어 사는 숲
영고탑길|상경성|영고탑|해랑강 들길,129.35,44.32,0,새가 떼로 내려앉는 넓은 들
영고탑길|영고탑|하얼빈|장광재 고개,128.2,45.0,5,눈이 허리까지 쌓이는 큰 고개
옥돌길|안시성|수암|수암 옥 골짜기,123.05,40.5,6,푸른 옥을 캐는 골짜기`;
  const rows = s => s.trim().split('\n').map(l => l.split('|')), J = new Set(HAVE), lvOf = {}, SHARE = new Set(['의주|봉황성', '회령|중경현덕부', '안시성|비사성']);
  A.TOWNS.forEach(t => { if (J.has(t[1])) t.nat = 'ju'; lvOf[t[1]] = t[7]; });
  A.ROADS.forEach(r => { if (SHARE.has(r.a + '|' + r.b) || (J.has(r.a) && (!r.b || J.has(r.b)))) r.nat = 'ju'; });
  rows(T).forEach(([name, lo, la, tale, look, lv, job]) => { lvOf[name] = +lv; J.add(name); const t = ['', name, +lo, +la, tale, +look, 8, +lv]; if (job) t[8] = job; t.nat = 'ju'; A.TOWNS.push(t); });
  rows(R).forEach(([g, a, b, s]) => { const st = s.split(';').map(x => x.split(',')), P = lvOf[a], Q = lvOf[b]; A.ROADS.push({ g, a, b, nat: 'ju', st: st.map(([n, lo, la, look, tale], i) => [n, 0, tale, +lo, +la, Math.round(P + (Q - P) * (i + 1) / (st.length + 1)), +look]) }); });
  A.BIG.push('허투알라', '여허', '영고탑');
  Object.assign(A.LAND, { '사르후 들판': 'war', '부차 들판': 'war', '진북관': 'war', '광순관': 'war', '용담산성': 'war', '관전 여섯 보루': 'war', '용강 화산 숲': 'volcano', '이통 일곱 화산': 'volcano', '영액 고개': 'mount', '사슴 숲': 'forest', '해랑강 들길': 'field', '중고 들길': 'field', '장광재 고개': 'snow', '수암 옥 골짜기': 'cave', '진주 캐는 강': 'wet' });
  Object.assign(A.SPEC, { '진주 캐는 강': ['lotus', 'jelly'], '수암 옥 골짜기': ['crystal', 'copper'], '사슴 숲': ['herbs', 'mush'], '영액 고개': ['iron', 'stone'] });
  A.NAME.ju = '건주여진'; A.NAME.cn = '명나라';
  /* ---------- 요괴와 동물 ---------- */
  const mon = (img79, name, kind, el, h, shape, c) => ({ name, img79, h, shape, colors: { a: c[0], b: c[1], c: c[2], d: c[3] }, kind, ri: 7, k: 0, dot: true, el }), wild = (land, ...a) => Object.assign(mon(...a), { land: land.split(' ') });
  A.MON.ju = [mon('ju_mangus', '머리 여럿 달린 망구스', 'aggro', 'dark', 76, 'golem', ['#6A5A8A', '#3A2E54', '#D8C8F0', '#FF8A3D']), mon('ju_weasel', '노랑 족제비 황선', 'aggro', 'wind', 62, 'imp', ['#E8A83A', '#8A5A1E', '#FFF0C8', '#D2443A']),
    mon('ju_ginseng', '달아나는 인삼 아이', 'calm', 'earth', 54, 'imp', ['#E8C890', '#A8824A', '#FFF4DC', '#E0443A']), mon('ju_falcon', '사냥매 해동청', 'shoot', 'wind', 64, 'bat', ['#E8EEF4', '#6A84A0', '#FFFFFF', '#FFD23F'])];
  A.WILD.ju = [wild('forest mount field', 'ju_hedgehog', '고슴도치 요괴 백선', 'calm', 'earth', 60, 'imp', ['#D8CDB8', '#7A6A54', '#FFFFFF', '#FF8AB0']), wild('forest cave snow mount', 'ju_bear', '백두산 불곰', 'aggro', 'earth', 72, 'golem', ['#8A5A34', '#4A2E1A', '#D8A878', '#FFD23F']),
    wild('mount snow forest war', 'ju_tiger', '북쪽 숲 호랑이', 'aggro', 'fire', 66, 'beast', ['#E8923A', '#3A2416', '#FFF4E0', '#7CF0A0']), wild('wet cave ruin', 'ju_snake', '버들 뱀 요괴 유선', 'shoot', 'water', 70, 'dragon', ['#5AA85A', '#2A5A34', '#D8F0A8', '#FFD23F']),
    wild('ruin war volcano sea sand', 'ju_yeruri', '어둠 신의 졸개 예루리', 'aggro', 'dark', 72, 'ghost', ['#4A3A7A', '#241A42', '#B8A0F0', '#FF5A5A']), wild('field wet war', 'ju_rat', '쥐 요괴 회선', 'aggro', 'dark', 56, 'imp', ['#7A86B0', '#424A6A', '#E0E6FF', '#FFD23F']),
    wild('field forest ruin', 'ju_fox', '여우 요괴 호선', 'shoot', 'fire', 66, 'beast', ['#E8783A', '#8A3A1A', '#FFF4E0', '#FFD23F']),
    wild('snow forest volcano', 'ju_elk', '큰뿔사슴 정령', 'calm', 'light', 74, 'beast', ['#B8824A', '#6A4626', '#F0DCB8', '#8FE3FF'])];
  /* ---------- 마을 모습: 만주식 벽돌집과 초가 (그림이 아직 없으면 비슷한 북쪽 집을 씀) ---------- */
  const H = window.GO_RPG_JUART !== 0, C = A.LOOK.cn;
  A.LOOK.ju = Object.assign({}, C, {
    house: H ? [['n_ju_h1', 200, 6, 4], ['n_ju_h2', 190, 6, 4], ['n_ju_h3', 196, 6, 4], ['n_ju_h1', 206, 6, 4], ['n_ju_h4', 184, 6, 4]] : C.house, hut: H ? [['n_ju_h4', 164, 5, 3], ['n_ju_h2', 172, 5, 3], ['n_ju_h3', 176, 5, 3]] : C.hut,
    tree: [['n_t_pine1', 114], ['n_t_pine2', 112], ['n_t_oak', 106], ['n_t_willow', 114]], bloom: [['n_t_maple', 106], ['n_t_ginkgo', 104], ['n_t_pine2', 114]], lamp: ['cn_lamp', 58], petal: ['#FFC23D', '#FF8A3D', '#FFFFFF'], water: [],
    spot: H ? [['n_ju_tent', 176, 6, 4], ['n_ju_h3', 196, 6, 4], ['n_cn_drum', 182, 6, 4, 1], ['n_ju_tent', 168, 6, 4], ['n_ju_h4', 180, 6, 4]] : C.spot, rock: [['n_boulder', 128, 4], ['n_boulder', 100, 3], ['n_rock', 84, 2]], deco: [['n_kr_well', 72, 2], ['n_log', 74, 2], ['n_cart', 96, 3], ['n_log', 70, 2]]
  });
  Object.assign(A.MARK, { 심양: ['palace', '심양 대정전'], 허투알라: [H ? 'khan' : 'palace', '허투알라 칸의 장막'], 여허: ['gate', '여허 성문'], 영고탑: ['gate', '영고탑 성문'] });
  /* ---------- 사람 ---------- */
  const folk = (img, name, color, lines, h) => ({ name, img, h: h || 64, color, av: { skin: 's2', hair: 'h_topknot', top: 't_vest', bottom: 'b_hanbok_m', shoes: 'sh_black' }, lines });
  A.FOLK.ju = [folk('npc_ju1', '활쏘기 배우는 아이', '#FFB36B', ['저는 말도 탈 줄 알아요! 아직 작은 말이지만요.', '숲에서 인삼 아이를 봤는데 눈 깜짝할 사이에 땅속으로 숨었어요!', '조선에서 왔어요? 압록강 얼음 위로 건너왔어요?'], 54),
    folk('npc_ju2', '모피 상인', '#FFD27A', ['담비 가죽과 인삼이오. 겨울이 길수록 털이 곱지.', '조선의 소와 쌀, 종이는 늘 반가운 물건이라오.', '장이 닫히면 온 고을이 배를 곯소. 장사길이 평안해야 하오.']),
    folk('npc_ju3', '젖차 끓이는 아주머니', '#9AF0E0', ['추운데 어서 들어와요. 따뜻한 젖차 한 그릇 드릴게요.', '우리 집은 구들을 세 면에 놓아서 겨울에도 따뜻해요.', '요괴 때문에 나물 캐러도 못 가요. 도와주실 거죠?']),
    folk('npc_ju4', '북을 든 할아버지', '#D8E8FF', ['이 북을 치며 숲과 강의 신령에게 평안을 빈다네.', '먼 옛날 하늘의 신이 어둠의 신과 싸워 해와 달을 지켰다고 하지.', '1599년에 우리말을 적는 글자를 만들었다네. 이제 이야기를 글로 남길 수 있지.'])];
  A.STORY.심양 = Object.assign({}, A.FOLK.ju[3], { name: '심양관을 기억하는 선비', lines: ['병자호란 뒤에 소현세자와 많은 조선 사람이 이곳으로 끌려왔다네.', '돌아가지 못한 이들의 이야기를 잊지 말아 주게.', '세자는 이곳에서 새로운 학문과 물건에 눈을 떴다네.'] });
  A.STORY.허투알라 = Object.assign({}, A.FOLK.ju[3], { name: '옛이야기를 들려주는 어른', lines: ['1595년 겨울, 조선의 신충일이라는 사람이 이 성에 다녀갔다네.', '그는 길과 집, 사람 사는 모습을 하나하나 그려 《건주기정도기》로 남겼지.', '서로를 알려고 애쓰는 것이 싸움을 막는 첫걸음이라네.'] });
  A.JOBNAME.ju = { 상인: '모피 상인', 목동: '들판의 말몰이꾼', 대장장이: '쇠 다루는 장인', 사냥꾼: '숲의 사냥꾼' };
  A.SIGHT.ju = [['천산', 123.12, 40.92], ['요하', 122.6, 41.9], ['송화강', 125.4, 44.9], ['장백산맥', 127.2, 42.0]]; A.SIGHT.cn = A.SIGHT.cn.filter(s => s[0] !== '천산');
  window.GoRPGJurchen = { HAVE, NEW: rows(T).map(r => r[0]), has: n => J.has(n) };
})();
