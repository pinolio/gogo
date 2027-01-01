/* =========================================================
 * skillcom RPG — 시즌별 융합 스킬 (선생님 2027-01-01 14:21~14:58)
 *  「시즌별로 융합 스킬을 다르게 해서 다양성을 · 스승 스킬만 빼고 모든 스킬이 재료 · 지금까지의 융합은 게임에서 없애되 버리지 않음 · 같은 부직업끼리의 융합도」
 *  한 시즌 225가지 = 무기 105 (무기마다 7) + 전직 30 + 부직업과 무기 45 + 같은 부직업 45 → 한 사람이 14개 가운데 셋을 골라 Q W E 에
 *  표 = seasonfuse_2.js (T[2]) · 움직임 = seasonfuse2.js, seasonfuse2b.js, seasonfuse2c.js (window.GoRPGSeasonMoves[2]) → wpskill.js 가 씀
 *
 *  스킬 id = 'fu:<시즌>.<열쇠>' : fu:2.sw0 (무기) · fu:2.j.sw0 (전직) · fu:2.s.herb00 (부직업과 무기) · fu:2.d.herb00 (같은 부직업)
 *   부직업 융합은 든 무기의 모습을 따름 → 다른 사람에게 보낼 때만 뒤에 @무기 를 붙임 (fu:2.s.herb00@sw)
 *  새 시즌 만들기: 목록 txt 를 새로 씀 → 표만들기.js → seasonfuse3*.js 움직임 → index.html·sw.js 에 더하고 아래 CUR 를 3 으로. 지난 시즌 융합은 저절로 빠지고 s.fuOld 에 적힘
 *  지난 융합(시즌 없는 'fu:a+b')을 다시 쓰기: gogo-work 보관/지난융합_v598/0_되살리는법.md
 * ========================================================= */
