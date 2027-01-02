/* gogo?gogo! RPG 햇살과 그늘 (2027-01-01 선생님 "타격감, 큰마을입장, 맵 빛과그늘 다해줘")
 *  - v607 한양 → 2027-01-02 선생님 "다른 마을에도 햇살 넣기" → 조선·일본·중국·건주여진 모든 마을 (사냥터·던전·건물 안은 그대로)
 *  - 해의 자리(아침 = 그림자가 왼쪽, 한낮 = 짧게, 오후 = 오른쪽)에 맞춰 건물과 나무의 진짜 모양으로 그림자를 드리움 · 구름 그늘이 천천히 지나감 · 햇살 줄기와 떠다니는 빛 알갱이
 *  - 해 질 녘과 밤에는 등불 둘레 바닥이 밝아지고, 가까이 가면 더 환해짐
 *  - v608 선생님 "한양 봤는데 너무 밝아" → 햇살 바탕 0.72 → 0.17, 등불 3분의 1 낮춤. 화면 평균 밝기를 v606 과 같게 (밝히지 않고 그늘로 입체감만)
 *  - 그늘은 화면의 4분의 1 크기 그림에 모아 그린 뒤 한 번만 곱함 (그리기 부담이 거의 없음)
 *  - ground() = 땅 바로 위(물체 밑) · top() = 물체 위 (game.js draw 에서 부름) · 모두 끄려면 CFG.on = false · 한 곳만 끄려면 CFG.off 에 마을 이름(v2 등)을 더함 */
