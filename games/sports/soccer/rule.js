/*
 * gogo?gogo! — 아바타 축구 규칙 (GoSoccerRule) · 화면과 상관없이 계산만 함 (node 에서도 돌아감: 작업도구/축구/bal.js)
 *  - 단위 m. x = 골대 쪽 길이(-20 왼쪽 골 ~ +20 오른쪽 골), z = 폭(-12 먼 쪽 ~ +12 가까운 쪽), y = 높이. 편 0 은 오른쪽(+x)으로 공격
 *  - 선수 p[0·1] = 편 0, p[2·3] = 편 1, p[4] = 편 0 골키퍼, p[5] = 편 1 골키퍼. 벽(보드)이 있어 공은 밖으로 나가지 않음
 *  - 사람(humans) = { side, ctrl(지금 움직이는 선수), ix, iz(조이스틱 -1~1) } + press(h, 버튼) / release(h, 버튼, 누른 초)
 *    버튼: shot · pass · short. 우리 편 공이면 슛·패스·짧은 슛, 상대 공이면 태클·선수 바꾸기·공 뺏기
 *  - ev = 이번에 생긴 일(소리·효과용): kick goal save post tackle steal wall whistle
 */
(function (root) {
  'use strict';
  const HX = 20, HZ = 12, GZ = 2.5, GH = 2.3, BR = 0.2, GRAV = 14;
  const RUN = 6.7, DRIB = 6, HOLD = 0.26;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = Math.hypot;
  // 컴퓨터: run 빠르기 · slow 생각하는 사이(초) · shoot 슛 적극성 · err 슛 실수 · poke 뺏기 성공률 · tack 1초에 뺏기를 시도하는 횟수 · gk 골키퍼 반응(초) · gs 골키퍼 몸 날리는 빠르기
  const LV = {
    easy: { run: 0.84, slow: 0.36, shoot: 0.75, err: 1.7, poke: 0.3, tack: 0.7, gk: 0.3, gs: 5 },
    normal: { run: 0.93, slow: 0.22, shoot: 0.95, err: 1.2, poke: 0.42, tack: 1.2, gk: 0.23, gs: 6.2 },
    hard: { run: 1, slow: 0.12, shoot: 1.1, err: 0.85, poke: 0.52, tack: 1.9, gk: 0.18, gs: 7.2 }
  };
  const MATE = { run: 0.94, slow: 0.25, shoot: 0.9, err: 1, poke: 0.42, tack: 1.2, gk: 0.26, gs: 5.9 };   // 사람이 있는 편의 컴퓨터

  function create(o) {
    const rnd = o.rnd || Math.random, gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.15;
    const M = { p: [], ball: { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0 }, own: -1, last: -1, to: -1, toT: 0, call: -1, hold: 0, humans: o.humans || [], score: [0, 0], time: o.sec || 120, golden: false, phase: 'count', count: 3, timer: 0, t: 0, ev: [], scorer: -1, win: -1, stat: { shot: [0, 0], save: [0, 0], pass: [0, 0], steal: [0, 0] } };
    const lv = side => (M.humans.some(h => h.side === side) ? MATE : LV[o.level] || LV.normal);
    const att = side => (side ? -1 : 1);                       // 공격하는 쪽
    for (let i = 0; i < 6; i++) M.p.push({ i, side: i < 4 ? (i < 2 ? 0 : 1) : i - 4, gk: i > 3, x: 0, z: 0, vx: 0, vz: 0, dir: 0, act: '', at: 0, cd: 0, stun: 0, th: 0, re: 0, sx: 0, sz: 0, pcd: 0 });
    const P = M.p, B = M.ball, mateOf = p => P[p.i ^ 1], gkOf = side => P[4 + side], human = p => M.humans.find(h => h.ctrl === p.i);
    const ev = (k, x, z, a) => M.ev.push([k, Math.round(x * 100) / 100, Math.round(z * 100) / 100, a == null ? 0 : a]);
    const act = (p, a) => { p.act = a; p.at = 0; }, dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
    const toward = (p, x, z) => { const d = hyp(x - p.x, z - p.z) || 1; return [(x - p.x) / d, (z - p.z) / d, d]; };

    /* ---------- 처음 자리 ---------- */
    function kickoff(side) {
      const S = [[-1.1, 0.6], [-6, -4.5], [1.1, 0.6], [6, -4.5]];
      P.forEach(p => { const f = att(p.side); if (p.gk) { p.x = -f * (HX - 0.8); p.z = 0; } else { [p.x, p.z] = S[p.i]; if (p.side !== side && p.i % 2 === 0) p.x = -f * 4.5; } p.vx = p.vz = 0; p.dir = f > 0 ? Math.PI / 2 : -Math.PI / 2; p.act = ''; p.at = 0; p.stun = p.cd = p.re = p.pcd = 0; p.th = 0.5; });
      const k = P[side * 2]; k.x = -att(side) * 0.6; k.z = 0; Object.assign(B, { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0 }); M.own = k.i; M.last = k.i; M.to = -1; M.call = -1; M.hold = 0;
      M.humans.forEach(h => { h.ch = h.buf = null; h.press = false; if (!sharedSide(h)) h.ctrl = h.side * 2; });
    }
    const sharedSide = h => M.humans.some(q => q !== h && q.side === h.side);   // 우리 편에 사람이 둘이면 각자 자기 선수만
    function setCtrl(h, i) { if (h.ctrl === i || sharedSide(h) || P[i].gk) return; h.ctrl = i; h.sw = M.t; }
    function gain(p) {   // 공을 잡음 (safe = 잡은 직후 잠깐은 안 뺏김)
      M.own = p.i; p.safe = M.t + 0.55; M.last = p.i; M.to = -1; M.call = -1; p.th = 0.12 + lv(p.side).slow * rnd(); if (p.gk) { M.hold = 1.1; return; }
      M.humans.forEach(h => { if (h.side !== p.side) return; setCtrl(h, p.i); if (h.buf && h.ctrl === p.i && M.t < h.buf.until) { const b = h.buf; h.buf = null; kick(p, b.b, b.held, h.ix, h.iz); } });
    }

    /* ---------- 차기 ---------- */
    function release(p, x, y, z) { M.own = -1; M.last = p.i; M.call = -1; p.cd = 0.38; B.vx = x; B.vy = y; B.vz = z; B.y = Math.max(BR, B.y); }
    function pass(p, held, ax, az) {
      const f = att(p.side), list = p.gk ? [P[p.side * 2], P[p.side * 2 + 1]] : [mateOf(p)], aim = hyp(ax, az) > 0.25;
      const nx = aim ? ax : Math.sin(p.dir), nz = aim ? az : Math.cos(p.dir), n = hyp(nx, nz) || 1; let m = list[0], best = -9;
      list.forEach(q => { const [tx, tz] = toward(p, q.x, q.z), foe = Math.min(...P.filter(r => r.side !== p.side && !r.gk).map(r => dist(r, q))), s = aim ? (tx * nx + tz * nz) / n : Math.min(4, foe) / 4 + q.x * f * 0.02; if (s > best) { best = s; m = q; } });
      const lob = held > HOLD || p.gk, dm = dist(p, m); let tx = m.x + m.vx * 0.05 * dm, tz = m.z + m.vz * 0.05 * dm;
      if (aim && best < 0.2) { tx = B.x + nx / n * 9; tz = B.z + nz / n * 9; }   // 우리 편이 없는 쪽으로 밀면 그쪽 빈 곳으로
      else if (lob && !p.gk) { tx += f * 2.4; }
      tx = clamp(tx, -HX + 1.2, HX - 1.2); tz = clamp(tz, -HZ + 0.8, HZ - 0.8); const dx = tx - B.x, dz = tz - B.z, d = hyp(dx, dz) || 1;
      if (lob) { const T = 0.5 + d * 0.042; release(p, dx / T, (BR + 0.3 - B.y) / T + GRAV * T / 2, dz / T); } else { const v = clamp(5.2 + d * 0.82, 7, 19); release(p, dx / d * v, 0, dz / d * v); }
      p.dir = Math.atan2(dx, dz); act(p, p.gk ? 'throw' : 'pass'); M.to = m.i; M.toT = 2.2; M.stat.pass[p.side]++; ev('kick', B.x, B.z, 0.35);
      M.humans.forEach(h => { if (h.side === p.side && (h.ctrl === p.i || p.gk)) setCtrl(h, m.i); });
    }
    function shoot(p, held, ax, az, soft, err) {
      const f = att(p.side), gx = f * HX, k = gkOf(1 - p.side), d = hyp(gx - B.x, B.z), pw = clamp(held / 0.75, 0.12, 1), chip = soft && held > HOLD;
      const foe = Math.min(...P.filter(r => r.side !== p.side && !r.gk).map(r => dist(r, p)));
      let tz = Math.abs(az) > 0.28 ? Math.sign(az) * (1.25 + 0.85 * Math.min(1, Math.abs(az))) : (k.z - B.z * 0.12 > 0 ? -1 : 1) * 1.55, ty = soft ? 0.35 : 0.35 + 1.35 * pw;
      let s = (soft ? 0.12 + d * 0.028 : 0.16 + d * 0.036 + Math.max(0, pw - 0.85) * 2.4) + (foe < 1.5 ? 0.22 : 0); s *= err == null ? 1 : err;
      if (!soft && pw > 0.9) ty += 0.7; tz += gauss() * s; ty = Math.max(0.2, ty + Math.abs(gauss()) * s * 0.55);
      const v = chip ? 9.6 : soft ? 15.5 : 15 + 12 * pw, dx = gx - B.x, dz = tz - B.z, D = hyp(dx, dz) || 1, T = D / v; if (chip) ty = 1.35 + gauss() * 0.3;
      release(p, dx / T, clamp((ty - B.y) / T + GRAV * T / 2, 0, 12), dz / T); p.dir = Math.atan2(dx, dz); act(p, soft ? 'flick' : 'shot'); M.to = -1; M.stat.shot[p.side]++; ev('kick', B.x, B.z, soft ? 0.5 : 0.6 + pw * 0.4);
    }
    function kick(p, b, held, ax, az, err) { if (M.own !== p.i) return; if (p.gk || b === 'pass') pass(p, held, ax, az); else shoot(p, held, ax, az, b === 'short', err); }

    /* ---------- 사람 버튼 ---------- */
    M.attacking = h => (M.own >= 0 ? P[M.own].side === h.side : M.last >= 0 && P[M.last].side === h.side && M.to >= 0);
    M.press = (h, b) => {
      if (M.phase !== 'play') return; const p = P[h.ctrl];
      if (M.attacking(h)) { if (M.own >= 0 && P[M.own].gk) { kick(P[M.own], 'pass', 0, h.ix, h.iz); return; } h.ch = { b, t: M.t }; return; }
      if (b === 'shot') slide(p, h.ix, h.iz); else if (b === 'pass') { if (!sharedSide(h)) setCtrl(h, p.i ^ 1); } else { h.press = true; poke(p); }
    };
    M.release = (h, b, held) => {
      if (b === 'short') h.press = false; const c = h.ch; if (!c || c.b !== b) return; h.ch = null; if (M.phase !== 'play') return; if (held == null) held = M.t - c.t;
      if (M.own === h.ctrl) kick(P[h.ctrl], b, held, h.ix, h.iz); else if (M.own >= 0) { if (P[M.own].side === h.side && b === 'pass') M.call = h.ctrl; } else if (M.attacking(h)) h.buf = { b, held, until: M.t + 0.8 };
    };

    /* ---------- 태클 · 뺏기 ---------- */
    const busy = p => p.stun > 0 || p.act === 'slide' || p.act === 'dive';
    function slide(p, ix, iz) {
      if (busy(p) || p.pcd > 0) return; const [bx, bz, d] = toward(p, B.x + B.vx * 0.2, B.z + B.vz * 0.2); let x = bx, z = bz; if (d > 5 && hyp(ix, iz) > 0.25) { const n = hyp(ix, iz); x = ix / n; z = iz / n; } else if (d > 5) { x = Math.sin(p.dir); z = Math.cos(p.dir); }
      p.dir = Math.atan2(x, z); p.sx = x; p.sz = z; p.hit = false; act(p, 'slide'); p.pcd = 1.15; ev('slide', p.x, p.z);
    }
    function poke(p) { if (busy(p) || p.pcd > 0) return; act(p, 'poke'); p.pcd = 0.7; p.hit = false; }
    function lose(o1, by, fall) { o1.stun = fall ? 0.95 : 0.4; o1.act = fall ? 'fall' : 'stumble'; o1.at = 0; o1.cd = fall ? 1 : 0.5; M.humans.forEach(h => { if (h.ctrl === o1.i) h.ch = null; }); M.stat.steal[by.side]++; }
    function tackles(p, dt) {
      const o1 = M.own >= 0 ? P[M.own] : null, d = hyp(B.x - p.x, B.z - p.z);
      if (p.act === 'poke' && !p.hit && p.at > 0.08) {
        p.hit = true; if (o1 && o1.side !== p.side && !o1.gk && d < 1.45) { const L = human(p) ? 0.55 : lv(p.side).poke; if (M.t > (o1.safe || 0) && rnd() < L) { lose(o1, p, false); gain(p); ev('steal', p.x, p.z); } else { p.stun = 0.32; ev('miss', p.x, p.z); } } else if (!o1 && d < 1.3 && B.y < 1) gain(p);
      }
      if (p.act === 'slide' && !p.hit && p.at < 0.42) {
        if (o1 && o1.side !== p.side && !o1.gk && (d < 0.85 || dist(p, o1) < 0.75)) { p.hit = true; lose(o1, p, true); M.own = -1; M.last = p.i; M.to = -1; B.vx = p.sx * 6.5 + gauss() * 2; B.vz = p.sz * 6.5 + gauss() * 2; B.vy = 1.8; ev('tackle', p.x, p.z, 1); }
        else if (!o1 && d < 0.95 && B.y < 0.8) { p.hit = true; M.last = p.i; M.to = -1; B.vx = p.sx * 9; B.vz = p.sz * 9; B.vy = 1.2; ev('tackle', p.x, p.z, 0.5); }
      }
    }

    /* ---------- 공이 갈 곳 미리 보기 ---------- */
    function meet(p, sp) { let x = B.x, z = B.z, vx = B.vx, vz = B.vz; for (let t = 0; t < 2.2; t += 0.1) { if (hyp(x - p.x, z - p.z) <= sp * t + 0.45) return [x, z, t]; const k = Math.exp(-(B.y > 0.5 ? 0.06 : 0.5) * 0.1); vx *= k; vz *= k; x += vx * 0.1; z += vz * 0.1; if (Math.abs(x) > HX - 0.3) { vx = -vx * 0.6; x = clamp(x, -HX + 0.3, HX - 0.3); } if (Math.abs(z) > HZ - 0.3) { vz = -vz * 0.6; z = clamp(z, -HZ + 0.3, HZ - 0.3); } } return [x, z, 2.2]; }

    /* ---------- 컴퓨터 선수: 돌려주는 값 [x 방향, z 방향, 세기] ---------- */
    function goTo(p, x, z, slack) { const [dx, dz, d] = toward(p, x, z); return d < (slack || 0.25) ? [0, 0, 0] : [dx, dz, Math.min(1, d / 1.2)]; }
    const open = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, L = hyp(dx, dz) || 1; let m = 9; P.forEach(q => { if (q.side === a.side || q.gk) return; const k = clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / (L * L), 0.08, 1); m = Math.min(m, hyp(a.x + dx * k - q.x, a.z + dz * k - q.z)); }); return m; };
    function ai(p, dt) {
      const L = lv(p.side), f = att(p.side), gx = f * HX, m = mateOf(p), foes = P.filter(q => q.side !== p.side && !q.gk), o1 = M.own >= 0 ? P[M.own] : null;
      if (o1 === p) {                                          // 내가 공을 가짐
        const dg = hyp(gx - p.x, p.z * 1.15), near = foes.reduce((a, q) => (dist(q, p) < dist(a, p) ? q : a)), dn = dist(near, p), ahead = (near.x - p.x) * f > -0.6; p.th -= dt;
        if (p.th <= 0) {
          p.th = 0.14 + L.slow * (0.6 + rnd()); const mo = open(p, m), mg = hyp(gx - m.x, m.z), pushed = dn < 3 && (ahead || dn < 1.6);
          if (M.call === m.i && mo > 0.7) { pass(p, open(p, m) < 1.2 ? 0.5 : 0, m.x - p.x, m.z - p.z); return [0, 0, 0]; }
          if (dg < 13.5 && rnd() < (dg < 8 ? 0.85 : dg < 10.5 ? 0.5 : 0.22) * L.shoot) { const soft = dg < 8 && rnd() < 0.45; shoot(p, soft ? (rnd() < 0.2 ? 0.4 : 0.1) : 0.3 + rnd() * 0.33, 0, rnd() < 0.5 ? 0 : (rnd() - 0.5) * 2, soft, L.err); return [0, 0, 0]; }
          if (mo > 0.9 && ((pushed && rnd() < 0.75) || (mg < dg - 2.5 && rnd() < 0.45))) { pass(p, rnd() < 0.18 ? 0.4 : 0, m.x - p.x, m.z - p.z); return [0, 0, 0]; }
        }
        let x = gx - p.x, z = (p.z > 0 ? 1.4 : -1.4) - p.z; const n = hyp(x, z) || 1; x /= n; z /= n; if (dn < 3.4 && ahead) { const s = Math.sign(p.z - near.z) || (p.i % 2 ? 1 : -1), e = (3.4 - dn) / 3.4, edge = Math.abs(p.z + s * 2) > HZ - 0.6 ? -1 : 1; z += s * edge * 1.7 * e; x *= 1 - 0.45 * e; } const q = hyp(x, z) || 1; return [x / q, z / q, 1];
      }
      if (o1 && o1.side === p.side) {                           // 우리 편 공: 앞쪽 빈 곳으로
        const lane = (o1.gk ? (p.i % 2 ? 1 : -1) : o1.z > 0 ? -1 : 1) * 5; let x = clamp(o1.x + f * (o1.gk ? 9 : 6.5), -HX + 3, HX - 4.5), z = lane + Math.sin(M.t * 0.9 + p.i) * 1.6; const near = foes.reduce((a, q) => (dist(q, p) < dist(a, p) ? q : a)); if (dist(near, p) < 2.4) { x += f * 1.4; z += (p.z > near.z ? 1 : -1) * 1.3; } return goTo(p, x, clamp(z, -HZ + 1, HZ - 1), 0.5);
      }
      const hum = M.humans.find(h => h.ctrl === m.i);
      if (!o1) {                                                // 아무도 안 가진 공
        const sp = RUN * L.run, a = meet(p, sp), b = meet(m, RUN * 0.95); if (M.to === p.i || M.to !== m.i && a[2] < b[2] + (hum ? -0.35 : 0.05)) return goTo(p, a[0], a[1], 0.1);
        return goTo(p, clamp(B.x - f * 5, -HX + 3, HX - 3), clamp(-B.z * 0.4, -6, 6), 0.6);
      }
      // 상대 공: 한 명은 막으러, 한 명은 뒤를 지킴
      const press = o1.gk ? false : hum ? hum.press || dist(p, o1) < dist(m, o1) - 3 : dist(p, o1) + (p.pr ? -0.8 : 0) <= dist(m, o1); p.pr = press;
      if (press) {
        const d = hyp(B.x - p.x, B.z - p.z), lead = clamp(d * 0.12, 0, 0.6), sx = -f * 0.8; if (d < 1.35 && rnd() < L.tack * dt) poke(p); else if (d > 1.4 && d < 2.6 && rnd() < L.tack * 0.16 * dt && !hum) slide(p, 0, 0);
        return goTo(p, B.x + o1.vx * lead + (d > 1.6 ? sx : 0), B.z + o1.vz * lead, 0.1);
      }
      const other = o1.gk ? foes[p.i % 2] : mateOf(o1), k = 0.32; return goTo(p, clamp(other.x + (-gx - other.x) * k, -HX + 2.2, HX - 2.2), other.z * (1 - k) + (B.z - other.z) * 0.12, 0.4);
    }

    /* ---------- 골키퍼 ---------- */
    function keeper(p, dt) {
      const f = att(p.side), gx = -f * HX, L = lv(p.side), mine = M.own === p.i;
      if (mine) { M.hold -= dt; p.vx *= 0.8; p.vz *= 0.8; p.dir = f > 0 ? Math.PI / 2 : -Math.PI / 2; if (M.hold <= 0) pass(p, 1, 0, 0); return; }
      if (p.act === 'dive') { p.x += 0; p.z = clamp(p.z + p.sz * L.gs * Math.max(0, 1 - p.at / 0.55) * dt, -GZ - 0.3, GZ + 0.3); if (p.at > 1.05) act(p, ''); }
      const o1 = M.own >= 0 ? P[M.own] : null, sp = hyp(B.vx, B.vz), tow = B.vx * -f > 5 && !o1; let tx, tz, s = 4.6;
      if (tow && sp > 6.5) {                                    // 골대로 오는 공
        const t = (p.x - B.x) / B.vx, z = B.z + B.vz * t; p.re += dt; tx = p.x; tz = p.z;
        if (t > -0.05 && t < 1.4 && Math.abs(z) < GZ + 0.7 && p.re > L.gk) { if (p.act !== 'dive') { const e = z - p.z; if (Math.abs(e) > 0.55 && t < 0.55) { act(p, 'dive'); p.sz = Math.sign(e); } else tz = clamp(z, -GZ, GZ); } }
      } else {
        p.re = 0; const near = Math.min(...P.filter(q => q.side !== p.side && !q.gk).map(q => hyp(q.x - B.x, q.z - B.z))), db = hyp(B.x - p.x, B.z - p.z), dG = hyp(B.x - gx, B.z);
        if (!o1 && dG < 6.5 && db < near + 0.6 && B.y < 2) { tx = B.x; tz = B.z; s = 6; } else if (o1 && o1.side !== p.side && dG < 6 && Math.abs(B.z) < 4.5) { tx = gx + (B.x - gx) * 0.45; tz = B.z * 0.5; s = 5; } else { const out = clamp(1.6 - (dG - 9) * 0.05, 0.7, 1.7); const a = Math.atan2(B.z, Math.abs(B.x - gx) + 1.5); tx = gx + f * out; tz = clamp(Math.sin(a) * 2.5, -1.9, 1.9); }
      }
      if (p.act !== 'dive') { const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz), v = Math.min(s, d * 7); p.vx = d ? dx / d * v : 0; p.vz = d ? dz / d * v : 0; p.x += p.vx * dt; p.z += p.vz * dt; const [bx, bz] = toward(p, B.x, B.z); p.dir = Math.atan2(bx, bz); } else p.vx = p.vz = 0;
      // 막기
      if (p.cd > 0 || (o1 && o1.side === p.side)) return; const dive = p.act === 'dive', d = hyp(B.x - p.x, B.z - p.z), inBox = Math.abs(B.x - gx) < 7;
      if (o1) { if (!dive && d < 0.95 && rnd() < 5 * dt) { lose(o1, p, false); gain(p); ev('save', p.x, p.z, 0); } return; }
      const step = Math.abs(B.vx) * dt, rz = dive ? (p.at < 0.6 ? 0.98 : 0.6) : 0.62, cz = p.z + (dive ? p.sz * 0.25 : 0);
      if (Math.abs(B.x - p.x) < 0.38 + step && Math.abs(B.z - cz) < rz && B.y < (dive ? 1.55 : 2.15) && inBox) {
        const near = 1 - Math.abs(B.z - cz) / rz; if (sp > 6.5) M.stat.save[p.side]++;
        if (sp < 13 || rnd() < near * 0.75) { ev('save', p.x, p.z, sp > 6.5 ? 1 : 0); gain(p); } else { const wide = Math.sign(B.z - p.z) || 1; B.vx = f * (3 + rnd() * 4); B.vz = wide * (3.5 + rnd() * 4); B.vy = 2 + rnd() * 3; M.last = p.i; M.to = -1; p.cd = 0.5; ev('save', p.x, p.z, 1); }
      }
    }

    /* ---------- 한 걸음 ---------- */
    function move(p, dt) {
      p.at += dt; p.cd -= dt; p.pcd -= dt; if (p.act && p.act !== 'dive' && p.act !== 'slide' && p.act !== 'fall' && p.at > 0.42) act(p, '');
      if (p.stun > 0) { p.stun -= dt; if (p.stun <= 0 && p.act === 'fall') act(p, ''); }
      if (p.gk) return keeper(p, dt);
      if (p.act === 'slide') { const v = p.at < 0.42 ? 9.5 - p.at * 12 : 0; p.vx = p.sx * v; p.vz = p.sz * v; p.x += p.vx * dt; p.z += p.vz * dt; tackles(p, dt); if (p.at > 0.85) act(p, ''); return; }
      const h = human(p), L = lv(p.side); let d, top = RUN; if (h) { const n = hyp(h.ix, h.iz); d = n > 0.12 ? [h.ix / n, h.iz / n, Math.min(1, n)] : [0, 0, 0]; if (n <= 0.12 && M.to === p.i && M.own < 0) { const a = meet(p, RUN); d = goTo(p, a[0], a[1], 0.1); } if (h.press && M.own >= 0 && P[M.own].side !== p.side && n <= 0.12) d = goTo(p, B.x, B.z, 0.5); if (h.ch && M.own === p.i) top *= 0.72; } else { d = ai(p, dt); top *= L.run; }
      if (M.own === p.i) top *= DRIB / RUN; if (p.stun > 0) top *= p.act === 'fall' ? 0 : 0.35; if (p.act === 'shot') top *= 0.5;
      const ax = d[0] * d[2] * top - p.vx, az = d[1] * d[2] * top - p.vz, a = hyp(ax, az), k = a ? Math.min(1, 34 * dt / a) : 0; p.vx += ax * k; p.vz += az * k; p.x += p.vx * dt; p.z += p.vz * dt;
      const sp = hyp(p.vx, p.vz); if (sp > 0.5 && !(p.act === 'shot' && p.at < 0.25)) { let e = Math.atan2(p.vx, p.vz) - p.dir; e = Math.atan2(Math.sin(e), Math.cos(e)); p.dir += e * Math.min(1, 15 * dt); } else if (sp < 0.5 && M.own !== p.i && !p.act) { const [x, z] = toward(p, B.x, B.z); let e = Math.atan2(x, z) - p.dir; e = Math.atan2(Math.sin(e), Math.cos(e)); p.dir += e * Math.min(1, 7 * dt); }
      tackles(p, dt);
    }
    function bump() {   // 서로 겹치지 않게 · 벽
      for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = P[i], b = P[j], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || 0.01, m = 0.72; if (d < m && a.act !== 'slide' && b.act !== 'slide') { const k = (m - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
      P.forEach(p => { p.x = clamp(p.x, -HX + 0.35, HX - 0.35); p.z = clamp(p.z, -HZ + 0.35, HZ - 0.35); });
    }
    function ballStep(dt) {
      if (M.own >= 0) { const p = P[M.own], r = p.gk ? 0.42 : 0.58 + 0.16 * Math.abs(Math.sin(M.t * 9)) * Math.min(1, hyp(p.vx, p.vz) / 5), tx = p.x + Math.sin(p.dir) * r, tz = p.z + Math.cos(p.dir) * r, ty = p.gk ? 1.15 : BR, k = Math.min(1, 22 * dt); B.x += (tx - B.x) * k + p.vx * dt * (1 - k); B.z += (tz - B.z) * k + p.vz * dt * (1 - k); B.y += (ty - B.y) * k; B.vx = p.vx; B.vz = p.vz; B.vy = 0; B.x = clamp(B.x, -HX + BR, HX - BR); B.z = clamp(B.z, -HZ + BR, HZ - BR); return; }
      M.toT -= dt; if (M.toT <= 0) M.to = -1; const air = B.y > BR + 0.02 || B.vy > 0.1; B.vy -= GRAV * dt; const k = Math.exp(-(air ? 0.04 : 0.5) * dt); B.vx *= k; B.vz *= k; if (!air) { const v = hyp(B.vx, B.vz), n = v > 0 ? Math.max(0, v - 1.1 * dt) / v : 0; B.vx *= n; B.vz *= n; }
      const px = B.x; B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; if (B.y < BR) { B.y = BR; if (B.vy < -1.6) { ev('bounce', B.x, B.z, Math.min(1, -B.vy / 9)); B.vy *= -0.52; B.vx *= 0.86; B.vz *= 0.86; } else B.vy = 0; }
      if (Math.abs(B.z) > HZ - BR) { B.z = Math.sign(B.z) * (HZ - BR); B.vz *= -0.62; ev('wall', B.x, B.z, Math.min(1, Math.abs(B.vz) / 9)); }
      if (Math.abs(B.x) > HX - BR) {
        const s = Math.sign(B.x), az = Math.abs(B.z), postZ = Math.abs(az - GZ) < 0.2 && B.y < GH + 0.1, bar = Math.abs(B.y - GH) < 0.2 && az < GZ + 0.1;
        if (az < GZ - 0.1 && B.y < GH - 0.1) { if (Math.abs(B.x) > HX + 0.12) return goal(s > 0 ? 0 : 1); return; }
        B.x = s * (HX - BR); if (Math.abs(B.vx) > 2) ev(postZ || bar ? 'post' : 'wall', B.x, B.z, Math.min(1, Math.abs(B.vx) / 14)); B.vx *= postZ || bar ? -0.6 : -0.5; if (bar) B.vy = B.y > GH ? 3 : -2; if (postZ) B.vz += (az > GZ ? 1 : -1) * Math.sign(B.z) * 1.5; if (px === B.x) B.vx = -s * Math.max(1, Math.abs(B.vx));
      }
      // 공 잡기
      let best = null, bd = 9; P.forEach(p => { if (p.gk || p.cd > 0 || p.stun > 0 || p.act === 'slide') return; const d = hyp(B.x - p.x, B.z - p.z), r = M.to === p.i ? 1 : 0.78; if (d < r && d < bd) { best = p; bd = d; } }); if (!best || B.y > 1.75) return;
      const rs = hyp(B.vx - best.vx, B.vz - best.vz), lim = M.to === best.i ? 24 : 14.5; if (rs < lim) gain(best); else if (bd < 0.5) { B.vx = -B.vx * 0.22 + gauss() * 3; B.vz = B.vz * 0.4 + gauss() * 4; B.vy = 2.5; M.last = best.i; M.to = -1; best.cd = 0.35; ev('block', B.x, B.z, 0.6); }   // 센 슛은 몸에 맞고 튕김
    }
    function goal(side) {
      const w = P[M.last]; M.scorer = w && w.side === side && !w.gk ? w.i : -1; M.own2 = w && w.side !== side; M.score[side]++; M.win = side; M.phase = 'goal'; M.timer = 3.4; ev('goal', B.x, B.z, side); M.humans.forEach(h => { h.ch = h.buf = null; h.press = false; });
    }
    function end() { M.phase = 'over'; M.win = M.score[0] === M.score[1] ? -1 : M.score[0] > M.score[1] ? 0 : 1; ev('whistle', 0, 0, 3); }
    M.step = dt => {
      M.t += dt;
      if (M.phase === 'count') { M.count -= dt; P.forEach(p => { p.at += dt; }); if (M.count <= 0) { M.phase = 'play'; if (M.own >= 0) P[M.own].safe = M.t + 1.8;   /* 시작하자마자 뺏기지 않게 */ ev('whistle', 0, 0, 1); } return; }
      if (M.phase === 'goal' || M.phase === 'over') {
        const s = Math.sign(B.x); B.vy -= GRAV * dt; B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; if (B.y < BR) { B.y = BR; B.vy *= -0.4; B.vx *= 0.9; B.vz *= 0.9; } if (Math.abs(B.x) > HX + 1.1) { B.x = s * (HX + 1.1); B.vx *= -0.12; B.vz *= 0.5; } if (Math.abs(B.x) > HX) B.z = clamp(B.z, -GZ + 0.25, GZ - 0.25); B.vx *= Math.exp(-1.6 * dt); B.vz *= Math.exp(-1.6 * dt);
        P.forEach(p => { p.at += dt; if (p.act !== 'fall' || p.at > 1) p.act = p.act === 'dive' && p.at < 1.4 ? 'dive' : ''; let x = 0, z = 0; if (p.side === M.win && !p.gk && M.phase === 'goal') { const c = [HX * 0.55 * att(p.side) + (p.i % 2) * 1.1, HZ - 3.2]; const q = goTo(p, c[0], c[1], 0.4); x = q[0] * q[2] * 5.6; z = q[1] * q[2] * 5.6; } const k = Math.min(1, 6 * dt); p.vx += (x - p.vx) * k; p.vz += (z - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; const sp = hyp(p.vx, p.vz), to = sp > 0.6 ? Math.atan2(p.vx, p.vz) : p.side === M.win ? 0 : p.dir, e = Math.atan2(Math.sin(to - p.dir), Math.cos(to - p.dir)); p.dir += e * Math.min(1, 8 * dt); }); bump();
        if (M.phase === 'goal') { M.timer -= dt; if (M.timer <= 0) { if (M.golden || M.time <= 0) return end(); const w = M.win; kickoff(1 - w); M.phase = 'count'; M.count = 1.2; M.win = -1; } } return;
      }
      M.time -= dt;
      if (M.time <= 0) { if (M.score[0] !== M.score[1] || M.golden || !o.golden) return end(); M.golden = true; M.time = o.golden; ev('whistle', 0, 0, 2); kickoff(rnd() < 0.5 ? 0 : 1); M.phase = 'count'; M.count = 2; return; }
      P.forEach(p => move(p, dt)); bump(); ballStep(dt);
    };
    M.kickoff = kickoff; M.takeEv = () => M.ev.splice(0); kickoff(o.first || 0); return M;
  }
  root.GoSoccerRule = { create, HX, HZ, GZ, GH, BR, HOLD, LV };
})(typeof window === 'undefined' ? globalThis : window);
