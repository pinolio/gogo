/* 자동 스킬 (선생님 12/26 17:27 「스킬을 누르고 아래로 내리면 자동 모드 · 스킬창에서 설정 · 적이 사정거리 안에 들어오면 자동 시전」)
 *  - 켜고 끄기: 게임 화면 스킬 칸을 누른 채 아래로 끌기 (game.js grab*) · 마법 창(K)의 「자동 스킬」 칸 · U 키(휴대폰은 「자동」 단추) = 모두 멈추기·다시 켜기
 *  - 저장: S.auto = { on, m: { 스킬 id: 1 모든 적 · 2 보스만 }, hp, mp, tip } · 캐릭터마다 따로 · 칸이 아니라 스킬에 붙어서 칸을 옮기거나 세팅을 바꿔도 그대로
 *  - 쓰는 때: 아래 표(JOB · FUSE)와 마법 종류(magic)로 정함. 대전·마을·건물 안·창을 연 동안·기절하거나 쓰러진 동안에는 쉼
 *  - 통하지 않는 적(원소 무효·무적·숨은 적)에게는 쓰지 않음 · 움직이는 기술은 다른 지도로 나가는 길 근처에서 쓰지 않음
 *  - 조작 없이 CFG.autoIdleSec 초가 지나면 쉼 (켜 놓고 자리를 비우는 사냥 막기 · settings.js · 0 = 끔)
 *  - 일반 공격도 같은 방식 (선생님 12/26 22:18 「일반공격도 자동 모드」): 스킬 id 자리에 'atk' (S.auto.m.atk) · 공격 칸을 아래로 끌기 · 다가가지는 않고 닿는 적만 때림
 *  - 새 스킬을 만들면: JOB 또는 FUSE 에 한 줄 더하기 (없으면 r 100 으로 씀) */