(function () {
  'use strict';
  const CUR = 2, T = window.GoRPGSeasonT || {}, D = window.GoRPGData, SB = window.GoRPGSubSkill, BOOK = window.GoRPGBook, WP = window.GoRPGWeapon;
  const RE = /^fu:(\d+)\.([\w.]+)(?:@(\w\w))?$/, RATE = 4.6, UK = { '한 적': 1.15, 여럿: 1, 묶기: 0.85, 움직이기: 0.9, 버티기: 0.8 }, r1 = v => Math.round(v * 10) / 10;
  const FAR = { bw: 1, gn: 1, sr: 1, st: 1, fn: 1 }, C = {}, api = { wt: () => 'fs' };   // wt = 지금 든 무기 (game.js 가 넣음)
  const parse = id => { const m = RE.exec(String(id)); return m && T[m[1]] && T[m[1]][m[2]] ? { se: +m[1], k: m[2], r: T[m[1]][m[2]], w: m[3] } : null; };
  const is = id => RE.test(String(id)), now = id => { const q = parse(id); return !!q && q.se === CUR; };
  const kindOf = k => (k[1] !== '.' ? 'w' : k[0]);   // w 무기 · j 전직 · s 부직업과 무기 · d 같은 부직업
  const rowOf = id => (parse(id) || {}).r || null;
  function view(id) {
    const q = parse(id); if (!q) return null; const r = q.r, kd = kindOf(q.k), w = r.w || q.w || api.wt(), key = id + '|' + w; if (C[key]) return C[key];
    const tp = r1(r.cd * RATE * (UK[r.u] || 1) * (kd === 'j' ? 1.05 : kd === 'w' ? 1 : 0.95)), base = `fu:${q.se}.${q.k}`;
    return (C[key] = { id: base, name: r.n, desc: r.d, el: r.els[0], els: r.els, lv: r.lv, kind: r.R.move ? 'dash' : 'nova', sf: q.k, se: q.se, sw: w, use: r.u, pow: 1, tp, k: r.k || 1, pvp: r1(Math.min(13, tp * 0.3)), mp: Math.round(52 * (0.6 + r.cd / 12)), cd: r.cd, dur: 0, fusion: [r.a, r.b].filter(Boolean),
      fk: r.w ? WP.kind(r.w) : undefined, wr: r.R.f ? { r: FAR[w] ? 330 : 130, aim: 1, line: FAR[w] && w !== 'st' && w !== 'fn' ? 1 : 0 } : r.R });
  }
  const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 44032; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };   // 받침에 맞는 토씨
  const wName = w => WP.TYPE[w].name, MJ = () => window.GoRPGMainJob, SJ = () => window.GoRPGSubJob;
  const jobName = r => (r.w ? (MJ().jobOf(r.j) || { J: {} }).J.n : (SJ().jobOf(r.j) || { J: {} }).J.n) || '';
  const jobOk = (S, r) => !r.j || (r.w ? !!(S.mj && S.mj.on === r.j) : !!(S.sj && Array.isArray(S.sj.on) && S.sj.on.includes(r.j)));
  const wOk = (r, w) => !r.w || r.w === w;
  const can = (S, id, w) => { const r = rowOf(id); return !!r && jobOk(S, r) && wOk(r, w || api.wt()); };
  const why = (S, id, w) => { const r = rowOf(id); return !r ? '지난 시즌의 융합 스킬이에요' : !wOk(r, w || api.wt()) ? `${jo(wName(r.w), '을', '를')} 들어야 쓸 수 있어요` : !jobOk(S, r) ? `${r.w ? '주직업' : '부직업'}이 ${jobName(r)}일 때 쓸 수 있어요` : ''; };
  /* 재료 두 개: { id, n 숙련도, has 배움, ok 숙련도 50 } · 부직업과 무기 융합의 둘째는 든 무기의 스킬 가운데 가장 많이 익힌 것 (id 가 없으면 아직 하나도 못 배움) */
  function mats(S, id, w) {
    const r = rowOf(id), L = S.skills || [], one = q => { const has = SB.is(q) ? SB.has(S, q) : L.includes(q), n = BOOK.prof(S, q); return { id: q, n, has, ok: has && n >= BOOK.PMAX }; }; if (!r) return [];
    if (r.b) return [one(r.a), one(r.b)]; const W = w || api.wt(), B = L.filter(q => D.SKILLS[q] && D.SKILLS[q].wt === W).map(one).sort((a, b) => b.n - a.n)[0]; return [one(r.a), B || { id: '', n: 0, has: false, ok: false, any: 1 }];
  }
  const ready = (S, id, w) => now(id) && can(S, id, w) && mats(S, id, w).every(q => q.ok);
  const ids = Object.keys(T[CUR] || {}).map(k => `fu:${CUR}.${k}`);
  /* 지금 이 캐릭터가 고를 수 있는 것 (무기 7 · 전직 1 · 부직업 6) */
  const list = (S, w) => { const q = ids.filter(id => can(S, id, w)), g = k => q.filter(id => kindOf(id.slice(id.indexOf('.') + 1)) === k); return { w: g('w'), j: g('j'), s: g('s'), d: g('d'), all: q }; };
  /* 저장 정리: 지금 시즌이 아닌 융합 스킬을 빼고 fuOld 에 [id, 숙련 점수] 로 적음 · 깨우칠 때 든 골드는 돌려줌 (s._back → game.js bookFix 가 더함) */
  const oldPrice = id => { const q = parse(id); if (q) return q.r.g; const L = id.slice(3).split('+').map(x => (D.fuBase(x) || {}).lv || 0), lv = Math.max(0, ...L); return lv ? Math.round(100 + lv * lv * 2) : 0; };
  function retire(s) {
    if (!Array.isArray(s.fuOld)) s.fuOld = []; s.fuOld = s.fuOld.filter(q => Array.isArray(q) && typeof q[0] === 'string').slice(0, 200); if (!Array.isArray(s.skills)) return 0;
    const isO = id => typeof id === 'string' && id.startsWith('fu:') && !now(id), O = [...new Set(s.skills.filter(isO))]; if (!O.length) return 0; let g = 0;
    O.forEach(id => { g += oldPrice(id); if (id.length < 90 && !s.fuOld.some(q => q[0] === id)) s.fuOld.push([id, Math.round(+((s.pf || {})[id]) || 0)]); if (s.pf) delete s.pf[id]; if (s.auto && s.auto.m) delete s.auto.m[id]; });
    const f = a => (Array.isArray(a) ? a.map(id => (isO(id) ? null : id)) : a); s.skills = s.skills.filter(id => !isO(id)); s.slots = f(s.slots); s.fslots = f(s.fslots); if (s.alt && typeof s.alt === 'object') { s.alt.s = f(s.alt.s); s.alt.f = f(s.alt.f); } s.fuBk = (+s.fuBk || 0) + g; s.fuSay = O.length; delete s.fuTold; return g;
  }
  Object.assign(window.GoRPGSubJob.DMG, { 'fu:2.ax4': 12, 'fu:2.s.herb11': 10, 'fu:2.s.ore01': 10, 'fu:2.d.herb10': 12, 'fu:2.d.fish12': 10 });   // 켜진 동안 주는 피해 +%
  /* 그림: 재료 두 개를 비스듬히 반씩 + 금빛 테두리 (부직업과 무기 융합의 둘째는 든 무기) */
  const WI = {}, wimg = w => { const i = WI[w] || (WI[w] = Object.assign(new Image(), { src: `games/action/rpg/img/ic4/${w}5.webp` })); return i.complete && i.naturalWidth ? i : null; }, IC = {};
  function icon(sk, z, one) {   // one(스킬, 크기) = fx.js icon
    const key = sk.id + '|' + (sk.fusion.length < 2 ? sk.sw : '') + z; if (IC[key]) return IC[key]; const c = document.createElement('canvas'); c.width = c.height = z; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; let ok = true;
    const half = (q, side) => { x.save(); x.beginPath(); if (side) { x.moveTo(z, 0); x.lineTo(z, z); x.lineTo(0, z); } else { x.moveTo(0, 0); x.lineTo(z, 0); x.lineTo(0, z); } x.closePath(); x.clip(); x.fillStyle = side ? '#2A1A48' : '#1A2148'; x.fillRect(0, 0, z, z); const k = z * 0.74, p = side ? z - k : 0; if (q) { const im = one(D.skillOf(q), Math.round(k)); if (!im._ok && !imgOk(q)) ok = false; x.drawImage(im, p, p, k, k); } else { const im = wimg(sk.sw); if (im) x.drawImage(im, p, p, k, k); else ok = false; } x.restore(); };
    half(sk.fusion[0], 0); half(sk.fusion[1], 1); x.strokeStyle = '#FFF4C0'; x.lineWidth = Math.max(1.5, z / 26); x.beginPath(); x.moveTo(z, 0); x.lineTo(0, z); x.stroke(); x.strokeStyle = '#FFD23F'; x.lineWidth = Math.max(2, z / 18); x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, z - x.lineWidth, z - x.lineWidth); if (ok) IC[key] = c; return c;
  }
  const T0 = performance.now(), imgOk = q => (SB.is(q) ? !!SB.img(q) : performance.now() - T0 > 15000);   // 재료 그림을 아직 못 받았으면 다음에 다시 그림
  Object.assign(api, { CUR, T, RATE, is, now, parse, rowOf, kindOf: id => { const q = parse(id); return q ? kindOf(q.k) : ''; }, view, can, why, mats, ready, list, ids, jobName, wName, jo, retire, icon, price: id => (rowOf(id) || { g: 0 }).g });
  window.GoRPGSeason = api;
})();
