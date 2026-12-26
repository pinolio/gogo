/*
 * gogo?gogo! — 6.25. 하늘 (예전 이름: 하늘 편대) (오락실 세로 비행기 슈팅처럼)
 *  - 혼자(쉬움·보통·어려움) · 한 기기 둘이서(협동) · 온라인 둘이서(협동), 최대 2명
 *  - 스테이지 1-1 ~ 1-10, 다 깨면 2-1 … 로 끝없이 이어짐(v464). 스테이지마다 적 편대가 몰려오다가 마지막에 보스가 나옴. 보스를 무찌르면 다음 스테이지
 *  - 스테이지가 올라갈수록 적 총알이 빨라짐 (settings.js 의 bulletBase · bulletStep)
 *  - v147 총알은 Z 를 누르는 동안(휴대폰은 저절로) · C = 로봇 변신 10초(돌아온 뒤 2분 쉼) · 비행기 = 일직선 총알+P 미사일, 로봇 = 부채꼴. 빨간(주황) 편대를 모두 잡거나 폭격기를 잡으면 P(파워)·B(폭탄)·★(점수) 아이템
 *  - 폭탄: 화면의 적 총알을 모두 지우고 적에게 큰 피해. 맞으면 목숨 -1, P 는 절반(반올림), 부활하면 폭탄 2개 (잠깐 무적)
 *  - v46: 비행기·적·보스 15개 = Meshy 3D 를 위에서 찍은 그림(img/). 그림을 못 받으면 예전 도트 그림으로
 *  - 온라인: 방장 기기가 적·총알·점수를 계산해서 보냄(초당 10번). 손님은 자기 비행기를 직접 움직이고,
 *    자기 화면에 보이는 총알에 맞았는지도 직접 판단해서 방장에게 알림 (끊김 때문에 억울하게 맞지 않게)
 */
