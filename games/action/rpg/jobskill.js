/* 시즌 2 「전직 기술」 20개 (선생님 12/24 11:09: 1차·2차 직업마다 2개, 스승마다 1개)
 *  목록 = LIST 한 줄에 하나 · 전직하면 저절로 배움 (마법 칸을 쓰지 않음) · 위력 = 공격력(법사는 마력)의 몇 배
 *  키 = A S(1차) · D H(2차) · N(스승) · 휴대폰은 공격 단추 둘레의 새 단추 · 결투·대전에서는 쓸 수 없음
 *  피해는 원소가 없는 공격 (정령·속성 바꾸기·삼원소 폭발만 원소가 있음) → 원소를 막는 보스에게도 통함
 *  소환한 동료의 피해는 { uq: true } 로 때려서 고유 장비 효과를 다시 부르지 않음 */
(function () {
  'use strict';
  // [id, 직업, 이름, 위력, 다시 쓰는 시간(초), 마나(최대의 %), 마을에서도 되는지, 색, 설명]
  const LIST = [
    ['charge', '기사', '방패 돌격', 4.0, 6, 4, 0, '#FFD66A', '앞으로 돌진해 부딪힌 적을 1초 기절시켜요 (보스는 기절하지 않아요)'],
    ['iron', '기사', '철벽 맹세', 0, 20, 5, 1, '#FFC23D', '6초 동안 나와 가까이 있는 파티원이 받는 피해 −20%'],
    ['pulse', '법사', '마력 파동', 3.0, 7, 5, 0, '#C08CFF', '내 둘레로 마력이 세 번 퍼져요. 뒤로 갈수록 넓어져요'],
    ['blink', '법사', '순간 이동', 0, 6, 3, 1, '#6FE0FF', '보는 쪽으로 짧게 건너뛰어요. 벽은 넘지 못해요'],
    ['triple', '검사', '세 번 베기', 2.2, 4, 4, 0, '#BFE0FF', '앞의 적을 빠르게 세 번 베어요'],
    ['parry', '검사', '받아치기', 6.0, 12, 4, 0, '#FFE27A', '1초 안에 들어온 공격 하나를 막고 크게 되돌려요 (보스의 즉사 공격은 막지 못해요)'],
    ['pierce', '창술사', '꿰뚫기', 3.6, 5, 4, 0, '#8FD8FF', '일직선에 있는 적을 모두 두 번 꿰뚫어요'],
    ['whirl', '창술사', '회오리 창', 1.6, 7, 5, 0, '#7FF0D8', '둘레의 적을 끌어모으며 네 번 때려요 (보스는 끌려오지 않아요)'],
    ['swapel', '원소술사', '속성 바꾸기', 0, 10, 3, 1, '#FFD0F0', '다음 스킬 하나가 적의 약점 속성으로 바뀌어요. 약점이 없는 적이면 위력 +20%'],
    ['tri', '원소술사', '삼원소 폭발', 3.2, 9, 6, 0, '#FF9A5A', '방금 쓴 서로 다른 세 속성이 차례로 터져요. 모자라면 불·물·번개로 채워요'],
    ['spirit', '소환술사', '정령 부르기', 0.8, 30, 6, 0, '#9CFFB0', '불·물·바람·땅·번개 정령 가운데 하나가 25초 동안 함께 싸워요 (1초마다 한 번)'],
    ['together', '소환술사', '함께 공격', 5.0, 8, 4, 0, '#FFC890', '펫·정령·승병·소환수가 모두 한 적에게 달려들어요 (함께 있는 동료가 있어야 해요)'],
    ['star', '김유신', '별빛 보검', 1.0, 45, 8, 0, '#FFF0A0', '10초 동안 기본 공격을 할 때마다 별빛 베기가 한 번 더 나가요'],
    ['four', '계백', '황산벌 네 번의 싸움', 4.0, 45, 8, 0, '#FF8A6A', '적에게 나아가며 네 번 이어서 베어요'],
    ['horse', '광개토대왕', '개마무사 돌격', 2.5, 40, 10, 0, '#8FE8FF', '말을 타고 5초 동안 빠르게 달려요. 부딪힌 적은 한 번에 큰 피해를 받고, 많으면 두 번까지 부딪혀요'],
    ['wave', '을지문덕', '살수의 물살', 14.0, 40, 10, 0, '#5AB8FF', '큰 물결이 앞으로 나아가며 적을 밀어내고 3초 동안 느리게 해요'],
    ['powder', '최무선', '화약 융합', 0.6, 40, 8, 1, '#FF9A3D', '다음 융합 스킬이 같은 자리에서 위력 60%로 한 번 더 터져요 (★ 특별 융합은 빼고)'],
    ['clock', '장영실', '자격루', 0, 60, 8, 1, '#8FD0FF', '8초 동안 기본·융합 스킬을 다시 쓰는 시간이 두 배 빨리 흘러요'],
    ['monks', '사명대사', '의승군', 0.48, 45, 10, 0, '#FFB86A', '승병 셋이 20초 동안 내 앞에서 싸워요. 함께 있는 동안 받는 피해 −15%'],
    ['ambush', '곽재우', '의병 매복', 3.2, 45, 10, 0, '#FF6A6A', '숨어 있던 의병 다섯이 차례로 튀어나와 적을 베어요']
  ];
  const MO = window.GoRPGMore; LIST.push(...MO.LIST);   // 새 스킬 30가지 (moreskill.js · 선생님 12/24 14:22)
  const N = { pulse: 3, triple: 3, pierce: 2, whirl: 4, tri: 3, four: 4, ambush: 5, ...MO.HITS };   // 몇 번 때리는지
  const DEF = {}; LIST.forEach(r => { DEF[r[0]] = { id: r[0], job: r[1], name: r[2], pow: r[3], cd: r[4], mp: r[5], safe: !!r[6], col: r[7], desc: r[8], n: N[r[0]] || 1, lv: r[9] || 0, more: MO.LIST.includes(r) }; });
  /* v527 스승 스킬 강화: v477 부터 기본 스킬과 같은 칸(1~4)을 쓰므로 힘도 기본 스킬(1초에 위력 3~4배)에 맞춤. [위력을 몇 배로, 다시 쓰는 시간(초 · 없으면 그대로)]
   *  위 표와 moreskill.js 의 위력은 올리기 전 값 · 잰 결과 = gogo-work 프로젝트문서/RPG전체점검_던전모션스킬밸런스_v512_20261228.md */
  const UP = {
    charge: [4], pulse: [2], shield: [4.5], taunt: [5.5], gather: [10], orbs: [4], icepath: [4], mirror: [5.5],
    triple: [2], parry: [5], pierce: [2.4], whirl: [3.5], tri: [3], spirit: [3.5], together: [4], crescent: [7], bdance: [3], rise: [4.5], ddance: [4], weather: [6], mark: [4], swap: [4],
    star: [3.2, 22], four: [4.2, 20], horse: [12, 20], wave: [4.4, 20], monks: [3.2, 24], ambush: [4, 22], seven: [4.8, 20], vow: [2.6, 22], banner: [4.2, 22], feint: [4, 20], cannon: [4, 20], gauge: [4.6, 20], sutra: [4, 22], clones: [4.6, 22]
  };
  const r1 = v => Math.round(v * 10) / 10, upK = id => (UP[id] ? UP[id][0] : 1);
  Object.keys(UP).forEach(id => { DEF[id].pow = r1(DEF[id].pow * UP[id][0]); if (UP[id][1]) DEF[id].cd = UP[id][1]; });
  const of = j => LIST.filter(r => r[1] === j).map(r => DEF[r[0]]);
  /* 배운 스킬 = S.jk (스승의 가르침 · skillbook.js) · 쓰는 칸 = 기본 스킬 칸 1~4 (S.slots 에 'js.<스킬>')
   *  선생님 12/27 17:34: 공용 스킬 8가지('공통')와 다섯 칸(A S D H N)을 없애고 기본 스킬·융합 스킬만 남김. '공통' 은 예전 저장을 정리하려고 표에만 남아 있음 */
  const all = S => { const have = new Set(S.jk || []); return LIST.map(r => DEF[r[0]]).filter(d => have.has(d.id) && d.job !== '공통'); };
  // 융합할 때 쓰는 원소와 세기 (특별 융합이 아닌 짝은 원소 짝 표로 태어남)
  const ELS = {}; [['fire', 'tri taunt four powder ambush mark vow cannon clones'], ['water', 'icepath ddance wave clock feint gauge'], ['wind', 'blink triple whirl spirit gather crescent'], ['earth', 'iron together horse rise banner sutra cheer'], ['thunder', 'pierce weather parry'], ['light', 'charge swapel star monks shield mirror bdance seven'], ['dark', 'pulse orbs swap']].forEach(([e, L]) => L.split(' ').forEach(id => { ELS[id] = e; }));
  const base = id => { const d = DEF[String(id).slice(3)]; if (!d || d.job === '공통') return null; const lv = d.job in TIER ? (TIER[d.job] === 1 ? (d.more ? 50 : 30) : 80) : 100; return { id, name: d.name, el: ELS[d.id] || 'light', lv, kind: 'bolt', pow: Math.round((1.2 + lv * 0.036) * 10) / 10, mp: Math.round(6 + lv * 0.35), cd: 4 }; };
  const view = (() => { const C = {}; return id => { if (C[id]) return C[id]; const b = base(id), d = DEF[String(id).slice(3)]; return b ? (C[id] = { id, jsk: true, name: b.name, desc: d.desc, col: d.col, el: b.el, els: [b.el], lv: b.lv, kind: 'job', pow: d.pow, mp: 0, mpP: d.mp, cd: d.cd }) : null; }; })();
  const w = (d, v) => r1(v * upK(d.id));   // 설명에 적는 위력 (올린 만큼 곱함)
  const num = d => (d.id === 'roll' ? '더해지는 위력 1.6배' : d.id === 'stone' ? '위력 1.3배 (세 적까지)' : d.id === 'taunt' ? `위력 ${w(d, 1.2)}~${w(d, 7.2)}배` : d.id === 'gather' ? `위력 ${w(d, 2.3)}~${w(d, 4.5)}배` : d.id === 'crescent' ? `위력 ${w(d, 2.4)}~${w(d, 5.4)}배` : d.id === 'dice' ? '위력 1.1~6.6배' : d.id === 'rise' ? `위력 ${d.pow}배 (두 번까지)` : d.id === 'icepath' ? `위력 0.5초에 ${d.pow}배` : d.id === 'mark' ? `위력 1~${d.pow}배` : d.id === 'vow' ? `기본 공격마다 위력 ${d.pow}배` : d.id === 'gauge' ? `위력 ${w(d, 4.1)}~${w(d, 9)}배` : d.id === 'ddance' ? `위력 모두 ${d.pow}배` : d.id === 'clones' ? `위력 ${d.pow}배씩 모두 30번` : d.id === 'spirit' ? `위력 1초에 ${d.pow}배` : d.id === 'monks' ? `위력 1초에 모두 ${w(d, 1.2)}배` : d.id === 'powder' ? '위력 60%' : !d.pow ? '' : d.id === 'horse' ? `위력 ${d.pow}배씩 2번까지` : d.n > 1 ? `위력 ${d.pow}배씩 ${d.n}번` : `위력 ${d.pow}배`);
  const txt = d => [num(d), `${d.cd}초마다`, d.mp ? `마나 ${d.mp}%` : '마나 안 씀'].filter(Boolean).join(' · ');
  const icon = (() => { const C = {}; return (sk, z) => { const id = sk.id.slice(3), k = id + z; if (C[k]) return C[k]; const im = img(id), c = document.createElement('canvas'); c.width = c.height = z; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#1A2148'; x.fillRect(0, 0, z, z); if (im) { x.drawImage(im, 0, 0, z, z); C[k] = c; } return c; }; })();
  const img = (() => { const C = {}; return id => { const o = C[id] || (C[id] = Object.assign(new Image(), { src: url(id) })); return o.complete && o.naturalWidth ? o : null; }; })();
  const url = id => (window.GoRPGReal && window.GoRPGReal.has('js_' + id) ? window.GoRPGReal.src('js_' + id) : `games/action/rpg/img/js/${id}.webp?v=430`);   // v572 새로 그린 그림이 있으면 그것을 씀

  /* 전직 융합 (선생님 12/24 11:28 · 11:45): 전직 기술 둘이 합쳐져 새 기술 하나가 태어남 → 목록과 하는 일은 jobfuse.js
   *  마법 id = 'fu:js.<기술>+js.<기술>' (글자 순서) · 융합 칸 Q W E R · 재료가 된 기술은 따로 못 쓰고 다른 융합에도 못 씀 · 마나 = 두 기술 합의 80% */
  const FU = window.GoRPGJobFuse.LIST;
  const isJ = id => String(id).startsWith('js.'), special = (a, b) => isJ(a) && isJ(b) && !!FU[[a, b].map(x => x.slice(3)).sort().join('+')], TIER = { 기사: 1, 법사: 1, 검사: 2, 창술사: 2, 원소술사: 2, 소환술사: 2 };
  const fuse = (() => { const C = {}; return (a, b) => {   // a b = 'js.xx' → 마법 하나의 모습 (data.js skillOf 가 부름)
    const q = [a, b].map(x => String(x).slice(3)).sort(), key = q.join('+'); if (C[key]) return C[key]; const nm = FU[key]; if (!nm || !isJ(a) || !isJ(b)) return null;
    const [name, pow, cd, col, desc] = nm;
    return (C[key] = { id: 'fu:js.' + key.replace('+', '+js.'), key, name, desc, col, el: 'light', els: ['light'], lv: 100, kind: 'job', pow, mp: 0, mpP: Math.round((DEF[q[0]].mp + DEF[q[1]].mp) * 0.8), cd, fusion: ['js.' + q[0], 'js.' + q[1]], jf: true, dur: 0 });
  }; })();
  const fuPrice = (a, b) => [0, 20000, 50000, 100000][Math.max(...[a, b].map(x => TIER[DEF[x.slice(3)].job] || 3))];
  const FJ = window.GoRPGJobFuse, fuPow = sk => (!FJ.SUM[sk.key] ? `${sk.pow}배` : sk.key === 'monks+spirit' ? `소환수가 모두 ${sk.pow}배` : `${Math.round(sk.pow * FJ.SUM_NOW * 10) / 10}배 + 소환수가 모두 ${Math.round(sk.pow * FJ.SUM_KEEP * 10) / 10}배`);   // v420 소환
  const fuTxt = sk => `${sk.desc}<br><b style="color:#9CE8FF">위력 ${fuPow(sk)} · ${sk.cd}초마다 · 마나 ${sk.mpP}%</b>`;
  const fuIcon = (() => { const C = {}; return (sk, z) => { const im = img('f_' + sk.key.replace('+', '_')), k = sk.id + z; if (C[k]) return C[k]; const c = document.createElement('canvas'); c.width = c.height = z; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#2A1A48'; x.fillRect(0, 0, z, z); if (im) { x.drawImage(im, 0, 0, z, z); C[k] = c; } return c; }; })();
  const fuImg = sk => url('f_' + sk.key.replace('+', '_'));

  function engine(X) {
    const PW = id => DEF[id].pow * X.prof(id);   // PW = 숙련도까지 곱한 위력 (쓴 뒤에 나중에 때리는 것)
    const { G, hitMon, mDist, Fx, float, later: _l } = X, J = { cd: {}, last: [], K: 1, fu: false };
    const inDuel = () => !!(G.duel && G.duel.st !== 'end');
    const pow = v => Math.max(X.ST().mag, X.ST().atk) * v * J.K   /* 공격력과 마법 공격력 가운데 높은 쪽 (직업이 없어짐) */, withK = (k, fu, f) => { const a = J.K, b = J.fu; J.K = k; J.fu = fu; try { return f(); } finally { J.K = a; J.fu = b; } }, tagF = els => (J.fu ? Object.assign((els || []).slice(), { fu: true }) : els || []);   // J.K = 전직 융합의 위력 곱 · J.fu = 융합 표시 (융합이 안 통하는 장수)
    const live = () => G.mons.filter(m => !m.dead && !m.pvp && !m.hidden);
    const later = (f, ms) => { const mp = G.map, k = J.K, fu = J.fu; setTimeout(() => { if (G.map === mp && !G.dead && !G.ptDown && !inDuel()) withK(k, fu, f); }, ms); };
    const free = m => !m.boss && !m.def.noCC && !m.def.noFx && !m.def.noKnock;
    const oy = () => G.py - 24;
    const hit = (m, v, els, o) => hitMon(m, pow(v), tagF(els), Object.assign({ js: true, noStun: true }, o));
    const ring = (x, y, r, v, vis) => { Fx.nova(x, y, r, [vis]); live().forEach(m => { if (mDist(m, x, y) < r) hit(m, v); }); };
    const near = (r, x, y) => { let b = null, bd = r; live().forEach(m => { const d = mDist(m, x == null ? G.px : x, y == null ? oy() : y); if (d < bd) { bd = d; b = m; } }); return b; };
    const pose = (k, ms) => { G.poseK = k; G.poseUntil = performance.now() + ms; G.mot = null; };
    const face = (dx, dy) => { G._aim = Math.atan2(dx, dy); if (Math.abs(dx) > 0.2) G.face = dx < 0 ? -1 : 1; };
    // 앞쪽 부채꼴 (기본 공격과 같은 모양 · 더 멀리)
    const cone = (dx, dy, r, v, o) => live().forEach(m => { const q = X.mPt(m, G.px, oy()), mx = q.x - G.px, my = q.y - oy(), d = Math.hypot(mx, my); if (d < r + q.rad && (d < 28 + q.rad || (mx * dx + my * dy) / (d || 1) > 0.15)) hit(m, v, [], o); });
    const orb = (x, y, v, el, tg) => { const a = tg ? Math.atan2(tg.y - tg.spr.h / 2 - y, tg.x - x) : 0; G.shots.push({ x, y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, life: 1.8, dmg: pow(v), els: [el], hit: new Set(), r: 9, mine: true, uq: true, color: '#FFFFFF', color2: '#FFFFFF',
      upd: (s, dt) => { if (!tg || tg.dead) tg = near(380, s.x, s.y); if (!tg) return; const a2 = Math.atan2(tg.y - tg.spr.h / 2 - s.y, tg.x - s.x), c0 = Math.atan2(s.vy, s.vx); let da = a2 - c0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; const n = c0 + Math.max(-8 * dt, Math.min(8 * dt, da)); s.vx = Math.cos(n) * 360; s.vy = Math.sin(n) * 360; } }); };
    const pet = () => !!X.S().petOn;
    const EL5 = ['fire', 'water', 'wind', 'earth', 'thunder'], ELN = { fire: '불', water: '물', wind: '바람', earth: '땅', thunder: '번개', light: '빛', dark: '어둠' };
    const allies = () => { const L = []; if (pet()) L.push({ x: G.px - (G.face || 1) * 34, y: G.py - 4, k: 'pet', col: '#FFD890' }); if (J.spi) L.push({ x: J.spi.x, y: J.spi.y, k: 'spi', col: '#9CFFB0' }); (J.monks || []).forEach(u => L.push({ x: u.x, y: u.y - 20, k: 'monk', col: '#FFB86A' })); (J.sum || []).forEach(u => L.push({ x: u.x, y: u.y - 24, k: 'sum', col: u.col })); return L; };

    /* 기술마다 하는 일. false 를 돌려주면 쓰지 않은 것 (마나·시간 그대로) */
    const DO = {
      charge() { const [dx, dy] = X.aim(230); pose('a', 420); face(dx, dy); const hs = new Set();
        G.dash = { dx, dy, left: 200, hit: hs, dmg: pow(DEF.charge.pow), els: tagF([]), color: DEF.charge.col, opt: { js: true, noStun: true }, on: m => { if (free(m)) { m.stun = Math.max(m.stun || 0, 1); float(m.x, m.y - m.spr.h - 22, '기절!', '#FFE27A'); } G.shake = Math.max(G.shake, 5); } };
        G.inv = Math.max(G.inv, 0.45); J.shT = 0.4; Fx.dash(G.px, G.py - 22, dx, dy, 200); },
      iron() { guard(); X.send({ t: 'jg' }); },
      pulse() { [95, 135, 175].forEach((r, i) => (i ? later(() => { ring(G.px, oy(), r, DEF.pulse.pow, 'dark'); G.shake = Math.max(G.shake, 3); }, i * 260) : ring(G.px, oy(), r, DEF.pulse.pow, 'dark'))); },
      blink() { if (G.pst && G.pst.root > 0) { X.say('발이 묶여서 쓸 수 없어요', 1.4); return false; }
        const l = Math.hypot(G.fx, G.fy) || 1, x0 = G.px, y0 = G.py; X.move(G.fx / l * 165, G.fy / l * 165); if (Math.hypot(G.px - x0, G.py - y0) < 8) { G.px = x0; G.py = y0; X.say('앞이 막혀 있어요', 1.2); return false; }
        G.inv = Math.max(G.inv, 0.3); [x0, G.px].forEach((x, i) => { Fx.burst(x, (i ? G.py : y0) - 26, 14, Fx.pal('water')); }); J.bl = { x: x0, y: y0, X: G.px, Y: G.py, t: 0 }; },
      triple() { for (let i = 0; i < 3; i++) { const f = () => { const [dx, dy] = X.aim(120); pose('a', 200); face(dx, dy); Fx.slashX(G.px + dx * i * 10, oy() + dy * i * 10, dx, dy, [{ col: '#8FD0FF', w: 150 }, { col: '#7FF0E0', w: 165, fl: 1 }, { col: '#FFE27A', w: 215, dur: 0.46 }][i]); if (i === 2) { Fx.nova(G.px + dx * 66, oy() + dy * 66, 54, ['light']); G.shake = Math.max(G.shake, 5); } cone(dx, dy, 84, DEF.triple.pow); }; if (i) later(f, i * 140); else f(); } },
      parry() { J.parry = 1; pose('a', 900); Fx.burst(G.px, oy(), 14, Fx.pal('light')); },
      pierce() { const [dx, dy] = X.aim(250); face(dx, dy); for (let i = 0; i < 2; i++) { const f = () => { pose('s', 240); const b = i ? 9 : -9; Fx.lance(G.px - dy * b, oy() + dx * b, dx, dy, 250, i ? { id: '@lightspear', col: '#FFE27A', h: 84 } : { col: '#6FE0FF' }); G.shake = Math.max(G.shake, 4); live().forEach(m => { if (X.mBeam(m, G.px, oy(), dx, dy, 250, 44)) hit(m, DEF.pierce.pow); }); }; if (i) later(f, 220); else f(); } },
      whirl() { J.wh = { t: 0 }; for (let i = 0; i < 4; i++) { const f = () => { live().forEach(m => { const d = mDist(m, G.px, oy()); if (d > 150) return; if (free(m) && d > 34) { const k = Math.min(1, (d - 30) / d) * 0.55; X.moveMon(m, (G.px - m.x) * k, (G.py - m.y) * k); } hit(m, DEF.whirl.pow); }); Fx.slash(G.px, oy(), Math.cos(i * 1.6), Math.sin(i * 1.6), false); }; if (i) later(f, i * 190); else f(); } },
      swapel() { J.swap = 10; Fx.burst(G.px, G.py - 40, 14, Fx.pal('light')); float(G.px, G.py - 92, '다음 스킬의 속성이 바뀌어요!', '#FFD0F0'); },
      tri() { const m = near(400), x = m ? m.x : G.px + G.fx * 130, y = m ? m.y - m.spr.h / 2 : oy() + G.fy * 130, L = J.last.slice(-3); ['fire', 'water', 'thunder', 'wind'].forEach(e => { if (L.length < 3 && !L.includes(e)) L.push(e); });
        L.forEach((e, i) => { const f = () => { const px = m && !m.dead ? m.x : x, py = m && !m.dead ? m.y - m.spr.h / 2 : y; Fx.nova(px, py, 100 + i * 12, [e]); G.shake = Math.max(G.shake, 4); live().forEach(q => { if (mDist(q, px, py) < 100 + i * 12) hit(q, DEF.tri.pow, [e]); }); }; if (i) later(f, i * 240); else f(); }); },
      spirit() { const el = EL5[Math.floor(Math.random() * 5)]; J.spi = { el, t: 25, k: 0.4, x: G.px - 40, y: G.py - 60 }; Fx.nova(G.px - 40, G.py - 50, 46, [el]); float(G.px, G.py - 92, `${ELN[el]} 정령!`, '#9CFFB0'); },
      together() { const A = allies(), m = near(420); if (!A.length) { X.say('함께 싸울 동료가 없어요. 펫을 데리고 다니거나 정령을 불러 주세요', 2.4); return false; } if (!m) { X.say('가까이에 적이 없어요', 1.4); return false; }
        A.forEach((a, i) => { (J.rush = J.rush || []).push({ x0: a.x, y0: a.y, m, t: -i * 0.09, k: a.k, col: a.col, v: DEF.together.pow * J.K / A.length, fu: J.fu, map: G.map }); }); },
      star() { J.star = 10; Fx.levelUp(G.px, G.py); float(G.px, G.py - 92, '별빛 보검!', '#FFF0A0'); },
      four() { for (let i = 0; i < 4; i++) { const f = () => { const m = near(330), a = m ? Math.atan2(m.y - m.spr.h / 2 - oy(), m.x - G.px) : Math.atan2(G.fy, G.fx), dx = Math.cos(a), dy = Math.sin(a), gap = m ? Math.max(0, mDist(m, G.px, oy()) - 26) : 60; face(dx, dy); X.move(dx * Math.min(74, gap), dy * Math.min(74, gap)); pose('a', 200); G.inv = Math.max(G.inv, 0.25); Fx.slashX(G.px, oy(), dx, dy, [{ col: '#DCE8FF', w: 160 }, { col: '#FFB06A', w: 172, fl: 1 }, { hot: 1, w: 186 }, { hot: 1, w: 250, dur: 0.5 }][i]); if (i === 3) { Fx.nova(G.px + dx * 40, oy() + dy * 40, 105, ['fire']); G.shake = Math.max(G.shake, 9); } if (i === 3) float(G.px, G.py - 100, '황산벌!', '#FF6A4A'); cone(dx, dy, 92, DEF.four.pow); }; if (i) later(f, i * 200); else f(); } },
      horse() { J.horse = 5; J.hs = new Map(); G.inv = Math.max(G.inv, 0.3); Fx.nova(G.px, G.py - 10, 70, ['wind']); float(G.px, G.py - 110, '개마무사!', '#8FE8FF'); },
      wave() { const [dx, dy] = X.aim(340); face(dx, dy); pose('s', 380); J.wv = { x: G.px + dx * 20, y: G.py - 10 + dy * 20, dx, dy, d: 0, hit: new Set(), map: G.map, fx: 0, K: J.K, fu: J.fu }; G.shake = Math.max(G.shake, 6); },
      powder() { J.pow = 20; Fx.burst(G.px, G.py - 40, 18, Fx.pal('fire')); float(G.px, G.py - 92, '화약을 채웠어요! 다음 융합 스킬이 한 번 더', '#FFB86A'); },
      clock() { J.clock = 8; Fx.nova(G.px, oy(), 80, ['water']); float(G.px, G.py - 92, '자격루! 시간이 빨라져요', '#8FD0FF'); },
      monks() { J.monks = [0, 1, 2].map(i => ({ i, x: G.px + (i - 1) * 40, y: G.py + 6, t: 20, k: 0.3 + i * 0.3, f: G.face || 1, at: 0 })); J.monks.forEach(u => Fx.burst(u.x, u.y - 20, 8, Fx.pal('light'))); float(G.px, G.py - 92, '의승군이 왔어요!', '#FFB86A'); },
      ambush() { for (let i = 0; i < 5; i++) later(() => { const L = live().filter(m => mDist(m, G.px, oy()) < 380).sort((a, b) => mDist(a, G.px, oy()) - mDist(b, G.px, oy())), m = L[i % Math.max(1, L.length)]; const s = i % 2 ? 1 : -1, x = m ? m.x : G.px + G.fx * 90, y = m ? m.y : G.py + G.fy * 90; (J.amb = J.amb || []).push({ x: x + s * 62, y: y + 2, f: -s, t: 0, m, map: G.map, K: J.K, fu: J.fu }); Fx.burst(x + s * 62, y - 14, 8, Fx.pal('earth')); }, i * 170 + 10); }
    };
    function guard() { J.guard = 6; Fx.nova(G.px, oy(), 60, ['light']); float(G.px, G.py - 92, '철벽! 받는 피해 −20%', '#FFC23D'); }
    // 다른 사람이 쓴 기술: 그림만
    const PEER = { charge: ['wind', 60], iron: ['light', 60], pulse: ['dark', 150], blink: ['water', 40], whirl: ['wind', 130], tri: ['fire', 100], spirit: ['wind', 46], star: ['light', 60], horse: ['wind', 70], wave: ['water', 130], powder: ['fire', 50], clock: ['water', 80], monks: ['light', 60], ambush: ['earth', 90], together: ['light', 70], swapel: ['light', 40] };

    function can(safe) {   // 지금 전직 기술을 쓸 수 있는지
      if (G.dead || G.ptDown || (G.pst && G.pst.stun > 0)) return false;
      if (G.pst && (G.pst.fear > 0 || G.pst.charm > 0)) { X.say('공포에 질려 스킬을 쓸 수 없어요!', 1.2); return false; }
      if (G.duel) { X.say('대결에서는 이 스킬을 쓸 수 없어요', 1.6); return false; }
      if (G.room && !G.room.train) return false;
      if (!safe && G.map.M.kind !== 'field' && !G.map.M.train) { X.say('마을에서는 공격 스킬을 쓸 수 없어요', 1.6); return false; }
      return true;
    }
    Fx.artLoad(); const art = Fx.art;   // v421 그린 효과 그림
    const F = window.GoRPGJobFuse.engine({ G, X, Fx, float, live, near, free, hit, withK, later, face, pose, oy, J, img, spr });
    const M = MO.engine({ G, X, Fx, float, live, near, free, later, face, pose, oy, J, img, spr }, F.H); Object.keys(M.DO).forEach(k => { DO[k] = () => M.DO[k](PW(k)); });
    /* v423 내 소환수·정령·승병을 같은 지도의 친구에게 알림: 바뀔 때와 새 친구가 왔을 때만 한 번 (보내는 양을 아끼려고 움직임은 받는 쪽이 그림) */
    let alSeq = 0, alSig = '', alT = 0;
    const no = q => (q.no = q.no || ++alSeq);
    function allySync(dt) {
      if ((alT -= dt) > 0) return; alT = 0.3; const P = X.peers(); if (!P || !P.size) { alSig = ''; return; }
      const own = (J.sum || []).map(q => 's' + no(q)).join() + (J.spi ? 'e' + no(J.spi) : '') + (J.monks ? 'm' + no(J.monks) : ''), sig = own ? own + (J.cheer > 0 ? '!' : '') + '|' + [...P.keys()].sort().join() : '';
      if (sig === alSig) return; alSig = sig;
      const r = t => Math.round(t * 10) / 10; X.ally([...(J.sum || []).map(q => ['s', q.id, q.el, r(q.t), q.i]), ...(J.spi ? [['e', '', J.spi.el, r(J.spi.t), 0]] : []), ...(J.monks ? [['m', '', '', r(J.monks[0].t), 0]] : [])]);
    }
    const peerAl = (al, p) => {
      if (!Array.isArray(al)) return; const old = p.al || [], L = [], had = f => old.find(f);
      al.slice(0, 4).forEach(a => { if (!Array.isArray(a)) return; const t = Math.max(0, Math.min(30, +a[3] || 0)), i = a[4] ? 1 : 0, el = EL5.includes(a[2]) ? a[2] : 'wind'; if (!t) return;
        if (a[0] === 's') { const q = had(o => o.s && o.s.id === a[1] && o.s.i === i); if (q) { q.s.t = Math.min(q.s.T, t); L.push(q); } else { const s = F.peerSum(String(a[1]), el, t, i, p); if (s) { L.push({ s }); Fx.burst(s.x, s.y - 24, 12, Fx.pal('light')); } } }
        else if (a[0] === 'e') L.push({ e: { el, t, x: p.x - 40, y: p.y - 60 } });
        else if (a[0] === 'm') L.push(had(o => o.m) || { m: [0, 1, 2].map(j => ({ i: j, x: p.x + (j - 1) * 40, y: p.y + 6, t, k: 0.3 + j * 0.3, f: 1, at: 0 })) }); });
      p.al = L;
    };
    const peerTick = dt => { const P = X.peers(); if (!P) return; P.forEach(p => { if (!p.al || !p.al.length) return; const mate = X.mate(p);
      p.al = p.al.filter(o => {
        if (o.s) return F.peerSumTick(o.s, dt, p, mate);
        if (o.e) { const s = o.e, k = Math.min(1, dt * 5); s.x += (p.x - (p.face || 1) * 46 - s.x) * k; s.y += (p.y - 66 - s.y) * k; return (s.t -= dt) > 0; }
        o.m.forEach(u => { u.t -= dt; u.k -= dt; if (u.at > 0) u.at -= dt; if (Math.hypot(u.x - p.x, u.y - p.y) > 520) { u.x = p.x; u.y = p.y; u.m = null; }
          if (!mate) u.m = null; else if (!u.m || u.m.dead || !G.mons.includes(u.m) || mDist(u.m, p.x, p.y - 20) > 330) { const T = G.mons.filter(m => !m.dead && !m.hidden && mDist(m, p.x, p.y - 20) < 300).sort((a, b) => mDist(a, u.x, u.y) - mDist(b, u.x, u.y)); u.m = T[u.i % Math.max(1, Math.min(3, T.length))] || null; }
          const m = u.m, tx = m ? m.x + (u.x < m.x ? -1 : 1) * (m.r + 20) : p.x + (p.face || 1) * 44 + (u.i - 1) * 14, ty = m ? m.y + (u.i - 1) * 8 : p.y + (u.i - 1) * 34, d = Math.hypot(tx - u.x, ty - u.y), v = (d > 260 ? 420 : 210) * dt;
          if (d > 4) { u.x += (tx - u.x) / d * Math.min(d, v); u.y += (ty - u.y) / d * Math.min(d, v); if (Math.abs(tx - u.x) > 3) u.f = tx > u.x ? 1 : -1; u.w = (u.w || 0) + dt; } else u.w = 0;
          if (m && d < 30 && u.k <= 0) { u.f = m.x > u.x ? 1 : -1; u.k = 1.2; u.at = 0.3; Fx.burst(m.x, m.y - m.spr.h / 2, 5, Fx.pal('light')); } });
        return o.m[0].t > 0; }); }); };
    const monkDraw = u => ({ y: u.y, drp: c => spr(c, u.at > 0 ? 'u_monk2' : 'u_monk1', u.x, u.y - (u.w ? Math.abs(Math.sin(u.w * 11)) * 4 : 0), 66, u.f, Math.min(1, u.t * 2, (20 - u.t) * 5)) });
    const peerList = (L, now) => { const P = X.peers(); if (P) P.forEach(p => (p.al || []).forEach(o => { if (o.s) F.sumDraw(o.s, L, now); else if (o.m) o.m.forEach(u => L.push(monkDraw(u))); else { const s = o.e, b = Math.sin(now / 300) * 4; L.push({ y: p.y + 2, drp: c => spr(c, 'u_' + s.el, s.x, s.y + 28 + b, 62, p.face || 1, Math.min(1, s.t * 2)) }); } })); };
    const A = {
      peerAl,
      J, F, all: () => all(X.S()),
      use(id) {   // id = 스킬 이름 (js. 없이)
        const S = X.S(), d = DEF[id]; if (!d || !(S.jk || []).includes(id)) return false;
        if (!G.dead && F.reOn('js.' + d.id)) return F.re('js.' + d.id);   // 다시 누르는 기술
        if (!can(d.safe) || (J.cd[d.id] || 0) > 0) return false;
        const mp = Math.round(X.ST().mp * d.mp / 100); if (S.mp < mp) { X.say('마나가 부족해요 (X: 마나 포션)', 1.6); return false; }
        if ((d.more ? DO[d.id]() : withK(X.prof(d.id), false, DO[d.id])) === false) return false; X.used(d.id);
        S.mp -= mp; J.cd[d.id] = d.cd * X.cdK(); X.sfx(d.id); X.net('js:' + d.id); return true;
      },
      // 전직 융합 쓰기 (game.js cast 가 부름 · mg = 숙련도 배수) → 다시 쓰는 시간(초) 또는 false
      fuse(sk, mg) {
        const S = X.S(); if (!can(false)) return false;
        const mp = Math.round(X.ST().mp * sk.mpP / 100); if (S.mp < mp) { X.say('마나가 부족해요 (X: 마나 포션)', 1.6); return false; }
        S.mp -= mp; F.use(sk.key, mg); X.sfx(sk.fusion[1].slice(3)); X.net('js:' + sk.key); return sk.cd;
      },
      left: id => (F.reOn('js.' + id) ? 0 : Math.max(0, J.cd[id] || 0)),
      full: id => DEF[id].cd * X.cdK(),
      on: id => F.reOn('js.' + id) || M.on(id) || (id === 'star' ? J.star > 0 : id === 'iron' ? J.guard > 0 : id === 'swapel' ? J.swap > 0 : id === 'powder' ? J.pow > 0 : id === 'clock' ? J.clock > 0 : id === 'horse' ? J.horse > 0 : id === 'spirit' ? !!J.spi : id === 'monks' ? !!J.monks : id === 'parry' ? J.parry > 0 : false),
      guard, reset() { ['guard', 'parry', 'star', 'swap', 'pow', 'clock', 'horse', 'shT'].forEach(k => { J[k] = 0; }); J.spi = J.monks = J.rush = J.amb = J.wv = J.wh = J.bl = null; F.reset(); M.reset(); },
      // 마법 쓰기 (game.js cast): 속성 바꾸기 · 쓴 속성 기억 · 화약 융합
      castSk(sk) {
        if (inDuel() || !(J.swap > 0) || sk.kind === 'heal' || sk.kind === 'shield') return sk; J.swap = 0;
        const L = live().filter(m => m.el && !m.def.immune && X.weak[m.el] && mDist(m, G.px, oy()) < 460).sort((a, b) => mDist(a, G.px, oy()) - mDist(b, G.px, oy())), m = L[0];
        if (!m) { float(G.px, G.py - 104, '위력 +20%', '#FFD0F0'); return Object.assign({}, sk, { pow: sk.pow * 1.2 }); }
        const e = X.weak[m.el]; float(G.px, G.py - 104, `${ELN[e] || ''} 속성으로!`, '#FFD0F0'); return Object.assign({}, sk, { els: [e] });
      },
      cast(sk, again) {
        if (inDuel() || sk.kind === 'heal' || sk.kind === 'shield') return;
        sk.els.forEach(e => { J.last = J.last.filter(q => q !== e); J.last.push(e); }); J.last = J.last.slice(-3);
        if (sk.fusion && J.pow > 0) { J.pow = 0; later(() => { float(G.px, G.py - 104, '화약 융합!', '#FF9A3D'); again(DEF.powder.pow); }, 700); }
      },
      cdRate: () => (J.clock > 0 && !inDuel() ? 2 : 1),
      basic(dx, dy) { if (!inDuel()) M.basic(dx, dy); if (J.star > 0 && !inDuel()) later(() => { J.stS = { a: Math.atan2(dy, dx), t: 0 }; cone(dx, dy, 100, PW('star'), { uq: true }); for (let i = 0; i < 3; i++) Fx.burst(G.px + dx * (40 + i * 20), oy() + dy * (40 + i * 20), 3, Fx.pal('light')); }, 110); },
      speed: () => (inDuel() ? 0 : J.horse > 0 ? 60 : J.fsp > 0 ? 30 : 0),
      take: src => { if (inDuel() || (src && src.pvp)) return 1; M.hurt(); if (J.fon) J.fon(); return (J.fgT > 0 ? J.fgK : 1) * (J.guard > 0 ? 0.8 : 1) * (J.monks ? 0.85 : 1) * ((J.sum || []).some(q => q.id === 's_turtle') ? 0.9 : 1); },
      // 받아치기: true = 막음
      parry(src) {
        if (J.fb > 0 && !inDuel() && !(src && src.pvp)) { J.fb--; J.fbGot++; G.inv = Math.max(G.inv, 0.3); float(G.px, G.py - 92, '막음!', '#9CF0FF'); Fx.burst(G.px, G.py - 24, 8, Fx.pal('light')); X.sfx('parry'); return true; }   // 융합: 금강 반격 · 맞불 돌진
        if (!(J.parry > 0) || inDuel() || (src && src.pvp)) return false; J.parry = 0; G.inv = Math.max(G.inv, 0.5); let m = src && (src.src || src); if (!m || !m.def || m.dead || !G.mons.includes(m)) m = near(260);
        float(G.px, G.py - 92, '받아치기!', '#FFE27A'); Fx.nova(G.px, oy(), 70, ['light']); G.shake = Math.max(G.shake, 7); X.sfx('parry');
        if (m) later(() => { if (m.dead) return; const a = Math.atan2(m.y - m.spr.h / 2 - oy(), m.x - G.px); face(Math.cos(a), Math.sin(a)); pose('a', 260); Fx.lance(G.px, oy(), Math.cos(a), Math.sin(a), Math.max(90, mDist(m, G.px, oy())), { id: '@lightspear', col: '#FFE27A', h: 90 }); Fx.slashX(m.x - Math.cos(a) * 30, m.y - m.spr.h / 2 - Math.sin(a) * 30, Math.cos(a), Math.sin(a), { col: '#FFE27A', w: 210 }); hit(m, PW('parry')); }, 60);
        return true;
      },
      peer(id, m, p) { if (id.includes('+')) { F.peer(id.slice(3), p); return; } const q = PEER[id.slice(3)], d = DEF[id.slice(3)]; if (!d) return; if (d.more) { Fx.nova(p.x, p.y - 24, 80, [{ 공통: 'wind', 기사: 'light', 법사: 'dark' }[d.job] || 'light']); float(p.x, p.y - 96, d.name, d.col); } else if (q) Fx.nova(p.x, p.y - 24, q[1], [q[0]]); else if (d.id === 'pierce') Fx.lance(p.x, p.y - 24, m.dx || 1, m.dy || 0, 250, { col: '#6FE0FF' }); else Fx.slashX(p.x, p.y - 24, m.dx || 1, m.dy || 0, d.id === 'four' ? { hot: 1, w: 200 } : { col: '#8FD0FF', w: 180 }); },
      tick(dt) {
        allySync(dt); peerTick(dt);
        Object.keys(J.cd).forEach(k => { if (J.cd[k] > 0) J.cd[k] -= dt; });
        ['guard', 'parry', 'star', 'swap', 'pow', 'clock', 'horse', 'shT'].forEach(k => { if (J[k] > 0) J[k] -= dt; });
        if (G.dead || G.ptDown || inDuel()) { if (J.live) { J.live = 0; A.reset(); } return; } J.live = 1;
        F.tick(dt); M.tick(dt);
        const field = (G.map.M.kind === 'field' || G.map.M.train) && !(G.room && !G.room.train); if (J.map !== G.map) { J.map = G.map; J.rush = J.amb = J.wv = J.wh = J.bl = null; if (J.hs) J.hs = new Map(); if (J.spi) { J.spi.x = G.px - 40; J.spi.y = G.py - 60; } (J.monks || []).forEach((u, i) => { u.x = G.px + (i - 1) * 40; u.y = G.py + 6; }); }
        ['wh', 'bl', 'stS'].forEach(k => { if (J[k] && (J[k].t += dt) > (k === 'wh' ? 0.8 : 0.35)) J[k] = null; });
        if (J.horse > 0 && field) { const nw = performance.now(); live().forEach(m => { if (mDist(m, G.px, G.py - 20) > 46) return; const h = J.hs.get(m) || { n: 0, at: -1e9 }; if (h.n >= 2 || nw - h.at < 1500) return; h.n++; h.at = nw; J.hs.set(m, h); hit(m, PW('horse')); if (free(m)) { const a = Math.atan2(m.y - G.py, m.x - G.px); X.moveMon(m, Math.cos(a) * 60, Math.sin(a) * 60); m.stun = Math.max(m.stun || 0, 0.4); } G.shake = Math.max(G.shake, 4); }); if (G.moving && Math.random() < 0.5) Fx.dust(G.px, G.py, 'rgba(255,240,210,.7)'); }
        if (J.wv) { const w = J.wv, st = 430 * dt; w.x += w.dx * st; w.y += w.dy * st; w.d += st; if ((w.fx -= dt) <= 0) { w.fx = 0.07; Fx.burst(w.x - w.dy * (Math.random() - 0.5) * 130, w.y - 14 + w.dx * (Math.random() - 0.5) * 130, 5, Fx.pal('water')); }
          live().forEach(m => { if (w.hit.has(m)) return; const q = X.mPt(m, w.x, w.y - 14), a = (q.x - w.x) * w.dx + (q.y - w.y + 14) * w.dy, b = Math.abs((q.x - w.x) * w.dy - (q.y - w.y + 14) * w.dx); if (Math.abs(a) < 34 + q.rad && b < 84 + q.rad) { w.hit.add(m); withK(w.K, w.fu, () => hit(m, DEF.wave.pow)); if (free(m)) X.moveMon(m, w.dx * 90, w.dy * 90); if (!m.def.noCC && !m.def.noFx) m.slow = Math.max(m.slow || 0, m.boss ? 1.5 : 3); } }); if (w.d > 360) J.wv = null; }
        if (J.spi) { const s = J.spi, tx = G.px - (G.face || 1) * 46, ty = G.py - 66, k = Math.min(1, dt * 5); s.x += (tx - s.x) * k; s.y += (ty - s.y) * k; if (field && (s.k -= dt * (J.cheer > 0 ? 2 : 1)) <= 0) { const m = near(360); if (m) { s.k = 1; orb(s.x, s.y, PW('spirit'), s.el, m); } } if ((s.t -= dt) <= 0) { Fx.burst(s.x, s.y, 10, Fx.pal(s.el)); J.spi = null; } }
        if (J.monks) {
          J.monks.forEach(u => { u.t -= dt; u.k -= dt * (J.cheer > 0 ? 2 : 1); if (u.at > 0) u.at -= dt; const hx = G.px + (G.face || 1) * 44 + (u.i - 1) * 14, hy = G.py + (u.i - 1) * 34;
            if (!u.m || u.m.dead || !G.mons.includes(u.m) || mDist(u.m, G.px, oy()) > 330) { const L = live().filter(m => mDist(m, G.px, oy()) < 300).sort((a, b) => mDist(a, u.x, u.y) - mDist(b, u.x, u.y)); u.m = field ? L[u.i % Math.max(1, Math.min(3, L.length))] || null : null; }
            const m = u.m, tx = m ? m.x + (u.x < m.x ? -1 : 1) * (m.r + 20) : hx, ty = m ? m.y + (u.i - 1) * 8 : hy, d = Math.hypot(tx - u.x, ty - u.y), v = (d > 260 ? 420 : 210) * dt; if (d > 4) { u.x += (tx - u.x) / d * Math.min(d, v); u.y += (ty - u.y) / d * Math.min(d, v); if (Math.abs(tx - u.x) > 3) u.f = tx > u.x ? 1 : -1; u.w = (u.w || 0) + dt; } else u.w = 0;
            if (m) { if (d < 26) u.f = m.x > u.x ? 1 : -1; if (d < 30 && u.k <= 0) { u.k = 1.2; u.at = 0.3; hitMon(m, pow(PW('monks')), [], { uq: true, noStun: true }); } } });
          if (J.monks[0].t <= 0) { J.monks.forEach(u => Fx.burst(u.x, u.y - 20, 8, Fx.pal('light'))); J.monks = null; }
        }
        if (J.rush) { J.rush = J.rush.filter(r => { if (r.map !== G.map) return false; r.t += dt; if (r.t >= 0.22 && !r.done) { r.done = true; if (!r.m.dead) { Fx.nova(r.m.x, r.m.y - r.m.spr.h / 2, 46, ['light']); withK(1, r.fu, () => hit(r.m, r.v, [], { uq: true })); } } return r.t < 0.4; }); if (!J.rush.length) J.rush = null; }
        if (J.amb) { J.amb = J.amb.filter(r => { if (r.map !== G.map) return false; r.t += dt; if (r.t >= 0.16 && !r.done) { r.done = true; Fx.slashX(r.x + r.f * 16, r.y - 24, r.f, 0, { hot: 1, w: 138, fl: r.f < 0 }); Fx.burst(r.x + r.f * 50, r.y - 24, 6, Fx.pal('fire')); if (r.m && !r.m.dead) withK(r.K, r.fu, () => hitMon(r.m, pow(DEF.ambush.pow), tagF([]), { uq: true, noStun: true })); } return r.t < 0.6; }); if (!J.amb.length) J.amb = null; }
      },
      // 사람·몬스터와 앞뒤가 맞게 그리는 것 (승병·의병)
      list(L, now) {
        F.list(L, now); peerList(L, now);
        (J.monks || []).forEach(u => L.push(monkDraw(u)));
        (J.amb || []).forEach(r => { const k = Math.min(1, r.t / 0.16); L.push({ y: r.y + 1, drp: c => spr(c, 'u_ui', r.x + r.f * 34 * k, r.y - Math.sin(k * Math.PI) * 24, 68, r.f, Math.min(1, (0.6 - r.t) * 5)) }); });
      },
      // 내 모습 앞뒤 (말)
      riding: () => (J.horse > 0 || J.fride > 0) && !!img('u_horse'), hidden: () => J.fhide > 0,   // 융합 유성 돌격: 하늘에 있는 동안 안 보임
      horse(c, now) { const b = G.moving ? Math.sin(now / 55) * 3 : 0; spr(c, 'u_horse', G.px, G.py + 6 + b, 84, G.face || 1, Math.min(1, Math.max(J.horse || 0, J.fride || 0) * 3), G.moving ? 0.05 * Math.sin(now / 80) : 0); },
      floor(c, now) {
        F.floor(c, now);
        if (J.wv) { const w = J.wv, a = Math.min(1, w.d / 40, (360 - w.d) / 70); if (F.H.waves(c, w.x, w.y - 22, w.dx, w.dy, 132, now, Math.max(0, a))) { /* 그린 물결 */ } else { c.save(); c.translate(w.x, w.y - 14); c.rotate(Math.atan2(w.dy, w.dx)); [[0, '#2A78E8', 30], [10, '#5AB8FF', 22], [18, '#D8F4FF', 9]].forEach(([o, col, wd], i) => { c.globalAlpha = Math.max(0, a) * (0.55 + i * 0.15); c.strokeStyle = col; c.lineWidth = wd; c.lineCap = 'round'; c.beginPath(); for (let k = -10; k <= 10; k++) { const y = k * 8.4, x = o - 34 * (k / 10) ** 2 + 5 * Math.sin(k * 1.1 + now / 70 + i); c[k === -10 ? 'moveTo' : 'lineTo'](x, y); } c.stroke(); }); c.restore(); } }
        if (J.parry > 0) { const a = Math.min(1, J.parry * 4), q = 1 - J.parry; art(c, 'gold', G.px, G.py - 2, 150 + 14 * Math.sin(now / 60), { sy: 0.5, rot: now / 260, a }); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#FFF0A0'; c.lineWidth = 5; c.globalAlpha = a; c.beginPath(); c.ellipse(G.px, G.py - 2, 150 - 88 * q, 75 - 44 * q, 0, 0, 7); c.stroke(); c.restore(); }
        if (J.swap > 0) art(c, 'circle', G.px, G.py - 2, 150, { sy: 0.5, rot: now / 1400, a: Math.min(1, J.swap) }); if (J.pow > 0) art(c, 'cry', G.px, G.py - 2, 146, { sy: 0.5, rot: -now / 1800, a: Math.min(1, J.pow) }); if (J.star > 0) art(c, 'gold', G.px, G.py - 2, 112, { sy: 0.5, rot: now / 1600, a: Math.min(1, J.star) * 0.7 });
        if (J.clock > 0) { const cl = art(c, 'clock', G.px, G.py - 2, 128, { sy: 0.5, rot: Math.floor(now / 250) * 0.09, a: Math.min(1, J.clock) }); c.save(); c.translate(G.px, G.py - 2); c.scale(1, 0.5); c.globalAlpha = 0.8; c.strokeStyle = '#8FD0FF'; c.lineWidth = 3; if (!cl) { c.beginPath(); c.arc(0, 0, 44, 0, 7); c.stroke(); } for (let i = 0; i < 12 && !cl; i++) { const q = i * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(q) * 36, Math.sin(q) * 36); c.lineTo(Math.cos(q) * 42, Math.sin(q) * 42); c.stroke(); } c.strokeStyle = '#FFE27A'; [[now / 160, 34], [now / 900, 22]].forEach(([q, r]) => { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(q) * r, Math.sin(q) * r); c.stroke(); }); c.restore(); }
      },
      draw(c, now) {
        if (G.dead) return; const x = G.px, y = G.py - 28; F.draw(c, now); M.draw(c, now);
        if (J.guard > 0 && art(c, 'dome', x, y - 4, 128, { a: Math.min(1, J.guard) * (0.42 + 0.5 * Math.max(0, J.guard - 5.5) + 0.05 * Math.sin(now / 220)) })) { /* 그린 보호막 */ }
        else if (J.guard > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, J.guard) * 0.8; c.strokeStyle = '#FFC23D'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { const q = now / 900 + i * Math.PI / 3; hex(c, x + Math.cos(q) * 40, y + Math.sin(q) * 30, 13); } c.restore(); }
        if ((J.shT > 0 || J.parry > 0) && art(c, 'shield', x + (G.face || 1) * 26, y - 2, J.shT > 0 ? 96 : 92, { a: 1, fx: G.face < 0 })) { /* 그린 빛 방패 */ }
        else if (J.shT > 0 || J.parry > 0) { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x + (G.face || 1) * 18, y, 40, '#FFE27A', 0.8); c.strokeStyle = '#FFF6C2'; c.lineWidth = 4; c.globalAlpha = 0.9; c.beginPath(); c.arc(x, y, 34, G.face < 0 ? 2.2 : -0.95, G.face < 0 ? 4.1 : 0.95); c.stroke(); c.restore(); }
        if (J.wh) { const k = J.wh.t / 0.8; if (art(c, 'wind', x, y, 292, { sy: 0.62, rot: now / 75, a: (1 - k * k) * 0.95 })) { for (let i = 0; i < 3; i++) { const q = now / 75 + i * 2.1; art(c, 'spin', x, y + 6 - i * 9, 250 - i * 46, { a: (1 - k) * 0.8, fx: i % 2, rot: 0.08 * Math.sin(q) }); } } else { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.scale(1, 0.62); for (let i = 0; i < 3; i++) { const q = now / 70 + i * 2.1; c.globalAlpha = (1 - k) * 0.85; c.strokeStyle = ['#7FF0D8', '#FFFFFF', '#4AB8E8'][i]; c.lineWidth = 9 - i * 2; c.beginPath(); c.arc(0, 0, 118 - i * 26, q, q + 1.7); c.stroke(); } c.restore(); } }
        if (J.bl) { const k = J.bl.t / 0.35, X0 = J.bl.x, Y0 = J.bl.y - 28, X1 = J.bl.X, Y1 = J.bl.Y - 28; if (art(c, 'dash', (X0 + X1) / 2, (Y0 + Y1) / 2, Math.hypot(X1 - X0, Y1 - Y0) * 1.1, { h: 62 * (1 - k), rot: Math.atan2(Y1 - Y0, X1 - X0), a: 1 - k })) { art(c, 'rift', X0, Y0, 78 * (1 - k * 0.7), { h: 112, a: 1 - k }); art(c, 'rift', X1, Y1, 92 * (1 - k), { h: 124, a: 1 - k }); } else { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - k; c.strokeStyle = '#6FE0FF'; c.lineWidth = 16 * (1 - k); c.lineCap = 'round'; c.beginPath(); c.moveTo(J.bl.x, J.bl.y - 26); c.lineTo(J.bl.X, J.bl.Y - 26); c.stroke(); c.restore(); } }
        if (J.stS) { const k = J.stS.t / 0.35, A0 = J.stS.a; if (art(c, 'slash', x + Math.cos(A0) * (20 + k * 34), y + Math.sin(A0) * (20 + k * 34), 170, { rot: A0, fy: Math.cos(A0) < 0, a: 1 - k, col: '#FFDC7A' })) { for (let i = -1; i <= 1; i++) art(c, 'light', x + Math.cos(A0 + i * 0.6) * (86 + k * 34), y + Math.sin(A0 + i * 0.6) * (86 + k * 34), 44, { a: 1 - k, rot: k * 2 }); } else { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.rotate(J.stS.a); c.globalAlpha = 1 - k; c.strokeStyle = '#FFF0A0'; c.lineWidth = 12 * (1 - k); c.beginPath(); c.arc(0, 0, 74 + k * 26, -1.1, 1.1); c.stroke(); for (let i = -2; i <= 2; i++) Fx.drawGlow(c, Math.cos(i * 0.5) * (80 + k * 26), Math.sin(i * 0.5) * (80 + k * 26), 12, '#FFF6C2', 1 - k); c.restore(); } }
        if (J.star > 0) for (let i = 0; i < 4; i++) { const q = now / 500 + i * Math.PI / 2; c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x + Math.cos(q) * 34, y + Math.sin(q) * 16, 10, '#FFF0A0', Math.min(1, J.star)); c.restore(); }
        if (J.swap > 0 || J.pow > 0) { c.save(); c.globalCompositeOperation = 'lighter'; (J.swap > 0 ? ['#FF7A3D', '#4AA8FF', '#7CE8A0', '#FFE45C'] : ['#FF9A3D', '#FFD23F', '#FF5A3D']).forEach((col, i, a) => { const q = now / 380 + i * Math.PI * 2 / a.length; const X2 = x + Math.cos(q) * 38, Y2 = y - 22 + Math.sin(q) * 15; Fx.drawGlow(c, X2, Y2, 24, col, 1); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#10163A'; c.beginPath(); c.arc(X2, Y2, 8, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(X2, Y2, 6, 0, 7); c.fill(); c.globalCompositeOperation = 'lighter'; }); c.restore(); }
        if (J.spi) { const s = J.spi, b = Math.sin(now / 300) * 4; c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, s.x, s.y + b, 34, X.col(s.el), 0.75); c.restore(); spr(c, 'u_' + s.el, s.x, s.y + 28 + b, 62, G.face || 1, Math.min(1, s.t * 2)); }
        (J.rush || []).forEach(r => { if (r.t < 0) return; const k = Math.min(1, r.t / 0.22), X1 = r.m.x, Y1 = r.m.y - r.m.spr.h / 2, X0 = r.x0 + (X1 - r.x0) * k, Y0 = r.y0 + (Y1 - r.y0) * k - Math.sin(k * Math.PI) * 30; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = r.t > 0.22 ? (0.4 - r.t) / 0.18 : 1; c.strokeStyle = r.col; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(r.x0 + (X0 - r.x0) * 0.45, r.y0 + (Y0 - r.y0) * 0.45); c.lineTo(X0, Y0); c.stroke(); Fx.drawGlow(c, X0, Y0, 22, r.col, 1); c.restore(); });
      }
    };
    return A;
  }
  const spr = (c, id, x, y, h, f, a, rot) => { const im = img(id); if (!im) return; const w = h * im.naturalWidth / im.naturalHeight; c.save(); c.globalAlpha = Math.max(0, a == null ? 1 : a); if (id !== 'u_horse' && !/fire|water|wind|earth|thunder/.test(id)) { c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x, y, h * 0.26, 5, 0, 0, 7); c.fill(); } c.translate(x, y); if (rot) c.rotate(rot * f); c.scale(f < 0 ? -1 : 1, 1); c.imageSmoothingQuality = 'high'; if (window.GoRPGFx && window.GoRPGFx.outline) { const o = window.GoRPGFx.outline(im, h > 44); c.drawImage(o.cv, -w * o.kx / 2, -h * (1 + (o.ky - 1) / 2), w * o.kx, h * o.ky); } c.drawImage(im, -w / 2, -h, w, h); c.restore(); };
  const hex = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3 + 0.52; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * r, y + Math.sin(q) * r); } c.closePath(); c.stroke(); };
  window.GoRPGJobSkill = { base, view, special, icon, ELS, LIST, DEF, of, all, num, txt, url, img, spr, engine, FU, isJ, fuse, fuPrice, fuTxt, fuIcon, fuImg };
})();
