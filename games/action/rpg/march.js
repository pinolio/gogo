/* =========================================================
 * skillcom RPG — 군사 행군 장면과 싸우는 군사의 깃발 (선생님 2027-01-02 「장면과 깃발 모두 넣기」)
 *  전쟁 들판에 처음 들어가면 약 10초 동안 깃발 든 군사가 길을 따라 줄지어 걸어오고, 그 자리에서 그대로 싸움이 시작됨
 *  걷는 사람은 army.js 의 진짜 부대(n.sq)와 졸개(m.cr) — 장면이 끝나도 사람이 바뀌지 않음. 보상과 수는 v615 그대로
 *  장면 동안 나는 움직이지 않고 다치지 않음. 「건너뛰기」 단추 · Esc · 스페이스 · 엔터. 같은 싸움은 한 번만 보여 줌
 *  설정의 「보스 등장·행군 장면」을 끄면 나오지 않음. army.js 보다 먼저 부를 것
 * ========================================================= */
(function () {
  'use strict';
  const C = { T: 10, SPD: 64, ROW: 5, GAP: 40, LANE: 25, WIDE: 11, FACE: 150, EVERY: 6 };
  const FLAG = {   // [너비, 높이, 바탕, 테두리, 글자, 글자색, 모양: t 세모 · s 네모 · n 세로로 긴 것 · r 찢어진 것]
    blue: [44, 40, '#2F62B8', '#F2D24A', '', '', 's'], red: [44, 40, '#C4302B', '#F2D24A', '', '', 's'], yel: [44, 40, '#E2B02E', '#B3322B', '', '', 's'], wht: [44, 40, '#EFE9DA', '#2F62B8', '', '', 's'], blk: [44, 40, '#2A2F45', '#C4302B', '', '', 's'],
    ryeong: [42, 42, '#2B5AA6', '#E9E2CC', '令', '#F2453A', 't'], su: [60, 54, '#E9B93A', '#B3322B', '帥', '#1D2340', 's'],
    nobA: [22, 74, '#A52A2A', '#1E1A22', '', '', 'n'], nobB: [22, 74, '#EDE7D8', '#1E1A22', '', '', 'n'], nobC: [22, 74, '#27314F', '#E7D9A8', '', '', 'n'],
    ming: [46, 42, '#B3262B', '#F2D24A', '明', '#FFE9A0', 's'], ju: [46, 42, '#2F62B8', '#C4302B', '', '', 's'], ju2: [46, 42, '#E2B02E', '#C4302B', '', '', 's'],
    yo: [50, 50, '#4A1A66', '#C23BFF', '妖', '#FF7AE0', 'r'], yo2: [40, 44, '#5A1626', '#FF6A3A', '', '', 'r']
  }, FC = {};
  const NF = { kr: ['blue', 'red', 'yel', 'wht', 'blk', 'ryeong'], jp: ['nobA', 'nobB', 'nobC'], cn: ['ming', 'red', 'yel'], ju: ['ju', 'ju2'], yo: ['yo', 'yo2'] };
  // 싸울 때와 걸을 때의 옆모습 · 대장의 모습
  const LOOK = { rs_kr0: 'jo_spear', rs_kr1: 'jo_bow', rs_jp0: 'wae_spear', rs_jp1: 'wae_samurai', rs_cn0: 'sol_cn0', rs_cn1: 'sol_cn1', rs_ju0: 'sol_ju0', rs_ju1: 'fo_qing_bow', wae_cavalry: 'wae_cavalry', fo_qing_horse: 'fo_qing_horse' };
  const CAP = { kr: ['jo_horse', 88], jp: ['wae_cavalry', 88], ju: ['fo_qing_horse', 88], cn: ['rs_cn1', 78] };
  const natOf = img => { const m = /^rs_(kr|jp|cn|ju)/.exec(img || ''); return m ? m[1] : /^jo_/.test(img) ? 'kr' : /^wae_/.test(img) ? 'jp' : /^fo_qing/.test(img) ? 'ju' : 'yo'; };
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function flagCv(k0) {   // 이름 끝 '<' = 왼쪽으로 날리는 깃발 (글자가 거꾸로 보이지 않게 미리 뒤집어 씀)
    if (FC[k0]) return FC[k0]; const mir = k0.endsWith('<'), k = mir ? k0.slice(0, -1) : k0; const [w, h, bg, ed, tx, tc, sh] = FLAG[k], z = 2, cv = document.createElement('canvas'); cv.width = w * z; cv.height = h * z; const c = cv.getContext('2d'); c.scale(z, z);
    const path = () => { c.beginPath(); if (sh === 't') { c.moveTo(0, 0); c.lineTo(w, h * 0.5); c.lineTo(0, h); } else if (sh === 'r') { c.moveTo(0, 0); c.lineTo(w, 3); for (let i = 0; i <= 6; i++) c.lineTo(w * (i % 2 ? 0.74 : 0.98) - i % 3 * 3, 6 + i * (h - 8) / 6); c.lineTo(0, h); } else if (sh === 's') { c.moveTo(0, 0); for (let i = 0; i <= 8; i++) c.lineTo(w - (i % 2 ? 6 : 0), i * h / 8); c.lineTo(0, h); } else c.rect(0, 0, w, h); c.closePath(); };
    path(); c.fillStyle = bg; c.fill(); c.save(); path(); c.clip(); c.lineWidth = sh === 'n' ? 3 : 7; c.strokeStyle = ed; c.stroke();
    if (sh === 'n') { c.fillStyle = ed; c.fillRect(0, 10, w, 5); c.fillRect(0, 19, w, 5); c.beginPath(); c.moveTo(w / 2, 34); c.lineTo(w - 4, 44); c.lineTo(w / 2, 54); c.lineTo(4, 44); c.fill(); }
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,.24)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
    if (tx) { c.font = `bold ${Math.round(h * 0.56)}px "Noto Serif CJK KR","Batang","Noto Sans CJK KR",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = tc; c.translate(w * (sh === 't' ? 0.34 : 0.45), h * 0.52); if (mir) c.scale(-1, 1); c.fillText(tx, 0, 0); }
    return (FC[k0] = { cv, w, h, z, n: sh === 'n' });
  }
  // 바람에 펄럭이는 깃발: 얇게 잘라 물결치게 · (x, y) 장대 아래 끝 · dir 천이 날리는 쪽 · lo = 느린 기기(덜 잘게)
  function drawFlag(c, k, x, y, len, dir, now, ph, lean, lo) {
    const F = flagCv(dir < 0 && FLAG[k][4] ? k + '<' : k), t = now / 1000 * 5.2 + ph; c.save(); c.translate(x, y); c.rotate(lean || 0);
    c.strokeStyle = '#2C1C12'; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -len); c.stroke(); c.strokeStyle = '#8A5E36'; c.lineWidth = 1.6; c.stroke();
    c.fillStyle = '#E9C75A'; c.beginPath(); c.moveTo(-3, -len); c.lineTo(0, -len - 10); c.lineTo(3, -len); c.fill();
    if (F.n) { c.strokeStyle = '#2C1C12'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, -len + 1); c.lineTo(dir * F.w, -len + 1); c.stroke(); const N = lo ? 6 : 12, s = F.h / N; for (let i = 0; i < N; i++) { const q = i / N, o = Math.sin(t - q * 7.5) * 4.2 * q + dir * q * 4.5; c.drawImage(F.cv, 0, i * s * F.z, F.w * F.z, s * F.z, dir > 0 ? o : o - F.w, -len + 2 + i * s, F.w, s + 0.6); } }
    else { const N = lo ? 6 : 12, s = F.w / N; c.scale(dir, 1); for (let i = 0; i < N; i++) { const q = i / N, o = Math.sin(t - q * 8) * 5 * q + q * q * 5; c.drawImage(F.cv, i * s * F.z, 0, s * F.z, F.h * F.z, i * s * 0.95, -len + 3 + o, s + 0.5, F.h); } }
    c.restore();
  }

  /* ---------- 길: 내가 선 곳에서 적이 나오는 곳까지, 앞뒤로 더 이어서. at(s) = [x, y, 나아가는 쪽 x, y] ---------- */
  function route(map, TS, solid, px, py, fx, fy) {
    const w = map.w, h = map.h, N = w * h, road = new Uint8Array(N); (map.roads || []).forEach(r => (r.d || []).forEach(q => { const x = Math.floor(q[0]), y = Math.floor(q[1]); if (x >= 0 && y >= 0 && x < w && y < h) road[y * w + x] = 1; }));
    const id = (x, y) => Math.max(0, Math.min(h - 1, Math.floor((y - 4) / TS))) * w + Math.max(0, Math.min(w - 1, Math.floor(x / TS))), cost = new Uint8Array(N); for (let i = 0; i < N; i++) cost[i] = solid(map, (i % w + 0.5) * TS, (Math.floor(i / w) + 0.5) * TS) ? 0 : road[i] ? 1 : 4;
    const walk = src => { const d = new Uint16Array(N).fill(65535), p = new Int32Array(N).fill(-1), B = [[src]]; d[src] = 0; for (let k = 0; k < B.length; k++) for (const a of B[k] || []) { if (d[a] !== k) continue; const x = a % w; for (const b of [x > 0 ? a - 1 : -1, x < w - 1 ? a + 1 : -1, a - w, a + w]) { if (b < 0 || b >= N || !cost[b]) continue; const e = k + cost[b]; if (e < d[b]) { d[b] = e; p[b] = a; (B[e] || (B[e] = [])).push(b); } } } return { d, p }; };
    const a = id(px, py), b = id(fx, fy), A = walk(a), B = walk(b); if (A.d[b] === 65535) return null;
    const chain = (W, t) => { const L = []; for (let q = t; q !== -1; q = W.p[q]) L.push(q); return L; };   // t 에서 시작점까지
    const away = (W, O, base, lim) => { let t = -1, m = 1; for (let i = 0; i < N; i++) if (road[i] && W.d[i] <= lim && W.d[i] > m && O.d[i] >= base + W.d[i] - 2) { m = W.d[i]; t = i; } return t; };
    const bk = away(A, B, B.d[a], 24), fw = away(B, A, A.d[b], 18), L = [...(bk < 0 ? [] : chain(A, bk).slice(0, -1)), ...chain(A, b).reverse(), ...(fw < 0 ? [] : chain(B, fw).reverse().slice(1))];
    let Q = L.map(i => [(i % w + 0.5) * TS, (Math.floor(i / w) + 0.75) * TS]); if (Q.length < 3) return null;
    for (let r = 0; r < 3; r++) Q = Q.map((q, i) => { let x = 0, y = 0, n = 0; const e = Math.min(2, i, Q.length - 1 - i); for (let j = i - e; j <= i + e; j++) { x += Q[j][0]; y += Q[j][1]; n++; } return [x / n, y / n]; });
    const S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const end = S[S.length - 1];
    const pt = s => { const n = Q.length - 1; if (s <= 0) { const m = Math.min(3, n), l = Math.hypot(Q[m][0] - Q[0][0], Q[m][1] - Q[0][1]) || 1; return [Q[0][0] + (Q[m][0] - Q[0][0]) / l * s, Q[0][1] + (Q[m][1] - Q[0][1]) / l * s]; } if (s >= end) { const m = Math.max(0, n - 3), l = Math.hypot(Q[n][0] - Q[m][0], Q[n][1] - Q[m][1]) || 1; return [Q[n][0] + (Q[n][0] - Q[m][0]) / l * (s - end), Q[n][1] + (Q[n][1] - Q[m][1]) / l * (s - end)]; } let i = 1; while (S[i] < s) i++; const k = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return [Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * k, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * k]; };
    const at = s => { const p = pt(s), u = pt(s - 45), v = pt(s + 45), l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [p[0], p[1], (v[0] - u[0]) / l, (v[1] - u[1]) / l]; };
    const near = (x, y) => { let m = 0, d = 1e9; for (let i = 0; i < Q.length; i++) { const e = Math.hypot(Q[i][0] - x, Q[i][1] - y); if (e < d) { d = e; m = S[i]; } } return m; };
    return { at, sP: near(px, py), sF: near(fx, fy), end };
  }

  const seen = new Set();
  function engine(X) {
    const { G, TS, Fx } = X, R = window.GoRPGReal, rnd = (a, b) => a + Math.random() * (b - a), low = () => G.touch || Fx.fxK != null && Fx.fxK < 0.75;
    let HUM = null; const human = m => { if (!HUM) HUM = new Set(['mon_r0_8', 'mon_r8_7', 'mon_r7_5', 'mon_r3_3', 'mon_r8_5', 'jp_oni', 'jp_tengu', 'cn_terra', 'cn_jiangshi'].map(k => JSON.stringify(R.mon(k) || k))); const v = m.def && m.def.img && R.mon(m.def.img); return !!v && HUM.has(JSON.stringify(v)); };   // 깃발을 들 손이 있는 요괴
    /* ---------- 깃발 나누기 ---------- */
    function bear(n, i) { const k = NF[natOf(n.def.img)]; if (i == null ? Math.random() < 1 / C.EVERY : i % C.EVERY === 0) n.flag = i == null ? pick(k) : k[(i / C.EVERY) % k.length]; return n; }
    function bearFoe(m, i) { if (m.nd) { if (i == null ? Math.random() < 1 / C.EVERY : i % C.EVERY === 0) m.flag = pick(NF[natOf(m.nd.def.img)]); } else if (human(m) && Math.random() < 0.3) m.flag = pick(NF.yo); return m; }
    /* ---------- 사람 그리기: 옆으로 걷고 무기를 휘두름. 그림이 아직 없으면 false (예전 그림) ---------- */
    function draw(c, n, now) {
      const k = LOOK[n.def.img]; if (!k) return false; const V = R.mon(k), h = n.def.h || 68, g = n.mg || (n.mg = { x: n.x, y: n.y, d: 0 }), st = Math.hypot(n.x - g.x, n.y - g.y); g.x = n.x; g.y = n.y; if (st < 60) g.d += st; const at = now - (n.sw || -1e9), att = at >= 0 && at < 500, f = n.face < 0 ? -1 : 1;
      const TF = window.GoRPGTownsfolk, im = X.img((V ? 'mv_' : 'tk_') + k); if (!im) return false;
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(n.x, n.y, /horse|cavalry/.test(k) ? 30 : 15, 5, 0, 0, 7); c.fill();
      if (!V) {   // 조선 군사: 여덟 걸음 · 위아래로도 걸음
        const z = h / TF.TWH, q = TF.gait(n); if (n.moving && !att) { TF.drawWalk(c, [im, 0, im.naturalWidth / 24], n.def.img === 'rs_kr0' ? 'jo_spear' : 'jo_bow', q.dir, q.d / (z * TF.TWH / 64), f, n.x, n.y + 3, z); return true; }
        const w = im.naturalWidth / 24, e = att ? Math.sin(Math.min(1, at / 340) * Math.PI) : 0; c.save(); c.translate(n.x, n.y); c.scale(f, 1); if (e) { c.translate(e * 13, 0); c.rotate(e * 0.16); } else c.scale(1, 1 + Math.sin(now / 480 + n.ph) * 0.01); c.drawImage(im, 2 * w, 0, w, im.naturalHeight, -w * z / 2, -150 * z + 3, w * z, im.naturalHeight * z); c.restore(); return true;
      }
      const [fw, fh, feet, cx, rh] = V, s = h / rh, ld = h * 0.34; c.save(); c.translate(n.x, n.y); c.scale(f, 1); let i = 0, by = 0, sy = 1, dx = 0;
      if (att) { i = at < 170 ? 3 : 4; dx = i === 4 ? 9 : 0; } else if (n.moving) { i = 1 + (Math.floor(g.d / ld) & 1); by = -Math.abs(Math.sin(g.d / ld * Math.PI)) * 1.6; } else sy = 1 + Math.sin(now / 480 + n.ph) * 0.012;
      c.drawImage(im, i * fw, 0, fw, fh, -cx * s + dx, -feet * s * sy + 3 + by, fw * s, fh * s * sy); c.restore(); return true;
    }
    function flag(c, o, h, now) { const nd = o.nd || o, hs = /horse|cavalry/.test(nd.def.img || ''), f = (o.nd ? o.fcx : o.face || o.fcx) < 0 ? -1 : 1, d = nd.mg ? nd.mg.d : o.x; drawFlag(c, o.flag, o.x - f * (hs ? 14 : 4), o.y - (hs ? 34 : 12), FLAG[o.flag][1] + h + 2, -f, now, nd.ph || o.hx % 6 || 0, f * 0.04 + Math.sin(d / 11) * 0.03, low()); }
    function list(L, now) {   // 깃발은 든 사람 바로 뒤에
      const put = (o, h) => { if (o.flag && !o.dead && !o.up) L.push({ y: o.y - 0.5, drp: c => flag(c, o, h, now) }); };
      G.npcs.forEach(n => { if (n.sq) put(n, n.def.h || 68); }); G.mons.forEach(m => { if (m.cr) put(m, m.nd ? 68 : Math.min(84, m.def.h || 64)); });
    }

    /* ---------- 행군 장면 ---------- */
    const want = o => !!o.cine && X.cut() && !G.party && !G.duel && !G.rq && !G.paused && !seen.has(o.cine.id);
    /* o = army.js field 의 o + cine { id, rift, text, sub, us, them }, sol() 군사 하나, foe(x, y) 적 하나, free(cx, cy, rx, ry) 빈 자리 */
    function start(o, K, mk) {
      const map = G.map, P = route(map, TS, X.solid, G.px, G.py, o.x, o.y + 20); if (!P) return null; seen.add(o.cine.id); const rift = o.cine.rift, TM = C.T, wd = s => C.LANE + C.WIDE * Math.abs(P.at(s)[3]);
      const stopA = P.sF - (rift ? 70 : 30) - C.FACE, stopB = P.sF - (rift ? 70 : 30), A = [], B = []; let t = 0, cam = null, over = false, back = 0, dust = 0;
      const rows = (n, lead) => { const L = []; let i = 0, b = 0; if (lead) { L.push([0, 0]); i = 1; b = 58; } while (i < n) { const m = Math.min(C.ROW, n - i); for (let j = 0; j < m; j++) L.push([b, j - (m - 1) / 2]); i += m; b += C.GAP; } return L; };
      const place = (u, s, side) => { const q = P.at(s), e = wd(s), nx = -q[3], ny = q[2]; let k = 1, x, y, ok; for (;;) { x = q[0] + nx * u.l * e * k + u.jx; y = q[1] + ny * u.l * e * k + u.jy; ok = !X.solid(map, x, y - 4); if (ok || k <= 0 || x < 0 || y < 0 || x > map.w * TS || y > map.h * TS) break; k -= 0.25; } u.ok = ok; u.k = u.k == null ? k : u.k + (k - u.k) * 0.12; x = q[0] + nx * u.l * e * u.k + u.jx; y = q[1] + ny * u.l * e * u.k + u.jy; const o1 = u.o; if (Math.abs(q[2]) > 0.25) o1.face = o1.fcx = q[2] * side < 0 ? -1 : 1; o1.x = x; o1.y = y; if (o1.nd) { o1.hx = x; o1.hy = y; } };
      const unit = ([b, l], ob) => ({ o: ob, b, l, jx: rnd(-4, 4), jy: rnd(-2, 2) });
      rows(K.sol, true).forEach((q, i) => { const n = mk.sol(0, 0); if (i === 0) { const cp = CAP[natOf(n.def.img)]; if (cp) n.def = Object.assign({}, n.def, { img: cp[0], h: cp[1] }); n.flag = 'su'; } else if (i <= C.ROW) { const k = NF[natOf(n.def.img)]; n.flag = k[(i - 1) % k.length]; } else { n.flag = null; bear(n, i - C.ROW); } A.push(unit(q, n)); });
      const RB = rows(K.foe, false).map(q => unit(q, null)), from = Math.min(stopA - 60, Math.max(20, stopA - (TM - 1.6) * C.SPD)), headA = e => from + (stopA - from) * Math.min(1, e / (TM - 1.6)), headB = e => (rift ? Math.max(stopB, P.sF + 30 - Math.max(0, e - 2.2) * 34) : stopB + Math.max(0, TM - 1.6 - e) * C.SPD);
      const birth = (u, s) => { const q = P.at(s); u.o = mk.foe(q[0], q[1]); u.o.flag = null; if (u.o.nd) { const i = RB.indexOf(u); if (i % C.EVERY === 2) u.o.flag = NF[natOf(u.o.nd.def.img)][Math.floor(i / C.EVERY) % NF[natOf(u.o.nd.def.img)].length]; } else bearFoe(u.o); B.push(u); if (rift) Fx.burst(q[0], q[1] - 26, 6, ['#B45CFF', '#FF5AA8', '#FFB05A']); };
      const step = (e, dt) => {
        const ha = headA(e), hb = headB(e), ga = e < TM - 1.6, gb = rift ? hb > stopB + 1 && e > 2.2 : ga;
        A.forEach(u => { place(u, ha - u.b, 1); u.o.moving = ga; u.o.walk = (u.o.walk || 0) + dt; }); RB.forEach(u => { const s = hb + u.b * (rift ? 0.8 : 1); if (!u.o) { if (!rift || s < P.sF - 4) birth(u, s); else return; } if (u.o.dead) return; place(u, s, -1); u.o.wx = u.o.wy = 0; u.o.wt = 9; u.o.hx = u.o.x; u.o.hy = u.o.y; u.o.aggro = false; });
        if (!low() && ga && (dust += dt) > 0.07) { dust = 0; const u = pick(A.concat(rift ? [] : B)); if (u && u.ok) Fx.emit({ x: u.o.x + rnd(-8, 8), y: u.o.y, vx: rnd(-12, 12), vy: rnd(-20, -5), life: rnd(0.5, 1), size: rnd(4, 9), grow: 1.5, color: Math.random() < 0.5 ? '#A08C66' : '#8A7654', shape: 'glow' }); }
      };
      function end() { if (over) return; over = true; step(TM, 0); A.concat(B).forEach(u => { const q = u.o; if (q.dead) return; if (X.solid(map, q.x, q.y - 4) || q.x < 40 || q.y < 50 || q.x > map.w * TS - 40 || q.y > map.h * TS - 20) { const s = P.at(u.o.sq ? stopA - 60 : P.sF), p = mk.free(s[0], s[1], 90, 90) || [s[0], s[1]]; q.x = p[0]; q.y = p[1]; } if (q.sq) { q.ox0 = q.x; q.oy0 = q.y; q.moving = false; } else { q.hx = q.x; q.hy = q.y; } q.mg = null; }); if (G.cine === me) { G.cine = null; G.cam = null; G.keys = {}; G.btnDown = {}; G.joy = null; G.inv = Math.max(G.inv, 1.5); } }
      const me = {
        map, box: null, skip: end, over: () => over, t: () => t, n: () => [A.length, B.length],
        tick(dt) {
          if (over) return false; if (G.map !== map || o.stop || G.dead || G.party) { end(); return false; } t += dt; G.inv = Math.max(G.inv, 0.5); step(t, dt); if (t >= TM) { end(); return false; }
          const sP = P.sP, tg = t < 0.3 ? sP : t < 4 ? headA(t) - 20 : t < 7.2 ? (rift ? P.sF - 20 : headB(t) + 30) : t < 8.9 ? (stopA + stopB) / 2 : null, q = tg == null ? [G.px, G.py] : P.at(tg), y = q[1] - 30, k = Math.min(1, dt * (t > 8.9 ? 5 : 3)); cam = cam ? [cam[0] + (q[0] - cam[0]) * k, cam[1] + (y - cam[1]) * k] : [G.px, G.py - 30]; G.cam = cam; return true;
        },
        draw(c, W, H, now) {   // 위아래 띠 · 글자 · 건너뛰기 단추
          const b = Math.round(Math.min(46, H * 0.09) * Math.min(1, t / 0.4, (TM - t) / 0.3 + 0.01)), z = Math.min(1, W / 700), txt = (x, y, s, sz, col) => { c.font = `${Math.round(sz * z)}px "Jua", "Malgun Gothic", sans-serif`; c.lineWidth = Math.max(4, sz * 0.18 * z); c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
          c.save(); c.fillStyle = '#0B0E1E'; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.strokeStyle = '#1D2340';
          for (const [a, e, s1, s2] of [[0.3, 3.9, o.cine.us, o.cine.usSub], [4.3, 7.2, o.cine.them, o.cine.themSub], [8.3, TM, '돌격!', '']]) if (t >= a && t < e) { c.globalAlpha = Math.max(0, Math.min(1, (t - a) * 3, (e - t) * 2.5)); txt(W / 2, H - b - (s2 ? 52 : 30) * z, s1, 38, '#FFE45C'); if (s2) txt(W / 2, H - b - 20 * z, s2, 19, '#FFFFFF'); }
          c.globalAlpha = 1; const bw = G.touch ? 168 : 128, bh = G.touch ? 60 : 40, x = W - bw - 14, y = Math.max(b + 8, 14); me.box = { x, y, w: bw, h: bh }; c.fillStyle = '#FFD23F'; c.strokeStyle = '#1D2340'; c.lineWidth = 3; c.beginPath(); c.roundRect(x, y, bw, bh, 10); c.fill(); c.stroke(); c.fillStyle = '#1D2340'; c.font = (G.touch ? '24px' : '18px') + ' "Jua", "Malgun Gothic", sans-serif'; c.textBaseline = 'middle'; c.fillText('건너뛰기 ▶▶', x + bw / 2, y + bh / 2 + 1); c.restore();
        }
      };
      step(0, 0); G.cine = me; G.keys = {}; G.btnDown = {}; G.joy = null; return me;
    }
    return { C, want, start, draw, list, bear, bearFoe, warm: nats => nats.forEach(n => Object.keys(LOOK).forEach(k => { if (natOf(k) === n) X.img((R.mon(LOOK[k]) ? 'mv_' : 'tk_') + LOOK[k]); })) };
  }
  window.GoRPGMarch = { C, FLAG, LOOK, route, engine, drawFlag, natOf };
})();
