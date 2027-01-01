/*
 * skillcom RPG — 스킬책 (선생님 2026-12-27 14:45)
 *  ① 새 스킬 76개 (우리나라 22 · 일본 19 · 중국 35 — 닌자 6 · 소림사 5 · 무림 문파·세가 포함) — 기본 마법과 같은 방식(SKILLS)이라 융합·자동 스킬·대전에 그대로 쓰임
 *  ② 지역마다 배우는 스킬 (PLACE) — 레벨 조건 대신 그 마을에 가야 배움
 *  ③ 숙련도 0~50 — 쓰면 오름 · 20까지 1마다 피해 +2%, 그 뒤로 +1% (회복·보호막은 절반) · 두 스킬이 모두 50이면 융합 (재료 스킬은 그대로 남음)
 *  ④ 스승과 제자 (MASTER) — 예전 전직에 있던 위인 여덟 분 · 가르침 네 번 · 받은 스킬은 스승 칸(R · S.fslots[3])에 넣음
 *  저장(캐릭터마다 따로): prof = { 스킬: 쓴 횟수 } · jk = [배운 기술] · master = 지금 스승 · mst = { 스승: 받은 가르침 수 }
 *  마을 이름은 D.MAPS 의 name 그대로 · 새 스킬은 SK 맨 뒤에만 더함
 */
