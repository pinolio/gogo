/*
 * gogo?gogo! — skillcom RPG · v289 보스·장수·몬스터 기술 연출 (선생님 12/5 "보스들·장수들 스킬이 도트로 돼서 아주 단순 — 멋지게")
 *  예전: 예고 = 노랑·빨강 테두리 동그라미 · 탄 = 보라 빛 점 · 빛줄기 = 빨간 막대 · 지뢰 = 검은 점 · 시한폭탄 = 숫자만 · 전체 폭격 = 글자만
 *  새로: vfx.js 의 Gemini 마법 그림(img/vfx)을 보스 속성 색으로 물들여 씀 + 빛·입자
 *   ① 예고 마법진: 속성 색 마법진 그림이 돌며 커짐 + 안쪽 차오름 + 다 차면 금이 감   (Fx.slamWarn 바꿈 → 내려찍기·칼비·폭탄·운석 모두)
 *   ② 보스 폭발: 내가 마지막에 쓴 마법 그림이 섞여 나오던 것 고침 → 보스 속성 그림 (Fx.mon 이 켜진 동안의 Fx.nova)
 *   ③ 보스 탄: 속성 그림(불덩이·물방울·어둠 구슬·바람 칼날·번개 화살·빛 화살·바위) + 꼬리
 *   ④ 칼비: 하늘에서 칼(빛의 창 그림)이 내려와 꽂힘 · 돌진: 화살표 물결 예고 + 바람 줄기 · 빛줄기: 모이는 빛 → 세 겹 광선
 *   ⑤ 지뢰: 가시 달린 빛나는 구슬 · 시한폭탄: 도화선 불꽃 폭탄 · 전체 폭격: 하늘에서 불비 · 끌어당기기: 쇠사슬 · 소용돌이 · 바람 장벽
 *  그림을 아직 못 받았으면 빛·도형만으로 그림 (게임은 그대로 됨)
 */
