/* =========================================================
 * 진짜 같은 효과 그림 (v584 · 선생님 12/31 「스킬 나가는 모습이나 몬스터 공격 모션도 현실적으로」)
 *  - fr_<이름>.webp = 여섯 장면이 한 줄로 이어진 효과 (터짐·물·흙·얼음·번개·어둠·빛·바람·베기·할퀴기·둔탁·불꽃)
 *  - fr_props.webp = 날아가는 탄, 조각, 깔리는 그림 낱장 모음 (자리표 = PR)
 *  - fx.js · bossfx.js · jobfuse.js · wpskill.js 가 불러 씀. 그림을 아직 못 받았으면 false → 예전 모양으로 그림
 *  - 만드는 법: gogo-work 작업도구/스킬현실감_v584/도구/fxcut.py
 * ========================================================= */
(function () {
  'use strict';
  const FL = /*FL*/{"boom":[255,214],"splash":[255,214],"dirt":[255,215],"frost":[255,214],"elec":[255,214],"shadow":[255,214],"holy":[255,215],"gust":[255,214],"slash":[255,214],"claw":[255,214],"blunt":[255,215],"spark":[255,214]}, PR = /*PR*/{"bolt":[0,0,176,203],"pillar":[178,0,171,203],"beam":[351,0,225,201],"vortex":[578,0,211,199],"p_dust":[791,0,233,196],"s_thunder":[1026,0,240,194],"s_earth":[1268,0,225,189],"bird":[0,205,224,188],"ground":[226,205,224,188],"bubble":[452,205,179,187],"s_light":[633,205,239,184],"aura":[874,205,182,183],"heal":[1058,205,178,181],"s_water":[1238,205,238,177],"p_smoke":[0,395,197,176],"net":[199,395,195,171],"s_fire":[396,395,236,170],"s_poison":[634,395,236,168],"bell":[872,395,126,168],"wave":[1000,395,233,166],"s_wind":[1235,395,234,161],"s_blue":[0,573,238,159],"icespike":[240,573,211,159],"rockspike":[453,573,224,156],"fist":[679,573,219,151],"s_ice":[900,573,222,149],"s_dark":[1124,573,228,144],"ring":[0,734,242,144],"pool":[244,734,240,144],"s_smoke":[486,734,221,140],"p_fly":[709,734,196,140],"frostpad":[907,734,236,126],"poison":[1145,734,226,109],"lava":[0,880,231,107],"s_bullet":[233,880,221,98],"p_flake":[456,880,78,90],"p_ember":[536,880,89,89],"p_feather":[627,880,92,83],"p_spark":[721,880,112,80],"p_drop":[835,880,58,79],"p_rock":[895,880,76,74],"p_ice":[973,880,69,74],"p_leaf":[1044,880,82,71],"p_petal":[1128,880,74,69],"arrow":[1204,880,213,31],"chain":[0,989,231,28]};
  const N = 6, IM = {}, TC = new Map(), Fx = () => window.GoRPGFx, mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')]; };
  const img = n => { let m = IM[n]; if (!m) { const R = window.GoRPGReal; if (!R || !R.has(n)) return null; m = IM[n] = new Image(); m.src = R.src(n); if (m.decode) m.decode().catch(() => {}); } return m.complete && m.naturalWidth ? m : null; };
  let pre = false; const load = () => { if (pre) return; pre = true; Object.keys(FL).forEach(n => img('fr_' + n)); img('fr_props'); };
  // 색 입히기: 모양과 밝기는 그대로 두고 색만 (그림·색마다 한 번만 만듦, 오래된 것부터 버림)
  const keep = (k, f, max) => { let v = TC.get(k); if (!v) { v = f(); if (TC.size > (max || 260)) TC.delete(TC.keys().next().value); TC.set(k, v); } return v; };
  const paint = (x, cv, src, col, a) => { x.globalCompositeOperation = 'color'; x.globalAlpha = a == null ? 0.85 : a; x.fillStyle = col; x.fillRect(0, 0, cv.width, cv.height); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; src(); x.globalCompositeOperation = 'source-over'; };
  const strip = (n, col) => { const im = img('fr_' + n); if (!im || !col) return im; return keep('f' + n + col, () => { const [cv, x] = mk(im.naturalWidth * 0.6, im.naturalHeight * 0.6), d = () => x.drawImage(im, 0, 0, cv.width, cv.height); d(); paint(x, cv, d, col); return cv; }); };
  const prop = (n, col) => { const im = img('fr_props'), q = PR[n]; if (!im || !q) return null; return keep('p' + n + (col || ''), () => { const [cv, x] = mk(q[2], q[3]), d = () => x.drawImage(im, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); d(); if (col) paint(x, cv, d, col); return cv; }); };
  const small = () => { const F = Fx(); return F && F.K < 1 && !F.inFit && !F.mon ? F.K : 1; };
  const place = (c, x, y, o) => { c.globalCompositeOperation = o.add ? 'lighter' : 'source-over'; c.translate(x, y); if (o.sy) c.scale(1, o.sy); if (o.rot) c.rotate(o.rot); if (o.fx || o.fy) c.scale(o.fx ? -1 : 1, o.fy ? -1 : 1); };
  // 움직이는 효과: k 0→1 에 따라 여섯 장면이 이어짐 (다음 장면이 겹쳐 나타나 끊기지 않게) · w = 한 칸 너비 · ay = 바닥이 닿는 높이(0~1)
  function flip(c, n, x, y, w, k, o) {
    o = o || {}; const im = strip(n, o.col), q = FL[n]; if (!im) { load(); return false; } if (k >= 1 || k < 0) return true; const a = Math.min(1, o.a == null ? 1 : o.a); if (a <= 0.01) return true; w *= small();
    const h = w * q[1] / q[0], f = k * N, i = Math.min(N - 1, f | 0), t = f - i, ay = o.ay == null ? 0.5 : o.ay, z = 1 + t * 0.05, cw = im.width / N, dr = (j, al, s) => { if (j >= N || al <= 0.01) return; c.globalAlpha = al; c.drawImage(im, j * cw, 0, cw, im.height, -w * s / 2, -h * s * ay, w * s, h * s); };
    c.save(); place(c, x, y, o); dr(i, a * (t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45 * 0.75), z); if (t > 0.35) dr(i + 1, a * (t - 0.35) / 0.65, 0.95 + t * 0.05); c.restore(); return true;
  }
  // 낱장: w 너비 · o.h 높이를 따로 줄 때 · ax·ay 기준 자리
  function spr(c, n, x, y, w, o) {
    o = o || {}; const im = prop(n, o.col); if (!im) { load(); return false; } const a = Math.min(1, o.a == null ? 1 : o.a); if (a <= 0.01) return true; const s = small(); w *= s; const h = o.h ? o.h * s : w * im.height / im.width;
    c.save(); place(c, x, y, o); c.globalAlpha = a; c.drawImage(im, -w * (o.ax == null ? 0.5 : o.ax), -h * (o.ay == null ? 0.5 : o.ay), w, h); c.restore(); return true;
  }
  // 작은 조각 (입자마다 그리므로 미리 줄여 둔 그림을 씀)
  const PT = { rock: ['p_rock', 26, 0.6], leaf: ['p_leaf', 26, 0.35], drop: ['p_drop', 24, 0], puff: ['p_smoke', 44, 0.9], ice: ['p_ice', 24, 0.5], petal: ['p_petal', 24, 0], feather: ['p_feather', 30, 0.6] };
  const bit = (k, col) => { const q = PT[k]; if (!img('fr_props')) { load(); return null; } return keep('b' + k + (q[2] ? col : ''), () => { const s = PR[q[0]], z = q[1] / Math.max(s[2], s[3]), [cv, x] = mk(s[2] * z, s[3] * z), d = () => { x.imageSmoothingQuality = 'high'; x.drawImage(img('fr_props'), s[0], s[1], s[2], s[3], 0, 0, cv.width, cv.height); }; d(); if (q[2]) paint(x, cv, d, col, q[2]); return cv; }, 400); };
  // 번지는 부드러운 고리 (선으로 그린 동그라미 대신 · 색마다 한 번만 만듦)
  const halo = col => keep('h' + col, () => { const R = 96, [cv, x] = mk(R * 2, R * 2), g = x.createRadialGradient(R, R, 0, R, R, R); [[0, 0], [0.4, 0.02], [0.68, 0.2], [0.82, 0.5], [0.88, 0.55], [0.94, 0.28], [1, 0]].forEach(([p, a]) => g.addColorStop(p, 'rgba(255,255,255,' + a + ')')); x.fillStyle = g; x.fillRect(0, 0, R * 2, R * 2); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, R * 2, R * 2); return cv; });
  const ring = (c, x, y, rx, ry, col, a) => { if (a <= 0.01) return; const ga = c.globalAlpha; c.globalAlpha = Math.min(1, a); const k = 1 / 0.87; c.drawImage(halo(col), x - rx * k, y - ry * k, rx * 2 * k, ry * 2 * k); c.globalAlpha = ga; };
  // 쇠사슬: 두 자리 사이를 고리 그림으로 이음 (wv = 가운데 출렁임)
  const chain = (c, x0, y0, x1, y1, a, wv) => { const im = prop('chain'); if (!im) { load(); return false; } const L = Math.hypot(x1 - x0, y1 - y0), r = Math.atan2(y1 - y0, x1 - x0), h = 14, w = h * im.width / im.height, n = Math.max(1, Math.ceil(L / (w * 0.96))); c.save(); c.globalAlpha = Math.max(0, Math.min(1, a == null ? 1 : a)); c.translate(x0, y0); c.rotate(r); for (let i = 0; i < n; i++) { const X = i * w * 0.96, l = Math.min(w, L - X); if (l <= 0) break; const p = (X + l / 2) / L; c.drawImage(im, 0, 0, im.width * l / w, im.height, X, -h / 2 + Math.sin(p * Math.PI) * (wv || 0), l, h); } c.restore(); return true; };
  // 번개 줄기: (x0,y0) → (x1,y1) · 눈 깜짝할 사이마다 좌우를 뒤집어 번쩍이게
  const zap = (c, x0, y0, x1, y1, a, col, w) => { const im = prop('bolt', col); if (!im) { load(); return false; } const L = Math.hypot(x1 - x0, y1 - y0); if (L < 4 || a <= 0.01) return true; const n = Math.floor(performance.now() / 55), W = w || Math.max(16, Math.min(120, L * 0.42)); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); if ((n * 7 + Math.round(x0 + y1)) & 1) c.scale(-1, 1); c.drawImage(im, -W / 2, 0, W, L); c.restore(); return true; };
  // 날아다니는 매 (매 몬스터의 진짜 그림을 씀)
  const hawk = (c, x, y, ang, h, now, col) => { const n = 'ma_ju_falcon', A = window.GoRPGReal && window.GoRPGReal.ATK && window.GoRPGReal.ATK.ju_falcon, im = A && img(n); if (!im) return false; const i = [0, 1, 0, 5, 2, 5][Math.floor(now / 65) % 6], w = h * 2.3, H = w * A[1] / A[0]; c.save(); c.translate(x, y); if (Math.cos(ang) < 0) { c.scale(-1, 1); ang = Math.PI - ang; } c.rotate(Math.atan2(Math.sin(ang), Math.cos(ang))); c.drawImage(im, i * A[0], 0, A[0], A[1], -w / 2, -H / 2, w, H); c.restore(); return true; };
  // 원소마다 터지는 모습 [효과, 너비 배수, 바닥 자리, 색]
  const EL = { fire: ['boom', 3.1, 0.55], water: ['splash', 3.2, 0.72], earth: ['dirt', 2.9, 0.8], wind: ['gust', 3.1, 0.5], thunder: ['elec', 2.8, 0.52], light: ['holy', 2.6, 0.52], dark: ['shadow', 3.3, 0.52, '#8A4AE0'], blood: ['boom', 3, 0.55, '#E0303A'], ice: ['frost', 2.6, 0.55] };
  const boom = (c, el, x, y, r, k, a) => { const q = EL[el] || EL.light; return flip(c, q[0], x, y + (q[2] > 0.6 ? r * 0.32 : 0), r * q[1], k, { ay: q[2], a, col: q[3] }); };
  const SH = { fire: 's_fire', water: 's_water', earth: 's_earth', wind: 's_wind', thunder: 's_thunder', light: 's_light', dark: 's_dark', blood: 's_fire', ice: 's_ice', poison: 's_poison' };
  if (window.GoRPGAttr) { window.GoRPGAttr.put(EL, ['gust', 3, 0.5, '#DCE9FF']); window.GoRPGAttr.put(SH, 's_wind'); }   // 물리 (attr.js)
  // 날아가는 탄: 머리가 (x,y) 에 오게 · 왼쪽으로 갈 때도 위아래가 뒤집히지 않게
  const bolt = (c, el, x, y, ang, w, o) => spr(c, SH[el] || 's_light', x, y, w, Object.assign({ rot: ang, fy: Math.cos(ang) < 0, ax: 0.78, col: el === 'blood' ? '#E0303A' : null }, o));
  // 몬스터가 때린 자국: claw 할퀴기 · slash 베기 · blunt 후려치기 · stab 찌르기 (f = 맞는 쪽 1 오른쪽, -1 왼쪽)
  const KIND = [[/tiger|bear|nekomata|fox|cn_lion|nian|taotie|qiongqi|monkey|raiju|weasel|falcon|bifang|kappa|tanuki|ju_rat|hedgehog|spider|xiangliu|snake|hell(2|3|6|9|10)_mob$|r(0_[256]|1_[01238]|2_[2346]|3_[46]|4_[368]|5_[127]|6_[248]|7_[1267]|8_[126])$/, 'claw'], [/bow|gun|captain|spear|cavalry|flag|terra|hell3_mob2/, 'stab'], [/samurai|ronin|ninja|general|monk|yeruri|horse|hell(1|4|7)_mob2?$|hell(6|9)_mob2|r(3_[38]|8_5)$/, 'slash']];   // 무기를 든 몬스터는 벤 자국, 방망이는 둔탁한 자국 (12/31 점검: 칼 든 옥졸이 할퀴고 방망이 도깨비가 베던 것)
  const kind = ak => { for (const [r, k] of KIND) if (r.test(ak || '')) return k; return 'blunt'; };
  const mark = (x, y, k, f) => { const F = Fx(); if (!F || !F.addFx) return; const T = k === 'blunt' ? 0.42 : 0.34, rot = Math.random() * 0.3 - 0.15; F.addFx({ dur: T, draw(c, q) { const m = F.mon; F.mon = true;
    if (k === 'claw') flip(c, 'claw', x, y, 88, q, { rot, fx: f > 0 }); else if (k === 'slash') { flip(c, 'slash', x - f * 28, y, 104, q, { rot: f > 0 ? rot : Math.PI + rot, fy: f < 0 }); if (q > 0.2) flip(c, 'spark', x, y, 70, (q - 0.2) / 0.8, { a: 0.8 }); }
    else if (k === 'stab') flip(c, 'spark', x, y, 72, q, { rot }); else flip(c, 'blunt', x + f * 6, y + 10, 92, q, { ay: 0.6 }); F.mon = m; } }); };
  window.GoRPGFxReal = { load, flip, spr, bit, chain, zap, hawk, ring, boom, bolt, kind, mark, FL, PR, ok: () => !!img('fr_props') };
})();