window.GoRPGSun = (() => {
  const CFG = { on: true, off: new Set() }, K = 4, SH = '#434E78', SIL = {}, NL = { '#B08AFF': 1, '#FF6A3D': 1 };   // NL = 등불이 아닌 빛 (수정 나무·용암 바위)
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  // 그림의 모양만 남긴 작은 그늘 그림 (그림마다 한 번)
  function sil(n, im) {
    if (SIL[n]) return SIL[n]; const w = Math.max(8, Math.min(96, Math.round(im.width / K))), h = Math.max(8, Math.round(w * im.height / im.width)), [c, x] = cv(w, h);
    x.drawImage(im, 0, 0, w, h); x.globalCompositeOperation = 'source-in'; const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(67,78,120,.55)'); g.addColorStop(0.5, SH); x.fillStyle = g; x.fillRect(0, 0, w, h); return (SIL[n] = c);
  }
  let CL = null, BM = null, GR = null;
  function clouds() {   // 이어 붙는 구름 그늘 무늬 (256점)
    if (CL) return CL; const [c, x] = cv(256, 256), P = [[40, 50, 62], [88, 66, 50], [128, 40, 38], [190, 170, 66], [236, 190, 48], [150, 196, 40], [60, 200, 30]];
    P.forEach(([a, b, r]) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const X = a + i * 256, Y = b + j * 256, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(74,92,146,.62)'); g.addColorStop(0.55, 'rgba(74,92,146,.34)'); g.addColorStop(1, 'rgba(74,92,146,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); } }); return (CL = c);
  }
  function beam() { if (BM) return BM; const [c, x] = cv(64, 128), g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(255,232,170,0)'); g.addColorStop(0.45, 'rgba(255,232,170,.9)'); g.addColorStop(1, 'rgba(255,232,170,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 128); x.globalCompositeOperation = 'destination-in'; const v = x.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, 64, 128); return (BM = c); }
  function engine(X) {
    const { G, TS, img79, Fx } = X, L = window.GoRPGLife; let LM = null, lx = null, BL = null, bx = null, bt = 0;
    // 지금의 해: s 세기(0~1) · kx 그림자가 눕는 쪽 · len 길이
    function sun() {
      const t = Date.now(), p = L.inDay(t), M = G.map.M; if (!X.sky(M)) { const q = p / 6, d = M.region === 6 ? 0.4 : 1; return { s: d, day: d, kx: -0.85 + 1.7 * q, ky: 0.36 + 0.14 * Math.abs(q - 0.5), warm: Math.abs(q - 0.5) * 2, dk: 1 - d }; }   // 밤과 날씨가 없는 마을(교토·북경 등)은 늘 낮 · 통영처럼 어스름한 곳은 햇살 조금과 등불
      const w = X.wx ? { c: 1, s: 0.45, o: 0.3, f: 0.2, r: 0.12, h: 0 }[X.wx(G.map.M)] : 1, d = 1 - L.dark(t), q = Math.max(0, Math.min(1, p / 3.8));
      return { s: d * w, day: d, kx: -0.85 + 1.7 * q, ky: 0.36 + 0.14 * Math.abs(q - 0.5), warm: Math.abs(q - 0.5) * 2, dk: 1 - d };
    }
    const on = () => CFG.on && G.map && !G.room && G.map.M && G.map.M.kind === 'village' && !CFG.off.has(G.map.id) && X.fxK() >= 0.35;
    function ground(c, cx, cy, W, H, now) {   // c 는 이미 (-cx, -cy) 옮겨진 상태
      if (!on()) return; const S = sun(), w = Math.ceil(W / K) + 2, h = Math.ceil(H / K) + 2;
      if (S.day > 0.05) {
        if (!LM || LM.width !== w || LM.height !== h) [LM, lx] = cv(w, h);
        const x = lx, ox = Math.floor(cx / K) * K, oy = Math.floor(cy / K) * K; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, w, h);
        if (S.s > 0.05) for (const o of G.map.objs) {
          if (o.y > oy + H + 20 || o.x > ox + W + 620 || o.x + 620 < ox || o.sy < oy - 320) continue;   // 화면에서 먼 것은 먼저 뺌
          let n = o.p79 || o.im, im, pw = o.pw || o.dw, bx = o.cx == null ? o.bx : o.cx, by = o.by;
          if (o.b) { const b = o.b; im = X.bld(b); if (!im || !im.width) continue; n = im.src; pw = b.w * TS + (b.type === 'castle' ? 150 : 34); bx = (b.x + b.w / 2) * TS; by = (b.y + b.h) * TS + 6; }   // 약방·서원 같은 건물
          else if (n) { if (o.flat || o.pond || o.cv || by == null || !pw || pw < 30) continue; }
          else if (o.alt) { const e = X.env(o); if (!e || e[2][1] < 40) continue; n = e[0]; im = e[1]; pw = e[2][0]; bx = o.tx * TS + 16; by = (o.ty + 1) * TS + 2; }   // 옛 큰 고을 둘레의 나무
          else continue;
          if (by < oy - 260 || bx < ox - pw - 320 || bx > ox + W + pw + 320) continue;
          im = im || img79(n); if (!im || !im.width) continue; const q = sil(n, im), hh = Math.min(300, im.height * pw / im.width), lf = by - Math.max(3, hh * 0.075);   // 밑동에서 아래쪽으로 눕힘
          x.setTransform((o.flip ? -1 : 1) * pw / K / q.width, 0, -S.kx * hh / K / q.height, -S.ky * hh / K / q.height, (bx - ox) / K + S.kx * hh / K, (lf - oy) / K + S.ky * hh / K); x.globalAlpha = 0.88 * S.s; x.drawImage(q, -q.width / 2, 0);
        }
        // 구름 그늘
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 0.5 * S.day; const C = clouds(), z = 512, dx = -(((ox / K - now / 140) % z) + z) % z, dy = -(((oy / K - now / 380) % z) + z) % z; for (let a = dx; a < w; a += z) for (let b = dy; b < h; b += z) x.drawImage(C, a, b, z, z);
        const sm = c.imageSmoothingEnabled; c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low'; c.globalCompositeOperation = 'multiply'; c.drawImage(LM, ox, oy, w * K, h * K); c.imageSmoothingEnabled = sm; c.restore();
      }
      if (S.dk > 0.15 || S.s < 0.2) {   // 등불 둘레 바닥 · 가까이 가면 더 환해짐
        c.save(); c.globalCompositeOperation = 'lighter'; const a = Math.max(S.dk, 0.25); let n = 0;
        for (const g of G.map.glows) { if (NL[g.col] || g.x < cx - 120 || g.x > cx + W + 120 || g.y < cy - 120 || g.y > cy + H + 160 || n++ > 16) continue; const d = Math.hypot(G.px - g.x, G.py - g.y - 40), near = Math.max(0, 1 - d / 210); g.nr = (g.nr || 0) + (near - (g.nr || 0)) * 0.08;
          c.save(); c.translate(g.x, g.y + 44); c.scale(1, 0.5); Fx.drawGlow(c, 0, 0, 120 + 60 * g.nr, '#FFAE4C', a * (0.5 + 0.25 * g.nr) * (0.93 + 0.07 * Math.sin(now / 170 + g.x))); c.restore(); } c.restore();
      }
    }
    function top(c, cx, cy, W, H, now) {
      if (!on()) return; const S = sun();
      if (S.dk > 0.15) { c.save(); c.globalCompositeOperation = 'lighter'; let n = 0; for (const g of G.map.glows) { if (NL[g.col] || g.x < cx - 90 || g.x > cx + W + 90 || g.y < cy - 90 || g.y > cy + H + 90 || n++ > 16) continue; Fx.drawGlow(c, g.x, g.y, 62 + 30 * (g.nr || 0), '#FFB04A', S.dk * (0.26 + 0.22 * (g.nr || 0)) * (0.92 + 0.08 * Math.sin(now / 130 + g.x))); } c.restore(); }
      if (S.s < 0.08 || X.fxK() < 0.6 || X.lite()) return;   // 느린 기기(효과 자동 줄이기)에서는 햇살을 빼고 그늘만
      if (!GR || GR.width !== W >> 3) { let x; [GR, x] = cv(W >> 3, H >> 3); const g = x.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(GR.width, GR.height)); g.addColorStop(0, 'rgba(255,226,150,1)'); g.addColorStop(0.5, 'rgba(255,222,150,.72)'); g.addColorStop(1, 'rgba(255,214,140,.42)'); x.fillStyle = g; x.fillRect(0, 0, GR.width, GR.height); }
      c.save(); c.translate(cx, cy); const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low'; if (S.kx < 0) { c.translate(W, 0); c.scale(-1, 1); }   // 해가 있는 쪽 위 모서리에서 빛이 들어옴
      const gw = GR.width, gh = GR.height; if (!BL || BL.width !== gw) [BL, bx] = cv(gw, gh);   // 바탕 햇살과 줄기 넷을 8분의 1 그림에 모아 한 번만 얹음
      if (now - bt > 50) { bt = now; const b = beam(); bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalAlpha = 1; bx.clearRect(0, 0, gw, gh); bx.globalAlpha = (0.17 + 0.08 * S.warm) * S.s; bx.drawImage(GR, 0, 0); for (let i = 0; i < 4; i++) { bx.setTransform(1 / 8, 0, 0, 1 / 8, 0, 0); bx.translate(W * (0.04 + i * 0.2) - ((cx * 0.12) % 60), -30); bx.rotate(-0.5 - i * 0.05); bx.globalAlpha = S.s * (0.16 + 0.1 * Math.sin(now / 2300 + i * 1.9)) * (0.7 + 0.6 * S.warm); bx.drawImage(b, -30 - i * 6, 0, 70 + i * 16, H * 1.1); } }
      c.globalCompositeOperation = 'soft-light'; c.drawImage(BL, 0, 0, W, H); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#FFF2C0'; for (let i = 0; i < 16; i++) { const a = L.hash(i, 3), q = L.hash(i, 5), x = ((a * W * 2 + now * 0.008 * (1 + q) - cx * (S.kx < 0 ? -0.5 : 0.5)) % W + W) % W, y = ((q * H * 2 + Math.sin(now / 1700 + i) * 18 - now * 0.005 - cy * 0.5) % H + H) % H; c.globalAlpha = S.s * 0.5 * Math.max(0, Math.sin(now / 1300 + i * 2.1)) * (1 - 0.6 * y / H); c.fillRect(x, y, 2, 2); }
      c.imageSmoothingEnabled = sm; c.restore();
    }
    const beams = () => on() && !X.lite() && X.fxK() >= 0.6 && sun().s >= 0.08;   // 지금 햇살 줄기를 그리는가 (렉 자동 줄이기가 봄)
    return { ground, top, sun, on, beams };
  }
  return { CFG, engine };
})();