(function () {
  'use strict';
  const Fx = window.GoRPGFx; if (!Fx || !Fx.vfxImg) return;
  const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  const img = Fx.vfxImg, pal = el => Fx.pal(el || 'fire');
  const COL = { fire: '#FF6A2A', water: '#3BA8F5', wind: '#3EC09A', earth: '#B8834A', thunder: '#FFE45C', light: '#FFD23F', dark: '#9A5AF0', blood: '#FF3D4A' };
  const colOf = el => COL[el] || '#FF3D4A';
  function sprite(c, im, x, y, w, h, o) {
    o = o || {}; if (!im || w < 1 || h < 1) return;
    c.save(); c.globalAlpha = clamp(o.a == null ? 1 : o.a, 0, 1); if (o.lit) c.globalCompositeOperation = 'lighter';
    c.translate(x, y); if (o.ang) c.rotate(o.ang); if (o.fy) c.scale(1, -1);
    c.drawImage(im, -w * (o.ax == null ? 0.5 : o.ax), -h * (o.ay == null ? 0.5 : o.ay), w, h); c.restore();
  }
  const Hh = (im, w) => w * (im.naturalHeight || im.height) / (im.naturalWidth || im.width);
  const TC = {};
  function tint(n, col) {   // 그림을 col 색으로 물들임 (모양·밝기는 그대로)
    const im = img(n); if (!im) return null; if (!col) return im; const key = n + col; if (TC[key]) return TC[key];
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d');
    x.drawImage(im, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
    c.naturalWidth = c.width; c.naturalHeight = c.height; return (TC[key] = c);
  }

  /* ---------- 내 효과 목록 (fx.js 층에 같이 그림) ---------- */
  const L = [];
  const add = f => { f.t = f.t || 0; L.push(f); if (L.length > 160) L.shift(); return f; };
  const oUpd = Fx.updateFx, oDraw = Fx.drawFx, oReset = Fx.reset;
  const NEED = ['circle', 'lightspear', 'firering', 'quake', 'sunburst', 'cursefog', 'tornado', 'fireball', 'watershot', 'darkorb', 'windblade', 'thunderarrow', 'magicarrow', 'thunderfall', 'firerain'];
  let pre = false;   // RPG 를 처음 돌릴 때 보스 기술 그림을 미리 받음 (다른 게임에서는 안 받음)
  Fx.updateFx = dt => { if (!pre) { pre = true; NEED.forEach(n => img(n)); } oUpd(dt); for (let i = L.length - 1; i >= 0; i--) { const f = L[i]; f.t += dt; if (f.t >= f.dur) L.splice(i, 1); } };
  Fx.drawFx = (ctx, under, now) => {
    oDraw(ctx, under, now);
    for (const f of L) { if (!!f.under !== under || f.t < 0) continue; ctx.save(); try { f.draw(ctx, clamp(f.t / f.dur, 0, 1), now); } catch (e) { /* noop */ } ctx.restore(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };
  Fx.reset = () => { oReset(); L.length = 0; };

  /* ---------- ① 예고 마법진 ---------- */
  const RUNE = '卍☯✦✧◈◇卐✶';
  Fx.slamWarn = (c, x, y, r, k, now, el) => {
    const col = colOf(el), P = el ? pal(el) : ['#FFFFFF', '#FFE0E0', '#FF8A8E', '#FF3D4A', '#8A1018'];
    c.save();
    // 바닥 그림자 + 안쪽이 차오름
    c.globalAlpha = 0.18 + 0.22 * k; c.fillStyle = '#FF3D4A'; c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, TAU); c.fill();
    const g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r * k)); g.addColorStop(0, 'rgba(255,240,200,.15)'); g.addColorStop(0.75, 'rgba(255,90,60,.45)'); g.addColorStop(1, 'rgba(255,61,74,.75)');
    c.globalAlpha = 0.85; c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * k, r * k * 0.6, 0, 0, TAU); c.fill();
    // 돌아가는 마법진 그림 (속성 색)
    const im = tint('circle', col);
    if (im) { c.save(); c.translate(x, y); c.scale(1, 0.6); sprite(c, im, 0, 0, r * 2.1, r * 2.1, { ang: now / 700 * (k < 1 ? 1 + k * 2 : 3), a: 0.55 + 0.35 * k, lit: true }); c.restore(); }
    else { c.globalAlpha = 0.7; c.strokeStyle = P[2]; c.lineWidth = 2; c.setLineDash([8, 6]); c.lineDashOffset = -now / 30; c.beginPath(); c.ellipse(x, y, r * 0.78, r * 0.47, 0, 0, TAU); c.stroke(); c.setLineDash([]); }
    // 바깥 테두리 (빛남 + 깜빡)
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 + 0.5 * k; c.strokeStyle = Math.floor(now / 90) % 2 ? '#FFE45C' : '#FF3D4A'; c.lineWidth = 3 + 2 * k;
    c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, TAU); c.stroke(); c.globalAlpha *= 0.35; c.strokeStyle = col; c.lineWidth += 6; c.stroke();   // 번짐 (shadowBlur 는 느려서 안 씀)
    // 둘레 글자(룬)
    if (r > 40) { c.globalAlpha = 0.65 * k; c.fillStyle = '#FFF0C8'; c.font = 'bold ' + Math.round(clamp(r / 7, 10, 20)) + 'px serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const n = Math.min(10, Math.round(r / 18)); for (let i = 0; i < n; i++) { const a = i / n * TAU - now / 900; c.fillText(RUNE[i % RUNE.length], x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.53); } }
    // 거의 다 차면 금 (곧 터짐)
    if (k > 0.72) { const q = (k - 0.72) / 0.28; c.globalAlpha = q; c.strokeStyle = '#FFF4C8'; c.lineWidth = 2; c.beginPath();
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, l = r * (0.45 + 0.4 * q); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.33 + 3); c.lineTo(x + Math.cos(a + 0.18) * l, y + Math.sin(a + 0.18) * l * 0.6); } c.stroke(); }
    c.restore();
  };

  /* ---------- ② 보스 폭발 (속성 그림) ---------- */
  const BURST = { fire: 'firering', earth: 'quake', light: 'sunburst', dark: 'cursefog', wind: 'tornado', water: 'sunburst', thunder: 'sunburst', blood: 'firering' };
  const BCOL = { water: '#3BA8F5', thunder: '#FFE45C', blood: '#FF3D4A' };
  let nBurst = 0, nBurstT = 0;
  function bBurst(x, y, r, el) {
    const now = performance.now(); if (now - nBurstT > 120) { nBurstT = now; nBurst = 0; } if (++nBurst > 6) return;   // 한꺼번에 많이 터지면 그림은 6개까지만 (렉 방지)
    el = el || 'fire'; const n = BURST[el] || 'firering', im = BCOL[el] ? tint(n, BCOL[el]) : img(n), P = pal(el);
    add({ dur: 0.5, under: true, draw(c, k) { c.globalAlpha = (1 - k) * 0.55; c.fillStyle = 'rgba(20,10,20,.8)'; c.beginPath(); c.ellipse(x, y + 14, r * 0.9, r * 0.5, 0, 0, TAU); c.fill(); } });   // 그을린 자국
    if (im) {
      if (n === 'quake') add({ dur: 0.9, under: true, draw(c, k) { const w = r * 2.2 * (0.6 + 0.4 * easeOut(Math.min(1, k / 0.15))); sprite(c, im, x, y + 14, w, Hh(im, w) * 0.8, { ay: 0.62, a: k > 0.6 ? (1 - k) / 0.4 : 1 }); } });
      else if (n === 'tornado') add({ dur: 0.8, draw(c, k, now2) { const h = r * 1.8 * Math.min(1, k / 0.2); sprite(c, im, x + Math.sin(now2 / 60) * 4, y + 20, h * 0.6, h, { ay: 1, a: k > 0.7 ? (1 - k) / 0.3 : 1, lit: true }); } });
      else add({ dur: 0.7, draw(c, k, now2) { const w = r * 2.3 * (0.3 + 0.85 * easeOut(Math.min(1, k / 0.4))); sprite(c, im, x, y + (n === 'firering' ? 12 : 0), w, Hh(im, w) * (n === 'firering' ? 0.8 : 1), { ang: n === 'sunburst' ? now2 / 700 : 0, a: (k > 0.5 ? (1 - k) / 0.5 : 1) * 0.9, lit: true }); } });
    }
    if (el === 'thunder') { const tb = img('thunderfall'); if (tb) add({ dur: 0.35, draw(c, k, now2) { const h = 360, w = h * tb.naturalWidth / tb.naturalHeight * 0.7; sprite(c, tb, x, y + 6, w, h, { ay: 1, a: (1 - k) * (Math.floor(now2 / 40) % 2 ? 1 : 0.6), lit: true }); } }); }
    Fx.burst(x, y, 10, P, { min: 60, max: 220, up: -120, g: 380, shape: el === 'earth' ? 'rock' : el === 'water' ? 'drop' : 'glow', lmin: 0.3, lmax: 0.7, smin: 3, smax: 6 });
  }
  Fx.bBurst = bBurst;
  const vNova = Fx.nova;
  Fx.mon = false;   // game.js 가 몬스터·보스 기술을 처리하는 동안 true
  // vfx.js 의 Fx.nova 는 내가 마지막에 쓴 마법 그림(V)을 섞음 → 보스·몬스터는 fx.js 원래 폭발(빛·입자, Fx.novaBase) + 보스 속성 그림(bBurst)
  Fx.nova = (x, y, r, els) => { if (!Fx.mon || !Fx.novaBase) return vNova(x, y, r, els); bBurst(x, y, r, (els && els[0]) || 'fire'); return Fx.novaBase(x, y, r, els); };

  /* ---------- ③ 보스 탄 ---------- */
  const SHOTIM = { fire: 'fireball', water: 'watershot', dark: 'darkorb', wind: 'windblade', thunder: 'thunderarrow', light: 'magicarrow', blood: 'fireball' };
  const vShot = Fx.drawShot;
  Fx.drawShot = (c, s, now) => {
    if (s.mine !== false || !s.el) return vShot(c, s, now);
    { const R = window.GoRPGFxReal; if (R && R.ok()) { const a = Math.atan2(s.vy, s.vx), K = Fx.inFit; Fx.inFit = true; try { if (s.msh === 'arrow') R.spr(c, 'arrow', s.x, s.y, 58, { rot: a, fy: Math.cos(a) < 0, ax: 0.62 }); else if (s.msh === 'gun') { if (s.ox == null) { s.ox = s.x; s.oy = s.y; } R.spr(c, 's_bullet', s.x, s.y, 78, { a: Math.min(1, Math.hypot(s.x - s.ox, s.y - s.oy) / 60), rot: a, fy: Math.cos(a) < 0, ax: 0.92 }); } else { const w = (s.r || 7) * 11 * (1 + 0.05 * Math.sin(now / 45 + s.x)); c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, s.x, s.y, (s.r || 7) * 3.4, pal(s.el)[3], 0.45); c.restore(); R.bolt(c, s.el, s.x, s.y, a, w); } } finally { Fx.inFit = K; } return; } }   // v584 진짜 같은 탄
    const el = s.el, P = pal(el), ang = Math.atan2(s.vy, s.vx), sp = Math.hypot(s.vx, s.vy), r = s.r || 7, n = SHOTIM[el];
    const im = n ? (el === 'blood' ? tint(n, '#FF3D4A') : img(n)) : null, len = r * 7.5;
    c.save(); c.globalCompositeOperation = 'lighter';
    // 꼬리 (속도 방향 뒤로)
    const tl = Math.min(70, sp * 0.16) + r * 2, tx = s.x - Math.cos(ang) * tl, ty = s.y - Math.sin(ang) * tl, g = c.createLinearGradient(s.x, s.y, tx, ty);
    g.addColorStop(0, P[2]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.strokeStyle = g; c.lineCap = 'round'; c.lineWidth = r * 1.5; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(tx, ty); c.stroke();
    c.globalAlpha = 1; Fx.drawGlow(c, s.x, s.y, r * 4, P[3], 0.55); c.restore();
    if (im) { const L2 = len * (1 + 0.07 * Math.sin(now / 40 + s.x)); if (n === 'darkorb') sprite(c, im, s.x, s.y, L2 * 0.8, Hh(im, L2 * 0.8), { ang: now / 200, lit: true }); else sprite(c, im, s.x, s.y, L2, Hh(im, L2), { ang, fy: Math.cos(ang) < 0, ax: 0.75, lit: true }); }
    else {   // 땅: 돌멩이 (빙글빙글)
      c.save(); c.translate(s.x, s.y); c.rotate(now / 90 + s.x * 0.01); c.fillStyle = P[3]; c.strokeStyle = P[4]; c.lineWidth = 2; c.beginPath();
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, rr = r * (1.25 + 0.35 * Math.sin(i * 2.3)); i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      c.closePath(); c.fill(); c.stroke(); c.fillStyle = P[1]; c.beginPath(); c.arc(-r * 0.3, -r * 0.35, r * 0.4, 0, TAU); c.fill(); c.restore();
    }
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#FFFFFF'; c.globalAlpha = 0.9; c.beginPath(); c.arc(s.x, s.y, r * 0.45, 0, TAU); c.fill(); c.restore();
  };

  /* ---------- ④ 칼비 · 돌진 · 빛줄기 ---------- */
  Fx.bBlade = (c, x, y, k, now, el) => {   // 칼이 하늘에서 내려옴 (k = 0~1, 1 = 꽂힘)
    const im = img('lightspear'), q = easeOut(clamp((k - 0.35) / 0.65, 0, 1)), h = 120, top = y - 380 * (1 - q) - 8;
    if (k < 0.35) return;
    c.save(); c.globalAlpha = 0.35 * q; c.fillStyle = '#1D2340'; c.beginPath(); c.ellipse(x, y, 10 + 14 * q, 4 + 5 * q, 0, 0, TAU); c.fill(); c.restore();
    Fx.drawGlow(c, x, top, 22, colOf(el), 0.5 * q); if (im) sprite(c, im, x, top, h, Hh(im, h) * 1.6, { ang: Math.PI / 2, ax: 0.9, a: 0.5 + 0.5 * q, lit: true });
    else { c.save(); c.strokeStyle = '#E8F0FF'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, top - 60); c.lineTo(x, top); c.stroke(); c.restore(); }
  };
  Fx.bBladeHit = (x, y, el) => {   // 꽂힌 칼이 잠깐 남았다 사라짐 + 빛 기둥
    const im = img('lightspear');
    add({ dur: 0.55, draw(c, k) { if (im) sprite(c, im, x, y - 6, 110, Hh(im, 110) * 1.4, { ang: Math.PI / 2, ax: 0.9, a: 1 - k, lit: true });
      const g = c.createLinearGradient(0, y - 200, 0, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,240,200,' + (0.5 * (1 - k)) + ')'); c.fillStyle = g; c.fillRect(x - 10 * (1 - k) - 2, y - 200, 20 * (1 - k) + 4, 200); } });
  };
  Fx.bChargeWarn = (c, x, y, a, len, w, now, el) => {   // 돌진 예고: 바닥 띠 + 앞으로 흐르는 화살표
    const P = pal(el);
    c.save(); c.translate(x, y); c.rotate(a);
    const g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, 'rgba(255,61,74,.45)'); g.addColorStop(1, 'rgba(255,61,74,.05)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, -w / 2); c.lineTo(len, -w * 0.35); c.lineTo(len + w * 0.4, 0); c.lineTo(len, w * 0.35); c.lineTo(0, w / 2); c.closePath(); c.fill();
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = P[2]; c.lineWidth = 2; c.stroke();
    c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 5; i++) { const p = ((now / 450 + i / 5) % 1), px = p * len, s2 = w * 0.28; c.globalAlpha = Math.sin(p * Math.PI); c.strokeStyle = i % 2 ? '#FFE45C' : '#FF8A3D'; c.beginPath(); c.moveTo(px - s2, -s2); c.lineTo(px, 0); c.lineTo(px - s2, s2); c.stroke(); }
    c.restore();
  };
  Fx.bStreak = (x, y, a, el) => {   // 돌진 중 뒤로 흩어지는 바람 줄기
    const P = pal(el); for (let i = 0; i < 2; i++) Fx.emit({ x: x + rand(-24, 24), y: y + rand(-40, 10), vx: -Math.cos(a) * rand(160, 300), vy: -Math.sin(a) * rand(160, 300), life: 0.35, size: rand(3, 5), color: i ? '#FFFFFF' : P[2], shape: 'glow', add: true });
  };
  Fx.bLaser = (c, x, y, a, L, w, fire, k, now, el) => {   // 빛줄기: 예고(모이는 빛 + 가는 조준선) → 세 겹 광선
    const P = pal(el || 'fire'), ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    if (!fire) {
      c.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(now / 80)); c.strokeStyle = '#FF3D4A'; c.lineWidth = 2 + w * 0.15; c.setLineDash([14, 10]); c.lineDashOffset = -now / 15; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]);
      c.globalAlpha = 0.12; c.strokeStyle = P[3]; c.lineWidth = w * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      const q = clamp(k, 0, 1); Fx.drawGlow(c, x, y, 14 + 34 * q, P[2], 0.5 + 0.4 * q); Fx.drawGlow(c, x, y, 8 + 12 * q, '#FFFFFF', 0.7);
      if (Math.random() < 0.6) { const ra = rand(0, TAU), rr = rand(40, 80); Fx.emit({ x: x + Math.cos(ra) * rr, y: y + Math.sin(ra) * rr, vx: -Math.cos(ra) * rr * 2.5, vy: -Math.sin(ra) * rr * 2.5, life: 0.35, size: rand(2, 4), color: P[1], shape: 'glow', add: true }); }
    } else {
      const wob = 1 + 0.12 * Math.sin(now / 25);
      [[w * 2.6 * wob, P[3], 0.35], [w * 1.7 * wob, P[2], 0.7], [w * 0.8, P[1], 0.9], [w * 0.35, '#FFFFFF', 1]].forEach(([lw, col, al]) => { c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke(); });
      c.globalAlpha = 0.8; c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.beginPath();   // 광선을 따라 지지직
      for (let i = 0; i <= 14; i++) { const f = i / 14, px = x + (ex - x) * f, py = y + (ey - y) * f, o = rand(-w, w); i ? c.lineTo(px - Math.sin(a) * o, py + Math.cos(a) * o) : c.moveTo(px, py); } c.stroke();
      Fx.drawGlow(c, x, y, w * 3, P[2], 0.9); Fx.drawGlow(c, ex, ey, w * 2.2, P[2], 0.7);
    }
    c.restore();
  };

  /* ---------- ⑤ 지뢰 · 시한폭탄 · 전체 폭격 · 끌어당기기 · 소용돌이 · 바람 장벽 ---------- */
  Fx.bMine = (c, x, y, on, now, el) => {
    const P = pal(el || 'fire'), bl = on && Math.floor(now / 220) % 2, rr = 11;
    c.save(); c.globalAlpha = 0.4; c.fillStyle = '#1D2340'; c.beginPath(); c.ellipse(x, y + 4, 14, 5, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    if (on) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35 + 0.25 * Math.sin(now / 120); c.strokeStyle = P[2]; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 28, 17, 0, 0, TAU); c.stroke(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    c.fillStyle = '#3A3E5A'; c.strokeStyle = '#1D2340'; c.lineWidth = 2;
    c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + now / 1500; c.moveTo(x + Math.cos(a) * rr * 0.6, y - 6 + Math.sin(a) * rr * 0.6); c.lineTo(x + Math.cos(a) * (rr + 6), y - 6 + Math.sin(a) * (rr + 6)); } c.stroke();
    c.beginPath(); c.arc(x, y - 6, rr, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = bl ? '#FF4A3A' : P[2]; c.beginPath(); c.arc(x, y - 6, 4.5, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y - 6, bl ? 22 : 14, bl ? '#FF4A3A' : P[2], 0.7); c.restore();
  };
  Fx.bBomb = (c, x, y, left, total, now, el) => {   // 폭탄 (머리 위에 떠서 따라다니다 떨어짐)
    const P = pal(el || 'fire'), q = clamp(1 - left / total, 0, 1), by = y - 70 + 50 * Math.max(0, q - 0.6) / 0.4, sw = Math.sin(now / 90) * 0.15, rr = 15 + 3 * Math.sin(now / (60 + 200 * (1 - q)));
    c.save(); c.translate(x, by); c.rotate(sw);
    c.fillStyle = '#2A2E48'; c.strokeStyle = '#0E1022'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(-rr * 0.35, -rr * 0.35, rr * 0.3, 0, TAU); c.fill();
    c.fillStyle = '#5A5E78'; c.fillRect(-5, -rr - 6, 10, 7);
    c.strokeStyle = '#C8A060'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -rr - 6); c.quadraticCurveTo(8, -rr - 16, 4 + 4 * (1 - q), -rr - 20 + 6 * q); c.stroke();
    c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, 4 + 4 * (1 - q), -rr - 20 + 6 * q, 10 + 4 * Math.random(), '#FFE45C', 0.9);
    c.globalAlpha = 0.25 + 0.5 * q * Math.abs(Math.sin(now / (40 + 120 * (1 - q)))); c.fillStyle = P[2]; c.beginPath(); c.arc(0, 0, rr + 2, 0, TAU); c.fill();
    c.restore();
    if (Math.random() < 0.5) Fx.emit({ x: x + 6, y: by - 34, vx: rand(-40, 40), vy: rand(-90, -30), life: 0.35, size: rand(2, 3), color: Math.random() < 0.5 ? '#FFE45C' : '#FF9A3D', shape: 'glow', add: true });
  };
  Fx.bBarrage = (c, f, now, el) => {   // 전체 폭격 예고: 붉은 하늘 + 떨어질 자리 마법진 · 끝에 불비
    const k = clamp(f.t / f.dur, 0, 1);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.12 + 0.18 * k * (0.7 + 0.3 * Math.sin(now / 90)); c.fillStyle = '#8A1018'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
    (f.pts || []).forEach(p => Fx.slamWarn(c, p.x, p.y, 62, k, now, el));
    if (k > 0.82) (f.pts || []).forEach((p, i) => { const fi = img('firerain'), q = clamp((k - 0.82 - (i % 3) * 0.02) / 0.16, 0, 1); if (fi && q > 0) sprite(c, fi, p.x - 160 * (1 - q), p.y - 420 * (1 - q), 130, Hh(fi, 130), { ax: 0.85, ay: 0.8, lit: true }); });
  };
  Fx.bChain = (c, x0, y0, x1, y1, now, fire) => {   // 쇠사슬 + 갈고리
    const d = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), n = Math.max(2, Math.floor(d / 14));
    c.save(); c.translate(x0, y0); c.rotate(a);
    if (!fire) { c.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(now / 90)); c.strokeStyle = '#FFD23F'; c.lineWidth = 3; c.setLineDash([6, 8]); c.lineDashOffset = -now / 20; c.beginPath(); c.moveTo(0, 0); c.lineTo(d, 0); c.stroke(); c.setLineDash([]); c.restore(); return; }
    c.lineWidth = 3; for (let i = 0; i < n; i++) { const px = i * d / n + 7; c.strokeStyle = i % 2 ? '#8A92B0' : '#D8DEF0'; c.beginPath(); if (i % 2) { c.moveTo(px - 6, 0); c.lineTo(px + 6, 0); } else c.ellipse(px, 0, 8, 4.5, 0, 0, TAU); c.stroke(); }
    c.translate(d, 0); c.fillStyle = '#D8DEF0'; c.strokeStyle = '#1D2340'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -4); c.lineTo(12, 0); c.lineTo(-4, 4); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#D8DEF0'; c.lineWidth = 3; c.beginPath(); c.arc(4, 8, 7, -Math.PI / 2, Math.PI * 0.8); c.stroke();
    c.restore();
  };
  Fx.bWhirl = (c, x, y, r, k, on, now, el) => {   // 소용돌이: 돌아가는 나선 팔 + 가운데 회오리 그림
    const P = pal(el || 'water'), im = tint('cursefog', colOf(el || 'water'));
    c.save(); c.globalAlpha = 0.18 + 0.2 * k; c.fillStyle = P[3]; c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, TAU); c.fill();
    if (im && on) { c.save(); c.translate(x, y); c.scale(1, 0.6); sprite(c, im, 0, 0, r * 1.9, r * 1.9, { ang: now / 180, a: 0.55, lit: true }); c.restore(); }
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let j = 0; j < 4; j++) { c.globalAlpha = (on ? 0.75 : 0.35) * (0.6 + 0.4 * k); c.strokeStyle = j % 2 ? P[1] : P[2]; c.lineWidth = on ? 5 : 3; c.beginPath();
      for (let i = 0; i <= 24; i++) { const f = i / 24, a = j / 4 * TAU + f * 4.2 + now / (on ? 160 : 400), rr = r * (1 - f * 0.92); i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6); } c.stroke(); }
    c.globalAlpha = 0.9; c.strokeStyle = P[2]; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, TAU); c.stroke();
    if (on) Fx.drawGlow(c, x, y, 30, P[1], 0.8);
    c.restore();
  };
  Fx.bWall = (c, x, y, a, L, al, now) => {   // 바람 장벽: 흐르는 바람 줄기 + 회오리 기둥
    const P = pal('wind'), im = img('tornado'), ca = Math.cos(a), sa = Math.sin(a);
    c.save(); c.globalAlpha = al; c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
    c.strokeStyle = 'rgba(154,240,176,.35)'; c.lineWidth = 26; c.beginPath(); c.moveTo(x - ca * L / 2, y - sa * L / 2); c.lineTo(x + ca * L / 2, y + sa * L / 2); c.stroke();
    if (im) for (let i = 0; i < 5; i++) { const f = (i + 0.5) / 5 - 0.5, px = x + ca * L * f, py = y + sa * L * f; sprite(c, im, px + Math.sin(now / 70 + i) * 3, py + 18, 46, 90, { ay: 1, a: al * 0.8, lit: true }); }
    for (let i = 0; i < 6; i++) { const p = (now / 600 + i / 6) % 1, f = p - 0.5, px = x + ca * L * f, py = y + sa * L * f; c.globalAlpha = al * Math.sin(p * Math.PI); c.strokeStyle = i % 2 ? '#FFFFFF' : P[2]; c.lineWidth = 3;
      c.beginPath(); c.moveTo(px - ca * 30, py - sa * 30 - 8); c.quadraticCurveTo(px, py - 18, px + ca * 30, py + sa * 30 - 8); c.stroke(); }
    c.restore();
  };

  /* ================= v290 덜 쓰는 기술 (선생님 12/5 "응 해줘") — 바닥 폭발 예고(도넛·십자·부채꼴·직선) · 장판(독·늪·얼음·불) · 고리 감옥 · 회전 칼날 · 결투장 · 보면 굳기 · 위성 구슬 · 데스마크 ================= */
  // 바닥 예고 (원이 아닌 모양): game.js 가 모양 길(path)을 잘라 둔 상태에서 부름 → 안쪽에 흐르는 빗금 + 차오르는 빛
  Fx.bZoneFill = (c, x, y, R, k, now, el) => {
    const P = el ? pal(el) : null, g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, R));
    g.addColorStop(0, 'rgba(255,74,58,' + (0.18 + 0.3 * k) + ')'); g.addColorStop(1, 'rgba(255,40,40,' + (0.35 + 0.3 * k) + ')');
    c.fillStyle = g; c.fillRect(x - R - 10, y - R - 10, R * 2 + 20, R * 2 + 20);
    c.globalAlpha = 0.16 + 0.24 * k; c.strokeStyle = Math.floor(now / 110) % 2 ? '#FFE45C' : '#FF8A3D'; c.lineWidth = 6; const off = (now / 25) % 28;
    c.beginPath(); for (let i = -R * 2; i < R * 2; i += 28) { c.moveTo(x + i + off - R, y - R); c.lineTo(x + i + off + R, y + R); } c.stroke();
    if (P) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35 * k; c.fillStyle = P[2]; c.fillRect(x - R - 10, y - R - 10, R * 2 + 20, R * 2 + 20); }
  };
  // 장판: 독(초록 거품+독안개) · 늪(진흙 물결+거품) · 얼음(빛나는 얼음판+결정) · 불(불꽃 바닥)
  const FIELD = { poison: ['#8CDC3C', 'rgba(110,200,40,', 'cursefog'], swamp: ['#9A7A4A', 'rgba(90,64,30,', null], ice: ['#BDE8FF', 'rgba(150,220,255,', null], fire: ['#FF8A3D', 'rgba(255,100,30,', 'firering'] };
  Fx.bField = (c, x, y, r, sub, fade, now) => {
    const F = FIELD[sub] || FIELD.poison, ry = r * 0.62, seed = (x * 7 + y * 13) % 100;
    c.save(); c.globalAlpha = fade;
    const g = c.createRadialGradient(x, y, r * 0.1, x, y, r); g.addColorStop(0, F[1] + '.55)'); g.addColorStop(0.8, F[1] + '.4)'); g.addColorStop(1, F[1] + '0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.clip();
    const im = F[2] && (sub === 'poison' ? tint('cursefog', '#8CDC3C') : img(F[2]));
    if (im) { c.save(); c.translate(x, y); c.scale(1, 0.62); sprite(c, im, 0, 0, r * 2.2, r * 2.2, { ang: now / 2400, a: 0.45 * fade, lit: true }); c.restore(); }
    if (sub === 'swamp') { c.strokeStyle = 'rgba(200,170,110,.55)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const q = ((now / 1400) + i / 3) % 1; c.globalAlpha = fade * (1 - q); c.beginPath(); c.ellipse(x, y, r * q, ry * q, 0, 0, TAU); c.stroke(); } }
    if (sub === 'ice') { c.globalAlpha = fade * 0.8; c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.5; c.beginPath();
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + seed, l = r * (0.5 + 0.4 * Math.sin(i * 3.1 + seed)); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.31 + 4); c.lineTo(x + Math.cos(a + 0.2) * l, y + Math.sin(a + 0.2) * l * 0.62); } c.stroke();
      c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const a = i * 2.4 + seed, d = r * (0.2 + 0.7 * ((i * 0.37 + seed * 0.01) % 1)), tw = 0.5 + 0.5 * Math.sin(now / 160 + i * 1.7); Fx.drawGlow(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.62, 6 + 6 * tw, '#FFFFFF', 0.7 * tw * fade); } }
    if (sub === 'poison' || sub === 'swamp' || sub === 'fire') {   // 거품·불씨가 올라와 터짐 (시간으로만 정함 → 입자 안 만듦)
      for (let i = 0; i < 9; i++) { const q = ((now / (sub === 'fire' ? 500 : 900)) + i * 0.137 + seed * 0.01) % 1, a = i * 2.39 + seed, d = r * (0.15 + 0.75 * ((i * 0.61) % 1)), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d * 0.62 - (sub === 'fire' ? q * 26 : 0);
        c.globalAlpha = fade * (q < 0.8 ? 0.85 : (1 - q) * 4); c.globalCompositeOperation = sub === 'fire' ? 'lighter' : 'source-over';
        if (sub === 'fire') Fx.drawGlow(c, bx, by, 8 + 6 * (1 - q), '#FFB03A', 0.8 * (1 - q));
        else { c.fillStyle = sub === 'poison' ? '#B8FF6A' : '#C8A070'; c.strokeStyle = sub === 'poison' ? '#3A7A10' : '#4A3418'; c.lineWidth = 1.5; c.beginPath(); c.arc(bx, by, 2 + 5 * q, 0, TAU); c.fill(); c.stroke(); } } }
    c.restore();
    c.save(); c.globalAlpha = fade; c.globalCompositeOperation = 'lighter'; c.strokeStyle = F[0]; c.lineWidth = 2.5; c.setLineDash([10, 6]); c.lineDashOffset = -now / 40; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.stroke(); c.restore();
  };
  Fx.bCage = (c, x, y, r, on, k, now) => {   // 고리 감옥: 빛 기둥 창살이 둘러섬
    c.save(); c.globalCompositeOperation = 'lighter'; const n = 16, h = on ? 70 : 70 * k;
    c.globalAlpha = on ? 0.85 : 0.35 + 0.3 * k; c.strokeStyle = '#B07AFF'; c.lineWidth = on ? 6 : 3; c.beginPath(); c.ellipse(x, y, r, r * 0.62, 0, 0, TAU); c.stroke();
    for (let i = 0; i < n; i++) { const a = i / n * TAU + now / 2000, bx = x + Math.cos(a) * r, by = y + Math.sin(a) * r * 0.62, g = c.createLinearGradient(bx, by - h, bx, by);
      g.addColorStop(0, 'rgba(176,122,255,0)'); g.addColorStop(1, on ? 'rgba(220,190,255,.95)' : 'rgba(176,122,255,.6)'); c.strokeStyle = g; c.lineWidth = on ? 5 : 3; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, by - h); c.stroke();
      if (on) Fx.drawGlow(c, bx, by, 9, '#E8D8FF', 0.6); }
    c.restore();
  };
  Fx.bSpin = (c, x, y, r, now, el) => {   // 회전 칼날: 바람 칼날 그림 셋이 돌며 잔상
    const im = img('windblade'), P = pal(el || 'wind');
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const a0 = now / 140 + i * TAU / 3;
      for (let j = 3; j >= 0; j--) { const a = a0 - j * 0.16, bx = x + Math.cos(a) * r, by = y - 20 + Math.sin(a) * r * 0.62;
        if (im) sprite(c, im, bx, by, 70 - j * 8, Hh(im, 70 - j * 8), { ang: a + Math.PI / 2, a: j ? 0.25 / j : 1, lit: true });
        else { c.globalAlpha = j ? 0.2 : 0.9; c.strokeStyle = '#FFFFFF'; c.lineWidth = 4; c.beginPath(); c.arc(bx, by, 8, 0, TAU); c.stroke(); } } }
    c.globalAlpha = 0.25; c.strokeStyle = P[2]; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y - 20, r, r * 0.62, 0, 0, TAU); c.stroke();
    c.restore();
  };
  Fx.bRealm = (c, x, y, r, k, now) => {   // 결투장: 바깥은 어둠 · 경계에 보라 불꽃 기둥
    c.save(); c.globalAlpha = 0.6 * k; c.fillStyle = '#140A24'; c.beginPath(); c.rect(x - 3000, y - 3000, 6000, 6000); c.arc(x, y, r, 0, TAU, true); c.fill('evenodd');
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = k; c.strokeStyle = '#B07AFF'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    const n = 24; for (let i = 0; i < n; i++) { const a = i / n * TAU + now / 3000, fx = x + Math.cos(a) * r, fy = y + Math.sin(a) * r, fl = 18 + 10 * Math.sin(now / 90 + i * 1.3);
      const g = c.createLinearGradient(fx, fy, fx, fy - fl * 2); g.addColorStop(0, 'rgba(200,150,255,.9)'); g.addColorStop(1, 'rgba(120,60,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(fx - 6, fy); c.quadraticCurveTo(fx, fy - fl * 2.4, fx + 6, fy); c.fill(); }
    c.restore();
  };
  Fx.bGaze = (c, x, y, now) => {   // 보면 굳기: 빛나는 큰 눈 + 퍼지는 빛살
    c.save(); c.globalCompositeOperation = 'lighter'; const p = 1 + 0.08 * Math.sin(now / 80);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + now / 900; c.globalAlpha = 0.35; c.strokeStyle = '#C8A8FF'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 18); c.lineTo(x + Math.cos(a) * 70 * p, y + Math.sin(a) * 42 * p); c.stroke(); }
    Fx.drawGlow(c, x, y, 50 * p, '#9A5AF0', 0.7); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = '#F5ECFF'; c.strokeStyle = '#3A1A6A'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 30 * p, y); c.quadraticCurveTo(x, y - 22 * p, x + 30 * p, y); c.quadraticCurveTo(x, y + 22 * p, x - 30 * p, y); c.fill(); c.stroke();
    c.fillStyle = '#7A3ED0'; c.beginPath(); c.arc(x, y, 11 * p, 0, TAU); c.fill(); c.fillStyle = '#14082A'; c.beginPath(); c.ellipse(x, y, 3.5, 9 * p, 0, 0, TAU); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x - 4, y - 4, 2.5, 0, TAU); c.fill();
    c.restore();
  };
  Fx.bOrbit = (c, x, y, now) => { const im = img('sunburst'); c.save(); if (im) sprite(c, im, x, y, 64, 64, { ang: now / 300, a: 0.85, lit: true }); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y, 26, '#FFE45C', 0.9); Fx.drawGlow(c, x, y, 10, '#FFFFFF', 1); c.restore(); };
  Fx.bMark = (c, x, y, left, now) => {   // 데스마크: 발밑 붉은 표식이 돌며 좁혀짐
    const q = clamp(left / 6, 0, 1); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6 + 0.3 * Math.sin(now / 100);
    const im = tint('circle', '#FF3D4A'); if (im) { c.save(); c.translate(x, y); c.scale(1, 0.6); sprite(c, im, 0, 0, 60 + 50 * q, 60 + 50 * q, { ang: -now / 400, a: 0.8, lit: true }); c.restore(); }
    else { c.strokeStyle = '#FF3D4A'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 40, 24, 0, 0, TAU); c.stroke(); } c.restore();
  };
})();
