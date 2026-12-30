/* 마을 바닥 그리기 (선생님 12/28 「건물이랑 길이랑 너무 부자연스러워. 건물 기준으로 길이랑 마을 이미지들을 수정해줘」)
 *  · 길, 마당, 집터를 한 덩어리 흙으로 이어 그림 (따로 그리면 사이에 풀 띠가 생김)
 *  · 가장자리는 잡음으로 들쭉날쭉하게 갈라 풀이 흙으로 스며들고, 붓으로 그린 풀포기와 잔돌을 얹음
 *  · 집 밑에는 납작하고 부드러운 그림자, 문 앞에는 길까지 디딤돌
 *  바닥 무늬 = img/v79/vg_*.webp (이어 붙는 그림) · 쓰는 곳 = korvil.js, natcity.js paint */
(() => {
  'use strict';
  const TS = 32, K = 4, N = 256;
  let NZ = null;
  function noise() {   // 이어 붙는 잡음 (0~1) · 한 번만 만듦
    if (NZ) return NZ; let s = 90210; const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); NZ = new Float32Array(N * N);
    [[4, 0.5], [8, 0.3], [32, 0.2]].forEach(([c, a]) => { const g = Float32Array.from({ length: c * c }, r), q = N / c, sm = t => t * t * (3 - 2 * t);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / q, Y = y / q, i = X | 0, j = Y | 0, u = sm(X - i), v = sm(Y - j), at = (p, o) => g[(o % c) * c + p % c]; NZ[y * N + x] += a * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v); } });
    return NZ;
  }
  /* 모양을 그리면 부드럽고 들쭉날쭉한 가면을 돌려줌 · blur = 번지는 칸(px), rag = 들쭉날쭉한 정도, soft = 가장자리 두께 */
  function mask(T, W, H, shape, { blur = 14, rag = 0.5, soft = 0.12, grow = 0, hole = 0 } = {}) {
    const w = Math.ceil(W / K), h = Math.ceil(H / K), [m, x] = T.mk(w, h); x.save(); x.scale(1 / K, 1 / K); x.fillStyle = x.strokeStyle = '#000'; x.lineCap = x.lineJoin = 'round'; shape(x); x.restore();
    const b = Math.max(1, blur / K), [s, sx] = T.mk(Math.ceil(w / b), Math.ceil(h / b)); sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high'; sx.drawImage(m, 0, 0, w / b, h / b); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, s.width * b, s.height * b);
    const d = x.getImageData(0, 0, w, h), p = d.data, n = noise(), A = new Float32Array(w * h); let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let y = 0, i = 0; y < h; y++) for (let a = 0; a < w; a++, i++) { const v = p[i * 4 + 3] / 255; if (!v) continue; const q = v + grow + (n[(y & 255) * N + (a & 255)] - 0.5) * rag, t = Math.max(0, Math.min(1, (q - 0.5 + soft) / (soft * 2))); A[i] = t; p[i * 4 + 3] = t * 255; if (t) { if (a < x0) x0 = a; if (a > x1) x1 = a; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (hole) {   // 흙으로 둘러싸인 작은 풀밭 조각은 메움 (hole = 가장 큰 넓이, 칸)
      const S = new Uint8Array(w * h), max = hole * (TS / K) ** 2; for (let i = 0; i < w * h; i++) { if (S[i] || A[i] > 0.98) continue; const q = [i]; S[i] = 1; for (let k = 0; k < q.length; k++) { const j = q[k], a = j % w; [a > 0 ? j - 1 : -1, a < w - 1 ? j + 1 : -1, j - w, j + w].forEach(n => { if (n >= 0 && n < w * h && !S[n] && A[n] <= 0.98) { S[n] = 1; q.push(n); } }); } if (q.length < max) q.forEach(j => { A[j] = 1; p[j * 4 + 3] = 255; }); }
    }
    x.putImageData(d, 0, 0); return { c: m, A, w, h, box: x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1] };
  }
  /* 가면이 있는 128픽셀 칸만 칠하게 자름: 큰 도시에서 빈 땅까지 여러 번 겹쳐 칠하던 것을 없앰 (모습은 같음 · 12/30) */
  function tiles(m, W, H, off, x) {
    const k = 32, Q = k * K; if (!m.on) { const D = m.D || (m.D = m.c.getContext('2d').getImageData(0, 0, m.w, m.h).data); m.on = []; for (let ty = 0; ty * k < m.h; ty++) for (let tx = 0; tx * k < m.w; tx++) { let any = false; const a0 = Math.max(0, tx * k - 1), a1 = Math.min(m.w, tx * k + k + 1), b1 = Math.min(m.h, ty * k + k + 1); for (let j = Math.max(0, ty * k - 1); j < b1 && !any; j++) for (let i = a0; i < a1; i++) if (D[(j * m.w + i) * 4 + 3]) { any = true; break; } if (any) m.on.push([tx, ty]); } }
    x.beginPath(); m.on.forEach(([a, b]) => x.rect(a * Q, b * Q + off, Q, Q)); x.clip();
  }
  let tmp = null;
  /* 가면은 이미 부드러워서 크게 늘릴 때 'low' 로 충분함 ('high' 는 수도 한 곳에 3초) */
  function fill(x, T, W, H, m, style, alpha = 1, off = 0) {   // 가면 모양으로 무늬 칠하기
    if (!m.box) return; const [bx, by, bw, bh] = m.box, X = bx * K, Y = by * K, w = bw * K, h = bh * K;   // 칠할 네모 자리만
    if (typeof style === 'string') { x.save(); x.globalAlpha = alpha; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'low'; const [c, q] = T.mk(bw, bh); q.drawImage(m.c, -bx, -by); q.globalCompositeOperation = 'source-in'; q.fillStyle = style; q.fillRect(0, 0, bw, bh); tiles(m, W, H, off, x); x.drawImage(c, X, Y + off, w, h); x.restore(); return; }
    /* 512픽셀 조각으로 나눠 칠함: 빈 조각은 건너뛰고 꽉 찬 조각은 바로 칠함 → 수도(1637만 픽셀)에 들어가는 시간과 메모리(그림 한 장 65MB)를 줄임 (12/28) */
    const Q = 512, k = Q / K; if (!tmp) tmp = T.mk(Q, Q); const [c, q] = tmp, D = m.D || (m.D = m.c.getContext('2d').getImageData(0, 0, m.w, m.h).data);
    for (let ty = Math.floor(by / k); ty * k < by + bh; ty++) for (let tx = Math.floor(bx / k); tx * k < bx + bw; tx++) {
      const a0 = Math.max(0, tx * k - 1), a1 = Math.min(m.w, tx * k + k + 1), b0 = Math.max(0, ty * k - 1), b1 = Math.min(m.h, ty * k + k + 1); let any = false, all = true;
      for (let j = b0; j < b1 && (all || !any); j++) for (let i = a0; i < a1; i++) { const v = D[(j * m.w + i) * 4 + 3]; if (v) any = true; if (v < 255) all = false; if (any && !all) break; }
      if (!any) continue; const ox = tx * Q, oy = ty * Q, tw = Math.min(Q, W - ox), th = Math.min(Q, H - oy);
      if (all && !off) { x.save(); x.globalAlpha = alpha; x.fillStyle = style; x.fillRect(ox, oy, tw, th); x.restore(); continue; }
      q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, Q, Q); q.setTransform(1, 0, 0, 1, -ox, -oy); q.imageSmoothingEnabled = true; q.drawImage(m.c, 0, 0, m.w * K, m.h * K); q.globalCompositeOperation = 'source-in'; q.fillStyle = style; q.fillRect(ox, oy, Q, Q);
      x.save(); x.globalAlpha = alpha; x.drawImage(c, 0, 0, tw, th, ox, oy + off, tw, th); x.restore();
    }
  }
  const free = () => { tmp = null; };
  const pat = (x, T, n, need, k = 1) => { const im = T.img79('vg_' + n); if (!im) { need.push('vg_' + n); return null; } const p = x.createPattern(im, 'repeat'); if (k !== 1 && p.setTransform) p.setTransform(new DOMMatrix().scale(k)); return p; };
  function tuft(x, a, b, s, snow, r) {   // 붓으로 그린 풀포기
    const C = snow ? ['#8FA6BF', '#C6D6E8', '#FFFFFF'] : ['#4A6420', '#6B8A30', '#93AE4A']; x.lineCap = 'round'; const n = 4 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) { const t = i / (n - 1) - 0.5, L = s * (0.7 + r() * 0.5) * (1 - Math.abs(t) * 0.5); x.strokeStyle = C[Math.min(2, Math.floor(r() * 3))]; x.lineWidth = 1.1 + r() * 0.7; x.beginPath(); x.moveTo(a + t * s * 0.45, b); x.quadraticCurveTo(a + t * s * 0.7, b - L * 0.6, a + t * s * 1.5, b - L); x.stroke(); }
  }
  function pebble(x, a, b, s, snow, r) { const g = Math.floor(r() * 3); x.fillStyle = 'rgba(50,34,16,.3)'; x.beginPath(); x.ellipse(a + 0.8, b + s * 0.35, s, s * 0.55, 0, 0, 7); x.fill(); x.fillStyle = snow ? '#AEBCCF' : ['#A79B84', '#B6A88E', '#958A76'][g]; x.beginPath(); x.ellipse(a, b, s, s * 0.68, r() - 0.5, 0, 7); x.fill(); x.fillStyle = snow ? '#F4F8FF' : 'rgba(255,248,226,.45)'; x.beginPath(); x.ellipse(a - s * 0.2, b - s * 0.24, s * 0.55, s * 0.28, 0, 0, 7); x.fill(); }
  function trim(x, m, r, snow, step = 1) {   // 가장자리에 풀포기와 잔돌
    const { A, w, h } = m; for (let y = 3; y < h - 3; y += 3) for (let a = 3; a < w - 3; a += 3) { const v = A[y * w + a]; if (v < 0.12 || v > 0.72) continue; const q = r(); if (q > 0.34 * step) continue; const X = a * K + r() * 8 - 4, Y = y * K + r() * 8 - 2; if (q < 0.07 * step) pebble(x, X, Y, 1.8 + r() * 2.6, snow, r); else tuft(x, X, Y + 2, 6 + r() * 6, snow, r); }
  }
  function ao(x, cx, by, w, d = 1) {   // 땅에 붙은 그림자: 넓고 옅은 것 + 좁고 진한 것
    [[w * 0.6, 20 * d, 0.34, -2], [w * 0.5, 9 * d, 0.42, -3]].forEach(([rx, ry, al, o]) => { x.save(); x.translate(cx + (rx > w * 0.55 ? 5 : 0), by + o); x.scale(1, ry / rx); const g = x.createRadialGradient(0, 0, rx * 0.5, 0, 0, rx); g.addColorStop(0, `rgba(34,24,12,${al})`); g.addColorStop(0.7, `rgba(34,24,12,${al * 0.55})`); g.addColorStop(1, 'rgba(34,24,12,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill(); x.restore(); });
  }
  function steps(x, T, cx, y0, y1, r, snow) {   // 문 앞 디딤돌
    const st = T.img79('vg_flag'); for (let y = y0 + 9, i = 0; y < y1 - 4; y += 15, i++) { const a = cx + (i % 2 ? 5 : -5) + r() * 4 - 2, rx = 13 + r() * 4, ry = 6.4 + r() * 1.4; x.fillStyle = 'rgba(50,34,14,.4)'; x.beginPath(); x.ellipse(a + 1, y + 2.4, rx + 1, ry + 0.8, 0, 0, 7); x.fill(); x.save(); x.beginPath(); x.ellipse(a, y, rx, ry, (r() - 0.5) * 0.16, 0, 7); x.clip(); x.fillStyle = snow ? '#C9D4E2' : '#B9AD96'; x.fillRect(a - 20, y - 10, 40, 20); if (st) { x.globalAlpha = 0.75; x.drawImage(st, 40, 12, 46, 30, a - 20, y - 10, 40, 20); x.globalAlpha = 1; } x.fillStyle = 'rgba(255,250,232,.28)'; x.fillRect(a - 20, y - 10, 40, 6); x.restore(); }
  }
  function plot(x, T, f, tex, r, snow) {   // 논밭 한 뙈기: 흙둑 → 무늬 → 안쪽 그림자
    const X = f.x * TS, Y = f.y * TS, w = f.w * TS, h = f.h * TS, wob = (o, seed) => { x.beginPath(); const P = []; const S = 26; for (let a = 0; a < w; a += S) P.push([X + a, Y]); for (let b = 0; b < h; b += S) P.push([X + w, Y + b]); for (let a = w; a > 0; a -= S) P.push([X + a, Y + h]); for (let b = h; b > 0; b -= S) P.push([X, Y + b]); const cx = X + w / 2, cy = Y + h / 2; const Q = P.map(([a, b], i) => { const j = Math.sin(i * 2.3 + f.x + f.y) * 2.2; return [a + Math.sign(a - cx) * (o + j), b + Math.sign(b - cy) * (o + j)]; }); Q.forEach(([a, b], i) => { const [c, d] = Q[(i + 1) % Q.length], e = [(a + c) / 2, (b + d) / 2]; if (!i) x.moveTo(...e); else x.quadraticCurveTo(a, b, ...e); }); x.closePath(); };
    const wet = f.k === 13; x.save(); x.fillStyle = 'rgba(30,24,8,.22)'; wob(9); x.fill(); x.fillStyle = snow ? '#C3CDDA' : wet ? '#8C7146' : '#8A6840'; wob(5); x.fill(); x.fillStyle = snow ? '#EEF3FA' : wet ? '#A98E5C' : '#A07C4E'; wob(3); x.fill(); wob(wet ? -5 : -2); x.clip();
    if (tex) { const p = x.createPattern(tex, 'repeat'); if (p.setTransform) p.setTransform(new DOMMatrix().translate(X, Y)); x.fillStyle = p; } else x.fillStyle = wet ? '#6E9A84' : '#7E5732'; x.fillRect(X - 8, Y - 8, w + 16, h + 16); const g = x.createLinearGradient(0, Y, 0, Y + 14); g.addColorStop(0, 'rgba(30,20,6,.4)'); g.addColorStop(1, 'rgba(30,20,6,0)'); x.fillStyle = g; x.fillRect(X - 8, Y - 4, w + 16, 18); x.restore();
    for (let i = 0; i < (w + h) / 13; i++) { const s = r() < 0.5, a = s ? X + r() * w : X + (r() < 0.5 ? -5 : w + 5), b = s ? Y + (r() < 0.35 ? -3 : h + 6) : Y + r() * h; tuft(x, a, b, 7 + r() * 5, snow, r); }
  }
  /* 옛 소품 그림 → 새 건물과 같은 화풍의 그림 [새 이름, 폭 배수, 눈 덮인 그림이 있는지] · 자리와 막는 칸은 그대로 */
  const SWAP = { kr_net: ['n_kr_net', 1.05], kr_post: ['n_kr_post', 1.1], kr_pavil2: ['n_kr_pavil', 1.08], kr_pavil: ['n_kr_pavilt', 1.1], dc_jars: ['n_kr_jars', 1.2, 1], prop_jars: ['n_kr_jars', 1.1, 1], prop_cart: ['n_cart', 0.95, 1], prop_tent: ['n_awning', 0.95, 1], dc_hay: ['n_hay', 0.9, 1], dc_log: ['n_log', 0.9, 1], dc_boulders: ['n_rock', 1, 1], prop_fence: ['n_kr_fence', 1, 1], prop_shield: ['n_kr_rack', 1, 1], kr_basket: ['n_kr_basket', 1, 1], dc_well: ['n_kr_well', 0.9, 1], dc_jangseung: ['n_kr_jang', 0.95, 1], dc_lantern: ['n_kr_lamp', 0.95, 1], kr_fish: ['n_kr_fish', 0.95],
    cn_lamp: ['n_cn_lamp', 0.95], cn_pot: ['n_cn_pot', 1.05], cn_lion2: ['n_cn_lion', 0.95], jp_lamp: ['n_jp_lamp', 1], jp_stonelamp: ['n_jp_toro', 0.95], jp_pot: ['n_jp_pot', 1.05] };
  const prop = (p, snow) => { const q = SWAP[p.n]; return q ? Object.assign({}, p, { n: q[0] + (snow && q[2] ? 's' : ''), pw: p.pw * q[1] }) : p; };
  function whenReady(T, names, cb) {   // 바닥 그림이 모두 오면 한 번만 다시 그림 (못 받은 그림이 있으면 5초 뒤에 있는 것만으로)
    const list = [...new Set(names)]; let left = list.length, fin = false; const go = () => { if (!fin) { fin = true; cb(); } }; list.forEach(n => T.img79(n, () => { if (--left <= 0) go(); })); setTimeout(() => { if (left < list.length) go(); }, 5000);
  }
  window.GoRPGVGround = { whenReady, prop, mask, fill, free, pat, trim, ao, steps, plot, tuft, pebble };
})();
