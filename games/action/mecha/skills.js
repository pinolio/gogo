/*
 * 메카 대전 — 로봇마다 스킬 3개 (모두 36개) : 표 + 규칙 + 예전 2D 화면용 그림   (v443)
 *  - 무기 3개(누르고 있으면 힘 모으기) 다음 칸 4·5·6 = 스킬. 누르면 바로 나감. 6번(ult)은 필살기
 *  - 숫자 조정은 아래 LIST 표에서. game.js 가 이 표를 ROBOTS 의 w 뒤에 붙임 (index.html 에서 game.js 보다 먼저 불러야 함)
 *  - 규칙은 방장(또는 혼자 할 때)만 계산. 보이는 것은 fx { kind:'sk', v:모양 } 하나로 보내서 손님 화면에도 똑같이 나옴
 *      fx: v 모양 · x y (x2 y2) 자리 · r 반지름 · a 방향 · i 쓴 로봇(따라다니는 효과) · j 상대 · dl 맞을 때까지(프레임) · life 남은 시간 · max 전체 시간 · c 색 · u 필살기
 *  - 3D 모양은 skills3d.js, 동작(act)은 robots3d.js 의 pose()
 *
 * 표 읽기: do 방식 · cd 다시 쓰기(60 = 1초) · en 에너지 · dmg 피해 · r 반지름 · ai [가장 가까운, 가장 먼] 거리에서 컴퓨터가 씀 · low 체력이 이 비율 아래일 때 씀
 */
