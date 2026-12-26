/*
 * gogo?gogo! — 메카 대전 (선생님이 예전에 하던 온라인 로봇 대전 게임 방식을 참고해 새로 만든 게임)
 *  - 로봇 12종 (테라 연합 6 · 제노 군단 6) 중 하나를 골라 1:1 · 2:2 로 싸웁니다. AI 대전 · 온라인만 (오프라인 없음)
 *  - 우주 경기장: 미끄러지듯 움직이고(관성), 부스터(Shift·Space)로 빠르게 피함. 부스터와 무기는 에너지를 씀
 *  - 무기 3개: 1 근접 · 2 원거리 · 3 특수 (J·K·L 또는 1·2·3). 꾹 누르면 힘을 모아 3단계까지 강해짐
 *  - v443 스킬 3개: 4·5 스킬, 6 필살기 (U·I·O 또는 4·5·6, 왼손은 Q·E·R). 누르면 바로 나감. 표와 규칙 = skills.js, 3D 모양 = skills3d.js
 *  - 조준은 가장 가까운 상대에게 자동 (휴대폰에서도 쉽게)
 *  - 7~12번 로봇 기술은 시중 게임 참고: 화염·로켓 점프·빙결 장판·회복 구역·은신·부메랑·연쇄 번개·블랙홀·거미줄·포탑
 *  - 상대 팀 로봇을 모두 쓰러뜨리면 승리. 시간이 끝나면 남은 체력(%) 합이 많은 팀 승리
 *  - v441 3D 화면: 보이는 것은 mecha3d.js(전장·효과·카메라) + robots3d.js(로봇 12종)가 그리고, 규칙·판정·온라인은 이 파일 그대로. V 키 = 3D/예전 화면
 *    3D 를 못 쓰는 기기나 너무 느린 기기는 예전 2D 그림(img/)으로 저절로 바뀜 → img/ 를 지우지 말 것
 *  - 로봇·경기장 그림(2D): Meshy AI 로 만든 그림을 줄여서 사용 (img/), 그림이 없으면 코드로 그린 도트 로봇
 */
