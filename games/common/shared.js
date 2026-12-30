/* gogo?gogo! — 게임 공통 도구 (픽셀 블록 그리기, 캔버스 설정, 플레이 시간 측정, 스와이프) */
(function () {
  'use strict';
  window.GoGames = window.GoGames || {};

  const P = {
    // 게임 화면은 테마와 관계없이 '어두운 오락실 스크린'으로 통일합니다.
    BOARD: '#161C3A', PANEL: '#0F1430', GRID: '#20294F', INK: '#EEF1FF', DIM: '#8FD3FF',   // v58: DIM 회색빛(#8A93C0) → 밝은 하늘색 (선생님: 회색 쓰지 않기)
   
    PIECE: { I: '#3BC8F5', O: '#FFD23F', T: '#A66BFF', S: '#3DDC84', Z: '#FF5A5F', J: '#4C7DFF', L: '#FF9A3D' },

    setup(canvas, w, h) {
      // 화면에 크게 표시될수록 해상도도 올려서 선명하게 (최대 3배)
      const shown = canvas.clientWidth || w;
      const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1) * Math.max(1, shown / w));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      return ctx;
    },

    // 그림 불러오기 (Meshy로 만든 게임 그림). 다 불러오면 'gogo:img' 알림
    img(name) {
      const cache = P._imgs || (P._imgs = {});
      if (cache[name]) return cache[name];
      const im = new Image(); im.decoding = 'async'; im.src = 'img/game/' + name + (name.includes('.') ? '' : '.png'); cache[name] = im;   // v202 이름에 확장자가 있으면 그대로 (aurora.jpg)
      im.onload = () => { try { window.dispatchEvent(new Event('gogo:img')); } catch (e) { /* noop */ } };
      return im;
    },
    ok(im) { return im && im.complete && im.naturalWidth > 0; },
    // 그림을 칸에 꽉 채워 그리기 (비율 유지, 넘치는 부분 잘라냄)
    cover(ctx, im, x, y, w, h) {
      const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / k, sh = h / k;
      ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
    },
    // 블록 판 바탕: 밤하늘 그림 + 살짝 어둡게
    boardBg(ctx, x, y, w, h) {   // v202 오로라 우주 도시 (Gemini) · v221 선생님 11/27 "도시라 블록이 잘 안 보임" → 오로라 아래 한옥 시골 마을(불빛 없는 검은 그림자) · 없으면 예전 그림
      let im = P.img('village.jpg'); if (!P.ok(im)) im = P.img('aurora.jpg'); if (!P.ok(im)) im = P.img('sky');
      if (!P.ok(im)) { ctx.fillStyle = P.BOARD; ctx.fillRect(x, y, w, h); return; }
      ctx.save(); ctx.imageSmoothingEnabled = true; P.cover(ctx, im, x, y, w, h);
      ctx.fillStyle = 'rgba(10,12,40,.32)'; ctx.fillRect(x, y, w, h); ctx.restore();
    },
    // 보석 블록: 회색 보석 그림에 색을 입혀 저장해 두고 씀
    _gem: {},
    gem(color) {   // v202 깎은 보석 블록 (코드로 그림 · 48px 한 번 그려 두고 줄여 씀): 윗면 밝게 · 옆면 · 가운데 판 · 반짝임
      if (P._gem[color]) return P._gem[color];
      const S = 48, c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'), n = parseInt(color.slice(1), 16), R0 = n >> 16, G0 = n >> 8 & 255, B0 = n & 255;
      const sh = k => 'rgb(' + [R0, G0, B0].map(v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))).join(',') + ')';
      const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
      const o = 2, b = 10, e = S - 2;
      g.fillStyle = sh(-0.65); g.fillRect(0, 0, S, S);   // 테두리
      poly([[o, o], [e, o], [e - b, o + b], [o + b, o + b]], sh(0.55));   // 위 (가장 밝게)
      poly([[o, o], [o + b, o + b], [o + b, e - b], [o, e]], sh(0.25));   // 왼쪽
      poly([[e, o], [e, e], [e - b, e - b], [e - b, o + b]], sh(-0.25));   // 오른쪽
      poly([[o, e], [o + b, e - b], [e - b, e - b], [e, e]], sh(-0.45));   // 아래 (가장 어둡게)
      const gr = g.createLinearGradient(0, o + b, 0, e - b); gr.addColorStop(0, sh(0.2)); gr.addColorStop(1, sh(-0.1));
      g.fillStyle = gr; g.fillRect(o + b, o + b, e - o - 2 * b, e - o - 2 * b);   // 가운데 판
      g.fillStyle = 'rgba(255,255,255,.55)'; poly([[o + b, o + b], [o + b + 14, o + b], [o + b, o + b + 14]], 'rgba(255,255,255,.35)');
      g.fillStyle = '#FFFFFF'; g.fillRect(6, 5, 7, 3); g.fillRect(5, 6, 3, 6);   // 반짝임
      g.fillRect(34, 32, 3, 3);
      return (P._gem[color] = c);
    },
    block(ctx, x, y, s, color) {
      const gm = s >= 8 ? P.gem(color) : null;
      if (gm) { const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; ctx.drawImage(gm, x, y, s, s); ctx.imageSmoothingEnabled = sm; return; }
      P.flat(ctx, x, y, s, color);
    },
    // 도트 느낌의 입체 블록 (밝은 위·왼쪽, 어두운 아래·오른쪽)
    flat(ctx, x, y, s, color) {
      const b = Math.max(2, Math.round(s / 8));
      ctx.fillStyle = color; ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.fillRect(x, y, s, b); ctx.fillRect(x, y, b, s);
      ctx.fillStyle = 'rgba(0,0,0,.30)'; ctx.fillRect(x, y + s - b, s, b); ctx.fillRect(x + s - b, y, b, s);
    },

    text(ctx, str, x, y, size, color, align) {
      ctx.font = size + 'px "Press Start 2P", "Courier New", monospace';
      ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
      ctx.fillText(String(str), x, y);
    },

    // 일시정지 시간을 뺀 실제 플레이 시간
    clock() {
      let acc = 0, t0 = null;
      return {
        start() { if (t0 == null) t0 = performance.now(); },
        stop() { if (t0 != null) { acc += performance.now() - t0; t0 = null; } },
        reset() { acc = 0; t0 = null; },
        sec() { return Math.round((acc + (t0 != null ? performance.now() - t0 : 0)) / 1000); }
      };
    },

    // 화면 밀기(스와이프) → 'left' | 'right' | 'up' | 'down' | 'tap'
    swipe(el, cb) {
      let sx = 0, sy = 0, id = null;
      const down = e => { sx = e.clientX; sy = e.clientY; id = e.pointerId; };
      const up = e => {
        if (e.pointerId !== id) return; id = null;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return cb('tap');
        cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); };
    },
    // 손가락을 떼지 않아도 미는 순간 바로 알려 줌. 누른 채 꺾으면 꺾을 때마다 다시 알려 줌 (스네이크)
    swipeLive(el, cb, min) {
      min = min || 14; let x = 0, y = 0, id = null;
      const down = e => { if (id !== null && e.isPrimary === false) return; x = e.clientX; y = e.clientY; id = e.pointerId; try { el.setPointerCapture(id); } catch (err) { /* noop */ } };
      const move = e => {
        if (e.pointerId !== id) return;
        const dx = e.clientX - x, dy = e.clientY - y, a = Math.abs(dx), b = Math.abs(dy), m = Math.max(a, b);
        if (m < min || (m < min * 2.5 && m < Math.min(a, b) * 1.4)) return;   // 비스듬하면 조금 더 보고 정함
        x = e.clientX; y = e.clientY; cb(a > b ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      };
      const up = e => { if (e.pointerId === id) { move(e); id = null; } }, stop = e => { if (e.pointerId === id) id = null; };
      const L = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', stop]];
      L.forEach(([k, f]) => el.addEventListener(k, f));
      return () => L.forEach(([k, f]) => el.removeEventListener(k, f));
    }
  };
  window.GoPixel = P;
  // 게임 그림 미리 불러오기 (첫 화면을 방해하지 않게 조금 늦게)
  P.img('village.jpg'); P.img('sky');
  setTimeout(() => ['wood', 'grass', 'apple', 'tray', 'table'].concat(['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].flatMap(k => ['w_' + k, 'b_' + k])).forEach(n => P.img(n)), 1200);
})();

/* ------------------------------------------------------------------
 * 게임 설정 모음 (GoSettings)
 *  - 각 게임 폴더의 settings.js 가 GoSettings.register({...}) 로 등록합니다.
 *  - 포인트·승리 조건·배경음악·소개 문구를 게임 폴더 안에서 따로 관리하기 위한 장치입니다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const all = {};
  const CAT_ORDER = ['puzzle', 'arcade', 'board', 'sports', 'action', 'shooting', 'study'];
  const catIdx = c => { const i = CAT_ORDER.indexOf(c); return i < 0 ? 99 : i; };
  // v130 top: 분류와 상관없이 맨 앞 (작을수록 앞 · skillcom RPG 1 · Skillcom Fight 2)
  const byCat = (a, b) => (a.top || 99) - (b.top || 99) || catIdx(a.category) - catIdx(b.category) || (a.order || 99) - (b.order || 99);
  window.GoSettings = {
    // 카테고리 폴더 이름 → 화면에 보이는 이름 (games/ 아래 폴더와 같게 유지)
    CATEGORIES: { puzzle: '퍼즐', arcade: '아케이드', board: '보드게임', sports: '스포츠', action: '액션', shooting: '슈팅', study: '공부?' },
    register(s) {
      s.points = Object.assign({ win: 2, lose: -1 }, s.points || {});
      all[s.id] = s;
      return s;
    },
    get: id => all[id] || null,
    // v55: '전체' 목록도 분류 순서(퍼즐 → 아케이드 → 보드게임 → 스포츠 → 액션 → 슈팅 → 공부?) 대로, 같은 분류 안에서는 order 순
    list: () => Object.values(all).filter(s => !s.hidden).sort(byCat),
    listAll: () => Object.values(all).sort(byCat),
    ids: () => Object.keys(all),
    // 한 판 결과 → { win, delta }  (delta = 이번 판 포인트 변화. 실제 지급은 최하 0P 규칙 적용)
    // v61: 컴퓨터 1~10단계 (바둑·오목·장기·체스·알까기) — settings.js 에서 Object.assign 으로 붙여 씀
    //  랭킹 점수 = 이긴 단계 × 100 (1단계 100 … 10단계 1000), 랭킹 표시는 'N단계'. 온라인 승리는 online 점수
    //  v63 opt.free = 이 단계까지는 자유롭게 고름, 그 위는 바로 아래 단계를 이겨야 열림 · opt.ai = 마지막 단계를 이기면 'AI 대전'(l11, 1100점) 열림
    steps(n, online, opt) {
      opt = opt || {};
      const aiLevels = [], levelNames = {}, levelScore = { online: online || 300 };
      for (let i = 1; i <= n; i++) { aiLevels.push('l' + i); levelNames['l' + i] = i + '단계'; levelScore['l' + i] = i * 100; }
      if (opt.ai) { aiLevels.push('l' + (n + 1)); levelNames['l' + (n + 1)] = 'AI 대전'; levelScore['l' + (n + 1)] = (n + 1) * 100; }
      return { aiLevels, levelNames, levelScore, defaultLevel: 'l2', stepLevels: n, unlockFree: opt.free || 0, records: true,
        scoreText: v => (!v ? '-' : v > n * 100 ? 'AI 격파' : Math.round(v / 100) + '단계') };
    },
    pointsFor(id, win, variant) {
      const s = all[id]; if (!s) return { win, delta: 0 };
      const table = (variant && s.points[variant]) || s.points;
      return { win, delta: win ? table.win : table.lose };
    }
  };
})();

/* ------------------------------------------------------------------
 * 배경음악 (GoBGM)
 *  - 게임 폴더의 bgm/ 안에 settings.js 에 적힌 파일(기본 bgm.mp3)을 넣으면 자동으로 재생됩니다.
 *  - 파일이 없으면 조용히 넘어가고, 음악 버튼도 나타나지 않습니다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const KEY = 'gogogogo.bgmMuted';
  let muted = false; try { muted = localStorage.getItem(KEY) === '1'; } catch (e) { /* noop */ }
  const subs = new Set();
  const B = { audio: null, id: null, ready: false, wanted: false, file: '', fading: false };
  let base = '', folder = '', next = null, fadeT = 0; const pos = {}, bad = {};   // v404 곡 바꾸기: 돌아왔을 때 이어서 틀 자리 · 못 읽은 곡
  const emit = () => subs.forEach(fn => { try { fn(B); } catch (e) { /* noop */ } });
  B.onChange = fn => { subs.add(fn); return () => subs.delete(fn); };
  B.isMuted = () => muted;
  B.load = function (id) {
    B.stop();
    const s = window.GoSettings.get(id);
    if (!s || !s.bgm || !s.bgm.file) return;
    const a = new Audio(s.folder + '/' + s.bgm.file);
    a.loop = s.bgm.loop !== false; a.volume = s.bgm.volume == null ? 0.5 : s.bgm.volume; a.preload = 'auto';
    a.addEventListener('canplay', () => { if (B.audio !== a) return; if (!B.ready) { B.ready = true; emit(); } if (B.wanted && !muted && a.paused) a.play().catch(() => {}); });
    a.addEventListener('error', () => { if (B.audio !== a) return; if (B.file !== base) { bad[B.file] = Date.now(); setSrc(a, base, false); return; } B.ready = false; emit(); });   // v404 고른 곡을 못 읽으면 기본 곡으로
    base = B.file = s.bgm.file; folder = s.folder; next = null; Object.keys(pos).forEach(k => delete pos[k]);
    B.audio = a; B.id = id; B.ready = false; emit();
  };
  /* v404 게임 안에서 곡 바꾸기: B.swap('bgm/f1.mp3', { keep: true }) — 지금 곡을 0.4초 동안 줄인 뒤 바꿈 · keep = 다시 돌아오면 듣던 자리부터
   *  음악을 꺼 둔 동안에는 받지 않고 기억만 했다가 켤 때 바꿈 (데이터 아끼기) · 같은 곡이면 아무 일도 안 함 */
  function setSrc(a, file, keep) {
    if (a.dataset.keep === '1' && a.currentTime > 0) pos[B.file] = a.currentTime;
    B.file = file; a.dataset.keep = keep ? '1' : ''; a.src = folder + '/' + file; a.load();
    const at = keep ? pos[file] || 0 : 0;
    if (at > 1) a.addEventListener('loadedmetadata', () => { if (B.file === file && at < a.duration - 5) { try { a.currentTime = at; } catch (e) { /* noop */ } } }, { once: true });
    if (B.wanted && !muted) a.play().catch(() => {});
  }
  function fadeEnd(vol) { clearInterval(fadeT); fadeT = 0; if (B.fading && B.audio) B.audio.volume = vol; B.fading = false; }
  B.swap = function (file, o) {
    const a = B.audio, keep = !!(o && o.keep); if (!a || !file) return;
    if (bad[file] && Date.now() - bad[file] < 6e4) file = base;
    if (muted) { next = file === B.file ? null : { file, keep }; return; }
    if (B.fading) { next = { file, keep }; return; }   // 줄이는 중이면 마지막에 고른 곡으로
    if (file === B.file) return;
    next = { file, keep };
    const done = () => { const n = next; next = null; if (n && n.file !== B.file) setSrc(a, n.file, n.keep); };
    if (a.paused) { done(); return; }
    const v = a.volume; let i = 8; B.fading = true;
    fadeT = setInterval(() => {
      if (B.audio !== a) { clearInterval(fadeT); fadeT = 0; B.fading = false; return; }
      if (--i > 0 && !a.paused) { a.volume = v * i / 8; return; }
      fadeEnd(v); if (!muted) done();
    }, 50);
  };
  B.play = function () { B.wanted = true; if (B.audio && B.ready && !muted) B.audio.play().catch(() => {}); };
  B.pause = function () { B.wanted = false; if (B.audio) B.audio.pause(); };
  B.restart = function () { if (B.audio) { try { B.audio.currentTime = 0; } catch (e) { /* noop */ } } B.play(); };
  B.stop = function () {
    B.wanted = false; clearInterval(fadeT); fadeT = 0; B.fading = false; next = null;
    if (B.audio) { B.audio.pause(); B.audio.removeAttribute('src'); try { B.audio.load(); } catch (e) { /* noop */ } }
    B.audio = null; B.id = null; B.ready = false; emit();
  };
  B.toggleMute = function () {
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* noop */ }
    if (B.audio) { if (muted) B.audio.pause(); else { if (next && !B.fading) { const n = next; next = null; if (n.file !== B.file) setSrc(B.audio, n.file, n.keep); } if (B.wanted) B.audio.play().catch(() => {}); } }
    emit(); return muted;
  };
  window.GoBGM = B;
})();
