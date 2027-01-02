/* 새 아바타(GoPup)를 사이트 곳곳(상점·내 방·게임·RPG·Skillcom Fight)의 아바타 자리에 연결 */
(function () {
  'use strict'; if (window.__OLD || !window.GoPup) return;
  const G = window.GoFig, U = window.GoPup, BASE = window.GOGO_BASE || '', AV = window.GoAvatar, PI = Math.PI, D = PI / 180, CELL = 112 / 27.4;
  const SETC = { sn: ['#E08A2C', '#FFE0A0'], fx: ['#F4F0E6', '#60E0E8'], js: ['#A8302A', '#F0C050'], qs: ['#3A3444', '#F0C050'], hs: ['#3A3A44', '#FF90C0'], on: ['#B83A32', '#F0C050'], wy: ['#2C4A8E', '#F0C050'], bf: ['#A8302A', '#F0C050'], cw: ['#6A3C98', '#F0C050'], wl: ['#8AC8D8', '#FFFFFF'], tm: ['#2E3566', '#F0C050'], hw: ['#C8D0E0', '#F0C050'], dw: ['#D8A840', '#7FC8FF'], yw: ['#EEEAF8', '#7A5AC8'], nh: ['#2A3A66', '#CFEFFF'], br: ['#9A2A3C', '#F0DCA8'], cr: ['#2F74D8', '#F0C050'], wh: ['#3FA878', '#E8F6D0'], sg: ['#6A4BC0', '#F0C050'], ui: ['#C83A3A', '#F6E0B0'], gy: ['#C86A9A', '#F6E0B0'], dr: ['#8A5A3A', '#F0C050'], sh: ['#3A6A9A', '#F0C050'], bk: ['#3A3A4C', '#C83A3A'], jr: ['#7A2A3A', '#F0C050'] };
  G.TOP.x_robe = { c: '#FFFFFF', sl: 0.88 };
  const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  /* 고화질 장비 그림 (avatar/gear/*.png) — 받는 중이면 null, 받은 뒤 다시 그림 */
  const GI = {}; let pend = 0;
  function gi(n) { let e = GI[n]; if (!e) { e = GI[n] = { im: new Image(), st: 0 }; e.im.onload = () => { e.st = 1; U.wake(); }; e.im.onerror = () => { e.st = 2; }; e.im.src = BASE + 'avatar/gear/' + n + '.webp?v=' + (window.GO_PUP_V || 1); } if (!e.st) pend++; return e.st === 1 ? e : null; }
  function gbox(e) { if (e.b) return e.b; const W = e.im.naturalWidth, H = e.im.naturalHeight, [c, x] = mkc(W, H); x.drawImage(e.im, 0, 0); const d = x.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (d[(y * W + i) * 4 + 3] > 40) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; } return (e.b = { ox: x0, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }); }
  // 갑옷마다 다른 값: bot = 아래 끝 높이 · cut = 어깨 조각 길이 · ps = 어깨 크기 · gem = [빛 색, 높이 비율]
  const ARO = { 5: { bot: 29, ps: 1.1 }, 6: { bot: 28, ps: 1.1, gem: ['#D8A0FF', 0.66] }, 7: { ps: 1.12 }, 8: { gem: ['#FFB040', 0.42], ps: 1.12 }, 9: { gem: ['#80B8FF', 0.6], ps: 1.14 }, 14: { gem: ['#60E0FF', 0.6] }, 15: { bot: 29, ps: 1.1 }, 16: { bot: 28, ps: 1, hw: 0.24, gem: ['#D8A0FF', 0.66] }, 17: { ps: 1.12, gem: ['#FFD070', 0.6] }, 18: { gem: ['#FF9030', 0.5], ps: 1.12 }, cr: { gem: ['#70FFE0', 0.6] }, JJ: { neck: 0.05, ps: 1.06, cut: 0.43 } };
  const SETB = new Set(['cr', 'wh', 'ui', 'gy', 'bk', 'dr', 'JJ', 'SH']);   // 뒷모습 그림(arb<이름>)이 따로 있는 세트 갑옷 (v419 · 전에는 앞그림 양끝을 붙여 가운데가 갈라져 보였음)
  const NATW = /^([kcj][1-4]|sn|fx|js|qs|hs|on|wy|bf|cw|wl|tm|hw|dw|yw|nh|br)$/, DSET = /^(sn|fx|js|qs|hs|on|wy|bf|cw|wl|tm|hw|dw|yw|nh|br)$/; 'sn|fx|js|qs|hs|on|wy|bf|cw|wl|tm|hw|dw|yw|nh|br'.split('|').forEach(k => { SETB.add(k); ARO[k] = { neck: 0.05, ps: 1.06 }; }); ARO.on.cut = 0.4; ARO.fx.cut = 0.43;   // DSET = 던전 세트 제 모습 (12/30)
  ['k', 'c', 'j'].forEach(a => [1, 2, 3, 4].forEach(i => { SETB.add(a + i); ARO[a + i] = { neck: 0.05, ps: 1.06 }; }));   // 조선·중국·일본 갑옷 (natgear.js · 12/27)
  const ARM = {}, V5 = /^(sn|fx|js|qs|hs|on|wy|bf|cw|wl|tm|hw|dw|yw|nh|br|cr|wh|JJ)$/;   // V5 = 몸통을 다섯 방향으로 따로 그린 갑옷 (avatar/gear/av_<이름>.webp · 비스듬히 볼 때 앞그림을 구겨 쓰지 않음)
  function armor(k, n) { if (ARM[k]) return ARM[k]; const a = gi('ar' + k), nb = n != null ? n : SETB.has(k) ? k : null, b = nb == null ? null : gi('arb' + nb); if (!a || (nb != null && !b)) return null; const v5 = V5.test(k) ? gi('av_' + k) : null; if (V5.test(k) && !v5 && GI['av_' + k].st !== 2) return null; const o = ARO[k] || {}; return (ARM[k] = Object.assign({ bot: 32 }, o, { v5: v5 && v5.im, f: G.arMeta(a.im, o), b: b ? G.arMeta(b.im, {}) : null })); }
  // 망토 색 (시즌 2 망토 아이템 · 선생님 12/24): 0~9 = 가죽…전설 · 10~18 = 정예 · 세트 · 고유(uq45…)
  const CLK = { 0: ['#8F5F38', '#D8B080'], 1: ['#B8743C', '#F0C890'], 2: ['#5E7A34', '#CFE86A'], 3: ['#8E9AB8', '#E8EEFA'], 4: ['#4A5064', '#FF9A3D'], 5: ['#6FC4E8', '#F4FDFF'], 6: ['#6E46B8', '#C8F0FF'], 10: ['#4E3A34', '#B09A78'], 11: ['#A0562C', '#FFD23F'], 12: ['#3E6A3A', '#9FE060'], 13: ['#6A7488', '#F0D060'], 14: ['#343A4C', '#FF7A30'], 15: ['#CFE8F8', '#FFFFFF'], uq45: ['#C8A050', '#7A5A24'], uq46: ['#F0F4FF', '#8AC8F0'], uq47: ['#3E6FD0', '#FFE080'], uk15: ['#E08A2C', '#3A2418'], um15: ['#3A2F8A', '#FFE45C'], up10: ['#C8302C', '#FFD23F'], ue11: ['#4A2C20', '#FFA040'], uc10: ['#24464C', '#B8F0E0'], 7: ['#EDEFF6', '#D9B050'], 8: ['#5A2424', '#FF8A30'], 9: ['#D9A93A', '#B8242E'], 16: ['#4A2A9A', '#F0C050'], 17: ['#F4EFE2', '#E6BE60'], 18: ['#5A1016', '#FF7A30'], cr: ['#1F4FA8', '#F0C860'], tm: ['#262C5E', '#D8B060'], hw: ['#1E2748', '#E8C060'], dw: ['#1C3A6E', '#D8E4F0'], yw: ['#4A3490', '#E8C870'], nh: ['#1F2C52', '#F2F6FC'], br: ['#7A1C2E', '#E8D8A8'], wh: ['#E4EEF8', '#D8B050'], dr: ['#8A1A22', '#F0C060'], bk: ['#1C2036', '#D8A850'], arJJ: ['#7A1420', '#F0C050'], sg: ['#3E1F86', '#F0B840'], ui: ['#EFE2C0', '#C8283A'], gy: ['#7FB8E6', '#F4FAFF'], arSH: ['#8E2A1E', '#F0C060'] };
  const GLW = { sn: '#FFB050', fx: '#60E0E8', js: '#FFB060', qs: '#B080FF', hs: '#FF90C0', on: '#FF5030', wy: '#60A0FF', bf: '#FF5040', cw: '#B070FF', wl: '#90E8F0', tm: '#FFE9A8', hw: '#FFE08A', dw: '#7FC8FF', yw: '#B8A8FF', nh: '#CFEFFF', br: '#FFD0A0', 5: '#7FD8FF', 6: '#B070FF', 7: '#FFF0B0', 8: '#FF6A20', 9: '#FFD040', 14: '#40D0FF', 15: '#60E0FF', 16: '#B060FF', 17: '#FFE080', 18: '#FF5020', cr: '#40B0FF', wh: '#70FFC0', sg: '#A070FF', ui: '#FF6060', gy: '#70C8FF', dr: '#FF6040', bk: '#FFC060', im: '#FFC860', king: '#FFD060' };
  // 손에 든 모습: len 길이 · gf 잡는 자리(위에서) · long 세워 듦 · two 두 손 · along 팔 방향 · flip 날을 앞으로
  const HANDW = { bw: { len: 64, gf: 0.5, flip: 1, long: 1, noTr: 1 }, sp: { len: 104, gf: 0.58, long: 1 }, ax: { len: 64, gf: 0.8, flip: 1 }, dg: { len: 49, gf: 0.8 }, gn: { len: 66, gf: 0.7, noTr: 1 }, bo: { len: 98, gf: 0.55, long: 1 }, db: { im: 'sw', len: 56, gf: 0.84, two: 1 }, md: { len: 104, gf: 0.62, long: 1 }, pg: { len: 82, gf: 0.72, long: 1 }, sr: { len: 27, gf: 0.5, noTr: 1 }, fs: { len: 24, gf: 0.62, two: 1, along: 1, noTr: 1 }, ks: { len: 62, gf: 0.62, flip: 1 }, fn: { len: 34, gf: 0.86 } };
  function look(av0, eq, hide) { const p0 = pend, r = look0(av0, eq, hide); r.pend = pend !== p0; return r; }
  function look0(av0, eq, hide) {
    const n = AV.normalize(av0), sk = AV.byId[n.skin], L = { g: n.g, hair: n.hair || 'h_short', top: n.top || 't_basic', bottom: n.bottom || 'b_jeans', skin: (sk && sk.color) || '#F9D3B0', hat: n.hat, face: n.face, back: n.back };
    if (L.skin.length !== 7) L.skin = '#F9D3B0'; const X = window.GoRPGData || window.__rpgD, P = window.__GoRPGParts;
    const I = X && X.ITEMS, T = X && X.TIER, gear = {};
    if (I && !hide && eq) {
      const w = o => o.worn || (I[o.base] || {}).worn, col = o => SETC[w(o)] || [T[o.tier].color, T[o.tier].gem];
      const a = I[eq.armor], b = I[eq.boots], h = I[eq.helmet], s = I[eq.weapon];
      if (a) { const X0 = ARS[a.id] || ARS[w(a)] || ARS[a.legend ? 9 : a.rare ? 10 + a.tier : a.tier]; L.top = X0.robe ? 'x_robe' : 'tl_armor'; L.topX = X0.robe ? Object.assign({ sl: 0.88, long: 5, fat: 1, vneck: '#FFFFFF', trim: X0.acc }, X0) : Object.assign({ belt: dkm(X0.c), glove: X0.lam ? '#5A5468' : dkm(X0.c, 0.8) }, X0); L.bottom = 'bl_school'; L.botX = { c: X0.pant || dkm(X0.c, 0.42) };
        const k0 = a.id === 'arJJ' ? 'JJ' : a.id === 'arSH' ? 'SH' : w(a) || (a.legend ? 9 : a.rare ? 10 + a.tier : a.tier), AR = armor(k0, typeof k0 === 'number' ? k0 : null); if (AR) { gear.ar = AR; Object.assign(L.topX, { metal: X0.robe ? 0 : 1, plate: 0, belt: undefined, belly: undefined }); } }
      const cp = I[eq.cape]; if (cp) { const ck = CLK[cp.base || cp.id] || CLK[cp.set] || CLK[cp.legend ? 9 : cp.rare ? 10 + cp.tier : cp.tier]; gear.cloak = { c: ck[0], t: ck[1] }; L.back = null; }   // 망토를 두르면 상점 등 장식(날개·가방) 대신 망토가 보임
      if (b && P) { const F = P.fig, one = v => F.wornBoots(b, v === 's' ? 's' : v, v === 's'), nm = { s: 'ic3_bt', f: 'ic3_btf', b: 'ic3_btb' }, n0 = F.nOfIt(b); gear.bt = {}; ['s', 'f', 'b'].forEach(v => { const o = one(v), im = o ? o.im : P.imgOk(nm[v]); if (im) gear.bt[v] = { im, b: F.swBox(im, o ? 0 : n0, o ? o.nm : nm[v]) }; }); if (b.id !== 'btYi') { const u = w(b) || n0, bn = { s: 'bt', f: 'btf', b: 'btb' }; ['s', 'f', 'b'].forEach(v => { const e = gi(bn[v] + u); if (e) gear.bt[v] = { im: e.im, b: gbox(e) }; }); } if (!gear.bt.s) delete gear.bt; }
      if (h && P && P.fig.hwImg) { const n0 = w(h) || P.fig.nOfIt(h), nw = NATW.test(n0), im = nw ? null : P.fig.hwImg(n0); const e2 = nw ? null : gi('hm' + n0); if (im || e2) gear.hm = { im: e2 ? e2.im : im, k: e2 ? 2 / 3 : 1, n: n0, fit: P.fig.HW_FIT[n0], open: ['sg', 'gy', 'jr'].includes(n0) }; const hv = gi('hv_' + n0); if (hv) gear.hm = Object.assign(gear.hm || { im: hv.im, k: 1, n: n0 }, { hv: hv.im, cut: nw ? 241 : 0 }); }   // hv = 머리에 맞춰 다섯 방향을 따로 그린 투구 (선생님 12/24)
      const wk = s && P && window.GoRPGWeapon && window.GoRPGWeapon.typeOf(s), WH = wk && HANDW[wk];
      if (WH) {   // 활·창·도끼… 새 무기 13종류 (weapons.js · 그림 avatar/gear/<종류><번호>.webp) · 쌍검은 검을 두 손에
        const n1 = P.fig.nOfIt(s), e4 = gi((WH.im || wk) + n1); if (e4) { const b4 = gbox(e4), gc = GLW[n1]; gear.wp = { im: e4.im, b: b4, len: WH.len, gf: WH.gf, staff: !!WH.long, pole: 1, two: WH.two, along: WH.along, flip: WH.flip, noTr: WH.noTr, tc: gc || '#BFE6FF' }; if (gc) { gear.wp.glow = gc; gear.wp.ga = 0.55; } }
      } else if (s && P) { const k = P.fig.wpPick(s); if (k.im) { const bx = P.fig.swBox(k.im, k.one ? 0 : P.fig.nOfIt(s), k.nm), st = s.look === 'staff'; gear.wp = { im: k.im, b: bx, len: st ? 74 : 60, gf: st ? 0.62 : 0.84, staff: st }; const W = bx.w * gear.wp.len / bx.h; if (W > 40) gear.wp.len *= 40 / W;
          const kd = st ? 'st' : 'sw', k1 = k.one ? (/king|holy/.test(k.nm) ? k.nm.replace('ic_', '').replace('_', '') : w(s) ? kd + w(s) : null) : kd + P.fig.nOfIt(s), e3 = (s.uq && gi(s.base || s.id)) || (k1 && gi(k1)); if (e3) { const b3 = gbox(e3); gear.wp.im = e3.im; gear.wp.b = b3; gear.wp.len = (st ? 78 : 66); const W3 = b3.w * gear.wp.len / b3.h; if (W3 > 44) gear.wp.len *= 44 / W3; }
          const gc = /holy/.test(k.nm) ? '#BDE8FF' : /king/.test(k.nm) ? null : GLW[w(s) || P.fig.nOfIt(s)]; if (gc) { gear.wp.glow = gc; gear.wp.ga = 0.62; } gear.wp.tc = gc || '#BFE6FF'; } }
    }
    return { L, gear };
  }
  const dkm = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => Math.round(v * (k || 0.6) + 12).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f(n >> 8 & 255) + f(n & 255); };
  const A = (c, acc, gem, o) => Object.assign({ c, acc, gem }, o);
  // 갑옷 색·무늬 (가방 아이콘에서 옮김) 0~9 = 가죽…전설 · 10~18 = 정예
  const ARS = { 0: A('#8F5F38', '#C9A06A', '#5E3A20'), 1: A('#D08A4E', '#F0B880', '#8A4F24'), 2: A('#7A5A3A', '#7FB048', '#CFE86A'), 3: A('#C3CBDD', '#8E9AB8', '#5C7FC8'), 4: A('#5F6578', '#9AA3B8', '#343A4C'), 5: A('#8FDDF5', '#E8FBFF', '#3FA8E0'), 6: A('#8E5FD6', '#E8B848', '#D8B8FF'), 7: A('#E9EEF8', '#D9B050', '#7FC8F0'), 8: A('#4A3A40', '#E8402A', '#FFC23A'), 9: A('#F0B93A', '#B87818', '#3F7CF0'),
    10: A('#4E4A50', '#A8A8B4', '#C04040'), 11: A('#C4703C', '#F0B870', '#E0344A'), 12: A('#6E4A2E', '#8DBB4A', '#F08AB0'), 13: A('#C9D1E2', '#E0B040', '#D8344A'), 14: A('#4A5064', '#8A94B0', '#3FD0F5'), 15: A('#7CCDF0', '#FFFFFF', '#FFFFFF'), 16: A('#7A48C8', '#F0C050', '#E8C8FF'), 17: A('#F1EFE6', '#E6BE60', '#F0A030'), 18: A('#3E343C', '#FF5A2A', '#FFD23F'),
    hw: A('#C2CAD8', '#D8A850', '', { lam: 1, belt: '#A8262E', pant: '#232C4C' }), dw: A('#26406E', '#E0B050', '', { lam: 1, belt: '#A8262E', pant: '#20305A' }), yw: A('#E8E6F2', '#D8A850', '', { lam: 1, belt: '#C89A3C', pant: '#3C2C70' }), nh: A('#26335A', '#E8EEF6', '', { belt: '#1C2644', long: 5, pant: '#222C4C' }), br: A('#8E2438', '#E8D8A8', '', { belt: '#E8D8B0', long: 5, pant: '#4A2A24' }),
    tm: A('#323A6C', '#D8A850', '', { lam: 1, belt: '#6A4028', long: 5, pant: '#23284A' }), sn: A('#26305A', '#E08A2C', '#FFD23F', { lam: 1, belt: '#8A4A1C', long: 5, pant: '#23263A' }), fx: A('#F4F0E6', '#D8A850', '#60E0E8', { lam: 1, belt: '#6A3C98', pant: '#E6DFD0' }), js: A('#3A3C48', '#D8A850', '', { lam: 1, belt: '#A8302A', pant: '#5A2426' }), qs: A('#24222A', '#D8A850', '', { lam: 1, belt: '#4A2A6A', pant: '#1E1C24' }), hs: A('#34343C', '#D8A850', '', { lam: 1, belt: '#7A4A2A', pant: '#2A2A32' }), on: A('#A82620', '#E0B050', '', { lam: 1, belt: '#2A2024', pant: '#2E1E22' }), wy: A('#2C4A8E', '#D8A850', '', { body: '#A9B2C4', lam: 1, belt: '#2C3E72', pant: '#26335C' }), bf: A('#2C2A30', '#D8A850', '', { lam: 1, belt: '#B0302A', pant: '#4A2024' }), cw: A('#2A2830', '#D8A850', '', { lam: 1, belt: '#6A3C98', pant: '#2E2440' }), wl: A('#EAF2F4', '#8AC8D8', '', { body: '#B8D4DC', belt: '#4A98B0', pant: '#CFE2E8' }),
    cr: A('#2F6FC8', '#E8B848', '#3DE0C0'), wh: A('#EEF3FA', '#D8A850', '#7FE8C0', { belt: '#7FD8C8' }), sg: A('#5E30A8', '#F0B840', '', { robe: 1, vneck: '#F0B840', belt: '#F0B840', hem: '#F0B840' }), ui: A('#F4E8C8', '#4A3A40', '', { robe: 1, vneck: '#C8283A', belt: '#C8283A', trim: '#4A4450', pant: '#E8D8B0', hem: '#C8283A' }), gy: A('#EFF6FC', '#5AA8E8', '', { robe: 1, vneck: '#7CC0F0', belt: '#3E3A80', trim: '#7CC0F0', pant: '#DDE8F4' }),
    dr: A('#B83A32', '#F0C060', '#F0C060', { lam: 1, belt: '#4A4A58', long: 5, pant: '#3A3440' }), bk: A('#343A52', '#D8A850', '#D8A850', { lam: 1, belt: '#7A5A30', long: 5, pant: '#23263A' }), arJJ: A('#A82A34', '#F0C050', '#50E0A0', { lam: 1, belt: '#5A2A30', long: 5, pant: '#3A2A34' }), arSH: A('#B83428', '#F0C060', '', { robe: 1, vneck: '#F6E0B0', belt: '#E0A840', hem: '#E0A840', pant: '#5A2A28' }) };
  // 조선·중국·일본 갑옷 (12/27): 소매·바지 색을 그림에 맞춤 (body = 소매와 다른 몸통 색)
  Object.assign(ARS, { k1: A('#F1ECDF', '#C8303A', '', { body: '#33477A', belt: '#C8303A', pant: '#E6DFCC' }), k2: A('#6A4A34', '#8A5A3A', '', { lam: 1, belt: '#6A4028', pant: '#4A3A34' }), k3: A('#8E2A2C', '#E0B050', '', { lam: 1, belt: '#2A3A66', pant: '#3A2A34' }), k4: A('#9A2230', '#F0C050', '#50E0A0', { body: '#C89038', lam: 1, belt: '#2E7A62', pant: '#5A1E28' }),
    c1: A('#A8403A', '#E8E0D0', '', { lam: 1, belt: '#7A4A2A', pant: '#6A3A30' }), c2: A('#2C3E72', '#D8A850', '', { lam: 1, belt: '#6A4428', pant: '#26335C' }), c3: A('#B03A34', '#F0C050', '', { body: '#A9AEBB', lam: 1, belt: '#D8A840', pant: '#6A2A2C' }), c4: A('#E8B83A', '#2A3A66', '', { lam: 1, belt: '#D8A030', pant: '#C89A30' }),
    j1: A('#3A5578', '#8A5A3A', '', { body: '#34363F', belt: '#7A4A30', pant: '#2C4260' }), j2: A('#2E3040', '#D8A850', '', { lam: 1, belt: '#2A3060', pant: '#22242E' }), j3: A('#8E2A2C', '#F0E8D8', '', { lam: 1, belt: '#2A2428', pant: '#3A2226' }), j4: A('#F2EEE4', '#D8A850', '', { lam: 1, belt: '#5AA8C8', pant: '#DCE6EC' }) });
  const mixD = c => { const n = parseInt(c.slice(1), 16), f = v => Math.round(v * 0.55 + 14).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f(n >> 8 & 255) + f(n & 255); };
  const sm = u => (u = Math.max(0, Math.min(1, u)), u * u * (3 - 2 * u));
  const seqP = (t, Q) => { let i = 0; while (i < Q.length - 1 && t > Q[i + 1][0]) i++; if (i === Q.length - 1) return Q[i][1]; return G.blend(Q[i][1], Q[i + 1][1], sm((t - Q[i][0]) / (Q[i + 1][0] - Q[i][0]))); };
  const M = (o) => Object.assign(G.REST(), o);
  const RB = st => st ? { p: 17, o: 13 } : { p: 62, o: 34 };
  const SA = () => ({ a: 14, o: 37, e: 52 });   // 지팡이 든 팔: 팔꿈치를 굽혀 손을 몸 앞에
  const R0P = st => { const p = G.REST(); p.bl = RB(st); if (st) p.arms[0] = SA(); return p; };
  // 휘두르기: 뒤로 들었다가 앞으로 벰
  const swing = (t, st) => seqP(t, [[0, R0P(st)],
    [0.3, M({ sx: -0.5, bl: { p: st ? -30 : -52, o: 18 }, lean: -5, twist: -24, arms: [{ a: 158, o: 16, e: 46 }, { a: 42, o: 16, e: 34 }], legs: [{ h: -14, o: 4, k: 12, t: 0 }, { h: 14, o: 4, k: 14, t: 4 }], lag: 1 })],
    [0.55, M({ sx: 1, bl: { p: 118, o: 4 }, lean: 13, twist: 26, arms: [{ a: 68, o: 2, e: 6 }, { a: -22, o: 18, e: 30 }], legs: [{ h: -22, o: 4, k: 10, t: -6 }, { h: 30, o: 4, k: 30, t: 0 }], lag: -2 })],
    [0.72, M({ sx: 1, bl: { p: 132, o: 4 }, lean: 11, twist: 22, arms: [{ a: 52, o: 2, e: 8 }, { a: -16, o: 18, e: 30 }], legs: [{ h: -20, o: 4, k: 10, t: -6 }, { h: 28, o: 4, k: 28, t: 0 }], lag: -1 })],
    [1, R0P(st)]]);
  // 찌르기(창술사): 창을 허리 뒤로 당겼다가 한 걸음 나가며 곧게 내지름
  const stab = (t, st) => seqP(t, [[0, R0P(st)],
    [0.26, M({ bl: { p: 86, o: 4, v: 0.62, g: 0.3 }, lean: -6, twist: -24, arms: [{ a: -40, o: 12, e: 98 }, { a: 62, o: 8, e: 34 }], legs: [{ h: -14, o: 4, k: 14, t: 0 }, { h: 16, o: 4, k: 20, t: 2 }], lag: 1.4 })],
    [0.44, M({ bl: { p: 90, o: 0, v: 0.62, g: 0.12 }, lean: 17, twist: 24, arms: [{ a: 88, o: 0, e: 2 }, { a: -36, o: 16, e: 16 }], legs: [{ h: -36, o: 4, k: 6, t: -10 }, { h: 44, o: 4, k: 44, t: 0 }], lag: -2.4 })],
    [0.66, M({ bl: { p: 90, o: 0, v: 0.62, g: 0.12 }, lean: 15, twist: 21, arms: [{ a: 84, o: 0, e: 5 }, { a: -32, o: 16, e: 18 }], legs: [{ h: -34, o: 4, k: 6, t: -9 }, { h: 42, o: 4, k: 42, t: 0 }], lag: -1.2 })],
    [1, R0P(st)]]);
  // 마법: 두 손을 앞으로 뻗음
  const cast = (t, st, wp) => seqP(t, [[0, R0P(st)],
    [0.22, M({ bl: { p: st ? 12 : 14, o: st ? 16 : 10 }, lean: -4, nod: -4, arms: [st ? { a: 70, o: 36, e: 40 } : { a: 88, o: 20, e: 34 }, { a: 66, o: 22, e: 34 }], legs: [{ h: -10, o: 5, k: 8, t: 0 }, { h: 10, o: 5, k: 10, t: 0 }], lag: 1 })],
    [0.42, M({ bl: { p: st ? 24 : 40, o: st ? 14 : 8 }, lean: 6, arms: [st ? { a: 78, o: 30, e: 6 } : { a: 84, o: 9, e: 3 }, { a: 78, o: 11, e: 5 }], legs: [{ h: -16, o: 5, k: 8, t: -4 }, { h: 20, o: 5, k: 22, t: 0 }], lag: -1.4 })],
    [0.78, M({ bl: { p: st ? 20 : 38, o: st ? 14 : 8 }, lean: 5, arms: [st ? { a: 76, o: 30, e: 8 } : { a: 82, o: 9, e: 5 }, { a: 75, o: 11, e: 7 }], legs: [{ h: -15, o: 5, k: 8, t: -4 }, { h: 18, o: 5, k: 20, t: 0 }], lag: -0.6 })],
    [1, R0P(st)]]);
  // 활: 활 든 팔을 뻗고 시위를 당겼다 놓음 · 총: 두 손으로 겨누고 쏘며 밀림 · 던지기 · 주먹(오른손, 왼손)
  const LG = [{ h: -16, o: 5, k: 8, t: -4 }, { h: 20, o: 5, k: 20, t: 0 }], up = { p: 2, o: 2 }, fw = { p: 88, o: 2, v: 0.4 };
  const bowP = (t, st) => seqP(t, [[0, R0P(st)],
    [0.2, M({ bl: up, lean: -2, twist: -10, arms: [{ a: 88, o: 6, e: 2 }, { a: 74, o: 2, e: 40 }], legs: LG, lag: 0.6 })],
    [0.5, M({ bl: up, lean: -5, twist: -18, arms: [{ a: 90, o: 6, e: 0 }, { a: 58, o: 26, e: 112 }], legs: LG, lag: 1 })],
    [0.58, M({ bl: { p: 8, o: 2 }, lean: 3, twist: -14, arms: [{ a: 88, o: 6, e: 0 }, { a: 40, o: 42, e: 84 }], legs: LG, lag: -1 })],
    [0.8, M({ bl: { p: 10, o: 2 }, lean: 1, twist: -10, arms: [{ a: 86, o: 6, e: 2 }, { a: 30, o: 34, e: 70 }], legs: LG, lag: -0.4 })],
    [1, R0P(st)]]);
  const gunP = (t, st) => seqP(t, [[0, R0P(st)],
    [0.18, M({ bl: fw, lean: 5, arms: [{ a: 70, o: 6, e: 26 }, { a: 78, o: -8, e: 8 }], legs: LG, lag: 0 })],
    [0.34, M({ bl: { p: 62, o: 2, v: 0.4 }, lean: -8, arms: [{ a: 78, o: 8, e: 44 }, { a: 88, o: -6, e: 26 }], legs: LG, lag: 1.6 })],
    [0.72, M({ bl: fw, lean: 3, arms: [{ a: 70, o: 6, e: 28 }, { a: 78, o: -8, e: 10 }], legs: LG, lag: 0 })],
    [1, R0P(st)]]);
  const throwP = (t, st) => seqP(t, [[0, R0P(st)],
    [0.24, M({ bl: { p: -20, o: 10 }, lean: -5, twist: -22, arms: [{ a: 140, o: 14, e: 70 }, { a: 48, o: 14, e: 24 }], legs: LG, lag: 1 })],
    [0.46, M({ bl: { p: 96, o: 0 }, lean: 12, twist: 24, arms: [{ a: 80, o: 0, e: 2 }, { a: -24, o: 18, e: 30 }], legs: LG, lag: -2 })],
    [0.72, M({ bl: { p: 100, o: 0 }, lean: 9, twist: 18, arms: [{ a: 66, o: 0, e: 6 }, { a: -18, o: 18, e: 30 }], legs: LG, lag: -1 })],
    [1, R0P(st)]]);
  const G0 = { a: 34, o: 10, e: 112 }, G1 = { a: 88, o: 0, e: 0 }, punch = (t, st) => seqP(t, [[0, R0P(st)],
    [0.14, M({ lean: 2, twist: -20, arms: [{ a: -6, o: 12, e: 120 }, G0], legs: LG, lag: 0.6 })],
    [0.32, M({ lean: 14, twist: 26, arms: [G1, G0], legs: LG, lag: -2 })],
    [0.5, M({ lean: 8, twist: 6, arms: [G0, { a: -6, o: 12, e: 120 }], legs: LG, lag: 0 })],
    [0.68, M({ lean: 14, twist: -26, arms: [G0, G1], legs: LG, lag: -2 })],
    [1, R0P(st)]]);
  const NEWP = { b: bowP, g: gunP, t: throwP, p: punch };
  const nzz = a => Math.atan2(Math.sin(a), Math.cos(a));
  // o = 캐릭터(걸음 wph·wamp · 방향) → 자세
  function poseOf(o, now, act, gear, seed, id12, bl) {
    const st = gear && gear.wp && gear.wp.staff, A = Math.min(1, o.wamp || 0), idle = G.idle(id12 != null ? id12 / 12 * 2 * PI / 2.1 : now / 1000 + (seed || 0)); if (id12 != null) idle.blink = bl ? 1 : 0; idle.bl = RB(st); if (st) { const q = SA(); q.a += (idle.arms[0].a - 2) * 0.4; idle.arms[0] = q; }
    let p = idle; if (A > 0.02) { const w = G.walk(o.wph || 0, 1.42); w.bl = st ? { p: 19, o: 13 } : { p: 74, o: 30 }; w.lean = 7; if (gear && gear.wp) { if (st) { const q = SA(); q.a += (w.arms[0].a - 6) * 0.18; w.arms[0] = q; } else w.arms[0].a = 6 + (w.arms[0].a - 6) * 0.5; } p = A > 0.98 ? w : G.blend(idle, w, sm(A)); }
    if (act && act.k === 'x') { const m = window.GoRPGCombo.pose(act, p); return A > 0.3 && !window.GoRPGCombo.own(act) ? Object.assign({}, m, { legs: p.legs, gnd: p.gnd }) : m; }   // 일반 공격 5콤보 (rpg/combo.js · 선생님 2027-01-01)
    if (act) { const q = NEWP[act.k] && gear && gear.wp ? NEWP[act.k](act.t, st) : act.k === 's' && gear && gear.wp && (!st || gear.wp.pole) ? stab(act.t, st) : act.k === 'a' && gear && gear.wp ? swing(act.t, st) : act.k === 'a' ? cast(act.t, st) : cast(act.t, st); const e = sm(Math.min(act.t, 1 - act.t) / 0.12);
      if (A > 0.3) { const m = G.blend(p, Object.assign({}, q, { legs: p.legs }), e); p = m; } else p = G.blend(p, q, e); if (gear && gear.wp && gear.wp.pole && act.k !== 'a' && act.k !== 'c') p.nf = 1; }
    return p;
  }
  function yawOf(o, now, tgt) { const dt = Math.min(0.1, (now - (o._yt || now)) / 1000); o._yt = now; if (o._yaw == null) o._yaw = tgt; o._yaw += nzz(tgt - o._yaw) * (1 - Math.exp(-dt * 13)); return o._yaw; }
  const tgtOf = (o, npc) => { if (o._keep != null) { if ((o.wamp || 0) > 0.05) o._keep = null; else return o._keep; } if (npc) return o.moving ? (o.face < 0 ? -PI / 2 : PI / 2) : (o.face < 0 ? -0.32 : 0.32); if (o.fx != null || o.fy != null) return Math.atan2(o.fx || 0, o.fy || 0); return o.view === 'b' ? PI : o.view === 's' ? (o.face < 0 ? -PI / 2 : PI / 2) : 0; };
  /* ── 한 번 그린 장면을 간직해 다시 씀 (렉 줄이기): 걸음 16장 · 숨쉬기 12장 · 동작 14장 × 8방향, 오래 안 쓴 것부터 버림 ── */
  const small = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent), CAP = (small ? 36 : 72) * 1e6 / 4, FC = new Map(); let px = 0, ms = 0, cnt = 0, budT = 0, budN = 0, lastR = 0, slow = 4; const FW = 150, FX = 188, FH = 160, FY = 26;   // FX = 무기를 들고 공격할 때의 너비 (150 이면 쭉 뻗은 칼끝이 잘림 · 가장 긴 월도가 가운데에서 90)
  const st = s => s <= 0.75 ? 1 : s <= 1.1 ? 1.5 : s <= 2 ? 2 : s <= 3 ? 3 : s <= 4 ? 4 : 6;
  function frame(R0, kL, kP, mk, yaw, s, o) {   // s = 화면 점/칸 · o._lf = 바로 전 장면(새 장면을 그릴 틈이 없으면 잠깐 대신)
    const q = st(s), d = U.dirOf(yaw), key = kL + '|' + kP + '|' + d + '|' + q; let f = FC.get(key); if (f) { FC.delete(key); FC.set(key, f); if (o) o._lf = f; return f; }
    const now = performance.now(); if (now - budT > 12) { budT = now; budN = 0; } if (o && o._lf && o._lf.kL === kL && !o._lf.dead && (budN > 7 || (slow > 9 && now - lastR < (o._act ? 32 : 60)))) return o._lf;   // 느린 기기: 새 장면은 0.06초에 한 장만
    const w = R0.gear.wp && o && o._act ? FX : FW, c = document.createElement('canvas'); c.width = Math.ceil(w * q); c.height = Math.ceil(FH * q); const x = c.getContext('2d'); x.setTransform(q, 0, 0, q, c.width / 2, (FH - FY) * q); const p0 = mk(); if (R0.gear.wp && p0.sx) slant(p0, d * PI / 4); if (p0.bl && p0.bl.v && !p0.hz) { const k = Math.max(0, Math.cos(d * PI / 2)) * p0.bl.v / 0.62; p0.bl = Object.assign({}, p0.bl, { o: p0.bl.o + 30 * k }); p0.arms[0].o += 22 * k; } if (R0.gear.wp && R0.gear.wp.staff && !p0.nf) staffFwd(p0, d * PI / 4); const J = U.draw(x, R0.L, p0, d * PI / 4, { gear: R0.gear, now, w }); const dt = performance.now() - now; budN += dt; ms += dt; cnt++; lastR = performance.now(); slow += (dt - slow) * 0.2;
    f = { c, w, kL, J, pend: J.pend || R0.pend, ok: J.ok }; if (!f.pend) { FC.set(key, f); px += c.width * c.height; while (px > CAP && FC.size > 8) { const [k0, v] = FC.entries().next().value; FC.delete(k0); px -= v.c.width * v.c.height + (v.sp || 0); v.c.width = 1; v.c.height = 1; v.dead = 1; } } else if (o && o._lf && !J.ok && !o._lf.dead) return o._lf; if (o && J.ok && !f.pend) o._lf = f; return f;
  }
  // v404 옆에서 보면 지팡이 머리가 얼굴을 가리던 것: 옆을 볼수록 손을 앞으로 내밀고 지팡이를 앞으로 기울임
  function staffFwd(p, yaw) { const s = Math.abs(Math.sin(yaw)), q = p.arms[0], k = s * Math.max(0, 1 - Math.max(0, q.a - 20) / 50); q.a += 40 * k; q.e -= 14 * k; if (p.bl) p.bl = Object.assign({}, p.bl, { p: p.bl.p + 14 * k });
    const dg = Math.sin(yaw) * Math.cos(yaw) * 2; if (dg > 0.1 && p.bl) { const w = dg * Math.max(0, Math.min(1, (118 - q.a) / 28)); p.bl.p += (Math.max(p.bl.p, 60) - p.bl.p) * w; p.bl.o += (-12 - p.bl.o) * w; } }   // v412
  function slant(p, yaw) { const k = Math.sin(yaw) * Math.cos(yaw) < -0.1 ? 0 : p.sx * Math.cos(yaw) ** 2; p.bl = Object.assign({}, p.bl, { o: p.bl.o - 52 * k }); p.arms[0].o -= 24 * k; }   // v412 앞·뒤 모습은 비스듬히 벰
  const blit = (c, f) => { if (f.dead) return; const a = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low'; const w = f.w || FW; c.drawImage(f.c, -w / 2, -(FH - FY), w, FH); c.imageSmoothingEnabled = a; };
  const scOf = c => { const m = c.getTransform(); return Math.hypot(m.a, m.b) || 1; };
  const LK = new WeakMap(); let lkN = 0; const keyL = R0 => { let k = LK.get(R0); if (!k) { k = [R0.L.g, R0.L.hair, R0.L.top, R0.L.bottom, R0.L.hat || '', R0.L.face || '', R0.L.back || ''].join() + (Object.keys(R0.gear).length ? '#' + (R0.gk || ++lkN) : ''); LK.set(R0, k); } return k; };
  const idleT = k => { const p = G.idle(k / 12 * 2 * PI / 2.1); p.blink = 0; return p; };
  // 걸음·숨쉬기·동작을 몇 장으로 나눈 이름표 → 같은 장면은 다시 그리지 않음
  function poseKey(o, now, act, gear, seed) {
    const sf = gear && gear.wp && gear.wp.staff, a = Math.min(1, o.wamp || 0), A = a > 0.85 ? 1 : a > 0.5 ? 0.66 : a > 0.12 ? 0.33 : 0, NP = A && A < 1 ? 8 : 16, ph = ((Math.round((o.wph || 0) / (2 * PI) * NP) % NP) + NP) % NP * (16 / NP), t = now / 1000 + (seed || 0) * 1.7, bl = !act && !A && t % 3.7 < 0.13 ? 1 : 0, id = Math.floor(t * 2.1 / (2 * PI) * 12) % 12, cx = act && act.k === 'x', ak = cx ? window.GoRPGCombo.key(act) : act ? act.k + Math.min(13, Math.floor(act.t * 14)) : '', k = (A ? 'w' + A + '_' + ph : 'i' + (act ? 0 : bl ? 0 : id)) + (bl ? 'b' : '') + ak;
    return [k, () => poseOf({ wph: ph / 16 * 2 * PI, wamp: A }, 0, cx ? window.GoRPGCombo.snap(act) : act && { k: act.k, t: (Math.min(13, Math.floor(act.t * 14)) + 0.5) / 14 }, gear, 0, act || bl ? 0 : id, bl)];
  }
  const eqKey = eq => eq ? ['weapon', 'helmet', 'armor', 'boots', 'cape'].map(k => eq[k] || '').join() + (window.GoRPGKingRoom ? 'K' : '') : '', LC = {};
  function lookC(av, eq, hide) { const n = AV.normalize(av), gk = hide ? '' : eqKey(eq), k = [n.g, n.hair, n.top, n.bottom, n.hat || '', n.face || '', n.back || '', gk].join('|'); let r = LC[k]; if (r && !r.pend) return r; r = look(av, eq, hide); r.gk = gk; if (!r.pend) LC[k] = r; return r; }
  // 쉬는 틈에 걷는 장면을 미리 그려 둠 (처음 걸을 때 끊기지 않게) — 내 캐릭터·친구만
  const WQ = []; let wOn = 0; const ric = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 9 }), 60));
  function warm(R0, s) { if (R0.wm === st(s) || R0.pend) return; R0.wm = st(s); if (WQ.length > 260) return; for (const d of [2, 6, 0, 4, 1, 7, 3, 5]) for (let i = 0; i < 16; i++) WQ.push([R0, i, d, s]); if (!wOn) { wOn = 1; ric(warmGo); } }
  function warmGo(dl) { let n = 0; while (WQ.length && (n++ === 0 || dl.timeRemaining() > 7) && n < 5) { const [R0, i, d, s] = WQ.shift(), [k, mk] = poseKey({ wph: i / 16 * 2 * PI, wamp: 1 }, 0, null, R0.gear, 0); if (!FC.has(keyL(R0) + '|' + k + '|' + d + '|' + st(s))) { budN = 0; frame(R0, keyL(R0), k, mk, d * PI / 4, s, null); } } if (WQ.length) ric(warmGo); else wOn = 0; }
  // v413 지금 자세 그대로의 한 색 그림자 (무기 강화 빛 번짐 · 돌진 잔상): 작은 그림으로 만들어 장면마다 하나씩만 간직
  function sil(o, col, r) {
    const f = o && o._lf; if (!f || f.dead) return null; const M = f.sil || (f.sil = {}), k = col + r; if (M[k]) return M[k];
    const [c, x] = mkc(Math.ceil((f.w || FW) * 0.75), Math.ceil(FH * 0.75)); for (let i = 0; i < (r ? 8 : 1); i++) { const a = i * PI / 4; x.drawImage(f.c, r * Math.cos(a), r * Math.sin(a), c.width, c.height); }
    x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); if (FC.size && !f.pend) { f.sp = (f.sp || 0) + c.width * c.height; px += c.width * c.height; } c._w = f.w || FW; return M[k] = c;
  }
  // x,y = 발 가운데 · h = 칸 그림 높이(drawEnt 와 같음)
  const silAt = (c, im, x, y, h, z) => { const s = h * 27.4 / 29 / 112 * (z || 1); const w = im._w || FW; c.drawImage(im, x - w / 2 * s, y - (FH - FY) * s, w * s, FH * s); };
  // 5콤보의 몸 움직임 (뛰기 · 공중제비 · 웅크림)
  const cbMv = (B, ya) => ({ tx: Math.sin(ya) * B.f, ty: Math.cos(ya) * B.f * 0.6 - B.j, rot: B.rot * (Math.sin(ya) < -0.01 ? -1 : 1) }), cbPut = (c, X, Y, a, q) => { c.translate(X, Y); if (a) { c.translate(0, -48); c.rotate(a); c.translate(0, 48); } if (q) c.scale(1 - q, 1 + q); };
  // 몸과 함께 움직일 그림(강화 빛 번짐 · 날개)에 같은 움직임을 줌 · x,y = 발 가운데
  function follow(c, o, act, x, y, h) { if (!act || act.k !== 'x') return; const B = window.GoRPGCombo.body(act), s = h * 27.4 / 29 / 112, m = cbMv(B, o._aim != null ? o._aim : o._yaw || 0); c.translate(x, y); c.scale(s, s); cbPut(c, m.tx, m.ty, m.rot, B.q); c.scale(1 / s, 1 / s); c.translate(-x, -y); }
  function drawEnt(c, o, f, x, y, h, now, act, npc) {
    // v404 마법·공격을 잇달아 쓰면 팔을 내렸다 다시 들지 않고 이어 감 · 멈춰 서서 쓴 뒤에는 그 방향을 계속 봄
    if (act) { if (o._as !== o._ps) { o._ch = o._ae && now - o._ae < 90 ? 1 : 0; o._as = o._ps; } o._ae = now; if (o._ch && act.k !== 'x') act = { k: act.k, t: 0.2 + 0.8 * act.t }; if (o._aim != null && (o.wamp || 0) <= 0.05) o._keep = o._aim; }
    o._act = act ? 1 : 0; o._jz = 0;   // v412 공격·마법은 짧아서 느린 기기에서도 장면을 더 자주 그림
    // x,y = 발 가운데 · h = 칸 그림 높이(29칸)
    const CB = act && act.k === 'x' ? window.GoRPGCombo.body(act) : null, R0 = lookC(f.av, f.eq, f.hide), s = h * 27.4 / 29 / 112, yaw = yawOf(o, now, act && o._aim != null ? o._aim : tgtOf(o, npc)) + (act && o._spin || 0) + (CB ? CB.sp : 0), rev = act && o._aim != null && (o.fx || o.fy) && Math.cos(o._aim - Math.atan2(o.fx || 0, o.fy || 0)) < -0.3, [kp, mk] = poseKey(rev ? { wph: -(o.wph || 0), wamp: o.wamp } : o, now, act, R0.gear, o.ph || 0);
    c.save(); c.translate(x, y); c.scale(s, s); const sc = scOf(c), F = frame(R0, keyL(R0), kp, mk, yaw, sc, o), J = F.J; if (act && act.k === 's') { const u = act.t, q = 7 * (u < 0.26 ? -0.35 * sm(u / 0.26) : u < 0.44 ? -0.35 + 1.35 * sm((u - 0.26) / 0.18) : u < 0.66 ? 1 : 1 - sm((u - 0.66) / 0.34)); c.translate(Math.sin(yaw) * q, Math.cos(yaw) * q * 0.6); }   // 찌를 때 몸도 한 걸음 앞으로
    if (CB) { o._jz = CB.j; const { tx, ty, rot } = cbMv(CB, yaw - CB.sp), ga = c.globalAlpha, put = (X, Y, a, q) => cbPut(c, X, Y, a, q);   // 뛰기 · 공중제비 · 웅크림
      if (CB.gh && slow < 9) { const H = o._gh || (o._gh = []), z = H[H.length - 1]; if (!z || now - z.t > 30) { H.push({ t: now, F, x: x + tx * s, y: y + ty * s, a: rot, q: CB.q }); if (H.length > 5) H.shift(); } }
      if (o._gh && o._gh.length) { o._gh = o._gh.filter(g => now - g.t < 170 && now >= g.t); const op = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; o._gh.forEach(g => { if (now - g.t < 20 || g.F.dead) return; c.save(); c.globalAlpha = ga * 0.34 * (1 - (now - g.t) / 170); put((g.x - x) / s, (g.y - y) / s, g.a, g.q); blit(c, g.F); c.restore(); }); c.globalCompositeOperation = op; c.globalAlpha = ga; }   // 잔상
      put(tx, ty, rot, CB.q); if (rot) o._tr = null; } else if (o._gh) o._gh = null;
    if (!npc && !F.pend) warm(R0, sc); blit(c, F);
    if (CB && (o._trS !== act.s || o._trW !== act.w)) { o._trS = act.s; o._trW = act.w; o._tr = null; }
    if (act && J.tip && !R0.gear.wp.noTr && (CB ? CB.tr > 0 : act.k === 'a' && act.t > 0.26 && act.t < 0.85)) { const Q = o._tr || (o._tr = []), z0 = Q[Q.length - 1]; if ((CB || act.t < 0.64) && (!z0 || z0[1] !== J.tip)) Q.push([J.grip, J.tip]); if (Q.length > 5) Q.shift();
      if (Q.length > 2) {   // v404 칼자국: 꺾인 선 대신 둥근 띠로 (점 사이를 곡선으로 이음)
        const E = Q.map(q => [[q[0][0] + (q[1][0] - q[0][0]) * 0.45, q[0][1] + (q[1][1] - q[0][1]) * 0.45], q[1]]), N = E.length, at = (i, j, u) => { const g = k => E[Math.max(0, Math.min(N - 1, k))][j], p = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1].map(d => 0.5 * (2 * p[1][d] + (p[2][d] - p[0][d]) * u + (2 * p[0][d] - 5 * p[1][d] + 4 * p[2][d] - p[3][d]) * u * u + (3 * p[1][d] - p[0][d] - 3 * p[2][d] + p[3][d]) * u * u * u)); };
        const K = 7, T = [], B = []; for (let i = 0; i < N - 1; i++) for (let k = 0; k < K; k++) { T.push(at(i, 1, k / K)); B.push(at(i, 0, k / K)); } T.push(E[N - 1][1]); B.push(E[N - 1][0]); const fade = CB ? CB.tr : Math.max(0, 1 - (act.t - 0.26) / 0.6);
        c.globalCompositeOperation = 'lighter'; c.fillStyle = R0.gear.wp.tc || '#AAE1FF'; c.strokeStyle = '#FFFFFF'; c.lineCap = 'round';
        for (let i = 1; i < T.length; i++) { const u = i / (T.length - 1); c.globalAlpha = 0.62 * u * u * fade; c.beginPath(); c.moveTo(T[i - 1][0], T[i - 1][1]); c.lineTo(T[i][0], T[i][1]); c.lineTo(B[i][0], B[i][1]); c.lineTo(B[i - 1][0], B[i - 1][1]); c.fill(); c.globalAlpha = 0.85 * u * fade; c.lineWidth = 0.3 + 1.7 * u; c.beginPath(); c.moveTo(T[i - 1][0], T[i - 1][1]); c.lineTo(T[i][0], T[i][1]); c.stroke(); }
      } } else o._tr = null;
    c.restore();
  }
  // 창·가방·빛 효과용 멈춘 그림 (예전과 같은 크기)
  const spC = {};
  function sprite(av, eq, hide, view) {
    const R0 = lookC(av, eq, hide), key = keyL(R0) + view; if (spC[key]) return spC[key];
    const k = 2, PAD = R0.gear.wp ? 9 * k : 0, [c, x] = mkc(18 * k + PAD * 2, 29 * k); x.translate(8.875 * k + PAD, 28.4 * k); { const z = window.GoAcc ? GoAcc.fit(R0.L, true, R0.gear.hm) : 1; x.scale(k / CELL * z, k / CELL * z); } const p = R0P(R0.gear.wp && R0.gear.wp.staff);
    const J = U.draw(x, R0.L, p, view === 'b' ? PI : view === 's' ? PI / 2 : 0, { gear: R0.gear }); if (!R0.pend && !J.pend) spC[key] = c; return c;
  }
  // v407 창에 크게 보이는 모습 (가방·스탯·캐릭터 고르기·계급 소개·이야기 장면): 크게 그려서 빈 곳을 잘라 냄. 그림을 받는 중이면 다 받은 뒤 cb 로 한 번 더
  const bgC = new Map();
  function big(av, eq, hide, cb) {
    const R0 = lookC(av, eq, hide), key = keyL(R0); if (bgC.has(key)) return bgC.get(key);
    const k = 3.4, [c, x] = mkc(150 * k, 160 * k); x.translate(75 * k, 134 * k); x.scale(k, k); const J = U.draw(x, R0.L, R0P(R0.gear.wp && R0.gear.wp.staff), 0, { gear: R0.gear });
    const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0; for (let j = 0; j < c.height; j += 2) for (let i = 0; i < c.width; i += 2) if (d[(j * c.width + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    if (x1 <= x0) { if (cb) U.wait(cb); return sprite(av, eq, hide); }
    const mid = 75 * k, hw = Math.max(mid - x0, x1 - mid) + 6, [o, ox] = mkc(hw * 2, y1 - y0 + 12); ox.drawImage(c, hw - mid, 6 - y0);   // 몸이 가운데에 오게 양쪽을 같은 너비로
    if (R0.pend || J.pend) { if (cb) U.wait(cb); } else { bgC.set(key, o); if (bgC.size > 12) bgC.delete(bgC.keys().next().value); } return o;
  }
  /* ── 사이트 곳곳의 아바타 (상점·머리 그림·내 방·오목 등) ── */
  const CROP = { full: [0, 0, 18, 29], bust: [1, 0, 16, 16], feet: [3.5, 23.9, 11, 5.3], torso: [2.4, 12.1, 13, 12], legs: [2.4, 17.2, 13, 12], back: [-2.2, 3.6, 22.2, 19.6] }, BGI = {};
  const bgOf = (av, cb) => { const u = AV.bgImg(av); if (!u) return null; const e = BGI[u] || (BGI[u] = (() => { const o = { im: new Image(), ok: 0 }; o.im.onload = () => { o.ok = 1; U.wake(); }; o.im.src = u; return o; })()); return e.ok ? e.im : (cb && U.wait(cb), null); };
  AV.draw = function (ctx, av, x, y, scale, opt) {
    opt = opt || {}; const [cx, cy, cw, ch] = CROP[opt.crop || 'full'], full = !opt.crop || opt.crop === 'full', R0 = lookC(av, null, true), v = opt.view, y0 = v === 'b' ? PI : v === 's' ? PI / 2 : 0, sm = ctx.imageSmoothingEnabled;
    const bg = opt.scene ? bgOf(av, opt.onBody) : null; if (bg) { const fw = 18 * scale, fh = 29 * scale, r = Math.max(fw / bg.naturalWidth, fh / bg.naturalHeight), sw = fw / r, sh = fh / r, k1 = sw / fw; ctx.imageSmoothingEnabled = true; ctx.drawImage(bg, (bg.naturalWidth - sw) / 2 + cx * scale * k1, (bg.naturalHeight - sh) / 2 + cy * scale * k1, cw * scale * k1, ch * scale * k1, x, y, cw * scale, ch * scale); }
    ctx.save(); if (!full) { ctx.beginPath(); ctx.rect(x, y, cw * scale, ch * scale); ctx.clip(); }
    { const z = window.GoAcc && (opt.fit || opt.crop === 'bust') && (full || opt.crop === 'bust') ? GoAcc.fit(R0.L, full) : 1, by = full ? 28.4 : 16; ctx.translate(x + (8.875 - cx) * scale, y + (by - cy + (28.4 - by) * z) * scale); ctx.scale(scale / CELL * z, scale / CELL * z); }
    let F; if (opt.walk != null || opt.breathe) { const [k, mk] = poseKey({ wph: opt.walk || 0, wamp: opt.walk != null ? (opt.amp == null ? 1 : opt.amp) : 0 }, performance.now(), null, null, 0); F = frame(R0, keyL(R0), k, mk, y0, scOf(ctx), opt.hold || null); }
    else F = frame(R0, keyL(R0), v === 'z' ? 'z' : 'r', v === 'z' ? () => Object.assign(G.REST(), { blink: 1 }) : G.REST, y0, scOf(ctx), opt.hold || null);
    blit(ctx, F); ctx.restore(); ctx.imageSmoothingEnabled = sm; if (F.pend && opt.onBody) U.wait(opt.onBody); return !F.pend;
  };
  let pn = 0; const PT = new WeakMap();
  AV.paint = function (cv, av, opt) {
    opt = opt || {}; const [, , cw, ch] = CROP[opt.crop || 'full'], s = opt.scale || 4, id = ++pn; PT.set(cv, id); cv.width = cw * s * 2; cv.height = ch * s * 2; if (!opt.keepCss) { cv.style.width = cw * s + 'px'; cv.style.height = ch * s + 'px'; cv.style.marginLeft = cv.style.marginRight = ''; }
    const c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); if (opt.bg) { c.fillStyle = opt.bg; c.fillRect(0, 0, cw * s, ch * s); }
    AV.draw(c, av, 0, 0, s, Object.assign({ fit: 1 }, opt, { onBody: () => { if (PT.get(cv) === id) { if (opt.onBody) opt.onBody(); else AV.paint(cv, av, opt); } } }));
  };
  AV.paintAll = root => (root || document).querySelectorAll('canvas[data-avatar]').forEach(c => { let av = {}; try { av = JSON.parse(c.dataset.avatar || '{}'); } catch (e) { /* noop */ } AV.paint(c, av, { scale: +c.dataset.scale || 3, crop: c.dataset.crop || 'full', view: c.dataset.view || undefined, bg: c.dataset.bg || null, keepCss: c.hasAttribute('data-keepcss'), scene: c.hasAttribute('data-scene') }); });
  AV.legoPre = g => BASE + 'avatar/pup/pre_' + (g === 'f' ? 'f' : 'm') + '.png?v=' + (window.GO_PUP_V || 1);
  // 예전 몸 그림 칸(72×116)을 쓰던 곳 → 네 배 고운 새 그림 (배경 투명)
  const BC = {}; AV.useBody = () => true;
  AV.bodyCanvas = function (av, view, cb) { if (view === 'z') av = Object.assign({}, AV.normalize(av), { hat: null, face: null, back: null });   /* 잘 때는 모자·안경·가방을 벗음 */ const R0 = lookC(av, null, true), k = keyL(R0) + view; if (BC[k]) return BC[k]; const q = 4, [c, x] = mkc(72 * q, 116 * q); x.scale(4 * q, 4 * q); const ok = AV.draw(x, av, 0, 0, 1, { view, onBody: cb }); if (!ok) return null; return (BC[k] = c); };
  AV.preload = function (av) { if (av) ['f', 's', 'b'].forEach(v => AV.bodyCanvas(av, v)); };
  // 의자에 옆으로 앉은 모습 (원점 = 앉는 면 위 엉덩이, 오른쪽을 봄 · k = 1칸 크기)
  AV.sit = function (c, av, k, view) { const R0 = lookC(av, null, true); c.save(); c.scale(k / CELL, k / CELL); c.translate(0, 13 - 5); const F = frame(R0, keyL(R0), 'sit', U.ACT.sit, view === 's' ? PI / 2 : view === 'd' ? PI / 4 : 0, scOf(c), null); blit(c, F); c.restore(); return !F.pend; };
  /* 운동 경기 (격투·배구·테니스): 자세 이름 → 관절 동작. 자세가 바뀌면 0.1초 동안 이어 줌 */
  const FS = new Map(), HX = x => (x - 9) * CELL, HY = y => (28.4 - y) * CELL, RP = o => Object.assign(G.REST(), o), A0 = U.ACT, ease = v => v * v * (3 - 2 * v);
  // 동작 = [시작한 뒤 밀리초, 관절 자세] 를 이어 감 (v404: 한 자세로 멈춰 있지 않고 준비 → 치기 → 마무리)
  const P_ = {
    pw: RP({ lean: 2, twist: -20, arms: [{ a: -8, o: 14, e: 104 }, { a: 52, o: 10, e: 96 }], legs: [{ h: -16, o: 4, k: 14, t: -4 }, { h: 24, o: 4, k: 30, t: 0 }] }),
    kw: RP({ lean: -7, twist: 6, arms: [{ a: 20, o: 18, e: 80 }, { a: 48, o: 12, e: 92 }], legs: [{ h: 78, o: 3, k: 98, t: 0 }, { h: 3, o: 4, k: 14, t: 0 }], nod: 4 }),
    s1: RP({ lean: 13, twist: 22, gnd: 0, arms: [{ a: 112, o: 5, e: 6 }, { a: 22, o: 14, e: 40 }], legs: [{ h: -6, o: 3, k: 52, t: -28 }, { h: 16, o: 3, k: 40, t: -24 }], nod: 6, lag: -2 }),
    s2: RP({ lean: 17, twist: 30, gnd: 0, arms: [{ a: 44, o: 2, e: 14 }, { a: -14, o: 16, e: 34 }], legs: [{ h: 10, o: 3, k: 40, t: -22 }, { h: 8, o: 3, k: 34, t: -20 }], nod: 8, lag: -1 }),
    t0: RP({ lean: 5, arms: [{ a: 96, o: 8, e: 62 }, { a: 108, o: 8, e: 58 }], legs: [{ h: 24, o: 6, k: 46, t: 0 }, { h: 4, o: 6, k: 38, t: 0 }], nod: -12 }),
    t1: RP({ lean: 2, arms: [{ a: 118, o: 7, e: 3 }, { a: 127, o: 7, e: 3 }], legs: [{ h: 5, o: 5, k: 6, t: -6 }, { h: -7, o: 5, k: 8, t: -10 }], nod: -14, lag: 1.4 }),
    ht: RP({ lean: -24, twist: -14, arms: [{ a: 74, o: 26, e: 18 }, { a: 46, o: 32, e: 24 }], legs: [{ h: 34, o: 5, k: 14, t: 14 }, { h: -16, o: 5, k: 22, t: -6 }], nod: 22, lag: 2.4 })
  };
  const SEQ = { punch: [[0, () => P_.pw], [70, A0.punch]], kick: [[0, () => P_.kw], [90, A0.kick], [340, A0.kick], [440, () => P_.kw]], guard: [[0, A0.guard]], jump: [[0, A0.jump]], hit: [[0, () => P_.ht], [150, () => P_.ht], [300, A0.hit]],
    leap: [[0, A0.jump], [130, A0.jump], [300, A0.spike]], spike: [[0, A0.spike], [60, () => P_.s1], [130, () => P_.s1], [240, () => P_.s2]], toss: [[0, () => P_.t0], [80, () => P_.t1], [200, () => P_.t1], [330, () => P_.t0]] };
  const seqAt = (Q, t) => { let i = 0; while (i < Q.length - 1 && Q[i + 1][0] <= t) i++; const a = Q[i], b = Q[i + 1]; return b ? G.blend(a[1](), b[1](), ease((t - a[0]) / (b[0] - a[0]))) : a[1](); };
  const runP = (ph, A, back) => { const w = G.walk(ph, 1.25); w.lean = back ? -2 : 9; w.arms.forEach(m => { m.a = m.a * 0.9 + 6; m.e += 46; }); return A < 1 ? G.blend(G.REST(), w, A) : w; };
  // 같은 옷을 입은 두 사람이 있어도 섞이지 않게: 옷이 같은 상태들 가운데 방금 있던 자리와 가장 가까운 것을 씀
  function fState(kL, x, y, scale, now) {
    let L = FS.get(kL); if (!L) { FS.set(kL, L = []); if (FS.size > 16) FS.delete(FS.keys().next().value); }
    for (let i = L.length - 1; i >= 0; i--) if (now - L[i].n > 2500) L.splice(i, 1);
    let S = null, d0 = 24 * scale; L.forEach(q => { if (now - q.n < 3) return; const d = Math.hypot(q.x - x, q.y - y); if (d < d0) { d0 = d; S = q; } });
    if (!S) { S = { x, y, n: now - 16, c: null, t: now, ct: -1e9, w: null, wt: -1e9, am: 0, ph: 0, sp: 0, o: {} }; L.push(S); } return S;
  }
  AV.fighter = function (ctx, av, pose, x, y, scale, face, alpha, walk, hand) {
    const R0 = lookC(av, null, true), now = performance.now(), kL = keyL(R0), S = fState(kL, x, y, scale, now), dt = Math.min(0.1, Math.max(0.001, (now - S.n) / 1000)), Q = SEQ[pose], c = Q ? pose : 'mv';
    if (walk != null && walk !== S.w) S.wt = now; S.w = walk;
    const go = !Q && walk != null && now - S.wt < 150, dx = x - S.x; S.am += ((go ? 1 : 0) - S.am) * (1 - Math.exp(-dt * 15)); S.sp += (Math.min(3.1, Math.max(1.9, Math.abs(dx) / dt / (26 * scale))) - S.sp) * (1 - Math.exp(-dt * 8)); if (go && Math.abs(dx) > 0.2) S.bk = dx * (face || 1) < 0;
    S.ph = (S.ph + (S.bk ? -1 : 1) * S.sp * dt * 2 * PI + 2 * PI) % (2 * PI); S.x = x; S.y = y; S.n = now;
    let k, mk;
    if (Q && !(hand && pose === 'guard')) { const u = Math.floor(Math.min(Q[Q.length - 1][0], now - (S.c === c ? S.t : now)) / 33); k = 'A' + pose + u; mk = () => seqAt(Q, u * 33 + (u * 33 + 33 > Q[Q.length - 1][0] ? 33 : 0)); }
    else { const am = S.am > 0.85 ? 1 : S.am > 0.5 ? 0.66 : S.am > 0.15 ? 0.33 : 0; if (am) { const i = Math.round(S.ph / (2 * PI) * 16) % 16, bk = S.bk; k = 'R' + am + '_' + i + (bk ? 'b' : ''); mk = () => runP(i / 16 * 2 * PI, am, bk); }
      else { const i = Math.floor(now / 1000 * 2.1 / (2 * PI) * 12) % 12, h = !!hand; k = 'I' + i + (h ? 't' : ''); mk = () => { const p = idleT(i); if (h) { p.legs = A0.idle().legs; p.lean = 4; } return p; }; } }
    if (S.c !== c) { if (S.c) { S.fk = S.k; S.fm = S.m; S.ct = now; } S.c = c; S.t = now; }
    const v = Math.ceil((now - S.ct + 1) / 30); if (S.fm && v < 4) { const f0 = S.fm, m0 = mk; k = S.fk + '>' + k + '@' + v; mk = () => G.blend(f0(), m0(), [0, 0.35, 0.65, 0.88][v]); } S.k = k; S.m = mk;
    if (hand) { const m0 = mk; k += 'h' + Math.round(hand[0] * 3) + '_' + Math.round(hand[1] * 3); mk = () => { const p = m0(); p.hand = { i: 0, at: [-6, HY(hand[1]), HX(hand[0])] }; return p; };
      const m = U.solve(mk()).arms[0], ex = m.W[2] - m.E[2], ey = m.W[1] - m.E[1], el = Math.hypot(ex, ey) || 1; AV.handAt = [(m.W[2] + ex / el * 3.6) / CELL + 9, 28.4 - (m.W[1] + ey / el * 3.6) / CELL]; }   // v412 라켓을 붙일 손 자리
    ctx.save(); if (alpha != null) ctx.globalAlpha = alpha; ctx.translate(x, y); if (face < 0) ctx.scale(-1, 1); ctx.scale(scale / CELL, scale / CELL); const F = frame(R0, kL, k, mk, PI / 2, scOf(ctx), S.o);
    if (pose === 'hit' && !F.pend && now - S.t < 320 && Math.floor((now - S.t) / 55) % 2 === 0) { if (!F.fl) { const [c2, z] = mkc(F.c.width, F.c.height); z.drawImage(F.c, 0, 0); z.globalCompositeOperation = 'source-atop'; z.fillStyle = 'rgba(255,255,255,.55)'; z.fillRect(0, 0, c2.width, c2.height); F.fl = { c: c2, w: F.w }; } blit(ctx, F.fl); } else blit(ctx, F);
    ctx.restore();
  };
  /* 마법사 체스(12/25): 요술 지팡이를 손에 쥐고 체스판 쪽을 비스듬히 봄.
   * castT = 명령을 시작한 뒤 지난 초(없으면 null) · 돌려주는 값 = 지팡이 끝 자리(화면 칸) 또는 null */
  let WND = null; const wandIm = () => { if (WND) return WND; const [c, x] = mkc(40, 240); x.lineCap = 'round'; x.lineJoin = 'round';
    const body = (w, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(20 - w * 0.36, 8); x.quadraticCurveTo(20 - w * 0.62, 110, 20 - w * 0.62, 170); x.lineTo(20 + w * 0.62, 170); x.quadraticCurveTo(20 + w * 0.62, 110, 20 + w * 0.36, 8); x.fill(); }; body(17, '#2A1408'); body(10, '#A9682F'); x.strokeStyle = '#E0A862'; x.lineWidth = 2; x.beginPath(); x.moveTo(19, 14); x.quadraticCurveTo(17, 100, 17, 164); x.stroke();
    const knob = (y, rx, ry, a, b) => { x.fillStyle = '#2A1408'; x.beginPath(); x.ellipse(20, y, rx + 3, ry + 3, 0, 0, 7); x.fill(); x.fillStyle = a; x.beginPath(); x.ellipse(20, y, rx, ry, 0, 0, 7); x.fill(); x.fillStyle = b; x.beginPath(); x.ellipse(20 - rx * 0.35, y, rx * 0.28, ry * 0.7, 0, 0, 7); x.fill(); };
    knob(196, 9, 26, '#6B3A18', '#B9783E'); knob(170, 12, 6, '#F2B63C', '#FFE9A8'); knob(222, 11, 9, '#F2B63C', '#FFE9A8'); return (WND = { im: c, b: { ox: 0, x: 0, y: 0, w: 40, h: 240 }, len: 48, gf: 0.8 }); };
  const wzP = (i, u) => {   // u = 0 쉼(지팡이를 세워 듦) → 1 앞으로 뻗어 가리킴
    const p = idleT(i), a = p.arms[0], b = p.arms[1]; p.arms = [{ a: 34 + (a.a - 2) * 0.5, o: 10, e: 38 + (a.e - 12) }, { a: b.a - 4, o: 15, e: b.e + 12 }]; p.bl = { p: 52, o: -4 }; if (!u) return p;
    const q = M({ lean: 7, twist: 16, arms: [{ a: 86, o: 6, e: 6 }, { a: -20, o: 22, e: 34 }], legs: [{ h: -16, o: 5, k: 8, t: -4 }, { h: 18, o: 5, k: 20, t: 0 }], bl: { p: 80, o: 0 }, nod: -3, lag: -1 }), r = M({ lean: -5, twist: -14, arms: [{ a: 78, o: 26, e: 62 }, { a: 20, o: 18, e: 30 }], bl: { p: 10, o: 40 }, lag: 1 }); return u < 0 ? G.blend(p, r, -u) : G.blend(p, q, u); };
  // 3D 장기(12/26): 지팡이 대신 편 깃발(초 = flagC 초록 · 한 = flagH 빨강)
  const FLG = {}; const flagIm = k => { if (FLG[k]) return FLG[k]; const [c, x] = mkc(320, 300), g = k === 'flagC', a = g ? '#149A5E' : '#DE2836', b = g ? '#08593A' : '#8C0F1E'; x.lineJoin = x.lineCap = 'round'; x.translate(140, 0);   // 깃대가 그림 한가운데 = 손 자리
    x.strokeStyle = '#2A1408'; x.lineWidth = 17; x.beginPath(); x.moveTo(20, 24); x.lineTo(20, 288); x.stroke(); x.strokeStyle = '#A9682F'; x.lineWidth = 9; x.stroke(); x.strokeStyle = '#E0A862'; x.lineWidth = 2; x.beginPath(); x.moveTo(18, 30); x.lineTo(18, 284); x.stroke();
    const p = () => { x.beginPath(); x.moveTo(24, 34); x.quadraticCurveTo(70, 22, 104, 50); x.quadraticCurveTo(130, 70, 160, 62); x.quadraticCurveTo(128, 92, 112, 112); x.quadraticCurveTo(70, 140, 24, 142); x.closePath(); }; p(); x.strokeStyle = '#2A0C08'; x.lineWidth = 9; x.stroke(); const q = x.createLinearGradient(24, 30, 120, 140); q.addColorStop(0, a); q.addColorStop(1, b); x.fillStyle = q; x.fill(); x.save(); p(); x.clip(); x.strokeStyle = '#F6C85A'; x.lineWidth = 12; x.stroke(); x.restore();
    x.fillStyle = '#FFEDB4'; x.beginPath(); x.arc(66, 86, 22, 0, 7); x.fill(); x.fillStyle = b; x.beginPath(); x.arc(66, 86, 11, 0, 7); x.fill(); x.fillStyle = '#F6C85A'; x.strokeStyle = '#2A1408'; x.lineWidth = 4; x.beginPath(); x.moveTo(20, 2); x.lineTo(31, 22); x.lineTo(20, 32); x.lineTo(9, 22); x.closePath(); x.fill(); x.stroke();
    return (FLG[k] = { im: c, b: { ox: 0, x: 0, y: 0, w: 320, h: 300 }, len: 66, gf: 0.8 }); };
  AV.wizard = function (ctx, av, x, y, scale, castT, hold, item) {
    const B0 = lookC(av, null, true), wk = item ? 'wz_' + item : 'wz', R0 = B0[wk] || (B0[wk] = { L: B0.L, gear: { wp: item ? flagIm(item) : wandIm() }, pend: B0.pend }); if (!B0.pend) R0.pend = 0; const now = performance.now();
    const t = castT == null ? 9 : castT, u = t < 0.18 ? -sm(t / 0.18) : t < 0.32 ? -1 + 2 * sm((t - 0.18) / 0.14) : t < 0.85 ? 1 : t < 1.2 ? 1 - sm((t - 0.85) / 0.35) : 0, i = u ? 0 : Math.floor(now / 1000 * 2.1 / (2 * PI) * 12) % 12, n = Math.round(u * 8);
    ctx.save(); ctx.translate(x + 9 * scale, y + 28.4 * scale); ctx.scale(scale / CELL, scale / CELL); const F = frame(R0, keyL(R0) + '#' + (item || 'wand'), 'Z' + i + '_' + n, () => wzP(i, n / 8), PI / 4, scOf(ctx), hold || null); blit(ctx, F); ctx.restore();
    const T = F.J && F.J.tip; return T ? [x + (9 + T[0] / CELL) * scale, y + (28.4 + T[1] / CELL) * scale] : null;
  };
  // Skillcom Fight: 카메라를 보는 판 한 장에 아무 방향이나
  function billboard(THREE, avatar, tint) {
    const grp = new THREE.Group(), N = 448, UU = 160, K = 1.8 * 27.4 / 29 / 112, [cv, x] = mkc(N, N), tex = new THREE.CanvasTexture(cv); if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    let R1 = lookC(avatar, null, true), KP = null; const W = UU * K, FT = 12, m = new THREE.Mesh(new THREE.PlaneGeometry(W, W), new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.38, color: 0xb8b8b8, transparent: true, alphaTest: 0.35 })); m.position.y = W / 2 - FT * K; m.castShadow = true; grp.add(m);
    const o = { wph: 0, wamp: 0 }; let act = null, last = -1e9, dead = false, yaw = 0, won = false;
    const paint = now => { const dt = Math.min(0.1, (now - last) / 1000); last = now; let p; const air = grp.position.y > 0.12 && !dead;
      o.wamp += ((o.go ? 1 : 0) - o.wamp) * (1 - Math.exp(-dt * 12)); if (act && (now - act.t0) / act.d >= 1) act = null;
      const a = act ? { k: 'c', t: (now - act.t0) / act.d } : null; const av0 = act && act.k !== 'hit' ? a : null; KP = !air && !o.j && !dead && !won && !(act && act.k === 'hit') ? poseKey(o, now, av0, null, 0) : null; if (!KP) p = poseOf(o, now, av0, null, 0);
      if (air && !act) { o.j = Math.min(1, (o.j || 0) + dt * 9); KP = null; if (!p) p = poseOf(o, now, null, null, 0); } else o.j = Math.max(0, (o.j || 0) - dt * 9); if (o.j && p) p = G.blend(p, G.ACT.jump(), sm(o.j));
      if (act && act.k === 'hit') p = G.blend(p, G.ACT.hit(), sm(Math.min(a.t / 0.25, (1 - a.t) / 0.5))); if (dead) p = G.blend(G.REST(), G.ACT.hit(), 0.6);
      if (won) { const w = now / 240; p = M({ arms: [{ a: 168 + 8 * Math.sin(w), o: 16, e: 14 }, { a: 168 - 8 * Math.sin(w), o: 16, e: 14 }], nod: -6 }); }
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, N, N); const s = N / UU; x.setTransform(s, 0, 0, s, N / 2, N - FT * s); if (KP) blit(x, frame(R1, keyL(R1), KP[0], KP[1], yaw, s, o)); else U.draw(x, R1.L, p, yaw);
      if (tint) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = tint; x.globalAlpha = 0.12; x.fillRect(0, 0, N, N); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; } tex.needsUpdate = true; };
    grp.userData.walk = ph => { o.go = ph != null; if (ph != null) o.wph = ph; };
    grp.userData.act = k => { if (k === 'die') { dead = true; return; } if (k === 'win') { won = true; return; } const now = performance.now(); if (k === 'hit' && act && act.k !== 'hit') return; act = { k, t0: now, d: k === 'hit' ? 320 : 520 }; };
    grp.userData.bill = (yw, cx, cz, dd) => { const dx = cx - grp.position.x, dz = cz - grp.position.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, fx = -Math.sin(yw), fz = -Math.cos(yw); yaw = Math.atan2(fx * uz - fz * ux, fx * ux + fz * uz); dead = dd; grp.rotation.set(dd ? -PI / 2 : 0, Math.atan2(ux, uz), 0, 'YXZ'); const now = performance.now(); if (now - last > 30) paint(now); };
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })); sh.rotation.x = -PI / 2; sh.position.y = 0.01; grp.add(sh); grp.userData.body = m; paint(performance.now()); return grp;
  }
  window.GoFigB = { look, drawEnt, follow, sil, silAt, sprite, big, billboard, fighter: AV.fighter, stat: () => ({ n: cnt, ms: ms / cnt, keep: FC.size, mb: px * 4 / 1e6 }) };
  { let n = 0, last = ''; const iv = setInterval(() => { const u = window.GameHub && window.GameHub.user; if (u && u.avatar) { const k = JSON.stringify(u.avatar); if (k !== last) { last = k; AV.preload(u.avatar); } } if (++n > 60) clearInterval(iv); }, 500); }
})();