(function () {
  'use strict';
  const S = window.GoSport, PX = window.GoPixel;
  const W = 480, H = 640, STEP = 1 / 60, SNAP_MS = 100, POS_MS = 50, SCROLL = 70;
  const cfg = () => window.GoSettings.get('sky') || {};
  const LVL = { easy: '쉬움', normal: '보통', hard: '어려움' };

  /* ---------- 스테이지 · 보스 ---------- */
  const ALLP = ['aimed', 'fan', 'ring', 'spiral', 'rain', 'wall', 'burst'];
  const STAGES = [
    { name: '푸른 바다', bg: 'ocean', pic: 'bg1', water: true, boss: { name: '회색 독수리', type: 'plane', color: '#7C8AA6', hw: 96, hh: 48, guns: [[-52, 12], [52, 12], [0, 40]], pats: ['aimed', 'fan'] } },
    { name: '산호섬', bg: 'islands', pic: 'bg2', water: true, boss: { name: '쌍둥이 매', type: 'plane', color: '#3E8F6E', hw: 112, hh: 52, guns: [[-74, 14], [74, 14], [-24, 36], [24, 36]], pats: ['fan', 'aimed', 'ring'] } },
    { name: '항구 도시', bg: 'coast', pic: 'bg3', water: true, boss: { name: '철갑 포함', type: 'ship', color: '#5B6678', hw: 62, hh: 118, guns: [[0, -64], [0, -14], [0, 36], [0, 84]], pats: ['ring', 'aimed', 'rain'] } },
    { name: '사막 협곡', bg: 'desert', pic: 'bg4', boss: { name: '모래 전갈 전차', type: 'tank', color: '#B5833A', hw: 86, hh: 74, guns: [[0, 30], [-56, -16], [56, -16]], pats: ['fan', 'spiral', 'aimed'] } },
    { name: '정글 강', bg: 'jungle', pic: 'bg5', boss: { name: '정글 비행정', type: 'plane', color: '#3A6B34', hw: 140, hh: 54, guns: [[-96, 10], [96, 10], [-44, 26], [44, 26], [0, 44]], pats: ['spiral', 'ring', 'rain', 'aimed'] } },
    { name: '눈 덮인 산맥', bg: 'snow', pic: 'bg6', boss: { name: '눈보라 포대', type: 'tank', color: '#7F93A8', hw: 100, hh: 80, guns: [[0, 34], [-64, -18], [64, -18], [-30, 50], [30, 50]], pats: ['wall', 'spiral', 'fan', 'aimed'] } },
    { name: '화산 지대', bg: 'lava', pic: 'bg7', boss: { name: '용암 거미 요새', type: 'fortress', color: '#7A2E2E', hw: 110, hh: 84, guns: [[0, 40], [-70, 0], [70, 0], [-40, -44], [40, -44]], pats: ['spiral', 'rain', 'ring', 'burst'] } },
    { name: '밤바다', bg: 'night', pic: 'bg8', water: true, boss: { name: '그림자 전함', type: 'ship', color: '#39425E', hw: 76, hh: 140, guns: [[0, -90], [0, -40], [0, 10], [0, 60], [0, 108]], pats: ['fan', 'spiral', 'wall', 'burst', 'aimed'] } },
    { name: '폭풍 구름', bg: 'storm', pic: 'bg9', boss: { name: '천둥 비행선', type: 'airship', color: '#6B5BA8', hw: 132, hh: 70, guns: [[-80, 30], [80, 30], [0, 66], [-40, 50], [40, 50]], pats: ['spiral', 'ring', 'rain', 'burst', 'wall'] } },
    { name: '하늘 요새', bg: 'sky', pic: 'bg10', boss: { name: '하늘 요새 고고', type: 'fortress', color: '#C8463C', hw: 152, hh: 100, guns: [[0, 56], [-100, 10], [100, 10], [-56, 40], [56, 40], [-120, -40], [120, -40]], pats: ALLP } }
  ];
  const stageOf = s => STAGES[Math.max(0, Math.min(STAGES.length - 1, s - 1))];
  const stageOk = s => Number.isInteger(s) && s >= 0 && s <= 999;   // v395 온라인 신호의 스테이지 번호 확인

  /* ---------- 작은 도구 ---------- */
  function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const fmtScore = n => String(Math.max(0, Math.round(n))).padStart(7, '0');

  /* ---------- 도트 그림 (왼쪽 반만 적고 좌우 대칭으로) ---------- */
  function sprite(half, pal, sc) {
    const rows = half.map(r => r + r.slice(0, -1).split('').reverse().join(''));
    const w = rows[0].length, h = rows.length;
    const c = document.createElement('canvas'); c.width = w * sc; c.height = h * sc;
    const g = c.getContext('2d');
    rows.forEach((r, y) => r.split('').forEach((ch, x) => { const col = pal[ch]; if (col) { g.fillStyle = col; g.fillRect(x * sc, y * sc, sc, sc); } }));
    return c;
  }
  const PLANE = ['.......o', '......ow', '......ob', '.....obc', '.....obc', 'o....obb', 'oo..obbb', 'obooobbb', 'obbbbbbb', 'oooobbbd', '....obbb', '.....obb', '....oobb', '...obbbb', '...ooooo'];
  const SMALL = ['...ooo', '...obb', 'oo.obb', 'obooob', 'obbbbb', 'ooobbc', '...obb', '....ob', '.....o'];
  const BOMBER = ['......ooo', '......obb', 'ooooooobb', 'obbbbbbbb', 'obbdbbbbb', 'ooobbbbbc', '..odo.obb', '..ooo.obb', '......obb', '.......ob', '........o'];
  /* v46 Meshy 그림 (img/*.png — Meshy 3D 비행기·보스 15개를 위에서 찍어 도트로). 못 불러오면 아래 도트 그림 */
  const IMGDIR = 'games/shooting/sky/img/', IMGV = 174, IMG = {};
  function img(n) { let i = IMG[n]; if (!i) { i = IMG[n] = new Image(); i.src = IMGDIR + n + '.png?v=' + IMGV; } return i.complete && i.naturalWidth ? i : null; }
  ['p0', 'p1', 'p0_tf', 'p1_tf', 'p0_robot', 'p1_robot', 'small', 'red', 'dive', 'bomber', 'big', 'tank', 'boat', 'item_p', 'item_b', 'item_star'].concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => 'boss' + n)).forEach(img);   // 미리 받기
  const SPR = {};
  function spr(name) {
    const mi = img(name); if (mi) return mi;
    if (SPR[name]) return SPR[name];
    const O = '#1D2340';
    const map = {
      p0: () => sprite(PLANE, { o: O, b: '#E8484E', d: '#A8282E', c: '#7FE3FF', w: '#FFFFFF' }, 2),
      p1: () => sprite(PLANE, { o: O, b: '#3C78F0', d: '#2445A8', c: '#FFE48A', w: '#FFFFFF' }, 2),
      small: () => sprite(SMALL, { o: O, b: '#8A9A5B', c: '#FFD23F' }, 2),
      red: () => sprite(SMALL, { o: O, b: '#FF8A3D', c: '#FFFFFF' }, 2),
      dive: () => sprite(SMALL, { o: O, b: '#9A6BD8', c: '#7FE3FF' }, 2),
      bomber: () => sprite(BOMBER, { o: O, b: '#6E7F8F', d: '#3E4A58', c: '#FFD23F' }, 2),
      big: () => sprite(BOMBER, { o: O, b: '#55663F', d: '#2E3A22', c: '#FF5A5F' }, 4)
    };
    return (SPR[name] = map[name]());
  }
  // 적 총알 그림 (k0 분홍 작은 알 · k1 주황 큰 알 · k2 하늘색 바늘)
  const BUL = {};
  // v147 선생님 그림을 보고 그린 내 총알(금빛 탄 + 빛 꼬리) · 미사일(흰 몸통 + 빨간 머리·날개). 2P 는 파란색
  const SHOTC = {};
  function shotImg(kind, o) {
    const key = kind + o; if (SHOTC[key]) return SHOTC[key];
    const c = document.createElement('canvas'), g = c.getContext('2d'), R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (kind === 'b') {
      c.width = 10; c.height = 24;
      const P = o ? { glow: 'rgba(120,200,255,', edge: '#1F5FB8', body: '#5FB6FF', hi: '#D8F0FF' } : { glow: 'rgba(255,200,40,', edge: '#B8600A', body: '#FFC232', hi: '#FFF6C8' };
      for (let y = 12; y < 24; y++) { const a = 0.55 * (1 - (y - 12) / 12); R(2, y, 6, 1, P.glow + (a * 0.5) + ')'); R(4, y, 2, 1, P.glow + a + ')'); }   // 빛 꼬리
      R(1, 1, 8, 13, P.glow + '0.28)'); R(0, 3, 10, 9, P.glow + '0.18)');   // 둘레 빛
      R(3, 2, 4, 11, P.edge); R(4, 1, 2, 1, P.edge);                      // 테두리
      R(4, 3, 2, 9, P.body); R(4, 2, 2, 1, P.hi); R(4, 3, 1, 8, P.hi);     // 몸통 · 반짝
      R(3, 12, 4, 1, P.edge);
    } else {
      c.width = 10; c.height = 22;
      const red = o ? '#2F6BE0' : '#E0402E', dk = o ? '#1C3F8A' : '#8E2418', wh = '#F4F8FF', sh = '#B8CCE4';
      R(4, 0, 2, 1, dk); R(3, 1, 4, 2, red); R(4, 1, 1, 2, '#FF9A8A');      // 머리
      R(2, 3, 6, 1, dk); R(3, 4, 4, 11, wh); R(6, 4, 1, 11, sh); R(2, 4, 1, 11, dk); R(7, 4, 1, 11, dk);   // 몸통
      R(3, 9, 4, 1, red);                                                 // 띠
      R(0, 13, 3, 4, red); R(7, 13, 3, 4, red); R(0, 16, 3, 1, dk); R(7, 16, 3, 1, dk);   // 날개
      R(3, 15, 4, 2, '#1D2340');                                          // 분사구
    }
    return (SHOTC[key] = c);
  }
  function bulletImg(k) {
    if (BUL[k]) return BUL[k];
    const r = k === 1 ? 7 : k === 2 ? 4 : 5, c = document.createElement('canvas'); c.width = c.height = r * 2 + 4;
    const g = c.getContext('2d'), m = r + 2;
    const col = k === 1 ? ['#FF9A3D', '#FFE0A0'] : k === 2 ? ['#3BC8F5', '#E6FAFF'] : ['#FF4F9A', '#FFE0F0'];
    g.fillStyle = '#1D2340'; g.beginPath(); g.arc(m, m, r + 1, 0, Math.PI * 2); g.fill();
    g.fillStyle = col[0]; g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = col[1]; g.beginPath(); g.arc(m, m, r * 0.5, 0, Math.PI * 2); g.fill();
    return (BUL[k] = c);
  }
  const BUL_R = [4, 6.5, 3.5];
  /* ---------- v435 3D 화면(sky3d.js) · 빛나는 총알 · 불덩이 폭발 ---------- */
  let g3P = null;
  function load3d(first) {   // 처음 게임 화면을 열 때만 받음. 안 되면 예전 2D 그림 그대로
    return g3P || (g3P = new Promise(ok => { if (window.GoSky3D) return ok(); const sc = document.createElement('script'); sc.src = 'games/shooting/sky/sky3d.js?v=465'; sc.onload = sc.onerror = ok; document.head.appendChild(sc); }).then(() => window.GoSky3D && window.GoSky3D.load(first)).catch(() => {}));
  }
  const G3 = () => window.GoSky3D, on3 = () => !!(window.GoSky3D && window.GoSky3D.ready());
  const BOOM = new Image(); BOOM.src = 'games/shooting/sky/m3/boom.webp?v=435';
  const GL = {};
  function hires(key, w, h, fn) { let c = GL[key]; if (c) return c; c = GL[key] = document.createElement('canvas'); const k = 4; c.width = w * k; c.height = h * k; c.w = w; c.h = h; const g = c.getContext('2d'); g.scale(k, k); g.translate(w / 2, h / 2); fn(g); return c; }
  const rad = (g, r, st) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); st.forEach(([a, c]) => q.addColorStop(a, c)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); };
  function orb(k) {   // 적 총알: 어두운 테두리 + 색 공 + 흰 심 (어느 지도에서나 잘 보이게)
    const c = [['255,60,150', '#FF3D94', '#8A0F4E'], ['255,140,40', '#FF8A24', '#8A3A08'], ['50,200,255', '#22B8F5', '#0B4E86']][k] || ['255,60,150', '#FF3D94', '#8A0F4E'], r = [5.4, 7.8, 4.6][k] || 5.4;
    return hires('o' + k, r * 5, r * 5, g => { rad(g, r * 2.4, [[0, 'rgba(' + c[0] + ',.75)'], [0.45, 'rgba(' + c[0] + ',.4)'], [1, 'rgba(' + c[0] + ',0)']]); g.fillStyle = '#12142C'; g.beginPath(); g.arc(0, 0, r + 1.1, 0, Math.PI * 2); g.fill(); const q = g.createRadialGradient(-r * 0.35, -r * 0.4, 0, 0, 0, r); q.addColorStop(0, '#FFFFFF'); q.addColorStop(0.36, '#FFF4FA'); q.addColorStop(0.62, c[1]); q.addColorStop(1, c[2]); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); });
  }
  function bolt3(o) {   // 내 총알: 길쭉한 빛
    return hires('s' + o, 18, 40, g => { const a = o ? '90,180,255' : '255,180,40'; g.save(); g.scale(0.42, 1); rad(g, 20, [[0, 'rgba(' + a + ',.95)'], [0.5, 'rgba(' + a + ',.38)'], [1, 'rgba(' + a + ',0)']]); g.restore(); const q = g.createLinearGradient(0, -13, 0, 15); q.addColorStop(0, '#FFFFFF'); q.addColorStop(0.45, o ? '#D4F0FF' : '#FFF3B8'); q.addColorStop(1, 'rgba(' + a + ',0)'); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, 2.3, 14, 0, 0, Math.PI * 2); g.fill(); });
  }
  function missile3(o) {
    return hires('m' + o, 16, 28, g => { const q = g.createLinearGradient(-3, 0, 3, 0); q.addColorStop(0, '#8FA2C0'); q.addColorStop(0.35, '#FFFFFF'); q.addColorStop(1, '#6E7F9E'); const red = o ? '#2F6BE0' : '#E0402E', dk = o ? '#173C8A' : '#8E1A10'; g.fillStyle = dk; g.beginPath(); g.moveTo(-3, 3); g.lineTo(-7, 11); g.lineTo(7, 11); g.lineTo(3, 3); g.fill(); g.fillStyle = red; g.beginPath(); g.moveTo(-2.6, 4); g.lineTo(-6, 10); g.lineTo(6, 10); g.lineTo(2.6, 4); g.fill(); g.fillStyle = q; g.fillRect(-2.7, -7, 5.4, 18); g.fillStyle = red; g.beginPath(); g.moveTo(-2.7, -7); g.quadraticCurveTo(-2, -12, 0, -13); g.quadraticCurveTo(2, -12, 2.7, -7); g.fill(); g.fillRect(-2.7, 0, 5.4, 1.8); });
  }
  const glowDot = c => hires('g' + c, 40, 40, g => rad(g, 20, [[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(' + c + ',.9)'], [0.5, 'rgba(' + c + ',.3)'], [1, 'rgba(' + c + ',0)']]));
  const puff = d => hires('p' + d, 40, 40, g => { rad(g, 20, d ? [[0, 'rgba(38,34,44,.85)'], [0.6, 'rgba(34,32,42,.45)'], [1, 'rgba(34,32,42,0)']] : [[0, 'rgba(245,248,255,.85)'], [0.6, 'rgba(225,233,248,.4)'], [1, 'rgba(225,233,248,0)']]); });
  const put = (ctx, im, x, y, k, rot) => { if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(im, -im.w * k / 2, -im.h * k / 2, im.w * k, im.h * k); ctx.restore(); } else ctx.drawImage(im, x - im.w * k / 2, y - im.h * k / 2, im.w * k, im.h * k); };
  function fireball(ctx, x, y, r, k, rot) {   // k 0~1 = 폭발이 지나간 만큼
    if (!BOOM.naturalWidth) return; const S0 = BOOM.naturalWidth / 5, f = clamp(Math.floor(k * 25), 0, 24); ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(BOOM, (f % 5) * S0, Math.floor(f / 5) * S0, S0, S0, -r, -r, r * 2, r * 2); ctx.restore();
  }

  /* ---------- 배경 (위에서 아래로 흐르는 땅·바다, 세로로 이어지는 그림) ---------- */
  const BGC = {};
  function bgTile(theme) {
    if (BGC[theme]) return BGC[theme];
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), r = rng(theme.length * 977 + theme.charCodeAt(0) * 31);
    const wrap = fn => [-H, 0, H].forEach(oy => { g.save(); g.translate(0, oy); fn(); g.restore(); });
    const blob = (x, y, rad, col, n) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = r() * rad * 0.6; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rad * (0.45 + r() * 0.4), 0, Math.PI * 2); g.fill(); } };
    const sparkle = (n, cols) => { for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, col = cols[i % cols.length], l = 4 + r() * 10; wrap(() => { g.fillStyle = col; g.fillRect(x, y, l, 2); }); } };
    const base = { ocean: '#1E5FA8', islands: '#1E6AAE', coast: '#1E62A6', desert: '#D9B46C', jungle: '#2F7A3A', snow: '#E4ECF4', lava: '#2E2424', night: '#0F1E44', storm: '#3C4468', sky: '#5C7BD9' }[theme] || '#1E5FA8';
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const sine = (amp, per, ph, x0) => y => x0 + amp * Math.sin((y / H) * Math.PI * 2 * per + ph);
    const band = (fx, w, col) => { g.fillStyle = col; for (let y = 0; y < H; y += 4) { const x = fx(y); g.fillRect(x - w / 2, y, w, 4); } };
    if (theme === 'ocean' || theme === 'islands' || theme === 'coast' || theme === 'night') sparkle(theme === 'night' ? 120 : 200, theme === 'night' ? ['#22407A', '#2A4A88', '#9FB8F0'] : ['#2F7AC4', '#4A90D8', '#8CC0F0']);
    if (theme === 'islands') {
      for (let i = 0; i < 5; i++) {
        const x = 40 + r() * (W - 80), y = r() * H, rad = 34 + r() * 30;
        wrap(() => { blob(x, y, rad + 10, '#E8D59A', 9); blob(x, y, rad, '#4FA35A', 9); blob(x, y, rad * 0.6, '#3A8A46', 5); });
      }
    }
    if (theme === 'coast') {
      const shore = sine(24, 2, 0.6, 150);
      for (let y = 0; y < H; y += 4) { const x = shore(y); g.fillStyle = '#E8D59A'; g.fillRect(0, y, x + 10, 4); g.fillStyle = '#7FA35A'; g.fillRect(0, y, x, 4); }
      g.fillStyle = '#6A6A6A'; for (let y = 0; y < H; y += 80) g.fillRect(0, y, 120, 6);
      g.fillRect(60, 0, 6, H);
      for (let i = 0; i < 40; i++) { const x = 4 + r() * 100, y = r() * H, w = 12 + r() * 16, h = 12 + r() * 18; if (Math.abs(x - 60) < 18) continue; wrap(() => { g.fillStyle = '#4A4A58'; g.fillRect(x + 3, y + 3, w, h); g.fillStyle = ['#C8B8A0', '#A89888', '#D86A5A', '#8A9AB0'][i % 4]; g.fillRect(x, y, w, h); }); }
      for (let i = 0; i < 4; i++) { const y = r() * H; wrap(() => { g.fillStyle = '#5A5A62'; g.fillRect(shore(y) - 8, y, 70, 10); }); }
    }
    if (theme === 'desert') {
      for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, w = 50 + r() * 70; wrap(() => { g.strokeStyle = '#C49A52'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, w, 14, 0, Math.PI, Math.PI * 2); g.stroke(); }); }
      const can = sine(60, 1, 0, 240); band(can, 70, '#B88A4A'); band(can, 40, '#9C7038');
      for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * H; wrap(() => blob(x, y, 10 + r() * 10, '#9C7A4A', 3)); }
    }
    if (theme === 'jungle') {
      const riv = sine(90, 1, 0, W / 2); band(riv, 80, '#8A6A3A'); band(riv, 62, '#3A78B8'); band(riv, 20, '#4A8AC8');
      for (let i = 0; i < 160; i++) { const x = r() * W, y = r() * H; if (Math.abs(x - riv(y)) < 52) continue; wrap(() => { g.fillStyle = i % 3 ? '#256A2E' : '#3E9446'; g.beginPath(); g.arc(x, y, 9 + r() * 9, 0, Math.PI * 2); g.fill(); }); }
    }
    if (theme === 'snow') {
      for (let i = 0; i < 18; i++) { const x = r() * W, y = r() * H, s = 40 + r() * 50; wrap(() => { g.fillStyle = '#9AA8B8'; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.8, y + s * 0.4); g.lineTo(x - s * 0.8, y + s * 0.4); g.fill(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.3, y - s * 0.45); g.lineTo(x - s * 0.3, y - s * 0.45); g.fill(); }); }
      for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H; wrap(() => { g.fillStyle = '#3E6A5A'; g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 6, y + 6); g.lineTo(x - 6, y + 6); g.fill(); }); }
    }
    if (theme === 'lava') {
      for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H; wrap(() => blob(x, y, 14 + r() * 16, '#43312E', 4)); }
      const lv = sine(80, 1, 1.2, 180), lv2 = sine(50, 2, 0, 360);
      band(lv, 40, '#C83A1A'); band(lv, 24, '#FF7A2A'); band(lv, 8, '#FFD23F');
      band(lv2, 22, '#C83A1A'); band(lv2, 10, '#FF9A3D');
    }
    if (theme === 'storm') { for (let i = 0; i < 24; i++) { const x = r() * W, y = r() * H; wrap(() => blob(x, y, 40 + r() * 40, i % 2 ? '#2E3456' : '#4A5278', 6)); } }
    if (theme === 'sky') { for (let i = 0; i < 22; i++) { const x = r() * W, y = r() * H; wrap(() => blob(x, y, 30 + r() * 40, i % 3 ? '#8FA8EE' : '#F2B8C8', 6)); } }
    return (BGC[theme] = c);
  }
  const BGP = {};
  function bgPic(n) { let i = BGP[n]; if (!i) { i = BGP[n] = new Image(); i.src = IMGDIR + n + '.jpg?v=' + IMGV; } return i.complete && i.naturalWidth ? i : null; }
  STAGES.forEach(t => t.pic && bgPic(t.pic));   // 미리 받기
  const CLOUDS = Array.from({ length: 6 }, (_, i) => ({ x: (i * 157) % W, y: (i * 233) % H, s: 30 + (i * 37) % 40 }));
  function openSea(ctx, scroll, y) {   // v464 땅의 끝(y) 위쪽은 넓은 바다 (2D 화면용)
    const t = bgPic('bg1') || bgTile('ocean'), off = scroll % H, e = x => y - 26 + 13 * Math.sin(x * 0.021 + 1) + 7 * Math.sin(x * 0.057);
    const edge = dy => { ctx.beginPath(); ctx.moveTo(0, -20); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, e(x) + dy); ctx.lineTo(W, -20); ctx.closePath(); };
    ctx.save(); [[26, '#E8D59A'], [12, '#DDF6F4'], [5, '#4FC4CE']].forEach(([dy, c]) => { ctx.fillStyle = c; edge(dy); ctx.fill(); });
    edge(0); ctx.clip(); ctx.drawImage(t, 0, off - H, W, H); ctx.drawImage(t, 0, off, W, H); ctx.restore();
  }
  function drawBg(ctx, stage, scroll, sea) {
    const st = stageOf(stage), off = scroll % H;
    const pic = st.pic ? bgPic(st.pic) : null; /* v147 선생님 배경 그림(없으면 코드 배경) */
    const t = pic || bgTile(st.bg);
    ctx.drawImage(t, 0, off - H, W, H); ctx.drawImage(t, 0, off, W, H);
    if (sea != null && st.bg === 'coast') openSea(ctx, scroll, sea);
    if (pic) return; /* 그림에 구름이 이미 있어 코드 구름은 그리지 않음 */
    const theme = st.bg;
    ctx.save(); ctx.globalAlpha = theme === 'storm' ? 0.35 : 0.2; ctx.fillStyle = theme === 'storm' ? '#1A1E36' : '#FFFFFF';
    CLOUDS.forEach(c => {
      const y = ((c.y + scroll * 1.8) % (H + 200)) - 100;
      ctx.beginPath(); ctx.arc(c.x, y, c.s, 0, Math.PI * 2); ctx.arc(c.x + c.s * 0.9, y + 8, c.s * 0.8, 0, Math.PI * 2); ctx.arc(c.x - c.s * 0.8, y + 10, c.s * 0.7, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    if (theme === 'night') { ctx.fillStyle = 'rgba(8,10,30,.25)'; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- 그리기: 비행기 · 적 · 보스 ---------- */
  function drawPlane(ctx, slot, x, y, blink, t, fm, bank) {
    if (blink && Math.floor(t * 12) % 2) return;
    const fi = fm ? img('p' + slot + (fm === 2 ? '_robot' : '_tf')) : null;   // v147 변신: 1·3 = 변신 중, 2 = 로봇
    if (fi) { ctx.drawImage(fi, Math.round(x - fi.width / 2), Math.round(y - fi.height / 2)); return; }
    const im = spr('p' + slot), bk = bank || 0;
    ctx.save(); ctx.globalAlpha = 0.28; ctx.drawImage(shadowOf(im), Math.round(x - im.width / 2 + 16), Math.round(y - im.height / 2 + 26)); ctx.restore();   // v173 바다·땅 위 그림자
    flame(ctx, x - 6, y + im.height / 2 - 6, 5, 12, t); flame(ctx, x + 6, y + im.height / 2 - 6, 5, 12, t + 0.3);   // v173 엔진 불꽃
    ctx.save(); ctx.translate(x, y); ctx.rotate(bk * 0.14); ctx.scale(1 - 0.22 * Math.abs(bk), 1);   // v173 옆으로 갈 때 기울기
    ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore();
    if (true) return;
    ctx.fillStyle = Math.floor(t * 20) % 2 ? '#FFD23F' : '#FF9A3D';   // 엔진 불꽃
    ctx.fillRect(Math.round(x - 2), Math.round(y + im.height / 2 - 1), 4, 4 + (Math.floor(t * 20) % 2) * 2);
  }
  function drawGround(ctx, e, water, t) {
    const gi = img(water ? 'boat' : 'tank');   // v147 선생님 그림 (전차 = 포신이 오른쪽 → 비행기 쪽으로 통째로 돌림 · 배 = 그대로)
    if (gi) {
      ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y));
      if (!water) ctx.rotate((e.aim || 0) + Math.PI / 2);
      ctx.drawImage(gi, -Math.round(gi.width / 2), -Math.round(gi.height / 2));
      if (e.flash > 0) { ctx.globalAlpha = 0.6; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(gi, -Math.round(gi.width / 2), -Math.round(gi.height / 2)); }
      ctx.restore(); return;
    }
    ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y));
    if (water) {
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-10, 20, 20, 10);
      ctx.fillStyle = '#1D2340'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.flash > 0 ? '#FFFFFF' : '#6E7480'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9AA0AC'; ctx.fillRect(-5, -10, 10, 14);
    } else {
      ctx.fillStyle = '#1D2340'; ctx.fillRect(-15, -17, 30, 34);
      ctx.fillStyle = '#3A3A30'; ctx.fillRect(-14, -16, 7, 32); ctx.fillRect(7, -16, 7, 32);
      ctx.fillStyle = e.flash > 0 ? '#FFFFFF' : '#7A7A4A'; ctx.fillRect(-8, -13, 16, 26);
    }
    // 포탑 (가까운 비행기를 바라봄)
    ctx.rotate(e.aim || 0);
    ctx.fillStyle = '#1D2340'; ctx.fillRect(-2, 0, 4, 16);
    ctx.fillStyle = e.flash > 0 ? '#FFFFFF' : '#B8B090'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawEnemy(ctx, e, t) {
    const name = e.type === 'sweep' ? (e.red ? 'red' : 'small') : e.type === 'dive' ? 'dive' : e.type === 'bomber' ? 'bomber' : e.type === 'big' ? 'big' : 'small';
    const im = spr(name);
    // v173 날아가는 방향으로 머리를 돌리고(부드럽게), 옆으로 갈 때 기울고, 아래에 그림자
    const vx = e.vx_ || 0, vy = e.vy_ || 0, sp = Math.hypot(vx, vy), want = sp > 25 ? clamp(Math.atan2(vy, vx) - Math.PI / 2, -1.1, 1.1) : 0;
    e.rot = (e.rot || 0) + (want - (e.rot || 0)) * 0.12; const bank = clamp(vx / 160, -1, 1);
    ctx.save(); ctx.globalAlpha = 0.25; ctx.translate(e.x + 14, e.y + 24); ctx.rotate(e.rot); ctx.drawImage(shadowOf(im), -im.width / 2, -im.height / 2); ctx.restore();
    if (e.type === 'big' || e.type === 'bomber') { flame(ctx, e.x - im.width * 0.18, e.y - im.height / 2 + 4, 5, -10, t || 0); flame(ctx, e.x + im.width * 0.18, e.y - im.height / 2 + 4, 5, -10, (t || 0) + 0.2); }
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); ctx.scale(1 - 0.2 * Math.abs(bank), 1);
    ctx.drawImage(im, -im.width / 2, -im.height / 2);
    if (e.flash > 0) { ctx.globalAlpha = 0.6; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(im, -im.width / 2, -im.height / 2); }
    ctx.restore();
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    r = clamp(Math.round(r * k), 0, 255); g = clamp(Math.round(g * k), 0, 255); b = clamp(Math.round(b * k), 0, 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  /* v173 움직임 꾸미기 (선생님 11/22: 부드러운 무빙 · 총 · 미사일 · 적 움직임) */
  const SHADOW = new Map();
  function shadowOf(im) {   // 그림의 검은 그림자 (한 번만 만들어 둠 · 휴대폰 사파리도 되게 filter 안 씀)
    let c = SHADOW.get(im); if (c) return c;
    c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d');
    g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0A1020'; g.fillRect(0, 0, c.width, c.height); SHADOW.set(im, c); return c;
  }
  function flame(ctx, x, y, w, len, t) {   // 엔진 불꽃 (깜빡임)
    const f = 0.75 + 0.25 * Math.sin(t * 60), L = len * f;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x, y, x, y + L); g.addColorStop(0, 'rgba(255,255,220,.95)'); g.addColorStop(0.35, 'rgba(255,190,60,.85)'); g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.quadraticCurveTo(x, y + L * 1.3, x + w / 2, y); ctx.fill(); ctx.restore();
  }
  function drawBoss(ctx, b, def, t, aimAng) {
    const bi = img('boss' + (STAGES.findIndex(s => s.boss === def) + 1));
    if (bi) {   // Meshy 보스 그림 + 맞으면 하얗게 번쩍 + 총구
      const O = '#1D2340', bob = Math.sin(t * 2) * 2;
      ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y + bob));
      ctx.globalAlpha = 0.25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(10, 18, bi.width * 0.42, bi.height * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;   // 그림자
      ctx.drawImage(bi, -Math.round(bi.width / 2), -Math.round(bi.height / 2));
      if (b.flash > 0) { ctx.globalAlpha = 0.65; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(bi, -Math.round(bi.width / 2), -Math.round(bi.height / 2)); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
      def.guns.forEach(([gx, gy]) => {
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(aimAng - Math.PI / 2); ctx.fillStyle = O; ctx.fillRect(-2.5, 0, 5, 15); ctx.restore();
        ctx.fillStyle = b.flash > 0 ? '#FFFFFF' : '#C8C8D8'; ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.stroke();
      });
      ctx.restore(); return;
    }
    const c = b.flash > 0 ? '#FFFFFF' : def.color, d = shade(def.color, 0.6), l = shade(def.color, 1.3), O = '#1D2340', hw = def.hw, hh = def.hh;
    ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y));
    ctx.lineWidth = 3; ctx.strokeStyle = O;
    const path = (pts, fill) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
    if (def.type === 'plane') {
      path([[-hw, -6], [-hw * 0.2, -hh * 0.5], [hw * 0.2, -hh * 0.5], [hw, -6], [hw * 0.9, 12], [-hw * 0.9, 12]], c);       // 날개
      path([[-hw * 0.35, -hh], [hw * 0.35, -hh], [hw * 0.2, -hh * 0.7], [-hw * 0.2, -hh * 0.7]], d);                          // 꼬리날개
      path([[-16, -hh * 0.95], [16, -hh * 0.95], [20, hh * 0.6], [0, hh], [-20, hh * 0.6]], l);                                 // 몸통
      [-0.62, -0.3, 0.3, 0.62].forEach(k => { ctx.fillStyle = d; ctx.fillRect(hw * k - 8, -16, 16, 34); ctx.strokeRect(hw * k - 8, -16, 16, 34); ctx.fillStyle = Math.floor(t * 30) % 2 ? '#CFD6E8' : '#8A93C0'; ctx.fillRect(hw * k - 12, 18, 24, 3); });
      ctx.fillStyle = '#7FE3FF'; ctx.fillRect(-7, hh * 0.25, 14, 14); ctx.strokeRect(-7, hh * 0.25, 14, 14);
    } else if (def.type === 'ship') {
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-hw * 0.7, hh * 0.85, hw * 1.4, 24);
      path([[0, -hh], [hw * 0.8, -hh * 0.6], [hw, 0], [hw * 0.8, hh * 0.85], [0, hh], [-hw * 0.8, hh * 0.85], [-hw, 0], [-hw * 0.8, -hh * 0.6]], c);
      path([[-hw * 0.55, -hh * 0.55], [hw * 0.55, -hh * 0.55], [hw * 0.6, hh * 0.7], [-hw * 0.6, hh * 0.7]], d);
      ctx.fillStyle = l; ctx.fillRect(-hw * 0.3, -hh * 0.2, hw * 0.6, hh * 0.35); ctx.strokeRect(-hw * 0.3, -hh * 0.2, hw * 0.6, hh * 0.35);
    } else if (def.type === 'tank') {
      ctx.fillStyle = '#2E2E2A'; ctx.fillRect(-hw, -hh, hw * 0.4, hh * 2); ctx.fillRect(hw * 0.6, -hh, hw * 0.4, hh * 2); ctx.strokeRect(-hw, -hh, hw * 0.4, hh * 2); ctx.strokeRect(hw * 0.6, -hh, hw * 0.4, hh * 2);
      ctx.fillStyle = '#55554A'; for (let y = -hh + ((t * 60) % 14); y < hh; y += 14) { ctx.fillRect(-hw + 2, y, hw * 0.4 - 4, 5); ctx.fillRect(hw * 0.6 + 2, y, hw * 0.4 - 4, 5); }
      path([[-hw * 0.65, -hh * 0.85], [hw * 0.65, -hh * 0.85], [hw * 0.7, hh * 0.85], [-hw * 0.7, hh * 0.85]], c);
      ctx.fillStyle = d; ctx.beginPath(); ctx.arc(0, 0, hw * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (def.type === 'airship') {
      ctx.fillStyle = d; ctx.beginPath(); ctx.ellipse(0, 0, hw, hh * 0.75, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, -6, hw * 0.92, hh * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = l; for (let i = -3; i <= 3; i++) ctx.fillRect(i * hw * 0.25 - 3, -hh * 0.55, 6, hh * 1.0);
      path([[-hw * 0.3, hh * 0.5], [hw * 0.3, hh * 0.5], [hw * 0.22, hh], [-hw * 0.22, hh]], shade(def.color, 0.45));
      if (Math.floor(t * 3) % 4 === 0) { ctx.strokeStyle = '#FFE48A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-hw * 0.6, -hh * 0.2); ctx.lineTo(-hw * 0.5, 0); ctx.lineTo(-hw * 0.62, 10); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 3; }
    } else {   // fortress
      const pts = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; pts.push([Math.cos(a) * hw, Math.sin(a) * hh]); }
      path(pts, c);
      const pts2 = pts.map(([x, y]) => [x * 0.7, y * 0.7]); path(pts2, d);
      ctx.fillStyle = l; ctx.fillRect(-hw * 0.9, -6, hw * 1.8, 12); ctx.strokeRect(-hw * 0.9, -6, hw * 1.8, 12);
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.fillStyle = `rgba(255,${Math.round(90 + pulse * 120)},60,1)`; ctx.beginPath(); ctx.arc(0, 0, 16 + pulse * 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // 포탑
    def.guns.forEach(([gx, gy]) => {
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(aimAng - Math.PI / 2);
      ctx.fillStyle = O; ctx.fillRect(-3, 0, 6, 18);
      ctx.restore();
      ctx.fillStyle = b.flash > 0 ? '#FFFFFF' : '#C8C8D8'; ctx.beginPath(); ctx.arc(gx, gy, 8, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.stroke();
    });
    ctx.restore();
  }
  const nugget = () => hires('gold', 26, 24, g => {   // v447 금덩어리 (3D 를 못 쓰는 기기용 그림)
    const poly = (c, a) => { g.fillStyle = c; g.beginPath(); a.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); };
    poly('#3A2408', [[-10, 1], [-7, -7], [0, -10], [7, -8], [11, -1], [8, 7], [0, 9], [-8, 7]]);
    poly('#F2A91E', [[-8.5, 1], [-6, -5.8], [0, -8.4], [6, -6.6], [9.3, -0.8], [6.8, 5.8], [0, 7.4], [-6.8, 5.8]]);
    poly('#FFD84A', [[-8.5, 1], [-6, -5.8], [0, -8.4], [2, -2], [-3, 2]]); poly('#FFF3B0', [[-6, -5.8], [0, -8.4], [-1, -4], [-4, -2.6]]); poly('#C97A0C', [[2, -2], [9.3, -0.8], [6.8, 5.8], [0, 7.4], [1, 2]]);
  });
  function drawItem(ctx, it, t) {
    const x = Math.round(it.x), y = Math.round(it.y), bob = Math.sin(t * 6 + it.id) * 2;
    if (it.k === 'gold') { put(ctx, nugget(), it.x, it.y, 0.95 + 0.06 * Math.sin(t * 9 + it.id), Math.sin(t * 4 + it.id) * 0.35); return; }
    const ii = img(it.k === 'P' ? 'item_p' : it.k === 'B' ? 'item_b' : 'item_star');   // v147 선생님 그림 (P 는 반짝반짝)
    if (ii) {
      ctx.save(); ctx.translate(x, y + bob);
      ctx.drawImage(ii, -Math.round(ii.width / 2), -Math.round(ii.height / 2));
      if (it.k === 'P' && Math.floor(t * 6) % 2) { ctx.globalAlpha = 0.45; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(ii, -Math.round(ii.width / 2), -Math.round(ii.height / 2)); }
      ctx.restore(); return;
    }
    ctx.save(); ctx.translate(x, y + bob);
    if (it.k === 'star') {
      ctx.fillStyle = '#1D2340'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 6 : 13; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFD23F'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 4.5 : 10.5; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#1D2340'; ctx.fillRect(-12, -11, 24, 22);
      ctx.fillStyle = it.k === 'P' ? (Math.floor(t * 6) % 2 ? '#FF5A5F' : '#FF9A3D') : '#3DDC84'; ctx.fillRect(-10, -9, 20, 18);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 15px Galmuri11, Pretendard, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.k, 0, 1);
    }
    ctx.restore();
  }

  /* ---------- 썸네일 ---------- */
  function thumbDraw(ctx) {
    drawBg(ctx, 2, 120);
    drawBoss(ctx, { x: W / 2, y: 130, flash: 0 }, STAGES[1].boss, 0.2, Math.PI / 2);
    [[120, 300], [170, 270], [320, 290], [370, 320]].forEach(([x, y], i) => drawEnemy(ctx, { type: i % 2 ? 'sweep' : 'line', red: i % 2, x, y, flash: 0 }));
    for (let i = 0; i < 18; i++) { const a = Math.PI / 2 + (i - 8.5) * 0.12, im = bulletImg(i % 3 === 0 ? 1 : 0); ctx.drawImage(im, W / 2 + Math.cos(a) * (120 + i * 6) - im.width / 2, 170 + Math.sin(a) * (120 + i * 6) - im.height / 2); }
    ctx.fillStyle = '#FFE48A'; for (let i = 0; i < 5; i++) { ctx.fillRect(196, 470 - i * 46, 4, 18); ctx.fillRect(220, 470 - i * 46, 4, 18); ctx.fillRect(260, 470 - i * 46, 4, 18); ctx.fillRect(284, 470 - i * 46, 4, 18); }
    drawPlane(ctx, 0, 210, 540, false, 0); drawPlane(ctx, 1, 274, 560, false, 0.05);
  }


  /* ---------- v148 화면 꾸미기 (선생님 시안: 보라 테두리 · 금빛 점수 · P 카드 4장 · 폭탄 그림) ---------- */
  const UIF = 'Galmuri11, sans-serif';
  function otext(ctx, s, x, y, size, fill, align, lw) {   // 굵은 남색 테두리 글자
    ctx.save(); ctx.font = '700 ' + size + 'px ' + UIF; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#141833'; ctx.lineWidth = lw || Math.max(3, size / 5); ctx.strokeText(s, x, y);
    if (Array.isArray(fill)) { const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2); fill.forEach((c, i) => g.addColorStop(i / (fill.length - 1), c)); ctx.fillStyle = g; } else ctx.fillStyle = fill;
    ctx.fillText(s, x, y); const w = ctx.measureText(s).width; ctx.restore(); return w;
  }
  function uiFrame(ctx) {   // 보라 테두리 + 네 귀퉁이 못
    ctx.save();
    ctx.fillStyle = '#2A1A5A'; ctx.fillRect(0, 0, W, 9); ctx.fillRect(0, H - 9, W, 9); ctx.fillRect(0, 0, 9, H); ctx.fillRect(W - 9, 0, 9, H);
    ctx.fillStyle = '#8E62EE'; ctx.fillRect(1, 1, W - 2, 6); ctx.fillRect(1, H - 7, W - 2, 6); ctx.fillRect(1, 1, 6, H - 2); ctx.fillRect(W - 7, 1, 6, H - 2);
    ctx.fillStyle = '#B9A0FF'; ctx.fillRect(1, 1, W - 2, 2); ctx.fillRect(1, 1, 2, H - 2);
    ctx.strokeStyle = '#141833'; ctx.lineWidth = 2; ctx.strokeRect(8, 8, W - 16, H - 16);
    [[5, 5], [W - 5, 5], [5, H - 5], [W - 5, H - 5]].forEach(([x, y]) => { ctx.fillStyle = '#4B2E9E'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#D8C8FF'; ctx.fillRect(x - 2, y - 2, 2, 2); });
    ctx.restore();
  }
  function uiCard(ctx, x, y, full, t) {   // 노랑 카드(빈칸) / P 카드
    const w = 19, h = 25;
    ctx.save();
    if (full) { ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 6); ctx.fillStyle = '#FFD23F'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#141833'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#DDE6F2'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#9FB2CC'; ctx.fillRect(x + w - 2, y + 2, 2, h - 2); ctx.fillRect(x + 2, y + h - 2, w - 2, 2);
    const g = ctx.createLinearGradient(0, y + 2, 0, y + h - 2);
    if (full) { g.addColorStop(0, '#FFF6C8'); g.addColorStop(0.5, '#FFC232'); g.addColorStop(1, '#FF7A1A'); }
    else { g.addColorStop(0, '#FFE070'); g.addColorStop(1, '#FF9A2A'); }
    ctx.fillStyle = g; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + 3, y + 3, 2, h - 8);
    if (full) {
      ctx.fillStyle = '#FFFBE6'; [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([a, b]) => ctx.fillRect(x + w / 2 - 1 + a * 6, y + h / 2 - 1 + b * 7, 2, 2));
      otext(ctx, 'P', x + w / 2, y + h / 2 + 1, 15, ['#FF7A5A', '#D8201A'], 'center', 3);
    }
    ctx.restore();
  }
  function uiPIcon(ctx, x, y, t) {   // 불꽃 P
    const f = Math.floor(t * 10) % 2;
    ctx.save();
    ctx.fillStyle = '#FF7A1A'; ctx.beginPath(); ctx.moveTo(x - 9, y + 10); ctx.lineTo(x - 7, y - 6); ctx.lineTo(x - 3, y - 1); ctx.lineTo(x, y - 13 - f * 2); ctx.lineTo(x + 3, y - 2); ctx.lineTo(x + 7, y - 8); ctx.lineTo(x + 9, y + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFD23F'; ctx.beginPath(); ctx.moveTo(x - 6, y + 10); ctx.lineTo(x - 3, y - 2); ctx.lineTo(x, y - 7 - f); ctx.lineTo(x + 3, y - 1); ctx.lineTo(x + 6, y + 10); ctx.closePath(); ctx.fill();
    otext(ctx, 'P', x, y + 3, 19, ['#FF8A5A', '#C81E14'], 'center', 4);
    ctx.restore();
  }
  function uiBomb(ctx, x, y, t) {   // 폭탄 (모두 같은 색) + 위에 초록 B
    ctx.save();
    ctx.fillStyle = '#141833'; ctx.beginPath(); ctx.arc(x, y, 10.5, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 10); g.addColorStop(0, '#5A6688'); g.addColorStop(0.5, '#2C3350'); g.addColorStop(1, '#1A1F33');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x - 5, y - 5, 3, 3);
    ctx.fillStyle = '#141833'; ctx.fillRect(x + 3, y - 11, 6, 5); ctx.fillStyle = '#7F95B8'; ctx.fillRect(x + 4, y - 10, 4, 3);
    ctx.strokeStyle = '#E0A85A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 7, y - 11); ctx.quadraticCurveTo(x + 10, y - 17, x + 13, y - 14); ctx.stroke();
    if (Math.floor(t * 8) % 2) { ctx.fillStyle = '#FFD23F'; ctx.fillRect(x + 12, y - 17, 3, 3); ctx.fillStyle = '#FF7A1A'; ctx.fillRect(x + 14, y - 15, 2, 2); }
    otext(ctx, 'B', x - 1, y - 21, 15, ['#7FF0A8', '#2FBF66'], 'center', 3);
    ctx.restore();
  }
  function uiBadge(ctx, x, y, letter, t) {   // 빛나는 동그라미 글자 (변신 키)
    ctx.save();
    const a = 0.35 + 0.2 * Math.sin(t * 5);
    ctx.strokeStyle = 'rgba(255,210,63,' + a + ')'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + t * 0.6; ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * 14, y + Math.sin(an) * 14); ctx.lineTo(x + Math.cos(an) * 20, y + Math.sin(an) * 20); ctx.stroke(); }
    ctx.fillStyle = '#141833'; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 10.5, 0, Math.PI * 2); ctx.stroke();
    otext(ctx, letter, x, y + 1, 15, ['#FFF2A8', '#FF9A2A'], 'center', 3);
    ctx.restore();
  }

  window.GoGames.sky = {
    id: 'sky', size: [W, H],
    thumb(ctx, w, h) {
      ctx.save(); ctx.fillStyle = '#1E5FA8'; ctx.fillRect(0, 0, w, h);
      // 가로로 긴 칸: 세로 게임 화면을 가운데에 맞춰 그림
      const k = h / H; ctx.translate((w - W * k) / 2, 0); ctx.scale(k, k);
      const t = bgTile('islands'); ctx.drawImage(t, -W, 0); ctx.drawImage(t, W, 0);   // 양옆도 바다로
      thumbDraw(ctx);
      ctx.fillStyle = 'rgba(11,14,34,.35)'; ctx.fillRect(-W, 0, W, H); ctx.fillRect(W, 0, W, H);
      ctx.restore();
    },
    create(canvas, hooks) {
      const ctx = PX.setup(canvas, W, H), clock = PX.clock();
      /* v447 선생님 12/26: 1~4스테이지는 판마다 맵(지도·보스)이 무작위 순서, 5스테이지부터는 그대로. 총알 빠르기·체력·점수는 맵이 아니라 스테이지 번호를 따라감 */
      const mixN = () => clamp((cfg().shuffleStages == null ? 4 : cfg().shuffleStages) | 0, 0, STAGES.length);
      const mix = () => { const a = Array.from({ length: mixN() }, (_, i) => i + 1); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const orderOk = a => Array.isArray(a) && a.length <= STAGES.length && a.every(n => Number.isInteger(n) && n >= 1 && n <= a.length) && new Set(a).size === a.length;
      let order = mix(), fresh = true;
      const maxStage = () => Math.min(STAGES.length, cfg().stages || 10);
      const mapNo = s => { const n = (s - 1) % maxStage() + 1; return order[n - 1] || n; }, stageOf = s => STAGES[clamp(mapNo(s), 1, STAGES.length) - 1];   // 몇 번째 스테이지 → 몇 번 맵
      load3d(mapNo(1)); let wantT = 0, hold3 = 0, shake = 0, lastDraw = 0, fpsT = 0, fpsA = [], last3 = 0, whiteT = 0;
      let mode = 'ai', level = 'normal', phase = 'idle', pausedFrom = 'play', raf = 0, last = 0, acc = 0;
      let P = [], E = [], B = [], SHOT = [], IT = [], FX = [], BOMBFX = [], boss = null;
      let stage = 1, st = 0, waveT = 0, phaseT = 0, scroll = 0, nextId = 1, cleared = 0, bombClear = 0, msg = null, sinceP = 0, sweeps = 0, over = false, overT = 0;
      let seaAt = null;   // v464 배 보스가 나올 때 땅이 끝나는 자리 (이 scroll 값에서 화면 맨 위)
      let net = null, snapFx = [], snapBm = [], gameT = 0;
      const online = () => mode === 'online', isHost = () => !online() || (net && net.host);
      const C = () => cfg();
      const lives0 = () => (C().lives || {})[level] || 3;
      const bombs0 = () => C().bombs == null ? 2 : C().bombs;
      const lvMul = () => (C().levelBullet || {})[level] || 1;
      const bspeed = () => (C().bulletBase || 182) * (1 + (C().bulletStep == null ? 0.12 : C().bulletStep) * (stage - 1)) * lvMul();
      const hpMul = () => (1 + (stage - 1) * 0.12) * ({ easy: 0.8, normal: 1, hard: 1.15 }[level] || 1) * (P.length > 1 ? 1.35 : 1);
      /* v464 선생님 12/27: 10스테이지에서 끝나지 않고 1-1 … 1-10 → 2-1 … 로 계속 이어짐. stage 는 1부터 쭉 세는 번호(11 = 2-1), 총알 빠르기·체력·점수는 이 번호를 따름 */
      const per = maxStage, inRound = s => (s - 1) % per() + 1, stName = s => (Math.floor((s - 1) / per()) + 1) + '-' + inRound(s);
      const dens = () => Math.min(stage, per());   // 총알·적 '수'는 1-10 만큼에서 멈춤 (화면이 꽉 차 피할 틈이 없어지지 않게, 빠르기만 계속 올라감)
      const shotMul = () => C().shotPower == null ? 1 : C().shotPower;   // 내 총알·미사일 데미지 배율
      const waveLen = () => (C().waveSec || 40) + dens() * 2;

      /* ---------- 조작 ---------- */
      const KEYS = {
        // v147 키 3개: 총(누르는 동안) · 폭탄 · 변신  — 혼자: Z X C / 둘이서 1P: F G H · 2P: / . ,
        KeyA: 'k0.left', KeyD: 'k0.right', KeyW: 'k0.up', KeyS: 'k0.down',
        KeyZ: 'k0.fire', KeyX: 'k0.bomb', KeyC: 'k0.tf', KeyF: 'k0.fire', KeyG: 'k0.bomb', KeyH: 'k0.tf', Space: 'k0.bomb', KeyB: 'k0.bomb',
        ArrowLeft: 'k1.left', ArrowRight: 'k1.right', ArrowUp: 'k1.up', ArrowDown: 'k1.down',
        Slash: 'k1.fire', Period: 'k1.bomb', Comma: 'k1.tf', Numpad0: 'k1.fire', NumpadEnter: 'k1.bomb', NumpadDecimal: 'k1.tf', Enter: 'k1.bomb', ShiftRight: 'k1.bomb',
        KeyV: 'v3d', KeyP: 'pause', Escape: 'pause'
      };
      const input = S.keys(KEYS, a => onKey(a));
      hooks.onTurn({ text: '출격 방식을 골라 주세요', side: -1 });
      const touch = S.touchDevice();
      const BOMB_BTN = { x: W - 50, y: H - 60, r: 34 }, TF_BTN = { x: W - 50, y: H - 140, r: 30 };
      const TF_ANIM = 0.5, tfSec = () => C().tfSec || 10, tfCd = () => C().tfCool || 120;   // v147 변신: 0.5초 변신 → 로봇 10초 → 0.5초 → 비행기, 돌아온 뒤 2분 쉬기
      const ctl = (p, k) => p.ks.some(q => input.down['k' + q + '.' + k]);
      function onKey(a) {
        if (a === 'pause') { if (!online()) togglePause(); return; }
        if (a === 'v3d') { const g = G3(); if (g && (g.state === 'ok' || g.state === 'slow')) { const v = g.toggle(); if (phase !== 'idle' && phase !== 'over') say(v ? '3D 화면 켬' : '예전 2D 화면', 1.4, '#FFE48A'); } return; }   // v435
        if (phase === 'idle' || phase === 'over' || phase === 'paused') return;
        const m = /^k(\d)\.(bomb|tf)$/.exec(a); if (!m) return;
        const p = P.find(q => q.local && q.ks.includes(+m[1])); if (!p) return;
        if (m[2] === 'tf') tryTf(p); else tryBomb(p);
      }
      // v147 변신 (모양은 각자 기기가 정하고, 온라인은 pos·상태로 알려 줌)
      function tryTf(p) {
        if (!p.alive || p.fm || p.tcd > 0 || phase === 'clear') return;
        p.fm = 1; p.ft = TF_ANIM;
      }
      function stepForm(p, dt) {
        if (p.tcd > 0) p.tcd = Math.max(0, p.tcd - dt);
        if (!p.fm) return;
        p.ft -= dt; if (p.ft > 0) return;
        if (p.fm === 1) { p.fm = 2; p.ft = tfSec(); }
        else if (p.fm === 2) { p.fm = 3; p.ft = TF_ANIM; }
        else { p.fm = 0; p.ft = 0; p.tcd = tfCd(); }
      }
      function formReset(p) { if (p.fm) { p.fm = 0; p.ft = 0; p.tcd = tfCd(); } }   // 비행기가 떨어지면 바로 비행기로 · 쉬는 시간 시작
      const wantFire = p => p.local ? (touch || ctl(p, 'fire')) : !!p.firing;   // 휴대폰은 저절로 쏨
      function tryBomb(p) {
        if (!isHost()) { if (p.alive && p.bombs > 0) { send({ k: 'act', a: 'bomb' }); p.bombs--; net.bombPend = performance.now(); } return; }
        doBomb(p);
      }
      // 휴대폰: 화면을 끌면 그만큼 비행기가 움직임 (손가락이 비행기를 가리지 않게)
      let drag = null;
      const gpos = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height]; };
      const pd = e => {
        if (phase === 'paused') { togglePause(); return; }
        if (phase === 'idle' || phase === 'over') return;
        const [x, y] = gpos(e);
        const me = P.find(p => p.mine);
        if (touch && (x - BOMB_BTN.x) ** 2 + (y - BOMB_BTN.y) ** 2 <= (BOMB_BTN.r + 8) ** 2) { if (me) tryBomb(me); e.preventDefault(); return; }
        if (touch && (x - TF_BTN.x) ** 2 + (y - TF_BTN.y) ** 2 <= (TF_BTN.r + 8) ** 2) { if (me) tryTf(me); e.preventDefault(); return; }
        drag = { id: e.pointerId, x, y }; e.preventDefault();
        try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* noop */ }
      };
      const pm = e => {
        if (!drag || drag.id !== e.pointerId) return;
        const [x, y] = gpos(e), me = P.find(p => p.mine);
        if (me && me.alive && phase !== 'paused') { me.x = clamp(me.x + (x - drag.x) * 1.25, 14, W - 14); me.y = clamp(me.y + (y - drag.y) * 1.25, 30, H - 22); }
        drag.x = x; drag.y = y;
      };
      const pu = e => { if (drag && drag.id === e.pointerId) drag = null; };
      canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm);
      ['pointerup', 'pointercancel'].forEach(ev => canvas.addEventListener(ev, pu));
      canvas.style.touchAction = 'none';

      /* ---------- 사람(비행기) ---------- */
      function mkPlayer(slot, name, ks, mine, local) {
        return { slot, name, ks, mine, local, x: spawnX(slot), y: H - 70, alive: true, out: false, lives: lives0(), bombs: bombs0(), power: 1, score: 0, inv: 2.5, cd: 0, mcd: 0, rsp: 0, dc: 0, tx: null, ty: null, pend: 0, fm: 0, ft: 0, tcd: 0, firing: false };
      }
      const spawnX = slot => (P.length > 1 || (mode !== 'ai') ? W / 2 + (slot ? 56 : -56) : W / 2);
      const alivePlayers = () => P.filter(p => p.alive);
      function target(x, y) {
        let best = null, bd = 1e9;
        P.forEach(p => { if (!p.alive) return; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p; } });
        return best || { x: W / 2, y: H - 60 };
      }
      function killPlayer(p) {
        if (!p.alive || p.inv > 0) return;
        p.alive = false; p.lives--; p.dc++; p.rsp = 1.4; formReset(p);
        boom(p.x, p.y, 3);
        p.power = 1 + Math.round((p.power - 1) / 2);   // v464 선생님 12/27: 죽으면 가지고 있던 P 가 절반(반올림) 4→2 · 3→2 · 2→1 · 1→1 (P 를 떨어뜨리지 않음)
        if (p.lives <= 0) { p.out = true; p.lives = 0; }
      }
      function respawn(p) { p.tx = p.ty = null; p.alive = true; p.x = spawnX(p.slot); p.y = H - 70; p.inv = 2.5; p.bombs = bombs0();   // v464 선생님 12/27: 부활하면 B 는 무조건 2개
      }

      /* ---------- 효과 ---------- */
      function boom(x, y, size, remoteOk, ground) {   // v435 불덩이 + 불티 + 파편 + 충격파
        const n = 5 + Math.round(size * 5), r = 25 * Math.pow(size, 0.82);
        FX.push({ fire: true, x, y, vx: 0, vy: ground ? SCROLL : 12, r, rot: Math.random() * 6.28, life: 0.5 + size * 0.1, max: 0.5 + size * 0.1 });
        if (size >= 2) for (let i = 0; i < size + 1; i++) { const a = Math.random() * Math.PI * 2, d = r * (0.3 + Math.random() * 0.6), m = 0.45 + Math.random() * 0.5; FX.push({ fire: true, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * 24, vy: Math.sin(a) * 24, r: r * (0.35 + Math.random() * 0.35), rot: Math.random() * 6.28, life: m, max: m }); }
        for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 110 * Math.pow(size, 0.7), m = 0.3 + Math.random() * 0.3 * Math.sqrt(size); FX.push({ ember: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: m, max: m, s: 1.2 + Math.random() * 1.4 }); }
        if (!ground) for (let i = 0; i < 2 + size * 2; i++) { const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 90 * Math.sqrt(size), m = 0.5 + Math.random() * 0.5; FX.push({ chip: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 40, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 22, life: m, max: m, s: 2 + Math.random() * 2.2 * Math.sqrt(size) }); }
        FX.push({ ring: true, x, y, r: 6, vr: 125 * size, w: ground ? 0.45 : 1, life: 0.28 + size * 0.07, max: 0.28 + size * 0.07 });
        if (size >= 3) shake = Math.max(shake, Math.min(1, size * 0.16)); if (size >= 5) whiteT = 0.35;
        if (net && net.host && !remoteOk) snapFx.push([x | 0, y | 0, size]);
      }
      function spark(x, y) { FX.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40, life: 0.15, max: 0.15, s: 2, c: '#FFFFFF' }); }
      function say(text, sec, color) { msg = { text, until: gameT + sec, color: color || '#FFFFFF' }; }

      /* ---------- 적 ---------- */
      function addEnemy(o) { const e = Object.assign({ id: nextId++, t: 0, flash: 0, vx: 0, vy: 0, cd: 1 + Math.random(), shots: 0 }, o); e.max = e.hp; E.push(e); return e; }
      /* 총알 수 배율(settings.js bulletCount, 기본 1.5) — 1.5면 총알 2발마다 1발씩 '짝 총알'이 살짝 비껴서 따라 나감 */
      let extraAcc = 0, extraSide = 1;
      function push1(x, y, ang, sp, k) { B.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, k: k || 0 }); }
      function shoot(x, y, ang, sp, k) {
        if (B.length > 700 || bombClear > 0) return;
        push1(x, y, ang, sp, k);
        extraAcc += Math.max(0, (C().bulletCount == null ? 1.5 : C().bulletCount) - 1);
        while (extraAcc >= 1) { extraAcc -= 1; extraSide = -extraSide; push1(x, y, ang + extraSide * 0.09, sp * 0.86, k); }
      }
      function aimed(x, y, sp, n, spread, k) { const t = target(x, y), a = Math.atan2(t.y - y, t.x - x); for (let i = 0; i < n; i++) shoot(x, y, a + (i - (n - 1) / 2) * spread, sp, k); }
      const HP = { line: 1, vee: 1, sweep: 1, dive: 3, bomber: 18, ground: 9, big: 70 };
      const SCORE = { line: 100, vee: 100, sweep: 150, dive: 200, bomber: 800, ground: 300, big: 3000 };
      const R = { line: 10, vee: 10, sweep: 10, dive: 10, bomber: 18, ground: 13, big: 34 };
      function mk(type, x, y, extra) { const hp = Math.max(1, Math.round(HP[type] * (type === 'line' || type === 'vee' || type === 'sweep' ? 1 + Math.floor(dens() / 4) * 0.5 : hpMul()))); return addEnemy(Object.assign({ type, x, y, hp, r: R[type] }, extra || {})); }
      function spawnWave() {
        const s = dens(), water = !!stageOf(s).water, rnd = Math.random;
        const w = [['line', 3], ['vee', 2], ['sweep', 2.2], ['dive', s >= 2 ? 2 : 0.6], ['bomber', st > 8 || s > 1 ? 1 + s * 0.15 : 0], ['ground', 1.6], ['big', s >= 4 && !E.some(e => e.type === 'big') ? 0.5 + s * 0.06 : 0]];
        let type = 'line';
        if (st < 3) type = 'line';
        else if (sinceP > 14) type = 'sweep';
        else { let tot = w.reduce((a, b) => a + b[1], 0), r = rnd() * tot; for (const [k, v] of w) { if ((r -= v) <= 0) { type = k; break; } } }
        const vy = 120 + s * 6;
        if (type === 'line') { const x = 60 + rnd() * (W - 120), n = 4 + (s > 5 ? 1 : 0); for (let i = 0; i < n; i++) mk('line', x, -20 - i * 34, { vy, fireAt: 0.5 + rnd() * 1.5 }); }
        else if (type === 'vee') { const x = 100 + rnd() * (W - 200); [[0, 0], [-30, -26], [30, -26], [-60, -52], [60, -52]].forEach(([dx, dy]) => mk('vee', x + dx, -20 + dy, { vy: vy + 10, fireAt: 0.6 + rnd() * 1.4 })); }
        else if (type === 'sweep') {
          sweeps++; const red = sinceP > 14 || sweeps % 3 === 0, dir = rnd() < 0.5 ? 1 : -1, y0 = 60 + rnd() * 140, sq = nextId;
          if (red) sinceP = 0;
          for (let i = 0; i < 6; i++) mk('sweep', dir > 0 ? -20 - i * 34 : W + 20 + i * 34, y0, { vx: dir * (150 + s * 6), y0, ph: 0, red, squad: red ? sq : 0, fireAt: 0.8 + rnd() * 2, enter: true });
        }
        else if (type === 'dive') { const n = 3; for (let i = 0; i < n; i++) mk('dive', 90 + i * ((W - 180) / (n - 1)) + (rnd() - 0.5) * 30, -20 - i * 20, { stopY: 110 + rnd() * 90 }); }
        else if (type === 'bomber') mk('bomber', 80 + rnd() * (W - 160), -30, { hoverY: 110 + rnd() * 80, cd: 1.2 });
        else if (type === 'ground') { const x = 60 + rnd() * (W - 120); mk('ground', x, -30, { water, cd: 1.5 }); if (s >= 3 && rnd() < 0.5) mk('ground', clamp(x + (rnd() < 0.5 ? -90 : 90), 40, W - 40), -90, { water, cd: 2 }); }
        else if (type === 'big') mk('big', W / 2 + (rnd() - 0.5) * 160, -50, { cd: 2 });
      }
      function stepEnemy(e, dt) {
        const s = dens(), sp = bspeed(), px = e.x, py = e.y;
        e.t += dt; if (e.flash > 0) e.flash -= dt;
        const fireOK = e.y > 10 && e.y < H * 0.62;
        if (e.type === 'line' || e.type === 'vee') {
          e.y += e.vy * dt;
          if (e.type === 'line' && e.y < H * 0.4) { const t = target(e.x, e.y); e.x += clamp(t.x - e.x, -1, 1) * 12 * dt; }
          if (e.t > e.fireAt && e.shots < (s >= 6 ? 2 : 1) && fireOK && Math.random() < 0.35 + s * 0.06) { aimed(e.x, e.y + 8, sp, 1, 0); e.shots++; e.fireAt = e.t + 0.8; }
          else if (e.t > e.fireAt) e.fireAt = e.t + 0.6;
        } else if (e.type === 'sweep') {
          e.x += e.vx * dt; e.y = e.y0 + 60 * Math.sin(e.t * 2.4) + e.t * 18;
          if (e.x > 0 && e.x < W) e.enter = false;
          if (e.t > e.fireAt && e.shots < 1 && fireOK && Math.random() < 0.3 + s * 0.06) { aimed(e.x, e.y + 8, sp, 1, 0); e.shots++; }
        } else if (e.type === 'dive') {
          if (e.t < 1.2) e.y += (e.stopY - e.y) * Math.min(1, dt * 3.5) + 30 * dt * (e.y < 0 ? 4 : 0);
          else if (e.t < 2.0) { if (!e.fired && e.t > 1.4) { e.fired = true; aimed(e.x, e.y + 8, sp * 1.05, s >= 3 ? 3 : 1, 0.2); } }
          else { if (!e.dir) { const t = target(e.x, e.y); e.dir = Math.atan2(t.y - e.y, t.x - e.x); e.spd = 120; } e.spd += 260 * dt; e.x += Math.cos(e.dir) * e.spd * dt; e.y += Math.sin(e.dir) * e.spd * dt; }
        } else if (e.type === 'bomber') {
          if (e.t < 9) { e.y += (e.hoverY - e.y) * Math.min(1, dt * 1.2); e.x += Math.sin(e.t * 0.9) * 30 * dt; } else e.y += 80 * dt;
          e.cd -= dt;
          if (e.cd <= 0 && fireOK) { e.cd = Math.max(0.8, 1.6 - s * 0.06); const n = s >= 5 ? 5 : 3, t = target(e.x, e.y), a = Math.atan2(t.y - e.y, t.x - e.x); for (let i = 0; i < n; i++) shoot(e.x, e.y + 14, a + (i - (n - 1) / 2) * 0.22, sp * 0.95, 0); }
        } else if (e.type === 'ground') {
          e.y += SCROLL * dt; const t = target(e.x, e.y); e.aim = Math.atan2(t.y - e.y, t.x - e.x) - Math.PI / 2;
          e.cd -= dt;
          if (e.cd <= 0 && e.y > 20 && e.y < H * 0.7) { e.cd = Math.max(1.2, 2.4 - s * 0.08); e.burst = s >= 4 ? 3 : 2; e.bt = 0; }
          if (e.burst > 0) { e.bt -= dt; if (e.bt <= 0) { e.bt = 0.14; e.burst--; aimed(e.x, e.y, sp * 1.05, 1, 0, 2); } }
        } else if (e.type === 'big') {
          if (e.t < 14) { e.y += (150 - e.y) * Math.min(1, dt * 0.8); e.x += Math.sin(e.t * 0.6) * 25 * dt; } else e.y += 50 * dt;
          e.cd -= dt;
          if (e.cd <= 0 && fireOK) { e.cd = Math.max(1.3, 2.4 - s * 0.08); const n = 12 + s, o = Math.random() * Math.PI; for (let i = 0; i < n; i++) shoot(e.x, e.y + 10, o + (i / n) * Math.PI * 2, sp * 0.8, 1); aimed(e.x, e.y + 20, sp * 1.1, 3, 0.16); }
        }
        e.vx_ = (e.x - px) / dt; e.vy_ = (e.y - py) / dt;
        if (e.type !== 'ground' && e.hp < e.max * 0.5 && Math.random() < dt * 14) FX.push({ smoke: true, dark: true, x: e.x + (Math.random() - 0.5) * 14, y: e.y - 4, vx: (Math.random() - 0.5) * 16, vy: 30, life: 0.6, max: 0.6, s: 4 });   // v173 다친 적은 검은 연기
      }
      const gone = e => e.y > H + 70 || e.y < -260 || (!e.enter && (e.x < -90 || e.x > W + 90)) || e.t > 32;
      function hurtEnemy(e, dmg, owner) {
        e.hp -= dmg; e.flash = 0.06;
        if (e.hp > 0) return;
        e.dead = true;
        if (e.type !== 'ground') FX.push({ wreck: e.type === 'sweep' ? (e.red ? 'red' : 'small') : e.type === 'line' || e.type === 'vee' ? 'small' : e.type, x: e.x, y: e.y, vx: (e.vx_ || 0) * 0.3, vy: 50, rot: e.rot || 0, vr: (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 4), life: 0.75, max: 0.75 });   // v173 빙글빙글 떨어지는 잔해
        const p = P[owner]; if (p) p.score += SCORE[e.type] || 100;
        dropGold(e.x, e.y, (gold().count || {})[e.type]);
        boom(e.x, e.y, e.type === 'big' ? 4 : e.type === 'bomber' ? 2.4 : 1.2);
        if (e.type === 'bomber') dropItem(e.x, e.y, Math.random() < 0.65 ? 'P' : 'B');
        if (e.type === 'big') { dropItem(e.x - 20, e.y, 'P'); dropItem(e.x + 20, e.y, 'star'); dropItem(e.x, e.y + 20, Math.random() < 0.5 ? 'B' : 'star'); }
        if (e.type === 'ground' && Math.random() < 0.25) dropItem(e.x, e.y, 'star');
        if (e.squad && !E.some(q => q !== e && q.squad === e.squad && !q.dead)) dropItem(e.x, e.y, 'P');
      }
      // v447 선생님 12/26: 적을 잡으면 금덩어리 → 먹으면 보너스 점수 (개수·점수·끌려오는 거리 = settings.js 의 gold)
      const gold = () => C().gold || {};
      function dropGold(x, y, n) { for (let i = 0; i < (n || 0); i++) { const a = Math.random() * Math.PI * 2, v = n > 1 ? 50 + Math.random() * 90 : 20 + Math.random() * 25; IT.push({ id: nextId++, k: 'gold', x: clamp(x, 12, W - 12), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, t: 0 }); } }
      function stepGold(it, dt) {
        const fall = gold().fall || 120, q = target(it.x, it.y), dx = q.x - it.x, dy = q.y - it.y, d = Math.hypot(dx, dy) || 1;
        if (q.alive && it.t > 0.25 && d < (gold().pull == null ? 80 : gold().pull)) { const k = Math.min(1, dt * 10); it.vx += (dx / d * 420 - it.vx) * k; it.vy += (dy / d * 420 - it.vy) * k; }   // 가까이 가면 끌려옴
        else { it.vx *= 1 - Math.min(1, dt * 1.6); it.vy += clamp(fall - it.vy, -400 * dt, 220 * dt); }
        it.x += it.vx * dt; it.y += it.vy * dt; if (it.x < 12 || it.x > W - 12) { it.x = clamp(it.x, 12, W - 12); it.vx = -it.vx; }
      }
      function dropItem(x, y, k) { IT.push({ id: nextId++, k, x: clamp(x, 16, W - 16), y, vx: (Math.random() < 0.5 ? -1 : 1) * 40, vy: 40, t: 0 }); }

      /* ---------- 보스 ---------- */
      function spawnBoss() {
        const def = stageOf(stage).boss, hp = Math.round((300 + stage * 110) * ({ easy: 0.8, normal: 1, hard: 1.15 }[level] || 1) * (P.length > 1 ? 1.4 : 1));
        boss = { x: W / 2, y: -def.hh - 30, hp, max: hp, t: 0, flash: 0, pat: 0, patT: 3.6, rest: 1.2, acc: {}, ang: 0, ox: 0 };
        say('보스 · ' + def.name, 2.4, '#FF9A3D');
      }
      function bossGuns() { const def = stageOf(stage).boss; return def.guns.map(([gx, gy]) => [boss.x + gx, boss.y + gy]); }
      function runPattern(name, dt, rate) {
        const s = dens(), sp = bspeed(), A = boss.acc, guns = bossGuns(), ctr = [boss.x, boss.y + stageOf(stage).boss.hh * 0.4];
        const every = (key, sec, fn) => { A[key] = (A[key] || 0) - dt * rate; if (A[key] <= 0) { A[key] += sec; boss.kick = 0.09; fn(); } };
        const t = boss.t;
        if (name === 'aimed') every('aimed', 0.75, () => { A.gi = ((A.gi || 0) + 1) % guns.length; const g = guns[A.gi]; aimed(g[0], g[1], sp * 1.1, 3 + (s >= 5 ? 2 : 0), 0.17); });
        else if (name === 'fan') every('fan', 0.95, () => { const n = 7 + Math.floor(s / 2), mid = Math.PI / 2 + Math.sin(t * 1.3) * 0.45, arc = 1.5; for (let i = 0; i < n; i++) shoot(ctr[0], ctr[1], mid - arc / 2 + (arc * i) / (n - 1), sp, 0); });
        else if (name === 'ring') every('ring', 1.35, () => { const n = 14 + s * 2; A.ro = (A.ro || 0) + 0.21; for (let i = 0; i < n; i++) shoot(ctr[0], ctr[1], A.ro + (i / n) * Math.PI * 2, sp * 0.85, i % 2 ? 0 : 1); });
        else if (name === 'spiral') every('spiral', 0.08, () => { const arms = 2 + Math.floor(s / 4); A.sa = (A.sa || 0) + 0.23; for (let i = 0; i < arms; i++) shoot(ctr[0], ctr[1], A.sa + (i / arms) * Math.PI * 2, sp * 0.8, 2); });
        else if (name === 'rain') every('rain', 0.06, () => { const def = stageOf(stage).boss; shoot(boss.x + (Math.random() * 2 - 1) * def.hw, boss.y + def.hh * 0.3, Math.PI / 2 + (Math.random() - 0.5) * 0.5, sp * (0.65 + Math.random() * 0.35), 0); });
        else if (name === 'wall') every('wall', 1.15, () => { const n = 16, gap = 3 + Math.floor(Math.random() * (n - 6)); for (let i = 0; i < n; i++) { if (i >= gap && i < gap + 3) continue; shoot(ctr[0], ctr[1], Math.PI / 2 + (i - (n - 1) / 2) * 0.085, sp * 0.9, 2); } });
        else if (name === 'burst') every('burst', 1.45, () => { aimed(ctr[0], ctr[1], sp * 0.75, 5, 0.32, 1); const n = 10, o = Math.random(); for (let i = 0; i < n; i++) shoot(ctr[0], ctr[1], o + (i / n) * Math.PI * 2, sp * 0.95, 0); });
      }
      function stepBoss(dt) {
        const def = stageOf(stage).boss, b = boss; b.t += dt; if (b.flash > 0) b.flash -= dt;
        const ty = 70 + def.hh * 0.85;
        if (b.t < 2.6) { b.y += (ty - b.y) * Math.min(1, dt * 2.2); return; }
        b.x = W / 2 + Math.sin((b.t - 2.6) * 0.5) * Math.max(0, W / 2 - def.hw - 8) * 0.9;
        b.y = ty + Math.sin(b.t * 0.9) * 12;
        const ph2 = b.hp < b.max * 0.5, rate = ph2 ? 1.25 : 1;
        if (b.rest > 0) { b.rest -= dt; return; }
        const pats = def.pats;
        runPattern(pats[b.pat % pats.length], dt, rate);
        if (ph2 && stage >= 6) runPattern(pats[(b.pat + 2) % pats.length] === 'spiral' ? 'aimed' : pats[(b.pat + 2) % pats.length], dt, 0.5);
        b.patT -= dt;
        if (b.patT <= 0) { b.pat++; b.patT = 3.6; b.rest = ph2 ? 0.4 : 0.9; b.acc = {}; }
      }
      function hurtBoss(dmg, owner, pt) {
        if (!boss || boss.t < 2.6 || boss.hp <= 0) return;
        boss.hp -= dmg; boss.flash = 0.05;
        const p = P[owner]; if (p) p.score += pt == null ? 10 : pt;   // v464 데미지가 절반이면 한 발 점수도 절반 → 보스 한 마리 점수는 예전과 같음
        if (boss.hp <= 0) {
          boss.hp = 0; phase = 'bossdie'; phaseT = 2.2; B = [];
          P.forEach(q => { q.score += 3000 * stage; });
          for (let i = 0; i < 8; i++) setTimeoutBoom(i * 0.22);
          status();
        }
      }
      const pendingBooms = [];
      function setTimeoutBoom(at) { pendingBooms.push(at); }

      /* ---------- 폭탄 ---------- */
      function doBomb(p) {
        if (!p.alive || p.bombs <= 0 || phase === 'idle' || phase === 'over' || phase === 'clear') return;
        p.bombs--; p.inv = Math.max(p.inv, 2.2); bombClear = 1.4; B = [];
        BOMBFX.push({ x: p.x, y: p.y, t: 0 }); if (net && net.host) snapBm.push([p.x | 0, p.y | 0]);
        E.slice().forEach(e => { if (e.y > -10 && e.y < H + 10 && !e.dead) hurtEnemy(e, 30, p.slot); });
        hurtBoss(70, p.slot);
      }

      /* ---------- 한 칸 진행 (방장·혼자) ---------- */
      function movePlayer(p, dt) {
        if (!p.alive) return;
        if (p.local) {
          let dx = (ctl(p, 'right') ? 1 : 0) - (ctl(p, 'left') ? 1 : 0), dy = (ctl(p, 'down') ? 1 : 0) - (ctl(p, 'up') ? 1 : 0);
          if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
          const k = Math.min(1, dt * 15); p.vx = (p.vx || 0) + (dx * 270 - (p.vx || 0)) * k; p.vy = (p.vy || 0) + (dy * 270 - (p.vy || 0)) * k;   // v173 부드럽게 빨라지고 멈춤
          p.x = clamp(p.x + p.vx * dt, 14, W - 14); p.y = clamp(p.y + p.vy * dt, 30, H - 22);
        } else if (p.tx != null) { const k = Math.min(1, dt * 18); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
      }
      function fire(p, dt, list, real) {
        if (!p.alive) return;
        p.cd -= dt; p.mcd -= dt;
        if (!wantFire(p) || p.fm === 1 || p.fm === 3) return;   // v147 Z 를 누르는 동안만 · 변신하는 0.5초는 쉼
        const x = p.x, y = p.y - 14, v = -900, add = (dx, ang) => list.push({ x: x + dx, y, vx: Math.sin(ang || 0) * -v, vy: Math.cos(ang || 0) * v, o: p.slot, real });
        const pw = p.power;
        if (p.fm !== 2) {   // v147 비행기: 일직선 총알 2줄 + P 카드마다 옆 미사일 한 쌍씩 (v148: P 1장 = 1쌍 … 4장 = 4쌍)
          if (p.cd <= 0) { p.cd = 0.09; add(-5); add(5); p.mf = 0.05; }
          if (pw >= 2 && p.mcd <= 0) {
            p.mcd = 0.34;
            for (let k = 1; k < Math.min(5, pw); k++) [-1, 1].forEach(sd => list.push({ x: x + sd * (9 + k * 11), y: y + 10, vx: 0, vy: -620, o: p.slot, real, d: 3, m: 1 }));
          }
          return;
        }
        if (p.cd > 0) return; p.cd = 0.09;   // 로봇: 부채꼴 (예전과 같음)
        if (pw <= 1) { add(-5); add(5); }
        else if (pw === 2) { add(-8); add(0); add(8); }
        else if (pw === 3) { add(-12); add(-4); add(4); add(12); add(-10, -0.14); add(10, 0.14); }
        else if (pw === 4) { add(-14); add(-5); add(5); add(14); add(-10, -0.12); add(10, 0.12); add(-16, -0.26); add(16, 0.26); }
        else { add(-14); add(-5); add(5); add(14); add(-10, -0.12); add(10, 0.12); add(-16, -0.26); add(16, 0.26); add(-20, -0.4); add(20, 0.4); }   // v148 P 4장
      }
      const touchSkip3 = () => { const g = G3(); return !!(g && (g.off || g.state === 'fail' || g.state === 'slow')); };
      function step(dt) {
        gameT += dt;
        scroll += SCROLL * dt; stepSea(); if (bombClear > 0) { bombClear -= dt; B = []; }
        P.forEach(p => {
          if (p.inv > 0) p.inv -= dt;
          if (!p.alive && !p.out) { p.rsp -= dt; if (p.rsp <= 0) respawn(p); }
          if (p.local) { stepForm(p, dt); p.firing = wantFire(p); }
          movePlayer(p, dt);
          if (phase === 'play' || phase === 'warning' || phase === 'boss') fire(p, dt, SHOT, true);
        });
        if ((phase === 'intro' || (phase === 'clear' && phaseT < 0.3)) && !online() && !touchSkip3()) { const g = G3(), nx = phase === 'intro' ? stage : stage + 1, wait = !g || g.state === 'load' || (on3() && !g.stageReady(mapNo(nx))); if (wait && hold3 < 9) { hold3 += dt; if (phase === 'intro' && msg) msg.until = gameT + 0.5 + phaseT; if (phase === 'intro' ? phaseT < 1.2 : true) phaseT += dt; } }   // v435 3D 그림을 다 받을 때까지 조금 기다림(최대 9초)
        if (phase === 'intro') { phaseT -= dt; if (phaseT <= 0) { phase = 'play'; st = 0; waveT = 1; status(); } }
        else if (phase === 'play') {
          st += dt; sinceP += dt; waveT -= dt;
          if (waveT <= 0) { spawnWave(); waveT = Math.max(0.9, 1.7 - dens() * 0.07) + Math.random() * 0.5; }
          if (st >= waveLen()) { phase = 'warning'; phaseT = 2.8; say('WARNING!! 보스가 다가와요', 2.8, '#FF5A5F'); status(); }
        } else if (phase === 'warning') { phaseT -= dt; if (phaseT <= 0) { spawnBoss(); phase = 'boss'; status(); } }
        else if (phase === 'boss') stepBoss(dt);
        else if (phase === 'bossdie') {
          phaseT -= dt;
          for (let i = pendingBooms.length - 1; i >= 0; i--) { pendingBooms[i] -= dt; if (pendingBooms[i] <= 0) { pendingBooms.splice(i, 1); const def = stageOf(stage).boss; boom(boss.x + (Math.random() * 2 - 1) * def.hw * 0.8, boss.y + (Math.random() * 2 - 1) * def.hh * 0.8, 3); } }
          if (phaseT <= 0) { boom(boss.x, boss.y, 6); dropGold(boss.x, boss.y, gold().boss); boss = null; stageClear(); }
        } else if (phase === 'clear') {
          phaseT -= dt;
          if (phaseT <= 0) { stage++; startStage(); }
        }
        // 적
        E.forEach(e => stepEnemy(e, dt));
        E = E.filter(e => !e.dead && !gone(e));
        // 적 총알
        B.forEach(b => { b.ox = b.x; b.oy = b.y; b.x += b.vx * dt; b.y += b.vy * dt; });   // v207 지나온 길도 판정
        B = B.filter(b => b.x > -20 && b.x < W + 20 && b.y > -30 && b.y < H + 20);
        // 내 총알
        SHOT.forEach(s => { if (s.m) steer(s, dt); s.ox = s.x; s.oy = s.y; s.x += s.vx * dt; s.y += s.vy * dt; });
        const def = boss ? stageOf(stage).boss : null;
        SHOT = SHOT.filter(s => {
          if (s.y < -20 || s.x < -20 || s.x > W + 20) return false;
          // v207 선생님 11/24 충돌 점검: 한 번에 움직인 길(전 자리~지금 자리) 전체로 판정 → 느린 컴퓨터에서 총알이 작은 적을 건너뛰지 않게
          const sy0 = Math.min(s.y, s.oy == null ? s.y : s.oy), sy1 = Math.max(s.y, s.oy == null ? s.y : s.oy), near = (cx, cy, hw, hh) => Math.abs(s.x - cx) < hw && sy1 > cy - hh && sy0 < cy + hh;
          for (const e of E) { if (!e.dead && near(e.x, e.y, e.r + 3, e.r + 8)) { hurtEnemy(e, (s.d || 1) * shotMul(), s.o); spark(s.x, s.y); return false; } }
          if (boss && boss.hp > 0 && near(boss.x, boss.y, def.hw * 0.9, def.hh * 0.8)) { if (boss.t >= 2.6) { hurtBoss((s.d || 1) * shotMul(), s.o, 10 * shotMul()); spark(s.x, s.y); } return false; }
          return true;
        });
        // 비행기가 맞았는지 (온라인 손님 비행기는 손님 기기가 판단)
        P.forEach(p => { if (p.local && p.alive && p.inv <= 0 && hitCheck(p)) killPlayer(p); });
        // 아이템
        IT.forEach(it => {
          it.t += dt;
          if (it.k === 'gold') stepGold(it, dt);
          else {
            it.x += it.vx * dt; it.y += (it.t < 4 ? 20 : 70) * dt;
            if (it.t < 4) it.y -= Math.sin(it.t * 2) * 15 * dt;
            if (it.x < 14 || it.x > W - 14) it.vx = -it.vx;
          }
          P.forEach(p => { if (!it.got && p.alive && (p.x - it.x) ** 2 + (p.y - it.y) ** 2 < 26 * 26) { it.got = true; pickup(p, it); } });
        });
        IT = IT.filter(it => !it.got && it.y < H + 20);
        stepFx(dt);
        // 끝났는지
        if (!over && P.length && P.every(p => p.out)) { over = true; overT = 2; }
        if (over) { overT -= dt; if (overT <= 0 && phase !== 'over') finish(false); }
      }
      function pickup(p, it) {
        if (it.k === 'gold') { const v = gold().score == null ? 100 : gold().score; p.score += v; p.gold = (p.gold || 0) + 1; FX.push({ txt: '+' + v, x: it.x, y: it.y - 12, vx: 0, vy: -40, life: 0.55, max: 0.55 }); for (let i = 0; i < 4; i++) { const a = Math.random() * Math.PI * 2; FX.push({ ember: true, x: it.x, y: it.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.25, max: 0.25, s: 1.4 }); } return; }
        if (it.k === 'P') { it.full = p.power >= 5; if (p.power < 5) p.power++; else p.score += 500; }   // v148 P 카드 4장(power 5)까지 · 넘치면 별처럼 +500
        else if (it.k === 'B') { if (p.bombs < 6) p.bombs++; else p.score += 1000; }
        else p.score += 500;
        FX.push({ txt: it.k === 'star' || (it.k === 'P' && it.full) ? '+500' : it.k === 'P' ? 'POWER UP' : 'BOMB +1', x: it.x, y: it.y, vx: 0, vy: -30, life: 0.8, max: 0.8 });
      }
      const segD2 = (b, p) => { const ox = b.ox == null ? b.x : b.ox, oy = b.oy == null ? b.y : b.oy, vx = b.x - ox, vy = b.y - oy, L2 = vx * vx + vy * vy; let t = L2 ? ((p.x - ox) * vx + (p.y - oy) * vy) / L2 : 1; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = ox + vx * t - p.x, dy = oy + vy * t - p.y; return dx * dx + dy * dy; };
      function hitCheck(p) {
        for (const b of B) { const rr = BUL_R[b.k] * 0.8 + 3; if (segD2(b, p) < rr * rr) { b.hit = true; return true; } }   // v207 지나온 길로 판정
        for (const e of E) { if (!e.dead && e.type !== 'ground' && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (e.r * 0.7 + 5) ** 2) return true; }
        if (boss && boss.t >= 2.6 && boss.hp > 0) { const def = stageOf(stage).boss; if (def.type !== 'ship' && def.type !== 'tank' && Math.abs(p.x - boss.x) < def.hw * 0.6 && Math.abs(p.y - boss.y) < def.hh * 0.5) return true; }
        return false;
      }
      function steer(s, dt) {   // v173 미사일: 0.12초 뒤부터 가까운 적을 따라 휘어짐 + 연기
        s.age = (s.age || 0) + dt;
        if (s.age > 0.12) {
          if (!s.tg || s.tg.dead || (s.tg === 'boss' && !boss)) { let best = null, bd = 380 * 380; E.forEach(e => { if (e.dead || e.y > s.y + 20) return; const d = (e.x - s.x) ** 2 + (e.y - s.y) ** 2; if (d < bd) { bd = d; best = e; } }); if (!best && boss && boss.hp > 0) best = 'boss'; s.tg = best; }
          const tg = s.tg === 'boss' ? boss : s.tg;
          if (tg) { const ta = Math.atan2(tg.y - s.y, tg.x - s.x), ca = Math.atan2(s.vy, s.vx); let da = ta - ca; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; const na = ca + clamp(da, -5 * dt, 5 * dt), v = Math.min(820, Math.hypot(s.vx, s.vy) + 300 * dt); s.vx = Math.cos(na) * v; s.vy = Math.sin(na) * v; }
        }
        s.st = (s.st || 0) - dt; if (s.st <= 0) { s.st = 0.035; FX.push({ smoke: true, x: s.x - s.vx * 0.02, y: s.y - s.vy * 0.02, vx: (Math.random() - 0.5) * 20, vy: 10, life: 0.45, max: 0.45, s: 3 }); }
      }
      function stepFx(dt) {
        FX.forEach(f => { f.life -= dt; if (f.wreck) { f.rot += f.vr * dt; const g3 = on3(), a = 1 - f.life / f.max, q = g3 ? G3().project(f.x, f.y, -(G3().G - 30) * a * a) : [f.x, f.y]; if (a > 0.25 && Math.random() < 0.6) FX.push({ smoke: true, dark: true, x: q[0], y: q[1], vx: 0, vy: 0, life: 0.5, max: 0.5, s: 4 }); if (Math.random() < 0.35) FX.push({ fire: true, x: q[0], y: q[1], vx: 0, vy: 0, r: 9, rot: Math.random() * 6, life: 0.3, max: 0.3 }); if (g3 && f.life <= 0) boom(q[0], q[1], 0.7, true, true); } /* v435 땅에 떨어지면 작은 폭발 */ if (f.chip) f.rot += f.vr * dt; if (f.ring) f.r += f.vr * dt; else { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.96; f.vy *= 0.96; } });
        FX = FX.filter(f => f.life > 0); if (FX.length > 900) FX.splice(0, FX.length - 900); if (shake > 0) shake = Math.max(0, shake - dt * 2.2); if (whiteT > 0) whiteT -= dt;
        BOMBFX.forEach(b => { b.t += dt; }); BOMBFX = BOMBFX.filter(b => b.t < 1.3);
      }
      function stageClear() {
        cleared = Math.max(cleared, stage);
        E = []; B = []; phase = 'clear'; phaseT = 4;
        P.forEach(p => { if (!p.out) p.score += 1000 * stage; });
        // 둘이서: 목숨을 다 쓴 친구는 다음 스테이지에서 목숨 1개로 부활
        if (P.length > 1) P.forEach(p => { if (p.out && !p.left) { p.out = false; p.lives = 1; p.rsp = 0.1; } });
        over = false;
        say('STAGE ' + stName(stage) + ' CLEAR!', 3.5, '#FFD23F');
        if (inRound(stage) === per()) msg.sub = Math.ceil(stage / per()) + '바퀴 완주! 이제 ' + stName(stage + 1) + ' 로 가요';
        status();
      }
      function startStage() {
        hold3 = 0; seaAt = null; if (G3()) { G3().preload(mapNo(stage)); G3().preload(mapNo(stage + 1)); }
        phase = 'intro'; phaseT = 2.6; st = 0; sinceP = 8; sweeps = 0; E = []; B = []; IT = []; boss = null;
        const mul = (1 + (C().bulletStep == null ? 0.12 : C().bulletStep) * (stage - 1));
        say('STAGE ' + stName(stage) + ' · ' + stageOf(stage).name, 2.6, '#FFFFFF');
        msg.sub = stage > 1 ? '적 총알 속도 ×' + mul.toFixed(2) : touch ? '총알은 저절로 나가요 · 변신하면 10초 동안 로봇!' : 'Z 를 누르고 있으면 총 · C 로 10초 로봇 변신!';
        status();
      }
      function status() {
        const nm = 'STAGE ' + stName(stage) + ' · ' + stageOf(stage).name;
        const t = phase === 'boss' || phase === 'warning' ? nm + ' · 보스!' : phase === 'clear' ? nm + ' 클리어!' : phase === 'over' ? '게임 끝' : nm;
        hooks.onTurn({ text: t, side: -1 });
      }

      /* ---------- 끝 ---------- */
      function finish(win, why) {
        if (phase === 'over') return;
        phase = 'over'; clock.stop(); shake = whiteT = 0;
        win = cleared >= per();   // v464 끝이 없으므로 1-10 까지 깬 판을 '이긴 판'으로 기록
        const me = P.find(p => p.mine) || P[0] || { score: 0 };
        const pp = (C().points || {}).stage == null ? 1 : C().points.stage;
        const points = mode === 'local' ? 0 : Math.min(10, cleared * pp);
        if (net && net.host) send({ k: 'end', win: win ? 1 : 0, sc: P.map(p => p.score), s: stage, cl: cleared, why: why || '' });
        const two = P.length > 1;
        const message = ('스테이지 ' + stName(stage) + '에서 끝났어요') + ' · ' + (two ? P.map(p => p.name + ' ' + p.score.toLocaleString()).join(' / ') : '점수 ' + me.score.toLocaleString()) + (why ? ' · ' + why : '');
        hooks.onTurn({ text: 'GAME OVER', side: -1 });
        hooks.onOver({ winner: win ? 0 : 1, win: mode === 'local' ? undefined : !!win, score: Math.min(1e7, me.score), points, title: 'GAME OVER', message, duration_sec: clock.sec(), extra: { stage, cleared, st: stName(stage), players: P.length, scores: P.map(p => p.score) } });
        render();
      }

      /* ---------- 온라인 ---------- */
      function send(m) { if (online() && hooks.onMove) hooks.onMove(m); }
      const TYPES = ['line', 'vee', 'sweep', 'dive', 'bomber', 'ground', 'big'];
      const IK = ['P', 'B', 'star', 'gold'];
      function hostSnap() {
        const b = []; B.forEach(q => b.push(q.x | 0, q.y | 0, q.vx | 0, q.vy | 0, q.k));
        send({
          k: 'st', mo: order, ph: phase, s: stage, tt: Math.round(st * 10) / 10, cl: cleared,
          p: P.map(p => [p.x | 0, p.y | 0, p.alive ? 1 : 0, p.lives, p.bombs, p.power, p.score, p.inv > 0 ? 1 : 0, p.out ? 1 : 0, p.dc, p.fm, p.firing ? 1 : 0, Math.ceil(p.fm ? p.ft : p.tcd)]),
          e: E.map(e => [e.id, TYPES.indexOf(e.type), e.x | 0, e.y | 0, (e.vx_ || 0) | 0, (e.vy_ || 0) | 0, e.flash > 0 ? 1 : 0, e.red ? 1 : 0, e.water ? 1 : 0, Math.round((e.aim || 0) * 100)]),
          b, i: IT.map(it => it.k === 'gold' ? [it.id, 3, it.x | 0, it.y | 0, it.vx | 0, it.vy | 0] : [it.id, IK.indexOf(it.k), it.x | 0, it.y | 0]),
          bo: boss ? [boss.x | 0, boss.y | 0, Math.max(0, Math.round(boss.hp)), boss.max, boss.flash > 0 ? 1 : 0, Math.round(boss.t * 10) / 10] : 0,
          fx: snapFx, bm: snapBm, m: msg && msg.until > gameT ? [msg.text, Math.round((msg.until - gameT) * 10) / 10, msg.color, msg.sub || ''] : 0
        });
        snapFx = []; snapBm = [];
      }
      // 손님: 방장이 보낸 상태를 받아서 그림
      function applySnap(m) {
        const n = net;
        if (orderOk(m.mo) && m.mo.join() !== order.join()) { order = m.mo.slice(); if (G3()) { G3().preload(mapNo(m.s)); G3().preload(mapNo(m.s + 1)); } if (m.s === stage) status(); }   // v447 맵 순서는 방장 것을 따름
        if (m.s !== stage) { stage = m.s; scroll = 0; seaAt = null; if (G3()) { G3().preload(mapNo(stage)); G3().preload(mapNo(stage + 1)); } }
        if (m.ph !== phase) { phase = m.ph; status(); }
        st = m.tt; cleared = m.cl;
        m.p.forEach((a, i) => {
          const p = P[i]; if (!p) return;
          p.lives = a[3]; p.power = a[5]; p.score = a[6]; p.out = !!a[8];
          if (!p.mine) { p.tx = a[0]; p.ty = a[1]; if (!p.alive && a[2]) { p.x = a[0]; p.y = a[1]; } p.alive = !!a[2]; p.inv = a[7] ? 1 : 0; p.bombs = a[4]; p.fm = a[10] || 0; p.firing = !!a[11]; if (p.fm) p.ft = a[12] || 0; else p.tcd = a[12] || 0; return; }
          // 내 비행기: 자리는 내가 정하고, 살아 있는지·목숨만 방장 기준
          if (!n.bombPend || performance.now() - n.bombPend > 800) p.bombs = a[4];
          if (a[9] !== p.dc) { p.dc = a[9]; p.alive = false; p.pend = 0; formReset(p); }
          else if (p.pend && !a[2]) { p.pend = 0; }
          else if (p.pend && performance.now() - p.pend > 1500) { p.pend = 0; p.alive = true; }   // 방장이 안 맞았다고 함 → 계속
          if (!p.alive && !p.pend && a[2]) { p.alive = true; p.x = spawnX(p.slot); p.y = H - 70; p.inv = 2.5; }
        });
        const seen = new Set();
        m.e.forEach(a => {
          seen.add(a[0]);
          let e = n.E.get(a[0]);
          if (!e) { e = { id: a[0], x: a[2], y: a[3], flash: 0 }; n.E.set(a[0], e); }
          e.type = TYPES[a[1]]; e.tx = a[2]; e.ty = a[3]; e.vx = a[4]; e.vy = a[5]; e.flash = a[6] ? 0.06 : e.flash; e.red = !!a[7]; e.water = !!a[8]; e.aim = a[9] / 100; e.r = R[e.type]; e.age = 0;
        });
        n.E.forEach((e, id) => { if (!seen.has(id)) n.E.delete(id); });
        E = Array.from(n.E.values());
        B = []; for (let i = 0; i + 4 < m.b.length + 1; i += 5) B.push({ x: m.b[i], y: m.b[i + 1], vx: m.b[i + 2], vy: m.b[i + 3], k: m.b[i + 4] });
        IT = m.i.map(a => ({ id: a[0], k: IK[a[1]], x: a[2], y: a[3], vx: a[4] || 0, vy: a[5] || 0 }));
        if (m.bo) {
          if (!boss) boss = { x: m.bo[0], y: m.bo[1], flash: 0 };
          boss.tx = m.bo[0]; boss.ty = m.bo[1]; boss.hp = m.bo[2]; boss.max = m.bo[3]; if (m.bo[4]) boss.flash = 0.05; boss.t = m.bo[5];
        } else if (boss && phase !== 'bossdie') boss = null;
        m.fx.forEach(([x, y, s]) => boom(x, y, s, true));
        m.bm.forEach(([x, y]) => BOMBFX.push({ x, y, t: 0 }));
        if (m.m) { msg = { text: m.m[0], until: gameT + m.m[1], color: m.m[2], sub: m.m[3] || undefined }; }
      }
      /* v464 선생님 12/27: 배 보스(철갑 포함·그림자 전함)가 나올 때는 도시·섬이 끝나고 바다가 됨. 보스 경고 조금 전부터 땅의 끝이 화면 위에서 내려옴 */
      function stepSea() {
        if (seaAt == null && stageOf(stage).boss.type === 'ship' && phase !== 'intro' && phase !== 'idle' && (st >= waveLen() - 2 || phase === 'warning' || phase === 'boss')) seaAt = scroll;
      }
      function clientStep(dt) {
        gameT += dt; scroll += SCROLL * dt; stepSea();
        const me = P.find(p => p.mine);
        if (me) {
          if (me.inv > 0) me.inv -= dt;
          stepForm(me, dt); const fw = wantFire(me);
          if (fw !== me.firing || net.lastFm !== me.fm) net.lastPos = 0;   // 쏘기·변신이 바뀌면 바로 알림
          me.firing = fw; net.lastFm = me.fm;
          movePlayer(me, dt);
          if (me.alive && !me.pend && me.inv <= 0 && phase !== 'clear' && phase !== 'intro' && hitCheck(me)) { me.pend = performance.now(); me.alive = false; me.inv = 2.5; send({ k: 'hit' }); boom(me.x, me.y, 3, true); formReset(me); }
          if (performance.now() - net.lastPos > POS_MS && me.alive) { net.lastPos = performance.now(); send({ k: 'pos', x: Math.round(me.x), y: Math.round(me.y), fm: me.fm, f: me.firing ? 1 : 0, t: Math.ceil(me.fm ? me.ft : me.tcd) }); }
        }
        P.forEach(p => { if (!p.mine && p.tx != null) { const k = Math.min(1, dt * 12); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; } });
        // 적: 받은 자리에서 속도대로 조금씩 앞으로 + 부드럽게
        E.forEach(e => { e.age += dt; const tx = e.tx + e.vx * Math.min(0.25, e.age), ty = e.ty + e.vy * Math.min(0.25, e.age), k = Math.min(1, dt * 14); e.x += (tx - e.x) * k; e.y += (ty - e.y) * k; if (e.flash > 0) e.flash -= dt; });
        if (boss && boss.tx != null) { const k = Math.min(1, dt * 10); boss.x += (boss.tx - boss.x) * k; boss.y += (boss.ty - boss.y) * k; if (boss.flash > 0) boss.flash -= dt; }
        B.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; }); B = B.filter(b => !b.hit);
        IT.forEach(it => { if (it.k === 'gold') { it.x += it.vx * dt; it.y += it.vy * dt; } else it.y += 30 * dt; });
        // 보이기만 하는 총알 (실제 맞히기는 방장이 계산)
        if (phase === 'play' || phase === 'warning' || phase === 'boss') P.forEach(p => fire(p, dt, SHOT, false));
        SHOT.forEach(s => { if (s.m) steer(s, dt); s.ox = s.x; s.oy = s.y; s.x += s.vx * dt; s.y += s.vy * dt; });
        const def = boss ? stageOf(stage).boss : null;
        SHOT = SHOT.filter(s => {
          if (s.y < -20) return false;
          for (const e of E) if (Math.abs(s.x - e.x) < (e.r || 10) + 3 && Math.abs(s.y - e.y) < (e.r || 10) + 8) { spark(s.x, s.y); return false; }
          if (boss && Math.abs(s.x - boss.x) < def.hw * 0.9 && Math.abs(s.y - boss.y) < def.hh * 0.8) { spark(s.x, s.y); return false; }
          return true;
        });
        stepFx(dt);
      }

      /* ---------- 화면 ---------- */
      function render() {
        const t = gameT, now = performance.now(), rdt = Math.min(0.1, (now - lastDraw) / 1000); lastDraw = now;
        ctx.save();
        const d3 = on3() && draw3(t, rdt); ctx.imageSmoothingEnabled = true;
        const water = !!stageOf(stage).water;
        if (!d3) {
        drawBg(ctx, mapNo(stage), scroll, seaAt == null ? null : scroll - seaAt);
        E.forEach(e => { if (e.type === 'ground') drawGround(ctx, e, e.water != null ? e.water : water, t); });
        if (boss && (stageOf(stage).boss.type === 'ship' || stageOf(stage).boss.type === 'tank')) drawBossNow();
        IT.forEach(it => drawItem(ctx, it, t));
        E.forEach(e => { if (e.type !== 'ground') drawEnemy(ctx, e, t); });
        if (boss && !(stageOf(stage).boss.type === 'ship' || stageOf(stage).boss.type === 'tank')) drawBossNow();
        }
        if (boss && boss.kick > 0) boss.kick -= rdt;
        if (boss && boss.max && boss.hp > 0 && boss.hp < boss.max * 0.5 && Math.random() < (boss.hp < boss.max * 0.25 ? 0.7 : 0.35)) { const d = stageOf(stage).boss; FX.push({ smoke: true, dark: true, x: boss.x + (Math.random() * 2 - 1) * d.hw * 0.6, y: boss.y + (Math.random() * 2 - 1) * d.hh * 0.5, vx: 0, vy: 40, life: 0.7, max: 0.7, s: 6 }); }   // v173 다친 보스 연기
        // 내 총알
        SHOT.forEach(s => {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          if (s.m) { const a = Math.atan2(s.vy, s.vx) + Math.PI / 2, f = 0.8 + 0.3 * Math.sin(gameT * 60 + s.x); put(ctx, glowDot(s.o ? '110,190,255' : '255,150,50'), s.x - Math.sin(a) * 12, s.y + Math.cos(a) * 12, 0.55 * f); ctx.restore(); put(ctx, missile3(s.o ? 1 : 0), s.x, s.y, 1, a); return; }
          put(ctx, bolt3(s.o ? 1 : 0), s.x, s.y, 1, s.vx ? Math.atan2(s.vy, s.vx) + Math.PI / 2 : 0); ctx.restore();   // v435 빛 총알
        });
        // 비행기
        P.forEach(p => {
          if (!p.alive) return;
          const bt = clamp((p.x - (p.lx == null ? p.x : p.lx)) * 0.35, -1, 1); p.bank = (p.bank || 0) + (bt - (p.bank || 0)) * 0.18; p.lx = p.x;   // v173 기울기
          trail(p, rdt);
          if (!d3) drawPlane(ctx, p.slot, p.x, p.y, p.inv > 0, t, p.fm, p.bank);
          if ((p.firing || p.mf > 0) && !p.fm && Math.floor(t * 30) % 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; [-5, 5].forEach(dx => { const g = ctx.createRadialGradient(p.x + dx, p.y - 22, 0, p.x + dx, p.y - 22, 8); g.addColorStop(0, 'rgba(255,255,220,.95)'); g.addColorStop(1, 'rgba(255,170,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x + dx, p.y - 22, 8, 0, Math.PI * 2); ctx.fill(); }); ctx.restore(); }   // v173 총구 불꽃
          if (p.mf > 0) p.mf -= 1 / 60;
          if (P.length > 1 || online()) S.text(ctx, p.slot ? '2P' : '1P', p.x, p.y + 26, 11, p.slot ? '#9FD8FF' : '#FFB0B0');
          if (p.mine || p.local) { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill(); }
        });
        // 적 총알 (맨 위에 보이게)
        drawFx(d3);
        B.forEach(b => put(ctx, orb(b.k), b.x, b.y, 1));   // v435 폭발 위에 그려서 총알이 가려지지 않게
        // 폭탄
        BOMBFX.forEach(b => {   // v435 폭탄: 번쩍 → 불의 고리가 퍼짐
          const k = b.t / 1.3, r = 30 + 560 * (1 - Math.pow(1 - k, 2.2)), a = 1 - k; ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255,240,200,' + Math.max(0, 0.6 - k * 2) + ')'; ctx.fillRect(0, 0, W, H);
          const g = ctx.createRadialGradient(b.x, b.y, r * 0.62, b.x, b.y, r); g.addColorStop(0, 'rgba(255,120,30,0)'); g.addColorStop(0.7, 'rgba(255,150,40,' + 0.45 * a + ')'); g.addColorStop(0.92, 'rgba(255,240,190,' + 0.8 * a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          for (let i = 0; i < 30; i++) { const an = i / 30 * Math.PI * 2 + k * 0.6; fireball(ctx, b.x + Math.cos(an) * r * 0.86, b.y + Math.sin(an) * r * 0.86, 34 + 46 * k, clamp(0.2 + k * 0.72 + (i % 3) * 0.05, 0, 0.96), an * 3); }
        });
        if (whiteT > 0) { ctx.fillStyle = 'rgba(255,248,230,' + Math.min(0.75, whiteT * 2.4) + ')'; ctx.fillRect(0, 0, W, H); }
        drawHud(t);
        uiFrame(ctx);   // v148 보라 테두리
        ctx.restore();
      }
      function draw3(t, dt) {   // v435 3D 화면 (sky3d.js 가 그린 그림을 얹음). 아직 못 받은 스테이지면 false → 2D
        const g = G3(), def = stageOf(stage).boss, tg = boss ? target(boss.x, boss.y) : null;
        if (!g.stageReady(mapNo(stage)) && gameT > wantT) { wantT = gameT + 2; g.preload(mapNo(stage)); }   // v447 게임을 시작한 뒤에 3D 준비가 끝난 때에도 이 맵을 받게
        try {
          const im = g.frame({ stage: mapNo(stage), t, dt, scroll, sea: seaAt, E, P, boss, def, IT, wrecks: FX.filter(f => f.wreck), die: phase === 'bossdie' ? clamp(1 - phaseT / 2.2, 0, 1) : 0, aim: boss ? Math.atan2(tg.y - boss.y, tg.x - boss.x) : 0, scale: canvas.width / W });
          if (!im) return false; ctx.imageSmoothingEnabled = true; if (shake > 0) { ctx.translate(Math.sin(t * 71) * shake * 5, Math.cos(t * 83) * shake * 5); ctx.drawImage(im, -6, -8, W + 12, H + 16); } else ctx.drawImage(im, 0, 0, W, H); return true;
        } catch (e) { g.state = 'fail'; g.err = String(e && e.stack || e); return false; }
      }
      function trail(p, dt) {   // 날개 끝 흰 줄 (크게 기울 때)
        const L = p.tr = p.tr || []; L.push([p.x, p.y, p.bank || 0]); if (L.length > 16) L.shift(); if (p.fm) { L.length = 0; return; }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'butt'; ctx.lineWidth = 1.6;
        [-1, 1].forEach(sd => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], al = Math.max(0, Math.abs(b[2]) - 0.3) * 0.6 * (i / L.length); if (al <= 0.01) continue; ctx.strokeStyle = 'rgba(235,245,255,' + al + ')'; ctx.beginPath(); ctx.moveTo(a[0] + sd * 27 * (1 - 0.35 * Math.abs(a[2])), a[1] + 6 + (L.length - i + 1) * 4); ctx.lineTo(b[0] + sd * 27 * (1 - 0.35 * Math.abs(b[2])), b[1] + 6 + (L.length - i) * 4); ctx.stroke(); } }); ctx.restore();
      }
      function drawFx(d3) {
        const top = [];
        FX.forEach(f => {
          const a = Math.max(0, f.life / f.max);
          if (f.txt) { top.push(f); return; }
          if (f.smoke) { ctx.globalAlpha = a * (f.dark ? 0.8 : 0.7); put(ctx, puff(f.dark ? 1 : 0), f.x, f.y, f.s * (1 + (1 - a) * 1.8) / 13); ctx.globalAlpha = 1; return; }
          if (f.wreck) { if (d3) return; const im = spr(f.wreck), k = 0.45 + 0.55 * a; ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.4); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.scale(k, k); ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore(); return; }
          if (f.fire) { if (a > 0.62) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (a - 0.62) * 1.5; put(ctx, glowDot('255,170,70'), f.x, f.y, f.r / 9); ctx.restore(); } fireball(ctx, f.x, f.y, f.r * 1.25, 1 - a, f.rot); return; }
          if (f.ring) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * a * (f.w || 1); ctx.strokeStyle = '#FFD9A0'; ctx.lineWidth = 1 + 5 * a; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.86, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); return; }
          if (f.chip) { ctx.save(); ctx.globalAlpha = Math.min(1, a * 2); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.scale(1, Math.cos(f.rot * 1.7)); ctx.fillStyle = '#20243A'; ctx.fillRect(-f.s, -f.s * 0.6, f.s * 2, f.s * 1.2); ctx.fillStyle = Math.cos(f.rot) > 0 ? '#B9C4DA' : '#6B7690'; ctx.fillRect(-f.s * 0.8, -f.s * 0.45, f.s * 1.5, f.s * 0.6); ctx.restore(); return; }
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a * 1.6); ctx.strokeStyle = a > 0.5 ? '#FFF0B0' : '#FF9A3D'; ctx.lineWidth = f.s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 0.045, f.y - f.vy * 0.045); ctx.stroke(); ctx.restore();
        });
        top.forEach(f => { ctx.globalAlpha = Math.max(0, f.life / f.max); S.text(ctx, f.txt, f.x, f.y, 12, '#FFE48A'); ctx.globalAlpha = 1; });
      }
      function drawBossNow() {
        const def = stageOf(stage).boss, tg = target(boss.x, boss.y), ang = Math.atan2(tg.y - boss.y, tg.x - boss.x);
        drawBoss(ctx, boss, def, gameT, ang);
      }
      function drawHud(t) {
        // v148 위: 1P(빨강) · 점수(금빛) · STAGE (어두운 띠 없이 테두리 글자)
        const p0 = P[0], p1 = P[1];
        if (p0) { const w = otext(ctx, '1P', 18, 30, 22, ['#FF8A6A', '#D8201A'], 'left', 5); otext(ctx, fmtScore(p0.score), 18 + w + 8, 30, 21, ['#FFFFFF', '#FFF2C8', '#E8B84A'], 'left', 5); }
        if (p1) { const w = otext(ctx, fmtScore(p1.score), W - 18, 30, 21, ['#FFFFFF', '#E6F4FF', '#7FB8F0'], 'right', 5); otext(ctx, '2P', W - 18 - w - 8, 30, 22, ['#9FD8FF', '#2F6BE0'], 'right', 5); }
        otext(ctx, 'STAGE ' + stName(stage), p1 ? W / 2 : 330, 30, 16, ['#F2F8FF', '#9FC2E8'], 'center', 4);
        // 보스 체력
        if (boss && boss.max) {
          const def = stageOf(stage).boss;
          S.bar(ctx, 60, 50, W - 120, 8, boss.hp / boss.max, boss.hp < boss.max * 0.5 ? '#FF5A5F' : '#FF9A3D');
          otext(ctx, def.name, W / 2, 70, 13, '#FFFFFF', 'center', 3);
        }
        // 아래: 변신 · P 카드 4장 · 목숨 (2P 는 오른쪽에 거울처럼) · 폭탄
        const two = P.length > 1;
        P.forEach((p, i) => {
          const right = i === 1, dir = right ? -1 : 1, x0 = right ? W - 18 : 18, al = right ? 'right' : 'left';
          ctx.save();
          if (p.out) { otext(ctx, p.left ? '나감' : 'GAME OVER', x0, H - 82, 15, '#FF8A8A', al, 4); ctx.restore(); return; }
          // 변신
          const key = touch || !p.local ? '' : two && !online() ? (p.slot ? ',' : 'H') : 'C', cs = Math.ceil(p.tcd);
          if (p.fm === 2) otext(ctx, '로봇 ' + Math.ceil(p.ft) + '초', x0, H - 82, 17, ['#FFF2A8', '#FFB02A'], al, 4);
          else if (p.fm) otext(ctx, '변신 중…', x0, H - 82, 17, ['#FFF2A8', '#FFB02A'], al, 4);
          else if (p.tcd > 0) otext(ctx, '변신 ' + Math.floor(cs / 60) + ':' + String(cs % 60).padStart(2, '0'), x0, H - 82, 16, ['#E6F4FF', '#7FB8F0'], al, 4);
          else { const w = otext(ctx, '변신 준비!', x0, H - 82, 17, ['#FFE48A', '#FF8A1A'], al, 4); if (key) uiBadge(ctx, x0 + dir * (w + 16), H - 82, key, t); }
          // P 카드 (P 를 먹은 만큼 P 카드, 나머지는 노랑 카드)
          const pc = Math.max(0, Math.min(4, p.power - 1));
          uiPIcon(ctx, x0 + dir * 9, H - 52, t);
          for (let k = 0; k < 4; k++) uiCard(ctx, right ? x0 - 42 - k * 23 - 19 : x0 + 23 + k * 23, H - 64, k < pc, t);
          // 목숨
          for (let k = 0; k < Math.min(6, p.lives); k++) { const im = spr('p' + p.slot); ctx.drawImage(im, right ? x0 - 15 - k * 18 : x0 + k * 18, H - 33, 15, 15); }
          // 폭탄: 혼자 = 오른쪽 아래(휴대폰은 폭탄 버튼 왼쪽) · 둘이서 = 카드 옆
          const nb = Math.min(6, p.bombs);
          for (let k = 0; k < nb; k++) {
            const bx = two ? (right ? W - 172 - k * 28 : 158 + k * 28) : (touch ? W - 104 - k * 28 : W - 30 - k * 28);
            uiBomb(ctx, bx, H - 30, t);
          }
          ctx.restore();
        });
        if (touch && phase !== 'idle' && phase !== 'over') {
          const me = P.find(p => p.mine);
          ctx.save(); ctx.globalAlpha = me && me.bombs > 0 ? 0.75 : 0.35; ctx.fillStyle = '#1A1F3D'; ctx.beginPath(); ctx.arc(BOMB_BTN.x, BOMB_BTN.y, BOMB_BTN.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#3DDC84'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
          S.text(ctx, '폭탄', BOMB_BTN.x, BOMB_BTN.y, 15, '#FFFFFF');
          const ready = me && me.alive && !me.fm && me.tcd <= 0;   // v147 변신 버튼
          ctx.save(); ctx.globalAlpha = ready ? 0.8 : 0.4; ctx.fillStyle = '#1A1F3D'; ctx.beginPath(); ctx.arc(TF_BTN.x, TF_BTN.y, TF_BTN.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
          S.text(ctx, me && me.fm === 2 ? Math.ceil(me.ft) + '초' : me && me.tcd > 0 ? Math.ceil(me.tcd) + '' : '변신', TF_BTN.x, TF_BTN.y, 14, '#FFFFFF');
        }
        if (msg && msg.until > gameT) {
          const blink = msg.text.startsWith('WARNING') ? Math.floor(t * 4) % 2 === 0 : true;
          if (blink) {
            ctx.fillStyle = 'rgba(11,14,34,.55)'; ctx.fillRect(0, H / 2 - 50, W, msg.sub ? 92 : 70);
            S.text(ctx, msg.text, W / 2, H / 2 - 16, 24, msg.color);
            if (msg.sub) S.text(ctx, msg.sub, W / 2, H / 2 + 20, 14, '#FFE48A');
          }
        }
        if (phase === 'paused') {
          ctx.fillStyle = 'rgba(11,14,34,.6)'; ctx.fillRect(0, 0, W, H);
          S.text(ctx, '일시정지', W / 2, H / 2 - 10, 28, '#FFFFFF');
          S.text(ctx, touch ? '화면을 누르면 계속' : 'P 키 또는 화면을 누르면 계속', W / 2, H / 2 + 26, 14, '#FFE48A');
        }
        if (phase === 'intro' && stage === 1 && P.length && !touch) {
          if (P.length > 1 && !online()) { S.text(ctx, '1P: W A S D 이동 · F 총 · G 폭탄 · H 변신', W / 2, H - 138, 13, '#FFFFFF'); S.text(ctx, '2P: 방향키 이동 · / 총 · . 폭탄 · , 변신', W / 2, H - 118, 13, '#FFFFFF'); }
          else S.text(ctx, '이동: 방향키 · Z 총(누르고 있기) · X 폭탄 · C 변신', W / 2, H - 120, 13, '#FFFFFF');
        }
        if (phase === 'intro' && stage === 1 && touch) S.text(ctx, '화면을 끌어서 이동 · 총은 저절로 · 오른쪽 아래 폭탄·변신', W / 2, H - 120, 13, '#FFFFFF');
      }

      function loop(ts) {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.1, (ts - (last || ts)) / 1000); last = ts;
        if (phase !== 'idle' && phase !== 'over' && phase !== 'paused') {
          if (isHost()) { acc += dt; let n = 0; while (acc >= STEP && n < 6) { step(STEP); acc -= STEP; n++; } if (n >= 6) acc = 0; }
          else clientStep(dt);
          if (net && net.host && phase !== 'over' && ts - net.lastSnap >= SNAP_MS) { net.lastSnap = ts; hostSnap(); }
        } else if (phase === 'idle') { scroll += SCROLL * dt * 0.5; gameT += dt; }
        render();
        // v435 느리면 3D 를 저절로 가볍게 (2.5초씩 재어서)
        if (on3() && !(window.__GOGO_QA && window.__GOGO_QA.sky3dSoft) && (phase === 'play' || phase === 'boss')) {
          const gap = ts - last3; if (gap < 500 && document.hasFocus()) { fpsA.push(gap); fpsT += gap; }   // 가운데 값으로 재서 잠깐 멈칫한 것에는 속지 않음
          if (fpsT > 2500) { const fps = 1000 / fpsA.sort((a, b) => a - b)[fpsA.length >> 1], g = G3(); if (fps < [44, 38, 27][g.lv]) g.slower(); fpsT = 0; fpsA = []; }
        }
        last3 = ts;
      }
      function togglePause() {
        if (online()) return;
        if (phase === 'paused') { phase = pausedFrom; clock.start(); }
        else if (phase !== 'idle' && phase !== 'over') { pausedFrom = phase; phase = 'paused'; clock.stop(); }
      }
      const vis = () => { if (document.hidden && !online() && phase !== 'idle' && phase !== 'over' && phase !== 'paused') togglePause(); };
      document.addEventListener('visibilitychange', vis);
      raf = requestAnimationFrame(loop);
      // 자동 검사용 (검사 도구가 window.__GOGO_QA 를 켰을 때만)
      if (window.__GOGO_QA) window.__GOGO_QA.sky = {
        get: () => ({ phase, stage, label: stName(stage), seaAt, scroll, st, cleared, boss: boss && { hp: boss.hp, max: boss.max, t: boss.t }, P: P.map(p => ({ x: p.x, y: p.y, alive: p.alive, lives: p.lives, bombs: p.bombs, power: p.power, score: p.score, out: p.out })), E: E.length, B: B.length, IT: IT.length }),
        toBoss() { if (phase === 'play' || phase === 'intro') { phase = 'play'; st = waveLen(); } },
        killBoss() { if (boss) hurtBoss(boss.hp + 1, 0); },
        god(on) { P.forEach(p => { p.inv = on ? 9999 : 0; }); },
        stage(n) { stage = n; startStage(); },
        power(n) { P.forEach(p => { p.power = n; }); },
        tf(i) { const p = P[i || 0]; if (p) { p.tcd = 0; tryTf(p); } },   // v147 시험용
        form: () => P.map(p => ({ fm: p.fm, ft: Math.round(p.ft * 10) / 10, tcd: Math.round(p.tcd), firing: p.firing })),
        s3: () => ({ st: G3() && G3().state, err: G3() && G3().err, lv: G3() && G3().lv, on: on3() }), seek(v) { scroll = v; }, hit(d) { E.slice().forEach(e => hurtEnemy(e, d, 0)); }, bomb() { P[0].bombs = 2; doBomb(P[0]); }, look(o) { const p = P[0]; Object.assign(p, o); }, spawn(type, x, y, o) { return mk(type, x, y, o || {}).id; }, clean() { E = []; B = []; IT = []; FX = []; msg = null; }, adv(n) { for (let i = 0; i < n; i++) step(STEP); }, draw: render,   // v435 시험용
        order: v => { if (v) order = v.slice(); return order.slice(); }, bspeed: () => bspeed(), bul: () => B.map(b => Math.hypot(b.vx, b.vy)), items: () => IT.map(i => ({ k: i.k, x: i.x, y: i.y, vy: i.vy })), golds: () => P.map(p => p.gold || 0), name: () => stageOf(stage).name + '/' + stageOf(stage).boss.name,   // v447 시험용
        drop(k, x, y) { dropItem(x == null ? W / 2 : x, y == null ? 300 : y, k); },   // v147 시험용
        bg(n, scroll) { const c = document.createElement('canvas'); c.width = W; c.height = H; drawBg(c.getContext('2d'), n, scroll || 0); return c.toDataURL(); }   // v147 지도 보기용
      };

      return {
        get state() { return phase === 'over' ? 'over' : phase === 'idle' ? 'ready' : 'playing'; },
        start(o) {
          o = o || {}; mode = o.mode || 'ai'; level = C().onlyLevel || (mode === 'ai' ? (o.level || 'normal') : 'normal');   // v74 난이도 하나(어려움)면 모든 방식에 그대로
          net = null; P = []; E = []; B = []; SHOT = []; IT = []; FX = []; BOMBFX = []; boss = null; msg = null;
          stage = 1; cleared = 0; scroll = 0; nextId = 1; bombClear = 0; over = false; gameT = 0; acc = 0; pendingBooms.length = 0;
          const meName = S.myName();
          if (mode === 'online') {
            const roster = o.roster || [];
            net = { host: !!o.host, lastSnap: 0, lastPos: 0, E: new Map(), bombPend: 0 };
            for (let i = 0; i < 2; i++) {
              const r = roster[i]; if (!r) continue;
              const mine = i === o.me;
              const p = mkPlayer(i, mine ? meName : r.nick, mine ? [0, 1] : [], mine, mine);
              p.netId = r.id; P.push(p);
            }
          } else if (mode === 'local') {
            P.push(mkPlayer(0, '1P', [0], true, true));
            P.push(mkPlayer(1, '2P', [1], false, true));
          } else P.push(mkPlayer(0, meName, [0, 1], true, true));
          P.forEach(p => { p.x = spawnX(p.slot); });
          if (!fresh) order = mix(); fresh = false; wantT = 0;   // 첫 판은 미리 받아 둔 순서 그대로, 다음 판부터 새로 섞음
          startStage();
          clock.reset(); clock.start(); hooks.onState('playing');
          hooks.onButtons(online() ? [] : [{ id: 'pause', label: '일시정지 / 계속' }]);
        },
        remote(m) {   // v395 상대 신호가 이상해도(버전이 다른 기기 등) 그 판이 멈추지 않게: 모양이 틀린 신호는 버리고, 처리 중 오류도 막음
          if (!m || typeof m !== 'object') return;
          if ((m.k === 'st' && !(Array.isArray(m.p) && stageOk(m.s))) || (m.k === 'end' && !(m.s == null || stageOk(m.s)))) return;
          try { this._remote(m); } catch (e) { console.warn('[net] 신호 처리 실패', e && e.message); }
        },
        _remote(m) {
          if (!m || !net) return;
          if (m.left && !m.k) {
            if (!net.host) { if (m.wasHost) finish(false, '방장이 나가서 끝났어요'); return; }
            const p = P.find(q => q.netId === m.left) || P.find(q => !q.mine);
            if (p) { p.out = true; p.left = true; p.alive = false; p.lives = 0; }
            return;
          }
          if (net.host) {
            const p = P.find(q => !q.mine); if (!p) return;
            if (m.k === 'pos') { p.tx = m.x; p.ty = m.y; if (!p.alive) { p.x = m.x; p.y = m.y; } p.fm = m.fm || 0; p.firing = !!m.f; if (p.fm) p.ft = m.t || 0; else p.tcd = m.t || 0; }
            else if (m.k === 'hit') { if (p.alive) { p.inv = 0; killPlayer(p); } }
            else if (m.k === 'act' && m.a === 'bomb') doBomb(p);
            else if (m.k === 'quit') { p.out = true; p.left = true; p.alive = false; p.lives = 0; }
          } else {
            if (m.k === 'st') applySnap(m);
            else if (m.k === 'end') { P.forEach((p, i) => { if (m.sc && m.sc[i] != null) p.score = m.sc[i]; }); if (stageOk(m.s)) stage = m.s; if (Number.isFinite(m.cl)) cleared = m.cl; finish(!!m.win, m.why); }
          }
        },
        press(id) {
          if (id === 'pause') return togglePause();
          if (id === 'resign' && phase !== 'over' && phase !== 'idle') {
            if (online() && !net.host) { send({ k: 'quit' }); finish(false, '그만했어요'); return; }
            finish(false, '그만했어요');
          }
        },
        togglePause,
        action() {},
        destroy() {
          cancelAnimationFrame(raf); input.off();
          canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointermove', pm);
          ['pointerup', 'pointercancel'].forEach(ev => canvas.removeEventListener(ev, pu));
          document.removeEventListener('visibilitychange', vis);
        }
      };
    }
  };
})();