(function () {
  'use strict';
  const LIST = {
    1: [{ name: '번개 질주', tip: '번개가 되어 상대를 뚫고 지나감', do: 'rush', dist: 250, dmg: 21, stun: 14, v: 'rush', cd: 300, en: 18, col: '#7FE3FF', act: 'thrustL', ai: [60, 240] },
        { name: '볼트 링', tip: '전기 구슬 3개가 4초 동안 나를 돎', do: 'orbit', R: 62, time: 240, tick: 22, dmg: 8, stun: 5, v: 'orbs', cd: 560, en: 24, col: '#FFE45C', act: 'lift', ai: [0, 170] },
        { name: '천둥 폭풍', tip: '상대를 따라가며 벼락 9번', do: 'rain', n: 9, gap: 11, delay: 26, r: 56, spread: 58, dmg: 11, stun: 8, v: 'thunder', ult: 1, cd: 1200, en: 40, col: '#9AE8FF', act: 'raise', ai: [0, 420] }],
    2: [{ name: '대지 가르기', tip: '땅이 앞으로 갈라지며 솟아오름', do: 'line', n: 7, step: 48, gap: 4, delay: 8, r: 42, dmg: 20, knock: 8, stun: 16, v: 'quake', cd: 360, en: 20, col: '#FFB35C', act: 'slam', ai: [0, 300] },
        { name: '강철 요새', tip: '4초 동안 단단, 끝날 때 충격파', do: 'fort', time: 240, r: 150, dmg: 22, knock: 11, v: 'fort', cd: 660, en: 26, col: '#FFD23F', act: 'shield', ai: [0, 170], low: 0.8 },
        { name: '궤도 포격', tip: '하늘에서 포탄 8발이 떨어짐', do: 'rain', n: 8, gap: 12, delay: 44, r: 68, spread: 78, dmg: 15, knock: 7, v: 'shell', ult: 1, cd: 1260, en: 42, col: '#FF8A3D', act: 'raise', ai: [0, 440] }],
    3: [{ name: '깃털 후퇴', tip: '뒤로 물러나며 깃털 칼 5개', do: 'back', dist: 190, n: 5, spread: 0.55, spd: 12, dmg: 7, slow: 40, v: 'feather', cd: 330, en: 18, col: '#A9C4FF', act: 'shootR', ai: [0, 170] },
        { name: '까마귀 드론', tip: '드론 2대가 6초 동안 함께 쏨', do: 'drone', time: 360, rate: 30, dmg: 5, v: 'drone', cd: 720, en: 26, col: '#7FA2FF', act: 'lift', ai: [0, 420] },
        { name: '위성 레이저', tip: '하늘의 빛줄기가 상대를 쫓아감', do: 'zone', zone: 'sat', r: 52, time: 170, delay: 32, tick: 10, dmg: 5, spd: 2.25, v: 'sat', ult: 1, cd: 1260, en: 42, col: '#8FD0FF', act: 'raise', ai: [0, 600] }],
    4: [{ name: '독 안개', tip: '상대 자리에 독 구름을 피움', do: 'zone', zone: 'gas', r: 96, time: 230, throw: 260, tick: 20, dmg: 1.6, poison: 40, slow: 12, v: 'gascast', cd: 380, en: 20, col: '#8BFF6A', act: 'castL', ai: [0, 300] },
        { name: '벌 떼 공격', tip: '작은 벌 7마리가 쫓아가 쏨', do: 'swarm', vk: 'bee', n: 7, spd: 4.6, home: 0.085, life: 170, rad: 5, spread: 2.2, dmg: 3, poison: 50, v: 'cast', cd: 540, en: 24, col: '#FFD84A', act: 'tail', ai: [80, 420] },
        { name: '여왕의 춤', tip: '사라졌다 나타나며 7번 벰', do: 'flurry', n: 7, gap: 7, range: 330, dmg: 6, last: 16, poison: 80, v: 'flurry', ult: 1, cd: 1200, en: 40, col: '#D79BFF', act: 'slashB', ai: [0, 320] }],
    5: [{ name: '석화 시선', tip: '눈빛에 맞은 상대가 굳음', do: 'cone', range: 230, arc: 1.05, dmg: 15, stun: 54, v: 'gaze', cd: 420, en: 22, col: '#FFE08A', act: 'castR', ai: [0, 210] },
        { name: '촉수 감옥', tip: '땅에서 촉수가 솟아 붙잡음', do: 'one', delay: 30, r: 66, range: 420, dmg: 24, root: 66, v: 'tentacle', cd: 540, en: 25, col: '#3DDCC4', act: 'castL', ai: [0, 400] },
        { name: '심해 소용돌이', tip: '나를 따라오는 거대한 소용돌이', do: 'zone', zone: 'whirl', r: 180, time: 190, tick: 14, dmg: 5.6, slow: 14, pull: 0.3, own: 1, v: 'whirlcast', ult: 1, cd: 1200, en: 42, col: '#36C9E8', act: 'raise', ai: [0, 180] }],
    6: [{ name: '바위 던지기', tip: '커다란 바위를 던져 깔아뭉갬', do: 'one', delay: 34, r: 74, range: 380, dmg: 14, stun: 22, knock: 6, v: 'boulder', cd: 360, en: 20, col: '#D8A866', act: 'slam', ai: [70, 370] },
        { name: '수정 갑옷', tip: '체력 회복 + 받은 피해 일부 돌려줌', do: 'crystal', time: 270, heal: 24, v: 'crystal', cd: 720, en: 26, col: '#9DFF7A', act: 'lift', ai: [0, 260], low: 0.75 },
        { name: '대지진', tip: '땅울림이 4번, 점점 넓어짐', do: 'nova', n: 4, gap: 20, delay: 14, r0: 120, r1: 290, dmg: 7, slow: 50, knock: 5, v: 'seismic', ult: 1, cd: 1260, en: 42, col: '#C9E86A', act: 'slam', ai: [0, 240] }],
    7: [{ name: '불꽃 회오리', tip: '불기둥이 앞으로 휩쓸고 감', do: 'wave', vk: 'fire', n: 1, spd: 5.2, rad: 34, life: 85, dmg: 22, burn: 100, v: 'cast', cd: 360, en: 20, col: '#FF7A2F', act: 'castL', ai: [0, 380] },
        { name: '불길 질주', tip: '빨라지고 지나간 자리에 불이 남음', do: 'trail', time: 170, zlife: 130, r: 36, dmg: 3.4, tick: 15, burn: 40, v: 'boostfire', cd: 600, en: 24, col: '#FF9A3D', act: 'jump', ai: [40, 260] },
        { name: '메테오', tip: '거대한 운석이 떨어짐', do: 'one', delay: 62, r: 150, range: 520, dmg: 50, burn: 150, knock: 12, v: 'meteor', ult: 1, cd: 1260, en: 44, col: '#FF6A2A', act: 'raise', ai: [0, 500] }],
    8: [{ name: '서리 파동', tip: '둘레를 얼려 꼼짝 못 하게', do: 'nova', n: 1, gap: 0, delay: 5, r0: 150, r1: 150, dmg: 12, stun: 34, slow: 90, v: 'frost', cd: 420, en: 22, col: '#BFF0FF', act: 'lift', ai: [0, 140] },
        { name: '얼음 창 소환', tip: '창 6개가 떠올라 차례로 날아감', do: 'lances', n: 6, gap: 7, spd: 14, dmg: 6, slow: 40, v: 'lances', cd: 540, en: 26, col: '#8FD8FF', act: 'castL', ai: [60, 460] },
        { name: '절대 영도', tip: '눈보라와 얼음 기둥이 쏟아짐', do: 'rain', n: 13, gap: 9, delay: 24, r: 56, spread: 84, dmg: 7, slow: 60, v: 'icefall', ult: 1, cd: 1260, en: 42, col: '#CFF4FF', act: 'raise', ai: [0, 420] }],
    9: [{ name: '빛의 화살비', tip: '빛 화살 6개가 내려꽂힘', do: 'rain', n: 6, gap: 5, delay: 20, r: 44, spread: 40, dmg: 4.4, v: 'arrow', cd: 330, en: 18, col: '#FFF0A0', act: 'raise', ai: [0, 420] },
        { name: '수호 날개', tip: '우리 팀 모두 보호막과 회복', do: 'wings', time: 150, heal: 22, v: 'wings', cd: 720, en: 28, col: '#9DFFD8', act: 'lift', ai: [0, 420], low: 0.75 },
        { name: '심판의 빛', tip: '앞을 가로지르는 거대한 빛줄기', do: 'beam', time: 100, delay: 18, len: 720, wid: 30, tick: 7, dmg: 3.6, v: 'beam', ult: 1, cd: 1200, en: 42, col: '#FFF3B8', act: 'channel', ai: [0, 480] }],
    10: [{ name: '그림자 이동', tip: '상대 등 뒤로 순간 이동해 벰', do: 'blink', range: 360, reach: 74, dmg: 20, slow: 40, v: 'blink', cd: 330, en: 20, col: '#C77DFF', act: 'slashB', ai: [90, 350] },
        { name: '칼날 폭풍', tip: '빙글빙글 돌며 둘레를 벰', do: 'orbit', R: 78, time: 100, tick: 13, dmg: 7, haste: 1, v: 'bstorm', cd: 540, en: 25, col: '#E3B3FF', act: 'whirl', ai: [0, 110] },
        { name: '검은 달', tip: '거대한 초승달 검기 3번', do: 'wave', vk: 'moon', n: 3, gap: 15, spd: 9, rad: 40, life: 90, dmg: 20, v: 'moon', ult: 1, cd: 1200, en: 40, col: '#B45CFF', act: 'slashB', ai: [0, 420] }],
    11: [{ name: '중력 붕괴', tip: '한 점으로 끌어모은 뒤 터짐', do: 'implode', delay: 40, r: 125, range: 340, dmg: 22, pull: 0.55, v: 'implode', cd: 420, en: 22, col: '#8F7BFF', act: 'castL', ai: [0, 330] },
        { name: '번개 사슬', tip: '이어진 상대의 힘을 계속 빼앗음', do: 'tether', range: 270, time: 130, tick: 13, dmg: 2.4, drain: 2, slow: 14, v: 'tether', cd: 560, en: 24, col: '#9AD0FF', act: 'channel', ai: [0, 240] },
        { name: '초신성', tip: '힘을 모았다가 별처럼 폭발', do: 'nova', n: 1, gap: 0, delay: 50, r0: 265, r1: 265, dmg: 32, knock: 14, chan: 1, v: 'supernova', ult: 1, cd: 1260, en: 44, col: '#B9A0FF', act: 'raise', ai: [0, 200] }],
    12: [{ name: '강철 실 습격', tip: '실을 걸고 날아가 찌름', do: 'wire', range: 380, dmg: 9, stun: 20, v: 'wire', cd: 360, en: 20, col: '#E6F07A', act: 'stab', ai: [90, 360] },
        { name: '새끼 거미 폭탄', tip: '거미 4마리가 쫓아가 폭발', do: 'swarm', vk: 'spid', n: 4, spd: 3.3, home: 0.12, life: 230, rad: 9, spread: 2.6, dmg: 7, explode: 48, v: 'cast', cd: 600, en: 26, col: '#C9D63A', act: 'plant', ai: [60, 460] },
        { name: '여왕의 거미줄', tip: '거대한 거미줄이 모두를 붙잡음', do: 'zone', zone: 'web', r: 165, time: 230, delay: 26, throw: 300, first: 12, root: 80, tick: 22, dmg: 2.2, slow: 24, v: 'nest', ult: 1, cd: 1260, en: 42, col: '#F4F7D0', act: 'raise', ai: [0, 330] }]
  };
  Object.keys(LIST).forEach(k => LIST[k].forEach(w => { w.kind = 'skill'; }));
  const ZK2 = ['sat', 'gas', 'whirl', 'web', 'fire'];
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- 규칙 ----------
   * A = game.js 가 빌려주는 것들 (P · B · ZONES 를 읽고, hurt · addFx 등을 부름) */
  function make(A) {
    let jobs = [], tele = [];
    const later = (t, fn, f) => jobs.push({ t: Math.max(1, Math.round(t)), fn, f });
    const every = (n, gap, fn, f, first) => { for (let k = 0; k < n; k++) later((first || 0) + 1 + k * gap, () => fn(k), f); };
    const fx = (w, o) => { const e = Object.assign({ kind: 'sk', v: w.v, c: w.col, x: 0, y: 0, life: 40 }, o); ['x', 'y', 'x2', 'y2', 'r'].forEach(k => { if (e[k] != null) e[k] = Math.round(e[k]); }); if (e.a != null) e.a = Math.round(e.a * 100) / 100; if (w.ult) e.u = 1; e.max = e.life; A.addFx(e); return e; };
    const foes = f => A.P().filter(t => !t.dead && t.team !== f.team);
    const near = (t, x, y, r) => Math.hypot(t.x - x, t.y - y) < r + t.rb.r * 0.7;
    const opt = w => ({ stun: w.stun, slow: w.slow, burn: w.burn, poison: w.poison, root: w.root, drain: w.drain });
    // (x, y) 를 가운데로 밀어내며 한 번 때림. once = 같은 기술에 두 번 맞지 않게 적어 두는 곳
    function blast(f, w, x, y, r, dmg, once, extra) {
      foes(f).forEach(t => {
        if (t.leap || !near(t, x, y, r) || (once && once.has(t.i))) return; if (once) once.add(t.i);
        A.hurt(t, dmg, f, Object.assign(opt(w), extra));
        if (w.knock && !t.dead) { const d = Math.hypot(t.x - x, t.y - y) || 1, k = w.knock * (t.guard > 0 ? 0.3 : 1); t.vx += (t.x - x) / d * k; t.vy += (t.y - y) / d * k; }
      });
      A.hitTurrets(f.team, x, y, r, dmg);
    }
    // 표시가 먼저 나오고 delay 뒤에 맞는 공격 (피할 시간을 줌)
    function strike(f, w, x, y, dl, r, dmg, once, more) {
      [x, y] = A.inside(x, y, 8); const seed = Math.random() * 1000 | 0;
      fx(w, Object.assign({ x, y, r, dl, i: f.i, s: seed, life: dl + (w.ult ? 48 : 40) }, more)); tele.push({ x, y, r, team: f.team, t: dl });
      later(dl, () => { blast(f, w, x, y, r, dmg, once); A.shake(w.ult ? 9 : 5); }, null);
    }
    const aimAt = (f, w) => { const tg = A.nearest(f), R = w.range || w.throw || 460; if (tg && Math.hypot(tg.x - f.x, tg.y - f.y) <= R) return [tg.x + tg.vx * 6, tg.y + tg.vy * 6, tg]; return [f.x + Math.cos(f.ang) * Math.min(R, 260), f.y + Math.sin(f.ang) * Math.min(R, 260), null]; };
    const bullet = (f, w, x, y, a, o) => A.B().push(Object.assign({ x, y, vx: Math.cos(a) * w.spd, vy: Math.sin(a) * w.spd, team: f.team, from: f.i, dmg: w.dmg, r: w.rad || 6, life: w.life || 70, col: w.col, homing: 0, pierce: false, rock: true, stun: w.stun || 0, poison: w.poison || 0, slow: w.slow || 0, drain: 0, burn: w.burn || 0, root: 0, heal: 0, explode: 0, boomerang: 0, age: 0, back: false, hit: [] }, o));
    const slash = (f, w, a, r) => A.addFx({ kind: 'arc', x: f.x, y: f.y, a, arc: 2.2, r, color: w.col, life: 12 });

    const DO = {
      rush(f, w, m) {
        const sx = f.x, sy = f.y, a = f.ang; A.sweepTo(f, ...A.inside(f.x + Math.cos(a) * w.dist, f.y + Math.sin(a) * w.dist, f.rb.r)); f.vx = Math.cos(a) * 3; f.vy = Math.sin(a) * 3;
        fx(w, { x: sx, y: sy, x2: f.x, y2: f.y, i: f.i, life: 34 });
        foes(f).forEach(t => { if (!t.leap && A.segDist(sx, sy, f.x, f.y, t.x, t.y) < t.rb.r + f.rb.r + 8) A.hurt(t, w.dmg * m, f, Object.assign(opt(w), { knock: 3 })); });
      },
      orbit(f, w, m) { f.orb = { w, t: w.time, m }; if (w.haste) f.haste = Math.max(f.haste || 0, w.time); fx(w, { x: f.x, y: f.y, i: f.i, r: w.R, life: w.time }); },
      rain(f, w, m) {
        every(w.n, w.gap, k => { const [tx, ty] = aimAt(f, w), a = rnd(0, TAU), d = k % 3 === 0 ? 0 : Math.sqrt(Math.random()) * w.spread; strike(f, w, tx + Math.cos(a) * d, ty + Math.sin(a) * d, w.delay, w.r, w.dmg * m); }, f);   // 세 번에 한 번은 상대 바로 위, 나머지는 둘레에
      },
      line(f, w, m) { const once = new Set(), a = f.ang, x = f.x, y = f.y; for (let k = 0; k < w.n; k++) { const d = f.rb.r + 24 + k * w.step, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (!A.isInside(px, py)) break; strike(f, w, px, py, w.delay + k * w.gap, w.r * (0.85 + k * 0.05), w.dmg * m, once, { a, k }); } },
      one(f, w, m) { const [x, y] = aimAt(f, w); strike(f, w, x, y, w.delay, w.r, w.dmg * m, null, { x2: f.x, y2: f.y }); },
      fort(f, w, m) { f.guard = w.time; fx(w, { x: f.x, y: f.y, i: f.i, r: w.r, life: w.time }); later(w.time, () => { fx(w, { v: 'fortend', x: f.x, y: f.y, r: w.r, life: 40 }); blast(f, w, f.x, f.y, w.r, w.dmg * m); A.shake(9); }, f); },
      back(f, w, m) {
        const a = f.ang, sx = f.x, sy = f.y; A.sweepTo(f, ...A.inside(f.x - Math.cos(a) * w.dist, f.y - Math.sin(a) * w.dist, f.rb.r)); f.vx = f.vy = 0; fx(w, { v: 'backstep', x: sx, y: sy, x2: f.x, y2: f.y, i: f.i, a, life: 34 });
        for (let k = 0; k < w.n; k++) { const aa = a + (k / (w.n - 1) - 0.5) * w.spread; bullet(f, w, f.x + Math.cos(aa) * f.rb.r, f.y + Math.sin(aa) * f.rb.r, aa, { dmg: w.dmg * m, vk: 'feather', r: 7 }); }
      },
      drone(f, w, m) { f.drone = { w, t: w.time, m }; fx(w, { x: f.x, y: f.y, i: f.i, life: w.time }); },
      zone(f, w, m) {
        let x = f.x, y = f.y; if (w.zone === 'sat') { x += Math.cos(f.ang) * 90; y += Math.sin(f.ang) * 90; } else if (!w.own) [x, y] = aimAt(f, w); [x, y] = A.inside(x, y, 12); const dl = w.delay || 1;
        fx(w, { x, y, r: w.r, i: f.i, dl, life: dl + 40 }); if (dl > 5) tele.push({ x, y, r: w.r, team: f.team, t: dl });
        later(dl, () => { A.addZone({ x, y, r: w.r, kind: w.zone, team: f.team, from: f.i, life: w.time, mul: m, w }); if (w.first) blast(f, Object.assign({}, w, { slow: 0 }), x, y, w.r, w.first * m); }, w.own ? f : null);
      },
      swarm(f, w, m) { fx(w, { x: f.x, y: f.y, i: f.i, a: f.ang, life: 26 }); for (let k = 0; k < w.n; k++) { const a = f.ang + (k / (w.n - 1) - 0.5) * w.spread; bullet(f, w, f.x + Math.cos(a) * f.rb.r, f.y + Math.sin(a) * f.rb.r, a, { homing: w.home, vk: w.vk, dmg: w.dmg * m, explode: w.explode || 0, rock: false, life: w.life + k * 4 }); } },
      flurry(f, w, m) {
        const tg = A.nearest(f); if (!tg || Math.hypot(tg.x - f.x, tg.y - f.y) > w.range) { slash(f, w, f.ang, 110); blast(f, w, f.x + Math.cos(f.ang) * 60, f.y + Math.sin(f.ang) * 60, 60, w.last * m); f.en = Math.min(100, f.en + w.en * 0.5); return; }
        f.ghost = w.n * w.gap + 14; let a = Math.atan2(f.y - tg.y, f.x - tg.x);
        every(w.n + 1, w.gap, k => {
          if (tg.dead || tg.leap) { f.ghost = Math.min(f.ghost, 6); return; } const sx = f.x, sy = f.y, end = k === w.n; a += 2.4;
          for (let q = 0; q < 8; q++) { const d = tg.rb.r + f.rb.r + 16, [x, y] = A.inside(tg.x + Math.cos(a) * d, tg.y + Math.sin(a) * d, f.rb.r); if (!A.inRock(x, y, f.rb.r)) { f.x = x; f.y = y; break; } a += 0.8; }
          f.vx = f.vy = 0; f.ang = Math.atan2(tg.y - f.y, tg.x - f.x); fx(w, { x: sx, y: sy, x2: f.x, y2: f.y, i: f.i, j: tg.i, k: end ? 9 : k, a: f.ang, life: end ? 36 : 22 }); A.hurt(tg, (end ? w.last : w.dmg) * m, f, { poison: w.poison, knock: end ? 9 : 0, stun: 6 });
        }, f);
      },
      cone(f, w, m) { fx(w, { x: f.x, y: f.y, i: f.i, a: f.ang, r: w.range, life: 40 }); foes(f).forEach(t => { const d = Math.hypot(t.x - f.x, t.y - f.y); if (t.leap || d > w.range + t.rb.r || Math.abs(A.angDiff(Math.atan2(t.y - f.y, t.x - f.x), f.ang)) > w.arc / 2 + 0.2) return; A.hurt(t, w.dmg * m, f, opt(w)); fx(w, { v: 'stone', x: t.x, y: t.y, i: t.i, life: w.stun + 10 }); }); },
      crystal(f, w) { f.reflect = w.time; f.regen = { t: w.time, v: w.heal / w.time }; fx(w, { x: f.x, y: f.y, i: f.i, life: w.time }); },
      wings(f, w) { A.P().forEach(t => { if (t.dead || t.team !== f.team) return; t.guard = Math.max(t.guard || 0, w.time); t.regen = { t: w.time, v: w.heal / w.time }; t.poison = t.burn = t.slowT = 0; fx(w, { x: t.x, y: t.y, i: t.i, life: w.time, k: t === f ? 1 : 0 }); }); f.haste = w.time; },
      nova(f, w, m) {
        if (w.chan) f.chan = w.delay; if (w.delay > 20) { fx(w, { v: w.v + '0', x: f.x, y: f.y, i: f.i, r: w.r0, life: w.delay }); tele.push({ x: f.x, y: f.y, r: w.r0, team: f.team, t: w.delay }); }
        every(w.n, w.gap, k => { if (w.chan && f.stun > 0) return; const r = w.r0 + (w.n > 1 ? (w.r1 - w.r0) * k / (w.n - 1) : 0); fx(w, { x: f.x, y: f.y, r, k, life: w.ult ? 48 : 40 }); blast(f, w, f.x, f.y, r, w.dmg * m); A.shake(w.ult ? 12 : 7); }, f, w.delay);
      },
      wave(f, w, m) { every(w.n, w.gap || 1, k => { const a = f.ang; fx(w, { v: 'cast', x: f.x, y: f.y, i: f.i, a, k, life: 24 }); bullet(f, w, f.x + Math.cos(a) * f.rb.r, f.y + Math.sin(a) * f.rb.r, a, { vk: w.vk, dmg: w.dmg * m, pierce: true, rock: false }); }, f); },
      trail(f, w, m) { f.haste = w.time; f.trail = { w, t: w.time, m }; fx(w, { x: f.x, y: f.y, i: f.i, life: w.time }); },
      lances(f, w, m) { fx(w, { x: f.x, y: f.y, i: f.i, n: w.n, life: 24 + w.n * w.gap }); every(w.n, w.gap, k => { const q = k / (w.n - 1) - 0.5, x = f.x - Math.sin(f.ang) * q * 80, y = f.y + Math.cos(f.ang) * q * 80, tg = A.nearest(f), a = tg ? Math.atan2(tg.y - y, tg.x - x) : f.ang; bullet(f, w, x, y, a, { vk: 'lance', dmg: w.dmg * m, r: 7, life: 60 }); }, f, 24); },
      beam(f, w, m) { f.beam = { w, t: w.time + w.delay, m }; f.chan = w.time + w.delay; fx(w, { x: f.x, y: f.y, i: f.i, a: f.ang, r: w.len, dl: w.delay, life: w.time + w.delay }); },
      blink(f, w, m) {
        const tg = A.nearest(f), sx = f.x, sy = f.y; let x, y;
        if (tg && Math.hypot(tg.x - f.x, tg.y - f.y) <= w.range) { const a0 = Math.atan2(tg.y - f.y, tg.x - f.x), d = tg.rb.r + f.rb.r + 12; for (let q = 0; q < 8; q++) { const a = a0 + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * 0.7; [x, y] = A.inside(tg.x + Math.cos(a) * d, tg.y + Math.sin(a) * d, f.rb.r); if (!A.inRock(x, y, f.rb.r) && Math.hypot(x - tg.x, y - tg.y) > d * 0.7) break; x = null; } }
        if (x == null) A.sweepTo(f, ...A.inside(f.x + Math.cos(f.ang) * 200, f.y + Math.sin(f.ang) * 200, f.rb.r)); else { f.x = x; f.y = y; f.ang = Math.atan2(tg.y - y, tg.x - x); } f.vx = f.vy = 0;
        fx(w, { x: sx, y: sy, x2: f.x, y2: f.y, i: f.i, a: f.ang, life: 34 }); later(5, () => { slash(f, w, f.ang, w.reach); foes(f).forEach(t => { if (!t.leap && Math.hypot(t.x - f.x, t.y - f.y) < w.reach + t.rb.r) A.hurt(t, w.dmg * m, f, { slow: w.slow, knock: 4 }); }); }, f);
      },
      implode(f, w, m) {
        const [x, y] = A.inside(...aimAt(f, w).slice(0, 2), 12); fx(w, { x, y, r: w.r, dl: w.delay, life: w.delay + 42, s: 1 }); tele.push({ x, y, r: w.r, team: f.team, t: w.delay });
        every(w.delay, 1, () => foes(f).forEach(t => { if (t.leap || t.guard > 0 || !near(t, x, y, w.r)) return; const d = Math.hypot(t.x - x, t.y - y); if (d > 8) { t.vx -= (t.x - x) / d * w.pull; t.vy -= (t.y - y) / d * w.pull; } }), null); later(w.delay + 1, () => { blast(f, w, x, y, w.r, w.dmg * m); A.shake(8); }, null);
      },
      tether(f, w, m) {
        const list = foes(f).filter(t => A.seen(t) && !t.leap && Math.hypot(t.x - f.x, t.y - f.y) < w.range); if (!list.length) { f.en = Math.min(100, f.en + w.en); f.cd[4] = 30; return A.far(f); }
        list.forEach(t => { fx(w, { x: f.x, y: f.y, i: f.i, j: t.i, r: w.range, life: w.time }); let off = false; every(Math.floor(w.time / w.tick), w.tick, () => { if (off || t.dead || t.leap) return; if (f.stun > 0 || Math.hypot(t.x - f.x, t.y - f.y) > w.range * 1.35) { off = true; return; } A.hurt(t, w.dmg * m, f, { dot: true, drain: w.drain, slow: w.slow }); A.heal(f, w.dmg * 0.6); }, f); });
      },
      wire(f, w, m) {
        const tg = A.nearest(f), sx = f.x, sy = f.y; if (!tg || tg.leap || Math.hypot(tg.x - f.x, tg.y - f.y) > w.range) { f.en = Math.min(100, f.en + w.en); f.cd[3] = 30; return A.far(f); }
        const a = Math.atan2(tg.y - f.y, tg.x - f.x), d = Math.max(0, Math.hypot(tg.x - f.x, tg.y - f.y) - tg.rb.r - f.rb.r - 6); A.sweepTo(f, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d); f.vx = f.vy = 0; fx(w, { x: sx, y: sy, x2: f.x, y2: f.y, i: f.i, j: tg.i, life: 34 });
        if (Math.hypot(tg.x - f.x, tg.y - f.y) < tg.rb.r + f.rb.r + 40) later(4, () => { if (!tg.dead) A.hurt(tg, w.dmg * m, f, { stun: w.stun, knock: 3 }); }, f);
      }
    };

    return {
      reset() { jobs = []; tele = []; },
      tele: () => tele,
      cast(f, w, mul) { DO[w.do](f, w, mul); },
      jobs: () => jobs.length,
      // 로봇마다 한 프레임 (game.js step 안에서, 움직이기 전에)
      robot(f, fr) {
        ['guard', 'reflect', 'haste', 'ghost', 'chan'].forEach(k => { if (f[k] > 0) f[k]--; });
        if (f.regen) { f.hp = Math.min(f.maxHp, f.hp + f.regen.v); if (--f.regen.t <= 0) f.regen = null; }
        const o = f.orb; if (o) { if (--o.t <= 0) f.orb = null; else if (o.t % o.w.tick === 0) foes(f).forEach(t => { if (!t.leap && Math.hypot(t.x - f.x, t.y - f.y) < o.w.R + 16 + t.rb.r) A.hurt(t, o.w.dmg * o.m, f, { stun: o.w.stun, knock: 2 }); }); }
        const d = f.drone; if (d) { if (--d.t <= 0) f.drone = null; else if (d.t % (d.w.rate / 2) === 0) { const s = (d.t / (d.w.rate / 2)) % 2 ? 1 : -1, tg = A.nearest(f); if (tg) { const x = f.x - Math.sin(f.ang) * 42 * s, y = f.y + Math.cos(f.ang) * 42 * s, a = Math.atan2(tg.y - y, tg.x - x); if (Math.hypot(tg.x - x, tg.y - y) < 440) A.B().push({ x, y, vx: Math.cos(a) * 11, vy: Math.sin(a) * 11, team: f.team, from: f.i, dmg: d.w.dmg * d.m, r: 4, life: 42, col: d.w.col, homing: 0, pierce: false, rock: true, stun: 0, poison: 0, slow: 0, drain: 0, burn: 0, root: 0, heal: 0, explode: 0, boomerang: 0, hit: [] }); } } }
        const tr = f.trail; if (tr) { if (--tr.t <= 0) f.trail = null; else if (tr.t % 9 === 0 && Math.hypot(f.vx, f.vy) > 0.8) A.addZone({ x: f.x, y: f.y, r: tr.w.r, kind: 'fire', team: f.team, from: f.i, life: tr.w.zlife, mul: tr.m, w: tr.w }); }
        const b = f.beam; if (b) {
          if (--b.t <= 0 || f.stun > 0 || f.leap) { if (b.t > 0) A.addFx({ kind: 'skoff', i: f.i, v: 'beam', life: 2 }); f.beam = null; f.chan = 0; } else if (b.t < b.w.time && b.t % b.w.tick === 0) { const x2 = f.x + Math.cos(f.ang) * b.w.len, y2 = f.y + Math.sin(f.ang) * b.w.len; foes(f).forEach(t => { if (!t.leap && A.segDist(f.x, f.y, x2, y2, t.x, t.y) < b.w.wid + t.rb.r) A.hurt(t, b.w.dmg * b.m, f, { slow: 12 }); }); A.TUR().forEach(t => { if (t.team !== f.team && A.segDist(f.x, f.y, x2, y2, t.x, t.y) < b.w.wid + 14) t.hp -= b.w.dmg; }); A.shake(3); }
        }
      },
      // 한 프레임에 한 번
      step(fr) {
        tele.forEach(t => t.t--); tele = tele.filter(t => t.t > 0);
        const run = []; jobs = jobs.filter(j => { if (j.f && j.f.dead) return false; if (--j.t > 0) return true; run.push(j); return false; }); run.forEach(j => j.fn());
        A.ZONES().forEach(z => {
          if (!z.w) return; const w = z.w, f = A.P()[z.from];
          if (z.kind === 'whirl') { if (!f || f.dead) { z.life = 0; return; } z.x = f.x; z.y = f.y; }
          if (z.kind === 'sat') { const e = A.nearestTo(z.x, z.y, z.team); if (e) { const d = Math.hypot(e.x - z.x, e.y - z.y), s = Math.min(w.spd, d); if (d > 1) { z.x += (e.x - z.x) / d * s; z.y += (e.y - z.y) / d * s; } } }
          A.P().forEach(t => {
            if (t.dead || t.leap || t.team === z.team || !near(t, z.x, z.y, z.r)) return; const d = Math.hypot(t.x - z.x, t.y - z.y);
            if (w.pull && d > 40 && !(t.guard > 0)) { t.vx += (z.x - t.x) / d * w.pull; t.vy += (z.y - t.y) / d * w.pull; }
            if (w.slow) t.slowT = Math.max(t.slowT, w.slow);
            if (z.life % w.tick === 0 && !(z.kind === 'fire' && t.fireAt === fr)) { if (z.kind === 'fire') t.fireAt = fr; A.hurt(t, w.dmg * z.mul, f, { dot: true, poison: w.poison, burn: w.burn }); }
          });
          if (z.life % w.tick === 0) A.hitTurrets(z.team, z.x, z.y, z.r, w.dmg);
        });
      }
    };
  }

  /* ---------- 예전 2D 화면용 그림 (경기장 좌표) ---------- X = GoFx */
  const g2 = (X, c, x, y, r, col, a) => { if (r > 0 && a > 0) X.glow(c, x, y, r, col, Math.min(1, a)); };
  function draw2(c, X, p, P) {
    const f = P[p.i], age = p.max - p.life, dl = p.dl || 0, t = Math.max(0, Math.min(1, (age - dl) / Math.max(1, p.max - dl))), pre = age < dl, a = 1 - t, col = p.c, own = f && f.rb && !f.dead ? f : null, x = p.x, y = p.y;
    const ring = (cx, cy, r, al, w, cc) => { if (al <= 0 || r <= 0) return; c.globalAlpha = Math.min(1, al); c.strokeStyle = cc || col; c.lineWidth = w || 3; c.beginPath(); c.ellipse(cx, cy, r, r, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; };
    const fan = (n, r0, r1, al, w) => { for (let k = 0; k < n; k++) { const q = k / n * TAU + (p.s || 0); X.streak(c, x + Math.cos(q) * r0, y + Math.sin(q) * r0, x + Math.cos(q) * r1, y + Math.sin(q) * r1, col, w || 4, al); } };
    const mark = () => { const k = age / dl; ring(x, y, p.r, 0.9, 3); ring(x, y, p.r * k, 0.7, 2, '#FFFFFF'); g2(X, c, x, y, p.r, col, 0.25 + 0.3 * k); };
    switch (p.v) {
      case 'rush': case 'backstep': case 'wire': X.streak(c, x, y, p.x2, p.y2, col, 12 * a + 2, a); if (p.v === 'rush') X.bolt(c, x, y, p.x2, p.y2, '#FFFFFF', a, 3); g2(X, c, p.x2, p.y2, 60 * a, col, a); break;
      case 'orbs': case 'bstorm': case 'drone': if (own) { const n = p.v === 'orbs' ? 3 : 2, R = p.r || 42; for (let k = 0; k < n; k++) { const q = age * (p.v === 'bstorm' ? 0.35 : p.v === 'drone' ? 0.03 : 0.11) + k * TAU / n, X0 = own.x + Math.cos(q) * R, Y0 = own.y + Math.sin(q) * R; g2(X, c, X0, Y0, 24, col, 1); g2(X, c, X0, Y0, 9, '#FFFFFF', 1); } if (p.v !== 'drone') ring(own.x, own.y, R, 0.5, 2); } break;
      case 'thunder': if (pre) mark(); else { X.bolt(c, x + 30, y - 420, x, y, '#FFFFFF', a, 5); X.bolt(c, x - 20, y - 420, x, y, col, a, 4); g2(X, c, x, y, p.r * 1.6, col, a); X.shock(c, x, y, p.r * 1.3, col, t); } break;
      case 'shell': case 'meteor': case 'boulder': case 'arrow': case 'icefall': if (pre) { mark(); const k = age / dl, big = p.v === 'meteor' ? 60 : 18, fy = y - (1 - k) * 420; X.streak(c, x + (1 - k) * 130, fy - big * 2, x, fy, col, big * 0.5, 0.9); g2(X, c, x, fy, big, '#FFFFFF', 0.9); } else { X.boom(c, x, y, p.r * 1.1, col, t, (p.s | 0) + 1); X.shock(c, x, y, p.r * 1.4, col, t); } break;
      case 'quake': case 'tentacle': if (pre) { if (p.v === 'tentacle') mark(); } else { fan(7, 4, p.r * Math.min(1, t * 6), a, 8); g2(X, c, x, y, p.r * 1.2, col, a); } break;
      case 'fort': case 'wings': case 'crystal': case 'boostfire': if (own) { const R = own.rb.r + 16 + Math.sin(age / 6) * 2; g2(X, c, own.x, own.y, R * 1.6, col, 0.5); ring(own.x, own.y, R, 0.9, 4); for (let k = 0; k < 4; k++) { const q = age / 14 + k * TAU / 4; g2(X, c, own.x + Math.cos(q) * R, own.y + Math.sin(q) * R, 12, '#FFFFFF', 0.9); } } break;
      case 'fortend': case 'seismic': case 'frost': case 'supernova': X.shock(c, x, y, p.r, col, t); X.shock(c, x, y, p.r * 0.7, '#FFFFFF', t); g2(X, c, x, y, p.r * 1.1, col, a); fan(14, p.r * t * 0.6, p.r * (0.3 + 0.7 * t), a, 7); break;
      case 'supernova0': if (own) { const k = age / p.max; for (let q = 0; q < 14; q++) { const an = q * 2.4 + age / 9, d = p.r * (1 - ((age / 24 + q / 14) % 1)); g2(X, c, own.x + Math.cos(an) * d, own.y + Math.sin(an) * d, 10, col, 0.9); } g2(X, c, own.x, own.y, 40 + 60 * k, '#FFFFFF', k); ring(own.x, own.y, p.r, 0.5, 2); } break;
      case 'gaze': c.globalAlpha = a * 0.6; c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.arc(x, y, p.r * Math.min(1, t * 4 + 0.2), p.a - 0.52, p.a + 0.52); c.closePath(); c.fill(); c.globalAlpha = 1; break;
      case 'stone': if (own) { g2(X, c, own.x, own.y, own.rb.r * 1.8, col, a * 0.9); ring(own.x, own.y, own.rb.r + 6, a, 5); } break;
      case 'flurry': X.streak(c, x, y, p.x2, p.y2, col, 10 * a, a); { const e = P[p.j]; if (e) X.slash(c, e.x, e.y, p.k === 9 ? 95 : 55, p.a + (p.k || 0), 2.4, col, t); } break;
      case 'lances': if (own) for (let k = 0; k < p.n; k++) { if (age > 24 + k * 7) continue; const q = k / (p.n - 1) - 0.5, X0 = own.x - Math.sin(own.ang) * q * 80, Y0 = own.y + Math.cos(own.ang) * q * 80; X.streak(c, X0 - Math.cos(own.ang) * 22, Y0 - Math.sin(own.ang) * 22, X0, Y0, col, 7, Math.min(1, age / 12)); g2(X, c, X0, Y0, 12, '#FFFFFF', 0.8); } break;
      case 'beam': if (own && !(own.stun > 0) && !p.off) { const ex = own.x + Math.cos(own.ang) * p.r, ey = own.y + Math.sin(own.ang) * p.r; if (pre) { g2(X, c, own.x, own.y, 30 + 60 * age / dl, col, 0.9); X.streak(c, own.x, own.y, ex, ey, col, 3, 0.6); } else { const k = Math.min(1, p.life / 12); X.streak(c, ex, ey, own.x, own.y, col, 44 * k, 0.9); c.globalAlpha = k; c.strokeStyle = '#FFFFFF'; c.lineCap = 'round'; c.lineWidth = 22 + Math.sin(age) * 4; c.beginPath(); c.moveTo(own.x, own.y); c.lineTo(ex, ey); c.stroke(); c.globalAlpha = 1; } } break;
      case 'blink': g2(X, c, x, y, 70 * a, col, a); g2(X, c, p.x2, p.y2, 70 * a, col, a); X.streak(c, x, y, p.x2, p.y2, col, 5 * a, a * 0.8); break;
      case 'implode': if (pre) { for (let k = 0; k < 12; k++) { const q = k * 0.52 + age / 8, d = p.r * (1 - ((age / 20 + k / 12) % 1)); g2(X, c, x + Math.cos(q) * d, y + Math.sin(q) * d, 12, col, 0.9); } ring(x, y, p.r, 0.8, 3); g2(X, c, x, y, 30, '#FFFFFF', age / dl); } else { X.shock(c, x, y, p.r * 1.2, col, t); g2(X, c, x, y, p.r * 1.3, col, a); } break;
      case 'tether': { const e = P[p.j]; if (own && e && !e.dead && Math.hypot(e.x - own.x, e.y - own.y) < p.r * 1.35 && !(own.stun > 0)) { X.bolt(c, own.x, own.y, e.x, e.y, col, 1, 4); X.bolt(c, own.x, own.y, e.x, e.y, '#FFFFFF', 0.8, 2); g2(X, c, e.x, e.y, 40, col, 0.7); } } break;
      case 'cast': case 'gascast': case 'whirlcast': case 'nest': case 'sat': if (pre && dl > 5) mark(); else g2(X, c, x, y, (p.r || 50) * (0.4 + t), col, a * 0.8); break;
    }
    c.globalAlpha = 1;
  }
  const ZC = { sat: '#8FD0FF', gas: '#8BFF6A', whirl: '#36C9E8', web: '#F4F7D0', fire: '#FF7A2F' };
  function zone2(c, X, z, fr) {   // 새 장판 5가지 (2D)
    const col = ZC[z.kind], a = Math.min(1, z.life / 30); if (!col) return false; c.save(); c.globalAlpha = a;
    if (z.kind === 'sat') { X.streak(c, z.x, z.y - 500, z.x, z.y, col, z.r * 0.9, 0.9 * a); X.glow(c, z.x, z.y, z.r * 1.6, col, a); X.glow(c, z.x, z.y, z.r * 0.8, '#FFFFFF', a); }
    else if (z.kind === 'web') { c.strokeStyle = col; c.lineWidth = 2; for (let k = 0; k < 10; k++) { const q = k / 10 * TAU; c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(z.x + Math.cos(q) * z.r, z.y + Math.sin(q) * z.r); c.stroke(); } for (let k = 1; k < 5; k++) { c.beginPath(); for (let q = 0; q <= 10; q++) { const w = q / 10 * TAU; c.lineTo(z.x + Math.cos(w) * z.r * k / 4, z.y + Math.sin(w) * z.r * k / 4); } c.stroke(); } }
    else { const n = z.kind === 'fire' ? 3 : 12; for (let k = 0; k < n; k++) { const w = k * 2.4 + fr / (z.kind === 'whirl' ? 12 : 40), d = z.r * (0.2 + 0.7 * ((k * 0.37 + (z.kind === 'whirl' ? 1 - (fr / 60) % 1 : 0)) % 1)); X.glow(c, z.x + Math.cos(w) * d, z.y + Math.sin(w) * d, z.r * (z.kind === 'fire' ? 0.8 : 0.42), col, 0.55 * a); } c.strokeStyle = col; c.lineWidth = 2; c.globalAlpha = 0.6 * a; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke(); }
    c.restore(); return true;
  }
  window.GoMechaSkills = { LIST, ZK: ZK2, make, draw2, zone2 };
})();
