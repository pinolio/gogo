/*
 * gogo?gogo! — skillcom RPG · 세계 그리기 (지도 만들기 · 지도/건물/몬스터/아바타+장비 그림)
 *   game.js 가 window.__GoRPGParts 로 가져다 씀
 *
 *  화면: 960 × 540 캔버스 (칸 32px) + 아래 메뉴 버튼 + 창(가방·마법·가게…) + 랭킹(레벨)
 *  캐릭터: 사이트 아바타 그대로 (GoAvatar). 장비는 아바타 위에 겹쳐 그림 → 가방 창 '장비 안보이기' 를 켜면
 *          그림만 숨기고 능력치는 그대로
 *  세계: data.js 의 MAPS (마을 9 + 사냥터 90, 왼쪽 끝 = 이전 지도, 오른쪽 끝 = 다음 지도)
 *  저장: 이 기기(localStorage) + 로그인하면 서버(game_saves 표 · supabase/rpg_v40.sql)
 *        둘 중 더 최근 것을 불러옴. 서버 표가 아직 없으면 이 기기에만 저장
 *  조작: WASD/방향키 이동 · Space/J 공격 · 1~4 마법 · Q/E 포션 · I 가방 · K 마법 · F/Enter 들어가기 · Esc 닫기
 *        휴대폰: 왼쪽 조이스틱, 오른쪽 공격·마법·포션 버튼 (캔버스 위에 그림)
 */
(function () {
  'use strict';
  const D = window.GoRPGData, AV = window.GoAvatar, Hub = window.GameHub, BGM = window.GoBGM;
  const CFG = window.GoSettings.get('rpg');
  const W = 960, H = 540, TS = 32;
  const SAVE_V = 1, GAME = 'rpg';
  const MAPBY = {}; D.MAPS.forEach(m => { MAPBY[m.id] = m; });

  /* ================= 작은 도구 ================= */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const fmtN = n => Math.round(n).toLocaleString('ko-KR');
  function seeded(seed) {
    let h = 2166136261; for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };

  /* ================= 지도 만들기 =================
   * 칸 값: 0 땅 · 1 길 · 2 장애물(큰) · 3 장애물(작은) · 4 물 · 5 꽃(지나갈 수 있음) · 6 건물 · 7 문 · 8 분수 · 9 대장간(v60) */
  /* v158 선생님 11/17: 마을을 넓게 (36×24 → 50×32칸). 자리 숫자는 예전 지도(36×24) 기준으로 적고 VX·VY 로 넓힘 (건물·소품 크기는 그대로) */
  const VKX = 50 / 36, VKY = 32 / 24, VX = x => Math.round(x * VKX), VY = y => Math.round(y * VKY), VXf = x => x * VKX, VYf = y => y * VKY;
  const SOLID = { 2: 1, 3: 1, 4: 1, 6: 1, 8: 1, 9: 1, 10: 1, 11: 1 };   // 9 = v60 대장간 · 10 = v80 진영 소품(천막·대포…) · 11 = v85 역참
  const mapCache = {}, MAPKEEP = 6;   // v389 최근 맵 4 → 6개 기억 (마을↔사냥터↔던전 오갈 때 다시 그리는 멈춤 줄이기)
  /* v120 연못 그림: t = 칸(32px) 지도 · W 물(못 지나감) · r 물가(지나감, 나무·꽃 안 놓음 = 칸 12) · . 빈칸 */
  /* v128 던전 입구 그림 (선생님 시안 · img/v79/dg_*.png, 칸에 맞춘 그림) · t: X 막힘(칸 10) · D 입구(칸 13, 지나감 · 나중에 다른 맵으로) · r 둘레(칸 12) · . 빈칸 */
  /* dg_kyoto = 교토 던전 성 (그림은 natcity.js 가 jp_castle2 로 세움) */
  /* v576 (선생님 12/31 "던전 모양으로 하고 던전 NPC 위치도 제대로"): 큰 고을 북쪽 길 끝의 던전 입구 건물 [그림, 이름, 불빛] · 문 칸(13)만 열려 있고 던전 지킴이는 문 옆 길 위에 섬 */
  const FORT = () => { const o = {}; [[D.JJ, 'dg_jj', '진주성 던전', '#5AB8FF'], [D.CJ, 'dg_cj', '탄금대 던전', '#5CF0DC'], [D.ND && D.ND.hg, 'dg_hg', '황산대첩 던전', '#FFD26A'], [D.DR, 'dg_dr', '동래성 던전', '#FF7A2A']].forEach(q => { if (q[0] && q[0].entry) o[q[0].entry] = q.slice(1); }); return o; };
  const FT = { w: 320, h: 140, n: 304, t: ['.XXXXXXXX.', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XXXXDDXXXX'] };
  const DUNGEON = {"dg_jj":FT,"dg_cj":FT,"dg_hg":FT,"dg_dr":FT,"dg_cave":{"w":224,"h":160,"n":244,"t":["..rXr..",".rXXXr.","rXXXXXr","rXXDXXr",".XXDXX."]},"dg_ruin":{"w":192,"h":192,"n":212,"dx":-16,"t":["......",".rXXr.",".XXXX.","XXXXXX","XXDXXX","rXDrXX"]},"dg_kyoto":{"w":448,"h":256,"t":["XXXXXXXXXXXXXX","XXXXXXXXXXXXXX","XXXXXXXXXXXXXX","XXXXXXXXXXXXXX","XXXXXXXXXXXXXX","XXXXXXXXXXXXXX","XXXXXXXXXXXXXX","XXXXXXDDXXXXXX"]}}, DUNGEON_KEYS = ['dg_cave', 'dg_ruin'];
  const POND = {"pond_s":{"w":81,"h":75,"t":["rr.","rWr","..."]},"pond_m":{"w":166,"h":129,"t":[".rrrr.","rWWWr.","rWWWr.","rrWr..","......"]},"pond_l":{"w":206,"h":189,"t":[".rrrrr.","rrWWWr.","rWWWWWr","rWWWWWr","rrWWWr.","rrrrrr."]}}, POND_KEYS = ['pond_s', 'pond_m', 'pond_l'], POND_REG = [0, 1, 2, 3, 4, 7];
  /* v144 성 그림을 선생님 그림(bld_castle.png 820×640)으로 바꿈 · 그림 폭 = 칸 폭 + 150 (예전 820×673 · +90)
   * v130 성(도원수 진영) 그림 의 문 자리 → 지도 좌표 (game.js drawObj 와 같은 크기·자리)
   *  A·B = 두 낮은 담 사이 통로가 성벽에 닿는 왼쪽·오른쪽 끝 · u = 통로가 뻗는 쪽(왼쪽 아래, 낮은 담과 나란히) · 박석 길과 들어가는 칸(문 칸)을 여기에 맞춤 */
  function castleGeo(b) {
    const G0 = b.geo || { iw: 820, ih: 640, A: [300, 527], B: [420, 535], u: [-142, 63] };   // v169 성마다 그림이 달라 문 자리도 그림마다 (data.js REGIONS[].castle)
    const ww = b.w * TS + 150, s = ww / G0.iw, L = (b.x + b.w / 2) * TS - ww / 2, T = (b.y + b.h) * TS + 6 - G0.ih * s;
    const P = (ix, iy) => [L + ix * s, T + iy * s];
    if (!G0.A) return { D: P(G0.D[0], G0.D[1]) };   // 문 앞 마당이 그림에 이미 있는 성: 들어가는 자리만
    return { A: P(G0.A[0], G0.A[1]), B: P(G0.B[0], G0.B[1]), u: [G0.u[0] * s, G0.u[1] * s] };   // v144 새 그림의 문 아래 양 끝   // A·B = 양쪽 낮은 담 사이 통로 안쪽 끝(성벽 밑)
  }
  /* v132 대왕 결전장: 선생님 그림 한 장(960×544 = 30×17칸)을 통째로 바닥으로 쓰는 지도 (지금 1-5 진광대왕 전)
   *  walk: [줄, 왼쪽 칸, 오른쪽 칸] 지나갈 수 있는 칸 (나머지 = 용암·벽 → 막힘, 칸 10) · start: 들어오는 자리(아래 가운데 좁은 길) · boss: 대왕이 서는 자리(위 해골 철문 앞) */
  const ARENA = {
    'h1-5': { img: 'arena_h1', walk: [[4, 10, 20], [5, 5, 23], [6, 4, 24], [7, 4, 24], [8, 3, 25], [9, 3, 25], [10, 3, 25], [11, 3, 25], [12, 3, 25], [13, 3, 25], [14, 4, 25], [15, 14, 16], [16, 14, 16]],
      start: [15.5, 13.8], boss: [15.5, 5.6], glows: [[19, 1.2, 110, '#FFB13D'], [6.7, 1, 70, '#FF6A3D'], [10.2, 0.8, 60, '#FF6A3D'], [24.3, 0.6, 60, '#FF6A3D'], [1.5, 11, 160, '#FF8A2A'], [28.5, 11, 160, '#FF8A2A'], [8, 16, 140, '#FF8A2A'], [23, 16, 140, '#FF8A2A']] },
    // v132 3-5 송제대왕 전 (한빙지옥): 30×17칸 · 얼음 바닥 전체 · 위 얼음 철문 · block = 그 안의 수정·깃발 자리
    'h3-5': { img: 'arena_h3', walk: [[4, 2, 23], [5, 1, 23], [6, 2, 28], [7, 2, 28], [8, 2, 28], [9, 1, 28], [10, 1, 28], [11, 2, 28], [12, 4, 26], [13, 4, 26], [14, 4, 26], [15, 4, 12], [15, 14, 26]],
      block: [[21, 13], [21, 14], [21, 15], [13, 15]],
      start: [15.5, 14.4], boss: [15.5, 5.2], noTint: true, glows: [[1.6, 6.7, 90, '#7FD8FF'], [10.3, 0.8, 70, '#7FD8FF'], [19.2, 1, 110, '#7FD8FF'], [3.5, 14, 90, '#7FD8FF'], [28.7, 12.5, 90, '#7FD8FF'], [6.7, 0.8, 60, '#7FD8FF'], [27, 2.4, 60, '#7FD8FF'], [25.5, 5, 90, '#BDEFFF']] },
    // v133 4-5 오관대왕 전 (검수지옥): 30×17칸 · 둘레 칼날 나무숲·용암 · 위 가시 철문 · 아래 가운데 흙길
    'h4-5': { img: 'arena_h4', walk: [[4, 10, 20], [5, 9, 20], [6, 7, 21], [7, 5, 24], [8, 5, 24], [9, 5, 24], [10, 5, 24], [11, 5, 24], [12, 5, 24], [13, 6, 23], [14, 8, 22], [15, 10, 18], [16, 13, 17]],
      start: [15, 14.6], boss: [15, 5.2], glows: [[12.2, 3.6, 100, '#FFB13D'], [17.8, 3.6, 100, '#FFB13D'], [3.5, 13, 140, '#FF6A2A'], [26.5, 9, 150, '#FF6A2A'], [7, 5.5, 120, '#FF6A2A'], [22, 5, 120, '#FF6A2A'], [8, 15.5, 120, '#FF6A2A'], [20, 15.5, 120, '#FF6A2A']] },
    // v133 5-5 염라대왕 전 (발설지옥): 4-5 와 같은 판 · 둘레 혀·업경대(거울) 6개·보라 독물 · 위 가시 철문
    'h5-5': { img: 'arena_h5', walk: [[4, 10, 20], [5, 9, 20], [6, 7, 21], [7, 5, 24], [8, 5, 24], [9, 5, 24], [10, 5, 24], [11, 5, 24], [12, 5, 24], [13, 6, 23], [14, 8, 22], [15, 10, 18], [16, 13, 17]],
      start: [15, 14.6], boss: [15, 5.2], noTint: true, glows: [[12.2, 3.6, 90, '#C86AFF'], [17.8, 3.6, 90, '#FF8A3D'], [6.8, 2.8, 90, '#8A7AFF'], [24.6, 2.8, 90, '#8A7AFF'], [2, 8, 90, '#8A7AFF'], [1.9, 14, 90, '#7FD8FF'], [27.7, 12.2, 90, '#C86AFF']] },
    // v133 6-5 변성대왕 전 (독사지옥): 4-5 와 같은 판 · 둘레 뱀·돌탑 · 초록 독물 · 위 가시 철문
    'h6-5': { img: 'arena_h6', walk: [[4, 10, 20], [5, 9, 20], [6, 7, 21], [7, 5, 24], [8, 5, 24], [9, 5, 24], [10, 5, 24], [11, 5, 24], [12, 5, 24], [13, 6, 23], [14, 8, 22], [15, 10, 18], [16, 13, 17]],
      start: [15, 14.6], boss: [15, 5.2], noTint: true, glows: [[12.2, 3.6, 90, '#5AFF6A'], [17.8, 3.6, 90, '#C86AFF'], [3.5, 9, 110, '#5ADC6A'], [27, 7, 110, '#5ADC6A'], [8, 15.5, 110, '#5ADC6A'], [21, 15.5, 110, '#5ADC6A']] },
    // v133 7-5 태산대왕 전 (거해지옥): 30×17칸 · 쇠판 바닥 · 둘레 톱니바퀴 · 꺾인 용암 줄기 2개 · 아래 가운데 나무 문
    'h7-5': { img: 'arena_h7', walk: [[4, 9, 20], [5, 9, 20], [6, 6, 23], [7, 6, 23], [8, 4, 23], [9, 4, 23], [10, 4, 23], [11, 6, 23], [12, 6, 23], [13, 8, 23], [14, 8, 25]],
      start: [14.6, 14.4], boss: [15, 5.3], noTint: true, glows: [[11, 3.2, 110, '#FFB13D'], [19, 3.2, 110, '#FFB13D'], [6, 5.5, 110, '#FFA02A'], [5, 12.5, 110, '#FFA02A'], [24.7, 8, 120, '#FFA02A'], [26.5, 13.5, 110, '#FFA02A'], [3, 7.2, 60, '#FFA02A']] },
    // v133 8-5 평등대왕 전 (철상지옥): 30×17칸 · 달군 쇠 격자 바닥 · 둘레 불길·쇠 우리 · 위 철문 앞 화로 2
    'h8-5': { img: 'arena_h8', walk: [[4, 10, 20], [5, 7, 21], [6, 5, 25], [7, 5, 25], [8, 5, 25], [9, 5, 25], [10, 5, 25], [11, 5, 25], [12, 5, 25], [13, 5, 25], [14, 7, 23], [15, 11, 18]],
      block: [[11, 4], [18, 4]],
      start: [15, 14.4], boss: [15, 5.3], noTint: true, glows: [[11.2, 3.2, 110, '#FFB13D'], [18.3, 3.2, 110, '#FFB13D'], [12.2, 16, 90, '#FFB13D'], [17.8, 16, 90, '#FFB13D'], [3.5, 9, 150, '#FF7A2A'], [26.5, 9, 150, '#FF7A2A'], [8, 4, 120, '#FF7A2A'], [22, 4, 120, '#FF7A2A']] },
    // v133 9-5 도시대왕 전 (풍도지옥): 30×17칸 · 회오리 모래 바닥 (가운데 용암 조각·덤불은 그림에서 지움) · 둘레 칼날 나무·용암·혀 · 위 철문
    'h9-5': { img: 'arena_h9', walk: [[4, 13, 16], [5, 10, 20], [6, 7, 23], [7, 7, 24], [8, 5, 24], [9, 5, 24], [10, 5, 25], [11, 6, 25], [12, 6, 25], [13, 7, 23], [14, 10, 21], [15, 12, 19], [16, 13, 18]],
      start: [15.5, 14.4], boss: [15.5, 5.6], noTint: true, glows: [[11.8, 3.2, 100, '#FFB13D'], [18.2, 3.2, 100, '#FFB13D'], [7, 5, 120, '#FF6A2A'], [24, 5.5, 120, '#FF6A2A'], [3, 9, 140, '#FF6A2A'], [26, 8.5, 110, '#FF6A2A'], [7, 14.5, 110, '#FF6A2A'], [23, 14.5, 110, '#FF6A2A']] },
    // v133 10-5 오도전륜대왕 전 (흑암지옥): 30×17칸 · 마법진 5개 바닥 · 둘레 윤회의 바퀴·보라 불길 · 위 가시 철문 · 아래 기둥 사이 길
    'h10-5': { img: 'arena_h10', walk: [[4, 13, 16], [5, 11, 19], [6, 9, 22], [7, 6, 24], [8, 4, 25], [9, 5, 24], [10, 6, 24], [11, 6, 23], [12, 7, 22], [13, 12, 17], [14, 12, 17], [15, 13, 16], [16, 13, 16]],
      start: [15, 14.4], boss: [15, 6], noTint: true, glows: [[12, 3.2, 110, '#C86AFF'], [18, 3.2, 110, '#5AFF8A'], [12.7, 15, 90, '#FFB13D'], [17.3, 15, 90, '#FFB13D'], [7, 5.5, 130, '#C86AFF'], [23, 5.5, 130, '#C86AFF'], [6, 12, 130, '#C86AFF'], [24, 12, 130, '#C86AFF'], [15, 10.6, 120, '#B48CFF'], [3.7, 5.8, 60, '#FFB13D'], [26.2, 5.8, 60, '#FFB13D']] },
    // v132 2-5 초강대왕 전 (화탕지옥): 1024×704 = 32×22칸 (화면보다 조금 커서 살짝 따라 움직임) · 네 귀퉁이 가마솥 · 위 가시 철문
    'h2-5': { img: 'arena_h2', w: 32, h: 22, walk: [[5, 13, 19], [6, 12, 20], [7, 10, 22], [8, 8, 25], [9, 7, 26], [10, 6, 27], [11, 6, 27], [12, 6, 27], [13, 6, 26], [14, 7, 25], [15, 8, 24], [16, 9, 23]],
      start: [16, 15.8], boss: [16, 6.6], glows: [[12.4, 4.2, 90, '#FFB13D'], [19.5, 4.2, 90, '#FFB13D'], [6.5, 3.5, 120, '#FF6A2A'], [28.5, 3.5, 120, '#FF6A2A'], [3.5, 18, 120, '#FF6A2A'], [28.5, 18.3, 120, '#FF6A2A'], [3, 12, 150, '#FF8A2A'], [16, 20.5, 170, '#FF8A2A'], [29, 8, 140, '#FF8A2A']] }
  };
  function arenaMap(id) {
    const A = ARENA[id], M = MAPBY[id], R = D.REGIONS[M.region], w = A.w || 30, h = A.h || 17, t = new Uint8Array(w * h).fill(10);
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 10 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
    A.walk.forEach(([y, x0, x1]) => { for (let x = x0; x <= x1; x++) set(x, y, 0); });
    (A.block || []).forEach(([x, y]) => set(x, y, 10));
    const map = { id, M, R, w, h, t, at, set, mid: 9, arena: true, buildings: [], doors: [], spawns: [], ponds: [], water: [], objs: [], exitL: null, exitR: null,
      glows: A.glows.map(([x, y, r, col]) => ({ x: x * TS, y: y * TS, r, col })) };
    map.startL = map.startR = { x: A.start[0] * TS, y: A.start[1] * TS };
    map.bossAt = { x: A.boss[0] * TS, y: A.boss[1] * TS }; map.noTint = !!A.noTint;   // noTint: 저승 붉은 기운을 덮지 않음 (얼음 결전장)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!SOLID[at(x, y)]) map.spawns.push({ x: (x + 0.5) * TS, y: (y + 0.8) * TS });
    const [c, x] = mk(w * TS, h * TS);
    const paint = () => { const im = img79(A.img); if (im) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w * TS, h * TS); return; }
      x.fillStyle = '#3A1810'; x.fillRect(0, 0, w * TS, h * TS); x.fillStyle = '#E8601A'; for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (SOLID[at(xx, yy)]) x.fillRect(xx * TS, yy * TS, TS, TS); };
    paint(); if (!img79(A.img)) img79(A.img, paint);   // 그림이 늦게 오면 같은 캔버스에 다시 그림
    map.ground = c; map.mini = c;
    mapCache[id] = map; const ids = Object.keys(mapCache); if (ids.length > MAPKEEP) delete mapCache[ids[0]];
    return map;
  }
  /* ================= v134 메이커 지도 → 실제 게임 연결 =================
   *  공식 맵(rpg_maps 표)을 게임 시작 때 불러와 MAPBY 에 '특별 지역'(custom)으로 등록
   *  · def.pub = 공개 (끄면 관리자만 들어감 · 시험용)
   *  · def.exits {u,d,l,r: 갈 맵} → 갈 맵의 반대쪽 가장자리에 길이 자동으로 뚫려 돌아올 수 있음 (양쪽 연결)
   *    (갈 맵의 왼쪽·오른쪽에 원래 출구가 있으면 위·아래로 비켜서 뚫음 · 마을·저승은 한쪽으로만 감)
   *  · def.dungeons [{k,x,y,to}] → 던전 입구 문 칸(13)을 밟으면 갈 맵으로 · 갈 맵의 아래 가장자리에 돌아오는 길
   *  · def.mons { mob, mob2, boss: 사냥터 아이디(그 사냥터의 몬스터), lv, n } → 나오는 몬스터
   *  · v143 def.mons { list: [{ f: 사냥터 아이디, lv, n }] (몬스터마다 레벨·마릿수), boss, bossLv } — 예전 모양도 그대로 읽음 */
  const OPP = { u: 'd', d: 'u', l: 'r', r: 'l' }, CUSTOM = {}, LINKS = {};
  const fieldMon = id => { const F = MAPBY[id]; return F && F.kind === 'field' && !F.custom && !F.hell && F.mon ? F : null; };
  function registerCustom(rows, admin) {
    Object.keys(CUSTOM).forEach(id => { delete MAPBY[id]; delete CUSTOM[id]; });
    Object.keys(LINKS).forEach(k => { delete LINKS[k]; });
    Object.keys(mapCache).forEach(k => { delete mapCache[k]; });
    const list = [];
    (rows || []).concat(D.SASIN && D.SASIN.on ? D.SASIN.rows : [], D.YS && D.YS.on ? D.YS.rows : [], D.JJ && D.JJ.on ? D.JJ.rows : [], D.CJ && D.CJ.on ? D.CJ.rows : [], D.DR && D.DR.on ? D.DR.rows : [], D.BS && D.BS.on ? D.BS.rows : [], D.TG && D.TG.on ? D.TG.rows : [], ...D.ND_KEYS.map(k => D.ND[k].rows)).forEach(r => {   // v321 최종 던전 「시간의 틈」 (관리자만)
        // v269 탄금대 용소 (관리자만)   // v224 진주성 던전 (pub:false = 관리자만)   // v172 이순신 장군님 던전(관리자만 · pub:false)   // v150 숨은 던전 '사신의 땅' 20장은 늘 함께 등록
      const d = r && r.data, w = d && +d.w, h = d && +d.h;
      if (!d || !(w >= 20 && w <= 80 && h >= 14 && h <= 60) || !Array.isArray(d.t) || d.t.length !== w * h) return;
      if (!/^[a-z0-9_-]{2,40}$/.test(r.id) || MAPBY[r.id]) return;   // 게임에 원래 있는 맵 아이디(f1·v1…)는 덮어쓰지 않음
      // v182 선생님 11/23 11:33: 이순신 장군님 던전 공개 (예전 v174: 관리자 '파워복복'만)
      if (!d.pub && !admin) return;
      const mo = d.mons || {}, region = clamp(Math.floor(+d.region || 0), 0, D.REGIONS.length - 1), LV = v => clamp(Math.floor(+v || 1), 1, d.tg ? 1500 : d.bs ? 1100 : d.dr ? 1000 : d.nk ? D.ND[d.nk].lv.boss : d.cj ? 800 : d.jj ? 700 : d.ys ? 520 : d.sx ? 400 : D.MAX_LV);   /* v150 사신의 땅 Lv.150 */
      let list = [], boss = null, bossLv = 1;
      if (Array.isArray(mo.list)) {   // v143 몬스터마다 레벨·마릿수 (합쳐서 30마리까지) · v325 e.name = 이 맵에서만 다른 이름
        let left = 30;
        mo.list.slice(0, 6).forEach(e => { const F = e && fieldMon(e.f); if (!F) return; const n = clamp(Math.floor(+e.n || 0), 0, left), fm = F.dgm || F.mon; left -= n; if (n) list.push({ mon: e.name || e.as ? Object.assign({}, fm, e.name ? { name: e.name } : {}, e.as) : fm, lv: LV(e.lv || F.rec), n, F }); });
        boss = fieldMon(mo.boss); if (boss) bossLv = LV(mo.bossLv || boss.rec + 2);
      } else {   // v134 예전 모양: 몬스터 + 섞일 몬스터(3마리 중 1마리) · 레벨 하나
        const mob = fieldMon(mo.mob), mob2 = fieldMon(mo.mob2); boss = fieldMon(mo.boss);
        const lv = LV(mo.lv || (mob ? mob.rec : boss ? boss.rec : 1)), n = clamp(Math.floor(mo.n == null ? 18 : +mo.n || 0), 0, 30);
        if (mob) list.push({ mon: mob.mon, lv, n: mob2 ? n - Math.floor(n / 3) : n, F: mob, old: true });
        if (mob2) list.push({ mon: mob2.mon, lv, n: mob ? Math.floor(n / 3) : n, F: mob2, old: true });
        if (boss) bossLv = lv + 2;
      }
      const first = list[0] ? list[0].F : boss, lvs = list.map(e => e.lv).concat(boss ? [bossLv] : []);
      const M = { id: r.id, kind: 'field', custom: true, test: !d.pub, region, name: String(r.name || r.id).slice(0, 30), rec: lvs.length ? Math.max(...lvs) : 1, boss: !!boss,
        monList: list.map(e => ({ mon: e.mon, lv: e.lv, n: e.n, old: !!e.old })), bossMon: boss ? boss.mon : null, bossLv,
        lvMin: lvs.length ? Math.min(...lvs) : 1, dropR: first ? first.region : region, dropNo: first ? first.no : 1, def: d };
      if (d.sx) { M.sx = d.sx; M.solo = !!d.solo; M.tex = d.tex; M.rec = M.lvMin = +d.rec || M.rec; }
      if (d.ys) { M.ys = d.ys; M.yi = d.yi; M.solo = true; M.rec = M.lvMin = +d.rec || M.rec; }
      if (d.cj) { M.cj = d.cj; M.ci = d.ci; M.solo = true; M.rec = M.lvMin = +d.rec || M.rec; }   // v269 탄금대 용소 (혼자)
      if (d.nk) { M.nk = d.nk; M.nd = d.nd; M.ni = d.ni; M.solo = true; M.rec = M.lvMin = +d.rec || M.rec; }   // 새 던전 (newdg.js)
      if (d.dr) { M.dr = d.dr; M.di = d.di; M.solo = true; M.rec = M.lvMin = +d.rec || M.rec; }   // v301 동래성 던전 (혼자 · 관리자만)
      if (d.tg) { M.tg = d.tg; M.ti = d.ti; M.orb = d.orb; M.solo = true; M.rec = M.lvMin = +d.rec || M.rec; }   // v321 최종 던전 「시간의 틈」 (혼자 · 관리자만)
      if (d.bs) { M.bs = d.bs; M.bi = d.bi; M.solo = true; M.rec = M.lvMin = +d.rec || M.rec; }   // v309 부산 반격의 시간 던전 (혼자 · 관리자만)
      if (d.jj) { M.jj = d.jj; M.ji = d.ji; M.solo = true; M.rec = M.lvMin = +d.rec || M.rec; }   // v224 진주성 던전 (혼자)   // v172 이순신 장군님 던전 (혼자 · 다른 사람 안 보임)   // v150 사신의 땅
      CUSTOM[M.id] = M; MAPBY[M.id] = M; list.push(M);
    });
    const add = (to, L) => { (LINKS[to] = LINKS[to] || []).push(L); };
    const back = T => T && T.kind === 'field' && !T.hell;   // 돌아오는 길을 뚫을 수 있는 맵 (사냥터·특별 지역)
    list.forEach(M => {
      const ex = M.def.exits || {};
      Object.keys(ex).forEach(s => { const T = MAPBY[ex[s]]; if (!OPP[s] || !back(T) || T.id === M.id || M.def.noBack) return; if (T.custom && (T.def.exits || {})[OPP[s]] === M.id) return; add(T.id, { side: OPP[s], to: M.id }); });
      (M.def.dungeons || []).forEach(dg => { const T = MAPBY[dg.to]; if (!back(T) || T.id === M.id) return; if (T.custom && (T.def.exits || {}).d === M.id) return; add(T.id, { side: 'd', to: M.id, dg: true }); });
    });
    if (D.YS && MAPBY[D.YS.entry] && MAPBY[D.YS.home]) add(D.YS.home, { side: 'd', to: D.YS.entry });
    if (D.JJ && MAPBY[D.JJ.entry] && MAPBY[D.JJ.home]) add(D.JJ.home, { side: 'u', to: D.JJ.entry });
    if (D.CJ && MAPBY[D.CJ.entry] && MAPBY[D.CJ.home]) add(D.CJ.home, { side: 'u', to: D.CJ.entry });   // v269 충주 위쪽(12시) 출구 → 탄금대 용소 (관리자만 등록)   // v224 진주 위쪽(12시) 출구 → 진주성 던전   // v172 통영 아래쪽 출구 → 이순신 장군님 던전 (던전이 등록된 사람 = 관리자만)
    if (D.ND.hg && MAPBY[D.ND.hg.entry]) add(D.ND.hg.home, { side: 'u', to: D.ND.hg.entry });   // 남원 위쪽 출구 → 황산대첩 던전 (그림 마을이라 동굴 대신 길 · wars.js)
    if (D.DR && MAPBY[D.DR.entry] && MAPBY[D.DR.home]) add(D.DR.home, { side: 'u', to: D.DR.entry });   // v301 동래 위쪽(12시) 출구 → 동래성 던전 (관리자만 등록)
    return list.map(M => M.id);
  }
  // 가장자리 출구 자리 (칸 범위 a0~a1) · idx = 그쪽에 몇 번째로 뚫는 출구인지
  function gateSpan(map, side, idx) {
    const { w, h } = map, my = map.mid;
    if (side === 'u' || side === 'd') { const c = (w >> 1) + [0, -12, 12][idx % 3]; return [c - 3, c + 2]; }
    const legacy = (side === 'l' && map.exitL) || (side === 'r' && map.exitR), cs = legacy ? [my - 9, my + 9] : map.M.custom ? [h >> 1, my - 9, my + 9] : [my, my - 9, my + 9];
    const c = clamp(cs[idx % cs.length], 4, h - 5); return [c - 3, c + 2];
  }
  const gateMid = g => (g.a0 + g.a1 + 1) / 2;   // 출구 가운데 (칸 경계 기준)
  // 들어왔을 때 서는 자리
  function gatePos(map, g) {
    if (g.pos) return g.pos;   // 나루터·갑판 (harbor.js)
    const c = gateMid(g);
    if (g.side === 'l') return { x: 2.5 * TS, y: (c + 0.5) * TS };
    if (g.side === 'r') return { x: (map.w - 2.5) * TS, y: (c + 0.5) * TS };
    if (g.side === 'u') return { x: c * TS, y: 2.6 * TS };
    return { x: c * TS, y: (map.h - 1.7) * TS };
  }
  // 출구 길 뚫기: 큰길이 있는 사냥터 = 굽은 흙길 가지, 그 밖 = 곧은 길
  function carveGate(map, g) {
    const { w, h, set, at } = map, c = gateMid(g);
    const out = { l: [-1, c], r: [w + 1, c], u: [c, -1], d: [c, h + 1] }[g.side], ins = { l: [3, c], r: [w - 3, c], u: [c, 3], d: [c, h - 3] }[g.side];
    const main = map.roads && map.roads.find(r => r.main);
    if (main) {
      let best = main.d[0], bd = 1e9; main.d.forEach(p => { if (p[0] < 1 || p[0] > w - 1) return; const dd = (p[0] - ins[0]) ** 2 + (p[1] - ins[1]) ** 2; if (dd < bd) { bd = dd; best = p; } });
      const pts = [out, ins, [(ins[0] + best[0]) / 2 + (g.side === 'u' || g.side === 'd' ? 0 : 0), (ins[1] + best[1]) / 2], best];
      const road = { pts, w: 2.5 }; road.d = denseCurve(pts); map.roads.push(road);
      for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) { const X = tx + 0.5, Y = ty + 0.5; if (road.d.some(([a, b]) => (a - X) ** 2 + (b - Y) ** 2 <= (road.w / 2) ** 2)) set(tx, ty, 1); }
    }
    // 가장자리 칸 + 안쪽으로 막힌 칸이 끝날 때까지 (최대 10칸) 길
    for (let k = g.a0; k <= g.a1; k++) for (let dpt = 0; dpt < 10; dpt++) {
      const x = g.side === 'l' ? dpt : g.side === 'r' ? w - 1 - dpt : k, y = g.side === 'u' ? dpt : g.side === 'd' ? h - 1 - dpt : k;
      const v = at(x, y); if (dpt >= 2 && !SOLID[v] && v !== 13) break; if (v === 4 || v === 12 || v === 13 || v === 6) break; set(x, y, 1);
    }
  }
  // 그 맵의 출구 목록 (원래 왼쪽·오른쪽 + 메이커 연결)
  function addGates(map) {
    const gs = [], cnt = { u: 0, d: 0, l: 0, r: 0 }, M = map.M, F = M.flow;
    if (F) {   // 사냥터: 지역마다 정해 둔 쪽·자리 (data.js FLOW) · back = 앞 맵으로 돌아가는 출구
      if (map.exitL) gs.push({ side: F.i, to: map.exitL, a0: F.ip - 3, a1: F.ip + 2, legacy: true, fl: true, back: true });
      if (map.exitR) gs.push({ side: F.o, to: map.exitR, a0: F.op - 3, a1: F.op + 2, legacy: true, fl: true });
    } else if (map.exitL) gs.push({ side: 'l', to: map.exitL, a0: map.mid - 2, a1: map.mid + 3, legacy: true, back: true });
    if (!F && map.exitR) gs.push({ side: 'r', to: map.exitR, a0: map.mid - 2, a1: map.mid + 3, legacy: true });
    if (M.custom) Object.entries(M.def.exits || {}).forEach(([s, to]) => { if (!OPP[s]) return; const sp = gateSpan(map, s, cnt[s]++); if (MAPBY[to] && to !== M.id) gs.push({ side: s, to, a0: sp[0], a1: sp[1], link: true }); });
    (LINKS[map.id] || []).forEach(L => { if (gs.some(g => g.to === L.to && g.side === L.side)) return; let sp = gateSpan(map, L.side, cnt[L.side]++); for (let z = 0; z < 2 && gs.some(g => g.side === L.side && g.a0 <= sp[1] + 1 && g.a1 >= sp[0] - 1); z++) sp = gateSpan(map, L.side, cnt[L.side]++); const g = { side: L.side, to: L.to, a0: sp[0], a1: sp[1], link: true, dg: L.dg }; gs.push(g); carveGate(map, g); });
    (M.links || []).forEach(q => { let sp = q.at ? [q.at - 3, q.at + 2] : gateSpan(map, q.side, cnt[q.side]++); for (let z = 0; z < 2 && gs.some(g => g.side === q.side && g.a0 <= sp[1] + 1 && g.a1 >= sp[0] - 1); z++) sp = gateSpan(map, q.side, cnt[q.side]++); const g = { side: q.side, to: q.to, a0: sp[0], a1: sp[1], link: true, town: true }; gs.push(g); carveGate(map, g); });   // 마을의 갈림길 (korea.js)
    (M.sides || []).forEach(q => { const g = { side: q.side, to: q.to, a0: q.p - 3, a1: q.p + 2, fl: true, link: true, sub: true }; gs.push(g); carveGate(map, g); });   // 샛길로 가는 출구 (sidepath.js)
    map.gates = gs;
  }
  // 들어온 곳(from)에 맞는 자리 (출구 · 던전 입구 앞) — 없으면 null
  function arrivePos(map, from) {
    const g = (map.gates || []).find(q => q.to === from); if (g) return map.paintV && g.legacy && !g.pos ? (g.side === 'l' ? map.startL : map.startR) : gatePos(map, g);   // 그림 마을은 건물·울타리를 피해 정해 둔 자리
    const d = (map.dgs || []).find(q => q.to === from), DG = d && DUNGEON[d.k];
    if (DG) { const di = DG.t.findIndex(r => r.includes('D')); const cx = d.x + (DG.t[di] || DG.t[0]).indexOf('D') + 0.5; return { x: cx * TS + 8, y: (d.y + DG.t.length + 0.85) * TS }; }
    return null;
  }
  // 선 자리의 출구 (가장자리 16px 안) → 그 출구
  function gateAt(map, px, py) {
    const zg = window.GoRPGHarbor.zoneAt(map, px, py); if (zg) return zg; const gs = (map.gates || []).filter(g => !g.zone); if (!gs.length) return null;
    const side = px < 16 ? 'l' : px > map.w * TS - 16 ? 'r' : py < 14 ? 'u' : py > map.h * TS - 10 ? 'd' : null; if (!side) return null;
    const on = gs.filter(g => g.side === side); if (!on.length) return null;
    const k = side === 'l' || side === 'r' ? py / TS : px / TS;
    let best = null, bd = 1e9; on.forEach(g => { const dd = k < g.a0 ? g.a0 - k : k > g.a1 + 1 ? k - g.a1 - 1 : 0; if (dd < bd) { bd = dd; best = g; } });
    return bd <= 2 ? best : null;
  }
  // 던전 입구 문 칸(13)에 서면 그 던전
  function dungeonAt(map, px, py) {
    if (!map.dgs || map.at(Math.floor(px / TS), Math.floor((py - 6) / TS)) !== 13) return null;
    const tx = Math.floor(px / TS), ty = Math.floor((py - 6) / TS);
    return map.dgs.find(d => { const DG = DUNGEON[d.k]; return DG && tx >= d.x && ty >= d.y && tx < d.x + DG.t[0].length && ty < d.y + DG.t.length; }) || null;
  }
  // 특별 지역 지도 만들기 (메이커로 그린 칸 그대로)
  function customMap(id) {
    const M = MAPBY[id], d = M.def, w = +d.w, h = +d.h, R = D.REGIONS[M.region];
    const t = new Uint8Array(w * h); d.t.forEach((v, i) => { t[i] = clamp(Math.floor(+v || 0), 0, 13); });
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
    const map = { id, M, R, w, h, t, at, set, mid: h >> 1, buildings: [], doors: [], spawns: [], exitL: null, exitR: null,
      ponds: (d.ponds || []).filter(p => POND[p.k]).map(p => ({ k: p.k, x: +p.x, y: +p.y })), dgs: (d.dungeons || []).filter(q => DUNGEON[q.k]).map(q => ({ k: q.k, x: +q.x, y: +q.y, to: String(q.to || '') })) };
    if (M.jj && D.JJ) jjRoads(map, d.exits || {});   // v224 선생님 11/28 16:31: 진주성 길을 직각 칸 길 대신 굽은 흙길로
    addGates(map);
    if (M.dr && D.DR) drDeco(map);
    if (M.bs && D.BS) bsDeco(map);   // v316 부산왜성 꾸미기 (선생님 12/11 "맵이 단조로워 · 불타는 나무 등으로 화려하게") · 보초 길·장수 자리·숨을 곳은 비워 둠   // v306 동래성 던전 불타는 집·나무 · 무너진 집 (칸 10 = 못 지나감 · 몬스터 자리보다 먼저)
    // 들어설 자리: 첫 출구 → 없으면 가운데에서 가장 가까운 빈칸
    const free = (x, y) => !SOLID[at(x, y)] && !SOLID[at(x - 1, y)] && !SOLID[at(x + 1, y)];
    let st = map.gates[0] ? gatePos(map, map.gates[0]) : null;
    if (!st) { for (let r = 0; r < Math.max(w, h) && !st; r++) for (let yy = (h >> 1) - r; yy <= (h >> 1) + r && !st; yy++) for (let xx = (w >> 1) - r; xx <= (w >> 1) + r; xx++) if (free(xx, yy)) { st = { x: (xx + 0.5) * TS, y: (yy + 0.8) * TS }; break; } }
    map.startL = map.startR = st || { x: w * TS / 2, y: h * TS / 2 };
    // 몬스터 자리 = 들어설 자리·출구에서 걸어갈 수 있는 빈칸 (출구 바로 앞 4칸은 뺌)
    const seen = new Uint8Array(w * h), q = [];
    const seed = p => { const x = Math.floor(p.x / TS), y = Math.floor((p.y - 4) / TS); if (x >= 0 && y >= 0 && x < w && y < h && !SOLID[at(x, y)] && !seen[y * w + x]) { seen[y * w + x] = 1; q.push([x, y]); } };
    seed(map.startL); map.gates.forEach(g => seed(gatePos(map, g)));
    while (q.length) { const [x, y] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx] || SOLID[at(nx, ny)]) return; seen[ny * w + nx] = 1; q.push([nx, ny]); }); }
    const nearGate = (xx, yy) => map.gates.some(g => { const p = gatePos(map, g); return Math.abs(p.x / TS - xx) < 4 && Math.abs(p.y / TS - yy) < 4; });
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) if (seen[yy * w + xx] && at(xx, yy) !== 13 && !nearGate(xx, yy)) map.spawns.push({ x: (xx + 0.5) * TS, y: (yy + 0.8) * TS });
    if (!map.spawns.length) map.spawns.push({ x: map.startL.x, y: map.startL.y });
    map.ground = paintGround(map);
    if (d.art) {   // v150 사신의 땅 회합·전당: 선생님 Gemini 지도 그림을 바닥 전체에 덮음 (늦게 오면 다시 그림)
      const art = () => { const im = img79(d.art); if (!im) return false; const g = map.ground.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w * TS, h * TS); return true; };
      map.reArt = () => { if (art()) map.mini = map.ground; }; if (!art()) img79(d.art, map.reArt); else map.mini = map.ground;
    }
    if (M.jj && D.JJ) jjProps(map); else regionDeco(map);   // v226 사신·이순신 던전도 꾸미기 · v224 진주성 던전 소품 (등불 · 사당 · 바위 방패 · 블랙홀)
    mapCache[id] = map; const ids = Object.keys(mapCache); if (ids.length > MAPKEEP) delete mapCache[ids[0]];
    return map;
  }
  /* v224 진주성 던전 길: 출구마다 가운데(사당은 사당 앞 마당)까지 부드럽게 굽은 흙길 (마을 길과 같은 drawRoads) · 예전 직각 길 칸은 풀로 */
  function jjRoads(map, ex) {
    const { w, h, at, set } = map, k = map.M.jj, rnd = seeded('jjroad-' + map.id), cx = w >> 1, cy = h >> 1;
    if (k === 'boss') return;
    const end = k === 'shrine' ? [cx, 14.2] : [cx, cy + 0.5], roads = [], plazas = [];
    Object.keys(ex).forEach(sd => {
      const st = sd === 'u' ? [cx, -1] : sd === 'd' ? [cx, h + 1] : sd === 'l' ? [-1, cy + 0.5] : [w + 1, cy + 0.5];
      const in2 = sd === 'u' ? [cx, 3] : sd === 'd' ? [cx, h - 3] : sd === 'l' ? [3, cy + 0.5] : [w - 3, cy + 0.5];
      const pts = [st, in2], n = 3;
      for (let i = 1; i <= n; i++) { const t2 = i / (n + 1), x = in2[0] + (end[0] - in2[0]) * t2, y = in2[1] + (end[1] - in2[1]) * t2, horiz = sd === 'l' || sd === 'r';
        pts.push(horiz ? [x, clamp(y + (rnd() - 0.5) * 5, 4, h - 5)] : [clamp(x + (rnd() - 0.5) * 7, 4, w - 5), y]); }
      pts.push(end); const r = { pts, w: k === 'path' ? 2.8 : 2.4, main: true }; r.d = denseCurve(pts); roads.push(r);
    });
    if (!roads.length) return;
    plazas.push({ x: end[0], y: end[1], r: k === 'shrine' ? 3.2 : k === 'hub' ? 0 : 2.4 });
    for (let ty = 1; ty < h - 1; ty++) for (let tx = 0; tx < w; tx++) {
      const X = tx + 0.5, Y = ty + 0.5, v = at(tx, ty), on = roads.some(r => r.d.some(([a, b]) => (a - X) ** 2 + (b - Y) ** 2 <= (r.w / 2) ** 2)) || plazas.some(q => q.r && (q.x - X) ** 2 + (q.y - Y) ** 2 <= q.r ** 2);
      if (on && [0, 1, 2, 3, 5].includes(v)) set(tx, ty, 1); else if (!on && v === 1) set(tx, ty, 0);
    }
    map.roads = roads; map.plazas = plazas.filter(q => q.r);
  }
  /* v226 사냥터·마을 꾸미기 (선생님 11/28 17:06 · '렉은 안 걸리게'):
   *  ① 나무 칸(2)·바위 칸(3) 그림 일부를 지역에 맞는 큰 Gemini 그림으로 바꿈 (그릴 개수는 늘지 않음)
   *  ② 꽃밭·버섯·통나무 같은 땅에 붙은 것은 바닥 그림(map.ground)에 한 번만 구워 넣음 (매 장면 그리지 않음)
   *  ③ 마을: 우물·장독대·석등·장승·짚더미 · 나무·바위가 가로로 3칸 이어진 곳은 돌담 */
  const RDECO = [
    { tree: [['dc_zelkova', 150], ['dc_persimmon', 120], ['dc_ginkgo', 130], ['jj_maple', 120]], rock: [], flat: [['jj_forsythia', 64, 10], ['jj_dandelion', 60, 14]], farm: true },   // 0 의주 들판
    { tree: [['dc_bamboo', 130], ['dc_oak', 150], ['jj_pine1', 140], ['jj_pine2', 140]], rock: [], flat: [['dc_mushroom', 80, 8], ['dc_log', 96, 4], ['jj_dandelion', 56, 6]] },   // 1 평양 숲
    { tree: [['dc_swamptree', 140], ['jj_willow', 140]], rock: [], flat: [['dc_reed', 88, 12], ['dc_log', 96, 4]] },   // 2 한양 늪
    { tree: [['dc_desertshrub', 110], ['dc_drytree', 120]], rock: [['dc_sandpillar', 100]], flat: [] },   // 3 충주 모래
    { tree: [['dc_cliffpine', 140], ['jj_pine2', 130]], rock: [['dc_boulders', 110]], flat: [['jj_forsythia', 70, 6]] },   // 4 남원 바위산
    { tree: [['dc_snowpine', 145], ['dc_birch', 130]], rock: [['dc_icerock', 100]], flat: [] },   // 5 진주 눈
    { tree: [['dc_glowshroom', 96]], rock: [['dc_crystal', 100]], flat: [['dc_mushroom', 76, 6]] },   // 6 통영 수정 동굴
    { tree: [['jj_cherry1', 145], ['jj_cherry2', 145], ['dc_magnolia', 140], ['dc_cloudbush', 110]], rock: [], flat: [['jj_forsythia', 64, 8], ['jj_dandelion', 56, 10]] },   // 7 동래 하늘 정원
    { tree: [['dc_charred', 130]], rock: [['dc_lavarock', 100]], flat: [] }   // 8 부산 화산
  ];
  const VPROP = [['dc_well', 100, 1], ['dc_jars', 104, 2], ['dc_lantern', 70, 3], ['dc_jangseung', 84, 1], ['dc_hay', 96, 2]];
  // v226 선생님 11/28 20:48: 저승 10관문 · 사신(광개토대왕)·이순신 던전도
  const HL = (tree, rock, flat) => ({ tree, rock, flat: [['hl_lily', 92, 10]].concat(flat || []) });
  const HELLDECO = { 1: HL([['hl_tree', 130]], [['hl_swordrock', 110], ['hl_soulfire', 70]]), 2: HL([['hl_tree', 130]], [['hl_cauldron', 110], ['hl_soulfire', 70]]),
    3: HL([['dc_birch', 130], ['hl_tree', 120]], [['dc_icerock', 100], ['hl_soulfire', 70]]), 4: HL([['hl_tree', 135]], [['hl_swordrock', 110]]),
    5: HL([['hl_tree', 130]], [['hl_stele', 90], ['hl_soulfire', 70]]), 6: HL([['dc_swamptree', 135], ['hl_tree', 120]], [['hl_soulfire', 70]], [['dc_reed', 84, 8]]),
    7: HL([['hl_tree', 130]], [['hl_stele', 90], ['hl_swordrock', 105]]), 8: HL([['hl_tree', 130]], [['hl_cauldron', 105], ['hl_stele', 90]]),
    9: HL([['dc_charred', 130], ['hl_tree', 120]], [['dc_boulders', 105]]), 10: HL([['hl_tree', 130]], [['hl_soulfire', 70], ['hl_stele', 90]]) };
  const SXX = { rock: [['sx_pillar', 90], ['sx_statue', 90], ['sx_brazier', 72]], flat: [['sx_ruinflat', 100, 6]] };
  const YSX = { rock: [['ys_cannon', 100], ['ys_barrels', 96], ['ys_anchor', 90], ['ys_wreck', 130]], flat: [['ys_seaweed', 100, 6]] };
  /* v459 선생님 12/26 '몬스터가 나무 위에 있다':
   *  ROOT  = 줄기가 그림 한쪽에 치우친 나무 (가운데에서 벗어난 비율) → 줄기가 막힌 칸에 오게 그림을 옮김
   *  STAND = 키가 있는 덤불·버섯 (바닥에 굽지 않고 나무처럼 앞뒤를 가림 · 1 = 사냥터에서는 지나가지 못함)
   *  WIDE  = 한 칸보다 넓은 바위 (옆 칸도 막음) */
  const ROOT = { jj_pine2: -0.195, jj_willow: -0.225, jj_cherry1: -0.055, jj_cherry2: -0.05 };
  const STAND = { jj_forsythia: 1, dc_mushroom: 1, dc_log: 1, dc_reed: 0, jj_dandelion: 0, hl_lily: 0 };
  const WIDE = { dc_boulders: 1, dc_cliffpine: 1, dc_icerock: 1, dc_lavarock: 1, dc_crystal: 1, dc_hay: 1, hl_cauldron: 1, ys_cannon: 1, ys_barrels: 1, ys_wreck: 1 };
  const rootDx = (im, S, flip) => -(ROOT[im] || 0) * S * (flip ? -1 : 1);
  // 풀밭 한 칸을 막아도 둘레 길이 끊기지 않을 때만 막음 (둘레 8칸의 빈칸이 한 덩어리로 이어져 있어야 함)
  function blockTile(map, x, y) {
    const { at, set, w, h } = map, v = at(x, y); if ((v !== 0 && v !== 5) || x < 2 || y < 2 || x > w - 3 || y > h - 3) return false;
    const keep = [map.sideNpc, map.startL, map.startR, map.way].concat((map.gates || []).map(g => gatePos(map, g))).filter(Boolean);
    if (keep.some(q => Math.hypot(q.x / TS - x - 0.5, q.y / TS - y - 0.5) < 4)) return false;
    const ring = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].map(([a, b]) => !SOLID[at(x + a, y + b)]);
    let runs = 0; const s0 = ring.indexOf(false);
    if (s0 >= 0) for (let i = 1, on = false; i <= 8; i++) { const k = (s0 + i) % 8; if (!ring[k]) on = false; else if (k % 2 === 0 && !on) { on = true; runs++; } }
    if (runs > 1) return false;
    (map.blk = map.blk || []).push([x, y, v]); set(x, y, 3); return true;
  }
  function regionDeco(map) {
    const M = map.M; if (M && M.bs && D.BS) { bsFlair(map); return; }   // v316 부산왜성 층·천수각
    if (!M || M.jj || (M.def && M.def.art) || (M.kind !== 'field' && M.kind !== 'village')) return;
    let T = RDECO[map.ext && LOOK[map.id] != null ? LOOK[map.id] : M.region]; if (!T) return;
    if (riverOf(M)) T = RIVER_DECO[riverOf(M)];
    else if (M.hell) T = HELLDECO[M.gate] || HELLDECO[1];
    else if (M.sx || M.ys) { const X = M.sx ? SXX : YSX; T = { tree: T.tree, rock: X.rock.concat(T.rock), flat: X.flat.concat(T.flat) }; }
    const rnd = seeded('rdeco-' + map.id), { at, w, h } = map, vil = M.kind === 'village';
    const pickW = L => L[Math.floor(rnd() * L.length)];
    const solidAt2 = (x, y) => at(x, y) === 2 || at(x, y) === 3;
    const byTile = new Map(); map.objs.forEach(o => { if (o.alt && o.tx != null && !o.sign) byTile.set(o.tx + ',' + o.ty, o); });   // 나무·바위 칸 그림만
    const drop = new Set(), add = [];
    const mk = (im, S, tx, ty, o2) => { const x0 = tx * TS + 16 + (rnd() - 0.5) * 8, y = (ty + 1) * TS - 2, flip = rnd() < 0.5, x = x0 + rootDx(im, S, flip); return Object.assign({ jj: 'deco', im, dw: S, flip, noSh: true, img: { width: S, height: S }, x: x - S / 2, y: y - S, sy: y, bx: x, by: y }, o2 || {}); };
    // ③ 마을 소품 + 돌담
    if (vil) {
      for (let ty = 2; ty < h - 2; ty++) for (let tx = 2; tx < w - 4; tx++) {
        if (!(solidAt2(tx, ty) && solidAt2(tx + 1, ty) && solidAt2(tx + 2, ty)) || ['a', 'b', 'c'].some((_, i) => drop.has((tx + i) + ',' + ty)) || rnd() > 0.35) continue;
        const os = [0, 1, 2].map(i => byTile.get((tx + i) + ',' + ty)); if (os.some(o => !o)) continue;
        os.forEach(o => drop.add(o.tx + ',' + o.ty)); add.push(mk('dc_wall', 3 * TS + 10, tx + 1, ty, { flip: false, still: true })); tx += 3;
      }
      const cand = [...byTile.values()].filter(o => !drop.has(o.tx + ',' + o.ty) && o.tx > 3 && o.tx < w - 4 && o.ty > 2 && o.ty < h - 3).sort(() => rnd() - 0.5);
      VPROP.forEach(([im, S, n]) => { if (M.small && im === 'dc_well') return; for (let i = 0; i < n && cand.length; i++) { const o = cand.pop(); drop.add(o.tx + ',' + o.ty); add.push(mk(im, S, o.tx, o.ty, { still: true })); } });
    } else if (T.farm && rnd() < 0.6) {   // 들판에 짚더미·장승 하나씩
      const cand = [...byTile.values()].filter(o => o.tx > 4 && o.tx < w - 5 && at(o.tx, o.ty) === 3).sort(() => rnd() - 0.5);
      [['dc_hay', 96], ['dc_jangseung', 84]].forEach(([im, S]) => { const o = cand.pop(); if (o) { drop.add(o.tx + ',' + o.ty); add.push(mk(im, S, o.tx, o.ty)); } });
    }
    // ① 나무·바위 그림 바꾸기 (나무 55% · 바위 45%, 바로 옆 칸끼리는 겹치지 않게)
    const wide = [], used = [], cap = { 2: 55, 3: 28 }, got = { 2: 0, 3: 0 };   // v227 렉 줄이기: 한 맵에 큰 나무 그림 55개 · 바위 소품 28개까지
    [...byTile.values()].sort(() => rnd() - 0.5).forEach(o => {   // 섞어서 고르게 (위쪽에만 몰리지 않게)
      const k = o.tx + ',' + o.ty; if (drop.has(k)) return;
      const v = at(o.tx, o.ty), L = v === 2 ? T.tree : T.rock; if (!L.length || got[v] >= cap[v] || rnd() > (v === 2 ? 0.55 : 0.45)) return; got[v]++;
      if (used.some(([a, b]) => Math.abs(a - o.tx) + Math.abs(b - o.ty) < 2)) return;
      used.push([o.tx, o.ty]); drop.add(k); const [im, S] = pickW(L); add.push(mk(im, S * (0.85 + rnd() * 0.3), o.tx, o.ty, v === 3 ? { still: true } : null)); if (WIDE[im]) wide.push([o.tx, o.ty]);   // 바위·소품은 흔들리지 않음
    });
    map.objs = map.objs.filter(o => !(o.alt && o.tx != null && !o.sign && drop.has(o.tx + ',' + o.ty))).concat(add);
    if (M.dr || M.bs) drTrees(map);   // v316 부산왜성도   // v306 동래성 던전: 나무 일부를 불타는·쓰러진 나무로 + 그을린 땅
    const hard = !vil && !M.hell && !M.sx && !M.ys && !M.dr && !M.bs; if (hard) wide.forEach(([x, y]) => { blockTile(map, x - 1, y); blockTile(map, x + 1, y); });
    // ② 땅에 붙은 것 → 바닥 그림에 굽기 (풀밭 칸만 · 길·물·건물 칸 제외)
    const flat = [];
    T.flat.concat(vil ? [['jj_forsythia', 60, 6]] : [])   /* v227 꽃밭 그림은 작게 줄이면 흙바닥처럼 보여서 개나리·민들레 덤불로 */.forEach(([im, S, n]) => { for (let i = 0, t = 0; i < n && t < n * 10; t++) {
      const x = 3 + Math.floor(rnd() * (w - 6)), y = 3 + Math.floor(rnd() * (h - 6)); if (at(x, y) !== 0 && at(x, y) !== 5) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 1 || at(x + a, y + b) >= 6)) continue; i++;
      const s2 = S * (0.8 + rnd() * 0.4), bx = x * TS + 16 + (rnd() - 0.5) * 16, by = y * TS + 26, flip = rnd() < 0.5;
      if (STAND[im] == null) { flat.push({ im, dw: s2, flip, bx, by }); continue; }
      const stop = STAND[im] && hard && blockTile(map, x, y), X = stop ? x * TS + 16 : bx; map.objs.push({ jj: 'deco', im, dw: s2, flip, noSh: true, still: true, img: { width: s2, height: s2 }, x: X - s2 / 2, y: by - s2, sy: by, bx: X, by }); } });
    const g = map.ground && map.ground.getContext('2d'); if (!g) return;
    const bake = () => { let miss = null;
      flat.forEach(o => { if (o.baked) return; const im = img79(o.im); if (!im) { miss = o.im; return; } o.baked = true; map.gv = (map.gv | 0) + 1; const w2 = o.dw, h2 = w2 * im.height / im.width;
        g.save(); g.imageSmoothingEnabled = true; g.translate(o.bx, o.by); if (o.flip) g.scale(-1, 1); g.drawImage(im, -w2 / 2, -h2 + 6, w2, h2); g.restore(); });
      if (miss) img79(miss, bake); };
    bake();
  }
  /* v306 동래성 던전 꾸미기 (선생님 12/10: "적이 쳐들어오는데 너무 말끔해" → 불타는 집·나무, 무너진 집, 쓰러진 나무, 부서진 수레)
   *  집 칸 = 10(못 지나감) · 둘레 1칸은 늘 지나갈 수 있게 비워 두어 길이 막히지 않음 · 그림은 map.props → paintGround 가 map.objs 로 (불·연기는 game.js drFireFx) */
  const DRDECO = { dr_fire_house1: { fw: 4, fh: 2, pw: 152, up: 4, fire: 1 }, dr_fire_house2: { fw: 4, fh: 2, pw: 152, up: 4, fire: 1 }, vh_fire: { fw: 4, fh: 2, pw: 156, up: 4, fire: 1 },
    dr_ruin: { fw: 4, fh: 2, pw: 150, up: 2, smoke: 1 }, vh_ruin: { fw: 4, fh: 2, pw: 146, up: 3, smoke: 1 }, vh_rubble: { fw: 3, fh: 2, pw: 112, up: 1, smoke: 1 },
    dr_fire_tree: { fw: 2, fh: 1, pw: 96, up: 3, fire: 1 }, dr_fallen_tree: { fw: 3, fh: 1, pw: 118, up: 1, fire: 1 }, dr_cart: { fw: 2, fh: 1, pw: 90, up: 1, fire: 1 } };
  function drDeco(map) {
    const DR = D.DR, M = map.M, { w, h, at, set } = map, cx = w >> 1, cy = h >> 1, id = M.id, kind = M.dr, rnd = seeded('drdeco-' + id), busy = [];
    const B = (x0, y0, x1, y1) => busy.push([x0, y0, x1, y1]);
    map.props = map.props || [];
    (map.gates || []).forEach(g => { const p = gatePos(map, g), X = p.x / TS, Y = p.y / TS; B(X - 5, Y - 5, X + 5, Y + 5); });   // 출구 앞
    if (DR.SOULS[id]) { const sx = cx + (id === DR.hub ? 0 : 5), sy = cy + (id === DR.hub ? 1.5 : -1); B(sx - 3, sy - 6, sx + 3, sy + 2); }   // 넋 자리
    if (id === 'dr_in') [[8, 9, 3.5, 5], [32, 10, 3.5, 5], [11, 20, 2.5, 3], [29, 21, 2.5, 3], [15, 7, 1, 3], [25, 7, 1, 3]].forEach(([x, y, r, u]) => B(x - r, y - u, x + r, y + 1));   // 왜군 진영·대포·깃발
    if (id === 'dr_br') B(cx - 4.5, cy - 3.5, cx + 4.5, cy + 6);   // 해자 다리
    if (id === 'dr_wg') B(cx - 4.5, 0, cx + 4.5, 7);   // 수구문
    if (id === DR.hub) B(cx - 6, cy - 10, cx + 6, cy + 4);   // 동헌
    if (id === DR.mk) DR.ROOFS.forEach(([x, y]) => B(x - 3.5, y - 5, x + 3.5, y + 3));   // 백성 지붕
    if (kind === 'boss') { DR.SHELTER.forEach(([dx, dy]) => B(cx + dx - 3.5, cy + dy - 5, cx + dx + 3.5, cy + dy + 2)); B(cx - 7, cy - 6, cx + 7, cy + 5); B(cx - 10, 1, cx - 4, 6); B(cx + 7, cy + 3, cx + 13, cy + 8); B(cx + 10, 2, cx + 14, 7); }   // 지붕 셋 · 싸움 마당 · 목판 · 대포 · 깃발
    if (kind === 'gate') { const sd = DR.GEN[M.di][9], L = DR.WALL[sd]; if (sd === 'u' || sd === 'd') { B(0, L - 6, w, L + 3); B(cx - 7, 0, cx + 7, h); } else { B(L - 5, 0, L + 5, h); B(0, cy - 6, w, cy + 6); } }   // 성벽·망루 · 성문 앞 길
    const walk = v => v === 0 || v === 5 || v === 1;
    const ok = (x0, y0, P) => {
      if (x0 < 3 || y0 < 3 + P.up || x0 + P.fw > w - 3 || y0 + P.fh > h - 3) return false;
      for (let y = y0 - 1; y <= y0 + P.fh; y++) for (let x = x0 - 1; x <= x0 + P.fw; x++) { const v = at(x, y), inn = y >= y0 && y < y0 + P.fh && x >= x0 && x < x0 + P.fw; if (inn ? !(v === 0 || v === 5) : !walk(v)) return false; }
      for (let y = y0 - P.up; y < y0; y++) for (let x = x0; x < x0 + P.fw; x++) { const v = at(x, y); if (v === 4 || v >= 6) return false; }
      const half = P.pw / TS / 2 + 0.3, mx = x0 + P.fw / 2, ix0 = mx - half, ix1 = mx + half, iy0 = y0 - P.up, iy1 = y0 + P.fh;
      return !busy.some(([a, b, c, d]) => ix0 < c && ix1 > a && iy0 < d && iy1 > b);
    };
    const N = kind === 'gate' ? [4, 5] : kind === 'boss' ? [3, 4] : kind === 'hub' || id === DR.mk ? [2, 3] : [4, 5];
    const put = (names, n) => { const o = Math.floor(rnd() * names.length); for (let i = 0, t = 0; i < n && t < 600; t++) {
      const nm = names[(o + i) % names.length], P = DRDECO[nm], x0 = 3 + Math.floor(rnd() * (w - 6)), y0 = 3 + Math.floor(rnd() * (h - 6)); if (!ok(x0, y0, P)) continue;
      for (let y = y0 - P.up; y < y0; y++) for (let x = x0; x < x0 + P.fw; x++) if (at(x, y) === 2 || at(x, y) === 3) set(x, y, 0);   // 지붕 뒤 나무·바위는 치움
      for (let y = y0; y < y0 + P.fh; y++) for (let x = x0; x < x0 + P.fw; x++) set(x, y, 10);
      map.props.push({ n: nm, x: x0, y: y0, fw: P.fw, fh: P.fh, pw: P.pw, fire: !!P.fire, smoke: !!P.smoke, dr: true });
      B(x0 - 1.5, y0 - P.up - 1, x0 + P.fw + 1.5, y0 + P.fh + 1.5); i++; } };
    put(['dr_fire_house1', 'dr_ruin', 'dr_fire_house2', 'vh_fire', 'vh_ruin'], N[0]);
    put(['dr_fire_tree', 'dr_cart', 'dr_fallen_tree', 'vh_rubble', 'dr_fire_tree'], N[1]);
  }
  /* v316 부산왜성 꾸미기: 동래 그림(DRDECO)을 그대로 씀 · 보초 길(±2칸)·가운데 길(±5칸)·장수 자리·숨을 곳·불태울 것·가마·깃발 자리·출구 앞은 비움 */
  function bsDeco(map) {
    const BS = D.BS, M = map.M, { w, h, at, set } = map, cx = w >> 1, cy = h >> 1, id = M.id, kind = M.bs, rnd = seeded('bsdeco-' + id), busy = [], SN = BS.SNEAK;
    const B = (x0, y0, x1, y1) => busy.push([x0, y0, x1, y1]);
    map.props = map.props || [];
    (map.gates || []).forEach(g => { const p = gatePos(map, g), X = p.x / TS, Y = p.y / TS; B(X - 5, Y - 5, X + 5, Y + 5); });
    if (BS.SOULS && BS.SOULS[id]) { const sx = cx + (id === BS.hub ? 0 : 5), sy = cy + (id === BS.hub ? 1.5 : -1); B(sx - 3, sy - 6, sx + 3, sy + 2); }
    if (id === 'bs_in') [[8, 9, 3.5, 5], [31, 20, 2.5, 3], [14, 7, 1, 3], [26, 7, 1, 3]].forEach(([x, y, r, u]) => B(x - r, y - u, x + r, y + 1));   // 진영·대포·깃발
    if (id === BS.hub) { B(cx - 12, cy - 6, cx - 6, cy); B(cx + 6, cy - 6, cx + 12, cy); }
    if (id === 'bs_wall') B(0, 0, w, 7);   // 성벽·망루
    if (id === 'bs_wi') (BS.LETTERS || []).forEach(([, x, y]) => B(x - 2, y - 2, x + 3, y + 3));   // 천자문 글자
    if (kind === 'floor' || kind === 'boss') {
      B(0, 0, w, 4);   // 위 성벽
      B(cx - 3.5, 0, cx + 3.5, h);   // 가운데 길 (입구 → 장수)
      B(cx - 5, 6, cx + 5, 13);   // 장수 본진
      ({ 0: [[6, -1]], 1: [[-9, -4], [9, -4], [0, 6]], 2: [[-13, -7], [13, -7], [-13, 7], [13, 7]] }[M.bi] || []).forEach(([dx, dy]) => B(cx + dx - 2.5, cy + dy - 4, cx + dx + 2.5, cy + dy + 2));   // 가마·깃발·호랑이 자리
      if (kind === 'boss') B(cx - 11, cy - 8, cx + 11, cy + 8);   // 싸움 마당
      else {
        (SN.route || []).slice(0, SN.guards[M.bi] || 6).forEach(r => { for (let k = 0; k + 1 < r.length; k++) { const [x0, y0] = r[k], [x1, y1] = r[k + 1]; B(Math.min(x0, x1) - 1.3, Math.min(y0, y1) - 1.6, Math.max(x0, x1) + 1.3, Math.max(y0, y1) + 1.3); } });   // 보초 길 (보초가 지나갈 줄 ±1칸)
        (SN.cover || []).forEach(([x, y]) => B(x - 1.5, y - 2, x + 3, y + 3));   // 숨을 곳
        (SN.burn || []).forEach(([, dx, dy]) => B(cx + dx - 3, cy + dy - 4, cx + dx + 3, cy + dy + 2));   // 보급 창고·게시판
      } }
    const walk = v => v === 0 || v === 5 || v === 1;
    const ok = (x0, y0, P) => {
      if (x0 < 2 || y0 < 2 + P.up || x0 + P.fw > w - 2 || y0 + P.fh > h - 2) return false;
      for (let y = y0 - 1; y <= y0 + P.fh; y++) for (let x = x0 - 1; x <= x0 + P.fw; x++) { const v = at(x, y), inn = y >= y0 && y < y0 + P.fh && x >= x0 && x < x0 + P.fw; if (inn ? !(v === 0 || v === 5) : !walk(v)) return false; }
      for (let y = y0 - P.up; y < y0; y++) for (let x = x0; x < x0 + P.fw; x++) { const v = at(x, y); if (v === 4 || v >= 6) return false; }
      const half = P.pw / TS / 2 + 0.3, mx = x0 + P.fw / 2, ix0 = mx - half, ix1 = mx + half, iy0 = y0 - P.up, iy1 = y0 + P.fh;
      return !busy.some(([a, b, c, d]) => ix0 < c && ix1 > a && iy0 < d && iy1 > b);
    };
    const N = kind === 'floor' ? [4, 10] : kind === 'boss' ? [4, 8] : [3, 6];
    const put = (names, n) => { const o = Math.floor(rnd() * names.length); for (let i = 0, t = 0; i < n && t < 900; t++) {
      const nm = names[(o + i) % names.length], P = DRDECO[nm], x0 = 2 + Math.floor(rnd() * (w - 4)), y0 = 2 + Math.floor(rnd() * (h - 4)); if (!ok(x0, y0, P)) continue;
      for (let y = y0 - P.up; y < y0; y++) for (let x = x0; x < x0 + P.fw; x++) if (at(x, y) === 2 || at(x, y) === 3) set(x, y, 0);
      for (let y = y0; y < y0 + P.fh; y++) for (let x = x0; x < x0 + P.fw; x++) set(x, y, 10);
      map.props.push({ n: nm, x: x0, y: y0, fw: P.fw, fh: P.fh, pw: P.pw, fire: !!P.fire, smoke: !!P.smoke, dr: true });
      B(x0 - 1.5, y0 - P.up - 1, x0 + P.fw + 1.5, y0 + P.fh + 1.5); i++; } };
    put(['dr_fire_house1', 'vh_fire', 'dr_ruin', 'dr_fire_house2', 'vh_ruin'], N[0]);
    put(['dr_fire_tree', 'dr_fire_tree', 'dr_cart', 'dr_fire_tree', 'dr_fallen_tree', 'vh_rubble', 'dr_fire_tree'], N[1]);
  }
  /* v316 부산왜성 층·천수각: 못 지나가는 칸을 늘리지 않고(보초 시야·길 그대로) 불타는 나무·쓰러진 나무를 그림으로만 둠 · 보초 길·가운데 길·숨을 곳·물건 자리는 피함 */
  function bsFlair(map) {
    const BS = D.BS, SN = BS.SNEAK, M = map.M, { w, h, at } = map, cx = w >> 1, cy = h >> 1, rnd = seeded('bsflair-' + map.id);
    map.objs = (map.objs || []).filter(o => !o.bsF);
    const segD = (px, py, [x0, y0], [x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L)) : 0; return Math.hypot(px - x0 - u * dx, py - y0 - u * dy); };
    const routes = M.bs === 'floor' ? SN.route.slice(0, SN.guards[M.bi] || 6) : [];
    const spots = ({ 0: [[6, -1]], 1: [[-9, -4], [9, -4], [0, 6]], 2: [[-13, -7], [13, -7], [-13, 7], [13, 7]] }[M.bi] || []).map(([dx, dy]) => [cx + dx, cy + dy]).concat(M.bs === 'floor' ? (SN.burn || []).map(([, dx, dy]) => [cx + dx, cy + dy]) : []).concat(map.id === 'bs_wi' ? BS.LETTERS.map(([, x, y]) => [x, y]) : []).concat(BS.SOULS && BS.SOULS[map.id] ? [[cx + (map.id === BS.hub ? 0 : 5), cy + (map.id === BS.hub ? 1.5 : -1)]] : []).concat(map.id === 'bs_in' ? [[8, 9], [31, 20], [14, 7], [26, 7]] : []).concat(map.id === BS.hub ? [[cx - 9, cy - 3], [cx + 9, cy - 3]] : []);
    const gp = (map.gates || []).map(g => { const p = gatePos(map, g); return [p.x / TS, p.y / TS]; }), used = [];
    const free = (x, y) => { const v = at(x, y); if (v !== 0 && v !== 5) return false; if (y < (M.bs === 'path' || M.bs === 'hub' ? 3 : 5) || y > h - 4 || x < 3 || x > w - 4) return false; if ((M.bs === 'floor' || M.bs === 'boss') && Math.abs(x + 0.5 - cx) < 3.2) return false; if (map.id === 'bs_wall' && y < 8) return false;
      if (M.bs === 'boss' && Math.abs(x - cx) < 9 && Math.abs(y - cy) < 7) return false;
      if (Math.abs(x - cx) < 5 && y > 6 && y < 13) return false;   // 장수 본진
      if (routes.some(r => r.some((q, k) => k + 1 < r.length && segD(x + 0.5, y + 0.5, q, r[k + 1]) < 1.6))) return false;
      if ((SN.cover || []).some(([a, b]) => Math.abs(a + 0.5 - x) < 2 && Math.abs(b + 0.5 - y) < 2)) return false;
      if (spots.concat(gp).some(([a, b]) => Math.hypot(a - x, b - y) < 3.5)) return false;
      if (used.some(([a, b]) => Math.hypot(a - x, b - y) < 3.2)) return false;
      for (let b = 0; b <= 2; b++) for (let a = -1; a <= 1; a++) { const v2 = at(x + a, y - b); if (v2 === 4 || v2 >= 6) return false; }
      return true; };
    const n = M.bs === 'boss' ? 12 : M.bs === 'floor' ? 14 : 9;
    for (let i = 0, t = 0; i < n && t < 2000; t++) { const x = 4 + Math.floor(rnd() * (w - 8)), y = 5 + Math.floor(rnd() * (h - 8)); if (!free(x, y)) continue; used.push([x, y]); i++;
      const fall = rnd() < 0.25, S = fall ? 104 : 84 + rnd() * 22, bx = x * TS + 16 + (rnd() - 0.5) * 10, by = (y + 1) * TS - 2, hh = S * (fall ? 0.7 : 1.3);
      map.objs.push({ jj: 'deco', bsF: true, im: fall ? 'dr_fallen_tree' : 'dr_fire_tree', dw: S, flip: rnd() < 0.5, noSh: true, still: true, drFire: true, img: { width: S, height: hh }, x: bx - S / 2, y: by - hh, sy: by, bx, by }); }
    const g = map.ground && map.ground.getContext('2d'); if (!g) return;   // 그을린 자국
    const spot = (X, Y, r, a) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, `rgba(28,18,14,${a})`); gr.addColorStop(0.6, `rgba(40,26,18,${a * 0.55})`); gr.addColorStop(1, 'rgba(40,26,18,0)'); g.save(); g.translate(X, Y); g.scale(1, 0.62); g.translate(-X, -Y); g.fillStyle = gr; g.fillRect(X - r, Y - r, r * 2, r * 2); g.restore(); };
    used.forEach(([x, y]) => spot((x + 0.5) * TS, (y + 1) * TS - 6, 70, 0.45));
    for (let i = 0, t = 0; i < 12 && t < 300; t++) { const x = 3 + Math.floor(rnd() * (w - 6)), y = 3 + Math.floor(rnd() * (h - 6)); if (at(x, y) !== 0 && at(x, y) !== 5) continue; i++; spot((x + 0.5) * TS, (y + 0.5) * TS, 40 + rnd() * 50, 0.2 + rnd() * 0.15); }
  }
  function drTrees(map) {   // regionDeco 끝에 · 나무 그림 30% → 불타는 나무 (일부는 쓰러진 나무) · 바닥에 그을린 자국
    const rnd = seeded('drtree-' + map.id);
    map.objs.forEach(o => { if (o.jj !== 'deco' || o.still || o.flat || o.pond || rnd() > 0.45) return;
      const fall = rnd() < 0.25, dw = fall ? 118 : 112, hh = dw * (fall ? 0.7 : 1.3); o.im = fall ? 'dr_fallen_tree' : 'dr_fire_tree'; o.dw = dw; o.drFire = true; o.still = true; o.img = { width: dw, height: hh }; o.x = o.bx - dw / 2; o.y = o.by - hh; });
    const g = map.ground && map.ground.getContext('2d'); if (!g) return;
    const { w, h, at } = map, spot = (X, Y, r, a) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, `rgba(28,18,14,${a})`); gr.addColorStop(0.6, `rgba(40,26,18,${a * 0.55})`); gr.addColorStop(1, 'rgba(40,26,18,0)'); g.save(); g.translate(X, Y); g.scale(1, 0.62); g.translate(-X, -Y); g.fillStyle = gr; g.fillRect(X - r, Y - r, r * 2, r * 2); g.restore(); };
    (map.props || []).forEach(p => { if (p.dr) spot((p.x + p.fw / 2) * TS, (p.y + p.fh) * TS - 6, p.pw * 0.75, 0.5); });   // 불탄 집 둘레 그을음
    for (let i = 0, t = 0; i < 16 && t < 300; t++) { const x = 3 + Math.floor(rnd() * (w - 6)), y = 3 + Math.floor(rnd() * (h - 6)); if (at(x, y) !== 0 && at(x, y) !== 5) continue; i++; spot((x + 0.5) * TS, (y + 0.5) * TS, 40 + rnd() * 50, 0.22 + rnd() * 0.18); }   // 여기저기 불탄 자국
  }
  function jjProps(map) {   // v224 그림은 game.js drawObj 가 img79 로 늦게 그림 (o.jj = 종류)
    const J = D.JJ, k = map.M.jj, cx = map.w >> 1, cy = map.h >> 1, O = (o, x, y, w, h, sy) => map.objs.push(Object.assign({ img: { width: w, height: h }, x: x - w / 2, y: y - h, sy }, o));
    if (k === 'hub') {
      J.ARM.forEach((A, i) => { const [dx, dy] = J.HUB_LAMP[A.dir], x = (cx + dx + 0.5) * TS, y = (cy + dy + 1) * TS - 4; O({ jj: 'lamp', ai: i }, x, y, 80, 150, y); });
      O({ jj: 'hole' }, cx * TS, cy * TS + 260, 640, 820, cy * TS - 40);
    }
    if (k === 'shrine') { const x = cx * TS, y = 12 * TS; O({ jj: 'shrine', ai: map.M.ji }, x, y + 120, 720, 720, y - 2); map.glows.push({ x, y: y - 60, r: 120, col: J.ARM[map.M.ji].col }); }
    if (k === 'boss') J.BOSS_ROCK.forEach(([dx, dy], i) => { const x = (cx + dx) * TS, y = (cy + dy + 1) * TS; O({ jj: 'rock', ri: i }, x, y + 6, 112, 112, y - 2); });
    jjDeco(map);
  }
  /* v224 진주성 던전 꾸미기 (선생님 11/28): 나무 칸 일부를 큰 Gemini 나무로 · 꽃 · 연꽃
   *  김시민 사당 = 소나무 숲 · 논개 사당 = 벚꽃 숲(꽃잎이 날림) · 황진 사당 = 민들레 꽃밭 · 그 밖 = 소나무·단풍·벚꽃·버드나무(물가)·개나리 */
  function jjDeco(map) {
    const k = map.M.jj, ji = map.M.ji, rnd = seeded('jjdeco-' + map.id), { w, h, at } = map, cx = w >> 1, cy = h >> 1;
    const theme = k === 'shrine' ? ['pine', 'dandelion', 'cherry'][ji] : 'mix';
    map.jjTheme = theme;
    const nearWater = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2]].some(([a, b]) => at(x + a, y + b) === 4);
    const TREE = { pine: ['jj_pine1', 'jj_pine2'], cherry: ['jj_cherry1', 'jj_cherry2'], maple: ['jj_maple'], willow: ['jj_willow'] };
    const SIZE = { pine: 150, cherry: 150, maple: 128, willow: 150 };
    const pickTree = (x, y) => { if (theme === 'pine') return rnd() < 0.9 ? 'pine' : 'maple'; if (theme === 'cherry') return rnd() < 0.88 ? 'cherry' : 'willow'; if (theme === 'dandelion') return rnd() < 0.5 ? 'maple' : 'cherry';
      if (nearWater(x, y) && rnd() < 0.6) return 'willow'; const r = rnd(); return r < 0.38 ? 'pine' : r < 0.62 ? 'maple' : r < 0.86 ? 'cherry' : 'willow'; };
    const keep = [], used = [];
    map.objs = map.objs.filter(o => {
      if (o.tx == null || at(o.tx, o.ty) !== 2) return true;
      if (used.some(([a, b]) => Math.abs(a - o.tx) + Math.abs(b - o.ty) < 2) || rnd() < 0.18) return true;   // 빈틈은 작은 나무 그대로
      used.push([o.tx, o.ty]); const t = pickTree(o.tx, o.ty), S = SIZE[t] * (0.85 + rnd() * 0.3), x0 = o.tx * TS + 16 + (rnd() - 0.5) * 10, y = (o.ty + 1) * TS - 2, im = TREE[t][Math.floor(rnd() * TREE[t].length)], flip = rnd() < 0.5, x = x0 + rootDx(im, S, flip);
      keep.push({ jj: 'deco', im, dw: S, flip, img: { width: S, height: S }, x: x - S / 2, y: y - S, sy: y, bx: x, by: y });
      return false;
    });
    map.objs.push(...keep);
    // 꽃 (밟고 지나갈 수 있음) · 연꽃 (물 위)
    const grass = (x, y) => (at(x, y) === 0 || at(x, y) === 5) && !(Math.abs(x - cx) < 2 && Math.abs(y - cy) < 2);
    const nFlower = theme === 'dandelion' ? 170 : theme === 'mix' ? 16 : 8, nBush = theme === 'dandelion' ? 6 : theme === 'mix' ? 6 : 3;
    const put = (im, n, S) => { for (let i = 0, t = 0; i < n && t < n * 8; t++) { const x = 2 + Math.floor(rnd() * (w - 4)), y = 2 + Math.floor(rnd() * (h - 4)); if (!grass(x, y)) continue; if (theme === 'dandelion' && im === 'jj_dandelion' && Math.hypot(x - cx, (y - 12) * 1.3) < 4.5) continue; i++;
      const s2 = S * (0.8 + rnd() * 0.4), bx = x * TS + rnd() * TS, by = y * TS + 10 + rnd() * 20; const up = im === 'jj_forsythia'; map.objs.push({ jj: 'deco', im, dw: s2, flip: rnd() < 0.5, flat: !up, still: true, noSh: true, img: { width: s2, height: s2 }, x: bx - s2 / 2, y: by - s2, sy: up ? by : by - 30, bx, by }); } };
    put('jj_dandelion', nFlower, theme === 'dandelion' ? 86 : 60); put('jj_forsythia', nBush, 70);
    // 연못: 물 칸 덩어리마다 Gemini 연못 그림을 덮어 둥글게 (돌 테두리 · 연꽃 · 잉어)
    const seen = new Set(), comps = [];
    (map.water || []).forEach(([tx, ty]) => { const k0 = ty * w + tx; if (seen.has(k0)) return; const q = [[tx, ty]], cs = []; seen.add(k0);
      while (q.length) { const [x, y] = q.pop(); cs.push([x, y]); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const X = x + a, Y = y + b, kk = Y * w + X; if (!seen.has(kk) && at(X, Y) === 4) { seen.add(kk); q.push([X, Y]); } }); }
      comps.push(cs); });
    comps.forEach((cs, i) => { const xs = cs.map(c => c[0]), ys = cs.map(c => c[1]), x0 = Math.min(...xs) * TS - 26, x1 = (Math.max(...xs) + 1) * TS + 26, y0 = Math.min(...ys) * TS - 22, y1 = (Math.max(...ys) + 1) * TS + 26;
      map.objs.push({ jj: 'deco', pond: true, im: 'jj_pond' + (1 + (i % 2)), flat: true, pw: x1 - x0, ph: y1 - y0, img: { width: x1 - x0, height: y1 - y0 }, x: x0, y: y0, sy: y0 - 200, bx: (x0 + x1) / 2, by: y1 }); });
    // v224 렉 줄이기 (선생님 11/28 16:25): 땅에 붙은 꽃·연못은 매 장면 그리지 않고 바닥 그림(map.ground)에 한 번만 구워 넣음 (황진 사당 48 → 60fps 목표)
    const flat = map.objs.filter(o => o.jj === 'deco' && o.flat); map.objs = map.objs.filter(o => !(o.jj === 'deco' && o.flat));
    flat.sort((a, b) => (b.pond ? 1 : 0) - (a.pond ? 1 : 0) || a.sy - b.sy);
    const bake = () => { const g = map.ground && map.ground.getContext('2d'); if (!g) return; let miss = null;
      flat.forEach(o => { if (o.baked) return; const im = img79(o.im); if (!im) { miss = o.im; return; } o.baked = true; g.save(); g.imageSmoothingEnabled = true;
        if (o.pond) g.drawImage(im, o.x, o.y, o.pw, o.ph);
        else { const w2 = o.dw, h2 = w2 * im.height / im.width; g.translate(o.bx, o.by); if (o.flip) g.scale(-1, 1); g.drawImage(im, -w2 / 2, -h2 + 4, w2, h2); }
        g.restore(); });
      if (miss) img79(miss, bake); };
    bake();
    if (false) (map.water || []).forEach(([tx, ty]) => { if (rnd() < 0.22) { const s2 = 44 + rnd() * 20, bx = tx * TS + 16 + (rnd() - 0.5) * 10, by = ty * TS + 24; map.objs.push({ jj: 'deco', im: 'jj_lotus', dw: s2, flip: rnd() < 0.5, flat: true, img: { width: s2, height: s2 }, x: bx - s2 / 2, y: by - s2, sy: ty * TS - 40, bx, by }); } });
  }
  // v150 글씨 새긴 바위 (18번 사냥터 숨은 입구 옆) — 푸른 돌 · 빛나는 새김 글씨
  let rockC = null;
  let steleC = null;
  function steleSprite() {   // v149 광개토대왕비 (임시 · 선생님 그림이 오면 game.js 가 그림으로 그림): 네모난 큰 돌비석 + 빼곡한 글씨 줄
    if (steleC) return steleC;
    const [c, x] = mk(70, 132);
    x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(35, 126, 32, 6, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1D2340'; x.fillRect(4, 112, 62, 16); x.fillStyle = '#6E6A60'; x.fillRect(6, 114, 58, 12); x.fillStyle = '#8C8776'; x.fillRect(6, 114, 58, 3);
    x.fillStyle = '#1D2340'; x.beginPath(); x.moveTo(12, 116); x.lineTo(9, 14); x.lineTo(20, 4); x.lineTo(52, 3); x.lineTo(61, 14); x.lineTo(58, 116); x.closePath(); x.fill();
    const g = x.createLinearGradient(10, 0, 60, 0); g.addColorStop(0, '#9A957F'); g.addColorStop(0.55, '#7F7A66'); g.addColorStop(1, '#5E5A4C');
    x.fillStyle = g; x.beginPath(); x.moveTo(14, 114); x.lineTo(12, 15); x.lineTo(21, 7); x.lineTo(50, 6); x.lineTo(58, 15); x.lineTo(56, 114); x.closePath(); x.fill();
    x.fillStyle = 'rgba(40,36,28,.55)'; for (let col = 0; col < 5; col++) for (let row = 0; row < 20; row++) if ((col * 7 + row * 3) % 11 !== 0) x.fillRect(18 + col * 7, 18 + row * 4.6, 4, 2.4);
    x.fillStyle = 'rgba(90,130,70,.55)'; [[14, 40, 5, 9], [50, 70, 6, 12], [16, 95, 7, 10], [44, 20, 5, 6]].forEach(([a, b, w, h]) => x.fillRect(a, b, w, h));   // 이끼
    x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(14, 16, 2, 96);
    return (steleC = c);
  }
  function rockSprite() {
    if (rockC) return rockC;
    const [c, x] = mk(78, 96);
    x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(39, 88, 34, 7, 0, 0, Math.PI * 2); x.fill();
    const path = () => { x.beginPath(); x.moveTo(12, 88); x.lineTo(8, 40); x.quadraticCurveTo(10, 10, 38, 6); x.quadraticCurveTo(66, 8, 70, 38); x.lineTo(66, 88); x.closePath(); };
    const g = x.createLinearGradient(0, 0, 78, 0); g.addColorStop(0, '#2E3858'); g.addColorStop(0.45, '#56628A'); g.addColorStop(1, '#262E4A');
    path(); x.fillStyle = g; x.fill(); x.lineWidth = 3; x.strokeStyle = '#141833'; x.stroke();
    x.fillStyle = 'rgba(159,184,240,.35)'; x.beginPath(); x.moveTo(16, 42); x.quadraticCurveTo(18, 16, 38, 11); x.lineTo(36, 18); x.quadraticCurveTo(22, 24, 22, 44); x.closePath(); x.fill();
    x.fillStyle = '#3E6A5A'; [[14, 80, 10, 5], [52, 82, 12, 4], [60, 30, 6, 4]].forEach(([a, b, ww, hh]) => x.fillRect(a, b, ww, hh));   // 이끼
    x.shadowColor = '#9AE6FF'; x.shadowBlur = 6; x.strokeStyle = '#9AE6FF'; x.lineWidth = 2;   // 새김 글씨 (빛)
    [[26, 26], [26, 42], [26, 58]].forEach(([a, b], i) => { x.beginPath(); x.moveTo(a, b); x.lineTo(a + 8, b); x.moveTo(a + 4, b - 5); x.lineTo(a + 4, b + 6); if (i !== 1) { x.moveTo(a + 1, b + 4); x.lineTo(a + 7, b + 4); } x.stroke(); });
    [[44, 26], [44, 42], [44, 58]].forEach(([a, b], i) => { x.beginPath(); x.moveTo(a, b - 4); x.lineTo(a + 8, b - 4); x.lineTo(a + 8, b + 5); x.moveTo(a, b + 1); x.lineTo(a + 6, b + 1); if (i === 2) { x.moveTo(a + 2, b + 6); x.lineTo(a + 8, b + 6); } x.stroke(); });
    x.shadowBlur = 0;
    return (rockC = c);
  }
  /* v233 선생님 11/29: 마을을 Gemini 한 장 그림으로 (통째 새 그림) — 그림에 맞춰 막힌 곳·건물·문·대장간·역참·분수·창고 자리를 다시 잡음
   *  칸 = 50×32 (1칸 32px · 그림 1600×1024) · solid [x,y,w,h] 막힘 · b[건물 종류] = [x,y,w,h,문 x] · forge/station [x,y,w,h(,역참지기 x,길 x)] · fountain [x,y] · store/shop [x,y] 픽셀 */
  const PAINTV = {
    v1: { img: 'vilv1_ground',   // 의주 (가을)
      b: { potion: [5, 5, 8, 5, 8], train: [18, 5, 6, 4, 21], school: [31, 2, 13, 9, 38], chief: [5, 18, 10, 7, 10] },
      forge: [42, 15, 4, 3], station: [43, 22, 6, 4, 42.5, 42], fountain: [24, 19], store: [964, 664], shop: [585, 650], npc: { station: [1412, 850] },
      solid: [[0, 0, 16, 4], [0, 4, 3, 3], [20, 0, 11, 3], [26, 3, 5, 4], [31, 0, 13, 2], [46, 0, 4, 10], [2, 7, 3, 3], [1, 9, 1, 2], [46, 9, 1, 2],
        [2, 15, 2, 2], [7, 14, 3, 3], [10, 14, 5, 1], [30, 15, 2, 2], [34, 17, 2, 2], [40, 19, 2, 1], [45, 15, 2, 3],
        [0, 16, 2, 13], [0, 29, 28, 3], [5, 25, 4, 3], [29, 25, 5, 4], [28, 28, 1, 2], [35, 25, 2, 3], [42, 24, 1, 2], [42, 27, 3, 3], [47, 26, 2, 3], [28, 30, 10, 1], [41, 30, 9, 1]] },
    v2: { img: 'vilv2_ground',   // 평양 (대숲 · 평양성 · 광개토대왕 던전 폐허는 국내성으로 옮겨 그림에서도 대숲으로 바꿈)
      b: { potion: [6, 7, 7, 4, 9], train: [18, 8, 5, 3, 20], school: [31, 6, 11, 5, 36], chief: [3, 14, 6, 5, 6], castle: [32, 17, 12, 9, 38] },
      forge: [20, 14, 5, 3], station: [18, 21, 7, 3, 25.5, 25], store: [848, 672], shop: [530, 700], npc: { g0: [205, 690], g1: [330, 610], g4: [650, 640] }, over: [[282, 672, 104, 60, 772]],
      solid: [[0, 0, 50, 4], [0, 4, 5, 5], [45, 4, 5, 5], [3, 19, 2, 1], [7, 19, 2, 1], [9, 21, 1, 3], [11, 21, 1, 3], [18, 24, 7, 3], [18, 27, 2, 2], [28, 14, 1, 2], [32, 14, 2, 2], [39, 14, 4, 2], [45, 13, 3, 3],
        [47, 18, 3, 14], [0, 20, 3, 12], [3, 27, 14, 5], [39, 26, 8, 6], [28, 30, 11, 2], [12, 19, 3, 4], [2, 14, 1, 5]] },   // v325 그림 속 담·벽 칸 (벽 넘어다니지 않게)
    v3: { img: 'vilv3_ground',   // 한양 (갈대 늪 · 한양 도성 문)
      b: { potion: [4, 3, 9, 6, 8], train: [18, 4, 5, 5, 20], school: [33, 2, 16, 9, 42], chief: [1, 14, 13, 9, 8], castle: [33, 14, 17, 9, 41] },   // v311 선생님 12/11: 건물 막힌 곳을 한 칸씩 줄임 (이장 댁·역참 사이 길 · 왼쪽 출구 · 도성 옆 길) → v325 선생님 12/13 '건물 벽을 넘어다님': 줄이며 그림 속 담·지붕까지 걸어 다녀서 그림 테두리에 맞춰 되돌림 (사이 길 x14·도성 옆 길 x30~32 는 그대로)
      forge: [19, 13, 6, 5], station: [16, 22, 12, 3, 22, 22], store: [930, 538], shop: [1225, 848],
      solid: [[0, 0, 50, 2], [0, 4, 4, 4], [13, 6, 3, 4], [24, 5, 6, 1], [27, 7, 3, 2], [16, 9, 1, 1], [31, 9, 1, 1], [17, 17, 2, 1], [15, 27, 6, 2], [33, 23, 1, 2],
        [0, 24, 8, 8], [11, 26, 1, 2], [10, 29, 7, 3], [28, 29, 22, 3], [43, 24, 7, 5], [16, 25, 3, 2], [37, 13, 10, 1]] },   // v325 역참 왼쪽 날개 아래 · 도성 지붕 꼭대기
    v4: { img: 'vilv4_ground',   // 충주 (모래 바닷가 · 소금밭)
      b: { potion: [8, 5, 7, 4, 11], train: [18, 6, 5, 4, 20], school: [29, 3, 14, 10, 35], chief: [7, 15, 9, 5, 11] },
      forge: [18, 15, 5, 4], station: [34, 20, 10, 5, 33, 33], fountain: [22, 22], store: [846, 752], shop: [625, 880],
      solid: [[0, 0, 50, 3], [0, 3, 4, 9], [0, 16, 4, 16], [45, 3, 5, 9], [45, 16, 5, 16], [8, 9, 2, 1], [24, 8, 3, 1], [16, 5, 1, 1], [26, 4, 1, 1], [27, 13, 1, 1], [30, 13, 2, 2], [33, 13, 1, 1], [39, 14, 3, 1], [42, 13, 2, 2],
        [6, 20, 4, 2], [12, 21, 4, 1], [16, 22, 1, 1], [24, 22, 1, 2], [29, 17, 3, 3], [28, 19, 5, 1], [36, 18, 1, 1], [40, 17, 2, 2], [42, 18, 1, 1], [27, 18, 1, 1], [34, 25, 10, 2], [27, 21, 3, 3], [26, 25, 1, 1], [12, 28, 18, 4], [37, 27, 13, 5], [4, 27, 3, 5], [6, 15, 1, 5], [15, 20, 1, 1]] },   // v325 그림 속 담·벽 칸 (벽 넘어다니지 않게)
    v5: { img: 'vilv5_ground',   // 남원 (돌산 · 광산 · 남원성)
      b: { potion: [14, 8, 3, 3, 15], train: [24, 3, 6, 4, 27], school: [31, 3, 15, 9, 38], chief: [5, 14, 10, 7, 10], castle: [32, 16, 11, 9, 37] },
      forge: [20, 14, 5, 3], station: [18, 21, 7, 3, 25.8, 25], store: [912, 610], shop: [500, 805],
      solid: [[0, 0, 50, 2], [0, 2, 2, 8], [46, 2, 4, 8], [4, 6, 1, 2], [6, 6, 2, 1], [10, 6, 3, 1], [12, 7, 1, 1], [4, 8, 3, 2], [9, 8, 4, 2], [18, 8, 5, 3], [0, 13, 4, 8], [44, 13, 6, 10], [41, 13, 3, 3], [32, 13, 2, 3], [40, 25, 10, 7], [0, 29, 24, 3], [28, 29, 12, 3],
        [2, 23, 4, 3], [4, 27, 4, 2], [13, 27, 3, 2], [15, 26, 1, 1], [18, 27, 5, 2], [22, 27, 3, 2], [28, 21, 1, 1], [15, 14, 1, 7], [4, 3, 4, 3]] },   // v325 그림 속 담·벽 칸 (벽 넘어다니지 않게)
    v6: { img: 'vilv6_ground',   // 진주 (눈 · 진주성 · 12시 진주성 던전 성문)
      b: { potion: [4, 5, 8, 4, 7], train: [17, 5, 5, 5, 19], school: [32, 2, 17, 10, 40], chief: [3, 17, 11, 8, 8], castle: [33, 15, 16, 10, 40] },
      forge: [18, 15, 7, 4], station: [17, 22, 9, 5, 21.5, 21], store: [928, 585], shop: [928, 765], open: [[40, 15, 1, 2], [37, 17, 8, 1]],
      solid: [[0, 0, 14, 4], [14, 0, 7, 2], [31, 0, 19, 2], [18, 0, 3, 3], [28, 0, 4, 3], [43, 0, 7, 3], [0, 6, 4, 4], [15, 5, 2, 2], [27, 9, 3, 3], [2, 14, 4, 3], [10, 14, 3, 2], [12, 15, 5, 4],
        [32, 18, 1, 8], [42, 25, 8, 7], [0, 28, 16, 4], [28, 29, 14, 3], [0, 13, 2, 15], [14, 8, 1, 4], [22, 8, 1, 4], [14, 11, 4, 1], [20, 11, 3, 1], [17, 27, 3, 1], [23, 27, 2, 1]] },   // v325 그림 속 담·벽 칸 (벽 넘어다니지 않게)
    v7: { img: 'vilv7_ground',   // 통영 (수군 포구 · 보라 수정 · 통제영 · 6시 이순신 던전)
      b: { potion: [5, 4, 8, 5, 9], train: [19, 3, 4, 4, 21], school: [32, 3, 15, 8, 39], chief: [4, 17, 11, 8, 9], castle: [32, 13, 12, 11, 38] },
      forge: [19, 13, 6, 5], station: [45, 22, 5, 4, 44, 44], store: [885, 665], shop: [945, 855], npc: { y0: [470, 885] },
      solid: [[0, 0, 50, 2], [0, 2, 4, 9], [47, 2, 3, 9], [47, 13, 3, 9], [3, 9, 3, 2], [10, 9, 6, 2], [26, 5, 3, 1], [25, 7, 4, 2], [17, 7, 2, 2], [22, 10, 1, 1], [0, 22, 3, 5], [13, 13, 4, 2], [17, 14, 2, 2], [7, 13, 1, 2], [2, 13, 5, 3],
        [41, 23, 2, 2], [18, 23, 5, 2], [18, 28, 4, 2], [15, 24, 3, 2], [0, 27, 8, 5], [8, 29, 10, 3], [28, 28, 12, 4], [46, 28, 4, 4], [13, 4, 1, 5], [17, 4, 13, 1], [17, 5, 1, 6], [17, 10, 3, 1], [22, 10, 8, 1], [29, 4, 1, 7], [36, 2, 8, 1], [15, 21, 2, 3], [45, 26, 5, 1]] },   // v325 그림 속 담·벽 칸 (벽 넘어다니지 않게)
    v8: { img: 'vilv8_ground',   // 동래 (구름 · 벚꽃)
      b: { potion: [4, 4, 10, 6, 8], train: [18, 4, 5, 6, 20], school: [32, 4, 15, 10, 39], chief: [2, 18, 14, 9, 9] },
      forge: [30, 18, 8, 4], station: [43, 18, 7, 4, 41.5, 41], fountain: [21, 21], store: [930, 880], shop: [966, 552], npc: { a1: [1330, 490] },
      solid: [[0, 0, 50, 3], [1, 3, 5, 3], [27, 3, 3, 3], [1, 7, 3, 4], [14, 7, 1, 3], [1, 12, 5, 1], [11, 12, 6, 1], [26, 10, 1, 1], [25, 12, 5, 1], [18, 11, 1, 2], [22, 11, 1, 2], [46, 11, 2, 4],
        [20, 21, 5, 3], [31, 22, 2, 1], [35, 24, 3, 1], [42, 26, 7, 4], [45, 23, 3, 3], [0, 29, 39, 3], [43, 30, 7, 2], [47, 4, 2, 7], [32, 3, 15, 1], [1, 18, 1, 9], [5, 17, 9, 1], [48, 22, 2, 4]] },   // v325 그림 속 담·벽 칸 (벽 넘어다니지 않게)
    v9: { img: 'vilv9_ground',   // 부산 (전쟁 진영 · 부산진성)
      b: { potion: [9, 4, 6, 4, 11], train: [19, 3, 7, 4, 22], school: [29, 3, 13, 10, 35], chief: [4, 12, 9, 7, 9], castle: [32, 18, 13, 10, 39] },
      forge: [17, 13, 6, 3], station: [15, 19, 7, 5, 23.5, 23], store: [790, 628], shop: [1090, 572],
      solid: [[0, 0, 50, 3], [0, 3, 3, 10], [0, 17, 3, 12], [47, 3, 3, 10], [47, 17, 3, 12], [3, 5, 4, 5], [43, 4, 4, 5], [24, 9, 5, 1], [17, 16, 6, 2], [10, 21, 5, 5], [3, 21, 3, 3], [3, 24, 4, 3],
        [11, 26, 3, 2], [28, 26, 3, 2], [44, 10, 3, 3], [0, 29, 38, 3], [42, 29, 8, 3], [3, 3, 16, 1], [17, 4, 2, 1], [26, 3, 3, 1], [42, 3, 5, 1], [15, 24, 4, 2], [45, 18, 1, 10]] }
  };
  function applyPaintV(map, P) {
    const { w, h, set, at, mid } = map, keepT = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = at(x, y), inDg = (map.dgs || []).some(d => { const T = DUNGEON[d.k]; return T && x >= d.x && y >= d.y && x < d.x + T.t[0].length && y < d.y + T.t.length; }); if (((v === 10 || v === 13) && inDg) || (map.gStele && y === map.gStele.ty && (x === map.gStele.tx || x === map.gStele.tx + 1))) keepT.push([x, y, v]); }   // 던전 입구·비석 칸은 그대로
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 2 : 0);
    const fill = (r, v) => { for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) set(x, y, v); };
    const RT = window.GoRPGRealTown && window.GoRPGRealTown.on(map.id) && map.M.big ? window.GoRPGRealTown : null; if (!RT) (P.solid || []).forEach(r => fill(r, 3));   // v574 새 그림 마을(realtown.js)은 그림 속 담·숲 칸이 없음
    map.buildings.forEach(b => { const q = P.b && P.b[b.type]; if (!q) return; b.x = q[0]; b.y = q[1]; b.w = q[2]; b.h = q[3]; b.door = { x: q[4] != null ? q[4] : b.x + Math.floor(b.w / 2), y: b.y + b.h - 1 }; if (RT) return; fill(q, 6); set(b.door.x, b.door.y, 7); });
    if (!RT) (P.open || []).forEach(r => fill(r, 0));   // v418 건물 자리 안에서 그림이 길·마당인 칸
    if (P.forge) { const f = P.forge; map.forge = { x: f[0], y: f[1], w: f[2], h: f[3] }; if (!RT) fill(f, 9); }
    if (P.station) { const t = P.station; map.station = Object.assign(map.station || {}, { x: t[0], y: t[1], w: t[2], h: t[3], nx: t[4], path: t[5] }); if (!RT) fill(t, 11); }
    if (P.fountain) { map.fx = P.fountain[0]; map.fy = P.fountain[1]; fill([map.fx, map.fy, 2, 2], 8); }
    if (P.stele && map.gStele) { const g = map.gStele; for (let i = keepT.length - 1; i >= 0; i--) if (keepT[i][2] !== 10 && keepT[i][2] !== 13) keepT.splice(i, 1); g.tx = P.stele[0]; g.ty = P.stele[1]; g.x = (g.tx + 1) * TS; g.y = (g.ty + 1) * TS; keepT.push([g.tx, g.ty, 3], [g.tx + 1, g.ty, 3]); }
    if (P.jj && map.jjGate) { map.jjGate.x = P.jj[0]; map.jjGate.y = P.jj[1]; }
    keepT.forEach(([x, y, v]) => set(x, y, v));
    for (let k = -2; k <= 3; k++) { if (map.exitL) { set(0, mid + k, 1); set(1, mid + k, 1); } if (map.exitR) { set(w - 1, mid + k, 1); set(w - 2, mid + k, 1); } }
    (map.gates || []).forEach(g => { if (g.side !== 'u' && g.side !== 'd') return; for (let k = g.a0; k <= g.a1; k++) for (let d = 0; d < 3; d++) set(k, g.side === 'u' ? d : h - 1 - d, 1); });   // 아래·위 출구 (이순신 던전 등)
    map.paintV = P; map.houses = []; map.props = []; map.ponds = [];
    if (RT) { map.paintV = Object.assign({}, P, { over: null }); map.artCut = RING[map.id] && RING[map.id].cut; const Q = RT.prep(map, P, seeded); map.buildings.forEach(b => { if (!(P.b && P.b[b.type])) return; fill([b.x, b.y, b.w, b.h], 6); set(b.door.x, b.door.y, 7); }); if (map.forge) { const f = map.forge; fill([f.x, f.y, f.w, f.h], 9); } if (map.station) { const t = map.station; fill([t.x, t.y, t.w, t.h], 11); } keepT.forEach(([x, y, v]) => set(x, y, v)); RT.fillIn(map, Q); }
  }
  function paintedArt(map) {
    if (map.rt) { map.mini = map.ground; map.reArt = () => { map.mini = map.ground; }; return; }   // v574 땅과 건물을 이미 새 그림으로 그림   // 바닥 전체 = 그림 · 나무·소품·건물 그림은 안 그림 (건물 이름표만 · game.js)
    const P = Object.assign({}, map.paintV, moodOf(map.M) ? { img: map.paintV.img.replace('_ground', 'm_ground') } : null), keep = () => { map.objs = (map.objs || []).filter(o => o.wall || o.cw || o.b || o.more || o.hb || o.sign || o.jjGate || o.ysSign && map.ext || map.ext && (o.tx != null ? !inArt(map, o.tx, o.ty) : o.jj === 'deco' ? !inArt(map, o.bx / TS | 0, (o.by - 3) / TS | 0) : o.p79 && !inArt(map, o.cx / TS | 0, (o.by - 6) / TS | 0))); if (map.way) { map.objs.push({ way: true, img: { width: 200, height: 176 }, x: map.way.x - 100, y: map.way.y - 170, sy: map.way.y }); map.objs.sort((a, b) => a.sy - b.sy); } (P.over || []).forEach(q => map.objs.push({ over: true, img: { width: q[2], height: q[3] }, x: q[0], y: q[1], sy: q[4] })); map.glows = (P.glows || []).map(g => ({ x: g[0], y: g[1], r: g[2] || 80, col: g[3] || '#FFD27A' })); };
    const art = () => { const im = img79(P.img); if (!im) return false; const g = map.ground.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; if (map.ext) { bigArt(g, map, im); if (map.cityWall && map.cityWall.inner) paintCityWall(map, g, 'g'); } else g.drawImage(im, 0, 0, map.w * TS, map.h * TS); if (map.sea) window.GoRPGHarbor.paint(map, g, { TS, mk, shade, seeded, noise2 }); return true; };
    keep(); map.reArt = () => { keep(); if (art()) map.mini = map.ground; }; if (!art()) img79(P.img, map.reArt); else map.mini = map.ground;
  }
  /* ================= 큰 도시 넓히기 (선생님 12/26 21:46: 주요 도시를 더 크게, 앞으로 사람(NPC)이 많이 들어갈 자리) =================
   *  원래 마을 50×32칸은 왼쪽 위에 그대로 두고(건물·문·던전 입구·사람 자리가 하나도 안 움직임) 오른쪽과 아래에 새 동네를 붙여 78×46칸으로 만듦
   *  오른쪽·아래 출구는 새 가장자리로 옮기고 길을 이어 줌 · 새 동네 = 장터 마당 + 아랫길 + 민가 + 빈터(map.lots = 앞으로 사람을 세울 자리, 칸 좌표) */
  const OW = 50, OH = 32, BW = 78, BH = 46, PASS = { v1: 40, v9: 39 };   // PASS = 아래 출구가 없는 그림 마을에서 아랫동네로 내려가는 칸 (그림 속 길 자리)
  /* 그림 마을의 새 동네 땅은 그 그림에서 풀밭·길 빛깔을 재어 같은 색으로 맞춤: [풀밭 칸 x, y, 길 칸 x, y] */
  const SAMPLE = { v1: [31.5, 21, 24, 12.2], v2: [14, 16.3, 14, 12], v3: [46, 25, 27, 12], v4: [9, 26.2, 31, 13.6], v5: [6, 24, 14, 12], v6: [14, 21, 12, 13.6], v7: [28.7, 17, 26, 23], v8: [16, 13.5, 12, 15.2], v9: [15, 14.5, 26.4, 22] };
  const GRASS = { v2: [82, 90, 44], v4: [104, 98, 46] };   // 충주: 그림 속은 모래 마당이라 새 동네까지 흙빛이 되던 것을 그림 둘레의 풀빛으로
  const LOOK = { v3: 1, v4: 1, v7: 1, v9: 4 };   // 새 동네의 나무: 그림 속 숲과 어울리는 지역의 것으로 (선인장·수정·숯나무 대신)
  function extTex(map, TX) {
    const S = map.ext && map.paintV && SAMPLE[map.id], art = S && img79(vilArt(map.M)); if (!art) return null; const k = art.naturalWidth / OW;
    const avg = (im, a, b, s) => { const [, x] = mk(1, 1); x.imageSmoothingEnabled = true; const [c2, x2] = mk(16, 16); x2.drawImage(im, a, b, s, s, 0, 0, 16, 16); const d = x2.getImageData(0, 0, 16, 16).data, r = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let q = 0; q < 3; q++) r[q] += d[i + q] / 256; return r; };
    return TX.map((n, i) => { const im = img79(n); if (i > 1) return im; const [c, x] = mk(im.naturalWidth, im.naturalHeight), want = !i && GRASS[map.id] || avg(art, S[i * 2] * k, S[i * 2 + 1] * k, k * 0.8), have = avg(im, 0, 0, im.naturalWidth); x.drawImage(im, 0, 0); const D2 = x.getImageData(0, 0, c.width, c.height), d = D2.data; for (let p = 0; p < d.length; p += 4) { const g = ((d[p] + d[p + 1] + d[p + 2]) - (have[0] + have[1] + have[2])) / 3 * 0.42; for (let q = 0; q < 3; q++) d[p + q] = want[q] + g * (want[q] / 160 + 0.35); } x.putImageData(D2, 0, 0); return c; });
  }
  const MARKET = [['kr_pavil2', 62, 24, 4, 2, 166], ['dc_jars', 60, 28, 2, 1, 64], ['dc_lantern', 59, 23, 1, 1, 46], ['dc_lantern', 68, 25, 1, 1, 46], ['dc_jangseung', 61, 36, 1, 1, 70], ['dc_hay', 47, 42, 2, 1, 84], ['kr_well', 22, 42, 2, 1, 96], ['dc_hay', 33, 42, 2, 1, 80]];
  function bigTown(map) {
    const { id, w, h, mid, t: t0 } = map, W = BW, H = BH, t = new Uint8Array(W * H), rnd = seeded('big-' + id), pv = !!map.paintV, FREE = [0, 2, 3, 5];
    if (!(map.gates || []).some(g => g.side === 'd')) { const c = PASS[id] || w >> 1, g = { side: 'd', a0: c - 3, a1: c + 2 }; for (let k = g.a0 + 1; k < g.a1; k++) for (let d = 0; d < 3; d++) if (FREE.includes(map.at(k, h - 1 - d))) map.set(k, h - 1 - d, pv ? 0 : 1); openGate(map, g); map.pass = c; }
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 2 : t[y * W + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) t[y * W + x] = v; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, t0[y * w + x]);
    if (!pv) { for (let y = 1; y < h; y++) if (at(w - 1, y) === 2) set(w - 1, y, 0); for (let x = 1; x < w; x++) if (at(x, h - 1) === 2) set(x, h - 1, 0); }
    // 테두리 숲
    for (let x = 0; x < W; x++) { if (x >= w) { set(x, 0, 2); if (rnd() < 0.6) set(x, 1, 2); } set(x, H - 1, 2); if (rnd() < 0.5) set(x, H - 2, 2); }
    for (let y = 0; y < H; y++) { if (y >= h) { set(0, y, 2); if (rnd() < 0.5) set(1, y, 2); } set(W - 1, y, 2); if (rnd() < 0.5) set(W - 2, y, 2); }
    if (pv) { for (let y = 1; y < h + 1; y++) for (let x = w; x < w + 2; x++) if (rnd() < 0.62) set(x, y, 2); for (let x = 1; x < w + 1; x++) for (let y = h; y < h + 2; y++) if (rnd() < 0.62) set(x, y, 2); }   // 그림과 새 땅이 만나는 곳은 나무로 가림
    // 길
    const roads = [], plazas = [], old = map.roads && map.roads.find(r => r.main), cy = mid + 1, line = (pts, wd, main) => { const r = { pts, w: wd, main: !!main }; r.d = denseCurve(pts); roads.push(r); }, y0 = pv || !old ? cy : old.d[old.d.length - 1][1], VX0 = 64, LY = 39;
    { const p = [[pv ? w - 0.5 : w - 1, y0]]; for (let x = w + 4; x <= W - 5; x += 4) p.push([x, cy + 0.35 * Math.sin(x * 0.31)]); p.push([W - 2, cy], [W + 1, cy]); line(p, 2.6, true); }
    line([[VX0, cy], [VX0 + 0.4, 17], [VX0, 21], [VX0 - 0.3, 29], [VX0 + 0.3, 34], [VX0, LY]], 2.3);
    // 새 동네의 골목 (선생님 12/27 13:20 "건물과 길도 자연스럽게"): 광장 양옆으로 굽은 골목, 끝은 고리로 이어짐
    const X0 = w + 3.5, X1 = W - 4.5; line([[X0, 21.6], [X0 + 4, 21.1], [VX0 - 3, 22], [VX0 + 3, 22], [X1 - 3, 21.2], [X1, 21.8]], 2.2); line([[X0, 30.6], [X0 + 4, 31], [VX0, 30.4], [X1 - 4, 31], [X1, 30.5]], 2.2); line([[X0, 21.6], [X0 - 0.7, 26], [X0, 30.6], [X0 + 0.5, 35], [X0, LY]], 2.2); line([[X1, cy], [X1 + 0.5, 16], [X1, 21.8], [X1 + 0.6, 26], [X1, 30.5], [X1 - 0.4, 35], [X1, LY]], 2.2);
    { const p = []; for (let x = 5; x <= W - 4.5; x += 4) p.push([x, LY + 0.45 * Math.sin(x * 0.27)]); line(p, 2.4); }
    map.gates.forEach(g => { const c = gateMid(g); if (g.side === 'd') line([[c, h - 0.5], [c, h + 3], [c, LY], [c, H - 3], [c, H + 1]], 2.5); else if (g.side === 'r' && !(g.a0 <= mid + 1 && g.a1 >= mid)) line([[w - 0.5, c], [w + 4, c], [VX0, c], [W - 3, c], [W + 1, c]], 2.4); });
    if (map.pass) line([...(pv ? [] : [[map.pass, 23.5], [map.pass, 27]]), [map.pass, h - 0.5], [map.pass, h + 3], [map.pass, LY]], 2.4);
    plazas.push({ x: VX0, y: 25, r: 5.2 }, { x: 25, y: LY, r: 2.6 }, { x: VX0, y: LY, r: 2.8 }, { x: w + 6, y: 10.2, r: 1.9 });
    const inRoad = (X, Y) => roads.some(r => r.d.some(([x, y]) => (x - X) ** 2 + (y - Y) ** 2 <= (r.w / 2) ** 2)) || plazas.some(q => (q.x - X) ** 2 + (q.y - Y) ** 2 <= q.r * q.r);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if ((x >= w - 1 || y >= h - 1 || map.pass && !pv && y > 21 && Math.abs(x + 0.5 - map.pass) < 1.4) && FREE.includes(at(x, y)) && inRoad(x + 0.5, y + 0.5)) set(x, y, 1);
    map.gates.forEach(g => { if (g.side !== 'r' && g.side !== 'd') return; for (let k = g.a0; k <= g.a1; k++) for (let d = 0; d < 2; d++) { if (g.side === 'r') set(W - 1 - d, k, 1); else set(k, H - 1 - d, 1); } });
    for (let y = cy - 3; y <= cy + 1; y++) for (let x = w - 1; x < w + 1; x++) if (y >= cy - 1) set(x, y, 1);
    // 장터 물건 · 민가 · 빈터
    map.props = map.props || []; map.lots = [];
    const put = (n, x0, y0, fw, fh, pw, o) => { for (let y = y0 - (o ? 2 : 0); y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) if (!FREE.includes(at(x, y)) && !(at(x, y) === 1 && !o)) return false;
      if (o) for (let y = y0 - 1; y <= y0 + fh; y++) for (let x = x0 - 1; x <= x0 + fw; x++) if (at(x, y) === 10) return false;
      for (let y = y0 - (o ? 4 : 1); y <= y0 + fh; y++) for (let x = x0 - 1; x <= x0 + fw; x++) if ((x >= w || y >= h) && x < W - 1 && y < H - 1 && y > 0 && x > 0 && [2, 3].includes(at(x, y))) set(x, y, 0);
      for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) set(x, y, 10); map.props.push(Object.assign({ n, x: x0, y: y0, fw, fh, pw }, o || {})); return true; };
    MARKET.forEach(q => put(...q));
    const war = map.M.kor ? null : WAR_VIL[map.M.region], sn = map.M.region === 5 ? 's' : '', pool = ['n_kr_h4', 'n_kr_h1', 'n_kr_h2', 'n_kr_h6', 'n_kr_h3', 'n_kr_h5'];
    const S = []; [[7, [59, 66, 72]], [17, [52, 57, 66, 71]], [27, [52, 57, 69]], [35, [52, 57, 66, 71]], [35, [3, 9, 15, 28, 34, 45]]].forEach(([y, xs]) => xs.forEach(x => S.push([x, y])));   // 모두 아래쪽 골목을 바라보는 줄
    let k = Math.floor(rnd() * 5); S.forEach(([x, y], i) => { if (x < 10 && map.gates.some(g => g.side === 'l' && MAPBY[g.to] && MAPBY[g.to].ship)) return; if (y > 40 && map.gates.some(g => g.side === 'd' && Math.abs(gateMid(g) - x - 2) < 7)) return; if (i % 6 === 4) { if (FREE.includes(at(x + 1, y + 1))) map.lots.push([x + 2, y + 1.6]); return; } const n = pool[k++ % pool.length], Q = { fw: 5, fh: 2, pw: 174 }; if (!put(n + sn, x, y, Q.fw, Q.fh, Q.pw, { house: true })) map.lots.push([x + 2, y + 1.6]); });
    map.lots = map.lots.concat([[60.5, 22.5], [67, 22.8], [60.5, 27.5], [66.5, 28.5], [64, 28.8], [23.5, 38.4], [26.8, 38.4]]).filter(([x, y]) => !SOLID[at(Math.floor(x), Math.floor(y))]);
    // 빈 풀밭에 나무·꽃 (길 옆과 빈터는 비움)
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { if (x < w + 1 && y < h + 1 || at(x, y) !== 0) continue; let near = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ([1, 10].includes(at(x + i, y + j))) near = true; for (let j = 1; j <= 4 && !near; j++) for (let i = -1; i <= 1; i++) if ([10, 6, 7].includes(at(x + i, y - j))) near = true; /* 나무가 집·돌담을 덮지 않게 */ if (map.lots.some(([a, b]) => Math.abs(a - x - 0.5) < 2.5 && Math.abs(b - y - 0.5) < 2)) near = true; const r = rnd(); if (!near && r < 0.07) set(x, y, 2); else if (r < 0.2) set(x, y, 5); }
    // 새 동네의 빈 풀밭을 골고루 채움 (선생님 12/29): 나무에서 먼 곳부터. 집 앞과 위쪽 길은 덮지 않음
    { const R2 = seeded('bigt-' + id), C = [], TR = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const v = at(x, y); if (v === 2) TR.push([x, y]); else if ((v === 0 || v === 5) && y > 2 && (x > w + 1 || y > h + 1)) C.push([x, y]); }
      for (let i = C.length - 1; i > 0; i--) { const j = Math.floor(R2() * (i + 1)); [C[i], C[j]] = [C[j], C[i]]; }
      for (const [gap, p] of [[4.2, 1], [3, 0.8], [2.4, 0.35]]) for (const [x, y] of C) { if (R2() > p || at(x, y) === 2 || TR.some(q => Math.hypot(q[0] - x, (q[1] - y) * 1.25) < gap) || map.lots.some(([a, b]) => Math.abs(a - x - 0.5) < 1.6 && Math.abs(b - y - 0.5) < 1.4)) continue; let bad = at(x, y - 1) === 1; for (let j = -1; j <= 3 && !bad; j++) for (let i = -1; i <= 1; i++) if ([10, 6, 7].includes(at(x + i, y - j))) bad = true; if (bad) continue; set(x, y, 2); TR.push([x, y]); } }
    // 출구·푯말 옮기기
    map.ext = true; map.spread = { a1: [73.5, mid + 2.3], a2: [54.5, 30.9], a3: [46, 39.4], v1: [13, 39.4], gear: [67.6, 27.2], e0: [59.5, 27], y1: [66, 31.2], y3: [54, 22] }; map.t = t; map.w = W; map.h = H; map.at = at; map.set = set; map.startR = { x: (W - 2.5) * TS, y: (mid + 1) * TS };
    if (map.ysSign) map.ysSign.y += (H - h) * TS;
    map.hellAt = [w + 6, 10.6]; harborTown(map); map.props.forEach(p => img79(p.n));   // 걸어가기 전에 미리 받기
    map.roads = pv ? roads : (map.roads || []).concat(roads); map.plazas = pv ? plazas : (map.plazas || []).concat(plazas);
    return map.t;
  }
  /* 그림 마을 가운데 뱃길이 있는 곳 (부산·통영 = 오른쪽·아래로 바다를 더 붙임 · 의주 = 왼쪽 가장자리가 압록강) */
  /* ================= 큰 고을을 한가운데로 (선생님 12/29 22:42 "왼쪽 위에 치우친 것들을 가운데에, 동서남북에 집을 둬서 둘러싸인 느낌") =================
   *  원래 마을 그림(50×32칸)을 새 지도의 가운데에 놓고, 그림 둘레의 어두운 숲(cut)은 오려 내 새 땅과 이음 · 사방에 고리 길과 집 */
  /* 큰 고을의 내성 (선생님 12/29 23:42 「주요 도시 9개 크기를 약간 더 키워서 내성을」 · 문과 성이 건물에 겹치지 않게 · 성 안팎의 길이 이어지게)
   *  숫자는 모두 그 마을 그림(50×32칸)의 칸. cut 오려 낼 둘레 숲 · road [왼쪽, 오른쪽] 그림 속 큰길의 줄 · u·d 북문·남문 자리 · way 성문에서 그림 속 길까지 새로 낼 길 · clear 나무를 심지 않는 곳
   *  그림과 성벽 사이는 옆 2칸·위 1칸·아래 2칸을 비워 두므로 성벽이 건물에 닿지 않음 */
  const RING = {
    v1: { road: [13, 12.8], u: 18, d: 40, names: ['서문', '동문', '북문', '남문'], way: [[[18.4, -4], [18.6, 0.6]], [[40.4, 36], [40.4, 30.6]]],
      cut: [[0, 0, 12, 4.2], [0, 4, 2.2, 7.4], [0, 12.9, 4.8, 7], [0, 20, 4.6, 12], [0, 28.4, 21, 3.6], [12, 0, 5, 3], [20, 0, 11, 3], [25.6, 0, 5.4, 7.2], [31, 0, 3.9, 2.3], [34.9, 0, 7.6, 1.5], [42.4, 0, 7.6, 2.8], [45.6, 2, 4.4, 6.4], [47, 4, 3, 7.4], [49, 14, 1, 18]] },
    v2: { road: [12.4, 12.4], u: 25, d: 26, names: ['보통문', '대동문', '칠성문', '정양문'], way: [[[25.4, -4], [25.6, 2], [25.7, 5.4]], [[26.3, 36], [26.3, 30.5]], [[16.2, 27.8], [17.6, 29.6], [21, 30.8], [26, 31]]],
      cut: [[0, 0, 50, 4.7], [0, 4.7, 5.6, 5.3], [44.2, 4.7, 5.8, 4.3], [0, 9, 2.8, 2.7], [47.2, 9, 2.8, 2.7], [13.4, 14.15, 4.4, 3.6], [0, 14.1, 2, 18], [2, 27, 6, 5], [8, 27.6, 8.6, 4.4], [47.6, 14, 2.4, 18], [38.6, 27.4, 11.4, 4.6], [28, 30.2, 11, 1.8], [0, 31, 17.4, 1]] },
    v4: { road: [15.5, 15.3], u: 25, d: 33, names: ['서문', '동문', '북문', '남문'], way: [[[25.4, -4], [25.5, 4], [25.4, 12]], [[33, 36], [32.4, 31], [32.1, 26], [31.4, 22.4], [28.6, 21.2], [25.4, 20.6]]],
      cut: [[0, 0, 5, 14], [45.6, 0, 4.4, 14], [0, 0, 33, 2.6], [33, 0, 6, 2.6], [39, 0, 11, 3.6], [0, 17, 6, 15], [46.2, 17, 3.8, 15], [0, 27.6, 50, 4.4], [24.3, 2, 3.8, 9.4], [26.2, 20.6, 3.9, 4.8], [27.4, 26.2, 7.2, 5.8]] },
    v5: { road: [12.5, 12.5], u: 15, d: 27, names: ['서문', '동문', '북문', '남문'], way: [[[15.4, -4], [15.5, 3], [15.4, 8], [15.4, 12.4]], [[26.6, 36], [26.5, 30.6]]],
      cut: [[0, 0, 50, 1.9], [0, 0, 2.2, 9.8], [47, 0, 3, 9.9], [13, 0, 10.4, 7.2], [13.2, 7, 4.4, 4.6], [0, 14.2, 2, 17.8], [48.1, 14, 1.9, 18], [0, 29.7, 25, 2.3], [28, 29.7, 11, 2.3], [38.6, 29, 11.4, 3]] },
    v6: { road: [14, 13.9], u: 25, d: 21, names: ['서문', '동문', '공북문', '남문'], way: [[[25.2, -4], [25.2, 0.4]], [[21, 36], [21, 31.6], [21.8, 30.2]]],
      cut: [[0, 0, 14.4, 4.3], [14, 0, 8.4, 1.6], [18.6, 0, 3.4, 3.5], [28.4, 0, 3.3, 3.5], [31.4, 0, 18.6, 1.5], [44.6, 0, 5.4, 3.3], [0, 15, 2.2, 17], [0, 27.4, 15.6, 4.6], [28.2, 29.1, 14, 2.9], [46.6, 24, 3.4, 8], [41.6, 28.6, 8.4, 3.4]] },
    v7: { road: [12.9, 12.9], u: 31, d: 25, names: ['서문', '동문', '북문', '남문'], way: [[[31, -4], [31, 3], [31, 8], [31, 12.4]], [[25, 36], [25, 31]]],
      cut: [[0, 0, 50, 1.4], [0, 0, 17, 3], [17, 0, 14, 2.3], [23.6, 0, 8, 4.1], [31.4, 0, 3.7, 3], [44.3, 0, 5.7, 2.9], [0, 3, 3.1, 8], [0, 14.4, 2.4, 8.4], [0, 27.2, 8.2, 4.8], [8, 28.6, 14.8, 3.4], [17.8, 27.8, 4.4, 2.6], [27.6, 29.1, 16.6, 2.9], [44, 29, 6, 3], [47.4, 0, 2.6, 11.8], [47.6, 14.2, 2.4, 6.8], [28.4, 9.8, 3.6, 2.1]] },
    v8: { road: [15.1, 16], u: 31, d: 41, names: ['서문', '동문', '북문', '남문'], tree: [['n_t_cherry', 50.6, 28, 190], ['n_t_cherry', 50.8, 22.4, 160]], way: [[[31, -4], [31, 3], [31, 9], [31, 15]], [[41, 36], [40.7, 31]], [[4, 15.1], [8.6, 15.1]]],
      cut: [[0, 0, 50, 2.3], [0, 0, 6.4, 4.4], [6, 0, 12, 4.4], [0, 4, 3.7, 2.8], [14, 0, 11.6, 3.7], [25.4, 0, 6.3, 6.6], [31.4, 0, 3.6, 3.5], [43.2, 0, 6.8, 3.3], [48.3, 0, 1.7, 14.6], [0, 16.6, 1, 15.4], [0, 28.3, 7.7, 3.7], [7.6, 30, 16.2, 2], [23.4, 27.6, 16, 4.4], [45.6, 30.4, 4.4, 1.6]] },
    v9: { road: [15.4, 15.4], u: 28, d: 39, names: ['금루관', '진동문', '구장루', '진남문'], way: [[[28, -4], [28, 3], [28, 9], [27.4, 12.6]], [[39.2, 36], [39.1, 31]], [[-3, 15.4], [1.4, 14.8], [2.8, 12.6], [4.4, 10.8], [9, 10.7], [12.6, 11.2], [14.4, 11.6]]],
      cut: [[0, 0, 50, 2.7], [0, 0, 2.3, 14], [0, 0, 4.6, 4.2], [47.9, 2, 2.1, 9], [0, 16.6, 2, 15.4], [48.3, 16.6, 1.7, 15.4], [0, 29.7, 36.4, 2.3], [41.8, 29.7, 8.2, 2.3], [2.4, 8.7, 4.6, 3]] }
  };
  const RG = { l: 23, t: 18, w: 96, below: 15 };   // 그림의 왼쪽·위 자리, 지도 너비, 남쪽 성벽 아래 칸 수
  const inArt = (map, x, y) => { const a = map.artAt; if (!a) return x < OW && y < OH; const X = x + 0.5 - a.x, Y = y + 0.5 - a.y; return X >= 0 && Y >= 0 && X < OW && Y < OH && !a.cut.some(q => X >= q[0] && Y >= q[1] && X < q[0] + q[2] && Y < q[1] + q[3]) && !a.way.some(q => (X - q[0]) ** 2 + (Y - q[1]) ** 2 < 2.2); };
  /* 성벽 네모(I)에 성문·계단·군사·약한 곳을 놓음. G = [쪽, 가운데 칸] · 한양(capital.js)도 씀 */
  function layWall(map, I, G) {
    const { at, set } = map, span = (a, b, bad, n, len) => { const o = []; for (let i = 0; i < n; i++) { const w = (b - a - len) / n, m = a + w * (i + 0.5); let v = null; for (let d = 0; d < w; d += 0.5) { v = [m + d, m - d].find(q => q >= a && q + len <= b && !bad(q, q + len)); if (v != null) break; } if (v != null) o.push(v); } return o; };
    map.cityWall = Object.assign(I, { inner: true, gates: [] });
    for (let y = I.y0 - 1; y <= I.y1; y++) for (let x = I.x0; x <= I.x1; x++) if (y < I.y0 + 3 || y > I.y1 - 4 || x < I.x0 + 2 || x > I.x1 - 2) set(x, y, 10);
    I.gates = G.map(([side, c]) => ({ side, cut: [Math.round(c) - 2, Math.round(c) + 1] }));
    I.gates.forEach(q => { for (let a = q.cut[0]; a <= q.cut[1]; a++) { if (q.side === 'l' || q.side === 'r') for (let x = q.side === 'l' ? I.x0 : I.x1 - 1, e = x + 2; x < e; x++) set(x, a, 1); else for (let y = q.side === 'u' ? I.y0 - 1 : I.y1 - 3, e = q.side === 'u' ? I.y0 + 3 : I.y1 + 1; y < e; y++) set(a, y, 1); } });
    const gc = s => { const g = I.gates.find(q => q.side === s); return g ? g.cut[0] + 2 : -99; }, near = (s, r) => (a, b) => b > gc(s) - r && a < gc(s) + r;
    I.stairs = [];   // 성문에서 9칸 옆, 바로 안쪽이 걸을 수 있는 땅인 곳
    ['u', 'd'].forEach(s => { const c = gc(s) < 0 ? (I.x0 + I.x1) >> 1 : gc(s), y = s === 'u' ? I.y0 + 3 : I.y1 - 4; for (const d of [9, -11, 10, -12, 11, -13, 13, -15, 16, -18]) { const x = c + d; if (x < I.x0 + 5 || x > I.x1 - 6 || SOLID[at(x, y)] || SOLID[at(x + 1, y)]) continue; I.stairs.push({ s, x }); break; } });
    I.stairs.forEach(q => { for (let x = q.x; x < q.x + 2; x++) for (let y = q.s === 'u' ? I.y0 : I.y1 - 3; y < (q.s === 'u' ? I.y0 + 3 : I.y1 - 2); y++) set(x, y, 1); });
    I.weak = []; I.archers = [];
    ['u', 'd'].forEach(s => { const st = I.stairs.find(q => q.s === s), bad = (a, b) => near(s, 7)(a, b) || !!st && b > st.x - 1 && a < st.x + 3; span(I.x0 + 4, I.x1 - 3, bad, 2, 3).forEach(v => I.weak.push([s, Math.round(v)])); span(I.x0 + 3, I.x1 - 2, near(s, 7), 4, 1).forEach(v => I.archers.push([s, v + 0.5])); });
    ['l', 'r'].forEach(s => { const bad = (a, b) => b > gc(s) - 5 && a < gc(s) + 7; span(I.y0 + 4, I.y1 - 5, bad, 2, 3).forEach(v => I.weak.push([s, Math.round(v)])); span(I.y0 + 4, I.y1 - 5, bad, 2, 1).forEach(v => I.archers.push([s, v + 0.5])); });
    { const S = WALLST[I.nat || 'kr']; I.door = S.door; I.bow = S.bow; wallImgs(I).concat(S.bow).forEach(n => img79(n)); }
  }
  function ringTown(map) {
    const { id, w, h, t: t0 } = map, C = RING[id], ox = RG.l, oy = RG.t, W = RG.w, I = { x0: ox - 4, y0: oy - 4, x1: ox + OW + 3, y1: oy + OH + 5 }, H = I.y1 + RG.below, t = new Uint8Array(W * H), rnd = seeded('ring-' + id), FREE = [0, 2, 3, 5];
    { const way = []; C.way.forEach(p => denseCurve(p).forEach(q => { const z = way[way.length - 1]; if (q[0] > -1 && q[0] < OW + 1 && q[1] > -1 && q[1] < OH + 1 && !(z && Math.hypot(z[0] - q[0], z[1] - q[1]) < 0.5)) way.push([q[0], q[1]]); })); map.artAt = { x: ox, y: oy, cut: C.cut, way }; }
    // 1) 원래 마을의 자리를 모두 가운데로 옮김
    const px = p => p && [p[0] + ox * TS, p[1] + oy * TS].concat(p.slice(2)), P = map.paintV, names = C.names;
    new Set(map.buildings.concat(map.doors)).forEach(b => { b.x += ox; b.y += oy; b.door = Object.assign({}, b.door, { x: b.door.x + ox, y: b.door.y + oy }); });
    if (map.forge) map.forge = Object.assign({}, map.forge, { x: map.forge.x + ox, y: map.forge.y + oy });
    if (map.station) { const q = map.station; map.station = Object.assign({}, q, { x: q.x + ox, y: q.y + oy, nx: q.nx + ox, path: q.path + ox }); }
    if (map.fx != null) { map.fx += ox; map.fy += oy; }
    if (map.way) { map.way.x += ox * TS; map.way.y += oy * TS; }
    if (map.jjGate) map.jjGate.x += ox * TS; if (map.ysSign) { map.ysSign.x += ox * TS; map.ysSign.y += (H - h) * TS; }
    map.paintV = Object.assign({}, P, { store: px(P.store), shop: px(P.shop), over: P.over && P.over.map(q => [q[0] + ox * TS, q[1] + oy * TS, q[2], q[3], q[4] + oy * TS]), glows: P.glows && P.glows.map(px), npc: P.npc && Object.fromEntries(Object.entries(P.npc).map(([k, v]) => [k, px(v)])) });
    map.gates = map.gates.map(g => { const d = g.side === 'l' || g.side === 'r' ? oy : ox; return Object.assign({}, g, { a0: g.a0 + d, a1: g.a1 + d }); });
    const mid = map.mid = map.mid + oy, cy = mid + 1, at = map.at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 2 : t[y * W + x]), set = map.set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) t[y * W + x] = v; };
    map.ext = true; map.t = t; map.w = W; map.h = H;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inArt(map, x + ox, y + oy)) { const v = t0[y * w + x]; set(x + ox, y + oy, (x === 0 || y === 0 || x === w - 1 || y === h - 1) && v === 2 ? 0 : v); }
    // 1-2) 북쪽 던전 입구: 지도 맨 끝 길 대신 성 밖 고리 길 바로 위에 입구 건물을 세움
    const DGF = FORT(), forts = map.gates.filter(g => g.side === 'u' && DGF[g.to]); map.gates = map.gates.filter(g => !forts.includes(g)); map.jjGate = null;
    map.dgs = (map.dgs || []).concat(forts.map(g => ({ k: DGF[g.to][0], x: Math.round(gateMid(g)) - 5, y: 4, to: g.to, label: DGF[g.to][1], glow: DGF[g.to][2], fort: true })));
    // 2) 테두리 숲
    for (let x = 0; x < W; x++) [[0, 1], [1, 0.75], [2, 0.3], [H - 1, 1], [H - 2, 0.55]].forEach(([y, p]) => { if (rnd() < p) set(x, y, 2); });
    for (let y = 0; y < H; y++) [[0, 1], [1, 0.6], [W - 1, 1], [W - 2, 0.6]].forEach(([x, p]) => { if (rnd() < p) set(x, y, 2); });
    // 3) 길: 성문을 지나는 큰길 · 성을 한 바퀴 도는 고리 길 · 성문에서 그림 속 길까지
    const roads = [], plazas = [], line = (pts, wd, main) => { const r = { pts, w: wd, main: !!main }; r.d = denseCurve(pts); roads.push(r); }, L = 10, R2 = W - 10, U = 9.4, B = I.y1 + 8.6, wav = (a, b, f) => { const n = Math.max(2, Math.round(Math.abs(b - a) / 5)), o = []; for (let i = 0; i <= n; i++) o.push(f(a + (b - a) * i / n)); return o; };
    const gl = Math.round(oy + C.road[0]), gr = Math.round(oy + C.road[1]), gu = ox + C.u, gd = ox + C.d, SEA = window.GoRPGHarbor.sides(D, map.gates).map(g => g.side);
    line([[-1, cy], [4, cy + 0.2], [L, (cy + gl) / 2], [I.x0 - 3, gl], [I.x0 + 2, gl], [ox + 1.5, oy + C.road[0]]], 2.8, true); line([[ox + OW - 1.5, oy + C.road[1]], [I.x1 - 1, gr], [I.x1 + 4, gr], [R2, (cy + gr) / 2], [W - 4, cy + 0.2], [W + 1, cy]], 2.8, true);
    line(wav(L, R2, x => [x, U + 0.4 * Math.sin(x * 0.27)]), 2.3); line(wav(L, R2, x => [x, B + 0.4 * Math.sin(x * 0.23)]), 2.4); line(wav(U, B, y => [L + 0.4 * Math.sin(y * 0.3), y]), 2.3); line(wav(U, B, y => [R2 + 0.4 * Math.sin(y * 0.26), y]), 2.3);
    line([[gu, U], [gu, I.y0], [gu, oy - 0.5]], 2.6, true); line([[gd, oy + OH - 0.5], [gd, I.y1 - 1], [gd, B]], 2.8, true);
    map.gates.forEach(g => { const c = gateMid(g); if (g.side === 'd') line([[c, B], [c, H + 1]], 2.6); else if (g.side === 'u') line([[c, U], [c, -1]], 2.6); });
    C.way.forEach(p => line(p.map(q => [q[0] + ox, q[1] + oy]), 2.5));
    const PX = C.d < 26 ? gd + 12 : gd - 16;   // 남쪽 장터 정자: 남문 길을 비켜서
    [[L, U], [R2, U], [L, B], [R2, B]].forEach(([x, y]) => plazas.push({ x, y, r: 2.3 })); plazas.push({ x: L, y: (cy + gl) / 2, r: 2.6 }, { x: R2, y: (cy + gr) / 2, r: 2.6 }, { x: PX + 2, y: B - 1, r: 3.2 }, { x: gd, y: B, r: 2.6 }, { x: gu, y: U, r: 2.4 });
    const inRoad = (X, Y) => roads.some(r => r.d.some(([x, y]) => (x - X) ** 2 + (y - Y) ** 2 <= (r.w / 2) ** 2)) || plazas.some(q => (q.x - X) ** 2 + (q.y - Y) ** 2 <= q.r * q.r);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!inArt(map, x, y) && FREE.includes(at(x, y)) && inRoad(x + 0.5, y + 0.5)) set(x, y, 1);
    map.gates.forEach(g => { for (let k = g.a0; k <= g.a1; k++) for (let d = 0; d < 2; d++) g.side === 'l' ? set(d, k, 1) : g.side === 'r' ? set(W - 1 - d, k, 1) : g.side === 'u' ? set(k, d, 1) : set(k, H - 1 - d, 1); });
    map.dgs.forEach(d => { if (!d.fort) return; for (let y = 0; y < 9; y++) for (let x = d.x - 1; x <= d.x + 10; x++) if (y > 2 || [1, 3].includes(at(x, y))) set(x, y, y < 3 ? 2 : 0);
      FT.t.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') set(d.x + i, d.y + j, ch === 'D' ? 13 : 10); })); for (let x = d.x + 1; x <= d.x + 8; x++) set(x, d.y + 4, 1); plazas.push({ x: d.x + 5, y: d.y + 5.4, r: 2.6 }); });
    layWall(map, Object.assign(I, { names: { l: names[0], r: names[1], u: names[2], d: names[3] } }), [['l', gl], ['r', gr], ['u', gu], ['d', gd]]);
    // 4) 동서남북의 집 (모두 아래쪽 길을 바라봄) · 성문과 성벽에는 가까이 짓지 않음
    map.props = []; map.lots = []; const GX = I.gates.map(g => (g.side === 'l' ? [I.x0 - 3, g.cut[0] - 3, I.x0, g.cut[1] + 8] : g.side === 'r' ? [I.x1 + 1, g.cut[0] - 3, I.x1 + 4, g.cut[1] + 8] : g.side === 'u' ? [g.cut[0] - 4, 9, g.cut[1] + 5, I.y0] : [g.cut[0] - 4, I.y1, g.cut[1] + 5, I.y1 + 3])).concat(map.dgs.filter(d => d.fort).map(d => [d.x - 2, 0, d.x + 12, 9])), hit = (x0, y0, x1, y1) => GX.some(q => x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1]);
    const put = (n, x0, y0, fw, fh, pw, o) => { if (hit(x0, y0 - (o ? 3 : 1), x0 + fw, y0 + fh) || SEA.includes('l') && x0 < 7) return false; for (let y = y0 - (o ? 1 : 0); y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) if (inArt(map, x, y) || !FREE.includes(at(x, y)) && !(at(x, y) === 1 && !o)) return false;
      for (let y = y0 - (o ? 4 : 1); y <= y0 + fh; y++) for (let x = x0 - 1; x <= x0 + fw; x++) if (!inArt(map, x, y) && y > 0 && x > 0 && x < W - 1 && y < H - 1 && [2, 3].includes(at(x, y))) set(x, y, 0);
      for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) set(x, y, 10); map.props.push(Object.assign({ n, x: x0, y: y0, fw, fh, pw }, o || {})); return true; };
    [['kr_pavil2', PX, I.y1 + 5, 4, 2, 166], ['dc_lantern', PX - 2, I.y1 + 6, 1, 1, 46], ['dc_lantern', PX + 5, I.y1 + 6, 1, 1, 46], ['kr_well', 6, cy + 5, 2, 1, 96], ['kr_well', W - 8, cy - 5, 2, 1, 96], ['dc_jars', W - 8, cy + 5, 2, 1, 64], ['dc_jangseung', 6, cy - 3, 1, 1, 70], ['dc_jangseung', W - 6, cy - 3, 1, 1, 70]].forEach(q => put(...q)); GX.push([PX - 3, I.y1, PX + 8, I.y1 + 8]);   // 정자와 장비 상인 둘레는 비움
    const pool = ['n_kr_h4', 'n_kr_h1', 'n_kr_h2', 'n_kr_h6', 'n_kr_h3', 'n_kr_h5'], sn = map.M.region === 5 ? 's' : '', S = [];
    for (let x = 13, i = 0; x < W - 14; x += 7, i++) { S.push([x, 5 + i % 2]); S.push([x, I.y1 + 4 + (i * 2 % 3 === 1 ? 1 : 0)]); }
    for (let y = 13, i = 0; y < I.y1 + 2; y += 6, i++) if (Math.abs(y - cy) > 3.4) { [[2 + i % 2, y], [12, y + 1]].forEach(([x, Y]) => { if (x === 12 && Y > I.y1 - 2) return; S.push([x, Y], [W - 5 - x, Y + (i % 3 === 1 ? 1 : 0)]); }); }
    let k = Math.floor(rnd() * 6); S.forEach(([x, y]) => { const n = pool[k++ % pool.length]; if (put(n + sn, x, y, 5, 2, 174, { house: true })) map.lots.push([x + 2.5, y + 3]); });
    (C.tree || []).forEach(([n, x, y, pw]) => map.props.push({ n, x: ox + x - 0.5, y: oy + y, fw: 1, fh: 1, pw }));   // 그림 끝에서 잘린 지붕을 가리는 나무
    // 5) 나무와 꽃: 나무에서 먼 곳부터 골고루. 집·표지판·길·성벽·성문은 덮지 않음
    { const Q = [], TR = [], inW = (x, y) => x > I.x0 - 3 && x < I.x1 + 3 && y > I.y0 - 5 && y < I.y1 + 5, bare = (x, y) => inW(x, y) && (x < I.x0 + 5 || x > I.x1 - 5 || y < I.y0 + 7 || y > I.y1 - 6) || hit(x - 1, y - 3, x + 2, y + 1);
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const v = at(x, y); if (v === 2 && !inArt(map, x, y)) TR.push([x, y]); else if ((v === 0 || v === 5) && !inArt(map, x, y)) Q.push([x, y]); }
      for (let i = Q.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [Q[i], Q[j]] = [Q[j], Q[i]]; }
      const WY = map.artAt.way.map(q => [q[0] + ox, q[1] + oy]), hide = (x, y) => { if (!inW(x, y)) return false; for (let j = 0; j <= 6; j++) for (let i = -2; i <= 2; i++) if ([6, 7, 9, 11].includes(at(x + i, y - j))) return true; return WY.some(q => Math.abs(q[0] - x - 0.5) < 2.4 && q[1] > y - 5 && q[1] < y + 1.5); };   // 성안의 나무가 건물이나 성문 앞 길을 가리지 않게
      for (const [gap, p] of [[3.6, 1], [2.6, 0.85], [2, 0.4]]) for (const [x, y] of Q) { if (rnd() > p || at(x, y) === 2 || bare(x, y) || hide(x, y) || TR.some(q => Math.hypot(q[0] - x, (q[1] - y) * 1.2) < gap)) continue; let bad = at(x, y - 1) === 1 || at(x, y - 2) === 1 || [3, 4].some(j => at(x, y - j) === 1 && Math.abs(y - j - cy) < 4) || at(x, y + 1) === 1 && rnd() < 0.5; for (let j = -1; j <= 3 && !bad; j++) for (let i = -1; i <= 1; i++) if ([10, 6, 7, 9, 11].includes(at(x + i, y - j))) bad = true; if (bad) continue; set(x, y, 2); TR.push([x, y]); }
      Q.forEach(([x, y]) => { if (at(x, y) === 0 && rnd() < 0.16) set(x, y, 5); }); }
    map.startL = { x: 2.5 * TS, y: (cy + 0.2) * TS }; map.startR = { x: (W - 2.5) * TS, y: (cy + 0.2) * TS };
    map.spread = { a1: [W - 6, cy + 1.3], a2: [31, U + 0.4], a3: [PX + 9, B], v1: [L, cy + 11], gear: [PX + 5.6, B - 0.6], e0: [PX - 1.6, B - 0.6], y1: [R2, cy + 10], y3: [R2, cy - 9] }; map.hellAt = [L, 13.5];
    harborTown(map); map.roads = roads; map.plazas = plazas; map.props.forEach(p => img79(p.n)); return map.t;
  }
  /* 나라마다 다른 성벽과 성문: face 벽 앞면을 떼어 오는 그림 [이름, x, y, 너비, 높이] · top 여장까지 그림에 있음 · walk 성벽 길 [바닥, 줄] · rim [그늘, 밝은 돌, 옆면] · gate 앞(남)·뒤(북)·옆 성문 [그림, 폭] · door 닫힌 문짝 [반 너비, 키, 네모난 문] · bow 군사 [앞모습, 옆·뒷모습] */
  /* v576 (선생님 12/31 "성문 안쪽에서 봤을 때 성벽이 이어진 느낌이 없어"): 성벽 앞면 = 성문 그림의 돌벽을 그대로 이어 붙인 n_<나라>_wallface,
   *  성문 폭 = 성문 받침 높이가 성벽 높이(103)와 같아지는 폭 · 옆 성문 = 성벽 돌로 받침을 이어 그리고 그 위에 누각(tower)만 얹음 */
  const WALLST = {
    kr: { real: 'kr', face: ['n_kr_wallface', 0, 0, 268, 116], walk: ['#B8AF9C', 'rgba(60,50,34,0)'], rim: ['#5F584D', '#E6E0D2', '#A8A092'], gate: { d: ['n_kr_sungnye', 394], u: ['n_kr_seongmun', 394] }, tower: 'n_kr_sidetower', door: { d: [27, 63], u: [27, 63] }, bow: ['jo_bow', 'tw_jo_bow'] },
    cn: { real: 'cn', face: ['n_cn_wallface', 0, 0, 370, 195], walk: ['#8A857A', 'rgba(50,46,40,0)'], rim: ['#3E3B36', '#A8A293', '#7C776C'], gate: { d: ['n_cn_citygate', 391], u: ['n_cn_citygate', 391] }, tower: 'n_cn_sidetower', door: { d: [25, 60], u: [25, 60] }, bow: ['cn_bow', 'tw_cn_bow'] },
    ju: { real: 'ju', face: ['n_ju_wallface', 0, 0, 392, 218], walk: ['#A3967F', 'rgba(60,50,34,0)'], rim: ['#4E4538', '#C4B8A4', '#8C8070'], gate: { d: ['n_ju_gate', 352], u: ['n_ju_gate', 352] }, gy: 3, tower: 'n_cn_sidetower', door: { d: [32, 77], u: [32, 77] }, bow: ['rs_ju1', 'rs_ju1'] },   // 건주여진 12/30: 거친 돌로 쌓은 산성
    jc: { real: 'cn', face: ['n_cn_wallface', 0, 0, 370, 195], walk: ['#8A857A', 'rgba(50,46,40,0)'], rim: ['#3E3B36', '#A8A293', '#7C776C'], gate: { d: ['n_cn_citygate', 391], u: ['n_cn_citygate', 391] }, tower: 'n_cn_sidetower', door: { d: [25, 60], u: [25, 60] }, bow: ['rs_ju1', 'rs_ju1'] },   // 건주여진의 수도 심양: 벽돌 성
    jp: { real: 'jp', face: ['n_jp_wallface', 0, 0, 288, 143], tile: true, walk: ['#CFC4A6', 'rgba(60,50,34,0)'], rim: ['#2B303C', '#6A7284', '#EDE6D6'], gate: { d: ['n_jp_castlegate', 373], u: ['n_jp_castlegate', 373] }, tower: 'n_jp_sidetower', door: { d: [53, 98, 1], u: [53, 98, 1] }, bow: ['jp_bow', 'tw_jp_bow'] }
  };
  const wallImgs = I => { const S = WALLST[I.nat || 'kr']; return [...new Set([S.face[0], ...(S.real ? [`n_${S.real}_walkway`, `n_${S.real}_walltop`] : []), S.gate.d[0], S.gate.u[0], S.tower].concat(Object.values(I.art || {}).map(a => a[0])))]; };
  /* 성벽 그리기: 숭례문 그림의 돌벽을 그대로 이어 써서 성문과 같은 돌로 보이게 */
  function paintCityWall(map, x, part) {   // part: 'g' 땅에 그리는 벽만 · 'o' 앞을 가리는 벽과 성문만 · 없으면 둘 다
    const I = map.cityWall, GS = I && I.gates || map.gates, gnd = part !== 'o', obj = part !== 'g'; if (!I) return; const S = WALLST[I.nat || 'kr'], SF = S.face, im = img79(SF[0]), FH = 88, CR = 15, [WK0, WL] = S.walk, [RD, RL0, RS] = S.rim, pt = (n, d) => { const i = S.real && img79(n); return i ? x.createPattern(i, 'repeat') : d; }, WK = pt(`n_${S.real}_walkway`, WK0), RL = pt(`n_${S.real}_walltop`, RL0);   // v572 real = 성벽 길과 여장도 돌 무늬로
    const face = (g, X, Y, L) => { if (!im) { g.fillStyle = '#D8CCB0'; g.fillRect(X, Y, L, FH); return; } const fh = FH + CR, q = SF[3] * fh / SF[4]; g.save(); g.beginPath(); g.rect(X, Y - CR, L, fh); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';   // 성문 돌벽과 같은 그림 (여장까지)
      for (let a = 0, i = 0; a < L; a += q, i++) { g.save(); if (i % 2) { g.translate(X + a + q, 0); g.scale(-1, 1); } else g.translate(X + a, 0); g.drawImage(im, SF[1], SF[2], SF[3], SF[4], 0, Y - CR, q + 0.6, fh); g.restore(); } g.restore(); };
    // 위에서 본 여장 한 줄: 돌 = 타구와 여장 돌 · 일본 = 기와를 얹은 담
    const edge = (g, X, Y, L, v) => { if (S.tile) { const p = (a, b, c, d) => (v ? g.fillRect(X + b, Y + a, d, c) : g.fillRect(X + a, Y + b, c, d)); g.fillStyle = '#23262C'; p(0, 0, L, 13); g.fillStyle = '#4A4F58'; p(0, 1, L, 11); g.fillStyle = '#2E3239'; for (let a = 0; a < L; a += 6) p(a, 1, 1.6, 11); g.fillStyle = '#7C828C'; p(0, 5.5, L, 2.4); return; }
      for (let a = 0; a < L; a += 32) { const n = Math.min(26, L - a); g.fillStyle = RD; if (v) g.fillRect(X, Y + a, 12, n); else g.fillRect(X + a, Y, n, 12); g.fillStyle = RL; if (v) g.fillRect(X + 1, Y + a + 1, 10, Math.max(0, n - 7)); else g.fillRect(X + a + 1, Y + 1, n - 2, 8); if (v) { g.fillStyle = RS; g.fillRect(X + 1, Y + a + n - 6, 10, Math.max(0, Math.min(5, n))); } } };
    const deck = (g, X, Y, L, W) => { g.fillStyle = WK; g.fillRect(X, Y, W, L); g.fillStyle = 'rgba(30,22,12,.16)'; g.fillRect(X + 12, Y, 5, L); g.fillRect(X + W - 15, Y, 3, L); edge(g, X, Y, L, true); edge(g, X + W - 12, Y, L, true); };
    const runs = (sd, a0, a1) => { const o = []; let a = a0; for (let k = a0; k <= a1 + 1; k++) if (k > a1 || GS.some(g => g.side === sd && k >= g.cut[0] && k <= g.cut[1])) { if (k > a) o.push([a, k - a]); a = k + 1; } return o; }, X0 = I.x0 * TS, X1 = (I.x1 + 1) * TS, top = I.y0 * TS + 96 - FH;
    if (gnd) {   // 위쪽 벽: 안에서 바라본 앞면
      if (I.stairs) {   // 성벽 위의 길 (사람이 걸어 다님 · siege.js)
        const walk = (X, Y, L, h) => { x.fillStyle = WK; x.fillRect(X, Y, L, h); for (let b = 0, j = 0; b < h; b += 13, j++) { x.fillStyle = WL; x.fillRect(X, Y + b, L, 1); for (let a = j % 2 * 18; a < L; a += 36) x.fillRect(X + a, Y + b, 1, Math.min(13, h - b)); } }, rim = (X, Y, L) => edge(x, X, Y, L, false);
        walk(X0, top - 46, X1 - X0, 48); rim(X0, top - 52, X1 - X0); const yb = (I.y1 + 1) * TS - FH - 40; x.fillStyle = 'rgba(30,18,10,.28)'; x.fillRect(X0 + 64, yb - 14, X1 - X0 - 128, 8); walk(X0, yb, X1 - X0, 42); x.fillStyle = RD; x.fillRect(X0 + 64, yb - 6, X1 - X0 - 128, 7); x.fillStyle = RL; x.fillRect(X0 + 64, yb - 6, X1 - X0 - 128, 4);
      }
    x.fillStyle = 'rgba(30,18,10,.30)'; x.fillRect(X0 + 64, top + FH, X1 - X0 - 128, 14); runs('u', I.x0, I.x1).forEach(([a, n]) => face(x, a * TS, top, n * TS));
    // 양옆 벽: 위에서 본 성벽 길과 여장
    ['l', 'r'].forEach(sd => { const X = sd === 'l' ? X0 : X1 - 64; const RR = runs(sd, I.y0, I.y1); RR.forEach(([a, n], i) => { const one = RR.length < 2, Y = i ? a * TS : top - CR, L = (a + n) * TS - Y - (one ? FH - 10 : 0); x.fillStyle = 'rgba(30,18,10,.28)'; x.fillRect(sd === 'l' ? X + 64 : X - 12, Y + 20, 12, L - 20); deck(x, X, Y, L, 64);
      if (one) face(x, X, a * TS + n * TS - FH + 4, 64); }); }); }
    if (gnd && I.stairs) I.stairs.forEach(q => {   // 성벽으로 오르는 돌계단
      const X = q.x * TS - 4, w = 72, a = q.s === 'u' ? top - 4 : (I.y1 - 5) * TS + 6, b = q.s === 'u' ? top + FH + 16 : (I.y1 + 1) * TS - FH - 30, n = Math.round((b - a) / 9); x.fillStyle = 'rgba(30,18,10,.35)'; x.fillRect(X + w, a + 6, 7, b - a - 4); x.fillStyle = '#6E675B'; x.fillRect(X, a, w, b - a);
      for (let i = 0; i < n; i++) { const y = a + (b - a) * i / n, h = (b - a) / n; x.fillStyle = WK; x.fillRect(X + 6, y, w - 12, h - 2.4); if (i % 2) { x.fillStyle = 'rgba(30,24,16,.12)'; x.fillRect(X + 6, y, w - 12, h - 2.4); } x.fillStyle = 'rgba(255,250,236,.38)'; x.fillRect(X + 6, y, w - 12, 1.6); } [X, X + w - 7].forEach(u => { x.fillStyle = RD; x.fillRect(u, a - 2, 7, b - a + 4); x.fillStyle = RL; x.fillRect(u + 1, a - 1, 4, b - a + 2); }); });
    if (!obj) { runs('d', I.x0, I.x1).forEach(([a, n]) => { x.fillStyle = 'rgba(30,18,10,.30)'; x.fillRect(a * TS, (I.y1 + 1) * TS, n * TS, 10); }); return; }
    // 아래쪽 벽: 앞을 지나는 사람을 가리도록 물건으로
    runs('d', I.x0, I.x1).forEach(([a, n]) => { const [c, g] = mk(n * TS, FH + CR); face(g, 0, CR, n * TS); const by = (I.y1 + 1) * TS; x.fillStyle = 'rgba(30,18,10,.30)'; x.fillRect(a * TS, by, n * TS, 10); map.objs.push({ img: c, x: a * TS, y: by - FH - CR, sy: by - 34, wall: true }); });
    GS.forEach(g => { const h = g.side === 'l' || g.side === 'r', A = (I.art || {})[g.side], nm = (I.names || {})[g.side]; if (h) { sideGate(g, nm); return; }
      const pw = A ? A[1] : S.gate[g.side][1], cx = (g.cut[0] + 2) * TS, by = (g.side === 'd' ? (I.y1 + 1) * TS : top + FH) + (S.gy || 1); map.objs.push({ p79: A ? A[0] : S.gate[g.side][0], pw, cx, by, img: { width: pw, height: pw * 0.55 }, x: cx - pw / 2, y: by - pw * 0.55, sy: by - 30, under: !!I.inner, label: nm, cw: 1 }); });
    /* 옆 성문: 성벽 길이 그대로 성문 위로 지나가고, 문 자리만 양옆으로 조금 넓어진 받침(돌 앞면 · 여장까지 같은 돌) 위에 누각이 섬 */
    function sideGate(g, label) {
      const X = g.side === 'l' ? X0 : X1 - 64, cx = X + 32, y0 = g.cut[0] * TS, y1 = (g.cut[1] + 1) * TS, B = 30, PW = 64 + B * 2, PT = y0 - 34, PB = y1 + 34, OX = cx - PW / 2 - 4, OY = PT - 78, CH = PB + FH - OY + 8, [c, q] = mk(PW + 8, CH); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.translate(-OX, -OY);
      const L = cx - PW / 2, R = cx + PW / 2;
      [[L, B + 4], [R - B - 4, B + 4]].forEach(([a, w]) => { face(q, a, PB, w); q.fillStyle = 'rgba(24,18,10,.12)'; q.fillRect(a, PB, w, FH); });   // 넓어진 자리의 앞면 (성벽 길보다 앞으로 나온 돌)
      deck(q, L, PT, PB - PT, PW); edge(q, L, PT, B + 6, false); edge(q, R - B - 6, PT, B + 6, false); edge(q, L, PB - 11, B + 6, false); edge(q, R - B - 6, PB - 11, B + 6, false);
      q.fillStyle = WK; q.fillRect(X + 12, PT, 40, 13); q.fillRect(X + 12, PB - 12, 40, 12);   // 성벽 길로 이어지는 틈
      const sp = img79(S.tower); if (sp) { const w = 112, hh = w * sp.height / sp.width, by = PB - 16; q.fillStyle = 'rgba(16,12,8,.34)'; q.beginPath(); q.ellipse(cx, by - 4, 46, 11, 0, 0, 7); q.fill(); q.fillRect(cx - 50, by - hh * 0.72, 104, hh * 0.68); q.drawImage(sp, cx - w / 2, by - hh, w, hh); }
      const by = OY + CH; [[L - 26, 1], [R, 0]].forEach(([a, l]) => { const k = x.createLinearGradient(l ? a : a + 26, 0, l ? a + 26 : a, 0); k.addColorStop(0, 'rgba(18,12,8,0)'); k.addColorStop(1, 'rgba(18,12,8,.62)'); x.fillStyle = k; x.fillRect(a, y0 + 4, 26, y1 - y0 - 8); });   // 문 안쪽으로 어두워지는 길
      map.objs.push({ cv: c, p79: S.tower, pw: PW + 8, cx, by, img: { width: PW + 8, height: CH }, x: OX, y: OY, sy: y1 + 105, under: !!I.inner, gv: true, label, cw: 1 });
    }
  }
  function harborTown(map) {
    const HB = window.GoRPGHarbor, gs = HB.sides(D, map.gates); if (!gs.length) return; const l = gs.some(g => g.side === 'l'), W0 = map.w, H0 = map.h, sd = new Set(gs.map(g => g.side)), W = W0 + (sd.has('r') ? 17 : 0), H = H0 + (sd.has('d') ? 13 : 0), t = new Uint8Array(W * H).fill(2), t0 = map.t;
    map.gates.forEach(g => { if (sd.has(g.side) && !gs.includes(g)) gs.push(g); });   // 바다 쪽에 함께 있는 던전 입구도 배로
    for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) { const v = t0[y * W0 + x]; t[y * W + x] = v === 2 && (sd.has('r') && x > W0 - 4 || sd.has('d') && y > H0 - 4) ? 0 : v; }
    map.t = t; map.w = W; map.h = H; map.pk = new Uint8Array(W * H); map.at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 2 : t[y * W + x]); map.set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) t[y * W + x] = v; };
    HB.dock(map, D, gs, { l: 5, u: 0, r: W0, d: H0 }, l ? { c0: 1.1, len: 3, noFar: true } : {});
  }
  function ringArt(g, map, im) {   // 가운데 그림: 둘레의 어두운 숲을 부드럽게 오려 내고 얹음
    const a = map.artAt, X = OW * TS, Y = OH * TS, K = 8, [m, mx] = mk(X / K, Y / K), [c, x] = mk(X, Y), [b, bx] = mk(X / K, Y / K); mx.fillStyle = '#fff'; mx.fillRect(4, 4, X / K - 8, Y / K - 8); { const u = TS / K, r = seeded('cut-' + map.id); a.cut.forEach(q => mx.clearRect(q[0] * u, q[1] * u, q[2] * u, q[3] * u)); mx.globalCompositeOperation = 'destination-out'; a.cut.forEach(([X0, Y0, w2, h2], i) => { if (h2 < 3 && i > 2) return; for (let k = 0; k < (w2 + h2) * 0.9; k++) { const e = r() * 2 * (w2 + h2), q = e < w2 ? [X0 + e, Y0] : e < 2 * w2 ? [X0 + e - w2, Y0 + h2] : e < 2 * w2 + h2 ? [X0, Y0 + e - 2 * w2] : [X0 + w2, Y0 + e - 2 * w2 - h2]; mx.beginPath(); mx.arc(q[0] * u, q[1] * u, (0.2 + r() * 0.35) * u, 0, 7); mx.fill(); } }); }   // 물결 가장자리
    { const u = TS / K; a.way.forEach(q => { mx.beginPath(); mx.arc(q[0] * u, q[1] * u, 1.45 * u, 0, 7); mx.fill(); }); } bx.filter = 'blur(2.2px)'; bx.drawImage(m, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, X, Y); x.globalCompositeOperation = 'destination-in'; x.drawImage(b, 0, 0, X, Y); g.drawImage(c, a.x * TS, a.y * TS);
  }
  function bigArt(g, map, im) {
    if (map.artAt) return ringArt(g, map, im);   // 그림 마을: 원래 그림은 제자리에, 오른쪽·아래 끝은 새 땅으로 부드럽게 이어지게
    const X = OW * TS, Y = OH * TS, F = 44, [c, x] = mk(X, Y); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, X, Y); x.globalCompositeOperation = 'destination-out';
    let q = x.createLinearGradient(X - F, 0, X, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = q; x.fillRect(X - F, 0, F, Y); q = x.createLinearGradient(0, Y - F, 0, Y); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = q; x.fillRect(0, Y - F, X, F);
    g.drawImage(c, 0, 0);
  }
  /* 작은 마을의 일터 마당 (선생님 12/26 21:45: 나중에 부직업을 대표할 작은 마을): 하는 일에 맞는 물건 + 그 일을 하는 사람 자리(map.jobAt) */
  const JOB_PROPS = {
    약초꾼: [['dc_flowerbed', 84], ['dc_jars', 70], ['dc_mushroom', 60], ['dc_flowerbed', 84]], 상인: [['prop_cart', 104], ['prop_jars', 80], ['prop_tent', 112], ['dc_jars', 70]], 사냥꾼: [['prop_fence', 100], ['dc_log', 84], ['prop_shield', 70], ['dc_hay', 84]],
    광부: [['dc_boulders', 88], ['dc_crystal', 70], ['prop_cart', 104], ['dc_boulders', 88]], 농부: [['dc_hay', 88], ['prop_cart', 104], ['dc_hay', 80], ['prop_fence', 100]], 어부: [['dc_reed', 76], ['prop_jars', 80], ['prop_fence', 100], ['dc_jars', 70]],
    나무꾼: [['dc_log', 90], ['dc_log', 84], ['prop_cart', 104], ['dc_oak', 104]], 도공: [['prop_jars', 86], ['dc_jars', 76], ['prop_jars', 80], ['dc_jars', 76]], 대장장이: [['dc_boulders', 84], ['prop_shield', 74], ['prop_cart', 104], ['dc_log', 80]], 목동: [['prop_fence', 100], ['dc_hay', 88], ['prop_fence', 100], ['dc_hay', 80]]
  };
  function jobYard(map) {
    const { at, set, mid } = map, x0 = 31, y0 = 6; map.props = []; map.army = [];
    const L = JOB_PROPS[map.M.job]; if (!L) return;
    for (let y = y0 - 3; y < mid; y++) for (let x = x0 - 1; x <= x0 + 14; x++) if ([2, 3].includes(at(x, y))) set(x, y, 0);
    L.forEach(([n, pw], i) => { const x = x0 + i * 4, y = y0 + (i % 2); set(x, y, 10); set(x + 1, y, 10); map.props.push({ n, x, y, fw: 2, fh: 1, pw }); });
    for (let y = 8; y <= 10; y++) for (let x = x0 + 4; x <= x0 + 9; x++) if ([0, 5].includes(at(x, y))) set(x, y, 12);   // 사람이 설 빈터 (집을 짓지 않음)
    map.jobAt = [x0 + 6.8, 9.7];
  }
  // 새 마을: 옛 마을의 땅 모습을 빌리되 그 마을의 성(평양성·남원성…)은 없음
  /* v474 충주 둘레 사냥터 = 붉은 사막(선인장) → 남한강 강가. 'sand' 강가 모래밭(버드나무·갈대) · 'hill' 고갯길·산성(소나무·바위)
   *  같은 지역 번호(3)를 쓰는 일본·중국 모래벌과 다른 바닷가·나루는 그대로 둠 */
  const RIVER_HILL = ['32', '34', '36', '37', '39'];
  function riverOf(M) {
    const m = M && M.kind === 'field' && M.region === 3 && !M.ship && /^[fs](3[1-9]|40)(_|$)/.exec(M.id);
    return m ? (RIVER_HILL.includes(m[1]) ? 'hill' : 'sand') : null;
  }
  const RIVER_R = {
    sand: Object.assign({}, D.REGIONS[3], { castle: null, ground: ['#E6D8B4', '#D9C99E'], path: '#C2A877', block: 'tree', block2: 'rock', deco: ['#FFE45C', '#FFFFFF', '#FF8AB0'], water: '#4FA8E8', sky: '#BFE6FB' }),
    hill: Object.assign({}, D.REGIONS[3], { castle: null, ground: ['#8FA35E', '#7F9352'], path: '#C2A877', block: 'pine', block2: 'rock', deco: ['#FFE45C', '#FFFFFF', '#E8A0FF'], water: '#4FA8E8', sky: '#BFE6FB' })
  };
  const RIVER_TEX = { sand: ['r3b_path', 'r0m_path', 'r0_water'], hill: ['r4m_ground', 'r0m_path', 'r0_water'] };
  const RIVER_DECO = {
    sand: { tree: [['jj_willow', 145], ['jj_willow', 130], ['dc_zelkova', 140]], rock: [['dc_boulders', 100]], flat: [['dc_reed', 86, 16], ['jj_dandelion', 56, 8], ['dc_log', 92, 3]] },
    hill: { tree: [['jj_pine1', 135], ['jj_pine2', 135], ['dc_oak', 140]], rock: [['dc_boulders', 110]], flat: [['jj_forsythia', 66, 8], ['jj_dandelion', 56, 6]] }
  };
  const KOR_R = {}, korR = r => KOR_R[r] || (KOR_R[r] = Object.assign({}, D.REGIONS[r], { castle: null }));
  /* 마을 갈림길 출구가 건물·담에 막히지 않게: 출구에서 걸어 들어가 큰길에 닿는지 보고, 안 닿으면 가장 적게 뚫는 길을 냄 */
  function openGate(map, g) {
    const { w, h, at, set } = map, p = gatePos(map, g), sx = Math.floor(p.x / TS), sy = clamp(Math.floor((p.y - 4) / TS), 1, h - 2), my = map.mid, D0 = new Float32Array(w * h).fill(1e9), from = new Int32Array(w * h).fill(-1), Q = [[0, sx, sy]]; D0[sy * w + sx] = 0;
    const wide = (x, y) => [[0, 0], [1, 0], [-1, 0]].reduce((a, [i, j]) => { const v = at(x + i, y + j); return a + (v === 6 || v === 7 || v === 9 || v === 11 || v === 8 || v === 13 ? 400 : SOLID[v] ? 6 : 0); }, 1); let end = -1;
    while (Q.length) { let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[b][0]) b = i; const [d, x, y] = Q.splice(b, 1)[0], k = y * w + x; if (d > D0[k]) continue; if (Math.abs(y - my) <= 1) { end = k; break; }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const X = x + i, Y = y + j; if (X < 2 || Y < 1 || X > w - 3 || Y > h - 2) return; const n = d + wide(X, Y), q = Y * w + X; if (n < D0[q]) { D0[q] = n; from[q] = k; Q.push([n, X, Y]); } }); }
    for (let k = end; k >= 0; k = from[k]) { const x = k % w, y = Math.floor(k / w); [0, 1, -1].forEach(i => { if ([2, 3, 4, 10].includes(at(x + i, y))) set(x + i, y, map.paintV ? 0 : 1); }); }
  }
  /* ================= 배 위 스테이지 (선생님 12/26: 바다를 지날 때는 배 위에서 해적·요괴와 싸우기) =================
   *  바다 한가운데의 큰 판옥선 갑판 · 앞뒤 길은 널다리로 이어짐 · 물(칸 4)은 못 지나감 · 돛대·대포·짐은 막힘(칸 10) */
  function shipMap(id) {
    const M = MAPBY[id], R = D.REGIONS[M.region], w = 48, h = 28, t = new Uint8Array(w * h).fill(4), rnd = seeded('ship-' + id), F = M.flow;
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 4 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
    const map = { id, M, R, w, h, t, at, set, mid: 13, ship: true, buildings: [], doors: [], spawns: [], ponds: [], water: [], objs: [], glows: [], plazas: [], exitL: M.prev || null, exitR: M.next || null };
    const X0 = 6, X1 = 41, Y0 = 6, Y1 = 21, edge = x => { const a = x < X0 + 3 ? (X0 + 3 - x) * 0.7 : 0, b = x > X1 - 9 ? Math.pow((x - (X1 - 9)) / 9, 2) * 6.2 : 0; return a + b; };   // 왼쪽 = 고물, 오른쪽 = 뾰족한 이물
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const e = edge(x + 0.5); if (y + 0.5 > Y0 + e && y + 0.5 < Y1 + 1 - e) set(x, y, 0); }
    addGates(map);
    // 다음 스테이지로 가는 자리 = 갑판 위 동그라미 (선생님 12/27 13:17 "길을 빼고 동그라미 표시, 그 위에 올라가면 다음 스테이지로")
    map.gates.forEach(g => { const v = g.side === 'u' || g.side === 'd', c = gateMid(g); let d = 0; const L = v ? h : w, cell = k => at(g.side === 'l' ? k : g.side === 'r' ? w - 1 - k : Math.floor(c), g.side === 'u' ? k : g.side === 'd' ? h - 1 - k : Math.floor(c)); while (d < L && cell(d) !== 0) d++;
      const p = k => (g.side === 'l' ? { x: (d + k) * TS, y: c * TS } : g.side === 'r' ? { x: (w - d - k) * TS, y: c * TS } : g.side === 'u' ? { x: c * TS, y: (d + k) * TS } : { x: c * TS, y: (h - d - k) * TS }), z = p(v ? 1.35 : 1.7), q = p(v ? 3.9 : 4.6); g.zone = { x: z.x, y: z.y, rx: 32, ry: 25 }; g.pos = { x: q.x, y: q.y + 4 }; });
    // 갑판 위의 물건 (널다리 앞과 가운데 길은 비움)
    const free = (x, y) => at(x, y) === 0 && !map.gates.some(g => Math.hypot(g.zone.x / TS - x - 0.5, g.zone.y / TS - y - 0.5) < 3.4 || Math.hypot(g.pos.x / TS - x - 0.5, g.pos.y / TS - y - 0.5) < 2.6 || (g.side === 'u' || g.side === 'd' ? Math.abs(x - (g.a0 + g.a1 + 1) / 2) < 3 && (g.side === 'u' ? y < 12 : y > 15) : Math.abs(y - (g.a0 + g.a1 + 1) / 2) < 3 && (g.side === 'l' ? x < 14 : x > 33)));
    const put = (x, y, n, img, dw, kind) => { for (let i = 0; i < n; i++) if (!free(x + i, y)) return false; for (let i = 0; i < n; i++) set(x + i, y, 10); map.objs.push({ pic: img, dw, kind, img: { width: dw, height: kind === 'mast' ? 260 : dw }, x: (x + n / 2) * TS - dw / 2, y: (y + 1) * TS - (kind === 'mast' ? 260 : dw), sy: (y + 0.95) * TS }); return true; };
    [[15, 12], [25, 12], [15, 15], [25, 15]].filter(([x], i) => !i || i === 1).forEach(([x, y]) => { put(x, y, 1, null, 210, 'mast') || put(x + 3, y + 3, 1, null, 210, 'mast'); });
    [[11, 7], [20, 7], [29, 7], [11, 19], [20, 19], [29, 19]].forEach(([x, y]) => { const k = rnd(); if (k < 0.62) put(x + Math.floor(rnd() * 3), y, 2, 'ys_cannon', 78); else put(x + Math.floor(rnd() * 3), y, 2, 'ys_barrels', 70); });
    put(9, 10 + Math.floor(rnd() * 6), 1, 'ys_anchor', 54); put(33, 10 + Math.floor(rnd() * 6), 2, 'ys_barrels', 66);
    const G = side => map.gates.find(g => side === 'b' ? g.back : g.fl && !g.back); map.startL = gatePos(map, G('b')); map.startR = G('n') ? gatePos(map, G('n')) : map.startL;
    // 갑판을 가로지르는 가운데 줄 = 길 (길에서 만나는 사람·보물 상자 자리를 정할 때 씀)
    { const d = []; for (let x = X0 + 4; x < X1 - 5; x += 0.5) d.push([x, 14]); map.roads = [{ pts: d, d, w: 3, main: true }]; map.bossP = { x: 28 * TS, y: 14 * TS }; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === 0 && !map.gates.some(g => { const p = gatePos(map, g); return Math.hypot(p.x / TS - x, p.y / TS - y) < 6; })) map.spawns.push({ x: (x + 0.5) * TS, y: (y + 0.8) * TS });
    /* 그림: 바다 → 배 그림자 → 뱃전 → 갑판 널 */
    const [c, x] = mk(w * TS, h * TS), nz = noise2('sea-' + id);
    { const g = x.createLinearGradient(0, 0, 0, h * TS); g.addColorStop(0, '#2F86C4'); g.addColorStop(1, '#1F6AA8'); x.fillStyle = g; x.fillRect(0, 0, w * TS, h * TS); for (let j = 0; j < h * 2; j++) for (let i = 0; i < w * 2; i++) { const n = nz(i, j, 5); x.fillStyle = n < 0.5 ? `rgba(10,40,96,${((0.5 - n) * 0.5).toFixed(3)})` : `rgba(150,226,255,${((n - 0.5) * 0.36).toFixed(3)})`; x.fillRect(i * 16, j * 16, 16, 16); } }
    const hull = o => { x.beginPath(); for (let i = X0; i <= X1 + 1; i += 0.5) { const e = edge(i); x[i === X0 ? 'moveTo' : 'lineTo'](i * TS + (i > X1 - 2 ? o : i < X0 + 1 ? -o : 0), (Y0 + e) * TS - o); } for (let i = X1 + 1; i >= X0; i -= 0.5) { const e = edge(i); x.lineTo(i * TS + (i > X1 - 2 ? o : i < X0 + 1 ? -o : 0), (Y1 + 1 - e) * TS + o); } x.closePath(); };
    x.save(); x.translate(0, 26); hull(26); x.fillStyle = 'rgba(6,24,60,.42)'; x.fill(); x.restore();
    x.save(); x.translate(0, 16); hull(16); x.fillStyle = '#4A2C16'; x.fill(); x.lineWidth = 5; x.strokeStyle = 'rgba(214,244,255,.75)'; x.stroke(); x.restore();
    hull(14); x.fillStyle = '#7A4A24'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#2E1A0C'; x.stroke(); hull(7); x.lineWidth = 4; x.strokeStyle = '#B27A42'; x.stroke();
    x.save(); hull(1); x.clip(); const WD = ['#C1905A', '#B98650', '#C99A64', '#B27F4A'];
    for (let j = 0; j < h * 2; j++) { const y = j * 16; x.fillStyle = WD[Math.floor(rnd() * 4)]; x.fillRect(0, y, w * TS, 16); x.fillStyle = 'rgba(70,38,14,.5)'; x.fillRect(0, y + 14, w * TS, 2); x.fillStyle = 'rgba(255,232,190,.18)'; x.fillRect(0, y, w * TS, 2); for (let i = Math.floor(rnd() * 160); i < w * TS; i += 120 + Math.floor(rnd() * 90)) { x.fillStyle = 'rgba(70,38,14,.55)'; x.fillRect(i, y, 2, 14); x.fillStyle = '#5A3818'; x.fillRect(i - 6, y + 6, 3, 3); x.fillRect(i + 5, y + 6, 3, 3); } }
    [[20.5, 13.4], [31, 13.4]].forEach(([a, b]) => { const A = a * TS, B = b * TS; x.fillStyle = '#4A2C16'; x.fillRect(A - 44, B - 26, 88, 60); x.fillStyle = '#2E1A0C'; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) x.fillRect(A - 38 + i * 16, B - 20 + j * 17, 11, 12); }); x.restore();
    map.ground = c; map.mini = c; for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (at(xx, y) === 4 && (xx + y * 3) % 2 === 0 && !(y >= Y0 - 1 && y <= Y1 + 2 && xx >= X0 - 1 && xx <= X1 + 1 && Math.min(y - Y0 - edge(xx), Y1 - edge(xx) - y) > -2)) map.water.push([xx, y]);
    // 멀리서 다가오는 해적선
    [[3, 4.6, 1], [40, 26.6, -1]].forEach(([a, b, f]) => { if (map.gates.some(g => (g.side === 'u' && b < 9 || g.side === 'd' && b > 20) && Math.abs(a - g.a0) < 9)) return; map.objs.push({ pic: 'ys_ship', sea: true, flip: f < 0, dw: 176, img: { width: 176, height: 130 }, x: a * TS - 88, y: b * TS - 130, sy: b * TS }); });
    ['ys_cannon', 'ys_barrels', 'ys_anchor', 'ys_ship'].forEach(k => img79(k)); map.objs.sort((a, b) => a.sy - b.sy);
    mapCache[id] = map; const ids = Object.keys(mapCache); if (ids.length > MAPKEEP) delete mapCache[ids[0]];
    return map;
  }
  /* 배 위 물건 그리기 (game.js drawObj 가 부름): 돛대는 코드로, 나머지는 그림 */
  function drawPic(c, o, now) {
    const cx = Math.round(o.x + o.dw / 2), by = Math.round(o.by != null ? o.by : o.sy);
    if (o.kind === 'mast') {
      c.fillStyle = 'rgba(20,10,4,.35)'; c.beginPath(); c.ellipse(cx, by - 2, 24, 8, 0, 0, 7); c.fill(); c.fillStyle = '#3E2410'; c.fillRect(cx - 9, by - 250, 18, 250); c.fillStyle = '#8A5A2E'; c.fillRect(cx - 7, by - 250, 14, 248); c.fillStyle = '#B98650'; c.fillRect(cx - 5, by - 250, 4, 248);
      c.fillStyle = '#5A3818'; for (let i = 0; i < 4; i++) c.fillRect(cx - 9, by - 40 - i * 34, 18, 5);
      const s = Math.sin(now / 900) * 3; c.fillStyle = '#5A3818'; c.fillRect(cx - 100, by - 222, 200, 8); c.fillStyle = '#EADFC2'; c.beginPath(); c.moveTo(cx - 96, by - 216); c.lineTo(cx + 96, by - 216); for (let i = 6; i >= 0; i--) c.quadraticCurveTo(cx - 96 + i * 27.4 + 28, by - 186 + s, cx - 96 + i * 27.4, by - 194 + s * 0.5); c.closePath(); c.fill(); c.strokeStyle = '#A8925E'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#B8342E'; for (let i = 0; i < 7; i++) c.fillRect(cx - 84 + i * 27.4, by - 216, 4, 22);
      c.fillStyle = '#2F6FD0'; c.beginPath(); c.moveTo(cx + 6, by - 250); c.quadraticCurveTo(cx + 30, by - 252 + s, cx + 48, by - 240 + s); c.quadraticCurveTo(cx + 28, by - 236 + s, cx + 6, by - 230); c.fill(); return;
    }
    const im = img79(o.pic); if (!im) return; const dh = o.dw * im.naturalHeight / im.naturalWidth, bob = o.sea ? Math.sin(now / 900 + o.x) * 4 : 0; c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    if (!o.sea) { c.fillStyle = 'rgba(20,10,4,.3)'; c.beginPath(); c.ellipse(cx, by - 3, o.dw * 0.45, 8, 0, 0, 7); c.fill(); }
    c.translate(cx, by + bob); if (o.flip) c.scale(-1, 1); c.drawImage(im, -o.dw / 2, -dh, o.dw, dh); c.restore();
  }
  // 일본·중국의 도시와 마을 (natcity.js)
  function natTown(id) {
    const M = MAPBY[id], T = { D, TS, mk, shade, seeded, noise2, img79, SOLID, JOB_PROPS, mark: window.GoRPGAsia.markOf, dense: denseCurve, steleSprite, DUNGEON, layWall, cityWall: paintCityWall, wallImgs }, CP = window.GoRPGCapital, B = CP.has(M) ? { make: CP.make, paint: window.GoRPGNatCity.paint } : M.nat && (!M.small || window.GoRPGAsia.markOf(M)) ? window.GoRPGNatCity : window.GoRPGKorVil,   /* 도시와 이쓰쿠시마 = natcity.js, 작은 마을 = korvil.js */
      map = window.GoRPGShops.grow(B.make(M, korR(M.region), T), D, SOLID);
    map.objs = []; map.ground = B.paint(map, T); window.GoRPGShops.art(map); map.props.forEach(p => img79(p.n));
    mapCache[id] = map; const ids = Object.keys(mapCache); if (ids.length > MAPKEEP) delete mapCache[ids[0]];
    const wt = k => (mapCache[k] ? mapCache[k].nc === 'cap' || mapCache[k].w * mapCache[k].h > 14800 ? 2 : mapCache[k].nc === 'big' || mapCache[k].kv === 'big' ? 1 : 0 : 0), big = ids.filter(wt); while (big.length > 1 && big.reduce((a, k) => a + wt(k), 0) > 2) delete mapCache[big.shift()];   // 큰 도시 그림은 한 장이 34MB, 수도는 65MB 라 최근 큰 도시 2곳이나 수도 1곳만 (휴대폰 메모리)
    return map;
  }
  function getMap(id) {
    if (mapCache[id]) { const m = mapCache[id]; delete mapCache[id]; mapCache[id] = m; return m; }   // v389 다시 간 맵은 '최근'으로 (오래 안 간 맵부터 비움)
    if (ARENA[id]) return arenaMap(id);
    if (MAPBY[id] && MAPBY[id].custom) return customMap(id);
    if (MAPBY[id].ship) return shipMap(id);
    if (MAPBY[id].nat && MAPBY[id].kind === 'village' || window.GoRPGCapital.has(MAPBY[id])) return natTown(id);   // 수도 = capital.js
    if (MAPBY[id].kor && MAPBY[id].kind === 'village') return natTown(id);   // 새로 지은 한반도 마을 (korvil.js)
    const M = MAPBY[id], R = riverOf(M) ? RIVER_R[riverOf(M)] : M.kor && M.kind === 'village' ? korR(M.region) : D.REGIONS[M.region], rnd = seeded('gogo-rpg-' + id);
    let w = 50, h = M.kind === 'village' ? 32 : 34;   // v158 마을 36×24 → 50×32 · 큰 도시는 아래 bigTown 에서 더 넓힘
    let t = new Uint8Array(w * h); const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
    const mid = M.kind === 'village' ? VY(9) : Math.floor(h / 2);
    const map = { id, M, R, w, h, t, at, set, mid, buildings: [], doors: [], spawns: [] };
    // 테두리
    for (let x = 0; x < w; x++) { set(x, 0, 2); set(x, h - 1, 2); }
    for (let y = 0; y < h; y++) { set(0, y, 2); set(w - 1, y, 2); }
    if (M.kind === 'village') {
      for (let x = 0; x < w; x++) { set(x, mid, 1); set(x, mid + 1, 1); }
      const bs = D.BUILDINGS.filter(b => !M.small || b.type === 'potion' || b.type === 'chief').map(b => Object.assign({}, b));   // 작은 마을 = 약방과 이장 댁만
      if (R.castle) bs.push(Object.assign({}, D.CASTLE, R.castle.img ? { name: R.castle.name, img: R.castle.img, geo: R.castle, quest: !!R.castle.quest } : {}));   // v169 성 마을 6곳 (평양·한양·남원·진주·통영·부산) · 퀘스트는 부산진성만
      bs.forEach(b => { b.x = VX(b.x); b.y = VY(b.y); });   // v158 넓은 마을 자리
      bs.forEach(b => {
        for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) set(x, y, 6);
        b.door = { x: b.x + Math.floor(b.w / 2), y: b.y + b.h - 1 };
        if (b.type === 'castle') {   // v130 문 칸 = 그림 속 문 앞 통로가 맨 아랫줄 칸을 지나는 곳
          const g = castleGeo(b);
          if (g.D) b.door.x = Math.floor(g.D[0] / TS);
          else { const yc = (b.door.y + 0.5) * TS, t = (yc - (g.A[1] + g.B[1]) / 2) / g.u[1]; b.door.x = Math.floor(((g.A[0] + g.B[0]) / 2 + t * g.u[0]) / TS); }
        }
        set(b.door.x, b.door.y, 7);
        map.buildings.push(b); map.doors.push(b);
      });
      // 문 → 큰길
      bs.forEach(b => {
        if (b.door.y < mid) { for (let y = b.door.y + 1; y < mid; y++) set(b.door.x, y, 1); }
        else {      // 큰길 아래 건물(성): 양옆으로 내려가 문 앞까지 길
          const yb = b.door.y + 1;
          for (let y = mid + 2; y <= yb; y++) { set(b.x - 2, y, 1); set(b.x + b.w + 1, y, 1); }
          for (let x = b.x - 2; x <= b.x + b.w + 1; x++) set(x, yb, 1);
        }
      });
      const FX = VX(17), FY = VY(14); map.fx = FX; map.fy = FY;   // v158 분수 자리 (예전 17,14)
      if (!R.castle) { set(FX, FY, 8); set(FX + 1, FY, 8); set(FX, FY + 1, 8); set(FX + 1, FY + 1, 8); for (let x = FX - 2; x <= FX + 3; x++) { set(x, FY - 1, 1); set(x, FY + 2, 1); } for (let y = FY - 1; y <= FY + 2; y++) { set(FX - 2, y, 1); set(FX + 3, y, 1); } for (let y = mid + 2; y < FY - 1; y++) set(FX, y, 1); }
      // 나무 몇 그루 · 꽃
      for (let i = 0; i < 95; i++) { const x = 1 + Math.floor(rnd() * (w - 2)), y = 1 + Math.floor(rnd() * (h - 2)); if (at(x, y) === 0 && Math.abs(y - mid) > 2 && !nearDoor(map, x, y)) set(x, y, rnd() < 0.35 ? 2 : 5); }
      // v60 대장간 (마을마다 하나 · 3×2 칸) + 큰길에서 내려오는 작은 길. 대장장이는 대장간 앞에 섬 (game.js)
      const fx0 = VX(R.castle ? 16 : 27), fy0 = VY(14);
      if (!M.noForge) {   // 아주 작은 마을에는 없음 (선생님 12/27)
      for (let y = fy0 - 1; y <= fy0 + 4; y++) for (let x = fx0 - 2; x <= fx0 + 4; x++) if ([2, 3, 5].includes(at(x, y))) set(x, y, 0);
      for (let y = fy0; y < fy0 + 2; y++) for (let x = fx0; x < fx0 + 3; x++) set(x, y, 9);
      for (let y = mid + 2; y <= fy0 + 3; y++) set(fx0 - 1, y, 1);
      for (let x = fx0 - 1; x <= fx0 + 3; x++) set(x, fy0 + 3, 1);
      map.forge = { x: fx0, y: fy0, w: 3, h: 2 };
      }
      // v85 역참 (4×2 칸, 오른쪽 아래 · 마지막 마을은 왼쪽 아래) + 역참지기 자리 + 길
      const ysHome = D.YS && M.id === D.YS.home, st = M.kor && !M.big ? null : ysHome ? { x: VX(29) + 3, y: VY(20), w: 6, h: 2, nx: VX(29) + 1.6, path: VX(29) + 2 } : R.castle ? { x: VX(13), y: VY(20), w: 6, h: 2, nx: VX(13) + 6.6, path: VX(13) + 6 } : { x: VX(29), y: VY(20), w: 6, h: 2, nx: VX(29) - 1.4, path: VX(29) - 1 };   // v174 통영: 아래쪽 이순신 던전 입구를 가리지 않게 역참을 오른쪽 아래로   // v158 넓은 마을   // v144 새 그림으로 크게 (예전 4×2, y19)
      if (st) {   // 역참은 큰 도시에만 (선생님 12/26 21:43)
        for (let y = st.y - 2; y <= st.y + st.h; y++) for (let x = st.x - 1; x <= st.x + st.w; x++) if ([2, 3, 5].includes(at(x, y))) set(x, y, 0);
        for (let y = st.y; y < st.y + st.h; y++) for (let x = st.x; x < st.x + st.w; x++) set(x, y, 11);
        for (let y = R.castle ? mid + 2 : fy0 + 3; y <= st.y + st.h; y++) set(st.path, y, 1);
        for (let x = Math.min(st.path, st.x); x <= Math.max(st.path, st.x + st.w - 1); x++) set(x, st.y + st.h, 1);
      }
      map.station = st;
      if (D.JJ && M.id === D.JJ.home && MAPBY[D.JJ.entry]) map.jjGate = { x: (w >> 1) * TS, y: 3.6 * TS };   // v224 진주성 던전 입구 (12시 · 성문 그림)
      if (ysHome && MAPBY[D.YS.entry]) { const gx = (w >> 1) + 3.6; map.ysSign = { x: (gx + 1) * TS, y: (h - 2.6) * TS }; }   // v174 이순신 던전 푯말 (아래쪽 입구 오른쪽)
      villageRoads(map, rnd);   // v109 직각 길 → 부드럽게 굽은 흙길·마당·디딤돌 (칸도 새 길 모양에 맞춤)
      if (M.small) jobYard(map); else armyCamp(map, rnd);   // v80 임진왜란 진영 꾸미기 (천막·대포·깃발 + 조선 병사 · 다친 병사)
      villageLanes(map, seeded('lanes-' + id));   // v223 갈림길·뒷길·오솔길 (선생님 11/27: 한 길이 아니라 여러 갈림길로 자연스럽게)
      villageHouses(map, rnd);
      houseWalks(map, seeded('walks-' + id));   // v223 집 앞 디딤돌 오솔길 → 가까운 길   // v186 민가 · 불타는 집 · 집 둘레 나무 · 작은 바위 (선생님: 마을이 너무 삭막하다)
    } else {
      if (M.hell) {   // 저승: 예전 칸 길 그대로
        let y = mid;
        for (let x = 0; x < w; x++) {
          for (let k = -1; k <= 1; k++) set(x, y + k, 1);
          if (x > 3 && x < w - 4 && rnd() < 0.35) y = clamp(y + (rnd() < 0.5 ? -1 : 1), 5, h - 6);
          if (x >= w - 6) y += Math.sign(mid - y);
        }
      } else fieldRoad(map, rnd);   // v110 사냥터 길도 마을처럼 부드럽게 굽은 흙길
      map.exitL = M.prev || null; map.exitR = M.next || null; addGates(map);   // v134 메이커 지도로 가는 길 (연못·나무보다 먼저 뚫음)
      // 연못 · v120 선생님 그림 연못(작은·중간·큰 3가지, img/v79/pond_*.png)을 통째로 놓음 (풀밭 지역) · 그 밖(눈·용굴·용암·저승)은 예전 칸 연못
      const ponds = 2 + Math.floor(rnd() * 3);
      if (!M.hell && POND_REG.includes(M.region)) {
        map.ponds = [];
        for (let p = 0, tries = 0; p < ponds && tries < 80; tries++) {
          const k = POND_KEYS[Math.floor(rnd() * 3)], PD = POND[k], tw = PD.t[0].length, th = PD.t.length;
          const x0 = 4 + Math.floor(rnd() * (w - 8 - tw)), y0 = 2 + Math.floor(rnd() * (h - 4 - th));
          let okP = true;
          for (let j = 0; j < th && okP; j++) for (let i = 0; i < tw && okP; i++) {
            if (PD.t[j][i] === '.') continue;
            if (at(x0 + i, y0 + j) !== 0) okP = false;
            for (let b = -1; b <= 1 && okP; b++) for (let a = -1; a <= 1; a++) { const v = at(x0 + i + a, y0 + j + b); if (v === 1 || v === 7 || v === 12) okP = false; }
          }
          if (!okP) continue;
          for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const c = PD.t[j][i]; if (c === 'W') set(x0 + i, y0 + j, 4); else if (c === 'r') set(x0 + i, y0 + j, 12); }
          map.ponds.push({ k, x: x0, y: y0 }); p++;
        }
      } else for (let p = 0; p < ponds; p++) {
        const cx = 6 + rnd() * (w - 12), cy = 4 + rnd() * (h - 8), rx = 2 + rnd() * 3, ry = 1.5 + rnd() * 2;
        for (let yy = Math.floor(cy - ry); yy <= cy + ry; yy++) for (let xx = Math.floor(cx - rx); xx <= cx + rx; xx++) {
          if (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1 && at(xx, yy) === 0 && !(map.roads && [-1, 0, 1].some(j => [-1, 0, 1].some(k => at(xx + j, yy + k) === 1)))) set(xx, yy, 4);   // v110 굽은 길 바로 옆엔 연못 안 만듦
        }
      }
      for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
        if (at(xx, yy) !== 0) continue;
        let nearPath = false; for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) if (at(xx + j, yy + k) === 1) nearPath = true;
        if (nearPath || xx < 3 || xx > w - 4) { if (rnd() < 0.05) set(xx, yy, 5); continue; }
        const r = rnd();
        if (r < 0.085) set(xx, yy, 2); else if (r < 0.12) set(xx, yy, 3); else if (r < 0.18) set(xx, yy, 5);
      }
      if (M.sides) forkSpot(map);   // 샛길이 있는 사냥터의 이정표
      if (M.sideEnd || M.qk) { let q = map.plazas[0]; if (!q) { const L = map.roads[0].d, k = L[Math.floor(L.length * 0.6)]; q = { x: clamp(k[0], 6, w - 6), y: clamp(k[1] - 2.4, 6, h - 6), r: 1.8 }; map.plazas.push(q); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, y) <= 2.2) set(Math.floor(q.x) + x, Math.floor(q.y) + y, 1); } if (M.qk) {   // 길가의 사람은 길 한가운데를 막지 않게 길에서 두 칸 넘게 떨어진 곳에 (지나갈 때마다 창이 열리지 않게)
          const far = (x, y) => Math.min(...map.roads.map(r => Math.min(...r.d.map(k => Math.hypot(k[0] - x, k[1] - y))))); let b = null, bs = -1e9;
          for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = q.x + i, y = q.y + j; if (x < 5 || y < 5 || x > w - 5 || y > h - 5 || at(Math.floor(x), Math.floor(y)) === 4 || at(Math.floor(x), Math.floor(y)) === 12) continue; const sc = Math.min(2.6, far(x, y)) * 10 - Math.hypot(i, j); if (sc > bs) { bs = sc; b = { x, y }; } }
          if (b) q = b;
        }
        map.sideNpc = { x: q.x * TS, y: q.y * TS + 6 }; for (let y = -4; y <= 3; y++) for (let x = -4; x <= 4; x++) { const X = Math.floor(q.x) + x, Y = Math.floor(q.y) + y; if ([2, 3].includes(at(X, Y))) set(X, Y, rnd() < 0.3 ? 5 : 0); } }   // 샛길 끝·길가(mapquest.js) = 부탁하는 사람이 서 있는 빈터
    }
    // 출구 (왼쪽 · 오른쪽)
    map.exitL = M.prev ? M.prev : null; map.exitR = M.next ? M.next : null; if (!map.gates) addGates(map);
    if (M.flow) map.gates.filter(g => g.fl).forEach(g => { for (let k = g.a0; k <= g.a1; k++) for (let d = 0; d < 2; d++) { const x = g.side === 'l' ? d : g.side === 'r' ? w - 1 - d : k, y = g.side === 'u' ? d : g.side === 'd' ? h - 1 - d : k; if (!d) set(x, y, 1); else if ([2, 3].includes(at(x, y))) set(x, y, 0); } });
    else for (let k = -2; k <= 3; k++) {
      if (map.exitL) { set(0, mid + k, 1); set(1, mid + k, at(1, mid + k) === 2 || at(1, mid + k) === 3 ? 0 : at(1, mid + k)); }
      if (map.exitR) { set(w - 1, mid + k, 1); set(w - 2, mid + k, at(w - 2, mid + k) === 2 || at(w - 2, mid + k) === 3 ? 0 : at(w - 2, mid + k)); }
    }
    map.startL = { x: 2.5 * TS, y: (mid + 1) * TS };
    map.startR = { x: (w - 2.5) * TS, y: (mid + 1) * TS };
    if (M.flow) { const gb = map.gates.find(g => g.fl && g.back), gn = map.gates.find(g => g.fl && !g.back); map.startL = gatePos(map, gb); map.startR = gn ? gatePos(map, gn) : map.startL; }
    if (M.kind === 'village' && PAINTV[id]) applyPaintV(map, PAINTV[id]);   // v233 통째 새 그림 마을
    if (M.kind === 'village' && PAINTV[id]) ['startL', 'startR'].forEach(k => {   // v240 그림 마을(동래·부산)에서 시작 자리가 건물·울타리 안이면 가장 가까운 빈 칸으로
      const s = map[k], tx = Math.floor(s.x / TS), ty = Math.floor((s.y - 4) / TS), hard = (x, y) => [-14, 14].some(a => [-14, 2].some(b => SOLID[at(Math.floor((x + a) / TS), Math.floor((y + b) / TS))])); if (!hard(s.x, s.y)) return;   // 발 둘레까지 봄 (12/24: 발만 비어 있고 옆이 막혀 못 나가던 것)
      for (let d = 4; d <= 80; d += 4) for (const y of [s.y - d, s.y + d]) if (!hard(s.x, y) && !hard(s.x + (k === 'startL' ? -30 : 30), y)) { map[k] = { x: s.x, y }; return; }
      for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = tx + dx, y = ty + dy;
        if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && !SOLID[at(x, y)] && !SOLID[at(x, y - 1)]) { map[k] = { x: (x + 0.5) * TS, y: (y + 0.8) * TS }; return; } }
    });
    // v150 18번 사냥터 위쪽: 숨은 던전 입구(dg_ruin) + 글씨 새긴 바위 — 길은 따로 안 뚫고 입구 아래만 풀밭으로 비움
    if (D.SASIN && D.SASIN.on && id === D.SASIN.gateMap && M.kind === 'village') {
      // v188 선생님 11/23: 광개토대왕 던전 입구 = 평양 마을 12시 방향 (18번 사냥터 입구를 그대로 옮김) · 입구 앞 바위는 없앰 (마을에 광개토대왕비가 있음)
      const DG = DUNGEON.dg_ruin, x0 = (w >> 1) - 3, y0 = 1, di = 2, rr = seeded('sxgate-' + id), dw = DG.t[0].length, dh = DG.t.length;
      map.props = (map.props || []).filter(p => { const hit = p.x < x0 + dw + 1 && p.x + p.fw > x0 - 1 && p.y < y0 + dh + 2 && p.y + p.fh > y0; if (hit) for (let y = p.y; y < p.y + p.fh; y++) for (let x = p.x; x < p.x + p.fw; x++) if (at(x, y) === 10) set(x, y, 0); return !hit; });   // 겹치는 진영 소품은 치움
      for (let y = y0; y < y0 + dh + 1; y++) for (let x = x0 - 1; x <= x0 + dw; x++) if ([2, 3, 5].includes(at(x, y))) set(x, y, 0);
      DG.t.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') set(x0 + i, y0 + j, 10); else if (ch === 'D') set(x0 + i, y0 + j, 13); else if (ch === 'r') set(x0 + i, y0 + j, 12); }));
      // 입구에서 큰길까지 오솔길 (풀밭 칸 · 폭 2 · 나무·바위 치움)
      for (let y = y0 + dh, tx2 = x0 + di; y < h - 2 && at(tx2, y) !== 1 && at(tx2 + 1, y) !== 1; y++) for (let x = tx2; x <= tx2 + 1; x++) if ([2, 3, 5].includes(at(x, y))) set(x, y, 0);
      // 입구 양옆에 나무 몇 그루 (숲 입구 느낌)
      [[x0 - 2, y0 + 1], [x0 - 2, y0 + 3], [x0 - 3, y0 + 2], [x0 + dw + 1, y0 + 1], [x0 + dw + 1, y0 + 3], [x0 + dw + 2, y0 + 2]].forEach(([x, y]) => { if (at(x, y) === 0 && rr() < 0.85) set(x, y, 2); });
      map.dgs = [{ k: 'dg_ruin', x: x0, y: y0, to: D.SASIN.entry, sx: true }];
    } else if (D.SASIN && D.SASIN.on && id === D.SASIN.gateMap) {
      const DG = DUNGEON.dg_ruin, x0 = (w >> 1) - 3, y0 = 2, di = 2, rr = seeded('sxgate-' + id), X0 = x0 - 6, X1 = x0 + 12, Y1 = y0 + 9;   // v151 선생님 11/16: 지도 12시 방향 숲속에 숨은 입구 (길은 그대로 왼→오)
      // 입구 둘레의 연못 그림은 치움 (숲으로 덮음)
      map.ponds = (map.ponds || []).filter(pd => { const T = POND[pd.k].t, tw = T[0].length, th = T.length; if (pd.x + tw < X0 || pd.x > X1 || pd.y > Y1) return true; for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const v = at(pd.x + i, pd.y + j); if (v === 4 || v === 12) set(pd.x + i, pd.y + j, 0); } return false; });
      DG.t.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') set(x0 + i, y0 + j, 10); else if (ch === 'D') set(x0 + i, y0 + j, 13); else if (ch === 'r') set(x0 + i, y0 + j, 12); }));
      // 입구에서 큰길까지 구불구불한 좁은 오솔길 (풀밭 칸 · 폭 2)
      const trail = new Set(); let tx2 = x0 + di;
      for (let y = y0 + DG.t.length; y < h - 2 && at(tx2, y) !== 1 && at(tx2 + 1, y) !== 1; y++) {
        if (y > y0 + DG.t.length + 1 && rr() < 0.45) tx2 = Math.max(x0 - 3, Math.min(x0 + 7, tx2 + (rr() < 0.5 ? -1 : 1)));
        for (let x = tx2; x <= tx2 + 1; x++) { if (at(x, y) !== 1) set(x, y, 0); trail.add(x + ',' + y); }
      }
      // 입구 둘레를 빽빽한 숲으로 (오솔길·입구 칸은 비움)
      for (let y = y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const v = at(x, y); if (v !== 0 && v !== 5) continue; if (trail.has(x + ',' + y)) continue;
        if (x >= x0 && x < x0 + 6 && y < y0 + DG.t.length + 1) continue;
        if (rr() < 0.62) set(x, y, rr() < 0.8 ? 2 : 3);
      }
      map.dgs = [{ k: 'dg_ruin', x: x0, y: y0, to: D.SASIN.entry, sx: true }];
      const rx = x0 + 8, ry = y0 + 3; set(rx, ry + 1, 3); set(rx + 1, ry + 1, 3); for (let y = ry - 1; y <= ry + 3; y++) for (let x = rx - 1; x <= rx + 2; x++) if (at(x, y) === 2 || (at(x, y) === 3 && y !== ry + 1)) set(x, y, 0);
      map.sxRock = { tx: rx, ty: ry, x: (rx + 1) * TS, y: (ry + 2) * TS, text: D.SASIN.rock };
    }
    if (M.links) map.gates.filter(g => g.town).forEach(g => openGate(map, g));
    if (M.kind === 'village') waySpot(map);
    if (M.big) { if (RING[id] && map.paintV && window.GO_RPG_WALL !== 0) ringTown(map); else bigTown(map); if (map.rt) window.GoRPGRealTown.move(map); map.inArt = (x, y) => inArt(map, x, y); window.GoRPGShops.grow(map, D, SOLID); t = map.t; w = map.w; h = map.h; }
    // 갈 수 없는 빈칸은 막기 (몬스터가 갇히지 않게) + 몬스터가 나올 칸 목록
    const s0x = M.flow || map.cityWall ? clamp(Math.floor(map.startL.x / TS), 1, w - 2) : 2, s0y = M.flow || map.cityWall ? clamp(Math.floor(map.startL.y / TS), 1, h - 2) : mid, seen = new Uint8Array(w * h), q = [[s0x, s0y]]; seen[s0y * w + s0x] = 1;
    while (q.length) {
      const [x, y] = q.pop();
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx] || SOLID[at(nx, ny)]) return; seen[ny * w + nx] = 1; q.push([nx, ny]); });
    }
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const v = at(xx, yy); if (SOLID[v]) continue;
      if (!seen[yy * w + xx]) { set(xx, yy, 3); continue; }
      if (M.kind === 'field' && xx > 6 && xx < w - 7 && v !== 7 && !(M.flow && [map.startL, map.startR].some(z => Math.hypot(z.x / TS - xx - 0.5, z.y / TS - yy - 0.5) < 5))) map.spawns.push({ x: (xx + 0.5) * TS, y: (yy + 0.8) * TS });
    }
    map.ground = paintGround(map);
    if (!map.paintV || map.ext) regionDeco(map); window.GoRPGShops.art(map); if (map.paintV) paintedArt(map);   // v226 선생님 11/28: 사냥터·마을을 Gemini 나무·우물·돌담 등으로 화려하게 (사당 맵처럼)
    if (map.way && (M.sides || M.kor)) map.objs.push({ way: true, img: { width: 200, height: 176 }, x: map.way.x - 100, y: map.way.y - 170, sy: map.way.y });
    if (map.gStele) { const R2 = map.gStele, sp = steleSprite(); map.objs.push({ sign: true, stele: true, img: sp, x: R2.x - sp.width / 2, y: R2.y - sp.height + 6, sy: R2.y }); }
    if (map.sxRock) { const R2 = map.sxRock, sp = rockSprite(); map.objs.push({ sign: true, img: sp, x: R2.x - sp.width / 2, y: R2.y - sp.height + 6, sy: R2.y }); }
    mapCache[id] = map;
    // 그림이 큰 지도(사냥터 1장 ≈ 7MB)가 쌓이지 않게 최근 6개만(v389, 전에는 4개) 남김 (다시 들어가면 같은 모양으로 다시 만듦)
    const ids = Object.keys(mapCache); if (ids.length > MAPKEEP) delete mapCache[ids[0]];
    return map;
  }
  /* ---------- v124 맵 만들기(관리자): 직접 그린 맵 → 게임과 같은 그림 ----------
   *  def = { w, h, region, t: [칸 번호 w*h 개], ponds: [{ k: 'pond_s'|'pond_m'|'pond_l', x, y }] }
   *  칸 번호: 0 풀(바닥) · 1 길 · 2 나무 · 3 바위 · 4 물 · 5 꽃 · 12 연못 물가(지나감)
   *  돌려줌: { ground(땅 그림 캔버스), objs(나무·바위 그림), need(아직 못 받은 그림 이름) } */
  function previewMap(def, id) {
    const w = def.w, h = def.h, t = Uint8Array.from(def.t);
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v; };
    const M = { id: id || 'edit', kind: 'field', region: def.region || 0 }, R = D.REGIONS[M.region];
    const map = { id: M.id, M, R, w, h, t, at, set, mid: Math.floor(h / 2), buildings: [], doors: [], spawns: [], ponds: (def.ponds || []).slice() };
    const dgs = (def.dungeons || []).filter(d => DUNGEON[d.k]); map.dgs = dgs;   // v128 던전 입구 (v134 그리기는 paintGround 안에서)
    const need = texOf(map).concat(map.ponds.map(p => p.k), dgs.map(d => d.k)).filter(n => !img79(n));
    map.ground = paintGround(map);
    return { ground: map.ground, objs: map.objs, need, map };
  }
  const envSize = im => { const k = im._rk || (im._rk = /\/real\//.test(im.src) ? 0.5 : 1); return [im.naturalWidth * k, im.naturalHeight * k]; };   // v572 새 나무·바위 그림은 또렷하게 2배로 저장
  // 맵 만들기 화면에서 나무·바위 하나 그리기 (게임과 같은 그림: Meshy 그림이 있으면 그것, 없으면 예전 그림)
  function drawMapObj(c, o) {
    const alt = o.kind !== 'dungeon' && ((o.alt2 && img79(o.alt2)) || (o.alt && imgOk(o.alt)));
    if (alt) { const [w, h] = envSize(alt); c.drawImage(alt, Math.round(o.tx * TS + 16 - w / 2), Math.round((o.ty + 1) * TS - h + 2), w, h); }
    else c.drawImage(o.img, o.x, o.y);
  }
  /* ---------- v80 마을 = 조선군 진영 (Meshy 그림 img/v79/) ----------
   *  소품은 칸 10(지나갈 수 없음)으로 막고 그림은 map.objs 로 (사람과 앞뒤 순서 맞춤)
   *  병사·다친 병사·군의관 자리는 map.army → room.js villagers() 가 사람(NPC)으로 만듦 */
  const CAMP_PROPS = [   // n 그림 · x,y 왼쪽 위 칸 · fw,fh 막는 칸 · pw 그림 폭(px)
    { n: 'prop_tent', x: 22, y: 14, fw: 3, fh: 2, pw: 118 }, { n: 'prop_flags', x: 19, y: 5, fw: 2, fh: 1, pw: 78 },   // v144 훈련장 자리 → 천막 (13,4)→(22,14) · 깃발 x20→19 · 방패 (33,5)→(1,13) · 수레 (3,19)→(8,21) · 울타리 x8→12 · 항아리 x13→15 (커진 건물 자리)
    { n: 'prop_beacon', x: 1, y: 5, fw: 2, fh: 2, pw: 78 }, { n: 'prop_shield', x: 1, y: 13, fw: 2, fh: 1, pw: 74 },
    { n: 'prop_cart', x: 8, y: 21, fw: 3, fh: 2, pw: 104 }, { n: 'prop_jars', x: 15, y: 19, fw: 2, fh: 2, pw: 80 },
    { n: 'prop_cannon', x: 22, y: 19, fw: 3, fh: 2, pw: 108 }, { n: 'prop_fence', x: 12, y: 21, fw: 3, fh: 1, pw: 100 }
  ];
  /* v169 마을마다 그 고장 명소 (Gemini 그림 img/v79/lm_*.png) · cx = 가운데 칸 x, by = 그림 바닥 칸 y (넓은 마을 50×32 칸 기준), pw = 그림 폭(px), label = 이름표
   *  U 자리 = 훈련장과 도술 서원 사이(큰길 위) · L 자리 = 분수 아래(마을 모습) */
  const LANDMARKS = [
    [{ n: 'lm_tonggun', cx: 26.6, by: 10.3, pw: 200, label: '통군정' }, { n: 'lm_naru', cx: 26, by: 30.6, pw: 196, label: '압록강 나루' }],   // 0 의주
    [{ n: 'lm_yeongwang', cx: 27, by: 30.6, pw: 200, label: '연광정' }],        // 1 평양 · v188 12시 방향에 광개토대왕 던전 입구가 생겨 아래쪽 가운데로 옮김
    [{ n: 'lm_seonggwak', cx: 26.6, by: 10.3, pw: 196, label: '한양 도성 성곽' }],  // 2 한양
    [{ n: 'lm_tangeum', cx: 26, by: 30.6, pw: 204, label: '탄금대' }],          // 3 충주
    [{ n: 'lm_gwanghan', cx: 26.6, by: 10.4, pw: 210, label: '광한루 · 오작교' }],  // 4 남원
    [{ n: 'lm_uiam', cx: 26.6, by: 10.3, pw: 196, label: '의암' }],             // 5 진주
    [{ n: 'lm_geobuk', cx: 26.6, by: 10.3, pw: 204, label: '거북선' }],          // 6 통영
    [{ n: 'lm_oncheon', cx: 26, by: 30.6, pw: 204, label: '동래 온천' }],        // 7 동래
    []                                                                          // 8 부산 (부산진성)
  ];
  function placeLandmarks(map) {
    const { at, set, w, h } = map;
    (map.M.kor ? [] : LANDMARKS[map.M.region] || []).forEach(L => {
      const fw = Math.max(2, Math.round(L.pw / TS) - 2), fh = 2, x0 = Math.round(L.cx - fw / 2), y0 = Math.round(L.by) - fh, hh = Math.ceil(L.pw * 0.92 / TS);
      for (let y = y0 - hh + 1; y <= y0 + fh; y++) for (let x = x0 - 1; x <= x0 + fw; x++) if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && [0, 2, 3, 5].includes(at(x, y))) set(x, y, 12);   // 그림에 겹치는 나무·바위 치우고 소품도 못 놓게 (12 = 지나갈 수 있는 빈 땅)
      for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) if ([0, 2, 3, 5].includes(at(x, y))) set(x, y, 10);
      map.props.push({ n: L.n, x: x0, y: y0, fw, fh, pw: L.pw, label: L.label, lm: true });
    });
  }
  /* v186 마을 꾸미기 (Gemini 그림 img/v79/vh_*.png): 빈 풀밭에 민가 몇 채 + 집 둘레 나무 + 작은 바위
   *  전쟁 마을(WAR_VIL)은 불타는 집 · 불탄 터 · 잔해를 섞음. 집 칸은 10(못 지나감), 그림은 map.props → map.objs */
  const HOUSES = {
    vh_choga: { fw: 4, fh: 2, pw: 150, up: 2 }, vh_small: { fw: 3, fh: 2, pw: 136, up: 2 }, vh_giwa: { fw: 4, fh: 2, pw: 148, up: 3 }, vh_fire: { fw: 4, fh: 2, pw: 162, up: 5, fire: 1 }, vh_ruin: { fw: 4, fh: 2, pw: 150, up: 2 }, vh_rubble: { fw: 3, fh: 2, pw: 112, up: 1 } };
  const WAR_VIL = { 7: 'some', 8: 'burn' };   // 7 동래(동래성 싸움) · 8 부산(임진왜란이 시작된 곳)
  function villageHouses(map, rnd) {
    const { at, set, w, h } = map, ri = map.M.region, war = map.M.kor ? null : WAR_VIL[ri];
    const pool = war === 'burn' ? ['vh_fire', 'vh_ruin', 'vh_rubble', 'vh_choga', 'vh_fire', 'vh_small', 'vh_ruin']
      : war === 'some' ? ['vh_fire', 'vh_choga', 'vh_small', 'vh_ruin', 'vh_giwa', 'vh_small', 'vh_choga']
      : ['vh_choga', 'vh_giwa', 'vh_small', 'vh_choga', 'vh_giwa', 'vh_small', 'vh_choga'];
    const want = map.M.small ? 11 : map.R.castle ? 5 : 7;
    const folk = (map.army || []).map(a => [a.x, a.y]);
    if (D.YSFOLK && map.M.id === D.YSFOLK.village) D.YSFOLK.folk.forEach(f => folk.push([f.at[0], f.at[1]]));
    if (D.DRFOLK && map.M.id === D.DRFOLK.village) D.DRFOLK.folk.forEach(f => folk.push([f.at[0], f.at[1]]));   // v304
    const GRASS = [0, 2, 3, 5], placed = [];
    const busy = new Set(), mark = (x0, y0, x1, y1) => { for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) busy.add(x + ',' + y); };
    map.buildings.forEach(b => { const ww = (b.w * TS + (b.type === 'castle' ? 150 : 34)) / TS, hh = ww * (b.type === 'castle' ? 0.75 : 0.8), cx = b.x + b.w / 2, by = b.y + b.h; mark(cx - ww / 2 - 0.5, by - hh, cx + ww / 2 + 0.5, by); });   // 건물 그림이 덮는 곳 (칸보다 큼)
    if (map.forge) { const f = map.forge; mark(f.x - 1, f.y - 3, f.x + f.w, f.y + f.h); }
    if (map.station) { const t = map.station; mark(t.x - 1, t.y - 4, t.x + t.w, t.y + t.h); }
    if (map.fx != null) mark(map.fx - 2, map.fy - 3, map.fx + (map.M.small ? 11 : 3), map.fy + 2);   // 작은 마을은 우물 옆 창고·잡화상 자리도 비움
    if (map.ysSign) mark(map.ysSign.x / TS - 3, map.ysSign.y / TS - 3, map.ysSign.x / TS + 3, map.ysSign.y / TS + 1);
    if (map.jjGate) mark(map.jjGate.x / TS - 5, 0, map.jjGate.x / TS + 5, map.jjGate.y / TS + 2);
    if (D.SASIN && D.SASIN.on && map.M.id === D.SASIN.gateMap) mark((w >> 1) - 6, 0, (w >> 1) + 5, 9);   // v188 광개토대왕 던전 입구 자리 (평양 12시 방향)
    (map.props || []).forEach(q => { const ww = q.pw / TS; mark(q.x + q.fw / 2 - ww / 2, q.y + q.fh - ww * 0.8, q.x + q.fw / 2 + ww / 2, q.y + q.fh); });   // 진영 소품 · 명소 그림
    const fits = (x0, y0, H0) => {
      if (x0 < 2 || y0 < 3 || x0 + H0.fw > w - 2 || y0 + H0.fh > h - 2) return false;
      for (let y = y0 - 2; y < y0 + H0.fh; y++) for (let x = x0; x < x0 + H0.fw; x++) if (!GRASS.includes(at(x, y))) return false;   // 집 칸 + 지붕이 올라가는 위 2줄 = 풀밭
      for (let y = y0 - 1; y <= y0 + H0.fh; y++) for (let x = x0 - 1; x <= x0 + H0.fw; x++) { const u = at(x, y); if (!GRASS.includes(u) && u !== 1) return false; }   // 둘레 1칸 = 풀밭이나 길 (문·건물·물 옆은 안 됨)
      for (let x = x0; x < x0 + H0.fw; x++) if (at(x, y0 + H0.fh) === 1 && at(x, y0 + H0.fh + 1) !== 1 && !GRASS.includes(at(x, y0 + H0.fh + 1))) return false;
      for (let y = y0 - H0.up; y <= y0 + H0.fh; y++) for (let x = x0; x < x0 + H0.fw; x++) if (busy.has(x + ',' + y)) return false;   // 집 그림(불타는 집은 연기까지)이 다른 건물 그림을 덮지 않게
      const cx = x0 + H0.fw / 2, cy = y0 + H0.fh / 2;
      if (folk.some(([fx, fy]) => Math.abs(fx - cx) < 3.5 && Math.abs(fy - cy) < 3)) return false;
      if (placed.some(p => Math.abs(p.x + p.fw / 2 - cx) < 6 && Math.abs(p.y - y0) < 4)) return false;
      return true;
    };
    const spots = []; for (let y = 3; y < h - 3; y++) for (let x = 2; x < w - 6; x++) spots.push([x, y]);
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    for (const [x0, y0] of spots) {
      if (placed.length >= want) break;
      let n = null, H0 = null;
      for (let pass = 0; pass < 2 && !n; pass++) for (let k = 0; k < pool.length && !n; k++) { const n1 = pool[(placed.length + k) % pool.length]; if ((HOUSES[n1].fw === 4) === !pass && fits(x0, y0, HOUSES[n1])) { n = n1; H0 = HOUSES[n1]; } }   // 큰 집부터 차례대로 · 좁으면 작은 집(잔해)
      if (!n) continue;
      if (war && H0.fw === 4 && n !== 'vh_fire' && !placed.some(q => q.n === 'vh_fire') && fits(x0, y0, HOUSES.vh_fire)) { n = 'vh_fire'; H0 = HOUSES[n]; }   // 전쟁 마을엔 불타는 집이 꼭 하나
      for (let y = y0 - 4; y < y0; y++) for (let x = x0; x < x0 + H0.fw; x++) if (at(x, y) === 2 || at(x, y) === 3) set(x, y, rnd() < 0.5 ? 5 : 0);   // 지붕 뒤 나무는 치움
      for (let y = y0; y < y0 + H0.fh; y++) for (let x = x0; x < x0 + H0.fw; x++) set(x, y, 10);
      const P = { n, x: x0, y: y0, fw: H0.fw, fh: H0.fh, pw: H0.pw, fire: !!H0.fire, house: true };
      map.props.push(P); placed.push(P);
      // 집 옆·뒤에 나무 1~3그루
      const tr = [[x0 - 1, y0 - 1], [x0 + H0.fw, y0 - 1], [x0 - 1, y0], [x0 + H0.fw, y0], [x0 + 1, y0 - 3]];
      let nt = 1 + Math.floor(rnd() * 3);
      for (const [tx, ty] of tr) { if (nt <= 0) break; if (rnd() < 0.55 && at(tx, ty) === 0 && GRASS.includes(at(tx, ty + 1))) { set(tx, ty, 2); nt--; } }
    }
    // 작은 바위 · 꽃 (길 옆이 아닌 빈 풀밭)
    for (let i = 0, nr = 0; i < 400 && nr < 9; i++) {
      const x = 2 + Math.floor(rnd() * (w - 4)), y = 2 + Math.floor(rnd() * (h - 4)); if (at(x, y) !== 0 || nearDoor(map, x, y)) continue;
      let near = false; for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) { const v = at(x + j, y + k); if (v === 1 || v === 7 || v === 10 || v === 6) near = true; }
      if (near || folk.some(([fx, fy]) => Math.abs(fx - x) < 2 && Math.abs(fy - y) < 2)) continue;
      set(x, y, 3); nr++;
    }
    map.houses = placed.length;
  }
  function armyCamp(map, rnd) {
    const { at, set, w, h } = map, last = map.M.region === D.REGIONS.length - 1;   // v169 성 마을이 여럿 → 마지막 마을(부산)만
    const free = p => { for (let y = p.y; y < p.y + p.fh; y++) for (let x = p.x; x < p.x + p.fw; x++) if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || ![0, 2, 3, 5].includes(at(x, y))) return false; return true; };
    map.props = [];
    placeLandmarks(map);   // v169 명소 먼저 (진영 소품은 빈 곳에만)
    CAMP_PROPS.map(p0 => Object.assign({}, p0, { x: VX(p0.x), y: VY(p0.y) })).forEach((p, i) => {   // v158 넓은 마을 자리
      if (!last && i > 1 && rnd() < 0.3) return;   // 마을마다 조금씩 다르게 (마지막 진영은 전부)
      if (!free(p)) return;
      for (let y = p.y - 1; y <= p.y + p.fh; y++) for (let x = p.x - 1; x <= p.x + p.fw; x++) if ([2, 3].includes(at(x, y))) set(x, y, 0);
      for (let y = p.y; y < p.y + p.fh; y++) for (let x = p.x; x < p.x + p.fw; x++) set(x, y, 10);
      map.props.push(p);
    });
    // 사람 자리 (kind = data.js ARMY 의 열쇠) — 걷는 병사는 큰길 · 아래 빈 땅에서 좌우로 순찰
    const ri = map.M.region, A = [];
    A.push({ k: 'spear', x: VXf(8), y: map.mid + 0.75, range: 90 }, { k: ri % 2 ? 'bow' : 'militia', x: VXf(29), y: map.mid + 1.8, range: 80 });
    A.push({ k: ['porter', 'monk', 'militia', 'spear'][ri % 4], x: VXf(19), y: VYf(19.6), range: 110 });
    A.push({ k: 'horse', x: VXf(20), y: VYf(22.2), range: 300, spd: 66 });
    if (last) A.push({ k: 'general', x: VXf(21), y: map.mid - 0.4, range: 0 });
    // 다친 병사 + 군의관 (천막 앞 또는 항아리 옆)
    const tent = map.props.find(p => p.n === 'prop_tent');
    if (tent) A.push({ k: 'hurt1', x: tent.x + 0.8, y: tent.y + 3.1, still: true }, { k: 'doctor', x: tent.x + 2.9, y: tent.y + 3.0, range: 0 });
    A.push({ k: 'hurt2', x: VXf(16.6), y: VYf(21.3), still: true });
    A.forEach(a => { if (!a.range) return; const ty = Math.floor(a.y), r = Math.ceil(a.range / TS) + 1; for (let x = Math.floor(a.x) - r; x <= Math.floor(a.x) + r; x++) if ([2, 3].includes(at(x, ty))) set(x, ty, 0); });   // 순찰 길의 나무·바위 치움
    map.army = A.filter(a => { const tx = Math.floor(a.x), ty = Math.floor(a.y); return !SOLID[at(tx, ty)]; });
  }
  /* v109 마을 길: 직각 칸 길 대신 굽은 흙길(곡선) · 문 앞 마당 · 분수 둥근 마당
   *  map.roads = [{ pts: [[x, y] …] (칸 좌표, 곡선이 지나는 점), w: 폭(칸), main }] · map.plazas = [{ x, y, r }]
   *  칸 값도 새 길 모양에 맞춰 다시 정함 (가운데가 길 안이면 1, 예전 길이었는데 벗어나면 0) */
  // 캣멀롬 곡선 위 점들을 촘촘히 (칸 좌표)
  function denseCurve(pts) {
    const out = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
    for (let i = 0; i < pts.length - 1; i++) { const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      for (let t = 0; t < 1; t += 0.1) { const t2 = t * t, t3 = t2 * t, f2 = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push([f2(p0[0], p1[0], p2[0], p3[0]), f2(p0[1], p1[1], p2[1], p3[1])]); } }
    out.push(pts[pts.length - 1]); return out;
  }
  /* v110 사냥터 길: 왼쪽 출구 → 오른쪽 출구, 6칸마다 높이가 조금씩 바뀌는 굽은 길 (폭 2.9칸)
   *  양 끝 5칸은 출구 높이(mid)에 맞춤 · 칸 값: 길 가운데가 곡선에서 폭/2 안이면 1 · 그리기는 마을과 같은 drawRoads */
  /* 마을 가운데 이정표 (선생님 12/24): 왼쪽·오른쪽 = 앞뒤 사냥터 · 위·아래 = 던전길. 큰길·던전길·문 앞을 막지 않는 가운데 빈 칸에 세움 */
  const WAYAT = { v1: [27, 10], v3: [29, 13], v5: [28, 13], v6: [28, 14], v8: [24, 17], v9: [27, 15] };   // 마을마다 자리를 직접 정할 때 [칸 x, 칸 y] · v418 건물 그림을 가리지 않는 자리 (선생님 12/24 13:45)
  function waySpot(map) {
    const { w, h, at, set, mid } = map, cx = w / 2, cy = mid + 1; let best = null, bd = 1e9;
    for (let y = mid - 3; y <= mid + 6; y++) for (let x = cx - 9; x <= cx + 8; x++) {
      if (y >= mid - 0 && y <= mid + 1) continue;
      let ok = true; for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if (SOLID[at(x + i, y + j)] || at(x + i, y + j) === 7) ok = false; if (!ok) continue;
      if ((map.gates || []).some(g => (g.side === 'u' || g.side === 'd') && x >= g.a0 && x <= g.a1 && (g.side === 'u' ? y < mid : y > mid)) || (map.dgs || []).some(d => y < mid && x >= d.x && x <= d.x + 5) || (map.doors || []).some(b => Math.abs(b.door.x - x) < 2 && Math.abs(b.door.y - y) < 4)) continue;
      const d = Math.hypot((x + 0.5 - cx) * 1, (y + 0.5 - cy) * 1.2); if (d < bd) { bd = d; best = [x, y]; }
    }
    const p = WAYAT[map.id] || best; if (!p) return; set(p[0], p[1], map.M.kor ? 10 : 3);
    if (!map.paintV) for (let y = p[1] + 1; y <= p[1] + 4; y++) for (let x = p[0] - 3; x <= p[0] + 3; x++) if ([2, 3].includes(at(x, y))) set(x, y, 0);   // 이정표를 가리는 나무는 치움
    map.way = { x: (p[0] + 0.5) * TS, y: (p[1] + 0.95) * TS };
    ['way_post', 'way_l', 'way_r', 'way_n'].forEach(k => img79(k));
  }
  /* 갈림길 이정표 (선생님 12/24 23:19 "샛길이 있는 스테이지는 이정표를 꼭 만들어줘"): 샛길이 갈라지는 곳 옆 빈 칸에 세우고 둘레의 나무를 치움 */
  function forkSpot(map) {
    const { w, h, at, set } = map, G = map.gates.filter(g => g.sub), R = map.roads.filter(r => !r.main), J = R.length ? R[0].d[R[0].d.length - 1] : [w / 2, h / 2], all = [].concat(...map.roads.map(r => r.d)); let b = null;
    for (let y = 6; y < h - 3; y++) for (let x = 5; x < w - 5; x++) {
      if (![0, 2, 3, 5].includes(at(x, y))) continue; const X = x + 0.5, Y = y + 0.95, d = Math.min(...all.map(q => Math.hypot(q[0] - X, q[1] - Y))); if (d < 2.3 || d > 6) continue;
      const up = all.some(q => Math.abs(q[0] - X) < 2.6 && q[1] < Y - 0.5 && q[1] > Y - 5) ? 4 : 0, e = Math.hypot(X - J[0], Y - J[1]) + up; if (!b || e < b[0]) b = [e, x, y];   // up = 푯말이 뒤의 길을 가리는 자리는 뒤로 미룸
    }
    if (!b || !G.length) return; const [, x, y] = b;
    for (let j = -5; j <= 3; j++) for (let i = -3; i <= 3; i++) if ([2, 3].includes(at(x + i, y + j))) set(x + i, y + j, 0);
    set(x, y, 10); map.way = { x: (x + 0.5) * TS, y: (y + 0.95) * TS }; ['way_post', 'way_l', 'way_r', 'way_n'].forEach(k => img79(k));
  }
  function flowRoad(map, rnd) {   // 들어온 쪽 가장자리에서 나가는 쪽 가장자리까지 굽이치며 이어지는 흙길 (12/24)
    const { w, h, set } = map, F = map.M.flow, E = (s, p, d) => s === 'l' ? [d, p] : s === 'r' ? [w - d, p] : s === 'u' ? [p, d] : [p, h - d];   // 가장자리에서 안쪽으로 d 칸
    const A = E(F.i, F.ip, 6), end = F.o ? [F.o, F.op] : null, B = end ? E(end[0], end[1], 6) : [w - 12, h * (0.35 + rnd() * 0.3)], dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1;
    const pts = [E(F.i, F.ip, -1), E(F.i, F.ip, 2), A], nx = -dy / len, ny = dx / len, n = Math.max(1, Math.round(len / 13)), amp = clamp(10 - len * 0.1, 5, 8); let sg = rnd() < 0.5 ? 1 : -1;
    for (let i = 1; i <= n; i++) { const t = (i + (rnd() - 0.5) * 0.5) / (n + 1), o = sg * amp * (0.35 + rnd() * 0.75); if (rnd() < 0.75) sg = -sg; pts.push([clamp(A[0] + dx * t + nx * o, 6.5, w - 6.5), clamp(A[1] + dy * t + ny * o, 6, h - 6)]); }
    pts.push(B); if (end) pts.push(E(end[0], end[1], 2), E(end[0], end[1], -1));
    const road = { pts, w: 2.9, main: true }; road.d = denseCurve(pts);
    { const d = road.d, D2 = d.map((q, i) => { const r = Math.min(9, i, d.length - 1 - i); let a = 0, b = 0; for (let k = -r; k <= r; k++) { a += d[i + k][0]; b += d[i + k][1]; } return [a / (2 * r + 1), b / (2 * r + 1)]; }); road.d = D2; road.pts = D2.filter((q, i) => i % 6 === 0 || i === D2.length - 1); }   // 꺾이는 곳을 둥글게
    map.roads = [road]; map.plazas = [];
    if (!end) map.plazas.push({ x: B[0], y: B[1], r: 2.4 });
    for (let ty = 1; ty < h - 1; ty++) for (let tx = 1; tx < w - 1; tx++) { const X = tx + 0.5, Y = ty + 0.5; if (road.d.some(([a, b]) => (a - X) ** 2 + (b - Y) ** 2 <= (road.w / 2) ** 2) || (!end && Math.hypot(X - B[0], Y - B[1]) < 2.2)) set(tx, ty, 1); }
    let q = road.d[Math.floor(road.d.length * 0.62)]; map.bossP = { x: q[0] * TS, y: q[1] * TS };   // 보스 자리 = 길 62% 지점
  }
  function fieldRoad(map, rnd) {
    const { w, h, set, mid } = map, cy = mid + 0.5, pts = [[-1, cy], [2, cy], [5, cy]];
    if (map.M.flow) { flowRoad(map, rnd); return; }
    let y = cy;
    for (let x = 10; x < w - 11; x += 5 + Math.floor(rnd() * 3)) { y = clamp(y + (rnd() - 0.5) * 6, 5.5, h - 6.5); pts.push([x, y]); }
    pts.push([w - 8, (y + cy) / 2], [w - 5, cy], [w - 2, cy], [w + 1, cy]);
    const road = { pts, w: 2.9, main: true }; road.d = denseCurve(pts);
    map.roads = [road]; map.plazas = [];
    for (let ty = 1; ty < h - 1; ty++) for (let tx = 0; tx < w; tx++) {
      const X = tx + 0.5, Y = ty + 0.5;
      if (road.d.some(([a, b]) => (a - X) ** 2 + (b - Y) ** 2 <= (road.w / 2) ** 2)) set(tx, ty, 1);
    }
  }
  function villageRoads(map, rnd) {
    const { w, h, at, set, mid } = map, last = !!map.R.castle, cy = mid + 1;   // 큰길 가운데 줄(칸 경계 기준)
    const mainY = x => cy + 0.62 * Math.sin((x + 3) * 0.26) + 0.22 * Math.sin(x * 0.71 + 1.3) + 0.12 * Math.sin(x * 0.13 + 2.1);   // v223 조금 더 굽게
    const roads = [], plazas = [];
    const main = []; for (let x = -1; x <= w + 1; x += 0.5) main.push([x, mainY(x)]);
    roads.push({ pts: main, w: 2.35, main: true });
    const join = x => [x, mainY(x) + 0.6];
    map.doors.forEach(b => {
      const dx = b.door.x + 0.5, dy = b.door.y + 1;
      if (dy < cy) {   // 큰길 위 건물: 문 앞에서 살짝 휘어 큰길로
        const ex = dx + (dx < w / 2 ? 1.2 : -1.2);
        roads.push({ pts: [[dx, dy + 0.1], [dx + (ex - dx) * 0.25, dy + 0.9], [ex, mainY(ex) - 0.3]], w: 1.45 });
        plazas.push({ x: dx, y: dy + 0.35, r: 1.15, door: true });
      } else if (b.type === 'castle') {   // 성: 양옆으로 돌아 내려가 문 앞 넓은 마당
        const L = b.x - 1.4, Rr = b.x + b.w + 1.4, fy = b.y + b.h + 1.1;
        roads.push({ pts: [join(L - 0.4), [L - 0.2, cy + 3.2], [L + 0.2, b.y + b.h - 1.2], [L + 1.6, fy], [dx, fy + 0.15]], w: 1.6 });
        roads.push({ pts: [join(Rr + 0.4), [Rr + 0.2, cy + 3.2], [Rr - 0.2, b.y + b.h - 1.2], [Rr - 1.6, fy], [dx, fy + 0.15]], w: 1.6 });
        plazas.push({ x: dx, y: fy - 0.2, r: 1.9, door: true, castle: b });   // v130 성 문 앞 = 그림 문에 맞춘 박석 길 (paintRoads)
      } else {   // 큰길 아래 집(이장 댁): 오른쪽으로 돌아 문 앞으로
        const R2 = b.x + b.w + 1.3, fy = b.y + b.h + 0.9;
        roads.push({ pts: [join(R2 + 0.8), [R2 + 0.3, cy + 2.6], [R2 + 0.1, b.y + b.h - 1.5], [R2 - 0.9, fy], [dx, fy + 0.1]], w: 1.5 });
        plazas.push({ x: dx, y: fy - 0.25, r: 1.25, door: true });
      }
    });
    if (!last) {   // 분수 둥근 마당 + 큰길에서 내려오는 길
      const FX = map.fx + 1, FY = map.fy + 1;   // v158 분수 가운데
      roads.push({ pts: [join(FX - 0.2), [FX, FY - 2.8], [FX, FY - 1.8]], w: 1.6 });
      plazas.push({ x: FX, y: FY, r: 2.75 });
    }
    const f = map.forge, st = map.station;
    if (f) {   // 대장간 앞 마당
      const sx = f.x - 1.3, fy = f.y + f.h + 1;
      roads.push({ pts: [join(sx), [sx + 0.1, cy + 2.6], [sx + 0.5, fy - 0.6], [f.x + 1.5, fy + 0.15]], w: 1.4 });
      plazas.push({ x: f.x + 1.5, y: fy - 0.3, r: 1.35 });
    }
    if (st) {   // 역참 앞 마당
      const fy = st.y + st.h + 0.9, cx = st.x + st.w / 2;
      if (last) roads.push({ pts: [join(st.path + 0.5), [st.path + 0.4, cy + 4], [st.path + 0.2, st.y - 0.5], [cx + 1.2, fy - 0.2], [cx, fy]], w: 1.4 });
      else roads.push({ pts: [[f.x - 0.8, f.y + f.h + 1.4], [st.x - 1.3, st.y - 0.3], [st.x - 0.4, fy - 0.1], [cx, fy + 0.05]], w: 1.4 });
      plazas.push({ x: cx, y: fy - 0.2, r: 1.4 });
    }
    // 곡선(캣멀롬) 위 점들을 촘촘히
    const dense = denseCurve;
    roads.forEach(r => { r.d = dense(r.pts); });
    map.roads = roads; map.plazas = plazas;
    // 칸 다시 정하기
    const inRoad = (X, Y) => roads.some(r => r.d.some(([x, y]) => (x - X) ** 2 + (y - Y) ** 2 <= (r.w / 2) ** 2)) || plazas.some(q => (q.x - X) ** 2 + (q.y - Y) ** 2 <= q.r * q.r);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const v = at(x, y), on = inRoad(x + 0.5, y + 0.5);
      if (on && [0, 1, 2, 3, 5].includes(v)) set(x, y, 1);
      else if (!on && v === 1) set(x, y, 0);
    }
  }
  /* v223 갈림길: 칸 지도 위에서 A* 로 길을 찾고(건물·물·소품은 피함 · 이미 있는 길은 싸게 → 자연스럽게 합쳐짐) 곡선으로 다듬음 */
  function laneFind(map, sx, sy, goal, opt) {
    const { w, h, at } = map, nz = opt.nz, onRoad = opt.onRoad, maxN = opt.max || 4000;
    const HARD = v => v === 4 || v === 6 || v === 7 || v === 8 || v === 9 || v === 10 || v === 11 || v === 12;
    const near = (x, y) => { for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) { const v = at(x + j, y + k); if (v === 6 || v === 8 || v === 9 || v === 10 || v === 11 || v === 4) return true; } return false; };
    const key = (x, y) => y * w + x, g = new Map([[key(sx, sy), 0]]), from = new Map(), open = [[0, sx, sy]], done = new Set();
    const hgt = typeof goal === 'function' ? () => 0 : (x, y) => Math.hypot(x - goal[0], y - goal[1]);
    const isGoal = typeof goal === 'function' ? goal : (x, y) => x === goal[0] && y === goal[1];
    let n = 0;
    while (open.length && n++ < maxN) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, x, y] = open.splice(bi, 1)[0], k0 = key(x, y); if (done.has(k0)) continue; done.add(k0);
      if (isGoal(x, y) && !(x === sx && y === sy)) { const out = [[x, y]]; let c = k0; while (from.has(c)) { c = from.get(c); out.push([c % w, Math.floor(c / w)]); } return out.reverse(); }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 2 || ny < 2 || nx > w - 3 || ny > h - 3) continue;
        const v = at(nx, ny); if (HARD(v) && !isGoal(nx, ny)) continue;
        if (dx && dy && (HARD(at(x + dx, y)) || HARD(at(x, y + dy)))) continue;
        const c = (dx && dy ? 1.42 : 1) * (onRoad(nx, ny) ? opt.roadCost : 1 + nz(nx, ny) * 1.6 + (near(nx, ny) ? 3.5 : 0) + (v === 2 || v === 3 ? 1.2 : 0));
        const ng = g.get(k0) + c, k1 = key(nx, ny);
        if (ng < (g.get(k1) ?? 1e9)) { g.set(k1, ng); from.set(k1, k0); open.push([ng + hgt(nx, ny), nx, ny]); }
      }
    }
    return null;
  }
  function laneSmooth(path, step) {   // 칸 길 → 몇 칸마다 점을 골라 곡선용 점들로
    const pts = path.map(([x, y]) => [x + 0.5, y + 0.5]), out = [pts[0]];
    for (let i = step; i < pts.length - 1; i += step) out.push(pts[i]);
    out.push(pts[pts.length - 1]); return out;
  }
  function laneTiles(map, list) {   // 새 길이 지나는 풀밭 칸 → 길 칸(1)
    const { w, h, at, set } = map;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (![0, 2, 3, 5].includes(at(x, y))) continue;
      const X = x + 0.5, Y = y + 0.5;
      if (list.some(r => r.d.some(([px, py]) => (px - X) ** 2 + (py - Y) ** 2 <= (r.w / 2) ** 2)) || list.some(r => r.plz && r.plz.some(q => (q.x - X) ** 2 + (q.y - Y) ** 2 <= q.r * q.r))) set(x, y, 1);
    }
  }
  function villageLanes(map, rnd) {
    const { w, h, at, set } = map, nz0 = noise2('lane-' + map.id), nz = (x, y) => nz0(x, y, 3);
    const onRoad = (x, y) => at(x, y) === 1;
    const free = (x, y) => [0, 1, 2, 3, 5].includes(at(x, y));
    const snap = (x, y) => { x = Math.round(x); y = Math.round(y); for (let r = 0; r < 6; r++) for (let k = -r; k <= r; k++) for (let j = -r; j <= r; j++) { const X = x + j, Y = y + k; if (X > 2 && Y > 2 && X < w - 3 && Y < h - 3 && free(X, Y) && at(X, Y) !== 1) return [X, Y]; } return null; };
    const added = [];
    const lane = (pts, wd, o) => { o = o || {}; const r = { pts, w: wd, lane: true, stones: !!o.stones, plz: [] }; r.d = denseCurve(pts); added.push(r); map.roads.push(r); return r; };
    const joinPlaza = (r, p) => { if (onRoad(p[0], p[1])) { const q = { x: p[0] + 0.5, y: p[1] + 0.5, r: 0.85 + rnd() * 0.25 }; r.plz.push(q); map.plazas.push(q); } };
    // ① 큰길에서 내려가 마을 아래를 한 바퀴 도는 뒷길 (왼쪽 · 오른쪽 둘로 나눠 갈림길이 여럿 생기게)
    const mainAt = x => { for (let y = 2; y < h - 2; y++) if (at(x, y) === 1 && Math.abs(y - map.mid) < 4) return [x, y]; return null; };
    const legs = [[Math.round(w * (0.08 + rnd() * 0.05)), [w * 0.27, h - 5.5], [w * 0.47, h - 4.5]], [Math.round(w * (0.9 - rnd() * 0.05)), [w * 0.74, h - 5.5], [w * 0.52, h - 4.5]]];
    const MEET = snap(w * (0.45 + rnd() * 0.1), h - 4.5);   // 두 뒷길이 만나는 곳 (한 바퀴 도는 길)
    legs.forEach(([mx, a], li) => {
      const s0 = mainAt(mx), A = snap(a[0], a[1] + (rnd() - 0.5) * 2), B = MEET; if (!s0 || !A || !B) return;
      const p1 = laneFind(map, s0[0], s0[1], A, { nz, onRoad, roadCost: 1 }), p2 = p1 && laneFind(map, A[0], A[1], B, { nz, onRoad, roadCost: 0.6 });
      if (!p1 || !p2) return;
      const path = p1.concat(p2.slice(1)); const r = lane(laneSmooth(path, 3), 1.45); joinPlaza(r, path[0]); if (li) { const q = { x: B[0] + 0.5, y: B[1] + 0.5, r: 1.25 }; r.plz.push(q); map.plazas.push(q); }
      laneTiles(map, added);
    });
    // 아래 두 뒷길을 가운데서 잇기 (이미 이어졌으면 짧게 끝남)
    laneTiles(map, added);
    // ② 분수 마당 ↔ 대장간 · 분수 ↔ 왼쪽 동네 (분수 있는 마을)
    if (map.fx != null && !map.R.castle) {
      const F = [map.fx + 1, map.fy + 3];
      const tgt = [];
      if (map.forge) tgt.push([map.forge.x - 1, map.forge.y + map.forge.h + 1]);
      tgt.push([Math.round(w * 0.2), map.fy + 4]);
      tgt.forEach(T => {
        const A = snap(F[0], F[1]), B = snap(T[0], T[1]); if (!A || !B) return;
        const p = laneFind(map, A[0], A[1], (x, y) => onRoad(x, y) && Math.hypot(x - B[0], y - B[1]) < 3, { nz, onRoad, roadCost: 0.5 }) || laneFind(map, A[0], A[1], B, { nz, onRoad, roadCost: 0.5 });
        if (p && p.length > 3) { const r = lane(laneSmooth([[F[0], F[1] - 1]].concat(p), 3), 1.2); joinPlaza(r, p[p.length - 1]); }
        laneTiles(map, added);
      });
    }
    // ③ 큰길 위쪽: 건물 사이 빈 틈으로 뒷산 오솔길 1~2개 (끝은 작은 쉼터 마당)
    const tops = []; for (let x = 6; x < w - 6; x++) { let ok = true; for (let y = 3; y < map.mid - 1 && ok; y++) for (let j = -1; j <= 1; j++) if (!free(x + j, y)) { ok = false; break; } if (ok) tops.push(x); }
    const picks = []; tops.forEach(x => { if (!picks.some(p => Math.abs(p - x) < 7)) picks.push(x); });
    picks.sort(() => rnd() - 0.5).slice(0, 2).forEach(x => {
      const s0 = mainAt(x); if (!s0) return;
      const T = [x + Math.round((rnd() - 0.5) * 4), 4]; const B = snap(T[0], T[1]); if (!B) return;
      const p = laneFind(map, s0[0], s0[1], B, { nz, onRoad, roadCost: 1 }); if (!p || p.length < 4) return;
      const r = lane(laneSmooth(p, 3), 1.1, { stones: true }); joinPlaza(r, p[0]);
      const q = { x: B[0] + 0.5, y: B[1] + 0.2, r: 1.15 }; r.plz.push(q); map.plazas.push(q);
    });
    laneTiles(map, added);
    // 길가 꽃 (풀밭 칸에 드문드문)
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (at(x, y) === 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([j, k]) => at(x + j, y + k) === 1) && rnd() < 0.07) set(x, y, 5);
    map.lanes = added.length;
  }
  function houseWalks(map, rnd) {   // v223 민가 앞 → 가까운 길 (디딤돌)
    const { at } = map, nz0 = noise2('walk-' + map.id), nz = (x, y) => nz0(x, y, 2), onRoad = (x, y) => at(x, y) === 1, added = [];
    (map.props || []).filter(p => p.house).forEach(P => {
      const sx = P.x + Math.floor(P.fw / 2), sy = P.y + P.fh; if (onRoad(sx, sy) || ![0, 2, 3, 5].includes(at(sx, sy))) return;
      const p = laneFind(map, sx, sy, (x, y) => onRoad(x, y), { nz, onRoad, roadCost: 1, max: 700 });
      if (!p || p.length > 7) return;
      const pts = [[sx + 0.5, sy + 0.15]].concat(laneSmooth(p, 2).slice(1));
      const r = { pts, w: 0.95, lane: true, stones: true, walk: true, plz: [] }; r.d = denseCurve(pts); added.push(r); map.roads.push(r);
    });
    laneTiles(map, added);
  }
  function nearDoor(map, x, y) { return map.doors.some(b => Math.abs(b.door.x - x) <= 2 && y >= b.door.y && y <= b.door.y + 3); }
  const solidAt = (map, px, py) => !!SOLID[map.at(Math.floor(px / TS), Math.floor(py / TS))];

  /* ---------- 지도 그림 (v40 그래픽 강화) ----------
   *  땅(map.ground) 은 한 번만 그려 둠: 땅 무늬·풀·자갈·길 가장자리·물가 모래·그림자
   *  나무·바위·건물(map.objs) 은 따로 그림 조각으로 만들어 두고, 화면에서 캐릭터와 함께 '아래쪽이 앞'으로 그림
   *  → 나무 뒤로 걸어가면 나뭇잎이 캐릭터를 가림 */
  const mixC = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const r = (A >> 16) + ((B >> 16) - (A >> 16)) * t, g = ((A >> 8) & 255) + (((B >> 8) & 255) - ((A >> 8) & 255)) * t, bl = (A & 255) + ((B & 255) - (A & 255)) * t; return '#' + [r, g, bl].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); };
  function noise2(seed) {   // 부드러운 값 잡음 (칸 단위)
    const r = seeded(seed), G = new Map(); const v = (x, y) => { const k = (x + 4096) * 16384 + (y + 4096); let q = G.get(k); if (q === undefined) { q = r(); G.set(k, q); } return q; };   // v389 글자 열쇠 → 숫자 열쇠 (같은 값 · 더 빠르게)
    return (x, y, s) => { const X = x / s, Y = y / s, x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, sm = t => t * t * (3 - 2 * t);
      const a = v(x0, y0), b = v(x0 + 1, y0), c = v(x0, y0 + 1), d = v(x0 + 1, y0 + 1); return (a + (b - a) * sm(fx)) * (1 - sm(fy)) + (c + (d - c) * sm(fx)) * sm(fy); };
  }
  /* v109 마을 흙길 그리기: 길을 따라 둥근 도장을 촘촘히 찍어(폭이 조금씩 달라짐) 가장자리가 자연스러운 모양을 만들고
   *  그림자 → 흙 재질 → 수레바퀴 자국(큰길) → 가장자리 돌멩이 → 문 앞 디딤돌 · 진영 앞 박석 */
  function drawRoads(x, map, pat, rnd, nz) {
    const { w, h, R } = map, W = w * TS, H = h * TS, P0 = R.path;
    const [mc, mx] = mk(W, H); mx.fillStyle = '#000';
    /* 길이 지나는 128픽셀 칸만 칠함: 큰 고을에 처음 들어갈 때 빈 땅까지 여덟 번 겹쳐 칠하던 것을 없앰 (모습은 같음 · 12/30) */
    const on = new Set(), Q = 128, mark = (X, Y, r) => { r += 10; for (let b = Math.floor((Y - r) / Q); b * Q < Y + r; b++) for (let a = Math.floor((X - r) / Q); a * Q < X + r; a++) if (a >= 0 && b >= 0 && a * Q < W && b * Q < H) on.add(b * 4096 + a); };
    const only = (c, k = 1) => { c.beginPath(); on.forEach(v => c.rect((v % 4096) * Q * k, (v >> 12) * Q * k, Q * k, Q * k)); c.clip(); };
    const dot = (X, Y, r) => { mark(X, Y, r); mx.beginPath(); mx.arc(X, Y, r, 0, Math.PI * 2); mx.fill(); };
    const walk = (d, fn) => { for (let i = 0; i < d.length - 1; i++) { const [x0, y0] = d[i], [x1, y1] = d[i + 1], L = Math.hypot(x1 - x0, y1 - y0) * TS, n = Math.max(1, Math.ceil(L / 3)); for (let k = 0; k < n; k++) { const t = k / n; fn(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, x1 - x0, y1 - y0); } } };
    map.roads.forEach(r => walk(r.d, (X, Y) => dot(X * TS, Y * TS, r.w / 2 * TS * (0.9 + 0.2 * nz(X * 3, Y * 3, 2)))));
    map.plazas.forEach(q => { mark(q.x * TS, q.y * TS, q.r * TS * 1.08); mx.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * Math.PI * 2, rr = q.r * TS * (0.92 + 0.14 * nz(q.x * 9 + Math.cos(t) * 4, q.y * 9 + Math.sin(t) * 4, 2)); mx[a ? 'lineTo' : 'moveTo'](q.x * TS + Math.cos(t) * rr, q.y * TS + Math.sin(t) * rr); } mx.closePath(); mx.fill(); });
    // 그림자 (길 둘레가 살짝 꺼진 느낌)
    const [sc, sx] = mk(W, H); only(sx); sx.drawImage(mc, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = 'rgba(52,34,16,.42)'; sx.fillRect(0, 0, W, H);
    { const [hc, hx] = mk(W >> 1, H >> 1); only(hx, 0.5); hx.imageSmoothingEnabled = true; hx.filter = 'blur(1.5px)'; hx.drawImage(sc, 0, 0, W >> 1, H >> 1); x.save(); only(x); x.imageSmoothingEnabled = true; x.drawImage(hc, 0, 2, W, H); x.restore(); }   // v429 흐리기는 절반 크기로 (모습은 같고 네 배 가벼움)
    // 흙 재질
    const [lc, lx] = mk(W, H); only(lx);
    if (pat) { lx.fillStyle = pat[1]; lx.fillRect(0, 0, W, H); }
    else for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const n = nz(tx * 4 + i + 99, ty * 4 + j, 5); lx.fillStyle = n < 0.4 ? shade(P0, -0.14) : n < 0.8 ? P0 : shade(P0, 0.12); lx.fillRect(tx * TS + i * 8, ty * TS + j * 8, 8, 8); }
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) { const n = nz(tx * 2 + 40, ty * 2, 4); lx.fillStyle = n < 0.5 ? `rgba(70,45,20,${((0.5 - n) * 0.3).toFixed(3)})` : `rgba(255,240,210,${((n - 0.5) * 0.18).toFixed(3)})`; lx.fillRect(tx * TS, ty * TS, TS, TS); }   // 얼룩
    lx.globalCompositeOperation = 'destination-in'; lx.drawImage(mc, 0, 0);
    x.save(); only(x); x.drawImage(lc, 0, 0); x.restore();
    // 가장자리 안쪽 어두운 테 (흙이 눌린 자국)
    const [ec, ex] = mk(W, H); only(ex); ex.fillStyle = 'rgba(60,38,18,.28)'; ex.fillRect(0, 0, W, H); ex.globalCompositeOperation = 'destination-out'; { const [hc, hx] = mk(W >> 1, H >> 1); only(hx, 0.5); hx.imageSmoothingEnabled = true; hx.filter = 'blur(1px)'; hx.drawImage(mc, 0, 0, W >> 1, H >> 1); ex.imageSmoothingEnabled = true; ex.drawImage(hc, 0, 0, W, H); ex.imageSmoothingEnabled = false; } ex.globalCompositeOperation = 'destination-in'; ex.drawImage(mc, 0, 0);
    x.save(); only(x); x.drawImage(ec, 0, 0); x.restore();
    // 큰길 수레바퀴 자국 두 줄
    map.roads.filter(r => r.main).forEach(r => walk(r.d, (X, Y, dx, dy) => {
      const L = Math.hypot(dx, dy) || 1, nx2 = -dy / L, ny2 = dx / L;
      [-0.42, 0.42].forEach(o => { if (rnd() < 0.82) { const px2 = (X + nx2 * o) * TS, py2 = (Y + ny2 * o) * TS; x.fillStyle = 'rgba(55,35,15,.22)'; x.fillRect(px2 - 2, py2 - 1, 4, 3); x.fillStyle = 'rgba(255,235,200,.12)'; x.fillRect(px2 - 2, py2 + 2, 4, 1); } });
    }));
    // 가장자리 돌멩이
    const stone = (X, Y, s, col) => { x.fillStyle = 'rgba(30,20,10,.35)'; x.fillRect(X - s / 2 + 1, Y - s / 3 + 2, s, s * 0.66); x.fillStyle = col; x.fillRect(X - s / 2, Y - s / 3, s, s * 0.66); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(X - s / 2, Y - s / 3, s * 0.6, 1); };
    map.roads.forEach(r => walk(r.d, (X, Y, dx, dy) => {
      if (rnd() > 0.035) return; const L = Math.hypot(dx, dy) || 1, sd = rnd() < 0.5 ? -1 : 1, o = r.w / 2 * (0.85 + rnd() * 0.25);
      stone((X - dy / L * o * sd) * TS, (Y + dx / L * o * sd) * TS, 3 + Math.floor(rnd() * 4), rnd() < 0.5 ? '#9A9488' : '#B5AC9A');
    }));
    // v223 오솔길 디딤돌 (길 가운데 넓적한 돌이 띄엄띄엄)
    map.roads.filter(r => r.stones).forEach(r => { let acc = 0.5; walk(r.d, (X, Y, dx, dy) => { acc += Math.hypot(dx, dy) / Math.max(1, Math.ceil(Math.hypot(dx, dy) * TS / 3)); if (acc < 0.78) return; acc = 0; const rx = 7 + rnd() * 3, ry = 4.5 + rnd() * 1.5, X2 = X * TS + (rnd() - 0.5) * 4, Y2 = Y * TS + (rnd() - 0.5) * 3;
      x.fillStyle = 'rgba(40,30,20,.35)'; x.beginPath(); x.ellipse(X2 + 1, Y2 + 2, rx, ry, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = rnd() < 0.5 ? '#ADA696' : '#9C9586'; x.beginPath(); x.ellipse(X2, Y2, rx, ry, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.ellipse(X2 - 2, Y2 - 1.5, rx * 0.5, ry * 0.4, 0, 0, Math.PI * 2); x.fill(); }); });
    // 문 앞 디딤돌 (넓적한 돌 3장) · 진영 앞은 박석(돌판) 마당
    map.plazas.filter(q => q.door).forEach(q => {
      if (q.castle && !castleGeo(q.castle).A) { /* v169 그림에 문 앞 마당이 있는 성 → 박석 길 안 그림 */ }
      else if (q.castle) {   // v130 성 문 앞 박석 길: 문 아래(A~B)에서 낮은 담과 나란히 왼쪽 아래로 · 끝은 양옆으로 넓어지는 마당
        const g = castleGeo(q.castle), v = [g.B[0] - g.A[0], g.B[1] - g.A[1]], K = 2.1, rows = 20, cols = 9;
        const P = (t, a) => [g.A[0] + a * v[0] + t * g.u[0], g.A[1] + a * v[1] + t * g.u[1]], flare = t => Math.max(0, t - 1.25) * 0.35;
        const quad = (pts, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 4; i++) x.lineTo(pts[i][0], pts[i][1]); x.closePath(); x.fill(); };
        // 그림자 · 줄눈(바닥)
        const edge = []; for (let i = 0; i <= rows; i++) { const t = K * i / rows; edge.push(P(t, -flare(t))); } for (let i = rows; i >= 0; i--) { const t = K * i / rows; edge.push(P(t, 1 + flare(t))); }
        x.fillStyle = 'rgba(30,22,14,.55)'; x.beginPath(); edge.forEach((q2, i) => (i ? x.lineTo(q2[0] + 2, q2[1] + 3) : x.moveTo(q2[0] + 2, q2[1] + 3))); x.closePath(); x.fill();
        x.fillStyle = '#5E584E'; x.beginPath(); edge.forEach((q2, i) => (i ? x.lineTo(q2[0], q2[1]) : x.moveTo(q2[0], q2[1]))); x.closePath(); x.fill();
        for (let r = 0; r < rows; r++) {
          const t0 = K * r / rows + 0.012, t1 = K * (r + 1) / rows - 0.012, f = flare((t0 + t1) / 2), a0 = -f, a1 = 1 + f, n = Math.max(cols, Math.round(cols * (a1 - a0))), off = r % 2 ? 0.5 : 0;
          for (let i = -1; i < n; i++) {
            let b0 = a0 + (i + off) / n * (a1 - a0), b1 = a0 + (i + off + 1) / n * (a1 - a0); b0 = Math.max(a0, b0) + 0.012; b1 = Math.min(a1, b1) - 0.012; if (b1 - b0 < 0.03) continue;
            const c = ['#A8A293', '#B6AF9F', '#9A9487', '#ADA798'][Math.floor(rnd() * 4)];
            quad([P(t0, b0), P(t0, b1), P(t1, b1), P(t1, b0)], c);
            const h0 = P(t0, b0), h1 = P(t0, b1); x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 1; x.beginPath(); x.moveTo(h0[0], h0[1] + 0.5); x.lineTo(h1[0], h1[1] + 0.5); x.stroke();
          }
        }
      } else if (q.r > 1.6) {   // 박석
        for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { const X = (q.x + i * 0.62 + (j % 2) * 0.31) * TS, Y = (q.y + j * 0.42) * TS; if (Math.hypot((X / TS - q.x) / 1.15, (Y / TS - q.y) / 0.75) > q.r * 0.82) continue; const c = ['#A39D90', '#B3AC9C', '#958F83'][Math.floor(rnd() * 3)]; x.fillStyle = 'rgba(40,30,20,.35)'; x.fillRect(X - 9, Y - 5, 18, 11); x.fillStyle = c; x.fillRect(X - 9, Y - 6, 18, 10); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(X - 9, Y - 6, 18, 2); }
      } else for (let k = 0; k < 3; k++) {   // 디딤돌
        const X = (q.x + (k - 1) * 0.12) * TS, Y = (q.y - 0.55 + k * 0.62) * TS, rx = 10 - k, ry = 6;
        x.fillStyle = 'rgba(40,30,20,.35)'; x.beginPath(); x.ellipse(X + 1, Y + 2, rx, ry, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = k % 2 ? '#ADA696' : '#9C9586'; x.beginPath(); x.ellipse(X, Y, rx, ry, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.ellipse(X - 2, Y - 2, rx * 0.55, ry * 0.4, 0, 0, Math.PI * 2); x.fill();
      }
    });
  }
  /* v135 부드러운 웅덩이: 물 칸(4) 둘레를 둥글게 이어 그림 (칸 판정은 그대로 · 4px 도트 계단)
   *  칸 가운데마다 둥근 무게(가우스)를 더해 경계선을 정함 → 곧은 변은 칸 경계에, 모서리는 둥글게, 오목한 곳은 메워짐
   *  · 용암(r8_water): 검게 굳은 바위 테두리 + 붉게 빛나는 물가 + 흐르는 노란 줄기
   *  · 얼음(r5_water): 눈 테두리 + 밝은 얼음 가장자리 · 독늪(r2_water): 이끼 테두리 + 연두 거품 가장자리 */
  function smoothPath(x, map, pat, nz, hell) {   // v234 길: 칸 모양(계단) 대신 부드럽게 굽은 한 덩어리 + 가장자리 옅은 그림자
    const { w, h, at } = map, P = 4, GW = w * TS / P, GH = h * TS / P, S2 = 0.8 * 0.8, F0 = Math.PI * S2;
    const isP = v => v === 1 || v === 7 || v === 13;
    const F = new Float32Array(GW * GH);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const X = (gx + 0.5) * P / TS, Y = (gy + 0.5) * P / TS, tx = Math.floor(X), ty = Math.floor(Y); let f = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const xx = tx + i, yy = ty + j; const v = xx < 0 || xx >= w ? (yy >= 0 && yy < h ? at(xx < 0 ? 0 : w - 1, yy) : 0) : at(xx, yy); if (!isP(v)) continue; const dx = xx + 0.5 - X, dy = yy + 0.5 - Y; f += Math.exp(-(dx * dx + dy * dy) / S2); }
      F[gy * GW + gx] = f / F0 + (nz(X * 0.8 + 7, Y * 0.8, 4) - 0.5) * 0.28 + (nz(X * 2.7, Y * 2.7 + 9, 2) - 0.5) * 0.08;
    }
    const T = 0.42, SH = 0.3, [mc, mx] = mk(w * TS, h * TS), [sc, sx] = mk(w * TS, h * TS);
    mx.fillStyle = '#000'; sx.fillStyle = hell ? 'rgba(0,0,0,.30)' : 'rgba(30,20,10,.22)';
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) { const f = F[gy * GW + gx]; if (f >= T) mx.fillRect(gx * P, gy * P, P, P); else if (f >= SH) sx.fillRect(gx * P, gy * P, P, P); }
    x.drawImage(sc, 0, 0);   // 길 둘레 옅은 그늘
    const [lc, lx] = mk(w * TS, h * TS); lx.fillStyle = pat[1]; lx.fillRect(0, 0, w * TS, h * TS); if (hell) { lx.fillStyle = 'rgba(0,0,0,.28)'; lx.fillRect(0, 0, w * TS, h * TS); }
    lx.globalCompositeOperation = 'destination-in'; lx.drawImage(mc, 0, 0); x.drawImage(lc, 0, 0);
    const [ec, ex] = mk(w * TS, h * TS); ex.fillStyle = 'rgba(0,0,0,.16)';   // 길 안쪽 가장자리 살짝 어둡게
    for (let gy = 1; gy < GH - 1; gy++) for (let gx = 1; gx < GW - 1; gx++) { const f = F[gy * GW + gx]; if (f >= T && (F[gy * GW + gx - 1] < T || F[gy * GW + gx + 1] < T || F[(gy - 1) * GW + gx] < T || F[(gy + 1) * GW + gx] < T)) ex.fillRect(gx * P, gy * P, P, P); }
    x.drawImage(ec, 0, 0);
  }
  function softPool(x, map, pat, nz, tex) {
    const { w, h, at } = map, P = 4, GW = w * TS / P, GH = h * TS / P, S2 = 0.95 * 0.95;
    const kind = tex === 'r5_water' ? 'ice' : tex === 'r2_water' ? 'poison' : tex === 'r8_water' || map.M.hell ? 'lava' : 'water';   // v152 그 밖 = 맑은 물(이끼 돌 테두리)
    const C = { lava: { rim: '#2A1712', rim2: '#4A2A1E', edge: 'rgba(255,190,70,', deep: 'rgba(60,0,0,', flow: ['#FFE45C', '#FFB13D'] },
                ice: { rim: '#EAF6FF', rim2: '#B9DDF2', edge: 'rgba(255,255,255,', deep: 'rgba(0,40,90,', flow: null },
                poison: { rim: '#14301A', rim2: '#2E5A2A', edge: 'rgba(170,255,90,', deep: 'rgba(0,25,10,', flow: null },
                water: { rim: '#3E4A36', rim2: '#6A7452', edge: 'rgba(225,250,255,', deep: 'rgba(0,30,80,', flow: null } }[kind];
    let any = false; for (let i = 0; i < w * h && !any; i++) if (map.t[i] === 4) any = true; if (!any) return;
    // 1) 점마다 값 (칸 가운데에서의 거리로 · 1 = 웅덩이 한가운데, 0.5 = 칸 경계 쯤)
    const F = new Float32Array(GW * GH), F0 = Math.PI * S2;
    // v389 물 칸이 3칸 안에 없는 칸은 7×7 거리 계산을 건너뜀 (값 0 그대로 · 잡음은 그대로 계산 → 그림 똑같음)
    const near = new Uint8Array(w * h); for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (map.t[yy * w + xx] === 4) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a2 = xx + i, b2 = yy + j; if (a2 >= 0 && b2 >= 0 && a2 < w && b2 < h) near[b2 * w + a2] = 1; }
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const X = (gx + 0.5) * P / TS, Y = (gy + 0.5) * P / TS, tx = Math.floor(X), ty = Math.floor(Y); let f = 0;
      if (near[ty * w + tx]) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { if (at(tx + i, ty + j) !== 4) continue; const dx = tx + i + 0.5 - X, dy = ty + j + 0.5 - Y; f += Math.exp(-(dx * dx + dy * dy) / S2); }
      F[gy * GW + gx] = f / F0 + (nz(X * 0.9, Y * 0.9, 4) - 0.5) * 0.3 + (nz(X * 3.1 + 40, Y * 3.1, 2) - 0.5) * 0.08;   // 물가가 조금씩 울퉁불퉁하게
    }
    const v = (gx, gy) => (gx < 0 || gy < 0 || gx >= GW || gy >= GH ? 0 : F[gy * GW + gx]);
    const T = 0.5, RIM = 0.34;   // 안쪽 경계 · 테두리 바깥 경계
    const [mc, mx] = mk(w * TS, h * TS), [rc, rx] = mk(w * TS, h * TS);
    mx.fillStyle = '#000'; rx.fillStyle = C.rim;
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) { const f = v(gx, gy); if (f >= T) mx.fillRect(gx * P, gy * P, P, P); else if (f >= RIM) { rx.fillStyle = f >= (T + RIM) / 2 ? C.rim : C.rim2; rx.fillRect(gx * P, gy * P, P, P); } }
    // 2) 테두리(바위·눈·이끼) → 그 위에 웅덩이 속
    x.drawImage(rc, 0, 0);
    const [lc, lx] = mk(w * TS, h * TS);
    if (pat) { lx.fillStyle = pat; lx.fillRect(0, 0, w * TS, h * TS); } else { lx.fillStyle = map.R.water; lx.fillRect(0, 0, w * TS, h * TS); }
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {   // 깊을수록 진하게(물·독) / 용암은 가운데가 밝게 끓음
      const f = v(gx, gy); if (f < T) continue; const d = Math.min(1, (f - T) / 0.5);
      if (kind === 'lava') { const n = nz(gx * 0.18, gy * 0.18, 3); if (n > 0.55) { lx.fillStyle = `rgba(255,${(170 + n * 60) | 0},60,${((n - 0.55) * 0.9 * d).toFixed(3)})`; lx.fillRect(gx * P, gy * P, P, P); } else if (n < 0.4) { lx.fillStyle = `rgba(30,0,0,${((0.4 - n) * 1.2).toFixed(3)})`; lx.fillRect(gx * P, gy * P, P, P); } }   // 끓는 곳(밝게)·식은 곳(검게)
      else { lx.fillStyle = C.deep + (d * 0.3).toFixed(3) + ')'; lx.fillRect(gx * P, gy * P, P, P); }
      if (f < T + 0.07) { lx.fillStyle = C.edge + (kind === 'lava' ? '0.95)' : '0.65)'); lx.fillRect(gx * P, gy * P, P, P); }   // 물가 한 줄 빛
      else if (f < T + 0.16) { lx.fillStyle = kind === 'lava' ? 'rgba(40,8,0,0.55)' : C.edge + '0.22)'; lx.fillRect(gx * P, gy * P, P, P); }   // 용암 = 빛 안쪽에 식은 껍질 한 겹
    }
    if (C.flow) {   // 용암 흐름: 웅덩이 속을 따라 굽이치는 노란 줄기 (점 4px)
      const rnd = seeded('flow-' + map.id);
      for (let k = 0; k < Math.ceil(GW * GH / 260); k++) {
        let fx = rnd() * GW, fy = rnd() * GH; if (v(fx | 0, fy | 0) < T + 0.15) continue;
        let ang = rnd() * Math.PI * 2; const col = C.flow[k % 2], ph = rnd() * 6, L = 22 + Math.floor(rnd() * 18);
        for (let s = 0; s < L; s++) {   // 구불구불 (사인 곡선으로 휘며 나아감)
          const gx = fx | 0, gy = fy | 0; if (v(gx, gy) < T + 0.12) break;
          lx.fillStyle = col; lx.globalAlpha = 0.25 + 0.5 * Math.sin(s / L * Math.PI); lx.fillRect(gx * P, gy * P, P, P); lx.globalAlpha = 1;
          ang += Math.sin(s * 0.45 + ph) * 0.32; fx += Math.cos(ang) * 0.9; fy += Math.sin(ang) * 0.9;
        }
      }
    }
    lx.globalCompositeOperation = 'destination-in'; lx.drawImage(mc, 0, 0); lx.globalCompositeOperation = 'source-over';
    x.drawImage(lc, 0, 0);
    if (kind === 'lava') {   // 테두리 바깥으로 번지는 열기 그림자 (붉은 기운)
      x.save(); x.globalCompositeOperation = 'lighter';
      for (let gy = 0; gy < GH; gy += 2) for (let gx = 0; gx < GW; gx += 2) { const f = v(gx, gy); if (f > 0.16 && f < RIM) { x.fillStyle = `rgba(120,30,0,${((f - 0.16) * 0.9).toFixed(3)})`; x.fillRect(gx * P, gy * P, P * 2, P * 2); } }
      x.restore();
    }
  }

  const LAVA_ART = true;   // v164 선생님 11/17 반영 (그림 lava_w·lava_r)
  // v164 저승 용암 웅덩이: 이어진 용암 칸(4) 덩어리마다 Gemini 그림 한 장을 덩어리 크기에 맞춰 그림 (네모 칸이 보이지 않게)
  const POOL_ART = { lava: ['lava_w', 'lava_r', '140,40,0'], ice: ['ice_w', 'ice_r', '120,200,255'], poison: ['psn_w', 'psn_r', '60,160,40'] };   // v165 한빙=얼음 웅덩이 · 독늪=독늪 웅덩이
  const poolKind = (map, tex) => (tex === 'r5_water' ? 'ice' : tex === 'r2_water' ? 'poison' : 'lava');
  function lavaArt(x, map, kind) {
    const PA = POOL_ART[kind || 'lava'];
    const { w, h, at } = map, seen = new Uint8Array(w * h);
    for (let y0 = 0; y0 < h; y0++) for (let x0 = 0; x0 < w; x0++) {
      if (seen[y0 * w + x0] || at(x0, y0) !== 4) continue;
      let a = x0, b = x0, c = y0, d = y0; const q = [[x0, y0]]; seen[y0 * w + x0] = 1;
      while (q.length) { const [px, py] = q.pop(); a = Math.min(a, px); b = Math.max(b, px); c = Math.min(c, py); d = Math.max(d, py);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx] || at(nx, ny) !== 4) continue; seen[ny * w + nx] = 1; q.push([nx, ny]); } }
      const bw = b - a + 1, bh = d - c + 1, im = img79(bw / bh >= 1.45 ? PA[0] : PA[1]);
      let X = (a - 0.45) * TS, Y = (c - 0.55) * TS, W = (bw + 0.9) * TS, H = (bh + 1.0) * TS;
      if (H < W * 0.42) { Y -= (W * 0.42 - H) / 2; H = W * 0.42; } if (W < H * 0.85) { X -= (H * 0.85 - W) / 2; W = H * 0.85; }   // 너무 납작하거나 길쭉하게 늘어나지 않게
      x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(X + W / 2, Y + H / 2, Math.min(W, H) * 0.3, X + W / 2, Y + H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, `rgba(${PA[2]},${kind === 'ice' ? 0.16 : 0.25})`); g.addColorStop(1, `rgba(${PA[2]},0)`); x.fillStyle = g; x.fillRect(X - W * 0.3, Y - H * 0.3, W * 1.6, H * 1.6); x.restore();   // 둘레로 번지는 열기
      x.drawImage(im, X, Y, W, H);
      for (let ty = c - 1; ty <= d + 1; ty++) for (let tx = a - 1; tx <= b + 1; tx++) { const v = at(tx, ty); if ((v === 2 || v === 3) && tx > 0 && ty > 0 && tx < w - 1 && ty < h - 1) map.t[ty * w + tx] = 0; }   // 그림 테두리 위의 나무·바위는 치움
    }
  }

  /* v429 맵을 옮길 때 멈칫하던 것: 땅 그림을 아직 못 받았으면 색으로 한 번, 받은 뒤 또 한 번 (두 번) 그렸음
   *  → 지금 맵에 들어온 조금 뒤, 이어진 맵들의 땅 그림을 미리 받아 두어 한 번만 그리게 함 */
  const vilArt = M => (M.kind === 'village' && PAINTV[M.id] && !(M.big && window.GoRPGRealTown && window.GoRPGRealTown.on(M.id)) ? PAINTV[M.id].img.replace('_ground', moodOf(M) ? 'm_ground' : '_ground') : null);
  let nearT = 0;
  function warmNear(map) {
    clearTimeout(nearT); if (!map || !map.gates) return;
    nearT = setTimeout(() => {
      [...new Set(map.gates.map(g => g.to))].slice(0, 6).forEach(id => {
        const M = MAPBY[id]; if (!M || mapCache[id]) return; const m = { M }, tx = texOf(m), rr = realRegion(m);
        tx.concat(rr == null ? [] : REAL.tex(rr), M.hell && LAVA_ART ? POOL_ART[poolKind(m, tx[2])].slice(0, 2) : [], vilArt(M) || [], M.kind === 'village' ? DUNGEON_KEYS : POND_REG.includes(M.region) && !M.hell ? POND_KEYS : []).forEach(n => warm(n));
      });
    }, 1200);
  }
  /* v572 현실감 있는 바닥을 쓰는 사냥터 = 분위기(moodOf)가 있는 보통 사냥터 · 던전과 마을은 예전 방법 · 강가는 모래밭(3)과 풀밭(0) 무늬 */
  const noImg = n => { const e = V79[n]; return !!(e && e.bad); };
  function realRegion(map) {
    const M = map.M; if (!REAL || M.kind !== 'field' || !moodOf(M)) return null; const rv = riverOf(M), r = rv === 'sand' ? 3 : rv === 'hill' ? 0 : M.region;
    return REAL.has('rl_g' + r) ? r : null;
  }
  function paintGround(map) {
    if (map.blk) { map.blk.forEach(([x, y, v]) => map.set(x, y, v)); map.blk = null; }   // v459 땅을 다시 그릴 때는 덤불로 막은 칸을 되돌리고 regionDeco 가 같은 자리에 다시 막음
    const { w, h, R, at } = map, [c, x] = mk(w * TS, h * TS), rnd = seeded('paint-' + map.id), nz = noise2('nz-' + map.id);
    const px = (X, Y, ww, hh, col) => { x.fillStyle = col; x.fillRect(X, Y, ww, hh); }, river = riverOf(map.M);
    const isPath = v => v === 1 || v === 7, G0 = R.ground[0], G1 = R.ground[1], dark = shade(G0, -0.18), light = shade(G0, 0.16);
    map.water = []; map.objs = (map.objs || []).filter(o => o.sign || o.way); map.glows = [];   // v151 고침: 재질 그림을 다 받아 다시 그릴 때 비석·입구 바위(sign)가 사라지던 것
    // v80 Meshy 재질 그림 (땅·길·물 192px 이어 붙는 무늬). 아직 안 불러왔으면 옛 색 무늬로 그리고, 다 불러오면 다시 그림
    const rlR = realRegion(map), RLT = rlR == null ? [] : REAL.tex(rlR);
    const TX = texOf(map), NEED = TX.concat(RLT, river === 'sand' ? ['r0m_ground'] : [], map.rt ? window.GoRPGRealTown.need(map) : map.ext && map.paintV ? [vilArt(map.M)] : [], map.cityWall ? wallImgs(map.cityWall) : [], (map.ponds || []).map(p => p.k), (map.dgs || []).filter(d => !d.fort).map(d => d.k), LAVA_ART && map.M.hell ? POOL_ART[poolKind(map, texOf(map)[2])].slice(0, 2) : []), ok = NEED.every(n => img79(n) || RLT.includes(n) && noImg(n)), RL = ok && RLT.length && RLT.every(n => img79(n)), pat = ok ? (extTex(map, TX) || TX.map(n => img79(n))).map(im => x.createPattern(im, 'repeat')) : null;
    if (!ok && !map.texWait) {   // v82 고침: 이미 받은 그림은 기다릴 수에서 빼야 함 (전에는 하나라도 먼저 받아져 있으면 영영 다시 안 그렸음)
      map.texWait = true; const need = NEED.filter(n => !img79(n) && !(RLT.includes(n) && noImg(n))); let left = need.length;
      const done = () => { if (--left > 0) return; map.texWait = false; if (mapCache[map.id] === map) { map.ground = paintGround(map); if (map.M.jj && D.JJ) jjProps(map); else if (!map.paintV || map.ext) regionDeco(map); window.GoRPGShops.art(map); if (map.reArt) map.reArt(); } };   // v224 다시 그리면 진주성 소품도 다시
      done.bad = 1; const d2 = () => done(); need.forEach(n => img79(n, RLT.includes(n) ? done : d2));
    }
    const RT = !!map.rt; if (RT) { window.GoRPGRealTown.ground(map, x, { mk, img79, seeded, noise2 }); if (map.cityWall && map.cityWall.inner) paintCityWall(map, x, 'g'); }   // v574
    if (ok && !RL && !RT) {   // 1) 땅 = 재질 무늬 + 큰 얼룩(밝게·어둡게)으로 단조로움 깨기
      x.fillStyle = pat[0]; x.fillRect(0, 0, w * TS, h * TS);
      if (river === 'sand') {   // v474 강가 모래밭 위에 풀밭이 군데군데 (칸마다 진하기를 정해 부드럽게 늘림)
        const [gc, gx2] = mk(w, h), [gb, bx] = mk(w * TS, h * TS);
        for (let gy = 0; gy < h; gy++) for (let gx = 0; gx < w; gx++) { const n = nz(gx * 2 + 400, gy * 2 + 400, 9); gx2.fillStyle = `rgba(0,0,0,${clamp((n - 0.46) * 7, 0, 0.92).toFixed(2)})`; gx2.fillRect(gx, gy, 1, 1); }
        bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = 'high'; bx.drawImage(gc, 0, 0, w * TS, h * TS); bx.globalCompositeOperation = 'source-in'; bx.fillStyle = bx.createPattern(img79('r0m_ground'), 'repeat'); bx.fillRect(0, 0, w * TS, h * TS);
        x.drawImage(gb, 0, 0);
      }
      const [nc, nx] = mk(w, h);   // 칸 하나 = 1점짜리 얼룩 지도를 부드럽게 크게 늘려 덮음 (네모 자국 없게)
      for (let gy = 0; gy < h; gy++) for (let gx = 0; gx < w; gx++) { const n = nz(gx * 2, gy * 2, 5); nx.fillStyle = n < 0.5 ? `rgba(0,0,0,${((0.5 - n) * 0.34).toFixed(3)})` : `rgba(255,255,255,${((n - 0.5) * 0.2).toFixed(3)})`; nx.fillRect(gx, gy, 1, 1); }
      x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(nc, 0, 0, w * TS, h * TS); x.restore();
    }
    // 1) 땅: 큰 얼룩 무늬(잡음) + 8px 조각 무늬
    if (!ok && !RT) for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const gx = tx * 4 + i, gy = ty * 4 + j, n = nz(gx, gy, 6) * 0.7 + rnd() * 0.3;
        px(tx * TS + i * 8, ty * TS + j * 8, 8, 8, n < 0.35 ? shade(G1, -0.06) : n < 0.62 ? G1 : n < 0.85 ? G0 : light);
      }
    }
    // 2) 길: 가장자리 울퉁불퉁 + 테두리 그림자 + 자갈
    const P0 = R.path, Pd = shade(P0, -0.14), Pl = shade(P0, 0.12);
    const smoothP = ok && !map.roads && map.M.kind !== 'village';
    if (RL) REAL.path(x, map, { mk, TS, nz, G: img79(RLT[0]), D: img79(RLT[1]), region: rlR });   // v572 땅과 길을 풀 높이에 따라 섞어 그림 (realmap.js)
    else if (smoothP) smoothPath(x, map, pat, nz, !!map.M.hell);
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const v = at(tx, ty); if (RL || RT || !isPath(v)) continue;
      if (map.roads && v === 1) continue;   // v109 마을 길은 아래 drawRoads 에서 곡선으로
      if (smoothP) continue;   // v234 사냥터 길 = 한 덩어리 부드러운 모양 (아래 smoothPath)
      const X = tx * TS, Y = ty * TS;
      if (ok) { px(X, Y, TS, TS, pat[1]); if (map.M.hell) px(X, Y, TS, TS, 'rgba(0,0,0,.28)'); }
      else for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const n = nz(tx * 4 + i + 99, ty * 4 + j, 5); px(X + i * 8, Y + j * 8, 8, 8, n < 0.4 ? Pd : n < 0.8 ? P0 : Pl); }
      const nb = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b2]) => isPath(at(tx + a, ty + b2)) || tx + a < 0 || tx + a >= w);
      if (ok) {   // 재질: 길 가장자리를 땅 무늬로 들쭉날쭉 + 옅은 그림자
        const E = pat[0], sd = 'rgba(0,0,0,.16)';
        if (!nb[0]) { for (let i = 0; i < 32; i += 4) { const d = Math.floor(rnd() * 3) * 2; if (d) px(X + i, Y, 4, d, E); } px(X, Y + 4, 32, 2, sd); }
        if (!nb[2]) { for (let i = 0; i < 32; i += 4) { const d = Math.floor(rnd() * 3) * 2; if (d) px(X + i, Y + 32 - d, 4, d, E); } px(X, Y + 26, 32, 2, sd); }
        if (!nb[3]) { for (let i = 0; i < 32; i += 4) { const d = Math.floor(rnd() * 3) * 2; if (d) px(X, Y + i, d, 4, E); } px(X + 4, Y, 2, 32, sd); }
        if (!nb[1]) { for (let i = 0; i < 32; i += 4) { const d = Math.floor(rnd() * 3) * 2; if (d) px(X + 32 - d, Y + i, d, 4, E); } px(X + 26, Y, 2, 32, sd); }
        continue;
      }
      // 이웃이 길이 아니면 그쪽 가장자리를 들쭉날쭉하게 + 어두운 선
      if (!nb[0]) { for (let i = 0; i < 32; i += 4) { const d = Math.floor(rnd() * 3) * 2; px(X + i, Y, 4, d, G1); } px(X, Y + 4, 32, 2, shade(P0, -0.22)); }
      if (!nb[2]) { for (let i = 0; i < 32; i += 4) { const d = Math.floor(rnd() * 3) * 2; px(X + i, Y + 32 - d, 4, d, G1); } px(X, Y + 26, 32, 2, shade(P0, -0.22)); }
      if (!nb[3]) { for (let i = 0; i < 32; i += 4) { const d = Math.floor(rnd() * 3) * 2; px(X, Y + i, d, 4, G1); } px(X + 4, Y, 2, 32, shade(P0, -0.22)); }
      if (!nb[1]) { for (let i = 0; i < 32; i += 4) { const d = Math.floor(rnd() * 3) * 2; px(X + 32 - d, Y + i, d, 4, G1); } px(X + 26, Y, 2, 32, shade(P0, -0.22)); }
      for (let k = 0; k < 3; k++) if (rnd() < 0.5) { const a = 6 + Math.floor(rnd() * 20), b2 = 6 + Math.floor(rnd() * 20); px(X + a, Y + b2, 4, 3, shade(P0, -0.3)); px(X + a, Y + b2, 2, 1, Pl); }
    }
    const va = map.paintV && vilArt(map.M);   // v429 마을 그림을 이미 받았으면 그 밑에 가려질 길은 안 그림
    if (!RL && !RT && map.roads && (map.ext || !(va && img79(va)))) drawRoads(x, map, ok ? pat : null, rnd, nz);
    // 3) 물: 깊이에 따라 진하게 · 물가 모래 테두리 · 위쪽 물보라
    const W0 = R.water, soft = map.M.kind !== 'village';   /* v234 선생님 11/29: 모든 사냥터 웅덩이(물·얼음·용암·보라 늪)를 부드러운 모양으로 */   // v152 사신의 땅 길 연못도 부드럽게   // v135 저승 용암·얼음·독늪 = 부드러운 웅덩이 (네모 칸 대신)
    const PK = poolKind(map, TX[2]); if (LAVA_ART && soft && map.M.hell && img79(POOL_ART[PK][0]) && img79(POOL_ART[PK][1])) lavaArt(x, map, PK); else if (soft) softPool(x, map, ok ? pat[2] : null, nz, TX[2]);   // v164 저승 용암 = Gemini 용암 웅덩이 그림
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      if (at(tx, ty) !== 4 || map.pk && map.pk[ty * w + tx] === 9) continue;
      if (soft) { map.water.push([tx, ty]); continue; }
      let deep = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (at(tx + i, ty + j) === 4) deep++;
      const X = tx * TS, Y = ty * TS;
      if (ok) { px(X, Y, TS, TS, pat[2]); px(X, Y, TS, TS, `rgba(0,0,0,${(Math.min(1, deep / 25) * 0.3).toFixed(2)})`); }
      else px(X, Y, TS, TS, mixC(shade(W0, 0.15), shade(W0, -0.25), Math.min(1, deep / 25)));
      map.water.push([tx, ty]);
      const up = at(tx, ty - 1) !== 4, dn = at(tx, ty + 1) !== 4, lf = at(tx - 1, ty) !== 4, rt = at(tx + 1, ty) !== 4, sand = shade(R.path, 0.05);
      if (up) { px(X, Y, TS, 6, sand); px(X, Y + 6, TS, 3, shade(W0, 0.55)); }
      if (dn) { px(X, Y + 26, TS, 6, shade(W0, -0.35)); px(X, Y + 30, TS, 2, sand); }
      if (lf) { px(X, Y, 4, TS, sand); px(X + 4, Y, 2, TS, shade(W0, 0.45)); }
      if (rt) { px(X + 28, Y, 4, TS, sand); px(X + 26, Y, 2, TS, shade(W0, 0.45)); }
    }
    // v120 선생님 그림 연못 (물 칸 위에 통째로)
    (map.ponds || []).forEach(p => { const im = img79(p.k); if (im) { x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(im, p.x * TS, p.y * TS); x.restore(); } });
    // 4) 풀·꽃·돌 장식
    const grassy = !/[#](E8|F3|D6|4A|5A)/.test(G0);
    if (!RT) for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const v = at(tx, ty), X = tx * TS, Y = ty * TS;
      if (v === 0) {
        for (let k = 0; k < 3; k++) if (rnd() < (ok ? 0.22 : 0.55)) {   // 풀잎 (V 모양) · 재질이 있으면 조금만
          const a = 2 + Math.floor(rnd() * 26), b2 = 4 + Math.floor(rnd() * 24), col = rnd() < 0.5 ? dark : light;
          if (grassy) { px(X + a, Y + b2, 2, 4, col); px(X + a - 2, Y + b2 + 1, 2, 3, col); px(X + a + 2, Y + b2 + 1, 2, 3, col); }
          else { px(X + a, Y + b2, 3, 2, col); }
        }
      }
      if (v === 5) {   // 꽃 (꽃잎 4장 + 가운데)
        for (let k = 0; k < 3; k++) if (rnd() < 0.75) {
          const a = 4 + Math.floor(rnd() * 22), b2 = 4 + Math.floor(rnd() * 20), col = pick(R.deco);
          px(X + a + 2, Y + b2 + 6, 2, 5, shade(G0, -0.35)); px(X + a, Y + b2 + 2, 6, 2, col); px(X + a + 2, Y + b2, 2, 6, col); px(X + a + 2, Y + b2 + 2, 2, 2, '#FFE45C'); px(X + a + 4, Y + b2 + 9, 3, 2, shade(G0, -0.25));
        }
      }
    }
    if (map.sea) { window.GoRPGHarbor.paint(map, x, { TS, mk, shade, seeded, noise2 }); window.GoRPGHarbor.objs(map); }   // 항구
    // 5) 나무·바위 → 그림 조각 + 땅 그림자
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const v = at(tx, ty); if (v !== 2 && v !== 3) continue;
      if (map.ext && map.paintV && inArt(map, tx, ty)) continue;   // 그림 속 나무
      if (map.M.def && map.M.def.art) continue;   // v152 그림 지도(사방신·회합·전당) = 테두리는 막혀 있되 나무·바위는 안 그림
      const kind = v === 2 ? R.block : R.block2, vr = Math.floor(rnd() * 3), spr = blockSprite(kind, vr, R);
      x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.ellipse(tx * TS + 16, ty * TS + 28, 15, 6, 0, 0, Math.PI * 2); x.fill();
      map.objs.push({ img: spr, x: tx * TS - 16, y: ty * TS - 40, sy: (ty + 1) * TS - 2, kind, tx, ty, alt: 'obj_r' + (river ? 0 : map.M.region) + '_' + (v === 2 ? 1 : 2), alt2: map.M.hell ? null : map.ext && LOOK[map.id] != null ? envPick(LOOK[map.id], v, tx, ty) || (v === 2 ? 'env_tB' : 'env_rA') : envPick(river ? 'river_' + river : map.M.region, v, tx, ty) });
      if (kind === 'crystal') map.glows.push({ x: tx * TS + 16, y: ty * TS + 6, r: 70, col: '#B08AFF' });
      if (kind === 'lavarock') map.glows.push({ x: tx * TS + 16, y: ty * TS + 18, r: 40, col: '#FF6A3D' });
    }
    if (R.water === '#FF5A2A' && TX[2] === 'r8_water') map.water.forEach(([tx, ty]) => { if ((tx + ty) % 3 === 0) map.glows.push({ x: tx * TS + 16, y: ty * TS + 16, r: 60, col: '#FF6A3D' }); });   // 용암 빛
    // 6) 건물 · 분수
    map.buildings.forEach(b => {
      const spr = buildingSprite(b, R);
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(b.x * TS - 6, (b.y + b.h) * TS - 10, b.w * TS + 12, 12);
      map.objs.push({ img: spr.c, x: b.x * TS - spr.ox, y: b.y * TS - spr.oy, sy: (b.y + b.h) * TS - 1, b });
      map.glows.push({ x: (b.door.x + 0.5) * TS, y: (b.y + b.h - 1) * TS, r: 70, col: '#FFD27A' });
    });
    if (map.forge) {   // v60 대장간
      const f = map.forge, spr = forgeSprite(R);
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(f.x * TS - 4, (f.y + f.h) * TS - 10, f.w * TS + 8, 12);
      map.objs.push({ img: spr, x: f.x * TS + (f.w * TS - spr.width) / 2, y: (f.y + f.h) * TS - spr.height + 4, sy: (f.y + f.h) * TS - 1, forge: f });
      map.glows.push({ x: (f.x + 0.7) * TS, y: (f.y + 1.2) * TS, r: 80, col: '#FF8A3D' });
    }
    if (map.station) {   // v85 역참 (그림은 game.js drawObj 에서)
      const st = map.station;
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(st.x * TS - 4, (st.y + st.h) * TS - 10, st.w * TS + 8, 12);
      map.objs.push({ station: st, img: { width: st.w * TS, height: 120 }, x: st.x * TS, y: (st.y + st.h) * TS - 120, sy: (st.y + st.h) * TS - 1 });
    }
    if (map.jjGate) { const g = map.jjGate; map.objs.push({ jjGate: true, img: { width: 340, height: 160 }, x: g.x - 170, y: 2, sy: 2.2 * TS }); }   // v229 성문 그림 새로 (정면 · 지도 맨 위에 딱 맞게: 위 끝 y=2 · 아래 끝 y≈166)
    if (map.ysSign) { const sg = map.ysSign; map.objs.push({ ysSign: true, img: { width: 152, height: 92 }, x: sg.x - 76, y: sg.y - 90, sy: sg.y }); map.glows.push({ x: sg.x, y: sg.y - 70, r: 110, col: '#FFD8A0' }); }   // v174 그림은 game.js drawObj
    (map.props || []).forEach(p0 => { let p = map.ext && !p0.rt ? window.GoRPGVGround.prop(p0, map.M.region === 5)   : p0; if (map.rt && map.rt.C.snow && REAL && REAL.IMG.has(p.n + 's')) p = Object.assign({}, p, { n: p.n + 's' });   // 큰 도시의 새 동네는 새 소품 그림으로 (vground.js SWAP) · v80 진영 소품 (Meshy) — 그림 폭 pw 에 맞춰 칸 아래 가운데에 세움
      const cx0 = (p.x + p.fw / 2) * TS, by = (p.y + p.fh) * TS + 2;
      x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.ellipse(cx0, by - 6, p.pw * 0.42, 9, 0, 0, Math.PI * 2); x.fill();
      map.objs.push({ p79: p.n, pw: p.pw, cx: cx0, by, img: { width: p.pw, height: p.pw * 1.4 }, x: cx0 - p.pw / 2, y: by - p.pw * 1.4, sy: by - 3, label: p.label, flip: p.flip, fire: p.fire, smoke: p.smoke, dr: p.dr });   // v186 집 그림이 높아 1.2→1.4
      if (p.fire) map.glows.push({ x: cx0, y: by - p.pw * 0.55, r: 120, col: '#FF8A2A' });   // v186 불타는 집: 어두운 지역에서 둘레가 밝게
    });
    const FX = map.fx, FY = map.fy;   // v158 분수 자리 (넓은 마을)
    if (FX != null && map.at(FX, FY) === 8 && (map.M.small || map.rt)) {   // 작은 마을은 분수 대신 우물
      for (let yy = FY; yy <= FY + 1; yy++) for (let xx = FX; xx <= FX + 1; xx++) set8(map, xx, yy);
      const by = (FY + 2) * TS; map.objs.push({ p79: 'dc_well', pw: 92, cx: (FX + 1) * TS, by, img: { width: 92, height: 100 }, x: (FX + 1) * TS - 46, y: by - 100, sy: by - 2 }); map.fountain = { x: FX * TS + 32, y: FY * TS - 8 };
    } else if (FX != null && map.at(FX, FY) === 8) {
      x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(FX * TS + 32, (FY + 2) * TS - 2, 34, 10, 0, 0, Math.PI * 2); x.fill();
      for (let yy = FY - 1; yy <= FY + 1; yy++) for (let xx = FX - 1; xx <= FX + 2; xx++) set8(map, xx, yy);   // v86 새 분수 그림(돌 거북 · 연꽃 · 석등)은 6×4 칸 크기 → 가운데 4×3 칸을 막음
      map.objs.push({ img: fountainSprite(R), x: FX * TS - 8, y: FY * TS - 40, sy: (FY + 2) * TS - 1, fountain: true });
      map.fountain = { x: FX * TS + 32, y: FY * TS - 8 };
    }
    // 7) 출구: 빛나는 길
    // v164 네모 빛 띠 → 가장자리에서 둥글게 번지는 부드러운 빛 (선생님: 딱딱한 부분 다듬기)
    const glowAt = (cx, cy, rx, ry) => { x.save(); x.translate(cx, cy); x.scale(rx / ry, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, ry); g.addColorStop(0, 'rgba(255,250,215,0.30)'); g.addColorStop(0.45, 'rgba(255,245,200,0.14)'); g.addColorStop(1, 'rgba(255,245,200,0)'); x.fillStyle = g; x.fillRect(-ry, -ry, ry * 2, ry * 2); x.restore(); };
    const exitGlow = (X0, dir) => glowAt(X0, (map.mid + 1) * TS, 150, 4.2 * TS);
    if (map.gates) map.gates.forEach(g => {   // v134 출구마다 빛나는 길 (위·아래·옆 · 메이커 지도 연결 포함)
      const A = g.a0 * TS, B = (g.a1 + 1 - g.a0) * TS, R = Math.max(B * 0.7, 2.5 * TS);
      if (g.side === 'l') glowAt(0, A + B / 2, 150, R); else if (g.side === 'r') glowAt(w * TS, A + B / 2, 150, R); else if (g.side === 'u') { x.save(); x.translate(A + B / 2, 0); x.rotate(Math.PI / 2); glowAt(0, 0, 150, R); x.restore(); } else { x.save(); x.translate(A + B / 2, h * TS); x.rotate(Math.PI / 2); glowAt(0, 0, 150, R); x.restore(); }
    });
    else { if (map.exitL) exitGlow(0, -1); if (map.exitR) exitGlow(w * TS, 1); }
    (map.dgs || []).forEach(d => { const DG = DUNGEON[d.k]; if (!DG || !DG.n) return; const pw = DG.n, cx = d.x * TS + DG.w / 2 + (DG.dx || 0), by = d.y * TS + DG.h; map.objs.push({ p79: 'n_' + d.k, pw, cx, by, img: { width: pw, height: DG.h * 1.2 }, x: cx - pw / 2, y: by - DG.h * 1.2, sy: by - 4, label: d.label, cw: d.fort ? 1 : 0, dgo: d.fort ? d.glow : null }); });   // v134 던전 입구 · 새 그림은 늦게 받아도 그릴 때 나옴
    if (map.cityWall) paintCityWall(map, x, map.cityWall.inner ? 'o' : '');
    map.objs.sort((a, b2) => a.sy - b2.sy);
    map.mini = paintMini(map);
    return c;
  }
  // 작은 지도 (1칸 = 1점)
  function paintMini(map) {
    const { w, h, R, at } = map, [c, x] = mk(w, h), col = { 0: R.ground[0], 1: R.path, 2: shade(R.ground[0], -0.45), 3: shade(R.ground[0], -0.35), 4: R.water, 5: R.ground[0], 6: '#B8A080', 7: '#FFD27A', 8: '#9AD8F5', 9: '#FF8A3D', 10: '#B8A080', 11: '#9AE6FF' };
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { x.fillStyle = col[at(i, y)] || R.ground[0]; x.fillRect(i, y, 1, 1); }
    return c;
  }

  /* ---------- v110 사냥터·마을 나무·바위 여러 가지 (선생님 그림 img/v79/env_t?·env_r?) ----------
   *  지역마다 고를 수 있는 그림 목록 · 'old' = 예전 지역 그림(obj_rN_1·2) 그대로 · 칸마다 정해진 무작위(같은 칸은 늘 같은 그림)
   *  t = 칸 값 2(R.block) 자리 · r = 칸 값 3(R.block2) 자리 */
  const ENV_POOL = [
    { t: ['old', 'old', 'env_tA', 'env_tA', 'env_tB', 'env_tI', 'env_tH', 'env_tF', 'env_tF'], r: ['old', 'env_rA', 'env_rB', 'env_rC', 'env_rD'] },          // 0 솔뫼
    { t: ['old', 'env_tE', 'env_tC', 'env_tB', 'env_tJ'], r: ['old', 'env_rA', 'env_rB', 'env_rG', 'env_rE'] },                     // 1 대숲
    { t: ['old', 'env_tG', 'env_tF', 'env_tF', 'env_tJ', 'env_tH'], r: ['old', 'env_rB', 'env_rG', 'env_rD'] },                               // 2 갈대늪
    { t: ['old', 'env_tC', 'env_tG'], r: ['old', 'env_rC', 'env_rD', 'env_rH'] },                                                   // 3 모래톱 포구
    { t: ['old', 'env_tC', 'env_tE', 'env_tD', 'env_tB'], r: ['old', 'env_rC', 'env_rE', 'env_rH', 'env_rJ', 'env_rD'] },          // 4 돌산성
    { t: ['old', 'old', 'env_tG'], r: ['old', 'env_rH', 'env_rA'] },                                                                       // 5 눈고개 (눈 나무·얼음은 예전 그림 위주)
    { t: ['old', 'env_rI'], r: ['old', 'env_rI', 'env_rH', 'env_rC'] },                                                             // 6 용굴 (수정 + 광물 바위)
    { t: ['old', 'env_tD', 'env_tA', 'env_tF', 'env_tI'], r: ['old', 'env_rJ', 'env_rA', 'env_rB'] },                              // 7 구름절
    { t: ['old', 'env_rI', 'env_rC'], r: ['old', 'env_tG'] }                                                                        // 8 도원수 진영 (용암 바위 · 마른 나무)
  ];
  const RIVER_POOL = {   // v474 남한강 강가
    river_sand: { t: ['old', 'env_tF', 'env_tF', 'env_tF', 'env_tB', 'env_tI'], r: ['old', 'env_rA', 'env_rD', 'env_rD', 'env_rH'] },
    river_hill: { t: ['env_tC', 'env_tC', 'env_tE', 'env_tB', 'env_tD'], r: ['old', 'env_rH', 'env_rE', 'env_rB', 'env_rD'] }
  };
  function envPick(region, v, tx, ty) {
    const P = ENV_POOL[region] || RIVER_POOL[region]; if (!P) return null;
    const L = v === 2 ? P.t : P.r; let h = (tx * 73856093) ^ (ty * 19349663) ^ ((region | 0) * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    const n = L[(h >>> 0) % L.length]; if (n === 'old') return null;
    img79(n); return n;   // 미리 받기 시작 (받기 전에는 예전 그림)
  }

  /* ---------- 나무·바위 그림 조각 (64 × 80, 칸 왼쪽 위 = (16, 40)) ---------- */
  const blockC = {};
  function blockSprite(kind, vr, R) {
    const key = kind + vr; if (blockC[key]) return blockC[key];
    const [c, x] = mk(64, 80), rnd = seeded('blk-' + key);
    drawBlock(x, 16, 40, kind, rnd, vr);
    return (blockC[key] = c);
  }
  function drawBlock(x, X, Y, kind, rnd, vr) {
    const p = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(X + a, Y + b, ww, hh); };
    const K = '#1D2340';
    if (kind === 'tree' || kind === 'blossom') {
      const base = kind === 'tree' ? ['#3E9E45', '#46A84A', '#358C3E'][vr] : ['#FF9EC4', '#FFB3D1', '#F58AB8'][vr], lt = shade(base, 0.28), dk = shade(base, -0.22), dk2 = shade(base, -0.38);
      // 줄기·뿌리
      p(11, 12, 10, 22, K); p(12, 12, 8, 21, '#6B4226'); p(12, 12, 3, 21, '#8A5A36'); p(18, 14, 2, 18, '#4E2E1A'); p(8, 30, 16, 3, K); p(9, 30, 4, 2, '#6B4226'); p(19, 30, 4, 2, '#6B4226');
      // 나뭇잎 덩어리 3개 (뒤 → 앞)
      const blob = (cx, cy, r, col, hl) => {
        x.fillStyle = K; x.beginPath(); for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2, rr = r + 1.5 + (a % 2 ? 1 : 0); x.lineTo(X + cx + Math.cos(t) * rr, Y + cy + Math.sin(t) * rr * 0.92); } x.fill();
        x.fillStyle = col; x.beginPath(); for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2, rr = r + (a % 2 ? 1 : 0); x.lineTo(X + cx + Math.cos(t) * rr, Y + cy + Math.sin(t) * rr * 0.92); } x.fill();
        x.fillStyle = dk; x.beginPath(); x.ellipse(X + cx + 2, Y + cy + r * 0.45, r * 0.85, r * 0.45, 0, 0, Math.PI); x.fill();
        if (hl) { x.fillStyle = lt; x.beginPath(); x.ellipse(X + cx - r * 0.3, Y + cy - r * 0.35, r * 0.45, r * 0.3, -0.4, 0, Math.PI * 2); x.fill(); }
      };
      blob(6, 4, 11, dk, false); blob(27, 2, 11, dk, false); blob(16, -8, 15, base, true); blob(5, 6, 9, base, true); blob(27, 5, 9, base, true);
      for (let i = 0; i < 26; i++) { const a = Math.floor(rnd() * 34) - 3, b = Math.floor(rnd() * 26) - 20; p(a, b, 2, 2, rnd() < 0.5 ? lt : dk2); }
      if (kind === 'blossom') for (let i = 0; i < 10; i++) p(Math.floor(rnd() * 30), Math.floor(rnd() * 22) - 18, 2, 2, '#FFFFFF');
      if (kind === 'tree' && vr === 1) [[6, -4], [24, -10], [14, 6]].forEach(([a, b]) => { p(a, b, 4, 4, K); p(a + 1, b + 1, 2, 2, '#FF5A5F'); });   // 사과
    } else if (kind === 'pine' || kind === 'snowpine') {
      const leaf = kind === 'pine' ? ['#2E7A3A', '#2A7036', '#357F40'][vr] : '#3E7A5A', lt = shade(leaf, 0.25), dk = shade(leaf, -0.25);
      p(13, 18, 6, 16, K); p(14, 18, 4, 15, '#6B4226'); p(14, 18, 1, 15, '#8A5A36');
      for (let i = 0; i < 5; i++) {
        const ww = 10 + i * 6, yy = -24 + i * 9;
        x.fillStyle = K; x.beginPath(); x.moveTo(X + 16, Y + yy - 3); x.lineTo(X + 16 + ww / 2 + 2, Y + yy + 11); x.lineTo(X + 16 - ww / 2 - 2, Y + yy + 11); x.fill();
        x.fillStyle = leaf; x.beginPath(); x.moveTo(X + 16, Y + yy - 1); x.lineTo(X + 16 + ww / 2, Y + yy + 10); x.lineTo(X + 16 - ww / 2, Y + yy + 10); x.fill();
        x.fillStyle = lt; x.beginPath(); x.moveTo(X + 16, Y + yy); x.lineTo(X + 16 - ww / 2 + 2, Y + yy + 9); x.lineTo(X + 14, Y + yy + 9); x.fill();
        p(16 - ww / 2, yy + 9, ww, 1, dk);
        if (kind === 'snowpine') { p(16 - ww / 2 + 1, yy + 7, ww - 2, 2, '#FFFFFF'); p(14, yy, 4, 2, '#FFFFFF'); }
      }
    } else if (kind === 'cactus') {
      const g = '#4E9E3A', lt = '#7FC86A', dk = '#2E7A2A';
      const arm = (a, b, ww, hh) => { p(a - 1, b - 1, ww + 2, hh + 2, K); p(a, b, ww, hh, g); p(a + 1, b, 2, hh, lt); p(a + ww - 2, b, 1, hh, dk); };
      arm(12, -6, 9, 38); arm(3, 4, 6, 14); arm(5, 14, 9, 5); arm(23, 0, 6, 16); arm(19, 12, 6, 5);
      for (let i = 0; i < 8; i++) p(12 + Math.floor(rnd() * 9), -4 + Math.floor(rnd() * 34), 1, 1, '#FFF3B0');
      if (vr === 2) { p(14, -9, 5, 4, K); p(15, -8, 3, 2, '#FF7EB6'); }
    } else if (kind === 'crystal') {
      [[2, 8, 8, 24, '#A880F0'], [11, -12, 10, 44, '#C8A8FF'], [22, 2, 8, 30, '#7FE0F0'], [7, 20, 6, 12, '#FF9AE0']].forEach(([a, b, ww, hh, col]) => {
        x.fillStyle = K; x.beginPath(); x.moveTo(X + a - 1, Y + b + hh + 1); x.lineTo(X + a - 1, Y + b + 3); x.lineTo(X + a + ww / 2, Y + b - 4); x.lineTo(X + a + ww + 1, Y + b + 3); x.lineTo(X + a + ww + 1, Y + b + hh + 1); x.fill();
        x.fillStyle = col; x.beginPath(); x.moveTo(X + a, Y + b + hh); x.lineTo(X + a, Y + b + 3); x.lineTo(X + a + ww / 2, Y + b - 2); x.lineTo(X + a + ww, Y + b + 3); x.lineTo(X + a + ww, Y + b + hh); x.fill();
        p(a + 1, b + 3, 2, hh - 5, shade(col, 0.55)); p(a + ww / 2, b, ww / 2, hh, shade(col, -0.18)); p(a + 1, b + 2, 1, 3, '#FFFFFF');
      });
    } else if (kind === 'deadtree') {
      const t = '#5A4A40', lt = '#7A6A5A';
      p(12, -4, 8, 38, K); p(13, -3, 6, 36, t); p(13, -3, 2, 36, lt);
      p(2, 2, 12, 4, K); p(3, 3, 10, 2, t); p(2, -8, 4, 12, K); p(3, -7, 2, 10, t); p(18, 6, 12, 4, K); p(19, 7, 10, 2, t); p(26, -4, 4, 12, K); p(27, -3, 2, 10, t); p(10, -12, 4, 10, K); p(11, -11, 2, 8, t);
      p(8, 30, 16, 3, K); if (vr === 1) { p(20, 12, 6, 4, '#8AB85A'); p(6, 4, 5, 3, '#8AB85A'); }
    } else {
      const col = kind === 'ice' ? '#A8DCF5' : kind === 'sandrock' ? '#C99A5A' : kind === 'lavarock' ? '#3A2A2A' : kind === 'mossrock' ? '#7A8A6A' : kind === 'cloudrock' ? '#F3F6FF' : ['#8A8FA8', '#9096AE', '#7E849C'][vr];
      const lt = shade(col, 0.32), dk = shade(col, -0.28);
      // 둥근 바위 (윗면 밝게 · 아랫면 어둡게 · 금)
      x.fillStyle = K; x.beginPath(); x.moveTo(X + 1, Y + 31); x.lineTo(X + 3, Y + 12); x.lineTo(X + 10, Y + 4); x.lineTo(X + 22, Y + 3); x.lineTo(X + 30, Y + 11); x.lineTo(X + 32, Y + 31); x.fill();
      x.fillStyle = col; x.beginPath(); x.moveTo(X + 3, Y + 30); x.lineTo(X + 5, Y + 13); x.lineTo(X + 11, Y + 6); x.lineTo(X + 21, Y + 5); x.lineTo(X + 28, Y + 12); x.lineTo(X + 30, Y + 30); x.fill();
      x.fillStyle = lt; x.beginPath(); x.moveTo(X + 6, Y + 14); x.lineTo(X + 11, Y + 7); x.lineTo(X + 21, Y + 6); x.lineTo(X + 24, Y + 11); x.lineTo(X + 12, Y + 13); x.fill();
      p(3, 23, 27, 7, dk); p(17, 14, 2, 8, dk); p(18, 21, 5, 2, dk);
      if (kind === 'lavarock') { p(18, 16, 6, 2, '#FF6A3D'); p(10, 22, 4, 2, '#FFB13D'); p(22, 24, 3, 2, '#FFE45C'); }
      if (kind === 'ice') { p(9, 9, 3, 12, '#FFFFFF'); p(22, 12, 2, 6, '#FFFFFF'); }
      if (kind === 'mossrock') { p(5, 6, 20, 5, '#8AB85A'); p(9, 11, 8, 3, '#6E9A44'); p(22, 8, 6, 3, '#8AB85A'); }
      if (kind === 'cloudrock') { p(0, 16, 6, 12, K); p(1, 17, 5, 10, col); p(26, 14, 7, 14, K); p(27, 15, 5, 12, col); p(4, 26, 26, 4, '#D8E4F8'); }
      if (kind === 'sandrock') { p(6, 20, 22, 2, shade(col, -0.15)); p(8, 25, 18, 1, shade(col, -0.15)); }
    }
  }
  /* ---------- 건물 그림 조각 ---------- */
  const bldC = {};
  /* v60 대장간 도트 그림 (Meshy 그림 img/bld_forge.png 이 있으면 game.js 가 그것을 씀)
   *  왼쪽 돌 화덕(불 · 굴뚝) · 나무 차양 · 오른쪽 모루 · 물통 · 걸린 망치 */
  const forgeC = {};
  function forgeSprite(R) {
    const key = R.name; if (forgeC[key]) return forgeC[key];
    const W2 = 128, H2 = 118, [c, x] = mk(W2, H2), K = '#1D2340', p = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    const st = '#8A8FA8', sl = '#AEB4CC', sd = '#5E6380', wood = '#9A6A3E', wl = '#C08A52', wd = '#6A4424';
    // 굴뚝
    p(14, 4, 22, 46, K); p(16, 6, 18, 44, st); p(16, 6, 5, 44, sl); p(30, 6, 4, 44, sd); for (let yy = 12; yy < 48; yy += 9) p(16, yy, 18, 2, sd);
    p(12, 2, 26, 6, K); p(14, 3, 22, 3, sl);
    // 차양 (나무 기둥 + 천막)
    p(8, 40, 4, 74, K); p(9, 41, 2, 72, wd); p(116, 40, 4, 74, K); p(117, 41, 2, 72, wd);
    p(2, 30, 124, 16, K);
    for (let i = 0; i < 8; i++) p(4 + i * 15, 32, 15, 12, i % 2 ? '#D2343A' : '#FFE8C8');
    for (let i = 0; i < 8; i++) { p(4 + i * 15, 44, 15, 4, K); p(5 + i * 15, 44, 13, 3, i % 2 ? '#A0202A' : '#E8CFA8'); }
    // 화덕 (돌 · 불 입구)
    p(4, 62, 62, 52, K); p(6, 64, 58, 48, st);
    for (let yy = 66; yy < 110; yy += 10) for (let xx = 6 + ((yy / 10) % 2) * 8; xx < 62; xx += 16) { p(xx, yy, 14, 8, ((xx + yy) % 3) ? st : sl); p(xx, yy + 8, 14, 2, sd); }
    p(18, 80, 34, 26, K); p(20, 82, 30, 24, '#3A1A10');
    p(22, 92, 26, 14, '#FF6A3D'); p(26, 88, 18, 10, '#FF9A3D'); p(30, 86, 10, 8, '#FFD23F'); p(33, 84, 4, 6, '#FFF6C2');
    p(22, 104, 26, 2, '#FFD23F');
    // 모루 (받침 나무통 + 쇠)
    p(76, 92, 26, 22, K); p(78, 94, 22, 20, wood); p(78, 94, 6, 20, wl); p(94, 94, 6, 20, wd); p(78, 100, 22, 2, wd);
    p(70, 78, 40, 16, K); p(72, 80, 36, 6, '#6A7088'); p(72, 80, 36, 2, '#C8CEE8'); p(80, 86, 20, 6, '#4A5068'); p(106, 80, 8, 4, K); p(106, 81, 6, 2, '#6A7088');
    p(88, 74, 6, 4, '#FF9A3D'); p(90, 72, 2, 2, '#FFE45C');   // 달궈진 쇠
    // 망치 (모루 위에 비스듬히)
    p(96, 60, 3, 18, K); p(97, 61, 1, 16, wl); p(91, 56, 14, 8, K); p(92, 57, 12, 6, '#9AA3C7'); p(92, 57, 12, 2, '#E0E6FF');
    // 물통
    p(108, 98, 16, 16, K); p(110, 100, 12, 14, wd); p(110, 100, 12, 3, '#4FA8E8'); p(110, 106, 12, 2, K);
    // 간판 (망치 그림)
    p(46, 48, 34, 14, K); p(48, 50, 30, 10, '#3A2A1A'); p(56, 52, 2, 7, '#FFD23F'); p(52, 51, 10, 3, '#FFD23F'); p(64, 53, 9, 2, '#FFD23F'); p(66, 51, 2, 6, '#FFD23F');
    return (forgeC[key] = c);
  }
  function buildingSprite(b, R) {
    const key = b.type + b.w + b.h + R.name + (b.name || ''); if (bldC[key]) return bldC[key];
    const ox = 40, oy = 90, w = b.w * TS, h = b.h * TS, [c, x] = mk(w + ox * 2, h + oy + 10), K = '#1D2340';
    const p = (a, d, ww, hh, col) => { x.fillStyle = col; x.fillRect(ox + a, oy + d, ww, hh); };
    if (b.type === 'castle') {
      const st = '#9AA0B8', lt = '#B8BED6', dk = '#5A5F78', dk2 = '#454A60';
      // 본관 벽 (벽돌)
      p(-4, 20, w + 8, h - 20, K); p(-2, 22, w + 4, h - 22, st);
      for (let yy = 26; yy < h; yy += 12) for (let xx = ((yy / 12) % 2) * 14; xx < w; xx += 28) { p(xx - 2, yy, 26, 10, ((xx + yy) / 7) % 3 < 1 ? lt : st); p(xx - 2, yy + 10, 26, 2, dk); }
      for (let i = 0; i < b.w + 1; i++) { p(-4 + i * 32, 6, 18, 16, K); p(-2 + i * 32, 8, 14, 14, st); p(-2 + i * 32, 8, 14, 3, lt); }
      // 탑 2개
      [[-26, -40], [w - 30, -40]].forEach(([a, d]) => {
        p(a, d, 56, h + 40 - d, K); p(a + 2, d + 2, 52, h + 36 - d, dk); p(a + 2, d + 2, 10, h + 36 - d, st); p(a + 44, d + 2, 10, h + 36 - d, dk2);
        x.fillStyle = K; x.beginPath(); x.moveTo(ox + a - 6, oy + d + 4); x.lineTo(ox + a + 28, oy + d - 60); x.lineTo(ox + a + 62, oy + d + 4); x.fill();
        x.fillStyle = b.roof; x.beginPath(); x.moveTo(ox + a - 2, oy + d + 2); x.lineTo(ox + a + 28, oy + d - 55); x.lineTo(ox + a + 58, oy + d + 2); x.fill();
        x.fillStyle = shade(b.roof, 0.25); x.beginPath(); x.moveTo(ox + a + 2, oy + d + 2); x.lineTo(ox + a + 28, oy + d - 50); x.lineTo(ox + a + 22, oy + d + 2); x.fill();
        p(a + 26, d - 76, 3, 22, K); p(a + 29, d - 76, 18, 10, '#D2343A'); p(a + 29, d - 72, 18, 2, '#FFD23F');
        p(a + 18, d + 30, 20, 26, K); p(a + 20, d + 32, 16, 22, '#FFE45C'); p(a + 27, d + 32, 2, 22, K);
        p(a + 18, d + 90, 20, 24, K); p(a + 20, d + 92, 16, 20, '#FFE45C');
      });
      // 정문 (아치) + 깃발 장식
      p(w / 2 - 30, h - 62, 60, 62, K); p(w / 2 - 28, h - 60, 56, 60, '#4A3420'); for (let i = 0; i < 6; i++) p(w / 2 - 26 + i * 10, h - 58, 2, 58, '#3A2814'); p(w / 2 - 1, h - 60, 2, 60, K);
      p(w / 2 - 34, h - 70, 68, 8, '#FFD23F'); p(w / 2 - 34, h - 70, 68, 2, '#FFF3B0');
      [w / 2 - 70, w / 2 + 52].forEach(a => { p(a, 30, 18, 46, K); p(a + 2, 32, 14, 40, '#D2343A'); p(a + 2, 32, 14, 4, '#FFD23F'); p(a + 7, 48, 4, 8, '#FFD23F'); });
      x.font = '14px "Jua", "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      p(w / 2 - 54, h - 100, 108, 24, K); p(w / 2 - 52, h - 98, 104, 20, '#3A2A1A'); x.fillStyle = '#FFE45C'; x.fillText(b.name + (b.quest ? ' · 퀘스트' : ''), ox + w / 2, oy + h - 87);
    } else {
      const wall = '#F3E6CC', wl = '#FFF6E0', wd = '#D8C8A8', roof = b.roof, rl = shade(roof, 0.25), rd = shade(roof, -0.28);
      // 벽 (나무판 + 기둥)
      p(-4, 28, w + 8, h - 28, K); p(-2, 30, w + 4, h - 30, wall);
      for (let yy = 38; yy < h; yy += 10) p(-2, yy, w + 4, 2, wd);
      p(-2, 30, 8, h - 30, '#8A5A36'); p(w - 6, 30, 8, h - 30, '#8A5A36'); p(-2, 30, 3, h - 30, '#A87048');
      // 지붕 (기와 줄 + 빛)
      x.fillStyle = K; x.beginPath(); x.moveTo(ox - 16, oy + 40); x.lineTo(ox + 10, oy - 30); x.lineTo(ox + w - 10, oy - 30); x.lineTo(ox + w + 16, oy + 40); x.fill();
      x.fillStyle = roof; x.beginPath(); x.moveTo(ox - 12, oy + 37); x.lineTo(ox + 12, oy - 27); x.lineTo(ox + w - 12, oy - 27); x.lineTo(ox + w + 12, oy + 37); x.fill();
      for (let r2 = 0; r2 < 6; r2++) { const yy = -22 + r2 * 10, inset = 12 - r2 * 4; for (let xx = -8 + inset + (r2 % 2) * 6; xx < w + 8 - inset; xx += 12) { p(xx, yy + 6, 10, 3, rd); p(xx, yy, 10, 2, rl); } }
      p(10, -27, w - 20, 4, rl); p(-12, 34, w + 24, 4, rd);
      // 굴뚝
      p(w - 46, -48, 18, 28, K); p(w - 44, -46, 14, 24, '#B8836A'); p(w - 44, -46, 14, 4, '#D8A48A');
      // 창문 (빛나는 유리 + 꽃 상자)
      [[14, 52], [w - 46, 52]].forEach(([a, d]) => { p(a, d, 32, 26, K); p(a + 2, d + 2, 28, 22, '#FFE9A8'); p(a + 2, d + 2, 28, 6, '#FFF6D0'); p(a + 15, d + 2, 2, 22, K); p(a + 2, d + 12, 28, 2, K); p(a - 2, d + 26, 36, 8, K); p(a, d + 27, 32, 6, '#8A5A36'); [4, 12, 20, 26].forEach((q, i) => p(a + q, d + 24, 4, 4, ['#FF5A5F', '#FFE45C', '#FF7EB6', '#FFFFFF'][i])); });
      // 문 (아치 + 손잡이) · 계단
      const dx = (b.door.x - b.x) * TS; p(dx - 4, h - 50, 40, 50, K); p(dx - 2, h - 48, 36, 48, '#7A4A26'); p(dx, h - 46, 14, 46, '#8A5A36'); p(dx + 18, h - 46, 14, 46, '#8A5A36'); p(dx + 24, h - 24, 4, 4, '#FFD23F'); p(dx - 6, h - 4, 44, 4, '#A8A098');
      // 간판 (그림 + 글자)
      const bw = 112, bx = w / 2 - bw / 2; p(bx - 2, 6, bw + 4, 24, K); p(bx, 8, bw, 20, '#8A5A36'); p(bx + 2, 10, bw - 4, 16, '#FFF2D0'); p(bx + 20, 2, 2, 6, K); p(bx + bw - 22, 2, 2, 6, K);
      const ic = (q, d) => { if (b.type === 'potion') { p(q + 3, d, 6, 3, K); p(q + 1, d + 3, 10, 11, K); p(q + 2, d + 4, 8, 9, '#FF5A5F'); p(q + 3, d + 5, 2, 3, '#FFFFFF'); } else if (b.type === 'school') { p(q, d + 2, 14, 11, K); p(q + 1, d + 3, 5, 9, '#A66BFF'); p(q + 8, d + 3, 5, 9, '#7E4DE0'); p(q + 6, d + 2, 2, 11, '#FFE45C'); } else { p(q, d + 6, 14, 8, K); p(q + 1, d + 7, 12, 6, '#3DDC84'); p(q + 2, d + 1, 10, 6, K); p(q + 3, d + 2, 8, 4, '#D2343A'); } };
      ic(bx + 6, 10);
      x.font = '13px "Jua", "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#3A2414'; x.fillText(b.name, ox + w / 2 + 8, oy + 19);
      // 가게 앞 소품
      if (b.type === 'potion') { p(w + 4, h - 22, 18, 22, K); p(w + 6, h - 20, 14, 18, '#A87048'); p(w + 8, h - 28, 4, 8, '#FF5A5F'); p(w + 13, h - 30, 4, 10, '#4C7DFF'); }
      if (b.type === 'school') { p(-24, h - 40, 6, 40, K); p(-23, h - 40, 4, 40, '#5A5F78'); p(-28, h - 52, 14, 14, K); p(-26, h - 50, 10, 10, '#FFE45C'); }
      if (b.type === 'chief') { p(w + 2, h - 18, 30, 18, K); p(w + 4, h - 16, 26, 14, '#8A5A36'); p(w + 6, h - 14, 22, 2, '#A87048'); }
    }
    return (bldC[key] = { c, ox, oy });
  }
  function set8(map, x, y) { map.t[y * map.w + x] = 8; }
  function fountainSprite(R) {
    if (bldC.fountain) return bldC.fountain;
    const [c, x] = mk(80, 100), p = (a, d, ww, hh, col) => { x.fillStyle = col; x.fillRect(8 + a, 40 + d, ww, hh); };
    p(0, 14, 64, 44, '#1D2340'); p(2, 16, 60, 40, '#B9C0DE'); p(2, 16, 60, 4, '#D9DEF2'); p(6, 22, 52, 26, '#4FA8E8'); p(6, 22, 52, 4, '#8AD0FF'); p(2, 50, 60, 6, '#8A90B0');
    p(26, -14, 12, 38, '#1D2340'); p(28, -12, 8, 34, '#D9DEF2'); p(20, -18, 24, 8, '#1D2340'); p(22, -16, 20, 4, '#B9C0DE');
    return (bldC.fountain = c);
  }

  /* ================= Meshy 그림 (v40) =================
   *  img/ 폴더의 그림을 불러 두었다가 있으면 쓰고, 없으면(또는 늦으면) 코드로 그린 그림을 씀
   *  bld_potion·bld_school·bld_chief·bld_castle / boss_r0~8 / mon_r0~8 (9칸 × 64px) / obj_r0~8_1·2 / key.jpg */
  const RIMG = {}, IMG_DIR = 'games/action/rpg/img/';
  const IMG_LIST = ['bld_potion', 'bld_school', 'bld_chief', 'bld_castle', 'bld_forge', 'bld_station', 'bld_fountain', 'bld_train', 'fx_enh_ok', 'fx_enh_break', 'ic_leg_sw', 'ic_leg_ar', 'ic_sw', 'ic_st', 'ic_hm', 'ic_ar', 'ic_rg', 'ic_bt', 'ic_pot', 'ic2_sw', 'ic2_st', 'ic2_hm', 'ic2_ar', 'ic2_rg', 'ic2_bt', 'ic2_pot', 'ic3_sw', 'ic3_st', 'ic3_bt', 'ic3_btb', 'ic3_btf', 'ic_hm_b', 'ic_hm_s', 'ic_ar_b', 'ic_ar_s', 'ic_bt_b', 'ic_bt_s'].concat([0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(i => ['boss_r' + i, 'mon_r' + i, 'obj_r' + i + '_1', 'obj_r' + i + '_2']));
  /* v428 큰 그림은 같은 이름의 .webp 를 먼저 받음 (139장 50MB → 약 13MB · 원래 PNG 는 그대로 두어 못 받으면 PNG 로) */
  const WEBP = new Set((D.ND_IMG.join(' ') + ' arena_h2 arena_h4 arena_h10 arena_h3 duel_arena arena_h8 arena_h5 arena_h9 arena_h6 arena_h1 arena_h7 arena_sx_bh arena_sx_hm arena_sx_jj arena_cj_g2 arena_sx_cr arena_cj_g0 room_potion room_castle room_school arena_cj_boss arena_sx_all room_chief arena_sx_king cj_g2_cast cj_g2_hit arena_cj_g1 arena_cj_g3 cj_g3_cast cj_g2_walk2 bld_busan vm_mon_r1_6 cj_g2_atk cj_g2_walk1 bld_jinju cj_g2 imugi_sweep bld_tongyeong bld_namwon cj_g1_cast imugi_cast cj_g0_walk2 bld_pyongyang bld_hanyang imugi_rise cj_g0_walk3 cj_g3_walk1 cj_g3_atk cj_g0_walk1 cj_g0_cast cj_g0_atk cj_g0 sx_yo_atk sx_yo_cast imugi_atk cj_g3_walk4 cj_g3_walk2 cj_g0_hit imugi_dive sx_yo_hit cj_g1_walk3 sx_yo_idle sx_bh_walk2 cj_g1_walk4 cj_g1_atk cj_g1 sx_bh_walk1 cj_g1_walk1 imugi_hit cj_g3 cj_g3_hit cj_g1_walk2 imugi cj_g3_walk3 cj_g1_hit sx_hm_cast sx_hm_walk1 cj_g0_walk4 sx_hm_atk sx_hm_hit sx_hm_walk2 imugi_half tg_b3_atk sx_yo_vcast12 tg_b2_die sx_yo_vcast11 sx_yo_vcast8 tg_b3_rage tg_b3_die sx_yo_vcast9 sx_yo_vcast10 sx_yo_vatk7 sx_yo_vatk6 store_shed sx_yo_vatk8 sx_yo_vcast6 sx_yo_vcast5 sx_king_down vh_fire').split(' '));
  const WEBP0 = /^(ic_(sw|st|hm|ar|rg|bt|pot)(_[bs])?|bld_forge)$/;
  const orPng = im => { if (/\.webp\?/.test(im.src) && !im._png) { im._png = 1; im.src = im.src.replace('.webp?', '.png?'); return true; } return false; };
  let imgPromise = null;
  function loadImages(timeoutMs) {
    preWarm();   // v388
    if (!imgPromise) { loadImages.total = IMG_LIST.length + 1; loadImages.done = 0; }   // v248 시작 화면 준비 막대
    if (!imgPromise) imgPromise = Promise.all(IMG_LIST.concat(['key']).map(n => new Promise(res => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { RIMG[n] = im; loadImages.done++; res(); }; im.onerror = () => { if (real) { real = false; im.src = old; return; } if (WEBP0.test(n) && orPng(im)) return; loadImages.done++; res(); };
      let real = REAL && REAL.has(n); const old = IMG_DIR + n + (n === 'key' ? '.jpg' : /^ic[23]_/.test(n) || WEBP0.test(n) ? '.webp' : '.png') + (/^ic2_/.test(n) ? '?v=242' : /^ic3_/.test(n) ? '?v=244' : n === 'ic_sw' ? '?v=99' : /^ic_(st|hm|ar|rg)$/.test(n) ? '?v=100' : n === 'ic_bt' ? '?v=101' : n === 'ic_pot' ? '?v=102' : /^ic_(hm|ar|bt)_[bs]$/.test(n) ? '?v=107' : n === 'bld_train' ? '?v=150' : /^bld_(potion|school|chief|castle|station)$/.test(n) ? '?v=144' : n === 'bld_fountain' ? '?v=86' : '?v=40');   // v84 마을 건물 그림 새로
      im.src = real ? REAL.src(n) : old;
    })));
    [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach(i => ['_ground', '_path', '_water'].forEach(k => img79('r' + i + k)));   // v80 재질은 미리 (기다리지는 않음)
    const go = () => { if (!warmGo) { warmGo = true; pump(); } }; imgPromise.then(go); setTimeout(go, 9000);
    return Promise.race([imgPromise, new Promise(r => setTimeout(r, timeoutMs || 6000))]);
  }
  const imgOk = n => { const im = RIMG[n]; return im && im.complete && im.naturalWidth ? im : null; };
  /* v80 Meshy 그림 2차 (img/v79/ · 126장): 필요할 때 불러옴. 아직이면 null → 다 불러오면 cb() */
  const V79 = {}, REAL = window.GoRPGReal;
  // v388 성·랜드마크·아이템 그림 미리 받기는 RPG 를 열 때(loadImages)만 — 전에는 사이트 첫 화면에서도 RPG 그림 108장(6.5MB)을 받았음
  /* v428 시작 화면에서 이 그림 약 200장을 한꺼번에 받느라 정작 시작에 필요한 그림이 늦던 것 → 필요한 그림이 먼저 끝난 뒤 4장씩 차례로 (그 전에 쓰일 그림은 img79 가 바로 받음) */
  let preWarmed = false; const WARM = [], warmQ = []; let warmGo = false, warmN = 0;
  const pump = () => {
    if (!warmGo) return;
    while (warmN < 4 && warmQ.length) {
      const n = warmQ.shift(); if (n == null || V79[n]) continue;
      img79(n); const e = V79[n]; if (!e) continue; warmN++;
      const done = () => { if (e._w) return; e._w = 1; warmN--; pump(); };
      e.im.addEventListener('load', done); e.im.addEventListener('error', () => setTimeout(() => { if (e.bad) done(); }, 0));
    }
  };
  const NATW = /^([kcj][1-4]|sn|fx|js|qs|hs|on|wy|bf|cw|wl|tm|hw|dw|yw|nh|br)$/, DSET = /^(sn|fx|js|qs|hs|on|wy|bf|cw|wl|tm|hw|dw|yw|nh|br)$/;   // 조선·중국·일본 갑옷(natgear.js)은 입은 그림이 avatar/gear 에만 있음
  const warm = n => { if (preWarmed) { warmQ.push(n); pump(); } else WARM.push(n); };   // 다른 파일(room.js)도 미리 받을 그림을 여기 맡김
  function preWarm() { if (preWarmed) return; preWarmed = true;
    Object.values(D.ITEMS).forEach(it => { if (it.icon79) warmQ.push(it.icon79); if (it.worn && !NATW.test(it.worn)) (it.slot === 'weapon' ? [it.look === 'staff' ? '3_st' : '3_sw'] : it.slot === 'boots' ? ['3_bt', '3_btb', '3_btf'] : []).forEach(q => warmQ.push(it.worn + q)); }); /* v272 부위에 맞는 그림만 (투구·갑옷·반지는 입은 그림이 없어 404 나던 것) */   // v252 세트·특별 장비 그림 미리
    D.REGIONS.forEach(R => { if (R.castle && R.castle.img) warmQ.push(R.castle.img); }); LANDMARKS.forEach(a => a.forEach(L => warmQ.push(L.n)));   // v169 성·명소 그림
    warmQ.push(...WARM.splice(0));
  }
  function img79(n, cb) { if (n == null) return null;   // v351 이름 없는 그림은 부르지 않음
    let e = V79[n];
    if (!e) {
      const im = new Image(); im.decoding = 'async'; e = V79[n] = { im, ok: false, bad: false, cbs: [] }; let real = REAL && REAL.has(n);   // v572 현실감 있는 새 그림(img/real)이 있으면 그것부터, 못 받으면 예전 그림
      im.onload = () => { e.ok = true; e.cbs.splice(0).forEach(f => { try { f(); } catch (er) { console.warn('[rpg] 그림', er); } }); };
      im.onerror = () => { if (real) { real = false; if (!/^rl_/.test(n)) { im.src = old; return; } } if (WEBP.has(n) && orPng(im)) return; e.bad = true; e.cbs.splice(0).forEach(f => { if (f.bad) f(); }); };
      const old = IMG_DIR + 'v79/' + n + (/_(ground|path|water)$|^hellfloor/.test(n) ? '.jpg' : WEBP.has(n) || /^t[fw]_|^tg_\d|^fo_|^ju_|^r[fsx]_|^rb\d(_3[a-z]|[bc]_)|^kr_|^n_|^vg_|^sg_|^(npc_)?(jp|cn|ju)_?|^gear_/.test(n) ? '.webp' : '.png') + (/^(t[fw]_|tg_\d|r[fsx]_|n_|vg_|kr_|sg_|jp_|cn_|npc_(jp|cn))/.test(n) ? '?v=1' : /^(npc_|jo_|gw_|sx_npc$|ys_yi$|jang_yeongsil$)/.test(n) ? '?v=403' : /^vilv2m?_/.test(n) ? '?v=479' : /m_(ground|path)$/.test(n) ? '?v=408' : /^set_sn_/.test(n) ? '?v=550' : '?v=80');   // v403 새 NPC 그림은 번호를 올려 바로 바뀌게
      im.src = real ? REAL.src(n) : old;
    }
    if (e.ok) return e.im;
    if (cb && !e.bad) e.cbs.push(cb);
    return null;
  }
  // 지도 재질: [땅, 길, 물]. 저승은 관문마다 바닥 그림 (물 = 용암 · 3관문 얼음 · 6관문 독늪)
  /* v408 지역마다 다른 분위기 (선생님 12/23 "4번 추천대로"): 햇살 · 노을 · 달빛
   *  마을 = 분위기를 미리 입힌 그림 vilvNm_ground · 사냥터 = 새 땅 무늬 rNm_ground/rNm_path + 나무 그림자(game.js moodGround)
   *  던전(저승·시간의 틈·진주성·부산·동래·사신·이순신)과 그림 지도는 그대로 */
  const MOOD_R = ['sun', 'dusk', 'night', 'dusk', 'sun', 'night', 'night', 'sun', 'dusk'];
  function moodOf(M) {
    if (!M || (M.kind !== 'village' && M.kind !== 'field') || M.hell || M.tg || M.jj || M.bs || M.dr || M.cj || M.nk || M.sx || M.ys || M.tex || M.ship || (M.def && M.def.art)) return null;
    return riverOf(M) ? 'sun' : MOOD_R[M.region] || null;
  }
  function texOf(map) {
    const M = map.M; if (riverOf(M)) return RIVER_TEX[riverOf(M)];
    if (M.kind === 'field' && moodOf(M)) { const r = 'r' + M.region; return [r + 'm_ground', r + 'm_path', r + '_water']; }
    if (M.hell) { const g = 'hellfloor' + M.gate, wt = M.gate === 3 ? 'r5_water' : M.gate === 6 ? 'r2_water' : 'r8_water'; return [g, g, wt]; }
    if (M.tg) return ['hellfloor10', 'hellfloor10', 'r5_water'];   // v321 시간의 틈 = 흑암 바닥 + 얼어붙은 물(멈춘 시간)
    if (M.tex) return [M.tex + '_ground', M.tex + '_path', M.tex + '_water'];   // v150 사신의 땅 바닥
    const r = 'r' + M.region; return [r + '_ground', [2, 3, 4, 5, 8].includes(M.region) ? r + 'b_path' : r + '_path', r + '_water'];   /* v234 선생님 11/29: 벽처럼 보이던 길 재질 → Gemini 새 길 (진흙·모래·자갈·눈·화산재) */
  }

  /* ================= 그림 조각 (몬스터 · 아바타 + 장비) ================= */
  const monCache = {};
  // 몬스터: 12×12 도트 → 위쪽이 비면 밝게, 아래쪽이 비면 어둡게 (입체감) + 반짝임 점
  /* v149 선생님 11/15: 옛 도트 몬스터 그림(12×12 모양 · 저승 손 도트)은 모두 지움 — 몬스터는 그림 파일만 씀 (그림을 불러오는 동안은 투명하게 두었다가 바꿔 끼움) */
  /* v80 Meshy 2차 몬스터: 왜군(mon.img79) · 저승(mon.img) · 지역 보스(boss_r) — 그림 높이를 맞춰 줄임
   *  그림을 아직 못 불러왔으면 투명한 빈 그림을 wait 표시와 함께 돌려줌 → game.js drawMon 이 다 불러오면 바꿔 끼움 (v149 옛 도트 지움) */
  function imgSprite(im, H) {
    const w = Math.max(1, Math.round(im.naturalWidth * H / im.naturalHeight)), [c, x] = mk(w, H);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, H);
    const [c2, x2] = mk(w, H); x2.drawImage(c, 0, 0); x2.globalCompositeOperation = 'source-in'; x2.fillStyle = '#FFFFFF'; x2.fillRect(0, 0, w, H);
    return { img: c, flash: c2, w, h: H, meshy: true };
  }
  const RB_ART = [0, 1, 2, 3, 4, 5, 6, 7, 8];   // v150 Gemini 새 그림이 들어간 지역 보스 번호 (rb{n}_idle·atk·cast·hit.png)
  function monSprite(mon, scale) {
    const key = mon.name + scale + (mon.bh ? '@' + mon.bh : ''); if (monCache[key]) return monCache[key];   // v150 같은 보스라도 크기(bh)가 다르면 따로
    const boss = scale >= 6, nm = mon.img79 || mon.img || (boss && mon.ri != null && !mon.dot ? (RB_ART.includes(mon.ri) ? 'rb' + mon.ri + (mon.skin || '') + '_idle' : 'boss_r' + mon.ri) : !boss && mon.ri != null && !mon.dot && REAL && REAL.mon('mon_r' + mon.ri + '_' + mon.k) ? 'mon_r' + mon.ri + '_' + mon.k : null);   // v150 지역 보스 새 그림(rb) 이 있으면 그것
    if (nm) {
      const H = !boss ? (mon.h || (/^mon_r/.test(nm) && REAL.mon(nm)[5]) || 64) : mon.bh || (/_king$|^boss_r|^rb\d[bc]?_idle$/.test(nm) ? 150 : 124), im = img79(nm);   // v150 bh = 보스 그림 높이 따로
      if (im) return (monCache[key] = imgSprite(im, H));
      const wk = key + '~wait'; if (monCache[wk]) return monCache[wk];
      img79(nm, () => {});
      return (monCache[wk] = Object.assign({}, monSpriteOld(mon, scale, wk), { wait: true }));
    }
    return monSpriteOld(mon, scale, key);
  }
  function monSpriteOld(mon, scale, key) {
    if (monCache[key]) return monCache[key];
    // Meshy 그림이 있으면 그것을 씀 (보스: boss_r, 일반: mon_r 의 k번째 칸)
    const boss = scale >= 6, im = mon.ri != null && !mon.dot ? imgOk(boss ? 'boss_r' + mon.ri : 'mon_r' + mon.ri) : null;
    if (im && (boss || mon.k < 9)) {
      const sx = boss ? 0 : mon.k * 64, sw = boss ? im.naturalWidth : 64, sh = boss ? im.naturalHeight : 64;
      const [t, tx] = mk(sw, sh); tx.drawImage(im, sx, 0, sw, sh, 0, 0, sw, sh);
      const d = tx.getImageData(0, 0, sw, sh).data; let x0 = sw, y0 = sh, x1 = -1, y1 = -1;
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (d[(y * sw + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 > 0) {
        const cw = x1 - x0 + 1, ch = y1 - y0 + 1, [c, x] = mk(cw, ch); x.drawImage(t, x0, y0, cw, ch, 0, 0, cw, ch);
        const [c2, x2] = mk(cw, ch); x2.drawImage(c, 0, 0); x2.globalCompositeOperation = 'source-in'; x2.fillStyle = '#FFFFFF'; x2.fillRect(0, 0, cw, ch);
        return (monCache[key] = { img: c, flash: c2, w: cw, h: ch, meshy: true });
      }
    }
    // v149 그림을 아직 못 불러왔으면 투명한 빈 그림 (cache 안 함 · wait → game.js 가 다시 물어봄)
    const n = scale >= 6 ? 150 : 48, [c] = mk(n, n);
    return { img: c, flash: c, w: n, h: n, wait: true, blank: true };
  }

  // 장비 그림 (아바타 칸 좌표 · 18 × 29 · 테두리 1칸 포함)
  const GW = AV.size.w, GH = AV.size.h;
  function gearCells(eq, frame) {
    const cells = Array.from({ length: GH }, () => Array(GW).fill(null));
    const px = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const gx = x + i + 1, gy = y + j + 1; if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) cells[gy][gx] = c; } };
    const it = s => eq[s] && D.ITEMS[eq[s]], T = s => D.TIER[it(s).tier];
    if (it('boots') && !imgOk('ic_bt')) { const t = T('boots'), L = AV.legs(frame); px(L.L.x, L.LF.y - 2, 3, 3, t.color); px(L.R.x, L.RF.y - 2, 3, 3, t.color); px(L.L.x - 1, L.LF.y, 1, 1, t.dark); px(L.R.x + 3, L.RF.y, 1, 1, t.dark); px(L.L.x, L.LF.y - 2, 3, 1, t.dark); px(L.R.x, L.RF.y - 2, 3, 1, t.dark); }
    if (it('armor') && !imgOk('ic_ar')) { const t = T('armor'), r = it('armor').rare; px(5, 12, 6, 7, t.color); px(5, 18, 6, 1, t.dark); px(2, 12, 3, 2, t.color); px(11, 12, 3, 2, t.color); px(2, 13, 3, 1, t.dark); px(11, 13, 3, 1, t.dark); px(6, 13, 1, 4, shade(t.color, 0.35)); px(7, 14, 2, 2, r ? t.gem : t.dark); }
    if (it('helmet') && !imgOk('ic_hm')) { const t = T('helmet'), r = it('helmet').rare; px(4, 1, 8, 4, t.color); px(3, 3, 1, 4, t.color); px(12, 3, 1, 4, t.color); px(4, 4, 8, 1, t.dark); px(5, 1, 2, 1, shade(t.color, 0.4)); if (r) { px(7, 0, 2, 1, t.gem); px(7, 2, 2, 1, t.gem); } }
    if (it('weapon')) {
      const t = T('weapon'), wp = it('weapon');
      if (wp.look === 'staff') { if (!imgOk('ic_st')) { px(14, 6, 1, 16, '#7A5230'); px(13, 2, 3, 1, t.color); px(13, 3, 3, 3, t.gem); px(12, 4, 1, 1, t.color); px(16, 4, 1, 1, t.color); px(14, 4, 1, 1, '#FFFFFF'); } }
      else if (!imgOk('ic_sw')) { px(14, 5, 1, 12, '#EEF1FF'); px(15, 6, 1, 10, '#B9C0DE'); px(14, 4, 1, 1, '#FFFFFF'); px(12, 17, 5, 1, t.color); px(14, 18, 1, 2, t.dark); px(14, 20, 1, 1, t.gem); }
    }
    if (it('ring') && !imgOk('ic_rg')) px(12, 18, 1, 1, T('ring').gem);
    return cells;
  }

  const SLOT_IC = { helmet: 'ic_hm', armor: 'ic_ar', ring: 'ic_rg', boots: 'ic_bt' }, WP_IC = { sword: 'ic_sw', staff: 'ic_st' }, WP_SZ = { sword: [16, 0.86], staff: [18, 0.8] },   // 무기 높이(칸) · 손잡이 자리(위에서부터 비율)
    WP_ANG = { sword: { 0: 32, c: 40, a: 75 }, staff: { 0: 18, c: 32, a: 45 } },   // 자세별 기울기(도)
    WP_ANG_S = { sword: 100, staff: -12 },   // v218 옆모습: 칼은 앞으로 낮게(얼굴을 가리지 않게) · 지팡이는 뒤로 살짝 (머리 뒤로)
    HAND = { 0: [0, 0], 1: [0, 1], 3: [0, -1], c: [0, -6.5], a: [1, -2] };   // 자세별 무기 쥔 손 위치 (서 있을 때 기준, 칸)   // 무기 그림 · 손에 들 때 높이·아래 끝(칸)
  const swBoxC = {};
  /* v151 선생님 11/15: 왕을 죽인 검을 손에 든 모양 — 광개토대왕의 전당 안 = 화려한 검(ic_sw_kingh) · 밖 = 허술한 검(ic_sw_kingp) (Gemini 아이콘을 칼끝이 위로 가게 세운 그림) */
  const kingWp = wp => !!(wp && (wp.kingSword || (D.ITEMS[wp.base] || {}).kingSword));
  const kingKey = () => (window.GoRPGKingRoom ? 'K' : 'k') + (img79('ic_sw_holyh') ? 1 : 0) + (img79('ic_sw_kingp') ? 1 : 0);
  /* v252 전설(세트) 입은 모습: 기본 장비의 worn = 'cr' 이면 img/v79/cr3_sw·st(손에 든 무기) · cr3_bt(옆)·btb(뒤)·btf(앞) 한 칸 그림 */
  const wornOf = it => { const w = it && (it.worn || (D.ITEMS[it.base] || {}).worn); return NATW.test(w || '') ? '' : w; };
  const wornBoots = (it, view, side) => { const w = wornOf(it); if (!w) return null; const nm = w + '3_' + (view === 'b' ? 'btb' : side ? 'bt' : 'btf'), im = img79(nm); return im ? { nm, im } : null; };
  const wornKey = eq => { const w = eq && eq.weapon && wornOf(D.ITEMS[eq.weapon]), b = eq && eq.boots && wornOf(D.ITEMS[eq.boots]); return (w ? w + (img79(w + '3_sw') ? 1 : 0) + (img79(w + '3_st') ? 1 : 0) : '') + '/' + (b ? b + (img79(b + '3_bt') ? 1 : 0) + (img79(b + '3_btb') ? 1 : 0) + (img79(b + '3_btf') ? 1 : 0) : ''); };
  function wpPick(wp) {
    if (DSET.test(wp.worn || '')) { const nm = 'set_' + wp.worn + '_' + (wp.look === 'staff' ? 'st' : 'sw'), im = img79(nm); if (im) return { nm, im, one: true }; }   // 던전 세트 무기: 손에 든 그림은 avatar/gear 의 sw·st<세트>
    { const w = wornOf(wp); if (w) { const nm = w + '3_' + (wp.look === 'staff' ? 'st' : 'sw'), im = img79(nm); if (im) return { nm, im, one: true }; } }
    if (kingWp(wp)) { const nm = window.GoRPGKingRoom ? 'ic_sw_holyh' : 'ic_sw_kingp', im = img79(nm); if (im) return { nm, im, one: true }; }
    const n3 = wp.look === 'staff' ? 'ic3_st' : 'ic3_sw', i3 = imgOk(n3); if (i3) return { nm: n3, im: i3, one: false };   // v244 손에 든 무기 = 새 그림 (가방 아이콘을 세운 것)
    const nm = WP_IC[wp.look]; return { nm, im: nm && imgOk(nm), one: false };
  }
  const CSZ = nm => (/^ic3_|^[a-z]+3_(sw|st|bt|btb|btf)$/.test(nm || '') ? 128 : 80);   // v252 세트 장비 그림(cr3_* 등 · 한 칸 128px)   // v244 새 장비 그림(ic3_*) 은 128px 칸
  function swBox(im, n, nm) {   // v99 무기 그림 칸(80×80)에서 실제 그림이 있는 범위 · v244 ox = 그림 전체에서 x (칸 크기 반영)
    const ck = nm + n; if (swBoxC[ck]) return swBoxC[ck];
    const C = CSZ(nm), [t, tx] = mk(C, C); tx.drawImage(im, n * C, 0, C, C, 0, 0, C, C);
    const d = tx.getImageData(0, 0, C, C).data; let x0 = C, y0 = C, x1 = -1, y1 = -1;
    for (let y = 0; y < C; y++) for (let i = 0; i < C; i++) if (d[(y * C + i) * 4 + 3] > 20) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const b = x1 < 0 ? { x: 0, y: 0, w: C, h: C } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; b.ox = n * C + b.x;
    return (swBoxC[ck] = b);
  }
  /* v108 투구 그리기: 눈 자리(eye 상자, 그림 점 좌표)의 아주 어두운 점(검은 눈구멍)은 투명하게 → 아래 아바타 눈이 보임 */
  function hmDraw(x, im, sx, sy, sw, sh, X, Y, W, H, eye) {
    const [t, tx] = mk(W, H); tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = 'high';
    tx.drawImage(im, sx, sy, sw, sh, 0, 0, W, H);
    if (eye) {
      const x0 = Math.max(0, Math.round(eye[0] - X)), y0 = Math.max(0, Math.round(eye[1] - Y)), x1 = Math.min(W, Math.round(eye[2] - X)), y1 = Math.min(H, Math.round(eye[3] - Y));
      if (x1 > x0 && y1 > y0) {
        const d = tx.getImageData(x0, y0, x1 - x0, y1 - y0), a = d.data;
        for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 0 && a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11 < 62) a[i + 3] = 0;
        tx.putImageData(d, x0, y0);
      }
    }
    x.drawImage(t, X, Y);
  }
  const HM_GROW = 1.07;   // v108 투구 아주 조금 크게
  /* v112 새 기본 몸 그림 (avatar/body/*.png): 기본 옷만 입었으면 칸 그림 대신 이 그림을 몸으로 씀 (장비 그림은 그 위에 그대로)
   *  그림 키 27.4칸 · 발바닥 28.4칸 · 가운데 cx(점) — 사이트 아바타 칸 그림과 같은 자리 */
  /* v153 선생님 11/16 '장비를 부자연스럽게 입고 있어' →
   *  갑옷 = 아이콘을 몸통에 붙이지 않고 몸 그림의 옷 자리(소매·바지까지)에 단계 재질로 직접 그림 (avatar.js RPG_AR · paintFancy 'rpgN')
   *  투구 = 얼굴이 보이는 새 투구 그림 img/hw/hmN.png (Gemini · 앞·옆·뒤 3칸) · 그림이 없는 단계는 예전 아이콘 투구 */
  const nOfIt = o => (o.legend ? 9 : o.rare ? 10 + o.tier : o.tier);
  const arKind = o => o.worn === 'cr' ? 'rpgc' : o.worn === 'wh' ? 'rpgw' : o.worn === 'sg' ? 'rpgs' : o.worn === 'ui' ? 'rpgu' : o.worn === 'gy' ? 'rpgy' : o.worn === 'dr' ? 'rpgd' : o.worn === 'sh' ? 'rpgh' : o.worn === 'bk' ? 'rpgk' : 'rpg' + (o.legend ? 9 : o.tier) + (o.rare && !o.legend ? 'r' : '');
  const HW = {};
  function hwImg(n) {   // 새 투구 그림 (앞·옆·뒤 가로 3칸, 칸마다 투명 바탕) — 받는 중·없으면 null
    let e = HW[n];
    if (!e) { e = HW[n] = { ok: false, bad: false, im: new Image() }; e.im.onload = () => { e.ok = true; }; e.im.onerror = () => { if (!orPng(e.im)) e.bad = true; }; e.im.src = IMG_DIR + 'hw/hm' + n + (n === 'bk' || n === 'dr' ? '.png' : '.webp') + '?v=153'; }
    return e.ok ? e.im : null;
  }
  /* v272 선생님 12/2 '투구마다 위치를 따로': 투구 그림마다 크기(s)·높이(dy, 칸 · 음수 = 위로) 고침 — 모두 같은 자리에 그리던 것 */
  const HW_FIT = { sg: { s: 1.55, sy: 0.52, dy: -2.1 }, jr: { s: 1.15, dy: 0.3 }, wh: { vs: { dx: 1.4 }, vf: { s: 1.25, sy: 0.88, dy: 0.5 } }, ui: { vf: { dx: 0.7, dy: 0.11 } } };   // 선생님 12/2: 현자 3안 · 전륜대왕 ×1.15 · 바람 사냥꾼 옆 오른쪽 1.4칸 · 앞 ×1.25 높이 ×0.88 · 촉석루 의병 앞 오른쪽 0.7칸 아래 0.11칸 (남·여 같음 · girl 로 여자만 따로 줄 수 있음)
  function hwDraw(x, im, view, cx, k, n, g) {
    const F0 = (window.__HWFIT && window.__HWFIT[n]) || HW_FIT[n], F1 = F0 && (F0.vf || F0.vs || F0.vb ? F0[view === 's' ? 'vs' : view === 'b' ? 'vb' : 'vf'] : F0), F = F1 && g === 'f' && F1.girl ? Object.assign({}, F1, F1.girl) : F1;   // girl = 여자 아바타만 다르게   // 앞·옆·뒤를 따로 고칠 수도 ({ vs: {...} } = 옆모습만)
    const fs = F ? F.s || 1 : 1, fsy = F ? F.sy || 1 : 1, fdy = F ? (F.dy || 0) * k : 0, fdx = F ? (F.dx || 0) * k : 0;   // dx = 가로(칸 · 음수 = 왼쪽 · 옆모습은 왼쪽 = 뒤통수 쪽)   // s = 크기 · sy = 세로만 · dy = 높이(칸)   // 칸(360×400 점, 아래 끝 맞춤)을 같은 배율로: 22.7점 = 1칸 · 세로는 0.86배(작은 머리에 맞춰 납작하게) · 아래 끝 = 턱 (13.9칸)
    const ci = view === 's' ? 1 : view === 'b' ? 2 : 0, cw = im.naturalWidth / 3, ch = im.naturalHeight, U = 22.7;
    const ww = cw / U * k * fs, hh = ch / U * 0.86 * k * fs * fsy, by = 13.9 * k + fdy;
    const sm = x.imageSmoothingEnabled; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(im, ci * cw, 0, cw, ch, Math.round(cx - ww / 2 + (view === 's' ? -0.3 * k : 0) + fdx), Math.round(by - hh), Math.round(ww), Math.round(hh));
    x.imageSmoothingEnabled = sm;
  }
  const bodyOf = (av, view, eq, hide, cap) => {
    if (!AV.useBody || !AV.useBody(av)) return null;
    if (!hide && eq && eq.armor && D.ITEMS[eq.armor]) av = Object.assign({}, av, { rpgAr: arKind(D.ITEMS[eq.armor]) });   // v153 갑옷은 몸 그림에 직접
    // v120 장비 그림을 아직 못 받았어도 새 몸 그림 (예전 도트 몸은 안 씀 · 장비는 받는 대로 그려짐)
    if (!hide && eq && eq.helmet && D.ITEMS[eq.helmet] && av && av.hat) av = Object.assign({}, av, { hat: null });   // v114 투구를 쓰면 모자 그림은 빼기
    const bi = AV.bodyComp ? AV.bodyComp(av, view, null) : AV.bodyImg(av.g, view, null, AV.normalize(av).skin);   // v114 피부마다 다른 그림 + 상점 머리 얹기
    return cap && bi && AV.capHair ? AV.capHair(bi, view) : bi;   // v272 투구 = 레고처럼 (삐져나온 머리를 깎고 머리색으로 짧게)
  };
  function drawBody(x, im, cx, k) {
    if (AV.fitBody) { AV.fitBody(x, im, cx, k); x.imageSmoothingEnabled = false; return; }   // v114 머리 얹은 그림(여백 있음)도 같은 크기로
    const hh = Math.round(27.4 * k), ww = Math.round(im.naturalWidth * hh / im.naturalHeight), by = Math.round(28.4 * k);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(im, Math.round(cx - ww / 2), by - hh, ww, hh);
    x.imageSmoothingEnabled = false;
  }
  /* v244 선생님 11/30 '다리 사이 흰색 공간 없이 자연스럽게': 몸 그림의 가랑이 사이 밝은 회색·흰 칸(바지 사이 틈)을
   *  좌우 바지 색을 조금 어둡게 해서 채움 (앞·뒤 모습 · 엉덩이 아래 ~ 발목 위 · 하얀 바지는 건드리지 않음) */
  function fixLegGap(x, X0, W, Y0, Y1) {
    const w = Math.max(1, Math.round(W)), h = Math.max(1, Math.round(Y1 - Y0)); if (w < 4 || h < 2) return;
    const d = x.getImageData(Math.round(X0), Math.round(Y0), w, h), a = d.data;
    const lt = i => { const r = a[i], g = a[i + 1], b = a[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); return a[i + 3] > 30 && mx > 140 && mx - mn < 50; };
    const solid = i => a[i + 3] > 150 && !lt(i);
    let n = 0;
    for (let y = 0; y < h; y++) {
      const row = y * w * 4, fix = [];
      for (let xx = 1; xx < w - 1; xx++) {
        const i = row + xx * 4; if (!lt(i)) continue;
        let L = -1, R = -1; for (let q = 1; q <= 3; q++) { if (L < 0 && xx - q >= 0 && solid(row + (xx - q) * 4)) L = row + (xx - q) * 4; if (R < 0 && xx + q < w && solid(row + (xx + q) * 4)) R = row + (xx + q) * 4; }
        if (L >= 0 && R >= 0) fix.push([i, L, R]);
      }
      fix.forEach(([i, L, R]) => { for (let c = 0; c < 3; c++) a[i + c] = Math.round((a[L + c] + a[R + c]) / 2 * 0.62); a[i + 3] = 255; n++; });
    }
    if (n) x.putImageData(d, Math.round(X0), Math.round(Y0));
  }
  /* v244 선생님 11/30 '신발 사이 흰 공간 없이': 앞·뒤 모습 신발 = 두 짝 그림(ic3_btf·ic3_btb)을 반씩 두 발에 · 그리기 전에 몸 그림의 운동화 자리를 지움
   *  (발 가운데 = 몸 가운데 ± 2.75칸 · 발바닥 28.6칸 · 신발 높이 6칸 · 운동화 자리 26.3~28.6칸) */
  function bootsPair(x, im, nm, n, cxPx, k) {
    const b0 = swBox(im, n, nm), T = window.__btfTune || { h: 6.0, w: 5.0, off: 2.75, sole: 28.6, clr: 26.3, cw: 2.4 };
    [[-1, 0], [1, 1]].forEach(([sg, half]) => {
      const fc = cxPx + sg * T.off * k; x.clearRect(Math.round(fc - T.cw * k), Math.round(T.clr * k), Math.round(T.cw * 2 * k), Math.round((T.sole - T.clr + 0.5) * k));
    });
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    [[-1, 0], [1, 1]].forEach(([sg, half]) => {
      const hw = Math.ceil(b0.w / 2), sx = b0.ox + (half ? b0.w - hw : 0), fc = cxPx + sg * T.off * k;
      let hh = T.h * k, ww = hw * hh / b0.h; if (ww > T.w * k) { ww = T.w * k; hh = b0.h * ww / hw; }
      x.drawImage(im, sx, b0.y, hw, b0.h, Math.round(fc - ww / 2), Math.round(T.sole * k - hh), Math.round(ww), Math.round(hh));
    });
    x.imageSmoothingEnabled = false;
  }
  /* v244 옆모습 신발: 운동화 자리(두 발)를 지우고 한 짝 옆모습 그림(ic3_bt, 앞코 오른쪽)을 뒤쪽 발·앞쪽 발에 하나씩 (뒤쪽은 조금 어둡게) */
  function bootsSide(x, im, n, k, PAD, nm) {
    const b = swBox(im, n, nm || 'ic3_bt'), T = window.__btsTune || { h: 5.6, w: 7.2, xs: [10.9, 8.6], sole: 28.6, clr: [5.6, 13.6, 26.1] };
    x.clearRect(Math.round(T.clr[0] * k + PAD), Math.round(T.clr[2] * k), Math.round((T.clr[1] - T.clr[0]) * k), Math.round((T.sole - T.clr[2] + 0.5) * k));
    let hh = T.h * k, ww = b.w * hh / b.h; if (ww > T.w * k) { ww = T.w * k; hh = b.h * ww / b.w; }
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    T.xs.forEach((cx, i) => {
      const X = Math.round(cx * k + PAD - ww / 2), Y = Math.round(T.sole * k - hh);
      if (i === 0) { x.save(); x.filter = 'brightness(0.78)'; x.drawImage(im, b.ox, b.y, b.w, b.h, X, Y, Math.round(ww), Math.round(hh)); x.restore(); }
      else x.drawImage(im, b.ox, b.y, b.w, b.h, X, Y, Math.round(ww), Math.round(hh));
    });
    x.imageSmoothingEnabled = false;
  }
  const avCache = {};
  /* v107 방향 그림: view 'b' 뒤 · 's' 옆(오른쪽을 봄). 사람은 사이트 아바타의 자동 방향 그림(AV.gridView),
   *  장비 그림은 투구 뒷모습 = img/ic_hm_b.png(선생님 그림), 나머지는 앞 그림을 쓰거나(뒤) 좁혀서(옆) 씀.
   *  part: 옆모습 걷기용으로 'noArm'(팔 뺀 몸) · 'arm'(가까운 팔 + 무기) 따로 */
  let blankC = null; const blankSp = k => { if (!blankC) blankC = mk(GW * k, GH * k)[0]; return blankC; };
  function dirSprite(av, eq, hide, view, part) {
    const hwN = !hide && eq && eq.helmet && D.ITEMS[eq.helmet] ? (wornOf(D.ITEMS[eq.helmet]) || nOfIt(D.ITEMS[eq.helmet])) : -1, hwI = hwN !== -1 ? hwImg(hwN) : null;
    const bodyI = bodyOf(av, view, eq, hide, !!hwI);   // v272 투구 그림이 있으면 머리를 깎음
    if (!bodyI) return blankSp(view === 's' ? 2 : 2);   // v120 몸 그림을 받는 중이면 잠깐 빈 그림 (도트 안 씀)
    const key = JSON.stringify([av, hide ? {} : eq, view, part || '', !!bodyI, !!hwI, kingKey(), wornKey(hide ? null : eq), !!imgOk('ic3_sw'), !!imgOk('ic3_st'), !!imgOk('ic3_bt'), !!imgOk('ic3_btb'), !!imgOk('ic3_btf'), !!imgOk('ic_sw'), !!imgOk('ic_st'), !!imgOk('ic_hm'), !!imgOk('ic_hm_b'), !!imgOk('ic_hm_s'), !!imgOk('ic_ar_b'), !!imgOk('ic_ar_s'), !!imgOk('ic_bt_b'), !!imgOk('ic_bt_s'), !!imgOk('ic_ar'), !!imgOk('ic_bt')]);
    if (avCache[key]) return avCache[key];
    const k = 2, side = view === 's', arm = part === 'arm', noArm = part === 'noArm';
    const wp = !hide && eq && eq.weapon && D.ITEMS[eq.weapon], WPK = wp && wpPick(wp), wIc = WPK && WPK.nm, swI = WPK && WPK.im, PAD = swI ? 9 * k : 0;
    const hmIt = !hide && eq && eq.helmet && D.ITEMS[eq.helmet], hmNm = hmIt && (view === 'b' && imgOk('ic_hm_b') ? 'ic_hm_b' : side && imgOk('ic_hm_s') ? 'ic_hm_s' : 'ic_hm'), hmI = hmIt && imgOk(hmNm);   // v107 투구 뒷모습·옆모습 그림
    const [c, x] = mk(GW * k + PAD * 2, GH * k);
    const nOf = o => (o.legend ? 9 : o.rare ? 10 + o.tier : o.tier);
    const CX = side ? 9.4 : 8.875;   // 몸 가운데 (칸)
    const drawWeapon = () => {
      const n = WPK.one ? 0 : nOf(wp), b = swBox(swI, n, wIc), [hc, gf] = WP_SZ[wp.look];
      const hx = (side ? (arm ? CX - 2.65 : 9.9) : 12.75) * k + PAD, hy = (side && arm ? 20.25 : 18.5) * k;   // v218 옆 팔 조각: 떼어 낸 팔의 손에 쥠
      let hh = hc * k, ww = Math.max(1, Math.round(b.w * hh / b.h)); if (ww > 13 * k) { hh = Math.round(hh * 13 * k / ww); ww = 13 * k; }
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.save(); x.translate(hx, hy); x.rotate((side && arm ? WP_ANG_S[wp.look] : WP_ANG[wp.look][0]) * Math.PI / 180); x.drawImage(swI, b.ox, b.y, b.w, b.h, -ww / 2, -hh * gf, ww, hh); x.restore();
      x.imageSmoothingEnabled = false;
    };
    if (swI && view === 'b') drawWeapon();   // 뒤: 무기는 몸 뒤에
    if (!arm) drawBody(x, bodyI, CX * k + PAD, k);   // v112 새 기본 몸 (옆 걷기용 '팔' 조각은 비움 → 무기만)
    if (!arm && !side) fixLegGap(x, (CX - 3.2) * k + PAD, 6.4 * k, 20.2 * k, 27.2 * k);   // v244 가랑이 사이 흰 틈 채우기
    if (!arm) {
      // v107 신발: 뒤 = ic_bt_b(두 짝 그림 → 왼쪽 반은 왼발, 오른쪽 반은 오른발) · 옆 = ic_bt_s(앞코가 오른쪽) · 없으면 앞 그림
      const btOn = !hide && eq && eq.boots && D.ITEMS[eq.boots], WB = btOn && wornBoots(D.ITEMS[eq.boots], view, side), btNm = btOn && (WB ? WB.nm : imgOk('ic3_bt') && imgOk('ic3_btb') && imgOk('ic3_btf') ? (view === 'b' ? 'ic3_btb' : side ? 'ic3_bt' : 'ic3_btf') : view === 'b' && imgOk('ic_bt_b') ? 'ic_bt_b' : side && imgOk('ic_bt_s') ? 'ic_bt_s' : 'ic_bt'), btI = btOn && (WB ? WB.im : imgOk(btNm)), btN = WB ? 0 : btOn ? nOf(D.ITEMS[eq.boots]) : 0;   // v252 세트 신발   // v244 새 신발 (ic3_bt = 한 짝 옆모습 앞코 오른쪽 · ic3_btb = 두 짝 뒷모습)
      if (btI && /3_btb$/.test(btNm)) bootsPair(x, btI, btNm, btN, CX * k + PAD, k);   // v244 뒷모습
      else if (btI && side && /3_bt$/.test(btNm)) bootsSide(x, btI, btN, k, PAD, btNm);   // v244 옆모습
      else if (btI && WB && /3_btf$/.test(btNm)) bootsPair(x, btI, btNm, 0, CX * k + PAD, k);   // v252 세트 신발 앞모습
      else if (btI) {
        const n = btN, b0 = swBox(btI, n, btNm), L = AV.legs(0), pair = btNm === 'ic_bt_b' || btNm === 'ic3_btb' || btNm === 'ic3_btf';   // v244 ic3_btf = 두 짝 앞모습
        x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        const feet = side ? [[{ x: 9.6, y: L.RF.y }, 0, btNm === 'ic_bt']] : [[L.LF, 2.7, false, 0], [L.RF, 3.3, !pair, 1]];
        feet.forEach(([F, dx, flip, half]) => {
          const b = pair ? { x: b0.x + (half ? Math.floor(b0.w / 2) : 0), ox: b0.ox + (half ? Math.floor(b0.w / 2) : 0), y: b0.y, w: Math.ceil(b0.w / 2), h: b0.h } : b0;
          let hh = 4.6 * k, ww = b.w * hh / b.h; const mw = (btNm === 'ic_bt_s' || (side && btNm === 'ic3_bt') ? 6.4 : 5.4) * k; if (ww > mw) { ww = mw; hh = b.h * ww / b.w; }
          const cx = (F.x + dx) * k + PAD, by = (F.y + 3) * k, X = Math.round(cx - ww / 2), Y = Math.round(by - hh), W2 = Math.round(ww), H2 = Math.round(hh);
          if (flip) { x.save(); x.translate(X + W2, Y); x.scale(-1, 1); x.drawImage(btI, b.ox, b.y, b.w, b.h, 0, 0, W2, H2); x.restore(); }
          else x.drawImage(btI, b.ox, b.y, b.w, b.h, X, Y, W2, H2);
        });
      }
      const arOn = false, arNm = arOn && (view === 'b' && imgOk('ic_ar_b') ? 'ic_ar_b' : side && imgOk('ic_ar_s') ? 'ic_ar_s' : 'ic_ar'), arI = arOn && imgOk(arNm);   // v107 갑옷 뒷모습·옆모습 그림
      if (arI) {
        const n = nOf(D.ITEMS[eq.armor]), b = swBox(arI, n, arNm);
        let ww = Math.min(14 * k, Math.max(11 * k, Math.round(b.w * 10.5 * k / b.h))), hh = Math.round(b.h * ww / b.w); if (hh > 12.5 * k) { hh = 12.5 * k; ww = Math.round(b.w * hh / b.h); }
        if (side) ww = Math.round(ww * (arNm === 'ic_ar_s' ? 0.85 : 0.72));   // 옆 그림은 비스듬한(3/4) 모습이라 조금만 좁힘
        x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        x.drawImage(arI, b.ox, b.y, b.w, b.h, Math.round(CX * k + PAD - ww / 2), Math.round(11.6 * k), ww, Math.round(hh));
      }
      if (hwI) hwDraw(x, hwI, view, CX * k + PAD, k, hwN, av && av.g);   // v153 얼굴이 보이는 새 투구
      else if (hmI) {
        const n = nOf(hmIt), b = swBox(hmI, n, hmNm);
        let ww = Math.round(12 * k * HM_GROW); const hh = Math.max(Math.round(11 * k * HM_GROW), Math.round(b.h * ww / b.w)); if (side && hmNm === 'ic_hm') ww = Math.round(ww * 0.82);   // 옆 그림이 없을 때만 앞 그림을 좁힘
        const X = Math.round(CX * k + PAD - ww / 2), Y = Math.round(12.8 * k - hh);
        const eye = view === 'b' ? null : side ? [9.5 * k + PAD, 6.5 * k, 13 * k + PAD, 10 * k] : [5.5 * k + PAD, 6.5 * k, 12.5 * k + PAD, 10 * k];
        hmDraw(x, hmI, b.ox, b.y, b.w, b.h, X, Y, ww, hh, eye);
      }
    }
    if (swI && side && !noArm) {   // 옆: 무기는 가까운 손에, 손을 손잡이 위에 다시
      const hb = [Math.round(9.9 * k + PAD - 2 * k), Math.round(18.5 * k - 2 * k), 4 * k, 4 * k], [hc2, hx2] = mk(hb[2], hb[3]);
      hx2.drawImage(c, hb[0], hb[1], hb[2], hb[3], 0, 0, hb[2], hb[3]); drawWeapon(); x.drawImage(hc2, hb[0], hb[1]);
    }
    const keys = Object.keys(avCache); if (keys.length > 240) delete avCache[keys[0]];
    return (avCache[key] = c);
  }
  /* v172 장비(갑옷 등)가 바뀌어 새 몸 그림(옷 색 그림)을 받는 동안 캐릭터가 잠깐 투명해지던 것 → 같은 사람의 바로 전 그림을 대신 씀 */
  const spLast = {}; let spLastN = 0;
  function avatarSprite(av, eq, hide, frame, view, part) {
    if (window.GoFigB) return window.GoFigB.sprite(av, eq, hide, view);
    const r = avatarSprite0(av, eq, hide, frame, view, part), k = JSON.stringify([av, view || 'f', part || '', frame]);
    if (r === blankC) return spLast[k] || r;
    if (!spLast[k]) { if (++spLastN > 400) { Object.keys(spLast).forEach(q => delete spLast[q]); spLastN = 1; } }
    spLast[k] = r; return r;
  }
  function avatarSprite0(av, eq, hide, frame, view, part) {
    if (view === 'b' || view === 's') return dirSprite(av, eq, hide, view, part);
    const hwN = !hide && eq && eq.helmet && D.ITEMS[eq.helmet] ? (wornOf(D.ITEMS[eq.helmet]) || nOfIt(D.ITEMS[eq.helmet])) : -1, hwI = hwN !== -1 ? hwImg(hwN) : null;
    const bodyI = bodyOf(av, 'f', eq, hide, !!hwI);   // v272
    if (!bodyI) return blankSp(2);   // v120
    const key = JSON.stringify([av, hide ? {} : eq, frame, part || '', !!bodyI, !!hwI, kingKey(), wornKey(hide ? null : eq), !!imgOk('ic3_sw'), !!imgOk('ic3_st'), !!imgOk('ic3_bt'), !!imgOk('ic3_btb'), !!imgOk('ic3_btf'), !!imgOk('ic_sw'), !!imgOk('ic_st'), !!imgOk('ic_hm'), !!imgOk('ic_ar'), !!imgOk('ic_bt')]);
    if (avCache[key]) return avCache[key];
    const pose = frame, leg = typeof frame === 'number' ? frame : 0;   // 'c'·'a' 는 다리는 서 있기
    frame = leg;
    const k = 2;   // v120 몸은 늘 새 몸 그림 (예전 도트 몸·도트 장비 칸 그리기는 뺐음)
    // v99 손에 든 검 · v100 지팡이 = 새 그림 (img/ic_sw.png · ic_st.png). 그림이 넓어서 양옆을 PAD 만큼 넓힘 (가운데는 그대로)
    const wp = !hide && eq && eq.weapon && D.ITEMS[eq.weapon], WPK = wp && wpPick(wp), wIc = WPK && WPK.nm, swI = WPK && WPK.im, PAD = swI ? 9 * k : 0;
    const hmI = !hide && eq && eq.helmet && D.ITEMS[eq.helmet] && imgOk('ic_hm');   // v100 투구 = 새 그림 (머리 전체를 덮음 · 머리칼이 삐져나오지 않게 머리 줄은 비움)
    const [c, x] = mk(GW * k + PAD * 2, GH * k);
    drawBody(x, bodyI, 8.875 * k + PAD, k); fixLegGap(x, (8.875 - 3.2) * k + PAD, 6.4 * k, 20.2 * k, 27.2 * k);   // v244 가랑이 흰 틈   // v112 새 기본 몸 그림   // v108 머리 줄을 비우지 않음 (투구 안 얼굴)
    const WBf = !hide && eq && eq.boots && D.ITEMS[eq.boots] && wornBoots(D.ITEMS[eq.boots], 'f', false);   // v252 세트 신발 앞모습
    const btfI = WBf ? WBf.im : !hide && eq && eq.boots && D.ITEMS[eq.boots] && imgOk('ic3_btf');   // v244 앞모습 신발 = 두 짝 앞모습 그림
    if (btfI) bootsPair(x, btfI, WBf ? WBf.nm : 'ic3_btf', WBf ? 0 : nOfIt(D.ITEMS[eq.boots]), 8.875 * k + PAD, k);
    const btNm2 = imgOk('ic3_bt') ? 'ic3_bt' : 'ic_bt', btI = !btfI && !hide && eq && eq.boots && D.ITEMS[eq.boots] && imgOk(btNm2);   // v244   // v101 신발 = 새 그림 (두 발에 하나씩 · 오른발은 뒤집어 앞코가 바깥쪽)
    if (btI) {
      const o = D.ITEMS[eq.boots], n = o.legend ? 9 : o.rare ? 10 + o.tier : o.tier, b = swBox(btI, n, btNm2), L = AV.legs(frame);
      let hh = 4.6 * k, ww = b.w * hh / b.h; if (ww > 5.4 * k) { ww = 5.4 * k; hh = b.h * ww / b.w; }
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      [[L.LF, 2.7, false], [L.RF, 3.3, true]].forEach(([F, dx, flip]) => {
        const cx = (F.x + dx) * k + PAD, by = (F.y + 3) * k, X = Math.round(cx - ww / 2), Y = Math.round(by - hh), W2 = Math.round(ww), H2 = Math.round(hh);
        if (flip) { x.save(); x.translate(X + W2, Y); x.scale(-1, 1); x.drawImage(btI, b.ox, b.y, b.w, b.h, 0, 0, W2, H2); x.restore(); }
        else x.drawImage(btI, b.ox, b.y, b.w, b.h, X, Y, W2, H2);
      });
    }
    const arI = false;   // v153 갑옷은 몸 그림에 직접 (bodyOf)   // v100 갑옷 = 새 그림 (몸통 위에 덮음)
    if (arI) {
      const a = D.ITEMS[eq.armor], n = a.legend ? 9 : a.rare ? 10 + a.tier : a.tier, b = swBox(arI, n, 'ic_ar');
      let ww = Math.min(14 * k, Math.max(11 * k, Math.round(b.w * 10.5 * k / b.h))), hh = Math.round(b.h * ww / b.w); if (hh > 12.5 * k) { hh = 12.5 * k; ww = Math.round(b.w * hh / b.h); }
      const cx = 8.875 * k + PAD, ty = 11.6 * k;
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(arI, b.ox, b.y, b.w, b.h, Math.round(cx - ww / 2), Math.round(ty), ww, Math.round(hh));
    }
    if (hwI) hwDraw(x, hwI, 'f', 8.875 * k + PAD, k, hwN, av && av.g);   // v153 얼굴이 보이는 새 투구
    else if (hmI) {
      const h = D.ITEMS[eq.helmet], n = h.legend ? 9 : h.rare ? 10 + h.tier : h.tier, b = swBox(hmI, n, 'ic_hm');
      const ww = Math.round(12 * k * HM_GROW), hh = Math.max(Math.round(11 * k * HM_GROW), Math.round(b.h * ww / b.w)), cx = 8.875 * k + PAD, by = 12.8 * k;
      hmDraw(x, hmI, b.ox, b.y, b.w, b.h, Math.round(cx - ww / 2), Math.round(by - hh), ww, hh, [5.5 * k + PAD, 6.5 * k, 12.5 * k + PAD, 10 * k]);   // v108 눈구멍 투명 · 조금 크게
    }
    if (swI && part !== 'noWp') {   // v101 손잡이를 손에 맞춰 쥐게 하고, 손은 무기 위에 다시 그려 '잡은' 모양으로 · v218 'noWp' = 무기 빼고 몸만 · 'wp' = 무기+쥔 손만 (팔과 함께 돌리려고)
      const n = WPK.one ? 0 : wp.legend ? 9 : wp.rare ? 10 + wp.tier : wp.tier, b = swBox(swI, n, wIc), [hc, gf] = WP_SZ[wp.look];
      const o = HAND[pose] || HAND[0], hx = (12.75 + o[0]) * k + PAD, hy = (18.5 + o[1]) * k;   // 무기 쥔 손의 가운데 (칸 → 그림 점)
      const hb = [Math.round(hx - 4 * k / 2), Math.round(hy - 4 * k / 2), 4 * k, 4 * k], [hc2, hx2] = mk(hb[2], hb[3]);
      hx2.drawImage(c, hb[0], hb[1], hb[2], hb[3], 0, 0, hb[2], hb[3]);   // 손 부분 따로 떠 두기
      let hh = hc * k, ww = Math.max(1, Math.round(b.w * hh / b.h)); if (ww > 13 * k) { hh = Math.round(hh * 13 * k / ww); ww = 13 * k; }   // 날개처럼 넓은 무기는 줄여서 얼굴을 덜 가리게
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      const ang = (WP_ANG[wp.look][pose] != null ? WP_ANG[wp.look][pose] : WP_ANG[wp.look][0]) * Math.PI / 180;   // 바깥쪽으로 비스듬히 (머리·얼굴을 가리지 않게)
      const [c3, x3] = part === 'wp' ? mk(c.width, c.height) : [c, x], xx = part === 'wp' ? x3 : x;
      xx.imageSmoothingEnabled = true; xx.imageSmoothingQuality = 'high';
      xx.save(); xx.translate(hx, hy); xx.rotate(ang); xx.drawImage(swI, b.ox, b.y, b.w, b.h, -ww / 2, -hh * gf, ww, hh); xx.restore();
      xx.imageSmoothingEnabled = false; xx.drawImage(hc2, hb[0], hb[1]);   // 손을 손잡이 위에
      if (part === 'wp') { const keys = Object.keys(avCache); if (keys.length > 240) delete avCache[keys[0]]; return (avCache[key] = c3); }
    } else if (part === 'wp') return (avCache[key] = mk(c.width, c.height)[0]);
    const keys = Object.keys(avCache); if (keys.length > 240) delete avCache[keys[0]];
    return (avCache[key] = c);
  }
  // 창에 쓰는 작은 그림 (아이템 아이콘): 장비는 그 장비만 따로 그려서 확대, 포션은 병 그림
  const icC = {}, IC4 = new Set('sw1 st1 hm1 ar1 bt1 rg1 sw1r st1r hm1r ar1r bt1r rg1r sw2 st2 hm2 ar2 bt2 rg2 sw2r st2r hm2r ar2r bt2r rg2r sw3 st3 hm3 ar3 bt3 rg3 sw3r st3r hm3r ar3r bt3r rg3r sw4 st4 hm4 ar4 bt4 rg4 sw4r st4r hm4r ar4r bt4r rg4r sw5 st5 hm5 ar5 bt5 rg5 sw5r st5r hm5r ar5r bt5r rg5r sw6 st6 hm6 ar6 bt6 rg6 sw6r st6r hm6r ar6r bt6r rg6r sw7 st7 hm7 ar7 bt7 rg7 sw7r st7r hm7r ar7r bt7r rg7r sw8 st8 hm8 ar8 bt8 rg8 sw8r st8r hm8r ar8r bt8r rg8r sw9 st9 hm9 ar9 bt9 rg9 sw9r st9r hm9r ar9r bt9r rg9r sw10 st10 hm10 ar10 bt10 rg10 rgKing arJJ btYi hmJR stIm swIm arSH rgWI swCR stCR hmCR arCR btCR rgCR swWH stWH hmWH arWH btWH rgWH swSG stSG hmSG arSG btSG rgSG swUI stUI hmUI arUI btUI rgUI swGY stGY hmGY arGY btGY rgGY swDR stDR hmDR arDR btDR rgDR swBK stBK hmBK arBK btBK rgBK hp1 mp1 hp2 mp2 hp3 mp3 hp4 mp4 hp5 mp5 hp6 mp6 hp7 mp7 hp8 mp8 hp9 mp9 scroll warp firework meteor'.split(' '));
  function itemImg(id) {
    const it = D.ITEMS[id]; if (!it) return '';
    if (it.naLook) return IMG_DIR + 'uq/' + it.naLook + '.webp?v=480';   // 일본·중국에서 얻은 투구·갑옷·신발 (natgear.js view)
    if (it.base) return itemImg(it.base);   // v60 장비 하나하나(g:…) 는 기본 장비 그림을 같이 씀
    if (it.matImg) return IMG_DIR + 'mat/' + it.matImg + '.webp?v=471';   // 채집물 (materials.js)
    if (it.wpt) return IMG_DIR + 'ic4/' + id + '.webp?v=479';   // 새 무기 13종류 (weapons.js)
    if (it.kingSword) return IMG_DIR + 'ic4/' + (window.GoRPGKingRoom ? 'king3' : 'king') + '.webp?v=430';
    if (it.slot === 'cape' || it.slot === 'belt' || it.slot === 'neck') return IMG_DIR + 'uq/' + id + '.webp?v=430';   // 시즌 2 망토·허리띠·목걸이 (기본·세트·고유 모두)
    if (it.art) return IMG_DIR + 'uq/' + it.art + '.webp?v=480';   // 조선·중국·일본 갑옷 (natgear.js · 명장의 것은 같은 그림)
    if (it.uq) return IMG_DIR + 'uq/' + id + '.webp?v=430';   // 시즌 2 고유 장비 (uniq.js)
    if (IC4.has(id)) return IMG_DIR + 'ic4/' + id + '.webp?v=' + (/(CR|WH|JJ|JR)$/.test(id) ? 550 : 407);   // v407 새 아바타 느낌의 아이템 그림 (192px · 아이템마다 한 장)
    if (it.icon79 || (D.ITEMS[it.base] || {}).icon79) {   // v151 따로 그린 아이콘 (광개토대왕의 반지 ic_rg_king · Gemini) — 그림이 있을 때만
      const nm = it.icon79 || D.ITEMS[it.base].icon79, im = img79(nm, () => { delete icC[id]; });   // v252 그림이 늦게 오면 임시 그림 기억을 지움
      if (im) { if (icC[nm]) return icC[nm]; const C = im.naturalWidth >= 128 ? 128 : 80, [c2, x2] = mk(C, C); x2.imageSmoothingEnabled = true; x2.imageSmoothingQuality = 'high'; x2.drawImage(im, 0, 0, C, C); return (icC[nm] = c2.toDataURL()); }   // v252 128px 아이콘은 그대로
    }
    if (it.kingSword) {   // v150 왕을 죽인 검: 평소 허술한 검 · 광개토대왕의 전당 안에서는 화려한 검 (선생님 Gemini 그림)
      const nm = window.GoRPGKingRoom ? 'ic_sw_holy' : 'ic_sw_king', im = imgOk(nm) || img79(nm);
      if (im) { if (icC[nm]) return icC[nm]; const [c2, x2] = mk(80, 80); x2.drawImage(im, 0, 0, 80, 80); return (icC[nm] = c2.toDataURL()); }
    }
    if (icC[id]) return icC[id];
    {   // v242 선생님 11/30 '아이템 그림 깔끔하고 세련되게': Gemini 새 아이콘 (img/ic2_*.webp · 128px 칸 · 가방·창 전용, 몸에 입은 모습은 아직 ic_*)
      const k2 = it.slot === 'weapon' ? (it.look === 'staff' ? 'ic2_st' : 'ic2_sw') : it.slot === 'helmet' ? 'ic2_hm' : it.slot === 'armor' ? 'ic2_ar' : it.slot === 'boots' ? 'ic2_bt' : it.slot === 'ring' ? 'ic2_rg' : it.stack ? 'ic2_pot' : '';
      const I2 = k2 && imgOk(k2);
      const n2 = !I2 ? -1 : it.slot ? (it.legend ? 9 : it.rare ? 10 + it.tier : it.tier) : it.kind === 'hp' ? it.tier : it.kind === 'mp' ? 9 + it.tier : it.kind === 'scroll' ? 18 : it.kind === 'firework' ? 19 : it.kind === 'warp' ? 20 : -1;
      if (n2 >= 0 && n2 * 128 < I2.naturalWidth) { const [c2, x2] = mk(128, 128); x2.imageSmoothingEnabled = true; x2.drawImage(I2, n2 * 128, 0, 128, 128, 0, 0, 128, 128); return (icC[id] = c2.toDataURL()); }
    }
    const S = 36, [c, x] = mk(S, S); x.imageSmoothingEnabled = false;
    const swI = it.slot === 'weapon' ? WP_IC[it.look] && imgOk(WP_IC[it.look]) : SLOT_IC[it.slot] && imgOk(SLOT_IC[it.slot]);   // v100 투구·갑옷·반지도   // v99 검 · v100 지팡이 19종 = 새 그림 (img/ic_sw.png · 80px 칸 19개: 1~10단계, 정예 1~9단계)
    if (swI) { const n = it.legend ? 9 : it.rare ? 10 + it.tier : it.tier, [c2, x2] = mk(80, 80); x2.drawImage(swI, n * 80, 0, 80, 80, 0, 0, 80, 80); return (icC[id] = c2.toDataURL()); }
    const poI = it.stack && imgOk('ic_pot'), pn = !poI ? -1 : it.kind === 'hp' ? it.tier : it.kind === 'mp' ? 9 + it.tier : it.kind === 'scroll' ? 18 : -1;   // v102 물약 18종·귀환 주문서 = 새 그림 (img/ic_pot.png · 80px 칸: 체력 1~9, 마나 1~9, 주문서)
    if (pn >= 0 && pn < 19) { const [c2, x2] = mk(80, 80); x2.drawImage(poI, pn * 80, 0, 80, 80, 0, 0, 80, 80); return (icC[id] = c2.toDataURL()); }
    const leg = it.legend && imgOk(it.slot === 'weapon' ? 'ic_leg_sw' : it.slot === 'armor' ? 'ic_leg_ar' : '');   // v60 전설 무기·갑옷 = Meshy 그림
    if (leg && !(it.slot === 'weapon' && it.look === 'staff')) { const k = Math.min((S - 2) / leg.naturalWidth, (S - 2) / leg.naturalHeight), ww = leg.naturalWidth * k, hh = leg.naturalHeight * k; x.imageSmoothingEnabled = true; x.drawImage(leg, (S - ww) / 2, (S - hh) / 2, ww, hh); return (icC[id] = c.toDataURL()); }
    if (it.stack) {
      const col = it.kind === 'hp' ? D.TIER[0] && ['#FF5A5F', '#FF8A3D', '#E8402A', '#FF6A8A', '#D2143A', '#B0102A', '#A040C0', '#FFB3D1', '#FF9A3D'][it.tier] : it.kind === 'mp' ? ['#4C7DFF', '#5AB8F5', '#2EC0B8', '#3E4AC0', '#2F55D9', '#7FA0FF', '#8A6AF0', '#BDE8FF', '#3BC8F5'][it.tier] : null;
      const p = (a, b, w, h, cc) => { x.fillStyle = cc; x.fillRect(a, b, w, h); };
      if (it.kind === 'meteor') { p(6, 20, 24, 12, '#1D2340'); p(8, 22, 20, 8, '#3A3450'); p(15, 4, 7, 20, '#1D2340'); p(16, 5, 5, 17, '#8A6CFF'); p(16, 5, 2, 17, '#C8B8FF'); p(9, 10, 6, 13, '#1D2340'); p(10, 11, 4, 11, '#4C7DFF'); p(22, 11, 6, 12, '#1D2340'); p(23, 12, 4, 10, '#B070FF'); return (icC[id] = c.toDataURL()); }   // v223 원석 (그림을 받기 전)
      if (it.kind === 'warp') { p(7, 8, 22, 22, '#1D2340'); p(9, 10, 18, 18, '#BFE8FF'); p(12, 13, 12, 12, '#3E7BE0'); p(14, 15, 8, 8, '#9AF0D4'); p(17, 11, 2, 16, '#FFD23F'); p(10, 18, 16, 2, '#FFD23F'); p(5, 6, 26, 5, '#1D2340'); p(6, 7, 24, 3, '#3E7BE0'); p(5, 29, 26, 5, '#1D2340'); p(6, 30, 24, 3, '#3E7BE0'); }
      else if (it.kind === 'firework') { p(15, 12, 7, 20, '#1D2340'); p(16, 13, 5, 18, '#E8402A'); p(16, 17, 5, 3, '#FFD23F'); p(16, 24, 5, 3, '#FFD23F'); p(17, 6, 3, 7, '#1D2340'); p(18, 3, 1, 4, '#FFE45C'); p(10, 3, 3, 3, '#FF6AB0'); p(23, 2, 3, 3, '#6CC4FF'); p(25, 8, 2, 2, '#9AF0D4'); p(9, 9, 2, 2, '#FFD23F'); }
      else if (it.kind === 'scroll') { p(7, 8, 22, 22, '#1D2340'); p(9, 10, 18, 18, '#F5E2B8'); p(11, 14, 14, 2, '#B8834A'); p(11, 18, 14, 2, '#B8834A'); p(11, 22, 10, 2, '#B8834A'); p(5, 6, 26, 5, '#1D2340'); p(6, 7, 24, 3, '#E8C07A'); p(22, 24, 6, 6, '#D2343A'); }
      else { p(13, 3, 10, 7, '#1D2340'); p(14, 4, 8, 5, '#C8A070'); p(15, 9, 6, 4, '#1D2340'); p(8, 12, 20, 21, '#1D2340'); p(10, 14, 16, 17, '#D9E4FF'); p(10, 19, 16, 12, col); p(10, 19, 16, 2, shade(col, 0.4)); p(12, 15, 3, 6, '#FFFFFF'); p(20, 26, 4, 3, shade(col, -0.3)); if (it.tier >= 3) { p(16, 22, 4, 4, '#FFFFFF'); } }
    } else {
      const eq = {}; eq[it.slot] = id;
      const g = gearCells(eq, 0); let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
      for (let y = 0; y < GH; y++) for (let i = 0; i < GW; i++) if (g[y][i]) { x0 = Math.min(x0, i); y0 = Math.min(y0, y); x1 = Math.max(x1, i); y1 = Math.max(y1, y); }
      if (it.slot === 'ring') { const t = D.TIER[it.tier]; x.fillStyle = '#1D2340'; x.beginPath(); x.arc(18, 20, 11, 0, Math.PI * 2); x.fill(); x.fillStyle = t.color; x.beginPath(); x.arc(18, 20, 9, 0, Math.PI * 2); x.fill(); x.fillStyle = '#1D2340'; x.beginPath(); x.arc(18, 20, 5, 0, Math.PI * 2); x.fill(); x.fillStyle = t.gem; x.fillRect(14, 4, 8, 8); x.fillStyle = '#FFFFFF'; x.fillRect(15, 5, 3, 3); }
      else {
        const bw = x1 - x0 + 3, bh = y1 - y0 + 3, k = Math.max(1, Math.floor(Math.min((S - 4) / bw, (S - 4) / bh))), ox = Math.floor((S - bw * k) / 2), oy = Math.floor((S - bh * k) / 2);
        const OUT = '#1D2340';
        for (let y = y0 - 1; y <= y1 + 1; y++) for (let i = x0 - 1; i <= x1 + 1; i++) {   // 테두리
          const on = g[y] && g[y][i]; if (on) continue;
          const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => g[y + b] && g[y + b][i + a]);
          if (nb) { x.fillStyle = OUT; x.fillRect(ox + (i - x0 + 1) * k, oy + (y - y0 + 1) * k, k, k); }
        }
        for (let y = y0; y <= y1; y++) for (let i = x0; i <= x1; i++) if (g[y][i]) { x.fillStyle = g[y][i]; x.fillRect(ox + (i - x0 + 1) * k, oy + (y - y0 + 1) * k, k, k); }
      }
    }
    return (icC[id] = c.toDataURL());
  }
  function itemIcon(id) {
    const it = D.ITEMS[id]; if (!it) return '';
    const t = it.slot ? D.TIER[it.tier] : { color: '#5A64A0', gem: '#FFFFFF' };
    const soft = c => /^#(F|E)[0-9A-F](F|E)[0-9A-F](F|E)[0-9A-F]$/i.test(c) ? '#8FD3FF' : c;   // v242 흰 테두리 → 하늘색
    return `<span class="rg-icw"><img class="rg-ic${it.rare ? ' rare' : ''}" style="--c:${soft(t.color)};--g:${soft(t.gem)}${(it.slot === 'weapon' && WP_IC[it.look] && imgOk(WP_IC[it.look])) || (SLOT_IC[it.slot] && imgOk(SLOT_IC[it.slot])) || (it.stack && imgOk('ic_pot')) || imgOk('ic2_sw') ? ';image-rendering:auto' : ''}" src="${itemImg(id)}" alt="">${it.en ? `<b class="rg-en">+${it.en}</b>` : ''}</span>`;
  }

  registerCustom([]);   // v150 사신의 땅 20장은 서버 지도 목록이 없어도(체험 모드) 늘 있게
  window.__GoRPGParts = { envSize, fig: { wornBoots, hwImg, nOfIt, HW_FIT, wpPick, swBox }, warm, VX, VY, VXf, VYf, RB_ART, warmNear, drawPic, registerCustom, arrivePos, gateAt, gatePos, dungeonAt, CUSTOM, previewMap, drawMapObj, texOf, moodOf, POND, DUNGEON, DUNGEON_KEYS, loadImages, imgOk, img79, getMap, solidAt, monSprite, avatarSprite, itemIcon, itemImg, seeded, clamp, rand, pick, dist, fmtN, shade, mk, MAPBY, SOLID, W, H, TS, SAVE_V, GAME };
})();