(function () {
  'use strict';
  const HP = 60, MP = 20;   // 처음 값: 회복은 체력 60% 아래 · 공격은 마나를 20% 남기고
  /* r = 적이 이 거리 안이면 씀(적 몸 겉까지, 픽셀) · aim = 가장 가까운 적을 겨눔 · move = 내 캐릭터가 움직임 · own = 나를 돕는 기술
   *  ally = 함께 싸우는 동료가 있어야 함(pet: 펫도 됨) · hp = 내 체력이 이 % 위일 때만 · re = 다시 누르기를 이만큼(초) 뒤에 저절로 · no = 자동으로 쓰지 않음 */
  const JOB = {
    charge: { r: 180, aim: 1, move: 1 }, iron: { r: 200, own: 1 }, pulse: { r: 120 }, blink: { no: 1 }, triple: { r: 78, aim: 1 }, parry: { r: 70, own: 1 }, pierce: { r: 220, aim: 1 }, whirl: { r: 125 },
    swapel: { r: 300, own: 1 }, tri: { r: 340 }, spirit: { r: 300, own: 1 }, together: { r: 380, ally: 'pet' }, star: { r: 110, own: 1 }, four: { r: 290, aim: 1, move: 1 }, horse: { r: 200, own: 1 }, wave: { r: 280, aim: 1 },
    powder: { r: 300, own: 1, fuse: 1 }, clock: { r: 300, own: 1 }, monks: { r: 300, own: 1 }, ambush: { r: 340 },
    roll: { no: 1 }, stone: { r: 320 }, smoke: { r: 100, own: 1 }, hook: { r: 320, move: 1 }, trap: { r: 60 }, lunch: { rest: 1 }, fwork: { r: 310 }, dice: { r: 310 },
    shield: { r: 230, aim: 1 }, taunt: { r: 135 }, gather: { r: 260, aim: 1 }, orbs: { r: 210 }, icepath: { r: 110 }, mirror: { r: 270 }, crescent: { r: 330, aim: 1 }, bdance: { r: 110, own: 1 },
    rise: { r: 230, aim: 1 }, ddance: { r: 110, aim: 1, re: 0.45 }, weather: { r: 290 }, mark: { r: 340 }, cheer: { r: 300, own: 1, ally: 1 }, swap: { r: 90, ally: 1, move: 1 },
    seven: { r: 380 }, vow: { r: 110, own: 1, hp: 60 }, banner: { r: 125 }, feint: { r: 120, move: 1 }, cannon: { r: 350, re: 0.8 }, gauge: { r: 120 }, sutra: { r: 200, own: 1 }, clones: { r: 290 }
  };
  const FUSE = {
    'charge+iron': { r: 200, aim: 1, move: 1 }, 'charge+triple': { r: 240, aim: 1, move: 1 }, 'charge+parry': { r: 190, aim: 1, move: 1 }, 'iron+triple': { r: 90 }, 'iron+parry': { r: 80 }, 'parry+triple': { r: 165 },
    'charge+star': { r: 300, move: 1 }, 'iron+star': { r: 115 }, 'star+triple': { r: 200, aim: 1 }, 'parry+star': { r: 200, aim: 1 }, 'charge+four': { r: 280, aim: 1, move: 1 }, 'four+iron': { r: 90 }, 'four+triple': { r: 350 }, 'four+parry': { r: 230 },
    'charge+pierce': { r: 350, aim: 1 }, 'charge+whirl': { r: 250, aim: 1 }, 'iron+pierce': { r: 110, aim: 1, re: 3.2 }, 'iron+whirl': { r: 85 }, 'pierce+whirl': { r: 290 },
    'charge+horse': { r: 380, aim: 1 }, 'horse+iron': { r: 100 }, 'horse+pierce': { r: 340, aim: 1, move: 1 }, 'horse+whirl': { r: 300 }, 'charge+wave': { r: 280, aim: 1, move: 1 }, 'iron+wave': { r: 105, re: 2 }, 'pierce+wave': { r: 380, aim: 1 }, 'wave+whirl': { r: 300 },
    'blink+pulse': { r: 320 }, 'pulse+swapel': { r: 170 }, 'pulse+tri': { r: 160 }, 'blink+swapel': { r: 90, move: 1 }, 'blink+tri': { r: 340 }, 'swapel+tri': { r: 360, aim: 1 }, 'powder+pulse': { r: 150 }, 'blink+powder': { r: 80, move: 1 },
    'powder+swapel': { r: 360 }, 'powder+tri': { r: 380 }, 'clock+pulse': { r: 180 }, 'blink+clock': { r: 110, move: 1, low: 1 }, 'clock+swapel': { r: 270 }, 'clock+tri': { r: 360 },
    'pulse+spirit': { r: 320, aim: 1 }, 'blink+spirit': { r: 85 }, 'pulse+together': { r: 360 }, 'blink+together': { r: 320 }, 'spirit+together': { r: 320 }, 'monks+pulse': { r: 290, re: 0.55 }, 'blink+monks': { r: 320 }, 'monks+spirit': { r: 280 },
    'monks+together': { r: 130 }, 'ambush+pulse': { r: 160 }, 'ambush+blink': { r: 200 }, 'ambush+spirit': { r: 290 }, 'ambush+together': { r: 350, aim: 1 }
  };
  // 마법(기본·융합)은 종류로 정함 (game.js cast 의 거리보다 조금 짧게)
  const magic = sk => {
    const k = sk.kind;
    if (k === 'heal') return { heal: 1 };
    if (k === 'shield') return { r: 240, own: 1, shield: 1 };
    if (k === 'bolt') return { r: Math.min(380, 420 * (sk.speed || 1)), aim: 1, line: 1 };
    if (k === 'nova') return { r: (sk.radius || 120) * 0.88 };
    if (k === 'beam') return { r: (sk.len || 300) * 0.92, aim: 1 };
    if (k === 'dash') return { r: (sk.len || 220) * 0.9, aim: 1, move: 1, len: sk.len || 220 };
    if (k === 'pool') return { r: 320 };
    return { r: 380 };   // rain
  };
  const isJ = id => String(id).startsWith('js.'), isF = id => String(id).startsWith('fu:js.') && !!window.GoRPGJobSkill.special(...id.slice(3).split('+'));
  function rule(id, sk) {
    if (id === 'atk') return { atk: 1 };
    if (isJ(id)) return JOB[id.slice(3)] || { r: 100 };
    if (sk && sk.sbk) return window.GoRPGSubSkill.rule(id);
    if (isF(id)) return FUSE[id.slice(3).split('+').map(x => x.slice(3)).join('+')] || { r: 100 };
    return !sk ? { no: 1 } : sk.wr || magic(sk);   // wr = 무기 스킬 (wpskill.js 표)
  }
  const num = (v, d, max) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : d);
  function norm(a) {   // 이상한 저장 값 바로잡기
    a = a && typeof a === 'object' && !Array.isArray(a) ? a : {}; const m = {}, m0 = a.m && typeof a.m === 'object' ? a.m : {};
    Object.keys(m0).slice(0, 200).forEach(id => { if (/^[\w:.+@]{1,60}$/.test(id) && (m0[id] === 1 || m0[id] === 2)) m[id] = m0[id]; });
    return { on: a.on !== false, m, hp: num(a.hp, HP, 95), mp: num(a.mp, MP, 90), tip: a.tip ? 1 : 0 };
  }

  /* X = game.js 가 넘겨 주는 것: G · S() · ST() · js(전직 기술) · skill · def · cost(마나) · mDist · nearest · solid · exit(나가는 길인지) · works(특별한 보스에게 통하는지) · use(칸 쓰기) · say · dirty · paneOpen · fight(싸우는 곳인지) · idleSec */
  function engine(X) {
    const { G, js } = X, last = {}, bad = {}; let wait = 0, idleAt = performance.now(), slept = false, now = 0, mpSaid = 0;
    const A = () => { const S = X.S(); if (!S.auto || !S.auto.m) S.auto = norm(S.auto); return S.auto; };
    const idOf = k => { if (k === 'atk') return 'atk'; const S = X.S(), i = +k[1]; return (i >= 5 ? S.fslots[i - 5] : S.slots[i]) || null;   /* 0~4 기본 · 5~7 융합 · 8 스승 */ };
    const KEYS = ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'];
    const ruleOf = id => rule(id, isJ(id) || id === 'atk' ? null : X.skill(id));
    const mode = id => (id ? A().m[id] || 0 : 0);
    const any = () => !!mode('atk') || KEYS.some(k => mode(idOf(k)));
    const poke = () => { idleAt = performance.now(); if (slept) { slept = false; if (any() && A().on) X.say('자동을 다시 시작해요', 1.6); } };
    function set(id, v) { const a = A(); if (ruleOf(id).no) return false; if (v) { if (api.self(id)) v = 1; a.m[id] = v; a.on = true; } else delete a.m[id]; X.dirty(); return true; }

    const ok = (m, els, fu) => {   // 이 공격이 통하는 적인지 (game.js hitMon 과 같은 규칙)
      if (m.dead || m.pvp || m.hidden || m.inv2 > 0 || m.ysInv || m.jd) return false; const d = m.def || {}, cr = d.cjRule;
      if (d.noFusion && fu) return false;
      if (cr && !(cr.only ? els.some(e => cr.only.includes(e)) : cr.basic ? els.length > 0 && !fu : cr.fu ? fu || (X.easy() && els.length > 0) : true)) return false;
      const im = d.immune; if (im === 'all' || d.bsBoss) return X.works(m);
      return !(Array.isArray(im) ? els.some(e => im.includes(e)) : im && els.includes(im));
    };
    const clear = m => { const x0 = G.px, y0 = G.py - 6, n = Math.ceil(Math.hypot(m.x - x0, m.y - y0) / 14); for (let i = 1; i < n; i++) if (X.solid(x0 + (m.x - x0) * i / n, y0 + (m.y - y0) * i / n)) return false; return true; };
    function safeMove(m, len) {   // 움직인 끝이 다른 지도로 나가는 길·던전 입구면 안 됨
      if (G.pst && G.pst.root > 0) return false;
      const a = m ? Math.atan2(m.y - G.py, m.x - G.px) : 0, l = Math.hypot(G.fx, G.fy) || 1, D = [[G.fx / l, G.fy / l]]; if (m) D.push([Math.cos(a), Math.sin(a)], [-Math.cos(a), -Math.sin(a)]);
      return !D.some(([dx, dy]) => { for (let d = 0; d <= len + 30; d += 12) if (X.exit(G.px + dx * d, G.py + dy * d)) return true; return false; });
    }
    const ally = pet => { const J = js.J; return !!(J.spi || (J.monks && J.monks.length) || (J.sum && J.sum.length) || (pet && X.S().petOn)); };
    const hpP = () => X.S().hp / X.ST().hp * 100, mpP = () => X.S().mp / X.ST().mp * 100;

    // 지금 저절로 쓸 때인지
    function ready(k, id) {
      const S = X.S(), T = X.ST(), a = A(), v = a.m[id], j = isJ(id), sk = j ? null : X.skill(id), R = ruleOf(id); if (!v || R.no || (!j && !sk) || bad[id] > now) return false;
      const live = G.mons.filter(m => !m.dead && !m.hidden && !m.pvp), y = G.py - 22, near = r => live.filter(m => X.mDist(m, G.px, y) < r);
      const J = js.J;
      if (js.F.reOn(id) || X.ws.reOn(id)) {   // 다시 누르는 기술
        if (!R.re || now - (last[id] || 0) < R.re || (X.ws.reOn(id) ? X.ws.reT() : J.re.t) < 0.2) return false; return near(R.r + 60).some(m => ok(m, [], !j));
      }
      if (j ? js.left(id.slice(3)) > 0 || (js.on(id.slice(3)) && R.own) : (G.cds[id] || 0) > 0) return false;
      if (!j && G.pst && (G.pst.silence > 0) && !isF(id)) return false;
      const d = j ? X.def(id.slice(3)) : null, cost = j ? Math.round(T.mp * d.mp / 100) : isF(id) || sk.sbk ? Math.round(T.mp * sk.mpP / 100) : X.cost(sk); if (sk && !X.ws.can(sk)) return false; if (S.mp < cost) return false;
      if (R.heal) return a.hp > 0 && hpP() < a.hp;
      if (R.rest) return !G.moving && ((a.hp > 0 && hpP() < a.hp) || mpP() < 30) && !near(320).length;
      if (R.low && !(hpP() < Math.max(30, a.hp))) return false;
      if (R.hp && hpP() < R.hp) return false;
      if (R.ally && !ally(R.ally === 'pet')) return false;
      if (R.fuse && !S.fslots.some(q => q && !isF(q) && !isJ(q))) return false;
      if (R.shield && G.shield) return false;
      const els = sk && !isF(id) && !sk.sbk ? sk.els : [], fu = !j && !!sk.fusion, L = near(R.r); if (!L.length) return false;
      const good = L.filter(m => R.own ? ok(m, ['light'], false) || m.aggro : ok(m, els, fu)); if (!good.length) return false;
      if (v === 2 && !L.some(m => (m.boss || m.dummy) && good.includes(m))) return false;
      let tg = good[0];
      if (R.aim) { tg = X.nearest(420); if (!tg || !good.includes(tg)) return false; if (R.line && !tg.boss && !clear(tg)) return false; }
      if (R.move && !safeMove(tg, R.len || 240)) return false;
      if (S.mp - cost < T.mp * a.mp / 100) { if (!mpSaid) { mpSaid = 1; X.say(`마나가 ${a.mp}% 아래라 자동 스킬이 쉬어요 (스킬 창에서 바꿀 수 있어요)`, 3); } return false; }
      return true;
    }
    // 왜 쉬는지 ('' = 일하는 중)
    function rest() {
      const S = X.S(); if (!S || !A().on) return 'off'; if (slept) return 'idle';
      if (!X.fight() || G.duel || G.dead || G.ptDown || X.paneOpen()) return 'place';
      return '';
    }
    function atkTick() {   // 일반 공격: 손이 비는 대로 닿는 적을 때림 (마우스로 고른 적이 있으면 그쪽 먼저)
      const v = mode('atk'); if (!v || G.atkCd > 0 || G.dash || js.J.eat === 1 || rest()) return;
      const L = G.mons.filter(m => (v === 1 || m.boss || m.dummy) && ok(m, [], false) && X.inReach(m)); if (!L.length) return;
      const t = X.target(), y = G.py - 24; X.hit(L.includes(t) ? t : L.sort((a, b) => X.mDist(a, G.px, y) - X.mDist(b, G.px, y))[0]);
    }
    function tick(dt) {
      atkTick();
      now += dt; if ((wait -= dt) > 0) return; wait = 0.1;
      if (X.wait && X.wait()) { wait = 0; return; }   // 평타가 맞기 전에는 기다렸다가 맞은 뒤에 스킬 (combo.js)
      if (G.joy && G.joy.on && G.moving) idleAt = performance.now();
      if (rest() || !any()) return;
      if (X.idleSec && performance.now() - idleAt > X.idleSec * 1000) { slept = true; X.say(`${Math.round(X.idleSec / 60)}분 동안 조작이 없어서 자동이 쉬어요. 아무 키나 누르면 다시 시작해요`, 8); return; }
      if (G.dash || js.J.eat === 1 || (G.pst && (G.pst.stun > 0 || G.pst.fear > 0 || G.pst.charm > 0))) return;
      // 회복 먼저, 그다음 가장 오래 안 쓴 것부터 → 한 가지만 계속 쓰지 않음
      const L = KEYS.map(k => [k, idOf(k)]).filter(q => mode(q[1])), w = id => (ruleOf(id).heal ? -1e9 : last[id] || 0); L.sort((a, b) => w(a[1]) - w(b[1]));
      for (const [k, id] of L) {
        if (!ready(k, id)) continue; const re = js.F.reOn(id) || X.ws.reOn(id), r = X.use(k);
        if (isJ(id) ? r === true : re || (G.cds[id] || 0) > 0) { last[id] = now; wait = 0.32; api.n++; } else bad[id] = now + 1.5;   // 못 썼으면 잠깐 뒤에 다시
        return;
      }
    }
    const note = id => { const R = ruleOf(id), a = A(); return R.atk ? '무기가 닿는 곳에 적이 오면 때려요' : R.no ? '직접 눌러서 쓰는 기술이에요' : R.heal ? `체력이 ${a.hp}% 아래면 써요` : R.rest ? '적이 없을 때 쉬면서 써요' : R.low ? '체력이 적고 적이 가까우면 써요' : R.ally ? '동료가 함께 있을 때 써요' : R.move ? '쓰면 내 캐릭터가 움직여요' : R.own ? '적이 가까이 오면 써요' : '사정거리 안에 적이 오면 써요'; };
    const api = { n: 0, A, KEYS, idOf, mode, set, any, poke, rest, tick, ready, note, no: id => !!ruleOf(id).no, self: id => { const R = ruleOf(id); return !!(R.heal || R.rest); },   // 적과 상관없이 쓰는 기술 (보스만 고르기 없음)
       master(v) { const a = A(); a.on = v == null ? !a.on : !!v; X.dirty(); return a.on; }, sleep: s => { idleAt = performance.now() - s * 1000; } };
    return api;
  }
  window.GoRPGAuto = { norm, engine, rule, JOB, FUSE };
})();
