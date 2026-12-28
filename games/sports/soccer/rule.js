/*
 * gogo?gogo! — 아바타 축구 규칙 (GoSoccerRule = 11대11 · GoSoccerRule.small = 2대2) · 화면과 상관없이 계산만 함 (node 에서도 돌아감: 작업도구/축구/bal.js)
 *  - 단위 m. x = 골대 쪽 길이(-40 ~ +40), z = 폭(-26 먼 쪽 ~ +26 가까운 쪽), y = 높이. 전반에는 편 0 이 오른쪽(+x)으로 공격, 후반에는 바뀜(flip)
 *  - 선수 p[편*11 + k] : k 0 골키퍼 · 1~4 수비 · 5~8 미드필더 · 9·10 공격 (4-4-2)
 *  - 사람(humans) = { side, ctrl(지금 움직이는 선수), ix, iz(조이스틱 -1~1) } + press(h, 버튼) / release(h, 버튼, 누른 초)
 *    버튼: shot 슛(짧게 = 빠른 슛, 길게 = 강슛 · 주인 없는 공이면 상황에 따라 헤딩·슬라이딩 슛 = situ)·태클 / pass 패스(길게 = 롱패스)·같이 압박 / short 짧은 슛(길게 = 칩슛)·공 뺏기 / swap 선수 교체
 *  - 달리기: 사람은 h.dash(누르는 동안), 컴퓨터는 급할 때 저절로(dashAI). 선수마다 체력 en 1 → 0, 다 쓰면 tired 가 되어 REST 만큼 찰 때까지 못 달림
 *  - 단계(phase): count 시작 전 · play · dead 휘슬 뒤 자리 잡기 · goal · half 하프타임 · over
 *  - 멈춘 공(sp): throw 스로인 · corner 코너킥 · gk 골킥 · free 프리킥 · pen 페널티킥. 비기면 승부차기(so)
 *  - ev = 이번에 생긴 일(소리·글자용)
 */