(function () {
  'use strict';
  const S = window.GoSport, X = window.GoFx;
  const W = 960, H = 540, M = 18, FPS = 60;          // W·H = 화면(캔버스) 크기
  const AW = 1200, AH = 675, SC = W / AW;             // 경기장(전장) 크기: 화면의 1.25배, 0.8배로 줄여 그림 (v26)
  const DIR = 'games/action/mecha/';
  const TEAM_COL = ['#FF6B70', '#5B8CFF'];

  /* ---------- 로봇 표 (밸런스 조정은 여기서) ----------
   * hp 체력 · spd 최고 속도 · r 몸 크기 · pref 컴퓨터가 좋아하는 거리
   * 무기 kind: melee(앞쪽 부채꼴) · spin(둘레 전체) · shot(탄) · mine(지뢰) · dash(돌진) · pull(끌어당기기) · shield(방패)
   *   cone(화염 부채꼴) · leap(로켓 점프) · zone(장판: ice 빙결 / heal 수리 / hole 블랙홀) · chain(연쇄 번개) · cloak(은신) · turret(포탑)
   *   탄 추가 효과: burn 화상 · slow 느림 · root 묶기 · heal 우리 편 회복 · explode 폭발 반지름 · boomerang 되돌아오는 시간
   *   cd 다시 쓰기까지(프레임, 60 = 1초) · en 에너지 · dmg 피해 · 힘 모으기 1단계마다 피해 ×1.5, 에너지 ×1.5 */
  const ROBOTS = [
    { id: 1, name: '볼트', team: '테라 연합', role: '속도형', color: '#FFD23F', hp: 86, spd: 4.1, r: 21, pref: 190,
      desc: '가장 빠른 로봇. 쌍발 블래스터와 유도 미사일로 치고 빠지기!',
      w: [{ name: '전기 단검', tip: '짧은 마비', kind: 'melee', range: 54, arc: 1.6, dmg: 7, stun: 8, cd: 18, en: 4, col: '#7FE3FF' },
          { name: '쌍발 블래스터', tip: '빠른 2연발', kind: 'shot', spd: 9, dmg: 4, count: 2, extra: 1, spread: 0.1, life: 55, rad: 4, cd: 15, en: 6, col: '#FFE45C' },
          { name: '유도 미사일', tip: '상대를 따라감', kind: 'shot', spd: 5.5, dmg: 9, count: 2, extra: 1, spread: 0.7, life: 150, rad: 6, homing: 0.07, cd: 150, en: 28, col: '#FF9A3D' }] },
    { id: 2, name: '타이탄', team: '테라 연합', role: '중장갑', color: '#FF9A3D', hp: 140, spd: 2.8, r: 26, pref: 80,
      desc: '느리지만 단단해요. 해머로 날려 버리고 지뢰를 깔아요.',
      w: [{ name: '해머 강타', tip: '크게 날려 보냄·마비', kind: 'melee', range: 66, arc: 1.8, dmg: 15, knock: 9, stun: 20, cd: 50, en: 10, col: '#FFD23F' },
          { name: '산탄포', tip: '가까이서 5발', kind: 'shot', spd: 8, dmg: 4, count: 5, extra: 2, spread: 0.5, life: 30, rad: 4, cd: 45, en: 12, col: '#FFB27A' },
          { name: '지뢰', tip: '뒤에 설치, 최대 3개', kind: 'mine', dmg: 22, blast: 75, cd: 110, en: 24, col: '#FF5A5F' }] },
    { id: 3, name: '레이븐', team: '테라 연합', role: '저격형', color: '#7FA2FF', hp: 97, spd: 3.3, r: 22, pref: 340,
      desc: '멀리서 레일 캐논 한 방! 힘을 모으면 장애물도 꿰뚫어요.',
      w: [{ name: '전기 충격', tip: '긴 마비', kind: 'melee', range: 48, arc: 2.2, dmg: 5, stun: 32, cd: 60, en: 10, col: '#7FE3FF' },
          { name: '레일 캐논', tip: '아주 빠른 한 방, 힘 모으면 관통', kind: 'shot', spd: 17, dmg: 15, count: 1, life: 60, rad: 6, pierce: true, cd: 50, en: 16, col: '#BFE6FF' },
          { name: '마비탄', tip: '맞으면 1초 넘게 마비', kind: 'shot', spd: 8, dmg: 3, count: 1, life: 90, rad: 8, stun: 70, cd: 160, en: 28, col: '#C792FF' }] },
    { id: 4, name: '스팅어', team: '제노 군단', role: '근접 독', color: '#B36BFF', hp: 100, spd: 4.0, r: 21, pref: 90,
      desc: '외계 곤충 로봇. 독을 묻히고 순간 돌진으로 파고들어요.',
      w: [{ name: '독 발톱', tip: '독(조금씩 피해)', kind: 'melee', range: 52, arc: 1.4, dmg: 6, poison: 120, cd: 20, en: 5, col: '#7DFF8A' },
          { name: '독침 3갈래', tip: '3발 + 독', kind: 'shot', spd: 9, dmg: 4, count: 3, extra: 0, spread: 0.32, life: 45, rad: 4, poison: 60, cd: 30, en: 9, col: '#7DFF8A' },
          { name: '돌진 찌르기', tip: '앞으로 순간 돌진', kind: 'dash', dist: 190, dmg: 14, cd: 140, en: 24, col: '#E3B3FF' }] },
    { id: 5, name: '메두사', team: '제노 군단', role: '범위형', color: '#3DDCC4', hp: 134, spd: 3.2, r: 23, pref: 160,
      desc: '촉수로 둘레를 휩쓸고, 멀리 있는 상대를 끌어당겨요.',
      w: [{ name: '촉수 회오리', tip: '내 둘레 전체 공격', kind: 'spin', range: 72, dmg: 8, knock: 6, cd: 40, en: 10, col: '#3DDCC4' },
          { name: '에너지 구체', tip: '느린 큰 탄, 맞으면 느려짐', kind: 'shot', spd: 5.5, dmg: 13, count: 1, life: 100, rad: 13, slow: 90, cd: 36, en: 11, col: '#FF7EB6' },
          { name: '끌어당기기', tip: '먼 상대를 내 앞으로', kind: 'pull', range: 380, dmg: 6, stun: 25, cd: 160, en: 26, col: '#FF7EB6' }] },
    { id: 6, name: '골렘', team: '제노 군단', role: '탱커', color: '#8FD16B', hp: 132, spd: 2.6, r: 26, pref: 90,
      desc: '바위 갑옷 로봇. 방패로 버티고 상대 에너지를 빨아들여요.',
      w: [{ name: '바위 창', tip: '길고 좁은 찌르기', kind: 'melee', range: 74, arc: 0.9, dmg: 12, knock: 7, cd: 36, en: 8, col: '#C9A15A' },
          { name: '흡수 빔', tip: '상대 에너지를 빼앗음', kind: 'shot', spd: 11, dmg: 5, count: 1, life: 42, rad: 5, drain: 12, cd: 28, en: 6, col: '#8FD16B' },
          { name: '바위 방패', tip: '받는 피해 70% 줄임', kind: 'shield', time: 150, cd: 300, en: 30, col: '#C9A15A' }] },
    /* ----- 7~12: 추가 로봇 (기술은 시중 게임을 참고: 괄호 안) ----- */
    { id: 7, name: '블레이즈', team: '테라 연합', role: '화염형', color: '#FF5A3D', hp: 118, spd: 3.7, r: 23, pref: 110,
      desc: '불꽃을 뿜어 태워요. 로켓 점프로 날아올라 내려찍기!',
      w: [{ name: '화염 방사', tip: '부채꼴 불, 화상', kind: 'cone', range: 105, arc: 0.9, dmg: 3, burn: 90, knock: 1, cd: 14, en: 5, col: '#FF7A3D' },        // 팀 포트리스 2 파이로 화염 방사기
          { name: '네이팜탄', tip: '터지며 주변에 불', kind: 'shot', spd: 6, dmg: 6, count: 1, extra: 1, spread: 0.25, life: 60, rad: 7, explode: 65, burn: 120, cd: 50, en: 14, col: '#FFB347' },   // 터지면 주변에 불
          { name: '로켓 점프', tip: '날아가 내려찍기(공중 무적)', kind: 'leap', dist: 220, dmg: 12, blast: 85, cd: 150, en: 26, col: '#FF5A3D' }] },    // 오버워치 파라 · 솔저 로켓 점프
    { id: 8, name: '프로스트', team: '테라 연합', role: '빙결 제어', color: '#8FD8FF', hp: 100, spd: 3.3, r: 22, pref: 200,
      desc: '얼음으로 느리게 만들고, 빙결 장판으로 꽁꽁 묶어요.',
      w: [{ name: '얼음 칼', tip: '맞으면 느려짐', kind: 'melee', range: 58, arc: 1.5, dmg: 8, slow: 70, cd: 20, en: 5, col: '#BFF0FF' },
          { name: '고드름 연사', tip: '3발, 느려짐', kind: 'shot', spd: 10, dmg: 4, count: 3, extra: 1, spread: 0.18, life: 50, rad: 4, slow: 25, cd: 30, en: 10, col: '#8FD8FF' },
          { name: '빙결 장판', tip: '상대 자리에 던져 얼림', kind: 'zone', zone: 'ice', r: 90, time: 160, throw: 170, freeze: 30, cd: 200, en: 30, col: '#BFF0FF' }] },  // 오버워치 메이 · 리그 오브 레전드 애니비아
    { id: 9, name: '엔젤', team: '테라 연합', role: '지원형', color: '#7DFFC4', hp: 105, spd: 3.6, r: 21, pref: 220,
      desc: '나노탄은 적은 다치고 우리 편은 고쳐요. 수리 구역에 서 있으면 체력 회복!',
      w: [{ name: '전기봉', tip: '짧은 마비', kind: 'melee', range: 52, arc: 1.6, dmg: 6, stun: 14, cd: 22, en: 5, col: '#7DFFC4' },
          { name: '나노탄', tip: '상대는 피해, 우리 편은 회복', kind: 'shot', spd: 10, dmg: 6, count: 1, extra: 1, spread: 0.15, life: 55, rad: 5, heal: 10, cd: 20, en: 8, col: '#B8FFE0' },
          { name: '수리 구역', tip: '서 있으면 체력 회복', kind: 'zone', zone: 'heal', r: 110, time: 200, throw: 0, cd: 300, en: 32, col: '#7DFFC4' }] },  // 오버워치 메르시·루시우 · 롤 소나
    { id: 10, name: '팬텀', team: '제노 군단', role: '암살자', color: '#C77DFF', hp: 108, spd: 4.4, r: 20, pref: 70,
      desc: '모습을 감추고 다가가 첫 공격 2배! 부메랑 칼날은 돌아와요.',
      w: [{ name: '그림자 베기', tip: '빠른 베기', kind: 'melee', range: 58, arc: 1.6, dmg: 11, cd: 18, en: 5, col: '#E3B3FF' },
          { name: '부메랑 칼날', tip: '돌아오며 한 번 더', kind: 'shot', spd: 8, dmg: 6, count: 1, extra: 1, spread: 0.3, life: 90, rad: 7, boomerang: 28, cd: 40, en: 10, col: '#C77DFF' },   // 젤다 부메랑
          { name: '그림자 은신', tip: '3초 투명, 첫 공격 2배', kind: 'cloak', time: 180, cd: 280, en: 28, col: '#C77DFF' }] },   // 롤 이블린·트위치 · 스타크래프트 클로킹
    { id: 11, name: '볼텍스', team: '제노 군단', role: '중력 제어', color: '#6B5BFF', hp: 105, spd: 3.3, r: 23, pref: 230,
      desc: '번개가 상대끼리 옮겨 다니고, 블랙홀로 한곳에 빨아들여요.',
      w: [{ name: '중력 펀치', tip: '아주 멀리 날려 보냄', kind: 'melee', range: 60, arc: 1.4, dmg: 9, knock: 13, cd: 34, en: 7, col: '#9A8CFF' },
          { name: '연쇄 번개', tip: '반드시 맞음, 옆 상대로 튐', kind: 'chain', range: 280, jump: 120, dmg: 8, hops: 1, stun: 4, cd: 46, en: 14, col: '#9AD0FF' },   // 디아블로 연쇄 번개
          { name: '블랙홀', tip: '가운데로 빨아들임', kind: 'zone', zone: 'hole', r: 140, time: 120, throw: 200, cd: 280, en: 34, col: '#6B5BFF' }] },     // 오버워치 자리야 중력자탄
    { id: 12, name: '스파이더', team: '제노 군단', role: '설치형', color: '#C9D63A', hp: 102, spd: 3.1, r: 24, pref: 230,
      desc: '거미줄로 발을 묶고, 자동 포탑을 세워 함께 싸워요.',
      w: [{ name: '다리 찌르기', tip: '단단한 찌르기', kind: 'melee', range: 62, arc: 1.2, dmg: 10, knock: 5, cd: 28, en: 6, col: '#E6F07A' },
          { name: '거미줄탄', tip: '1초 동안 발이 묶임 (풀린 뒤 0.8초는 다시 안 묶임)', kind: 'shot', spd: 8, dmg: 6, count: 1, extra: 1, spread: 0.2, life: 60, rad: 6, root: 60, cd: 40, en: 10, col: '#F2F2F2' },
          { name: '포탑 설치', tip: '8초 동안 자동 사격', kind: 'turret', time: 480, rate: 28, dmg: 3, range: 330, hp: 30, cd: 300, en: 30, col: '#C9D63A' }] }     // 팀 포트리스 2 엔지니어 · 오버워치 토르비욘
  ];
  // v443 스킬 3개씩 (skills.js) → 무기 칸 4·5·6
  const SK = window.GoMechaSkills, NW = SK ? 6 : 3;
  if (SK) ROBOTS.forEach(rb => { rb.w = rb.w.concat(SK.LIST[rb.id]); });
  const WI = [0, 1, 2, 3, 4, 5].slice(0, NW), KEYN = ['J', 'K', 'L', 'U', 'I', 'O'];
  const ZK = ['ice', 'heal', 'hole'].concat(SK ? SK.ZK : []);
  const HP_MUL = 3.1;   // 체력 배율: 표의 hp × 이 값이 실제 체력. v443 스킬이 생겨 피해가 늘어서 1.8 → 3.1 (한 판 평균 약 30초, 필살기를 한두 번 쓸 수 있게)
  const ROOT_IMM = 48;  // v32: 거미줄(묶기)이 풀린 뒤 다시 묶이지 않는 시간(프레임, 60 = 1초). 학생 의견 "스파이더 무한 속박" 반영
  const ROCKS = [[375, 188, 38], [825, 488, 38], [600, 338, 30], [238, 512, 26], [962, 162, 26]];   // 경기장 바위 (x, y, 반지름)
  // v207 선생님 11/24 '장애물 통과': 돌진·끌어당기기가 한 번에 순간이동해서 바위를 뚫고 지나가던 것 → 6점씩 가 보며 바위 앞에서 멈춤
  const inRock = (x, y, r) => ROCKS.some(([rx, ry, rr]) => Math.hypot(x - rx, y - ry) < rr + r);
  function sweepTo(f, tx, ty) {
    const sx = f.x, sy = f.y, L = Math.hypot(tx - sx, ty - sy), n = Math.max(1, Math.ceil(L / 6));
    for (let i = 1; i <= n; i++) { const x = sx + (tx - sx) * i / n, y = sy + (ty - sy) * i / n; if (inRock(x, y, f.rb.r) && !inRock(f.x, f.y, f.rb.r)) break; f.x = x; f.y = y; }
  }
  const LV = { easy: { think: 22, err: 0.35, dodge: 0.08, skill: 0.1, charge: 0.1, aggro: 0.55 }, normal: { think: 12, err: 0.14, dodge: 0.35, skill: 0.35, charge: 0.35, aggro: 0.8 }, hard: { think: 6, err: 0.04, dodge: 0.7, skill: 0.7, charge: 0.6, aggro: 1 } };
  const cfg = () => window.GoSettings.get('mecha') || {};
  const img = name => S.image(DIR + 'img/' + name);
  const failed = im => !!im && im.complete && !im.naturalWidth;   // 받기 실패(파일 없음 등)
  // v50: 로봇 그림(카드·5방향)을 처음에 한꺼번에 받아 둠 → 고르기·스킬 중 도트 로봇이 끼어들지 않게
  let preloaded = false;
  function preload() {
    if (preloaded) return; preloaded = true;
    img('arena2.jpg');
    ROBOTS.forEach(rb => ['card', 's', 'fr', 'r', 'br', 'b'].forEach(v => img('m' + rb.id + '_' + v + '.png')));
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* ---------- v441 3D 화면 (mecha3d.js) : 이 게임을 처음 열 때만 받음. 안 되면 예전 2D 그대로 ---------- */
  let g3P = null, plays = Math.floor(Math.random() * 3);
  function load3d(theme) {
    return g3P || (g3P = new Promise(ok => { if (window.GoMecha3D) return ok(); const sc = document.createElement('script'); sc.src = DIR + 'mecha3d.js?v=443'; sc.onload = sc.onerror = ok; document.head.appendChild(sc); }).then(() => window.GoMecha3D && window.GoMecha3D.load(theme)).catch(() => {}));
  }
  const G3 = () => window.GoMecha3D, on3 = () => !!(window.GoMecha3D && window.GoMecha3D.ready());
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  /* ---------- 그림 ---------- */
  // 그림이 없을 때: 코드로 그린 도트 로봇 (위에서 본 모습, 오른쪽을 봄)
  const spr = {};
  function fallbackSprite(rb) {
    if (spr[rb.id]) return spr[rb.id];
    const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d');
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const dark = '#1D2340', base = rb.color, alien = rb.team === '제노 군단';
    px(5, 5, 14, 14, dark); px(6, 6, 12, 12, base);                       // 몸통
    px(6, 2, 8, 4, dark); px(7, 3, 6, 2, base); px(6, 18, 8, 4, dark); px(7, 19, 6, 2, base);   // 어깨
    if (alien) { px(17, 4, 6, 3, dark); px(17, 17, 6, 3, dark); px(18, 5, 5, 1, base); px(18, 18, 5, 1, base); }   // 발톱
    else { px(14, 3, 9, 3, dark); px(14, 18, 9, 3, dark); px(15, 4, 8, 1, '#D9DEF2'); px(15, 19, 8, 1, '#D9DEF2'); }  // 총
    px(12, 10, 5, 4, dark); px(13, 11, 3, 2, alien ? '#7DFF8A' : '#7FE3FF');  // 눈
    px(7, 7, 3, 2, 'rgba(255,255,255,.5)');
    return (spr[rb.id] = c);
  }
  function drawArena(ctx, bg) {
    if (S.ready(bg)) { ctx.imageSmoothingEnabled = true; ctx.drawImage(bg, 0, 0, W, H); ctx.imageSmoothingEnabled = false; ctx.fillStyle = 'rgba(8,10,28,.22)'; ctx.fillRect(0, 0, W, H); }   // v207 네온 우주 경기장 (Gemini)
    else {
      ctx.fillStyle = '#0B0E24'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(91,140,255,.12)'; for (let x = 0; x < W; x += 48) ctx.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 48) ctx.fillRect(0, y, W, 1);
      ctx.fillStyle = '#FFFFFF'; for (let i = 0; i < 70; i++) { const x = (i * 137) % W, y = (i * 251) % H; ctx.fillRect(x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
    }
    ctx.save(); ctx.scale(SC, SC);
    ctx.strokeStyle = 'rgba(127,162,255,.55)'; ctx.lineWidth = 3; ctx.strokeRect(M - 4, M - 4, AW - 2 * M + 8, AH - 2 * M + 8);
    ROCKS.forEach(([x, y, r]) => {
      ctx.fillStyle = '#2A2442'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4A4170'; ctx.beginPath(); ctx.arc(x - r * 0.15, y - r * 0.15, r * 0.82, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6A5F96'; ctx.fillRect(x - r * 0.45, y - r * 0.4, r * 0.3, r * 0.2); ctx.fillRect(x + r * 0.1, y + r * 0.1, r * 0.22, r * 0.16);
    });
    ctx.restore();
  }
  /* 경기 중 로봇: 8방향 (v39, Meshy 로 방향별 그림을 새로 만듦)
   *  그림 5장: m?_s(정면 ↓) · m?_fr(앞 대각 ↘) · m?_r(옆 →) · m?_br(뒤 대각 ↗) · m?_b(뒷모습 ↑)
   *  ↙ · ← · ↖ 은 ↘ · → · ↗ 를 좌우로 뒤집어 씀
   *  입체감: 발밑 그림자 · 걸을 때 위아래로 흔들림 · 빠르게 움직이면 가는 쪽으로 살짝 기울임 */
  const FOOT = 1.2, HEAD = 3.3;   // 발 위치(가운데보다 아래) · 머리 위 글자 위치 (반지름의 몇 배)
  const VIEW = [['r', 1], ['fr', 1], ['s', 1], ['fr', -1], ['r', -1], ['br', -1], ['b', 1], ['br', 1]];
  // 방향 0~7 (0 →, 1 ↘, 2 ↓, 3 ↙, 4 ←, 5 ↖, 6 ↑, 7 ↗). 경계에서 깜빡이지 않게 조금 버팀
  function faceOf(ang, prev) {
    const step = Math.PI / 4, d = ((Math.round(ang / step) % 8) + 8) % 8;
    if (prev != null && Math.abs(angDiff(ang, prev * step)) < step / 2 + 0.15) return prev;
    return d;
  }
  function drawRobot(ctx, rb, x, y, ang, scale, alpha, f) {
    const size = rb.r * 2.9 * (scale || 1), d = faceOf(ang, f ? f.face : null);
    if (f) f.face = d;
    const [v, flip] = VIEW[d];
    // v50: 이 방향 그림이 아직 안 왔으면 이미 받은 다른 방향 그림을 대신 씀 (예전 도트 로봇이 잠깐 보이던 문제)
    let pic = img('m' + rb.id + '_' + v + '.png');
    if (!S.ready(pic)) pic = ['s', 'fr', 'r', 'br', 'b'].map(k => img('m' + rb.id + '_' + k + '.png')).find(S.ready) || pic;
    ctx.save(); ctx.translate(x, y); if (alpha != null) ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false;
    if (S.ready(pic)) {
      const h = size * 1.6, w = pic.naturalWidth * h / pic.naturalHeight, foot = rb.r * FOOT;
      const spd = f ? Math.hypot(f.vx || 0, f.vy || 0) : 0, t = performance.now() / 1000;
      const bob = spd > 0.4 ? Math.abs(Math.sin(t * 9 + (rb.id || 0))) * Math.min(4, spd) : Math.sin(t * 2.2 + (rb.id || 0)) * 1.2;
      // 발밑 그림자 (바닥에 서 있는 느낌)
      ctx.save(); ctx.globalAlpha = (alpha == null ? 1 : alpha) * 0.45; ctx.fillStyle = '#05060F';
      ctx.beginPath(); ctx.ellipse(0, foot, Math.min(w * 0.42, rb.r * 1.5), rb.r * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.translate(0, foot - bob);
      if (f && spd > 1.5) ctx.rotate(Math.max(-0.12, Math.min(0.12, (f.vx || 0) * 0.02)));   // 빠르게 가면 살짝 기울임
      if (flip < 0) ctx.scale(-1, 1);
      ctx.drawImage(pic, -w / 2, -h, w, h);
    } else if (failed(pic)) { ctx.rotate(ang); ctx.drawImage(fallbackSprite(rb), -size / 2, -size / 2, size, size); }   // 그림 파일을 못 받았을 때만 도트
    // 아직 받는 중이면 아무것도 그리지 않음 (곧 그림이 옴)
    ctx.restore();
  }
  function drawCard(ctx, rb, x, y, w, h) {
    const card = img('m' + rb.id + '_card.png');
    if (S.ready(card)) { const k = Math.min(w / card.naturalWidth, h / card.naturalHeight); ctx.imageSmoothingEnabled = false; ctx.drawImage(card, x + (w - card.naturalWidth * k) / 2, y + (h - card.naturalHeight * k) / 2, card.naturalWidth * k, card.naturalHeight * k); }
    else if (failed(card)) drawRobot(ctx, rb, x + w / 2, y + h / 2, -Math.PI / 2, Math.min(w, h) / (rb.r * 3.2));
  }

  window.GoGames.mecha = {
    id: 'mecha', size: [W, H], ROBOTS,
    thumb(ctx, w, h) {
      const bg = img('arena2.jpg');
      const paint = () => {
        ctx.save(); ctx.clearRect(0, 0, w, h); ctx.scale(w / W, h / H); drawArena(ctx, bg);
        drawCard(ctx, ROBOTS[0], 150, 90, 300, 380); drawCard(ctx, ROBOTS[3], 510, 90, 300, 380);
        S.text(ctx, 'VS', W / 2, H / 2, 64, '#FFD23F');
        ctx.restore();
      };
      paint(); S.onImages(paint);
    },
    create(canvas, hooks) {
      preload();
      const ctx = window.GoPixel.setup(canvas, W, H), clock = window.GoPixel.clock();
      const bg = img('arena2.jpg');
      let mode = 'ai', level = 'normal', phase = 'idle', raf = 0, last = 0, tickAcc = 0, frames = 0, timeLeft = 120, n = 2;
      let P = [], B = [], MINES = [], ZONES = [], TUR = [], fx = [], pick = 0, cur = 0, lastTap = -1, banner = null, intro = 0, slow = 0, shake = 0, net = null;
      let themeNo = 1 + plays % 3, last3 = 0, dt3 = 0, fpsT = 0, fpsA = []; load3d(themeNo);
      const online = () => mode === 'online';
      const isHost = () => !online() || (net && net.host);

      /* ---------- 조작 ---------- */
      const KEYS = {
        KeyA: 'me.left', KeyD: 'me.right', KeyW: 'me.up', KeyS: 'me.down', ArrowLeft: 'me.left', ArrowRight: 'me.right', ArrowUp: 'me.up', ArrowDown: 'me.down',
        ShiftLeft: 'me.boost', ShiftRight: 'me.boost', Space: 'me.boost',
        KeyJ: 'me.w1', KeyK: 'me.w2', KeyL: 'me.w3', KeyZ: 'me.w1', KeyX: 'me.w2', KeyC: 'me.w3', KeyP: 'pause', Escape: 'pause', KeyV: 'v3d', Digit1: 'me.w1', Digit2: 'me.w2', Digit3: 'me.w3', Numpad1: 'me.w1', Numpad2: 'me.w2', Numpad3: 'me.w3',
        KeyU: 'me.w4', KeyI: 'me.w5', KeyO: 'me.w6', KeyQ: 'me.w4', KeyE: 'me.w5', KeyR: 'me.w6', Digit4: 'me.w4', Digit5: 'me.w5', Digit6: 'me.w6', Numpad4: 'me.w4', Numpad5: 'me.w5', Numpad6: 'me.w6',   // v443 스킬
        Digit7: 'pick7', Digit8: 'pick8', Digit9: 'pick9', Digit0: 'pick10', Minus: 'pick11', Equal: 'pick12',
        Enter: 'pickOk', NumpadEnter: 'pickOk'
      };
      const COLS = () => (on3() ? 3 : 4);
      let code = ''; const onCode = e => { code = e.code || ''; }; window.addEventListener('keydown', onCode, true);   // 고르기 화면에서는 숫자 키만 로봇 번호로 씀 (글자 키를 눌러 잘못 고르지 않게)
      const input = S.keys(KEYS, a => onKey(a));
      const touch = S.touchDevice() ? S.pad(canvas, W, H, [
        { id: 'me.left', label: '◀', x: 70, y: 450, r: 50, font: 28 }, { id: 'me.right', label: '▶', x: 200, y: 450, r: 50, font: 28 },
        { id: 'me.up', label: '▲', x: 135, y: 380, r: 44, font: 26 }, { id: 'me.down', label: '▼', x: 135, y: 505, r: 34, font: 22 },
        // v443 오른쪽: 아래 줄 = 부스터·무기 3개, 윗줄 = 스킬 3개
        { id: 'me.boost', label: '부스터', x: W - 320, y: 488, r: 38, font: 15 }, { id: 'me.w1', label: '1', x: W - 232, y: 488, r: 41, font: 22 }, { id: 'me.w2', label: '2', x: W - 140, y: 488, r: 41, font: 22 }, { id: 'me.w3', label: '3', x: W - 48, y: 488, r: 41, font: 22 },
        { id: 'me.w4', label: '4', x: W - 232, y: 392, r: 43, font: 22 }, { id: 'me.w5', label: '5', x: W - 140, y: 392, r: 43, font: 22 }, { id: 'me.w6', label: '6', x: W - 48, y: 386, r: 45, font: 24 }
      ], input, a => onKey(a, true)) : null;
      // 고르기 화면: 4칸 × 3줄 카드
      const pickRects = () => on3() ? ROBOTS.map((rb, i) => ({ rb, i, x: 16 + (i % 3) * 178, y: 70 + Math.floor(i / 3) * 114, w: 170, h: 107 })) : ROBOTS.map((rb, i) => ({ rb, i, x: 45 + (i % 4) * 220, y: 112 + Math.floor(i / 4) * 128, w: 210, h: 120 }));
      const pickAt = e => {
        const b = canvas.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width, y = (e.clientY - b.top) * H / b.height;
        return pickRects().find(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      };
      const onDown = e => {
        if (phase === 'paused') { phase = 'fight'; hooks.onButtons(pauseBtn()); return; }   // 일시정지 중 화면을 누르면 계속
        if (phase !== 'pick') return; const r = pickAt(e); if (!r) return;
        if (e.pointerType === 'mouse' || r.i === lastTap) { cur = r.i; lastTap = -1; choose(r.rb.id); } else { cur = r.i; lastTap = r.i; render(); }   // 휴대폰: 처음 누른 카드는 설명만
      };
      const onHover = e => { if (phase !== 'pick') return; const r = pickAt(e); if (r && r.i !== cur) { cur = r.i; render(); } };
      canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onHover);

      const pauseBtn = () => (online() ? [] : [{ id: 'pause', label: '일시정지 / 계속' }]);
      function togglePause() {
        if (online()) return;
        if (phase === 'fight') phase = 'paused'; else if (phase === 'paused') phase = 'fight'; else return;
        P.forEach(f => { f.ai.hold = {}; });
        render();
      }
      const onVis = () => { if (document.hidden && phase === 'fight') togglePause(); };   // 다른 탭을 보면 자동 일시정지 (AI 대전)
      document.addEventListener('visibilitychange', onVis);
      function onKey(a, fromPad) {
        if (a === 'pause') return togglePause();
        if (a === 'v3d') { const g = G3(); if (g && (g.state === 'ok' || g.state === 'slow')) { const v = g.toggle(); fpsA = []; fpsT = 0; if (phase === 'fight') say(v ? '3D 화면 켬' : '예전 2D 화면', '#FFE48A'); render(); } return; }   // v441
        if (phase !== 'pick' || fromPad) return;   // 휴대폰은 카드를 직접 눌러 고름 (화면 버튼과 겹쳐 잘못 고르지 않게)
        const v = (/^me\.w\d$/.test(a) ? (/^(Digit|Numpad)/.test(code) ? +a.slice(4) : 0) : 0) || (/^pick\d+$/.test(a) ? +a.slice(4) : 0);
        if (v) { cur = v - 1; return choose(v); }
        const N = ROBOTS.length;
        if (a === 'me.left') cur = (cur + N - 1) % N;
        else if (a === 'me.right') cur = (cur + 1) % N;
        else if (a === 'me.up') cur = (cur + N - COLS()) % N;
        else if (a === 'me.down') cur = (cur + COLS()) % N;
        else if (a === 'pickOk' || a === 'me.boost') return choose(cur + 1);
        render();
      }

      /* ---------- 로봇 ---------- */
      const homeOf = slot => (n === 4 ? [[140, 215], [140, 460], [AW - 140, 215], [AW - 140, 460]][slot] : [[160, AH / 2], [AW - 160, AH / 2]][slot]);
      function robot(slot, name, human, mine) {
        const team = S.teamOf(slot, n), [x, y] = homeOf(slot);
        return { i: slot, name, human, mine: !!mine, remote: null, team, rid: 0, rb: null, x, y, vx: 0, vy: 0, ang: team === 0 ? 0 : Math.PI,
          hp: 100, maxHp: 100, en: 100, cd: [0, 0, 0, 0, 0, 0], chg: [-1, -1, -1, -1, -1, -1], prevW: [false, false, false, false, false, false], prevBoost: false, boostCd: 0,
          stun: 0, poison: 0, slowT: 0, shield: 0, burn: 0, rootT: 0, rootImm: 0, cloak: 0, leap: null, dead: false, hitFlash: 0, guard: 0, reflect: 0, haste: 0, ghost: 0, chan: 0, orb: null, drone: null, trail: null, beam: null, regen: null, ai: { t: 0, hold: {}, strafe: 1, chargeFor: [0, 0, 0, 0, 0, 0], wx: 0, wy: 0 } };
      }
      function setRobot(f, rid) { const rb = ROBOTS[rid - 1] || ROBOTS[0]; f.rid = rb.id; f.rb = rb; f.hp = f.maxHp = Math.round(rb.hp * HP_MUL); f.cd = WI.map(k => (rb.w[k].ult ? Math.round(rb.w[k].cd * 0.4) : k > 2 ? 60 : 0)); }   // 필살기는 시작하고 조금 뒤부터
      const alive = () => P.filter(f => !f.dead);
      const enemiesOf = f => P.filter(e => e.team !== f.team && !e.dead);
      const seen = t => !(t.cloak > 0);   // 은신 중이면 상대가 자동 조준할 수 없음
      const nearestTo = (x, y, team, maxD) => P.filter(e => e.team !== team && !e.dead && seen(e) && (!maxD || Math.hypot(e.x - x, e.y - y) <= maxD)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      const nearest = f => nearestTo(f.x, f.y, f.team);
      const rangeOf = w => (w.boomerang ? w.spd * w.boomerang * 1.1 : w.spd ? w.spd * w.life * 0.9 : w.range || 60);
      const ctl = (f, k) => (f.remote ? !!f.remote[k] : f.human ? !!input.down['me.' + k] : !!f.ai.hold[k]);
      const teamName = t => P.filter(f => f.team === t).map(f => f.name).join('·');
      const myTeam = () => { const me = P.find(f => f.mine); return me ? me.team : 0; };
      const teamPct = t => { const fs = P.filter(f => f.team === t); return fs.length ? Math.round(fs.reduce((s, f) => s + Math.max(0, f.hp) / f.maxHp, 0) / fs.length * 100) : 0; };

      /* ---------- 효과 ---------- */
      function skOff(e) { fx.forEach(p => { if (p.kind === 'sk' && p.i === e.i && p.v === e.v) { p.off = true; p.life = Math.min(p.life, 2); } }); }   // 힘을 모으다 마비되면 효과를 끔
      function addFx(e) { if (e.kind === 'skoff') skOff(e); fx.push(e); if (net && net.host && e.kind !== 'dot') net.fx.push(e); }
      function burst(x, y, color, cnt) {
        for (let k = 0; k < cnt; k++) fx.push({ kind: 'dot', x, y, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7, life: 24, color });
        if (net && net.host) net.fx.push({ kind: 'burst', x, y, color, n: cnt });
      }
      function say(text, color) { banner = { text, color, t: 70 }; }

      /* ---------- 피해 ---------- */
      function hurt(t, dmg, from, o) {
        if (t.dead || dmg <= 0 || t.leap || t.ghost > 0) return;   // 로켓 점프로 하늘에 있는 동안은 맞지 않음
        o = o || {};
        if (t.shield > 0) dmg *= 0.3;
        if (t.guard > 0) { dmg *= 0.45; if (o.knock) o = Object.assign({}, o, { knock: o.knock * 0.3 }); }
        if (t.reflect > 0 && from && from !== t && !o.dot && !o.refl) hurt(from, dmg * 0.35, t, { refl: true });   // v443 수정 갑옷: 일부를 돌려줌
        dmg = Math.max(1, Math.round(dmg));
        t.hp -= dmg; if (!o.dot) t.hitFlash = 8;
        t.taken = (t.taken || 0) + dmg; if (from && from !== t) from.dealt = (from.dealt || 0) + dmg;
        if (t.cloak > 0) { t.cloak = 0; addFx({ kind: 'ring', x: t.x, y: t.y, r: t.rb.r, color: '#C77DFF', life: 14 }); }   // 맞으면 은신이 풀림
        if (o.stun) t.stun = Math.max(t.stun, o.stun);
        if (o.poison) { t.poison = Math.max(t.poison, o.poison); t.poisonBy = from; }
        if (o.slow) t.slowT = Math.max(t.slowT, o.slow);
        if (o.burn) { t.burn = Math.max(t.burn, o.burn); t.burnBy = from; }
        if (o.root && !(t.rootT > 0) && !(t.rootImm > 0)) t.rootT = o.root;   // v32: 묶여 있는 동안 다시 맞아도 시간이 늘지 않고, 풀린 뒤 ROOT_IMM 동안은 다시 안 묶임 (거미줄 무한 속박 막기)
        if (o.drain) { t.en = Math.max(0, t.en - o.drain); if (from) from.en = Math.min(100, from.en + o.drain / 2); }
        if (o.knock && from) { const a = Math.atan2(t.y - from.y, t.x - from.x); t.vx += Math.cos(a) * o.knock; t.vy += Math.sin(a) * o.knock; }
        if (!o.dot) addFx({ kind: 'flash', x: t.x + (Math.random() - 0.5) * t.rb.r, y: t.y + (Math.random() - 0.5) * t.rb.r, r: 20 + Math.min(30, dmg * 1.5), color: o.poison ? '#7DFF8A' : '#FFE48A', life: 8 });
        if (!o.dot) addFx({ kind: 'txt', x: t.x, y: t.y - t.rb.r * HEAD - 12, text: '-' + dmg, color: o.poison ? '#7DFF8A' : o.fire ? '#FF9A3D' : dmg >= 12 ? '#FF5A5F' : '#FFE48A', life: 34 });
        if (dmg >= 12) shake = Math.max(shake, 8);
        if (t.hp <= 0) {
          t.hp = 0; t.dead = true; t.vx = t.vy = 0;
          burst(t.x, t.y, '#FF9A3D', 26); burst(t.x, t.y, '#FFD23F', 14); shake = 14; addFx({ kind: 'boom', x: t.x, y: t.y, r: 90, color: '#FF7A2F', life: 30, seed: (Math.random() * 1e6) | 1 });
          say(t.name + ' 격파!', TEAM_COL[1 - t.team]);
        }
      }

      function heal(t, amt) {
        if (t.dead || t.hp >= t.maxHp) return;
        const v = Math.min(t.maxHp - t.hp, amt); t.hp += v;
        if (v >= 3) addFx({ kind: 'txt', x: t.x, y: t.y - t.rb.r * HEAD - 12, text: '+' + Math.round(v), color: '#7DFFC4', life: 30 });
      }
      // 폭발: 반지름 안의 상대 모두에게 피해
      function explodeAt(x, y, rad, dmg, team, from, o) {
        addFx({ kind: 'boom', x, y, r: rad, color: (o && o.color) || '#FF9A3D', life: 24, seed: (Math.random() * 1e6) | 1 }); burst(x, y, '#FF9A3D', 12); shake = Math.max(shake, 7);
        P.forEach(t => { if (!t.dead && t.team !== team && Math.hypot(t.x - x, t.y - y) < rad + t.rb.r) hurt(t, dmg, from, Object.assign({ knock: 6 }, o)); });
      }
      // 장판·포탑을 던질 자리: 상대가 가까우면 그 자리, 멀면 조준 방향으로 최대 거리만큼
      function throwPos(f, tg, maxD) {
        let x = f.x, y = f.y;
        if (maxD > 0) { if (tg && dist(f, tg) <= maxD) { x = tg.x; y = tg.y; } else { x += Math.cos(f.ang) * maxD; y += Math.sin(f.ang) * maxD; } }
        return [clamp(x, M + 20, AW - M - 20), clamp(y, M + 20, AH - M - 20)];
      }

      /* ---------- 무기 쏘기 ---------- */
      function fire(f, wi, lv) {
        const w = f.rb.w[wi]; if (wi > 2) lv = 0; if (!w || f.beam || f.ghost > 0) return; const cost = Math.round(w.en * (1 + 0.5 * lv));
        let mul = 1 + 0.5 * lv;
        if (f.cd[wi] > 0 || f.dead || f.stun > 0) return;
        if (f.en < cost) { if (f.mine || (net && net.host && f.remote)) addFx({ kind: 'txt', x: f.x, y: f.y - f.rb.r * HEAD - 26, text: '에너지 부족', color: '#FFE45C', life: 30 }); return; }
        f.en -= cost; f.cd[wi] = w.cd;
        // 은신 중 첫 공격은 피해 2배, 공격하면 모습이 드러남
        if (f.cloak > 0 && w.kind !== 'cloak') { f.cloak = 0; mul *= 2; addFx({ kind: 'txt', x: f.x, y: f.y - f.rb.r * HEAD - 26, text: '기습 ×2!', color: '#E3B3FF', life: 34 }); }
        if (w.kind === 'skill') { if (w.ult) addFx({ kind: 'cut', x: f.x, y: f.y, i: f.i, k: wi, life: 72 }); else if (f.mine) say(w.name + '!', w.col); return skill.cast(f, w, mul); }
        const tg = nearest(f), a = f.ang;
        if (w.kind === 'melee' || w.kind === 'spin' || w.kind === 'cone') {
          const range = w.range * (1 + 0.15 * lv), arc = w.arc * (w.kind === 'cone' ? 1 + 0.2 * lv : 1);
          addFx({ kind: w.kind === 'cone' ? 'fan' : 'arc', x: f.x, y: f.y, a, arc: w.kind === 'spin' ? Math.PI * 2 : arc, r: range, color: w.col, life: 12 });
          enemiesOf(f).forEach(t => {
            const d = dist(f, t); if (d > range + t.rb.r) return;
            if (w.kind !== 'spin' && Math.abs(angDiff(Math.atan2(t.y - f.y, t.x - f.x), a)) > arc / 2 + 0.25) return;
            hurt(t, w.dmg * mul, f, { stun: w.stun, poison: w.poison, slow: w.slow, burn: w.burn, knock: (w.knock || 3) * (1 + 0.3 * lv) });
          });
        } else if (w.kind === 'shot') {
          const cnt = w.count + (w.extra || 0) * lv;
          addFx({ kind: 'flash', x: f.x + Math.cos(a) * (f.rb.r + 6), y: f.y + Math.sin(a) * (f.rb.r + 6), r: 16 + w.rad * 2 * (1 + 0.3 * lv), color: w.col, life: 7 });
          for (let k = 0; k < cnt; k++) {
            const off = cnt > 1 ? (k / (cnt - 1) - 0.5) * w.spread * (1 + 0.2 * lv) : 0, aa = a + off;
            B.push({ x: f.x + Math.cos(aa) * f.rb.r, y: f.y + Math.sin(aa) * f.rb.r, vx: Math.cos(aa) * w.spd, vy: Math.sin(aa) * w.spd, team: f.team, from: f.i, dmg: w.dmg * mul,
              r: w.rad * (1 + 0.25 * lv), life: w.life, col: w.col, homing: w.homing || 0, pierce: (!!w.pierce && lv >= 1) || !!w.boomerang, rock: !(w.pierce && lv >= 2) && !w.boomerang,
              stun: w.stun || 0, poison: w.poison || 0, slow: w.slow || 0, drain: (w.drain || 0) * mul, burn: w.burn || 0, root: w.root ? w.root + 20 * lv : 0,
              heal: (w.heal || 0) * mul, explode: w.explode ? w.explode * (1 + 0.2 * lv) : 0, boomerang: w.boomerang || 0, age: 0, back: false, hit: [] });
          }
        } else if (w.kind === 'mine') {
          const mine = MINES.filter(m => m.from === f.i); if (mine.length >= 3) MINES.splice(MINES.indexOf(mine[0]), 1);
          MINES.push({ x: f.x - Math.cos(a) * (f.rb.r + 10), y: f.y - Math.sin(a) * (f.rb.r + 10), team: f.team, from: f.i, dmg: w.dmg * mul, blast: w.blast * (1 + 0.2 * lv), arm: 30, life: 60 * 12 });
        } else if (w.kind === 'dash') {
          const len = w.dist + 60 * lv, sx = f.x, sy = f.y;
          sweepTo(f, clamp(f.x + Math.cos(a) * len, M + f.rb.r, AW - M - f.rb.r), clamp(f.y + Math.sin(a) * len, M + f.rb.r, AH - M - f.rb.r));   // v207 바위에 막히면 그 앞에서 멈춤
          addFx({ kind: 'line', x: sx, y: sy, x2: f.x, y2: f.y, color: w.col, life: 14 });
          enemiesOf(f).forEach(t => { if (segDist(sx, sy, f.x, f.y, t.x, t.y) < t.rb.r + f.rb.r) hurt(t, w.dmg * mul, f, { knock: 6, poison: 60 }); });
        } else if (w.kind === 'pull') {
          if (tg && !tg.leap && dist(f, tg) <= w.range * (1 + 0.2 * lv)) {
            const ang = Math.atan2(f.y - tg.y, f.x - tg.x), d = dist(f, tg) - f.rb.r - tg.rb.r - 20;
            addFx({ kind: 'line', x: f.x, y: f.y, x2: tg.x, y2: tg.y, color: w.col, life: 18 });
            sweepTo(tg, tg.x + Math.cos(ang) * d * 0.8, tg.y + Math.sin(ang) * d * 0.8); tg.vx = tg.vy = 0;   // v207 바위 너머로 끌려오지 않게
            hurt(tg, w.dmg * mul, f, { stun: w.stun + 10 * lv });
          } else addFx({ kind: 'txt', x: f.x, y: f.y - f.rb.r * HEAD - 26, text: '너무 멀어요', color: '#FFE45C', life: 30 });
        } else if (w.kind === 'shield') {
          f.shield = w.time + 60 * lv;
        } else if (w.kind === 'leap') {
          // 로켓 점프: 0.33초 동안 날아올라(무적) 내려앉으며 폭발
          const len = Math.min(w.dist + 50 * lv, tg ? Math.max(40, dist(f, tg)) : w.dist + 50 * lv);
          f.leap = { sx: f.x, sy: f.y, tx: clamp(f.x + Math.cos(a) * len, M + f.rb.r, AW - M - f.rb.r), ty: clamp(f.y + Math.sin(a) * len, M + f.rb.r, AH - M - f.rb.r), t: 0, T: 20, dmg: w.dmg * mul, blast: w.blast * (1 + 0.15 * lv), col: w.col };
          f.vx = f.vy = 0; burst(f.x, f.y, '#FFB347', 10); addFx({ kind: 'boom', x: f.x, y: f.y, r: 40, color: '#FFB347', life: 16, seed: 7 });
        } else if (w.kind === 'zone') {
          const [x, y] = throwPos(f, tg, w.throw ? w.throw * (1 + 0.2 * lv) : 0);
          ZONES = ZONES.filter(z => !(z.from === f.i && z.kind === w.zone));   // 같은 장판은 하나만
          const z = { x, y, r: w.r * (1 + 0.15 * lv), kind: w.zone, team: f.team, from: f.i, life: w.time + 60 * lv, mul };
          ZONES.push(z);
          addFx({ kind: 'ring', x, y, r: z.r * 0.6, color: w.col, life: 16 });
          if (w.freeze) P.forEach(t => { if (!t.dead && t.team !== f.team && Math.hypot(t.x - x, t.y - y) < z.r + t.rb.r * 0.5) { hurt(t, 4 * mul, f, { stun: w.freeze + 15 * lv }); addFx({ kind: 'txt', x: t.x, y: t.y - t.rb.r * HEAD - 28, text: '빙결!', color: '#BFF0FF', life: 34 }); } });
        } else if (w.kind === 'chain') {
          // 연쇄 번개: 가까운 상대 → 그 옆 상대로 옮겨 감 (옮길수록 약해짐)
          const hits = []; let from = f;
          for (let h = 0; h <= w.hops + lv; h++) {
            const nx = P.filter(t => !t.dead && t.team !== f.team && seen(t) && !hits.includes(t) && dist(from, t) <= (h === 0 ? w.range * (1 + 0.15 * lv) : w.jump)).sort((p, q) => dist(from, p) - dist(from, q))[0];
            if (!nx) break;
            addFx({ kind: 'bolt', x: from.x, y: from.y, x2: nx.x, y2: nx.y, color: w.col, life: 14 });
            hurt(nx, w.dmg * mul * Math.pow(0.75, h), f, { stun: w.stun });
            hits.push(nx); from = nx;
          }
          if (!hits.length) addFx({ kind: 'txt', x: f.x, y: f.y - f.rb.r * HEAD - 26, text: '너무 멀어요', color: '#FFE45C', life: 30 });
        } else if (w.kind === 'cloak') {
          f.cloak = w.time + 60 * lv; burst(f.x, f.y, w.col, 12);
        } else if (w.kind === 'turret') {
          const x = clamp(f.x + Math.cos(a) * (f.rb.r + 24), M + 16, AW - M - 16), y = clamp(f.y + Math.sin(a) * (f.rb.r + 24), M + 16, AH - M - 16);
          TUR = TUR.filter(t => t.from !== f.i);   // 포탑은 한 개만
          TUR.push({ x, y, team: f.team, from: f.i, life: w.time + 120 * lv, cd: 20, ang: a, rate: w.rate, dmg: w.dmg * mul, range: w.range, hp: w.hp * mul, col: w.col });
          burst(x, y, w.col, 10);
        }
        if (lv >= 2) burst(f.x, f.y, w.col, 10);
        if ((w.kind !== 'melee' && w.kind !== 'shot' && w.kind !== 'cone' && w.kind !== 'chain') || lv >= 2) say(f.name + ' · ' + w.name + (lv ? ' ' + '★'.repeat(lv) : '') + '!', w.col);
      }
      const skill = SK ? SK.make({
        P: () => P, B: () => B, ZONES: () => ZONES, TUR: () => TUR, hurt, heal, addFx, nearest, nearestTo, seen, sweepTo, segDist, angDiff, inRock,
        addZone: z => { ZONES.push(z); if (ZONES.length > 40) ZONES.splice(ZONES.findIndex(q => q.kind === 'fire'), 1); }, shake: v => { shake = Math.max(shake, v); },
        inside: (x, y, r) => [clamp(x, M + r, AW - M - r), clamp(y, M + r, AH - M - r)], isInside: (x, y) => x > M && x < AW - M && y > M && y < AH - M,
        hitTurrets: (team, x, y, r, d) => TUR.forEach(t => { if (t.team !== team && Math.hypot(t.x - x, t.y - y) < r + 14) t.hp -= d; }),
        far: f => addFx({ kind: 'txt', x: f.x, y: f.y - f.rb.r * HEAD - 26, text: '너무 멀어요', color: '#FFE45C', life: 30 })
      }) : { cast() {}, robot() {}, step() {}, reset() {}, tele: () => [] };
      function segDist(x1, y1, x2, y2, px, py) {
        const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
      }

      /* ---------- 컴퓨터 ---------- */
      function ai(f) {
        const L = LV[level] || LV.normal, e = nearest(f), h = f.ai.hold;
        // 힘 모으는 중이면 정한 시간만큼 누르고 있다가 놓음
        for (let k = 0; k < NW; k++) if (h['w' + (k + 1)]) { if (--f.ai.chargeFor[k] <= 0) h['w' + (k + 1)] = false; }
        h.boost = false;
        if (!e) {
          // 상대가 은신해서 안 보이면 이리저리 돌아다니며 찾음
          if (--f.ai.t <= 0) { f.ai.t = 30 + Math.floor(Math.random() * 30); const ra = Math.random() * Math.PI * 2; f.ai.wx = Math.cos(ra); f.ai.wy = Math.sin(ra); }
          let mx = f.ai.wx, my = f.ai.wy;
          if (f.x < M + 90) mx = 1; if (f.x > AW - M - 90) mx = -1; if (f.y < M + 80) my = 1; if (f.y > AH - M - 80) my = -1;
          h.left = mx < -0.3; h.right = mx > 0.3; h.up = my < -0.3; h.down = my > 0.3;
          return;
        }
        // 날아오는 탄 피하기 (부스터)
        if (Math.random() < L.dodge / 6) {
          const bl = B.find(b => b.team !== f.team && Math.hypot(b.x - f.x, b.y - f.y) < 90 && (b.vx * (f.x - b.x) + b.vy * (f.y - b.y)) > 0);
          if (bl && f.en > 30) { const pa = Math.atan2(bl.vy, bl.vx) + Math.PI / 2 * f.ai.strafe; h.left = Math.cos(pa) < -0.3; h.right = Math.cos(pa) > 0.3; h.up = Math.sin(pa) < -0.3; h.down = Math.sin(pa) > 0.3; h.boost = true; return; }
        }
        // v443 곧 터질 자리에 서 있으면 빠져나감
        const tl = f.ai.t % 3 === 0 && L.dodge > 0.2 && skill.tele().find(q => q.team !== f.team && Math.hypot(q.x - f.x, q.y - f.y) < q.r + f.rb.r * 0.6);
        if (tl && Math.random() < L.dodge) { const qa = Math.atan2(f.y - tl.y, f.x - tl.x); h.left = Math.cos(qa) < -0.3; h.right = Math.cos(qa) > 0.3; h.up = Math.sin(qa) < -0.3; h.down = Math.sin(qa) > 0.3; h.boost = tl.t > 8 && f.en > 45 && Math.random() < L.dodge * 0.3; f.ai.t = Math.max(f.ai.t, 6); return; }
        if (--f.ai.t > 0) return;
        f.ai.t = L.think + Math.floor(Math.random() * L.think);
        const d = dist(f, e), a = Math.atan2(e.y - f.y, e.x - f.x);
        if (Math.random() < 0.15) f.ai.strafe *= -1;
        let mx = 0, my = 0;
        if (d > f.rb.pref + 50) { mx = Math.cos(a); my = Math.sin(a); }
        else if (d < f.rb.pref - 50) { mx = -Math.cos(a); my = -Math.sin(a); }
        else { mx = Math.cos(a + Math.PI / 2 * f.ai.strafe); my = Math.sin(a + Math.PI / 2 * f.ai.strafe); }
        // 바위·벽 피하기
        ROCKS.forEach(([rx, ry, rr]) => { const rd = Math.hypot(f.x - rx, f.y - ry); if (rd < rr + f.rb.r + 40) { mx += (f.x - rx) / rd * 1.2; my += (f.y - ry) / rd * 1.2; } });
        if (f.x < M + 70) mx += 1; if (f.x > AW - M - 70) mx -= 1; if (f.y < M + 60) my += 1; if (f.y > AH - M - 60) my -= 1;
        h.left = mx < -0.3; h.right = mx > 0.3; h.up = my < -0.3; h.down = my > 0.3;
        if (Math.random() > L.aggro) return;
        // 무기 고르기
        const w = f.rb.w, ready = k => f.cd[k] <= 0 && !h['w' + (k + 1)] && f.en >= w[k].en, press = (k, lvl) => { h['w' + (k + 1)] = true; f.ai.chargeFor[k] = lvl ? 30 * lvl + 4 : 2; };
        const chargeLv = () => (Math.random() < L.charge ? (Math.random() < 0.5 ? 2 : 1) : 0);
        const k3 = w[2].kind, z3 = w[2].zone;
        const allyHurt = P.some(q => q.team === f.team && !q.dead && q.hp < q.maxHp * 0.6);
        for (let k = NW - 1; k > 2; k--) { const s = w[k]; if (ready(k) && d >= s.ai[0] && d <= s.ai[1] && (!s.low || f.hp < f.maxHp * s.low) && Math.random() < L.skill) return press(k, 0); }   // v443 스킬
        if (NW > 3 && f.cd[5] <= 0 && f.en < w[5].en && f.en > 12 && d <= w[5].ai[1] && Math.random() < L.skill * 0.75) return;   // 필살기 쓸 에너지를 모음
        if (ready(2) && ((k3 === 'shield' && f.hp < f.maxHp * 0.7) || (k3 === 'pull' && d > 160 && d < 360) || (k3 === 'dash' && d > 110 && d < 240) || (k3 === 'mine' && d < 160) || (k3 === 'shot' && d < 420 && Math.random() < 0.5)
          || (k3 === 'leap' && d > 90 && d < 260) || (z3 === 'heal' && (f.hp < f.maxHp * 0.75 || allyHurt)) || ((z3 === 'ice' || z3 === 'hole') && d < w[2].throw + 40)
          || (k3 === 'cloak' && d < 340 && Math.random() < 0.5) || (k3 === 'turret' && d < 420 && !TUR.some(t => t.from === f.i)))) return press(2, chargeLv());
        if (ready(0) && d < rangeOf(w[0]) + e.rb.r) return press(0, Math.random() < L.charge * 0.5 ? 1 : 0);
        if (ready(1) && d < rangeOf(w[1])) return press(1, chargeLv());
      }

      /* ---------- 한 프레임 (방장·혼자일 때만 계산) ---------- */
      function step() {
        frames++;
        P.forEach(f => {
          if (f.dead) return;
          if (!f.human && !f.remote) ai(f);
          // 조준: 가장 가까운 상대 (컴퓨터는 난이도만큼 빗나감)
          const e = nearest(f);
          if (e) {
            let ta = Math.atan2(e.y - f.y, e.x - f.x);
            if (!f.human && !f.remote) ta += Math.sin(frames / 23 + f.i) * (LV[level] || LV.normal).err;
            const ad = angDiff(ta, f.ang) * 0.25; f.ang += f.beam ? clamp(ad, -0.02, 0.02) : ad;   // 큰 빛줄기를 쏘는 동안은 천천히 돎
          }
          if (f.stun > 0) f.stun--; if (f.slowT > 0) f.slowT--; if (f.shield > 0) f.shield--; if (f.hitFlash > 0) f.hitFlash--;
          if (f.boostCd > 0) f.boostCd--;
          for (let k = 0; k < NW; k++) if (f.cd[k] > 0) f.cd[k]--;
          skill.robot(f, frames);
          if (f.poison > 0) { f.poison--; if (f.poison % 20 === 0) hurt(f, 1, f.poisonBy, { dot: true }); if (f.dead) return; }
          if (f.burn > 0) { f.burn--; if (f.burn % 15 === 0) hurt(f, 1, f.burnBy, { fire: true, dot: true }); if (f.dead) return; }
          if (f.rootT > 0) { f.rootT--; if (f.rootT === 0) f.rootImm = ROOT_IMM; } else if (f.rootImm > 0) f.rootImm--;
          if (f.cloak > 0) f.cloak--;
          // 로켓 점프 중: 날아가는 동안 조작 불가, 내려앉으면 폭발
          if (f.leap) {
            const L = f.leap; L.t++;
            const k = L.t / L.T; f.x = L.sx + (L.tx - L.sx) * k; f.y = L.sy + (L.ty - L.sy) * k;
            if (L.t >= L.T) { f.leap = null; explodeAt(f.x, f.y, L.blast, L.dmg, f.team, f, { burn: 60, knock: 9 }); }
            for (let k2 = 0; k2 < NW; k2++) { f.chg[k2] = -1; f.prevW[k2] = ctl(f, 'w' + (k2 + 1)); }
            return;
          }
          f.en = Math.min(100, f.en + 0.34);
          // 이동 (관성)
          const sp = f.rb.spd * (f.slowT > 0 ? 0.5 : 1) * (f.cloak > 0 ? 1.25 : 1) * (f.haste > 0 ? 1.4 : 1) * (f.chan > 0 ? 0.35 : 1);
          let ix = (ctl(f, 'right') ? 1 : 0) - (ctl(f, 'left') ? 1 : 0), iy = (ctl(f, 'down') ? 1 : 0) - (ctl(f, 'up') ? 1 : 0);
          if (f.stun > 0 || f.rootT > 0) ix = iy = 0;
          if (f.rootT > 0) { f.vx *= 0.6; f.vy *= 0.6; }
          if (ix || iy) { const l = Math.hypot(ix, iy); f.vx += ix / l * sp * 0.16; f.vy += iy / l * sp * 0.16; }
          const boost = ctl(f, 'boost');
          if (boost && !f.prevBoost && f.boostCd <= 0 && f.en >= 20 && f.stun <= 0 && f.rootT <= 0) {
            const ba = ix || iy ? Math.atan2(iy, ix) : f.ang;
            f.vx += Math.cos(ba) * sp * 2.3; f.vy += Math.sin(ba) * sp * 2.3; f.en -= 20; f.boostCd = 30;
            addFx({ kind: 'ring', x: f.x, y: f.y, r: f.rb.r, color: '#7FE3FF', life: 14 });
          }
          f.prevBoost = boost;
          const v = Math.hypot(f.vx, f.vy), vmax = sp * (f.boostCd > 18 ? 3 : 1);
          if (v > vmax) { f.vx *= vmax / v; f.vy *= vmax / v; }
          f.vx *= 0.95; f.vy *= 0.95;
          f.x += f.vx; f.y += f.vy;
          // 벽·바위
          if (f.x < M + f.rb.r) { f.x = M + f.rb.r; f.vx = Math.abs(f.vx) * 0.4; } if (f.x > AW - M - f.rb.r) { f.x = AW - M - f.rb.r; f.vx = -Math.abs(f.vx) * 0.4; }
          if (f.y < M + f.rb.r) { f.y = M + f.rb.r; f.vy = Math.abs(f.vy) * 0.4; } if (f.y > AH - M - f.rb.r) { f.y = AH - M - f.rb.r; f.vy = -Math.abs(f.vy) * 0.4; }
          ROCKS.forEach(([rx, ry, rr]) => { const d = Math.hypot(f.x - rx, f.y - ry), need = rr + f.rb.r; if (d < need && d > 0) { f.x = rx + (f.x - rx) / d * need; f.y = ry + (f.y - ry) / d * need; } });
          // 무기: 누르면 힘 모으기 시작, 놓으면 발사
          for (let k = 0; k < NW; k++) {
            const down = ctl(f, 'w' + (k + 1));
            if (k > 2) { if (down && !f.prevW[k]) fire(f, k, 0); f.prevW[k] = down; continue; }   // 스킬은 누르면 바로
            if (down && !f.prevW[k] && f.cd[k] <= 0 && f.stun <= 0) f.chg[k] = 0;
            else if (down && f.chg[k] >= 0) f.chg[k]++;
            if (!down && f.prevW[k] && f.chg[k] >= 0) { fire(f, k, Math.min(2, Math.floor(f.chg[k] / 30))); f.chg[k] = -1; }
            if (f.stun > 0) f.chg[k] = -1;
            f.prevW[k] = down;
          }
        });
        skill.step(frames);
        // 로봇끼리 밀기
        const al = alive();
        for (let i = 0; i < al.length; i++) for (let j = i + 1; j < al.length; j++) {
          const a = al[i], b = al[j], d = dist(a, b), need = a.rb.r + b.rb.r;
          if (d < need && d > 0) { const push = (need - d) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; }
        }
        // 탄
        B.forEach(b => {
          if (b.homing) { const t = nearestTo(b.x, b.y, b.team); if (t) { const sp = Math.hypot(b.vx, b.vy), ca = Math.atan2(b.vy, b.vx), na = ca + clamp(angDiff(Math.atan2(t.y - b.y, t.x - b.x), ca), -b.homing, b.homing); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }
          // 부메랑: 일정 거리 뒤 주인에게 돌아옴 (돌아올 때 다시 한 번 맞힘)
          if (b.boomerang) {
            b.age++;
            const out = b.x < M || b.x > AW - M || b.y < M || b.y > AH - M;
            if (!b.back && (b.age >= b.boomerang || out)) { b.back = true; b.hit = []; }
            const o = P[b.from];
            if (b.back && o && !o.dead) {
              const sp = Math.hypot(b.vx, b.vy), ga = Math.atan2(o.y - b.y, o.x - b.x); b.vx = Math.cos(ga) * sp; b.vy = Math.sin(ga) * sp;
              if (Math.hypot(o.x - b.x, o.y - b.y) < o.rb.r) b.life = 0;
            } else if (b.back) b.life = 0;
          }
          b.x += b.vx; b.y += b.vy; b.life--;
          if (!b.boomerang && (b.x < M || b.x > AW - M || b.y < M || b.y > AH - M)) b.life = 0;
          if (b.rock && ROCKS.some(([rx, ry, rr]) => Math.hypot(b.x - rx, b.y - ry) < rr + b.r)) { b.life = 0; burst(b.x, b.y, b.col, 4); }
          if (b.life <= 0) return;
          P.forEach(t => {
            if (b.life <= 0 || t.dead || t.leap || b.hit.includes(t.i) || Math.hypot(t.x - b.x, t.y - b.y) > t.rb.r + b.r) return;
            if (t.team === b.team) { if (b.heal && t.i !== b.from && t.hp < t.maxHp) { heal(t, b.heal); burst(b.x, b.y, '#7DFFC4', 5); b.life = 0; } return; }   // 나노탄: 우리 편은 회복
            hurt(t, b.dmg, P[b.from], { stun: b.stun, poison: b.poison, slow: b.slow, drain: b.drain, burn: b.burn, root: b.root, knock: 2 });
            b.hit.push(t.i); burst(b.x, b.y, b.col, 5);
            if (!b.pierce) b.life = 0;
          });
          // 상대 포탑에 맞음
          if (b.life > 0) TUR.forEach(t => { if (b.life > 0 && t.team !== b.team && t.hp > 0 && Math.hypot(t.x - b.x, t.y - b.y) < 14 + b.r) { t.hp -= b.dmg; burst(b.x, b.y, b.col, 4); if (!b.pierce) b.life = 0; } });
        });
        B.forEach(b => { if (b.life <= 0 && b.explode && !b.boomed) { b.boomed = true; explodeAt(b.x, b.y, b.explode, b.dmg * 0.7, b.team, P[b.from], { burn: b.burn }); } });   // 네이팜: 사라질 때 폭발
        B = B.filter(b => b.life > 0);
        // 장판 (빙결 · 수리 · 블랙홀)
        ZONES.forEach(z => {
          z.life--;
          P.forEach(t => {
            if (t.dead || t.leap) return;
            const d = Math.hypot(t.x - z.x, t.y - z.y); if (d > z.r + t.rb.r * 0.5) return;
            if (z.kind === 'heal') { if (t.team === z.team && frames % 10 === 0) heal(t, 1.4 * z.mul); return; }
            if (t.team === z.team) return;
            if (z.kind === 'ice') { t.slowT = Math.max(t.slowT, 10); if (frames % 30 === 0) hurt(t, 1, P[z.from], { dot: true }); }
            else if (z.kind === 'hole' && d > 4) { t.vx += (z.x - t.x) / d * 0.32; t.vy += (z.y - t.y) / d * 0.32; if (frames % 15 === 0) hurt(t, 1 * z.mul, P[z.from], { dot: true }); }
          });
        });
        ZONES = ZONES.filter(z => z.life > 0);
        // 포탑: 가까운 상대에게 자동으로 쏨
        TUR.forEach(t => {
          t.life--; if (t.cd > 0) t.cd--;
          const e = nearestTo(t.x, t.y, t.team, t.range);
          if (e) { t.ang = Math.atan2(e.y - t.y, e.x - t.x); if (t.cd <= 0) { t.cd = t.rate; B.push({ x: t.x + Math.cos(t.ang) * 16, y: t.y + Math.sin(t.ang) * 16, vx: Math.cos(t.ang) * 9, vy: Math.sin(t.ang) * 9, team: t.team, from: t.from, dmg: t.dmg, r: 4, life: 40, col: t.col, homing: 0, pierce: false, rock: true, stun: 0, poison: 0, slow: 0, drain: 0, burn: 0, root: 0, heal: 0, explode: 0, boomerang: 0, hit: [] }); } }
          if (t.hp <= 0) { t.life = 0; burst(t.x, t.y, '#FF9A3D', 14); }
        });
        TUR = TUR.filter(t => t.life > 0 && !(P[t.from] && P[t.from].dead));
        // 지뢰
        MINES.forEach(m => {
          if (m.arm > 0) m.arm--; m.life--;
          if (m.arm <= 0 && P.some(t => !t.dead && t.team !== m.team && Math.hypot(t.x - m.x, t.y - m.y) < 40 + t.rb.r)) {
            m.life = 0; addFx({ kind: 'boom', x: m.x, y: m.y, r: m.blast, color: '#FF5A5F', life: 24, seed: (Math.random() * 1e6) | 1 }); burst(m.x, m.y, '#FF9A3D', 18); shake = Math.max(shake, 10);
            P.forEach(t => { if (!t.dead && t.team !== m.team && Math.hypot(t.x - m.x, t.y - m.y) < m.blast + t.rb.r) hurt(t, m.dmg, P[m.from], { knock: 8 }); });
          }
        });
        MINES = MINES.filter(m => m.life > 0);
        if (frames % FPS === 0) timeLeft = Math.max(0, timeLeft - 1);
        const left = t => P.some(f => f.team === t && !f.dead);
        if (!left(0) || !left(1) || timeLeft <= 0) end();
        else if (frames % 15 === 0) status();
      }
      function end() {
        const a0 = P.some(f => f.team === 0 && !f.dead), a1 = P.some(f => f.team === 1 && !f.dead), p0 = teamPct(0), p1 = teamPct(1);
        const ko = !a0 || !a1;
        const winner = ko ? (a0 ? 0 : a1 ? 1 : -1) : (p0 > p1 ? 0 : p1 > p0 ? 1 : -1);
        phase = 'ko'; slow = 80;
        banner = { text: ko ? '격파!' : (winner === -1 ? '무승부!' : '시간 종료!'), color: '#FFD23F', t: 999, big: true };
        P._result = { winner, ko, pct: [p0, p1], dmg: P.map(f => [Math.round(f.dealt || 0), Math.round(f.taken || 0)]) };
      }
      function finish(why) {
        if (phase === 'over') return;
        phase = 'over'; clock.stop();
        const { winner, ko, pct } = P._result || { winner: -1, ko: false, pct: [0, 0] };
        if (net && net.host) send({ k: 'end', r: P._result, why: why || '' });
        let msg;
        if (why && winner === -1) msg = why;
        else if (winner === -1) msg = `무승부 (남은 체력 ${pct[0]}% : ${pct[1]}%)`;
        else msg = (winner === myTeam() ? (ko ? '승리! 상대 로봇을 모두 격파했어요' : '승리! 남은 체력이 더 많았어요') : (ko ? '아쉬워요… 모두 격파당했어요' : '아쉬워요… 남은 체력이 모자랐어요')) + (why ? ' · ' + why : '');
        const me = P.find(f => f.mine) || P[0];
        const dm = P._result && P._result.dmg && P._result.dmg[me.i];
        if (dm && winner !== -1 || dm && !why) msg += ` · 준 피해 ${dm[0]} · 받은 피해 ${dm[1]}`;
        hooks.onTurn({ text: msg, side: -1 });
        hooks.onOver({ winner, win: winner < 0 ? null : winner === myTeam(), message: msg, moves: 0, duration_sec: clock.sec(), extra: { pct, ko, robot: me.rid, players: n } });
      }
      function status() {
        if (phase === 'pick') { const p = pickers()[pick]; return hooks.onTurn({ text: (p ? p.name : '') + ' · 로봇을 고르세요 (1~' + ROBOTS.length + ')', side: 0 }); }
        if (phase === 'waitpick') return hooks.onTurn({ text: '다른 사람이 로봇을 고르는 중…', side: -1 });
        hooks.onTurn({ text: `${teamName(0)} ${teamPct(0)}% vs ${teamPct(1)}% ${teamName(1)} · 남은 시간 ${timeLeft}초`, side: 0 });
      }
      const pickers = () => P.filter(f => f.human && !f.remote);
      function choose(v) {
        const list = pickers(), p = list[pick]; if (!p || v < 1 || v > ROBOTS.length) return;
        setRobot(p, v); pick++;
        if (online()) { send({ k: 'pick', s: p.i, v }); if (pick >= list.length) { phase = 'waitpick'; status(); } if (isHost()) hostTryGo(); return; }
        if (pick >= list.length) { P.forEach(q => { if (!q.rid) setRobot(q, 1 + Math.floor(Math.random() * ROBOTS.length)); }); startIntro(); }
        else status();
      }
      function startIntro() { phase = 'intro'; intro = 100; WI.forEach(k => { input.down['me.w' + (k + 1)] = false; }); P.forEach(f => { f.prevW = WI.map(() => true); }); status(); }
      function hostTryGo() {
        if (!isHost() || phase === 'intro' || phase === 'fight') return;
        if (P.some(q => q.human && !q.rid)) return;
        P.forEach(q => { if (!q.rid) setRobot(q, 1 + Math.floor(Math.random() * ROBOTS.length)); });
        send({ k: 'go', rb: P.map(q => q.rid) });
        startIntro();
      }

      /* ---------- 온라인 (방장이 계산, 손님은 입력만 보냄) ---------- */
      const SNAP_MS = 80, BITS = ['left', 'right', 'up', 'down', 'boost', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6'];   // 새 칸은 늘 뒤에 붙임 (신호 자리가 바뀌지 않게)
      function send(m) { if (online() && hooks.onMove) hooks.onMove(m); }
      function hostSnap() {
        send({ k: 'st', ph: phase, tl: timeLeft, it: intro, sh: shake, bn: banner && banner.t > 0 ? [banner.text, banner.color, banner.big ? 1 : 0] : 0,
          p: P.map(f => [Math.round(f.x), Math.round(f.y), Math.round(f.ang * 100), Math.round(f.hp), Math.round(f.en), f.stun > 0 ? 1 : 0, f.shield > 0 ? 1 : 0, f.poison > 0 ? 1 : 0, f.dead ? 1 : 0, f.cd.map(c => Math.ceil(c / 6)), f.chg.map(c => (c < 0 ? -1 : Math.min(2, Math.floor(c / 30)))), f.hitFlash, f.rid, f.cloak > 0 ? 1 : 0, f.burn > 0 ? 1 : 0, f.rootT > 0 ? 1 : 0, f.leap ? 1 : 0]),
          b: B.slice(0, 80).map(b => [Math.round(b.x), Math.round(b.y), Math.round(b.vx * 10), Math.round(b.vy * 10), Math.round(b.r), b.col, b.team].concat(b.vk || [])),
          m: MINES.map(m => [Math.round(m.x), Math.round(m.y), m.team, m.arm > 0 ? 0 : 1]),
          z: ZONES.map(z => [Math.round(z.x), Math.round(z.y), Math.round(z.r), ZK.indexOf(z.kind), z.team, z.life]),
          t: TUR.map(t => [Math.round(t.x), Math.round(t.y), t.team, Math.round(t.ang * 100), t.col]),
          fx: net.fx.splice(0) });
      }
      function applySnap(m) {
        net.sm.push(m);
        if (phase !== 'over' && phase !== 'pick' && m.ph !== phase) { phase = m.ph; if (phase === 'ko') slow = 80; status(); }
        timeLeft = m.tl; intro = m.it; if (m.sh) shake = Math.max(shake, m.sh);
        banner = m.bn ? { text: m.bn[0], color: m.bn[1], t: 999, big: !!m.bn[2] } : null;
        m.p.forEach((a, i) => { const f = P[i]; if (!f) return; if (a[12] && f.rid !== a[12]) setRobot(f, a[12]); f.ang = a[2] / 100; f.hp = a[3]; f.en = a[4]; f.stun = a[5]; f.shield = a[6]; f.poison = a[7]; f.dead = !!a[8]; f.cd = WI.map(k => (a[9][k] || 0) * 6); f.chg = WI.map(k => (a[10][k] == null || a[10][k] < 0 ? -1 : a[10][k] * 30)); f.hitFlash = a[11]; f.cloak = a[13] || 0; f.burn = a[14] || 0; f.rootT = a[15] || 0; f.leap = a[16] ? 1 : null; });
        ZONES = (m.z || []).map(a => ({ x: a[0], y: a[1], r: a[2], kind: ZK[a[3]] || 'ice', team: a[4], life: a[5] }));
        TUR = (m.t || []).map(a => ({ x: a[0], y: a[1], team: a[2], ang: a[3] / 100, col: a[4] }));
        B = m.b.map(a => ({ x: a[0], y: a[1], vx: a[2] / 10, vy: a[3] / 10, r: a[4], col: a[5], team: a[6], vk: a[7] }));
        MINES = m.m.map(a => ({ x: a[0], y: a[1], team: a[2], arm: a[3] ? 0 : 1 }));
        (m.fx || []).forEach(e => { if (e.kind === 'skoff') return skOff(e); if (e.kind === 'burst') { for (let k = 0; k < e.n; k++) fx.push({ kind: 'dot', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7, life: 24, color: e.color }); } else fx.push({ ...e }); });
        net.snapAt = performance.now();
        if (frames++ % 15 === 0) status();
      }
      function clientPose() {
        const sm = net.sm; if (!sm.ready) return;
        const a = sm.prev, b = sm.cur;
        P.forEach((f, i) => { const pa = a.p[i], pb = b.p[i]; if (!pa || !pb) return; f.x = sm.mix(pa[0], pb[0]); f.y = sm.mix(pa[1], pb[1]); });
        // 탄은 받은 속도로 조금 앞까지 이어 그림
        const k = Math.min(6, (performance.now() - (net.snapAt || 0)) / (1000 / FPS));
        B.forEach(bl => { bl.dx = bl.vx * k; bl.dy = bl.vy * k; });
      }
      function clientInput() {
        const me = P.find(f => f.mine); if (!me || (phase !== 'fight' && phase !== 'intro')) return;
        const keys = BITS;
        const bits = keys.reduce((s, k, i) => s | (input.down['me.' + k] ? 1 << i : 0), 0);
        if (bits !== net.lastKey || performance.now() - net.lastSent > 1000) { net.lastKey = bits; net.lastSent = performance.now(); send({ k: 'in', s: me.i, b: bits }); }
      }

      /* ---------- 그리기 ---------- */
      const tagOf = f => (f.mine ? '나' : online() ? (f.netId ? f.name : 'CPU') : f.team === myTeam() ? '우리 편' : 'CPU');
      function render() {
        ctx.save(); ctx.imageSmoothingEnabled = false;
        const d3 = on3() && draw3(); ctx.imageSmoothingEnabled = !!d3; if (canvas.style.imageRendering !== (d3 ? 'auto' : '')) canvas.style.imageRendering = d3 ? 'auto' : '';
        if (shake > 0 && !d3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        if (!d3) drawArena(ctx, bg);
        if (d3 && phase === 'pick') { drawPick3(); ctx.restore(); return; }
        if (phase === 'pick' || (phase === 'idle' && !P.length)) { if (phase === 'pick') drawPick(); ctx.restore(); return; }
        if (d3) label3(); else {
        ctx.save(); ctx.scale(SC, SC);   // 여기부터 경기장 좌표 (1200×675 → 화면 960×540)
        ZONES.forEach(z => {
          if (SK && SK.zone2(ctx, X, z, frames)) return;
          const fade = Math.min(1, z.life / 30), t = frames / 20;
          ctx.globalAlpha = fade;
          if (z.kind === 'ice') { ctx.fillStyle = 'rgba(143,216,255,.2)'; ctx.strokeStyle = 'rgba(191,240,255,.8)'; }
          else if (z.kind === 'heal') { ctx.fillStyle = 'rgba(125,255,196,.15)'; ctx.strokeStyle = 'rgba(125,255,196,.85)'; }
          else { ctx.fillStyle = 'rgba(30,16,70,.45)'; ctx.strokeStyle = 'rgba(155,140,255,.85)'; }
          ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // v291: 장판 빛 (빙결 = 얼음 결정 · 수리 = 올라가는 초록 빛 · 블랙홀 = 빨려 드는 소용돌이)
          if (z.kind === 'ice') { X.glow(ctx, z.x, z.y, z.r * 1.05, '#8FD8FF', 0.35 * fade); ctx.strokeStyle = 'rgba(220,248,255,.85)'; ctx.lineWidth = 2; for (let k = 0; k < 7; k++) { const an = k * 0.9 + 0.3, d = z.r * (0.3 + (k % 3) * 0.2), cx = z.x + Math.cos(an) * d, cy = z.y + Math.sin(an) * d, L = 7 + (k % 3) * 3; for (let q = 0; q < 3; q++) { const qa = q * Math.PI / 3; ctx.beginPath(); ctx.moveTo(cx - Math.cos(qa) * L, cy - Math.sin(qa) * L); ctx.lineTo(cx + Math.cos(qa) * L, cy + Math.sin(qa) * L); ctx.stroke(); } X.glow(ctx, cx, cy, L * 1.6, '#BFF0FF', 0.5 * fade); } }
          else if (z.kind === 'heal') { X.glow(ctx, z.x, z.y, z.r, '#7DFFC4', 0.3 * fade); for (let k = 0; k < 8; k++) { const ph = (frames / 70 + k / 8) % 1, an = k * 2.4, d = z.r * (0.2 + 0.6 * ((k * 0.37) % 1)); X.glow(ctx, z.x + Math.cos(an) * d, z.y + Math.sin(an) * d - ph * 40, 10, '#7DFFC4', (1 - ph) * fade); } }
          else if (z.kind === 'hole') { const gr = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.r); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(0.35, 'rgba(40,10,90,.6)'); gr.addColorStop(1, 'rgba(120,90,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
            for (let k = 0; k < 12; k++) { const ph = 1 - ((frames / 50 + k / 12) % 1), an = k * 0.52 + ph * 3, d = z.r * ph; X.glow(ctx, z.x + Math.cos(an) * d, z.y + Math.sin(an) * d, 6 + 6 * ph, '#B49BFF', ph * fade); } }
          if (z.kind === 'hole') { for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(z.x, z.y, z.r * (0.25 + 0.25 * k), t * (k + 1), t * (k + 1) + 2.4); ctx.stroke(); } ctx.fillStyle = '#05030F'; ctx.beginPath(); ctx.arc(z.x, z.y, 14, 0, Math.PI * 2); ctx.fill(); }
          else if (z.kind === 'heal') { ctx.fillStyle = 'rgba(125,255,196,.8)'; for (let k = 0; k < 4; k++) { const px = z.x + Math.cos(k * 1.57 + t * 0.3) * z.r * 0.55, py = z.y + Math.sin(k * 1.57 + t * 0.3) * z.r * 0.55; ctx.fillRect(px - 6, py - 2, 12, 4); ctx.fillRect(px - 2, py - 6, 4, 12); } }
          else { ctx.fillStyle = 'rgba(255,255,255,.6)'; for (let k = 0; k < 6; k++) { const px = z.x + Math.cos(k * 1.05) * z.r * 0.6, py = z.y + Math.sin(k * 1.05) * z.r * 0.6; ctx.fillRect(px - 2, py - 2, 4, 4); } }
          ctx.globalAlpha = 1;
        });
        MINES.forEach(m => { ctx.fillStyle = '#1D2340'; ctx.beginPath(); ctx.arc(m.x, m.y, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = TEAM_COL[m.team]; ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, Math.PI * 2); ctx.fill(); const on = !(m.arm > 0) && frames % 30 < 15; ctx.fillStyle = on ? '#FF5A5F' : '#1D2340'; ctx.beginPath(); ctx.arc(m.x, m.y, 3, 0, Math.PI * 2); ctx.fill(); if (on) X.glow(ctx, m.x, m.y, 18, '#FF5A5F', 0.9); });   // v291 둥근 지뢰 + 깜빡이는 빨간 불
        TUR.forEach(t => {   // 포탑: 팀 색 받침 + 총열
          ctx.fillStyle = '#1D2340'; ctx.fillRect(t.x - 13, t.y - 13, 26, 26); ctx.fillStyle = TEAM_COL[t.team]; ctx.fillRect(t.x - 11, t.y - 11, 22, 22);
          ctx.fillStyle = t.col || '#C9D63A'; ctx.fillRect(t.x - 7, t.y - 7, 14, 14);
          ctx.strokeStyle = '#1D2340'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + Math.cos(t.ang) * 20, t.y + Math.sin(t.ang) * 20); ctx.stroke();
        });
        const mt = myTeam();
        P.forEach(f => {
          if (!f.rb) return;
          const hidden = !f.dead && f.cloak > 0 && f.team !== mt;   // 상대 팀이 은신하면 거의 안 보임
          if (f.leap && !f.dead) { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + f.rb.r, f.rb.r, f.rb.r * 0.4, 0, 0, Math.PI * 2); ctx.fill(); }
          if (!hidden) {
            ctx.globalAlpha = f.dead ? 0.25 : 1;
            ctx.strokeStyle = TEAM_COL[f.team]; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, f.y + f.rb.r * FOOT, f.rb.r + 8, (f.rb.r + 8) * 0.42, 0, 0, Math.PI * 2); ctx.stroke();   // 팀 고리: 바닥에 눕혀 그림 (v39)
            if (f.mine && !f.dead) { ctx.strokeStyle = 'rgba(255,210,63,' + (0.55 + 0.35 * Math.sin(frames / 8)) + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.ellipse(f.x, f.y + f.rb.r * FOOT, f.rb.r + 22, (f.rb.r + 22) * 0.42, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
            ctx.globalAlpha = 1;
          }
          drawRobot(ctx, f.rb, f.x, f.leap && !f.dead ? f.y - 22 : f.y, f.ang, f.leap && !f.dead ? 1.25 : 1, f.dead ? 0.35 : hidden ? 0.08 : f.cloak > 0 ? 0.45 : f.hitFlash % 4 >= 2 ? 0.5 : 1, f);
          if (f.dead || hidden) return;
          if (f.burn > 0) for (let q = 0; q < 3; q++) { const ph = (frames / 24 + q / 3) % 1; X.glow(ctx, f.x + (q - 1) * f.rb.r * 0.5, f.y + f.rb.r * 0.4 - ph * f.rb.r * 1.6, 12 * (1 - ph) + 4, q % 2 ? '#FFD23F' : '#FF5A3D', 1 - ph); }   // v291 불붙음
          if (f.rootT > 0) { ctx.strokeStyle = 'rgba(242,242,242,.8)'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { const ra = k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(f.x - Math.cos(ra) * (f.rb.r + 8), f.y - Math.sin(ra) * (f.rb.r + 8)); ctx.lineTo(f.x + Math.cos(ra) * (f.rb.r + 8), f.y + Math.sin(ra) * (f.rb.r + 8)); ctx.stroke(); } }
          { const ax = f.x + Math.cos(f.ang) * (f.rb.r + 12), ay = f.y + Math.sin(f.ang) * (f.rb.r + 12); ctx.save(); ctx.translate(ax, ay); ctx.rotate(f.ang); ctx.fillStyle = TEAM_COL[f.team]; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill(); ctx.restore(); }   // 조준 방향
          if (f.shield > 0) { const R = f.rb.r + 13; X.glow(ctx, f.x, f.y, R * 1.25, '#C9A15A', 0.35); ctx.strokeStyle = 'rgba(255,220,140,.85)'; ctx.lineWidth = 2; ctx.beginPath(); for (let q = 0; q <= 6; q++) { const an = q * Math.PI / 3 + frames / 40; q ? ctx.lineTo(f.x + Math.cos(an) * R, f.y + Math.sin(an) * R) : ctx.moveTo(f.x + Math.cos(an) * R, f.y + Math.sin(an) * R); } ctx.stroke(); ctx.strokeStyle = 'rgba(201,161,90,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, R - 2, 0, Math.PI * 2); ctx.stroke(); }   // v291 육각 방패
          if (f.stun > 0) S.text(ctx, '★', f.x + Math.cos(frames / 6) * 14, f.y - f.rb.r * HEAD - 6, 17, '#FFE45C');
          if (f.poison > 0) for (let q = 0; q < 2; q++) { const ph = (frames / 40 + q / 2) % 1; X.glow(ctx, f.x + (q ? 1 : -1) * f.rb.r * 0.6, f.y - ph * f.rb.r, 9 * (1 - ph) + 3, '#7DFF8A', 1 - ph); }   // v291 독 거품
          const ch = Math.max(...f.chg);
          if (ch >= 0) { const lv = Math.min(2, Math.floor(ch / 30)), part = lv >= 2 ? 1 : (ch % 30) / 30; ctx.strokeStyle = ['#FFFFFF', '#FFD23F', '#FF5A5F'][lv]; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, f.rb.r + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); ctx.stroke(); }
          // 머리 위 이름·체력
          S.bar(ctx, f.x - 30, f.y - f.rb.r * HEAD - 19, 60, 6, f.hp / f.maxHp, TEAM_COL[f.team]);
          S.text(ctx, tagOf(f), f.x, f.y - f.rb.r * HEAD - 34, f.mine ? 19 : 16, f.mine ? '#FFD23F' : '#FFFFFF');
          if (f.mine) { const ty = f.y - f.rb.r * HEAD - 50 + Math.sin(frames / 7) * 3; ctx.fillStyle = '#FFD23F'; ctx.beginPath(); ctx.moveTo(f.x - 7, ty - 6); ctx.lineTo(f.x + 7, ty - 6); ctx.lineTo(f.x, ty + 2); ctx.closePath(); ctx.fill(); }
        });
        // 내가 지금 자동 조준 중인 상대 표시 (가장 가까운, 보이는 상대)
        { const me = P.find(f => f.mine);
          if (me && me.rb && !me.dead && (phase === 'fight' || phase === 'paused')) {
            const tg = nearest(me);
            if (tg) { const r = tg.rb.r + 14, sp = frames / 30; ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3; for (let k = 0; k < 4; k++) { const a = sp + k * Math.PI / 2; ctx.beginPath(); ctx.arc(tg.x, tg.y, r, a, a + 0.6); ctx.stroke(); } }
          } }
        B.forEach(b => {   // v291: 네모 탄 → 빛나는 탄 + 꼬리 (미사일은 불꽃, 부메랑은 도는 칼날)
          const x = b.x + (b.dx || 0), y = b.y + (b.dy || 0), sp = Math.hypot(b.vx || 0, b.vy || 0) || 1, ux = (b.vx || 0) / sp, uy = (b.vy || 0) / sp;
          const tl = Math.min(70, 6 + sp * (b.homing ? 3.2 : 2.4)) + b.r * 2;
          if (b.boomerang) {
            ctx.save(); ctx.translate(x, y); ctx.rotate(frames * 0.6); X.glow(ctx, 0, 0, b.r * 4, b.col, 0.7);
            ctx.fillStyle = '#E9D8FF'; for (let q = 0; q < 3; q++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(b.r * 2.6, -b.r * 0.4, b.r * 3, b.r * 1.2); ctx.quadraticCurveTo(b.r * 1.4, b.r * 0.4, 0, 0); ctx.fill(); }
            ctx.restore(); return;
          }
          X.streak(ctx, x - ux * tl, y - uy * tl, x, y, b.col, b.r * 1.1, 0.9);
          if (b.homing) { const fl = 0.7 + 0.3 * Math.sin(frames * 1.7 + b.x); X.glow(ctx, x - ux * b.r * 1.6, y - uy * b.r * 1.6, b.r * 3 * fl, '#FF7A2F', 0.9);
            ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(uy, ux)); ctx.fillStyle = '#E8ECF8'; ctx.beginPath(); ctx.moveTo(b.r * 1.8, 0); ctx.lineTo(-b.r * 1.2, -b.r * 0.8); ctx.lineTo(-b.r * 1.2, b.r * 0.8); ctx.closePath(); ctx.fill(); ctx.fillStyle = b.col; ctx.fillRect(-b.r * 1.2, -b.r * 0.8, b.r * 0.8, b.r * 1.6); ctx.restore(); }
          X.glow(ctx, x, y, b.r * 3.4, b.col, 1);
          if (b.explode) X.glow(ctx, x, y, b.r * 5 * (0.8 + 0.2 * Math.sin(frames * 0.5)), '#FF5A1F', 0.5);
        });
        fx.forEach(p => {   // v291: 빛 효과 (games/sports/fxkit.js)
          const a = Math.max(0, Math.min(1, p.life / 14));
          ctx.globalAlpha = 1;
          if (p.max == null) p.max = p.life;
          const t = 1 - p.life / (p.max || 1);
          if (p.kind === 'sk') SK.draw2(ctx, X, p, P);
          else if (p.kind === 'dot') X.spark(ctx, p.x, p.y, p.vx || 0, p.vy || 0, p.color, a, 3);
          else if (p.kind === 'arc') { if (p.arc >= 6) { for (let q = 0; q < 3; q++) X.slash(ctx, p.x, p.y, p.r * (0.75 + q * 0.12), p.a + t * 5 + q * 2.1, 2.2, p.color, t, 0.62); X.shock(ctx, p.x, p.y, p.r, p.color, t, 0.62); } else X.slash(ctx, p.x, p.y, p.r, p.a, p.arc, p.color, t); }
          else if (p.kind === 'ring') X.shock(ctx, p.x, p.y, p.r * 1.3, p.color, t);
          else if (p.kind === 'boom') X.boom(ctx, p.x, p.y, p.r, p.color, t, p.seed);
          else if (p.kind === 'flash') X.glow(ctx, p.x, p.y, p.r * (0.6 + 0.6 * t), p.color, 1 - t);
          else if (p.kind === 'line') { X.streak(ctx, p.x, p.y, p.x2, p.y2, p.color, 7 * (1 - t) + 2, 1 - t); X.glow(ctx, p.x2, p.y2, 26, p.color, 1 - t); }
          else if (p.kind === 'fan') {   // 화염 방사: 부채꼴 불빛 + 날아가는 불덩이
            ctx.globalAlpha = a * 0.75; ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r); gr.addColorStop(0, '#FFF3B0'); gr.addColorStop(0.4, p.color); gr.addColorStop(1, 'rgba(255,60,20,0)');
            ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, p.r, p.a - p.arc / 2, p.a + p.arc / 2); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
            for (let q = 0; q < 16; q++) { const an = p.a + (((q * 37) % 16) / 15 - 0.5) * p.arc * 0.95, d = p.r * (0.15 + 0.85 * ((t * 1.4 + q * 0.07) % 1)); X.glow(ctx, p.x + Math.cos(an) * d, p.y + Math.sin(an) * d, 14 + d * 0.3, q % 3 ? '#FF6A1F' : '#FFD23F', a * (1 - d / p.r * 0.5)); }
          }
          else if (p.kind === 'bolt') X.bolt(ctx, p.x, p.y, p.x2, p.y2, p.color, a, 3);
          else if (p.kind === 'txt') { ctx.globalAlpha = Math.min(1, p.life / 12); S.text(ctx, p.text, p.x, p.y, 22, p.color); }
        });
        ctx.globalAlpha = 1;
        ctx.restore();
        }   // 여기부터 화면 좌표
        hud();
        if (banner && banner.t > 0) S.text(ctx, banner.text, W / 2, banner.big ? H / 2 - 20 : 76, banner.big ? 72 : 20, banner.color);
        if (phase === 'intro') S.text(ctx, intro > 40 ? '준비…' : '출격!', W / 2, H / 2 - 20, intro > 40 ? 56 : 80, intro > 40 ? '#FFFFFF' : '#FFD23F');
        if (phase === 'waitpick') { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, W, H); S.text(ctx, '다른 사람이 로봇을 고르는 중…', W / 2, H / 2, 32, '#fff'); }
        if (touch && (phase === 'fight' || phase === 'intro')) { ctx.save(); ctx.globalAlpha = 0.62; ctx.fillStyle = '#1E3190'; touch.buttons.forEach(bt => { ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, Math.PI * 2); ctx.fill(); }); ctx.restore(); touch.draw(ctx); hudTouch(); }   // 밝은 땅에서도 버튼이 파랗게 보이도록 바탕을 깔아 줌
        { const me = P.find(f => f.mine);
          if (me && me.dead && (phase === 'fight' || phase === 'paused')) { ctx.fillStyle = 'rgba(11,14,34,.7)'; ctx.fillRect(W / 2 - 230, H - 96, 460, 40); S.text(ctx, '내 로봇이 격파됐어요 · 우리 편을 응원하며 관전 중', W / 2, H - 76, 17, '#FFE45C'); } }
        if (phase === 'paused') { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, W, H); S.text(ctx, '일시정지', W / 2, H / 2 - 20, 48, '#fff'); S.text(ctx, touch ? '화면을 누르면 계속해요' : '화면을 누르거나 P · Esc 를 누르면 계속해요', W / 2, H / 2 + 36, 22, '#FFE45C'); }
        ctx.restore();
      }
      /* ---------- v441 3D 화면 ---------- */
      function draw3() {   // mecha3d.js 가 그린 그림을 깔아 줌. 못 그리면 false → 2D
        const g = G3();
        try {
          const me = P.find(f => f.mine), idle = phase === 'idle' && !P.length, l0 = P.some(f => f.team === 0 && !f.dead), l1 = P.some(f => f.team === 1 && !f.dead), res = P._result;
          const wt = phase === 'ko' || phase === 'over' ? (l0 !== l1 ? (l0 ? 0 : 1) : res && res.winner >= 0 ? res.winner : -1) : -1;
          const win = wt < 0 ? null : P.find(f => f.team === wt && !f.dead && f.mine) || P.find(f => f.team === wt && !f.dead) || null;
          const im = g.frame({ dt: phase === 'paused' ? 0 : dt3, phase, pick: phase === 'pick' ? cur + 1 : idle ? 1 + Math.floor(performance.now() / 5000) % ROBOTS.length : 0, P, B, MINES, ZONES, TUR, fx, intro, shake, myTeam: P.length ? myTeam() : 0, win, target: me && me.rb && !me.dead && (phase === 'fight' || phase === 'paused') ? nearest(me) : null, scale: Math.min(canvas.width, canvas.clientWidth ? canvas.clientWidth * (window.devicePixelRatio || 1) : canvas.width) / W });
          if (!im) return false; ctx.imageSmoothingEnabled = true; ctx.drawImage(im, 0, 0, W, H); return true;
        } catch (e) { g.state = 'fail'; g.err = String(e && e.stack || e); console.warn('[3D]', g.err); return false; }
      }
      function label3() {   // 3D 위에 얹는 글자: 이름 · 체력 · 피해 숫자
        const g = G3(), mt = myTeam();
        if (phase !== 'ko' && phase !== 'over') P.map(f => [f, f.rb && !f.dead ? g.project(f.x, f.y, g.top(f)) : null]).filter(q => q[1] && q[1][3] && !(q[0].cloak > 0 && q[0].team !== mt)).filter(q => phase !== 'intro' || (q[1][0] > 30 && q[1][0] < W - 30 && q[1][1] > 110)).sort((a, b) => a[1][1] - b[1][1]).forEach(([f, [x, y]]) => {
          const bw = f.mine ? 66 : 56, X = clamp(x, bw / 2 + 4, W - bw / 2 - 4), Y = Math.max(X < 260 || X > W - 260 ? (P.length > 2 ? 136 : 92) : 74, y);
          ctx.fillStyle = 'rgba(8,12,30,.72)'; ctx.fillRect(X - bw / 2 - 2, Y - 13, bw + 4, 10); S.bar(ctx, X - bw / 2, Y - 11, bw, 6, f.hp / f.maxHp, TEAM_COL[f.team]);
          S.text(ctx, tagOf(f), X, Y - 22, f.mine ? 16 : 14, f.mine ? '#FFD23F' : '#FFFFFF');
          if (f.mine) { const ty = Y - 35 + Math.sin(frames / 7) * 2; ctx.fillStyle = '#FFD23F'; ctx.beginPath(); ctx.moveTo(X - 6, ty - 6); ctx.lineTo(X + 6, ty - 6); ctx.lineTo(X, ty + 2); ctx.closePath(); ctx.fill(); }
        });
        fx.forEach(p => { if (p.kind !== 'txt') return; if (p.y0 == null) { p.y0 = p.y; p.l0 = p.life; } const f = P.reduce((b, q) => { const d = q.rb ? Math.hypot(q.x - p.x, q.y - p.y0) : 1e9; return d < b[1] ? [q, d] : b; }, [null, 1e9])[0], gy = p.gy == null ? (p.gy = f && f.rb ? f.y : p.y0) : p.gy; const [x, y, , ok] = g.project(p.x, gy, 74 + (p.l0 - p.life) * 0.9); if (!ok) return; const k = p.l0 - p.life, big = 1 + Math.max(0, 1 - k / 7) * 0.7; ctx.globalAlpha = Math.min(1, p.life / 12); S.text(ctx, p.text, x + ((p.l0 * 7 + Math.round(p.x)) % 5 - 2) * 5, y - 18, 21 * big, p.color); });
        ctx.globalAlpha = 1;
      }
      function drawPick3() {   // 고르기: 왼쪽 카드 12장 · 오른쪽 실제 로봇과 설명
        const g = G3(), p = pickers()[pick], rb = ROBOTS[cur] || ROBOTS[0], KEY = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
        let gr = ctx.createLinearGradient(0, 0, 640, 0); gr.addColorStop(0, 'rgba(10,14,36,.86)'); gr.addColorStop(0.8, 'rgba(10,14,36,.62)'); gr.addColorStop(1, 'rgba(10,14,36,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, 640, H);
        S.text(ctx, (p ? p.name + ' · ' : '') + '로봇을 고르세요', 18, 26, 24, '#FFD23F', 'left');
        S.text(ctx, touch ? '한 번 누르면 살펴보기 · 한 번 더 누르면 출격' : '마우스를 올리면 살펴보기 · 클릭 또는 Enter 로 출격 · 방향키로 옮기기', 18, 52, 12.5, '#FFFFFF', 'left', 400);
        pickRects().forEach(r => {
          const b = r.rb, on = r.i === cur, alien = b.team === '제노 군단'; ctx.fillStyle = on ? (alien ? '#4A2F78' : '#28448C') : alien ? 'rgba(48,30,78,.92)' : 'rgba(24,38,82,.92)'; ctx.fillRect(r.x, r.y, r.w, r.h);
          const pic = g.portrait(b.id); if (pic) ctx.drawImage(pic, 0, 0, 168, 200, r.x + 3, r.y + 3, 85, 101); else drawCard(ctx, b, r.x + 6, r.y + 6, 78, 95);
          ctx.fillStyle = b.color; ctx.fillRect(r.x, r.y + r.h - 4, r.w, 4); ctx.strokeStyle = on ? '#FFD23F' : 'rgba(150,175,255,.45)'; ctx.lineWidth = on ? 4 : 1.5; ctx.strokeRect(r.x, r.y, r.w, r.h);
          S.text(ctx, b.name, r.x + 129, r.y + 30, 16, '#FFFFFF'); S.text(ctx, b.role, r.x + 129, r.y + 52, 12.5, '#FFE48A', 'center', 400); S.text(ctx, '체력 ' + b.hp, r.x + 129, r.y + 72, 12, '#BFE6FF', 'center', 400); if (!touch) S.text(ctx, KEY[r.i], r.x + r.w - 11, r.y + 12, 12, '#FFD23F');
        });
        // 오른쪽: 이름표와 무기 설명
        S.text(ctx, rb.name, 758, 40, 38, '#FFFFFF'); S.text(ctx, rb.team + ' · ' + rb.role, 758, 72, 15, '#FFE48A');
        ctx.fillStyle = 'rgba(10,14,36,.8)'; ctx.fillRect(572, 362, 374, 170); ctx.fillStyle = rb.color; ctx.fillRect(572, 362, 5, 170);
        S.text(ctx, rb.desc, 586, 378, 12, '#FFFFFF', 'left', 400);
        rb.w.forEach((w, k) => { const y = 401 + k * 22 + (k > 2 ? 5 : 0); ctx.fillStyle = w.ult ? '#FFD23F' : w.col; ctx.fillRect(586, y - 9, 20, 18); S.text(ctx, touch ? String(k + 1) : KEYN[k], 596, y, 13, '#1D2340'); S.text(ctx, w.name, 612, y, w.name.length > 7 ? 12 : 13.5, w.ult ? '#FFD23F' : k > 2 ? '#8FF0FF' : '#FFE48A', 'left'); S.text(ctx, w.tip.replace(/ \(풀린.*/, ''), 722, y, 12, '#FFFFFF', 'left', 400); });
      }
      function hud() {
        const me = P.find(f => f.mine);
        // 위쪽: 팀별 로봇 카드 (이름 · 체력 · 에너지)
        P.forEach((f, idx) => {
          if (!f.rb) return;
          const side = f.team, row = P.filter((q, j) => q.team === side && j < idx).length, bw = 200;
          const x = side === 0 ? 14 : W - 14 - bw, y = 10 + row * 44;
          ctx.fillStyle = 'rgba(11,14,34,.72)'; ctx.fillRect(x, y, bw, 38);
          if (f.mine) { ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 2; ctx.strokeRect(x, y, bw, 38); }
          if (f.dead) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x, y, bw, 38); S.text(ctx, '격파됨', x + bw / 2, y + 22, 12, '#FF8A8A'); }
          S.text(ctx, f.name + ' · ' + f.rb.name, side === 0 ? x + 6 : x + bw - 6, y + 9, 12, f.mine ? '#FFD23F' : '#FFFFFF', side === 0 ? 'left' : 'right');
          S.bar(ctx, x + 6, y + 19, bw - 12, 7, f.hp / f.maxHp, f.hp / f.maxHp > 0.3 ? TEAM_COL[side] : '#FFD23F');
          S.bar(ctx, x + 6, y + 30, bw - 12, 3, f.en / 100, '#7FE3FF');
        });
        // 가운데 시간
        ctx.fillStyle = 'rgba(11,14,34,.8)'; ctx.fillRect(W / 2 - 40, 10, 80, 46); ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3; ctx.strokeRect(W / 2 - 40, 10, 80, 46);
        S.text(ctx, String(timeLeft), W / 2, 34, 28, timeLeft <= 10 ? '#FF5A5F' : '#fff');
        cutIn();
        // 아래쪽: 내 무기 3개 + 스킬 3개 (다시 쓰기까지 남은 시간)
        if (me && me.rb && !touch && !me.dead) {
          const bw = 101, gap = 6, x0 = (W - (bw * NW + gap * (NW - 1) + 12)) / 2;
          me.rb.w.forEach((w, k) => {
            const x = x0 + k * (bw + gap) + (k > 2 ? 12 : 0), y = H - 52, h = 44, left = me.cd[k], cdr = left > 0 ? Math.min(1, left / w.cd) : 0, poor = me.en < w.en, on = !cdr && !poor;
            ctx.fillStyle = 'rgba(11,14,34,.84)'; rr(x, y, bw, h, 9); ctx.fill();
            if (k > 2) { const gr = ctx.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, w.col); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.save(); ctx.globalAlpha = on ? 0.38 : 0.12; ctx.fillStyle = gr; ctx.fill(); ctx.restore(); }
            if (cdr > 0) { ctx.save(); rr(x, y, bw, h, 9); ctx.clip(); ctx.fillStyle = 'rgba(2,4,16,.55)'; ctx.fillRect(x, y, bw * cdr, h); ctx.fillStyle = w.col; ctx.fillRect(x, y + h - 4, bw * (1 - cdr), 4); ctx.restore(); }
            const pulse = w.ult && on ? 0.6 + 0.4 * Math.sin(performance.now() / 160) : 1; ctx.save(); ctx.globalAlpha = pulse; ctx.strokeStyle = on ? (w.ult ? '#FFD23F' : w.col) : 'rgba(120,150,255,.45)'; ctx.lineWidth = w.ult && on ? 3 : 1.6; rr(x, y, bw, h, 9); ctx.stroke(); ctx.restore();
            ctx.fillStyle = on ? (w.ult ? '#FFD23F' : w.col) : '#33437F'; ctx.beginPath(); ctx.arc(x + 15, y + 14, 10, 0, Math.PI * 2); ctx.fill(); S.text(ctx, KEYN[k], x + 15, y + 14.5, 13, on ? '#1D2340' : '#BFD0FF');
            const nm = w.name.length > 6 ? 10.5 : 12; S.text(ctx, w.name, x + 28 + (bw - 32) / 2, y + 14, nm, on ? '#FFFFFF' : '#BFD0FF');
            S.text(ctx, left > 0 ? Math.ceil(left / 60) + '초' : (w.ult && on ? '필살기 준비!' : '에너지 ' + w.en), x + bw / 2, y + 31, 11, left > 0 ? '#FFE48A' : poor ? '#FF8A8A' : w.ult ? '#FFE45C' : '#7FE3FF', 'center', 400);
          });
        }
      }
      function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
      // v443 필살기 이름 띠: 쓴 로봇 얼굴과 이름이 옆에서 미끄러져 들어옴
      function cutIn() {
        const e = fx.filter(p => p.kind === 'cut').pop(), f = e && P[e.i]; if (!f || !f.rb) return; const w = f.rb.w[e.k]; if (!w) return;
        const t = 1 - e.life / 72, inn = 1 - Math.pow(1 - clamp(t / 0.16, 0, 1), 3), out = clamp((t - 0.78) / 0.22, 0, 1), L = f.team === 0, bw = 330, X = (L ? -bw + bw * inn : W - bw * inn) + (L ? -1 : 1) * out * out * bw, Y = n > 2 ? 104 : 66, h = 64, sk = 26, D = L ? 1 : -1, ox = L ? X : X + bw;
        ctx.save(); ctx.globalAlpha = 1 - out; ctx.beginPath(); ctx.moveTo(ox, Y); ctx.lineTo(ox + D * bw, Y); ctx.lineTo(ox + D * (bw - sk), Y + h); ctx.lineTo(ox, Y + h); ctx.closePath();
        const gr = ctx.createLinearGradient(ox, 0, ox + D * bw, 0); gr.addColorStop(0, w.col); gr.addColorStop(0.42, '#2A1F6B'); gr.addColorStop(1, 'rgba(12,14,44,.82)'); ctx.fillStyle = gr; ctx.fill(); ctx.save(); ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,.16)'; for (let k = 0; k < 7; k++) { const q = ((t * 2.4 + k / 7) % 1) * (bw + 120) - 60; ctx.save(); ctx.translate(ox + D * q, Y); ctx.transform(1, 0, -0.4 * D, 1, 0, 0); ctx.fillRect(0, 0, 3 + (k % 3) * 7, h); ctx.restore(); }
        const pic = on3() && G3().portrait(f.rid); if (pic) ctx.drawImage(pic, 10, 0, 148, 118, L ? ox + 2 : ox - 92, Y - 4, 90, 72); else drawCard(ctx, f.rb, L ? ox + 8 : ox - 84, Y + 2, 76, 60);
        ctx.restore(); ctx.fillStyle = '#FFD23F'; ctx.fillRect(L ? ox : ox - bw, Y - 3, bw, 3); ctx.fillRect(L ? ox : ox - bw + sk, Y + h, bw - sk, 3);
        const cx = ox + D * 200; S.text(ctx, f.rb.name + ' 필살기', cx, Y + 16, 12, '#FFE48A'); S.text(ctx, w.name, cx, Y + 40, w.name.length > 7 ? 21 : 25, '#FFFFFF'); ctx.restore();
      }
      function hudTouch() {
        const me = P.find(f => f.mine);
        if (!me || !me.rb || me.dead) return;
        touch.buttons.forEach(bt => {
          const k = /^me\.w\d$/.test(bt.id) ? +bt.id.slice(4) - 1 : -1; if (k < 0) return;
          const w = me.rb.w[k], cdr = me.cd[k] > 0 ? Math.min(1, me.cd[k] / w.cd) : 0, poor = me.en < w.en, on = !cdr && !poor;
          if (cdr > 0) { ctx.fillStyle = 'rgba(2,4,20,.62)'; ctx.beginPath(); ctx.moveTo(bt.x, bt.y); ctx.arc(bt.x, bt.y, bt.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cdr); ctx.closePath(); ctx.fill(); if (k > 2) S.text(ctx, Math.ceil(me.cd[k] / 60) + '초', bt.x, bt.y - 20, 13, '#FFE48A'); }
          ctx.strokeStyle = poor ? '#FF5A5F' : on && w.ult ? '#FFD23F' : w.col; ctx.lineWidth = on && w.ult ? 6 : 4; ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, Math.PI * 2); ctx.stroke();
          S.text(ctx, w.name, bt.x, bt.y + 21, w.name.length > 6 ? 10 : 12, '#FFFFFF');
        });
      }
      function drawPick() {
        ctx.fillStyle = 'rgba(11,14,34,.78)'; ctx.fillRect(0, 0, W, H);
        const p = pickers()[pick];
        S.text(ctx, (p ? p.name : '') + ' · 로봇을 고르세요', W / 2, 40, 28, '#FFD23F');
        S.text(ctx, touch ? '한 번 누르면 아래에 설명 · 같은 카드를 한 번 더 누르면 출격' : '마우스를 올리면 아래에 설명 · 클릭 또는 Enter 로 출격 · 방향키로 옮기기 · 숫자 1~9, 0(10), -(11), =(12)', W / 2, 76, 14, '#fff', 'center', 400);
        const KEY = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
        pickRects().forEach(r => {
          const rb = r.rb, alien = rb.team === '제노 군단', on = r.i === cur;
          ctx.fillStyle = on ? (alien ? '#33244F' : '#22305C') : alien ? '#1E1630' : '#141C38'; ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.fillStyle = rb.color; ctx.fillRect(r.x, r.y, r.w, 5);
          ctx.strokeStyle = on ? '#FFD23F' : rb.color; ctx.lineWidth = on ? 4 : 2; ctx.strokeRect(r.x, r.y, r.w, r.h);
          drawCard(ctx, rb, r.x + 4, r.y + 9, 74, 106);
          S.text(ctx, rb.name, r.x + 84, r.y + 22, 16, '#FFFFFF', 'left');
          if (!touch) S.text(ctx, KEY[r.i], r.x + r.w - 12, r.y + 20, 13, '#FFD23F');
          S.text(ctx, rb.role + ' · 체력 ' + rb.hp, r.x + 84, r.y + 42, 11, rb.color, 'left', 400);
          rb.w.slice(0, 3).forEach((w, k) => S.text(ctx, (k + 1) + ' ' + w.name, r.x + 84, r.y + 64 + k * 18, 11, '#D9DEF2', 'left', 400));
        });
        // 아래: 고른 칸 로봇 설명
        const rb = ROBOTS[cur];
        if (rb) {
          S.text(ctx, rb.name + ' (' + rb.team + ') — ' + rb.desc, W / 2, 503, 13, '#FFE45C', 'center', 400);
          S.text(ctx, rb.w.slice(3).map((w, k) => (touch ? k + 4 : KEYN[k + 3]) + ' ' + w.name + ': ' + w.tip).join('   ·   '), W / 2, 524, 12, '#D9DEF2', 'center', 400);
        }
      }
      function loop(ts) {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts; dt3 = dt;
        // v210: 화면 빠르기(60·120·144Hz)와 상관없이 1초 = 60틱 (예전엔 한 화면마다 최소 1틱이라 120Hz 에서 2배 빨랐음)
        tickAcc = Math.min(3.25, tickAcc + dt * 60); let k = Math.floor(tickAcc + 0.25); tickAcc -= k;
        if (!isHost()) { if (phase !== 'over') { clientPose(); clientInput(); } }
        else if (phase === 'intro') { intro -= k; if (intro <= 0) { phase = 'fight'; banner = null; } }
        else if (phase === 'fight') { let n = k; while (n-- > 0 && phase === 'fight') step(); }   // v291: k 를 그대로 둬야 아래에서 효과·흔들림·알림이 줄어듦 (전에는 싸우는 동안 효과가 안 사라지고 쌓였음)
        else if (phase === 'ko') { for (let i = 0; i < k && phase === 'ko'; i++) if (--slow <= 0) finish(); }
        if (net && net.host && phase !== 'over' && phase !== 'pick' && phase !== 'waitpick' && ts - net.lastSnap >= SNAP_MS) { net.lastSnap = ts; hostSnap(); }
        for (let i = 0; i < k && phase !== 'paused'; i++) {   // v443 일시정지하면 효과도 멈춤
          if (shake > 0) shake -= 1;
          if (banner && banner.t < 999) banner.t--;
          fx.forEach(p => { if (p.kind === 'dot') { p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.vy *= 0.92; } else if (p.kind === 'txt') p.y -= 0.7; p.life--; });
        }
        fx = fx.filter(p => p.life > 0);
        render();
        // v441 느리면 3D 를 저절로 가볍게 (2.5초씩 재어서). 가운데 값으로 재서 잠깐 멈칫한 것에는 속지 않음
        if (on3() && phase === 'fight' && !(window.__GOGO_QA && window.__GOGO_QA.mecha3dSoft)) {
          const gap = ts - last3; if (gap < 500 && document.hasFocus()) { fpsA.push(gap); fpsT += gap; }
          if (fpsT > 2500) { const fps = 1000 / fpsA.sort((a, b) => a - b)[fpsA.length >> 1], g = G3(); if (fps < [44, 38, 27][g.lv]) g.slower(); fpsT = 0; fpsA = []; }
        }
        last3 = ts;
      }
      const offImg = S.onImages(render);
      render(); raf = requestAnimationFrame(loop);
      if (window.__GOGO_QA) window.__GOGO_QA.mecha = {   // 시험용
        get: () => ({ phase, P, B, MINES, ZONES, TUR, fx, timeLeft, frames, intro, cur }), choose, render, input, step, theme: t => { themeNo = t; G3().setTheme(t); }, set: fn => fn({ P, B, MINES, ZONES, TUR, fx }), fire: (i, k, lv) => fire(P[i], k, lv || 0), hurt: (i, d) => hurt(P[i], d, P[i ? 0 : 1], {}),
        adv(n, ms) { let t = last || 1000; for (let i = 0; i < n; i++) { t += ms || 16.6667; loop(t); } }, ai: i => { P[i].human = false; }, setRobot: (i, id) => setRobot(P[i], id) };

      return {
        get state() { return phase === 'over' ? 'over' : phase === 'idle' ? 'ready' : 'playing'; },
        start(o) {
          o = o || {}; mode = o.mode === 'online' ? 'online' : 'ai'; level = o.level || 'normal'; n = o.players === 4 ? 4 : 2;
          const meName = S.myName();
          net = null; P = []; B = []; MINES = []; ZONES = []; TUR = []; skill.reset(); cur = 0; lastTap = -1;
          if (mode === 'online') {
            const roster = o.roster || [], order = S.slotOrder(n);
            net = { host: !!o.host, sm: S.smoother(SNAP_MS), fx: [], lastSnap: 0, lastKey: -1, lastSent: 0, snapAt: 0 };
            for (let slot = 0; slot < n; slot++) {
              const ri = order.indexOf(slot), r = ri >= 0 ? roster[ri] : null, mine = ri === o.me;
              const f = r ? robot(slot, mine ? meName : r.nick, true, mine) : robot(slot, '컴퓨터', false);
              if (r && !mine) { f.netId = r.id; f.remote = net.host ? {} : null; if (!net.host) f.human = false; }
              P.push(f);
            }
          } else {
            for (let slot = 0; slot < n; slot++) P.push(slot === 0 ? robot(0, meName, true, true) : robot(slot, n > 2 && S.teamOf(slot, n) === 0 ? '우리 편 CPU' : 'CPU' + (n > 2 ? ' ' + (slot - 1) : ''), false));
          }
          // v441 전장: 온라인은 모두 같은 곳(참가한 사람으로 정함), AI 대전은 판마다 바뀜
          plays++; themeNo = 1 + (mode === 'online' ? (o.roster || []).map(r => String(r && r.id || '')).sort().join('').split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) : plays) % 3;
          if (G3()) { if (G3().state === 'ok') G3().reset(); G3().setTheme(themeNo); }
          timeLeft = cfg().timeLimit || 120; frames = 0; fx = []; banner = null; pick = 0; phase = 'pick'; P._result = null; shake = 0;
          clock.reset(); clock.start(); hooks.onState('playing'); hooks.onButtons(pauseBtn()); status(); render();
          if (touch) setTimeout(() => { try { canvas.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* noop */ } }, 60);
        },
        remote(m) {   // v395 상대 신호가 이상해도(버전이 다른 기기 등) 그 판이 멈추지 않게: 모양이 틀린 신호는 버리고, 처리 중 오류도 막음
          if (!m || typeof m !== 'object') return;
          if ((m.k === 'st' && !(Array.isArray(m.p) && m.p.every(a => Array.isArray(a) && Array.isArray(a[9]) && Array.isArray(a[10])))) || (m.k === 'go' && !(Array.isArray(m.rb)))) return;
          try { this._remote(m); } catch (e) { console.warn('[net] 신호 처리 실패', e && e.message); }
        },
        _remote(m) {
          if (!m || !net) return;
          if (m.left) {
            if (m.wasHost && !net.host) { P._result = { winner: -1, ko: false, pct: [0, 0] }; return finish('방장이 나가서 경기가 끝났어요'); }
            const f = P.find(q => q.netId === m.left); if (f && net.host) { f.human = false; f.remote = null; f.name += '(CPU)'; hostTryGo(); }
            return;
          }
          if (net.host) {
            const f = P[m.s];
            if (m.k === 'in' && f && f.remote) { const ks = BITS; f.remote = {}; ks.forEach((k, i) => { f.remote[k] = !!(m.b & (1 << i)); }); }
            else if (m.k === 'pick' && f && !f.rid) { setRobot(f, m.v); hostTryGo(); }
            else if (m.k === 'resign' && f) { P._result = { winner: 1 - f.team, ko: false, pct: f.team === 0 ? [0, 100] : [100, 0] }; finish(f.name + ' 기권'); }
          } else {
            if (m.k === 'st') applySnap(m);
            else if (m.k === 'pick') { const f = P[m.s]; if (f) setRobot(f, m.v); }
            else if (m.k === 'go') { m.rb.forEach((v, i) => { if (P[i]) setRobot(P[i], v); }); if (phase === 'waitpick' || phase === 'pick') startIntro(); }
            else if (m.k === 'end') { P._result = m.r || { winner: -1, ko: false, pct: [0, 0] }; finish(m.why); }
          }
        },
        press(id) {
          if (id === 'pause') return togglePause();
          if (id === 'resign' && phase !== 'over' && phase !== 'idle') {
            if (online()) {
              const me = P.find(f => f.mine);
              if (net.host) { P._result = { winner: 1 - me.team, ko: false, pct: me.team === 0 ? [0, 100] : [100, 0] }; finish(me.name + ' 기권'); }
              else send({ k: 'resign', s: me.i });
              return;
            }
            phase = 'over'; clock.stop();
            const msg = '기권 · 컴퓨터 승';
            hooks.onTurn({ text: msg, side: -1 });
            hooks.onOver({ winner: 1, win: false, message: msg, moves: 0, duration_sec: clock.sec(), extra: { resigned: true } });
          }
        },
        togglePause, action() {},
        destroy() { cancelAnimationFrame(raf); input.off(); window.removeEventListener('keydown', onCode, true); if (touch) touch.off(); offImg(); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onHover); document.removeEventListener('visibilitychange', onVis); }
      };
    }
  };
})();
