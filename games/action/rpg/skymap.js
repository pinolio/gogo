/* 하늘에서 본 지도 (선생님 12/24 23:19): M 키·작은 지도를 누르면 의주~부산 스테이지가 모두 이어진 모습 · 샛길은 가 본 칸만 나타남
 *  그림 = img/sky/r0~r8.webp (지역마다 한 장 · 칸 250×170) · img/sky/all.webp (모두 작게 · 칸 100×68) — 게임 지도를 그대로 찍어 만듦
 *  길이나 나무 놓는 법(world.js)·샛길(sidepath.js)이 바뀌면 다시 구워야 함: gogo-work 작업도구/하늘지도/bake.js
 *  한 장 안의 순서 = order(지역): 마을, 스테이지 10곳, 샛길이 보이는 스테이지('f5+1' = 5-1 이 보이는 5번), 샛길 칸 */
(function () {
  'use strict';
  const D = window.GoRPGData, SD = window.GoRPGSide, BY = {}; D.MAPS.forEach(m => { BY[m.id] = m; });
  const CW = 250, CH = 170, SW = 100, SH = 68, COL = 6, V_OFF = 5.5 / 34, V_H = 32 / 34;   // 마을은 세로가 32칸이고, 큰길이 사냥터 길과 만나게 5.5칸 내려 놓음
  // 놓이는 칸: 의주(0, 0)에서 나가는 쪽으로 한 칸씩
  const POS = {}, DIR = { r: [1, 0], l: [-1, 0], u: [0, -1], d: [0, 1] };
  { let m = BY.v1, x = 0, y = 0; while (m) { POS[m.id] = [x, y]; const d = DIR[(m.flow && m.flow.o) || 'r']; x += d[0]; y += d[1]; m = BY[m.next]; } }
  const MAIN = Object.keys(POS); Object.assign(POS, SD.CELL);
  const X = Object.values(POS).map(p => p[0]), Y = Object.values(POS).map(p => p[1]), X1 = Math.max(...X) + 1, Y0 = Math.min(...Y), Y1 = Math.max(...Y) + 1;
  const subs = m => { const n = (m.sides || []).length; return n === 2 ? ['1', '2', '12'] : n ? [String(m.sides[0].b)] : []; };
  const order = ri => { const L = ['v' + (ri + 1)], F = Array.from({ length: 10 }, (_, k) => BY['f' + (ri * 10 + k + 1)]); F.forEach(m => L.push(m.id)); F.forEach(m => subs(m).forEach(b => L.push(m.id + '+' + b))); D.MAPS.forEach(m => { if (m.sid && m.region === ri) L.push(m.id); }); return L; };
  const ORD = D.REGIONS.map((_, i) => order(i)), EXTRA = [].concat(...ORD).filter(k => !MAIN.includes(k)), AT = {}; ORD.forEach((L, r) => L.forEach((k, i) => { AT[k] = [r, i % COL, Math.floor(i / COL)]; }));
  const IM = {}; let onload = () => {};
  const img = n => { const o = IM[n] || (IM[n] = Object.assign(new Image(), { onload: () => onload(), src: `games/action/rpg/img/sky/${n}.webp?v=428` })); return o.complete && o.naturalWidth ? o : null; };
  const isV = id => id[0] === 'v';
  // 지금 보여 줄 칸: 큰길은 모두, 샛길은 가 본 칸만
  const cells = vis => MAIN.concat(Object.keys(SD.CELL).filter(id => vis.has(id))).map(id => { const m = BY[id], b = (m.sides || []).filter(q => vis.has(q.to)).map(q => q.b).sort().join(''); return { id, m, x: POS[id][0], y: POS[id][1] - Y0, key: b ? id + '+' + b : id }; });

  /* c 에 그리기: (x0, y0) = 왼쪽 위의 칸 자리, z = 한 칸 너비(px), W×H = 크기 */
  function paint(c, W, H, x0, y0, z, vis, o) {
    const zh = z * CH / CW, L = cells(vis).filter(q => !o.a && !o.b || q.x >= o.a && q.x <= o.b), has = new Set(L.map(q => q.x + ',' + q.y)), see = L.filter(q => (q.x + 1 - x0) * z > -20 && (q.x - x0) * z < W + 20 && (q.y + 1.2 - y0) * zh > -20 && (q.y - y0) * zh < H + 20), box = q => [(q.x - x0) * z, (q.y - y0 + (isV(q.id) ? V_OFF : 0)) * zh, z, zh * (isV(q.id) ? V_H : 1)];
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8FC4EC'); g.addColorStop(1, '#6FA9DD'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // 구름: 지도와 함께 조금 느리게 움직임
    const puff = (x, y, r, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(0.55, `rgba(255,255,255,${a * 0.6})`); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }, hs = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
    const i0 = Math.floor(x0 * 0.7) - 1, i1 = i0 + Math.ceil(W / z / 0.9) + 2; for (let i = i0; i <= i1; i++) for (let j = 0; j < 7; j++) { const s = i * 13 + j * 71, cx = (i + hs(s) - x0 * 0.7) * z * 0.9, cy = (j * 1.3 + hs(s + 5) - y0 * 0.7) * zh; for (let k = 0; k < 4; k++) puff(cx + (hs(s + k) - 0.5) * z * 0.7, cy + (hs(s + k + 9) - 0.5) * zh * 0.25, z * (0.16 + 0.16 * hs(s + k * 3)), 0.5); }
    // 땅 그림자 → 땅
    c.fillStyle = 'rgba(24,48,96,.32)'; see.forEach(q => { const b = box(q); c.fillRect(b[0] + z * 0.03, b[1] + zh * 0.09, b[2], b[3]); });
    c.imageSmoothingQuality = 'high'; const all = img('all'), big = z > SW * 0.75;
    see.forEach(q => { const b = box(q), t = AT[q.key], im = big && img('r' + t[0]), vh = isV(q.id) ? V_H : 1, e = 0.6;
      if (im) c.drawImage(im, t[1] * CW, t[2] * CH, CW, CH * vh, b[0], b[1], b[2] + e, b[3] + e);
      else if (all) { const i = EXTRA.indexOf(q.key); if (i < 0) c.drawImage(all, q.x * SW, q.y * SH, SW, SH * vh, b[0], b[1], b[2] + e, b[3] + e); else c.drawImage(all, (i % X1) * SW, (Y1 - Y0 + Math.floor(i / X1)) * SH, SW, SH, b[0], b[1], b[2] + e, b[3] + e); }
      else { c.fillStyle = '#5E8F4A'; c.fillRect(...b); } });
    // 땅 가장자리에 얇은 구름 (옆 칸이 없는 쪽만)
    if (!o.tiny) see.forEach(q => { const b = box(q), n = 6; [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy], k) => { if (has.has((q.x + dx) + ',' + (q.y + dy))) return; for (let i = 0; i <= n; i++) { const s = q.x * 31 + q.y * 57 + k * 13 + i, t = i / n; puff(b[0] + (dx ? (dx > 0 ? b[2] : 0) : t * b[2]), b[1] + (dy ? (dy > 0 ? b[3] : 0) : t * b[3]), z * (0.06 + 0.045 * hs(s)), 0.55); } }); });
    // 이름표
    if (o.tiny) return; const F = '"Jua", "Malgun Gothic", sans-serif', fs = o.small ? Math.max(10, z * 0.2) : Math.max(12, Math.min(16, z * 0.075)); c.textAlign = 'center'; c.textBaseline = 'middle';
    const tag = q => { const me = q.id === o.me, v = isV(q.id); if (o.small && !me && !v && z < 25) return; const been = vis.has(q.id), b = box(q), t = v ? q.m.name : o.small ? (q.m.sid || String(q.m.no)) : `${q.m.sid || q.m.no}${q.m.sid ? '' : '.'} ${q.m.name}`, tx = (me && !o.small ? '나 · ' : '') + t, sz = fs * (v ? 1.15 : q.m.sid && o.small ? 0.75 : 1), col = me ? ['#E8323F', '#FFFFFF', '#FFFFFF'] : v ? ['#FFD23F', '#1D2340', '#1D2340'] : q.m.boss ? ['#7A1626', '#FFB0A0', '#FFFFFF'] : q.m.sid ? ['#0E4D46', '#7CFFB2', '#D8FFE8'] : been ? ['#1D2340', '#FFD23F', '#FFF6C2'] : ['#2A4C8F', '#9CD4FF', '#FFFFFF'];
      c.font = `${sz}px ${F}`; const w = c.measureText(tx).width + sz * 0.9, h = sz * 1.5, x = b[0] + b[2] / 2, y = o.small ? b[1] + b[3] / 2 : b[1] + Math.max(h * 0.8, b[3] * 0.16); if (o.small && !me && !v) { c.lineJoin = 'round'; c.lineWidth = sz * 0.32; c.strokeStyle = '#1D2340'; c.strokeText(tx, x, y); c.fillStyle = q.m.boss ? '#FFB3A8' : q.m.sid ? '#A8FFD0' : '#FFFFFF'; c.fillText(tx, x, y); return; } c.fillStyle = col[0]; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h * 0.3); c.fill(); c.lineWidth = Math.max(1, sz * 0.12); c.strokeStyle = col[1]; c.stroke(); c.fillStyle = col[2]; c.fillText(tx, x, y + sz * 0.05); };
    see.filter(q => q.id !== o.me).forEach(tag); see.filter(q => q.id === o.me).forEach(q => { const b = box(q); c.lineWidth = o.small ? 2 : 3.5; c.strokeStyle = '#FF4D5A'; c.strokeRect(b[0] + 2, b[1] + 2, b[2] - 4, b[3] - 4); tag(q); });
  }

  const V = { x: null, y: 0, all: false, me: '' };   // 보고 있는 자리 (창이 다시 그려져도 그대로)
  const html = () => `<div class="rg-sky"><div class="rg-skybar"><button type="button" class="rg-mini" data-sky="me">내 위치</button><button type="button" class="rg-mini" data-sky="all">전체 보기</button><span></span></div><canvas class="rg-skyv" aria-label="하늘에서 본 지도"></canvas><canvas class="rg-skys" aria-label="전체 지도 띠"></canvas></div>`;
  /* panel 안에 지도를 붙임. o = { me: 지금 맵 id, visited, height: () => 쓸 수 있는 높이(px) } */
  function mount(panel, o) {
    const R = panel.querySelector('.rg-sky'); if (!R) return; if (!R.clientWidth) { requestAnimationFrame(() => { if (R.isConnected && R.clientWidth) mount(panel, o); }); return; }   // 창이 막 열리는 중이면 다음 화면에
    const cv = R.querySelector('.rg-skyv'), st = R.querySelector('.rg-skys'), note = R.querySelector('span'), [bMe, bAll] = R.querySelectorAll('button'), vis = new Set(o.visited || []), me = POS[o.me] ? o.me : '', dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(200, cv.clientWidth), sh = Math.round(Math.min(46, W * (Y1 - Y0) * SH / (X1 * SW))), H0 = Math.max(130, Math.round(o.height() - sh - 8)), size = (q, h) => { q.style.height = h + 'px'; q.width = Math.round(W * dpr); q.height = Math.round(h * dpr); }; let H = H0; size(st, sh); size(cv, H);
    const z = Math.max(130, Math.min(200, W / 4.6)), zh = z * CH / CW, nx = W / z, ny = H0 / zh, c = cv.getContext('2d'), s = st.getContext('2d');
    const fix = () => { V.x = Math.max(-0.4, Math.min(X1 + 0.4 - nx, V.x)); V.y = ny >= Y1 - Y0 + 0.6 ? (Y1 - Y0 - ny) / 2 : Math.max(-0.3, Math.min(Y1 - Y0 + 0.3 - ny, V.y)); };
    const go = (x, y) => { V.x = x - nx / 2; V.y = y - ny / 2; fix(); }, home = () => { const p = POS[me || o.home] || POS.v1; go(p[0] + 0.5, p[1] - Y0 + 0.5); };
    if (V.x == null || V.me !== o.me) { V.me = o.me; V.all = false; home(); } else fix();
    const draw = () => {
      if (!cv.isConnected) return; const h = V.all ? H0 + sh + 6 : H0; if (h !== H) { H = h; size(cv, H); st.hidden = V.all; }   // 전체 보기는 아래 띠 자리까지 씀
      c.setTransform(dpr, 0, 0, dpr, 0, 0); s.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      bMe.classList.toggle('on', !V.all); bAll.classList.toggle('on', V.all); cv.style.cursor = V.all ? 'pointer' : 'grab'; note.textContent = V.all ? '보고 싶은 곳을 눌러요' : '끌어서 움직여요. 샛길은 가 본 뒤에 나타나요';
      if (V.all) rows().forEach(q => { c.save(); c.beginPath(); c.roundRect(0, q.t, W, q.h, 6); c.clip(); c.translate(0, q.t); paint(c, W, q.h, q.x, q.y, q.z, vis, { me, small: true, a: q.a, b: q.b }); c.restore(); });
      else paint(c, W, H, V.x, V.y, z, vis, { me });
      const k = W / X1; paint(s, W, sh, 0, (Y1 - Y0 - sh / (k * CH / CW)) / 2, k, vis, { tiny: true }); if (!V.all) { s.lineWidth = 2.5; s.strokeStyle = '#FFD23F'; s.strokeRect(Math.max(1, V.x * k), 1.5, nx * k, sh - 3); } if (me) { const p = POS[me]; s.fillStyle = '#FF2F42'; s.strokeStyle = '#FFFFFF'; s.lineWidth = 1.5; s.beginPath(); s.arc((p[0] + 0.5) * k, sh / 2 + (p[1] - Y0 + 0.5 - (Y1 - Y0) / 2) * k * CH / CW, 4, 0, 7); s.fill(); s.stroke(); }
    };
    // 전체 보기: 의주~한양 · 충주~진주 · 통영~부산 세 줄 (마을 셋씩)
    const rows = () => { const cut = [[0, POS.v4[0]], [POS.v4[0], POS.v7[0]], [POS.v7[0], X1]], h = (H - 10) / 3, LS = cells(vis), wide = Math.max(...cut.map(q => q[1] - q[0])) + 0.3; return cut.map(([a, b], i) => { const ys = LS.filter(q => q.x >= a && q.x < b).map(q => q.y), t = Math.min(...ys), n = Math.max(...ys) + 1.12 - t, zz = Math.min(W / wide, h / (n + 0.1) * CW / CH); return { a, b, t: i * (h + 5), h, z: zz, x: a - (W / zz - (b - a)) / 2, y: t - (h / (zz * CH / CW) - n) / 2 }; }); };
    onload = draw; draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    const at = (q, e) => { const r = q.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * parseFloat(q.style.height) / r.height]; };
    // 창 크기가 바뀌면(휴대폰 돌리기 등) 새 크기로 다시 붙임
    const h1 = o.height(), re = () => { if (!R.isConnected) { window.removeEventListener('resize', re); return; } if (!cv.clientWidth || (Math.abs(cv.clientWidth - W) < 2 && Math.abs(o.height() - h1) < 2)) return; window.removeEventListener('resize', re); const n = document.createElement('div'); n.innerHTML = html(); R.replaceWith(n.firstChild); mount(panel, o); }; window.addEventListener('resize', re);
    let d = null; cv.addEventListener('pointerdown', e => { e.preventDefault(); const p = at(cv, e); if (V.all) { const q = rows().find(r => p[1] >= r.t && p[1] < r.t + r.h); if (q) { V.all = false; go(q.x + p[0] / q.z, q.y + (p[1] - q.t) / (q.z * CH / CW)); draw(); } return; } d = [p, V.x, V.y]; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* noop */ } });
    cv.addEventListener('pointermove', e => { if (!d) return; const p = at(cv, e); V.x = d[1] - (p[0] - d[0][0]) / z; V.y = d[2] - (p[1] - d[0][1]) / zh; fix(); draw(); }); ['pointerup', 'pointercancel'].forEach(k => cv.addEventListener(k, () => { d = null; }));
    let sd = false; const jump = e => { const p = at(st, e); V.all = false; const x = p[0] / W * X1, L = MAIN.map(id => POS[id]).sort((a, b) => Math.abs(a[0] + 0.5 - x) - Math.abs(b[0] + 0.5 - x))[0]; go(x, L[1] - Y0 + 0.5); draw(); };
    st.addEventListener('pointerdown', e => { e.preventDefault(); sd = true; try { st.setPointerCapture(e.pointerId); } catch (x) { /* noop */ } jump(e); }); st.addEventListener('pointermove', e => { if (sd) jump(e); }); ['pointerup', 'pointercancel'].forEach(k => st.addEventListener(k, () => { sd = false; }));
    bMe.addEventListener('click', () => { V.all = false; home(); draw(); }); bAll.addEventListener('click', () => { V.all = true; draw(); });
  }
  window.GoRPGSky = { POS, ORD, EXTRA, MAIN, size: { CW, CH, SW, SH, COL, X1, Y0, Y1 }, html, mount, reset: () => { V.x = null; } };
})();