(function (root) {
  'use strict';
  const BR = 0.22, GRAV = 14;
  const RUN = 7.3, DRIB = 6.4, HOLD = 0.26, FULL = 0.9;
  const DASH = 1.27, DASHB = 1.2, USE = 1 / 5, FILL = 1 / 10, REST = 0.25;   // 달리기: 빠르기 배수(공 없이 · 공 몰 때) · 5초 달리면 체력이 다 떨어짐 · 10초면 다시 참 · 지치면 1/4 찰 때까지 못 달림
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = Math.hypot, num = [1, 3, 4, 5, 2, 11, 6, 8, 7, 9, 10];
  // 경기장 크기와 처음 자리(공격 방향 기준 [앞뒤, 옆]). BIG = 11대11 · SMALL = 2대2(작은 경기장, 둘레가 벽이라 공이 나가지 않음 · 오프사이드와 퇴장 없음)
  const BIG = { id: 'big', HX: 40, HZ: 26, GZ: 3.3, GH: 2.5, PAX: 13, PAZ: 13, GAX: 4.5, GAZ: 6.5, SPOT: 9, CR: 6, FORM: [[-38.8, 0], [-22, -16], [-26, -5.5], [-26, 5.5], [-22, 16], [-9, -17], [-13, -5], [-13, 5], [-9, 17], [-1.5, -8], [-1.5, 6]] };
  const SMALL = { id: 'small', small: true, HX: 20, HZ: 12, GZ: 2.5, GH: 2.3, PAX: 7.5, PAZ: 6, GAX: 2.4, GAZ: 3.8, SPOT: 6.5, CR: 3, FORM: { 0: [-19.2, 0], 9: [-7, -4], 10: [-1.5, 1] } };
  // 컴퓨터: run 빠르기 · dash 체력이 이만큼 있어야 달리기 시작 · slow 생각하는 사이(초) · shoot 슛 적극성 · err 슛 실수 · poke 뺏기 성공률 · tack 1초에 뺏기를 시도하는 횟수 · gk 골키퍼 반응(초) · gs 골키퍼 몸 날리는 빠르기 · pas 패스 판단
  const LV = {
    easy: { run: 0.83, dash: 0.8, slow: 0.6, shoot: 0.5, err: 1.7, poke: 0.22, tack: 0.6, gk: 0.34, gs: 4.8, pas: 0.55 },
    normal: { run: 0.89, dash: 0.55, slow: 0.42, shoot: 0.65, err: 1.25, poke: 0.3, tack: 0.9, gk: 0.28, gs: 5.6, pas: 0.7 },
    hard: { run: 0.96, dash: 0.2, slow: 0.24, shoot: 0.9, err: 0.95, poke: 0.4, tack: 1.4, gk: 0.22, gs: 6.6, pas: 0.95 }
  };
  const MATE = { run: 0.97, dash: 0.45, slow: 0.24, shoot: 0.9, err: 1, poke: 0.44, tack: 1.4, gk: 0.24, gs: 6.1, pas: 0.9 };   // 사람이 있는 편의 컴퓨터

  BIG.LV = LV; BIG.MATE = MATE;
  SMALL.LV = {
    easy: { run: 0.82, dash: 0.8, slow: 0.42, shoot: 0.6, err: 1.7, poke: 0.26, tack: 0.6, gk: 0.32, gs: 4.8, pas: 0.6 },
    normal: { run: 0.89, dash: 0.55, slow: 0.28, shoot: 0.8, err: 1.25, poke: 0.36, tack: 1, gk: 0.25, gs: 5.8, pas: 0.75 },
    hard: { run: 0.97, dash: 0.2, slow: 0.15, shoot: 1, err: 0.9, poke: 0.48, tack: 1.6, gk: 0.19, gs: 6.9, pas: 0.95 }
  };
  SMALL.MATE = { run: 0.93, dash: 0.45, slow: 0.25, shoot: 0.9, err: 1, poke: 0.42, tack: 1.2, gk: 0.26, gs: 5.9, pas: 0.9 };

  function make(Z) {
  const { HX, HZ, GZ, GH, PAX, PAZ, GAX, GAZ, SPOT, CR, FORM, LV, MATE, small } = Z;
  function create(o) {
    const rnd = o.rnd || Math.random, gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.15, HALF = o.half || 90;
    const M = { p: [], ball: { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0 }, own: -1, last: -1, to: -1, toT: 0, call: -1, hold: 0, humans: o.humans || [], score: [0, 0], half: 1, flip: 1, time: HALF, halfSec: HALF, phase: 'count', count: 3, timer: 0, t: 0, ev: [], scorer: -1, win: -1, sp: null, so: null, stat: { shot: [0, 0], save: [0, 0], pass: [0, 0], steal: [0, 0], foul: [0, 0], corner: [0, 0], offside: [0, 0], own: [0, 0] } };
    for (let i = 0; i < 22; i++) M.p.push({ i, side: i < 11 ? 0 : 1, k: i % 11, no: num[i % 11], gk: i % 11 === 0, x: 0, z: 0, vx: 0, vz: 0, dir: 0, act: '', at: 0, cd: 0, stun: 0, th: 0, re: 0, sx: 0, sz: 0, pcd: 0, tx: 0, tz: 0, role: '', yc: 0, off: false, en: 1, dash: false, tired: false });
    const P = M.p, B = M.ball, all = [P.slice(0, 11), P.slice(11)]; let team = [all[0], all[1]], field = [all[0].slice(1), all[1].slice(1)], live = P.slice(), path = null, thinkT = 0, offs = [], kicker = -1;
    const roster = () => { team = all.map(a => a.filter(p => !p.off)); field = team.map(a => a.filter(p => !p.gk)); live = P.filter(p => !p.off); };
    if (small) { P.forEach(p => { if (!FORM[p.k]) { p.off = true; p.z = -HZ - 60; } }); roster(); }   // 2대2: 골키퍼와 9·10번만 뜀
    const lv = side => (M.humans.some(h => h.side === side) ? MATE : LV[o.level] || LV.normal), att = side => (M.so ? (side === M.so.side ? 1 : -1) : (side ? -1 : 1) * M.flip), gkOf = side => all[side][0], human = p => M.humans.find(h => h.ctrl === p.i);
    const ev = (k, x, z, a) => M.ev.push([k, Math.round(x * 100) / 100, Math.round(z * 100) / 100, a == null ? 0 : a]);
    const act = (p, a) => { p.act = a; p.at = 0; }, dist = (a, b) => hyp(a.x - b.x, a.z - b.z), nearest = (list, x, z) => list.reduce((a, q) => (!a || hyp(q.x - x, q.z - z) < hyp(a.x - x, a.z - z) ? q : a), null);
    const toward = (p, x, z) => { const d = hyp(x - p.x, z - p.z) || 1; return [(x - p.x) / d, (z - p.z) / d, d]; }, turn = (p, to, k) => { const e = to - p.dir; p.dir += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, k); };
    const inPA = (side, x, z) => (x * -att(side) > HX - PAX) && Math.abs(z) < PAZ;                       // side 가 지키는 페널티 구역
    const sharedSide = h => M.humans.some(q => q !== h && q.side === h.side);
    function setCtrl(h, i) { if (h.ctrl === i || P[i].gk || P[i].off || M.humans.some(q => q !== h && q.ctrl === i)) return; h.ctrl = i; h.sw = M.t; h.ch = null; h.press = false; }
    // 오프사이드 줄: side 가 공격할 때 상대의 끝에서 두 번째 선수 (공격 방향 좌표)
    function lineOf(side) { if (small) return HX; const f = att(side), a = team[1 - side].map(q => q.x * f).sort((x, y) => y - x); return Math.max(a[1] == null ? HX : a[1], B.x * f, 0); }

    /* ---------- 시작 자리 ---------- */
    const reset = p => { p.vx = p.vz = 0; p.act = ''; p.at = 0; p.stun = p.cd = p.re = p.pcd = 0; p.th = 0.4; p.dir = att(p.side) > 0 ? Math.PI / 2 : -Math.PI / 2; };
    const freeHands = () => M.humans.forEach(h => { h.ch = h.buf = null; h.press = false; });
    function kickoff(side) {
      live.forEach(p => { const f = att(p.side), q = FORM[p.k]; p.x = q[0] * f; p.z = q[1]; if (p.side !== side && hyp(p.x, p.z) < CR + 1) p.x = -f * (CR + 1); reset(p); });
      const k = field[side].find(p => p.k === 10) || field[side][0], m = field[side].find(p => p !== k && p.k === 9); k.x = -att(side) * 0.6; k.z = 0; if (m) { m.x = -att(side) * 1.4; m.z = -4; }
      Object.assign(B, { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0 }); M.own = M.last = k.i; M.to = -1; M.call = -1; M.hold = 0; M.sp = null; offs = []; freeHands(); M.phase = 'count'; thinkT = 0;
      [0, 1].forEach(s => { const hs = M.humans.filter(h => h.side === s); hs.forEach((h, n) => { h.ctrl = -1 - n; }); hs.forEach(h => { const q = [k.i, ...[10, 9, 7, 6, 8, 5, 3, 2, 4, 1].map(c => s * 11 + c)].find(i => P[i].side === s && !P[i].off && !M.humans.some(u => u.ctrl === i)); h.ctrl = q; }); });
    }

    /* ---------- 공 잡기 ---------- */
    function gain(p) {
      if (offs.includes(p.i) && kicker >= 0 && P[kicker].side === p.side) { M.stat.offside[p.side]++; return stop('free', 1 - p.side, p.x, p.z, 'offside'); }
      offs = []; const high = B.y > 1.35, was = M.last >= 0 ? P[M.last].side : -1; M.own = p.i; p.safe = M.t + 0.55; M.last = p.i; M.to = -1; M.call = -1; p.th = 0.1 + lv(p.side).slow * rnd(); thinkT = 0;
      if (M.so) { if (p.gk) soDone(false); return; }
      if (p.gk) { M.hold = 1.4; return; }
      const hs = M.humans.filter(h => h.side === p.side); if (hs.length && !hs.some(h => h.ctrl === p.i)) setCtrl(hs.length === 1 ? hs[0] : hs.reduce((a, h) => (dist(P[h.ctrl], p) < dist(P[a.ctrl], p) ? h : a)), p.i);
      const h = human(p); if (h && h.buf && M.t < h.buf.until) { const b = h.buf; h.buf = null; if (high && p.act !== 'head') act(p, 'head'); if (high && b.b === 'shot') header(p, b.held, h); else kick(p, b.b, b.held, h.ix, h.iz); return; }
      if (h && high && h.ch && h.ch.b === 'shot') { const s = M.t - h.ch.t; h.ch = null; if (p.act !== 'head') act(p, 'head'); header(p, s, h); return; }   // 슛을 누르고 있는데 공이 머리로 오면 바로 헤딩
      if (!h && high) {                                         // 컴퓨터 헤딩: 상대 골대 앞이면 슛, 우리 골대 앞이면 걷어 냄
        const f = att(p.side), dg = hyp(f * HX - p.x, p.z); if (dg < 12) { act(p, 'head'); shoot(p, 0.1, 0, 0, false, lv(p.side).err * 1.2); } else if (inPA(p.side, p.x, p.z)) { act(p, 'head'); release(p, f * (9 + rnd() * 4), 6, (p.z > 0 ? 1 : -1) * (3 + rnd() * 5)); ev('kick', B.x, B.z, 0.5); }
      }
      if (was !== p.side) M.humans.forEach(q => { if (q.side !== p.side && !sharedSide(q) && dist(P[q.ctrl], p) > 13) { const n = nearest(field[q.side], B.x - att(q.side) * 2, B.z); if (n) setCtrl(q, n.i); } });   // 상대가 공을 잡으면 가까운 선수로
    }

    /* ---------- 차기 ---------- */
    function release(p, x, y, z) {
      const f = att(p.side), L = lineOf(p.side), sp = M.sp ? M.sp.type : ''; offs = small || ['throw', 'corner', 'gk'].includes(sp) ? [] : field[p.side].filter(q => q !== p && q.x * f > L + 0.35 && q.x * f > 0.5).map(q => q.i);
      kicker = p.i; M.own = -1; M.last = p.i; M.call = -1; p.cd = 0.4; B.vx = x; B.vy = y; B.vz = z; B.y = Math.max(BR, B.y); path = null; thinkT = 0;
      if (M.sp) { if (sp === 'pen') { const k = gkOf(1 - p.side), h = M.humans.find(q => q.side === k.side), t = Math.abs((k.x - B.x) / (x || 1)), z1 = B.z + z * t; let s = h ? (Math.abs(h.iz) > 0.3 ? Math.sign(h.iz) : 0) : rnd() < (small ? 0.08 : 0.16) + (0.4 - lv(k.side).gk) ? Math.sign(z1) : -Math.sign(z1); k.re = 0; if (s) { act(k, 'dive'); k.sz = s; } M.penT = M.t; } M.sp = null; }
    }
    const open = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, L = hyp(dx, dz) || 1; let m = 9; team[1 - a.side].forEach(q => { if (q.gk) return; const k = clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / (L * L), 0.06, 1); m = Math.min(m, hyp(a.x + dx * k - q.x, a.z + dz * k - q.z)); }); return m; };
    function pass(p, held, ax, az, want) {   // 짧게 = 바닥 패스, 길게 = 멀리 띄우는 롱패스 (오래 누를수록 더 먼 우리 편)
      const f = att(p.side), sp = M.sp ? M.sp.type : '', thr = sp === 'throw', long = held > HOLD && !thr, reach = long ? (small ? 9 : 17) + (small ? 10 : 22) * clamp((held - HOLD) / (FULL - HOLD), 0, 1) : thr ? 9 : small ? 8 : 11; let m = want || null, far = null;
      if (!m) {
        let nx = ax, nz = az; if (hyp(ax, az) < 0.25) { nx = Math.sin(p.dir); nz = Math.cos(p.dir); } const n = hyp(nx, nz) || 1; nx /= n; nz /= n; let best = -9, bc = 0;
        field[p.side].forEach(q => { if (q === p) return; const [tx, tz, d] = toward(p, q.x + q.vx * 0.4, q.z + q.vz * 0.4), c = tx * nx + tz * nz, s = c * 2.6 - Math.abs(d - reach) / (long ? 13 : 17) - (d < 3 ? 1 : 0) - (long && !small && d < 13 ? 1.2 : 0) - (!long && d > 26 ? 1 : 0); if (s > best) { best = s; m = q; bc = c; } });
        if (bc < (small ? 0.3 : 0.72) || !m) far = [B.x + nx * reach, B.z + nz * reach];                                  // 그쪽에 우리 편이 없으면 빈 곳으로
      }
      let d = far ? reach : dist(p, m), T = long || p.gk && !sp || sp === 'corner' ? 0.6 + d * 0.036 : 0, v = clamp(6 + d * 0.8, 8.5, 27), tt = T || d / v * 1.15, tx = far ? far[0] : m.x + m.vx * tt * 0.85, tz = far ? far[1] : m.z + m.vz * tt * 0.85; if (T && !far && !sp) tx += f * 1.2;
      tx = clamp(tx, -HX + 1.5, HX - 1.5); tz = clamp(tz, -HZ + 1, HZ - 1); if (far) m = nearest(field[p.side].filter(q => q !== p), tx, tz) || m; const dx = tx - B.x, dz = tz - B.z; d = hyp(dx, dz) || 1;
      if (thr) { T = 0.42 + d * 0.035; release(p, dx / T, (0.5 - B.y) / T + GRAV * T / 2, dz / T); } else if (T) { T = 0.6 + d * 0.036; const w = 1 + gauss() * 0.03; release(p, dx / T * w, (BR + 0.4 - B.y) / T + GRAV * T / 2, dz / T * w); } else { v = clamp(6 + d * 0.8, 8.5, 27); release(p, dx / d * v, 0, dz / d * v); }
      p.dir = Math.atan2(dx, dz); if (p.act !== 'head') act(p, thr || (p.gk && B.y > 0.8) ? 'throw' : long ? 'shot' : 'pass'); M.to = m.i; M.toT = 3; M.stat.pass[p.side]++; ev('kick', B.x, B.z, long ? 0.55 : 0.3);
      const h = M.humans.find(q => q.side === p.side && (q.ctrl === p.i || (p.gk && !sharedSide(q)))); if (h) setCtrl(h, m.i);
    }
    function shoot(p, held, ax, az, soft, err) {   // 슛: 짧게 = 빠르고 정확한 슛, 길게 = 강슛(너무 채우면 뜨기 쉬움) · 짧은 슛: 길게 = 칩슛
      const f = att(p.side), gx = f * HX, k = gkOf(1 - p.side), d = hyp(gx - B.x, B.z), head = B.y > 1.35, slid = p.act === 'slide', pw = soft || head || slid ? 0 : clamp((held - HOLD) / (FULL - HOLD), 0, 1), strong = pw > 0, isPen = !!M.sp && M.sp.type === 'pen', chip = soft && held > HOLD, foe = Math.min(...field[1 - p.side].map(r => dist(r, p)));
      let tz = Math.abs(az) > 0.28 ? Math.sign(az) * (1.7 + (isPen ? 0.8 : 1.1) * Math.min(1, Math.abs(az))) * GZ / 3.3 : (k.z - B.z * 0.1 > 0 ? -1 : 1) * 2.2 * GZ / 3.3, ty = head ? 0.9 : soft ? 0.35 : strong ? (0.6 + pw) * GH / 2.5 : 0.4;
      let s = (soft ? 0.12 + d * 0.026 : strong ? 0.16 + d * 0.03 + Math.max(0, pw - 0.8) * (isPen ? 0.5 : 2) : 0.13 + d * 0.03) + (foe < 1.5 && !M.sp ? 0.25 : 0) + (head ? 0.35 + Math.max(0, d - 7) * 0.06 : slid ? 0.12 : 0); s *= (err == null ? 1 : err) * (isPen ? 0.75 : 1); if (pw > 0.92 && !isPen && rnd() < 0.5) ty += 0.9;   // 꽉 채우면 절반쯤은 뜸 (페널티킥은 덜 까다롭게)
      tz += gauss() * s; ty = Math.max(0.2, ty + Math.abs(gauss()) * s * 0.5); if (chip) ty = 1.4 + gauss() * 0.3;
      const v = head ? 15 + 3 * clamp(held / FULL, 0, 1) : chip ? 11 : soft ? 16.5 : strong ? 23 + 10 * pw : 20.5, dx = gx - B.x, dz = tz - B.z, D = hyp(dx, dz) || 1, T = D / v;
      release(p, dx / T, clamp((ty - B.y) / T + GRAV * T / 2, -4, 12), dz / T); p.dir = Math.atan2(dx, dz); if (head || slid) ev(head ? 'headshot' : 'slideshot', B.x, B.z, p.i); if (p.act !== 'head' && !slid) act(p, soft ? 'flick' : 'shot'); M.to = -1; M.stat.shot[p.side]++; ev('kick', B.x, B.z, soft || !strong ? 0.6 : 0.7 + pw * 0.3); M.shotT = M.t;
    }
    function kick(p, b, held, ax, az, err) { if (M.own !== p.i) return; const sp = M.sp ? M.sp.type : ''; if (sp === 'pen') return shoot(p, b === 'pass' ? 0.1 : held, ax, az, b === 'short', err); if (p.gk || b === 'pass' || sp === 'throw' || sp === 'gk') pass(p, b === 'pass' || p.gk ? held : 0, ax, az); else shoot(p, held, ax, az, b === 'short', err); }

    /* ---------- 슛 버튼의 상황 판단: 머리로 오는 공 = 헤딩, 발이 닿지 않는 낮은 공 = 슬라이딩 슛 ---------- */
    const RANGE = small ? 14 : 24, goalDist = (side, x, z) => hyp(att(side) * HX - x, z), armed = h => M.own < 0 && !M.sp && ((h.ch && h.ch.b === 'shot') || (h.buf && h.buf.b === 'shot' && M.t < h.buf.until));
    function header(p, held, h) {   // 골대가 멀면 앞으로 걷어 내고, 가까우면 헤딩 슛
      if (goalDist(p.side, p.x, p.z) <= RANGE) return shoot(p, held, h.ix, h.iz); release(p, att(p.side) * 12, 6.5, h.iz * 7 + gauss()); ev('kick', B.x, B.z, 0.5);
    }
    function look(p) {   // → { k: 'head' 헤딩 | 'slide' 슬라이딩 슛 | 'shot' 오는 공 바로 차기 | '', x, z 만날 곳, t 몇 초 뒤 }
      const no = { k: '' }; if (M.phase !== 'play' || M.own >= 0 || M.sp || M.so || busy(p) || p.gk || p.off) return no; if (!path || M.t - path.at > 0.05) trace();
      const e = M.t - path.at, reach = (q, a, t, v) => hyp(a[0] - q.x, a[1] - q.z) <= v * Math.max(0, t - 0.12) + 0.85; let foot = null, sl = null, come = false;
      for (const a of path) {
        const t = Math.max(0, a[3] - e), d = hyp(a[0] - p.x, a[1] - p.z); if (t > 1.1) break; if (a[2] < 2.6 && d < 0.95) come = true;
        if (!foot && a[2] < 2.5 && reach(p, a, t, RUN)) foot = { k: a[2] > 1.35 ? 'head' : 'shot', x: a[0], z: a[1], t };
        if (!sl && t <= 0.42 && a[2] < 0.8 && d > 1.1 && Math.abs(a[0]) < HX && d <= 9.8 * t - 6 * t * t + 1) sl = { k: 'slide', x: a[0], z: a[1], t };
      }
      if (foot && foot.k === 'head') return foot; if (goalDist(p.side, B.x, B.z) > RANGE) return no;
      if (sl && !come && (!foot || foot.t > 0.85 || (hyp(B.vx, B.vz) > 8 && hyp(foot.x - p.x, foot.z - p.z) > 1.5) || (foot.t > sl.t + 0.05 && team[1 - p.side].some(q => q.stun <= 0 && reach(q, [foot.x, foot.z], foot.t, q.gk ? 6.4 : RUN))))) return sl;   // 뛰어서는 늦거나, 발 앞을 빠르게 지나가거나, 상대가 먼저 닿을 공
      return foot || no;
    }
    // 우리 편에게 가는 공이면 받을 선수가 기준
    const striker = h => { const q = M.to >= 0 && M.own < 0 ? P[M.to] : null; return q && q.side === h.side && !q.gk && !M.humans.some(u => u !== h && u.ctrl === q.i) && !look(P[h.ctrl]).k ? q : P[h.ctrl]; };
    M.situ = h => (M.phase === 'play' && M.own < 0 && P[h.ctrl] ? look(striker(h)).k : '');
    function slideShot(h, p, a) { h.ch = h.buf = null; const [x, z] = toward(p, a.x, a.z); p.dir = Math.atan2(x, z); p.sx = x; p.sz = z; p.hit = false; act(p, 'slide'); p.strike = true; p.pcd = 1.2; ev('slide', p.x, p.z); }
    function strikes() {   // 슛을 눌러 둔 사람: 발이 안 닿을 공이면 미끄러지고, 뜬 공이면 닿기 직전에 뛰어오름
      M.humans.forEach(h => { if (!armed(h)) return; const p = P[h.ctrl], a = look(p); if (a.k === 'slide' && h.buf) slideShot(h, p, a); else if (a.k === 'head' && a.t < 0.14 && !p.act && hyp(B.x - p.x, B.z - p.z) < 2.4) act(p, 'head'); });
    }

    /* ---------- 사람 버튼 ---------- */
    M.attacking = h => (M.own >= 0 ? P[M.own].side === h.side : M.last >= 0 && P[M.last].side === h.side && M.to >= 0);
    M.press = (h, b) => {
      if (M.phase !== 'play') return; if (b === 'swap') return swap(h); if (M.so && M.so.side !== h.side) return; let p = P[h.ctrl];
      if (b === 'shot' && M.own < 0) { const q = striker(h); if (q !== p) { setCtrl(h, q.i); p = q; } const a = look(p); if (a.k === 'slide') return slideShot(h, p, a); if (a.k) { h.ch = { b, t: M.t }; return; } }
      if (M.attacking(h)) { h.ch = { b, t: M.t }; return; }
      if (b === 'shot') slide(p, h.ix, h.iz); else if (b === 'pass') h.help = true; else { h.press = true; poke(p); }
    };
    M.release = (h, b, held) => {
      if (b === 'short') h.press = false; if (b === 'pass') h.help = false; const c = h.ch; if (!c || c.b !== b) return; h.ch = null; if (M.phase !== 'play') return; if (held == null) held = M.t - c.t; const g = M.own >= 0 ? P[M.own] : null;
      if (M.own === h.ctrl) kick(g, b, held, h.ix, h.iz); else if (g) { if (g.side !== h.side) return; if (g.gk) kick(g, 'pass', held, h.ix, h.iz); else if (b === 'pass') M.call = h.ctrl; } else if (M.attacking(h) || (b === 'shot' && M.own < 0)) h.buf = { b, held, until: M.t + 1 };
    };
    // 선수 교체: 공에서 가까운 차례로 우리 편 10명을 돌아가며 고름 (2.5초 쉬면 처음부터)
    function swap(h) {
      if (M.so || (M.sp && M.own === h.ctrl)) return; if (!h.seen || M.t - (h.seenT || -9) > 2.5) h.seen = []; h.seenT = M.t; if (!h.seen.includes(h.ctrl)) h.seen.push(h.ctrl); const can = q => !M.humans.some(u => u !== h && u.ctrl === q.i);
      let l = field[h.side].filter(q => can(q) && !h.seen.includes(q.i)); if (!l.length) { h.seen = [h.ctrl]; l = field[h.side].filter(q => can(q) && q.i !== h.ctrl); } const n = nearest(l, B.x + B.vx * 0.3, B.z + B.vz * 0.3); if (n) { setCtrl(h, n.i); h.seen.push(n.i); ev('swap', n.x, n.z, n.i); }
    }
    M.pick = (h, i) => { const q = P[i]; if (M.phase !== 'play' || M.so || !q || q.side !== h.side || q.gk || q.off || (M.sp && M.own === h.ctrl) || h.ctrl === i) return; setCtrl(h, i); if (h.ctrl === i) ev('swap', q.x, q.z, i); };   // 화면에서 선수를 직접 누름

    /* ---------- 태클 · 뺏기 · 파울 ---------- */
    const busy = p => p.stun > 0 || p.act === 'slide' || p.act === 'dive';
    function slide(p, ix, iz) {
      if (busy(p) || p.pcd > 0 || M.sp) return; const [bx, bz, d] = toward(p, B.x + B.vx * 0.2, B.z + B.vz * 0.2); let x = bx, z = bz; if (d > 5 && hyp(ix, iz) > 0.25) { const n = hyp(ix, iz); x = ix / n; z = iz / n; } else if (d > 5) { x = Math.sin(p.dir); z = Math.cos(p.dir); }
      p.dir = Math.atan2(x, z); p.sx = x; p.sz = z; p.hit = p.strike = false; act(p, 'slide'); p.pcd = 1.2; ev('slide', p.x, p.z);
    }
    function poke(p) { if (busy(p) || p.pcd > 0 || M.sp) return; act(p, 'poke'); p.pcd = 0.7; p.hit = false; }
    function lose(o1, by, fall) { o1.stun = fall ? 0.95 : 0.4; act(o1, fall ? 'fall' : 'stumble'); o1.cd = fall ? 1 : 0.5; M.humans.forEach(h => { if (h.ctrl === o1.i) h.ch = null; }); M.stat.steal[by.side]++; }
    function foul(p, o1, back) {
      lose(o1, p, true); M.stat.steal[p.side]--; M.stat.foul[p.side]++; const pen = inPA(p.side, o1.x, o1.z), r = rnd(); let card = r < (back ? 0.05 : 0.01) ? 2 : r < (back ? 0.5 : 0.2) ? 1 : 0;
      if (small) card = Math.min(card, 1); else if (card === 1 && ++p.yc > 1) card = 2; if (card) { ev(card > 1 ? 'red' : 'yellow', p.x, p.z, p.i); if (card > 1) p.out = true; } stop(pen ? 'pen' : 'free', o1.side, o1.x, o1.z, pen ? 'pen' : 'foul', card ? 1 : 0);
    }
    function tackles(p) {
      const o1 = M.own >= 0 ? P[M.own] : null, d = hyp(B.x - p.x, B.z - p.z); if (M.sp) return;
      if (p.act === 'poke' && !p.hit && p.at > 0.08) {
        p.hit = true; if (o1 && o1.side !== p.side && !o1.gk && d < 1.45) { const L = (human(p) ? 0.55 : lv(p.side).poke) * (o1.dash ? 1.35 : 1);   /* 달리며 몰면 공이 발에서 멀어 뺏기기 쉬움 */ if (M.t > (o1.safe || 0) && rnd() < L) { lose(o1, p, false); gain(p); ev('steal', p.x, p.z); } else { p.stun = 0.32; ev('miss', p.x, p.z); } } else if (!o1 && d < 1.3 && B.y < 1) gain(p);
      }
      if (p.act === 'slide' && !p.hit && p.at < 0.42) {
        if (o1 && o1.side !== p.side && !o1.gk && (d < 0.9 || dist(p, o1) < 0.8)) {
          p.hit = true; const back = Math.sin(o1.dir) * p.sx + Math.cos(o1.dir) * p.sz > 0.55; if (rnd() < (back ? 0.62 : d < 0.9 ? 0.1 : 0.4)) return foul(p, o1, back);
          lose(o1, p, true); M.own = -1; M.last = p.i; M.to = -1; path = null; B.vx = p.sx * 6.5 + gauss() * 2; B.vz = p.sz * 6.5 + gauss() * 2; B.vy = 1.8; ev('tackle', p.x, p.z, 1);
        } else if (!o1 && p.strike && d < 1.2 && B.y < 0.95) {                                                     // 슬라이딩 슛
          p.hit = true; if (offs.includes(p.i) && kicker >= 0 && P[kicker].side === p.side) { M.stat.offside[p.side]++; return stop('free', 1 - p.side, p.x, p.z, 'offside'); } const h = human(p); shoot(p, 0.1, h ? h.ix : 0, h ? h.iz : 0);
        } else if (!o1 && !p.strike && d < 1 && B.y < 0.8) { p.hit = true; M.last = p.i; M.to = -1; path = null; B.vx = p.sx * 9; B.vz = p.sz * 9; B.vy = 1.2; ev('tackle', p.x, p.z, 0.5); }
      }
    }

    /* ---------- 멈춘 공: 휘슬 → 자리 잡기 → 차기 ---------- */
    function stop(type, side, x, z, why, slow) {
      if (M.phase !== 'play') return; if (M.so) return soDone(false); const f = att(side); M.own = -1; M.to = -1; offs = []; freeHands();
      if (type === 'throw') { x = clamp(x, -HX + 1, HX - 1); z = Math.sign(z) * HZ; } else if (type === 'corner') { x = f * (HX - 0.3); z = Math.sign(z || 1) * (HZ - 0.3); M.stat.corner[side]++; } else if (type === 'gk') { x = -f * (HX - GAX); z = Math.sign(z || 1) * 3; } else if (type === 'pen') { x = f * (HX - SPOT); z = 0; } else { x = clamp(x, -HX + 1, HX - 1); z = clamp(z, -HZ + 1, HZ - 1); }
      const h = M.humans.filter(q => q.side === side), list = field[side], tk = type === 'gk' ? gkOf(side) : type === 'pen' ? list.find(p => p.k === 10) || list.find(p => p.k === 9) || list[0] : type === 'corner' ? nearest(list.filter(p => p.k > 4 && p.k < 9), x, z) || list[0] : nearest(list.filter(p => !p.out), x, z);
      M.sp = { type, side, x, z, i: tk.i, t: 0, on: false }; M.phase = 'dead'; M.timer = 1.25 + (slow ? 0.9 : 0) + (type === 'pen' ? 0.7 : 0); ev(why || type, x, z, side); if (why !== 'pen' && why !== 'foul' && why !== 'offside') ev('whistle', x, z, 1); else ev('whistle', x, z, 2);
      if (!tk.gk && h.length) { const q = h.length === 1 ? h[0] : h.find(u => u.ctrl === tk.i) || h.reduce((a, u) => (dist(P[u.ctrl], tk) < dist(P[a.ctrl], tk) ? u : a)); setCtrl(q, tk.i); }
      spots();
    }
    function spots() {   // 멈춘 공일 때 모두의 자리 (tx, tz)
      const s = M.sp, f = att(s.side), R = s.type === 'throw' ? 3 : CR; [0, 1].forEach(q => shape(q, s.side === q, s.x, s.z)); [0, 1].forEach(q => { const g = gkOf(q); g.tx = -att(q) * (HX - 1.2); g.tz = clamp(s.z * 0.06, -1.5, 1.5); }); const A = field[s.side], D = field[1 - s.side], tk = P[s.i], at = (p, u, z) => { if (p) { p.tx = f * u; p.tz = z; } }, by = (L, ks) => ks.map(k => L.find(p => p.k === k && p !== tk)).filter(Boolean);
      if (s.type === 'corner') { const z = Math.sign(s.z); by(A, [9, 10, 2, 3, 7, 6]).forEach((p, i) => at(p, HX - [4.5, 7, 6, 9, 11, 16][i], z * [-2.6, 1.8, 4.4, -1, 3, -6][i])); by(D, [2, 3, 1, 4, 6, 7, 9, 8]).forEach((p, i) => at(p, HX - [3.3, 5.6, 4.8, 7.6, 9.6, 2, 13, 14][i], z * [-2.2, 1.6, 4, -0.6, 2.6, 5, -5, 5][i])); }
      if (s.type === 'pen') { [...A, ...D].forEach((p, i) => { if (p !== tk) at(p, HX - PAX - 1.4 - (i % 3) * 1.4, small ? (i - 1) * 3.5 : (i / 19 * 2 - 1) * 13); }); at(gkOf(1 - s.side), HX - 0.3, 0); }
      if (s.type === 'free' && hyp(f * HX - s.x, s.z) < 25) { const [dx, dz] = toward(s, f * HX, 0); by(D, [7, 6, 9]).forEach((p, i) => { p.tx = s.x + dx * CR - dz * (i - 1) * 0.85; p.tz = s.z + dz * CR + dx * (i - 1) * 0.85; }); }
      if (s.type === 'gk') { D.forEach(p => { p.tx = f * Math.max(p.tx * f, -HX + PAX + 2); }); }
      D.forEach(p => { const [x, z, d] = toward(s, p.tx, p.tz); if (d < R - 0.05) { p.tx = s.x + x * R; p.tz = clamp(s.z + z * R, -HZ + 0.5, HZ - 0.5); } }); const back = s.type === 'throw' ? [0, Math.sign(s.z) * 0.35] : s.type === 'gk' ? [0, 0] : toward(s, f * HX, 0).map(v => -v * 0.6); tk.tx = s.x + back[0]; tk.tz = s.z + (s.type === 'corner' ? Math.sign(s.z) * 0.3 : back[1]);
    }
    function place() {
      const s = M.sp, f = att(s.side); live.filter(p => p.out).forEach(p => { p.off = true; p.out = false; p.x = 0; p.z = -HZ - 60; p.vx = p.vz = 0; M.humans.forEach(h => { if (h.ctrl === p.i) h.ctrl = -1; }); }); roster(); M.humans.forEach(h => { if (h.ctrl < 0) h.ctrl = (nearest(field[h.side].filter(q => !M.humans.some(u => u.ctrl === q.i)), s.x, s.z) || field[h.side][0]).i; });
      live.forEach(p => { if (hyp(p.tx - p.x, p.tz - p.z) > 1.2 || p.i === s.i) { p.x = p.tx; p.z = p.tz; } p.vx = p.vz = 0; p.stun = 0; p.act = ''; p.at = 0; p.re = 0; p.cd = 0; }); const tk = P[s.i]; tk.dir = s.type === 'throw' ? (s.z > 0 ? Math.PI : 0) : Math.atan2(f * HX - s.x, -s.z);
      Object.assign(B, { x: s.x, z: s.z, y: s.type === 'throw' ? 2.1 : BR, vx: 0, vy: 0, vz: 0 }); M.own = M.last = tk.i; s.on = true; s.t = 0; s.wait = 0.8 + rnd() * 0.6; M.phase = 'play'; M.hold = s.wait; thinkT = 0.8;
    }
    function takeSP(dt) {   // 멈춘 공 차기: 사람은 방향을 정해 버튼, 컴퓨터는 잠깐 뒤
      const s = M.sp, p = P[s.i], h = human(p) || (p.gk ? M.humans.find(q => q.side === p.side) : null), L = lv(p.side), f = att(p.side); s.t += dt; p.vx = p.vz = 0; p.at += dt; if (h && hyp(h.ix, h.iz) > 0.25) turn(p, Math.atan2(h.ix, h.iz), 10 * dt);
      if (s.t < (h ? 8 : s.wait)) return; const dg = hyp(f * HX - p.x, p.z), box = field[p.side].filter(q => q !== p && q.x * f > HX - 13 && Math.abs(q.z) < 9);
      if (s.type === 'pen') shoot(p, 0.1 + rnd() * 0.5, 0, (rnd() < 0.5 ? -1 : 1) * (0.3 + rnd() * 0.7), false, L.err); else if (s.type === 'corner' && box.length) pass(p, 0.5, 0, 0, box[Math.floor(rnd() * box.length)]); else if (s.type === 'free' && dg < 23 && rnd() < 0.8) shoot(p, 0.45 + rnd() * 0.2, 0, rnd() < 0.5 ? 0.6 : -0.6, false, L.err); else { const b = choose(p); pass(p, s.type === 'gk' || (b && dist(b.m, p) > 24) ? 0.5 : 0, 0, 0, b ? b.m : null); }
    }

    /* ---------- 공이 갈 곳 미리 보기 (한 번 계산해 모두 같이 씀) ---------- */
    function trace() { path = []; let { x, y, z, vx, vy, vz } = B; for (let t = 0; t < 3.2; t += 0.1) { path.push([x, z, y, t]); vy -= GRAV * 0.1; y += vy * 0.1; if (y < BR) { y = BR; vy = vy < -1.6 ? -vy * 0.52 : 0; } const k = Math.exp(-(y > 0.4 ? 0.06 : 0.5) * 0.1); vx *= k; vz *= k; x += vx * 0.1; z += vz * 0.1; if (small) { if (Math.abs(x) > HX - BR) { x = Math.sign(x) * (HX - BR); vx *= -0.5; } if (Math.abs(z) > HZ - BR) { z = Math.sign(z) * (HZ - BR); vz *= -0.62; } } } path.at = M.t; }
    function meet(p, sp) { if (!path || M.t - path.at > 0.1) trace(); const e = M.t - path.at; for (const q of path) if (q[2] < 2.1 && hyp(q[0] - p.x, q[1] - p.z) <= sp * Math.max(0, q[3] - e) + 0.5) return [q[0], q[1], q[3]]; const q = path[path.length - 1]; return [q[0], q[1], 3.2 + hyp(q[0] - p.x, q[1] - p.z) / sp]; }

    /* ---------- 팀 움직임 (0.2초마다): 자리 · 막을 사람 · 공 쫓을 사람 ---------- */
    function shape2(side, has, bx, bz) {   // 2대2: 공격 = 공보다 앞 반대쪽으로 벌림 · 수비 = 공과 우리 골대 사이
      const f = att(side), bu = bx * f, o1 = M.own >= 0 ? P[M.own] : null, gk = !o1 || o1.gk;
      field[side].forEach(p => { const w = p.k === 9 ? -1 : 1; let u, z; if (has) { u = bu + (gk ? 9 : 6.5); z = (gk ? w : bz > 0 ? -1 : 1) * 5 + Math.sin(M.t * 0.9 + p.i) * 1.6; } else { u = -HX + (bu + HX) * 0.6; z = bz * 0.55 + w * 1.6 + Math.sin(M.t * 0.9 + p.i) * 1.3; } p.tx = f * clamp(u, -HX + 2.5, HX - 4.5); p.tz = clamp(z, -HZ + 1, HZ - 1); p.role = ''; });
    }
    function shape(side, has, bx, bz) {
      if (small) return shape2(side, has, bx, bz); const f = att(side), bu = bx * f, line = lineOf(side);
      field[side].forEach(p => {
        const k = p.k, w = FORM[k][1], wide = k === 1 || k === 4 || k === 5 || k === 8; let u, z;
        if (has) { u = k < 5 ? clamp(bu - 17, -28, 8) + (wide ? 7 : 0) : k < 9 ? clamp(bu - 4, -22, 26) + (wide ? 6 : 0) : bu + 12; z = w * (wide ? 1.15 : 1) + bz * (wide ? 0.12 : 0.3); if (k > 8) { u = Math.max(u, 8); u = clamp(u, -6, line - 0.7); z += Math.sin(M.t * 0.7 + p.i) * 3; if (bu > 22) { u = Math.min(line - 0.4, HX - 5 - (k - 9) * 4); z = (k === 9 ? -1 : 1) * 2.5 + bz * 0.12; } } else if (wide && k > 4 && bu > 20 && Math.sign(bz) !== Math.sign(w)) { u = HX - 9; z = Math.sign(w) * 6; } u = Math.min(u, line - 0.5); } else { u = k < 5 ? clamp(bu - 9, -34, -4) + (wide ? 1 : 0) : k < 9 ? clamp(bu - 1, -25, 12) : clamp(bu + 11, -10, 16); z = w * 0.72 + bz * (k < 9 ? 0.4 : 0.25); if (k < 5 && bu < -26) z = w * 0.5 + bz * 0.25; }
        const t = M.t * (0.75 + (p.i % 5) * 0.07) + p.i * 1.9; u += Math.sin(t) * (k < 5 ? 0.9 : 1.9); z += Math.cos(t * 0.85) * (k < 5 ? 1.5 : 2.3); if (has) u = Math.min(u, line - 0.4);   // 공이 멈춰 있어도 서 있지 않고 빈 곳을 찾아 계속 움직임
        p.tx = f * clamp(u, -HX + 2, HX - 1.5); p.tz = clamp(z, -HZ + 1.5, HZ - 1.5); p.role = '';
      });
    }
    function think() {
      const o1 = M.own >= 0 ? P[M.own] : null, ps = o1 ? o1.side : M.last >= 0 ? P[M.last].side : 0;
      [0, 1].forEach(s => {
        const has = o1 ? o1.side === s : ps === s, f = att(s), L = lv(s), hs = M.humans.filter(h => h.side === s); shape(s, has, B.x, B.z); const F = field[s];
        if (!has) {                                             // 가까운 상대 막기 (골대 쪽에 섬)
          const foes = field[1 - s].filter(q => q !== o1).sort((a, b) => (a.x - b.x) * f), used = new Set(); foes.forEach(q => { if (q.x * f > 8) return; let b = null, bd = 9; F.forEach(p => { if (used.has(p.i) || (p.k > 8 && !small)) return; const d = hyp(p.tx - q.x, p.tz - q.z); if (d < bd) { b = p; bd = d; } }); if (!b) return; used.add(b.i); const [dx, dz] = toward(q, -f * HX, 0); b.tx += (q.x + dx * 1.7 - b.tx) * 0.5; b.tz += (q.z + dz * 1.7 - b.tz) * 0.5; });
          if (o1 && !o1.gk) { const gz = [o1.x - f * 1.2, o1.z], R = F.slice().sort((a, b) => hyp(a.x - gz[0], a.z - gz[1]) - hyp(b.x - gz[0], b.z - gz[1])), hc = hs.some(h => dist(P[h.ctrl], o1) < 2.5 && (hyp(h.ix, h.iz) > 0.2 || h.press)), n = (hc ? 0 : 1) + (hs.some(h => h.help) ? 1 : 0) + (!hs.length && o.level === 'hard' && inPA(s, B.x - f * 8, B.z) ? 1 : 0); let c = 0; for (const p of R) { if (c >= n) break; if (human(p)) continue; p.role = 'press'; c++; } if (!c && !hs.length) R[0].role = 'press'; const cov = R.find(p => !p.role && !human(p) && p.k < 9); if (cov) { const [dx, dz] = toward(o1, -f * HX, 0); cov.tx = o1.x + dx * 4.5; cov.tz = o1.z + dz * 4.5; cov.role = 'cover'; } }
        }
        if (!o1) { let b = null, bt = 9; F.forEach(p => { if (p.stun > 0.3) return; const t = meet(p, RUN * L.run)[2]; if (t < bt) { b = p; bt = t; } }); if (b) b.role = 'chase'; if (M.to >= 0 && P[M.to].side === s) P[M.to].role = 'chase'; if (b && human(b) && hyp(human(b).ix, human(b).iz) > 0.2) { let c = null, ct = 9; F.forEach(p => { if (p === b || human(p)) return; const t = meet(p, RUN * L.run)[2]; if (t < ct) { c = p; ct = t; } }); if (c && ct < bt + 0.8) c.role = 'chase'; } }
        else if (has && !o1.gk && !M.sp) { if (rnd() < (hs.length ? 0.2 : 0.12)) { const q = F.filter(p => p.k > 4 && p !== o1 && !human(p) && dist(p, o1) < 26); const r = q[Math.floor(rnd() * q.length)]; if (r) r.runT = M.t + 1.4; } const line = lineOf(s); F.forEach(p => { if (p.runT > M.t) { p.tx = f * Math.min(small ? HX - 3.5 : line - 0.25, p.x * f + 8); p.role = 'run'; } }); }
      });
      if (M.sp && M.sp.on) field[1 - M.sp.side].forEach(p => { const R = M.sp.type === 'throw' ? 3 : CR, [x, z, d] = toward(B, p.tx, p.tz); if (d < R) { p.tx = B.x + x * R; p.tz = B.z + z * R; } p.role = ''; });
    }

    /* ---------- 컴퓨터 선수: 돌려주는 값 [x 방향, z 방향, 세기] ---------- */
    function goTo(p, x, z, slack) { const [dx, dz, d] = toward(p, x, z); return d < (slack || 0.25) ? [0, 0, 0] : [dx, dz, Math.min(1, d / 1.2)]; }
    function choose(p) {   // 가장 좋은 패스 상대
      const f = att(p.side), line = lineOf(p.side); let b = null; field[p.side].forEach(m => { if (m === p || (m.x * f > line + 0.2 && !M.sp) || m.stun > 0) return; const d = dist(p, m); if (d < 4 || d > 34) return; const lane = open(p, m), space = Math.min(6, ...field[1 - p.side].map(q => dist(q, m))), lob = lane < 1.1 || d > 24; let s = clamp((m.x - p.x) * f, -12, 20) * 0.105 + space * 0.2 + (lob ? -0.5 : Math.min(lane, 2.5) * 0.35) - Math.abs(d - 13) * 0.03 + (M.call === m.i ? 3 : 0); if (lob && d < 11) s -= 1; if (!b || s > b.s) b = { m, s, lob }; }); return b;
    }
    function ai(p, dt) {
      const L = lv(p.side), f = att(p.side), gx = f * HX;
      if (M.own === p.i) {                                          // 내가 공을 가짐
        const near = nearest(field[1 - p.side], p.x, p.z), dn = near ? dist(near, p) : 9, ahead = near && (near.x - p.x) * f > -0.6, dg = hyp(gx - p.x, p.z), u = p.x * f; p.th -= dt;
        if (p.th <= 0) {
          p.th = 0.12 + L.slow * (0.6 + rnd()); const ang = Math.abs(p.z) / Math.max(1, HX - u), sc = small ? (dg < 9 ? 1 : dg < 13 ? 0.6 : dg < 17 ? 0.2 : 0) : dg < 11 ? 1 : dg < 16 ? 0.75 : dg < 21 ? 0.42 : dg < 27 ? 0.12 : 0;
          if (ang < 1.9 && rnd() < sc * L.shoot) { const strong = dg > 12 ? rnd() < 0.75 : rnd() < 0.3, soft = !strong && dg < 9 && rnd() < 0.35; shoot(p, soft ? (rnd() < 0.2 ? 0.4 : 0.1) : strong ? 0.42 + rnd() * 0.3 : 0.1, 0, rnd() < 0.5 ? 0 : (rnd() - 0.5) * 2, soft, L.err); return [0, 0, 0]; }
          const cross = !small && u > HX - 13 && Math.abs(p.z) > 10, box = cross && field[p.side].filter(q => q !== p && q.x * f > HX - 12 && Math.abs(q.z) < 8); if (cross && box.length && rnd() < 0.6 * L.pas) { pass(p, 0.5, 0, 0, box[Math.floor(rnd() * box.length)]); return [0, 0, 0]; }
          const b = choose(p), pushed = dn < 3.2 && (ahead || dn < 1.7), stay = pushed ? 0.7 : 2.15 + (dg < 20 ? 0.4 : 0); if (b && b.s + (rnd() - 0.5) * 0.8 > stay && rnd() < L.pas) { pass(p, b.lob ? 0.4 : 0, 0, 0, b.m); return [0, 0, 0]; }
        }
        const wing = !small && Math.abs(p.z) > 9 && u < HX - 14; let x = gx - p.x, z = (wing ? p.z : (p.z > 0 ? 1.6 : -1.6)) - p.z; const n = hyp(x, z) || 1; x /= n; z /= n; if (dn < 4 && ahead) { const s = Math.sign(p.z - near.z) || (p.i % 2 ? 1 : -1), e = (4 - dn) / 4, edge = Math.abs(p.z + s * 2) > HZ - 0.8 ? -1 : 1; z += s * edge * 1.7 * e; x *= 1 - 0.45 * e; } const q = hyp(x, z) || 1; return [x / q, z / q, 1];
      }
      if (p.role === 'chase' && M.own < 0) { const a = meet(p, RUN * L.run); return goTo(p, a[0], a[1], 0.1); }
      if (p.role === 'press' && M.own >= 0) { const o1 = P[M.own], d = hyp(B.x - p.x, B.z - p.z), lead = clamp(d * 0.12, 0, 0.7), box = inPA(p.side, B.x, B.z); if (d < 1.35 && rnd() < L.tack * dt) poke(p); else if (d > 1.3 && d < 2.6 && rnd() < L.tack * (box ? 0.04 : 0.16) * dt) slide(p, 0, 0); return goTo(p, B.x + o1.vx * lead - (d > 1.8 ? f * 0.8 : 0), B.z + o1.vz * lead, 0.1); }
      const g = goTo(p, p.tx, p.tz, p.vx * p.vx + p.vz * p.vz > 0.2 ? 0.3 : 0.9), d = hyp(p.tx - p.x, p.tz - p.z); return [g[0], g[1], p.role ? g[2] : Math.min(g[2], 0.38 + d / 9)];   // 급하지 않으면 가볍게 뜀
    }

    /* ---------- 골키퍼 ---------- */
    function keeper(p, dt) {
      const f = att(p.side), gx = -f * HX, L = lv(p.side), mine = M.own === p.i;
      if (mine) { if (M.sp) return; M.hold -= dt; p.vx *= 0.8; p.vz *= 0.8; const h = M.humans.find(q => q.side === p.side); if (h && hyp(h.ix, h.iz) > 0.25) turn(p, Math.atan2(h.ix, h.iz), 10 * dt); else turn(p, f > 0 ? Math.PI / 2 : -Math.PI / 2, 10 * dt); if (M.hold <= (h ? -3 : 0)) { const b = choose(p); pass(p, !b || b.lob || rnd() < 0.4 ? 0.5 : 0, 0, 0, b && b.m); } return; }
      if (p.act === 'dive') { p.z = clamp(p.z + p.sz * L.gs * Math.max(0, 1 - p.at / 0.55) * dt, -GZ - 0.4, GZ + 0.4); if (p.at > 1.05) act(p, ''); }
      const o1 = M.own >= 0 ? P[M.own] : null, sp = hyp(B.vx, B.vz), tow = B.vx * -f > 5 && !o1, pen = M.sp && M.sp.type === 'pen' && M.sp.side !== p.side; let tx, tz, s = 4.8;
      if (pen) { tx = gx + f * 0.3; tz = Math.sin(M.t * 3) * 0.5; } else if (tow && sp > 6.5) {               // 골대로 오는 공
        const t = (p.x - B.x) / B.vx, z = B.z + B.vz * t, y = B.y + B.vy * t - GRAV * t * t / 2; p.re += dt; tx = p.x; tz = p.z;
        if (t > -0.05 && t < 1.5 && Math.abs(z) < GZ + 0.8 && y < GH + 0.9 && p.re > L.gk && !M.so) { if (p.act !== 'dive') { const e = z - p.z; if (Math.abs(e) > 0.55 && t < 0.55) { act(p, 'dive'); p.sz = Math.sign(e); } else tz = clamp(z, -GZ, GZ); } }
      } else {
        p.re = 0; const near = Math.min(...field[1 - p.side].map(q => hyp(q.x - B.x, q.z - B.z))), db = hyp(B.x - p.x, B.z - p.z), dG = hyp(B.x - gx, B.z);
        if (!o1 && inPA(p.side, B.x, B.z) && db < near + 0.8 && B.y < 2.6) { tx = B.x; tz = B.z; s = 6.4; } else if (o1 && o1.side !== p.side && dG < 11 && Math.abs(B.z) < 8) { tx = gx + (B.x - gx) * 0.42; tz = B.z * 0.45; s = 5.4; } else { const out = clamp(2.4 + (dG - 14) * 0.09, 1, 7), a = Math.atan2(B.z, Math.abs(B.x - gx) + 1.5); tx = gx + f * out; tz = clamp(Math.sin(a) * 3.2, -2.5, 2.5); }
      }
      if (p.act !== 'dive') { const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz), v = Math.min(s, d * 7); p.vx = d ? dx / d * v : 0; p.vz = d ? dz / d * v : 0; p.x += p.vx * dt; p.z += p.vz * dt; const [bx, bz] = toward(p, B.x, B.z); p.dir = Math.atan2(bx, bz); } else p.vx = p.vz = 0;
      if (p.cd > 0 || M.sp || (o1 && o1.side === p.side)) return; const dive = p.act === 'dive', d = hyp(B.x - p.x, B.z - p.z); if (!inPA(p.side, B.x, B.z)) return;
      if (o1) { if (!dive && d < 1 && rnd() < 4 * dt) { lose(o1, p, false); gain(p); ev('save', p.x, p.z, 0); } return; }
      const step = Math.abs(B.vx) * dt, rz = dive ? (p.at < 0.6 ? 1.05 : 0.6) : 0.65, cz = p.z + (dive ? p.sz * 0.3 : 0);
      if (Math.abs(B.x - p.x) < 0.4 + step && Math.abs(B.z - cz) < rz && B.y < (dive ? 1.75 : 2.6)) {
        const near = 1 - Math.abs(B.z - cz) / rz; if (sp > 6.5) M.stat.save[p.side]++;
        if (sp < 13 || rnd() < near * 0.7) { ev('save', p.x, p.z, sp > 6.5 ? 1 : 0); offs = []; gain(p); } else { const wide = Math.sign(B.z - p.z) || 1; B.vx = f * (3 + rnd() * 4) * (rnd() < 0.35 ? -1 : 1); B.vz = wide * (4 + rnd() * 5); B.vy = 2 + rnd() * 3; M.last = p.i; M.to = -1; path = null; p.cd = 0.5; ev('save', p.x, p.z, 1); }
      }
    }

    /* ---------- 달리기와 체력 ---------- */
    const rest1 = (p, dt, k) => { p.dash = false; p.en = Math.min(1, p.en + FILL * k * dt); if (p.tired && p.en >= REST) p.tired = false; };
    function dashAI(p, L) {   // 컴퓨터는 공을 쫓을 때 · 뒷공간으로 뛸 때 · 멀리서 돌아올 때 · 앞이 비었을 때 달림
      if (p.en < (p.dash ? 0.12 : L.dash)) return false; const f = att(p.side); if (M.own === p.i) return !field[1 - p.side].some(q => { const u = (q.x - p.x) * f; return u > 0 && u < 7 && Math.abs(q.z - p.z) < 4; });
      const d = hyp(B.x - p.x, B.z - p.z); return p.role === 'run' || ((p.role === 'chase' || p.role === 'press') && d > 2) || (p.role === 'cover' && d > 7) || hyp(p.tx - p.x, p.tz - p.z) > 12;
    }
    function stamina(p, h, L, on, dt) {   // → 빠르기 배수
      if (!on || p.tired || p.stun > 0 || p.act === 'shot' || (h && h.ch && M.own === p.i) || !(h ? h.dash : dashAI(p, L))) { rest1(p, dt, on ? 1 : 1.6); return 1; }
      p.dash = true; p.en -= USE * dt; if (p.en <= 0) { p.en = 0; p.tired = true; } return M.own === p.i ? DASHB : DASH;
    }

    /* ---------- 한 걸음 ---------- */
    function move(p, dt) {
      p.at += dt; p.cd -= dt; p.pcd -= dt; if (p.act && p.act !== 'dive' && p.act !== 'slide' && p.act !== 'fall' && p.at > 0.42) act(p, '');
      if (p.stun > 0) { p.stun -= dt; if (p.stun <= 0 && p.act === 'fall') act(p, ''); }
      if (p.gk) return keeper(p, dt);
      if (p.act === 'slide') { const v = p.at < 0.42 ? 9.8 - p.at * 12 : 0; p.vx = p.sx * v; p.vz = p.sz * v; p.x += p.vx * dt; p.z += p.vz * dt; tackles(p); if (p.at > 0.85) act(p, ''); return; }
      const h = human(p), L = lv(p.side); let d, top = RUN; if (h) { const n = hyp(h.ix, h.iz); d = n > 0.12 ? [h.ix / n, h.iz / n, Math.min(1, n)] : [0, 0, 0]; if (M.own < 0 && ((n <= 0.12 && M.to === p.i) || (armed(h) && look(p).k))) { const a = meet(p, RUN); d = goTo(p, a[0], a[1], 0.1); } if (h.press && M.own >= 0 && P[M.own].side !== p.side) { const g = goTo(p, B.x, B.z, 0.5); if (n <= 0.12 || hyp(B.x - p.x, B.z - p.z) < 4) d = g; } if (h.ch && M.own === p.i) top *= 0.75; } else { d = ai(p, dt); top *= L.run; }
      if (M.phase !== 'play') return; top *= stamina(p, h, L, d[2] > 0.5, dt); if (M.own === p.i) top *= DRIB / RUN; if (p.stun > 0) top *= p.act === 'fall' ? 0 : 0.35; if (p.act === 'shot') top *= 0.5;
      const ax = d[0] * d[2] * top - p.vx, az = d[1] * d[2] * top - p.vz, a = hyp(ax, az), k = a ? Math.min(1, 32 * dt / a) : 0; p.vx += ax * k; p.vz += az * k; p.x += p.vx * dt; p.z += p.vz * dt;
      const sp = hyp(p.vx, p.vz); if (sp > 0.6 && !(p.act === 'shot' && p.at < 0.25)) turn(p, Math.atan2(p.vx, p.vz), 14 * dt); else if (sp <= 0.6 && M.own !== p.i && !p.act) { const [x, z] = toward(p, B.x, B.z); turn(p, Math.atan2(x, z), 7 * dt); }
      tackles(p);
    }
    function bump() {
      const n = live.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = live[i], b = live[j], dx = b.x - a.x, dz = b.z - a.z; if (dx > 0.8 || dx < -0.8 || dz > 0.8 || dz < -0.8) continue; const d = hyp(dx, dz) || 0.01, m = 0.74; if (d < m && a.act !== 'slide' && b.act !== 'slide') { const k = (m - d) / 2 / d, fa = M.sp && M.sp.i === a.i ? 0 : 1, fb = M.sp && M.sp.i === b.i ? 0 : 1; a.x -= dx * k * fa; a.z -= dz * k * fa; b.x += dx * k * fb; b.z += dz * k * fb; } }
      live.forEach(p => { const own = small && !M.so ? -0.35 : M.own === p.i && !M.sp ? -0.55 : 1.6; p.x = clamp(p.x, -HX - own, HX + own); p.z = clamp(p.z, -HZ - own, HZ + own); });
    }
    function fly(dt) {   // 공 움직임 (바닥에서 튀고 느려짐)
      const air = B.y > BR + 0.02 || B.vy > 0.1; B.vy -= GRAV * dt; const k = Math.exp(-(air ? 0.04 : 0.5) * dt); B.vx *= k; B.vz *= k; if (!air) { const v = hyp(B.vx, B.vz), n = v > 0 ? Math.max(0, v - 1.1 * dt) / v : 0; B.vx *= n; B.vz *= n; }
      B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; if (B.y < BR) { B.y = BR; if (B.vy < -1.6) { ev('bounce', B.x, B.z, Math.min(1, -B.vy / 9)); B.vy *= -0.52; B.vx *= 0.84; B.vz *= 0.84; } else B.vy = 0; }
    }
    function rest(dt) {   // 멈춘 동안의 공: 그물 안이면 그물에, 밖이면 광고판에 부딪힘
      fly(dt); const s = Math.sign(B.x), net = M.phase === 'goal' || M.inNet; if (net) { if (Math.abs(B.x) > HX + 1.5) { B.x = s * (HX + 1.5); B.vx *= -0.12; B.vz *= 0.5; } if (Math.abs(B.x) > HX) B.z = clamp(B.z, -GZ + 0.25, GZ - 0.25); const e = Math.exp(-1.6 * dt); B.vx *= e; B.vz *= e; } else { const wx = small ? -BR : 3.4, wz = small ? -BR : 3; if (Math.abs(B.x) > HX + wx) { B.x = s * (HX + wx); B.vx *= -0.4; } if (Math.abs(B.z) > HZ + wz) { B.z = Math.sign(B.z) * (HZ + wz); B.vz *= -0.4; } }
    }
    function ballStep(dt) {
      if (M.own >= 0) { const p = P[M.own]; if (M.sp) { if (M.sp.type === 'throw') { B.x = p.x + Math.sin(p.dir) * 0.1; B.z = p.z + Math.cos(p.dir) * 0.1; } return; } const r = p.gk ? 0.42 : (p.dash ? 0.85 : 0.6) + 0.2 * Math.abs(Math.sin(M.t * 9)) * Math.min(1, hyp(p.vx, p.vz) / 5), tx = p.x + Math.sin(p.dir) * r, tz = p.z + Math.cos(p.dir) * r, ty = p.gk ? 1.15 : BR, k = Math.min(1, 22 * dt); B.x += (tx - B.x) * k + p.vx * dt * (1 - k); B.z += (tz - B.z) * k + p.vz * dt * (1 - k); B.y += (ty - B.y) * Math.min(1, 14 * dt); B.vx = p.vx; B.vz = p.vz; B.vy = 0; B.x = clamp(B.x, -HX + BR, HX - BR); B.z = clamp(B.z, -HZ + BR, HZ - BR); return; }
      M.toT -= dt; if (M.toT <= 0) M.to = -1; const px = B.x; fly(dt); const s = Math.sign(B.x), az = Math.abs(B.z), ls = M.last >= 0 ? P[M.last].side : 0;
      if (Math.abs(B.x) > HX && Math.abs(px) <= HX) {              // 골라인을 지나는 순간: 골대에 맞았는지
        const post = Math.abs(az - GZ) < 0.2 && B.y < GH + 0.1, bar = Math.abs(B.y - GH) < 0.2 && az < GZ + 0.1; if (post || bar) { B.x = s * (HX - 0.05); ev('post', B.x, B.z, 1); B.vx *= -0.55; if (bar) B.vy = B.y > GH ? 4 : -2; if (post) B.vz += (az > GZ ? 1 : -1) * Math.sign(B.z) * 1.5; path = null; } else if (az < GZ && B.y < GH) { M.inNet = true; return goal(s * att(0) > 0 ? 0 : 1); }
      }
      if (small && !M.so) {                                         // 2대2: 둘레 벽에 튕김
        if (Math.abs(B.x) > HX) { B.x = s * (HX - BR); ev('wall', B.x, B.z, Math.min(1, Math.abs(B.vx) / 14)); B.vx = -s * Math.max(1, Math.abs(B.vx) * 0.5); path = null; }
        if (az > HZ - BR) { B.z = Math.sign(B.z) * (HZ - BR); ev('wall', B.x, B.z, Math.min(1, Math.abs(B.vz) / 9)); B.vz *= -0.62; path = null; }
      }
      if (Math.abs(B.x) > HX + BR) { if (M.so) return soDone(false); const atk = s * att(0) > 0 ? 0 : 1; return ls === atk ? stop('gk', 1 - atk, B.x, B.z) : stop('corner', atk, B.x, B.z); }
      if (az > HZ + BR) return stop('throw', 1 - ls, B.x, B.z);
      if (M.so) { if (M.t - M.penT > 2.4 || (hyp(B.vx, B.vz) < 1 && M.t - M.penT > 0.6)) soDone(false); return; }
      let best = null, bd = 9, jump = false; live.forEach(p => { if (p.gk || p.cd > 0 || p.stun > 0 || p.act === 'slide') return; const d = hyp(B.x - p.x, B.z - p.z), hd = B.y > 1.35 && M.humans.some(h => h.ctrl === p.i && armed(h)), r = hd ? 1.2 : M.to === p.i ? 1.05 : 0.8; if (d < r && d - (hd ? 0.3 : 0) < bd) { best = p; bd = d - (hd ? 0.3 : 0); jump = hd; } }); if (!best || B.y > (jump ? 2.6 : 2.35) || (B.y > 1.75 && !(jump || M.to === best.i || best.k < 5 || best.k > 8))) return;
      const rs = hyp(B.vx - best.vx, B.vz - best.vz), lim = M.to === best.i ? 32 : ls === best.side ? 20 : 15; if (rs < lim) gain(best); else if (bd < 0.55) { if (offs.includes(best.i) && ls === best.side) return gain(best); offs = []; B.vx = -B.vx * 0.22 + gauss() * 3; B.vz = B.vz * 0.4 + gauss() * 4; B.vy = 2.5; M.last = best.i; M.to = -1; path = null; best.cd = 0.35; ev('block', B.x, B.z, 0.6); }   // 센 슛은 몸에 맞고 튕김
    }
    function goal(side) {
      if (M.so) return soDone(true); const w = P[M.last]; M.scorer = w && w.side === side && !w.gk ? w.i : kicker >= 0 && P[kicker].side === side ? kicker : -1; M.own2 = M.scorer < 0; M.score[side]++; M.win = side; M.phase = 'goal'; M.timer = 3.2; M.own = M.to = -1; ev('goal', B.x, B.z, B.x > 0 ? 0 : 1); freeHands();
    }

    /* ---------- 승부차기 ---------- */
    const ORDER = [10, 9, 8, 5, 7, 6, 4, 1, 3, 2];
    function soStart() { M.so = { side: 0, n: 0, first: rnd() < 0.5 ? 0 : 1, sc: [0, 0], log: [[], []] }; M.time = 0; ev('so', 0, 0, 0); soKick(); }
    function soKick() {
      const q = M.so; q.side = (q.n + q.first) % 2; const L = ORDER.map(k => all[q.side][k]).filter(p => !p.off), tk = L[Math.floor(q.n / 2) % L.length], gk = gkOf(1 - q.side); live.forEach(p => { p.act = ''; p.at = 0; p.stun = 0; p.vx = p.vz = 0; p.x = (p.side ? 1 : -1) * (1.5 + (p.k % 5) * 1.1); p.z = -3 + Math.floor(p.k / 5) * 2; p.dir = Math.PI / 2; }); const og = gkOf(q.side); og.x = HX - 6; og.z = -HZ + 6;
      gk.x = HX - 0.3; gk.z = 0; gk.dir = -Math.PI / 2; tk.x = HX - SPOT - 0.7; tk.z = 0; Object.assign(B, { x: HX - SPOT, y: BR, z: 0, vx: 0, vy: 0, vz: 0 }); M.own = M.last = tk.i; M.to = -1; M.inNet = false; M.sp = { type: 'pen', side: q.side, x: B.x, z: 0, i: tk.i, t: 0, on: true, wait: 1.3 + rnd() }; M.phase = 'play'; freeHands();
      const hs = M.humans.filter(h => h.side === q.side); if (hs.length) { hs[0].ctrl === tk.i || M.humans.some(h => h.ctrl === tk.i) || (hs[Math.floor(q.n / 2) % hs.length].ctrl = tk.i); }
    }
    function soDone(ok) {
      const q = M.so; if (M.phase !== 'play') return; q.log[q.side].push(ok ? 1 : 0); if (ok) { q.sc[q.side]++; M.inNet = true; } ev(ok ? 'goal' : 'nogoal', B.x, B.z, 0); M.scorer = ok ? kicker : -1; M.win = ok ? q.side : 1 - q.side; q.n++; M.own = -1; M.sp = null; M.phase = 'dead'; M.timer = 1.7;
      const a = q.log[0].length, b = q.log[1].length, l = [Math.max(0, 5 - a), Math.max(0, 5 - b)]; q.end = a >= 5 && b >= 5 ? a === b && q.sc[0] !== q.sc[1] : q.sc[0] > q.sc[1] + l[1] || q.sc[1] > q.sc[0] + l[0];
    }
    function end() { M.phase = 'over'; const s = M.so ? M.so.sc : M.score; M.win = s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1; M.own = -1; ev('whistle', 0, 0, 3); }

    M.step = dt => {
      M.t += dt; if (M.phase !== 'play') live.forEach(p => rest1(p, dt, 1.6));
      if (M.phase === 'count') { M.count -= dt; live.forEach(p => { p.at += dt; }); if (M.count <= 0) { M.phase = 'play'; M.inNet = false; if (M.own >= 0) P[M.own].safe = M.t + 1.8;   /* 시작하자마자 뺏기지 않게 */ ev('whistle', 0, 0, 1); } return; }
      if (M.phase === 'half') { M.timer -= dt; live.forEach(p => { p.at += dt; p.vx *= 0.9; p.vz *= 0.9; p.x += p.vx * dt; p.z += p.vz * dt; if (p.at > 1) p.act = ''; }); if (M.timer <= 0) { M.half = 2; M.flip = -1; M.time = HALF; roster(); live.forEach(p => { p.en = 1; p.tired = false; }); kickoff(1 - (o.first || 0)); M.count = 2; } return; }
      if (M.phase === 'dead') {                                  // 휘슬 뒤: 모두 자기 자리로
        M.timer -= dt; rest(dt); if (!M.so) live.forEach(p => { p.at += dt; if (p.stun > 0) p.stun -= dt; if (p.act && p.at > (p.act === 'fall' ? 1 : 0.8)) act(p, ''); if (p.act === 'fall') return; const g = goTo(p, p.tx, p.tz, 0.3), k = Math.min(1, 7 * dt), v = p.out ? 1 : Math.min(9.5, 3 + hyp(p.tx - p.x, p.tz - p.z) * 0.8); p.vx += (g[0] * g[2] * v - p.vx) * k; p.vz += (g[1] * g[2] * v - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; const [x, z] = toward(p, M.sp.x, M.sp.z); turn(p, hyp(p.vx, p.vz) > 0.8 ? Math.atan2(p.vx, p.vz) : Math.atan2(x, z), 9 * dt); }); else live.forEach(p => { p.at += dt; if (p.at > 1.1) p.act = ''; });
        if (M.timer <= 0) { if (M.so) { if (M.so.end) return end(); soKick(); } else place(); } return;
      }
      if (M.phase === 'goal' || M.phase === 'over') {
        rest(dt); const c = M.scorer >= 0 ? P[M.scorer] : null, f = att(M.win < 0 ? 0 : M.win); live.forEach(p => { p.at += dt; if (p.act !== 'fall' || p.at > 1) p.act = p.act === 'dive' && p.at < 1.4 ? 'dive' : ''; let x = 0, z = 0; if (p.side === M.win && !p.gk && M.phase === 'goal' && c) { const n = p.k - 5, q = goTo(p, p === c ? f * (HX - 7) : c.x + Math.cos(n) * 1.7, p === c ? Math.sign(c.z || 1) * (HZ - 7) : c.z + Math.sin(n) * 1.5, 0.5); if (p === c || dist(p, c) < 22) { x = q[0] * q[2] * (p === c ? 5.4 : 6.4); z = q[1] * q[2] * (p === c ? 5.4 : 6.4); } } const k = Math.min(1, 6 * dt); p.vx += (x - p.vx) * k; p.vz += (z - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; turn(p, hyp(p.vx, p.vz) > 0.6 ? Math.atan2(p.vx, p.vz) : p.side === M.win ? 0 : p.dir, 8 * dt); }); bump();
        if (M.phase === 'goal') { M.timer -= dt; if (M.timer <= 0) { const w = M.win; M.win = -1; M.inNet = false; kickoff(1 - w); M.count = 1.2; if (M.time <= 0) over(); } } return;
      }
      if (!M.so) { M.time -= dt; if (M.own >= 0) M.stat.own[P[M.own].side] += dt; const fast = M.own < 0 && M.t - (M.shotT || -9) < 1.6 && hyp(B.vx, B.vz) > 8; if (M.time <= 0 && !(fast && M.time > -1.6) && !(M.sp && M.sp.type === 'pen' && M.time > -9)) return over(); }
      if (M.sp) takeSP(dt); if (M.phase !== 'play') return;
      if (M.so) { live.forEach(p => { if (p.gk && p.side !== M.so.side) { p.at += dt; p.cd -= dt; keeper(p, dt); } else { p.at += dt; if (p.act && p.at > 0.5) p.act = ''; } }); if (M.phase === 'play') ballStep(dt); return; }
      thinkT -= dt; if (thinkT <= 0) { thinkT = 0.2; think(); } for (const p of live) { if (M.sp && M.sp.i === p.i) continue; move(p, dt); if (M.phase !== 'play') return; } bump(); if (M.humans.length) strikes(); ballStep(dt);
    };
    function over() { M.time = 0; if (M.half === 1) { M.phase = 'half'; M.timer = 2.6; M.own = M.to = -1; M.sp = null; freeHands(); ev('half', 0, 0, 2); ev('whistle', 0, 0, 2); return; } if (M.score[0] !== M.score[1] || o.noSO) return end(); roster(); soStart(); }
    M.kickoff = kickoff; M.takeEv = () => M.ev.splice(0); kickoff(o.first || 0); return M;
  }
  return { id: Z.id, isSmall: !!small, create, HX, HZ, GZ, GH, BR, HOLD, FULL, LV, PAX, PAZ, GAX, GAZ, SPOT, CR, num };
  }
  root.GoSoccerRule = make(BIG); root.GoSoccerRule.small = make(SMALL);
})(typeof window === 'undefined' ? globalThis : window);
