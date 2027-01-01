/* =========================================================
 * skillcom RPG — 최고 장비로 입기 · 일괄 판매 · 일괄 분해 · 자동 분해 (선생님 2026-12-28 07:29)
 *  uniq.js 다음, game.js 앞에 부를 것 · 창에 넣는 곳과 누르기 연결은 game.js (engine 에 넘기는 X)
 *
 *  분해  : 장비 → 그 장비를 만들 때 드는 채집물(craft.js)의 KEEP 만큼 · 전설은 영웅 재료의 KEEP + 요괴의 정수 CORE 개
 *          채집물 → 파는 값의 MAT 만큼을 정령 가루로 (정령 가루는 그대로)
 *          ※ KEEP 을 올릴 때: 장비 상인에게 산 장비를 분해해서 재료를 되파는 것이 이득이 되면 안 됨
 *  자동 분해: 몬스터가 떨어뜨린 장비만 (던전 보상·부탁 보상·산 장비·★ 고유 장비는 안 함) · 저장 S.brk = { g: [일반…전설], keep }
 *  최고 장비: 공격력·마력·치명타·주는 피해·쿨타임을 합친 「예상 피해」(power)가 가장 큰 짝을 찾음. 같으면 더 튼튼한 쪽(tank)
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS, CR = window.GoRPGCraft, MAT = window.GoRPGMat, WP = window.GoRPGWeapon, BOOK = window.GoRPGBook, GRADE = D.GRADE;
  const KEEP = 0.3, CORE = 3, MATK = 0.5, DUST = 'm_dust', CAP = 0.25, SHOP = [1, 2, 4.5, 12];   // CAP = 재료 값의 합은 장비 상인 값(price × SHOP[등급] · game.js GEAR_MUL)의 25% 까지 (값싼 첫 장비)
  const SID = { helmet: 'hm', armor: 'ar', boots: 'bt', ring: 'rg', cape: 'cp', belt: 'bl', neck: 'nk' };
  const gradeOf = it => it.grade || 0;

  // 장비 하나를 분해하면 나오는 채집물 [[이름, 개수], …]
  function yieldOf(it) {
    if (!it || !it.slot) return [];
    const g = gradeOf(it), t = Math.min(9, Math.max(1, (it.tier || 0) + 1)), sid = it.slot === 'weapon' ? WP.typeOf(it) : SID[it.slot];
    const L = (CR.gear(sid + t + (it.nat ? 'r' : ''), Math.min(3, g)) || []).map(([k, n]) => [k, Math.round(n * KEEP)]).filter(x => x[1] > 0);
    if (g < 4) {   // 비싼 재료부터 하나씩 뺌 (적어도 하나는 남김)
      const B = ITEMS[it.base] || it, top = (B.price || 0) * SHOP[Math.min(3, g)] * CAP, val = k => ITEMS['m_' + k].sell; L.sort((a, b) => val(a[0]) - val(b[0]));
      while (L.length && L.reduce((a, [k, n]) => a + val(k) * n, 0) > top && (L.length > 1 || L[0][1] > 1)) { const e = L[L.length - 1]; if (!--e[1]) L.pop(); }
    }
    if (!L.length) L.push(['iron', 1]);
    if (g >= 4) { const c = L.find(x => x[0] === 'core'); if (c) c[1] += CORE; else L.push(['core', CORE]); }
    return L;
  }
  // 여러 칸을 한꺼번에: list = [{ id, n }] → { 'm_…': 개수 }
  function yieldAll(list) {
    const out = {}; let v = 0;
    list.forEach(({ id, n }) => { const it = ITEMS[id]; if (it.slot) yieldOf(it).forEach(([k, q]) => { out['m_' + k] = (out['m_' + k] || 0) + q * n; }); else if (MAT.is(id) && id !== DUST) v += it.sell * n; });
    const d = Math.floor(v * MATK / ITEMS[DUST].sell); if (d) out[DUST] = (out[DUST] || 0) + d;
    return out;
  }

  /* ---------- 예상 피해 ---------- 장비끼리 견주는 자 (실제 피해 숫자는 아님) */
  // 늘 켜져 있지는 않은 고유·세트 효과는 켜져 있을 만한 몫만 셈
  const PCT = { glass: 1, full: 0.5, exec: 0.3, boss: 0.3, far: 0.4, near: 0.4, stand: 0.4, move: 0.6, cc: 0.4, half: 0.7, under: 0.3, killDmg: 0.5, counter: 0.3, giant: 0.3, streak: 0.3, alone: 0.3, sway: 0.5, vuln: 0.8, mpFull: 0.4, back: 0.3, dashPow: 0.2 };
  const SETP = { setLowDmg: 0.3, setNote: 8, setTail: 0.5, setGust: 0.5, setSage: 0.1, setRally: 0.1 };
  function power(st, S, K) {   // K.list = 칸에 넣은 공격 스킬 [{ sk, m }] · K.baseCd = 맨손 공격 간격
    const u = st.uq || {}, on = (k, w) => (u[k] ? u[k].v * w : 0); let p = st.dmg || 0;
    Object.keys(PCT).forEach(k => { p += on(k, PCT[k]); }); Object.keys(SETP).forEach(k => { p += (st[k] || 0) * SETP[k]; });
    if (u.spd2dmg) p += (st.spd || 0) * u.spd2dmg.v; if (S.petOn) p += on('pet', 1); if (u.combo) p += u.combo.v * u.combo.max * 0.7; if (u.mpPow) p += u.mpPow.v * 6;
    const c = Math.min(1, Math.max(0, st.crit || 0) / 100), crit = 1 + c * ((st.critD || 1.6) - 1), cd = (1 - (st.wCd || 0)) * (1 - Math.min(80, st.setCdCut || 0) / 100) * (1 - (st.cdr || 0) / 100) / (1 + (st.haste || 0) / 100);
    const T = WP.TYPE[st.wt], B = T ? T.b : { mul: 1, k: 'arc' }, hit = B.k === 'staff' || B.k === 'cone' ? st.mag : st.atk, pow = WP.base(st);
    const basic = hit * (B.mul || 1) * (B.hits || 1) * (B.n ? 1 + (B.n - 1) * 0.5 : 1) * (st.basicK || 1) / (st.atkCd || K.baseCd) * (1 + (p + on('basic', 1)) / 100);
    const spell = K.list.reduce((a, { id, sk, m }) => a + (sk.fk ? WP.base(st, sk.fk) : pow) * (sk.pow > 0 ? sk.pow : 3) * m * WP.match(id, st.wt) / Math.max(1, (sk.cd || 8) * cd) * (1 + (p + on('spell', 1) + (sk.fusion ? on('fuse', 1) : 0)) / 100), 0);
    return (basic + spell) * crit;
  }
  const tank = st => st.hp * (1 + st.def / 300) / Math.max(0.2, 1 - (st.pdef + st.edefs.fire) / 200) * (1 + (st.spd || 0) / 1000) + st.mp * 0.05;
  const better = (a, b) => (Math.abs(a.p - b.p) > b.p * 1e-6 ? a.p > b.p : a.t > b.t + 1e-6);   // 피해가 같으면 튼튼한 쪽

  /* X: G · S() · ST() · stats() · tab() · count · takeItem · addItem · bagMax · sellPrice · gearKind · fit(it) · setOf · apply(eq 바꾼 뒤 할 일) · dirty · say · fmt · icon · float
   *    mk { ready() · load() · quote(k, n) · busy() · sell(list, 먼저 판 장비) } */
  function engine(X) {
    const fmt = X.fmt, esc = s => String(s).replace(/"/g, '&quot;');

    /* ---------- 최고 장비로 입기 ---------- */
    function rater() {
      const S = X.S(), list = S.slots.concat(S.fslots).map(id => ({ id, sk: id && D.skillOf(id) })).filter(o => o.sk && o.sk.kind !== 'heal' && o.sk.kind !== 'shield');
      list.forEach(o => { o.m = BOOK.mul(BOOK.prof(S, o.id), false); }); const K = { list, baseCd: D.STAT.atkCd };
      return eq => { const keep = S.eq; S.eq = eq; try { const st = X.stats(); return { p: power(st, S, K), t: tank(st), st }; } finally { S.eq = keep; } };
    }
    const twin = (eq, k, id) => { const o = k === 'ring' ? 'ring2' : k === 'ring2' ? 'ring' : ''; return !!(o && eq[o] && X.gearKind(eq[o]) === X.gearKind(id)); };   // 같은 반지 두 개는 안 됨
    function best() {
      const S = X.S(), rate = rater(), pool = {}, worn = new Set(Object.values(S.eq));
      D.EQ_KEYS.forEach(k => { pool[k] = []; });
      [...new Set([...worn, ...S.inv.map(x => x.id)])].forEach(id => { const it = ITEMS[id]; if (it && it.slot && (worn.has(id) || X.fit(it))) D.EQ_KEYS.forEach(k => { if (D.slotOf(k) === it.slot) pool[k].push(id); }); });
      const climb = eq0 => {
        const eq = Object.assign({}, eq0); let cur = rate(eq);
        for (let turn = 0, moved = true; moved && turn < 8; turn++) { moved = false;
          D.EQ_KEYS.forEach(k => { let top = null;
            pool[k].forEach(id => { if (id === eq[k] || twin(eq, k, id)) return; const r = rate(Object.assign({}, eq, { [k]: id })); if (!top || better(r, top.r)) top = { id, r }; });
            if (top && (!eq[k] || better(top.r, cur))) { eq[k] = top.id; cur = top.r; moved = true; } }); }
        return { eq, r: cur };
      };
      const starts = [S.eq, {}], sets = {};
      D.EQ_KEYS.forEach(k => pool[k].forEach(id => { const s = X.setOf(ITEMS[id]); if (s) { const E = sets[s] || (sets[s] = {}); if (!twin(E, k, id) && (!E[k] || (ITEMS[id].en || 0) > (ITEMS[E[k]].en || 0))) E[k] = id; } }));
      Object.values(sets).forEach(E => { if (Object.keys(E).length > 1) starts.push(Object.assign({}, S.eq, E)); });   // 세트를 모아 입는 쪽도 견줌
      pool.weapon.forEach(id => starts.push(Object.assign({}, S.eq, { weapon: id })));   // 무기마다 그 무기에 맞춰 나머지를 고른 쪽도
      starts.forEach(E => { if (E.ring && E.ring2 && X.gearKind(E.ring) === X.gearKind(E.ring2)) delete E.ring2; });
      let to = starts.map(climb).reduce((a, b) => (better(b.r, a.r) ? b : a));
      for (let turn = 0; turn < 3; turn++) {   // 두 칸을 함께 바꿔야 더 세지는 짝
        let top = to; D.EQ_KEYS.forEach((k, i) => D.EQ_KEYS.slice(i + 1).forEach(q => pool[k].forEach(a => pool[q].forEach(b => { if (a === b || (a === to.eq[k] && b === to.eq[q])) return; const eq = Object.assign({}, to.eq, { [k]: a, [q]: b }); if (twin(eq, k, a) || twin(eq, q, b)) return; const r = rate(eq); if (better(r, top.r)) top = { eq, r }; }))));
        if (top === to) break; to = climb(top.eq);
      }
      return { from: rate(S.eq), to };
    }
    function wear(eq) {   // 입은 장비를 eq 로 바꾸고 나머지는 가방으로
      const S = X.S(), old = Object.values(S.eq), now = new Set(Object.values(eq));
      now.forEach(id => { if (!old.includes(id)) X.takeItem(id, 1); }); old.forEach(id => { if (now.has(id)) return; const e = S.inv.find(x => x.id === id); if (e) e.n++; else S.inv.push({ id, n: 1 }); });
      S.eq = eq; X.apply();
    }
    const DIFF = [['atk', '공격'], ['mag', '마력'], ['crit', '치명', '%'], ['hp', '체력'], ['def', '방어']];
    function wearBest() {
      const S = X.S(), T = X.tab(); if (X.G.trade) { X.say('거래 중에는 장비를 바꿀 수 없어요', 2); return; }
      if (!Object.keys(S.eq).length && !S.inv.some(x => ITEMS[x.id].slot)) { X.say('입을 장비가 없어요. 사냥터에서 장비를 얻어 오세요', 2.4); return; }
      const B = best(), n = D.EQ_KEYS.filter(k => B.to.eq[k] !== S.eq[k]).length;
      if (!n) { T.bestRes = { n: 0 }; X.say('지금 입은 장비가 가장 세요', 2); return; }
      T.bestRes = { n, old: Object.assign({}, S.eq), up: B.from.p > 0 ? Math.round((B.to.r.p / B.from.p - 1) * 1000) / 10 : 0, diff: DIFF.map(([k, nm, u]) => [nm, B.from.st[k], B.to.r.st[k], u || '']) };
      wear(B.to.eq); X.say(`가장 센 장비로 ${n}칸을 바꿔 입었어요`, 2.4);
    }
    function wearUndo() {
      const S = X.S(), T = X.tab(), R = T.bestRes; if (!R || !R.old || X.G.trade) return;
      const have = id => X.count(id) || Object.values(S.eq).includes(id), more = Object.keys(S.eq).length - Object.keys(R.old).length;
      if (!Object.values(R.old).every(have)) { X.say('그동안 장비가 바뀌어서 되돌릴 수 없어요', 2.4); T.bestRes = null; return; }
      if (more > 0 && S.inv.length + more > X.bagMax()) { X.say('가방이 가득 차서 되돌릴 수 없어요', 2.4); return; }
      wear(R.old); T.bestRes = null; X.say('입던 장비로 되돌렸어요', 2);
    }
    function bestHtml() {
      const R = X.tab().bestRes;
      return `<div class="rg-best"><button type="button" class="rg-mini" data-bestwear>⚔ 가장 센 장비로 입기</button>${!R ? '<small>가방 속 장비까지 모두 견주어 공격력이 가장 좋은 짝으로 입어요</small>'
        : !R.n ? '<small>지금 입은 장비가 가장 세요</small>'
          : `<small><b>예상 피해 ${R.up >= 0 ? '+' : '−'}${fmt(Math.abs(R.up))}%</b> · ${R.diff.filter(d => d[1] !== d[2]).map(([n, a, b, u]) => `${n} ${fmt(a)}→<b class="${b > a ? 'up' : 'dn'}">${fmt(b)}${u}</b>`).join(' · ')}</small><button type="button" class="rg-mini ghost" data-bestundo>되돌리기</button>`}</div>`;
    }

    /* ---------- 일괄 판매 · 일괄 분해 ---------- mode = 'sell' | 'brk' */
    const st = mode => { const T = X.tab(); if (!T.bulk || T.bulk.mode !== mode) T.bulk = { mode, sel: {}, en: false, ask: false }; return T.bulk; };
    const items = mode => X.S().inv.filter(x => { const it = ITEMS[x.id]; return it.slot || (MAT.is(x.id) && !(mode === 'brk' && x.id === DUST)); });
    const inGroup = (B, k) => x => { const it = ITEMS[x.id]; return k === 'mat' ? !it.slot : !!it.slot && (B.en || !it.en) && (k === 'all' || gradeOf(it) === +k); };
    const GROUP = GRADE.map((g, i) => [String(i), g.name + ' 장비', g.color]).concat([['all', '전체 장비', '#FFE45C'], ['mat', '채집물', '#9AE6FF']]);
    const chosen = B => items(B.mode).filter(x => B.sel[x.id]);
    const dear = x => { const it = ITEMS[x.id]; return it.slot && (it.uq || it.rare || gradeOf(it) >= 2 || (it.en || 0) >= 5); };
    function rank(a, b) { const A = ITEMS[a.id], C = ITEMS[b.id]; return (A.slot ? 0 : 1) - (C.slot ? 0 : 1) || gradeOf(A) - gradeOf(C) || (A.req || 0) - (C.req || 0); }
    const matsHtml = Y => `<span class="rg-mats">${Object.entries(Y).map(([id, n]) => `<span class="ok"><img src="${X.img(id)}" alt="">${ITEMS[id].name} <b>${fmt(n)}</b></span>`).join('')}</span>`;
    function html(mode) {
      const B = st(mode), all = items(mode).sort(rank), C = chosen(B), sell = mode === 'sell', verb = sell ? '팔기' : '분해하기', hasMat = all.some(x => !ITEMS[x.id].slot);
      if (sell && hasMat && !X.mk.ready()) X.mk.load();
      let h = ''; const note = `<p class="sub">${sell ? '칸을 체크하면 한꺼번에 골라져요. 채집물은 이 마을 시장 값으로 팔려요.' : `장비는 <b>그 장비를 만드는 채집물의 ${KEEP * 100}%</b>로, 채집물은 <b>파는 값의 절반만큼 정령 가루</b>로 바뀌어요.`} 그림을 누르면 하나씩 넣고 뺄 수 있어요. 입고 있는 장비는 나오지 않아요.</p>`;
      const ck = `<div class="rg-bkck">${GROUP.map(([k, nm, c]) => { const L = all.filter(inGroup(B, k)), on = L.length > 0 && L.every(x => B.sel[x.id]); return `<label class="rg-check${L.length ? '' : ' none'}"><input type="checkbox" data-bkck="${k}" ${on ? 'checked' : ''} ${L.length ? '' : 'disabled'}> <b style="color:${c}">${nm}</b> <small>${L.length}칸</small></label>`; }).join('')}<label class="rg-check"><input type="checkbox" data-bkck="en" ${B.en ? 'checked' : ''}> 강화한 장비도 함께 고르기</label></div>`;
      const gear = C.filter(x => ITEMS[x.id].slot), mats = C.filter(x => !ITEMS[x.id].slot), hi = C.filter(dear).length, Y = sell ? null : yieldAll(C), wait = sell && mats.length > 0 && !X.mk.ready();
      const gold = sell ? gear.reduce((a, x) => a + X.sellPrice(x.id) * x.n, 0) + (wait ? 0 : mats.reduce((a, x) => a + X.mk.quote(x.id.slice(2), x.n), 0)) : 0;
      const what = [gear.length ? `장비 ${gear.length}개` : '', mats.length ? `채집물 ${fmt(mats.reduce((a, x) => a + x.n, 0))}개` : ''].filter(Boolean).join('와 '), nothing = !C.length || (!sell && !Object.keys(Y).length);
      const get = sell ? (wait ? '시장 재고를 보고 있어요…' : `${mats.length ? '약 ' : ''}<b class="rg-price">${fmt(gold)} G</b>`) : Object.keys(Y).length ? matsHtml(Y) : C.length ? '채집물이 너무 적어 정령 가루가 나오지 않아요' : '';
      h += `<div class="rg-sellall rg-bkbar">${!C.length ? `<span>아직 고른 것이 없어요</span><button type="button" class="rg-mini" disabled>${verb}</button>`
        : B.ask ? `<span><b>${what}를 정말 ${sell ? '팔까요' : '분해할까요'}?</b> ${sell ? '' : '되돌릴 수 없어요. '}${get}${hi ? `<b class="hi">⚠ 귀한 장비(희귀 이상·정예·고유·+5 이상)가 ${hi}개 들어 있어요!</b>` : ''}</span><button type="button" class="rg-mini warn" data-bkdo>${verb}</button><button type="button" class="rg-mini ghost" data-bkno>취소</button>`
          : `<span>고른 것 <b>${what}</b> · ${get}</span><button type="button" class="rg-mini" data-bkgo ${wait || nothing ? 'disabled' : ''}>${verb}</button>`}</div>${ck}`;
      h += all.length ? `<div class="rg-grid rg-bkgrid">${all.map(x => { const it = ITEMS[x.id], on = !!B.sel[x.id]; return `<button type="button" class="rg-cell${on ? ' bsel' : ''}${it.rare ? ' rare' : ''}" data-bkit="${x.id}" aria-pressed="${on}" title="${esc(it.name)}${it.slot ? ' · ' + GRADE[gradeOf(it)].name : ''}" style="--c:${it.slot ? (gradeOf(it) ? GRADE[gradeOf(it)].color : '#8FD3FF') : '#5A64A0'}"><img src="${X.img(x.id)}" alt="${esc(it.name)}">${x.n > 1 ? `<span class="n">${x.n}</span>` : ''}${it.en ? `<span class="en">+${it.en}</span>` : ''}${it.slot && gradeOf(it) ? `<span class="gd" style="--gd:${GRADE[gradeOf(it)].color}"></span>` : ''}${on ? '<span class="tck">✔</span>' : ''}</button>`; }).join('')}</div>` : `<ul class="rg-list"><li class="rg-row">${sell ? '팔' : '분해할'} 장비나 채집물이 없어요.</li></ul>`;
      return h + note;
    }
    function check(k, on) {   // 체크 칸
      const B = X.tab().bulk; if (!B) return; B.ask = false;
      if (k === 'en') { B.en = on; items(B.mode).forEach(x => { if (ITEMS[x.id].en && !on) delete B.sel[x.id]; }); return; }
      items(B.mode).filter(inGroup(B, k)).forEach(x => { if (on) B.sel[x.id] = 1; else delete B.sel[x.id]; });
    }
    // 분해해서 나온 채집물이 가방에 들어가는지: 모자란 칸 수 (gone = 없어질 칸들)
    function short(Y, gone) { const L = X.S().inv.filter(x => !gone.includes(x.id)), left = new Set(L.map(x => x.id)); return L.length + Object.keys(Y).filter(id => !left.has(id)).length - X.bagMax(); }
    function run() {
      const B = X.tab().bulk, S = X.S(); if (!B || !B.ask) return; const C = chosen(B).map(x => ({ id: x.id, n: x.n })), sell = B.mode === 'sell'; B.ask = false; if (!C.length) return;
      if (X.G.trade) { X.say(`거래 중에는 ${sell ? '팔' : '분해할'} 수 없어요`, 2); return; }
      if (sell) {
        const mats = C.filter(x => !ITEMS[x.id].slot); if (mats.length && (X.mk.busy() || !X.mk.ready())) { X.say('시장 재고를 보고 있어요. 잠시 뒤 다시 눌러 주세요', 2.4); return; }
        let n = 0, g = 0; C.filter(x => ITEMS[x.id].slot).forEach(x => { const pr = X.sellPrice(x.id) * x.n; if (X.takeItem(x.id, x.n)) { g += pr; n += x.n; } });
        if (n) { S.gold += g; X.dirty(true); if (!mats.length) X.say(`장비 ${n}개를 팔아 ${fmt(g)} G 받았어요`, 2.4); }
        if (mats.length) X.mk.sell(mats.map(x => [x.id.slice(2), x.n]), { n, g });
      } else {
        const Y = yieldAll(C), lack = short(Y, C.map(x => x.id)); if (!Object.keys(Y).length) return; if (lack > 0) { X.say(`가방이 ${lack}칸 모자라요. 가방을 비운 뒤 다시 해 주세요`, 2.6); return; }
        C.forEach(x => X.takeItem(x.id, x.n)); Object.entries(Y).forEach(([id, n]) => X.addItem(id, n)); X.dirty(true);
        X.say(`${C.length}칸을 분해해 채집물 ${fmt(Object.values(Y).reduce((a, n) => a + n, 0))}개를 얻었어요`, 2.8);
      }
      B.sel = {}; const T = X.tab(); if (T.invSel && !X.count(T.invSel) && !T.invSel.startsWith('eq:')) T.invSel = null;
    }

    /* ---------- 자동 분해 ---------- */
    const cfg = () => { const S = X.S(); if (!S.brk || !Array.isArray(S.brk.g)) S.brk = { g: [0, 0, 0, 0, 0], keep: 1 }; return S.brk; };
    function stronger(id) {   // 지금 입은 것보다 센가 (빈 칸이면 그렇다고 봄)
      const S = X.S(), rate = rater(), cur = rate(S.eq);
      return D.EQ_KEYS.some(k => D.slotOf(k) === ITEMS[id].slot && !twin(S.eq, k, id) && (!S.eq[k] || better(rate(Object.assign({}, S.eq, { [k]: id })), cur)));
    }
    // 몬스터가 떨어뜨린 물건 넣기 → 'got' 가방에 넣음 · 'brk' 저절로 분해함 · '' 가방이 가득 참
    function loot(id) {
      const S = X.S(), it = ITEMS[id], c = cfg();
      if (it.slot && !it.uq && !X.setOf(it) && c.g[gradeOf(it)] && !X.G.trade && !(c.keep && stronger(id))) {
        const Y = yieldAll([{ id, n: 1 }]);
        if (short(Y, []) <= 0) { Object.entries(Y).forEach(([m, n]) => X.addItem(m, n)); if (it.uid) { delete S.gear[it.uid]; delete ITEMS[id]; } return 'brk'; }
      }
      return X.addItem(id, 1) ? 'got' : '';
    }
    function setHtml() {
      const c = cfg();
      return `<section><h4>⚒ 장비 자동 분해</h4>${GRADE.map((g, i) => `<label class="rg-check"><input type="checkbox" data-brk="${i}" ${c.g[i] ? 'checked' : ''}> <b style="color:${g.color}">${g.name}</b> 장비</label>`).join('')}<label class="rg-check"><input type="checkbox" data-brk="keep" ${c.keep ? 'checked' : ''}> 지금 입은 것보다 센 장비는 남기기</label><p class="tip">체크한 등급의 장비를 몬스터가 떨어뜨리면 바로 채집물로 바뀌어요. 분해한 장비는 되돌릴 수 없어요. ★ 고유 장비와 던전·부탁 보상은 분해하지 않아요. 이 설정은 내 계정에 저장돼요</p></section>`;
    }
    return {
      rater, best, bestHtml, html, setHtml, loot, stronger, cfg,
      reset() { const T = X.tab(); T.bulk = null; T.bestRes = null; },
      off() { X.S().brk = null; cfg(); X.dirty(true); },
      change(d) {   // 체크 칸 → 다시 그릴지
        if (d.el.dataset.bkck) { check(d.el.dataset.bkck, d.el.checked); return true; }
        const k = d.el.dataset.brk; if (k == null) return false; const c = cfg(); if (k === 'keep') c.keep = d.el.checked ? 1 : 0; else c.g[+k] = d.el.checked ? 1 : 0; X.dirty(true); return true;
      },
      click(d) {
        const B = X.tab().bulk;
        if ('bestwear' in d) wearBest(); else if ('bestundo' in d) wearUndo(); else if ('bkgo' in d) { if (B) B.ask = true; } else if ('bkno' in d) { if (B) B.ask = false; } else if ('bkdo' in d) run();
        else if (d.bkit) { if (B) { B.ask = false; if (B.sel[d.bkit]) delete B.sel[d.bkit]; else B.sel[d.bkit] = 1; } } else return false;
        return true;
      }
    };
  }
  window.GoRPGBulk = { KEEP, CORE, MATK, yieldOf, yieldAll, power, engine };
})();
