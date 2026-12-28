/*
 * gogo?gogo! — 스포츠 게임 공통 도구 (GoSport)
 *  - keys(map)        : 키보드 입력 (채팅 입력 중에는 무시)
 *  - pad(canvas, W, H, buttons) : 휴대폰용 화면 버튼 (여러 손가락 동시 입력)
 *  - drawFighter(...) : 플레이어 아바타(새 몸 그림 옆모습)를 자세별로 (서기·걷기·주먹·발차기·막기·점프·스파이크) — v120 예전 도트 자세 그림은 뺐음
 *  - image(src)       : 그림 불러오기 (다 불러오면 다시 그리도록 알림)
 */
(function () {
  'use strict';
  const AV = window.GoAvatar;
  const OUT = '#1D2340';

  /* ---------- 그림 불러오기 ---------- */
  const imgs = {}, waiters = [];
  function image(src) {
    if (imgs[src]) return imgs[src];
    const im = new Image(); im.decoding = 'async'; im.src = src; imgs[src] = im;
    im.onload = () => waiters.slice().forEach(fn => { try { fn(); } catch (e) { /* noop */ } });
    return im;
  }
  const ready = im => im && im.complete && im.naturalWidth > 0;
  const onImages = fn => { waiters.push(fn); return () => { const i = waiters.indexOf(fn); if (i >= 0) waiters.splice(i, 1); }; };

  /* ---------- 키보드 ---------- */
  // map: { 'KeyA': 'p0.left', ... } → down['p0.left'] = true, press 콜백(처음 눌렀을 때)
  function keys(map, onPress) {
    const down = {};
    const typing = e => { const t = (e.target && e.target.tagName || '').toLowerCase(); return t === 'input' || t === 'textarea' || (e.target && e.target.isContentEditable); };
    const kd = e => {
      if (typing(e)) return;
      const a = map[e.code]; if (!a) return;
      e.preventDefault();
      if (!down[a]) { down[a] = true; onPress && onPress(a); }
    };
    const ku = e => { const a = map[e.code]; if (a) down[a] = false; };
    const blur = () => Object.keys(down).forEach(k => { down[k] = false; });
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
    return { down, off() { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); } };
  }

  /* ---------- 휴대폰 화면 버튼 ---------- */
  const touchDevice = () => (window.matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
  // buttons: [{ id, label, x, y, r }] (게임 좌표). input.down[id] 에 반영, onPress(id)
  function pad(canvas, W, H, buttons, input, onPress) {
    const active = new Map();   // pointerId → id
    const pos = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height]; };
    const hit = (x, y) => { for (const bt of buttons) { if ((x - bt.x) ** 2 + (y - bt.y) ** 2 <= (bt.r + 6) ** 2) return bt.id; } return null; };
    const refresh = () => { buttons.forEach(bt => { input.down[bt.id] = false; }); active.forEach(id => { if (id) input.down[id] = true; }); };
    const dn = e => { const [x, y] = pos(e), id = hit(x, y); if (!id) return; e.preventDefault(); active.set(e.pointerId, id); refresh(); onPress && onPress(id); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* noop */ } };
    const mv = e => { if (!active.has(e.pointerId)) return; const [x, y] = pos(e), id = hit(x, y); if (id !== active.get(e.pointerId)) { active.set(e.pointerId, id); refresh(); if (id) onPress && onPress(id); } };
    const up = e => { if (!active.has(e.pointerId)) return; active.delete(e.pointerId); refresh(); };
    canvas.addEventListener('pointerdown', dn); canvas.addEventListener('pointermove', mv);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => canvas.addEventListener(ev, up));
    canvas.style.touchAction = 'none';
    return {
      buttons,
      draw(ctx) {
        ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        buttons.forEach(bt => {
          const on = input.down[bt.id];
          ctx.globalAlpha = on ? 0.85 : 0.5;
          ctx.fillStyle = on ? '#FFD23F' : '#1A1F3D'; ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.9; ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
          ctx.fillStyle = on ? '#1A1F3D' : '#FFFFFF'; ctx.font = `700 ${bt.font || 18}px Galmuri11, Pretendard, sans-serif`;
          ctx.fillText(bt.label, bt.x, bt.y + 1);
        });
        ctx.restore();
      },
      off() { canvas.removeEventListener('pointerdown', dn); canvas.removeEventListener('pointermove', mv); ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => canvas.removeEventListener(ev, up)); }
    };
  }

  /* ---------- 아바타 자세 그림 (v120: 새 몸 그림만) ---------- SPRITE = 그림 칸 크기 (게임들이 위치 계산에 씀) */
  const EXTRA = 6, SW = AV.size.w + EXTRA, SH = AV.size.h;
  // (x: 발 가운데, y: 발바닥) 기준으로 그림. face: 1 오른쪽, -1 왼쪽
  // v105 walk = 걸음 위상(라디안)을 주면 서 있는 그림을 조각내어 부드럽게 걷기 (AV.rig, RPG 순찰병과 같은 방식) · arms 'left' = 오른손에 라켓
  // v114 새 몸 그림(옆모습)이 있으면 그것으로: 걷기 = AV.rigSide, 주먹·발차기 등은 몸을 기울여 표현, 맞으면 하얗게
  let emptyCv = null; const flashCv = new Map();
  const BODY_TILT = { punch: [0.13, 1.2], kick: [-0.16, -0.6], guard: [-0.08, -0.4], spike: [-0.1, 0], jump: [0, 0], hit: [-0.1, -0.5] };
  /* v120 선생님 11/12 "도트 아바타 말고 부드러운 아바타로": 새 몸 그림(옆모습)에 주먹·발차기·막기·점프·스파이크 팔다리를 그려 줌
   *  각도: 0 = 아래, 90 = 앞, 180 = 위 (칸 단위, 오른쪽을 보는 그림 기준) */
  const LIMB_OUT = '#2A2438';
  const rgbS = c => Array.isArray(c) ? 'rgb(' + c.map(v => Math.round(v)).join(',') + ')' : c;
  function limbColors(av) {
    const n = AV.bodyNorm ? AV.bodyNorm(av) : AV.normalize(av), C = AV.CLOTH || {};
    const skin = (AV.byId[n.skin] && AV.byId[n.skin].color) || '#F2C6A0';
    const top = C[n.top] ? rgbS(C[n.top].c) : '#F3F6FF', bot = C[n.bottom] ? rgbS(C[n.bottom].c) : '#2F5A96';
    return { skin, top, bot, f: n.g === 'f' };
  }
  // 둥근 막대 (테두리 + 속) — a(시작 칸) → b(끝 칸), wd = 굵기(칸)
  function rod(ctx, k, a, b, wd, col) {
    ctx.lineCap = 'round';
    const ln = (w, c, o) => { ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo((a[0] + (o ? o[0] : 0)) * k, (a[1] + (o ? o[1] : 0)) * k); ctx.lineTo((b[0] + (o ? o[0] : 0)) * k, (b[1] + (o ? o[1] : 0)) * k); ctx.stroke(); };
    ln(wd + 0.55, LIMB_OUT); ln(wd, col);
    // 명암: 아래쪽은 조금 어둡게, 위쪽은 밝게 (몸 그림처럼 부드럽게)
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, sgn = ny > 0 ? 1 : -1;
    ctx.globalAlpha = 0.22; ln(wd * 0.35, '#000', [nx * sgn * wd * 0.3, ny * sgn * wd * 0.3]);
    ctx.globalAlpha = 0.35; ln(wd * 0.3, '#fff', [-nx * sgn * wd * 0.28, -ny * sgn * wd * 0.28]); ctx.globalAlpha = 1;
  }
  const pt = (o, ang, len) => [o[0] + Math.sin(ang * Math.PI / 180) * len, o[1] + Math.cos(ang * Math.PI / 180) * len];
  // 팔: 어깨 → 팔꿈치(a1) → 손(a2)
  function arm(ctx, k, co, a1, a2, hand) {
    const sh = [7.5, 14.1];
    let el = pt(sh, a1, 2.9), hd = hand || pt(el, a2, 2.7);
    if (hand) el = [(sh[0] + hand[0]) / 2, (sh[1] + hand[1]) / 2 + 0.6];   // 손 자리가 정해지면 팔꿈치는 가운데쯤 (살짝 아래로 굽힘)
    rod(ctx, k, el, hd, 1.9, co.skin);
    rod(ctx, k, sh, pt(sh, Math.atan2(el[0] - sh[0], el[1] - sh[1]) * 180 / Math.PI, Math.min(2.2, Math.hypot(el[0] - sh[0], el[1] - sh[1]))), 2.5, co.top);   // 소매
    ctx.fillStyle = LIMB_OUT; ctx.beginPath(); ctx.arc(hd[0] * k, hd[1] * k, 1.35 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = co.skin; ctx.beginPath(); ctx.arc(hd[0] * k, hd[1] * k, 1.05 * k, 0, Math.PI * 2); ctx.fill();
  }
  function leg(ctx, k, co, a1) {
    const hp = [8.4, 20.4], kn = pt(hp, a1, 3.3), ft = pt(kn, a1 + 8, 3.3);
    if (co.f) { rod(ctx, k, kn, ft, 2.1, co.skin); rod(ctx, k, hp, pt(hp, a1, 1.8), 3.2, co.bot); } else { rod(ctx, k, kn, ft, 2.7, co.bot); rod(ctx, k, hp, kn, 3.0, co.bot); }
    ctx.save(); ctx.translate(ft[0] * k, ft[1] * k); ctx.rotate((90 - a1) * Math.PI / 180);
    ctx.fillStyle = LIMB_OUT; ctx.beginPath(); ctx.ellipse(1.1 * k, 0, 2.3 * k, 1.5 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3A3A48'; ctx.beginPath(); ctx.ellipse(1.1 * k, 0, 1.9 * k, 1.1 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F3F6FF'; ctx.fillRect(-0.6 * k, 0.5 * k, 3.4 * k, 0.5 * k); ctx.restore();
  }
  const LIMBS = {
    punch: (ctx, k, co) => arm(ctx, k, co, 92, 92),
    kick: (ctx, k, co) => leg(ctx, k, co, 82),
    guard: (ctx, k, co) => arm(ctx, k, co, 50, 175),
    jump: (ctx, k, co) => arm(ctx, k, co, 200, 190),
    spike: (ctx, k, co) => arm(ctx, k, co, 188, 178)
  };
  function bodyFighter(ctx, av, pose, x, y, scale, face, alpha, walk, hand) {
    if (AV.fighter) { AV.fighter(ctx, av, pose, x, y, scale, face, alpha, walk, hand); return true; }   // 새 아바타: 관절 동작
    if (!AV.useBody || !AV.useBody(av) || !AV.bodyCanvas) return false;
    let bc = AV.bodyCanvas(av, 's'); if (!bc) return false;
    if (pose === 'hit') {
      let f = flashCv.get(bc);
      if (!f) { f = document.createElement('canvas'); f.width = bc.width; f.height = bc.height; const fx = f.getContext('2d'); fx.drawImage(bc, 0, 0); fx.globalCompositeOperation = 'source-atop'; fx.fillStyle = 'rgba(255,255,255,.65)'; fx.fillRect(0, 0, f.width, f.height); flashCv.set(bc, f); }
      bc = f;
    }
    const w = AV.size.w * scale, h = AV.size.h * scale, t = hand ? [0, 0] : BODY_TILT[pose] || [0, 0];
    ctx.save(); if (alpha != null) ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y)); if (face < 0) ctx.scale(-1, 1);
    if (walk != null && (pose === 'idle' || pose === 'walk1' || pose === 'walk2') && AV.rigSide) {
      if (!emptyCv) { emptyCv = document.createElement('canvas'); emptyCv.width = bc.width; emptyCv.height = bc.height; }
      ctx.imageSmoothingEnabled = true; AV.rigSide(ctx, bc, emptyCv, Math.round(-w / 2), -h, w, h, walk, true, {});
    } else {
      ctx.translate(t[1] * scale, 0); ctx.rotate(t[0]);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bc, Math.round(-w / 2), -h, w, h);
    }
    const lf = walk != null && (pose === 'idle' || pose === 'walk1' || pose === 'walk2') ? null : LIMBS[pose];
    if (lf || hand) {   // v120 동작 팔다리 (hand = 라켓 쥔 손 자리[칸] → 그 자리까지 팔을 뻗음)
      ctx.save(); ctx.translate(-w / 2, -h);
      const co = limbColors(av);
      if (hand) { const sh = [7.5, 14.1], d = Math.hypot(hand[0] - sh[0], hand[1] - sh[1]); if (d > 2.6) arm(ctx, scale, co, 0, 0, hand); }
      else lf(ctx, scale, co);
      if (pose === 'hit') { /* noop */ }
      ctx.restore();
    }
    ctx.restore(); return true;
  }
  function drawFighter(ctx, av, pose, x, y, scale, face, alpha, walk, arms, hand) {
    if (bodyFighter(ctx, av, pose, x, y, scale, face, alpha, walk, hand)) return;
    // v120 새 몸 그림을 받는 중이면 잠깐 안 그림 (예전 도트는 뺐음)
  }
  function shadow(ctx, x, y, w) { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, y, w / 2, w / 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }

  /* ---------- 글자 (도트 글꼴 + 그림자) ---------- */
  function text(ctx, s, x, y, size, color, align, weight) {
    ctx.save(); ctx.font = `${weight || 700} ${size}px Galmuri11, Pretendard, sans-serif`; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10,12,30,.75)'; ctx.fillText(s, x + Math.max(1, size / 14), y + Math.max(1, size / 14));
    ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y); ctx.restore();
  }
  function bar(ctx, x, y, w, h, ratio, color, back) {
    ctx.fillStyle = '#0B0E22'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = back || '#3A3F66'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, Math.min(1, ratio)) * w, h);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y, Math.max(0, Math.min(1, ratio)) * w, Math.max(2, h / 4));
  }

  // 상대(컴퓨터) 아바타: 이름으로 늘 같은 모습
  const cpuAvatar = seed => AV.random('cpu-' + seed);
  const myAvatar = () => (window.GameHub && window.GameHub.user ? window.GameHub.user.avatar : AV.normalize({}));
  const myName = () => (window.GameHub && window.GameHub.user ? window.GameHub.user.nickname : '나');

  /* ---------- 1:1 · 2:2 자리와 온라인 ----------
   * 자리(slot): 1:1 = [0 왼쪽, 1 오른쪽] / 2:2 = [0·1 왼쪽 팀, 2·3 오른쪽 팀]
   * 온라인은 들어온 순서대로 팀이 번갈아 가도록 자리를 정함 */
  const slotOrder = n => (n === 4 ? [0, 2, 1, 3] : [0, 1]);
  const teamOf = (slot, n) => (n === 4 ? (slot < 2 ? 0 : 1) : slot);
  // 온라인 방장이 보내는 화면 상태를 부드럽게 (지난 상태 → 이번 상태 사이를 이어 그림)
  function smoother(every) {
    let prev = null, cur = null, at = 0;
    return {
      push(st) { prev = cur || st; cur = st; at = performance.now(); },
      get ready() { return !!cur; },
      get cur() { return cur; },
      // 숫자 하나를 이어 그림 (a: 지난 값, b: 이번 값)
      mix(a, b) { const k = Math.min(1, (performance.now() - at) / every); return a + (b - a) * k; },
      get prev() { return prev; }
    };
  }

  /* v520 끊기지 않게 이어 그리기: 받은 상태를 몇 개 모아 두고, 보낸 시각(ms)에 맞춰 조금 늦게 그림
   * 늦게 오는 신호가 있으면 저절로 더 기다리고(최대 260ms), 다음 신호가 없으면 0.2초까지는 가던 빠르기로 계속 움직임
   * at(now) → { a, b, k, ex } : a·b 사이의 k(0~1), 또는 마지막 상태 b 에서 ex 초만큼 더 감 */
  function flow(every) {
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), L = []; let off = null, late = 0, delay = every + 15, view = -1e9;
    return {
      push(st, sent, now) { const q = now - sent; if (off == null || Math.abs(q - off) > 3000) { off = q; L.length = 0; view = -1e9; } off = q < off ? q : off + Math.min(2, (q - off) * 0.02); late = Math.max(q - off, late * 0.97); if (L.length && sent <= L[L.length - 1].t) return false; L.push({ t: sent, st }); if (L.length > 8) L.shift(); return true; },
      at(now) {
        if (!L.length) return null; const want = Math.min(260, every + 15 + late * 0.8); delay += clamp(want - delay, -0.6, 3); const t = view = Math.max(view, now - off - delay); while (L.length > 2 && L[1].t <= t) L.shift();
        const a = L[0], b = L[1]; if (!b) return { a: a.st, b: a.st, k: 1, ex: clamp((t - a.t) / 1000, 0, 0.2) }; if (t <= b.t) return { a: a.st, b: b.st, k: clamp((t - a.t) / (b.t - a.t), 0, 1), ex: 0 }; return { a: a.st, b: b.st, k: 1, ex: Math.min(0.2, (t - b.t) / 1000) };
      }
    };
  }

  /* ---------- v446 3D 화면 붙이기 (아바타 배구·테니스가 같이 씀) ----------
   * o = { canvas, ctx, w, h, src: 3D 파일, v: 그 파일 번호('?v=508', 없으면 V3), name: 전역 이름, busy(): 랠리 중인가(도중에 화면이 바뀌지 않게) }
   * 못 받거나 못 그리는 기기에서는 use 가 false → 게임이 예전 2D 로 그림 · V 키 = 3D ↔ 예전 화면 · 느리면 저절로 가볍게 */
  const V3 = '?v=522', got = {};
  const inject = (src, v) => got[src] || (got[src] = new Promise(ok => { const c = document.createElement('script'); c.src = src + (v || V3); c.onload = ok; c.onerror = () => { delete got[src]; ok(); }; document.head.appendChild(c); }));
  function view3d(o) {
    const E = () => window.GoSport3D, M = () => window[o.name], qa = () => window.__GOGO_QA; let gone = false, done = false, note = null, A = [], T = 0, wait = 6;
    const v = { use: false };
    // o.keep(축구): 늘 입체 화면. 못 받았거나 꺼지면 다시 켜 보고, 되는 대로 바로 입체로 돌아감 (다른 게임은 예전처럼 느리면 평면)
    let next = 0, gap2 = 2000, bad = 0; const boot = () => inject('games/sports/sport3d.js').then(() => { if (E() && !gone) { E().keep = !!o.keep; if (o.keep) E().wake(); } return inject(o.src, o.v); }).then(() => M() && !gone && M().load()).catch(() => {});
    boot().then(() => { done = true; if (!gone && M() && M().ready()) M().reset(); });
    v.coming = () => { const g = E(); return !(g && (g.dead || g.state === 'fail')); };   // 입체 화면이 곧 나올 것인지
    v.lost = () => { const g = E(); return !!(o.keep && g && g.state === 'lost' && performance.now() - g.lostAt < 4000); };   // 다른 앱에 다녀온 뒤 다시 준비하는 짧은 동안
    const off = () => { try { return localStorage.getItem('gogogogo.sport3d') === 'off'; } catch (e) { return false; } };
    v.hold = dt => { if ((off() && !o.keep) || wait <= 0 || (done && !(v.use && M().loading()))) return false; wait -= dt; return true; };   // 첫 판은 3D 를 받을 때까지 잠깐(6초까지) 기다림
    v.mod = M;
    // 한 장: st = 게임 상태, hud(M) = 위에 그릴 글자. 못 그리면 false
    v.draw = (st, dt, hud) => {
      const m = M(), ok = !!(m && m.ready()); if (!o.busy() || !ok || o.keep) v.use = ok; const c = o.canvas; let d3 = false;
      if (o.keep) { const g = E(), now = performance.now(); if (ok) { if (!bad) gap2 = 2000; next = now + gap2; } else if (now > next && done && !(g && g.dead)) { next = now + gap2; gap2 = Math.min(20000, gap2 * 1.6); boot(); } if (!ok && !note) v.tip2 = g && (g.dead || /no webgl/.test(g.err || '')) ? '이 기기에서는 간단한 화면으로 보여 드려요' : '입체 경기장을 불러오고 있어요…'; else v.tip2 = ''; }
      if (v.use) try { const im = m.frame(st, dt, Math.min(c.width, c.clientWidth ? c.clientWidth * (window.devicePixelRatio || 1) : c.width) / o.w); if (im) { o.ctx.imageSmoothingEnabled = true; o.ctx.drawImage(im, 0, 0, o.w, o.h); d3 = true; bad = 0; } } catch (e) { if (o.keep && ++bad < 7) { if (bad === 4 && E().lv < 2) { E().lv = 2; E().dirty = 1; } try { M().reset(); } catch (x) { /* noop */ } return true; } if (E().bad3) E().dead = true; E().state = 'fail'; E().err = String(e && e.stack || e); console.warn('[3D]', E().err); v.use = false; }
      if (c.style.imageRendering !== (d3 ? 'auto' : '')) c.style.imageRendering = d3 ? 'auto' : ''; if (d3) hud(m); return d3;
    };
    v.tip = (dt, m) => { if (note) { note.t -= dt; m = m || note.m; if (note.t <= 0) note = null; } m = m || v.tip2; if (m) ui.tag(o.ctx, m, o.w / 2, o.h / 2 + 70, 18, { fill: 'rgba(18,26,66,.88)', color: '#FFE48A' }); };
    v.fps = gap => { const g = E(); if (!v.use || !o.busy() || (qa() && qa().soft3d) || gap > 500 || !document.hasFocus()) return; A.push(gap); T += gap; if (T > 2500 || (T > 900 && T / A.length > 70)) { const f = 1000 / A.sort((a, b) => a - b)[A.length >> 1]; if (f < [44, 38, 27][g.lv]) g.slower(); A = []; T = 0; } };
    const key = e => { if (o.keep || e.code !== 'KeyV' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(input|textarea|select)$/i.test(e.target && e.target.tagName || '')) return; const g = E(); if (!g || (g.state !== 'ok' && g.state !== 'slow')) return; const on = g.toggle(); v.use = !!(M() && M().ready()); A = []; T = 0; note = { m: on ? '3D 화면' : '예전 2D 화면', t: 1.6 }; };
    document.addEventListener('keydown', key); v.off = () => { gone = true; document.removeEventListener('keydown', key); if (M() && M().ready()) M().reset(); if (o.keep && E()) E().keep = false; }; return v;
  }
  /* ---------- 3D 화면 위의 글자·판 (둥근 판, 또렷한 글자) ---------- */
  const FT = 'Pretendard, system-ui, sans-serif', ui = {
    box(c, x, y, w, h, r, fill, line, lw) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = lw || 2; c.stroke(); } },
    grad(c, x, y, h, a, b) { const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, a); g.addColorStop(1, b); return g; },
    text(c, s, x, y, z, color, o) { o = o || {}; c.save(); c.font = (o.w || 800) + ' ' + z + 'px ' + FT; c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (o.max) while (s.length > 1 && c.measureText(s).width > o.max) s = s.slice(0, -1); if (o.line !== 0) { c.strokeStyle = o.stroke || '#141A4A'; c.lineWidth = o.line || Math.max(3, z * 0.2); c.strokeText(s, x, y); } c.fillStyle = color || '#FFFFFF'; c.fillText(s, x, y); c.restore(); },
    tag(c, s, x, y, z, o) { c.save(); c.font = (o.w || 800) + ' ' + z + 'px ' + FT; const w = c.measureText(s).width + z * 1.5, h = z * 1.75; ui.box(c, x - w / 2, y - h / 2, w, h, h / 2, o.fill, o.border, o.lw); c.restore(); ui.text(c, s, x, y + z * 0.06, z, o.color, { line: 0, w: o.w }); return w; },
    // 이름표 + 스킬 준비 막대
    name(c, s, x, y, z, side, k, color, me) { c.save(); c.font = '800 ' + z + 'px ' + FT; const w = Math.max(z * 4.6, c.measureText(s).width + z * 1.3), h = z * 1.62; ui.box(c, x - w / 2, y - h, w, h, h * 0.42, 'rgba(18,26,74,.8)', side ? '#6FC4FF' : '#FFD23F', me ? 2.4 : 1.4); c.restore(); ui.text(c, s, x, y - h / 2 + 0.6, z, side ? '#CFEAFF' : '#FFF0B8', { line: 0 }); if (k != null) { const bw = w - z * 0.7, bh = Math.max(4, z * 0.36), by = y + 3; ui.box(c, x - bw / 2 - 1.5, by - 1.5, bw + 3, bh + 3, (bh + 3) / 2, '#141A4A'); if (k > 0.03) ui.box(c, x - bw / 2, by, Math.max(bh, bw * Math.min(1, k)), bh, bh / 2, k >= 1 ? color : '#8FA6F0'); } }
  };

  window.GoSport = { view3d, ui, image, ready, onImages, keys, pad, touchDevice, drawFighter, shadow, text, bar, cpuAvatar, myAvatar, myName, slotOrder, teamOf, smoother, flow, SPRITE: { w: SW, h: SH } };
})();
