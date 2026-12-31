/*
 * gogo?gogo! — skillcom RPG · v153 화려한 마법 그림(VFX) + 마법 쓸 때 몸 동작
 *  선생님 11/16 "스킬이 좀 더 화려했으면 · 해일이나 위에서 물 떨어지는 스킬 · 스킬 쓸 때 모션도 다양하게"
 *  - 그림: img/vfx/<마법 id>.webp (Gemini · 검은 바탕을 투명으로 바꾼 것) — fx.js 의 예전 효과(입자·빛) 위에 큰 그림을 더 그림
 *  - 융합 마법은 원소·모양이 비슷한 기본 마법 그림을 빌려 씀 (FUSE)
 *  - 몸 동작(motion): 마법 모양(kind)·마법마다 다름 — 앞으로 찌르기 · 두 손 들고 뛰기 · 한 바퀴 돌기 · 뛰어올라 내려찍기 · 뒤로 밀리며 쏘기 · 떠올라 기도 · 큰 마법은 높이 떠서 돌기
 *  - 그림을 아직 못 받았으면 예전 효과만 나옴 (게임은 그대로 됨)
 */
(function () {
  'use strict';
  const Fx = window.GoRPGFx; if (!Fx) return;
  const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  const DIR = 'games/action/rpg/img/vfx/', IM = {};
  const NAMES = ['circle', 'magicarrow', 'fireball', 'watershot', 'darkorb', 'windblade', 'thunderarrow', 'chainbolt', 'stormblade', 'firering', 'tornado', 'cursefog', 'quake', 'sunburst', 'elemental',
    'tidal', 'earthsplit', 'lightspear', 'shadowspear', 'thorspear', 'firerain', 'thunderfall', 'waterfall', 'earthrage', 'judgement',
    'abyss', 'heal1', 'holylight', 'stonewall', 'barrier', 'gale'];
  function img(n) {
    if (!n || !NAMES.includes(n)) return null;
    let e = IM[n];
    if (!e) { e = IM[n] = { im: new Image(), ok: false }; e.im.onload = () => { e.ok = true; }; const o = (window.GOGO_BASE || '') + DIR + n + '.webp?v=153', R = window.GoRPGReal; if (R && R.has('fx_' + n)) { e.im.onerror = () => { e.im.onerror = null; e.im.src = o; }; e.im.src = (window.GOGO_BASE || '') + R.src('fx_' + n); } else e.im.src = o;   /* v572 실사 효과 그림 먼저 */ }
    return e.ok ? e.im : null;
  }
  let loaded = false; const preload = () => { if (!loaded) { loaded = true; NAMES.forEach(img); if (Fx.realSpike) Fx.realSpike(null, 0, 0, 0, Fx.pal('earth')); } };

  /* 융합 마법 → 빌려 쓸 그림 */
  const FUSE = { '증기 폭발': 'firering', '화염 폭풍': 'firerain', '플라즈마 탄': 'chainbolt', '태양 광선': 'lightspear', '눈보라': 'tornado', '감전 파도': 'tidal', '모래 폭풍': 'earthrage', '뇌우': 'thunderfall',
    '빛의 깃털': 'magicarrow', '자력 폭발': 'quake', '검은 소용돌이': 'cursefog', '그림자 칼바람': 'windblade', '무덤 가시': 'earthrage', '검은 번개': 'thorspear', '혼돈의 일격': 'elemental', '치유의 비': 'holylight', '섬광 돌진': 'gale' };
  const baseNm = n => String(n || '').replace(/\s*[ⅡⅢⅣⅤ]+$/, '');   // v286 고침: 융합 이름 끝 Ⅱ~Ⅴ 를 떼고 찾음 (예전에는 Lv21 넘는 융합 마법 그림이 안 나왔음)
  const vOf = id => (!id ? null : id.startsWith('f:') ? (FU[baseNm(id.slice(2))] || {}).m || FUSE[baseNm(id.slice(2))] || null : id);
  const fuOf = id => (id && id.startsWith('f:') ? FU[baseNm(id.slice(2))] || null : null);
  let V = null, FV = null;   // FV = 지금 쓰는 융합 마법 { m, mt, o, ot, k, els, name }
  const useV = (id, els) => { V = vOf(id); const f = fuOf(id); FV = f ? Object.assign({ els: els || [], name: baseNm(id.slice(2)) }, f) : null; if (FV) fuCast(FV); };

  /* ---------- 내 효과 목록 (fx.js 와 같은 방식 · 같은 층에 그림) ---------- */
  const L = [];
  const add = f => { f.t = f.t || 0; f.sz = Fx.sz; L.push(f); return f; };
  function sprite(c, im, x, y, w, h, o) {   // (x, y) = 그림 가운데 · o: ang 회전 · fx 좌우 뒤집기 · a 투명 · lit 빛 더하기 · ax/ay 기준점(0~1)
    o = o || {}; if (!im || w < 1 || h < 1) return;
    c.save(); c.globalAlpha = clamp(o.a == null ? 1 : o.a, 0, 1); if (o.lit === 2) c.globalCompositeOperation = 'lighter';   /* v421 그림을 더하지 않고 그대로 얹음 (여러 겹이 하얗게 뭉치던 것) */
    c.translate(x, y); if (o.ang) c.rotate(o.ang); if (o.fx) c.scale(-1, 1); if (o.fy) c.scale(1, -1);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(im, -w * (o.ax == null ? 0.5 : o.ax), -h * (o.ay == null ? 0.5 : o.ay), w, h); c.restore();
  }
  const H = (im, w) => w * im.naturalHeight / im.naturalWidth;   // 너비 w 일 때 높이
  const W = (im, h) => h * im.naturalWidth / im.naturalHeight;

  /* ---------- 마법진 (원소 색으로 물들인 그림) ---------- */
  const tintC = {};
  function tinted(col) {
    const im = img('circle'); if (!im) return null; if (tintC[col]) return tintC[col];
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d');
    x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.72; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    c.naturalWidth = c.width; c.naturalHeight = c.height; return (tintC[col] = c);
  }

  /* ---------- 탄 (날아가는 마법) ---------- */
  const SHOT = { magicarrow: 156, fireball: 146, watershot: 134, darkorb: 138, windblade: 124, thunderarrow: 160, chainbolt: 70, stormblade: 72 };   // v286 조금 크게
  const SPIN = { chainbolt: 1, stormblade: 1 };
  /* ---------- 큰 마법 ---------- */
  const NOVA = {
    firering(x, y, r, im) { add({ dur: 0.85, under: true, draw(c, k) { const e = easeOut(Math.min(1, k / 0.45)), w = r * 2.3 * (0.35 + 0.75 * e); sprite(c, im, x, y + 14, w, H(im, w) * 0.85, { a: k > 0.6 ? (1 - k) / 0.4 : 1, lit: true }); } });
      add({ dur: 0.85, draw(c, k, now) { const e = easeOut(Math.min(1, k / 0.45)), w = r * 2.3 * (0.35 + 0.75 * e); c.save(); c.beginPath(); c.rect(x - w, y + 14 - H(im, w), w * 2, H(im, w) * 0.5); c.clip(); sprite(c, im, x, y + 14, w, H(im, w) * (0.85 + 0.08 * Math.sin(now / 40)), { a: (k > 0.6 ? (1 - k) / 0.4 : 1) * 0.8, lit: true }); c.restore(); } }); },
    tornado(x, y, r, im) { add({ dur: 1.1, draw(c, k, now) { const g = Math.min(1, k / 0.18), h = r * 1.9 * g, w = W(im, h); const flip = Math.floor(now / 70) % 2 === 1;
      sprite(c, im, x + Math.sin(now / 70) * 5, y + 24, w * (0.85 + 0.15 * Math.sin(now / 45)), h, { ay: 1, fx: flip, a: k > 0.75 ? (1 - k) / 0.25 : 1, lit: true }); } }); },
    cursefog(x, y, r, im) { add({ dur: 1.2, draw(c, k, now) { const w = r * 2.4 * (0.45 + 0.65 * easeOut(Math.min(1, k / 0.5))); sprite(c, im, x, y + 4, w * (1 + 0.04 * Math.sin(now / 120)), H(im, w) * 0.75, { a: (k < 0.15 ? k / 0.15 : k > 0.6 ? (1 - k) / 0.4 : 1) * 0.72 }); } }); },
    quake(x, y, r, im) { add({ dur: 1.15, under: true, draw(c, k) { const w = r * 2.3 * (0.6 + 0.4 * easeOut(Math.min(1, k / 0.15))); sprite(c, im, x, y + 18, w, H(im, w) * 0.8, { ay: 0.62, a: k > 0.65 ? (1 - k) / 0.35 : 1 }); } }); },
    sunburst(x, y, r, im) { add({ dur: 1.0, draw(c, k, now) { const w = r * 2.5 * (0.15 + 1.0 * easeOut(Math.min(1, k / 0.4))); sprite(c, im, x, y - 6, w, H(im, w), { ang: now / 900, a: (k > 0.45 ? (1 - k) / 0.55 : 1) * 0.9 }); } }); },
    elemental(x, y, r, im) { add({ dur: 1.3, draw(c, k, now) { const w = r * 2.3 * (0.2 + 0.9 * easeOut(Math.min(1, k / 0.45))); sprite(c, im, x, y - 10, w, H(im, w), { ang: now / 400, a: (k > 0.5 ? (1 - k) / 0.5 : 1) * 0.85 });
      sprite(c, im, x, y - 10, w * 0.6, H(im, w * 0.6), { ang: -now / 250, a: (k > 0.5 ? (1 - k) / 0.5 : 1) * 0.4 }); } }); }
  };
  const BEAM = {
    tidal(x, y, dx, dy, len, w, im) {   // 해일: 거대한 파도가 내 앞에서 일어나 밀려감 (두 겹)
      [0, 0.14].forEach((d, j) => add({ t: -d, dur: 1.0, draw(c, k, now) {
        const p = easeOut(Math.min(1, k / 0.75)), ww = Math.max(230, len * 0.85) * (j ? 0.75 : 1) * (0.5 + 0.5 * Math.min(1, k / 0.3)), hh = H(im, ww) * (0.55 + 0.45 * Math.min(1, k / 0.35)) * (w / 70 * 0.4 + 0.75);
        const along = -ww * 0.15 + (len - ww * 0.35) * p, cx = x + dx * along, cy = y + dy * along;
        const side = Math.abs(dx) >= Math.abs(dy) * 0.6, a = (k > 0.7 ? (1 - k) / 0.3 : 1) * (j ? 0.75 : 1);
        if (side) sprite(c, im, cx, cy + 24 + Math.sin(now / 90) * 2, ww, hh, { ay: 1, fx: dx < 0, a, lit: true });
        else sprite(c, im, cx, cy, ww, hh, { ang: Math.atan2(dy, dx), fy: dx < 0, ay: 0.7, a, lit: true });
      } }));
    },
    earthsplit(x, y, dx, dy, len, w, im) { add({ dur: 1.0, under: true, draw(c, k) { const p = Math.min(1, k / 0.35), ang = Math.atan2(dy, dx), hh = H(im, len) * 1.6;
      c.save(); c.translate(x, y + 18); c.rotate(ang); if (Math.cos(ang) < 0) c.scale(1, -1); c.beginPath(); c.rect(0, -hh, len * p, hh * 2); c.clip(); sprite(c, im, len / 2, 0, len * 1.04, hh, { ay: 0.62, a: k > 0.65 ? (1 - k) / 0.35 : 1 }); c.restore(); } });
      // v286 땅에서 바위 가시가 차례로 솟음 + 갈라진 틈 빛 + 흙먼지
      const N = Math.max(5, Math.round(len / 40));
      for (let i = 0; i < N; i++) { const f = (i + 0.7) / N, px = x + dx * len * f + rand(-6, 6), py = y + 18 + dy * len * f + rand(-4, 4), hgt = rand(26, 44) * (w / 40 * 0.4 + 0.8), wd = hgt * 0.42, at = f * 0.35;
        add({ t: -at, dur: 0.75, draw(c, k) { const up = k < 0.2 ? easeOut(k / 0.2) : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; if (up <= 0) return; const hh2 = hgt * up;
          c.fillStyle = 'rgba(29,35,64,.35)'; c.beginPath(); c.ellipse(px, py + 2, wd * 0.9, wd * 0.3, 0, 0, TAU); c.fill(); if (Fx.realSpike && Fx.realSpike(c, px, py + 3, hh2 * 1.15, Fx.pal('earth'))) return;
          c.beginPath(); c.moveTo(px - wd / 2, py); c.lineTo(px - wd * 0.1, py - hh2); c.lineTo(px + wd / 2, py); c.closePath(); c.fillStyle = '#8A5A2A'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#3A2410'; c.stroke();
          c.beginPath(); c.moveTo(px - wd * 0.1, py - hh2); c.lineTo(px + wd * 0.18, py - hh2 * 0.35); c.lineTo(px - wd * 0.02, py); c.closePath(); c.fillStyle = '#E8C88A'; c.fill(); } });
        add({ t: -at, dur: 0.01, at: 0.02, onAt: () => Fx.burst(px, py, 6, Fx.pal('earth'), { min: 40, max: 140, up: -160, g: 600, shape: 'rock', add: false, lmin: 0.3, lmax: 0.6, smin: 3, smax: 5 }) }); }
      add({ dur: 0.9, under: true, draw(c, k) { const p2 = Math.min(1, k / 0.35); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (k > 0.6 ? (1 - k) / 0.4 : 1) * 0.8; c.strokeStyle = '#FF9A3D'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + 18); for (let i = 1; i <= 10; i++) { const f = i / 10 * p2; c.lineTo(x + dx * len * f + (i % 2 ? 5 : -5) * dy, y + 18 + dy * len * f + (i % 2 ? -5 : 5) * dx * 0.5); } c.stroke(); } }); },
    spear(x, y, dx, dy, len, w, im, big) { add({ dur: big ? 0.75 : 0.6, draw(c, k, now) { const p = Math.min(1, k / 0.14), ang = Math.atan2(dy, dx), hh = Math.max(H(im, len), w * 1.6) * (1 + 0.12 * Math.sin(now / 25));
      const L2 = len * 1.05 * p; sprite(c, im, x + dx * L2 / 2, y + dy * L2 / 2, L2, hh, { ang, fy: Math.cos(ang) < 0, a: k > 0.5 ? (1 - k) / 0.5 : 1, lit: true }); } }); }
  };
  BEAM.lightspear = (x, y, dx, dy, len, w, im) => BEAM.spear(x, y, dx, dy, len, w, im);
  BEAM.shadowspear = (x, y, dx, dy, len, w, im) => BEAM.spear(x, y, dx, dy, len, w, im);
  BEAM.thorspear = (x, y, dx, dy, len, w, im) => BEAM.spear(x, y, dx, dy, len, w, im, true);
  const LEAD = 0.32;   // fx.js 의 떨어지는 시간과 같게 (맞는 때가 같음)
  const FALL = {
    firerain(x, y, r, d, im) { add({ t: -d, dur: LEAD + 0.08, draw(c, k) { const q = Math.min(1, k * (LEAD + 0.08) / LEAD), w = 150, sx = x - 160 * (1 - q), sy = y - 420 * (1 - q); sprite(c, im, sx, sy, w, H(im, w), { ax: 0.85, ay: 0.8, lit: true }); } }); },
    thunderfall(x, y, r, d, im) { add({ t: -d - 0.05, dur: LEAD + 0.3, draw(c, k, now) { const tt = k * (LEAD + 0.3); if (tt < LEAD * 0.55) return; const h = 440, w2 = W(im, h) * 0.9;
      sprite(c, im, x, y + 6, w2, h, { ay: 1, fx: Math.floor(now / 50) % 2 === 1, a: (tt > LEAD + 0.12 ? 1 - (tt - LEAD - 0.12) / 0.18 : 1) * (Math.floor(now / 35) % 3 ? 1 : 0.55), lit: true }); } }); },
    waterfall(x, y, r, d, im) { add({ t: -d, dur: LEAD + 0.6, draw(c, k, now) { const tt = k * (LEAD + 0.6), q = Math.min(1, tt / LEAD), full = 430, w2 = Math.max(r * 1.7, 90), hh = full * q;
      c.save(); c.beginPath(); c.rect(x - w2, y + 14 - full, w2 * 2, hh); c.clip();
      sprite(c, im, x, y + 14 + Math.sin(now / 50) * 2, w2 * (1 + 0.05 * Math.sin(now / 60)), full, { ay: 1, a: tt > LEAD + 0.35 ? 1 - (tt - LEAD - 0.35) / 0.25 : 1, lit: true }); c.restore(); } }); },
    earthrage(x, y, r, d, im) { const sp = rand(-1, 1); add({ t: -d, dur: LEAD, draw(c, k) { const q = easeOut(k) * 0 + k, w = Math.max(70, r * 1.25); sprite(c, im, x, y - 420 * (1 - q) - 10, w, H(im, w), { ay: 0.85, ang: sp * 0.3 * (1 - q) }); } });
      const qi = img('quake'); if (qi) add({ t: -d - LEAD, dur: 0.9, under: true, draw(c, k) { const w = r * 2.1; sprite(c, qi, x, y + 12, w, H(qi, w) * 0.75, { ay: 0.62, a: k > 0.55 ? (1 - k) / 0.45 : 1 }); } }); },
    abyss(x, y, r, d, im) { add({ t: -d, dur: LEAD + 0.25, draw(c, k, now) { const tt = k * (LEAD + 0.25), q = Math.min(1, tt / LEAD), h = 150, w2 = W(im, h);
      sprite(c, im, x, y + 8 - 420 * (1 - q), w2, h, { ay: 0.95, a: tt > LEAD ? 1 - (tt - LEAD) / 0.25 : 1, lit: true }); } }); },
    judgement(x, y, r, d, im) { add({ t: -d - LEAD, dur: 0.6, draw(c, k) { const w = 46 * (1 - k * 0.6), g = c.createLinearGradient(0, y - 460, 0, y + 10); g.addColorStop(0, 'rgba(255,243,176,0)'); g.addColorStop(1, 'rgba(255,220,120,' + (0.28 * (1 - k)) + ')'); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - w, y - 460, w * 2, 470); } });   // v286 내려꽂힌 자리에 빛기둥
      add({ t: -d, dur: LEAD + 0.7, draw(c, k, now) { const tt = k * (LEAD + 0.7), q = Math.min(1, tt / LEAD), h = 270, w2 = W(im, h), py = y + 10 - 420 * (1 - easeOut(q) * 0 - q) ;
      sprite(c, im, x, Math.min(y + 10, py), w2, h, { ay: 1, a: tt > LEAD + 0.4 ? 1 - (tt - LEAD - 0.4) / 0.3 : 1, lit: true });
      if (tt > LEAD) Fx.drawGlow(c, x, y, 70 * (1 + 0.1 * Math.sin(now / 40)), '#FFF0A0', (1 - (tt - LEAD) / 0.7) * 0.8); } }); }
  };

  /* ---------- fx.js 감싸기 ---------- */
  const O = { use: Fx.use, drawShot: Fx.drawShot, nova: Fx.nova, beam: Fx.beam, fall: Fx.fall, castCircle: Fx.castCircle, updateFx: Fx.updateFx, drawFx: Fx.drawFx, reset: Fx.reset };
  Fx.useV = useV;
  Fx.use = id => { O.use(id); V = vOf(id); FV = null; };
  Fx.drawShot = (c, s, now) => {
    const id = s.mine !== false ? vOf(s.vid || s.sid) : null, fu = s.mine !== false ? fuOf(s.vid) : null, im = id && SHOT[id] && (fu ? tintImg(id, fu.mt) : img(id));
    if (!im) return O.drawShot(c, s, now);
    if (fu) fuShot(c, s, now, fu);   // v286 융합 탄: 둘째 원소 그림이 탄 둘레를 돎
    shotGhost(c, s, im, id, now);   // v286 잔상 2겹 (빠르게 날아가는 느낌)
    const P = Fx.pal((s.els && s.els[0]) || 'light'), ang = Math.atan2(s.vy, s.vx), L2 = SHOT[id] * (1 + 0.06 * Math.sin(now / 40));
    c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, s.x, s.y, 34, P[3], 0.5); c.restore();
    if (Fx.outline) { const q = Fx.outline(im, true); sprite(c, q.cv, s.x, s.y, L2 * q.kx, H(im, L2) * q.ky, SPIN[id] ? { ang: now / 60, a: 0.55 } : { ang, fy: Math.cos(ang) < 0, ax: 0.78, a: 0.55 }); }   // v422 짙은 테두리
    if (SPIN[id]) sprite(c, im, s.x, s.y, L2, H(im, L2), { ang: now / 60, lit: true });
    else sprite(c, im, s.x, s.y, L2, H(im, L2), { ang, fy: Math.cos(ang) < 0, ax: 0.78, lit: true });
  };
  Fx.nova = (x, y, r, els) => { const im = V && NOVA[V] && (FV ? tintImg(V, FV.mt) : img(V)); const s0 = Fx.soft; Fx.soft = s0 || !!im; if (im && RLN[V] && window.GoRPGReal && window.GoRPGReal.has('fx_' + V)) { const e = RLN[V]; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; splash(x + Math.cos(a) * r * 0.75, y + 14 + Math.sin(a) * r * 0.36, e, 4); } } else O.nova(x, y, r, els); Fx.soft = s0;   /* v421 큰 그림이 있는 마법은 밑그림을 옅게 (하얗게 날아가던 것) */ if (im) NOVA[V](x, y, r, im); if (FV) fuOver('nova', { x, y, r }); };
  /* 그림이 예전 모양을 대신하는 마법 (예전 모양은 안 그리고 입자만 따로 뿌림) */
  const OWN = { abyss: 1, tidal: 1, waterfall: 1, thunderfall: 1, earthrage: 1, judgement: 1, firerain: 1, lightspear: 1, shadowspear: 1, thorspear: 1, earthsplit: 1 };
  const SPL = { abyss: 'dark', tidal: 'water', waterfall: 'water', thunderfall: 'thunder', earthrage: 'earth', judgement: 'light', firerain: 'fire', lightspear: 'light', shadowspear: 'dark', thorspear: 'thunder', earthsplit: 'earth' };
  const RLN = { tornado: 'wind', firering: 'fire' };   // v572 새 그림이 충분해서 선으로 그린 옛 모양은 빼는 것
  const splash = (x, y, el, n, big) => { const P = Fx.pal(el), sh = el === 'water' ? 'drop' : el === 'earth' ? 'rock' : el === 'thunder' ? 'spark' : 'glow';
    Fx.burst(x, y, n, P, { min: 60, max: big ? 300 : 220, up: el === 'water' || el === 'earth' ? -220 : -60, g: el === 'water' || el === 'earth' ? 650 : -40, flat: 0.6, lmin: 0.3, lmax: 0.8, shape: sh, add: el !== 'earth' && el !== 'water', smin: 3, smax: big ? 8 : 6 }); };
  Fx.beam = (x, y, dx, dy, len, w, els) => {
    const im = V && BEAM[V] && (FV ? tintImg(V, FV.mt) : img(V));
    if (FV) fuOver('beam', { x, y, dx, dy, len, w });
    const s0 = Fx.soft; Fx.soft = s0 || !!im; if (!(im && OWN[V])) O.beam(x, y, dx, dy, len, w, els); Fx.soft = s0;
    if (im) { BEAM[V](x, y, dx, dy, len, w, im); const el = SPL[V] || els[0]; for (let i = 1; i <= 4; i++) add({ dur: 0.01, at: 0.12 * i, onAt: () => splash(x + dx * len * i / 4.4, y + dy * len * i / 4.4 + 14, el, 10, V === 'tidal') }); }
  };
  Fx.fall = (x, y, r, els, delay) => {
    const im = V && FALL[V] && (FV ? tintImg(V, FV.mt) : img(V));
    if (FV) fuOver('fall', { x, y, r, d: delay || 0 });
    if (!(im && OWN[V])) O.fall(x, y, r, els, delay);
    if (im) { FALL[V](x, y, r, delay || 0, im); const el = SPL[V] || els[0];
      add({ t: -(delay || 0), dur: LEAD + 0.5, under: true, draw(c, k) { const tt = k * (LEAD + 0.5); if (tt > LEAD) return; const P = Fx.pal(el); c.globalAlpha = 0.25 + tt / LEAD * 0.45; c.strokeStyle = P[2]; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y + 8, r * (1 - tt / LEAD * 0.3), r * 0.45 * (1 - tt / LEAD * 0.3), 0, 0, TAU); c.stroke(); } });
      add({ t: -(delay || 0), dur: LEAD + 0.05, at: LEAD, onAt: () => { splash(x, y + 8, el, 18, true); if (Fx.onBoom) try { Fx.onBoom(r > 70 ? 6 : 4); } catch (e) { /* noop */ } } });
      add({ t: -(delay || 0) - LEAD, dur: 0.5, under: true, draw(c, k) { const P = Fx.pal(el); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - k; c.strokeStyle = P[1]; c.lineWidth = 5 * (1 - k) + 1; c.beginPath(); c.ellipse(x, y + 8, r * (0.4 + k), r * (0.4 + k) * 0.5, 0, 0, TAU); c.stroke(); Fx.drawGlow(c, x, y, r * 1.4, P[2], (1 - k) * 0.6); } });
    }
  };
  Fx.castCircle = (x, y, els, big) => {
    O.castCircle(x, y, els, big); preload();
    const col = Fx.pal(els[0])[2], cv = tinted(col); if (!cv) return;
    const R = big ? 62 : 46;
    add({ dur: big ? 0.9 : 0.7, under: true, draw(c, k, now) { const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85; c.save(); c.translate(x, y); c.scale(1, 0.42); sprite(c, cv, 0, 0, R * 2 * (0.8 + 0.2 * easeOut(Math.min(1, k / 0.3))), R * 2 * cv.height / cv.width, { ang: now / 500, a: a * 0.95, lit: true }); c.restore(); } });
  };
  /* 회복 · 보호막 · 돌진 */
  const O2 = { heal: Fx.heal, drawShield: Fx.drawShield, shieldCast: Fx.shieldCast, dash: Fx.dash };
  Fx.heal = (x, y, big) => {
    O2.heal(x, y, big);
    if (V === 'heal1' && img('heal1')) { const im = img('heal1'); add({ dur: 1.1, draw(c, k) { const h = 120, w = W(im, h); sprite(c, im, x, y + 34 - 30 * k, w * (0.8 + 0.2 * k), h, { ay: 1, a: k < 0.15 ? k / 0.15 : (1 - k) / 0.85, lit: true }); } }); }
    if (FV) fuOver('heal', { x, y });
    if (V === 'holylight' && img('holylight')) { const FC = FV ? '#7CFFB0' : null, im = FV ? tintImg('holylight', FV.mt) : img('holylight'); add({ dur: 1.2, draw(c, k, now) { const h = 420, w = Math.min(120, W(im, h)) * (0.85 + 0.15 * Math.sin(now / 60)); const a = k < 0.12 ? k / 0.12 : k > 0.6 ? (1 - k) / 0.4 : 1; if (Fx.art(c, 'pillar', x, y - 116, 184, { h: 330, a, col: FC })) return; sprite(c, im, x, y + 36, w, h, { ay: 1, a: a * 0.9, lit: true }); } }); }
  };
  const SHD = { stonewall: 1, barrier: 1 };
  Fx.shieldCast = (x, y, id) => {
    if (FV && SHD[FV.m]) { id = FV.m; fuOver('shield', { x, y }); }   // v286 수호의 바위: 돌 방패 + 빛 결계
    const r = O2.shieldCast(x, y, id);
    if (SHD[id] && img(id)) { const im = img(id); add({ dur: 0.5, draw(c, k) { const w = (id === 'barrier' ? 110 : 120) * (0.3 + 0.9 * easeOut(k)); sprite(c, im, x, id === 'barrier' ? y + 34 : y + 30, w, H(im, w), { ay: id === 'barrier' ? 1 : 0.6, a: 1 - k * 0.6, lit: id === 'barrier' }); } }); }
    return r;
  };
  Fx.drawShield = (c, x, y, now, el, left, sid) => {
    const fu = fuOf(sid); if (fu && SHD[fu.m]) { const o = img(fu.o), blink = left < 1 ? (Math.floor(now / 100) % 2 ? 0.35 : 0.85) : 1; sid = fu.m; if (o) sprite(c, o, x, y + 38, 116, H(o, 116), { ay: 1, a: (0.35 + 0.1 * Math.sin(now / 200)) * blink, lit: true }); }   // v286 융합 보호막 (돌 + 빛 두 겹)
    const im = sid && SHD[sid] && img(sid); if (!im) return O2.drawShield(c, x, y, now, el, left, sid);
    const blink = left < 1 ? (Math.floor(now / 100) % 2 ? 0.35 : 0.85) : 1;
    if (sid === 'barrier') { const w = 96; sprite(c, im, x, y + 34, w, H(im, w), { ay: 1, a: (0.72 + 0.12 * Math.sin(now / 200)) * blink, lit: true }); }
    else { const w = 122; if (Fx.outline) { const q = Fx.outline(im, false); sprite(c, q.cv, x, y + 30, w * q.kx, H(im, w) * q.ky, { ay: 0.6, a: 0.85 * blink }); } sprite(c, im, x, y + 30, w, H(im, w), { ay: 0.6, a: 0.92 * blink }); }
  };
  Fx.dash = (x, y, dx, dy, len) => {
    if (O2.dash) O2.dash(x, y, dx, dy, len);
    if (FV) fuOver('dash', { x, y, dx, dy, len });
    const im = V === 'gale' && (FV ? tintImg('gale', FV.mt) : img('gale')); if (!im) return;
    add({ dur: 0.5, draw(c, k) { const ang = Math.atan2(dy, dx), L2 = len * 1.1, p = Math.min(1, k / 0.35); sprite(c, im, x + dx * L2 * p * 0.5, y + dy * L2 * p * 0.5, L2 * Math.max(0.2, p), H(im, L2) * 0.8, { ang, fy: Math.cos(ang) < 0, a: k > 0.5 ? (1 - k) / 0.5 : 1, lit: true }); } });
  };
  Fx.updateFx = dt => { O.updateFx(dt); for (let i = L.length - 1; i >= 0; i--) { const f = L[i]; f.t += dt; if (f.onAt && !f.fired && f.t >= f.at) { f.fired = 1; const q = Fx.sz; Fx.sz = f.sz; try { f.onAt(); } catch (e) { /* noop */ } Fx.sz = q; } if (f.t >= Math.max(f.dur, f.at || 0)) L.splice(i, 1); } };
  Fx.drawFx = (ctx, under, now) => {
    O.drawFx(ctx, under, now);
    for (const f of L) { if (!f.draw || !!f.under !== under || f.t < 0) continue; ctx.save(); if (f.sz) Fx.fit(ctx, f.sz); Fx.inFit = !!f.sz; try { f.draw(ctx, clamp(f.t / f.dur, 0, 1), now, f); } catch (e) { /* noop */ } Fx.inFit = false; ctx.restore(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };
  Fx.vimg = img;   // v424 전직 스킬도 마법 그림을 빌려 씀 (fx.js art 의 '@이름')
  Fx.reset = () => { O.reset(); L.length = 0; };

  /* ================= v286 마법 연출 강화 (선생님 12/5 "도트라 단조로운 스킬·너무 단순한 마법 — 다 개선") =================
   *  ① 융합 마법 21개마다 '주 그림(m, 색 mt) + 둘째 원소 그림(o, 색 ot) + 특수 입자(k)' — 재료 마법과 다르게 보이게
   *  ② 융합할 때 두 원소 구슬이 내 둘레를 돌다 합쳐지며 번쩍 + 융합 이름 글자
   *  ③ 탄 마법: 잔상 2겹 · 맞을 때 원소 색 별빛 터짐   ④ 융합 장판(용암 늪·진흙 늪·지옥불): 그림 바닥 + 거품·불길 */
  const FU = {
    '증기 폭발': { m: 'firering', o: 'cursefog', ot: '#EAF6FF', k: 'steam' },
    '화염 폭풍': { m: 'firerain', o: 'tornado', ot: '#FF8A3D', k: 'ember' },
    '용암 늪': { m: 'quake', mt: '#FF5A1F', o: 'firering', k: 'lava' },
    '플라즈마 탄': { m: 'chainbolt', mt: '#FF7A2A', o: 'fireball', k: 'ember' },
    '태양 광선': { m: 'lightspear', mt: '#FF9A3D', o: 'sunburst', k: 'ember' },
    '눈보라': { m: 'tornado', mt: '#BDE8FF', o: 'stormblade', ot: '#EAF8FF', k: 'snow' },
    '진흙 늪': { m: 'quake', mt: '#7A5230', o: 'cursefog', ot: '#8FB8C8', k: 'mud' },
    '감전 파도': { m: 'tidal', o: 'thorspear', k: 'spark' },
    '치유의 비': { m: 'holylight', mt: '#B8FFD0', o: 'waterfall', ot: '#7FFFB0', k: 'drop' },
    '모래 폭풍': { m: 'earthrage', o: 'tornado', ot: '#E8C88A', k: 'sand' },
    '뇌우': { m: 'thunderfall', mt: '#FFE45C', o: 'waterfall', ot: '#9AD8FF', k: 'storm' },
    '빛의 깃털': { m: 'windblade', mt: '#FFE9A0', o: 'magicarrow', k: 'feather' },
    '자력 폭발': { m: 'quake', o: 'chainbolt', ot: '#FFE45C', k: 'spark' },
    '수호의 바위': { m: 'stonewall', o: 'barrier', k: 'sand' },
    '섬광 돌진': { m: 'gale', mt: '#FFE45C', o: 'thunderarrow', k: 'spark' },
    '지옥불': { m: 'firering', mt: '#B04AFF', o: 'cursefog', ot: '#FF3A5A', k: 'hell' },
    '검은 소용돌이': { m: 'stormblade', mt: '#4A6AFF', o: 'cursefog', k: 'drop' },
    '그림자 칼바람': { m: 'windblade', mt: '#A070FF', o: 'darkorb', k: 'shade' },
    '무덤 가시': { m: 'earthrage', mt: '#9A6AD8', o: 'abyss', k: 'shade' },
    '검은 번개': { m: 'thorspear', mt: '#C08AFF', o: 'shadowspear', k: 'shade' },
    '혼돈의 일격': { m: 'elemental', o: 'cursefog', ot: '#6A2AB0', k: 'shade' },
    // 같은 원소끼리 (12/27)
    '거대한 불기둥': { m: 'sunburst', mt: '#FF7A2A', o: 'firering', k: 'lava' },
    '큰 해일': { m: 'tidal', mt: '#3A9AFF', o: 'waterfall', k: 'drop' },
    '하늘 칼바람': { m: 'windblade', mt: '#9AF0C8', o: 'stormblade', k: 'feather' },
    '산울림': { m: 'quake', mt: '#D8A860', o: 'earthrage', k: 'sand' },
    '벼락 소나기': { m: 'thunderfall', mt: '#FFE45C', o: 'chainbolt', k: 'storm' },
    '눈부신 빛기둥': { m: 'lightspear', mt: '#FFF0A0', o: 'sunburst', k: 'spark' },
    '깊은 그림자': { m: 'abyss', mt: '#8A5AE0', o: 'darkorb', k: 'shade' }
  };
  if (window.GoRPGBook) Object.assign(FU, window.GoRPGBook.LOOK);   // 새 지역 스킬 36개 (skillbook.js) 도 같은 방식으로 그림
  /* 그림에 색 입히기 (밝기는 그대로 · 색만 바꿈) */
  const tintC2 = {};
  function tintImg(n, col) {
    const im = img(n); if (!im || !col) return im; const key = n + col; if (tintC2[key]) return tintC2[key];
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d');
    x.drawImage(im, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
    c.naturalWidth = c.width; c.naturalHeight = c.height; return (tintC2[key] = c);
  }
  /* 길쭉한 그림(폭포)을 눕히거나 돌려 겹칠 때: 네모난 끝이 보이지 않게 가장자리를 흐리게 (12/30 점검: 세토 바다의 물살·큰 해일·물거미 걸음에서 잘린 네모가 보였음) */
  const softC = {}, tallOf = o => o && o.naturalHeight > o.naturalWidth * 1.3;
  function softImg(o, key) {
    if (softC[key]) return softC[key]; const w = o.naturalWidth, h = o.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.drawImage(o, 0, 0); x.globalCompositeOperation = 'destination-in'; [[w, 0, 0.3], [0, h, 0.32]].forEach(([X, Y, e]) => { const g = x.createLinearGradient(0, 0, X, Y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(e, '#000'); g.addColorStop(1 - e, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    c.naturalWidth = w; c.naturalHeight = h; return (softC[key] = c);
  }
  const elsOf = f => { const e = f.els && f.els.length ? f.els : ['light']; return [e[0], e[e.length - 1]]; };
  /* 특수 입자 (k) */
  function fuParts(k, x, y, r, n) {
    n = n || 14; const R = r || 60; const busyN = Fx.count ? Fx.count() : 0; n = Math.round(n * (busyN > 500 ? 0.2 : busyN > 250 ? 0.5 : 1)); if (!n) return;   // 렉 줄이기: 조각이 많으면 덜 뿌림
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, d = Math.random() * R, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.55;
      if (k === 'steam') Fx.emit({ x: px, y: py, vx: rand(-20, 20), vy: rand(-90, -40), life: rand(0.6, 1), size: rand(5, 9), color: '#EAF4FF', shape: 'glow', grow: 1.6, al: 0.34, add: false });
      else if (k === 'snow') Fx.emit({ x: px, y: py - 40, vx: rand(-120, 120), vy: rand(-40, 60), life: rand(0.6, 1.1), size: rand(2, 4), color: Math.random() < 0.5 ? '#FFFFFF' : '#CFEFFF', shape: 'star', spin: 6, add: true });
      else if (k === 'lava') Fx.emit({ x: px, y: py, vx: rand(-30, 30), vy: rand(-200, -90), g: 420, life: rand(0.4, 0.8), size: rand(3, 5), color: ['#FFE45C', '#FF9A3D', '#FF5A1F'][i % 3], shape: 'glow', add: true });
      else if (k === 'mud') Fx.emit({ x: px, y: py, vx: rand(-60, 60), vy: rand(-180, -80), g: 600, life: rand(0.4, 0.7), size: rand(3, 6), color: ['#7A5230', '#5A3A20', '#8FB8C8'][i % 3], shape: 'drop', add: false });
      else if (k === 'hell') Fx.emit({ x: px, y: py, vx: rand(-15, 15), vy: rand(-140, -70), g: -30, life: rand(0.5, 0.9), size: rand(4, 8), color: ['#B04AFF', '#FF3A5A', '#E8DCFF'][i % 3], shape: 'glow', add: true });
      else if (k === 'ember') Fx.emit({ x: px, y: py, vx: rand(-80, 80), vy: rand(-160, -40), g: -20, life: rand(0.4, 0.9), size: rand(2, 4), color: ['#FFE45C', '#FF9A3D', '#FFFFFF'][i % 3], shape: 'spark', add: true });
      else if (k === 'sand') Fx.emit({ x: px, y: py, vx: rand(-160, 160), vy: rand(-60, 10), life: rand(0.4, 0.9), size: rand(2, 4), color: ['#E8C88A', '#B0804A', '#FFF0C8'][i % 3], shape: 'sq', add: false, drag: 2 });
      else if (k === 'storm') Fx.emit({ x: px + 30, y: py - 160, vx: -60, vy: 520, life: 0.35, size: 2, color: '#BDE8FF', shape: 'drop', add: true });
      else if (k === 'feather') Fx.emit({ x: px, y: py - 20, vx: rand(-60, 60), vy: rand(-80, 20), g: 60, life: rand(0.7, 1.2), size: rand(3, 5), color: ['#FFF3B0', '#FFFFFF', '#E0FFF4'][i % 3], shape: 'leaf', spin: 4, add: true });
      else if (k === 'shade') Fx.emit({ x: px, y: py, vx: rand(-40, 40), vy: rand(-100, -30), life: rand(0.5, 0.9), size: rand(4, 8), color: ['#B08AFF', '#5A2A9A', '#E8DCFF'][i % 3], shape: 'glow', grow: 1.5, add: true });
      else if (k === 'drop') Fx.emit({ x: px, y: py, vx: rand(-80, 80), vy: rand(-200, -80), g: 500, life: rand(0.4, 0.7), size: rand(3, 5), color: ['#BDE8FF', '#3BA8F5', '#FFFFFF'][i % 3], shape: 'drop', add: false });
      else Fx.emit({ x: px, y: py, vx: rand(-120, 120), vy: rand(-120, 120), life: rand(0.2, 0.45), size: rand(2, 4), color: ['#FFFFFF', '#FFE45C', '#9AD8FF'][i % 3], shape: 'spark', add: true });
    }
  }
  /* ② 융합할 때: 두 원소 구슬이 돌다 합쳐짐 + 이름 */
  let ME = null;   // game.js 가 알려 주는 내 위치 (Fx.fuAt)
  function fuCast(f) {
    const at = ME; if (!at) return; const [e1, e2] = elsOf(f), P1 = Fx.pal(e1), P2 = Fx.pal(e2), x = at.x, y = at.y - 34;
    add({ dur: 0.55, draw(c, k, now) {
      const a0 = k * TAU * 1.6, rr = 34 * (1 - easeOut(k)), a = k > 0.85 ? (1 - k) / 0.15 : 1;
      c.globalCompositeOperation = 'lighter';
      [[P1, 0], [P2, Math.PI]].forEach(([P, o]) => { const px = x + Math.cos(a0 + o) * rr, py = y + Math.sin(a0 + o) * rr * 0.6;
        Fx.drawGlow(c, px, py, 16, P[2], a); c.globalAlpha = a; c.fillStyle = P[0]; c.beginPath(); c.arc(px, py, 4, 0, TAU); c.fill();
        c.strokeStyle = P[1]; c.lineWidth = 2; c.beginPath(); c.arc(x, y, rr + 2, a0 + o - 0.9, a0 + o); c.stroke(); });
    } });
    add({ t: -0.5, dur: 0.35, draw(c, k) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y, 40 * (0.6 + k), P1[1], (1 - k) * 0.45); Fx.drawGlow(c, x, y, 24 * (0.6 + k), P2[1], (1 - k) * 0.5); } });
    add({ t: -0.2, dur: 1.1, draw(c, k) {   // 융합 이름 (두 원소 색 글자)
      const a = k < 0.15 ? k / 0.15 : k > 0.7 ? (1 - k) / 0.3 : 1, yy = y - 58 - 18 * easeOut(k);
      c.globalAlpha = a; c.font = '900 17px Pretendard, "Noto Sans KR", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const tw = c.measureText(f.name).width, g = c.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0); g.addColorStop(0, P1[1]); g.addColorStop(1, P2[1]);
      c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText(f.name, x, yy); c.fillStyle = g; c.fillText(f.name, x, yy);
    } });
  }
  /* ① 둘째 원소 그림 겹치기 (마법 모양마다) */
  function fuOver(kind, q) {
    const f = FV; if (!f) return; const o = tintImg(f.o, f.ot), [e1, e2] = elsOf(f), P2 = Fx.pal(e2), k = f.k;
    if (kind === 'nova') {
      if (o) add({ dur: 1.0, draw(c, t, now) { const w = q.r * 1.9 * (0.4 + 0.7 * easeOut(Math.min(1, t / 0.4))); sprite(c, o, q.x, q.y - 4, w, H(o, w) * (f.o === 'tornado' ? 1 : 0.8), { ang: f.o === 'stormblade' || f.o === 'chainbolt' ? now / 300 : 0, ay: f.o === 'tornado' ? 0.8 : 0.5, a: (t > 0.55 ? (1 - t) / 0.45 : 1) * 0.7, lit: true }); } });
      add({ dur: 0.6, under: true, draw(c, t) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - t; c.strokeStyle = P2[1]; c.lineWidth = 6 * (1 - t) + 1; c.beginPath(); c.ellipse(q.x, q.y + 16, q.r * (0.3 + 0.9 * easeOut(t)), q.r * 0.5 * (0.3 + 0.9 * easeOut(t)), 0, 0, TAU); c.stroke(); } });
      fuParts(k, q.x, q.y + 10, q.r, 22);
    } else if (kind === 'beam') {
      const ang = Math.atan2(q.dy, q.dx), long = o && o.naturalWidth / o.naturalHeight > 2.4;
      if (o && long) add({ t: -0.06, dur: 0.6, draw(c, t, now) { const L2 = q.len * Math.min(1, t / 0.18); sprite(c, o, q.x + q.dx * L2 / 2, q.y + q.dy * L2 / 2 + Math.sin(now / 30) * 3, L2, Math.max(H(o, q.len), q.w * 1.2), { ang, fy: Math.cos(ang) < 0, a: (t > 0.45 ? (1 - t) / 0.55 : 1) * 0.75, lit: true }); } });
      else if (tallOf(o)) { const o2 = softImg(o, f.o + f.ot); add({ t: -0.06, dur: 0.6, draw(c, t, now) { const L2 = q.len * Math.min(1, t / 0.18); sprite(c, o2, q.x + q.dx * L2 / 2, q.y + q.dy * L2 / 2 + Math.sin(now / 30) * 3, q.w * 1.3, L2, { ang: ang - Math.PI / 2, a: (t > 0.45 ? (1 - t) / 0.55 : 1) * 0.6, lit: true }); } }); }
      else if (o) { add({ dur: 0.7, draw(c, t, now) { const w = (q.w * 2.4 + 80) * (0.5 + 0.6 * easeOut(Math.min(1, t / 0.3))); sprite(c, o, q.x + q.dx * q.len, q.y + q.dy * q.len, w, H(o, w), { ang: now / 500, a: (t > 0.5 ? (1 - t) / 0.5 : 1) * 0.85, lit: true }); } });
        add({ dur: 0.45, draw(c, t) { const w = 70 * (0.6 + 0.4 * t); sprite(c, o, q.x + q.dx * 18, q.y + q.dy * 18, w, H(o, w), { a: (1 - t) * 0.8, lit: true }); } }); }
      for (let i = 1; i <= 4; i++) add({ dur: 0.01, at: 0.08 * i, onAt: () => fuParts(k, q.x + q.dx * q.len * i / 4.2, q.y + q.dy * q.len * i / 4.2 + 10, q.w, 6) });
    } else if (kind === 'fall') {
      if (o) add({ t: -q.d - LEAD, dur: 0.6, draw(c, t, now) { const tall = o.naturalHeight > o.naturalWidth * 1.3, w = q.r * (tall ? 1.0 : 1.6) * (0.5 + 0.6 * easeOut(Math.min(1, t / 0.3))); sprite(c, o, q.x, q.y + (tall ? 14 : 0), w, H(o, w) * (tall ? 0.7 : 1), { ay: tall ? 1 : 0.5, ang: tall ? 0 : now / 400, a: (t > 0.4 ? (1 - t) / 0.6 : 1) * 0.75, lit: true }); } });
      add({ t: -q.d, dur: LEAD + 0.05, at: LEAD, onAt: () => fuParts(k, q.x, q.y + 6, q.r * 0.8, 10) });
    } else if (kind === 'heal') {
      if (o) add({ dur: 1.0, draw(c, t, now) { const w = 110, x = q.x + Math.sin(now / 120) * 3; sprite(c, o, x, q.y + 38, w, 300 * Math.min(1, t / 0.25), { ay: 1, a: (t > 0.6 ? (1 - t) / 0.4 : 1) * 0.55, lit: true }); } });
      fuParts(k, q.x, q.y - 60, 50, 20);
    } else if (kind === 'shield') {
      fuParts(k, q.x, q.y + 20, 50, 16);
    } else if (kind === 'dash') {
      const ang = Math.atan2(q.dy, q.dx);
      if (tallOf(o)) { const o2 = softImg(o, f.o + f.ot); add({ dur: 0.5, draw(c, t) { const L2 = q.len * Math.min(1, t / 0.3); sprite(c, o2, q.x + q.dx * L2 / 2, q.y + q.dy * L2 / 2, 90, L2, { ang: ang - Math.PI / 2, a: (t > 0.5 ? (1 - t) / 0.5 : 1) * 0.7, lit: true }); } }); }
      else if (o) add({ dur: 0.5, draw(c, t) { const L2 = q.len * Math.min(1, t / 0.3); sprite(c, o, q.x + q.dx * L2 / 2, q.y + q.dy * L2 / 2, L2, H(o, q.len) * 1.2, { ang, fy: Math.cos(ang) < 0, a: (t > 0.5 ? (1 - t) / 0.5 : 1) * 0.8, lit: true }); } });
      for (let i = 1; i <= 4; i++) add({ dur: 0.01, at: 0.06 * i, onAt: () => fuParts(k, q.x + q.dx * q.len * i / 4, q.y + q.dy * q.len * i / 4, 30, 6) });
    }
  }
  /* 융합 탄: 둘째 원소 그림이 탄 둘레를 돎 */
  function fuShot(c, s, now, f) {
    const o = tintImg(f.o, f.ot); if (!o) return; const w = 46, a = now / 90;
    sprite(c, o, s.x + Math.cos(a) * 10, s.y + Math.sin(a) * 6, w, H(o, w), { ang: a, a: 0.7, lit: true });
    if (Math.random() < 0.35) fuParts(f.k, s.x, s.y, 8, 1);
  }
  /* ③ 탄 잔상 2겹 */
  function shotGhost(c, s, im, id, now) {
    if (SPIN[id]) return; const sp = Math.hypot(s.vx, s.vy) || 1, ang = Math.atan2(s.vy, s.vx), L2 = SHOT[id] * 0.9;
    for (let i = 1; i <= 2; i++) { const back = 16 * i; sprite(c, im, s.x - s.vx / sp * back, s.y - s.vy / sp * back, L2 * (1 - i * 0.12), H(im, L2) * (1 - i * 0.12), { ang, fy: Math.cos(ang) < 0, ax: 0.78, a: 0.28 / i, lit: true }); }
  }
  /* 맞을 때: 원소 색 별빛 터짐 (그림 있는 탄만) */
  const O3 = { shotHit: Fx.shotHit, drawPool: Fx.drawPool };
  Fx.shotHit = s => {
    if (O3.shotHit) O3.shotHit(s);
    if (!s || s.mine === false) return; const id = vOf(s.vid || s.sid); if (!id || !SHOT[id]) return;
    const fu = fuOf(s.vid), el = (s.els && s.els[0]) || 'light', P = Fx.pal(el), P2 = Fx.pal((s.els && s.els[s.els.length - 1]) || el), x = s.x, y = s.y, n = 8, rot = Math.random() * TAU;
    add({ dur: 0.28, draw(c, k) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y, 34 * (1 - k * 0.4), P[2], (1 - k) * 0.9);
      c.globalAlpha = 1 - k; for (let i = 0; i < n; i++) { const a = rot + i * TAU / n, r0 = 6 + 10 * k, r1 = (i % 2 ? 18 : 30) * (0.5 + k); c.strokeStyle = i % 2 ? P2[1] : P[1]; c.lineWidth = i % 2 ? 2 : 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke(); } } });
    if (fu) fuParts(fu.k, x, y, 14, 6);
  };
  /* ④ 융합 장판: 그림 바닥 + 입자 */
  Fx.drawPool = (c, p, now) => {
    const f = fuOf(p.vid); if (!f) return O3.drawPool(c, p, now);
    const fade = Math.min(1, (p.dur - p.t) / 0.5, p.t / 0.2), m = tintImg(f.m, f.mt), o = tintImg(f.o, f.ot);
    if (!m) return O3.drawPool(c, p, now);
    if (f.k === 'mud') { // v427 흙길 위에서도 보이게: 짙은 진흙 바닥 + 물빛 테두리 + 거품
      c.save(); c.globalAlpha = 0.72 * fade; c.fillStyle = '#2E1C10'; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.55, 0, 0, TAU); c.fill();
      c.globalAlpha = 0.85 * fade; c.strokeStyle = '#8FD0E8'; c.lineWidth = 3; c.stroke();
      for (let i = 0; i < 7; i++) { const q = i * 2.4, k = (now / 1100 + i * 0.37) % 1, d = p.r * (0.2 + 0.1 * i); c.globalAlpha = (1 - k) * fade; c.lineWidth = 2; c.beginPath(); c.ellipse(p.x + Math.cos(q) * d, p.y + Math.sin(q) * d * 0.5, 3 + 9 * k, 2 + 5 * k, 0, 0, TAU); c.stroke(); }
      c.restore();
    }
    c.save(); const w = p.r * 2.3; sprite(c, m, p.x, p.y + 6, w, H(m, w) * 0.7, { ay: 0.55, a: 0.85 * fade }); c.restore();
    if (o) { c.save(); const w2 = p.r * 1.9 * (1 + 0.04 * Math.sin(now / 120)); sprite(c, o, p.x, p.y + 4, w2, H(o, w2) * (f.o === 'cursefog' ? 0.55 : 0.75), { ay: 0.6, a: (0.45 + 0.1 * Math.sin(now / 160)) * fade, lit: true }); c.restore(); }
    if (Math.random() < 0.45) fuParts(f.k, p.x, p.y, p.r * 0.8, 1);
  };
  /* 검은 소용돌이(융합 nova) 용 소용돌이 그림 */
  NOVA.stormblade = (x, y, r, im) => { add({ dur: 1.0, under: true, draw(c, k, now) { const w = r * 2.2 * (0.3 + 0.8 * easeOut(Math.min(1, k / 0.35))); c.save(); c.translate(x, y + 14); c.scale(1, 0.55); sprite(c, im, 0, 0, w, H(im, w), { ang: -now / 160, a: k > 0.6 ? (1 - k) / 0.4 : 1, lit: true }); c.restore(); } });
    add({ dur: 0.8, draw(c, k, now) { const w = r * 1.2 * (0.5 + 0.5 * k); c.save(); c.translate(x, y - 10); c.scale(1, 0.7); sprite(c, im, 0, 0, w, H(im, w), { ang: -now / 90, a: (1 - k) * 0.6, lit: true }); c.restore(); } }); };
  Fx.fuAt = (x, y) => { ME = { x, y }; };

  /* ================= 몸 동작 =================
   *  motionFor(마법) → 동작 이름 · motionTf(동작, 지금) → { dx, dy, rot, sx, sy } (발밑 기준) · 끝나면 null
   *  thrust 앞으로 찌르기 · raise 두 손 들고 살짝 뜀 · spin 한 바퀴 · slam 뛰어올라 내려찍기 · push 뒤로 밀리며 쏘기 · pray 떠올라 기도 · dashm 앞으로 기울어 돌진 · ult 높이 떠서 돌고 내려옴 */
  const MOT_DUR = { thrust: 0.3, raise: 0.6, spin: 0.5, slam: 0.7, push: 0.5, pray: 0.8, dashm: 0.4, ult: 1.0 };
  const MOT_SK = { quake: 'slam', earthrage: 'slam', earthsplit: 'slam', tornado: 'spin', firering: 'spin', cursefog: 'spin', sunburst: 'ult', elemental: 'ult', judgement: 'ult', thorspear: 'push', tidal: 'push', waterfall: 'raise', thunderfall: 'raise', firerain: 'raise', abyss: 'raise' };
  const MOT_KIND = { bolt: 'thrust', nova: 'spin', beam: 'push', rain: 'raise', pool: 'raise', heal: 'pray', shield: 'pray', dash: 'dashm' };
  function motionFor(sk) { if (!sk) return null; const k = (!sk.fusion && MOT_SK[sk.id]) || MOT_KIND[sk.kind] || 'thrust'; return { k, t0: performance.now(), dur: MOT_DUR[k] }; }
  /* v413 8방향 아바타: aim(겨냥 방향)이 있으면 그 방향으로 찌르고 밀리며, 돌기는 그림을 납작하게 누르지 않고 몸을 실제로 돌림(spin = 더할 방향) */
  function motionTf(m, now, face, aim) {
    const q = motionTf0(m, now, face); if (!q || aim == null) return q;
    const s = Math.sin(aim), v = Math.cos(aim), f = face < 0 ? -1 : 1, k = (now - m.t0) / 1000 / m.dur;
    if (m.k === 'spin') { q.sx = 1; q.spin = easeIO(Math.min(1, k / 0.78)) * TAU * f; } else if (m.k === 'ult') { q.sx = 1; q.spin = easeIO(clamp((k - 0.12) / 0.64, 0, 1)) * TAU * 2 * f; }
    else { q.dy += q.dx * f * v * 0.6; q.dx *= f * s; q.rot *= f * s; if (m.k === 'dashm' || m.k === 'push') q.sx = 1 + (q.sx - 1) * Math.abs(s); }
    return q;
  }
  const easeIO = u => u * u * (3 - 2 * u);
  function motionTf0(m, now, face) {
    if (!m) return null; const t = (now - m.t0) / 1000, k = t / m.dur; if (k < 0 || k >= 1) return null;
    const f = face < 0 ? -1 : 1, bump = Math.sin(k * Math.PI);
    switch (m.k) {
      case 'thrust': return { dx: f * 6 * bump, dy: 0, rot: f * 0.12 * bump, sx: 1, sy: 1 };
      case 'raise': return { dx: 0, dy: -12 * bump, rot: 0, sx: 1 - 0.04 * bump, sy: 1 + 0.08 * bump };
      case 'spin': { const s = Math.cos(k * TAU); return { dx: 0, dy: -6 * bump, rot: 0, sx: Math.abs(s) < 0.15 ? 0.15 * Math.sign(s || 1) : s, sy: 1 }; }
      case 'slam': { if (k < 0.62) { const q = k / 0.62; return { dx: 0, dy: -30 * Math.sin(q * Math.PI * 0.5) * (q < 0.8 ? 1 : (1 - q) / 0.2 * 0.6 + 0.4 * (1 - q) / 0.2), rot: f * -0.1 * q, sx: 1 - 0.06 * q, sy: 1 + 0.08 * q }; }
        const q = (k - 0.62) / 0.38; return { dx: 0, dy: 0, rot: 0, sx: 1 + 0.22 * (1 - q), sy: 1 - 0.2 * (1 - q) }; }
      case 'push': { if (k < 0.3) { const q = k / 0.3; return { dx: -f * 4 * q, dy: 0, rot: -f * 0.14 * q, sx: 1, sy: 1 }; } const q = (k - 0.3) / 0.7; return { dx: f * (10 * Math.sin(q * Math.PI) - 4 * (1 - q)), dy: 0, rot: f * 0.16 * Math.sin(q * Math.PI), sx: 1 + 0.05 * Math.sin(q * Math.PI), sy: 1 }; }
      case 'pray': return { dx: 0, dy: -10 * bump, rot: 0, sx: 1, sy: 1 + 0.03 * Math.sin(k * TAU * 2) };
      case 'dashm': return { dx: f * 4 * bump, dy: 0, rot: f * 0.28 * bump, sx: 1 + 0.15 * bump, sy: 1 - 0.06 * bump };
      case 'ult': { const up = k < 0.25 ? easeOut(k / 0.25) : k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1, s = Math.cos(clamp((k - 0.2) / 0.5, 0, 1) * TAU * 2); return { dx: 0, dy: -26 * up, rot: 0, sx: Math.abs(s) < 0.15 ? 0.15 * Math.sign(s || 1) : s, sy: 1 + 0.05 * up }; }
    }
    return null;
  }
  // 동작 중 빛 (발밑·몸 둘레) — game.js drawMe 에서 몸을 그린 뒤 부름
  function motionGlow(c, m, now, x, y, el) {
    if (!m) return; const k = (now - m.t0) / 1000 / m.dur; if (k < 0 || k >= 1) return;
    const P = Fx.pal(el || 'light'), a = Math.sin(k * Math.PI);
    c.save(); c.globalCompositeOperation = 'lighter';
    if (m.k === 'ult' || m.k === 'pray') Fx.drawGlow(c, x, y - 34, m.k === 'ult' ? 70 : 46, P[2], a * 0.6);
    if (m.k === 'raise') Fx.drawGlow(c, x, y - 70, 30, P[1], a * 0.7);
    if (m.k === 'slam' && k > 0.62) { c.globalAlpha = (1 - k) / 0.38; c.strokeStyle = P[1]; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 20 + (k - 0.62) * 260, 6 + (k - 0.62) * 80, 0, 0, TAU); c.stroke(); }
    c.restore();
    if (m.k === 'ult' && Math.random() < 0.5) Fx.emit({ x: x + rand(-20, 20), y: y - rand(0, 60), vx: rand(-30, 30), vy: rand(-120, -40), life: 0.6, size: rand(3, 5), color: P[Math.floor(rand(0, 3))], shape: 'star', add: true });
  }
  Object.assign(Fx, { motionFor, motionTf, motionGlow, vfxImg: img, VFX_NAMES: NAMES, novaBase: O.nova });   // v289 novaBase = 보스 폭발용 (bossfx.js)
})();
