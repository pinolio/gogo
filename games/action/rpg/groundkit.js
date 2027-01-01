/* 땅 그리기 도구 모음 (2027-01-01 선생님 "큰마을입장 다해줘")
 *  · world.js 와 alive.js 에 있던 것을 그대로 옮김: 일꾼(groundworker.js)은 화면과 따로 돌아서 world.js 를 못 읽으므로 둘이 함께 쓰는 것만 여기에 둠
 *  · seeded 씨앗 난수, shade 색 밝기, noise2 부드러운 잡음, cityWall 성벽, paddy 가을과 겨울 논 */
window.GoRPGGroundKit = (() => {
  'use strict';
  const TS = 32;
  function seeded(seed) {
    let h = 2166136261; for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  function noise2(seed) {   // 부드러운 값 잡음 (칸 단위)
    const r = seeded(seed), G = new Map(); const v = (x, y) => { const k = (x + 4096) * 16384 + (y + 4096); let q = G.get(k); if (q === undefined) { q = r(); G.set(k, q); } return q; };   // v389 글자 열쇠 → 숫자 열쇠 (같은 값 · 더 빠르게)
    return (x, y, s) => { const X = x / s, Y = y / s, x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, sm = t => t * t * (3 - 2 * t);
      const a = v(x0, y0), b = v(x0 + 1, y0), c = v(x0, y0 + 1), d = v(x0 + 1, y0 + 1); return (a + (b - a) * sm(fx)) * (1 - sm(fy)) + (c + (d - c) * sm(fx)) * sm(fy); };
  }
  const P31 = 2147483647, hash = (a, b) => { let x = (a * 7919 + b * 104729 + 1013) % P31; for (let i = 0; i < 3; i++) x = x * 48271 % P31; return x / P31; };   // life.js 와 같은 값
  function paddy(x, f, TS, s) {
    if (!s) return; const X0 = f.x * TS + 4, Y0 = f.y * TS + 4, W = f.w * TS - 8, Hh = f.h * TS - 8; x.save(); x.beginPath(); x.rect(X0, Y0, W, Hh); x.clip();
    x.fillStyle = s === 1 ? 'rgba(58,140,52,.42)' : s === 2 ? 'rgba(214,160,40,.62)' : 'rgba(150,112,62,.62)'; x.fillRect(X0, Y0, W, Hh);
    for (let b = Y0 + 9, r = 0; b < Y0 + Hh; b += s === 3 ? 13 : 9, r++) for (let a = X0 + 5 + (r % 2) * 4; a < X0 + W - 2; a += 9) { const h = s === 3 ? 3 : 7 + hash(Math.round(a), r) * 4, l = (hash(r, Math.round(a)) - 0.5) * 4; x.strokeStyle = s === 1 ? (r % 2 ? '#4FA83C' : '#6CC24A') : s === 2 ? (r % 2 ? '#E8B83A' : '#F5D368') : '#C9A15A'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(a - 2, b); x.lineTo(a - 2 + l, b - h); x.moveTo(a + 1, b); x.lineTo(a + 2 + l, b - h * 0.8); x.stroke(); if (s === 2) { x.fillStyle = '#FFE08A'; x.fillRect(a + l - 3, b - h - 1, 2, 3); } }
    x.restore();
  }
  function cityWall(img79, mk) {
    /* 나라마다 다른 성벽과 성문: face 벽 앞면을 떼어 오는 그림 [이름, x, y, 너비, 높이] · top 여장까지 그림에 있음 · walk 성벽 길 [바닥, 줄] · rim [그늘, 밝은 돌, 옆면] · gate 앞(남)·뒤(북)·옆 성문 [그림, 폭] · door 닫힌 문짝 [반 너비, 키, 네모난 문] · bow 군사 [앞모습, 옆·뒷모습] */
    /* v577 (선생님 12/31 "성문 안쪽에서 봤을 때 성벽이 이어진 느낌이 없어"): 성벽 앞면 = 성문 그림의 돌벽을 그대로 이어 붙인 n_<나라>_wallface,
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
    return { WALLST, wallImgs, paintCityWall };
  }
  return { seeded, shade, noise2, paddy, cityWall };
})();
