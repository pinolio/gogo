/* =========================================================
 * skillcom RPG — 마을 사람들의 몸짓 (선생님 2027-01-01 「마을 npc좀 더 움직임 넣어줘」)
 *  걷지 않을 때도 살아 있게: 허리 · 목 · 무릎이 따로 움직이는 몸짓을 그림 한 장에서 만듦 (새 그림 파일 없음)
 *   pose  : 그림을 다리 · 허리 · 가슴 · 목 · 머리로 잘라 굽은 대로 다시 이어 그림
 *   act   : 지금 하는 일에 맞는 몸짓 (괭이질 · 캐기 · 낚시 · 만들기 · 장사 · 이야기 · 인사 · 두리번 · 기지개)
 *   still : 원래 있던 마을 사람 · 병사가 서 있을 때 (game.js drawArmy)
 *  옆모습은 걷는 그림 tk_ 의 첫 여덟 칸을 씀. townsfolk.js 보다 먼저 부를 것
 * ========================================================= */
(function () {
  'use strict';
  // 아이처럼 작은 사람의 몸 비율 (어른 1)
  const KID = { cn15: 0.8, cn16: 0.72, cn3: 0.74, cn4: 0.76, jp15: 0.72, jp16: 0.72, jp3: 0.8, jp4: 0.78, kr16: 0.78, kr3: 0.76, kr4: 0.78, kr15: 0.92, cn1: 0.9, jp1: 0.88, kr1: 0.84, kr22: 0.9, jp22: 0.9 };
  const kidOf = img => KID[String(img).replace(/^tf_/, '')] || 1;
  /* 어깨에 멘 연장을 지우고(cut, 칸 가운데에서 잰 x · 위에서 잰 y) 손(at)에 쥐여 움직이는 사람 · tip = 그림 속 낚싯대 끝 */
  const TOOL = {
    tf_kr2: { k: 'hoe', at: [24, 55], cut: [[-36, 32, -20, 33, -18, 38, -9, 42, -9, 47, -22, 42, -24, 57, -36, 57], [6, 42, 22, 48, 20, 56, 11, 54], [29, 50, 42, 55, 42, 69, 27, 62]] },
    tf_cn2: { k: 'rake', at: [28, 53], cut: [[-53, 20, -22, 22, -20, 30, -17, 35, -6, 38, -7, 42, -20, 37, -30, 36, -34, 46, -53, 46], [8, 40, 25, 46, 23, 55, 12, 52], [32, 48, 54, 54, 54, 69, 31, 60]] },
    tf_jp25: { k: 'rod', at: [27, 66], cut: [[-44, 15, -5, 36, -5, 44, -44, 25], [11, 46, 25, 58, 21, 68, 14, 58], [32, 62, 45, 74, 45, 86, 30, 73]] }
  };
  const TIP = { tf_kr7: [53, 104] };
  const CUT = new Map();
  function cutCell(im, sx, w, img, key) {
    let cv = CUT.get(key); if (cv) return cv; const h = im.naturalHeight || im.height; cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.drawImage(im, sx, 0, w, h, 0, 0, w, h); c.globalCompositeOperation = 'destination-out';
    TOOL[img].cut.forEach(q => { c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(w / 2 + q[i], q[i + 1]); c.fill(); }); if (CUT.size > 24) CUT.clear(); CUT.set(key, cv); return cv;
  }
  /* ---------- 몸 그리기: 발끝이 (0, 0), 오른쪽을 봄 ----------
   *  foot 그림에서 발바닥 줄 · u 몸 비율 · P { a 허리 굽힘, b 목, q 무릎 굽힘, r 옆으로 기울기, front 앞모습, hand [높이, x, 그리는 함수] } */
  const SEG = [[61, 68, 1], [68, 75, 1], [75, 82, 1], [82, 88, 1], [88, 106, 0], [106, 112, 2]];
  function pose(c, im, sx, w, foot, u, P) {
    const a = P.front ? 0 : P.a || 0, b = P.b || 0, q = P.q || 0, r = P.r || 0, hip = 61 * u, fa = P.front ? Math.max(0, P.a || 0) : 0, off = P.front ? 0 : -Math.sin(a) * 9 * u - q * 10 * u, H = foot;
    c.save(); c.transform(1, 0, -off / hip, 1 - q, 0, 0); c.drawImage(im, sx, foot - hip - 1, w, hip + 1 + ((im.naturalHeight || im.height) - foot), -w / 2, -hip - 1, w, hip + 1 + ((im.naturalHeight || im.height) - foot)); c.restore();
    c.save(); c.translate(off, -hip * (1 - q)); const flat = Math.abs(a) + Math.abs(b) + Math.abs(r) + fa < 0.012, ov = Math.min(6, 1 + (Math.abs(a) + Math.abs(b)) * 7) * u, k1 = 1 - fa * 0.42;
    const part = (lo, hi, k) => { const h = hi - lo, o = Math.min(ov, lo); c.drawImage(im, sx, foot - hi, w, h + o, -w / 2, -h * k, w, (h + o) * k); };
    if (flat) { part(hip, H, 1); if (P.hand) { c.translate(P.hand[1], hip - P.hand[0]); P.hand[2](c, 0); } } else {
      let ang = 0; for (const [l0, h0, t] of SEG) {
        const lo = l0 * u, hi = h0 * u, d = t === 1 ? (a + r) / 4 : t === 2 ? b : 0; if (d) { c.rotate(d); ang += d; } part(lo, hi, k1);
        if (P.hand && P.hand[0] >= lo && P.hand[0] < hi) { c.save(); c.translate(P.hand[1], -(P.hand[0] - lo)); P.hand[2](c, ang); c.restore(); } c.translate(0, -(hi - lo) * k1);
      } if (fa) c.translate(0, fa * 7 * u); part(112 * u, H, 1);
    } c.restore();
  }
  // 손에 쥔 연장 (손 자리가 (0, 0), g = 화면에서 본 각도)
  function tool(c, k, g) {
    c.rotate(g); c.lineCap = 'round'; const L = k === 'rod' ? 84 : 64, bar = (x0, x1, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x1, 0); c.stroke(); };
    if (k === 'rod') { bar(-16, 30, 4.2, '#3A2A1C'); bar(-16, 30, 2.6, '#9A7A48'); bar(30, L, 2.4, '#3A2A1C'); bar(30, L, 1.2, '#B08C55'); return; }
    bar(-20, L, 5, '#3A2618'); bar(-20, L, 3.2, '#8A5E38'); c.strokeStyle = '#B98A58'; c.lineWidth = 1; c.beginPath(); c.moveTo(-18, -1); c.lineTo(L - 2, -1); c.stroke(); c.fillStyle = '#33363E'; c.strokeStyle = '#1F2128'; c.lineWidth = 1.4;
    if (k === 'hoe') { c.beginPath(); c.moveTo(L - 5, -2); c.lineTo(L + 3, -3); c.lineTo(L + 5, 21); c.lineTo(L - 7, 22); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#B9C0CC'; c.lineWidth = 2; c.beginPath(); c.moveTo(L + 4, 21); c.lineTo(L - 6, 22); c.stroke(); } else { c.fillRect(L - 12, -2, 20, 4); c.lineWidth = 2; for (let i = -11; i <= 7; i += 6) { c.beginPath(); c.moveTo(L + i, 1); c.lineTo(L + i - 2, 15); c.stroke(); } }
  }

  /* ---------- 무엇을 하고 있는지에 따라 몸짓 정하기 ----------
   *  돌려주는 것: { v 보는 쪽 s·f·b, fr 옆모습 칸, a, b, q, r, hop 뛰어오름, fast 바로 따라감, tool 연장 각도 } */
  const wave = (t, f) => Math.sin(t * f), ease = x => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
  const IDLE = ['l', 'r', 'f', 'f', 'nod', 'l', 'r', 'tall', 'b', 'up'];   // 두리번 · 정면 · 끄덕 · 기지개 · 뒤돌아봄 · 하늘 보기
  function idle(n, t, still) {
    let I = n.idl; if (!I || t > I.e) { const k = IDLE[Math.floor(Math.random() * (still ? 8 : IDLE.length))]; I = n.idl = { k: I && I.k === k ? 'f' : k, s: t, e: t + (k === 'tall' || k === 'up' ? 2.6 : 1.8 + Math.random() * 3.4) }; if (I.k === 'l') n.face = -1; if (I.k === 'r') n.face = 1; }
    const e = t - I.s, z = wave(t, 1.9) * 0.012; switch (I.k) {
      case 'l': case 'r': return { v: 's', fr: 1, a: 0.02 + z, b: wave(t, 0.9) * 0.1 };
      case 'nod': return { v: 'f', a: Math.max(0, wave(e, 5)) * 0.12, r: z };
      case 'tall': { const s = ease(e / 0.9) * ease((2.6 - e) / 0.6); return { v: 's', fr: 1, a: -0.24 * s, b: -0.22 * s }; }
      case 'up': { const s = ease(e / 0.5) * ease((2.6 - e) / 0.5); return { v: 's', fr: 1, a: -0.06 * s, b: -0.34 * s }; }
      case 'b': return { v: 'b', r: wave(t, 1.6) * 0.03 };
      default: return { v: 'f', a: 0, r: wave(t, 1.5) * 0.035 };
    }
  }
  const bow = (e, d) => ease(e / 0.35) * ease((d - e) / 0.4);   // 허리 숙여 인사
  function work(n, t) {
    const T0 = TOOL[n.p.img]; switch (n.work) {
      case 'hoe': {
        const rest = (t % 17) > 14.2; if (rest) return { v: 's', fr: 0, a: -0.05, b: -0.12 + wave(t, 2.2) * 0.08, tool: 0.95 };   // 가끔 허리를 펴고 쉼
        if (T0) { const p = (t % 1.5) / 1.5, s = p < 0.5 ? ease(p / 0.5) : 1 - ease((p - 0.5) / 0.14); return { v: 's', fr: 0, a: 0.66 - 0.6 * s, b: -0.1, q: 0.07 * (1 - s), tool: 0.98 - 2.75 * s, fast: 1, hit: p > 0.64 && p < 0.9 ? (p - 0.64) / 0.26 : 0 }; }
        const p = (t % 1.1) / 1.1; return { v: 's', fr: 0, a: 0.8 + 0.16 * wave(p, 6.283), b: -0.25, q: 0.3 + 0.03 * wave(p, 6.283), hit: p > 0.5 ? (p - 0.5) * 2 : 0 };
      }
      case 'pick': { const p = t % 5.2, up = ease((p - 3.6) / 0.5) * ease((5.2 - p) / 0.4); return { v: 's', fr: 0, a: (0.86 + wave(t, 5.5) * 0.09) * (1 - up) + 0.02 * up, b: -0.2 * (1 - up) + 0.3 * up, q: 0.32 * (1 - up) }; }
      case 'fish': { if (!T0 && !TIP[n.p.img]) { const k = (t % 2.6) / 2.6, d = k < 0.6 ? ease(k / 0.6) : 1 - ease((k - 0.6) / 0.25); return { v: 's', fr: 0, a: 0.7 - 0.62 * d, b: -0.1, q: 0.18 * (1 - d) }; }   /* 그물을 당겨 올림 */ const p = n.pop ? n.pop.t : 9, yank = p < 1.1 ? ease(p / 0.15) * ease((1.1 - p) / 0.5) : 0; return { v: 's', fr: 0, a: 0.05 + wave(t, 1.1) * 0.025 - 0.34 * yank, b: 0.06 + wave(t, 0.7) * 0.06, tool: -0.35 - 0.7 * yank + wave(t, 1.1) * 0.03, yank }; }
      case 'make': case 'mend': { const p = (t % 0.95) / 0.95, rest = (t % 13) > 11; return rest ? { v: 's', fr: 1, a: -0.04, b: 0.14 } : { v: 's', fr: 1, a: 0.3 + 0.14 * (p < 0.3 ? ease(p / 0.3) : 1 - ease((p - 0.3) / 0.7)), b: 0.16, q: 0.1 }; }
      case 'wash': { const p = (t % 0.8) / 0.8; return { v: 's', fr: 0, a: 0.78 + 0.16 * wave(p, 6.283), b: -0.05, q: 0.34 }; }
      case 'play': { const s = Math.floor(t / 2.4) % 4, v = ['f', 's', 'b', 's'][s]; if (v === 's') n.face = s === 1 ? 1 : -1; return { v, fr: 1, r: v === 's' ? 0 : wave(t, 6.5) * 0.09, a: v === 's' ? wave(t, 6.5) * 0.1 : 0, b: v === 's' ? wave(t, 6.5) * 0.12 : 0, hop: Math.abs(wave(t, 6.5)) * 5, fast: 1 }; }   // 풍물: 돌며 덩실덩실
      case 'read': { const s = Math.floor(t / 4) % 3; if (s) n.face = s === 1 ? 1 : -1; return { v: s ? 's' : 'f', fr: 1, a: s ? 0.06 + wave(t, 2.1) * 0.06 : 0, b: s ? 0.16 : 0, r: s ? 0 : wave(t, 2.1) * 0.05 }; }
      case 'drop': { const k = bow(t - n.at0, 2.6); return { v: 's', fr: 1, a: 0.75 * k, b: 0.05, q: 0.22 * k }; }
      case 'sell': {   // 손님이 없을 때: 이쪽저쪽을 보며 부름, 물건 만지기
        const s = Math.floor(t / 2.7) % 5; if (s === 1) n.face = 1; if (s === 3) n.face = -1; const call = n.say && n.sayT > 0; return s === 2 ? { v: 'f', a: 0.5 + wave(t, 5) * 0.08 } : s === 1 || s === 3 ? { v: 's', fr: 1, a: call ? -0.06 : 0.1, b: call ? -0.16 + wave(t, 9) * 0.05 : 0.04 } : { v: 'f', a: 0, r: wave(t, 2.6) * 0.05, hop: call ? Math.abs(wave(t, 7)) * 2.5 : 0 };
      }
    } return null;
  }
  function act(n, now, chat) {
    const t = now / 1000 + n.ph * 3.1; if (n.g) { const e = n.g.e, d = n.g.d; n.face = n.g.f; return n.g.k === 'hop' ? { v: 'f', hop: Math.abs(Math.sin(e * 8)) * 9, r: wave(e, 8) * 0.07, fast: 1 } : { v: 's', fr: 1, a: 0.52 * bow(e, d), b: 0.22 * bow(e, d) }; }
    if (chat && (chat.a === n || chat.b === n)) { const me = (chat.n ? chat.b : chat.a) === n, v = chat.up === n ? 'b' : chat.up ? 'f' : 's'; return me ? { v, fr: 1, a: 0.07 + wave(t, 4.2) * 0.06, b: wave(t, 6.1) * 0.1, r: v === 's' ? 0 : wave(t, 4.2) * 0.05 } : { v, fr: 1, a: 0.02, b: 0.05 + Math.max(0, wave(t, 3.1)) * 0.16, r: v === 's' ? 0 : wave(t, 1.7) * 0.03 }; }   // 말하는 쪽은 몸짓, 듣는 쪽은 끄덕임
    if (n.st === 'do') {
      if (n.work === 'buy') { const s = Math.floor(t / 1.9) % 3, v = n.up ? 'b' : 's'; return { v, fr: 1, a: v === 's' ? (s === 1 ? 0.42 : 0.08 + wave(t, 2.4) * 0.03) : 0, b: s === 2 ? wave(t, 5) * 0.1 : 0.05, r: v === 'b' ? wave(t, 1.8) * 0.045 : 0 }; }
      if (n.cust && n.cust.st === 'do' && n.cust.work === 'buy') { const o = n.cust; if (!o.up) n.face = o.x < n.x ? -1 : 1; return { v: o.up ? 'f' : 's', fr: 1, a: 0.1 + Math.max(0, wave(t, 2.8)) * 0.2, b: 0.05, r: 0 }; }
      const w = n.p && work(n, t); if (w) return w; if (n.p && !n.p.job) { const p = t % 3.4; if (p < 1.1) return { v: 'f', hop: Math.abs(Math.sin(p / 1.1 * Math.PI * 2)) * 8, r: wave(p, 8) * 0.06, fast: 1 }; }   // 아이는 자꾸 깡충거림
    }
    return idle(n, t, !n.p);
  }
  // 몸짓이 갑자기 튀지 않게 이어 줌
  function glide(n, A, now) {
    const P = n.P || (n.P = { a: 0, b: 0, q: 0, r: 0, hop: 0, at: now, v: '' }), dt = Math.min(0.1, Math.max(0, now - P.at) / 1000); P.at = now; if (P.v !== A.v) { P.v = A.v; P.a *= 0.4; P.b = 0; P.r = 0; } const k = A.fast ? 1 - Math.exp(-dt * 26) : 1 - Math.exp(-dt * 9);
    for (const j of ['a', 'b', 'q', 'r', 'hop']) P[j] += ((A[j] || 0) - P[j]) * k; if (A.tool != null) P.tool = P.tool == null ? A.tool : P.tool + (A.tool - P.tool) * k; P.front = A.v !== 's'; return P;
  }
  /* 옆모습 · 뒷모습은 걷는 그림에서, 앞모습은 원래 그림에서. side(dir) = [그림, 첫 칸, 칸 폭], front = { cv, k 그림 한 점의 크기 } · z = 걷는 그림 한 점의 크기 */
  function figure(c, n, img, x, y, z, side, front, A, now, key) {
    const P = glide(n, A, now), u = kidOf(img); let R = null; const sd = A.v === 'f' ? null : side(A.v === 'b' ? 'u' : 's'); c.save(); c.translate(x, y - P.hop); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'medium';
    if (sd) {
      const [im, at, w] = sd, cell = A.v === 'b' ? 9 : A.fr || 0, TL = A.v === 's' && A.tool != null && TOOL[img]; c.scale(A.v === 's' && n.face < 0 ? -z : z, z); P.hand = null;
      if (TL) { const cv = cutCell(im, (cell - at) * w, w, img, key + cell); P.hand = [150 - TL.at[1], TL.at[0], (q, g) => { tool(q, TL.k, P.tool - g); if (TL.k === 'rod') { const m = q.getTransform().transformPoint(new DOMPoint(84, 0)); R = m; } }]; pose(c, cv, 0, w, 150, u, P); } else { if (TIP[img] && n.work === 'fish') P.hand = [TIP[img][1], TIP[img][0], q => { R = q.getTransform().transformPoint(new DOMPoint(0, 0)); }]; pose(c, im, (cell - at) * w, w, 150, u, P); }
    } else if (front) { P.front = true; P.hand = null; c.scale(n.face < 0 ? -front.k : front.k, front.k); const h = front.cv.height; pose(c, front.cv, 0, front.cv.width, h, u * front.u, P); }
    c.restore(); if (R) { const p = c.getTransform().inverse().transformPoint(R); R = [p.x, p.y]; } return R;
  }
  // 낚싯줄과 찌
  function line(c, n, tip, now, yank) {
    const w = n.wet || [n.x + n.face * 46, n.y + 2], bx = w[0], by = w[1] + Math.sin(now / 420 + n.ph) * 1.5, y1 = by - yank * 26; c.save(); c.strokeStyle = 'rgba(240,246,255,.8)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(tip[0], tip[1]); c.quadraticCurveTo((tip[0] + bx) / 2, Math.max(tip[1], y1) - 4 + (1 - yank) * 8, bx, y1); c.stroke();
    const p = (now / 1500 + n.ph) % 1; c.strokeStyle = `rgba(255,255,255,${0.5 * (1 - p)})`; c.beginPath(); c.ellipse(bx, by + 1, 3 + p * 9, 1.5 + p * 3.5, 0, 0, 7); c.stroke(); c.fillStyle = '#F4F0E0'; c.beginPath(); c.arc(bx, y1, 2.2, 0, 7); c.fill(); c.fillStyle = '#E2452F'; c.beginPath(); c.arc(bx, y1 - 1, 2.2, Math.PI, 0); c.fill(); c.restore();
  }
  // 원래 있던 마을 사람: 다가가면 한 번 인사하고, 평소에는 두리번거리고 기지개를 켬. 못 그리면 false
  function still(c, n, im, z, h, now, px) {
    const s = now / 1000, near = px < 92; if (near && !n.hi) { n.hi = s; n.g = { k: 'bow', s, e: 0, d: 1.5, f: n.face }; } else if (!near && px > 170) n.hi = 0; if (n.g && (n.g.e = s - n.g.s) > n.g.d) n.g = null; if (!n.cv) return false;
    const A = near && !n.g ? { v: 'f', a: 0, r: Math.sin(s * 1.6 + n.ph) * 0.03 } : act(n, now), ok = im && im.naturalWidth; if (!ok && !n.g) return false; if (!ok) A.v = 'f';
    figure(c, n, n.def.img, n.x, n.y + 3, z, d => (ok ? [im, 0, im.naturalWidth / 24] : null), { cv: n.cv, k: h / n.cv.height, u: n.cv.height / 136 }, A, now, n.def.img); return true;
  }
  window.GoRPGFolkAct = { pose, act, figure, line, still, TOOL, TIP, kidOf };
})();