(function () {
  'use strict';
  const D = window.GoRPGData; if (!D) return;
  // [id, 이름, 원소, 세기(예전 레벨 · 화면에는 안 나옴), 모양, 위력, 마나, 다시 쓰는 시간, 더 넣을 값, 그림 { m 주 그림, mt 색, o 둘째 그림, ot 색, k 입자 }, 한 줄 이야기]
  const NEW = [
    // 우리나라
    ['taekkyeon', '택견 발질', 'wind', 32, 'nova', 2.5, 15, 4, { radius: 125 }, { m: 'tornado', mt: '#8FF0C0', o: 'windblade', ot: '#E8FFF0', k: 'feather' }, '흥겨운 품밟기로 둘레를 차요. 충주는 택견을 이어 온 고장이에요.'],
    ['bonguk', '본국검', 'light', 57, 'beam', 3.3, 20, 4, { len: 300, w: 40 }, { m: 'lightspear', mt: '#FFE27A', o: 'windblade', ot: '#FFF6C2', k: 'spark' }, '신라 화랑에게서 비롯됐다고 『무예도보통지』에 적힌 검법이에요.'],
    ['gyeokgu', '격구 돌진', 'earth', 20, 'dash', 2.0, 12, 5, { len: 230 }, { m: 'gale', mt: '#D8A860', o: 'fireball', ot: '#FFB060', k: 'sand' }, '말을 타고 공을 치던 격구처럼 내달려요.'],
    ['pyeonjeon', '편전', 'thunder', 28, 'bolt', 3.1, 12, 1.2, { speed: 1.9, pierce: true }, { m: 'thunderarrow', mt: '#FFD23F', o: 'magicarrow', ot: '#FFF0A0', k: 'spark' }, '짧아서 「애기살」이라 부른 조선의 빠른 화살이에요.'],
    ['singijeon', '신기전', 'fire', 34, 'rain', 2.4, 22, 6, { count: 6, radius: 58 }, { m: 'firerain', mt: '#FF9A3D', o: 'thunderarrow', ot: '#FFD23F', k: 'ember' }, '화약의 힘으로 날아가는 조선의 로켓 화살이에요.'],
    ['sumbi', '숨비소리', 'water', 75, 'heal', 0.55, 30, 14, {}, { m: 'holylight', mt: '#8FE8FF', o: 'waterfall', ot: '#BDF4FF', k: 'drop' }, '제주 해녀가 물 위로 올라와 내쉬는 숨소리예요.'],
    ['ganggang', '강강술래', 'light', 55, 'nova', 3.0, 24, 5.5, { radius: 160 }, { m: 'sunburst', mt: '#FFE9A0', o: 'stormblade', ot: '#FFF6D8', k: 'feather' }, '달밤에 손을 잡고 도는 해남의 놀이예요.'],
    ['talchum', '하회탈춤', 'dark', 44, 'nova', 2.5, 18, 5, { radius: 130 }, { m: 'cursefog', mt: '#FF7AB0', o: 'stormblade', ot: '#C08BFF', k: 'shade' }, '안동 하회마을의 탈춤으로 나쁜 기운을 쫓아요.'],
    ['hakik', '학익진', 'water', 61, 'bolt', 2.3, 24, 2.5, { count: 5, pierce: true }, { m: 'watershot', mt: '#5AC8FF', o: 'stormblade', ot: '#EAF8FF', k: 'drop' }, '학이 날개를 편 모양으로 적을 에워싸요. 이순신 장군이 한산도에서 쓴 진법이에요.'],
    ['pansori', '판소리 호통', 'wind', 41, 'beam', 2.9, 18, 4, { len: 280, w: 60 }, { m: 'tidal', mt: '#B8F0D0', o: 'gale', ot: '#E0FFF4', k: 'feather' }, '소리의 고장 남원에서 온 큰 소리예요.'],
    ['muyeo', '도리깨 휘두르기', 'earth', 25, 'beam', 2.6, 14, 3.8, { len: 250, w: 44 }, { m: 'earthsplit', mt: '#FFC27A', o: 'thunderarrow', ot: '#FFE0A0', k: 'sand' }, '곡식을 터는 도리깨를 닮은 조선의 무기 편곤을 휘둘러요.'],
    // 일본
    ['niten', '두 자루 칼', 'wind', 90, 'bolt', 4.6, 32, 1.9, { count: 2, pierce: true, speed: 1.3 }, { m: 'windblade', mt: '#BFE8FF', o: 'windblade', ot: '#FFFFFF', k: 'spark' }, '구마모토에서 말년을 보낸 미야모토 무사시의 두 칼 검술이에요.'],
    ['jigen', '첫칼에 온 힘', 'thunder', 92, 'dash', 3.6, 34, 5.5, { len: 260 }, { m: 'gale', mt: '#FFE45C', o: 'thorspear', ot: '#FFF6B0', k: 'spark' }, '첫 번째 칼에 모든 힘을 싣는 가고시마(사쓰마)의 검술이에요.'],
    ['okite', '류큐의 손', 'earth', 94, 'nova', 4.6, 40, 7, { radius: 175 }, { m: 'quake', mt: '#FFB36B', o: 'sunburst', ot: '#FFE0A8', k: 'sand' }, '류큐 왕국(오키나와)에서 자라난 맨손 무술이에요. 뒤에 가라테가 되었어요.'],
    ['hozoin', '십자창', 'light', 93, 'beam', 4.7, 40, 5.5, { len: 390, w: 48 }, { m: 'lightspear', mt: '#FFF6D8', o: 'lightspear', ot: '#FFD23F', k: 'spark' }, '나라의 절 호조인에서 전해 온 십자 모양 창 기술이에요.'],
    ['iai', '발도술', 'wind', 95, 'beam', 5.2, 42, 6, { len: 330, w: 70 }, { m: 'tidal', mt: '#D8F4FF', o: 'windblade', ot: '#FFFFFF', k: 'snow' }, '칼집에서 뽑는 순간 베는 기술이에요. 일본 동북쪽에서 시작됐다고 전해요.'],
    ['shuriken', '그림자 표창', 'dark', 91, 'bolt', 2.7, 34, 2.4, { count: 6, pierce: true, speed: 1.4 }, { m: 'stormblade', mt: '#9A7AE8', o: 'darkorb', ot: '#C8A8FF', k: 'shade' }, '이가와 고카 고을 닌자의 기술이에요. 두 고을은 스즈카 고개 가까이에 있어요.'],
    ['shikigami', '종이 식신', 'dark', 94, 'rain', 4.4, 46, 8, { count: 8, radius: 82 }, { m: 'abyss', mt: '#E8D8FF', o: 'magicarrow', ot: '#FFFFFF', k: 'feather' }, '교토의 음양사가 종이 인형에 혼을 불어넣어 부린다는 옛이야기예요.'],
    ['hanabi', '에도 불꽃놀이', 'fire', 95, 'rain', 4.5, 48, 8, { count: 9, radius: 82 }, { m: 'firerain', mt: '#FF7AB0', o: 'sunburst', ot: '#FFE45C', k: 'ember' }, '에도 밤하늘을 수놓던 불꽃놀이예요.'],
    ['yukionna', '설녀의 눈바람', 'water', 96, 'nova', 4.8, 46, 8, { radius: 200 }, { m: 'tornado', mt: '#CFEFFF', o: 'cursefog', ot: '#FFFFFF', k: 'snow' }, '눈 많은 고장의 옛이야기에 나오는 눈의 정령이에요.'],
    ['fujifire', '후지산의 불', 'fire', 94, 'pool', 5.0, 44, 8, { radius: 120, dur: 5 }, { m: 'quake', mt: '#FF5A2A', o: 'firerain', ot: '#FFB03A', k: 'lava' }, '시즈오카에서 바라보이는 후지산의 뜨거운 숨이에요.'],
    ['suigun', '세토 바다의 물살', 'water', 92, 'beam', 4.6, 40, 6, { len: 380, w: 84 }, { m: 'tidal', mt: '#4AB0FF', o: 'waterfall', ot: '#BDE8FF', k: 'drop' }, '섬 많은 세토 바다의 빠른 물살이에요.'],
    // 중국
    ['nahan', '나한권', 'earth', 93, 'nova', 4.6, 38, 6.5, { radius: 180 }, { m: 'quake', mt: '#FFC23D', o: 'sunburst', ot: '#FFE9A0', k: 'sand' }, '소림사에서 전해 온 권법이에요. 열여덟 나한의 손동작에서 비롯됐다고 해요.'],
    ['sorimbong', '소림 곤법', 'wind', 95, 'beam', 5.0, 40, 5.5, { len: 360, w: 66 }, { m: 'earthsplit', mt: '#FFE0A0', o: 'gale', ot: '#FFF6D8', k: 'sand' }, '소림사를 대표하는 무기는 나무 봉이에요. 1621년에 나온 책에도 실렸어요.'],
    ['maehwa', '매화권', 'light', 94, 'bolt', 3.0, 38, 2.5, { count: 5, pierce: true }, { m: 'magicarrow', mt: '#FFA8D0', o: 'windblade', ot: '#FFD8EC', k: 'feather' }, '매화 다섯 잎처럼 다섯 방향으로 뻗는 소림사의 권법이에요.'],
    ['yeokgeun', '역근경 호흡', 'light', 96, 'heal', 0.6, 38, 15, {}, { m: 'holylight', mt: '#FFE27A', o: 'sunburst', ot: '#FFF0B0', k: 'feather' }, '몸을 튼튼하게 하는 호흡과 체조를 적은 책 『역근경』에서 왔어요.'],
    ['chwigwon', '비틀걸음 권법', 'water', 92, 'dash', 3.4, 32, 5, { len: 270 }, { m: 'gale', mt: '#7AC8FF', o: 'watershot', ot: '#D8F4FF', k: 'drop' }, '비틀비틀 흔들리며 피하고 치는 소림사의 권법이에요.'],
    ['hyeongui', '형의권', 'earth', 93, 'bolt', 7.2, 30, 1.8, { pierce: true, speed: 1.3 }, { m: 'fireball', mt: '#FFB45A', o: 'quake', ot: '#FFD9A0', k: 'sand' }, '북경 둘레와 산서에서 이름난, 곧게 내지르는 권법이에요.'],
    ['baekhak', '백학권', 'wind', 94, 'nova', 4.5, 38, 6.5, { radius: 185 }, { m: 'stormblade', mt: '#FFFFFF', o: 'tornado', ot: '#EAF8FF', k: 'feather' }, '흰 학의 날갯짓을 본뜬 복건의 권법이에요.'],
    ['taegeuk', '태극의 원', 'dark', 95, 'shield', 0.6, 36, 20, { dur: 9 }, { m: 'barrier', mt: '#C8B8FF', o: 'stormblade', ot: '#FFFFFF', k: 'shade' }, '부드러운 원으로 힘을 흘려보내는 태극권이에요. 하남에서 시작됐다고 해요.'],
    ['mudang', '무당산의 검', 'light', 96, 'rain', 4.6, 48, 8.5, { count: 8, radius: 86 }, { m: 'judgement', mt: '#BFE8FF', o: 'lightspear', ot: '#FFFFFF', k: 'spark' }, '무한에서 멀지 않은 무당산 도사들의 검이에요.'],
    ['ami', '아미산 구름 창', 'wind', 97, 'beam', 5.0, 44, 6, { len: 400, w: 54 }, { m: 'thorspear', mt: '#A8F0E0', o: 'cursefog', ot: '#FFFFFF', k: 'steam' }, '성도 남쪽 아미산의 구름을 닮은 창이에요.'],
    ['jeokbyeok', '적벽의 불바람', 'fire', 96, 'rain', 4.7, 48, 8.5, { count: 9, radius: 84 }, { m: 'firerain', mt: '#FF5A3A', o: 'tornado', ot: '#FFB03A', k: 'ember' }, '208년 적벽 싸움에서 바람을 타고 번진 불이에요.'],
    ['wonang', '원앙진', 'thunder', 95, 'rain', 4.5, 46, 8, { count: 9, radius: 80 }, { m: 'thunderfall', mt: '#FFD23F', o: 'lightspear', ot: '#FFF0A0', k: 'storm' }, '척계광이 왜구를 막으려고 열두 사람을 한 조로 묶은 진법이에요.'],
    ['dangrang', '당랑권', 'thunder', 92, 'bolt', 3.9, 32, 1.9, { count: 3, pierce: true, speed: 1.4 }, { m: 'chainbolt', mt: '#B8FF7A', o: 'windblade', ot: '#D8FFB0', k: 'spark' }, '사마귀의 앞발을 본뜬 산동의 권법이에요.'],
    ['balhae', '발해의 호랑이', 'dark', 94, 'nova', 4.6, 42, 7, { radius: 185 }, { m: 'elemental', mt: '#FF9A3D', o: 'cursefog', ot: '#7A4AD0', k: 'hell' }, '「발해 사람 셋이면 호랑이 한 마리를 당한다」는 옛말에서 왔어요.'],
    // 일본 닌자 (선생님 12/27 15:00 · 『만천집해』 같은 닌자 책에 전하는 도구와 재주에서)
    ['katon', '불의 술법', 'fire', 92, 'nova', 4.6, 40, 7, { radius: 180 }, { m: 'sunburst', mt: '#FF7A3D', o: 'cursefog', ot: '#FFC27A', k: 'ember' }, '닌자는 불과 연기로 눈을 가리고 빠져나갔다고 해요.'],
    ['suiton', '물거미 걸음', 'water', 92, 'dash', 3.4, 32, 5, { len: 280 }, { m: 'gale', mt: '#5AC8FF', o: 'waterfall', ot: '#D8F4FF', k: 'drop' }, '물을 건널 때 쓰던 닌자의 도구 「물거미」에서 왔어요.'],
    ['doton', '흙 속에 숨기', 'earth', 91, 'shield', 0.6, 34, 20, { dur: 9 }, { m: 'barrier', mt: '#D8A860', o: 'earthsplit', ot: '#FFE0A0', k: 'sand' }, '바위와 풀숲에 몸을 숨기는 닌자의 재주예요.'],
    ['makibishi', '마름쇠 뿌리기', 'thunder', 91, 'pool', 4.8, 40, 7.5, { radius: 120, dur: 5 }, { m: 'quake', mt: '#C8D8FF', o: 'thunderarrow', ot: '#FFE45C', k: 'spark' }, '뾰족한 마름쇠를 뿌려 뒤쫓는 사람의 발을 묶어요.'],
    ['bunsin', '그림자 분신', 'dark', 95, 'bolt', 3.9, 36, 2, { count: 3, pierce: true, speed: 1.3 }, { m: 'windblade', mt: '#A88AFF', o: 'darkorb', ot: '#E0D0FF', k: 'shade' }, '내가 셋으로 보인다는 옛이야기 속 닌자의 술법이에요.'],
    // 중국 무림 (무협 이야기에 두루 나오는 문파의 분위기 · 기술 이름과 설명은 새로 지음)
    ['mudangwon', '구름 사다리 걸음', 'wind', 95, 'dash', 3.6, 34, 5, { len: 300 }, { m: 'gale', mt: '#E0F0FF', o: 'gale', ot: '#FFFFFF', k: 'steam' }, '구름을 딛듯 뛰어오르는 무당파의 가벼운 걸음(경공)이에요.'],
    ['hwasan', '매화 흩날리는 검', 'light', 97, 'bolt', 2.6, 44, 2.6, { count: 7, pierce: true, speed: 1.2 }, { m: 'windblade', mt: '#FF9AC8', o: 'magicarrow', ot: '#FFE0F0', k: 'feather' }, '칼끝에서 매화 꽃잎이 흩날리는 화산파의 검법이에요.'],
    ['hwasanno', '붉은 노을의 기운', 'fire', 96, 'shield', 0.62, 38, 20, { dur: 9 }, { m: 'barrier', mt: '#FF8A6A', o: 'sunburst', ot: '#FFC8E0', k: 'ember' }, '새벽노을처럼 몸을 감싸는 화산파의 안쪽 힘(내공)이에요.'],
    ['cheongseong', '푸른 솔바람 검', 'wind', 95, 'beam', 5.0, 42, 5.8, { len: 380, w: 60 }, { m: 'tidal', mt: '#7ADC9A', o: 'windblade', ot: '#D8FFE0', k: 'feather' }, '청성산 솔숲의 바람을 담은 청성파의 검이에요.'],
    ['gongdong', '요괴 누르는 손', 'earth', 96, 'nova', 4.8, 42, 7, { radius: 190 }, { m: 'quake', mt: '#C8A0FF', o: 'sunburst', ot: '#F0DCFF', k: 'sand' }, '공동산 도사들이 요괴를 눌러 잠재운다는 손 기술이에요.'],
    ['hyeongsan', '기러기 돌아오는 검', 'water', 95, 'bolt', 3.6, 38, 2.2, { count: 4, pierce: true, speed: 1.1 }, { m: 'stormblade', mt: '#8AD0FF', o: 'gale', ot: '#EAF8FF', k: 'feather' }, '기러기가 쉬었다 돌아간다는 형산의 봉우리에서 태어난 검이에요.'],
    ['jongnam', '종남산 눈꽃 검', 'water', 96, 'rain', 4.6, 46, 8.2, { count: 9, radius: 82 }, { m: 'judgement', mt: '#CFEFFF', o: 'magicarrow', ot: '#FFFFFF', k: 'snow' }, '서안 남쪽 종남산에 내리는 눈처럼 고요한 종남파의 검이에요.'],
    ['gaebang', '개방의 막대 춤', 'earth', 94, 'beam', 5.0, 38, 5.6, { len: 340, w: 72 }, { m: 'earthsplit', mt: '#9ADC7A', o: 'stormblade', ot: '#E8FFC8', k: 'sand' }, '집 없는 사람들이 모인 의로운 무리 「개방」이 푸른 대막대로 추는 춤이에요.'],
    ['gaebangbap', '나눠 먹는 한 그릇', 'fire', 93, 'heal', 0.58, 36, 14.5, {}, { m: 'holylight', mt: '#FFB45A', o: 'sunburst', ot: '#FFE9A0', k: 'ember' }, '따뜻한 밥 한 그릇을 나누면 힘이 나요. 개방의 가장 큰 재산은 인심이에요.'],
    ['dangga', '꽃비 암기', 'dark', 97, 'rain', 4.7, 50, 8.6, { count: 10, radius: 78 }, { m: 'abyss', mt: '#FF8AD0', o: 'thunderarrow', ot: '#E8C8FF', k: 'spark' }, '작은 바늘이 꽃비처럼 쏟아지는 사천 당가의 기술이에요.'],
    ['danggadok', '보랏빛 안개', 'dark', 95, 'pool', 5.0, 44, 8, { radius: 125, dur: 5 }, { m: 'quake', mt: '#A05AE0', o: 'cursefog', ot: '#D8A0FF', k: 'steam' }, '약초와 독을 잘 아는 사천 당가가 피우는 안개예요.'],
    ['namgung', '푸른 하늘 검', 'light', 96, 'beam', 5.3, 44, 6, { len: 410, w: 56 }, { m: 'lightspear', mt: '#7AB8FF', o: 'windblade', ot: '#FFFFFF', k: 'spark' }, '끝없는 하늘을 닮은 남궁 세가의 곧은 검이에요.'],
    ['paengga', '다섯 호랑이 칼', 'fire', 95, 'bolt', 3.1, 40, 2.4, { count: 5, pierce: true, speed: 1.2 }, { m: 'fireball', mt: '#FF9A3D', o: 'windblade', ot: '#FFD98A', k: 'ember' }, '호랑이 다섯 마리가 달려들듯 휘두르는 팽가의 큰 칼이에요.'],
    ['paljin', '팔진도', 'earth', 96, 'pool', 5.1, 46, 8.5, { radius: 135, dur: 6 }, { m: 'quake', mt: '#7AE0C8', o: 'sunburst', ot: '#D0FFF0', k: 'sand' }, '제갈량이 돌을 쌓아 만들었다고 전하는 여덟 갈래 진법이에요.'],
    ['geomgi', '검의 기운', 'wind', 97, 'bolt', 7.6, 34, 1.9, { pierce: true, speed: 1.5 }, { m: 'windblade', mt: '#9AF0FF', o: 'lightspear', ot: '#FFFFFF', k: 'spark' }, '칼날 밖으로 뻗어 나가는 무림 고수의 푸른 기운(검기)이에요.'],
    ['jeomhyeol', '혈도 짚기', 'thunder', 94, 'bolt', 6.8, 30, 1.7, { speed: 1.9 }, { m: 'thunderarrow', mt: '#FFE45C', o: 'magicarrow', ot: '#FFFFFF', k: 'spark' }, '손끝으로 몸의 한 점을 짚어 꼼짝 못 하게 하는 무협 이야기의 기술이에요.'],
    ['susang', '물 위를 달리기', 'water', 93, 'dash', 3.5, 32, 5, { len: 310 }, { m: 'gale', mt: '#7AE8F0', o: 'watershot', ot: '#E0FFFF', k: 'drop' }, '서호의 물결을 밟고 달리는 가벼운 걸음이에요.'],
    // 무기에 맞는 스킬 18개 (선생님 12/27 20:18 · 어울리는 무기 표는 weapons.js TAG)
    ['jangchang', '장창 찌르기', 'wind', 14, 'beam', 2.0, 10, 3.5, { len: 250, w: 36 }, { m: 'lightspear', mt: '#C8F0E0', o: 'windblade', ot: '#FFFFFF', k: 'spark' }, '『무예도보통지』 첫머리에 실린 긴 창 기술이에요. 나라의 북쪽 문 의주의 군사들이 익혔어요.'],
    ['bongdol', '봉 돌려 치기', 'earth', 16, 'nova', 2.0, 12, 4, { radius: 118 }, { m: 'tornado', mt: '#FFE0A0', o: 'earthsplit', ot: '#FFF6D8', k: 'sand' }, '묘향산 스님들이 나라를 지키려고 익힌 봉이에요. 서산대사가 이 산에 머물렀어요.'],
    ['subak', '수박 치기', 'earth', 22, 'bolt', 1.45, 14, 1.9, { count: 3, pierce: true, speed: 1.2 }, { m: 'quake', mt: '#FFC27A', o: 'fireball', ot: '#FFE0A0', k: 'sand' }, '고려 무사들이 겨루던 맨손 무술 「수박」이에요. 고려의 서울 개성에서 이름났어요.'],
    ['woldo', '월도 반달 베기', 'wind', 30, 'beam', 2.7, 16, 4, { len: 250, w: 74 }, { m: 'tidal', mt: '#9AF0C8', o: 'windblade', ot: '#E8FFF4', k: 'feather' }, '수원 화성을 지킨 장용영 군사들의 월도예요. 『무예도보통지』에 실려 있어요.'],
    ['cheoldo', '나무꾼의 내리찍기', 'earth', 30, 'nova', 2.7, 16, 4.5, { radius: 122 }, { m: 'quake', mt: '#FFB36B', o: 'earthsplit', ot: '#FFE0A8', k: 'sand' }, '옛날에 「철성」이라고도 불린 철원의 나무꾼이 통나무를 한 번에 쪼개던 힘이에요.'],
    ['hapjuk', '합죽선 바람', 'wind', 41, 'beam', 2.9, 18, 4, { len: 270, w: 76 }, { m: 'gale', mt: '#E8FFF4', o: 'tornado', ot: '#B8F0D0', k: 'feather' }, '대나무 겉껍질을 맞붙여 만든 전주의 이름난 부채 합죽선이에요.'],
    ['pyeongon', '편곤 내려치기', 'thunder', 40, 'nova', 2.9, 18, 4.8, { radius: 132 }, { m: 'thunderfall', mt: '#FFE45C', o: 'quake', ot: '#FFF6B0', k: 'spark' }, '함경도 기병이 말 위에서 휘두르던 쇠도리깨 편곤이에요.'],
    ['jumong', '주몽의 화살', 'light', 48, 'bolt', 2.3, 20, 1.9, { count: 3, pierce: true, speed: 1.6 }, { m: 'magicarrow', mt: '#FFE27A', o: 'lightspear', ot: '#FFFFFF', k: 'spark' }, '활을 잘 쏘는 사람이라는 뜻의 이름을 가진 고구려 첫 임금 주몽의 화살이에요.'],
    ['jinjugm', '진주 칼춤', 'fire', 52, 'nova', 3.1, 22, 5, { radius: 152 }, { m: 'stormblade', mt: '#FF9A7A', o: 'fireball', ot: '#FFD9A0', k: 'ember' }, '두 칼을 돌리며 추는 진주 검무예요. 오늘날 국가무형유산이에요.'],
    ['chongtong', '승자총통', 'fire', 62, 'bolt', 5.0, 24, 1.9, { pierce: true, speed: 1.9 }, { m: 'fireball', mt: '#FFB04A', o: 'thunderarrow', ot: '#FFE45C', k: 'ember' }, '손에 들고 쏘던 조선의 작은 총통이에요. 삼도수군통제영이 있던 통영의 수군이 썼어요.'],
    ['jangdo', '은장도 번개손', 'thunder', 66, 'bolt', 2.2, 26, 2.1, { count: 4, pierce: true, speed: 1.6 }, { m: 'thunderarrow', mt: '#E8F0FF', o: 'windblade', ot: '#FFE45C', k: 'spark' }, '울산 병영 마을은 은장도를 만드는 장인으로 이름났어요.'],
    ['kagasr', '달밤의 표창', 'dark', 92, 'bolt', 3.0, 34, 2.4, { count: 5, pierce: true, speed: 1.4 }, { m: 'stormblade', mt: '#B89AFF', o: 'darkorb', ot: '#E0D0FF', k: 'shade' }, '비밀 계단과 함정이 많아 「닌자 절」이라 불리는 절이 있는 가나자와의 기술이에요.'],
    ['kusari', '사슬낫 휘감기', 'dark', 93, 'nova', 4.6, 38, 6.5, { radius: 188 }, { m: 'tornado', mt: '#A88AE8', o: 'stormblade', ot: '#D8C8FF', k: 'shade' }, '낫에 긴 사슬과 추를 단 무기예요. 이가 고을 가까운 이세에서 배워요.'],
    ['tanega', '다네가시마 철포', 'thunder', 94, 'bolt', 7.3, 32, 1.9, { pierce: true, speed: 2 }, { m: 'thunderarrow', mt: '#8AC8FF', o: 'fireball', ot: '#FFE0A0', k: 'spark' }, '1543년 가고시마 앞바다 다네가시마섬에 처음 들어온 총이에요.'],
    ['yangga', '양가창', 'light', 95, 'beam', 5.0, 42, 5.6, { len: 400, w: 50 }, { m: 'lightspear', mt: '#FFD98A', o: 'fireball', ot: '#FF7A6A', k: 'feather' }, '송나라를 지킨 양씨 집안의 창이에요. 배꽃처럼 흩날린다고 노래했어요.'],
    ['cheongryong', '청룡언월도', 'wind', 97, 'beam', 5.3, 46, 6.2, { len: 340, w: 92 }, { m: 'tidal', mt: '#5AE0A0', o: 'stormblade', ot: '#D8FFE8', k: 'steam' }, '『삼국지연의』에서 관우가 쓰는 큰 칼이에요. 관우가 지키던 형주에서 배워요.'],
    ['heukpung', '검은 회오리 쌍도끼', 'earth', 95, 'nova', 4.8, 40, 6.8, { radius: 192 }, { m: 'tornado', mt: '#D8A870', o: 'quake', ot: '#FFE0B0', k: 'sand' }, '『수호전』의 호걸 이규가 쓰는 두 자루 도끼예요. 양산박은 제남에서 멀지 않아요.'],
    ['gisa', '말 타고 쏘기', 'wind', 94, 'rain', 4.5, 46, 8, { count: 9, radius: 82 }, { m: 'windblade', mt: '#9AF0B0', o: 'thunderarrow', ot: '#E8FFD8', k: 'feather' }, '초원의 기병처럼 달리는 말 위에서 쏘는 활이에요. 초원과 맞닿은 대동에서 배워요.']
  ];
  const TALE = {}, LOOK = {};
  NEW.forEach(([id, name, el, lv, kind, pow, mp, cd, ex, look, tale]) => { D.SKILLS[id] = Object.assign({ id, name, el, lv, kind, pow, mp, cd, village: 8, price: Math.round(30 + lv * lv * 1.5), nv: 1 }, ex); TALE[id] = tale; LOOK[name] = look; });

  /* ---------- 지역마다 배우는 스킬 ---------- 좋은 기본 스킬은 그 지역에 가야 배움 (공용 스킬 8가지는 12/27 에 없앰) */
  // 아주 기본 스킬 = 모든 마을에서 배움 (도술 서원 · 서원이 없는 작은 마을은 이장 댁) — 원소마다 하나씩 7개 + 회복 + 보호막 (선생님 12/27 17:34)
  const COMMON = ['fireball', 'watershot', 'windblade', 'thunderarrow', 'earthsplit', 'lightspear', 'darkorb', 'heal1', 'stonewall'], ALLTOWN = '모든 마을';
  const REGION = [
    ['평안도', 'kr', [['shadowspear', '중강진'], ['jangchang', '의주'], ['bongdol', '묘향산'], ['jumong', '국내성']]],
    ['황해도·경기도', 'kr', [['gyeokgu', '개성'], ['firering', '한양'], ['singijeon', '한양'], ['pyeonjeon', '수원'], ['subak', '개성'], ['woldo', '수원']]],
    ['함경도', 'kr', [['muyeo', '함흥'], ['quake', '회령'], ['pyeongon', '길주']]],
    ['강원도', 'kr', [['tornado', '금강산'], ['tidal', '강릉'], ['cheoldo', '철원']]],
    ['충청도', 'kr', [['taekkyeon', '충주']]],
    ['전라도', 'kr', [['cursefog', '전주'], ['pansori', '남원'], ['firerain', '나주'], ['ganggang', '해남'], ['hapjuk', '전주']]],
    ['경상도', 'kr', [['talchum', '안동'], ['gale', '대구'], ['chainbolt', '진주'], ['holylight', '경주'], ['bonguk', '경주'], ['hakik', '통영'], ['stormblade', '울산'], ['barrier', '동래'], ['sunburst', '부산'], ['thorspear', '부산'], ['abyss', '부산'], ['judgement', '부산'], ['elemental', '부산'], ['jinjugm', '진주'], ['chongtong', '통영'], ['jangdo', '울산']]],
    ['제주도·울릉도', 'kr', [['thunderfall', '울릉도'], ['waterfall', '제주'], ['earthrage', '제주'], ['sumbi', '제주']]],
    ['규슈·류큐', 'jp', [['niten', '구마모토'], ['jigen', '가고시마'], ['okite', '나하'], ['tanega', '가고시마']]],
    ['세토 바다', 'jp', [['suigun', '마쓰야마']]],
    ['교토 둘레', 'jp', [['hozoin', '나라'], ['shikigami', '교토'], ['kusari', '이세'], ['kagasr', '가나자와']]],
    ['닌자의 고개 · 도적 스킬', 'jp', [['shuriken', '스즈카 고개'], ['katon', '스즈카 고개'], ['suiton', '스즈카 고개'], ['doton', '스즈카 고개'], ['makibishi', '스즈카 고개'], ['bunsin', '스즈카 고개']]],
    ['에도 둘레', 'jp', [['fujifire', '시즈오카'], ['hanabi', '에도']]],
    ['일본 북쪽', 'jp', [['iai', '센다이'], ['yukionna', '삿포로']]],
    ['무림 · 소림사', 'cn', [['nahan', '소림사'], ['sorimbong', '소림사'], ['maehwa', '소림사'], ['yeokgeun', '소림사'], ['chwigwon', '소림사']]],
    ['무림 · 이름난 문파', 'cn', [['mudang', '융중 초가집'], ['mudangwon', '융중 초가집'], ['hwasan', '화산 벼랑길'], ['hwasanno', '화산 벼랑길'], ['ami', '낙산 큰 부처'], ['cheongseong', '청성산'], ['gongdong', '공동산'], ['hyeongsan', '형산'], ['jongnam', '서안']]],
    ['무림 · 세가와 개방', 'cn', [['geomgi', '낙양'], ['jeomhyeol', '낙양'], ['gaebang', '개봉'], ['gaebangbap', '개봉'], ['dangga', '성도'], ['danggadok', '성도'], ['namgung', '휘주'], ['paengga', '북경'], ['paljin', '형주'], ['yangga', '개봉'], ['cheongryong', '형주']]],
    ['중국 북쪽과 발해 옛 땅', 'cn', [['hyeongui', '북경'], ['dangrang', '등주'], ['taegeuk', '개봉'], ['balhae', '상경성'], ['heukpung', '제남'], ['gisa', '대동']]],
    ['중국 남쪽', 'cn', [['wonang', '임해'], ['baekhak', '천주'], ['jeokbyeok', '무한'], ['susang', '항주']]]
  ];
  const PLACE = {}; REGION.forEach(([rg, nat, L]) => L.forEach(([id, town]) => { PLACE[id] = { rg, nat, town }; })); COMMON.forEach(id => { PLACE[id] = { rg: ALLTOWN, nat: 'all', town: ALLTOWN }; });
  // 어느 문파·무리의 기술인지 (줄에 작은 이름표로 보임)
  const CLAN = {}; [['소림사', 'nahan sorimbong maehwa yeokgeun chwigwon'], ['무당파', 'mudang mudangwon'], ['화산파', 'hwasan hwasanno'], ['아미파', 'ami'], ['청성파', 'cheongseong'], ['공동파', 'gongdong'], ['형산파', 'hyeongsan'], ['종남파', 'jongnam'], ['무림맹', 'geomgi jeomhyeol'], ['개방', 'gaebang gaebangbap'], ['사천 당가', 'dangga danggadok'], ['남궁 세가', 'namgung'], ['하북 팽가', 'paengga'], ['제갈 세가', 'paljin'], ['닌자', 'shuriken katon suiton doton makibishi bunsin']].forEach(([n, L]) => L.split(' ').forEach(id => { CLAN[id] = n; }));
  /* 스테이지에서 스킬을 가르치는 사람 (마을이 아닌 곳이라 도술 서원 대신 길가에 서 있음) */
  const SAGE = {
    '소림사': { t: '소림사', name: '소림사 스님', color: '#FFD27A', img: 'jo_monk', hello: ['먼 길을 오셨군요. 마음을 가다듬고 배워 보시겠습니까?', '봉은 팔의 연장이요, 숨은 마음의 연장입니다.'], nearSay: '소림사의 권법을 배우러 오셨습니까?' },
    '융중 초가집': { t: '무당파', name: '무당파 도사', color: '#BFE8FF', img: 'sg_mudang', hello: ['무당산에서 내려와 이 초가집에서 쉬는 중이라네.', '부드러움이 굳셈을 이기는 법이지.'], nearSay: '무당산의 검을 배워 보겠는가?' },
    '화산 벼랑길': { t: '화산파', name: '화산파 검객', color: '#FF9AC8', img: 'sg_hwasan', hello: ['벼랑 끝에 핀 매화가 가장 향기롭지요.', '칼끝에 꽃을 피울 수 있다면 화산의 제자입니다.'], nearSay: '이 험한 벼랑길을 오르다니, 제법이네요!' },
    '낙산 큰 부처': { t: '아미파', name: '아미파 스승', color: '#A8F0E0', img: 'sg_ami', hello: ['아미산의 구름이 여기까지 흘러왔군요.', '창은 멀리 닿고, 마음은 더 멀리 닿습니다.'], nearSay: '아미산의 구름 창을 보러 오셨나요?' },
    '청성산': { t: '청성파', name: '청성파 도사', color: '#7ADC9A', img: 'sg_cheong', hello: ['솔바람 소리가 들리는가? 그것이 우리 검의 스승일세.'], nearSay: '솔숲의 바람을 배워 가게나.' },
    '공동산': { t: '공동파', name: '공동파 도사', color: '#C8A0FF', img: 'sg_gong', hello: ['요괴가 들끓는 때일수록 손바닥에 힘을 모아야 하네.'], nearSay: '요괴를 누르는 법을 알고 싶은가?' },
    '형산': { t: '형산파', name: '형산파 검객', color: '#8AD0FF', img: 'sg_hyeong', hello: ['기러기는 이 봉우리에서 쉬었다가 봄이면 돌아간다네.'], nearSay: '기러기의 날갯짓을 본 적이 있는가?' },
    '스즈카 고개': { t: '닌자의 고개', name: '떠돌이 닌자', color: '#A88AFF', img: 'sg_ninja', hello: ['쉿! 나를 알아보다니 눈이 좋군.', '숨고, 살피고, 살아서 돌아가는 것. 그것이 닌자의 길이다.'], nearSay: '쉿! 이쪽이다.' }
  };
  /* 좋은 스킬은 던전을 깨야 배움 (선생님 12/27 15:58) — 숫자 = 깨야 하는 던전 단계(Lv1·Lv2·Lv3) · 어느 던전인지는 wpskill.js GDG (12/30) · 여기 없는 스킬은 조건 없음
   *  깬 단계 = s.dgClr (한 계정의 캐릭터 셋이 함께 씀) · 이미 배운 스킬과 스승의 가르침에는 쓰지 않음 */
  const GATE = {}; [
    [1, 'judgement elemental niten okite hozoin yukionna fujifire makibishi katon nahan taegeuk balhae baekhak mudangwon cheongseong gongdong gaebang danggadok kagasr kusari tanega gisa'],
    [2, 'shuriken iai shikigami maehwa sorimbong mudang ami jongnam jeomhyeol paljin hyeongui dangrang wonang jeokbyeok yangga heukpung'],
    [3, 'bunsin hanabi yeokgeun hwasan hwasanno hyeongsan geomgi dangga namgung paengga cheongryong']
  ].forEach(([t, L]) => L.split(' ').forEach(id => { GATE[id] = t; }));
  const dgBest = s => Object.values((s && s.dgClr) || {}).reduce((a, v) => Math.max(a, Math.floor(+v || 0)), 0);   // 깬 가장 높은 던전 단계
  const gateOk = (s, id) => dgBest(s) >= (GATE[id] || 0);
  const isTown = town => D.MAPS.some(m => m.kind === 'village' && m.name === town);
  const at = town => Object.keys(PLACE).filter(id => PLACE[id].town === town).concat(isTown(town) ? COMMON : []);
  const mapOf = town => D.MAPS.find(m => m.name === town);

  /* ---------- 숙련도 ---------- */
  /* 선생님 12/27 20:13: 「올리기 조금 어렵게, 캐릭터 레벨 100 찍는 느낌으로」
     숙련도 1 = 캐릭터 레벨 5 만큼. 레벨 1~100 에서 잡아야 하는 몬스터 수(3,724마리)의 모양을 그대로 씀 → SUM[n] = 숙련도 n 까지 모을 숙련 점수
     한 번 쓰면 그 스킬의 다시 쓰는 시간(초)만큼 점수를 받음(ptOf) → 짧은 스킬도 긴 스킬도 비슷한 시간이 걸림 */
  /* 12/28 선생님: 최고 50, 오르기 더 어렵게. SUM[n] = 30,000 × (n/50)^1.6 → 20 까지는 예전의 약 1.9배, 50 까지 30,000점
     예전 표(SUM20)로 모은 점수는 bump 가 숙련도 숫자를 그대로 두고 새 표로 옮김 (저장의 pfV = 2 면 옮긴 것) */
  const PMAX = 50, PV = 2, MREQ = 20, SUM = Array.from({ length: PMAX + 1 }, (_, n) => Math.round(30000 * (n / PMAX) ** 1.6));   // MREQ = 스승의 비법·전수 조건
  const SUM20 = [0, 21, 58, 104, 166, 251, 378, 552, 736, 930, 1134, 1348, 1572, 1806, 2050, 2304, 2568, 2842, 3126, 3420, 3724];
  const bump = c => { c = Math.max(0, +c || 0); let n = 0; while (n < 20 && c >= SUM20[n + 1]) n++; return n >= 20 ? SUM[20] : Math.ceil(SUM[n] + (c - SUM20[n]) / (SUM20[n + 1] - SUM20[n]) * (SUM[n + 1] - SUM[n])); };
  const needOf = n => SUM[n] - SUM[n - 1];
  const ptOf = sk => Math.max(2, Math.min(60, Math.round((sk && +sk.cd) || 1) + 1));
  const lvOf = c => { let n = 0; while (n < PMAX && (+c || 0) >= SUM[n + 1]) n++; return n; };
  /* v477 까지는 s.prof = 쓴 횟수(270번이 20). 지금은 s.pf = 숙련 점수. 숙련도 숫자와 막대 길이는 그대로 옮김 */
  const OLD = [0]; for (let n = 1; n <= 20; n++) OLD[n] = OLD[n - 1] + 3 + n;
  const fromOld = c => { c = Math.max(0, +c || 0); let n = 0; while (n < 20 && c >= OLD[n + 1]) n++; return n >= 20 ? SUM[20] : Math.floor(SUM[n] + (c - OLD[n]) / (OLD[n + 1] - OLD[n]) * needOf(n + 1)); };
  const cnt = (s, id) => (!s ? 0 : s.pf ? +s.pf[id] || 0 : s.prof ? fromOld(s.prof[id]) : 0);
  const SBK = id => (/^(sb|mj)\./.test(String(id)) ? window.GoRPGSubSkill : null);   // 부직업·전직 스킬의 숙련도 = 그 직업의 숙련도
  const prof = (s, id) => (SBK(id) ? SBK(id).lvOf(s, id) : lvOf(cnt(s, id)));
  const stepOf = c => { const n = lvOf(c); return n >= PMAX ? { n, have: 1, need: 1 } : { n, have: c - SUM[n], need: needOf(n + 1) }; }, step = (s, id) => (SBK(id) ? SBK(id).step(s, id) : stepOf(cnt(s, id)));
  const eff = n => Math.min(n, 20) + Math.max(0, n - 20) / 2;   // 20 을 넘으면 1마다 붙는 힘이 절반
  const mul = (n, soft) => 1 + eff(n) * (soft ? 0.01 : 0.02);

  /* ---------- 스승 ---------- cls·sub = 예전 직업 이름 (안쪽 계산에만 씀 · 화면에는 way) */
  const MASTER = {
    을지문덕: { cls: '기사', sub: '창술사', way: '창술', town: '안주', why: '살수(청천강)에서 수나라 군대를 물리친 곳이 가까워요', call: '제자여, 물살은 때를 기다렸다가 한꺼번에 몰아치는 법이다.', img: 'v:sg_eulji', col: '#5AB8FF' },
    최무선: { cls: '법사', sub: '원소술사', way: '화약술', town: '개성', why: '고려의 도읍 개성에서 화약을 만들었어요', call: '실패를 겁내지 말게. 화약도 수없이 터뜨려 본 끝에 얻었네.', img: 'v:sg_choe', col: '#FF9A3D' },
    장영실: { cls: '법사', sub: '원소술사', way: '과학술', town: '한양', why: '경복궁에 자격루를 만든 곳이에요', call: '물방울 하나가 모여 시간을 알려 준단다. 천천히, 꾸준히 해 보자.', img: 'v:sg_jang', col: '#8FD0FF' },
    계백: { cls: '기사', sub: '검사', way: '검술', town: '부여', why: '백제의 마지막 도읍이에요', call: '숫자가 적다고 물러서지 마라. 마음이 먼저 이겨야 한다.', img: 'v:sg_gyebaek', col: '#FF8A6A' },
    광개토대왕: { cls: '기사', sub: '창술사', way: '창술', town: '국내성', why: '고구려의 도읍이에요', call: '넓은 땅을 보려면 먼저 멀리 달려야 하느니라.', img: 'v:sg_gwang', col: '#8FE8FF' },
    곽재우: { cls: '법사', sub: '소환술사', way: '의병술', town: '진주', why: '정암진 싸움터가 가까워요', call: '붉은 옷을 두려워하는 것은 적이다. 함께 숨고 함께 나서자!', img: 'v:sg_gwak', col: '#FF6A6A' },
    김유신: { cls: '기사', sub: '검사', way: '검술', town: '경주', why: '신라의 도읍이에요', call: '별빛이 칼에 내리던 밤을 기억한다. 간절함이 칼을 빛나게 한다.', img: 'v:sg_kim', col: '#FFF0A0' },
    사명대사: { cls: '법사', sub: '소환술사', way: '의승술', town: '밀양', why: '사명대사가 태어난 고장이에요', call: '칼을 드는 것은 사람을 살리기 위해서라네. 그 마음을 잊지 말게.', img: 'v:sg_samyeong', col: '#FFB86A' }
  };
  /* 가르침 네 번: 그 스승에게서 받는 스킬 (JS = jobskill.js) */
  const JSK = () => window.GoRPGJobSkill;
  const lessons = name => { const M = MASTER[name], J = JSK(), c = J.of(M.cls); return [c.filter(d => !d.more), c.filter(d => d.more), J.of(M.sub), J.of(name)]; };
  const label = j => ({ 공통: '두루 쓰는 기술', 기사: '무예', 법사: '도술', 검사: '검술', 창술사: '창술', 원소술사: '화약·과학술', 소환술사: '의병·의승술' }[j] || `${j} 전수`);   // 예전 직업 이름 → 화면에 보이는 이름
  const LNAME = ['입문', '수련', '비법', '전수'], LV = [30, 50, 80, 100];
  function lessonNeed(s, name) {   // 다음 가르침과 조건 (모두 받았으면 null)
    const k = Math.min(4, (s.mst && +s.mst[name]) || 0); if (k >= 4) return null; const L = lessons(name), best = (A, n) => A.filter(d => prof(s, 'js.' + d.id) >= n).length, q = [{ t: `레벨 ${LV[k]}`, ok: s.lv >= LV[k] || (s.reb || 0) > 0 }], MJ = window.GoRPGMainJob;
    if (MJ) { const b = MJ.best(s); q.push({ t: `주직업 숙련도 ${MJ.PMAX} (지금 ${b})`, ok: b >= MJ.PMAX }); }   // 선생님 2027-01-01: 전직한 직업의 숙련도가 50이 되면 스승에게서 배움 (이미 배운 것은 그대로)
    if (k === 1) q.push({ t: `「${L[0].map(d => d.name).join('」, 「')}」 숙련도 10`, ok: best(L[0], 10) >= L[0].length });
    if (k === 2) { const A = L[0].concat(L[1]), h = best(A, MREQ); q.push({ t: `배운 스킬 2개 숙련도 ${MREQ} (${Math.min(2, h)}/2)`, ok: h >= 2 }); }
    if (k === 3) { const h = best(L[2], MREQ); q.push({ t: `비법 스킬 2개 숙련도 ${MREQ} (${Math.min(2, h)}/2)`, ok: h >= 2 }, { t: '환생 1번', ok: (s.reb || 0) >= 1 }); }
    return { k, name: LNAME[k], need: q, get: L[k], ok: q.every(x => x.ok) };
  }
  /* 지금 스승 → 안쪽 직업 값 (스승의 힘을 켜는 데만 씀) */
  function derive(s) {
    const M = MASTER[s.master], k = M ? Math.min(4, (s.mst && +s.mst[s.master]) || 0) : 0;
    s.job = k >= 1 ? M.cls : ''; s.job2 = k >= 3 ? M.sub : ''; s.job3 = k >= 4 ? s.master : '';
  }
  /* 저장 바로잡기 + 예전 저장 옮기기 (한 캐릭터 = 맨 위 저장 또는 chars 의 한 칸) */
  function fix(s) {
    const J = JSK(), num = v => Math.max(0, Math.min(SUM[PMAX], Math.floor(+v || 0)));
    if (!Array.isArray(s.jk)) {   // 처음 한 번: 레벨로 배웠던 기술은 그대로 가짐 · 등급(색) → 숙련도 (한 등급 = 숙련도 5, 세기가 그대로)
      s.jk = []; s.pf = {}; s.pfV = PV; delete s.prof; s.mst = {}; s.master = '';
      const g = s.mgGrade && typeof s.mgGrade === 'object' ? s.mgGrade : {}; Object.keys(g).forEach(id => { const n = Math.min(4, Math.max(0, Math.floor(+g[id] || 0))); if (n) s.pf[id] = SUM[n * 5]; });
      if (s.job3 && MASTER[s.job3]) { s.master = s.job3; s.mst[s.job3] = 4; lessons(s.job3).forEach(L => L.forEach(d => { if (!s.jk.includes(d.id)) s.jk.push(d.id); })); }
      if (Array.isArray(s.slotDice) && s.slotDice.some(f => +f > 0)) s._dice = 1;
    }
    // 공용 스킬을 없앰 (선생님 12/27 17:34) → 배울 때 드는 골드만큼 한 번 돌려줌 (s._back 을 game.js bookFix 가 골드에 더함)
    s._back = s.jk.reduce((a, id) => a + (J.DEF[id] && J.DEF[id].job === '공통' ? Math.round(30 + J.DEF[id].lv ** 2 * 1.5) : 0), 0);
    s.jk = [...new Set(s.jk)].filter(id => J.DEF[id] && J.DEF[id].job !== '공통');
    // 예전 다섯 칸(A S D H N)의 스킬 → 기본 스킬 칸 1~4 의 빈 칸으로 한 번 옮김
    if (Array.isArray(s.jset)) {
      const sl = Array.isArray(s.slots) ? s.slots : (s.slots = []);
      const L = [...new Set(s.jset.filter(Boolean).concat(s.jk))].filter(id => s.jk.includes(id)).map(id => 'js.' + id).filter(id => !sl.includes(id)); for (let i = 0; i < 4; i++) if (!sl[i]) sl[i] = L.shift() || null;
    }
    delete s.jset;
    /* 12/29 선생님: 기본 마법을 무기 스킬로 바꿈 → 배운 기본 마법은 한 번 모두 지우고 다시 배움 (s.wsm = 1 이면 지운 것)
       배울 때 쓴 골드는 돌려줌 · 융합 스킬과 스승의 스킬은 그대로 · 지운 것은 s.omg 에 적어 둠(되돌릴 때 씀) */
    if (s.wsm !== 1) {
      const gone = (Array.isArray(s.skills) ? s.skills : []).filter(id => D.SKILLS[id]), ok = id => id && !D.SKILLS[id]; s.wsm = 1;
      if (gone.length) { const P = s.pf && typeof s.pf === 'object' ? s.pf : {}; s.omg = {}; gone.forEach(id => { s.omg[id] = Math.floor(+P[id] || 0); if (id !== 'magicarrow') { s._back += D.SKILLS[id].price || 0; s.omg._g = (s.omg._g || 0) + (D.SKILLS[id].price || 0); } }); }   // _g = 돌려준 골드, _s = 안내를 봄
      s.skills = (Array.isArray(s.skills) ? s.skills : []).filter(ok); if (Array.isArray(s.slots)) s.slots = s.slots.map(id => (ok(id) ? id : null)); if (s.alt && Array.isArray(s.alt.s)) s.alt.s = s.alt.s.map(id => (ok(id) ? id : null));
      [s.pf, s.auto && s.auto.m].forEach(o => { if (o && typeof o === 'object') Object.keys(o).forEach(id => { if (D.SKILLS[id]) delete o[id]; }); });
    }
    const ob = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null), old = ob(s.prof), now = ob(s.pf) && (!old || Object.keys(s.pf).length) ? s.pf : null, p = now || old || {}; s.pf = {}; Object.keys(p).forEach(id => { const v = num(!now ? fromOld(p[id]) : s.pfV === PV ? p[id] : bump(p[id])); if (v && id.length < 60 && D.skillOf(id)) s.pf[id] = v; }); delete s.prof;
    const m = s.mst && typeof s.mst === 'object' ? s.mst : {}; s.mst = {}; Object.keys(MASTER).forEach(k => { const v = Math.max(0, Math.min(4, Math.floor(+m[k] || 0))); if (v) s.mst[k] = v; });
    if (!s.mst[s.master]) s.master = '';
    derive(s); return s;
  }
  // 스킬의 우리말 이름 (js. 도)
  const nameOf = id => (id.startsWith('js.') ? (JSK().DEF[id.slice(3)] || {}).name : (D.skillOf(id) || {}).name) || '';
  window.GoRPGBook = { NEW, TALE, LOOK, REGION, COMMON, ALLTOWN, PLACE, CLAN, SAGE, GATE, dgBest, gateOk, at, mapOf, PMAX, PV, MREQ, SUM, bump, eff, ptOf, lvOf, prof, step, stepOf, mul, MASTER, lessons, lessonNeed, label, LNAME, LV, derive, fix, nameOf };
})();
